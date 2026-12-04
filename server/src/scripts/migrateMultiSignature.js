import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../../.env') });

async function migrateMultiSignature() {
  console.log('--- Applying Multi-Signature & Remote Signing Migration ---');

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'sargbizsync.com',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'sargbizs_asargeant99',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'sargbizs_safetydocs'
  });

  try {
    // 1. Add signer_type and subcontractor_company to signatures
    await connection.query(`
      ALTER TABLE \`signatures\`
      ADD COLUMN IF NOT EXISTS \`signer_type\` VARCHAR(50) DEFAULT 'worker',
      ADD COLUMN IF NOT EXISTS \`subcontractor_company\` VARCHAR(150) NULL,
      MODIFY COLUMN \`user_id\` INT NULL;
    `);
    console.log('✓ Updated signatures table for worker / subcontractor / client types.');

    // 2. Add remote_token and remote_signers to form_submissions
    await connection.query(`
      ALTER TABLE \`form_submissions\`
      ADD COLUMN IF NOT EXISTS \`remote_token\` VARCHAR(100) NULL,
      ADD COLUMN IF NOT EXISTS \`remote_signers_json\` LONGTEXT NULL;
    `);
    console.log('✓ Updated form_submissions table for remote signing tokens.');

    console.log('\n✅ Migration complete!');
  } catch (err) {
    console.error('Migration error:', err);
  } finally {
    await connection.end();
  }
}

migrateMultiSignature();
