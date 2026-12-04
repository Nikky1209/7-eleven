/* HR: payroll, compliance (SSS, PhilHealth, Pag-IBIG, BIR, 13th month) and settings. */
(function () {
  const { esc, peso } = HR;
  const R = HRRules;
  const r2 = (n) => Math.round(n * 100) / 100;
  const p2 = (n) => String(n).padStart(2, '0');

  /** Semi-monthly period containing `iso` (1st–15th or 16th–end). */
  HR.periodOf = function (iso) {
    const [y, m, d] = iso.split('-').map(Number);
    const last = new Date(y, m, 0).getDate();
    return d <= 15 ? { from: y + '-' + p2(m) + '-01', to: y + '-' + p2(m) + '-15' } : { from: y + '-' + p2(m) + '-16', to: y + '-' + p2(m) + '-' + p2(last) };
  };
  HR.currentPeriod = () => HR.periodOf(HR.today);
  HR.previousPeriod = () => HR.periodOf(ERP.addDays(HR.currentPeriod().from, -1));

  /** One employee's pay for [from, to]: attendance plus employer-paid approved leave. */
  HR.payLine = function (e, from, to) {
    const att = ERP.get(HR.K.att, []).filter((r) => r.employeeId === e.id && r.date >= from && r.date <= to);
    const leaveDays = R.paidLeaveDays(e.id, from, to, HR.leaveReqs(), HR.policies(), att.map((r) => r.date));
    return HRPayroll.computePay(e, att, HR.shiftTypes(), HR.settings(), HR.holidays(), leaveDays);
  };

  HR.showPayslip = function (run, l) {
    const store = ERP.get('shared.store', {});
    const row = (k, v) => '<tr><td>' + k + '</td><td class="num">' + v + '</td></tr>';
    HR.dialog('Payslip', '<div class="payslip"><p class="small muted">' + esc(store.name) + '<br>Period ' + esc(run.periodStart) + ' to ' + esc(run.periodEnd) + '</p>' +
      '<p><strong>' + esc(l.name) + '</strong> · ' + esc(l.position) + ' · ' + esc(l.employeeId) + '<br><span class="small">Daily rate ' + peso(l.dailyRate) + ' · Hourly ' + peso(l.hourlyRate) + '</span></p>' +
      '<h3>Earnings</h3><table>' + row('Basic pay (' + l.days + ' days, ' + l.regHours + ' hrs)', peso(l.basic)) +
      (l.leavePay ? row('Paid leave (' + l.leaveDays + ' days' + (l.leaveHours && l.leaveHours < 8 ? ' × ' + l.leaveHours + ' hrs' : '') + ')', peso(l.leavePay)) : '') +
      row('Holiday premium (' + l.holidayDays + ' days)', peso(l.holidayPay)) + row('Overtime (' + l.otHours + ' hrs)', peso(l.otPay)) +
      row('Night differential (' + l.nightHours + ' hrs)', peso(l.nightPay)) + '<tr class="total"><td>Gross pay</td><td class="num">' + peso(l.gross) + '</td></tr></table>' +
      '<h3>Deductions</h3><table>' + row('SSS' + (l.msc ? ' <small class="muted">(salary credit ' + peso(l.msc) + ', half this cutoff)</small>' : ''), peso(l.sss)) + row('PhilHealth', peso(l.philhealth)) + row('Pag-IBIG', peso(l.pagibig)) +
        row('Withholding tax' + (l.mwe ? ' <small class="muted">(minimum wage earner, exempt)</small>' : l.tax !== undefined ? ' <small class="muted">(on ' + peso(l.taxable) + ')</small>' : ''), peso(l.tax || 0)) +
      '<tr class="total"><td>Total deductions</td><td class="num">' + peso(l.deductions) + '</td></tr></table>' +
      '<table><tr class="total"><td>NET PAY</td><td class="num">' + peso(l.net) + '</td></tr></table>' +
      (l.employerCost !== undefined ? '<p class="small muted">Paid by the store on top of your pay: SSS ' + peso(l.sssER) + ' + EC ' + peso(l.sssEC) + ', PhilHealth ' + peso(l.philhealthER) + ', Pag-IBIG ' + peso(l.pagibigER) + '.</p>' : '') +
      '<p class="small muted">Late this period: ' + l.lateMinutes + ' min (already reflected in hours worked). Contributions use the 2026 SSS, PhilHealth and Pag-IBIG tables, half per cutoff.</p></div>', { print: true });
  };

  /* ---------------- Payroll ---------------- */
  let period = null, draft = null;
  const payCols = [
    ['name', 'Employee'], ['days', 'Days', 1], ['regHours', 'Reg hrs', 1], ['otHours', 'OT hrs', 1], ['nightHours', 'Night hrs', 1],
    ['basic', 'Basic', 2], ['leavePay', 'Paid leave', 2], ['holidayPay', 'Holiday', 2], ['otPay', 'OT pay', 2], ['nightPay', 'Night diff', 2],
    ['gross', 'Gross', 2], ['deductions', 'Deductions', 2], ['net', 'Net pay', 2]
  ];
  function compute(from, to) {
    // Everyone who was active in the period, including leavers whose last day falls inside it
    const people = HR.employees().filter((e) => e.status === 'Active' || (e.status === 'Inactive' && e.lastDay && e.lastDay >= from));
    const lines = people.map((e) => HR.payLine(e, from, to));
    return { id: ERP.uid('PR'), periodStart: from, periodEnd: to, createdAt: new Date().toISOString(), createdBy: HR.user.name, lines,
      totals: lines.reduce((t, l) => { ['gross', 'deductions', 'net', 'tax', 'employerCost'].forEach((k) => { t[k] = r2(t[k] + (l[k] || 0)); }); return t; }, { gross: 0, deductions: 0, net: 0, tax: 0, employerCost: 0 }) };
  }

  HR.view('payroll', {
    render(el) {
      if (!period) { // start on the last finished period, or the current one if there is no attendance before it
        const prev = HR.previousPeriod();
        period = ERP.get(HR.K.att, []).some((r) => r.date >= prev.from && r.date <= prev.to) ? prev : HR.currentPeriod();
      }
      const runs = ERP.get(HR.K.runs, []);
      const saved = runs.find((r) => r.periodStart === period.from && r.periodEnd === period.to);
      const run = saved || (draft && draft.periodStart === period.from && draft.periodEnd === period.to ? draft : (draft = compute(period.from, period.to)));
      const att = ERP.get(HR.K.att, []).filter((r) => r.date >= period.from && r.date <= period.to);
      const open = att.filter((r) => !r.timeOut).length;
      const below = run.lines.filter((l) => l.belowMinimum);
      const pend = HR.pendingLeave().filter((r) => r.end >= period.from && r.start <= period.to);
      const noIds = run.lines.filter((l) => { const e = HR.emp(l.employeeId); return e && (!e.sssNo || !e.philhealthNo || !e.pagibigNo); });
      const checks = [
        [open === 0, open ? open + ' time record(s) have no time out and are not paid. Fix them in Time and attendance.' : 'All time records are complete.'],
        [below.length === 0, below.length ? 'Below minimum wage: ' + below.map((l) => l.name + ' (' + peso(l.dailyRate) + '/day)').join(', ') + '.' : 'Everyone is at or above the minimum wage.'],
        [pend.length === 0, pend.length ? pend.length + ' leave request(s) in this period are still pending and not paid yet.' : 'No pending leave in this period.'],
        [noIds.length === 0, noIds.length ? 'Missing SSS, PhilHealth or Pag-IBIG number: ' + noIds.map((l) => l.name).join(', ') + '. Contributions cannot be remitted for them.' : 'Everyone has SSS, PhilHealth and Pag-IBIG numbers.']
      ];
      const step = saved ? 3 : 2;
      const presets = [['Previous period', HR.previousPeriod()], ['Current period', HR.currentPeriod()]];

      el.innerHTML = '<div class="hr-title"><div><h2>Payroll</h2><p class="muted small">Semi-monthly pay from attendance, holidays, overtime, night differential and paid leave. Saved runs go to Finance (payroll cost) and BI.</p></div></div>' +
        '<div class="card"><ol class="hr-steps"><li class="done">1. Hours come in from Time and attendance</li><li class="' + (step >= 2 ? 'done' : '') + '">2. Review the checks and the pay table</li><li class="' + (step >= 3 ? 'done' : '') + '">3. Save the run (shared with Finance)</li></ol>' +
        '<div class="row"><div class="chips" id="pp">' + presets.map(([l, p]) => '<button class="chip' + (p.from === period.from && p.to === period.to ? ' on' : '') + '" data-from="' + p.from + '" data-to="' + p.to + '">' + l + '</button>').join('') + '</div>' +
        '<label>Period start <input type="date" id="pay-from" value="' + period.from + '"></label><label>Period end <input type="date" id="pay-to" value="' + period.to + '"></label>' +
        (saved ? '<span class="badge ok">Saved ' + esc(new Date(saved.createdAt).toLocaleDateString('en-PH')) + '</span><button class="btn btn-ghost btn-sm" id="pay-redo">Recompute</button>' : '<button class="btn btn-orange" id="pay-save">Save payroll run</button>') + '</div></div>' +
        '<div class="grid hr-kpis">' + HR.kpi('Gross pay', peso(run.totals.gross)) + HR.kpi('Deductions', peso(run.totals.deductions)) + HR.kpi('Net pay to release', peso(run.totals.net)) + HR.kpi('Employer contributions', peso(run.totals.employerCost || 0), '', 'SSS, EC, PhilHealth, Pag-IBIG on top of gross') + HR.kpi('Employees paid', run.lines.filter((l) => l.gross > 0).length) + '</div>' +
        '<div class="card"><h3>Pre-payroll checks</h3><ul class="hr-checks">' + checks.map(([ok, t]) => '<li class="' + (ok ? 'ok' : 'bad') + '">' + HR.icon(ok ? 'check' : 'alert') + esc(t) + '</li>').join('') + '</ul></div>' +
        '<div class="card"><div class="table-wrap"><table><thead><tr>' + payCols.map((c) => '<th class="' + (c[2] ? 'num' : '') + '">' + c[1] + '</th>').join('') + '<th></th></tr></thead><tbody>' +
        run.lines.map((l, i) => '<tr>' + payCols.map((c) => '<td class="' + (c[2] ? 'num' : '') + '">' + (c[0] === 'name' ? HR.person(HR.emp(l.employeeId) || { id: l.employeeId, firstName: l.name, lastName: '' }, l.position) : c[2] === 2 ? peso(l[c[0]]) : esc(l[c[0]])) +
          (c[0] === 'name' && l.belowMinimum ? ' <span class="badge bad">Below min</span>' : '') + '</td>').join('') + '<td><button class="btn btn-ghost btn-sm" data-slip="' + i + '">Payslip</button></td></tr>').join('') +
        '</tbody><tfoot><tr><td colspan="10">Total</td><td class="num">' + peso(run.totals.gross) + '</td><td class="num">' + peso(run.totals.deductions) + '</td><td class="num">' + peso(run.totals.net) + '</td><td></td></tr></tfoot></table></div></div>' +
        '<div class="card"><h3>Saved payroll runs</h3><div class="table-wrap"><table><thead><tr><th>Period</th><th>Saved</th><th class="num">Employees</th><th class="num">Gross</th><th class="num">Net</th><th></th></tr></thead><tbody>' +
        (runs.slice().reverse().map((r) => '<tr><td>' + esc(r.periodStart) + ' to ' + esc(r.periodEnd) + '</td><td>' + esc(new Date(r.createdAt).toLocaleString('en-PH')) + (r.createdBy ? ' · ' + esc(r.createdBy) : '') + '</td><td class="num">' + r.lines.length +
          '</td><td class="num">' + peso(r.totals.gross) + '</td><td class="num">' + peso(r.totals.net) + '</td><td><button class="btn btn-ghost btn-sm" data-open="' + esc(r.id) + '">Open</button> <button class="btn btn-ghost btn-sm" data-del="' + esc(r.id) + '">Delete</button></td></tr>').join('') ||
          '<tr><td colspan="6" class="muted">No saved runs yet.</td></tr>') + '</tbody></table></div></div>';

      const setPeriod = (from, to) => { if (from && to && from <= to) { period = { from, to }; draft = null; HR.render(); } };
      el.querySelector('#pp').addEventListener('click', (ev) => { const b = ev.target.closest('[data-from]'); if (b) setPeriod(b.dataset.from, b.dataset.to); });
      el.querySelector('#pay-from').addEventListener('change', (ev) => setPeriod(ev.target.value, period.to));
      el.querySelector('#pay-to').addEventListener('change', (ev) => setPeriod(period.from, ev.target.value));
      const sv = el.querySelector('#pay-save');
      if (sv) sv.addEventListener('click', () => { ERP.add(HR.K.runs, run); HR.log('', 'saved payroll run ' + run.periodStart + ' to ' + run.periodEnd + ' (net ' + peso(run.totals.net) + ')'); draft = null; HR.render(); });
      const redo = el.querySelector('#pay-redo');
      if (redo) redo.addEventListener('click', () => { if (window.confirm('Replace the saved run for this period with a fresh computation?')) { ERP.remove(HR.K.runs, saved.id); draft = null; HR.render(); } });
      el.addEventListener('click', (ev) => {
        const t = ev.target.dataset;
        if (t.slip !== undefined) HR.showPayslip(run, run.lines[t.slip]);
        if (t.open) { const r = runs.find((x) => x.id === t.open); period = { from: r.periodStart, to: r.periodEnd }; HR.render(); }
        if (t.del && window.confirm('Delete this saved payroll run?')) { ERP.remove(HR.K.runs, t.del); HR.render(); }
      });
    }
  });

  /* ---------------- Compliance ---------------- */
  let month = HR.today.slice(0, 7);

  HR.view('compliance', {
    render(el) {
      const st = HR.settings();
      const alerts = HR.alerts();
      const people = HR.employees().filter((e) => e.status !== 'Inactive');
      const clean = people.filter((e) => !R.complianceIssues(e, st, HR.today).length).length;
      const [y, m] = month.split('-').map(Number);
      const from = month + '-01', to = month + '-' + p2(new Date(y, m, 0).getDate());
      // A month is two semi-monthly pay periods; add them up so the per-period caps apply correctly.
      const halves = [HR.periodOf(from), HR.periodOf(to)];
      const rem = HR.employees().filter((e) => e.status !== 'Pre-hire').map((e) => {
        const x = { e, l: { name: e.firstName + ' ' + e.lastName, gross: 0, sss: 0, philhealth: 0, pagibig: 0, tax: 0 }, sssEr: 0, ec: 0, phEr: 0, piEr: 0 };
        halves.forEach((h) => {
          const l = HR.payLine(e, h.from, h.to);
          ['gross', 'sss', 'philhealth', 'pagibig', 'tax'].forEach((k) => { x.l[k] = r2(x.l[k] + l[k]); });
          x.sssEr = r2(x.sssEr + l.sssER); x.ec = r2(x.ec + l.sssEC);
          x.phEr = r2(x.phEr + l.philhealthER); x.piEr = r2(x.piEr + l.pagibigER);
        });
        return x;
      }).filter((x) => x.l.gross > 0);
      const tot = (f) => r2(rem.reduce((t, x) => t + f(x), 0));
      const yr = HR.today.slice(0, 4);
      const thirteenth = HR.employees().filter((e) => e.status !== 'Pre-hire').map((e) => {
        const b = HR.basicYtd(e, yr);
        return { e, basic: b, due: R.thirteenthMonth(b) };
      }).filter((x) => x.basic > 0);
      const dec24 = yr + '-12-24';
      const nextMonth = (n) => { const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + p2(d.getMonth() + 1); };
      const cal = [
        [nextMonth(1) + '-10', 'BIR 1601-C: withholding tax on compensation for ' + month + ' (manual filers, check eFPS group dates)'],
        [nextMonth(1) + '-15', 'SSS, PhilHealth and Pag-IBIG contributions for ' + month + ' (exact day depends on employer number, check)'],
        [dec24, '13th month pay released on or before 24 December (PD 851)'],
        [(Number(yr) + 1) + '-01-31', 'BIR 2316 certificates to employees and BIR 1604-C annual return'],
        [(Number(yr) + 1) + '-01-30', 'DOLE annual reports where required (check)']
      ].sort((a, b) => a[0].localeCompare(b[0]));

      el.innerHTML = '<div class="hr-title"><div><h2>Compliance</h2><p class="muted small">Philippine requirements checked against every employee record: government IDs, health certificates, minimum wage, probation, contracts, contributions and 13th month pay.</p></div></div>' +
        '<div class="grid hr-kpis">' + HR.kpi('To fix now', alerts.filter((a) => a.level === 'bad').length, alerts.some((a) => a.level === 'bad') ? 'bad' : '') + HR.kpi('Coming up (30 days)', alerts.filter((a) => a.level === 'warn').length, alerts.some((a) => a.level === 'warn') ? 'warn' : '') +
        HR.kpi('Fully compliant', clean + ' of ' + people.length, '', 'Current employees and pre-hires') + HR.kpi('13th month due', esc(HR.fmtDate(dec24)), '', R.daysBetween(HR.today, dec24) >= 0 ? R.daysBetween(HR.today, dec24) + ' days left' : 'Past') + '</div>' +
        '<div class="card"><h3>Issues</h3><div class="table-wrap"><table><thead><tr><th>Employee</th><th>Issue</th><th>Level</th><th></th></tr></thead><tbody>' +
        (alerts.map((a) => '<tr><td>' + HR.person(a.emp) + '</td><td class="hr-wrap">' + esc(a.text) + '</td><td><span class="badge ' + a.level + '">' + (a.level === 'bad' ? 'Fix now' : 'Coming up') + '</span></td><td><a class="btn btn-ghost btn-sm" href="#/people/' + esc(a.emp.id) + '/compliance">Open</a></td></tr>').join('') ||
          '<tr><td colspan="4" class="muted">No issues. Everyone is compliant.</td></tr>') + '</tbody></table></div></div>' +
        '<div class="card"><div class="row" style="justify-content:space-between"><h3>Government remittances</h3><div class="row"><label>Month <input type="month" id="rem-m" value="' + month + '"></label><button class="btn btn-ghost btn-sm" id="rem-csv">Export CSV</button></div></div>' +
        '<div class="table-wrap"><table><thead><tr><th>Employee</th><th>SSS no.</th><th class="num">SSS EE</th><th class="num">SSS ER</th><th class="num">EC</th><th class="num">PhilHealth EE</th><th class="num">PhilHealth ER</th><th class="num">Pag-IBIG EE</th><th class="num">Pag-IBIG ER</th><th class="num">BIR tax</th></tr></thead><tbody>' +
        (rem.map((x) => '<tr><td>' + esc(x.l.name) + '</td><td>' + (x.e.sssNo ? esc(x.e.sssNo) : '<span class="badge bad">Missing</span>') + '</td><td class="num">' + peso(x.l.sss) + '</td><td class="num">' + peso(x.sssEr) + '</td><td class="num">' + peso(x.ec) + '</td><td class="num">' + peso(x.l.philhealth) + '</td><td class="num">' + peso(x.phEr) +
          '</td><td class="num">' + peso(x.l.pagibig) + '</td><td class="num">' + peso(x.piEr) + '</td><td class="num">' + peso(x.l.tax) + '</td></tr>').join('') || '<tr><td colspan="10" class="muted">No pay in this month.</td></tr>') + '</tbody>' +
        '<tfoot><tr><td colspan="2">Total to remit</td><td class="num">' + peso(tot((x) => x.l.sss)) + '</td><td class="num">' + peso(tot((x) => x.sssEr)) + '</td><td class="num">' + peso(tot((x) => x.ec)) + '</td><td class="num">' + peso(tot((x) => x.l.philhealth)) + '</td><td class="num">' + peso(tot((x) => x.phEr)) +
        '</td><td class="num">' + peso(tot((x) => x.l.pagibig)) + '</td><td class="num">' + peso(tot((x) => x.piEr)) + '</td><td class="num">' + peso(tot((x) => x.l.tax)) + '</td></tr></tfoot></table></div>' +
        '<p class="small muted">EE = employee share (deducted from pay), ER = employer share, EC = employees\' compensation (employer only). Computed from the 2026 tables: SSS 15% of the monthly salary credit (5% EE, 10% ER), PhilHealth 5% of basic pay split equally, Pag-IBIG 2% each up to ₱10,000. BIR tax is what payroll withheld; minimum wage earners are exempt (RA 10963).</p></div>' +
        '<div class="grid two hr-tight"><div class="card"><h3>13th month pay, ' + yr + '</h3><div class="table-wrap"><table><thead><tr><th>Employee</th><th class="num">Basic earned</th><th class="num">13th month so far</th></tr></thead><tbody>' +
        thirteenth.map((x) => '<tr><td>' + esc(x.e.firstName + ' ' + x.e.lastName) + '</td><td class="num">' + peso(x.basic) + '</td><td class="num">' + peso(x.due) + '</td></tr>').join('') +
        '</tbody><tfoot><tr><td>Total</td><td class="num">' + peso(r2(thirteenth.reduce((t, x) => t + x.basic, 0))) + '</td><td class="num">' + peso(r2(thirteenth.reduce((t, x) => t + x.due, 0))) + '</td></tr></tfoot></table></div>' +
        '<p class="small muted">From attendance recorded in this browser this year. Up to ₱90,000 of 13th month and other benefits is tax-free.</p></div>' +
        '<div class="card"><h3>Deadlines</h3><ul class="hr-deadlines">' + cal.map(([d, t]) => '<li class="' + (d < HR.today ? 'past' : R.daysBetween(HR.today, d) <= 14 ? 'soon' : '') + '"><strong>' + esc(HR.fmtDate(d, true)) + '</strong><span>' + esc(t) + '</span></li>').join('') + '</ul></div></div>';

      el.querySelector('#rem-m').addEventListener('change', (ev) => { if (ev.target.value) { month = ev.target.value; HR.render(); } });
      el.querySelector('#rem-csv').addEventListener('click', () => HR.downloadCsv('hr-remittances-' + month + '.csv',
        [['employeeId', 'name', 'sssNo', 'philhealthNo', 'pagibigNo', 'tin', 'sssEE', 'sssER', 'ec', 'philhealthEE', 'philhealthER', 'pagibigEE', 'pagibigER', 'birTax']].concat(rem.map((x) =>
          [x.e.id, x.l.name, x.e.sssNo, x.e.philhealthNo, x.e.pagibigNo, x.e.tin, x.l.sss, x.sssEr, x.ec, x.l.philhealth, x.phEr, x.l.pagibig, x.piEr, x.l.tax]))));
    }
  });

  /* ---------------- Settings ---------------- */
  const settingFields = [
    ['minimumDailyRate', 'Minimum daily rate (₱)', 1], ['regularHours', 'Regular hours per day', 1],
    ['nightDiffPct', 'Night differential % (check)', 100], ['overtimePct', 'Overtime premium % (check)', 100],
    ['specialHolidayPct', 'Special holiday premium % (check)', 100], ['regularHolidayPct', 'Regular holiday premium % (check)', 100]
  ];
  /** Read-only summary of the contribution and tax tables payroll uses (payroll.js GOV). */
  function govCard() {
    const G = HRPayroll.GOV, pct = (n) => Math.round(n * 1000) / 10 + '%';
    const peso = (n) => '₱' + Number(n).toLocaleString('en-PH', { maximumFractionDigits: 2 });
    const tax = G.taxSemiMonthly.slice().reverse();
    return '<div class="card"><h3>Government contributions and tax, 2026</h3><p class="small muted">Built into payroll. Monthly amounts; each semi-monthly cutoff deducts half.</p><div class="table-wrap"><table><thead><tr><th>Agency</th><th>Employee</th><th>Employer</th><th>Basis</th></tr></thead><tbody>' +
      '<tr><td>SSS</td><td>' + pct(G.sss.eePct) + ' of salary credit</td><td>' + pct(G.sss.erPct) + ' + EC ' + peso(G.sss.ecLow) + ' / ' + peso(G.sss.ecHigh) + '</td><td class="small hr-wrap">Salary credit ' + peso(G.sss.mscMin) + ' to ' + peso(G.sss.mscMax) + ' in ' + peso(G.sss.step) + ' steps (RA 11199, 15% since Jan 2025)</td></tr>' +
      '<tr><td>PhilHealth</td><td>' + pct(G.philhealth.pct / 2) + '</td><td>' + pct(G.philhealth.pct / 2) + '</td><td class="small hr-wrap">' + pct(G.philhealth.pct) + ' of basic pay, floor ' + peso(G.philhealth.floor) + ', ceiling ' + peso(G.philhealth.ceiling) + ' (UHC Act)</td></tr>' +
      '<tr><td>Pag-IBIG</td><td>' + pct(G.pagibig.eePct) + ' (' + pct(G.pagibig.eeLowPct) + ' if ' + peso(G.pagibig.lowLimit) + ' or less)</td><td>' + pct(G.pagibig.erPct) + '</td><td class="small hr-wrap">Up to ' + peso(G.pagibig.maxComp) + ' a month, so at most ' + peso(G.pagibig.maxComp * G.pagibig.eePct) + ' each (HDMF Circular 460)</td></tr>' +
      '</tbody></table></div><h3 class="hr-gap">BIR withholding, semi-monthly</h3><div class="table-wrap"><table><thead><tr><th>Taxable pay per cutoff</th><th>Tax</th></tr></thead><tbody>' +
      '<tr><td>' + peso(tax[0][0]) + ' or less</td><td>₱0</td></tr>' +
      tax.map((b, i) => '<tr><td>Over ' + peso(b[0]) + (tax[i + 1] ? ' to ' + peso(tax[i + 1][0]) : '') + '</td><td>' + (b[1] ? peso(b[1]) + ' + ' : '') + pct(b[2]) + ' of the excess over ' + peso(b[0]) + '</td></tr>').join('') +
      '</tbody></table></div><p class="small muted">TRAIN law table for 2023 onward. Minimum wage earners pay no tax on their minimum wage, holiday, overtime and night differential pay.</p></div>';
  }

  HR.view('settings', {
    render(el) {
      const s = HR.settings();
      const hol = HR.holidays().slice().sort((a, b) => a.date.localeCompare(b.date));
      const pol = HR.policies();
      const tpls = HR.templates();
      const mss = s.minShiftStaff || {};
      el.innerHTML = '<div class="hr-title"><div><h2>Settings</h2><p class="muted small">Company rules every HR page uses. Premiums marked (check) should be confirmed against current DOLE rules. Contribution and tax tables follow the 2026 rules below.</p></div></div>' +
        '<form class="card" id="set-pay"><h3>Pay rules</h3><div class="form-grid">' + settingFields.map(([k, label, mul]) => '<label>' + label + '<input type="number" step="any" name="' + k + '" value="' + Math.round((s[k] || 0) * mul * 1000) / 1000 + '"></label>').join('') +
        ['M', 'A', 'N'].map((c) => '<label>Minimum staff, ' + { M: 'morning', A: 'afternoon', N: 'night' }[c] + '<input type="number" min="0" name="mss' + c + '" value="' + (mss[c] || 0) + '"></label>').join('') +
        '</div><div class="row hr-gap"><button class="btn" type="submit">Save pay rules</button></div></form>' + govCard() +
        '<div class="card"><h3>Holidays</h3><div class="table-wrap"><table><thead><tr><th>Date</th><th>Holiday</th><th>Type</th><th></th></tr></thead><tbody>' +
        hol.map((h) => '<tr><td>' + esc(HR.fmtDate(h.date, true)) + '</td><td>' + esc(h.name) + '</td><td><span class="badge ' + (h.type === 'regular' ? 'bad' : 'warn') + '">' + esc(h.type) + '</span></td><td><button class="btn btn-ghost btn-sm" data-hol-del="' + esc(h.date) + '">Remove</button></td></tr>').join('') +
        '</tbody></table></div><form class="row hr-gap" id="hol-add"><label>Date<input type="date" name="date" required></label><label>Name<input name="name" required></label><label>Type<select name="type"><option value="regular">regular</option><option value="special">special</option></select></label><button class="btn btn-sm" type="submit">Add holiday</button></form></div>' +
        '<form class="card" id="set-pol"><h3>Leave types</h3><div class="table-wrap"><table><thead><tr><th>Code</th><th>Name</th><th class="num">Days a year</th><th>Paid</th><th class="num">Months of service needed</th><th>Basis</th></tr></thead><tbody>' +
        pol.map((p, i) => '<tr><td>' + esc(p.code) + '</td><td>' + esc(p.name) + '</td><td class="num"><input class="hr-num" type="number" min="0" name="d' + i + '" value="' + (p.days === null ? '' : p.days) + '" placeholder="no limit"></td>' +
          '<td><input type="checkbox" name="p' + i + '" value="1"' + (p.paid ? ' checked' : '') + (p.paidBy ? ' disabled title="Paid by ' + esc(p.paidBy) + '"' : '') + '></td><td class="num"><input class="hr-num" type="number" min="0" name="m' + i + '" value="' + (p.minServiceMonths || 0) + '"></td><td class="small">' + esc(p.basis || '') + '</td></tr>').join('') +
        '</tbody></table></div><p class="small muted">Part-timers get the same number of days. Each leave day is paid for their usual hours a shift (set on their profile), so a 4-hour part-timer gets half a day\'s pay per leave day (check with DOLE).</p><div class="row hr-gap"><button class="btn" type="submit">Save leave types</button></div></form>' +
        '<div class="card"><h3>Onboarding and offboarding checklists</h3><p class="small muted">New workflows copy these tasks. Days are counted from the first day (onboarding) or last day (offboarding); negative means before.</p><div class="grid two hr-tight">' +
        tpls.map((t, ti) => '<div><h3>' + esc(t.name) + ' <span class="small muted">(' + esc(t.type) + ')</span></h3><ul class="hr-tpl">' + t.tasks.map((k, ki) => '<li><span>' + esc(k.title) + ' <small class="muted">' + esc(k.owner) + ' · day ' + (k.offset || 0) + '</small></span>' +
          (k.action ? '<span class="badge ok" title="Automatic">auto</span>' : '<button class="btn btn-ghost btn-sm" data-tpl-del="' + ti + ':' + ki + '">Remove</button>') + '</li>').join('') + '</ul>' +
          '<form class="row" data-tpl-add="' + ti + '"><input name="title" placeholder="New task" required><select name="owner">' + HR.options(['HR', 'Manager', 'Employee', 'IT', 'Finance']) + '</select><input class="hr-num" type="number" name="offset" value="0" aria-label="Day"><button class="btn btn-sm" type="submit">Add</button></form></div>').join('') +
        '</div></div>';

      el.querySelector('#set-pay').addEventListener('submit', (ev) => {
        ev.preventDefault();
        const f = ev.target, cur = HR.settings();
        settingFields.forEach(([k, , mul]) => { cur[k] = Number(f[k].value) / mul; });
        cur.minShiftStaff = { M: Number(f.mssM.value), A: Number(f.mssA.value), N: Number(f.mssN.value) };
        ERP.set(HR.K.settings, cur);
        HR.log('', 'pay rules updated');
        HR.render();
      });
      el.querySelector('#hol-add').addEventListener('submit', (ev) => {
        ev.preventDefault();
        const d = Object.fromEntries(new FormData(ev.target));
        ERP.set(HR.K.hol, HR.holidays().filter((h) => h.date !== d.date).concat([d]));
        HR.render();
      });
      el.querySelector('#set-pol').addEventListener('submit', (ev) => {
        ev.preventDefault();
        const f = ev.target;
        ERP.set(HR.K.policies, pol.map((p, i) => Object.assign({}, p, {
          days: f['d' + i].value === '' ? null : Number(f['d' + i].value),
          paid: p.paidBy ? p.paid : f['p' + i].checked,
          minServiceMonths: Number(f['m' + i].value)
        })));
        HR.render();
      });
      el.addEventListener('click', (ev) => {
        const t = ev.target.dataset;
        if (t.holDel) { ERP.set(HR.K.hol, HR.holidays().filter((h) => h.date !== t.holDel)); HR.render(); }
        if (t.tplDel) { const [ti, ki] = t.tplDel.split(':').map(Number); const list = HR.templates(); list[ti].tasks.splice(ki, 1); ERP.set(HR.K.tpl, list); HR.render(); }
      });
      el.querySelectorAll('[data-tpl-add]').forEach((f) => f.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const list = HR.templates();
        const fe = f.elements;
        list[Number(f.dataset.tplAdd)].tasks.push({ title: fe.title.value.trim(), owner: fe.owner.value, offset: Number(fe.offset.value) });
        ERP.set(HR.K.tpl, list);
        HR.render();
      }));
    }
  });
})();
