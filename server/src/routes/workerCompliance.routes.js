import express from 'express';
import pool from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { ensureTrainingTables } from './training.routes.js';
import { ensureCertificationsTable } from './certification.routes.js';
import { logActivity } from '../utils/activityLogger.js';
import { sendEnterpriseEmail } from '../utils/emailService.js';

const router = express.Router();

let wcTablesPromise = null;
export async function ensureWorkerComplianceTables() {
  if (!wcTablesPromise) {
    wcTablesPromise = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS worker_compliance_requirements (
          id INT AUTO_INCREMENT PRIMARY KEY,
          company_id INT NOT NULL DEFAULT 1,
          user_id INT NOT NULL,
          req_type VARCHAR(24) NOT NULL DEFAULT 'course',
          course_id INT NULL,
          title VARCHAR(255) NOT NULL,
          due_date DATE NULL,
          notes VARCHAR(255) NULL,
          created_by INT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_wcr_company_user (company_id, user_id),
          INDEX idx_wcr_course (course_id)
        )
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS worker_compliance_reports (
          id INT AUTO_INCREMENT PRIMARY KEY,
          company_id INT NOT NULL DEFAULT 1,
          user_id INT NOT NULL,
          sent_by INT NULL,
          sent_by_name VARCHAR(160) NULL,
          compliance_score INT NOT NULL DEFAULT 0,
          compliant_count INT NOT NULL DEFAULT 0,
          required_count INT NOT NULL DEFAULT 0,
          missing_items_json LONGTEXT NULL,
          expiring_items_json LONGTEXT NULL,
          message TEXT NULL,
          acknowledged_at DATETIME NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_wcrep_company_user (company_id, user_id),
          INDEX idx_wcrep_ack (user_id, acknowledged_at)
        )
      `);
    })().catch((err) => {
      wcTablesPromise = null;
      console.error('Failed to ensure worker compliance tables:', err.message);
    });
  }
  return wcTablesPromise;
}

function isSafetyOrAdmin(user) {
  return ['admin', 'safety', 'division_manager', 'manager'].includes(
    String(user?.role || '').toLowerCase()
  );
}

function normalizeTitle(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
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

/**
 * Compute per-worker compliance records across the company (or a single worker)
 */
async function computeWorkerComplianceData({ companyId, divisionId = null, onlyUserId = null }) {
  await Promise.all([
    ensureWorkerComplianceTables(),
    ensureTrainingTables(),
    ensureCertificationsTable()
  ]);

  // 1. Load workers
  let userSql = `
    SELECT u.id, u.first_name, u.last_name, u.email, u.role, u.job_title
    FROM users u
    WHERE u.company_id = ?
  `;
  const userParams = [companyId];
  if (onlyUserId) {
    userSql += ' AND u.id = ?';
    userParams.push(onlyUserId);
  } else if (divisionId) {
    userSql +=
      ' AND u.id IN (SELECT user_id FROM user_divisions WHERE division_id = ?)';
    userParams.push(divisionId);
  }
  userSql += ' ORDER BY u.first_name ASC, u.last_name ASC';

  const [users] = await pool.query(userSql, userParams);

  // 2. Load catalog courses, custom requirements, LMS progress, and approved certifications
  const [[courses], [customReqs], [progressRows], [certRows], [reportRows]] = await Promise.all([
    pool.query(
      'SELECT id, title, category, cert_validity_days, require_practical FROM training_courses WHERE company_id = ? ORDER BY title ASC',
      [companyId]
    ),
    pool.query(
      'SELECT * FROM worker_compliance_requirements WHERE company_id = ? ORDER BY id ASC',
      [companyId]
    ),
    pool.query(
      'SELECT course_id, user_id, passed, practical_passed, final_score, completed_at FROM training_progress WHERE company_id = ?',
      [companyId]
    ),
    pool.query(
      `SELECT id, user_id, cert_type, cert_number, expiry_date, approval_status
       FROM worker_certifications
       WHERE company_id = ? AND COALESCE(approval_status, 'approved') = 'approved'`,
      [companyId]
    ),
    pool.query(
      `SELECT * FROM worker_compliance_reports
       WHERE company_id = ?
       ORDER BY created_at DESC, id DESC`,
      [companyId]
    )
  ]);

  const courseById = new Map(courses.map((c) => [Number(c.id), c]));

  // Group data by user_id
  const reqsByUser = new Map();
  for (const r of customReqs) {
    const uid = Number(r.user_id);
    if (!reqsByUser.has(uid)) reqsByUser.set(uid, []);
    reqsByUser.get(uid).push(r);
  }

  const progByUserCourse = new Map();
  for (const p of progressRows) {
    progByUserCourse.set(`${p.user_id}_${p.course_id}`, p);
  }

  const certsByUser = new Map();
  for (const c of certRows) {
    const uid = Number(c.user_id);
    if (!certsByUser.has(uid)) certsByUser.set(uid, []);
    certsByUser.get(uid).push(c);
  }

  const reportsByUser = new Map();
  for (const rep of reportRows) {
    const uid = Number(rep.user_id);
    if (!reportsByUser.has(uid)) reportsByUser.set(uid, []);
    reportsByUser.get(uid).push({
      ...rep,
      missing_items: safeJsonParse(rep.missing_items_json, []),
      expiring_items: safeJsonParse(rep.expiring_items_json, [])
    });
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const in30Days = new Date(today.getTime() + 30 * 86400000);

  let totalScoreSum = 0;
  let scoredWorkersCount = 0;
  let fullyCompliantCount = 0;
  let nonCompliantCount = 0;
  let expiringSoonWorkers = 0;
  let unconfiguredWorkers = 0;

  const workers = users.map((u) => {
    const uid = Number(u.id);
    const fullName = `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email;
    const userReqs = reqsByUser.get(uid) || [];
    const userCerts = certsByUser.get(uid) || [];
    const userReports = reportsByUser.get(uid) || [];

    const evaluatedItems = userReqs.map((reqRow) => {
      const course = reqRow.course_id ? courseById.get(Number(reqRow.course_id)) : null;
      const reqTitle = course ? course.title : reqRow.title;
      const normReq = normalizeTitle(reqTitle);

      // Check matching approved certification first (covers both uploaded tickets & LMS-issued certs)
      const matchedCerts = userCerts.filter((c) => {
        const normCert = normalizeTitle(c.cert_type);
        return (
          normCert === normReq ||
          (normReq.length >= 4 && normCert.includes(normReq)) ||
          (normCert.length >= 4 && normReq.includes(normCert))
        );
      });

      // Pick best (latest expiry) matching cert
      matchedCerts.sort((a, b) => {
        if (!a.expiry_date) return -1;
        if (!b.expiry_date) return 1;
        return new Date(b.expiry_date) - new Date(a.expiry_date);
      });
      const bestCert = matchedCerts[0] || null;

      // Check LMS progress if linked to a course
      const lmsProg = reqRow.course_id
        ? progByUserCourse.get(`${uid}_${reqRow.course_id}`)
        : null;
      const lmsPassed = Boolean(
        lmsProg &&
          lmsProg.passed &&
          (!course?.require_practical || lmsProg.practical_passed)
      );

      let status = 'missing'; // 'compliant' | 'expiring_soon' | 'expired' | 'overdue' | 'missing'
      let expiryDate = bestCert?.expiry_date
        ? String(bestCert.expiry_date).slice(0, 10)
        : null;
      let detail = 'Not completed';

      if (bestCert) {
        if (!expiryDate) {
          status = 'compliant';
          detail = 'Valid certification on file';
        } else {
          const exp = new Date(expiryDate + 'T00:00:00');
          if (exp < today) {
            status = 'expired';
            detail = `Expired on ${expiryDate}`;
          } else if (exp <= in30Days) {
            status = 'expiring_soon';
            detail = `Expiring soon (${expiryDate})`;
          } else {
            status = 'compliant';
            detail = `Valid until ${expiryDate}`;
          }
        }
      } else if (lmsPassed) {
        status = 'compliant';
        detail = `Passed LMS (${lmsProg.final_score ?? 100}%)`;
      } else if (reqRow.due_date) {
        const due = new Date(String(reqRow.due_date).slice(0, 10) + 'T00:00:00');
        if (due < today) {
          status = 'overdue';
          detail = `Overdue (due ${String(reqRow.due_date).slice(0, 10)})`;
        } else {
          status = 'missing';
          detail = `Due ${String(reqRow.due_date).slice(0, 10)}`;
        }
      }

      return {
        id: reqRow.id,
        reqType: reqRow.req_type,
        courseId: reqRow.course_id ? Number(reqRow.course_id) : null,
        title: reqTitle,
        dueDate: reqRow.due_date ? String(reqRow.due_date).slice(0, 10) : null,
        notes: reqRow.notes || '',
        status,
        expiryDate,
        detail
      };
    });

    const requiredCount = evaluatedItems.length;
    const compliantCount = evaluatedItems.filter(
      (i) => i.status === 'compliant' || i.status === 'expiring_soon'
    ).length;
    const expiringCount = evaluatedItems.filter((i) => i.status === 'expiring_soon').length;
    const gapCount = evaluatedItems.filter((i) =>
      ['missing', 'overdue', 'expired'].includes(i.status)
    ).length;

    const complianceScore =
      requiredCount > 0 ? Math.round((compliantCount / requiredCount) * 100) : null;

    let overallStatus = 'unconfigured';
    if (requiredCount > 0) {
      scoredWorkersCount += 1;
      totalScoreSum += complianceScore;
      if (gapCount === 0 && expiringCount === 0) {
        overallStatus = 'compliant';
        fullyCompliantCount += 1;
      } else if (gapCount === 0 && expiringCount > 0) {
        overallStatus = 'expiring_soon';
        fullyCompliantCount += 1;
        expiringSoonWorkers += 1;
      } else {
        overallStatus = 'non_compliant';
        nonCompliantCount += 1;
        if (expiringCount > 0) expiringSoonWorkers += 1;
      }
    } else {
      unconfiguredWorkers += 1;
    }

    return {
      userId: uid,
      name: fullName,
      email: u.email,
      role: u.role,
      jobTitle: u.job_title || '',
      requiredCount,
      compliantCount,
      expiringCount,
      gapCount,
      complianceScore,
      overallStatus,
      requirements: evaluatedItems,
      latestReport: userReports[0] || null,
      reports: userReports.slice(0, 10)
    };
  });

  return {
    workers,
    courses,
    summary: {
      totalWorkers: workers.length,
      avgCompliance:
        scoredWorkersCount > 0 ? Math.round(totalScoreSum / scoredWorkersCount) : 100,
      fullyCompliantCount,
      nonCompliantCount,
      expiringSoonWorkers,
      unconfiguredWorkers
    }
  };
}

/**
 * GET /api/worker-compliance/matrix
 * Returns company-wide per-worker compliance metrics for Safety/Admin,
 * or personal compliance metrics & received reports for regular workers.
 */
router.get('/matrix', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.companyId || req.user.company_id || 1;
    const { divisionId } = req.query;
    const canManage = isSafetyOrAdmin(req.user);

    const data = await computeWorkerComplianceData({
      companyId,
      divisionId: canManage ? divisionId || null : null,
      onlyUserId: canManage ? null : req.user.id
    });

    res.json({
      ...data,
      canManage
    });
  } catch (err) {
    console.error('GET /api/worker-compliance/matrix error:', err);
    res.status(500).json({ error: 'Failed to load worker compliance metrics' });
  }
});

/**
 * PUT /api/worker-compliance/worker/:userId/requirements
 * Save custom required trainings & certifications specific to one worker
 */
router.put('/worker/:userId/requirements', authenticateToken, async (req, res) => {
  try {
    if (!isSafetyOrAdmin(req.user)) {
      return res.status(403).json({ error: 'Only administrators or safety officers can edit worker requirements' });
    }
    await ensureWorkerComplianceTables();
    const companyId = req.user.companyId || req.user.company_id || 1;
    const targetUserId = Number(req.params.userId);
    const { requirements = [] } = req.body;

    if (!targetUserId || !Array.isArray(requirements)) {
      return res.status(400).json({ error: 'Invalid worker or requirements list' });
    }

    await pool.query(
      'DELETE FROM worker_compliance_requirements WHERE company_id = ? AND user_id = ?',
      [companyId, targetUserId]
    );

    const inserted = [];
    for (const item of requirements) {
      const title = String(item?.title || '').trim();
      if (!title) continue;
      const reqType = item?.reqType === 'certification' ? 'certification' : 'course';
      const courseId = reqType === 'course' && item?.courseId ? Number(item.courseId) : null;
      const dueDate = item?.dueDate ? String(item.dueDate).slice(0, 10) : null;
      const notes = String(item?.notes || '').trim() || null;

      await pool.query(
        `INSERT INTO worker_compliance_requirements
          (company_id, user_id, req_type, course_id, title, due_date, notes, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [companyId, targetUserId, reqType, courseId, title, dueDate, notes, req.user.id]
      );
      inserted.push({ reqType, courseId, title, dueDate });
    }

    await logActivity(req, {
      action: 'WORKER_REQUIREMENTS_UPDATED',
      entityType: 'user',
      entityId: targetUserId,
      details: { requirementsCount: inserted.length }
    });

    res.json({ success: true, count: inserted.length });
  } catch (err) {
    console.error('PUT /api/worker-compliance/worker/:userId/requirements error:', err);
    res.status(500).json({ error: 'Failed to save worker training requirements' });
  }
});

/**
 * POST /api/worker-compliance/report
 * Send a structured compliance status report to one or multiple employees
 */
router.post('/report', authenticateToken, async (req, res) => {
  try {
    if (!isSafetyOrAdmin(req.user)) {
      return res.status(403).json({ error: 'Only administrators or safety officers can send compliance reports' });
    }
    const companyId = req.user.companyId || req.user.company_id || 1;
    const { userIds = [], message = '' } = req.body;

    if (!Array.isArray(userIds) || userIds.length === 0) {
      return res.status(400).json({ error: 'Select at least one employee to report compliance to' });
    }

    const { workers } = await computeWorkerComplianceData({ companyId });
    const workerMap = new Map(workers.map((w) => [Number(w.userId), w]));
    const senderName =
      `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() ||
      req.user.name ||
      req.user.email ||
      'Safety Administrator';

    const sentIds = [];
    for (const rawId of userIds) {
      const uid = Number(rawId);
      const w = workerMap.get(uid);
      if (!w) continue;

      const missingItems = w.requirements
        .filter((i) => ['missing', 'overdue', 'expired'].includes(i.status))
        .map((i) => ({ title: i.title, status: i.status, detail: i.detail, reqType: i.reqType, courseId: i.courseId }));
      const expiringItems = w.requirements
        .filter((i) => i.status === 'expiring_soon')
        .map((i) => ({ title: i.title, expiryDate: i.expiryDate, detail: i.detail }));

      const defaultMsg =
        missingItems.length > 0
          ? `Your current training compliance is ${w.complianceScore ?? 0}%. Please complete or upload ${missingItems.length} outstanding required item(s).`
          : expiringItems.length > 0
            ? `Your compliance is ${w.complianceScore ?? 100}%, with ${expiringItems.length} certification(s) expiring within 30 days.`
            : `Great work — you are 100% compliant on all ${w.requiredCount} required training(s) and certification(s).`;

      const [resInsert] = await pool.query(
        `INSERT INTO worker_compliance_reports
          (company_id, user_id, sent_by, sent_by_name, compliance_score, compliant_count, required_count, missing_items_json, expiring_items_json, message)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          companyId,
          uid,
          req.user.id,
          senderName,
          w.complianceScore ?? 100,
          w.compliantCount,
          w.requiredCount,
          JSON.stringify(missingItems),
          JSON.stringify(expiringItems),
          String(message || '').trim() || defaultMsg
        ]
      );
      sentIds.push(resInsert.insertId);

      // Also dispatch email notification if SMTP is configured
      if (w.email) {
        sendEnterpriseEmail({
          to: w.email,
          subject: `Safety Compliance Report: ${w.complianceScore ?? 100}% (${w.compliantCount}/${w.requiredCount} Compliant)`,
          html: `
            <div style="font-family:Arial,sans-serif;color:#0f172a;max-width:600px;">
              <h2 style="margin-bottom:6px;">Employee Safety Compliance Report</h2>
              <p>Hello ${w.name},</p>
              <p>${String(message || '').trim() || defaultMsg}</p>
              <p><strong>Compliance Score:</strong> ${w.complianceScore ?? 100}% (${w.compliantCount}/${w.requiredCount} items compliant)</p>
              ${
                missingItems.length > 0
                  ? `<p><strong>Outstanding Required Items:</strong></p><ul>${missingItems
                      .map((m) => `<li>${m.title} (${m.status})</li>`)
                      .join('')}</ul>`
                  : ''
              }
              <p style="font-size:12px;color:#475569;">Please log in to SafetyDocs and open People -&gt; Worker Compliance to complete outstanding items and acknowledge this report.</p>
            </div>
          `
        }).catch(() => {});
      }
    }

    await logActivity(req, {
      action: 'WORKER_COMPLIANCE_REPORT_SENT',
      entityType: 'compliance_report',
      entityId: sentIds[0] || null,
      details: { recipientCount: sentIds.length, userIds }
    });

    res.status(201).json({
      success: true,
      sentCount: sentIds.length,
      message: `Compliance report delivered to ${sentIds.length} employee(s).`
    });
  } catch (err) {
    console.error('POST /api/worker-compliance/report error:', err);
    res.status(500).json({ error: 'Failed to send compliance report' });
  }
});

/**
 * PATCH /api/worker-compliance/reports/:id/acknowledge
 * Employee acknowledges receipt of a compliance report
 */
router.patch('/reports/:id/acknowledge', authenticateToken, async (req, res) => {
  try {
    await ensureWorkerComplianceTables();
    const companyId = req.user.companyId || req.user.company_id || 1;
    await pool.query(
      `UPDATE worker_compliance_reports
       SET acknowledged_at = NOW()
       WHERE id = ? AND company_id = ? AND user_id = ?`,
      [req.params.id, companyId, req.user.id]
    );
    res.json({ success: true });
  } catch (err) {
    console.error('PATCH /api/worker-compliance/reports/:id/acknowledge error:', err);
    res.status(500).json({ error: 'Failed to acknowledge report' });
  }
});

export default router;
