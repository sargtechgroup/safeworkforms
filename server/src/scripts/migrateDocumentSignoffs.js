import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../../.env') });

async function migrateDocumentSignoffs() {
  console.log('--- Creating document_signoffs table & default resource folders ---');

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'sargbizsync.com',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'sargbizs_asargeant99',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'sargbizs_safetydocs'
  });

  try {
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`document_signoffs\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`company_id\` INT NOT NULL,
        \`document_id\` INT NOT NULL,
        \`user_id\` INT NOT NULL,
        \`job_id\` INT NULL,
        \`signer_name\` VARCHAR(255) NOT NULL,
        \`signature_data\` LONGTEXT NOT NULL,
        \`notes\` TEXT NULL,
        \`photos_json\` LONGTEXT NULL,
        \`signed_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_ds_company (\`company_id\`),
        INDEX idx_ds_doc (\`document_id\`),
        INDEX idx_ds_user (\`user_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log('✓ document_signoffs table verified/created.');

    const [notesCols] = await connection.query(`SHOW COLUMNS FROM \`document_signoffs\` LIKE 'notes'`);
    if (notesCols.length === 0) {
      await connection.query(`ALTER TABLE \`document_signoffs\` ADD COLUMN \`notes\` TEXT NULL AFTER \`signature_data\``);
    }
    const [photoCols] = await connection.query(`SHOW COLUMNS FROM \`document_signoffs\` LIKE 'photos_json'`);
    if (photoCols.length === 0) {
      await connection.query(`ALTER TABLE \`document_signoffs\` ADD COLUMN \`photos_json\` LONGTEXT NULL AFTER \`notes\``);
    }
    const [pdfCols] = await connection.query(`SHOW COLUMNS FROM \`document_signoffs\` LIKE 'pdf_path'`);
    if (pdfCols.length === 0) {
      await connection.query(`ALTER TABLE \`document_signoffs\` ADD COLUMN \`pdf_path\` VARCHAR(500) NULL AFTER \`photos_json\``);
    }

    console.log('✅ Document sign-offs migration complete!');
  } catch (err) {
    console.error('Migration error:', err);
    process.exitCode = 1;
  } finally {
    await connection.end();
  }
}

migrateDocumentSignoffs();
