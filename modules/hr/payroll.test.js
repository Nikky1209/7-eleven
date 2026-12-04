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
  specialHolidayPct: 0.30, regularHolidayPct: 1.0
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
assert.strictEqual(p.sss, 125, 'month of 3,492 is below the 5,000 minimum MSC: 250 a month, half per cutoff');

// --- 2026 government tables ---
const { sssMsc, contributions, withholdingSemiMonthly } = require('./payroll.js');
// SSS salary credit brackets
assert.deepStrictEqual([sssMsc(4000), sssMsc(5249.99), sssMsc(5250), sssMsc(5749.99), sssMsc(15132), sssMsc(34750), sssMsc(90000)],
  [5000, 5000, 5500, 5500, 15000, 35000, 35000]);
// Full-time crew at 582 x 26 days = 15,132 a month
let c = contributions(15132, 15132);
assert.deepStrictEqual([c.msc, c.sssEE, c.sssER, c.sssEC, c.phEE, c.phER, c.piEE, c.piER], [15000, 750, 1500, 30, 378.3, 378.3, 200, 200]);
// EC is 10 below a 15,000 salary credit; PhilHealth floor of 10,000; Pag-IBIG 1% at 1,500 or less
c = contributions(8000, 8000);
assert.deepStrictEqual([c.sssEC, c.phEE], [10, 250]);
assert.strictEqual(contributions(1500, 1500).piEE, 15);
// PhilHealth ceiling of 100,000
assert.strictEqual(contributions(150000, 150000).phEE, 2500);
// BIR semi-monthly table (TRAIN, 2023 onward)
assert.deepStrictEqual([withholdingSemiMonthly(10417), withholdingSemiMonthly(12000), withholdingSemiMonthly(20000), withholdingSemiMonthly(50000)],
  [0, 237.45, 1604.1, 8437.45]);

// A full half-month for crew at minimum wage: 13 days x 582 = 7,566
const days13 = Array.from({ length: 13 }, (_, i) => ({ date: '2026-12-' + String(i + 1).padStart(2, '0'), shift: 'M', timeIn: '06:00', timeOut: '14:00' }));
p = computePay(emp, days13, shifts, settings, []);
assert.deepStrictEqual([p.gross, p.sss, p.philhealth, p.pagibig, p.tax, p.mwe], [7566, 375, 189.15, 100, 0, true]);
assert.deepStrictEqual([p.sssER, p.sssEC, p.philhealthER, p.pagibigER, p.employerCost], [750, 15, 189.15, 100, 1054.15]);
assert.strictEqual(p.net, 6901.85);

// Above minimum wage: withholding tax applies on gross less contributions
p = computePay(Object.assign({}, emp, { dailyRate: 2000 }), days13.slice(0, 10), shifts, settings, []);
assert.deepStrictEqual([p.mwe, p.sss, p.philhealth, p.pagibig, p.taxable, p.tax], [false, 875, 500, 100, 18525, 1309.1]);
assert.strictEqual(p.net, 20000 - 875 - 500 - 100 - 1309.1);

console.log('All payroll tests passed.');

// Part-timer: a paid leave day is worth their usual shift hours (4 of 8 = half the daily rate)
{
  const P2 = require('./payroll.js');
  const s2 = { regularHours: 8, minimumDailyRate: 582, overtimePct: 0.25, nightDiffPct: 0.1, specialHolidayPct: 0.3, regularHolidayPct: 1 };
  const types = [{ code: 'E', start: '17:00', end: '21:00' }];
  const ptEmp = { id: 'P1', firstName: 'P', lastName: 'T', dailyRate: 582, workSchedule: 'Part-time', hoursPerDay: 4 };
  const line = P2.computePay(ptEmp, [{ date: '2026-12-02', shift: 'E', timeIn: '17:00', timeOut: '21:00' }], types, s2, [], 2);
  require('assert').strictEqual(line.basic, 291, '4 hours at 72.75');
  require('assert').strictEqual(line.leavePay, 582, '2 leave days x 4 hours');
  require('assert').strictEqual(line.otHours, 0, 'no overtime inside the 4-hour shift');
  require('assert').strictEqual(P2.leaveHours({ workSchedule: 'Full-time', hoursPerDay: 4 }, s2), 8);
  console.log('payroll part-time tests passed');
}
