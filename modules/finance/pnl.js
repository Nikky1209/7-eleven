/*
 * Finance rules (Montebon Group): profit & loss and cash count math.
 * No DOM code here. Test with:  node modules/finance/pnl.test.js
 *
 * Needs assets/js/inventory.js (for item costs). In Node it is loaded with require().
 */
/*
 * WHY A SEPARATE FILE: this file only does math (no buttons, no tables), so it can run in
 * two places: in the browser (finance page and BI dashboard) and in Node for the automatic
 * test (pnl.test.js). If the math is right here, it is right everywhere.
 */
/*
 * Q: HOW IS THE PROFIT AND LOSS COMPUTED? (the math, in order - see computePnl below)
 * A: STEP 1  Net sales      = total of PAID sales in the date range
 *    STEP 2  Cost of goods  = for each item sold: quantity x what it cost us
 *    STEP 3  Gross profit   = net sales - cost of goods
 *    STEP 4  Franchise share = 20% of gross profit (0 if gross profit is negative)
 *    STEP 5  Operating expenses = wages (HR) + employer share 12% + food wastage
 *                                 + GCash/Maya/card fees + bills (monthly bills spread per day)
 *    STEP 6  NET INCOME     = gross profit - franchise share - operating expenses
 *
 * Q: How do you know the math is correct?
 * A: pnl.test.js checks it with simple numbers whose answers we know
 *    (run in cmd:  node modules/finance/pnl.test.js  ->  "Finance tests passed.").
 */
/*
 * ============================================================================
 *  FORMULA MAP - press Ctrl+F and type "KEY 4" (for example) to jump to a formula.
 *  Ctrl+Shift+F and "KEY " lists every marker in the whole project.
 * ============================================================================
 *  PROFIT & LOSS (this file)
 *   KEY 1   Net sales            = total of PAID sales in the date range
 *   KEY 2   Cost of goods sold   = quantity sold x item cost
 *   KEY 3   Gross profit         = net sales - cost of goods sold
 *   KEY 4   Franchise share      = gross profit x 20%   (0 when gross is negative)
 *   KEY 5   Payment fees         = each sale x its GCash/Maya/card fee %
 *   KEY 6   Food wastage         = wasted quantity x item cost
 *   KEY 7   Labor + employer     = wages from HR + 12% employer share
 *   KEY 8   Monthly bills        = bill x days in range / days in month
 *   KEY 9   Operating expenses   = labor + employer + wastage + fees + bills
 *   KEY 10  NET INCOME           = gross profit - franchise share - operating expenses
 *   KEY 11  VAT (display only)   = net sales x 12 / 112
 *   KEY 12  % of sales           = amount / net sales x 100
 *  CASH COUNT
 *   KEY 13  Expected cash        = cash float + that shift's CASH sales   (this file)
 *   KEY 14  Counted cash         = pieces x bill value + loose coins      (finance.js)
 *   KEY 15  Over / short         = counted - expected, flag if > ₱50      (finance.js)
 *  OTHER (finance.js / data/finance.seed.js)
 *   KEY 16  Wages from HR        = HR attendance x HR pay rules
 *   KEY 17  Unpaid supplier bills + days unpaid (aging)
 *   KEY 18  Weekly labor % of sales = (wages + employer share) / net sales
 *   KEY 19  Default settings     = 20% franchise, 12% employer, fees, ₱3,000 float, ₱50 tolerance
 *  Item cost (used by KEY 2 and KEY 6): unitCost() in assets/js/inventory.js
 * ============================================================================
 */
(function (root) {
  // Inv = inventory helper (assets/js/inventory.js). We use Inv.unitCost() to get what one item
  // COSTS the store (from Procurement prices or Manufacturing recipes), not what we sell it for.
  const Inv = typeof module !== 'undefined' && module.exports ? require('../../assets/js/inventory.js') : root.ERPInventory;
  // Round to centavos (2 decimals).
  const r2 = (n) => Math.round(n * 100) / 100;

  // Number of days from..to, counting BOTH ends. Example: Dec 1 to Dec 7 = 7 days.
  function daysBetween(from, to) {
    const a = new Date(from + 'T00:00:00'), b = new Date(to + 'T00:00:00');
    return Math.round((b - a) / 864e5) + 1;
  }
  // Days in a month 'YYYY-MM'. Example: '2026-12' = 31, '2026-11' = 30, '2026-02' = 28.
  // (Day 0 of the NEXT month is the last day of this month.)
  function daysInMonth(ym) {
    const [y, m] = ym.split('-').map(Number);
    return new Date(y, m, 0).getDate();
  }

  /**
   * How much of each expense falls in [from, to].
   * One-off expenses count on their date. Monthly bills (monthly: true) are spread
   * evenly over the days of the month they belong to.
   */
  // ======== KEY 8: MONTHLY BILLS = bill x days in range / days in month ========
  function expenseShare(e, from, to) {
    // One-time expense: counts fully if its date is inside the range, otherwise 0.
    if (!e.monthly) return e.date >= from && e.date <= to ? Number(e.amount) : 0;
    // Monthly bill: find which days of the bill's month fall inside the range,
    // then charge (amount x those days / days in the month).
    // Example: ₱25,000 rent in December (31 days), range Dec 3-9 (7 days)
    //          -> 25,000 x 7 / 31 = ₱5,645.16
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
    // STEP 1 - SALES: only PAID transactions inside the date range (failed e-wallet payments don't count).
    const s = d.settings || {};
    const inRange = (x) => x.date >= d.from && x.date <= d.to;
    const paid = (d.transactions || []).filter((t) => t.status === 'Paid' && inRange(t));
    // ======== KEY 1: NET SALES = total of PAID sales in the date range ========
    const netSales = r2(paid.reduce((t, x) => t + x.total, 0));
    // ======== KEY 2: COST OF GOODS SOLD = quantity sold x item cost ========
    // STEP 2 - COST OF GOODS SOLD: for every item sold, quantity x what that item cost us.
    const cogs = r2(paid.reduce((t, x) => t + x.lines.reduce((a, l) => a + l.qty * Inv.unitCost(l.productId, d), 0), 0));
    // ======== KEY 3: GROSS PROFIT = net sales - cost of goods sold ========
    // STEP 3 - GROSS PROFIT = sales - cost of goods.
    const gross = r2(netSales - cogs);
    // STEP 4 - FRANCHISE SHARE: a % of gross profit goes to the franchisor (Philippine Seven Corp.).
    // Math.max(0, ...) means no share is taken when gross profit is negative.
    // ======== KEY 4: FRANCHISE SHARE = gross profit x 20% (0 if gross is negative) ========
    const franchise = r2(Math.max(0, gross) * (s.franchiseSharePct || 0) / 100);

    // STEP 5 - OPERATING EXPENSES
    // a) Payment fees (MDR): the % that GCash, Maya or the card company keeps from each sale.
    const mdr = s.mdrPct || {};
    // ======== KEY 5: PAYMENT FEES = each sale x its fee % (GCash 2%, Maya 2%, card 2.5%) ========
    const paymentFees = r2(paid.reduce((t, x) => t + x.total * (mdr[x.method] || 0) / 100, 0));
    // b) Food wastage from Manufacturing: wasted quantity x cost of that item.
    // ======== KEY 6: FOOD WASTAGE = wasted quantity x item cost ========
    const wastage = r2((d.wastage || []).filter(inRange).reduce((t, w) => t + w.qty * Inv.unitCost(w.sku, d), 0));
    // c) Labor: gross pay from HR (worked out by the finance page), plus
    // d) Employer contributions: the employer's share (e.g. 12%) for SSS, PhilHealth and Pag-IBIG.
    // ======== KEY 7: LABOR = wages from HR;  EMPLOYER SHARE = wages x 12% ========
    const labor = r2(d.laborCost || 0);
    const employer = r2(labor * (s.employerContribPct || 0) / 100);

    // e) Bills from the Expenses tab, added up per category. Monthly bills only count the
    //    days inside the range (see expenseShare above).
    const byCat = {};
    (d.expenses || []).forEach((e) => {
      const a = expenseShare(e, d.from, d.to);
      if (a) byCat[e.category] = r2((byCat[e.category] || 0) + a);
    });
    const otherExpenses = r2(Object.keys(byCat).reduce((t, k) => t + byCat[k], 0));
    // Total operating expenses = labor + employer share + wastage + payment fees + bills.
    // ======== KEY 9: OPERATING EXPENSES = labor + employer + wastage + fees + bills ========
    const opex = r2(labor + employer + wastage + paymentFees + otherExpenses);
    // ======== KEY 10: NET INCOME = gross profit - franchise share - operating expenses ========
    // STEP 6 - NET INCOME = gross profit - franchise share - operating expenses.
    const net = r2(gross - franchise - opex);
    // Show any amount as % of net sales, 1 decimal (e.g. 23.5). Returns 0 when there are no sales.
    // ======== KEY 12: % OF SALES = amount / net sales x 100 ========
    const pct = (n) => (netSales ? Math.round(n / netSales * 1000) / 10 : 0);
    return {
      // ======== KEY 11: VAT = net sales x 12 / 112 (display only, prices already include VAT) ========
      // vatIncluded: prices already include 12% VAT, so VAT inside sales = sales x 12 / 112 (shown only, not subtracted).
      from: d.from, to: d.to, days: daysBetween(d.from, d.to), transactions: paid.length,
      netSales, vatIncluded: r2(netSales * 12 / 112), cogs, gross, grossPct: pct(gross), franchise,
      labor, employer, laborPct: pct(labor + employer), wastage, paymentFees, expensesByCategory: byCat, otherExpenses, opex, net, netPct: pct(net)
    };
  }

  /** Expected cash in the drawer for one shift = float + cash sales of that shift. */
  // Example: float ₱3,000 + Night shift cash sales ₱6,000 = ₱9,000 should be in the drawer.
  // shiftDateFn moves sales between midnight and 6 AM to the previous day's Night shift.
  // ======== KEY 13: EXPECTED CASH = cash float + that shift's CASH sales ========
  function expectedCash(transactions, date, shift, cashFloat, shiftDateFn) {
    const cash = (transactions || []).filter((t) => t.status === 'Paid' && t.method === 'Cash' && t.shift === shift && shiftDateFn(t.date, t.time) === date);
    return r2((cashFloat || 0) + cash.reduce((a, t) => a + t.total, 0));
  }

  // Make the functions available: module.exports for Node (the test), window.FinancePnL for the browser.
  const api = { daysBetween, expenseShare, computePnl, expectedCash };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FinancePnL = api;
})(this);
