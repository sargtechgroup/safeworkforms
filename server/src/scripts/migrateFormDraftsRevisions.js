import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../../.env') });

async function migrateFormDraftsRevisions() {
  console.log('--- Adding in_progress status, revision, and parent_submission_id to form_submissions ---');

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'sargbizsync.com',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'sargbizs_asargeant99',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'sargbizs_safetydocs'
  });

  try {
    await connection.query(`
      ALTER TABLE \`form_submissions\`
      MODIFY COLUMN \`status\` ENUM('signed', 'pending', 'rejected', 'in_progress') DEFAULT 'signed'
    `);
    console.log('✓ Updated form_submissions.status enum to include in_progress.');

    const [revCols] = await connection.query("SHOW COLUMNS FROM `form_submissions` LIKE 'revision'");
    if (revCols.length === 0) {
      await connection.query('ALTER TABLE `form_submissions` ADD COLUMN `revision` INT NOT NULL DEFAULT 1');
      console.log('✓ Added revision column to form_submissions.');
    }

    const [parentCols] = await connection.query("SHOW COLUMNS FROM `form_submissions` LIKE 'parent_submission_id'");
    if (parentCols.length === 0) {
      await connection.query('ALTER TABLE `form_submissions` ADD COLUMN `parent_submission_id` INT NULL');
      console.log('✓ Added parent_submission_id column to form_submissions.');
    }

    console.log('✅ Form drafts & revisions migration complete!');
  } catch (err) {
    console.error('Migration error:', err);
    process.exitCode = 1;
  } finally {
    await connection.end();
  }
}

migrateFormDraftsRevisions();
