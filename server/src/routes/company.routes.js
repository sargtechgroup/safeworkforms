import express from 'express';
import pool from '../db.js';
import { authenticateToken, requireAdmin } from '../middleware/auth.js';
import { logActivity } from '../utils/activityLogger.js';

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

export default router;
