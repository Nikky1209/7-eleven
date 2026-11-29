/* Store time clock (kiosk.html): tap your name, enter your PIN, done. */
(function () {
  const esc = ERP.esc;
  const $ = (s) => document.querySelector(s);
  const pad = $('#k-pad'), body = $('#k-pad-body');
  const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';
  const X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>';
  let who = null, pin = '', tries = 0, closeT = null;
  const locked = {}; // employeeId -> time the lock ends

  function tick() {
    const now = new Date();
    $('#k-time').textContent = HRClock.clockTime(now);
    $('#k-date').textContent = now.toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric' });
  }

  function grid() {
    const now = new Date();
    const shifts = ERP.get('hr.shiftTypes', []);
    const people = ERP.get('hr.employees', []).filter((e) => e.status === 'Active').map((e) => {
      const d = HRClock.preview(e.id, now);
      return { e, d, rank: d.action === 'out' ? 0 : d.action === 'in' && d.scheduled ? 1 : d.action === 'in' ? 2 : 3 };
    }).sort((a, b) => a.rank - b.rank || a.e.firstName.localeCompare(b.e.firstName));
    const due = people.filter((p) => p.rank === 1).length, on = people.filter((p) => p.rank === 0).length;
    $('#k-hint').textContent = on + ' on shift now' + (due ? ' · ' + due + ' due to clock in' : '');
    $('#k-grid').innerHTML = people.map(({ e, d, rank }) => {
      const st = d.shift && shifts.find((s) => s.code === d.shift);
      const tag = rank === 0 ? '<span class="badge ok">In since ' + esc(ERP.t12(d.record.timeIn)) + '</span>'
        : rank === 1 ? '<span class="badge warn">' + esc(st ? st.name + ' ' + ERP.t12(st.start) : 'Shift now') + '</span>'
          : rank === 3 ? '<span class="badge">Done today</span>' : '<small>Not scheduled now</small>';
      return '<button type="button" class="kiosk-person' + (rank === 0 ? ' on' : rank === 1 ? ' now' : '') + '" data-id="' + esc(e.id) + '">' +
        '<span class="crew-av" aria-hidden="true">' + esc(e.firstName[0] + e.lastName[0]) + '</span><strong>' + esc(e.firstName + ' ' + e.lastName[0] + '.') + '</strong>' +
        '<small>' + esc(e.position) + '</small>' + tag + '</button>';
    }).join('');
  }

  function padView(msg) {
    const e = HRClock.employee(who);
    const d = HRClock.preview(who);
    body.innerHTML = '<span class="crew-av" style="margin:0 auto" aria-hidden="true">' + esc(e.firstName[0] + e.lastName[0]) + '</span>' +
      '<h2>' + esc(e.firstName + ' ' + e.lastName) + '</h2><p class="muted small">' + (d.action === 'out' ? 'Enter your PIN to clock out' : d.action === 'done' ? 'Already clocked out today' : 'Enter your PIN to clock in') + '</p>' +
      '<div class="kiosk-dots" id="k-dots">' + [0, 1, 2, 3].map((i) => '<i class="' + (i < pin.length ? 'on' : '') + '"></i>').join('') + '</div>' +
      '<p class="kiosk-err" role="alert">' + esc(msg || '') + '</p>' +
      '<div class="kiosk-keys">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => '<button type="button" data-k="' + n + '">' + n + '</button>').join('') +
      '<button type="button" class="k-alt" data-k="cancel">Cancel</button><button type="button" data-k="0">0</button><button type="button" class="k-alt" data-k="back" aria-label="Delete">⌫</button></div>';
  }

  function result(r) {
    const cls = !r.ok ? 'bad' : r.late || (r.action === 'in' && !r.scheduled) ? 'warn' : '';
    body.innerHTML = '<div class="kiosk-result ' + cls + '"><span class="kiosk-big">' + (r.ok ? CHECK : X) + '</span><h2>' + (r.ok ? (r.action === 'in' ? 'Clocked in' : 'Clocked out') : 'Not saved') + '</h2><p>' + esc(r.text) + '</p>' +
      '<button type="button" class="btn" data-k="cancel">Done</button></div>';
    clearTimeout(closeT);
    closeT = setTimeout(close, 4000);
  }

  function open(id) {
    who = id; pin = ''; tries = 0;
    if (locked[id] && locked[id] > Date.now()) { padView(); result({ ok: false, text: 'Too many wrong PINs. Try again in a minute or ask HR.' }); pad.showModal(); return; }
    padView();
    pad.showModal();
  }
  function close() { clearTimeout(closeT); if (pad.open) pad.close(); who = null; pin = ''; grid(); }

  function press(k) {
    if (!who) return;
    if (k === 'cancel') return close();
    if (body.querySelector('.kiosk-result')) return;
    if (k === 'back') { pin = pin.slice(0, -1); return padView(); }
    if (!/^\d$/.test(k) || pin.length >= 4) return;
    pin += k;
    padView();
    if (pin.length < 4) return;
    if (!HRClock.checkPin(who, pin)) {
      tries++;
      pin = '';
      if (tries >= 3) { locked[who] = Date.now() + 60000; return result({ ok: false, text: 'Too many wrong PINs. Try again in a minute or ask HR.' }); }
      padView('Wrong PIN. ' + (3 - tries) + ' tr' + (3 - tries === 1 ? 'y' : 'ies') + ' left.');
      const dots = $('#k-dots'); dots.classList.add('shake');
      return;
    }
    result(HRClock.punch(who, 'kiosk'));
  }

  $('#k-grid').addEventListener('click', (ev) => { const b = ev.target.closest('[data-id]'); if (b) open(b.dataset.id); });
  body.addEventListener('click', (ev) => { const b = ev.target.closest('[data-k]'); if (b) press(b.dataset.k); });
  pad.addEventListener('cancel', (ev) => { ev.preventDefault(); close(); });
  document.addEventListener('keydown', (ev) => {
    if (!pad.open) return;
    if (/^\d$/.test(ev.key)) press(ev.key);
    else if (ev.key === 'Backspace') press('back');
  });
  window.addEventListener('storage', (ev) => { if (ev.key && ev.key.startsWith('erp:hr.') && !pad.open) grid(); });

  tick(); grid();
  setInterval(tick, 5000);
  setInterval(() => { if (!pad.open) grid(); }, 60000);
})();
