/*
 * Tiny chart helpers for the BI dashboard (Galing-galing Group).
 * Plain SVG, no library, so the site still works offline and on file://.
 *
 *   BICharts.bars(el, rows, opts)       vertical bars, one series
 *       rows: [{ label, value, tip, flag }]   flag = highlighted bar (e.g. rain day)
 *       opts: { height, target, targetLabel, format, color }
 *   BICharts.stack(el, parts, opts)     one 100% bar split into parts, with a legend
 *       parts: [{ label, value, color }]
 *
 * Colors: brand green / orange / blue / red, checked for color-blind separation.
 */
(function (root) {
  const COLORS = ['#007a4d', '#f58220', '#3b6fd8', '#c8102e'];
  const NS = 'http://www.w3.org/2000/svg';
  let tip;

  function tooltip() {
    if (tip) return tip;
    tip = document.createElement('div');
    tip.className = 'bi-tip';
    document.body.appendChild(tip);
    return tip;
  }
  function showTip(ev, html) {
    const t = tooltip();
    t.innerHTML = html; t.style.display = 'block';
    const x = Math.min(ev.clientX + 14, window.innerWidth - t.offsetWidth - 8);
    t.style.left = x + 'px'; t.style.top = (ev.clientY + 14) + 'px';
  }
  function hideTip() { if (tip) tip.style.display = 'none'; }

  function niceMax(v) {
    if (v <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
  }
  function el(name, attrs) {
    const e = document.createElementNS(NS, name);
    Object.keys(attrs || {}).forEach((k) => e.setAttribute(k, attrs[k]));
    return e;
  }

  function bars(host, rows, opts) {
    opts = opts || {};
    const fmt = opts.format || ((v) => String(Math.round(v)));
    const W = Math.max(320, host.clientWidth || 600), H = opts.height || 220;
    const m = { t: 14, r: 10, b: 34, l: 56 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const max = niceMax(Math.max.apply(null, rows.map((r) => r.value).concat([opts.target || 0, 0])));
    const svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', height: H, role: 'img', 'aria-label': opts.label || 'Bar chart' });
    // grid + y labels (recessive)
    for (let i = 0; i <= 4; i++) {
      const y = m.t + ih - ih * i / 4;
      svg.appendChild(el('line', { x1: m.l, x2: W - m.r, y1: y, y2: y, stroke: '#ece6d3', 'stroke-width': 1 }));
      const t = el('text', { x: m.l - 6, y: y + 4, 'text-anchor': 'end', class: 'bi-axis' });
      t.textContent = fmt(max * i / 4); svg.appendChild(t);
    }
    const step = iw / Math.max(1, rows.length), bw = Math.max(4, Math.min(42, step - 4));
    const every = Math.ceil(rows.length / Math.floor(iw / 44));
    rows.forEach((r, i) => {
      const x = m.l + step * i + (step - bw) / 2, h = ih * (r.value / max), y = m.t + ih - h;
      const color = r.flag ? '#f58220' : (opts.color || COLORS[0]);
      // rounded top, square bottom on the baseline
      const rad = Math.min(4, bw / 2, h);
      const d = 'M' + x + ',' + (m.t + ih) + 'V' + (y + rad) + 'Q' + x + ',' + y + ' ' + (x + rad) + ',' + y + 'H' + (x + bw - rad) + 'Q' + (x + bw) + ',' + y + ' ' + (x + bw) + ',' + (y + rad) + 'V' + (m.t + ih) + 'Z';
      if (h > 0) svg.appendChild(el('path', { d, fill: color }));
      // bigger invisible hit area
      const hit = el('rect', { x: m.l + step * i, y: m.t, width: step, height: ih, fill: 'transparent' });
      hit.addEventListener('mousemove', (ev) => showTip(ev, r.tip || (r.label + ': ' + fmt(r.value))));
      hit.addEventListener('mouseleave', hideTip);
      svg.appendChild(hit);
      if (i % every === 0) {
        const t = el('text', { x: x + bw / 2, y: H - m.b + 16, 'text-anchor': 'middle', class: 'bi-axis' });
        t.textContent = r.label; svg.appendChild(t);
      }
    });
    if (opts.target) {
      const y = m.t + ih - ih * (opts.target / max);
      svg.appendChild(el('line', { x1: m.l, x2: W - m.r, y1: y, y2: y, stroke: '#c8102e', 'stroke-width': 2, 'stroke-dasharray': '6 4' }));
      const t = el('text', { x: W - m.r, y: y - 6, 'text-anchor': 'end', class: 'bi-axis bi-target' });
      t.textContent = opts.targetLabel || 'Target'; svg.appendChild(t);
    }
    host.innerHTML = ''; host.appendChild(svg);
  }

  function stack(host, parts, opts) {
    opts = opts || {};
    const fmt = opts.format || ((v) => String(v));
    const total = parts.reduce((t, p) => t + p.value, 0) || 1;
    host.innerHTML = '<div class="bi-stack">' + parts.map((p, i) => {
      const pct = p.value / total * 100;
      return '<span style="width:' + pct + '%;background:' + (p.color || COLORS[i % COLORS.length]) + '" data-i="' + i + '"></span>';
    }).join('') + '</div><div class="bi-legend">' + parts.map((p, i) =>
      '<span><i style="background:' + (p.color || COLORS[i % COLORS.length]) + '"></i>' + p.label + ' <strong>' + Math.round(p.value / total * 100) + '%</strong> <span class="muted">' + fmt(p.value) + '</span></span>').join('') + '</div>';
    host.querySelectorAll('.bi-stack span').forEach((s) => {
      const p = parts[s.dataset.i];
      s.addEventListener('mousemove', (ev) => showTip(ev, p.label + ': ' + fmt(p.value) + ' (' + Math.round(p.value / total * 100) + '%)'));
      s.addEventListener('mouseleave', hideTip);
    });
  }

  root.BICharts = { bars, stack, COLORS };
})(this);
