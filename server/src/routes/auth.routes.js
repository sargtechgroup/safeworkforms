import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../db.js';
import { authenticateToken, requireAdmin } from '../middleware/auth.js';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'safetydocs_jwt_secret_change_in_production_key_2026';

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    const [users] = await pool.query(
      `SELECT u.*, c.uuid as company_uuid, c.name as company_name,
              GROUP_CONCAT(ud.division_id) as division_ids
       FROM users u
       LEFT JOIN companies c ON u.company_id = c.id
       LEFT JOIN user_divisions ud ON u.id = ud.user_id
       WHERE u.email = ? AND u.status = 'active'
       GROUP BY u.id`,
      [email]
    );

    if (users.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = users[0];
    const passwordMatch = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatch) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const divisionIds = user.division_ids ? user.division_ids.split(',').map(Number) : [];

    // Fetch division details
    let assignedDivisions = [];
    if (divisionIds.length > 0) {
      const [divs] = await pool.query(
        `SELECT id, name FROM divisions WHERE id IN (?)`,
        [divisionIds]
      );
      assignedDivisions = divs;
    }

    const companyId = user.company_id || 1;

    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role,
        companyId,
        firstName: user.first_name,
        lastName: user.last_name,
        divisions: divisionIds
      },
      JWT_SECRET,
      { expiresIn: '30d' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        companyId,
        companyUuid: user.company_uuid || null,
        companyName: user.company_name || null,
        firstName: user.first_name,
        lastName: user.last_name,
        divisions: assignedDivisions,
        divisionIds
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Internal server error during login' });
  }
});

// GET /api/auth/me
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const [users] = await pool.query(
      `SELECT u.id, u.email, u.first_name, u.last_name, u.role, u.company_id, u.phone, u.status,
              c.uuid as company_uuid, c.name as company_name,
              GROUP_CONCAT(ud.division_id) as division_ids
       FROM users u
       LEFT JOIN companies c ON u.company_id = c.id
       LEFT JOIN user_divisions ud ON u.id = ud.user_id
       WHERE u.id = ?
       GROUP BY u.id`,
      [req.user.id]
    );

    if (users.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = users[0];
    const divisionIds = user.division_ids ? user.division_ids.split(',').map(Number) : [];

    let assignedDivisions = [];
    if (divisionIds.length > 0) {
      const [divs] = await pool.query(`SELECT id, name FROM divisions WHERE id IN (?)`, [divisionIds]);
      assignedDivisions = divs;
    }

    res.json({
      id: user.id,
      email: user.email,
      role: user.role,
      companyId: user.company_id || 1,
      companyUuid: user.company_uuid || null,
      companyName: user.company_name || null,
      firstName: user.first_name,
      lastName: user.last_name,
      phone: user.phone,
      divisions: assignedDivisions,
      divisionIds
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/auth/workers - Get all active workers/users in current company (available to all logged-in users)
router.get('/workers', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const [workers] = await pool.query(
      `SELECT u.id, u.email, u.first_name, u.last_name, u.role, u.phone
       FROM users u
       WHERE u.company_id = ? AND u.status = 'active'
       ORDER BY u.first_name ASC, u.last_name ASC`,
      [companyId]
    );
    res.json(workers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/auth/users (Admin only - scoped to current user's company)
router.get('/users', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;

    const [users] = await pool.query(
      `SELECT u.id, u.email, u.first_name, u.last_name, u.role, u.phone, u.status, u.created_at,
              GROUP_CONCAT(d.name SEPARATOR ', ') as division_names,
              GROUP_CONCAT(d.id) as division_ids
       FROM users u
       LEFT JOIN user_divisions ud ON u.id = ud.user_id
       LEFT JOIN divisions d ON ud.division_id = d.id
       WHERE u.company_id = ?
       GROUP BY u.id
       ORDER BY u.created_at DESC`,
      [companyId]
    );

    const formatted = users.map(u => ({
      ...u,
      divisionIds: u.division_ids ? u.division_ids.split(',').map(Number) : [],
      divisionNames: u.division_names ? u.division_names.split(', ') : []
    }));

    res.json(formatted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/users (Admin only - create user within current company)
router.post('/users', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const companyId = req.user.companyId || 1;
    const { email, password, firstName, lastName, role, phone, divisionIds } = req.body;

    if (!email || !password || !firstName || !lastName) {
      return res.status(400).json({ error: 'Missing required user fields' });
    }

    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(400).json({ error: 'User with this email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      `INSERT INTO users (company_id, email, password_hash, first_name, last_name, role, phone, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'active')`,
      [companyId, email, passwordHash, firstName, lastName, role || 'technician', phone || null]
    );

    const userId = result.insertId;

    if (Array.isArray(divisionIds) && divisionIds.length > 0) {
      for (const divId of divisionIds) {
        await pool.query(
          'INSERT IGNORE INTO user_divisions (user_id, division_id) VALUES (?, ?)',
          [userId, divId]
        );
      }
    }

    res.status(201).json({ message: 'User created successfully', id: userId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/auth/users/:id/role (Admin only - update user role)
router.put('/users/:id/role', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const userId = req.params.id;
    const companyId = req.user.companyId || 1;
    const { role } = req.body;

    if (!['admin', 'technician'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role specified' });
    }

    await pool.query(
      'UPDATE users SET role = ? WHERE id = ? AND company_id = ?',
      [role, userId, companyId]
    );

    res.json({ message: 'User role updated successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/auth/users/:id/divisions (Admin only - assign technician to divisions)
router.put('/users/:id/divisions', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const userId = req.params.id;
    const { divisionIds } = req.body;

    await pool.query('DELETE FROM user_divisions WHERE user_id = ?', [userId]);

    if (Array.isArray(divisionIds) && divisionIds.length > 0) {
      for (const divId of divisionIds) {
        await pool.query(
          'INSERT INTO user_divisions (user_id, division_id) VALUES (?, ?)',
          [userId, divId]
        );
      }
    }

    res.json({ message: 'Divisions updated successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
