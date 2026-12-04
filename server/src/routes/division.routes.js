import express from 'express';
import pool from '../db.js';
import { authenticateToken, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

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

// DELETE /api/divisions/:id (Admin only)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    // Unlink any references cleanly before deleting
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
