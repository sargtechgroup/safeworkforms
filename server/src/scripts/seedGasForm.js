import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../../.env') });

async function seedGasMonitorForm() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'sargbizsync.com',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'sargbizs_asargeant99',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'sargbizs_safetydocs'
  });

  try {
    const fields = [
      { id: 'f_date', type: 'date', label: 'Date', required: true },
      { id: 'f_job_num', type: 'select', label: 'MAXX Job Number', options: ['JOB-1042', 'JOB-1045', 'JOB-1050'], required: true },
      { id: 'f_foreman', type: 'worker', label: 'Foreman Name', required: true },
      { id: 'f_client', type: 'select', label: 'Client', options: ['Pipeline Rigging & Tracking', 'Maxxna Energy Services', 'Sector 4 Utilities'], required: true },
      { id: 'f_client_job', type: 'text', label: 'Client Job Number', required: false },
      { id: 'f_time', type: 'time', label: 'Time', required: true },
      { id: 'f_monitor_id', type: 'select', label: 'Monitor ID', options: ['G-450 #101', 'G-450 #102', 'MicroClip XL #204', 'Ventis Pro5 #308'], required: true },
      { id: 'f_o2', type: '3way', label: 'O2 Sensor (Oxygen)', required: true },
      { id: 'f_co', type: '3way', label: 'CO Sensor (Carbon Monoxide)', required: true },
      { id: 'f_lel', type: '3way', label: 'LEL Sensor (Combustible Gas)', required: true },
      { id: 'f_h2s', type: '3way', label: 'H2S Sensor (Hydrogen Sulfide)', required: true },
      { id: 'f_audible', type: '3way', label: 'Audible Alarm', required: true },
      { id: 'f_visual', type: '3way', label: 'Visual Alarm', required: true },
      { id: 'f_tester', type: 'worker', label: "Tester's Name", required: true },
      { id: 'f_comments', type: 'text', label: 'Comments / Notes', required: false }
    ];

    await connection.query(`
      INSERT INTO custom_forms (company_id, title, description, fields_json, requires_signature, is_active)
      VALUES (
        1,
        'PPE Daily Gas Monitor Bump Test Log Sheet V2',
        'Daily inspection verification for calibration, sensors, bump test, and alarms.',
        ?,
        1,
        1
      )
    `, [JSON.stringify(fields)]);

    console.log('✓ Successfully added "PPE Daily Gas Monitor Bump Test Log Sheet V2" to database.');
  } catch (err) {
    console.error('Error inserting form:', err);
  } finally {
    await connection.end();
  }
}

seedGasMonitorForm();
