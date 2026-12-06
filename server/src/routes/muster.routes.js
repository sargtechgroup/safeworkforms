import express from 'express';
import pool from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { ensureCertificationsTable } from './certification.routes.js';
import { logActivity } from '../utils/activityLogger.js';

const router = express.Router();

let musterTablePromise = null;
export async function ensureMusterTable() {
  if (!musterTablePromise) {
    musterTablePromise = pool
      .query(`
        CREATE TABLE IF NOT EXISTS site_checkins (
          id INT AUTO_INCREMENT PRIMARY KEY,
          company_id INT NOT NULL DEFAULT 1,
          job_id INT NULL,
          division_id INT NULL,
          user_id INT NOT NULL,
          worker_name VARCHAR(255) NOT NULL,
          gps_coords VARCHAR(120) NULL,
          certs_valid TINYINT(1) NOT NULL DEFAULT 1,
          expired_certs_count INT NOT NULL DEFAULT 0,
          muster_status VARCHAR(24) NOT NULL DEFAULT 'on_site',
          checked_in_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          checked_out_at DATETIME NULL,
          INDEX idx_sc_company_active (company_id, checked_out_at),
          INDEX idx_sc_job (job_id)
        )
      `)
      .catch((err) => {
        musterTablePromise = null;
        console.error('Failed to ensure site_checkins table:', err.message);
      });
  }
  return musterTablePromise;
}

// GET /api/muster - Active on-site workers + roll-call status
router.get('/', authenticateToken, async (req, res) => {
  try {
    await ensureMusterTable();
    const companyId = req.user.companyId || 1;
    const { jobId, divisionId } = req.query;

    let sql = `
      SELECT sc.*, j.job_number, j.title AS job_title, d.name AS division_name
      FROM site_checkins sc
      LEFT JOIN jobs j ON sc.job_id = j.id
      LEFT JOIN divisions d ON sc.division_id = d.id
      WHERE sc.company_id = ? AND sc.checked_out_at IS NULL
    `;
    const params = [companyId];
    if (jobId) { sql += ' AND sc.job_id = ?'; params.push(jobId); }
    if (divisionId) { sql += ' AND sc.division_id = ?'; params.push(divisionId); }
    sql += ' ORDER BY sc.checked_in_at DESC';

    const [rows] = await pool.query(sql, params);
    const stats = {
      onSite: rows.length,
      accountedFor: rows.filter((r) => r.muster_status === 'accounted').length,
      missing: rows.filter((r) => r.muster_status === 'missing').length,
      certWarnings: rows.filter((r) => r.expired_certs_count > 0).length
    };

    res.json({ checkins: rows, stats });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/muster/checkin - Worker checks into a Job Site with GPS + automatic certification check
router.post('/checkin', authenticateToken, async (req, res) => {
  try {
    await Promise.all([ensureMusterTable(), ensureCertificationsTable()]);
    const companyId = req.user.companyId || 1;
    const { jobId, divisionId, gpsCoords = null } = req.body;
    const workerName = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() || req.user.email;

    // Check if worker has any expired approved certifications
    const [expiredRows] = await pool.query(
      `SELECT cert_type FROM worker_certifications
       WHERE user_id = ? AND company_id = ? AND COALESCE(approval_status, 'approved') = 'approved'
         AND expiry_date IS NOT NULL AND expiry_date < CURDATE()`,
      [req.user.id, companyId]
    );
    const expiredCount = expiredRows.length;

    // Close any prior open check-in for this worker
    await pool.query(
      'UPDATE site_checkins SET checked_out_at = NOW() WHERE user_id = ? AND company_id = ? AND checked_out_at IS NULL',
      [req.user.id, companyId]
    );

    const [result] = await pool.query(
      `INSERT INTO site_checkins (company_id, job_id, division_id, user_id, worker_name, gps_coords, certs_valid, expired_certs_count, muster_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'on_site')`,
      [companyId, jobId || null, divisionId || null, req.user.id, workerName, gpsCoords || null, expiredCount === 0 ? 1 : 0, expiredCount]
    );

    await logActivity(req, {
      action: 'SITE_CHECKIN',
      entityType: 'site_checkin',
      entityId: result.insertId,
      details: { jobId: jobId || null, gpsCoords, expiredCerts: expiredRows.map((r) => r.cert_type) }
    });

    res.status(201).json({
      id: result.insertId,
      certsValid: expiredCount === 0,
      expiredCerts: expiredRows.map((r) => r.cert_type)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/muster/checkout - Worker checks out of current site
router.post('/checkout', authenticateToken, async (req, res) => {
  try {
    await ensureMusterTable();
    const companyId = req.user.companyId || 1;
    const { checkinId } = req.body;
    if (checkinId) {
      await pool.query('UPDATE site_checkins SET checked_out_at = NOW() WHERE id = ? AND company_id = ?', [checkinId, companyId]);
    } else {
      await pool.query('UPDATE site_checkins SET checked_out_at = NOW() WHERE user_id = ? AND company_id = ? AND checked_out_at IS NULL', [req.user.id, companyId]);
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/muster/:id/status - Emergency Muster Roll Call (accounted | missing | on_site)
router.patch('/:id/status', authenticateToken, async (req, res) => {
  try {
    await ensureMusterTable();
    const companyId = req.user.companyId || 1;
    const { musterStatus } = req.body;
    if (!['on_site', 'accounted', 'missing'].includes(musterStatus)) {
      return res.status(400).json({ error: 'Invalid muster status' });
    }
    await pool.query('UPDATE site_checkins SET muster_status = ? WHERE id = ? AND company_id = ?', [musterStatus, req.params.id, companyId]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
