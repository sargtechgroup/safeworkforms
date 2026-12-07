import express from 'express';
import pool from '../db.js';
import { authenticateToken, requireAdmin } from '../middleware/auth.js';
import { logActivity } from '../utils/activityLogger.js';
import { sendEnterpriseEmail, isEmailConfigured } from '../utils/emailService.js';

const router = express.Router();

let modulesColPromise = null;
async function ensureCompanyModulesColumn() {
  if (!modulesColPromise) {
    modulesColPromise = (async () => {
      const [cols] = await pool.query(
        `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'companies' AND COLUMN_NAME = 'enabled_modules_json'`
      );
      if (cols.length === 0) {
        await pool.query('ALTER TABLE companies ADD COLUMN enabled_modules_json LONGTEXT NULL');
      }
    })().catch((err) => {
      modulesColPromise = null;
      console.error('Failed to ensure enabled_modules_json column:', err.message);
    });
  }
  return modulesColPromise;
}

function parseEnabledModules(raw) {
  if (!raw) return null; // null means all modules enabled
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

// GET /api/company - Get current user's company profile
router.get('/', authenticateToken, async (req, res) => {
  try {
    await ensureCompanyModulesColumn();
    const companyId = req.user.companyId || 1;
    const [companies] = await pool.query(
      'SELECT id, uuid, name, email, phone, address, logo_data, api_key, enabled_modules_json, created_at FROM companies WHERE id = ?',
      [companyId]
    );

    if (companies.length === 0) {
      return res.status(404).json({ error: 'Company not found' });
    }

    const row = companies[0];
    res.json({
      ...row,
      enabled_modules: parseEnabledModules(row.enabled_modules_json)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/company/modules - Get enabled navigation modules for the company
router.get('/modules', authenticateToken, async (req, res) => {
  try {
    await ensureCompanyModulesColumn();
    const companyId = req.user.companyId || 1;
    const [companies] = await pool.query(
      'SELECT enabled_modules_json FROM companies WHERE id = ?',
      [companyId]
    );
    const enabledModules = companies.length > 0 ? parseEnabledModules(companies[0].enabled_modules_json) : null;
    res.json({ enabledModules });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/company/modules - Update enabled navigation modules (Admin only)
router.put('/modules', authenticateToken, requireAdmin, async (req, res) => {
  try {
    await ensureCompanyModulesColumn();
    const companyId = req.user.companyId || 1;
    const { enabledModules } = req.body;

    // null means "all modules enabled"; otherwise store sanitized array of route keys
    const sanitized =
      enabledModules === null
        ? null
        : Array.isArray(enabledModules)
          ? [...new Set(enabledModules.filter((k) => typeof k === 'string' && k.startsWith('/')))]
          : null;

    await pool.query(
      'UPDATE companies SET enabled_modules_json = ? WHERE id = ?',
      [sanitized === null ? null : JSON.stringify(sanitized), companyId]
    );

    await logActivity(req, {
      action: 'COMPANY_MODULES_UPDATED',
      entityType: 'company',
      entityId: companyId,
      details: { enabledCount: sanitized === null ? 'all' : sanitized.length, enabledModules: sanitized }
    });

    res.json({ enabledModules: sanitized, message: 'Menu modules updated successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/company - Update company details (Admin only)
router.put('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const { name, email, phone, address, logo_data } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Company name is required' });
    }

    await pool.query(
      `UPDATE companies SET name = ?, email = ?, phone = ?, address = ?, logo_data = ? WHERE id = ?`,
      [name, email || null, phone || null, address || null, logo_data !== undefined ? (logo_data || null) : null, companyId]
    );

    res.json({ message: 'Company settings updated successfully', name });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/company/email-status - Check whether SMTP enterprise alerting is configured
router.get('/email-status', authenticateToken, async (req, res) => {
  res.json({
    configured: isEmailConfigured(),
    host: process.env.SMTP_HOST || null,
    from: process.env.SMTP_FROM || process.env.SMTP_USER || null
  });
});

// POST /api/company/test-email - Send a test enterprise alert email (Admin only)
router.post('/test-email', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const to = req.body?.to || req.user.email;
    const result = await sendEnterpriseEmail({
      to,
      subject: 'SafetyDocs Enterprise Alerting — SMTP Verification',
      html: `<p>Your SafetyDocs Enterprise email alerting engine is active and verified as of ${new Date().toLocaleString()}.</p>`
    });
    if (!result.sent) {
      return res.status(400).json({ error: result.reason });
    }
    res.json({ success: true, message: `Test email sent to ${to}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/company/send-expiry-digest - Email admins a digest of certs expiring <= 30 days
router.post('/send-expiry-digest', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const [expiring] = await pool.query(
      `SELECT wc.cert_type, wc.expiry_date, CONCAT(u.first_name, ' ', u.last_name) AS worker_name
       FROM worker_certifications wc
       LEFT JOIN users u ON wc.user_id = u.id
       WHERE wc.company_id = ? AND COALESCE(wc.approval_status, 'approved') = 'approved'
         AND wc.expiry_date IS NOT NULL AND wc.expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)
       ORDER BY wc.expiry_date ASC`,
      [companyId]
    );
    const to = req.body?.to || req.user.email;
    const listHtml =
      expiring.length === 0
        ? '<p>No worker certifications are expired or expiring within the next 30 days.</p>'
        : `<ul>${expiring
            .map(
              (c) =>
                `<li><strong>${c.worker_name || 'Worker'}</strong> — ${c.cert_type} (Expires: ${String(c.expiry_date).slice(0, 10)})</li>`
            )
            .join('')}</ul>`;

    const result = await sendEnterpriseEmail({
      to,
      subject: `SafetyDocs Expiring Certifications Digest (${expiring.length} items)`,
      html: `<div style="font-family:Arial,sans-serif;"><h2>Expiring Certifications Digest (&le; 30 Days)</h2>${listHtml}</div>`
    });
    if (!result.sent) {
      return res.status(400).json({ error: result.reason, count: expiring.length });
    }
    res.json({ success: true, count: expiring.length, message: `Digest with ${expiring.length} item(s) sent to ${to}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
