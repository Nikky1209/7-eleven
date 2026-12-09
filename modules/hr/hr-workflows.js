/* HR: onboarding and offboarding workflows, and the hire form.
 * A workflow is a checklist made from a template (Settings). Some tasks also act
 * on the employee record when ticked, e.g. "Revoke POS and system access". */
(function () {
  const { esc, peso } = HR;
  const R = HRRules;
  const ACTION_HINT = {
    contract: 'Marks the signed contract as on file',
    'grant-pos': 'Turns on their POS cashier login',
    activate: 'Makes them Active, so they appear on the roster and payroll',
    'revoke-apps': 'Turns off every app login',
    deactivate: 'Sets status to Inactive and clears shifts after the last day'
  };
  const OWNERS = ['HR', 'Manager', 'Employee', 'IT', 'Finance'];

  HR.activate = function (id) {
    const e = HR.emp(id);
    if (!e || e.status === 'Active') return;
    HR.saveEmp(id, { status: 'Active' }, 'activated: first day at work, now on roster and payroll');
    const wf = HR.workflows().find((w) => w.employeeId === id && w.type === 'onboarding' && w.status === 'In progress');
    if (wf) { const t = wf.tasks.find((x) => x.action === 'activate'); if (t && !t.done) setTask(wf.id, t.id, true, true); }
  };

  HR.startOnboarding = function (empId, startDate) {
    const tpl = HR.templates().find((t) => t.type === 'onboarding');
    const wf = R.buildWorkflow(tpl, empId, startDate, ERP.uid);
    ERP.add(HR.K.wf, wf);
    HR.saveEmp(empId, { status: 'Pre-hire', dateHired: startDate }, 'onboarding started, first day ' + startDate);
    HR.go('#/onboarding/' + wf.id);
  };

  HR.startOffboarding = function (empId) {
    const e = HR.emp(empId);
    HR.dialog('Offboard ' + e.firstName + ' ' + e.lastName,
      '<div class="form-grid"><label>Last working day<input type="date" name="lastDay" required value="' + (e.contractEnd && e.contractEnd >= HR.today ? e.contractEnd : ERP.addDays(HR.today, 30)) + '"></label>' +
      '<label>Reason<select name="reason">' + HR.options(['Resignation', 'End of contract', 'Termination (just cause)', 'Retirement', 'Other']) + '</select></label>' +
      '<label class="span-all">Notes<textarea name="notes" rows="2"></textarea></label></div>' +
      '<p class="small muted">Resigning employees give 30 days written notice (Labor Code Art. 300). The checklist includes final pay and the Certificate of Employment.</p>', {
      submit: 'Start offboarding',
      onSubmit(d) {
        const tpl = HR.templates().find((t) => t.type === 'offboarding');
        const wf = Object.assign(R.buildWorkflow(tpl, empId, d.lastDay, ERP.uid), { reason: d.reason, notes: d.notes });
        ERP.add(HR.K.wf, wf);
        HR.log(empId, 'offboarding started (' + d.reason.toLowerCase() + '), last day ' + d.lastDay);
        setTimeout(() => HR.go('#/offboarding/' + wf.id));
      }
    });
  };

  /** Tick or untick a task. Runs the task's action the first time it is ticked. */
  function setTask(wfId, taskId, done, quiet) {
    const list = HR.workflows();
    const wf = list.find((w) => w.id === wfId);
    const t = wf.tasks.find((x) => x.id === taskId);
    t.done = done;
    t.doneAt = done ? HR.today : '';
    t.doneBy = done ? HR.user.name : '';
    const e = HR.emp(wf.employeeId);
    if (done && !quiet) {
      if (t.action === 'contract') HR.saveEmp(e.id, { contractSigned: true });
      if (t.action === 'grant-pos') HR.saveEmp(e.id, { apps: Object.assign({}, e.apps, { pos: true }) }, 'POS cashier login turned on');
      if (t.action === 'revoke-apps') HR.saveEmp(e.id, { apps: {} }, 'all app logins turned off');
      if (t.action === 'deactivate') {
        HR.saveEmp(e.id, { status: 'Inactive', lastDay: wf.keyDate }, 'set to Inactive, last day ' + wf.keyDate);
        ERP.set(HR.K.sched, ERP.get(HR.K.sched, []).filter((s) => !(s.employeeId === e.id && s.date > wf.keyDate)));
      }
    }
    const p = R.progress(wf);
    const wasDone = wf.status === 'Completed';
    wf.status = p.done === p.total ? 'Completed' : 'In progress';
    ERP.set(HR.K.wf, list);
    if (done && t.action === 'activate' && !quiet) HR.activate(e.id);
    if (wf.status === 'Completed' && !wasDone) HR.log(e.id, wf.type + ' completed');
    else if (!quiet) HR.log(e.id, (done ? 'completed task: ' : 'reopened task: ') + t.title);
  }

  /* ---------------- List pages ---------------- */
  function listPage(el, type) {
    const all = HR.workflows().filter((w) => w.type === type);
    const open = all.filter((w) => w.status === 'In progress'), done = all.filter((w) => w.status === 'Completed');
    const row = (w) => {
      const p = R.progress(w), e = HR.emp(w.employeeId);
      const overdue = w.tasks.filter((t) => !t.done && t.due < HR.today).length;
      return '<a class="hr-wf-row" href="#/' + type + '/' + esc(w.id) + '">' + HR.avatar(e) + '<span class="hr-wf-who"><strong>' + esc(HR.name(w.employeeId)) + '</strong><small>' + esc(e ? e.position : '') +
        (w.reason ? ' · ' + esc(w.reason) : '') + '</small></span><span class="small">' + (type === 'onboarding' ? 'First day' : 'Last day') + '<br><strong>' + esc(HR.fmtDate(w.keyDate)) + '</strong></span>' +
        '<span class="hr-progress"><i style="width:' + p.pct + '%"></i></span><span class="small">' + p.done + '/' + p.total + (overdue ? ' <span class="badge bad">' + overdue + ' overdue</span>' : '') + '</span>' + HR.statusBadge(w.status) + '</a>';
    };
    const title = type === 'onboarding' ? 'Onboarding' : 'Offboarding';
    el.innerHTML = '<div class="hr-title"><div><h2>' + title + '</h2><p class="muted small">' +
      (type === 'onboarding' ? 'Each new hire gets the same checklist: contract, government IDs, health certificate, payroll, POS login, uniform and training.' : 'Each leaver gets the same checklist: clearance, return of company items, access removed, final pay and Certificate of Employment.') + '</p></div>' +
      '<div class="row">' + (type === 'onboarding' ? '<a class="btn btn-sm" href="#/onboarding/new">+ Hire someone</a>' :
        '<select id="off-who" aria-label="Employee"><option value="">Choose employee…</option>' + HR.options(HR.active().filter((e) => !open.some((w) => w.employeeId === e.id)).map((e) => [e.id, e.firstName + ' ' + e.lastName])) + '</select><button class="btn btn-sm" id="off-go">Start offboarding</button>') + '</div></div>' +
      '<div class="card"><h3>In progress</h3>' + (open.map(row).join('') || HR.empty('Nothing in progress.')) + '</div>' +
      '<div class="card"><h3>Completed</h3>' + (done.map(row).join('') || HR.empty('None yet.')) + '</div>';
    const go = el.querySelector('#off-go');
    if (go) go.addEventListener('click', () => { const v = el.querySelector('#off-who').value; if (v) HR.startOffboarding(v); });
  }

  /* ---------------- Workflow detail ---------------- */
  function detailPage(el, type, id) {
    const wf = HR.workflows().find((w) => w.id === id);
    if (!wf) { el.innerHTML = '<div class="card">' + HR.empty('Workflow not found.') + '</div>'; return; }
    const e = HR.emp(wf.employeeId) || { id: wf.employeeId, firstName: '?', lastName: '' };
    const p = R.progress(wf);
    const byOwner = OWNERS.map((o) => [o, wf.tasks.filter((t) => t.owner === o)]).filter(([, ts]) => ts.length);
    el.innerHTML = '<p class="small"><a href="#/' + type + '">← ' + (type === 'onboarding' ? 'Onboarding' : 'Offboarding') + '</a></p>' +
      '<div class="card hr-profile-head">' + HR.avatar(e, 'xl') + '<div><h2>' + esc(e.firstName + ' ' + e.lastName) + ' ' + HR.statusBadge(wf.status) + '</h2>' +
      '<p class="muted">' + esc(e.position || '') + ' · ' + (type === 'onboarding' ? 'First day ' : 'Last day ') + esc(HR.fmtDate(wf.keyDate, true)) + (wf.reason ? ' · ' + esc(wf.reason) : '') + '</p>' +
      '<div class="hr-progress big"><i style="width:' + p.pct + '%"></i></div><p class="small">' + p.done + ' of ' + p.total + ' tasks done</p></div>' +
      '<div class="hr-profile-actions"><a class="btn btn-ghost btn-sm" href="#/people/' + esc(e.id) + '">Open profile</a>' +
      (type === 'onboarding' && e.status === 'Pre-hire' ? '<button class="btn btn-orange btn-sm" data-a="activate">Activate now</button>' : '') +
      '<button class="btn btn-ghost btn-sm" data-a="cancel">Cancel workflow</button></div></div>' +
      (type === 'offboarding' ? finalPayCard(e, wf) : loginCard(e)) +
      '<div class="grid two hr-tight">' + byOwner.map(([o, ts]) => '<div class="card"><h3>' + esc(o) + ' <span class="small muted">' + ts.filter((t) => t.done).length + '/' + ts.length + '</span></h3><ul class="hr-tasks">' +
        ts.map((t) => '<li class="' + (t.done ? 'done' : '') + '"><label class="check"><input type="checkbox" data-task="' + esc(t.id) + '"' + (t.done ? ' checked' : '') + '><span>' + esc(t.title) +
          (t.action ? '<small class="hr-auto">' + HR.icon('check') + esc(ACTION_HINT[t.action] || '') + '</small>' : '') + '</span></label>' +
          '<span class="small ' + (!t.done && t.due < HR.today ? 'hr-overdue' : 'muted') + '">' + (t.done ? 'Done ' + esc(HR.fmtDate(t.doneAt)) : 'Due ' + esc(HR.fmtDate(t.due))) + '</span></li>').join('') + '</ul></div>').join('') + '</div>';
    el.addEventListener('change', (ev) => { const t = ev.target.dataset.task; if (t) { setTask(wf.id, t, ev.target.checked); HR.render(); } });
    el.querySelector('.hr-profile-actions').addEventListener('click', (ev) => {
      const a = ev.target.dataset.a;
      if (a === 'activate') { HR.activate(e.id); HR.render(); }
      if (a === 'cancel' && window.confirm('Cancel this ' + type + ' checklist? The employee record is kept.')) {
        ERP.remove(HR.K.wf, wf.id); HR.log(e.id, type + ' cancelled'); HR.go('#/' + type);
      }
    });
  }

  /** Crew login for a new hire: what HR hands over (employee ID + starting PIN). */
  function loginCard(e) {
    if (!e.pin || e.status === 'Inactive') return '';
    const url = new URL(ERP_ROOT, location.href).href.replace(/^https?:\/\//, '').replace(/\/$/, '');
    if (!e.pinTemp) return '<div class="card hr-login-card"><h3>Crew login</h3><p class="small">Employee ID <strong>' + esc(e.id) + '</strong>. ' +
      esc(e.firstName) + ' already picked their own PIN on My HR, so it is hidden. To reset it, edit the profile and leave the PIN blank.</p></div>';
    return '<div class="card hr-login-card"><h3>Crew login <span class="badge warn">Hand over</span></h3>' +
      '<p class="small muted">Made automatically when you hired ' + esc(e.firstName) + '. Give these to them in person (or text their own mobile). They log in on the same page as everyone else.</p>' +
      '<div class="hr-login-creds"><div><small>Employee ID</small><strong>' + esc(e.id) + '</strong></div><div><small>Starting PIN</small><strong>' + esc(e.pin) + '</strong></div></div>' +
      '<ul class="small"><li><strong>My HR</strong> (log in at ' + esc(url) + '): works right away. They can see their first day, fill in their contact details and change this PIN.</li>' +
      '<li><strong>Store time clock</strong>: same PIN, from their first day (' + esc(HR.fmtDate(e.dateHired)) + ') once you press Activate.</li></ul>' +
      '<p class="small muted">This card hides the PIN once ' + esc(e.firstName) + ' changes it on My HR.</p></div>';
  }

  /** Final pay estimate for a leaver: unpaid days, pro-rated 13th month, unused SIL. */
  function finalPayCard(e, wf) {
    const st = HR.settings();
    const runs = ERP.get(HR.K.runs, []).filter((r) => r.lines.some((l) => l.employeeId === e.id));
    const lastPaid = runs.map((r) => r.periodEnd).sort().pop();
    const from = lastPaid ? ERP.addDays(lastPaid, 1) : HR.currentPeriod().from;
    const to = wf.keyDate < HR.today ? wf.keyDate : HR.today;
    const unpaid = from <= to ? HR.payLine(e, from, to) : { gross: 0, days: 0 };
    const y = wf.keyDate.slice(0, 4);
    const basicYtd = HR.basicYtd(e, y, wf.keyDate);
    const sil = (R.balances(e, HR.policies(), HR.leaveReqs(), HR.today).find((b) => b.code === 'SIL') || { remaining: 0 }).remaining;
    // A leave day is worth a full day, or a part-timer's usual shift hours
    const silDay = Math.round(e.dailyRate / (HR.settings().regularHours || 8) * HR.leaveHours(e) * 100) / 100;
    const silPay = Math.round(silDay * sil * 100) / 100;
    const thirteenth = R.thirteenthMonth(basicYtd);
    const total = Math.round((unpaid.gross + thirteenth + silPay) * 100) / 100;
    return '<div class="card"><h3>Final pay estimate</h3><table class="hr-mini-table"><tbody>' +
      '<tr><td>Unpaid days worked (' + esc(from) + ' to ' + esc(to) + ', ' + unpaid.days + ' days so far)</td><td class="num">' + peso(unpaid.gross) + '</td></tr>' +
      '<tr><td>Pro-rated 13th month (' + y + ' basic ' + peso(basicYtd) + ' ÷ 12)</td><td class="num">' + peso(thirteenth) + '</td></tr>' +
      '<tr><td>Unused service incentive leave (' + sil + ' days × ' + peso(silDay) + (HR.isPartTime(e) ? ', ' + HR.leaveHours(e) + ' hours a day' : '') + ')</td><td class="num">' + peso(silPay) + '</td></tr>' +
      '</tbody><tfoot><tr><td>Estimated final pay, before deductions</td><td class="num">' + peso(total) + '</td></tr></tfoot></table>' +
      '<p class="small muted">Release within 30 days of the last day (DOLE Labor Advisory 06-2020). Grows as remaining shifts are worked. Prototype estimate (check).</p></div>';
  }

  /* ---------------- Hire form ---------------- */
  function hirePage(el, applicantId) {
    const st = HR.settings();
    // Hiring from an application: fill in what the applicant already gave us
    const apl = applicantId ? HR.applicants().find((a) => a.id === applicantId) : null;
    const job = apl ? HR.jobs().find((j) => j.id === apl.jobId) || {} : {};
    const pos = apl && /supervisor/i.test(job.title || '') ? 'Shift Supervisor' : 'Store Crew';
    const from = apl ? { firstName: apl.firstName, lastName: apl.lastName, email: apl.email, phone: apl.phone, birthDate: apl.birthDate, address: apl.address,
      position: pos, employmentType: job.type || 'Probationary', dailyRate: job.dailyRate || st.minimumDailyRate,
      workSchedule: job.partTime ? 'Part-time' : 'Full-time', weeklyHours: job.partTime ? job.weeklyHours || 24 : 48, hoursPerDay: job.partTime ? 4 : 8 } : {};
    const sections = HR.EMP_FIELDS.slice(0, 3).map(([t, fs]) => [t, fs.filter((f) => f[0] !== 'status')]);
    el.innerHTML = '<p class="small"><a href="#/onboarding">← Onboarding</a></p>' +
      '<div class="hr-title"><div><h2>Hire ' + (apl ? esc(apl.firstName + ' ' + apl.lastName) : 'someone') + '</h2><p class="muted small">' + (apl ? 'Filled in from their application for ' + esc(job.title || 'a job opening') + '. ' : '') + 'Fill in what you have now. Missing IDs and documents become onboarding tasks and compliance alerts.</p></div></div>' +
      '<form class="card" id="hire">' + HR.fieldsHtml(sections, Object.assign({ position: 'Store Crew', employmentType: 'Probationary', department: 'Store Operations', dateHired: ERP.addDays(HR.today, 7), dailyRate: st.minimumDailyRate, managerId: 'E002', contractSigned: false,
        workSchedule: 'Full-time', weeklyHours: 48, hoursPerDay: 8 }, from)) +
      '<p class="small muted">Cebu City minimum wage: ' + peso(st.minimumDailyRate) + ' per day (Wage Order ROVII-27, effective 14 Oct 2026).</p>' +
      '<div class="row"><button class="btn" type="submit">Hire and start onboarding</button><a class="btn btn-ghost" href="#/onboarding">Cancel</a></div></form>';
    el.querySelector('#hire').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const d = HR.readEmp(Object.fromEntries(new FormData(ev.target)));
      if (!HR.pinOk(d) || !HR.belowMinOk(d.dailyRate)) return;
      // The crew login (employee ID + PIN) is made here, at hire. pinTemp marks a PIN HR still
      // has to hand over; it clears when the new hire picks their own PIN on My HR.
      const emp = Object.assign({ id: HR.nextEmpId(), status: 'Pre-hire', apps: {}, civilStatus: 'Single', emergencyName: '', emergencyRelation: '', emergencyPhone: '' }, d, { pinTemp: true });
      ERP.add(HR.K.emp, emp);
      HR.log(emp.id, 'hired as ' + emp.position + ' (' + emp.employmentType.toLowerCase() + ')' + (apl ? ' from application ' + apl.id : ''));
      HR.log(emp.id, 'crew login made: employee ID ' + emp.id + ' with a starting PIN');
      if (apl) HR.saveApplicant(apl.id, { status: 'Hired', employeeId: emp.id }, 'hired as ' + emp.id + ', onboarding started');
      HR.startOnboarding(emp.id, emp.dateHired);
    });
  }

  HR.view('onboarding', {
    render(el, p) { if (p[0] === 'new') hirePage(el, p[1]); else if (p[0]) detailPage(el, 'onboarding', p[0]); else listPage(el, 'onboarding'); }
  });
  HR.view('offboarding', {
    render(el, p) { if (p[0]) detailPage(el, 'offboarding', p[0]); else listPage(el, 'offboarding'); }
  });
})();
