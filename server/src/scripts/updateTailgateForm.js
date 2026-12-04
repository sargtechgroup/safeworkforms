import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../../.env') });

async function updateTailgateForm() {
  console.log('--- Updating Tailgate Safety Meeting Form Template ---');

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'sargbizsync.com',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'sargbizs_asargeant99',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'sargbizs_safetydocs'
  });

  const tailgateFields = [
    { id: 'tg_date', type: 'date', label: 'Date', required: true, section: 'General Information' },
    { id: 'tg_time', type: 'time', label: 'Time', required: true, section: 'General Information' },
    { id: 'tg_fit', type: 'yesno', label: 'Are you Fit for Duty', required: true, section: 'General Information' },
    { id: 'tg_job', type: 'job', label: 'Maxx Job Number', required: true, section: 'General Information' },
    { id: 'tg_client_job', type: 'text', label: 'Client Job Number', required: false, section: 'General Information' },
    { id: 'tg_client', type: 'client', label: 'Client', required: false, section: 'General Information' },
    { id: 'tg_foreman', type: 'worker', label: 'Maxx Foreman Name', required: true, section: 'General Information' },
    { id: 'tg_foreman_phone', type: 'text', label: 'Maxx Foreman Phone Number', required: false, section: 'General Information' },
    { id: 'tg_client_rep', type: 'text', label: 'Client Representative', required: false, section: 'General Information' },
    { id: 'tg_client_rep_phone', type: 'text', label: 'Client Representative Phone Number', required: false, section: 'General Information' },
    { id: 'tg_permit', type: 'text', label: 'Client Permit Number', required: false, section: 'General Information' },
    { id: 'tg_first_aid', type: 'text', label: 'First Aid/Eye Wash Location', required: false, section: 'General Information' },
    { id: 'tg_fire_ext', type: 'text', label: 'Fire Extinguisher Location', required: false, section: 'General Information' },
    { id: 'tg_sds_info', type: 'info', label: 'SDS in Site Box [Binder Documents]', required: false, section: 'General Information' },
    { id: 'tg_task_desc', type: 'textarea', label: 'Work Task Description', required: true, section: 'General Information' },
    {
      id: 'tg_mandatory_ppe',
      type: 'info',
      label: 'Mandatory PPE required is Side Impact Hard Hat, Safety Work Boots, (6in+ Ankle), Safety Glasses, FR Coveralls, Work Gloves, (Appropriate to Task)',
      required: false,
      section: 'General Information'
    },
    {
      id: 'tg_ppe_add',
      type: 'multiselect',
      label: 'PPE Additional [Check all that Apply and were Discussed]',
      options: [
        'Hearing Protection',
        'Face Shield / Grinding Shield',
        'Fall Protection / Harness',
        'High Visibility Vest',
        'Chemical Resistant Gloves',
        'Respirator / Dust Mask',
        'Metatarsal Guards',
        'Arc Flash PPE'
      ],
      required: false,
      section: 'General Information'
    },
    {
      id: 'tg_safety_equip',
      type: 'multiselect',
      label: 'Safety Equipment Additional [Check all that Apply and were Discussed]',
      options: [
        '4-Gas Monitor',
        'Fire Extinguisher',
        'First Aid Kit',
        'Eye Wash Station',
        'Spill Kit',
        'LOTO Locks & Tags',
        'Barricades / Cones / Caution Tape',
        'Rescue Tripod / Retrieval'
      ],
      required: false,
      section: 'General Information'
    },
    {
      id: 'tg_general_items',
      type: 'multiselect',
      label: 'General Items [Check all that Apply and were Discussed]',
      options: [
        'Permits Reviewed & Signed',
        'Muster Point Identified',
        'Emergency Response Plan Reviewed',
        'Ground Disturbance / Locates Verified',
        'Equipment Pre-Trip Completed',
        'Housekeeping & Access Clear',
        'Communication / Radio Check',
        'Stop Work Authority Reviewed'
      ],
      required: false,
      section: 'General Information'
    },
    {
      id: 'tg_hazards_in_field',
      type: 'multiselect',
      label: 'Hazard Identification "In Field" [Check all that Apply and were Discussed]',
      options: [
        'Pinch Points / Crush Hazards',
        'Overhead Loads / Rigging',
        'Slips, Trips & Falls',
        'Working at Heights',
        'Confined Space',
        'H2S / Toxic Gas / LEL',
        'Energized Equipment / Electrical',
        'Moving Vehicles / Mobile Equipment',
        'Weather / Wind / Extreme Temp',
        'Noise / Vibration',
        'Manual Handling / Lifting',
        'Sharp Edges / Cuts'
      ],
      required: false,
      section: 'General Information'
    },
    {
      id: 'tg_other_hazards',
      type: 'textarea',
      label: 'Other Hazards and Important Information',
      required: false,
      section: 'General Information'
    },

    // Repeatable Hazard ID & Controls Section
    {
      id: 'tg_hazard_id',
      type: 'text',
      label: 'Hazard ID From Above',
      required: false,
      section: 'Hazard ID From Above Control Measures and Residual Risk Rating',
      repeatableSection: true
    },
    {
      id: 'tg_control_measure',
      type: 'textarea',
      label: 'Control Measure (Steps Utilized to Reduce Risk/Hazard)',
      required: false,
      section: 'Hazard ID From Above Control Measures and Residual Risk Rating',
      repeatableSection: true
    },
    {
      id: 'tg_residual_risk',
      type: 'select',
      label: 'Final Risk Rating (After Controls)',
      options: ['Low', 'Medium', 'High'],
      required: false,
      section: 'Hazard ID From Above Control Measures and Residual Risk Rating',
      repeatableSection: true
    },

    // Workers Sign Off
    {
      id: 'tg_incident_ack',
      type: 'checkbox',
      label: 'If an incident occurs, you must notify your foreman immediately. Maxx North America will arrange transportation to a medical facility as required.',
      required: false,
      section: 'Workers Sign Off'
    },
    {
      id: 'tg_injured_today',
      type: 'yesno',
      label: 'Have you been Injured at Work Today?',
      required: true,
      section: 'Workers Sign Off'
    },
    {
      id: 'tg_injured_workers',
      type: 'worker',
      label: 'If Injured select Worker Name/s',
      required: false,
      section: 'Workers Sign Off'
    },
    {
      id: 'tg_workers_signoff',
      type: 'worker',
      label: 'Workers Sign Off',
      required: true,
      section: 'Workers Sign Off'
    }
  ];

  try {
    const [existing] = await connection.query(
      `SELECT id, title FROM custom_forms WHERE LOWER(title) LIKE '%tailgate%'`
    );

    if (existing.length > 0) {
      for (const row of existing) {
        await connection.query(
          `UPDATE custom_forms SET fields_json = ?, requires_signature = 1 WHERE id = ?`,
          [JSON.stringify(tailgateFields), row.id]
        );
        console.log(`✓ Updated Tailgate form #${row.id}: ${row.title}`);
      }
    } else {
      const [res] = await connection.query(
        `INSERT INTO custom_forms (company_id, title, description, fields_json, requires_signature, is_active)
         VALUES (1, 'Tailgate Safety Meeting', 'Daily tailgate hazard assessment, PPE/safety equipment checklist, repeatable hazard controls, and worker sign-off.', ?, 1, 1)`,
        [JSON.stringify(tailgateFields)]
      );
      console.log(`✓ Created Tailgate Safety Meeting form #${res.insertId}`);
    }

    console.log('✅ Tailgate form template update complete!');
  } catch (err) {
    console.error('Update error:', err);
    process.exitCode = 1;
  } finally {
    await connection.end();
  }
}

updateTailgateForm();
