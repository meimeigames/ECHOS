'use strict';
// Рука от первого лица из настоящей модели человека: правое предплечье с кистью из MakeHuman (CC0),
// данные — js/ui/hand_mesh_data.js (собирает tools/hand_mesh.js).
//
// Как получается рука в кадре:
//  1) форма — основа (средний мужчина) плюс цели формы по облику героя: женская рука, мышцы,
//     худоба, мощное предплечье, толщина и длина пальцев, размер кисти (по народу, полу и сложению);
//  2) поза — по скелету: каждый сустав пальца сгибается вокруг своей оси. Хват подбирается сам:
//     пальцы по очереди сгибаются, пока не лягут на рукоять (цилиндр поперёк ладони),
//     большой палец обхватывает её с другой стороны; есть раскрытая рука и кулак;
//  3) кожа — по весам костей (до четырёх на вершину), потом сетка один раз сглаживается
//     (Катмулл — Кларк) и считаются нормали;
//  4) перенос в систему кисти игры: рукоять — ось Y в начале координат, тыл кисти — +X.
// Возвращает вершины, треугольники, «долю кисти» у вершины (0 — предплечье, 1 — кисть: по ней
// вершины запястья смешивают положение предплечья и кисти, когда кисть довёрнута в ударе) и материал.
(function (E) {
  const D = E.HAND_MESH;
  const UI = E.UI;
  if (!D || !UI) return;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const perp = (a, n) => norm(sub(a, mul(n, dot(a, n))));
  const DEG = Math.PI / 180;

  // ---------- распаковка ----------
  const bytes = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
  const N = D.n;
  const POS = new Int16Array(bytes(D.pos)), QUADS = new Uint16Array(bytes(D.quads));
  const WB = new Uint8Array(bytes(D.wb)), WW = new Uint8Array(bytes(D.ww));
  const DEL = {};
  for (const [k, v] of Object.entries(D.deltas)) DEL[k] = { i: new Uint16Array(bytes(v.i)), d: new Int16Array(bytes(v.d)) };
  const BONES = D.bones, NB = BONES.length;
  const BI = {}; BONES.forEach((b, i) => { BI[b.n] = i; });
  // какие кости — кисть (запястье и дальше), какие — предплечье
  const HANDB = BONES.map((b) => !/^lowerarm/.test(b.n));
  const FINGERS = [2, 3, 4, 5].map((f) => [1, 2, 3].map((j) => BI['finger' + f + '-' + j]));
  const THUMB = [1, 2, 3].map((j) => BI['finger1-' + j]);

  // ---------- форма по облику ----------
  function shape(K) {
    const P = new Float32Array(N * 3);
    for (let i = 0; i < N * 3; i++) P[i] = POS[i] / D.ps + D.c[i % 3];
    for (const [k, w] of Object.entries(K)) {
      if (!w || !DEL[k]) continue;
      const { i: I, d: dd } = DEL[k], s = w / D.ds;
      for (let q = 0; q < I.length; q++) { const v = I[q] * 3; P[v] += dd[q * 3] * s; P[v + 1] += dd[q * 3 + 1] * s; P[v + 2] += dd[q * 3 + 2] * s; }
    }
    return P;
  }
  const jointAt = (P, name) => { const l = D.joints[name]; const c = [0, 0, 0]; for (const v of l) { c[0] += P[v * 3]; c[1] += P[v * 3 + 1]; c[2] += P[v * 3 + 2]; } return mul(c, 1 / l.length); };

  // ---------- повороты ----------
  // матрица 3×3 по строкам
  const rotAx = (a, t) => { const c = Math.cos(t), s = Math.sin(t), C = 1 - c, [x, y, z] = a; return [c + x * x * C, x * y * C - z * s, x * z * C + y * s, y * x * C + z * s, c + y * y * C, y * z * C - x * s, z * x * C - y * s, z * y * C + x * s, c + z * z * C]; };
  const mm = (A, B) => { const o = new Array(9); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]; return o; };
  const mv = (A, v) => [A[0] * v[0] + A[1] * v[1] + A[2] * v[2], A[3] * v[0] + A[4] * v[1] + A[5] * v[2], A[6] * v[0] + A[7] * v[1] + A[8] * v[2]];
  const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

  // ---------- скелет в покое: суставы, оси ладони и сгибов ----------
  function rig(P) {
    const H = BONES.map((b) => jointAt(P, b.h)), T = BONES.map((b) => jointAt(P, b.t));
    const wrist = H[BI.wrist];
    const mcp = FINGERS.map((f) => H[f[0]]);
    const mid = mul(add(add(mcp[0], mcp[1]), add(mcp[2], mcp[3])), 0.25);
    const Dd = norm(sub(mid, wrist)); // к пальцам
    const Rr = perp(sub(mcp[0], mcp[3]), Dd); // к большому пальцу
    const Pn = norm(cross(Rr, Dd)); // ладонь (у правой руки)
    // ось сгиба пальца: поперёк пальца, сгиб — к ладони
    const fax = FINGERS.map((f) => { const d = norm(sub(T[f[0]], H[f[0]])); return norm(cross(d, perp(Pn, d))); });
    // толщина пальцев у суставов — по вершинам, что висят на кости
    const rad = new Float32Array(NB);
    const cnt = new Float32Array(NB);
    for (let v = 0; v < N; v++) {
      const b = WB[v * 4];
      if (WW[v * 4] < 200) continue;
      const p = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], a = H[b], d = sub(T[b], a), l2 = dot(d, d) || 1;
      const h = clamp(dot(sub(p, a), d) / l2, 0, 1), q = sub(p, add(a, mul(d, h)));
      rad[b] += len(q); cnt[b]++;
    }
    for (let b = 0; b < NB; b++) rad[b] = cnt[b] ? rad[b] / cnt[b] : 0.08;
    // ладонная поверхность: насколько мякоть выступает от линии костяшек
    let pal = 0;
    const palms = [];
    for (let v = 0; v < N; v++) {
      const b = WB[v * 4];
      if (!(b === BI.metacarpal2 || b === BI.metacarpal3 || b === BI.metacarpal1 || b === BI.metacarpal4) || WW[v * 4] < 150) continue;
      palms.push(dot(sub([P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], mid), Pn));
    }
    palms.sort((a, b) => a - b);
    pal = palms.length ? palms[Math.floor(palms.length * 0.92)] : 0.15;
    return { H, T, wrist, mcp, mid, Dd, Rr, Pn, fax, rad, pal, plen: len(sub(mid, wrist)) };
  }

  // ---------- поза: углы суставов → повороты костей ----------
  // A[b] — поворот кости b в покое (ось, угол) поверх родителя
  function fk(R, A) {
    const Rw = new Array(NB), Hp = new Array(NB);
    for (let b = 0; b < NB; b++) {
      const p = BONES[b].p;
      const Rp = p < 0 ? I3 : Rw[p];
      Hp[b] = p < 0 ? R.H[b] : add(mv(Rp, sub(R.H[b], R.H[p])), Hp[p]);
      let M = Rp;
      for (const [ax, t] of A[b] || []) M = mm(M, rotAx(ax, t));
      Rw[b] = M;
    }
    return { Rw, Hp };
  }
  const tipOf = (R, F, b) => add(mv(F.Rw[b], sub(R.T[b], R.H[b])), F.Hp[b]);

  // хват: рукоять — цилиндр поперёк ладони (от основания указательного к бугру мизинца)
  function gripPose(R, rh, o) {
    o = o || {};
    const A = new Array(NB);
    // ось рукояти: от мизинца к указательному, с наклоном к пальцам у указательного
    const Dh = norm(add(R.Rr, mul(R.Dd, o.tilt == null ? 0.42 : o.tilt)));
    const C = add(add(R.mid, mul(R.Dd, -R.plen * (o.back == null ? 0.2 : o.back))), mul(R.Pn, R.pal + rh * 0.92));
    const dAx = (p) => { const q = sub(p, C); return len(sub(q, mul(Dh, dot(q, Dh)))); };
    // пальцы: сустав за суставом — сгибаем, пока следующий сустав не ляжет на рукоять
    FINGERS.forEach((f, fi) => {
      for (let j = 0; j < 3; j++) {
        const b = f[j], want = rh + R.rad[b] * (j === 2 ? 0.8 : 0.95);
        let best = 0;
        let prev = 1e9;
        for (let t = 0; t <= 115; t += 2.5) {
          A[b] = [[R.fax[fi], t * DEG]];
          const F = fk(R, A), d = dAx(tipOf(R, F, b));
          best = t;
          if (d <= want || d > prev + 1e-4) break;
          prev = d;
        }
        A[b] = [[R.fax[fi], best * DEG]];
      }
    });
    // большой палец: подводим к ладони и сгибаем через рукоять
    thumbPose(R, A, o.thumb || [38, 18, 14], (F) => dAx(tipOf(R, F, THUMB[2])) <= rh + R.rad[THUMB[2]] * 0.9);
    return { A, Dh, C };
  }
  // большой палец: [противопоставление, сгиб основания, сгиб ногтевой]; stop — остановить сгиб, если уже лёг
  function thumbPose(R, A, ang, stop) {
    const t0 = R.H[THUMB[0]], t1 = R.T[THUMB[0]];
    const dT = norm(sub(t1, t0));
    // противопоставление — вокруг оси вдоль кисти (большой палец уходит под ладонь)
    A[THUMB[0]] = [[R.Dd, -ang[0] * DEG]];
    // сгиб большого пальца — к указательному и к ладони
    const towards = norm(add(mul(R.Rr, -0.8), mul(R.Pn, 0.6)));
    const tax = norm(cross(dT, perp(towards, dT)));
    for (let j = 1; j < 3; j++) {
      const b = THUMB[j];
      let t = 0;
      for (; t <= ang[j]; t += 2) {
        A[b] = [[tax, t * DEG]];
        if (stop && stop(fk(R, A))) break;
      }
      A[b] = [[tax, Math.min(t, ang[j]) * DEG]];
    }
  }
  function curlPose(R, mcpA, pipA, dipA, spread, th) {
    const A = new Array(NB);
    FINGERS.forEach((f, fi) => {
      const sp = (fi - 1.5) * (spread || 0) * DEG;
      A[f[0]] = [[R.Pn, -sp], [R.fax[fi], mcpA[fi] * DEG]];
      A[f[1]] = [[R.fax[fi], pipA[fi] * DEG]];
      A[f[2]] = [[R.fax[fi], dipA[fi] * DEG]];
    });
    thumbPose(R, A, th, null);
    return A;
  }

  // ---------- сглаживание Катмулла — Кларка (один шаг) ----------
  let SUB = null;
  function subdivPlan() {
    if (SUB) return SUB;
    const nq = QUADS.length / 4;
    const used = new Uint8Array(N);
    for (let i = 0; i < QUADS.length; i++) used[QUADS[i]] = 1;
    const vmap = new Int32Array(N).fill(-1);
    let nv = 0;
    for (let v = 0; v < N; v++) if (used[v]) vmap[v] = nv++;
    const orig = new Int32Array(nv); for (let v = 0; v < N; v++) if (vmap[v] >= 0) orig[vmap[v]] = v;
    const ek = (a, b) => (a < b ? a * 65536 + b : b * 65536 + a);
    const edges = new Map(); // key → {a, b, f: [faces], id}
    for (let q = 0; q < nq; q++) for (let k = 0; k < 4; k++) {
      const a = QUADS[q * 4 + k], b = QUADS[q * 4 + ((k + 1) & 3)], key = ek(a, b);
      let e = edges.get(key);
      if (!e) { e = { a, b, f: [], id: edges.size }; edges.set(key, e); }
      e.f.push(q);
    }
    const ne = edges.size;
    // строки: новая вершина = Σ вес × старая вершина
    const rows = [];
    // старые вершины → новые (первыми)
    const vf = Array.from({ length: N }, () => []), ve = Array.from({ length: N }, () => []);
    for (let q = 0; q < nq; q++) for (let k = 0; k < 4; k++) vf[QUADS[q * 4 + k]].push(q);
    for (const e of edges.values()) { ve[e.a].push(e); ve[e.b].push(e); }
    const facePt = (q) => { const m = new Map(); for (let k = 0; k < 4; k++) m.set(QUADS[q * 4 + k], 0.25); return m; };
    const addTo = (m, src, k) => { for (const [i, w] of src) m.set(i, (m.get(i) || 0) + w * k); };
    for (let i = 0; i < nv; i++) {
      const v = orig[i], m = new Map();
      const bnd = ve[v].filter((e) => e.f.length < 2);
      if (bnd.length >= 2) {
        // край сетки (у локтя): кривая по краю
        m.set(v, 0.75);
        for (const e of bnd.slice(0, 2)) { const o = e.a === v ? e.b : e.a; m.set(o, (m.get(o) || 0) + 0.125); }
      } else {
        const n = ve[v].length;
        // (F + 2R + (n − 3)P) / n
        for (const q of vf[v]) addTo(m, facePt(q), 1 / vf[v].length / n);
        for (const e of ve[v]) { m.set(e.a, (m.get(e.a) || 0) + 1 / n / n); m.set(e.b, (m.get(e.b) || 0) + 1 / n / n); }
        m.set(v, (m.get(v) || 0) + (n - 3) / n);
      }
      rows.push(m);
    }
    // точки рёбер
    for (const e of edges.values()) {
      const m = new Map();
      if (e.f.length === 2) { m.set(e.a, 0.25); m.set(e.b, 0.25); addTo(m, facePt(e.f[0]), 0.25); addTo(m, facePt(e.f[1]), 0.25); }
      else { m.set(e.a, 0.5); m.set(e.b, 0.5); }
      rows.push(m);
    }
    // точки граней
    for (let q = 0; q < nq; q++) rows.push(facePt(q));
    // новые четырёхугольники
    const nquads = new Uint32Array(nq * 16);
    for (let q = 0; q < nq; q++) {
      const v = [0, 1, 2, 3].map((k) => QUADS[q * 4 + k]);
      const e = [0, 1, 2, 3].map((k) => nv + edges.get(ek(v[k], v[(k + 1) & 3])).id);
      const fpt = nv + ne + q;
      for (let k = 0; k < 4; k++) {
        const o = q * 16 + k * 4;
        nquads[o] = vmap[v[k]]; nquads[o + 1] = e[k]; nquads[o + 2] = fpt; nquads[o + 3] = e[(k + 3) & 3];
      }
    }
    // плоский вид строк
    const ofs = new Uint32Array(rows.length + 1);
    let tot = 0; rows.forEach((m, i) => { ofs[i] = tot; tot += m.size; }); ofs[rows.length] = tot;
    const ix = new Uint32Array(tot), wt = new Float32Array(tot);
    rows.forEach((m, i) => { let o = ofs[i]; for (const [k, w] of m) { ix[o] = k; wt[o] = w; o++; } });
    SUB = { n: rows.length, ofs, ix, wt, quads: nquads };
    return SUB;
  }
  const applySub = (S, src, dim) => {
    const out = new Float32Array(S.n * dim);
    for (let i = 0; i < S.n; i++) for (let o = S.ofs[i]; o < S.ofs[i + 1]; o++) { const k = S.ix[o], w = S.wt[o]; for (let d = 0; d < dim; d++) out[i * dim + d] += src[k * dim + d] * w; }
    return out;
  };

  // ---------- облик → веса форм ----------
  function shapeOf(L) {
    const f = !!L.f, race = L.race || 'human';
    const mass = clamp(((L.th || 1) - 0.94) / 0.06, 0.9, 1.2);
    const RS = {
      orc: { muscle: 1, heavy: 0.35, farm: 1 }, dwarf: { muscle: 0.8, heavy: 0.5, farm: 0.8, ffat: 0.3 }, dragonborn: { muscle: 0.9, farm: 0.9 },
      elf: { lean: 0.7, muscle: 0.1 }, halfling: { ffat: 0.3 }, birdfolk: { lean: 0.6 }, kitsune: { lean: 0.4 }, bunny: { lean: 0.4 }, mousefolk: { lean: 0.5 },
    }[race] || {};
    const K = { female: f ? 1 : 0, muscle: f ? 0.12 : 0.55, farm: f ? 0 : 0.55, fdistM: 0.35 };
    for (const [k, v] of Object.entries(RS)) K[k] = (K[k] || 0) + (f && (k === 'muscle' || k === 'farm' || k === 'heavy') ? v * 0.35 : v);
    K.muscle = clamp(K.muscle + (mass - 1) * 2.2, 0, 1);
    const th = (L.th || 1) / (f ? 0.85 : 1), ln = (L.len || 1) / (f ? 1.05 : 1);
    if (th > 1) K.fdiamP = clamp((th - 1) * 3, 0, 1); else K.fdiamM = clamp((1 - th) * 3, 0, 1);
    if (ln > 1) K.flenP = clamp((ln - 1) * 4, 0, 1); else K.flenM = clamp((1 - ln) * 4, 0, 1);
    return K;
  }

  // ---------- сборка ----------
  // pose: grip | open | fist; o.rh — радиус рукояти в единицах кисти игры
  const RH_GAME = 0.27, RH = 0.16; // рукоять ~3 см в обхвате руки; в модели — дециметры
  // строится по шагам (между шагами игра рисует кадр)
  function* build(L, pose) {
    const K = shapeOf(L);
    const P0 = shape(K);
    const R = rig(P0);
    yield;
    const G = gripPose(R, RH);
    let A = G.A;
    if (pose === 'open') A = curlPose(R, [10, 13, 16, 20], [16, 19, 22, 26], [8, 10, 12, 14], 4, [8, 6, 6]);
    else if (pose === 'fist') A = curlPose(R, [86, 90, 92, 94], [102, 104, 104, 100], [58, 60, 60, 56], 0, [42, 34, 40]);
    const F = fk(R, A);
    yield;
    // кожа по весам
    const P = new Float32Array(N * 3), WH = new Float32Array(N);
    const BM = BONES.map((b, i) => ({ R: F.Rw[i], h: R.H[i], hp: F.Hp[i] }));
    for (let v = 0; v < N; v++) {
      const p = [P0[v * 3], P0[v * 3 + 1], P0[v * 3 + 2]];
      let x = 0, y = 0, z = 0, wh = 0;
      for (let k = 0; k < 4; k++) {
        const w = WW[v * 4 + k] / 255;
        if (!w) continue;
        const b = WB[v * 4 + k], M = BM[b], q = add(mv(M.R, sub(p, M.h)), M.hp);
        x += q[0] * w; y += q[1] * w; z += q[2] * w;
        if (HANDB[b]) wh += w;
      }
      P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z; WH[v] = wh;
    }
    // ладонь и ногти — по положению вершины вокруг своей кости в покое
    const PALM = new Float32Array(N), NAIL = new Float32Array(N);
    const tdir = norm(sub(R.T[THUMB[0]], R.H[THUMB[0]])), tpal = perp(norm(add(mul(R.Rr, -0.8), mul(R.Pn, 0.6))), tdir);
    const DIST = new Set([THUMB[2], ...FINGERS.map((f) => f[2])]);
    for (let v = 0; v < N; v++) {
      const b = WB[v * 4];
      if (!HANDB[b] || WW[v * 4] < 120) continue;
      const p = [P0[v * 3], P0[v * 3 + 1], P0[v * 3 + 2]], a = R.H[b], d = sub(R.T[b], a), l2 = dot(d, d) || 1;
      const h = dot(sub(p, a), d) / l2, q = norm(sub(p, add(a, mul(d, clamp(h, 0, 1)))));
      const pd = THUMB.includes(b) ? tpal : /^finger/.test(BONES[b].n) ? perp(R.Pn, norm(d)) : R.Pn;
      const c = dot(q, pd);
      PALM[v] = clamp((c - 0.15) / 0.45, 0, 1) * (WW[v * 4] / 255);
      if (DIST.has(b) && h > 0.32 && c < -0.55) NAIL[v] = 1;
    }
    // система кисти игры: начало — на оси рукояти против середины ладони, Y — вдоль рукояти к указательному,
    // X — к тылу кисти, Z = X × Y; размер — по рукояти
    const Y = G.Dh, X = perp(mul(R.Pn, -1), Y), Z = cross(X, Y);
    const O = add(G.C, mul(Y, dot(sub(R.mid, G.C), Y) - 0.02));
    const s = RH_GAME / RH * (L.sc || 1);
    const toG = (p) => { const q = sub(p, O); return [dot(q, X) * s, dot(q, Y) * s, dot(q, Z) * s]; };
    // сглаживание
    yield;
    const S = subdivPlan();
    yield;
    const Ps = applySub(S, P, 3), WHs = applySub(S, WH, 1), PALMs = applySub(S, PALM, 1), NAILs = applySub(S, NAIL, 1);
    yield;
    const nv = S.n;
    const GP = new Float32Array(nv * 3);
    for (let i = 0; i < nv; i++) { const g = toG([Ps[i * 3], Ps[i * 3 + 1], Ps[i * 3 + 2]]); GP[i * 3] = g[0]; GP[i * 3 + 1] = g[1]; GP[i * 3 + 2] = g[2]; }
    // нормали и треугольники (четырёхугольник режем по короткой диагонали)
    const Q = S.quads, nq = Q.length / 4;
    const NN = new Float32Array(nv * 3), tri = new Uint32Array(nq * 6);
    const pt = (i) => [GP[i * 3], GP[i * 3 + 1], GP[i * 3 + 2]];
    for (let q = 0; q < nq; q++) {
      const a = Q[q * 4], b = Q[q * 4 + 1], c = Q[q * 4 + 2], d = Q[q * 4 + 3];
      const pa = pt(a), pb = pt(b), pc = pt(c), pd = pt(d);
      const n = cross(sub(pc, pa), sub(pd, pb));
      for (const i of [a, b, c, d]) { NN[i * 3] += n[0]; NN[i * 3 + 1] += n[1]; NN[i * 3 + 2] += n[2]; }
      const o = q * 6;
      if (len(sub(pc, pa)) <= len(sub(pd, pb))) tri.set([a, b, c, a, c, d], o); else tri.set([a, b, d, b, c, d], o);
    }
    for (let i = 0; i < nv; i++) { const n = norm([NN[i * 3], NN[i * 3 + 1], NN[i * 3 + 2]]); NN[i * 3] = n[0]; NN[i * 3 + 1] = n[1]; NN[i * 3 + 2] = n[2]; }
    // когти (орки) и длинные ногти (у женщин) — продолжение ногтевой пластины за кончик пальца
    const ext = L.nail && (L.nail.claw ? { e: 0.13, curl: 0.55, w: 0.6, t: 0.34 } : L.nail.len > 1.2 ? { e: 0.035 * (L.nail.len - 1) / 0.45, curl: 0.12, w: 0.62, t: 0.16 } : null);
    const EXT = ext ? nailExt(R, F, ext, toG, [X, Y, Z]) : null;
    return { P: GP, N: NN, T: tri, WH: WHs, PALM: PALMs, NAIL: NAILs, EXT, n: nv, rig: R, toG, F, s, wrist: toG(F.Hp[BI.wrist]), elbow: toG(F.Hp[BI.lowerarm01]) };
  }
  // продолжение ногтя: изогнутая сужающаяся пластинка от ногтя за кончик пальца; сетка — кольца сечения
  function nailExt(R, F, o, toG, B) {
    const P = [], T = [];
    const tdir = norm(sub(R.T[THUMB[0]], R.H[THUMB[0]])), tpal = perp(norm(add(mul(R.Rr, -0.8), mul(R.Pn, 0.6))), tdir);
    const SEG = 7, RING = 8;
    for (const b of [THUMB[2], ...FINGERS.map((f) => f[2])]) {
      const h0 = F.Hp[b], t0 = tipOf(R, F, b), lb = len(sub(t0, h0)), d = norm(sub(t0, h0));
      const restD = norm(sub(R.T[b], R.H[b]));
      const wd = norm(mv(F.Rw[b], mul(b === THUMB[2] ? tpal : perp(R.Pn, restD), -1)));
      const u = norm(cross(d, wd)), r = R.rad[b];
      const base = add(add(h0, mul(d, lb * 0.72)), mul(wd, r * 0.82));
      const start = P.length / 3;
      for (let i = 0; i <= SEG; i++) {
        const t = i / SEG, along = (lb * 0.3 + o.e) * t;
        const c = add(add(base, mul(d, along)), mul(wd, -o.curl * o.e * t * t - r * 0.08 * t));
        const hw = r * o.w * (1 - t * (o.curl > 0.3 ? 0.85 : 0.35)), ht = r * o.t * (1 - t * 0.55);
        for (let k = 0; k < RING; k++) {
          const a = k / RING * Math.PI * 2;
          const q = add(add(c, mul(u, Math.cos(a) * hw)), mul(wd, Math.sin(a) * ht));
          P.push(...toG(q));
        }
      }
      const tipI = P.length / 3; P.push(...toG(add(add(base, mul(d, lb * 0.3 + o.e * 1.04)), mul(wd, -o.curl * o.e * 1.05 - r * 0.08))));
      for (let i = 0; i < SEG; i++) for (let k = 0; k < RING; k++) {
        const a = start + i * RING + k, b2 = start + i * RING + (k + 1) % RING, c = a + RING, e = b2 + RING;
        T.push(a, b2, e, a, e, c);
      }
      for (let k = 0; k < RING; k++) T.push(start + SEG * RING + k, start + SEG * RING + (k + 1) % RING, tipI);
    }
    // нормали по треугольникам
    const NN = new Float32Array(P.length);
    for (let i = 0; i < T.length; i += 3) {
      const a = T[i] * 3, b = T[i + 1] * 3, c = T[i + 2] * 3;
      const n = cross([P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]]);
      for (const j of [a, b, c]) { NN[j] += n[0]; NN[j + 1] += n[1]; NN[j + 2] += n[2]; }
    }
    for (let j = 0; j < NN.length; j += 3) { const n = norm([NN[j], NN[j + 1], NN[j + 2]]); NN[j] = n[0]; NN[j + 1] = n[1]; NN[j + 2] = n[2]; }
    return { P: new Float32Array(P), N: NN, T: new Uint32Array(T) };
  }
  UI.HAND_REAL = { build, shapeOf, BI, BONES };
})(window.EOF);
