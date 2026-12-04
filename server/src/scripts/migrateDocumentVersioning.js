import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../../.env') });

async function migrateDocumentVersioning() {
  console.log('--- Adding document versioning & archiving columns ---');

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'sargbizsync.com',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'sargbizs_asargeant99',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'sargbizs_safetydocs'
  });

  try {
    const columnsToAdd = [
      { name: 'is_archived', def: 'TINYINT(1) NOT NULL DEFAULT 0' },
      { name: 'archived_at', def: 'TIMESTAMP NULL' },
      { name: 'previous_version_id', def: 'INT NULL' },
      { name: 'version', def: 'INT NOT NULL DEFAULT 1' }
    ];

    for (const col of columnsToAdd) {
      const [existing] = await connection.query(
        `SHOW COLUMNS FROM \`documents\` LIKE ?`,
        [col.name]
      );
      if (existing.length === 0) {
        await connection.query(
          `ALTER TABLE \`documents\` ADD COLUMN \`${col.name}\` ${col.def}`
        );
        console.log(`✓ Added ${col.name} column to documents.`);
      }
    }

    console.log('✅ Document versioning & archiving migration complete!');
  } catch (err) {
    console.error('Migration error:', err);
    process.exitCode = 1;
  } finally {
    await connection.end();
  }
}

migrateDocumentVersioning();
