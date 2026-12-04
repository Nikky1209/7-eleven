// Run: node assets/js/staffing.test.js
// Tests the short-shift check in store.js (ERP.shortShifts / ERP.leaveImpact).
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const ctx = { window: {}, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, document: { dispatchEvent() {} }, CustomEvent: function () {}, console };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname + '/store.js', 'utf8'), ctx);
const ERP = ctx.window.ERP;

const d = {
  minStaff: { M: 2, A: 2 },
  shiftTypes: [{ code: 'M', start: '06:00' }, { code: 'A', start: '14:00' }],
  schedule: [
    { date: '2026-12-05', employeeId: 'E1', shift: 'M' },
    { date: '2026-12-05', employeeId: 'E2', shift: 'M' },
    { date: '2026-12-05', employeeId: 'E3', shift: 'A' },
    { date: '2026-12-05', employeeId: 'E4', shift: 'A' },
    { date: '2026-12-06', employeeId: 'E1', shift: 'M' }
  ],
  leave: []
};

// Dec 5 is fully staffed; Dec 6 morning has 1 of 2; Dec 6 afternoon has 0 of 2. Dec 7 has no roster yet, so not flagged.
const short = ERP.shortShifts(d, '2026-12-05', '2026-12-07');
assert.strictEqual(short.map((x) => x.date + x.shift + x.have).join(','), '2026-12-06M1,2026-12-06A0');

// E2 asks for Dec 5: the morning would drop to 1 of 2
const req = { employeeId: 'E2', start: '2026-12-05', end: '2026-12-06', status: 'Pending' };
const hit = ERP.leaveImpact(d, req);
assert.strictEqual(hit.length, 1, 'only days E2 is rostered count');
assert.strictEqual(ERP.shortText(hit[0], d.shiftTypes, true), 'Dec 5, 6:00 AM shift will have only 1 of 2 crew');

// Someone already on approved leave does not count as crew
d.leave.push({ employeeId: 'E4', start: '2026-12-05', end: '2026-12-05', status: 'Approved' });
assert.strictEqual(ERP.crewOnShift(d, '2026-12-05', 'A').length, 1);
assert.strictEqual(ERP.shortText(ERP.shortShifts(d, '2026-12-05', '2026-12-05')[0], d.shiftTypes, false), 'Dec 5, 2:00 PM shift has only 1 of 2 crew');

// A request that keeps the shift at the minimum gives no warning
d.schedule.push({ date: '2026-12-05', employeeId: 'E5', shift: 'M' });
assert.strictEqual(ERP.leaveImpact(d, req).length, 0);

console.log('staffing tests passed');

// Part-time shifts and weekly hour limits
{
  const same = (a, b, msg) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), msg);
  const types = [{ code: 'M', start: '06:00', end: '14:00' }, { code: 'N', start: '22:00', end: '06:00' }, { code: 'E', start: '17:00', end: '21:00', partTime: true }];
  assert.strictEqual(ERP.shiftMinutes('E', types), 240);
  assert.strictEqual(ERP.shiftMinutes('N', types), 480);
  same(ERP.shiftHourList('E', types), [17, 18, 19, 20]);
  same(ERP.shiftHourList('N', types).slice(0, 3), [22, 23, 0]);
  const sch = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'].map((date) => ({ date, employeeId: 'P', shift: 'E' }))
    .concat([{ date: '2026-11-30', employeeId: 'F', shift: 'N' }]);
  assert.strictEqual(ERP.weekHours(sch, types, 'P', '2026-11-30'), 28);
  const over = ERP.overHours(sch, types, [{ id: 'P', workSchedule: 'Part-time', weeklyHours: 24, status: 'Active' }, { id: 'F', status: 'Active' }], '2026-12-01', '2026-12-01');
  same(over, [{ employeeId: 'P', week: '2026-11-30', hours: 28, limit: 24 }]);
  same(ERP.onDuty(sch, types, '2026-12-01', '18:00').map((s) => s.employeeId), ['P']);
  same(ERP.onDuty(sch, types, '2026-12-01', '02:00').map((s) => s.employeeId), ['F'], 'last night\'s shift is still on after midnight');
  console.log('part-time staffing tests passed');
}
