import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import pool from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { generateSignedResourcePdf } from '../utils/pdfGenerator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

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
    const companyId = req.user.companyId || 1;
    const { jobId, folderId, divisionId, includeArchived } = req.query;

    let query = `
      SELECT d.*, j.job_number, j.title as job_title, f.name as folder_name,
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

    if (divisionId) {
      query += ` AND d.division_id = ?`;
      params.push(divisionId);
    }

    query += ` GROUP BY d.id ORDER BY d.created_at DESC`;

    const [docs] = await pool.query(query, params);
    res.json(docs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/documents/folders - List all resource & job folders scoped to company
router.get('/folders', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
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
    res.json(folders);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/documents/folders - Create a resource folder
router.post('/folders', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const { name, jobId, divisionId, parentId } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Folder name is required' });
    }

    const [result] = await pool.query(
      `INSERT INTO folders (company_id, name, job_id, division_id, parent_id, created_by)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [companyId, name.trim(), jobId || null, divisionId || null, parentId || null, req.user.id]
    );

    res.status(201).json({
      id: result.insertId,
      name: name.trim(),
      job_id: jobId || null,
      division_id: divisionId || null
    });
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
    const companyId = req.user.companyId || 1;
    const [rows] = await pool.query(
      `SELECT d.*, j.job_number, j.title as job_title, f.name as folder_name,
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

    res.json({ ...doc, archivedVersions });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/documents/upload - Upload PDF or Word document scoped to company
router.post('/upload', authenticateToken, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const companyId = req.user.companyId || 1;
    const { jobId, folderId, divisionId, title } = req.body;
    const originalName = req.file.originalname;
    const docTitle = title || originalName;
    const filePath = `/uploads/documents/${req.file.filename}`;
    const fileSize = req.file.size;
    const mimeType = req.file.mimetype;

    const [result] = await pool.query(
      `INSERT INTO documents (company_id, job_id, folder_id, division_id, title, original_name, file_path, file_size, mime_type, uploaded_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        companyId,
        jobId || null,
        folderId || null,
        divisionId || null,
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
      mimeType
    });
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/documents/:id - Edit safety document details (title, folder, division)
router.patch('/:id', authenticateToken, async (req, res) => {
  try {
    if (req.user?.role !== 'admin' && req.user?.role !== 'safety') {
      return res.status(403).json({ error: 'Only admins or safety officers can edit documents.' });
    }
    const companyId = req.user.companyId || 1;
    const { folderId, title, divisionId } = req.body;

    const updates = [];
    const params = [];

    if (folderId !== undefined) {
      updates.push('folder_id = ?');
      params.push(folderId || null);
    }
    if (divisionId !== undefined) {
      updates.push('division_id = ?');
      params.push(divisionId || null);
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
      `INSERT INTO documents (company_id, job_id, folder_id, division_id, title, original_name, file_path, file_size, mime_type, uploaded_by, version, previous_version_id, is_archived)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [
        companyId,
        oldDoc.job_id || null,
        newFolderId,
        newDivisionId,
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
    const { signerName, signatureData, jobId, notes, photos } = req.body;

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
        photos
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
