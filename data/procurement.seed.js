/*
 * Procurement sample data (Capuras Group).
 *
 * materials      raw materials for in-store food (used by Manufacturing recipes)
 * suppliers      who delivers what, and how many days a delivery takes
 * stockRules     per item: reorder point, reorder quantity, usual supplier
 * openingStock   starting count, on the first sample day
 * purchaseOrders orders sent to suppliers
 * receipts       deliveries received against an order (with short / damaged notes)
 * adjustments    stock count corrections
 * disasterList   items to keep extra of during typhoon season
 *
 * Stock on hand is NOT stored. assets/js/inventory.js works it out from the
 * opening count, receipts, production, wastage and sales.
 *
 * This seed loads after Sales and Manufacturing so it can size the sample
 * deliveries from what was actually sold and used.
 */
ERP.registerSeed('procurement', function () {
  const materials = [
    { id: 'M001', name: 'Jumbo hotdog frank', unit: 'pc', cost: 18 },
    { id: 'M002', name: 'Hotdog bun', unit: 'pc', cost: 6 },
    { id: 'M003', name: 'Condiment sachet', unit: 'pc', cost: 1.5 },
    { id: 'M004', name: 'Frozen pork siopao', unit: 'pc', cost: 24 },
    { id: 'M005', name: 'Rice', unit: 'kg', cost: 52 },
    { id: 'M006', name: 'Chicken fillet', unit: 'pc', cost: 32 },
    { id: 'M007', name: 'Gravy pack', unit: 'pc', cost: 4 },
    { id: 'M008', name: 'Coffee concentrate shot', unit: 'shot', cost: 9 },
    { id: 'M009', name: 'Milk portion', unit: 'pc', cost: 4 },
    { id: 'M010', name: 'Cup and lid 16 oz', unit: 'set', cost: 5 },
    { id: 'M011', name: 'Frozen pork siomai', unit: 'pc', cost: 6 },
    { id: 'M012', name: 'Meal box', unit: 'pc', cost: 4 },
    { id: 'M013', name: 'Siomai tray', unit: 'pc', cost: 2 }
  ];

  // Sample suppliers. Only the distribution center is a real 7-Eleven PH channel;
  // the others are made-up names for the prototype.
  const suppliers = [
    { id: 'SUP1', name: 'PSC Distribution Center (Cebu)', type: 'Company DC', contact: 'DC order desk', phone: '(032) 000 0001', leadTimeDays: 1, deliveryDays: 'Daily' },
    { id: 'SUP2', name: 'Visayas Beverage Distributor (sample)', type: 'Direct supplier', contact: 'Route sales', phone: '0917 100 0002', leadTimeDays: 2, deliveryDays: 'Tue, Thu, Sat' },
    { id: 'SUP3', name: 'Jones Ave. Ice Supply (sample)', type: 'Local supplier', contact: 'Owner', phone: '0917 100 0003', leadTimeDays: 0, deliveryDays: 'Daily, same day' },
    { id: 'SUP4', name: 'Cebu Frozen Foods Trading (sample)', type: 'Direct supplier', contact: 'Sales agent', phone: '0917 100 0004', leadTimeDays: 2, deliveryDays: 'Mon, Wed, Fri' }
  ];
  const supplierOf = { P006: 'SUP2', P013: 'SUP2', P015: 'SUP3', M004: 'SUP4', M006: 'SUP4', M011: 'SUP4' }; // everything else: SUP1

  /* ---------- work out usage from the sample sales and production ---------- */
  const products = ERP.get('shared.products', []);
  const recipes = ERP.get('manufacturing.recipes', []);
  const batches = ERP.get('manufacturing.batches', []);
  const wastage = ERP.get('manufacturing.wastage', []);
  const tx = ERP.get('sales.transactions', []).filter((t) => t.status === 'Paid');
  const today = ERP.isoDate();
  const start = tx.length ? tx[0].date : today;
  const days = Math.max(1, Math.round((new Date(today) - new Date(start)) / 864e5) + 1);

  const skus = products.filter((p) => p.source === 'bought').map((p) => p.id).concat(materials.map((m) => m.id));
  const used = {};      // total used per sku
  const usedOn = {};    // usedOn[sku][date], to keep sample stock from going below zero
  skus.forEach((s) => { used[s] = 0; usedOn[s] = {}; });
  const use = (sku, date, q) => { if (used[sku] === undefined) return; used[sku] += q; usedOn[sku][date] = (usedOn[sku][date] || 0) + q; };
  const recipeOf = (pid) => recipes.find((r) => r.productId === pid);
  tx.forEach((t) => t.lines.forEach((l) => {
    const r = recipeOf(l.productId);
    if (r && r.madeToOrder) r.materials.forEach((m) => use(m.sku, t.date, m.qty * l.qty));
    else use(l.productId, t.date, l.qty);
  }));
  batches.forEach((b) => b.materials.forEach((m) => use(m.sku, b.date, m.qty)));
  wastage.forEach((w) => use(w.sku, w.date, w.qty));

  const costOf = (sku) => { const m = materials.find((x) => x.id === sku); if (m) return m.cost; const p = products.find((x) => x.id === sku); return p ? p.cost : 0; };
  const leadOf = (sku) => suppliers.find((s) => s.id === (supplierOf[sku] || 'SUP1')).leadTimeDays;
  const round = (sku, n) => (sku === 'M005' ? Math.round(n * 10) / 10 : Math.round(n));

  // Reorder point = enough for the delivery lead time + 1 day. Reorder qty = about 3 days.
  const stockRules = {};
  skus.forEach((sku) => {
    const daily = used[sku] / days;
    stockRules[sku] = {
      reorderPoint: Math.max(2, round(sku, Math.ceil(daily * (leadOf(sku) + 1) * 10) / 10)),
      reorderQty: Math.max(6, round(sku, Math.ceil(daily * 3))),
      supplierId: supplierOf[sku] || 'SUP1'
    };
  });

  // Sample deliveries 10, 7, 4 and 1 days ago. A few items are left LOW on purpose
  // so the reorder alerts have something to show.
  const low = ['P005', 'P007', 'M001', 'M010'];
  const deliveryDays = [-10, -7, -4, -1].map((n) => ERP.addDays(today, n)).filter((d) => d >= start);
  const purchaseOrders = [], receipts = [];
  const received = {};
  const receivedOn = {}; // receivedOn[sku][date]
  let poN = 0, rcN = 0;
  const pad = (n) => String(n).padStart(4, '0');
  const staff = ERP.get('hr.employees', []);
  const receiver = (staff.find((e) => e.position === 'Shift Supervisor') || staff[0] || {}).id || '';

  deliveryDays.forEach((date, di) => {
    suppliers.forEach((sup) => {
      const lines = skus.filter((s) => stockRules[s].supplierId === sup.id).map((sku) => {
        const qty = round(sku, (used[sku] * 0.85) / deliveryDays.length);
        return { sku, qty, unitCost: costOf(sku) };
      }).filter((l) => l.qty > 0);
      if (!lines.length) return;
      const po = { id: 'PO-' + pad(++poN), supplierId: sup.id, date: ERP.addDays(date, -Math.max(1, sup.leadTimeDays)), expectedDate: date, status: 'Received', lines, note: '' };
      const rlines = lines.map((l, i) => {
        // One short delivery to show the discrepancy report
        const short = di === 2 && sup.id === 'SUP1' && i === 0 ? Math.min(6, l.qty) : 0;
        return { sku: l.sku, qtyOrdered: l.qty, qtyReceived: round(l.sku, l.qty - short), unitCost: l.unitCost, note: short ? 'Short delivery, DC to credit' : '' };
      });
      rlines.forEach((l) => {
        received[l.sku] = (received[l.sku] || 0) + l.qtyReceived;
        receivedOn[l.sku] = receivedOn[l.sku] || {};
        receivedOn[l.sku][date] = (receivedOn[l.sku][date] || 0) + l.qtyReceived;
      });
      if (rlines.some((l) => l.qtyReceived < l.qtyOrdered)) po.status = 'Partially received';
      purchaseOrders.push(po);
      receipts.push({ id: 'RC-' + pad(++rcN), poId: po.id, supplierId: sup.id, date, time: '09:30', receivedBy: receiver, lines: rlines,
        total: Math.round(rlines.reduce((t, l) => t + l.qtyReceived * l.unitCost, 0) * 100) / 100 });
    });
  });

  const adjustments = [
    { id: 'ADJ-0001', date: ERP.addDays(today, -3), sku: 'P011', qty: -2, reason: 'Count: missing', note: 'Shelf count lower than system' }
  ];

  // Opening count chosen so that today's stock lands where we want it.
  const opening = { date: start, qty: {} };
  skus.forEach((sku) => {
    const rp = stockRules[sku].reorderPoint;
    const target = low.includes(sku) ? Math.floor(rp * 0.6) : Math.ceil(rp * 1.8);
    const adj = adjustments.filter((a) => a.sku === sku).reduce((t, a) => t + a.qty, 0);
    let q = Math.max(0, round(sku, target + used[sku] - (received[sku] || 0) - adj));
    // Walk the days; if stock would dip below zero before a delivery, start higher.
    let run = q, dip = 0;
    for (let d = start; d <= today; d = ERP.addDays(d, 1)) {
      run += ((receivedOn[sku] || {})[d] || 0) - (usedOn[sku][d] || 0) + adjustments.filter((a) => a.sku === sku && a.date === d).reduce((t, a) => t + a.qty, 0);
      dip = Math.min(dip, run);
    }
    opening.qty[sku] = round(sku, q - dip);
  });

  // An open order (sent today) and a draft, so the receiving screen has work to do.
  const openLines = ['M001', 'M010', 'P007', 'P005', 'M002'].map((sku) => ({ sku, qty: stockRules[sku].reorderQty, unitCost: costOf(sku) }));
  purchaseOrders.push({ id: 'PO-' + pad(++poN), supplierId: 'SUP1', date: today, expectedDate: ERP.addDays(today, 1), status: 'Sent', lines: openLines, note: 'Low stock reorder' });
  purchaseOrders.push({ id: 'PO-' + pad(++poN), supplierId: 'SUP2', date: today, expectedDate: ERP.addDays(today, 2), status: 'Draft', lines: [{ sku: 'P006', qty: 24, unitCost: costOf('P006') }, { sku: 'P013', qty: 24, unitCost: costOf('P013') }], note: 'Weekend stock-up' });

  const disasterList = [
    { sku: 'P005', target: 240, note: 'Drinking water' },
    { sku: 'P007', target: 96, note: 'No-cook food' },
    { sku: 'P012', target: 72, note: 'Canned food' },
    { sku: 'P008', target: 30, note: 'Bread' },
    { sku: 'P015', target: 40, note: 'Ice for cold storage during outages' },
    { sku: 'P014', target: 100, note: 'Hot drinks' }
  ];

  return { materials, suppliers, stockRules, openingStock: opening, purchaseOrders, receipts, adjustments, disasterList };
});
