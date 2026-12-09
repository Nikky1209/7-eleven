/* HR: Directory, employee profile (the central record) and org chart. */
(function () {
  const { esc, peso, $ } = HR;
  const R = HRRules;

  const POSITIONS = ['Store Crew', 'Shift Supervisor', 'Store Manager'];
  const TYPES = ['Probationary', 'Regular', 'Contractual'];

  /* Every field of the employee record, grouped. Used by Edit and by the hire form. */
  HR.EMP_FIELDS = [
    ['Personal', [['firstName', 'First name', 'text', 1], ['lastName', 'Last name', 'text', 1], ['email', 'Email', 'email'], ['phone', 'Mobile number'],
      ['birthDate', 'Birthday', 'date'], ['civilStatus', 'Civil status', 'select', 0, ['Single', 'Married', 'Widowed', 'Separated', 'Solo parent']], ['address', 'Home address']]],
    ['Job and pay', [['position', 'Position', 'select', 1, POSITIONS], ['employmentType', 'Employment type', 'select', 1, TYPES],
      ['workSchedule', 'Full-time or part-time', 'select', 1, ['Full-time', 'Part-time']], ['weeklyHours', 'Most hours a week (part-time)', 'number'], ['hoursPerDay', 'Usual hours a shift (part-time)', 'number'],
      ['department', 'Department'],
      ['managerId', 'Reports to', 'manager'], ['dateHired', 'Start date', 'date', 1], ['contractEnd', 'Contract end (contractual only)', 'date'],
      ['dailyRate', 'Daily rate (₱)', 'number', 1], ['status', 'Status', 'select', 1, ['Pre-hire', 'Active', 'Inactive']],
      ['pin', 'Crew PIN (4 digits, for My HR and the time clock)', 'pin']]],
    ['Government IDs and documents', [['sssNo', 'SSS number'], ['philhealthNo', 'PhilHealth number'], ['pagibigNo', 'Pag-IBIG MID number'], ['tin', 'BIR TIN'],
      ['healthCardExpiry', 'Health certificate valid until', 'date'], ['contractSigned', 'Signed employment contract on file', 'check']]],
    ['Emergency contact', [['emergencyName', 'Name'], ['emergencyRelation', 'Relationship'], ['emergencyPhone', 'Phone']]]
  ];
  const LABEL = {};
  HR.EMP_FIELDS.forEach(([, fs]) => fs.forEach((f) => { LABEL[f[0]] = f[1]; }));

  HR.fieldsHtml = function (sections, v, skip) {
    v = v || {};
    return sections.map(([title, fs]) => '<fieldset class="hr-fs"><legend>' + esc(title) + '</legend><div class="form-grid">' +
      fs.filter((f) => !(skip || []).includes(f[0])).map(([k, label, type, req, opts]) => {
        const val = v[k] === undefined || v[k] === null ? '' : v[k];
        const r = req ? ' required' : '';
        if (type === 'select') return '<label>' + esc(label) + '<select name="' + k + '"' + r + '>' + HR.options(opts, val) + '</select></label>';
        if (type === 'manager') {
          const mgrs = HR.employees().filter((e) => e.status !== 'Inactive' && e.position !== 'Store Crew' && e.id !== v.id);
          return '<label>' + esc(label) + '<select name="' + k + '"><option value="">No manager</option>' + HR.options(mgrs.map((e) => [e.id, e.firstName + ' ' + e.lastName + ' (' + e.position + ')']), val) + '</select></label>';
        }
        if (type === 'pin') return '<label>' + esc(label) + '<input name="' + k + '" inputmode="numeric" maxlength="4" pattern="\\d{4}" autocomplete="off" placeholder="Leave blank to make one" value="' + esc(val) + '"></label>';
        if (type === 'check') return '<label class="check span-all"><input type="checkbox" name="' + k + '" value="1"' + (val ? ' checked' : '') + '> ' + esc(label) + '</label>';
        return '<label>' + esc(label) + '<input name="' + k + '" type="' + (type || 'text') + '"' + (type === 'number' ? ' min="0" step="0.01"' : '') + ' value="' + esc(val) + '"' + r + '></label>';
      }).join('') + '</div></fieldset>').join('');
  };

  /** Turn dialog form data into a clean employee patch. */
  HR.readEmp = function (data) {
    const out = {};
    HR.EMP_FIELDS.forEach(([, fs]) => fs.forEach(([k, , type]) => {
      if (type === 'check') out[k] = data[k] === '1';
      else if (k in data) out[k] = type === 'number' ? Number(data[k]) : String(data[k]).trim();
    }));
    return out;
  };

  /** Crew PIN: 4 digits. Blank gets a new random one. */
  HR.newPin = () => String(Math.floor(1000 + Math.random() * 9000));
  HR.pinOk = function (patch) {
    if (!patch.pin) { patch.pin = HR.newPin(); return true; }
    if (/^\d{4}$/.test(patch.pin)) return true;
    window.alert('The crew PIN must be exactly 4 numbers.');
    return false;
  };

  HR.belowMinOk = function (rate) {
    const min = HR.settings().minimumDailyRate;
    return !(rate < min) || window.confirm('This daily rate is below the Cebu City minimum wage of ' + peso(min) + '. Save anyway?');
  };

  /* ---------------- Edit profile ---------------- */
  HR.editEmployee = function (id) {
    const e = HR.emp(id);
    HR.dialog('Edit ' + e.firstName + ' ' + e.lastName, HR.fieldsHtml(HR.EMP_FIELDS, e), {
      wide: true, submit: 'Save changes',
      onSubmit(data) {
        const patch = HR.readEmp(data);
        if (!HR.pinOk(patch)) return false;
        if (patch.dailyRate !== e.dailyRate && !HR.belowMinOk(patch.dailyRate)) return false;
        const changed = Object.keys(patch).filter((k) => String(patch[k]) !== String(e[k] === undefined ? '' : e[k]));
        if (!changed.length) return;
        if (changed.includes('pin')) patch.pinTemp = true; // HR set it, so HR has to hand it over
        let note = 'profile updated: ' + changed.map((k) => LABEL[k] || k).join(', ');
        if (changed.includes('dailyRate')) note += ' (pay ' + peso(e.dailyRate) + ' → ' + peso(patch.dailyRate) + ')';
        HR.saveEmp(id, patch, note);
      }
    });
  };

  /* ---------------- Directory ---------------- */
  let filter = 'Current', posFilter = '', layout = 'list';

  HR.view('people', {
    render(el, params) {
      if (params[0]) return renderProfile(el, params[0], params[1] || 'overview');
      const all = HR.employees();
      const st = HR.settings();
      const groups = { Current: (e) => e.status !== 'Inactive', Active: (e) => e.status === 'Active', 'Pre-hire': (e) => e.status === 'Pre-hire', Inactive: (e) => e.status === 'Inactive', All: () => true };
      const list = all.filter(groups[filter]).filter((e) => !posFilter || e.position === posFilter);
      el.innerHTML =
        '<div class="hr-title"><div><h2>Directory</h2><p class="muted small">Every person in the store. Open someone to see their full record: job, pay, time, leave, IDs and app access.</p></div>' +
        '<div class="row"><button class="btn btn-ghost btn-sm" id="dir-csv">Export CSV</button><a class="btn btn-sm" href="#/onboarding/new">+ Hire</a></div></div>' +
        '<div class="card"><div class="row hr-toolbar"><div class="chips" id="dir-f">' + Object.keys(groups).map((g) => '<button class="chip' + (g === filter ? ' on' : '') + '" data-f="' + g + '">' + g + ' <span class="muted">' + all.filter(groups[g]).length + '</span></button>').join('') + '</div>' +
        '<select id="dir-pos" aria-label="Position"><option value="">All positions</option>' + HR.options(POSITIONS, posFilter) + '</select>' +
        '<div class="chips hr-push" id="dir-l"><button class="chip' + (layout === 'list' ? ' on' : '') + '" data-l="list">List</button><button class="chip' + (layout === 'cards' ? ' on' : '') + '" data-l="cards">Cards</button></div></div>' +
        (layout === 'list'
          ? '<div class="table-wrap"><table><thead><tr><th>Person</th><th>ID</th><th>Type</th><th>Reports to</th><th>Tenure</th><th class="num">Daily rate</th><th>Alerts</th><th>Status</th></tr></thead><tbody>' +
            (list.map((e) => {
              const iss = R.complianceIssues(e, st, HR.today);
              const bad = iss.filter((i) => i.level === 'bad').length;
              return '<tr><td>' + HR.person(e) + '</td><td>' + esc(e.id) + '</td><td>' + esc(e.employmentType) + '</td><td>' + esc(e.managerId ? HR.name(e.managerId) : '—') + '</td><td>' + esc(R.tenureText(e.dateHired, HR.today)) +
                '</td><td class="num">' + peso(e.dailyRate) + '</td><td>' + (bad ? '<span class="badge bad">' + bad + ' to fix</span>' : iss.length ? '<span class="badge warn">' + iss.length + ' coming up</span>' : '<span class="badge ok">OK</span>') +
                '</td><td>' + HR.statusBadge(e.status) + '</td></tr>';
            }).join('') || '<tr><td colspan="8" class="muted">No one matches this filter.</td></tr>') + '</tbody></table></div>'
          : '<div class="hr-cards">' + (list.map((e) => '<a class="hr-pcard" href="#/people/' + esc(e.id) + '">' + HR.avatar(e, 'lg') + '<strong>' + esc(e.firstName + ' ' + e.lastName) + '</strong><span class="small muted">' + esc(e.position) + '</span>' +
            '<span class="small">' + esc(e.phone || '') + '</span>' + HR.statusBadge(e.status) + '</a>').join('') || HR.empty('No one matches this filter.')) + '</div>') +
        '</div>';
      el.querySelector('#dir-f').addEventListener('click', (ev) => { const b = ev.target.closest('[data-f]'); if (b) { filter = b.dataset.f; HR.render(); } });
      el.querySelector('#dir-l').addEventListener('click', (ev) => { const b = ev.target.closest('[data-l]'); if (b) { layout = b.dataset.l; HR.render(); } });
      el.querySelector('#dir-pos').addEventListener('change', (ev) => { posFilter = ev.target.value; HR.render(); });
      el.querySelector('#dir-csv').addEventListener('click', () => {
        const cols = ['id', 'firstName', 'lastName', 'position', 'employmentType', 'status', 'dateHired', 'dailyRate', 'phone', 'email', 'managerId', 'sssNo', 'philhealthNo', 'pagibigNo', 'tin', 'healthCardExpiry'];
        HR.downloadCsv('hr-directory-' + HR.today + '.csv', [cols].concat(list.map((e) => cols.map((c) => e[c]))));
      });
    }
  });

  HR.downloadCsv = function (name, rows) {
    const csv = rows.map((r) => r.map((v) => { const s = String(v === undefined || v === null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' }));
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
  };

  /* ---------------- Employee profile ---------------- */
  const TABS = [['overview', 'Overview'], ['pay', 'Pay'], ['time', 'Time'], ['timeoff', 'Time off'], ['compliance', 'IDs and compliance'], ['apps', 'Apps and access'], ['activity', 'Activity']];

  function renderProfile(el, id, tab) {
    const e = HR.emp(id);
    if (!e) { el.innerHTML = '<div class="card">' + HR.empty('No employee with ID ' + id + '.') + '<p><a href="#/people">Back to directory</a></p></div>'; return; }
    const st = HR.settings();
    const issues = R.complianceIssues(e, st, HR.today);
    const wf = HR.workflows().find((w) => w.employeeId === id && w.status === 'In progress');
    const mgr = e.managerId ? HR.emp(e.managerId) : null;
    const leave = R.onLeave(id, HR.today, HR.leaveReqs());

    el.innerHTML =
      '<p class="small"><a href="#/people">← Directory</a></p>' +
      '<div class="card hr-profile-head">' + HR.avatar(e, 'xl') +
      '<div><h2>' + esc(e.firstName + ' ' + e.lastName) + ' ' + HR.statusBadge(e.status) + (leave ? ' <span class="badge warn">On leave today</span>' : '') + '</h2>' +
      '<p class="muted">' + esc(e.position) + ' · ' + esc(e.department || 'Store Operations') + ' · ' + esc(e.id) + '</p>' +
      '<div class="hr-facts"><span><small>Reports to</small>' + (mgr ? '<a href="#/people/' + esc(mgr.id) + '">' + esc(mgr.firstName + ' ' + mgr.lastName) + '</a>' : '—') + '</span>' +
      '<span><small>Start date</small>' + esc(HR.fmtDate(e.dateHired, true)) + '</span><span><small>Tenure</small>' + esc(R.tenureText(e.dateHired, HR.today)) + '</span>' +
      '<span><small>Type</small>' + esc(e.employmentType) + '</span><span><small>Mobile</small>' + esc(e.phone || '—') + '</span></div></div>' +
      '<div class="hr-profile-actions"><button class="btn btn-sm" data-a="edit">Edit profile</button><button class="btn btn-ghost btn-sm" data-a="leave">Request time off</button>' +
      (e.status === 'Pre-hire' ? '<button class="btn btn-orange btn-sm" data-a="activate">Activate (first day)</button>' : '') +
      (e.status === 'Active' && !(wf && wf.type === 'offboarding') ? '<button class="btn btn-ghost btn-sm" data-a="offboard">Start offboarding</button>' : '') +
      (e.status === 'Inactive' ? '<button class="btn btn-ghost btn-sm" data-a="rehire">Rehire</button>' : '') + '</div></div>' +
      (wf ? '<a class="notice info hr-wf-banner" href="#/' + wf.type + '/' + esc(wf.id) + '"><strong>' + (wf.type === 'onboarding' ? 'Onboarding' : 'Offboarding') + ' in progress</strong> · ' +
        R.progress(wf).done + ' of ' + R.progress(wf).total + ' tasks done · ' + (wf.type === 'onboarding' ? 'starts ' : 'last day ') + esc(HR.fmtDate(wf.keyDate)) + ' →</a>' : '') +
      '<div class="tabs hr-ptabs" role="tablist">' + TABS.map(([t, l]) => '<a role="tab" href="#/people/' + esc(id) + '/' + t + '" class="' + (t === tab ? 'active' : '') + '">' + l +
        (t === 'compliance' && issues.length ? ' <span class="badge ' + (issues.some((i) => i.level === 'bad') ? 'bad' : 'warn') + '">' + issues.length + '</span>' : '') + '</a>').join('') + '</div>' +
      '<div id="ptab"></div>';

    el.querySelector('.hr-profile-actions').addEventListener('click', (ev) => {
      const a = ev.target.dataset.a;
      if (a === 'edit') HR.editEmployee(id);
      if (a === 'leave') HR.requestLeave(id);
      if (a === 'offboard') HR.startOffboarding(id);
      if (a === 'activate') { HR.activate(id); HR.render(); }
      if (a === 'rehire' && window.confirm('Rehire ' + e.firstName + '? This sets them to Pre-hire and starts onboarding.')) HR.startOnboarding(id, HR.today);
    });
    const box = el.querySelector('#ptab');
    (PTABS[tab] || PTABS.overview)(box, e, issues);
  }

  const dl = (rows) => '<dl class="hr-dl">' + rows.map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + (v === '' || v === undefined || v === null ? '<span class="muted">—</span>' : v) + '</dd>').join('') + '</dl>';

  const PTABS = {
    overview(box, e, issues) {
      const reports = HR.employees().filter((x) => x.managerId === e.id && x.status !== 'Inactive');
      const prob = e.employmentType === 'Probationary' ? R.probationEnd(e) : '';
      box.innerHTML = (issues.length ? '<div class="notice"><strong>Needs attention:</strong> ' + issues.map((i) => esc(i.text)).join(' · ') + ' <a href="#/people/' + esc(e.id) + '/compliance">Fix</a></div>' : '') +
        '<div class="grid two hr-tight">' +
        '<div class="card"><h3>Personal</h3>' + dl([['Email', esc(e.email)], ['Mobile', esc(e.phone)], ['Birthday', e.birthDate ? esc(HR.fmtDate(e.birthDate, true)) : ''], ['Civil status', esc(e.civilStatus)], ['Address', esc(e.address)]]) + '</div>' +
        '<div class="card"><h3>Job</h3>' + dl([['Position', esc(e.position)], ['Department', esc(e.department)], ['Employment type', esc(e.employmentType)],
          ['Schedule', HR.isPartTime(e) ? 'Part-time, up to ' + esc(e.weeklyHours) + ' hours a week, about ' + esc(HR.leaveHours(e)) + ' hours a shift' : 'Full-time'],
          ['Probation ends', prob ? esc(HR.fmtDate(prob, true)) + ' <span class="small muted">(6 months, Labor Code Art. 296)</span>' : ''],
          ['Contract ends', e.contractEnd ? esc(HR.fmtDate(e.contractEnd, true)) : ''], ['Direct reports', reports.map((r) => '<a href="#/people/' + esc(r.id) + '">' + esc(r.firstName + ' ' + r.lastName) + '</a>').join(', ')]]) + '</div>' +
        '<div class="card"><h3>Emergency contact</h3>' + dl([['Name', esc(e.emergencyName)], ['Relationship', esc(e.emergencyRelation)], ['Phone', esc(e.emergencyPhone)]]) + '</div>' +
        '<div class="card"><h3>Recent activity</h3>' + activityList(e.id, 4) + '</div></div>';
    },

    pay(box, e) {
      const st = HR.settings();
      const hourly = e.dailyRate / (st.regularHours || 8);
      const y = HR.today.slice(0, 4);
      const ytd = { basic: HR.basicYtd(e, y) };
      const per = HR.currentPeriod();
      const cur = HR.payLine(e, per.from, per.to);
      const tax = R.taxEstimate(e, st);
      const runs = ERP.get(HR.K.runs, []).map((r) => ({ r, l: r.lines.find((l) => l.employeeId === e.id) })).filter((x) => x.l).reverse();
      box.innerHTML = '<div class="grid hr-kpis">' +
        HR.kpi('Daily rate', peso(e.dailyRate), e.dailyRate < st.minimumDailyRate ? 'bad' : '', e.dailyRate < st.minimumDailyRate ? 'Below the ' + peso(st.minimumDailyRate) + ' minimum' : 'Hourly ' + peso(hourly)) +
        HR.kpi('This pay period so far', peso(cur.gross), '', esc(per.from + ' to ' + per.to)) +
        HR.kpi('13th month earned (' + y + ')', peso(R.thirteenthMonth(ytd.basic)), '', 'Basic pay this year ÷ 12 (PD 851)' + (e.ytdOpening && String(e.ytdOpening.year) === y ? '<br>Includes ' + peso(e.ytdOpening.basic) + ' basic pay up to ' + esc(HR.fmtDate(e.ytdOpening.upTo)) + ', carried over from before the time records' : '')) +
        HR.kpi('Withholding tax', tax.mwe ? 'Exempt' : peso(tax.perPeriod) + '/period', '', tax.mwe ? 'Minimum wage earner' : 'Estimate, BIR semi-monthly table') + '</div>' +
        '<div class="card"><div class="row" style="justify-content:space-between"><h3>Payslips from saved payroll runs</h3><a class="btn btn-ghost btn-sm" href="#/payroll">Go to Payroll</a></div>' +
        '<div class="table-wrap"><table><thead><tr><th>Period</th><th class="num">Days</th><th class="num">Gross</th><th class="num">Deductions</th><th class="num">Net</th><th></th></tr></thead><tbody>' +
        (runs.map(({ r, l }, i) => '<tr><td>' + esc(r.periodStart + ' to ' + r.periodEnd) + '</td><td class="num">' + l.days + '</td><td class="num">' + peso(l.gross) + '</td><td class="num">' + peso(l.deductions) + '</td><td class="num"><strong>' + peso(l.net) + '</strong></td><td><button class="btn btn-ghost btn-sm" data-slip="' + i + '">Payslip</button></td></tr>').join('') ||
          '<tr><td colspan="6" class="muted">No saved payroll runs include this person yet.</td></tr>') + '</tbody></table></div></div>';
      box.addEventListener('click', (ev) => { const i = ev.target.dataset.slip; if (i !== undefined) HR.showPayslip(runs[i].r, runs[i].l); });
    },

    time(box, e) {
      const from = ERP.addDays(HR.today, -13);
      const sched = ERP.get(HR.K.sched, []).filter((s) => s.employeeId === e.id);
      const att = ERP.get(HR.K.att, []).filter((r) => r.employeeId === e.id && r.date >= from && r.date <= HR.today).sort((a, b) => b.date.localeCompare(a.date));
      const past = sched.filter((s) => s.date >= from && s.date < HR.today);
      const showed = past.filter((s) => att.some((r) => r.date === s.date)).length;
      let lates = 0, ot = 0;
      const rows = att.map((r) => {
        const a = HRPayroll.computeAttendance(r, HR.shiftTypes(), HR.settings());
        if (a.lateMin) lates++; ot += a.otMin;
        return '<tr><td>' + esc(HR.fmtDate(r.date)) + '</td><td>' + esc(r.shift) + '</td><td>' + esc(ERP.t12(r.timeIn)) + '</td><td>' + (r.timeOut ? esc(ERP.t12(r.timeOut)) : '<span class="badge warn">On duty</span>') + '</td><td class="num">' +
          (a.lateMin ? '<span class="badge ' + (a.lateMin > 15 ? 'bad' : 'warn') + '">' + a.lateMin + ' min</span>' : '—') + '</td><td class="num">' + (a.open ? '—' : HR.hm(a.workedMin)) + '</td><td class="num">' + (a.otMin ? HR.hm(a.otMin) : '—') + '</td></tr>';
      }).join('');
      const week = Array.from({ length: 7 }, (_, i) => ERP.addDays(HR.mondayOf(HR.today), i));
      const wkHrs = ERP.weekHours(sched, HR.shiftTypes(), e.id, week[0]);
      const over = HR.isPartTime(e) && wkHrs > Number(e.weeklyHours);
      box.innerHTML = '<div class="grid hr-kpis">' + HR.kpi('Attendance, last 14 days', past.length ? Math.round(showed / past.length * 100) + '%' : '—', '', showed + ' of ' + past.length + ' scheduled shifts') +
        HR.kpi('Late arrivals', lates, lates > 2 ? 'warn' : '') + HR.kpi('Overtime', HR.hm(ot)) +
        HR.kpi('Hours this week', wkHrs, over ? 'bad' : '', HR.isPartTime(e) ? (over ? 'Over the ' : 'Part-time limit ') + esc(e.weeklyHours) + (over ? '-hour part-time limit' : ' hours') : 'Scheduled') + '</div>' +
        '<div class="card"><h3>This week</h3><div class="hr-week">' + week.map((d) => {
          const s = sched.find((x) => x.date === d), lv = R.onLeave(e.id, d, HR.leaveReqs());
          return '<div class="' + (d === HR.today ? 'today' : '') + '"><small>' + esc(HR.fmtDate(d)) + '</small><strong>' + (lv ? 'Leave' : s ? esc(HR.shiftName(s.shift)) : 'Off') + '</strong></div>';
        }).join('') + '</div></div>' +
        '<div class="card"><h3>Time records, last 14 days</h3><div class="table-wrap"><table><thead><tr><th>Date</th><th>Shift</th><th>In</th><th>Out</th><th class="num">Late</th><th class="num">Worked</th><th class="num">OT</th></tr></thead><tbody>' +
        (rows || '<tr><td colspan="7" class="muted">No time records.</td></tr>') + '</tbody></table></div></div>';
    },

    timeoff(box, e) {
      const bal = R.balances(e, HR.policies(), HR.leaveReqs(), HR.today);
      const reqs = HR.leaveReqs().filter((r) => r.employeeId === e.id).sort((a, b) => b.start.localeCompare(a.start));
      box.innerHTML = '<div class="hr-bal">' + bal.filter((b) => b.entitled !== 0 || b.used).map((b) => '<div class="kpi"><div class="small muted">' + esc(b.name) + '</div><div class="stat">' + (b.remaining === Infinity ? '∞' : b.remaining) + '</div><div class="small muted">' +
        (b.entitled === Infinity ? b.used + ' used' : b.used + ' of ' + b.entitled + ' used') + (b.pending ? ' · ' + b.pending + ' pending' : '') + '</div></div>').join('') + '</div>' +
        '<p class="small muted">Leave types with 0 days are not shown: the person has not reached the required length of service yet.</p>' +
        '<div class="card"><div class="row" style="justify-content:space-between"><h3>Requests</h3><button class="btn btn-sm" id="p-leave">Request time off</button></div>' + HR.leaveTable(reqs, false) + '</div>';
      box.querySelector('#p-leave').addEventListener('click', () => HR.requestLeave(e.id));
      HR.bindLeaveActions(box);
    },

    compliance(box, e, issues) {
      const has = (v) => (v ? '<span class="badge ok">On file</span> ' + esc(v) : '<span class="badge bad">Missing</span>');
      const hc = e.healthCardExpiry;
      box.innerHTML = (issues.length ? '<div class="card"><h3>To fix</h3><ul class="hr-issues">' + issues.map((i) => '<li class="' + i.level + '">' + esc(i.text) + '</li>').join('') + '</ul></div>' : '<div class="notice info">Everything required is on file.</div>') +
        '<div class="grid two hr-tight"><div class="card"><h3>Government IDs</h3>' + dl(R.GOV_IDS.map(([k, l]) => [l, has(e[k])])) + '</div>' +
        '<div class="card"><h3>Documents</h3>' + dl([['Health certificate', hc ? (hc < HR.today ? '<span class="badge bad">Expired</span> ' : '<span class="badge ok">Valid</span> ') + 'until ' + esc(HR.fmtDate(hc, true)) : '<span class="badge bad">Missing</span>'],
          ['Employment contract', e.contractSigned ? '<span class="badge ok">Signed</span>' : '<span class="badge warn">Not on file</span>'],
          ['Minimum wage', e.dailyRate >= HR.settings().minimumDailyRate ? '<span class="badge ok">Compliant</span>' : '<span class="badge bad">Below minimum</span>']]) + '</div></div>' +
        '<p><button class="btn btn-sm" id="p-edit">Update IDs and documents</button></p>';
      box.querySelector('#p-edit').addEventListener('click', () => HR.editEmployee(e.id));
    },

    apps(box, e) {
      HR.appAccessCard(box, e);
    },

    activity(box, e) {
      box.innerHTML = '<div class="card"><h3>Activity</h3>' + activityList(e.id, 50) + '</div>';
    }
  };

  function activityList(empId, n) {
    const list = ERP.get(HR.K.act, []).filter((a) => !empId || a.employeeId === empId).sort((a, b) => b.at.localeCompare(a.at)).slice(0, n);
    if (!list.length) return HR.empty('Nothing recorded yet.');
    return '<ul class="hr-feed">' + list.map((a) => {
      const e = HR.emp(a.employeeId);
      return '<li>' + (e ? HR.avatar(e, 'sm') : '') + '<span>' + (empId ? '' : '<strong>' + esc(HR.name(a.employeeId)) + '</strong> ') + esc(a.text) +
        '<small>' + esc(HR.fmtDate(a.at.slice(0, 10))) + ' ' + esc(ERP.t12(a.at.slice(11, 16))) + ' · ' + esc(a.by || '') + '</small></span></li>';
    }).join('') + '</ul>';
  }
  HR.activityList = activityList;

  /* ---------------- Org chart ---------------- */
  HR.view('org', {
    render(el) {
      const people = HR.employees().filter((e) => e.status !== 'Inactive');
      const ids = new Set(people.map((e) => e.id));
      const kids = (id) => people.filter((e) => e.managerId === id);
      const roots = people.filter((e) => !e.managerId || !ids.has(e.managerId));
      const node = (e) => {
        const k = kids(e.id);
        return '<li><a class="hr-org-node" href="#/people/' + esc(e.id) + '">' + HR.avatar(e) + '<span><strong>' + esc(e.firstName + ' ' + e.lastName) + '</strong><small>' + esc(e.position) + (e.status !== 'Active' ? ' · ' + esc(e.status) : '') + '</small></span></a>' +
          (k.length ? '<ul' + (k.every((c) => !kids(c.id).length) ? ' class="leaf"' : '') + '>' + k.map(node).join('') + '</ul>' : '') + '</li>';
      };
      el.innerHTML = '<div class="hr-title"><div><h2>Org chart</h2><p class="muted small">Built from each person\'s "Reports to" field. Change it in their profile.</p></div></div>' +
        '<div class="card hr-org-wrap"><ul class="hr-org">' + roots.map(node).join('') + '</ul></div>';
    }
  });
})();
