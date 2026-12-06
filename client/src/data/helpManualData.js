/**
 * Shared Knowledge Base for the Help Center, Operations Manual, and Safety Andrew AI Assistant.
 */
export const DOC_CATEGORIES = [
  {
    id: 'cat-1',
    number: '1',
    title: 'Getting Started and Account Access',
    summary: 'Authentication, worker profile onboarding, role permissions, and offline field capabilities.',
    subcategories: [
      {
        id: 'sec-1-1',
        number: '1.1',
        title: 'Signing In, Profile Creation, and Password Policy',
        roles: ['All Users'],
        route: '/profile',
        keywords: ['login', 'sign in', 'register', 'password', 'lockout', 'profile', 'new account', 'timeout', 'idle'],
        overview:
          'Every user accesses SafetyDocs with a company-scoped email and password. New personnel without an existing account are automatically prompted to create a Worker Profile directly from the sign-in screen.',
        steps: [
          'Navigate to the SafetyDocs Portal and enter your assigned corporate email address and password.',
          'If no account exists for the entered email, select "Create Worker Profile" to register your name, job title, phone number, and emergency contact details.',
          'Existing users logging in for the first time without a completed profile are prompted to finalize their profile before generating their personal QR Safety Passport.',
          'Passwords must meet SOC 2 complexity requirements: minimum 8 characters with uppercase, lowercase, and at least one numeric character. Accounts automatically lock for 15 minutes after 5 consecutive failed sign-in attempts.'
        ],
        note: 'For security compliance (SOC 2 CC6.6), inactive sessions display a 60-second warning and automatically sign out after 30 minutes of inactivity.'
      },
      {
        id: 'sec-1-2',
        number: '1.2',
        title: 'Role-Based Access Control (RBAC) and Division Scoping',
        roles: ['Corporate Admin', 'Safety Officer', 'Division Manager', 'Client Auditor', 'Field Technician'],
        route: '/divisions',
        keywords: ['role', 'rbac', 'admin', 'safety officer', 'division manager', 'auditor', 'technician', 'permissions'],
        overview:
          'Platform access is strictly governed by user role and division assignment. Use the Division Selector in the top navigation bar to scope dashboards, forms, resources, and metrics to a specific operating division or across All Divisions.',
        steps: [
          'Corporate Administrators hold full system control across all divisions, user management, SSO/MFA configuration, and certification approvals.',
          'Safety Officers manage forms, resources, CAPA, audits, training courses, vendor compliance, and safety-restricted documents.',
          'Division Managers oversee personnel, compliance schedules, and metrics within their assigned division(s).',
          'Read-Only Client Auditors may inspect compliance packages, metrics, and immutable activity logs without modifying operational records.',
          'Field Technicians complete forms, submit their own certification tickets for approval, complete assigned LMS training, and perform site check-ins.'
        ]
      },
      {
        id: 'sec-1-3',
        number: '1.3',
        title: 'Offline Field Mode (PWA) and Background Sync',
        roles: ['All Users'],
        route: '/',
        keywords: ['offline', 'pwa', 'no signal', 'sync', 'install', 'app', 'remote', 'cache', 'indexeddb'],
        overview:
          'SafetyDocs operates as an installable Progressive Web App (PWA) engineered for remote and zero-signal job sites. Previously accessed forms, JSAs, SWPs, and job lists are cached locally on the device.',
        steps: [
          'Select "Install App" from the top header (or "Add to Home Screen" on mobile browsers) to install SafetyDocs as a standalone field application.',
          'When cellular or Wi-Fi connectivity drops, an amber Offline Field Mode banner confirms that local caching is active.',
          'Complete and sign safety forms normally while offline. Submissions are queued securely in the browser IndexedDB store.',
          'Once connectivity is restored, queued submissions automatically synchronize to the server, or you may trigger synchronization manually using "Sync Now".'
        ]
      }
    ]
  },
  {
    id: 'cat-2',
    number: '2',
    title: 'Safety Forms, Documents, and Resources',
    summary: 'Digital form execution, image annotation, remote signing, form authoring, and WHMIS/SDS binders.',
    subcategories: [
      {
        id: 'sec-2-1',
        number: '2.1',
        title: 'Completing, Saving Drafts, Duplicating, and Revising Forms',
        roles: ['All Users'],
        route: '/forms',
        keywords: ['form', 'draft', 'in progress', 'duplicate', 'revise', 'revision', 'flha', 'tailgate', 'sign', 'safety only'],
        overview:
          'Field forms such as FLHAs, Tailgate Meetings, and Site Inspections support in-progress drafts, duplication for recurring shifts, and versioned revisions.',
        steps: [
          'Open Safety Docs -> Forms and select the required template. Choose the associated Job Site and Division at the top of the form.',
          'Use "Save In Progress" at any point to preserve partial entries as a draft and resume later from the Forms list.',
          'Add one or more touch signatures (workers, supervisors, or subcontractors) and select "Sign & Save" to generate an official signed PDF.',
          'To reuse a completed document for a new shift or issue a corrected revision, open Signed Docs and select "Duplicate" or "Revise".'
        ],
        note: 'Forms flagged as "Safety & Admin Only" are automatically hidden from field technicians and restricted exclusively to Safety and Admin personnel.'
      },
      {
        id: 'sec-2-2',
        number: '2.2',
        title: 'Editable Images and Field Annotations',
        roles: ['All Users'],
        route: '/forms',
        keywords: ['image', 'editable', 'draw', 'write', 'annotate', 'diagram', 'pencil', 'sketch', 'markup'],
        overview:
          'Forms containing Editable Image fields (diagrams, site layouts, equipment sketches, or regulatory excerpts) allow field personnel to draw and type notes directly onto the image.',
        steps: [
          'Select the circular blue pencil icon in the top-right corner of any editable image field to launch the annotation canvas.',
          'Use the Draw tool (with selectable pen colors and stroke widths) to circle hazards, mark muster points, or sketch dimensions.',
          'Switch to Write Text to click anywhere on the image, type callout labels, and drag them into position.',
          'Select "Save to Form" to flatten the annotated image into the form submission and embed it directly into the final signed PDF.'
        ]
      },
      {
        id: 'sec-2-3',
        number: '2.3',
        title: 'Remote Signing and Sign-By Deadlines',
        roles: ['All Users'],
        route: '/history',
        keywords: ['remote', 'signing', 'share', 'deadline', 'sign by', 'external', 'link', 'client signature'],
        overview:
          'Documents requiring signatures from off-site workers, subcontractors, or client representatives can be shared via secure token links with enforced Sign-By deadlines.',
        steps: [
          'After saving a form, select "Share for Remote Signing" to copy the unique remote signing URL or dispatch an email request with an optional Sign-By deadline.',
          'External recipients open the link without requiring a SafetyDocs account, review the document, apply their touch signature, and submit.',
          'All remotely signed documents appear automatically in Signed Docs with signer timestamps, IP metadata, and updated PDF copies.'
        ]
      },
      {
        id: 'sec-2-4',
        number: '2.4',
        title: 'Form Builder and PDF / Word Form Conversion',
        roles: ['Corporate Admin', 'Safety Officer'],
        route: '/form-builder',
        keywords: ['builder', 'create form', 'convert', 'import pdf', 'word', 'docx', 'template', 'custom form'],
        overview:
          'Administrators and Safety Officers can construct custom digital forms from scratch or import existing company PDF and Word (.docx) documents.',
        steps: [
          'Open the Form Builder and define the Form Title, Division Scope, and optional "Safety & Admin Only" restriction.',
          'To convert a legacy document, select "Import PDF / Word" to automatically parse sections, checklists, and text fields.',
          'Add specialized field types including 3-Way Pass/Fail/N/A, Yes/No, Auto GPS Coordinates, Energy Wheel, Editable Image (Draw & Write), JHA/SWP Review, and Repeatable Sections.',
          'Publish the form to make it immediately available to assigned divisions.'
        ]
      },
      {
        id: 'sec-2-5',
        number: '2.5',
        title: 'Safety Resources, Folder Permissions, and Fillable JSAs / SWPs',
        roles: ['All Users', 'Corporate Admin', 'Safety Officer'],
        route: '/resources',
        keywords: ['resource', 'folder', 'three dots', 'menu', 'permissions', 'jsa', 'swp', 'fillable', 'pdf', 'division', 'archive'],
        overview:
          'The Resources library stores Job Safety Analyses (JSAs), Safe Work Practices (SWPs), and operational manuals organized in permission-controlled folders.',
        steps: [
          'Administrators and Safety Officers click the three-dot menu on any folder header to rename the folder, set role visibility (Everyone, Admin & Safety Only, or Admins Only), and assign All Divisions or multiple specific divisions.',
          'Select "Divisions" on any individual document row to control which operating divisions can access that document.',
          'Open any JSA or SWP PDF and select "Fill Out PDF" to type directly into blank tables or fields (such as Emergency Contact Lists) before applying your worker sign-off.',
          'Replacing a document automatically archives the previous version while preserving full version history.'
        ]
      },
      {
        id: 'sec-2-6',
        number: '2.6',
        title: 'WHMIS / SDS Chemical Binder and Job-Site QR Posters',
        roles: ['All Users'],
        route: '/sds',
        keywords: ['whmis', 'sds', 'chemical', 'binder', 'ghs', 'spill', 'first aid', 'qr poster', 'msds'],
        overview:
          'Maintain a searchable digital Safety Data Sheet (SDS) binder aligned with Canadian WHMIS 2015 and OSHA HazCom requirements.',
        steps: [
          'Navigate to Safety Docs -> WHMIS / SDS Binder and select "Add SDS Sheet" to record the product name, manufacturer, revision date, GHS hazard classes, first-aid measures, spill response, and PDF attachment.',
          'Sheets older than three years automatically display a "3-Year Review Due" compliance flag.',
          'Select "Job-Site QR Poster" to print a scannable poster for trailers, shops, and lease entrances so any worker can access chemical first-aid and SDS sheets without signing in.'
        ]
      }
    ]
  },
  {
    id: 'cat-3',
    number: '3',
    title: 'Field Operations and Safety Management',
    summary: 'Closed-loop corrective actions, incident investigations, work permits, equipment inspections, and emergency mustering.',
    subcategories: [
      {
        id: 'sec-3-1',
        number: '3.1',
        title: 'Closed-Loop Corrective Actions (CAPA)',
        roles: ['All Users'],
        route: '/actions',
        keywords: ['capa', 'corrective action', 'fail', 'flagged', 'photo proof', 'close', 'overdue', 'follow up'],
        overview:
          'Any item marked Fail, negative 3-way No, or flagged during a safety form or equipment inspection automatically generates a tracked Corrective Action.',
        steps: [
          'Open Field Ops -> CAPA / Actions to review Open, Overdue, High/Critical, and Closed items.',
          'Assign an action owner, priority level, and target due date directly from the action card.',
          'To close a Corrective Action, select "Resolve / Close", enter resolution notes, and upload mandatory photo proof of completion.'
        ]
      },
      {
        id: 'sec-3-2',
        number: '3.2',
        title: 'Incident, Near-Miss, and 5-Whys Root Cause Investigation',
        roles: ['All Users'],
        route: '/incidents',
        keywords: ['incident', 'near miss', 'injury', '5 whys', 'root cause', 'body diagram', 'wcb', 'lti', 'spill', 'witness'],
        overview:
          'Log workplace injuries, near misses, property damage, vehicle incidents, and environmental spills with structured root cause analysis.',
        steps: [
          'Navigate to Field Ops -> Incidents & 5-Whys and select "Report Incident / Near Miss".',
          'For Injury reports, classify WCB/OHS recordability (Recordable, Lost Time, Medical Aid) and mark affected areas on the interactive body-part diagram.',
          'Complete the 5-Whys Root Cause Analysis fields and witness statements.',
          'Leave "Automatically open a Corrective Action (CAPA)" checked to link investigation follow-ups directly into the CAPA tracker.'
        ]
      },
      {
        id: 'sec-3-3',
        number: '3.3',
        title: 'Permit-to-Work (PTW) and Lockout / Tagout (LOTO)',
        roles: ['All Users'],
        route: '/permits',
        keywords: ['permit', 'ptw', 'loto', 'lockout', 'tagout', 'hot work', 'confined space', 'ground disturbance', 'gas test', 'h2s'],
        overview:
          'Manage high-risk work authorizations including Hot Work, Confined Space, Ground Disturbance, Electrical LOTO, and Working at Heights.',
        steps: [
          'Select "Request Permit" to define the work scope, exact equipment/location, validity window, LOTO isolation points/lock numbers, and required controls.',
          'Supervisors and Safety Officers review pending permits and select "Approve & Activate" before work commences.',
          'Use "Log Gas Test" to record timestamped 4-gas readings (O2 %, LEL %, H2S ppm, CO ppm) directly onto the active permit.',
          'Upon completion, select "Close / Hand Back" to formally close out the permit.'
        ]
      },
      {
        id: 'sec-3-4',
        number: '3.4',
        title: 'Equipment, Fleet, and QR Pre-Use Inspections',
        roles: ['All Users'],
        route: '/equipment',
        keywords: ['equipment', 'fleet', 'vehicle', 'truck', 'pre use', 'checklist', 'qr code', 'out of service', 'lockout', 'crane', 'harness'],
        overview:
          'Register fleet vehicles, heavy equipment, cranes, harnesses, rigging, and gas monitors with custom Pre-Use Inspection checklists and scannable QR stickers.',
        steps: [
          'Select "Register Asset" to add a unit tag, category, serial/VIN, and default category checklist.',
          'Select "Pre-Use Form" on any asset card to customize Pass/Fail/N/A items, meter reading fields (odometer/hours), and Critical Lockout flags, or apply the checklist across all assets in that category.',
          'Select "QR Code" to print a weatherproof asset sticker. Scanning the sticker opens that asset\'s Pre-Use Inspection form immediately.',
          'Marking any Critical item as FAIL automatically locks the asset OUT OF SERVICE and generates a Critical CAPA until repaired and unlocked by Safety/Admin.'
        ]
      },
      {
        id: 'sec-3-5',
        number: '3.5',
        title: 'Live Site Check-In and Emergency Muster Roll Call',
        roles: ['All Users'],
        route: '/site-muster',
        keywords: ['muster', 'emergency', 'check in', 'check out', 'roll call', 'gps', 'hospital', 'site sign in', 'accounted', 'missing'],
        overview:
          'Maintain an accurate real-time roster of personnel on site with automated certification validation and rapid emergency headcount tracking.',
        steps: [
          'Print a "Site Check-In QR" poster for each Job Site entrance, or tap "GPS Check-In Now" upon arriving at site.',
          'Check-in automatically verifies the worker\'s approved certifications and alerts if any required ticket is expired.',
          'In an emergency, activate "Start Emergency Muster" to mark each on-site worker as Accounted For or Missing, and use "Nearest Hospital" for immediate GPS routing.'
        ]
      },
      {
        id: 'sec-3-6',
        number: '3.6',
        title: 'Compliance Schedules and Missing-Form Alerts',
        roles: ['Corporate Admin', 'Safety Officer', 'Division Manager'],
        route: '/schedules',
        keywords: ['schedule', 'cadence', 'daily', 'weekly', 'monthly', 'missing form', 'alert', 'overdue', 'tailgate'],
        overview:
          'Enforce recurring documentation cadences (Daily, Weekly, or Monthly) by Division or Job Site and monitor real-time submission compliance.',
        steps: [
          'Navigate to Safety Docs -> Schedules and select "New Schedule" to bind a required form, frequency, daily due time, scope, and supervisor alert emails.',
          'The live board evaluates submissions for the current period and flags schedules as Compliant, Due Today, or Missing / Overdue.',
          'Select "Alert Overdue" to dispatch escalation notices and record the dispatch in the activity log.'
        ]
      }
    ]
  },
  {
    id: 'cat-4',
    number: '4',
    title: 'Personnel, Training LMS, and Certifications',
    summary: 'Workforce organization, worker safety passports, ticket approval workflows, and enterprise LMS courses.',
    subcategories: [
      {
        id: 'sec-4-1',
        number: '4.1',
        title: 'Divisions, Groups, and Drag-and-Drop Employee Assignment',
        roles: ['Corporate Admin'],
        route: '/divisions',
        keywords: ['division', 'group', 'crew', 'drag', 'drop', 'assign employee', 'worker', 'team', 'shift'],
        overview:
          'Organize personnel across operating divisions and operational crews or shifts using an interactive assignment board.',
        steps: [
          'Open People -> Workers & Groups and select the "Assign Board & Groups" tab.',
          'Use "+ Add Group" inside any division card to create crews, shifts, or trade teams.',
          'Drag any employee from the left Employee Pool and drop them onto a Division drop zone or directly into a Group card (dropping into a Group automatically links the employee to its parent division).'
        ]
      },
      {
        id: 'sec-4-2',
        number: '4.2',
        title: 'Worker Safety Profiles, Photos, and Client Verification QR Passports',
        roles: ['All Users'],
        route: '/profile',
        keywords: ['profile', 'photo', 'headshot', 'image', 'qr', 'passport', 'badge', 'client view', 'hard hat'],
        overview:
          'Every worker maintains a dedicated Safety Profile containing their headshot photo, approved certifications, and a unique QR code for instant client verification.',
        steps: [
          'Navigate to People -> My Profile & QR (or select "Profile & QR" next to any worker in Workers & Groups).',
          'Upload a clear headshot photo using the camera button on the profile avatar; this photo appears on the worker\'s QR badge, public client passport, and generated training certificates.',
          'Select "Print Badge" to produce a hard-hat or wallet QR sticker, or "Copy Link" to share the public Client Verification Passport (no login required for clients).'
        ]
      },
      {
        id: 'sec-4-3',
        number: '4.3',
        title: 'Worker Certifications, Expiry Matrix, and Admin Approval Workflow',
        roles: ['All Users', 'Corporate Admin'],
        route: '/certifications',
        keywords: ['certification', 'cert', 'ticket', 'expiry', 'approve', 'approval', 'pending', 'reject', 'h2s', 'first aid', 'csts', 'matrix'],
        overview:
          'Track mandatory tickets (H2S Alive, First Aid, CSTS, Confined Space, Fall Protection, Driver\'s License, and custom tickets) with 30/60/90-day expiry alerts.',
        steps: [
          'Employees may only submit certification tickets for themselves. Employee-submitted tickets enter "Pending Admin Approval" and remain hidden from public client QR passports until approved.',
          'Administrators may submit tickets for any worker (auto-approved immediately) and review pending employee submissions via the "Pending Approval" tab using Approve or Reject.',
          'Filter the Compliance Matrix by Division or Group to identify expired or expiring tickets prior to site mobilization.'
        ]
      },
      {
        id: 'sec-4-4',
        number: '4.4',
        title: 'Safety Training LMS, Videos, Quizzes, Practical Sign-Offs, and PDF Certificates',
        roles: ['All Users', 'Corporate Admin', 'Safety Officer'],
        route: '/training',
        keywords: ['training', 'lms', 'course', 'video', 'youtube', 'quiz', 'test', 'exam', 'certificate', 'whmis', 'scorm', 'slides', 'anti skip', 'practical', 'attestation'],
        overview:
          'Deliver multi-module safety training with inline YouTube videos, uploaded video files, PDF slide decks, SCORM packages, anti-skip controls, quizzes, and automatic PDF certificate generation.',
        steps: [
          'Administrators can load 8 pre-built Canadian industrial safety courses (WHMIS 2015, H2S, Fall Protection, Confined Space, TDG, LOTO, Ground Disturbance, Workplace Violence) via "Load Core Safety Library (8)" or build custom courses.',
          'Assign required courses with due dates under the "Required Assignments" tab and monitor completion across the workforce in the "Compliance Matrix" tab (with CSV export).',
          'Workers watch inline videos (with anti-skip enforcement on uploaded videos), complete randomized module tests or final exams, and sign the digital attestation.',
          'For blended courses requiring hands-on evaluation, supervisors complete the field observation checklist under "Practical Sign-Offs" to issue the official PDF Safety Certificate directly into the worker\'s profile.'
        ]
      }
    ]
  },
  {
    id: 'cat-5',
    number: '5',
    title: 'Compliance, Vendors, and Enterprise Administration',
    summary: 'Subcontractor pre-qualification, Canadian safety metrics, client audit packages, BI feeds, and SOC 2 security controls.',
    subcategories: [
      {
        id: 'sec-5-1',
        number: '5.1',
        title: 'Vendor and Subcontractor Compliance Portal',
        roles: ['Corporate Admin', 'Safety Officer'],
        route: '/vendors',
        keywords: ['vendor', 'subcontractor', 'contractor', '8am', 'wcb', 'coi', 'insurance', 'cor', 'secor', 'grade', 'portal'],
        overview:
          'Pre-qualify third-party subcontractors with automated A-to-F compliance grades and self-service document submission links.',
        steps: [
          'Navigate to Compliance -> Vendors & Subs and select "Add Subcontractor / Vendor" to generate a unique self-service portal link.',
          'Share the Vendor Portal link with the subcontractor so they can upload their WCB Clearance Letter, Certificate of Insurance (COI), COR/SECOR Certificate, HSE Safety Manual, and Site Orientation Sign-Off.',
          'Review pending vendor uploads and select Approve or Reject. Compliance percentages and A–F grades recalculate automatically as documents are approved or expire.'
        ]
      },
      {
        id: 'sec-5-2',
        number: '5.2',
        title: 'Canadian Safety Metrics (TRIF, LTIF, Severity, and MVI)',
        roles: ['Corporate Admin', 'Safety Officer', 'Division Manager', 'Client Auditor'],
        route: '/metrics',
        keywords: ['metrics', 'trif', 'ltif', 'severity', 'mvi', 'hours', 'kilometers', 'canadian', 'cor', 'excel', 'report'],
        overview:
          'Calculate standardized Canadian HSE performance indicators based on logged exposure hours, kilometers driven, and recordable incidents.',
        steps: [
          'Open Compliance -> Metrics and filter by Division, Job Number, or Date Range.',
          'Log periodic Exposure Hours and Kilometers Driven per Job Site and record any First Aid, Medical Aid, Restricted Work, Lost Time, or Motor Vehicle Incidents.',
          'Export formatted executive PDF or Excel workbooks for management review and prime contractor reporting.'
        ]
      },
      {
        id: 'sec-5-3',
        number: '5.3',
        title: 'Client Audit Packages, Power BI Feeds, and ERP Integrations',
        roles: ['Corporate Admin', 'Safety Officer', 'Client Auditor'],
        route: '/enterprise',
        keywords: ['audit package', 'client', 'power bi', 'api key', 'sharepoint', 'procore', 'hris', 'erp', 'export', 'dossier'],
        overview:
          'Compile complete audit dossiers for prime contractors and connect live safety datasets to corporate BI and ERP systems.',
        steps: [
          'Open Compliance -> Enterprise & BI and select the "Client Audit Packages" tab. Filter by Job Site, Division, and Date Range, then select "Generate Audit Package" to export a consolidated JSON bundle or printable PDF dossier.',
          'Under "SSO, MFA & Power BI / ERP", generate a rotatable read-only API key to connect Power BI or Excel Power Query directly to live submissions, CAPA, certifications, and equipment feeds.',
          'Configure SharePoint site URLs, Procore webhook endpoints, and HRIS/Active Directory employee sync settings.'
        ]
      },
      {
        id: 'sec-5-4',
        number: '5.4',
        title: 'SOC 2 Security Controls, SSO / MFA, and SHA-256 Audit Logs',
        roles: ['Corporate Admin', 'Safety Officer', 'Client Auditor'],
        route: '/enterprise',
        keywords: ['soc 2', 'soc2', 'security', 'sso', 'mfa', 'entra', 'okta', 'audit log', 'sha-256', 'hash', 'chain', 'evidence'],
        overview:
          'Verify platform security posture and cryptographic audit trail integrity for enterprise IT and SOC 2 compliance assessments.',
        steps: [
          'Every critical user action (logins, lockouts, form submissions, approvals, permission updates, and exports) is written to an immutable SHA-256 hash-chained Activity Log with IP address and timestamp.',
          'Open Compliance -> Enterprise & BI -> "SOC 2 Controls & Chain" and select "Verify SHA-256 Chain" to cryptographically validate that no audit records have been altered or deleted.',
          'Select "Export Evidence" to download a structured SOC 2 technical controls report for external auditors.'
        ]
      },
      {
        id: 'sec-5-5',
        number: '5.5',
        title: 'JHSC Meeting Minutes and Emergency Drill Logs (COR Mandatory)',
        roles: ['Corporate Admin', 'Safety Officer', 'Division Manager', 'Worker Representative'],
        route: '/jhsc',
        keywords: ['jhsc', 'committee', 'minutes', 'co-chair', 'erp', 'emergency drill', 'evacuation', 'muster', 'debrief', 'cor', 'ohs'],
        overview:
          'Maintain structured monthly Joint Health and Safety Committee (JHSC) meeting minutes with co-chair sign-offs and annual Emergency Response Plan (ERP) / evacuation drill logs required under provincial OHS legislation and COR audits.',
        steps: [
          'Navigate to Compliance -> JHSC & ERP Drills and select "Record JHSC Minutes" to document meeting date, worker and management co-chairs, attendance roster, old business, inspection/incident reviews, and new business.',
          'Add carried-forward Action Items and keep "Automatically create linked CAPA items" enabled so every committee action item is tracked to closure in CAPA / Actions.',
          'Select "Co-Chair Sign-Off" once both worker and management co-chairs approve the minutes, and use "Print" to produce a formal COR audit record.',
          'Switch to the "Emergency Drill Logs" tab and select "Log Emergency Drill" to record drill scenario (Fire, H2S, Medical, Spill, Confined Space Rescue, Severe Weather), personnel count, muster headcount time against target, accountability status, identified gaps (with automatic CAPA creation), and post-drill debrief notes.'
        ]
      }
    ]
  }
];

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'to', 'of', 'in', 'on', 'for', 'and', 'or', 'how', 'do', 'i',
  'can', 'we', 'my', 'what', 'where', 'when', 'with', 'about', 'me', 'get', 'does', 'it', 'be'
]);

/**
 * Retrieves the top matching Operations Manual sections for Safety Andrew.
 */
export function queryOperationsManual(question, limit = 3) {
  const clean = String(question || '').toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').trim();
  if (!clean) return [];

  const tokens = clean
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t));

  const scored = [];
  for (const cat of DOC_CATEGORIES) {
    for (const sub of cat.subcategories) {
      let score = 0;
      const titleLower = sub.title.toLowerCase();
      const overviewLower = sub.overview.toLowerCase();
      const stepsLower = sub.steps.join(' ').toLowerCase();
      const keywordsLower = (sub.keywords || []).join(' ').toLowerCase();

      // Exact phrase match bonus
      if (titleLower.includes(clean)) score += 25;
      if (keywordsLower.includes(clean)) score += 20;
      if (overviewLower.includes(clean)) score += 10;

      for (const tok of tokens) {
        if (titleLower.includes(tok)) score += 8;
        if ((sub.keywords || []).some((k) => k.includes(tok) || tok.includes(k))) score += 7;
        if (overviewLower.includes(tok)) score += 3;
        if (stepsLower.includes(tok)) score += 2;
        if (cat.title.toLowerCase().includes(tok)) score += 2;
      }

      if (score > 0) {
        scored.push({ score, category: cat, section: sub });
      }
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}
