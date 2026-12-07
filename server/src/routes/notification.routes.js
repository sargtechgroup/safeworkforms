import express from 'express';
import pool from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { ensureCapaTable } from './capa.routes.js';
import { ensureCertificationsTable } from './certification.routes.js';
import { ensureEquipmentTables } from './equipment.routes.js';
import { ensurePermitsTable } from './permit.routes.js';
import { ensureVendorTables } from './vendor.routes.js';
import { ensureTrainingTables } from './training.routes.js';
import { ensureWorkerComplianceTables } from './workerCompliance.routes.js';
import { ensureJourneyTable } from './journey.routes.js';

const router = express.Router();

// GET /api/notifications - Live aggregated alerts across CAPA, Certs, Vendors, Permits & Equipment
router.get('/', authenticateToken, async (req, res) => {
  try {
    await Promise.all([
      ensureCapaTable(),
      ensureCertificationsTable(),
      ensureEquipmentTables(),
      ensurePermitsTable(),
      ensureVendorTables(),
      ensureTrainingTables(),
      ensureWorkerComplianceTables(),
      ensureJourneyTable()
    ]);

    const companyId = req.user.companyId || 1;
    const isAdmin = req.user?.role === 'admin';
    const isSafetyOrAdmin = ['admin', 'safety', 'division_manager'].includes(req.user?.role);
    const alerts = [];

    // 1. Pending worker ticket approvals (Admin)
    if (isAdmin) {
      const [pendingCerts] = await pool.query(
        "SELECT COUNT(*) AS cnt FROM worker_certifications WHERE company_id = ? AND approval_status = 'pending'",
        [companyId]
      );
      if (Number(pendingCerts[0]?.cnt) > 0) {
        alerts.push({
          id: 'pending-certs',
          severity: 'high',
          title: `${pendingCerts[0].cnt} Worker Ticket(s) Awaiting Approval`,
          subtitle: 'Review and approve submitted certifications',
          link: '/certifications'
        });
      }
    }

    // 2. Expiring / expired worker tickets (within 30 days)
    const [expCerts] = await pool.query(
      `SELECT COUNT(*) AS cnt FROM worker_certifications
       WHERE company_id = ? AND COALESCE(approval_status, 'approved') = 'approved'
         AND expiry_date IS NOT NULL AND expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)
         ${isSafetyOrAdmin ? '' : 'AND user_id = ?'}`,
      isSafetyOrAdmin ? [companyId] : [companyId, req.user.id]
    );
    if (Number(expCerts[0]?.cnt) > 0) {
      alerts.push({
        id: 'expiring-certs',
        severity: 'medium',
        title: `${expCerts[0].cnt} Certification(s) Expired or Expiring ≤ 30d`,
        subtitle: 'Check Worker Certifications & Expiry Matrix',
        link: '/certifications'
      });
    }

    // 3. Open / Overdue CAPA items
    const [openCapas] = await pool.query(
      `SELECT COUNT(*) AS cnt FROM corrective_actions
       WHERE company_id = ? AND status != 'closed'
         ${isSafetyOrAdmin ? '' : 'AND assigned_to = ?'}`,
      isSafetyOrAdmin ? [companyId] : [companyId, req.user.id]
    );
    if (Number(openCapas[0]?.cnt) > 0) {
      alerts.push({
        id: 'open-capa',
        severity: 'high',
        title: `${openCapas[0].cnt} Open Corrective Action(s) (CAPA)`,
        subtitle: 'Resolve with photo proof of completion',
        link: '/actions'
      });
    }

    // 4. Pending Vendor Compliance Documents & Pending Permits (Admin / Safety)
    if (isSafetyOrAdmin) {
      const [pendingVendorDocs] = await pool.query(
        "SELECT COUNT(*) AS cnt FROM vendor_documents WHERE company_id = ? AND approval_status = 'pending'",
        [companyId]
      );
      if (Number(pendingVendorDocs[0]?.cnt) > 0) {
        alerts.push({
          id: 'pending-vendor-docs',
          severity: 'medium',
          title: `${pendingVendorDocs[0].cnt} Vendor Compliance Doc(s) Pending Review`,
          subtitle: 'Approve WCB / COI / COR uploads in Vendor Portal',
          link: '/vendors'
        });
      }

      const [pendingPermits] = await pool.query(
        "SELECT COUNT(*) AS cnt FROM work_permits WHERE company_id = ? AND status = 'pending_approval'",
        [companyId]
      );
      if (Number(pendingPermits[0]?.cnt) > 0) {
        alerts.push({
          id: 'pending-permits',
          severity: 'high',
          title: `${pendingPermits[0].cnt} Work Permit(s) Pending Supervisor Approval`,
          subtitle: 'Review and activate permits on PTW Board',
          link: '/permits'
        });
      }
    }

    // 5. Equipment Locked Out of Service
    const [lockedEquip] = await pool.query(
      "SELECT COUNT(*) AS cnt FROM equipment_assets WHERE company_id = ? AND status = 'out_of_service'",
      [companyId]
    );
    if (Number(lockedEquip[0]?.cnt) > 0) {
      alerts.push({
        id: 'locked-equipment',
        severity: 'critical',
        title: `${lockedEquip[0].cnt} Asset(s) Locked OUT OF SERVICE`,
        subtitle: 'Inspect or repair locked-out equipment',
        link: '/equipment'
      });
    }

    // 6. Overdue Required Training & Pending Practical Sign-Offs
    const [overdueTrainings] = await pool.query(
      `SELECT COUNT(*) AS cnt FROM training_assignments ta
       LEFT JOIN training_progress tp ON tp.course_id = ta.course_id AND tp.user_id = ?
       WHERE ta.company_id = ? AND ta.due_date IS NOT NULL AND ta.due_date < CURDATE()
         AND (ta.target_type = 'all' OR (ta.target_type = 'user' AND ta.target_id = ?))
         AND COALESCE(tp.passed, 0) = 0`,
      [req.user.id, companyId, req.user.id]
    );
    if (Number(overdueTrainings[0]?.cnt) > 0) {
      alerts.push({
        id: 'overdue-training',
        severity: 'high',
        title: `${overdueTrainings[0].cnt} Overdue Required Training Course(s)`,
        subtitle: 'Complete required LMS training to stay compliant',
        link: '/training'
      });
    }

    // 7. Unacknowledged Employee Compliance Reports sent by Safety/Admin
    const [unackReports] = await pool.query(
      `SELECT id, compliance_score, required_count, compliant_count
       FROM worker_compliance_reports
       WHERE company_id = ? AND user_id = ? AND acknowledged_at IS NULL
       ORDER BY created_at DESC LIMIT 1`,
      [companyId, req.user.id]
    );
    if (unackReports.length > 0) {
      const r = unackReports[0];
      alerts.push({
        id: `compliance-report-${r.id}`,
        severity: Number(r.compliance_score) < 100 ? 'high' : 'medium',
        title: `New Safety Compliance Report (${r.compliance_score}%)`,
        subtitle: `${r.compliant_count}/${r.required_count} required trainings compliant — review & acknowledge`,
        link: '/worker-compliance'
      });
    }

    // 8. Overdue Journey / Lone Worker Check-Ins & Active SOS Panic Alerts
    const [journeyAlerts] = await pool.query(
      `SELECT COUNT(*) AS cnt, SUM(CASE WHEN status = 'sos' THEN 1 ELSE 0 END) AS sos_cnt
       FROM journey_plans
       WHERE company_id = ?
         AND (status = 'sos' OR (status = 'active' AND next_checkin_due < NOW()))`,
      [companyId]
    );
    if (Number(journeyAlerts[0]?.cnt) > 0) {
      const hasSos = Number(journeyAlerts[0]?.sos_cnt) > 0;
      alerts.push({
        id: 'journey-overdue-sos',
        severity: 'critical',
        title: hasSos
          ? `EMERGENCY SOS: ${journeyAlerts[0].sos_cnt} Active Lone Worker Alert(s)`
          : `${journeyAlerts[0].cnt} Overdue Journey / Lone Worker Check-In(s)`,
        subtitle: 'Open Journey Management immediately to verify worker safety & GPS',
        link: '/journey'
      });
    }

    res.json({ count: alerts.length, alerts });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
