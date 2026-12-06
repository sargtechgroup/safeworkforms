import express from 'express';
import pool from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { ensureCapaTable } from './capa.routes.js';
import { logActivity } from '../utils/activityLogger.js';

const router = express.Router();

let equipTablesPromise = null;
export async function ensureEquipmentTables() {
  if (!equipTablesPromise) {
    equipTablesPromise = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS equipment_assets (
          id INT AUTO_INCREMENT PRIMARY KEY,
          company_id INT NOT NULL DEFAULT 1,
          division_id INT NULL,
          asset_tag VARCHAR(80) NOT NULL,
          name VARCHAR(255) NOT NULL,
          category VARCHAR(80) NOT NULL DEFAULT 'Heavy Equipment',
          serial_number VARCHAR(120) NULL,
          status VARCHAR(32) NOT NULL DEFAULT 'in_service',
          inspection_form_id INT NULL,
          checklist_json LONGTEXT NULL,
          last_inspected_at DATETIME NULL,
          out_of_service_reason TEXT NULL,
          notes TEXT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_eq_company (company_id),
          INDEX idx_eq_status (status)
        )
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS equipment_inspections (
          id INT AUTO_INCREMENT PRIMARY KEY,
          company_id INT NOT NULL DEFAULT 1,
          equipment_id INT NOT NULL,
          inspector_id INT NULL,
          inspector_name VARCHAR(255) NULL,
          result VARCHAR(24) NOT NULL DEFAULT 'pass',
          critical_fail TINYINT(1) NOT NULL DEFAULT 0,
          checklist_responses LONGTEXT NULL,
          notes TEXT NULL,
          photo_data LONGTEXT NULL,
          inspected_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_ei_equip (equipment_id)
        )
      `);

      // Ensure new checklist columns exist on existing tables
      const colChecks = [
        { table: 'equipment_assets', col: 'checklist_json', def: 'LONGTEXT NULL' },
        { table: 'equipment_inspections', col: 'checklist_responses', def: 'LONGTEXT NULL' }
      ];
      for (const { table, col, def } of colChecks) {
        const [rows] = await pool.query(
          `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
          [table, col]
        );
        if (rows.length === 0) {
          await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${col}\` ${def}`);
        }
      }
    })().catch((err) => {
      equipTablesPromise = null;
      console.error('Failed to ensure equipment tables:', err.message);
    });
  }
  return equipTablesPromise;
}

// GET /api/equipment - List all equipment & fleet assets
router.get('/', authenticateToken, async (req, res) => {
  try {
    await ensureEquipmentTables();
    const companyId = req.user.companyId || 1;
    const { divisionId, status, category } = req.query;

    let query = `
      SELECT e.*, d.name AS division_name, cf.title AS inspection_form_title,
             COUNT(ei.id) AS inspection_count
      FROM equipment_assets e
      LEFT JOIN divisions d ON e.division_id = d.id
      LEFT JOIN custom_forms cf ON e.inspection_form_id = cf.id
      LEFT JOIN equipment_inspections ei ON ei.equipment_id = e.id
      WHERE e.company_id = ?
    `;
    const params = [companyId];
    if (divisionId) { query += ' AND e.division_id = ?'; params.push(divisionId); }
    if (status && status !== 'all') { query += ' AND e.status = ?'; params.push(status); }
    if (category && category !== 'all') { query += ' AND e.category = ?'; params.push(category); }

    query += ' GROUP BY e.id ORDER BY (e.status = "out_of_service") DESC, e.name ASC';
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/equipment/:id - Single asset + inspection history (QR scan target)
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    await ensureEquipmentTables();
    const companyId = req.user.companyId || 1;
    const [rows] = await pool.query(
      `SELECT e.*, d.name AS division_name, cf.title AS inspection_form_title
       FROM equipment_assets e
       LEFT JOIN divisions d ON e.division_id = d.id
       LEFT JOIN custom_forms cf ON e.inspection_form_id = cf.id
       WHERE e.id = ? AND e.company_id = ?`,
      [req.params.id, companyId]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Asset not found' });

    const [inspections] = await pool.query(
      'SELECT * FROM equipment_inspections WHERE equipment_id = ? ORDER BY inspected_at DESC LIMIT 50',
      [req.params.id]
    );
    res.json({ ...rows[0], inspections });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/equipment - Register new asset
router.post('/', authenticateToken, async (req, res) => {
  try {
    await ensureEquipmentTables();
    const companyId = req.user.companyId || 1;
    const { assetTag, name, category = 'Heavy Equipment', serialNumber, divisionId, inspectionFormId, checklist, notes } = req.body;
    if (!name || !name.trim()) return res.status(400).json({ error: 'Asset name is required' });

    const tag = (assetTag && assetTag.trim()) || `EQ-${Date.now().toString().slice(-6)}`;
    const checklistJson = Array.isArray(checklist) && checklist.length > 0 ? JSON.stringify(checklist) : null;
    const [result] = await pool.query(
      `INSERT INTO equipment_assets (company_id, division_id, asset_tag, name, category, serial_number, inspection_form_id, checklist_json, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [companyId, divisionId || null, tag, name.trim(), category, serialNumber || null, inspectionFormId || null, checklistJson, notes || null]
    );

    await logActivity(req, {
      action: 'EQUIPMENT_REGISTERED',
      entityType: 'equipment',
      entityId: result.insertId,
      details: { assetTag: tag, name: name.trim(), category }
    });

    res.status(201).json({ id: result.insertId, assetTag: tag, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/equipment/:id - Update asset, pre-use checklist, or return to service
router.patch('/:id', authenticateToken, async (req, res) => {
  try {
    await ensureEquipmentTables();
    const companyId = req.user.companyId || 1;
    const { name, assetTag, category, serialNumber, status, outOfServiceReason, divisionId, inspectionFormId, checklist, applyToCategory, notes } = req.body;
    const updates = [];
    const params = [];

    if (name !== undefined && name.trim()) { updates.push('name = ?'); params.push(name.trim()); }
    if (assetTag !== undefined && assetTag.trim()) { updates.push('asset_tag = ?'); params.push(assetTag.trim()); }
    if (category !== undefined) { updates.push('category = ?'); params.push(category); }
    if (serialNumber !== undefined) { updates.push('serial_number = ?'); params.push(serialNumber || null); }
    if (divisionId !== undefined) { updates.push('division_id = ?'); params.push(divisionId || null); }
    if (inspectionFormId !== undefined) { updates.push('inspection_form_id = ?'); params.push(inspectionFormId || null); }
    if (checklist !== undefined) {
      updates.push('checklist_json = ?');
      params.push(Array.isArray(checklist) && checklist.length > 0 ? JSON.stringify(checklist) : null);
    }
    if (notes !== undefined) { updates.push('notes = ?'); params.push(notes || null); }
    if (status !== undefined) {
      updates.push('status = ?');
      params.push(status);
      if (status === 'in_service') {
        updates.push('out_of_service_reason = NULL');
      } else if (outOfServiceReason !== undefined) {
        updates.push('out_of_service_reason = ?');
        params.push(outOfServiceReason || null);
      }
    }

    if (updates.length === 0) return res.status(400).json({ error: 'No updates provided' });
    params.push(req.params.id, companyId);
    await pool.query(`UPDATE equipment_assets SET ${updates.join(', ')} WHERE id = ? AND company_id = ?`, params);

    // Optionally apply the same pre-use checklist to every asset in that category
    if (applyToCategory && checklist !== undefined) {
      const [assetRows] = await pool.query('SELECT category FROM equipment_assets WHERE id = ? AND company_id = ?', [req.params.id, companyId]);
      const targetCat = category || assetRows[0]?.category;
      if (targetCat) {
        await pool.query(
          'UPDATE equipment_assets SET checklist_json = ? WHERE company_id = ? AND category = ?',
          [Array.isArray(checklist) && checklist.length > 0 ? JSON.stringify(checklist) : null, companyId, targetCat]
        );
      }
    }

    await logActivity(req, {
      action: 'EQUIPMENT_UPDATED',
      entityType: 'equipment',
      entityId: req.params.id,
      details: { status }
    });

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/equipment/:id/inspect - Log pre-use inspection; auto-locks Out of Service + creates CAPA on critical fail
router.post('/:id/inspect', authenticateToken, async (req, res) => {
  try {
    await ensureEquipmentTables();
    const companyId = req.user.companyId || 1;
    const { result = 'pass', criticalFail = false, checklistResponses = null, notes = '', photoData = null } = req.body;

    const [assets] = await pool.query(
      'SELECT * FROM equipment_assets WHERE id = ? AND company_id = ?',
      [req.params.id, companyId]
    );
    if (assets.length === 0) return res.status(404).json({ error: 'Asset not found' });
    const asset = assets[0];

    const inspectorName = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() || req.user.email || 'Inspector';
    const failedItems = Array.isArray(checklistResponses)
      ? checklistResponses.filter((r) => String(r.value || '').toUpperCase() === 'FAIL')
      : [];
    const hasCriticalItemFail = failedItems.some((r) => r.critical);
    const isCritical = Boolean(criticalFail) || result === 'fail' || hasCriticalItemFail;
    const finalResult = isCritical || failedItems.length > 0 ? 'fail' : result;
    const failedSummary = failedItems.map((f) => f.label).join(', ');
    const effectiveNotes = notes || (failedSummary ? `Failed items: ${failedSummary}` : '');

    const [insRes] = await pool.query(
      `INSERT INTO equipment_inspections (company_id, equipment_id, inspector_id, inspector_name, result, critical_fail, checklist_responses, notes, photo_data)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        companyId,
        asset.id,
        req.user.id,
        inspectorName,
        finalResult,
        isCritical ? 1 : 0,
        checklistResponses ? JSON.stringify(checklistResponses) : null,
        effectiveNotes || null,
        photoData || null
      ]
    );

    if (isCritical) {
      await pool.query(
        'UPDATE equipment_assets SET status = "out_of_service", last_inspected_at = NOW(), out_of_service_reason = ? WHERE id = ?',
        [effectiveNotes || 'Locked out due to failed pre-use inspection', asset.id]
      );
      await ensureCapaTable();
      const due = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
      await pool.query(
        `INSERT INTO corrective_actions
          (company_id, division_id, equipment_id, title, description, source_form_title, priority, status, created_by, due_date)
         VALUES (?, ?, ?, ?, ?, 'Equipment Pre-Use Inspection', 'critical', 'open', ?, ?)`,
        [
          companyId,
          asset.division_id || null,
          asset.id,
          `OUT OF SERVICE: ${asset.name} (${asset.asset_tag})`,
          effectiveNotes || 'Critical pre-use inspection failure. Asset locked Out of Service until repaired and verified.',
          req.user.id,
          due
        ]
      );
    } else {
      await pool.query(
        'UPDATE equipment_assets SET last_inspected_at = NOW() WHERE id = ?',
        [asset.id]
      );
    }

    await logActivity(req, {
      action: isCritical ? 'EQUIPMENT_LOCKED_OUT' : 'EQUIPMENT_INSPECTED',
      entityType: 'equipment',
      entityId: asset.id,
      details: { assetTag: asset.asset_tag, result, criticalFail: isCritical }
    });

    res.status(201).json({ id: insRes.insertId, lockedOut: isCritical, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/equipment/:id
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    await ensureEquipmentTables();
    if (req.user?.role !== 'admin' && req.user?.role !== 'safety') {
      return res.status(403).json({ error: 'Only admins or safety officers can delete equipment.' });
    }
    const companyId = req.user.companyId || 1;
    await pool.query('DELETE FROM equipment_inspections WHERE equipment_id = ?', [req.params.id]);
    await pool.query('DELETE FROM equipment_assets WHERE id = ? AND company_id = ?', [req.params.id, companyId]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
