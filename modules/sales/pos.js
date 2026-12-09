/*
 * Sales rules (Malingin Group), kept separate from the page so they are easy
 * to check and test. Finance and BI also load this file to read sales the
 * same way Sales does.
 * No DOM code here. Test with:  node modules/sales/pos.test.js
 */
(function (root) {
  const r2 = (n) => Math.round(n * 100) / 100;

  /** Day of week for "YYYY-MM-DD", Monday = 0 ... Sunday = 6. */
  function dowOf(date) {
    const [y, m, d] = date.split('-').map(Number);
    return (new Date(y, m - 1, d).getDay() + 6) % 7;
  }

  /** The promo that applies to a product at this date and time, or null. Biggest discount wins. */
  function activePromo(promos, productId, date, time) {
    const dow = dowOf(date);
    const ok = (promos || []).filter((p) => p.active && (p.productIds || []).includes(productId) &&
      (!p.days || !p.days.length || p.days.includes(dow)) &&
      (p.from <= p.to ? time >= p.from && time <= p.to : time >= p.from || time <= p.to));
    return ok.sort((a, b) => b.pct - a.pct)[0] || null;
  }

  /**
   * Price a cart.
   * cart: [{ productId, qty }]
   * Returns { lines: [{ productId, qty, price, discount }], subtotal, promoDiscount, seniorDiscount, total, vat }
   * Senior / PWD: a flat % off after promos (simplified; the real rule also removes VAT).
   */
  function priceCart(cart, products, promos, date, time, seniorPwd, seniorPct, vatPct) {
    const lines = cart.filter((c) => c.qty > 0).map((c) => {
      const p = products.find((x) => x.id === c.productId) || { price: 0 };
      const promo = activePromo(promos, c.productId, date, time);
      const discount = promo ? r2(c.qty * p.price * promo.pct / 100) : 0;
      return { productId: c.productId, qty: c.qty, price: p.price, discount, promo: promo ? promo.name : '' };
    });
    const subtotal = r2(lines.reduce((t, l) => t + l.qty * l.price, 0));
    const promoDiscount = r2(lines.reduce((t, l) => t + l.discount, 0));
    const afterPromo = r2(subtotal - promoDiscount);
    const vatRate = (vatPct || 12) / 100;

    let seniorDiscount = 0, vatExemptAmount = 0, total, vat;
    
    if(seniorPwd) {
      vatExemptAmount = r2(afterPromo / (1 + vatRate));
      seniorExemptAmount = r2(vatExemptAmount * (seniorPct || 20) / 100);
      total = r2(vatExemptAmount - seniorDiscount);
      vat = 0;
    } else {
      total = afterPromo;
      vat = r2(total * vatRate / (1 + vatRate));
    }
    return { lines, subtotal, promoDiscount, seniorPwd: !!seniorPwd, seniorDiscount, vatExemptAmount, total, vat};
  }

  /** Change to give back. Returns null if the cash is not enough. */
  function change(total, tendered) {
    tendered = Number(tendered) || 0;
    return tendered + 1e-9 < total ? null : r2(tendered - total);
  }

  /**
   * Summarize a list of transactions (any date range).
   * Only "Paid" counts as a sale. "Failed" is a payment attempt that did not go through.
   */
  function summarize(list) {
    const paid = list.filter((t) => t.status === 'Paid');
    const s = {
      count: paid.length,
      gross: r2(paid.reduce((t, x) => t + x.subtotal, 0)),
      discounts: r2(paid.reduce((t, x) => t + (x.promoDiscount || 0) + (x.seniorDiscount || 0), 0)),
      net: r2(paid.reduce((t, x) => t + x.total, 0)),
      failed: list.filter((t) => t.status === 'Failed').length,
      voided: list.filter((t) => t.status === 'Voided').length,
      byMethod: {}, byShift: { M: 0, A: 0, N: 0 }, byHour: Array(24).fill(0), byProduct: {}, byDate: {}
    };
    s.avg = s.count ? r2(s.net / s.count) : 0;
    s.vat = r2(paid.reduce((t, x) => t + (x.vatAmount != null ? x.vatAmount : x.total * 12 / 112), 0));
    list.forEach((t) => {
      const m = s.byMethod[t.method] = s.byMethod[t.method] || { attempts: 0, failed: 0, amount: 0 };
      if (t.status === 'Voided') return;
      m.attempts++;
      if (t.status === 'Failed') m.failed++;
    });
    paid.forEach((t) => {
      s.byMethod[t.method].amount = r2(s.byMethod[t.method].amount + t.total);
      s.byShift[t.shift] = r2((s.byShift[t.shift] || 0) + t.total);
      s.byHour[Number(t.time.slice(0, 2))] += t.total;
      s.byDate[t.date] = r2((s.byDate[t.date] || 0) + t.total);
      // Share the transaction's discounts across its lines so product totals add up to net sales
      const ratio = t.subtotal ? t.total / t.subtotal : 0;
      t.lines.forEach((l) => {
        const p = s.byProduct[l.productId] = s.byProduct[l.productId] || { qty: 0, amount: 0 };
        p.qty += l.qty;
        p.amount = r2(p.amount + l.qty * l.price * ratio);
      });
    });
    s.byHour = s.byHour.map(r2);
    return s;
  }

  const api = { dowOf, activePromo, priceCart, change, summarize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SalesPOS = api;
})(this);
