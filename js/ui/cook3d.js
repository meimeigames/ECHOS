'use strict';
// Готовка в 3D — как у ремесленных станций: подходишь к огню, и он перед тобой целиком.
// Что за огонь — то и видишь: костёр под открытым небом (тренога, камни, лес вокруг), очаг в доме
// (каменный свод, хозяйский казан на крюке), хлебная печь (кирпичный зев, жар внутри), углежогная яма.
// Слева — в чём готовить (своя посуда и та, что есть у огня), справа — сумка с продуктами.
// Продукты летят в котёл (плеск, пар) или на сковороду (шипение). Когда положено от двух до четырёх —
// «Готовить», и работа руками зависит от посуды:
//   котелок, казан, горшок — мешать половником, когда он проходит над пузырём;
//   сковорода, прутик, под печи — держать жар: зажми — сильнее, отпусти — слабее.
// Готовое раскладывается по мискам и тарелкам из сумки, остаток — в котле. Котёл на сильном огне —
// горячий: «Убавить огонь», потом есть. Итог — та же оценка { ok, q }, что у прежней мини-игры.
(function (E) {
  const UI = E.UI, G = E.G, D = E.D, COL = UI.COL;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k, sm = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const nm = (b) => (b === 'water' ? 'Вода' : D.items[b] ? D.items[b].n : b);
  const hex = (c) => { c = String(c).replace('#', ''); if (c.length === 3) c = c.split('').map((v) => v + v).join(''); return [parseInt(c.slice(0, 2), 16) || 0, parseInt(c.slice(2, 4), 16) || 0, parseInt(c.slice(4, 6), 16) || 0]; };
  const tone = (c, k) => { const v = hex(c); return 'rgb(' + v.map((x) => Math.round(k >= 0 ? x + (255 - x) * k : x * (1 + k))).join(',') + ')'; };
  const rgba = (c, a) => 'rgba(' + hex(c).join(',') + ',' + a + ')';
  const KCOL = { meat: '#9a4a2a', fish: '#d8c8a0', grain: '#d0a860', veg: '#9ab850', fruit: '#c03040', nut: '#9a6a34', sweet: '#e0a030', dairy: '#f4f0e4', mush: '#8a6a40', herb: '#5a8a3a', drink: '#c88a28', spice: '#a85a2a', water: '#7aa8d0', misc: '#a88060' };
  // ---------- камера и рисование в перспективе ----------
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  function camera(k, cx, cy, f, sh) {
    const eye = [sh[0], lerp(5.0, 5.6, k) + sh[1], lerp(10.5, 8.2, k)], tg = [0, lerp(1.9, 1.4, k), 0];
    const fw = norm(sub(tg, eye)), rt = norm(cross(fw, [0, 1, 0])), up = cross(rt, fw);
    return { eye, f, P(x, y, z) { const d = [x - eye[0], y - eye[1], z - eye[2]], zz = Math.max(0.05, dot(d, fw)); return [cx + dot(d, rt) * f / zz, cy - dot(d, up) * f / zz, zz]; } };
  }
  function poly(c, C, pts, fill, stroke, lw) {
    c.beginPath(); pts.forEach((p, i) => { const q = C.P(p[0], p[1], p[2]); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }); c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.lineWidth = lw || 1; c.strokeStyle = stroke; c.stroke(); }
  }
  function box(c, C, x0, y0, z0, x1, y1, z1, col, o) {
    o = o || {}; const e = C.eye;
    if (e[2] > z1) poly(c, C, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], o.front || tone(col, -0.12), o.line);
    if (e[0] < x0) poly(c, C, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], tone(col, -0.32), o.line);
    if (e[0] > x1) poly(c, C, [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], tone(col, -0.38), o.line);
    if (e[1] > y1) poly(c, C, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], o.top || tone(col, 0.12), o.line);
  }
  function ring(C, x, y, z, rx, rz, n) { const out = []; for (let i = 0; i < (n || 32); i++) { const a = i / (n || 32) * TAU; out.push(C.P(x + Math.cos(a) * rx, y, z + Math.sin(a) * rz)); } return out; }
  function path(c, pts) { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); }
  function glow(c, x, y, r, col, a) { const g = c.createRadialGradient(x, y, 0, x, y, Math.max(1, r)); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
  // сосуд: бок полосой по силуэту, тёмное нутро, варево, обод
  function vesselDraw(c, C, v, x, y, z, fill, lumps, now, heat) {
    const kind = v.kind;
    const R = kind === 'kazan' ? 1.25 : kind === 'pan' ? 1.15 : kind === 'clay' ? 0.85 : 1.0, Hh = kind === 'kazan' ? 1.05 : kind === 'pan' ? 0.28 : kind === 'clay' ? 1.25 : 1.15;
    const col = kind === 'kazan' || kind === 'pan' ? '#34302e' : kind === 'clay' ? '#b0603a' : '#b8683a';
    const n = 28, bot = [], top = [];
    for (let i = 0; i <= n; i++) {
      const a = Math.PI * i / n, belly = kind === 'clay' ? 1.12 : kind === 'pan' ? 1 : 0.92;
      bot.push(C.P(x + Math.cos(a) * R * belly * (kind === 'kazan' ? 0.6 : 0.85), y, z + Math.sin(a) * R * 0.85 * belly * (kind === 'kazan' ? 0.6 : 1)));
      top.push(C.P(x + Math.cos(a) * R, y + Hh, z + Math.sin(a) * R));
    }
    // бок
    c.beginPath(); bot.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
    const mid = C.P(x, y + Hh * 0.45, z + R * 1.05);
    for (let i = top.length - 1; i >= 0; i--) c.lineTo(top[i][0], top[i][1]);
    c.closePath();
    const L = C.P(x - R, y, z), Rr = C.P(x + R, y, z), g = c.createLinearGradient(L[0], 0, Rr[0], 0);
    g.addColorStop(0, tone(col, -0.55)); g.addColorStop(0.35, tone(col, 0.18)); g.addColorStop(0.55, tone(col, 0.05)); g.addColorStop(1, tone(col, -0.6));
    c.fillStyle = g; c.fill(); c.lineWidth = 1.5; c.strokeStyle = 'rgba(0,0,0,0.6)'; c.stroke();
    // отсвет огня снизу
    if (heat > 0) { const gp = C.P(x, y, z + R * 0.6); glow(c, gp[0], gp[1], C.f / gp[2] * R * 0.9, '#ff7020', 0.25 * heat); }
    if (kind === 'clay') { const p0 = C.P(x - R * 1.05, y + Hh * 0.6, z + R * 0.3), p1 = C.P(x + R * 1.05, y + Hh * 0.6, z + R * 0.3); c.strokeStyle = 'rgba(90,40,20,0.7)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(p0[0], p0[1]); c.quadraticCurveTo(mid[0], mid[1] + 6, p1[0], p1[1]); c.stroke(); }
    // нутро и варево
    const rim = ring(C, x, y + Hh, z, R, R);
    path(c, rim); c.fillStyle = '#140c08'; c.fill();
    const lv = v.level == null ? 0.6 : v.level;
    if (lv > 0.02) {
      const fy = y + Hh * (kind === 'pan' ? 0.6 : lerp(0.25, 0.86, lv)), fr = R * (kind === 'pan' ? 0.92 : lerp(0.8, 0.96, lv));
      const surf = ring(C, x, fy, z, fr, fr * 0.98);
      path(c, surf);
      const cp = C.P(x, fy, z), gg = c.createRadialGradient(cp[0], cp[1], 0, cp[0], cp[1], C.f / cp[2] * fr);
      gg.addColorStop(0, tone(fill, 0.25)); gg.addColorStop(1, tone(fill, -0.3)); c.fillStyle = gg; c.fill();
      // куски: каждый продукт — своим цветом, покачиваются в кипении
      lumps.forEach((l, i) => {
        const a = l.a + now / 2400 * (v.stir || 0.3), rr = l.r * fr * 0.75, lp = C.P(x + Math.cos(a) * rr, fy + 0.04 + Math.sin(now / 300 + i) * 0.02 * heat, z + Math.sin(a) * rr), s = C.f / lp[2] * (kind === 'pan' ? 0.22 : 0.16) * l.s;
        c.fillStyle = l.col; c.beginPath(); c.ellipse(lp[0], lp[1], s, s * 0.62, l.a, 0, TAU); c.fill(); c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1; c.stroke();
        c.fillStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.ellipse(lp[0] - s * 0.3, lp[1] - s * 0.2, s * 0.3, s * 0.15, 0, 0, TAU); c.fill();
      });
      // пузыри кипения
      if (kind !== 'pan' && heat > 0.15) for (let i = 0; i < 5; i++) {
        const t = (now / 700 + i * 0.37) % 1, a = i * 2.4 + Math.floor(now / 700 + i * 0.37) * 1.7, rr = (0.2 + (i * 0.17) % 0.6) * fr;
        const bp = C.P(x + Math.cos(a) * rr, fy + 0.02, z + Math.sin(a) * rr), bs = C.f / bp[2] * 0.08 * t * (0.5 + heat);
        c.strokeStyle = 'rgba(255,255,255,' + (0.5 * (1 - t)) + ')'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(bp[0], bp[1], bs, bs * 0.6, 0, 0, TAU); c.stroke();
      }
    }
    // обод
    path(c, rim); c.lineWidth = Math.max(2, C.f / C.P(x, y + Hh, z)[2] * 0.08); c.strokeStyle = kind === 'clay' ? '#8a4424' : tone(col, 0.25); c.stroke();
    c.lineWidth = 1; c.strokeStyle = 'rgba(0,0,0,0.5)'; c.stroke();
    // дужка котелка, ушки казана, ручка сковороды
    if (kind === 'pot') { const a = C.P(x - R, y + Hh, z), b = C.P(x + R, y + Hh, z), t = C.P(x, y + Hh + R * 1.25, z); c.strokeStyle = '#1a1210'; c.lineWidth = 4; c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(t[0], t[1] - (t[1] - a[1]) * 0.6, b[0], b[1]); c.stroke(); c.strokeStyle = '#8a8a92'; c.lineWidth = 2; c.stroke(); }
    if (kind === 'kazan') for (const sx of [-1, 1]) { const p = C.P(x + sx * (R + 0.15), y + Hh - 0.12, z), r = C.f / p[2] * 0.14; c.strokeStyle = '#141212'; c.lineWidth = 4; c.beginPath(); c.ellipse(p[0], p[1], r, r * 0.8, 0, 0, TAU); c.stroke(); c.strokeStyle = '#5a5656'; c.lineWidth = 2; c.stroke(); }
    if (kind === 'pan') { const a = C.P(x + R * 0.95, y + Hh * 0.7, z + 0.1), b = C.P(x + R + 1.9, y + Hh * 0.9 + 0.25, z + 0.5); c.strokeStyle = '#1a1210'; c.lineWidth = Math.max(5, C.f / a[2] * 0.16); c.lineCap = 'round'; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); c.strokeStyle = '#6a4424'; c.lineWidth *= 0.6; c.stroke(); c.lineCap = 'butt'; }
    return { R, Hh, top: y + Hh };
  }
  // языки пламени
  function flames(c, C, x, y, z, w, h, now, k) {
    const base = C.P(x, y, z), s = C.f / base[2];
    glow(c, base[0], base[1] - s * h * 0.4, s * (w + h) * 0.9, '#ff7a20', 0.25 + 0.2 * k);
    const n = 7;
    for (let L = 0; L < 3; L++) {
      const cols = ['#c8300a', '#ff8a1a', '#ffe08a'][L], hk = [1, 0.75, 0.45][L] * h * (0.35 + 0.65 * k), wk = [1, 0.7, 0.4][L] * w;
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n - 0.5, ph = now / (140 + i * 13) + i * 1.7 + L;
        const fh = hk * (0.55 + 0.45 * Math.abs(Math.sin(ph))) * (1 - Math.abs(u) * 1.2), fx = x + u * wk * 2;
        const b0 = C.P(fx - wk / n * 1.3, y, z), b1 = C.P(fx + wk / n * 1.3, y, z), tp = C.P(fx + Math.sin(ph * 1.3) * 0.12, y + fh, z);
        c.beginPath(); c.moveTo(b0[0], b0[1]); c.quadraticCurveTo(b0[0] - 2, (b0[1] + tp[1]) / 2, tp[0], tp[1]); c.quadraticCurveTo(b1[0] + 2, (b1[1] + tp[1]) / 2, b1[0], b1[1]); c.closePath();
        c.fillStyle = cols; c.globalAlpha = 0.85; c.fill(); c.globalAlpha = 1;
      }
    }
  }
  function logs(c, C, x, y, z, now) {
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * Math.PI + 0.3, dx = Math.cos(a) * 0.95, dz = Math.sin(a) * 0.5;
      const p0 = C.P(x - dx, y + 0.12, z - dz), p1 = C.P(x + dx, y + 0.12, z + dz), w = C.f / p0[2] * 0.22;
      c.strokeStyle = '#1a0e08'; c.lineWidth = w + 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); c.stroke();
      c.strokeStyle = i % 2 ? '#5a3418' : '#4a2a12'; c.lineWidth = w; c.stroke();
      c.strokeStyle = 'rgba(255,120,40,' + (0.5 + 0.3 * Math.sin(now / 200 + i)) + ')'; c.lineWidth = w * 0.25; c.stroke(); c.lineCap = 'butt';
    }
    for (let i = 0; i < 10; i++) { const a = i * 2.3, r = 0.2 + (i * 0.13) % 0.6, p = C.P(x + Math.cos(a) * r, y + 0.04, z + Math.sin(a) * r * 0.6); glow(c, p[0], p[1], C.f / p[2] * 0.18, '#ff5010', 0.6 + 0.3 * Math.sin(now / 150 + i)); }
  }
  function stones(c, C, x, y, z, n, rx, rz) {
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, p = C.P(x + Math.cos(a) * rx, y + 0.12, z + Math.sin(a) * rz), s = C.f / p[2] * 0.3;
      c.fillStyle = tone('#5a5650', -0.25 + (i % 3) * 0.08); c.beginPath(); c.ellipse(p[0], p[1], s, s * 0.7, a, 0, TAU); c.fill(); c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 1.2; c.stroke();
    }
  }

  // ======================================================================
  UI.cook3d = function (oven) {
    const CK = E.Cook, CW = E.Cookware, Gm = E.Gm;
    if (!CK || !CW) { CK && CK.mix0 ? CK.mix0(oven) : null; return; }
    const fire = CW.fireHere(oven ? 'OVEN' : null);
    if (!fire) { Gm.msg('Здесь нет огня.'); return; }
    const m0 = G.map;
    const s = { name: 'cook3d', full: true, phase: 'pick', t0: performance.now(), sel: 0, sel2: 0, list: [], toks: [], parts: [], msg: '', msgT: 0, shake: 0, shelf: 0, heat: CW.isLow(fire.key) ? 0.3 : 0.75, fire };
    const opts = () => CW.options(fire);
    const say = (t, col) => { s.msg = t; s.msgCol = col || '#e8d8b0'; s.msgT = performance.now(); };
    const curV = () => { const o = opts(); s.sel = clamp(s.sel, 0, Math.max(0, o.length - 1)); return o[s.sel]; };
    const vKind = (id) => ({ pot: 'pot', kazan: 'kazan', hearth_kazan: 'kazan', clay_pot: 'clay', oven_pot: 'clay', frypan: 'pan', spit: 'spit', oven_floor: 'floor' }[id] || 'pot');
    // подобрать посуду под то, что положено (если выбранная не годится)
    function autoVessel() {
      if (s.list.length < 1) return;
      const o = opts(), id = o[s.sel];
      if (s.manual && id && CW.fits(id, s.list, oven)) return;
      const ORDER = ['oven_floor', 'pot', 'kazan', 'clay_pot', 'frypan', 'hearth_kazan', 'oven_pot', 'spit'];
      const ok = o.filter((x) => CW.fits(x, s.list, oven)).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
      if (ok.length) s.sel = o.indexOf(ok[0]);
    }
    let raf = 0, alive = true, holding = false, last = performance.now();
    // ---------- продукты ----------
    const left = (b) => (b === 'water' ? CK.waterLeft() : Gm.count(b)) - s.list.filter((x) => x === b).length;
    function add(b, from) {
      if (s.phase !== 'pick') return false;
      if (s.shown) s.shown = null;
      if (s.list.length >= 4) { say('Больше четырёх в котёл не влезет.', '#e0a070'); s.shake = 0.2; return false; }
      if (left(b) <= 0) { say('Больше нет: ' + nm(b).toLowerCase() + '.', '#e09070'); return false; }
      s.list.push(b);
      autoVessel();
      const t = CK.tag(b);
      s.toks.push({ b, col: KCOL[t.k] || '#a88060', x: from[0], y: from[1], z: from[2], fx: from[0], fy: from[1], fz: from[2], t0: performance.now(), dur: 560, a: rnd(0, TAU), r: Math.sqrt(Math.random()), s: rnd(0.8, 1.25), state: 'fly' });
      return true;
    }
    function removeLast() { if (s.phase !== 'pick' || !s.list.length) return; s.list.pop(); s.toks.pop(); }
    // ---------- работа руками ----------
    function start() {
      if (s.phase !== 'pick') return;
      if (s.list.length < 2) { say('Положи хотя бы два продукта.', '#e0a070'); return; }
      const id = curV();
      if (!id || !CW.fits(id, s.list, oven)) { say(CK.vesselWhy(s.list, oven), '#e0a070'); s.shake = 0.25; return; }
      const need = {}; for (const b of s.list) if (b !== 'water') need[b] = (need[b] || 0) + 1;
      for (const b in need) if (Gm.count(b) < need[b]) { say('Не хватает: ' + nm(b).toLowerCase() + '.', '#e09070'); return; }
      if (s.list.filter((b) => b === 'water').length > CK.waterLeft()) { say('Не хватает воды.', '#e09070'); return; }
      const v = V(), stir = v.wet && CK.tag && s.list.some((b) => b === 'water' || /^milk/.test(b) || CK.tag(b).k === 'drink');
      const ease = Math.min(0.5, ((G.P.c && G.P.c.cooked) || 0) / 60);
      s.w = { stir, mech: stir ? 'arc' : 'hold', need: 5, tries: 3, good: 0, bad: 0, perfect: 0, ang: 0, zc: rnd(0, TAU), speed: 1 - ease * 0.35, zone: (stir ? 0.14 : 0.3) * (1 + ease * 0.8), win: 0.35, wv: 0, tgt: 0.5, tv: 0, ttgt: 0.5, prog: 0.25, t0: performance.now(), strike: null };
      s.phase = 'work';
      say(stir ? 'Мешай: жми, когда половник проходит над пузырём.' : 'Держи жар: зажми — сильнее, отпусти — слабее. Еда — в окошке.', '#ffe0a0');
    }
    const V = () => { const id = curV(); return Object.assign({ id, kind: vKind(id) }, CW.V[id] || {}); };
    function press() {
      const W = s.w; if (!W || s.phase !== 'work' || W.mech !== 'arc') return;
      const now = performance.now();
      if (W.strike && now - W.strike.t < 160) return;
      const d = Math.abs(((W.ang - W.zc) % TAU + TAU * 1.5) % TAU - Math.PI), good = d <= W.zone * Math.PI, perfect = d <= W.zone * Math.PI * 0.35;
      W.strike = { t: now, good };
      if (good) { W.good++; if (perfect) W.perfect++; W.zc = rnd(0, TAU); W.speed *= 1.08; s.shake = 0.25; burst(0, 2.2, 0, perfect ? 22 : 12, '#f0e0c0', 'drop'); if (W.good >= W.need) setTimeout(() => end(true), 260); }
      else { W.bad++; s.shake = 0.15; burst(0, 2.2, 0, 8, '#a08060', 'drop'); say('Мимо — пригорает у дна!', '#e09070'); if (W.bad >= W.tries) setTimeout(() => end(false), 260); }
    }
    function end(ok) {
      const W = s.w; if (!W || s.phase !== 'work') return;
      const q = clamp(W.mech === 'hold' ? W.prog : (W.good + W.perfect * 0.5) / Math.max(1, W.need * 1.25), 0, 1);
      const r = { ok, q: ok ? Math.max(0.35, q) : 0, perfect: W.perfect };
      const vs = CW.vessel(curV(), fire);
      let res = null;
      try { res = CK.finish(s.list.slice(), oven, r, { vessel: vs }); } catch (e) { console.error(e); }
      s.phase = 'done'; s.dt0 = performance.now(); s.res = res; s.ok = ok;
      s.heat = W.mech === 'hold' ? clamp(W.win + W.zone / 2, 0.2, 1) : s.heat;
      if (res) { say((ok ? (r.q > 0.85 ? 'Мастерски! ' : 'Готово: ') : 'Подгорело: ') + res.out[0].n + (res.served && res.served.text ? ' — ' + res.served.text : ''), ok ? '#ffe08a' : '#e09070'); burst(0, 2.4, 0, ok ? 40 : 20, ok ? '#ffe0a0' : '#706860', ok ? 'star' : 'smoke'); }
      s.shown = s.toks.slice(); s.shownV = curV(); s.list = []; s.toks = []; s.manual = 0;
    }
    function burst(x, y, z, n, col, kind) {
      for (let i = 0; i < n; i++) { const a = rnd(0, TAU), sp = kind === 'star' ? rnd(0.8, 3) : rnd(0.4, 1.6); s.parts.push({ x, y, z, vx: Math.cos(a) * sp, vy: rnd(1, 3), vz: Math.sin(a) * sp * 0.6, life: 0, max: rnd(0.5, 1.2), col, kind, r: rnd(0.03, 0.07) }); }
    }
    // ---------- шаг ----------
    function step(now) {
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (G.map !== m0 || !G.P || G.P.dead) { close(); return; }
      for (const k of s.toks) {
        if (k.state !== 'fly') continue;
        const u = clamp((now - k.t0) / k.dur, 0, 1), e = sm(u);
        k.x = lerp(k.fx, 0, e); k.z = lerp(k.fz, 0, e); k.y = lerp(k.fy, 2.4, e) + Math.sin(u * Math.PI) * 2;
        if (u >= 1) { k.state = 'in'; burst(0, 2.3, 0, 10, k.b === 'water' ? '#a8d0f0' : '#f0e8d8', 'drop'); s.shake = 0.12; }
      }
      const W = s.w;
      if (s.phase === 'work' && W) {
        if (W.mech === 'arc') { W.ang += dt * 3.0 * W.speed; if ((now - W.t0) / 1000 > 26) end(W.good >= Math.ceil(W.need * 0.6)); }
        if (W.mech === 'hold') {
          W.wv += (holding ? 2.6 : -2.2) * dt; W.wv = clamp(W.wv, -1.2, 1.2); W.win = clamp(W.win + W.wv * dt, 0, 1 - W.zone); if (W.win <= 0 || W.win >= 1 - W.zone) W.wv *= 0.3;
          if (Math.random() < dt * (0.9 + W.speed)) W.ttgt = clamp(W.ttgt + rnd(-0.45, 0.45) * W.speed, 0.05, 0.95);
          W.tv += (W.ttgt - W.tgt) * dt * 3 * W.speed; W.tv *= 0.92; W.tgt = clamp(W.tgt + W.tv * dt * 4, 0, 1);
          W.inside = W.tgt >= W.win && W.tgt <= W.win + W.zone;
          W.prog = clamp(W.prog + (W.inside ? 0.16 : -0.12) * dt * 1.2, 0, 1);
          s.heat = clamp(W.win + W.zone / 2, 0.1, 1);
          if (Math.random() < dt * 8 * s.heat) s.parts.push({ x: rnd(-0.8, 0.8), y: 1.6, z: rnd(-0.4, 0.4), vx: rnd(-0.2, 0.2), vy: rnd(0.6, 1.4), vz: 0, life: 0, max: rnd(0.8, 1.6), col: '#d8d0c8', kind: 'smoke', r: rnd(0.15, 0.3) });
          if (W.prog >= 1) end(true); else if (W.prog <= 0) end(false);
        }
      }
      // пар над котлом, искры костра
      if (Math.random() < dt * (3 + s.heat * 6)) s.parts.push({ x: rnd(-0.5, 0.5), y: 2.4, z: rnd(-0.4, 0.4), vx: rnd(-0.1, 0.1), vy: rnd(0.5, 1), vz: 0, life: 0, max: rnd(1.2, 2.2), col: '#f0ece8', kind: 'smoke', r: rnd(0.12, 0.25) });
      if (Math.random() < dt * 6 * s.heat) s.parts.push({ x: rnd(-0.6, 0.6), y: 0.4, z: rnd(-0.3, 0.3), vx: rnd(-0.4, 0.4), vy: rnd(1.5, 3.2), vz: 0, life: 0, max: rnd(0.5, 1.1), col: '#ffa040', kind: 'spark', r: 0.03 });
      for (const p of s.parts) {
        p.life += dt;
        if (p.kind === 'smoke') { p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 0.2; continue; }
        if (p.kind === 'spark') { p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= dt * 0.6; continue; }
        p.vy -= 7 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      }
      s.parts = s.parts.filter((p) => p.life < p.max);
      if (s.parts.length > 300) s.parts.splice(0, s.parts.length - 300);
      s.shake = Math.max(0, s.shake - dt * 1.6);
      UI.render();
      raf = requestAnimationFrame(step);
    }
    // ---------- ввод ----------
    const HK = ['Space', 'Enter', 'KeyE', 'NumpadEnter'];
    const kd = (ev) => { if (HK.includes(ev.code)) holding = true; };
    const ku = (ev) => { if (HK.includes(ev.code)) holding = false; };
    const pd = () => { if (s.phase === 'work') holding = true; };
    const pu = () => { holding = false; };
    function attach() { window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true); window.addEventListener('pointerdown', pd, true); window.addEventListener('pointerup', pu, true); }
    function detach() { window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true); window.removeEventListener('pointerdown', pd, true); window.removeEventListener('pointerup', pu, true); }
    function close() { if (!alive) return; alive = false; cancelAnimationFrame(raf); detach(); if (UI.top() === s) UI.pop(); }
    const potDish = () => G.P.inv.find((x) => x.b === 'dish' && x.pot && (!x.potAt || x.potAt === fire.key));
    function lowerFire() { const low = CW.isLow(fire.key); CW.setLow(fire.key, !low); s.heat = low ? 0.75 : 0.3; say(low ? 'Пламя снова встаёт.' : 'Поленья разгребены — ровные угли, котёл можно трогать.', '#e0c890'); }
    function eatPot() { const d = potDish(); if (!d) return; close(); Gm.use(d); }
    s.wheel = (dy) => { s.shelf = Math.max(0, s.shelf + (dy > 0 ? 1 : -1)); UI.render(); };
    s.key = (c) => {
      if (c.k === 'esc') { if (s.phase === 'work') { end(false); return; } if (s.list.length && s.phase === 'pick') { removeLast(); return; } close(); return; }
      if (s.phase === 'work') { if (['enter', 'act', 'fire', 'jump', 'wait'].includes(c.k) && s.w && s.w.mech === 'arc') press(); return; }
      if (s.phase === 'done') { if (['enter', 'act', 'jump'].includes(c.k)) { s.phase = 'pick'; s.res = null; s.shown = null; } return; }
      const o = opts();
      if (c.k === 'up' || c.k === 'down') { s.manual = 1; s.sel = (s.sel + (c.k === 'up' ? -1 : 1) + o.length) % Math.max(1, o.length); return; }
      if (c.k === 'left' || c.k === 'right') { const sh = shelfItems(); if (sh.length) s.sel2 = (s.sel2 + (c.k === 'left' ? -1 : 1) + sh.length) % sh.length; return; }
      if (c.k === 'act' && s.list.length < 4) { const sh = shelfItems(); if (sh[s.sel2]) { add(sh[s.sel2].b, [6, 3, 1]); return; } }
      if (['enter', 'jump'].includes(c.k)) start();
    };
    s.open = () => { attach(); raf = requestAnimationFrame(step); };
    s.close = () => { alive = false; cancelAnimationFrame(raf); detach(); };
    function shelfItems() {
      const out = [];
      if (CK.waterLeft() > 0) out.push({ b: 'water', q: CK.waterLeft() });
      const seen = new Set();
      for (const it of G.P.inv) { if (!CK.isIngr(it) || seen.has(it.b)) continue; seen.add(it.b); out.push({ b: it.b, q: Gm.count(it.b), it }); }
      return out;
    }
    // ---------- рисунок ----------
    s.draw = function (t) {
      const now = performance.now(), cw = t.cw, ch = t.ch;
      t.fill(0, 0, t.cols, t.rows, ' ', COL.text, null);
      const narrow = t.cols < 90;
      const LW = narrow ? 0 : clamp(Math.floor(t.cols * 0.25), 26, 36), RW = clamp(Math.floor(t.cols * (narrow ? 0.34 : 0.23)), 20, 32);
      const y0 = 1, H = t.rows - 2;
      const title = { CAMPFIRE: 'Костёр', HEARTH: 'Очаг', OVEN: 'Хлебная печь', KILN: 'Углежогная яма' }[fire.k] || 'Огонь';
      t.fill(0, 0, t.cols, 1, ' ', COL.text, COL.bar); t.panel(0, 0, t.cols, 1, 'strip');
      t.center(0, title + (CW.isLow(fire.key) ? ' · угли' : ' · огонь сильный'), COL.title);
      t.fill(0, t.rows - 1, t.cols, 1, ' ', COL.text, COL.bar); t.panel(0, t.rows - 1, t.cols, 1, 'strip', { flip: 1 });
      const foot = s.phase === 'work' ? (s.w.mech === 'arc' ? 'Пробел/щелчок — помешать, когда половник над пузырём' : 'Зажми Пробел/кнопку — жар сильнее, отпусти — слабее') + ' · Esc — бросить'
        : s.phase === 'done' ? 'Enter — готовить ещё · Esc — отойти' : '↑↓ — посуда · щёлкни продукт в сумке — в котёл · Enter — готовить · Esc — убрать последний / отойти';
      t.text(1, t.rows - 1, foot, COL.dim, COL.bar, t.cols - 2);
      const o = opts(), vid = curV(), fits = vid && s.list.length ? CW.fits(vid, s.list, oven) : true;
      // ---- слева: посуда и что выйдет ----
      if (LW) {
        t.box(0, y0, LW, H, COL.border, COL.panel, 'В чём готовить');
        o.forEach((id, i) => {
          const v = CW.V[id], y = y0 + 1 + i * 2, on = i === s.sel, ok = !s.list.length || CW.fits(id, s.list, oven);
          const bg = on ? COL.sel : COL.panel;
          t.fill(1, y, LW - 2, 2, ' ', COL.text, bg);
          t.text(5, y, v.n, on ? COL.selfg : ok ? '#f0e0b8' : '#8a8070', bg, LW - 8);
          t.text(5, y + 1, (v.wet && v.dry ? 'варить и жарить' : v.wet ? 'варить' : v.floor ? 'печь' : v.spit ? 'жарить на углях' : 'жарить') + ' · до ' + v.cap + (v.borrowed ? ' · хозяйский' : ''), COL.dim, bg, LW - 7);
          if (v.own) { const ic = UI.itemIcon({ b: v.own }); t.post.push((ctx) => { ctx.imageSmoothingEnabled = !UI.iconPx(); ctx.drawImage(ic, 1.3 * cw, y * ch + ch * 0.05, ch * 1.9, ch * 1.9); }); }
          t.hot(1, y, LW - 2, 2, () => { if (s.phase === 'pick') { s.sel = i; s.manual = 1; } UI.render(); });
        });
        const iy = y0 + 2 + o.length * 2;
        t.hline(2, iy, LW - 4, COL.border, '─');
        let yy = iy + 1;
        if (s.list.length) {
          t.text(2, yy++, 'В котле:', COL.accent, COL.panel);
          for (const b of s.list) t.text(3, yy++, '• ' + nm(b).toLowerCase(), '#e8d8b0', COL.panel, LW - 5);
          if (s.list.length >= 2) {
            const pre = CK.preview(s.list, oven), known = G.P.known && G.P.known.dishes && G.P.known.dishes[pre.name];
            t.text(2, yy++, 'Выйдет: ' + (pre.generic || known ? pre.name : '???'), '#ffe0a0', COL.panel, LW - 4);
          }
          if (!fits) t.text(2, yy++, 'Не годится: ' + (CW.V[vid] ? CW.V[vid].n.toLowerCase() : ''), '#e09070', COL.panel, LW - 4);
        } else t.text(2, yy++, 'Котёл пуст.', COL.dim, COL.panel);
        yy++;
        const cnt = (b) => Gm.count(b);
        t.text(2, yy++, 'Подать: мисок ' + cnt('bowl') + ', тарелок ' + cnt('dish_plate'), COL.dim, COL.panel, LW - 4);
        t.text(2, yy++, 'Вода: ' + (CK.waterFree() ? 'рядом' : CK.waterLeft() + ' глотк.'), COL.dim, COL.panel, LW - 4);
        // кнопки
        const by = y0 + H - 4;
        const btn = (x, w, lab, fn, hi, yb) => { const by2 = yb == null ? by : yb; t.box(x, by2, w, 3, hi ? COL.accent : COL.border, COL.panel); t.text(x + Math.max(1, Math.floor((w - lab.length) / 2)), by2 + 1, lab, hi ? '#fff0c8' : '#d8c8a8', COL.panel, w - 2); t.hot(x, by2, w, 3, fn); };
        if (s.phase === 'pick') btn(1, LW - 2, 'Готовить · Enter', () => start(), s.list.length >= 2 && fits);
        else if (s.phase === 'done') {
          const pd = potDish();
          btn(1, LW - 2, CW.isLow(fire.key) ? 'Раздуть огонь' : 'Убавить огонь', () => lowerFire(), !CW.isLow(fire.key) && !!pd, by - 6);
          if (pd) btn(1, LW - 2, 'Есть из ' + CK.potGen(pd.pot) + (CW.burnRisk(pd) ? ' (горячо!)' : ''), () => eatPot(), true, by - 3);
          btn(1, LW - 2, 'Готовить ещё · Enter', () => { s.phase = 'pick'; s.shown = null; }, false);
        }
      }
      // ---- справа: сумка ----
      const rx = t.cols - RW;
      t.box(rx, y0, RW, H, '#c8a868', COL.panel, 'Сумка');
      const sh = shelfItems(), per = 3, rowsN = Math.max(1, Math.floor((H - 3) / 4)), maxS = Math.max(0, Math.ceil(sh.length / per) - rowsN);
      s.shelf = clamp(s.shelf, 0, maxS);
      const vis = sh.slice(s.shelf * per, (s.shelf + rowsN) * per), cwid = Math.floor((RW - 2) / per);
      vis.forEach((e, i) => {
        const gx = rx + 1 + (i % per) * cwid, gy = y0 + 2 + Math.floor(i / per) * 4, idx = s.shelf * per + i, on = idx === s.sel2;
        const lf = left(e.b);
        t.post.push((ctx) => {
          const sz = Math.min(cwid * cw * 0.8, ch * 2.6), cx = (gx + (cwid - 1) / 2) * cw, cy = gy * ch + ch * 1.4;
          if (on && s.phase === 'pick') { ctx.strokeStyle = 'rgba(255,210,140,0.7)'; ctx.lineWidth = 2; ctx.strokeRect(gx * cw + 2, gy * ch + 2, (cwid - 1) * cw - 4, 4 * ch - 4); }
          ctx.globalAlpha = lf > 0 ? 1 : 0.35;
          if (e.b === 'water') { ctx.fillStyle = '#5a9ad8'; ctx.beginPath(); ctx.moveTo(cx, cy - sz * 0.42); ctx.quadraticCurveTo(cx + sz * 0.34, cy + sz * 0.05, cx, cy + sz * 0.36); ctx.quadraticCurveTo(cx - sz * 0.34, cy + sz * 0.05, cx, cy - sz * 0.42); ctx.fill(); ctx.strokeStyle = '#1a2a3a'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.ellipse(cx - sz * 0.1, cy, sz * 0.06, sz * 0.12, 0.3, 0, TAU); ctx.fill(); }
          else { ctx.imageSmoothingEnabled = !UI.iconPx(); ctx.drawImage(UI.itemIcon(e.it), cx - sz / 2, cy - sz / 2, sz, sz); }
          ctx.globalAlpha = 1;
          ctx.font = '700 ' + Math.round(ch * 0.72) + 'px ' + t.family; ctx.textAlign = 'right'; ctx.lineWidth = 3; ctx.strokeStyle = '#120a04';
          const lab = '×' + Math.max(0, lf); ctx.strokeText(lab, (gx + cwid - 1) * cw - 2, (gy + 3) * ch - 3); ctx.fillStyle = '#f0e0c0'; ctx.fillText(lab, (gx + cwid - 1) * cw - 2, (gy + 3) * ch - 3);
        });
        t.hot(gx, gy, cwid - 1, 4, () => { s.sel2 = idx; add(e.b, [5.5, 3, 1.5]); UI.render(); }, { tip: () => [nm(e.b) + ' ×' + Math.max(0, lf), e.b === 'water' ? 'Для похлёбки, каши, отвара' : ''] });
      });
      if (!sh.length) t.text(rx + 2, y0 + 2, 'Нечего готовить', COL.dim, COL.panel);
      if (maxS > 0) t.text(rx + 2, y0 + H - 2, 'колесо — листать', COL.dim, COL.panel);
      // ---- середина: огонь и посуда ----
      const Hp = t.rows * ch, tx0 = LW * cw, tx1 = rx * cw;
      const k = sm((now - s.t0) / 900);
      const shk = s.shake > 0 ? [Math.sin(now / 23) * s.shake * 0.12, Math.cos(now / 19) * s.shake * 0.1] : [0, 0];
      const C = camera(k, (tx0 + tx1) / 2, Hp * 0.55, Math.min(tx1 - tx0, Hp) * 1.3, shk);
      t.under = (ctx) => scene(ctx, C, tx0, tx1, Hp, now);
      // клик по котлу — вынуть последнее
      t.hot(LW, 3, rx - LW, t.rows - 8, () => { if (s.phase === 'work' && s.w.mech === 'arc') press(); else if (s.phase === 'pick') removeLast(); });
      if (s.msg && now - s.msgT < 3200) {
        const a = clamp(1 - (now - s.msgT - 2600) / 600, 0, 1), msg = s.msg, col = s.msgCol;
        t.post.push((ctx) => {
          ctx.save(); ctx.globalAlpha = a; ctx.font = '700 ' + Math.round(ch * 0.9) + 'px ' + t.family; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          const mx = (tx0 + tx1) / 2, my = ch * 2.6, w = Math.min(tx1 - tx0 - ch, ctx.measureText(msg).width + ch * 2);
          ctx.fillStyle = 'rgba(10,6,4,0.75)'; ctx.fillRect(mx - w / 2, my - ch * 0.8, w, ch * 1.6);
          ctx.strokeStyle = 'rgba(255,180,90,0.6)'; ctx.strokeRect(mx - w / 2 + 0.5, my - ch * 0.8 + 0.5, w - 1, ch * 1.6 - 1);
          ctx.fillStyle = col; ctx.fillText(msg, mx, my, w - ch); ctx.restore();
        });
      }
      // шкалы работы
      if (s.phase === 'work' && s.w) {
        const Wk = s.w;
        t.post.push((ctx) => {
          const mx = (tx0 + tx1) / 2, my = Hp - ch * 3.2;
          if (Wk.mech === 'hold') {
            // жар: окно (сколько огня) и где нужно (бегает)
            const bw = Math.min(tx1 - tx0 - ch * 4, ch * 20), x0 = mx - bw / 2;
            ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x0, my - 26, bw, 14);
            const g = ctx.createLinearGradient(x0, 0, x0 + bw, 0); g.addColorStop(0, '#3a2010'); g.addColorStop(1, '#ff7020'); ctx.fillStyle = g; ctx.globalAlpha = 0.5; ctx.fillRect(x0, my - 26, bw, 14); ctx.globalAlpha = 1;
            ctx.fillStyle = Wk.inside ? 'rgba(255,220,120,0.55)' : 'rgba(255,255,255,0.25)'; ctx.fillRect(x0 + Wk.win * bw, my - 28, Wk.zone * bw, 18);
            ctx.fillStyle = '#fff0c0'; ctx.fillRect(x0 + Wk.tgt * bw - 2, my - 32, 4, 26);
            ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x0, my - 5, bw, 10);
            const g2 = ctx.createLinearGradient(x0, 0, x0 + bw, 0); g2.addColorStop(0, '#a05020'); g2.addColorStop(1, '#ffd070'); ctx.fillStyle = g2; ctx.fillRect(x0, my - 5, bw * Wk.prog, 10);
            ctx.strokeStyle = 'rgba(255,220,160,0.5)'; ctx.strokeRect(x0 + 0.5, my - 4.5, bw - 1, 9);
            return;
          }
          const r = ch * 0.42;
          for (let i = 0; i < Wk.need; i++) { const x = mx + (i - (Wk.need - 1) / 2) * r * 2.8; ctx.beginPath(); ctx.arc(x, my, r, 0, TAU); ctx.fillStyle = i < Wk.good ? '#f0d890' : 'rgba(0,0,0,0.55)'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,230,180,0.6)'; ctx.stroke(); }
          for (let i = 0; i < Wk.tries; i++) { const x = mx + (i - (Wk.tries - 1) / 2) * r * 2.2, y = my + r * 2.6; ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, TAU); ctx.fillStyle = i < Wk.bad ? '#e05040' : 'rgba(255,255,255,0.12)'; ctx.fill(); }
        });
      }
    };
    // ---------- сцена: огонь по месту ----------
    function scene(c, C, tx0, tx1, Hp, now) {
      const Wp = UI.t.cols * UI.t.cw, k = fire.k, heat = s.heat;
      // фон
      if (k === 'CAMPFIRE' || k === 'KILN') {
        const day = E.Time ? clamp((E.Time.light(G.S.time) - 0.15) / 0.6, 0, 1) : 0.5;
        const bg = c.createLinearGradient(0, 0, 0, Hp); bg.addColorStop(0, tone('#1a2438', day * 0.5)); bg.addColorStop(0.55, tone('#2a2a30', day * 0.35)); bg.addColorStop(1, '#0a0806');
        c.fillStyle = bg; c.fillRect(0, 0, Wp, Hp);
        // лес силуэтом
        c.fillStyle = tone('#0c1410', day * 0.2);
        for (let i = -12; i <= 12; i++) { const b = C.P(i * 1.1, 0, -9), tp = C.P(i * 1.1, 3 + ((i * 37) % 5 + 5) % 5 * 0.5, -9), w = C.f / b[2] * 0.7; c.beginPath(); c.moveTo(b[0] - w, b[1]); c.lineTo(tp[0], tp[1]); c.lineTo(b[0] + w, b[1]); c.closePath(); c.fill(); }
        // земля
        poly(c, C, [[-14, 0, -9], [14, 0, -9], [14, 0, 6], [-14, 0, 6]], tone('#2a2418', day * 0.25));
      } else if (k === 'HEARTH') {
        c.fillStyle = '#120c0a'; c.fillRect(0, 0, Wp, Hp);
        // каменная стена и свод очага
        for (let r = 0; r < 9; r++) for (let i = -8; i <= 8; i++) { const off = r % 2 ? 0.6 : 0; poly(c, C, [[i * 1.2 + off, r * 0.6, -2.4], [i * 1.2 + off + 1.14, r * 0.6, -2.4], [i * 1.2 + off + 1.14, r * 0.6 + 0.56, -2.4], [i * 1.2 + off, r * 0.6 + 0.56, -2.4]], tone('#4a423a', ((i * 7 + r * 3) % 5) * 0.04 - 0.1)); }
        poly(c, C, [[-2.6, 0, -2.38], [2.6, 0, -2.38], [2.6, 3.4, -2.38], [-2.6, 3.4, -2.38]], '#0a0604');
        box(c, C, -3.4, 3.4, -2.6, 3.4, 4.0, -1.6, '#5a5048');
        poly(c, C, [[-10, 0, -2.4], [10, 0, -2.4], [10, 0, 6], [-10, 0, 6]], '#2a2018');
        for (let i = -6; i <= 6; i++) poly(c, C, [[i * 1.6, 0.002, -2.4], [i * 1.6 + 0.05, 0.002, -2.4], [i * 1.6 + 0.05, 0.002, 6], [i * 1.6, 0.002, 6]], 'rgba(0,0,0,0.3)');
      } else if (k === 'OVEN') {
        c.fillStyle = '#140e0a'; c.fillRect(0, 0, Wp, Hp);
        poly(c, C, [[-10, 0, -3], [10, 0, -3], [10, 0, 6], [-10, 0, 6]], '#2e2218');
        // кирпичный зев печи
        for (let r = 0; r < 15; r++) for (let i = -10; i <= 10; i++) { const off = r % 2 ? 0.35 : 0; poly(c, C, [[i * 0.7 + off, r * 0.45, -1.6], [i * 0.7 + off + 0.66, r * 0.45, -1.6], [i * 0.7 + off + 0.66, r * 0.45 + 0.42, -1.6], [i * 0.7 + off, r * 0.45 + 0.42, -1.6]], tone('#9a4a2a', ((i * 5 + r * 3) % 4) * 0.05 - 0.15)); }
        const mouth = []; for (let i = 0; i <= 16; i++) { const a = Math.PI * i / 16; mouth.push(C.P(Math.cos(a) * 1.8, 1.0 + Math.sin(a) * 1.4, -1.58)); }
        mouth.push(C.P(-1.8, 1.0, -1.58)); mouth.push(C.P(-1.8, 0.4, -1.58)); mouth.push(C.P(1.8, 0.4, -1.58));
        c.beginPath(); mouth.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath();
        const mp = C.P(0, 1.2, -1.6), mg = c.createRadialGradient(mp[0], mp[1], 0, mp[0], mp[1], C.f / mp[2] * 2.2); mg.addColorStop(0, rgba('#ff8a30', 0.4 + heat * 0.5)); mg.addColorStop(1, '#1a0804'); c.fillStyle = mg; c.fill();
        box(c, C, -2.4, 0, -1.6, 2.4, 0.4, 0.6, '#7a3a24', { top: '#5a2a18' });
      }
      // огонь и опора
      const v = V(), vk = v.kind;
      if (k !== 'OVEN') {
        if (k === 'CAMPFIRE') stones(c, C, 0, 0, 0, 11, 1.35, 1.0);
        logs(c, C, 0, 0, 0, now);
        flames(c, C, 0, 0.15, 0, 0.9, 1.6, now, heat);
      } else flames(c, C, 0, 0.45, -1.3, 1.0, 0.8, now, heat);
      // тренога над костром для котелка
      const src = s.shown && s.phase === 'done' ? s.shown : s.toks, lumps = src.filter((q) => q.state === 'in').map((q) => ({ a: q.a, r: q.r, s: q.s, col: q.col }));
      const solid = lumps.filter((l) => l.col !== KCOL.water), wet = src.some((q) => q.b === 'water');
      const fill = wet ? (solid[0] ? tone(solid[0].col, 0.35) : '#6a8aa8') : solid[0] ? tone(solid[0].col, -0.2) : '#3a2a20';
      const level = vk === 'pan' ? 0.6 : clamp(0.2 + lumps.length * 0.18, 0, 1) * (s.phase === 'done' && s.shown ? (potDish() ? 0.85 : 0.12) : 1);
      if (vk === 'spit') {
        for (const sx of [-1.6, 1.6]) { const b = C.P(sx, 0, 0), tp = C.P(sx, 2.0, 0); c.strokeStyle = '#3a2412'; c.lineWidth = C.f / b[2] * 0.12; c.beginPath(); c.moveTo(b[0], b[1]); c.lineTo(tp[0], tp[1]); c.stroke(); }
        const a = C.P(-2, 1.9, 0), b = C.P(2.2, 1.9, 0); c.strokeStyle = '#6a4a2a'; c.lineWidth = 4; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
        lumps.forEach((l, i) => { const p = C.P(-1 + i * 0.6, 1.9, 0), sz = C.f / p[2] * 0.3; c.fillStyle = tone(l.col, -0.15 - heat * 0.2); c.beginPath(); c.ellipse(p[0], p[1], sz, sz * 0.8, now / 600 + i, 0, TAU); c.fill(); c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 1.2; c.stroke(); });
      } else if (vk === 'floor') {
        lumps.forEach((l, i) => { const p = C.P(-1 + i * 0.7, 0.42, -0.4), sz = C.f / p[2] * 0.42; c.fillStyle = tone('#c8904a', -heat * 0.2); c.beginPath(); c.ellipse(p[0], p[1], sz, sz * 0.55, 0, 0, TAU); c.fill(); c.strokeStyle = '#3a2010'; c.lineWidth = 1.5; c.stroke(); c.fillStyle = l.col; c.beginPath(); c.ellipse(p[0], p[1] - sz * 0.12, sz * 0.5, sz * 0.2, 0, 0, TAU); c.fill(); });
        const pp = C.P(1.8, 0.42, 0.4), pe = C.P(4.2, 0.6, 2.4); c.strokeStyle = '#6a4a2a'; c.lineWidth = 5; c.beginPath(); c.moveTo(pp[0], pp[1]); c.lineTo(pe[0], pe[1]); c.stroke();
      } else {
        const baseY = k === 'OVEN' ? 0.42 : vk === 'pot' ? 1.05 : 0.38;
        if (vk === 'pot' && k === 'CAMPFIRE') {
          const top = C.P(0, 3.6, 0);
          for (const [lx, lz] of [[-1.7, 0.9], [1.7, 0.9], [0, -1.6]]) { const b = C.P(lx, 0, lz); c.strokeStyle = '#2a1a0c'; c.lineWidth = C.f / b[2] * 0.1 + 2; c.beginPath(); c.moveTo(b[0], b[1]); c.lineTo(top[0], top[1]); c.stroke(); c.strokeStyle = '#5a3a1c'; c.lineWidth -= 2; c.stroke(); }
          const ch1 = C.P(0, baseY + 1.15 + 1.1, 0); c.strokeStyle = '#3a3a3e'; c.lineWidth = 2; c.setLineDash([4, 2]); c.beginPath(); c.moveTo(top[0], top[1]); c.lineTo(ch1[0], ch1[1]); c.stroke(); c.setLineDash([]);
        }
        if (vk === 'pot' && k === 'HEARTH') {
          // железный вертел-перекладина в очаге и цепь с крюком
          const a = C.P(-2.6, 3.0, -0.2), b = C.P(2.6, 3.0, -0.2), h = C.P(0, 3.0, -0.2), e = C.P(0, baseY + 1.15 + 1.1, 0);
          c.strokeStyle = '#16161a'; c.lineWidth = 6; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); c.strokeStyle = '#4a4a52'; c.lineWidth = 3; c.stroke();
          c.strokeStyle = '#3a3a40'; c.lineWidth = 2.5; c.setLineDash([5, 3]); c.beginPath(); c.moveTo(h[0], h[1]); c.lineTo(e[0], e[1]); c.stroke(); c.setLineDash([]);
        }
        if ((vk === 'kazan' || vk === 'pan') && k === 'CAMPFIRE') stones(c, C, 0, 0.1, 0.05, 3, 1.0, 0.7);
        vesselDraw(c, C, { kind: vk === 'floor' ? 'clay' : vk, level, stir: s.w && s.w.mech === 'arc' ? 1.5 : 0.3 }, 0, baseY, 0, fill, lumps, now, heat);
        // половник: ходит по кругу, мешать — когда над пузырём
        if (s.phase === 'work' && s.w && s.w.mech === 'arc') {
          const W = s.w, R = vk === 'kazan' ? 1.25 : vk === 'clay' ? 0.85 : 1.0, Hh = vk === 'kazan' ? 1.05 : vk === 'clay' ? 1.25 : 1.15, fy = baseY + Hh * 0.75;
          const zp = C.P(Math.cos(W.zc) * R * 0.6, fy, Math.sin(W.zc) * R * 0.6), zr = C.f / zp[2] * 0.22;
          glow(c, zp[0], zp[1], zr * 2.6, '#fff0b0', 0.4 + 0.2 * Math.sin(now / 90));
          c.strokeStyle = 'rgba(255,250,220,0.85)'; c.lineWidth = 2; c.beginPath(); c.ellipse(zp[0], zp[1], zr, zr * 0.6, 0, 0, TAU); c.stroke();
          const lp = C.P(Math.cos(W.ang) * R * 0.6, fy, Math.sin(W.ang) * R * 0.6), lt = C.P(Math.cos(W.ang) * R * 0.9 + 0.6, fy + 2.2, Math.sin(W.ang) * R * 0.5 + 0.5);
          c.strokeStyle = '#2a1a0c'; c.lineWidth = 6; c.beginPath(); c.moveTo(lp[0], lp[1]); c.lineTo(lt[0], lt[1]); c.stroke(); c.strokeStyle = '#8a5a2a'; c.lineWidth = 3.4; c.stroke();
          c.fillStyle = '#6a4424'; c.beginPath(); c.ellipse(lp[0], lp[1], C.f / lp[2] * 0.2, C.f / lp[2] * 0.1, 0, 0, TAU); c.fill();
          if (W.strike && now - W.strike.t < 300) { const a = 1 - (now - W.strike.t) / 300; c.strokeStyle = W.strike.good ? 'rgba(255,240,160,' + a + ')' : 'rgba(255,90,60,' + a + ')'; c.lineWidth = 3; c.beginPath(); c.ellipse(lp[0], lp[1], zr * (2 - a), zr * (1.2 - a * 0.6), 0, 0, TAU); c.stroke(); }
        }
      }
      // летящие продукты
      for (const q of s.toks) {
        if (q.state !== 'fly') continue;
        const p = C.P(q.x, q.y, q.z), sz = C.f / p[2] * 0.9;
        if (q.b === 'water') { c.fillStyle = 'rgba(120,180,230,0.85)'; c.beginPath(); c.ellipse(p[0], p[1], sz * 0.25, sz * 0.35, 0, 0, TAU); c.fill(); continue; }
        c.save(); c.translate(p[0], p[1]); c.rotate((performance.now() - q.t0) / 200); c.imageSmoothingEnabled = !UI.iconPx(); c.drawImage(UI.itemIcon({ b: q.b }), -sz / 2, -sz / 2, sz, sz); c.restore();
      }
      // частицы
      for (const p of s.parts) {
        const q = C.P(p.x, p.y, p.z), a = 1 - p.life / p.max, r = C.f / q[2] * p.r;
        if (p.kind === 'smoke') { c.fillStyle = rgba(p.col, 0.18 * a); c.beginPath(); c.arc(q[0], q[1], r * 2, 0, TAU); c.fill(); }
        else if (p.kind === 'spark') { c.fillStyle = rgba(p.col, a); c.fillRect(q[0] - 1, q[1] - 1, 2.5, 2.5); }
        else { c.fillStyle = rgba(p.col, a); c.beginPath(); c.arc(q[0], q[1], Math.max(1.2, r), 0, TAU); c.fill(); }
      }
      // тёплый свет огня по всей сцене
      const fp = C.P(0, 0.6, 0); glow(c, fp[0], fp[1], C.f * (0.9 + heat * 0.3 + 0.03 * Math.sin(now / 90)), '#ff8a30', 0.06 + heat * 0.08);
    }
    UI.push(s);
  };
})(window.EOF);
