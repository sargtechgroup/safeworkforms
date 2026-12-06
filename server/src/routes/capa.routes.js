import express from 'express';
import pool from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { logActivity } from '../utils/activityLogger.js';

const router = express.Router();

let capaTablePromise = null;
export async function ensureCapaTable() {
  if (!capaTablePromise) {
    capaTablePromise = pool
      .query(`
        CREATE TABLE IF NOT EXISTS corrective_actions (
          id INT AUTO_INCREMENT PRIMARY KEY,
          company_id INT NOT NULL DEFAULT 1,
          division_id INT NULL,
          job_id INT NULL,
          submission_id INT NULL,
          equipment_id INT NULL,
          title VARCHAR(255) NOT NULL,
          description TEXT NULL,
          source_form_title VARCHAR(255) NULL,
          source_field_label VARCHAR(255) NULL,
          priority VARCHAR(24) NOT NULL DEFAULT 'medium',
          status VARCHAR(32) NOT NULL DEFAULT 'open',
          assigned_to INT NULL,
          created_by INT NULL,
          due_date DATE NULL,
          resolution_notes TEXT NULL,
          resolution_photo LONGTEXT NULL,
          closed_at DATETIME NULL,
          closed_by INT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX idx_capa_company_status (company_id, status),
          INDEX idx_capa_division (division_id),
          INDEX idx_capa_assigned (assigned_to)
        )
      `)
      .catch((err) => {
        capaTablePromise = null;
        console.error('Failed to ensure corrective_actions table:', err.message);
      });
  }
  return capaTablePromise;
}

/**
 * Auto-generate Corrective Actions from any FAIL / NO / flagged items in a form submission
 */
export async function autoCreateCapasFromSubmission({
  companyId = 1,
  divisionId = null,
  jobId = null,
  submissionId = null,
  formTitle = 'Safety Form',
  responses = [],
  createdBy = null
}) {
  try {
    await ensureCapaTable();
    if (!Array.isArray(responses)) return [];
    const createdIds = [];
    const defaultDue = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    for (const item of responses) {
      const val = String(item?.value ?? '').trim().toUpperCase();
      const isFail = val === 'FAIL' || item?.flagged === true;
      const isNegative3Way = (item?.type === '3way' || item?.type === 'checkbox') && val === 'NO';
      if (!isFail && !isNegative3Way) continue;

      const label = item?.label || 'Inspection Item';
      const title = `Corrective Action: ${label}`.slice(0, 250);
      const description = `Auto-generated from "${formTitle}" (${val || 'Flagged'}). Requires corrective action and photo verification.`;

      const [res] = await pool.query(
        `INSERT INTO corrective_actions
          (company_id, division_id, job_id, submission_id, title, description, source_form_title, source_field_label, priority, status, created_by, due_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'high', 'open', ?, ?)`,
        [
          companyId,
          divisionId || null,
          jobId || null,
          submissionId || null,
          title,
          description,
          formTitle,
          label,
          createdBy || null,
          defaultDue
        ]
      );
      createdIds.push(res.insertId);
    }
    return createdIds;
  } catch (err) {
    console.error('Auto CAPA creation error:', err.message);
    return [];
  }
}

// GET /api/capa - List corrective actions + KPI stats
router.get('/', authenticateToken, async (req, res) => {
  try {
    await ensureCapaTable();
    const companyId = req.user.companyId || 1;
    const { status, priority, divisionId, jobId, assignedTo } = req.query;

    let query = `
      SELECT c.*,
             d.name AS division_name,
             j.job_number, j.title AS job_title,
             CONCAT(au.first_name, ' ', au.last_name) AS assigned_to_name,
             CONCAT(cu.first_name, ' ', cu.last_name) AS created_by_name,
             CONCAT(clu.first_name, ' ', clu.last_name) AS closed_by_name
      FROM corrective_actions c
      LEFT JOIN divisions d ON c.division_id = d.id
      LEFT JOIN jobs j ON c.job_id = j.id
      LEFT JOIN users au ON c.assigned_to = au.id
      LEFT JOIN users cu ON c.created_by = cu.id
      LEFT JOIN users clu ON c.closed_by = clu.id
      WHERE c.company_id = ?
    `;
    const params = [companyId];

    if (status && status !== 'all') {
      query += ' AND c.status = ?';
      params.push(status);
    }
    if (priority && priority !== 'all') {
      query += ' AND c.priority = ?';
      params.push(priority);
    }
    if (divisionId) {
      query += ' AND c.division_id = ?';
      params.push(divisionId);
    }
    if (jobId) {
      query += ' AND c.job_id = ?';
      params.push(jobId);
    }
    if (assignedTo) {
      query += ' AND c.assigned_to = ?';
      params.push(assignedTo);
    }

    query += ` ORDER BY FIELD(c.status, 'open', 'in_progress', 'pending_verification', 'closed'), FIELD(c.priority, 'critical', 'high', 'medium', 'low'), c.due_date ASC, c.created_at DESC`;

    const [rows] = await pool.query(query, params);
    const today = new Date().toISOString().slice(0, 10);

    const stats = {
      total: rows.length,
      open: rows.filter((r) => r.status !== 'closed').length,
      overdue: rows.filter((r) => r.status !== 'closed' && r.due_date && String(r.due_date).slice(0, 10) < today).length,
      critical: rows.filter((r) => r.status !== 'closed' && (r.priority === 'critical' || r.priority === 'high')).length,
      closed: rows.filter((r) => r.status === 'closed').length
    };

    res.json({ actions: rows, stats });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/capa - Create a corrective action
router.post('/', authenticateToken, async (req, res) => {
  try {
    await ensureCapaTable();
    const companyId = req.user.companyId || 1;
    const {
      title,
      description,
      divisionId,
      jobId,
      equipmentId,
      priority = 'medium',
      assignedTo = null,
      dueDate = null,
      sourceFormTitle = null,
      sourceFieldLabel = null
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ error: 'Action title is required' });
    }

    const [result] = await pool.query(
      `INSERT INTO corrective_actions
        (company_id, division_id, job_id, equipment_id, title, description, source_form_title, source_field_label, priority, status, assigned_to, created_by, due_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, ?)`,
      [
        companyId,
        divisionId || null,
        jobId || null,
        equipmentId || null,
        title.trim(),
        description || null,
        sourceFormTitle || null,
        sourceFieldLabel || null,
        priority,
        assignedTo || null,
        req.user.id,
        dueDate || null
      ]
    );

    await logActivity(req, {
      action: 'CAPA_CREATED',
      entityType: 'corrective_action',
      entityId: result.insertId,
      details: { title: title.trim(), priority, assignedTo }
    });

    res.status(201).json({ id: result.insertId, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/capa/:id - Update / assign / close a corrective action with photo proof
router.patch('/:id', authenticateToken, async (req, res) => {
  try {
    await ensureCapaTable();
    const companyId = req.user.companyId || 1;
    const {
      title,
      description,
      priority,
      status,
      assignedTo,
      dueDate,
      resolutionNotes,
      resolutionPhoto
    } = req.body;

    const updates = [];
    const params = [];

    if (title !== undefined && title.trim()) {
      updates.push('title = ?');
      params.push(title.trim());
    }
    if (description !== undefined) {
      updates.push('description = ?');
      params.push(description);
    }
    if (priority !== undefined) {
      updates.push('priority = ?');
      params.push(priority);
    }
    if (assignedTo !== undefined) {
      updates.push('assigned_to = ?');
      params.push(assignedTo || null);
    }
    if (dueDate !== undefined) {
      updates.push('due_date = ?');
      params.push(dueDate || null);
    }
    if (resolutionNotes !== undefined) {
      updates.push('resolution_notes = ?');
      params.push(resolutionNotes);
    }
    if (resolutionPhoto !== undefined) {
      updates.push('resolution_photo = ?');
      params.push(resolutionPhoto || null);
    }
    if (status !== undefined) {
      updates.push('status = ?');
      params.push(status);
      if (status === 'closed') {
        updates.push('closed_at = NOW()', 'closed_by = ?');
        params.push(req.user.id);
      } else {
        updates.push('closed_at = NULL', 'closed_by = NULL');
      }
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No updates provided' });
    }

    params.push(req.params.id, companyId);
    const [result] = await pool.query(
      `UPDATE corrective_actions SET ${updates.join(', ')} WHERE id = ? AND company_id = ?`,
      params
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Corrective action not found' });
    }

    await logActivity(req, {
      action: status === 'closed' ? 'CAPA_CLOSED' : 'CAPA_UPDATED',
      entityType: 'corrective_action',
      entityId: req.params.id,
      details: { status, priority, assignedTo }
    });

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/capa/:id - Delete a corrective action (Admin or Safety)
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    await ensureCapaTable();
    if (req.user?.role !== 'admin' && req.user?.role !== 'safety') {
      return res.status(403).json({ error: 'Only admins or safety officers can delete corrective actions.' });
    }
    const companyId = req.user.companyId || 1;
    const [result] = await pool.query(
      'DELETE FROM corrective_actions WHERE id = ? AND company_id = ?',
      [req.params.id, companyId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Corrective action not found' });
    }
    await logActivity(req, {
      action: 'CAPA_DELETED',
      entityType: 'corrective_action',
      entityId: req.params.id
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
