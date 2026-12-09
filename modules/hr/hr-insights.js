/* HR: Home dashboard, reports, and apps and access. */
(function () {
  const { esc, peso } = HR;
  const R = HRRules;

  /* ---------------- Home ---------------- */
  HR.view('home', {
    render(el) {
      const st = HR.settings();
      const now = ERP.nowTime(), code = ERP.shiftOf(now);
      const active = HR.active();
      const prehire = HR.employees().filter((e) => e.status === 'Pre-hire');
      const onShift = ERP.onDuty(ERP.get(HR.K.sched, []), HR.shiftTypes(), HR.today, now); // part-timers on a rush shift count too
      const att = ERP.get(HR.K.att, []);
      const clockedIn = onShift.filter((s) => att.some((r) => r.date === s.date && r.employeeId === s.employeeId && !r.timeOut)).length;
      const outToday = HR.leaveReqs().filter((r) => r.status === 'Approved' && r.start <= HR.today && r.end >= HR.today);
      const pending = HR.pendingLeave();
      const alerts = HR.alerts();
      const bad = alerts.filter((a) => a.level === 'bad');

      /* To-dos: everything that needs a person to act */
      const todos = [];
      pending.forEach((r) => todos.push({ date: r.start, html: '<span class="hr-todo-ico">' + HR.icon('sun') + '</span><span><strong>Approve time off</strong> · ' + esc(HR.name(r.employeeId)) + ', ' + R.leaveDays(r) + ' day(s) ' + esc(HR.policy(r.type).name.toLowerCase()) + ' from ' + esc(HR.fmtDate(r.start)) +
        (r.reason ? '<small>' + esc(r.reason) + '</small>' : '') + HR.shortNote(r) + '</span><span class="hr-todo-act"><button class="btn btn-sm" data-lv-ok="' + esc(r.id) + '">Approve</button><button class="btn btn-ghost btn-sm" data-lv-no="' + esc(r.id) + '">Decline</button></span>' }));
      HR.openTasks().filter((x) => x.task.due <= ERP.addDays(HR.today, 3)).forEach(({ wf, task }) => todos.push({ date: task.due, html: '<span class="hr-todo-ico">' + HR.icon(wf.type === 'onboarding' ? 'userPlus' : 'userMinus') + '</span><span><strong>' + esc(task.title) + '</strong> · ' + esc(HR.name(wf.employeeId)) +
        '<small>' + esc(task.owner) + ' · ' + (task.due < HR.today ? '<span class="hr-overdue">overdue since ' + esc(HR.fmtDate(task.due)) + '</span>' : 'due ' + esc(HR.fmtDate(task.due))) + '</small></span><span class="hr-todo-act"><a class="btn btn-ghost btn-sm" href="#/' + wf.type + '/' + esc(wf.id) + '">Open</a></span>' }));
      bad.forEach((a) => todos.push({ date: a.due || HR.today, html: '<span class="hr-todo-ico bad">' + HR.icon('shield') + '</span><span><strong>' + esc(a.text) + '</strong> · ' + esc(a.emp.firstName + ' ' + a.emp.lastName) + '<small>Compliance</small></span><span class="hr-todo-act"><a class="btn btn-ghost btn-sm" href="#/people/' + esc(a.emp.id) + '/compliance">Fix</a></span>' }));
      const staff = ERP.staffingData();
      ERP.shortShifts(staff, HR.today, ERP.addDays(HR.today, 13)).forEach((x) => todos.push({ date: x.date, html: '<span class="hr-todo-ico bad">' + HR.icon('clock') + '</span><span><strong>Short shift</strong> · ' + esc(ERP.shortText(x, staff.shiftTypes, x.date > HR.today)) +
        '<small>Add crew to the roster or move someone over</small></span><span class="hr-todo-act"><a class="btn btn-ghost btn-sm" href="#/schedule/' + esc(x.date) + '">Fix</a></span>' }));
      ERP.overHours(staff.schedule, staff.shiftTypes, HR.employees(), HR.today, ERP.addDays(HR.today, 7)).forEach((x) => todos.push({ date: x.week, html: '<span class="hr-todo-ico">' + HR.icon('clock') + '</span><span><strong>Over part-time hours</strong> · ' + esc(HR.name(x.employeeId)) + ', ' + x.hours + ' of ' + x.limit + ' hours the week of ' + esc(HR.fmtDate(x.week)) +
        '<small>Remove a shift so they stay part-time</small></span><span class="hr-todo-act"><a class="btn btn-ghost btn-sm" href="#/schedule/' + esc(x.week) + '">Fix</a></span>' }));
      HR.applicants().filter((a) => a.status === 'New' || (a.status === 'Interview' && (a.interviewAt || '').slice(0, 10) <= ERP.addDays(HR.today, 1) && (a.interviewAt || '').slice(0, 10) >= HR.today)).forEach((a) => {
        const job = HR.jobs().find((j) => j.id === a.jobId) || {};
        const isNew = a.status === 'New';
        todos.push({ date: isNew ? a.appliedAt.slice(0, 10) : a.interviewAt.slice(0, 10), html: '<span class="hr-todo-ico">' + HR.icon('briefcase') + '</span><span><strong>' + (isNew ? 'New application' : 'Interview ' + esc(HR.fmtDate(a.interviewAt.slice(0, 10))) + ', ' + esc(ERP.t12(a.interviewAt.slice(11, 16)))) + '</strong> · ' + esc(a.firstName + ' ' + a.lastName) +
          '<small>' + esc(job.title || '') + (a.preferredShift ? ', wants ' + esc(a.preferredShift.toLowerCase()) + ' shift' : '') + '</small></span><span class="hr-todo-act"><a class="btn ' + (isNew ? '' : 'btn-ghost ') + 'btn-sm" href="#/hiring/' + esc(a.id) + '">' + (isNew ? 'Review' : 'Open') + '</a></span>' });
      });
      const openRecs = att.filter((r) => !r.timeOut && r.date < ERP.addDays(HR.today, -1));
      if (openRecs.length) todos.push({ date: HR.today, html: '<span class="hr-todo-ico">' + HR.icon('clock') + '</span><span><strong>' + openRecs.length + ' time record(s) missing a time out</strong><small>They are not paid until fixed</small></span><span class="hr-todo-act"><a class="btn btn-ghost btn-sm" href="#/attendance">Open</a></span>' });
      const prev = HR.previousPeriod();
      if (att.some((r) => r.date >= prev.from && r.date <= prev.to) && !ERP.get(HR.K.runs, []).some((r) => r.periodStart === prev.from && r.periodEnd === prev.to)) {
        todos.push({ date: prev.to, html: '<span class="hr-todo-ico">' + HR.icon('peso') + '</span><span><strong>Run payroll for ' + esc(prev.from) + ' to ' + esc(prev.to) + '</strong><small>Period has ended and no run is saved. Finance is waiting for it.</small></span><span class="hr-todo-act"><a class="btn btn-sm" href="#/payroll">Run payroll</a></span>' });
      }
      todos.sort((a, b) => a.date.localeCompare(b.date));

      /* Upcoming: dates worth knowing in the next 30 days */
      const end = ERP.addDays(HR.today, 30);
      const up = [];
      const nextYearly = (md) => { let d = HR.today.slice(0, 4) + '-' + md; if (d < HR.today) d = (Number(HR.today.slice(0, 4)) + 1) + '-' + md; return d; };
      HR.employees().filter((e) => e.status !== 'Inactive').forEach((e) => {
        if (e.birthDate) { const d = nextYearly(e.birthDate.slice(5)); if (d <= end) up.push([d, '🎂', e, 'Birthday']); }
        if (e.dateHired && e.dateHired < HR.today) { const d = nextYearly(e.dateHired.slice(5)); const yrs = Number(d.slice(0, 4)) - Number(e.dateHired.slice(0, 4)); if (d <= end && yrs > 0) up.push([d, '🎉', e, yrs + '-year work anniversary']); }
        if (e.status === 'Pre-hire' && e.dateHired >= HR.today && e.dateHired <= end) up.push([e.dateHired, '👋', e, 'First day']);
        if (e.employmentType === 'Probationary') { const d = R.probationEnd(e); if (d >= HR.today && d <= end) up.push([d, '📋', e, 'Probation ends: regularize?']); }
        if (e.contractEnd && e.contractEnd >= HR.today && e.contractEnd <= end) up.push([e.contractEnd, '📄', e, 'Contract ends']);
      });
      HR.workflows().filter((w) => w.type === 'offboarding' && w.status === 'In progress' && w.keyDate <= end).forEach((w) => up.push([w.keyDate, '🚪', HR.emp(w.employeeId), 'Last day']));
      HR.holidays().filter((h) => h.date >= HR.today && h.date <= end).forEach((h) => up.push([h.date, '★', null, h.name + ' (' + h.type + ' holiday)']));
      up.sort((a, b) => a[0].localeCompare(b[0]));

      const hour = Number(now.slice(0, 2));
      el.innerHTML = '<div class="hr-hello"><div><h2>Good ' + (hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening') + ', ' + esc(HR.user.name) + '</h2><p class="muted">' + esc(HR.fmtDate(HR.today, true)) + ' · ' + esc(HR.shiftName(code)) + ' shift is on</p></div></div>' +
        '<div class="grid hr-kpis">' +
        HR.kpi('Active employees', active.length, '', prehire.length ? '+ ' + prehire.length + ' starting soon' : 'No one starting soon', '#/people') +
        HR.kpi('On shift now', clockedIn + ' / ' + onShift.length, clockedIn < onShift.length ? 'warn' : '', 'clocked in / scheduled', '#/attendance') +
        HR.kpi('Out today', outToday.length, '', outToday.map((r) => HR.name(r.employeeId).split(' ')[0]).join(', ') || 'Everyone is in', '#/timeoff') +
        HR.kpi('Waiting for approval', pending.length, pending.length ? 'warn' : '', 'time off requests', '#/timeoff') +
        HR.kpi('Compliance to fix', bad.length, bad.length ? 'bad' : '', alerts.length - bad.length + ' more coming up', '#/compliance') + '</div>' +
        '<div class="hr-home">' +
        '<div class="card"><h3>To-dos <span class="badge ' + (todos.length ? 'warn' : 'ok') + '">' + todos.length + '</span></h3>' + (todos.length ? '<ul class="hr-todos">' + todos.map((t) => '<li>' + t.html + '</li>').join('') + '</ul>' : HR.empty('All caught up.')) + '</div>' +
        '<div class="hr-home-side"><div class="card"><h3>Next 30 days</h3>' + (up.length ? '<ul class="hr-upcoming">' + up.slice(0, 10).map(([d, ic, e, t]) => '<li><span class="hr-up-date"><strong>' + esc(d.slice(8)) + '</strong>' + esc(HR.fmtDate(d).split(' ')[1] || '') + '</span><span class="hr-up-ico">' + ic + '</span><span>' +
          (e ? '<a href="#/people/' + esc(e.id) + '">' + esc(e.firstName + ' ' + e.lastName) + '</a><small>' + esc(t) + '</small>' : '<strong>' + esc(t) + '</strong>') + '</span></li>').join('') + '</ul>' : HR.empty('Nothing coming up.')) + '</div>' +
        '<div class="card"><h3>Recent activity</h3>' + HR.activityList('', 6) + '</div></div></div>' +
        '<div class="card"><div class="row" style="justify-content:space-between"><h3>HR data used by the other modules</h3><a class="btn btn-ghost btn-sm" href="#/apps">Apps and access</a></div>' + integrationStrip() + '</div>';
      HR.bindLeaveActions(el);
    }
  });

  /** Live list of where HR data goes in the ERP. */
  function integrationStrip() {
    const runs = ERP.get(HR.K.runs, []);
    const now = ERP.nowTime();
    const onShift = ERP.onDuty(ERP.get(HR.K.sched, []), HR.shiftTypes(), HR.today, now).map((s) => HR.name(s.employeeId).split(' ')[0]);
    const lastRun = runs[runs.length - 1];
    const items = [
      ['finance', 'Finance', 'Labor cost in the P&L and payroll cost', lastRun ? 'Last saved run ' + lastRun.periodStart + ' to ' + lastRun.periodEnd : 'No payroll run saved yet'],
      ['bi', 'BI', 'Crew on duty per hour and labor % of sales', ERP.get(HR.K.att, []).length + ' time records available'],
      ['sales', 'Sales', 'Cashier on duty for each sale', 'On shift now: ' + (onShift.join(', ') || 'no one')],
      ['manufacturing', 'Manufacturing', 'Who prepared each food batch', HR.active().length + ' active crew to choose from'],
      ['procurement', 'Procurement', 'Who received each delivery', HR.active().filter((e) => e.position !== 'Store Crew').length + ' supervisors and managers']
    ];
    return '<div class="hr-integrations">' + items.map(([id, name, what, live]) => {
      const can = window.ERP_AUTH && ERP_AUTH.canOpen(id);
      return '<' + (can ? 'a href="' + ERP_ROOT + 'modules/' + id + '/index.html"' : 'div') + ' class="hr-int m-' + id + '"><span class="hr-int-ico">' + ERP_ICON(id) + '</span><span><strong>' + esc(name) + '</strong><small>' + esc(what) + '</small><em>' + esc(live) + '</em></span></' + (can ? 'a' : 'div') + '>';
    }).join('') + '</div>';
  }

  /* ---------------- Reports ---------------- */
  const bars = (rows, fmt) => {
    const max = Math.max(1, ...rows.map((r) => r[1]));
    return '<div class="hbars hr-bars">' + rows.map(([l, v]) => '<div class="hbar"><span class="lbl" title="' + esc(l) + '">' + esc(l) + '</span><span class="bar"><i style="width:' + Math.round(v / max * 100) + '%"></i></span><span class="val">' + (fmt ? fmt(v) : v) + '</span></div>').join('') + '</div>';
  };
  // Pie for share-of-a-whole data: CSS conic-gradient donut plus a legend with value and percent.
  const PIE = ['#007a4d', '#f47b20', '#e4002b', '#2f6fd6', '#8a5cc2', '#00a3a3', '#c9a400', '#7a7a7a'];
  const pie = (rows, fmt, unit, center) => {
    const tot = rows.reduce((t, r) => t + r[1], 0) || 1;
    let at = 0;
    const stops = rows.map(([, v], i) => { const a = at; at += v / tot * 100; return PIE[i % PIE.length] + ' ' + a.toFixed(2) + '% ' + at.toFixed(2) + '%'; });
    return '<div class="hr-pie-wrap"><div class="hr-pie" role="img" aria-label="' + esc(rows.map(([l, v]) => l + ' ' + v).join(', ')) + '" style="background:conic-gradient(' + stops.join(',') + ')"><span>' + (center || tot) + '<small>' + esc(unit || 'people') + '</small></span></div>' +
      '<ul class="hr-pie-legend">' + rows.map(([l, v], i) => '<li><i style="background:' + PIE[i % PIE.length] + '"></i><span>' + esc(l) + '</span><strong>' + (fmt ? fmt(v) : v) + '</strong><em>' + Math.round(v / tot * 100) + '%</em></li>').join('') + '</ul></div>';
  };
  let days = 30;

  HR.view('reports', {
    render(el) {
      const st = HR.settings();
      const cur = HR.employees().filter((e) => e.status === 'Active');
      const from = ERP.addDays(HR.today, -days + 1);
      const att = ERP.get(HR.K.att, []).filter((r) => r.date >= from && r.date <= HR.today);
      const sched = ERP.get(HR.K.sched, []).filter((s) => s.date >= from && s.date < HR.today);
      const count = (list, key) => { const m = {}; list.forEach((x) => { m[x[key]] = (m[x[key]] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
      const per = cur.map((e) => {
        let late = 0, ot = 0, lateN = 0;
        att.filter((r) => r.employeeId === e.id).forEach((r) => { const a = HRPayroll.computeAttendance(r, HR.shiftTypes(), st); late += a.lateMin; ot += a.otMin; if (a.lateMin) lateN++; });
        const sch = sched.filter((s) => s.employeeId === e.id);
        const showed = sch.filter((s) => att.some((r) => r.employeeId === e.id && r.date === s.date)).length;
        return { e, late, lateN, ot, rate: sch.length ? Math.round(showed / sch.length * 100) : 100 };
      });
      const totSched = sched.length, totShow = sched.filter((s) => att.some((r) => r.employeeId === s.employeeId && r.date === s.date)).length;
      // Labor cost per semi-monthly period, last 4 periods fully covered by time records
      const periods = [];
      const firstRec = ERP.get(HR.K.att, []).reduce((m, r) => (!m || r.date < m ? r.date : m), '');
      let p = HR.currentPeriod();
      // Older periods (before the time records start) come from their saved payroll run
      const savedRun = (pp) => ERP.get(HR.K.runs, []).find((r) => r.periodStart === pp.from && r.periodEnd === pp.to);
      for (let i = 0; i < 4 && (i === 0 || (firstRec && p.from >= firstRec) || savedRun(p)); i++) { periods.unshift(p); p = HR.periodOf(ERP.addDays(p.from, -1)); }
      const cost = periods.map((pp) => [pp.from.slice(5) + ' to ' + pp.to.slice(5), Math.round(firstRec && pp.from >= firstRec ? HR.employees().reduce((t, e) => t + HR.payLine(e, pp.from, pp.to).gross, 0) : (savedRun(pp) ? savedRun(pp).totals.gross : 0))]);
      const yr = HR.today.slice(0, 4);
      const leaveUsed = HR.policies().map((pol) => [pol.name, HR.leaveReqs().filter((r) => r.type === pol.code && r.status === 'Approved').reduce((t, r) => t + R.overlapDays(r, yr + '-01-01', yr + '-12-31'), 0)]).filter((x) => x[1]);
      const left = HR.employees().filter((e) => e.status === 'Inactive' && (e.lastDay || '').slice(0, 4) === yr).length;
      const avgTenure = cur.length ? Math.round(cur.reduce((t, e) => t + R.tenureMonths(e.dateHired, HR.today), 0) / cur.length) : 0;

      el.innerHTML = '<div class="hr-title"><div><h2>Reports</h2><p class="muted small">Live from the employee records, roster, attendance and leave in this browser.</p></div>' +
        '<div class="row"><div class="chips" id="rp-d">' + [7, 14, 30].map((d) => '<button class="chip' + (d === days ? ' on' : '') + '" data-d="' + d + '">Last ' + d + ' days</button>').join('') + '</div>' +
        '<button class="btn btn-ghost btn-sm" id="rp-csv">Export CSV</button></div></div>' +
        '<div class="grid hr-kpis">' + HR.kpi('Headcount', cur.length, '', HR.employees().filter((e) => e.status === 'Pre-hire').length + ' pre-hire') +
        HR.kpi('Attendance rate', totSched ? Math.round(totShow / totSched * 100) + '%' : '—', '', totShow + ' of ' + totSched + ' shifts, last ' + days + ' days') +
        HR.kpi('Average tenure', Math.floor(avgTenure / 12) + 'y ' + (avgTenure % 12) + 'm') + HR.kpi('Left this year', left, '', 'Turnover ' + (cur.length + left ? Math.round(left / (cur.length + left) * 100) : 0) + '%') + '</div>' +
        '<div class="grid two hr-tight">' +
        '<div class="card"><h3>Headcount by position</h3>' + bars(count(cur, 'position')) + '<h3 class="hr-sub">By employment type</h3>' + bars(count(cur, 'employmentType')) + '<h3 class="hr-sub">Full-time and part-time</h3>' + bars(count(cur.map((e) => Object.assign({}, e, { workSchedule: e.workSchedule || 'Full-time' })), 'workSchedule')) + '</div>' +
        '<div class="card"><h3>Gross pay per pay period</h3>' + pie(cost, (v) => peso(v), 'total pay', '₱' + (cost.reduce((t, c) => t + c[1], 0) / 1000).toFixed(1) + 'k') + '<p class="small muted">Same pay rules as Payroll. The current period is still running.</p></div>' +
        '<div class="card"><h3>Attendance rate by person</h3>' + bars(per.map((x) => [x.e.firstName + ' ' + x.e.lastName[0] + '.', x.rate]).sort((a, b) => a[1] - b[1]), (v) => v + '%') + '</div>' +
        '<div class="card"><h3>Late minutes by person</h3>' + bars(per.map((x) => [x.e.firstName + ' ' + x.e.lastName[0] + '.', x.late]).sort((a, b) => b[1] - a[1]), (v) => v + ' min') + '</div>' +
        '<div class="card"><h3>Overtime by person</h3>' + bars(per.map((x) => [x.e.firstName + ' ' + x.e.lastName[0] + '.', x.ot]).sort((a, b) => b[1] - a[1]), (v) => HR.hm(v)) + '</div>' +
        '<div class="card"><h3>Leave used, ' + yr + '</h3>' + (leaveUsed.length ? bars(leaveUsed, (v) => v + ' days') : HR.empty('No approved leave yet.')) + '</div></div>';

      el.querySelector('#rp-d').addEventListener('click', (ev) => { const b = ev.target.closest('[data-d]'); if (b) { days = Number(b.dataset.d); HR.render(); } });
      el.querySelector('#rp-csv').addEventListener('click', () => HR.downloadCsv('hr-report-last-' + days + '-days.csv',
        [['employeeId', 'name', 'position', 'type', 'tenureMonths', 'attendanceRatePct', 'lateCount', 'lateMinutes', 'overtimeMinutes']].concat(per.map((x) =>
          [x.e.id, x.e.firstName + ' ' + x.e.lastName, x.e.position, x.e.employmentType, R.tenureMonths(x.e.dateHired, HR.today), x.rate, x.lateN, x.late, x.ot]))));
    }
  });

  /* ---------------- Apps and access ---------------- */
  function setApp(empId, appId, on) {
    const e = HR.emp(empId);
    const app = HR.appList().find((a) => a.id === appId);
    HR.saveEmp(empId, { apps: Object.assign({}, e.apps, { [appId]: on }) }, (on ? 'given access to ' : 'access removed from ') + app.name);
  }

  HR.appAccessCard = function (box, e) {
    const apps = HR.appList();
    box.innerHTML = '<div class="card"><h3>Apps and access</h3><p class="small muted">Access follows the employee record: onboarding turns on the POS login and offboarding turns everything off.</p><ul class="hr-apps-list">' +
      apps.map((a) => '<li><span class="hr-int-ico m-' + esc(a.module) + '">' + ERP_ICON(a.module) + '</span><span><strong>' + esc(a.name) + '</strong><small>' + esc(a.owner) + '</small></span>' +
        '<label class="hr-switch"><input type="checkbox" data-app="' + esc(a.id) + '"' + ((e.apps || {})[a.id] ? ' checked' : '') + (e.status === 'Inactive' ? ' disabled' : '') + '><i></i><span class="sr">' + esc(a.name) + '</span></label></li>').join('') + '</ul></div>';
    box.addEventListener('change', (ev) => { const id = ev.target.dataset.app; if (id) { setApp(e.id, id, ev.target.checked); HR.render(); } });
  };

  HR.view('apps', {
    render(el) {
      const apps = HR.appList();
      const people = HR.employees().filter((e) => e.status !== 'Inactive');
      const leavers = HR.employees().filter((e) => e.status === 'Inactive' && Object.values(e.apps || {}).some(Boolean));
      el.innerHTML = '<div class="hr-title"><div><h2>Apps and access</h2><p class="muted small">One place to see who can use which part of the store system. Access is part of the employee record, so hiring and offboarding change it automatically.</p></div></div>' +
        (leavers.length ? '<div class="notice"><strong>Inactive employees still have access:</strong> ' + leavers.map((e) => esc(e.firstName + ' ' + e.lastName)).join(', ') + '. Turn it off below.</div>' : '') +
        '<div class="hr-app-grid">' + apps.map((a) => {
          const n = people.filter((e) => (e.apps || {})[a.id]).length;
          const can = window.ERP_AUTH && ERP_AUTH.canOpen(a.module);
          return '<div class="card hr-app m-' + esc(a.module) + '"><span class="hr-int-ico">' + ERP_ICON(a.module) + '</span><strong>' + esc(a.name) + '</strong><small class="muted">' + esc(a.owner) + '</small>' +
            '<span class="small">' + n + ' of ' + people.length + ' people</span>' + (can ? '<a class="small" href="' + ERP_ROOT + 'modules/' + a.module + '/index.html">Open module →</a>' : '') + '</div>';
        }).join('') + '</div>' +
        '<div class="card"><h3>Access by person</h3><div class="table-wrap"><table class="hr-matrix"><thead><tr><th>Employee</th>' + apps.map((a) => '<th>' + esc(a.name.split(' (')[0]) + '</th>').join('') + '</tr></thead><tbody>' +
        HR.employees().filter((e) => e.status !== 'Inactive' || Object.values(e.apps || {}).some(Boolean)).map((e) => '<tr><td>' + HR.person(e, e.position + ' · ' + e.status) + '</td>' + apps.map((a) => '<td><label class="hr-switch"><input type="checkbox" data-emp="' + esc(e.id) + '" data-app="' + esc(a.id) + '"' + ((e.apps || {})[a.id] ? ' checked' : '') + '><i></i><span class="sr">' + esc(a.name + ' for ' + e.firstName) + '</span></label></td>').join('') + '</tr>').join('') +
        '</tbody></table></div><p class="small muted">Prototype: this is the access record HR keeps (<code>hr.employees[].apps</code>). The demo logins in data/accounts.js are still one per group.</p></div>';
      el.addEventListener('change', (ev) => { const t = ev.target.dataset; if (t.emp && t.app) { setApp(t.emp, t.app, ev.target.checked); HR.render(); } });
    }
  });
})();
