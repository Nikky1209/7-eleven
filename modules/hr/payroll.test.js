// Run: node modules/hr/payroll.test.js
const assert = require('assert');
const { computeAttendance, computePay } = require('./payroll.js');

const shifts = [
  { code: 'M', start: '06:00', end: '14:00' },
  { code: 'A', start: '14:00', end: '22:00' },
  { code: 'N', start: '22:00', end: '06:00' }
];
const settings = {
  minimumDailyRate: 582, regularHours: 8, nightDiffPct: 0.10, overtimePct: 0.25,
  specialHolidayPct: 0.30, regularHolidayPct: 1.0,
  sssEmployeePct: 0.05, philhealthEmployeePct: 0.025, pagibigEmployeePct: 0.02, pagibigMaxPerPeriod: 100
};
const emp = { id: 'E1', firstName: 'Test', lastName: 'Crew', position: 'Store Crew', dailyRate: 582 };

let a = computeAttendance({ shift: 'M', timeIn: '06:00', timeOut: '14:00' }, shifts, settings);
assert.deepStrictEqual([a.lateMin, a.regMin, a.otMin, a.nightMin], [0, 480, 0, 0]);

a = computeAttendance({ shift: 'N', timeIn: '22:10', timeOut: '06:00' }, shifts, settings);
assert.deepStrictEqual([a.lateMin, a.workedMin, a.nightMin], [10, 470, 470], 'night shift crosses midnight');

a = computeAttendance({ shift: 'N', timeIn: '00:15', timeOut: '06:00' }, shifts, settings);
assert.strictEqual(a.lateMin, 135, 'clock-in after midnight is late, not early');

a = computeAttendance({ shift: 'A', timeIn: '14:00', timeOut: '23:00' }, shifts, settings);
assert.deepStrictEqual([a.otMin, a.nightMin], [60, 60]);

// One normal day at 582 = 582 basic
let p = computePay(emp, [{ date: '2026-12-01', shift: 'M', timeIn: '06:00', timeOut: '14:00' }], shifts, settings, []);
assert.strictEqual(p.basic, 582);
assert.strictEqual(p.gross, 582);

// One full night shift: night diff = 72.75 * 0.10 * 8 = 58.20
p = computePay(emp, [{ date: '2026-12-01', shift: 'N', timeIn: '22:00', timeOut: '06:00' }], shifts, settings, []);
assert.strictEqual(p.nightPay, 58.2);

// Worked regular holiday = 200%
p = computePay(emp, [{ date: '2026-12-25', shift: 'M', timeIn: '06:00', timeOut: '14:00' }], shifts, settings,
  [{ date: '2026-12-25', type: 'regular' }]);
assert.strictEqual(p.gross, 1164);

// Pag-IBIG cap
p = computePay(Object.assign({}, emp, { dailyRate: 2000 }),
  Array.from({ length: 10 }, (_, i) => ({ date: '2026-12-0' + i, shift: 'M', timeIn: '06:00', timeOut: '14:00' })),
  shifts, settings, []);
assert.strictEqual(p.pagibig, 100);

assert.strictEqual(computePay(Object.assign({}, emp, { dailyRate: 540 }), [], shifts, settings, []).belowMinimum, true);

// Paid leave: 2 days at the daily rate, added to gross and to the contribution base
p = computePay(emp, [{ date: '2026-12-01', shift: 'M', timeIn: '06:00', timeOut: '14:00' }], shifts, settings, [], 2);
assert.strictEqual(p.leavePay, 1164);
assert.strictEqual(p.gross, 1746);
assert.strictEqual(p.sss, 87.3);

console.log('All payroll tests passed.');
