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
  const RANGES = { 'Last 7 days': 7, 'Last 14 days': 14, 'Last 30 days': 30 };
  let range = 'Last 7 days';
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
    const cashOff = counts.map((c) => c.counted - FinancePnL.expectedCash(allTx, c.date, c.shift, fs.cashFloat, ERP.shiftDate))
      .filter((v) => Math.abs(v) > (fs.varianceTolerance || 50));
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

    return { T, s, prev, p, days, nameOf, attempts, failed, failPct: pct(failed, attempts), topProduct, peakHour, topShift, shiftNames, daysMet,
      madeCost, wasteCost, wastePct: pct(wasteCost, madeCost), topWaste, wasteBy, low, onHand, rules, openPOs, typhoon, short,
      counts, cashOff, unpaid, unpaidTotal: ERP.sum(unpaid, (r) => r.total), active, shortShifts, nights, pendingLeave, noIds, belowMin, healthExp,
      lateCount, attCount: att.length, applicants, events, eventLoss, minWage: hrs.minimumDailyRate };
  }

  /* ---------------- Overview ---------------- */
  const MOD_INFO = {
    hr: ['Human Resources', 'Crew, roster, attendance, payroll, compliance'],
    sales: ['Sales', 'Point of sale and payments'],
    manufacturing: ['Manufacturing', 'In-store food preparation'],
    procurement: ['Procurement', 'Stock, orders and deliveries'],
    finance: ['Finance', 'Cash counts, bills and profit'],
    bi: ['Business Intelligence', 'Targets and outside events']
  };

  function renderOverview() {
    const [from, to, days] = period();
    $('#range').innerHTML = Object.keys(RANGES).map((r) => '<button type="button" class="chip' + (r === range ? ' on' : '') + '" data-r="' + r + '">' + r + '</button>').join('');
    $('#period-note').textContent = 'The most useful numbers from every module · ' + ERP.dayLabel(from) + ' to ' + ERP.dayLabel(to);
    let d;
    try { d = collect(from, to, days); } catch (e) {
      console.error(e);
      $('#modules').innerHTML = '<div class="notice bad">Could not compute the overview: ' + esc(e.message) + '</div>';
      return;
    }
    // Compare with the period before only when the sample data covers all of it
    const canCompare = Object.keys(d.prev.byDate).length >= days;
    const T = d.T, change = canCompare && d.prev.net ? r1((d.s.net - d.prev.net) / d.prev.net * 100) : 0;
    const vsBefore = canCompare ? (change >= 0 ? '▲ ' : '▼ ') + Math.abs(change) + '% vs the ' + days + ' days before' : 'avg ' + money(d.s.net / days) + ' a day';
    const laborMax = T.laborPctMax || 20, wasteMax = T.wastagePctMax || 5, failMax = T.paymentFailPctMax || 3;

    // Headline: is the store doing well?
    const tiles = [
      ['Net sales', money(d.s.net), vsBefore, change < -5 ? 'warn' : ''],
      ['Net income', money(d.p.net), d.p.netPct + '% of sales · gross margin ' + d.p.grossPct + '%', d.p.net < 0 ? 'bad' : ''],
      ['Labor cost', d.p.laborPct + '%', 'of sales · target ≤ ' + laborMax + '%', d.p.laborPct > laborMax ? 'bad' : ''],
      ['Days on sales target', d.daysMet + ' of ' + days, 'target ' + money(T.dailySales || 0) + ' a day', d.daysMet < days / 2 ? 'warn' : '']
    ];
    $('#headline').innerHTML = tiles.map((k) => '<div class="kpi ' + k[3] + '"><div class="muted small">' + k[0] + '</div><div class="stat">' + esc(k[1]) + '</div><div class="small muted">' + esc(k[2]) + '</div></div>').join('');

    // Top insights across the store, most urgent first
    const ins = [];
    const add = (level, text) => ins.push({ level, text });
    if (d.shortShifts.length) add('bad', d.shortShifts.length + ' shift(s) in the next 14 days are below the minimum crew' + (d.nights ? ', ' + d.nights + ' of them at night (robbery risk)' : '') + '. First: ' + ERP.shortText(d.shortShifts[0], ERP.staffingData().shiftTypes, false) + '.');
    if (d.belowMin) add('bad', d.belowMin + ' active crew are paid below the ₱' + d.minWage + ' Cebu minimum wage.');
    if (d.noIds || d.healthExp) add('bad', 'Compliance: ' + [d.noIds ? d.noIds + ' crew missing government IDs' : '', d.healthExp ? d.healthExp + ' health certificate(s) missing or expired' : ''].filter(Boolean).join(', ') + '.');
    if (d.cashOff.length) add('bad', d.cashOff.length + ' of ' + d.counts.length + ' shift cash counts were over or short beyond the ₱' + (ERP.get('finance.settings', {}).varianceTolerance || 50) + ' tolerance.');
    if (d.p.net < 0) add('bad', 'The store lost ' + money(-d.p.net) + ' in this period after labor, wastage, fees and bills.');
    if (d.p.laborPct > laborMax) add('warn', 'Labor is ' + d.p.laborPct + '% of sales, above the ' + laborMax + '% target. Check the roster against the busiest hours.');
    if (d.failPct > failMax) add('warn', 'Cashless payments failed ' + d.failPct + '% of the time (' + d.failed + ' of ' + d.attempts + '), above the ' + failMax + '% limit.');
    if (d.wastePct > wasteMax) add('warn', 'Food wastage is ' + d.wastePct + '% of what was cooked (' + money(d.wasteCost) + '), above the ' + wasteMax + '% target' + (d.topWaste ? '; most is ' + d.nameOf(d.topWaste) : '') + '.');
    if (d.low.length) add('warn', d.low.length + ' item(s) are at or below the reorder point, lowest: ' + d.low.slice(0, 3).map(d.nameOf).join(', ') + '.');
    if (d.typhoon < 90) add('warn', 'Typhoon-ready stock is at ' + d.typhoon + '% of target.');
    if (d.eventLoss > 0) add('warn', d.events.length + ' event day(s) (' + d.events.map((e) => e.type).join(', ') + ') cost about ' + money(d.eventLoss) + ' in sales versus a normal day.');
    if (d.pendingLeave) add('warn', d.pendingLeave + ' time-off request(s) waiting for HR approval.');
    if (!ins.length) add('ok', 'Nothing urgent. Every module is within its targets.');
    $('#insights').innerHTML = ins.map((x) => '<li class="' + x.level + '">' + esc(x.text) + '</li>').join('');

    // One card per module: the few numbers that matter, one plain-language insight and its open alerts
    const alerts = (window.ERP_ALL_ALERTS ? ERP_ALL_ALERTS() : []);
    const m = (label, value, sub, level) => ({ label, value, sub, level });
    const cards = {
      hr: {
        metrics: [m('Active crew', d.active.length, d.applicants + ' applicant(s) in hiring'), m('Short shifts', d.shortShifts.length, 'next 14 days', d.shortShifts.length ? 'bad' : ''),
          m('Labor cost', d.p.laborPct + '%', 'of sales', d.p.laborPct > laborMax ? 'bad' : ''), m('Late punches', d.lateCount, 'of ' + d.attCount + ' time records', d.lateCount ? 'warn' : '')],
        insight: d.shortShifts.length ? ['bad', 'Staffing is the main risk: ' + d.shortShifts.length + ' shift(s) will run short unless someone is added to the roster.']
          : d.belowMin || d.noIds || d.healthExp ? ['bad', 'Fix compliance gaps before an inspection: missing IDs, health certificates or pay below minimum.']
          : ['ok', 'Every shift meets its minimum crew and records are complete.']
      },
      sales: {
        metrics: [m('Net sales', money(d.s.net), 'avg ' + money(d.s.net / d.days) + ' a day'), m('Average basket', ERP.peso(d.s.avg), d.s.count + ' transactions'),
          m('Payment failures', d.failPct + '%', d.failed + ' e-wallet / card', d.failPct > failMax ? 'bad' : ''), m('Busiest', ERP.t12(d.peakHour), (d.shiftNames[d.topShift] || '') + ' shift sells most')],
        insight: d.topProduct ? [change < -5 ? 'warn' : 'ok', 'Best seller: ' + d.nameOf(d.topProduct) + ' (' + money(d.s.byProduct[d.topProduct].amount) + ').' + (canCompare ? ' Sales are ' + (change >= 0 ? 'up ' : 'down ') + Math.abs(change) + '% on the previous period.' : '')] : ['warn', 'No sales recorded in this period.']
      },
      manufacturing: {
        metrics: [m('Food cooked', money(d.madeCost), 'at cost'), m('Wastage', d.wastePct + '%', money(d.wasteCost) + ' thrown away', d.wastePct > wasteMax ? 'bad' : ''),
          m('Most wasted', d.topWaste ? d.nameOf(d.topWaste) : '—', d.topWaste ? money(d.wasteBy[d.topWaste]) : ''), m('Target', '≤ ' + wasteMax + '%', 'of food cooked')],
        insight: d.wastePct > wasteMax ? ['warn', 'Cook smaller batches of ' + (d.topWaste ? d.nameOf(d.topWaste) : 'the most wasted items') + ' at slow hours to bring wastage under ' + wasteMax + '%.'] : ['ok', 'Wastage is within target.']
      },
      procurement: {
        metrics: [m('To reorder', d.low.length, 'at or below reorder point', d.low.length ? 'warn' : ''), m('Open orders', d.openPOs.length, 'draft, sent or partly received'),
          m('Typhoon-ready', d.typhoon + '%', 'of target stock', d.typhoon < 90 ? 'warn' : ''), m('Short deliveries', d.short, 'in this period', d.short ? 'warn' : '')],
        insight: d.low.length ? ['warn', 'Order soon: ' + d.low.slice(0, 3).map((k) => d.nameOf(k) + ' (' + r1(d.onHand[k] || 0) + ' left)').join(', ') + '.'] : ['ok', 'All items are above their reorder points.']
      },
      finance: {
        metrics: [m('Net income', money(d.p.net), d.p.netPct + '% of sales', d.p.net < 0 ? 'bad' : ''), m('Gross margin', d.p.grossPct + '%', 'after cost of goods'),
          m('Cash over / short', d.cashOff.length, 'of ' + d.counts.length + ' shift counts', d.cashOff.length ? 'bad' : ''), m('Unpaid suppliers', money(d.unpaidTotal), d.unpaid.length + ' delivery(ies)')],
        insight: d.cashOff.length ? ['bad', 'Net cash difference ' + ERP.peso(ERP.sum(d.cashOff, (v) => v)) + ' across flagged shifts. Review those counts with the cashiers.'] : ['ok', 'Shift cash counts match the sales.']
      },
      bi: {
        metrics: [m('Sales target met', d.daysMet + ' / ' + d.days, 'days', d.daysMet < d.days / 2 ? 'warn' : ''), m('Labor vs target', d.p.laborPct + '% / ' + laborMax + '%', '', d.p.laborPct > laborMax ? 'bad' : ''),
          m('Events logged', d.events.length, 'rain, typhoon, outage ...'), m('Sales lost to events', money(d.eventLoss), 'vs a normal day', d.eventLoss ? 'warn' : '')],
        insight: d.events.length ? ['warn', 'Outside events this period: ' + d.events.map((e) => e.type + ' on ' + ERP.dayLabel(e.date)).join(', ') + '.'] : ['ok', 'No rain, typhoon or outage days logged in this period.']
      }
    };
    $('#modules').innerHTML = Object.keys(cards).map((id) => {
      const c = cards[id], mine = alerts.filter((a) => a.mod === id);
      const bad = mine.filter((a) => a.level === 'bad').length;
      return '<article class="card mod-card"><header>' + ERP_ICON(id) + '<h2>' + esc(MOD_INFO[id][0]) + '<small>' + esc(MOD_INFO[id][1]) + '</small></h2>' +
        (mine.length ? '<span class="badge ' + (bad ? 'bad' : 'warn') + '">' + mine.length + ' to check</span>' : '<span class="badge ok">All good</span>') + '</header>' +
        '<dl class="mod-metrics">' + c.metrics.map((x) => '<div><dt>' + esc(x.label) + '</dt><dd class="' + (x.level || '') + '">' + esc(String(x.value)) + (x.sub ? '<small>' + esc(x.sub) + '</small>' : '') + '</dd></div>').join('') + '</dl>' +
        '<p class="mod-insight ' + c.insight[0] + '">' + esc(c.insight[1]) + '</p>' +
        (mine.length ? '<ul class="mod-alerts">' + mine.slice().sort((a, b) => (a.level === b.level ? 0 : a.level === 'bad' ? -1 : 1)).slice(0, 3).map((a) => '<li>' + esc(a.text) + '</li>').join('') +
          (mine.length > 3 ? '<li class="muted">and ' + (mine.length - 3) + ' more</li>' : '') + '</ul>' : '') +
        '</article>';
    }).join('');
  }

  /* ---------------- Accounts ---------------- */
  const KEY = 'admin.accounts';
  const ROLES = [['admin', 'Admin (overview + accounts)'], ['hr', 'HR'], ['sales', 'Sales'], ['manufacturing', 'Manufacturing'], ['procurement', 'Procurement'], ['finance', 'Finance'], ['bi', 'BI']];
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
    $('#acc-form-hint').textContent = acc ? 'The username cannot change. Give the new password to the person directly.' : 'Pick the module this person works in. They will only see that module.';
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
      if (!/^[a-z0-9._-]+$/.test(username)) { err.textContent = 'Username: lowercase letters, numbers, dot, dash or underscore only.'; return; }
      if (/^e\d+$/.test(username)) { err.textContent = 'Usernames like "e004" are kept for crew employee IDs.'; return; }
      if (accs.some((a) => a.username === username)) { err.textContent = 'That username is already taken.'; return; }
    }
    if (password && password.length < 6) { err.textContent = 'Password must be at least 6 characters.'; return; }
    if (editing) {
      const cur = accs.find((a) => a.username === editing);
      if (cur.role === 'admin' && role !== 'admin' && activeAdmins(accs).length <= 1 && cur.active !== false) { err.textContent = 'Keep at least one active admin account.'; return; }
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
      if (acc.active !== false && (acc.username === me.username || lastAdmin)) { window.alert(acc.username === me.username ? 'You cannot disable your own account.' : 'Keep at least one active admin account.'); return; }
      ERP.set(KEY, accs.map((a) => (a.username === acc.username ? Object.assign({}, a, { active: a.active === false }) : a)));
    }
    if (b.dataset.act === 'delete') {
      if (acc.username === me.username || lastAdmin) { window.alert(acc.username === me.username ? 'You cannot delete your own account.' : 'Keep at least one active admin account.'); return; }
      if (!window.confirm('Delete the account "' + acc.username + '" (' + acc.name + ')? They will be logged out and cannot sign in again.')) return;
      ERP.set(KEY, accs.filter((a) => a.username !== acc.username));
    }
    renderAccounts();
  });

  function renderAccounts() {
    const accs = list().slice().sort((a, b) => (a.role === 'admin' ? -1 : b.role === 'admin' ? 1 : a.role.localeCompare(b.role)) || a.username.localeCompare(b.username));
    $('#acc-table').innerHTML = '<thead><tr><th>Name</th><th>Username</th><th>Access</th><th>Status</th><th></th></tr></thead><tbody>' +
      accs.map((a) => {
        const on = a.active !== false;
        return '<tr><td>' + esc(a.name) + (a.username === me.username ? ' <span class="small muted">(you)</span>' : '') + '</td><td>' + esc(a.username) + '</td><td>' + esc(roleName(a.role)) + '</td>' +
          '<td><span class="badge ' + (on ? 'ok' : 'bad') + '">' + (on ? 'Active' : 'Disabled') + '</span></td>' +
          '<td><div class="acc-actions"><button class="btn btn-sm btn-ghost" data-act="edit" data-u="' + esc(a.username) + '">Edit</button>' +
          '<button class="btn btn-sm btn-ghost" data-act="toggle" data-u="' + esc(a.username) + '">' + (on ? 'Disable' : 'Enable') + '</button>' +
          '<button class="btn btn-sm btn-danger" data-act="delete" data-u="' + esc(a.username) + '">Delete</button></div></td></tr>';
      }).join('') + '</tbody>';

    const emps = ERP.get('hr.employees', []).slice().sort((a, b) => a.id.localeCompare(b.id));
    $('#crew-table').innerHTML = '<thead><tr><th>Employee ID</th><th>Name</th><th>Position</th><th>Status</th><th>Can sign in</th></tr></thead><tbody>' +
      (emps.map((e) => {
        const can = (e.status === 'Active' || e.status === 'Pre-hire') && !!e.pin;
        return '<tr><td>' + esc(e.id) + '</td><td>' + esc(e.firstName + ' ' + e.lastName) + '</td><td>' + esc(e.position || '') + '</td><td>' + esc(e.status) + '</td>' +
          '<td><span class="badge ' + (can ? 'ok' : 'bad') + '">' + (can ? 'Yes' : 'No') + '</span></td></tr>';
      }).join('') || '<tr><td colspan="5" class="muted">No employees.</td></tr>') + '</tbody>';
  }

  showTab();
})();
