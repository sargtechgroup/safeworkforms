import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { createCanvas } from '@napi-rs/canvas';
import pool from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { generateSignedResourcePdf } from '../utils/pdfGenerator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

let resourceMetaPromise = null;
async function ensureResourceMetaColumns() {
  if (!resourceMetaPromise) {
    resourceMetaPromise = (async () => {
      const checks = [
        { table: 'documents', col: 'division_ids', def: 'TEXT NULL' },
        { table: 'folders', col: 'division_ids', def: 'TEXT NULL' },
        { table: 'folders', col: 'visibility', def: "VARCHAR(32) NOT NULL DEFAULT 'all'" }
      ];
      for (const { table, col, def } of checks) {
        const [rows] = await pool.query(
          `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
          [table, col]
        );
        if (rows.length === 0) {
          await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${col}\` ${def}`);
        }
      }
    })().catch((err) => {
      resourceMetaPromise = null;
      console.error('Failed to ensure resource meta columns:', err.message);
    });
  }
  return resourceMetaPromise;
}

const VALID_VISIBILITIES = new Set(['all', 'safety_admin', 'admin_only']);

function normalizeVisibility(v) {
  return VALID_VISIBILITIES.has(v) ? v : 'all';
}

function canViewVisibility(visibility, role) {
  const vis = normalizeVisibility(visibility);
  if (vis === 'admin_only') return role === 'admin';
  if (vis === 'safety_admin') return role === 'admin' || role === 'safety';
  return true;
}

function parseDivisionIdsInput(divisionIds, divisionId) {
  let raw = divisionIds;
  if (raw === undefined) {
    if (divisionId === undefined) return undefined;
    raw = divisionId ? [divisionId] : [];
  }
  if (raw === null || raw === '' || raw === 'all') {
    return { ids: [], jsonStr: null, primaryId: null };
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed || trimmed === 'all' || trimmed === '[]') {
      return { ids: [], jsonStr: null, primaryId: null };
    }
    try {
      const parsed = JSON.parse(trimmed);
      raw = Array.isArray(parsed) ? parsed : [parsed];
    } catch {
      raw = trimmed.split(',').map((s) => s.trim()).filter(Boolean);
    }
  }
  if (!Array.isArray(raw)) raw = [raw];
  const ids = [...new Set(raw.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0))];
  if (ids.length === 0) {
    return { ids: [], jsonStr: null, primaryId: null };
  }
  return {
    ids,
    jsonStr: JSON.stringify(ids),
    primaryId: ids[0]
  };
}

function getRowDivisionIds(row) {
  if (row.division_ids) {
    try {
      const parsed = typeof row.division_ids === 'string' ? JSON.parse(row.division_ids) : row.division_ids;
      if (Array.isArray(parsed)) {
        const ids = parsed.map(Number).filter((n) => Number.isFinite(n) && n > 0);
        return ids;
      }
    } catch {
      // fall through
    }
  }
  if (row.division_id) {
    const n = Number(row.division_id);
    if (Number.isFinite(n) && n > 0) return [n];
  }
  return []; // empty = All Divisions
}

function matchesDivisionFilter(row, divisionId) {
  if (!divisionId) return true;
  const target = Number(divisionId);
  if (!Number.isFinite(target) || target <= 0) return true;
  const ids = getRowDivisionIds(row);
  if (ids.length === 0) return true; // Assigned to All Divisions
  return ids.includes(target);
}

async function getDivisionNameMap(companyId) {
  const [divs] = await pool.query('SELECT id, name FROM divisions WHERE company_id = ?', [companyId]);
  const map = new Map();
  for (const d of divs) map.set(Number(d.id), d.name);
  return map;
}

function enrichWithDivisions(row, divMap) {
  const ids = getRowDivisionIds(row);
  const names = ids.map((id) => divMap.get(id)).filter(Boolean);
  return {
    ...row,
    division_ids: ids,
    division_names: names
  };
}

const uploadDir = path.join(__dirname, '../../uploads/documents');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const cleanExt = path.extname(file.originalname);
    cb(null, `${uniqueSuffix}${cleanExt}`);
  }
});

const allowedMimes = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'image/jpeg',
  'image/png'
];

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  fileFilter: (req, file, cb) => {
    if (allowedMimes.includes(file.mimetype) || file.originalname.match(/\.(pdf|doc|docx|png|jpg|jpeg)$/i)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF and Word documents (.pdf, .doc, .docx) or images are permitted'));
    }
  }
});

// GET /api/documents - Query documents scoped to company with signoff stats
router.get('/', authenticateToken, async (req, res) => {
  try {
    await ensureResourceMetaColumns();
    const companyId = req.user.companyId || 1;
    const { jobId, folderId, divisionId, includeArchived } = req.query;

    let query = `
      SELECT d.*, j.job_number, j.title as job_title, f.name as folder_name,
             f.visibility as folder_visibility,
             div_ref.name as division_name,
             u.first_name, u.last_name,
             COUNT(ds.id) as signoff_count,
             MAX(CASE WHEN ds.user_id = ? THEN 1 ELSE 0 END) as user_signed
      FROM documents d
      LEFT JOIN jobs j ON d.job_id = j.id
      LEFT JOIN folders f ON d.folder_id = f.id
      LEFT JOIN divisions div_ref ON d.division_id = div_ref.id
      LEFT JOIN users u ON d.uploaded_by = u.id
      LEFT JOIN document_signoffs ds ON d.id = ds.document_id
      WHERE d.company_id = ?
    `;
    const params = [req.user.id, companyId];

    if (includeArchived !== '1') {
      query += ` AND COALESCE(d.is_archived, 0) = 0`;
    }

    if (jobId) {
      query += ` AND d.job_id = ?`;
      params.push(jobId);
    }

    if (folderId) {
      query += ` AND d.folder_id = ?`;
      params.push(folderId);
    }

    query += ` GROUP BY d.id ORDER BY d.created_at DESC`;

    const [docs] = await pool.query(query, params);
    const divMap = await getDivisionNameMap(companyId);
    const role = req.user?.role || 'worker';

    const visibleDocs = docs
      .filter((d) => canViewVisibility(d.folder_visibility, role))
      .filter((d) => matchesDivisionFilter(d, divisionId))
      .map((d) => enrichWithDivisions(d, divMap));

    res.json(visibleDocs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/documents/folders - List all resource & job folders scoped to company
router.get('/folders', authenticateToken, async (req, res) => {
  try {
    await ensureResourceMetaColumns();
    const companyId = req.user.companyId || 1;
    const { divisionId } = req.query;
    const role = req.user?.role || 'worker';

    const [folders] = await pool.query(
      `SELECT f.*, j.job_number, j.title as job_title, div_ref.name as division_name,
              COUNT(d.id) as doc_count
       FROM folders f
       LEFT JOIN jobs j ON f.job_id = j.id
       LEFT JOIN divisions div_ref ON f.division_id = div_ref.id
       LEFT JOIN documents d ON d.folder_id = f.id AND COALESCE(d.is_archived, 0) = 0
       WHERE f.company_id = ?
       GROUP BY f.id
       ORDER BY (f.job_id IS NOT NULL) ASC, f.name ASC`,
      [companyId]
    );
    const divMap = await getDivisionNameMap(companyId);

    const visibleFolders = folders
      .filter((f) => canViewVisibility(f.visibility, role))
      .filter((f) => matchesDivisionFilter(f, divisionId))
      .map((f) => ({
        ...enrichWithDivisions(f, divMap),
        visibility: normalizeVisibility(f.visibility)
      }));

    res.json(visibleFolders);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/documents/folders - Create a resource folder
router.post('/folders', authenticateToken, async (req, res) => {
  try {
    await ensureResourceMetaColumns();
    if (req.user?.role !== 'admin' && req.user?.role !== 'safety') {
      return res.status(403).json({ error: 'Only admins or safety officers can create folders.' });
    }
    const companyId = req.user.companyId || 1;
    const { name, jobId, divisionId, divisionIds, parentId, visibility } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Folder name is required' });
    }

    const divParsed = parseDivisionIdsInput(divisionIds, divisionId) || { ids: [], jsonStr: null, primaryId: null };
    const vis = normalizeVisibility(visibility);

    const [result] = await pool.query(
      `INSERT INTO folders (company_id, name, job_id, division_id, division_ids, visibility, parent_id, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [companyId, name.trim(), jobId || null, divParsed.primaryId, divParsed.jsonStr, vis, parentId || null, req.user.id]
    );

    res.status(201).json({
      id: result.insertId,
      name: name.trim(),
      job_id: jobId || null,
      division_id: divParsed.primaryId,
      division_ids: divParsed.ids,
      visibility: vis
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/documents/folders/:id - Update folder properties (name, visibility permissions, divisions)
router.patch('/folders/:id', authenticateToken, async (req, res) => {
  try {
    await ensureResourceMetaColumns();
    if (req.user?.role !== 'admin' && req.user?.role !== 'safety') {
      return res.status(403).json({ error: 'Only admins or safety officers can edit folders.' });
    }
    const companyId = req.user.companyId || 1;
    const folderId = req.params.id;
    const { name, visibility, divisionIds, divisionId } = req.body;

    const updates = [];
    const params = [];

    if (name !== undefined) {
      if (!name.trim()) {
        return res.status(400).json({ error: 'Folder name cannot be empty' });
      }
      updates.push('name = ?');
      params.push(name.trim());
    }
    if (visibility !== undefined) {
      updates.push('visibility = ?');
      params.push(normalizeVisibility(visibility));
    }
    if (divisionIds !== undefined || divisionId !== undefined) {
      const divParsed = parseDivisionIdsInput(divisionIds, divisionId);
      updates.push('division_id = ?', 'division_ids = ?');
      params.push(divParsed.primaryId, divParsed.jsonStr);
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No updates provided' });
    }

    params.push(folderId, companyId);
    const [result] = await pool.query(
      `UPDATE folders SET ${updates.join(', ')} WHERE id = ? AND company_id = ?`,
      params
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Folder not found' });
    }

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/documents/folders/:id - Delete a folder (moves any contained docs to General)
router.delete('/folders/:id', authenticateToken, async (req, res) => {
  try {
    if (req.user?.role !== 'admin' && req.user?.role !== 'safety') {
      return res.status(403).json({ error: 'Only admins or safety officers can delete folders.' });
    }
    const companyId = req.user.companyId || 1;
    const folderId = req.params.id;

    await pool.query(
      'UPDATE documents SET folder_id = NULL WHERE folder_id = ? AND company_id = ?',
      [folderId, companyId]
    );

    const [result] = await pool.query(
      'DELETE FROM folders WHERE id = ? AND company_id = ?',
      [folderId, companyId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Folder not found' });
    }

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/documents/:id - Get single safety resource document details
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    await ensureResourceMetaColumns();
    const companyId = req.user.companyId || 1;
    const [rows] = await pool.query(
      `SELECT d.*, j.job_number, j.title as job_title, f.name as folder_name,
              f.visibility as folder_visibility,
              div_ref.name as division_name,
              u.first_name, u.last_name,
              COUNT(ds.id) as signoff_count,
              MAX(CASE WHEN ds.user_id = ? THEN 1 ELSE 0 END) as user_signed
       FROM documents d
       LEFT JOIN jobs j ON d.job_id = j.id
       LEFT JOIN folders f ON d.folder_id = f.id
       LEFT JOIN divisions div_ref ON d.division_id = div_ref.id
       LEFT JOIN users u ON d.uploaded_by = u.id
       LEFT JOIN document_signoffs ds ON d.id = ds.document_id
       WHERE d.id = ? AND d.company_id = ?
       GROUP BY d.id`,
      [req.user.id, req.params.id, companyId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Document not found' });
    }

    const doc = rows[0];
    if (!canViewVisibility(doc.folder_visibility, req.user?.role || 'worker')) {
      return res.status(403).json({ error: 'You do not have permission to view this folder or document.' });
    }

    const divMap = await getDivisionNameMap(companyId);
    const enrichedDoc = enrichWithDivisions(doc, divMap);

    const archivedVersions = [];
    let prevId = doc.previous_version_id;
    let safetyLimit = 0;
    while (prevId && safetyLimit < 20) {
      const [prevRows] = await pool.query(
        'SELECT id, title, original_name, file_path, version, archived_at, created_at, previous_version_id FROM documents WHERE id = ? AND company_id = ?',
        [prevId, companyId]
      );
      if (prevRows.length === 0) break;
      archivedVersions.push(prevRows[0]);
      prevId = prevRows[0].previous_version_id;
      safetyLimit += 1;
    }

    res.json({ ...enrichedDoc, archivedVersions });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/documents/upload - Upload PDF or Word document scoped to company
router.post('/upload', authenticateToken, upload.single('file'), async (req, res) => {
  try {
    await ensureResourceMetaColumns();
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const companyId = req.user.companyId || 1;
    const { jobId, folderId, divisionId, divisionIds, title } = req.body;
    const originalName = req.file.originalname;
    const docTitle = title || originalName;
    const filePath = `/uploads/documents/${req.file.filename}`;
    const fileSize = req.file.size;
    const mimeType = req.file.mimetype;

    const divParsed = parseDivisionIdsInput(divisionIds, divisionId) || { ids: [], jsonStr: null, primaryId: null };

    const [result] = await pool.query(
      `INSERT INTO documents (company_id, job_id, folder_id, division_id, division_ids, title, original_name, file_path, file_size, mime_type, uploaded_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        companyId,
        jobId || null,
        folderId || null,
        divParsed.primaryId,
        divParsed.jsonStr,
        docTitle,
        originalName,
        filePath,
        fileSize,
        mimeType,
        req.user.id
      ]
    );

    res.status(201).json({
      id: result.insertId,
      title: docTitle,
      originalName,
      filePath,
      fileSize,
      mimeType,
      division_ids: divParsed.ids
    });
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/documents/:id - Edit safety document details (title, folder, divisions)
router.patch('/:id', authenticateToken, async (req, res) => {
  try {
    await ensureResourceMetaColumns();
    if (req.user?.role !== 'admin' && req.user?.role !== 'safety') {
      return res.status(403).json({ error: 'Only admins or safety officers can edit documents.' });
    }
    const companyId = req.user.companyId || 1;
    const { folderId, title, divisionId, divisionIds } = req.body;

    const updates = [];
    const params = [];

    if (folderId !== undefined) {
      updates.push('folder_id = ?');
      params.push(folderId || null);
    }
    if (divisionIds !== undefined || divisionId !== undefined) {
      const divParsed = parseDivisionIdsInput(divisionIds, divisionId);
      updates.push('division_id = ?', 'division_ids = ?');
      params.push(divParsed.primaryId, divParsed.jsonStr);
    }
    if (title !== undefined && title.trim()) {
      updates.push('title = ?');
      params.push(title.trim());
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No updates provided' });
    }

    params.push(req.params.id, companyId);
    await pool.query(
      `UPDATE documents SET ${updates.join(', ')} WHERE id = ? AND company_id = ?`,
      params
    );

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/documents/:id/replace - Replace PDF/file and archive the old document version
router.post('/:id/replace', authenticateToken, upload.single('file'), async (req, res) => {
  try {
    if (req.user?.role !== 'admin' && req.user?.role !== 'safety') {
      return res.status(403).json({ error: 'Only admins or safety officers can replace documents.' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'Replacement file is required' });
    }

    const companyId = req.user.companyId || 1;
    const [existing] = await pool.query(
      'SELECT * FROM documents WHERE id = ? AND company_id = ?',
      [req.params.id, companyId]
    );
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Document not found' });
    }

    const oldDoc = existing[0];
    const newTitle = (req.body.title && req.body.title.trim()) || oldDoc.title;
    const newFolderId = req.body.folderId !== undefined ? (req.body.folderId || null) : oldDoc.folder_id;
    const newDivisionId = req.body.divisionId !== undefined ? (req.body.divisionId || null) : oldDoc.division_id;
    const nextVersion = (Number(oldDoc.version) || 1) + 1;

    const filePath = `/uploads/documents/${req.file.filename}`;

    // Archive old document
    await pool.query(
      'UPDATE documents SET is_archived = 1, archived_at = NOW() WHERE id = ? AND company_id = ?',
      [oldDoc.id, companyId]
    );

    // Insert new active version
    const [result] = await pool.query(
      `INSERT INTO documents (company_id, job_id, folder_id, division_id, division_ids, title, original_name, file_path, file_size, mime_type, uploaded_by, version, previous_version_id, is_archived)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [
        companyId,
        oldDoc.job_id || null,
        newFolderId,
        newDivisionId,
        oldDoc.division_ids || null,
        newTitle,
        req.file.originalname,
        filePath,
        req.file.size,
        req.file.mimetype,
        req.user.id,
        nextVersion,
        oldDoc.id
      ]
    );

    res.status(201).json({
      id: result.insertId,
      title: newTitle,
      version: nextVersion,
      archivedOldId: oldDoc.id
    });
  } catch (err) {
    console.error('Replace document error:', err);
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/documents/:id - Delete a safety document
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    if (req.user?.role !== 'admin' && req.user?.role !== 'safety') {
      return res.status(403).json({ error: 'Only admins or safety officers can delete documents.' });
    }
    const companyId = req.user.companyId || 1;
    const [existing] = await pool.query(
      'SELECT id, file_path FROM documents WHERE id = ? AND company_id = ?',
      [req.params.id, companyId]
    );
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Document not found' });
    }

    await pool.query('DELETE FROM document_signoffs WHERE document_id = ? AND company_id = ?', [
      req.params.id,
      companyId
    ]);
    await pool.query('DELETE FROM documents WHERE id = ? AND company_id = ?', [
      req.params.id,
      companyId
    ]);

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/documents/:id/pdf-meta - Return page count & any native AcroForm PDF fields
router.get('/:id/pdf-meta', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const [rows] = await pool.query(
      'SELECT id, file_path, original_name FROM documents WHERE id = ? AND company_id = ?',
      [req.params.id, companyId]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Document not found' });

    const doc = rows[0];
    const absPath = path.join(__dirname, '../../', (doc.file_path || '').replace(/^\/+/, ''));
    if (!fs.existsSync(absPath) || !absPath.toLowerCase().endsWith('.pdf')) {
      return res.status(400).json({ error: 'Document is not a PDF file' });
    }

    const pdfBytes = fs.readFileSync(absPath);
    const pdfDoc = await PDFDocument.load(pdfBytes);
    const pageCount = pdfDoc.getPageCount();

    const fields = [];
    try {
      const form = pdfDoc.getForm();
      for (const f of form.getFields()) {
        const name = f.getName();
        const ctor = f.constructor?.name || 'PDFTextField';
        let type = 'text';
        let value = '';
        let options = [];
        if (ctor === 'PDFCheckBox') {
          type = 'checkbox';
          value = f.isChecked();
        } else if (ctor === 'PDFDropdown' || ctor === 'PDFOptionList') {
          type = 'select';
          options = f.getOptions ? f.getOptions() : [];
          const sel = f.getSelected ? f.getSelected() : [];
          value = sel[0] || '';
        } else if (typeof f.getText === 'function') {
          type = 'text';
          value = f.getText() || '';
        }
        fields.push({ name, type, value, options });
      }
    } catch {
      // No AcroForm fields in PDF
    }

    res.json({ pageCount, fields });
  } catch (err) {
    console.error('PDF meta error:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/documents/:id/page-image/:pageNum - Render a PDF page as PNG for interactive filling
router.get('/:id/page-image/:pageNum', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const pageNum = Math.max(1, parseInt(req.params.pageNum, 10) || 1);
    const [rows] = await pool.query(
      'SELECT id, file_path FROM documents WHERE id = ? AND company_id = ?',
      [req.params.id, companyId]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Document not found' });

    const absPath = path.join(__dirname, '../../', (rows[0].file_path || '').replace(/^\/+/, ''));
    if (!fs.existsSync(absPath) || !absPath.toLowerCase().endsWith('.pdf')) {
      return res.status(400).json({ error: 'Document is not a PDF file' });
    }

    const data = new Uint8Array(fs.readFileSync(absPath));
    const pdf = await pdfjsLib.getDocument({ data, useSystemFonts: true, verbosity: 0 }).promise;
    if (pageNum > pdf.numPages) {
      return res.status(404).json({ error: 'Page out of range' });
    }

    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1.5 });
    const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    const ctx = canvas.getContext('2d');
    await page.render({ canvasContext: ctx, viewport }).promise;

    const pngBuffer = canvas.toBuffer('image/png');
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.send(pngBuffer);
  } catch (err) {
    console.error('PDF page render error:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/documents/:id/signoffs - List worker sign-offs for a JSA / SWP / safety document
router.get('/:id/signoffs', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const [rows] = await pool.query(
      `SELECT ds.id, ds.document_id, ds.user_id, ds.job_id, ds.signer_name, ds.signature_data, ds.pdf_path, ds.signed_at,
              j.job_number, j.title as job_title
       FROM document_signoffs ds
       LEFT JOIN jobs j ON ds.job_id = j.id
       WHERE ds.document_id = ? AND ds.company_id = ?
       ORDER BY ds.signed_at DESC`,
      [req.params.id, companyId]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/documents/:id/signoff - Worker signs off on using/reviewing a JSA / SWP / safety document
router.post('/:id/signoff', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const { signerName, signatureData, jobId, notes, photos, pdfAnnotations, pdfFieldValues } = req.body;

    if (!signatureData) {
      return res.status(400).json({ error: 'Touch signature is required to sign off' });
    }

    const [docs] = await pool.query(
      `SELECT d.id, d.title, d.file_path, div_ref.name as division_name, c.name as company_name
       FROM documents d
       LEFT JOIN divisions div_ref ON d.division_id = div_ref.id
       LEFT JOIN companies c ON d.company_id = c.id
       WHERE d.id = ? AND d.company_id = ?`,
      [req.params.id, companyId]
    );
    if (docs.length === 0) {
      return res.status(404).json({ error: 'Document not found' });
    }
    const docRecord = docs[0];

    const resolvedSigner =
      (signerName && signerName.trim()) ||
      `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() ||
      req.user.email;

    const photosJson = Array.isArray(photos) && photos.length > 0 ? JSON.stringify(photos) : null;

    let jobLabel = null;
    if (jobId) {
      const [jobRows] = await pool.query(
        'SELECT job_number, title FROM jobs WHERE id = ? AND company_id = ?',
        [jobId, companyId]
      );
      if (jobRows.length > 0) {
        jobLabel = `#${jobRows[0].job_number}${jobRows[0].title ? ` - ${jobRows[0].title}` : ''}`;
      }
    }

    let signedPdfPath = null;
    try {
      signedPdfPath = await generateSignedResourcePdf({
        docId: docRecord.id,
        docTitle: docRecord.title,
        originalFilePath: docRecord.file_path,
        companyName: docRecord.company_name,
        divisionName: req.body.divisionName || docRecord.division_name,
        jobLabel,
        signerName: resolvedSigner,
        signatureDataUrl: signatureData,
        notes,
        photos,
        pdfAnnotations: Array.isArray(pdfAnnotations) ? pdfAnnotations : [],
        pdfFieldValues: pdfFieldValues && typeof pdfFieldValues === 'object' ? pdfFieldValues : {}
      });
    } catch (pdfErr) {
      console.warn('Failed to stamp signed resource PDF:', pdfErr.message);
    }

    const [result] = await pool.query(
      `INSERT INTO document_signoffs (company_id, document_id, user_id, job_id, signer_name, signature_data, notes, photos_json, pdf_path)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [companyId, req.params.id, req.user.id, jobId || null, resolvedSigner, signatureData, notes || null, photosJson, signedPdfPath]
    );

    res.status(201).json({
      id: result.insertId,
      document_id: Number(req.params.id),
      signer_name: resolvedSigner,
      pdf_path: signedPdfPath
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
