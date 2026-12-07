/**
 * Configurable Navigation Modules Registry
 * Admins can enable or disable modules in Settings -> Modules & Menu
 * so their team only sees the tools they actively use.
 * Core pages (Home, Help & Docs, Settings) are always available.
 */
export const CONFIGURABLE_MODULE_GROUPS = [
  {
    id: 'docs',
    label: 'Safety Docs',
    description: 'Core digital safety forms, JSA resources, chemical SDS binder, and schedules.',
    modules: [
      { key: '/forms', label: 'Forms', description: 'Fillable safety forms, tailgate meetings, and pre-trip inspections.' },
      { key: '/resources', label: 'Resources & JSAs', description: 'Safety manuals, SWPs, JSAs, and folder-based document library.' },
      { key: '/sds', label: 'WHMIS / SDS Binder', description: 'Digital Safety Data Sheet binder with public QR poster.' },
      { key: '/history', label: 'Signed Docs', description: 'Archive of completed and signed PDF safety submissions.' },
      { key: '/schedules', label: 'Schedules', description: 'Recurring compliance schedules and automated reminders.' }
    ]
  },
  {
    id: 'field',
    label: 'Field Ops',
    description: 'Active job site safety operations, permits, incidents, and equipment.',
    modules: [
      { key: '/incidents', label: 'Incidents & 5-Whys', description: 'Incident/near-miss reporting, WCB classification, and 5-Whys RCA.' },
      { key: '/actions', label: 'CAPA / Actions', description: 'Corrective and preventive action tracking with photo close-out.' },
      { key: '/permits', label: 'Permits & LOTO', description: 'Hot Work, Confined Space, Ground Disturbance, and LOTO permits.' },
      { key: '/site-muster', label: 'Site Check-In & Muster', description: 'Live site check-in roster and emergency muster headcount.' },
      { key: '/journey', label: 'Journey & Lone Worker', description: 'Remote travel plans, timed check-ins, GPS tracking, and SOS alerts.' },
      { key: '/equipment', label: 'Equipment & QR', description: 'Fleet/tool registry, QR stickers, and pre-use inspection forms.' },
      { key: '/jobs', label: 'Job Sites', description: 'Active projects, client job numbers, and site compliance health.' }
    ]
  },
  {
    id: 'people',
    label: 'People',
    description: 'Worker safety profiles, LMS training courses, groups, and tickets.',
    modules: [
      { key: '/profile', label: 'My Profile & QR', description: 'Worker safety profile, photo ID, and public QR passport.' },
      { key: '/worker-compliance', label: 'Worker Compliance', description: 'Per-worker required training metrics and employee compliance reports.' },
      { key: '/training', label: 'Training & Videos', description: 'Canadian safety LMS courses, quizzes, and PDF certificates.' },
      { key: '/divisions', label: 'Workers & Groups', description: 'Trade divisions, crew groups, and drag-and-drop worker assignment.' },
      { key: '/certifications', label: 'Certifications', description: 'Worker ticket tracking, expiry alerts, and approval queue.' }
    ]
  },
  {
    id: 'compliance',
    label: 'Compliance',
    description: 'COR governance, subcontractor pre-qualification, metrics, and BI feeds.',
    modules: [
      { key: '/jhsc', label: 'JHSC & ERP Drills', description: 'Monthly JHSC meeting minutes and annual emergency drill logs.' },
      { key: '/vendors', label: 'Vendors & Subs', description: 'Subcontractor compliance portal with A-to-F grading.' },
      { key: '/audits', label: 'Audits', description: 'Site safety audits and inspection scorecards.' },
      { key: '/metrics', label: 'Metrics', description: 'Canadian safety metrics (TRIF, LTIF, Severity, MVI).' },
      { key: '/enterprise', label: 'Enterprise & BI', description: 'Client audit packages, Power BI feeds, and SOC 2 hash-chained logs.' }
    ]
  }
];

export const ALL_MODULE_KEYS = CONFIGURABLE_MODULE_GROUPS.flatMap((g) => g.modules.map((m) => m.key));

export const MODULE_PRESETS = [
  {
    id: 'all',
    label: 'Full Platform (All Modules)',
    keys: ALL_MODULE_KEYS
  },
  {
    id: 'core',
    label: 'Core Safety Forms & Docs',
    keys: ['/forms', '/resources', '/history', '/jobs', '/profile', '/divisions', '/certifications']
  },
  {
    id: 'cor',
    label: 'Oil & Gas / COR Compliance',
    keys: [
      '/forms', '/resources', '/sds', '/history', '/schedules',
      '/incidents', '/actions', '/permits', '/site-muster', '/journey', '/equipment', '/jobs',
      '/profile', '/worker-compliance', '/training', '/divisions', '/certifications',
      '/jhsc', '/vendors', '/audits', '/metrics'
    ]
  }
];
