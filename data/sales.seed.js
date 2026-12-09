/*
 * Sales sample data (Malingin Group).
 *
 * Transactions are generated for every day from Monday of last week up to
 * the current time, so the demo always has fresh data. The numbers are
 * repeatable (the same day always gives the same sales).
 *
 * Built-in "story" for the demo, also logged by BI in data/bi.seed.js:
 *   - 4 days ago: heavy rain, about 40% fewer customers
 *   - 8 days ago: power outage 1 PM to 4 PM, no sales, e-wallet/card failures after
 *
 * Transaction shape (sales.transactions):
 *   { id, date, time, shift, cashierId,
 *     lines: [{ productId, qty, price, discount? }],  price = unit price, discount = promo ₱ off the line
 *     subtotal, promoDiscount?, seniorPwd?, seniorDiscount?, total,      (? = left out when zero)
 *     method: 'Cash' | 'GCash' | 'Maya' | 'Card', status: 'Paid' | 'Failed',
 *     tendered, change, failReason }
 */
ERP.registerSeed('sales', function () {
  const promos = [
    { id: 'PR01', name: 'Siopao Saturday 10% off', productIds: ['P002'], pct: 10, days: [5], from: '00:00', to: '23:59', active: true },
    { id: 'PR02', name: 'Noodle Night 15% off (10 PM - 2 AM)', productIds: ['P007'], pct: 15, days: [], from: '22:00', to: '02:00', active: true },
    { id: 'PR03', name: 'Weekday morning iced coffee 10% off', productIds: ['P004'], pct: 10, days: [0, 1, 2, 3, 4], from: '06:00', to: '09:00', active: true }
  ];
  // days: 0 = Monday ... 6 = Sunday (empty = every day). from/to may cross midnight.

  const settings = {
    seniorPwdPct: 20,         // RA 9994 / RA 10754 discount (check: real rule also removes VAT)
    vatPct: 12,               // prices already include VAT
    eWallets: ['GCash', 'Maya'],
    methods: ['Cash', 'GCash', 'Maya', 'Card']
  };

  /* ---------- generator ---------- */
  const products = ERP.get('shared.products', []);
  const price = {};
  products.forEach((p) => { price[p.id] = p.price; });
  const schedule = ERP.get('hr.schedule', []);
  const employees = ERP.get('hr.employees', []);

  // Customers per hour (0 = midnight). A condo store: breakfast, lunch and evening peaks.
  const perHour = [9, 6, 4, 3, 3, 6, 14, 24, 26, 17, 14, 18, 24, 20, 13, 12, 14, 18, 24, 26, 22, 18, 14, 11];

  // How likely each product is in a basket, by time of day.
  const parts = {
    morning: { P004: 9, P002: 7, P008: 4, P014: 4, P005: 5, P001: 4, P009: 2, P013: 2, P006: 1, P011: 1, P007: 1, P010: 1, P003: 2, P012: 1, P015: 1 },
    lunch: { P003: 10, P009: 6, P006: 5, P005: 6, P001: 4, P004: 4, P002: 3, P010: 2, P011: 2, P007: 2, P013: 2, P015: 2, P008: 1, P012: 1, P014: 1 },
    afternoon: { P004: 7, P010: 5, P011: 5, P005: 6, P013: 4, P001: 4, P002: 3, P009: 3, P006: 3, P015: 3, P007: 2, P003: 2, P008: 1, P012: 1, P014: 1 },
    evening: { P003: 8, P001: 6, P007: 5, P006: 5, P010: 4, P015: 3, P005: 5, P009: 4, P002: 3, P004: 3, P012: 3, P011: 3, P013: 2, P008: 2, P014: 1 },
    night: { P007: 9, P001: 6, P013: 5, P010: 4, P002: 4, P005: 5, P006: 3, P011: 3, P009: 2, P004: 2, P003: 2, P012: 2, P015: 1, P008: 1, P014: 1 }
  };
  const partOf = (h) => (h >= 5 && h < 11 ? 'morning' : h < 14 && h >= 11 ? 'lunch' : h >= 14 && h < 17 ? 'afternoon' : h >= 17 && h < 22 ? 'evening' : 'night');

  function pick(weights, rnd) {
    const keys = Object.keys(weights);
    let t = keys.reduce((s, k) => s + weights[k], 0) * rnd();
    for (const k of keys) { t -= weights[k]; if (t <= 0) return k; }
    return keys[keys.length - 1];
  }

  // Same promo rules as modules/sales/pos.js (kept simple on purpose).
  function promoPct(pid, date, time) {
    const [y, m, d] = date.split('-').map(Number);
    const dow = (new Date(y, m - 1, d).getDay() + 6) % 7;
    const p = promos.find((x) => x.active && x.productIds.includes(pid) && (!x.days.length || x.days.includes(dow)) &&
      (x.from <= x.to ? time >= x.from && time <= x.to : time >= x.from || time <= x.to));
    return p ? p.pct : 0;
  }

  function cashierFor(date, time) {
    const sd = ERP.shiftDate(date, time), sh = ERP.shiftOf(time);
    const on = schedule.filter((s) => s.date === sd && s.shift === sh)
      .map((s) => employees.find((e) => e.id === s.employeeId)).filter(Boolean);
    const crew = on.filter((e) => e.position === 'Store Crew');
    return (crew[0] || on[0] || employees[3] || {}).id || '';
  }

  const now = new Date();
  const today = ERP.isoDate(now);
  const nowTime = ERP.nowTime(now);
  const dow = (now.getDay() + 6) % 7;
  const start = ERP.addDays(today, -dow - 7); // same start as the HR sample roster
  const rainDay = ERP.addDays(today, -4);
  const outageDay = ERP.addDays(today, -8);
  const r2 = (n) => Math.round(n * 100) / 100;

  const transactions = [];
  for (let date = start; date <= today; date = ERP.addDays(date, 1)) {
    const rnd = ERP.rng('sales' + date);
    const [y, m, d] = date.split('-').map(Number);
    const weekend = [0, 6].includes(new Date(y, m - 1, d).getDay());
    let n = 0;
    for (let h = 0; h < 24; h++) {
      const outage = date === outageDay && h >= 13 && h < 16;
      const recovering = date === outageDay && h === 16;
      if (outage) continue;
      let count = perHour[h] * 0.85 * (weekend ? 1.1 : 1) * (date === rainDay ? 0.6 : 1) * (0.85 + rnd() * 0.3);
      count = Math.round(count);
      const mins = Array.from({ length: count }, () => Math.floor(rnd() * 60)).sort((a, b) => a - b);
      for (const mi of mins) {
        const time = String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0');
        if (date === today && time > nowTime) break;

        const size = rnd() < 0.55 ? 1 : rnd() < 0.75 ? 2 : 3;
        const lines = [];
        for (let k = 0; k < size; k++) {
          const pid = pick(parts[partOf(h)], rnd);
          const ex = lines.find((l) => l.productId === pid);
          if (ex) { ex.qty++; continue; }
          lines.push({ productId: pid, qty: rnd() < 0.85 ? 1 : 2, price: price[pid] || 0, discount: 0 });
        }
        lines.forEach((l) => { const pct = promoPct(l.productId, date, time); if (pct) l.discount = r2(l.qty * l.price * pct / 100); else delete l.discount; });
        const subtotal = r2(lines.reduce((t, l) => t + l.qty * l.price, 0));
        const promoDiscount = r2(lines.reduce((t, l) => t + (l.discount || 0), 0));
        const seniorPwd = rnd() < 0.04;
        let seniorDiscount = 0, vatExemptAmount = 0, total, vatAmount;
        if (seniorPwd) {
          // RA 9994 / RA 10754: remove VAT first, then 20% off the VAT-exempt amount
          vatExemptAmount = r2((subtotal - promoDiscount) / (1 + settings.vatPct / 100));
          seniorDiscount = r2(vatExemptAmount * settings.seniorPwdPct / 100);
          total = r2(vatExemptAmount - seniorDiscount);
          vatAmount = 0;
        } else {
          total = r2(subtotal - promoDiscount);
          vatAmount = r2(total * settings.vatPct / (100 + settings.vatPct));
        }

        const pr = rnd();
        const method = pr < 0.6 ? 'Cash' : pr < 0.86 ? 'GCash' : pr < 0.93 ? 'Maya' : 'Card';
        const failRate = method === 'Cash' ? 0 : recovering ? 0.45 : method === 'Card' ? 0.03 : 0.05;
        n++;
        // Zero / false fields are left out to keep the sample data small; code reads them as `x || 0`.
        const base = { date, time, shift: ERP.shiftOf(time), cashierId: cashierFor(date, time), lines, subtotal, total, vatAmount };
        if (promoDiscount) base.promoDiscount = promoDiscount;
        if (seniorPwd) { base.seniorPwd = true; base.seniorDiscount = seniorDiscount; base.vatExemptAmount = vatExemptAmount; }
        const id = 'TX-' + date.replace(/-/g, '').slice(2) + '-' + String(n).padStart(4, '0');

        if (rnd() < failRate) {
          const reasons = method === 'Card' ? ['Card declined', 'Terminal offline'] : ['No confirmation received', 'Network timeout', 'Insufficient balance'];
          transactions.push(Object.assign({ id, method, status: 'Failed', failReason: recovering ? 'Network timeout' : reasons[Math.floor(rnd() * reasons.length)] }, base));
          n++;
          // Most customers then pay in cash
          if (rnd() < 0.8) {
            const tendered = Math.ceil(total / 50) * 50;
            transactions.push(Object.assign({ id: 'TX-' + date.replace(/-/g, '').slice(2) + '-' + String(n).padStart(4, '0'), method: 'Cash', status: 'Paid', tendered, change: r2(tendered - total) }, base, { lines: lines.map((l) => Object.assign({}, l)) }));
          }
          continue;
        }
        const t = Object.assign({ id, method, status: 'Paid' }, base);
        if (method === 'Cash') {
          const roundTo = total > 500 ? 500 : total > 100 ? 100 : 50;
          t.tendered = rnd() < 0.3 ? total : Math.ceil(total / roundTo) * roundTo;
          t.change = r2(t.tendered - total);
        }
        transactions.push(t);
      }
    }
  }

  return { transactions, promos, settings };
});
