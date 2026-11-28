// Run: node modules/finance/pnl.test.js
const assert = require('assert');
const { expenseShare, computePnl, expectedCash } = require('./pnl.js');

// A ₱30,000 monthly bill in November (30 days) = ₱1,000 a day
const rent = { date: '2026-11-05', amount: 30000, monthly: true };
assert.strictEqual(expenseShare(rent, '2026-11-01', '2026-11-07'), 7000);
assert.strictEqual(expenseShare(rent, '2026-10-25', '2026-11-02'), 2000, 'only the November days');
assert.strictEqual(expenseShare({ date: '2026-11-03', amount: 500 }, '2026-11-01', '2026-11-02'), 0, 'one-off outside range');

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

const sd = (date, time) => (Number(time.slice(0, 2)) < 6 ? '2026-11-01' : date);
const cash = [
  { date: '2026-11-01', time: '23:00', shift: 'N', method: 'Cash', status: 'Paid', total: 100 },
  { date: '2026-11-02', time: '01:00', shift: 'N', method: 'Cash', status: 'Paid', total: 50 },
  { date: '2026-11-02', time: '01:30', shift: 'N', method: 'GCash', status: 'Paid', total: 70 }
];
assert.strictEqual(expectedCash(cash, '2026-11-01', 'N', 3000, sd), 3150, 'night shift after midnight counts for the day before');

console.log('Finance tests passed.');
