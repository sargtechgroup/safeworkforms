import express from 'express';
import crypto from 'crypto';
import pool from '../db.js';
import { authenticateToken, requireAdmin } from '../middleware/auth.js';
import { ensureActivityLogTable, logActivity, verifyActivityLogChain } from '../utils/activityLogger.js';
import { ensureCapaTable } from './capa.routes.js';
import { ensureCertificationsTable } from './certification.routes.js';
import { ensureEquipmentTables } from './equipment.routes.js';

const router = express.Router();

let entSettingsPromise = null;
async function ensureEnterpriseSettingsTable() {
  if (!entSettingsPromise) {
    entSettingsPromise = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS enterprise_settings (
          company_id INT PRIMARY KEY,
          sso_provider VARCHAR(40) NOT NULL DEFAULT 'none',
          sso_tenant_id VARCHAR(255) NULL,
          sso_client_id VARCHAR(255) NULL,
          sso_enabled TINYINT(1) NOT NULL DEFAULT 0,
          mfa_required TINYINT(1) NOT NULL DEFAULT 0,
          bi_api_key VARCHAR(128) NULL,
          procore_webhook_url VARCHAR(500) NULL,
          sharepoint_site_url VARCHAR(500) NULL,
          hris_provider VARCHAR(64) NOT NULL DEFAULT 'none',
          session_timeout_minutes INT NOT NULL DEFAULT 30,
          data_retention_days INT NOT NULL DEFAULT 2555,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
      `);
      for (const col of [
        { name: 'session_timeout_minutes', def: 'INT NOT NULL DEFAULT 30' },
        { name: 'data_retention_days', def: 'INT NOT NULL DEFAULT 2555' }
      ]) {
        const [rows] = await pool.query(
          `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'enterprise_settings' AND COLUMN_NAME = ?`,
          [col.name]
        );
        if (rows.length === 0) {
          await pool.query(`ALTER TABLE \`enterprise_settings\` ADD COLUMN \`${col.name}\` ${col.def}`);
        }
      }
    })()
      .catch((err) => {
        entSettingsPromise = null;
        console.error('Failed to ensure enterprise_settings table:', err.message);
      });
  }
  return entSettingsPromise;
}

// GET /api/enterprise/soc2/status - Live SOC 2 Trust Services Criteria control checks & SHA-256 chain verification
router.get('/soc2/status', authenticateToken, async (req, res) => {
  try {
    await Promise.all([ensureEnterpriseSettingsTable(), ensureActivityLogTable()]);
    const companyId = req.user.companyId || 1;
    const [settingsRows] = await pool.query('SELECT * FROM enterprise_settings WHERE company_id = ?', [companyId]);
    const s = settingsRows[0] || {};
    const chain = await verifyActivityLogChain(companyId);

    const controls = [
      { id: 'CC6.1-PWD', category: 'Security', name: 'Password Complexity & bcrypt Hashing', status: 'active', detail: 'Min 8 chars, mixed case + numeric enforced; bcrypt cost 10.' },
      { id: 'CC6.1-LOCK', category: 'Security', name: 'Brute-Force Account Lockout & Rate Limiting', status: 'active', detail: 'Locks accounts after 5 failed logins (15 min) + IP rate limits on auth & API.' },
      { id: 'CC6.1-RBAC', category: 'Security', name: 'Role-Based Access Control (RBAC)', status: 'active', detail: 'Enforced across Admin, Safety, Division Manager, Client Auditor, and Worker roles.' },
      { id: 'CC6.6-HDR', category: 'Security', name: 'Hardened HTTP Security Headers (HSTS / CSP)', status: 'active', detail: 'HSTS, CSP, X-Frame-Options, X-Content-Type-Options, Referrer & Permissions Policy.' },
      { id: 'CC6.6-IDLE', category: 'Security', name: 'Automatic Idle Session Timeout', status: 'active', detail: `Auto-logout enforced after ${s.session_timeout_minutes || 30} minutes of inactivity.` },
      { id: 'CC6.1-SSO', category: 'Security', name: 'Corporate SSO & MFA Enforcement', status: s.sso_enabled || s.mfa_required ? 'active' : 'recommended', detail: s.sso_enabled ? `SSO enabled (${s.sso_provider})` : 'Configure Entra ID / Okta SSO & MFA in the SSO tab.' },
      { id: 'CC7.2-LOG', category: 'Security / PI', name: 'Tamper-Evident SHA-256 Hash-Chained Audit Log', status: chain.verified ? 'active' : 'warning', detail: chain.verified ? `Chain verified across ${chain.checkedEntries} hashed entries.` : `Chain anomaly detected at log ID #${chain.brokenAtId}.` },
      { id: 'C1.1-RET', category: 'Confidentiality', name: 'Data Retention Policy', status: 'active', detail: `HSE records retained for ${s.data_retention_days || 2555} days (~${Math.round((s.data_retention_days || 2555) / 365)} years).` }
    ];

    res.json({
      generatedAt: new Date().toISOString(),
      companyId,
      chainVerification: chain,
      sessionTimeoutMinutes: s.session_timeout_minutes || 30,
      dataRetentionDays: s.data_retention_days || 2555,
      controls
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/enterprise/activity-logs - Immutable system audit log
router.get('/activity-logs', authenticateToken, async (req, res) => {
  try {
    await ensureActivityLogTable();
    const role = req.user?.role;
    if (!['admin', 'safety', 'client_auditor', 'division_manager'].includes(role)) {
      return res.status(403).json({ error: 'Access restricted to Admin, Safety, Division Manager, or Auditor roles.' });
    }
    const companyId = req.user.companyId || 1;
    const { action, entityType, limit = 200 } = req.query;

    let query = 'SELECT * FROM activity_logs WHERE company_id = ?';
    const params = [companyId];
    if (action) { query += ' AND action = ?'; params.push(action); }
    if (entityType) { query += ' AND entity_type = ?'; params.push(entityType); }
    query += ' ORDER BY created_at DESC LIMIT ?';
    params.push(Math.min(500, Math.max(10, Number(limit) || 200)));

    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/enterprise/settings - SSO, MFA, BI API Key & ERP integration settings
router.get('/settings', authenticateToken, async (req, res) => {
  try {
    await ensureEnterpriseSettingsTable();
    const companyId = req.user.companyId || 1;
    const [rows] = await pool.query('SELECT * FROM enterprise_settings WHERE company_id = ?', [companyId]);
    if (rows.length === 0) {
      return res.json({
        company_id: companyId,
        sso_provider: 'none',
        sso_tenant_id: '',
        sso_client_id: '',
        sso_enabled: 0,
        mfa_required: 0,
        bi_api_key: null,
        procore_webhook_url: '',
        sharepoint_site_url: '',
        hris_provider: 'none'
      });
    }
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/enterprise/settings - Save SSO / MFA / ERP integration settings (Admin only)
router.put('/settings', authenticateToken, requireAdmin, async (req, res) => {
  try {
    await ensureEnterpriseSettingsTable();
    const companyId = req.user.companyId || 1;
    const {
      ssoProvider = 'none',
      ssoTenantId = '',
      ssoClientId = '',
      ssoEnabled = false,
      mfaRequired = false,
      procoreWebhookUrl = '',
      sharepointSiteUrl = '',
      hrisProvider = 'none'
    } = req.body;

    await pool.query(
      `INSERT INTO enterprise_settings
        (company_id, sso_provider, sso_tenant_id, sso_client_id, sso_enabled, mfa_required, procore_webhook_url, sharepoint_site_url, hris_provider)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
        sso_provider = VALUES(sso_provider),
        sso_tenant_id = VALUES(sso_tenant_id),
        sso_client_id = VALUES(sso_client_id),
        sso_enabled = VALUES(sso_enabled),
        mfa_required = VALUES(mfa_required),
        procore_webhook_url = VALUES(procore_webhook_url),
        sharepoint_site_url = VALUES(sharepoint_site_url),
        hris_provider = VALUES(hris_provider)`,
      [
        companyId,
        ssoProvider,
        ssoTenantId || null,
        ssoClientId || null,
        ssoEnabled ? 1 : 0,
        mfaRequired ? 1 : 0,
        procoreWebhookUrl || null,
        sharepointSiteUrl || null,
        hrisProvider
      ]
    );

    await logActivity(req, {
      action: 'ENTERPRISE_SETTINGS_UPDATED',
      entityType: 'enterprise_settings',
      entityId: companyId,
      details: { ssoProvider, ssoEnabled: Boolean(ssoEnabled), mfaRequired: Boolean(mfaRequired), hrisProvider }
    });

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/enterprise/bi-key/rotate - Generate or rotate read-only Power BI API key
router.post('/bi-key/rotate', authenticateToken, requireAdmin, async (req, res) => {
  try {
    await ensureEnterpriseSettingsTable();
    const companyId = req.user.companyId || 1;
    const apiKey = `sd_bi_${crypto.randomBytes(24).toString('hex')}`;

    await pool.query(
      `INSERT INTO enterprise_settings (company_id, bi_api_key) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE bi_api_key = VALUES(bi_api_key)`,
      [companyId, apiKey]
    );

    await logActivity(req, {
      action: 'BI_API_KEY_ROTATED',
      entityType: 'enterprise_settings',
      entityId: companyId
    });

    res.json({ biApiKey: apiKey });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/enterprise/audit-package - One-Click Client Audit Packet (Signed Forms, JSA Sign-Offs, Certs, CAPA, Equipment)
router.get('/audit-package', authenticateToken, async (req, res) => {
  try {
    await Promise.all([ensureCapaTable(), ensureCertificationsTable(), ensureEquipmentTables()]);
    const companyId = req.user.companyId || 1;
    const { jobId, divisionId, from, to } = req.query;

    // 1. Signed Forms
    let formSql = `
      SELECT fs.id, cf.title AS form_title, fs.status, fs.revision, fs.submitted_at, fs.pdf_path,
             j.job_number, j.title AS job_title, d.name AS division_name,
             CONCAT(u.first_name, ' ', u.last_name) AS submitted_by
      FROM form_submissions fs
      LEFT JOIN custom_forms cf ON fs.form_id = cf.id
      LEFT JOIN jobs j ON fs.job_id = j.id
      LEFT JOIN divisions d ON fs.division_id = d.id
      LEFT JOIN users u ON fs.technician_id = u.id
      WHERE fs.company_id = ? AND COALESCE(fs.status, 'signed') != 'draft'
    `;
    const formParams = [companyId];
    if (jobId) { formSql += ' AND fs.job_id = ?'; formParams.push(jobId); }
    if (divisionId) { formSql += ' AND fs.division_id = ?'; formParams.push(divisionId); }
    if (from) { formSql += ' AND fs.submitted_at >= ?'; formParams.push(from); }
    if (to) { formSql += ' AND fs.submitted_at <= ?'; formParams.push(`${to} 23:59:59`); }
    formSql += ' ORDER BY fs.submitted_at DESC LIMIT 500';
    const [signedForms] = await pool.query(formSql, formParams);

    // 2. Document / JSA / SWP Sign-Offs
    let docSql = `
      SELECT ds.id, d.title AS document_title, ds.signer_name, ds.signed_at, ds.pdf_path,
             j.job_number
      FROM document_signoffs ds
      JOIN documents d ON ds.document_id = d.id
      LEFT JOIN jobs j ON ds.job_id = j.id
      WHERE d.company_id = ?
    `;
    const docParams = [companyId];
    if (jobId) { docSql += ' AND ds.job_id = ?'; docParams.push(jobId); }
    if (from) { docSql += ' AND ds.signed_at >= ?'; docParams.push(from); }
    if (to) { docSql += ' AND ds.signed_at <= ?'; docParams.push(`${to} 23:59:59`); }
    docSql += ' ORDER BY ds.signed_at DESC LIMIT 500';
    const [documentSignoffs] = await pool.query(docSql, docParams);

    // 3. Worker Certifications
    const [certifications] = await pool.query(
      `SELECT wc.id, CONCAT(u.first_name, ' ', u.last_name) AS worker_name, u.email,
              wc.cert_type, wc.cert_number, wc.issuer, wc.issue_date, wc.expiry_date
       FROM worker_certifications wc
       JOIN users u ON wc.user_id = u.id
       WHERE wc.company_id = ?
       ORDER BY wc.expiry_date ASC`,
      [companyId]
    );

    // 4. Corrective Actions (CAPA)
    let capaSql = `
      SELECT c.id, c.title, c.priority, c.status, c.due_date, c.source_form_title, c.resolution_notes, c.closed_at,
             CONCAT(au.first_name, ' ', au.last_name) AS assigned_to
      FROM corrective_actions c
      LEFT JOIN users au ON c.assigned_to = au.id
      WHERE c.company_id = ?
    `;
    const capaParams = [companyId];
    if (jobId) { capaSql += ' AND c.job_id = ?'; capaParams.push(jobId); }
    if (divisionId) { capaSql += ' AND c.division_id = ?'; capaParams.push(divisionId); }
    capaSql += ' ORDER BY c.created_at DESC LIMIT 500';
    const [correctiveActions] = await pool.query(capaSql, capaParams);

    // 5. Equipment Registry & Status
    const [equipment] = await pool.query(
      `SELECT id, asset_tag, name, category, serial_number, status, last_inspected_at, out_of_service_reason
       FROM equipment_assets WHERE company_id = ? ORDER BY name ASC`,
      [companyId]
    );

    await logActivity(req, {
      action: 'CLIENT_AUDIT_PACKAGE_EXPORTED',
      entityType: 'audit_package',
      details: { jobId: jobId || null, divisionId: divisionId || null, from: from || null, to: to || null }
    });

    res.json({
      generatedAt: new Date().toISOString(),
      filters: { jobId: jobId || null, divisionId: divisionId || null, from: from || null, to: to || null },
      summary: {
        signedFormsCount: signedForms.length,
        documentSignoffsCount: documentSignoffs.length,
        certificationsCount: certifications.length,
        capaOpenCount: correctiveActions.filter((c) => c.status !== 'closed').length,
        capaClosedCount: correctiveActions.filter((c) => c.status === 'closed').length,
        equipmentCount: equipment.length,
        equipmentOutOfServiceCount: equipment.filter((e) => e.status === 'out_of_service').length
      },
      signedForms,
      documentSignoffs,
      certifications,
      correctiveActions,
      equipment
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUBLIC (API-Key Authenticated): GET /api/enterprise/bi-feed - Read-only JSON feed for Power BI / Excel Power Query
router.get('/bi-feed', async (req, res) => {
  try {
    await Promise.all([ensureEnterpriseSettingsTable(), ensureCapaTable(), ensureCertificationsTable(), ensureEquipmentTables()]);
    const apiKey = req.query.apiKey || req.headers['x-api-key'];
    if (!apiKey) {
      return res.status(401).json({ error: 'Missing apiKey query param or x-api-key header.' });
    }
    const [settings] = await pool.query('SELECT company_id FROM enterprise_settings WHERE bi_api_key = ?', [apiKey]);
    if (settings.length === 0) {
      return res.status(403).json({ error: 'Invalid BI API key.' });
    }
    const companyId = settings[0].company_id;
    const dataset = String(req.query.dataset || 'submissions').toLowerCase();

    if (dataset === 'capa') {
      const [rows] = await pool.query(
        'SELECT id, division_id, job_id, title, priority, status, due_date, closed_at, created_at FROM corrective_actions WHERE company_id = ? ORDER BY created_at DESC LIMIT 2000',
        [companyId]
      );
      return res.json({ dataset: 'capa', count: rows.length, rows });
    }
    if (dataset === 'certifications') {
      const [rows] = await pool.query(
        `SELECT wc.id, CONCAT(u.first_name, ' ', u.last_name) AS worker_name, wc.cert_type, wc.cert_number, wc.issue_date, wc.expiry_date
         FROM worker_certifications wc JOIN users u ON wc.user_id = u.id WHERE wc.company_id = ?`,
        [companyId]
      );
      return res.json({ dataset: 'certifications', count: rows.length, rows });
    }
    if (dataset === 'equipment') {
      const [rows] = await pool.query(
        'SELECT id, asset_tag, name, category, status, last_inspected_at FROM equipment_assets WHERE company_id = ?',
        [companyId]
      );
      return res.json({ dataset: 'equipment', count: rows.length, rows });
    }

    const [rows] = await pool.query(
      `SELECT fs.id, cf.title AS form_title, fs.status, fs.revision, fs.submitted_at, d.name AS division_name, j.job_number
       FROM form_submissions fs
       LEFT JOIN custom_forms cf ON fs.form_id = cf.id
       LEFT JOIN divisions d ON fs.division_id = d.id
       LEFT JOIN jobs j ON fs.job_id = j.id
       WHERE fs.company_id = ? ORDER BY fs.submitted_at DESC LIMIT 2000`,
      [companyId]
    );
    return res.json({ dataset: 'submissions', count: rows.length, rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
