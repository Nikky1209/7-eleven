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
