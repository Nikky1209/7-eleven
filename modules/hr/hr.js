/* HR module page logic (Samson Group). Pay math lives in payroll.js. */
(function () {
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = ERP.esc;
  const K = {
    emp: 'hr.employees', sched: 'hr.schedule', att: 'hr.attendance',
    shifts: 'hr.shiftTypes', settings: 'hr.settings', hol: 'hr.holidays', runs: 'hr.payrollRuns'
  };
  const today = ERP.isoDate();
  const employees = () => ERP.get(K.emp, []);
  const empName = (id) => { const e = employees().find((x) => x.id === id); return e ? e.firstName + ' ' + e.lastName : id; };
  const settings = () => ERP.get(K.settings, {});
  const shiftTypes = () => ERP.get(K.shifts, []);
  const mondayOf = (iso) => { const [y, m, d] = iso.split('-').map(Number); const dow = (new Date(y, m - 1, d).getDay() + 6) % 7; return ERP.addDays(iso, -dow); };
  const fmtDate = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric' }); };
  const hm = (min) => Math.floor(min / 60) + 'h ' + String(min % 60).padStart(2, '0') + 'm';

  /* ---------------- Tabs ---------------- */
  function showTab(name) {
    $$('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
    $$('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === 'tab-' + name));
    try { sessionStorage.setItem('hr.tab', name); } catch (e) { /* ignore */ }
  }
  $$('.tabs button').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));

  /* ---------------- Employees ---------------- */
  const empForm = $('#emp-form');

  function rateHint() {
    $('#emp-rate-hint').textContent = 'Cebu City minimum wage: ' + ERP.peso(settings().minimumDailyRate) + ' per day (Wage Order ROVII-27, effective 14 Oct 2026).';
  }

  function renderEmployees() {
    const q = $('#emp-search').value.trim().toLowerCase();
    const min = settings().minimumDailyRate;
    const list = employees().filter((e) => !q || (e.firstName + ' ' + e.lastName + ' ' + e.position).toLowerCase().includes(q));
    $('#emp-table').innerHTML =
      '<thead><tr><th>ID</th><th>Name</th><th>Position</th><th>Type</th><th class="num">Daily rate</th><th>Hired</th><th>Status</th><th></th></tr></thead><tbody>' +
      list.map((e) =>
        '<tr><td>' + esc(e.id) + '</td><td>' + esc(e.firstName + ' ' + e.lastName) + '</td><td>' + esc(e.position) + '</td><td>' + esc(e.employmentType) +
        '</td><td class="num">' + ERP.peso(e.dailyRate) + (e.dailyRate < min ? ' <span class="badge bad">Below minimum</span>' : '') +
        '</td><td>' + esc(e.dateHired) + '</td><td><span class="badge ' + (e.status === 'Active' ? 'ok' : '') + '">' + esc(e.status) + '</span></td>' +
        '<td><button class="btn btn-ghost btn-sm" data-edit="' + esc(e.id) + '">Edit</button></td></tr>'
      ).join('') + '</tbody>';
    if (!list.length) $('#emp-table').innerHTML += '<tbody><tr><td colspan="8" class="muted">No employees found.</td></tr></tbody>';
  }

  function fillEmpForm(e) {
    empForm.reset();
    $('#emp-form-title').textContent = e ? 'Edit ' + e.firstName + ' ' + e.lastName : 'Add employee';
    if (!e) { empForm.dailyRate.value = settings().minimumDailyRate; empForm.dateHired.value = today; return; }
    Object.keys(e).forEach((k) => { if (empForm[k]) empForm[k].value = e[k]; });
  }

  empForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const data = Object.fromEntries(new FormData(empForm));
    data.dailyRate = Number(data.dailyRate);
    if (data.dailyRate < settings().minimumDailyRate &&
        !window.confirm('This daily rate is below the Cebu City minimum wage of ' + ERP.peso(settings().minimumDailyRate) + '. Save anyway?')) return;
    if (data.id) {
      ERP.update(K.emp, data.id, data);
    } else {
      const n = employees().reduce((mx, e) => Math.max(mx, Number(String(e.id).replace(/\D/g, '')) || 0), 0) + 1;
      data.id = 'E' + String(n).padStart(3, '0');
      ERP.add(K.emp, data);
    }
    fillEmpForm(null);
    refreshAll();
  });
  $('#emp-cancel').addEventListener('click', () => fillEmpForm(null));
  $('#emp-search').addEventListener('input', renderEmployees);
  $('#emp-table').addEventListener('click', (ev) => {
    const id = ev.target.dataset.edit;
    if (!id) return;
    fillEmpForm(employees().find((e) => e.id === id));
    empForm.scrollIntoView({ behavior: 'smooth' });
  });

  /* ---------------- Schedule ---------------- */
  let weekStart = mondayOf(today);

  function renderRoster() {
    const days = Array.from({ length: 7 }, (_, i) => ERP.addDays(weekStart, i));
    const sched = ERP.get(K.sched, []);
    const hol = ERP.get(K.hol, []);
    const min = settings().minShiftStaff || {};
    const active = employees().filter((e) => e.status === 'Active');
    $('#week-label').textContent = fmtDate(days[0]) + ' – ' + fmtDate(days[6]);

    const cell = (date, empId) => {
      const s = sched.find((x) => x.date === date && x.employeeId === empId);
      const v = s ? s.shift : '';
      return '<td><select data-date="' + date + '" data-emp="' + esc(empId) + '" data-v="' + v + '" aria-label="Shift for ' + esc(empName(empId)) + ' on ' + date + '">' +
        ['', 'M', 'A', 'N'].map((o) => '<option value="' + o + '"' + (o === v ? ' selected' : '') + '>' + (o || 'Off') + '</option>').join('') + '</select></td>';
    };

    let html = '<thead><tr><th>Employee</th>' + days.map((d) => {
      const h = hol.find((x) => x.date === d);
      return '<th class="' + (h ? 'holiday' : '') + '" title="' + (h ? esc(h.name) : '') + '">' + fmtDate(d) + (h ? ' ★' : '') + '</th>';
    }).join('') + '</tr></thead><tbody>';
    html += active.map((e) => '<tr><td>' + esc(e.firstName + ' ' + e.lastName) + '<br><span class="small muted">' + esc(e.position) + '</span></td>' + days.map((d) => cell(d, e.id)).join('') + '</tr>').join('');
    html += '</tbody><tfoot>';
    ['M', 'A', 'N'].forEach((code) => {
      html += '<tr class="coverage"><td>' + ({ M: 'Morning', A: 'Afternoon', N: 'Night' })[code] + ' staff</td>' + days.map((d) => {
        const n = sched.filter((x) => x.date === d && x.shift === code && active.some((e) => e.id === x.employeeId)).length;
        const need = min[code] || 0;
        return '<td><span class="badge ' + (n < need ? 'bad' : 'ok') + '">' + n + (n < need ? ' / need ' + need : '') + '</span></td>';
      }).join('') + '</tr>';
    });
    $('#roster-table').innerHTML = html + '</tfoot>';
  }

  $('#roster-table').addEventListener('change', (ev) => {
    const sel = ev.target;
    if (!sel.dataset.date) return;
    const { date, emp } = sel.dataset;
    const sched = ERP.get(K.sched, []).filter((x) => !(x.date === date && x.employeeId === emp));
    if (sel.value) sched.push({ id: 'S-' + date + '-' + emp, date, employeeId: emp, shift: sel.value });
    ERP.set(K.sched, sched);
    renderRoster();
  });
  $('#week-prev').addEventListener('click', () => { weekStart = ERP.addDays(weekStart, -7); renderRoster(); });
  $('#week-next').addEventListener('click', () => { weekStart = ERP.addDays(weekStart, 7); renderRoster(); });

  /* ---------------- Attendance ---------------- */
  const attForm = $('#att-form');

  function fillAttSelects() {
    attForm.employeeId.innerHTML = employees().filter((e) => e.status === 'Active')
      .map((e) => '<option value="' + esc(e.id) + '">' + esc(e.firstName + ' ' + e.lastName) + '</option>').join('');
    attForm.shift.innerHTML = shiftTypes().map((s) => '<option value="' + s.code + '">' + esc(s.name) + ' (' + s.start + '–' + s.end + ')</option>').join('');
  }

  function syncShiftFromRoster() {
    const s = ERP.get(K.sched, []).find((x) => x.date === attForm.date.value && x.employeeId === attForm.employeeId.value);
    if (s) attForm.shift.value = s.shift;
  }
  attForm.date.addEventListener('change', syncShiftFromRoster);
  attForm.employeeId.addEventListener('change', syncShiftFromRoster);

  function saveAttendance(rec) {
    const list = ERP.get(K.att, []);
    const existing = list.find((x) => x.date === rec.date && x.employeeId === rec.employeeId);
    if (existing) ERP.update(K.att, existing.id, rec);
    else ERP.add(K.att, rec, 'A');
  }

  attForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    saveAttendance(Object.fromEntries(new FormData(attForm)));
    attForm.timeIn.value = ''; attForm.timeOut.value = '';
    renderAttendance();
  });
  $('#att-now').addEventListener('click', () => {
    const now = new Date();
    attForm.date.value = today;
    syncShiftFromRoster();
    attForm.timeIn.value = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    attForm.requestSubmit();
  });

  function renderAttendance() {
    const from = $('#att-from').value, to = $('#att-to').value;
    const sh = shiftTypes(), st = settings();
    const list = ERP.get(K.att, []).filter((r) => r.date >= from && r.date <= to)
      .sort((a, b) => (b.date + b.timeIn).localeCompare(a.date + a.timeIn));
    const sched = ERP.get(K.sched, []).filter((s) => s.date >= from && s.date <= to && s.date < today);
    const absent = sched.filter((s) => !ERP.get(K.att, []).some((r) => r.date === s.date && r.employeeId === s.employeeId));
    let lates = 0;

    const rows = list.map((r) => {
      const a = HRPayroll.computeAttendance(r, sh, st);
      if (a.lateMin > 0) lates++;
      return '<tr><td>' + esc(r.date) + '</td><td>' + esc(empName(r.employeeId)) + '</td><td>' + esc(r.shift) + '</td><td>' + esc(r.timeIn) + '</td><td>' +
        (r.timeOut ? esc(r.timeOut) : '<span class="badge warn">On duty</span>') + '</td><td class="num">' +
        (a.lateMin ? '<span class="badge ' + (a.lateMin > 15 ? 'bad' : 'warn') + '">' + a.lateMin + ' min</span>' : '—') +
        '</td><td class="num">' + (a.open ? '—' : hm(a.workedMin)) + '</td><td class="num">' + (a.otMin ? hm(a.otMin) : '—') +
        '</td><td class="num">' + (a.nightMin ? hm(a.nightMin) : '—') + '</td>' +
        '<td><button class="btn btn-ghost btn-sm" data-att-edit="' + esc(r.id) + '">Edit</button> <button class="btn btn-ghost btn-sm" data-att-del="' + esc(r.id) + '">Delete</button></td></tr>';
    }).join('');

    $('#att-table').innerHTML = '<thead><tr><th>Date</th><th>Employee</th><th>Shift</th><th>In</th><th>Out</th><th class="num">Late</th><th class="num">Worked</th><th class="num">OT</th><th class="num">Night</th><th></th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="10" class="muted">No records in this range.</td></tr>') + '</tbody>';
    $('#att-summary').innerHTML =
      '<span class="badge">' + list.length + ' records</span><span class="badge warn">' + lates + ' late</span><span class="badge bad">' + absent.length + ' absent (scheduled, no record)</span>';
  }

  $('#att-from').addEventListener('change', renderAttendance);
  $('#att-to').addEventListener('change', renderAttendance);
  $('#att-table').addEventListener('click', (ev) => {
    const del = ev.target.dataset.attDel, edit = ev.target.dataset.attEdit;
    if (del && window.confirm('Delete this time record?')) { ERP.remove(K.att, del); renderAttendance(); }
    if (edit) {
      const r = ERP.get(K.att, []).find((x) => x.id === edit);
      ['date', 'employeeId', 'shift', 'timeIn', 'timeOut'].forEach((k) => { attForm[k].value = r[k] || ''; });
      attForm.scrollIntoView({ behavior: 'smooth' });
    }
  });

  /* ---------------- Payroll ---------------- */
  let lastRun = null;
  const payCols = [
    ['name', 'Employee'], ['days', 'Days', 1], ['regHours', 'Reg hrs', 1], ['otHours', 'OT hrs', 1], ['nightHours', 'Night hrs', 1],
    ['basic', 'Basic', 2], ['holidayPay', 'Holiday', 2], ['otPay', 'OT pay', 2], ['nightPay', 'Night diff', 2],
    ['gross', 'Gross', 2], ['deductions', 'Deductions', 2], ['net', 'Net pay', 2]
  ];

  function runPayroll() {
    const from = $('#pay-from').value, to = $('#pay-to').value;
    if (!from || !to || from > to) { $('#pay-warnings').innerHTML = '<div class="notice">Choose a valid period.</div>'; return; }
    const att = ERP.get(K.att, []).filter((r) => r.date >= from && r.date <= to);
    const lines = employees().filter((e) => e.status === 'Active')
      .map((e) => HRPayroll.computePay(e, att.filter((r) => r.employeeId === e.id), shiftTypes(), settings(), ERP.get(K.hol, [])));
    const open = att.filter((r) => !r.timeOut).length;
    lastRun = { id: ERP.uid('PR'), periodStart: from, periodEnd: to, createdAt: new Date().toISOString(), lines,
      totals: lines.reduce((t, l) => { ['gross', 'deductions', 'net'].forEach((k) => { t[k] = Math.round((t[k] + l[k]) * 100) / 100; }); return t; }, { gross: 0, deductions: 0, net: 0 }) };
    renderPayTable(lastRun);

    const warn = [];
    const below = lines.filter((l) => l.belowMinimum);
    if (below.length) warn.push('<div class="notice"><strong>Below minimum wage:</strong> ' + below.map((l) => esc(l.name) + ' (' + ERP.peso(l.dailyRate) + '/day)').join(', ') + '. The Cebu City minimum is ' + ERP.peso(settings().minimumDailyRate) + '.</div>');
    if (open) warn.push('<div class="notice">' + open + ' time record(s) have no time out and were not paid. Complete them in Attendance.</div>');
    $('#pay-warnings').innerHTML = warn.join('');
    $('#pay-save').disabled = false;
  }

  function renderPayTable(run) {
    $('#pay-table').innerHTML = '<thead><tr>' + payCols.map((c) => '<th class="' + (c[2] ? 'num' : '') + '">' + c[1] + '</th>').join('') + '<th></th></tr></thead><tbody>' +
      run.lines.map((l, i) => '<tr>' + payCols.map((c) => '<td class="' + (c[2] ? 'num' : '') + '">' + (c[2] === 2 ? ERP.peso(l[c[0]]) : esc(l[c[0]])) +
        (c[0] === 'name' && l.belowMinimum ? ' <span class="badge bad">Below min</span>' : '') + '</td>').join('') +
        '<td><button class="btn btn-ghost btn-sm" data-slip="' + i + '">Payslip</button></td></tr>').join('') +
      '</tbody><tfoot><tr><td colspan="9">Total</td><td class="num">' + ERP.peso(run.totals.gross) + '</td><td class="num">' + ERP.peso(run.totals.deductions) + '</td><td class="num">' + ERP.peso(run.totals.net) + '</td><td></td></tr></tfoot>';
  }

  function showPayslip(run, l) {
    const store = ERP.get('shared.store', {});
    const row = (k, v) => '<tr><td>' + k + '</td><td class="num">' + v + '</td></tr>';
    $('#payslip-body').innerHTML = '<div class="payslip"><h2>Payslip</h2><p class="small muted">' + esc(store.name) + '<br>Period ' + esc(run.periodStart) + ' to ' + esc(run.periodEnd) + '</p>' +
      '<p><strong>' + esc(l.name) + '</strong> · ' + esc(l.position) + '<br><span class="small">Daily rate ' + ERP.peso(l.dailyRate) + ' · Hourly ' + ERP.peso(l.hourlyRate) + '</span></p>' +
      '<h3>Earnings</h3><table>' + row('Basic pay (' + l.days + ' days, ' + l.regHours + ' hrs)', ERP.peso(l.basic)) +
      row('Holiday premium (' + l.holidayDays + ' days)', ERP.peso(l.holidayPay)) + row('Overtime (' + l.otHours + ' hrs)', ERP.peso(l.otPay)) +
      row('Night differential (' + l.nightHours + ' hrs)', ERP.peso(l.nightPay)) + '<tr class="total"><td>Gross pay</td><td class="num">' + ERP.peso(l.gross) + '</td></tr></table>' +
      '<h3>Deductions</h3><table>' + row('SSS', ERP.peso(l.sss)) + row('PhilHealth', ERP.peso(l.philhealth)) + row('Pag-IBIG', ERP.peso(l.pagibig)) +
      '<tr class="total"><td>Total deductions</td><td class="num">' + ERP.peso(l.deductions) + '</td></tr></table>' +
      '<table><tr class="total"><td>NET PAY</td><td class="num">' + ERP.peso(l.net) + '</td></tr></table>' +
      '<p class="small muted">Late this period: ' + l.lateMinutes + ' min (already reflected in hours worked). Prototype computation; rates simplified.</p></div>';
    $('#payslip').showModal();
  }

  $('#pay-run').addEventListener('click', runPayroll);
  $('#pay-table').addEventListener('click', (ev) => { const i = ev.target.dataset.slip; if (i !== undefined) showPayslip(lastRun, lastRun.lines[i]); });
  $('#pay-save').addEventListener('click', () => {
    if (!lastRun) return;
    ERP.add(K.runs, lastRun);
    $('#pay-save').disabled = true;
    renderRuns();
  });
  $('#payslip-close').addEventListener('click', () => $('#payslip').close());
  $('#payslip-print').addEventListener('click', () => window.print());

  function renderRuns() {
    const runs = ERP.get(K.runs, []).slice().reverse();
    $('#runs-table').innerHTML = '<thead><tr><th>Period</th><th>Saved</th><th class="num">Employees</th><th class="num">Gross</th><th class="num">Net</th><th></th></tr></thead><tbody>' +
      (runs.map((r) => '<tr><td>' + esc(r.periodStart) + ' to ' + esc(r.periodEnd) + '</td><td>' + esc(new Date(r.createdAt).toLocaleString('en-PH')) + '</td><td class="num">' + r.lines.length +
        '</td><td class="num">' + ERP.peso(r.totals.gross) + '</td><td class="num">' + ERP.peso(r.totals.net) + '</td><td><button class="btn btn-ghost btn-sm" data-open-run="' + esc(r.id) + '">Open</button> <button class="btn btn-ghost btn-sm" data-del-run="' + esc(r.id) + '">Delete</button></td></tr>').join('') ||
        '<tr><td colspan="6" class="muted">No saved runs yet.</td></tr>') + '</tbody>';
  }
  $('#runs-table').addEventListener('click', (ev) => {
    const openId = ev.target.dataset.openRun, delId = ev.target.dataset.delRun;
    if (openId) { lastRun = ERP.get(K.runs, []).find((r) => r.id === openId); $('#pay-from').value = lastRun.periodStart; $('#pay-to').value = lastRun.periodEnd; renderPayTable(lastRun); $('#pay-warnings').innerHTML = ''; $('#pay-save').disabled = true; }
    if (delId && window.confirm('Delete this saved payroll run?')) { ERP.remove(K.runs, delId); renderRuns(); }
  });

  /* ---------------- Settings ---------------- */
  const settingFields = [
    ['minimumDailyRate', 'Minimum daily rate (₱)', 1],
    ['regularHours', 'Regular hours per day', 1],
    ['nightDiffPct', 'Night differential % (check)', 100],
    ['overtimePct', 'Overtime premium % (check)', 100],
    ['specialHolidayPct', 'Special holiday premium % (check)', 100],
    ['regularHolidayPct', 'Regular holiday premium % (check)', 100],
    ['sssEmployeePct', 'SSS employee share % (check)', 100],
    ['philhealthEmployeePct', 'PhilHealth employee share % (check)', 100],
    ['pagibigEmployeePct', 'Pag-IBIG employee share % (check)', 100],
    ['pagibigMaxPerPeriod', 'Pag-IBIG max per period (₱) (check)', 1]
  ];
  function renderSettings() {
    const s = settings();
    $('#settings-form').innerHTML = settingFields.map(([k, label, mul]) =>
      '<label>' + label + '<input type="number" step="any" name="' + k + '" value="' + Math.round(s[k] * mul * 1000) / 1000 + '"></label>').join('') +
      '<div class="row"><button class="btn" type="submit">Save settings</button><span class="small muted" id="settings-saved"></span></div>';
    const hol = ERP.get(K.hol, []);
    $('#hol-table').innerHTML = '<thead><tr><th>Date</th><th>Holiday</th><th>Type</th></tr></thead><tbody>' +
      hol.map((h) => '<tr><td>' + esc(h.date) + '</td><td>' + esc(h.name) + '</td><td><span class="badge ' + (h.type === 'regular' ? 'bad' : 'warn') + '">' + esc(h.type) + '</span></td></tr>').join('') + '</tbody>';
  }
  $('#settings-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const s = settings();
    settingFields.forEach(([k, , mul]) => { s[k] = Number(ev.target[k].value) / mul; });
    ERP.set(K.settings, s);
    $('#settings-saved').textContent = 'Saved.';
    refreshAll();
  });

  /* ---------------- Start ---------------- */
  function refreshAll() {
    rateHint(); renderEmployees(); renderRoster(); fillAttSelects(); renderAttendance(); renderRuns();
  }

  $('#att-from').value = ERP.addDays(today, -6);
  $('#att-to').value = today;
  attForm.date.value = today;
  // Default payroll period: 1st–15th or 16th–end of the current month
  const [yy, mm, dd] = today.split('-').map(Number);
  const lastDay = new Date(yy, mm, 0).getDate();
  const p2 = (n) => String(n).padStart(2, '0');
  $('#pay-from').value = yy + '-' + p2(mm) + '-' + (dd <= 15 ? '01' : '16');
  $('#pay-to').value = yy + '-' + p2(mm) + '-' + (dd <= 15 ? '15' : p2(lastDay));

  fillEmpForm(null);
  refreshAll();
  syncShiftFromRoster();
  renderSettings();
  let saved = null;
  try { saved = sessionStorage.getItem('hr.tab'); } catch (e) { /* ignore */ }
  if (saved && $('#tab-' + saved)) showTab(saved);
})();
