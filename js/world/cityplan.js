'use strict';
// Большой город по-средневековому. Город и его посады — один план на все его земли сразу, а каждая земля
// вырезает из плана свой кусок: стена, улицы и кварталы идут через границы квадратов без швов.
//  • стена из прямых пролётов с башнями, ворота там, где главные улицы уходят в поля; вдоль стены изнутри — переулок;
//  • в середине — торговая площадь: ратуша, торговые ряды, колодец, позорный столб; рядом собор с колокольнями
//    и погостом при нём;
//  • в столице — замок со своим двором и стеной, в городе побольше — цитадель; у стены — монастырь с садом;
//  • главные улицы кривые, от площади к воротам; между ними — улочки и тупики, в больших кварталах — узкие переулки;
//  • дома — узкими лицами к улице, рядами стена к стене, за ними дворы и огороды; у знати — просторно, сады;
//    у бедноты — тесно, грязь; кожевни и мастерские — у реки и у стены; у каждых ворот — корчма;
//  • за стеной — посады вдоль дорог, огороды, поля с мельницами, виселица на развилке, стоянка торговцев.
// Новые миры (версия 7) строят так все города и столицы. В старых сохранениях так строятся только те города,
// в которых ещё не бывали (там, где был, город остаётся прежним — с твоими вещами и знакомыми улицами).
(function (E) {
  const U = E.U, T = E.T, TL = E.TL, C = E.C, MG = E.MapGen;
  const MW = C.MW, MH = C.MH, TAU = Math.PI * 2;
  const CP = E.CityPlan = {};
  // коды клеток плана
  const K = { CYARD: 18, NONE: 0, WALL: 1, GATE: 2, ST: 3, AL: 4, SQ: 5, OPEN: 6, BLD: 7, YARD: 8, FIELD: 9, GRAVE: 10, BAIL: 11, GARDEN: 12, LANE: 13, FB: 14, SOIL: 15, WATER: 16, MAIN: 17 };
  CP.K = K;
  const walkC = (k) => k === K.GATE || k === K.ST || k === K.AL || k === K.SQ || k === K.LANE || k === K.MAIN || k === K.BAIL;
  const streetC = (k) => k === K.ST || k === K.AL || k === K.SQ || k === K.LANE || k === K.MAIN;

  let cacheW = null, cache = new Map();
  const S = () => (E.G && E.G.S) || null;
  // большой ли город строить
  CP.enabled = function (W, s) {
    if (!s || (s.type !== 'capital' && s.type !== 'town')) return false;
    if (!s.parts || !s.parts.length) return false;
    if (W.ver >= 7) return true;
    if (W.ver !== 6) return false;
    const st = S();
    if (!st) return false;
    st.cityLay = st.cityLay || {};
    if (st.cityLay[s.id] == null) {
      // где уже бывал — там всё по-старому
      const keys = [s.region].concat(s.parts).map((id) => { const r = W.regions[id]; return 'o:' + r.x + ':' + r.y; });
      let seen = false;
      for (const k in st.maps || {}) if (keys.some((q) => k === q || k.startsWith(q + ':'))) { seen = true; break; }
      st.cityLay[s.id] = seen ? 0 : 1;
    }
    return st.cityLay[s.id] === 1;
  };
  CP.sidOf = function (W, g) {
    if (!g) return -1;
    if (g.settlement >= 0) return g.settlement;
    if (g.suburb != null) return g.suburb;
    return -1;
  };
  CP.plan = function (W, s) {
    if (cacheW !== W) { cacheW = W; cache = new Map(); }
    if (cache.has(s.id)) return cache.get(s.id);
    let p = null;
    try { p = gen(W, s); } catch (e) { console.warn('cityplan', e); p = null; }
    cache.set(s.id, p);
    return p;
  };
  CP._gen = (W, s) => gen(W, s);
  CP.cached = (W, sid) => (cacheW === W && cache.get(sid)) || null;
  // план для земли (или null — строить по-старому)
  CP.of = function (W, g) {
    const sid = CP.sidOf(W, g);
    if (sid < 0) return null;
    const s = W.settlements[sid];
    if (!CP.enabled(W, s)) return null;
    return CP.plan(W, s);
  };

  // ==================================================================
  function gen(W, s) {
    const In = MG._in;
    const rng = U.rng(W.seed, 'cityplan', s.id);
    const cap = s.type === 'capital';
    const core = W.regions[s.region];
    const regs = [core].concat((s.parts || []).map((id) => W.regions[id]));
    let rx0 = 1e9, ry0 = 1e9, rx1 = -1, ry1 = -1;
    for (const r of regs) { rx0 = Math.min(rx0, r.x); ry0 = Math.min(ry0, r.y); rx1 = Math.max(rx1, r.x); ry1 = Math.max(ry1, r.y); }
    const PW = (rx1 - rx0 + 1) * MW, PH = (ry1 - ry0 + 1) * MH, N = PW * PH, GX = rx0 * MW, GY = ry0 * MH;
    const ix = (x, y) => y * PW + x;
    const inP = (x, y) => x >= 0 && y >= 0 && x < PW && y < PH;
    const regAt = new Int32Array(N).fill(-1);
    for (const r of regs) {
      const ox = (r.x - rx0) * MW, oy = (r.y - ry0) * MH;
      for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) regAt[ix(ox + x, oy + y)] = r.id;
    }
    // вода: река остаётся (через неё мосты), море — не город
    const wet = new Uint8Array(N);
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
      const i = ix(x, y); if (regAt[i] < 0) continue;
      const wx = GX + x, wy = GY + y, b = In.biomeAt(W, wx, wy, null, null);
      if (b === 'ocean') { wet[i] = 3; continue; }
      const rv = In.riverAt(W, wx, wy, b);
      if (rv) wet[i] = rv;
    }
    const fp = (x, y) => inP(x, y) && regAt[ix(x, y)] >= 0;
    const ccx0 = (core.x - rx0) * MW + (MW >> 1), ccy0 = (core.y - ry0) * MH + (MH >> 1);
    // ---------- где встанет стена ----------
    const ph = [rng.next() * TAU, rng.next() * TAU, rng.next() * TAU];
    const wob = (a) => 1 + 0.05 * Math.sin(3 * a + ph[0]) + 0.035 * Math.sin(5 * a + ph[1]) + 0.025 * Math.sin(2 * a + ph[2]);
    const bx = PW / 2, by = PH / 2;
    const fits = (cx, cy, ax, ay) => {
      for (let k = 0; k < 144; k++) {
        const a = k / 144 * TAU, r = wob(a) * 1.06, c = Math.cos(a), sn = Math.sin(a);
        for (const f of [1, 0.8, 0.55, 0.3]) {
          const x = Math.round(cx + c * (ax * r * f + (f === 1 ? 5 : 0))), y = Math.round(cy + sn * (ay * r * f + (f === 1 ? 3 : 0)));
          if (!fp(x, y) || wet[ix(x, y)] === 3) return false;
        }
      }
      return true;
    };
    const cands = [[ccx0, ccy0]];
    for (const r of regs) if (r !== core) cands.push([ccx0 + Math.sign(r.x - core.x) * (MW >> 1), ccy0 + Math.sign(r.y - core.y) * (MH >> 1)]);
    // самый просторный овал: середина — в земле города или на её стыке с посадом, вытянутость — какая влезет
    let best = null;
    for (const [cx, cy] of cands) for (const r of [0.3, 0.4, 0.5, 0.65, 0.85, 1.1]) {
      let lo = 0, hi = bx * 1.1;
      for (let it = 0; it < 14; it++) { const a = (lo + hi) / 2; if (fits(cx, cy, a, a * r)) lo = a; else hi = a; }
      if (lo > 10 && (!best || lo * lo * r > best.ax * best.ay + 1)) best = { cx, cy, ax: lo, ay: lo * r };
    }
    if (!best) return null;
    const fK = regs.length >= 15 ? 0.7 : regs.length >= 7 ? 0.84 : 0.95;
    const ax = best.ax * fK, ay = best.ay * fK;
    if (ax < 20 || ay < 10) return null;
    const ccx = Math.round(best.cx), ccy = Math.round(best.cy);
    // многоугольник стены: прямые пролёты, на углах башни
    const nv = cap ? 22 : 16, poly = [];
    for (let i = 0; i < nv; i++) {
      const a = (i + (rng.next() - 0.5) * 0.5) / nv * TAU, r = wob(a) * (1 + (rng.next() - 0.5) * 0.05);
      poly.push([ccx + Math.cos(a) * ax * r, ccy + Math.sin(a) * ay * r]);
    }
    const inPoly = (px, py) => {
      let c = false;
      for (let i = 0, j = nv - 1; i < nv; j = i++) {
        const [xi, yi] = poly[i], [xj, yj] = poly[j];
        if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) c = !c;
      }
      return c;
    };
    const inside = new Uint8Array(N);
    const pbx0 = Math.max(0, Math.floor(ccx - ax * 1.2)), pbx1 = Math.min(PW - 1, Math.ceil(ccx + ax * 1.2));
    const pby0 = Math.max(0, Math.floor(ccy - ay * 1.2)), pby1 = Math.min(PH - 1, Math.ceil(ccy + ay * 1.2));
    for (let y = pby0; y <= pby1; y++) for (let x = pbx0; x <= pbx1; x++) if (fp(x, y) && inPoly(x + 0.5, y + 0.5)) inside[ix(x, y)] = 1;
    // расстояние от края изнутри (шагами по восьми сторонам): 1 — стена, 2 — переулок вдоль стены
    const din = new Uint8Array(N);
    {
      const q = [];
      for (let y = pby0; y <= pby1; y++) for (let x = pbx0; x <= pbx1; x++) {
        const i = ix(x, y); if (!inside[i]) continue;
        let edge = false;
        for (let dy = -1; dy <= 1 && !edge; dy++) for (let dx = -1; dx <= 1; dx++) { const a = x + dx, b = y + dy; if (!inP(a, b) || !inside[ix(a, b)]) { edge = true; break; } }
        if (edge) { din[i] = 1; q.push(i); }
      }
      for (let h = 0; h < q.length; h++) {
        const i = q[h], x = i % PW, y = (i / PW) | 0, d = din[i];
        if (d >= 60) continue;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const a = x + dx, b = y + dy; if (!inP(a, b)) continue; const j = ix(a, b); if (inside[j] && !din[j]) { din[j] = d + 1; q.push(j); } }
      }
    }
    const code = new Uint8Array(N);
    const dist = new Uint8Array(N); // 1 знать, 2 середина, 3 беднота
    for (let i = 0; i < N; i++) {
      if (!inside[i]) continue;
      if (din[i] === 1) code[i] = wet[i] ? K.WATER : K.WALL;
      else code[i] = wet[i] ? K.WATER : K.OPEN;
    }
    const objs = [], blds = [];
    const dbg = (tag) => { if (CP._snapAt === tag) CP._snap = code.slice(); if (!CP._dbg) return; const c = {}; for (let i = 0; i < N; i++) if (inside[i]) c[code[i]] = (c[code[i]] || 0) + 1; CP._dbg.push(tag + ' ' + JSON.stringify(c) + ' blds' + blds.length); };
    const obj = (x, y, t, o) => { objs.push(Object.assign({ x, y, t }, o || {})); };
    const objAt = new Set();
    const putObj = (x, y, t, o, okCodes) => {
      if (!inP(x, y)) return false;
      const i = ix(x, y);
      if (objAt.has(i) || wet[i] || regAt[i] < 0) return false;
      if (!(okCodes || [K.OPEN, K.YARD, K.SQ, K.BAIL, K.GARDEN, K.NONE]).includes(code[i])) return false;
      objAt.add(i); obj(x, y, t, o); return true;
    };
    // кисть улицы
    const paint = (x, y, w, k, force) => {
      const o = w === 3 ? -1 : 0, n = w === 3 ? 1 : w - 1;
      for (let dy = o; dy <= n; dy++) for (let dx = o; dx <= n; dx++) {
        const a = x + dx, b = y + dy; if (!fp(a, b)) continue;
        const i = ix(a, b), c = code[i];
        if (c === K.WALL) { code[i] = K.GATE; continue; }
        if (c === K.GATE || c === K.SQ || c === K.BAIL || c === K.GARDEN || c === K.GRAVE || c === K.BLD) continue;
        if (c === K.WATER || wet[i] === 3) { if (wet[i] !== 3) code[i] = k; continue; }
        if (!force && (c === K.MAIN || c === K.ST) && k !== K.MAIN) continue;
        if (c === K.NONE && !force && !inside[i]) { code[i] = k; continue; }
        code[i] = k;
      }
    };
    // ломаная по 4 сторонам
    const walk4 = (pts, fn) => {
      let [x, y] = pts[0].map(Math.round);
      fn(x, y);
      for (let k = 1; k < pts.length; k++) {
        const tx = Math.round(pts[k][0]), ty = Math.round(pts[k][1]), sx = x, sy = y;
        let guard = 0;
        while ((x !== tx || y !== ty) && guard++ < 2000) {
          const ddx = tx - x, ddy = ty - y;
          // шаг по той оси, по которой отстали от прямой (ровная лесенка, без комков)
          const L0 = Math.hypot(tx - sx, ty - sy) || 1, ex = Math.abs((x + Math.sign(ddx) - sx) * (ty - sy) - (y - sy) * (tx - sx)) / L0, ey = Math.abs((x - sx) * (ty - sy) - (y + Math.sign(ddy) - sy) * (tx - sx)) / L0;
          if (ddx && (!ddy || ex <= ey)) x += Math.sign(ddx); else y += Math.sign(ddy);
          fn(x, y);
        }
      }
    };
    const wiggle = (A, B, amp, step) => {
      const L = Math.hypot(B[0] - A[0], B[1] - A[1]), n = Math.max(1, Math.round(L / (step || 10)));
      const px = -(B[1] - A[1]) / (L || 1), py = (B[0] - A[0]) / (L || 1);
      const out = [A];
      for (let k = 1; k < n; k++) { const t = k / n, o = (rng.next() - 0.5) * 2 * amp * Math.sin(Math.PI * t); out.push([A[0] + (B[0] - A[0]) * t + px * o, A[1] + (B[1] - A[1]) * t + py * o]); }
      out.push(B);
      return out;
    };
    // ---------- торговая площадь ----------
    const sqW = cap ? 24 : 18, sqH = cap ? 13 : 10;
    let sq = null;
    for (let r = 0; r <= 22 && !sq; r++) for (let dy = -r; dy <= r && !sq; dy++) for (let dx = -r; dx <= r && !sq; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x0 = ccx + dx - (sqW >> 1), y0 = ccy + dy - (sqH >> 1);
      let ok = true;
      for (let y = y0 - 1; y <= y0 + sqH && ok; y++) for (let x = x0 - 1; x <= x0 + sqW && ok; x++) if (!inP(x, y) || code[ix(x, y)] !== K.OPEN) ok = false;
      if (ok) sq = { x: x0, y: y0, w: sqW, h: sqH };
    }
    if (!sq) return null;
    const sqc = { x: sq.x + (sq.w >> 1), y: sq.y + (sq.h >> 1) };
    for (let y = sq.y; y < sq.y + sq.h; y++) for (let x = sq.x; x < sq.x + sq.w; x++) {
      const cx = Math.min(x - sq.x, sq.x + sq.w - 1 - x), cy = Math.min(y - sq.y, sq.y + sq.h - 1 - y);
      if (cx + cy < 2) continue; // срезанные углы
      code[ix(x, y)] = K.SQ;
    }
    const rectFree = (x0, y0, w, h, okC) => {
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { if (!inP(x, y)) return false; const i = ix(x, y); if (!okC.includes(code[i]) || wet[i]) return false; }
      return true;
    };
    const regOf = (x, y) => regAt[ix(x, y)];
    const oneReg = (x0, y0, w, h) => { const a = regOf(x0, y0); return a >= 0 && a === regOf(x0 + w - 1, y0) && a === regOf(x0, y0 + h - 1) && a === regOf(x0 + w - 1, y0 + h - 1); };
    const isB = (x, y) => inP(x, y) && code[ix(x, y)] === K.BLD;
    // клетка у улицы и куда от неё строить
    const SIDE = { '0,-1': 't', '0,1': 'b', '-1,0': 'l', '1,0': 'r' };
    const front = (okC) => {
      const out = [];
      for (let y = 1; y < PH - 1; y++) for (let x = 1; x < PW - 1; x++) {
        const i = ix(x, y); if (!okC.includes(code[i]) || wet[i]) continue;
        for (const [dx, dy] of U.DIR4) { const c = code[ix(x + dx, y + dy)]; if (streetC(c)) { out.push({ x, y, dx, dy }); } }
      }
      return out;
    };
    // прямоугольник дома от клетки фасада вглубь квартала
    const rectFrom = (f, fw, dp) => {
      if (f.dy === -1) return { x: f.x - (fw >> 1), y: f.y, w: fw, h: dp, side: 't' };
      if (f.dy === 1) return { x: f.x - (fw >> 1), y: f.y - dp + 1, w: fw, h: dp, side: 'b' };
      if (f.dx === -1) return { x: f.x, y: f.y - (fw >> 1), w: dp, h: fw, side: 'l' };
      return { x: f.x - dp + 1, y: f.y - (fw >> 1), w: dp, h: fw, side: 'r' };
    };
    // клетка перед дверью (дверь — посреди фасада)
    const doorOut = (r) => r.side === 't' ? [r.x + (r.w >> 1), r.y - 1] : r.side === 'b' ? [r.x + (r.w >> 1), r.y + r.h] : r.side === 'l' ? [r.x - 1, r.y + (r.h >> 1)] : [r.x + r.w, r.y + (r.h >> 1)];
    // улица перед дверью — в той же земле, что и дом (иначе к двери не подойти, не перейдя границу)
    const doorSame = (r) => { const [x, y] = doorOut(r); return inP(x, y) && regOf(x, y) === regOf(r.x, r.y); };
    const canRect = (r, okC, terrace) => {
      if (!oneReg(r.x, r.y, r.w, r.h) || !doorSame(r)) return false;
      if (!rectFree(r.x, r.y, r.w, r.h, okC)) return false;
      // сзади и спереди — не впритык к чужому дому; сбоку — можно (ряд стена к стене)
      const vert = r.side === 't' || r.side === 'b';
      for (let x = r.x - 1; x <= r.x + r.w; x++) for (const y of [r.y - 1, r.y + r.h]) {
        if (!isB(x, y)) continue;
        if (vert) return false; // по оси вглубь
        if (!terrace || x < r.x || x >= r.x + r.w) return false;
      }
      for (let y = r.y - 1; y <= r.y + r.h; y++) for (const x of [r.x - 1, r.x + r.w]) {
        if (!isB(x, y)) continue;
        if (!vert) return false;
        if (!terrace || y < r.y || y >= r.y + r.h) return false;
      }
      return true;
    };
    const place = (type, r, d, extra) => {
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) code[ix(x, y)] = K.BLD;
      const b = Object.assign({ t: type, x: r.x, y: r.y, w: r.w, h: r.h, side: r.side, dist: d === 1 ? 'rich' : d === 3 ? 'poor' : d === 2 ? 'mid' : null, reg: regOf(r.x, r.y) }, extra || {});
      blds.push(b);
      return b;
    };
    const DN = { rich: 1, mid: 2, poor: 3 };
    // ---------- собор и ратуша — по сторонам площади (раньше улиц: главная улица их обходит) ----------
    const facing = (b) => b.side;
    const civic = (type, bw, bd, north) => {
      for (const sh of [0, -3, 3, -6, 6, -10, 10]) {
        const x0 = sqc.x - (bw >> 1) + sh, y0 = north ? sq.y - 1 - bd : sq.y + sq.h + 1;
        const r = { x: x0, y: y0, w: bw, h: bd, side: north ? 'b' : 't' };
        if (!oneReg(x0, y0, bw, bd) || !doorSame(r) || !rectFree(x0 - 1, y0 - 1, bw + 2, bd + 2, [K.OPEN])) continue;
        return place(type, r, 2);
      }
      return null;
    };
    const cNorth = (U.hash(W.seed, s.id, 'cath') & 1) === 0;
    const cath = civic('temple', cap ? 17 : 13, cap ? 10 : 8, cNorth);
    const cyard = [];
    if (cath) {
      cath.cathedral = 1; cath.dist = 'mid';
      // погост за собором: ряды могил, по дальнему краю — дорожка
      const dy = cNorth ? -1 : 1, yb = cNorth ? cath.y - 2 : cath.y + cath.h + 1;
      for (let k = 0; k < 6; k++) {
        const y = yb + dy * k;
        for (let x = cath.x; x < cath.x + cath.w; x++) { if (!inP(x, y)) continue; const i = ix(x, y); if (code[i] !== K.OPEN || wet[i] || din[i] < 3) continue; code[i] = k === 5 ? K.AL : K.CYARD; if (k < 5) cyard.push([x, y, k]); }
      }
    }
    const hall = civic('hall', cap ? 13 : 11, cap ? 8 : 7, !cNorth);
    if (hall) { hall.townhall = 1; hall.dist = 'mid'; }
    // ---------- ворота и главные улицы ----------
    const exits = [];
    const cxCol = (core.x - rx0) * MW + (MW >> 1), cyRow = (core.y - ry0) * MH + (MH >> 1);
    const dirs = [[0, -1, cxCol, 0], [0, 1, cxCol, PH - 1], [-1, 0, 0, cyRow], [1, 0, PW - 1, cyRow]];
    for (const [dx, dy, tx, ty] of dirs) {
      // выход — на краю земель города, там, где к нему подходит дорога соседних краёв
      let ex = tx, ey = ty;
      if (!fp(ex, ey)) {
        // земли нет — до края стены и чуть за неё
        let x = sqc.x, y = sqc.y, last = null;
        for (let k = 0; k < 400; k++) { x += dx; y += dy; if (!fp(x, y)) break; last = [x, y]; }
        if (!last) continue;
        [ex, ey] = last;
      }
      exits.push({ dx, dy, ex, ey });
    }
    if (cap) {
      // ещё двое ворот наискось
      const diag = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
      rng.shuffle(diag);
      for (const [dx, dy] of diag.slice(0, 2)) {
        let x = sqc.x, y = sqc.y, last = null;
        for (let k = 0; k < 400; k++) { x += dx * 2; y += dy; if (!fp(x, y)) break; last = [x, y]; }
        if (last && !inside[ix(last[0], last[1])]) exits.push({ dx, dy, ex: last[0], ey: last[1], diag: 1 });
      }
    }
    const sqEdge = (dx, dy) => [sqc.x + dx * ((sq.w >> 1) + 1), sqc.y + dy * ((sq.h >> 1) + 1)];
    const gates = [];
    for (const e of exits) {
      let A = sqEdge(Math.sign(e.dx), Math.sign(e.dy));
      const B = [e.ex, e.ey], pre = [];
      // собор или ратуша на пути — улица уходит с угла площади и идёт вдоль их боковой стены
      const blk = !e.dx && !e.diag ? [cath, hall].find((b) => b && (e.dy < 0 ? b.y < sq.y : b.y > sq.y)) : null;
      if (blk) {
        const x = blk.x - 3, y = e.dy < 0 ? blk.y - (blk === cath ? 9 : 2) : blk.y + blk.h + (blk === cath ? 8 : 1);
        A = [x, e.dy < 0 ? sq.y - 1 : sq.y + sq.h];
        pre.push(A, [x, y]);
      }
      const pts = pre.length ? pre.concat(wiggle(pre[pre.length - 1], B, Math.min(5, Math.hypot(B[0] - A[0], B[1] - A[1]) / 12), 16).slice(1)) : wiggle(A, B, Math.min(5, Math.hypot(B[0] - A[0], B[1] - A[1]) / 12), 16);
      e.cells = [];
      walk4(pts, (x, y) => { paint(x, y, 2, K.MAIN); e.cells.push([x, y]); });
    }
    // где улица прошла стену — ворота
    for (let y = pby0; y <= pby1; y++) for (let x = pbx0; x <= pbx1; x++) if (code[ix(x, y)] === K.GATE) gates.push({ x, y });
    dbg('mains');
    // ---------- замок / цитадель и монастырь у стены ----------
    const precincts = [];
    const richA = ((U.hash(W.seed, s.id, 'keep') >>> 0) % 1000) / 1000 * TAU;
    const precinct = (ang, w, h, kind) => {
      // как можно дальше от середины, но внутри стены и не на площади
      let got = null;
      for (let t = 0.95; t > 0.25 && !got; t -= 0.03) for (const da of [0, 0.15, -0.15, 0.3, -0.3, 0.5, -0.5, 0.8, -0.8, 1.2, -1.2]) {
        const a = ang + da, px = Math.round(ccx + Math.cos(a) * ax * t - w / 2), py = Math.round(ccy + Math.sin(a) * ay * t - h / 2);
        let ok = true;
        for (let y = py - 1; y <= py + h && ok; y++) for (let x = px - 1; x <= px + w && ok; x++) { if (!inP(x, y)) { ok = false; break; } const i = ix(x, y); if (wet[i] || din[i] < 3 || (code[i] !== K.OPEN)) ok = false; }
        if (ok) { got = { x: px, y: py, w, h, kind }; break; }
      }
      if (!got) return null;
      for (let y = got.y; y < got.y + h; y++) for (let x = got.x; x < got.x + w; x++) {
        const edge = x === got.x || y === got.y || x === got.x + w - 1 || y === got.y + h - 1;
        code[ix(x, y)] = edge ? K.WALL : (kind === 'mon' ? K.BAIL : K.BAIL);
      }
      // ворота двора — к площади
      const vx = sqc.x - (got.x + w / 2), vy = sqc.y - (got.y + h / 2);
      let gx, gy, out;
      if (Math.abs(vx) / w > Math.abs(vy) / h) { gx = vx > 0 ? got.x + w - 1 : got.x; gy = got.y + (h >> 1); out = [Math.sign(vx), 0]; }
      else { gy = vy > 0 ? got.y + h - 1 : got.y; gx = got.x + (w >> 1); out = [0, Math.sign(vy)]; }
      for (const k of [-1, 0, 1]) { const x = gx + (out[1] ? k : 0), y = gy + (out[0] ? k : 0); code[ix(x, y)] = K.GATE; gates.push({ x, y, inner: 1 }); }
      got.gate = { x: gx, y: gy, out };
      // от ворот двора — улица к площади
      const pts = wiggle([gx + out[0] * 2, gy + out[1] * 2], [sqc.x, sqc.y], 3, 10);
      for (const k of [-1, 0, 1]) { const x = gx + out[0] + (out[1] ? k : 0), y = gy + out[1] + (out[0] ? k : 0); if (inP(x, y) && code[ix(x, y)] === K.OPEN) code[ix(x, y)] = K.ST; }
      let stop = false;
      walk4(pts, (x, y) => { if (stop) return; const c = code[ix(x, y)]; if (c === K.SQ || (c === K.MAIN && Math.abs(x - gx) + Math.abs(y - gy) > 3)) { stop = true; return; } paint(x, y, 2, K.ST); });
      precincts.push(got);
      return got;
    };
    const prec2 = (a, w, h, k) => precinct(a, w, h, k) || precinct(a, Math.round(w * 0.8), Math.round(h * 0.8), k);
    const roomP = ax * ay;
    const keep = cap ? prec2(richA, 36, 20, 'keep') : (roomP > 1100 && rng.chance(0.7) ? prec2(richA, 24, 14, 'keep') : null);
    const mon = roomP > 1500 && (cap || rng.chance(0.6)) ? prec2(richA + Math.PI + (rng.next() - 0.5) * 1.4, cap ? 28 : 22, cap ? 16 : 13, 'mon') : null;
    // ---------- улицы: кривая сетка, где-то разорванная (тупики, длинные кварталы) ----------
    const hs = cap ? 13 : 12, vs = cap ? 21 : 19;
    const yLines = [], xLines = [];
    for (let y = sq.y - hs; y > pby0 + 2; y -= hs + rng.int(-2, 2)) yLines.push(y);
    for (let y = sq.y + sq.h + hs - 1; y < pby1 - 2; y += hs + rng.int(-2, 2)) yLines.push(y);
    yLines.push(sq.y - 1, sq.y + sq.h);
    for (let x = sq.x - vs; x > pbx0 + 2; x -= vs + rng.int(-4, 4)) xLines.push(x);
    for (let x = sq.x + sq.w + vs - 1; x < pbx1 - 2; x += vs + rng.int(-4, 4)) xLines.push(x);
    xLines.push(sq.x - 1, sq.x + sq.w);
    yLines.sort((a, b) => a - b); xLines.sort((a, b) => a - b);
    const sd = (W.seed + s.id * 31) | 0;
    const gridOK = (x, y) => inP(x, y) && inside[ix(x, y)] && din[ix(x, y)] >= 2 && [K.OPEN, K.WATER].includes(code[ix(x, y)]);
    // горизонтальные
    for (let j = 0; j < yLines.length; j++) {
      const y0 = yLines[j], phs = rng.next() * TAU;
      const yAt = (x) => Math.round(y0 + 2.6 * Math.sin(x / 21 + phs) + (U.noise(sd + 401, x / 15, j * 3.7) - 0.5) * 3);
      let cut = false, nextCut = pbx0 + rng.int(8, vs);
      let py = yAt(pbx0);
      for (let x = pbx0; x <= pbx1; x++) {
        if (x >= nextCut) { cut = (y0 !== sq.y - 1 && y0 !== sq.y + sq.h) && rng.chance(0.18); nextCut = x + vs + rng.int(-5, 5); }
        const y = yAt(x);
        if (!cut) for (let yy = Math.min(py, y); yy <= Math.max(py, y); yy++) for (const w of [0, 1]) if (gridOK(x, yy + w)) code[ix(x, yy + w)] = K.ST;
        py = y;
      }
    }
    // вертикальные
    for (let i = 0; i < xLines.length; i++) {
      const x0 = xLines[i], phs = rng.next() * TAU;
      const xAt = (y) => Math.round(x0 + 3.2 * Math.sin(y / 13 + phs) + (U.noise(sd + 402, y / 11, i * 3.1) - 0.5) * 3);
      let cut = false, nextCut = pby0 + rng.int(4, hs);
      let px = xAt(pby0);
      for (let y = pby0; y <= pby1; y++) {
        if (y >= nextCut) { cut = (x0 !== sq.x - 1 && x0 !== sq.x + sq.w) && rng.chance(0.2); nextCut = y + hs + rng.int(-3, 3); }
        const x = xAt(y);
        if (!cut) for (let xx = Math.min(px, x); xx <= Math.max(px, x); xx++) for (const w of [0, 1]) if (gridOK(xx + w, y)) code[ix(xx + w, y)] = K.ST;
        px = x;
      }
    }
    dbg('grid');
    // переулок вдоль стены и набережная у реки
    for (let y = pby0; y <= pby1; y++) for (let x = pbx0; x <= pbx1; x++) {
      const i = ix(x, y);
      if (code[i] !== K.OPEN) continue;
      if (din[i] === 2) { code[i] = K.AL; continue; }
      let nearW = false;
      for (const [dx, dy] of U.DIR8) { const a = x + dx, b = y + dy; if (inP(a, b) && code[ix(a, b)] === K.WATER) { nearW = true; break; } }
      if (nearW) code[i] = K.ST;
    }
    // ---------- кварталы: большие режем переулками ----------
    const comp = new Int32Array(N).fill(-1);
    const blocks = () => {
      comp.fill(-1);
      const out = [];
      for (let y = pby0; y <= pby1; y++) for (let x = pbx0; x <= pbx1; x++) {
        const i0 = ix(x, y);
        if (code[i0] !== K.OPEN || comp[i0] >= 0) continue;
        const id = out.length, cells = [i0]; comp[i0] = id;
        let x0 = x, x1 = x, y0 = y, y1 = y;
        for (let h = 0; h < cells.length; h++) {
          const i = cells[h], cx = i % PW, cy = (i / PW) | 0;
          x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); y0 = Math.min(y0, cy); y1 = Math.max(y1, cy);
          for (const [dx, dy] of U.DIR4) { const a = cx + dx, b = cy + dy; if (!inP(a, b)) continue; const j = ix(a, b); if (code[j] === K.OPEN && comp[j] < 0) { comp[j] = id; cells.push(j); } }
        }
        out.push({ id, cells, x0, x1, y0, y1 });
      }
      return out;
    };
    for (let pass = 0; pass < 2; pass++) {
      for (const b of blocks()) {
        const bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1;
        if (b.cells.length < 380) continue;
        // переулок поперёк длинной стороны; иногда — тупик (двор-колодец)
        const along = bw >= 34 && bw >= bh * 1.6 ? 'v' : bh >= 24 ? 'h' : bw >= 34 ? 'v' : null;
        if (!along) continue;
        const dead = rng.chance(0.35);
        if (along === 'v') {
          const x = b.x0 + Math.round(bw * (0.35 + rng.next() * 0.3));
          const ys = []; for (let y = b.y0; y <= b.y1; y++) if (comp[ix(x, y)] === b.id) ys.push(y);
          const cut = dead ? ys.slice(0, Math.ceil(ys.length * 0.6)) : ys;
          for (const y of (dead && rng.chance(0.5) ? ys.slice(ys.length - cut.length) : cut)) code[ix(x, y)] = K.AL;
        } else {
          const y = b.y0 + Math.round(bh * (0.4 + rng.next() * 0.2));
          const xs = []; for (let x = b.x0; x <= b.x1; x++) if (comp[ix(x, y)] === b.id) xs.push(x);
          const cut = dead ? xs.slice(0, Math.ceil(xs.length * 0.6)) : xs;
          for (const x of (dead && rng.chance(0.5) ? xs.slice(xs.length - cut.length) : cut)) code[ix(x, y)] = K.AL;
        }
      }
    }
    dbg('alleys');
    // ---------- кварталы по достатку ----------
    const kc = keep ? { x: keep.x + keep.w / 2, y: keep.y + keep.h / 2 } : sqc;
    for (let y = pby0; y <= pby1; y++) for (let x = pbx0; x <= pbx1; x++) {
      const i = ix(x, y); if (!inside[i]) continue;
      const r = Math.hypot((x - ccx) / ax, (y - ccy) / ay) + (U.noise(sd + 403, x / 19, y / 13) - 0.5) * 0.3;
      const dk = Math.hypot((x - kc.x) / ax, (y - kc.y) / ay);
      let nearRiver = false;
      for (let k = 2; k <= 6 && !nearRiver; k += 2) for (const [dx, dy] of U.DIR4) { const a = x + dx * k, b = y + dy * k; if (inP(a, b) && wet[ix(a, b)] && wet[ix(a, b)] !== 3) { nearRiver = true; break; } }
      dist[i] = (dk < 0.42 && r < 0.75) || r < 0.24 ? 1 : (r > 0.74 || (nearRiver && r > 0.35)) ? 3 : 2;
    }
    // ---------- здания ----------
    // особое здание: ближе к цели, в своём квартале
    const special = (type, fw, dp, target, want, okC) => {
      okC = okC || [K.OPEN];
      const fr = front(okC);
      const sc = (f) => Math.hypot(f.x - target.x, (f.y - target.y) * 1.6) + (want && dist[ix(f.x, f.y)] !== DN[want] ? 25 : 0);
      fr.sort((a, b) => sc(a) - sc(b));
      for (const f of fr.slice(0, 900)) for (const [a, b] of [[fw, dp], [dp, fw]]) {
        const r = rectFrom(f, a, b);
        if (canRect(r, okC, false)) return place(type, r, dist[ix(f.x, f.y)] || null);
      }
      return null;
    };
    // колокольни по бокам фасада собора
    if (cath) {
      const corners = cath.side === 't' ? [[cath.x - 1, cath.y], [cath.x + cath.w, cath.y]] : [[cath.x - 1, cath.y + cath.h - 1], [cath.x + cath.w, cath.y + cath.h - 1]];
      for (const [x, y] of corners) putObj(x, y, 'BELFRY', null, [K.OPEN, K.YARD]);
    }
    // город тесный — особых зданий меньше (иначе жить негде)
    const room = ax * ay, big = room > 1800, mid = room > 900;
    for (let k = 0; k < (cap && big ? 3 : big ? 1 : 0); k++) { const g = special('hall', 10, 6, { x: sq.x + (k % 2 ? sq.w + 6 : -6), y: sqc.y + (k - 1) * 8 }, 'mid'); if (g) g.guild = 1; }
    if (s.b.tavern) special('tavern', 11, 7, { x: sq.x + sq.w + 2, y: sq.y }, null);
    // торговые ряды — посреди площади
    blds.push({ t: 'market', x: sqc.x - 5, y: sqc.y - 2, w: 10, h: 5, side: 'b', dist: 'mid', reg: regOf(sqc.x - 5, sqc.y - 2), open: 1 });
    if (!oneReg(sqc.x - 5, sqc.y - 2, 10, 5)) blds.pop();
    // без храма, дворца и рядов город не живёт (священники, правитель, торг): если на площади не поместились — поближе к ней
    const must = (type, sizes, target, want) => { if (blds.some((b) => b.t === type)) return null; for (const [w, h] of sizes) { const b = special(type, w, h, target, want); if (b) return b; } return null; };
    if (s.b.temple) { const t = must('temple', [[13, 8], [11, 7], [9, 6], [9, 5], [7, 5]], sqc, null); if (t) t.cathedral = cap ? 1 : 0; }
    if (s.b.market && !blds.some((b) => b.t === 'market')) { const b = must('market', [[10, 5], [8, 4]], sqc, null); if (b) b.open = 1; }
    const palaceLate = cap && s.b.palace && !keep;
    // в замке — дворец и казарма; в цитадели — казарма; в монастыре — церковь, скрипторий, лекарня, сад
    const inPrec = (p, type, fw, dp) => {
      if (!p) return null;
      const cand = [];
      for (let y = p.y + 2; y < p.y + p.h - 2; y++) for (let x = p.x + 2; x < p.x + p.w - 2; x++) cand.push([x, y]);
      cand.sort((a, b) => Math.hypot(a[0] - (p.x + p.w / 2), a[1] - (p.y + p.h / 2)) - Math.hypot(b[0] - (p.x + p.w / 2), b[1] - (p.y + p.h / 2)));
      for (const [x, y] of cand) for (const [w, h] of [[fw, dp], [dp, fw]]) {
        const bx0 = x - (w >> 1), by0 = y - (h >> 1);
        if (bx0 < p.x + 2 || by0 < p.y + 2 || bx0 + w > p.x + p.w - 2 || by0 + h > p.y + p.h - 2) continue;
        if (!oneReg(bx0, by0, w, h) || !rectFree(bx0 - 1, by0 - 1, w + 2, h + 2, [K.BAIL])) continue;
        // дверь — к воротам двора
        const g = p.gate, vx = g.x - (bx0 + w / 2), vy = g.y - (by0 + h / 2);
        const side = Math.abs(vx) / w > Math.abs(vy) / h ? (vx > 0 ? 'r' : 'l') : (vy > 0 ? 'b' : 't');
        if (!doorSame({ x: bx0, y: by0, w, h, side })) continue;
        return place(type, { x: bx0, y: by0, w, h, side }, 1, { prec: p.kind });
      }
      return null;
    };
    if (keep) {
      if (cap && s.b.palace) inPrec(keep, 'palace', 15, 9);
      inPrec(keep, 'guard', 9, 6);
      putObj(keep.gate.x + keep.gate.out[0] * 2 + keep.gate.out[1] * 2, keep.gate.y + keep.gate.out[1] * 2 + keep.gate.out[0] * 2, 'BANNER', null, [K.OPEN, K.ST, K.MAIN, K.YARD]);
      for (let k = 0; k < 4; k++) { const x = keep.x + 2 + rng.int(0, keep.w - 5), y = keep.y + 2 + rng.int(0, keep.h - 5); putObj(x, y, k === 0 ? 'WELL' : k === 1 ? 'RACK' : k === 2 ? 'BANNER' : 'TROUGH', null, [K.BAIL]); }
    }
    if (mon) {
      inPrec(mon, 'chapel', 11, 7);
      inPrec(mon, 'library', 9, 6);
      inPrec(mon, 'herbal', 6, 5);
      // сад обители: цветы, кусты, колодец, могилы братии
      for (let y = mon.y + 1; y < mon.y + mon.h - 1; y++) for (let x = mon.x + 1; x < mon.x + mon.w - 1; x++) {
        const i = ix(x, y); if (code[i] !== K.BAIL) continue;
        if (U.noise(sd + 404, x / 4, y / 4) > 0.62) code[i] = K.GARDEN;
      }
      let gN = 0;
      for (let y = mon.y + 2; y < mon.y + mon.h - 2 && gN < 6; y += 2) for (let x = mon.x + 2; x < mon.x + mon.w - 2 && gN < 6; x += 2) {
        if (code[ix(x, y)] === K.BAIL && code[ix(x, y + 1)] === K.BAIL && Math.abs(x - mon.gate.x) + Math.abs(y - mon.gate.y) > 5) { code[ix(x, y)] = K.GRAVE; gN++; }
      }
      putObj(mon.x + (mon.w >> 1), mon.y + (mon.h >> 1), 'WELL', null, [K.BAIL, K.GARDEN]);
    }
    // ремёсла и заведения — по кварталам
    const gateIn = gates.filter((g) => !g.inner);
    const gx0 = gateIn.length ? gateIn[0] : sqc;
    const towards = (g, k) => ({ x: Math.round(g.x + (sqc.x - g.x) * k), y: Math.round(g.y + (sqc.y - g.y) * k) });
    if (palaceLate || (cap && s.b.palace && !blds.some((b) => b.t === 'palace'))) must('palace', [[15, 9], [13, 8], [11, 7], [10, 6], [9, 5], [8, 5]], kc, null);
    if (s.b.guard) special('guard', 9, 6, towards(gx0, 0.15), null);
    if (s.b.smith) { special('smithy', 7, 5, towards(gx0, 0.2), null); if (gateIn[2] && big) special('smithy', 7, 5, towards(gateIn[2], 0.2), null); }
    if (s.b.alch) special('alch', 7, 5, { x: sqc.x - 14, y: sqc.y - 10 }, 'mid');
    if (s.b.library && !mon) special('library', 9, 6, kc, 'rich');
    if (mid) special('bath', 8, 6, { x: sqc.x + 18, y: sqc.y + 12 }, 'mid');
    for (let k = 0; k < (big ? 3 : mid ? 2 : 1); k++) special('bakery', 7, 5, { x: sqc.x + Math.round(Math.cos(k * 2.1) * ax * 0.5), y: sqc.y + Math.round(Math.sin(k * 2.1) * ay * 0.5) }, 'mid');
    // у каждых ворот изнутри — корчма
    const seenG = [];
    for (const g of gateIn) { if (seenG.some((q) => Math.abs(q.x - g.x) + Math.abs(q.y - g.y) < 10) || seenG.length >= (big ? 6 : 2)) continue; seenG.push(g); special('pub', 8, 6, towards(g, 0.08), null); }
    const riverPt = (() => { for (let y = pby0; y <= pby1; y++) for (let x = pbx0; x <= pbx1; x++) if (code[ix(x, y)] === K.WATER) return { x, y }; return null; })();
    for (let k = 0; k < (big ? 3 : 1); k++) special('workshop', 7, 5, { x: sqc.x + Math.round(Math.cos(k * 2.4 + 1) * ax * 0.7), y: sqc.y + Math.round(Math.sin(k * 2.4 + 1) * ay * 0.7) }, 'poor');
    if (mid) special('brewery', 8, 5, riverPt || towards(gx0, 0.3), 'poor');
    special('tannery', 7, 5, riverPt || { x: ccx - Math.round(ax * 0.7), y: ccy }, 'poor');
    special('flea', 8, 4, towards(gateIn[1] || gx0, 0.25), 'poor');
    for (let k = 0; k < (cap && big ? 7 : big ? 3 : 1); k++) special('manor', rng.int(10, 12), rng.int(7, 8), { x: kc.x + Math.round(Math.cos(k * 1.3) * 20), y: kc.y + Math.round(Math.sin(k * 1.3) * 10) }, 'rich');
    // приходские церкви по концам города
    for (let k = 0; k < (cap && big ? 3 : big ? 1 : 0); k++) { const a = richA + 1 + k * TAU / 3; const c = special('chapel', 9, 6, { x: ccx + Math.round(Math.cos(a) * ax * 0.6), y: ccy + Math.round(Math.sin(a) * ay * 0.6) }, null); if (c) c.parish = 1; }
    dbg('specials');
    // ---------- дома ----------
    const homeSize = (d) => d === 1 ? [rng.int(8, 10), rng.int(7, 8)] : d === 3 ? [rng.int(4, 6), rng.int(5, 6)] : [rng.int(5, 7), rng.int(6, 7)];
    const fill = (okC, faub) => {
      for (const pass of [0, 1]) {
        const fr = front(okC).filter((f) => (pass === 0 ? f.dy !== 0 : f.dx !== 0));
        if (pass === 0) fr.sort((a, b) => a.y - b.y || a.x - b.x); else fr.sort((a, b) => a.x - b.x || a.y - b.y);
        for (const f of fr) {
          if (!okC.includes(code[ix(f.x, f.y)])) continue;
          const d = faub ? 3 : dist[ix(f.x, f.y)] || 2;
          const [fw, dp] = homeSize(d);
          // не влез — дом поуже и помельче (в кривом квартале места меньше)
          const sizes = [[fw, dp], [fw - 1, dp], [fw, dp - 1], [Math.max(4, fw - 2), Math.max(4, dp - 1)], [4, 4]];
          const ter = d !== 1 && rng.chance(0.85);
          for (const [a, b] of sizes) {
            if (a < 4 || b < 4) continue;
            const r = rectFrom(f, a, b);
            if (canRect(r, okC, ter)) { place('home', r, d, faub ? { faub: 1 } : null); break; }
          }
        }
      }
    };
    fill([K.OPEN], false);
    dbg('homes');
    // ---------- за стеной: посады вдоль дорог ----------
    // дороги соседних краёв через земли города (их строит сама земля; здесь — чтобы дома на них не встали)
    for (const r of regs) {
      const mask = W.roads[r.id] || 0, ox = (r.x - rx0) * MW, oy = (r.y - ry0) * MH, c0 = [ox + (MW >> 1), oy + (MH >> 1)];
      const ends = [];
      if (mask & 1) ends.push([c0[0], oy]); if (mask & 2) ends.push([ox + MW - 1, c0[1]]); if (mask & 4) ends.push([c0[0], oy + MH - 1]); if (mask & 8) ends.push([ox, c0[1]]);
      for (const e of ends) walk4([c0, e], (x, y) => { for (const [a, b] of [[x, y], [x + 1, y], [x, y + 1]]) { if (!fp(a, b)) continue; const i = ix(a, b); if (code[i] === K.NONE && !wet[i]) code[i] = K.LANE; } });
    }
    // полоса под дома по обе стороны главных улиц за стеной, ближе к воротам — гуще
    for (const e of exits) {
      if (!e.cells) continue;
      let outN = 0;
      for (const [x, y] of e.cells) {
        if (!fp(x, y) || inside[ix(x, y)]) continue;
        outN++;
        const depth = outN < 40 ? 11 : outN < 70 ? 8 : 0;
        if (!depth) continue;
        for (let dy = -depth; dy <= depth; dy++) for (let dx = -depth; dx <= depth; dx++) {
          const a = x + dx, b = y + dy; if (!fp(a, b)) continue;
          const i = ix(a, b);
          if (code[i] === K.NONE && !wet[i] && !inside[i]) code[i] = K.FB;
        }
      }
    }
    // за воротами — постоялый двор, кузня, конюшня
    for (const e of exits) {
      if (!e.cells) continue;
      const out = e.cells.find(([x, y]) => fp(x, y) && !inside[ix(x, y)] && Math.hypot(x - ccx, (y - ccy) * 2) > 6);
      if (!out) continue;
      const k = e.cells.indexOf(out), p = e.cells[Math.min(e.cells.length - 1, k + 6)];
      special(rng.chance(0.5) ? 'tavern' : 'pub', 10, 6, { x: p[0], y: p[1] }, null, [K.FB]);
      if (rng.chance(0.6)) special(rng.chance(0.5) ? 'smithy' : 'barn', 8, 5, { x: p[0], y: p[1] }, null, [K.FB]);
    }
    if (riverPt) special('tannery', 7, 5, riverPt, null, [K.FB]);
    fill([K.FB], true);
    // огороды за домами посада
    for (const b of blds) {
      if (!b.faub) continue;
      const back = b.side === 't' ? [0, 1] : b.side === 'b' ? [0, -1] : b.side === 'l' ? [1, 0] : [-1, 0];
      const len = rng.int(3, 6);
      for (let k = 1; k <= len; k++) {
        const x0 = back[0] > 0 ? b.x + b.w - 1 + k : back[0] < 0 ? b.x - k : b.x, y0 = back[1] > 0 ? b.y + b.h - 1 + k : back[1] < 0 ? b.y - k : b.y;
        const n = back[0] ? b.h : b.w;
        for (let q = 0; q < n; q++) { const x = back[0] ? x0 : x0 + q, y = back[0] ? y0 + q : y0; if (fp(x, y) && code[ix(x, y)] === K.FB && !wet[ix(x, y)]) code[ix(x, y)] = K.SOIL; }
      }
    }
    for (let i = 0; i < N; i++) if (code[i] === K.FB) code[i] = K.NONE;
    // поля за посадами
    for (let y = 1; y < PH - 1; y++) for (let x = 1; x < PW - 1; x++) {
      const i = ix(x, y);
      if (code[i] !== K.NONE || wet[i] || inside[i] || regAt[i] < 0) continue;
      const r = Math.hypot((x - ccx) / ax, (y - ccy) / ay);
      if (r < 1.15) continue;
      const v = U.noise(sd + 405, x / 9, y / 6);
      // межа: каждые несколько клеток — полоса травы
      if (v > 0.5 && (x % 11) && (y % 7)) code[i] = K.FIELD;
    }
    // мельницы на полях, виселица у дороги за воротами, стоянка торговцев
    let mills = 0;
    for (let k = 0; k < 600 && mills < (cap ? 3 : 2); k++) {
      const x = rng.int(2, PW - 3), y = rng.int(2, PH - 3);
      let ok = true; for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1; dx++) if (code[ix(x + dx, y + dy)] !== K.FIELD) { ok = false; break; }
      if (!ok) continue;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) code[ix(x + dx, y + dy)] = K.NONE;
      putObj(x, y, 'WINDMILL'); mills++;
    }
    const outside = (e, from, side) => {
      if (!e || !e.cells) return null;
      const cells = e.cells.filter(([x, y]) => fp(x, y) && !inside[ix(x, y)]);
      if (cells.length < from + 2) return null;
      const [x, y] = cells[from];
      const px = e.dy ? side : 0, py = e.dx ? side : 0;
      return [x + px * 4, y + py * 4];
    };
    const eG = exits[(U.hash(s.id, 'gal') >>> 0) % Math.max(1, exits.length)];
    const gp = outside(eG, 26, 1);
    if (gp) { putObj(gp[0], gp[1], 'GALLOWS'); putObj(gp[0] + 1, gp[1] + 2, 'GIBBET'); }
    const eC = exits[(U.hash(s.id, 'camp') >>> 0) % Math.max(1, exits.length)];
    const cpos = outside(eC === eG && exits.length > 1 ? exits[(exits.indexOf(eC) + 1) % exits.length] : eC, 14, -1);
    let camp = null;
    if (cpos) {
      const [x, y] = cpos;
      let ok = true;
      for (let dy = -2; dy <= 2 && ok; dy++) for (let dx = -3; dx <= 3; dx++) { const a = x + dx, b = y + dy; if (!fp(a, b) || ![K.NONE, K.FIELD].includes(code[ix(a, b)]) || wet[ix(a, b)] || !oneReg(x - 3, y - 2, 7, 5)) { ok = false; break; } }
      if (ok) {
        for (let dy = -2; dy <= 2; dy++) for (let dx = -3; dx <= 3; dx++) code[ix(x + dx, y + dy)] = K.YARD;
        putObj(x, y, 'CAMPFIRE', null, [K.YARD]); putObj(x - 2, y - 1, 'TENT', null, [K.YARD]); putObj(x + 2, y - 1, 'TENT', null, [K.YARD]); putObj(x + 2, y + 1, 'CART', null, [K.YARD]); putObj(x - 2, y + 1, 'HAY', null, [K.YARD]);
        camp = { x, y, reg: regOf(x, y) };
      }
    }
    // ---------- погост у собора ----------
    const graves = [];
    if (s.b.grave) for (const [x, y, k] of cyard) {
      if (k % 2 || (x - cyard[0][0]) % 2 || graves.length >= 16) continue;
      code[ix(x, y)] = K.GRAVE; graves.push({ x, y, n: graves.length });
    }
    // за стеной — кладбище бедноты, если у собора тесно
    if (s.b.grave && graves.length < 6) {
      const e = exits[(U.hash(s.id, 'cem') >>> 0) % Math.max(1, exits.length)], c = outside(e, 10, -1);
      if (c) for (let k = 0; k < 10; k++) { const x = c[0] - 4 + (k % 5) * 2, y = c[1] + 2 + ((k / 5) | 0) * 2; if (fp(x, y) && fp(x, y + 1) && [K.NONE, K.FIELD].includes(code[ix(x, y)]) && !wet[ix(x, y)]) { code[ix(x, y)] = K.GRAVE; graves.push({ x, y, n: graves.length }); } }
    }
    for (const g of graves) g.reg = regOf(g.x, g.y);
    // ---------- площадь и улицы: колодцы, фонари, скамьи ----------
    putObj(sqc.x + 6, sqc.y - 4, cap ? 'FOUNTAIN' : 'WELL', null, [K.SQ]);
    putObj(sq.x + 3, sq.y + 2, 'PILLORY', null, [K.SQ]);
    putObj(sq.x + sq.w - 4, sq.y + 2, 'NOTICE', null, [K.SQ]);
    putObj(sq.x + 3, sq.y + sq.h - 3, 'TROUGH', null, [K.SQ]);
    for (const [x, y] of [[sq.x + 2, sqc.y], [sq.x + sq.w - 3, sqc.y], [sqc.x - 8, sq.y + 1], [sqc.x + 8, sq.y + sq.h - 2]]) putObj(x, y, 'BENCH', null, [K.SQ]);
    // перекрёстки — площадки с колодцем
    let wells = 0;
    const wantW = Math.round((ax * ay) / (cap ? 300 : 260));
    for (let k = 0; k < 2000 && wells < wantW; k++) {
      const x = rng.int(pbx0 + 3, pbx1 - 3), y = rng.int(pby0 + 3, pby1 - 3), i = ix(x, y);
      if (code[i] !== K.ST || din[i] < 5 || Math.hypot(x - sqc.x, y - sqc.y) < 20) continue;
      let n = 0; for (const [dx, dy] of U.DIR4) if (streetC(code[ix(x + dx, y + dy)])) n++;
      if (n < 3) continue;
      // разрешить площадку 5×5 из незастроенного
      let ok = true;
      for (let dy = -2; dy <= 2 && ok; dy++) for (let dx = -2; dx <= 2; dx++) { const c = code[ix(x + dx, y + dy)]; if (!(streetC(c) || c === K.OPEN)) { ok = false; break; } }
      if (!ok) continue;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) code[ix(x + dx, y + dy)] = K.SQ;
      putObj(x, y, dist[i] === 1 ? 'FOUNTAIN' : 'WELL', null, [K.SQ]);
      wells++;
    }
    // ---------- что осталось внутри — дворы и сады ----------
    for (let i = 0; i < N; i++) if (code[i] === K.OPEN) code[i] = K.YARD;
    // фонари вдоль главных улиц — во дворике у края улицы
    let lc = 0;
    for (const e of exits) for (const [x, y] of e.cells || []) {
      if (!fp(x, y) || !inside[ix(x, y)] || (lc++ % 7)) continue;
      for (const [dx, dy] of U.DIR4) { const a = x + dx * 2, b = y + dy * 2; if (inP(a, b) && code[ix(a, b)] === K.YARD && putObj(a, b, 'LAMPPOST', null, [K.YARD])) break; }
    }
    // знамёна у главных ворот
    for (const g of gateIn) if ((U.hash(g.x, g.y, 7) & 3) === 0) for (const [dx, dy] of U.DIR8) if (putObj(g.x + dx * 2, g.y + dy * 2, 'BANNER', null, [K.NONE, K.FIELD, K.YARD])) break;
    // сторожевые башни на углах стены
    for (const [vx, vy] of poly) {
      const x = Math.round(vx), y = Math.round(vy);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const a = x + dx, b = y + dy; if (!fp(a, b)) continue; const i = ix(a, b); if (wet[i] || [K.GATE, K.MAIN, K.ST, K.BLD, K.SQ, K.LANE].includes(code[i])) continue; code[i] = K.WALL; }
    }
    // ---------- связность: все улицы — от площади ----------
    {
      const seen = new Uint8Array(N), q = [ix(sqc.x, sqc.y)]; seen[q[0]] = 1;
      const pass = (c) => walkC(c) || c === K.WATER || c === K.YARD || c === K.SOIL || c === K.NONE || c === K.FIELD || c === K.GARDEN || c === K.CYARD;
      for (let h = 0; h < q.length; h++) { const i = q[h], x = i % PW, y = (i / PW) | 0; for (const [dx, dy] of U.DIR4) { const a = x + dx, b = y + dy; if (!inP(a, b)) continue; const j = ix(a, b); if (seen[j] || regAt[j] < 0 || !pass(code[j])) continue; seen[j] = 1; q.push(j); } }
      // улица, до которой не дойти, — не улица
      let bad = 0;
      for (let i = 0; i < N; i++) if (streetC(code[i]) && !seen[i]) { code[i] = inside[i] ? K.YARD : K.NONE; bad++; }
      if (CP._dbg) CP._dbg.push("bad " + bad + " seen " + seen.reduce((a, b) => a + b, 0));
      // дом, у двери которого нет улицы, — снести (на его месте двор)
      for (const b of blds.slice()) {
        if (b.open) continue;
        const [dx2, dy2] = { t: [0, -1], b: [0, 1], l: [-1, 0], r: [1, 0] }[b.side];
        const dx0 = b.side === 'l' ? b.x : b.side === 'r' ? b.x + b.w - 1 : b.x + (b.w >> 1), dy0 = b.side === 't' ? b.y : b.side === 'b' ? b.y + b.h - 1 : b.y + (b.h >> 1);
        const ox = dx0 + dx2, oy = dy0 + dy2;
        if (inP(ox, oy) && seen[ix(ox, oy)] && (walkC(code[ix(ox, oy)]) || code[ix(ox, oy)] === K.YARD || code[ix(ox, oy)] === K.NONE)) continue;
        blds.splice(blds.indexOf(b), 1);
        for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) code[ix(x, y)] = inside[ix(x, y)] ? K.YARD : K.NONE;
      }
    }
    // ---------- жильё: кто где ----------
    const danger = (W.regions[s.region] && W.regions[s.region].danger) || 0;
    const homes = [];
    for (const b of blds) if (b.t === 'home' || b.t === 'manor') {
      const k = rng.next();
      if (b.t !== 'manor' && k < 0.04 + danger * 0.015) b.ruin = 2;
      else if (b.t !== 'manor' && k < 0.09 + danger * 0.015) b.ruin = 1;
      else homes.push(b);
    }
    // номер дома в земле (в порядке постройки)
    const perReg = new Map();
    for (const b of blds) {
      if (b.t !== 'home' && b.t !== 'manor') continue;
      if (b.ruin) continue;
      const n = perReg.get(b.reg) || 0; b.li = n; perReg.set(b.reg, n + 1);
    }
    // особые здания: в какой земле какое
    const spec = {};
    for (const b of blds) if (b.t !== 'home' && !spec[b.t]) spec[b.t] = b.reg;
    if (spec.temple == null && spec.chapel != null) spec.temple = spec.chapel;
    // дальний вид: стена и крыши
    const far = { poly: poly.map(([x, y]) => [GX + x, GY + y]), blds: blds.filter((b) => !b.ruin).map((b) => [GX + b.x, GY + b.y, b.w, b.h, b.t === 'temple' ? 2 : b.t === 'palace' ? 3 : b.dist === 'rich' || b.t === 'hall' ? 1 : 0]) };
    // где вода для причала
    let dockReg = -1;
    if (s.b.dock) { const cnt = new Map(); for (let i = 0; i < N; i++) if (wet[i] >= 2 && regAt[i] >= 0) cnt.set(regAt[i], (cnt.get(regAt[i]) || 0) + 1); let bv = 30; for (const [r, n] of cnt) if (n > bv) { bv = n; dockReg = r; } }
    let mineReg = -1;
    if (s.b.mine) { const mr = regs.filter((r) => r !== core && (r.biome === 'mountain' || r.features.includes('ore'))); mineReg = (mr[0] || regs[regs.length - 1]).id; }
    return {
      ok: 1, mineReg, sid: s.id, cap, GX, GY, PW, PH, rx0, ry0, code, dist, wet, inside, regAt, blds, objs, homes, spec, sq, sqc: { x: sqc.x, y: sqc.y }, ccx, ccy, ax, ay,
      gates, graves, camp, keep, mon, far, dockReg, regs: regs.map((r) => r.id), coreReg: core.id,
      lvl: { x: GX + sqc.x, y: GY + sqc.y },
    };
  }

  // ==================================================================
  // вырезать кусок плана в карту земли
  CP.stamp = function (m, W, p, g, rng) {
    const In = MG._in, I = MG.I;
    const s = W.settlements[p.sid];
    const ox = (g.x - p.rx0) * MW, oy = (g.y - p.ry0) * MH;
    const pi = (x, y) => (oy + y) * p.PW + ox + x;
    m.sett = s.id; m.city = s.id; m.cityCore = g.id === p.coreReg ? 1 : 0;
    m.reserve = new Uint8Array(MW * MH);
    m.stalls = m.stalls || {};
    m.cityLvl = p.lvl;
    const cu = E.Realms && E.Realms.cultOf ? E.Realms.cultOf(W, s.id) : null;
    m.race = cu ? (cu.succ ? 'succubus' : cu.race || 'human') : 'human';
    const cold = m.biome === 'tundra' || m.biome === 'ice', dry = m.biome === 'desert';
    const ground = dry ? T.SAND : cold ? T.SNOW : T.GRASS;
    const isW = (x, y) => TL[m.tiles[I(x, y)]].water;
    const sp = m.spots;
    sp.square = []; sp.street = []; sp.gate = []; sp.home = []; sp.field = sp.field || []; sp.rich = []; sp.poor = []; sp.beg = []; sp.merchants = []; sp.edge = [];
    let x0 = MW, y0 = MH, x1 = -1, y1 = -1;
    const yard = [];
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const j = pi(x, y), k = p.code[j], d = p.dist[j], i = I(x, y), t0 = m.tiles[i];
      if (k === K.NONE) {
        // за стеной: старые дороги краёв остаются; остальное — как было
        if (TL[t0].walk && !TL[t0].water && !TL[t0].link) sp.edge.push({ x, y });
        continue;
      }
      if (TL[t0].link || t0 === T.DOWN) { m.reserve[i] = 3; continue; }
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
      const inner = p.inside[j];
      // реку город не засыпает; ручьи и лужи — засыпает
      const river = p.wet[j] && p.wet[j] !== 3;
      switch (k) {
        case K.WALL: m.tiles[i] = isW(x, y) && river ? t0 : T.TOWNWALL; m.reserve[i] = 3; break;
        case K.GATE: m.tiles[i] = isW(x, y) ? T.BRIDGE : T.GATE; m.reserve[i] = 1; sp.gate.push({ x, y }); break;
        case K.MAIN: case K.ST: case K.LANE:
          m.tiles[i] = isW(x, y) && river ? T.BRIDGE : (inner ? (d === 1 && k !== K.MAIN ? T.FLAGS : T.COBBLE) : T.ROAD); m.reserve[i] = 1;
          if (TL[m.tiles[i]].walk) { sp.street.push({ x, y }); if (d === 1) sp.rich.push({ x, y }); else if (d === 3) sp.poor.push({ x, y }); }
          break;
        case K.AL:
          m.tiles[i] = isW(x, y) && river ? T.BRIDGE : (d === 3 ? T.MUD : T.COBBLE); m.reserve[i] = 1;
          sp.street.push({ x, y }); if (d === 3) sp.poor.push({ x, y }); else if (d === 1) sp.rich.push({ x, y });
          break;
        case K.SQ: m.tiles[i] = d === 1 ? T.FLAGS : T.COBBLE; m.reserve[i] = 1; sp.square.push({ x, y }); break;
        case K.BAIL: m.tiles[i] = T.FLAGS; m.reserve[i] = 1; break;
        case K.GARDEN: m.tiles[i] = rng.chance(0.5) ? T.FLOWERS : T.GRASS; m.reserve[i] = 3; break;
        case K.WATER: if (!isW(x, y)) m.tiles[i] = T.SHALLOW; m.reserve[i] = 3; break;
        case K.FIELD: if (!TL[t0].water && TL[t0].walk !== undefined) { m.tiles[i] = T.FIELD; sp.field.push({ x, y }); } m.reserve[i] = 3; break;
        case K.SOIL: if (!TL[t0].water) m.tiles[i] = T.SOIL; m.reserve[i] = 3; break;
        case K.GRAVE: case K.CYARD: m.tiles[i] = ground; m.reserve[i] = 3; break;
        case K.BLD: m.tiles[i] = ground; m.reserve[i] = 2; break;
        case K.YARD: default:
          m.tiles[i] = d === 3 ? (rng.chance(0.55) ? T.MUD : ground) : ground; m.reserve[i] = 3; yard.push([x, y, d]);
      }
    }
    m.settRect = x1 >= 0 ? { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } : null;
    // здания этой земли
    m.blds = m.blds || [];
    const mine = p.blds.filter((b) => b.reg === g.id);
    for (const b of mine) {
      const bx = b.x - ox, by = b.y - oy;
      const d = { t: [0, -1], b: [0, 1], l: [-1, 0], r: [1, 0] }[b.side];
      const dx0 = b.side === 'l' ? bx : b.side === 'r' ? bx + b.w - 1 : bx + (b.w >> 1), dy0 = b.side === 't' ? by : b.side === 'b' ? by + b.h - 1 : by + (b.h >> 1);
      const cx = dx0 + d[0], cy = dy0 + d[1];
      const spot = In.buildBuilding(m, rng, b.t, bx, by, b.w, b.h, T.WALL, cx, cy, s, b.side, b.dist);
      for (let y = by; y < by + b.h; y++) for (let x = bx; x < bx + b.w; x++) m.reserve[I(x, y)] = 2;
      if (b.cathedral) { spot.cathedral = 1; spot.tall = true; spot.mat = 'stone'; spot.roof = 'slate'; }
      if (b.townhall) { spot.townhall = 1; spot.tall = true; spot.mat = 'stone'; }
      if (b.guild) spot.guild = 1;
      if (b.prec === 'keep') { spot.mat = 'stone'; spot.roof = b.t === 'palace' ? 'palace' : 'slate'; spot.tall = true; }
      if (b.t === 'home' || b.t === 'manor') {
        if (b.ruin) { sp.home.push(spot); In.ruinHouse(m, rng, spot, b.ruin === 2); continue; }
        spot.pi = p.homes.indexOf(b);
        sp.home.push(spot);
        if (b.t === 'manor') (sp.manors = sp.manors || []).push(spot);
      } else if (!sp[b.t]) sp[b.t] = spot;
      else (sp[b.t + 's'] = sp[b.t + 's'] || []).push(spot);
    }
    // вещи плана
    for (const o of p.objs) {
      const x = o.x - ox, y = o.y - oy;
      if (x < 0 || y < 0 || x >= MW || y >= MH) continue;
      const i = I(x, y);
      if (m.reserve[i] === 2 || TL[m.tiles[i]].link) continue;
      const t = T[o.t]; if (t == null) continue;
      m.tiles[i] = t; m.reserve[i] = 3;
      if (o.t === 'CAMPFIRE') m.camps.push({ x, y });
    }
    // могилы
    for (const gv of p.graves) {
      const x = gv.x - ox, y = gv.y - oy;
      if (x < 0 || y < 0 || x >= MW || y >= MH) continue;
      const i = I(x, y);
      m.tiles[i] = T.GRAVE; m.reserve[i] = 3; m.feat[i] = { k: 'grave', text: null, sid: s.id, n: gv.n };
      (sp.grave = sp.grave || []).push({ x, y: Math.min(MH - 1, y + 1) });
    }
    // дворы: у знати — сад, у середины — яблони и поленницы, у бедноты — хлам
    for (const [x, y, d] of yard) {
      const i = I(x, y);
      if (m.tiles[i] !== ground && m.tiles[i] !== T.MUD) continue;
      // у самой улицы — пусто (чтобы не загораживать)
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const a = x + dx, b = y + dy; return a >= 0 && b >= 0 && a < MW && b < MH && (m.reserve[I(a, b)] === 1 || m.tiles[I(a, b)] === T.DOOR); })) continue;
      const r = rng.next();
      if (d === 1) { if (r < 0.1) m.tiles[i] = T.TREE; else if (r < 0.2) m.tiles[i] = T.FLOWERS; else if (r < 0.26) m.tiles[i] = T.HEDGE; else if (r < 0.28) m.tiles[i] = T.BENCH; }
      else if (d === 3) { if (r < 0.04) m.tiles[i] = T.BARREL; else if (r < 0.07) m.tiles[i] = T.CRATE; else if (r < 0.09) m.tiles[i] = T.SACK; else if (r < 0.1) m.tiles[i] = T.OUTHOUSE; else if (r < 0.12) m.tiles[i] = T.WOODPILE; }
      else { if (r < 0.07) m.tiles[i] = T.TREE; else if (r < 0.1) m.tiles[i] = T.WOODPILE; else if (r < 0.115) m.tiles[i] = T.OUTHOUSE; else if (r < 0.13) m.tiles[i] = T.HAY; else if (r < 0.2) m.tiles[i] = T.TALLGRASS; }
    }
    // площадь: если в этой земле её нет — перекрёстки главных улиц
    if (!sp.square.length) {
      const c = [MW >> 1, MH >> 1];
      sp.square = sp.street.slice().sort((a, b) => Math.hypot(a.x - c[0], a.y - c[1]) - Math.hypot(b.x - c[0], b.y - c[1])).slice(0, 24);
    }
    if (!sp.square.length && sp.edge.length) sp.square = sp.edge.slice(0, 12);
    const sqc = { x: p.sqc.x - ox, y: p.sqc.y - oy };
    if (sqc.x >= 0 && sqc.y >= 0 && sqc.x < MW && sqc.y < MH) m.settCenter = sqc;
    else { const q = sp.square[(sp.square.length >> 1)] || { x: MW >> 1, y: MH >> 1 }; m.settCenter = { x: q.x, y: q.y }; }
    if (!sp.edge.length) sp.edge = sp.street.filter((q, k) => k % 5 === 0);
    sp.patrol = sp.gate.filter((q, k) => k % 2 === 0).concat(sp.square.slice(0, 4), sp.street.filter((q, k) => k % 23 === 0));
    // нищие — у храмов и ворот, в бедных переулках
    for (const k of ['temple', 'chapel', 'tavern']) { const b = sp[k]; if (b && b.door) { const q = MG.findWalkNear(m, b.door.x + 1, b.door.y + (b.door.y <= b.rect.y ? -1 : 1)); if (q) sp.beg.push(q); } }
    for (const q of sp.poor) if (rng.chance(0.06)) sp.beg.push(q);
    for (const q of sp.gate) if (rng.chance(0.3)) sp.beg.push(q);
    // торговцы: на главной площади — двое; на стоянке у ворот — бродячие
    if (m.cityCore || (sqc.x >= 0 && sqc.x < MW && sqc.y >= 0 && sqc.y < MH)) {
      const sq = sp.square;
      for (let k = 0; k < 2 && sq.length; k++) { const q = sq[(k * 7 + 5) % sq.length]; sp.merchants.push({ x: q.x, y: q.y, kind: ['junk', 'tools', 'herbs', 'general'][(U.hash(s.id, k) >>> 0) % 4], idx: k }); }
    }
    if (p.camp && p.camp.reg === g.id) {
      const x = p.camp.x - ox, y = p.camp.y - oy;
      sp.merchants.push({ x: x + 1, y: y + 1, kind: ['general', 'junk', 'hunter', 'herbs', 'tools'][(U.hash(s.id, 'camp') >>> 0) % 5], idx: 9 });
      sp.merchants.push({ x: x - 1, y, kind: 'junk', idx: 10, night: 1 });
    }
    // кварталы по достатку — прямоугольниками 6×6 (для стражи, нищих, торговцев вразнос)
    m.districts = [];
    for (let by = 0; by < MH; by += 6) for (let bx = 0; bx < MW; bx += 6) {
      const c = [0, 0, 0, 0];
      for (let y = by; y < Math.min(MH, by + 6); y++) for (let x = bx; x < Math.min(MW, bx + 6); x++) { const j = pi(x, y); if (p.inside[j]) c[p.dist[j]]++; }
      const best = c[1] >= c[2] && c[1] >= c[3] ? 1 : c[3] > c[2] ? 3 : 2;
      if (c[1] + c[2] + c[3] < 10) continue;
      m.districts.push({ x: bx, y: by, x2: Math.min(MW - 1, bx + 5), y2: Math.min(MH - 1, by + 5), k: best === 1 ? 'rich' : best === 3 ? 'poor' : 'mid' });
    }
    // причал
    if (p.dockReg === g.id) { try { In.buildPier(m, rng, m.settCenter.x, m.settCenter.y); } catch (e) { /* */ } }
    // шахта — в земле с горами или рудой (иначе — в дальней земле города)
    if (s.b.mine && p.mineReg === g.id) {
      let q = null;
      for (let k = 0; k < 600 && !q; k++) {
        const x = rng.int(2, MW - 3), y = rng.int(2, MH - 3);
        if (m.reserve[I(x, y)] || !TL[m.tiles[I(x, y)]].walk || TL[m.tiles[I(x, y)]].water) continue;
        if ([T.MOUNTAIN, T.PEAK, T.ORE].some((t) => [m.tiles[I(x + 1, y)], m.tiles[I(x - 1, y)], m.tiles[I(x, y + 1)], m.tiles[I(x, y - 1)]].includes(t))) q = { x, y };
      }
      {
        if (!q) for (let k = 0; k < 600 && !q; k++) { const x = rng.int(2, MW - 3), y = rng.int(2, MH - 3); if (!m.reserve[I(x, y)] && TL[m.tiles[I(x, y)]].walk && !TL[m.tiles[I(x, y)]].water && !TL[m.tiles[I(x, y)]].link) q = { x, y }; }
        if (q) {
          m.tiles[I(q.x, q.y)] = T.MINE; m.reserve[I(q.x, q.y)] = 3;
          m.feat[I(q.x, q.y)] = { k: 'link', to: 'm:' + s.region + ':1', name: 'вход в шахту', mine: s.id };
          sp.mine = [q];
        }
      }
    }
    // свободные клетки дворов — под спуск в подземелье и святилище, если они есть в этой земле
    m.cityFree = [];
    for (const [x, y] of yard) {
      if (x < 2 || y < 2 || x > MW - 3 || y > MH - 3) continue;
      let ok = true;
      for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1; dx++) { const i = I(x + dx, y + dy); if (m.reserve[i] !== 3 || !TL[m.tiles[i]].walk || TL[m.tiles[i]].water) { ok = false; break; } }
      if (ok) m.cityFree.push({ x, y });
    }
    s.housesBuilt = p.homes.length;
  };
  // какая земля, если стоять в плане на клетке (x, y)
  CP.keyOfReg = function (W, rid) { const r = W.regions[rid]; return 'o:' + r.x + ':' + r.y; };
})(window.EOF);
