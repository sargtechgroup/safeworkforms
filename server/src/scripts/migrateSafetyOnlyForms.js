import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../../.env') });

async function migrateSafetyOnlyForms() {
  console.log('--- Adding safety_only flag to custom_forms ---');

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'sargbizsync.com',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'sargbizs_asargeant99',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'sargbizs_safetydocs'
  });

  try {
    const [cols] = await connection.query("SHOW COLUMNS FROM `custom_forms` LIKE 'safety_only'");
    if (cols.length === 0) {
      await connection.query('ALTER TABLE `custom_forms` ADD COLUMN `safety_only` TINYINT(1) NOT NULL DEFAULT 0');
      console.log('✓ Added safety_only column to custom_forms.');
    }

    const [res] = await connection.query(
      "UPDATE custom_forms SET safety_only = 1 WHERE LOWER(title) LIKE '%site visit%'"
    );
    console.log(`✓ Marked ${res.affectedRows} Safety Site Visit form(s) as Safety & Admin only.`);
    console.log('✅ Safety-only forms migration complete!');
  } catch (err) {
    console.error('Migration error:', err);
    process.exitCode = 1;
  } finally {
    await connection.end();
  }
}

migrateSafetyOnlyForms();
