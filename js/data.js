/* ==========================================================================
   PRISM — Initial Realistic Demo Dataset & Role Permission Matrix
   Note: All records are fictional demonstration data only.
   ========================================================================== */
(function (global) {
  'use strict';

  const PRISM = (global.PRISM = global.PRISM || {});

  const DEFAULT_ROLE_PERMISSIONS = {
    'Inventory Manager': {
      category: 'Hospital',
      home: 'dashboard.html',
      modules: ['dashboard', 'inventory', 'expiry', 'returns', 'marketplace', 'quarantine', 'disposal', 'compliance', 'analytics'],
      actions: ['inventory:write', 'inventory:consume', 'quarantine:initiate', 'marketplace:write']
    },
    'Pharmacist': {
      category: 'Hospital',
      home: 'dashboard.html',
      modules: ['dashboard', 'inventory', 'expiry', 'returns', 'marketplace', 'quarantine', 'analytics'],
      actions: ['returns:create', 'marketplace:write', 'quarantine:initiate', 'inventory:consume']
    },
    'Store Staff': {
      category: 'Hospital',
      home: 'dashboard.html',
      modules: ['dashboard', 'inventory', 'expiry', 'damage', 'quarantine'],
      actions: ['damage:create', 'quarantine:initiate', 'inventory:read']
    },
    'Compliance Officer': {
      category: 'Hospital',
      home: 'dashboard.html',
      modules: ['dashboard', 'inventory', 'expiry', 'damage', 'quarantine', 'disposal', 'compliance', 'analytics'],
      actions: ['damage:review', 'quarantine:resolve', 'disposal:approve', 'compliance:export']
    },
    'Return Manager': {
      category: 'Manufacturer',
      home: 'manufacturer.html',
      modules: ['dashboard', 'manufacturer', 'returns', 'compliance'],
      actions: ['returns:review', 'returns:pickup', 'returns:receive']
    },
    'Quality Inspector': {
      category: 'Manufacturer',
      home: 'manufacturer.html',
      modules: ['dashboard', 'manufacturer', 'returns', 'compliance'],
      actions: ['returns:inspect', 'returns:redistribute']
    },
    'Collection Operator': {
      category: 'Disposal Agency',
      home: 'disposal-agency.html',
      modules: ['dashboard', 'disposal-agency', 'disposal', 'compliance'],
      actions: ['disposal:accept', 'disposal:collect', 'disposal:transit']
    },
    'Disposal Facility Operator': {
      category: 'Disposal Agency',
      home: 'disposal-agency.html',
      modules: ['dashboard', 'disposal-agency', 'disposal', 'compliance'],
      actions: ['disposal:verify', 'disposal:process', 'disposal:certificate']
    },
    'System Administrator': {
      category: 'Administrator',
      home: 'admin.html',
      modules: ['dashboard', 'inventory', 'expiry', 'returns', 'marketplace', 'damage', 'quarantine', 'disposal', 'compliance', 'analytics', 'manufacturer', 'disposal-agency', 'admin'],
      actions: ['*']
    }
  };

  const DEMO_CREDENTIALS = [
    { role: 'Inventory Manager', orgType: 'Hospital', email: 'inv.manager@citycare.demo', pass: 'Prism@123', orgName: 'CityCare General Hospital' },
    { role: 'Pharmacist', orgType: 'Hospital', email: 'pharmacist@citycare.demo', pass: 'Prism@123', orgName: 'CityCare General Hospital' },
    { role: 'Store Staff', orgType: 'Hospital', email: 'store.staff@citycare.demo', pass: 'Prism@123', orgName: 'CityCare General Hospital' },
    { role: 'Compliance Officer', orgType: 'Hospital', email: 'compliance@citycare.demo', pass: 'Prism@123', orgName: 'CityCare General Hospital' },
    { role: 'Return Manager', orgType: 'Manufacturer', email: 'returns@mednova.demo', pass: 'Prism@123', orgName: 'MedNova Pharmaceuticals' },
    { role: 'Quality Inspector', orgType: 'Manufacturer', email: 'qa@mednova.demo', pass: 'Prism@123', orgName: 'MedNova Pharmaceuticals' },
    { role: 'Collection Operator', orgType: 'Disposal Agency', email: 'collector@ecoshield.demo', pass: 'Prism@123', orgName: 'EcoShield BioDisposal' },
    { role: 'Disposal Facility Operator', orgType: 'Disposal Agency', email: 'facility@ecoshield.demo', pass: 'Prism@123', orgName: 'EcoShield BioDisposal' },
    { role: 'System Administrator', orgType: 'Administrator', email: 'admin@prism.demo', pass: 'Prism@123', orgName: 'PRISM Governance Authority' }
  ];

  function buildInitialState() {
    const U = PRISM.Utils;
    const nowIso = new Date().toISOString();

    const organizations = [
      {
        id: 'ORG-HOSP-01',
        name: 'CityCare General Hospital',
        type: 'Hospital',
        licenseNo: 'HOSP-MH-44210',
        email: 'pharmacy@citycare.demo',
        phone: '+91-22-4090-1100',
        address: '42 Marine Drive Medical Plaza',
        city: 'Mumbai, MH',
        status: 'Approved',
        createdAt: U.addDaysISO(-120)
      },
      {
        id: 'ORG-HOSP-02',
        name: 'St. Jude Medical Center',
        type: 'Hospital',
        licenseNo: 'HOSP-KA-88312',
        email: 'supply@stjude.demo',
        phone: '+91-80-2211-8844',
        address: '18 Indiranagar Health Corridor',
        city: 'Bengaluru, KA',
        status: 'Approved',
        createdAt: U.addDaysISO(-95)
      },
      {
        id: 'ORG-MFG-01',
        name: 'MedNova Pharmaceuticals',
        type: 'Manufacturer',
        licenseNo: 'MFG-GMP-9021',
        email: 'returns@mednova.demo',
        phone: '+91-40-6612-7700',
        address: 'Plot 14 Genome Valley',
        city: 'Hyderabad, TS',
        status: 'Approved',
        createdAt: U.addDaysISO(-180)
      },
      {
        id: 'ORG-MFG-02',
        name: 'Apex BioLabs',
        type: 'Manufacturer',
        licenseNo: 'MFG-GMP-7745',
        email: 'care@apexbiolabs.demo',
        phone: '+91-79-4001-3390',
        address: 'Sanand Industrial Biotech Park',
        city: 'Ahmedabad, GJ',
        status: 'Approved',
        createdAt: U.addDaysISO(-150)
      },
      {
        id: 'ORG-DISP-01',
        name: 'EcoShield BioDisposal',
        type: 'Disposal Agency',
        licenseNo: 'BMW-CPCB-3319',
        email: 'ops@ecoshield.demo',
        phone: '+91-22-4890-9911',
        address: 'Taloja Hazardous Waste Zone B',
        city: 'Navi Mumbai, MH',
        status: 'Approved',
        createdAt: U.addDaysISO(-140)
      },
      {
        id: 'ORG-DISP-02',
        name: 'BioSafe Waste Solutions',
        type: 'Disposal Agency',
        licenseNo: 'BMW-CPCB-5520',
        email: 'dispatch@biosafe.demo',
        phone: '+91-80-4110-7722',
        address: 'Peenya Environmental Facility',
        city: 'Bengaluru, KA',
        status: 'Pending',
        createdAt: U.addDaysISO(-4)
      },
      {
        id: 'ORG-ADMIN-01',
        name: 'PRISM Governance Authority',
        type: 'Administrator',
        licenseNo: 'PRISM-SYS-001',
        email: 'admin@prism.demo',
        phone: '+91-11-4000-1000',
        address: 'Central Health Informatics Wing',
        city: 'New Delhi, DL',
        status: 'Approved',
        createdAt: U.addDaysISO(-200)
      }
    ];

    const mkUser = (id, fullName, email, mobile, orgId, designation, role, status) => {
      const salt = 'SALT_' + id;
      return {
        id,
        fullName,
        email,
        mobile,
        orgId,
        designation,
        role,
        status: status || 'Active',
        salt,
        passwordHash: U.hashPassword('Prism@123', salt),
        createdAt: U.addDaysISO(-60)
      };
    };

    const users = [
      mkUser('USR-101', 'Dr. Arjun Mehta', 'inv.manager@citycare.demo', '+91-98201-11001', 'ORG-HOSP-01', 'Lead Pharmacy Inventory Manager', 'Inventory Manager'),
      mkUser('USR-102', 'Neha Kulkarni', 'pharmacist@citycare.demo', '+91-98201-11002', 'ORG-HOSP-01', 'Clinical Chief Pharmacist', 'Pharmacist'),
      mkUser('USR-103', 'Rohan Deshmukh', 'store.staff@citycare.demo', '+91-98201-11003', 'ORG-HOSP-01', 'Cold-Chain Storekeeper', 'Store Staff'),
      mkUser('USR-104', 'Meera Nair', 'compliance@citycare.demo', '+91-98201-11004', 'ORG-HOSP-01', 'Hospital Quality & Compliance Officer', 'Compliance Officer'),
      mkUser('USR-105', 'Vikram Rao', 'returns@mednova.demo', '+91-98490-22001', 'ORG-MFG-01', 'Regional Return Manager', 'Return Manager'),
      mkUser('USR-106', 'Dr. Kavita Iyer', 'qa@mednova.demo', '+91-98490-22002', 'ORG-MFG-01', 'Senior GMP Quality Inspector', 'Quality Inspector'),
      mkUser('USR-107', 'Suresh Patil', 'collector@ecoshield.demo', '+91-98205-33001', 'ORG-DISP-01', 'Bio-Waste Logistics Lead', 'Collection Operator'),
      mkUser('USR-108', 'Ananya Verma', 'facility@ecoshield.demo', '+91-98205-33002', 'ORG-DISP-01', 'Incineration & Treatment Operator', 'Disposal Facility Operator'),
      mkUser('USR-109', 'Siddharth Kapoor', 'admin@prism.demo', '+91-98110-44001', 'ORG-ADMIN-01', 'Platform Systems Administrator', 'System Administrator'),
      mkUser('USR-110', 'Priya Menon', 'pharmacist@stjude.demo', '+91-98801-55001', 'ORG-HOSP-02', 'Senior Pharmacist', 'Pharmacist')
    ];

    const inventory = [
      {
        id: 'INV-1001',
        orgId: 'ORG-HOSP-01',
        productName: 'Amoxicillin + Clavulanate 625mg',
        manufacturer: 'MedNova Pharmaceuticals',
        batchNumber: 'MN-AMX-2409',
        mfgDate: U.addDaysISO(-320),
        expiryDate: U.addDaysISO(145),
        quantity: 420,
        initialQuantity: 500,
        unitPrice: 48,
        storageLocation: 'Main Pharmacy Rack A2',
        returnEligible: 'Yes',
        category: 'Antibiotics',
        remarks: 'Standard returnable antibiotic stock within 180-day window.',
        status: 'Active',
        history: [
          { timestamp: U.addDaysISO(-30) + 'T09:30:00.000Z', action: 'Registered', details: 'Initial stock 500 units registered.' },
          { timestamp: U.addDaysISO(-10) + 'T14:10:00.000Z', action: 'Consumed', details: '80 units dispensed for inpatient wards.' }
        ],
        createdAt: U.addDaysISO(-30)
      },
      {
        id: 'INV-1002',
        orgId: 'ORG-HOSP-01',
        productName: 'Insulin Glargine 100 IU/mL Pen',
        manufacturer: 'Apex BioLabs',
        batchNumber: 'AB-INS-8812',
        mfgDate: U.addDaysISO(-300),
        expiryDate: U.addDaysISO(62),
        quantity: 90,
        initialQuantity: 120,
        unitPrice: 640,
        storageLocation: 'Cold Storage Unit C1 (2-8°C)',
        returnEligible: 'No',
        category: 'Endocrinology / Biologics',
        remarks: 'Non-returnable cold-chain insulin; eligible for hospital-to-hospital marketplace.',
        status: 'Active',
        history: [
          { timestamp: U.addDaysISO(-45) + 'T10:00:00.000Z', action: 'Registered', details: 'Initial stock 120 pens registered.' }
        ],
        createdAt: U.addDaysISO(-45)
      },
      {
        id: 'INV-1003',
        orgId: 'ORG-HOSP-01',
        productName: 'Ceftriaxone Sodium 1g Injection',
        manufacturer: 'MedNova Pharmaceuticals',
        batchNumber: 'MN-CEF-5104',
        mfgDate: U.addDaysISO(-400),
        expiryDate: U.addDaysISO(22),
        quantity: 180,
        initialQuantity: 240,
        unitPrice: 135,
        storageLocation: 'ICU Buffer Vault B1',
        returnEligible: 'Yes',
        category: 'Injectable Antibiotics',
        remarks: 'Urgent 30-day band returnable batch; partial return already submitted.',
        status: 'Return Requested',
        history: [
          { timestamp: U.addDaysISO(-60) + 'T08:15:00.000Z', action: 'Registered', details: 'Initial stock 240 vials.' },
          { timestamp: U.addDaysISO(-2) + 'T11:20:00.000Z', action: 'Return Requested', details: 'Return request RET-2001 submitted for 180 vials.' }
        ],
        createdAt: U.addDaysISO(-60)
      },
      {
        id: 'INV-1004',
        orgId: 'ORG-HOSP-01',
        productName: 'Paracetamol IV 1000mg/100mL',
        manufacturer: 'Apex BioLabs',
        batchNumber: 'AB-PCM-3390',
        mfgDate: U.addDaysISO(-390),
        expiryDate: U.addDaysISO(18),
        quantity: 250,
        initialQuantity: 300,
        unitPrice: 72,
        storageLocation: 'Emergency Ward Store E4',
        returnEligible: 'No',
        category: 'Analgesics & Antipyretics',
        remarks: 'Listed on PRISM Marketplace for near-expiry redistribution.',
        status: 'Active',
        history: [
          { timestamp: U.addDaysISO(-50) + 'T12:00:00.000Z', action: 'Registered', details: 'Initial stock 300 bottles.' }
        ],
        createdAt: U.addDaysISO(-50)
      },
      {
        id: 'INV-1005',
        orgId: 'ORG-HOSP-01',
        productName: 'Enoxaparin Sodium 40mg Syringe',
        manufacturer: 'MedNova Pharmaceuticals',
        batchNumber: 'MN-ENX-7701',
        mfgDate: U.addDaysISO(-520),
        expiryDate: U.addDaysISO(-6),
        quantity: 65,
        initialQuantity: 100,
        unitPrice: 410,
        storageLocation: 'Quarantine & Expired Cage Q2',
        returnEligible: 'Yes',
        category: 'Anticoagulants',
        remarks: 'Past expiry date; automatically flagged for safe disposal.',
        status: 'Expired',
        history: [
          { timestamp: U.addDaysISO(-90) + 'T09:00:00.000Z', action: 'Registered', details: 'Initial stock 100 syringes.' },
          { timestamp: U.addDaysISO(-6) + 'T00:05:00.000Z', action: 'Expired', details: 'Batch crossed expiry threshold; disposal ticket generated.' }
        ],
        createdAt: U.addDaysISO(-90)
      },
      {
        id: 'INV-1006',
        orgId: 'ORG-HOSP-01',
        productName: 'Ondansetron 4mg/2mL Ampoule',
        manufacturer: 'Apex BioLabs',
        batchNumber: 'AB-OND-1142',
        mfgDate: U.addDaysISO(-210),
        expiryDate: U.addDaysISO(240),
        quantity: 140,
        initialQuantity: 160,
        unitPrice: 32,
        storageLocation: 'Main Pharmacy Rack C3',
        returnEligible: 'No',
        category: 'Antiemetics',
        remarks: '20 ampoules damaged during pallet handling; remaining 140 active.',
        status: 'Damaged',
        history: [
          { timestamp: U.addDaysISO(-25) + 'T16:40:00.000Z', action: 'Registered', details: 'Initial stock 160 ampoules.' },
          { timestamp: U.addDaysISO(-3) + 'T10:15:00.000Z', action: 'Damage Reported', details: '20 ampoules reported crushed (DMG-3001).' }
        ],
        createdAt: U.addDaysISO(-25)
      },
      {
        id: 'INV-1007',
        orgId: 'ORG-HOSP-01',
        productName: 'Meropenem 1g IV Vial',
        manufacturer: 'MedNova Pharmaceuticals',
        batchNumber: 'MN-MER-6091',
        mfgDate: U.addDaysISO(-180),
        expiryDate: U.addDaysISO(115),
        quantity: 75,
        initialQuantity: 75,
        unitPrice: 890,
        storageLocation: 'Quarantine & Expired Cage Q1',
        returnEligible: 'Yes',
        category: 'Critical Care Antibiotics',
        remarks: 'Temperature excursion flagged during transit; held under 48h quarantine.',
        status: 'Quarantined',
        history: [
          { timestamp: U.addDaysISO(-15) + 'T11:00:00.000Z', action: 'Registered', details: 'Initial stock 75 vials.' },
          { timestamp: U.addDaysISO(-1) + 'T08:00:00.000Z', action: 'Quarantined', details: 'Moved to quarantine QRN-4001 pending QA review.' }
        ],
        createdAt: U.addDaysISO(-15)
      },
      {
        id: 'INV-1008',
        orgId: 'ORG-HOSP-01',
        productName: 'Atorvastatin 20mg Tablets (Strip/10)',
        manufacturer: 'Apex BioLabs',
        batchNumber: 'AB-ATV-9920',
        mfgDate: U.addDaysISO(-90),
        expiryDate: U.addDaysISO(310),
        quantity: 600,
        initialQuantity: 700,
        unitPrice: 55,
        storageLocation: 'Outpatient Dispensary D1',
        returnEligible: 'No',
        category: 'Cardiovascular',
        remarks: 'Healthy long-shelf-life stock.',
        status: 'Active',
        history: [
          { timestamp: U.addDaysISO(-20) + 'T10:00:00.000Z', action: 'Registered', details: 'Initial stock 700 strips.' }
        ],
        createdAt: U.addDaysISO(-20)
      },
      {
        id: 'INV-1009',
        orgId: 'ORG-HOSP-01',
        productName: 'Azithromycin 500mg Tablets (Box)',
        manufacturer: 'MedNova Pharmaceuticals',
        batchNumber: 'MN-AZM-1208',
        mfgDate: U.addDaysISO(-340),
        expiryDate: U.addDaysISO(78),
        quantity: 160,
        initialQuantity: 200,
        unitPrice: 95,
        storageLocation: 'Main Pharmacy Rack A4',
        returnEligible: 'Yes',
        category: 'Antibiotics',
        remarks: '90-day band returnable stock.',
        status: 'Active',
        history: [
          { timestamp: U.addDaysISO(-40) + 'T12:20:00.000Z', action: 'Registered', details: 'Initial stock 200 boxes.' }
        ],
        createdAt: U.addDaysISO(-40)
      },
      {
        id: 'INV-1010',
        orgId: 'ORG-HOSP-02',
        productName: 'Pantoprazole 40mg IV Injection',
        manufacturer: 'Apex BioLabs',
        batchNumber: 'AB-PAN-4410',
        mfgDate: U.addDaysISO(-310),
        expiryDate: U.addDaysISO(52),
        quantity: 220,
        initialQuantity: 260,
        unitPrice: 68,
        storageLocation: 'St. Jude Central Store S2',
        returnEligible: 'No',
        category: 'Gastroenterology',
        remarks: 'Surplus near-expiry non-returnable stock available for partner hospitals.',
        status: 'Active',
        history: [
          { timestamp: U.addDaysISO(-35) + 'T09:00:00.000Z', action: 'Registered', details: 'Initial stock 260 vials.' }
        ],
        createdAt: U.addDaysISO(-35)
      }
    ];

    const returnRequests = [
      {
        id: 'RET-2001',
        inventoryId: 'INV-1003',
        hospitalOrgId: 'ORG-HOSP-01',
        manufacturerOrgId: 'ORG-MFG-01',
        productName: 'Ceftriaxone Sodium 1g Injection',
        batchNumber: 'MN-CEF-5104',
        quantity: 180,
        unitPrice: 135,
        reason: 'Low ICU utilization ahead of 30-day expiry window',
        status: 'Submitted',
        requestedBy: 'Neha Kulkarni',
        requestedAt: U.addDaysISO(-2) + 'T11:20:00.000Z',
        supportingDocs: [],
        remarks: 'Sealed outer cartons verified by store.',
        recoveredValue: 0,
        timeline: [
          { status: 'Submitted', at: U.addDaysISO(-2) + 'T11:20:00.000Z', by: 'Neha Kulkarni', note: 'Return request submitted to MedNova Pharmaceuticals.' }
        ]
      },
      {
        id: 'RET-2002',
        inventoryId: 'INV-1001',
        hospitalOrgId: 'ORG-HOSP-01',
        manufacturerOrgId: 'ORG-MFG-01',
        productName: 'Amoxicillin + Clavulanate 625mg',
        batchNumber: 'MN-AMX-2409',
        quantity: 80,
        unitPrice: 48,
        reason: 'Formulary consolidation surplus',
        status: 'Redistributed',
        requestedBy: 'Neha Kulkarni',
        requestedAt: U.addDaysISO(-18) + 'T09:45:00.000Z',
        supportingDocs: [],
        remarks: 'Passed GMP inspection and redistributed to rural clinic network.',
        recoveredValue: 3840,
        timeline: [
          { status: 'Submitted', at: U.addDaysISO(-18) + 'T09:45:00.000Z', by: 'Neha Kulkarni', note: 'Submitted for 80 packs.' },
          { status: 'Approved', at: U.addDaysISO(-16) + 'T10:15:00.000Z', by: 'Vikram Rao', note: 'Eligible under 180-day policy.' },
          { status: 'Pickup Scheduled', at: U.addDaysISO(-15) + 'T14:00:00.000Z', by: 'Vikram Rao', note: 'Pickup order PKP-5001 assigned.' },
          { status: 'Received', at: U.addDaysISO(-13) + 'T16:30:00.000Z', by: 'Vikram Rao', note: 'Received at MedNova Hub.' },
          { status: 'Inspection Passed', at: U.addDaysISO(-12) + 'T11:00:00.000Z', by: 'Dr. Kavita Iyer', note: 'Batch & seal integrity verified.' },
          { status: 'Redistributed', at: U.addDaysISO(-11) + 'T15:20:00.000Z', by: 'Dr. Kavita Iyer', note: 'Credit note & redistribution finalized.' }
        ]
      }
    ];

    const pickupOrders = [
      {
        id: 'PKP-5001',
        orderType: 'Return',
        relatedId: 'RET-2002',
        carrier: 'MedLogix Cold-Chain Fleet',
        driverName: 'Rajesh Sharma',
        vehicleNo: 'MH-04-AB-8821',
        scheduledDate: U.addDaysISO(-15),
        status: 'Completed',
        createdAt: U.addDaysISO(-15)
      },
      {
        id: 'PKP-5002',
        orderType: 'Disposal',
        relatedId: 'DSP-6001',
        carrier: 'EcoShield Bio-Van #04',
        driverName: 'Suresh Patil',
        vehicleNo: 'MH-43-BW-1190',
        scheduledDate: U.addDaysISO(1),
        status: 'Pickup Scheduled',
        createdAt: U.addDaysISO(-1)
      }
    ];

    const shipments = [
      {
        id: 'SHP-7001',
        pickupOrderId: 'PKP-5001',
        relatedId: 'RET-2002',
        origin: 'CityCare General Hospital, Mumbai',
        destination: 'MedNova Pharmaceuticals Hub, Hyderabad',
        status: 'Delivered',
        updatedAt: U.addDaysISO(-13) + 'T16:30:00.000Z'
      }
    ];

    const inspectionRecords = [
      {
        id: 'INS-8001',
        returnRequestId: 'RET-2002',
        inspectorName: 'Dr. Kavita Iyer',
        batchVerified: true,
        quantityReceived: 80,
        packagingIntact: true,
        temperatureCompliant: true,
        result: 'Passed',
        remarks: 'All 80 packs sealed, clean, and within potency window.',
        inspectedAt: U.addDaysISO(-12) + 'T11:00:00.000Z'
      }
    ];

    const marketplaceListings = [
      {
        id: 'MKT-9001',
        inventoryId: 'INV-1002',
        orgId: 'ORG-HOSP-01',
        hospitalName: 'CityCare General Hospital',
        location: 'Mumbai, MH',
        contactName: 'Dr. Arjun Mehta',
        contactEmail: 'inv.manager@citycare.demo',
        contactPhone: '+91-22-4090-1100',
        productName: 'Insulin Glargine 100 IU/mL Pen',
        manufacturer: 'Apex BioLabs',
        batchNumber: 'AB-INS-8812',
        availableQuantity: 90,
        unitPrice: 640,
        expiryDate: U.addDaysISO(62),
        expiryBand: '90-Day Band',
        status: 'Active',
        notes: 'Cold-chain maintained at 2-8°C. Available for institutional transfer without payment on platform.',
        createdAt: U.addDaysISO(-5)
      },
      {
        id: 'MKT-9002',
        inventoryId: 'INV-1004',
        orgId: 'ORG-HOSP-01',
        hospitalName: 'CityCare General Hospital',
        location: 'Mumbai, MH',
        contactName: 'Neha Kulkarni',
        contactEmail: 'pharmacist@citycare.demo',
        contactPhone: '+91-22-4090-1100',
        productName: 'Paracetamol IV 1000mg/100mL',
        manufacturer: 'Apex BioLabs',
        batchNumber: 'AB-PCM-3390',
        availableQuantity: 250,
        unitPrice: 72,
        expiryDate: U.addDaysISO(18),
        expiryBand: '30-Day Band',
        status: 'Active',
        notes: 'Urgent near-expiry stock; ideal for high-volume surgical wards.',
        createdAt: U.addDaysISO(-3)
      },
      {
        id: 'MKT-9003',
        inventoryId: 'INV-1010',
        orgId: 'ORG-HOSP-02',
        hospitalName: 'St. Jude Medical Center',
        location: 'Bengaluru, KA',
        contactName: 'Priya Menon',
        contactEmail: 'pharmacist@stjude.demo',
        contactPhone: '+91-80-2211-8844',
        productName: 'Pantoprazole 40mg IV Injection',
        manufacturer: 'Apex BioLabs',
        batchNumber: 'AB-PAN-4410',
        availableQuantity: 220,
        unitPrice: 68,
        expiryDate: U.addDaysISO(52),
        expiryBand: '90-Day Band',
        status: 'Active',
        notes: 'Direct inter-hospital coordination via compliance desk.',
        createdAt: U.addDaysISO(-4)
      }
    ];

    const marketplaceTransactions = [
      {
        id: 'MTX-9501',
        listingId: 'MKT-9002',
        inventoryId: 'INV-1004',
        fromOrgId: 'ORG-HOSP-01',
        toOrgName: 'Apex Community Clinic',
        productName: 'Paracetamol IV 1000mg/100mL',
        batchNumber: 'AB-PCM-3390',
        quantityTransferred: 50,
        unitPrice: 72,
        recoveredValue: 3600,
        recordedBy: 'Dr. Arjun Mehta',
        recordedAt: U.addDaysISO(-2) + 'T14:30:00.000Z',
        notes: 'Inter-facility allocation completed off-platform; stock decremented.'
      }
    ];

    const damageReports = [
      {
        id: 'DMG-3001',
        inventoryId: 'INV-1006',
        orgId: 'ORG-HOSP-01',
        productName: 'Ondansetron 4mg/2mL Ampoule',
        batchNumber: 'AB-OND-1142',
        quantity: 20,
        unitPrice: 32,
        damageType: 'Crushed / Broken Vial',
        remarks: 'Outer carton dropped during receiving bay transfer; 20 glass ampoules cracked.',
        reportedBy: 'Rohan Deshmukh',
        reportedAt: U.addDaysISO(-3) + 'T10:15:00.000Z',
        evidence: [],
        status: 'Submitted',
        reviewedBy: null,
        reviewRemarks: '',
        disposalRequestId: null
      }
    ];

    const quarantineRecords = [
      {
        id: 'QRN-4001',
        inventoryId: 'INV-1007',
        orgId: 'ORG-HOSP-01',
        productName: 'Meropenem 1g IV Vial',
        batchNumber: 'MN-MER-6091',
        quantity: 75,
        reason: 'Cold-chain logger excursion alert (11°C for 45 mins) awaiting stability confirmation',
        initiatedBy: 'Rohan Deshmukh',
        assignedOfficer: 'Meera Nair',
        initiatedAt: U.addHoursISO(-18),
        dueAt: U.addHoursISO(30),
        alertsSent: [12],
        status: 'Active',
        resolutionNotes: '',
        resolvedAt: null
      },
      {
        id: 'QRN-4002',
        inventoryId: 'INV-1005',
        orgId: 'ORG-HOSP-01',
        productName: 'Enoxaparin Sodium 40mg Syringe',
        batchNumber: 'MN-ENX-7701',
        quantity: 65,
        reason: 'Expired stock awaiting compliance disposal clearance',
        initiatedBy: 'Meera Nair',
        assignedOfficer: 'Meera Nair',
        initiatedAt: U.addHoursISO(-54),
        dueAt: U.addHoursISO(-6),
        alertsSent: [12, 24, 36, 48],
        status: 'Overdue',
        resolutionNotes: '',
        resolvedAt: null
      }
    ];

    const disposalRequests = [
      {
        id: 'DSP-6001',
        inventoryId: 'INV-1005',
        sourceType: 'Expired',
        sourceId: 'INV-1005',
        hospitalOrgId: 'ORG-HOSP-01',
        hospitalName: 'CityCare General Hospital',
        agencyOrgId: 'ORG-DISP-01',
        agencyName: 'EcoShield BioDisposal',
        productName: 'Enoxaparin Sodium 40mg Syringe',
        batchNumber: 'MN-ENX-7701',
        quantity: 65,
        unitPrice: 410,
        disposalReason: 'Batch past manufacturer expiry date',
        wasteCategory: 'Expired Cytotoxic / Anticoagulant Sharps',
        requestDate: U.addDaysISO(-5),
        priority: 'High',
        status: 'Pickup Scheduled',
        pickupOrderId: 'PKP-5002',
        collectedAt: null,
        verifiedAt: null,
        processingMethod: '',
        certificateId: null,
        timeline: [
          { status: 'Disposal Pending', at: U.addDaysISO(-5) + 'T09:00:00.000Z', by: 'System Expiry Engine', note: 'Auto-generated upon batch expiry.' },
          { status: 'Approved', at: U.addDaysISO(-4) + 'T11:30:00.000Z', by: 'Meera Nair', note: 'Approved for EcoShield collection.' },
          { status: 'Pickup Scheduled', at: U.addDaysISO(-1) + 'T14:15:00.000Z', by: 'Suresh Patil', note: 'Scheduled EcoShield Bio-Van #04.' }
        ]
      },
      {
        id: 'DSP-6002',
        inventoryId: null,
        sourceType: 'Damaged',
        sourceId: 'DMG-2988',
        hospitalOrgId: 'ORG-HOSP-01',
        hospitalName: 'CityCare General Hospital',
        agencyOrgId: 'ORG-DISP-01',
        agencyName: 'EcoShield BioDisposal',
        productName: 'Heparin Sodium 5000 IU Vial',
        batchNumber: 'MN-HEP-1022',
        quantity: 30,
        unitPrice: 185,
        disposalReason: 'Broken seals during ward audit',
        wasteCategory: 'Discarded Pharmaceutical Vials',
        requestDate: U.addDaysISO(-22),
        priority: 'Medium',
        status: 'Closed',
        pickupOrderId: null,
        collectedAt: U.addDaysISO(-20) + 'T10:00:00.000Z',
        verifiedAt: U.addDaysISO(-19) + 'T13:00:00.000Z',
        processingMethod: 'High-Temperature Rotary Kiln Incineration (1100°C)',
        certificateId: 'CERT-2026-0041',
        timeline: [
          { status: 'Disposal Pending', at: U.addDaysISO(-22) + 'T10:00:00.000Z', by: 'Meera Nair', note: 'Approved from prior damage audit.' },
          { status: 'Collected', at: U.addDaysISO(-20) + 'T10:00:00.000Z', by: 'Suresh Patil', note: 'Collected in sealed yellow bio-bins.' },
          { status: 'Completed', at: U.addDaysISO(-19) + 'T16:40:00.000Z', by: 'Ananya Verma', note: 'Incineration completed and simulated certificate issued.' },
          { status: 'Closed', at: U.addDaysISO(-19) + 'T16:45:00.000Z', by: 'Ananya Verma', note: 'Lifecycle closed.' }
        ]
      }
    ];

    const disposalCertificates = [
      {
        id: 'CERT-2026-0041',
        disposalRequestId: 'DSP-6002',
        hospitalName: 'CityCare General Hospital',
        wasteDetails: 'Heparin Sodium 5000 IU Vial — Discarded Pharmaceutical Vials',
        batchNumber: 'MN-HEP-1022',
        quantityProcessed: 30,
        processingMethod: 'High-Temperature Rotary Kiln Incineration (1100°C)',
        facilityName: 'EcoShield BioDisposal — Taloja Treatment Plant',
        processingDate: U.addDaysISO(-19),
        authorizedOperator: 'Ananya Verma',
        status: 'Issued (Simulated)',
        simulated: true,
        issuedAt: U.addDaysISO(-19) + 'T16:45:00.000Z'
      }
    ];

    const notifications = [
      {
        id: 'NTF-001',
        title: '30-Day Expiry Alert: Paracetamol IV 1000mg/100mL',
        message: 'Batch AB-PCM-3390 expires in 18 days (250 units). Consider Marketplace allocation.',
        category: 'Expiry',
        targetRole: 'All',
        relatedId: 'INV-1004',
        read: false,
        createdAt: U.addDaysISO(-1) + 'T08:00:00.000Z'
      },
      {
        id: 'NTF-002',
        title: 'New Return Request Submitted (RET-2001)',
        message: 'CityCare General Hospital submitted a return for 180 vials of Ceftriaxone Sodium 1g.',
        category: 'Returns',
        targetRole: 'Return Manager',
        relatedId: 'RET-2001',
        read: false,
        createdAt: U.addDaysISO(-2) + 'T11:25:00.000Z'
      },
      {
        id: 'NTF-003',
        title: 'Quarantine Overdue Alert (QRN-4002)',
        message: 'Batch MN-ENX-7701 exceeded the 48-hour compliance window. Immediate officer action required.',
        category: 'Quarantine',
        targetRole: 'Compliance Officer',
        relatedId: 'QRN-4002',
        read: false,
        createdAt: U.addHoursISO(-2)
      },
      {
        id: 'NTF-004',
        title: 'Damage Report Pending Review (DMG-3001)',
        message: '20 ampoules of Ondansetron 4mg reported crushed by Rohan Deshmukh.',
        category: 'Damage',
        targetRole: 'Compliance Officer',
        relatedId: 'DMG-3001',
        read: false,
        createdAt: U.addDaysISO(-3) + 'T10:20:00.000Z'
      }
    ];

    const auditLogs = [
      {
        id: 'AUD-1001',
        user: 'Dr. Arjun Mehta',
        organization: 'CityCare General Hospital',
        timestamp: U.addDaysISO(-30) + 'T09:30:00.000Z',
        action: 'Inventory Created',
        module: 'Inventory',
        previousValue: '—',
        newValue: 'INV-1001 (Amoxicillin + Clavulanate 625mg, Qty: 500)',
        relatedId: 'INV-1001'
      },
      {
        id: 'AUD-1002',
        user: 'Neha Kulkarni',
        organization: 'CityCare General Hospital',
        timestamp: U.addDaysISO(-2) + 'T11:20:00.000Z',
        action: 'Return Request Created',
        module: 'Returns',
        previousValue: 'Active (180 vials)',
        newValue: 'RET-2001 Submitted (180 vials)',
        relatedId: 'RET-2001'
      },
      {
        id: 'AUD-1003',
        user: 'Rohan Deshmukh',
        organization: 'CityCare General Hospital',
        timestamp: U.addDaysISO(-3) + 'T10:15:00.000Z',
        action: 'Damage Report Created',
        module: 'Damage',
        previousValue: 'Active (160 ampoules)',
        newValue: 'DMG-3001 Submitted (20 crushed)',
        relatedId: 'DMG-3001'
      },
      {
        id: 'AUD-1004',
        user: 'Ananya Verma',
        organization: 'EcoShield BioDisposal',
        timestamp: U.addDaysISO(-19) + 'T16:45:00.000Z',
        action: 'Disposal Certificate Generated (Simulated)',
        module: 'Disposal',
        previousValue: 'Processing',
        newValue: 'CERT-2026-0041 Issued',
        relatedId: 'DSP-6002'
      }
    ];

    const masterData = {
      medicineCategories: [
        'Antibiotics',
        'Injectable Antibiotics',
        'Analgesics & Antipyretics',
        'Anticoagulants',
        'Antiemetics',
        'Cardiovascular',
        'Critical Care Antibiotics',
        'Endocrinology / Biologics',
        'Gastroenterology',
        'Oncology'
      ],
      manufacturers: [
        'MedNova Pharmaceuticals',
        'Apex BioLabs',
        'Zenith Lifesciences',
        'CrestCare Pharma'
      ],
      storageLocations: [
        'Main Pharmacy Rack A2',
        'Main Pharmacy Rack A4',
        'Main Pharmacy Rack C3',
        'Cold Storage Unit C1 (2-8°C)',
        'ICU Buffer Vault B1',
        'Emergency Ward Store E4',
        'Outpatient Dispensary D1',
        'Quarantine & Expired Cage Q1',
        'Quarantine & Expired Cage Q2'
      ],
      damageTypes: [
        'Crushed / Broken Vial',
        'Water / Moisture Exposure',
        'Temperature Excursion',
        'Tampered / Broken Seal',
        'Label Illegible / Defaced'
      ],
      wasteCategories: [
        'Expired Solid Dosage Forms',
        'Discarded Pharmaceutical Vials',
        'Expired Cytotoxic / Anticoagulant Sharps',
        'Contaminated Liquid Ampoules',
        'Cold-Chain Compromised Biologics'
      ],
      disposalMethods: [
        'High-Temperature Rotary Kiln Incineration (1100°C)',
        'Autoclave Sterilization + Shredding',
        'Chemical Inactivation & Encapsulation',
        'Plasma Pyrolysis'
      ],
      organizationTypes: [
        'Hospital',
        'Manufacturer',
        'Disposal Agency',
        'Administrator'
      ]
    };

    const settings = {
      quarantineBusinessHours: 48,
      quarantineAlertIntervalHours: 12,
      quarantineTestMode: false,
      quarantineTestTotalSeconds: 48,
      quarantineTestIntervalSeconds: 12,
      allowExpiredReturnsPolicy: false,
      riskAssumptions: {
        band180: 0.15,
        band90: 0.40,
        band30: 0.80
      },
      initializedAt: nowIso
    };

    return {
      schemaVersion: 1,
      users,
      organizations,
      inventory,
      returnRequests,
      marketplaceListings,
      marketplaceTransactions,
      damageReports,
      disposalRequests,
      pickupOrders,
      shipments,
      inspectionRecords,
      quarantineRecords,
      disposalCertificates,
      notifications,
      auditLogs,
      masterData,
      rolePermissions: JSON.parse(JSON.stringify(DEFAULT_ROLE_PERMISSIONS)),
      settings
    };
  }

  PRISM.DemoData = {
    DEFAULT_ROLE_PERMISSIONS,
    DEMO_CREDENTIALS,
    buildInitialState
  };
})(window);
