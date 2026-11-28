/*
 * Manufacturing sample data (Pialan Group).
 * For a convenience store, "manufacturing" is in-store food prep:
 * hotdogs on the roller grill, siopao and siomai in the steamer, rice meals,
 * and iced coffee made to order.
 *
 * recipes     bill of materials per product. Material ids (M001 ...) are the
 *             raw materials listed by Procurement in data/procurement.seed.js.
 *             madeToOrder: true means it is made per customer (no batches);
 *             each sale uses the materials directly.
 * batches     what was cooked / put on display, when, and when it expires
 * wastage     what was thrown away and why
 *
 * Batches are generated from the sample sales (data/sales.seed.js loads first),
 * so production roughly matches what customers bought, plus a little extra
 * that ends up as wastage.
 */
ERP.registerSeed('manufacturing', function () {
  const recipes = [
    { productId: 'P001', station: 'Roller grill', yield: 1, shelfLifeHours: 4, materials: [{ sku: 'M001', qty: 1 }, { sku: 'M002', qty: 1 }, { sku: 'M003', qty: 2 }] },
    { productId: 'P002', station: 'Steamer', yield: 1, shelfLifeHours: 6, materials: [{ sku: 'M004', qty: 1 }] },
    { productId: 'P003', station: 'Rice warmer', yield: 1, shelfLifeHours: 4, materials: [{ sku: 'M005', qty: 0.15 }, { sku: 'M006', qty: 1 }, { sku: 'M007', qty: 1 }, { sku: 'M012', qty: 1 }] },
    { productId: 'P009', station: 'Steamer', yield: 1, shelfLifeHours: 6, materials: [{ sku: 'M011', qty: 4 }, { sku: 'M003', qty: 1 }, { sku: 'M013', qty: 1 }] },
    { productId: 'P004', station: 'Coffee bar', yield: 1, shelfLifeHours: 0, madeToOrder: true, materials: [{ sku: 'M008', qty: 1 }, { sku: 'M009', qty: 1 }, { sku: 'M010', qty: 1 }] }
  ];

  const settings = {
    // Cooking times. Each batch is meant to sell until the next one.
    slots: ['00:00', '06:00', '10:00', '14:00', '18:00', '22:00'],
    bufferPct: 10,            // plan = average sold + 10%
    planDays: 7,              // average over the last 7 days
    expiringSoonMinutes: 60
  };

  /* ---------- generator ---------- */
  const tx = ERP.get('sales.transactions', []).filter((t) => t.status === 'Paid');
  const schedule = ERP.get('hr.schedule', []);
  const now = new Date();
  const today = ERP.isoDate(now);
  const nowTime = ERP.nowTime(now);
  const slots = settings.slots;
  const slotOf = (time) => slots.filter((s) => s <= time).pop();
  const nextSlot = (s) => slots[slots.indexOf(s) + 1] || '24:00';
  const p2 = (n) => String(n).padStart(2, '0');

  function addHours(date, time, hours) {
    const [y, m, d] = date.split('-').map(Number);
    const [hh, mm] = time.split(':').map(Number);
    const t = new Date(y, m - 1, d, hh + hours, mm);
    return ERP.isoDate(t) + 'T' + p2(t.getHours()) + ':' + p2(t.getMinutes());
  }
  function cook(date, time) {
    const s = schedule.find((x) => x.date === ERP.shiftDate(date, time) && x.shift === ERP.shiftOf(time));
    return s ? s.employeeId : '';
  }

  // sold[date][slot][productId] = qty
  const sold = {};
  tx.forEach((t) => t.lines.forEach((l) => {
    const s = slotOf(t.time);
    sold[t.date] = sold[t.date] || {};
    sold[t.date][s] = sold[t.date][s] || {};
    sold[t.date][s][l.productId] = (sold[t.date][s][l.productId] || 0) + l.qty;
  }));

  const dates = Object.keys(sold).sort();
  const batches = [], wastage = [];
  dates.forEach((date) => {
    const rnd = ERP.rng('mfg' + date);
    slots.forEach((slot) => {
      if (date === today && slot > nowTime) return;
      const current = date === today && slotOf(nowTime) === slot;
      recipes.filter((r) => !r.madeToOrder).forEach((r) => {
        const s = (sold[date][slot] || {})[r.productId] || 0;
        const extra = current ? 3 + Math.floor(rnd() * 3) : (rnd() < 0.4 ? 1 : 0);
        const qty = s + extra;
        if (!qty) return;
        const id = 'B-' + date.replace(/-/g, '').slice(2) + '-' + r.productId + '-' + slot.slice(0, 2);
        batches.push({
          id, date, time: slot, productId: r.productId, qty,
          expiresAt: addHours(date, slot, r.shelfLifeHours),
          preparedBy: cook(date, slot),
          materials: r.materials.map((m) => ({ sku: m.sku, qty: Math.round(m.qty * qty * 100) / 100 }))
        });
        if (!current && extra) {
          wastage.push({ id: 'W-' + id.slice(2), date, time: nextSlot(slot) === '24:00' ? '23:59' : nextSlot(slot), sku: r.productId, qty: extra, reason: 'Expired', batchId: id, note: 'Left over at end of holding time' });
        }
      });
    });
  });

  const outageDay = ERP.addDays(today, -8);
  if (outageDay >= (dates[0] || today)) {
    wastage.push({ id: 'W-OUT-1', date: outageDay, time: '16:10', sku: 'M006', qty: 6, reason: 'Spoiled', note: 'Freezer off during power outage' });
    wastage.push({ id: 'W-OUT-2', date: outageDay, time: '16:15', sku: 'M004', qty: 8, reason: 'Spoiled', note: 'Freezer off during power outage' });
  }
  wastage.push({ id: 'W-DMG-1', date: ERP.addDays(today, -2), time: '07:30', sku: 'M002', qty: 4, reason: 'Damaged', note: 'Crushed buns in delivery tray' });

  return { recipes, settings, batches, wastage };
});
