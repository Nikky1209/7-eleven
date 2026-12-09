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
    workSchedule: 'Full-time', weeklyHours: 48, hoursPerDay: 8,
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
      apps: { pos: true, food: true, receiving: true, cashCount: false, erp: false } }),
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
      apps: { pos: false, food: false, receiving: false, cashCount: false, erp: false } }),
    // A former crew member who resigned in October (shows in turnover reports and the completed offboarding list)
    base({ id: 'E010', firstName: 'Ben', lastName: 'Carillo', position: 'Store Crew', employmentType: 'Contractual', dailyRate: 582, dateHired: '2025-08-04', phone: '0917 000 0010', status: 'Inactive', managerId: 'E003',
      email: 'ben.c@westjones.example', birthDate: '1998-08-17', address: 'Pardo, Cebu City', emergencyName: 'Lita Carillo', emergencyRelation: 'Mother', emergencyPhone: '0917 100 0010',
      sssNo: '06-1000010-0', philhealthNo: '12-000000010-0', pagibigNo: '1210-0000-0010', tin: '100-000-010-000', healthCardExpiry: '2026-08-31', lastDay: '2026-10-31', pin: '',
      apps: { pos: false, food: false, receiving: false, cashCount: false, erp: false } }),
    // A part-time crew member: a college student who covers the evening and weekend breakfast rush, 4 hours a shift, up to 24 hours a week
    base({ id: 'E011', firstName: 'Jessa', lastName: 'Cabahug', position: 'Store Crew', employmentType: 'Probationary', workSchedule: 'Part-time', weeklyHours: 24, hoursPerDay: 4,
      dailyRate: 582, dateHired: rel(-75), phone: '0917 000 0011', status: 'Active', managerId: 'E002',
      email: 'jessa.c@westjones.example', birthDate: '2005-03-18', address: 'Sambag II, Cebu City', emergencyName: 'Merly Cabahug', emergencyRelation: 'Mother', emergencyPhone: '0917 100 0011',
      sssNo: '06-1000011-1', philhealthNo: '12-000000011-1', pagibigNo: '1210-0000-0011', tin: '100-000-011-000', healthCardExpiry: '2027-08-31',
      apps: { pos: true, food: false, receiving: false, cashCount: false, erp: false } })
  ];

  const leaveRequests = [
    { id: 'LV-001', employeeId: 'E004', type: 'SIL', start: rel(-9), end: rel(-9), reason: 'Family errand', status: 'Approved', requestedAt: rel(-14), decidedBy: 'Maria Santos' },
    { id: 'LV-002', employeeId: 'E002', type: 'SIL', start: rel(3), end: rel(4), reason: 'Sister\'s wedding in Bohol', status: 'Pending', requestedAt: rel(-1) },
    { id: 'LV-003', employeeId: 'E006', type: 'SL', start: rel(1), end: rel(1), reason: 'Dental procedure', status: 'Pending', requestedAt: rel(0) },
    { id: 'LV-004', employeeId: 'E001', type: 'SIL', start: rel(20), end: rel(22), reason: 'Christmas trip home', status: 'Approved', requestedAt: rel(-6), decidedBy: 'Admin' },
    { id: 'LV-005', employeeId: 'E007', type: 'EL', start: rel(-4), end: rel(-4), reason: 'Flooding at home', status: 'Approved', requestedAt: rel(-4), decidedBy: 'Jose Reyes' },
    { id: 'LV-006', employeeId: 'E005', type: 'SL', start: rel(-18), end: rel(-17), reason: 'Fever, with medical certificate', status: 'Approved', requestedAt: rel(-18), decidedBy: 'Jose Reyes' },
    { id: 'LV-007', employeeId: 'E002', type: 'SL', start: rel(-12), end: rel(-12), reason: 'Migraine', status: 'Approved', requestedAt: rel(-12), decidedBy: 'Maria Santos' },
    { id: 'LV-008', employeeId: 'E003', type: 'SIL', start: rel(15), end: rel(17), reason: 'Christmas with family in Leyte', status: 'Declined', requestedAt: rel(-5), decidedBy: 'Maria Santos' },
    { id: 'LV-009', employeeId: 'E006', type: 'EL', start: rel(-7), end: rel(-7), reason: 'Brother in hospital', status: 'Cancelled', requestedAt: rel(-8), decidedBy: 'Paolo Ramos' },
    { id: 'LV-010', employeeId: 'E004', type: 'SIL', start: rel(19), end: rel(19), reason: 'New Year errands in Toledo', status: 'Approved', requestedAt: rel(-3), decidedBy: 'Jose Reyes' },
    { id: 'LV-011', employeeId: 'E007', type: 'UL', start: rel(8), end: rel(8), reason: 'TESDA assessment', status: 'Pending', requestedAt: rel(0) }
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
    E008: ['A', 'N', 'N', 'M', 'A', 'OFF', 'N'],
    E010: ['N', 'OFF', 'N', 'N', 'N', 'N', 'A'], // former crew, only used for older payroll history
    // Part-timer: E = evening rush 5-9 PM on school days, B = breakfast rush 6-10 AM on weekends (20 hours a week)
    E011: ['E', 'OFF', 'E', 'OFF', 'E', 'B', 'B']
  };

  const dow = (new Date().getDay() + 6) % 7;           // Monday = 0
  const weekStart = ERP.addDays(today, -dow - 7);      // Monday of last week

  // The roster starts early enough to cover the whole previous semi-monthly pay
  // period (1st-15th or 16th-end), so its payroll run has a full period of hours.
  const day = Number(today.slice(8));
  const prevPeriodStart = day <= 15 ? ERP.addDays(today.slice(0, 8) + '01', -1).slice(0, 8) + '16' : today.slice(0, 8) + '01';
  const mondayOf = (iso) => { const [y, m, d] = iso.split('-').map(Number); return ERP.addDays(iso, -((new Date(y, m - 1, d).getDay() + 6) % 7)); };
  const rosterStart = prevPeriodStart < weekStart ? mondayOf(prevPeriodStart) : weekStart;
  const hired = {}, left = {};
  employees.forEach((e) => { hired[e.id] = e.dateHired || ''; left[e.id] = e.lastDay || '9999'; });
  const works = (empId, date) => date >= hired[empId] && date <= left[empId];

  const schedule = [];
  // From rosterStart through next week. rosterStart is a Monday, so d % 7 is the weekday.
  for (let d = 0, date = rosterStart; date < ERP.addDays(weekStart, 21); d++, date = ERP.addDays(rosterStart, d)) {
    Object.keys(pattern).forEach((empId) => {
      const shift = pattern[empId][d % 7];
      if (shift !== 'OFF' && works(empId, date) && !onLeave(empId, date)) schedule.push({ id: 'S-' + date + '-' + empId, date, employeeId: empId, shift });
    });
  }
  // Next week Jessa was also put on Tuesday and Thursday evenings: 28 hours, over her 24-hour limit,
  // so the schedule page and the bell show the part-time hours warning.
  [8, 10].forEach((n) => { const date = ERP.addDays(weekStart, 14 + n - 7); schedule.push({ id: 'S-' + date + '-E011', date, employeeId: 'E011', shift: 'E' }); });

  // Sample time records for scheduled shifts, with some late arrivals, overtime and absences.
  const starts = { M: '06:00', A: '14:00', N: '22:00', B: '06:00', L: '10:00', E: '17:00' };
  const ends = { M: '14:00', A: '22:00', N: '06:00', B: '10:00', L: '14:00', E: '21:00' };
  const lateMins = [0, 0, 0, 5, 0, 12, 0, 0, 25, 0, 0, 3];
  const p2 = (n) => String(n).padStart(2, '0');
  const at = (hm, plus) => { const [h, m] = hm.split(':').map(Number); const t = new Date(2000, 0, 1, h, m + plus); return p2(t.getHours()) + ':' + p2(t.getMinutes()); };
  function timeRecords(shifts) {
    const out = [];
    shifts.forEach((s, i) => {
      if (i % 23 === 7) return; // an absence now and then
      out.push({ id: 'A-' + s.date + '-' + s.employeeId, date: s.date, employeeId: s.employeeId, shift: s.shift,
        timeIn: at(starts[s.shift], lateMins[i % lateMins.length]), timeOut: at(ends[s.shift], i % 9 === 4 ? 60 : 0), via: i % 5 === 2 ? 'crew' : 'kiosk' });
    });
    return out;
  }
  const attendance = timeRecords(schedule.filter((s) => s.date < today));

  // Today: whoever's shift has started is clocked in (open record), except Mark (E004),
  // so the demo can show him clocking in at the store time clock or on My HR.
  const nowT = ERP.nowTime();
  schedule.filter((s) => s.date === today && starts[s.shift] <= nowT && s.employeeId !== 'E004').forEach((s, i) => {
    const done = s.shift !== 'N' && ends[s.shift] <= nowT;
    attendance.push({ id: 'A-' + s.date + '-' + s.employeeId, date: s.date, employeeId: s.employeeId, shift: s.shift,
      timeIn: at(starts[s.shift], i % 2 ? 7 : -4), timeOut: done ? ends[s.shift] : '', via: 'kiosk' });
  });

  /* Older history (before the roster above) is not stored as time records. It is used once,
   * by modules/hr/hr-sample-runs.js, to build saved payroll runs for earlier pay periods,
   * and below to give each employee the basic pay they earned this year before the records start. */
  window.HR_SAMPLE_HISTORY = function (from, to) {
    const out = [], mon = mondayOf(from);
    for (let d = 0, date = mon; date <= to; d++, date = ERP.addDays(mon, d)) {
      if (date < from) continue;
      Object.keys(pattern).forEach((empId) => {
        const shift = pattern[empId][d % 7];
        if (shift !== 'OFF' && works(empId, date)) out.push({ date, employeeId: empId, shift });
      });
    }
    return timeRecords(out);
  };

  // Basic pay earned this year before the first time record (as if carried over from the old
  // payroll spreadsheet), so 13th month pay and final pay cover the whole year.
  const yr = today.slice(0, 4);
  employees.forEach((e) => {
    const from = e.dateHired > yr + '-01-01' ? e.dateHired : yr + '-01-01';
    const to = ERP.addDays(rosterStart, -1);
    if (!e.dateHired || from > to || e.status === 'Pre-hire') return;
    const days = Math.round((new Date(to) - new Date(from)) / 864e5) + 1;
    const until = e.lastDay && e.lastDay < to ? e.lastDay : to;
    // About 6 working days a week (a part-timer: their weekly hours from the pattern, in 8-hour day equivalents).
    // Crew at today's ₱582 earned the old ₱540 minimum before Wage Order ROVII-27 (14 Oct 2026).
    const len = (c) => (((Number(ends[c].slice(0, 2)) - Number(starts[c].slice(0, 2))) + 24) % 24);
    const perWeek = e.workSchedule === 'Part-time' && pattern[e.id] ? pattern[e.id].filter((c) => c !== 'OFF').reduce((t, c) => t + len(c), 0) / 8 : 6;
    const workdays = (a, b) => (a > b ? 0 : Math.round(((new Date(b) - new Date(a)) / 864e5 + 1) * perWeek / 7));
    const cut = yr + '-10-14';
    const oldRate = e.dailyRate === 582 ? 540 : e.dailyRate;
    const before = workdays(from, until < cut ? until : ERP.addDays(cut, -1)), after = workdays(from > cut ? from : cut, until);
    e.ytdOpening = { year: Number(yr), upTo: to, days: Math.min(before + after, days), basic: Math.round((before * oldRate + after * e.dailyRate) * 100) / 100 };
  });

  // Finished checklists for past hires and a past leaver, built from the same templates as new ones
  const TEMPLATES = {
    onboarding: [['Signed employment contract on file', 'HR', -5, 'contract'], ['Collect SSS, PhilHealth, Pag-IBIG and TIN numbers', 'Employee', -3], ['Submit health certificate (Cebu City health office)', 'Employee', -2],
      ['Submit NBI or police clearance', 'Employee', -2], ['Report new hire to SSS, PhilHealth and Pag-IBIG', 'HR', 0], ['Set daily rate and add to payroll', 'Finance', 0], ['Create POS cashier login', 'IT', 0, 'grant-pos'],
      ['Issue uniform, ID badge and locker', 'Manager', 0], ['Store orientation and food safety training', 'Manager', 1], ['Add to shift roster', 'Manager', 1, 'activate']],
    offboarding: [['Record resignation letter or end-of-contract notice', 'HR', -14], ['Turn over cash fund and last shift cash count', 'Finance', 0], ['Return uniform, ID badge and locker key', 'Employee', 0],
      ['Revoke POS and system access', 'IT', 0, 'revoke-apps'], ['Clearance signed by store manager', 'Manager', 1], ['Compute final pay (unpaid days, pro-rated 13th month, unused SIL)', 'HR', 7],
      ['Release final pay within 30 days (DOLE Labor Advisory 06-2020)', 'Finance', 30], ['Issue Certificate of Employment', 'HR', 3], ['Mark employee inactive', 'HR', 1, 'deactivate']]
  };
  const done = (id, type, empId, keyDate) => ({ id, type, employeeId: empId, keyDate, status: 'Completed',
    tasks: TEMPLATES[type].map(([title, owner, off, action], i) => {
      const due = ERP.addDays(keyDate, off);
      return { id: 'T' + (i + 1), title, owner, action: action || '', due, done: true, doneAt: off > 2 ? ERP.addDays(due, -1) : due, doneBy: owner === 'Employee' ? 'HR Officer' : owner === 'Manager' ? 'Maria Santos' : 'HR Officer' };
    }) });

  return {
    employees,
    shiftTypes: [
      { code: 'M', name: 'Morning', start: '06:00', end: '14:00' },
      { code: 'A', name: 'Afternoon', start: '14:00', end: '22:00' },
      { code: 'N', name: 'Night', start: '22:00', end: '06:00' },
      // 4-hour part-time shifts for the busy hours. They add crew on top of the minimum and do not count toward it.
      { code: 'B', name: 'Breakfast rush', start: '06:00', end: '10:00', partTime: true },
      { code: 'L', name: 'Lunch rush', start: '10:00', end: '14:00', partTime: true },
      { code: 'E', name: 'Evening rush', start: '17:00', end: '21:00', partTime: true }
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
    // Philippine holidays in Nov 2026 to Jan 2027 (check against the official proclamation)
    holidays: [
      { date: '2026-11-01', name: "All Saints' Day", type: 'special' },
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
      done('WF-000', 'onboarding', 'E006', '2026-09-15'),
      done('WF-003', 'onboarding', 'E007', '2026-10-01'),
      Object.assign(done('WF-004', 'offboarding', 'E010', '2026-10-31'), { reason: 'Resignation', notes: 'Moving to Manila for college. Gave 30 days notice on Oct 1.' }),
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
      { id: 'ACT-01', at: rel(-25) + 'T10:15:00', employeeId: 'E010', text: 'offboarding completed (resignation), set to Inactive', by: 'HR Officer' },
      { id: 'ACT-02', at: rel(-23) + 'T16:30:00', employeeId: '', text: 'saved payroll run for the first half of the month', by: 'Maria Santos' },
      { id: 'ACT-03', at: rel(-18) + 'T08:20:00', employeeId: 'E005', text: 'sick leave approved (2 days)', by: 'Jose Reyes' },
      { id: 'ACT-04', at: rel(-16) + 'T20:10:00', employeeId: '', text: 'new application from Carlo Mendoza (Store Crew)', by: 'Apply page' },
      { id: 'ACT-05', at: rel(-12) + 'T07:05:00', employeeId: 'E002', text: 'sick leave approved (1 day)', by: 'Maria Santos' },
      { id: 'ACT-06', at: rel(-8) + 'T15:00:00', employeeId: 'E006', text: 'cancelled own emergency leave on My HR', by: 'Paolo Ramos' },
      { id: 'ACT-07', at: rel(-5) + 'T11:40:00', employeeId: 'E003', text: 'service incentive leave declined: Christmas week is short-staffed', by: 'Maria Santos' },
      { id: 'ACT-08', at: rel(-4) + 'T06:30:00', employeeId: 'E007', text: 'emergency leave approved (flooding at home)', by: 'Jose Reyes' },
      { id: 'ACT-09', at: rel(-3) + 'T13:10:00', employeeId: 'E004', text: 'service incentive leave approved for ' + rel(19), by: 'Jose Reyes' },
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
        description: 'Leads a shift: cash counts, crew breaks, deliveries and customer concerns. At least 1 year of retail experience.' },
      { id: 'JOB-004', title: 'Part-time Store Crew (students welcome)', shift: 'Evening rush 5 to 9 PM, or weekend breakfast rush 6 to 10 AM', type: 'Probationary', partTime: true, weeklyHours: 24,
        dailyRate: 582, slots: 1, open: true, postedAt: rel(-3),
        description: '4-hour shifts during the busiest hours, up to 24 hours a week, so you can work around your classes. Paid by the hour (₱72.75 an hour at the minimum wage).' }
    ],
    applicants: [
      { id: 'APP-001', jobId: 'JOB-001', firstName: 'Carlo', lastName: 'Mendoza', email: 'carlo.m@westjones.example', phone: '0917 000 0009', birthDate: '2004-05-05', address: 'Sambag I, Cebu City',
        preferredShift: 'Any', experience: 'Service crew at a milk tea shop, 8 months', healthCert: 'No', appliedAt: rel(-16) + 'T20:10:00', status: 'Hired', interviewAt: rel(-11) + 'T10:00', employeeId: 'E009',
        notes: 'Friendly, fast learner. Lives nearby, can cover early mornings.', history: [
          { at: rel(-15) + 'T09:30', text: 'interview set for ' + rel(-11) + ', 10:00 AM', by: 'HR Officer' },
          { at: rel(-11) + 'T11:05', text: 'offer made: ₱582.00 a day', by: 'Maria Santos' },
          { at: rel(0) + 'T08:05', text: 'hired as E009, onboarding started', by: 'HR Officer' }] },
      { id: 'APP-002', jobId: 'JOB-001', firstName: 'Dennis', lastName: 'Uy', email: 'dennis.uy@mail.example', phone: '0917 200 0004', birthDate: '1998-01-12', address: 'Mandaue City',
        preferredShift: 'Morning', experience: 'Fast food crew, 6 months', healthCert: 'Yes', appliedAt: rel(-14) + 'T13:05:00', status: 'Not selected', interviewAt: rel(-10) + 'T14:00', employeeId: '',
        notes: 'Can only work weekday mornings; we need rotating shifts.', history: [
          { at: rel(-13) + 'T10:00', text: 'interview set for ' + rel(-10) + ', 2:00 PM', by: 'HR Officer' },
          { at: rel(-10) + 'T15:20', text: 'marked not selected', by: 'HR Officer' }] },
      { id: 'APP-003', jobId: 'JOB-002', firstName: 'Angelo', lastName: 'Perez', email: 'angelo.perez@mail.example', phone: '0917 200 0005', birthDate: '1999-09-02', address: 'Sambag II, Cebu City',
        preferredShift: 'Night', experience: 'Security guard (night duty), 2 years; convenience store crew, 1 year', healthCert: 'Yes', appliedAt: rel(-9) + 'T23:40:00', status: 'Offer', interviewAt: rel(-5) + 'T15:00', employeeId: '',
        notes: 'Strong fit for nights: used to receiving deliveries. Waiting for his answer on the offer.', history: [
          { at: rel(-8) + 'T09:15', text: 'interview set for ' + rel(-5) + ', 3:00 PM', by: 'HR Officer' },
          { at: rel(-4) + 'T10:30', text: 'offer made: ₱582.00 a day', by: 'Maria Santos' }] },
      { id: 'APP-004', jobId: 'JOB-001', firstName: 'Kristine', lastName: 'Lim', email: 'kristine.lim@mail.example', phone: '0917 200 0001', birthDate: '2003-03-08', address: 'Guadalupe, Cebu City',
        preferredShift: 'Morning', experience: 'Cashier at a bakery for 1 year', healthCert: 'Yes', appliedAt: rel(-6) + 'T19:20:00', status: 'Interview', interviewAt: rel(0) + 'T14:00', employeeId: '',
        notes: 'Good with customers. Ask about weekend availability.', history: [{ at: rel(-4) + 'T11:00', text: 'interview set for today, 2:00 PM', by: 'HR Officer' }] },
      { id: 'APP-005', jobId: 'JOB-001', firstName: 'Mae', lastName: 'Torres', email: 'mae.torres@mail.example', phone: '0917 200 0006', birthDate: '2002-12-19', address: 'Basak Pardo, Cebu City',
        preferredShift: 'Afternoon', experience: 'Sales clerk at a department store, 1 year', healthCert: 'Yes', appliedAt: rel(-4) + 'T12:50:00', status: 'Interview', interviewAt: rel(2) + 'T10:30', employeeId: '',
        notes: '', history: [{ at: rel(-3) + 'T09:40', text: 'interview set for ' + rel(2) + ', 10:30 AM', by: 'HR Officer' }] },
      { id: 'APP-006', jobId: 'JOB-002', firstName: 'Joshua', lastName: 'Tan', email: 'joshua.tan@mail.example', phone: '0917 200 0002', birthDate: '2000-10-21', address: 'Sambag II, Cebu City',
        preferredShift: 'Night', experience: 'Warehouse helper, 2 years', healthCert: 'No', appliedAt: rel(-2) + 'T22:45:00', status: 'New', interviewAt: '', notes: '', employeeId: '', history: [] },
      { id: 'APP-007', jobId: 'JOB-001', firstName: 'Rhea', lastName: 'Bautista', email: 'rhea.b@mail.example', phone: '0917 200 0003', birthDate: '2004-06-30', address: 'Labangon, Cebu City',
        preferredShift: 'Afternoon', experience: 'Fresh graduate (senior high, ABM strand)', healthCert: 'No', appliedAt: rel(0) + 'T07:15:00', status: 'New', interviewAt: '', notes: '', employeeId: '', history: [] }
    ]
  };
});
