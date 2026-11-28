/*
 * Shared data layer for every module.
 *
 * All data lives in the browser's localStorage under keys like "erp:hr.employees".
 * Each module registers its starting (seed) data in /data/<module>.seed.js.
 * The first time a page loads, any missing key is filled from the seed.
 *
 * Reading another module's data:  ERP.get('hr.employees')
 * Writing your own module's data: ERP.set('sales.transactions', list)
 *
 * Rule for groups: only WRITE keys that start with your own module name.
 * Read anything you need from other modules.
 */
(function () {
  const PREFIX = 'erp:';
  const seeds = {};

  function read(key) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw === null ? undefined : JSON.parse(raw);
    } catch (e) {
      console.warn('ERP: could not read', key, e);
      return undefined;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch (e) {
      console.warn('ERP: could not save', key, e);
    }
  }

  const ERP = {
    /** Called by data/<module>.seed.js. `data` is { key: value } or a function returning it. */
    registerSeed(module, data) {
      seeds[module] = data;
    },

    /** Fill in any missing keys from the seeds. Safe to call many times. */
    init() {
      Object.keys(seeds).forEach((module) => {
        const data = typeof seeds[module] === 'function' ? seeds[module]() : seeds[module];
        Object.keys(data).forEach((k) => {
          const key = module + '.' + k;
          if (read(key) === undefined) write(key, data[k]);
        });
      });
    },

    get(key, fallback) {
      const v = read(key);
      return v === undefined ? fallback : v;
    },

    set(key, value) {
      write(key, value);
      document.dispatchEvent(new CustomEvent('erp:change', { detail: { key } }));
    },

    /** Add an item (gets an id if it has none) to a list. Returns the item. */
    add(key, item, idPrefix) {
      const list = ERP.get(key, []);
      if (!item.id) item.id = ERP.uid(idPrefix || 'ID');
      list.push(item);
      ERP.set(key, list);
      return item;
    },

    update(key, id, patch) {
      const list = ERP.get(key, []).map((x) => (x.id === id ? Object.assign({}, x, patch) : x));
      ERP.set(key, list);
    },

    remove(key, id) {
      ERP.set(key, ERP.get(key, []).filter((x) => x.id !== id));
    },

    uid(prefix) {
      return prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    },

    /** Delete all ERP data in this browser and reload the seeds. */
    reset() {
      Object.keys(localStorage)
        .filter((k) => k.startsWith(PREFIX))
        .forEach((k) => localStorage.removeItem(k));
      ERP.init();
    },

    /* ---------- small helpers every module can use ---------- */

    peso(n) {
      return '₱' + Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },

    /** Escape text before putting it in innerHTML. */
    esc(s) {
      return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      }[c]));
    },

    /** Local date as YYYY-MM-DD. */
    isoDate(d) {
      d = d || new Date();
      const p = (n) => String(n).padStart(2, '0');
      return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
    },

    addDays(iso, n) {
      const [y, m, d] = iso.split('-').map(Number);
      return ERP.isoDate(new Date(y, m - 1, d + n));
    }
  };

  window.ERP = ERP;
})();
