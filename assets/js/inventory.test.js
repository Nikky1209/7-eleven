// Run: node assets/js/inventory.test.js
const assert = require('assert');
const { onHand, unitCost } = require('./inventory.js');

const d = {
  products: [{ id: 'P1', source: 'made', price: 45 }, { id: 'P2', source: 'bought', cost: 12, price: 20 }, { id: 'P3', source: 'made', price: 49 }],
  materials: [{ id: 'M1', cost: 18 }, { id: 'M2', cost: 6 }, { id: 'M3', cost: 9 }],
  recipes: [
    { productId: 'P1', yield: 1, materials: [{ sku: 'M1', qty: 1 }, { sku: 'M2', qty: 1 }] },
    { productId: 'P3', yield: 1, madeToOrder: true, materials: [{ sku: 'M3', qty: 1 }] }
  ],
  opening: { date: '2026-11-01', qty: { P2: 10, M1: 5, M2: 5, M3: 4 } },
  receipts: [{ date: '2026-11-02', lines: [{ sku: 'P2', qtyReceived: 24 }] }],
  adjustments: [{ date: '2026-11-03', sku: 'P2', qty: -1 }],
  batches: [{ date: '2026-11-02', productId: 'P1', qty: 3 }],
  wastage: [{ date: '2026-11-02', sku: 'P1', qty: 1 }],
  transactions: [
    { date: '2026-11-02', status: 'Paid', lines: [{ productId: 'P1', qty: 1 }, { productId: 'P2', qty: 2 }, { productId: 'P3', qty: 1 }] },
    { date: '2026-11-02', status: 'Failed', lines: [{ productId: 'P2', qty: 5 }] },
    { date: '2026-11-02', status: 'Voided', lines: [{ productId: 'P2', qty: 5 }] }
  ]
};

const q = onHand(d);
assert.strictEqual(q.P2, 10 + 24 - 1 - 2, 'failed and voided sales do not move stock');
assert.strictEqual(q.M1, 5 - 3, 'batch uses raw materials');
assert.strictEqual(q.P1, 3 - 1 - 1, 'made, wasted, sold');
assert.strictEqual(q.M3, 4 - 1, 'made-to-order sale uses materials directly');
assert.strictEqual(q.P3, undefined);
assert.strictEqual(onHand(d, '2026-11-01').P2, 10, 'stop at a date');

assert.strictEqual(unitCost('P1', d), 24, 'recipe cost');
assert.strictEqual(unitCost('P2', d), 12, 'bought cost');
assert.strictEqual(unitCost('M3', d), 9);

console.log('Inventory tests passed.');
