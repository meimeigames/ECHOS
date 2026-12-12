'use strict';
// Рука от первого лица — настоящая объёмная. Кисть с пальцами, костяшками и ногтями, запястье,
// рукав по одежде и то, что в руке, строятся из тех же форм, что и прежний рисунок (js/ui/hand3d.js),
// но уже сеткой треугольников: форма задана расстоянием до поверхности, сетка снимается с неё
// «поверхностными сетями» (вершина в каждой ячейке, где форма пересекает ребро, — среднее точек
// пересечения; четырёхугольник на каждое пересечённое ребро), нормали — по наклону расстояния.
// Рука стоит в самом 3D-кадре: её освещают солнце, небо и огни вокруг, на неё падает тень,
// металл блестит и отражает небо, кристалл посоха и пламя факела светятся сами.
// Движение: удар — замах и взмах всей руки от локтя с поворотом кисти, укол — выпад вперёд,
// выстрел — отдача, кулак — тычок; на ходу рука покачивается, при повороте взгляда отстаёт,
// при смене вещи уходит вниз, ко рту — когда ешь и пьёшь. Вторая рука — зеркальная.
(function (E) {
  const UI = E.UI, G = E.G, D = E.D;
  const H = UI.HAND_SDF, P3 = E.Gfx && E.Gfx.P3;
  if (!H || !P3) return;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const ease = (t) => t * t * (3 - 2 * t);

  // ============================================================
  // Текстуры руки: светлые, мягкие — цвет даёт материал
  // ============================================================
  const N = 32;
  function tnoise(r, cells) {
    const g = []; for (let i = 0; i < cells * cells; i++) g.push(r());
    return (x, y) => {
      const fx = (x / N) * cells, fy = (y / N) * cells, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
      const at = (a, b) => g[((b % cells + cells) % cells) * cells + ((a % cells + cells) % cells)];
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      return (at(ix, iy) * (1 - sx) + at(ix + 1, iy) * sx) * (1 - sy) + (at(ix, iy + 1) * (1 - sx) + at(ix + 1, iy + 1) * sx) * sy;
    };
  }
  const tex = (fn) => (d, name, r) => {
    const a = tnoise(r, 4), b = tnoise(r, 16);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const v = fn(x, y, a(x, y), b(x, y), r), k = (y * N + x) * 4;
      const c = Array.isArray(v) ? v : [v, v, v];
      d[k] = clamp(c[0], 0, 255); d[k + 1] = clamp(c[1], 0, 255); d[k + 2] = clamp(c[2], 0, 255); d[k + 3] = 255;
    }
  };
  const T = P3.TEX;
  // кожа: мягкие пятна, тонкая сеточка бороздок (как на тыле кисти) и поры
  T.hskin = tex((x, y, a, b, r) => {
    let v = 232 + (a - 0.5) * 9 + (b - 0.5) * 5;
    if ((x + y * 2) % 7 === 0 || (x * 2 - y + 64) % 9 === 0) v -= 3;
    if (r() < 0.025) v -= 7;
    return [v + 1, v, v];
  });
  // ткань: полотняное переплетение
  T.hcloth = tex((x, y, a, b) => 214 + ((x + (y >> 1)) % 2 ? 9 : -5) + ((y + (x >> 1)) % 2 ? 5 : -3) + (a - 0.5) * 16);
  // стёганка: ромбы швов
  T.hquilt = tex((x, y, a) => ((x + y) % 8 === 0 || (x - y + 64) % 8 === 0 ? 160 : 222 + (a - 0.5) * 14));
  // кольчуга: ряды колец со сдвигом
  T.hmail = tex((x, y) => { const row = y >> 2, cx = ((x + (row % 2) * 2) % 4) - 1.5, cy = (y % 4) - 1.5, dd = Math.hypot(cx, cy); return dd > 0.9 && dd < 2.0 ? 236 - dd * 20 : 108; });
  // сталь: продольная шлифовка
  T.hsteel = tex((x, y, a, b, r) => 210 + (tnoiseLine(x, y) - 0.5) * 22 + (a - 0.5) * 10);
  const LINE = []; for (let i = 0; i < N; i++) LINE.push(Math.random());
  function tnoiseLine(x, y) { return (LINE[x % N] * 0.7 + LINE[(x * 7 + 3) % N] * 0.3); }
  // дерево: волокна вдоль древка
  T.hwood = tex((x, y, a, b) => { const g = Math.sin(x * 0.9 + a * 7 + Math.sin(y * 0.2) * 1.5); return 196 + g * 22 + (b - 0.5) * 14 - (Math.abs(g) < 0.12 ? 18 : 0); });
  // кожа выделанная: зерно и складки
  T.hleather = tex((x, y, a, b) => 206 + (a - 0.5) * 30 + (b - 0.5) * 20 - (Math.abs(Math.sin(x * 0.5 + a * 8)) < 0.08 ? 22 : 0));
  // обмотка рукояти: косые витки
  T.hwrap = tex((x, y, a) => { const k = (x + y * 2) % 8; return (k < 1 ? 130 : 214 - Math.abs(k - 4.5) * 6) + (a - 0.5) * 12; });
  // мех: пряди
  T.hfur = tex((x, y, a, b) => 196 + Math.sin(x * 1.7 + y * 0.6 + a * 9) * 26 + (b - 0.5) * 24);
  // волоски на руке
  T.hhair = tex((x, y, a, b, r) => { const v = 226 + (a - 0.5) * 12; return (x * 5 + y * 3) % 11 === 0 && r() < 0.6 ? v - 46 : v; });
  // гладкое: стекло, ногти, кристаллы, пергамент
  T.hplain = tex((x, y, a, b) => 236 + (a - 0.5) * 8 + (b - 0.5) * 4);

  // материал → текстура и вид: 17 — матовое (кожа, ткань, дерево), 18 — блестящее, 15 — светится само
  const MAT = {
    skin: ['hskin', 17.25], knuckle: ['hskin', 17.25], palm: ['hskin', 17.25], crease: ['hskin', 17.25], wrinkle: ['hskin', 17.25], vein: ['hskin', 17.25],
    nail: ['hplain', 17.45], lunula: ['hplain', 17.45], nailtip: ['hplain', 17.45], cuff: ['hcloth', 17], sleeve: ['hcloth', 17], lace: ['hcloth', 17],
    liquid: ['hplain', 18], mail: ['hmail', 18], fur: ['hfur', 17], glass: ['hplain', 18], parch: ['hcloth', 17], tome: ['hleather', 17],
    bread: ['hleather', 17], herb: ['hplain', 17], flower: ['hplain', 17], burlap: ['hcloth', 17], cork: ['hwood', 17],
    redwhite: ['hplain', 18], wool: ['hcloth', 17], glove: ['hleather', 17], gauntlet: ['hsteel', 18], bracer: ['hleather', 17],
    strap: ['hleather', 17], wrap: ['hwrap', 17], wood: ['hwood', 17], wooddark: ['hwood', 17], bone: ['hskin', 17], rag: ['hcloth', 17],
    steel: ['hsteel', 18], steeldark: ['hsteel', 18], gold: ['hsteel', 18], dawn: ['hsteel', 18], spite: ['hsteel', 18], gem: ['hplain', 18],
  };
  const PAT = { mail: ['hmail', 18], quilt: ['hquilt', 17], fur: ['hfur', 17], plate: ['hsteel', 18], cloth: ['hcloth', 17], bracer: ['hleather', 17], cuff: ['hcloth', 17], hair: ['hhair', 17] };
  const CTEX = { l: ['hleather', 17], w: ['hwood', 17], c: ['hcloth', 17], g: ['hplain', 18], p: ['hplain', 17], f: ['hfur', 17] };
  // насколько светлее брать цвет из ступеней (у металла — средняя ступень, блеск даёт свет)
  function matInfo(mat, pat, L) {
    const em = H.EMISSIVE.has(mat);
    const r = H.rampOf(mat, L);
    const n = r.length;
    const c = r[clamp(Math.round((n - 1) * (em ? 0.5 : H.METAL.has(mat) ? 0.62 : 0.68)), 0, n - 1)];
    const k = em ? 1.3 / 255 : 1.08 / 255;
    // цвет в имени (еда, посуда): «c:#rrggbb/вид» — l корка, w дерево, c ткань, g блестит, p гладкое
    const cv = /^c:#[0-9a-f]{6}\/(\w)/i.exec(mat || '');
    const tp = (pat && PAT[pat]) || MAT[mat] || (cv ? CTEX[cv[1]] : null) || ['hplain', 17];
    // светящееся (кристаллы, стекло фонаря, угли) — вид 19: светится само, грани видны
    return { tint: [c[0] * k, c[1] * k, c[2] * k], tex: em ? 'hplain' : tp[0], kind: em ? 19 : tp[1] };
  }

  // ============================================================
  // Поверхность формы: сетка точек → вершины → треугольники
  // ============================================================
  function* surf(f, box, cell) {
    const c = [0, 0, 0], n = [0, 0, 0], o = [0, 0, 0];
    for (let a = 0; a < 3; a++) {
      const ext = box[a + 3] - box[a];
      let cc = Array.isArray(cell) ? cell[a] : cell, k = Math.ceil(ext / cc) + 4;
      if (k > 150) { k = 150; cc = ext / (k - 4); }
      if (k % 2) k++;
      c[a] = cc; n[a] = k; o[a] = (box[a] + box[a + 3]) / 2 - (k / 2) * cc;
    }
    const nx = n[0], ny = n[1], nz = n[2], sx = nx + 1, sxy = (nx + 1) * (ny + 1);
    const V = new Float32Array(sxy * (nz + 1));
    let any = false, neg = false;
    // сначала — грубая сетка (через B точек); точно считаем только у поверхности,
    // вдали от неё знак и величина берутся из грубой сетки (расстояние там больше диагонали ячейки)
    const B = 4, cx = Math.ceil(nx / B), cyN = Math.ceil(ny / B), cz = Math.ceil(nz / B);
    const csx = cx + 1, csxy = (cx + 1) * (cyN + 1), CV = new Float32Array(csxy * (cz + 1));
    const gi = (q, n) => Math.min(q * B, n);
    for (let k = 0; k <= cz; k++) { for (let j = 0; j <= cyN; j++) for (let i = 0; i <= cx; i++) CV[i + j * csx + k * csxy] = f(o[0] + gi(i, nx) * c[0], o[1] + gi(j, ny) * c[1], o[2] + gi(k, nz) * c[2]); if (k % 4 === 3) yield; }
    const diag = Math.hypot(c[0], c[1], c[2]) * B * 1.25;
    const near = new Uint8Array(cx * cyN * cz);
    for (let k = 0; k < cz; k++) for (let j = 0; j < cyN; j++) for (let i = 0; i < cx; i++) {
      let mn = 1e9, mx = -1e9;
      for (let q = 0; q < 8; q++) { const v = CV[(i + (q & 1)) + (j + ((q >> 1) & 1)) * csx + (k + (q >> 2)) * csxy]; if (v < mn) mn = v; if (v > mx) mx = v; }
      near[i + j * cx + k * cx * cyN] = mn < diag && mx > -diag ? 1 : 0;
    }
    for (let k = 0; k <= nz; k++) {
      yield;
      const z = o[2] + k * c[2], ck = Math.min(cz - 1, Math.floor(k / B)), fk = (k - gi(ck, nz)) / Math.max(1, gi(ck + 1, nz) - gi(ck, nz));
      for (let j = 0; j <= ny; j++) {
        const y = o[1] + j * c[1], cj = Math.min(cyN - 1, Math.floor(j / B)), fj = (j - gi(cj, ny)) / Math.max(1, gi(cj + 1, ny) - gi(cj, ny));
        for (let i = 0; i <= nx; i++) {
          const ci = Math.min(cx - 1, Math.floor(i / B));
          let v;
          if (near[ci + cj * cx + ck * cx * cyN]) v = f(o[0] + i * c[0], y, z);
          else {
            const fi = (i - gi(ci, nx)) / Math.max(1, gi(ci + 1, nx) - gi(ci, nx)), b0 = ci + cj * csx + ck * csxy;
            const l = (a, b, t) => a + (b - a) * t;
            v = l(l(l(CV[b0], CV[b0 + 1], fi), l(CV[b0 + csx], CV[b0 + csx + 1], fi), fj), l(l(CV[b0 + csxy], CV[b0 + csxy + 1], fi), l(CV[b0 + csxy + csx], CV[b0 + csxy + csx + 1], fi), fj), fk);
          }
          V[i + j * sx + k * sxy] = v; if (v < 0) neg = true; else any = true;
        }
      }
    }
    if (!neg || !any) return null;
    const cid = new Int32Array(nx * ny * nz).fill(-1);
    const P = [];
    const cv = new Float32Array(8);
    const EDG = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      let m = 0;
      for (let q = 0; q < 8; q++) { const v = V[(i + (q & 1)) + (j + ((q >> 1) & 1)) * sx + (k + (q >> 2)) * sxy]; cv[q] = v; if (v < 0) m |= 1 << q; }
      if (m === 0 || m === 255) continue;
      let px = 0, py = 0, pz = 0, cnt = 0;
      for (let e = 0; e < 24; e += 2) {
        const a = EDG[e], b = EDG[e + 1], va = cv[a], vb = cv[b];
        if ((va < 0) === (vb < 0)) continue;
        const t = va / (va - vb);
        px += (a & 1) + (((b & 1) - (a & 1)) * t); py += ((a >> 1) & 1) + ((((b >> 1) & 1) - ((a >> 1) & 1)) * t); pz += (a >> 2) + (((b >> 2) - (a >> 2)) * t);
        cnt++;
      }
      cid[i + j * nx + k * nx * ny] = P.length / 3;
      P.push(o[0] + (i + px / cnt) * c[0], o[1] + (j + py / cnt) * c[1], o[2] + (k + pz / cnt) * c[2]);
    }
    const Q = [];
    const C = (i, j, k) => cid[i + j * nx + k * nx * ny];
    const quad = (a, b, cc, d) => { if (a < 0 || b < 0 || cc < 0 || d < 0) return; Q.push(a, b, cc, a, cc, d); };
    for (let k = 1; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = V[i + j * sx + k * sxy], b = V[i + 1 + j * sx + k * sxy];
      if ((a < 0) !== (b < 0)) quad(C(i, j - 1, k - 1), C(i, j, k - 1), C(i, j, k), C(i, j - 1, k));
    }
    for (let k = 1; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 1; i < nx; i++) {
      const a = V[i + j * sx + k * sxy], b = V[i + (j + 1) * sx + k * sxy];
      if ((a < 0) !== (b < 0)) quad(C(i - 1, j, k - 1), C(i, j, k - 1), C(i, j, k), C(i - 1, j, k));
    }
    for (let k = 0; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) {
      const a = V[i + j * sx + k * sxy], b = V[i + j * sx + (k + 1) * sxy];
      if ((a < 0) !== (b < 0)) quad(C(i - 1, j - 1, k), C(i, j - 1, k), C(i, j, k), C(i - 1, j, k));
    }
    // нормали — по наклону расстояния (четыре пробы тетраэдром)
    const e = Math.min(c[0], c[1], c[2]) * 0.5, Nn = new Float32Array(P.length);
    for (let v = 0; v < P.length; v += 3) {
      if (v % 3000 === 2997) yield;
      const x = P[v], y = P[v + 1], z = P[v + 2];
      const a1 = f(x + e, y - e, z - e), a2 = f(x - e, y - e, z + e), a3 = f(x - e, y + e, z - e), a4 = f(x + e, y + e, z + e);
      let gx = a1 - a2 - a3 + a4, gy = -a1 - a2 + a3 + a4, gz = -a1 + a2 - a3 + a4;
      const l = Math.hypot(gx, gy, gz) || 1;
      Nn[v] = gx / l; Nn[v + 1] = gy / l; Nn[v + 2] = gz / l;
    }
    return { P, N: Nn, Q };
  }

  // рамка части без рамки (мелочь: шипы, бусины) — пробами по общей рамке
  function probeBox(f, vb) {
    // шаг 0.2: любая точка поверхности ближе 0.18 к какой-то пробе — пробы ближе 0.22 к поверхности и дают рамку
    const st = 0.2, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (let z = vb[2]; z <= vb[5]; z += st) for (let y = vb[1]; y <= vb[4]; y += st) for (let x = vb[0]; x <= vb[3]; x += st) {
      if (f(x, y, z) < 0.22) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.min(b[2], z); b[3] = Math.max(b[3], x); b[4] = Math.max(b[4], y); b[5] = Math.max(b[5], z); }
    }
    if (b[0] > b[3]) return null;
    return [b[0] - 0.22, b[1] - 0.22, b[2] - 0.22, b[3] + 0.22, b[4] + 0.22, b[5] + 0.22];
  }
  // шаг сетки по осям: по самой тонкой оси — мельче (тонкий клинок не должен рассыпаться), по длинным — крупнее
  const cellFor = (box, lo, hi) => {
    const ex = [box[3] - box[0], box[4] - box[1], box[5] - box[2]], cm = clamp(Math.min(ex[0], ex[1], ex[2]) / (HOLD.div || 7), lo || 0.012, hi || 0.05);
    return ex.map((e) => clamp(Math.max(cm, e / 22), lo || 0.012, Math.max(cm, (hi || 0.05) * 1.5)));
  };

  // вершина руки: pos(3) loc(2) tile(2) n(3) sky(1) kind(1) tint(3)
  // текстура кладётся по ведущей оси нормали треугольника (без шва внутри треугольника)
  const TSC = 1 / 0.7;
  function emit(out, S, xf, matAt) {
    const { P, N: Nn, Q } = S;
    const tp = (v) => { const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2]; return xf ? xf(x, y, z) : [x, y, z]; };
    const tn = (v) => { const x = Nn[v * 3], y = Nn[v * 3 + 1], z = Nn[v * 3 + 2]; return xf ? xf.n(x, y, z) : [x, y, z]; };
    const mi = new Array(P.length / 3);
    for (let q = 0; q < Q.length; q += 3) {
      const ids = [Q[q], Q[q + 1], Q[q + 2]], ps = ids.map(tp), ns = ids.map(tn);
      // треугольник: материал — по первой вершине
      const m0 = mi[ids[0]] || (mi[ids[0]] = matAt(P[ids[0] * 3], P[ids[0] * 3 + 1], P[ids[0] * 3 + 2]));
      const ux = ps[1][0] - ps[0][0], uy = ps[1][1] - ps[0][1], uz = ps[1][2] - ps[0][2], vx = ps[2][0] - ps[0][0], vy = ps[2][1] - ps[0][1], vz = ps[2][2] - ps[0][2];
      const fx = Math.abs(uy * vz - uz * vy), fy = Math.abs(uz * vx - ux * vz), fz = Math.abs(ux * vy - uy * vx);
      const tile = m0.tex ? P3.tex(m0.tex) : [0, 0];
      for (let w = 0; w < 3; w++) {
        const p = ps[w], nn = ns[w];
        const mw = mi[ids[w]] || (mi[ids[w]] = matAt(P[ids[w] * 3], P[ids[w] * 3 + 1], P[ids[w] * 3 + 2]));
        const l = fx >= fy && fx >= fz ? [p[2], p[1]] : fy >= fz ? [p[0], p[2]] : [p[0], p[1]];
        // цвет вершины — её материала, но вид (блеск, свечение) у треугольника один
        const tn2 = mw.kind === m0.kind ? mw.tint : m0.tint;
        out.push(p[0], p[1], p[2], 20.5 + l[0] * TSC, 20.5 + l[1] * TSC, tile[0], tile[1], nn[0], nn[1], nn[2], 1, m0.kind, tn2[0], tn2[1], tn2[2]);
      }
    }
  }

  // ============================================================
  // Сборка сеток: рука (кисть — одним телом, мягко слитым), рукав, вещь
  // ============================================================
  function lookOf(P, liq) {
    const L = H.handLook(P);
    if (liq) L.col = Object.assign({}, L.col, { liquid: liq });
    return L;
  }
  function partsBox(parts) {
    const vb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (const p of parts) if (p.box) for (let i = 0; i < 3; i++) { vb[i] = Math.min(vb[i], p.box[i]); vb[i + 3] = Math.max(vb[i + 3], p.box[i + 3]); }
    return [vb[0] - 0.4, vb[1] - 0.4, vb[2] - 0.4, vb[3] + 0.4, vb[4] + 0.4, vb[5] + 0.4];
  }
  function fixBoxes(parts) {
    const vb = partsBox(parts);
    for (const p of parts) if (!p.box) p.box = probeBox(p.f, vb);
  }
  // ---------- рука из настоящей модели (js/ui/hand_real.js): кисть, предплечье и запястье-перемычка ----------
  // треугольники → вершины игры; текстура кладётся по ведущей оси треугольника, как у форм
  function emitTris(out, tri, ids, P, N, mOf) {
    for (const t of ids) {
      const a = tri[t * 3], b = tri[t * 3 + 1], c = tri[t * 3 + 2], vs = [a, b, c];
      const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
      const fx = Math.abs(uy * vz - uz * vy), fy = Math.abs(uz * vx - ux * vz), fz = Math.abs(ux * vy - uy * vx);
      const ms = vs.map(mOf), m0 = ms[0].kind >= ms[1].kind && ms[0].kind >= ms[2].kind ? ms[0] : ms[1].kind >= ms[2].kind ? ms[1] : ms[2];
      const tile = m0.tex ? P3.tex(m0.tex) : [0, 0];
      for (let w = 0; w < 3; w++) {
        const v = vs[w], x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
        const l = fx >= fy && fx >= fz ? [z, y] : fy >= fz ? [x, z] : [x, y];
        const tn = ms[w].tint;
        out.push(x, y, z, 20.5 + l[0] * TSC, 20.5 + l[1] * TSC, tile[0], tile[1], N[v * 3], N[v * 3 + 1], N[v * 3 + 2], 1, m0.kind, tn[0], tn[1], tn[2]);
      }
    }
  }
  function* buildReal(P, pose) {
    const HR = UI.HAND_REAL, L = lookOf(P), glove = H.gloveMat(P);
    const m = yield* HR.build(L, pose);
    const info = new Map();
    const mi = (mat, pat) => { const k = mat + '|' + (pat || ''); let v = info.get(k); if (!v) { v = matInfo(mat, pat, L); info.set(k, v); } return v; };
    const mix = (a, b, t) => ({ tint: [a.tint[0] + (b.tint[0] - a.tint[0]) * t, a.tint[1] + (b.tint[1] - a.tint[1]) * t, a.tint[2] + (b.tint[2] - a.tint[2]) * t], tex: a.tex, kind: a.kind });
    // кожа чуть менее рыжая (свет под кожей в шейдере и так даёт тепло); ладонь светлее и розовее;
    // ноготь — розоватый и блестящий, у женщин — накрашенный, у орков — тёмный коготь
    const desat = (o, k, add) => { const t = o.tint, l = t[0] * 0.3 + t[1] * 0.59 + t[2] * 0.11; return { tint: t.map((c, i) => (l + (c - l) * k) * (add ? add[0][i] : 1) + (add ? add[1][i] : 0)), tex: o.tex, kind: o.kind }; };
    const SK = desat(mi('skin', L.hairy ? 'hair' : null), 0.82), SH = desat(mi('skin'), 0.82);
    let PA = desat(mi('skin'), 0.78, [[1.02, 0.97, 0.97], [0.05, 0.02, 0.03]]);
    const n0 = mi('nail');
    let NA = L.nail && (L.nail.claw || L.f) ? n0 : { tint: SH.tint.map((c, i) => c * 0.58 + [1.02, 0.86, 0.84][i] * 0.42), tex: n0.tex, kind: n0.kind };
    if (UI.HAND_REAL_DBG) { PA = { tint: [1, 0.1, 0.1], tex: SH.tex, kind: SH.kind }; NA = { tint: [0.1, 0.2, 1], tex: SH.tex, kind: 17.45 }; }
    const GL = glove ? mi(glove, glove === 'gauntlet' ? 'plate' : null) : null;
    const nv = m.n, Pp = m.P, Nn = m.N, WH = m.WH, PM = m.PALM, NM = m.NAIL;
    // перчатка: кисть и край запястья; чуть толще кожи
    if (GL) {
      const th = glove === 'gauntlet' ? 0.07 : 0.03;
      for (let v = 0; v < nv; v++) if (WH[v] > 0.25) { const k = th * clamp((WH[v] - 0.25) / 0.3, 0, 1); Pp[v * 3] += Nn[v * 3] * k; Pp[v * 3 + 1] += Nn[v * 3 + 1] * k; Pp[v * 3 + 2] += Nn[v * 3 + 2] * k; }
    }
    const VM = new Array(nv);
    for (let v = 0; v < nv; v++) {
      if (GL && WH[v] > 0.4) { VM[v] = GL; continue; }
      if (NM[v] > 0.5 && !GL) { VM[v] = NA; continue; }
      const base = WH[v] < 0.5 ? SK : SH;
      VM[v] = PM[v] > 0.02 ? mix(base, PA, clamp(PM[v], 0, 1)) : base;
    }
    const mOf = (v) => VM[v];
    // треугольники: кисть, предплечье и перемычка запястья (смешивается каждый кадр)
    const T = m.T, nt = T.length / 3, hi = [], ar = [], bd = [];
    for (let t = 0; t < nt; t++) {
      const w0 = WH[T[t * 3]], w1 = WH[T[t * 3 + 1]], w2 = WH[T[t * 3 + 2]];
      if (w0 > 0.995 && w1 > 0.995 && w2 > 0.995) hi.push(t); else if (w0 < 0.005 && w1 < 0.005 && w2 < 0.005) ar.push(t); else bd.push(t);
    }
    const outH = [], outA = [], outB = [];
    emitTris(outH, T, hi, Pp, Nn, mOf); yield;
    emitTris(outA, T, ar, Pp, Nn, mOf); yield;
    emitTris(outB, T, bd, Pp, Nn, mOf);
    // когти и длинные ногти
    if (m.EXT && !GL) { const X = m.EXT; emitTris(outH, X.T, Array.from({ length: X.T.length / 3 }, (_, i) => i), X.P, X.N, () => NA); }
    const bw = new Float32Array(bd.length * 3);
    bd.forEach((t, i) => { for (let k = 0; k < 3; k++) bw[i * 3 + k] = WH[T[t * 3 + k]]; });
    // рукав: по оси предплечья, шире самой руки
    {
      const A0 = m.wrist, A1 = m.elbow, ax = [A1[0] - A0[0], A1[1] - A0[1], A1[2] - A0[2]], al = Math.hypot(ax[0], ax[1], ax[2]);
      const NBIN = 12, rmax = new Float32Array(NBIN + 1);
      for (let v = 0; v < nv; v++) {
        if (WH[v] > 0.6) continue;
        const q = [Pp[v * 3] - A0[0], Pp[v * 3 + 1] - A0[1], Pp[v * 3 + 2] - A0[2]], t = (q[0] * ax[0] + q[1] * ax[1] + q[2] * ax[2]) / (al * al);
        if (t < -0.05 || t > 1.05) continue;
        const d = Math.hypot(q[0] - ax[0] * t, q[1] - ax[1] * t, q[2] - ax[2] * t), b = clamp(Math.round(t * NBIN), 0, NBIN);
        rmax[b] = Math.max(rmax[b], d);
      }
      for (let b = 1; b <= NBIN; b++) rmax[b] = Math.max(rmax[b], rmax[b - 1] * 0.97);
      // за локтем — плечо: чуть толще, уходит за край кадра
      const arF = (t) => { const x = clamp(t, 0, 1) * NBIN, i = Math.min(NBIN - 1, Math.floor(x)), f = x - i; return (rmax[i] * (1 - f) + rmax[i + 1] * f) + 0.03 + Math.max(0, t - 1) * 0.35; };
      const parts = [];
      H.armParts(L, 'skin', parts, 100, { A0, A1, ar: arF, skinless: true, ext: HOLD.armExt });
      fixBoxes(parts);
      for (const p of parts) {
        if (!p.box) continue;
        yield;
        const S = yield* surf(p.f, p.box, cellFor(p.box, 0.012, HOLD.cellA));
        if (S) emit(outA, S, null, () => mi(p.mat, p.pat));
      }
    }
    yield;
    return {
      hand: upload(outH), arm: upload(outA), band: outB.length ? { a: new Float32Array(outB), w: bw, n: outB.length / 15 } : null,
      wrist: m.wrist, elbow: m.elbow, tris: (outH.length + outA.length + outB.length) / 45,
    };
  }
  // кисть и рукав: pose — 'grip' (сжата на рукояти), 'open' (раскрыта), 'fist' (кулак)
  function* buildHand(P, pose) {
    if (UI.HAND_REAL && !UI.HAND_REAL_OFF) return yield* buildReal(P, pose);
    const L = lookOf(P), parts = [];
    const glove = H.gloveMat(P);
    H.handParts(L, glove, parts, pose === 'open' ? 'open' : 'grip');
    if (pose === 'fist') H.weaponLocal('fist', '', parts, {});
    fixBoxes(parts);
    // предплечье дальше локтевой трети уходит за край кадра — его не строим
    for (const p of parts) if (p.g === 'arm' && p.axis && p.box) {
      const [A0, A1] = p.axis, ax = [A1[0] - A0[0], A1[1] - A0[1], A1[2] - A0[2]], L2 = ax[0] * ax[0] + ax[1] * ax[1] + ax[2] * ax[2];
      const cut = HOLD.armCut || 0.66, f0 = p.f;
      p.f = (x, y, z) => Math.max(f0(x, y, z), ((x - A0[0]) * ax[0] + (y - A0[1]) * ax[1] + (z - A0[2]) * ax[2]) / Math.sqrt(L2) - cut * Math.sqrt(L2));
      const e = [A0[0] + ax[0] * cut, A0[1] + ax[1] * cut, A0[2] + ax[2] * cut], b = p.box;
      // рамка: не дальше среза (плюс толщина руки)
      const r = 1.1;
      p.box = [Math.max(b[0], Math.min(A0[0], e[0]) - r), Math.max(b[1], Math.min(A0[1], e[1]) - r), Math.max(b[2], Math.min(A0[2], e[2]) - r), Math.min(b[3], Math.max(A0[0], e[0]) + r), Math.min(b[4], Math.max(A0[1], e[1]) + r), Math.min(b[5], Math.max(A0[2], e[2]) + r)];
    }
    const hand = parts.filter((p) => p.g === 'hand' && p.box), rest = parts.filter((p) => p.g !== 'hand' && p.box);
    const info = new Map();
    const mi = (p) => { const k = p.mat + '|' + (p.pat || ''); let v = info.get(k); if (!v) { v = matInfo(p.mat, p.pat, L); info.set(k, v); } return v; };
    const outH = [], outA = [];
    // кисть: мягкое слияние частей (как у рисунка)
    if (hand.length) {
      const hb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
      for (const p of hand) for (let i = 0; i < 3; i++) { hb[i] = Math.min(hb[i], p.box[i]); hb[i + 3] = Math.max(hb[i + 3], p.box[i + 3]); }
      const PAD = 0.08;
      const near = (p, x, y, z) => x > p.box[0] - PAD && x < p.box[3] + PAD && y > p.box[1] - PAD && y < p.box[4] + PAD && z > p.box[2] - PAD && z < p.box[5] + PAD;
      const f = (x, y, z) => {
        let d = 1e9;
        for (const p of hand) if (near(p, x, y, z)) { const v = p.f(x, y, z); d = d === 1e9 ? v : H.smin(d, v, 0.05); }
        return d === 1e9 ? 0.2 : d;
      };
      const matAt = (x, y, z) => { let b = 1e9, bp = hand[0]; for (const p of hand) if (near(p, x, y, z)) { const v = p.f(x, y, z); if (v < b) { b = v; bp = p; } } return mi(bp); };
      yield;
      const S = yield* surf(f, [hb[0] - 0.05, hb[1] - 0.05, hb[2] - 0.05, hb[3] + 0.05, hb[4] + 0.05, hb[5] + 0.05], HOLD.cellH);
      yield;
      if (S) emit(outH, S, null, matAt);
    }
    for (const p of rest) {
      yield;
      const S = yield* surf(p.f, p.box, cellFor(p.box, 0.012, p.g === 'arm' ? HOLD.cellA : 0.04));
      if (S) emit(p.g === 'arm' ? outA : outH, S, null, () => mi(p));
    }
    yield;
    const hand1 = upload(outH);
    yield;
    return { hand: hand1, arm: upload(outA), tris: (outH.length + outA.length) / 45 };
  }
  // вещь: строится плашмя (клинок — в плоскости XY), потом поворачивается, как в руке у рисунка
  function* buildItem(kind, it, P) {
    const opt = H.itemOpt(kind, it, P), L = lookOf(P, opt.liq), parts = [];
    H.weaponLocal(kind, (it && it.b) || '', parts, opt);
    fixBoxes(parts);
    const c = Math.cos(H.WR), s = Math.sin(H.WR);
    const xf = (x, y, z) => [x * c - z * s, y, x * s + z * c];
    xf.n = xf;
    const out = [], info = new Map();
    for (const p of parts) {
      if (!p.box) continue;
      const k = p.mat;
      let mi = info.get(k); if (!mi) { mi = matInfo(p.mat, p.pat, L); info.set(k, mi); }
      yield;
      const S = yield* surf(p.f, p.box, cellFor(p.box, 0.01, HOLD.cellI));
      if (S) emit(out, S, xf, () => mi);
    }
    yield;
    return { item: upload(out), tris: out.length / 45 };
  }
  // пламя факела и свечи: три скрещённых языка и светлая сердцевина (смотрит всегда вверх)
  function buildFlame() {
    const out = [];
    const tri = (a, b, c, col) => { for (const p of [a, b, c]) out.push(p[0], p[1], p[2], 2.5, 0.5, 0, 0, 0, 1, 0, 1, 15, col[0], col[1], col[2]); };
    const tongue = (ang, w, h, col) => {
      const cx = Math.cos(ang), cz = Math.sin(ang);
      const b0 = [0, 0, 0], l = [-w * cx, h * 0.32, -w * cz], r = [w * cx, h * 0.32, w * cz], t = [0, h, 0];
      tri(b0, l, t, col); tri(b0, t, r, col);
    };
    for (let i = 0; i < 3; i++) tongue(i * Math.PI / 3, 0.5, 1.6, [1.45, 0.62, 0.16]);
    for (let i = 0; i < 3; i++) tongue(i * Math.PI / 3 + 0.5, 0.3, 1.05, [1.6, 1.25, 0.55]);
    for (let i = 0; i < 2; i++) tongue(i * Math.PI / 2 + 0.2, 0.14, 0.6, [1.7, 1.6, 1.2]);
    return out;
  }

  // ---------- кэш сеток (по облику руки и по вещи); строятся по кусочку за кадр ----------
  const cache = new Map(), jobs = new Map(), failed = new Set();
  const upload = (a) => (a && a.length ? P3.upload({ a: new Float32Array(a), n: a.length / 15 }) : null);
  function want(key, mk) {
    const v = cache.get(key);
    if (v) { cache.delete(key); cache.set(key, v); return v; }
    if (failed.has(key)) return null;
    if (!jobs.has(key)) { jobs.set(key, { g: mk(), ms: 0 }); while (jobs.size > 6) jobs.delete(jobs.keys().next().value); }
    return null;
  }
  // освободить сетки на видеокарте: и прямо в записи, и в списках (части тела), и в { h }
  const freeAll = (x) => { if (!x || typeof x !== 'object') return; if (x.buf) P3.free(x); else if (Array.isArray(x)) x.forEach(freeAll); else if (x.h && x.h.buf) P3.free(x.h); };
  function pump(budget) {
    const until = performance.now() + budget;
    for (const [key, j] of jobs) {
      for (;;) {
        const t0 = performance.now();
        let r;
        // сборка упала — больше её не начинаем (иначе каждый кадр та же ошибка), остаётся прежняя рука
        try { r = j.g.next(); } catch (e) { r = { done: true, value: null }; if (window.console) console.warn('hand mesh', key, e); }
        j.ms += performance.now() - t0;
        if (r.done) {
          const v = r.value;
          if (!v) { jobs.delete(key); failed.add(key); break; }
          v.ms = Math.round(j.ms);
          jobs.delete(key); cache.set(key, v);
          while (cache.size > 26) { const k0 = cache.keys().next().value, o = cache.get(k0); cache.delete(k0); for (const x of Object.values(o)) freeAll(x); }
          break;
        }
        if (performance.now() > until) return;
      }
      if (performance.now() > until) return;
    }
  }
  function handMeshes(P, pose) {
    const L = H.handLook(P);
    return want('h|' + L.key + '|' + (H.gloveMat(P) || '') + '|' + pose, () => buildHand(P, pose));
  }
  function itemMesh(kind, it, P) {
    if (!it || kind === 'hand' || kind === 'fist') return null;
    const opt = H.itemOpt(kind, it, P);
    return want('i|' + kind + '|' + (it.b || '') + '|' + (opt.el || '') + '|' + (opt.liq || '') + (opt.bite != null ? '|b' + opt.bite + (opt.fk || '') : ''), () => buildItem(kind, it, P));
  }
  // заранее собрать сетки (стадии укуса еды), чтобы укус не мигал
  UI.handGLPrep = (list) => { const P = G.P; if (!P) return; for (const it of list || []) if (it) itemMesh(H.weaponKind(it), it, P); };
  UI.handGLBusy = () => jobs.size > 0;
  // для своего тела (js/ui/body_gl.js): те же материалы, кэш и сборка по кусочку
  UI.HGL = { H, matInfo, lookOf, want, pump, upload };
  let FLAME = null;

  // ============================================================
  // Повороты (3×3, по строкам) и положение руки в виде (x — вправо, y — вверх, z — к глазу)
  // ============================================================
  const mmul = (A, B) => { const o = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]; return o; };
  const mvec = (A, v) => [A[0] * v[0] + A[1] * v[1] + A[2] * v[2], A[3] * v[0] + A[4] * v[1] + A[5] * v[2], A[6] * v[0] + A[7] * v[1] + A[8] * v[2]];
  function rotAxis(a, ang) {
    const l = Math.hypot(a[0], a[1], a[2]) || 1, x = a[0] / l, y = a[1] / l, z = a[2] / l, c = Math.cos(ang), s = Math.sin(ang), t = 1 - c;
    return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
  }
  function rotMat(rx, ry, rz) {
    const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
    return mmul([cz, -sz, 0, sz, cz, 0, 0, 0, 1], mmul([1, 0, 0, 0, cx, -sx, 0, sx, cx], [cy, 0, sy, 0, 1, 0, -sy, 0, cy]));
  }
  // аффинное в виде: p → A·p + t; повернуть вокруг точки c
  const turn = (X, Q, c) => { const d = [X.t[0] - c[0], X.t[1] - c[1], X.t[2] - c[2]], r = mvec(Q, d); return { A: mmul(Q, X.A), t: [r[0] + c[0], r[1] + c[1], r[2] + c[2]] }; };
  const at = (X, p) => { const r = mvec(X.A, p); return [r[0] + X.t[0], r[1] + X.t[1], r[2] + X.t[2]]; };

  // как держать: поворот модели к глазу, где кулак (в долях тайла от глаза), размер
  const HOLD = UI.HAND_GL = {
    rx: 0.6, ry: 0.95, rz: 0.2, s: UI.HAND_REAL ? 0.066 : 0.052, pos: UI.HAND_REAL ? [0.2, -0.13, -0.36] : [0.19, -0.15, -0.36], cellH: 0.05, cellA: 0.1, cellI: 0.045, div: 7,
    torchPos: UI.HAND_REAL ? [0.22, -0.145, -0.37] : [0.21, -0.165, -0.37], heldPos: UI.HAND_REAL ? [0.19, -0.13, -0.36] : [0.18, -0.15, -0.36],
    // рука из модели: направления в виде (x вправо, y вверх, z к глазу)
    armExt: 1.8,
    // взмах: замах (W) и конец удара (S) — поворот руки от локтя, кисти и сдвиг
    slashW: UI.HAND_REAL ? { roll: -0.05, wrist: -0.25, pitch: 0.15, d: [0, 0.03, 0.03] } : { roll: -0.22, wrist: -0.55, pitch: 0.18, d: [0.03, 0.035, 0.03] },
    slashS: UI.HAND_REAL ? { roll: 0.4, wrist: 0.9, pitch: -0.22, d: [-0.06, 0.01, -0.05] } : { roll: 0.42, wrist: 0.95, pitch: -0.34, d: [-0.075, -0.02, -0.05] },
    aim: { def: { fa: [0.55, -0.5, 0.65], up: [-0.3, 0.9, -0.3], roll: -0.6 }, hand: { fa: [0.34, -0.4, 0.85], up: [-0.9, 0.25, -0.4], roll: 0.5 } },
    // посуду и склянки держат прямо — не расплескать
    // еда со стола: где блюдо в виде, размер, наклон подноса к глазу
    table: { pos: [-0.01, -0.15, -0.37], s: 0.072, ws: 0.095, tilt: 0.62, tiltBowl: 0.5, yaw: 0.12 },
    upright: new Set(['mug', 'potion', 'horn', 'lantern', 'candle', 'drink', 'bowl']), up: { fa: [0.55, -0.5, 0.65], up: [-0.3, 0.9, -0.3], roll: 0 },
  };
  const SLASH = new Set(['sword', 'longsword', 'knife', 'dagger', 'axe', 'waraxe', 'hammer', 'mace', 'club', 'flail', 'pick', 'shovel', 'sickle', 'scythe']);
  const THRUST = new Set(['spear', 'trident', 'staff', 'rod']), RANGED = new Set(['bow', 'crossbow', 'sling']);
  const ELBOW0 = [0.82, -3.6, 4.1];
  // поза руки в момент sw удара: { roll, pitch, yaw — поворот руки от локтя; wrist — поворот кисти; d — сдвиг }
  function strike(kind, sw) {
    const r = { roll: 0, pitch: 0, yaw: 0, wrist: 0, d: [0, 0, 0], smear: 0 };
    if (!(sw >= 0 && sw < 1)) return r;
    if (SLASH.has(kind)) {
      const W = HOLD.slashW, S = HOLD.slashS;
      let a, b, e;
      if (sw < 0.22) { a = null; b = W; e = ease(sw / 0.22); }
      else if (sw < 0.52) { a = W; b = S; e = ease((sw - 0.22) / 0.3); r.smear = 1; }
      else { a = S; b = null; e = ease((sw - 0.52) / 0.48); }
      const g = (o, k) => (o ? o[k] : 0), gd = (o, i) => (o ? o.d[i] : 0);
      for (const k of ['roll', 'wrist', 'pitch']) r[k] = g(a, k) + (g(b, k) - g(a, k)) * e;
      for (let i = 0; i < 3; i++) r.d[i] = gd(a, i) + (gd(b, i) - gd(a, i)) * e;
    } else if (THRUST.has(kind)) {
      const k = sw < 0.32 ? ease(sw / 0.32) : 1 - ease((sw - 0.32) / 0.68);
      r.d = [-0.05 * k, 0.025 * k, -0.2 * k]; r.pitch = -0.12 * k; r.yaw = 0.08 * k;
      // древко ложится вперёд — колют остриём
      if (UI.HAND_REAL) { r.tilt = -0.75 * k; r.d = [-0.07 * k, 0.06 * k, -0.16 * k]; r.pitch = 0; }
    } else if (RANGED.has(kind)) {
      const k = Math.sin(sw * Math.PI) * (1 - sw);
      r.d = [0.005 * k, -0.012 * k, 0.06 * k]; r.pitch = 0.16 * k;
    } else if (kind === 'fist' || kind === 'hand') {
      const k = sw < 0.28 ? ease(sw / 0.28) : 1 - ease((sw - 0.28) / 0.72);
      r.d = [-0.11 * k, 0.05 * k, -0.2 * k]; r.roll = 0.12 * k; r.yaw = 0.18 * k;
    } else {
      const k = Math.sin(sw * Math.PI);
      r.d = [-0.05 * k, 0.04 * k, -0.08 * k]; r.wrist = -0.2 * k;
    }
    return r;
  }
  // всё положение одной руки в виде: { arm, hand } — аффинные для рукава и для кисти с вещью
  // длинное держат ниже и дальше — чтобы навершие посоха и наконечник копья были в кадре
  const KPOS = { staff: [-0.01, -0.07, -0.05], spear: [0, -0.06, -0.04], trident: [0, -0.06, -0.04], scythe: [0, -0.05, -0.03], rod: [0, -0.05, -0.03], longsword: [0, -0.02, -0.01], shield: [0.03, -0.02, -0.03] };
  // точки поворота руки (локоть, запястье): у руки из модели — свои, из её скелета
  let PIV = null;
  // поворот руки из модели по двум направлениям в виде: куда от кисти уходит локоть (fa) и куда смотрит рукоять (up);
  // предплечье выходит из нижнего правого угла кадра и уходит вперёд — как своя рука в жизни
  const nrm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const orth = (a, n) => { const d = a[0] * n[0] + a[1] * n[1] + a[2] * n[2]; return nrm([a[0] - n[0] * d, a[1] - n[1] * d, a[2] - n[2] * d]); };
  // хват: у каждого вида и у отдельных вещей — свой; slide — где по рукояти лежит кулак (+ — ближе к концу)
  const GRIP = {
    sword: { up: [-0.3, 0.9, -0.3], roll: -0.6 },
    longsword: { fa: [0.5, -0.55, 0.65], up: [-0.45, 0.85, -0.22], roll: -0.75, slide: 0.35 },
    knife: { up: [-0.25, 0.78, -0.55], roll: -0.45 },
    dagger: { up: [-0.22, 0.75, -0.6], roll: -0.45 },
    axe: { up: [-0.42, 0.85, -0.3], roll: -0.7, slide: 0.95 },
    waraxe: { up: [-0.45, 0.85, -0.25], roll: -0.8, slide: 0.9 },
    hammer: { up: [-0.35, 0.88, -0.3], roll: -0.5, slide: 0.85 },
    mace: { up: [-0.35, 0.88, -0.3], roll: -0.5, slide: 0.75 },
    club: { up: [-0.38, 0.86, -0.3], roll: -0.4, slide: 0.8 },
    flail: { up: [-0.3, 0.9, -0.25], roll: -0.4, slide: 0.6 },
    pick: { up: [-0.45, 0.82, -0.32], roll: -0.75, slide: 0.95 },
    shovel: { up: [-0.3, 0.88, -0.35], roll: -0.3, slide: 0.4 },
    spear: { up: [-0.32, 0.62, -0.72], roll: -0.3, slide: -1.7 },
    trident: { up: [-0.3, 0.64, -0.7], roll: -0.3, slide: -1.6 },
    staff: { up: [-0.12, 1, -0.18], roll: -0.2, slide: -1.0 },
    scythe: { up: [-0.5, 0.82, -0.25], roll: -0.9, slide: -1.2 },
    sickle: { up: [-0.25, 0.75, -0.6], roll: -0.3 },
    bow: { up: [-0.22, 0.97, -0.08], roll: 0.2 },
    crossbow: { up: [-0.12, 0.45, -0.88], roll: 0.1 },
    rod: { up: [-0.35, 0.72, -0.6], roll: -0.3, slide: 0.6 },
    torch: { up: [-0.18, 0.95, -0.25], roll: -0.2 },
    wand: { up: [-0.25, 0.6, -0.76], roll: -0.2 },
    key: { up: [-0.2, 0.62, -0.76], roll: 0 },
    lute: { up: [-0.75, 0.6, -0.15], roll: 0.3, slide: 0.2 },
    flute: { fa: [0.5, -0.4, 0.75], up: [-0.95, 0.2, -0.22], roll: 0.4 },
    oar: { up: [-0.4, 0.85, -0.32], roll: -0.4, slide: -0.8 },
    rope: { up: [-0.1, 0.95, -0.1], roll: 0.5 },
    bedroll: { up: [-0.05, 1, -0.05], roll: 0.2 },
    lockpick: { up: [-0.2, 0.65, -0.73], roll: 0.2 },
    flint: { up: [-0.2, 0.9, -0.2], roll: 0.4 },
    // еду держат стоймя, верхом ко рту
    food: { up: [-0.22, 0.93, -0.28], roll: -0.2 },
    // миску и горшок наклоняют к себе — видно, что внутри
    bowl: { up: [-0.12, 0.78, 0.6], roll: 0 },
  };
  // отдельные вещи
  const GRIPB = {
    a_whisper: { up: [-0.6, 0.35, -0.72], roll: 0.9 },
    a_wyrmfang: { up: [-0.3, 0.6, -0.72], roll: -0.9 },
    a_tourney: { up: [-0.28, 0.55, -0.78], roll: 0, slide: -0.8 },
    a_spiteblade: { fa: [0.5, -0.55, 0.65], up: [-0.55, 0.8, -0.2], roll: -0.95, slide: 0.35 },
    a_dawnblade: { up: [-0.25, 0.93, -0.27], roll: -0.5 },
    a_moonsickle: { up: [-0.1, 0.7, -0.7], roll: -0.1 },
    old_hammer: { up: [-0.3, 0.85, -0.42], roll: -0.3, slide: 0.6 },
    a_graveshovel: { up: [-0.25, 0.9, -0.35], roll: -0.2, slide: 0.9 },
    rapier: { up: [-0.2, 0.7, -0.68], roll: -0.3 },
    saber: { up: [-0.35, 0.88, -0.3], roll: -0.7 },
    claymore: { fa: [0.5, -0.55, 0.65], up: [-0.45, 0.85, -0.22], roll: -0.75, slide: 0.6 },
    halberd: { up: [-0.3, 0.78, -0.55], roll: -0.4, slide: -1.6 },
    glaive: { up: [-0.32, 0.75, -0.58], roll: -0.4, slide: -1.4 },
    quarterstaff: { up: [-0.5, 0.75, -0.42], roll: -0.3, slide: 0 },
    hatchet: { up: [-0.38, 0.86, -0.33], roll: -0.6, slide: 0.6 },
    rondel: { up: [-0.3, 0.82, -0.48], roll: -0.15 },
  };
  let CUR_B = '';
  const gripOf = (kind) => GRIPB[CUR_B] || GRIP[kind] || null;
  UI.HAND_GRIP = { GRIP, GRIPB };
  function aimMat(kind) {
    const g = gripOf(kind);
    const a = g ? { fa: g.fa || HOLD.aim.def.fa, up: g.up, roll: g.roll } : HOLD.aim[kind] || (HOLD.upright.has(kind) ? HOLD.up : HOLD.aim.def);
    const u1 = nrm([PIV.elbow[0] - PIV.wrist[0], PIV.elbow[1] - PIV.wrist[1], PIV.elbow[2] - PIV.wrist[2]]), u2 = orth([0, 1, 0], u1), u3 = crs(u1, u2);
    const v1 = nrm(a.fa), v2 = orth(a.up, v1), v3 = crs(v1, v2);
    const A = new Array(9);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) A[i * 3 + j] = v1[i] * u1[j] + v2[i] * u2[j] + v3[i] * u3[j];
    // довернуть вокруг предплечья
    return a.roll ? mmul(rotAxis(v1, a.roll), A) : A;
  }
  function pose(kind, sw, o) {
    const ELBOW = PIV ? PIV.elbow : ELBOW0, WRIST = PIV ? PIV.wrist : H.WRIST;
    const kp = KPOS[kind], p0 = o.pos || HOLD.pos;
    const R0 = PIV ? aimMat(kind) : rotMat(HOLD.rx, HOLD.ry, HOLD.rz);
    const base = { A: R0.map((v) => v * HOLD.s * (o.k || 1)), t: kp ? [p0[0] + kp[0], p0[1] + kp[1], p0[2] + kp[2]] : p0.slice() };
    const st = strike(kind, sw);
    const elbow = at(base, ELBOW), wrist0 = at(base, WRIST);
    let arm = base;
    // поворот всей руки от локтя
    if (st.roll) arm = turn(arm, rotAxis([0, 0, 1], st.roll), elbow);
    if (st.pitch) arm = turn(arm, rotAxis([1, 0, 0], st.pitch), elbow);
    if (st.yaw || o.yaw) arm = turn(arm, rotAxis([0, 1, 0], (st.yaw || 0) + (o.yaw || 0)), elbow);
    if (o.roll) arm = turn(arm, rotAxis([0, 0, 1], o.roll), elbow);
    const d = [st.d[0] + o.d[0], st.d[1] + o.d[1], st.d[2] + o.d[2]];
    arm = { A: arm.A, t: [arm.t[0] + d[0], arm.t[1] + d[1], arm.t[2] + d[2]] };
    // поворот кисти: вокруг оси предплечья и поперёк — кисть «довёртывает» удар
    let hand = arm;
    // наклон вещи вперёд вокруг хвата (копьё при уколе)
    if (st.tilt) { arm = turn(arm, rotAxis([1, 0, 0], st.tilt), arm.t); hand = arm; }
    const w = (st.wrist || 0) + (o.wrist || 0);
    if (w) {
      const wp = at(arm, WRIST), ep = at(arm, ELBOW);
      const ax = [wp[0] - ep[0], wp[1] - ep[1], wp[2] - ep[2]];
      // ось: смесь оси взгляда и оси предплечья — клинок идёт дугой через кадр
      const l = Math.hypot(ax[0], ax[1], ax[2]) || 1;
      hand = turn(arm, rotAxis([ax[0] / l * 0.45, ax[1] / l * 0.45, ax[2] / l * 0.45 + 0.9], w), wp);
    }
    return { arm, hand, smear: st.smear, wrist0 };
  }

  // ============================================================
  // Кадр
  // ============================================================
  const sw0 = { yaw: null, pitch: 0, t: 0, lx: 0, ly: 0 };
  const flameT = { t: 0 };
  UI.handGLOn = false;
  UI.handGLAnchors = [];
  // v: { cam, moving, walked, skyK, now }
  const shown = {};
  UI.handGL = function (now, v) {
    const P = G.P;
    if (!P || P.dead || UI.HAND_GL_OFF) { UI.handGlow = null; return null; }
    pump(UI.HAND_GL_SYNC ? 1e9 : E.Hold && E.Hold.cur ? 22 : 10);
    if (jobs.size) UI.animUntil = Math.max(UI.animUntil || 0, now + 40);
    const RT = E.RT, cam = v.cam;
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch || 0), sp = Math.sin(cam.pitch || 0);
    const F = [sy * cp, sp, -cy * cp], R = [cy, 0, sy], U = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]];
    // вид → кадр
    const toW = (p) => [cam.x + R[0] * p[0] + U[0] * p[1] - F[0] * p[2], cam.y + R[1] * p[0] + U[1] * p[1] - F[1] * p[2], cam.z + R[2] * p[0] + U[2] * p[1] - F[2] * p[2]];
    const rotW = (A, mir) => {
      // B·Sx·A, по столбцам (для шейдера)
      const S = mir ? -1 : 1, o = new Float32Array(9);
      for (let c = 0; c < 3; c++) {
        const ax = A[c] * S, ay = A[3 + c], az = A[6 + c];
        o[c * 3] = R[0] * ax + U[0] * ay - F[0] * az; o[c * 3 + 1] = R[1] * ax + U[1] * ay - F[1] * az; o[c * 3 + 2] = R[2] * ax + U[2] * ay - F[2] * az;
      }
      return o;
    };
    const offW = (t, mir) => toW([mir ? -t[0] : t[0], t[1], t[2]]);
    // покачивание: шаг, дыхание, отставание при повороте взгляда
    const t = now / 1000, walked = v.walked || 0;
    const dtS = sw0.t ? clamp((now - sw0.t) / 1000, 0, 0.1) : 0;
    if (sw0.yaw == null) { sw0.yaw = cam.yaw; sw0.pitch = cam.pitch || 0; }
    let dyaw = cam.yaw - sw0.yaw; while (dyaw > Math.PI) dyaw -= Math.PI * 2; while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    const dpit = (cam.pitch || 0) - sw0.pitch;
    if (dtS > 0) {
      const k = 1 - Math.exp(-dtS * 9);
      sw0.lx += (clamp(-dyaw / dtS * 0.006, -0.035, 0.035) - sw0.lx) * k;
      sw0.ly += (clamp(-dpit / dtS * 0.006, -0.03, 0.03) - sw0.ly) * k;
    }
    sw0.yaw = cam.yaw; sw0.pitch = cam.pitch || 0; sw0.t = now;
    let bx, by;
    if (v.moving) { bx = Math.sin(walked * 2.6) * 0.009; by = -Math.abs(Math.cos(walked * 2.6)) * 0.011; }
    else { bx = Math.sin(t * 1.1) * 0.0018; by = Math.sin(t * 1.7) * 0.0026; }
    if (RT && RT.jv) by += clamp(-RT.jv * 0.004, -0.02, 0.02);
    // смена вещи: рука уходит вниз и поднимается с другой
    const swp = UI.swapT ? (now - UI.swapT) / 300 : 9, sdy = swp >= 0 && swp < 1 ? Math.sin(swp * Math.PI) * 0.3 : 0;
    const swM = UI.HAND_SW != null ? UI.HAND_SW : RT ? (now - (RT.swing || 0)) / 420 : 9;
    const swO = UI.HAND_SW_OFF != null ? UI.HAND_SW_OFF : RT ? (now - (RT.swingOff || 0)) / 420 : 9;
    const left = P.hand === 'L';
    const HO = E.Hold, CP = HO ? HO.frame(now) : null;
    if (sdy || CP || (swM >= 0 && swM < 1) || (swO >= 0 && swO < 1)) UI.animUntil = Math.max(UI.animUntil || 0, now + 40);
    const list = [], dyn = [];
    let glow = null;
    UI.handGLAnchors = [];
    // искорка — ромб к глазу (у блика — крестик из двух тонких ромбов)
    const spark = (p, sz, col, cross) => {
      const V = (q) => dyn.push(q[0], q[1], q[2], 2.5, 0.5, 0, 0, 0, 1, 0, 1, 15, col[0], col[1], col[2]);
      const dia = (a, b) => {
        const r = [R[0] * a, R[1] * a, R[2] * a], u = [U[0] * b, U[1] * b, U[2] * b];
        const pr = [p[0] + r[0], p[1] + r[1], p[2] + r[2]], pl = [p[0] - r[0], p[1] - r[1], p[2] - r[2]], pu = [p[0] + u[0], p[1] + u[1], p[2] + u[2]], pd = [p[0] - u[0], p[1] - u[1], p[2] - u[2]];
        V(pl); V(pd); V(pr); V(pl); V(pr); V(pu);
      };
      if (cross) { dia(sz * 1.8, sz * 0.22); dia(sz * 0.22, sz * 1.8); } else dia(sz, sz);
    };
    const hsh = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
    const cW = Math.cos(H.WR), sW = Math.sin(H.WR);
    // fx — из H.ITEM_FX; точки берутся вдоль вещи (её оси), потом летят по миру
    function sparks(fx, hand, mirror, t, ws) {
      const n = fx.n, sp = fx.sp || 1, y0 = fx.y0, y1 = fx.y1, r = fx.r, bx = fx.x || 0, bz = fx.z || 0;
      const toWorld = (x, y, z) => offW(at(hand, [x * cW - z * sW, y, x * sW + z * cW]), mirror);
      const base = 0.09 * ws * (fx.s || 1);
      for (let i = 0; i < n; i++) {
        const h1 = hsh(i, 1), h2 = hsh(i, 2), h3 = hsh(i, 3);
        let p, k = 1, cross = false;
        switch (fx.m) {
          case 'rise': case 'sink': {
            const u = (t * 0.45 * Math.abs(sp) + h1) % 1;
            p = toWorld(bx + (h2 - 0.5) * 2 * r, y0 + (y1 - y0) * h3, bz + (hsh(i, 4) - 0.5) * r);
            const dy = (fx.m === 'rise' ? 1 : -1) * u * 1.6 * ws, sw = Math.sin(t * 2.3 + i * 1.7) * 0.3 * ws * u;
            p = [p[0] + R[0] * sw, p[1] + dy, p[2] + R[2] * sw];
            k = Math.sin(u * Math.PI) * (1 - u * 0.4);
            break;
          }
          case 'fall': {
            const u = (t * 0.6 * sp + h1) % 1;
            p = toWorld(bx + (h2 - 0.5) * 2 * r, y0 + (y1 - y0) * h3, bz);
            p = [p[0], p[1] - u * u * 4.0 * ws, p[2]];
            k = u < 0.1 ? u / 0.1 : 1 - Math.max(0, u - 0.75) / 0.25;
            break;
          }
          case 'twinkle': {
            p = toWorld(bx + (h2 - 0.5) * r, y0 + (y1 - y0) * h3, bz + (hsh(i, 4) - 0.5) * 0.3);
            k = Math.pow(Math.max(0, Math.sin(t * 2.6 * sp + h1 * 40)), 6);
            cross = true;
            break;
          }
          case 'swirl': {
            const a = t * 2.2 * sp + i / n * Math.PI * 2, u = (t * 0.25 * sp + h1) % 1;
            p = toWorld(bx + Math.cos(a) * r * (0.6 + 0.4 * h2), y0 + (y1 - y0) * u, bz + Math.sin(a) * r * 0.6);
            k = Math.sin(u * Math.PI);
            break;
          }
          case 'orbit': {
            const a = t * 2.5 * sp + i / n * Math.PI * 2;
            p = toWorld(bx + Math.cos(a) * r, y0 + Math.sin(a * 2 + h1 * 6) * r * 0.45, bz + Math.sin(a) * r);
            k = 0.6 + 0.4 * Math.sin(t * 7 + i * 2.1);
            break;
          }
          case 'burst': {
            const cyc = t / 1.7, u = cyc % 1, c = Math.floor(cyc);
            if (u > 0.3) { k = 0; break; }
            const e = u / 0.3, a = hsh(i + c * 13, 5) * Math.PI * 2, el = hsh(i + c * 13, 6) * 1.2 - 0.2;
            p = toWorld(bx, y0, bz);
            const d = e * r * 3.2 * ws;
            p = [p[0] + Math.cos(a) * Math.cos(el) * d, p[1] + Math.sin(el) * d - e * e * 1.5 * ws, p[2] + Math.sin(a) * Math.cos(el) * d];
            k = 1 - e;
            break;
          }
          case 'glint': {
            const per = 2.2 + h1 * 2.5, u = (t / per + h2) % 1;
            if (u > 0.1) { k = 0; break; }
            const c = Math.floor(t / per + h2);
            p = toWorld(bx + (hsh(i + c * 7, 7) - 0.5) * 2 * r, y0 + (y1 - y0) * hsh(i + c * 7, 8), bz);
            k = Math.sin(u / 0.1 * Math.PI); cross = true;
            break;
          }
        }
        if (k > 0.03 && p) spark(p, base * (cross ? 1.2 : 0.55 + 0.45 * k), fx.c.map((c) => c * (0.35 + 0.65 * k)), cross);
      }
    }
    const one = (it, sw, mirror, o) => {
      let kind = it ? H.weaponKind(it) : 'hand';
      if (it && it.b === 'lantern_crystal') kind = 'lantern';
      const punching = !it && sw >= 0 && sw < 1;
      const slot = o.slot || 'm';
      // пустая рука не видна — только кулак в ударе (кулак собираем заранее, чтобы первый же удар был им)
      if (!it && !punching) { handMeshes(P, 'fist'); delete shown[slot]; return; }
      let hm = handMeshes(P, it ? 'grip' : 'fist');
      let im = itemMesh(kind, it, P);
      // не готово — пока та рука и та вещь, что были (рука за краем кадра при смене не видна)
      const last = shown[slot];
      if (!hm || (it && kind !== 'hand' && !im)) {
        if (last && (last.it === it || (it && it._eat && last.it && last.it._eat === it._eat))) { hm = hm || last.hm; im = im || last.im; }
        else if (last && sdy > 0.05) { hm = last.hm; im = last.im; kind = last.kind; it = last.it; }
        else if (!hm) return;
      } else shown[slot] = { hm, im, kind, it };
      PIV = hm.wrist ? hm : null;
      CUR_B = (it && it.b) || '';
      const gr = gripOf(kind), sl = (gr && gr.slide) || 0;
      const po = pose(kind, sw, o);
      const rA = rotW(po.arm.A, mirror), oA = offW(po.arm.t, mirror), rH = rotW(po.hand.A, mirror), oH = offW(po.hand.t, mirror);
      list.push({ h: hm.arm, rot: rA, off: oA });
      list.push({ h: hm.hand, rot: rH, off: oH });
      // запястье: каждая вершина — между предплечьем и кистью по своей доле (кисть довёрнута в ударе — кожа тянется)
      if (hm.band) {
        const B = hm.band, a = B.a;
        for (let i = 0; i < B.n; i++) {
          const o = i * 15, w = B.w[i], x = a[o], y = a[o + 1], z = a[o + 2], nx = a[o + 7], ny = a[o + 8], nz = a[o + 9];
          const pa0 = rA[0] * x + rA[3] * y + rA[6] * z + oA[0], pa1 = rA[1] * x + rA[4] * y + rA[7] * z + oA[1], pa2 = rA[2] * x + rA[5] * y + rA[8] * z + oA[2];
          const ph0 = rH[0] * x + rH[3] * y + rH[6] * z + oH[0], ph1 = rH[1] * x + rH[4] * y + rH[7] * z + oH[1], ph2 = rH[2] * x + rH[5] * y + rH[8] * z + oH[2];
          let n0 = (rA[0] * nx + rA[3] * ny + rA[6] * nz) * (1 - w) + (rH[0] * nx + rH[3] * ny + rH[6] * nz) * w;
          let n1 = (rA[1] * nx + rA[4] * ny + rA[7] * nz) * (1 - w) + (rH[1] * nx + rH[4] * ny + rH[7] * nz) * w;
          let n2 = (rA[2] * nx + rA[5] * ny + rA[8] * nz) * (1 - w) + (rH[2] * nx + rH[5] * ny + rH[8] * nz) * w;
          const nl = Math.hypot(n0, n1, n2) || 1;
          dyn.push(pa0 + (ph0 - pa0) * w, pa1 + (ph1 - pa1) * w, pa2 + (ph2 - pa2) * w, a[o + 3], a[o + 4], a[o + 5], a[o + 6], n0 / nl, n1 / nl, n2 / nl, a[o + 10], a[o + 11], a[o + 12], a[o + 13], a[o + 14]);
        }
      }
      if (im && im.item) list.push({ h: im.item, rot: rotW(po.hand.A, mirror), off: offW(sl ? at(po.hand, [0, sl, 0]) : po.hand.t, mirror) });
      // верх вещи: оттуда пламя, крошки и капли (кулак может лежать не на середине рукояти — сдвиг sl)
      const tipY = H.tipOf(kind, it && it.b, it) + sl;
      const tipV = at(po.hand, [0, tipY, 0]), tipW = offW(tipV, mirror);
      UI.handGLAnchors.push({ w: tipW, it, cp: !!o.cp });
      if (kind === 'torch' || kind === 'candle' || (it && /candle/.test(it.b || ''))) {
        if (!FLAME) FLAME = upload(buildFlame());
        const fl = 1 + Math.sin(t * 13.1) * 0.12 + Math.sin(t * 23.7 + 1) * 0.08, fw = 1 + Math.sin(t * 17.3) * 0.08;
        const sc = (kind === 'candle' ? 0.016 : 0.042) * (o.k || 1);
        // язык клонится против движения
        const lean = clamp(-sw0.lx * 6 + (v.moving ? -0.12 : 0), -0.4, 0.4);
        // ось Y пламени — всегда вверх по миру, X — вправо по взгляду, Z — к глазу по земле
        const fh = Math.hypot(F[0], F[2]) || 1;
        const rot = new Float32Array([R[0] * sc * fw, 0, R[2] * sc * fw, lean * R[0] * sc * fl, sc * fl, lean * R[2] * sc * fl, -F[0] / fh * sc * fw, 0, -F[2] / fh * sc * fw]);
        list.push({ h: FLAME, rot, off: [tipW[0], tipW[1] - sc * 0.15, tipW[2]] });
      }
      // свои эффекты вещи: искры, капли, звёзды, дымка
      const fx = it && (H.ITEM_FX[it.b] || (kind === 'staff' && it.b !== 'quarterstaff' ? H.ITEM_FX.$staff(H.itemOpt(kind, it, P)) : null));
      if (fx) {
        sparks(fx, sl ? { A: po.hand.A, t: at(po.hand, [0, sl, 0]) } : po.hand, mirror, t, (o.k || 1) * HOLD.s);
        if (fx.lt && !(glow && glow[3] >= fx.lt[3])) glow = fx.lt;
        UI.animUntil = Math.max(UI.animUntil || 0, now + 40);
      }
      // след взмаха: дуга, по которой прошёл клинок
      if (po.smear && it && SLASH.has(kind)) {
        const n = 9, pts = [];
        for (let i = 0; i <= n; i++) {
          const s2 = Math.max(0.2, sw - 0.13 * (1 - i / n));
          const q = pose(kind, s2, o), kk = i / n;
          // к старому концу след сужается к острию
          pts.push([offW(at(q.hand, [0, tipY * (0.72 + 0.26 * (1 - kk)), 0]), mirror), offW(at(q.hand, [0, tipY * 1.0, 0]), mirror)]);
        }
        const fade = clamp(1 - (sw - 0.22) / 0.34, 0, 1);
        const col = [0.42 * fade + 0.08, 0.46 * fade + 0.08, 0.56 * fade + 0.1];
        const V = (p, lx, ly) => dyn.push(p[0], p[1], p[2], lx, ly, 0, 0, 0, 1, 0, 1, 16, col[0], col[1], col[2]);
        // поперёк ленты 2…3: середина плотная, края — редкими точками
        for (let i = 0; i < n; i++) {
          const [a0, a1] = pts[i], [b0, b1] = pts[i + 1], k0 = i / n, k1 = (i + 1) / n;
          V(a0, 2.0, k0); V(a1, 3.0, k0); V(b1, 3.0, k1);
          V(a0, 2.0, k0); V(b1, 3.0, k1); V(b0, 2.0, k1);
        }
      }
    };
    const k = (UI.HAND_RACE && UI.HAND_RACE[P.race] ? UI.HAND_RACE[P.race].k : 1);
    const scK = clamp(0.92 + (k - 1) * 0.6, 0.85, 1.08);
    const base = { d: [bx + sw0.lx, by + sw0.ly - sdy, 0], k: scK, yaw: sw0.lx * 1.2, roll: -sw0.lx * 0.8 };
    // вторая рука: вещь, факел; когда ешь и пьёшь — то, что ешь
    const offIt = P.eq.off;
    const torch = !offIt && P.light > 0 ? { b: 'torch' } : null;
    const twoH = E.Gm.twoHanded && E.Gm.twoHanded(P.eq.hand);
    const offShow = offIt || torch || (swO >= 0 && swO < 1 && !twoH);
    // блюдо и посуда в мире: стоят на столе или земле, рисуются с обычной глубиной (js/ui/view3d.js — проход тела)
    const world = [];
    const cR = Math.cos(H.WR), sR = Math.sin(H.WR), MWR = [cR, 0, sR, 0, 1, 0, -sR, 0, cR];
    const PLATE_BOT = { board: 0.12, clay: 0.08, fine: 0.08, tin: 0.08 };
    // A — из своих осей вещи в оси «x вправо, y вверх, z к глазу»; anchor — какая точка вещи встанет в p
    const putW = (out, h, A, anchor, p, yaw0, k) => {
      const Rh = [Math.cos(yaw0), 0, Math.sin(yaw0)], Fh = [Math.sin(yaw0), 0, -Math.cos(yaw0)];
      const sA = mmul(A, MWR).map((x) => x * k), o = new Float32Array(9);
      for (let c = 0; c < 3; c++) { const ax = sA[c], ay = sA[3 + c], az = sA[6 + c]; o[c * 3] = Rh[0] * ax - Fh[0] * az; o[c * 3 + 1] = ay; o[c * 3 + 2] = Rh[2] * ax - Fh[2] * az; }
      const q = mvec(A, anchor).map((x) => x * k);
      const qw = [Rh[0] * q[0] - Fh[0] * q[2], q[1], Rh[2] * q[0] - Fh[2] * q[2]];
      out.push({ h, rot: o, off: [p[0] - qw[0], p[1] - qw[1], p[2] - qw[2]] });
    };
    const FLAT = left ? [0, -1, 0, 0, 0, 1, -1, 0, 0] : [0, 1, 0, 0, 0, 1, 1, 0, 0], I3A = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    // поставить блюдо (миска — сама; плоское — на тарелку или доску) с нижней точкой в p
    const dishAt = (out, d, p, yaw0, k) => {
      const dm = d.dm, pm = d.plate ? itemMesh('food', d.plate, P) : null, bx = d.box;
      const cx = (bx[0] + bx[3]) / 2, cyB = (bx[1] + bx[4]) / 2;
      if (d.bowl) { if (dm && dm.item) putW(out, dm.item, I3A, [cx, bx[1] + 0.16, (bx[2] + bx[5]) / 2], p, yaw0, k); return; }
      const kind = d.plate ? (d.plate.b.split('|')[2] || 'clay') : 'clay', pb = PLATE_BOT[kind] || 0.08;
      if (pm && pm.item) putW(out, pm.item, I3A, [0, -pb, 0], p, yaw0, k);
      if (dm && dm.item) putW(out, dm.item, FLAT, [cx, cyB, bx[2] + 0.18], [p[0], p[1] + (0.12 + pb) * k, p[2]], yaw0, k);
    };
    const WK = HOLD.table.ws * scK;
    // пустая посуда, где ела
    for (const l of (E.Hold && E.Hold.left) || []) if (l.wp) dishAt(world, { dm: itemMesh(H.weaponKind(l.dish), l.dish, P), plate: l.plate, box: l.box, bowl: l.bowl }, l.wp, l.at.yaw, WK);
    const viewOf = (p) => { const d = [p[0] - cam.x, p[1] - cam.y, p[2] - cam.z]; return [d[0] * R[0] + d[1] * R[1] + d[2] * R[2], d[0] * U[0] + d[1] * U[1] + d[2] * U[2], -(d[0] * F[0] + d[1] * F[1] + d[2] * F[2])]; };
    const fin = (extra) => {
      if (UI.HAND_GL_DEBUG) UI._hgList = list.map((m) => ({ h: !!m.h, n: m.h ? m.h.n : 0 }));
      return { list, world, dyn: dyn.length ? { a: new Float32Array(dyn), n: dyn.length / 15 } : null, skyOff: 1 - clamp(v.skyK == null ? 1 : v.skyK, 0, 1) };
    };
    if (CP && CP.table) {
      // со стола: блюдо перед тобой, в основной руке — прибор, вторая рука и оружие убраны
      const T = HOLD.table, kd = T.s * scK;
      const dk = H.weaponKind(CP.dish);
      let dm = itemMesh(dk, CP.dish, P);
      if (dm) shown.dish = { im: dm, it: CP.dish }; else if (shown.dish && shown.dish.it && shown.dish.it._eat === CP.dish._eat) dm = shown.dish.im;
      let tgt = null;
      if (CP.wp && CP.at) {
        // в мире: вторая рука опускает блюдо снизу кадра на стол или землю
        const k0 = clamp(CP.ph / 0.13, 0, 1), e0 = k0 * k0 * (3 - 2 * k0);
        const from = toW([-0.16, -0.42, -0.3]);
        const p = [from[0] + (CP.wp[0] - from[0]) * e0, from[1] + (CP.wp[1] - from[1]) * e0 + Math.sin(e0 * Math.PI) * 0.05, from[2] + (CP.wp[2] - from[2]) * e0];
        dishAt(world, { dm, plate: CP.plate, box: CP.box, bowl: CP.bowl }, p, CP.at.yaw, WK);
        UI.handGLAnchors.push({ w: [p[0], p[1] + 0.05, p[2]], it: CP.dish, cp: false, dish: true });
        // куда тянуться прибором: верх блюда, каждый раз чуть в другое место
        const sp = CP.spot || [0, 0], Rh = [Math.cos(CP.at.yaw), 0, Math.sin(CP.at.yaw)], Fh = [Math.sin(CP.at.yaw), 0, -Math.cos(CP.at.yaw)];
        const top = [p[0] + Rh[0] * sp[0] - Fh[0] * sp[1], p[1] + (CP.bowl ? 0.05 : 0.04), p[2] + Rh[2] * sp[0] - Fh[2] * sp[1]];
        tgt = viewOf(top);
      } else {
        // мира нет (проверки без карты) — поднос у груди, наклонён к глазу
        const pm = CP.plate ? itemMesh('food', CP.plate, P) : null;
        const bx = CP.box, cx = (bx[0] + bx[3]) / 2, cyB = (bx[1] + bx[4]) / 2;
        const tilt = rotAxis([1, 0, 0], CP.bowl ? T.tiltBowl : T.tilt), yawR = rotAxis([0, 1, 0], T.yaw);
        const base0 = mmul(tilt, yawR);
        const pos = [T.pos[0] + base.d[0] * 0.5, T.pos[1] + base.d[1] * 0.5 - (1 - CP.dishE) * 0.3, T.pos[2]];
        const place = (h, A, anchor) => { const q = mvec(A, anchor).map((x) => x * kd), sA = mmul(A, MWR).map((x) => x * kd); list.push({ h, rot: rotW(sA, false), off: toW([pos[0] - q[0], pos[1] - q[1], pos[2] - q[2]]) }); };
        if (CP.bowl) { if (dm && dm.item) place(dm.item, base0, [cx, bx[1] + 0.12, (bx[2] + bx[5]) / 2]); }
        else {
          if (pm && pm.item) place(pm.item, base0, [0, 0.12, 0]);
          if (dm && dm.item) place(dm.item, mmul(base0, FLAT), [cx, cyB, bx[2] + 0.05]);
        }
        UI.handGLAnchors.push({ w: toW([pos[0], pos[1] + 0.03, pos[2]]), it: CP.dish, cp: false, dish: true });
      }
      // рука с прибором: позы рассчитаны для блюда в T.pos — блюдо в другом месте, значит и рука туда (fw — насколько)
      const fw = tgt ? CP.fw || 0 : 0, dl = tgt ? [(tgt[0] - T.pos[0]) * (left ? -1 : 1), tgt[1] - T.pos[1], tgt[2] - T.pos[2]] : [0, 0, 0];
      one(CP.ut, -1, left, Object.assign({}, base, { pos: HOLD.heldPos, d: [base.d[0] + CP.ud[0] + dl[0] * fw, base.d[1] + CP.ud[1] + dl[1] * fw + CP.bob * 0.01, base.d[2] + CP.ud[2] + dl[2] * fw], wrist: CP.uw, roll: (base.roll || 0) + CP.ur, cp: true }));
      UI.handGlow = null;
      return fin();
    }
    if (CP) {
      const e = CP.e;
      // ко рту: подъём (e), рывок укуса/глотка (jx, jy, jz), жевание (bob), наклон посуды (tilt), поворот «оторвать кусок» (roll)
      one(CP.it, -1, !left, Object.assign({}, base, { slot: 'o', cp: true, pos: HOLD.heldPos, d: [base.d[0] - 0.13 * e + (CP.jx || 0), base.d[1] + 0.1 * e + CP.bob * 0.012 + (CP.jy || 0), 0.07 * e + (CP.jz || 0)], wrist: CP.drink ? -(0.95 * CP.tilt + 0.2 * e) : -0.3 * e - (CP.tilt || 0) * 0.9, roll: (base.roll || 0) + (CP.roll || 0), k: scK * 0.97, yaw: base.yaw * -0.6 }));
    } else if (offShow) one(offIt || torch, swO, !left, Object.assign({}, base, { slot: 'o', pos: torch && !offIt ? HOLD.torchPos : HOLD.pos, d: [-base.d[0] * 0.6, base.d[1] * 0.6, 0], k: scK * 0.97, yaw: -base.yaw * 0.6, roll: -base.roll * 0.6 }));
    one(P.eq.hand, swM, left, base);
    // свет на руке: под крышей и в подземелье неба нет
    if (UI.HAND_GL_DEBUG) UI._hgList = list.map((m) => ({ h: !!m.h, n: m.h ? m.h.n : 0, off: Array.from(m.off).map((v) => +v.toFixed(3)), r0: Array.from(m.rot).slice(0, 3).map((v) => +v.toFixed(4)) }));
    UI.handGlow = glow;
    return { list, world, dyn: dyn.length ? { a: new Float32Array(dyn), n: dyn.length / 15 } : null, skyOff: 1 - clamp(v.skyK == null ? 1 : v.skyK, 0, 1) };
  };
  // для проверок: сколько треугольников у руки и вещи
  UI.handGLStats = () => { const o = {}; for (const [k, v] of cache) o[k] = Math.round(v.tris || 0) + ' tri, ' + v.ms + ' ms'; return o; };
})(window.EOF);
