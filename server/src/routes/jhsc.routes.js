import express from 'express';
import pool from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { logActivity } from '../utils/activityLogger.js';
import { ensureCapaTable } from './capa.routes.js';

const router = express.Router();

let jhscTablesPromise = null;
export async function ensureJhscTables() {
  if (!jhscTablesPromise) {
    jhscTablesPromise = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS jhsc_meetings (
          id INT AUTO_INCREMENT PRIMARY KEY,
          company_id INT NOT NULL DEFAULT 1,
          division_id INT NULL,
          job_id INT NULL,
          meeting_date DATE NOT NULL,
          title VARCHAR(255) NOT NULL,
          location VARCHAR(255) NULL,
          worker_cochair VARCHAR(160) NULL,
          management_cochair VARCHAR(160) NULL,
          attendees_json LONGTEXT NULL,
          old_business TEXT NULL,
          new_business TEXT NULL,
          inspections_incidents_review TEXT NULL,
          action_items_json LONGTEXT NULL,
          next_meeting_date DATE NULL,
          cochair_signed TINYINT(1) NOT NULL DEFAULT 0,
          worker_signed_by VARCHAR(160) NULL,
          management_signed_by VARCHAR(160) NULL,
          signed_at DATETIME NULL,
          created_by INT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX idx_jhsc_company_date (company_id, meeting_date),
          INDEX idx_jhsc_division (division_id)
        )
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS erp_drills (
          id INT AUTO_INCREMENT PRIMARY KEY,
          company_id INT NOT NULL DEFAULT 1,
          division_id INT NULL,
          job_id INT NULL,
          drill_date DATE NOT NULL,
          scenario_type VARCHAR(100) NOT NULL,
          location VARCHAR(255) NULL,
          conducted_by VARCHAR(160) NULL,
          personnel_count INT NOT NULL DEFAULT 0,
          muster_time_seconds INT NOT NULL DEFAULT 0,
          target_time_seconds INT NOT NULL DEFAULT 300,
          all_accounted TINYINT(1) NOT NULL DEFAULT 1,
          gaps_identified TEXT NULL,
          debrief_notes TEXT NULL,
          linked_capa_id INT NULL,
          created_by INT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_erp_company_date (company_id, drill_date),
          INDEX idx_erp_division (division_id)
        )
      `);
    })().catch((err) => {
      jhscTablesPromise = null;
      console.error('Failed to ensure JHSC / ERP tables:', err.message);
    });
  }
  return jhscTablesPromise;
}

function safeJsonParse(raw, fallback = []) {
  if (!raw) return fallback;
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function isSafetyOrAdmin(user) {
  return ['admin', 'safety', 'manager'].includes(String(user?.role || '').toLowerCase());
}

/**
 * GET /api/jhsc/meetings
 * List JHSC monthly meeting minutes + annual compliance summary
 */
router.get('/meetings', authenticateToken, async (req, res) => {
  try {
    await ensureJhscTables();
    const companyId = req.user.companyId || req.user.company_id || 1;
    const { divisionId } = req.query;

    let sql = `
      SELECT
        m.*,
        d.name AS division_name,
        j.job_number,
        j.title AS job_name,
        CONCAT(u.first_name, ' ', u.last_name) AS created_by_name
      FROM jhsc_meetings m
      LEFT JOIN divisions d ON m.division_id = d.id
      LEFT JOIN jobs j ON m.job_id = j.id
      LEFT JOIN users u ON m.created_by = u.id
      WHERE m.company_id = ?
    `;
    const params = [companyId];

    if (divisionId) {
      sql += ' AND (m.division_id = ? OR m.division_id IS NULL)';
      params.push(divisionId);
    }

    sql += ' ORDER BY m.meeting_date DESC, m.id DESC';

    const [rows] = await pool.query(sql, params);
    const currentYear = new Date().getFullYear();

    let totalThisYear = 0;
    let signedCount = 0;
    let openActionItems = 0;
    let linkedCapas = 0;

    const meetings = rows.map((r) => {
      const attendees = safeJsonParse(r.attendees_json, []);
      const actionItems = safeJsonParse(r.action_items_json, []);
      const year = r.meeting_date ? new Date(r.meeting_date).getFullYear() : null;
      if (year === currentYear) totalThisYear += 1;
      if (r.cochair_signed) signedCount += 1;

      for (const ai of actionItems) {
        if (String(ai?.status || 'open').toLowerCase() !== 'closed') {
          openActionItems += 1;
        }
        if (ai?.capaId) linkedCapas += 1;
      }

      return {
        ...r,
        attendees,
        action_items: actionItems
      };
    });

    res.json({
      meetings,
      stats: {
        total: meetings.length,
        totalThisYear,
        signedCount,
        unsignedCount: meetings.length - signedCount,
        openActionItems,
        linkedCapas
      }
    });
  } catch (err) {
    console.error('GET /api/jhsc/meetings error:', err);
    res.status(500).json({ error: 'Failed to load JHSC meeting minutes' });
  }
});

/**
 * POST /api/jhsc/meetings
 * Create a new JHSC meeting minute record and optionally auto-create linked CAPAs
 */
router.post('/meetings', authenticateToken, async (req, res) => {
  try {
    await ensureJhscTables();
    const companyId = req.user.companyId || req.user.company_id || 1;
    const {
      divisionId = null,
      jobId = null,
      meetingDate,
      title,
      location = '',
      workerCochair = '',
      managementCochair = '',
      attendees = [],
      oldBusiness = '',
      newBusiness = '',
      inspectionsIncidentsReview = '',
      actionItems = [],
      nextMeetingDate = null,
      createCapas = true
    } = req.body;

    if (!meetingDate || !String(title || '').trim()) {
      return res.status(400).json({ error: 'Meeting date and title are required' });
    }

    const cleanAttendees = Array.isArray(attendees)
      ? attendees
          .filter((a) => String(a?.name || '').trim())
          .map((a) => ({
            name: String(a.name).trim(),
            role: ['worker', 'management', 'guest'].includes(a.role) ? a.role : 'worker',
            present: a.present !== false
          }))
      : [];

    const cleanActionItems = Array.isArray(actionItems)
      ? actionItems
          .filter((a) => String(a?.description || '').trim())
          .map((a) => ({
            description: String(a.description).trim(),
            owner: String(a.owner || '').trim(),
            dueDate: a.dueDate || null,
            status: a.status || 'open',
            capaId: null
          }))
      : [];

    const createdCapaIds = [];
    if (createCapas && cleanActionItems.length > 0) {
      await ensureCapaTable();
      const defaultDue = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      for (const item of cleanActionItems) {
        const capaTitle = `JHSC Action: ${item.description}`.slice(0, 250);
        const capaDesc = `Action item carried from JHSC Meeting "${String(title).trim()}" (${meetingDate}).${
          item.owner ? ` Responsible Party: ${item.owner}.` : ''
        }`;
        const [capaRes] = await pool.query(
          `INSERT INTO corrective_actions
            (company_id, division_id, job_id, title, description, source_form_title, source_field_label, priority, status, created_by, due_date)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'medium', 'open', ?, ?)`,
          [
            companyId,
            divisionId || null,
            jobId || null,
            capaTitle,
            capaDesc,
            `JHSC Minutes: ${String(title).trim()}`.slice(0, 250),
            item.owner || 'JHSC Committee',
            req.user.id,
            item.dueDate || defaultDue
          ]
        );
        item.capaId = capaRes.insertId;
        createdCapaIds.push(capaRes.insertId);
      }
    }

    const [insertRes] = await pool.query(
      `INSERT INTO jhsc_meetings (
        company_id, division_id, job_id, meeting_date, title, location,
        worker_cochair, management_cochair, attendees_json,
        old_business, new_business, inspections_incidents_review,
        action_items_json, next_meeting_date, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        companyId,
        divisionId || null,
        jobId || null,
        meetingDate,
        String(title).trim(),
        String(location || '').trim() || null,
        String(workerCochair || '').trim() || null,
        String(managementCochair || '').trim() || null,
        JSON.stringify(cleanAttendees),
        String(oldBusiness || '').trim() || null,
        String(newBusiness || '').trim() || null,
        String(inspectionsIncidentsReview || '').trim() || null,
        JSON.stringify(cleanActionItems),
        nextMeetingDate || null,
        req.user.id
      ]
    );

    await logActivity({
      companyId,
      userId: req.user.id,
      userName: req.user.name,
      action: 'JHSC_MEETING_LOGGED',
      resourceType: 'jhsc_meeting',
      resourceId: insertRes.insertId,
      details: {
        title: String(title).trim(),
        meetingDate,
        actionItemsCount: cleanActionItems.length,
        createdCapaIds
      },
      req
    });

    res.status(201).json({
      id: insertRes.insertId,
      createdCapaIds,
      message: 'JHSC meeting minutes recorded'
    });
  } catch (err) {
    console.error('POST /api/jhsc/meetings error:', err);
    res.status(500).json({ error: 'Failed to save JHSC meeting minutes' });
  }
});

/**
 * PATCH /api/jhsc/meetings/:id/sign
 * Record Co-Chair sign-off on JHSC meeting minutes
 */
router.patch('/meetings/:id/sign', authenticateToken, async (req, res) => {
  try {
    await ensureJhscTables();
    const companyId = req.user.companyId || req.user.company_id || 1;
    const { id } = req.params;
    const { workerSignedBy, managementSignedBy } = req.body || {};

    const [existing] = await pool.query(
      'SELECT * FROM jhsc_meetings WHERE id = ? AND company_id = ?',
      [id, companyId]
    );
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Meeting minutes not found' });
    }

    const row = existing[0];
    const wSign = String(workerSignedBy || row.worker_cochair || req.user.name).trim();
    const mSign = String(managementSignedBy || row.management_cochair || req.user.name).trim();

    await pool.query(
      `UPDATE jhsc_meetings
       SET cochair_signed = 1,
           worker_signed_by = ?,
           management_signed_by = ?,
           signed_at = NOW()
       WHERE id = ? AND company_id = ?`,
      [wSign, mSign, id, companyId]
    );

    await logActivity({
      companyId,
      userId: req.user.id,
      userName: req.user.name,
      action: 'JHSC_MEETING_SIGNED',
      resourceType: 'jhsc_meeting',
      resourceId: Number(id),
      details: { workerSignedBy: wSign, managementSignedBy: mSign },
      req
    });

    res.json({ success: true, workerSignedBy: wSign, managementSignedBy: mSign });
  } catch (err) {
    console.error('PATCH /api/jhsc/meetings/:id/sign error:', err);
    res.status(500).json({ error: 'Failed to sign JHSC meeting minutes' });
  }
});

/**
 * DELETE /api/jhsc/meetings/:id
 */
router.delete('/meetings/:id', authenticateToken, async (req, res) => {
  try {
    await ensureJhscTables();
    if (!isSafetyOrAdmin(req.user)) {
      return res.status(403).json({ error: 'Only administrators or safety officers can delete JHSC records' });
    }
    const companyId = req.user.companyId || req.user.company_id || 1;
    await pool.query('DELETE FROM jhsc_meetings WHERE id = ? AND company_id = ?', [
      req.params.id,
      companyId
    ]);
    res.json({ success: true });
  } catch (err) {
    console.error('DELETE /api/jhsc/meetings/:id error:', err);
    res.status(500).json({ error: 'Failed to delete JHSC meeting minutes' });
  }
});

/**
 * GET /api/jhsc/drills
 * List Emergency Response Plan (ERP) & Evacuation Drill Logs + summary metrics
 */
router.get('/drills', authenticateToken, async (req, res) => {
  try {
    await ensureJhscTables();
    const companyId = req.user.companyId || req.user.company_id || 1;
    const { divisionId } = req.query;

    let sql = `
      SELECT
        e.*,
        d.name AS division_name,
        j.job_number,
        j.title AS job_name,
        CONCAT(u.first_name, ' ', u.last_name) AS created_by_name
      FROM erp_drills e
      LEFT JOIN divisions d ON e.division_id = d.id
      LEFT JOIN jobs j ON e.job_id = j.id
      LEFT JOIN users u ON e.created_by = u.id
      WHERE e.company_id = ?
    `;
    const params = [companyId];

    if (divisionId) {
      sql += ' AND (e.division_id = ? OR e.division_id IS NULL)';
      params.push(divisionId);
    }

    sql += ' ORDER BY e.drill_date DESC, e.id DESC';

    const [rows] = await pool.query(sql, params);
    const currentYear = new Date().getFullYear();

    let totalThisYear = 0;
    let totalMusterSeconds = 0;
    let accountedCount = 0;
    let drillsWithGaps = 0;

    for (const r of rows) {
      const year = r.drill_date ? new Date(r.drill_date).getFullYear() : null;
      if (year === currentYear) totalThisYear += 1;
      totalMusterSeconds += Number(r.muster_time_seconds || 0);
      if (r.all_accounted) accountedCount += 1;
      if (String(r.gaps_identified || '').trim().length > 0) drillsWithGaps += 1;
    }

    res.json({
      drills: rows,
      stats: {
        total: rows.length,
        totalThisYear,
        avgMusterSeconds: rows.length > 0 ? Math.round(totalMusterSeconds / rows.length) : 0,
        accountedRate: rows.length > 0 ? Math.round((accountedCount / rows.length) * 100) : 100,
        drillsWithGaps
      }
    });
  } catch (err) {
    console.error('GET /api/jhsc/drills error:', err);
    res.status(500).json({ error: 'Failed to load ERP drill logs' });
  }
});

/**
 * POST /api/jhsc/drills
 * Log an Emergency Response / Evacuation Drill and optionally auto-create a CAPA for gaps
 */
router.post('/drills', authenticateToken, async (req, res) => {
  try {
    await ensureJhscTables();
    const companyId = req.user.companyId || req.user.company_id || 1;
    const {
      divisionId = null,
      jobId = null,
      drillDate,
      scenarioType = 'Fire Evacuation',
      location = '',
      conductedBy = '',
      personnelCount = 0,
      musterTimeSeconds = 0,
      targetTimeSeconds = 300,
      allAccounted = true,
      gapsIdentified = '',
      debriefNotes = '',
      createCapa = true
    } = req.body;

    if (!drillDate || !String(scenarioType || '').trim()) {
      return res.status(400).json({ error: 'Drill date and scenario type are required' });
    }

    let linkedCapaId = null;
    const cleanGaps = String(gapsIdentified || '').trim();
    if (createCapa && (cleanGaps.length > 0 || !allAccounted)) {
      await ensureCapaTable();
      const defaultDue = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const capaTitle = `ERP Drill Deficiency: ${String(scenarioType).trim()} (${drillDate})`.slice(0, 250);
      const capaDesc = `${
        !allAccounted ? 'Not all personnel were accounted for during muster. ' : ''
      }${cleanGaps || 'Emergency drill gap identified during post-drill debrief.'}`;

      const [capaRes] = await pool.query(
        `INSERT INTO corrective_actions
          (company_id, division_id, job_id, title, description, source_form_title, source_field_label, priority, status, created_by, due_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'high', 'open', ?, ?)`,
        [
          companyId,
          divisionId || null,
          jobId || null,
          capaTitle,
          capaDesc,
          `ERP Drill Log: ${String(scenarioType).trim()}`.slice(0, 250),
          location || 'Emergency Muster',
          req.user.id,
          defaultDue
        ]
      );
      linkedCapaId = capaRes.insertId;
    }

    const [insertRes] = await pool.query(
      `INSERT INTO erp_drills (
        company_id, division_id, job_id, drill_date, scenario_type, location,
        conducted_by, personnel_count, muster_time_seconds, target_time_seconds,
        all_accounted, gaps_identified, debrief_notes, linked_capa_id, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        companyId,
        divisionId || null,
        jobId || null,
        drillDate,
        String(scenarioType).trim(),
        String(location || '').trim() || null,
        String(conductedBy || req.user.name || '').trim() || null,
        Math.max(0, Number(personnelCount) || 0),
        Math.max(0, Number(musterTimeSeconds) || 0),
        Math.max(30, Number(targetTimeSeconds) || 300),
        allAccounted ? 1 : 0,
        cleanGaps || null,
        String(debriefNotes || '').trim() || null,
        linkedCapaId,
        req.user.id
      ]
    );

    await logActivity({
      companyId,
      userId: req.user.id,
      userName: req.user.name,
      action: 'ERP_DRILL_LOGGED',
      resourceType: 'erp_drill',
      resourceId: insertRes.insertId,
      details: {
        scenarioType: String(scenarioType).trim(),
        drillDate,
        personnelCount: Number(personnelCount) || 0,
        musterTimeSeconds: Number(musterTimeSeconds) || 0,
        allAccounted: Boolean(allAccounted),
        linkedCapaId
      },
      req
    });

    res.status(201).json({
      id: insertRes.insertId,
      linkedCapaId,
      message: 'Emergency drill log recorded'
    });
  } catch (err) {
    console.error('POST /api/jhsc/drills error:', err);
    res.status(500).json({ error: 'Failed to save ERP drill log' });
  }
});

/**
 * DELETE /api/jhsc/drills/:id
 */
router.delete('/drills/:id', authenticateToken, async (req, res) => {
  try {
    await ensureJhscTables();
    if (!isSafetyOrAdmin(req.user)) {
      return res.status(403).json({ error: 'Only administrators or safety officers can delete ERP drill logs' });
    }
    const companyId = req.user.companyId || req.user.company_id || 1;
    await pool.query('DELETE FROM erp_drills WHERE id = ? AND company_id = ?', [
      req.params.id,
      companyId
    ]);
    res.json({ success: true });
  } catch (err) {
    console.error('DELETE /api/jhsc/drills/:id error:', err);
    res.status(500).json({ error: 'Failed to delete ERP drill log' });
  }
});

export default router;
