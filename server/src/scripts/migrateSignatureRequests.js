import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../../.env') });

async function migrateSignatureRequests() {
  console.log('--- Creating signature_requests table ---');

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'sargbizsync.com',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'sargbizs_asargeant99',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'sargbizs_safetydocs'
  });

  try {
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`signature_requests\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`company_id\` INT NOT NULL,
        \`submission_id\` INT NOT NULL,
        \`requested_by_user_id\` INT NOT NULL,
        \`recipient_user_id\` INT NULL,
        \`recipient_name\` VARCHAR(255) NULL,
        \`recipient_email\` VARCHAR(255) NULL,
        \`recipient_type\` VARCHAR(50) DEFAULT 'worker',
        \`status\` VARCHAR(50) DEFAULT 'pending',
        \`remote_token\` VARCHAR(255) NOT NULL,
        \`due_at\` DATETIME NULL,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        \`signed_at\` TIMESTAMP NULL,
        INDEX idx_req_company (\`company_id\`),
        INDEX idx_req_recipient (\`recipient_user_id\`),
        INDEX idx_req_token (\`remote_token\`),
        INDEX idx_req_status (\`status\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // Ensure due_at column exists on existing installations
    const [cols] = await connection.query(
      `SHOW COLUMNS FROM \`signature_requests\` LIKE 'due_at'`
    );
    if (cols.length === 0) {
      await connection.query(
        `ALTER TABLE \`signature_requests\` ADD COLUMN \`due_at\` DATETIME NULL AFTER \`remote_token\``
      );
      console.log('✓ Added due_at column to signature_requests.');
    }

    console.log('✓ signature_requests table verified/created.');
    console.log('\n✅ Migration complete!');
  } catch (err) {
    console.error('Migration error:', err);
  } finally {
    await connection.end();
  }
}

migrateSignatureRequests();
