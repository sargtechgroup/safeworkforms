import express from 'express';
import crypto from 'crypto';
import multer from 'multer';
import pool from '../db.js';
import { authenticateToken, requireAdmin } from '../middleware/auth.js';
import { generateSignedSafetyPdf, generateSignedResourcePdf } from '../utils/pdfGenerator.js';
import { sendSafetyDocumentEmail, sendBatchSafetyDocumentsEmail } from '../utils/mailer.js';
import { convertPdfToForm, convertWordToForm } from '../utils/formConverter.js';
import { autoCreateCapasFromSubmission } from './capa.routes.js';
import { logActivity } from '../utils/activityLogger.js';

const router = express.Router();

const isSafetyOrAdminUser = (req) => req.user?.role === 'admin' || req.user?.role === 'safety';

const requireSafetyOrAdmin = (req, res, next) => {
  if (req.user?.role !== 'admin' && req.user?.role !== 'safety') {
    return res.status(403).json({ error: 'Access denied. Only safety officers and admins can manage forms.' });
  }
  next();
};

const uploadConvert = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const lower = (file.originalname || '').toLowerCase();
    if (lower.endsWith('.pdf') || lower.endsWith('.docx')) {
      cb(null, true);
    } else {
      cb(new Error('Only .pdf and .docx Word files are supported for form conversion.'));
    }
  }
});

// GET /api/forms - List custom safety forms scoped to company
router.get('/', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;

    let query = `
      SELECT cf.*, d.name as division_name, u.first_name, u.last_name,
             COUNT(DISTINCT fs.id) as total_submissions
      FROM custom_forms cf
      LEFT JOIN divisions d ON cf.division_id = d.id
      LEFT JOIN users u ON cf.created_by = u.id
      LEFT JOIN form_submissions fs ON cf.id = fs.form_id
      WHERE cf.is_active = 1 AND cf.company_id = ?
    `;
    const params = [companyId];

    if (!isSafetyOrAdminUser(req)) {
      query += ` AND cf.safety_only = 0`;
    }

    if (req.user.role === 'technician') {
      const userDivisions = req.user.divisions || [];
      if (userDivisions.length > 0) {
        query += ` AND (cf.division_id IN (?) OR cf.division_id IS NULL)`;
        params.push(userDivisions);
      }
    }

    query += ` GROUP BY cf.id ORDER BY cf.created_at DESC`;

    const [forms] = await pool.query(query, params);
    res.json(forms);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/forms/pending-signatures - List pending signature requests for current user
router.get('/pending-signatures', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const [requests] = await pool.query(
      `SELECT sr.id as request_id, sr.recipient_type, sr.remote_token, sr.due_at, sr.created_at,
              fs.id as submission_id, fs.submitted_at, fs.pdf_path,
              cf.title as form_title,
              j.job_number, j.title as job_title,
              d.name as division_name,
              u.first_name as requested_by_first, u.last_name as requested_by_last, u.email as requested_by_email
       FROM signature_requests sr
       JOIN form_submissions fs ON sr.submission_id = fs.id
       JOIN custom_forms cf ON fs.form_id = cf.id
       LEFT JOIN jobs j ON fs.job_id = j.id
       LEFT JOIN divisions d ON fs.division_id = d.id
       JOIN users u ON sr.requested_by_user_id = u.id
       WHERE sr.company_id = ?
         AND sr.status = 'pending'
         AND (sr.recipient_user_id = ? OR sr.recipient_email = ?)
       ORDER BY CASE WHEN sr.due_at IS NULL THEN 1 ELSE 0 END, sr.due_at ASC, sr.created_at DESC`,
      [companyId, req.user.id, req.user.email]
    );

    res.json(requests);
  } catch (err) {
    console.error('Fetch pending signatures error:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/forms/in-progress - List in-progress draft forms
router.get('/in-progress', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    let query = `
      SELECT fs.id, fs.form_id, fs.job_id, fs.division_id, fs.submitted_at, fs.revision,
             cf.title as form_title,
             j.job_number, j.title as job_title,
             d.name as division_name,
             u.first_name, u.last_name
      FROM form_submissions fs
      JOIN custom_forms cf ON fs.form_id = cf.id
      LEFT JOIN jobs j ON fs.job_id = j.id
      LEFT JOIN divisions d ON fs.division_id = d.id
      JOIN users u ON fs.technician_id = u.id
      WHERE fs.company_id = ? AND fs.status = 'in_progress'
    `;
    const params = [companyId];
    if (!isSafetyOrAdminUser(req)) {
      query += ' AND cf.safety_only = 0';
    }
    if (req.user.role === 'technician') {
      query += ' AND fs.technician_id = ?';
      params.push(req.user.id);
    }
    query += ' ORDER BY fs.submitted_at DESC';

    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/forms/submissions/:subId - Load submission data for Resume Draft, Duplicate, or Revision
router.get('/submissions/:subId', authenticateToken, async (req, res, next) => {
  if (!/^\d+$/.test(req.params.subId)) return next();
  try {
    const companyId = req.user.companyId || 1;
    const [rows] = await pool.query(
      `SELECT fs.*, cf.title as form_title, cf.safety_only, j.job_number, j.title as job_title, d.name as division_name
       FROM form_submissions fs
       JOIN custom_forms cf ON fs.form_id = cf.id
       LEFT JOIN jobs j ON fs.job_id = j.id
       LEFT JOIN divisions d ON fs.division_id = d.id
       WHERE fs.id = ? AND fs.company_id = ?`,
      [req.params.subId, companyId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Submission not found' });
    }
    if (rows[0].safety_only && !isSafetyOrAdminUser(req)) {
      return res.status(403).json({ error: 'This document is restricted to Safety and Admin departments.' });
    }
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/forms/submissions/:subId/draft - Delete an in-progress draft
router.delete('/submissions/:subId/draft', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const [result] = await pool.query(
      "DELETE FROM form_submissions WHERE id = ? AND company_id = ? AND status = 'in_progress'",
      [req.params.subId, companyId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Draft not found' });
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/forms/:id - Get form template definition
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const [forms] = await pool.query(
      `SELECT cf.*, d.name as division_name 
       FROM custom_forms cf 
       LEFT JOIN divisions d ON cf.division_id = d.id 
       WHERE cf.id = ? AND cf.company_id = ?`,
      [req.params.id, companyId]
    );

    if (forms.length === 0) return res.status(404).json({ error: 'Form not found' });
    if (forms[0].safety_only && !isSafetyOrAdminUser(req)) {
      return res.status(403).json({ error: 'This form is restricted to Safety and Admin departments.' });
    }
    res.json(forms[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/forms - Create custom safety form template (Admin)
router.post('/', authenticateToken, requireSafetyOrAdmin, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const { title, description, divisionId, fields, requiresSignature, safetyOnly } = req.body;
    if (!title || !fields) {
      return res.status(400).json({ error: 'Form title and field definitions are required' });
    }

    const fieldsJson = typeof fields === 'string' ? fields : JSON.stringify(fields);

    const [result] = await pool.query(
      `INSERT INTO custom_forms (company_id, title, description, division_id, fields_json, requires_signature, safety_only, created_by, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        companyId,
        title,
        description || null,
        divisionId || null,
        fieldsJson,
        requiresSignature ? 1 : 0,
        safetyOnly ? 1 : 0,
        req.user.id
      ]
    );

    res.status(201).json({ id: result.insertId, title });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/forms/:id - Update an existing custom safety form template (Admin)
router.put('/:id', authenticateToken, requireSafetyOrAdmin, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const { title, description, divisionId, fields, requiresSignature, safetyOnly } = req.body;
    if (!title || !fields) {
      return res.status(400).json({ error: 'Form title and field definitions are required' });
    }

    const fieldsJson = typeof fields === 'string' ? fields : JSON.stringify(fields);

    const [result] = await pool.query(
      `UPDATE custom_forms 
       SET title = ?, description = ?, division_id = ?, fields_json = ?, requires_signature = ?, safety_only = ?
       WHERE id = ? AND company_id = ?`,
      [
        title,
        description || null,
        divisionId || null,
        fieldsJson,
        requiresSignature ? 1 : 0,
        safetyOnly ? 1 : 0,
        req.params.id,
        companyId
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Form not found' });
    }

    res.json({ id: Number(req.params.id), title, message: 'Form updated successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/forms/convert - Convert a premade PDF or Word (.docx) file into site form fields (Admin)
router.post('/convert', authenticateToken, requireAdmin, uploadConvert.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please upload a .pdf or .docx file to convert.' });
    }

    const lowerName = (req.file.originalname || '').toLowerCase();
    let converted;

    if (lowerName.endsWith('.pdf')) {
      converted = await convertPdfToForm(req.file.buffer, req.file.originalname);
    } else if (lowerName.endsWith('.docx')) {
      converted = await convertWordToForm(req.file.buffer, req.file.originalname);
    } else {
      return res.status(400).json({ error: 'Unsupported file format. Please upload a .pdf or .docx file.' });
    }

    res.json(converted);
  } catch (err) {
    console.error('Form conversion error:', err);
    res.status(500).json({ error: 'Failed to convert document: ' + err.message });
  }
});

// POST /api/forms/:id/draft - Save or update an in-progress form draft
router.post('/:id/draft', authenticateToken, async (req, res) => {
  try {
    const formId = req.params.id;
    const companyId = req.user.companyId || 1;
    const { draftId, jobId, divisionId, responses } = req.body;

    const [forms] = await pool.query(
      'SELECT id, division_id, safety_only FROM custom_forms WHERE id = ? AND company_id = ?',
      [formId, companyId]
    );
    if (forms.length === 0) return res.status(404).json({ error: 'Form not found' });
    if (forms[0].safety_only && !isSafetyOrAdminUser(req)) {
      return res.status(403).json({ error: 'This form is restricted to Safety and Admin departments.' });
    }

    let resolvedJobId = jobId || null;
    if (!resolvedJobId && responses && typeof responses === 'object') {
      const [companyJobs] = await pool.query('SELECT id, job_number FROM jobs WHERE company_id = ?', [companyId]);
      const responseValues = Object.values(responses).map((v) => String(v || '').trim()).filter(Boolean);
      const matchedJob = companyJobs.find((j) =>
        responseValues.some((val) => val === j.job_number || val.startsWith(`${j.job_number} `))
      );
      if (matchedJob) resolvedJobId = matchedJob.id;
    }

    const now = new Date();
    if (draftId) {
      const [upd] = await pool.query(
        `UPDATE form_submissions
         SET job_id = ?, division_id = ?, submission_data = ?, submitted_at = ?
         WHERE id = ? AND company_id = ? AND status = 'in_progress'`,
        [resolvedJobId, divisionId || forms[0].division_id || null, JSON.stringify(responses || {}), now, draftId, companyId]
      );
      if (upd.affectedRows > 0) {
        return res.json({ draftId: Number(draftId), message: 'In-progress draft updated' });
      }
    }

    const [ins] = await pool.query(
      `INSERT INTO form_submissions (company_id, form_id, job_id, division_id, technician_id, submission_data, status, submitted_at)
       VALUES (?, ?, ?, ?, ?, ?, 'in_progress', ?)`,
      [companyId, formId, resolvedJobId, divisionId || forms[0].division_id || null, req.user.id, JSON.stringify(responses || {}), now]
    );

    res.status(201).json({ draftId: ins.insertId, message: 'Form saved as In Progress' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/forms/:id/submit - Submit form with multi-signatures & remote token
router.post('/:id/submit', authenticateToken, async (req, res) => {
  try {
    const formId = req.params.id;
    const companyId = req.user.companyId || 1;
    const { jobId, divisionId, folderId, responses, signatures = [], signatureData, signerName, signerType, subcontractorCompany, draftId, parentSubmissionId } = req.body;

    const [forms] = await pool.query(
      `SELECT cf.*, d.name as division_name 
       FROM custom_forms cf 
       LEFT JOIN divisions d ON cf.division_id = d.id 
       WHERE cf.id = ? AND cf.company_id = ?`,
      [formId, companyId]
    );

    if (forms.length === 0) return res.status(404).json({ error: 'Form not found' });
    const form = forms[0];
    if (form.safety_only && !isSafetyOrAdminUser(req)) {
      return res.status(403).json({ error: 'This form is restricted to Safety and Admin departments.' });
    }

    let resolvedJobId = jobId || null;
    let jobNumber = 'Unassigned';
    if (resolvedJobId) {
      const [jobs] = await pool.query('SELECT id, job_number FROM jobs WHERE id = ? AND company_id = ?', [resolvedJobId, companyId]);
      if (jobs.length > 0) jobNumber = jobs[0].job_number;
    } else if (responses && typeof responses === 'object') {
      // Fallback: resolve job_id if a job number was selected inside form responses
      const [companyJobs] = await pool.query('SELECT id, job_number FROM jobs WHERE company_id = ?', [companyId]);
      const responseValues = Object.values(responses).map((v) => String(v || '').trim()).filter(Boolean);
      const matchedJob = companyJobs.find((j) =>
        responseValues.some((val) => val === j.job_number || val.startsWith(`${j.job_number} `))
      );
      if (matchedJob) {
        resolvedJobId = matchedJob.id;
        jobNumber = matchedJob.job_number;
      }
    }

    const ipAddress = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress;
    const now = req.body.submittedAt ? new Date(req.body.submittedAt) : new Date();
    const remoteToken = crypto.randomUUID();

    // Fetch company details & chosen division name for PDF header
    const [compRows] = await pool.query('SELECT name, address, phone, email, logo_data FROM companies WHERE id = ?', [companyId]);
    const compInfo = compRows[0] || {};
    let chosenDivisionName = form.division_name || 'General Safety';
    if (divisionId) {
      const [divRows] = await pool.query('SELECT name FROM divisions WHERE id = ? AND company_id = ?', [divisionId, companyId]);
      if (divRows.length > 0) chosenDivisionName = divRows[0].name;
    }

    // Prepare all signers array
    let allSigners = Array.isArray(signatures) && signatures.length > 0 ? [...signatures] : [];
    if (allSigners.length === 0 && signatureData) {
      allSigners.push({
        signerName: signerName || `${req.user.firstName} ${req.user.lastName}`,
        signerType: signerType || 'worker',
        subcontractorCompany: subcontractorCompany || null,
        signatureData,
        signedAt: now
      });
    }

    // Generate stamped PDF with all signatures
    let pdfPath = null;
    try {
      pdfPath = await generateSignedSafetyPdf({
        formTitle: form.title,
        companyName: compInfo.name || 'Maxx North America Services',
        companyAddress: compInfo.address || '',
        companyPhone: compInfo.phone || '',
        companyEmail: compInfo.email || '',
        companyLogo: compInfo.logo_data || null,
        divisionName: chosenDivisionName,
        jobNumber,
        technicianName: req.user ? `${req.user.firstName} ${req.user.lastName}` : 'Field Staff',
        technicianEmail: req.user.email,
        submissionData: responses,
        signatures: allSigners,
        signedAt: now,
        ipAddress,
        formIdToken: remoteToken
      });
    } catch (pdfErr) {
      console.error('Error generating PDF:', pdfErr);
    }

    // Resolve revision if revising a previous submission
    let revision = 1;
    let resolvedParentId = parentSubmissionId ? Number(parentSubmissionId) : null;
    if (resolvedParentId) {
      const [parentRows] = await pool.query(
        'SELECT id, revision FROM form_submissions WHERE id = ? AND company_id = ?',
        [resolvedParentId, companyId]
      );
      if (parentRows.length > 0) {
        revision = (Number(parentRows[0].revision) || 1) + 1;
      } else {
        resolvedParentId = null;
      }
    }

    // Auto-record sign-offs on any actual JHA / SWP documents reviewed & signed inside this FLHA
    try {
      if (Array.isArray(responses)) {
        const docReviewItems = responses.filter(
          (r) => (r?.type === 'jha_review' || r?.type === 'swp_review') && r.value
        );
        for (const fieldItem of docReviewItems) {
          let entries = [];
          try {
            const p = typeof fieldItem.value === 'string' ? JSON.parse(fieldItem.value) : fieldItem.value;
            if (Array.isArray(p)) entries = p;
          } catch {}
          for (const entry of entries) {
            if (!entry?.docId || !entry?.signedBy) continue;
            const [docRows] = await pool.query(
              'SELECT id, title, file_path FROM documents WHERE id = ? AND company_id = ? LIMIT 1',
              [entry.docId, companyId]
            );
            if (docRows.length === 0) continue;
            const docRec = docRows[0];
            const sigData = entry.signatureDataUrl || (allSigners[0]?.signatureData) || null;
            if (!sigData) continue;

            let docSignedPdf = null;
            try {
              docSignedPdf = await generateSignedResourcePdf({
                docId: docRec.id,
                docTitle: docRec.title,
                originalFilePath: docRec.file_path,
                companyName: compInfo.name || 'Maxx North America Services',
                divisionName: chosenDivisionName,
                jobLabel: jobNumber ? `Job #${jobNumber}` : null,
                signerName: entry.signedBy,
                signatureDataUrl: sigData,
                notes: `Reviewed & signed as part of ${form.title}${jobNumber ? ` (Job #${jobNumber})` : ''}`
              });
            } catch (docPdfErr) {
              console.warn('Could not stamp linked JHA/SWP PDF:', docPdfErr.message);
            }

            await pool.query(
              `INSERT INTO document_signoffs (company_id, document_id, user_id, job_id, signer_name, signature_data, notes, photos_json, pdf_path)
               VALUES (?, ?, ?, ?, ?, ?, ?, '[]', ?)`,
              [
                companyId,
                docRec.id,
                req.user.id,
                resolvedJobId || null,
                entry.signedBy,
                sigData,
                `Reviewed & signed as part of ${form.title}${jobNumber ? ` (Job #${jobNumber})` : ''}`,
                docSignedPdf
              ]
            );
          }
        }
      }
    } catch (docSignErr) {
      console.warn('Non-fatal error recording linked JHA/SWP document sign-offs:', docSignErr.message);
    }

    // Save or finalize form submission (if resuming an in_progress draft, promote it to signed)
    let submissionId;
    if (draftId) {
      const [upd] = await pool.query(
        `UPDATE form_submissions
         SET job_id = ?, division_id = ?, folder_id = ?, submission_data = ?, pdf_path = ?, remote_token = ?, status = 'signed', revision = ?, parent_submission_id = ?, submitted_at = ?
         WHERE id = ? AND company_id = ? AND status = 'in_progress'`,
        [
          resolvedJobId,
          divisionId || form.division_id || null,
          folderId || null,
          JSON.stringify(responses),
          pdfPath,
          remoteToken,
          revision,
          resolvedParentId,
          now,
          draftId,
          companyId
        ]
      );
      if (upd.affectedRows > 0) {
        submissionId = Number(draftId);
      }
    }

    if (!submissionId) {
      const [subResult] = await pool.query(
        `INSERT INTO form_submissions (company_id, form_id, job_id, division_id, folder_id, technician_id, submission_data, pdf_path, remote_token, status, revision, parent_submission_id, submitted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'signed', ?, ?, ?)`,
        [
          companyId,
          formId,
          resolvedJobId,
          divisionId || form.division_id || null,
          folderId || null,
          req.user.id,
          JSON.stringify(responses),
          pdfPath,
          remoteToken,
          revision,
          resolvedParentId,
          now
        ]
      );
      submissionId = subResult.insertId;
    }

    // Save all signatures
    for (const sig of allSigners) {
      await pool.query(
        `INSERT INTO signatures (submission_id, user_id, signer_name, signer_type, subcontractor_company, signature_data, ip_address, user_agent, signed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          submissionId,
          req.user.id,
          sig.signerName,
          sig.signerType || 'worker',
          sig.subcontractorCompany || null,
          sig.signatureData,
          ipAddress,
          req.headers['user-agent'] || null,
          sig.signedAt || now
        ]
      );
    }

    // Auto-create Corrective Actions (CAPA) for any FAIL / NO / flagged items
    const autoCapas = await autoCreateCapasFromSubmission({
      companyId,
      divisionId: divisionId || form.division_id || null,
      jobId: jobId || null,
      submissionId,
      formTitle: form.title,
      responses: Array.isArray(responses) ? responses : [],
      createdBy: req.user.id
    });

    await logActivity(req, {
      action: 'FORM_SUBMITTED',
      entityType: 'form_submission',
      entityId: submissionId,
      details: { formId: Number(formId), formTitle: form.title, autoCapasCreated: autoCapas.length }
    });

    res.status(201).json({
      message: 'Safety document signed and saved successfully',
      submissionId,
      pdfPath,
      remoteToken,
      autoCapasCreated: autoCapas.length
    });
  } catch (err) {
    console.error('Form submission error:', err);
    res.status(500).json({ error: err.message });
  }
});

// PUBLIC: GET /api/forms/remote/:token - View form for remote signing
router.get('/remote/:token', async (req, res) => {
  try {
    const { token } = req.params;
    const [subs] = await pool.query(
      `SELECT fs.*, cf.title as form_title, cf.description as form_desc,
              c.name as company_name, j.job_number, j.title as job_title,
              d.name as division_name
       FROM form_submissions fs
       JOIN custom_forms cf ON fs.form_id = cf.id
       JOIN companies c ON fs.company_id = c.id
       LEFT JOIN jobs j ON fs.job_id = j.id
       LEFT JOIN divisions d ON fs.division_id = d.id
       WHERE fs.remote_token = ?`,
      [token]
    );

    if (subs.length === 0) {
      return res.status(404).json({ error: 'Remote signing link is invalid or expired' });
    }

    const sub = subs[0];

    // Fetch existing signatures
    const [sigs] = await pool.query(
      'SELECT id, signer_name, signer_type, subcontractor_company, signed_at, signature_data FROM signatures WHERE submission_id = ? ORDER BY signed_at ASC',
      [sub.id]
    );

    let parsedResponses = [];
    try {
      parsedResponses = JSON.parse(sub.submission_data || '[]');
    } catch (e) {}

    res.json({
      id: sub.id,
      formTitle: sub.form_title,
      formDesc: sub.form_desc,
      companyName: sub.company_name,
      jobNumber: sub.job_number || 'General',
      jobTitle: sub.job_title,
      divisionName: sub.division_name,
      submittedAt: sub.submitted_at,
      responses: parsedResponses,
      pdfPath: sub.pdf_path,
      signatures: sigs
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUBLIC: POST /api/forms/remote/:token/sign - Add remote signature & re-stamp PDF
router.post('/remote/:token/sign', async (req, res) => {
  try {
    const { token } = req.params;
    const { signerName, signerType, subcontractorCompany, signatureData } = req.body;

    if (!signerName || !signatureData) {
      return res.status(400).json({ error: 'Signer name and digital signature are required' });
    }

    const [subs] = await pool.query(
      `SELECT fs.*, cf.title as form_title, d.name as division_name, j.job_number,
              c.name as company_name, c.address as company_address, c.phone as company_phone, c.email as company_email, c.logo_data as company_logo
       FROM form_submissions fs
       JOIN custom_forms cf ON fs.form_id = cf.id
       LEFT JOIN companies c ON fs.company_id = c.id
       LEFT JOIN divisions d ON fs.division_id = d.id
       LEFT JOIN jobs j ON fs.job_id = j.id
       WHERE fs.remote_token = ?`,
      [token]
    );

    if (subs.length === 0) return res.status(404).json({ error: 'Invalid signing token' });
    const sub = subs[0];

    const ipAddress = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress;
    const now = new Date();

    // Insert new signature
    await pool.query(
      `INSERT INTO signatures (submission_id, user_id, signer_name, signer_type, subcontractor_company, signature_data, ip_address, user_agent, signed_at)
       VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?)`,
      [
        sub.id,
        signerName,
        signerType || 'client',
        subcontractorCompany || null,
        signatureData,
        ipAddress,
        req.headers['user-agent'] || null,
        now
      ]
    );

    // Fetch all signatures including the newly added one
    const [allSigs] = await pool.query(
      'SELECT signer_name as signerName, signer_type as signerType, subcontractor_company as subcontractorCompany, signature_data as signatureData, signed_at as signedAt FROM signatures WHERE submission_id = ? ORDER BY signed_at ASC',
      [sub.id]
    );

    let parsedResponses = [];
    try {
      parsedResponses = JSON.parse(sub.submission_data || '[]');
    } catch (e) {}

    // Re-stamp PDF with all signatures
    const newPdfPath = await generateSignedSafetyPdf({
      formTitle: sub.form_title,
      companyName: sub.company_name || 'Maxx North America Services',
      companyAddress: sub.company_address || '',
      companyPhone: sub.company_phone || '',
      companyEmail: sub.company_email || '',
      companyLogo: sub.company_logo || null,
      divisionName: sub.division_name || 'General Safety',
      jobNumber: sub.job_number || 'General',
      technicianName: 'Authorized Signatures',
      technicianEmail: '',
      submissionData: parsedResponses,
      signatures: allSigs,
      signedAt: sub.submitted_at,
      ipAddress,
      formIdToken: token
    });

    // Update submission with new PDF path
    await pool.query('UPDATE form_submissions SET pdf_path = ? WHERE id = ?', [newPdfPath, sub.id]);

    // Mark any matching pending signature requests as completed
    await pool.query(
      `UPDATE signature_requests
       SET status = 'completed', signed_at = NOW()
       WHERE remote_token = ? AND status = 'pending'`,
      [token]
    );

    res.json({
      message: 'Remote signature recorded and stamped successfully',
      pdfPath: newPdfPath
    });
  } catch (err) {
    console.error('Remote sign error:', err);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/forms/submissions/:id/request-signature - Send signature request to user or client
router.post('/submissions/:id/request-signature', authenticateToken, async (req, res) => {
  try {
    const submissionId = req.params.id;
    const companyId = req.user.companyId || 1;
    const { recipientUserId, recipientName, recipientEmail, recipientType, sendEmail, dueAt } = req.body;

    const [subs] = await pool.query(
      'SELECT id, remote_token FROM form_submissions WHERE id = ? AND company_id = ?',
      [submissionId, companyId]
    );

    if (subs.length === 0) {
      return res.status(404).json({ error: 'Form submission not found' });
    }

    const sub = subs[0];
    const remoteToken = sub.remote_token || crypto.randomUUID();

    if (!sub.remote_token) {
      await pool.query('UPDATE form_submissions SET remote_token = ? WHERE id = ?', [remoteToken, sub.id]);
    }

    let formattedDueAt = null;
    if (dueAt) {
      const parsedDue = new Date(dueAt);
      if (!Number.isNaN(parsedDue.getTime())) {
        formattedDueAt = parsedDue.toISOString().slice(0, 19).replace('T', ' ');
      }
    }

    const [result] = await pool.query(
      `INSERT INTO signature_requests (company_id, submission_id, requested_by_user_id, recipient_user_id, recipient_name, recipient_email, recipient_type, remote_token, due_at, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        companyId,
        submissionId,
        req.user.id,
        recipientUserId || null,
        recipientName || null,
        recipientEmail || null,
        recipientType || 'worker',
        remoteToken,
        formattedDueAt
      ]
    );

    // Dispatch email only for external recipients (or if explicitly requested)
    let emailSent = false;
    let emailPreviewUrl = null;
    const shouldSendEmail = Boolean(
      recipientEmail && recipientEmail.includes('@') && (!recipientUserId || sendEmail === true)
    );
    if (shouldSendEmail) {
      try {
        const [fullSubs] = await pool.query(
          `SELECT fs.*, cf.title as form_title, d.name as division_name,
                  j.job_number, j.title as job_title, c.name as company_name
           FROM form_submissions fs
           JOIN custom_forms cf ON fs.form_id = cf.id
           JOIN companies c ON fs.company_id = c.id
           LEFT JOIN divisions d ON fs.division_id = d.id
           LEFT JOIN jobs j ON fs.job_id = j.id
           WHERE fs.id = ?`,
          [submissionId]
        );

        if (fullSubs.length > 0) {
          const s = fullSubs[0];
          const origin = req.headers.origin || 'http://localhost:5173';
          const mailRes = await sendSafetyDocumentEmail({
            to: recipientEmail,
            recipientName: recipientName || 'Valued Partner',
            companyName: s.company_name,
            formTitle: s.form_title,
            jobNumber: s.job_number || 'General',
            divisionName: s.division_name || 'Safety Compliance',
            pdfFilePath: s.pdf_path,
            remoteToken,
            isSignatureRequest: true,
            origin
          });
          emailSent = true;
          emailPreviewUrl = mailRes.previewUrl;
        }
      } catch (mailErr) {
        console.warn('Failed to send signature request email:', mailErr.message);
      }
    }

    res.status(201).json({
      message: emailSent
        ? `Signature request and notification email sent to ${recipientEmail}`
        : 'Signature request recorded successfully',
      requestId: result.insertId,
      remoteToken,
      remoteUrl: `/sign-remote/${remoteToken}`,
      emailSent,
      emailPreviewUrl
    });
  } catch (err) {
    console.error('Request signature error:', err);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/forms/submissions/:id/send-email - Send official signed safety document PDF to client
router.post('/submissions/:id/send-email', authenticateToken, async (req, res) => {
  try {
    const submissionId = req.params.id;
    const companyId = req.user.companyId || 1;
    const { recipientEmail, recipientName, customMessage, isSignatureRequest } = req.body;

    if (!recipientEmail || !recipientEmail.includes('@')) {
      return res.status(400).json({ error: 'A valid recipient email address is required.' });
    }

    const [subs] = await pool.query(
      `SELECT fs.*, cf.title as form_title, d.name as division_name,
              j.job_number, j.title as job_title, c.name as company_name
       FROM form_submissions fs
       JOIN custom_forms cf ON fs.form_id = cf.id
       JOIN companies c ON fs.company_id = c.id
       LEFT JOIN divisions d ON fs.division_id = d.id
       LEFT JOIN jobs j ON fs.job_id = j.id
       WHERE fs.id = ? AND fs.company_id = ?`,
      [submissionId, companyId]
    );

    if (subs.length === 0) {
      return res.status(404).json({ error: 'Form submission not found' });
    }

    const sub = subs[0];
    const origin = req.headers.origin || 'http://localhost:5173';

    const emailResult = await sendSafetyDocumentEmail({
      to: recipientEmail,
      recipientName: recipientName || 'Valued Client',
      companyName: sub.company_name,
      formTitle: sub.form_title,
      jobNumber: sub.job_number || 'General',
      divisionName: sub.division_name || 'Safety Compliance',
      customMessage: customMessage || '',
      pdfFilePath: sub.pdf_path,
      remoteToken: sub.remote_token,
      isSignatureRequest: Boolean(isSignatureRequest),
      origin
    });

    res.json({
      success: true,
      message: `Safety document successfully sent to ${recipientEmail}`,
      details: emailResult
    });
  } catch (err) {
    console.error('Email document error:', err);
    res.status(500).json({ error: 'Failed to send document email: ' + err.message });
  }
});

// POST /api/forms/submissions/send-batch-email - Send multiple selected safety documents in one email
router.post('/submissions/send-batch-email', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const { submissionIds, recipientEmail, recipientName, customMessage } = req.body;

    if (!recipientEmail || !recipientEmail.includes('@')) {
      return res.status(400).json({ error: 'A valid recipient email address is required.' });
    }

    if (!Array.isArray(submissionIds) || submissionIds.length === 0) {
      return res.status(400).json({ error: 'Please select at least one document to send.' });
    }

    const formSubIds = submissionIds.filter((id) => !String(id).startsWith('doc_'));
    const docSignoffIds = submissionIds
      .filter((id) => String(id).startsWith('doc_'))
      .map((id) => Number(String(id).replace('doc_', '')))
      .filter((n) => !Number.isNaN(n));

    let subs = [];
    if (formSubIds.length > 0) {
      const placeholders = formSubIds.map(() => '?').join(',');
      const [rows] = await pool.query(
        `SELECT fs.*, cf.title as form_title, d.name as division_name,
                j.job_number, j.title as job_title, c.name as company_name
         FROM form_submissions fs
         JOIN custom_forms cf ON fs.form_id = cf.id
         JOIN companies c ON fs.company_id = c.id
         LEFT JOIN divisions d ON fs.division_id = d.id
         LEFT JOIN jobs j ON fs.job_id = j.id
         WHERE fs.id IN (${placeholders}) AND fs.company_id = ?
         ORDER BY fs.submitted_at DESC`,
        [...formSubIds, companyId]
      );
      subs = rows;
    }

    let docSignoffs = [];
    if (docSignoffIds.length > 0) {
      const docPlaceholders = docSignoffIds.map(() => '?').join(',');
      const [dRows] = await pool.query(
        `SELECT ds.id, ds.signed_at, COALESCE(ds.pdf_path, d.file_path) as pdf_path,
                d.title as doc_title, div_ref.name as division_name,
                j.job_number, c.name as company_name
         FROM document_signoffs ds
         JOIN documents d ON ds.document_id = d.id
         JOIN companies c ON ds.company_id = c.id
         LEFT JOIN divisions div_ref ON d.division_id = div_ref.id
         LEFT JOIN jobs j ON ds.job_id = j.id
         WHERE ds.id IN (${docPlaceholders}) AND ds.company_id = ?
         ORDER BY ds.signed_at DESC`,
        [...docSignoffIds, companyId]
      );
      docSignoffs = dRows;
    }

    if (subs.length === 0 && docSignoffs.length === 0) {
      return res.status(404).json({ error: 'No matching form submissions or signed resources found' });
    }

    const origin = req.headers.origin || 'http://localhost:5173';
    const companyName = subs[0]?.company_name || docSignoffs[0]?.company_name || 'Maxxna Energy Services';

    const documents = [
      ...subs.map((s) => ({
        id: s.id,
        formTitle: s.form_title,
        jobNumber: s.job_number || 'General',
        divisionName: s.division_name || 'Safety Compliance',
        pdfFilePath: s.pdf_path,
        remoteToken: s.remote_token
      })),
      ...docSignoffs.map((d) => ({
        id: `doc_${d.id}`,
        formTitle: d.doc_title,
        jobNumber: d.job_number || 'General',
        divisionName: d.division_name || 'Safety Compliance',
        pdfFilePath: d.pdf_path,
        remoteToken: null
      }))
    ];

    const emailResult = await sendBatchSafetyDocumentsEmail({
      to: recipientEmail,
      recipientName: recipientName || 'Valued Client',
      companyName,
      documents,
      customMessage: customMessage || '',
      origin
    });

    res.json({
      success: true,
      message: `Successfully dispatched package of ${documents.length} safety documents to ${recipientEmail}`,
      details: emailResult,
      documentsCount: documents.length
    });
  } catch (err) {
    console.error('Batch email error:', err);
    res.status(500).json({ error: 'Failed to send batch documents email: ' + err.message });
  }
});

// GET /api/forms/submissions/history - Get signed document history scoped to company
router.get('/submissions/history', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const { startDate, endDate, jobId, divisionId, technicianId } = req.query;

    let query = `
      SELECT fs.id, fs.form_id, fs.submitted_at, fs.pdf_path, fs.remote_token, fs.status, fs.revision, fs.parent_submission_id, fs.submission_data,
             cf.title as form_title,
             j.job_number, j.title as job_title,
             d.name as division_name,
             u.first_name, u.last_name, u.email as technician_email,
             COUNT(s.id) as total_signatures,
             GROUP_CONCAT(CONCAT(s.signer_name, ' (', s.signer_type, ')') SEPARATOR ', ') as signers_list
      FROM form_submissions fs
      JOIN custom_forms cf ON fs.form_id = cf.id
      LEFT JOIN jobs j ON fs.job_id = j.id
      LEFT JOIN divisions d ON fs.division_id = d.id
      JOIN users u ON fs.technician_id = u.id
      LEFT JOIN signatures s ON fs.id = s.submission_id
      WHERE fs.company_id = ? AND fs.status != 'in_progress'
    `;
    const params = [companyId];

    if (!isSafetyOrAdminUser(req)) {
      query += ` AND cf.safety_only = 0`;
    }

    if (req.user.role === 'technician') {
      query += ` AND (
        fs.technician_id = ?
        OR EXISTS (SELECT 1 FROM signatures sig WHERE sig.submission_id = fs.id AND sig.user_id = ?)
        OR EXISTS (SELECT 1 FROM signature_requests sr WHERE sr.submission_id = fs.id AND (sr.recipient_user_id = ? OR sr.recipient_email = ?))
      )`;
      params.push(req.user.id, req.user.id, req.user.id, req.user.email);
    } else if (technicianId) {
      query += ` AND fs.technician_id = ?`;
      params.push(technicianId);
    }

    if (jobId) {
      query += ` AND fs.job_id = ?`;
      params.push(jobId);
    }

    if (divisionId) {
      query += ` AND fs.division_id = ?`;
      params.push(divisionId);
    }

    if (startDate) {
      query += ` AND fs.submitted_at >= ?`;
      params.push(startDate);
    }

    if (endDate) {
      query += ` AND fs.submitted_at <= ?`;
      params.push(endDate);
    }

    query += ` GROUP BY fs.id ORDER BY fs.submitted_at DESC`;

    const [rows] = await pool.query(query, params);

    // Also include signed JSA / SWP / safety resource PDFs from document_signoffs
    let resQuery = `
      SELECT ds.id, ds.document_id, ds.signed_at as submitted_at, COALESCE(ds.pdf_path, d.file_path) as pdf_path, ds.signer_name,
             d.title as doc_title,
             COALESCE(
               f.name,
               CASE
                 WHEN LOWER(d.title) LIKE '%swp%' OR LOWER(d.title) LIKE '%safe work%' THEN 'SWP'
                 WHEN LOWER(d.title) LIKE '%jsa%' OR LOWER(d.title) LIKE '%jha%' THEN 'JSA'
                 ELSE 'JSA / SWP'
               END
             ) as form_title,
             j.job_number, j.title as job_title,
             div_ref.name as division_name
      FROM document_signoffs ds
      JOIN documents d ON ds.document_id = d.id
      LEFT JOIN folders f ON d.folder_id = f.id
      LEFT JOIN jobs j ON ds.job_id = j.id
      LEFT JOIN divisions div_ref ON d.division_id = div_ref.id
      WHERE ds.company_id = ?
    `;
    const resParams = [companyId];

    if (req.user.role === 'technician') {
      resQuery += ` AND ds.user_id = ?`;
      resParams.push(req.user.id);
    } else if (technicianId) {
      resQuery += ` AND ds.user_id = ?`;
      resParams.push(technicianId);
    }
    if (jobId) {
      resQuery += ` AND ds.job_id = ?`;
      resParams.push(jobId);
    }
    if (divisionId) {
      resQuery += ` AND d.division_id = ?`;
      resParams.push(divisionId);
    }
    if (startDate) {
      resQuery += ` AND ds.signed_at >= ?`;
      resParams.push(startDate);
    }
    if (endDate) {
      resQuery += ` AND ds.signed_at <= ?`;
      resParams.push(endDate);
    }

    let resourceRows = [];
    try {
      const [rRows] = await pool.query(resQuery, resParams);
      resourceRows = rRows.map((r) => ({
        id: `doc_${r.id}`,
        document_id: r.document_id,
        submitted_at: r.submitted_at,
        pdf_path: r.pdf_path,
        form_title: r.form_title,
        resource_title: r.doc_title,
        job_number: r.job_number,
        job_title: r.job_title,
        division_name: r.division_name,
        signer_name: r.signer_name,
        total_signatures: 1,
        is_resource_signoff: true
      }));
    } catch {
      // ignore if document_signoffs.pdf_path doesn't exist yet
    }

    const combined = [...rows, ...resourceRows].sort(
      (a, b) => new Date(b.submitted_at) - new Date(a.submitted_at)
    );
    res.json(combined);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
