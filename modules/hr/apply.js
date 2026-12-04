/* Public job application page (HR module, Samson Group).
 * Reads open jobs from hr.jobOpenings and adds the application to hr.applicants
 * with status "New". HR sees it in HR → Hiring and in the notification bell. */
(function () {
  const esc = ERP.esc;
  const $ = (s) => document.querySelector(s);
  const today = ERP.isoDate();
  const MIN_AGE = 18;

  const openJobs = () => ERP.get('hr.jobOpenings', []).filter((j) => j.open);
  const age = (birth) => {
    const [y, m, d] = birth.split('-').map(Number), [ty, tm, td] = today.split('-').map(Number);
    return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
  };
  const nextId = () => {
    const n = ERP.get('hr.applicants', []).reduce((mx, a) => Math.max(mx, Number(String(a.id).replace(/\D/g, '')) || 0), 0) + 1;
    return 'APP-' + String(n).padStart(3, '0');
  };

  function renderJobs(selected) {
    const jobs = openJobs();
    $('#jobs').innerHTML = jobs.length ? jobs.map((j) =>
      '<article class="apply-job' + (j.id === selected ? ' on' : '') + '"><h3>' + esc(j.title) + '</h3>' +
      '<p class="apply-tags"><span>' + esc(j.shift) + '</span><span>' + esc(j.type) + '</span>' + (j.partTime ? '<span>Part-time, up to ' + esc(j.weeklyHours || 24) + ' hrs a week</span>' : '') + '<span>' + ERP.peso(j.dailyRate) + ' a day</span>' + (j.slots > 1 ? '<span>' + esc(j.slots) + ' openings</span>' : '') + '</p>' +
      '<p>' + esc(j.description || '') + '</p><button class="btn" type="button" data-job="' + esc(j.id) + '">Apply for this job</button></article>').join('')
      : '<p class="muted">No open jobs right now. Please check again soon.</p>';
  }

  function renderForm(jobId) {
    const jobs = openJobs();
    if (!jobs.length) { $('#apply-card').hidden = true; return; }
    $('#apply-card').hidden = false;
    $('#apply-card').innerHTML = '<h2 id="form-title">Your application</h2><p class="muted small">Fields with * are required.</p>' +
      '<form id="apply-form" class="form-grid">' +
      '<label class="span-all">Job *<select name="jobId" required>' + jobs.map((j) => '<option value="' + esc(j.id) + '"' + (j.id === jobId ? ' selected' : '') + '>' + esc(j.title + ' (' + j.shift + ')') + '</option>').join('') + '</select></label>' +
      '<label>First name *<input name="firstName" required autocomplete="given-name"></label>' +
      '<label>Last name *<input name="lastName" required autocomplete="family-name"></label>' +
      '<label>Mobile number *<input name="phone" required inputmode="tel" autocomplete="tel" placeholder="0917 123 4567" pattern="[0-9 +\\-]{10,16}"></label>' +
      '<label>Email<input name="email" type="email" autocomplete="email"></label>' +
      '<label>Birthday *<input name="birthDate" type="date" required max="' + today + '"></label>' +
      '<label>Home address *<input name="address" required autocomplete="street-address" placeholder="Barangay, city"></label>' +
      '<label>Shift you want<select name="preferredShift"><option>Any</option><option>Morning</option><option>Afternoon</option><option>Night</option><option>Part-time (rush hours)</option></select></label>' +
      '<label>Health certificate<select name="healthCert"><option value="No">None yet</option><option value="Yes">Yes, I have one</option></select></label>' +
      '<label class="span-all">Work experience<textarea name="experience" rows="3" placeholder="Past jobs, or your school if this is your first job"></textarea></label>' +
      '<label class="check span-all"><input type="checkbox" name="consent" required> I agree that 7-Eleven West Jones Residences may keep and use my details only to process this application, as allowed by the Data Privacy Act of 2012 (RA 10173). *</label>' +
      '<p class="auth-error span-all" id="apply-error" role="alert"></p>' +
      '<div class="span-all"><button class="btn btn-orange apply-send" type="submit">Send application</button></div></form>';

    $('#apply-form').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const d = Object.fromEntries(new FormData(ev.target));
      if (age(d.birthDate) < MIN_AGE) { $('#apply-error').textContent = 'Sorry, you must be at least ' + MIN_AGE + ' years old to apply.'; return; }
      const trimmed = {};
      ['firstName', 'lastName', 'phone', 'email', 'address', 'experience'].forEach((k) => { trimmed[k] = String(d[k] || '').trim(); });
      const app = Object.assign({
        id: nextId(), jobId: d.jobId, birthDate: d.birthDate, preferredShift: d.preferredShift, healthCert: d.healthCert,
        appliedAt: today + 'T' + ERP.nowTime(), status: 'New', interviewAt: '', notes: '', employeeId: '', history: []
      }, trimmed);
      ERP.add('hr.applicants', app);
      const job = openJobs().find((j) => j.id === d.jobId) || {};
      $('#apply-card').innerHTML = '<div class="apply-done"><span aria-hidden="true">✓</span><h2>Thank you, ' + esc(app.firstName) + '!</h2>' +
        '<p>We received your application for <strong>' + esc(job.title || 'the job') + '</strong>. Your reference number is <strong>' + esc(app.id) + '</strong>.</p>' +
        '<p class="muted">HR will contact you at ' + esc(app.phone) + ' to set an interview.</p>' +
        '<button class="btn btn-ghost" type="button" id="apply-again">Send another application</button></div>';
      $('#apply-again').addEventListener('click', () => renderForm());
      $('#apply-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  $('#jobs').addEventListener('click', (ev) => {
    const id = ev.target.dataset.job;
    if (!id) return;
    renderJobs(id);
    renderForm(id);
    $('#apply-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
    const first = $('#apply-form [name=firstName]');
    if (first) first.focus({ preventScroll: true });
  });

  renderJobs();
  renderForm();
})();
