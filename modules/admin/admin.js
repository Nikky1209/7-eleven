/* Admin Overview: the store manager's one-page summary of every module, plus
 * account management. It only READS the other modules' data (with their own
 * rules: HR payroll, Sales summary, Finance P&L, Procurement inventory) and
 * WRITES only "admin.accounts". */
(function () {
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = ERP.esc;
  const today = ERP.isoDate();
  const r1 = (n) => Math.round(n * 10) / 10;
  const money = (n) => ERP.peso(n).replace(/\.\d\d$/, '');
  const pct = (a, b) => (b ? r1(a / b * 100) : 0);
  const me = ERP_AUTH.user();

  /* ---------------- Tabs (Overview / Accounts), kept in the URL hash ---------------- */
  function showTab() {
    const name = location.hash === '#accounts' ? 'accounts' : 'overview';
    $$('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
    $$('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === 'tab-' + name));
    $$('.app-nav nav a[data-mod], .tabbar a[data-mod]').forEach((a) => {
      const on = (a.dataset.mod === 'admin-acc') === (name === 'accounts');
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    $('#range').hidden = name !== 'overview';
    if (name === 'overview') renderOverview(); else renderAccounts();
  }
  $$('.tabs button').forEach((b) => b.addEventListener('click', () => {
    history.replaceState(null, '', b.dataset.tab === 'accounts' ? '#accounts' : location.pathname);
    showTab();
  }));
  window.addEventListener('hashchange', showTab);

  /* ---------------- Period ---------------- */
  // Full days only, like BI: today is still running.
  const RANGES = { '7 days': 7, '14 days': 14, '30 days': 30 };
  let range = '7 days';
  const period = () => { const n = RANGES[range]; return [ERP.addDays(today, -n), ERP.addDays(today, -1), n]; };
  $('#range').addEventListener('click', (ev) => { const r = ev.target.dataset.r; if (r) { range = r; renderOverview(); } });

  /* ---------------- Numbers, computed with each module's own rules ---------------- */
  function laborGross(from, to) {
    const att = ERP.get('hr.attendance', []).filter((r) => r.date >= from && r.date <= to && r.timeOut);
    const sh = ERP.get('hr.shiftTypes', []), st = ERP.get('hr.settings', {}), hol = ERP.get('hr.holidays', []);
    return ERP.get('hr.employees', []).reduce((t, e) => {
      const mine = att.filter((r) => r.employeeId === e.id);
      return mine.length ? t + HRPayroll.computePay(e, mine, sh, st, hol).gross : t;
    }, 0);
  }

  function collect(from, to, days) {
    const T = ERP.get('bi.targets', {});
    const allTx = ERP.get('sales.transactions', []);
    const tx = allTx.filter((t) => t.date >= from && t.date <= to);
    const s = SalesPOS.summarize(tx);
    const prev = SalesPOS.summarize(allTx.filter((t) => t.date >= ERP.addDays(from, -days) && t.date < from));
    const inv = ERPInventory.load();
    const items = ERPInventory.items(inv);
    const nameOf = (sku) => ((items.find((i) => i.sku === sku) || ERP.get('shared.products', []).find((p) => p.id === sku) || {}).name || sku);
    const p = FinancePnL.computePnl(Object.assign({}, inv, { from, to, expenses: ERP.get('finance.expenses', []), laborCost: laborGross(from, to), settings: ERP.get('finance.settings', {}) }));

    // Sales
    const digital = Object.keys(s.byMethod).filter((k) => k !== 'Cash');
    const attempts = ERP.sum(digital, (k) => s.byMethod[k].attempts), failed = ERP.sum(digital, (k) => s.byMethod[k].failed);
    const topProduct = Object.keys(s.byProduct).sort((a, b) => s.byProduct[b].amount - s.byProduct[a].amount)[0];
    const peakHour = s.byHour.indexOf(Math.max.apply(null, s.byHour));
    const shiftNames = { M: 'Morning', A: 'Afternoon', N: 'Night' };
    const topShift = Object.keys(s.byShift).sort((a, b) => s.byShift[b] - s.byShift[a])[0];
    const daysMet = Object.keys(s.byDate).filter((d) => s.byDate[d] >= (T.dailySales || 0)).length;

    // Manufacturing
    const batches = ERP.get('manufacturing.batches', []).filter((b) => b.date >= from && b.date <= to);
    const waste = ERP.get('manufacturing.wastage', []).filter((w) => w.date >= from && w.date <= to);
    const madeCost = ERP.sum(batches, (b) => b.qty * ERPInventory.unitCost(b.productId, inv));
    const wasteBy = {};
    waste.forEach((w) => { wasteBy[w.sku] = (wasteBy[w.sku] || 0) + w.qty * ERPInventory.unitCost(w.sku, inv); });
    const wasteCost = ERP.sum(Object.keys(wasteBy), (k) => wasteBy[k]);
    const topWaste = Object.keys(wasteBy).sort((a, b) => wasteBy[b] - wasteBy[a])[0];

    // Procurement
    const onHand = ERPInventory.onHand(inv), rules = ERP.get('procurement.stockRules', {});
    const low = Object.keys(rules).filter((k) => (onHand[k] || 0) <= rules[k].reorderPoint)
      .sort((a, b) => (onHand[a] || 0) / (rules[a].reorderPoint || 1) - (onHand[b] || 0) / (rules[b].reorderPoint || 1));
    const openPOs = ERP.get('procurement.purchaseOrders', []).filter((po) => po.status === 'Draft' || po.status === 'Sent' || po.status === 'Partially received');
    const dis = ERP.get('procurement.disasterList', []);
    const typhoon = dis.length ? Math.round(ERP.sum(dis, (d) => Math.min(100, (onHand[d.sku] || 0) / d.target * 100)) / dis.length) : 0;
    const receipts = ERP.get('procurement.receipts', []);
    const short = receipts.filter((r) => r.date >= from && r.date <= to && (r.lines || []).some((l) => l.qtyReceived < l.qtyOrdered)).length;

    // Finance
    const fs = ERP.get('finance.settings', {});
    const counts = ERP.get('finance.cashCounts', []).filter((c) => c.date >= from && c.date <= to);
    const tol = fs.varianceTolerance || 50;
    const cashRows = counts.map((c) => { const expected = FinancePnL.expectedCash(allTx, c.date, c.shift, fs.cashFloat, ERP.shiftDate); return { date: c.date, shift: c.shift, by: c.countedBy, counted: c.counted, expected, diff: c.counted - expected, off: Math.abs(c.counted - expected) > tol }; });
    const cashOff = cashRows.filter((r) => r.off).map((r) => r.diff);
    const paidIds = ERP.get('finance.payments', []).map((x) => x.receiptId);
    const unpaid = receipts.filter((r) => paidIds.indexOf(r.id) < 0);

    // HR
    const emps = ERP.get('hr.employees', []);
    const active = emps.filter((e) => e.status === 'Active');
    const staff = ERP.staffingData();
    const shortShifts = ERP.shortShifts(staff, today, ERP.addDays(today, 13));
    const nights = shortShifts.filter((x) => x.shift === 'N').length;
    const pendingLeave = ERP.get('hr.leaveRequests', []).filter((r) => r.status === 'Pending').length;
    const hrs = ERP.get('hr.settings', {});
    const ID_NAMES = [['sssNo', 'SSS'], ['philhealthNo', 'PhilHealth'], ['pagibigNo', 'Pag-IBIG'], ['tin', 'TIN']];
    const crewIssues = active.map((e) => {
      const why = [];
      const miss = ID_NAMES.filter(([k]) => k in e && !e[k]).map((x) => x[1]);
      if (miss.length) why.push('Missing ' + miss.join(', '));
      if ('healthCardExpiry' in e && (!e.healthCardExpiry || e.healthCardExpiry < today)) why.push('Health certificate ' + (e.healthCardExpiry ? 'expired ' + e.healthCardExpiry : 'missing'));
      if (hrs.minimumDailyRate && e.dailyRate < hrs.minimumDailyRate) why.push('Paid ₱' + e.dailyRate + ' a day, below ₱' + hrs.minimumDailyRate);
      return { name: e.firstName + ' ' + e.lastName, job: e.position || '', why };
    }).filter((x) => x.why.length);
    const pendingList = ERP.get('hr.leaveRequests', []).filter((r) => r.status === 'Pending').map((r) => { const e = emps.find((x) => x.id === r.employeeId); return { name: e ? e.firstName + ' ' + e.lastName : r.employeeId, start: r.start, end: r.end, type: r.type || '' }; });
    const noIds = active.filter((e) => ['sssNo', 'philhealthNo', 'pagibigNo', 'tin'].some((k) => k in e && !e[k])).length;
    const belowMin = active.filter((e) => hrs.minimumDailyRate && e.dailyRate < hrs.minimumDailyRate).length;
    const healthExp = active.filter((e) => 'healthCardExpiry' in e && (!e.healthCardExpiry || e.healthCardExpiry < today)).length;
    const att = ERP.get('hr.attendance', []).filter((r) => r.date >= from && r.date <= to);
    const shTypes = ERP.get('hr.shiftTypes', []);
    const lateCount = att.filter((r) => r.timeIn && HRPayroll.computeAttendance(r, shTypes, hrs).lateMin > 0).length;
    const applicants = ERP.get('hr.applicants', []).filter((a) => a.status === 'New' || a.status === 'Interview' || a.status === 'Offer').length;

    // BI events
    const events = ERP.get('bi.events', []).filter((e) => e.date >= from && e.date <= to);
    const normalDays = Object.keys(s.byDate).filter((d) => !events.some((e) => e.date === d));
    const normalAvg = normalDays.length ? ERP.sum(normalDays, (d) => s.byDate[d]) / normalDays.length : 0;
    const eventLoss = ERP.sum(events, (e) => Math.max(0, normalAvg - (s.byDate[e.date] || 0)));

    const disRows = dis.map((x) => ({ name: nameOf(x.sku), have: onHand[x.sku] || 0, target: x.target, pct: Math.min(100, Math.round((onHand[x.sku] || 0) / x.target * 100)) }));
    const lateRows = {};
    att.filter((r) => r.timeIn && HRPayroll.computeAttendance(r, shTypes, hrs).lateMin > 0).forEach((r) => { const e = emps.find((x) => x.id === r.employeeId); const n = e ? e.firstName + ' ' + e.lastName : r.employeeId; lateRows[n] = (lateRows[n] || 0) + 1; });
    return { T, s, prev, p, from, to, tol, cashRows, crewIssues, pendingList, disRows, lateRows, normalAvg, staffTypes: staff.shiftTypes, days, nameOf, attempts, failed, failPct: pct(failed, attempts), topProduct, peakHour, topShift, shiftNames, daysMet,
      madeCost, wasteCost, wastePct: pct(wasteCost, madeCost), topWaste, wasteBy, low, onHand, rules, openPOs, typhoon, short,
      counts, cashOff, unpaid, unpaidTotal: ERP.sum(unpaid, (r) => r.total), active, shortShifts, nights, pendingLeave, noIds, belowMin, healthExp,
      lateCount, attCount: att.length, applicants, events, eventLoss, minWage: hrs.minimumDailyRate };
  }

  /* ---------------- Overview ---------------- */
  // Plain words on purpose: this page is read by the store owner, not by each module's team.
  const MOD_INFO = {
    hr: ['Crew (HR)', 'People, shifts and pay'],
    sales: ['Sales', 'What the store sold'],
    manufacturing: ['Food prep', 'Hotdogs, siopao, rice meals ...'],
    procurement: ['Stock', 'Items on the shelf and orders'],
    finance: ['Money', 'Profit, cash drawer and bills'],
    bi: ['Targets & weather', 'Sales goals and bad-weather days']
  };
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  let showAll = false;

  function renderOverview() {
    const [from, to, days] = period();
    $('#range').innerHTML = Object.keys(RANGES).map((r) => '<button type="button" class="chip' + (r === range ? ' on' : '') + '" data-r="' + r + '">' + r + '</button>').join('');
    $('#period-note').textContent = ERP.dayLabel(from) + ' to ' + ERP.dayLabel(to);
    let d;
    try { d = collect(from, to, days); } catch (e) {
      console.error(e);
      $('#modules').innerHTML = '<div class="notice bad">Could not load the overview: ' + esc(e.message) + '</div>';
      return;
    }
    lastD = d;
    const T = d.T, when = 'in the last ' + days + ' days';
    const laborMax = T.laborPctMax || 20, wasteMax = T.wastagePctMax || 5, failMax = T.paymentFailPctMax || 3;
    const lowNames = d.low.slice(0, 3).map(d.nameOf).join(', ');

    // 1. Four big numbers
    const tiles = [
      ['Sales', money(d.s.net), 'about ' + money(d.s.net / days) + ' a day', ''],
      [d.p.net < 0 ? 'Loss' : 'Profit', money(Math.abs(d.p.net)), d.p.net < 0 ? 'the store spent more than it earned' : 'after all costs', d.p.net < 0 ? 'bad' : ''],
      ['Staff pay', r1(d.p.laborPct) + '% of sales', 'aim for ' + laborMax + '% or less', d.p.laborPct > laborMax ? 'bad' : ''],
      ['Good sales days', d.daysMet + ' of ' + days, 'days that reached ' + money(T.dailySales || 0), d.daysMet < days / 2 ? 'warn' : '']
    ];
    $('#headline').innerHTML = tiles.map((k) => '<div class="kpi ' + k[3] + '"><div class="muted small">' + k[0] + '</div><div class="stat">' + esc(k[1]) + '</div><div class="small muted">' + esc(k[2]) + '</div></div>').join('');

    // 2. Short to-do list, most urgent first
    const todo = [];
    const add = (level, mod, text) => todo.push({ level, mod, text });
    if (d.shortShifts.length) add('bad', 'hr', plural(d.shortShifts.length, 'shift', 'shifts') + ' in the next 2 weeks ' + (d.shortShifts.length === 1 ? 'does' : 'do') + ' not have enough crew' + (d.nights ? ' (' + d.nights + ' at night)' : '') + '.');
    if (d.belowMin) add('bad', 'hr', plural(d.belowMin, 'crew member is', 'crew are') + ' paid below the minimum wage of ₱' + d.minWage + ' a day.');
    if (d.noIds) add('bad', 'hr', plural(d.noIds, 'crew member is', 'crew are') + ' missing government IDs (SSS, PhilHealth, Pag-IBIG or TIN).');
    if (d.healthExp) add('bad', 'hr', plural(d.healthExp, 'health certificate is', 'health certificates are') + ' missing or expired.');
    if (d.cashOff.length) add('bad', 'finance', 'The cash drawer did not match the sales on ' + plural(d.cashOff.length, 'shift', 'shifts') + '.');
    if (d.p.net < 0) add('bad', 'finance', 'The store lost ' + money(-d.p.net) + ' ' + when + '.');
    if (d.p.laborPct > laborMax) add('warn', 'hr', 'Staff pay is ' + r1(d.p.laborPct) + '% of sales. Aim for ' + laborMax + '% or less.');
    if (d.failPct > failMax) add('warn', 'sales', r1(d.failPct) + '% of GCash, Maya and card payments failed.');
    if (d.wastePct > wasteMax) add('warn', 'manufacturing', Math.round(d.wastePct) + '% of cooked food was thrown away.');
    if (d.low.length) add('warn', 'procurement', plural(d.low.length, 'item is', 'items are') + ' running low: ' + lowNames + '.');
    if (d.typhoon < 90) add('warn', 'procurement', 'Typhoon supplies are only ' + d.typhoon + '% stocked.');
    if (d.eventLoss > 0) add('warn', 'bi', 'Bad weather or outages cost about ' + money(d.eventLoss) + ' in sales.');
    if (d.pendingLeave) add('warn', 'hr', plural(d.pendingLeave, 'time-off request is', 'time-off requests are') + ' waiting for approval.');
    const LIMIT = 5, shown = showAll ? todo : todo.slice(0, LIMIT);
    $('#insights').innerHTML = todo.length
      ? shown.map((x) => '<li class="' + x.level + ' clickable" data-area="' + x.mod + '" tabindex="0" role="button" aria-label="' + esc(x.text) + ' See details"><span>' + esc(x.text) + '</span><small>' + esc(MOD_INFO[x.mod][0]) + ' ›</small></li>').join('') +
        (todo.length > LIMIT ? '<li class="more"><button type="button" class="btn btn-sm btn-ghost" id="todo-more">' + (showAll ? 'Show less' : 'Show ' + (todo.length - LIMIT) + ' more') + '</button></li>' : '')
      : '<li class="ok"><span>Nothing to fix. Everything is on track.</span></li>';
    const more = $('#todo-more');
    if (more) more.addEventListener('click', () => { showAll = !showAll; renderOverview(); });

    // 3. One simple card per area: up to 3 numbers and one sentence
    const m = (label, value, level) => ({ label, value, level });
    const cards = {
      hr: [[m('Crew working', d.active.length), m('Shifts short of crew', d.shortShifts.length, d.shortShifts.length ? 'bad' : ''), m('Papers or pay to fix', d.noIds + d.healthExp + d.belowMin, d.noIds + d.healthExp + d.belowMin ? 'bad' : '')],
        d.shortShifts.length ? 'Add crew to the short shifts before they start.'
          : d.belowMin || d.noIds || d.healthExp ? 'Shifts are covered. Fix the missing IDs, health certificates or low pay.' : 'Shifts are covered and papers are complete.' + (d.lateCount ? ' ' + plural(d.lateCount, 'late clock-in', 'late clock-ins') + '.' : '')],
      sales: [[m('Sales', money(d.s.net)), m('Average per customer', money(d.s.avg)), m('Failed card / e-wallet', r1(d.failPct) + '%', d.failPct > failMax ? 'bad' : '')],
        d.topProduct ? 'Best seller: ' + d.nameOf(d.topProduct) + '. Busiest time: ' + ERP.t12(d.peakHour) + '.' : 'No sales yet.'],
      manufacturing: [[m('Food cooked', money(d.madeCost)), m('Thrown away', money(d.wasteCost) + ' (' + Math.round(d.wastePct) + '%)', d.wastePct > wasteMax ? 'bad' : '')],
        d.topWaste ? 'Most thrown away: ' + d.nameOf(d.topWaste) + '.' + (d.wastePct > wasteMax ? ' Cook less of it at slow hours.' : '') : 'Nothing was thrown away.'],
      procurement: [[m('Items running low', d.low.length, d.low.length ? 'warn' : ''), m('Orders on the way', d.openPOs.length), m('Typhoon supplies', d.typhoon + '%', d.typhoon < 90 ? 'warn' : '')],
        d.low.length ? 'Order soon: ' + lowNames + '.' : 'Everything is well stocked.'],
      finance: [[m(d.p.net < 0 ? 'Loss' : 'Profit', money(Math.abs(d.p.net)), d.p.net < 0 ? 'bad' : ''), m('Cash drawer mismatches', d.cashOff.length, d.cashOff.length ? 'bad' : ''), m('Owed to suppliers', money(d.unpaidTotal))],
        d.cashOff.length ? 'Check the mismatched cash counts with the cashiers.' : 'Cash counts match the sales.'],
      bi: [[m('Good sales days', d.daysMet + ' of ' + d.days, d.daysMet < d.days / 2 ? 'warn' : ''), m('Bad-weather / outage days', d.events.length), m('Sales lost', money(d.eventLoss), d.eventLoss ? 'warn' : '')],
        d.events.length ? d.events.map((e) => e.type + ' on ' + ERP.dayLabel(e.date)).join(', ') + '.' : 'No bad-weather or outage days.']
    };
    const STATUS = { bad: 'Needs action', warn: 'Keep an eye on', ok: 'All good' };
    $('#modules').innerHTML = Object.keys(cards).map((id) => {
      const [metrics, line] = cards[id];
      const level = metrics.some((x) => x.level === 'bad') ? 'bad' : metrics.some((x) => x.level === 'warn') ? 'warn' : 'ok';
      return '<article class="card mod-card ' + level + '" data-area="' + id + '" tabindex="0" role="button" aria-label="' + esc(MOD_INFO[id][0]) + ': ' + STATUS[level] + '. See details"><header>' + ERP_ICON(id) + '<h2>' + esc(MOD_INFO[id][0]) + '</h2>' +
        '<span class="badge ' + level + '">' + STATUS[level] + '</span></header>' +
        '<dl class="mod-metrics">' + metrics.map((x) => '<div><dt>' + esc(x.label) + '</dt><dd class="' + (x.level || '') + '">' + esc(String(x.value)) + '</dd></div>').join('') + '</dl>' +
        '<p class="mod-insight">' + esc(line) + '</p><span class="mod-more">See details ›</span></article>';
    }).join('');
  }

  /* ---------------- Details panel: why each card says what it says ---------------- */
  let lastD = null;
  const tbl = (head, rows, empty) => '<div class="table-wrap"><table><thead><tr>' + head.map((h, i) => '<th' + (i && /^(₱|#|%)/.test(h) ? ' class="num"' : '') + '>' + esc(h.replace(/^[₱#%]\s?/, '')) + '</th>').join('') + '</tr></thead><tbody>' +
    (rows.length ? rows.map((r) => '<tr>' + r.map((c, i) => '<td' + (i && /^(₱|#|%)/.test(head[i]) ? ' class="num"' : '') + '>' + c + '</td>').join('') + '</tr>').join('') : '<tr><td colspan="' + head.length + '" class="muted">' + esc(empty || 'Nothing to show.') + '</td></tr>') + '</tbody></table></div>';
  const sec = (title, body) => '<section class="dt-sec"><h3>' + esc(title) + '</h3>' + body + '</section>';
  const why = (items) => '<ul class="dt-why">' + items.map((x) => '<li class="' + x[0] + '">' + esc(x[1]) + '</li>').join('') + '</ul>';
  const how = (text) => '<p class="dt-how">' + esc(text) + '</p>';
  const SHIFT = { M: 'Morning', A: 'Afternoon', N: 'Night' };

  function details(area, d) {
    const T = d.T, laborMax = T.laborPctMax || 20, wasteMax = T.wastagePctMax || 5, failMax = T.paymentFailPctMax || 3;
    const okOr = (cond, bad, good) => (cond ? bad : ['ok', good]);
    if (area === 'hr') return [
      sec('Why this status', why([
        okOr(d.shortShifts.length, ['bad', plural(d.shortShifts.length, 'shift has', 'shifts have') + ' fewer crew than the minimum in the next 2 weeks.'], 'Every shift in the next 2 weeks has enough crew.'),
        okOr(d.crewIssues.length, ['bad', plural(d.crewIssues.length, 'crew member has', 'crew have') + ' missing papers or pay below minimum wage.'], 'All crew papers and pay are complete.'),
        okOr(d.p.laborPct > laborMax, ['warn', 'Staff pay is ' + r1(d.p.laborPct) + '% of sales, above the ' + laborMax + '% goal.'], 'Staff pay is within the ' + laborMax + '% goal.'),
        okOr(d.pendingList.length, ['warn', plural(d.pendingList.length, 'time-off request is', 'time-off requests are') + ' waiting.'], 'No time-off requests waiting.')])),
      sec('Shifts short of crew', tbl(['Day', 'Shift', '# Crew on roster', '# Needed'], d.shortShifts.map((x) => [esc(ERP.dayLabel(x.date)), SHIFT[x.shift] || x.shift, x.have, x.need]), 'No short shifts.')),
      sec('Crew papers or pay to fix', tbl(['Name', 'Job', 'What to fix'], d.crewIssues.map((x) => [esc(x.name), esc(x.job), esc(x.why.join('; '))]), 'Nothing to fix.')),
      sec('Late clock-ins', tbl(['Name', '# Times late'], Object.keys(d.lateRows).sort((a, b) => d.lateRows[b] - d.lateRows[a]).map((n) => [esc(n), d.lateRows[n]]), 'No one was late.')),
      d.pendingList.length ? sec('Time off waiting for approval', tbl(['Name', 'From', 'To'], d.pendingList.map((x) => [esc(x.name), esc(ERP.dayLabel(x.start)), esc(ERP.dayLabel(x.end))]))) : '',
      how('Short shifts compare the HR roster with the minimum crew per shift, minus anyone on approved leave. Staff pay is the pay earned from clock-in records plus the employer share of SSS, PhilHealth and Pag-IBIG, divided by sales.')
    ].join('');

    if (area === 'sales') {
      const top = Object.keys(d.s.byProduct).sort((a, b) => d.s.byProduct[b].amount - d.s.byProduct[a].amount).slice(0, 5);
      const methods = Object.keys(d.s.byMethod);
      return [
        sec('Why this status', why([
          okOr(d.failPct > failMax, ['bad', r1(d.failPct) + '% of GCash, Maya and card payments failed. The limit is ' + failMax + '%.'], 'Cashless payments failed only ' + r1(d.failPct) + '% of the time.'),
          ['ok', d.s.count + ' customers paid, spending ' + money(d.s.avg) + ' each on average.']])),
        sec('Payments by type', tbl(['Type', '# Tries', '# Failed', '% Failed', '₱ Amount'], methods.map((k) => { const x = d.s.byMethod[k], f = x.attempts ? r1(x.failed / x.attempts * 100) : 0; return [esc(k), x.attempts, x.failed, f > failMax && k !== 'Cash' ? '<span class="badge bad">' + f + '%</span>' : f + '%', money(x.amount)]; }))),
        sec('Top 5 products', tbl(['Product', '# Sold', '₱ Sales'], top.map((id) => [esc(d.nameOf(id)), d.s.byProduct[id].qty, money(d.s.byProduct[id].amount)]))),
        sec('Sales by shift', tbl(['Shift', '₱ Sales'], ['M', 'A', 'N'].map((k) => [SHIFT[k], money(d.s.byShift[k] || 0)]))),
        how('Only paid sales count. A failed payment is a GCash, Maya or card payment that did not go through; the customer may have paid another way after.')
      ].join('');
    }

    if (area === 'manufacturing') return [
      sec('Why this status', why([okOr(d.wastePct > wasteMax, ['bad', r1(d.wastePct) + '% of the food cooked was thrown away. The goal is ' + wasteMax + '% or less.'], r1(d.wastePct) + '% of food cooked was thrown away, within the ' + wasteMax + '% goal.')])),
      sec('Thrown away, by item', tbl(['Item', '₱ Cost', '% Of all waste'], Object.keys(d.wasteBy).sort((a, b) => d.wasteBy[b] - d.wasteBy[a]).map((k) => [esc(d.nameOf(k)), money(d.wasteBy[k]), Math.round(d.wasteBy[k] / (d.wasteCost || 1) * 100) + '%']), 'Nothing was thrown away.')),
      how('Food cooked and thrown away are both counted at ingredient cost. Waste % = cost thrown away ÷ cost of all food cooked.')
    ].join('');

    if (area === 'procurement') return [
      sec('Why this status', why([
        okOr(d.low.length, ['warn', plural(d.low.length, 'item is', 'items are') + ' at or below the level where we should reorder.'], 'All items are above their reorder level.'),
        okOr(d.typhoon < 90, ['warn', 'Typhoon supplies are ' + d.typhoon + '% of the target. Aim for 90% or more.'], 'Typhoon supplies are ready.'),
        okOr(d.short, ['warn', plural(d.short, 'delivery was', 'deliveries were') + ' short.'], 'All deliveries arrived complete.')])),
      sec('Items running low', tbl(['Item', '# On hand', '# Reorder at', '# Order'], d.low.map((k) => [esc(d.nameOf(k)), r1(d.onHand[k] || 0), d.rules[k].reorderPoint, d.rules[k].reorderQty]), 'Nothing is low.')),
      sec('Typhoon supplies', tbl(['Item', '# On hand', '# Target', '% Ready'], d.disRows.map((x) => [esc(x.name), r1(x.have), x.target, x.pct < 60 ? '<span class="badge bad">' + x.pct + '%</span>' : x.pct + '%']))),
      sec('Orders on the way', tbl(['Order', 'Status', 'Expected'], d.openPOs.map((po) => [esc(po.id), esc(po.status), esc(ERP.dayLabel(po.expectedDate))]), 'No open orders.')),
      how('Stock on hand is worked out from the opening count, deliveries, sales, food prep and waste. The reorder level covers the usual sales until the next delivery arrives.')
    ].join('');

    if (area === 'finance') {
      const p = d.p;
      const line = (label, v, cls) => [esc(label), '<span class="' + (cls || '') + '">' + money(v) + '</span>'];
      return [
        sec('Why this status', why([
          okOr(p.net < 0, ['bad', 'The store spent ' + money(-p.net) + ' more than it earned.'], 'The store made ' + money(p.net) + ' profit.'),
          okOr(d.cashOff.length, ['bad', 'The cash drawer was off by more than ₱' + d.tol + ' on ' + plural(d.cashOff.length, 'shift', 'shifts') + '.'], 'Every cash count matched within ₱' + d.tol + '.')])),
        sec('Where the money went', tbl(['', '₱ Amount'], [
          line('Sales', p.netSales), line('− Cost of the goods sold', -p.cogs), line('− Franchise share', -p.franchise), line('− Staff pay (with SSS, PhilHealth, Pag-IBIG)', -(p.labor + p.employer)),
          line('− Food thrown away', -p.wastage), line('− Card and e-wallet fees', -p.paymentFees), line('− Bills (rent, power, water ...)', -p.otherExpenses), ['<strong>' + (p.net < 0 ? 'Loss' : 'Profit') + '</strong>', '<strong class="' + (p.net < 0 ? 'neg' : '') + '">' + money(p.net) + '</strong>']])),
        sec('Cash drawer counts', tbl(['Day', 'Shift', 'Counted by', '₱ Expected', '₱ Counted', '₱ Difference'], d.cashRows.filter((r) => r.off).map((r) => [esc(ERP.dayLabel(r.date)), SHIFT[r.shift] || r.shift, esc(r.by || ''), money(r.expected), money(r.counted), '<span class="badge bad">' + ERP.peso(r.diff) + '</span>']), 'All ' + d.cashRows.length + ' counts matched.')),
        sec('Owed to suppliers', tbl(['Delivery', 'Date', '₱ Amount'], d.unpaid.map((r) => [esc(r.id), esc(ERP.dayLabel(r.date)), money(r.total)]), 'Nothing owed.')),
        how('Expected cash = the starting float + cash sales on that shift. Monthly bills are split across the days in this period.')
      ].join('');
    }

    // bi
    const days = []; for (let x = d.from; x <= d.to; x = ERP.addDays(x, 1)) days.push(x);
    const evOn = (x) => d.events.filter((e) => e.date === x).map((e) => e.type).join(', ');
    return [
      sec('Why this status', why([
        okOr(d.daysMet < d.days / 2, ['warn', 'Only ' + d.daysMet + ' of ' + d.days + ' days reached the ' + money(T.dailySales || 0) + ' sales goal.'], d.daysMet + ' of ' + d.days + ' days reached the sales goal.'),
        okOr(d.eventLoss, ['warn', 'Bad weather or outages cost about ' + money(d.eventLoss) + ' in sales.'], 'No sales lost to bad weather or outages.')])),
      sec('Sales each day', tbl(['Day', '₱ Sales', 'Goal met?', 'Event'], days.map((x) => { const v = d.s.byDate[x] || 0; return [esc(ERP.dayLabel(x)), money(v), v >= (T.dailySales || 0) ? '<span class="badge ok">Yes</span>' : '<span class="badge warn">No</span>', esc(evOn(x))]; }))),
      how('Sales lost = a normal day\'s average sales (' + money(d.normalAvg) + ') minus the sales on each bad-weather or outage day.')
    ].join('');
  }

  function openDetails(area) {
    if (!lastD) return;
    const dlg = $('#detail');
    $('#detail-title').innerHTML = ERP_ICON(area) + esc(MOD_INFO[area][0]);
    $('#detail-sub').textContent = MOD_INFO[area][1] + ' · ' + ERP.dayLabel(lastD.from) + ' to ' + ERP.dayLabel(lastD.to);
    let html;
    try { html = details(area, lastD); } catch (e) { console.error(e); html = '<div class="notice bad">Could not load the details: ' + esc(e.message) + '</div>'; }
    $('#detail-body').innerHTML = html;
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    $('#detail-body').scrollTop = 0;
  }
  $('#detail-close').addEventListener('click', () => $('#detail').close());
  $('#detail').addEventListener('click', (ev) => { if (ev.target === ev.currentTarget) ev.currentTarget.close(); }); // click outside
  const pick = (ev) => { const el = ev.target.closest('[data-area]'); if (el && !ev.target.closest('#todo-more')) openDetails(el.dataset.area); };
  $('#modules').addEventListener('click', pick);
  $('#insights').addEventListener('click', pick);
  [$('#modules'), $('#insights')].forEach((host) => host.addEventListener('keydown', (ev) => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.dataset.area) { ev.preventDefault(); openDetails(ev.target.dataset.area); } }));

  /* ---------------- Accounts ---------------- */
  const KEY = 'admin.accounts';
  const ROLES = [['admin', 'Admin (this page)'], ['hr', 'HR'], ['sales', 'Sales'], ['manufacturing', 'Manufacturing'], ['procurement', 'Procurement'], ['finance', 'Finance'], ['bi', 'BI']];
  const roleName = (r) => (ROLES.find((x) => x[0] === r) || [r, r])[1];
  const list = () => ERP.get(KEY, ERP_STAFF_ACCOUNTS());
  const activeAdmins = (accs) => accs.filter((a) => a.role === 'admin' && a.active !== false);
  let editing = null; // username being edited, or null for a new account

  $('#acc-role').innerHTML = ROLES.map((r) => '<option value="' + r[0] + '">' + esc(r[1]) + '</option>').join('');

  function openForm(acc) {
    const f = $('#acc-form');
    editing = acc ? acc.username : null;
    f.hidden = false;
    f.reset();
    $('#acc-error').textContent = '';
    $('#acc-form-title').textContent = acc ? 'Edit ' + acc.name : 'New account';
    $('#pw-label').textContent = acc ? 'New password (leave blank to keep)' : 'Password';
    f.password.required = !acc;
    f.username.readOnly = !!acc;
    $('#acc-form-hint').textContent = acc ? 'The username stays the same. If you set a new password, tell the person yourself.' : 'This person will only see the area you pick.';
    if (acc) { f.name.value = acc.name; f.username.value = acc.username; f.role.value = acc.role; }
    f.name.focus();
  }
  $('#acc-new').addEventListener('click', () => openForm(null));
  $('#acc-cancel').addEventListener('click', () => { $('#acc-form').hidden = true; editing = null; });

  $('#acc-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const f = ev.target, err = $('#acc-error');
    const accs = list();
    const name = f.name.value.trim(), username = f.username.value.trim().toLowerCase(), role = f.role.value, password = f.password.value;
    if (!name) { err.textContent = 'Enter a name.'; return; }
    if (!editing) {
      if (!/^[a-z0-9._-]+$/.test(username)) { err.textContent = 'Use only small letters, numbers, dots, dashes or underscores in the username.'; return; }
      if (/^e\d+$/.test(username)) { err.textContent = 'Names like "e004" are saved for crew employee IDs. Pick another.'; return; }
      if (accs.some((a) => a.username === username)) { err.textContent = 'That username is already taken.'; return; }
    }
    if (password && password.length < 6) { err.textContent = 'Password must be at least 6 characters.'; return; }
    if (editing) {
      const cur = accs.find((a) => a.username === editing);
      if (cur.role === 'admin' && role !== 'admin' && activeAdmins(accs).length <= 1 && cur.active !== false) { err.textContent = 'There must always be at least one admin.'; return; }
      if (editing === me.username && role !== 'admin') { err.textContent = 'You cannot remove admin from your own account.'; return; }
      ERP.set(KEY, accs.map((a) => (a.username === editing ? Object.assign({}, a, { name, role }, password ? { password } : {}) : a)));
    } else {
      ERP.set(KEY, accs.concat([{ username, password, role, name, active: true, createdAt: today }]));
    }
    f.hidden = true;
    editing = null;
    renderAccounts();
  });

  $('#acc-table').addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-act]');
    if (!b) return;
    const accs = list(), acc = accs.find((a) => a.username === b.dataset.u);
    if (!acc) return;
    const lastAdmin = acc.role === 'admin' && acc.active !== false && activeAdmins(accs).length <= 1;
    if (b.dataset.act === 'edit') return openForm(acc);
    if (b.dataset.act === 'toggle') {
      if (acc.active !== false && (acc.username === me.username || lastAdmin)) { window.alert(acc.username === me.username ? 'You cannot turn off your own account.' : 'There must always be at least one admin.'); return; }
      ERP.set(KEY, accs.map((a) => (a.username === acc.username ? Object.assign({}, a, { active: a.active === false }) : a)));
    }
    if (b.dataset.act === 'delete') {
      if (acc.username === me.username || lastAdmin) { window.alert(acc.username === me.username ? 'You cannot delete your own account.' : 'There must always be at least one admin.'); return; }
      if (!window.confirm('Delete the account "' + acc.username + '" (' + acc.name + ')? They will not be able to log in anymore.')) return;
      ERP.set(KEY, accs.filter((a) => a.username !== acc.username));
    }
    renderAccounts();
  });

  function renderAccounts() {
    const accs = list().slice().sort((a, b) => (a.role === 'admin' ? -1 : b.role === 'admin' ? 1 : a.role.localeCompare(b.role)) || a.username.localeCompare(b.username));
    $('#acc-table').innerHTML = '<thead><tr><th>Name</th><th>Username</th><th>Can open</th><th>Status</th><th></th></tr></thead><tbody>' +
      accs.map((a) => {
        const on = a.active !== false;
        return '<tr><td>' + esc(a.name) + (a.username === me.username ? ' <span class="small muted">(you)</span>' : '') + '</td><td>' + esc(a.username) + '</td><td>' + esc(roleName(a.role)) + '</td>' +
          '<td><span class="badge ' + (on ? 'ok' : 'bad') + '">' + (on ? 'Can log in' : 'Turned off') + '</span></td>' +
          '<td><div class="acc-actions"><button class="btn btn-sm btn-ghost" data-act="edit" data-u="' + esc(a.username) + '">Edit</button>' +
          '<button class="btn btn-sm btn-ghost" data-act="toggle" data-u="' + esc(a.username) + '">' + (on ? 'Turn off' : 'Turn on') + '</button>' +
          '<button class="btn btn-sm btn-danger" data-act="delete" data-u="' + esc(a.username) + '">Delete</button></div></td></tr>';
      }).join('') + '</tbody>';

    const emps = ERP.get('hr.employees', []).slice().sort((a, b) => a.id.localeCompare(b.id));
    $('#crew-table').innerHTML = '<thead><tr><th>Employee ID</th><th>Name</th><th>Job</th><th>Can log in</th></tr></thead><tbody>' +
      (emps.map((e) => {
        const can = (e.status === 'Active' || e.status === 'Pre-hire') && !!e.pin;
        return '<tr><td>' + esc(e.id) + '</td><td>' + esc(e.firstName + ' ' + e.lastName) + '</td><td>' + esc(e.position || '') + '</td>' +
          '<td><span class="badge ' + (can ? 'ok' : 'bad') + '">' + (can ? 'Yes' : 'No') + '</span></td></tr>';
      }).join('') || '<tr><td colspan="4" class="muted">No employees.</td></tr>') + '</tbody>';
  }

  showTab();
})();
