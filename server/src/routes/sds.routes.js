import express from 'express';
import pool from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { logActivity } from '../utils/activityLogger.js';

const router = express.Router();

let sdsTablePromise = null;
export async function ensureSdsTable() {
  if (!sdsTablePromise) {
    sdsTablePromise = pool
      .query(`
        CREATE TABLE IF NOT EXISTS sds_sheets (
          id INT AUTO_INCREMENT PRIMARY KEY,
          company_id INT NOT NULL DEFAULT 1,
          division_id INT NULL,
          product_name VARCHAR(255) NOT NULL,
          manufacturer VARCHAR(255) NULL,
          cas_number VARCHAR(80) NULL,
          ghs_hazards_json TEXT NULL,
          first_aid_notes TEXT NULL,
          spill_response TEXT NULL,
          revision_date DATE NULL,
          pdf_data LONGTEXT NULL,
          created_by INT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_sds_company (company_id)
        )
      `)
      .catch((err) => {
        sdsTablePromise = null;
        console.error('Failed to ensure sds_sheets table:', err.message);
      });
  }
  return sdsTablePromise;
}

function enrichSds(row) {
  let reviewDue = false;
  if (row.revision_date) {
    const rev = new Date(String(row.revision_date).slice(0, 10));
    const threeYearsAgo = new Date();
    threeYearsAgo.setFullYear(threeYearsAgo.getFullYear() - 3);
    reviewDue = rev < threeYearsAgo;
  }
  let ghs = [];
  try { ghs = JSON.parse(row.ghs_hazards_json || '[]'); } catch {}
  return { ...row, ghs_hazards: ghs, review_due: reviewDue };
}

// PUBLIC (Job-Site QR Poster target): GET /api/sds/public/:companyId
router.get('/public/:companyId', async (req, res) => {
  try {
    await ensureSdsTable();
    const [rows] = await pool.query(
      'SELECT * FROM sds_sheets WHERE company_id = ? ORDER BY product_name ASC',
      [Number(req.params.companyId) || 1]
    );
    res.json(rows.map(enrichSds));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/sds
router.get('/', authenticateToken, async (req, res) => {
  try {
    await ensureSdsTable();
    const companyId = req.user.companyId || 1;
    const { divisionId } = req.query;
    let sql = 'SELECT * FROM sds_sheets WHERE company_id = ?';
    const params = [companyId];
    if (divisionId) { sql += ' AND (division_id IS NULL OR division_id = ?)'; params.push(divisionId); }
    sql += ' ORDER BY product_name ASC';
    const [rows] = await pool.query(sql, params);
    res.json(rows.map(enrichSds));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/sds
router.post('/', authenticateToken, async (req, res) => {
  try {
    await ensureSdsTable();
    const companyId = req.user.companyId || 1;
    const { productName, manufacturer, casNumber, ghsHazards = [], firstAidNotes, spillResponse, revisionDate, pdfData, divisionId } = req.body;
    if (!productName || !productName.trim()) return res.status(400).json({ error: 'Product name is required' });

    const [result] = await pool.query(
      `INSERT INTO sds_sheets (company_id, division_id, product_name, manufacturer, cas_number, ghs_hazards_json, first_aid_notes, spill_response, revision_date, pdf_data, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        companyId,
        divisionId || null,
        productName.trim(),
        manufacturer || null,
        casNumber || null,
        JSON.stringify(ghsHazards),
        firstAidNotes || null,
        spillResponse || null,
        revisionDate || null,
        pdfData || null,
        req.user.id
      ]
    );

    await logActivity(req, {
      action: 'SDS_ADDED',
      entityType: 'sds_sheet',
      entityId: result.insertId,
      details: { productName: productName.trim() }
    });

    res.status(201).json({ id: result.insertId, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/sds/:id
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    await ensureSdsTable();
    if (req.user?.role !== 'admin' && req.user?.role !== 'safety') {
      return res.status(403).json({ error: 'Only admins or safety officers can delete SDS sheets.' });
    }
    const companyId = req.user.companyId || 1;
    await pool.query('DELETE FROM sds_sheets WHERE id = ? AND company_id = ?', [req.params.id, companyId]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
