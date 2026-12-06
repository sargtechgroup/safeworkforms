/**
 * Comprehensive Turnkey Canadian Industrial Safety LMS Course Library (8 Core Courses)
 * Aligned with Canadian OHS Legislation, CSA Standards, Transport Canada TDG,
 * WHMIS 2015 (GHS), and COR Audit Requirements.
 */
export const CORE_SAFETY_COURSES = [
  // =========================================================================
  // 1. WHMIS 2015 (GHS)
  // =========================================================================
  {
    title: 'WHMIS 2015 (GHS) Full Safety Certification',
    description:
      'Comprehensive Canadian Workplace Hazardous Materials Information System (WHMIS 2015 / GHS) certification covering legal duties, hazard classes and pictograms, supplier and workplace labels, 16-section Safety Data Sheets (SDS), safe handling, and spill response.',
    category: 'WHMIS / Chemical Safety',
    passingScore: 80,
    certValidityDays: 1095,
    requirePractical: false,
    autoAssignNewHires: true,
    modules: [
      {
        id: 'whmis_m1',
        title: 'Module 1: WHMIS 2015 Legal Framework & Core Pillars',
        videoSource: 'youtube',
        videoUrl: 'https://www.youtube.com/watch?v=NRKFc4DMFH0',
        content: `## Purpose & Canadian Legal Framework
WHMIS 2015 (Workplace Hazardous Materials Information System) is Canada's national hazard communication standard, aligned with the international Globally Harmonized System (GHS) of Classification and Labelling of Chemicals. It is enforced federally under the Hazardous Products Act (HPA) and Hazardous Products Regulations (HPR), and provincially/territorially under each jurisdiction's Occupational Health and Safety (OHS) regulations.

## The Three Core Pillars of WHMIS 2015
1. Standardized Labels — Supplier Labels and Workplace Labels that provide immediate, point-of-use hazard warnings.
2. 16-Section Safety Data Sheets (SDS) — Detailed technical safety, toxicological, handling, PPE, and emergency response documentation.
3. Worker Education and Site-Specific Training — General WHMIS knowledge plus site-specific instruction on the exact chemicals used at your worksite.

## Shared Legal Responsibilities
• Suppliers (Manufacturers / Importers / Distributors): Must classify hazardous products, apply compliant bilingual Supplier Labels, and provide accurate 16-section SDSs upon sale or import.
• Employers: Must ensure all hazardous products are properly labelled, maintain current accessible SDSs for all workers on every shift, provide both general and site-specific training, and review the WHMIS program annually with the JHSC.
• Workers: Must participate in WHMIS training, read labels and SDSs before using any product, wear required PPE, never use unlabelled containers, and report damaged labels, missing SDSs, or spills immediately.

REGULATORY: Under Canadian OHS law, workers have three fundamental rights: the Right to Know about workplace hazards (WHMIS), the Right to Participate in health and safety, and the Right to Refuse unsafe work.`,
        quiz: [
          {
            id: 'whmis_m1_q1',
            question: 'What are the three core pillars of WHMIS 2015?',
            options: [
              'Labels, 16-Section Safety Data Sheets (SDS), and Worker Education & Training',
              'Hard hats, steel-toe boots, and safety glasses',
              'Permits, tailgate meetings, and vehicle inspections',
              'Fire extinguishers, spill kits, and eyewash stations'
            ],
            correctIndex: 0
          },
          {
            id: 'whmis_m1_q2',
            question: 'Who is legally responsible for maintaining accessible SDSs and providing site-specific chemical training at the worksite?',
            options: [
              'Transport Canada only',
              'The Employer',
              'The delivery truck driver',
              'Individual workers on their own time'
            ],
            correctIndex: 1
          }
        ]
      },
      {
        id: 'whmis_m2',
        title: 'Module 2: Hazard Groups, Classes & GHS Pictograms',
        videoSource: 'youtube',
        videoUrl: 'https://www.youtube.com/watch?v=j30RtmFYag8',
        content: `## Two Main Hazard Groups
WHMIS 2015 classifies hazardous products into two primary groups (plus Environmental Hazards):
• Physical Hazards (19 classes): Based on physical or chemical properties such as flammability, reactivity, corrosivity to metals, or compressed gas pressure.
• Health Hazards (12 classes): Based on the ability of a substance to cause adverse health effects — acute toxicity, skin/eye corrosion, respiratory sensitization, carcinogenicity, or organ toxicity.

## Hazard Categories (Severity Ranking)
Within each hazard class, numerical Categories indicate severity. Category 1 is ALWAYS the most severe hazard; higher numbers (Category 2, 3, 4) indicate progressively lower severity.

## The 10 WHMIS 2015 Pictograms (Red Diamond Border, Black Symbol)
• Flame: Flammables, pyrophorics, self-heating, emits flammable gas, self-reactives, organic peroxides.
• Flame Over Circle: Oxidizers (gases, liquids, solids) — intensify fires even without air.
• Gas Cylinder: Gases under pressure (compressed, liquefied, refrigerated, dissolved) — rupture/projectile hazard.
• Corrosion: Skin corrosion/burns, serious eye damage, or corrosive to metals.
• Exploding Bomb: Self-reactives and organic peroxides (explosion/reactivity hazard).
• Skull and Crossbones: Acute toxicity (fatal or toxic from short-term exposure via ingestion, skin, or inhalation).
• Health Hazard (Silhouette): Carcinogens, mutagens, reproductive toxicity, respiratory sensitizers, target organ toxicity, aspiration hazard.
• Exclamation Mark: Less severe health hazards (skin/eye irritation, skin sensitization, acute toxicity Cat 4, narcotic effects).
• Biohazardous Infectious Materials (Black Circle): Organisms or toxins causing disease in humans or animals (retained uniquely in Canada).
• Environment (Dead Tree & Fish): Aquatic toxicity (optional in WHMIS, common on GHS labels).

CRITICAL: Signal Words indicate relative severity — "DANGER" is used for MORE severe hazards; "WARNING" is used for LESS severe hazards. Only one signal word appears on a label.`,
        quiz: [
          {
            id: 'whmis_m2_q1',
            question: 'Within a WHMIS 2015 hazard class, which Category represents the MOST severe hazard?',
            options: ['Category 4', 'Category 3', 'Category 2', 'Category 1'],
            correctIndex: 3
          },
          {
            id: 'whmis_m2_q2',
            question: 'Which Signal Word indicates the MORE severe hazard on a WHMIS supplier label?',
            options: ['CAUTION', 'WARNING', 'DANGER', 'NOTICE'],
            correctIndex: 2
          }
        ]
      },
      {
        id: 'whmis_m3',
        title: 'Module 3: Supplier Labels, Workplace Labels & Decanted Containers',
        videoSource: 'none',
        videoUrl: '',
        content: `## Supplier Labels (6 Mandatory Elements)
Every hazardous product received from a supplier must carry a bilingual (English and French) Supplier Label with a hatched border or clear visual separation containing:
1. Product Identifier — Exact chemical name, trade name, or code matching Section 1 of the SDS.
2. Initial Supplier Identifier — Name, address, and telephone number of the Canadian manufacturer or importer.
3. Pictogram(s) — Appropriate hazard symbol(s) inside red diamond borders.
4. Signal Word — "DANGER" or "WARNING".
5. Hazard Statement(s) — Standardized phrase describing the nature of the hazard (e.g., "Highly flammable liquid and vapour").
6. Precautionary Statement(s) — Prevention, response, storage, and disposal instructions.

## Workplace Labels (3 Mandatory Elements)
A Workplace Label must be applied whenever:
• A hazardous product is decanted (poured/transferred) from a supplier container into a secondary container (spray bottle, jerry can, pail).
• A supplier label becomes damaged, torn, faded, or illegible.
• A hazardous product is produced on site for workplace use.

A Workplace Label must clearly display:
1. Product Identifier (matching the SDS).
2. Safe Handling Precautions (required PPE, ventilation, ignition controls — may use pictograms).
3. Reference to the SDS (e.g., "See SDS in WHMIS Binder / SafetyDocs").

## Decanted Container Immediate-Use Exception
A Workplace Label is not required ONLY if ALL three conditions are met: the product is poured into a portable container, it remains under the exclusive direct control of the worker who poured it, and it is completely used up during that same shift.

CRITICAL: NEVER use an unlabelled chemical container. Never smell, taste, or guess the contents. Isolate the container, tag it "DO NOT USE — UNLABELLED", and report it to your supervisor immediately.`,
        quiz: [
          {
            id: 'whmis_m3_q1',
            question: 'What three items are mandatory on a WHMIS Workplace Label?',
            options: [
              'Product identifier, safe handling precautions, and a reference to the SDS',
              'Company logo, purchase price, and shift date',
              'Worker name, truck number, and expiry date',
              'Supplier phone number, CAS number, and barcode'
            ],
            correctIndex: 0
          },
          {
            id: 'whmis_m3_q2',
            question: 'When must a Workplace Label be applied to a chemical container?',
            options: [
              'Only when shipping chemicals across provincial borders',
              'When decanted into another container, produced on site, or when the supplier label is damaged/illegible',
              'Only for containers larger than 200 litres',
              'Never — supplier labels are optional'
            ],
            correctIndex: 1
          }
        ]
      },
      {
        id: 'whmis_m4',
        title: 'Module 4: Navigating the 16-Section Safety Data Sheet (SDS)',
        videoSource: 'none',
        videoUrl: '',
        content: `## Purpose & Accessibility of Safety Data Sheets
An SDS provides comprehensive technical hazard and emergency information. Under WHMIS 2015, SDSs no longer expire automatically every 3 years — instead, suppliers must update them within 90 days whenever significant new hazard data becomes available. Employers must ensure workers can access the SDS immediately on all shifts (paper binder or electronic kiosk/QR code with backup).

## Standard 16-Section SDS Structure
• Section 1 — Identification: Product name, recommended use, supplier contact, 24-hour emergency phone.
• Section 2 — Hazard Identification: Classification, pictograms, signal word, hazard & precautionary statements.
• Section 3 — Composition / Ingredients: Chemical names, CAS numbers, concentration ranges.
• Section 4 — First-Aid Measures: Immediate actions for inhalation, skin/eye contact, ingestion; symptoms.
• Section 5 — Fire-Fighting Measures: Suitable extinguishing media (foam, CO2, dry chem), hazardous combustion products.
• Section 6 — Accidental Release Measures: Containment, spill kits, evacuation distances, clean-up methods.
• Section 7 — Handling and Storage: Safe transfer, grounding/bonding, temperature limits, incompatible storage.
• Section 8 — Exposure Controls / Personal Protection: Occupational Exposure Limits (OELs), ventilation, exact PPE (glove material, respirator cartridge, eyewear).
• Section 9 — Physical and Chemical Properties: Flash point, pH, vapour density, LEL/UEL, boiling point.
• Section 10 — Stability and Reactivity: Conditions to avoid, incompatible materials (e.g., acids + bleach = chlorine gas).
• Section 11 — Toxicological Information: Routes of entry, acute/chronic effects, LD50/LC50.
• Sections 12–15 — Ecological, Disposal, Transport (TDG), Regulatory (non-mandatory in Canada under HPR, often populated).
• Section 16 — Other Information: Revision date and preparation notes.

FIELD RULE: Before working with any unfamiliar chemical, check Sections 2 (Hazards), 4 (First Aid), 6 (Spills), 7 (Storage), and 8 (Required PPE).`,
        quiz: [
          {
            id: 'whmis_m4_q1',
            question: 'Which SDS section specifies Occupational Exposure Limits (OELs) and required Personal Protective Equipment (PPE)?',
            options: ['Section 1', 'Section 4', 'Section 8', 'Section 14'],
            correctIndex: 2
          },
          {
            id: 'whmis_m4_q2',
            question: 'Where in an SDS do you find Flash Point, pH, Vapour Density, and Lower Explosive Limit (LEL)?',
            options: ['Section 3', 'Section 6', 'Section 9', 'Section 16'],
            correctIndex: 2
          }
        ]
      },
      {
        id: 'whmis_m5',
        title: 'Module 5: Safe Chemical Handling, Storage & Spill Response',
        videoSource: 'none',
        videoUrl: '',
        content: `## Routes of Chemical Entry into the Body
1. Inhalation (most common industrial route — vapours, gases, mists, dusts).
2. Skin & Eye Absorption (solvents, corrosives, caustics penetrating skin or splashing eyes).
3. Ingestion (contaminated hands, eating/drinking/smoking in chemical work areas).
4. Injection (high-pressure hydraulic/grease guns, contaminated sharps).

## Hierarchy of Controls for Chemical Hazards
1. Elimination / Substitution: Replace a toxic solvent with a non-toxic water-based alternative.
2. Engineering Controls: Local exhaust ventilation (LEV), fume hoods, closed transfer systems, secondary containment dykes.
3. Administrative Controls: Safe work procedures, chemical inventory limits, rotation, signage, WHMIS training.
4. Personal Protective Equipment (PPE): Last line of defense — chemical-specific gloves (nitrile, neoprene, butyl per SDS Section 8), splash goggles/face shield, chemical aprons, fit-tested respirators.

## Safe Storage & Incompatibility Rules
• Store flammables in grounded, CSA/ULC-approved flammable storage cabinets away from ignition sources.
• Segregate incompatibles: Never store Acids with Bases/Caustics, Oxidizers with Flammables, or Acids with Cyanides/Sulfides/Bleach.
• Bond and ground metal drums when transferring flammable liquids to prevent static spark ignition.

## Emergency Eye Wash, Shower & Spill Response
• ANSI Z358.1 Emergency Eyewash / Safety Showers must be unobstructed within 10 seconds' travel, flushed weekly, and provide tepid water for at least 15 continuous minutes of flushing after chemical contact.
• For a chemical spill: Alert nearby workers -> Consult SDS Section 6 -> Don required PPE -> Stop the source ONLY if safe -> Dyke/contain drains -> Absorb with compatible spill kit -> Bag and label hazardous waste -> Report incident.`,
        quiz: []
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
        question: 'Which SDS section lists required Personal Protective Equipment (PPE) and Occupational Exposure Limits?',
        options: ['Section 1', 'Section 4', 'Section 8', 'Section 14'],
        correctIndex: 2
      },
      {
        id: 'whmis_fq3',
        question: 'Which SDS section provides immediate First-Aid Measures for chemical exposure?',
        options: ['Section 2', 'Section 4', 'Section 7', 'Section 11'],
        correctIndex: 1
      },
      {
        id: 'whmis_fq4',
        question: 'What does the Flame Over Circle pictogram indicate?',
        options: [
          'Flammable liquid only',
          'Oxidizing gas, liquid, or solid that can cause or intensify fire',
          'Compressed gas cylinder',
          'Corrosive to skin'
        ],
        correctIndex: 1
      },
      {
        id: 'whmis_fq5',
        question: 'How many mandatory information elements must appear on a WHMIS 2015 Supplier Label?',
        options: ['3', '4', '6', '10'],
        correctIndex: 2
      },
      {
        id: 'whmis_fq6',
        question: 'What must you do if you discover an unlabelled chemical container on site?',
        options: [
          'Smell it carefully to identify the chemical',
          'Isolate it, tag it DO NOT USE, and report it to your supervisor immediately',
          'Dilute it with water and pour it down the drain',
          'Use it if it looks like degreaser'
        ],
        correctIndex: 1
      },
      {
        id: 'whmis_fq7',
        question: 'What is the most common route of chemical entry into the body in industrial workplaces?',
        options: ['Inhalation', 'Ingestion', 'Injection', 'Hearing'],
        correctIndex: 0
      },
      {
        id: 'whmis_fq8',
        question: 'For how long should eyes or skin be flushed at an emergency eyewash/shower after corrosive contact?',
        options: ['1 minute', '5 minutes', 'At least 15 continuous minutes', '30 seconds'],
        correctIndex: 2
      },
      {
        id: 'whmis_fq9',
        question: 'Why must metal drums be bonded and grounded when transferring flammable liquids?',
        options: [
          'To make the liquid flow faster',
          'To prevent static electricity sparks from igniting flammable vapours',
          'To keep the drum from rusting',
          'It is only required outdoors in winter'
        ],
        correctIndex: 1
      },
      {
        id: 'whmis_fq10',
        question: 'Which pictogram uses a black circle border instead of a red diamond in WHMIS 2015?',
        options: [
          'Gas Cylinder',
          'Biohazardous Infectious Materials',
          'Skull and Crossbones',
          'Health Hazard'
        ],
        correctIndex: 1
      }
    ]
  },

  // =========================================================================
  // 2. TDG — TRANSPORTATION OF DANGEROUS GOODS
  // =========================================================================
  {
    title: 'TDG — Transportation of Dangerous Goods',
    description:
      'Comprehensive Canadian TDG Act & Regulations training covering legal roles, training certificates, all 9 hazard classes and packing groups, shipping documents, safety marks and placards, means of containment, ERAP, and mandatory Part 8 release reporting.',
    category: 'WHMIS / Chemical Safety',
    passingScore: 80,
    certValidityDays: 1095,
    requirePractical: false,
    modules: [
      {
        id: 'tdg_m1',
        title: 'Module 1: TDG Legislation, Legal Roles & Training Certificates',
        videoSource: 'none',
        videoUrl: '',
        content: `## Canadian TDG Act & Regulations
The Transportation of Dangerous Goods (TDG) Act and Regulations are administered by Transport Canada to promote public safety when handling, offering for transport, or transporting dangerous goods by road, rail, air, or marine vessel across Canada.

## Legal Responsibilities by Role
• Consignor (Shipper): Classifies the dangerous goods, selects compliant Means of Containment (packaging/tanks), applies required Safety Marks (labels/placards), prepares and signs the Shipping Document, and confirms ERAP coverage if required.
• Carrier (Driver / Trucking Company): Verifies shipping documents and safety marks before accepting the load, places shipping documents in the proper cab location, maintains placards during transit, secures the load, and reports any release or imminent release immediately.
• Consignee (Receiver): Safely receives, unloads, and inspects containers upon delivery.

## TDG Training Certificate Requirements (Part 6)
No person may handle, offer for transport, or transport dangerous goods unless they are adequately trained AND hold a valid TDG Training Certificate (or are working under the direct supervision of a trained person).
• Validity: 3 years (36 months) for Road, Rail, and Marine transport; 2 years (24 months) for Air transport.
• Mandatory Details: Employer name & address, employee name, expiry date, aspects of handling/transport covered, and signatures of BOTH the employer and the employee.
• Non-Transferable: A TDG certificate is tied to the issuing employer; if you change employers, the new employer must verify training and issue a new certificate.

## Common Road Exemptions (Part 1)
• 150 kg Gross Mass Exemption (Section 1.15): Exempts certain consumer/field quantities of low-to-medium hazard goods (in containers <= 30 kg) from shipping documents and placards — does NOT apply to Class 1, Class 2.3, Class 6.2, or Class 7.
• 500 kg Gross Mass Exemption (Section 1.16): Partial relief from placards/full shipping documents for eligible goods when accompanied by a simplified shipping document and properly labelled small containers (<= 30 kg).
• Limited Quantities (Section 1.17): Small inner packagings marked with the black-and-white Limited Quantity diamond.`,
        quiz: [
          {
            id: 'tdg_m1_q1',
            question: 'How long is a Canadian TDG Training Certificate valid for Road transport?',
            options: ['1 year', '2 years', '3 years (36 months)', '5 years'],
            correctIndex: 2
          },
          {
            id: 'tdg_m1_q2',
            question: 'Whose signatures must appear on a valid Canadian TDG Training Certificate?',
            options: [
              'Only the worker',
              'Both the Employer and the Employee',
              'A Transport Canada inspector',
              'The consignee only'
            ],
            correctIndex: 1
          }
        ]
      },
      {
        id: 'tdg_m2',
        title: 'Module 2: The 9 TDG Hazard Classes, Divisions & Packing Groups',
        videoSource: 'none',
        videoUrl: '',
        content: `## The 9 TDG Hazard Classes (Note: Class Number Does NOT Indicate Degree of Danger)
• Class 1 — Explosives (Divisions 1.1 to 1.6): Mass explosion hazards, projection hazards, blasting agents, detonators.
• Class 2 — Gases:
  - Division 2.1: Flammable Gases (propane, acetylene, hydrogen, natural gas).
  - Division 2.2: Non-Flammable, Non-Toxic Gases (nitrogen, oxygen, argon, CO2).
  - Division 2.3: Toxic Gases (Hydrogen Sulfide H2S, chlorine, anhydrous ammonia).
• Class 3 — Flammable Liquids: Liquids with flash point <= 60°C (gasoline UN1203, diesel UN1202, methanol UN1230, crude oil UN1267).
• Class 4 — Flammable Solids / Spontaneously Combustible / Dangerous When Wet (Divisions 4.1, 4.2, 4.3).
• Class 5 — Oxidizing Substances (5.1) and Organic Peroxides (5.2): Provide oxygen to intensify combustion (ammonium nitrate, hydrogen peroxide).
• Class 6 — Toxic Substances (6.1) and Infectious Substances (6.2): Poisons, pesticides, biohazardous medical waste.
• Class 7 — Radioactive Materials: Nuclear density gauges, industrial radiography sources (NDT).
• Class 8 — Corrosives: Substances that destroy human tissue or corrode steel/aluminum (hydrochloric acid, sulfuric acid, sodium hydroxide/caustic).
• Class 9 — Miscellaneous Products, Substances or Organisms: Environmentally hazardous substances, lithium batteries, elevated temperature liquids, dry ice.

## Packing Groups (PG) — Degree of Danger Within a Class
Packing Groups apply to Classes 3, 4, 5, 6.1, 8, and 9 (NOT Class 2 gases):
• Packing Group I (PG I): GREAT danger (highest severity — e.g., gasoline is Class 3, PG II; fuming nitric acid is PG I).
• Packing Group II (PG II): MEDIUM danger.
• Packing Group III (PG III): MINOR danger (e.g., diesel fuel is Class 3, PG III).

## Primary vs. Subsidiary Class
When a substance has more than one hazard (e.g., Methanol is Flammable AND Toxic), the Primary Class is listed first and the Subsidiary Class appears in parentheses: e.g., UN1230, METHANOL, Class 3 (6.1), PG II.`,
        quiz: [
          {
            id: 'tdg_m2_q1',
            question: 'Which Packing Group represents the GREATEST level of danger?',
            options: ['Packing Group I', 'Packing Group II', 'Packing Group III', 'Packing Group IV'],
            correctIndex: 0
          },
          {
            id: 'tdg_m2_q2',
            question: 'Under TDG, which Division covers Toxic Gases such as Hydrogen Sulfide (H2S) and Chlorine?',
            options: ['Class 2.1', 'Class 2.2', 'Class 2.3', 'Class 3'],
            correctIndex: 2
          }
        ]
      },
      {
        id: 'tdg_m3',
        title: 'Module 3: Shipping Documents, Required Elements & Cab Placement',
        videoSource: 'none',
        videoUrl: '',
        content: `## Mandatory Information on a TDG Shipping Document (Part 3)
Every TDG Shipping Document must be legible, in paper form during road transport, and include:
1. Consignor's Name and Address in Canada.
2. Date the shipping document was prepared or given to the carrier.
3. Description of Each Dangerous Good in the EXACT required sequence:
   - UN Number (e.g., UN1203)
   - Shipping Name (e.g., GASOLINE)
   - Primary Class and Subsidiary Class in parentheses if applicable (e.g., 3)
   - Packing Group (e.g., II)
4. Quantity in Metric Units (kg or L) and number of small means of containment requiring labels.
5. 24-Hour Emergency Telephone Number (with area code — e.g., company 24-hr line or CANUTEC if registered).
6. ERAP Reference Number & ERAP Activation Phone Number (if the quantity meets or exceeds the ERAP Index in Schedule 1).
7. Consignor's Certification: Signed declaration confirming the shipment is properly classified, packaged, marked, and in proper condition for transport.

## Exact Cab Placement Rules (Road Transport)
• While the driver IS in the cab: Keep the shipping document within immediate reach of the driver — specifically in the driver's door pocket or within reach on the passenger seat/console.
• When the driver LEAVES the cab (e.g., fuel stop, loading, emergency): Place the shipping document in the driver's door pocket, OR on the driver's seat, OR in a clearly visible location in the cab so emergency responders can locate it instantly.
• Unattended Trailers: Place the shipping document in a waterproof receptacle attached to the outside of the trailer near the kingpin/front, or hand it to the person in charge of the facility.

CRITICAL: Keep shipping documents for at least 2 years after the shipment date. Update the quantity on the document as deliveries or pickups occur during a multi-stop route.`,
        quiz: [
          {
            id: 'tdg_m3_q1',
            question: 'Where must TDG shipping documents be kept while the driver is operating the vehicle?',
            options: [
              'Locked in the toolbox in the truck bed',
              'Within immediate reach of the driver (driver door pocket or reachable cab location)',
              'At the head office dispatch desk only',
              'Taped to the rear bumper'
            ],
            correctIndex: 1
          },
          {
            id: 'tdg_m3_q2',
            question: 'What is the correct mandatory sequence for describing a dangerous good on a TDG shipping document?',
            options: [
              'Quantity, Price, Class, UN Number',
              'UN Number, Shipping Name, Primary (and Subsidiary) Class, Packing Group',
              'Packing Group, Driver Name, Shipping Name, UN Number',
              'SDS Section 1, Class, Weight'
            ],
            correctIndex: 1
          }
        ]
      },
      {
        id: 'tdg_m4',
        title: 'Module 4: Safety Marks, Labels, Placards & Means of Containment',
        videoSource: 'none',
        videoUrl: '',
        content: `## Small vs. Large Means of Containment (Part 4 & Part 5)
• Small Means of Containment: Capacity <= 450 Litres (drums, pails, cylinders, jerry cans, boxes). Requires:
  - Primary Class Label (and Subsidiary Class Label if applicable) — 100 mm × 100 mm diamond.
  - Shipping Name and UN Number clearly displayed on the container.
• Large Means of Containment: Capacity > 450 Litres (IBC totes, slip tanks >450 L, tank trucks, rail cars). Requires:
  - Placards (250 mm × 250 mm diamonds) displayed on ALL FOUR SIDES (front, rear, left, right) so they are visible from any direction.
  - UN Number displayed on the placard or on an adjacent orange panel when required (e.g., liquids/gases in large tanks or ERAP shipments).

## Placarding Rules & The DANGER Placard
• Placards are mandatory on a road vehicle whenever transporting dangerous goods in a Large Means of Containment (>450 L), OR when the gross mass of dangerous goods exceeds 500 kg (unless exempted), OR for ANY quantity of Class 1.1/1.2/1.3, Class 2.3, Class 4.3, Class 5.2 (Type B), Class 6.1 (PG I inhalation), or Class 7 (Cat III).
• The DANGER Placard may ONLY be used for mixed loads of 2 or more classes in small containers when none of the goods require an ERAP or belong to restricted high-hazard classes (1, 2.3, 4.3, 5.2, 6.1 PG I, 7).
• Misleading Safety Marks are ILLEGAL: Placards MUST be removed or covered once the vehicle/tank is empty and cleaned/purged of residue.

## Standardized Means of Containment
Containers must be UN-standardized or TC/CSA-specification certified (e.g., UN 1A1 steel drum, TC 406/407/412 tanker, CSA B620 highway tank), free of dents, leaks, or corrosion, and within periodic inspection/requalification dates. Always secure containers against shifting during transport.`,
        quiz: [
          {
            id: 'tdg_m4_q1',
            question: 'What is the capacity threshold separating a Small Means of Containment from a Large Means of Containment under TDG?',
            options: ['50 Litres', '205 Litres', '450 Litres', '1,000 Litres'],
            correctIndex: 2
          },
          {
            id: 'tdg_m4_q2',
            question: 'On how many sides of a large tank or placarded transport unit must TDG placards be displayed?',
            options: ['Rear only', 'Left and right sides only', 'All 4 sides (front, rear, left, and right)', 'Front bumper only'],
            correctIndex: 2
          }
        ]
      },
      {
        id: 'tdg_m5',
        title: 'Module 5: Emergency Response, ERAP & Part 8 Release Reporting',
        videoSource: 'none',
        videoUrl: '',
        content: `## Immediate Scene Safety During a TDG Incident
If a spill, leak, fire, or collision involving dangerous goods occurs:
1. Ensure personal safety first — move UPWIND and uphill away from vapours/fumes.
2. Eliminate all ignition sources (shut off engine if safe, no smoking, no flares near flammables).
3. Grab the Shipping Document and Emergency Response Guidebook (ERG) ONLY if safe to do so.
4. Isolate the area and keep unauthorized people away per ERG isolation distances.
5. Call 911 / local emergency responders and report the UN Number, Shipping Name, Class, and quantity.

## Emergency Response Assistance Plan (ERAP — Part 7)
An ERAP is a Transport Canada-approved technical response plan required for high-risk dangerous goods above specified quantities (e.g., bulk LPG, H2S, crude oil by rail, chlorine). If an incident involves an ERAP product, call the ERAP 24-hour number listed on the shipping document immediately to mobilize specialized technical responders.

## Mandatory Part 8 Reporting Requirements (Road Transport)
An IMMEDIATE verbal Emergency Report must be made to local authorities (911 / Police) whenever a release or anticipated release exceeds the Part 8 reporting threshold (e.g., ANY quantity of Class 2.3 toxic gas, Class 6.2 infectious, or Class 7; >= 200 L of Class 3/8/9 PG II/III; or ANY quantity that could endanger public safety).
You must ALSO immediately notify:
• CANUTEC (Canadian Transport Emergency Centre): 1-888-CAN-UTEC (1-888-226-8832) or *666 on cell phones — provides 24/7 bilingual technical advice and mandatory reporting for certain releases.
• Your Employer and the Consignor (Shipper).
• The owner/lessee of the vehicle or container.

REGULATORY: Following a reportable release, a written 30-Day Follow-Up Report must be submitted to Transport Canada (TDG Directorate) within 30 calendar days.`,
        quiz: [
          {
            id: 'tdg_m5_q1',
            question: 'What is CANUTEC\'s 24-hour emergency telephone number (and cell shortcode) in Canada?',
            options: [
              '1-800-555-0199',
              '1-888-226-8832 (1-888-CAN-UTEC) or *666 on cell phones',
              '411',
              '811'
            ],
            correctIndex: 1
          },
          {
            id: 'tdg_m5_q2',
            question: 'Within how many days must a written Follow-Up Report be submitted to Transport Canada after a reportable TDG release?',
            options: ['24 hours', '7 days', '30 days', '90 days'],
            correctIndex: 2
          }
        ]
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
      },
      {
        id: 'tdg_fq3',
        question: 'How long is a TDG Training Certificate valid for Road transport in Canada?',
        options: ['1 year', '2 years', '3 years', 'Permanent — never expires'],
        correctIndex: 2
      },
      {
        id: 'tdg_fq4',
        question: 'Which Packing Group represents the highest degree of danger?',
        options: ['Packing Group I', 'Packing Group II', 'Packing Group III', 'Packing Group 0'],
        correctIndex: 0
      },
      {
        id: 'tdg_fq5',
        question: 'What is the capacity cut-off for a Large Means of Containment requiring placards on all four sides?',
        options: ['Greater than 100 L', 'Greater than 205 L', 'Greater than 450 L', 'Greater than 1,000 L'],
        correctIndex: 2
      },
      {
        id: 'tdg_fq6',
        question: 'What must be done with TDG placards once a tank or trailer is completely empty and purged of residue?',
        options: [
          'Leave them on for the next trip',
          'Remove or cover them — displaying misleading safety marks is illegal',
          'Flip them upside down',
          'Paint over the UN number only'
        ],
        correctIndex: 1
      },
      {
        id: 'tdg_fq7',
        question: 'If a driver leaves the cab of a placarded truck at a fuel stop, where should the shipping document be placed?',
        options: [
          'Taken into the restaurant by the driver',
          'In the driver door pocket, on the driver seat, or in a clearly visible location in the cab',
          'Hidden under the floor mat',
          'In the glovebox locked with a key'
        ],
        correctIndex: 1
      },
      {
        id: 'tdg_fq8',
        question: 'Which TDG Class covers Corrosive substances like hydrochloric acid and sodium hydroxide?',
        options: ['Class 4', 'Class 5', 'Class 6', 'Class 8'],
        correctIndex: 3
      },
      {
        id: 'tdg_fq9',
        question: 'What does ERAP stand for under Part 7 of the TDG Regulations?',
        options: [
          'Environmental Recovery Action Permit',
          'Emergency Response Assistance Plan',
          'Equipment Repair & Audit Program',
          'Explosive Risk Assessment Protocol'
        ],
        correctIndex: 1
      },
      {
        id: 'tdg_fq10',
        question: 'For how long must consignors and carriers retain copies of TDG shipping documents?',
        options: ['30 days', '6 months', '2 years', '10 years'],
        correctIndex: 2
      }
    ]
  },

  // =========================================================================
  // 3. H2S AWARENESS & EMERGENCY RESPONSE
  // =========================================================================
  {
    title: 'H2S Awareness & Emergency Response',
    description:
      'Comprehensive Hydrogen Sulfide (H2S) safety training covering physical/chemical properties, health effects and OEL/IDLH limits, personal 4-gas monitoring and bump testing, SCBA/SABA respiratory protection, and upwind/crosswind evacuation and rescue protocols.',
    category: 'Hazard Awareness',
    passingScore: 80,
    certValidityDays: 1095,
    requirePractical: false,
    autoAssignNewHires: true,
    modules: [
      {
        id: 'h2s_m1',
        title: 'Module 1: Properties, Sources & Hazards of Hydrogen Sulfide',
        videoSource: 'none',
        videoUrl: '',
        content: `## Where H2S Is Encountered
Hydrogen Sulfide (H2S) — often called "sour gas" — is produced naturally by the decay of organic matter containing sulfur and is frequently encountered in:
• Oil & gas drilling, well servicing, tank batteries, separators, sour gas plants, and pipelines.
• Sewage lift stations, manholes, municipal wastewater plants, and manure pits.
• Pulp and paper mills, asphalt/bitumen handling, and confined spaces containing stagnant sludge.

## Critical Physical & Chemical Properties
• Appearance: Colourless gas — completely invisible to the naked eye.
• Vapour Density: 1.19 (heavier than air = 1.0). H2S sinks and accumulates in low-lying areas such as trenches, bell holes, cellars, tank dykes, sumps, and river valleys.
• Flammability: Highly flammable and explosive between 4.3% (LEL) and 46.0% (UEL) in air; low auto-ignition temperature (~260°C).
• Combustion Byproduct: Burns with a blue flame to produce Sulfur Dioxide (SO2) — another highly toxic, corrosive gas (2 ppm OEL).
• Solubility: Soluble in water and hydrocarbons. Agitating or heating sour water/oil (e.g., opening a hatch, steam cleaning, vacuum truck suction) rapidly releases trapped H2S gas.

CRITICAL: Because H2S is heavier than air, a calm windless morning or low depression on a lease can trap lethal concentrations at ground level.`,
        quiz: [
          {
            id: 'h2s_m1_q1',
            question: 'Because H2S has a vapour density of 1.19 (heavier than air), where does it tend to collect?',
            options: [
              'At the top of derricks and flare stacks',
              'In low-lying areas, trenches, sumps, cellars, and tank dykes',
              'It dissipates immediately upward',
              'Only inside pressurized lines'
            ],
            correctIndex: 1
          },
          {
            id: 'h2s_m1_q2',
            question: 'What toxic gas is produced when H2S burns?',
            options: ['Oxygen', 'Nitrogen', 'Sulfur Dioxide (SO2)', 'Helium'],
            correctIndex: 2
          }
        ]
      },
      {
        id: 'h2s_m2',
        title: 'Module 2: Health Effects, Exposure Limits & Olfactory Fatigue',
        videoSource: 'none',
        videoUrl: '',
        content: `## Canadian Occupational Exposure Limits (OELs)
• 0.01 – 1 ppm: Distinct "rotten egg" odour becomes noticeable.
• 10 ppm (Alberta / Western Canada Ceiling OEL): Maximum allowable airborne concentration without respiratory protection. Personal monitors trigger LOW ALARM at 10 ppm.
• 15 ppm: Personal monitors trigger HIGH ALARM — immediate evacuation required.
• 100 ppm — IDLH (Immediately Dangerous to Life or Health): Rapid olfactory fatigue (deadens the sense of smell within minutes), severe eye and throat irritation, coughing.
• 200 – 500 ppm: Loss of smell almost instantly, pulmonary edema (fluid in lungs), dizziness, unconsciousness within minutes.
• 500 – 700+ ppm: Instantaneous collapse ("knockdown"), respiratory paralysis, and death within 1–2 breaths unless rescued immediately with SCBA.

## The Deadly Trap of Olfactory Fatigue
High concentrations of H2S paralyze the olfactory nerve in your nose. A worker who stops smelling rotten eggs may falsely believe the gas has cleared — when in reality the concentration has spiked to lethal levels.

CRITICAL: NEVER rely on your sense of smell to detect H2S. Only a calibrated, bump-tested electronic H2S monitor can accurately detect H2S.`,
        quiz: [
          {
            id: 'h2s_m2_q1',
            question: 'Why must workers NEVER rely on the "rotten egg" smell to detect H2S?',
            options: [
              'H2S smells like sweet gasoline',
              'High concentrations quickly paralyze the sense of smell (olfactory fatigue)',
              'H2S has no smell at any concentration',
              'Monitors work by smelling the air'
            ],
            correctIndex: 1
          },
          {
            id: 'h2s_m2_q2',
            question: 'What is the IDLH (Immediately Dangerous to Life or Health) concentration for H2S?',
            options: ['1 ppm', '10 ppm', '15 ppm', '100 ppm'],
            correctIndex: 3
          }
        ]
      },
      {
        id: 'h2s_m3',
        title: 'Module 3: Personal Gas Monitors, Bump Testing & Area Detection',
        videoSource: 'none',
        videoUrl: '',
        content: `## Personal H2S & 4-Gas Monitors
Every worker entering a potential sour facility, lease, wellsite, or confined space must wear a personal H2S or 4-gas monitor (O2, LEL, H2S, CO).
• Breathing Zone Placement: Clip the monitor to your collar, lapel, or upper chest pocket within 30 cm (12 inches) of your nose and mouth — never inside a pocket or covered by a jacket.
• Alarm Setpoints: Standard Canadian setpoints are Low Alarm = 10 ppm (audible/visual/vibrating) and High Alarm = 15 ppm (rapid urgent alarm).

## Bump Test vs. Calibration
• Bump Test (Function Check): Must be performed BEFORE EVERY SHIFT / DAILY USE by exposing the sensor to a known concentration of test gas to verify that sensors respond and audible/visual/vibrating alarms activate.
• Full Calibration: Performed per manufacturer schedule (typically every 30–180 days), after a failed bump test, after exposure to high gas concentrations, or if the unit is dropped or submerged.

FIELD RULE: Never silence or ignore a monitor alarm assuming it is a "false alarm." Treat every alarm as a real H2S release until proven safe by qualified personnel with calibrated instruments.`,
        quiz: [
          {
            id: 'h2s_m3_q1',
            question: 'How often must a personal H2S monitor be bump tested?',
            options: [
              'Once a year',
              'Before every shift / daily prior to use',
              'Only after an incident',
              'Once every 6 months'
            ],
            correctIndex: 1
          }
        ]
      },
      {
        id: 'h2s_m4',
        title: 'Module 4: Respiratory Protection (SCBA / SABA) & Fit Requirements',
        videoSource: 'none',
        videoUrl: '',
        content: `## Supplied-Air Only for H2S
Air-Purifying Respirators (APRs — half-mask or full-face cartridge masks) are STRICTLY PROHIBITED for H2S protection in Canadian oil & gas and industrial operations because H2S has poor warning properties (olfactory fatigue) and rapidly saturates cartridges.

Approved Respiratory Protection for H2S Atmospheres (>= 10 ppm):
• SCBA (Self-Contained Breathing Apparatus): Positive-pressure, full-facepiece unit with compressed Grade D breathing air cylinder (30–60 min rated, actual working time ~15–35 min under exertion).
• SABA (Supplied-Air Breathing Apparatus): Positive-pressure airline respirator supplied from cascade cylinders or breathing-air compressor, equipped with a 5-to-10-minute escape bottle.

## CSA Z94.4 Fit Testing & Clean-Shaven Policy
• Workers required to wear tight-fitting respiratory protection must be quantitatively or qualitatively fit-tested at least every 2 years (or whenever facial structure or mask model changes).
• Clean-Shaven Seal: Facial hair (beards, stubble, long sideburns) breaks the facepiece-to-skin seal and allows lethal H2S leakage. Workers entering sour locations where SCBA/SABA may be required must remain clean-shaven where the mask seals.`,
        quiz: [
          {
            id: 'h2s_m4_q1',
            question: 'Are cartridge-style Air-Purifying Respirators (APRs) permitted for working in an H2S atmosphere?',
            options: [
              'Yes, with organic vapour cartridges',
              'No — only positive-pressure supplied air (SCBA or SABA with escape bottle) is permitted',
              'Yes, up to 500 ppm',
              'Only outdoors'
            ],
            correctIndex: 1
          }
        ]
      },
      {
        id: 'h2s_m5',
        title: 'Module 5: Alarm Response, Crosswind Evacuation & Rescue Protocol',
        videoSource: 'none',
        videoUrl: '',
        content: `## Immediate 5-Step H2S Alarm Response
If your personal monitor alarms, a site horn sounds, or you suspect an H2S release:
1. HOLD YOUR BREATH immediately and stop all work (do not stop to pack tools).
2. CHECK THE WINDSOCK (or wind streamer) to determine wind direction.
3. EVACUATE UPWIND OR CROSSWIND to higher ground — NEVER run downwind or into low depressions/trenches.
4. PROCEED TO THE DESIGNATED SAFE BRIEFING / MUSTER AREA and check in with the Muster Warden for headcount.
5. ALERT THE SUPERVISOR and activate the Emergency Response Plan (ERP).

## Downed Worker Rescue Rules
• NEVER rush in to rescue a collapsed worker without properly donned positive-pressure SCBA/SABA and trained backup. Attempting a breath-hold rescue is the #1 cause of multiple fatalities in H2S incidents.
• Only trained, SCBA-equipped rescue personnel operating in a buddy team may enter the hot zone to extract the casualty to fresh air.
• Once in fresh air, assess breathing/pulse, call 911/EMS, initiate CPR/rescue breathing with a barrier device if needed, and administer medical oxygen if trained and equipped.`,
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
          'It evaporates upward immediately'
        ],
        correctIndex: 1
      },
      {
        id: 'h2s_fq2',
        question: 'In which direction should you evacuate if an H2S alarm sounds?',
        options: [
          'Downwind into a trench',
          'Upwind or crosswind to higher ground and the Safe Briefing / Muster Area',
          'Straight toward the leak to close the valve without SCBA',
          'Stay put until the smell disappears'
        ],
        correctIndex: 1
      },
      {
        id: 'h2s_fq3',
        question: 'What is required before entering an H2S atmosphere to rescue a downed worker?',
        options: [
          'Holding your breath and running fast',
          'A dust mask or cartridge respirator',
          'Properly donned positive-pressure SCBA/SABA, trained rescue backup, and ERP activation',
          'Safety glasses and FR coveralls only'
        ],
        correctIndex: 2
      },
      {
        id: 'h2s_fq4',
        question: 'What is the standard Alberta / Western Canada Ceiling OEL and Low Alarm setpoint for H2S?',
        options: ['1 ppm', '10 ppm', '50 ppm', '100 ppm'],
        correctIndex: 1
      },
      {
        id: 'h2s_fq5',
        question: 'What happens to your sense of smell at H2S concentrations around 100 ppm and above?',
        options: [
          'It becomes sharper',
          'Olfactory fatigue paralyzes your sense of smell so you can no longer smell the gas',
          'The gas turns bright yellow',
          'Nothing changes'
        ],
        correctIndex: 1
      },
      {
        id: 'h2s_fq6',
        question: 'Where should your personal H2S monitor be worn during work?',
        options: [
          'Inside a closed jacket pocket',
          'Clipped in the breathing zone (collar/lapel/upper chest within 30 cm of nose and mouth)',
          'On the dashboard of your pickup truck',
          'Attached to your boot'
        ],
        correctIndex: 1
      },
      {
        id: 'h2s_fq7',
        question: 'Why is a clean-shaven face required in the mask seal area for SCBA/SABA users?',
        options: [
          'Company dress code only',
          'Facial hair breaks the mask-to-skin seal and allows lethal H2S gas to leak inside',
          'To keep the visor clean',
          'Beards make the helmet too tight'
        ],
        correctIndex: 1
      },
      {
        id: 'h2s_fq8',
        question: 'What is the difference between a daily Bump Test and a Full Calibration?',
        options: [
          'They are the exact same thing',
          'A bump test verifies sensor response and alarms daily; calibration adjusts sensor accuracy against a known span gas',
          'Bump testing is only done once per year',
          'Calibration is optional for H2S monitors'
        ],
        correctIndex: 1
      }
    ]
  },

  // =========================================================================
  // 4. FALL PROTECTION & WORKING AT HEIGHTS
  // =========================================================================
  {
    title: 'Fall Protection & Working at Heights',
    description:
      'Comprehensive Fall Protection certification covering Canadian OHS 3-metre rules, hierarchy of controls, CSA Z259 equipment inspection and donning, anchor strength (22.2 kN / 5,000 lb), fall clearance calculations, swing falls, and suspension trauma rescue planning.',
    category: 'Hazard Awareness',
    passingScore: 80,
    certValidityDays: 1095,
    requirePractical: true,
    practicalChecklist: [
      'Correctly inspects full-body harness webbing, D-rings, stitching, buckles, and impact indicator',
      'Properly dons and adjusts harness (chest strap mid-chest, dorsal D-ring between shoulder blades, snug leg straps)',
      'Identifies certified 22.2 kN (5,000 lb) anchor points and calculates required Total Fall Clearance',
      'Demonstrates 100% tie-off (twin-leg lanyard / SRL) and explains site-specific suspension trauma rescue plan'
    ],
    modules: [
      {
        id: 'fp_m1',
        title: 'Module 1: Legislation, 3-Metre Rule & Hierarchy of Controls',
        videoSource: 'none',
        videoUrl: '',
        content: `## When Fall Protection Is Mandatory
Under Canadian provincial OHS regulations, fall protection is legally required whenever a worker may fall:
• 3 metres (10 feet) or more at a temporary or permanent work area, OR
• Less than 3 metres if there is an unusual hazard below (operating machinery, protruding rebar, open tanks, chemical vats, live electrical equipment, or water).

## Hierarchy of Fall Protection Controls (Always Select Highest Practical Level)
1. Elimination: Perform the task from ground level (e.g., pre-assemble pipe racks on the ground, use extension poles).
2. Passive Fall Prevention: Guardrails (top rail 92–107 cm, mid-rail, toe board) and secured, labelled floor/hole covers capable of supporting 2× the maximum expected load.
3. Travel Restraint: Harness + fixed lanyard + 8 kN anchor arranged so the worker CANNOT physically reach the fall edge.
4. Fall Arrest: Full-body harness + energy-absorbing lanyard or Self-Retracting Lifeline (SRL) + 22.2 kN anchor — stops a fall safely after it begins.
5. Fall Protection Plan & Control Zones: Written site-specific plan mandatory for work above 7.5 m (25 ft) or where conventional systems are impracticable.

REGULATORY: Body belts are strictly PROHIBITED for fall arrest in Canada — only CSA Z259.10 certified Full-Body Harnesses may be used for fall arrest.`,
        quiz: [
          {
            id: 'fp_m1_q1',
            question: 'Which control is HIGHER in the Hierarchy of Fall Protection than Fall Arrest?',
            options: [
              'Travel Restraint and Passive Guardrails',
              'Working faster near the edge',
              'Wearing a body belt',
              'Having a coworker hold your jacket'
            ],
            correctIndex: 0
          }
        ]
      },
      {
        id: 'fp_m2',
        title: 'Module 2: CSA Z259 Equipment — Harnesses, Lanyards & SRLs',
        videoSource: 'none',
        videoUrl: '',
        content: `## Full-Body Harness Classes (CSA Z259.10)
• Class A (Fall Arrest): Dorsal (back) D-ring located between the shoulder blades — mandatory for all fall arrest.
• Class D (Controlled Descent), Class E (Confined Space Retrieval — shoulder D-rings), Class L (Ladder Climbing — sternal D-ring), Class P (Work Positioning — side hip D-rings).

## Connecting Devices
• Energy-Absorbing Lanyard (EAL): Limits maximum arresting force to <= 4 kN (Type E4) or <= 6 kN (Type E6) by tearing internal webbing up to 1.2 m (4 ft). Never tie knots in a lanyard or wrap it around sharp structural steel without edge protection.
• Twin-Leg (Y) Lanyard: Enables 100% tie-off while climbing or transitioning between anchor points — NEVER clip the unused leg back onto the harness webbing or side D-rings (only onto a breakaway lanyard keeper).
• Self-Retracting Lifeline (SRL / Yo-Yo): Locks within centimetres of a fall, dramatically reducing required fall clearance. Verify whether the SRL is rated for Leading Edge (LE) work before using it at foot level.

CRITICAL: All snap hooks and carabiners must be CSA-approved, self-closing, and double-locking (minimum 16 kN gate strength). Never connect two snap hooks together ("daisy-chaining").`,
        quiz: [
          {
            id: 'fp_m2_q1',
            question: 'Where must a fall arrest lanyard be attached on a Full-Body Harness?',
            options: [
              'Side hip positioning D-rings',
              'The dorsal (back) Class A D-ring between the shoulder blades',
              'The chest buckle strap',
              'A belt loop'
            ],
            correctIndex: 1
          }
        ]
      },
      {
        id: 'fp_m3',
        title: 'Module 3: Pre-Use Inspection, Proper Donning & Removal from Service',
        videoSource: 'none',
        videoUrl: '',
        content: `## Mandatory Pre-Use Inspection (Before EVERY Shift)
Hold webbing 15–20 cm apart and bend into an inverted "U" to inspect both sides:
• Webbing: Look for cuts, nicks, fraying, burn/weld splatter, chemical discoloration, stiffness, or UV chalking.
• Stitching: Check load-bearing box-X patterns for broken, pulled, or missing threads.
• Hardware (D-rings, Buckles, Grommets): Check for cracks, distortion, rust/pitting, sharp burrs, or sticky spring gates.
• Impact / Fall Indicator: Verify the red stitched warning tag or shock-pack sleeve is intact and undeployed.
• Labels: CSA certification, manufacturer date, and serial number must be legible.

## Proper Harness Fit Check
• Dorsal D-ring sits squarely between the shoulder blades.
• Chest strap positioned across the mid-chest (sternum) — never too high near the throat or too low on the stomach.
• Leg straps snug enough that you can slide only a flat hand (two fingers) between strap and thigh — loose leg straps cause severe groin injury during a fall.

CRITICAL: Any harness, lanyard, or SRL that has arrested a fall OR failed inspection must be IMMEDIATELY tagged "OUT OF SERVICE" and removed from the worksite (cut webbing once authorized so it cannot be reused).`,
        quiz: [
          {
            id: 'fp_m3_q1',
            question: 'What must you do if a harness has arrested a fall, even if it looks undamaged?',
            options: [
              'Continue using it if no stitches look broken',
              'Immediately tag it OUT OF SERVICE and remove it from use',
              'Wash it and reuse it for travel restraint',
              'Have a coworker inspect it next week'
            ],
            correctIndex: 1
          }
        ]
      },
      {
        id: 'fp_m4',
        title: 'Module 4: Anchor Points, Swing Falls & Fall Clearance Calculations',
        videoSource: 'none',
        videoUrl: '',
        content: `## Anchor Point Strength Requirements
• Non-Engineered Fall Arrest Anchor: Must support at least 22.2 kN (5,000 lbs) per attached worker.
• Engineered Fall Arrest Anchor: Certified by a Professional Engineer (P.Eng.) to withstand at least 2× the maximum arresting force.
• Travel Restraint Anchor: Minimum 8 kN (1,800 lbs) if engineered/certified solely for restraint.
• NEVER anchor to electrical conduit, plumbing/process piping, guardrails, cable trays, or unsecured scaffolding.

## Calculating Total Fall Clearance (6-Foot / 1.8 m Shock-Absorbing Lanyard)
Before tying off, verify you will not strike the ground or a lower level during a fall:
1. Lanyard Length: 1.8 m (6 ft)
2. Shock Absorber Deceleration Distance: 1.2 m (4 ft)
3. Worker Height (D-ring to feet): 1.8 m (6 ft)
4. Harness Stretch / D-Ring Shift: 0.3 m (1 ft)
5. Safety Margin: 0.6 m (2 ft)
• TOTAL MINIMUM CLEARANCE REQUIRED = ~5.7 metres (18.5 feet) below the anchor point!
If working at 4 metres height, a standard 1.8 m shock-absorbing lanyard will NOT stop you before hitting the ground — you must use an overhead SRL, shorter restraint lanyard, or guardrails.

## Swing Fall Hazard
Working far horizontally from an overhead anchor creates a pendulum ("swing fall") if you slip, slamming you into columns, beams, or walls. Keep your anchor point as close to directly overhead as possible (within 30°).`,
        quiz: [
          {
            id: 'fp_m4_q1',
            question: 'Approximately how much Total Fall Clearance is required below the anchor point when using a standard 1.8 m (6 ft) shock-absorbing lanyard?',
            options: ['2.0 metres (6.5 ft)', '3.0 metres (10 ft)', '5.7 metres (18.5 ft)', '10.0 metres (33 ft)'],
            correctIndex: 2
          }
        ]
      },
      {
        id: 'fp_m5',
        title: 'Module 5: Suspension Trauma & Site-Specific Rescue Plans',
        videoSource: 'none',
        videoUrl: '',
        content: `## Suspension Trauma (Orthostatic Intolerance)
After a fall arrest, hanging motionless in a harness compresses the femoral veins in the legs, causing blood to pool in the lower extremities and starving the brain and vital organs of oxygen.
• Unconsciousness and fatality can occur in as little as 10–15 minutes of motionless suspension.
• Prevention While Awaiting Rescue: Deploy Trauma Relief Straps immediately, stand in the loop to pump leg muscles, or raise knees toward the chest to maintain circulation.

## Mandatory Written Rescue Plan
No worker may work using a fall arrest system without a documented, site-specific Rescue Plan in place BEFORE work starts, specifying:
• Rescue method (self-rescue ladder, aerial lift/MEWP, mechanical hauling/lowering system, or trained rescue team).
• Rescue equipment staged on site and inspected.
• Communication method and emergency contact numbers.

CRITICAL: After rescuing a suspended worker, keep them in a seated ("W") position if conscious rather than laying them flat immediately, and summon EMS — rapid return of pooled blood can trigger cardiac arrest ("rescue death").`,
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
        options: ['500 lbs', '1,800 lbs (8 kN)', '5,000 lbs (22.2 kN)', '10,000 lbs'],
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
      },
      {
        id: 'fp_fq4',
        question: 'Where should the chest strap of a full-body harness be positioned when properly donned?',
        options: ['Across the throat', 'Across the mid-chest (sternum)', 'Around the waist', 'Loose and unbuckled'],
        correctIndex: 1
      },
      {
        id: 'fp_fq5',
        question: 'What is the maximum time a worker can safely hang motionless in a harness before suspension trauma becomes life-threatening?',
        options: ['10–15 minutes', '1 hour', '3 hours', 'There is no time limit'],
        correctIndex: 0
      },
      {
        id: 'fp_fq6',
        question: 'Which of the following is NEVER an acceptable fall arrest anchor point?',
        options: [
          'A certified 22.2 kN structural I-beam with beam clamp',
          'An engineered roof anchor',
          'Electrical conduit, plumbing pipe, or standard guardrails',
          'A P.Eng.-certified horizontal lifeline'
        ],
        correctIndex: 2
      },
      {
        id: 'fp_fq7',
        question: 'Why should you use an overhead Self-Retracting Lifeline (SRL) instead of a 1.8 m shock-absorbing lanyard when working at 4 metres height?',
        options: [
          'SRLs lock rapidly and require far less fall clearance than a 1.8 m shock-absorbing lanyard (~5.7 m)',
          'SRLs do not require a harness',
          'SRLs are cheaper',
          'Lanyards are illegal above 3 metres'
        ],
        correctIndex: 0
      },
      {
        id: 'fp_fq8',
        question: 'When must a site-specific Fall Rescue Plan be in place?',
        options: [
          'After a fall occurs',
          'Before any work using a fall arrest system begins',
          'Only on projects lasting over 6 months',
          'Only if EMS is more than 1 hour away'
        ],
        correctIndex: 1
      }
    ]
  },

  // =========================================================================
  // 5. CONFINED SPACE ENTRY & ATMOSPHERIC MONITORING
  // =========================================================================
  {
    title: 'Confined Space Entry & Atmospheric Monitoring',
    description:
      'Comprehensive Confined Space Entry training covering space recognition, atmospheric hazards and gas stratification testing (O2, LEL, H2S, CO), isolation and ventilation, entry permits, Attendant (Safety Watch) duties, and non-entry rescue.',
    category: 'Hazard Awareness',
    passingScore: 80,
    certValidityDays: 1095,
    requirePractical: true,
    practicalChecklist: [
      'Performs bump test and pre-entry 4-gas atmospheric testing (Top, Middle, Bottom)',
      'Verifies LOTO/blinding isolation and completes Confined Space Entry Permit & entry/exit log',
      'Demonstrates Safety Watch / Attendant communication protocol and non-entry tripod/winch retrieval readiness'
    ],
    modules: [
      {
        id: 'cs_m1',
        title: 'Module 1: Recognizing Confined Spaces & Hazard Identification',
        videoSource: 'none',
        videoUrl: '',
        content: `## Definition of a Confined Space
Under Canadian OHS regulations, a space is a Confined Space when it meets ALL THREE criteria:
1. It is enclosed or partially enclosed (tanks, vessels, boilers, manholes, culverts, silos, hoppers, vaults, deep trenches, tank trucks).
2. It is NOT designed or intended for continuous human occupancy.
3. It has limited or restricted means of entry or exit, OR a configuration that complicates first aid, evacuation, or rescue.

## Major Confined Space Hazards
• Atmospheric Hazards (leading cause of fatalities): Oxygen deficiency (<19.5%), oxygen enrichment (>23.0% — extreme fire risk), flammable/explosive gases/vapours (LEL), and toxic gases (H2S, CO, SO2, benzene, welding fumes).
• Engulfment / Entrapment: Grain, sand, gravel, sludge, or liquid flooding into the space.
• Physical & Energy Hazards: Unisolated agitators/pumps, steam/hot process lines, electrical shock, extreme heat/cold, high noise, and poor lighting.

CRITICAL: Even an open-topped tank, dyke, or deep excavation (>1.2 m) can become a confined space if heavier-than-air toxic or flammable gases accumulate inside.`,
        quiz: [
          {
            id: 'cs_m1_q1',
            question: 'What is the leading cause of fatalities in confined space incidents?',
            options: ['Slippery floors', 'Hazardous atmospheres (O2 deficiency, toxic, or flammable gases)', 'Poor lighting', 'Loud noise'],
            correctIndex: 1
          }
        ]
      },
      {
        id: 'cs_m2',
        title: 'Module 2: Atmospheric Testing, Gas Stratification & Safe Limits',
        videoSource: 'none',
        videoUrl: '',
        content: `## Mandatory Safe Atmospheric Limits for Entry (Without Supplied Air)
• Oxygen (O2): 19.5% to 23.0% (normal ambient air is 20.9%). Below 19.5% causes impaired judgment and rapid unconsciousness; above 23.0% causes violent combustion of clothing and oils.
• Flammable Gas / Vapour (LEL): Must be 0% LEL for Hot Work, and strictly < 10% LEL for cold entry (many oil & gas operators require 0% LEL for all entry).
• Toxic Gases (H2S, CO, SO2): Must be below Occupational Exposure Limits (0 ppm preferred; CO < 25 ppm, H2S < 10 ppm).

## Gas Stratification — Test Top, Middle, and Bottom
Different gases settle at different heights based on vapour density:
• Lighter than air (e.g., Methane CH4 = 0.55): Rises to the TOP.
• Similar to air (e.g., Carbon Monoxide CO = 0.97): Hangs in the MIDDLE.
• Heavier than air (e.g., H2S = 1.19, Propane = 1.56, Gasoline vapour = 3.0): Sinks to the BOTTOM.

FIELD PROCEDURE: Before anyone breaks the plane of entry, use a pumped 4-gas monitor with sampling tubing to test TOP, MIDDLE, and BOTTOM (allowing 2–3 seconds per foot of tubing for sample draw). Continue continuous atmospheric monitoring throughout the entire entry.`,
        quiz: [
          {
            id: 'cs_m2_q1',
            question: 'Why must a confined space atmosphere be tested at the TOP, MIDDLE, and BOTTOM before entry?',
            options: [
              'To warm up the monitor battery',
              'Because gases stratify by vapour density (lighter gases rise, heavier gases sink)',
              'Only to check temperature',
              'It is only required in winter'
            ],
            correctIndex: 1
          }
        ]
      },
      {
        id: 'cs_m3',
        title: 'Module 3: Isolation, Blinding, Purging & Mechanical Ventilation',
        videoSource: 'none',
        videoUrl: '',
        content: `## Positive Isolation of Connected Piping & Equipment
Closing a single valve is NEVER sufficient isolation for confined space entry. Acceptable positive isolation methods include:
• Blinding / Blanking: Installing a rated solid metal blind flange into the line closest to the vessel.
• Double Block and Bleed: Closing two in-line valves and locking open a bleed/vent valve between them (monitored continuously).
• Physical Disconnection / Spool Removal: Removing a section of pipe and capping the supply side.
• Full LOTO: Locking and tagging all electrical, mechanical, hydraulic, and pneumatic drives (agitators, augers, pumps) and verifying Zero Energy.

## Purging & Forced-Air Ventilation
• Use forced-air blowers positioned in clean, upwind fresh air (NEVER near vehicle exhaust or generators — CO poisoning hazard!).
• Duct fresh air to the bottom of the space to displace heavier gases upward.
• Re-test the atmosphere after ventilation stabilizes and maintain continuous ventilation while entrants are inside.
• Use low-voltage (12V/24V) or GFCI-protected, intrinsically safe lighting and tools inside damp or potentially flammable spaces.`,
        quiz: [
          {
            id: 'cs_m3_q1',
            question: 'Is closing a single inline process valve sufficient isolation for confined space entry?',
            options: [
              'Yes, if the valve is new',
              'No — positive isolation (blinding, spool removal, or verified double block and bleed) plus LOTO is required',
              'Yes, if an attendant watches the valve',
              'Only for water lines'
            ],
            correctIndex: 1
          }
        ]
      },
      {
        id: 'cs_m4',
        title: 'Module 4: Entry Permits, Roles & Safety Watch (Attendant) Duties',
        videoSource: 'none',
        videoUrl: '',
        content: `## Confined Space Entry Permit
No worker may enter a confined space until a written Confined Space Entry Permit is completed, signed by the Entry Supervisor/Issuer, and posted at the entry point. The permit documents: hazard assessment, isolation/LOTO verification, atmospheric test readings & timestamps, required PPE/ventilation, entrant roster, and rescue plan. Permits are valid for ONE shift only and must be cancelled if conditions change.

## Dedicated Attendant (Safety Watch) Responsibilities
A trained Attendant must remain stationed OUTSIDE the entry point at ALL TIMES while anyone is inside:
1. Maintain an accurate Entry / Exit Sign-In Log of every worker inside the space.
2. Maintain continuous visual, voice, or radio communication with all entrants.
3. Monitor atmospheric conditions, ventilation blowers, and external hazards (e.g., nearby vehicle exhaust or leaks).
4. Order immediate evacuation if any gas alarm sounds, ventilation fails, or an entrant shows symptoms (dizziness, confusion).
5. Perform NO other duties (no tool fetching, no phone scrolling) that distract from watching entrants.
6. NEVER enter the confined space to attempt a rescue!`,
        quiz: [
          {
            id: 'cs_m4_q1',
            question: 'Can a Confined Space Attendant leave the entry point briefly to grab tools for the entrants?',
            options: [
              'Yes, for up to 5 minutes',
              'No — the Attendant must remain at the entry point at all times until relieved by another qualified Attendant or all entrants exit',
              'Yes, if they carry a radio',
              'Only during lunch breaks'
            ],
            correctIndex: 1
          }
        ]
      },
      {
        id: 'cs_m5',
        title: 'Module 5: Emergency Response & Non-Entry Rescue',
        videoSource: 'none',
        videoUrl: '',
        content: `## The Sobering Statistic: Would-Be Rescuers
Over 60% of confined space fatalities are coworkers who jumped into the space without respiratory protection to save a collapsed teammate.

## Non-Entry Rescue (First Choice)
Whenever feasible (vertical manways, vessels, manholes), equip entrants with a Class E retrieval full-body harness connected to a mechanical tripod/davit winch outside the space. If an entrant collapses, the Attendant immediately sounds the alarm, summons EMS/rescue, and extracts the worker from outside without anyone else entering the hazardous atmosphere.

## Entry Rescue Requirements
If non-entry retrieval is not feasible (horizontal labyrinth or internal baffles), a dedicated, trained Confined Space Rescue Team equipped with SCBA, rescue stretchers, and gas monitors must be staged on site (or verified immediate response per provincial regulations) BEFORE entry begins.`,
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
          'No — summon rescue, initiate non-entry retrieval, and NEVER enter without SCBA rescue gear & trained backup',
          'Only if they hold their breath',
          'Leave the site to find a phone'
        ],
        correctIndex: 1
      },
      {
        id: 'cs_fq3',
        question: 'In what vertical sequence must atmospheric testing be performed prior to confined space entry?',
        options: ['Bottom only', 'Top only', 'Top, Middle, and Bottom', 'Outside the gate only'],
        correctIndex: 2
      },
      {
        id: 'cs_fq4',
        question: 'Where must a forced-air ventilation blower intake be positioned?',
        options: [
          'Next to a running diesel generator',
          'In clean, upwind fresh air away from all vehicle exhaust and process vents',
          'Inside the confined space',
          'Directly downwind of a sour tank'
        ],
        correctIndex: 1
      },
      {
        id: 'cs_fq5',
        question: 'What percentage of confined space fatalities involve untrained coworkers attempting an unplanned rescue?',
        options: ['Less than 5%', 'About 15%', 'Over 60%', '0%'],
        correctIndex: 2
      },
      {
        id: 'cs_fq6',
        question: 'What is the maximum allowable LEL (Lower Explosive Limit) reading for Hot Work inside a confined space?',
        options: ['0% LEL', '10% LEL', '25% LEL', '50% LEL'],
        correctIndex: 0
      },
      {
        id: 'cs_fq7',
        question: 'For how long is a Confined Space Entry Permit typically valid?',
        options: ['1 shift (or until conditions change)', '1 week', '30 days', '1 year'],
        correctIndex: 0
      },
      {
        id: 'cs_fq8',
        question: 'Which harness class features shoulder D-rings designed for vertical confined space retrieval?',
        options: ['Class A only', 'Class E (Retrieval)', 'Class P (Positioning)', 'Body belt'],
        correctIndex: 1
      }
    ]
  },

  // =========================================================================
  // 6. LOCKOUT / TAGOUT (LOTO) & ZERO ENERGY VERIFICATION
  // =========================================================================
  {
    title: 'Lockout / Tagout (LOTO) & Zero Energy Verification',
    description:
      'Comprehensive CSA Z460 hazardous energy control training covering all energy types, personal locks and danger tags, the 7-step Zero-Energy isolation and Try-Test procedure, group lockboxes, shift handovers, and abandoned lock removal.',
    category: 'Equipment & Fleet',
    passingScore: 80,
    certValidityDays: 1095,
    requirePractical: true,
    practicalChecklist: [
      'Identifies all primary and stored energy sources (electrical, hydraulic, pneumatic, gravity, thermal)',
      'Applies personal padlock and fully completed danger tag to isolation point or group lockbox',
      'Dissipates/blocks stored energy and performs "Try-Test" zero-energy verification before starting work'
    ],
    modules: [
      {
        id: 'loto_m1',
        title: 'Module 1: Hazardous Energy Sources & CSA Z460 Standard',
        videoSource: 'none',
        videoUrl: '',
        content: `## Why Lockout / Tagout Saves Lives
Unexpected startup of machinery or sudden release of stored energy during maintenance, clearing jams, cleaning, or servicing causes amputations, electrocutions, crushing injuries, and fatalities. CSA Z460 ("Control of Hazardous Energy — Lockout and Other Methods") sets the Canadian benchmark for LOTO.

## All 8 Forms of Hazardous Energy You Must Identify
1. Electrical: Main disconnects, breakers, capacitors, batteries, back-feed from generators/solar.
2. Mechanical / Kinetic: Rotating shafts, flywheels, conveyors, fan blades coasting to a stop.
3. Hydraulic: High-pressure oil cylinders, accumulators, rams (can inject fluid through skin!).
4. Pneumatic: Compressed air lines, air receivers, pneumatic actuators.
5. Gravitational / Potential: Raised excavator buckets, suspended crane loads, elevated dump beds, counterweights.
6. Thermal: Steam lines, hot oil, boilers, cryogenic nitrogen.
7. Chemical: Corrosive, toxic, or flammable process piping.
8. Stored Mechanical: Compressed springs, tensioned belts, wound cables.

CRITICAL: Turning off a Start/Stop pushbutton, E-Stop, or selector switch is NOT lockout — control circuits can fail or be bypassed. You must isolate the primary energy-disconnecting device.`,
        quiz: [
          {
            id: 'loto_m1_q1',
            question: 'Is pressing an Emergency Stop (E-Stop) button considered an acceptable lockout isolation point?',
            options: [
              'Yes, E-Stops are always safe',
              'No — E-Stops only interrupt control circuits; you must isolate and lock the primary energy disconnect',
              'Yes, if you put tape over it',
              'Yes, for tasks under 10 minutes'
            ],
            correctIndex: 1
          }
        ]
      },
      {
        id: 'loto_m2',
        title: 'Module 2: Personal Locks, Danger Tags & Isolation Devices',
        videoSource: 'none',
        videoUrl: '',
        content: `## Golden Rule: One Worker = One Lock = One Key
• Every worker exposed to hazardous energy MUST apply their OWN personal padlock to the isolation device (using a multi-lock hasp) or to the Group Lockbox.
• Personal locks must be uniquely keyed (no master keys, no combination locks, no sharing locks with coworkers) and dedicated solely to safety lockout — never used on toolboxes or gates.
• Every lock MUST be accompanied by a durable "DANGER — DO NOT OPERATE" tag displaying: Worker Name, Date/Time applied, Equipment/Work Description, and Contact/Company.

## Tags Alone Are NOT Lockout
A danger tag is a warning device only — it provides zero physical restraint against accidental energization. Tags alone are prohibited unless equipment is physically incapable of accepting a lock (in which case a documented alternative energy control procedure with secondary safeguards is required).`,
        quiz: [
          {
            id: 'loto_m2_q1',
            question: 'Can two mechanics working on the same pump share one personal lockout padlock?',
            options: [
              'Yes, if they work on the same crew',
              'No — every exposed worker must apply their own personal lock and keep their own key',
              'Yes, if both names are written on the tag',
              'Only if the supervisor holds the key'
            ],
            correctIndex: 1
          }
        ]
      },
      {
        id: 'loto_m3',
        title: 'Module 3: The 7-Step Zero-Energy Isolation & Try-Test Procedure',
        videoSource: 'none',
        videoUrl: '',
        content: `## The Mandatory 7 Steps of Lockout / Tagout
1. Prepare & Identify: Review the equipment-specific LOTO procedure and locate ALL primary and stored energy sources.
2. Notify: Inform all affected operators, supervisors, and nearby workers that equipment is being locked out.
3. Shut Down: Stop the equipment using its normal stopping controls.
4. Isolate: Open main electrical disconnects, close/blind process valves, and disconnect pneumatic/hydraulic feeds.
5. Apply Lock & Tag: Place your personal padlock and completed danger tag on each isolation device (or on the Group Lockbox).
6. Release / Restrain Stored Energy: Bleed hydraulic/pneumatic pressure to 0 PSI, drain/vent lines, discharge capacitors, block/crib raised loads and booms, let hot surfaces cool.
7. VERIFY ZERO ENERGY ("Try-Test"):
   - Clear personnel and attempt to start the machine at local/remote controls to confirm it cannot start (then return controls to OFF).
   - For electrical work: A qualified electrician must perform a Live-Dead-Live voltage test with a rated meter.
   - Check pressure gauges read zero and test vent valves.

CRITICAL: Never skip Step 7 ("Try-Test"). Mislabelled breakers and passing valves are common — Verification proves you isolated the RIGHT source.`,
        quiz: [
          {
            id: 'loto_m3_q1',
            question: 'What is the purpose of Step 7 ("Try-Test") in the LOTO procedure?',
            options: [
              'To warm up the motor',
              'To positively verify Zero Energy and confirm the correct disconnect/valve was isolated',
              'To test the padlock key',
              'To notify the client'
            ],
            correctIndex: 1
          }
        ]
      },
      {
        id: 'loto_m4',
        title: 'Module 4: Group Lockout, Lockboxes & Shift Handovers',
        videoSource: 'none',
        videoUrl: '',
        content: `## Group Lockbox Procedure (Multi-Point / Multi-Worker Jobs)
When equipment has multiple isolation points or large crews:
1. The Primary Isolating Authority (Operations / Lead) isolates every energy point using numbered Group Isolation Locks.
2. All keys to those isolation locks are placed inside a locked Group Lockbox along with the Isolation Certificate / LOTO Log.
3. The Primary Authority applies their Master/Operations lock to the Lockbox.
4. Every worker (including contractors) verifies the isolation list and applies their OWN personal lock and tag to the outside of the Lockbox before starting work.

## Continuity Across Shift Changes
Equipment must NEVER be left unprotected during a shift change:
• Incoming workers apply their personal locks to the hasp or Group Lockbox BEFORE outgoing workers remove their locks.
• If work spans overnight with no crew present, a Supervisor/Operations Continuity Lock remains on the isolation point until the next shift locks on.`,
        quiz: [
          {
            id: 'loto_m4_q1',
            question: 'During a shift change on locked-out equipment, in what order must locks be exchanged?',
            options: [
              'Outgoing crew removes all locks first, then incoming crew locks on after lunch',
              'Incoming workers apply their personal locks BEFORE outgoing workers remove theirs',
              'Leave the keys on top of the lockbox',
              'Only the supervisor locks out on night shift'
            ],
            correctIndex: 1
          }
        ]
      },
      {
        id: 'loto_m5',
        title: 'Module 5: Safe Re-Energization & Abandoned Lock Removal',
        videoSource: 'none',
        videoUrl: '',
        content: `## Safe Return to Service
Before removing locks and re-energizing equipment:
1. Inspect the work area to ensure all tools, rags, jumpers, and blocks are removed and all machine guards are reinstalled.
2. Account for all personnel and verify everyone is clear of pinch points and moving parts.
3. Each worker removes ONLY their own personal lock and tag.
4. Notify affected operators before restoring energy and starting equipment.

## Abandoned Lock Removal Procedure (Strict Exception Only)
If a worker leaves site and forgets to remove their personal lock, NO ONE may simply cut it off. A formal Abandoned Lock Removal Form must be completed by a Manager/Supervisor:
1. Verify the lock owner is definitively NOT on site.
2. Make documented attempts to contact the worker by phone to confirm their work is complete and equipment is safe.
3. Perform a thorough physical inspection of the equipment and work area with a qualified technician.
4. Obtain written Management/Safety authorization to cut the lock, document it in the LOTO log, and notify the worker BEFORE their next shift.`,
        quiz: []
      }
    ],
    finalQuiz: [
      {
        id: 'loto_fq1',
        question: 'Who is allowed to remove a worker\'s personal lockout padlock?',
        options: [
          'Any coworker on the next shift',
          'Only the worker who applied the lock (unless formal management abandoned-lock procedure is followed)',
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
          'Verify Zero Energy ("Try-Test" controls / Live-Dead-Live voltage test)',
          'Remove the danger tag',
          'Skip testing to save time'
        ],
        correctIndex: 1
      },
      {
        id: 'loto_fq3',
        question: 'How should gravitational energy on a raised excavator boom or dump box be controlled during servicing?',
        options: [
          'Rely on the hydraulic cylinder valves alone',
          'Lower to the ground or install engineered mechanical safety blocks/cribbing and bleed hydraulic pressure',
          'Place a danger tag on the steering wheel',
          'Leave the engine idling'
        ],
        correctIndex: 1
      },
      {
        id: 'loto_fq4',
        question: 'What is the Golden Rule of personal lockout hardware?',
        options: [
          'One Crew = One Master Key',
          'One Worker = One Personal Lock = One Unique Key',
          'Tags alone are sufficient for short jobs',
          'Combination locks are preferred'
        ],
        correctIndex: 1
      },
      {
        id: 'loto_fq5',
        question: 'Where are the keys to the field isolation locks stored during a Group Lockout?',
        options: [
          'In the operator\'s pocket',
          'Inside a Group Lockbox secured by the Primary Authority lock and every exposed worker\'s personal lock',
          'Hanging on the breaker panel',
          'In the site office unlocked'
        ],
        correctIndex: 1
      },
      {
        id: 'loto_fq6',
        question: 'Before re-energizing locked-out equipment, what must be verified?',
        options: [
          'Tools are removed, machine guards are reinstalled, all personnel are clear, and affected operators are notified',
          'Only that the start button works',
          'Only that the supervisor is in the office',
          'Nothing — just close the breaker'
        ],
        correctIndex: 0
      },
      {
        id: 'loto_fq7',
        question: 'Why must start controls be returned to the OFF position after performing a Try-Test?',
        options: [
          'To save battery',
          'To prevent unexpected startup when power is later restored',
          'It is not necessary',
          'To keep the tag straight'
        ],
        correctIndex: 1
      },
      {
        id: 'loto_fq8',
        question: 'Which Canadian standard governs the Control of Hazardous Energy (Lockout)?',
        options: ['CSA Z259', 'CSA Z460', 'CSA Z94.4', 'ANSI Z358.1'],
        correctIndex: 1
      }
    ]
  },

  // =========================================================================
  // 7. GROUND DISTURBANCE & BURIED UTILITY PROTECTION
  // =========================================================================
  {
    title: 'Ground Disturbance & Buried Utility Protection',
    description:
      'Comprehensive Ground Disturbance training covering One-Call / Utility Safety Partners locates, APWA colour codes, crossing agreements, hand-expose and hydrovac daylighting zones, trenching/shoring (>1.2 m), and line-strike emergency response.',
    category: 'Hazard Awareness',
    passingScore: 80,
    certValidityDays: 1095,
    requirePractical: false,
    modules: [
      {
        id: 'gd_m1',
        title: 'Module 1: Ground Disturbance Scope, Controlled Areas & Agreements',
        videoSource: 'none',
        videoUrl: '',
        content: `## What Counts as a Ground Disturbance?
A Ground Disturbance is ANY work, operation, or activity that results in the disturbance of the earth, including:
• Excavating, trenching, digging, ditching, grading, or topsoil stripping.
• Augering, boring, directional drilling, piling, or driving fence posts/ground rods/tent stakes deeper than 30 cm (12 inches) — or to ANY depth within a pipeline right-of-way or facility boundary.

## 30-Metre Controlled Area & Crossing Agreements
Under federal (CER) and provincial (AER / BCER / Saskatchewan) pipeline regulations:
• A 30-metre (100-foot) "Controlled Area" or "Prescribed Area" extends on BOTH sides of a regulated pipeline right-of-way.
• Written Pipeline Crossing / Proximity Agreements must be obtained from the pipeline owner BEFORE conducting any ground disturbance or driving heavy equipment across a pipeline right-of-way.
• A site-specific Ground Disturbance Permit and Pre-Job Checklist must be signed off by a qualified Ground Disturbance Supervisor (Level II) before breaking ground.`,
        quiz: [
          {
            id: 'gd_m1_q1',
            question: 'How wide is the regulated Controlled / Prescribed Area on each side of a pipeline right-of-way?',
            options: ['1 metre', '5 metres', '10 metres', '30 metres (100 feet)'],
            correctIndex: 3
          }
        ]
      },
      {
        id: 'gd_m2',
        title: 'Module 2: One-Call Locates, Expiry & APWA Utility Colour Codes',
        videoSource: 'none',
        videoUrl: '',
        content: `## Click Before You Dig / Utility Safety Partners (One-Call)
Before any ground disturbance:
1. Submit a One-Call locate request (at least 2–3 full business days in advance) and also complete a private locate sweep for undocumented facility/lease lines.
2. Confirm ALL registered utility owners on the ticket have responded ("Clear" or "Marked") — NEVER assume "no response" means "no lines."
3. Verify Locate Validity: Locate markings typically expire after 14 to 30 days (check provincial/owner ticket expiry) or immediately if stakes/paint are obliterated by weather or traffic. Keep a copy of the active locate ticket on site.

## Standardized APWA Utility Locate Colour Codes
• RED: Electric power lines, cables, conduit, and lighting cables.
• YELLOW: Gas, oil, steam, petroleum, or gaseous materials.
• ORANGE: Communications, alarm, signal lines, fibre-optic cables.
• BLUE: Potable water.
• GREEN: Sewers and drain lines.
• PINK: Temporary survey markings.
• WHITE: Proposed excavation boundary (marked by the excavator before locators arrive).`,
        quiz: [
          {
            id: 'gd_m2_q1',
            question: 'What utility type is indicated by YELLOW paint or flags under APWA colour codes?',
            options: ['Potable Water', 'Electric Power', 'Gas, Oil, Steam, or Petroleum', 'Fibre-Optic Telecom'],
            correctIndex: 2
          }
        ]
      },
      {
        id: 'gd_m3',
        title: 'Module 3: Hand-Expose Zones & Hydrovac Daylighting',
        videoSource: 'none',
        videoUrl: '',
        content: `## Hand-Expose / Tolerance Zone Rules
Electronic locates indicate approximate horizontal alignment only — NEVER rely on locate depth estimates!
• Maintain the required Hand-Expose Zone (typically 1.0 m to 5.0 m on either side of the locate marks, depending on facility owner and jurisdiction — always follow the stricter crossing agreement).
• NO mechanical excavation (excavator buckets, augers, rippers) is permitted inside the hand-expose zone until the buried facility has been visually exposed ("daylighted") by hand digging (non-conductive shovel, careful prying) or Hydrovac.

## Hydrovac Daylighting Best Practices
• Limit water wand pressure (typically <= 1,500–2,500 PSI) and water temperature (<= 40–50°C) with a rotating/fan nozzle kept at least 20 cm from pipe coatings so protective epoxy/yellow-jacket coating is NOT damaged.
• Once daylighted, protect and support exposed pipes/cables (never let heavy cables hang unsupported) and keep a dedicated spotter watching the bucket when mechanical digging resumes outside the clearance buffer.`,
        quiz: [
          {
            id: 'gd_m3_q1',
            question: 'What must be done before using mechanical excavation near a marked buried pipeline or cable?',
            options: [
              'Dig quickly with a toothed bucket',
              'Visually expose (daylight) the utility by hand digging or hydrovac',
              'Rely on the depth printed on old as-built drawings',
              'Excavate without a spotter'
            ],
            correctIndex: 1
          }
        ]
      },
      {
        id: 'gd_m4',
        title: 'Module 4: Trenching, Soil Types & Cave-In Protection (> 1.2 m)',
        videoSource: 'none',
        videoUrl: '',
        content: `## The 1.2-Metre (4-Foot) Trench Protection Rule
One cubic metre of soil weighs roughly 1,500–2,000 kg (the weight of a pickup truck) — trench collapses are almost always fatal. Under Canadian OHS regulations, any trench or excavation deeper than 1.2 metres (4 feet) that a worker enters MUST be protected by:
• Sloping / Cut-Back: Cutting trench walls back to a safe angle based on soil type (e.g., 1:1 / 45° for Type 2/3 soil; shallower for soft/wet sandy soil).
• Shoring: Engineered hydraulic or timber shoring systems.
• Trench Box (Shield): Certified steel trench shield rated for the depth and soil type.

## Mandatory Trench Safety Rules
• Spoil Pile Setback: Keep excavated soil, tools, and heavy equipment at least 1.0 metre (3 feet) back from the trench edge to prevent surcharge collapse.
• Safe Egress: Provide a secured ladder extending 1 m above the trench rim within 8 metres (25 feet) of lateral travel of every worker inside.
• Daily & Post-Rain Inspection: Inspect trench walls before every shift and after rain, thaw, or nearby heavy vibration for tension cracks, sloughing, or water seepage.
• Atmospheric Testing: Test deep trenches (>1.2 m) for O2, LEL, H2S, and CO before entry.`,
        quiz: [
          {
            id: 'gd_m4_q1',
            question: 'How far back from the edge of an excavation must spoil piles and heavy equipment be kept?',
            options: ['0.3 metres', 'At least 1.0 metre (3 feet)', 'Right on the edge', '10 metres'],
            correctIndex: 1
          }
        ]
      },
      {
        id: 'gd_m5',
        title: 'Module 5: Buried Line Strike, Coating Damage & Emergency Response',
        videoSource: 'none',
        videoUrl: '',
        content: `## Even Minor Contact or Coating Scratches MUST Be Reported
A tiny scratch to a pipeline's corrosion coating or a minor dent can lead to catastrophic pipeline rupture months later.
If equipment makes ANY contact with a buried utility or pipeline:
1. STOP WORK IMMEDIATELY. Do not move the bucket if doing so could worsen a rupture or pull a live cable.
2. If gas, oil, or vapour is escaping: Shut off ignition sources if immediately safe, EVACUATE UPWIND, isolate the area, and call 911 and the utility/pipeline owner's 24-hour emergency number immediately.
3. If an energized electrical cable is struck: Stay inside the cab (if safe) and warn everyone to stay at least 10 metres away (step potential hazard). If forced to exit due to fire, jump clear with both feet together and hop/shuffle away without touching machine and ground simultaneously.
4. NEVER backfill over a damaged or scratched utility line — leave it exposed for the utility owner to inspect and repair.`,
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
        question: 'At what trench depth is protective sloping, shoring, or a trench box mandatory under Canadian OHS regulations?',
        options: ['0.3 metres', '1.2 metres (4 feet)', '4 metres', '10 metres'],
        correctIndex: 1
      },
      {
        id: 'gd_fq3',
        question: 'Which APWA locate colour identifies buried Electric Power cables?',
        options: ['Yellow', 'Blue', 'Red', 'Green'],
        correctIndex: 2
      },
      {
        id: 'gd_fq4',
        question: 'Within what maximum horizontal distance must a safe egress ladder be located for workers inside a trench?',
        options: ['2 metres', '8 metres (25 feet)', '25 metres', '50 metres'],
        correctIndex: 1
      },
      {
        id: 'gd_fq5',
        question: 'What should you do if an excavator bucket makes a minor scratch on a pipeline\'s protective coating without causing a leak?',
        options: [
          'Backfill it quickly since nothing is leaking',
          'Stop work, leave it exposed, and report it immediately to the supervisor and pipeline owner for inspection',
          'Wrap it with duct tape',
          'Paint over it with spray paint'
        ],
        correctIndex: 1
      },
      {
        id: 'gd_fq6',
        question: 'If an excavator contacts a live buried high-voltage cable and there is no fire, what is the safest action for the operator?',
        options: [
          'Step casually out of the cab while holding the handrail',
          'Remain inside the cab, warn others to stay at least 10 m away, and call 911 / electric utility to de-energize',
          'Try to pull the cable off the bucket by hand',
          'Drive across the cable repeatedly'
        ],
        correctIndex: 1
      },
      {
        id: 'gd_fq7',
        question: 'What does WHITE paint or flags indicate on a ground disturbance site?',
        options: ['Water line', 'Proposed excavation boundary', 'Sewer line', 'High-pressure gas'],
        correctIndex: 1
      },
      {
        id: 'gd_fq8',
        question: 'When should trench walls be inspected?',
        options: [
          'Only when first dug',
          'Daily before each shift AND after rain, thaw, or heavy nearby vibration',
          'Once a month',
          'Only if a cave-in occurs'
        ],
        correctIndex: 1
      }
    ]
  },

  // =========================================================================
  // 8. WORKPLACE VIOLENCE & HARASSMENT PREVENTION
  // =========================================================================
  {
    title: 'Workplace Violence & Harassment Prevention',
    description:
      'Comprehensive Canadian OHS Workplace Violence and Harassment Prevention training covering legal definitions and duties, recognizing warning signs and high-risk scenarios, de-escalation and personal safety, confidential reporting, investigation, and zero retaliation.',
    category: 'Leadership & Compliance',
    passingScore: 80,
    certValidityDays: 1095,
    requirePractical: false,
    autoAssignNewHires: true,
    modules: [
      {
        id: 'wv_m1',
        title: 'Module 1: Canadian OHS Legal Framework & Definitions',
        videoSource: 'none',
        videoUrl: '',
        content: `## Legal Protection Under Canadian OHS Law
Every worker in Canada has the legal right to a psychologically and physically safe workplace free from harassment, bullying, discrimination, and violence (enforced under provincial OHS Acts such as Alberta OHS Part 27, Ontario OHSA, WorkSafeBC, and federally under Canada Labour Code / Bill C-65).

## Key Legal Definitions
• Workplace Harassment: Any single serious incident OR repeated objectionable or unwelcome conduct, comment, bullying, or action that a person knows (or ought reasonably to know) will cause offence, humiliation, intimidation, or adversely affect a worker's health and safety. This includes sexual harassment and cyber/text/social-media harassment connected to work.
• Workplace Violence: The threatened, attempted, or actual exercise of physical force against a worker that causes or could cause physical injury — including threatening statements or behaviour that give a worker reasonable cause to believe they are at risk.
• What Is NOT Harassment: Reasonable, respectful management action carried out in good faith — such as assigning work, enforcing safety rules, conducting fair performance evaluations, or administering progressive discipline.

## Shared Responsibilities
• Employers must maintain written prevention policies/procedures, conduct violence risk assessments, train all workers, and investigate every complaint impartially.
• Supervisors must model respectful conduct, intervene immediately when disrespectful behaviour occurs, and escalate reports without delay.
• Workers must treat coworkers, clients, and contractors with dignity and respect, and report any harassment or violence promptly.`,
        quiz: [
          {
            id: 'wv_m1_q1',
            question: 'Is a supervisor giving fair, respectful constructive feedback on a safety procedure considered workplace harassment?',
            options: [
              'Yes, any correction is harassment',
              'No — reasonable management action carried out respectfully in good faith is not harassment',
              'Yes, unless given in writing',
              'Only on night shift'
            ],
            correctIndex: 1
          }
        ]
      },
      {
        id: 'wv_m2',
        title: 'Module 2: Recognizing Warning Signs & High-Risk Field Situations',
        videoSource: 'none',
        videoUrl: '',
        content: `## Examples of Prohibited Conduct
• Verbal & Psychological: Name-calling, yelling, profanity directed at an individual, spreading malicious rumours, hazing new hires/apprentices, mocking personal characteristics, or deliberately isolating a coworker.
• Visual & Digital: Offensive jokes, slurs, or inappropriate images shared via work chat, text messages, or posted in shops/trailers.
• Physical & Violent: Shoving, throwing tools/objects, blocking someone's exit, brandishing tools as weapons, or making threats ("watch your back").

## High-Risk Industrial & Field Scenarios
• Working alone or in remote oilfield/construction locations (lone worker check-in procedures mandatory).
• Interacting with frustrated members of the public, landowners, or motorists in traffic control zones.
• High-stress camp/shift rotations or domestic violence spilling over into the workplace (employers have a legal duty to take reasonable precautions if aware of a domestic violence threat at work).`,
        quiz: [
          {
            id: 'wv_m2_q1',
            question: 'Does hazing or aggressive "initiation" of a new apprentice count as workplace harassment?',
            options: [
              'No, it is normal trade culture',
              'Yes — hazing, intimidation, and demeaning treatment are prohibited workplace harassment',
              'Only if it causes a physical injury',
              'Only if a client sees it'
            ],
            correctIndex: 1
          }
        ]
      },
      {
        id: 'wv_m3',
        title: 'Module 3: De-Escalation, Bystander Action & Personal Safety',
        videoSource: 'none',
        videoUrl: '',
        content: `## Personal Safety & Verbal De-Escalation
If confronted by an agitated coworker, client, or member of the public:
1. Stay calm, keep your voice low and steady, and avoid arguing or matching aggression.
2. Maintain a safe reaction distance (at least 2 arm lengths) and keep an unobstructed path to an exit — never let yourself be cornered.
3. Set a clear, professional boundary ("I want to help resolve this, but I need us to speak respectfully").
4. If the threat escalates or you feel unsafe, disengage immediately, move to a secure area (locked vehicle/office), call 911 if physical danger is imminent, and notify your supervisor.

## Active Bystander Intervention
Silence enables a toxic culture. If you witness harassment or bullying and it is safe to do so:
• Speak up calmly ("That comment isn't okay here").
• Check in privately with the targeted worker afterward and offer support.
• Report the behaviour to a supervisor, Safety Officer, or HR.`,
        quiz: [
          {
            id: 'wv_m3_q1',
            question: 'If an agitated person threatens physical violence on a job site, what is your first priority?',
            options: [
              'Argue back to prove your point',
              'Ensure personal safety — disengage, move to a secure area, call 911 if imminent danger, and alert your supervisor',
              'Record them up close on your phone',
              'Ignore it and keep working alone'
            ],
            correctIndex: 1
          }
        ]
      },
      {
        id: 'wv_m4',
        title: 'Module 4: Confidential Reporting, Investigation & Zero Retaliation',
        videoSource: 'none',
        videoUrl: '',
        content: `## How to Report an Incident
1. If safe, tell the person clearly that their behaviour is unwelcome and must stop (optional — never required if you feel unsafe).
2. Document the facts: Date, time, location, exact words/actions, and any witnesses.
3. Report the incident to your Supervisor, Safety Officer, or Human Resources (if your supervisor is involved, report directly to HR, Senior Management, or Safety).

## Confidentiality, Fair Investigation & Zero Retaliation
• Every report is investigated promptly, fairly, and impartially, with confidentiality protected to the greatest extent possible (information is shared strictly on a need-to-know basis).
• Retaliation or reprisal (demotion, unfavourable shifts, intimidation, or termination) against any worker who reports harassment or participates in an investigation in good faith is strictly prohibited by law and company policy.
• Affected workers have access to confidential Employee Assistance Program (EAP) and medical/counselling support.`,
        quiz: []
      }
    ],
    finalQuiz: [
      {
        id: 'wv_fq1',
        question: 'Can a single severe incident count as workplace harassment or violence?',
        options: [
          'No, it must happen at least 5 times',
          'Yes — a single serious incident OR repeated conduct can constitute harassment/violence',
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
      },
      {
        id: 'wv_fq3',
        question: 'Who should you report harassment to if your direct supervisor is the person committing the harassment?',
        options: [
          'Do not report it at all',
          'Report directly to Human Resources, Senior Management, or the Safety Officer',
          'Post about it on public social media',
          'Wait until your annual review'
        ],
        correctIndex: 1
      },
      {
        id: 'wv_fq4',
        question: 'Does workplace harassment include offensive text messages or work-chat comments sent between coworkers?',
        options: [
          'No, only face-to-face comments count',
          'Yes — electronic and digital communications connected to work are covered under workplace harassment policies',
          'Only if sent during lunch',
          'Only on company-owned phones'
        ],
        correctIndex: 1
      },
      {
        id: 'wv_fq5',
        question: 'What details are most helpful to record when documenting a harassment or violence incident?',
        options: [
          'Date, time, location, exact words/actions, and names of any witnesses',
          'Rumours heard from other crews',
          'Only the month it happened',
          'No documentation is needed'
        ],
        correctIndex: 0
      },
      {
        id: 'wv_fq6',
        question: 'When does an employer have a legal duty to take precautions regarding domestic violence?',
        options: [
          'Never',
          'Whenever the employer becomes aware that domestic violence could expose a worker to physical injury in the workplace',
          'Only at corporate offices',
          'Only if requested by a client'
        ],
        correctIndex: 1
      }
    ]
  }
];
