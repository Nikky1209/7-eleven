/*
 * Finance sample data (Montebon Group).
 *
 * expenses    store bills and spending. monthly: true means a bill that covers
 *             the whole month (rent, electricity); the P&L spreads it over the
 *             days of that month so a 7-day report gets 7 days' share.
 * cashCounts  drawer count at the end of each shift vs. what Sales says
 *             should be there
 * payments    supplier payments against Procurement receipts
 * settings    cash float, franchise share and tolerance
 *
 * Loads after Sales and Procurement (it reads their sample data).
 */
// registerSeed: this function runs only when the browser has no Finance data yet
// (first visit, or after 'Reset demo data'). What it returns becomes the starting
// finance.settings, finance.expenses, finance.cashCounts and finance.payments.
ERP.registerSeed('finance', function () {
  // Starting values for the Settings tab. The '(check)' ones are assumptions to confirm with the store.
  // ======== KEY 19: DEFAULT SETTINGS = 20% franchise, 12% employer, fees, ₱3,000 float, ₱50 tolerance ========
  // (Changes here only show after "Reset demo data". To change them live, use Finance -> Settings tab.)
  const settings = {
    cashFloat: 3000,            // starting change in the drawer each shift
    varianceTolerance: 50,      // over/short within ±₱50 is "OK"
    franchiseSharePct: 20,      // share of gross profit paid to the franchisor (check: depends on the franchise agreement)
    vatPct: 12,                 // prices include VAT
    employerContribPct: 12,     // employer SSS + PhilHealth + Pag-IBIG on top of gross pay (check)
    mdrPct: { Cash: 0, GCash: 2, Maya: 2, Card: 2.5 }, // fee the payment provider keeps per sale (check)
    categories: ['Electricity', 'Water', 'Rent', 'Internet & phone', 'Store supplies', 'Repairs & maintenance', 'Security', 'Other']
  };

  // Work out this month and last month as 'YYYY-MM' so the sample bills always match today's date.
  const today = ERP.isoDate();
  const [y, m] = today.split('-').map(Number);
  const p2 = (n) => String(n).padStart(2, '0');
  const thisMonth = y + '-' + p2(m);
  const prev = new Date(y, m - 2, 1);
  const lastMonth = prev.getFullYear() + '-' + p2(prev.getMonth() + 1);

  // Monthly bills for last month and this month. Amounts are sample figures.
  // [category, description, monthly amount in ₱]
  const bills = [
    ['Electricity', 'VECO electricity bill (24/7 store, chillers, aircon)', 32000],
    ['Rent', 'Unit rent, West Jones Residences ground floor', 25000],
    ['Water', 'MCWD water bill', 2800],
    ['Internet & phone', 'Fiber internet and store phone', 2500],
    ['Security', 'CCTV monitoring subscription', 1500]
  ];
  const expenses = [];
  let n = 0;
  const id = () => 'EX-' + String(++n).padStart(4, '0');
  // Every bill is dated the 5th and marked monthly: true, so the P&L spreads it over the month.
  [lastMonth, thisMonth].forEach((ym) => {
    bills.forEach(([category, description, amount], i) => {
      const jitter = category === 'Electricity' ? (ym === thisMonth ? 1.06 : 1) : 1; // this month's power bill a bit higher
      expenses.push({ id: id(), date: ym + '-05', category, description: description + ' (' + ym + ')', amount: Math.round(amount * jitter), monthly: true, paidTo: category === 'Rent' ? 'Building admin' : category, reference: 'BILL-' + ym.replace('-', '') + '-' + (i + 1) });
    });
  });
  // [days before today, category, description, ₱]. These are one-time (monthly: false).
  // One-off spending in the last two weeks
  [
    [-11, 'Store supplies', 'Plastic bags, receipt paper rolls', 1850],
    [-9, 'Repairs & maintenance', 'Chiller compressor check', 2500],
    [-8, 'Other', 'Generator fuel during power outage', 1200],
    [-6, 'Store supplies', 'Cleaning supplies', 960],
    [-3, 'Repairs & maintenance', 'Steamer heating element', 1450],
    [-1, 'Store supplies', 'Coffee machine cleaning tablets', 680]
  ].forEach(([d, category, description, amount]) => {
    const date = ERP.addDays(today, d);
    expenses.push({ id: id(), date, category, description, amount, monthly: false, paidTo: 'Various', reference: '' });
  });

  /* ---------- shift cash counts from the sample sales ---------- */
  // Add up the sample CASH sales per shift ('date|shift'), so each sample count can be
  // compared with what should be in the drawer.
  const tx = ERP.get('sales.transactions', []).filter((t) => t.status === 'Paid' && t.method === 'Cash');
  const cash = {};
  tx.forEach((t) => {
    const k = ERP.shiftDate(t.date, t.time) + '|' + t.shift;
    cash[k] = (cash[k] || 0) + t.total;
  });
  const schedule = ERP.get('hr.schedule', []);
  const employees = ERP.get('hr.employees', []);
  // Who counted: the supervisor/manager on HR's schedule for that shift (or the first crew on duty).
  const supervisor = (date, shift) => {
    const on = schedule.filter((s) => s.date === date && s.shift === shift).map((s) => employees.find((e) => e.id === s.employeeId)).filter(Boolean);
    return ((on.find((e) => e.position !== 'Store Crew') || on[0]) || {}).id || '';
  };
  const cashCounts = [];
  const nowShift = ERP.shiftOf(ERP.nowTime());
  const nowShiftDate = ERP.shiftDate(today, ERP.nowTime());
  // Make sample counts for the last 6 days, skipping shifts that haven't finished yet.
  // Most are within ±₱25 (OK). The Night shift 2 days ago is ₱320 short on purpose,
  // so the demo shows a red 'Check' row and the warning bar.
  for (let d = -5; d <= 0; d++) {
    const date = ERP.addDays(today, d);
    const rnd = ERP.rng('cash' + date);
    ['M', 'A', 'N'].forEach((shift) => {
      if (date > nowShiftDate || (date === nowShiftDate && ['M', 'A', 'N'].indexOf(shift) >= ['M', 'A', 'N'].indexOf(nowShift))) return; // shift not finished
      const expected = Math.round(((cash[date + '|' + shift] || 0) + settings.cashFloat) * 100) / 100;
      const big = d === -2 && shift === 'N';
      const variance = big ? -320 : [0, 0, 0, -20, 10, -5, 0, 25][Math.floor(rnd() * 8)];
      cashCounts.push({
        id: 'CC-' + date.replace(/-/g, '') + '-' + shift, date, shift,
        countedBy: supervisor(date, shift), counted: Math.round((expected + variance) * 100) / 100,
        note: big ? 'Short. Possible wrong change on a large bill; checking CCTV.' : ''
      });
    });
  }

  /* ---------- supplier payments ---------- */
  // Deliveries older than 4 days are marked paid 2 days after delivery; newer ones stay unpaid,
  // so the Supplier payables tab has a few open bills to show.
  const receipts = ERP.get('procurement.receipts', []);
  const payments = receipts.filter((r) => r.date <= ERP.addDays(today, -4)).map((r, i) => ({
    id: 'PAY-' + String(i + 1).padStart(4, '0'), receiptId: r.id, poId: r.poId, supplierId: r.supplierId,
    date: ERP.addDays(r.date, 2), amount: r.total, method: r.supplierId === 'SUP1' ? 'Auto-debit' : 'Bank transfer'
  }));

  return { settings, expenses, cashCounts, payments };
});
