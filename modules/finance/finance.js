/* Finance module page logic (Montebon Group). P&L and cash math live in pnl.js.
 * Writes only keys that start with "finance.". Reads sales, HR attendance and
 * payroll runs, Procurement receipts and Manufacturing wastage. */
/*
 * HOW THIS FILE IS ORGANIZED (read top to bottom):
 *   1. Helpers         - small shortcuts used everywhere
 *   2. Tabs            - switching between the 6 tabs on the page
 *   3. Labor cost      - wages taken from HR attendance
 *   4. Profit & loss   - the income statement and the day-by-day table
 *   5. Cash count      - counting the drawer at the end of a shift
 *   6. Expenses        - recording bills (one-time or monthly)
 *   7. Payables        - supplier deliveries we still have to pay
 *   8. Payroll cost    - weekly labor cost vs. sales
 *   9. Settings        - float, tolerance, franchise %, fees, categories
 *  10. Header stats    - the 3 small boxes at the top of the page
 *  11. Start           - what runs when the page first opens
 *
 * WHERE THE DATA IS SAVED: everything is kept in the browser (localStorage)
 * through the shared ERP helper in assets/js/store.js.
 *   ERP.get(key, default)   read a list or object
 *   ERP.add(key, record)    add a new record (it gets an id automatically)
 *   ERP.update(key, id, r)  change one record
 *   ERP.remove(key, id)     delete one record
 *   ERP.set(key, value)     replace the whole value (used for settings)
 */
/*
 * FORMULA MAP: the full list of KEY 1 to KEY 19 is at the top of pnl.js.
 * Markers in THIS file (Ctrl+F "KEY 14" etc.):
 *   KEY 14  Counted cash   = pieces x bill value + loose coins
 *   KEY 15  Over / short   = counted - expected, flag if more than ₱50
 *   KEY 16  Wages from HR  = HR attendance x HR pay rules
 *   KEY 17  Unpaid supplier bills + days unpaid (aging)
 *   KEY 18  Weekly labor % of sales = (wages + employer share) / net sales
 */
/*
 * QUICK ANSWERS FOR THE PANEL - each section below starts with "Q: ... A: ..." comments.
 *
 * Q: What does the Finance module do?
 * A: It keeps the store's money records in one place: shift cash counts, bills
 *    (expenses), supplier payables, labor cost, and a live Profit & Loss.
 *
 * Q: How does Finance connect to the other modules? (entered once, shared)
 * A: Finance READS:  Sales -> paid sales and cash per shift
 *                    HR -> attendance and payroll runs (labor cost)
 *                    Procurement -> deliveries (bills to pay) and item costs
 *                    Manufacturing -> recipe costs and food wastage
 *    Finance WRITES only its own data: cash counts, expenses, payments, settings,
 *    expense change history. It never changes another group's records.
 *
 * Q: Where is the data saved? Is it a real database?
 * A: In the browser (localStorage), like the rest of our prototype. A real version
 *    would need a shared database and a link to the real POS and bank.
 */
(function () {
  /* ---------------- 1. Helpers ---------------- */
  // $('#id') finds ONE element on the page; $$('.class') finds ALL matching elements as a list.
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  // esc() makes text safe to put in HTML (stops a typed '<script>' from running).
  // peso(1234.5) turns a number into '₱1,234.50'.
  const esc = ERP.esc, peso = ERP.peso;
  // K = the storage keys Finance OWNS. Finance only ever writes to these 4 keys.
  // Data from other modules (sales, hr, procurement...) is only READ, never changed.
  const K = { exp: 'finance.expenses', cash: 'finance.cashCounts', pay: 'finance.payments', settings: 'finance.settings', log: 'finance.expenseLog' };
  // (log = change history of expenses: who edited or deleted what, and when)
  const today = ERP.isoDate();
  // r2() rounds to 2 decimal places (centavos), e.g. 10.456 -> 10.46.
  const r2 = (n) => Math.round(n * 100) / 100;
  // Current Finance settings (float, tolerance, franchise %, fees...). Read fresh each time
  // so a change on the Settings tab is used right away.
  const settings = () => ERP.get(K.settings, {});
  // Shift codes used in the data: M = 6 AM-2 PM, A = 2 PM-10 PM, N = 10 PM-6 AM.
  const SHIFT = { M: 'Morning', A: 'Afternoon', N: 'Night' };
  const employees = () => ERP.get('hr.employees', []);
  // Turn an employee id (e.g. 'E003') into a name for the tables.
  const empName = (id) => { const e = employees().find((x) => x.id === id); return e ? e.firstName + ' ' + e.lastName : (id || '—'); };
  // Turn a supplier id into the supplier's name (from Procurement).
  const supName = (id) => (ERP.get('procurement.suppliers', []).find((s) => s.id === id) || {}).name || id;
  // Show a number with + or − in front, e.g. +₱25.00 (over) or −₱320.00 (short).
  // Name of the person logged in (shown in 'Checked by' and the expense change history).
  const me = () => ((window.ERP_AUTH && ERP_AUTH.user()) || {}).name || 'Unknown';
  const signed = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + peso(Math.abs(n));

  /* ---------------- 2. Tabs ---------------- */
  // Highlight the clicked tab, show its panel, hide the others, then draw that tab.
  // The last tab is remembered (sessionStorage) so a page refresh stays on it.
  function showTab(name) {
    $$('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
    $$('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === 'tab-' + name));
    try { sessionStorage.setItem('finance.tab', name); } catch (e) { /* ignore */ }
    refresh(name);
  }
  $$('.tabs button').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));

  /* ---------------- 3. Labor cost from HR ---------------- */
  /*
   * Q: Where does the labor (wages) cost come from? Do you type it in Finance?
   * A: No. Finance reads HR's attendance (time-in / time-out of each crew) and computes the
   *    pay with HR's OWN pay rules (₱582 daily minimum, night differential, overtime, holidays).
   *    So the wages in Finance always match HR's payroll, and nobody types them twice.
   *    A day's labor only appears once HR has that day's time-out records.
   */
  /** Gross pay for [from, to], computed from HR attendance with HR's own pay rules. */
  // Finance does NOT compute pay by itself. It takes HR's attendance records
  // (only finished shifts, i.e. with a time-out) and uses HR's own pay rules
  // (HRPayroll.computePay in modules/hr/payroll.js) so both modules always agree.
  // Returns the total GROSS pay of all employees for the dates from..to.
  // ======== KEY 16: WAGES FROM HR = HR attendance x HR pay rules (not typed in Finance) ========
  function laborCost(from, to) {
    const att = ERP.get('hr.attendance', []).filter((r) => r.date >= from && r.date <= to && r.timeOut);
    const sh = ERP.get('hr.shiftTypes', []), st = ERP.get('hr.settings', {}), hol = ERP.get('hr.holidays', []);
    return r2(employees().reduce((t, e) => {
      const mine = att.filter((r) => r.employeeId === e.id);
      return mine.length ? t + HRPayroll.computePay(e, mine, sh, st, hol).gross : t;
    }, 0));
  }

  // Build one Profit & Loss for a date range.
  // ERPInventory.load() brings in sales, products, recipes, materials and wastage;
  // we add Finance's own expenses, the labor cost and the settings, then let
  // FinancePnL.computePnl (in pnl.js) do all the math.
  function pnl(from, to) {
    const d = ERPInventory.load();
    return FinancePnL.computePnl(Object.assign(d, { from, to, expenses: ERP.get(K.exp, []), laborCost: laborCost(from, to), settings: settings() }));
  }

  /* ---------------- 4. P&L ---------------- */
  /*
   * Q: HOW DOES THE PROFIT AND LOSS (P&L) WORK?
   * A: It answers "Did the store earn more than it spent?" for any dates you pick
   *    (Today, Last 7 days, This month, or your own From / To). It is computed live,
   *    every time you open it, from data the other modules already saved:
   *
   *      Net sales            from SALES (paid receipts only; failed GCash/card payments don't count)
   *    - Cost of goods sold   what the sold items cost us (PROCUREMENT prices, MANUFACTURING recipes)
   *    = Gross profit
   *    - Franchise share      20% of gross profit paid to 7-Eleven / Philippine Seven Corp. (Settings)
   *    = Store gross profit
   *    - Operating expenses:
   *        Salaries and wages      from HR attendance
   *        Employer contributions  12% of wages for SSS, PhilHealth, Pag-IBIG (Settings)
   *        Food wastage            from MANUFACTURING (wasted items x their cost)
   *        E-wallet and card fees  2% GCash/Maya, 2.5% card (Settings)
   *        Bills                   from the Expenses tab (monthly bills spread per day)
   *    = NET INCOME  (green = profit, red = loss)
   *
   *    EXAMPLE: Sales ₱100,000 - goods ₱60,000 = gross ₱40,000
   *             - franchise 20% (₱8,000) = ₱32,000
   *             - wages ₱18,000 - employer 12% ₱2,160 - wastage ₱1,000 - fees ₱800 - bills ₱7,000
   *             = NET INCOME ₱3,040
   *
   * Q: What does "% of sales" mean?
   * A: Each line divided by net sales. Example: labor ₱23,500 on ₱100,000 sales = 23.5%.
   *    Labor above the 20% target turns the box red.
   *
   * Q: What is the "Day by day" table?
   * A: The same P&L computed for each single day, newest first, so you can spot a bad day.
   *
   * Q: Why is net income negative in the sample?
   * A: The ₱582 wage increase raised labor to about 23.5% of sales, and fixed bills
   *    (electricity, rent) don't go down. The P&L shows this right away, which is its job.
   *
   * Q: Does Finance change Sales or HR data?
   * A: No. It only READS their data. Finance only writes its own keys (finance.*).
   *    The math itself is in pnl.js (FinancePnL.computePnl) and is checked by pnl.test.js.
   */
  // The quick date buttons above the P&L. Each returns [from, to] as 'YYYY-MM-DD'.
  const presets = {
    Today: () => [today, today],
    'Last 7 days': () => [ERP.addDays(today, -6), today],
    'This month': () => [today.slice(0, 8) + '01', today],
    'Since sample start': () => [(ERP.get('sales.transactions', [])[0] || { date: today }).date, today]
  };
  let preset = 'Last 7 days';
  // Draws the whole Profit & loss tab: the 4 KPI boxes, the statement and the day-by-day table.
  function renderPnl() {
    $('#pnl-presets').innerHTML = Object.keys(presets).map((p) => '<button class="chip' + (p === preset ? ' on' : '') + '" data-p="' + p + '">' + p + '</button>').join('');
    const from = $('#pnl-from').value, to = $('#pnl-to').value;
    if (!from || !to || from > to) return;
    const p = pnl(from, to);
    // Labor target from BI (default 20%). Above it, the 'Labor cost %' box turns red.
    const labTarget = (ERP.get('bi.targets', {}) || {}).laborPctMax || 20;
    $('#pnl-kpis').innerHTML = [
      ['Net sales', peso(p.netSales), ''], ['Gross margin', p.grossPct + '%', ''],
      ['Labor cost % of sales', p.laborPct + '%', p.laborPct > labTarget ? 'bad' : ''], ['Net income', peso(p.net), p.net < 0 ? 'bad' : '']
    ].map((k) => '<div class="kpi ' + k[2] + '"><div class="muted small">' + k[0] + '</div><div class="stat">' + esc(k[1]) + '</div></div>').join('');

    // row() makes one line of the statement: label | amount | % of net sales.
    // Costs are passed as NEGATIVE numbers so they show with a minus sign.
    const row = (label, v, cls, pctOf) => '<tr class="' + (cls || '') + '"><td>' + label + '</td><td class="num">' + (v === null ? '' : peso(v)) + '</td><td class="num small muted">' + (pctOf !== false && v !== null && p.netSales ? Math.round(v / p.netSales * 1000) / 10 + '%' : '') + '</td></tr>';
    const s = settings();
    const cats = p.expensesByCategory;
    // The statement, top to bottom:
    //   Net sales - cost of goods sold = Gross profit
    //   Gross profit - franchise share  = Store gross profit
    //   Store gross profit - operating expenses = NET INCOME
    $('#pnl-table').innerHTML = '<thead><tr><th></th><th class="num">Amount</th><th class="num">% of sales</th></tr></thead><tbody>' +
      row('Net sales (' + p.transactions + ' paid transactions)', p.netSales, 'strong') +
      row('Less: cost of goods sold', -p.cogs, 'neg') +
      row('Gross profit', p.gross, 'sub') +
      row('Less: franchise share (' + (s.franchiseSharePct || 0) + '% of gross profit)', -p.franchise, 'neg') +
      row('Store gross profit', r2(p.gross - p.franchise), 'sub') +
      row('Operating expenses', null, 'head') +
      row('Salaries and wages (HR)', -p.labor, 'neg ind') +
      row('Employer contributions (' + (s.employerContribPct || 0) + '%)', -p.employer, 'neg ind') +
      row('Food wastage (Manufacturing)', -p.wastage, 'neg ind') +
      row('E-wallet and card fees', -p.paymentFees, 'neg ind') +
      // One line per expense category (Electricity, Rent, ...). Monthly bills are already
      // cut down to just the days in this range (see expenseShare in pnl.js).
      Object.keys(cats).sort().map((k) => row(esc(k), -cats[k], 'neg ind')).join('') +
      row('Total operating expenses', -p.opex, 'sub') +
      row('NET INCOME', p.net, 'total' + (p.net < 0 ? ' loss' : '')) +
      '</tbody>';
    $('#pnl-notes').innerHTML = p.days + ' day(s). Monthly bills (rent, electricity ...) are counted for these days only. Sales include ' + peso(p.vatIncluded) + ' VAT (12%); VAT is not separated in this prototype. Labor for a day appears once HR has its time-in / time-out records.';

    // Day-by-day table: run the same P&L once per day, newest day on top.
    // Net is green when the day made money, red when it lost money.
    // Daily rows
    const rows = [];
    for (let d = from; d <= to; d = ERP.addDays(d, 1)) rows.push(pnl(d, d));
    $('#pnl-daily').innerHTML = '<thead><tr><th>Date</th><th class="num">Sales</th><th class="num">Gross profit</th><th class="num">Labor</th><th class="num">Net</th></tr></thead><tbody>' +
      rows.reverse().map((x) => '<tr><td>' + esc(x.from) + '</td><td class="num">' + peso(x.netSales) + '</td><td class="num">' + peso(x.gross) + '</td><td class="num">' + peso(x.labor + x.employer) + '</td><td class="num" style="color:' + (x.net < 0 ? 'var(--red)' : 'var(--green)') + '">' + peso(x.net) + '</td></tr>').join('') + '</tbody>';
  }
  // Clicking a quick date button fills in From / To and redraws.
  $('#pnl-presets').addEventListener('click', (ev) => {
    const p = ev.target.dataset.p; if (!p) return;
    preset = p; const [f, t] = presets[p](); $('#pnl-from').value = f; $('#pnl-to').value = t; renderPnl();
  });
  // Typing your own dates clears the highlighted quick button.
  ['#pnl-from', '#pnl-to'].forEach((s) => $(s).addEventListener('change', () => { preset = ''; renderPnl(); }));
  $('#pnl-print').addEventListener('click', () => window.print());

  /* ---------------- 5. Cash count ---------------- */
  /*
   * Q: HOW DOES THE SHIFT CASH COUNT WORK?
   * A: At the end of each shift (Morning 6AM-2PM, Afternoon 2PM-10PM, Night 10PM-6AM):
   *    1. The crew picks the date, shift and who is counting.
   *    2. They type how many of each bill and coin are in the drawer (₱1,000 down to coins
   *       below ₱1). The system adds it up = COUNTED.
   *    3. The system already knows EXPECTED = cash float (₱3,000 starting change)
   *       + that shift's CASH sales from the Sales module.
   *    4. OVER / SHORT = Counted - Expected. Within ±₱50 (tolerance) = OK (green).
   *       More than ₱50 = "Check" (red) and a warning shows on every page.
   *    EXAMPLE: float ₱3,000 + cash sales ₱6,000 = expected ₱9,000. Counted ₱8,680
   *             -> short ₱320 -> more than ₱50 -> flagged.
   *
   * Q: Why aren't GCash, Maya and card payments counted?
   * A: That money goes straight to the e-wallet or bank, never into the drawer.
   *
   * Q: A sale at 1 AM: which day is it?
   * A: It belongs to the PREVIOUS day's Night shift (ERP.shiftDate), because the Night
   *    shift started the evening before.
   *
   * Q: What if the same shift is counted twice?
   * A: The system asks before replacing the old count. Each shift has one count.
   *
   * Q: How is a shortage resolved?
   * A: The manager clicks "Mark checked" and writes what they found (e.g. "found ₱320,
   *    wrong change"). The row shows "Checked by ..." and stops warning, but the shortage
   *    stays in the history. A new count for that shift must be checked again.
   */
  const cashForm = $('#cash-form');
  // Bills and coins the crew can count. Plus one extra box for loose coins below ₱1 (in pesos).
  const DENOMS = [1000, 500, 200, 100, 50, 20, 10, 5, 1];
  $('#denoms').innerHTML = DENOMS.map((d) => '<label>₱' + d + ' × <input type="number" min="0" data-d="' + d + '" value="0"></label>').join('') +
    '<label>Coins below ₱1 (₱) <input type="number" min="0" step="0.01" data-d="cents" value="0"></label>';
  // COUNTED = add up every box: (number of pieces x bill value) + loose coins.
  // ======== KEY 14: COUNTED CASH = pieces x bill value + loose coins ========
  const counted = () => r2($$('#denoms input').reduce((t, i) => t + (i.dataset.d === 'cents' ? Number(i.value) : Number(i.value) * Number(i.dataset.d)), 0));
  // EXPECTED = what SHOULD be in the drawer = cash float (e.g. ₱3,000) + that shift's CASH sales.
  // GCash, Maya and card sales are not counted because that money never goes into the drawer.
  // ERP.shiftDate makes a 1 AM sale count for the PREVIOUS day's Night shift.
  const expected = (date, shift) => FinancePnL.expectedCash(ERP.get('sales.transactions', []), date, shift, settings().cashFloat, ERP.shiftDate);
  // Live result boxes under the form: Expected | Counted | Over / short.
  // Over / short = Counted - Expected. If it is bigger than the tolerance (e.g. ₱50), it turns red.
  // ======== KEY 15: OVER / SHORT = counted - expected; red if more than ₱50 either way ========
  function renderCashResult() {
    const exp = expected(cashForm.date.value, cashForm.shift.value), c = counted(), v = r2(c - exp);
    const tol = settings().varianceTolerance || 0;
    $('#cash-result').innerHTML = '<div><span class="muted small">Expected (float ' + peso(settings().cashFloat) + ' + cash sales)</span><strong>' + peso(exp) + '</strong></div>' +
      '<div><span class="muted small">Counted</span><strong>' + peso(c) + '</strong></div>' +
      '<div class="' + (Math.abs(v) > tol ? 'bad' : 'ok') + '"><span class="muted small">Over / short</span><strong>' + signed(v) + '</strong></div>';
  }
  // Update the result boxes every time a number, the date or the shift changes.
  $('#denoms').addEventListener('input', renderCashResult);
  cashForm.date.addEventListener('change', renderCashResult);
  cashForm.shift.addEventListener('change', renderCashResult);
  // SAVE COUNT button. Each shift has ONE count, with an id like 'CC-20261209-N'.
  // If that shift was already counted, ask before replacing it.
  cashForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const id = 'CC-' + cashForm.date.value.replace(/-/g, '') + '-' + cashForm.shift.value;
    const rec = { id, date: cashForm.date.value, shift: cashForm.shift.value, countedBy: cashForm.countedBy.value, counted: counted(), note: cashForm.note.value, checked: null };
    // checked: null -> a NEW count must be looked at again, even if the old one was marked checked.
    if (ERP.get(K.cash, []).some((x) => x.id === id)) {
      if (!window.confirm('This shift was already counted. Replace the count?')) return;
      ERP.update(K.cash, id, rec);
    } else ERP.add(K.cash, rec);
    $$('#denoms input').forEach((i) => { i.value = 0; }); cashForm.note.value = '';
    renderCash(); renderStats();
  });
  // Draws the 'Cash counts' history table. Rows over the tolerance get a red 'Check' badge.
  // Expected is worked out again from today's sales data, so it always matches the Sales module.
  function renderCash() {
    const tol = settings().varianceTolerance || 0;
    const list = ERP.get(K.cash, []).slice().sort((a, b) => (b.date + 'MAN'.indexOf(b.shift)).localeCompare(a.date + 'MAN'.indexOf(a.shift)));
    // Running totals for the two badges above the table (Total short / Total over).
    let short = 0, over = 0;
    $('#cash-table').innerHTML = '<thead><tr><th>Date</th><th>Shift</th><th>Counted by</th><th class="num">Expected</th><th class="num">Counted</th><th class="num">Over / short</th><th>Status</th><th>Note</th></tr></thead><tbody>' +
      (list.map((c) => {
        const e = expected(c.date, c.shift), v = r2(c.counted - e);
        if (v < 0) short += v; else over += v;
        // Status: OK (within tolerance) | Check + 'Mark checked' button (manager hasn't looked yet) | Checked (manager looked).
        const off = Math.abs(v) > tol;
        const status = !off ? '<span class="badge ok">OK</span>'
          : c.checked ? '<span class="badge checked">Checked</span>'
          : '<span class="badge bad">Check</span> <button class="btn btn-ghost btn-sm" type="button" data-check="' + esc(c.id) + '">Mark checked</button>';
        const checkedNote = c.checked ? '<span class="small muted checked-note">Checked by ' + esc(c.checked.by) + ' on ' + esc(c.checked.at.slice(0, 10)) + (c.checked.note ? ': ' + esc(c.checked.note) : '') + '</span>' : '';
        return '<tr class="' + (off && !c.checked ? 'out' : '') + '"><td>' + esc(c.date) + '</td><td>' + SHIFT[c.shift] + '</td><td>' + esc(empName(c.countedBy)) + '</td><td class="num">' + peso(e) + '</td><td class="num">' + peso(c.counted) + '</td><td class="num">' + signed(v) +
          '</td><td>' + status + '</td><td style="white-space:normal">' + esc(c.note || '') + checkedNote + '</td></tr>';
      }).join('') || '<tr><td colspan="8" class="muted">No counts yet.</td></tr>') + '</tbody>';
    $('#cash-summary').innerHTML = '<span class="badge bad">Total short ' + peso(-short) + '</span><span class="badge ok">Total over ' + peso(over) + '</span>';
    // Fill the 'Counted by' list from HR: supervisors/managers first, then store crew.
    // Only Active employees are shown. Keep whatever was already selected.
    const keep = cashForm.countedBy.value;
    cashForm.countedBy.innerHTML = employees().filter((e) => e.status === 'Active' && e.position !== 'Store Crew').concat(employees().filter((e) => e.status === 'Active' && e.position === 'Store Crew'))
      .map((e) => '<option value="' + esc(e.id) + '">' + esc(e.firstName + ' ' + e.lastName + ' · ' + e.position) + '</option>').join('');
    if (keep) cashForm.countedBy.value = keep;
    renderCashResult();
  }

  // MARK CHECKED button: the manager writes what they found (e.g. 'Found ₱320, wrong change given').
  // The count is kept as it is (the shortage stays in the history), but it shows 'Checked by ...'
  // and no longer raises the red warning. A new count for the same shift clears it again.
  $('#cash-table').addEventListener('click', (ev) => {
    const id = ev.target.dataset.check; if (!id) return;
    const note = window.prompt('What did you find? (e.g. found the money, wrong change, CCTV checked)', '');
    if (note === null) return; // Cancel pressed
    ERP.update(K.cash, id, { checked: { by: me(), at: new Date().toISOString(), note: note.trim() } });
    renderCash(); renderStats();
  });

  /* ---------------- 6. Expenses ---------------- */
  /*
   * Q: HOW DO EXPENSES WORK?
   * A: Finance records the store's bills: date, category, description, amount, who was
   *    paid and the receipt (OR) number. They appear in the list, the "By category" bars,
   *    and as operating expenses in the Profit & loss.
   *
   * Q: What does the "Monthly bill" checkbox do?
   * A: Rent, electricity, water and internet are paid ONCE but cover the WHOLE month.
   *    Ticked = the bill is spread evenly over every day of its month (28-31 days).
   *    EXAMPLE: ₱25,000 rent in December (31 days) = about ₱806 a day, so a 7-day P&L
   *             shows ₱5,645 of rent, not ₱25,000 on one day.
   *    It doesn't change how much we pay, only WHICH DAYS carry the cost.
   *    One-time buys (supplies, repairs) are left unticked and count on their date only.
   *
   * Q: Isn't it risky that expenses can be edited or deleted?
   * A: Editing is needed to fix typos, and only Finance and Admin logins can open this page.
   *    Every edit and delete is saved in the Change history (who, when, old -> new),
   *    so changes can't be made quietly.
   */
  const expForm = $('#exp-form');
  // Fill the expense form. With an expense -> 'Edit expense' mode (fields filled in).
  // With null -> empty 'Record expense' form dated today. Categories come from Settings.
  function fillExpForm(e) {
    expForm.reset();
    expForm.category.innerHTML = (settings().categories || ['Other']).map((c) => '<option>' + esc(c) + '</option>').join('');
    expForm.id.value = e ? e.id : '';
    expForm.date.value = e ? e.date : today;
    if (e) { ['category', 'description', 'amount', 'paidTo', 'reference'].forEach((k) => { expForm[k].value = e[k] || ''; }); expForm.monthly.checked = !!e.monthly; }
    $('#exp-form-title').textContent = e ? 'Edit expense' : 'Record expense';
  }
  // SAVE button. A hidden 'id' field tells us if this is an edit (id filled) or a new expense.
  // 'monthly' = true means the bill is spread evenly over every day of its month in the P&L.
  expForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const f = Object.fromEntries(new FormData(expForm));
    const e = { date: f.date, category: f.category, description: f.description.trim(), amount: Number(f.amount), paidTo: f.paidTo, reference: f.reference, monthly: expForm.monthly.checked };
    if (f.id) {
      // Editing: save the OLD and NEW values in the change history before updating.
      const before = ERP.get(K.exp, []).find((x) => x.id === f.id);
      if (before) logChange('Edited', before, e);
      ERP.update(K.exp, f.id, e);
    } else ERP.add(K.exp, e, 'EX');
    fillExpForm(null); renderExpenses(); renderStats();
  });
  // CLEAR button: empty the form and go back to 'Record expense' mode.
  $('#exp-cancel').addEventListener('click', () => fillExpForm(null));
  // Draws the expense list for the chosen month (full amounts, newest first) and the
  // 'By category' bars on the right. Note: this list always shows the FULL bill; the
  // daily spreading of monthly bills only happens in the Profit & loss.
  // CHANGE HISTORY: one record per edit or delete: who, when, which expense, old and new values.
  // New expenses are not logged (they are already visible in the list).
  const LOG_FIELDS = [['date', 'Date'], ['category', 'Category'], ['description', 'Description'], ['amount', 'Amount'], ['paidTo', 'Paid to'], ['reference', 'Reference'], ['monthly', 'Monthly']];
  const pick = (x) => LOG_FIELDS.reduce((o, [k]) => { o[k] = x[k]; return o; }, {});
  function logChange(action, before, after) {
    ERP.add(K.log, { at: new Date().toISOString(), by: me(), action, expenseId: before.id, before: pick(before), after: after ? pick(after) : null }, 'LOG');
  }
  const show = (k, v) => (k === 'amount' ? peso(Number(v) || 0) : k === 'monthly' ? (v ? 'Yes' : 'No') : (v || '—'));
  function renderLog() {
    const log = ERP.get(K.log, []).slice().reverse(); // newest first
    $('#exp-log').innerHTML = '<thead><tr><th>When</th><th>Who</th><th>Action</th><th>Expense</th><th>Change</th></tr></thead><tbody>' +
      (log.map((l) => {
        // For an edit, list only the fields that changed: 'Amount: ₱1,500.00 → ₱150.00'
        const change = l.after
          ? LOG_FIELDS.filter(([k]) => String(l.before[k]) !== String(l.after[k])).map(([k, lbl]) => lbl + ': ' + esc(show(k, l.before[k])) + ' → ' + esc(show(k, l.after[k]))).join('<br>') || 'No change'
          : 'Was ' + esc(show('amount', l.before.amount)) + ' (' + esc(l.before.category) + ')';
        return '<tr><td>' + esc(new Date(l.at).toLocaleString('en-PH')) + '</td><td>' + esc(l.by) + '</td><td>' + (l.action === 'Deleted' ? '<span class="badge bad">Deleted</span>' : '<span class="badge">Edited</span>') + '</td><td>' + esc(l.before.description) + '</td><td>' + change + '</td></tr>';
      }).join('') || '<tr><td colspan="5" class="muted">No edits or deletes yet.</td></tr>') + '</tbody>';
  }

  function renderExpenses() {
    renderLog();
    const ym = $('#exp-month').value;
    const list = ERP.get(K.exp, []).filter((e) => e.date.slice(0, 7) === ym).sort((a, b) => b.date.localeCompare(a.date));
    $('#exp-table').innerHTML = '<thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Paid to</th><th class="num">Amount</th><th></th></tr></thead><tbody>' +
      (list.map((e) => '<tr><td>' + esc(e.date) + '</td><td>' + esc(e.category) + (e.monthly ? ' <span class="badge">Monthly</span>' : '') + '</td><td style="white-space:normal">' + esc(e.description) + '</td><td>' + esc(e.paidTo || '') + '</td><td class="num">' + peso(e.amount) +
        '</td><td><button class="btn btn-ghost btn-sm" data-exp-edit="' + esc(e.id) + '">Edit</button> <button class="btn btn-ghost btn-sm" data-exp-del="' + esc(e.id) + '">Delete</button></td></tr>').join('') ||
        '<tr><td colspan="6" class="muted">No expenses this month.</td></tr>') + '</tbody><tfoot><tr><td colspan="4">Total</td><td class="num">' + peso(ERP.sum(list, (e) => e.amount)) + '</td><td></td></tr></tfoot>';
    // Add up the month's expenses per category for the bar chart; the biggest category gets a full bar.
    const by = {};
    list.forEach((e) => { by[e.category] = (by[e.category] || 0) + Number(e.amount); });
    const max = Math.max.apply(null, Object.values(by).concat([1]));
    // 1292026 - CHANGED: "By category" is now a VERTICAL bar graph (columns), not horizontal bars.
    //   Column height = this category's total / the biggest category x 85%
    //   (85, not 100, leaves room for the amount label on top of the tallest column).
    //   Example: Rent ₱25,000 / Electricity ₱33,920 = 74% as tall as the Electricity column.
    // 1292026 - short(): makes amounts fit on top of a column, e.g. 33920 -> '₱33.9k'.
    //   Hover a column to see the exact amount (the title="..." part).
    const short = (v) => (v >= 1000 ? '₱' + (v / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : peso(v));
    $('#exp-cats').innerHTML = Object.keys(by).sort((a, b) => by[b] - by[a]).map((k) => '<div class="vbar" title="' + esc(k) + ': ' + peso(by[k]) + '"><span class="col"><span class="val">' + short(by[k]) + '</span><i style="height:' + (by[k] / max * 85) + '%"></i></span><span class="lbl">' + esc(k) + '</span></div>').join('') || '<p class="muted">Nothing yet.</p>';
  }
  $('#exp-month').addEventListener('change', renderExpenses);
  // Edit / Delete buttons in the list. Delete asks first.
  $('#exp-table').addEventListener('click', (ev) => {
    const e = ev.target.dataset.expEdit, d = ev.target.dataset.expDel;
    if (e) { fillExpForm(ERP.get(K.exp, []).find((x) => x.id === e)); expForm.scrollIntoView({ behavior: 'smooth' }); }
    if (d && window.confirm('Delete this expense?')) {
      const before = ERP.get(K.exp, []).find((x) => x.id === d);
      if (before) logChange('Deleted', before, null); // keep a record of what was deleted
      ERP.remove(K.exp, d); renderExpenses(); renderStats();
    }
  });

  /* ---------------- 7. Payables ---------------- */
  /*
   * Q: HOW DO SUPPLIER PAYABLES WORK?
   * A: Every delivery received in PROCUREMENT automatically becomes a bill here
   *    (no typing). "Days" = how long it has been unpaid (aging). When paid, choose how
   *    (bank transfer, auto-debit, check or cash) and click "Mark paid"; the bill moves to
   *    "Payments made". The header box "Payables" = total still unpaid.
   */
  // Supplier payables (money we owe suppliers).
  // Every delivery recorded in Procurement (procurement.receipts) is a bill.
  // A bill is UNPAID until Finance saves a payment for that receipt.
  // ======== KEY 17: UNPAID SUPPLIER BILLS = Procurement deliveries with no payment yet ========
  //          (the "Days" column = days since delivery, worked out in renderPayables below)
  function unpaid() {
    const paid = ERP.get(K.pay, []).map((p) => p.receiptId);
    return ERP.get('procurement.receipts', []).filter((r) => !paid.includes(r.id));
  }
  // Top table: unpaid bills, oldest first, with 'Days' = how long since delivery (aging).
  // Bottom table: payment history, newest first.
  function renderPayables() {
    const open = unpaid().sort((a, b) => a.date.localeCompare(b.date));
    $('#ap-open').innerHTML = '<thead><tr><th>Receipt</th><th>PO</th><th>Supplier</th><th>Delivered</th><th class="num">Days</th><th class="num">Amount</th><th>Pay with</th><th></th></tr></thead><tbody>' +
      (open.map((r) => '<tr><td>' + esc(r.id) + '</td><td>' + esc(r.poId) + '</td><td>' + esc(supName(r.supplierId)) + '</td><td>' + esc(r.date) + '</td><td class="num">' + FinancePnL.daysBetween(r.date, today) + '</td><td class="num">' + peso(r.total) +
        '</td><td><select data-m="' + esc(r.id) + '"><option>Bank transfer</option><option>Auto-debit</option><option>Check</option><option>Cash</option></select></td><td><button class="btn btn-sm" data-pay="' + esc(r.id) + '">Mark paid</button></td></tr>').join('') ||
        '<tr><td colspan="8" class="muted">All deliveries are paid.</td></tr>') + '</tbody><tfoot><tr><td colspan="5">Total payable</td><td class="num">' + peso(ERP.sum(open, (r) => r.total)) + '</td><td colspan="2"></td></tr></tfoot>';
    const paid = ERP.get(K.pay, []).slice().reverse();
    $('#ap-paid').innerHTML = '<thead><tr><th>Payment</th><th>Date</th><th>Supplier</th><th>Receipt</th><th>Method</th><th class="num">Amount</th></tr></thead><tbody>' +
      (paid.map((p) => '<tr><td>' + esc(p.id) + '</td><td>' + esc(p.date) + '</td><td>' + esc(supName(p.supplierId)) + '</td><td>' + esc(p.receiptId) + '</td><td>' + esc(p.method) + '</td><td class="num">' + peso(p.amount) + '</td></tr>').join('') ||
        '<tr><td colspan="6" class="muted">No payments yet.</td></tr>') + '</tbody>';
  }
  // MARK PAID button: save a payment record (date, amount, how it was paid) for that receipt.
  // The bill then moves from the unpaid table to the payment history.
  $('#ap-open').addEventListener('click', (ev) => {
    const id = ev.target.dataset.pay; if (!id) return;
    const r = ERP.get('procurement.receipts', []).find((x) => x.id === id);
    ERP.add(K.pay, { receiptId: r.id, poId: r.poId, supplierId: r.supplierId, date: today, amount: r.total, method: $('[data-m="' + id + '"]').value }, 'PAY');
    renderPayables(); renderStats();
  });

  /* ---------------- 8. Payroll cost ---------------- */
  /*
   * Q: WHAT IS THE PAYROLL COST TAB?
   * A: A view-only summary of labor cost per week (Monday-Sunday):
   *    gross pay (from HR attendance) + employer share 12% = labor cost,
   *    compared with that week's net sales -> "Labor % of sales" (target 20% or less).
   *    Below it are the payroll runs HR has saved. Finance cannot edit wages; HR owns them.
   */
  // Payroll cost tab (view only; wages are changed in HR, not here).
  // Table 1: one row per week (Monday to Sunday) from the first attendance record:
  //   gross pay from HR + employer share (e.g. 12% for SSS, PhilHealth, Pag-IBIG) = labor cost,
  //   compared with that week's net sales -> 'Labor % of sales'.
  // Table 2: the payroll runs HR has saved.
  function renderPayroll() {
    const att = ERP.get('hr.attendance', []);
    if (!att.length) { $('#labor-weeks').innerHTML = '<tbody><tr><td class="muted">No attendance yet.</td></tr></tbody>'; }
    else {
      const first = att.map((a) => a.date).sort()[0];
      const [y, m, d] = first.split('-').map(Number);
      // Go back to the Monday of the first week ((getDay() + 6) % 7 = days since Monday).
      let mon = ERP.addDays(first, -((new Date(y, m - 1, d).getDay() + 6) % 7));
      const rows = [];
      for (; mon <= today; mon = ERP.addDays(mon, 7)) {
        const sun = ERP.addDays(mon, 6), to = sun < today ? sun : today;
        // ======== KEY 18: WEEKLY LABOR % OF SALES = (wages + employer share) / net sales ========
        const lab = laborCost(mon, to), emp = r2(lab * (settings().employerContribPct || 0) / 100);
        const sales = SalesPOS.summarize(ERP.get('sales.transactions', []).filter((t) => t.date >= mon && t.date <= to)).net;
        rows.push('<tr><td>' + mon + ' to ' + to + '</td><td class="num">' + peso(lab) + '</td><td class="num">' + peso(emp) + '</td><td class="num"><strong>' + peso(lab + emp) + '</strong></td><td class="num">' + peso(sales) + '</td><td class="num">' + (sales ? Math.round((lab + emp) / sales * 1000) / 10 + '%' : '—') + '</td></tr>');
      }
      $('#labor-weeks').innerHTML = '<thead><tr><th>Week</th><th class="num">Gross pay</th><th class="num">Employer share</th><th class="num">Labor cost</th><th class="num">Net sales</th><th class="num">Labor % of sales</th></tr></thead><tbody>' + rows.reverse().join('') + '</tbody>';
    }
    // Payroll runs saved by HR (HR -> Payroll -> Compute -> Save payroll run).
    const runs = ERP.get('hr.payrollRuns', []).slice().reverse();
    $('#labor-runs').innerHTML = '<thead><tr><th>Period</th><th>Saved</th><th class="num">Employees</th><th class="num">Gross</th><th class="num">Deductions</th><th class="num">Net (to pay)</th></tr></thead><tbody>' +
      (runs.map((r) => '<tr><td>' + esc(r.periodStart) + ' to ' + esc(r.periodEnd) + '</td><td>' + esc(new Date(r.createdAt).toLocaleString('en-PH')) + '</td><td class="num">' + r.lines.length + '</td><td class="num">' + peso(r.totals.gross) + '</td><td class="num">' + peso(r.totals.deductions) + '</td><td class="num">' + peso(r.totals.net) + '</td></tr>').join('') ||
        '<tr><td colspan="6" class="muted">HR has not saved a payroll run yet. Open HR → Payroll → Compute → Save payroll run.</td></tr>') + '</tbody>';
  }

  /* ---------------- 9. Settings ---------------- */
  /*
   * Q: CAN THESE NUMBERS BE CHANGED?
   * A: Yes, on the Settings tab: cash float (₱3,000), over/short tolerance (₱50),
   *    franchise share (20%), employer contributions (12%), GCash/Maya fee (2%),
   *    card fee (2.5%) and the expense categories. Values marked "(check)" are
   *    assumptions to confirm with the store's franchise agreement and providers.
   */
  // The number fields on the Settings tab: [saved name, label]. 'mdr.' fields are the payment
  // fees (MDR) kept inside settings.mdrPct. '(check)' means the real value depends on the
  // store's franchise agreement or provider and should be confirmed.
  const fields = [
    ['cashFloat', 'Cash float per shift (₱)'], ['varianceTolerance', 'Over/short tolerance (₱)'], ['franchiseSharePct', 'Franchise share, % of gross profit (check)'],
    ['employerContribPct', 'Employer contributions, % of gross pay (check)'], ['mdr.GCash', 'GCash fee % (check)'], ['mdr.Maya', 'Maya fee % (check)'], ['mdr.Card', 'Card fee % (check)']
  ];
  // Draw the Settings form with the current values.
  function renderSettings() {
    const s = settings();
    const val = (k) => (k.startsWith('mdr.') ? (s.mdrPct || {})[k.slice(4)] : s[k]);
    $('#set-form').innerHTML = fields.map(([k, l]) => '<label>' + l + '<input type="number" step="any" name="' + k + '" value="' + (val(k) || 0) + '"></label>').join('') +
      '<label class="span-all">Expense categories (comma separated)<input name="categories" value="' + esc((s.categories || []).join(', ')) + '"></label>' +
      '<div class="row"><button class="btn" type="submit">Save settings</button><span class="small muted" id="set-msg"></span></div>';
  }
  // SAVE SETTINGS: read every field back as a number, split categories by comma, then save.
  // The P&L, cash count and expense form all use the new values right away.
  $('#set-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const s = settings(); s.mdrPct = s.mdrPct || {};
    fields.forEach(([k]) => { const v = Number(ev.target[k].value); if (k.startsWith('mdr.')) s.mdrPct[k.slice(4)] = v; else s[k] = v; });
    s.categories = ev.target.categories.value.split(',').map((x) => x.trim()).filter(Boolean);
    ERP.set(K.settings, s);
    $('#set-msg').textContent = 'Saved.';
    fillExpForm(null); renderStats();
  });

  /* ---------------- 10. Header stats ---------------- */
  /*
   * Q: WHAT ARE THE 3 BOXES AT THE TOP, AND THE PINK WARNING BAR?
   * A: Today's sales, total unpaid supplier bills, and how many cash counts in the last
   *    7 days are off by more than ₱50 and not yet marked checked. The pink "needs
   *    attention" bar (assets/js/nav.js) uses the same rule and shows on every page.
   */
  // The 3 boxes in the red header: today's sales, total unpaid supplier bills,
  // and how many cash counts in the last 7 days are over / short by more than the tolerance.
  // (The pink 'needs attention' bar comes from assets/js/nav.js, using the same rule.)
  function renderStats() {
    const t = pnl(today, today);
    const ap = ERP.sum(unpaid(), (r) => r.total);
    const tol = settings().varianceTolerance || 0;
    const flagged = ERP.get(K.cash, []).filter((c) => c.date >= ERP.addDays(today, -6) && !c.checked && Math.abs(c.counted - expected(c.date, c.shift)) > tol).length; // 'checked' ones don't count
    $('#fin-stats').innerHTML = [
      ['Today\'s sales', peso(t.netSales)],
      ['Payables', peso(ap)],
      ['Cash counts to check (7d)', flagged]
    ]
      .map((x) => '<div class="card mini"><div class="muted small">' + x[0] + '</div><div class="stat">' + esc(x[1]) + '</div></div>').join('');
  }

  /* ---------------- 11. Start ---------------- */
  // Redraw the header stats plus whichever tab is open.
  function refresh(tab) {
    renderStats();
    if (tab === 'pnl') renderPnl();
    if (tab === 'cash') renderCash();
    if (tab === 'expenses') renderExpenses();
    if (tab === 'payables') renderPayables();
    if (tab === 'payroll') renderPayroll();
    if (tab === 'settings') renderSettings();
  }
  // FIRST LOAD: P&L starts on 'Last 7 days', Expenses on this month.
  const [f0, t0] = presets[preset]();
  $('#pnl-from').value = f0; $('#pnl-to').value = t0;
  $('#exp-month').value = today.slice(0, 7);
  // Default cash count: the shift that just ended
  const nowT = ERP.nowTime(), curShift = ERP.shiftOf(nowT), curDate = ERP.shiftDate(today, nowT);
  const prevShift = { M: 'N', A: 'M', N: 'A' }[curShift];
  cashForm.date.value = curShift === 'M' ? ERP.addDays(curDate, -1) : curDate;
  cashForm.shift.value = prevShift;
  fillExpForm(null);
  // Open the tab the user was last on (or Profit & loss).
  let saved = 'pnl';
  try { saved = sessionStorage.getItem('finance.tab') || 'pnl'; } catch (e) { /* ignore */ }
  showTab($('#tab-' + saved) ? saved : 'pnl');
})();
