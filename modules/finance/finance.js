/* Finance module page logic (Montebon Group). P&L and cash math live in pnl.js.
 * Writes only keys that start with "finance.". Reads sales, HR attendance and
 * payroll runs, Procurement receipts and Manufacturing wastage. */
(function () {
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = ERP.esc, peso = ERP.peso;
  const K = { exp: 'finance.expenses', cash: 'finance.cashCounts', pay: 'finance.payments', settings: 'finance.settings' };
  const today = ERP.isoDate();
  const r2 = (n) => Math.round(n * 100) / 100;
  const settings = () => ERP.get(K.settings, {});
  const SHIFT = { M: 'Morning', A: 'Afternoon', N: 'Night' };
  const employees = () => ERP.get('hr.employees', []);
  const empName = (id) => { const e = employees().find((x) => x.id === id); return e ? e.firstName + ' ' + e.lastName : (id || '—'); };
  const supName = (id) => (ERP.get('procurement.suppliers', []).find((s) => s.id === id) || {}).name || id;
  const signed = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + peso(Math.abs(n));

  /* ---------------- Tabs ---------------- */
  function showTab(name) {
    $$('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
    $$('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === 'tab-' + name));
    try { sessionStorage.setItem('finance.tab', name); } catch (e) { /* ignore */ }
    refresh(name);
  }
  $$('.tabs button').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));

  /* ---------------- Labor cost from HR ---------------- */
  /** Gross pay for [from, to], computed from HR attendance with HR's own pay rules. */
  function laborCost(from, to) {
    const att = ERP.get('hr.attendance', []).filter((r) => r.date >= from && r.date <= to && r.timeOut);
    const sh = ERP.get('hr.shiftTypes', []), st = ERP.get('hr.settings', {}), hol = ERP.get('hr.holidays', []);
    return r2(employees().reduce((t, e) => {
      const mine = att.filter((r) => r.employeeId === e.id);
      return mine.length ? t + HRPayroll.computePay(e, mine, sh, st, hol).gross : t;
    }, 0));
  }

  function pnl(from, to) {
    const d = ERPInventory.load();
    return FinancePnL.computePnl(Object.assign(d, { from, to, expenses: ERP.get(K.exp, []), laborCost: laborCost(from, to), settings: settings() }));
  }

  /* ---------------- P&L ---------------- */
  const presets = {
    Today: () => [today, today],
    'Last 7 days': () => [ERP.addDays(today, -6), today],
    'This month': () => [today.slice(0, 8) + '01', today],
    'Since sample start': () => [(ERP.get('sales.transactions', [])[0] || { date: today }).date, today]
  };
  let preset = 'Last 7 days';
  function renderPnl() {
    $('#pnl-presets').innerHTML = Object.keys(presets).map((p) => '<button class="chip' + (p === preset ? ' on' : '') + '" data-p="' + p + '">' + p + '</button>').join('');
    const from = $('#pnl-from').value, to = $('#pnl-to').value;
    if (!from || !to || from > to) return;
    const p = pnl(from, to);
    const labTarget = (ERP.get('bi.targets', {}) || {}).laborPctMax || 20;
    $('#pnl-kpis').innerHTML = [
      ['Net sales', peso(p.netSales), ''], ['Gross margin', p.grossPct + '%', ''],
      ['Labor cost % of sales', p.laborPct + '%', p.laborPct > labTarget ? 'bad' : ''], ['Net income', peso(p.net), p.net < 0 ? 'bad' : '']
    ].map((k) => '<div class="kpi ' + k[2] + '"><div class="muted small">' + k[0] + '</div><div class="stat">' + esc(k[1]) + '</div></div>').join('');

    const row = (label, v, cls, pctOf) => '<tr class="' + (cls || '') + '"><td>' + label + '</td><td class="num">' + (v === null ? '' : peso(v)) + '</td><td class="num small muted">' + (pctOf !== false && v !== null && p.netSales ? Math.round(v / p.netSales * 1000) / 10 + '%' : '') + '</td></tr>';
    const s = settings();
    const cats = p.expensesByCategory;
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
      Object.keys(cats).sort().map((k) => row(esc(k), -cats[k], 'neg ind')).join('') +
      row('Total operating expenses', -p.opex, 'sub') +
      row('NET INCOME', p.net, 'total' + (p.net < 0 ? ' loss' : '')) +
      '</tbody>';
    $('#pnl-notes').innerHTML = p.days + ' day(s). Monthly bills (rent, electricity ...) are counted for these days only. Sales include ' + peso(p.vatIncluded) + ' VAT (12%); VAT is not separated in this prototype. Labor for a day appears once HR has its time-in / time-out records.';

    // Daily rows
    const rows = [];
    for (let d = from; d <= to; d = ERP.addDays(d, 1)) rows.push(pnl(d, d));
    $('#pnl-daily').innerHTML = '<thead><tr><th>Date</th><th class="num">Sales</th><th class="num">Gross profit</th><th class="num">Labor</th><th class="num">Net</th></tr></thead><tbody>' +
      rows.reverse().map((x) => '<tr><td>' + esc(x.from) + '</td><td class="num">' + peso(x.netSales) + '</td><td class="num">' + peso(x.gross) + '</td><td class="num">' + peso(x.labor + x.employer) + '</td><td class="num" style="color:' + (x.net < 0 ? 'var(--red)' : 'var(--green)') + '">' + peso(x.net) + '</td></tr>').join('') + '</tbody>';
  }
  $('#pnl-presets').addEventListener('click', (ev) => {
    const p = ev.target.dataset.p; if (!p) return;
    preset = p; const [f, t] = presets[p](); $('#pnl-from').value = f; $('#pnl-to').value = t; renderPnl();
  });
  ['#pnl-from', '#pnl-to'].forEach((s) => $(s).addEventListener('change', () => { preset = ''; renderPnl(); }));
  $('#pnl-print').addEventListener('click', () => window.print());

  /* ---------------- Cash count ---------------- */
  const cashForm = $('#cash-form');
  const DENOMS = [1000, 500, 200, 100, 50, 20, 10, 5, 1];
  $('#denoms').innerHTML = DENOMS.map((d) => '<label>₱' + d + ' × <input type="number" min="0" data-d="' + d + '" value="0"></label>').join('') +
    '<label>Coins below ₱1 (₱) <input type="number" min="0" step="0.01" data-d="cents" value="0"></label>';
  const counted = () => r2($$('#denoms input').reduce((t, i) => t + (i.dataset.d === 'cents' ? Number(i.value) : Number(i.value) * Number(i.dataset.d)), 0));
  const expected = (date, shift) => FinancePnL.expectedCash(ERP.get('sales.transactions', []), date, shift, settings().cashFloat, ERP.shiftDate);
  function renderCashResult() {
    const exp = expected(cashForm.date.value, cashForm.shift.value), c = counted(), v = r2(c - exp);
    const tol = settings().varianceTolerance || 0;
    $('#cash-result').innerHTML = '<div><span class="muted small">Expected (float ' + peso(settings().cashFloat) + ' + cash sales)</span><strong>' + peso(exp) + '</strong></div>' +
      '<div><span class="muted small">Counted</span><strong>' + peso(c) + '</strong></div>' +
      '<div class="' + (Math.abs(v) > tol ? 'bad' : 'ok') + '"><span class="muted small">Over / short</span><strong>' + signed(v) + '</strong></div>';
  }
  $('#denoms').addEventListener('input', renderCashResult);
  cashForm.date.addEventListener('change', renderCashResult);
  cashForm.shift.addEventListener('change', renderCashResult);
  cashForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const id = 'CC-' + cashForm.date.value.replace(/-/g, '') + '-' + cashForm.shift.value;
    const rec = { id, date: cashForm.date.value, shift: cashForm.shift.value, countedBy: cashForm.countedBy.value, counted: counted(), note: cashForm.note.value };
    if (ERP.get(K.cash, []).some((x) => x.id === id)) {
      if (!window.confirm('This shift was already counted. Replace the count?')) return;
      ERP.update(K.cash, id, rec);
    } else ERP.add(K.cash, rec);
    $$('#denoms input').forEach((i) => { i.value = 0; }); cashForm.note.value = '';
    renderCash(); renderStats();
  });
  function renderCash() {
    const tol = settings().varianceTolerance || 0;
    const list = ERP.get(K.cash, []).slice().sort((a, b) => (b.date + 'MAN'.indexOf(b.shift)).localeCompare(a.date + 'MAN'.indexOf(a.shift)));
    let short = 0, over = 0;
    $('#cash-table').innerHTML = '<thead><tr><th>Date</th><th>Shift</th><th>Counted by</th><th class="num">Expected</th><th class="num">Counted</th><th class="num">Over / short</th><th>Status</th><th>Note</th></tr></thead><tbody>' +
      (list.map((c) => {
        const e = expected(c.date, c.shift), v = r2(c.counted - e);
        if (v < 0) short += v; else over += v;
        return '<tr class="' + (Math.abs(v) > tol ? 'out' : '') + '"><td>' + esc(c.date) + '</td><td>' + SHIFT[c.shift] + '</td><td>' + esc(empName(c.countedBy)) + '</td><td class="num">' + peso(e) + '</td><td class="num">' + peso(c.counted) + '</td><td class="num">' + signed(v) +
          '</td><td>' + (Math.abs(v) > tol ? '<span class="badge bad">Check</span>' : '<span class="badge ok">OK</span>') + '</td><td style="white-space:normal">' + esc(c.note || '') + '</td></tr>';
      }).join('') || '<tr><td colspan="8" class="muted">No counts yet.</td></tr>') + '</tbody>';
    $('#cash-summary').innerHTML = '<span class="badge bad">Total short ' + peso(-short) + '</span><span class="badge ok">Total over ' + peso(over) + '</span>';
    const keep = cashForm.countedBy.value;
    cashForm.countedBy.innerHTML = employees().filter((e) => e.status === 'Active' && e.position !== 'Store Crew').concat(employees().filter((e) => e.status === 'Active' && e.position === 'Store Crew'))
      .map((e) => '<option value="' + esc(e.id) + '">' + esc(e.firstName + ' ' + e.lastName + ' · ' + e.position) + '</option>').join('');
    if (keep) cashForm.countedBy.value = keep;
    renderCashResult();
  }

  /* ---------------- Expenses ---------------- */
  const expForm = $('#exp-form');
  function fillExpForm(e) {
    expForm.reset();
    expForm.category.innerHTML = (settings().categories || ['Other']).map((c) => '<option>' + esc(c) + '</option>').join('');
    expForm.id.value = e ? e.id : '';
    expForm.date.value = e ? e.date : today;
    if (e) { ['category', 'description', 'amount', 'paidTo', 'reference'].forEach((k) => { expForm[k].value = e[k] || ''; }); expForm.monthly.checked = !!e.monthly; }
    $('#exp-form-title').textContent = e ? 'Edit expense' : 'Record expense';
  }
  expForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const f = Object.fromEntries(new FormData(expForm));
    const e = { date: f.date, category: f.category, description: f.description.trim(), amount: Number(f.amount), paidTo: f.paidTo, reference: f.reference, monthly: expForm.monthly.checked };
    if (f.id) ERP.update(K.exp, f.id, e); else ERP.add(K.exp, e, 'EX');
    fillExpForm(null); renderExpenses(); renderStats();
  });
  $('#exp-cancel').addEventListener('click', () => fillExpForm(null));
  function renderExpenses() {
    const ym = $('#exp-month').value;
    const list = ERP.get(K.exp, []).filter((e) => e.date.slice(0, 7) === ym).sort((a, b) => b.date.localeCompare(a.date));
    $('#exp-table').innerHTML = '<thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Paid to</th><th class="num">Amount</th><th></th></tr></thead><tbody>' +
      (list.map((e) => '<tr><td>' + esc(e.date) + '</td><td>' + esc(e.category) + (e.monthly ? ' <span class="badge">Monthly</span>' : '') + '</td><td style="white-space:normal">' + esc(e.description) + '</td><td>' + esc(e.paidTo || '') + '</td><td class="num">' + peso(e.amount) +
        '</td><td><button class="btn btn-ghost btn-sm" data-exp-edit="' + esc(e.id) + '">Edit</button> <button class="btn btn-ghost btn-sm" data-exp-del="' + esc(e.id) + '">Delete</button></td></tr>').join('') ||
        '<tr><td colspan="6" class="muted">No expenses this month.</td></tr>') + '</tbody><tfoot><tr><td colspan="4">Total</td><td class="num">' + peso(ERP.sum(list, (e) => e.amount)) + '</td><td></td></tr></tfoot>';
    const by = {};
    list.forEach((e) => { by[e.category] = (by[e.category] || 0) + Number(e.amount); });
    const max = Math.max.apply(null, Object.values(by).concat([1]));
    $('#exp-cats').innerHTML = Object.keys(by).sort((a, b) => by[b] - by[a]).map((k) => '<div class="hbar" style="grid-template-columns:150px 1fr 90px"><span class="lbl">' + esc(k) + '</span><span class="bar"><i style="width:' + (by[k] / max * 100) + '%;background:var(--red)"></i></span><span class="val">' + peso(by[k]) + '</span></div>').join('') || '<p class="muted">Nothing yet.</p>';
  }
  $('#exp-month').addEventListener('change', renderExpenses);
  $('#exp-table').addEventListener('click', (ev) => {
    const e = ev.target.dataset.expEdit, d = ev.target.dataset.expDel;
    if (e) { fillExpForm(ERP.get(K.exp, []).find((x) => x.id === e)); expForm.scrollIntoView({ behavior: 'smooth' }); }
    if (d && window.confirm('Delete this expense?')) { ERP.remove(K.exp, d); renderExpenses(); renderStats(); }
  });

  /* ---------------- Payables ---------------- */
  function unpaid() {
    const paid = ERP.get(K.pay, []).map((p) => p.receiptId);
    return ERP.get('procurement.receipts', []).filter((r) => !paid.includes(r.id));
  }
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
  $('#ap-open').addEventListener('click', (ev) => {
    const id = ev.target.dataset.pay; if (!id) return;
    const r = ERP.get('procurement.receipts', []).find((x) => x.id === id);
    ERP.add(K.pay, { receiptId: r.id, poId: r.poId, supplierId: r.supplierId, date: today, amount: r.total, method: $('[data-m="' + id + '"]').value }, 'PAY');
    renderPayables(); renderStats();
  });

  /* ---------------- Payroll cost ---------------- */
  function renderPayroll() {
    const att = ERP.get('hr.attendance', []);
    if (!att.length) { $('#labor-weeks').innerHTML = '<tbody><tr><td class="muted">No attendance yet.</td></tr></tbody>'; }
    else {
      const first = att.map((a) => a.date).sort()[0];
      const [y, m, d] = first.split('-').map(Number);
      let mon = ERP.addDays(first, -((new Date(y, m - 1, d).getDay() + 6) % 7));
      const rows = [];
      for (; mon <= today; mon = ERP.addDays(mon, 7)) {
        const sun = ERP.addDays(mon, 6), to = sun < today ? sun : today;
        const lab = laborCost(mon, to), emp = r2(lab * (settings().employerContribPct || 0) / 100);
        const sales = SalesPOS.summarize(ERP.get('sales.transactions', []).filter((t) => t.date >= mon && t.date <= to)).net;
        rows.push('<tr><td>' + mon + ' to ' + to + '</td><td class="num">' + peso(lab) + '</td><td class="num">' + peso(emp) + '</td><td class="num"><strong>' + peso(lab + emp) + '</strong></td><td class="num">' + peso(sales) + '</td><td class="num">' + (sales ? Math.round((lab + emp) / sales * 1000) / 10 + '%' : '—') + '</td></tr>');
      }
      $('#labor-weeks').innerHTML = '<thead><tr><th>Week</th><th class="num">Gross pay</th><th class="num">Employer share</th><th class="num">Labor cost</th><th class="num">Net sales</th><th class="num">Labor % of sales</th></tr></thead><tbody>' + rows.reverse().join('') + '</tbody>';
    }
    const runs = ERP.get('hr.payrollRuns', []).slice().reverse();
    $('#labor-runs').innerHTML = '<thead><tr><th>Period</th><th>Saved</th><th class="num">Employees</th><th class="num">Gross</th><th class="num">Deductions</th><th class="num">Net (to pay)</th></tr></thead><tbody>' +
      (runs.map((r) => '<tr><td>' + esc(r.periodStart) + ' to ' + esc(r.periodEnd) + '</td><td>' + esc(new Date(r.createdAt).toLocaleString('en-PH')) + '</td><td class="num">' + r.lines.length + '</td><td class="num">' + peso(r.totals.gross) + '</td><td class="num">' + peso(r.totals.deductions) + '</td><td class="num">' + peso(r.totals.net) + '</td></tr>').join('') ||
        '<tr><td colspan="6" class="muted">HR has not saved a payroll run yet. Open HR → Payroll → Compute → Save payroll run.</td></tr>') + '</tbody>';
  }

  /* ---------------- Settings ---------------- */
  const fields = [
    ['cashFloat', 'Cash float per shift (₱)'], ['varianceTolerance', 'Over/short tolerance (₱)'], ['franchiseSharePct', 'Franchise share, % of gross profit (check)'],
    ['employerContribPct', 'Employer contributions, % of gross pay (check)'], ['mdr.GCash', 'GCash fee % (check)'], ['mdr.Maya', 'Maya fee % (check)'], ['mdr.Card', 'Card fee % (check)']
  ];
  function renderSettings() {
    const s = settings();
    const val = (k) => (k.startsWith('mdr.') ? (s.mdrPct || {})[k.slice(4)] : s[k]);
    $('#set-form').innerHTML = fields.map(([k, l]) => '<label>' + l + '<input type="number" step="any" name="' + k + '" value="' + (val(k) || 0) + '"></label>').join('') +
      '<label class="span-all">Expense categories (comma separated)<input name="categories" value="' + esc((s.categories || []).join(', ')) + '"></label>' +
      '<div class="row"><button class="btn" type="submit">Save settings</button><span class="small muted" id="set-msg"></span></div>';
  }
  $('#set-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const s = settings(); s.mdrPct = s.mdrPct || {};
    fields.forEach(([k]) => { const v = Number(ev.target[k].value); if (k.startsWith('mdr.')) s.mdrPct[k.slice(4)] = v; else s[k] = v; });
    s.categories = ev.target.categories.value.split(',').map((x) => x.trim()).filter(Boolean);
    ERP.set(K.settings, s);
    $('#set-msg').textContent = 'Saved.';
    fillExpForm(null); renderStats();
  });

  /* ---------------- Header stats ---------------- */
  function renderStats() {
    const t = pnl(today, today);
    const ap = ERP.sum(unpaid(), (r) => r.total);
    const tol = settings().varianceTolerance || 0;
    const flagged = ERP.get(K.cash, []).filter((c) => c.date >= ERP.addDays(today, -6) && Math.abs(c.counted - expected(c.date, c.shift)) > tol).length;
    $('#fin-stats').innerHTML = [['Today\'s sales', peso(t.netSales).replace(/\.\d\d$/, '')], ['Payables', peso(ap).replace(/\.\d\d$/, '')], ['Cash counts to check (7d)', flagged]]
      .map((x) => '<div class="card mini"><div class="muted small">' + x[0] + '</div><div class="stat">' + esc(x[1]) + '</div></div>').join('');
  }

  /* ---------------- Start ---------------- */
  function refresh(tab) {
    renderStats();
    if (tab === 'pnl') renderPnl();
    if (tab === 'cash') renderCash();
    if (tab === 'expenses') renderExpenses();
    if (tab === 'payables') renderPayables();
    if (tab === 'payroll') renderPayroll();
    if (tab === 'settings') renderSettings();
  }
  const [f0, t0] = presets[preset]();
  $('#pnl-from').value = f0; $('#pnl-to').value = t0;
  $('#exp-month').value = today.slice(0, 7);
  // Default cash count: the shift that just ended
  const nowT = ERP.nowTime(), curShift = ERP.shiftOf(nowT), curDate = ERP.shiftDate(today, nowT);
  const prevShift = { M: 'N', A: 'M', N: 'A' }[curShift];
  cashForm.date.value = curShift === 'M' ? ERP.addDays(curDate, -1) : curDate;
  cashForm.shift.value = prevShift;
  fillExpForm(null);
  let saved = 'pnl';
  try { saved = sessionStorage.getItem('finance.tab') || 'pnl'; } catch (e) { /* ignore */ }
  showTab($('#tab-' + saved) ? saved : 'pnl');
})();
