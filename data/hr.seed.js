/*
 * HR sample data (Samson Group).
 * Schedule and attendance are generated around TODAY so the demo always has fresh data.
 *
 * Rates marked (check) must be confirmed against current DOLE / SSS / PhilHealth / Pag-IBIG tables.
 */
ERP.registerSeed('hr', function () {
  const today = ERP.isoDate();
  const rel = (n) => ERP.addDays(today, n); // dates relative to today keep the demo alerts fresh

  // The employee profile is the central record: every other HR page reads from it.
  // Government ID numbers below are made up for the demo.
  const base = (o) => Object.assign({
    department: 'Store Operations', managerId: 'E001', email: '', address: 'Cebu City', birthDate: '', civilStatus: 'Single',
    emergencyName: '', emergencyRelation: '', emergencyPhone: '',
    sssNo: '', philhealthNo: '', pagibigNo: '', tin: '', healthCardExpiry: '', contractSigned: true, contractEnd: '', pin: '1234',
    apps: { pos: true, food: false, receiving: false, cashCount: false, erp: false }
  }, o);
  const employees = [
    base({ id: 'E001', firstName: 'Maria', lastName: 'Santos', position: 'Store Manager', employmentType: 'Regular', dailyRate: 1000, dateHired: '2023-02-01', phone: '0917 000 0001', status: 'Active', managerId: '',
      email: 'maria.santos@westjones.example', birthDate: '1990-12-12', civilStatus: 'Married', address: 'Guadalupe, Cebu City', emergencyName: 'Ramon Santos', emergencyRelation: 'Spouse', emergencyPhone: '0917 100 0001',
      sssNo: '06-1000001-1', philhealthNo: '12-000000001-1', pagibigNo: '1210-0000-0001', tin: '100-000-001-000', healthCardExpiry: '2027-05-31',
      apps: { pos: true, food: true, receiving: true, cashCount: true, erp: true } }),
    base({ id: 'E002', firstName: 'Jose', lastName: 'Reyes', position: 'Shift Supervisor', employmentType: 'Regular', dailyRate: 650, dateHired: '2023-06-15', phone: '0917 000 0002', status: 'Active',
      email: 'jose.reyes@westjones.example', birthDate: '1995-04-03', address: 'Sambag II, Cebu City', emergencyName: 'Lorna Reyes', emergencyRelation: 'Mother', emergencyPhone: '0917 100 0002',
      sssNo: '06-1000002-2', philhealthNo: '12-000000002-2', pagibigNo: '1210-0000-0002', tin: '100-000-002-000', healthCardExpiry: '2027-03-15',
      apps: { pos: true, food: true, receiving: true, cashCount: true, erp: false } }),
    base({ id: 'E003', firstName: 'Ana', lastName: 'Cruz', position: 'Shift Supervisor', employmentType: 'Regular', dailyRate: 650, dateHired: '2024-01-10', phone: '0917 000 0003', status: 'Active',
      email: 'ana.cruz@westjones.example', birthDate: '1997-' + rel(9).slice(5), address: 'Lahug, Cebu City', emergencyName: 'Pedro Cruz', emergencyRelation: 'Father', emergencyPhone: '0917 100 0003',
      sssNo: '06-1000003-3', philhealthNo: '12-000000003-3', pagibigNo: '1210-0000-0003', tin: '100-000-003-000', healthCardExpiry: '2027-01-20',
      apps: { pos: true, food: true, receiving: true, cashCount: true, erp: false } }),
    base({ id: 'E004', firstName: 'Mark', lastName: 'Villanueva', position: 'Store Crew', employmentType: 'Regular', dailyRate: 582, dateHired: '2024-05-20', phone: '0917 000 0004', status: 'Active', managerId: 'E002',
      email: 'mark.v@westjones.example', birthDate: '2000-07-21', address: 'Labangon, Cebu City', emergencyName: 'Rosa Villanueva', emergencyRelation: 'Mother', emergencyPhone: '0917 100 0004',
      sssNo: '06-1000004-4', philhealthNo: '12-000000004-4', pagibigNo: '1210-0000-0004', tin: '100-000-004-000', healthCardExpiry: '2027-04-30',
      apps: { pos: true, food: true, receiving: false, cashCount: false, erp: false } }),
    base({ id: 'E005', firstName: 'Liza', lastName: 'Gonzales', position: 'Store Crew', employmentType: 'Probationary', dailyRate: 582, dateHired: rel(-165), phone: '0917 000 0005', status: 'Active', managerId: 'E002',
      email: 'liza.g@westjones.example', birthDate: '2003-02-14', address: 'Punta Princesa, Cebu City', emergencyName: 'Nena Gonzales', emergencyRelation: 'Mother', emergencyPhone: '0917 100 0005',
      sssNo: '06-1000005-5', philhealthNo: '12-000000005-5', pagibigNo: '1210-0000-0005', tin: '100-000-005-000', healthCardExpiry: '2027-02-28',
      apps: { pos: true, food: true, receiving: false, cashCount: false, erp: false } }),
    base({ id: 'E006', firstName: 'Paolo', lastName: 'Ramos', position: 'Store Crew', employmentType: 'Probationary', dailyRate: 582, dateHired: '2026-09-15', phone: '0917 000 0006', status: 'Active', managerId: 'E003',
      email: 'paolo.r@westjones.example', birthDate: '2002-11-30', address: 'Mambaling, Cebu City', emergencyName: 'Carlos Ramos', emergencyRelation: 'Brother', emergencyPhone: '0917 100 0006',
      sssNo: '06-1000006-6', philhealthNo: '12-000000006-6', pagibigNo: '1210-0000-0006', tin: '100-000-006-000', healthCardExpiry: rel(12),
      apps: { pos: true, food: false, receiving: false, cashCount: false, erp: false } }),
    base({ id: 'E007', firstName: 'Grace', lastName: 'Aquino', position: 'Store Crew', employmentType: 'Contractual', dailyRate: 582, dateHired: '2026-10-01', phone: '0917 000 0007', status: 'Active', managerId: 'E002',
      email: 'grace.a@westjones.example', birthDate: '2001-09-09', address: 'Tisa, Cebu City', emergencyName: 'Luz Aquino', emergencyRelation: 'Mother', emergencyPhone: '0917 100 0007',
      sssNo: '06-1000007-7', philhealthNo: '12-000000007-7', pagibigNo: '1210-0000-0007', tin: '', healthCardExpiry: '2027-09-30', contractEnd: '2027-03-31',
      apps: { pos: true, food: false, receiving: false, cashCount: false, erp: false } }),
    base({ id: 'E008', firstName: 'Ramil', lastName: 'Flores', position: 'Store Crew', employmentType: 'Contractual', dailyRate: 540, dateHired: '2026-06-01', phone: '0917 000 0008', status: 'Active', managerId: 'E003',
      email: 'ramil.f@westjones.example', birthDate: '1999-01-25', address: 'Basak, Cebu City', emergencyName: 'Joy Flores', emergencyRelation: 'Sister', emergencyPhone: '0917 100 0008',
      sssNo: '06-1000008-8', philhealthNo: '', pagibigNo: '1210-0000-0008', tin: '100-000-008-000', healthCardExpiry: '2027-01-31', contractEnd: rel(14), contractSigned: false,
      apps: { pos: true, food: true, receiving: false, cashCount: false, erp: false } }),
    // A new hire who has not started yet. Status "Pre-hire" keeps them off rosters and payroll until HR activates them.
    base({ id: 'E009', firstName: 'Carlo', lastName: 'Mendoza', position: 'Store Crew', employmentType: 'Probationary', dailyRate: 582, dateHired: rel(5), phone: '0917 000 0009', status: 'Pre-hire', managerId: 'E002',
      email: 'carlo.m@westjones.example', birthDate: '2004-05-05', address: 'Sambag I, Cebu City', emergencyName: 'Elena Mendoza', emergencyRelation: 'Mother', emergencyPhone: '0917 100 0009',
      sssNo: '06-1000009-9', philhealthNo: '', pagibigNo: '', tin: '', healthCardExpiry: '', contractSigned: true,
      apps: { pos: false, food: false, receiving: false, cashCount: false, erp: false } })
  ];

  const leaveRequests = [
    { id: 'LV-001', employeeId: 'E004', type: 'SIL', start: rel(-9), end: rel(-9), reason: 'Family errand', status: 'Approved', requestedAt: rel(-14), decidedBy: 'Maria Santos' },
    { id: 'LV-002', employeeId: 'E002', type: 'SIL', start: rel(3), end: rel(4), reason: 'Sister\'s wedding in Bohol', status: 'Pending', requestedAt: rel(-1) },
    { id: 'LV-003', employeeId: 'E006', type: 'SL', start: rel(1), end: rel(1), reason: 'Dental procedure', status: 'Pending', requestedAt: rel(0) },
    { id: 'LV-004', employeeId: 'E001', type: 'SIL', start: rel(20), end: rel(22), reason: 'Christmas trip home', status: 'Approved', requestedAt: rel(-6), decidedBy: 'Admin' },
    { id: 'LV-005', employeeId: 'E007', type: 'EL', start: rel(-4), end: rel(-4), reason: 'Flooding at home', status: 'Approved', requestedAt: rel(-4), decidedBy: 'Jose Reyes' }
  ];
  const onLeave = (empId, date) => leaveRequests.some((r) => r.employeeId === empId && r.status === 'Approved' && r.start <= date && r.end >= date);

  // Who usually works which shift (M = morning, A = afternoon, N = night). One rest day each.
  const pattern = {
    E001: ['M', 'M', 'M', 'M', 'M', 'OFF', 'OFF'],
    E002: ['A', 'A', 'A', 'OFF', 'A', 'A', 'M'],
    E003: ['N', 'N', 'OFF', 'N', 'N', 'N', 'N'],
    E004: ['M', 'OFF', 'M', 'M', 'M', 'M', 'M'],
    E005: ['A', 'A', 'OFF', 'A', 'A', 'A', 'A'],
    E006: ['N', 'N', 'N', 'N', 'OFF', 'N', 'N'],
    E007: ['OFF', 'M', 'A', 'A', 'N', 'M', 'A'],
    E008: ['A', 'N', 'N', 'M', 'A', 'OFF', 'N']
  };

  const dow = (new Date().getDay() + 6) % 7;           // Monday = 0
  const weekStart = ERP.addDays(today, -dow - 7);      // Monday of last week

  // The roster starts early enough to cover the whole previous semi-monthly pay
  // period (1st-15th or 16th-end), so its payroll run has a full period of hours.
  const day = Number(today.slice(8));
  const prevPeriodStart = day <= 15 ? ERP.addDays(today.slice(0, 8) + '01', -1).slice(0, 8) + '16' : today.slice(0, 8) + '01';
  const mondayOf = (iso) => { const [y, m, d] = iso.split('-').map(Number); return ERP.addDays(iso, -((new Date(y, m - 1, d).getDay() + 6) % 7)); };
  const rosterStart = prevPeriodStart < weekStart ? mondayOf(prevPeriodStart) : weekStart;
  const hired = {};
  employees.forEach((e) => { hired[e.id] = e.dateHired || ''; });

  const schedule = [];
  // From rosterStart through next week. rosterStart is a Monday, so d % 7 is the weekday.
  for (let d = 0, date = rosterStart; date < ERP.addDays(weekStart, 21); d++, date = ERP.addDays(rosterStart, d)) {
    Object.keys(pattern).forEach((empId) => {
      const shift = pattern[empId][d % 7];
      if (shift !== 'OFF' && date >= hired[empId] && !onLeave(empId, date)) schedule.push({ id: 'S-' + date + '-' + empId, date, employeeId: empId, shift });
    });
  }

  // Sample time records for scheduled shifts before today, with some late arrivals.
  const starts = { M: '06:00', A: '14:00', N: '22:00' };
  const ends = { M: '14:00', A: '22:00', N: '06:00' };
  const lateMins = [0, 0, 0, 5, 0, 12, 0, 0, 25, 0, 0, 3];
  const attendance = [];
  schedule.filter((s) => s.date < today).forEach((s, i) => {
    if (i % 23 === 7) return; // an absence now and then
    const late = lateMins[i % lateMins.length];
    const [h, m] = starts[s.shift].split(':').map(Number);
    const tin = new Date(2000, 0, 1, h, m + late);
    const p = (n) => String(n).padStart(2, '0');
    const extra = i % 9 === 4 ? 60 : 0; // occasional 1-hour overtime
    const [eh, em] = ends[s.shift].split(':').map(Number);
    const tout = new Date(2000, 0, 1, eh, em + extra);
    attendance.push({
      id: 'A-' + s.id.slice(2),
      date: s.date,
      employeeId: s.employeeId,
      shift: s.shift,
      timeIn: p(tin.getHours()) + ':' + p(tin.getMinutes()),
      timeOut: p(tout.getHours()) + ':' + p(tout.getMinutes())
    });
  });

  return {
    employees,
    shiftTypes: [
      { code: 'M', name: 'Morning', start: '06:00', end: '14:00' },
      { code: 'A', name: 'Afternoon', start: '14:00', end: '22:00' },
      { code: 'N', name: 'Night', start: '22:00', end: '06:00' }
    ],
    schedule,
    attendance,
    settings: {
      minimumDailyRate: 582,      // Wage Order ROVII-27, Cebu City, effective 14 Oct 2026
      regularHours: 8,
      nightDiffPct: 0.10,         // 10 PM to 6 AM (check)
      overtimePct: 0.25,          // ordinary day OT premium (check)
      specialHolidayPct: 0.30,    // (check)
      regularHolidayPct: 1.00,    // worked regular holiday = 200% (check)
      // SSS, PhilHealth, Pag-IBIG and BIR tables for 2026 are built into modules/hr/payroll.js (GOV)
      minShiftStaff: { M: 2, A: 2, N: 2 }
    },
    // Philippine holidays in Dec 2026 to Jan 2027 (check against the official proclamation)
    holidays: [
      { date: '2026-11-30', name: 'Bonifacio Day', type: 'regular' },
      { date: '2026-12-08', name: 'Immaculate Conception', type: 'special' },
      { date: '2026-12-24', name: 'Christmas Eve', type: 'special' },
      { date: '2026-12-25', name: 'Christmas Day', type: 'regular' },
      { date: '2026-12-30', name: 'Rizal Day', type: 'regular' },
      { date: '2026-12-31', name: 'Last Day of the Year', type: 'special' },
      { date: '2027-01-01', name: "New Year's Day", type: 'regular' }
    ],
    payrollRuns: [],

    /* ---------- Time off ---------- */
    // Statutory leave comes from Philippine law (check the basis before real use). Store policy is editable.
    leavePolicies: [
      { code: 'SIL', name: 'Service incentive leave', days: 5, paid: true, minServiceMonths: 12, basis: 'Labor Code Art. 95', statutory: true },
      { code: 'SL', name: 'Sick leave', days: 5, paid: true, minServiceMonths: 6, basis: 'Store policy (check)', statutory: false },
      { code: 'EL', name: 'Emergency leave', days: 2, paid: false, minServiceMonths: 0, basis: 'Store policy (check)', statutory: false },
      { code: 'SPL', name: 'Solo parent leave', days: 7, paid: true, minServiceMonths: 6, basis: 'RA 8972 as amended by RA 11861', statutory: true },
      { code: 'PL', name: 'Paternity leave', days: 7, paid: true, minServiceMonths: 0, basis: 'RA 8187', statutory: true },
      { code: 'ML', name: 'Maternity leave', days: 105, paid: true, paidBy: 'SSS', minServiceMonths: 0, basis: 'RA 11210 (SSS benefit)', statutory: true },
      { code: 'UL', name: 'Unpaid leave', days: null, paid: false, minServiceMonths: 0, basis: 'Store policy', statutory: false }
    ],
    leaveRequests,

    /* ---------- Onboarding and offboarding workflows ---------- */
    // offset = days from the start date (onboarding) or last day (offboarding).
    // action = what the app does automatically when the task is ticked.
    workflowTemplates: [
      { type: 'onboarding', name: 'New store crew', tasks: [
        { title: 'Signed employment contract on file', owner: 'HR', offset: -5, action: 'contract' },
        { title: 'Collect SSS, PhilHealth, Pag-IBIG and TIN numbers', owner: 'Employee', offset: -3 },
        { title: 'Submit health certificate (Cebu City health office)', owner: 'Employee', offset: -2 },
        { title: 'Submit NBI or police clearance', owner: 'Employee', offset: -2 },
        { title: 'Report new hire to SSS, PhilHealth and Pag-IBIG', owner: 'HR', offset: 0 },
        { title: 'Set daily rate and add to payroll', owner: 'Finance', offset: 0 },
        { title: 'Create POS cashier login', owner: 'IT', offset: 0, action: 'grant-pos' },
        { title: 'Issue uniform, ID badge and locker', owner: 'Manager', offset: 0 },
        { title: 'Store orientation and food safety training', owner: 'Manager', offset: 1 },
        { title: 'Add to shift roster', owner: 'Manager', offset: 1, action: 'activate' }
      ] },
      { type: 'offboarding', name: 'Resignation or end of contract', tasks: [
        { title: 'Record resignation letter or end-of-contract notice', owner: 'HR', offset: -14 },
        { title: 'Turn over cash fund and last shift cash count', owner: 'Finance', offset: 0 },
        { title: 'Return uniform, ID badge and locker key', owner: 'Employee', offset: 0 },
        { title: 'Revoke POS and system access', owner: 'IT', offset: 0, action: 'revoke-apps' },
        { title: 'Clearance signed by store manager', owner: 'Manager', offset: 1 },
        { title: 'Compute final pay (unpaid days, pro-rated 13th month, unused SIL)', owner: 'HR', offset: 7 },
        { title: 'Release final pay within 30 days (DOLE Labor Advisory 06-2020)', owner: 'Finance', offset: 30 },
        { title: 'Issue Certificate of Employment', owner: 'HR', offset: 3 },
        { title: 'Mark employee inactive', owner: 'HR', offset: 1, action: 'deactivate' }
      ] }
    ],
    workflows: [
      { id: 'WF-001', type: 'onboarding', employeeId: 'E009', keyDate: rel(5), status: 'In progress', tasks: [
        { id: 'T1', title: 'Signed employment contract on file', owner: 'HR', action: 'contract', due: rel(0), done: true },
        { id: 'T2', title: 'Collect SSS, PhilHealth, Pag-IBIG and TIN numbers', owner: 'Employee', due: rel(2), done: false },
        { id: 'T3', title: 'Submit health certificate (Cebu City health office)', owner: 'Employee', due: rel(3), done: false },
        { id: 'T4', title: 'Submit NBI or police clearance', owner: 'Employee', due: rel(3), done: true },
        { id: 'T5', title: 'Report new hire to SSS, PhilHealth and Pag-IBIG', owner: 'HR', due: rel(5), done: false },
        { id: 'T6', title: 'Set daily rate and add to payroll', owner: 'Finance', due: rel(5), done: true },
        { id: 'T7', title: 'Create POS cashier login', owner: 'IT', action: 'grant-pos', due: rel(5), done: false },
        { id: 'T8', title: 'Issue uniform, ID badge and locker', owner: 'Manager', due: rel(5), done: false },
        { id: 'T9', title: 'Store orientation and food safety training', owner: 'Manager', due: rel(6), done: false },
        { id: 'T10', title: 'Add to shift roster', owner: 'Manager', action: 'activate', due: rel(6), done: false }
      ] },
      { id: 'WF-002', type: 'offboarding', employeeId: 'E008', keyDate: rel(14), reason: 'End of contract', status: 'In progress', tasks: [
        { id: 'T1', title: 'Record resignation letter or end-of-contract notice', owner: 'HR', due: rel(0), done: true },
        { id: 'T2', title: 'Turn over cash fund and last shift cash count', owner: 'Finance', due: rel(14), done: false },
        { id: 'T3', title: 'Return uniform, ID badge and locker key', owner: 'Employee', due: rel(14), done: false },
        { id: 'T4', title: 'Revoke POS and system access', owner: 'IT', action: 'revoke-apps', due: rel(14), done: false },
        { id: 'T5', title: 'Clearance signed by store manager', owner: 'Manager', due: rel(15), done: false },
        { id: 'T6', title: 'Compute final pay (unpaid days, pro-rated 13th month, unused SIL)', owner: 'HR', due: rel(21), done: false },
        { id: 'T7', title: 'Release final pay within 30 days (DOLE Labor Advisory 06-2020)', owner: 'Finance', due: rel(44), done: false },
        { id: 'T8', title: 'Issue Certificate of Employment', owner: 'HR', due: rel(17), done: false },
        { id: 'T9', title: 'Mark employee inactive', owner: 'HR', action: 'deactivate', due: rel(15), done: false }
      ] }
    ],

    /* ---------- Apps and access the HR record controls ---------- */
    // Turning a person on or off here is the single place access is managed. Other modules can read hr.apps.
    apps: [
      { id: 'pos', name: 'Sales POS (cashier login)', module: 'sales', owner: 'Sales module' },
      { id: 'food', name: 'Food counter and batches', module: 'manufacturing', owner: 'Manufacturing module' },
      { id: 'receiving', name: 'Deliveries and receiving', module: 'procurement', owner: 'Procurement module' },
      { id: 'cashCount', name: 'Shift cash count', module: 'finance', owner: 'Finance module' },
      { id: 'erp', name: 'ERP admin and reports', module: 'bi', owner: 'BI module' }
    ],

    // Audit trail shown on HR Home and each profile
    activity: [
      { id: 'ACT-1', at: rel(-1) + 'T09:12:00', employeeId: 'E002', text: 'requested 2 days service incentive leave', by: 'Jose Reyes' },
      { id: 'ACT-2', at: rel(0) + 'T07:40:00', employeeId: 'E008', text: 'offboarding started (end of contract)', by: 'HR Officer' },
      { id: 'ACT-3', at: rel(0) + 'T08:05:00', employeeId: 'E009', text: 'hired as Store Crew, onboarding started', by: 'HR Officer' }
    ],

    // Hiring: job openings shown on the public Apply page, and the people who applied
    jobOpenings: [
      { id: 'JOB-001', title: 'Store Crew', shift: 'Any shift (rotating)', type: 'Probationary', dailyRate: 582, slots: 2, open: true, postedAt: rel(-14),
        description: 'Serve customers at the counter and POS, prepare hot food, stock shelves and keep the store clean. Training is provided.' },
      { id: 'JOB-002', title: 'Store Crew, night shift', shift: 'Night (10 PM to 6 AM)', type: 'Probationary', dailyRate: 582, slots: 1, open: true, postedAt: rel(-7),
        description: 'Night crew also receive deliveries and do the overnight stock count. Night differential is paid on top of the daily rate.' },
      { id: 'JOB-003', title: 'Shift Supervisor', shift: 'Any shift (rotating)', type: 'Regular', dailyRate: 650, slots: 1, open: false, postedAt: rel(-60),
        description: 'Leads a shift: cash counts, crew breaks, deliveries and customer concerns. At least 1 year of retail experience.' }
    ],
    applicants: [
      { id: 'APP-001', jobId: 'JOB-001', firstName: 'Kristine', lastName: 'Lim', email: 'kristine.lim@mail.example', phone: '0917 200 0001', birthDate: '2003-03-08', address: 'Guadalupe, Cebu City',
        preferredShift: 'Morning', experience: 'Cashier at a bakery for 1 year', healthCert: 'Yes', appliedAt: rel(-6) + 'T19:20:00', status: 'Interview', interviewAt: rel(1) + 'T10:00', notes: 'Good with customers. Ask about weekend availability.', employeeId: '' },
      { id: 'APP-002', jobId: 'JOB-002', firstName: 'Joshua', lastName: 'Tan', email: 'joshua.tan@mail.example', phone: '0917 200 0002', birthDate: '2000-10-21', address: 'Sambag II, Cebu City',
        preferredShift: 'Night', experience: 'Warehouse helper, 2 years', healthCert: 'No', appliedAt: rel(-2) + 'T22:45:00', status: 'New', interviewAt: '', notes: '', employeeId: '' },
      { id: 'APP-003', jobId: 'JOB-001', firstName: 'Rhea', lastName: 'Bautista', email: 'rhea.b@mail.example', phone: '0917 200 0003', birthDate: '2004-06-30', address: 'Labangon, Cebu City',
        preferredShift: 'Afternoon', experience: 'Fresh graduate (senior high, ABM strand)', healthCert: 'No', appliedAt: rel(0) + 'T07:15:00', status: 'New', interviewAt: '', notes: '', employeeId: '' },
      { id: 'APP-004', jobId: 'JOB-001', firstName: 'Dennis', lastName: 'Uy', email: 'dennis.uy@mail.example', phone: '0917 200 0004', birthDate: '1998-01-12', address: 'Mandaue City',
        preferredShift: 'Morning', experience: 'Fast food crew, 6 months', healthCert: 'Yes', appliedAt: rel(-12) + 'T13:05:00', status: 'Not selected', interviewAt: rel(-9) + 'T14:00', notes: 'Can only work mornings on weekdays.', employeeId: '' }
    ]
  };
});
