// Run: node modules/hr/hr-rules.test.js
const assert = require('assert');
const R = require('./hr-rules.js');

assert.strictEqual(R.addMonths('2026-08-31', 6), '2027-02-28', 'month end clamps');
assert.strictEqual(R.probationEnd({ dateHired: '2026-06-10' }), '2026-12-10');
assert.strictEqual(R.tenureMonths('2024-05-20', '2026-11-29'), 30);
assert.strictEqual(R.tenureText('2024-05-20', '2026-11-29'), '2 yrs 6 mos');
assert.strictEqual(R.tenureText('2026-12-04', '2026-11-29'), 'Starts in 5 days');

// Leave
const policies = [
  { code: 'SIL', name: 'Service incentive leave', days: 5, paid: true, minServiceMonths: 12 },
  { code: 'ML', name: 'Maternity', days: 105, paid: true, paidBy: 'SSS' },
  { code: 'UL', name: 'Unpaid', days: null, paid: false }
];
const reqs = [
  { employeeId: 'E1', type: 'SIL', start: '2026-03-02', end: '2026-03-03', status: 'Approved' },
  { employeeId: 'E1', type: 'SIL', start: '2026-12-01', end: '2026-12-01', status: 'Pending' },
  { employeeId: 'E1', type: 'UL', start: '2026-12-10', end: '2026-12-11', status: 'Approved' },
  { employeeId: 'E1', type: 'SIL', start: '2025-12-30', end: '2026-01-02', status: 'Approved' } // 2 days fall in 2026
];
const b = R.balances({ id: 'E1', dateHired: '2023-01-01' }, policies, reqs, '2026-11-29');
assert.deepStrictEqual([b[0].used, b[0].pending, b[0].remaining], [4, 1, 1]);
assert.strictEqual(b[2].remaining, Infinity);
assert.strictEqual(R.balances({ id: 'E1', dateHired: '2026-06-01' }, policies, reqs, '2026-11-29')[0].entitled, 0, 'SIL needs 1 year of service');
assert.ok(R.onLeave('E1', '2026-12-10', reqs));
assert.ok(!R.onLeave('E1', '2026-12-01', reqs), 'pending leave does not count');

// Paid leave days: unpaid and SSS-paid leave are not employer pay; worked days are not paid twice
assert.strictEqual(R.paidLeaveDays('E1', '2026-03-01', '2026-03-15', reqs, policies, ['2026-03-03']), 1);
assert.strictEqual(R.paidLeaveDays('E1', '2026-12-01', '2026-12-15', reqs, policies, []), 0);

// 13th month and tax
assert.strictEqual(R.thirteenthMonth(120000), 10000);
assert.strictEqual(R.annualTax(250000), 0);
assert.strictEqual(R.annualTax(300000), 7500);
assert.strictEqual(R.annualTax(500000), 42500);
assert.strictEqual(R.taxEstimate({ dailyRate: 582 }, { minimumDailyRate: 582 }).annualTax, 0, 'minimum wage earner is exempt');
// 1,000 a day x 26 = 26,000 a month: taxable half-month = (26,000 - 1,300 SSS - 650 PhilHealth - 200 Pag-IBIG) / 2 = 11,925
const te = R.taxEstimate({ dailyRate: 1000 }, { minimumDailyRate: 582 });
assert.deepStrictEqual([te.mwe, te.taxable, te.perPeriod], [false, 11925, 226.2]);

// Compliance
const st = { minimumDailyRate: 582 };
const ok = { status: 'Active', employmentType: 'Regular', dailyRate: 600, dateHired: '2024-01-01', sssNo: '1', philhealthNo: '1', pagibigNo: '1', tin: '1', healthCardExpiry: '2027-06-01', contractSigned: true };
assert.deepStrictEqual(R.complianceIssues(ok, st, '2026-11-29'), []);
const codes = (e) => R.complianceIssues(Object.assign({}, ok, e), st, '2026-11-29').map((i) => i.level + ':' + i.code);
assert.deepStrictEqual(codes({ tin: '' }), ['bad:gov-tin']);
assert.deepStrictEqual(codes({ healthCardExpiry: '2026-12-10' }), ['warn:health']);
assert.deepStrictEqual(codes({ dailyRate: 540 }), ['bad:wage']);
assert.deepStrictEqual(codes({ employmentType: 'Probationary', dateHired: '2026-06-10' }), ['warn:probation']);
assert.deepStrictEqual(codes({ employmentType: 'Probationary', dateHired: '2026-04-10' }), ['bad:probation']);
assert.deepStrictEqual(codes({ status: 'Inactive', tin: '' }), []);

// Workflows
let n = 0;
const wf = R.buildWorkflow({ type: 'onboarding', tasks: [{ title: 'A', owner: 'HR', offset: -3 }, { title: 'B', owner: 'IT' }] }, 'E9', '2026-12-04', (p) => p + ++n);
assert.strictEqual(wf.tasks[0].due, '2026-12-01');
wf.tasks[0].done = true;
assert.deepStrictEqual(R.progress(wf), { done: 1, total: 2, pct: 50 });

// Time clock
const st3 = [{ code: 'M', start: '06:00' }, { code: 'A', start: '14:00' }, { code: 'N', start: '22:00' }];
const sch = [{ employeeId: 'E1', date: '2026-12-01', shift: 'M' }, { employeeId: 'E2', date: '2026-11-30', shift: 'N' }];
let pu = R.decidePunch('E1', '2026-12-01', '06:07', sch, [], st3);
assert.deepStrictEqual([pu.action, pu.date, pu.shift, pu.lateMin, pu.scheduled], ['in', '2026-12-01', 'M', 7, true]);
pu = R.decidePunch('E1', '2026-12-01', '05:40', sch, [], st3);
assert.strictEqual(pu.lateMin, 0, 'early is not late');
pu = R.decidePunch('E1', '2026-12-01', '14:01', sch, [{ employeeId: 'E1', date: '2026-12-01', timeIn: '06:00', timeOut: '' }], st3);
assert.strictEqual(pu.action, 'out');
pu = R.decidePunch('E1', '2026-12-01', '14:30', sch, [{ employeeId: 'E1', date: '2026-12-01', timeIn: '06:00', timeOut: '14:01' }], st3);
assert.strictEqual(pu.action, 'done', 'cannot clock in twice for the same shift');
pu = R.decidePunch('E2', '2026-12-01', '00:20', sch, [], st3);
assert.deepStrictEqual([pu.date, pu.shift, pu.lateMin], ['2026-11-30', 'N', 140], 'after midnight belongs to last night\'s shift');
pu = R.decidePunch('E3', '2026-12-01', '15:00', sch, [], st3);
assert.deepStrictEqual([pu.scheduled, pu.shift, pu.date], [false, 'A', '2026-12-01']);
pu = R.decidePunch('E3', '2026-12-01', '04:30', sch, [{ employeeId: 'E3', date: '2026-11-30', shift: 'A', timeIn: '14:00', timeOut: '22:00' }], st3);
assert.strictEqual(pu.action, 'in', 'yesterday\'s finished afternoon shift does not block an early punch');

console.log('All HR rules tests passed.');

// Part-timers: a 4-hour rush shift that does not cross midnight is not picked up the next day
const st4 = st3.map((s) => Object.assign({ end: { M: '14:00', A: '22:00', N: '06:00' }[s.code] }, s)).concat([{ code: 'E', start: '17:00', end: '21:00' }]);
pu = R.decidePunch('E4', '2026-12-01', '17:05', [{ employeeId: 'E4', date: '2026-12-01', shift: 'E' }], [], st4);
assert.deepStrictEqual([pu.action, pu.shift, pu.lateMin, pu.scheduled], ['in', 'E', 5, true]);
pu = R.decidePunch('E4', '2026-12-02', '00:30', [{ employeeId: 'E4', date: '2026-12-01', shift: 'E' }], [], st4);
assert.strictEqual(pu.scheduled, false, 'yesterday\'s evening rush shift is over by midnight');
// Tax estimate for a part-timer uses their weekly hours, not 26 full days
const pt = { dailyRate: 800, workSchedule: 'Part-time', weeklyHours: 24 };
assert.ok(R.taxEstimate(pt, { minimumDailyRate: 582, regularHours: 8 }).annualGross < R.taxEstimate({ dailyRate: 800 }, { minimumDailyRate: 582, regularHours: 8 }).annualGross / 1.5);
console.log('hr-rules part-time tests passed');
