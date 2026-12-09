/*
 * Shared header, footer and login check. Every page includes:
 *   <header id="app-nav"></header> ... <footer id="app-footer"></footer>
 * and loads this script AFTER store.js, the seed files and data/accounts.js.
 *
 * Pages set <body data-module="hr"> (or "home", "login", "denied", "apply").
 * "login" and "apply" (the public job application page) need no login.
 * - Not logged in      -> sent to the login page (index.html)
 * - Wrong module role  -> sent to denied.html
 * - admin              -> can open everything
 */
(function () {
  // Works from any folder depth, on Live Server, GitHub Pages, or file://
  const ROOT = new URL('../../', document.currentScript.src).href;
  const SESSION_KEY = 'erp-session'; // not "erp:" so "Reset demo data" keeps you logged in

  const MODULES = [
    { id: 'hr', name: 'HR' },
    { id: 'manufacturing', name: 'Manufacturing' },
    { id: 'sales', name: 'Sales' },
    { id: 'finance', name: 'Finance' },
    { id: 'procurement', name: 'Procurement' },
    { id: 'bi', name: 'BI' }
  ];
  window.ERP_MODULES = MODULES;

  /* Shared line icons (24x24, stroke). Use ERP_ICON('cart') anywhere. */
  const ICONS = {
    hr: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    manufacturing: '<path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 9.18 0A4 4 0 0 1 18 13.87V21H6z"/><path d="M6 17h12"/>',
    sales: '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>',
    finance: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M16 12h2M2 9h20"/>',
    procurement: '<path d="M1 3h15v13H1zM16 8h4l3 3v5h-7z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
    bi: '<path d="M3 3v18h18"/><path d="M7 14l4-4 4 4 5-6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>',
    peso: '<path d="M7 21V3h6a5 5 0 0 1 0 10H7M4 7h14M4 10h14"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    box: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.27 6.96L12 12.01l8.73-5.05M12 22.08V12"/>',
    fire: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14 0-5.5 3-7 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
    pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    wifi: '<path d="M5 12.55a11 11 0 0 1 14.08 0M1.42 9a16 16 0 0 1 21.16 0M8.53 16.11a6 6 0 0 1 6.95 0M12 20h.01"/>'
  };
  window.ERP_ICON = (name) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  window.ERP_ROOT = ROOT;

  /* ---------------- Auth ---------------- */
  /** Staff accounts: the admin-managed list, or the starting file before data loads. */
  const accounts = () => (window.ERP && ERP.get('admin.accounts')) || window.ERP_ACCOUNTS || [];
  window.ERP_STAFF_ACCOUNTS = accounts;

  const Auth = {
    user() {
      let u = null;
      try { u = JSON.parse(localStorage.getItem(SESSION_KEY)) || null; } catch (e) { return null; }
      // Always show the account's current display name (older sessions saved group names)
      const acc = u && u.role !== 'crew' && accounts().find((a) => a.username === u.username);
      if (u && u.role !== 'crew') {
        // Sessions end when the admin disables or deletes the account, and follow role changes.
        if (!acc || acc.active === false) return null;
        u.name = acc.name;
        u.role = acc.role;
      }
      if (u && u.role === 'crew') {
        // Crew sessions end as soon as HR deactivates the person.
        // New hires (Pre-hire) can already use My HR before their first day.
        const e = ERP.get('hr.employees', []).find((x) => x.id === u.employeeId);
        if (!e || (e.status !== 'Active' && e.status !== 'Pre-hire')) return null;
        u.name = e.firstName + ' ' + e.lastName;
      }
      return u;
    },
    login(username, password) {
      // Crew sign in with their employee ID (e.g. E004) and the 4-digit PIN HR gave them.
      // HR makes this login when they hire someone, so new hires (Pre-hire) can log in too.
      if (/^e\d+$/i.test(String(username).trim())) {
        const id = String(username).trim().toUpperCase();
        const e = ERP.get('hr.employees', []).find((x) => x.id === id && (x.status === 'Active' || x.status === 'Pre-hire') && x.pin && String(x.pin) === String(password));
        if (!e) return null;
        const cu = { username: e.id, role: 'crew', employeeId: e.id, name: e.firstName + ' ' + e.lastName, at: new Date().toISOString() };
        try { localStorage.setItem(SESSION_KEY, JSON.stringify(cu)); } catch (err) { /* ignore */ }
        return cu;
      }
      const acc = accounts().find((a) => a.active !== false && a.username === String(username).trim().toLowerCase() && a.password === password);
      if (!acc) return null;
      const u = { username: acc.username, role: acc.role, name: acc.name, at: new Date().toISOString() };
      try { localStorage.setItem(SESSION_KEY, JSON.stringify(u)); } catch (e) { /* ignore */ }
      return u;
    },
    logout() {
      try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ }
      location.href = ROOT;
    },
    canOpen(moduleId, u) {
      u = u || Auth.user();
      if (!u) return false;
      if (moduleId === 'crew') return u.role === 'crew';            // My HR: crew only
      // Admin works only in the Overview (insights from every module + account management);
      // the day-to-day module screens belong to each module's own account.
      if (moduleId === 'admin') return u.role === 'admin';
      if (moduleId === 'kiosk') return u.role === 'hr'; // shared time clock
      return u.role === moduleId;
    },
    /** Where a user lands after login. */
    homeFor(u) {
      // Everyone goes straight to their own module. Admin lands on the Overview.
      if (u.role === 'crew') return ROOT + 'modules/hr/crew.html';
      return ROOT + 'modules/' + u.role + '/index.html';
    }
  };
  window.ERP_AUTH = Auth;

  ERP.init();

  const current = document.body.dataset.module || 'home';
  const user = Auth.user();
  const isModule = MODULES.some((m) => m.id === current);
  const isApp = current === 'crew' || current === 'kiosk' || current === 'admin';
  const isAdmin = !!user && user.role === 'admin';
  const isCrew = !!user && user.role === 'crew';

  const isPublic = current === 'login' || current === 'apply';
  if (!isPublic) {
    if (!user) { document.documentElement.style.visibility = 'hidden'; location.replace(ROOT + '?next=' + encodeURIComponent(location.pathname)); return; }
    if ((isModule || isApp) && !Auth.canOpen(current, user)) { document.documentElement.style.visibility = 'hidden'; location.replace(ROOT + 'denied.html?m=' + current); return; }
  }

  const nav = document.getElementById('app-nav');
  if (nav) {
    nav.className = 'app-nav';
    const visible = isCrew ? [{ id: 'crew', name: 'My HR', href: ROOT + 'modules/hr/crew.html', icon: 'hr' }]
      : isAdmin ? [{ id: 'admin', name: 'Overview', href: ROOT + 'modules/admin/index.html', icon: 'bi' }, { id: 'admin-acc', name: 'Accounts', href: ROOT + 'modules/admin/index.html#accounts', icon: 'hr' }]
      : MODULES.filter((m) => Auth.canOpen(m.id, user));
    const hrefOf = (m) => m.href || ROOT + 'modules/' + m.id + '/index.html';
    nav.innerHTML =
      '<a class="brand" href="' + (user ? Auth.homeFor(user) : ROOT) + '">' +
      '<span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>' +
      '<span><strong>West Jones ERP</strong><small>7-Eleven West Jones Residences</small></span></a>' +
      (user ? '<button class="nav-toggle" aria-label="Menu" aria-expanded="false">☰</button>' +
        (isCrew || isAdmin ? '' : '<span class="nav-bell"><button class="bell-btn" id="bell" aria-label="Notifications" aria-expanded="false">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>' +
        '<b class="bell-count" hidden></b></button><div class="bell-panel" id="bell-panel" hidden></div></span>') +

        '<nav>' +
        visible.map((m) =>
          '<a href="' + hrefOf(m) + '" data-mod="' + m.id + '"' + (current === m.id ? ' class="active" aria-current="page"' : '') + '><span class="nav-ico">' + window.ERP_ICON(m.icon || m.id) + '</span><span class="nav-lbl">' + m.name + '</span><b class="nav-dot" hidden></b></a>'
        ).join('') +
        '<span class="nav-user"><span class="nav-av" aria-hidden="true">' + ERP.esc(user.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()) + '</span><span>' + ERP.esc(user.name) + '<small>' + (user.role === 'admin' ? 'Admin · overview' : isCrew ? 'Crew · ' + ERP.esc(user.employeeId) : ERP.esc(user.role.toUpperCase()) + ' module') + '</small></span>' +
        '<button class="btn btn-sm btn-logout" id="logout">Log out</button></span></nav>' : '');
    // Phone: app-style bottom tab bar with the same links
    if (user) {
      const bar = document.createElement('nav');
      bar.className = 'tabbar';
      bar.setAttribute('aria-label', 'Modules');
      bar.innerHTML = visible.map((m) => '<a href="' + hrefOf(m) + '" data-mod="' + m.id + '"' + (current === m.id ? ' class="active"' : '') + '>' +
        window.ERP_ICON(m.icon || m.id) + '<span>' + m.name + '</span><b class="nav-dot" hidden></b></a>').join('') +
        '<button type="button" id="tab-logout">' + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg><span>Log out</span></button>';
      document.body.appendChild(bar);
      document.body.classList.add('has-tabbar');
      bar.querySelector('#tab-logout').addEventListener('click', Auth.logout);
    }
    const btn = nav.querySelector('.nav-toggle');
    if (btn) btn.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', open);
    });
    const lo = nav.querySelector('#logout');
    if (lo) lo.addEventListener('click', Auth.logout);
  }

  // Module pages: put the module icon in front of the page title
  const head = document.querySelector('.page-head');
  if (head && isModule) {
    head.classList.add('page-head--mod', 'm-' + current);
    const ico = document.createElement('span');
    ico.className = 'page-ico';
    ico.innerHTML = window.ERP_ICON(current);
    head.insertBefore(ico, head.firstElementChild);
  }

  /* ---------------- Needs attention (bell, red marks, status card) ----------------
   * Read-only checks over the shared data. Each module can add its own with
   *   window.ERP_ALERT_RULES.push(() => [{ mod: 'sales', level: 'bad', text: '...', href: '...' }])
   * level "bad" = act now (red), "warn" = coming up (orange). */
  window.ERP_ALERT_RULES = window.ERP_ALERT_RULES || [];
  function coreAlerts() {
    const out = [];
    const today = ERP.isoDate();
    // `at` (optional) is when the thing happened, e.g. when an application was sent; used to put the newest first in the bell.
    const add = (mod, level, text, href, at) => out.push({ mod, level, text, href: ROOT + 'modules/' + mod + '/index.html' + (href || ''), at });
    const name = (e) => e.firstName + ' ' + e.lastName;

    // HR
    const hrs = ERP.get('hr.settings', {});
    const emps = ERP.get('hr.employees', []);
    const staff = ERP.staffingData();
    ERP.get('hr.leaveRequests', []).filter((r) => r.status === 'Pending').forEach((r) => {
      const e = emps.find((x) => x.id === r.employeeId);
      const hit = r.end >= today ? ERP.leaveImpact(staff, r).filter((x) => x.date >= today) : [];
      add('hr', hit.length ? 'bad' : 'warn', 'Time off to approve: ' + (e ? name(e) : r.employeeId) + ', from ' + ERP.dayLabel(r.start) +
        (hit.length ? '. Approving leaves the ' + ERP.shiftLabel(hit[0].date, hit[0].shift, staff.shiftTypes) + ' with ' + hit[0].have + ' of ' + hit[0].need + ' crew' + (hit.length > 1 ? ' (+' + (hit.length - 1) + ' more)' : '') : ''), '#/timeoff', r.requestedAt);
    });
    // Short shifts on the roster, today and the next 13 days
    const nowT = ERP.nowTime();
    ERP.shortShifts(staff, today, ERP.addDays(today, 13)).filter((x) => !(x.date === today && ((x.shift === 'M' && nowT >= '14:00') || (x.shift === 'A' && nowT >= '22:00'))))
      .forEach((x) => add('hr', 'bad', 'Short shift: ' + ERP.shortText(x, staff.shiftTypes, false), '#/schedule/' + x.date));
    // Part-timers rostered over their weekly hour limit, this week and next
    ERP.overHours(staff.schedule, staff.shiftTypes, emps, today, ERP.addDays(today, 7)).forEach((x) => {
      const e = emps.find((y) => y.id === x.employeeId);
      add('hr', 'warn', (e ? name(e) : x.employeeId) + ': ' + x.hours + ' hours on the roster the week of ' + ERP.dayLabel(x.week) + ', over the ' + x.limit + '-hour part-time limit', '#/schedule/' + x.week);
    });
    const plus6 = (d) => { const [y, m, dd] = d.split('-').map(Number); const t = new Date(y, m + 5, dd); return ERP.isoDate(t); };
    emps.filter((e) => e.status !== 'Inactive').forEach((e) => {
      const miss = [['sssNo', 'SSS'], ['philhealthNo', 'PhilHealth'], ['pagibigNo', 'Pag-IBIG'], ['tin', 'TIN']].filter(([k]) => k in e && !e[k]).map((x) => x[1]);
      const to = '#/people/' + e.id + '/compliance';
      if (miss.length) add('hr', 'bad', name(e) + ': missing ' + miss.join(', '), to);
      if ('healthCardExpiry' in e && (!e.healthCardExpiry || e.healthCardExpiry < today)) add('hr', 'bad', name(e) + ': health certificate ' + (e.healthCardExpiry ? 'expired' : 'missing'), to);
      if (hrs.minimumDailyRate && e.dailyRate < hrs.minimumDailyRate) add('hr', 'bad', name(e) + ': pay below minimum wage', to);
      if (e.employmentType === 'Probationary' && e.dateHired && e.dateHired <= today && plus6(e.dateHired) <= today) add('hr', 'bad', name(e) + ': past 6-month probation', to);
    });
    ERP.get('hr.workflows', []).filter((w) => w.status === 'In progress').forEach((w) => {
      const late = (w.tasks || []).filter((t) => !t.done && t.due < today).length;
      if (late) add('hr', 'bad', late + ' overdue ' + w.type + ' task(s) for ' + ((emps.find((x) => x.id === w.employeeId) || {}).firstName || w.employeeId), '#/' + w.type + '/' + w.id);
    });
    // Hiring: new applications from the public Apply page, and interviews today
    ERP.get('hr.applicants', []).forEach((a) => {
      const job = ERP.get('hr.jobOpenings', []).find((j) => j.id === a.jobId);
      if (a.status === 'New') add('hr', 'warn', 'New application: ' + a.firstName + ' ' + a.lastName + (job ? ' for ' + job.title : ''), '#/hiring/' + a.id, a.appliedAt);
      if (a.status === 'Interview' && (a.interviewAt || '').slice(0, 10) === today) add('hr', 'warn', 'Interview today at ' + ERP.t12(a.interviewAt.slice(11, 16)) + ': ' + a.firstName + ' ' + a.lastName, '#/hiring/' + a.id);
    });
    const open = ERP.get('hr.attendance', []).filter((r) => !r.timeOut && r.date < ERP.addDays(today, -1)).length;
    if (open) add('hr', 'warn', open + ' time record(s) with no time out', '#/attendance');

    // Sales: failed digital payments today
    const tx = ERP.get('sales.transactions', []);
    const failed = tx.filter((t) => t.date === today && t.status === 'Failed').length;
    if (failed) add('sales', 'warn', failed + ' failed e-wallet / card payment(s) today');

    // Finance: shift cash counts over / short in the last 7 days
    const fs = ERP.get('finance.settings', {});
    const flagged = ERP.get('finance.cashCounts', []).filter((c) => c.date >= ERP.addDays(today, -6) && !c.checked).filter((c) => { // Finance: counts marked 'checked' by the manager no longer warn
      const exp = (fs.cashFloat || 0) + tx.filter((t) => t.status === 'Paid' && t.method === 'Cash' && t.shift === c.shift && ERP.shiftDate(t.date, t.time) === c.date).reduce((a, t) => a + t.total, 0);
      return Math.abs(c.counted - exp) > (fs.varianceTolerance || 50);
    }).length;
    if (flagged) add('finance', 'bad', flagged + ' shift cash count(s) over / short to check');

    // Procurement: items at or below their reorder point (needs inventory.js on the page)
    if (window.ERPInventory) {
      try {
        const inv = ERPInventory.load(), onHand = ERPInventory.onHand(inv), rules = ERP.get('procurement.stockRules', {});
        const low = Object.keys(rules).filter((k) => (onHand[k] || 0) <= rules[k].reorderPoint).length;
        if (low) add('procurement', 'warn', low + ' item(s) at or below the reorder point');
      } catch (e) { /* ignore */ }
    }
    return out;
  }
  function everyAlert() {
    let list = coreAlerts();
    window.ERP_ALERT_RULES.forEach((fn) => { try { list = list.concat(fn() || []); } catch (e) { /* ignore */ } });
    return list;
  }
  function allAlerts() { return everyAlert().filter((a) => Auth.canOpen(a.mod, user)); }

  /* Newest first: every notification gets the time it first showed up, kept in this browser.
   * If the alert says when it happened (`at`, e.g. an application's send time) that time is used instead.
   * On the very first visit there is no history yet, so alerts with no date of their own go below the dated ones. */
  const SEEN_KEY = 'erp:ui.alertSeen';
  function stampAlerts(list) {
    let seen = null;
    try { seen = JSON.parse(localStorage.getItem(SEEN_KEY)); } catch (e) { seen = null; }
    const firstVisit = !seen || typeof seen !== 'object';
    if (firstVisit) seen = {};
    const nowMs = Date.now(), todayIso = ERP.isoDate();
    // Keep stamps of alerts not on this page too (other modules, other logins) for 14 days, so they keep their place.
    const keep = {};
    Object.keys(seen).forEach((k) => { if (seen[k] === 0 || nowMs - seen[k] < 14 * 86400000) keep[k] = seen[k]; });
    list.forEach((x) => {
      const key = x.mod + '|' + x.href + '|' + x.text;
      let t = seen[key];
      if (typeof t !== 'number') {
        t = firstVisit ? 0 : nowMs;
        if (x.at) {
          const s = String(x.at);
          // A date with no time that is today counts as "just now"; otherwise use the real date and time.
          const ms = s.length <= 10 ? (s === todayIso ? nowMs : new Date(s + 'T12:00').getTime()) : new Date(s).getTime();
          // Times are saved to the minute, so anything from the last few minutes is "just now".
          if (!isNaN(ms)) t = nowMs - ms < 5 * 60000 ? nowMs : ms;
        }
      }
      keep[key] = t;
      x.seenAt = t;
    });
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(keep)); } catch (e) { /* storage full: just skip */ }
    return list;
  }
  function newestFirst(list) {
    return list.map((x, i) => [x, i]).sort((a, b) => (b[0].seenAt - a[0].seenAt) ||
      ((a[0].level === 'bad' ? 0 : 1) - (b[0].level === 'bad' ? 0 : 1)) || (a[1] - b[1])).map((p) => p[0]);
  }
  function agoText(ms) {
    const m = Math.round((Date.now() - ms) / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return m + ' min ago';
    const h = Math.round(m / 60);
    if (h < 24) return h + ' hr ago';
    const d = Math.round(h / 24);
    return d === 1 ? 'yesterday' : d + ' days ago';
  }
  // The admin Overview counts every module's alerts without opening the modules.
  window.ERP_ALL_ALERTS = everyAlert;

  function renderAlerts() {
    if (!user || current === 'login' || isCrew || isAdmin) return;
    const list = stampAlerts(allAlerts());
    const esc = ERP.esc;
    // red marks on the module links
    document.querySelectorAll('.app-nav nav a[data-mod], .tabbar a[data-mod]').forEach((a) => {
      const mine = list.filter((x) => x.mod === a.dataset.mod);
      const dot = a.querySelector('.nav-dot');
      dot.hidden = !mine.length;
      dot.textContent = mine.length;
      dot.className = 'nav-dot' + (mine.some((x) => x.level === 'bad') ? '' : ' warn');
      a.title = mine.length ? mine.length + ' need attention' : '';
    });
    // bell
    const cnt = document.querySelector('.bell-count');
    if (cnt) {
      cnt.hidden = !list.length;
      cnt.textContent = list.length > 99 ? '99+' : list.length;
      const names = {};
      MODULES.forEach((m) => { names[m.id] = m.name; });
      document.getElementById('bell-panel').innerHTML = '<div class="bell-head"><strong>Notifications</strong><span>' + (list.length ? list.length + ' need attention · newest first' : 'All clear') + '</span></div>' +
        (list.length ? newestFirst(list).map((x) =>
          '<a class="bell-item ' + x.level + '" href="' + esc(x.href) + '"><i></i><span>' + esc(x.text) + '<small>' + esc(names[x.mod] || x.mod) + (x.seenAt ? ' · ' + esc(agoText(x.seenAt)) : '') + '</small></span></a>').join('')
          : '<p class="bell-empty">Nothing needs attention right now.</p>');
    }
    // status card at the top of the module page
    const head = document.querySelector('.page-head');
    if (head && isModule) {
      let card = document.getElementById('status-card');
      if (!card) { card = document.createElement('div'); card.id = 'status-card'; head.insertAdjacentElement('afterend', card); }
      const mine = list.filter((x) => x.mod === current);
      const bad = mine.filter((x) => x.level === 'bad').length;
      card.className = 'status-card ' + (bad ? 'bad' : mine.length ? 'warn' : 'ok');
      card.innerHTML = '<span class="status-light" aria-hidden="true"></span><div class="status-main"><strong>' +
        (mine.length ? mine.length + ' thing' + (mine.length === 1 ? '' : 's') + ' need' + (mine.length === 1 ? 's' : '') + ' attention' : 'All good') + '</strong><small>' +
        (mine.length ? (bad ? bad + ' to fix now' : 'Nothing urgent') + (mine.length - bad ? ' · ' + (mine.length - bad) + ' coming up' : '') : 'Nothing needs attention in this module right now.') + '</small></div>' +
        (mine.length ? '<div class="status-items">' + mine.slice().sort((a, b) => (a.level === b.level ? 0 : a.level === 'bad' ? -1 : 1)).slice(0, 4).map((x) => '<a class="' + x.level + '" href="' + esc(x.href) + '">' + esc(x.text) + '</a>').join('') +
          (mine.length > 4 ? '<button type="button" class="status-more">+' + (mine.length - 4) + ' more</button>' : '') + '</div>' : '');
      const more = card.querySelector('.status-more');
      if (more) more.addEventListener('click', (ev) => { ev.stopPropagation(); openBell(true); });
    }
  }
  function openBell(open) {
    const p = document.getElementById('bell-panel'), b = document.getElementById('bell');
    if (!p) return;
    p.hidden = !open;
    b.setAttribute('aria-expanded', open);
  }
  if (user && current !== 'login') {
    const bell = document.getElementById('bell');
    if (bell) bell.addEventListener('click', (ev) => { ev.stopPropagation(); openBell(document.getElementById('bell-panel').hidden); });
    document.addEventListener('click', (ev) => { if (!ev.target.closest('.nav-bell')) openBell(false); });
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') openBell(false); });
    // Run after every script on the page has loaded, and again whenever data changes
    let t = null;
    const later = () => { clearTimeout(t); t = setTimeout(renderAlerts, 150); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', renderAlerts); else setTimeout(renderAlerts);
    document.addEventListener('erp:change', later);
    window.addEventListener('hashchange', () => openBell(false));
  }
  window.ERP_REFRESH_ALERTS = renderAlerts;

  const footer = document.getElementById('app-footer');
  if (footer) {
    footer.className = 'app-footer';
    const store = ERP.get('shared.store', {});
    footer.innerHTML =
      '<span><strong>' + ERP.esc(store.name || '') + '</strong> · ' + ERP.esc(store.address || '') + '<br>' +
      'Class prototype. Not affiliated with Philippine Seven Corp. Data is saved only in this browser.</span>' +
      (user ? '<button class="btn btn-ghost btn-sm" id="reset-data">Reset demo data</button>' : '');
    const rd = footer.querySelector('#reset-data');
    if (rd) rd.addEventListener('click', () => {
      if (window.confirm('Delete all data saved in this browser and load the sample data again?')) {
        ERP.reset();
        location.reload();
      }
    });
  }
})();
