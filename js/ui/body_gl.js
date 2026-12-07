'use strict';
// Своё тело от первого лица: посмотришь вниз — видно грудь, живот, ноги и руки, что не заняты вещью.
// Тело — базовая модель человека MakeHuman (CC0, js/ui/body_mesh_data.js) без головы: глаза героя — сама камера.
// Сложение — по народу, полу и силе (те же цели формы, что у руки). Одежда — какая надета: рубаха, куртка,
// стёганка, кольчуга, латы, шуба, ряса, лохмотья, штаны, юбка, лапти, сапоги, перчатки. Облегающее шьётся
// по сетке-«трико» (она чуть над кожей), подолы — по сетке-«юбке»; край одежды режется точно по своей линии,
// верхнее ложится поверх нижнего, а кожа под одеждой не рисуется.
// Части тела (туловище, бёдра, голени, ступни, плечи, предплечья, кисти) движутся целиком, а сгибы —
// суставы, где вершина весит на двух частях, — пересчитываются каждый кадр. На ходу ноги шагают и руки
// качаются, в прыжке ноги поджаты, в пинке нога взлетает вперёд. Рука, что держит вещь, — отдельная, в кадре
// (js/ui/hand_gl.js), а у тела она спрятана.
(function (E) {
  const UI = E.UI, G = E.G;
  const B = E.BODY_MESH, P3 = E.Gfx && E.Gfx.P3, HL = UI.HGL;
  if (!B || !P3 || !HL) return;
  const H = HL.H;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const bytes = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
  const GR = {}; B.groups.forEach((g, i) => { GR[g] = i; });
  const NG = B.groups.length;
  const ARM = new Set(['uarm.L', 'farm.L', 'hand.L', 'uarm.R', 'farm.R', 'hand.R'].map((g) => GR[g]));

  // ---------- данные (разворачиваются один раз) ----------
  let DATA = null;
  function data() {
    if (DATA) return DATA;
    const n = B.n, ps = new Int16Array(bytes(B.pos)), pos = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) pos[i] = ps[i] / B.ps;
    const quads = {}; for (const k in B.quads) quads[k] = new Uint16Array(bytes(B.quads[k]));
    const deltas = {}; for (const k in B.deltas) deltas[k] = { m: B.deltas[k].m, d: new Int8Array(bytes(B.deltas[k].d)) };
    DATA = { n, pos, quads, wb: new Uint8Array(bytes(B.wb)), ww: new Uint8Array(bytes(B.ww)), deltas };
    return DATA;
  }

  // ---------- сложение ----------
  function shapeK(L) {
    const K = UI.HAND_REAL ? UI.HAND_REAL.shapeOf(L) : { female: L.f ? 1 : 0, muscle: 0.3 };
    return { female: K.female || 0, muscle: clamp((K.muscle || 0) * 0.7, 0, 1), lean: K.lean || 0, heavy: (K.heavy || 0) * 0.8 };
  }
  function shaped(K) {
    const D0 = data(), P = Float32Array.from(D0.pos);
    for (const k of Object.keys(K)) {
      const w = K[k], d = D0.deltas[k];
      if (!w || !d) continue;
      const s = d.m / 127 * w;
      for (let i = 0; i < P.length; i++) P[i] += d.d[i] * s;
    }
    return P;
  }
  function jointsOf(P) {
    const J = {};
    for (const k of Object.keys(B.joints)) { const vs = B.joints[k], m = [0, 0, 0]; for (const v of vs) for (let i = 0; i < 3; i++) m[i] += P[v * 3 + i] / vs.length; J[k] = m; }
    return J;
  }
  // высоты тела (дм): по ним сидит одежда
  function levels(J) {
    const y = (k) => J[k][1], hip = (y('hipL') + y('hipR')) / 2, knee = (y('kneeL') + y('kneeR')) / 2, ank = (y('ankleL') + y('ankleR')) / 2, sh = (y('shL') + y('shR')) / 2;
    return {
      ank, knee, hip, sh, top: 99, bottom: -99,
      crotch: hip - (hip - knee) * 0.22, waist: hip + (sh - hip) * 0.27, bustLo: hip + (sh - hip) * 0.5, bustHi: hip + (sh - hip) * 0.86,
      midThigh: hip - (hip - knee) * 0.5, aboveKnee: knee + (hip - knee) * 0.12, belowKnee: knee - (knee - ank) * 0.22, midShin: knee - (knee - ank) * 0.5, ankUp: ank + (knee - ank) * 0.1,
    };
  }

  // ---------- одежда ----------
  // c — цвет, p — узор (cloth, quilt, mail, plate, fur, bracer — кожа), th — толщина над «трико», дм;
  // v: [низ, верх] — по высоте тела (уровни выше); sl — рукав: 1 — до локтя, 2 — до запястья;
  // sk — подол по сетке-юбке (низ); torn — рваный подол; ft — обувь (верх голенища); gl — перчатки; br — наручи
  const WEAR = {
    // нижнее: исподнее и повязка на груди (у женщин — всегда, даже без исподнего)
    under_linen: { c: '#ece4d0', p: 'cloth', th: 0.02, v: ['crotch', 'hip'], dv: -0.3, uv: 0.35 },
    under_wool: { c: '#b8a890', p: 'cloth', th: 0.03, v: ['crotch', 'hip'], dv: -0.3, uv: 0.35 },
    under_silk: { c: '#e8c8d8', p: 'cloth', th: 0.02, v: ['crotch', 'hip'], dv: -0.3, uv: 0.35 },
    band: { c: '#ece4d0', p: 'cloth', th: 0.03, v: ['bustLo', 'bustHi'], dv: -0.15, uv: 0.15, torso: 1 },
    // рубахи
    tunic: { c: '#b0a080', p: 'cloth', th: 0.06, v: ['hip', 'top'], dv: -0.4, sl: 1.35, sk: 'midThigh' },
    shirt_wool: { c: '#6a5a4a', p: 'cloth', th: 0.07, v: ['waist', 'top'], dv: -0.5, sl: 2 },
    shirt_fine: { c: '#ddd4c2', p: 'cloth', th: 0.05, v: ['waist', 'top'], dv: -0.5, sl: 2 },
    linen_shirt: { c: '#e8dcc0', p: 'cloth', th: 0.05, v: ['waist', 'top'], dv: -0.5, sl: 2 },
    // верхнее
    leather: { c: '#5e3c22', p: 'bracer', th: 0.12, v: ['hip', 'top'], dv: -0.2, br: 1 },
    gambeson: { c: '#8a7a5a', p: 'quilt', th: 0.22, v: ['hip', 'top'], dv: -0.3, sl: 2, sk: 'midThigh' },
    chain: { c: '#7a7e86', p: 'mail', th: 0.13, v: ['hip', 'top'], dv: -0.3, sl: 1.55, sk: 'aboveKnee' },
    scale: { c: '#6a6e76', p: 'plate', th: 0.18, v: ['hip', 'top'], dv: -0.3, sl: 1.1, sk: 'midThigh' },
    plate: { c: '#8a92a0', p: 'plate', th: 0.3, v: ['hip', 'top'], dv: -0.25, sl: 2, sk: 'midThigh' },
    furcoat: { c: '#6a4a2e', p: 'fur', th: 0.3, v: ['hip', 'top'], dv: -0.3, sl: 2, sk: 'belowKnee' },
    robe: { c: '#4a3a5a', p: 'cloth', th: 0.12, v: ['hip', 'top'], dv: -0.3, sl: 2, sk: 'ankUp' },
    rags: { c: '#5a4e40', p: 'cloth', th: 0.07, v: ['hip', 'top'], dv: -0.3, sl: 1.2, sk: 'aboveKnee', torn: 1 },
    // штаны и юбка
    trousers: { c: '#a89470', p: 'cloth', th: 0.06, v: ['ankUp', 'waist'], dv: 0, uv: 0.2 },
    pants_wool: { c: '#6a5a4a', p: 'cloth', th: 0.08, v: ['ankUp', 'waist'], dv: 0, uv: 0.2 },
    pants_leather: { c: '#6a4224', p: 'bracer', th: 0.08, v: ['ankUp', 'waist'], dv: 0, uv: 0.2 },
    skirt: { c: '#6a3a5a', p: 'cloth', th: 0.05, v: ['hip', 'waist'], dv: -0.3, uv: 0.2, sk: 'belowKnee' },
    // обувь
    shoes_bast: { c: '#c8a868', p: 'wrap', th: 0.07, ft: 'ankUp', fu: 0.15 },
    boots: { c: '#6a4224', p: 'bracer', th: 0.1, ft: 'midShin', fu: 0.6 },
    fur_boots: { c: '#8a6a48', p: 'fur', th: 0.18, ft: 'belowKnee', fu: 0 },
  };
  // незнакомое — по месту: что-то вроде рубахи, куртки, штанов, сапог
  const BYSLOT = { shirt: 'shirt_fine', body: 'leather', legs: 'trousers', feet: 'boots', under: 'under_linen' };
  const ORDER = ['body', 'shirt', 'legs', 'feet', 'under'];

  // что надето (снаружи внутрь): описание, слой сетки, свой номер
  function outfit(P, L) {
    const eq = P.eq || {}, out = [];
    for (const slot of ORDER) {
      const it = eq[slot];
      if (!it) continue;
      const w = WEAR[it.b] || WEAR[BYSLOT[slot]];
      if (w) out.push(Object.assign({ id: it.b, slot }, w));
    }
    // приличие: без исподнего и без штанов/подола — простое исподнее; у женщин грудь всегда прикрыта
    const hasLow = out.some((w) => w.slot === 'legs' || w.slot === 'under' || w.sk);
    if (!hasLow) out.push(Object.assign({ id: 'under_linen', slot: 'under' }, WEAR.under_linen));
    const hasTop = out.some((w) => w.v && w.v[1] === 'top');
    if (L.f && !hasTop) out.push(Object.assign({ id: 'band', slot: 'under' }, WEAR.band));
    return out;
  }

  // ---------- сборка сетки по облику и одежде ----------
  const TSB = 2.2;
  function* build(P) {
    const L = HL.lookOf(P), D0 = data();
    const Pp = shaped(shapeK(L)), J = jointsOf(Pp), LV = levels(J);
    yield;
    const n = D0.n, wb = D0.wb, ww = D0.ww;
    // нормали по слоям (слои не делят вершин)
    const Nn = new Float32Array(n * 3);
    for (const k of Object.keys(D0.quads)) {
      const q = D0.quads[k];
      for (let i = 0; i < q.length; i += 4) {
        const a = q[i], b = q[i + 1], c = q[i + 2], d = q[i + 3];
        const ux = Pp[c * 3] - Pp[a * 3], uy = Pp[c * 3 + 1] - Pp[a * 3 + 1], uz = Pp[c * 3 + 2] - Pp[a * 3 + 2];
        const vx = Pp[d * 3] - Pp[b * 3], vy = Pp[d * 3 + 1] - Pp[b * 3 + 1], vz = Pp[d * 3 + 2] - Pp[b * 3 + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        for (const v of [a, b, c, d]) { Nn[v * 3] += nx; Nn[v * 3 + 1] += ny; Nn[v * 3 + 2] += nz; }
      }
    }
    for (let v = 0; v < n; v++) { const l = Math.hypot(Nn[v * 3], Nn[v * 3 + 1], Nn[v * 3 + 2]) || 1; Nn[v * 3] /= l; Nn[v * 3 + 1] /= l; Nn[v * 3 + 2] /= l; }
    yield;
    // где вершина: часть тела (по главной кости) и доля вдоль руки: плечо 0…1, предплечье 1…2, кисть 2…3
    const seg = (v, a, b) => { const ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2], l2 = ax * ax + ay * ay + az * az || 1; return ((Pp[v * 3] - a[0]) * ax + (Pp[v * 3 + 1] - a[1]) * ay + (Pp[v * 3 + 2] - a[2]) * az) / l2; };
    const reg = new Uint8Array(n), armS = new Float32Array(n);
    for (let v = 0; v < n; v++) {
      const g = wb[v * 3], name = B.groups[g];
      reg[v] = g;
      if (!ARM.has(g)) continue;
      const S = name.slice(-1), sh = J['sh' + S], el = J['elb' + S], wr = J['wr' + S];
      if (name[0] === 'u') armS[v] = seg(v, sh, el);
      else if (name[0] === 'f') armS[v] = 1 + seg(v, el, wr);
      else armS[v] = 2 + clamp(seg(v, wr, [wr[0] * 2 - el[0], wr[1] * 2 - el[1], wr[2] * 2 - el[2]]), 0, 1);
    }
    const isFoot = (v) => reg[v] === GR['foot.L'] || reg[v] === GR['foot.R'];
    // одежда и её охват: c > 0 — вершина под ней (дм по высоте, доли руки по рукаву)
    const W0 = outfit(P, L);
    const glove = H.gloveMat(P);
    const lv = (k, d) => (LV[k] == null ? 0 : LV[k]) + (d || 0);
    const cover = (w, v, layer) => {
      const y = Pp[v * 3 + 1];
      if (layer === 'skirt') {
        if (!w.sk) return -1;
        let hem = lv(w.sk);
        // рваный подол: зубцы по кругу
        if (w.torn) { const a = Math.atan2(Pp[v * 3], Pp[v * 3 + 2]); hem += (Math.sin(a * 7) * 0.5 + Math.sin(a * 13 + 1) * 0.3) * 0.45 + 0.2; }
        return y - hem;
      }
      let c = -1;
      if (ARM.has(reg[v])) {
        const s = armS[v];
        if (w.sl) c = Math.max(c, (w.sl - s) * 2);
        if (w.br) c = Math.max(c, Math.min(s - 1.12, 1.88 - s) * 2);
        return c;
      }
      if (w.v && !(w.torso && reg[v] !== GR.torso)) c = Math.max(c, Math.min(y - lv(w.v[0], w.dv), lv(w.v[1], w.uv) - y));
      if (w.ft) c = Math.max(c, isFoot(v) ? 1 : lv(w.ft, w.fu) - y);
      return c;
    };
    // материал: цвет — тем же путём, что у рукава руки в кадре
    const desat = (o, k) => { const t = o.tint, l = t[0] * 0.3 + t[1] * 0.59 + t[2] * 0.11; return { tint: t.map((c) => l + (c - l) * k), tex: o.tex, kind: o.kind }; };
    const SKIN = desat(HL.matInfo('skin', L.hairy ? 'hair' : null, L), 0.82);
    const matOf = (w) => {
      const m = HL.matInfo('sleeve', w.p === 'wrap' ? 'cloth' : w.p, { col: { sleeve: w.c } });
      if (w.p === 'wrap') m.tex = 'hwrap';
      return m;
    };
    const GLOVE = glove ? HL.matInfo(glove, glove === 'gauntlet' ? 'plate' : null, L) : null;
    // слои: кожа (с перчатками), трико (облегающее), юбка (подолы)
    const LAY = {
      body: (glove ? [{ m: GLOVE, th: glove === 'gauntlet' ? 0.08 : 0.04, c: (v) => (ARM.has(reg[v]) ? (armS[v] - 1.84) * 3 : -1) }] : []),
      tights: W0.filter((w) => w.v || w.sl || w.br || w.ft).map((w) => ({ m: matOf(w), th: w.th, c: (v) => cover(w, v, 'tights') })),
      skirt: W0.filter((w) => w.sk).map((w) => ({ m: matOf(w), th: 0.04 + w.th * 0.4, c: (v) => cover(w, v, 'skirt') })),
    };
    // кожу под облегающим не рисуем (с запасом — край одежды ложится поверх кожи), ноги под подолом — тоже
    const hideSkin = (v) => {
      let h = -1;
      for (const w of W0) {
        if (w.v || w.sl || w.br || w.ft) h = Math.max(h, cover(w, v, 'tights') - 0.12);
        if (w.sk && !ARM.has(reg[v])) h = Math.max(h, Pp[v * 3 + 1] - lv(w.sk) - 0.8);
      }
      return h;
    };
    yield;
    // ---------- нарезка: каждый четырёхугольник — на куски по одежде, край точно по линии ----------
    const rig = []; for (let g = 0; g < NG; g++) rig.push([]);
    const band = [], bandW = [];
    const vert = (v, nc) => ({ p: [Pp[v * 3], Pp[v * 3 + 1], Pp[v * 3 + 2]], n: [Nn[v * 3], Nn[v * 3 + 1], Nn[v * 3 + 2]], w: [[wb[v * 3], ww[v * 3] / 255], [wb[v * 3 + 1], ww[v * 3 + 1] / 255], [wb[v * 3 + 2], ww[v * 3 + 2] / 255]].filter((x) => x[1] > 0), c: new Float32Array(nc) });
    const lerpW = (a, b, t) => {
      const m = new Map();
      for (const [g, w] of a) m.set(g, (m.get(g) || 0) + w * (1 - t));
      for (const [g, w] of b) m.set(g, (m.get(g) || 0) + w * t);
      const l = [...m].sort((x, y) => y[1] - x[1]).slice(0, 3), s = l.reduce((q, x) => q + x[1], 0) || 1;
      return l.map((x) => [x[0], x[1] / s]);
    };
    const lerpV = (a, b, t) => {
      const c = new Float32Array(a.c.length); for (let i = 0; i < c.length; i++) c[i] = a.c[i] + (b.c[i] - a.c[i]) * t;
      return { p: [0, 1, 2].map((i) => a.p[i] + (b.p[i] - a.p[i]) * t), n: [0, 1, 2].map((i) => a.n[i] + (b.n[i] - a.n[i]) * t), w: lerpW(a.w, b.w, t), c };
    };
    // отсечь многоугольник по знаку c[k]: keep > 0 — оставить, где c > 0, иначе — где c <= 0
    const clip = (poly, k, pos) => {
      const out = [], s = pos ? 1 : -1;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length], ca = a.c[k] * s, cb = b.c[k] * s;
        if (ca > 0) out.push(a);
        if ((ca > 0) !== (cb > 0)) out.push(lerpV(a, b, ca / (ca - cb)));
      }
      return out;
    };
    const emit = (poly, m, th) => {
      // нормаль грани — для плоской развёртки узора
      for (let i = 1; i + 1 < poly.length; i++) {
        const tri = [poly[0], poly[i], poly[i + 1]];
        const P0 = tri.map((q) => [q.p[0] + q.n[0] * th, q.p[1] + q.n[1] * th, q.p[2] + q.n[2] * th]);
        const u = [P0[1][0] - P0[0][0], P0[1][1] - P0[0][1], P0[1][2] - P0[0][2]], w2 = [P0[2][0] - P0[0][0], P0[2][1] - P0[0][1], P0[2][2] - P0[0][2]];
        const fx = Math.abs(u[1] * w2[2] - u[2] * w2[1]), fy = Math.abs(u[2] * w2[0] - u[0] * w2[2]), fz = Math.abs(u[0] * w2[1] - u[1] * w2[0]);
        if (fx + fy + fz < 1e-9) continue;
        const tile = P3.tex(m.tex);
        // целиком на одной части тела — в неподвижную сетку части, иначе — в пересчитываемый сгиб
        const g0 = tri[0].w[0][0];
        const solid = tri.every((q) => q.w[0][0] === g0 && q.w[0][1] > 0.985);
        const out = solid ? rig[g0] : band;
        for (let k = 0; k < 3; k++) {
          const q = tri[k], p = P0[k], nl = Math.hypot(q.n[0], q.n[1], q.n[2]) || 1;
          const l = fx >= fy && fx >= fz ? [p[2], p[1]] : fy >= fz ? [p[0], p[2]] : [p[0], p[1]];
          out.push(p[0], p[1], p[2], 20.5 + l[0] * TSB, 20.5 + l[1] * TSB, tile[0], tile[1], q.n[0] / nl, q.n[1] / nl, q.n[2] / nl, 1, m.kind, m.tint[0], m.tint[1], m.tint[2]);
          if (!solid) { const w = q.w; for (let j = 0; j < 3; j++) bandW.push(w[j] ? w[j][0] : 0, w[j] ? w[j][1] : 0); }
        }
      }
    };
    let cnt = 0;
    for (const layer of ['body', 'tights', 'skirt']) {
      const q = D0.quads[layer], cl = LAY[layer], nc = cl.length + 1;
      if (layer !== 'body' && !cl.length) continue;
      // охват по каждой одежде слоя (+ для кожи — спрятанное под одеждой)
      const cache = new Map();
      const V = (v) => {
        let o = cache.get(v);
        if (!o) { o = vert(v, nc); for (let k = 0; k < cl.length; k++) o.c[k] = cl[k].c(v); if (layer === 'body') o.c[cl.length] = hideSkin(v); cache.set(v, o); }
        return o;
      };
      for (let i = 0; i < q.length; i += 4) {
        let poly = [V(q[i]), V(q[i + 1]), V(q[i + 2]), V(q[i + 3])];
        for (let k = 0; k < cl.length && poly.length >= 3; k++) {
          if (!poly.some((x) => x.c[k] > 0)) continue;
          const piece = clip(poly, k, true);
          if (piece.length >= 3) emit(piece, cl[k].m, cl[k].th);
          poly = clip(poly, k, false);
        }
        // кожа: то, что не под одеждой
        if (layer === 'body' && poly.length >= 3) {
          const skin = poly.some((x) => x.c[cl.length] > 0) ? clip(poly, cl.length, false) : poly;
          if (skin.length >= 3) emit(skin, SKIN, 0);
        }
        if (++cnt % 1500 === 0) yield;
      }
    }
    const meshes = rig.map((a) => HL.upload(a));
    return {
      body: true, J, LV, rig: meshes, band: band.length ? { a: new Float32Array(band), w: new Float32Array(bandW), n: band.length / 15 } : null,
      tris: (rig.reduce((s, a) => s + a.length, 0) + band.length) / 45,
    };
  }
  UI.BODY_WEAR = WEAR;

  // ---------- поза: повороты частей тела ----------
  const mmul = (A, Bm) => { const o = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = A[i * 3] * Bm[j] + A[i * 3 + 1] * Bm[3 + j] + A[i * 3 + 2] * Bm[6 + j]; return o; };
  const mvec = (A, v) => [A[0] * v[0] + A[1] * v[1] + A[2] * v[2], A[3] * v[0] + A[4] * v[1] + A[5] * v[2], A[6] * v[0] + A[7] * v[1] + A[8] * v[2]];
  const nrm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  function rotAxis(a, ang) {
    const [x, y, z] = nrm(a), c = Math.cos(ang), s = Math.sin(ang), t = 1 - c;
    return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
  }
  // поворот, переводящий направление a в b (кратчайший)
  function align(a, b) {
    a = nrm(a); b = nrm(b);
    const ax = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], s = Math.hypot(ax[0], ax[1], ax[2]), c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    if (s < 1e-6) return I3.slice();
    return rotAxis(ax, Math.atan2(s, c));
  }
  // направление в сагиттальной плоскости: угол от «вниз» вперёд (+z модели), с отводом в сторону
  const dirOf = (fwd, side) => nrm([side, -Math.cos(fwd), Math.sin(fwd)]);
  // часть, повёрнутая вокруг сустава: p' = R·p + t, где сустав j (уже сдвинутый в jt) остаётся на месте
  const part = (R, j, jt) => { const r = mvec(R, j); return { R, t: [jt[0] - r[0], jt[1] - r[1], jt[2] - r[2]] }; };
  const apply = (X, p) => { const r = mvec(X.R, p); return [r[0] + X.t[0], r[1] + X.t[1], r[2] + X.t[2]]; };
  // a — углы: hip/knee/ankle (вперёд +), shoulder (мах вперёд +), elbow
  function legPose(J, S, a, out) {
    const hip = J['hip' + S], knee = J['knee' + S], ank = J['ankle' + S], sd = S === 'L' ? 1 : -1;
    const Rt = align(sub(knee, hip), dirOf(a.hip, sd * 0.03));
    const T = part(Rt, hip, hip);
    const kneeW = apply(T, knee);
    const Rs = mmul(align(mvec(Rt, sub(ank, knee)), dirOf(a.hip - a.knee, sd * 0.03)), Rt);
    const Sh = part(Rs, knee, kneeW);
    const ankW = apply(Sh, ank);
    // стопа: повёрнута с голенью, плюс подъём носка вокруг поперечной оси голени
    const Fo = part(mmul(rotAxis(mvec(Rs, [1, 0, 0]), -(a.ankle || 0)), Rs), ank, ankW);
    out[GR['thigh.' + S]] = T; out[GR['shin.' + S]] = Sh; out[GR['foot.' + S]] = Fo;
  }
  function armPose(J, S, a, out) {
    const sh = J['sh' + S], el = J['elb' + S], wr = J['wr' + S], sd = S === 'L' ? 1 : -1;
    const Ru = align(sub(el, sh), dirOf(a.sh, sd * 0.16));
    const U = part(Ru, sh, sh), elW = apply(U, el);
    const Rf = mmul(align(mvec(Ru, sub(wr, el)), dirOf(a.sh + a.elb, sd * 0.06)), Ru);
    const F = part(Rf, el, elW), wrW = apply(F, wr);
    // кисть — свободно, чуть внутрь
    const Rh = mmul(rotAxis(mvec(Rf, sub(wr, el)), sd * 0.35), Rf);
    out[GR['uarm.' + S]] = U; out[GR['farm.' + S]] = F; out[GR['hand.' + S]] = part(Rh, wr, wrW);
  }
  // походка: ph — фаза шага (рад), amp — размах 0…1; прыжок — поджать ноги; пинок — фаза 0…1
  function poseOf(J, st) {
    const X = new Array(NG);
    X[GR.torso] = { R: I3, t: [0, 0, 0] };
    const a = st.amp, ph = st.ph;
    const leg = (p) => {
      const hip = 0.42 * a * Math.sin(p), sw = Math.max(0, Math.cos(p + 0.3));
      return { hip, knee: a * (0.06 + 0.8 * sw * sw), ankle: 0.22 * a * Math.sin(p + 0.6) };
    };
    const lL = leg(ph), lR = leg(ph + Math.PI);
    if (st.jump) for (const l of [lL, lR]) { l.hip += 0.55 * st.jump; l.knee += 1.0 * st.jump; l.ankle -= 0.3 * st.jump; }
    // пинок: замах (бедро вверх, колено согнуто) → выпрямить голень вперёд-вверх → вернуть
    if (st.kick >= 0 && st.kick < 1) {
      const k = st.kick, l = st.kickSide === 'L' ? lL : lR, o = st.kickSide === 'L' ? lR : lL;
      const e = (x) => x * x * (3 - 2 * x);
      let hip, knee;
      if (k < 0.22) { const t = e(k / 0.22); hip = 1.5 * t; knee = 1.8 * t; }
      else if (k < 0.36) { const t = e((k - 0.22) / 0.14); hip = 1.5 + 0.6 * t; knee = 1.8 * (1 - t) + 0.05; }
      else if (k < 0.58) { hip = 2.1 - (k - 0.36) * 0.5; knee = 0.05 + (k - 0.36) * 0.4; }
      else { const t = e((k - 0.58) / 0.42); hip = 1.99 * (1 - t); knee = 0.14 * (1 - t) + Math.sin(t * Math.PI) * 0.9; }
      l.hip = hip; l.knee = knee; l.ankle = -0.4 * Math.min(1, hip);
      o.hip = -0.12 * Math.min(1, hip); o.knee = 0.25 * Math.min(1, hip); o.ankle = 0;
    }
    legPose(J, 'L', lL, X); legPose(J, 'R', lR, X);
    // руки качаются против ног
    const arm = (p) => ({ sh: -0.28 * a * Math.sin(p) + 0.04, elb: 0.18 + 0.22 * a * Math.max(0, Math.sin(-p)) });
    const aL = arm(ph), aR = arm(ph + Math.PI);
    if (st.jump) for (const q of [aL, aR]) { q.sh += 0.3 * st.jump; q.elb += 0.3 * st.jump; }
    armPose(J, 'L', aL, X); armPose(J, 'R', aR, X);
    return X;
  }

  // ---------- кадр ----------
  const st = { ph: 0, amp: 0, w0: null, t: 0, ex: null, ez: null };
  UI.BODY_KICK = null;
  UI.bodyGL = function (now, v) {
    const P = G.P;
    if (!P || P.dead || UI.BODY_GL_OFF) return null;
    HL.pump(UI.HAND_GL_SYNC ? 1e9 : 6);
    const cam = v.cam, RT = E.RT;
    const kick = UI.BODY_KICK != null ? UI.BODY_KICK : RT && RT.kickT ? (now - RT.kickT) / (RT.KICK_MS || 520) : 9;
    const kicking = kick >= 0 && kick < 1;
    // смотришь вперёд — тела не видно; считаем его только когда взгляд опущен или бьёшь ногой
    if ((cam.pitch || 0) > -0.32 && !kicking && !UI.BODY_GL_ALWAYS) { st.w0 = null; return null; }
    const L = HL.lookOf(P);
    const key = 'b|' + L.key + '|' + (H.gloveMat(P) || '') + '|' + ORDER.map((s) => (P.eq[s] ? P.eq[s].b : '-')).join(',');
    const M = HL.want(key, () => build(P));
    if (!M) { UI.animUntil = Math.max(UI.animUntil || 0, now + 40); return null; }
    // шаг: фаза по пройденному пути, длина шага растёт со скоростью
    const dt = st.t ? clamp((now - st.t) / 1000, 0, 0.1) : 0;
    const walked = v.walked || 0, dw = st.w0 == null ? 0 : clamp(walked - st.w0, 0, 0.5);
    st.w0 = walked; st.t = now;
    const sp = dt > 0 ? dw / dt : 0;
    const stride = 0.62 + clamp(sp, 0, 6) * 0.09;
    // назад — шаг в обратную сторону
    let back = 1;
    if (st.ex != null && dw > 1e-4) { const fx = Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), mx = cam.x - st.ex, mz = cam.z - st.ez; if (mx * fx + mz * fz < -0.3 * Math.hypot(mx, mz)) back = -1; }
    st.ex = cam.x; st.ez = cam.z;
    st.ph += back * dw / stride * Math.PI * 2;
    const tgt = v.moving ? clamp(0.55 + sp * 0.12, 0, 1) : 0;
    st.amp += (tgt - st.amp) * (1 - Math.exp(-dt * 8));
    if (!v.moving && st.amp < 0.05) st.ph += (Math.round(st.ph / Math.PI) * Math.PI - st.ph) * Math.min(1, dt * 6);
    // для проверки: поза задана снаружи
    if (UI.BODY_POSE) { st.ph = UI.BODY_POSE.ph; st.amp = UI.BODY_POSE.amp; }
    if (st.amp > 0.02 || kicking) UI.animUntil = Math.max(UI.animUntil || 0, now + 40);
    const jump = RT && RT.jy > 0 ? clamp(RT.jy * 3, 0, 1) : 0;
    const left = P.hand === 'L';
    const X = poseOf(M.J, { ph: st.ph, amp: st.amp, jump, kick: kicking ? kick : -1, kickSide: left ? 'L' : 'R' });
    // для проверки: тело развёрнуто вокруг своей оси (смотреть на него спереди)
    if (UI.BODY_TURN) {
      const Rt = rotAxis([0, 1, 0], UI.BODY_TURN), Cm = [M.J.eye[0], 0, M.J.eye[2]], rc = mvec(Rt, Cm), ct = sub(Cm, rc);
      for (let g = 0; g < NG; g++) if (X[g]) { const t = mvec(Rt, X[g].t); X[g] = { R: mmul(Rt, X[g].R), t: [t[0] + ct[0], t[1] + ct[1], t[2] + ct[2]] }; }
    }
    // руки, что держат вещь, — в кадре отдельно; у тела их нет
    const hide = new Set();
    if (UI.handGLOn) {
      const swM = UI.HAND_SW != null ? UI.HAND_SW : RT ? (now - (RT.swing || 0)) / 420 : 9;
      const swO = UI.HAND_SW_OFF != null ? UI.HAND_SW_OFF : RT ? (now - (RT.swingOff || 0)) / 420 : 9;
      const main = left ? 'L' : 'R', off = left ? 'R' : 'L';
      const twoH = E.Gm.twoHanded && E.Gm.twoHanded(P.eq.hand);
      const CP = E.Hold ? E.Hold.frame(now) : null;
      const busyM = P.eq.hand || (swM >= 0 && swM < 1);
      const busyO = P.eq.off || (!P.eq.off && P.light > 0) || CP || (swO >= 0 && swO < 1 && !twoH) || twoH;
      if (busyM) for (const g of ['uarm.', 'farm.', 'hand.']) hide.add(GR[g + main]);
      if (busyO) for (const g of ['uarm.', 'farm.', 'hand.']) hide.add(GR[g + off]);
    }
    // тело → кадр: ось x модели — влево героя, z — вперёд; глаза модели — в камере, тело чуть позади
    const s = 0.82 / (M.J.eye[1] - B_GROUND(M)), cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
    const Rw = [cy, 0, sy], Fw = [sy, 0, -cy];
    const Wm = [-Rw[0] * s, 0, Fw[0] * s, 0, s, 0, -Rw[2] * s, 0, Fw[2] * s];
    // глядя вниз, голова клонится — глаза уходят вперёд, за грудь: видно живот, ноги и носки
    const nod = clamp((-(cam.pitch || 0) - 0.55) / 0.8, 0, 1);
    const A = [M.J.eye[0], M.J.eye[1] - nod * 0.5, M.J.eye[2] + (UI.BODY_BACK != null ? UI.BODY_BACK : 0.3 + nod * 1.4)];
    const eyeW = [cam.x, cam.y, cam.z];
    const list = [];
    const colMaj = (Mx) => new Float32Array([Mx[0], Mx[3], Mx[6], Mx[1], Mx[4], Mx[7], Mx[2], Mx[5], Mx[8]]);
    const offOf = (t) => { const d = mvec(Wm, sub(t, A)); return [eyeW[0] + d[0], eyeW[1] + d[1], eyeW[2] + d[2]]; };
    for (let g = 0; g < NG; g++) {
      const h = M.rig[g];
      if (!h || hide.has(g) || !X[g]) continue;
      list.push({ h, rot: colMaj(mmul(Wm, X[g].R)), off: offOf(X[g].t) });
    }
    // сгибы: каждая вершина — смесь частей по своим весам. Стоишь на месте — поза та же: сгибы собраны
    // один раз в сетку и ставятся целиком, как части тела; идёшь — пересчёт каждый кадр
    let dyn = null;
    if (M.band) {
      const still = st.amp < 0.02 && !kicking && !jump && !UI.BODY_TURN && !UI.BODY_POSE;
      const sig = [...hide].sort().join(',');
      if (still) {
        if (!M.still || M.still.sig !== sig) {
          if (M.still && M.still.h) P3.free(M.still.h);
          const a = bandSkin(M.band, X.map((x) => (x ? x.R : null)), X.map((x) => (x ? x.t : null)), hide);
          M.still = { sig, h: a ? HL.upload(a) : null };
        }
        if (M.still.h) list.push({ h: M.still.h, rot: colMaj(Wm), off: offOf([0, 0, 0]) });
      } else {
        const a = bandSkin(M.band, X.map((x) => (x ? mmul(Wm, x.R) : null)), X.map((x) => (x ? offOf(x.t) : null)), hide);
        if (a) dyn = { a, n: a.length / 15 };
      }
    }
    return { list, dyn, skyOff: 1 - clamp(v.skyK == null ? 1 : v.skyK, 0, 1) };
  };
  // сгибы: вершина = Σ вес · (поворот части · точка + сдвиг части); Rw2/Tw — по частям тела
  function bandSkin(Bd, Rw2, Tw, hide) {
    {
      const a = Bd.a, w = Bd.w, o = new Float32Array(a.length);
      let k = 0;
      for (let t = 0; t < Bd.n; t += 3) {
        // треугольник у спрятанной руки — прочь
        let hid = false;
        for (let j = 0; j < 3 && !hid; j++) { const i = t + j; if (hide.has(w[i * 6]) && w[i * 6 + 1] > 0.5) hid = true; }
        if (hid) continue;
        for (let j = 0; j < 3; j++) {
          const i = t + j, b = i * 15, x = a[b], y = a[b + 1], z = a[b + 2], nx = a[b + 7], ny = a[b + 8], nz = a[b + 9];
          let px = 0, py = 0, pz = 0, qx = 0, qy = 0, qz = 0;
          for (let q = 0; q < 3; q++) {
            const g = w[i * 6 + q * 2], ww = w[i * 6 + q * 2 + 1];
            if (!ww) continue;
            const R = Rw2[g] || Rw2[0], T = Tw[g] || Tw[0];
            px += (R[0] * x + R[1] * y + R[2] * z + T[0]) * ww; py += (R[3] * x + R[4] * y + R[5] * z + T[1]) * ww; pz += (R[6] * x + R[7] * y + R[8] * z + T[2]) * ww;
            qx += (R[0] * nx + R[1] * ny + R[2] * nz) * ww; qy += (R[3] * nx + R[4] * ny + R[5] * nz) * ww; qz += (R[6] * nx + R[7] * ny + R[8] * nz) * ww;
          }
          const ql = Math.hypot(qx, qy, qz) || 1;
          o[k] = px; o[k + 1] = py; o[k + 2] = pz; o[k + 3] = a[b + 3]; o[k + 4] = a[b + 4]; o[k + 5] = a[b + 5]; o[k + 6] = a[b + 6];
          o[k + 7] = qx / ql; o[k + 8] = qy / ql; o[k + 9] = qz / ql; o[k + 10] = a[b + 10]; o[k + 11] = a[b + 11]; o[k + 12] = a[b + 12]; o[k + 13] = a[b + 13]; o[k + 14] = a[b + 14];
          k += 15;
        }
      }
      return k ? (k === o.length ? o : o.slice(0, k)) : null;
    }
  }
  const B_GROUND = (M) => (M.Jg != null ? M.Jg : (M.Jg = M.J.ground[1]));
})(window.EOF);
