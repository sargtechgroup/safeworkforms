import express from 'express';
import pool from '../db.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// GET /api/jobs - List jobs with full audit & inspection stats scoped to company
router.get('/', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const [jobs] = await pool.query(
      `SELECT j.*, 
              COUNT(DISTINCT d.id) as doc_count,
              COUNT(DISTINCT a.id) as audit_count,
              COUNT(DISTINCT fs.id) as submission_count,
              COUNT(DISTINCT CASE WHEN cf.title LIKE '%Tailgate%' THEN fs.id ELSE NULL END) as tailgate_count,
              COUNT(DISTINCT CASE WHEN cf.title LIKE '%Vehicle%' THEN fs.id ELSE NULL END) as vehicle_count,
              COUNT(DISTINCT CASE WHEN cf.title LIKE '%Gas Monitor%' THEN fs.id ELSE NULL END) as gas_bump_count,
              COUNT(DISTINCT CASE WHEN cf.title LIKE '%IIA%' OR cf.title LIKE '%Incident%' THEN fs.id ELSE NULL END) as iia_count,
              MAX(CASE WHEN cf.title LIKE '%Tailgate%' THEN fs.submitted_at ELSE NULL END) as last_tailgate_at,
              MAX(CASE WHEN cf.title LIKE '%Vehicle%' THEN fs.submitted_at ELSE NULL END) as last_vehicle_at,
              MAX(CASE WHEN cf.title LIKE '%Gas Monitor%' THEN fs.submitted_at ELSE NULL END) as last_gas_bump_at,
              MAX(CASE WHEN cf.title LIKE '%IIA%' OR cf.title LIKE '%Incident%' THEN fs.submitted_at ELSE NULL END) as last_iia_at
       FROM jobs j
       LEFT JOIN documents d ON j.id = d.job_id
       LEFT JOIN safety_audits a ON (j.id = a.job_id OR j.job_number = a.job_number)
       LEFT JOIN form_submissions fs ON j.id = fs.job_id
       LEFT JOIN custom_forms cf ON fs.form_id = cf.id
       WHERE j.company_id = ?
       GROUP BY j.id
       ORDER BY j.created_at DESC`,
      [companyId]
    );

    // Calculate compliance health score for each job
    const formatted = jobs.map(j => {
      const tg = Number(j.tailgate_count || 0);
      const veh = Number(j.vehicle_count || 0);
      const gas = Number(j.gas_bump_count || 0);
      const iia = Number(j.iia_count || 0);
      const audits = Number(j.audit_count || 0);

      // Core daily inspection requirements: Tailgate, Vehicle, Gas Bump
      const requirements = [
        { key: 'tailgate', label: 'Daily Tailgate Meeting', formId: 2, count: tg, lastAt: j.last_tailgate_at, satisfied: tg > 0 },
        { key: 'vehicle', label: 'Vehicle Pre-Trip Inspection', formId: 3, count: veh, lastAt: j.last_vehicle_at, satisfied: veh > 0 },
        { key: 'gas_bump', label: 'Gas Monitor Bump Test', formId: 1, count: gas, lastAt: j.last_gas_bump_at, satisfied: gas > 0 },
        { key: 'iia', label: 'IIA Card / Hazard Report', formId: 4, count: iia, lastAt: j.last_iia_at, satisfied: true },
        { key: 'audit', label: 'Site Safety Audit', formId: null, count: audits, lastAt: null, satisfied: audits > 0 }
      ];

      const coreReqs = requirements.filter(r => ['tailgate', 'vehicle', 'gas_bump'].includes(r.key));
      const satisfiedCount = coreReqs.filter(r => r.satisfied).length;
      const complianceScore = Math.round((satisfiedCount / coreReqs.length) * 100);
      const missingRequirements = coreReqs.filter(r => !r.satisfied).map(r => r.label);

      return {
        ...j,
        tailgate_count: tg,
        vehicle_count: veh,
        gas_bump_count: gas,
        iia_count: iia,
        audit_count: audits,
        complianceScore,
        isCompliant: complianceScore === 100,
        missingRequirements,
        requirements
      };
    });

    res.json(formatted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/jobs - Create new job for current company
router.post('/', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const { jobNumber, title, clientName, location, status, startDate, endDate } = req.body;
    if (!jobNumber || !title) {
      return res.status(400).json({ error: 'Job number and title are required' });
    }

    const [existing] = await pool.query(
      'SELECT id FROM jobs WHERE job_number = ? AND company_id = ?',
      [jobNumber, companyId]
    );
    if (existing.length > 0) {
      return res.status(400).json({ error: 'Job number already exists in this company' });
    }

    const [result] = await pool.query(
      `INSERT INTO jobs (company_id, job_number, title, client_name, location, status, start_date, end_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [companyId, jobNumber, title, clientName || null, location || null, status || 'active', startDate || null, endDate || null]
    );

    const jobId = result.insertId;

    res.status(201).json({ id: jobId, jobNumber, title });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

function calcRequiredDays(startDate, endDate) {
  if (!startDate || !endDate) return null;
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 0;
  const totalInclusiveDays = Math.floor((end - start) / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(0, totalInclusiveDays - 2);
}

// PATCH /api/jobs/:id - Update job start/end dates (mob/demob) or status (admin & safety)
router.patch('/:id', authenticateToken, async (req, res) => {
  try {
    if (req.user?.role !== 'admin' && req.user?.role !== 'safety') {
      return res.status(403).json({ error: 'Only admins or safety officers can update job schedule.' });
    }
    const companyId = req.user.companyId || 1;
    const { startDate, endDate, status } = req.body;

    const updates = [];
    const params = [];

    if (startDate !== undefined) {
      updates.push('start_date = ?');
      params.push(startDate || null);
    }
    if (endDate !== undefined) {
      updates.push('end_date = ?');
      params.push(endDate || null);
    }
    if (status !== undefined) {
      updates.push('status = ?');
      params.push(status);
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No updates provided' });
    }

    params.push(req.params.id, companyId);
    await pool.query(
      `UPDATE jobs SET ${updates.join(', ')} WHERE id = ? AND company_id = ?`,
      params
    );

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/jobs/:id - Get single job details with full inspection stats & compliance checklist
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const [jobs] = await pool.query('SELECT * FROM jobs WHERE id = ? AND company_id = ?', [req.params.id, companyId]);
    if (jobs.length === 0) return res.status(404).json({ error: 'Job not found' });
    const job = {
      ...jobs[0],
      required_days: calcRequiredDays(jobs[0].start_date, jobs[0].end_date)
    };

    const [folders] = await pool.query('SELECT * FROM folders WHERE job_id = ? AND company_id = ? ORDER BY name ASC', [req.params.id, companyId]);
    const [docs] = await pool.query(
      `SELECT d.*, u.first_name, u.last_name 
       FROM documents d 
       LEFT JOIN users u ON d.uploaded_by = u.id 
       WHERE d.job_id = ? AND d.company_id = ?
       ORDER BY d.created_at DESC`,
      [req.params.id, companyId]
    );

    // Form submissions for this specific job
    const [submissions] = await pool.query(
      `SELECT fs.id, fs.submitted_at, fs.pdf_path, fs.remote_token, fs.status,
              cf.id as form_id, cf.title as form_title,
              u.first_name, u.last_name
       FROM form_submissions fs
       JOIN custom_forms cf ON fs.form_id = cf.id
       JOIN users u ON fs.technician_id = u.id
       WHERE fs.job_id = ? AND fs.company_id = ? AND fs.status != 'in_progress'
         ${req.user.role === 'admin' || req.user.role === 'safety' ? '' : 'AND cf.safety_only = 0'}
       ORDER BY fs.submitted_at DESC`,
      [req.params.id, companyId]
    );

    // Audits for this job
    const [audits] = await pool.query(
      `SELECT a.*, u.first_name, u.last_name
       FROM safety_audits a
       LEFT JOIN users u ON a.auditor_id = u.id
       WHERE (a.job_id = ? OR a.job_number = ?)
       ORDER BY a.created_at DESC`,
      [req.params.id, job.job_number]
    );

    const tg = submissions.filter(s => s.form_title.toLowerCase().includes('tailgate')).length;
    const veh = submissions.filter(s => s.form_title.toLowerCase().includes('vehicle')).length;
    const gas = submissions.filter(s => s.form_title.toLowerCase().includes('gas monitor')).length;
    const iia = submissions.filter(s => s.form_title.toLowerCase().includes('iia') || s.form_title.toLowerCase().includes('incident')).length;

    const requirements = [
      { key: 'tailgate', label: 'Daily Tailgate Safety Meeting', formId: 2, count: tg, satisfied: tg > 0 },
      { key: 'vehicle', label: 'Commercial Vehicle Pre-Trip', formId: 3, count: veh, satisfied: veh > 0 },
      { key: 'gas_bump', label: 'Gas Monitor Bump Test Log', formId: 1, count: gas, satisfied: gas > 0 },
      { key: 'iia', label: 'IIA Card / Hazard Report', formId: 4, count: iia, satisfied: true },
      { key: 'audit', label: 'Site Safety Audit', formId: null, count: audits.length, satisfied: audits.length > 0 }
    ];

    const coreReqs = requirements.filter(r => ['tailgate', 'vehicle', 'gas_bump'].includes(r.key));
    const satisfiedCount = coreReqs.filter(r => r.satisfied).length;
    const complianceScore = Math.round((satisfiedCount / coreReqs.length) * 100);
    const missingRequirements = coreReqs.filter(r => !r.satisfied).map(r => r.label);

    res.json({
      job: {
        ...job,
        tailgate_count: tg,
        vehicle_count: veh,
        gas_bump_count: gas,
        iia_count: iia,
        audit_count: audits.length,
        complianceScore,
        isCompliant: complianceScore === 100,
        missingRequirements,
        requirements
      },
      folders,
      documents: docs,
      submissions,
      audits
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/jobs/:id/folders - List folders for a job
router.get('/:id/folders', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const [folders] = await pool.query(
      `SELECT f.*, COUNT(d.id) as doc_count 
       FROM folders f 
       LEFT JOIN documents d ON f.id = d.folder_id 
       WHERE f.job_id = ? AND f.company_id = ?
       GROUP BY f.id 
       ORDER BY f.name ASC`,
      [req.params.id, companyId]
    );
    res.json(folders);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/jobs/:id/folders - Create folder in a job
router.post('/:id/folders', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const { name, parentId } = req.body;
    if (!name) return res.status(400).json({ error: 'Folder name is required' });

    const [result] = await pool.query(
      'INSERT INTO folders (company_id, name, job_id, parent_id, created_by) VALUES (?, ?, ?, ?, ?)',
      [companyId, name, req.params.id, parentId || null, req.user.id]
    );

    res.status(201).json({ id: result.insertId, name, jobId: req.params.id, parentId: parentId || null });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
