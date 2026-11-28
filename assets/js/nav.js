/*
 * Shared header and footer. Every page includes:
 *   <header id="app-nav"></header> ... <footer id="app-footer"></footer>
 * and loads this script AFTER store.js and the seed files.
 */
(function () {
  // Works from any folder depth, on Live Server, GitHub Pages, or file://
  const ROOT = new URL('../../', document.currentScript.src).href;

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

  ERP.init();

  const current = document.body.dataset.module || 'home';
  const nav = document.getElementById('app-nav');
  if (nav) {
    nav.className = 'app-nav';
    nav.innerHTML =
      '<a class="brand" href="' + ROOT + 'index.html">' +
      '<span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>' +
      '<span><strong>West Jones ERP</strong><small>7-Eleven West Jones Residences</small></span></a>' +
      '<button class="nav-toggle" aria-label="Menu" aria-expanded="false">☰</button>' +
      '<nav><a href="' + ROOT + 'index.html"' + (current === 'home' ? ' class="active"' : '') + '>Home</a>' +
      MODULES.map((m) =>
        '<a href="' + ROOT + 'modules/' + m.id + '/index.html"' + (current === m.id ? ' class="active"' : '') + '>' + m.name + '</a>'
      ).join('') + '</nav>';
    const btn = nav.querySelector('.nav-toggle');
    btn.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', open);
    });
  }

  const footer = document.getElementById('app-footer');
  if (footer) {
    footer.className = 'app-footer';
    const store = ERP.get('shared.store', {});
    footer.innerHTML =
      '<span><strong>' + ERP.esc(store.name || '') + '</strong> · ' + ERP.esc(store.address || '') + '<br>' +
      'Class prototype. Not affiliated with Philippine Seven Corp. Data is saved only in this browser.</span>' +
      '<button class="btn btn-ghost btn-sm" id="reset-data">Reset demo data</button>';
    footer.querySelector('#reset-data').addEventListener('click', () => {
      if (window.confirm('Delete all data saved in this browser and load the sample data again?')) {
        ERP.reset();
        location.reload();
      }
    });
  }
})();
