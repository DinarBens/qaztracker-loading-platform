/* QAZTRACKER · Контроль погрузки — демо-данные и расчёты */
(function (G) {
  'use strict';
  const H = 3600;

  const SITES = {
    factory: {
      id: 'factory', name: 'Ковровая фабрика', place: 'Шымкент', kind: 'items',
      unit: ['рулон', 'рулона', 'рулонов'], unitCap: 'Рулоны',
      measure: { label: 'Площадь', unit: 'м²' }, density: null,
      price: 150000, priceUnit: 'за рулон',
      methods: [{ id: 'nominal', name: 'Номинал по артикулу' }, { id: 'scale', name: 'По весовой' }],
      points: [
        { id: 'a1', name: 'Арка №1 · склад готовой продукции', short: 'Арка №1', type: 'Стационарная арка', cams: '2 камеры 4 Мп, ИК', per: 100, mass: 0.15 },
        { id: 'a2', name: 'Арка №2 · рампа 3', short: 'Арка №2', type: 'Стационарная арка', cams: '2 камеры 4 Мп, ИК', per: 100, mass: 0.15 },
        { id: 'm1', name: 'Мобильная арка · цех 2', short: 'Моб. арка', type: 'Мобильная арка', cams: '1 камера 4 Мп', per: 100, mass: 0.15 }
      ],
      fleet: [
        { plate: '512 KTA 17', model: 'MAN TGX, тент', plan: [56, 78] },
        { plate: '087 AMN 17', model: 'Volvo FH, тент', plan: [52, 74] },
        { plate: '144 ZAK 17', model: 'ГАЗель NEXT', plan: [8, 14] },
        { plate: '340 BCD 13', model: 'Mercedes Actros, тент', plan: [50, 72] },
        { plate: '628 OKM 13', model: 'Isuzu NPR', plan: [14, 22] },
        { plate: '761 HKA 17', model: 'КАМАЗ 65207, тент', plan: [40, 58] },
        { plate: '219 RTE 17', model: 'DAF XF, тент', plan: [54, 76] },
        { plate: '903 SPE 02', model: 'Scania R450, тент', plan: [56, 78] }
      ],
      phases: ['Захват', 'Проезд', 'Укладка'], delay: 'Задержки',
      phaseMean: [12, 30, 14], phaseSd: [3, 7, 3.5], delayMean: 8,
      cycleNorm: 50, oeePlan: 0.6,
      norms: { cyc: [45, 90], trip: [8, 95] },
      toTruck: 'В машину', other: 'Возврат на склад', empty: 'Пустой проход', emptyPl: 'Пустые проходы',
      otherProb: 0.015, emptyProb: 0.06, fill: null,
      waits: [[0.25, 20, 60], [0.45, 5, 20], [0.3, 1, 5]],
      idleProb: 0.1, position: [60, 170], depart: [40, 110],
      shifts: [{ name: 'Смена 1', from: 8 * H, to: 20 * H }],
      breaks: [{ name: 'Обед', from: 13 * H, to: 14 * H }],
      gps: false, routeKm: 0.6,
      ai: { unit: 'Рулон', empty: 'Пустой проход', other: 'Возврат', truck: 'Машина', carrier: 'Погрузчик' }
    },
    quarry: {
      id: 'quarry', name: 'Карьер «Южный»', place: 'Туркестанская обл.', kind: 'buckets',
      unit: ['ковш', 'ковша', 'ковшей'], unitCap: 'Ковши',
      measure: { label: 'Объём', unit: 'м³' }, density: 1.6,
      price: 2400, priceUnit: 'за м³',
      methods: [{ id: 'nominal', name: 'Номинальный объём' }, { id: 'fill', name: 'По заполнению ковша (ИИ)' }, { id: 'scale', name: 'По весовой' }],
      points: [
        { id: 'e3', name: 'Экскаватор SANY SY500H №3', short: 'SANY №3', type: 'Камера на экскаваторе', cams: '1 камера 4 Мп + GPS', per: 2.8, mass: 2.8 * 1.6 },
        { id: 'e7', name: 'Экскаватор Komatsu PC400 №7', short: 'Komatsu №7', type: 'Камера на экскаваторе', cams: '1 камера 4 Мп + GPS', per: 1.9, mass: 1.9 * 1.6 }
      ],
      fleet: [
        { plate: '417 ABT 13', model: 'КАМАЗ 6520', cap: 12 },
        { plate: '238 STR 17', model: 'SITRAK C7H', cap: 17 },
        { plate: '592 KZA 13', model: 'КАМАЗ 6520', cap: 12 },
        { plate: '675 HOW 13', model: 'HOWO A7', cap: 16 },
        { plate: '804 SHM 17', model: 'Shacman X3000', cap: 17 },
        { plate: '129 KMZ 13', model: 'КАМАЗ 65115', cap: 10 },
        { plate: '356 STR 13', model: 'SITRAK C7H', cap: 17 },
        { plate: '448 HOW 17', model: 'HOWO A7', cap: 16 }
      ],
      phases: ['Копание', 'Поворот', 'Разгрузка'], delay: 'Микрозадержки',
      phaseMean: [6, 5.5, 4], phaseSd: [1.4, 1.2, 1], delayMean: 14,
      cycleNorm: 20, oeePlan: 0.55,
      norms: { cyc: [16, 32], trip: [2, 6] },
      toTruck: 'В самосвал', other: 'В отвал', empty: 'Пустой ковш', emptyPl: 'Пустые ковши',
      otherProb: 0.09, emptyProb: 0.04, fill: [0.78, 1.05],
      waits: [[0.03, 8, 18], [0.15, 1.5, 4], [0.82, 0.1, 0.6]],
      idleProb: 0.02, position: [15, 35], depart: [8, 18],
      shifts: [{ name: 'Смена 1', from: 8 * H, to: 20 * H }, { name: 'Смена 2', from: 20 * H, to: 32 * H }],
      breaks: [
        { name: 'Обед', from: 13 * H, to: 13 * H + 40 * 60 },
        { name: 'Пересменка', from: 20 * H, to: 20 * H + 30 * 60 },
        { name: 'Обед', from: 25 * H, to: 25 * H + 40 * 60 },
        { name: 'Тех. перерыв', from: 28 * H, to: 28 * H + 20 * 60 }
      ],
      gps: true, routeKm: 2.6, geo: [42.4712, 69.8924],
      ai: { unit: 'Полный ковш', empty: 'Пустой ковш', other: 'Ковш в отвал', truck: 'Самосвал', carrier: 'Экскаватор' }
    }
  };

  const IDLE_REASONS = ['Не указана', 'Нет машины', 'Перерыв вне графика', 'Поломка техники', 'Нет продукции или материала', 'Оформление документов', 'Перестановка техники', 'Другое'];

  function hashStr(s) { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return (h % 2147483646) + 1; }
  function makeR(seed) {
    let s = seed % 2147483647; if (s <= 0) s += 2147483646;
    const u = () => (s = s * 16807 % 2147483647) / 2147483647;
    return {
      u, between: (a, b) => a + (b - a) * u(), int: (a, b) => Math.floor(a + (b - a + 1) * u()),
      norm: (m, sd) => { let a = 0; while (a === 0) a = u(); return m + sd * Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * u()); },
      exp: m => -m * Math.log(1 - u() * 0.999), chance: p => u() < p
    };
  }

  function planFor(site, point, truck, R) {
    if (site.kind === 'items') return R.int(truck.plan[0], truck.plan[1]);
    return Math.max(3, Math.round(truck.cap / point.per));
  }

  const cache = new Map();
  function genDay(site, point, date) {
    const key = site.id + '|' + point.id + '|' + date;
    if (cache.has(key)) return cache.get(key);
    const R = makeR(hashStr(key));
    const dayStart = site.shifts[0].from, dayEnd = site.shifts[site.shifts.length - 1].to;
    const pf = 0.94 + R.u() * 0.14;
    const cycles = [], trips = [], waits = [], idles = [], offline = [], moves = [];
    const inBreak = x => site.breaks.find(b => x >= b.from && x < b.to);
    let t = dayStart + R.int(4, 18) * 60;
    waits.push({ from: dayStart, to: t });
    let no = 0, fi = R.int(0, site.fleet.length - 1), inv = 4400 + R.int(0, 400), guard = 0;
    while (t < dayEnd - 240 && guard++ < 5000) {
      const b = inBreak(t); if (b) { t = b.to; continue; }
      let w; const roll = R.u(); let acc = 0;
      for (const [p, a, z] of site.waits) { acc += p; if (roll <= acc) { w = R.between(a, z) * 60; break; } }
      if (w == null) w = 60;
      let we = Math.min(t + w, dayEnd);
      const nb = site.breaks.find(x => x.from > t && x.from < we);
      if (nb) we = nb.from;
      if (R.chance(0.012) && we - t > 300) {
        const off = Math.min(we - t, R.between(8, 22) * 60);
        offline.push({ from: t, to: t + off });
        if (we - (t + off) > 20) waits.push({ from: t + off, to: we });
      } else if (we - t > 15) waits.push({ from: t, to: we });
      t = we;
      if (nb) { t = nb.to; continue; }
      if (t >= dayEnd - 240) break;
      if (R.chance(site.idleProb)) {
        const ie = Math.min(t + R.between(6, 28) * 60, dayEnd);
        const nb2 = site.breaks.find(x => x.from > t && x.from < ie);
        const end = nb2 ? nb2.from : ie;
        idles.push({ id: point.id + '-i' + idles.length, from: t, to: end, point: point.id });
        t = end; continue;
      }
      const truck = site.fleet[fi % site.fleet.length]; fi += R.chance(0.3) ? 2 : 1;
      const plan = planFor(site, point, truck, R);
      if (t + plan * site.cycleNorm * 1.3 + site.position[1] > dayEnd) break;
      let fact = plan; const r = R.u();
      if (site.kind === 'items') { if (r < 0.07) fact = plan - R.int(1, 2); else if (r < 0.13) fact = plan + R.int(1, 3); }
      else { if (r < 0.2) fact = plan - R.int(1, 2); else if (r < 0.31) fact = plan + 1; }
      fact = Math.max(1, fact);
      const id = point.id + '-' + (++no);
      const arrive = t;
      t += R.between(site.position[0], site.position[1]);
      const loadStart = t; let loaded = 0, other = 0, empty = 0, fillSum = 0;
      moves.push({ from: arrive, to: t });
      let g2 = 0;
      while (loaded < fact && g2++ < fact * 4 + 60) {
        const bb = inBreak(t); if (bb) t = bb.to;
        const type = R.chance(site.emptyProb) ? 'empty' : R.chance(site.otherProb) ? 'other' : 'truck';
        const ph = site.phaseMean.map((m, i) => Math.max(m * 0.45, R.norm(m * pf, site.phaseSd[i])));
        const dl = R.chance(0.62) ? R.exp(site.delayMean) : R.between(0, 2.5);
        const fill = site.fill ? R.between(site.fill[0], site.fill[1]) : 1;
        cycles.push({ t0: t, ph, dl, d: ph[0] + ph[1] + ph[2] + dl, type, fill: type === 'empty' ? 0 : fill, trip: id, point: point.id, conf: 0.82 + R.u() * 0.17 });
        t += ph[0] + ph[1] + ph[2] + dl;
        if (type === 'truck') { loaded++; fillSum += fill; } else if (type === 'other') other++; else empty++;
      }
      const end = t + R.between(site.depart[0], site.depart[1]);
      moves.push({ from: t, to: end });
      const expMass = loaded * point.mass;
      trips.push({
        id, no, invoice: site.kind === 'items' ? String(inv + no) : null, plate: truck.plate, model: truck.model,
        arrive, loadStart, loadEnd: t, end, plan, fact: loaded, other, empty, fillSum, point: point.id,
        scale: +(expMass * (site.kind === 'items' ? R.between(0.985, 1.02) : R.between(0.95, 1.05)) * (R.chance(0.04) ? 1.08 : 1)).toFixed(2),
        manual: false
      });
      t = end;
    }
    if (t < dayEnd - 30) waits.push({ from: t, to: dayEnd });
    const day = { site: site.id, point: point.id, date, cycles, trips, waits, idles, offline, moves, dayStart, dayEnd };
    cache.set(key, day);
    return day;
  }

  /* правки диспетчера: удаление, объединение, ручные заезды */
  function applyEdits(day, ed) {
    if (!ed) return day.trips.slice();
    let list = day.trips.filter(tr => !ed.del.has(tr.id));
    for (const [a, b] of ed.merge) {
      const ia = list.findIndex(x => x.id === a), ib = list.findIndex(x => x.id === b);
      if (ia < 0 || ib < 0) continue;
      const A = list[ia], B = list[ib];
      const m = Object.assign({}, A, {
        id: A.id + '+' + B.id, arrive: Math.min(A.arrive, B.arrive), loadStart: Math.min(A.loadStart, B.loadStart),
        loadEnd: Math.max(A.loadEnd, B.loadEnd), end: Math.max(A.end, B.end), fact: A.fact + B.fact, other: A.other + B.other,
        empty: A.empty + B.empty, fillSum: A.fillSum + B.fillSum, scale: +(A.scale + B.scale).toFixed(2), plan: Math.max(A.plan, B.plan), merged: true
      });
      list = list.filter(x => x !== A && x !== B); list.push(m);
    }
    for (const mt of ed.manual) list.push(mt);
    return list.sort((x, y) => x.arrive - y.arrive);
  }

  function overlap(a0, a1, b0, b1) { return Math.max(0, Math.min(a1, b1) - Math.max(a0, b0)); }
  function sumOverlap(list, w0, w1) { let s = 0; for (const x of list) s += overlap(x.from, x.to, w0, w1); return s; }

  function windowOf(site, shift) {
    if (shift === 'all' || shift == null) return [site.shifts[0].from, site.shifts[site.shifts.length - 1].to];
    const s = site.shifts[+shift] || site.shifts[0]; return [s.from, s.to];
  }

  function tripStatus(site, tr) {
    const d = tr.fact - tr.plan;
    if (site.kind === 'items') return d === 0 ? 'ok' : d > 0 ? 'over' : 'under';
    return d === 0 ? 'ok' : d < 0 ? 'under' : 'over';
  }

  /* сводка по набору дней (точек) в окне времени */
  function metrics(site, days, w, opts) {
    const o = Object.assign({ method: 'nominal', cycleNorm: site.cycleNorm, oeePlan: site.oeePlan, price: site.price, norms: site.norms, edits: null }, opts || {});
    const [w0, w1] = w; const pts = days.length;
    const M = { planned: 0, work: 0, emptySec: 0, wait: 0, idle: 0, off: 0, move: 0, brk: 0, cyc: 0, cTruck: 0, cOther: 0, cEmpty: 0, units: 0, vol: 0, volOther: 0, mass: 0, trips: [], loadSec: 0, ph: [0, 0, 0], dl: 0 };
    for (const day of days) {
      const point = site.points.find(p => p.id === day.point);
      const brk = site.breaks.reduce((s, b) => s + overlap(b.from, b.to, w0, w1), 0);
      M.brk += brk; M.planned += (w1 - w0) - brk;
      M.wait += sumOverlap(day.waits, w0, w1); M.idle += sumOverlap(day.idles, w0, w1); M.off += sumOverlap(day.offline, w0, w1); M.move += sumOverlap(day.moves, w0, w1);
      for (const c of day.cycles) {
        if (c.t0 < w0 || c.t0 >= w1) continue;
        M.cyc++; M.work += c.d; M.ph[0] += c.ph[0]; M.ph[1] += c.ph[1]; M.ph[2] += c.ph[2]; M.dl += c.dl;
        if (c.type === 'truck') { M.cTruck++; M.vol += o.method === 'fill' ? c.fill * point.per : point.per; }
        else if (c.type === 'other') { M.cOther++; M.volOther += o.method === 'fill' ? c.fill * point.per : point.per; }
        else { M.cEmpty++; M.emptySec += c.d; }
      }
      const ed = o.edits ? o.edits(day) : null;
      for (const tr of applyEdits(day, ed)) {
        if (tr.arrive < w0 || tr.arrive >= w1) continue;
        M.trips.push(Object.assign({ status: tripStatus(site, tr), pointName: point.short, per: point.per, massPer: point.mass }, tr));
      }
    }
    M.units = M.cTruck;
    if (o.method === 'scale') {
      M.mass = M.trips.reduce((s, t) => s + t.scale, 0);
      M.vol = site.density ? M.mass / site.density : M.trips.reduce((s, t) => s + t.fact * t.per, 0);
    } else {
      M.mass = site.density ? M.vol * site.density : M.trips.reduce((s, t) => s + t.fact * t.massPer, 0);
    }
    M.points = pts;
    M.tripsN = M.trips.length;
    M.loadSec = M.tripsN ? M.trips.reduce((s, t) => s + (t.loadEnd - t.arrive), 0) / M.tripsN : 0;
    M.useful = M.work - M.emptySec;
    M.usefulShare = M.planned ? M.useful / M.planned : 0;
    M.A = M.planned ? M.work / M.planned : 0;
    M.P = M.work ? o.cycleNorm * M.cyc / M.work : 0;
    M.Q = M.cyc ? M.cTruck / M.cyc : 0;
    M.oee = M.planned ? o.cycleNorm * M.cTruck / M.planned : 0;
    M.oeePlan = o.oeePlan;
    const n = M.cyc || 1;
    M.phAvg = M.ph.map(x => x / n); M.dlAvg = M.dl / n; M.cycAvg = M.cyc ? M.work / M.cyc : 0;
    M.gpsKm = site.gps ? M.tripsN * site.routeKm : 0;
    // расхождения
    let over = 0, under = 0, nDiff = 0, scaleFlags = 0;
    for (const t of M.trips) {
      const d = t.fact - t.plan; if (d) nDiff++;
      if (d > 0) over += d; else under -= d;
      const exp = t.fact * t.massPer; if (exp && Math.abs(t.scale - exp) / exp > 0.03) scaleFlags++;
    }
    M.over = over; M.under = under; M.nDiff = nDiff; M.scaleFlags = scaleFlags;
    M.nUnder = M.trips.filter(t => t.status === 'under').length;
    M.nOver = M.trips.filter(t => t.status === 'over').length;
    if (site.kind === 'items') { M.moneyOver = over * o.price; M.moneyUnder = under * o.price; }
    else { const per = days.length ? site.points.find(p => p.id === days[0].point).per : 2; M.lostVol = M.trips.reduce((s, t) => s + Math.max(0, t.plan - t.fact) * t.per, 0); M.moneyUnder = M.lostVol * o.price; M.moneyOver = 0; void per; }
    // аномалии
    const an = [];
    for (const t of M.trips) {
      const cycN = t.fact + t.other + t.empty;
      const avgC = cycN ? (t.loadEnd - t.loadStart) / cycN : 0; t.avgCyc = avgC; t.dur = (t.loadEnd - t.arrive) / 60;
      if (avgC > o.norms.cyc[1] || avgC < o.norms.cyc[0]) an.push({ time: t.arrive, kind: 'cyc', trip: t, text: 'Средний цикл ' + Math.round(avgC) + ' с', point: t.point });
      else if (t.dur > o.norms.trip[1] || t.dur < o.norms.trip[0]) an.push({ time: t.arrive, kind: 'trip', trip: t, text: 'Погрузка ' + fmtDur(t.dur * 60), point: t.point });
      if (t.fact !== t.plan && (site.kind === 'items' || Math.abs(t.fact - t.plan) >= 2)) an.push({ time: t.end, kind: 'diff', trip: t, text: (t.fact > t.plan ? '+' : '') + (t.fact - t.plan) + ' ' + plural(Math.abs(t.fact - t.plan), site.unit) + ' к ' + (site.kind === 'items' ? 'накладной' : 'норме'), point: t.point });
    }
    for (const day of days) {
      let run = 0, runStart = 0;
      for (const c of day.cycles) {
        if (c.t0 < w0 || c.t0 >= w1) continue;
        if (c.type === 'empty') { if (!run) runStart = c.t0; run++; if (run === 2) an.push({ time: runStart, kind: 'empty', text: site.empty + ' — 2 подряд', point: day.point }); }
        else run = 0;
      }
      for (const i of day.idles) if (i.from >= w0 && i.from < w1) an.push({ time: i.from, kind: 'idle', text: 'Простой ' + fmtDur(i.to - i.from), point: day.point, idle: i });
      for (const f of day.offline) if (f.from >= w0 && f.from < w1) an.push({ time: f.from, kind: 'off', text: 'Камера без связи ' + fmtDur(f.to - f.from), point: day.point });
    }
    M.anomalies = an.sort((a, b) => a.time - b.time);
    return M;
  }

  /* почасовые ряды */
  function hourly(site, days, w, opts) {
    const o = Object.assign({ method: 'nominal', cycleNorm: site.cycleNorm, oeePlan: site.oeePlan, edits: null }, opts || {});
    const h0 = Math.floor(w[0] / H), h1 = Math.ceil(w[1] / H), rows = [];
    for (let h = h0; h < h1; h++) {
      const a = h * H, b = a + H;
      const brk = site.breaks.find(x => overlap(x.from, x.to, a, b) >= 1200);
      const brkSec = site.breaks.reduce((s, x) => s + overlap(x.from, x.to, a, b), 0);
      const r = { h, label: String(h % 24).padStart(2, '0') + ':00', vol: 0, volOther: 0, trucks: 0, cyc: 0, ph: [0, 0, 0], dl: 0, unitsSum: 0, planSum: 0, tripN: 0, brk: brk ? brk.name : null, norm: 0 };
      for (const day of days) {
        const point = site.points.find(p => p.id === day.point);
        r.norm += o.oeePlan * (H - brkSec) / o.cycleNorm * point.per;
        for (const c of day.cycles) {
          if (c.t0 < a || c.t0 >= b) continue;
          r.cyc++; r.ph[0] += c.ph[0]; r.ph[1] += c.ph[1]; r.ph[2] += c.ph[2]; r.dl += c.dl;
          const v = o.method === 'fill' ? c.fill * point.per : point.per;
          if (c.type === 'truck') r.vol += v; else if (c.type === 'other') r.volOther += v;
        }
        const ed = o.edits ? o.edits(day) : null;
        for (const t of applyEdits(day, ed)) if (t.end >= a && t.end < b) { r.trucks++; r.unitsSum += t.fact; r.planSum += t.plan; r.tripN++; }
      }
      const n = r.cyc || 1; r.phAvg = r.ph.map(x => x / n); r.dlAvg = r.dl / n;
      r.unitsAvg = r.tripN ? r.unitsSum / r.tripN : null; r.planAvg = r.tripN ? r.planSum / r.tripN : null;
      rows.push(r);
    }
    return rows;
  }

  /* формат */
  function plural(n, f) { n = Math.abs(Math.round(n)); const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? f[0] : a >= 2 && a <= 4 && (b < 10 || b >= 20) ? f[1] : f[2]; }
  function fmtT(s) { s = ((Math.round(s) % 86400) + 86400) % 86400; return String(Math.floor(s / H)).padStart(2, '0') + ':' + String(Math.floor(s % H / 60)).padStart(2, '0'); }
  function fmtTS(s) { s = ((Math.round(s) % 86400) + 86400) % 86400; return fmtT(s) + ':' + String(s % 60).padStart(2, '0'); }
  function fmtMS(s) { s = Math.max(0, Math.round(s)); const h = Math.floor(s / H), m = Math.floor(s % H / 60), x = s % 60; return (h ? String(h).padStart(2, '0') + ':' : '') + String(m).padStart(2, '0') + ':' + String(x).padStart(2, '0'); }
  function fmtDur(s) { s = Math.round(s); if (s < 60) return s + ' с'; const h = Math.floor(s / H), m = Math.round(s % H / 60); if (!h) return m + ' мин'; return h + ' ч' + (m ? ' ' + m + ' мин' : ''); }
  function num(x, d) { return (x == null || isNaN(x)) ? '—' : Number(x).toLocaleString('ru-RU', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function money(x) { if (x >= 1e6) return num(x / 1e6, 1) + ' млн ₸'; return num(x) + ' ₸'; }

  G.QT = { SITES, IDLE_REASONS, genDay, applyEdits, metrics, hourly, windowOf, tripStatus, makeR, hashStr, overlap, plural, fmtT, fmtTS, fmtMS, fmtDur, num, money, H };
})(typeof window !== 'undefined' ? window : globalThis);
