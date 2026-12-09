/* HR: shift schedule, time and attendance, time off. */
(function () {
  const { esc, $ } = HR;
  const R = HRRules;
  const SH = { M: 'Morning', A: 'Afternoon', N: 'Night' };

  /* ---------------- Shift schedule ---------------- */
  let weekStart = HR.mondayOf(HR.today);

  HR.view('schedule', {
    render(el, params) {
      // #/schedule/2026-12-05 (from a short-shift alert) opens that week
      if (params && /^\d{4}-\d\d-\d\d$/.test(params[0] || '')) { weekStart = HR.mondayOf(params[0]); history.replaceState(null, '', '#/schedule'); }
      const days = Array.from({ length: 7 }, (_, i) => ERP.addDays(weekStart, i));
      const sched = ERP.get(HR.K.sched, []);
      const hol = HR.holidays();
      const reqs = HR.leaveReqs();
      const min = HR.settings().minShiftStaff || {};
      const active = HR.active();
      const name = (id) => HR.name(id);
      const types = HR.shiftTypes();
      const codes = [''].concat(types.map((t) => t.code));
      const ptCodes = types.filter((t) => t.partTime).map((t) => t.code);
      const over = ERP.overHours(sched, types, active, days[0], days[6]);

      const cell = (date, empId) => {
        const lv = R.onLeave(empId, date, reqs);
        if (lv) return '<td><span class="badge warn" title="' + esc(HR.policy(lv.type).name) + '">Leave</span></td>';
        const s = sched.find((x) => x.date === date && x.employeeId === empId);
        const v = s ? s.shift : '';
        return '<td><select data-date="' + date + '" data-emp="' + esc(empId) + '" data-v="' + v + '" aria-label="Shift for ' + esc(name(empId)) + ' on ' + date + '">' +
          codes.map((o) => '<option value="' + o + '"' + (o === v ? ' selected' : '') + '>' + (o || 'Off') + '</option>').join('') + '</select></td>';
      };
      let html = '<thead><tr><th>Employee</th>' + days.map((d) => {
        const h = hol.find((x) => x.date === d);
        return '<th class="' + (h ? 'holiday' : '') + (d === HR.today ? ' today' : '') + '" title="' + (h ? esc(h.name) : '') + '">' + esc(HR.fmtDate(d)) + (h ? ' ★' : '') + '</th>';
      }).join('') + '<th class="num">Hours</th></tr></thead><tbody>';
      html += active.map((e) => {
        const hrs = ERP.weekHours(sched, types, e.id, days[0]), pt = HR.isPartTime(e), bad = over.some((x) => x.employeeId === e.id);
        return '<tr><td>' + HR.person(e, pt ? 'Part-time, up to ' + e.weeklyHours + ' hrs a week' : undefined) + '</td>' + days.map((d) => cell(d, e.id)).join('') +
          '<td class="num"><span class="badge ' + (bad ? 'bad' : pt ? 'ok' : '') + '" title="' + (pt ? 'Part-time limit ' + esc(e.weeklyHours) + ' hours' : 'Scheduled hours') + '">' + hrs + (pt ? ' / ' + esc(e.weeklyHours) : '') + '</span></td></tr>';
      }).join('');
      html += '</tbody><tfoot>' + ['M', 'A', 'N'].map((code) => '<tr class="coverage"><td>' + SH[code] + ' staff</td>' + days.map((d) => {
        const n = sched.filter((x) => x.date === d && x.shift === code && active.some((e) => e.id === x.employeeId) && !R.onLeave(x.employeeId, d, reqs)).length;
        const need = min[code] || 0;
        return '<td><span class="badge ' + (n < need ? 'bad' : 'ok') + '">' + n + (n < need ? ' / need ' + need : '') + '</span></td>';
      }).join('') + '<td></td></tr>').join('') +
        (ptCodes.length ? '<tr class="coverage"><td>Part-time help</td>' + days.map((d) => {
          const n = sched.filter((x) => x.date === d && ptCodes.includes(x.shift) && active.some((e) => e.id === x.employeeId) && !R.onLeave(x.employeeId, d, reqs)).length;
          return '<td>' + (n ? '<span class="badge">' + n + '</span>' : '<span class="muted">—</span>') + '</td>';
        }).join('') + '<td></td></tr>' : '') + '</tfoot>';

      el.innerHTML = '<div class="hr-title"><div><h2>Shift schedule</h2><p class="muted small">' + types.map((t) => esc(t.code) + ' = ' + esc(t.name) + ' ' + ERP.t12(t.start) + '–' + ERP.t12(t.end) + (t.partTime ? ' (part-time)' : '')).join(' · ') +
        '. Part-time shifts add crew at busy hours and do not count toward the minimum. Changes save right away. Approved leave shows as Leave. Sales, Manufacturing and BI read this roster.</p></div>' +
        '<div class="row"><button class="btn btn-ghost btn-sm" id="wk-prev">‹ Prev</button><strong>' + esc(HR.fmtDate(days[0]) + ' – ' + HR.fmtDate(days[6])) + '</strong><button class="btn btn-ghost btn-sm" id="wk-next">Next ›</button>' +
        '<button class="btn btn-ghost btn-sm" id="wk-copy">Copy last week</button></div></div>' +
        (over.length ? '<div class="notice bad" role="alert"><strong>Over part-time hours:</strong> ' + over.map((x) => esc(name(x.employeeId)) + ' is scheduled ' + x.hours + ' hours this week, over the ' + x.limit + '-hour limit').join(' · ') + '. Remove a shift or change the limit on their profile.</div>' : '') +
        '<div class="card"><div class="table-wrap"><table class="roster">' + html + '</table></div></div>';

      el.querySelector('.roster').addEventListener('change', (ev) => {
        const sel = ev.target;
        if (!sel.dataset.date) return;
        const { date, emp } = sel.dataset;
        const list = ERP.get(HR.K.sched, []).filter((x) => !(x.date === date && x.employeeId === emp));
        if (sel.value) list.push({ id: 'S-' + date + '-' + emp, date, employeeId: emp, shift: sel.value });
        ERP.set(HR.K.sched, list);
        HR.render();
      });
      el.querySelector('#wk-prev').addEventListener('click', () => { weekStart = ERP.addDays(weekStart, -7); HR.render(); });
      el.querySelector('#wk-next').addEventListener('click', () => { weekStart = ERP.addDays(weekStart, 7); HR.render(); });
      el.querySelector('#wk-copy').addEventListener('click', () => {
        if (!window.confirm('Replace this week\'s shifts with last week\'s pattern? Approved leave is kept.')) return;
        const prev = ERP.addDays(weekStart, -7);
        const list = ERP.get(HR.K.sched, []).filter((s) => !(s.date >= weekStart && s.date <= days[6]));
        list.filter((s) => s.date >= prev && s.date < weekStart).forEach((s) => {
          const date = ERP.addDays(s.date, 7);
          if (active.some((e) => e.id === s.employeeId) && !R.onLeave(s.employeeId, date, reqs)) list.push({ id: 'S-' + date + '-' + s.employeeId, date, employeeId: s.employeeId, shift: s.shift });
        });
        ERP.set(HR.K.sched, list);
        HR.render();
      });
    }
  });

  /** Where a punch came from: the store time clock, the crew's own phone, or HR. */
  HR.viaBadge = (via) => (via === 'kiosk' ? ' <span class="badge" title="Store time clock">Clock</span>' : via === 'self' ? ' <span class="badge" title="Crew clocked in on My HR">My HR</span>' : '');

  /* ---------------- Time and attendance ---------------- */
  let attFrom = ERP.addDays(HR.today, -6), attTo = HR.today;

  HR.view('attendance', {
    render(el) {
      const sh = HR.shiftTypes(), st = HR.settings();
      const all = ERP.get(HR.K.att, []);
      const list = all.filter((r) => r.date >= attFrom && r.date <= attTo).sort((a, b) => (b.date + b.timeIn).localeCompare(a.date + a.timeIn));
      const sched = ERP.get(HR.K.sched, []);
      const absent = sched.filter((s) => s.date >= attFrom && s.date <= attTo && s.date < HR.today && !all.some((r) => r.date === s.date && r.employeeId === s.employeeId) && !R.onLeave(s.employeeId, s.date, HR.leaveReqs()));
      let lates = 0, otMin = 0;
      const rows = list.map((r) => {
        const a = HRPayroll.computeAttendance(r, sh, st);
        if (a.lateMin > 0) lates++;
        otMin += a.otMin;
        return '<tr><td>' + esc(r.date) + '</td><td>' + HR.person(HR.emp(r.employeeId)) + '</td><td>' + esc(r.shift) + '</td><td>' + esc(ERP.t12(r.timeIn)) + HR.viaBadge(r.via) + '</td><td>' +
          (r.timeOut ? esc(ERP.t12(r.timeOut)) : '<span class="badge warn">On duty</span>') + '</td><td class="num">' +
          (a.lateMin ? '<span class="badge ' + (a.lateMin > 15 ? 'bad' : 'warn') + '">' + a.lateMin + ' min</span>' : '—') +
          '</td><td class="num">' + (a.open ? '—' : HR.hm(a.workedMin)) + '</td><td class="num">' + (a.otMin ? HR.hm(a.otMin) : '—') +
          '</td><td class="num">' + (a.nightMin ? HR.hm(a.nightMin) : '—') + '</td>' +
          '<td><button class="btn btn-ghost btn-sm" data-edit="' + esc(r.id) + '">Edit</button> <button class="btn btn-ghost btn-sm" data-del="' + esc(r.id) + '">Delete</button></td></tr>';
      }).join('');

      // Who should be working right now
      const now = ERP.nowTime(), code = ERP.shiftOf(now), sd = ERP.shiftDate(HR.today, now);
      // Everyone whose shift covers this minute, part-timers on a rush shift too
      const onShift = ERP.onDuty(sched, sh, HR.today, now);
      const board = onShift.map((s) => {
        const r = all.find((x) => x.date === s.date && x.employeeId === s.employeeId);
        return '<div class="hr-onshift">' + HR.person(HR.emp(s.employeeId), (s.shift !== code ? HR.shiftName(s.shift) + ' · ' : '') + (r ? (r.timeOut ? 'Clocked out ' + ERP.t12(r.timeOut) : 'In since ' + ERP.t12(r.timeIn)) : 'Not clocked in')) +
          (r && !r.timeOut ? '<span class="badge ok">Working</span>' : r ? '<span class="badge">Done</span>' : '<button class="btn btn-orange btn-sm" data-clock="' + esc(s.employeeId) + '">Clock in</button>') + '</div>';
      }).join('');

      el.innerHTML = '<div class="hr-title"><div><h2>Time and attendance</h2><p class="muted small">Time in and out per shift. Late, overtime and night hours are worked out from the roster and feed Payroll, Finance labor cost and BI.</p></div></div>' +
        '<div class="grid two hr-tight"><div class="card"><h3>' + esc(HR.shiftName(code)) + ' shift now · ' + esc(HR.fmtDate(sd)) + '</h3>' + (board || HR.empty('No one is scheduled for this shift.')) + '</div>' +
        '<div class="card"><h3>Record time in / out</h3><form id="att-form" class="form-grid">' +
        '<label>Date <input name="date" type="date" required value="' + HR.today + '"></label>' +
        '<label>Employee <select name="employeeId" required>' + HR.options(HR.active().map((e) => [e.id, e.firstName + ' ' + e.lastName])) + '</select></label>' +
        '<label>Shift <select name="shift">' + HR.options(sh.map((s) => [s.code, s.name + ' (' + ERP.t12(s.start) + '–' + ERP.t12(s.end) + ')'])) + '</select></label>' +
        '<label>Time in <input name="timeIn" type="time" required></label><label>Time out <input name="timeOut" type="time"></label>' +
        '<div class="row"><button class="btn" type="submit">Save</button></div></form>' +
        '<p class="small muted">The shift fills in from the roster. Leave time out blank and edit later when the crew clocks out.</p></div></div>' +
        '<div class="card"><div class="row" style="justify-content:space-between"><h3>Time records</h3><div class="row"><label>From <input type="date" id="att-from" value="' + attFrom + '"></label><label>To <input type="date" id="att-to" value="' + attTo + '"></label>' +
        '<button class="btn btn-ghost btn-sm" id="att-csv">Export CSV</button></div></div>' +
        '<div class="row small hr-badges"><span class="badge">' + list.length + ' records</span><span class="badge warn">' + lates + ' late</span><span class="badge bad">' + absent.length + ' absent (scheduled, no record, not on leave)</span><span class="badge">' + HR.hm(otMin) + ' overtime</span></div>' +
        '<div class="table-wrap"><table><thead><tr><th>Date</th><th>Employee</th><th>Shift</th><th>In</th><th>Out</th><th class="num">Late</th><th class="num">Worked</th><th class="num">OT</th><th class="num">Night</th><th></th></tr></thead><tbody>' +
        (rows || '<tr><td colspan="10" class="muted">No records in this range.</td></tr>') + '</tbody></table></div>' +
        (absent.length ? '<h3 class="hr-sub">Absences</h3><p class="small">' + absent.map((s) => esc(HR.name(s.employeeId)) + ' (' + esc(HR.fmtDate(s.date)) + ', ' + esc(HR.shiftName(s.shift)) + ')').join(' · ') + '</p>' : '') + '</div>';

      const f = el.querySelector('#att-form');
      const sync = () => { const s = sched.find((x) => x.date === f.date.value && x.employeeId === f.employeeId.value); if (s) f.shift.value = s.shift; };
      f.date.addEventListener('change', sync); f.employeeId.addEventListener('change', sync); sync();
      const save = (rec) => {
        const ex = ERP.get(HR.K.att, []).find((x) => x.date === rec.date && x.employeeId === rec.employeeId);
        if (ex) ERP.update(HR.K.att, ex.id, rec); else ERP.add(HR.K.att, rec, 'A');
      };
      f.addEventListener('submit', (ev) => { ev.preventDefault(); save(Object.fromEntries(new FormData(f))); HR.render(); });
      el.addEventListener('click', (ev) => {
        const t = ev.target.dataset;
        if (t.clock) { const s = onShift.find((x) => x.employeeId === t.clock); save({ date: sd, employeeId: t.clock, shift: s.shift, timeIn: ERP.nowTime(), timeOut: '', via: 'hr' }); HR.render(); }
        if (t.del && window.confirm('Delete this time record?')) { ERP.remove(HR.K.att, t.del); HR.render(); }
        if (t.edit) {
          const r = all.find((x) => x.id === t.edit);
          ['date', 'employeeId', 'shift', 'timeIn', 'timeOut'].forEach((k) => { f[k].value = r[k] || ''; });
          f.scrollIntoView({ behavior: 'smooth' });
        }
      });
      el.querySelector('#att-from').addEventListener('change', (ev) => { attFrom = ev.target.value; HR.render(); });
      el.querySelector('#att-to').addEventListener('change', (ev) => { attTo = ev.target.value; HR.render(); });
      el.querySelector('#att-csv').addEventListener('click', () => HR.downloadCsv('hr-attendance-' + attFrom + '-to-' + attTo + '.csv',
        [['date', 'employeeId', 'name', 'shift', 'timeIn', 'timeOut', 'lateMin', 'workedMin', 'otMin', 'nightMin']].concat(list.map((r) => {
          const a = HRPayroll.computeAttendance(r, sh, st);
          return [r.date, r.employeeId, HR.name(r.employeeId), r.shift, r.timeIn, r.timeOut, a.lateMin, a.workedMin, a.otMin, a.nightMin];
        }))));
    }
  });

  /* ---------------- Time off ---------------- */
  /** Shifts (today or later) that approving this request would leave below the minimum crew. */
  HR.leaveImpact = (r) => ERP.leaveImpact(ERP.staffingData(), r).filter((x) => x.date >= HR.today);
  HR.shortList = (hits) => '<ul class="hr-short-list">' + hits.map((x) => '<li>' + esc(ERP.shortText(x, HR.shiftTypes(), true)) + '</li>').join('') + '</ul>';

  HR.leaveTable = function (reqs, showPerson) {
    return '<div class="table-wrap"><table><thead><tr>' + (showPerson ? '<th>Employee</th>' : '') + '<th>Type</th><th>Dates</th><th class="num">Days</th><th>Reason</th><th>Status</th><th></th></tr></thead><tbody>' +
      (reqs.map((r) => '<tr>' + (showPerson ? '<td>' + HR.person(HR.emp(r.employeeId)) + '</td>' : '') + '<td>' + esc(HR.policy(r.type).name) + '</td><td>' + esc(HR.fmtDate(r.start)) + (r.end !== r.start ? ' – ' + esc(HR.fmtDate(r.end)) : '') +
        '</td><td class="num">' + R.leaveDays(r) + '</td><td class="hr-wrap">' + esc(r.reason || '') + (r.via === 'self' ? ' <span class="badge" title="Sent by the employee on My HR">My HR</span>' : '') + '</td><td>' + HR.statusBadge(r.status) + (r.decidedBy ? '<br><small class="muted">by ' + esc(r.decidedBy) + '</small>' : '') +
'</td><td>' +
        (r.status === 'Pending' ? '<button class="btn btn-sm" data-lv-ok="' + esc(r.id) + '">Approve</button> <button class="btn btn-ghost btn-sm" data-lv-no="' + esc(r.id) + '">Decline</button>' :
          r.status === 'Approved' && r.end >= HR.today ? '<button class="btn btn-ghost btn-sm" data-lv-cancel="' + esc(r.id) + '">Cancel</button>' : '') + '</td></tr>' +
        (r.status === 'Pending' && HR.leaveImpact(r).length ? '<tr class="hr-short-row"><td colspan="' + (showPerson ? 7 : 6) + '">' + shortNote(r) + '</td></tr>' : '')).join('') ||
        '<tr><td colspan="' + (showPerson ? 7 : 6) + '" class="muted">No requests.</td></tr>') + '</tbody></table></div>';
  };

  /** Approve or decline. Approving takes the person off the roster for those days. */
  HR.decideLeave = function (id, status) {
    const r = HR.leaveReqs().find((x) => x.id === id);
    ERP.update(HR.K.leave, id, { status, decidedBy: HR.user.name, decidedAt: HR.today });
    let removed = 0;
    if (status === 'Approved') {
      const sched = ERP.get(HR.K.sched, []);
      const keep = sched.filter((s) => !(s.employeeId === r.employeeId && s.date >= r.start && s.date <= r.end));
      removed = sched.length - keep.length;
      ERP.set(HR.K.sched, keep);
    }
    HR.log(r.employeeId, status.toLowerCase() + ' ' + HR.policy(r.type).name.toLowerCase() + ' ' + r.start + (r.end !== r.start ? ' to ' + r.end : '') + (removed ? ' (' + removed + ' shifts taken off the roster)' : ''));
  };

  HR.shortNote = shortNote;
  function shortNote(r) {
    const hits = HR.leaveImpact(r);
    return hits.length ? '<div class="hr-short-note" role="alert"><strong>Short shift if approved</strong>' + hits.map((x) => '<span>' + esc(ERP.shortText(x, HR.shiftTypes(), true)) + '</span>').join('') + '</div>' : '';
  }

  /**
   * Approve, but first warn in red if it would leave a shift below the minimum crew.
   * HR can then approve anyway, decline, or go back and find a replacement.
   */
  HR.approveLeave = function (id) {
    const r = HR.leaveReqs().find((x) => x.id === id);
    const hits = r ? HR.leaveImpact(r) : [];
    if (!hits.length) { HR.decideLeave(id, 'Approved'); HR.render(); return; }
    const who = HR.name(r.employeeId);
    HR.dialog('Short shift warning',
      '<div class="hr-short-box" role="alert"><strong>Approving ' + esc(who.split(' ')[0]) + '\'s time off leaves ' + (hits.length === 1 ? 'a shift' : hits.length + ' shifts') + ' short:</strong>' + HR.shortList(hits) + '</div>' +
      '<p class="small">Minimum crew per shift is set in Settings. To keep the store covered, add a replacement in the <a href="#/schedule/' + esc(hits[0].date) + '" data-dlg="close">Shift schedule</a> first, or decline the request.</p>' +
      '<p><button type="button" class="btn btn-ghost btn-sm" id="short-decline">Decline request</button></p>', {
      submit: 'Approve anyway',
      onOpen(form) {
        form.querySelector('#short-decline').addEventListener('click', () => { HR.decideLeave(id, 'Declined'); $('#hr-dialog').close(); HR.render(); });
        form.querySelector('a[href^="#/schedule"]').addEventListener('click', () => $('#hr-dialog').close());
      },
      onSubmit() { HR.decideLeave(id, 'Approved'); }
    });
  };

  HR.bindLeaveActions = function (el) {
    el.addEventListener('click', (ev) => {
      const t = ev.target.dataset;
      if (t.lvOk) HR.approveLeave(t.lvOk);
      if (t.lvNo) { HR.decideLeave(t.lvNo, 'Declined'); HR.render(); }
      if (t.lvCancel && window.confirm('Cancel this approved leave? Put the shifts back on the roster yourself if needed.')) { HR.decideLeave(t.lvCancel, 'Cancelled'); HR.render(); }
    });
  };

  HR.requestLeave = function (empId) {
    const people = HR.employees().filter((e) => e.status !== 'Inactive');
    const typeOpts = (id) => {
      const e = HR.emp(id);
      const bal = R.balances(e, HR.policies(), HR.leaveReqs(), HR.today);
      return bal.map((b) => [b.code, b.name + (b.remaining === Infinity ? '' : ' (' + b.remaining + ' left)')]);
    };
    const first = empId || (people[0] || {}).id;
    HR.dialog('Request time off',
      '<div class="form-grid"><label class="span-all">Employee<select name="employeeId">' + HR.options(people.map((e) => [e.id, e.firstName + ' ' + e.lastName]), first) + '</select></label>' +
      '<label class="span-all">Type<select name="type">' + HR.options(typeOpts(first)) + '</select></label>' +
      '<label>First day<input type="date" name="start" required value="' + ERP.addDays(HR.today, 1) + '"></label><label>Last day<input type="date" name="end" required value="' + ERP.addDays(HR.today, 1) + '"></label>' +
      '<label class="span-all">Reason<textarea name="reason" rows="2"></textarea></label>' +
      '<label class="check span-all"><input type="checkbox" name="approveNow" value="1"> Approve now (you are the approver)</label></div>', {
      submit: 'Submit request',
      onOpen(form) { const fe = form.elements; fe.employeeId.addEventListener('change', () => { fe.type.innerHTML = HR.options(typeOpts(fe.employeeId.value)); }); },
      onSubmit(d) {
        if (d.end < d.start) { window.alert('The last day is before the first day.'); return false; }
        const days = R.leaveDays(d);
        const b = R.balances(HR.emp(d.employeeId), HR.policies(), HR.leaveReqs(), HR.today).find((x) => x.code === d.type);
        if (b && b.remaining !== Infinity && days > b.remaining - b.pending &&
            !window.confirm('This is ' + days + ' days but only ' + Math.max(0, b.remaining - b.pending) + ' are left (after pending requests). Submit anyway?')) return false;
        const req = ERP.add(HR.K.leave, { employeeId: d.employeeId, type: d.type, start: d.start, end: d.end, reason: d.reason, status: 'Pending', requestedAt: HR.today }, 'LV');
        HR.log(d.employeeId, 'requested ' + days + ' day(s) ' + HR.policy(d.type).name.toLowerCase());
        if (d.approveNow) { if (HR.leaveImpact(req).length) setTimeout(() => HR.approveLeave(req.id)); else HR.decideLeave(req.id, 'Approved'); }
      }
    });
  };

  let lvFilter = 'Pending';
  HR.view('timeoff', {
    render(el) {
      const reqs = HR.leaveReqs().slice().sort((a, b) => b.start.localeCompare(a.start));
      const shown = lvFilter === 'All' ? reqs : lvFilter === 'Upcoming' ? reqs.filter((r) => r.status === 'Approved' && r.end >= HR.today) : reqs.filter((r) => r.status === lvFilter);
      const people = HR.employees().filter((e) => e.status !== 'Inactive');
      const days = Array.from({ length: 14 }, (_, i) => ERP.addDays(HR.today, i));
      const pol = HR.policies();
      el.innerHTML = '<div class="hr-title"><div><h2>Time off</h2><p class="muted small">Requests, approvals and balances. Approved leave takes the person off the roster and is paid in Payroll when the leave type is paid.</p></div>' +
        '<button class="btn btn-sm" id="lv-new">Request time off</button></div>' +
        '<div class="card"><div class="chips" id="lv-f">' + ['Pending', 'Upcoming', 'Approved', 'Declined', 'All'].map((f) => '<button class="chip' + (f === lvFilter ? ' on' : '') + '" data-f="' + f + '">' + f +
          (f === 'Pending' && HR.pendingLeave().length ? ' <span class="badge warn">' + HR.pendingLeave().length + '</span>' : '') + '</button>').join('') + '</div><div class="hr-gap"></div>' + HR.leaveTable(shown, true) + '</div>' +
        '<div class="card"><h3>Who is out, next 14 days</h3><div class="table-wrap"><table class="hr-cal"><thead><tr><th>Employee</th>' + days.map((d) => { const hol = HR.holidays().find((h) => h.date === d); return '<th class="' + (hol ? 'holiday' : '') + '"' + (hol ? ' title="' + esc(hol.name || 'Holiday') + '"' : '') + '>' + (hol ? '★ ' : '') + esc(HR.fmtDate(d).replace(',', '')) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        people.map((e) => '<tr><td>' + esc(e.firstName + ' ' + e.lastName) + '</td>' + days.map((d) => {
          const r = HR.leaveReqs().find((x) => x.employeeId === e.id && (x.status === 'Approved' || x.status === 'Pending') && x.start <= d && x.end >= d);
          return '<td>' + (r ? '<span class="hr-cal-dot ' + (r.status === 'Pending' ? 'pending' : '') + '" title="' + esc(HR.policy(r.type).name + ' · ' + r.status) + '">' + esc(r.type) + '</span>' : '') + '</td>';
        }).join('') + '</tr>').join('') + '</tbody></table></div><p class="small muted">Solid = approved, outlined = pending. ★ columns are holidays.</p></div>' +
        '<div class="card"><h3>Balances, ' + HR.today.slice(0, 4) + '</h3><div class="table-wrap"><table><thead><tr><th>Employee</th>' + pol.filter((p) => p.days !== null && p.days <= 7).map((p) => '<th class="num" title="' + esc(p.basis) + '">' + esc(p.name) + '</th>').join('') + '</tr></thead><tbody>' +
        people.map((e) => { const b = R.balances(e, pol, HR.leaveReqs(), HR.today); return '<tr><td>' + HR.person(e) + '</td>' + pol.filter((p) => p.days !== null && p.days <= 7).map((p) => { const x = b.find((y) => y.code === p.code); return '<td class="num">' + (x.entitled ? x.remaining + ' / ' + x.entitled : '<span class="muted">not yet</span>') + '</td>'; }).join('') + '</tr>'; }).join('') +
        '</tbody></table></div><p class="small muted">Remaining / entitled days. Maternity (105 days, SSS) and unpaid leave are not listed. Edit leave types in Settings.</p></div>';
      el.querySelector('#lv-new').addEventListener('click', () => HR.requestLeave());
      el.querySelector('#lv-f').addEventListener('click', (ev) => { const b = ev.target.closest('[data-f]'); if (b) { lvFilter = b.dataset.f; HR.render(); } });
      HR.bindLeaveActions(el);
    }
  });
})();
