import express from 'express';
import crypto from 'crypto';
import pool from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { logActivity } from '../utils/activityLogger.js';

const router = express.Router();

export const REQUIRED_VENDOR_DOCS = [
  'WCB Clearance Letter',
  'Certificate of Insurance (COI)',
  'COR / SECOR Certificate',
  'HSE Safety Manual / Program',
  'Site Orientation Sign-Off'
];

let vendorTablesPromise = null;
export async function ensureVendorTables() {
  if (!vendorTablesPromise) {
    vendorTablesPromise = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS vendors (
          id INT AUTO_INCREMENT PRIMARY KEY,
          company_id INT NOT NULL DEFAULT 1,
          name VARCHAR(255) NOT NULL,
          trade_category VARCHAR(120) NULL,
          contact_name VARCHAR(160) NULL,
          contact_email VARCHAR(255) NULL,
          contact_phone VARCHAR(64) NULL,
          portal_token VARCHAR(64) NOT NULL UNIQUE,
          notes TEXT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_v_company (company_id)
        )
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS vendor_documents (
          id INT AUTO_INCREMENT PRIMARY KEY,
          vendor_id INT NOT NULL,
          company_id INT NOT NULL DEFAULT 1,
          doc_type VARCHAR(120) NOT NULL,
          policy_number VARCHAR(120) NULL,
          coverage_amount VARCHAR(80) NULL,
          expiry_date DATE NULL,
          file_data LONGTEXT NULL,
          approval_status VARCHAR(24) NOT NULL DEFAULT 'approved',
          rejection_reason TEXT NULL,
          uploaded_by_vendor TINYINT(1) NOT NULL DEFAULT 0,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_vd_vendor (vendor_id)
        )
      `);
    })().catch((err) => {
      vendorTablesPromise = null;
      console.error('Failed to ensure vendor tables:', err.message);
    });
  }
  return vendorTablesPromise;
}

function computeVendorScore(docs) {
  const today = new Date().toISOString().slice(0, 10);
  let validReq = 0;
  let expiredCount = 0;
  let pendingCount = 0;

  for (const d of docs) {
    if (d.approval_status === 'pending') pendingCount += 1;
    if (d.approval_status === 'approved' && d.expiry_date && String(d.expiry_date).slice(0, 10) < today) {
      expiredCount += 1;
    }
  }

  for (const reqType of REQUIRED_VENDOR_DOCS) {
    const hasValid = docs.some(
      (d) =>
        d.doc_type === reqType &&
        d.approval_status === 'approved' &&
        (!d.expiry_date || String(d.expiry_date).slice(0, 10) >= today)
    );
    if (hasValid) validReq += 1;
  }

  const score = Math.round((validReq / REQUIRED_VENDOR_DOCS.length) * 100);
  const grade = score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 50 ? 'C' : 'F';
  const complianceStatus = score >= 80 && expiredCount === 0 ? 'approved' : score >= 50 ? 'conditional' : 'non_compliant';

  return { score, grade, complianceStatus, validRequiredCount: validReq, totalRequiredCount: REQUIRED_VENDOR_DOCS.length, expiredCount, pendingCount };
}

// PUBLIC (Self-Service Vendor Portal): GET /api/vendors/portal/:token
router.get('/portal/:token', async (req, res) => {
  try {
    await ensureVendorTables();
    const [vendors] = await pool.query(
      `SELECT v.*, c.name AS client_company_name
       FROM vendors v LEFT JOIN companies c ON v.company_id = c.id
       WHERE v.portal_token = ?`,
      [req.params.token]
    );
    if (vendors.length === 0) return res.status(404).json({ error: 'Vendor compliance portal link is invalid.' });
    const vendor = vendors[0];
    const [docs] = await pool.query(
      'SELECT * FROM vendor_documents WHERE vendor_id = ? ORDER BY created_at DESC',
      [vendor.id]
    );
    res.json({
      vendor,
      requiredDocTypes: REQUIRED_VENDOR_DOCS,
      scorecard: computeVendorScore(docs),
      documents: docs
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUBLIC (Self-Service Vendor Portal): POST /api/vendors/portal/:token/documents
router.post('/portal/:token/documents', async (req, res) => {
  try {
    await ensureVendorTables();
    const [vendors] = await pool.query('SELECT * FROM vendors WHERE portal_token = ?', [req.params.token]);
    if (vendors.length === 0) return res.status(404).json({ error: 'Invalid vendor portal link' });
    const vendor = vendors[0];
    const { docType, policyNumber, coverageAmount, expiryDate, fileData } = req.body;
    if (!docType) return res.status(400).json({ error: 'Document type is required' });

    const [result] = await pool.query(
      `INSERT INTO vendor_documents (vendor_id, company_id, doc_type, policy_number, coverage_amount, expiry_date, file_data, approval_status, uploaded_by_vendor)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', 1)`,
      [vendor.id, vendor.company_id, docType, policyNumber || null, coverageAmount || null, expiryDate || null, fileData || null]
    );

    res.status(201).json({ id: result.insertId, approvalStatus: 'pending', success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/vendors - List all vendors with compliance grades & docs
router.get('/', authenticateToken, async (req, res) => {
  try {
    await ensureVendorTables();
    const companyId = req.user.companyId || 1;
    const [vendors] = await pool.query('SELECT * FROM vendors WHERE company_id = ? ORDER BY name ASC', [companyId]);
    const [docs] = await pool.query('SELECT * FROM vendor_documents WHERE company_id = ? ORDER BY created_at DESC', [companyId]);

    const docsByVendor = new Map();
    for (const d of docs) {
      if (!docsByVendor.has(d.vendor_id)) docsByVendor.set(d.vendor_id, []);
      docsByVendor.get(d.vendor_id).push(d);
    }

    const enriched = vendors.map((v) => {
      const vDocs = docsByVendor.get(v.id) || [];
      return {
        ...v,
        documents: vDocs,
        scorecard: computeVendorScore(vDocs)
      };
    });

    const stats = {
      total: enriched.length,
      compliant: enriched.filter((v) => v.scorecard.complianceStatus === 'approved').length,
      nonCompliant: enriched.filter((v) => v.scorecard.complianceStatus !== 'approved').length,
      pendingDocs: docs.filter((d) => d.approval_status === 'pending').length
    };

    res.json({ vendors: enriched, stats, requiredDocTypes: REQUIRED_VENDOR_DOCS });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/vendors - Add a new subcontractor / vendor
router.post('/', authenticateToken, async (req, res) => {
  try {
    await ensureVendorTables();
    const companyId = req.user.companyId || 1;
    const { name, tradeCategory, contactName, contactEmail, contactPhone, notes } = req.body;
    if (!name || !name.trim()) return res.status(400).json({ error: 'Vendor / company name is required' });

    const portalToken = crypto.randomBytes(16).toString('hex');
    const [result] = await pool.query(
      `INSERT INTO vendors (company_id, name, trade_category, contact_name, contact_email, contact_phone, portal_token, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [companyId, name.trim(), tradeCategory || null, contactName || null, contactEmail || null, contactPhone || null, portalToken, notes || null]
    );

    await logActivity(req, {
      action: 'VENDOR_CREATED',
      entityType: 'vendor',
      entityId: result.insertId,
      details: { name: name.trim(), tradeCategory }
    });

    res.status(201).json({ id: result.insertId, portalToken, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/vendors/:id/documents - Admin/Safety uploads compliance doc for vendor
router.post('/:id/documents', authenticateToken, async (req, res) => {
  try {
    await ensureVendorTables();
    const companyId = req.user.companyId || 1;
    const { docType, policyNumber, coverageAmount, expiryDate, fileData } = req.body;
    if (!docType) return res.status(400).json({ error: 'Document type is required' });

    const [result] = await pool.query(
      `INSERT INTO vendor_documents (vendor_id, company_id, doc_type, policy_number, coverage_amount, expiry_date, file_data, approval_status, uploaded_by_vendor)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'approved', 0)`,
      [Number(req.params.id), companyId, docType, policyNumber || null, coverageAmount || null, expiryDate || null, fileData || null]
    );

    await logActivity(req, {
      action: 'VENDOR_DOC_UPLOADED',
      entityType: 'vendor_document',
      entityId: result.insertId,
      details: { vendorId: Number(req.params.id), docType }
    });

    res.status(201).json({ id: result.insertId, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/vendors/documents/:docId/review - Admin approves/rejects vendor-uploaded doc
router.patch('/documents/:docId/review', authenticateToken, async (req, res) => {
  try {
    await ensureVendorTables();
    if (req.user?.role !== 'admin' && req.user?.role !== 'safety') {
      return res.status(403).json({ error: 'Only admins or safety officers can review vendor documents.' });
    }
    const companyId = req.user.companyId || 1;
    const { decision, rejectionReason = null } = req.body;
    if (!['approved', 'rejected'].includes(decision)) return res.status(400).json({ error: 'Invalid decision' });

    await pool.query(
      'UPDATE vendor_documents SET approval_status = ?, rejection_reason = ? WHERE id = ? AND company_id = ?',
      [decision, decision === 'rejected' ? rejectionReason : null, req.params.docId, companyId]
    );

    await logActivity(req, {
      action: decision === 'approved' ? 'VENDOR_DOC_APPROVED' : 'VENDOR_DOC_REJECTED',
      entityType: 'vendor_document',
      entityId: req.params.docId
    });

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/vendors/:id
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    await ensureVendorTables();
    if (req.user?.role !== 'admin' && req.user?.role !== 'safety') {
      return res.status(403).json({ error: 'Only admins or safety officers can remove vendors.' });
    }
    const companyId = req.user.companyId || 1;
    await pool.query('DELETE FROM vendor_documents WHERE vendor_id = ? AND company_id = ?', [req.params.id, companyId]);
    await pool.query('DELETE FROM vendors WHERE id = ? AND company_id = ?', [req.params.id, companyId]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
