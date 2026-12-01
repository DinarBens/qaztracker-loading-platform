/* SVG-графики: столбцы с накоплением, линии, точки с нормой */
(function (G) {
  'use strict';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (v, d) => Number(v).toLocaleString('ru-RU', { maximumFractionDigits: d == null ? 0 : d });
  let tipEl = null;
  function tip(html, ev) {
    if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'tip'; document.body.appendChild(tipEl); }
    tipEl.innerHTML = html; tipEl.style.display = 'block';
    const r = tipEl.getBoundingClientRect(); let x = ev.clientX + 14, y = ev.clientY + 14;
    if (x + r.width > innerWidth - 8) x = ev.clientX - r.width - 14;
    if (y + r.height > innerHeight - 8) y = ev.clientY - r.height - 14;
    tipEl.style.left = Math.max(8, x) + 'px'; tipEl.style.top = Math.max(8, y) + 'px';
  }
  function hide() { if (tipEl) tipEl.style.display = 'none'; }
  const ros = [];
  function release() { while (ros.length) ros.pop().disconnect(); hide(); }
  const DEFS = '<defs><pattern id="hp" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="transparent"/><line x1="0" y1="0" x2="0" y2="6" style="stroke:var(--ghost);stroke-width:2"/></pattern></defs>';
  function mount(el, draw, hover, click) {
    el.innerHTML = '<svg></svg>'; const s = el.firstChild; const ctx = {};
    const run = () => { const W = el.clientWidth, H = el.clientHeight; if (!W || !H) return; s.setAttribute('viewBox', '0 0 ' + W + ' ' + H); s.innerHTML = DEFS + draw(W, H, ctx); };
    const ro = new ResizeObserver(run); ro.observe(el); ros.push(ro); run();
    if (hover) {
      s.addEventListener('pointermove', e => { const r = s.getBoundingClientRect(); const h = hover(e.clientX - r.left, e.clientY - r.top, ctx); if (h) tip(h, e); else hide(); });
      s.addEventListener('pointerleave', hide);
    }
    if (click) s.addEventListener('click', e => { const r = s.getBoundingClientRect(); click(e.clientX - r.left, e.clientY - r.top, ctx); });
    return s;
  }
  function nice(max, n) {
    if (!(max > 0)) return { step: 1, top: 1 };
    const raw = max / (n || 4), p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
    const step = (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
    return { step, top: Math.ceil(max / step - 1e-9) * step };
  }
  function topBar(x, y, w, h, r) { r = Math.min(r, w / 2, h); if (h <= 0) return ''; return 'M' + x + ',' + (y + h) + 'V' + (y + r) + 'Q' + x + ',' + y + ' ' + (x + r) + ',' + y + 'H' + (x + w - r) + 'Q' + (x + w) + ',' + y + ' ' + (x + w) + ',' + (y + r) + 'V' + (y + h) + 'Z'; }
  function yAxis(m, W, y, top, step, unit) {
    let g = '';
    for (let v = 0; v <= top + 1e-9; v += step) g += '<line class="gl" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text x="' + (m.l - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + fmt(v, step < 1 ? 1 : 0) + '</text>';
    if (unit) g += '<text x="' + (m.l - 6) + '" y="' + (m.t - 8) + '" text-anchor="end">' + esc(unit) + '</text>';
    return g;
  }
  function xLabels(cats, m, W, H, x, bw) {
    const iw = W - m.l - m.r, every = Math.max(1, Math.ceil(cats.length / (iw / (W < 520 ? 52 : 46))));
    return cats.map((c, i) => i % every ? '' : '<text x="' + (x(i) + bw / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(c) + '</text>').join('');
  }

  /* столбцы с накоплением: o = {cats, series:[{name,color,values,ghost}], top, hatch, ref:{v,label}, unit, tip(i)} */
  function bars(el, o) {
    return mount(el, (W, H, ctx) => {
      const m = { l: 48, r: 14, t: 26, b: 28 }, n = o.cats.length, iw = W - m.l - m.r, ih = H - m.t - m.b;
      const tot = o.cats.map((_, i) => o.series.reduce((s, se) => s + (se.values[i] || 0), 0));
      const { step, top } = nice(Math.max(1, ...tot, o.ref ? o.ref.v : 0) * 1.12, 4);
      const y = v => m.t + ih - v / top * ih, bw = iw / n, gap = Math.max(1, Math.min(8, bw * 0.28)), x = i => m.l + i * bw;
      let g = yAxis(m, W, y, top, step, o.unit);
      o.cats.forEach((c, i) => { if (o.hatch && o.hatch[i]) { g += '<rect x="' + (x(i) + 1) + '" y="' + m.t + '" width="' + Math.max(1, bw - 2) + '" height="' + ih + '" fill="url(#hp)" opacity=".55"/>'; if (bw > 13) g += '<text transform="translate(' + (x(i) + bw / 2 + 4) + ',' + (m.t + 4) + ') rotate(90)" class="halo">' + esc(o.hatch[i]) + '</text>'; } });
      o.cats.forEach((c, i) => {
        let acc = 0; const w = Math.max(1, bw - gap), xx = x(i) + gap / 2; const segs = o.series.filter(se => (se.values[i] || 0) > 0);
        segs.forEach((se, k) => {
          const v = se.values[i], y1 = y(acc), y2 = y(acc + v), h = Math.max(0.5, y1 - y2 - (k > 0 ? 2 : 0));
          const st = se.ghost ? 'fill:url(#hp);stroke:var(--ghost)' : 'fill:' + se.color;
          g += k === segs.length - 1 ? '<path d="' + topBar(xx, y2, w, h, 4) + '" style="' + st + '"/>' : '<rect x="' + xx + '" y="' + y2 + '" width="' + w + '" height="' + h + '" style="' + st + '"/>';
          acc += v;
        });
        if (o.top && o.top[i] != null && bw > 18) g += '<text x="' + (xx + w / 2) + '" y="' + (y(acc) - 6) + '" text-anchor="middle" class="lab halo">' + esc(o.top[i]) + '</text>';
      });
      if (o.ref) { const yy = y(o.ref.v); g += '<line class="ref" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + yy + '" y2="' + yy + '"/><text x="' + (W - m.r) + '" y="' + (yy - 6) + '" text-anchor="end" class="halo">' + esc(o.ref.label) + '</text>'; }
      g += '<line class="ax" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + y(0) + '" y2="' + y(0) + '"/>' + xLabels(o.cats, m, W, H, x, bw);
      Object.assign(ctx, { m, bw, n });
      return g;
    }, (px, py, ctx) => { const i = Math.floor((px - ctx.m.l) / ctx.bw); return i >= 0 && i < ctx.n && o.tip ? o.tip(i) : null; });
  }

  /* линии: o = {cats, series:[{name,color,values,area,dash}], ref, unit, tip(i)} */
  function lines(el, o) {
    return mount(el, (W, H, ctx) => {
      const m = { l: 48, r: W < 520 ? 14 : 92, t: 26, b: 28 }, n = o.cats.length, iw = W - m.l - m.r, ih = H - m.t - m.b;
      const all = o.series.flatMap(s => s.values.filter(v => v != null));
      const { step, top } = nice(Math.max(1, ...all, o.ref ? o.ref.v : 0) * 1.1, 4);
      const y = v => m.t + ih - v / top * ih, bw = iw / n, x = i => m.l + i * bw;
      let g = yAxis(m, W, y, top, step, o.unit);
      if (o.ref) { const yy = y(o.ref.v); g += '<line class="ref" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + yy + '" y2="' + yy + '"/><text x="' + (m.l + 4) + '" y="' + (yy - 6) + '" class="halo">' + esc(o.ref.label) + '</text>'; }
      o.series.forEach(se => {
        let d = '', a = '', pen = false, lastI = -1, firstI = -1;
        se.values.forEach((v, i) => { if (v == null) { pen = false; return; } const px = x(i) + bw / 2, py = y(v); d += (pen ? 'L' : 'M') + px + ',' + py; pen = true; if (firstI < 0) firstI = i; lastI = i; });
        if (se.area && firstI >= 0) { a = d + 'L' + (x(lastI) + bw / 2) + ',' + y(0) + 'L' + (x(firstI) + bw / 2) + ',' + y(0) + 'Z'; g += '<path d="' + a + '" style="fill:' + se.color + ';opacity:.13"/>'; }
        g += '<path d="' + d + '" style="fill:none;stroke:' + se.color + ';stroke-width:2' + (se.dash ? ';stroke-dasharray:5 4' : '') + '"/>';
        if (n <= 36) se.values.forEach((v, i) => { if (v != null) g += '<circle cx="' + (x(i) + bw / 2) + '" cy="' + y(v) + '" r="3.5" style="fill:' + se.color + ';stroke:var(--panel);stroke-width:2"/>'; });
        if (lastI >= 0 && W >= 520) g += '<text x="' + (x(lastI) + bw / 2 + 8) + '" y="' + (y(se.values[lastI]) + 4) + '" class="lab halo">' + esc(se.name) + '</text>';
      });
      g += '<line class="ax" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + y(0) + '" y2="' + y(0) + '"/>' + xLabels(o.cats, m, W, H, x, bw);
      Object.assign(ctx, { m, bw, n, y, top, H });
      return g;
    }, (px, py, ctx) => { const i = Math.floor((px - ctx.m.l) / ctx.bw); return i >= 0 && i < ctx.n && o.tip ? o.tip(i) : null; });
  }

  /* точки по рейсам с коридором нормы: o = {items:[{v, flag}], band:[lo,hi], unit, tip(i), click(i)} */
  function dots(el, o) {
    return mount(el, (W, H, ctx) => {
      const m = { l: 48, r: 14, t: 22, b: 24 }, n = o.items.length, iw = W - m.l - m.r, ih = H - m.t - m.b;
      const { step, top } = nice(Math.max(1, o.band[1], ...o.items.map(i => i.v)) * 1.08, 4);
      const y = v => m.t + ih - Math.min(v, top) / top * ih, bw = iw / Math.max(1, n), x = i => m.l + i * bw + bw / 2;
      let g = '<rect class="band-n" x="' + m.l + '" width="' + iw + '" y="' + y(o.band[1]) + '" height="' + (y(o.band[0]) - y(o.band[1])) + '"/>' + yAxis(m, W, y, top, step, o.unit);
      g += '<text x="' + (W - m.r) + '" y="' + (y(o.band[1]) - 5) + '" text-anchor="end" class="halo">норма ' + fmt(o.band[0]) + '–' + fmt(o.band[1]) + '</text>';
      const r = n > 200 ? 2.5 : n > 80 ? 3.5 : 4.5;
      o.items.forEach((it, i) => { g += '<circle cx="' + x(i) + '" cy="' + y(it.v) + '" r="' + (it.flag ? r + 1 : r) + '" style="fill:' + (it.flag ? 'var(--acc)' : 'var(--s1)') + ';stroke:var(--panel);stroke-width:1.5"/>'; });
      g += '<line class="ax" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + y(0) + '" y2="' + y(0) + '"/>';
      const every = Math.max(1, Math.ceil(n / (iw / 56)));
      o.items.forEach((it, i) => { if (!(i % every) && it.label) g += '<text x="' + x(i) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(it.label) + '</text>'; });
      Object.assign(ctx, { m, bw, n });
      return g;
    }, (px, py, ctx) => { const i = Math.floor((px - ctx.m.l) / ctx.bw); return i >= 0 && i < ctx.n ? o.tip(i) : null; },
    (px, py, ctx) => { const i = Math.floor((px - ctx.m.l) / ctx.bw); if (i >= 0 && i < ctx.n && o.click) o.click(i); });
  }

  G.QTC = { bars, lines, dots, release, tip, hide, esc, fmt };
})(window);
