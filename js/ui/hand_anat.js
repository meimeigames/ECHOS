'use strict';
// Рука от первого лица — подробная, по анатомии. Заменяет прежнюю кисть из «сарделек»
// (капсулы и шары) в объёмной руке (js/ui/hand_gl.js); прежний плоский рисунок остаётся как был.
//
// Из чего собрана:
//  • пясть — четыре пястные кости под кожей (тыльная сторона чуть выгнута дугой, косточки видны),
//    ладонь с буграми большого пальца и мизинца и подушкой под пальцами;
//  • пальцы — по три фаланги, сечение не круглое: шире вбок, плоше сверху, полнее снизу;
//    суставы утолщены, сверху — бугорок, на сгибах — складки, на кончиках — подушечки;
//  • ногти — настоящие пластины по изгибу пальца: лунка у основания, светлый свободный край,
//    у женщин длиннее, у орков — когти;
//  • большой палец — от запястья: пястная кость, две фаланги, ноготь;
//  • тыльная сторона — сухожилия к костяшкам и вены (у мужской руки), костяшки краснее;
//  • запястье — овальное, с косточкой со стороны мизинца;
//  • ладонь — с линиями (сердца, ума, жизни) и складкой запястья; между большим и указательным — перепонка.
// Позы: open — раскрытая (пустая рука), grip — хват рукояти (ось Y), fist — кулак для удара.
// Пальцы сливаются с ладонью мягко, а между собой — почти без перепонки, чтобы кулак не стал варежкой;
// большой палец сливается только с ладонью, к пальцам он лишь прижат.
(function (E) {
  const UI = E.UI;
  const H = UI.HAND_SDF;
  if (!H) return;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smin = H.smin;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  // ============================================================
  // Формы
  // ============================================================
  // местная система отрезка: d — вдоль, w — тыл (наружу), u — вбок
  function frame(a, b, wHint) {
    const d = norm(sub(b, a));
    let w = sub(wHint, mul(d, dot(wHint, d)));
    if (len(w) < 1e-4) w = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    w = norm(w);
    const u = cross(d, w);
    return { d, w, u, L: len(sub(b, a)) };
  }
  // капсула с овальным сечением: ku — шире вбок, kwD — плоше с тыла, kwP — полнее с ладони
  function ecap(a, b, r0, r1, wHint, ku, kwD, kwP) {
    const F = frame(a, b, wHint), { d, w, u, L } = F, km = Math.min(ku, kwD, kwP);
    const f = (x, y, z) => {
      const px = x - a[0], py = y - a[1], pz = z - a[2];
      const s = px * d[0] + py * d[1] + pz * d[2], h = clamp(s / L, 0, 1);
      const qx = px - d[0] * h * L, qy = py - d[1] * h * L, qz = pz - d[2] * h * L;
      const qu = (qx * u[0] + qy * u[1] + qz * u[2]) / ku, qwr = qx * w[0] + qy * w[1] + qz * w[2], qw = qwr / (qwr > 0 ? kwD : kwP);
      const qd = qx * d[0] + qy * d[1] + qz * d[2];
      return (Math.sqrt(qu * qu + qw * qw + qd * qd) - (r0 + (r1 - r0) * h)) * km;
    };
    const r = Math.max(r0, r1) * Math.max(ku, kwD, kwP);
    return { f, box: bbox([a, b], r), F };
  }
  // эллипсоид с осями d, w, u
  function ellip(c, F, rd, rw, ru) {
    const km = Math.min(rd, rw, ru);
    const f = (x, y, z) => {
      const p = [x - c[0], y - c[1], z - c[2]];
      const a = dot(p, F.d) / rd, b = dot(p, F.w) / rw, e = dot(p, F.u) / ru;
      return (Math.sqrt(a * a + b * b + e * e) - 1) * km;
    };
    return { f, box: bbox([c], Math.max(rd, rw, ru)) };
  }
  const sphere = (c, r) => ({ f: (x, y, z) => Math.hypot(x - c[0], y - c[1], z - c[2]) - r, box: bbox([c], r) });
  const capsule = (a, b, r0, r1) => {
    const ba = sub(b, a), bb = dot(ba, ba) || 1e-6;
    return { f: (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], h = clamp((px * ba[0] + py * ba[1] + pz * ba[2]) / bb, 0, 1), dx = px - ba[0] * h, dy = py - ba[1] * h, dz = pz - ba[2] * h; return Math.sqrt(dx * dx + dy * dy + dz * dz) - (r0 + (r1 - r0) * h); }, box: bbox([a, b], Math.max(r0, r1)) };
  };
  const rbox = (c, h, r) => ({ f: (x, y, z) => { const qx = Math.abs(x - c[0]) - h[0] + r, qy = Math.abs(y - c[1]) - h[1] + r, qz = Math.abs(z - c[2]) - h[2] + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r; }, box: [c[0] - h[0], c[1] - h[1], c[2] - h[2], c[0] + h[0], c[1] + h[1], c[2] + h[2]] });
  function bbox(pts, r) {
    const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (const p of pts) for (let i = 0; i < 3; i++) { b[i] = Math.min(b[i], p[i] - r); b[i + 3] = Math.max(b[i + 3], p[i] + r); }
    return b;
  }
  // ноготь: пластина по изгибу пальца на тыльной стороне последней фаланги
  // s — вдоль фаланги от сустава, u — вбок, w — тыл
  function nailPlate(a, F, rD, o) {
    const { d, w, u, L } = F;
    const s0 = L * 0.3, s1 = L + o.ext, hw = rD * 0.68 * (o.wide || 1), th = 0.026, hc = rD * o.kw * 0.96 + th * 0.35;
    const sc = (s0 + s1) / 2, hs = (s1 - s0) / 2, rr = 0.014;
    const f = (x, y, z) => {
      const p = [x - a[0], y - a[1], z - a[2]];
      const s = dot(p, d), pu = dot(p, u);
      let pw = dot(p, w) - hc + (pu * pu) / (2 * rD * 0.92);
      // за кончиком пальца ноготь идёт дальше прямо, у когтя — загибается вниз
      if (s > L) pw += (s - L) * (s - L) * (o.claw ? 3.2 : 0.6);
      // к свободному краю ноготь чуть сужается и закругляется
      const tip = s > s1 - hw ? Math.sqrt(Math.max(0, 1 - ((s - (s1 - hw)) / hw) ** 2)) : 1;
      const qs = Math.abs(s - sc) - hs + rr, qu = Math.abs(pu) - hw * (o.claw ? 0.55 + 0.45 * tip : 0.25 + 0.75 * tip) + rr, qw = Math.abs(pw) - th / 2 + rr * 0.5;
      return Math.hypot(Math.max(qs, 0), Math.max(qu, 0), Math.max(qw, 0)) + Math.min(Math.max(qs, qu, qw), 0) - rr;
    };
    const tipP = add(a, mul(d, s1)), baseP = add(a, mul(d, s0));
    const matFn = (x, y, z) => {
      const s = dot(sub([x, y, z], a), d);
      if (s > L - 0.005) return 'nailtip';
      if (s < s0 + (s1 - s0) * 0.2) return 'lunula';
      return 'nail';
    };
    return { f, box: bbox([tipP, baseP, add(baseP, mul(w, hc)), add(tipP, mul(w, hc))], hw + 0.06), matFn };
  }
  // складки на сгибах: со стороны ладони — тёмная черта, с тыла над средним суставом — две морщинки
  function creaseFn(joints) {
    return (x, y, z, base) => {
      for (const j of joints) {
        const p = sub([x, y, z], j.c), s = dot(p, j.d), wv = dot(p, j.w);
        if (wv < -j.r * 0.4 && Math.abs(s) < 0.016) return 'crease';
        if (j.wr && wv > j.r * 0.5) { const q = s + 0.01; if ((q > -0.03 && q < -0.016) || (q > 0.004 && q < 0.018) || (q > 0.034 && q < 0.046)) return 'wrinkle'; }
      }
      return base;
    };
  }

  // ============================================================
  // Рука
  // ============================================================
  const curlDir = (d, a) => { const p = norm([d[2], 0, -d[0]]); return norm([d[0] * Math.cos(a) + p[0] * Math.sin(a), d[1], d[2] * Math.cos(a) + p[2] * Math.sin(a)]); };
  const at = (R, deg, y) => { const a = deg * Math.PI / 180; return [R * Math.cos(a), y, -R * Math.sin(a)]; };
  // тыл сегмента пальца: пальцы гнутся в плоскости XZ, тыл — снаружи изгиба
  const dorsalOf = (a, b) => { const d = norm(sub(b, a)); return norm([-d[2], 0, d[0]]); };

  function handPartsHD(L, gloveMat, out, pose) {
    const bare = !gloveMat, skin = gloveMat || 'skin', knuck = bare ? 'knuckle' : skin, palm = bare ? 'palm' : skin;
    const gl = bare ? 0 : gloveMat === 'gauntlet' ? 0.05 : 0.022; // толщина перчатки
    let id = 10;
    const put = (sh, mat, bg, ex) => { out.push(Object.assign({ f: sh.f, box: sh.box, mat, id: id++, g: 'hand', bg }, ex || {})); };
    const th = L.th, ln = L.len, sc = L.sc, f = L.f;
    const nl = L.nail.len, claw = !!L.nail.claw;
    const open = pose === 'open';
    // ---------- пальцы: указательный сверху … мизинец снизу ----------
    // [высота, толщина, длина]: средний — самый длинный и толстый, мизинец — тонкий и короткий
    FING.forEach(([fy0, r0, k0], fi) => {
      const fy = fy0 * sc, r = r0 * th * (f ? 0.96 : 1) + gl, k = Math.min(1.12, k0 * ln);
      const bg = 'f' + fi;
      const mcp = [0.62 - (1 - k0) * 0.12, fy + 0.02, 0.07 + (1 - k0) * 0.25];
      let pip, dip, tip;
      if (open) {
        // покой: пальцы чуть согнуты, веером, мизинец согнут сильнее
        let d = norm([-0.2, fy0 * 0.3, -1]);
        const segs = [0.74, 0.46, 0.36].map((v) => v * k0 * ln), curl = [0.22 + fi * 0.05, 0.42 + fi * 0.04, 0.3];
        const pts = [mcp];
        for (let i = 0; i < 3; i++) { d = curlDir(d, curl[i]); const q = pts[i]; pts.push([q[0] + d[0] * segs[i], q[1] + d[1] * segs[i], q[2] + d[2] * segs[i]]); }
        [, pip, dip, tip] = pts;
      } else if (pose === 'fist') {
        // кулак: основные фаланги — поперёк ладони, средние — назад вдоль неё, кончики уткнуты в ладонь
        const segs = [0.6, 0.48, 0.38].map((v) => v * k0 * ln), ang = [1.5, 3.22, 4.22];
        const pts = [mcp];
        for (let i = 0; i < 3; i++) { const q = pts[i]; pts.push([q[0] - Math.sin(ang[i]) * segs[i], q[1] - 0.01, q[2] - Math.cos(ang[i]) * segs[i]]); }
        [, pip, dip, tip] = pts;
      } else {
        const R = 0.29 + r0 * th * 0.98;
        pip = at(R + 0.03, 72, fy); dip = at(R, 72 + 66 * k, fy - 0.02); tip = at(R - 0.02, 72 + 66 * k + 52 * k, fy - 0.04);
      }
      const w1 = dorsalOf(mcp, pip), w2 = dorsalOf(pip, dip), w3 = dorsalOf(dip, tip);
      // фаланги: сечение чуть шире вбок, плоше с тыла, полнее с ладони; к кончику тоньше
      const P1 = ecap(mcp, pip, r * 0.96, r * 0.86, w1, 1.06, 0.86, 1.0);
      const P2 = ecap(pip, dip, r * 0.84, r * 0.76, w2, 1.05, 0.84, 1.0);
      const P3 = ecap(dip, tip, r * 0.74, r * 0.6, w3, 1.06, 0.8, 1.06);
      const cr = bare ? creaseFn([
        { c: pip, d: norm(sub(pip, mcp)), w: lerp(w1, w2, 0.5), r, wr: 1 },
        { c: dip, d: norm(sub(dip, pip)), w: lerp(w2, w3, 0.5), r: r * 0.85 },
        { c: add(mcp, mul(norm(sub(pip, mcp)), r * 0.9)), d: norm(sub(pip, mcp)), w: w1, r },
      ]) : null;
      const segMat = (base) => (cr ? { matFn: (x, y, z) => cr(x, y, z, base) } : {});
      put(P1, skin, bg, Object.assign({ k: 0.03 }, segMat(skin)));
      put(P2, skin, bg, Object.assign({ k: 0.025 }, segMat(skin)));
      put(P3, skin, bg, Object.assign({ k: 0.025 }, segMat(skin)));
      // суставы — чуть шире фаланг; сверху — невысокий бугорок
      put(ellip(pip, P2.F, r * 0.5, r * 0.78, r * 0.94), skin, bg, Object.assign({ k: 0.03 }, segMat(skin)));
      put(ellip(add(pip, mul(w2, r * 0.42)), P2.F, r * 0.34, r * 0.46, r * 0.5), knuck, bg, { k: 0.035 });
      put(ellip(dip, P3.F, r * 0.42, r * 0.68, r * 0.84), skin, bg, Object.assign({ k: 0.025 }, segMat(skin)));
      // костяшка — головка пястной кости
      put(ellip(add(mcp, mul(w1, r * 0.3)), P1.F, r * 0.62, r * 0.64, r * 0.8), knuck, bg, { k: 0.045 });
      // подушечки снизу и полная — на кончике
      put(ellip(add(lerp(mcp, pip, 0.55), mul(w1, -r * 0.36)), P1.F, P1.F.L * 0.36, r * 0.56, r * 0.82), palm, bg, { k: 0.035 });
      put(ellip(add(lerp(pip, dip, 0.5), mul(w2, -r * 0.34)), P2.F, P2.F.L * 0.34, r * 0.5, r * 0.74), palm, bg, { k: 0.03 });
      put(ellip(add(lerp(dip, tip, 0.6), mul(w3, -r * 0.24)), P3.F, P3.F.L * 0.42, r * 0.54, r * 0.7), palm, bg, { k: 0.03 });
      // ноготь
      if (bare) put(nailPlate(dip, P3.F, r * 0.72, { ext: claw ? 0.2 : 0.012 + 0.11 * Math.max(0, nl - 1), kw: 0.8, claw, wide: f ? 0.92 : 1 }), 'nail', 'n');
    });
    // линии ладони: сердца, ума, жизни и складки запястья — только с ладонной стороны
    const LINES = [[[-0.52, 0.4], [-0.2, 0.35], [0.08, 0.29], [0.3, 0.2]], [[0.5, 0.42], [0.2, 0.5], [-0.1, 0.6], [-0.3, 0.66]],
      [[0.5, 0.46], [0.32, 0.58], [0.21, 0.76], [0.19, 0.94], [0.21, 1.06]], [[-0.42, 1.12], [0, 1.14], [0.42, 1.12]]];
    const segD = (py, pz, a, b) => { const dy = b[0] - a[0], dz = b[1] - a[1], h = clamp(((py - a[0]) * dy + (pz - a[1]) * dz) / (dy * dy + dz * dz), 0, 1); return Math.hypot(py - a[0] - dy * h, pz - a[1] - dz * h); };
    const lines = (base) => (bare ? { matFn: (x, y, z) => {
      if (x > 0.37) return base;
      const py = y / sc;
      for (const ln2 of LINES) for (let i = 0; i < ln2.length - 1; i++) if (segD(py, z, ln2[i], ln2[i + 1]) < 0.013) return 'crease';
      return base;
    } } : {});
    // ---------- большой палец: пясть (в мякоти тенара), основная фаланга, ногтевая ----------
    const tr = th * (f ? 0.96 : 1);
    let T0, T1, T2, T3, T4, tw;
    if (open) {
      T0 = [0.26, 0.34 * sc, 0.94]; T1 = [0.17, 0.5 * sc, 0.7]; T2 = [0.08, 0.66 * sc, 0.44];
      T3 = add(T2, mul(norm([-0.3, 0.42, -0.86]), 0.42 * ln)); T4 = add(T3, mul(norm([-0.4, 0.28, -0.88]), 0.34 * ln));
      tw = norm([0.6, 0.75, 0.15]);
    } else if (pose === 'fist') {
      // большой палец лежит поперёк средних фаланг указательного и среднего
      T0 = [0.26, 0.34 * sc, 0.92]; T1 = [0.15, 0.56 * sc, 0.68]; T2 = [0.02, 0.74 * sc, 0.46]; T3 = [-0.27, 0.56 * sc, 0.3]; T4 = [-0.33, 0.24 * sc, 0.25];
      tw = norm([-1, 0.1, -0.25]);
    } else {
      T0 = [0.26, 0.34 * sc, 0.92]; T1 = [0.16, 0.56 * sc, 0.64]; T2 = [-0.04, 0.8 * sc, 0.32]; T3 = [-0.32, 0.84 * sc, 0.04]; T4 = [-0.5, 0.77 * sc, -0.22];
      tw = [0.1, 1, 0.15];
    }
    const tg = 't';
    const TM = ecap(T0, T1, 0.18 * tr + gl, 0.17 * tr + gl, tw, 1.1, 0.9, 1.0);
    const TP = ecap(T1, T2, 0.17 * tr + gl, 0.155 * tr + gl, tw, 1.1, 0.88, 1.0);
    const TD = ecap(T2, T3, 0.15 * tr + gl, 0.14 * tr + gl, tw, 1.1, 0.84, 1.02);
    const TT = ecap(T3, T4, 0.14 * tr + gl, 0.11 * tr + gl, tw, 1.12, 0.8, 1.06);
    const tcr = bare ? creaseFn([{ c: T3, d: TT.F.d, w: TT.F.w, r: 0.14 * tr, wr: 1 }]) : null;
    const tMat = (base) => (tcr ? { matFn: (x, y, z) => tcr(x, y, z, base) } : {});
    put(TM, skin, tg, { k: 0.05 });
    put(TP, skin, tg, { k: 0.04 });
    put(TD, skin, tg, Object.assign({ k: 0.03 }, tMat(skin)));
    put(TT, skin, tg, Object.assign({ k: 0.03 }, tMat(skin)));
    put(ellip(add(T2, mul(TD.F.w, 0.06 * tr)), TD.F, 0.13 * tr, 0.16 * tr, 0.19 * tr), knuck, tg, { k: 0.04 });
    put(ellip(add(lerp(T3, T4, 0.6), mul(TT.F.w, -0.04 * tr)), TT.F, TT.F.L * 0.42, 0.1 * tr, 0.14 * tr), palm, tg, { k: 0.03 });
    if (bare) put(nailPlate(T3, TT.F, 0.13 * tr, { ext: claw ? 0.18 : 0.012 + 0.1 * Math.max(0, nl - 1), kw: 0.8, claw, wide: 1.08 }), 'nail', 'n');
    // бугор большого пальца (тенар) — мышца от запястья к пясти большого пальца, с ладонной стороны
    const thF = frame(T0, T2, [-1, 0.2, 0]);
    put(ellip(add(lerp(T0, T2, 0.4), [-0.06, -0.06, 0]), thF, 0.38 * tr, 0.2 * tr, 0.26 * tr), palm, 'body', Object.assign({ k: 0.12 }, lines(palm)));
    // ---------- пясть и ладонь ----------
    const bg = 'body';
    const pw = 0.12 * Math.sqrt(th) + gl, ph = 0.5 * sc, pl = 0.52 * Math.sqrt(ln);
    put(rbox([0.46, 0.0 * sc, 0.64], [pw + 0.01, ph, pl], pw * 0.92), skin, bg, Object.assign({ k: 0.08 }, lines(skin)));
    // пястные кости под кожей тыла: тыл выгнут дугой (средние выше), косточки сходятся к запястью
    const ARCH = [0.0, 0.025, 0.015, -0.012];
    FING.forEach(([fy0, , k0], i) => {
      const fy = fy0 * sc, m = [0.575 + ARCH[i] - (1 - k0) * 0.1, fy + 0.02, 0.11 + (1 - k0) * 0.25];
      put(capsule([0.55 + ARCH[i] * 0.5, fy0 * 0.42 * sc - 0.06, 1.12], m, 0.1 * th + gl, 0.11 * th + gl), skin, bg, { k: 0.09 });
      if (bare) put(capsule([0.62, fy0 * 0.36 * sc - 0.08, 1.16], [0.665 + ARCH[i], fy * 0.96, 0.2], 0.026 * th, 0.024 * th), skin, bg, { k: 0.04 }); // сухожилие
    });
    // перепонка между большим и указательным — мышца, что вздувается, когда пальцы сжаты
    put(ellip(lerp(T1, [0.56, 0.5 * sc, 0.34], 0.5), frame(T1, [0.56, 0.5 * sc, 0.34], [1, 0, 0]), 0.3, 0.13 * th + gl, 0.11 * th + gl), skin, bg, { k: 0.09 });
    // бугор мизинца и подушка под пальцами
    put(capsule([0.39, -0.48 * sc, 1.0], [0.4, -0.42 * sc, 0.36], 0.15 * th + gl, 0.12 * th + gl), palm, bg, Object.assign({ k: 0.11 }, lines(palm)));
    put(capsule([0.4, -0.44 * sc, 0.19], [0.4, 0.44 * sc, 0.17], 0.11 * th + gl, 0.115 * th + gl), palm, bg, Object.assign({ k: 0.11 }, lines(palm)));
    // вены на тыле (у мужской руки заметнее)
    if (bare && !f && L.race !== 'dragonborn') {
      const V = [[0.665, -0.05, 1.22], [0.69, 0.1, 0.92], [0.68, 0.02, 0.66], [0.69, 0.18, 0.44]];
      for (let i = 0; i < V.length - 1; i++) put(capsule(V[i], V[i + 1], 0.02, 0.017), 'vein', bg, { k: 0.035 });
      const V2 = [[0.67, -0.28, 1.15], [0.685, -0.34, 0.8], [0.675, -0.24, 0.52]];
      for (let i = 0; i < V2.length - 1; i++) put(capsule(V2[i], V2[i + 1], 0.017, 0.015), 'vein', bg, { k: 0.03 });
    }
    // ---------- запястье: овальное, с косточкой со стороны мизинца ----------
    const ws = Math.sqrt(L.arm);
    put(ecap([0.46, -0.08, 1.02], [0.5, -0.32, 1.55], 0.31 * ws + gl, 0.32 * ws + gl, [1, 0, 0], 1.16, 0.78, 0.86), skin, bg, { k: 0.1 });
    put(sphere([0.62, -0.46 * sc, 1.38], 0.07 + gl), skin, bg, { k: 0.06 });
    // предплечье, рукав, манжета — как было
    H.armParts(L, skin, out, id + 1);
  }
  const FING = [[0.52, 0.158, 1.0], [0.17, 0.166, 1.06], [-0.18, 0.156, 0.98], [-0.5, 0.134, 0.82]];

  // ============================================================
  // Слияние частей: внутри группы — мягко, пальцы меж собой — почти встык, с ладонью — мягко
  // ============================================================
  const JOIN = { body: 0, t: 0.065, n: 0.004 };
  function compose(parts) {
    const groups = new Map();
    for (const p of parts) { const g = p.bg || 'body'; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(p); }
    const fing = [...groups.keys()].filter((g) => g[0] === 'f');
    const body = groups.get('body') || [], thumb = groups.get('t') || [], nails = groups.get('n') || [];
    const FG = fing.map((g) => groups.get(g));
    const PAD = 0.1;
    const near = (p, x, y, z) => x > p.box[0] - PAD && x < p.box[3] + PAD && y > p.box[1] - PAD && y < p.box[4] + PAD && z > p.box[2] - PAD && z < p.box[5] + PAD;
    const grp = (list, x, y, z) => { let d = 1e9; for (const p of list) if (near(p, x, y, z)) { const v = p.f(x, y, z); d = d === 1e9 ? v : smin(d, v, p.k || 0.05); } return d; };
    const f = (x, y, z) => {
      const B = grp(body, x, y, z);
      let F = 1e9;
      for (const list of FG) { const v = grp(list, x, y, z); if (v === 1e9) continue; F = F === 1e9 ? v : smin(F, v, 0.009); }
      let d = F === 1e9 ? B : B === 1e9 ? F : smin(B, F, 0.055);
      // большой палец сливается только с ладонью, а к пальцам лишь прижат
      const t = grp(thumb, x, y, z);
      if (t !== 1e9) { const bt = B === 1e9 ? t : smin(B, t, JOIN.t); d = d === 1e9 ? bt : smin(d, bt, 0.01); }
      for (const p of nails) if (near(p, x, y, z)) { const v = p.f(x, y, z); d = d === 1e9 ? v : smin(d, v, JOIN.n); }
      return d === 1e9 ? 0.2 : d;
    };
    const matOf = (x, y, z) => {
      let b = 1e9, bp = null;
      for (const p of parts) if (near(p, x, y, z)) { let v = p.f(x, y, z); if (p.bg === 'n') v -= 0.006; if (v < b) { b = v; bp = p; } }
      if (!bp) return parts[0].mat;
      return bp.matFn ? bp.matFn(x, y, z) : bp.mat;
    };
    return { f, matOf };
  }

  // ============================================================
  // Цвета новых частей — от цвета кожи
  // ============================================================
  const rampOf0 = H.rampOf;
  const RAMPS = {};
  const tintRamp = (r, fn) => r.map((c, i) => fn(c, i / (r.length - 1)).map((v) => Math.round(clamp(v, 0, 255))));
  function rampHD(mat, L) {
    const sk = L && L.col ? L.col.skin : '';
    const key = mat + '|' + sk + '|' + (L && L.col ? L.col.nail : '');
    if (RAMPS[key]) return RAMPS[key];
    const S = mat === 'skin' || mat === 'knuckle' ? null : rampHD('skin', L), N = rampOf0('nail', L);
    let r = null;
    switch (mat) {
      // ладонь светлее и розовее тыла
      case 'palm': r = tintRamp(S, (c) => { const l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; return [l + (c[0] - l) * 0.8 + 12, l + (c[1] - l) * 0.8 + 4, l + (c[2] - l) * 0.8 + 8]; }); break;
      // складки — темнее и теплее; морщинки на тыле сустава — едва заметные
      case 'crease': r = tintRamp(S, (c) => [c[0] * 0.86, c[1] * 0.8, c[2] * 0.8]); break;
      case 'wrinkle': r = tintRamp(S, (c) => [c[0] * 0.93, c[1] * 0.9, c[2] * 0.9]); break;
      // кожа объёмной руки — чуть менее рыжая (свет под кожей и так добавит тепла)
      case 'skin': case 'knuckle': r = tintRamp(rampOf0(mat, L), (c) => { const l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; return [l + (c[0] - l) * 0.8 + 2, l + (c[1] - l) * 0.8, l + (c[2] - l) * 0.8 + 4]; }); break;
      // вена — чуть синеватая под кожей
      case 'vein': r = tintRamp(S, (c) => [c[0] * 0.86, c[1] * 0.9, c[2] * 0.96 + 14]); break;
      // лунка — светлее ногтя, свободный край — почти белый
      case 'lunula': r = tintRamp(N, (c) => [c[0] * 0.7 + 72, c[1] * 0.7 + 66, c[2] * 0.7 + 64]); break;
      case 'nailtip': r = tintRamp(N, (c, t) => [236 * (0.5 + t * 0.6), 228 * (0.5 + t * 0.6), 212 * (0.5 + t * 0.6)]); break;
      default: return rampOf0(mat, L);
    }
    RAMPS[key] = r;
    return r;
  }
  Object.assign(H, { handParts: handPartsHD, compose, rampOf: rampHD, HD: true });
})(window.EOF);
