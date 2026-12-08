/* HR: Hiring (job openings and applicants).
 * People apply on the public page modules/hr/apply.html (no login needed).
 * Each application lands here as "New" and shows in the notification bell
 * until HR acts on it. Stages: New → Interview → Offer → Hired, or Not selected.
 * "Hire" opens the normal hire form filled in from the application, so the
 * new person gets the usual onboarding checklist. */
(function () {
  const { esc, peso } = HR;
  const STAGES = ['New', 'Interview', 'Offer', 'Hired', 'Not selected'];
  const ACTIVE = ['New', 'Interview', 'Offer'];
  let filter = 'active';

  const job = (id) => HR.jobs().find((j) => j.id === id) || { title: 'Position removed' };
  const fullName = (a) => a.firstName + ' ' + a.lastName;
  const age = (birth) => {
    if (!birth) return null;
    const [y, m, d] = birth.split('-').map(Number), [ty, tm, td] = HR.today.split('-').map(Number);
    return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
  };
  const when = (iso) => (iso ? HR.fmtDate(iso.slice(0, 10)) + (iso.length > 10 ? ', ' + ERP.t12(iso.slice(11, 16)) : '') : '—');
  const ago = (iso) => {
    const days = Math.round((new Date(HR.today) - new Date(iso.slice(0, 10))) / 864e5);
    return days <= 0 ? 'today' : days === 1 ? 'yesterday' : days + ' days ago';
  };
  const avatar = (a) => HR.avatar({ id: a.id, firstName: a.firstName, lastName: a.lastName });

  /** Change an application and keep a short history on it. */
  function save(id, patch, note) {
    const a = HR.applicants().find((x) => x.id === id);
    const history = (a.history || []).concat(note ? [{ at: HR.today + 'T' + ERP.nowTime(), text: note, by: HR.user.name }] : []);
    ERP.update(HR.K.apl, id, Object.assign({}, patch, { history }));
  }
  HR.saveApplicant = save;

  function interviewDialog(a) {
    const cur = a.interviewAt || ERP.addDays(HR.today, 1) + 'T10:00';
    HR.dialog('Interview with ' + fullName(a),
      '<div class="form-grid"><label>Date<input type="date" name="date" required value="' + esc(cur.slice(0, 10)) + '" min="' + HR.today + '"></label>' +
      '<label>Time<input type="time" name="time" required value="' + esc(cur.slice(11, 16)) + '"></label></div>' +
      '<p class="small muted">Call or text ' + esc(a.phone || 'the applicant') + ' to confirm. The interview shows in the bell on the day itself.</p>', {
      submit: 'Save interview',
      onSubmit(d) { save(a.id, { status: 'Interview', interviewAt: d.date + 'T' + d.time }, 'interview set for ' + when(d.date + 'T' + d.time)); }
    });
  }

  function jobDialog(j) {
    j = j || { title: 'Store Crew', shift: 'Any shift (rotating)', type: 'Probationary', dailyRate: HR.settings().minimumDailyRate, slots: 1, open: true, description: '' };
    HR.dialog(j.id ? 'Edit job opening' : 'New job opening',
      '<div class="form-grid"><label>Job title<input name="title" required value="' + esc(j.title) + '"></label>' +
      '<label>Shift<input name="shift" value="' + esc(j.shift) + '"></label>' +
      '<label>Employment type<select name="type">' + HR.options(['Probationary', 'Contractual', 'Regular'], j.type) + '</select></label>' +
      '<label>Daily rate (₱)<input type="number" name="dailyRate" min="0" step="0.01" required value="' + esc(j.dailyRate) + '"></label>' +
      '<label>People needed<input type="number" name="slots" min="1" required value="' + esc(j.slots) + '"></label>' +
      '<label class="check"><input type="checkbox" name="partTime"' + (j.partTime ? ' checked' : '') + '> Part-time (4-hour rush shifts)</label>' +
      '<label>Most hours a week (part-time)<input type="number" name="weeklyHours" min="1" max="47" value="' + esc(j.weeklyHours || 24) + '"></label>' +
      '<label class="check"><input type="checkbox" name="open"' + (j.open ? ' checked' : '') + '> Show on the Apply page</label>' +
      '<label class="span-all">What the job involves<textarea name="description" rows="3">' + esc(j.description || '') + '</textarea></label></div>', {
      submit: 'Save',
      onSubmit(d) {
        const rec = { title: d.title.trim(), shift: d.shift.trim(), type: d.type, dailyRate: Number(d.dailyRate), slots: Number(d.slots), open: !!d.open, description: d.description.trim(),
          partTime: !!d.partTime, weeklyHours: d.partTime ? Number(d.weeklyHours) || 24 : 0 };
        if (!HR.belowMinOk(rec.dailyRate)) return false;
        if (j.id) ERP.update(HR.K.jobs, j.id, rec); else {
          const n = HR.jobs().reduce((mx, x) => Math.max(mx, Number(String(x.id).replace(/\D/g, '')) || 0), 0) + 1;
          ERP.add(HR.K.jobs, Object.assign(rec, { id: 'JOB-' + String(n).padStart(3, '0'), postedAt: HR.today }));
        }
      }
    });
  }

  /* ---------------- list ---------------- */
  function listPage(el) {
    const apps = HR.applicants();
    const jobs = HR.jobs();
    const count = (s) => apps.filter((a) => a.status === s).length;
    const upcoming = apps.filter((a) => a.status === 'Interview' && a.interviewAt && a.interviewAt.slice(0, 10) >= HR.today);
    const shown = apps.filter((a) => (filter === 'active' ? ACTIVE.includes(a.status) : filter === 'all' ? true : a.status === filter))
      .sort((a, b) => ACTIVE.indexOf(a.status) - ACTIVE.indexOf(b.status) || b.appliedAt.localeCompare(a.appliedAt));
    const applyUrl = ERP_ROOT + 'modules/hr/apply.html';

    el.innerHTML = '<div class="hr-title"><div><h2>Hiring</h2><p class="muted small">Applications from the public Apply page land here. New ones show in the bell until you act on them. Hire someone to start their onboarding.</p></div>' +
      '<div class="row"><a class="btn btn-ghost" href="' + applyUrl + '" target="_blank" rel="noopener">Open the Apply page</a><button class="btn" id="job-new">+ Job opening</button></div></div>' +
      '<div class="grid hr-kpis">' +
      HR.kpi('New applications', count('New'), count('New') ? 'bad' : '', 'not looked at yet') +
      HR.kpi('Interviews coming up', upcoming.length, upcoming.length ? 'warn' : '', upcoming[0] ? 'Next: ' + esc(when(upcoming.slice().sort((a, b) => a.interviewAt.localeCompare(b.interviewAt))[0].interviewAt)) : 'None scheduled') +
      HR.kpi('Offers out', count('Offer'), '', 'waiting for a yes') +
      HR.kpi('Open positions', jobs.filter((j) => j.open).reduce((t, j) => t + Number(j.slots || 0), 0), '', jobs.filter((j) => j.open).length + ' job opening(s) on the Apply page') + '</div>' +

      '<div class="card"><div class="row" style="justify-content:space-between"><h3>Applicants</h3><div class="chips" id="apl-filter">' +
      [['active', 'In progress ' + apps.filter((a) => ACTIVE.includes(a.status)).length]].concat(STAGES.map((s) => [s, s + ' ' + count(s)]), [['all', 'All ' + apps.length]])
        .map(([v, l]) => '<button class="chip' + (v === filter ? ' on' : '') + '" data-f="' + esc(v) + '">' + esc(l) + '</button>').join('') + '</div></div>' +
      (shown.length ? '<div class="table-wrap"><table><thead><tr><th>Applicant</th><th>Position</th><th>Shift wanted</th><th>Age</th><th>Health cert.</th><th>Stage</th><th>Next step</th><th></th></tr></thead><tbody>' +
        shown.map((a) => {
          const ag = age(a.birthDate);
          const next = a.status === 'New' ? 'Review and set an interview' : a.status === 'Interview' ? 'Interview ' + when(a.interviewAt) : a.status === 'Offer' ? 'Hire when they accept' : a.status === 'Hired' ? (a.employeeId ? 'Now ' + a.employeeId : 'Hired') : '—';
          return '<tr><td><a class="hr-person" href="#/hiring/' + esc(a.id) + '">' + avatar(a) + '<span><strong>' + esc(fullName(a)) + '</strong><small>Applied ' + esc(ago(a.appliedAt)) + '</small></span></a></td>' +
            '<td>' + esc(job(a.jobId).title) + '</td><td>' + esc(a.preferredShift || '—') + '</td>' +
            '<td>' + (ag === null ? '—' : ag < 18 ? '<span class="badge bad">' + ag + '</span>' : ag) + '</td><td>' + esc(a.healthCert || '—') + '</td>' +
            '<td>' + HR.statusBadge(a.status) + '</td><td class="small">' + esc(next) + '</td><td><a class="btn btn-ghost btn-sm" href="#/hiring/' + esc(a.id) + '">Open</a></td></tr>';
        }).join('') + '</tbody></table></div>' : HR.empty(filter === 'active' ? 'No applications in progress. Share the Apply page to get some.' : 'No applicants in this stage.')) + '</div>' +

      '<div class="card"><h3>Job openings</h3><div class="table-wrap"><table><thead><tr><th>Job</th><th>Shift</th><th>Type</th><th class="num">Daily rate</th><th class="num">Needed</th><th class="num">Applicants</th><th>On Apply page</th><th></th></tr></thead><tbody>' +
      (jobs.map((j) => '<tr><td><strong>' + esc(j.title) + '</strong><br><small class="muted">Posted ' + esc(HR.fmtDate(j.postedAt)) + '</small></td><td>' + esc(j.shift) + '</td><td>' + esc(j.type) + '</td>' +
        '<td class="num">' + peso(j.dailyRate) + '</td><td class="num">' + esc(j.slots) + '</td><td class="num">' + apps.filter((a) => a.jobId === j.id).length + '</td>' +
        '<td>' + (j.open ? '<span class="badge ok">Open</span>' : '<span class="badge">Closed</span>') + '</td>' +
        '<td class="row" style="flex-wrap:nowrap"><button class="btn btn-ghost btn-sm" data-job-edit="' + esc(j.id) + '">Edit</button><button class="btn btn-ghost btn-sm" data-job-toggle="' + esc(j.id) + '">' + (j.open ? 'Close' : 'Reopen') + '</button></td></tr>').join('') ||
        '<tr><td colspan="8" class="muted">No job openings yet.</td></tr>') + '</tbody></table></div></div>';

    el.querySelector('#apl-filter').addEventListener('click', (ev) => { const f = ev.target.dataset.f; if (f) { filter = f; HR.render(); } });
    el.querySelector('#job-new').addEventListener('click', () => jobDialog());
    el.addEventListener('click', (ev) => {
      const t = ev.target.dataset;
      if (t.jobEdit) jobDialog(HR.jobs().find((j) => j.id === t.jobEdit));
      if (t.jobToggle) { const j = HR.jobs().find((x) => x.id === t.jobToggle); ERP.update(HR.K.jobs, j.id, { open: !j.open }); HR.render(); }
    });
  }

  /** Open or download the resume the applicant attached on the Apply page (kept in this browser). */
  function openResume(a, how) {
    let r = null;
    try { r = JSON.parse(localStorage.getItem('erp:hr.resume.' + a.id)); } catch (e) { /* ignore */ }
    if (!r || !r.data) { window.alert('This resume is not saved in this browser. It may have been sent from another device. Ask ' + a.firstName + ' to bring a copy.'); return; }
    const [head, b64] = r.data.split(',');
    const bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: r.type || head.slice(5, head.indexOf(';')) }));
    if (how === 'view') window.open(url, '_blank');
    else { const l = document.createElement('a'); l.href = url; l.download = r.name; document.body.appendChild(l); l.click(); l.remove(); }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  /* ---------------- one applicant ---------------- */
  function detailPage(el, id) {
    const a = HR.applicants().find((x) => x.id === id);
    if (!a) { el.innerHTML = '<p class="small"><a href="#/hiring">← Hiring</a></p>' + HR.empty('Application not found.'); return; }
    const j = job(a.jobId), ag = age(a.birthDate);
    const flags = [];
    if (ag !== null && ag < 18) flags.push(['bad', 'Under 18 (' + ag + '). Crew must be at least 18 for night work and most store tasks (RA 9231).']);
    if (a.healthCert !== 'Yes') flags.push(['warn', 'No health certificate yet. Food handlers need one from the Cebu City Health Department before their first shift; onboarding adds it as a task.']);
    const acts = {
      New: '<button class="btn" data-a="interview">Set interview</button><button class="btn btn-ghost" data-a="reject">Not selected</button>',
      Interview: '<button class="btn" data-a="offer">Make offer</button><button class="btn btn-ghost" data-a="interview">Change interview</button><button class="btn btn-ghost" data-a="reject">Not selected</button>',
      Offer: '<a class="btn btn-orange" href="#/onboarding/new/' + esc(a.id) + '">Hire and start onboarding</a><button class="btn btn-ghost" data-a="reject">Declined / not selected</button>',
      Hired: a.employeeId ? '<a class="btn" href="#/people/' + esc(a.employeeId) + '">Open employee profile</a>' : '',
      'Not selected': '<button class="btn btn-ghost" data-a="reopen">Move back to New</button>'
    }[a.status] || '';
    const row = (l, v) => '<dt>' + esc(l) + '</dt><dd>' + (v || '—') + '</dd>';

    el.innerHTML = '<p class="small"><a href="#/hiring">← Hiring</a></p>' +
      '<div class="card hr-profile-head">' + avatar(a) + '<div><h2>' + esc(fullName(a)) + ' ' + HR.statusBadge(a.status) + '</h2>' +
      '<p class="muted">Applied for <strong>' + esc(j.title) + '</strong> · ' + esc(when(a.appliedAt)) + ' (' + esc(ago(a.appliedAt)) + ')</p>' +
      (a.status === 'Interview' && a.interviewAt ? '<p><strong>Interview:</strong> ' + esc(when(a.interviewAt)) + '</p>' : '') + '</div>' +
      '<div class="hr-profile-actions">' + acts + '</div></div>' +
      flags.map(([lv, t]) => '<div class="notice ' + (lv === 'bad' ? 'bad' : '') + '">' + esc(t) + '</div>').join('') +
      '<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px;margin-top:16px">' +
      '<div class="card"><h3>Application</h3><dl class="hr-dl">' +
      row('Mobile', esc(a.phone)) + row('Email', esc(a.email)) + row('Birthday', a.birthDate ? esc(HR.fmtDate(a.birthDate, true)) + (ag !== null ? ' (' + ag + ' years old)' : '') : '') +
      row('Address', esc(a.address)) + row('Shift wanted', esc(a.preferredShift)) + row('Work experience', esc(a.experience)) +
      row('Resume', a.resume ? esc(a.resume.name) + ' <span class="muted small">(' + Math.max(1, Math.round(a.resume.size / 1024)) + ' KB)</span><br>' +
        '<button class="btn btn-ghost btn-sm" type="button" data-resume="view">View</button> <button class="btn btn-ghost btn-sm" type="button" data-resume="download">Download</button>' : 'None attached') +
      row('Health certificate', esc(a.healthCert)) + row('Pay offered', peso(j.dailyRate) + ' a day, ' + esc((j.type || '').toLowerCase()) + (j.partTime ? ', part-time up to ' + esc(j.weeklyHours || 24) + ' hours a week' : '')) + '</dl></div>' +
      '<div class="card"><h3>Notes</h3><form id="apl-notes"><textarea name="notes" rows="5" style="width:100%" placeholder="Interview notes, references, availability">' + esc(a.notes || '') + '</textarea>' +
      '<div class="row" style="margin-top:8px"><button class="btn btn-sm" type="submit">Save notes</button><span class="small muted" id="apl-saved"></span></div></form>' +
      '<h3 style="margin-top:16px">History</h3><ul class="small">' + ['<li>' + esc(when(a.appliedAt)) + ': applied on the Apply page</li>'].concat((a.history || []).map((h) => '<li>' + esc(when(h.at)) + ': ' + esc(h.text) + ' (' + esc(h.by) + ')</li>')).join('') + '</ul></div></div>';

    el.querySelectorAll('[data-resume]').forEach((b) => b.addEventListener('click', () => openResume(a, b.dataset.resume)));
    el.querySelector('#apl-notes').addEventListener('submit', (ev) => {
      ev.preventDefault();
      ERP.update(HR.K.apl, a.id, { notes: new FormData(ev.target).get('notes') });
      el.querySelector('#apl-saved').textContent = 'Saved';
    });
    el.querySelector('.hr-profile-actions').addEventListener('click', (ev) => {
      const act = ev.target.dataset.a;
      if (act === 'interview') interviewDialog(a);
      if (act === 'offer') { save(a.id, { status: 'Offer' }, 'offer made: ' + peso(j.dailyRate) + ' a day'); HR.render(); }
      if (act === 'reject') { save(a.id, { status: 'Not selected' }, 'marked not selected'); HR.render(); }
      if (act === 'reopen') { save(a.id, { status: 'New' }, 'moved back to New'); HR.render(); }
    });
  }

  HR.view('hiring', {
    render(el, p) { if (p[0]) detailPage(el, p[0]); else listPage(el); }
  });
})();
