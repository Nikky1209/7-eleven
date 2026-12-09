/* Manufacturing module page logic (Pialan Group): in-store food prep.
 * Writes only keys that start with "manufacturing.". Reads sales history (plan),
 * raw materials and costs (Procurement), staff (HR) and stock (inventory.js). */
/* How this file works:
 * Everything is wrapped in a function that runs immediately, so none of the
 * variables here leak into the rest of the app. The short helpers at the top
 * are used everywhere below: $ and $$ find elements on the page, K holds the
 * storage keys this module owns, product()/recipes()/settings() read saved
 * data, and slotOf()/nextSlot() work out which cooking window a time falls in.
 * The store cooks at fixed times (the "slots", e.g. 06:00, 10:00, 14:00), and
 * each batch is meant to sell until the next slot starts. If no settings are
 * saved yet, the defaults in settings() are used. */
(function () {
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = ERP.esc, peso = ERP.peso;
  const K = { rec: 'manufacturing.recipes', batch: 'manufacturing.batches', waste: 'manufacturing.wastage', settings: 'manufacturing.settings' };
  const today = ERP.isoDate();
  const r2 = (n) => Math.round(n * 100) / 100;
  const products = () => ERP.get('shared.products', []);
  const product = (id) => products().find((p) => p.id === id) || { name: id, price: 0 };
  const recipes = () => ERP.get(K.rec, []);
  const settings = () => ERP.get(K.settings, { slots: ['06:00', '10:00', '14:00', '18:00', '22:00'], bufferPct: 10, planDays: 7, expiringSoonMinutes: 60 });
  const empName = (id) => { const e = ERP.get('hr.employees', []).find((x) => x.id === id); return e ? e.firstName + ' ' + e.lastName : (id || '—'); };
  const stamp = (date, time) => date + 'T' + time;
  const nowStamp = () => stamp(ERP.isoDate(), ERP.nowTime());
  const slotOf = (time) => settings().slots.filter((s) => s <= time).pop() || settings().slots[0];
  const nextSlot = (s) => settings().slots[settings().slots.indexOf(s) + 1] || '24:00';
  const fmt = (n) => (Math.round(n * 100) / 100).toLocaleString('en-PH');

  /* Tabs: the page has five tabs (Food counter, Production plan, Batches,
   * Wastage, Recipes). Clicking a tab button highlights it, shows the matching
   * panel and hides the rest. The open tab is remembered in sessionStorage so
   * that a page refresh returns to the same tab. Switching tabs also redraws
   * everything, so the numbers are always up to date. */
  /* ---------------- Tabs ---------------- */
  function showTab(name) {
    $$('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
    $$('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === 'tab-' + name));
    try { sessionStorage.setItem('manufacturing.tab', name); } catch (e) { /* ignore */ }
    refreshAll();
  }
  $$('.tabs button').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));

  /* Shared calculations: these functions are used by several tabs.
   * loadStock() reads the current inventory (from inventory.js) so we know how
   * many cooked pieces and raw materials are on hand. Made-to-order items such
   * as iced coffee are made per customer, so they never have batches and are
   * left out of the counter, plan and batch screens. */
  /* ---------------- Shared calculations ---------------- */
  let inv, stock;
  function loadStock() { inv = ERPInventory.load(); stock = ERPInventory.onHand(inv); }
  const itemName = (sku) => (ERPInventory.items(inv).find((i) => i.sku === sku) || product(sku)).name;
  const batchRecipes = () => recipes().filter((r) => !r.madeToOrder);

  /* The inventory only knows the total number of, say, hotdogs in stock, not
   * which batch they came from. To show which batches are still on the counter
   * (and which have expired), we hand out the stock to the batches starting
   * with the newest one. Example: 5 hotdogs in stock, newest batch made 4 and
   * the one before made 6, so the newest gets 4 and the older one gets 1. Each
   * batch comes back with a new "remaining" field. */
  /**
   * Which batches are still on the counter? Stock on hand of a product is
   * matched to its newest batches first (first in, first out).
   */
  function batchesWithRemaining() {
    const list = ERP.get(K.batch, []).slice().sort((a, b) => stamp(b.date, b.time).localeCompare(stamp(a.date, a.time)));
    const left = {};
    batchRecipes().forEach((r) => { left[r.productId] = Math.max(0, stock[r.productId] || 0); });
    return list.map((b) => {
      const take = Math.min(left[b.productId] || 0, b.qty);
      left[b.productId] = (left[b.productId] || 0) - take;
      return Object.assign({}, b, { remaining: take });
    });
  }

  /* The production plan formula. For one product and one cooking window, it
   * adds up everything sold in that window over the last 7 days (not counting
   * today), divides by 7 to get a daily average, then adds a 10% buffer so the
   * counter doesn't run out. The result is rounded up because you can't cook
   * half a hotdog. The 7 days and 10% come from the module settings. */
  /** Average sold per cooking slot over the last N days (before today), plus buffer. */
  function planFor(productId, slot) {
    const st = settings(), from = ERP.addDays(today, -st.planDays);
    const end = nextSlot(slot);
    let q = 0;
    ERP.get('sales.transactions', []).forEach((t) => {
      if (t.status !== 'Paid' || t.date < from || t.date >= today || t.time < slot || t.time >= end) return;
      t.lines.forEach((l) => { if (l.productId === productId) q += l.qty; });
    });
    return Math.ceil(q / st.planDays * (1 + st.bufferPct / 100));
  }

  /* Raw material check: using the product's recipe, it works out how much of
   * each raw material is needed for the given quantity and compares it with
   * what is in stock. Each material comes back with need, have and ok
   * (true if there's enough), so the screens can show "OK" or "Short". */
  /** Can we make `qty` of this product with the raw materials on hand? */
  function materialCheck(productId, qty) {
    const rec = recipes().find((r) => r.productId === productId);
    return ERPInventory.materialsFor(rec, qty).map((m) => ({ sku: m.sku, need: m.qty, have: stock[m.sku] || 0, ok: (stock[m.sku] || 0) >= m.qty }));
  }

  /* Saving a batch: records what was cooked, how many, when and by whom.
   * The expiry time is the cooking time plus the recipe's holding time (for
   * example 4 hours for hotdogs). The raw materials used are also saved with
   * the batch as a snapshot, so if the recipe is changed later, old batches
   * still show what they actually used, and the stock numbers stay correct. */
  function saveBatch(productId, qty, date, time, preparedBy) {
    const rec = recipes().find((r) => r.productId === productId);
    const [y, m, d] = date.split('-').map(Number), [hh, mm] = time.split(':').map(Number);
    const exp = new Date(y, m - 1, d, hh + (rec.shelfLifeHours || 0), mm);
    return ERP.add(K.batch, {
      date, time, productId, qty: Number(qty), preparedBy,
      expiresAt: ERP.isoDate(exp) + 'T' + ERP.nowTime(exp),
      materials: ERPInventory.materialsFor(rec, Number(qty)) // snapshot, so later recipe edits don't change history
    }, 'B');
  }

  /* Who is on duty right now, according to HR's shift schedule. It's used to
   * fill in "Prepared by" automatically. Night shifts that start before
   * midnight count as the day they started, which ERP.shiftDate handles. */
  function onDutyNow() {
    const t = ERP.nowTime(), d = ERP.isoDate();
    return ERP.get('hr.schedule', []).filter((s) => s.date === ERP.shiftDate(d, t) && s.shift === ERP.shiftOf(t)).map((s) => s.employeeId);
  }

  /* Food counter tab (the "board"): this is the main screen for staff. It
   * shows one card per cooking station with three numbers: how many fresh
   * pieces are on the counter, how many the plan says to sell in this window,
   * and how many were already made in this window. It also shows how long until
   * the oldest batch expires, warns if raw materials are short, and suggests a
   * quantity to cook (plan minus what's already on the counter). Pressing
   * "Cook batch" saves a batch, credited to whoever is on duty. Below the cards,
   * a table lists food that has passed its holding time but is still counted as
   * on display; "Throw away and log" records it as wastage, which also takes it
   * out of stock. */
  /* ---------------- Board ---------------- */
  function renderBoard() {
    const now = ERP.nowTime(), slot = slotOf(now), next = nextSlot(slot);
    const bw = batchesWithRemaining();
    const soon = settings().expiringSoonMinutes;
    $('#board-slot').innerHTML = 'Current cooking window: <strong>' + ERP.t12(slot) + '–' + ERP.t12(next) + '</strong>. Next batch due at <strong>' + ERP.t12(next) + '</strong>.';
    $('#board').innerHTML = batchRecipes().map((r) => {
      const p = product(r.productId);
      const onShelf = bw.filter((b) => b.productId === r.productId && b.remaining > 0);
      const fresh = onShelf.filter((b) => b.expiresAt > nowStamp());
      const freshQty = fresh.reduce((t, b) => t + b.remaining, 0);
      const plan = planFor(r.productId, slot);
      const madeNow = ERP.get(K.batch, []).filter((b) => b.productId === r.productId && b.date === today && b.time >= slot && b.time < next).reduce((t, b) => t + b.qty, 0);
      const suggest = Math.max(0, plan - freshQty);
      const nextExp = fresh.map((b) => b.expiresAt).sort()[0];
      const minsLeft = nextExp ? Math.round((new Date(nextExp) - new Date()) / 60000) : null;
      const check = materialCheck(r.productId, suggest || 1);
      const canMake = check.every((c) => c.ok);
      return '<div class="card station">' +
        '<div class="station-head"><span class="small muted">' + esc(r.station) + '</span>' + (freshQty <= 2 ? '<span class="badge bad">Low on counter</span>' : '<span class="badge ok">OK</span>') + '</div>' +
        '<h3>' + esc(p.name) + '</h3>' +
        '<div class="station-nums"><div><span class="stat">' + fmt(freshQty) + '</span><span class="small muted">on counter</span></div>' +
        '<div><span class="stat">' + plan + '</span><span class="small muted">plan this window</span></div>' +
        '<div><span class="stat">' + madeNow + '</span><span class="small muted">made this window</span></div></div>' +
        '<p class="small">' + (minsLeft === null ? 'Nothing fresh on the counter.' : 'Oldest fresh batch expires in <strong>' + (minsLeft >= 60 ? Math.floor(minsLeft / 60) + 'h ' : '') + (minsLeft % 60) + 'm</strong>.' + (minsLeft <= soon ? ' <span class="badge warn">Soon</span>' : '')) + '</p>' +
        (canMake ? '' : '<p class="small" style="color:var(--red)">Not enough ' + esc(check.filter((c) => !c.ok).map((c) => itemName(c.sku)).join(', ')) + '. Ask Procurement.</p>') +
        '<div class="row"><input type="number" min="1" value="' + (suggest || '') + '" placeholder="Qty" style="width:80px" data-qty="' + r.productId + '">' +
        '<button class="btn btn-sm" data-cook="' + r.productId + '"' + (canMake ? '' : ' disabled') + '>Cook batch</button></div></div>';
    }).join('');

    const expired = bw.filter((b) => b.remaining > 0 && b.expiresAt <= nowStamp());
    $('#expired-table').innerHTML = '<thead><tr><th>Batch</th><th>Product</th><th>Cooked</th><th>Expired at</th><th class="num">Still on counter</th><th></th></tr></thead><tbody>' +
      (expired.map((b) => '<tr class="out"><td>' + esc(b.id) + '</td><td>' + esc(product(b.productId).name) + '</td><td>' + esc(ERP.dt12(b.date, b.time)) + '</td><td>' + esc(ERP.dt12(b.expiresAt)) + '</td><td class="num">' + b.remaining +
        '</td><td><button class="btn btn-danger btn-sm" data-waste-batch="' + esc(b.id) + '" data-q="' + b.remaining + '">Throw away and log</button></td></tr>').join('') ||
        '<tr><td colspan="6" class="muted">Nothing expired on the counter.</td></tr>') + '</tbody>';
  }
  $('#board').addEventListener('click', (ev) => {
    const pid = ev.target.dataset.cook; if (!pid) return;
    const qty = Number($('[data-qty="' + pid + '"]').value);
    if (!qty) { window.alert('Enter how many to cook.'); return; }
    const miss = materialCheck(pid, qty).filter((c) => !c.ok);
    if (miss.length && !window.confirm('Not enough ' + miss.map((c) => itemName(c.sku)).join(', ') + ' in stock. Save anyway?')) return;
    saveBatch(pid, qty, ERP.isoDate(), ERP.nowTime(), onDutyNow()[0] || '');
    refreshAll();
  });
  $('#expired-table').addEventListener('click', (ev) => {
    const id = ev.target.dataset.wasteBatch; if (!id) return;
    const b = ERP.get(K.batch, []).find((x) => x.id === id);
    ERP.add(K.waste, { date: ERP.isoDate(), time: ERP.nowTime(), sku: b.productId, qty: Number(ev.target.dataset.q), reason: 'Expired', batchId: id, note: 'Past holding time' }, 'W');
    refreshAll();
  });

  /* Production plan tab: a table with one row per product and one column per
   * cooking time. Each cell shows "suggested / made" for the chosen date, using
   * planFor() for the suggested number and the saved batches for the made
   * number. Past windows are coloured: orange if fewer were made than
   * suggested, red if nothing was made. Future windows show a dash for "made"
   * since they haven't happened yet. */
  /* ---------------- Plan ---------------- */
  function renderPlan() {
    const st = settings(), date = $('#plan-date').value;
    $('#plan-hint').textContent = 'Average sold in each window over the last ' + st.planDays + ' days, plus ' + st.bufferPct + '% so the counter does not run out.';
    const made = {};
    ERP.get(K.batch, []).filter((b) => b.date === date).forEach((b) => { const k = b.productId + '|' + slotOf(b.time); made[k] = (made[k] || 0) + b.qty; });
    const nowT = ERP.nowTime();
    $('#plan-table').innerHTML = '<thead><tr><th>Product</th>' + st.slots.map((s) => '<th class="num">' + ERP.t12(s) + '</th>').join('') + '<th class="num">Day total</th></tr></thead><tbody>' +
      batchRecipes().map((r) => {
        let tp = 0, tm = 0;
        const cells = st.slots.map((s) => {
          const p = planFor(r.productId, s), m = made[r.productId + '|' + s] || 0;
          tp += p; tm += m;
          const future = date > today || (date === today && s > nowT);
          const cls = future ? '' : m === 0 && p > 0 ? 'cell-bad' : m < p ? 'cell-warn' : '';
          return '<td class="num ' + cls + '"><strong>' + p + '</strong> / ' + (future ? '—' : m) + '</td>';
        }).join('');
        return '<tr><td>' + esc(product(r.productId).name) + '</td>' + cells + '<td class="num"><strong>' + tp + '</strong> / ' + tm + '</td></tr>';
      }).join('') + '</tbody>';
  }
  $('#plan-date').addEventListener('change', renderPlan);

  /* Batches tab: the top form records a batch by hand (product, quantity,
   * date, time, who prepared it). While you type a quantity, a table below the
   * form checks the raw materials needed against what's in stock. If something
   * is short, you're asked to confirm before saving. The list below shows every
   * batch for the chosen date: how many were made, how many are still on the
   * counter, how many were thrown away, when it expires, and a status
   * (On display, Expired on counter, or Done). Delete is only for fixing
   * mistakes, because removing a batch changes the stock numbers. */
  /* ---------------- Batches ---------------- */
  const batchForm = $('#batch-form');
  function fillBatchForm() {
    const keep = batchForm.productId.value;
    batchForm.productId.innerHTML = batchRecipes().map((r) => '<option value="' + esc(r.productId) + '">' + esc(product(r.productId).name) + '</option>').join('');
    if (keep) batchForm.productId.value = keep;
    const duty = onDutyNow();
    batchForm.preparedBy.innerHTML = ERP.get('hr.employees', []).filter((e) => e.status === 'Active').map((e) => '<option value="' + esc(e.id) + '"' + (e.id === duty[0] ? ' selected' : '') + '>' + esc(e.firstName + ' ' + e.lastName) + (duty.includes(e.id) ? ' (on duty)' : '') + '</option>').join('');
    if (!batchForm.date.value) batchForm.date.value = today;
    if (!batchForm.time.value) batchForm.time.value = ERP.nowTime();
    renderBatchCheck();
  }
  function renderBatchCheck() {
    const qty = Number(batchForm.qty.value) || 0;
    if (!qty) { $('#batch-check').innerHTML = ''; return; }
    const c = materialCheck(batchForm.productId.value, qty);
    $('#batch-check').innerHTML = '<table><thead><tr><th>Raw material</th><th class="num">Needed</th><th class="num">In stock</th><th></th></tr></thead><tbody>' +
      c.map((x) => '<tr><td>' + esc(itemName(x.sku)) + '</td><td class="num">' + fmt(x.need) + '</td><td class="num">' + fmt(x.have) + '</td><td>' + (x.ok ? '<span class="badge ok">OK</span>' : '<span class="badge bad">Short</span>') + '</td></tr>').join('') + '</tbody></table>';
  }
  batchForm.qty.addEventListener('input', renderBatchCheck);
  batchForm.productId.addEventListener('change', renderBatchCheck);
  batchForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const f = Object.fromEntries(new FormData(batchForm));
    const miss = materialCheck(f.productId, Number(f.qty)).filter((c) => !c.ok);
    if (miss.length && !window.confirm('Not enough raw materials in stock. Save anyway?')) return;
    saveBatch(f.productId, f.qty, f.date, f.time, f.preparedBy);
    batchForm.qty.value = ''; refreshAll();
  });

  function renderBatches() {
    const date = $('#batch-date').value;
    const list = batchesWithRemaining().filter((b) => b.date === date);
    const waste = ERP.get(K.waste, []);
    $('#batch-table').innerHTML = '<thead><tr><th>Batch</th><th>Time</th><th>Product</th><th class="num">Made</th><th class="num">On counter</th><th class="num">Wasted</th><th>Expires</th><th>Prepared by</th><th>Status</th><th></th></tr></thead><tbody>' +
      (list.map((b) => {
        const w = waste.filter((x) => x.batchId === b.id).reduce((t, x) => t + x.qty, 0);
        const expired = b.expiresAt <= nowStamp();
        const st = b.remaining > 0 ? (expired ? '<span class="badge bad">Expired on counter</span>' : '<span class="badge ok">On display</span>') : '<span class="badge">Done</span>';
        return '<tr><td>' + esc(b.id) + '</td><td>' + esc(ERP.t12(b.time)) + '</td><td>' + esc(product(b.productId).name) + '</td><td class="num">' + b.qty + '</td><td class="num">' + b.remaining + '</td><td class="num">' + (w || '—') +
          '</td><td>' + esc(ERP.dt12(b.expiresAt)) + '</td><td>' + esc(empName(b.preparedBy)) + '</td><td>' + st + '</td><td><button class="btn btn-ghost btn-sm" data-del-batch="' + esc(b.id) + '">Delete</button></td></tr>';
      }).join('') || '<tr><td colspan="10" class="muted">No batches on this date.</td></tr>') + '</tbody>';
  }
  $('#batch-date').addEventListener('change', renderBatches);
  $('#batch-table').addEventListener('click', (ev) => {
    const id = ev.target.dataset.delBatch;
    if (id && window.confirm('Delete batch ' + id + '? Use this only for a mistake; it changes stock.')) { ERP.remove(K.batch, id); refreshAll(); }
  });

  /* Wastage tab: staff log anything thrown away, either cooked food or raw
   * materials, with a reason (expired, damaged, spoiled, etc.). wasteStats()
   * works out the peso cost of what was wasted and of what was cooked over a
   * period, and the wastage rate is wasted cost divided by cooked cost. The tab
   * shows four KPI tiles (the rate turns red if it's above the BI target,
   * default 5%), a "by item" table sorted by highest cost, and the full log
   * (newest 150 records). */
  /* ---------------- Wastage ---------------- */
  const wasteForm = $('#waste-form');
  function fillWasteForm() {
    const keep = wasteForm.sku.value;
    const made = batchRecipes().map((r) => ({ sku: r.productId, name: product(r.productId).name }));
    const mats = ERP.get('procurement.materials', []).map((m) => ({ sku: m.id, name: m.name }));
    wasteForm.sku.innerHTML = '<optgroup label="Cooked food">' + made.map((x) => '<option value="' + x.sku + '">' + esc(x.name) + '</option>').join('') + '</optgroup>' +
      '<optgroup label="Raw materials">' + mats.map((x) => '<option value="' + x.sku + '">' + esc(x.name) + '</option>').join('') + '</optgroup>';
    if (keep) wasteForm.sku.value = keep;
    if (!wasteForm.date.value) wasteForm.date.value = today;
  }
  wasteForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const f = Object.fromEntries(new FormData(wasteForm));
    ERP.add(K.waste, { date: f.date, time: ERP.nowTime(), sku: f.sku, qty: Number(f.qty), reason: f.reason, note: f.note }, 'W');
    wasteForm.qty.value = ''; wasteForm.note.value = ''; refreshAll();
  });

  function wasteStats(from) {
    const waste = ERP.get(K.waste, []).filter((w) => w.date >= from);
    const made = ERP.get(K.batch, []).filter((b) => b.date >= from);
    const wasteCost = ERP.sum(waste, (w) => w.qty * ERPInventory.unitCost(w.sku, inv));
    const madeCost = ERP.sum(made, (b) => b.qty * ERPInventory.unitCost(b.productId, inv));
    return { waste, made, wasteCost, madeCost, pct: madeCost ? Math.round(wasteCost / madeCost * 1000) / 10 : 0 };
  }

  function renderWastage() {
    const from = ERP.addDays(today, -6);
    const s = wasteStats(from), t = wasteStats(today);
    const target = (ERP.get('bi.targets', {}) || {}).wastagePctMax || 5;
    $('#waste-kpis').innerHTML = [
      ['Wasted today', peso(t.wasteCost), ''], ['Wasted, last 7 days', peso(s.wasteCost), ''],
      ['Wastage rate (7 days)', s.pct + '%', s.pct > target ? 'bad' : ''], ['Food produced (7 days, at cost)', peso(s.madeCost), '']
    ].map((k) => '<div class="kpi ' + k[2] + '"><div class="muted small">' + k[0] + '</div><div class="stat">' + esc(k[1]) + '</div></div>').join('');

    const by = {};
    s.waste.forEach((w) => { const x = by[w.sku] = by[w.sku] || { qty: 0, cost: 0 }; x.qty += w.qty; x.cost += w.qty * ERPInventory.unitCost(w.sku, inv); });
    const madeBy = {};
    s.made.forEach((b) => { madeBy[b.productId] = (madeBy[b.productId] || 0) + b.qty; });
    $('#waste-by-item').innerHTML = '<thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Cost</th><th class="num">% of made</th></tr></thead><tbody>' +
      (Object.keys(by).sort((a, b) => by[b].cost - by[a].cost).map((k) => '<tr><td>' + esc(itemName(k)) + '</td><td class="num">' + fmt(by[k].qty) + '</td><td class="num">' + peso(by[k].cost) + '</td><td class="num">' + (madeBy[k] ? Math.round(by[k].qty / madeBy[k] * 1000) / 10 + '%' : '—') + '</td></tr>').join('') ||
        '<tr><td colspan="4" class="muted">No wastage.</td></tr>') + '</tbody>';
    const log = ERP.get(K.waste, []).slice().sort((a, b) => stamp(b.date, b.time || '').localeCompare(stamp(a.date, a.time || ''))).slice(0, 150);
    $('#waste-table').innerHTML = '<thead><tr><th>Date</th><th>Item</th><th class="num">Qty</th><th>Reason</th><th class="num">Cost</th><th>Note</th><th></th></tr></thead><tbody>' +
      log.map((w) => '<tr><td>' + esc(ERP.dt12(w.date, w.time || '')) + '</td><td>' + esc(itemName(w.sku)) + '</td><td class="num">' + fmt(w.qty) + '</td><td>' + esc(w.reason) + '</td><td class="num">' + peso(w.qty * ERPInventory.unitCost(w.sku, inv)) + '</td><td>' + esc(w.note || '') +
        '</td><td><button class="btn btn-ghost btn-sm" data-del-waste="' + esc(w.id) + '">Delete</button></td></tr>').join('') + '</tbody>';
  }
  $('#waste-table').addEventListener('click', (ev) => {
    const id = ev.target.dataset.delWaste;
    if (id && window.confirm('Delete this wastage record?')) { ERP.remove(K.waste, id); refreshAll(); }
  });

  /* Recipes (BOM) tab: a recipe, or bill of materials, lists the raw
   * materials needed to make one product. The table shows each recipe's food
   * cost (from Procurement's material prices), selling price and margin. The
   * edit form below lets you change the station, yield (how many units one
   * recipe makes), holding time, made-to-order flag and material lines. Changes
   * to the lines are kept in recLines and only saved when "Save recipe" is
   * pressed. Food cost per unit = total cost of the lines / yield. Finance also
   * uses this cost to work out the cost of food sold. */
  /* ---------------- Recipes ---------------- */
  const recForm = $('#recipe-form');
  let recLines = [];
  function renderRecipes() {
    $('#recipe-table').innerHTML = '<thead><tr><th>Product</th><th>Station</th><th>Materials</th><th>Holding time</th><th class="num">Food cost</th><th class="num">Price</th><th class="num">Margin</th><th></th></tr></thead><tbody>' +
      recipes().map((r) => {
        const cost = ERPInventory.unitCost(r.productId, inv), price = product(r.productId).price;
        return '<tr><td>' + esc(product(r.productId).name) + '</td><td>' + esc(r.station) + '</td><td style="white-space:normal">' + esc(r.materials.map((m) => fmt(m.qty) + ' ' + itemName(m.sku)).join(', ')) + '</td><td>' +
          (r.madeToOrder ? 'Made to order' : r.shelfLifeHours + ' h') + '</td><td class="num">' + peso(cost) + '</td><td class="num">' + peso(price) + '</td><td class="num">' + (price ? Math.round((price - cost) / price * 100) : 0) + '%</td>' +
          '<td><button class="btn btn-ghost btn-sm" data-edit-rec="' + esc(r.productId) + '">Edit</button></td></tr>';
      }).join('') + '</tbody>';
  }
  function fillRecipeForm(pid) {
    const made = products().filter((p) => p.source === 'made');
    recForm.productId.innerHTML = made.map((p) => '<option value="' + esc(p.id) + '">' + esc(p.name) + '</option>').join('');
    const r = recipes().find((x) => x.productId === (pid || (made[0] || {}).id));
    recForm.productId.value = r ? r.productId : (pid || recForm.productId.value);
    recForm.station.value = r ? r.station : '';
    recForm.yield.value = r ? r.yield : 1;
    recForm.shelfLifeHours.value = r ? r.shelfLifeHours : 4;
    recForm.madeToOrder.checked = !!(r && r.madeToOrder);
    recLines = r ? r.materials.map((m) => Object.assign({}, m)) : [];
    $('#recipe-form-title').textContent = 'Edit recipe: ' + product(recForm.productId.value).name;
    renderRecipeLines();
  }
  function renderRecipeLines() {
    const mats = ERP.get('procurement.materials', []);
    $('#recipe-lines').innerHTML = '<thead><tr><th>Raw material</th><th class="num">Qty per yield</th><th class="num">Cost</th><th></th></tr></thead><tbody>' +
      recLines.map((l, i) => '<tr><td><select data-i="' + i + '" data-k="sku">' + mats.map((m) => '<option value="' + m.id + '"' + (m.id === l.sku ? ' selected' : '') + '>' + esc(m.name + ' (' + m.unit + ')') + '</option>').join('') + '</select></td>' +
        '<td class="num"><input type="number" min="0" step="any" style="width:90px" data-i="' + i + '" data-k="qty" value="' + l.qty + '"></td><td class="num">' + peso(l.qty * ERPInventory.unitCost(l.sku, inv)) + '</td>' +
        '<td><button class="btn btn-ghost btn-sm" type="button" data-rm="' + i + '">Remove</button></td></tr>').join('') + '</tbody>';
    const y = Number(recForm.yield.value) || 1;
    $('#recipe-cost').textContent = 'Food cost per unit: ' + peso(ERP.sum(recLines, (l) => l.qty * ERPInventory.unitCost(l.sku, inv)) / y);
  }
  $('#recipe-lines').addEventListener('change', (ev) => { const i = ev.target.dataset.i; if (i === undefined) return; recLines[i][ev.target.dataset.k] = ev.target.dataset.k === 'qty' ? Number(ev.target.value) : ev.target.value; renderRecipeLines(); });
  $('#recipe-lines').addEventListener('click', (ev) => { const i = ev.target.dataset.rm; if (i !== undefined) { recLines.splice(i, 1); renderRecipeLines(); } });
  $('#recipe-add-line').addEventListener('click', () => { const m = ERP.get('procurement.materials', [])[0]; recLines.push({ sku: m.id, qty: 1 }); renderRecipeLines(); });
  recForm.productId.addEventListener('change', () => fillRecipeForm(recForm.productId.value));
  recForm.yield.addEventListener('input', renderRecipeLines);
  $('#recipe-table').addEventListener('click', (ev) => { const p = ev.target.dataset.editRec; if (p) { fillRecipeForm(p); recForm.scrollIntoView({ behavior: 'smooth' }); } });
  recForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const r = { productId: recForm.productId.value, station: recForm.station.value.trim(), yield: Number(recForm.yield.value) || 1, shelfLifeHours: Number(recForm.shelfLifeHours.value) || 0, madeToOrder: recForm.madeToOrder.checked, materials: recLines.filter((l) => l.qty > 0) };
    const list = recipes().filter((x) => x.productId !== r.productId);
    list.push(r);
    ERP.set(K.rec, list);
    refreshAll();
  });
  $('#recipe-del').addEventListener('click', () => {
    if (!window.confirm('Delete the recipe for ' + product(recForm.productId.value).name + '?')) return;
    ERP.set(K.rec, recipes().filter((x) => x.productId !== recForm.productId.value)); refreshAll(); fillRecipeForm(null);
  });

  /* Header stats: the three small cards at the top of the page, showing how
   * many pieces were made today, how many batches have expired on the counter,
   * and the wastage rate for the last 7 days. */
  /* ---------------- Header stats ---------------- */
  function renderStats() {
    const made = ERP.get(K.batch, []).filter((b) => b.date === today).reduce((t, b) => t + b.qty, 0);
    const exp = batchesWithRemaining().filter((b) => b.remaining > 0 && b.expiresAt <= nowStamp()).length;
    const w = wasteStats(ERP.addDays(today, -6));
    $('#mfg-stats').innerHTML = [['Made today', made + ' pcs'], ['Expired on counter', exp], ['Wastage (7 days)', w.pct + '%']]
      .map((x) => '<div class="card mini"><div class="muted small">' + x[0] + '</div><div class="stat">' + esc(x[1]) + '</div></div>').join('');
  }

  /* Start-up: refreshAll() reloads stock and redraws every part of the page.
   * It's called after every change (cooking, logging waste, saving a recipe) so
   * all tabs stay in sync. On load, both date pickers are set to today, the
   * recipe form is filled, the page is drawn, and the last open tab is
   * reopened. Because expiry times move as the clock moves, the food counter
   * tab redraws itself every 60 seconds while it's open. */
  /* ---------------- Start ---------------- */
  function refreshAll() {
    loadStock(); renderStats(); renderBoard(); renderPlan(); fillBatchForm(); renderBatches(); fillWasteForm(); renderWastage(); renderRecipes();
  }
  $('#plan-date').value = today;
  $('#batch-date').value = today;
  loadStock();
  fillRecipeForm(null);
  refreshAll();
  let saved = null;
  try { saved = sessionStorage.getItem('manufacturing.tab'); } catch (e) { /* ignore */ }
  if (saved && $('#tab-' + saved)) showTab(saved);
  // Keep the counter board fresh (expiry times move)
  setInterval(() => { if ($('#tab-board').classList.contains('active')) { loadStock(); renderBoard(); } }, 60000);
})();
