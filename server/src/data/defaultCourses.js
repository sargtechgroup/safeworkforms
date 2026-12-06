/**
 * Turnkey Canadian Industrial Safety LMS Course Library (8 Core Courses)
 * Ready to assign to Workers, Groups, Divisions, or Auto-Onboarding New Hires.
 */
export const CORE_SAFETY_COURSES = [
  {
    title: 'WHMIS 2015 (GHS) Full Safety Certification',
    description:
      'Complete Canadian Workplace Hazardous Materials Information System (WHMIS 2015 / GHS) training covering pictograms, supplier & workplace labels, 16-section SDS, and legal duties.',
    category: 'WHMIS / Chemical Safety',
    passingScore: 80,
    certValidityDays: 1095,
    requirePractical: false,
    autoAssignNewHires: true,
    modules: [
      {
        id: 'whmis_m1',
        title: 'Module 1: WHMIS 2015 & GHS Overview (Video)',
        videoSource: 'youtube',
        videoUrl: 'https://www.youtube.com/watch?v=NRKFc4DMFH0',
        content:
          'WHMIS 2015 aligns Canada with the Globally Harmonized System (GHS). The 3 core pillars are Labels, 16-Section Safety Data Sheets (SDS), and Worker Education & Training.',
        quiz: [
          {
            id: 'whmis_m1_q1',
            question: 'What are the three core elements of WHMIS 2015?',
            options: [
              'Labels, Safety Data Sheets (SDS), and Worker Education & Training',
              'Hard hats, steel-toe boots, and safety glasses',
              'Permits, tailgate meetings, and vehicle inspections',
              'Fire extinguishers, spill kits, and eyewash stations'
            ],
            correctIndex: 0
          }
        ]
      },
      {
        id: 'whmis_m2',
        title: 'Module 2: Hazard Pictograms, Labels & 16-Section SDS',
        videoSource: 'youtube',
        videoUrl: 'https://www.youtube.com/watch?v=j30RtmFYag8',
        content:
          'Standard GHS pictograms use a black symbol inside a red diamond border. Signal words are DANGER (more severe) and WARNING (less severe). Section 4 of an SDS covers First Aid, Section 6 covers Spills, and Section 8 covers required PPE.',
        quiz: [
          {
            id: 'whmis_m2_q1',
            question: 'Which Signal Word indicates the MORE severe hazard on a supplier label?',
            options: ['CAUTION', 'WARNING', 'DANGER', 'NOTICE'],
            correctIndex: 2
          }
        ]
      }
    ],
    finalQuiz: [
      {
        id: 'whmis_fq1',
        question: 'How many standardized sections are in a WHMIS 2015 Safety Data Sheet (SDS)?',
        options: ['8', '12', '16', '20'],
        correctIndex: 2
      },
      {
        id: 'whmis_fq2',
        question: 'Which SDS section lists required Personal Protective Equipment (PPE)?',
        options: ['Section 1', 'Section 4', 'Section 8', 'Section 14'],
        correctIndex: 2
      },
      {
        id: 'whmis_fq3',
        question: 'When is a Workplace Label required?',
        options: [
          'When a chemical is decanted into another container or the supplier label is damaged',
          'Only when shipping chemicals off site',
          'Only for water',
          'Never'
        ],
        correctIndex: 0
      },
      {
        id: 'whmis_fq4',
        question: 'What should you do if you find an unlabelled chemical container on site?',
        options: [
          'Smell it to identify it',
          'Do not use it — isolate and report it to a supervisor immediately',
          'Pour it down the drain',
          'Use it anyway'
        ],
        correctIndex: 1
      }
    ]
  },
  {
    title: 'H2S Awareness & Emergency Response',
    description:
      'Essential Hydrogen Sulfide (H2S) properties, exposure limits (OEL/IDLH), 4-gas monitoring, wind-direction evacuation, and SCBA/SABA rescue fundamentals.',
    category: 'Hazard Awareness',
    passingScore: 80,
    certValidityDays: 1095,
    requirePractical: false,
    autoAssignNewHires: true,
    modules: [
      {
        id: 'h2s_m1',
        title: 'Module 1: Properties & Hazards of H2S Gas',
        videoSource: 'none',
        videoUrl: '',
        content:
          'Hydrogen Sulfide (H2S) is a colourless, flammable, extremely toxic gas heavier than air (vapour density ~1.19), meaning it collects in low-lying areas, sumps, trenches, and tank dykes.\n\n• At low concentrations (~0.01–10 ppm): Rotten-egg odour.\n• At ~100 ppm+: Olfactory fatigue (deadens your sense of smell) — NEVER rely on smell!\n• Alberta OEL Ceiling: 10 ppm. IDLH (Immediately Dangerous to Life or Health): 100 ppm.\n• Always wear a bump-tested personal H2S / 4-gas monitor in the breathing zone.',
        quiz: [
          {
            id: 'h2s_m1_q1',
            question: 'Why must workers NEVER rely on the "rotten egg" smell to detect H2S?',
            options: [
              'H2S smells like fresh paint',
              'High concentrations quickly deaden the sense of smell (olfactory fatigue)',
              'H2S is lighter than air and floats away',
              'Monitors only work outdoors'
            ],
            correctIndex: 1
          }
        ]
      },
      {
        id: 'h2s_m2',
        title: 'Module 2: Alarm Response & Crosswind Evacuation',
        videoSource: 'none',
        videoUrl: '',
        content:
          'If your personal H2S monitor alarms (Low Alarm = 10 ppm, High Alarm = 15 ppm):\n1. Hold your breath and immediately stop work.\n2. Check the windsock and evacuate UPWIND or CROSSWIND to higher ground — NEVER downwind or into low depressions.\n3. Proceed to the designated Safe Briefing / Muster Area.\n4. Sound the alarm and notify the supervisor. NEVER attempt a rescue without SCBA/SABA and trained backup!',
        quiz: []
      }
    ],
    finalQuiz: [
      {
        id: 'h2s_fq1',
        question: 'Where does H2S gas tend to accumulate because it is heavier than air?',
        options: [
          'At the top of tall towers',
          'In low-lying areas, trenches, sumps, and cellars',
          'Only inside heated offices',
          'It evaporates instantly'
        ],
        correctIndex: 1
      },
      {
        id: 'h2s_fq2',
        question: 'In which direction should you evacuate if an H2S alarm sounds?',
        options: [
          'Downwind into a trench',
          'Upwind or crosswind to higher ground and the Muster Area',
          'Straight toward the source to shut the valve without SCBA',
          'Stay put and wait for the odour to fade'
        ],
        correctIndex: 1
      },
      {
        id: 'h2s_fq3',
        question: 'What is required before entering an H2S atmosphere to rescue a downed worker?',
        options: [
          'Holding your breath and running fast',
          'A dust mask',
          'Properly donned SCBA/SABA, trained rescue backup, and emergency response activation',
          'Safety glasses only'
        ],
        correctIndex: 2
      }
    ]
  },
  {
    title: 'Fall Protection & Working at Heights',
    description:
      'Fall arrest vs. fall restraint, 100% tie-off, harness inspection, anchor point strength (5,000 lb / 22.2 kN), fall clearance calculations, and suspension trauma rescue.',
    category: 'Hazard Awareness',
    passingScore: 80,
    certValidityDays: 1095,
    requirePractical: true,
    practicalChecklist: [
      'Correctly inspects full-body harness webbing, D-rings, stitching, and impact indicator',
      'Properly dons and adjusts harness (chest strap mid-chest, snug leg straps)',
      'Identifies certified anchor points and calculates required fall clearance',
      'Demonstrates 100% tie-off and explains rescue plan for suspension trauma'
    ],
    modules: [
      {
        id: 'fp_m1',
        title: 'Module 1: Hierarchy of Fall Protection & 3m Rule',
        videoSource: 'none',
        videoUrl: '',
        content:
          'Fall protection is mandatory whenever working at heights of 3 metres (10 feet) or more, or at any height above an unusual hazard (operating machinery, rebar, open tanks).\n\nHierarchy of Controls:\n1. Elimination (work from ground level)\n2. Passive Fall Prevention (guardrails, hole covers)\n3. Travel Restraint (prevents reaching the edge)\n4. Fall Arrest (full-body harness + shock-absorbing lanyard/SRL + rated anchor)\n5. Rescue Plan (mandatory before work begins — suspension trauma can become fatal within 15 minutes).',
        quiz: []
      },
      {
        id: 'fp_m2',
        title: 'Module 2: Harness Inspection, Anchors & Fall Clearance',
        videoSource: 'none',
        videoUrl: '',
        content:
          '• Inspect harness & lanyard before EVERY use (cuts, burns, frayed stitching, bent D-rings, deployed shock pack).\n• Fall arrest anchor points must support at least 22.2 kN (5,000 lbs) per worker (or 2× max arrest force engineered).\n• Never anchor to conduit, plumbing, guardrails, or unrated piping.\n• Always calculate Total Fall Clearance (Lanyard length + Deceleration 1.2m + Worker height + D-ring shift + Safety factor).',
        quiz: []
      }
    ],
    finalQuiz: [
      {
        id: 'fp_fq1',
        question: 'At what height is fall protection generally mandatory under Canadian OHS regulations?',
        options: ['1 metre', '3 metres (10 feet) or above unusual hazards', '6 metres', '10 metres'],
        correctIndex: 1
      },
      {
        id: 'fp_fq2',
        question: 'What minimum breaking strength is required for a non-engineered fall arrest anchor point?',
        options: ['500 lbs', '1,500 lbs', '5,000 lbs (22.2 kN)', '10,000 lbs'],
        correctIndex: 2
      },
      {
        id: 'fp_fq3',
        question: 'What must you do if a fall arrest harness shows frayed webbing or a deployed impact indicator?',
        options: [
          'Tape it up and finish the shift',
          'Immediately tag it OUT OF SERVICE and remove it from use',
          'Use it for travel restraint only',
          'Wash it in hot water'
        ],
        correctIndex: 1
      }
    ]
  },
  {
    title: 'Confined Space Entry & Atmospheric Monitoring',
    description:
      'Identifying confined spaces, atmospheric hazards (O2, LEL, H2S, CO), entry permits, attendant/safety watch duties, ventilation, and non-entry rescue.',
    category: 'Hazard Awareness',
    passingScore: 80,
    certValidityDays: 1095,
    requirePractical: true,
    practicalChecklist: [
      'Performs pre-entry 4-gas atmospheric testing (top, middle, bottom)',
      'Completes Confined Space Entry Permit & entry/exit log',
      'Demonstrates Safety Watch / Attendant communication & non-entry rescue readiness'
    ],
    modules: [
      {
        id: 'cs_m1',
        title: 'Module 1: Recognizing Confined Spaces & Safe Atmosphere',
        videoSource: 'none',
        videoUrl: '',
        content:
          'A Confined Space is an enclosed or partially enclosed space not designed for continuous human occupancy with restricted entry/exit where hazardous atmospheres or engulfment may develop (tanks, vessels, manholes, deep excavations, silos).\n\nSafe Atmospheric Limits:\n• Oxygen (O2): 19.5% to 23.0%\n• Flammable Gas (LEL): 0% (must be < 10% LEL)\n• Toxic Gases (H2S, CO): Below OEL (0 ppm preferred)\nAlways test TOP, MIDDLE, and BOTTOM before entry and monitor continuously.',
        quiz: []
      },
      {
        id: 'cs_m2',
        title: 'Module 2: Entry Permits, Attendant Duties & Rescue',
        videoSource: 'none',
        videoUrl: '',
        content:
          '• No entry without an approved Confined Space Entry Permit, LOTO isolation/blinding, and a written Rescue Plan.\n• A dedicated Confined Space Attendant (Safety Watch) must remain outside at the entry point at all times, maintain continuous communication, log entrants in/out, and NEVER enter the space to attempt a rescue.',
        quiz: []
      }
    ],
    finalQuiz: [
      {
        id: 'cs_fq1',
        question: 'What is the safe Oxygen (O2) concentration range for confined space entry?',
        options: ['10% – 15%', '19.5% – 23.0%', '25% – 30%', 'Any level above 5%'],
        correctIndex: 1
      },
      {
        id: 'cs_fq2',
        question: 'Should a Confined Space Attendant enter the space immediately if an entrant collapses?',
        options: [
          'Yes, jump in right away',
          'No — summon rescue, initiate non-entry retrieval, and never enter without rescue gear & backup',
          'Only if they hold their breath',
          'Leave the site to find a phone'
        ],
        correctIndex: 1
      }
    ]
  },
  {
    title: 'TDG — Transportation of Dangerous Goods',
    description:
      'Canadian TDG Act & Regulations: 9 hazard classes, shipping documents, safety marks & placards, means of containment, and ERAP / spill reporting.',
    category: 'WHMIS / Chemical Safety',
    passingScore: 80,
    certValidityDays: 1095,
    requirePractical: false,
    modules: [
      {
        id: 'tdg_m1',
        title: 'Module 1: 9 TDG Classes, Shipping Documents & Placards',
        videoSource: 'none',
        videoUrl: '',
        content:
          'TDG regulates the handling, offering for transport, and transporting of dangerous goods in Canada across 9 classes (Class 1 Explosives, Class 2 Gases, Class 3 Flammable Liquids, Class 4 Flammable Solids, Class 5 Oxidizers, Class 6 Toxic/Infectious, Class 7 Radioactive, Class 8 Corrosives, Class 9 Miscellaneous).\n\nShipping Documents must be kept within immediate reach of the driver (door pocket or passenger seat) and list: UN Number, Shipping Name, Primary Class, Packing Group, Quantity, 24-hour Emergency Number, and ERAP # if applicable.',
        quiz: []
      }
    ],
    finalQuiz: [
      {
        id: 'tdg_fq1',
        question: 'Where must TDG shipping documents be kept while transporting dangerous goods in a truck?',
        options: [
          'Locked in the toolbox in the truck bed',
          'Within immediate reach of the driver (e.g., driver door pocket)',
          'At the head office only',
          'Under the spare tire'
        ],
        correctIndex: 1
      },
      {
        id: 'tdg_fq2',
        question: 'Which TDG Class covers Flammable Liquids such as diesel, gasoline, and methanol?',
        options: ['Class 1', 'Class 2', 'Class 3', 'Class 8'],
        correctIndex: 2
      }
    ]
  },
  {
    title: 'Lockout / Tagout (LOTO) & Zero Energy Verification',
    description:
      'Controlling hazardous energy (electrical, hydraulic, pneumatic, thermal, gravity), personal locks & tags, group lockboxes, and Try-Test zero-energy verification.',
    category: 'Equipment & Fleet',
    passingScore: 80,
    certValidityDays: 1095,
    requirePractical: true,
    practicalChecklist: [
      'Identifies all energy sources (electrical, hydraulic, pneumatic, gravity, stored pressure)',
      'Applies personal lock & completed tag to isolation point / group lockbox',
      'Performs "Try-Test" zero-energy verification before starting work'
    ],
    modules: [
      {
        id: 'loto_m1',
        title: 'Module 1: 7 Steps of Lockout / Tagout & Zero Energy',
        videoSource: 'none',
        videoUrl: '',
        content:
          '1. Notify affected personnel & identify all energy sources.\n2. Shut down equipment normally.\n3. Isolate all energy sources (breakers, valves, blinds).\n4. Apply YOUR OWN personal lock and signed danger tag (One Worker = One Lock = One Key).\n5. Release or block stored energy (bleed pressure, block suspended loads, drain lines).\n6. VERIFY ZERO ENERGY ("Try-Test" start controls & voltage test).\n7. Perform work safely; only the person who placed a lock may remove it.',
        quiz: []
      }
    ],
    finalQuiz: [
      {
        id: 'loto_fq1',
        question: 'Who is allowed to remove a worker\'s personal lockout padlock?',
        options: [
          'Any coworker on the next shift',
          'Only the worker who applied the lock (unless formal abandoned-lock supervisor procedure is followed)',
          'Anyone with bolt cutters',
          'The equipment operator'
        ],
        correctIndex: 1
      },
      {
        id: 'loto_fq2',
        question: 'What is the most critical step after applying locks and bleeding stored energy?',
        options: [
          'Take a break',
          'Verify Zero Energy ("Try-Test" controls / test for dead)',
          'Remove the danger tag',
          'Skip testing to save time'
        ],
        correctIndex: 1
      }
    ]
  },
  {
    title: 'Ground Disturbance & Buried Utility Protection',
    description:
      'Utility locates (One-Call / Click Before You Dig), hand-exposure zones, hydrovac daylighting, trench shoring/sloping, and buried line strike response.',
    category: 'Hazard Awareness',
    passingScore: 80,
    certValidityDays: 1095,
    requirePractical: false,
    modules: [
      {
        id: 'gd_m1',
        title: 'Module 1: Utility Locates, Hand-Expose Zones & Trenching',
        videoSource: 'none',
        videoUrl: '',
        content:
          'Before any ground disturbance (digging, trenching, augering, driving stakes/piles):\n• Obtain current buried facility locates (Utility Safety Partners / One-Call) and review crossings.\n• Respect the Hand-Expose / Hydrovac Zone around marked underground lines — NO mechanical excavation within the hand-expose zone until the line is visually daylighted.\n• Trenches deeper than 1.2 metres (4 feet) require proper sloping, shoring, or a trench box, plus safe ladder egress within 8 metres.',
        quiz: []
      }
    ],
    finalQuiz: [
      {
        id: 'gd_fq1',
        question: 'What must be completed before using mechanical excavation near a marked buried pipeline or cable?',
        options: [
          'Dig fast with an excavator bucket',
          'Visually expose (daylight) the utility by hand digging or hydrovac',
          'Guess the depth from old drawings',
          'Turn off the excavator backup alarm'
        ],
        correctIndex: 1
      },
      {
        id: 'gd_fq2',
        question: 'At what trench depth is protective sloping, shoring, or a trench box typically required?',
        options: ['0.3 metres', '1.2 metres (4 feet)', '4 metres', '10 metres'],
        correctIndex: 1
      }
    ]
  },
  {
    title: 'Workplace Violence & Harassment Prevention',
    description:
      'Recognizing and preventing workplace harassment, bullying, and violence under Canadian OHS law; respectful workplace standards and confidential reporting procedures.',
    category: 'Leadership & Compliance',
    passingScore: 80,
    certValidityDays: 1095,
    requirePractical: false,
    autoAssignNewHires: true,
    modules: [
      {
        id: 'wv_m1',
        title: 'Module 1: Respectful Workplace, Reporting & Non-Retaliation',
        videoSource: 'none',
        videoUrl: '',
        content:
          'Every worker has the legal right to a workplace free from harassment, bullying, discrimination, and violence.\n\n• Harassment includes any single or repeated objectionable conduct, comment, or display that demeans, belittles, or causes humiliation.\n• Violence includes threatened, attempted, or actual physical force.\n• Reporting: Report incidents immediately to your supervisor, Safety Officer, or HR. All reports are investigated confidentially with zero tolerance for retaliation.',
        quiz: []
      }
    ],
    finalQuiz: [
      {
        id: 'wv_fq1',
        question: 'Can a single severe incident count as workplace harassment or violence?',
        options: [
          'No, it must happen 5 times',
          'Yes — a single serious incident or repeated conduct can constitute harassment/violence',
          'Only if it happens off site',
          'Only if a customer witnesses it'
        ],
        correctIndex: 1
      },
      {
        id: 'wv_fq2',
        question: 'Is retaliation permitted against a worker who reports harassment in good faith?',
        options: [
          'Yes',
          'No — retaliation is strictly prohibited by law and company policy',
          'Only during probation',
          'Only by management'
        ],
        correctIndex: 1
      }
    ]
  }
];
