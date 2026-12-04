import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../../.env') });

async function seedComplianceForms() {
  console.log('--- Seeding Comprehensive Job Compliance Forms (Tailgates, Vehicle Inspections, IIA Cards, Gas Bump) ---');

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'sargbizsync.com',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'sargbizs_asargeant99',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'sargbizs_safetydocs'
  });

  try {
    // 1. Gas Monitor Bump Test Form
    const gasFields = [
      { id: 'f_date', type: 'date', label: 'Date', required: true, section: 'Job Information' },
      { id: 'f_job_num', type: 'job', label: 'MAXX Job Number', required: true, section: 'Job Information' },
      { id: 'f_foreman', type: 'worker', label: 'Foreman Name', required: true, section: 'Job Information' },
      { id: 'f_client', type: 'select', label: 'Client', options: ['Pipeline Rigging and Tracking', 'MAXX North America Services', 'TC Energy', 'Enbridge Pipelines', 'Suncor Energy'], required: true, section: 'Job Information' },
      { id: 'f_client_job', type: 'text', label: 'Client Job Number', required: false, section: 'Job Information' },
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

    // 2. Tailgate Safety Meeting & Tool Box Talk
    const tailgateFields = [
      { id: 'tg_date', type: 'date', label: 'Meeting Date', required: true, section: 'Meeting Information' },
      { id: 'tg_time', type: 'time', label: 'Meeting Time', required: true, section: 'Meeting Information' },
      { id: 'tg_job', type: 'job', label: 'Job Number', required: true, section: 'Meeting Information' },
      { id: 'tg_leader', type: 'worker', label: 'Meeting Leader / Supervisor', required: true, section: 'Meeting Information' },
      { id: 'tg_client', type: 'select', label: 'Client Representative', options: ['Pipeline Rigging and Tracking', 'TC Energy', 'Enbridge Pipelines', 'Suncor Energy'], required: true, section: 'Meeting Information' },
      { id: 'tg_scope', type: 'text', label: 'Daily Scope of Work & Objectives', required: true, section: 'Meeting Information' },

      { id: 'tg_ppe', type: '3way', label: 'Mandatory PPE Verified for All Crew', required: true, section: 'Hazard Review & Safe Work' },
      { id: 'tg_lines', type: '3way', label: 'Overhead Power & Buried Line Locates Active', required: true, section: 'Hazard Review & Safe Work' },
      { id: 'tg_loto', type: '3way', label: 'Lockout / Tagout (LOTO) & Isolation Verified', required: true, section: 'Hazard Review & Safe Work' },
      { id: 'tg_weather', type: '3way', label: 'Weather / Temperature / Ground Conditions Checked', required: true, section: 'Hazard Review & Safe Work' },
      { id: 'tg_erp', type: '3way', label: 'Emergency Response, Muster Point & First Aid Verified', required: true, section: 'Hazard Review & Safe Work' },
      { id: 'tg_controls', type: 'text', label: 'Specific Hazard Controls Discussed with Crew', required: true, section: 'Hazard Review & Safe Work' },
      { id: 'tg_proceed', type: '3way', label: 'All Crew Understand Tasks & Stop Work Authority Upheld', required: true, section: 'Hazard Review & Safe Work' }
    ];

    // 3. Commercial Vehicle & Pre-Trip Equipment Inspection
    const vehicleFields = [
      { id: 'veh_date', type: 'date', label: 'Inspection Date', required: true, section: 'Vehicle & Driver Details' },
      { id: 'veh_time', type: 'time', label: 'Inspection Time', required: true, section: 'Vehicle & Driver Details' },
      { id: 'veh_unit', type: 'select', label: 'Unit / Truck Number', options: ['Unit #101 - F-350 Crew Truck', 'Unit #104 - F-550 Service Rig', 'Unit #108 - Heavy Rigging Truck', 'Unit #202 - Transport Van'], required: true, section: 'Vehicle & Driver Details' },
      { id: 'veh_odo', type: 'text', label: 'Odometer / Mileage (KM or Miles)', required: true, section: 'Vehicle & Driver Details' },
      { id: 'veh_driver', type: 'worker', label: 'Driver / Inspector Name', required: true, section: 'Vehicle & Driver Details' },
      { id: 'veh_job', type: 'job', label: 'Assigned Job Number', required: true, section: 'Vehicle & Driver Details' },

      { id: 'veh_fluids', type: '3way', label: 'Engine Oil, Coolant & Fluid Levels', required: true, section: 'Pre-Trip Inspection Walkaround' },
      { id: 'veh_brakes', type: '3way', label: 'Brakes, Air Lines & Parking Brake', required: true, section: 'Pre-Trip Inspection Walkaround' },
      { id: 'veh_tires', type: '3way', label: 'Tires, Tread Depth & Lug Nuts', required: true, section: 'Pre-Trip Inspection Walkaround' },
      { id: 'veh_lights', type: '3way', label: 'Headlights, Turn Signals & Brake Lights', required: true, section: 'Pre-Trip Inspection Walkaround' },
      { id: 'veh_windshield', type: '3way', label: 'Windshield, Wipers & Side Mirrors', required: true, section: 'Pre-Trip Inspection Walkaround' },
      { id: 'veh_safety_kit', type: '3way', label: 'Fire Extinguisher, First Aid Kit & Flares/Triangles', required: true, section: 'Pre-Trip Inspection Walkaround' },
      { id: 'veh_chocks', type: '3way', label: 'Wheel Chocks & Cargo Tie-Down Straps', required: true, section: 'Pre-Trip Inspection Walkaround' },
      { id: 'veh_road_ready', type: '3way', label: 'Vehicle Safe to Operate / Road Ready', required: true, section: 'Pre-Trip Inspection Walkaround' },
      { id: 'veh_defects', type: 'text', label: 'Defects / Maintenance Notes', required: false, section: 'Pre-Trip Inspection Walkaround' }
    ];

    // 4. IIA Card - Incident / Injury / Hazard Identification & Action
    const iiaFields = [
      { id: 'iia_date', type: 'date', label: 'Date Observed', required: true, section: 'Report Overview' },
      { id: 'iia_time', type: 'time', label: 'Time Observed', required: true, section: 'Report Overview' },
      { id: 'iia_job', type: 'job', label: 'Job Number', required: true, section: 'Report Overview' },
      { id: 'iia_observer', type: 'worker', label: 'Observed / Reported By', required: true, section: 'Report Overview' },
      { id: 'iia_type', type: 'select', label: 'Report Category', options: ['Hazard Identification', 'Near Miss Incident', 'Unsafe Act / Condition', 'First Aid / Minor Injury', 'Positive Safety Behavior'], required: true, section: 'Report Overview' },
      { id: 'iia_severity', type: 'select', label: 'Risk / Severity Rating', options: ['Low - Minor Potential', 'Medium - Property or Injury Risk', 'High - Critical / Stop Work Authority Used'], required: true, section: 'Report Overview' },

      { id: 'iia_desc', type: 'text', label: 'Detailed Description of Hazard or Observation', required: true, section: 'Analysis & Corrective Action' },
      { id: 'iia_immediate_action', type: 'text', label: 'Immediate Action Taken on Site', required: true, section: 'Analysis & Corrective Action' },
      { id: 'iia_stop_work', type: '3way', label: 'Stop Work Authority Exercised?', required: true, section: 'Analysis & Corrective Action' },
      { id: 'iia_supervisor', type: 'worker', label: 'Supervisor Notified', required: true, section: 'Analysis & Corrective Action' },
      { id: 'iia_resolved', type: '3way', label: 'Hazard Resolved / Safe to Continue?', required: true, section: 'Analysis & Corrective Action' }
    ];

    // Forms list with forms_category metadata
    const standardForms = [
      {
        id: 1,
        title: 'PPE Daily Gas Monitor Bump Test Log Sheet V2',
        description: 'Daily inspection verification for calibration, sensors, bump test, and alarms.',
        fields: gasFields,
        category: 'gas_monitor'
      },
      {
        id: 2,
        title: 'Daily Tailgate Safety Meeting & Tool Box Talk',
        description: 'Pre-shift safety meeting, crew hazard briefing, and site safety alignment.',
        fields: tailgateFields,
        category: 'tailgate'
      },
      {
        id: 3,
        title: 'Commercial Vehicle & Pre-Trip Equipment Inspection',
        description: 'Daily mechanical, safety kit, and walkaround inspection for fleet vehicles and trucks.',
        fields: vehicleFields,
        category: 'vehicle_inspection'
      },
      {
        id: 4,
        title: 'IIA Card - Incident / Injury / Hazard Identification & Action',
        description: 'Near-miss reporting, hazard observation cards, and immediate corrective action log.',
        fields: iiaFields,
        category: 'iia_card'
      }
    ];

    for (const f of standardForms) {
      const [existing] = await connection.query('SELECT id FROM custom_forms WHERE id = ?', [f.id]);
      if (existing.length > 0) {
        await connection.query(
          `UPDATE custom_forms
           SET title = ?, description = ?, fields_json = ?, requires_signature = 1, is_active = 1
           WHERE id = ?`,
          [f.title, f.description, JSON.stringify(f.fields), f.id]
        );
        console.log(`✓ Updated Form #${f.id}: ${f.title}`);
      } else {
        await connection.query(
          `INSERT INTO custom_forms (id, company_id, title, description, fields_json, requires_signature, is_active)
           VALUES (?, 1, ?, ?, ?, 1, 1)`,
          [f.id, f.title, f.description, JSON.stringify(f.fields)]
        );
        console.log(`✓ Created Form #${f.id}: ${f.title}`);
      }
    }

    console.log('\n✅ All 4 standard job compliance forms are now seeded in the database!');
  } catch (err) {
    console.error('Error seeding forms:', err);
  } finally {
    await connection.end();
  }
}

seedComplianceForms();
