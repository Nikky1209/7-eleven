// Run: node modules/sales/pos.test.js
const assert = require('assert');
const { activePromo, priceCart, change, summarize } = require('./pos.js');

const products = [{ id: 'P1', price: 45 }, { id: 'P2', price: 20 }];
const promos = [
  { id: 'A', name: 'Sat 10%', productIds: ['P1'], pct: 10, days: [5], from: '00:00', to: '23:59', active: true },
  { id: 'B', name: 'Night 15%', productIds: ['P2'], pct: 15, days: [], from: '22:00', to: '02:00', active: true },
  { id: 'C', name: 'Paused', productIds: ['P2'], pct: 50, days: [], from: '00:00', to: '23:59', active: false }
];

// 2026-11-28 is a Saturday
assert.strictEqual(activePromo(promos, 'P1', '2026-11-28', '10:00').id, 'A');
assert.strictEqual(activePromo(promos, 'P1', '2026-11-27', '10:00'), null, 'not on Friday');
assert.strictEqual(activePromo(promos, 'P2', '2026-11-27', '23:30').id, 'B', 'window crosses midnight');
assert.strictEqual(activePromo(promos, 'P2', '2026-11-27', '01:59').id, 'B');
assert.strictEqual(activePromo(promos, 'P2', '2026-11-27', '12:00'), null, 'paused promo ignored');

let c = priceCart([{ productId: 'P1', qty: 2 }, { productId: 'P2', qty: 1 }], products, promos, '2026-11-28', '10:00', false);
assert.deepStrictEqual([c.subtotal, c.promoDiscount, c.total], [110, 9, 101]);

c = priceCart([{ productId: 'P2', qty: 5 }], products, [], '2026-11-28', '10:00', true, 20);
assert.deepStrictEqual([c.subtotal, c.seniorDiscount, c.total], [100, 20, 80], 'senior/PWD 20%');
assert.strictEqual(c.vat, 8.57);

assert.strictEqual(change(80, 100), 20);
assert.strictEqual(change(80, 50), null, 'not enough cash');

const s = summarize([
  { date: '2026-11-28', time: '08:10', shift: 'M', method: 'Cash', status: 'Paid', subtotal: 100, total: 90, promoDiscount: 10, lines: [{ productId: 'P1', qty: 2, price: 50 }] },
  { date: '2026-11-28', time: '08:20', shift: 'M', method: 'GCash', status: 'Failed', subtotal: 45, total: 45, lines: [{ productId: 'P1', qty: 1, price: 45 }] },
  { date: '2026-11-28', time: '15:00', shift: 'A', method: 'GCash', status: 'Paid', subtotal: 45, total: 45, lines: [{ productId: 'P1', qty: 1, price: 45 }] }
]);
assert.deepStrictEqual([s.count, s.net, s.discounts, s.failed], [2, 135, 10, 1]);
assert.deepStrictEqual(s.byMethod.GCash, { attempts: 2, failed: 1, amount: 45 });
assert.strictEqual(s.byProduct.P1.amount, 135, 'product totals add up to net sales');
assert.strictEqual(s.byHour[8], 90);

console.log('Sales tests passed.');
