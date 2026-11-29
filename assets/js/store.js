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
  // Bump this when the seed data changes shape. Browsers with older demo data
  // are reset once so every module gets the new sample data.
  const DATA_VERSION = 6;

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
      if (read('_version') !== DATA_VERSION) {
        Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k));
        write('_version', DATA_VERSION);
      }
      // Seeds run in the order their files are loaded, so a later seed
      // (e.g. manufacturing) can read data an earlier one (sales) just wrote.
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

    /** Shift code for a time "HH:MM": M 6 AM-2 PM, A 2-10 PM, N 10 PM-6 AM. */
    shiftOf(time) {
      const h = Number(String(time).split(':')[0]);
      return h >= 6 && h < 14 ? 'M' : h >= 14 && h < 22 ? 'A' : 'N';
    },

    /** The date a shift "belongs" to: 1 AM on the 5th is still the night shift of the 4th. */
    shiftDate(date, time) {
      return Number(String(time).split(':')[0]) < 6 ? ERP.addDays(date, -1) : date;
    },

    /** Current time as "HH:MM". */
    nowTime(d) {
      d = d || new Date();
      return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    },

    /**
     * Show a time the Philippine way, 12-hour with AM/PM: "14:05" -> "2:05 PM".
     * Accepts "HH:MM", "YYYY-MM-DDTHH:MM", a Date, or an hour number (0-23 -> "2 PM").
     * Data is still saved as "HH:MM"; use this only for what people read.
     */
    t12(v) {
      if (v === undefined || v === null || v === '') return '';
      let h, m;
      if (typeof v === 'number') { h = v; m = null; }
      else if (v instanceof Date) { h = v.getHours(); m = v.getMinutes(); }
      else {
        const x = String(v).match(/(\d{1,2}):(\d{2})/);
        if (!x) return String(v);
        h = Number(x[1]); m = Number(x[2]);
      }
      h = ((h % 24) + 24) % 24;
      const ap = h < 12 ? 'AM' : 'PM', hh = h % 12 || 12;
      return hh + (m === null ? '' : ':' + String(m).padStart(2, '0')) + ' ' + ap;
    },

    /** "2026-11-29" + "14:05" (or "2026-11-29T14:05") -> "2026-11-29 2:05 PM" */
    dt12(date, time) {
      if (time === undefined) { const s = String(date || ''); return s.slice(0, 10) + (s.length > 10 ? ' ' + ERP.t12(s.slice(11, 16)) : ''); }
      return date + (time ? ' ' + ERP.t12(time) : '');
    },

    /** Add up a list. ERP.sum(list, x => x.total) */
    sum(list, fn) {
      return Math.round((list || []).reduce((t, x) => t + (fn ? fn(x) : x), 0) * 100) / 100;
    },

    /** Small repeatable random numbers for seed files (same seed = same data). */
    rng(seedText) {
      let h = 1779033703;
      for (let i = 0; i < seedText.length; i++) { h = Math.imul(h ^ seedText.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
      let a = h >>> 0;
      return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    },

    /* ---------- small helpers every module can use ---------- */

    peso(n) {
      n = Number(n || 0);
      return (n < -0.004 ? '−₱' : '₱') + Math.abs(n).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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
