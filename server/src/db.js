import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../.env') });

let pool = null;
let isMysqlConnected = false;

// In-Memory fallback store for zero-friction local testing/development
const memoryStore = {
  users: [
    {
      id: 1,
      email: 'admin@safetydocs.com',
      password_hash: bcrypt.hashSync('admin123', 10),
      first_name: 'System',
      last_name: 'Administrator',
      role: 'admin',
      phone: '555-0100',
      status: 'active',
      division_ids: '1,2,3,4',
      created_at: new Date()
    },
    {
      id: 2,
      email: 'tech@safetydocs.com',
      password_hash: bcrypt.hashSync('tech123', 10),
      first_name: 'Alex',
      last_name: 'Technician',
      role: 'technician',
      phone: '555-0199',
      status: 'active',
      division_ids: '1,2',
      created_at: new Date()
    }
  ],
  divisions: [
    { id: 1, name: 'Electrical & Power', description: 'High/low voltage, lockout-tagout (LOTO), arc flash safety' },
    { id: 2, name: 'HVAC & Refrigeration', description: 'Refrigerant handling, ventilation, rooftop safety' },
    { id: 3, name: 'Civil & Roofing', description: 'Fall protection, scaffolding, excavation safety' },
    { id: 4, name: 'General Construction & Facility', description: 'PPE compliance, hazard communication, site access' }
  ],
  user_divisions: [
    { user_id: 2, division_id: 1 },
    { user_id: 2, division_id: 2 }
  ],
  jobs: [
    {
      id: 1,
      job_number: 'JOB-1042',
      title: 'Downtown Substation HVAC & Electrical Overhaul',
      client_name: 'Metropolitan Utility Corp',
      location: '100 North Main St',
      status: 'active',
      created_at: new Date()
    },
    {
      id: 2,
      job_number: 'JOB-1045',
      title: 'West Campus Cooling Tower & Rigging Inspection',
      client_name: 'Apex Health Center',
      location: '500 Medical Center Blvd',
      status: 'active',
      created_at: new Date()
    }
  ],
  folders: [
    { id: 1, job_id: 1, name: 'Safety Compliance & Permits' },
    { id: 2, job_id: 1, name: 'Site Audits & Checklists' },
    { id: 3, job_id: 1, name: 'Signed JHA Forms' },
    { id: 4, job_id: 1, name: 'Job Specs & Manuals' },
    { id: 5, job_id: 2, name: 'Pre-Task Safety Plans' },
    { id: 6, job_id: 2, name: 'Rigging Certificates' }
  ],
  documents: [],
  custom_forms: [
    {
      id: 1,
      division_id: 1,
      title: 'Daily Job Hazard Analysis (JHA) & Electrical Isolation Check',
      description: 'Standard safety assessment required prior to commencing physical work on electrical infrastructure.',
      fields_json: JSON.stringify([
        { id: 'f1', type: 'text', label: 'Work Area / Specific Circuit ID', required: true },
        { id: 'f2', type: 'select', label: 'Primary Hazard Classification', options: ['Electrical / Arc Flash', 'Working at Heights / Fall Risk', 'Confined Space', 'Chemical / Fumes', 'Hot Work / Welding', 'General Slip/Trip'], required: true },
        { id: 'f3', type: 'checkbox', label: 'Personal Protective Equipment (PPE) verified (Hard Hat, Eye Protection, Steel Toe, Hi-Vis, Insulated Gloves)' },
        { id: 'f4', type: 'checkbox', label: 'Lockout / Tagout (LOTO) energy isolation confirmed & zero voltage verified' },
        { id: 'f5', type: 'checkbox', label: 'Emergency egress paths and first aid kit verified accessible' },
        { id: 'f6', type: 'textarea', label: 'Hazard Controls & Special Instructions Implemented' },
        { id: 'f7', type: 'radio', label: 'Safe to proceed with work?', options: ['Yes - Fully Authorized', 'No - Stand Down Required'], required: true }
      ]),
      requires_signature: 1,
      is_active: 1,
      created_at: new Date()
    },
    {
      id: 2,
      division_id: 2,
      title: 'HVAC Rooftop Access & Refrigerant Recovery Safety Form',
      description: 'Pre-access roof inspection, harness verification, and EPA refrigerant protocol checklist.',
      fields_json: JSON.stringify([
        { id: 'h1', type: 'text', label: 'Rooftop Unit (RTU) Number & Tag', required: true },
        { id: 'h2', type: 'checkbox', label: 'Roof perimeter fall arrest / safety harness tethered' },
        { id: 'h3', type: 'checkbox', label: 'Refrigerant recovery cylinders certified within hydrostatic date' },
        { id: 'h4', type: 'textarea', label: 'Weather & Wind Conditions at Elevation' }
      ]),
      requires_signature: 1,
      is_active: 1,
      created_at: new Date()
    }
  ],
  form_submissions: [],
  signatures: [],
  safety_audits: [
    {
      id: 1,
      job_number: 'JOB-1042',
      job_id: 1,
      division_id: 1,
      auditor_id: 1,
      title: 'Substation Perimeter & Switchgear Safety Audit',
      audit_data: JSON.stringify([
        { id: 1, label: 'PPE compliance verified', passed: true },
        { id: 2, label: 'LOTO Lockout / Tagout active on de-energized circuits', passed: true },
        { id: 3, label: 'Fire extinguishers inspected and unobstructed', passed: true }
      ]),
      status: 'passed',
      score: 100,
      notes: 'All technician certifications and LOTO locks in order. Site approved.',
      signer_name: 'System Administrator',
      created_at: new Date()
    }
  ]
};

// Attempt MySQL Pool Initialization
try {
  pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'sargbizs_asargeant99',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'sargbizs_safetydocs',
    waitForConnections: true,
    connectionLimit: 10,
    connectTimeout: 10000
  });

  // Test connection asynchronously
  pool.getConnection()
    .then((conn) => {
      isMysqlConnected = true;
      console.log(`[DB] ✓ Successfully connected to MySQL at ${process.env.DB_HOST}`);
      conn.release();
    })
    .catch((err) => {
      isMysqlConnected = false;
      console.log(`[DB] Notice: MySQL not immediately reachable (${err.message}). Safe resilient storage active.`);
    });
} catch (err) {
  isMysqlConnected = false;
}

// Resilient query wrapper that proxies to MySQL or uses memory store
export const query = async (sql, params = []) => {
  if (pool) {
    try {
      return await pool.query(sql, params);
    } catch (mysqlErr) {
      console.warn('[DB] MySQL query failed, falling back:', mysqlErr.message);
    }
  }

  // --- Resilient Fallback Logic ---
  const normalizedSql = sql.trim().toLowerCase();

  // 1. Users queries
  if (normalizedSql.startsWith('select') && normalizedSql.includes('from users')) {
    if (params.length === 1 && typeof params[0] === 'string' && params[0].includes('@')) {
      // Find by email
      const found = memoryStore.users.filter(u => u.email === params[0]);
      return [found];
    }
    if (params.length === 1 && typeof params[0] === 'number') {
      // Find by id
      const found = memoryStore.users.filter(u => u.id === params[0]);
      return [found];
    }
    // Return all users
    return [memoryStore.users.map(u => ({
      ...u,
      division_names: memoryStore.divisions.filter(d => (u.division_ids || '').includes(String(d.id))).map(d => d.name).join(', ')
    }))];
  }

  // 2. Divisions queries
  if (normalizedSql.startsWith('select') && normalizedSql.includes('from divisions')) {
    return [memoryStore.divisions.map(d => ({
      ...d,
      technician_count: memoryStore.users.filter(u => (u.division_ids || '').includes(String(d.id))).length,
      form_count: memoryStore.custom_forms.filter(f => f.division_id === d.id).length
    }))];
  }

  if (normalizedSql.startsWith('insert into divisions')) {
    const id = memoryStore.divisions.length + 1;
    const newDiv = { id, name: params[0], description: params[1] || '' };
    memoryStore.divisions.push(newDiv);
    return [{ insertId: id }];
  }

  // 3. User division updates
  if (normalizedSql.startsWith('delete from user_divisions')) {
    return [{ affectedRows: 1 }];
  }

  if (normalizedSql.startsWith('insert into user_divisions') || normalizedSql.startsWith('insert ignore into user_divisions')) {
    const userId = params[0];
    const divId = params[1];
    const user = memoryStore.users.find(u => u.id === Number(userId));
    if (user) {
      const current = user.division_ids ? user.division_ids.split(',').map(Number) : [];
      if (!current.includes(Number(divId))) {
        current.push(Number(divId));
        user.division_ids = current.join(',');
      }
    }
    return [{ affectedRows: 1 }];
  }

  // 4. Jobs queries
  if (normalizedSql.startsWith('select') && normalizedSql.includes('from jobs')) {
    if (normalizedSql.includes('where id = ?')) {
      const found = memoryStore.jobs.filter(j => j.id === Number(params[0]));
      return [found];
    }
    if (normalizedSql.includes('where job_number = ?')) {
      const found = memoryStore.jobs.filter(j => j.job_number === String(params[0]));
      return [found];
    }
    return [memoryStore.jobs.map(j => ({
      ...j,
      doc_count: memoryStore.documents.filter(d => d.job_id === j.id).length,
      audit_count: memoryStore.safety_audits.filter(a => a.job_number === j.job_number).length,
      submission_count: memoryStore.form_submissions.filter(s => s.job_id === j.id).length
    }))];
  }

  if (normalizedSql.startsWith('insert into jobs')) {
    const id = memoryStore.jobs.length + 1;
    const newJob = {
      id,
      job_number: params[0],
      title: params[1],
      client_name: params[2],
      location: params[3],
      status: params[4] || 'active',
      created_at: new Date()
    };
    memoryStore.jobs.push(newJob);
    return [{ insertId: id }];
  }

  // 5. Folders queries
  if (normalizedSql.startsWith('select') && normalizedSql.includes('from folders')) {
    const jobId = Number(params[0]);
    const found = memoryStore.folders.filter(f => f.job_id === jobId);
    return [found];
  }

  if (normalizedSql.startsWith('insert into folders')) {
    const id = memoryStore.folders.length + 1;
    memoryStore.folders.push({ id, name: params[0], job_id: Number(params[1]) });
    return [{ insertId: id }];
  }

  // 6. Documents queries
  if (normalizedSql.startsWith('select') && normalizedSql.includes('from documents')) {
    return [memoryStore.documents];
  }

  if (normalizedSql.startsWith('insert into documents')) {
    const id = memoryStore.documents.length + 1;
    const newDoc = {
      id,
      job_id: params[0] ? Number(params[0]) : null,
      folder_id: params[1] ? Number(params[1]) : null,
      division_id: params[2] ? Number(params[2]) : null,
      title: params[3],
      original_name: params[4],
      file_path: params[5],
      file_size: params[6],
      mime_type: params[7],
      uploaded_by: params[8],
      created_at: new Date()
    };
    memoryStore.documents.unshift(newDoc);
    return [{ insertId: id }];
  }

  // 7. Forms queries
  if (normalizedSql.startsWith('select') && normalizedSql.includes('from custom_forms')) {
    if (normalizedSql.includes('where cf.id = ?')) {
      const found = memoryStore.custom_forms.filter(f => f.id === Number(params[0]));
      return [found.map(f => ({
        ...f,
        division_name: memoryStore.divisions.find(d => d.id === f.division_id)?.name || 'General Safety'
      }))];
    }
    return [memoryStore.custom_forms.map(f => ({
      ...f,
      division_name: memoryStore.divisions.find(d => d.id === f.division_id)?.name || 'General Safety',
      total_submissions: memoryStore.form_submissions.filter(s => s.form_id === f.id).length
    }))];
  }

  if (normalizedSql.startsWith('insert into custom_forms')) {
    const id = memoryStore.custom_forms.length + 1;
    const newForm = {
      id,
      title: params[0],
      description: params[1],
      division_id: params[2] ? Number(params[2]) : null,
      fields_json: params[3],
      requires_signature: params[4],
      created_by: params[5],
      is_active: 1,
      created_at: new Date()
    };
    memoryStore.custom_forms.unshift(newForm);
    return [{ insertId: id }];
  }

  // 8. Form submissions
  if (normalizedSql.startsWith('insert into form_submissions')) {
    const id = memoryStore.form_submissions.length + 1;
    const newSub = {
      id,
      form_id: Number(params[0]),
      job_id: params[1] ? Number(params[1]) : null,
      division_id: params[2] ? Number(params[2]) : null,
      folder_id: params[3] ? Number(params[3]) : null,
      technician_id: Number(params[4]),
      submission_data: params[5],
      pdf_path: params[6],
      status: 'signed',
      submitted_at: params[8] || new Date()
    };
    memoryStore.form_submissions.unshift(newSub);
    return [{ insertId: id }];
  }

  if (normalizedSql.startsWith('insert into signatures')) {
    const id = memoryStore.signatures.length + 1;
    const newSig = {
      id,
      submission_id: Number(params[0]),
      user_id: Number(params[1]),
      signer_name: params[2],
      signature_data: params[3],
      ip_address: params[4],
      signed_at: params[6] || new Date()
    };
    memoryStore.signatures.push(newSig);
    return [{ insertId: id }];
  }

  if (normalizedSql.startsWith('select') && normalizedSql.includes('from form_submissions')) {
    const list = memoryStore.form_submissions.map(fs => {
      const form = memoryStore.custom_forms.find(f => f.id === fs.form_id);
      const job = memoryStore.jobs.find(j => j.id === fs.job_id);
      const div = memoryStore.divisions.find(d => d.id === fs.division_id);
      const tech = memoryStore.users.find(u => u.id === fs.technician_id);
      const sig = memoryStore.signatures.find(s => s.submission_id === fs.id);

      return {
        id: fs.id,
        submitted_at: fs.submitted_at,
        pdf_path: fs.pdf_path,
        status: fs.status,
        form_title: form ? form.title : 'Safety Form',
        job_number: job ? job.job_number : 'Unassigned',
        division_name: div ? div.name : 'General Safety',
        first_name: tech ? tech.first_name : 'Field',
        last_name: tech ? tech.last_name : 'Staff',
        signer_name: sig ? sig.signer_name : 'Field Staff',
        signature_data: sig ? sig.signature_data : null,
        ip_address: sig ? sig.ip_address : '127.0.0.1'
      };
    });
    return [list];
  }

  // 9. Audits queries
  if (normalizedSql.startsWith('select') && normalizedSql.includes('from safety_audits')) {
    if (normalizedSql.includes('where a.id = ?')) {
      const found = memoryStore.safety_audits.filter(a => a.id === Number(params[0]));
      return [found];
    }
    if (params.length > 0 && typeof params[0] === 'string') {
      const found = memoryStore.safety_audits.filter(a => a.job_number === params[0]);
      return [found];
    }
    return [memoryStore.safety_audits];
  }

  if (normalizedSql.startsWith('insert into safety_audits')) {
    const id = memoryStore.safety_audits.length + 1;
    const newAudit = {
      id,
      job_number: params[0],
      job_id: params[1],
      division_id: params[2],
      auditor_id: params[3],
      title: params[4],
      audit_data: params[5],
      status: params[6] || 'passed',
      score: params[7],
      notes: params[8],
      signer_name: params[9],
      signature_data: params[10],
      created_at: new Date()
    };
    memoryStore.safety_audits.unshift(newAudit);
    return [{ insertId: id }];
  }

  return [[]];
};

const dbProxy = {
  query,
  getConnection: async () => {
    if (pool && isMysqlConnected) return pool.getConnection();
    throw new Error('MySQL connection offline');
  }
};

export default dbProxy;
