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
  const DATA_VERSION = 10;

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

    /**
     * Short-shift check: which shifts have fewer crew than the minimum.
     * d = { schedule, leave, minStaff: { M: 2, ... }, shiftTypes, activeIds (optional) }
     * Only days that already have a roster are checked (a blank future week is not "short").
     * People on approved leave that day do not count, even if still on the roster.
     */
    crewOnShift(d, date, code, skipEmpId) {
      const out = (id) => (d.leave || []).some((r) => r.employeeId === id && r.status === 'Approved' && r.start <= date && r.end >= date);
      return (d.schedule || []).filter((s) => s.date === date && s.shift === code && s.employeeId !== skipEmpId &&
        (!d.activeIds || d.activeIds.indexOf(s.employeeId) >= 0) && !out(s.employeeId)).map((s) => s.employeeId);
    },
    shortShifts(d, from, to) {
      const list = [];
      const days = {};
      (d.schedule || []).forEach((s) => { if (s.date >= from && s.date <= to) days[s.date] = 1; });
      Object.keys(days).sort().forEach((date) => {
        Object.keys(d.minStaff || {}).forEach((code) => {
          const need = Number(d.minStaff[code]) || 0;
          const have = ERP.crewOnShift(d, date, code).length;
          if (have < need) list.push({ date, shift: code, have, need });
        });
      });
      return list.sort((a, b) => (a.date + ERP.shiftOrder(a.shift)).localeCompare(b.date + ERP.shiftOrder(b.shift)));
    },
    /** Shifts that approving this leave request would leave below the minimum. */
    leaveImpact(d, req) {
      const list = [];
      for (let date = req.start; date <= req.end; date = ERP.addDays(date, 1)) {
        const mine = (d.schedule || []).find((s) => s.date === date && s.employeeId === req.employeeId);
        if (!mine) continue;
        const need = Number((d.minStaff || {})[mine.shift]) || 0;
        const have = ERP.crewOnShift(d, date, mine.shift, req.employeeId).length;
        if (have < need) list.push({ date, shift: mine.shift, have, need });
      }
      return list;
    },
    /** "2026-12-05" -> "Dec 5" */
    dayLabel(date) {
      const [y, m, dd] = date.split('-').map(Number);
      return new Date(y, m - 1, dd).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    },
    shiftOrder: (code) => ({ M: 1, A: 2, N: 3 }[code] || 9),

    /* ---------- Shift lengths and part-timers ---------- */
    /** Minutes from shift start to end (night shifts cross midnight). Unknown code -> 8 hours. */
    shiftMinutes(code, shiftTypes) {
      const st = (shiftTypes || []).find((s) => s.code === code);
      if (!st) return 480;
      const m = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
      return ((m(st.end) - m(st.start)) + 1440) % 1440 || 1440;
    },
    /** Clock hours (0-23) a shift covers: "06:00"-"10:00" -> [6, 7, 8, 9]. */
    shiftHourList(code, shiftTypes) {
      const st = (shiftTypes || []).find((s) => s.code === code);
      const start = st ? Number(st.start.slice(0, 2)) : { M: 6, A: 14, N: 22 }[code] || 0;
      return Array.from({ length: Math.round(ERP.shiftMinutes(code, shiftTypes) / 60) }, (_, i) => (start + i) % 24);
    },
    /** Roster entries working at `time` on `date`, any shift (a part-timer's 5-9 PM shift too). */
    onDuty(schedule, shiftTypes, date, time) {
      const m = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
      const now = m(time), yday = ERP.addDays(date, -1);
      return (schedule || []).filter((s) => {
        if (s.date !== date && s.date !== yday) return false;
        const st = (shiftTypes || []).find((x) => x.code === s.shift);
        if (!st) return false;
        const start = m(st.start) - (s.date === yday ? 1440 : 0);
        return now >= start && now < start + ERP.shiftMinutes(s.shift, shiftTypes);
      });
    },
    /** Scheduled hours for one person in the week starting `monday`. */
    weekHours(schedule, shiftTypes, empId, monday) {
      const end = ERP.addDays(monday, 6);
      return (schedule || []).filter((s) => s.employeeId === empId && s.date >= monday && s.date <= end)
        .reduce((t, s) => t + ERP.shiftMinutes(s.shift, shiftTypes), 0) / 60;
    },
    /**
     * Part-timers rostered over their weekly hour limit, in weeks (Monday start) touching [from, to].
     * employees: list with workSchedule 'Part-time' and weeklyHours. -> [{ employeeId, week, hours, limit }]
     */
    overHours(schedule, shiftTypes, employees, from, to) {
      const mon = (iso) => { const [y, m, d] = iso.split('-').map(Number); return ERP.addDays(iso, -((new Date(y, m - 1, d).getDay() + 6) % 7)); };
      const out = [];
      (employees || []).filter((e) => e.workSchedule === 'Part-time' && Number(e.weeklyHours) > 0 && e.status !== 'Inactive').forEach((e) => {
        for (let w = mon(from); w <= to; w = ERP.addDays(w, 7)) {
          const hours = ERP.weekHours(schedule, shiftTypes, e.id, w);
          if (hours > Number(e.weeklyHours)) out.push({ employeeId: e.id, week: w, hours, limit: Number(e.weeklyHours) });
        }
      });
      return out;
    },
    /** "Dec 5, 6:00 AM shift" */
    shiftLabel(date, code, shiftTypes) {
      const st = (shiftTypes || []).find((s) => s.code === code);
      return ERP.dayLabel(date) + ', ' + (st ? ERP.t12(st.start) : code) + ' shift';
    },
    /** "Dec 5, 6:00 AM shift will have only 1 of 2 crew" (future) or "... has only 1 of 2 crew" */
    shortText(x, shiftTypes, future) {
      return ERP.shiftLabel(x.date, x.shift, shiftTypes) + (future ? ' will have only ' : ' has only ') + x.have + ' of ' + x.need + ' crew';
    },
    /** The same inputs, read from saved HR data. */
    staffingData() {
      return {
        schedule: ERP.get('hr.schedule', []),
        leave: ERP.get('hr.leaveRequests', []),
        minStaff: ERP.get('hr.settings', {}).minShiftStaff || {},
        shiftTypes: ERP.get('hr.shiftTypes', []),
        activeIds: ERP.get('hr.employees', []).filter((e) => e.status === 'Active').map((e) => e.id)
      };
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
