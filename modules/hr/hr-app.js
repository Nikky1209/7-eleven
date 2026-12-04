/*
 * HR module core (Samson Group).
 *
 * The HR page works like an HR platform: a side menu of HR apps that all read and
 * write ONE employee record. Every area lives in its own file and registers a view:
 *   hr-people.js     Directory, employee profile, org chart
 *   hr-workflows.js  Onboarding and offboarding checklists, hire form
 *   hr-time.js       Shift schedule, attendance, time off
 *   hr-pay.js        Payroll, compliance (SSS, PhilHealth, Pag-IBIG, BIR), settings
 *   hr-insights.js   Home dashboard, reports, apps and access
 * Pages are addressed by the URL hash, e.g. #/people/E004/time.
 * Pay math is in payroll.js, other rules in hr-rules.js (both have node tests).
 * Writes only keys that start with "hr.".
 */
(function () {
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = ERP.esc;
  const K = {
    emp: 'hr.employees', sched: 'hr.schedule', att: 'hr.attendance', shifts: 'hr.shiftTypes', settings: 'hr.settings',
    hol: 'hr.holidays', runs: 'hr.payrollRuns', leave: 'hr.leaveRequests', policies: 'hr.leavePolicies',
    wf: 'hr.workflows', tpl: 'hr.workflowTemplates', apps: 'hr.apps', act: 'hr.activity',
    jobs: 'hr.jobOpenings', apl: 'hr.applicants'
  };
  const user = (window.ERP_AUTH && ERP_AUTH.user()) || { name: 'HR' };

  /* Side menu. Grouped the way HR platforms group their apps. */
  const NAV = [
    { group: '', items: [['home', 'Home', 'home']] },
    { group: 'People', items: [['people', 'Directory', 'users'], ['org', 'Org chart', 'org'], ['hiring', 'Hiring', 'briefcase'], ['onboarding', 'Onboarding', 'userPlus'], ['offboarding', 'Offboarding', 'userMinus']] },
    { group: 'Time', items: [['schedule', 'Shift schedule', 'calendar'], ['attendance', 'Time and attendance', 'clock'], ['timeoff', 'Time off', 'sun'], ['kiosk', 'Store time clock', 'tablet', 'kiosk.html']] },
    { group: 'Pay', items: [['payroll', 'Payroll', 'peso'], ['compliance', 'Compliance', 'shield']] },
    { group: 'Insights', items: [['reports', 'Reports', 'chart']] },
    { group: 'Platform', items: [['apps', 'Apps and access', 'grid'], ['settings', 'Settings', 'gear']] }
  ];

  const ICONS = {
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    org: '<rect x="9" y="2" width="6" height="5" rx="1"/><rect x="2" y="17" width="6" height="5" rx="1"/><rect x="16" y="17" width="6" height="5" rx="1"/><path d="M12 7v5M5 17v-5h14v5"/>',
    userPlus: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M20 8v6M23 11h-6"/>',
    userMinus: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 11h-6"/>',
    briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2M2 13h20"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    tablet: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M11 18h2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    peso: '<path d="M7 21V3h6a5 5 0 0 1 0 10H7M4 7h14M4 10h14"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>',
    chart: '<path d="M3 3v18h18"/><path d="M7 16v-4M12 16V8M17 16v-7"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>'
  };
  const icon = (n) => '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[n] || '') + '</svg>';

  const HR = {
    K, $, $$, esc, icon, user, NAV,
    peso: ERP.peso,
    today: ERP.isoDate(),
    views: {},

    /* ---------- data ---------- */
    employees: () => ERP.get(K.emp, []),
    emp: (id) => HR.employees().find((e) => e.id === id),
    name: (id) => { const e = HR.emp(id); return e ? e.firstName + ' ' + e.lastName : (id || '—'); },
    active: () => HR.employees().filter((e) => e.status === 'Active'),
    settings: () => ERP.get(K.settings, {}),
    shiftTypes: () => ERP.get(K.shifts, []),
    holidays: () => ERP.get(K.hol, []),
    leaveReqs: () => ERP.get(K.leave, []),
    policies: () => ERP.get(K.policies, []),
    workflows: () => ERP.get(K.wf, []),
    templates: () => ERP.get(K.tpl, []),
    appList: () => ERP.get(K.apps, []),
    policy: (code) => HR.policies().find((p) => p.code === code) || { code, name: code },
    /** "Morning", "Evening rush", ... from the shift types. */
    shiftName: (code) => (HR.shiftTypes().find((s) => s.code === code) || { name: code }).name,
    isPartTime: (e) => !!e && e.workSchedule === 'Part-time',
    /** Hours a leave day is paid for: a part-timer's usual shift, everyone else a full day. */
    leaveHours: (e) => HRPayroll.leaveHours(e, HR.settings()),

    /** Record who did what. Shown on Home and on each profile. */
    log(employeeId, text) {
      ERP.add(K.act, { at: HR.today + 'T' + ERP.nowTime() + ':00', employeeId, text, by: user.name }, 'ACT');
    },

    /** Change an employee record and log it. */
    saveEmp(id, patch, note) {
      ERP.update(K.emp, id, patch);
      if (note) HR.log(id, note);
    },

    nextEmpId() {
      const n = HR.employees().reduce((mx, e) => Math.max(mx, Number(String(e.id).replace(/\D/g, '')) || 0), 0) + 1;
      return 'E' + String(n).padStart(3, '0');
    },

    /* ---------- formatting ---------- */
    fmtDate(iso, long) {
      if (!iso) return '—';
      const [y, m, d] = iso.split('-').map(Number);
      return new Date(y, m - 1, d).toLocaleDateString('en-PH', long ? { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' } : { weekday: 'short', month: 'short', day: 'numeric' });
    },
    hm: (min) => Math.floor(min / 60) + 'h ' + String(min % 60).padStart(2, '0') + 'm',
    mondayOf(iso) { const [y, m, d] = iso.split('-').map(Number); return ERP.addDays(iso, -((new Date(y, m - 1, d).getDay() + 6) % 7)); },
    initials: (e) => ((e.firstName || '?')[0] + (e.lastName || '')[0]).toUpperCase(),
    avatar(e, size) {
      if (!e) return '';
      const hue = [...String(e.id)].reduce((h, c) => h + c.charCodeAt(0) * 37, 0) % 3;
      return '<span class="hr-av hr-av-' + hue + (size ? ' hr-av-' + size : '') + '" aria-hidden="true">' + esc(HR.initials(e)) + '</span>';
    },
    person(e, sub) {
      if (!e) return '—';
      return '<a class="hr-person" href="#/people/' + esc(e.id) + '">' + HR.avatar(e) + '<span><strong>' + esc(e.firstName + ' ' + e.lastName) + '</strong>' +
        '<small>' + esc(sub !== undefined ? sub : e.position) + '</small></span></a>';
    },
    statusBadge(s) {
      const cls = { Active: 'ok', 'Pre-hire': 'warn', Inactive: '', Approved: 'ok', Pending: 'warn', Declined: 'bad', Cancelled: '', 'In progress': 'warn', Completed: 'ok', New: 'bad', Interview: 'warn', Offer: 'warn', Hired: 'ok', 'Not selected': '' }[s];
      return '<span class="badge ' + (cls || '') + '">' + esc(s) + '</span>';
    },
    kpi(label, value, cls, sub, href) {
      const tag = href ? 'a' : 'div';
      return '<' + tag + ' class="kpi ' + (cls || '') + '"' + (href ? ' href="' + href + '"' : '') + '><div class="muted small">' + esc(label) + '</div><div class="stat">' + value + '</div>' +
        (sub ? '<div class="small muted">' + sub + '</div>' : '') + '</' + tag + '>';
    },
    empty: (text) => '<p class="hr-empty">' + esc(text) + '</p>',
    options: (list, sel) => list.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return '<option value="' + esc(v) + '"' + (String(v) === String(sel) ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join(''),

    /* ---------- one shared dialog ---------- */
    /**
     * HR.dialog('Title', '<label>..</label>', { submit: 'Save', onSubmit(data, form) { return false to keep open } })
     * Without onSubmit it only shows a Close button (and Print if print: true).
     */
    dialog(title, body, opts) {
      opts = opts || {};
      const dlg = $('#hr-dialog'), form = $('#hr-dialog-form');
      $('#hr-dialog-title').textContent = title;
      $('#hr-dialog-body').innerHTML = body;
      dlg.classList.toggle('wide', !!opts.wide);
      $('#hr-dialog-actions').innerHTML =
        (opts.print ? '<button type="button" class="btn btn-ghost" data-dlg="print">Print</button>' : '') +
        '<button type="button" class="btn btn-ghost" data-dlg="close">' + (opts.onSubmit ? 'Cancel' : 'Close') + '</button>' +
        (opts.onSubmit ? '<button type="submit" class="btn">' + esc(opts.submit || 'Save') + '</button>' : '');
      form.onsubmit = (ev) => {
        ev.preventDefault();
        if (!opts.onSubmit) return dlg.close();
        const keep = opts.onSubmit(Object.fromEntries(new FormData(form)), form);
        if (keep !== false) { dlg.close(); HR.render(); }
      };
      $('#hr-dialog-actions').onclick = (ev) => {
        const a = ev.target.dataset.dlg;
        if (a === 'close') dlg.close();
        if (a === 'print') window.print();
      };
      dlg.showModal();
      const first = $('#hr-dialog-body input, #hr-dialog-body select, #hr-dialog-body textarea');
      if (first) first.focus();
      if (opts.onOpen) opts.onOpen(form);
      return form;
    },

    /* ---------- things that need attention ---------- */
    alerts() {
      const st = HR.settings();
      const out = [];
      HR.employees().forEach((e) => HRRules.complianceIssues(e, st, HR.today).forEach((i) => out.push(Object.assign({ emp: e }, i))));
      return out.sort((a, b) => (a.level === b.level ? 0 : a.level === 'bad' ? -1 : 1));
    },
    openTasks() {
      const out = [];
      HR.workflows().filter((w) => w.status === 'In progress').forEach((w) => w.tasks.filter((t) => !t.done).forEach((t) => out.push({ wf: w, task: t })));
      return out.sort((a, b) => a.task.due.localeCompare(b.task.due));
    },
    pendingLeave: () => HR.leaveReqs().filter((r) => r.status === 'Pending'),
    /** Basic pay earned in a year: time records in the system, plus any opening balance carried over
     *  from before the records start (e.ytdOpening). Used for 13th month and final pay. */
    basicYtd(e, year, upTo) {
      year = String(year || HR.today.slice(0, 4));
      const att = ERP.get(K.att, []).filter((r) => r.employeeId === e.id && r.date.slice(0, 4) === year && (!upTo || r.date <= upTo));
      const open = e.ytdOpening && String(e.ytdOpening.year) === year ? e.ytdOpening.basic : 0;
      return Math.round((HRPayroll.computePay(e, att, HR.shiftTypes(), HR.settings(), HR.holidays()).basic + open) * 100) / 100;
    },
    jobs: () => ERP.get(K.jobs, []),
    applicants: () => ERP.get(K.apl, []),

    /* ---------- views and router ---------- */
    /** Register a page: HR.view('people', { title, render(el, params) }) */
    view(id, def) { HR.views[id] = def; },
    go(hash) { if (location.hash === hash) HR.render(); else location.hash = hash; },
    route() {
      const parts = (location.hash.replace(/^#\/?/, '') || 'home').split('/').map(decodeURIComponent);
      return { id: HR.views[parts[0]] ? parts[0] : 'home', params: parts.slice(1) };
    },

    render() {
      const { id, params } = HR.route();
      renderSide(id);
      const host = $('#hr-view');
      const el = document.createElement('div'); // fresh element each time, so listeners never stack
      el.className = 'hr-page';
      host.replaceChildren(el);
      HR.views[id].render(el, params);
      try { sessionStorage.setItem('hr.route', location.hash); } catch (e) { /* ignore */ }
    },

    start() {
      if (!location.hash) {
        let saved = '';
        try { saved = sessionStorage.getItem('hr.route') || ''; } catch (e) { /* ignore */ }
        history.replaceState(null, '', saved || '#/home');
      }
      window.addEventListener('hashchange', () => { HR.render(); window.scrollTo({ top: 0 }); });
      setupSearch();
      HR.render();
    }
  };

  /* Side menu with live counts (pending approvals, open tasks, alerts) */
  function renderSide(current) {
    const counts = {
      timeoff: HR.pendingLeave().length,
      hiring: HR.applicants().filter((a) => a.status === 'New').length,
      onboarding: HR.openTasks().filter((x) => x.wf.type === 'onboarding').length,
      offboarding: HR.openTasks().filter((x) => x.wf.type === 'offboarding').length,
      compliance: HR.alerts().filter((a) => a.level === 'bad').length,
      schedule: ERP.shortShifts(ERP.staffingData(), HR.today, ERP.addDays(HR.today, 13)).length
    };
    $('#hr-side').innerHTML = NAV.map((g) =>
      '<div class="hr-side-group">' + (g.group ? '<div class="hr-side-label">' + esc(g.group) + '</div>' : '') +
      g.items.map(([id, label, ic, href]) => '<a href="' + (href || '#/' + id) + '" class="' + (id === current ? 'on' : '') + '"' + (id === current ? ' aria-current="page"' : '') + '>' +
        icon(ic) + '<span>' + esc(label) + '</span>' + (counts[id] ? '<em class="' + (id === 'compliance' || id === 'schedule' ? 'bad' : '') + '">' + counts[id] + '</em>' : '') + '</a>').join('') +
      '</div>').join('');
  }

  /* Global search: people by name, ID, position or phone, and HR pages by name */
  function setupSearch() {
    const input = $('#hr-search'), box = $('#hr-search-results');
    const pages = NAV.flatMap((g) => g.items.map(([id, label, ic, href]) => ({ id, label, ic, link: href || '#/' + id })));
    let hits = [];
    function show() {
      const q = input.value.trim().toLowerCase();
      if (!q) { box.hidden = true; return; }
      const people = HR.employees().filter((e) => [e.firstName + ' ' + e.lastName, e.id, e.position, e.phone].join(' ').toLowerCase().includes(q)).slice(0, 6);
      const pg = pages.filter((p) => p.label.toLowerCase().includes(q)).slice(0, 4);
      hits = people.map((e) => '#/people/' + e.id).concat(pg.map((p) => p.link));
      box.innerHTML = (people.length ? '<div class="hr-sr-label">People</div>' + people.map((e) => '<a href="#/people/' + esc(e.id) + '">' + HR.avatar(e, 'sm') + '<span>' + esc(e.firstName + ' ' + e.lastName) + ' <small>' + esc(e.position) + ' · ' + esc(e.status) + '</small></span></a>').join('') : '') +
        (pg.length ? '<div class="hr-sr-label">Pages</div>' + pg.map((p) => '<a href="' + esc(p.link) + '">' + icon(p.ic) + '<span>' + esc(p.label) + '</span></a>').join('') : '') +
        (hits.length ? '' : '<div class="hr-sr-label">No matches</div>');
      box.hidden = false;
    }
    input.addEventListener('input', show);
    input.addEventListener('focus', show);
    input.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' && hits[0]) { if (hits[0][0] !== '#') { location.href = hits[0]; return; } HR.go(hits[0]); input.value = ''; box.hidden = true; input.blur(); }
      if (ev.key === 'Escape') { input.value = ''; box.hidden = true; }
    });
    box.addEventListener('click', () => { input.value = ''; box.hidden = true; });
    document.addEventListener('click', (ev) => { if (!ev.target.closest('.hr-search')) box.hidden = true; });
  }

  window.HR = HR;
})();
