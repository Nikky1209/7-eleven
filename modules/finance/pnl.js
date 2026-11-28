/*
 * Finance rules (Montebon Group): profit & loss and cash count math.
 * No DOM code here. Test with:  node modules/finance/pnl.test.js
 *
 * Needs assets/js/inventory.js (for item costs). In Node it is loaded with require().
 */
(function (root) {
  const Inv = typeof module !== 'undefined' && module.exports ? require('../../assets/js/inventory.js') : root.ERPInventory;
  const r2 = (n) => Math.round(n * 100) / 100;

  function daysBetween(from, to) {
    const a = new Date(from + 'T00:00:00'), b = new Date(to + 'T00:00:00');
    return Math.round((b - a) / 864e5) + 1;
  }
  function daysInMonth(ym) {
    const [y, m] = ym.split('-').map(Number);
    return new Date(y, m, 0).getDate();
  }

  /**
   * How much of each expense falls in [from, to].
   * One-off expenses count on their date. Monthly bills (monthly: true) are spread
   * evenly over the days of the month they belong to.
   */
  function expenseShare(e, from, to) {
    if (!e.monthly) return e.date >= from && e.date <= to ? Number(e.amount) : 0;
    const ym = e.date.slice(0, 7), dim = daysInMonth(ym);
    const mStart = ym + '-01', mEnd = ym + '-' + String(dim).padStart(2, '0');
    const s = from > mStart ? from : mStart, t = to < mEnd ? to : mEnd;
    if (s > t) return 0;
    return r2(Number(e.amount) * daysBetween(s, t) / dim);
  }

  /**
   * Profit and loss for a period.
   * d = { from, to, transactions, products, recipes, materials, wastage, expenses, laborCost, settings }
   *   laborCost: gross pay from HR for the period (the page works it out with HRPayroll)
   *   settings:  { franchiseSharePct, employerContribPct, mdrPct: { GCash: 2, ... } }
   */
  function computePnl(d) {
    const s = d.settings || {};
    const inRange = (x) => x.date >= d.from && x.date <= d.to;
    const paid = (d.transactions || []).filter((t) => t.status === 'Paid' && inRange(t));
    const netSales = r2(paid.reduce((t, x) => t + x.total, 0));
    const cogs = r2(paid.reduce((t, x) => t + x.lines.reduce((a, l) => a + l.qty * Inv.unitCost(l.productId, d), 0), 0));
    const gross = r2(netSales - cogs);
    const franchise = r2(Math.max(0, gross) * (s.franchiseSharePct || 0) / 100);

    const mdr = s.mdrPct || {};
    const paymentFees = r2(paid.reduce((t, x) => t + x.total * (mdr[x.method] || 0) / 100, 0));
    const wastage = r2((d.wastage || []).filter(inRange).reduce((t, w) => t + w.qty * Inv.unitCost(w.sku, d), 0));
    const labor = r2(d.laborCost || 0);
    const employer = r2(labor * (s.employerContribPct || 0) / 100);

    const byCat = {};
    (d.expenses || []).forEach((e) => {
      const a = expenseShare(e, d.from, d.to);
      if (a) byCat[e.category] = r2((byCat[e.category] || 0) + a);
    });
    const otherExpenses = r2(Object.keys(byCat).reduce((t, k) => t + byCat[k], 0));
    const opex = r2(labor + employer + wastage + paymentFees + otherExpenses);
    const net = r2(gross - franchise - opex);
    const pct = (n) => (netSales ? Math.round(n / netSales * 1000) / 10 : 0);
    return {
      from: d.from, to: d.to, days: daysBetween(d.from, d.to), transactions: paid.length,
      netSales, vatIncluded: r2(netSales * 12 / 112), cogs, gross, grossPct: pct(gross), franchise,
      labor, employer, laborPct: pct(labor + employer), wastage, paymentFees, expensesByCategory: byCat, otherExpenses, opex, net, netPct: pct(net)
    };
  }

  /** Expected cash in the drawer for one shift = float + cash sales of that shift. */
  function expectedCash(transactions, date, shift, cashFloat, shiftDateFn) {
    const cash = (transactions || []).filter((t) => t.status === 'Paid' && t.method === 'Cash' && t.shift === shift && shiftDateFn(t.date, t.time) === date);
    return r2((cashFloat || 0) + cash.reduce((a, t) => a + t.total, 0));
  }

  const api = { daysBetween, expenseShare, computePnl, expectedCash };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FinancePnL = api;
})(this);
