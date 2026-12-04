import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../../.env') });

async function migrateIntegrations() {
  console.log('--- Migrating Database for Aimsio & External DB Integrations ---');

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'sargbizsync.com',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'sargbizs_asargeant99',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'sargbizs_safetydocs'
  });

  try {
    // 1. Add api_key and webhook_secret to companies if not present
    await connection.query(`
      ALTER TABLE \`companies\`
      ADD COLUMN IF NOT EXISTS \`api_key\` VARCHAR(100) NULL,
      ADD COLUMN IF NOT EXISTS \`aimsio_webhook_enabled\` TINYINT(1) DEFAULT 1,
      ADD COLUMN IF NOT EXISTS \`external_db_config\` LONGTEXT NULL;
    `);
    console.log('✓ Added API key & integration config columns to companies table.');

    // 2. Generate API keys for any companies that lack one
    const [companies] = await connection.query('SELECT id, api_key FROM companies');
    for (const comp of companies) {
      if (!comp.api_key) {
        const generatedKey = 'ssd_live_' + crypto.randomBytes(24).toString('hex');
        await connection.query('UPDATE companies SET api_key = ? WHERE id = ?', [generatedKey, comp.id]);
        console.log(`✓ Generated API key for company ID ${comp.id}: ${generatedKey}`);
      }
    }

    // 3. Add external sync tracking columns to jobs table
    await connection.query(`
      ALTER TABLE \`jobs\`
      ADD COLUMN IF NOT EXISTS \`source_system\` VARCHAR(50) DEFAULT 'manual',
      ADD COLUMN IF NOT EXISTS \`external_id\` VARCHAR(100) NULL,
      ADD COLUMN IF NOT EXISTS \`last_synced_at\` TIMESTAMP NULL;
    `);
    console.log('✓ Added source_system & external_id to jobs table.');

    // 4. Create integration_logs table to track all webhook events and sync runs
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`integration_logs\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`company_id\` INT NOT NULL,
        \`source\` VARCHAR(50) NOT NULL DEFAULT 'aimsio',
        \`event_type\` VARCHAR(100) NOT NULL DEFAULT 'job.sync',
        \`status\` VARCHAR(50) NOT NULL DEFAULT 'success',
        \`job_number\` VARCHAR(100) NULL,
        \`details\` TEXT NULL,
        \`payload_summary\` TEXT NULL,
        \`ip_address\` VARCHAR(100) NULL,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_log_company (\`company_id\`),
        INDEX idx_log_source (\`source\`),
        INDEX idx_log_created (\`created_at\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    console.log('✓ Created integration_logs table.');

    console.log('\n✅ Aimsio / External Integration Migration complete!');
  } catch (err) {
    console.error('Migration error:', err);
  } finally {
    await connection.end();
  }
}

migrateIntegrations();
