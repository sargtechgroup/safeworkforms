import express from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../db.js';
import { authenticateToken, requireAdmin, invalidateUserTokenCache } from '../middleware/auth.js';
import { logActivity } from '../utils/activityLogger.js';
import { generateBase32Secret, verifyTotpCode, buildOtpAuthUri } from '../utils/totp.js';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'safetydocs_jwt_secret_change_in_production_key_2026';

const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MINUTES = 15;

function validatePasswordStrength(password) {
  if (!password || password.length < 8) {
    return 'Password must be at least 8 characters long (SOC 2 security policy).';
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must include uppercase, lowercase, and at least one number.';
  }
  return null;
}

let profileColsPromise = null;
async function ensureProfileColumns() {
  if (!profileColsPromise) {
    profileColsPromise = (async () => {
      const cols = [
        { name: 'job_title', def: 'VARCHAR(120) NULL' },
        { name: 'emergency_contact_name', def: 'VARCHAR(160) NULL' },
        { name: 'emergency_contact_phone', def: 'VARCHAR(64) NULL' },
        { name: 'profile_completed', def: 'TINYINT(1) NOT NULL DEFAULT 0' },
        { name: 'passport_token', def: 'VARCHAR(64) NULL UNIQUE' },
        { name: 'failed_login_attempts', def: 'INT NOT NULL DEFAULT 0' },
        { name: 'locked_until', def: 'DATETIME NULL' },
        { name: 'mfa_enabled', def: 'TINYINT(1) NOT NULL DEFAULT 0' },
        { name: 'mfa_secret', def: 'VARCHAR(128) NULL' },
        { name: 'token_version', def: 'INT NOT NULL DEFAULT 1' }
      ];
      for (const c of cols) {
        const [rows] = await pool.query(
          `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = ?`,
          [c.name]
        );
        if (rows.length === 0) {
          await pool.query(`ALTER TABLE \`users\` ADD COLUMN \`${c.name}\` ${c.def}`);
        }
      }
    })().catch((err) => {
      profileColsPromise = null;
      console.error('Failed to ensure profile columns:', err.message);
    });
  }
  return profileColsPromise;
}

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    await ensureProfileColumns();
    const { email, password, mfaCode } = req.body;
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
      return res.status(404).json({
        error: 'No profile found for this email. Would you like to create one?',
        code: 'NO_PROFILE'
      });
    }

    const user = users[0];

    // SOC 2 CC6.1: Check account lockout status
    if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
      const minsLeft = Math.ceil((new Date(user.locked_until).getTime() - Date.now()) / 60000);
      await logActivity(req, {
        action: 'LOGIN_BLOCKED_LOCKED_OUT',
        entityType: 'auth',
        entityId: user.id,
        details: { email: user.email, minsLeft },
        userOverride: { id: user.id, email: user.email, firstName: user.first_name, lastName: user.last_name, role: user.role, companyId: user.company_id || 1 }
      });
      return res.status(423).json({
        error: `Account temporarily locked due to repeated failed logins. Try again in ${minsLeft} minute(s).`
      });
    }

    const passwordMatch = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatch) {
      const nextFails = (Number(user.failed_login_attempts) || 0) + 1;
      const shouldLock = nextFails >= MAX_FAILED_LOGINS;
      const lockUntil = shouldLock ? new Date(Date.now() + LOCKOUT_MINUTES * 60000) : null;
      await pool.query(
        'UPDATE users SET failed_login_attempts = ?, locked_until = ? WHERE id = ?',
        [nextFails, lockUntil, user.id]
      );
      await logActivity(req, {
        action: shouldLock ? 'LOGIN_LOCKED_OUT' : 'LOGIN_FAILED',
        entityType: 'auth',
        entityId: user.id,
        details: { email: user.email, failedAttempts: nextFails },
        userOverride: { id: user.id, email: user.email, firstName: user.first_name, lastName: user.last_name, role: user.role, companyId: user.company_id || 1 }
      });
      return res.status(401).json({
        error: shouldLock
          ? `Too many failed attempts. Account locked for ${LOCKOUT_MINUTES} minutes.`
          : 'Invalid email or password'
      });
    }

    // Reset failed login counter on successful authentication
    if (Number(user.failed_login_attempts) > 0 || user.locked_until) {
      await pool.query('UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = ?', [user.id]);
    }

    // SOC 2 CC6.1: Enforce TOTP Authenticator MFA when enabled on the user account
    if (Number(user.mfa_enabled) === 1 && user.mfa_secret) {
      if (!mfaCode) {
        return res.status(401).json({
          mfaRequired: true,
          code: 'MFA_REQUIRED',
          error: 'Enter the 6-digit verification code from your Authenticator app.'
        });
      }
      const validTotp = verifyTotpCode(user.mfa_secret, mfaCode, 1);
      if (!validTotp) {
        await logActivity(req, {
          action: 'LOGIN_MFA_FAILED',
          entityType: 'auth',
          entityId: user.id,
          details: { email: user.email },
          userOverride: { id: user.id, email: user.email, firstName: user.first_name, lastName: user.last_name, role: user.role, companyId: user.company_id || 1 }
        });
        return res.status(401).json({
          mfaRequired: true,
          code: 'MFA_INVALID',
          error: 'Invalid 6-digit Authenticator code. Please try again.'
        });
      }
    }

    await logActivity(req, {
      action: 'LOGIN_SUCCESS',
      entityType: 'auth',
      entityId: user.id,
      details: { email: user.email },
      userOverride: { id: user.id, email: user.email, firstName: user.first_name, lastName: user.last_name, role: user.role, companyId: user.company_id || 1 }
    });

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
        divisions: divisionIds,
        tv: Number(user.token_version || 1)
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
        phone: user.phone || '',
        jobTitle: user.job_title || '',
        emergencyContactName: user.emergency_contact_name || '',
        emergencyContactPhone: user.emergency_contact_phone || '',
        profileCompleted: Boolean(user.profile_completed),
        divisions: assignedDivisions,
        divisionIds
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Internal server error during login' });
  }
});

// POST /api/auth/register - Create a new worker profile & sign in
router.post('/register', async (req, res) => {
  try {
    await ensureProfileColumns();
    const {
      firstName,
      lastName,
      email,
      password,
      phone = '',
      jobTitle = '',
      emergencyContactName = '',
      emergencyContactPhone = ''
    } = req.body;

    if (!firstName || !lastName || !email || !password) {
      return res.status(400).json({ error: 'First name, last name, email, and password are required.' });
    }

    const pwdError = validatePasswordStrength(password);
    if (pwdError) {
      return res.status(400).json({ error: pwdError });
    }

    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email.trim()]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'A profile with this email already exists. Please sign in.' });
    }

    const [companies] = await pool.query('SELECT id, uuid, name FROM companies ORDER BY id ASC LIMIT 1');
    const company = companies[0] || { id: 1, uuid: null, name: 'Maxxna Energy Services' };

    const passwordHash = await bcrypt.hash(password, 10);
    const passportToken = crypto.randomBytes(16).toString('hex');

    const [result] = await pool.query(
      `INSERT INTO users
        (company_id, first_name, last_name, email, password_hash, role, phone, job_title, emergency_contact_name, emergency_contact_phone, profile_completed, passport_token, status)
       VALUES (?, ?, ?, ?, ?, 'technician', ?, ?, ?, ?, 1, ?, 'active')`,
      [
        company.id,
        firstName.trim(),
        lastName.trim(),
        email.trim(),
        passwordHash,
        phone.trim() || null,
        jobTitle.trim() || null,
        emergencyContactName.trim() || null,
        emergencyContactPhone.trim() || null,
        passportToken
      ]
    );

    const newUserId = result.insertId;
    const token = jwt.sign(
      {
        id: newUserId,
        email: email.trim(),
        role: 'technician',
        companyId: company.id,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        divisions: []
      },
      JWT_SECRET,
      { expiresIn: '30d' }
    );

    res.status(201).json({
      token,
      user: {
        id: newUserId,
        email: email.trim(),
        role: 'technician',
        companyId: company.id,
        companyUuid: company.uuid || null,
        companyName: company.name || null,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim(),
        jobTitle: jobTitle.trim(),
        emergencyContactName: emergencyContactName.trim(),
        emergencyContactPhone: emergencyContactPhone.trim(),
        profileCompleted: true,
        divisions: [],
        divisionIds: []
      }
    });
  } catch (err) {
    console.error('Register profile error:', err);
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/auth/profile - Complete or update current user's worker profile
router.put('/profile', authenticateToken, async (req, res) => {
  try {
    await ensureProfileColumns();
    const {
      firstName,
      lastName,
      phone = '',
      jobTitle = '',
      emergencyContactName = '',
      emergencyContactPhone = ''
    } = req.body;

    if (!firstName || !firstName.trim() || !lastName || !lastName.trim()) {
      return res.status(400).json({ error: 'First name and last name are required.' });
    }

    const [existing] = await pool.query('SELECT passport_token FROM users WHERE id = ?', [req.user.id]);
    const passportToken = existing[0]?.passport_token || crypto.randomBytes(16).toString('hex');

    await pool.query(
      `UPDATE users
       SET first_name = ?, last_name = ?, phone = ?, job_title = ?,
           emergency_contact_name = ?, emergency_contact_phone = ?,
           profile_completed = 1, passport_token = ?
       WHERE id = ?`,
      [
        firstName.trim(),
        lastName.trim(),
        phone.trim() || null,
        jobTitle.trim() || null,
        emergencyContactName.trim() || null,
        emergencyContactPhone.trim() || null,
        passportToken,
        req.user.id
      ]
    );

    res.json({
      success: true,
      profile: {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim(),
        jobTitle: jobTitle.trim(),
        emergencyContactName: emergencyContactName.trim(),
        emergencyContactPhone: emergencyContactPhone.trim(),
        profileCompleted: true,
        passportToken
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/auth/me
router.get('/me', authenticateToken, async (req, res) => {
  try {
    await ensureProfileColumns();
    const [users] = await pool.query(
      `SELECT u.id, u.email, u.first_name, u.last_name, u.role, u.company_id, u.phone, u.status,
              u.job_title, u.emergency_contact_name, u.emergency_contact_phone, u.profile_completed,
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
      phone: user.phone || '',
      jobTitle: user.job_title || '',
      emergencyContactName: user.emergency_contact_name || '',
      emergencyContactPhone: user.emergency_contact_phone || '',
      profileCompleted: Boolean(user.profile_completed),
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

// GET /api/auth/mfa/status - Check whether MFA is enabled for current user
router.get('/mfa/status', authenticateToken, async (req, res) => {
  try {
    await ensureProfileColumns();
    const [rows] = await pool.query('SELECT mfa_enabled FROM users WHERE id = ? LIMIT 1', [req.user.id]);
    res.json({ mfaEnabled: Number(rows[0]?.mfa_enabled || 0) === 1 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/mfa/setup - Generate TOTP secret & QR URI for Google / Microsoft Authenticator
router.post('/mfa/setup', authenticateToken, async (req, res) => {
  try {
    await ensureProfileColumns();
    const secret = generateBase32Secret(20);
    await pool.query('UPDATE users SET mfa_secret = ? WHERE id = ?', [secret, req.user.id]);
    const otpauthUrl = buildOtpAuthUri({ secret, email: req.user.email });
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(otpauthUrl)}`;
    res.json({ secret, otpauthUrl, qrUrl });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/mfa/verify - Confirm 6-digit TOTP code and activate MFA
router.post('/mfa/verify', authenticateToken, async (req, res) => {
  try {
    await ensureProfileColumns();
    const { code } = req.body || {};
    const [rows] = await pool.query('SELECT mfa_secret FROM users WHERE id = ? LIMIT 1', [req.user.id]);
    const secret = rows[0]?.mfa_secret;
    if (!secret) {
      return res.status(400).json({ error: 'Start MFA setup first.' });
    }
    if (!verifyTotpCode(secret, code, 1)) {
      return res.status(400).json({ error: 'Invalid 6-digit code. Check your authenticator app and try again.' });
    }
    await pool.query('UPDATE users SET mfa_enabled = 1 WHERE id = ?', [req.user.id]);
    await logActivity(req, {
      action: 'MFA_ENABLED',
      entityType: 'auth',
      entityId: req.user.id,
      details: { email: req.user.email }
    });
    res.json({ success: true, mfaEnabled: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/mfa/disable - Disable MFA for self (or Admin disabling for a user)
router.post('/mfa/disable', authenticateToken, async (req, res) => {
  try {
    await ensureProfileColumns();
    const targetId = req.user.role === 'admin' && req.body?.userId ? Number(req.body.userId) : req.user.id;
    await pool.query('UPDATE users SET mfa_enabled = 0, mfa_secret = NULL WHERE id = ?', [targetId]);
    await logActivity(req, {
      action: 'MFA_DISABLED',
      entityType: 'auth',
      entityId: targetId,
      details: { disabledBy: req.user.email }
    });
    res.json({ success: true, mfaEnabled: false });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/users/:id/revoke-sessions (Admin only - Force Logout all active devices immediately)
router.post('/users/:id/revoke-sessions', authenticateToken, requireAdmin, async (req, res) => {
  try {
    await ensureProfileColumns();
    const userId = Number(req.params.id);
    const companyId = req.user.companyId || 1;
    await pool.query(
      'UPDATE users SET token_version = COALESCE(token_version, 1) + 1 WHERE id = ? AND company_id = ?',
      [userId, companyId]
    );
    invalidateUserTokenCache(userId);
    await logActivity(req, {
      action: 'USER_SESSIONS_REVOKED',
      entityType: 'auth',
      entityId: userId,
      details: { revokedBy: req.user.email }
    });
    res.json({ success: true, message: 'All active sessions revoked for user.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
