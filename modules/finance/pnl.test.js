// Run: node modules/finance/pnl.test.js
// Automatic check of the Finance math. Run it in cmd from the 7-eleven folder:
//   node modules/finance/pnl.test.js
// If every check passes it prints 'Finance tests passed.'; if one fails it shows which.
// assert.strictEqual(actual, expected) = 'these two must be exactly equal'.
const assert = require('assert');
const { expenseShare, computePnl, expectedCash } = require('./pnl.js');

// TEST 1 - Monthly bill spreading (expenseShare).
// A ₱30,000 monthly bill in November (30 days) = ₱1,000 a day
const rent = { date: '2026-11-05', amount: 30000, monthly: true };
assert.strictEqual(expenseShare(rent, '2026-11-01', '2026-11-07'), 7000);
assert.strictEqual(expenseShare(rent, '2026-10-25', '2026-11-02'), 2000, 'only the November days');
assert.strictEqual(expenseShare({ date: '2026-11-03', amount: 500 }, '2026-11-01', '2026-11-02'), 0, 'one-off outside range');

// TEST 2 - Full P&L with simple numbers: 1 GCash sale of ₱1,000 (10 items costing ₱60 each),
// 1 FAILED sale (must be ignored), 1 wasted item, the rent bill, ₱100 labor.
// Expected: COGS 600, gross 400, franchise 20% = 80, GCash fee 2% = 20, wastage 60,
// employer 10% of 100 = 10, rent for Nov 1-10 = 10,000.
const p = computePnl({
  from: '2026-11-01', to: '2026-11-10',
  products: [{ id: 'P2', cost: 60, price: 100 }], materials: [], recipes: [],
  transactions: [
    { date: '2026-11-02', status: 'Paid', method: 'GCash', total: 1000, lines: [{ productId: 'P2', qty: 10 }] },
    { date: '2026-11-02', status: 'Failed', method: 'GCash', total: 500, lines: [{ productId: 'P2', qty: 5 }] }
  ],
  wastage: [{ date: '2026-11-03', sku: 'P2', qty: 1 }],
  expenses: [rent],
  laborCost: 100,
  settings: { franchiseSharePct: 20, employerContribPct: 10, mdrPct: { GCash: 2 } }
});
assert.strictEqual(p.netSales, 1000);
assert.strictEqual(p.cogs, 600);
assert.strictEqual(p.gross, 400);
assert.strictEqual(p.franchise, 80);
assert.strictEqual(p.paymentFees, 20);
assert.strictEqual(p.wastage, 60);
assert.strictEqual(p.employer, 10);
assert.strictEqual(p.otherExpenses, 10000);
assert.strictEqual(p.net, 400 - 80 - (100 + 10 + 60 + 20 + 10000));

// TEST 3 - Night shift after midnight: a 1 AM cash sale on Nov 2 belongs to Nov 1's Night shift.
// Expected cash = ₱3,000 float + ₱100 + ₱50 cash (the ₱70 GCash sale is not counted) = ₱3,150.
const sd = (date, time) => (Number(time.slice(0, 2)) < 6 ? '2026-11-01' : date);
const cash = [
  { date: '2026-11-01', time: '23:00', shift: 'N', method: 'Cash', status: 'Paid', total: 100 },
  { date: '2026-11-02', time: '01:00', shift: 'N', method: 'Cash', status: 'Paid', total: 50 },
  { date: '2026-11-02', time: '01:30', shift: 'N', method: 'GCash', status: 'Paid', total: 70 }
];
assert.strictEqual(expectedCash(cash, '2026-11-01', 'N', 3000, sd), 3150, 'night shift after midnight counts for the day before');

console.log('Finance tests passed.');
