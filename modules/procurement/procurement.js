/* Procurement module page logic (Capuras Group).
 * Writes only keys that start with "procurement.". Stock is calculated by
 * assets/js/inventory.js from everyone's records. */
(function () {
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = ERP.esc, peso = ERP.peso;
  const K = {
    mat: 'procurement.materials', sup: 'procurement.suppliers', rules: 'procurement.stockRules', po: 'procurement.purchaseOrders',
    rc: 'procurement.receipts', adj: 'procurement.adjustments', dis: 'procurement.disasterList'
  };
  const today = ERP.isoDate();
  const r2 = (n) => Math.round(n * 100) / 100;
  const suppliers = () => ERP.get(K.sup, []);
  const supName = (id) => (suppliers().find((s) => s.id === id) || {}).name || id || '—';
  const rules = () => ERP.get(K.rules, {});
  const empName = (id) => { const e = ERP.get('hr.employees', []).find((x) => x.id === id); return e ? e.firstName + ' ' + e.lastName : (id || '—'); };
  const fmtQty = (n) => (Math.round(n * 100) / 100).toLocaleString('en-PH');

  const pageSize = 10;
  const pagination = new Map();

  function pageRows(tableId, label, rows, render, canChangePage = () => true) {
    let state = pagination.get(tableId);
    if (!state) {
      const controls = document.createElement('nav');
      controls.className = 'row procurement-pagination';
      controls.setAttribute('aria-label', label + ' pagination');
      controls.innerHTML = '<span class="small muted" aria-live="polite"></span>' +
        '<div class="row"><button type="button" class="btn btn-ghost btn-sm">Previous</button>' +
        '<span class="small"></span><button type="button" class="btn btn-ghost btn-sm">Next</button></div>';
      $('#' + tableId).closest('.table-wrap').after(controls);
      const [previous, next] = $$('button', controls);
      state = { controls, previous, next, page: 1 };
      pagination.set(tableId, state);
      const move = (offset, button, otherButton) => {
        if (!canChangePage()) return;
        state.page += offset;
        render();
        if (button.disabled && !otherButton.disabled) otherButton.focus();
      };
      previous.addEventListener('click', () => move(-1, previous, next));
      next.addEventListener('click', () => move(1, next, previous));
    }
    const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
    state.page = Math.min(state.page, pageCount);
    const first = (state.page - 1) * pageSize;
    const end = Math.min(first + pageSize, rows.length);
    state.controls.hidden = pageCount === 1;
    const [range, currentPage] = $$('span', state.controls);
    range.textContent = 'Showing ' + (first + 1) + '–' + end + ' of ' + rows.length;
    currentPage.textContent = 'Page ' + state.page + ' of ' + pageCount;
    state.previous.disabled = state.page === 1;
    state.next.disabled = state.page === pageCount;
    return rows.slice(first, end);
  }

  function resetPage(tableId) {
    const state = pagination.get(tableId);
    if (state) state.page = 1;
  }

  /* ---------------- Tabs ---------------- */
  $$('.tabs button').forEach((b) => {
    b.id = 'nav-' + b.dataset.tab; b.setAttribute('role', 'tab');
    b.setAttribute('aria-controls', 'tab-' + b.dataset.tab);
    const panel = $('#tab-' + b.dataset.tab);
    panel.setAttribute('role', 'tabpanel'); panel.setAttribute('aria-labelledby', b.id);
  });
  function showTab(name) {
    if (!$('#tab-' + name)) name = 'stock';
    $$('.tabs button').forEach((b) => { b.setAttribute('aria-selected', String(b.dataset.tab === name)); b.tabIndex = b.dataset.tab === name ? 0 : -1; });
    $$('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
    $$('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === 'tab-' + name));
    try { sessionStorage.setItem('procurement.tab', name); } catch (e) { /* ignore */ }
    refreshAll();
  }
  $$('.tabs button').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));

  $('.tabs').addEventListener('keydown', (ev) => {
    const buttons = $$('.tabs button'), i = buttons.indexOf(document.activeElement);
    if (i < 0 || !['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(ev.key)) return;
    ev.preventDefault();
    const next = ev.key === 'Home' ? 0 : ev.key === 'End' ? buttons.length - 1 : (i + (ev.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
    buttons[next].click(); buttons[next].focus();
  });
  /* ---------------- Stock ---------------- */
  let inv, onHand, items, avgUse;
  function loadStock() {
    inv = ERPInventory.load();
    onHand = ERPInventory.onHand(inv);
    // Only bought products and raw materials are ordered. Food made in store is Manufacturing's job.
    items = ERPInventory.items(inv).filter((i) => i.kind !== 'Made in store');
    avgUse = {};
    const from = ERP.addDays(today, -7);
    ERPInventory.movements(inv).forEach((m) => {
      if (m.qty < 0 && m.date >= from && m.date < today) avgUse[m.sku] = (avgUse[m.sku] || 0) - m.qty / 7;
    });
  }
  const itemName = (sku) => (items.find((i) => i.sku === sku) || ERPInventory.items(inv).find((i) => i.sku === sku) || { name: sku }).name;
  const itemUnit = (sku) => (items.find((i) => i.sku === sku) || {}).unit || '';
  function statusOf(sku) {
    const q = onHand[sku] || 0, rp = (rules()[sku] || {}).reorderPoint || 0;
    return q <= 0 ? 'out' : q <= rp ? 'low' : 'ok';
  }
  /** Qty already ordered but not yet received. */
  function onOrder(sku) {
    return ERP.get(K.po, []).filter((p) => p.status === 'Sent' || p.status === 'Partially received').reduce((t, p) => {
      const l = p.lines.find((x) => x.sku === sku); if (!l) return t;
      return t + Math.max(0, l.qty - receivedFor(p.id, sku));
    }, 0);
  }
  function receivedFor(poId, sku) {
    return ERP.get(K.rc, []).filter((r) => r.poId === poId).reduce((t, r) => t + r.lines.filter((l) => l.sku === sku).reduce((a, l) => a + Number(l.qtyReceived), 0), 0);
  }

  let stockFilter = 'All';
  function renderStock() {
    const F = ['All', 'Attention', 'Low', 'Out', 'Products', 'Raw materials'];
    $('#stock-filter').innerHTML = F.map((f) => '<button class="chip' + (f === stockFilter ? ' on' : '') + '" data-f="' + f + '">' + f + '</button>').join('');
    const R = rules();
    const search = $('#stock-search').value.trim().toLowerCase();
    const list = items.filter((i) => {
      if (search && !(i.name + ' ' + i.sku + ' ' + supName((R[i.sku] || {}).supplierId)).toLowerCase().includes(search)) return false;
      const st = statusOf(i.sku);
      return stockFilter === 'All' || (stockFilter === 'Attention' && st !== 'ok') || (stockFilter === 'Low' && st === 'low') || (stockFilter === 'Out' && st === 'out') ||
        (stockFilter === 'Products' && i.kind === 'Product') || (stockFilter === 'Raw materials' && i.kind === 'Raw material');
    });
    $('#stock-result-count').textContent = list.length + ' of ' + items.length + ' items';
    $('#stock-table').innerHTML = '<thead><tr><th>Item code</th><th>Item</th><th>Type</th><th class="num">On hand</th><th class="num">Reorder at</th><th class="num">On order</th><th class="num">Avg use / day</th><th class="num">Days left</th><th>Supplier</th><th>Status</th><th class="num">Value</th><th></th></tr></thead><tbody>' +
      pageRows('stock-table', 'Stock levels', list, renderStock).map((i) => {
        const q = onHand[i.sku] || 0, r = R[i.sku] || {}, st = statusOf(i.sku), use = avgUse[i.sku] || 0;
        const days = use ? q / use : Infinity;
        return '<tr class="' + (st === 'ok' ? '' : st) + '"><td>' + esc(i.sku) + '</td><td>' + esc(i.name) + '</td><td>' + esc(i.kind) + '</td><td class="num"><strong>' + fmtQty(q) + '</strong> ' + esc(i.unit) +
          '</td><td class="num">' + fmtQty(r.reorderPoint || 0) + '</td><td class="num">' + (onOrder(i.sku) ? fmtQty(onOrder(i.sku)) : '—') + '</td><td class="num">' + fmtQty(use) +
          '</td><td class="num">' + (days === Infinity ? '—' : days.toFixed(1)) + '</td><td>' + esc(supName(r.supplierId)) + '</td><td>' +
          (st === 'out' ? '<span class="badge bad">Out of stock</span>' : st === 'low' ? '<span class="badge warn">Reorder</span>' : '<span class="badge ok">In stock</span>') +
          '</td><td class="num">' + peso(q * i.cost) + '</td><td><div class="table-actions"><button class="btn btn-ghost btn-sm" data-reorder="' + esc(i.sku) + '">Reorder</button><button class="btn btn-ghost btn-sm" data-hist="' + esc(i.sku) + '">History</button></div></td></tr>';
      }).join('') + (list.length ? '' : '<tr><td colspan="12" class="muted">No items match your search and filters.</td></tr>') + '</tbody><tfoot><tr><td colspan="10">Stock value (at cost)</td><td class="num">' + peso(ERP.sum(list, (i) => (onHand[i.sku] || 0) * i.cost)) + '</td><td></td></tr></tfoot>';
  }
  $('#stock-search').addEventListener('input', () => { resetPage('stock-table'); renderStock(); });
  $('#stock-filter').addEventListener('click', (ev) => { const f = ev.target.dataset.f; if (f) { stockFilter = f; resetPage('stock-table'); renderStock(); } });
  $('#stock-table').addEventListener('click', (ev) => { const s = ev.target.dataset.hist;
    if (s) { renderHistory(s); $('#hist-title').scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    const sku = ev.target.dataset.reorder;
    if (sku) { const r = rules()[sku] || {}; fillPoForm(null); poForm.supplierId.value = r.supplierId || suppliers()[0]?.id || ''; poLines = [{ sku, qty: r.reorderQty || 10, unitCost: ERPInventory.unitCost(sku, inv) }]; showTab('orders'); renderPoLines(); poForm.supplierId.focus(); } });

  let historySku;
  function renderHistory(sku) {
    if (sku !== historySku) resetPage('hist-table');
    historySku = sku;
    const mv = ERPInventory.movements(inv).filter((m) => m.sku === sku).sort((a, b) => a.date.localeCompare(b.date));
    // Group by day and type so a day's 80 sales show as one line
    const g = {};
    mv.forEach((m) => { const k = m.date + '|' + m.type; g[k] = g[k] || { date: m.date, type: m.type, qty: 0 }; g[k].qty += m.qty; });
    let bal = 0;
    const rows = Object.values(g).map((x) => { bal += x.qty; return { ...x, bal }; }).reverse();
    $('#hist-title').textContent = 'History: ' + itemName(sku);
    $('#hist-hint').textContent = 'Movements per day, newest first.';
    $('#hist-table').innerHTML = '<thead><tr><th>Date</th><th>What</th><th class="num">Qty</th><th class="num">Balance</th></tr></thead><tbody>' +
      pageRows('hist-table', 'Item history', rows, () => renderHistory(historySku)).map((x) => '<tr><td>' + esc(x.date) + '</td><td>' + esc(x.type) + '</td><td class="num" style="color:' + (x.qty < 0 ? 'var(--red)' : 'var(--green)') + '">' + (x.qty > 0 ? '+' : '') + fmtQty(x.qty) + '</td><td class="num">' + fmtQty(x.bal) + '</td></tr>').join('') + '</tbody>';
  }

  /** Make one draft PO per supplier for the given { sku: qty }. */
  function draftOrders(need, note) {
    const R = rules();
    const bySup = {};
    Object.keys(need).forEach((sku) => {
      if (need[sku] <= 0) return;
      const s = (R[sku] || {}).supplierId || 'SUP1';
      (bySup[s] = bySup[s] || []).push({ sku, qty: need[sku], unitCost: ERPInventory.unitCost(sku, inv) });
    });
    const ids = Object.keys(bySup).map((s) => {
      const lead = (suppliers().find((x) => x.id === s) || {}).leadTimeDays || 1;
      return ERP.add(K.po, { supplierId: s, date: today, expectedDate: ERP.addDays(today, lead), status: 'Draft', lines: bySup[s], note }, 'PO').id;
    });
    return ids;
  }
  $('#stock-reorder').addEventListener('click', () => {
    const R = rules(), need = {};
    items.forEach((i) => { if (statusOf(i.sku) !== 'ok' && !onOrder(i.sku)) need[i.sku] = (R[i.sku] || {}).reorderQty || 10; });
    if (!Object.keys(need).length) { window.alert('Nothing to reorder. Low items are already on order.'); return; }
    const ids = draftOrders(need, 'Low stock reorder');
    window.alert('Created ' + ids.length + ' draft order(s). Check them in Purchase orders, then send.');
    showTab('orders');
  });

  // Stock count
  const countForm = $('#count-form');
  function fillCountSelect() {
    const keep = countForm.sku.value;
    countForm.sku.innerHTML = ERPInventory.items(inv).map((i) => '<option value="' + esc(i.sku) + '">' + esc(i.sku + ' · ' + i.name) + '</option>').join('');
    if (keep) countForm.sku.value = keep;
    countForm.system.value = fmtQty(onHand[countForm.sku.value] || 0);
  }
  countForm.sku.addEventListener('change', () => { countForm.system.value = fmtQty(onHand[countForm.sku.value] || 0); });
  countForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const sku = countForm.sku.value, diff = r2(Number(countForm.counted.value) - (onHand[sku] || 0));
    if (!diff) { window.alert('Count matches the system. Nothing to adjust.'); return; }
    ERP.add(K.adj, { date: today, sku, qty: diff, reason: countForm.reason.value, note: countForm.note.value }, 'ADJ');
    countForm.counted.value = ''; countForm.note.value = '';
    refreshAll(); renderHistory(sku);
  });

  /* ---------------- Purchase orders ---------------- */
  const poForm = $('#po-form');
  let poLines = [];
  function skuOptions(sel) {
    return items.map((i) => '<option value="' + esc(i.sku) + '"' + (i.sku === sel ? ' selected' : '') + '>' + esc(i.sku + ' · ' + i.name) + '</option>').join('');
  }
  function renderPoLines() {
    $('#po-lines').innerHTML = '<thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Unit cost</th><th class="num">Amount</th><th></th></tr></thead><tbody>' +
      poLines.map((l, i) => '<tr><td><select data-i="' + i + '" data-k="sku">' + skuOptions(l.sku) + '</select></td>' +
        '<td class="num"><input type="number" min="0" step="any" style="width:90px" data-i="' + i + '" data-k="qty" value="' + l.qty + '"></td>' +
        '<td class="num"><input type="number" min="0" step="0.01" style="width:90px" data-i="' + i + '" data-k="unitCost" value="' + l.unitCost + '"></td>' +
        '<td class="num">' + peso(l.qty * l.unitCost) + '</td><td><button class="btn btn-ghost btn-sm" type="button" data-rm="' + i + '">Remove</button></td></tr>').join('') + '</tbody>';
    $('#po-total').textContent = 'Total ' + peso(ERP.sum(poLines, (l) => l.qty * l.unitCost));
  }
  $('#po-lines').addEventListener('change', (ev) => {
    const i = ev.target.dataset.i, k = ev.target.dataset.k; if (i === undefined) return;
    poLines[i][k] = k === 'sku' ? ev.target.value : Number(ev.target.value);
    if (k === 'sku') poLines[i].unitCost = ERPInventory.unitCost(ev.target.value, inv);
    renderPoLines();
  });
  $('#po-lines').addEventListener('click', (ev) => { const i = ev.target.dataset.rm; if (i !== undefined) { poLines.splice(i, 1); renderPoLines(); } });
  $('#po-add-line').addEventListener('click', () => {
    const sup = poForm.supplierId.value;
    const R = rules();
    const first = items.find((i) => (R[i.sku] || {}).supplierId === sup && !poLines.some((l) => l.sku === i.sku)) || items[0];
    poLines.push({ sku: first.sku, qty: (R[first.sku] || {}).reorderQty || 1, unitCost: first.cost });
    renderPoLines();
  });
  function fillPoForm(po) {
    poForm.reset();
    poForm.supplierId.innerHTML = suppliers().map((s) => '<option value="' + esc(s.id) + '">' + esc(s.name) + '</option>').join('');
    poForm.id.value = po ? po.id : '';
    poForm.date.value = po ? po.date : today;
    poForm.expectedDate.value = po ? po.expectedDate : ERP.addDays(today, 1);
    if (po) { poForm.supplierId.value = po.supplierId; poForm.note.value = po.note || ''; }
    poLines = po ? po.lines.map((l) => Object.assign({}, l)) : [];
    $('#po-form-title').textContent = po ? 'Edit ' + po.id : 'New purchase order';
    renderPoLines();
  }
  poForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const lines = poLines.filter((l) => l.qty > 0);
    if (!lines.length) { window.alert('Add at least one item.'); return; }
    const po = { supplierId: poForm.supplierId.value, date: poForm.date.value, expectedDate: poForm.expectedDate.value, note: poForm.note.value, lines, status: ev.submitter ? ev.submitter.value : 'Draft' };
    if (poForm.id.value) ERP.update(K.po, poForm.id.value, po); else ERP.add(K.po, po, 'PO');
    fillPoForm(null); refreshAll();
  });
  $('#po-cancel').addEventListener('click', () => fillPoForm(null));

  let poFilter = 'Open';
  function renderPOs() {
    const F = ['Open', 'Draft', 'Sent', 'Partially received', 'Received', 'All'];
    $('#po-filter').innerHTML = F.map((f) => '<button class="chip' + (f === poFilter ? ' on' : '') + '" data-f="' + f + '">' + (f === 'Sent' ? 'Ordered' : f) + '</button>').join('');
    const list = ERP.get(K.po, []).filter((p) => poFilter === 'All' || p.status === poFilter ||
      (poFilter === 'Open' && ['Draft', 'Sent', 'Partially received'].includes(p.status))).slice().reverse();
    const badge = { Draft: '', Sent: 'warn', 'Partially received': 'warn', Received: 'ok', Cancelled: 'bad' };
    $('#po-table').innerHTML = '<thead><tr><th>PO</th><th>Item name</th><th>Supplier</th><th>Ordered</th><th>Expected</th><th>Items</th><th class="num">Amount</th><th>Status</th><th></th></tr></thead><tbody>' +
      (pageRows('po-table', 'Purchase orders', list, renderPOs).map((p) => {
        const late = p.status === 'Sent' && p.expectedDate < today;
        const act = p.status === 'Draft' ? '<button class="btn btn-sm" data-send="' + p.id + '">Send</button> <button class="btn btn-ghost btn-sm" data-edit="' + p.id + '">Edit</button> <button class="btn btn-ghost btn-sm" data-cancel="' + p.id + '">Cancel</button>'
          : ['Sent', 'Partially received'].includes(p.status) ? '<button class="btn btn-sm btn-orange" data-receive="' + p.id + '">Receive</button> ' + (p.status === 'Sent' ? '<button class="btn btn-ghost btn-sm" data-cancel="' + p.id + '">Cancel</button>' : '<button class="btn btn-ghost btn-sm" data-close="' + p.id + '">Close</button>') : '';
        const names = p.lines.map((l) => esc(itemName(l.sku)));
        const nameCell = names.length <= 1 ? (names[0] || '') : '<details><summary style="cursor:pointer">' + names[0] + ' <span class="muted small">+' + (names.length - 1) + ' more</span></summary>' + names.slice(1).join('<br>') + '</details>';
        return '<tr><td>' + esc(p.id) + '</td><td style="white-space:nowrap;line-height:1.5">' + nameCell + '</td><td>' + esc(supName(p.supplierId)) + '</td><td>' + esc(p.date) + '</td><td>' + esc(p.expectedDate) + (late ? ' <span class="badge bad">Late</span>' : '') +
          '</td><td>' + p.lines.length + ' items</td><td class="num">' + peso(ERP.sum(p.lines, (l) => l.qty * l.unitCost)) + '</td><td><span class="badge ' + (badge[p.status] || '') + '">' + esc(p.status === 'Sent' ? 'Ordered' : p.status) + '</span></td><td>' + act + '</td></tr>';
      }).join('') || '<tr><td colspan="9" class="muted">No orders.</td></tr>') + '</tbody>';
  }
  $('#po-filter').addEventListener('click', (ev) => { const f = ev.target.dataset.f; if (f) { poFilter = f; resetPage('po-table'); renderPOs(); } });
  $('#po-table').addEventListener('click', (ev) => {
    const d = ev.target.dataset;
    if (d.send) { ERP.update(K.po, d.send, { status: 'Sent', sentAt: new Date().toISOString() }); refreshAll(); }
    if (d.edit) { fillPoForm(ERP.get(K.po, []).find((p) => p.id === d.edit)); poForm.scrollIntoView({ behavior: 'smooth' }); }
    if (d.cancel && window.confirm('Cancel ' + d.cancel + '?')) { ERP.update(K.po, d.cancel, { status: 'Cancelled' }); refreshAll(); }
    if (d.close && window.confirm('Close ' + d.close + ' without receiving the rest?')) { ERP.update(K.po, d.close, { status: 'Received', closedShort: true }); refreshAll(); }
    if (d.receive) { showTab('receiving'); $('#rc-po').value = d.receive; renderReceiveLines(); }
  });

  /* ---------------- Receiving ---------------- */
  function fillReceiving() {
    const open = ERP.get(K.po, []).filter((p) => ['Sent', 'Partially received'].includes(p.status));
    const keep = $('#rc-po').value;
    $('#rc-po').innerHTML = open.length ? open.map((p) => '<option value="' + p.id + '">' + esc(p.id + ' · ' + supName(p.supplierId) + ' · expected ' + p.expectedDate) + '</option>').join('') : '<option value="">No open orders</option>';
    if (keep && open.some((p) => p.id === keep)) $('#rc-po').value = keep;
    const emps = ERP.get('hr.employees', []).filter((e) => e.status === 'Active');
    if (!$('#rc-by').options.length) $('#rc-by').innerHTML = emps.map((e) => '<option value="' + esc(e.id) + '">' + esc(e.firstName + ' ' + e.lastName) + '</option>').join('');
    if (!$('#rc-date').value) $('#rc-date').value = today;
    renderReceiveLines();
  }
  function renderReceiveLines() {
    const po = ERP.get(K.po, []).find((p) => p.id === $('#rc-po').value);
    $('#rc-save').disabled = !po;
    if (!po) { $('#rc-lines').innerHTML = '<tbody><tr><td class="muted">Nothing to receive. Send a purchase order first.</td></tr></tbody>'; return; }
    $('#rc-lines').innerHTML = '<thead><tr><th>Item</th><th class="num">Ordered</th><th class="num">Already received</th><th class="num">Received now</th><th>Difference</th><th>Note (short, damaged ...)</th></tr></thead><tbody>' +
      po.lines.map((l, i) => {
        const got = receivedFor(po.id, l.sku), left = Math.max(0, r2(l.qty - got));
        return '<tr><td>' + esc(itemName(l.sku)) + '</td><td class="num">' + fmtQty(l.qty) + '</td><td class="num">' + fmtQty(got) + '</td><td class="num"><input type="number" min="0" step="any" style="width:90px" data-rc="' + i + '" value="' + left + '"></td><td class="receipt-variance" data-variance="' + i + '">Matches remaining</td><td><input data-note="' + i + '" placeholder="optional"></td></tr>';
      }).join('') + '</tbody>';
  }
  $('#rc-lines').addEventListener('input', (ev) => {
    const index = ev.target.dataset.rc; if (index === undefined) return;
    const po = ERP.get(K.po, []).find((p) => p.id === $('#rc-po').value); if (!po) return;
    const line = po.lines[Number(index)];
    const remaining = Math.max(0, r2(line.qty - receivedFor(po.id, line.sku)));
    const difference = r2(Number(ev.target.value) - remaining);
    ev.target.closest('tr').classList.toggle('receipt-difference', difference !== 0);
    $('[data-variance="' + index + '"]').textContent = difference ? (difference > 0 ? '+' : '') + fmtQty(difference) + ' ' + itemUnit(line.sku) : 'Matches remaining';
  });
  $('#rc-po').addEventListener('change', renderReceiveLines);
  $('#rc-save').addEventListener('click', () => {
    const po = ERP.get(K.po, []).find((p) => p.id === $('#rc-po').value); if (!po) return;
    const lines = po.lines.map((l, i) => ({ sku: l.sku, qtyOrdered: r2(l.qty - receivedFor(po.id, l.sku)), qtyReceived: Number($('[data-rc="' + i + '"]').value) || 0, unitCost: l.unitCost, note: $('[data-note="' + i + '"]').value.trim() }));
    if (!lines.some((l) => l.qtyReceived > 0)) { window.alert('Enter at least one received quantity.'); return; }
    const rc = ERP.add(K.rc, { poId: po.id, supplierId: po.supplierId, date: $('#rc-date').value || today, time: ERP.nowTime(), receivedBy: $('#rc-by').value, lines,
      total: r2(lines.reduce((t, l) => t + l.qtyReceived * l.unitCost, 0)) }, 'RC');
    const complete = po.lines.every((l) => receivedFor(po.id, l.sku) >= l.qty);
    ERP.update(K.po, po.id, { status: complete ? 'Received' : 'Partially received' });
    $('#rc-msg').textContent = 'Saved ' + rc.id + '. Stock updated.';
    refreshAll();
  });

  function renderReceipts() {
    const list = ERP.get(K.rc, []).slice().reverse();
    const paid = ERP.get('finance.payments', []);
    $('#rc-table').innerHTML = '<thead><tr><th>Receipt</th><th>PO</th><th>Supplier</th><th>Date</th><th>Received by</th><th class="num">Amount</th><th>Payment (Finance)</th></tr></thead><tbody>' +
      (pageRows('rc-table', 'Receipts', list, renderReceipts).map((r) => '<tr><td>' + esc(r.id) + '</td><td>' + esc(r.poId) + '</td><td>' + esc(supName(r.supplierId)) + '</td><td>' + esc(r.date) + '</td><td>' + esc(empName(r.receivedBy)) + '</td><td class="num">' + peso(r.total) + '</td><td>' +
        (paid.some((p) => p.receiptId === r.id) ? '<span class="badge ok">Paid</span>' : '<span class="badge warn">Unpaid</span>') + '</td></tr>').join('') || '<tr><td colspan="7" class="muted">No receipts.</td></tr>') + '</tbody>';
    const disc = [];
    ERP.get(K.rc, []).forEach((r) => r.lines.forEach((l) => { if (Number(l.qtyReceived) !== Number(l.qtyOrdered)) disc.push({ r, l }); }));
    $('#disc-table').innerHTML = '<thead><tr><th>Date</th><th>Receipt</th><th>Supplier</th><th>Item</th><th class="num">Ordered</th><th class="num">Received</th><th class="num">Difference</th><th class="num">Value</th><th>Note</th></tr></thead><tbody>' +
      (pageRows('disc-table', 'Discrepancy report', disc.reverse(), renderReceipts).map(({ r, l }) => { const d = r2(l.qtyReceived - l.qtyOrdered); return '<tr><td>' + esc(r.date) + '</td><td>' + esc(r.id) + '</td><td>' + esc(supName(r.supplierId)) + '</td><td>' + esc(itemName(l.sku)) + '</td><td class="num">' + fmtQty(l.qtyOrdered) + '</td><td class="num">' + fmtQty(l.qtyReceived) + '</td><td class="num" style="color:var(--red)">' + fmtQty(d) + '</td><td class="num">' + peso(d * l.unitCost) + '</td><td>' + esc(l.note || '') + '</td></tr>'; }).join('') ||
        '<tr><td colspan="9" class="muted">No discrepancies.</td></tr>') + '</tbody>';
  }

  /* ---------------- Suppliers ---------------- */
  const supForm = $('#sup-form');
  supForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const s = Object.fromEntries(new FormData(supForm)); s.leadTimeDays = Number(s.leadTimeDays);
    const id = s.id; delete s.id;
    if (id) ERP.update(K.sup, id, s); else ERP.add(K.sup, s, 'SUP');
    supForm.reset(); supForm.id.value = ''; $('#sup-form-title').textContent = 'Add supplier'; refreshAll();
  });
  $('#sup-cancel').addEventListener('click', () => { supForm.reset(); supForm.id.value = ''; $('#sup-form-title').textContent = 'Add supplier'; });
  function renderSuppliers() {
    const R = rules();
    $('#sup-table').innerHTML = '<thead><tr><th>Supplier</th><th>Type</th><th>Contact</th><th>Phone</th><th class="num">Lead time</th><th>Delivers</th><th class="num">Items</th><th class="num">Orders</th><th></th></tr></thead><tbody>' +
      pageRows('sup-table', 'Suppliers', suppliers(), renderSuppliers).map((s) => '<tr><td>' + esc(s.name) + '</td><td>' + esc(s.type) + '</td><td>' + esc(s.contact) + '</td><td>' + esc(s.phone) + '</td><td class="num">' + s.leadTimeDays + ' day(s)</td><td>' + esc(s.deliveryDays) +
        '</td><td class="num">' + Object.keys(R).filter((k) => R[k].supplierId === s.id).length + '</td><td class="num">' + ERP.get(K.po, []).filter((p) => p.supplierId === s.id).length +
        '</td><td><button class="btn btn-ghost btn-sm" data-sup-edit="' + esc(s.id) + '">Edit</button></td></tr>').join('') + '</tbody>';
  }
  $('#sup-table').addEventListener('click', (ev) => {
    const id = ev.target.dataset.supEdit; if (!id) return;
    const s = suppliers().find((x) => x.id === id);
    Object.keys(s).forEach((k) => { if (supForm[k]) supForm[k].value = s[k]; });
    $('#sup-form-title').textContent = 'Edit supplier'; supForm.scrollIntoView({ behavior: 'smooth' });
  });

  /* ---------------- Typhoon-ready ---------------- */
  function renderDisaster() {
    const list = ERP.get(K.dis, []);
    const readiness = (d) => Math.min(100, Math.round((onHand[d.sku] || 0) / d.target * 100));
    $('#dis-table').innerHTML = '<thead><tr><th>Item</th><th>Why</th><th class="num">Target</th><th class="num">On hand</th><th class="num">On order</th><th class="num">Short</th><th>Ready</th></tr></thead><tbody>' +
      pageRows('dis-table', 'Typhoon-ready stock', list, renderDisaster).map((d) => {
        const q = onHand[d.sku] || 0, oo = onOrder(d.sku), short = Math.max(0, Math.ceil(d.target - q - oo)), pct = readiness(d);
        return '<tr><td>' + esc(itemName(d.sku)) + '</td><td>' + esc(d.note) + '</td><td class="num">' + d.target + '</td><td class="num">' + fmtQty(q) + '</td><td class="num">' + (oo || '—') + '</td><td class="num">' + (short || '—') +
          '</td><td><div class="hbar" style="grid-template-columns:1fr 44px"><span class="bar"><i style="width:' + pct + '%;background:' + (pct >= 100 ? 'var(--green)' : pct >= 60 ? 'var(--orange)' : 'var(--red)') + '"></i></span><span class="val">' + pct + '%</span></div></td></tr>';
      }).join('') + '</tbody>';
    const score = list.length ? Math.round(ERP.sum(list, readiness) / list.length) : 0;
    $('#dis-score').innerHTML = '<div class="notice ' + (score >= 90 ? 'info' : '') + '">Typhoon readiness: <strong>' + score + '%</strong> of target stock is on the shelf.</div>';
  }
  $('#dis-order').addEventListener('click', () => {
    const need = {};
    ERP.get(K.dis, []).forEach((d) => { const s = Math.ceil(d.target - (onHand[d.sku] || 0) - onOrder(d.sku)); if (s > 0) need[d.sku] = s; });
    if (!Object.keys(need).length) { window.alert('Typhoon stock is complete.'); return; }
    draftOrders(need, 'Typhoon stock-up'); showTab('orders');
  });

  /* ---------------- Items & rules ---------------- */
  const rulesForm = $('#rules-form');
  const pendingRules = new Map();

  rulesForm.addEventListener('input', (ev) => {
    const field = ev.target;
    const sku = field.dataset.ruleSku;
    if (!sku) return;
    const draft = pendingRules.get(sku) || {};
    draft[field.dataset.ruleKey] = field.value;
    pendingRules.set(sku, draft);
    $('#rules-msg').textContent = '';
  });

  function renderRules() {
    const R = rules();
    $('#rules-table').innerHTML = '<thead><tr><th>Code</th><th>Item</th><th>Unit</th><th class="num">Cost</th><th>Reorder at</th><th>Reorder qty</th><th>Supplier</th></tr></thead><tbody>' +
      pageRows('rules-table', 'Reorder rules', items, renderRules, () => rulesForm.reportValidity()).map((i) => {
        const r = { ...R[i.sku], ...pendingRules.get(i.sku) };
        const sku = esc(i.sku);
        return '<tr><td>' + esc(i.sku) + '</td><td>' + esc(i.name) + '</td><td>' + esc(i.unit) + '</td><td class="num">' + peso(i.cost) +
        '</td><td><input type="number" min="0" step="any" style="width:90px" data-rule-sku="' + sku + '" data-rule-key="reorderPoint" value="' + esc(r.reorderPoint ?? 0) + '"></td><td><input type="number" min="0" step="any" style="width:90px" data-rule-sku="' + sku + '" data-rule-key="reorderQty" value="' + esc(r.reorderQty ?? 0) + '"></td><td><select data-rule-sku="' + sku + '" data-rule-key="supplierId">' +
        suppliers().map((s) => '<option value="' + esc(s.id) + '"' + (s.id === (r.supplierId || 'SUP1') ? ' selected' : '') + '>' + esc(s.name) + '</option>').join('') + '</select></td></tr>'; }).join('') + '</tbody>';
  }
  rulesForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const R = rules();
    for (const [sku, draft] of pendingRules) {
      const saved = R[sku] || {};
      const reorderPoint = Number(draft.reorderPoint ?? saved.reorderPoint ?? 0);
      const reorderQty = Number(draft.reorderQty ?? saved.reorderQty ?? 0);
      if (!Number.isFinite(reorderPoint) || reorderPoint < 0 || !Number.isFinite(reorderQty) || reorderQty < 0) {
        $('#rules-msg').textContent = 'Reorder points and quantities must be zero or greater.';
        return;
      }
      R[sku] = { ...saved, reorderPoint, reorderQty, supplierId: draft.supplierId ?? saved.supplierId ?? suppliers()[0]?.id ?? '' };
    }
    ERP.set(K.rules, R);
    pendingRules.clear();
    renderRules();
    $('#rules-msg').textContent = 'Saved.';
    loadStock(); renderStats();
  });
  $('#mat-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const f = Object.fromEntries(new FormData(ev.target));
    const mats = ERP.get(K.mat, []);
    const id = 'M' + String(mats.reduce((m, x) => Math.max(m, Number(x.id.slice(1)) || 0), 0) + 1).padStart(3, '0');
    mats.push({ id, name: f.name.trim(), unit: f.unit.trim(), cost: Number(f.cost) });
    ERP.set(K.mat, mats);
    const R = rules(); R[id] = { reorderPoint: 0, reorderQty: 0, supplierId: 'SUP1' }; ERP.set(K.rules, R);
    ev.target.reset(); refreshAll();
  });

  /* ---------------- Header stats ---------------- */
  function renderStats() {
    const low = items.filter((i) => statusOf(i.sku) !== 'ok').length;
    const open = ERP.get(K.po, []).filter((p) => ['Sent', 'Partially received'].includes(p.status)).length;
    const value = ERP.sum(items, (i) => (onHand[i.sku] || 0) * i.cost);
    $('#proc-stats').innerHTML = [['Items to reorder', low], ['Open orders', open], ['Stock value', peso(value).replace(/\.\d\d$/, '')]]
      .map((x) => '<div class="card mini"><div class="muted small">' + x[0] + '</div><div class="stat">' + esc(x[1]) + '</div></div>').join('');
  }

  /* ---------------- Start ---------------- */
  function refreshAll() {
    loadStock(); renderStats(); renderStock(); fillCountSelect(); renderPOs(); fillReceiving(); renderReceipts(); renderSuppliers(); renderDisaster(); renderRules();
  }
  loadStock();
  fillPoForm(null);
  refreshAll();
  let saved = null;
  try { saved = sessionStorage.getItem('procurement.tab'); } catch (e) { /* ignore */ }
  showTab(saved && $('#tab-' + saved) ? saved : 'stock');
})();
