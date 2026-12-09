/* Sales module page logic (Malingin Group). Pricing and report math live in pos.js.
 * Writes only keys that start with "sales.". Reads products (shared), staff (HR)
 * and stock (assets/js/inventory.js). */
(function () {
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = ERP.esc, peso = ERP.peso;
  const K = { tx: 'sales.transactions', promos: 'sales.promos', settings: 'sales.settings' };
  const today = ERP.isoDate();
  const products = () => ERP.get('shared.products', []);
  const product = (id) => products().find((p) => p.id === id) || { name: id, price: 0 };
  const settings = () => ERP.get(K.settings, { seniorPwdPct: 20, vatPct: 12, methods: ['Cash', 'GCash', 'Maya', 'Card'] });
  const employees = () => ERP.get('hr.employees', []);
  const empName = (id) => { const e = employees().find((x) => x.id === id); return e ? e.firstName + ' ' + e.lastName : (id || '—'); };
  const SHIFT = { M: 'Morning', A: 'Afternoon', N: 'Night' };
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  /* ---------------- Tabs ---------------- */
  function showTab(name) {
    $$('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
    $$('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === 'tab-' + name));
    try { sessionStorage.setItem('sales.tab', name); } catch (e) { /* ignore */ }
    if (name === 'transactions') renderTransactions();
    if (name === 'report') renderReport();
    if (name === 'products') renderProducts();
  }
  $$('.tabs button').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));

  /* ---------------- Stock (read-only, from inventory.js) ---------------- */
  let stock = {};
  let invData = null;
  function refreshStock() { invData = ERPInventory.load(); stock = ERPInventory.onHand(invData); }
  /** How many of a product can still be sold. Made-to-order items depend on their raw materials. */
  function available(pid) {
    const rec = invData.recipes.find((r) => r.productId === pid);
    if (rec && rec.madeToOrder) return Math.floor(Math.min.apply(null, rec.materials.map((m) => (stock[m.sku] || 0) / m.qty)));
    return stock[pid] || 0;
  }

  /* ---------------- Today strip ---------------- */
  function renderToday() {
    const s = SalesPOS.summarize(ERP.get(K.tx, []).filter((t) => t.date === today));
    $('#sales-today').innerHTML = [['Today\'s net sales', peso(s.net)], ['Transactions', s.count], ['Avg. basket', peso(s.avg)]]
      .map((x) => '<div class="card mini"><div class="muted small">' + x[0] + '</div><div class="stat">' + esc(x[1]) + '</div></div>').join('');
  }

  /* ---------------- POS ---------------- */
  let cart = [];          // [{ productId, qty }]
  let method = 'Cash';
  let category = 'All';
  let lastTxId = null;

  function nowParts() { return { date: ERP.isoDate(), time: ERP.nowTime() }; }
  function priced() {
  const n = nowParts();
  const s = settings();
  return SalesPOS.priceCart(cart, products(), ERP.get(K.promos, []), n.date, n.time, $('#pos-senior').checked, s.seniorPwdPct, s.vatPct);
}

  function renderItems() {
    const cats = ['All'].concat(Array.from(new Set(products().map((p) => p.category))));
    $('#cat-chips').innerHTML = cats.map((c) => '<button class="chip' + (c === category ? ' on' : '') + '" data-cat="' + esc(c) + '">' + esc(c) + '</button>').join('');
    const q = $('#pos-search').value.trim().toLowerCase();
    const n = nowParts();
    const promos = ERP.get(K.promos, []);
    $('#item-grid').innerHTML = products()
      .filter((p) => (category === 'All' || p.category === category) && (!q || p.name.toLowerCase().includes(q)))
      .map((p) => {
        const left = available(p.id) - ((cart.find((c) => c.productId === p.id) || {}).qty || 0);
        const promo = SalesPOS.activePromo(promos, p.id, n.date, n.time);
        return '<button class="item' + (left <= 0 ? ' out' : '') + '" data-add="' + esc(p.id) + '"' + (left <= 0 ? ' disabled' : '') + '>' +
          '<span class="item-cat">' + esc(p.category) + '</span><strong>' + esc(p.name) + '</strong>' +
          '<span class="item-price">' + peso(p.price) + (promo ? ' <span class="badge ok">-' + promo.pct + '%</span>' : '') + '</span>' +
          '<span class="item-stock ' + (left <= 0 ? 'bad' : left <= 5 ? 'warn' : '') + '">' + (left <= 0 ? 'Out of stock' : Math.floor(left) + ' left') + '</span></button>';
      }).join('') || '<p class="muted">No items match.</p>';
  }

  function renderCart() {
    const pc = priced();
    $('#cart-lines').innerHTML = pc.lines.length ? '<table><tbody>' + pc.lines.map((l) =>
      '<tr><td><strong>' + esc(product(l.productId).name) + '</strong><br><span class="small muted">' + peso(l.price) + (l.promo ? ' · ' + esc(l.promo) : '') + '</span></td>' +
      '<td class="qty"><button class="btn btn-ghost btn-sm" data-dec="' + l.productId + '">−</button> ' + l.qty + ' <button class="btn btn-ghost btn-sm" data-inc="' + l.productId + '">+</button></td>' +
      '<td class="num">' + peso(l.qty * l.price - l.discount) + '</td></tr>').join('') + '</tbody></table>'
      : '<p class="muted">Tap an item to add it.</p>';
    const row = (k, v, cls) => '<div class="' + (cls || '') + '"><span>' + k + '</span><span>' + v + '</span></div>';
    $('#cart-totals').innerHTML = row('Subtotal', peso(pc.subtotal)) +
      (pc.promoDiscount ? row('Promo discount', '−' + peso(pc.promoDiscount)) : '') +
      (pc.seniorPwd && pc.vatExemptAmount ? row('VAT-exempt amount', peso(pc.vatExemptAmount)) : '') +
      (pc.seniorDiscount ? row('Senior / PWD discount (20% of VAT-exempt)', '−' + peso(pc.seniorDiscount)) : '') +
      row('TOTAL', peso(pc.total), 'total') +
      (pc.seniorPwd
        ? row('VAT', 'Exempt (Senior/PWD)', 'small muted')
        : row('VAT included (12%)', peso(pc.vat), 'small muted'));
    // Quick cash buttons
    const t = pc.total;
    const quick = Array.from(new Set([t, Math.ceil(t / 50) * 50, Math.ceil(t / 100) * 100, Math.ceil(t / 500) * 500, 1000].filter((x) => x >= t && x > 0))).slice(0, 4);
    $('#quick-cash').innerHTML = quick.map((x) => '<button class="btn btn-ghost btn-sm" data-cash="' + x + '">' + (x === t ? 'Exact' : peso(x).replace('.00', '')) + '</button>').join('');
    updateChange();
    renderItems();
  }

  function updateChange() {
    const ch = SalesPOS.change(priced().total, $('#pos-tendered').value);
    $('#pos-change').textContent = $('#pos-tendered').value === '' ? '—' : ch === null ? 'Not enough cash' : peso(ch);
  }

  function renderMethods() {
    $('#pay-methods').innerHTML = settings().methods.map((m) => '<button class="chip' + (m === method ? ' on' : '') + '" data-method="' + m + '">' + m + '</button>').join('');
    $('#pay-cash').hidden = method !== 'Cash';
    $('#pay-digital').hidden = method === 'Cash';
  }

  function fillCashier() {
    const n = nowParts();
    const sd = ERP.shiftDate(n.date, n.time), sh = ERP.shiftOf(n.time);
    const onDuty = ERP.get('hr.schedule', []).filter((s) => s.date === sd && s.shift === sh).map((s) => s.employeeId);
    const active = employees().filter((e) => e.status === 'Active');
    const sel = $('#pos-cashier');
    const keep = sel.value;
    sel.innerHTML = active.map((e) => '<option value="' + esc(e.id) + '">' + esc(e.firstName + ' ' + e.lastName) + (onDuty.includes(e.id) ? ' (on duty)' : '') + '</option>').join('');
    sel.value = keep || onDuty[0] || (active[0] || {}).id || '';
  }

  function msg(text, bad) { const m = $('#pos-msg'); m.textContent = text; m.style.color = bad ? 'var(--red)' : ''; }

  function saveSale(status, extra) {
    if (!cart.length) { msg('Add at least one item.', true); return null; }
    const pc = priced();
    // Check stock again right before saving
    const short = pc.lines.find((l) => available(l.productId) < l.qty);
    if (short && status === 'Paid') { msg('Not enough stock for ' + product(short.productId).name + '.', true); return null; }
    const n = nowParts();
    const t = {
      id: 'TX-' + n.date.replace(/-/g, '').slice(2) + '-' + Date.now().toString(36).slice(-5).toUpperCase(),
      date: n.date, time: n.time, shift: ERP.shiftOf(n.time), cashierId: $('#pos-cashier').value,
      lines: pc.lines.map((l) => ({ productId: l.productId, qty: l.qty, price: l.price, discount: l.discount })),
      subtotal: pc.subtotal, promoDiscount: pc.promoDiscount, seniorPwd: $('#pos-senior').checked, seniorDiscount: pc.seniorDiscount,
      vatExemptAmount: pc.vatExemptAmount || 0,
      vatAmount: pc.vat,
      total: pc.total, method, status
    };
    Object.assign(t, extra);
    ERP.add(K.tx, t);
    return t;
  }

  function resetSale() {
    cart = []; $('#pos-senior').checked = false; $('#pos-tendered').value = ''; $('#pos-ref').value = '';
    refreshStock(); renderCart(); renderToday();
  }

  $('#item-grid').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-add]'); if (!b) return;
    const c = cart.find((x) => x.productId === b.dataset.add);
    if (c) c.qty++; else cart.push({ productId: b.dataset.add, qty: 1 });
    msg(''); renderCart();
  });
  $('#cat-chips').addEventListener('click', (ev) => { const c = ev.target.dataset.cat; if (c) { category = c; renderItems(); } });
  $('#pos-search').addEventListener('input', renderItems);
  $('#cart-lines').addEventListener('click', (ev) => {
    const inc = ev.target.dataset.inc, dec = ev.target.dataset.dec;
    const c = cart.find((x) => x.productId === (inc || dec)); if (!c) return;
    if (inc) { if (available(c.productId) > c.qty) c.qty++; else msg('No more stock of ' + product(c.productId).name + '.', true); }
    if (dec) { c.qty--; if (!c.qty) cart = cart.filter((x) => x !== c); }
    renderCart();
  });
  $('#pos-senior').addEventListener('change', renderCart);
  $('#pos-tendered').addEventListener('input', updateChange);
  $('#quick-cash').addEventListener('click', (ev) => { const v = ev.target.dataset.cash; if (v) { $('#pos-tendered').value = v; updateChange(); } });
  $('#pay-methods').addEventListener('click', (ev) => { const m = ev.target.dataset.method; if (m) { method = m; renderMethods(); } });
  $('#pos-clear').addEventListener('click', () => { resetSale(); msg(''); });

  $('#pos-pay-cash').addEventListener('click', () => {
    const total = priced().total;
    const ch = SalesPOS.change(total, $('#pos-tendered').value);
    if (!cart.length) { msg('Add at least one item.', true); return; }
    if (ch === null) { msg('Cash received is less than the total.', true); return; }
    const t = saveSale('Paid', { tendered: Number($('#pos-tendered').value), change: ch });
    if (t) { resetSale(); msg('Sale saved: ' + t.id + '. Change ' + peso(ch) + '.'); showReceipt(t.id); }
  });
  $('#pos-pay-ok').addEventListener('click', () => {
    const t = saveSale('Paid', { reference: $('#pos-ref').value.trim() });
    if (t) { resetSale(); method = 'Cash'; renderMethods(); msg('Sale saved: ' + t.id + ' (' + t.method + ').'); showReceipt(t.id); }
  });
  $('#pos-pay-fail').addEventListener('click', () => {
    const t = saveSale('Failed', { reference: $('#pos-ref').value.trim(), failReason: $('#pos-fail-reason').value });
    if (t) { msg(t.method + ' payment failed and was logged. Ask the customer to try again or pay in cash. The items are still in the cart.', true); renderToday(); }
  });

  /* ---------------- Receipt ---------------- */
  function showReceipt(id) {
    const t = ERP.get(K.tx, []).find((x) => x.id === id); if (!t) return;
    lastTxId = id;
    const store = ERP.get('shared.store', {});
    const row = (k, v) => '<tr><td>' + k + '</td><td class="num">' + v + '</td></tr>';
    $('#receipt-body').innerHTML = '<div class="receipt"><h2>' + esc(store.name) + '</h2><p class="small muted">' + esc(store.address) + '<br>' +
      esc(t.id) + ' · ' + esc(t.date) + ' ' + esc(ERP.t12(t.time)) + ' · Cashier: ' + esc(empName(t.cashierId)) + '</p>' +
      (t.status !== 'Paid' ? '<div class="notice">' + esc(t.status.toUpperCase()) + (t.failReason ? ': ' + esc(t.failReason) : '') + (t.voidReason ? ': ' + esc(t.voidReason) : '') + '</div>' : '') +
      '<table>' + t.lines.map((l) => row(l.qty + ' × ' + esc(product(l.productId).name) + (l.discount ? ' <span class="small muted">(−' + peso(l.discount) + ')</span>' : ''), peso(l.qty * l.price - (l.discount || 0)))).join('') + '</table>' +
      '<table>' + row('Subtotal', peso(t.subtotal)) + 
      (t.promoDiscount ? row('Promo', '−' + peso(t.promoDiscount)) : '') +
      (t.seniorPwd ? row('VAT-exempt amount', peso(t.vatExemptAmount || 0)) : '') +
      (t.seniorDiscount ? row('Senior / PWD (20%)', '−' + peso(t.seniorDiscount)) : '') +
      '<tr class="total"><td>TOTAL</td><td class="num">' + peso(t.total) + '</td></tr>' +
      row(esc(t.method) + (t.reference ? ' ref ' + esc(t.reference) : ''), t.tendered !== undefined ? peso(t.tendered) : peso(t.total)) +
      (t.change !== undefined ? row('Change', peso(t.change)) : '') +
      (t.seniorPwd
        ? row('VAT', 'Exempt (Senior/PWD)')
        : row('VAT (12%) included', peso(t.vatAmount != null ? t.vatAmount : t.total * 12 / 112))) + 
      '</table>' +
      '<p class="small muted">Thank you! Class prototype receipt, not an official receipt.</p></div>';
    $('#receipt-void').hidden = t.status !== 'Paid';
    $('#receipt').showModal();
  }
  $('#receipt-close').addEventListener('click', () => $('#receipt').close());
  $('#receipt-print').addEventListener('click', () => window.print());
  $('#receipt-void').addEventListener('click', () => {
    const reason = window.prompt('Reason for voiding this sale (needs supervisor approval):');
    if (!reason) return;
    ERP.update(K.tx, lastTxId, { status: 'Voided', voidReason: reason, voidedAt: new Date().toISOString() });
    $('#receipt').close();
    refreshStock(); renderToday(); renderTransactions(); renderItems();
  });

  /* ---------------- Transactions ---------------- */
  function renderTransactions() {
    const date = $('#tx-date').value, m = $('#tx-method').value, st = $('#tx-status').value;
    const all = ERP.get(K.tx, []).filter((t) => t.date === date);
    const list = all.filter((t) => (!m || t.method === m) && (!st || t.status === st)).sort((a, b) => b.time.localeCompare(a.time));
    const s = SalesPOS.summarize(all);
    $('#tx-summary').innerHTML = '<span class="badge ok">' + s.count + ' paid · ' + peso(s.net) + '</span><span class="badge bad">' + s.failed + ' failed</span><span class="badge">' + s.voided + ' voided</span>';
    const shown = list.slice(0, 200);
    $('#tx-table').innerHTML = '<thead><tr><th>Time</th><th>No.</th><th>Items</th><th>Cashier</th><th>Payment</th><th>Status</th><th class="num">Total</th><th></th></tr></thead><tbody>' +
      (shown.map((t) => '<tr><td>' + esc(ERP.t12(t.time)) + '</td><td>' + esc(t.id) + '</td><td>' + esc(t.lines.map((l) => l.qty + '× ' + product(l.productId).name).join(', ')) + '</td><td>' + esc(empName(t.cashierId)) +
        '</td><td>' + esc(t.method) + '</td><td><span class="badge ' + (t.status === 'Paid' ? 'ok' : t.status === 'Failed' ? 'bad' : 'warn') + '">' + esc(t.status) + '</span></td><td class="num">' + peso(t.total) +
        '</td><td><button class="btn btn-ghost btn-sm" data-receipt="' + esc(t.id) + '">View</button></td></tr>').join('') ||
        '<tr><td colspan="8" class="muted">No transactions.</td></tr>') + '</tbody>';
    $('#tx-more').textContent = list.length > shown.length ? 'Showing the latest ' + shown.length + ' of ' + list.length + '. Use the filters to narrow down.' : '';
  }
  ['#tx-date', '#tx-method', '#tx-status'].forEach((s) => $(s).addEventListener('change', renderTransactions));
  $('#tx-table').addEventListener('click', (ev) => { const id = ev.target.dataset.receipt; if (id) showReceipt(id); });

  /* ---------------- Daily report ---------------- */
  function renderReport() {
    const date = $('#rep-date').value;
    const list = ERP.get(K.tx, []).filter((t) => t.date === date);
    const s = SalesPOS.summarize(list);
    const digital = Object.keys(s.byMethod).filter((k) => k !== 'Cash');
    const att = digital.reduce((t, k) => t + s.byMethod[k].attempts, 0), fail = digital.reduce((t, k) => t + s.byMethod[k].failed, 0);
    $('#rep-kpis').innerHTML = [
      ['Net sales', peso(s.net)], ['Gross sales', peso(s.gross)], ['Discounts', peso(s.discounts)], ['Transactions', s.count],
      ['Average basket', peso(s.avg)], ['VAT included', peso(s.vat)], ['E-wallet / card failures', fail + ' of ' + att + (att ? ' (' + Math.round(fail / att * 1000) / 10 + '%)' : '')]
    ].map((k) => '<div class="kpi"><div class="muted small">' + k[0] + '</div><div class="stat">' + esc(k[1]) + '</div></div>').join('');

    const max = Math.max.apply(null, s.byHour.concat([1]));
    $('#rep-hours').innerHTML = s.byHour.map((v, h) => '<div class="hbar"><span class="lbl">' + ERP.t12(h) + '</span><span class="bar"><i style="width:' + (v / max * 100) + '%"></i></span><span class="val">' + peso(v).replace(/\.\d\d$/, '') + '</span></div>').join('');

    $('#rep-methods').innerHTML = '<thead><tr><th>Method</th><th class="num">Attempts</th><th class="num">Failed</th><th class="num">Fail %</th><th class="num">Amount</th></tr></thead><tbody>' +
      Object.keys(s.byMethod).map((k) => { const x = s.byMethod[k]; return '<tr><td>' + esc(k) + '</td><td class="num">' + x.attempts + '</td><td class="num">' + x.failed + '</td><td class="num">' + (x.attempts ? Math.round(x.failed / x.attempts * 1000) / 10 : 0) + '%</td><td class="num">' + peso(x.amount) + '</td></tr>'; }).join('') + '</tbody>';
    $('#rep-shifts').innerHTML = '<thead><tr><th>Shift</th><th class="num">Net sales</th></tr></thead><tbody>' +
      ['M', 'A', 'N'].map((k) => '<tr><td>' + SHIFT[k] + '</td><td class="num">' + peso(s.byShift[k]) + '</td></tr>').join('') + '</tbody>';

    const prods = Object.keys(s.byProduct).map((id) => Object.assign({ id }, s.byProduct[id])).sort((a, b) => b.amount - a.amount);
    $('#rep-products').innerHTML = '<thead><tr><th>#</th><th>Product</th><th>Category</th><th class="num">Qty</th><th class="num">Net sales</th><th class="num">Share</th></tr></thead><tbody>' +
      (prods.map((p, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(product(p.id).name) + '</td><td>' + esc(product(p.id).category) + '</td><td class="num">' + p.qty + '</td><td class="num">' + peso(p.amount) + '</td><td class="num">' + (s.net ? Math.round(p.amount / s.net * 1000) / 10 : 0) + '%</td></tr>').join('') ||
        '<tr><td colspan="6" class="muted">No sales on this date.</td></tr>') + '</tbody>';

    const failed = list.filter((t) => t.status === 'Failed');
    $('#rep-failed').innerHTML = '<thead><tr><th>Time</th><th>No.</th><th>Method</th><th>Reason</th><th class="num">Amount</th></tr></thead><tbody>' +
      (failed.map((t) => '<tr><td>' + esc(ERP.t12(t.time)) + '</td><td>' + esc(t.id) + '</td><td>' + esc(t.method) + '</td><td>' + esc(t.failReason || '') + '</td><td class="num">' + peso(t.total) + '</td></tr>').join('') ||
        '<tr><td colspan="5" class="muted">No failed payments.</td></tr>') + '</tbody>';
  }
  $('#rep-date').addEventListener('change', renderReport);
  $('#rep-print').addEventListener('click', () => window.print());

  /* ---------------- Promos ---------------- */
  const promoForm = $('#promo-form');
  function fillPromoForm(p) {
    promoForm.reset();
    promoForm.id.value = p ? p.id : '';
    $('#promo-form-title').textContent = p ? 'Edit promo' : 'Add promo';
    $('#promo-products').innerHTML = products().map((x) => '<label class="check"><input type="checkbox" name="pid" value="' + esc(x.id) + '"' + (p && p.productIds.includes(x.id) ? ' checked' : '') + '> ' + esc(x.name) + '</label>').join('');
    $('#promo-days').innerHTML = DAYS.map((d, i) => '<label class="check"><input type="checkbox" name="day" value="' + i + '"' + (p && p.days.includes(i) ? ' checked' : '') + '> ' + d + '</label>').join('');
    if (p) { ['name', 'pct', 'from', 'to'].forEach((k) => { promoForm[k].value = p[k]; }); promoForm.active.value = String(p.active); }
  }
  promoForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const f = new FormData(promoForm);
    const p = {
      name: f.get('name').trim(), pct: Number(f.get('pct')), from: f.get('from'), to: f.get('to'), active: f.get('active') === 'true',
      productIds: f.getAll('pid'), days: f.getAll('day').map(Number)
    };
    if (!p.productIds.length) { window.alert('Choose at least one product.'); return; }
    if (f.get('id')) ERP.update(K.promos, f.get('id'), p); else ERP.add(K.promos, p, 'PR');
    fillPromoForm(null); renderPromos(); renderCart();
  });
  $('#promo-cancel').addEventListener('click', () => fillPromoForm(null));

  function renderPromos() {
    const n = nowParts();
    $('#promo-table').innerHTML = '<thead><tr><th>Promo</th><th>Products</th><th class="num">% off</th><th>Days</th><th>Time</th><th>Status</th><th></th></tr></thead><tbody>' +
      (ERP.get(K.promos, []).map((p) => {
        const live = p.productIds.some((pid) => (SalesPOS.activePromo([p], pid, n.date, n.time) || {}).id === p.id);
        return '<tr><td>' + esc(p.name) + '</td><td>' + esc(p.productIds.map((id) => product(id).name).join(', ')) + '</td><td class="num">' + p.pct + '%</td><td>' +
          (p.days.length ? p.days.map((d) => DAYS[d]).join(', ') : 'Every day') + '</td><td>' + esc(ERP.t12(p.from)) + '–' + esc(ERP.t12(p.to)) + '</td><td>' +
          (!p.active ? '<span class="badge">Paused</span>' : live ? '<span class="badge ok">Running now</span>' : '<span class="badge warn">Scheduled</span>') +
          '</td><td><button class="btn btn-ghost btn-sm" data-promo-edit="' + esc(p.id) + '">Edit</button> <button class="btn btn-ghost btn-sm" data-promo-del="' + esc(p.id) + '">Delete</button></td></tr>';
      }).join('') || '<tr><td colspan="7" class="muted">No promos.</td></tr>') + '</tbody>';
  }
  $('#promo-table').addEventListener('click', (ev) => {
    const e = ev.target.dataset.promoEdit, d = ev.target.dataset.promoDel;
    if (e) { fillPromoForm(ERP.get(K.promos, []).find((p) => p.id === e)); promoForm.scrollIntoView({ behavior: 'smooth' }); }
    if (d && window.confirm('Delete this promo?')) { ERP.remove(K.promos, d); renderPromos(); renderCart(); }
  });

  /* ---------------- Products ---------------- */
  function renderProducts() {
    refreshStock();
    const rules = ERP.get('procurement.stockRules', {});
    const sold7 = SalesPOS.summarize(ERP.get(K.tx, []).filter((t) => t.date > ERP.addDays(today, -7))).byProduct;
    $('#prod-table').innerHTML = '<thead><tr><th>Code</th><th>Product</th><th>Category</th><th>Source</th><th class="num">Price</th><th class="num">Sold (7 days)</th><th class="num">Can sell now</th><th>Status</th></tr></thead><tbody>' +
      products().map((p) => {
        const a = Math.floor(available(p.id));
        const rp = (rules[p.id] || {}).reorderPoint;
        const status = a <= 0 ? '<span class="badge bad">Out</span>' : rp && a <= rp ? '<span class="badge warn">Low</span>' : '<span class="badge ok">OK</span>';
        return '<tr><td>' + esc(p.id) + '</td><td>' + esc(p.name) + '</td><td>' + esc(p.category) + '</td><td>' + (p.source === 'made' ? 'Made in store' : 'Bought') + '</td><td class="num">' + peso(p.price) +
          '</td><td class="num">' + ((sold7[p.id] || {}).qty || 0) + '</td><td class="num">' + a + '</td><td>' + status + '</td></tr>';
      }).join('') + '</tbody>';
  }

  /* ---------------- Start ---------------- */
  $('#tx-date').value = today;
  $('#rep-date').value = today;
  refreshStock();
  fillCashier();
  renderMethods();
  renderCart();
  renderToday();
  renderPromos();
  fillPromoForm(null);
  let saved = null;
  try { saved = sessionStorage.getItem('sales.tab'); } catch (e) { /* ignore */ }
  if (saved && $('#tab-' + saved)) showTab(saved);
})();
