import mysql from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../../.env') });

async function initDatabase() {
  console.log('--- Initializing SafetyDocs Database ---');
  console.log(`Connecting to ${process.env.DB_USER}@${process.env.DB_HOST}:${process.env.DB_PORT}/${process.env.DB_NAME}...`);

  let connection;
  try {
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '3306', 10),
      user: process.env.DB_USER || 'sargbizs_asargeant99',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'sargbizs_safetydocs',
      multipleStatements: true
    });

    console.log('✓ Successfully connected to MySQL database.');

    // Read and run schema.sql
    const schemaPath = path.join(__dirname, '../../schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');

    console.log('Creating database tables...');
    await connection.query(schemaSql);
    console.log('✓ All database tables verified / created.');

    // Seed default Admin if not exists
    const [existingAdmins] = await connection.query(
      'SELECT id FROM users WHERE email = ?',
      ['admin@safetydocs.com']
    );

    if (existingAdmins.length === 0) {
      const passwordHash = await bcrypt.hash('admin123', 10);
      await connection.query(
        `INSERT INTO users (email, password_hash, first_name, last_name, role, phone, status)
         VALUES (?, ?, ?, ?, 'admin', '555-0100', 'active')`,
        ['admin@safetydocs.com', passwordHash, 'System', 'Administrator']
      );
      console.log('✓ Created default admin: admin@safetydocs.com / admin123');
    }

    // Seed default technician if not exists
    const [existingTechs] = await connection.query(
      'SELECT id FROM users WHERE email = ?',
      ['tech@safetydocs.com']
    );

    let techId;
    if (existingTechs.length === 0) {
      const techHash = await bcrypt.hash('tech123', 10);
      const [res] = await connection.query(
        `INSERT INTO users (email, password_hash, first_name, last_name, role, phone, status)
         VALUES (?, ?, ?, ?, 'technician', '555-0199', 'active')`,
        ['tech@safetydocs.com', techHash, 'Alex', 'Technician']
      );
      techId = res.insertId;
      console.log('✓ Created default technician: tech@safetydocs.com / tech123');
    } else {
      techId = existingTechs[0].id;
    }

    // Seed Divisions
    const defaultDivisions = [
      { name: 'Electrical & Power', description: 'High/low voltage, lockout-tagout (LOTO), arc flash safety' },
      { name: 'HVAC & Refrigeration', description: 'Refrigerant handling, ventilation, rooftop safety' },
      { name: 'Civil & Roofing', description: 'Fall protection, scaffolding, excavation safety' },
      { name: 'General Construction & Facility', description: 'PPE compliance, hazard communication, site access' }
    ];

    for (const div of defaultDivisions) {
      await connection.query(
        `INSERT IGNORE INTO divisions (name, description) VALUES (?, ?)`,
        [div.name, div.description]
      );
    }
    console.log('✓ Seeded safety divisions.');

    // Assign technician to first 2 divisions
    const [divRows] = await connection.query('SELECT id FROM divisions LIMIT 2');
    for (const d of divRows) {
      await connection.query(
        'INSERT IGNORE INTO user_divisions (user_id, division_id) VALUES (?, ?)',
        [techId, d.id]
      );
    }
    console.log('✓ Assigned technician to initial divisions.');

    // Seed default Job
    const [existingJobs] = await connection.query('SELECT id FROM jobs WHERE job_number = ?', ['JOB-1042']);
    let jobId;
    if (existingJobs.length === 0) {
      const [jobRes] = await connection.query(
        `INSERT INTO jobs (job_number, title, client_name, location, status)
         VALUES (?, ?, ?, ?, 'active')`,
        ['JOB-1042', 'Downtown Substation HVAC & Electrical Overhaul', 'Metropolitan Utility Corp', '100 North Main St']
      );
      jobId = jobRes.insertId;
      console.log('✓ Created sample job: JOB-1042');
    } else {
      jobId = existingJobs[0].id;
    }

    // Seed sample folders for JOB-1042
    const sampleFolders = ['Safety Compliance & Permits', 'Site Audits & Checklists', 'Signed JHA Forms', 'Job Specs & Manuals'];
    for (const folderName of sampleFolders) {
      await connection.query(
        'INSERT IGNORE INTO folders (name, job_id) VALUES (?, ?)',
        [folderName, jobId]
      );
    }
    console.log('✓ Created initial job folder structure.');

    // Seed sample Custom Safety Form
    const [existingForms] = await connection.query('SELECT id FROM custom_forms WHERE title = ?', ['Job Hazard Analysis (JHA) & Daily Pre-Task Safety Check']);
    if (existingForms.length === 0) {
      const sampleFormFields = [
        { id: 'f1', type: 'text', label: 'Work Area / Equipment ID', required: true },
        { id: 'f2', type: 'select', label: 'Primary Hazard Classification', options: ['Electrical / Arc Flash', 'Working at Heights / Fall Risk', 'Confined Space', 'Chemical / Fumes', 'Hot Work / Welding', 'General Slip/Trip'], required: true },
        { id: 'f3', type: 'checkbox', label: 'Personal Protective Equipment (PPE) verified (Hard Hat, Eye Protection, Steel Toe, Hi-Vis, Gloves)' },
        { id: 'f4', type: 'checkbox', label: 'Lockout / Tagout (LOTO) verified and energy isolated (if applicable)' },
        { id: 'f5', type: 'checkbox', label: 'Emergency egress paths and first aid kit verified accessible' },
        { id: 'f6', type: 'textarea', label: 'Hazard Controls & Special Instructions Implemented' },
        { id: 'f7', type: 'radio', label: 'Safe to proceed with work?', options: ['Yes - Fully Authorized', 'No - Stand Down Required'], required: true }
      ];

      await connection.query(
        `INSERT INTO custom_forms (division_id, title, description, fields_json, requires_signature, is_active)
         VALUES (?, ?, ?, ?, 1, 1)`,
        [
          divRows[0] ? divRows[0].id : null,
          'Job Hazard Analysis (JHA) & Daily Pre-Task Safety Check',
          'Standard safety assessment required prior to commencing any physical work on site.',
          JSON.stringify(sampleFormFields)
        ]
      );
      console.log('✓ Created sample custom safety form with digital signature.');
    }

    console.log('\n✅ Database initialization complete!');
  } catch (err) {
    console.error('\n❌ Database initialization error:', err.message);
    if (err.code === 'ECONNREFUSED' || err.code === 'ETIMEDOUT' || err.code === 'ER_ACCESS_DENIED_ERROR') {
      console.log('\nTIP: Please verify the credentials in server/.env and ensure user sargbizs_asargeant99 has been granted access.');
    }
  } finally {
    if (connection) await connection.end();
  }
}

initDatabase();
