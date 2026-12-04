import express from 'express';
import pool from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { generateSafetyMetricsReportPdf, generateSafetyMetricsExcelXml } from '../utils/metricsReportGenerator.js';

const router = express.Router();

const requireSafetyOrAdmin = (req, res, next) => {
  if (req.user?.role !== 'admin' && req.user?.role !== 'safety') {
    return res.status(403).json({ error: 'Access denied. Only safety officers and admins can view audits.' });
  }
  next();
};

router.use(authenticateToken, requireSafetyOrAdmin);

// GET /api/audits/stats - Summary compliance & audit stats across company
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;

    // Audits summary
    const [auditSummary] = await pool.query(
      `SELECT 
         COUNT(*) as total_audits,
         SUM(CASE WHEN status = 'passed' THEN 1 ELSE 0 END) as passed_audits,
         SUM(CASE WHEN status = 'conditional' THEN 1 ELSE 0 END) as conditional_audits,
         SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed_audits,
         AVG(score) as avg_score
       FROM safety_audits
       WHERE company_id = ?`,
      [companyId]
    );

    // Inspection forms summary
    const [inspSummary] = await pool.query(
      `SELECT 
         COUNT(fs.id) as total_submissions,
         SUM(CASE WHEN cf.title LIKE '%Tailgate%' THEN 1 ELSE 0 END) as tailgate_count,
         SUM(CASE WHEN cf.title LIKE '%Vehicle%' THEN 1 ELSE 0 END) as vehicle_count,
         SUM(CASE WHEN cf.title LIKE '%Gas Monitor%' THEN 1 ELSE 0 END) as gas_bump_count,
         SUM(CASE WHEN cf.title LIKE '%IIA%' OR cf.title LIKE '%Incident%' THEN 1 ELSE 0 END) as iia_count
       FROM form_submissions fs
       JOIN custom_forms cf ON fs.form_id = cf.id
       WHERE fs.company_id = ?`,
      [companyId]
    );

    res.json({
      audits: {
        total: Number(auditSummary[0]?.total_audits || 0),
        passed: Number(auditSummary[0]?.passed_audits || 0),
        conditional: Number(auditSummary[0]?.conditional_audits || 0),
        failed: Number(auditSummary[0]?.failed_audits || 0),
        avgScore: Math.round(Number(auditSummary[0]?.avg_score || 0))
      },
      inspections: {
        total: Number(inspSummary[0]?.total_submissions || 0),
        tailgates: Number(inspSummary[0]?.tailgate_count || 0),
        vehicles: Number(inspSummary[0]?.vehicle_count || 0),
        gasBumps: Number(inspSummary[0]?.gas_bump_count || 0),
        iiaCards: Number(inspSummary[0]?.iia_count || 0)
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Shared helper to compute comprehensive safety metrics for JSON, PDF, and Excel exports
async function computeSafetyMetrics({ companyId, fromDate, toDate, jobNumber, divisionId }) {
    // 1. Audits summary
    let auditWhere = 'WHERE a.company_id = ?';
    const auditParams = [companyId];
    if (jobNumber) {
      auditWhere += ' AND a.job_number = ?';
      auditParams.push(jobNumber);
    }
    if (divisionId) {
      auditWhere += ' AND a.division_id = ?';
      auditParams.push(divisionId);
    }
    if (fromDate) {
      auditWhere += ' AND a.created_at >= ?';
      auditParams.push(`${fromDate} 00:00:00`);
    }
    if (toDate) {
      auditWhere += ' AND a.created_at <= ?';
      auditParams.push(`${toDate} 23:59:59`);
    }

    const [auditRows] = await pool.query(
      `SELECT
         COUNT(*) as total_audits,
         SUM(CASE WHEN a.status = 'passed' THEN 1 ELSE 0 END) as passed_audits,
         SUM(CASE WHEN a.status = 'conditional' THEN 1 ELSE 0 END) as conditional_audits,
         SUM(CASE WHEN a.status = 'failed' THEN 1 ELSE 0 END) as failed_audits,
         AVG(a.score) as avg_score
       FROM safety_audits a
       ${auditWhere}`,
      auditParams
    );

    // 2. Form submissions breakdown
    let subWhere = 'WHERE fs.company_id = ?';
    const subParams = [companyId];
    if (jobNumber) {
      subWhere += ' AND j.job_number = ?';
      subParams.push(jobNumber);
    }
    if (divisionId) {
      subWhere += ' AND fs.division_id = ?';
      subParams.push(divisionId);
    }
    if (fromDate) {
      subWhere += ' AND fs.submitted_at >= ?';
      subParams.push(`${fromDate} 00:00:00`);
    }
    if (toDate) {
      subWhere += ' AND fs.submitted_at <= ?';
      subParams.push(`${toDate} 23:59:59`);
    }

    const [subRows] = await pool.query(
      `SELECT
         COUNT(fs.id) as total_submissions,
         SUM(CASE WHEN LOWER(cf.title) LIKE '%flha%' THEN 1 ELSE 0 END) as flha_count,
         SUM(CASE WHEN LOWER(cf.title) LIKE '%tailgate%' THEN 1 ELSE 0 END) as tailgate_count,
         SUM(CASE WHEN LOWER(cf.title) LIKE '%vehicle%' OR LOWER(cf.title) LIKE '%pre-trip%' THEN 1 ELSE 0 END) as vehicle_count,
         SUM(CASE WHEN LOWER(cf.title) LIKE '%gas monitor%' OR LOWER(cf.title) LIKE '%bump%' THEN 1 ELSE 0 END) as gas_bump_count,
         SUM(CASE WHEN LOWER(cf.title) LIKE '%iia%' OR LOWER(cf.title) LIKE '%incident%' THEN 1 ELSE 0 END) as iia_count,
         SUM(CASE WHEN LOWER(cf.title) LIKE '%site visit%' THEN 1 ELSE 0 END) as site_visit_count
       FROM form_submissions fs
       JOIN custom_forms cf ON fs.form_id = cf.id
       LEFT JOIN jobs j ON fs.job_id = j.id
       ${subWhere}`,
      subParams
    );

    // 3. JSA / SWP resource sign-offs
    let dsWhere = 'WHERE ds.company_id = ?';
    const dsParams = [companyId];
    if (jobNumber) {
      dsWhere += ' AND j.job_number = ?';
      dsParams.push(jobNumber);
    }
    if (divisionId) {
      dsWhere += ' AND d.division_id = ?';
      dsParams.push(divisionId);
    }
    if (fromDate) {
      dsWhere += ' AND ds.signed_at >= ?';
      dsParams.push(`${fromDate} 00:00:00`);
    }
    if (toDate) {
      dsWhere += ' AND ds.signed_at <= ?';
      dsParams.push(`${toDate} 23:59:59`);
    }

    let jsaSwpCount = 0;
    try {
      const [dsRows] = await pool.query(
        `SELECT COUNT(ds.id) as signoff_count
         FROM document_signoffs ds
         JOIN documents d ON ds.document_id = d.id
         LEFT JOIN jobs j ON ds.job_id = j.id
         ${dsWhere}`,
        dsParams
      );
      jsaSwpCount = Number(dsRows[0]?.signoff_count || 0);
    } catch {
      // ignore if table not present
    }

    // 4. Signature requests status
    let sigReqStats = { pending: 0, overdue: 0, completed: 0 };
    try {
      const [srRows] = await pool.query(
        `SELECT
           SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_count,
           SUM(CASE WHEN status = 'pending' AND due_at IS NOT NULL AND due_at < NOW() THEN 1 ELSE 0 END) as overdue_count,
           SUM(CASE WHEN status = 'signed' THEN 1 ELSE 0 END) as completed_count
         FROM signature_requests
         WHERE company_id = ?`,
        [companyId]
      );
      sigReqStats = {
        pending: Number(srRows[0]?.pending_count || 0),
        overdue: Number(srRows[0]?.overdue_count || 0),
        completed: Number(srRows[0]?.completed_count || 0)
      };
    } catch {
      // ignore
    }

    // 5. Breakdown by division
    const [byDivision] = await pool.query(
      `SELECT COALESCE(d.name, 'General / Unassigned') as division_name,
              COUNT(fs.id) as doc_count
       FROM form_submissions fs
       LEFT JOIN divisions d ON fs.division_id = d.id
       LEFT JOIN jobs j ON fs.job_id = j.id
       ${subWhere}
       GROUP BY d.id, d.name
       ORDER BY doc_count DESC`,
      subParams
    );

    // 6. Documents involved grouped in folders (form submissions + signed JSA/SWP resources)
    const [folderSubRows] = await pool.query(
      `SELECT fs.id, cf.title as folder_name, fs.pdf_path, fs.submitted_at as doc_date,
              j.job_number, CONCAT(u.first_name, ' ', u.last_name) as signer_name
       FROM form_submissions fs
       JOIN custom_forms cf ON fs.form_id = cf.id
       JOIN users u ON fs.technician_id = u.id
       LEFT JOIN jobs j ON fs.job_id = j.id
       ${subWhere}
       ORDER BY fs.submitted_at DESC`,
      subParams
    );

    let folderResRows = [];
    try {
      const [rRows] = await pool.query(
        `SELECT ds.id,
                COALESCE(
                  f.name,
                  CASE
                    WHEN LOWER(d.title) LIKE '%swp%' OR LOWER(d.title) LIKE '%safe work%' THEN 'SWP'
                    WHEN LOWER(d.title) LIKE '%jsa%' OR LOWER(d.title) LIKE '%jha%' THEN 'JSA'
                    ELSE 'JSA / SWP'
                  END
                ) as folder_name,
                d.title as doc_title,
                COALESCE(ds.pdf_path, d.file_path) as pdf_path,
                ds.signed_at as doc_date,
                j.job_number,
                ds.signer_name
         FROM document_signoffs ds
         JOIN documents d ON ds.document_id = d.id
         LEFT JOIN folders f ON d.folder_id = f.id
         LEFT JOIN jobs j ON ds.job_id = j.id
         ${dsWhere}
         ORDER BY ds.signed_at DESC`,
        dsParams
      );
      folderResRows = rRows;
    } catch {
      // ignore
    }

    const folderMap = new Map();
    for (const row of folderSubRows) {
      const key = row.folder_name || 'Safety Forms';
      if (!folderMap.has(key)) folderMap.set(key, { name: key, docs: [] });
      folderMap.get(key).docs.push({
        id: `sub_${row.id}`,
        title: row.folder_name,
        pdf_path: row.pdf_path,
        date: row.doc_date,
        job_number: row.job_number || 'General',
        signer_name: row.signer_name
      });
    }
    for (const row of folderResRows) {
      const key = row.folder_name || 'JSA / SWP';
      if (!folderMap.has(key)) folderMap.set(key, { name: key, docs: [] });
      folderMap.get(key).docs.push({
        id: `doc_${row.id}`,
        title: row.doc_title,
        pdf_path: row.pdf_path,
        date: row.doc_date,
        job_number: row.job_number || 'General',
        signer_name: row.signer_name
      });
    }
    const documentsInFolders = Array.from(folderMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );

    // 7. Per-job compliance summary (including start_date, end_date, required active days excl. mob/demob)
    const [jobSummaryRows] = await pool.query(
      `SELECT j.id, j.job_number, j.title, j.status, j.start_date, j.end_date,
              COUNT(DISTINCT fs.id) as docs_count,
              COUNT(DISTINCT CASE WHEN LOWER(cf.title) LIKE '%flha%' THEN fs.id END) as flha_count,
              COUNT(DISTINCT CASE WHEN LOWER(cf.title) LIKE '%tailgate%' THEN fs.id END) as tailgate_count,
              COUNT(DISTINCT CASE WHEN LOWER(cf.title) LIKE '%vehicle%' OR LOWER(cf.title) LIKE '%pre-trip%' THEN fs.id END) as vehicle_count,
              COUNT(DISTINCT CASE WHEN LOWER(cf.title) LIKE '%gas monitor%' OR LOWER(cf.title) LIKE '%bump%' THEN fs.id END) as gas_bump_count,
              COUNT(DISTINCT a.id) as audits_count,
              SUM(CASE WHEN a.status = 'passed' THEN 1 ELSE 0 END) as passed_audits
       FROM jobs j
       LEFT JOIN form_submissions fs ON fs.job_id = j.id
       LEFT JOIN custom_forms cf ON fs.form_id = cf.id
       LEFT JOIN safety_audits a ON a.job_id = j.id
       WHERE j.company_id = ?
       GROUP BY j.id, j.job_number, j.title, j.status, j.start_date, j.end_date
       ORDER BY docs_count DESC, audits_count DESC`,
      [companyId]
    );

    const jobSummary = jobSummaryRows.map((j) => {
      let requiredDays = null;
      if (j.start_date && j.end_date) {
        const start = new Date(j.start_date);
        const end = new Date(j.end_date);
        if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end >= start) {
          const totalDays = Math.floor((end - start) / (1000 * 60 * 60 * 24)) + 1;
          requiredDays = Math.max(0, totalDays - 2);
        } else {
          requiredDays = 0;
        }
      }
      return {
        ...j,
        required_days: requiredDays
      };
    });

    // 8. Canadian Exposure Logs (Hours Worked & KM Driven)
    let expWhere = 'WHERE e.company_id = ?';
    const expParams = [companyId];
    if (jobNumber) {
      expWhere += ' AND j.job_number = ?';
      expParams.push(jobNumber);
    }
    if (divisionId) {
      expWhere += ' AND e.division_id = ?';
      expParams.push(divisionId);
    }
    if (fromDate) {
      expWhere += ' AND e.period_date >= ?';
      expParams.push(fromDate);
    }
    if (toDate) {
      expWhere += ' AND e.period_date <= ?';
      expParams.push(toDate);
    }

    let totalHoursWorked = 0;
    let totalKmDriven = 0;
    let exposureLogs = [];
    try {
      const [expSum] = await pool.query(
        `SELECT COALESCE(SUM(e.hours_worked), 0) as total_hours,
                COALESCE(SUM(e.km_driven), 0) as total_km
         FROM safety_exposure_logs e
         LEFT JOIN jobs j ON e.job_id = j.id
         ${expWhere}`,
        expParams
      );
      totalHoursWorked = Number(expSum[0]?.total_hours || 0);
      totalKmDriven = Number(expSum[0]?.total_km || 0);

      const [expRows] = await pool.query(
        `SELECT e.*, j.job_number, j.title as job_title, d.name as division_name
         FROM safety_exposure_logs e
         LEFT JOIN jobs j ON e.job_id = j.id
         LEFT JOIN divisions d ON e.division_id = d.id
         ${expWhere}
         ORDER BY e.period_date DESC, e.id DESC
         LIMIT 25`,
        expParams
      );
      exposureLogs = expRows;
    } catch {
      // ignore if table missing
    }

    // 9. Canadian Incident & WCB Classification
    let incWhere = 'WHERE inc.company_id = ?';
    const incParams = [companyId];
    if (jobNumber) {
      incWhere += ' AND j.job_number = ?';
      incParams.push(jobNumber);
    }
    if (divisionId) {
      incWhere += ' AND inc.division_id = ?';
      incParams.push(divisionId);
    }
    if (fromDate) {
      incWhere += ' AND inc.incident_date >= ?';
      incParams.push(fromDate);
    }
    if (toDate) {
      incWhere += ' AND inc.incident_date <= ?';
      incParams.push(toDate);
    }

    let incStats = {
      fatality: 0,
      lostTime: 0,
      restrictedWork: 0,
      medicalAid: 0,
      firstAid: 0,
      nearMiss: 0,
      mvi: 0,
      totalRecordable: 0,
      lostDays: 0,
      restrictedDays: 0,
      wcbReportable: 0,
      openCount: 0
    };
    let recentIncidents = [];
    try {
      const [incSum] = await pool.query(
        `SELECT
           SUM(CASE WHEN inc.category = 'fatality' THEN 1 ELSE 0 END) as fatality_count,
           SUM(CASE WHEN inc.category = 'lost_time' THEN 1 ELSE 0 END) as lost_time_count,
           SUM(CASE WHEN inc.category = 'restricted_work' THEN 1 ELSE 0 END) as restricted_work_count,
           SUM(CASE WHEN inc.category = 'medical_aid' THEN 1 ELSE 0 END) as medical_aid_count,
           SUM(CASE WHEN inc.category = 'first_aid' THEN 1 ELSE 0 END) as first_aid_count,
           SUM(CASE WHEN inc.category = 'near_miss' THEN 1 ELSE 0 END) as near_miss_count,
           SUM(CASE WHEN inc.category = 'mvi' THEN 1 ELSE 0 END) as mvi_count,
           COALESCE(SUM(inc.lost_days), 0) as total_lost_days,
           COALESCE(SUM(inc.restricted_days), 0) as total_restricted_days,
           SUM(CASE WHEN inc.wcb_reportable = 1 THEN 1 ELSE 0 END) as wcb_count,
           SUM(CASE WHEN inc.status = 'open' THEN 1 ELSE 0 END) as open_count
         FROM safety_incidents inc
         LEFT JOIN jobs j ON inc.job_id = j.id
         ${incWhere}`,
        incParams
      );
      const r = incSum[0] || {};
      const fatality = Number(r.fatality_count || 0);
      const lostTime = Number(r.lost_time_count || 0);
      const restrictedWork = Number(r.restricted_work_count || 0);
      const medicalAid = Number(r.medical_aid_count || 0);
      incStats = {
        fatality,
        lostTime,
        restrictedWork,
        medicalAid,
        firstAid: Number(r.first_aid_count || 0),
        nearMiss: Number(r.near_miss_count || 0),
        mvi: Number(r.mvi_count || 0),
        totalRecordable: fatality + lostTime + restrictedWork + medicalAid,
        lostDays: Number(r.total_lost_days || 0),
        restrictedDays: Number(r.total_restricted_days || 0),
        wcbReportable: Number(r.wcb_count || 0),
        openCount: Number(r.open_count || 0)
      };

      const [incRows] = await pool.query(
        `SELECT inc.*, j.job_number, j.title as job_title, d.name as division_name
         FROM safety_incidents inc
         LEFT JOIN jobs j ON inc.job_id = j.id
         LEFT JOIN divisions d ON inc.division_id = d.id
         ${incWhere}
         ORDER BY inc.incident_date DESC, inc.id DESC
         LIMIT 25`,
        incParams
      );
      recentIncidents = incRows;
    } catch {
      // ignore if table missing
    }

    // 10. IIA Cards Breakdown (Positive Safety Practices vs Hazard ID vs Near Miss vs First Aid)
    const iiaBreakdown = {
      total: 0,
      positiveSafety: 0,
      hazardId: 0,
      nearMiss: 0,
      firstAid: 0,
      other: 0
    };
    try {
      const [iiaRows] = await pool.query(
        `SELECT fs.submission_data
         FROM form_submissions fs
         JOIN custom_forms cf ON fs.form_id = cf.id
         LEFT JOIN jobs j ON fs.job_id = j.id
         ${subWhere} AND (LOWER(cf.title) LIKE '%iia%' OR LOWER(cf.title) LIKE '%incident%')`,
        subParams
      );
      for (const row of iiaRows) {
        iiaBreakdown.total += 1;
        let parsed = {};
        try {
          parsed = typeof row.submission_data === 'string' ? JSON.parse(row.submission_data) : (row.submission_data || {});
        } catch {
          parsed = {};
        }
        const rawVals = Object.values(parsed)
          .map((v) => String(v || '').toLowerCase())
          .join(' ');
        if (rawVals.includes('positive') || rawVals.includes('good safety') || rawVals.includes('recognition')) {
          iiaBreakdown.positiveSafety += 1;
        } else if (rawVals.includes('near miss')) {
          iiaBreakdown.nearMiss += 1;
        } else if (rawVals.includes('first aid') || rawVals.includes('minor injury')) {
          iiaBreakdown.firstAid += 1;
        } else if (rawVals.includes('hazard') || rawVals.includes('unsafe')) {
          iiaBreakdown.hazardId += 1;
        } else {
          iiaBreakdown.other += 1;
        }
      }
    } catch {
      // ignore
    }

    // Include IIA Near Misses & First Aid in overall classification counts (Positive Safety stays separate as a good practice)
    incStats.nearMiss += iiaBreakdown.nearMiss;
    incStats.firstAid += iiaBreakdown.firstAid;

    // Standard Canadian Rates (200,000-hour base; 1,000,000-km fleet base)
    const trif = totalHoursWorked > 0 ? Number(((incStats.totalRecordable * 200000) / totalHoursWorked).toFixed(2)) : 0;
    const ltif = totalHoursWorked > 0 ? Number(((incStats.lostTime * 200000) / totalHoursWorked).toFixed(2)) : 0;
    const dartRate = totalHoursWorked > 0
      ? Number((((incStats.lostTime + incStats.restrictedWork) * 200000) / totalHoursWorked).toFixed(2))
      : 0;
    const severityRate = totalHoursWorked > 0
      ? Number((((incStats.lostDays + incStats.restrictedDays) * 200000) / totalHoursWorked).toFixed(2))
      : 0;
    const mviRate = totalKmDriven > 0 ? Number(((incStats.mvi * 1000000) / totalKmDriven).toFixed(2)) : 0;

    // 11. Exposure & Canadian Rates per Section (Division)
    let exposureByDivision = [];
    try {
      const [allDivs] = await pool.query(
        'SELECT id, name FROM divisions WHERE company_id = ? ORDER BY name ASC',
        [companyId]
      );
      const [divExpRows] = await pool.query(
        `SELECT e.division_id,
                COALESCE(SUM(e.hours_worked), 0) as hours_worked,
                COALESCE(SUM(e.km_driven), 0) as km_driven
         FROM safety_exposure_logs e
         LEFT JOIN jobs j ON e.job_id = j.id
         ${expWhere}
         GROUP BY e.division_id`,
        expParams
      );
      const [divIncRows] = await pool.query(
        `SELECT inc.division_id,
                SUM(CASE WHEN inc.category IN ('fatality','lost_time','restricted_work','medical_aid') THEN 1 ELSE 0 END) as recordables,
                SUM(CASE WHEN inc.category = 'lost_time' THEN 1 ELSE 0 END) as lost_time,
                SUM(CASE WHEN inc.category = 'restricted_work' THEN 1 ELSE 0 END) as restricted_work,
                SUM(CASE WHEN inc.category = 'mvi' THEN 1 ELSE 0 END) as mvi,
                COALESCE(SUM(inc.lost_days + inc.restricted_days), 0) as lost_restricted_days
         FROM safety_incidents inc
         LEFT JOIN jobs j ON inc.job_id = j.id
         ${incWhere}
         GROUP BY inc.division_id`,
        incParams
      );

      const expByDivMap = new Map(divExpRows.map((r) => [r.division_id ?? 'general', r]));
      const incByDivMap = new Map(divIncRows.map((r) => [r.division_id ?? 'general', r]));

      const sections = [
        ...allDivs.map((d) => ({ division_id: d.id, division_name: d.name })),
        { division_id: null, division_name: 'General / Company-Wide' }
      ];

      exposureByDivision = sections.map((sec) => {
        const key = sec.division_id ?? 'general';
        const exp = expByDivMap.get(key) || {};
        const inc = incByDivMap.get(key) || {};
        const hrs = Number(exp.hours_worked || 0);
        const km = Number(exp.km_driven || 0);
        const rec = Number(inc.recordables || 0);
        const lti = Number(inc.lost_time || 0);
        const rw = Number(inc.restricted_work || 0);
        const mvi = Number(inc.mvi || 0);
        const days = Number(inc.lost_restricted_days || 0);

        return {
          division_id: sec.division_id,
          division_name: sec.division_name,
          hours_worked: hrs,
          km_driven: km,
          recordables: rec,
          mvi,
          trif: hrs > 0 ? Number(((rec * 200000) / hrs).toFixed(2)) : 0,
          ltif: hrs > 0 ? Number(((lti * 200000) / hrs).toFixed(2)) : 0,
          dartRate: hrs > 0 ? Number((((lti + rw) * 200000) / hrs).toFixed(2)) : 0,
          severityRate: hrs > 0 ? Number(((days * 200000) / hrs).toFixed(2)) : 0,
          mviRate: km > 0 ? Number(((mvi * 1000000) / km).toFixed(2)) : 0
        };
      });
    } catch {
      // ignore
    }

    const totalAudits = Number(auditRows[0]?.total_audits || 0);
    const passedAudits = Number(auditRows[0]?.passed_audits || 0);
    const totalSubmissions = Number(subRows[0]?.total_submissions || 0);

    return {
      audits: {
        total: totalAudits,
        passed: passedAudits,
        conditional: Number(auditRows[0]?.conditional_audits || 0),
        failed: Number(auditRows[0]?.failed_audits || 0),
        avgScore: totalAudits > 0 ? Math.round(Number(auditRows[0]?.avg_score || 0)) : 100,
        passRate: totalAudits > 0 ? Math.round((passedAudits / totalAudits) * 100) : 100
      },
      documents: {
        total: totalSubmissions + jsaSwpCount,
        formSubmissions: totalSubmissions,
        flha: Number(subRows[0]?.flha_count || 0),
        tailgates: Number(subRows[0]?.tailgate_count || 0),
        vehicles: Number(subRows[0]?.vehicle_count || 0),
        gasBumps: Number(subRows[0]?.gas_bump_count || 0),
        iiaCards: Number(subRows[0]?.iia_count || 0),
        siteVisits: Number(subRows[0]?.site_visit_count || 0),
        jsaSwpSignoffs: jsaSwpCount
      },
      canadianRates: {
        trif,
        ltif,
        dartRate,
        severityRate,
        mviRate,
        totalHoursWorked,
        totalKmDriven
      },
      incidents: incStats,
      iiaBreakdown,
      recentIncidents,
      exposureLogs,
      exposureByDivision,
      signatureRequests: sigReqStats,
      byDivision,
      documentsInFolders,
      jobSummary
    };
}

// GET /api/audits/metrics - Comprehensive safety metrics with optional date/job/division filters
router.get('/metrics', async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const { fromDate, toDate, jobNumber, divisionId } = req.query;
    const metrics = await computeSafetyMetrics({ companyId, fromDate, toDate, jobNumber, divisionId });
    res.json(metrics);
  } catch (err) {
    console.error('Safety metrics error:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/audits/metrics/export/pdf - Export full safety metrics report as PDF
router.get('/metrics/export/pdf', async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const { fromDate, toDate, jobNumber, divisionId } = req.query;
    const metrics = await computeSafetyMetrics({ companyId, fromDate, toDate, jobNumber, divisionId });

    const [compRows] = await pool.query('SELECT name FROM companies WHERE id = ?', [companyId]);
    const companyName = compRows[0]?.name || 'Safety Site Docs';

    let divisionName = null;
    if (divisionId) {
      const [divRows] = await pool.query('SELECT name FROM divisions WHERE id = ? AND company_id = ?', [divisionId, companyId]);
      divisionName = divRows[0]?.name || null;
    }

    const pdfBuffer = await generateSafetyMetricsReportPdf({
      metrics,
      companyName,
      fromDate,
      toDate,
      jobNumber,
      divisionName
    });

    const dateTag = fromDate || toDate ? `${fromDate || 'start'}_to_${toDate || 'now'}` : new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="safety_metrics_report_${dateTag}.pdf"`);
    res.send(pdfBuffer);
  } catch (err) {
    console.error('Export PDF error:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/audits/metrics/export/excel - Export full safety metrics report as multi-sheet Excel (.xls)
router.get('/metrics/export/excel', async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const { fromDate, toDate, jobNumber, divisionId } = req.query;
    const metrics = await computeSafetyMetrics({ companyId, fromDate, toDate, jobNumber, divisionId });

    const [compRows] = await pool.query('SELECT name FROM companies WHERE id = ?', [companyId]);
    const companyName = compRows[0]?.name || 'Safety Site Docs';

    let divisionName = null;
    if (divisionId) {
      const [divRows] = await pool.query('SELECT name FROM divisions WHERE id = ? AND company_id = ?', [divisionId, companyId]);
      divisionName = divRows[0]?.name || null;
    }

    const xml = generateSafetyMetricsExcelXml({
      metrics,
      companyName,
      fromDate,
      toDate,
      jobNumber,
      divisionName
    });

    const dateTag = fromDate || toDate ? `${fromDate || 'start'}_to_${toDate || 'now'}` : new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/vnd.ms-excel');
    res.setHeader('Content-Disposition', `attachment; filename="safety_metrics_report_${dateTag}.xls"`);
    res.send(xml);
  } catch (err) {
    console.error('Export Excel error:', err);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/audits/exposure - Log hours worked & km driven
router.post('/exposure', async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const { jobId, divisionId, periodDate, hoursWorked, kmDriven, notes } = req.body;
    if (!periodDate) {
      return res.status(400).json({ error: 'Period date is required' });
    }
    const [result] = await pool.query(
      `INSERT INTO safety_exposure_logs (company_id, job_id, division_id, period_date, hours_worked, km_driven, notes, recorded_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        companyId,
        jobId || null,
        divisionId || null,
        periodDate,
        Number(hoursWorked) || 0,
        Number(kmDriven) || 0,
        notes || null,
        req.user.id
      ]
    );
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/audits/exposure/:id
router.delete('/exposure/:id', async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    await pool.query('DELETE FROM safety_exposure_logs WHERE id = ? AND company_id = ?', [
      req.params.id,
      companyId
    ]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/audits/incidents - Log safety incident / near-miss / first aid / MVI
router.post('/incidents', async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const {
      jobId,
      divisionId,
      incidentDate,
      category,
      lostDays,
      restrictedDays,
      wcbReportable,
      description,
      correctiveAction,
      status
    } = req.body;

    if (!incidentDate || !category || !description?.trim()) {
      return res.status(400).json({ error: 'Date, category, and description are required' });
    }

    const [result] = await pool.query(
      `INSERT INTO safety_incidents
       (company_id, job_id, division_id, incident_date, category, lost_days, restricted_days, wcb_reportable, description, corrective_action, status, reported_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        companyId,
        jobId || null,
        divisionId || null,
        incidentDate,
        category,
        Number(lostDays) || 0,
        Number(restrictedDays) || 0,
        wcbReportable ? 1 : 0,
        description.trim(),
        correctiveAction || null,
        status === 'closed' ? 'closed' : 'open',
        req.user.id
      ]
    );
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/audits/incidents/:id - Toggle incident open/closed status
router.patch('/incidents/:id', async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const { status } = req.body;
    await pool.query(
      'UPDATE safety_incidents SET status = ? WHERE id = ? AND company_id = ?',
      [status === 'closed' ? 'closed' : 'open', req.params.id, companyId]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/audits/incidents/:id
router.delete('/incidents/:id', async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    await pool.query('DELETE FROM safety_incidents WHERE id = ? AND company_id = ?', [
      req.params.id,
      companyId
    ]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/audits - List audits scoped to company
router.get('/', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const { jobNumber, status } = req.query;

    let query = `
      SELECT a.*, u.first_name, u.last_name, u.email as auditor_email,
             j.title as job_title, d.name as division_name
      FROM safety_audits a
      JOIN users u ON a.auditor_id = u.id
      LEFT JOIN jobs j ON a.job_id = j.id
      LEFT JOIN divisions d ON a.division_id = d.id
      WHERE a.company_id = ?
    `;
    const params = [companyId];

    if (jobNumber) {
      query += ` AND a.job_number = ?`;
      params.push(jobNumber);
    }

    if (status) {
      query += ` AND a.status = ?`;
      params.push(status);
    }

    query += ` ORDER BY a.created_at DESC`;

    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/audits - Create new safety audit scoped to company
router.post('/', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const {
      jobNumber,
      title,
      divisionId,
      auditData,
      status,
      score,
      notes,
      photos,
      signerName,
      signatureData
    } = req.body;

    if (!jobNumber || !title) {
      return res.status(400).json({ error: 'Job number and audit title are required' });
    }

    // Lookup Job ID if exists in this company
    const [jobs] = await pool.query('SELECT id FROM jobs WHERE job_number = ? AND company_id = ?', [jobNumber, companyId]);
    const jobId = jobs.length > 0 ? jobs[0].id : null;

    const auditDataJson = typeof auditData === 'string' ? auditData : JSON.stringify(auditData || []);
    const photosJson = typeof photos === 'string' ? photos : JSON.stringify(Array.isArray(photos) ? photos : []);
    const signedAt = signatureData ? new Date() : null;

    const [result] = await pool.query(
      `INSERT INTO safety_audits 
       (company_id, job_number, job_id, division_id, auditor_id, title, audit_data, status, score, notes, photos_json, signer_name, signature_data, signed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        companyId,
        jobNumber,
        jobId,
        divisionId || null,
        req.user.id,
        title,
        auditDataJson,
        status || 'passed',
        score || null,
        notes || null,
        photosJson,
        signerName || `${req.user.firstName} ${req.user.lastName}`,
        signatureData || null,
        signedAt
      ]
    );

    res.status(201).json({
      id: result.insertId,
      jobNumber,
      title,
      status: status || 'passed'
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/audits/:id - Single audit details
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const [rows] = await pool.query(
      `SELECT a.*, u.first_name, u.last_name, u.email as auditor_email,
              j.title as job_title, d.name as division_name
       FROM safety_audits a
       JOIN users u ON a.auditor_id = u.id
       LEFT JOIN jobs j ON a.job_id = j.id
       LEFT JOIN divisions d ON a.division_id = d.id
       WHERE a.id = ? AND a.company_id = ?`,
      [req.params.id, companyId]
    );

    if (rows.length === 0) return res.status(404).json({ error: 'Audit not found' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
