import express from 'express';
import crypto from 'crypto';
import pool from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { logActivity } from '../utils/activityLogger.js';

const router = express.Router();

let passportColPromise = null;
async function ensurePassportTokenColumn() {
  if (!passportColPromise) {
    passportColPromise = (async () => {
      const checks = [
        { name: 'passport_token', def: 'VARCHAR(64) NULL UNIQUE' },
        { name: 'profile_photo', def: 'LONGTEXT NULL' }
      ];
      for (const c of checks) {
        const [cols] = await pool.query(
          `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = ?`,
          [c.name]
        );
        if (cols.length === 0) {
          await pool.query(`ALTER TABLE \`users\` ADD COLUMN \`${c.name}\` ${c.def}`);
        }
      }
    })().catch((err) => {
      passportColPromise = null;
      console.error('Failed to ensure users profile columns:', err.message);
    });
  }
  return passportColPromise;
}

async function getOrCreatePassportToken(userId) {
  await ensurePassportTokenColumn();
  const [rows] = await pool.query('SELECT passport_token FROM users WHERE id = ?', [userId]);
  if (rows.length === 0) return null;
  if (rows[0].passport_token) return rows[0].passport_token;

  const token = crypto.randomBytes(16).toString('hex');
  await pool.query('UPDATE users SET passport_token = ? WHERE id = ?', [token, userId]);
  return token;
}

let certTablePromise = null;
export async function ensureCertificationsTable() {
  if (!certTablePromise) {
    certTablePromise = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS worker_certifications (
          id INT AUTO_INCREMENT PRIMARY KEY,
          company_id INT NOT NULL DEFAULT 1,
          user_id INT NOT NULL,
          cert_type VARCHAR(120) NOT NULL,
          cert_number VARCHAR(120) NULL,
          issuer VARCHAR(180) NULL,
          issue_date DATE NULL,
          expiry_date DATE NULL,
          scan_data LONGTEXT NULL,
          notes TEXT NULL,
          approval_status VARCHAR(24) NOT NULL DEFAULT 'approved',
          approved_by INT NULL,
          approved_at DATETIME NULL,
          rejection_reason TEXT NULL,
          created_by INT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_wc_company_user (company_id, user_id),
          INDEX idx_wc_expiry (expiry_date)
        )
      `);

      const extraCols = [
        { name: 'approval_status', def: "VARCHAR(24) NOT NULL DEFAULT 'approved'" },
        { name: 'approved_by', def: 'INT NULL' },
        { name: 'approved_at', def: 'DATETIME NULL' },
        { name: 'rejection_reason', def: 'TEXT NULL' }
      ];
      for (const col of extraCols) {
        const [rows] = await pool.query(
          `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'worker_certifications' AND COLUMN_NAME = ?`,
          [col.name]
        );
        if (rows.length === 0) {
          await pool.query(`ALTER TABLE \`worker_certifications\` ADD COLUMN \`${col.name}\` ${col.def}`);
        }
      }
    })().catch((err) => {
      certTablePromise = null;
      console.error('Failed to ensure worker_certifications table:', err.message);
    });
  }
  return certTablePromise;
}

function computeCertStatus(expiryDate) {
  if (!expiryDate) return { status: 'valid', daysUntilExpiry: null };
  const exp = new Date(String(expiryDate).slice(0, 10) + 'T23:59:59');
  const diffDays = Math.ceil((exp.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return { status: 'expired', daysUntilExpiry: diffDays };
  if (diffDays <= 30) return { status: 'expiring_30', daysUntilExpiry: diffDays };
  if (diffDays <= 60) return { status: 'expiring_60', daysUntilExpiry: diffDays };
  if (diffDays <= 90) return { status: 'expiring_90', daysUntilExpiry: diffDays };
  return { status: 'valid', daysUntilExpiry: diffDays };
}

// PUBLIC (No Login Required): GET /api/certifications/public/:token - Client QR Worker Safety Passport
router.get('/public/:token', async (req, res) => {
  try {
    await Promise.all([ensureCertificationsTable(), ensurePassportTokenColumn()]);
    const { token } = req.params;
    const [users] = await pool.query(
      `SELECT u.id, u.first_name, u.last_name, u.role, u.company_id, u.passport_token, u.profile_photo,
              c.name AS company_name, c.logo_data AS company_logo
       FROM users u
       LEFT JOIN companies c ON u.company_id = c.id
       WHERE u.passport_token = ?`,
      [token]
    );
    if (users.length === 0) {
      return res.status(404).json({ error: 'Worker certification passport not found or QR code is no longer valid.' });
    }
    const worker = users[0];

    const [divs] = await pool.query(
      `SELECT d.id, d.name FROM divisions d
       JOIN user_divisions ud ON ud.division_id = d.id
       WHERE ud.user_id = ? ORDER BY d.name ASC`,
      [worker.id]
    );

    const [certs] = await pool.query(
      `SELECT id, cert_type, cert_number, issuer, issue_date, expiry_date, scan_data, notes
       FROM worker_certifications
       WHERE user_id = ? AND COALESCE(approval_status, 'approved') = 'approved'
       ORDER BY expiry_date IS NULL ASC, expiry_date ASC`,
      [worker.id]
    );

    const enrichedCerts = certs.map((c) => {
      const { status, daysUntilExpiry } = computeCertStatus(c.expiry_date);
      return { ...c, status, days_until_expiry: daysUntilExpiry };
    });

    res.json({
      verifiedAt: new Date().toISOString(),
      worker: {
        firstName: worker.first_name,
        lastName: worker.last_name,
        role: worker.role,
        profilePhoto: worker.profile_photo || null,
        companyName: worker.company_name || 'SafetyDocs Enterprise',
        companyLogo: worker.company_logo || null,
        divisions: divs.map((d) => d.name)
      },
      summary: {
        total: enrichedCerts.length,
        valid: enrichedCerts.filter((c) => c.status !== 'expired').length,
        expired: enrichedCerts.filter((c) => c.status === 'expired').length,
        expiringSoon: enrichedCerts.filter((c) => c.status === 'expiring_30').length
      },
      certifications: enrichedCerts
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/certifications/profile/:userId - Authenticated worker profile with certs & QR token
router.get('/profile/:userId', authenticateToken, async (req, res) => {
  try {
    await Promise.all([ensureCertificationsTable(), ensurePassportTokenColumn()]);
    const companyId = req.user.companyId || 1;
    const targetId = req.params.userId === 'me' ? req.user.id : Number(req.params.userId);

    const [users] = await pool.query(
      `SELECT u.id, u.first_name, u.last_name, u.email, u.role, u.phone, u.company_id, u.profile_photo,
              c.name AS company_name, c.logo_data AS company_logo
       FROM users u
       LEFT JOIN companies c ON u.company_id = c.id
       WHERE u.id = ? AND u.company_id = ?`,
      [targetId, companyId]
    );
    if (users.length === 0) {
      return res.status(404).json({ error: 'Worker profile not found' });
    }
    const worker = users[0];
    const passportToken = await getOrCreatePassportToken(worker.id);

    const [divs] = await pool.query(
      `SELECT d.id, d.name FROM divisions d
       JOIN user_divisions ud ON ud.division_id = d.id
       WHERE ud.user_id = ? ORDER BY d.name ASC`,
      [worker.id]
    );

    const [certs] = await pool.query(
      `SELECT * FROM worker_certifications
       WHERE user_id = ? AND company_id = ?
       ORDER BY expiry_date IS NULL ASC, expiry_date ASC`,
      [worker.id, companyId]
    );

    const enrichedCerts = certs.map((c) => {
      const { status, daysUntilExpiry } = computeCertStatus(c.expiry_date);
      return { ...c, status, days_until_expiry: daysUntilExpiry };
    });

    res.json({
      worker: {
        id: worker.id,
        firstName: worker.first_name,
        lastName: worker.last_name,
        email: worker.email,
        phone: worker.phone || '',
        role: worker.role,
        profilePhoto: worker.profile_photo || null,
        companyName: worker.company_name || 'SafetyDocs',
        companyLogo: worker.company_logo || null,
        passportToken,
        divisions: divs
      },
      certifications: enrichedCerts
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/certifications/profile/:userId/photo - Upload or remove a worker's Safety Profile photo
router.post('/profile/:userId/photo', authenticateToken, async (req, res) => {
  try {
    await ensurePassportTokenColumn();
    const companyId = req.user.companyId || 1;
    const targetId = req.params.userId === 'me' ? req.user.id : Number(req.params.userId);
    const isSelf = Number(req.user.id) === Number(targetId);
    if (!isSelf && req.user?.role !== 'admin' && req.user?.role !== 'safety') {
      return res.status(403).json({ error: 'Not authorized to update this worker profile photo.' });
    }
    const { profilePhoto = null } = req.body;
    await pool.query(
      'UPDATE users SET profile_photo = ? WHERE id = ? AND company_id = ?',
      [profilePhoto || null, targetId, companyId]
    );
    await logActivity(req, {
      action: profilePhoto ? 'PROFILE_PHOTO_UPDATED' : 'PROFILE_PHOTO_REMOVED',
      entityType: 'user',
      entityId: targetId
    });
    res.json({ success: true, profilePhoto: profilePhoto || null });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/certifications/profile/:userId/rotate-qr - Regenerate a worker's QR passport token
router.post('/profile/:userId/rotate-qr', authenticateToken, async (req, res) => {
  try {
    await ensurePassportTokenColumn();
    const targetId = req.params.userId === 'me' ? req.user.id : Number(req.params.userId);
    const isSelf = Number(req.user.id) === Number(targetId);
    if (!isSelf && req.user?.role !== 'admin' && req.user?.role !== 'safety') {
      return res.status(403).json({ error: 'Not authorized to rotate this QR passport.' });
    }
    const newToken = crypto.randomBytes(16).toString('hex');
    await pool.query('UPDATE users SET passport_token = ? WHERE id = ?', [newToken, targetId]);
    await logActivity(req, {
      action: 'WORKER_QR_ROTATED',
      entityType: 'user',
      entityId: targetId
    });
    res.json({ passportToken: newToken });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/certifications - List all worker certifications + 30/60/90-day expiry stats
router.get('/', authenticateToken, async (req, res) => {
  try {
    await ensureCertificationsTable();
    const companyId = req.user.companyId || 1;
    const { userId } = req.query;

    let query = `
      SELECT wc.*, u.first_name, u.last_name, u.email, u.role,
             CONCAT(ap.first_name, ' ', ap.last_name) AS approved_by_name
      FROM worker_certifications wc
      JOIN users u ON wc.user_id = u.id
      LEFT JOIN users ap ON wc.approved_by = ap.id
      WHERE wc.company_id = ?
    `;
    const params = [companyId];
    if (userId) {
      query += ' AND wc.user_id = ?';
      params.push(userId);
    }
    query += " ORDER BY (COALESCE(wc.approval_status, 'approved') = 'pending') DESC, wc.expiry_date IS NULL ASC, wc.expiry_date ASC, u.first_name ASC";

    const [rows] = await pool.query(query, params);
    const enriched = rows.map((r) => {
      const { status, daysUntilExpiry } = computeCertStatus(r.expiry_date);
      return {
        ...r,
        approval_status: r.approval_status || 'approved',
        status,
        days_until_expiry: daysUntilExpiry
      };
    });

    const stats = {
      total: enriched.length,
      pending: enriched.filter((c) => c.approval_status === 'pending').length,
      expired: enriched.filter((c) => c.approval_status === 'approved' && c.status === 'expired').length,
      expiring30: enriched.filter((c) => c.approval_status === 'approved' && c.status === 'expiring_30').length,
      expiring60: enriched.filter((c) => c.approval_status === 'approved' && c.status === 'expiring_60').length,
      expiring90: enriched.filter((c) => c.approval_status === 'approved' && c.status === 'expiring_90').length,
      valid: enriched.filter((c) => c.approval_status === 'approved' && c.status === 'valid').length
    };

    res.json({ certifications: enriched, stats });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/certifications - Add worker certification / ticket scan
// Employees can only submit for themselves (requires Admin approval). Admins can submit for anyone (auto-approved).
router.post('/', authenticateToken, async (req, res) => {
  try {
    await ensureCertificationsTable();
    const companyId = req.user.companyId || 1;
    const isAdmin = req.user?.role === 'admin';
    const { userId, certType, certNumber, issuer, issueDate, expiryDate, scanData, notes } = req.body;

    if (!isAdmin && userId && Number(userId) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'Employees can only submit certification tickets for themselves.' });
    }

    const targetUserId = isAdmin ? Number(userId || req.user.id) : Number(req.user.id);
    if (!certType || !certType.trim()) {
      return res.status(400).json({ error: 'Certification type is required' });
    }

    const approvalStatus = isAdmin ? 'approved' : 'pending';
    const approvedBy = isAdmin ? req.user.id : null;
    const approvedAt = isAdmin ? new Date() : null;

    const [result] = await pool.query(
      `INSERT INTO worker_certifications
        (company_id, user_id, cert_type, cert_number, issuer, issue_date, expiry_date, scan_data, notes, approval_status, approved_by, approved_at, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        companyId,
        targetUserId,
        certType.trim(),
        certNumber || null,
        issuer || null,
        issueDate || null,
        expiryDate || null,
        scanData || null,
        notes || null,
        approvalStatus,
        approvedBy,
        approvedAt,
        req.user.id
      ]
    );

    await logActivity(req, {
      action: isAdmin ? 'CERTIFICATION_ADDED' : 'CERTIFICATION_SUBMITTED_FOR_APPROVAL',
      entityType: 'worker_certification',
      entityId: result.insertId,
      details: { userId: targetUserId, certType: certType.trim(), expiryDate, approvalStatus }
    });

    res.status(201).json({ id: result.insertId, approvalStatus, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/certifications/:id/review - Admin approves or rejects a submitted ticket
router.patch('/:id/review', authenticateToken, async (req, res) => {
  try {
    await ensureCertificationsTable();
    if (req.user?.role !== 'admin') {
      return res.status(403).json({ error: 'Only administrators can approve or reject certification tickets.' });
    }
    const companyId = req.user.companyId || 1;
    const { decision, rejectionReason = null } = req.body;
    if (!['approved', 'rejected'].includes(decision)) {
      return res.status(400).json({ error: 'Decision must be "approved" or "rejected".' });
    }

    const [result] = await pool.query(
      `UPDATE worker_certifications
       SET approval_status = ?, approved_by = ?, approved_at = NOW(), rejection_reason = ?
       WHERE id = ? AND company_id = ?`,
      [decision, req.user.id, decision === 'rejected' ? (rejectionReason || null) : null, req.params.id, companyId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Certification not found' });
    }

    await logActivity(req, {
      action: decision === 'approved' ? 'CERTIFICATION_APPROVED' : 'CERTIFICATION_REJECTED',
      entityType: 'worker_certification',
      entityId: req.params.id,
      details: { decision, rejectionReason }
    });

    res.json({ success: true, approvalStatus: decision });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/certifications/:id - Update certification
router.patch('/:id', authenticateToken, async (req, res) => {
  try {
    await ensureCertificationsTable();
    const companyId = req.user.companyId || 1;
    const { certType, certNumber, issuer, issueDate, expiryDate, scanData, notes } = req.body;
    const updates = [];
    const params = [];

    if (certType !== undefined && certType.trim()) { updates.push('cert_type = ?'); params.push(certType.trim()); }
    if (certNumber !== undefined) { updates.push('cert_number = ?'); params.push(certNumber || null); }
    if (issuer !== undefined) { updates.push('issuer = ?'); params.push(issuer || null); }
    if (issueDate !== undefined) { updates.push('issue_date = ?'); params.push(issueDate || null); }
    if (expiryDate !== undefined) { updates.push('expiry_date = ?'); params.push(expiryDate || null); }
    if (scanData !== undefined) { updates.push('scan_data = ?'); params.push(scanData || null); }
    if (notes !== undefined) { updates.push('notes = ?'); params.push(notes || null); }

    if (updates.length === 0) return res.status(400).json({ error: 'No updates provided' });

    params.push(req.params.id, companyId);
    await pool.query(`UPDATE worker_certifications SET ${updates.join(', ')} WHERE id = ? AND company_id = ?`, params);

    await logActivity(req, {
      action: 'CERTIFICATION_UPDATED',
      entityType: 'worker_certification',
      entityId: req.params.id
    });

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/certifications/:id
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    await ensureCertificationsTable();
    const companyId = req.user.companyId || 1;
    const [result] = await pool.query(
      'DELETE FROM worker_certifications WHERE id = ? AND company_id = ?',
      [req.params.id, companyId]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Certification not found' });
    await logActivity(req, {
      action: 'CERTIFICATION_DELETED',
      entityType: 'worker_certification',
      entityId: req.params.id
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
