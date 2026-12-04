import express from 'express';
import pool from '../db.js';
import { authenticateToken, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

// GET /api/company - Get current user's company profile
router.get('/', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const [companies] = await pool.query(
      'SELECT id, uuid, name, email, phone, address, logo_data, api_key, created_at FROM companies WHERE id = ?',
      [companyId]
    );

    if (companies.length === 0) {
      return res.status(404).json({ error: 'Company not found' });
    }

    res.json(companies[0]);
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
