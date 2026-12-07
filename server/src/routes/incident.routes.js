import express from 'express';
import pool from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { ensureCapaTable } from './capa.routes.js';
import { logActivity } from '../utils/activityLogger.js';
import { sendEnterpriseEmail } from '../utils/emailService.js';

const router = express.Router();

let incTablePromise = null;
export async function ensureIncidentsTable() {
  if (!incTablePromise) {
    incTablePromise = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS safety_incidents (
          id INT AUTO_INCREMENT PRIMARY KEY,
          company_id INT NOT NULL DEFAULT 1,
          division_id INT NULL,
          job_id INT NULL,
          reported_by INT NULL,
          reported_by_name VARCHAR(255) NULL,
          incident_type VARCHAR(48) NOT NULL DEFAULT 'Near Miss',
          severity VARCHAR(24) NOT NULL DEFAULT 'medium',
          title VARCHAR(255) NOT NULL DEFAULT 'Safety Incident',
          description TEXT NULL,
          incident_date DATETIME NOT NULL,
          location VARCHAR(255) NULL,
          wcb_recordable TINYINT(1) NOT NULL DEFAULT 0,
          lost_time_injury TINYINT(1) NOT NULL DEFAULT 0,
          medical_aid TINYINT(1) NOT NULL DEFAULT 0,
          body_parts_json TEXT NULL,
          witnesses_json TEXT NULL,
          five_whys_json TEXT NULL,
          root_cause TEXT NULL,
          status VARCHAR(32) NOT NULL DEFAULT 'open',
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_si_company (company_id),
          INDEX idx_si_date (incident_date)
        )
      `);

      // Auto-migrate columns when safety_incidents was created by the legacy metrics script
      const colMigrations = [
        { col: 'reported_by_name', def: 'VARCHAR(255) NULL' },
        { col: 'incident_type', def: "VARCHAR(48) NOT NULL DEFAULT 'Near Miss'" },
        { col: 'severity', def: "VARCHAR(24) NOT NULL DEFAULT 'medium'" },
        { col: 'title', def: "VARCHAR(255) NOT NULL DEFAULT 'Safety Incident'" },
        { col: 'location', def: 'VARCHAR(255) NULL' },
        { col: 'wcb_recordable', def: 'TINYINT(1) NOT NULL DEFAULT 0' },
        { col: 'lost_time_injury', def: 'TINYINT(1) NOT NULL DEFAULT 0' },
        { col: 'medical_aid', def: 'TINYINT(1) NOT NULL DEFAULT 0' },
        { col: 'body_parts_json', def: 'TEXT NULL' },
        { col: 'witnesses_json', def: 'TEXT NULL' },
        { col: 'five_whys_json', def: 'TEXT NULL' },
        { col: 'root_cause', def: 'TEXT NULL' },
        { col: 'gps_lat', def: 'DECIMAL(10,7) NULL' },
        { col: 'gps_lng', def: 'DECIMAL(10,7) NULL' },
        { col: 'map_diagram_json', def: 'LONGTEXT NULL' }
      ];

      for (const { col, def } of colMigrations) {
        const [cols] = await pool.query(
          `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'safety_incidents' AND COLUMN_NAME = ?`,
          [col]
        );
        if (cols.length === 0) {
          await pool.query(`ALTER TABLE safety_incidents ADD COLUMN \`${col}\` ${def}`);
        }
      }

      // Ensure legacy category column (if present) has a default and status supports 'investigating'
      const [catCol] = await pool.query(
        `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'safety_incidents' AND COLUMN_NAME = 'category'`
      );
      if (catCol.length > 0) {
        await pool
          .query(`ALTER TABLE safety_incidents MODIFY COLUMN category VARCHAR(48) NULL DEFAULT 'near_miss'`)
          .catch(() => {});
      }
      await pool
        .query(`ALTER TABLE safety_incidents MODIFY COLUMN status VARCHAR(32) NOT NULL DEFAULT 'open'`)
        .catch(() => {});
    })().catch((err) => {
      incTablePromise = null;
      console.error('Failed to ensure safety_incidents table:', err.message);
    });
  }
  return incTablePromise;
}

// GET /api/incidents - List incidents + TRIF/recordable summary
router.get('/', authenticateToken, async (req, res) => {
  try {
    await ensureIncidentsTable();
    const companyId = req.user.companyId || 1;
    const { divisionId, type, status } = req.query;

    let sql = `
      SELECT si.*, d.name AS division_name, j.job_number, j.title AS job_title
      FROM safety_incidents si
      LEFT JOIN divisions d ON si.division_id = d.id
      LEFT JOIN jobs j ON si.job_id = j.id
      WHERE si.company_id = ?
    `;
    const params = [companyId];
    if (divisionId) { sql += ' AND si.division_id = ?'; params.push(divisionId); }
    if (type && type !== 'all') { sql += ' AND si.incident_type = ?'; params.push(type); }
    if (status && status !== 'all') { sql += ' AND si.status = ?'; params.push(status); }
    sql += ' ORDER BY si.incident_date DESC, si.created_at DESC';

    const [rows] = await pool.query(sql, params);
    const stats = {
      total: rows.length,
      injuries: rows.filter((r) => r.incident_type === 'Injury').length,
      nearMisses: rows.filter((r) => r.incident_type === 'Near Miss').length,
      wcbRecordable: rows.filter((r) => r.wcb_recordable === 1).length,
      lostTime: rows.filter((r) => r.lost_time_injury === 1).length,
      open: rows.filter((r) => r.status !== 'closed').length
    };

    res.json({ incidents: rows, stats });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/incidents - Report an incident / near miss + optional auto-CAPA
router.post('/', authenticateToken, async (req, res) => {
  try {
    await ensureIncidentsTable();
    const companyId = req.user.companyId || 1;
    const {
      divisionId,
      jobId,
      incidentType = 'Near Miss',
      severity = 'medium',
      title,
      description,
      incidentDate,
      location,
      wcbRecordable = false,
      lostTimeInjury = false,
      medicalAid = false,
      bodyParts = [],
      witnesses = [],
      fiveWhys = ['', '', '', '', ''],
      rootCause = '',
      gpsLat = null,
      gpsLng = null,
      mapDiagram = null,
      createCapa = true
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ error: 'Incident title is required' });
    }

    const reporterName = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() || req.user.email || 'Reporter';
    const dt = incidentDate ? new Date(incidentDate) : new Date();
    const latNum = gpsLat !== null && gpsLat !== '' && !Number.isNaN(Number(gpsLat)) ? Number(gpsLat) : null;
    const lngNum = gpsLng !== null && gpsLng !== '' && !Number.isNaN(Number(gpsLng)) ? Number(gpsLng) : null;
    const mapJson = mapDiagram ? (typeof mapDiagram === 'string' ? mapDiagram : JSON.stringify(mapDiagram)) : null;

    const [result] = await pool.query(
      `INSERT INTO safety_incidents
        (company_id, division_id, job_id, reported_by, reported_by_name, incident_type, severity, title, description, incident_date, location, wcb_recordable, lost_time_injury, medical_aid, body_parts_json, witnesses_json, five_whys_json, root_cause, gps_lat, gps_lng, map_diagram_json, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')`,
      [
        companyId,
        divisionId || null,
        jobId || null,
        req.user.id,
        reporterName,
        incidentType,
        severity,
        title.trim(),
        description || null,
        dt,
        location || null,
        wcbRecordable ? 1 : 0,
        lostTimeInjury ? 1 : 0,
        medicalAid ? 1 : 0,
        JSON.stringify(bodyParts || []),
        JSON.stringify(witnesses || []),
        JSON.stringify(fiveWhys || []),
        rootCause || null,
        latNum,
        lngNum,
        mapJson
      ]
    );

    // Optionally feed directly into CAPA
    if (createCapa) {
      await ensureCapaTable();
      const due = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
      await pool.query(
        `INSERT INTO corrective_actions
          (company_id, division_id, job_id, title, description, source_form_title, priority, status, created_by, due_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)`,
        [
          companyId,
          divisionId || null,
          jobId || null,
          `Incident Follow-Up: ${title.trim()}`.slice(0, 250),
          rootCause ? `Root Cause: ${rootCause}\n${description || ''}` : (description || `Follow-up for ${incidentType}`),
          `${incidentType} Report #${result.insertId}`,
          severity === 'critical' || wcbRecordable ? 'critical' : 'high',
          req.user.id,
          due
        ]
      );
    }

    await logActivity(req, {
      action: 'INCIDENT_REPORTED',
      entityType: 'safety_incident',
      entityId: result.insertId,
      details: { incidentType, severity, wcbRecordable: Boolean(wcbRecordable), title: title.trim() }
    });

    // Enterprise Alert: Email Safety/Admins immediately for Critical or WCB Recordable incidents
    if (severity === 'critical' || severity === 'high' || wcbRecordable || lostTimeInjury) {
      pool
        .query("SELECT email FROM users WHERE company_id = ? AND role IN ('admin', 'safety') AND status = 'active'", [companyId])
        .then(([adminRows]) => {
          const emails = adminRows.map((a) => a.email).filter(Boolean);
          if (emails.length > 0) {
            sendEnterpriseEmail({
              to: emails,
              subject: `[${severity.toUpperCase()}] ${incidentType} Reported: ${title.trim()}`,
              html: `
                <div style="font-family:Arial,sans-serif;color:#0f172a;max-width:600px;">
                  <h2 style="color:#be123c;">Immediate Safety Incident Alert</h2>
                  <p><strong>Type:</strong> ${incidentType} | <strong>Severity:</strong> ${severity.toUpperCase()}</p>
                  <p><strong>Title:</strong> ${title.trim()}</p>
                  <p><strong>Location:</strong> ${location || 'Not specified'}</p>
                  <p><strong>Reported By:</strong> ${reporterName}</p>
                  ${wcbRecordable ? '<p style="color:#be123c;font-weight:bold;">Flagged as WCB / OHS Recordable</p>' : ''}
                  <p>${description || ''}</p>
                </div>
              `
            }).catch(() => {});
          }
        })
        .catch(() => {});
    }

    res.status(201).json({ id: result.insertId, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/incidents/:id - Update 5-Whys Root Cause Analysis or close investigation
router.patch('/:id', authenticateToken, async (req, res) => {
  try {
    await ensureIncidentsTable();
    const companyId = req.user.companyId || 1;
    const { status, fiveWhys, rootCause, witnesses, wcbRecordable, lostTimeInjury, medicalAid, gpsLat, gpsLng, mapDiagram } = req.body;
    const updates = [];
    const params = [];

    if (status !== undefined) { updates.push('status = ?'); params.push(status); }
    if (fiveWhys !== undefined) { updates.push('five_whys_json = ?'); params.push(JSON.stringify(fiveWhys)); }
    if (rootCause !== undefined) { updates.push('root_cause = ?'); params.push(rootCause || null); }
    if (witnesses !== undefined) { updates.push('witnesses_json = ?'); params.push(JSON.stringify(witnesses)); }
    if (wcbRecordable !== undefined) { updates.push('wcb_recordable = ?'); params.push(wcbRecordable ? 1 : 0); }
    if (lostTimeInjury !== undefined) { updates.push('lost_time_injury = ?'); params.push(lostTimeInjury ? 1 : 0); }
    if (medicalAid !== undefined) { updates.push('medical_aid = ?'); params.push(medicalAid ? 1 : 0); }
    if (gpsLat !== undefined) {
      updates.push('gps_lat = ?');
      params.push(gpsLat !== null && gpsLat !== '' && !Number.isNaN(Number(gpsLat)) ? Number(gpsLat) : null);
    }
    if (gpsLng !== undefined) {
      updates.push('gps_lng = ?');
      params.push(gpsLng !== null && gpsLng !== '' && !Number.isNaN(Number(gpsLng)) ? Number(gpsLng) : null);
    }
    if (mapDiagram !== undefined) {
      updates.push('map_diagram_json = ?');
      params.push(mapDiagram ? (typeof mapDiagram === 'string' ? mapDiagram : JSON.stringify(mapDiagram)) : null);
    }

    if (updates.length === 0) return res.status(400).json({ error: 'No updates provided' });
    params.push(req.params.id, companyId);
    await pool.query(`UPDATE safety_incidents SET ${updates.join(', ')} WHERE id = ? AND company_id = ?`, params);

    await logActivity(req, {
      action: 'INCIDENT_UPDATED',
      entityType: 'safety_incident',
      entityId: req.params.id,
      details: { status }
    });

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
