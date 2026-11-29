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

console.log('All HR rules tests passed.');
