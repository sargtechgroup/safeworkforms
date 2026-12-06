import crypto from 'crypto';
import pool from '../db.js';

let auditLogTablePromise = null;

export async function ensureActivityLogTable() {
  if (!auditLogTablePromise) {
    auditLogTablePromise = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS activity_logs (
          id BIGINT AUTO_INCREMENT PRIMARY KEY,
          company_id INT NOT NULL DEFAULT 1,
          user_id INT NULL,
          user_name VARCHAR(255) NULL,
          user_role VARCHAR(64) NULL,
          action VARCHAR(120) NOT NULL,
          entity_type VARCHAR(80) NOT NULL,
          entity_id VARCHAR(80) NULL,
          details_json TEXT NULL,
          ip_address VARCHAR(64) NULL,
          prev_hash VARCHAR(64) NULL,
          entry_hash VARCHAR(64) NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_al_company_created (company_id, created_at),
          INDEX idx_al_entity (entity_type, entity_id)
        )
      `);

      for (const col of ['prev_hash', 'entry_hash']) {
        const [cols] = await pool.query(
          `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'activity_logs' AND COLUMN_NAME = ?`,
          [col]
        );
        if (cols.length === 0) {
          await pool.query(`ALTER TABLE \`activity_logs\` ADD COLUMN \`${col}\` VARCHAR(64) NULL`);
        }
      }
    })().catch((err) => {
      auditLogTablePromise = null;
      console.error('Failed to ensure activity_logs table:', err.message);
    });
  }
  return auditLogTablePromise;
}

function computeEntryHash({ prevHash, companyId, userId, action, entityType, entityId, detailsJson, ip }) {
  const payload = [
    prevHash || 'GENESIS',
    String(companyId || 1),
    String(userId ?? ''),
    String(action || ''),
    String(entityType || ''),
    String(entityId ?? ''),
    String(detailsJson ?? ''),
    String(ip ?? '')
  ].join('|');
  return crypto.createHash('sha256').update(payload).digest('hex');
}

export async function logActivity(req, { action, entityType, entityId = null, details = null, userOverride = null }) {
  try {
    await ensureActivityLogTable();
    const actor = userOverride || req?.user || null;
    const companyId = actor?.companyId || 1;
    const userId = actor?.id || null;
    const userName = actor
      ? `${actor.firstName || ''} ${actor.lastName || ''}`.trim() || actor.email || 'User'
      : 'System';
    const userRole = actor?.role || null;
    const ip =
      req?.headers?.['x-forwarded-for']?.split(',')[0]?.trim() ||
      req?.socket?.remoteAddress ||
      null;
    const detailsJson = details ? JSON.stringify(details) : null;
    const entityIdStr = entityId != null ? String(entityId) : null;

    // Fetch previous entry hash for tamper-evident SHA-256 chain
    const [lastRows] = await pool.query(
      'SELECT entry_hash FROM activity_logs WHERE company_id = ? AND entry_hash IS NOT NULL ORDER BY id DESC LIMIT 1',
      [companyId]
    );
    const prevHash = lastRows[0]?.entry_hash || 'GENESIS';
    const entryHash = computeEntryHash({
      prevHash,
      companyId,
      userId,
      action,
      entityType,
      entityId: entityIdStr,
      detailsJson,
      ip
    });

    await pool.query(
      `INSERT INTO activity_logs (company_id, user_id, user_name, user_role, action, entity_type, entity_id, details_json, ip_address, prev_hash, entry_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        companyId,
        userId,
        userName,
        userRole,
        action,
        entityType,
        entityIdStr,
        detailsJson,
        ip,
        prevHash,
        entryHash
      ]
    );
  } catch (err) {
    console.error('Activity log write error:', err.message);
  }
}

/**
 * Cryptographically verifies the SHA-256 hash chain for SOC 2 CC7.2 / PI1.4 tamper-evidence
 */
export async function verifyActivityLogChain(companyId = 1) {
  await ensureActivityLogTable();
  const [rows] = await pool.query(
    'SELECT id, company_id, user_id, action, entity_type, entity_id, details_json, ip_address, prev_hash, entry_hash FROM activity_logs WHERE company_id = ? AND entry_hash IS NOT NULL ORDER BY id ASC',
    [companyId]
  );

  let expectedPrev = 'GENESIS';
  let brokenAtId = null;

  for (const row of rows) {
    const recomputed = computeEntryHash({
      prevHash: row.prev_hash,
      companyId: row.company_id,
      userId: row.user_id,
      action: row.action,
      entityType: row.entity_type,
      entityId: row.entity_id,
      detailsJson: row.details_json,
      ip: row.ip_address
    });
    if (row.prev_hash !== expectedPrev || recomputed !== row.entry_hash) {
      brokenAtId = row.id;
      break;
    }
    expectedPrev = row.entry_hash;
  }

  return {
    verified: brokenAtId === null,
    checkedEntries: rows.length,
    brokenAtId,
    verifiedAt: new Date().toISOString()
  };
}
