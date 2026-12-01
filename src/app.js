{
  'use strict';
  const Q = window.QT, C = window.QTC, SC = window.QTS, esc = C.esc, num = Q.num;
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const LS = { get(k, d) { try { const v = localStorage.getItem('qtp_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('qtp_' + k, JSON.stringify(v)); } catch (e) { } } };
  const pad = n => String(n).padStart(2, '0');
  const isoOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const TODAY = isoOf(new Date());
  const pct = (v, d) => num(v * 100, d || 0) + '%';
  const hrs = s => num(s / 3600, 1);

  const st = {
    site: LS.get('site', 'factory'), point: 'all', date: TODAY, shift: 'all', page: 'overview',
    zoom: 0, sel: [], playhead: null, lost: false,
    ar: { point: null, t: null, playing: false, speed: 8, ai: true, tab: 'map', file: null },
    set: {}, edits: {}, reasons: LS.get('reasons', {}), tf: { q: '', st: 'all', sort: 'arrive', dir: 1 },
    rep: { period: 7 }, rules: LS.get('rules', null)
  };
  const site = () => Q.SITES[st.site];
  function cfg() {
    const s = site();
    if (!st.set[s.id]) st.set[s.id] = Object.assign({ method: 'nominal', cycleNorm: s.cycleNorm, oeePlan: s.oeePlan, price: s.price, norms: JSON.parse(JSON.stringify(s.norms)) }, LS.get('set_' + s.id, {}));
    return st.set[s.id];
  }
  const ekey = d => d.site + '|' + d.point + '|' + d.date;
  const editsOf = d => st.edits[ekey(d)] || null;
  function edits(d) { const k = ekey(d); return st.edits[k] || (st.edits[k] = { del: new Set(), merge: [], manual: [] }); }
  const pts = () => st.point === 'all' ? site().points : site().points.filter(p => p.id === st.point);
  const days = date => pts().map(p => Q.genDay(site(), p, date || st.date));
  const opts = () => { const c = cfg(); return { method: c.method, cycleNorm: c.cycleNorm, oeePlan: c.oeePlan, price: c.price, norms: c.norms, edits: editsOf }; };
  const win = () => Q.windowOf(site(), st.shift);
  const tripsOf = d => Q.applyEdits(d, editsOf(d)).map(t => Object.assign({ status: Q.tripStatus(site(), t) }, t));
  const unitW = n => Q.plural(n, site().unit);
  const shiftName = () => st.shift === 'all' ? (site().shifts.length > 1 ? 'сутки' : 'смену') : site().shifts[+st.shift].name.toLowerCase();
  const pointName = id => site().points.find(p => p.id === id).short;

  let palette = {};
  function readPalette() {
    const pr = document.createElement('i'); document.body.appendChild(pr); const o = {};
    for (const k of ['s1', 's2', 's3', 's4', 's5', 's6', 'acc', 'ink', 'ink2', 'grid', 'wait', 'ghost', 'bg', 'panel']) { pr.style.color = 'var(--' + k + ')'; o[k] = getComputedStyle(pr).color; }
    pr.remove(); palette = o; return o;
  }

  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.style.display = 'block'; clearTimeout(toast.h); toast.h = setTimeout(() => t.style.display = 'none', 2600); }
  function modal(html, bind) {
    const m = $('#modal'); m.innerHTML = '<div class="dlg" role="dialog" aria-modal="true">' + html + '</div>'; m.style.display = 'grid';
    const close = () => { m.style.display = 'none'; m.innerHTML = ''; };
    m.onclick = e => { if (e.target === m || e.target.closest('[data-close]')) close(); };
    if (bind) bind($('.dlg', m), close);
  }
  function copyText(text, what) {
    const fall = () => modal('<h2>Скопируйте вручную</h2><p class="muted">Браузер не дал доступ к буферу обмена. Выделите текст и нажмите Ctrl+C.</p><textarea readonly>' + esc(text) + '</textarea><div class="row"><button class="btn pri" data-close>Готово</button></div>', d => { const ta = $('textarea', d); ta.focus(); ta.select(); });
    try { navigator.clipboard.writeText(text).then(() => toast(what + ' скопировано. Вставьте в Excel или Telegram.'), fall); } catch (e) { fall(); }
  }

  /* ---------- оболочка ---------- */
  const PAGES = [['overview', 'Сводка смены'], ['live', 'Live'], ['archive', 'Видеоархив'], ['trips', 'Рейсы'], ['downtime', 'Простои'], ['reports', 'Отчёты'], ['alerts', 'Уведомления'], ['points', 'Оборудование'], ['setup', 'Параметры']];
  function shell() {
    const s = site();
    $('#links').innerHTML = PAGES.map(([id, n]) => '<a href="#' + id + '"' + (st.page === id ? ' aria-current="page"' : '') + '><span>' + n + '</span>' + (id === 'downtime' ? '<span class="cnt" id="dtc" hidden></span>' : '') + '</a>').join('');
    $('#bar').innerHTML =
      '<div class="seg" role="group" aria-label="Площадка">' + Object.values(Q.SITES).map(x => '<button data-site="' + x.id + '" aria-pressed="' + (x.id === s.id) + '">' + (x.kind === 'items' ? 'Завод' : 'Карьер') + '</button>').join('') + '</div>' +
      '<select id="fPoint" aria-label="Точка погрузки"><option value="all">Все точки · ' + esc(s.name) + '</option>' + s.points.map(p => '<option value="' + p.id + '"' + (st.point === p.id ? ' selected' : '') + '>' + esc(p.name) + '</option>').join('') + '</select>' +
      '<input type="date" id="fDate" value="' + st.date + '" aria-label="Дата">' +
      '<select id="fShift" aria-label="Смена"><option value="all">' + (s.shifts.length > 1 ? 'Сутки' : 'Вся смена') + '</option>' + (s.shifts.length > 1 ? s.shifts.map((x, i) => '<option value="' + i + '"' + (String(i) === st.shift ? ' selected' : '') + '>' + x.name + ' · ' + Q.fmtT(x.from) + '–' + Q.fmtT(x.to) + '</option>').join('') : '') + '</select>' +
      '<span class="grow"></span><span class="demo">Демо-данные: сгенерированы для показа</span>';
    $$('[data-site]').forEach(b => b.onclick = () => { st.site = b.dataset.site; st.point = 'all'; st.shift = 'all'; st.sel = []; st.playhead = null; st.ar.point = null; st.ar.t = null; LS.set('site', st.site); shell(); render(); });
    $('#fPoint').onchange = e => { st.point = e.target.value; st.sel = []; if (st.point !== 'all') st.ar.point = st.point; render(); };
    $('#fDate').onchange = e => { if (e.target.value) { st.date = e.target.value; st.sel = []; st.playhead = null; st.ar.t = null; render(); } };
    $('#fShift').onchange = e => { st.shift = e.target.value; render(); };
    $('#navfoot').textContent = s.name + ' · ' + s.place;
  }

  let loop = 0, tl = null;
  function cleanup() { cancelAnimationFrame(loop); loop = 0; C.release(); if (tl) { tl.ro.disconnect(); tl = null; } }
  function render() {
    cleanup(); readPalette();
    $$('#links a').forEach(a => a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + st.page));
    $$('#links a[aria-current]').forEach(a => a.setAttribute('aria-current', 'page'));
    const v = $('#view'); v.innerHTML = '';
    ({ overview, live, archive, trips, downtime, reports, alerts, points, setup })[st.page](v);
    const n = idleList().filter(i => !st.reasons[i.id] || st.reasons[i.id].r === 'Не указана').length; const b = $('#dtc'); if (b) { b.hidden = !n; b.textContent = n; }
  }
  function go(page) { if (location.hash !== '#' + page) location.hash = page; else { st.page = page; render(); } }
  function openVideo(pointId, t) { st.ar.point = pointId; st.ar.t = t; st.ar.playing = false; go('archive'); }

  /* ---------- сводка смены ---------- */
  function tlBlock(host, ds, w) {
    const s = site();
    tl = SC.timeline(host, {
      site: s, days: ds, w, name: d => pointName(d.point), zoom: () => st.zoom, colors: () => palette, trips: tripsOf,
      sel: () => st.sel, playhead: () => st.playhead,
      onClick: (h, ev) => {
        if (h.tr) { const id = h.tr.id; if (st.sel.includes(id)) st.sel = st.sel.filter(x => x !== id); else st.sel = (ev.shiftKey || ev.ctrlKey || ev.metaKey || st.sel.length === 1) ? st.sel.slice(-1).concat(id) : [id]; }
        st.playhead = h.t; tl.redraw(); selInfo();
      },
      tipFor: h => {
        if (h.tr) { const t = h.tr; return '<b>' + esc(t.plate) + '</b> · ' + esc(t.model) + '<br>' + Q.fmtT(t.arrive) + '–' + Q.fmtT(t.end) + ' · погрузка ' + Q.fmtMS(t.loadEnd - t.arrive) + '<br>' + (s.kind === 'items' ? 'Накладная №' + t.invoice + ': ' : 'Норма: ') + t.plan + ', факт: ' + t.fact + (t.manual ? '<br>Создан вручную' : ''); }
        if (h.i) return '<b>Простой</b> ' + Q.fmtT(h.i.from) + '–' + Q.fmtT(h.i.to) + ' · ' + Q.fmtDur(h.i.to - h.i.from);
        if (h.c) { const c = h.c; return '<b>' + (c.type === 'truck' ? s.toTruck : c.type === 'other' ? s.other : s.empty) + '</b> · ' + Q.fmtTS(c.t0) + '<br>' + s.phases.map((p, k) => p + ' ' + num(c.ph[k], 1) + ' с').join(' · ') + '<br>' + s.delay + ' ' + num(c.dl, 1) + ' с · цикл ' + num(c.d, 1) + ' с'; }
        return null;
      }
    });
  }
  function selInfo() {
    const el = $('#selbar'); if (!el) return; const s = site(); const all = days().flatMap(d => tripsOf(d).map(t => Object.assign({ day: d }, t)));
    const sel = st.sel.map(id => all.find(t => t.id === id)).filter(Boolean);
    let h = '';
    if (sel.length === 1) { const t = sel[0]; h = '<b>' + esc(t.plate) + '</b><span class="muted">' + esc(t.model) + ' · ' + pointName(t.point) + ' · ' + Q.fmtT(t.arrive) + '–' + Q.fmtT(t.end) + ' · ' + (s.kind === 'items' ? 'накладная №' + t.invoice + ' ' : 'норма ') + t.plan + ', факт ' + t.fact + '</span>'; }
    else if (sel.length === 2) h = '<b>Выбрано 2 заезда</b><span class="muted">' + sel.map(t => t.plate + ' ' + Q.fmtT(t.arrive)).join(' и ') + '</span>';
    else h = '<span class="muted">Нажмите на блок машины, чтобы выбрать заезд. С Shift — второй заезд для объединения.</span>';
    el.innerHTML = h + '<span class="grow"></span>' +
      '<button class="btn sm" id="bVid"' + (st.playhead == null && !sel.length ? ' disabled' : '') + '>Открыть видео</button>' +
      '<button class="btn sm red" id="bDel"' + (sel.length !== 1 ? ' disabled' : '') + '>Удалить заезд</button>' +
      '<button class="btn sm" id="bMerge"' + (sel.length !== 2 || sel[0].point !== sel[1].point ? ' disabled' : '') + '>Объединить</button>' +
      '<button class="btn sm" id="bNew">+ Создать заезд</button>';
    $('#bVid').onclick = () => { const t = sel[0]; openVideo(t ? t.point : (pts()[0].id), t ? t.loadStart + 5 : st.playhead); };
    $('#bDel').onclick = () => { const t = sel[0]; const e = edits(t.day); if (t.manual) e.manual = e.manual.filter(m => m.id !== t.id); else e.del.add(t.id); st.sel = []; toast('Заезд ' + t.plate + ' удалён из учёта'); render(); };
    $('#bMerge').onclick = () => { const e = edits(sel[0].day); const [a, b] = sel.sort((x, y) => x.arrive - y.arrive); e.merge.push([a.id, b.id]); st.sel = []; toast('Заезды объединены'); render(); };
    $('#bNew').onclick = newTrip;
  }
  function newTrip() {
    const s = site(), ph = st.playhead != null ? st.playhead : win()[0] + 3600;
    modal('<h2>Новый заезд</h2><p class="muted">Добавьте машину, которую камера не распознала: например, если номер был закрыт грязью.</p>' +
      '<div class="row"><label class="f">Точка<select id="nP">' + pts().map(p => '<option value="' + p.id + '">' + esc(p.short) + '</option>').join('') + '</select></label>' +
      '<label class="f">Машина<select id="nT">' + s.fleet.map((f, i) => '<option value="' + i + '">' + esc(f.plate + ' · ' + f.model) + '</option>').join('') + '</select></label></div>' +
      '<div class="row"><label class="f">Заезд<input type="time" id="nA" value="' + Q.fmtT(ph) + '"></label><label class="f">Выезд<input type="time" id="nE" value="' + Q.fmtT(ph + 900) + '"></label>' +
      '<label class="f">' + (s.kind === 'items' ? 'По накладной' : 'Норма, ковшей') + '<input type="number" id="nPl" min="1" value="' + (s.kind === 'items' ? 40 : 6) + '"></label><label class="f">Факт<input type="number" id="nF" min="0" value="' + (s.kind === 'items' ? 40 : 6) + '"></label></div>' +
      '<div class="row"><button class="btn pri" id="nOk">Добавить</button><button class="btn" data-close>Отмена</button></div>', (d, close) => {
      $('#nOk', d).onclick = () => {
        const p = s.points.find(x => x.id === $('#nP', d).value), f = s.fleet[+$('#nT', d).value];
        const toS = v => { const [h, m] = v.split(':').map(Number); let x = h * 3600 + m * 60; if (x < s.shifts[0].from) x += 86400; return x; };
        const a = toS($('#nA', d).value), e2 = Math.max(a + 60, toS($('#nE', d).value));
        const day = Q.genDay(s, p, st.date), ed = edits(day), fact = +$('#nF', d).value || 0;
        ed.manual.push({ id: p.id + '-m' + Date.now(), no: 0, invoice: s.kind === 'items' ? '—' : null, plate: f.plate, model: f.model, arrive: a, loadStart: a + 60, loadEnd: e2 - 30, end: e2, plan: +$('#nPl', d).value || fact, fact, other: 0, empty: 0, fillSum: fact, point: p.id, scale: +(fact * p.mass).toFixed(2), manual: true });
        close(); toast('Заезд добавлен вручную'); render();
      };
    });
  }

  function overview(v) {
    const s = site(), c = cfg(), ds = days(), w = win(), o = opts(), M = Q.metrics(s, ds, w, o), HR = Q.hourly(s, ds, w, o), u = s.measure.unit;
    const losses = [['ожидание машин', M.wait], ['простои', M.idle], [s.delay.toLowerCase(), M.dl], [s.emptyPl.toLowerCase(), M.emptySec], ['подъезд и отъезд машин', M.move]].sort((a, b) => b[1] - a[1]);
    const gap = M.oee - M.oeePlan;
    const head = 'Эффективность ' + pct(M.oee) + (gap < 0 ? ', на ' + num(-gap * 100) + ' п.п. ниже плана' : ', выше плана на ' + num(gap * 100) + ' п.п.');
    const lead = 'Главная потеря времени — ' + losses[0][0] + ': ' + Q.fmtDur(losses[0][1]) + (ds.length > 1 ? ' на ' + ds.length + ' точках' : '') + ' за ' + shiftName() + '. ' +
      (s.kind === 'items' ? (M.nDiff ? 'Расхождений с накладными: ' + M.nDiff + ' ' + Q.plural(M.nDiff, ['рейс', 'рейса', 'рейсов']) + '.' : 'Все рейсы совпали с накладными.') : 'Недогружено самосвалов: ' + M.nUnder + ' из ' + M.tripsN + '.');
    const totVol = M.vol + M.volOther;
    const k7 = s.kind === 'items'
      ? '<div class="kpi' + (M.nDiff ? ' bad' : '') + '"><span class="l">Расхождения с накладными</span><span class="v">' + M.nDiff + ' <small>из ' + M.tripsN + ' рейсов</small></span><span class="s">+' + M.over + ' без документов (' + Q.money(M.moneyOver) + ') · −' + M.under + ' недогруз</span></div>'
      : '<div class="kpi' + (M.nUnder ? ' bad' : '') + '"><span class="l">Недогруженные самосвалы</span><span class="v">' + M.nUnder + ' <small>из ' + M.tripsN + '</small></span><span class="s">Упущено ' + num(M.lostVol) + ' м³ ≈ ' + Q.money(M.moneyUnder) + '</span></div>';
    const an = M.anomalies;
    v.innerHTML =
      '<div class="head"><h1>' + esc(head) + '</h1><p>' + esc(lead) + '</p></div>' +
      '<div class="stack">' +
      (an.length ? '<div class="alarm"><strong>' + an.length + ' ' + Q.plural(an.length, ['аномалия', 'аномалии', 'аномалий']) + '</strong>' + an.slice(0, 7).map((a, i) => '<button class="chip" data-an="' + i + '"><b>' + Q.fmtT(a.time) + '</b>' + esc(a.text) + (ds.length > 1 ? ' · ' + esc(pointName(a.point)) : '') + '</button>').join('') + (an.length > 7 ? '<button class="chip" id="anAll">ещё ' + (an.length - 7) + '</button>' : '') + '</div>' : '') +
      '<div class="kpis">' +
      '<div class="kpi"><span class="l">Полезное время</span><span class="v">' + hrs(M.useful) + ' <small>/ ' + hrs(M.planned) + ' маш.-ч</small></span><span class="s">' + pct(M.usefulShare, 1) + ' планового времени</span></div>' +
      '<div class="kpi"><span class="l">' + (s.kind === 'items' ? 'Отгружено ковров' : 'Объём погрузки') + '</span><span class="v">' + num(totVol) + ' <small>' + u + '</small></span><span class="s">' + s.toTruck + ': ' + num(M.vol) + ' · ' + s.other + ': ' + num(M.volOther) + '</span></div>' +
      '<div class="kpi"><span class="l">Масса</span><span class="v">' + num(M.mass, 1) + ' <small>т</small></span><span class="s">' + esc(s.methods.find(m => m.id === c.method).name) + '</span></div>' +
      '<div class="kpi"><span class="l">Циклов погрузки</span><span class="v">' + num(M.cyc) + '</span><span class="s">' + s.toTruck + ' ' + num(M.cTruck) + ' · ' + s.other.toLowerCase() + ' ' + M.cOther + ' · пустых ' + M.cEmpty + '</span></div>' +
      '<div class="kpi"><span class="l">Машин загружено</span><span class="v">' + M.tripsN + '</span><span class="s">' + num(M.units) + ' ' + unitW(M.units) + (s.gps ? ' · пробег по GPS ' + num(M.gpsKm) + ' км' : '') + '</span></div>' +
      '<div class="kpi"><span class="l">Ср. время загрузки машины</span><span class="v">' + Q.fmtMS(M.loadSec) + '</span><span class="s">Средний цикл ' + num(M.cycAvg, 1) + ' с при норме ' + c.cycleNorm + ' с</span></div>' + k7 +
      '<div class="kpi key"><span class="l">Эффективность (OEE)</span><span class="v">' + pct(M.oee, 1) + ' <small>план ' + pct(M.oeePlan) + '</small></span><div class="meter"><i style="width:' + Math.min(100, M.oee * 100) + '%"></i><b style="left:' + Math.min(100, M.oeePlan * 100) + '%"></b></div><span class="s">Время ' + pct(M.A) + ' × темп ' + pct(M.P) + ' × полезные циклы ' + pct(M.Q) + '</span></div>' +
      '</div>' +
      '<section class="panel"><header><h2>Лента ' + (st.shift === 'all' ? (s.shifts.length > 1 ? 'суток' : 'смены') : 'смены') + '</h2><div class="row"><div class="legend"><span><i style="background:var(--s1)"></i>' + s.toTruck + '</span><span><i style="background:var(--s2)"></i>' + s.other + '</span><span><i style="background:var(--s3)"></i>' + s.empty + '</span><span><i style="background:var(--s4)"></i>Простой / перегруз</span><span><i style="background:var(--wait)"></i>Ожидание машины</span><span><i class="h"></i>Перерыв</span></div>' +
      '<div class="seg"><button id="zOut" aria-label="Уменьшить масштаб">−</button><button id="zIn" aria-label="Увеличить масштаб">+</button></div></div></header><div id="tl"></div><div class="selbar row" id="selbar"></div></section>' +
      '<div class="grid2">' + destCard(s.toTruck, M, 'truck') + destCard(s.other, M, 'other') + '</div>' +
      '<section class="panel"><header><h2>Динамика по часам</h2><div class="row"><div class="legend"><span><i style="background:var(--s1)"></i>' + s.toTruck + ', ' + u + '</span><span><i style="background:var(--s2)"></i>' + s.other + ', ' + u + '</span>' + (st.lost ? '<span><i class="h"></i>Не добрано до нормы</span>' : '') + '</div><label class="toggle"><input type="checkbox" id="lost"' + (st.lost ? ' checked' : '') + '>Упущенная выгода</label></div></header><div class="fig" id="cDyn"></div><p class="note">Над столбцами — сколько машин закончили погрузку за час.</p></section>' +
      '<div class="grid2">' +
      '<section class="panel"><header><h2>Накопленный объём</h2><div class="legend"><span><i style="background:var(--s1)"></i>Факт</span><span><i style="background:var(--ink2)"></i>Норма</span></div></header><div class="fig" id="cCum"></div></section>' +
      '<section class="panel"><header><h2>Баланс времени</h2><button class="btn sm" id="toDt">Журнал простоев</button></header>' + balance(M) + '</section>' +
      '<section class="panel"><header><h2>Из чего состоит цикл, с</h2><div class="legend">' + s.phases.map((p, k) => '<span><i style="background:var(--' + ['s1', 's2', 's5'][k] + ')"></i>' + p + '</span>').join('') + '<span><i style="background:var(--s6)"></i>' + s.delay + '</span></div></header><div class="fig" id="cPh"></div></section>' +
      '<section class="panel"><header><h2>' + s.unitCap + ' на одну машину</h2><div class="legend"><span><i style="background:var(--s1)"></i>Факт</span><span><i style="background:var(--ink2)"></i>' + (s.kind === 'items' ? 'По накладной' : 'Норма кузова') + '</span></div></header><div class="fig" id="cUpt"></div></section>' +
      '</div>' +
      '<section class="panel"><header><h2>Сколько ' + s.unit[2] + ' уходит в одну машину</h2><span class="muted small">рейсов с таким количеством</span></header><div class="fig sm" id="cHist"></div></section>' +
      '<section class="panel"><header><h2>Отклонения по рейсам</h2><div class="row small"><span class="muted">Нормы:</span><label class="row">цикл, с <input type="number" id="nc0" value="' + c.norms.cyc[0] + '"> – <input type="number" id="nc1" value="' + c.norms.cyc[1] + '"></label><label class="row">погрузка, мин <input type="number" id="nt0" value="' + c.norms.trip[0] + '"> – <input type="number" id="nt1" value="' + c.norms.trip[1] + '"></label></div></header>' +
      '<h3 class="small muted">Средний цикл в рейсе, с</h3><div class="fig sm" id="cDc"></div><h3 class="small muted" style="margin-top:8px">Время погрузки машины, мин</h3><div class="fig sm" id="cDt"></div><p class="note">Точка — рейс. Красные выходят за норму; нажмите на точку, чтобы открыть видео рейса.</p></section>' +
      '<section class="panel"><header><h2>Детализация по машинам</h2><button class="btn sm" id="cpTr">Копировать для Excel</button></header><div class="scroll">' + byTruck(M) + '</div></section>' +
      '</div>';
    // события
    $$('[data-an]', v).forEach(b => b.onclick = () => { const a = an[+b.dataset.an]; openVideo(a.point, a.time); });
    const all = $('#anAll', v); if (all) all.onclick = () => modal('<h2>Аномалии за ' + shiftName() + '</h2><div class="list">' + an.map((a, i) => '<button data-ai="' + i + '"><b>' + Q.fmtT(a.time) + '</b><span>' + esc(a.text) + ' · ' + esc(pointName(a.point)) + '</span></button>').join('') + '</div><div class="row"><button class="btn" data-close>Закрыть</button></div>', (d, close) => $$('[data-ai]', d).forEach(b => b.onclick = () => { close(); const a = an[+b.dataset.ai]; openVideo(a.point, a.time); }));
    tlBlock($('#tl', v), ds, w); selInfo();
    $('#zIn', v).onclick = () => { st.zoom = Math.min(6, st.zoom + 1); tl.relayout(); if (st.playhead) tl.scrollTo(st.playhead); };
    $('#zOut', v).onclick = () => { st.zoom = Math.max(0, st.zoom - 1); tl.relayout(); };
    $('#lost', v).onchange = e => { st.lost = e.target.checked; render(); };
    $('#toDt', v).onclick = () => go('downtime');
    $('#cpTr', v).onclick = () => copyText(tableTSV($('#tbTruck', v)), 'Таблица');
    ['nc0', 'nc1', 'nt0', 'nt1'].forEach(id => $('#' + id, v).onchange = () => { c.norms = { cyc: [+$('#nc0').value, +$('#nc1').value], trip: [+$('#nt0').value, +$('#nt1').value] }; LS.set('set_' + s.id, c); render(); });
    // графики
    const cats = HR.map(r => r.label), hatch = HR.map(r => r.brk);
    const avg = HR.filter(r => !r.brk && (r.vol || r.volOther)), avgV = avg.length ? avg.reduce((a, r) => a + r.vol, 0) / avg.length : 0;
    const ser = [{ name: s.toTruck, color: 'var(--s1)', values: HR.map(r => r.vol) }, { name: s.other, color: 'var(--s2)', values: HR.map(r => r.volOther) }];
    if (st.lost) ser.push({ name: 'Не добрано', ghost: true, values: HR.map(r => Math.max(0, r.norm - r.vol)) });
    C.bars($('#cDyn', v), { cats, series: ser, hatch, top: HR.map(r => r.trucks || null), unit: u, ref: avgV ? { v: avgV, label: 'Ср. факт ' + num(avgV) + ' ' + u } : null, tip: i => { const r = HR[i]; return '<b>' + r.label + '–' + pad((r.h + 1) % 24) + ':00</b>' + (r.brk ? ' · ' + esc(r.brk) : '') + '<br>' + s.toTruck + ': ' + num(r.vol) + ' ' + u + '<br>' + s.other + ': ' + num(r.volOther) + ' ' + u + '<br>Норма: ' + num(r.norm) + ' ' + u + '<br>Машин: ' + r.trucks; } });
    let cf = 0, cn = 0; const cumF = HR.map(r => (cf += r.vol)), cumN = HR.map(r => (cn += r.norm));
    C.lines($('#cCum', v), { cats, unit: u, series: [{ name: 'Факт', color: 'var(--s1)', values: cumF, area: true }, { name: 'Норма', color: 'var(--ink2)', values: cumN, dash: true }], tip: i => '<b>к ' + pad((HR[i].h + 1) % 24) + ':00</b><br>Факт: ' + num(cumF[i]) + ' ' + u + '<br>Норма: ' + num(cumN[i]) + ' ' + u + '<br>Разница: ' + num(cumF[i] - cumN[i]) + ' ' + u });
    C.bars($('#cPh', v), { cats, hatch, unit: 'с', series: [0, 1, 2].map(k => ({ name: s.phases[k], color: 'var(--' + ['s1', 's2', 's5'][k] + ')', values: HR.map(r => r.cyc ? r.phAvg[k] : 0) })).concat([{ name: s.delay, color: 'var(--s6)', values: HR.map(r => r.cyc ? r.dlAvg : 0) }]), ref: { v: c.cycleNorm, label: 'Норма ' + c.cycleNorm + ' с' }, tip: i => { const r = HR[i]; return r.cyc ? '<b>' + r.label + '</b> · ' + r.cyc + ' циклов<br>' + s.phases.map((p, k) => p + ': ' + num(r.phAvg[k], 1) + ' с').join('<br>') + '<br>' + s.delay + ': ' + num(r.dlAvg, 1) + ' с' : '<b>' + r.label + '</b><br>Циклов нет'; } });
    C.lines($('#cUpt', v), { cats, unit: 'шт', series: [{ name: 'Факт', color: 'var(--s1)', values: HR.map(r => r.unitsAvg) }, { name: s.kind === 'items' ? 'Накладная' : 'Норма', color: 'var(--ink2)', values: HR.map(r => r.planAvg), dash: true }], tip: i => { const r = HR[i]; return '<b>' + r.label + '</b><br>' + (r.tripN ? 'Рейсов: ' + r.tripN + '<br>Факт: ' + num(r.unitsAvg, 1) + '<br>' + (s.kind === 'items' ? 'Накладная' : 'Норма') + ': ' + num(r.planAvg, 1) : 'Рейсов нет'); } });
    const fv = M.trips.map(t => t.fact); if (fv.length) { const lo = Math.min(...fv), hi = Math.max(...fv), step = Math.max(1, Math.ceil((hi - lo + 1) / 24)), bins = []; for (let a = lo; a <= hi; a += step) bins.push({ a, b: a + step - 1, n: fv.filter(x => x >= a && x <= a + step - 1).length }); C.bars($('#cHist', v), { cats: bins.map(b => b.a === b.b ? String(b.a) : b.a + '–' + b.b), series: [{ name: 'Рейсов', color: 'var(--s1)', values: bins.map(b => b.n) }], top: bins.map(b => b.n || null), tip: i => '<b>' + bins[i].a + (step > 1 ? '–' + bins[i].b : '') + ' ' + unitW(bins[i].b) + '</b><br>Рейсов: ' + bins[i].n + ' (' + pct(bins[i].n / fv.length) + ')' }); } else $('#cHist', v).innerHTML = '<p class="empty">Рейсов нет</p>';
    const T = M.trips; const openT = i => openVideo(T[i].point, T[i].loadStart + 5);
    C.dots($('#cDc', v), { items: T.map(t => ({ v: t.avgCyc, flag: t.avgCyc < c.norms.cyc[0] || t.avgCyc > c.norms.cyc[1], label: Q.fmtT(t.arrive) })), band: c.norms.cyc, unit: 'с', tip: i => '<b>' + esc(T[i].plate) + '</b> · ' + Q.fmtT(T[i].arrive) + '<br>Средний цикл ' + num(T[i].avgCyc, 1) + ' с', click: openT });
    C.dots($('#cDt', v), { items: T.map(t => ({ v: t.dur, flag: t.dur < c.norms.trip[0] || t.dur > c.norms.trip[1], label: Q.fmtT(t.arrive) })), band: c.norms.trip, unit: 'мин', tip: i => '<b>' + esc(T[i].plate) + '</b> · ' + Q.fmtT(T[i].arrive) + '<br>Погрузка ' + Q.fmtMS(T[i].dur * 60), click: openT });
  }
  function destCard(name, M, kind) {
    const s = site(), cs = days().flatMap(d => d.cycles.filter(c => c.type === kind && c.t0 >= win()[0] && c.t0 < win()[1]));
    const n = cs.length || 1, ph = [0, 1, 2].map(k => cs.reduce((a, c) => a + c.ph[k], 0) / n), dl = cs.reduce((a, c) => a + c.dl, 0) / n, tot = ph[0] + ph[1] + ph[2] + dl || 1;
    const vol = kind === 'truck' ? M.vol : M.volOther, mass = s.density ? vol * s.density : cs.length * s.points[0].mass;
    return '<section class="panel"><header><h2>' + name + '</h2><span class="muted">' + num(cs.length) + ' ' + Q.plural(cs.length, ['цикл', 'цикла', 'циклов']) + '</span></header>' +
      '<div class="kv"><span>' + s.measure.label + ' и масса</span><b>' + num(vol) + ' ' + s.measure.unit + ' · ' + num(mass, 1) + ' т</b><span>Средний цикл</span><b>' + num(tot, 1) + ' с</b></div>' +
      '<div class="phase">' + ph.map((x, k) => '<i style="width:' + (x / tot * 100) + '%;background:var(--' + ['s1', 's2', 's5'][k] + ')"></i>').join('') + '<i style="width:' + (dl / tot * 100) + '%;background:var(--s6)"></i></div>' +
      '<div class="kv small">' + s.phases.map((p, k) => '<span>' + p + '</span><b>' + num(ph[k], 1) + ' с</b>').join('') + '<span>' + s.delay + '</span><b style="color:var(--acc)">' + num(dl, 1) + ' с</b></div></section>';
  }
  function balance(M) {
    const s = site(), P = M.planned || 1;
    const rows = [['Полезная работа', M.useful, 'var(--s1)'], [s.emptyPl, M.emptySec, 'var(--s3)'], ['Подъезд и отъезд машин', M.move, 'var(--s5)'], ['Ожидание машин', M.wait, 'var(--wait)'], ['Простои', M.idle, 'var(--s4)'], ['Нет связи с камерой', M.off, 'var(--ink2)']];
    return '<div class="hbars">' + rows.map(r => '<div class="hbar"><span>' + r[0] + '</span><span class="t"><i style="width:' + (r[1] / P * 100) + '%;background:' + r[2] + '"></i></span><span class="n">' + Q.fmtDur(r[1]) + ' · ' + pct(r[1] / P) + '</span></div>').join('') + '</div><p class="note" style="margin-top:10px">От планового времени ' + Q.fmtDur(M.planned) + ' без перерывов' + (M.points > 1 ? ', сумма по ' + M.points + ' точкам' : '') + '.</p>';
  }
  function byTruck(M) {
    const s = site(), g = {};
    for (const t of M.trips) { const k = t.plate; const r = g[k] || (g[k] = { plate: t.plate, model: t.model, n: 0, fact: 0, plan: 0, vol: 0, load: 0, diff: 0 }); r.n++; r.fact += t.fact; r.plan += t.plan; r.vol += t.fact * t.per; r.load += t.loadEnd - t.arrive; if (t.fact !== t.plan) r.diff++; }
    const rows = Object.values(g).sort((a, b) => b.n - a.n);
    return '<table class="t" id="tbTruck"><thead><tr><th>Госномер</th><th>Машина</th><th class="num">Рейсов</th><th class="num">' + s.unitCap + '</th><th class="num">' + (s.kind === 'items' ? 'По накладным' : 'Норма') + '</th><th class="num">' + s.measure.label + ', ' + s.measure.unit + '</th><th class="num">Ср. погрузка</th><th class="num">Рейсов с расхождением</th></tr></thead><tbody>' +
      rows.map(r => '<tr><td class="nw">' + esc(r.plate) + '</td><td>' + esc(r.model) + '</td><td class="num">' + r.n + '</td><td class="num">' + num(r.fact) + '</td><td class="num">' + num(r.plan) + '</td><td class="num">' + num(r.vol) + '</td><td class="num">' + Q.fmtMS(r.load / r.n) + '</td><td class="num">' + (r.diff || '—') + '</td></tr>').join('') + '</tbody></table>';
  }
  function tableTSV(tb) { return [...tb.rows].map(r => [...r.cells].map(c => c.textContent.replace(/\s+/g, ' ').trim()).join('\t')).join('\n'); }

  /* ---------- live ---------- */
  function live(v) {
    const s = site(); const now = new Date(), nowS = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
    const ds = s.points.map(p => Q.genDay(s, p, TODAY)), span = ds[0].dayEnd - ds[0].dayStart;
    const base = nowS >= ds[0].dayStart && nowS < ds[0].dayEnd ? nowS : (nowS + 86400 < ds[0].dayEnd ? nowS + 86400 : ds[0].dayStart + 3 * 3600 + (nowS % (span - 4 * 3600)));
    const t0 = performance.now();
    v.innerHTML = '<div class="head"><h1>Live · ' + esc(s.name) + '</h1><p>Камеры всех точек погрузки в реальном времени, счёт идёт по ходу погрузки. Нажмите на камеру, чтобы открыть архив с этого момента.</p></div><div class="live">' +
      s.points.map((p, i) => '<section class="panel cam"><header><h3><span class="dot"></span>' + esc(p.name) + '</h3><span class="muted small">' + esc(p.cams) + '</span></header><div class="screen"><canvas data-cv="' + i + '"></canvas></div><div class="kv small" style="margin-top:10px" id="lv' + i + '"></div></section>').join('') + '</div>' +
      '<p class="note" style="margin-top:12px">' + (base === nowS || base === nowS + 86400 ? 'Сейчас ' + Q.fmtT(nowS) + '.' : 'Сейчас нерабочее время, показан повтор смены с ' + Q.fmtT(base) + '.') + ' В демо-версии картинка камеры нарисована по данным смены; в рабочей версии здесь видеопоток.</p>';
    const tr = ds.map(d => tripsOf(d)); let last = 0;
    $$('[data-cv]', v).forEach(cv => cv.onclick = () => { const i = +cv.dataset.cv; openVideo(s.points[i].id, base + (performance.now() - t0) / 1000); });
    const tick = () => {
      const t = base + (performance.now() - t0) / 1000;
      ds.forEach((d, i) => { const S = SC.render($('[data-cv="' + i + '"]', v), s, d, tr[i], t, { ai: true, live: true, date: TODAY, cam: s.points[i].short + ' · CAM 1', pointIdx: i });
        if (S && performance.now() - last > 900) { const done = tr[i].filter(x => x.end <= t), units = done.reduce((a, x) => a + x.fact, 0); $('#lv' + i).innerHTML = '<span>Сейчас</span><b>' + (S.trip ? esc(S.trip.plate) + ' · ' + S.loaded + ' из ' + S.trip.plan : S.idle ? 'простой' : S.brk ? esc(S.brk.name) : 'ожидание машины') + '</b><span>С начала смены</span><b>' + done.length + ' машин · ' + num(units) + ' ' + unitW(units) + '</b>'; } });
      if (performance.now() - last > 900) last = performance.now();
      loop = requestAnimationFrame(tick);
    };
    tick();
  }

  /* ---------- видеоархив ---------- */
  function archive(v) {
    const s = site(), w = win(); if (!st.ar.point || !s.points.find(p => p.id === st.ar.point)) st.ar.point = st.point !== 'all' ? st.point : s.points[0].id;
    const pi = s.points.findIndex(p => p.id === st.ar.point), p = s.points[pi], day = Q.genDay(s, p, st.date), trs = tripsOf(day);
    if (st.ar.t == null || st.ar.t < w[0] || st.ar.t > w[1]) st.ar.t = (trs.find(t => t.arrive >= w[0]) || { loadStart: w[0] + 1800 }).loadStart + 3;
    v.innerHTML = '<div class="head"><h1>Видеоархив и маршрут</h1><p>Запись камеры с разметкой нейросети, лента смены и маршрут машины синхронизированы.</p></div>' +
      '<div class="vid"><section class="panel"><header><div class="row"><select id="aP" aria-label="Камера">' + s.points.map(x => '<option value="' + x.id + '"' + (x.id === p.id ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select><label class="toggle"><input type="checkbox" id="aAi"' + (st.ar.ai ? ' checked' : '') + '>Показывать ИИ-рамки</label></div><div class="row"><button class="btn sm" id="aClip">Склейка и выгрузка</button><label class="btn sm" for="aFile">Открыть файл с камеры</label><input type="file" id="aFile" accept="video/*" hidden></div></header>' +
      '<div class="screen"><canvas id="aCv"></canvas>' + (st.ar.file ? '<video id="aVid" controls src="' + st.ar.file + '"></video>' : '') + '</div>' +
      '<div class="ctrl"><button class="btn sm" id="aPrev" aria-label="Предыдущий рейс">⏮</button><button class="btn sm pri" id="aPlay">' + (st.ar.playing ? 'Пауза' : 'Смотреть') + '</button><button class="btn sm" id="aNext" aria-label="Следующий рейс">⏭</button><span class="tm" id="aTm"></span><input type="range" id="aRng" min="' + w[0] + '" max="' + w[1] + '" step="1" value="' + st.ar.t + '" aria-label="Время"><select id="aSp" aria-label="Скорость">' + [1, 4, 8, 16, 60].map(x => '<option value="' + x + '"' + (x === st.ar.speed ? ' selected' : '') + '>' + x + '×</option>').join('') + '</select></div></section>' +
      '<section class="panel"><div class="tabs" role="tablist">' + [['map', s.gps ? 'Карта маршрута' : 'Схема территории'], ['ev', 'События'], ['files', 'Файлы архива']].map(([id, n]) => '<button role="tab" data-tab="' + id + '" aria-selected="' + (st.ar.tab === id) + '">' + n + '</button>').join('') + '</div><div id="aTab"></div></section></div>' +
      '<section class="panel" style="margin-top:14px"><header><h2>Лента · ' + esc(p.short) + '</h2><div class="seg"><button id="zOut">−</button><button id="zIn">+</button></div></header><div id="tl"></div></section>';
    const cv = $('#aCv', v);
    const evs = Q.metrics(s, [day], w, opts()).anomalies;
    function tab() {
      const el = $('#aTab', v); if (!el) return;
      if (st.ar.tab === 'map') { el.innerHTML = '<div class="map" id="aMap"></div><p class="note" style="margin-top:8px">' + (s.gps ? 'Положение самосвала по GPS-трекеру.' : 'Путь машины по территории: КПП → рампа → КПП.') + '</p>'; }
      else if (st.ar.tab === 'ev') el.innerHTML = '<div class="list">' + trs.filter(t => t.arrive >= w[0] && t.arrive < w[1]).map(t => ({ time: t.loadStart + 3, txt: t.plate + ' · ' + t.fact + '/' + t.plan + ' ' + unitW(t.plan), bad: t.status !== 'ok' })).concat(evs.filter(a => a.kind !== 'diff').map(a => ({ time: a.time, txt: a.text, bad: true }))).sort((a, b) => a.time - b.time).map(e => '<button data-t="' + e.time + '"><b style="color:' + (e.bad ? 'var(--acc)' : 'inherit') + '">' + Q.fmtT(e.time) + '</b><span>' + esc(e.txt) + '</span></button>').join('') + '</div>';
      else { const hs = []; for (let h = Math.floor(w[0] / 3600); h < Math.ceil(w[1] / 3600); h++) hs.push(h); el.innerHTML = '<div class="list">' + hs.map(h => '<button data-t="' + (h * 3600) + '"><b>' + Q.fmtT(h * 3600) + '</b><span>' + esc(p.id + '_' + st.date + '_' + pad(h % 24) + '-00.mp4') + ' · ' + num(1.1 + (Q.hashStr(p.id + h) % 40) / 100, 2) + ' ГБ</span></button>').join('') + '</div><p class="note" style="margin-top:8px">Архив хранится 30 дней на сервере точки.</p>'; }
      $$('[data-t]', el).forEach(b => b.onclick = () => { seek(+b.dataset.t); });
    }
    let lastMap = 0;
    function paint(force) {
      const S = SC.render(cv, s, day, trs, st.ar.t, { ai: st.ar.ai, date: st.date, cam: p.short + ' · CAM 1', pointIdx: pi });
      $('#aTm', v).textContent = Q.fmtTS(st.ar.t); $('#aRng', v).value = st.ar.t;
      if (st.ar.tab === 'map' && S && (force || performance.now() - lastMap > 500)) { lastMap = performance.now(); const m = $('#aMap', v); if (m) m.innerHTML = SC.mapSvg(s, S, st.ar.t, pi); }
      st.playhead = st.ar.t; if (tl) tl.redraw();
    }
    function seek(t) { st.ar.t = Math.max(w[0], Math.min(w[1], t)); paint(true); if (tl) tl.scrollTo(st.ar.t); }
    let prev = 0;
    const tick = now => { if (st.ar.playing) { if (prev) st.ar.t = Math.min(w[1], st.ar.t + (now - prev) / 1000 * st.ar.speed); prev = now; paint(); if (st.ar.t >= w[1]) { st.ar.playing = false; $('#aPlay', v).textContent = 'Смотреть'; } } else prev = 0; loop = requestAnimationFrame(tick); };
    tab(); paint(true);
    tl = SC.timeline($('#tl', v), { site: s, days: [day], w, name: () => p.short, zoom: () => st.zoom, colors: () => palette, trips: () => trs, sel: () => [], playhead: () => st.ar.t, onClick: h => seek(h.t), tipFor: h => h.tr ? '<b>' + esc(h.tr.plate) + '</b> ' + Q.fmtT(h.tr.arrive) + '–' + Q.fmtT(h.tr.end) + ' · ' + h.tr.fact + '/' + h.tr.plan : null });
    tl.scrollTo(st.ar.t);
    loop = requestAnimationFrame(tick);
    $('#aP', v).onchange = e => { st.ar.point = e.target.value; st.ar.t = null; render(); };
    $('#aAi', v).onchange = e => { st.ar.ai = e.target.checked; paint(true); };
    $('#aPlay', v).onclick = e => { st.ar.playing = !st.ar.playing; e.target.textContent = st.ar.playing ? 'Пауза' : 'Смотреть'; };
    $('#aSp', v).onchange = e => st.ar.speed = +e.target.value;
    $('#aRng', v).oninput = e => seek(+e.target.value);
    $('#aPrev', v).onclick = () => { const t = trs.filter(x => x.loadStart + 3 < st.ar.t - 1).pop(); if (t) seek(t.loadStart + 3); };
    $('#aNext', v).onclick = () => { const t = trs.find(x => x.loadStart + 3 > st.ar.t + 1); if (t) seek(t.loadStart + 3); };
    $$('[data-tab]', v).forEach(b => b.onclick = () => { st.ar.tab = b.dataset.tab; $$('[data-tab]', v).forEach(x => x.setAttribute('aria-selected', x === b)); tab(); paint(true); });
    $('#zIn', v).onclick = () => { st.zoom = Math.min(6, st.zoom + 1); tl.relayout(); tl.scrollTo(st.ar.t); };
    $('#zOut', v).onclick = () => { st.zoom = Math.max(0, st.zoom - 1); tl.relayout(); tl.scrollTo(st.ar.t); };
    $('#aFile', v).onchange = e => { const f = e.target.files[0]; if (f) { st.ar.file = URL.createObjectURL(f); render(); } };
    $('#aClip', v).onclick = () => { const t = trs.find(x => st.ar.t >= x.arrive && st.ar.t < x.end) || trs.find(x => x.arrive > st.ar.t) || trs[trs.length - 1]; const a = t ? t.arrive : st.ar.t, b = t ? t.end : st.ar.t + 600;
      modal('<h2>Склейка и выгрузка</h2><p class="muted">Соберите клип для разбора с водителем или ответа клиенту на претензию.</p><div class="row"><label class="f">С<input type="time" id="cA" step="1" value="' + Q.fmtTS(a) + '"></label><label class="f">По<input type="time" id="cB" step="1" value="' + Q.fmtTS(b) + '"></label><label class="toggle"><input type="checkbox" checked>С ИИ-рамками и счётчиком</label></div><p class="note">Клип ' + Q.fmtT(a) + '–' + Q.fmtT(b) + ', примерно ' + num((b - a) / 60 * 7) + ' МБ. В рабочей версии сервер соберёт MP4 и пришлёт ссылку в Telegram. В демо-версии выгрузка не выполняется.</p><div class="row"><button class="btn" data-close>Понятно</button></div>'); };
  }

  /* ---------- рейсы ---------- */
  function trips(v) {
    const s = site(), M = Q.metrics(s, days(), win(), opts()), f = st.tf;
    const ST = { ok: ['Норма', 'var(--s1)'], under: ['Недогруз', 'var(--s2)'], over: [s.kind === 'items' ? 'Лишнее без документов' : 'Перегруз', 'var(--s4)'] };
    let rows = M.trips.map(t => Object.assign({ d: t.fact - t.plan, vol: t.fact * t.per, mExp: t.fact * t.massPer }, t));
    rows.forEach(r => r.scaleBad = r.mExp && Math.abs(r.scale - r.mExp) / r.mExp > 0.03);
    const q = f.q.trim().toUpperCase();
    rows = rows.filter(r => (!q || r.plate.replace(/\s/g, '').includes(q.replace(/\s/g, '')) || (r.invoice || '').includes(q)) && (f.st === 'all' || (f.st === 'scale' ? r.scaleBad : f.st === 'manual' ? r.manual : r.status === f.st)));
    rows.sort((a, b) => (a[f.sort] > b[f.sort] ? 1 : a[f.sort] < b[f.sort] ? -1 : 0) * f.dir);
    const cols = [['no', '№'], ['pointName', 'Точка'], ['arrive', 'Заезд'], ['end', 'Выезд'], ['dur', 'Погрузка'], ['plate', 'Госномер'], ['model', 'Машина']].concat(s.kind === 'items' ? [['invoice', 'Накладная']] : []).concat([['plan', s.kind === 'items' ? 'По накладной' : 'Норма'], ['fact', 'Факт'], ['d', 'Δ'], ['vol', s.measure.label + ', ' + s.measure.unit], ['mExp', 'Масса, т'], ['scale', 'Весовая, т'], ['status', 'Статус']]);
    const tot = rows.reduce((a, r) => { a.plan += r.plan; a.fact += r.fact; a.vol += r.vol; a.m += r.mExp; a.sc += r.scale; return a; }, { plan: 0, fact: 0, vol: 0, m: 0, sc: 0 });
    v.innerHTML = '<div class="head"><h1>Журнал рейсов</h1><p>' + M.tripsN + ' ' + Q.plural(M.tripsN, ['машина', 'машины', 'машин']) + ' за ' + shiftName() + '. ' + (s.kind === 'items' ? 'Каждый рейс сверяется с накладной и весовой: лишние ' + s.unit[2] + ' без документов и недогруз видны сразу.' : 'Каждый рейс сверяется с нормой кузова и весовой.') + '</p></div>' +
      '<section class="panel"><header><div class="row"><input type="text" id="tQ" placeholder="Госномер или накладная" value="' + esc(f.q) + '" aria-label="Поиск">' +
      [['all', 'Все'], ['ok', 'Норма'], ['under', 'Недогруз'], ['over', ST.over[0]], ['scale', 'Расхождение с весовой'], ['manual', 'Ручные']].map(([k, n]) => '<button class="chip" data-f="' + k + '" aria-pressed="' + (f.st === k) + '">' + n + '</button>').join('') + '</div><button class="btn sm" id="tCp">Копировать для Excel</button></header>' +
      '<div class="scroll"><table class="t" id="tbT"><thead><tr>' + cols.map(([k, n]) => '<th class="s' + (['no', 'arrive', 'end', 'dur', 'plan', 'fact', 'd', 'vol', 'mExp', 'scale'].includes(k) ? ' num' : '') + '" data-s="' + k + '">' + n + (f.sort === k ? (f.dir > 0 ? ' ↑' : ' ↓') : '') + '</th>').join('') + '<th></th></tr></thead><tbody>' +
      (rows.length ? rows.map(r => '<tr class="click" data-id="' + esc(r.id) + '"><td class="num">' + (r.manual ? 'руч.' : r.no) + '</td><td class="nw">' + esc(r.pointName) + '</td><td class="num">' + Q.fmtT(r.arrive) + '</td><td class="num">' + Q.fmtT(r.end) + '</td><td class="num">' + Q.fmtMS(r.dur * 60) + '</td><td class="nw">' + esc(r.plate) + '</td><td>' + esc(r.model) + '</td>' + (s.kind === 'items' ? '<td class="num">' + esc(r.invoice) + '</td>' : '') +
        '<td class="num">' + r.plan + '</td><td class="num">' + r.fact + '</td><td class="num" style="color:' + (r.d ? 'var(--acc)' : 'inherit') + '">' + (r.d > 0 ? '+' : '') + (r.d || '—') + '</td><td class="num">' + num(r.vol, s.kind === 'items' ? 0 : 1) + '</td><td class="num">' + num(r.mExp, 2) + '</td><td class="num" style="color:' + (r.scaleBad ? 'var(--acc)' : 'inherit') + '">' + num(r.scale, 2) + '</td><td><span class="pill"><i style="background:' + ST[r.status][1] + '"></i>' + ST[r.status][0] + '</span></td><td><button class="btn sm" data-v="' + esc(r.id) + '">Видео</button></td></tr>').join('') : '<tr><td colspan="' + (cols.length + 1) + '" class="empty">Рейсов с такими условиями нет</td></tr>') +
      '</tbody><tfoot><tr><td colspan="' + (s.kind === 'items' ? 8 : 7) + '">Итого: ' + rows.length + '</td><td class="num">' + num(tot.plan) + '</td><td class="num">' + num(tot.fact) + '</td><td class="num">' + (tot.fact - tot.plan > 0 ? '+' : '') + num(tot.fact - tot.plan) + '</td><td class="num">' + num(tot.vol) + '</td><td class="num">' + num(tot.m, 1) + '</td><td class="num">' + num(tot.sc, 1) + '</td><td colspan="2"></td></tr></tfoot></table></div></section>' +
      (s.kind === 'items' ? '<p class="note" style="margin-top:10px">Цена для оценки потерь: ' + num(cfg().price) + ' ₸ ' + s.priceUnit + '. Лишние ' + s.unit[2] + ' за ' + shiftName() + ': ' + M.over + ' ≈ ' + Q.money(M.moneyOver) + '. Меняется в разделе «Параметры».</p>' : '');
    $('#tQ', v).oninput = e => { f.q = e.target.value; const pos = e.target.selectionStart; render(); const i = $('#tQ'); i.focus(); i.setSelectionRange(pos, pos); };
    $$('[data-f]', v).forEach(b => b.onclick = () => { f.st = b.dataset.f; render(); });
    $$('[data-s]', v).forEach(th => th.onclick = () => { if (f.sort === th.dataset.s) f.dir = -f.dir; else { f.sort = th.dataset.s; f.dir = 1; } render(); });
    $('#tCp', v).onclick = () => copyText(tableTSV($('#tbT', v)), 'Журнал рейсов');
    $$('tr[data-id]', v).forEach(tr => tr.onclick = e => { const r = M.trips.find(x => x.id === tr.dataset.id); if (!r) return; if (e.target.closest('[data-v]')) return openVideo(r.point, r.loadStart + 3); tripCard(r); });
  }
  function tripCard(r) {
    const s = site();
    modal('<h2>' + esc(r.plate) + ' · ' + esc(r.model) + '</h2><div class="kv"><span>Точка</span><b>' + esc(r.pointName) + '</b><span>Заезд и выезд</span><b>' + Q.fmtT(r.arrive) + ' – ' + Q.fmtT(r.end) + '</b><span>Погрузка</span><b>' + Q.fmtMS(r.loadEnd - r.arrive) + '</b>' + (s.kind === 'items' ? '<span>Накладная</span><b>№' + esc(r.invoice) + ' · ' + r.plan + ' ' + unitW(r.plan) + '</b>' : '<span>Норма кузова</span><b>' + r.plan + ' ' + unitW(r.plan) + '</b>') + '<span>Посчитано камерой</span><b>' + r.fact + ' ' + unitW(r.fact) + '</b><span>' + s.other + ' / ' + s.empty.toLowerCase() + '</span><b>' + r.other + ' / ' + r.empty + '</b><span>Масса расчётная / весовая</span><b>' + num(r.fact * r.massPer, 2) + ' / ' + num(r.scale, 2) + ' т</b></div>' +
      '<div class="row"><button class="btn pri" id="mV">Открыть видео рейса</button><button class="btn" data-close>Закрыть</button></div>', (d, close) => { $('#mV', d).onclick = () => { close(); openVideo(r.point, r.loadStart + 3); }; });
  }

  /* ---------- простои ---------- */
  function idleList() { const s = site(), w = win(); return days().flatMap(d => d.idles.filter(i => i.from >= w[0] && i.from < w[1]).map(i => Object.assign({ pointName: pointName(d.point) }, i)).concat(d.waits.filter(x => x.to - x.from >= 20 * 60 && x.from >= w[0] && x.from < w[1] && x.from > d.dayStart).map((x, k) => ({ id: d.point + '-w' + k + '-' + Math.round(x.from), from: x.from, to: x.to, point: d.point, pointName: pointName(d.point), wait: true })))).sort((a, b) => a.from - b.from); }
  function downtime(v) {
    const L = idleList(), R = Q.IDLE_REASONS, sum = {};
    L.forEach(i => { const r = (st.reasons[i.id] || {}).r || (i.wait ? 'Нет машины' : 'Не указана'); sum[r] = (sum[r] || 0) + (i.to - i.from); });
    const tot = Object.values(sum).reduce((a, b) => a + b, 0) || 1, open = L.filter(i => !i.wait && !(st.reasons[i.id] && st.reasons[i.id].r !== 'Не указана')).length;
    v.innerHTML = '<div class="head"><h1>Журнал простоев</h1><p>Простои техники и ожидание машин дольше 20 минут за ' + shiftName() + '. ' + (open ? 'Без причины: ' + open + '. Мастер смены выбирает причину, и она попадает в отчёт.' : 'У всех простоев указана причина.') + '</p></div>' +
      '<div class="grid2" style="grid-template-columns:minmax(0,1.6fr) minmax(0,1fr)"><section class="panel"><div class="scroll"><table class="t"><thead><tr><th>Точка</th><th class="num">Начало</th><th class="num">Длительность</th><th>Тип</th><th>Причина</th><th>Комментарий</th><th></th></tr></thead><tbody>' +
      (L.length ? L.map(i => { const x = st.reasons[i.id] || {}; const r = x.r || (i.wait ? 'Нет машины' : 'Не указана'); return '<tr><td class="nw">' + esc(i.pointName) + '</td><td class="num">' + Q.fmtT(i.from) + '</td><td class="num">' + Q.fmtDur(i.to - i.from) + '</td><td>' + (i.wait ? 'Ожидание машины' : 'Простой') + '</td><td><select data-r="' + esc(i.id) + '" aria-label="Причина">' + R.map(n => '<option' + (n === r ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></td><td><input type="text" data-c="' + esc(i.id) + '" value="' + esc(x.c || '') + '" placeholder="Например: ждали погрузчик" aria-label="Комментарий"></td><td><button class="btn sm" data-v="' + esc(i.point) + '|' + i.from + '">Видео</button></td></tr>'; }).join('') : '<tr><td colspan="7" class="empty">Простоев нет</td></tr>') + '</tbody></table></div></section>' +
      '<section class="panel"><header><h2>По причинам</h2></header><div class="hbars">' + Object.entries(sum).sort((a, b) => b[1] - a[1]).map(([n, x]) => '<div class="hbar"><span>' + n + '</span><span class="t"><i style="width:' + (x / tot * 100) + '%;background:' + (n === 'Не указана' ? 'var(--acc)' : 'var(--s1)') + '"></i></span><span class="n">' + Q.fmtDur(x) + '</span></div>').join('') + '</div></section></div>';
    const save = () => LS.set('reasons', st.reasons);
    $$('[data-r]', v).forEach(sel => sel.onchange = () => { (st.reasons[sel.dataset.r] = st.reasons[sel.dataset.r] || {}).r = sel.value; save(); render(); });
    $$('[data-c]', v).forEach(inp => inp.onchange = () => { (st.reasons[inp.dataset.c] = st.reasons[inp.dataset.c] || {}).c = inp.value; save(); toast('Комментарий сохранён'); });
    $$('[data-v]', v).forEach(b => b.onclick = () => { const [pid, t] = b.dataset.v.split('|'); openVideo(pid, +t + 5); });
  }

  /* ---------- отчёты ---------- */
  function reports(v) {
    const s = site(), n = st.rep.period, end = new Date(st.date + 'T12:00:00'), list = [];
    for (let i = n - 1; i >= 0; i--) { const d = new Date(end); d.setDate(d.getDate() - i); const iso = isoOf(d); const M = Q.metrics(s, days(iso), Q.windowOf(s, 'all'), opts()); list.push({ iso, M }); }
    const T = list.reduce((a, x) => { const M = x.M; a.trips += M.tripsN; a.units += M.units; a.vol += M.vol + M.volOther; a.mass += M.mass; a.idle += M.idle; a.wait += M.wait; a.diff += M.nDiff; a.under += M.nUnder; a.over += M.over; a.oee += M.oee; a.lost += M.moneyUnder + M.moneyOver; return a; }, { trips: 0, units: 0, vol: 0, mass: 0, idle: 0, wait: 0, diff: 0, under: 0, over: 0, oee: 0, lost: 0 });
    const avgOee = T.oee / list.length, dl = iso => iso.slice(8, 10) + '.' + iso.slice(5, 7);
    const tg = '📦 ' + s.name + ' · ' + (n === 1 ? 'отчёт за ' + dl(st.date) : 'отчёт за ' + dl(list[0].iso) + '–' + dl(st.date)) + '\nМашин: ' + T.trips + ' · ' + s.unitCap.toLowerCase() + ': ' + num(T.units) + '\n' + s.measure.label + ': ' + num(T.vol) + ' ' + s.measure.unit + ' · масса ' + num(T.mass) + ' т\nЭффективность: ' + pct(avgOee) + ' при плане ' + pct(cfg().oeePlan) + '\nПростои: ' + Q.fmtDur(T.idle) + ' · ожидание машин: ' + Q.fmtDur(T.wait) + '\n' + (s.kind === 'items' ? 'Расхождения с накладными: ' + T.diff + ' рейсов, лишних без документов: ' + T.over + ' (' + Q.money(T.over * cfg().price) + ')' : 'Недогруженные самосвалы: ' + T.under + ' · упущено ≈ ' + Q.money(T.lost));
    v.innerHTML = '<div class="head"><h1>Отчёт за ' + (n === 1 ? dl(st.date) : n + ' дней по ' + dl(st.date)) + '</h1><p>Сводка по всем выбранным точкам. Таблицу можно скопировать в Excel, текст — в Telegram.</p></div>' +
      '<div class="row" style="margin-bottom:14px"><div class="seg">' + [[1, 'День'], [7, 'Неделя'], [30, 'Месяц']].map(([k, t]) => '<button data-p="' + k + '" aria-pressed="' + (n === k) + '">' + t + '</button>').join('') + '</div><button class="btn sm" id="rCp">Копировать таблицу</button></div>' +
      '<div class="kpis"><div class="kpi"><span class="l">Машин загружено</span><span class="v">' + num(T.trips) + '</span><span class="s">' + num(T.units) + ' ' + unitW(T.units) + '</span></div><div class="kpi"><span class="l">' + s.measure.label + '</span><span class="v">' + num(T.vol) + ' <small>' + s.measure.unit + '</small></span><span class="s">' + num(T.mass) + ' т</span></div><div class="kpi"><span class="l">Простои и ожидание</span><span class="v">' + num((T.idle + T.wait) / 3600) + ' <small>ч</small></span><span class="s">простои ' + Q.fmtDur(T.idle) + '</span></div><div class="kpi key"><span class="l">Средняя эффективность</span><span class="v">' + pct(avgOee, 1) + '</span><span class="s">план ' + pct(cfg().oeePlan) + '</span></div></div>' +
      (n > 1 ? '<section class="panel" style="margin-top:14px"><header><h2>' + s.measure.label + ' по дням, ' + s.measure.unit + '</h2></header><div class="fig sm" id="rCh"></div></section>' : '') +
      '<div class="grid2" style="margin-top:14px"><section class="panel"><div class="scroll"><table class="t" id="tbR"><thead><tr><th>Дата</th><th class="num">Машин</th><th class="num">' + s.unitCap + '</th><th class="num">' + s.measure.label + '</th><th class="num">Эффективность</th><th class="num">Простои</th><th class="num">' + (s.kind === 'items' ? 'Расхождения' : 'Недогруз') + '</th></tr></thead><tbody>' +
      list.slice().reverse().map(x => '<tr><td class="nw">' + dl(x.iso) + '</td><td class="num">' + x.M.tripsN + '</td><td class="num">' + num(x.M.units) + '</td><td class="num">' + num(x.M.vol + x.M.volOther) + '</td><td class="num">' + pct(x.M.oee, 1) + '</td><td class="num">' + Q.fmtDur(x.M.idle) + '</td><td class="num">' + (s.kind === 'items' ? x.M.nDiff : x.M.nUnder) + '</td></tr>').join('') + '</tbody></table></div></section>' +
      '<section class="panel"><header><h2>Сообщение в Telegram</h2><button class="btn sm" id="rTg">Копировать текст</button></header><div class="tg">' + esc(tg) + '</div><p class="note" style="margin-top:10px">В рабочей версии бот отправляет такой отчёт сам после каждой смены. Получатели настраиваются в разделе «Уведомления».</p></section></div>';
    $$('[data-p]', v).forEach(b => b.onclick = () => { st.rep.period = +b.dataset.p; render(); });
    $('#rCp', v).onclick = () => copyText(tableTSV($('#tbR', v)), 'Отчёт');
    $('#rTg', v).onclick = () => copyText(tg, 'Текст');
    if (n > 1) C.bars($('#rCh', v), { cats: list.map(x => dl(x.iso)), series: [{ name: s.toTruck, color: 'var(--s1)', values: list.map(x => x.M.vol) }, { name: s.other, color: 'var(--s2)', values: list.map(x => x.M.volOther) }], unit: s.measure.unit, tip: i => '<b>' + dl(list[i].iso) + '</b><br>' + s.toTruck + ': ' + num(list[i].M.vol) + '<br>' + s.other + ': ' + num(list[i].M.volOther) + '<br>Эффективность ' + pct(list[i].M.oee, 1) });
  }

  /* ---------- уведомления ---------- */
  function rulesDef() {
    const s = site();
    return [
      { id: 'diff', on: true, name: s.kind === 'items' ? 'Расхождение с накладной' : 'Недогруз самосвала', unit: s.kind === 'items' ? 'шт и больше' : 'ковша и больше', v: s.kind === 'items' ? 1 : 2, to: ['Руководство', 'Охрана КПП'] },
      { id: 'idle', on: true, name: 'Простой техники дольше', unit: 'мин', v: 10, to: ['Мастер смены'] },
      { id: 'empty', on: true, name: s.empty + ' подряд', unit: 'раза', v: 2, to: ['Мастер смены'] },
      { id: 'off', on: true, name: 'Камера без связи дольше', unit: 'мин', v: 5, to: ['Инженер QAZTRACKER'] },
      { id: 'oee', on: false, name: 'Эффективность смены ниже', unit: '%', v: 45, to: ['Руководство'] },
      { id: 'rep', on: true, name: 'Отчёт по итогам смены', unit: 'после закрытия смены', v: null, to: ['Руководство'] }
    ];
  }
  function alerts(v) {
    const s = site(); st.rules = st.rules || {}; const R = st.rules[s.id] || (st.rules[s.id] = rulesDef());
    const M = Q.metrics(s, days(), win(), opts()), get = id => R.find(r => r.id === id);
    const feed = M.anomalies.filter(a => (a.kind === 'diff' && get('diff').on && Math.abs(a.trip.fact - a.trip.plan) >= get('diff').v) || (a.kind === 'idle' && get('idle').on && (a.idle.to - a.idle.from) / 60 >= get('idle').v) || (a.kind === 'empty' && get('empty').on) || (a.kind === 'off' && get('off').on));
    const chats = ['Руководство', 'Мастер смены', 'Охрана КПП', 'Инженер QAZTRACKER'];
    v.innerHTML = '<div class="head"><h1>Уведомления в Telegram</h1><p>Правила, по которым бот пишет в чаты. За ' + shiftName() + ' сработало бы ' + feed.length + ' ' + Q.plural(feed.length, ['уведомление', 'уведомления', 'уведомлений']) + '.</p></div>' +
      '<div class="grid2"><section class="panel"><header><h2>Правила</h2></header>' + R.map((r, i) => '<div class="rule"><input type="checkbox" data-on="' + i + '"' + (r.on ? ' checked' : '') + ' aria-label="Включить правило" style="width:20px;height:20px;accent-color:var(--band)"><div><b>' + esc(r.name) + '</b>' + (r.v != null ? ' <input type="number" data-v="' + i + '" value="' + r.v + '" aria-label="Порог"> ' : ' ') + '<span class="muted">' + esc(r.unit) + '</span><div class="row" style="margin-top:6px">' + chats.map(c => '<button class="chip" data-to="' + i + '|' + c + '" aria-pressed="' + r.to.includes(c) + '">' + c + '</button>').join('') + '</div></div><span></span></div>').join('') + '</section>' +
      '<section class="panel"><header><h2>Лента за ' + shiftName() + '</h2><span class="muted small">' + feed.length + '</span></header><div class="list" style="max-height:520px">' + (feed.length ? feed.map((a, i) => '<button data-fe="' + i + '"><b>' + Q.fmtT(a.time) + '</b><span>' + esc(a.text) + ' · ' + esc(pointName(a.point)) + (a.trip ? ' · ' + esc(a.trip.plate) : '') + '</span></button>').join('') : '<p class="empty">Ничего не сработало</p>') + '</div>' +
      (feed[0] ? '<h3 style="margin:14px 0 8px">Так выглядит сообщение</h3><div class="tg">⚠️ ' + esc(s.name + ' · ' + pointName(feed[0].point)) + '\n' + Q.fmtT(feed[0].time) + ' — ' + esc(feed[0].text) + (feed[0].trip ? '\nМашина ' + esc(feed[0].trip.plate) + (s.kind === 'items' ? ', накладная №' + esc(feed[0].trip.invoice) : '') : '') + '\n▶ Видео: ссылка на фрагмент архива</div>' : '') + '</section></div>';
    const save = () => LS.set('rules', st.rules);
    $$('[data-on]', v).forEach(c => c.onchange = () => { R[+c.dataset.on].on = c.checked; save(); render(); });
    $$('input[data-v]', v).forEach(c => c.onchange = () => { R[+c.dataset.v].v = +c.value; save(); render(); });
    $$('[data-to]', v).forEach(b => b.onclick = () => { const [i, c] = b.dataset.to.split('|'); const r = R[+i]; r.to = r.to.includes(c) ? r.to.filter(x => x !== c) : r.to.concat(c); save(); b.setAttribute('aria-pressed', r.to.includes(c)); });
    $$('[data-fe]', v).forEach(b => b.onclick = () => { const a = feed[+b.dataset.fe]; openVideo(a.point, a.time); });
  }

  /* ---------- оборудование ---------- */
  function points(v) {
    const s = site(), now = new Date(), nowS = now.getHours() * 3600 + now.getMinutes() * 60;
    v.innerHTML = '<div class="head"><h1>Оборудование</h1><p>Состояние камер и серверов на точках погрузки за последние 14 дней.</p></div><div class="cards">' + s.points.map((p, i) => {
      const hist = []; for (let k = 13; k >= 0; k--) { const d = new Date(st.date + 'T12:00:00'); d.setDate(d.getDate() - k); const g = Q.genDay(s, p, isoOf(d)); hist.push(g.offline.reduce((a, x) => a + x.to - x.from, 0)); }
      const today = Q.genDay(s, p, TODAY), off = today.offline.find(x => nowS >= x.from && nowS < x.to), up = 1 - hist.reduce((a, b) => a + b, 0) / (14 * (today.dayEnd - today.dayStart));
      return '<section class="panel"><header><h3><span class="dot' + (off ? ' off' : '') + '"></span>' + esc(p.name) + '</h3></header><div class="kv"><span>Тип</span><b>' + esc(p.type) + '</b><span>Камеры</span><b>' + esc(p.cams) + '</b><span>Сервер на точке</span><b>' + (off ? 'нет связи' : 'онлайн · ' + (48 + Q.hashStr(p.id) % 14) + ' °C') + '</b><span>Архив</span><b>30 дней · занято ' + (55 + Q.hashStr(p.id + 'd') % 30) + '%</b><span>Доступность за 14 дней</span><b>' + pct(up, 1) + '</b></div>' +
        '<div style="display:flex;gap:3px;margin-top:12px" aria-label="Связь по дням">' + hist.map(x => '<i title="' + (x ? 'без связи ' + Q.fmtDur(x) : 'без сбоев') + '" style="flex:1;height:22px;border-radius:3px;background:' + (x ? 'var(--s2)' : 'var(--s5)') + '"></i>').join('') + '</div><p class="note" style="margin-top:6px">Зелёный — день без сбоев, оранжевый — были перерывы связи.</p>' +
        '<div class="row" style="margin-top:10px"><button class="btn sm" data-lv="' + p.id + '">Открыть архив</button></div></section>';
    }).join('') + '</div>';
    $$('[data-lv]', v).forEach(b => b.onclick = () => openVideo(b.dataset.lv, null));
  }

  /* ---------- параметры ---------- */
  function setup(v) {
    const s = site(), c = cfg();
    v.innerHTML = '<div class="head"><h1>Параметры площадки</h1><p>' + esc(s.name) + '. Изменения пересчитывают все показатели и сохраняются в этом браузере.</p></div><div class="grid2">' +
      '<section class="panel"><header><h2>Расчёт</h2></header><div class="stack">' +
      '<label class="f">Методика расчёта ' + (s.kind === 'items' ? 'массы' : 'объёма') + '<select id="sM">' + s.methods.map(m => '<option value="' + m.id + '"' + (m.id === c.method ? ' selected' : '') + '>' + m.name + '</option>').join('') + '</select></label>' +
      '<div class="row"><label class="f">Норматив цикла, с<input type="number" id="sN" value="' + c.cycleNorm + '"></label><label class="f">План эффективности, %<input type="number" id="sO" value="' + Math.round(c.oeePlan * 100) + '"></label><label class="f">Цена, ₸ ' + s.priceUnit + '<input type="number" id="sPr" style="width:140px" value="' + c.price + '"></label></div>' +
      '<div class="row"><label class="f">Цикл от, с<input type="number" id="sc0" value="' + c.norms.cyc[0] + '"></label><label class="f">до, с<input type="number" id="sc1" value="' + c.norms.cyc[1] + '"></label><label class="f">Погрузка от, мин<input type="number" id="st0" value="' + c.norms.trip[0] + '"></label><label class="f">до, мин<input type="number" id="st1" value="' + c.norms.trip[1] + '"></label></div>' +
      '<div class="row"><button class="btn pri" id="sSave">Пересчитать всё</button><button class="btn" id="sReset">Вернуть стандартные</button></div></div></section>' +
      '<section class="panel"><header><h2>Точки погрузки</h2></header><div class="scroll"><table class="t"><thead><tr><th>Точка</th><th class="num">' + (s.kind === 'items' ? 'Площадь рулона, м²' : 'Объём ковша, м³') + '</th><th class="num">Масса единицы, т</th></tr></thead><tbody>' + s.points.map((p, i) => '<tr><td>' + esc(p.name) + '</td><td class="num"><input type="number" step="0.1" data-per="' + i + '" value="' + p.per + '"></td><td class="num"><input type="number" step="0.01" data-mass="' + i + '" value="' + num(p.mass, 2).replace(',', '.') + '"></td></tr>').join('') + '</tbody></table></div></section>' +
      '<section class="panel"><header><h2>Смены и перерывы</h2></header><div class="kv">' + s.shifts.map(x => '<span>' + x.name + '</span><b>' + Q.fmtT(x.from) + '–' + Q.fmtT(x.to) + '</b>').join('') + s.breaks.map(x => '<span>' + x.name + '</span><b>' + Q.fmtT(x.from) + '–' + Q.fmtT(x.to) + '</b>').join('') + '</div><p class="note" style="margin-top:10px">Перерывы не входят в плановое время и закрашены штриховкой на ленте.</p></section>' +
      '<section class="panel"><header><h2>Справочник машин</h2><span class="muted small">' + s.fleet.length + '</span></header><div class="scroll"><table class="t"><thead><tr><th>Госномер</th><th>Машина</th><th class="num">' + (s.kind === 'items' ? 'Обычно, рулонов' : 'Кузов, м³') + '</th></tr></thead><tbody>' + s.fleet.map(f => '<tr><td class="nw">' + esc(f.plate) + '</td><td>' + esc(f.model) + '</td><td class="num">' + (f.plan ? f.plan[0] + '–' + f.plan[1] : f.cap) + '</td></tr>').join('') + '</tbody></table></div></section>' +
      '<section class="panel"><header><h2>Пользователи и доступ</h2></header><div class="kv"><span>Директор</span><b>всё, отчёты, деньги</b><span>Мастер смены</span><b>лента, правка заездов, простои</b><span>Охрана КПП</span><b>live, журнал рейсов</b><span>Бухгалтерия</span><b>отчёты, сверка с накладными</b></div></section></div>';
    const save = () => { LS.set('set_' + s.id, c); toast('Показатели пересчитаны'); };
    $('#sSave', v).onclick = () => { c.method = $('#sM').value; c.cycleNorm = +$('#sN').value || s.cycleNorm; c.oeePlan = (+$('#sO').value || 50) / 100; c.price = +$('#sPr').value || s.price; c.norms = { cyc: [+$('#sc0').value, +$('#sc1').value], trip: [+$('#st0').value, +$('#st1').value] }; save(); go('overview'); };
    $('#sReset', v).onclick = () => { delete st.set[s.id]; LS.set('set_' + s.id, {}); render(); toast('Стандартные параметры'); };
    $$('[data-per]', v).forEach(i => i.onchange = () => { s.points[+i.dataset.per].per = +i.value || s.points[+i.dataset.per].per; toast('Сохранено'); });
    $$('[data-mass]', v).forEach(i => i.onchange = () => { s.points[+i.dataset.mass].mass = +i.value || s.points[+i.dataset.mass].mass; toast('Сохранено'); });
  }

  /* ---------- запуск ---------- */
  function route() { const h = location.hash.slice(1); st.page = PAGES.some(p => p[0] === h) ? h : 'overview'; render(); }
  if (!Q.SITES[st.site]) st.site = 'factory';
  shell(); window.addEventListener('hashchange', route); route();
  new MutationObserver(() => render()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => render()); } catch (e) { }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { const m = $('#modal'); m.style.display = 'none'; m.innerHTML = ''; } });
}
