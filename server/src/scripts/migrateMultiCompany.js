import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../../.env') });

async function migrateMultiCompany() {
  console.log('--- Applying Multi-Company Architecture Migration ---');

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'sargbizsync.com',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'sargbizs_asargeant99',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'sargbizs_safetydocs',
    multipleStatements: true
  });

  try {
    // 1. Create Companies table
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`companies\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`name\` VARCHAR(255) NOT NULL,
        \`slug\` VARCHAR(100) NULL,
        \`email\` VARCHAR(255) NULL,
        \`phone\` VARCHAR(50) NULL,
        \`address\` VARCHAR(255) NULL,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    console.log('✓ Verified companies table.');

    // 2. Ensure default company exists
    const [companies] = await connection.query('SELECT id FROM companies LIMIT 1');
    let defaultCompanyId = 1;
    if (companies.length === 0) {
      const [res] = await connection.query(`
        INSERT INTO companies (name, email, phone, address)
        VALUES ('Maxxna Energy Services', 'safety@maxxna.com', '555-0100', '100 Energy Way')
      `);
      defaultCompanyId = res.insertId;
      console.log(`✓ Created default company with ID ${defaultCompanyId}`);
    } else {
      defaultCompanyId = companies[0].id;
    }

    // 3. Add company_id to existing tables if not present
    const tablesToScope = [
      'users',
      'divisions',
      'jobs',
      'folders',
      'documents',
      'custom_forms',
      'form_submissions',
      'safety_audits'
    ];

    for (const table of tablesToScope) {
      try {
        await connection.query(`
          ALTER TABLE \`${table}\`
          ADD COLUMN IF NOT EXISTS \`company_id\` INT NOT NULL DEFAULT ${defaultCompanyId};
        `);
        console.log(`✓ Scoped table ${table} to company_id.`);
      } catch (colErr) {
        console.warn(`Notice on table ${table}:`, colErr.message);
      }
    }

    console.log('\n✅ Multi-Company isolation database migration completed successfully!');
  } catch (err) {
    console.error('Migration error:', err);
  } finally {
    await connection.end();
  }
}

migrateMultiCompany();
