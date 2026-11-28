/*
 * Shared header, footer and login check. Every page includes:
 *   <header id="app-nav"></header> ... <footer id="app-footer"></footer>
 * and loads this script AFTER store.js, the seed files and data/accounts.js.
 *
 * Pages set <body data-module="hr"> (or "home", "login", "denied").
 * - Not logged in      -> sent to login.html
 * - Wrong module role  -> sent to denied.html
 * - admin              -> can open everything
 */
(function () {
  // Works from any folder depth, on Live Server, GitHub Pages, or file://
  const ROOT = new URL('../../', document.currentScript.src).href;
  const SESSION_KEY = 'erp-session'; // not "erp:" so "Reset demo data" keeps you logged in

  const MODULES = [
    { id: 'hr', name: 'HR', group: 'Samson Group' },
    { id: 'manufacturing', name: 'Manufacturing', group: 'Pialan Group' },
    { id: 'sales', name: 'Sales', group: 'Malingin Group' },
    { id: 'finance', name: 'Finance', group: 'Montebon Group' },
    { id: 'procurement', name: 'Procurement', group: 'Capuras Group' },
    { id: 'bi', name: 'BI', group: 'Galing-galing Group' }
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
  const Auth = {
    user() {
      try { return JSON.parse(localStorage.getItem(SESSION_KEY)) || null; } catch (e) { return null; }
    },
    login(username, password) {
      const acc = (window.ERP_ACCOUNTS || []).find((a) => a.username === String(username).trim().toLowerCase() && a.password === password);
      if (!acc) return null;
      const u = { username: acc.username, role: acc.role, name: acc.name, at: new Date().toISOString() };
      try { localStorage.setItem(SESSION_KEY, JSON.stringify(u)); } catch (e) { /* ignore */ }
      return u;
    },
    logout() {
      try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ }
      location.href = ROOT + 'login.html';
    },
    canOpen(moduleId, u) {
      u = u || Auth.user();
      return !!u && (u.role === 'admin' || u.role === moduleId);
    },
    /** Where a user lands after login. */
    homeFor(u) {
      return u.role === 'admin' ? ROOT + 'index.html' : ROOT + 'modules/' + u.role + '/index.html';
    }
  };
  window.ERP_AUTH = Auth;

  ERP.init();

  const current = document.body.dataset.module || 'home';
  const user = Auth.user();
  const isModule = MODULES.some((m) => m.id === current);

  if (current !== 'login') {
    if (!user) { document.documentElement.style.visibility = 'hidden'; location.replace(ROOT + 'login.html?next=' + encodeURIComponent(location.pathname)); return; }
    if (isModule && !Auth.canOpen(current, user)) { document.documentElement.style.visibility = 'hidden'; location.replace(ROOT + 'denied.html?m=' + current); return; }
  }

  const nav = document.getElementById('app-nav');
  if (nav) {
    nav.className = 'app-nav';
    const visible = MODULES.filter((m) => Auth.canOpen(m.id, user));
    nav.innerHTML =
      '<a class="brand" href="' + ROOT + 'index.html">' +
      '<span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>' +
      '<span><strong>West Jones ERP</strong><small>7-Eleven West Jones Residences</small></span></a>' +
      (user ? '<button class="nav-toggle" aria-label="Menu" aria-expanded="false">☰</button>' +
        '<nav><a href="' + ROOT + 'index.html"' + (current === 'home' ? ' class="active"' : '') + '>Home</a>' +
        visible.map((m) =>
          '<a href="' + ROOT + 'modules/' + m.id + '/index.html"' + (current === m.id ? ' class="active"' : '') + '>' + m.name + '</a>'
        ).join('') +
        '<span class="nav-user"><span>' + ERP.esc(user.name) + '<small>' + (user.role === 'admin' ? 'Admin · all modules' : ERP.esc(user.role.toUpperCase()) + ' module') + '</small></span>' +
        '<button class="btn btn-sm btn-logout" id="logout">Log out</button></span></nav>' : '');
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
