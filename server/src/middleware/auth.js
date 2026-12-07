import jwt from 'jsonwebtoken';
import pool from '../db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'safetydocs_jwt_secret_change_in_production_key_2026';

// Lightweight 15-second cache for token_version checks (supports instant Force-Logout invalidation)
const tokenVersionCache = new Map();

export function invalidateUserTokenCache(userId) {
  tokenVersionCache.delete(Number(userId));
}

export const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch {
    return res.status(403).json({ error: 'Invalid or expired token' });
  }

  // Verify token_version if present on JWT to enforce Admin Force-Logout
  if (decoded?.id && decoded?.tv !== undefined) {
    try {
      const uid = Number(decoded.id);
      const cached = tokenVersionCache.get(uid);
      let currentTv;
      if (cached && cached.expiresAt > Date.now()) {
        currentTv = cached.tv;
      } else {
        const [rows] = await pool.query('SELECT token_version FROM users WHERE id = ? LIMIT 1', [uid]);
        currentTv = Number(rows[0]?.token_version || 1);
        tokenVersionCache.set(uid, { tv: currentTv, expiresAt: Date.now() + 15000 });
      }
      if (Number(decoded.tv) < currentTv) {
        return res.status(401).json({ error: 'Session has been revoked by an administrator. Please sign in again.' });
      }
    } catch {
      // Non-fatal if column not yet migrated on first request
    }
  }

  req.user = decoded;
  next();
};

export const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin privileges required' });
  }
  next();
};
