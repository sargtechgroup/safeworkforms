import express from 'express';
import pool from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { ensureCapaTable } from './capa.routes.js';
import { logActivity } from '../utils/activityLogger.js';

const router = express.Router();

let incTablePromise = null;
export async function ensureIncidentsTable() {
  if (!incTablePromise) {
    incTablePromise = pool
      .query(`
        CREATE TABLE IF NOT EXISTS safety_incidents (
          id INT AUTO_INCREMENT PRIMARY KEY,
          company_id INT NOT NULL DEFAULT 1,
          division_id INT NULL,
          job_id INT NULL,
          reported_by INT NULL,
          reported_by_name VARCHAR(255) NULL,
          incident_type VARCHAR(48) NOT NULL DEFAULT 'Near Miss',
          severity VARCHAR(24) NOT NULL DEFAULT 'medium',
          title VARCHAR(255) NOT NULL,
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
      `)
      .catch((err) => {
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
      createCapa = true
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ error: 'Incident title is required' });
    }

    const reporterName = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() || req.user.email || 'Reporter';
    const dt = incidentDate ? new Date(incidentDate) : new Date();

    const [result] = await pool.query(
      `INSERT INTO safety_incidents
        (company_id, division_id, job_id, reported_by, reported_by_name, incident_type, severity, title, description, incident_date, location, wcb_recordable, lost_time_injury, medical_aid, body_parts_json, witnesses_json, five_whys_json, root_cause, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')`,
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
        rootCause || null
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
    const { status, fiveWhys, rootCause, witnesses, wcbRecordable, lostTimeInjury, medicalAid } = req.body;
    const updates = [];
    const params = [];

    if (status !== undefined) { updates.push('status = ?'); params.push(status); }
    if (fiveWhys !== undefined) { updates.push('five_whys_json = ?'); params.push(JSON.stringify(fiveWhys)); }
    if (rootCause !== undefined) { updates.push('root_cause = ?'); params.push(rootCause || null); }
    if (witnesses !== undefined) { updates.push('witnesses_json = ?'); params.push(JSON.stringify(witnesses)); }
    if (wcbRecordable !== undefined) { updates.push('wcb_recordable = ?'); params.push(wcbRecordable ? 1 : 0); }
    if (lostTimeInjury !== undefined) { updates.push('lost_time_injury = ?'); params.push(lostTimeInjury ? 1 : 0); }
    if (medicalAid !== undefined) { updates.push('medical_aid = ?'); params.push(medicalAid ? 1 : 0); }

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
