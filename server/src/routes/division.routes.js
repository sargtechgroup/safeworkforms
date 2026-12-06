import express from 'express';
import pool from '../db.js';
import { authenticateToken, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

let groupTablesPromise = null;
async function ensureDivisionGroupTables() {
  if (!groupTablesPromise) {
    groupTablesPromise = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS division_groups (
          id INT AUTO_INCREMENT PRIMARY KEY,
          company_id INT NOT NULL,
          division_id INT NOT NULL,
          name VARCHAR(255) NOT NULL,
          description TEXT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_dg_company (company_id),
          INDEX idx_dg_division (division_id)
        )
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS division_group_members (
          group_id INT NOT NULL,
          user_id INT NOT NULL,
          assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (group_id, user_id),
          INDEX idx_dgm_user (user_id)
        )
      `);
    })().catch((err) => {
      groupTablesPromise = null;
      console.error('Failed to ensure division group tables:', err.message);
    });
  }
  return groupTablesPromise;
}

// GET /api/divisions/groups - List all groups (crews/teams) in company divisions with member IDs
router.get('/groups', authenticateToken, async (req, res) => {
  try {
    await ensureDivisionGroupTables();
    const companyId = req.user.companyId || 1;
    const { divisionId } = req.query;

    let query = `
      SELECT g.*, d.name as division_name
      FROM division_groups g
      LEFT JOIN divisions d ON g.division_id = d.id
      WHERE g.company_id = ?
    `;
    const params = [companyId];
    if (divisionId) {
      query += ' AND g.division_id = ?';
      params.push(divisionId);
    }
    query += ' ORDER BY g.division_id ASC, g.name ASC';

    const [groups] = await pool.query(query, params);
    const groupIds = groups.map((g) => g.id);
    const memberMap = new Map();

    if (groupIds.length > 0) {
      const [members] = await pool.query(
        'SELECT group_id, user_id FROM division_group_members WHERE group_id IN (?)',
        [groupIds]
      );
      for (const m of members) {
        if (!memberMap.has(m.group_id)) memberMap.set(m.group_id, []);
        memberMap.get(m.group_id).push(Number(m.user_id));
      }
    }

    res.json(
      groups.map((g) => ({
        ...g,
        memberIds: memberMap.get(g.id) || []
      }))
    );
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/divisions/groups/:groupId - Edit a group's name/description/division (Admin only)
router.put('/groups/:groupId', authenticateToken, requireAdmin, async (req, res) => {
  try {
    await ensureDivisionGroupTables();
    const companyId = req.user.companyId || 1;
    const { name, description, divisionId } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Group name is required' });
    }

    const updates = ['name = ?', 'description = ?'];
    const params = [name.trim(), description ? description.trim() : null];
    if (divisionId) {
      updates.push('division_id = ?');
      params.push(Number(divisionId));
    }
    params.push(req.params.groupId, companyId);

    const [result] = await pool.query(
      `UPDATE division_groups SET ${updates.join(', ')} WHERE id = ? AND company_id = ?`,
      params
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Group not found' });
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/divisions/groups/:groupId - Delete a group (Admin only)
router.delete('/groups/:groupId', authenticateToken, requireAdmin, async (req, res) => {
  try {
    await ensureDivisionGroupTables();
    const companyId = req.user.companyId || 1;
    await pool.query('DELETE FROM division_group_members WHERE group_id = ?', [req.params.groupId]);
    const [result] = await pool.query(
      'DELETE FROM division_groups WHERE id = ? AND company_id = ?',
      [req.params.groupId, companyId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Group not found' });
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/divisions/groups/:groupId/members - Assign an employee to a group (and its division)
router.post('/groups/:groupId/members', authenticateToken, requireAdmin, async (req, res) => {
  try {
    await ensureDivisionGroupTables();
    const companyId = req.user.companyId || 1;
    const { userId } = req.body;
    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    const [groupRows] = await pool.query(
      'SELECT id, division_id FROM division_groups WHERE id = ? AND company_id = ?',
      [req.params.groupId, companyId]
    );
    if (groupRows.length === 0) {
      return res.status(404).json({ error: 'Group not found' });
    }
    const divisionId = groupRows[0].division_id;

    // Ensure user is also assigned to the parent division
    await pool.query(
      'INSERT IGNORE INTO user_divisions (user_id, division_id) VALUES (?, ?)',
      [Number(userId), Number(divisionId)]
    );
    await pool.query(
      'INSERT IGNORE INTO division_group_members (group_id, user_id) VALUES (?, ?)',
      [Number(req.params.groupId), Number(userId)]
    );

    res.json({ success: true, groupId: Number(req.params.groupId), divisionId: Number(divisionId), userId: Number(userId) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/divisions/groups/:groupId/members/:userId - Remove an employee from a group
router.delete('/groups/:groupId/members/:userId', authenticateToken, requireAdmin, async (req, res) => {
  try {
    await ensureDivisionGroupTables();
    await pool.query(
      'DELETE FROM division_group_members WHERE group_id = ? AND user_id = ?',
      [Number(req.params.groupId), Number(req.params.userId)]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/divisions - Scoped to company
router.get('/', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const [divisions] = await pool.query(
      `SELECT d.*, 
              COUNT(DISTINCT ud.user_id) as technician_count,
              COUNT(DISTINCT cf.id) as form_count
       FROM divisions d
       LEFT JOIN user_divisions ud ON d.id = ud.division_id
       LEFT JOIN custom_forms cf ON d.id = cf.division_id
       WHERE d.company_id = ?
       GROUP BY d.id
       ORDER BY d.name ASC`,
      [companyId]
    );
    res.json(divisions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/divisions (Admin only - for current company)
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const { name, description } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'Division name is required' });
    }

    const [result] = await pool.query(
      'INSERT INTO divisions (company_id, name, description) VALUES (?, ?, ?)',
      [companyId, name, description || null]
    );

    res.status(201).json({ id: result.insertId, name, description });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/divisions/:id (Admin only - edit name/description)
router.put('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const { name, description } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Division name is required' });
    }

    const [result] = await pool.query(
      'UPDATE divisions SET name = ?, description = ? WHERE id = ? AND company_id = ?',
      [name.trim(), description ? description.trim() : null, req.params.id, companyId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Division not found' });
    }

    res.json({ id: Number(req.params.id), name: name.trim(), description: description || null });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/divisions/:id/groups - Create a group inside a division (Admin only)
router.post('/:id/groups', authenticateToken, requireAdmin, async (req, res) => {
  try {
    await ensureDivisionGroupTables();
    const companyId = req.user.companyId || 1;
    const divisionId = Number(req.params.id);
    const { name, description } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Group name is required' });
    }

    const [divCheck] = await pool.query(
      'SELECT id FROM divisions WHERE id = ? AND company_id = ?',
      [divisionId, companyId]
    );
    if (divCheck.length === 0) {
      return res.status(404).json({ error: 'Division not found' });
    }

    const [result] = await pool.query(
      'INSERT INTO division_groups (company_id, division_id, name, description) VALUES (?, ?, ?, ?)',
      [companyId, divisionId, name.trim(), description ? description.trim() : null]
    );

    res.status(201).json({
      id: result.insertId,
      division_id: divisionId,
      name: name.trim(),
      description: description ? description.trim() : null,
      memberIds: []
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/divisions/:id/members - Assign an employee directly to a division (Admin only)
router.post('/:id/members', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const divisionId = Number(req.params.id);
    const { userId } = req.body;
    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    const [divCheck] = await pool.query(
      'SELECT id FROM divisions WHERE id = ? AND company_id = ?',
      [divisionId, companyId]
    );
    if (divCheck.length === 0) {
      return res.status(404).json({ error: 'Division not found' });
    }

    await pool.query(
      'INSERT IGNORE INTO user_divisions (user_id, division_id) VALUES (?, ?)',
      [Number(userId), divisionId]
    );
    res.json({ success: true, divisionId, userId: Number(userId) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/divisions/:id/members/:userId - Remove an employee from a division (and its groups)
router.delete('/:id/members/:userId', authenticateToken, requireAdmin, async (req, res) => {
  try {
    await ensureDivisionGroupTables();
    const companyId = req.user.companyId || 1;
    const divisionId = Number(req.params.id);
    const userId = Number(req.params.userId);

    await pool.query(
      'DELETE FROM user_divisions WHERE division_id = ? AND user_id = ?',
      [divisionId, userId]
    );
    await pool.query(
      `DELETE dgm FROM division_group_members dgm
       INNER JOIN division_groups dg ON dgm.group_id = dg.id
       WHERE dg.division_id = ? AND dg.company_id = ? AND dgm.user_id = ?`,
      [divisionId, companyId, userId]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/divisions/:id (Admin only)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    await ensureDivisionGroupTables();
    const companyId = req.user.companyId || 1;
    // Unlink any references cleanly before deleting
    await pool.query(
      `DELETE dgm FROM division_group_members dgm
       INNER JOIN division_groups dg ON dgm.group_id = dg.id
       WHERE dg.division_id = ? AND dg.company_id = ?`,
      [req.params.id, companyId]
    );
    await pool.query('DELETE FROM division_groups WHERE division_id = ? AND company_id = ?', [req.params.id, companyId]);
    await pool.query('DELETE FROM user_divisions WHERE division_id = ?', [req.params.id]);
    await pool.query('UPDATE custom_forms SET division_id = NULL WHERE division_id = ? AND company_id = ?', [req.params.id, companyId]);
    await pool.query('UPDATE form_submissions SET division_id = NULL WHERE division_id = ? AND company_id = ?', [req.params.id, companyId]);
    await pool.query('UPDATE safety_audits SET division_id = NULL WHERE division_id = ? AND company_id = ?', [req.params.id, companyId]);

    const [result] = await pool.query('DELETE FROM divisions WHERE id = ? AND company_id = ?', [req.params.id, companyId]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Division not found' });
    }
    res.json({ message: 'Division deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
