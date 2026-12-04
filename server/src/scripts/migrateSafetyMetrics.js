import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../../.env') });

async function migrateSafetyMetrics() {
  console.log('--- Creating safety_exposure_logs and safety_incidents tables ---');

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'sargbizsync.com',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'sargbizs_asargeant99',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'sargbizs_safetydocs'
  });

  try {
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`safety_exposure_logs\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`company_id\` INT NOT NULL,
        \`job_id\` INT NULL,
        \`division_id\` INT NULL,
        \`period_date\` DATE NOT NULL,
        \`hours_worked\` DECIMAL(10,2) NOT NULL DEFAULT 0,
        \`km_driven\` DECIMAL(10,2) NOT NULL DEFAULT 0,
        \`notes\` TEXT NULL,
        \`recorded_by\` INT NULL,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_exp_company (\`company_id\`),
        INDEX idx_exp_date (\`period_date\`),
        INDEX idx_exp_job (\`job_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log('✓ safety_exposure_logs table verified/created.');

    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`safety_incidents\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`company_id\` INT NOT NULL,
        \`job_id\` INT NULL,
        \`division_id\` INT NULL,
        \`incident_date\` DATE NOT NULL,
        \`category\` ENUM('fatality','lost_time','restricted_work','medical_aid','first_aid','near_miss','mvi') NOT NULL,
        \`lost_days\` INT NOT NULL DEFAULT 0,
        \`restricted_days\` INT NOT NULL DEFAULT 0,
        \`wcb_reportable\` TINYINT(1) NOT NULL DEFAULT 0,
        \`description\` TEXT NOT NULL,
        \`corrective_action\` TEXT NULL,
        \`status\` ENUM('open','closed') NOT NULL DEFAULT 'open',
        \`reported_by\` INT NULL,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_inc_company (\`company_id\`),
        INDEX idx_inc_date (\`incident_date\`),
        INDEX idx_inc_cat (\`category\`),
        INDEX idx_inc_job (\`job_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log('✓ safety_incidents table verified/created.');

    console.log('✅ Safety metrics migration complete!');
  } catch (err) {
    console.error('Migration error:', err);
    process.exitCode = 1;
  } finally {
    await connection.end();
  }
}

migrateSafetyMetrics();
