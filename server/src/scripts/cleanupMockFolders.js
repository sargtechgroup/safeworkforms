import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../../.env') });

async function cleanupMockFolders() {
  console.log('--- Cleaning up mock / auto-seeded folders ---');

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'sargbizsync.com',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'sargbizs_asargeant99',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'sargbizs_safetydocs'
  });

  const mockNames = [
    'Safety Compliance & Permits',
    'Site Audits & Checklists',
    'Signed JHA Forms',
    'Job Specs & Manuals',
    'JSA (Job Safety Analysis)',
    'SWP (Safe Work Procedures)',
    'SDS (Safety Data Sheets)',
    'Safety Manuals & Policies'
  ];

  try {
    const placeholders = mockNames.map(() => '?').join(', ');
    const [result] = await connection.query(
      `DELETE f FROM folders f
       LEFT JOIN documents d ON d.folder_id = f.id
       WHERE d.id IS NULL AND f.name IN (${placeholders})`,
      mockNames
    );
    console.log(`✓ Removed ${result.affectedRows} empty mock folder(s).`);
  } catch (err) {
    console.error('Cleanup error:', err);
    process.exitCode = 1;
  } finally {
    await connection.end();
  }
}

cleanupMockFolders();
