/* Камера (демо-сцена по данным смены), лента смены на canvas, схема маршрута */
(function (G) {
  'use strict';
  const Q = G.QT;

  function findCycle(day, t) {
    const c = day.cycles; let lo = 0, hi = c.length - 1, a = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (c[mid].t0 <= t) { a = mid; lo = mid + 1; } else hi = mid - 1; }
    if (a < 0) return { c: null, i: -1 };
    return { c: t < c[a].t0 + c[a].d ? c[a] : null, i: a };
  }
  function stateAt(site, day, trips, t) {
    const fc = findCycle(day, t); let phase = -1, prog = 0;
    if (fc.c) { let e = t - fc.c.t0; const seg = [fc.c.ph[0], fc.c.ph[1], fc.c.ph[2], fc.c.dl]; for (let k = 0; k < 4; k++) { if (e < seg[k] || k === 3) { phase = k; prog = seg[k] ? Math.min(1, Math.max(0, e / seg[k])) : 1; break; } e -= seg[k]; } }
    const trip = trips.find(x => t >= x.arrive && t < x.end) || null;
    let loaded = 0;
    if (trip) for (let j = fc.i; j >= 0; j--) { const c = day.cycles[j]; if (c.t0 < trip.loadStart) break; if (c.type === 'truck' && c.t0 + c.ph[0] + c.ph[1] + c.ph[2] <= t) loaded++; }
    if (trip && t >= trip.loadEnd) loaded = trip.fact;
    const idle = day.idles.find(i => t >= i.from && t < i.to), off = day.offline.find(i => t >= i.from && t < i.to), brk = site.breaks.find(b => t >= b.from && t < b.to);
    const last = trips.filter(x => x.end <= t).pop() || null;
    return { cyc: fc.c, phase, prog, trip, loaded, idle, off, brk, last };
  }

  const ease = p => p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
  const lerp = (a, b, p) => a + (b - a) * p;
  function bez(p0, p1, p2, s) { return [lerp(lerp(p0[0], p1[0], s), lerp(p1[0], p2[0], s), s), lerp(lerp(p0[1], p1[1], s), lerp(p1[1], p2[1], s), s)]; }

  function box(x, a, b, w, h, col, label) {
    x.strokeStyle = col; x.lineWidth = 3; x.strokeRect(a, b, w, h);
    x.font = '600 22px "Red Hat Text",sans-serif'; const tw = x.measureText(label).width + 14;
    const ly = b - 30 < 4 ? b + 2 : b - 30; x.fillStyle = col; x.fillRect(a - 1.5, ly, tw, 28); x.fillStyle = '#fff'; x.fillText(label, a + 6, ly + 20);
  }
  function roll(x, cx, cy, r) { x.fillStyle = '#7b3f2a'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.strokeStyle = '#c98a5f'; x.lineWidth = 2; for (let k = 1; k <= 3; k++) { x.beginPath(); x.arc(cx, cy, r * k / 4, 0, 7); x.stroke(); } }

  function drawFactory(x, site, S, t, o) {
    x.fillStyle = '#3a4150'; x.fillRect(0, 0, 1600, 900);
    const g = x.createLinearGradient(0, 0, 0, 720); g.addColorStop(0, '#2a303c'); g.addColorStop(1, '#4b5263'); x.fillStyle = g; x.fillRect(0, 0, 1600, 720);
    x.fillStyle = '#5b6170'; x.fillRect(0, 720, 1600, 180);
    for (let i = 0; i < 9; i++) { x.fillStyle = 'rgba(255,255,255,.05)'; x.fillRect(i * 190, 0, 6, 720); }
    x.fillStyle = '#6b4a2b'; x.fillRect(40, 300, 330, 14); x.fillRect(40, 500, 330, 14); x.fillRect(40, 700, 330, 14); x.fillRect(40, 300, 12, 420); x.fillRect(358, 300, 12, 420);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) roll(x, 90 + c * 78, 270 + r * 200, 34);
    // машина
    let dx = 2000;
    if (S.trip) { const tr = S.trip; if (t < tr.loadStart) dx = 700 * (1 - ease((t - tr.arrive) / Math.max(1, tr.loadStart - tr.arrive))); else if (t > tr.loadEnd) dx = 700 * ease((t - tr.loadEnd) / Math.max(1, tr.end - tr.loadEnd)); else dx = 0; }
    if (dx < 1600) {
      x.save(); x.translate(dx, 0);
      x.fillStyle = '#d7dbe3'; x.fillRect(930, 250, 600, 360); x.fillStyle = '#20242c'; x.fillRect(944, 266, 572, 328);
      const n = Math.min(S.loaded, 60); for (let k = 0; k < n; k++) roll(x, 1490 - (k % 15) * 37, 570 - Math.floor(k / 15) * 74, 30);
      x.fillStyle = '#2b2f37'; x.fillRect(930, 610, 640, 40); x.fillStyle = '#111'; for (const wx of [1010, 1110, 1430, 1520]) { x.beginPath(); x.arc(wx, 668, 50, 0, 7); x.fill(); }
      x.fillStyle = '#fff'; x.fillRect(944, 618, 120, 30); x.fillStyle = '#111'; x.font = '700 20px sans-serif'; x.fillText((S.trip || S.last || {}).plate || '', 950, 641);
      x.restore();
    }
    // арка QAZTRACKER
    x.fillStyle = '#c9ced8'; x.fillRect(760, 180, 22, 540); x.fillRect(890, 180, 22, 540); x.fillRect(740, 164, 192, 26);
    x.fillStyle = '#0b1f4b'; x.fillRect(790, 190, 30, 22); x.fillRect(852, 190, 30, 22);
    // погрузчик
    const c = S.cyc; let fx = 440, carry = false, ry = 560;
    if (c && !S.idle) {
      const p = ease(S.prog), back = c.type === 'other';
      const A = back ? 860 : 430, B = back ? 430 : 860;
      if (S.phase === 0) { fx = A; carry = c.type !== 'empty' && S.prog > .35; ry = lerp(600, 560, p); }
      else if (S.phase === 1) { fx = lerp(A, B, p); carry = c.type !== 'empty'; }
      else if (S.phase === 2) { fx = B + (back ? -30 : 40) * Math.sin(p * Math.PI); carry = c.type !== 'empty' && S.prog < .7; }
      else { fx = lerp(B, A, p); }
      if (S.phase === 1 && !back && c.type !== 'empty' && Math.abs(fx - 836) < 60) { x.fillStyle = 'rgba(80,200,255,.22)'; x.fillRect(782, 200, 108, 520); }
    }
    x.fillStyle = '#f2b705'; x.fillRect(fx - 90, 580, 150, 90); x.fillStyle = '#1b1f27'; x.fillRect(fx - 60, 520, 70, 64); x.fillStyle = '#f2b705'; x.fillRect(fx + 60, 470, 14, 200); x.fillRect(fx + 74, 650, 60, 10);
    x.fillStyle = '#111'; x.beginPath(); x.arc(fx - 50, 680, 30, 0, 7); x.arc(fx + 40, 680, 30, 0, 7); x.fill();
    if (carry) roll(x, fx + 110, ry + 50, 40);
    if (o.ai) {
      if (S.trip && dx < 400) box(x, 930 + dx, 250, 600, 400, '#1e88e5', site.ai.truck + ' ' + Math.round(96 + (S.trip.no % 4)) + '%');
      if (S.trip && dx < 400) box(x, 940 + dx, 614, 128, 38, '#ffffff', S.trip.plate);
      if (c && !S.idle) {
        if (carry) box(x, fx + 64, ry + 4, 92, 92, c.type === 'other' ? '#f47230' : '#18b46b', (c.type === 'other' ? site.ai.other : site.ai.unit) + ' ' + Math.round(c.conf * 100) + '%');
        else if (c.type === 'empty' && S.phase <= 2) box(x, fx - 96, 460, 240, 250, '#e0115f', site.ai.empty + ' ' + Math.round(c.conf * 100) + '%');
      }
    }
  }

  function drawQuarry(x, site, S, t, o) {
    const hh = (t / 3600) % 24, night = hh < 6 || hh >= 19.5;
    const g = x.createLinearGradient(0, 0, 0, 720); g.addColorStop(0, night ? '#08132b' : '#8fbde4'); g.addColorStop(1, night ? '#1b2a47' : '#e6edf2'); x.fillStyle = g; x.fillRect(0, 0, 1600, 720);
    x.fillStyle = night ? '#2a2620' : '#b49a74'; x.beginPath(); x.moveTo(0, 330); x.lineTo(500, 300); x.lineTo(1100, 340); x.lineTo(1600, 310); x.lineTo(1600, 720); x.lineTo(0, 720); x.fill();
    x.fillStyle = night ? '#3b3329' : '#9c7a55'; x.fillRect(0, 720, 1600, 180);
    x.fillStyle = night ? '#4a3d2e' : '#a8845a'; x.beginPath(); x.moveTo(0, 900); x.lineTo(0, 430); x.lineTo(140, 400); x.lineTo(280, 500); x.lineTo(360, 720); x.lineTo(360, 900); x.fill();
    // самосвал
    let dx = 2000; const tr = S.trip;
    if (tr) { if (t < tr.loadStart) dx = 700 * (1 - ease((t - tr.arrive) / Math.max(1, tr.loadStart - tr.arrive))); else if (t > tr.loadEnd) dx = 700 * ease((t - tr.loadEnd) / Math.max(1, tr.end - tr.loadEnd)); else dx = 0; }
    if (dx < 1600) {
      x.save(); x.translate(dx, 0);
      x.fillStyle = '#c63b2b'; x.beginPath(); x.moveTo(960, 430); x.lineTo(1380, 420); x.lineTo(1370, 590); x.lineTo(990, 590); x.fill();
      const f = tr ? Math.min(1.1, S.loaded / Math.max(1, tr.plan)) : 0;
      if (f > 0) { x.fillStyle = '#8a6a48'; x.beginPath(); x.moveTo(985, 580); x.lineTo(985, 580 - 140 * f); x.quadraticCurveTo(1170, 580 - 190 * f, 1360, 580 - 140 * f); x.lineTo(1360, 580); x.fill(); }
      x.fillStyle = '#e8e8e8'; x.fillRect(1390, 380, 170, 220); x.fillStyle = '#7fb3d9'; x.fillRect(1450, 400, 90, 80);
      x.fillStyle = '#2b2f37'; x.fillRect(960, 590, 610, 34); x.fillStyle = '#111'; for (const wx of [1040, 1250, 1335, 1500]) { x.beginPath(); x.arc(wx, 668, 52, 0, 7); x.fill(); }
      x.fillStyle = '#fff'; x.fillRect(966, 598, 120, 26); x.fillStyle = '#111'; x.font = '700 19px sans-serif'; x.fillText((tr || {}).plate || '', 971, 619);
      x.restore();
    }
    // экскаватор
    x.fillStyle = '#2b2b2b'; x.beginPath(); x.roundRect(400, 650, 330, 70, 34); x.fill();
    x.fillStyle = '#f2b705'; x.fillRect(430, 540, 270, 112); x.fillStyle = '#333'; x.fillRect(420, 600, 60, 52);
    const c = S.cyc, P = [600, 560], DIG = [270, 640], UP = [420, 250], DUMP = [1160, 380], SPOIL = [110, 330];
    let E = [330, 560], ang = 0.2, full = false;
    if (c && !S.idle) {
      const p = ease(S.prog), tgt = c.type === 'other' ? SPOIL : DUMP, mid = c.type === 'other' ? [250, 180] : UP;
      if (S.phase === 0) { E = [lerp(330, DIG[0], p), lerp(560, DIG[1], Math.sin(p * Math.PI) * 0.6 + p * 0.4)]; ang = lerp(0.3, -0.6, p); full = c.type !== 'empty' && p > .6; }
      else if (S.phase === 1) { E = bez(DIG, mid, tgt, p); ang = -0.6; full = c.type !== 'empty'; }
      else if (S.phase === 2) { E = tgt; ang = lerp(-0.6, 1.4, p); full = c.type !== 'empty' && p < .5; if (c.type !== 'empty' && p > .25 && p < .9) { x.fillStyle = '#8a6a48'; for (let k = 0; k < 14; k++) { const yy = tgt[1] + 40 + ((k * 37 + p * 300) % 160); x.beginPath(); x.arc(tgt[0] + (k % 5) * 14 - 30, yy, 7, 0, 7); x.fill(); } } }
      else { E = bez(tgt, UP, [330, 560], p); ang = lerp(1.4, 0.3, p); }
    }
    x.fillStyle = '#1d2a38'; x.fillRect(E[0] > 600 ? 600 : 470, 548, 90, 60);
    const L1 = 360, L2 = 300, dx2 = E[0] - P[0], dy2 = E[1] - P[1], d = Math.min(L1 + L2 - 1, Math.max(70, Math.hypot(dx2, dy2)));
    const a0 = Math.atan2(dy2, dx2), a1 = Math.acos((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)), side = dx2 >= 0 ? -1 : 1;
    const El = [P[0] + L1 * Math.cos(a0 + side * a1), P[1] + L1 * Math.sin(a0 + side * a1)], Wr = [P[0] + d * Math.cos(a0), P[1] + d * Math.sin(a0)];
    x.lineCap = 'round'; x.strokeStyle = '#e0a800'; x.lineWidth = 40; x.beginPath(); x.moveTo(P[0], P[1]); x.lineTo(El[0], El[1]); x.stroke(); x.lineWidth = 28; x.beginPath(); x.moveTo(El[0], El[1]); x.lineTo(Wr[0], Wr[1]); x.stroke();
    x.save(); x.translate(Wr[0], Wr[1]); x.rotate(ang); x.fillStyle = '#4a4a4a'; x.beginPath(); x.moveTo(-10, -10); x.lineTo(70, -10); x.lineTo(80, 50); x.quadraticCurveTo(30, 80, -10, 50); x.fill();
    if (full) { x.fillStyle = '#8a6a48'; x.beginPath(); x.ellipse(35, -12, 46, 22, 0, 0, 7); x.fill(); }
    x.restore();
    if (o.ai) {
      if (tr && dx < 400) box(x, 955 + dx, 380, 620, 345, '#1e88e5', site.ai.truck + ' ' + Math.round(95 + (tr.no % 4)) + '%');
      if (tr && dx < 400) box(x, 962 + dx, 594, 128, 34, '#ffffff', tr.plate);
      if (c && !S.idle && S.phase <= 2) {
        const col = c.type === 'empty' ? '#e0115f' : c.type === 'other' ? '#f47230' : '#18b46b';
        const lab = c.type === 'empty' ? site.ai.empty : c.type === 'other' ? site.ai.other : full ? site.ai.unit : 'Разгрузка в машину';
        box(x, Wr[0] - 40, Wr[1] - 60, 160, 150, col, lab + ' ' + Math.round(c.conf * 100) + '%');
      }
    }
  }

  function render(cv, site, day, trips, t, o) {
    const dpr = Math.min(2, G.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return;
    if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const x = cv.getContext('2d'); x.setTransform(cv.width / 1600, 0, 0, cv.height / 900, 0, 0);
    const S = stateAt(site, day, trips, t);
    if (S.off) { x.fillStyle = '#16191f'; x.fillRect(0, 0, 1600, 900); for (let k = 0; k < 500; k++) { x.fillStyle = 'rgba(255,255,255,' + (Math.random() * .25) + ')'; x.fillRect(Math.random() * 1600, Math.random() * 900, 4, 4); } x.fillStyle = '#fff'; x.font = '700 54px "Red Hat Display",sans-serif'; x.fillText('Нет сигнала с камеры', 470, 470); }
    else (site.kind === 'items' ? drawFactory : drawQuarry)(x, site, S, t, o);
    const vg = x.createRadialGradient(800, 450, 300, 800, 450, 980); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.45)'); x.fillStyle = vg; x.fillRect(0, 0, 1600, 900);
    x.fillStyle = '#fff'; x.shadowColor = 'rgba(0,0,0,.8)'; x.shadowBlur = 6; x.font = '600 30px ui-monospace,Menlo,Consolas,monospace';
    x.fillText(o.date + ' ' + Q.fmtTS(t), 36, 60);
    if (site.gps) x.fillText('GPS ' + (site.geo[0] + (o.pointIdx || 0) * 0.004).toFixed(5) + ', ' + site.geo[1].toFixed(5), 36, 100);
    x.textAlign = 'right'; x.fillText(o.cam, 1564, 60); x.textAlign = 'left';
    if (o.live) { x.fillStyle = (Math.floor(Date.now() / 600) % 2) ? '#ff3b3b' : '#8a1f1f'; x.beginPath(); x.arc(1544, 96, 11, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = '700 24px sans-serif'; x.textAlign = 'right'; x.fillText('LIVE', 1522, 105); x.textAlign = 'left'; }
    x.shadowBlur = 0;
    const tr = S.trip, msg = S.off ? null : S.brk ? S.brk.name : S.idle ? 'Простой' : !tr ? 'Ожидание машины' : null;
    x.fillStyle = 'rgba(6,12,28,.78)'; x.fillRect(28, 742, 700, 130);
    x.fillStyle = '#fff'; x.font = '600 28px "Red Hat Text",sans-serif';
    if (tr) {
      x.fillText((site.kind === 'items' ? 'Накладная №' + tr.invoice + ' · ' : '') + tr.model + ' · ' + tr.plate, 48, 784);
      x.font = '700 38px "Red Hat Display",sans-serif'; x.fillText('Погружено ' + S.loaded + ' из ' + tr.plan + ' ' + Q.plural(tr.plan, site.unit), 48, 832);
      x.fillStyle = 'rgba(255,255,255,.2)'; x.fillRect(48, 848, 660, 10); x.fillStyle = S.loaded > tr.plan ? '#ff4f8f' : '#4fc3ff'; x.fillRect(48, 848, 660 * Math.min(1, S.loaded / Math.max(1, tr.plan)), 10);
    } else if (msg) { x.font = '700 40px "Red Hat Display",sans-serif'; x.fillText(msg, 48, 815); }
    return S;
  }

  /* лента смены */
  function timeline(host, o) {
    const ROW = 34, TR = 30, AX = 24, GAP = 10;
    const rows = o.days.length, H = AX + rows * (ROW + TR + GAP) + 4;
    const span = o.w[1] - o.w[0];
    host.innerHTML = '<div class="tl"><div class="tl-l"><div style="height:' + AX + 'px"></div>' + o.days.map(d => '<div class="pt" style="height:' + ROW + 'px">' + QTC.esc(o.name(d)) + '</div><div style="height:' + TR + 'px">Машины</div><div style="height:' + GAP + 'px"></div>').join('') + '</div><div class="tl-s"><div class="tl-i"><canvas></canvas></div></div></div>';
    const sc = host.querySelector('.tl-s'), inner = host.querySelector('.tl-i'), cv = host.querySelector('canvas');
    const colors = o.colors();
    let pps = 1;
    function layout() { const vw = sc.clientWidth || 600; pps = vw / span * Math.pow(2, o.zoom()); inner.style.width = Math.max(vw, span * pps) + 'px'; inner.style.height = H + 'px'; }
    function draw() {
      const vw = sc.clientWidth, dpr = Math.min(2, G.devicePixelRatio || 1); if (!vw) return;
      cv.style.width = vw + 'px'; cv.style.height = H + 'px'; cv.width = vw * dpr; cv.height = H * dpr;
      const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, vw, H);
      const off = sc.scrollLeft, t0 = o.w[0] + off / pps, t1 = t0 + vw / pps, X = t => (t - o.w[0]) * pps - off;
      const stepH = pps * 3600 > 240 ? 900 : pps * 3600 > 110 ? 1800 : pps * 3600 > 50 ? 3600 : 7200;
      x.font = '13px "Red Hat Text",sans-serif';
      for (let s = Math.ceil(t0 / stepH) * stepH; s <= t1; s += stepH) { const px = X(s); x.fillStyle = colors.grid; x.fillRect(px, AX, 1, H - AX); x.fillStyle = colors.ink2; x.fillText(Q.fmtT(s), px + 4, 16); }
      for (const b of o.site.breaks) { if (b.to < t0 || b.from > t1) continue; const a = X(b.from), w = (b.to - b.from) * pps; x.save(); x.beginPath(); x.rect(a, AX, w, H - AX); x.clip(); x.strokeStyle = colors.ghost; x.lineWidth = 1.5; for (let k = -H; k < w + H; k += 7) { x.beginPath(); x.moveTo(a + k, AX); x.lineTo(a + k + H, H); x.stroke(); } x.restore(); if (w > 60) { x.fillStyle = colors.ink2; x.fillText(b.name, a + 4, AX + 14); } }
      o.days.forEach((d, r) => {
        const y = AX + r * (ROW + TR + GAP), yt = y + ROW + 2;
        for (const c of d.cycles) { if (c.t0 + c.d < t0 || c.t0 > t1) continue; x.fillStyle = c.type === 'truck' ? colors.s1 : c.type === 'other' ? colors.s2 : colors.s3; x.fillRect(X(c.t0), y + 4, Math.max(1, c.d * pps - (c.d * pps > 4 ? 1 : 0)), ROW - 8); }
        for (const i of d.idles) { if (i.to < t0 || i.from > t1) continue; const a = X(i.from), w = (i.to - i.from) * pps; x.fillStyle = colors.s4; x.fillRect(a, y + 4, w, ROW - 8); if (w > 70) { x.fillStyle = '#fff'; x.fillText('Простой', a + 5, y + 22); } }
        for (const f of d.offline) { const a = X(f.from), w = (f.to - f.from) * pps; x.fillStyle = colors.ink2; x.fillRect(a, y + 4, w, ROW - 8); if (w > 80) { x.fillStyle = colors.bg; x.fillText('Нет связи', a + 5, y + 22); } }
        for (const wt of d.waits) { if (wt.to < t0 || wt.from > t1) continue; const a = X(wt.from), w = (wt.to - wt.from) * pps; x.fillStyle = colors.wait; x.fillRect(a, yt + 3, Math.max(1, w - 1), TR - 6); if (w > 120) { x.fillStyle = colors.ink2; x.fillText('Ожидание машины', a + 6, yt + 20); } }
        for (const tr of o.trips(d)) {
          if (tr.end < t0 || tr.arrive > t1) continue; const a = X(tr.arrive), w = Math.max(2, (tr.end - tr.arrive) * pps - 2);
          x.fillStyle = tr.status === 'ok' ? colors.s1 : tr.status === 'under' ? colors.s2 : colors.s4; x.fillRect(a, yt + 2, w, TR - 4);
          if (tr.manual) { x.strokeStyle = colors.ink; x.setLineDash([4, 3]); x.strokeRect(a + .5, yt + 2.5, w - 1, TR - 5); x.setLineDash([]); }
          if (o.sel().includes(tr.id)) { x.strokeStyle = colors.ink; x.lineWidth = 3; x.strokeRect(a - 1, yt, w + 2, TR); x.lineWidth = 1; }
          if (w > 74) { x.fillStyle = '#fff'; x.fillText(tr.plate.slice(0, 7) + (w > 130 ? ' · ' + tr.fact + '/' + tr.plan : ''), a + 5, yt + 19); }
        }
      });
      const ph = o.playhead(); if (ph != null && ph >= t0 && ph <= t1) { x.fillStyle = colors.acc; x.fillRect(X(ph) - 1, 0, 2, H); x.beginPath(); x.arc(X(ph), AX - 4, 5, 0, 7); x.fill(); }
    }
    function hit(ev) {
      const r = cv.getBoundingClientRect(), px = ev.clientX - r.left, py = ev.clientY - r.top, t = o.w[0] + (px + sc.scrollLeft) / pps;
      const k = Math.floor((py - AX) / (ROW + TR + GAP)); if (k < 0 || k >= rows) return { t };
      const d = o.days[k], yy = py - AX - k * (ROW + TR + GAP);
      if (yy > ROW) { const tr = o.trips(d).find(z => t >= z.arrive && t <= z.end); return { t, d, tr, row: 'trip' }; }
      const c = d.cycles.find(z => t >= z.t0 && t < z.t0 + z.d), i = d.idles.find(z => t >= z.from && t < z.to);
      return { t, d, c, i, row: 'work' };
    }
    cv.addEventListener('click', ev => o.onClick(hit(ev), ev));
    cv.addEventListener('pointermove', ev => { const h = hit(ev); const html = o.tipFor(h); if (html) QTC.tip(html, ev); else QTC.hide(); });
    cv.addEventListener('pointerleave', () => QTC.hide());
    sc.addEventListener('scroll', () => requestAnimationFrame(draw));
    const ro = new ResizeObserver(() => { layout(); draw(); }); ro.observe(sc);
    layout(); draw();
    return { redraw: draw, relayout: () => { layout(); draw(); }, ro, scrollTo: t => { sc.scrollLeft = Math.max(0, (t - o.w[0]) * pps - sc.clientWidth / 2); draw(); } };
  }

  /* схема: карьер или территория завода */
  function mapSvg(site, S, t, pointIdx) {
    const esc = QTC.esc; let tr = S.trip, p = 0, moving = false;
    if (!tr && S.last) { tr = S.last; p = (t - tr.end) / 900; moving = p >= 0 && p < 1; }
    if (site.kind === 'buckets') {
      const path = 'M120,300 C200,250 260,250 330,210 S470,140 560,120';
      let truck = '';
      if (tr) { const q = moving ? p : 0; truck = '<g><circle r="9" style="fill:var(--s2);stroke:#fff;stroke-width:3"><animateMotion dur="1s" fill="freeze" keyPoints="' + q.toFixed(3) + ';' + q.toFixed(3) + '" keyTimes="0;1" calcMode="linear" path="' + path + '"/></circle></g>'; }
      return '<svg viewBox="0 0 640 400" preserveAspectRatio="xMidYMid meet"><rect width="640" height="400" style="fill:var(--soft)"/>' +
        [150, 115, 82, 52].map((r, k) => '<ellipse cx="170" cy="300" rx="' + (r * 1.5) + '" ry="' + r + '" style="fill:none;stroke:var(--axis);stroke-width:' + (k ? 1 : 2) + '"/>').join('') +
        '<path d="' + path + '" style="fill:none;stroke:var(--s1);stroke-width:4;stroke-dasharray:2 7;stroke-linecap:round"/>' +
        '<rect x="540" y="96" width="70" height="44" rx="6" style="fill:var(--panel);stroke:var(--axis)"/><text x="575" y="123" text-anchor="middle" style="font:600 13px sans-serif;fill:var(--ink)">' + esc(site.dest) + '</text>' +
        '<circle cx="' + (120 + pointIdx * 40) + '" cy="' + (300 - pointIdx * 30) + '" r="10" style="fill:var(--s6);stroke:#fff;stroke-width:3"/><text x="' + (138 + pointIdx * 40) + '" y="' + (322 - pointIdx * 30) + '" style="font:600 13px sans-serif;fill:var(--ink)">' + esc(site.points[pointIdx].short) + '</text>' +
        '<text x="330" y="236" style="font:13px sans-serif;fill:var(--ink2)">' + esc(site.road) + ', ' + site.routeKm + ' км</text>' + truck +
        (tr ? '<text x="16" y="28" style="font:600 14px sans-serif;fill:var(--ink)">' + esc(tr.model + ' · ' + tr.plate) + '</text><text x="16" y="48" style="font:13px sans-serif;fill:var(--ink2)">' + (moving ? 'в пути: ' + esc(site.dest) + ', ' + Math.round(p * 100) + '%' : S.trip ? 'на погрузке' : 'рейс завершён') + '</text>' : '') + '</svg>';
    }
    const docks = site.points.map((pt, i) => '<g><rect x="' + (300 + i * 90) + '" y="150" width="20" height="60" style="fill:' + (i === pointIdx ? 'var(--acc)' : 'var(--band)') + '"/><text x="' + (310 + i * 90) + '" y="232" text-anchor="middle" style="font:600 12px sans-serif;fill:var(--ink)">' + esc(pt.short) + '</text></g>').join('');
    return '<svg viewBox="0 0 640 400" preserveAspectRatio="xMidYMid meet"><rect width="640" height="400" style="fill:var(--soft)"/>' +
      '<rect x="60" y="60" width="200" height="200" rx="4" style="fill:var(--panel);stroke:var(--axis)"/><text x="160" y="165" text-anchor="middle" style="font:600 14px sans-serif;fill:var(--ink)">Склад ГП</text>' +
      '<rect x="290" y="60" width="300" height="86" rx="4" style="fill:var(--panel);stroke:var(--axis)"/><text x="440" y="108" text-anchor="middle" style="font:600 14px sans-serif;fill:var(--ink)">Цех 2</text>' + docks +
      '<path d="M600,370 L600,300 L330,300 L330,215" style="fill:none;stroke:var(--s1);stroke-width:4;stroke-dasharray:2 7;stroke-linecap:round"/>' +
      '<rect x="570" y="360" width="60" height="26" rx="4" style="fill:var(--panel);stroke:var(--axis)"/><text x="600" y="378" text-anchor="middle" style="font:600 12px sans-serif;fill:var(--ink)">КПП</text>' +
      (tr ? '<text x="16" y="300" style="font:600 14px sans-serif;fill:var(--ink)">' + esc(tr.plate) + '</text><text x="16" y="320" style="font:13px sans-serif;fill:var(--ink2)">' + (S.trip ? 'у рампы, погрузка' : moving ? 'выезд через КПП' : 'рейс завершён') + '</text>' : '') + '</svg>';
  }

  G.QTS = { render, stateAt, timeline, mapSvg };
})(window);
