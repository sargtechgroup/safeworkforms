import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../../.env') });

async function migrateJobDates() {
  console.log('--- Adding start_date and end_date columns to jobs ---');

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'sargbizsync.com',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'sargbizs_asargeant99',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'sargbizs_safetydocs'
  });

  try {
    for (const col of ['start_date', 'end_date']) {
      const [existing] = await connection.query('SHOW COLUMNS FROM `jobs` LIKE ?', [col]);
      if (existing.length === 0) {
        await connection.query(`ALTER TABLE \`jobs\` ADD COLUMN \`${col}\` DATE NULL`);
        console.log(`✓ Added ${col} column to jobs.`);
      }
    }

    console.log('✅ Job dates migration complete!');
  } catch (err) {
    console.error('Migration error:', err);
    process.exitCode = 1;
  } finally {
    await connection.end();
  }
}

migrateJobDates();
