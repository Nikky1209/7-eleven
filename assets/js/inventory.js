/*
 * Shared stock calculator. Used by Sales, Manufacturing, Procurement, Finance and BI.
 *
 * Nobody "owns" a stock number. Stock on hand is worked out from what each
 * module records, so every module stays the only writer of its own keys:
 *
 *   + procurement.openingStock     starting count
 *   + procurement.receipts         deliveries received (Procurement)
 *   ± procurement.adjustments      stock count corrections (Procurement)
 *   + manufacturing.batches        food made in store (adds the product,
 *   -                              uses up the raw materials)
 *   - manufacturing.wastage        thrown away (expired, damaged)
 *   - sales.transactions           paid sales (made-to-order items such as
 *                                  iced coffee use raw materials directly)
 *
 * A "sku" is a product id (P001 ...) or a raw material id (M001 ...).
 * No DOM code here. Test with:  node assets/js/inventory.test.js
 */
(function (root) {
  const r2 = (n) => Math.round(n * 100) / 100;

  /** Materials used to make `qty` of a product, from its recipe. */
  function materialsFor(recipe, qty) {
    if (!recipe) return [];
    const per = qty / (recipe.yield || 1);
    return (recipe.materials || []).map((m) => ({ sku: m.sku, qty: r2(m.qty * per) }));
  }

  /** Cost of one unit of a product or material. */
  function unitCost(sku, d) {
    const mat = (d.materials || []).find((m) => m.id === sku);
    if (mat) return Number(mat.cost) || 0;
    const recipe = (d.recipes || []).find((r) => r.productId === sku);
    if (recipe) {
      return r2((recipe.materials || []).reduce((t, m) => t + m.qty * unitCost(m.sku, d), 0) / (recipe.yield || 1));
    }
    const p = (d.products || []).find((x) => x.id === sku);
    return p ? Number(p.cost) || 0 : 0;
  }

  /** Every stock movement as { date, sku, qty (+ in / - out), type, ref }. */
  function movements(d) {
    const out = [];
    const push = (date, sku, qty, type, ref) => { if (qty) out.push({ date, sku, qty: r2(qty), type, ref }); };
    const recipeOf = (pid) => (d.recipes || []).find((r) => r.productId === pid);

    const op = d.opening || {};
    Object.keys(op.qty || {}).forEach((sku) => push(op.date, sku, op.qty[sku], 'Opening', 'Opening count'));

    (d.receipts || []).forEach((rc) => (rc.lines || []).forEach((l) => push(rc.date, l.sku, Number(l.qtyReceived) || 0, 'Received', rc.poId || rc.id)));
    (d.adjustments || []).forEach((a) => push(a.date, a.sku, Number(a.qty) || 0, 'Adjustment', a.reason || 'Count'));

    (d.batches || []).forEach((b) => {
      push(b.date, b.productId, Number(b.qty) || 0, 'Produced', b.id);
      const used = b.materials || materialsFor(recipeOf(b.productId), b.qty);
      used.forEach((m) => push(b.date, m.sku, -m.qty, 'Used in production', b.id));
    });

    (d.wastage || []).forEach((w) => push(w.date, w.sku, -(Number(w.qty) || 0), 'Wastage', w.reason || ''));

    (d.transactions || []).forEach((t) => {
      if (t.status !== 'Paid') return;
      (t.lines || []).forEach((l) => {
        const rec = recipeOf(l.productId);
        if (rec && rec.madeToOrder) materialsFor(rec, l.qty).forEach((m) => push(t.date, m.sku, -m.qty, 'Sold (made to order)', t.id));
        else push(t.date, l.productId, -l.qty, 'Sold', t.id);
      });
    });
    return out;
  }

  /** { sku: qty on hand }. Pass `upTo` (YYYY-MM-DD) to stop at that date. */
  function onHand(d, upTo) {
    const q = {};
    movements(d).forEach((m) => {
      if (upTo && m.date > upTo) return;
      q[m.sku] = r2((q[m.sku] || 0) + m.qty);
    });
    return q;
  }

  /** Everything that can be in stock: bought products, made products and raw materials. */
  function items(d) {
    const list = [];
    (d.products || []).forEach((p) => {
      const rec = (d.recipes || []).find((r) => r.productId === p.id);
      if (rec && rec.madeToOrder) return; // stocked as its raw materials
      list.push({ sku: p.id, name: p.name, unit: p.unit, kind: p.source === 'made' ? 'Made in store' : 'Product', cost: unitCost(p.id, d) });
    });
    (d.materials || []).forEach((m) => list.push({ sku: m.id, name: m.name, unit: m.unit, kind: 'Raw material', cost: Number(m.cost) || 0 }));
    return list;
  }

  /** Browser only: collect everything above from the ERP store. */
  function load() {
    const E = root.ERP;
    return {
      products: E.get('shared.products', []),
      materials: E.get('procurement.materials', []),
      recipes: E.get('manufacturing.recipes', []),
      opening: E.get('procurement.openingStock', {}),
      receipts: E.get('procurement.receipts', []),
      adjustments: E.get('procurement.adjustments', []),
      batches: E.get('manufacturing.batches', []),
      wastage: E.get('manufacturing.wastage', []),
      transactions: E.get('sales.transactions', [])
    };
  }

  const api = { materialsFor, unitCost, movements, onHand, items, load };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ERPInventory = api;
})(this);
