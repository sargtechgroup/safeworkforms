import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../../.env') });

async function updateGasMonitorForm() {
  console.log('--- Updating Form #1 to exact PPE Daily Gas Monitor Bump Test Log Sheet V2 ---');

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'sargbizsync.com',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'sargbizs_asargeant99',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'sargbizs_safetydocs'
  });

  try {
    const gasFields = [
      // Section 1: Job & Crew
      { id: 'f_date', type: 'date', label: 'Date', required: true, section: 'Job Information' },
      { id: 'f_job_num', type: 'select', label: 'MAXX Job Number', options: ['#JOB-1042', '#JOB-1045', '#JOB-1050', '#AIM-2026-9042'], required: true, section: 'Job Information' },
      { id: 'f_foreman', type: 'worker', label: 'Foreman Name', required: true, section: 'Job Information' },
      { id: 'f_client', type: 'select', label: 'Client', options: ['Pipeline Rigging and Tracking', 'MAXX North America Services', 'TC Energy', 'Enbridge Pipelines', 'Suncor Energy'], required: true, section: 'Job Information' },
      { id: 'f_client_job', type: 'text', label: 'Client Job Number', required: false, section: 'Job Information' },

      // Section 2: Gas Sensor Inspection & Alarms
      { id: 'f_time', type: 'time', label: 'Time', required: true, section: 'Gas Sensor Calibration & Bump Test' },
      { id: 'f_monitor_id', type: 'select', label: 'Monitor ID', options: ['G-450 #101', 'G-450 #102', 'MicroClip XL #204', 'Ventis Pro5 #308', 'MultiRAE Lite #402'], required: true, section: 'Gas Sensor Calibration & Bump Test' },
      { id: 'f_o2', type: '3way', label: 'O2 Sensor', required: true, section: 'Gas Sensor Calibration & Bump Test' },
      { id: 'f_co', type: '3way', label: 'CO Sensor', required: true, section: 'Gas Sensor Calibration & Bump Test' },
      { id: 'f_lel', type: '3way', label: 'LEL Sensor', required: true, section: 'Gas Sensor Calibration & Bump Test' },
      { id: 'f_h2s', type: '3way', label: 'H2S Sensor', required: true, section: 'Gas Sensor Calibration & Bump Test' },
      { id: 'f_audible', type: '3way', label: 'Audible Alarm', required: true, section: 'Gas Sensor Calibration & Bump Test' },
      { id: 'f_visual', type: '3way', label: 'Visual Alarm', required: true, section: 'Gas Sensor Calibration & Bump Test' },
      { id: 'f_tester', type: 'worker', label: "Tester's Name", required: true, section: 'Gas Sensor Calibration & Bump Test' },
      { id: 'f_comments', type: 'text', label: 'Comments / Notes', required: false, section: 'Gas Sensor Calibration & Bump Test' }
    ];

    const fieldsJson = JSON.stringify(gasFields);

    // Update Form #1
    await connection.query(`
      UPDATE custom_forms
      SET title = 'PPE Daily Gas Monitor Bump Test Log Sheet V2',
          description = 'Daily inspection verification for calibration, sensors, bump test, and alarms.',
          fields_json = ?,
          requires_signature = 1,
          is_active = 1
      WHERE id = 1
    `, [fieldsJson]);

    console.log('✓ Successfully updated Form #1 to "PPE Daily Gas Monitor Bump Test Log Sheet V2"');

    // Also update any other copies or Form #2 to match
    await connection.query(`
      UPDATE custom_forms
      SET title = 'PPE Daily Gas Monitor Bump Test Log Sheet V2',
          description = 'Daily inspection verification for calibration, sensors, bump test, and alarms.',
          fields_json = ?
      WHERE id = 2
    `, [fieldsJson]);

    console.log('✓ Successfully synchronized all active form definitions.');
  } catch (err) {
    console.error('Update error:', err);
  } finally {
    await connection.end();
  }
}

updateGasMonitorForm();
