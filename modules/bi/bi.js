/* Business Intelligence module page logic (Galing-galing Group).
 * Reads every module; writes only "bi.events" and "bi.targets".
 * Charts are drawn by charts.js.
 *
 * Pages: Home (dash) shows the key part of every other page in small form,
 *        Sales, Costs & waste, Operations, Weather & outages, Targets.
 */
(function () {
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = ERP.esc, peso = ERP.peso;
  const K = { events: 'bi.events', targets: 'bi.targets' };
  const today = ERP.isoDate();
  const r1 = (n) => Math.round(n * 10) / 10;
  const short = (n) => '₱' + (Math.abs(n) >= 1000 ? r1(n / 1000) + 'k' : Math.round(n));
  const targets = () => ERP.get(K.targets, {});
  const products = () => ERP.get('shared.products', []);
  const product = (id) => products().find((p) => p.id === id) || { name: id };
  const dayLabel = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' }); };
  const SHIFT = { M: 'Morning', A: 'Afternoon', N: 'Night' };

  /* ---------------- Tabs ---------------- */
  let tab = 'dash'; // 'dash' is the Home page

  /* Home draws small versions of other pages' charts into elements with an "h-" id
     (h-ch-daily, h-tb-stock ...). On the full pages the plain id is used.
     Elements that do not exist on the current page are skipped. */
  const isHome = () => tab === 'dash';
  const q = (id) => $('#' + (isHome() ? 'h-' : '') + id);
  const bars = (id, rows, o) => { const h = q(id); if (h) BICharts.bars(h, rows, o); };
  const html = (id, s) => { const h = q(id); if (h) h.innerHTML = s; };

  function showTab(name) {
    tab = name;
    $$('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
    $$('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === 'tab-' + name));
    try { sessionStorage.setItem('bi.tab', name); } catch (e) { /* ignore */ }
    render();
  }
  $$('.tabs button').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
  // "Open ... →" buttons on Home jump to that page
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-goto]');
    if (b) { showTab(b.dataset.goto); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  });

  /* ---------------- Period filter ---------------- */
  // Full days only (today is still running), except the "Today" option.
  const RANGES = {
    Today: () => [today, today],
    'Last 7 days': () => [ERP.addDays(today, -7), ERP.addDays(today, -1)],
    'Last 14 days': () => [ERP.addDays(today, -14), ERP.addDays(today, -1)]
  };
  let range = 'Last 7 days';
  $('#range').addEventListener('click', (ev) => { const r = ev.target.dataset.r; if (r) { range = r; render(); } });
  $('#bi-print').addEventListener('click', () => window.print());

  /* ---------------- Data from the other modules ---------------- */
  /** Gross pay from HR attendance (HR's own pay rules). */
  function laborGross(from, to) {
    const att = ERP.get('hr.attendance', []).filter((r) => r.date >= from && r.date <= to && r.timeOut);
    const sh = ERP.get('hr.shiftTypes', []), st = ERP.get('hr.settings', {}), hol = ERP.get('hr.holidays', []);
    const gross = ERP.get('hr.employees', []).reduce((t, e) => {
      const mine = att.filter((r) => r.employeeId === e.id);
      return mine.length ? t + HRPayroll.computePay(e, mine, sh, st, hol).gross : t;
    }, 0);
    return gross;
  }
  /** Labor cost the way Finance counts it: gross pay + employer contributions. */
  const laborCost = (from, to) => laborGross(from, to) * (1 + (ERP.get('finance.settings', {}).employerContribPct || 0) / 100);
  function datesIn(from, to) { const out = []; for (let d = from; d <= to; d = ERP.addDays(d, 1)) out.push(d); return out; }

  /* ---------------- Sales + Costs data (also feeds Home) ---------------- */
  function renderDash(from, to) {
    const tx = ERP.get('sales.transactions', []).filter((t) => t.date >= from && t.date <= to);
    const s = SalesPOS.summarize(tx);
    const inv = ERPInventory.load();
    const p = FinancePnL.computePnl(Object.assign({}, inv, { from, to, expenses: ERP.get('finance.expenses', []), laborCost: laborGross(from, to), settings: ERP.get('finance.settings', {}) }));
    const T = targets();
    const days = datesIn(from, to);
    const digital = Object.keys(s.byMethod).filter((k) => k !== 'Cash');
    const att = digital.reduce((t, k) => t + s.byMethod[k].attempts, 0), fail = digital.reduce((t, k) => t + s.byMethod[k].failed, 0);
    const failPct = att ? r1(fail / att * 100) : 0;
    const batches = ERP.get('manufacturing.batches', []).filter((b) => b.date >= from && b.date <= to);
    const waste = ERP.get('manufacturing.wastage', []).filter((w) => w.date >= from && w.date <= to);
    const madeCost = ERP.sum(batches, (b) => b.qty * ERPInventory.unitCost(b.productId, inv));
    const wasteCost = ERP.sum(waste, (w) => w.qty * ERPInventory.unitCost(w.sku, inv));
    const wastePct = madeCost ? r1(wasteCost / madeCost * 100) : 0;
    const onHand = ERPInventory.onHand(inv), rules = ERP.get('procurement.stockRules', {});
    const low = Object.keys(rules).filter((k) => (onHand[k] || 0) <= rules[k].reorderPoint).length;

    // KPI tiles (Home only)
    if (isHome()) {
      const tiles = [
        ['Net sales', peso(s.net).replace(/\.\d\d$/, ''), days.length > 1 ? 'avg ' + short(s.net / days.length) + ' / day' : s.count + ' transactions', ''],
        ['Gross margin', p.grossPct + '%', 'after cost of goods', ''],
        ['Net income', peso(p.net).replace(/\.\d\d$/, ''), p.netPct + '% of sales', p.net < 0 ? 'bad' : ''],
        ['Labor cost', p.laborPct + '%', 'of sales · target ≤ ' + (T.laborPctMax || 20) + '%', p.laborPct > (T.laborPctMax || 20) ? 'bad' : ''],
        ['Wastage', wastePct + '%', 'of food made · target ≤ ' + (T.wastagePctMax || 5) + '%', wastePct > (T.wastagePctMax || 5) ? 'bad' : ''],
        ['Payment failures', failPct + '%', fail + ' of ' + att + ' e-wallet/card · target ≤ ' + (T.paymentFailPctMax || 3) + '%', failPct > (T.paymentFailPctMax || 3) ? 'bad' : ''],
        ['Avg. basket', peso(s.avg), s.count + ' paid transactions', ''],
        ['Items to reorder', low, 'at or below reorder point', low ? 'warn' : '']
      ];
      $('#kpis').innerHTML = tiles.map((k) => '<div class="kpi ' + k[3] + '"><div class="muted small">' + k[0] + '</div><div class="stat">' + esc(k[1]) + '</div><div class="small muted">' + esc(k[2]) + '</div></div>').join('');
    }

    // Daily sales
    const events = ERP.get(K.events, []);
    const evOn = (d) => events.filter((e) => e.date === d).map((e) => e.type).join(', ');
    const daily = days.map((d) => ({ label: dayLabel(d), value: s.byDate[d] || 0, flag: !!evOn(d), tip: '<strong>' + dayLabel(d) + '</strong><br>' + peso(s.byDate[d] || 0) + (evOn(d) ? '<br>' + esc(evOn(d)) : '') }));
    bars('ch-daily', daily, { format: short, target: days.length > 1 ? T.dailySales : 0, targetLabel: 'Target ' + short(T.dailySales || 0), label: 'Net sales per day' });
    html('tb-daily', '<thead><tr><th>Date</th><th class="num">Net sales</th><th>Event</th></tr></thead><tbody>' + days.map((d) => '<tr><td>' + d + '</td><td class="num">' + peso(s.byDate[d] || 0) + '</td><td>' + esc(evOn(d)) + '</td></tr>').join('') + '</tbody>');

    // Labor % per day
    const labor = days.map((d) => { const sales = s.byDate[d] || 0, lab = laborCost(d, d); const v = sales ? lab / sales * 100 : 0; return { label: dayLabel(d), value: v, flag: v > (T.laborPctMax || 20), tip: '<strong>' + dayLabel(d) + '</strong><br>Labor ' + peso(lab) + '<br>Sales ' + peso(sales) + '<br>' + r1(v) + '% of sales' }; });
    bars('ch-labor', labor, { format: (v) => Math.round(v) + '%', target: T.laborPctMax || 20, targetLabel: 'Max ' + (T.laborPctMax || 20) + '%', height: 200, label: 'Labor cost percent of sales' });

    // Top products (5 on Home, 8 on the Sales page)
    const top = Object.keys(s.byProduct).map((id) => ({ id, amount: s.byProduct[id].amount, qty: s.byProduct[id].qty })).sort((a, b) => b.amount - a.amount).slice(0, isHome() ? 5 : 8);
    const tmax = Math.max.apply(null, top.map((t) => t.amount).concat([1]));
    html('ch-top', top.map((t) => '<div class="hbar" style="grid-template-columns:150px 1fr 80px"><span class="lbl">' + esc(product(t.id).name) + '</span><span class="bar"><i style="width:' + (t.amount / tmax * 100) + '%"></i></span><span class="val">' + short(t.amount) + '</span></div>').join('') || '<p class="muted">No sales.</p>');

    // Payment mix (Sales page)
    const methods = ['Cash', 'GCash', 'Maya', 'Card'];
    const payHost = q('ch-pay');
    if (payHost) BICharts.stack(payHost, methods.map((m, i) => ({ label: m, value: (s.byMethod[m] || {}).amount || 0, color: BICharts.COLORS[i] })), { format: short });
    html('tb-pay', '<thead><tr><th>Method</th><th class="num">Attempts</th><th class="num">Failed</th><th class="num">Fail rate</th><th class="num">Amount</th></tr></thead><tbody>' +
      methods.map((m) => { const x = s.byMethod[m] || { attempts: 0, failed: 0, amount: 0 }; const fr = x.attempts ? r1(x.failed / x.attempts * 100) : 0; return '<tr><td>' + m + '</td><td class="num">' + x.attempts + '</td><td class="num">' + x.failed + '</td><td class="num">' + (fr > (T.paymentFailPctMax || 3) ? '<span class="badge bad">' + fr + '%</span>' : fr + '%') + '</td><td class="num">' + peso(x.amount) + '</td></tr>'; }).join('') + '</tbody>');

    // Wastage by item (Costs page)
    const wb = {};
    waste.forEach((w) => { wb[w.sku] = (wb[w.sku] || 0) + w.qty * ERPInventory.unitCost(w.sku, inv); });
    const items = ERPInventory.items(inv);
    const wl = Object.keys(wb).sort((a, b) => wb[b] - wb[a]);
    const wmax = Math.max.apply(null, Object.values(wb).concat([1]));
    html('ch-waste', wl.map((k) => '<div class="hbar" style="grid-template-columns:150px 1fr 80px"><span class="lbl">' + esc((items.find((i) => i.sku === k) || product(k)).name) + '</span><span class="bar"><i style="width:' + (wb[k] / wmax * 100) + '%;background:var(--red)"></i></span><span class="val">' + peso(wb[k]) + '</span></div>').join('') +
      '<p class="small muted">Total ' + peso(wasteCost) + ' wasted of ' + peso(madeCost) + ' food made.</p>');
  }

  /* ---------------- Operations ---------------- */
  function renderPeak(from, to) {
    const days = datesIn(from, to), n = days.length;
    const s = SalesPOS.summarize(ERP.get('sales.transactions', []).filter((t) => t.date >= from && t.date <= to));
    const hours = s.byHour.map((v) => v / n);
    // Crew on duty each hour from the roster. Night shift (10 PM–6 AM) spills into the next date.
    const sched = ERP.get('hr.schedule', []);
    // Hours each shift covers come from HR's shift types, so 4-hour part-time shifts count only in their hours
    const types = ERP.get('hr.shiftTypes', []);
    const staff = Array(24).fill(0);
    sched.filter((x) => x.date >= from && x.date <= to).forEach((x) => ERP.shiftHourList(x.shift, types).forEach((h) => { staff[h] += 1; }));
    const crew = staff.map((v) => v / n);
    const hl = (h) => ERP.t12(h);
    bars('ch-hour', hours.map((v, h) => ({ label: hl(h), value: v, tip: hl(h) + '<br>Avg sales ' + peso(v) })), { format: short, height: 180, label: 'Average sales per hour' });
    bars('ch-staff', crew.map((v, h) => ({ label: hl(h), value: v, tip: hl(h) + '<br>' + r1(v) + ' crew on duty<br>' + (v ? peso(hours[h] / v) + ' sales per crew' : ''), flag: v && hours[h] / v > 850 })), { format: (v) => r1(v), height: 150, color: '#3b6fd8', label: 'Average crew on duty per hour' });
    const busiest = hours.map((v, h) => ({ h, per: crew[h] ? v / crew[h] : 0 })).sort((a, b) => b.per - a.per).slice(0, 3);
    html('hour-insight', '<div class="notice info" style="margin-top:12px">Busiest hours per crew member: ' + busiest.map((b) => '<strong>' + hl(b.h) + '</strong> (' + peso(b.per).replace(/\.\d\d$/, '') + ' per crew)').join(', ') + '. Orange bars above: more than ₱850 of sales per crew in the hour; consider adding a person.</div>');
  }

  function renderStock() {
    const inv = ERPInventory.load(), onHand = ERPInventory.onHand(inv), rules = ERP.get('procurement.stockRules', {});
    const items = ERPInventory.items(inv);
    const low = Object.keys(rules).filter((k) => (onHand[k] || 0) <= rules[k].reorderPoint).slice(0, isHome() ? 5 : 999);
    html('tb-stock', '<thead><tr><th>Item</th><th class="num">On hand</th><th class="num">Reorder at</th><th>Status</th></tr></thead><tbody>' +
      (low.map((k) => '<tr><td>' + esc((items.find((i) => i.sku === k) || { name: k }).name) + '</td><td class="num">' + r1(onHand[k] || 0) + '</td><td class="num">' + rules[k].reorderPoint + '</td><td>' + ((onHand[k] || 0) <= 0 ? '<span class="badge bad">Out</span>' : '<span class="badge warn">Low</span>') + '</td></tr>').join('') ||
        '<tr><td colspan="4" class="muted">All stock above reorder points.</td></tr>') + '</tbody>');
  }

  function renderCash(from, to) {
    const fs = ERP.get('finance.settings', {});
    const tx = ERP.get('sales.transactions', []);
    const cc = ERP.get('finance.cashCounts', []).filter((c) => c.date >= from && c.date <= to);
    html('tb-cash', '<thead><tr><th>Shift</th><th class="num">Counts</th><th class="num">Net over / short</th><th class="num">Worst</th></tr></thead><tbody>' +
      ['M', 'A', 'N'].map((sh) => {
        const v = cc.filter((c) => c.shift === sh).map((c) => c.counted - FinancePnL.expectedCash(tx, c.date, c.shift, fs.cashFloat, ERP.shiftDate));
        const net = v.reduce((a, b) => a + b, 0), worst = v.length ? Math.min.apply(null, v) : 0;
        return '<tr><td>' + SHIFT[sh] + '</td><td class="num">' + v.length + '</td><td class="num">' + peso(net) + '</td><td class="num">' + (worst < -(fs.varianceTolerance || 50) ? '<span class="badge bad">' + peso(worst) + '</span>' : peso(worst)) + '</td></tr>';
      }).join('') + '</tbody>');
  }

  /* ---------------- Events ---------------- */
  function renderEvents() {
    const home = isHome();
    let events = ERP.get(K.events, []).slice().sort((a, b) => b.date.localeCompare(a.date));
    if (home) events = events.slice(0, 5);
    const s = SalesPOS.summarize(ERP.get('sales.transactions', []).filter((t) => t.date < today));
    const evDates = ERP.get(K.events, []).map((e) => e.date);
    const normal = Object.keys(s.byDate).filter((d) => !evDates.includes(d));
    const avg = normal.length ? normal.reduce((t, d) => t + s.byDate[d], 0) / normal.length : 0;
    const row = (e) => {
      const v = s.byDate[e.date], diff = v !== undefined && avg ? (v - avg) / avg * 100 : null;
      const badge = diff === null ? '—' : '<span class="badge ' + (diff < -10 ? 'bad' : diff > 10 ? 'ok' : '') + '">' + (diff > 0 ? '+' : '') + r1(diff) + '%</span>';
      if (home) return '<tr><td>' + esc(e.date) + '</td><td>' + esc(e.type) + '</td><td class="num">' + (v !== undefined ? peso(v) : '—') + '</td><td class="num">' + badge + '</td></tr>';
      return '<tr><td>' + esc(e.date) + '</td><td>' + esc(e.type) + '</td><td style="white-space:normal">' + esc(e.note || '') + '</td><td class="num">' + (v !== undefined ? peso(v) : '—') + '</td><td class="num">' + peso(avg) + '</td><td class="num">' + badge + '</td><td><button class="btn btn-ghost btn-sm" data-del="' + esc(e.id) + '">Delete</button></td></tr>';
    };
    const head = home
      ? '<thead><tr><th>Date</th><th>Event</th><th class="num">Sales that day</th><th class="num">Difference</th></tr></thead>'
      : '<thead><tr><th>Date</th><th>Event</th><th>Note</th><th class="num">Sales that day</th><th class="num">Normal day avg</th><th class="num">Difference</th><th></th></tr></thead>';
    html('tb-events', head + '<tbody>' + (events.map(row).join('') || '<tr><td colspan="' + (home ? 4 : 7) + '" class="muted">No events logged.</td></tr>') + '</tbody>');
  }
  $('#ev-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    ERP.add(K.events, Object.fromEntries(new FormData(ev.target)), 'EV');
    ev.target.reset(); ev.target.date.value = today; render();
  });
  $('#tb-events').addEventListener('click', (ev) => { const id = ev.target.dataset.del; if (id && window.confirm('Delete this event?')) { ERP.remove(K.events, id); render(); } });

  /* ---------------- Targets ---------------- */
  const TF = [['dailySales', 'Daily sales target (₱)'], ['laborPctMax', 'Max labor cost, % of sales'], ['wastagePctMax', 'Max wastage, % of food made'], ['paymentFailPctMax', 'Max payment failures, %']];
  function renderTargets() {
    const t = targets();
    $('#tg-form').innerHTML = TF.map(([k, l]) => '<label>' + l + '<input type="number" step="any" name="' + k + '" value="' + (t[k] || 0) + '"></label>').join('') + '<div class="row"><button class="btn" type="submit">Save targets</button><span class="small muted" id="tg-msg"></span></div>';
  }
  $('#tg-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const t = targets(); TF.forEach(([k]) => { t[k] = Number(ev.target[k].value); });
    ERP.set(K.targets, t); $('#tg-msg').textContent = 'Saved.';
  });

  /* ---------------- Render (only the page being shown) ---------------- */
  function render() {
    $('#range').innerHTML = Object.keys(RANGES).map((r) => '<button class="chip' + (r === range ? ' on' : '') + '" data-r="' + r + '">' + r + '</button>').join('');
    const [from, to] = RANGES[range]();
    if (tab === 'dash') { renderDash(from, to); renderStock(); renderCash(from, to); renderEvents(); }
    if (tab === 'sales' || tab === 'costs') renderDash(from, to);
    if (tab === 'ops') { renderPeak(from, to); renderStock(); renderCash(from, to); }
    if (tab === 'events') renderEvents();
    if (tab === 'targets') renderTargets();
  }
  $('#ev-form').date.value = today;
  let saved = 'dash';
  try { saved = sessionStorage.getItem('bi.tab') || 'dash'; } catch (e) { /* ignore */ }
  showTab($('#tab-' + saved) ? saved : 'dash');
  let rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(render, 200); });
})();
