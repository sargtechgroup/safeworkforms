/**
 * Enterprise Legal, Privacy, Information Security & Data Governance Policies
 * Aligned with Canadian PIPEDA, Alberta PIPA, BC PIPA, Provincial Electronic
 * Transactions Acts, OHS/COR Record Retention, and SOC 2 Trust Services Criteria.
 */

export const POLICY_METADATA = {
  platformName: 'SafetyDocs Enterprise',
  effectiveDate: 'January 1, 2026',
  lastUpdated: 'December 7, 2026',
  version: '2.0',
  jurisdiction: 'Canada (Federal PIPEDA, Alberta PIPA, BC PIPA, Provincial OHS)',
  privacyContact: 'privacy@safetydocs.enterprise',
  securityContact: 'security@safetydocs.enterprise',
  copyrightHolder: 'Sarg Tech Group / SafetyDocs Enterprise',
  copyrightYear: new Date().getFullYear()
};

export const LEGAL_POLICIES = [
  {
    id: 'privacy-policy',
    number: '1',
    shortTitle: 'Privacy Policy',
    title: '1. Privacy Policy (PIPEDA & Provincial PIPA)',
    summary:
      'Governs how personal information of workers, supervisors, contractors, and client representatives is collected, used, safeguarded, retained, and disclosed.',
    sections: [
      {
        heading: '1.1 Scope & Regulatory Alignment',
        body: [
          'SafetyDocs Enterprise ("the Platform") is committed to protecting the privacy and personal information of all users in accordance with Canada\'s Personal Information Protection and Electronic Documents Act (PIPEDA), the Alberta Personal Information Protection Act (PIPA), the British Columbia PIPA, and applicable provincial occupational health and safety (OHS) regulations.',
          'Each subscribing organization ("Customer") acts as the Data Controller for its workforce safety records. SafetyDocs acts as the Data Processor, processing personal information strictly to deliver occupational health, safety, training, and compliance services.'
        ]
      },
      {
        heading: '1.2 Categories of Personal Information Collected',
        bullets: [
          'Identity & Employment Profile: Full name, work email address, telephone number, job title, trade division, crew assignment, and optional profile identification photograph.',
          'Emergency Contact Details: Designated emergency contact name and telephone number used strictly during workplace medical or safety emergencies.',
          'Safety Qualifications & Training Records: Certification numbers, issuing bodies, issue and expiry dates, uploaded ticket scans, LMS quiz results, and digital completion certificates.',
          'Safety Submissions & Electronic Signatures: Signed FLHAs, tailgate meetings, equipment inspections, work permits, JHSC minutes, incident/near-miss reports, and cryptographic signature images.',
          'Location & Field Telemetry (GPS): Latitude/longitude coordinates captured ONLY when a user explicitly activates Site Check-In, Journey Management / Lone Worker Check-In, Emergency SOS, or Incident Scene Mapping.',
          'Technical & Audit Metadata: IP address, timestamp, browser session metadata, and SHA-256 hash-chained activity audit logs required for SOC 2 compliance and legal non-repudiation.'
        ]
      },
      {
        heading: '1.3 Purpose of Collection & Use',
        bullets: [
          'Fulfilling statutory occupational health and safety obligations, COR / SECOR audit readiness, and prime-contractor pre-qualification (ISNetworld, Avetta, ComplyWorks).',
          'Verifying worker competencies, issuing expiring certification alerts, and generating verifiable QR Safety Passports.',
          'Protecting lone workers and remote field drivers through timed safety check-ins and emergency SOS escalation.',
          'Investigating workplace incidents, tracking Corrective and Preventive Actions (CAPA), and calculating standardized Canadian safety metrics (TRIF, LTIF, Severity, MVI).',
          'Maintaining platform security, preventing unauthorized access, and preserving tamper-evident audit trails.'
        ]
      },
      {
        heading: '1.4 Protection of Sensitive & Medical Information',
        body: [
          'Sensitive personal information — including injury descriptions, WCB recordability flags, and Drug & Alcohol site-access clearance status — is strictly access-controlled via Role-Based Access Control (RBAC). Public Worker QR Passports display ONLY verification status, worker name/photo, and active certification validity; private medical details, home addresses, and incident reports are never exposed publicly.'
        ]
      },
      {
        heading: '1.5 Disclosure & Third-Party Access',
        body: [
          'Personal information is never sold, rented, or used for advertising. Information is disclosed only: (a) to authorized personnel within the user\'s employing organization; (b) to prime contractors or regulatory auditors (WCB, OHS, COR auditors) when explicitly exported or shared by an authorized Customer Administrator; (c) to emergency responders during an active SOS or muster event; or (d) where required by Canadian law or court order.'
        ]
      },
      {
        heading: '1.6 Individual Rights (Access, Correction & Inquiries)',
        body: [
          'Workers may view their own profile, certifications, training certificates, and compliance reports directly inside the Platform at any time. Requests to correct inaccurate personal information or inquire about privacy practices may be directed to your employer\'s Safety/Privacy Officer or to our Privacy Office at privacy@safetydocs.enterprise.'
        ]
      }
    ]
  },
  {
    id: 'information-security',
    number: '2',
    shortTitle: 'Information Security Policy',
    title: '2. Information Security Policy (SOC 2 Aligned)',
    summary:
      'Establishes technical, administrative, and operational security controls protecting the confidentiality, integrity, and availability of all platform data.',
    sections: [
      {
        heading: '2.1 Multi-Tenant Isolation & Access Control (CC6.1)',
        bullets: [
          'Strict Tenant Isolation: All database queries and file records are logically partitioned by unique company tenant identifiers (company_id and tenant UUID) to prevent cross-company data exposure.',
          'Role-Based Access Control (RBAC): Granular least-privilege roles (Corporate Admin, Safety Officer, Division Manager, Client Auditor, Field Technician) restrict administrative, audit, and modification capabilities.',
          'Division Scoping: Documents, folders, forms, and workers may be scoped to specific trade divisions so users access only operationally relevant records.'
        ]
      },
      {
        heading: '2.2 Authentication, MFA & Session Governance',
        bullets: [
          'Password Cryptography: All passwords are hashed using adaptive bcrypt hashing; plaintext credentials are never stored or logged.',
          'Password Strength & Lockout: Minimum 8-character complexity (uppercase, lowercase, numeric) with automatic 15-minute account lockout after 5 consecutive failed login attempts.',
          'Multi-Factor Authentication (MFA): RFC 6238 TOTP Authenticator App MFA (Google Authenticator / Microsoft Authenticator) is supported for all accounts and strongly recommended for Administrators and Safety Officers.',
          'Idle Timeout & Instant Revocation: Automated idle session timeout protects shared field tablets, and Administrators can immediately revoke all active device sessions via Force-Logout (token version invalidation).'
        ]
      },
      {
        heading: '2.3 Cryptographic Audit Logging & Integrity (CC7.2)',
        body: [
          'All security-relevant and compliance-critical events (authentication, lockouts, MFA changes, session revocations, form submissions, document sign-offs, CAPA updates, JHSC sign-offs, and audit exports) are recorded in an append-only Activity Log secured with a SHA-256 cryptographic hash chain. Administrators and external auditors can verify chain integrity at any time under Compliance -> Enterprise & BI.'
        ]
      },
      {
        heading: '2.4 Network, Transport & Application Hardening',
        bullets: [
          'Strict HTTP Security Headers: Content-Security-Policy (CSP), HSTS, X-Content-Type-Options (nosniff), X-Frame-Options (SAMEORIGIN), and Referrer-Policy enforced on all responses.',
          'Rate Limiting: Sliding-window rate limiters protect authentication endpoints against brute-force attacks and general API endpoints against abuse.',
          'Transport Encryption: Production deployments must enforce HTTPS/TLS 1.2+ for all web, API, and database communications.'
        ]
      },
      {
        heading: '2.5 Security Incident & Breach Notification',
        body: [
          'Suspected security incidents or unauthorized disclosures must be reported immediately to security@safetydocs.enterprise. In the event of a confirmed breach involving a real risk of significant harm (RROSH) under PIPEDA / Alberta PIPA, affected Customers will be notified promptly with scope, root cause, containment actions, and regulatory reporting support.'
        ]
      }
    ]
  },
  {
    id: 'data-retention',
    number: '3',
    shortTitle: 'Data Retention & Legal Hold',
    title: '3. Data Retention, Archival & Legal Hold Policy',
    summary:
      'Defines statutory retention periods for Canadian OHS, WCB, and COR safety records, archival procedures, and legal hold protections.',
    sections: [
      {
        heading: '3.1 Minimum Retention Schedule (Canadian OHS & COR Standards)',
        bullets: [
          'Daily Field Forms (FLHAs, Tailgate Meetings, Vehicle Pre-Trips, Equipment Inspections): Minimum 3 to 7 years (aligned with provincial OHS and prime contractor audit lookbacks).',
          'Incident Reports, 5-Whys Investigations, WCB Claims & Corrective Actions (CAPA): Minimum 7 to 10 years following case closure.',
          'JHSC Meeting Minutes & Emergency Response / Evacuation Drill Logs: Minimum 5 to 7 years for COR / OHS inspection verification.',
          'Worker Training LMS Records, Exam Attempts & Safety Certifications: Duration of employment plus 7 years.',
          'WHMIS / Chemical Exposure & Safety Data Sheet (SDS) Archives: Up to 30 years where required for occupational exposure monitoring under provincial OHS legislation.',
          'SHA-256 Security & Activity Audit Logs: Minimum 7 years to satisfy SOC 2 and legal discovery requirements.'
        ]
      },
      {
        heading: '3.2 Legal Hold & Litigation Preservation',
        body: [
          'When an incident involves a serious injury, fatality, regulatory stop-work order, environmental spill, or anticipated litigation, Customer Administrators must place affected records under Legal Hold. Records subject to a Legal Hold may not be altered, deleted, or purged until formal written release is issued by legal counsel.'
        ]
      },
      {
        heading: '3.3 Account Offboarding & Data Export',
        body: [
          'Upon contract termination, Customers retain full ownership of their records and may export complete Client Audit Packages (JSON, CSV, and stamped PDF dossiers) prior to scheduled account decommissioning and secure data erasure.'
        ]
      }
    ]
  },
  {
    id: 'acceptable-use',
    number: '4',
    shortTitle: 'Acceptable Use Policy',
    title: '4. Acceptable Use Policy (AUP)',
    summary:
      'Outlines mandatory standards of conduct for all employees, supervisors, and subcontractors using the SafetyDocs platform.',
    sections: [
      {
        heading: '4.1 Authorized Use & Integrity of Safety Records',
        bullets: [
          'Account Integrity: Users must never share login credentials, bypass MFA, or sign safety documents, JHAs, SWPs, or permits under another person\'s identity.',
          'Truthful Reporting: Falsifying atmospheric gas monitor readings, bump tests, equipment inspections, training exams, or incident facts is strictly prohibited and may constitute a violation of provincial OHS law.',
          'Proper Use of Emergency Tools: Emergency Muster, Lone Worker Check-In, and SOS Panic alerts must be used responsibly for genuine operational monitoring or authorized drills.',
          'Prohibited Technical Conduct: Users may not attempt to probe, bypass access controls, scrape unauthorized tenant data, upload malware, or interfere with platform availability.'
        ]
      },
      {
        heading: '4.2 Shared Field Devices & Tablets',
        body: [
          'When using a shared truck tablet or site kiosk, workers must verify the active logged-in account before submitting records and log out upon completing their shift. Multi-signer forms (FLHAs, Tailgate Meetings) must use the built-in multi-signature capture so each worker signs under their own name.'
        ]
      }
    ]
  },
  {
    id: 'terms-esignature',
    number: '5',
    shortTitle: 'Terms & E-Signature Disclosure',
    title: '5. Terms of Service & Electronic Signature Disclosure',
    summary:
      'Establishes platform usage terms, customer data ownership, and legal validity of electronic safety signatures under Canadian law.',
    sections: [
      {
        heading: '5.1 Electronic Signature Legal Validity',
        body: [
          'Pursuant to Canada\'s Personal Information Protection and Electronic Documents Act (Part 2), the Alberta Electronic Transactions Act (ETA), the Ontario Electronic Commerce Act, and equivalent provincial statutes, electronic signatures affixed within SafetyDocs — including finger/stylus signatures on FLHAs, JHA/SWP reviews, work permits, training attestations, and JHSC minutes — carry the same legal weight and enforceability as handwritten ink signatures.',
          'Each electronic signature is permanently bound to the signer\'s name, timestamp, IP address (where applicable), and immutable PDF document output.'
        ]
      },
      {
        heading: '5.2 Customer Data Ownership',
        body: [
          'The subscribing Customer retains 100% ownership and intellectual property rights over all uploaded safety manuals, JSAs, SWPs, custom forms, completed submissions, photographs, incident diagrams, and compliance reports stored in the Platform.'
        ]
      },
      {
        heading: '5.3 Operational Safety Disclaimer',
        body: [
          'SafetyDocs is a digital safety management and documentation platform designed to assist organizations in administering their Health, Safety, and Environment (HSE) programs. The Platform does not replace qualified field supervision, certified emergency response services (911), physical Lockout/Tagout hardware, calibrated gas detection instruments, or legal/OHS professional advice.'
        ]
      }
    ]
  },
  {
    id: 'subprocessors-dpa',
    number: '6',
    shortTitle: 'Sub-Processors & DPA',
    title: '6. Sub-Processors & Data Processing Addendum (DPA) Summary',
    summary:
      'Transparent disclosure of external infrastructure and service integrations used to deliver platform functionality.',
    sections: [
      {
        heading: '6.1 Authorized Infrastructure & Optional Services',
        bullets: [
          'Database & Application Hosting: Managed MySQL relational database and application server hosting Customer tenant records and encrypted session state.',
          'Mapping & Geocoding Services (Incident Map Diagrams): OpenStreetMap tile servers, Esri World Imagery satellite tiles, and OpenStreetMap Nominatim address lookup (used only when an investigator opens the Incident Map Diagram tool).',
          'Transactional Email Relay (Customer-Configured SMTP): Customer-configured SMTP / SendGrid / Microsoft 365 / AWS SES relay used strictly to dispatch critical incident alerts, compliance reports, and expiring certification digests.',
          'Embedded Training Video Streaming: Optional YouTube embedded instructional safety videos (e.g., WorkSafeBC WHMIS modules) where enabled by the Customer.',
          'QR Code Rendering: Public verification QR codes for Worker Safety Passports, Equipment Pre-Use Stickers, and WHMIS/SDS Binders.'
        ]
      },
      {
        heading: '6.2 Data Processing Commitments',
        body: [
          'SafetyDocs processes personal data solely on documented instructions from the Customer, maintains strict confidentiality obligations for all authorized personnel, assists Customers in responding to privacy and regulatory audit requests, and provides verifiable SOC 2 technical controls evidence upon request.'
        ]
      }
    ]
  },
  {
    id: 'copyright-ip',
    number: '7',
    shortTitle: 'Copyright & IP Notice',
    title: '7. Copyright & Intellectual Property Notice',
    summary:
      'Protects the proprietary software, interface design, training courseware, and documentation of SafetyDocs Enterprise while reaffirming Customer ownership of uploaded records.',
    sections: [
      {
        heading: '7.1 Platform Copyright & Ownership',
        body: [
          `© ${new Date().getFullYear()} Sarg Tech Group / SafetyDocs Enterprise. All rights reserved.`,
          'All software source code, user interface layouts, workflows, PDF generation engines, training LMS modules, Operations Manual documentation, graphics, and trademarks comprising the SafetyDocs Enterprise platform are the exclusive intellectual property of Sarg Tech Group and are protected under the Copyright Act (Canada) and international intellectual property treaties.'
        ]
      },
      {
        heading: '7.2 Permitted License & Restrictions',
        bullets: [
          'Active subscribing organizations are granted a limited, non-exclusive, non-transferable license to use the Platform for internal workplace health, safety, and compliance operations.',
          'Unauthorized copying, redistribution, resale, reverse engineering, scraping, or derivative publication of the Platform or its turnkey training courseware without prior written permission is strictly prohibited.'
        ]
      },
      {
        heading: '7.3 Customer Records & Third-Party Trademarks',
        body: [
          'Subscribing Customers retain full copyright and ownership over their own uploaded company logos, safety manuals, JSAs, SWPs, photographs, and completed safety records. All third-party trademarks (including COR, WHMIS, TDG, CSA, ISNetworld, Avetta, and OpenStreetMap) belong to their respective owners and are referenced strictly for compliance and identification purposes.'
        ]
      }
    ]
  }
];
