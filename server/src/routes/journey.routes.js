import express from 'express';
import pool from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { logActivity } from '../utils/activityLogger.js';
import { sendEnterpriseEmail } from '../utils/emailService.js';

const router = express.Router();

let journeyTablePromise = null;
export async function ensureJourneyTable() {
  if (!journeyTablePromise) {
    journeyTablePromise = pool
      .query(`
        CREATE TABLE IF NOT EXISTS journey_plans (
          id INT AUTO_INCREMENT PRIMARY KEY,
          company_id INT NOT NULL DEFAULT 1,
          division_id INT NULL,
          user_id INT NOT NULL,
          worker_name VARCHAR(160) NOT NULL,
          plan_type VARCHAR(24) NOT NULL DEFAULT 'journey',
          origin VARCHAR(255) NULL,
          destination VARCHAR(255) NOT NULL,
          vehicle_unit VARCHAR(80) NULL,
          route_notes TEXT NULL,
          supervisor_contact VARCHAR(160) NULL,
          checkin_interval_mins INT NOT NULL DEFAULT 60,
          eta_at DATETIME NULL,
          last_checkin_at DATETIME NOT NULL,
          next_checkin_due DATETIME NOT NULL,
          last_gps_lat DECIMAL(10,7) NULL,
          last_gps_lng DECIMAL(10,7) NULL,
          status VARCHAR(24) NOT NULL DEFAULT 'active',
          completed_at DATETIME NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_jp_company_status (company_id, status),
          INDEX idx_jp_due (next_checkin_due)
        )
      `)
      .catch((err) => {
        journeyTablePromise = null;
        console.error('Failed to ensure journey_plans table:', err.message);
      });
  }
  return journeyTablePromise;
}

// GET /api/journey - List journeys & lone worker sessions with live overdue flags
router.get('/', authenticateToken, async (req, res) => {
  try {
    await ensureJourneyTable();
    const companyId = req.user.companyId || req.user.company_id || 1;
    const { divisionId } = req.query;

    let sql = `
      SELECT jp.*, d.name AS division_name
      FROM journey_plans jp
      LEFT JOIN divisions d ON jp.division_id = d.id
      WHERE jp.company_id = ?
    `;
    const params = [companyId];
    if (divisionId) {
      sql += ' AND (jp.division_id = ? OR jp.division_id IS NULL)';
      params.push(divisionId);
    }
    sql += " ORDER BY FIELD(jp.status, 'sos', 'active', 'completed'), jp.next_checkin_due ASC, jp.id DESC LIMIT 100";

    const [rows] = await pool.query(sql, params);
    const nowMs = Date.now();
    const todayStr = new Date().toISOString().slice(0, 10);

    let activeCount = 0;
    let overdueCount = 0;
    let sosCount = 0;
    let completedToday = 0;

    const plans = rows.map((r) => {
      const dueMs = r.next_checkin_due ? new Date(r.next_checkin_due).getTime() : null;
      const isOverdue = r.status === 'active' && dueMs !== null && dueMs < nowMs;
      const minsRemaining = dueMs !== null ? Math.round((dueMs - nowMs) / 60000) : null;

      if (r.status === 'sos') sosCount += 1;
      else if (r.status === 'active') {
        activeCount += 1;
        if (isOverdue) overdueCount += 1;
      } else if (r.status === 'completed' && r.completed_at && String(r.completed_at).slice(0, 10) === todayStr) {
        completedToday += 1;
      }

      return {
        ...r,
        is_overdue: isOverdue,
        mins_remaining: minsRemaining
      };
    });

    res.json({
      plans,
      stats: { activeCount, overdueCount, sosCount, completedToday }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/journey - Start a Journey Plan or Lone Worker Check-In Timer
router.post('/', authenticateToken, async (req, res) => {
  try {
    await ensureJourneyTable();
    const companyId = req.user.companyId || req.user.company_id || 1;
    const {
      divisionId = null,
      planType = 'journey',
      origin = '',
      destination,
      vehicleUnit = '',
      routeNotes = '',
      supervisorContact = '',
      checkinIntervalMins = 60,
      etaHours = 2,
      gpsLat = null,
      gpsLng = null
    } = req.body;

    if (!String(destination || '').trim()) {
      return res.status(400).json({ error: 'Destination / Site / LSD location is required' });
    }

    const workerName =
      `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() ||
      req.user.email ||
      'Field Worker';
    const interval = Math.max(15, Math.min(480, Number(checkinIntervalMins) || 60));
    const now = new Date();
    const nextDue = new Date(now.getTime() + interval * 60000);
    const etaAt = etaHours ? new Date(now.getTime() + Number(etaHours) * 3600000) : null;

    const [insertRes] = await pool.query(
      `INSERT INTO journey_plans (
        company_id, division_id, user_id, worker_name, plan_type, origin, destination,
        vehicle_unit, route_notes, supervisor_contact, checkin_interval_mins,
        eta_at, last_checkin_at, next_checkin_due, last_gps_lat, last_gps_lng, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
      [
        companyId,
        divisionId || null,
        req.user.id,
        workerName,
        planType === 'lone_worker' ? 'lone_worker' : 'journey',
        String(origin || '').trim() || null,
        String(destination).trim(),
        String(vehicleUnit || '').trim() || null,
        String(routeNotes || '').trim() || null,
        String(supervisorContact || '').trim() || null,
        interval,
        etaAt,
        now,
        nextDue,
        gpsLat !== null && gpsLat !== '' ? Number(gpsLat) : null,
        gpsLng !== null && gpsLng !== '' ? Number(gpsLng) : null
      ]
    );

    await logActivity(req, {
      action: 'JOURNEY_STARTED',
      entityType: 'journey_plan',
      entityId: insertRes.insertId,
      details: { planType, destination: String(destination).trim(), interval }
    });

    res.status(201).json({ id: insertRes.insertId, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/journey/:id/checkin - Worker confirms safe check-in + updates GPS
router.patch('/:id/checkin', authenticateToken, async (req, res) => {
  try {
    await ensureJourneyTable();
    const companyId = req.user.companyId || req.user.company_id || 1;
    const { gpsLat = null, gpsLng = null } = req.body || {};

    const [rows] = await pool.query(
      'SELECT * FROM journey_plans WHERE id = ? AND company_id = ?',
      [req.params.id, companyId]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Journey record not found' });

    const interval = Number(rows[0].checkin_interval_mins) || 60;
    const now = new Date();
    const nextDue = new Date(now.getTime() + interval * 60000);

    await pool.query(
      `UPDATE journey_plans
       SET status = 'active',
           last_checkin_at = ?,
           next_checkin_due = ?,
           last_gps_lat = COALESCE(?, last_gps_lat),
           last_gps_lng = COALESCE(?, last_gps_lng)
       WHERE id = ? AND company_id = ?`,
      [
        now,
        nextDue,
        gpsLat !== null && gpsLat !== '' ? Number(gpsLat) : null,
        gpsLng !== null && gpsLng !== '' ? Number(gpsLng) : null,
        req.params.id,
        companyId
      ]
    );

    res.json({ success: true, nextCheckinDue: nextDue });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/journey/:id/sos - Trigger Emergency SOS Panic Alert + email dispatch/safety
router.patch('/:id/sos', authenticateToken, async (req, res) => {
  try {
    await ensureJourneyTable();
    const companyId = req.user.companyId || req.user.company_id || 1;
    const { gpsLat = null, gpsLng = null } = req.body || {};

    const [rows] = await pool.query(
      'SELECT * FROM journey_plans WHERE id = ? AND company_id = ?',
      [req.params.id, companyId]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Journey record not found' });

    await pool.query(
      `UPDATE journey_plans
       SET status = 'sos',
           last_gps_lat = COALESCE(?, last_gps_lat),
           last_gps_lng = COALESCE(?, last_gps_lng)
       WHERE id = ? AND company_id = ?`,
      [
        gpsLat !== null && gpsLat !== '' ? Number(gpsLat) : null,
        gpsLng !== null && gpsLng !== '' ? Number(gpsLng) : null,
        req.params.id,
        companyId
      ]
    );

    const plan = rows[0];
    const lat = gpsLat || plan.last_gps_lat;
    const lng = gpsLng || plan.last_gps_lng;

    await logActivity(req, {
      action: 'LONE_WORKER_SOS_TRIGGERED',
      entityType: 'journey_plan',
      entityId: Number(req.params.id),
      details: { worker: plan.worker_name, destination: plan.destination, lat, lng }
    });

    // Email Admins / Safety immediately
    pool
      .query("SELECT email FROM users WHERE company_id = ? AND role IN ('admin', 'safety') AND status = 'active'", [companyId])
      .then(([admins]) => {
        const emails = admins.map((a) => a.email).filter(Boolean);
        if (emails.length > 0) {
          sendEnterpriseEmail({
            to: emails,
            subject: `[EMERGENCY SOS] Lone Worker / Journey Alert: ${plan.worker_name}`,
            html: `
              <div style="font-family:Arial,sans-serif;color:#0f172a;">
                <h2 style="color:#dc2626;">EMERGENCY SOS PANIC ALERT</h2>
                <p><strong>Worker:</strong> ${plan.worker_name}</p>
                <p><strong>Destination / Site:</strong> ${plan.destination}</p>
                <p><strong>Vehicle Unit:</strong> ${plan.vehicle_unit || 'N/A'}</p>
                <p><strong>Last Known GPS:</strong> ${lat && lng ? `${lat}, ${lng}` : 'Not available'}</p>
              </div>
            `
          }).catch(() => {});
        }
      })
      .catch(() => {});

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/journey/:id/complete - Mark Arrived Safely / End Lone Worker Shift
router.patch('/:id/complete', authenticateToken, async (req, res) => {
  try {
    await ensureJourneyTable();
    const companyId = req.user.companyId || req.user.company_id || 1;
    await pool.query(
      `UPDATE journey_plans
       SET status = 'completed', completed_at = NOW()
       WHERE id = ? AND company_id = ?`,
      [req.params.id, companyId]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
