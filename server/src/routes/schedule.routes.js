import express from 'express';
import pool from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { logActivity } from '../utils/activityLogger.js';

const router = express.Router();

let schedTablePromise = null;
export async function ensureSchedulesTable() {
  if (!schedTablePromise) {
    schedTablePromise = pool
      .query(`
        CREATE TABLE IF NOT EXISTS compliance_schedules (
          id INT AUTO_INCREMENT PRIMARY KEY,
          company_id INT NOT NULL DEFAULT 1,
          form_id INT NOT NULL,
          division_id INT NULL,
          group_id INT NULL,
          job_id INT NULL,
          title VARCHAR(255) NOT NULL,
          frequency VARCHAR(24) NOT NULL DEFAULT 'daily',
          due_time VARCHAR(16) NULL DEFAULT '08:30',
          notify_emails TEXT NULL,
          is_active TINYINT(1) NOT NULL DEFAULT 1,
          last_alert_sent_at DATETIME NULL,
          created_by INT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_cs_company (company_id)
        )
      `)
      .catch((err) => {
        schedTablePromise = null;
        console.error('Failed to ensure compliance_schedules table:', err.message);
      });
  }
  return schedTablePromise;
}

function getPeriodStart(frequency) {
  const now = new Date();
  if (frequency === 'weekly') {
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1);
    const start = new Date(now.getFullYear(), now.getMonth(), diff, 0, 0, 0);
    return start;
  }
  if (frequency === 'monthly') {
    return new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
  }
  // daily
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
}

// GET /api/schedules - List schedules with real-time compliance status
router.get('/', authenticateToken, async (req, res) => {
  try {
    await ensureSchedulesTable();
    const companyId = req.user.companyId || 1;
    const [rows] = await pool.query(
      `SELECT cs.*, cf.title AS form_title, d.name AS division_name, j.job_number, j.title AS job_title
       FROM compliance_schedules cs
       LEFT JOIN custom_forms cf ON cs.form_id = cf.id
       LEFT JOIN divisions d ON cs.division_id = d.id
       LEFT JOIN jobs j ON cs.job_id = j.id
       WHERE cs.company_id = ?
       ORDER BY cs.is_active DESC, cs.created_at DESC`,
      [companyId]
    );

    const now = new Date();
    const enriched = [];

    for (const s of rows) {
      const periodStart = getPeriodStart(s.frequency);
      let subQuery = `
        SELECT COUNT(*) AS cnt, MAX(submitted_at) AS last_submitted
        FROM form_submissions
        WHERE company_id = ? AND form_id = ? AND COALESCE(status, 'signed') != 'draft' AND submitted_at >= ?
      `;
      const params = [companyId, s.form_id, periodStart];
      if (s.division_id) { subQuery += ' AND division_id = ?'; params.push(s.division_id); }
      if (s.job_id) { subQuery += ' AND job_id = ?'; params.push(s.job_id); }

      const [subRows] = await pool.query(subQuery, params);
      const count = Number(subRows[0]?.cnt || 0);
      const lastSubmitted = subRows[0]?.last_submitted || null;

      let complianceStatus = 'compliant';
      if (count === 0) {
        if (s.frequency === 'daily' && s.due_time) {
          const [hh, mm] = String(s.due_time).split(':').map(Number);
          const dueToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh || 8, mm || 30, 0);
          complianceStatus = now > dueToday ? 'overdue_missing' : 'pending';
        } else {
          complianceStatus = 'overdue_missing';
        }
      }

      enriched.push({
        ...s,
        submissions_this_period: count,
        last_submitted_at: lastSubmitted,
        compliance_status: complianceStatus
      });
    }

    const stats = {
      total: enriched.length,
      compliant: enriched.filter((x) => x.is_active && x.compliance_status === 'compliant').length,
      overdue: enriched.filter((x) => x.is_active && x.compliance_status === 'overdue_missing').length,
      pending: enriched.filter((x) => x.is_active && x.compliance_status === 'pending').length
    };

    res.json({ schedules: enriched, stats });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/schedules - Create a new compliance schedule
router.post('/', authenticateToken, async (req, res) => {
  try {
    await ensureSchedulesTable();
    if (req.user?.role !== 'admin' && req.user?.role !== 'safety') {
      return res.status(403).json({ error: 'Only admins or safety officers can manage compliance schedules.' });
    }
    const companyId = req.user.companyId || 1;
    const { formId, divisionId, groupId, jobId, title, frequency = 'daily', dueTime = '08:30', notifyEmails = '' } = req.body;
    if (!formId || !title || !title.trim()) {
      return res.status(400).json({ error: 'Form and schedule title are required' });
    }

    const [result] = await pool.query(
      `INSERT INTO compliance_schedules (company_id, form_id, division_id, group_id, job_id, title, frequency, due_time, notify_emails, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [companyId, Number(formId), divisionId || null, groupId || null, jobId || null, title.trim(), frequency, dueTime || '08:30', notifyEmails || null, req.user.id]
    );

    await logActivity(req, {
      action: 'SCHEDULE_CREATED',
      entityType: 'compliance_schedule',
      entityId: result.insertId,
      details: { title: title.trim(), frequency, dueTime }
    });

    res.status(201).json({ id: result.insertId, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/schedules/check-alerts - Record alert dispatch for overdue missing schedules
router.post('/check-alerts', authenticateToken, async (req, res) => {
  try {
    await ensureSchedulesTable();
    const companyId = req.user.companyId || 1;
    const { scheduleIds = [] } = req.body;
    if (Array.isArray(scheduleIds) && scheduleIds.length > 0) {
      await pool.query(
        'UPDATE compliance_schedules SET last_alert_sent_at = NOW() WHERE id IN (?) AND company_id = ?',
        [scheduleIds.map(Number), companyId]
      );
    }
    await logActivity(req, {
      action: 'COMPLIANCE_ALERTS_DISPATCHED',
      entityType: 'compliance_schedule',
      details: { count: scheduleIds.length, scheduleIds }
    });
    res.json({ success: true, alertedCount: scheduleIds.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/schedules/:id
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    await ensureSchedulesTable();
    if (req.user?.role !== 'admin' && req.user?.role !== 'safety') {
      return res.status(403).json({ error: 'Only admins or safety officers can delete schedules.' });
    }
    const companyId = req.user.companyId || 1;
    await pool.query('DELETE FROM compliance_schedules WHERE id = ? AND company_id = ?', [req.params.id, companyId]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
