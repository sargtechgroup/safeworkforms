import pool from '../db.js';

const flhaFields = [
  // Section 1: General
  { id: 'date', section: 'General', type: 'date', label: 'Date', required: true },
  { id: 'time', section: 'General', type: 'time', label: 'Time', required: true },
  { id: 'fit_for_duty', section: 'General', type: 'yesno', label: 'Are you Fit for Duty', required: true },
  { id: 'job_number', section: 'General', type: 'text', label: 'Maxx Job Number', required: true },
  { id: 'client_job_number', section: 'General', type: 'text', label: 'Client Job Number', required: false },
  { id: 'division', section: 'General', type: 'select', label: 'Division', options: ['Pipeline Pigging and Tracking', 'Coating and Blasting', 'Integrity & Excavation', 'Facility Maintenance', 'Hydrotesting & Commissioning'], required: true },
  { id: 'supervisor', section: 'General', type: 'worker', label: 'Maxx Supervisor', required: true },
  { id: 'client_rep', section: 'General', type: 'text', label: 'Client Representative', required: false },
  { id: 'client', section: 'General', type: 'client', label: 'Client', required: true },
  { id: 'location', section: 'General', type: 'text', label: 'Location', required: true },
  { id: 'muster_point', section: 'General', type: 'text', label: 'Muster Point Location', required: true },
  { id: 'description_of_work', section: 'General', type: 'textarea', label: 'Description Of Work', required: true },
  { id: 'msds_notice', section: 'General', type: 'info', label: 'MSDS and Safety Information is in Resources on Site Docs.', required: false },
  { id: 'jha_reviewed', section: 'General', type: 'yesno', label: 'JHA Reviewed', required: true },
  { id: 'jha_number_title', section: 'General', type: 'jha_review', label: 'JHA Number and Title Reviewed (Select & Sign Off)', required: false },
  { id: 'swp_reviewed', section: 'General', type: 'yesno', label: 'Safe Work Practice Reviewed', required: true },
  { id: 'swp_number_title', section: 'General', type: 'swp_review', label: 'Safe Work Practice Number and Title Reviewed (Select & Sign Off)', required: false },
  { id: 'emergency_contact', section: 'General', type: 'text', label: 'Emergency Contact Info', required: true },
  { id: 'coordinates', section: 'General', type: 'coordinates', label: 'Coordinates', required: false },

  // Section 2: Hazard Identification (Check Off All That Apply)
  {
    id: 'energy_wheel',
    section: 'Hazard Identification (Check Off All That Apply)',
    type: 'energy_wheel',
    label: 'Maxx Energy Wheel (Circle Each Factor That Applies)',
    required: false
  },
  {
    id: 'people_hazards',
    section: 'Hazard Identification (Check Off All That Apply)',
    type: 'multiselect',
    label: 'People Hazard Management',
    options: [
      'New / Inexperienced Worker',
      'Working Alone',
      'Fatigue / Extended Shift',
      'Communication Barrier',
      'Lack of Required Training / Ticket'
    ],
    required: false
  },
  {
    id: 'driving_hazards',
    section: 'Hazard Identification (Check Off All That Apply)',
    type: 'multiselect',
    label: 'Driving Hazards',
    options: [
      'Chemical Cargo',
      'Snow and Icy Road Conditions',
      'Poor Visibility / Fog / Dust',
      'Narrow / Unpaved Lease Roads',
      'Heavy Traffic / Backing Without Spotter'
    ],
    required: false
  },
  {
    id: 'activity_hazards',
    section: 'Hazard Identification (Check Off All That Apply)',
    type: 'multiselect',
    label: 'Activity Hazard Management',
    options: [
      'Energized or Pressurized Equipment',
      'Spotter / Equipment (Line of Site Restrictions)',
      'Welding or Grinding (Hot Work)',
      'Moving/Hoisting Equipment Tools Or Vehicles',
      'Heavy Construction Equipment Moving',
      'Hoisting and Rigging (Overhead Lifting)'
    ],
    required: false
  },
  {
    id: 'ergonomic_hazards',
    section: 'Hazard Identification (Check Off All That Apply)',
    type: 'multiselect',
    label: 'Ergonomic Hazard Management',
    options: [
      'Awkward Body Positioning/Tight Work Areas',
      'Prolonged Bending/Twisting/Repetitive Motion Tasks',
      'Static Body Positioning',
      'Body Positioning in Direct Line of Fire',
      'Overextension of Body (Reaching)',
      'Manual Lifting/Heavy/Overexertion concerns',
      'Pinch Points / Crush Zone Hazards',
      'Awkward Manual Lifting'
    ],
    required: false
  },
  {
    id: 'environmental_hazards',
    section: 'Hazard Identification (Check Off All That Apply)',
    type: 'multiselect',
    label: 'Environmental Hazard Management',
    options: [
      'Chemical Exposure/Handling',
      'Danger of Hazardous/Stored Energy',
      'Congested Work Site',
      'Possibility of Harmful Dust/Fumes/Gases or Vapors',
      'Fire/Explosion Hazard',
      'Slips/Trips/Fall Potential Identified',
      'Weather (Climatic Conditions)',
      'Thermal Stress: Cold',
      'Noise'
    ],
    required: false
  },
  {
    id: 'other_hazards',
    section: 'Hazard Identification (Check Off All That Apply)',
    type: 'textarea',
    label: 'List Any Hazards That May Not Be Identified Above',
    required: false
  },
  {
    id: 'final_risk',
    section: 'Hazard Identification (Check Off All That Apply)',
    type: 'select',
    label: 'Final Risk After Control Implemented',
    options: ['Low', 'Medium', 'High'],
    required: true
  },

  // Section 3: Personal Hazards
  { id: 'complacency', section: 'Personal Hazards', type: 'text', label: 'Complacency', required: false },
  { id: 'mental_fatigue', section: 'Personal Hazards', type: 'text', label: 'Mental Fatigue/Illness', required: false },
  { id: 'physical_fatigue', section: 'Personal Hazards', type: 'text', label: 'Physical Fatigue/Illness', required: false },

  // Section 4: Hazard Recognition and Control (Repeatable Section)
  { id: 'task_job_step', section: 'Hazard Recognition and Control', repeatableSection: true, type: 'textarea', label: 'Task or Job Step', required: true },
  { id: 'hazards_identified', section: 'Hazard Recognition and Control', repeatableSection: true, type: 'textarea', label: 'Hazards Identified', required: true },
  { id: 'control_measures', section: 'Hazard Recognition and Control', repeatableSection: true, type: 'textarea', label: 'Control Measures', required: true },

  // Section 5: Employee FLHA Acknowledgement and Sign Off
  { id: 'employees', section: 'Employee FLHA Acknowledgement and Sign Off', type: 'worker', label: 'Employees', required: false },
  {
    id: 'incident_notice',
    section: 'Employee FLHA Acknowledgement and Sign Off',
    type: 'info',
    label: 'If an incident occurs, you must notify your foreman immediately. Maxx North America will arrange transportation to a medical facility as required.',
    required: false
  },
  { id: 'anyone_injured', section: 'Employee FLHA Acknowledgement and Sign Off', type: 'yesno', label: 'Was anyone injured on the job today', required: true },
  { id: 'injured_worker_name', section: 'Employee FLHA Acknowledgement and Sign Off', type: 'worker', label: 'Was anyone injured on the job today. If injured select workers name', required: false },

  // Section 6: Supervisor Credentials
  { id: 'supervisor_cred_name', section: 'Supervisor Credentials', type: 'worker', label: 'Name', required: true },
  { id: 'supervisor_cred_date', section: 'Supervisor Credentials', type: 'date', label: 'Date', required: true }
];

async function run() {
  const title = 'FLHA (Field Level Hazard Assessment)';
  const description = 'Complete Field Level Hazard Assessment with Energy Wheel, Hazard Identification, Personal Hazards, Hazard Recognition & Control, and Crew Sign-Off.';
  const fieldsJson = JSON.stringify(flhaFields);

  const [existing] = await pool.query('SELECT id FROM custom_forms WHERE title = ? AND company_id = 1', [title]);
  if (existing.length > 0) {
    await pool.query(
      'UPDATE custom_forms SET description = ?, fields_json = ?, requires_signature = 1, is_active = 1 WHERE id = ?',
      [description, fieldsJson, existing[0].id]
    );
    console.log('Updated existing FLHA form ID:', existing[0].id);
  } else {
    const [res] = await pool.query(
      `INSERT INTO custom_forms (company_id, title, description, division_id, fields_json, requires_signature, created_by, is_active)
       VALUES (1, ?, ?, NULL, ?, 1, 1, 1)`,
      [title, description, fieldsJson]
    );
    console.log('Inserted FLHA form ID:', res.insertId);
  }
  process.exit(0);
}

run().catch((err) => {
  console.error('Seed FLHA error:', err);
  process.exit(1);
});
