import express from 'express';
import pool from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { logActivity } from '../utils/activityLogger.js';

const router = express.Router();

let permitTablePromise = null;
export async function ensurePermitsTable() {
  if (!permitTablePromise) {
    permitTablePromise = pool
      .query(`
        CREATE TABLE IF NOT EXISTS work_permits (
          id INT AUTO_INCREMENT PRIMARY KEY,
          company_id INT NOT NULL DEFAULT 1,
          division_id INT NULL,
          job_id INT NULL,
          permit_number VARCHAR(64) NOT NULL,
          permit_type VARCHAR(64) NOT NULL DEFAULT 'Hot Work',
          title VARCHAR(255) NOT NULL,
          location VARCHAR(255) NULL,
          hazards_controls TEXT NULL,
          loto_isolation_points TEXT NULL,
          gas_tests_json TEXT NULL,
          valid_from DATETIME NOT NULL,
          valid_until DATETIME NOT NULL,
          status VARCHAR(32) NOT NULL DEFAULT 'pending_approval',
          requested_by INT NULL,
          requested_by_name VARCHAR(255) NULL,
          approved_by INT NULL,
          approved_by_name VARCHAR(255) NULL,
          approved_at DATETIME NULL,
          closed_at DATETIME NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_wp_company_status (company_id, status)
        )
      `)
      .catch((err) => {
        permitTablePromise = null;
        console.error('Failed to ensure work_permits table:', err.message);
      });
  }
  return permitTablePromise;
}

// GET /api/permits - Live Permit-to-Work status board
router.get('/', authenticateToken, async (req, res) => {
  try {
    await ensurePermitsTable();
    const companyId = req.user.companyId || 1;
    const { divisionId } = req.query;

    let sql = `
      SELECT wp.*, d.name AS division_name, j.job_number, j.title AS job_title
      FROM work_permits wp
      LEFT JOIN divisions d ON wp.division_id = d.id
      LEFT JOIN jobs j ON wp.job_id = j.id
      WHERE wp.company_id = ?
    `;
    const params = [companyId];
    if (divisionId) { sql += ' AND wp.division_id = ?'; params.push(divisionId); }
    sql += " ORDER BY FIELD(wp.status, 'active', 'pending_approval', 'closed'), wp.valid_until ASC";

    const [rows] = await pool.query(sql, params);
    const now = Date.now();
    const enriched = rows.map((r) => {
      const isExpired = r.status === 'active' && new Date(r.valid_until).getTime() < now;
      return {
        ...r,
        effective_status: isExpired ? 'expired' : r.status
      };
    });

    const stats = {
      active: enriched.filter((p) => p.effective_status === 'active').length,
      pending: enriched.filter((p) => p.effective_status === 'pending_approval').length,
      expired: enriched.filter((p) => p.effective_status === 'expired').length,
      closed: enriched.filter((p) => p.effective_status === 'closed').length
    };

    res.json({ permits: enriched, stats });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/permits - Request a new Permit-to-Work
router.post('/', authenticateToken, async (req, res) => {
  try {
    await ensurePermitsTable();
    const companyId = req.user.companyId || 1;
    const {
      divisionId,
      jobId,
      permitType = 'Hot Work',
      title,
      location,
      hazardsControls,
      lotoIsolationPoints,
      validFrom,
      validUntil
    } = req.body;
    if (!title || !title.trim()) return res.status(400).json({ error: 'Permit title / scope is required' });

    const permitNumber = `PTW-${Date.now().toString().slice(-6)}`;
    const requesterName = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() || req.user.email;
    const fromDt = validFrom ? new Date(validFrom) : new Date();
    const untilDt = validUntil ? new Date(validUntil) : new Date(Date.now() + 8 * 3600000);

    const [result] = await pool.query(
      `INSERT INTO work_permits
        (company_id, division_id, job_id, permit_number, permit_type, title, location, hazards_controls, loto_isolation_points, gas_tests_json, valid_from, valid_until, status, requested_by, requested_by_name)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, ?, 'pending_approval', ?, ?)`,
      [
        companyId,
        divisionId || null,
        jobId || null,
        permitNumber,
        permitType,
        title.trim(),
        location || null,
        hazardsControls || null,
        lotoIsolationPoints || null,
        fromDt,
        untilDt,
        req.user.id,
        requesterName
      ]
    );

    await logActivity(req, {
      action: 'PERMIT_REQUESTED',
      entityType: 'work_permit',
      entityId: result.insertId,
      details: { permitNumber, permitType, title: title.trim() }
    });

    res.status(201).json({ id: result.insertId, permitNumber, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/permits/:id/status - Approve (Activate) or Close a Permit
router.patch('/:id/status', authenticateToken, async (req, res) => {
  try {
    await ensurePermitsTable();
    const companyId = req.user.companyId || 1;
    const { status } = req.body;
    if (!['active', 'closed'].includes(status)) {
      return res.status(400).json({ error: 'Status must be active or closed' });
    }
    const approverName = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() || req.user.email;

    if (status === 'active') {
      await pool.query(
        'UPDATE work_permits SET status = "active", approved_by = ?, approved_by_name = ?, approved_at = NOW() WHERE id = ? AND company_id = ?',
        [req.user.id, approverName, req.params.id, companyId]
      );
    } else {
      await pool.query(
        'UPDATE work_permits SET status = "closed", closed_at = NOW() WHERE id = ? AND company_id = ?',
        [req.params.id, companyId]
      );
    }

    await logActivity(req, {
      action: status === 'active' ? 'PERMIT_APPROVED' : 'PERMIT_CLOSED',
      entityType: 'work_permit',
      entityId: req.params.id
    });

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/permits/:id/gas-test - Append a gas-test reading to a permit
router.post('/:id/gas-test', authenticateToken, async (req, res) => {
  try {
    await ensurePermitsTable();
    const companyId = req.user.companyId || 1;
    const { o2 = '20.9', lel = '0', h2s = '0', co = '0', notes = '' } = req.body;
    const [rows] = await pool.query('SELECT gas_tests_json FROM work_permits WHERE id = ? AND company_id = ?', [req.params.id, companyId]);
    if (rows.length === 0) return res.status(404).json({ error: 'Permit not found' });

    let existing = [];
    try { existing = JSON.parse(rows[0].gas_tests_json || '[]'); } catch {}
    const tester = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() || req.user.email;
    existing.unshift({
      o2, lel, h2s, co, notes,
      tester,
      testedAt: new Date().toISOString()
    });

    await pool.query('UPDATE work_permits SET gas_tests_json = ? WHERE id = ? AND company_id = ?', [JSON.stringify(existing), req.params.id, companyId]);
    res.json({ success: true, gasTests: existing });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
