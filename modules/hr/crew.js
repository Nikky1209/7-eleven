/*
 * My HR: the crew self-service app (crew.html).
 * Crew log in with their employee ID and PIN. They can clock in and out, see their
 * shifts and time records, ask for time off, read their payslips and keep their
 * contact details and PIN up to date. Everything is written to the same hr.* keys
 * HR uses, so requests and punches show up in the HR module and its bell straight away.
 */
(function () {
  const esc = ERP.esc, peso = ERP.peso, R = HRRules;
  const $ = (s, el) => (el || document).querySelector(s);
  const me = ERP_AUTH.user();
  if (!me || me.role !== 'crew') return;
  const id = me.employeeId;

  const emp = () => ERP.get('hr.employees', []).find((e) => e.id === id) || {};
  const shifts = () => ERP.get('hr.shiftTypes', []);
  const shiftOf = (code) => shifts().find((s) => s.code === code) || { code, name: code, start: '', end: '' };
  const policies = () => ERP.get('hr.leavePolicies', []);
  const requests = () => ERP.get('hr.leaveRequests', []);
  const policy = (code) => policies().find((p) => p.code === code) || { name: code };
  const today = () => ERP.isoDate();
  const fmtDay = (iso, opts) => new Date(iso + 'T00:00:00').toLocaleDateString('en-PH', opts || { weekday: 'short', month: 'short', day: 'numeric' });
  const log = (text) => ERP.add('hr.activity', { at: today() + 'T' + ERP.nowTime() + ':00', employeeId: id, text, by: me.name }, 'ACT');

  function toast(text, kind) {
    const t = $('#crew-toast');
    t.textContent = text;
    t.className = 'crew-toast ' + (kind || 'ok');
    t.hidden = false;
    clearTimeout(toast.t);
    toast.t = setTimeout(() => { t.hidden = true; }, 5000);
  }

  /* ---------------- Clock card ---------------- */
  function renderHero() {
    const e = emp(), now = new Date();
    const h = now.getHours();
    const hello = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    const d = HRClock.preview(id, now);
    const s = HRClock.shiftNow(id, now);
    const leave = R.onLeave(id, today(), requests());
    const st = s && shiftOf(s.shift);
    let status, btn;
    if (d.action === 'out') {
      status = '<span class="crew-pill on">On shift since ' + esc(ERP.t12(d.record.timeIn)) + '</span>';
      btn = '<button class="crew-punch out" id="punch" type="button"><b>Clock out</b><small>Tap when your shift ends</small></button>';
    } else if (d.action === 'done') {
      status = '<span class="crew-pill">Done for today · out at ' + esc(ERP.t12(d.record.timeOut)) + '</span>';
      btn = '<button class="crew-punch done" type="button" disabled><b>All done</b><small>See you next shift</small></button>';
    } else if (e.status === 'Pre-hire') {
      status = '<span class="crew-pill leave">Starts ' + esc(e.dateHired ? fmtDay(e.dateHired) : 'soon') + '</span>';
      btn = '<button class="crew-punch done" type="button" disabled><b>Welcome to the team!</b><small>You can clock in from your first day</small></button>';
    } else {
      status = leave ? '<span class="crew-pill leave">On ' + esc(policy(leave.type).name.toLowerCase()) + ' today</span>' : '<span class="crew-pill">Not clocked in</span>';
      btn = '<button class="crew-punch" id="punch" type="button"><b>Clock in</b><small>' + (d.scheduled ? esc(shiftOf(d.shift).name) + ' shift' : 'No shift on your schedule now') + '</small></button>';
    }
    $('#crew-hero').innerHTML =
      '<div class="crew-hello"><span class="crew-av" aria-hidden="true">' + esc((e.firstName || '?')[0] + (e.lastName || '')[0]) + '</span>' +
      '<div><p>' + hello + ',</p><h1>' + esc(e.firstName || me.name) + '</h1><small>' + esc(e.position || '') + ' · ' + esc(id) + '</small></div></div>' +
      '<div class="crew-clock"><time id="crew-time">' + HRClock.clockTime(now) + '</time><span>' + esc(fmtDay(today(), { weekday: 'long', month: 'long', day: 'numeric' })) + '</span></div>' +
      '<div class="crew-today"><div><small>Today\'s shift</small><strong>' + (st ? esc(st.name) + ' · ' + esc(ERP.t12(st.start)) + ' to ' + esc(ERP.t12(st.end)) : leave ? 'On leave' : e.status === 'Pre-hire' ? 'Not started yet' : 'Day off') + '</strong></div>' + status + '</div>' +
      btn +
      (e.pinTemp ? '<a class="crew-pin-nudge" href="#me">You are still using the PIN HR gave you. Change it in Profile →</a>' : '');
    const p = $('#punch');
    if (p) p.addEventListener('click', () => {
      if (d.action === 'out' && !window.confirm('Clock out now?')) return;
      const r = HRClock.punch(id, 'self');
      toast(r.text, r.ok ? (r.late ? 'warn' : 'ok') : 'bad');
      renderAll();
    });
  }
  setInterval(() => {
    const t = $('#crew-time');
    if (t) t.textContent = HRClock.clockTime(new Date());
  }, 10000);

  /* ---------------- Home: week + recent time ---------------- */
  function weekStart(iso) {
    const d = new Date(iso + 'T00:00:00');
    return ERP.addDays(iso, -((d.getDay() + 6) % 7)); // Monday
  }
  function home() {
    const t = today(), from = weekStart(t);
    const sched = ERP.get('hr.schedule', []).filter((s) => s.employeeId === id);
    const att = ERP.get('hr.attendance', []).filter((r) => r.employeeId === id);
    const set = ERP.get('hr.settings', {});
    const days = [];
    for (let i = 0; i < 14; i++) days.push(ERP.addDays(from, i));
    const dayRow = (d) => {
      const s = sched.find((x) => x.date === d), lv = R.onLeave(id, d, requests()), a = att.find((r) => r.date === d);
      const st = s && shiftOf(s.shift);
      return '<li class="' + (d === t ? 'is-today' : '') + (d < t ? ' past' : '') + '"><span class="crew-date"><b>' + esc(fmtDay(d, { weekday: 'short' })) + '</b>' + esc(d.slice(8)) + '</span>' +
        '<span class="crew-shift">' + (lv ? '<span class="badge warn">' + esc(policy(lv.type).name) + '</span>' : st ? '<strong>' + esc(st.name) + '</strong> <span class="muted">' + esc(ERP.t12(st.start)) + ' to ' + esc(ERP.t12(st.end)) + '</span>' : '<span class="muted">Day off</span>') + '</span>' +
        (a ? '<span class="badge ok">' + esc(ERP.t12(a.timeIn)) + (a.timeOut ? ' to ' + esc(ERP.t12(a.timeOut)) : ' · on shift') + '</span>' : '') + '</li>';
    };
    // This pay period so far
    const [y, m, dd] = t.split('-').map(Number);
    const pFrom = dd <= 15 ? t.slice(0, 8) + '01' : t.slice(0, 8) + '16';
    const mine = att.filter((r) => r.date >= pFrom && r.date <= t && r.timeOut);
    let late = 0, lateDays = 0, worked = 0;
    mine.forEach((r) => { const a = HRPayroll.computeAttendance(r, shifts(), set); late += a.lateMin; if (a.lateMin) lateDays++; worked += a.workedMin; });
    const recent = att.slice().sort((a, b) => (b.date + b.timeIn).localeCompare(a.date + a.timeIn)).slice(0, 8);
    return '<div class="crew-stats">' +
      '<div class="card"><small>Shifts worked</small><strong>' + mine.length + '</strong><span>since ' + esc(fmtDay(pFrom, { month: 'short', day: 'numeric' })) + '</span></div>' +
      '<div class="card"><small>Hours</small><strong>' + Math.round(worked / 6) / 10 + '</strong><span>this pay period</span></div>' +
      '<div class="card ' + (late ? 'warn' : '') + '"><small>Late</small><strong>' + late + ' min</strong><span>' + lateDays + ' day' + (lateDays === 1 ? '' : 's') + '</span></div></div>' +
      '<div class="card"><h2>My schedule</h2><p class="muted small">This week and next. Ask your supervisor to swap a shift.</p>' +
      '<h3 class="crew-sub">This week</h3><ul class="crew-week">' + days.slice(0, 7).map(dayRow).join('') + '</ul>' +
      '<h3 class="crew-sub">Next week</h3><ul class="crew-week">' + days.slice(7).map(dayRow).join('') + '</ul></div>' +
      '<div class="card"><h2>My time records</h2><div class="table-wrap"><table><thead><tr><th>Date</th><th>Shift</th><th>In</th><th>Out</th><th class="num">Late</th></tr></thead><tbody>' +
      (recent.length ? recent.map((r) => {
        const a = r.timeOut ? HRPayroll.computeAttendance(r, shifts(), set) : { lateMin: 0 };
        return '<tr><td>' + esc(fmtDay(r.date)) + '</td><td>' + esc(shiftOf(r.shift).name) + '</td><td>' + esc(ERP.t12(r.timeIn)) + '</td><td>' + (r.timeOut ? esc(ERP.t12(r.timeOut)) : '<span class="badge warn">On shift</span>') +
          '</td><td class="num">' + (a.lateMin ? '<span class="badge bad">' + a.lateMin + ' min</span>' : '<span class="muted">0</span>') + '</td></tr>';
      }).join('') : '<tr><td colspan="5" class="muted">No time records yet.</td></tr>') + '</tbody></table></div>' +
      '<p class="muted small">Wrong time? Tell HR so they can fix the record before payroll.</p></div>';
  }

  /* ---------------- Time off ---------------- */
  function timeoff() {
    const e = emp(), bal = R.balances(e, policies(), requests(), today());
    const mine = requests().filter((r) => r.employeeId === id).sort((a, b) => b.start.localeCompare(a.start));
    // Everyday leave always; special leave (solo parent, paternity, maternity) only once it is used or asked for
    const show = bal.filter((b) => b.entitled !== Infinity && (['SIL', 'SL', 'EL'].includes(b.code) || b.used || b.pending));
    const tomorrow = ERP.addDays(today(), 1);
    return '<div class="crew-bal">' + show.map((b) => '<div class="card"><small>' + esc(b.name) + '</small><strong>' + b.remaining + '</strong><span>of ' + b.entitled + ' days left' + (b.pending ? ' · ' + b.pending + ' pending' : '') + '</span></div>').join('') + '</div>' +
      '<div class="card"><h2>Ask for time off</h2><form id="lv-form" class="form-grid">' +
      '<label class="span-all">Type<select name="type">' + bal.map((b) => '<option value="' + esc(b.code) + '"' + (b.entitled === 0 ? ' disabled' : '') + '>' + esc(b.name) + (b.remaining === Infinity ? '' : ' (' + b.remaining + ' left)') + (b.entitled === 0 ? ' · not yet eligible' : '') + '</option>').join('') + '</select></label>' +
      '<label>First day<input type="date" name="start" required min="' + today() + '" value="' + tomorrow + '"></label>' +
      '<label>Last day<input type="date" name="end" required min="' + today() + '" value="' + tomorrow + '"></label>' +
      '<label class="span-all">Reason<textarea name="reason" rows="2" placeholder="Optional"></textarea></label>' +
      '<p class="auth-error span-all" id="lv-err" role="alert"></p>' +
      '<button class="btn btn-orange span-all" type="submit">Send to HR</button></form></div>' +
      '<div class="card"><h2>My requests</h2><ul class="crew-list">' +
      (mine.length ? mine.map((r) => '<li><div><strong>' + esc(policy(r.type).name) + '</strong><span class="muted small">' + esc(fmtDay(r.start)) + (r.end !== r.start ? ' to ' + esc(fmtDay(r.end)) : '') + ' · ' + R.leaveDays(r) + ' day' + (R.leaveDays(r) === 1 ? '' : 's') + '</span></div>' +
        '<span class="badge ' + ({ Approved: 'ok', Pending: 'warn', Declined: 'bad' }[r.status] || '') + '">' + esc(r.status === 'Pending' ? 'Waiting for HR' : r.status) + '</span>' +
        (r.status === 'Pending' ? '<button class="btn btn-ghost btn-sm" type="button" data-cancel="' + esc(r.id) + '">Cancel</button>' : '') + '</li>').join('')
        : '<li class="muted">No requests yet.</li>') + '</ul></div>';
  }
  function bindTimeoff(el) {
    const f = $('#lv-form', el);
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const d = { type: f.elements.type.value, start: f.elements.start.value, end: f.elements.end.value, reason: f.elements.reason.value.trim() };
      const err = $('#lv-err', el);
      if (d.end < d.start) { err.textContent = 'The last day is before the first day.'; return; }
      if (d.start < today()) { err.textContent = 'Pick today or a later date.'; return; }
      if (requests().some((r) => r.employeeId === id && (r.status === 'Pending' || r.status === 'Approved') && r.start <= d.end && r.end >= d.start)) { err.textContent = 'You already have a request for some of these days.'; return; }
      const days = R.leaveDays(d);
      const b = R.balances(emp(), policies(), requests(), today()).find((x) => x.code === d.type);
      if (b && b.remaining !== Infinity && days > b.remaining - b.pending) { err.textContent = 'You only have ' + Math.max(0, b.remaining - b.pending) + ' day(s) of ' + b.name.toLowerCase() + ' left.'; return; }
      ERP.add('hr.leaveRequests', { employeeId: id, type: d.type, start: d.start, end: d.end, reason: d.reason, status: 'Pending', requestedAt: today(), via: 'self' }, 'LV');
      log('requested ' + days + ' day(s) ' + policy(d.type).name.toLowerCase() + ' on My HR');
      toast('Sent to HR. You will see the answer here.');
      renderAll();
    });
    el.querySelectorAll('[data-cancel]').forEach((b) => b.addEventListener('click', () => {
      if (!window.confirm('Cancel this request?')) return;
      ERP.update('hr.leaveRequests', b.dataset.cancel, { status: 'Cancelled' });
      log('cancelled a time off request');
      renderAll();
    }));
  }

  /* ---------------- Pay ---------------- */
  function myRuns() {
    return ERP.get('hr.payrollRuns', []).map((r) => ({ run: r, line: (r.lines || []).find((l) => l.employeeId === id) })).filter((x) => x.line)
      .sort((a, b) => b.run.periodStart.localeCompare(a.run.periodStart));
  }
  function pay() {
    const list = myRuns();
    const e = emp();
    return '<div class="card crew-rate"><div><small>Daily rate</small><strong>' + peso(e.dailyRate || 0) + '</strong></div><div><small>Pay days</small><strong>15th and end of month</strong></div></div>' +
      '<div class="card"><h2>My payslips</h2><ul class="crew-list">' +
      (list.length ? list.map((x, i) => '<li><div><strong>' + esc(fmtDay(x.run.periodStart, { month: 'short', day: 'numeric' })) + ' to ' + esc(fmtDay(x.run.periodEnd, { month: 'short', day: 'numeric', year: 'numeric' })) + '</strong>' +
        '<span class="muted small">' + x.line.days + ' days · gross ' + peso(x.line.gross) + '</span></div><strong class="crew-net">' + peso(x.line.net) + '</strong>' +
        '<button class="btn btn-sm" type="button" data-slip="' + i + '">View</button></li>').join('')
        : '<li class="muted">No payslips yet. They show up here once HR saves the payroll for a period.</li>') + '</ul></div>';
  }
  function showSlip(x) {
    const l = x.line, run = x.run, store = ERP.get('shared.store', {});
    const row = (k, v) => '<tr><td>' + k + '</td><td class="num">' + v + '</td></tr>';
    $('#crew-dialog-body').innerHTML = '<h2>Payslip</h2><div class="payslip"><p class="small muted">' + esc(store.name || '') + '<br>Period ' + esc(run.periodStart) + ' to ' + esc(run.periodEnd) + '</p>' +
      '<p><strong>' + esc(l.name) + '</strong> · ' + esc(l.position) + ' · ' + esc(l.employeeId) + '</p>' +
      '<h3>Earnings</h3><table>' + row('Basic pay (' + l.days + ' days)', peso(l.basic)) + (l.leavePay ? row('Paid leave (' + l.leaveDays + ' days' + (l.leaveHours && l.leaveHours < 8 ? ' × ' + l.leaveHours + ' hrs' : '') + ')', peso(l.leavePay)) : '') +
      row('Holiday premium', peso(l.holidayPay)) + row('Overtime (' + l.otHours + ' hrs)', peso(l.otPay)) + row('Night differential (' + l.nightHours + ' hrs)', peso(l.nightPay)) +
      '<tr class="total"><td>Gross pay</td><td class="num">' + peso(l.gross) + '</td></tr></table>' +
      '<h3>Deductions</h3><table>' + row('SSS', peso(l.sss)) + row('PhilHealth', peso(l.philhealth)) + row('Pag-IBIG', peso(l.pagibig)) +
      row('Withholding tax' + (l.mwe ? ' <small class="muted">(minimum wage earner, exempt)</small>' : ''), peso(l.tax || 0)) +
      '<tr class="total"><td>Total deductions</td><td class="num">' + peso(l.deductions) + '</td></tr></table>' +
      '<table><tr class="total"><td>NET PAY</td><td class="num">' + peso(l.net) + '</td></tr></table>' +
      (l.employerCost !== undefined ? '<p class="small muted">The store also pays ' + peso(l.employerCost) + ' for you to SSS, PhilHealth and Pag-IBIG.</p>' : '') +
      '<p class="small muted">Late this period: ' + l.lateMinutes + ' min. Questions about your pay? Ask HR.</p></div>';
    $('#crew-dialog').showModal();
  }

  /* ---------------- Profile ---------------- */
  const mask = (v) => (v ? String(v).replace(/\d(?=[\d-]{4})/g, '•') : '<span class="badge bad">Missing</span>');
  function profile() {
    const e = emp();
    const item = (k, v) => '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>';
    return '<div class="card"><h2>My details</h2><dl class="crew-dl">' +
      item('Name', esc(e.firstName + ' ' + e.lastName)) + item('Employee ID', esc(e.id)) + item('Position', esc(e.position)) + item('Type', esc(e.employmentType)) +
      item('Date hired', esc(e.dateHired) + ' <span class="muted small">(' + esc(R.tenureText(e.dateHired, today())) + ')</span>') +
      item('Health certificate', e.healthCardExpiry ? 'Valid until ' + esc(e.healthCardExpiry) + (e.healthCardExpiry < today() ? ' <span class="badge bad">Expired</span>' : '') : '<span class="badge bad">Missing</span>') + '</dl>' +
      '<h3 class="crew-sub">Government IDs</h3><dl class="crew-dl">' + item('SSS', mask(e.sssNo)) + item('PhilHealth', mask(e.philhealthNo)) + item('Pag-IBIG', mask(e.pagibigNo)) + item('TIN', mask(e.tin)) + '</dl>' +
      '<p class="muted small">To change your name, position, pay or IDs, bring your documents to HR.</p></div>' +
      '<div class="card"><h2>Contact details</h2><form id="me-form" class="form-grid">' +
      '<label>Mobile<input name="phone" value="' + esc(e.phone || '') + '" inputmode="tel"></label><label>Email<input name="email" type="email" value="' + esc(e.email || '') + '"></label>' +
      '<label class="span-all">Address<input name="address" value="' + esc(e.address || '') + '"></label>' +
      '<label>Emergency contact<input name="emergencyName" value="' + esc(e.emergencyName || '') + '"></label><label>Relationship<input name="emergencyRelation" value="' + esc(e.emergencyRelation || '') + '"></label>' +
      '<label class="span-all">Emergency contact number<input name="emergencyPhone" value="' + esc(e.emergencyPhone || '') + '" inputmode="tel"></label>' +
      '<button class="btn span-all" type="submit">Save my details</button></form></div>' +
      '<div class="card"><h2>Change PIN</h2><p class="muted small">Your 4-digit PIN logs you in here and clocks you in at the store time clock. Keep it to yourself.</p>' +
      '<form id="pin-form" class="form-grid"><label>Current PIN<input name="old" type="password" inputmode="numeric" maxlength="4" required autocomplete="current-password"></label>' +
      '<label>New PIN<input name="pin" type="password" inputmode="numeric" maxlength="4" pattern="\\d{4}" required autocomplete="new-password"></label>' +
      '<label>Type it again<input name="again" type="password" inputmode="numeric" maxlength="4" required autocomplete="new-password"></label>' +
      '<p class="auth-error span-all" id="pin-err" role="alert"></p><button class="btn btn-ghost span-all" type="submit">Change PIN</button></form></div>';
  }
  function bindProfile(el) {
    const f = $('#me-form', el);
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const keys = ['phone', 'email', 'address', 'emergencyName', 'emergencyRelation', 'emergencyPhone'];
      const e = emp(), patch = {}, changed = [];
      keys.forEach((k) => { const v = f.elements[k].value.trim(); if (v !== (e[k] || '')) { patch[k] = v; changed.push(k); } });
      if (!changed.length) { toast('Nothing changed.'); return; }
      ERP.update('hr.employees', id, patch);
      log('updated own contact details on My HR (' + changed.join(', ') + ')');
      toast('Saved. HR can see your new details.');
      renderAll();
    });
    const pf = $('#pin-form', el);
    pf.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const err = $('#pin-err', el), v = (k) => pf.elements[k].value;
      if (String(emp().pin) !== v('old')) { err.textContent = 'Your current PIN is wrong.'; return; }
      if (!/^\d{4}$/.test(v('pin'))) { err.textContent = 'Use exactly 4 numbers.'; return; }
      if (v('pin') !== v('again')) { err.textContent = 'The new PINs do not match.'; return; }
      if (/^(\d)\1{3}$|^1234$|^0000$/.test(v('pin'))) { err.textContent = 'Pick a PIN that is harder to guess.'; return; }
      ERP.update('hr.employees', id, { pin: v('pin'), pinTemp: false });
      log('changed own PIN on My HR');
      toast('PIN changed. Use it next time you log in or clock in.');
      renderAll();
    });
  }

  /* ---------------- tabs ---------------- */
  const TABS = { home: [home], timeoff: [timeoff, bindTimeoff], pay: [pay, (el) => {
    const list = myRuns();
    el.querySelectorAll('[data-slip]').forEach((b) => b.addEventListener('click', () => showSlip(list[Number(b.dataset.slip)])));
  }], me: [profile, bindProfile] };
  function tab() { const t = location.hash.replace('#', ''); return TABS[t] ? t : 'home'; }
  function renderAll() {
    renderHero();
    const t = tab(), el = $('#crew-view');
    document.querySelectorAll('#crew-tabs a').forEach((a) => { const on = a.dataset.tab === t; a.classList.toggle('active', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    el.innerHTML = TABS[t][0]();
    if (TABS[t][1]) TABS[t][1](el);
  }
  window.addEventListener('hashchange', renderAll);
  $('#crew-print').addEventListener('click', () => window.print());
  // Another tab (the kiosk, HR approving leave) changed the data
  window.addEventListener('storage', (ev) => { if (ev.key && ev.key.startsWith('erp:hr.')) renderAll(); });
  renderAll();
})();
