/*
 * HR sample data (Samson Group).
 * Schedule and attendance are generated around TODAY so the demo always has fresh data.
 *
 * Rates marked (check) must be confirmed against current DOLE / SSS / PhilHealth / Pag-IBIG tables.
 */
ERP.registerSeed('hr', function () {
  const employees = [
    { id: 'E001', firstName: 'Maria', lastName: 'Santos', position: 'Store Manager', employmentType: 'Regular', dailyRate: 750, dateHired: '2023-02-01', phone: '0917 000 0001', status: 'Active' },
    { id: 'E002', firstName: 'Jose', lastName: 'Reyes', position: 'Shift Supervisor', employmentType: 'Regular', dailyRate: 650, dateHired: '2023-06-15', phone: '0917 000 0002', status: 'Active' },
    { id: 'E003', firstName: 'Ana', lastName: 'Cruz', position: 'Shift Supervisor', employmentType: 'Regular', dailyRate: 650, dateHired: '2024-01-10', phone: '0917 000 0003', status: 'Active' },
    { id: 'E004', firstName: 'Mark', lastName: 'Villanueva', position: 'Store Crew', employmentType: 'Regular', dailyRate: 582, dateHired: '2024-05-20', phone: '0917 000 0004', status: 'Active' },
    { id: 'E005', firstName: 'Liza', lastName: 'Gonzales', position: 'Store Crew', employmentType: 'Probationary', dailyRate: 582, dateHired: '2026-08-01', phone: '0917 000 0005', status: 'Active' },
    { id: 'E006', firstName: 'Paolo', lastName: 'Ramos', position: 'Store Crew', employmentType: 'Probationary', dailyRate: 582, dateHired: '2026-09-15', phone: '0917 000 0006', status: 'Active' },
    { id: 'E007', firstName: 'Grace', lastName: 'Aquino', position: 'Store Crew', employmentType: 'Contractual', dailyRate: 582, dateHired: '2026-10-01', phone: '0917 000 0007', status: 'Active' },
    { id: 'E008', firstName: 'Ramil', lastName: 'Flores', position: 'Store Crew', employmentType: 'Contractual', dailyRate: 540, dateHired: '2026-06-01', phone: '0917 000 0008', status: 'Active' }
  ];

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

  const today = ERP.isoDate();
  const dow = (new Date().getDay() + 6) % 7;           // Monday = 0
  const weekStart = ERP.addDays(today, -dow - 7);      // Monday of last week

  const schedule = [];
  for (let d = 0; d < 14; d++) {
    const date = ERP.addDays(weekStart, d);
    Object.keys(pattern).forEach((empId) => {
      const shift = pattern[empId][d % 7];
      if (shift !== 'OFF') schedule.push({ id: 'S-' + date + '-' + empId, date, employeeId: empId, shift });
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
      sssEmployeePct: 0.05,       // (check: simplified, real SSS uses a table)
      philhealthEmployeePct: 0.025, // (check)
      pagibigEmployeePct: 0.02,   // (check)
      pagibigMaxPerPeriod: 100,   // (check: assumes semi-monthly payroll)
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
    payrollRuns: []
  };
});
