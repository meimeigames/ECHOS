// ============================================================
// Пиксель-арт из рисунка: значок уменьшается до сетки (обычно 32×32), края — без полупрозрачности,
// цвета сводятся к короткой палитре (как у художника — 10–14 красок на значок), снаружи —
// контур тёмным оттенком соседнего цвета (не чёрным), внутри — светлая кромка сверху слева
// и тень снизу справа, мелкий мусор и дырки убираются, у блестящего — искра.
// ============================================================
(function (E) {
  const PX = E.Pixel = {};
  const OUT = [26, 14, 32]; // тёмно-лиловый — им подмешивается контур
  function kmeans(px, k) {
    // px — массив [r,g,b]; начальные центры — равномерно по яркости
    const n = px.length;
    if (!n) return [];
    const byL = px.map((p, i) => [p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11, i]).sort((a, b) => a[0] - b[0]);
    k = Math.min(k, n);
    let C = [];
    for (let i = 0; i < k; i++) C.push(px[byL[Math.floor((i + 0.5) / k * n)][1]].slice());
    const as = new Int16Array(n);
    for (let it = 0; it < 6; it++) {
      const S = C.map(() => [0, 0, 0, 0]);
      for (let i = 0; i < n; i++) {
        const p = px[i];
        let best = 0, bd = 1e9;
        for (let j = 0; j < C.length; j++) { const c = C[j], dr = p[0] - c[0], dg = p[1] - c[1], db = p[2] - c[2], d = dr * dr * 0.9 + dg * dg * 1.2 + db * db * 0.7; if (d < bd) { bd = d; best = j; } }
        as[i] = best; const s = S[best]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++;
      }
      C = C.map((c, j) => (S[j][3] ? [S[j][0] / S[j][3], S[j][1] / S[j][3], S[j][2] / S[j][3]] : c));
    }
    return { C, as };
  }
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const lift = (c, k) => (k >= 0 ? mix(c, [255, 248, 228], k) : mix(c, OUT, -k));
  // src — канвас любого размера; N — сетка; o.colors — сколько красок; o.shine — искра; o.shadow — тень у ног
  PX.make = function (src, N, o) {
    o = o || {};
    N = N || 32;
    const pad = o.pad == null ? 1 : o.pad, inner = N - pad * 2;
    const c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    // уменьшаем в два шага — так чище, чем сразу
    let s = src;
    if (src.width > inner * 2.5) { const m = document.createElement('canvas'); m.width = m.height = inner * 2; const mg = m.getContext('2d'); mg.imageSmoothingEnabled = true; mg.imageSmoothingQuality = 'high'; mg.drawImage(src, 0, 0, m.width, m.height); s = m; }
    g.drawImage(s, pad, pad, inner, inner);
    const id = g.getImageData(0, 0, N, N), d = id.data, A = new Uint8Array(N * N);
    const th = o.alpha == null ? 110 : o.alpha;
    // плотное — в фигуру; светлое полупрозрачное (пар, блики) и слабое (тени, тонкие нити) — «дымка» без контура
    const GH = new Uint8Array(N * N);
    for (let i = 0; i < N * N; i++) {
      const j = i * 4, al = d[j + 3], lum = d[j] * 0.3 + d[j + 1] * 0.59 + d[j + 2] * 0.11;
      const steam = al < 215 && lum > 185;
      A[i] = al >= th && !steam ? 1 : 0;
      if (!A[i] && al >= 46 && (lum > 185 || lum < 80)) GH[i] = al < 110 ? 1 : 2;
    }
    const at = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? 0 : A[y * N + x]);
    // одиночные точки — прочь, дырки — заделать
    for (let pass = 0; pass < 2; pass++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, nb = at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1);
      const nb8 = nb + at(x - 1, y - 1) + at(x + 1, y - 1) + at(x - 1, y + 1) + at(x + 1, y + 1);
      if (A[i] && nb8 === 0) A[i] = 0;
      else if (!A[i] && nb >= 3) { A[i] = 1; let r = 0, gg = 0, b = 0, k = 0; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (at(x + dx, y + dy)) { const j = ((y + dy) * N + x + dx) * 4; r += d[j]; gg += d[j + 1]; b += d[j + 2]; k++; } d[i * 4] = r / k; d[i * 4 + 1] = gg / k; d[i * 4 + 2] = b / k; }
    }
    // палитра: чуть сочнее, потом k-средних
    const idx = [], px = [];
    const sat = o.sat == null ? 1.15 : o.sat;
    for (let i = 0; i < N * N; i++) if (A[i]) {
      let r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2];
      const l = r * 0.3 + gg * 0.59 + b * 0.11; r = l + (r - l) * sat; gg = l + (gg - l) * sat; b = l + (b - l) * sat;
      idx.push(i); px.push([Math.max(0, Math.min(255, r)), Math.max(0, Math.min(255, gg)), Math.max(0, Math.min(255, b))]);
    }
    const km = kmeans(px, o.colors || 12);
    const col = new Array(N * N);
    idx.forEach((i, j) => { col[i] = km.C[km.as[j]]; });
    // свет: верх-лево светлее, низ-право темнее (только по краю фигуры)
    const out = new Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x;
      if (!A[i]) continue;
      let c = col[i];
      const up = at(x, y - 1), lf = at(x - 1, y), dn = at(x, y + 1), rt = at(x + 1, y);
      if (!up || !lf) c = lift(c, 0.22);
      else if (!dn || !rt) c = lift(c, -0.28);
      out[i] = c;
    }
    // искра на самом светлом месте (у металла, камней, стекла)
    if (o.shine) {
      let bi = -1, bv = 0;
      for (let y = 1; y < N * 0.7; y++) for (let x = 1; x < N * 0.75; x++) { const i = y * N + x; if (!A[i] || !at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1)) continue; const c = out[i], v = c[0] + c[1] + c[2]; if (v > bv) { bv = v; bi = i; } }
      if (bi >= 0 && bv > 420) { out[bi] = [255, 255, 250]; for (const dj of [-1, 1, -N, N]) if (A[bi + dj]) out[bi + dj] = lift(out[bi + dj], 0.55); }
    }
    // контур снаружи: тёмный оттенок соседа
    const O = new Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x;
      if (A[i]) continue;
      let n = null;
      for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1]]) if (at(x + dx, y + dy)) { n = col[(y + dy) * N + x + dx]; break; }
      if (n) O[i] = mix(mix(n, [0, 0, 0], 0.62), OUT, 0.35);
    }
    for (let i = 0; i < N * N; i++) {
      const j = i * 4, c = out[i] || O[i];
      if (c) { d[j] = c[0]; d[j + 1] = c[1]; d[j + 2] = c[2]; d[j + 3] = 255; }
      else if (GH[i] && o.ghost !== false) { d[j + 3] = GH[i] === 1 ? 96 : 170; }
      else d[j + 3] = 0;
    }
    // тень на полу под предметом: на пиксель вниз-вправо, полупрозрачная
    if (o.shadow !== false) {
      const has = (i) => d[i * 4 + 3] === 255;
      const sh = [];
      for (let y = N - 2; y >= 0; y--) for (let x = N - 2; x >= 0; x--) { const i = y * N + x, k = (y + 1) * N + x + 1; if (has(i) && !has(k)) sh.push(k); }
      for (const k of sh) { if (d[k * 4 + 3] === 0 || (GH[k] && d[k * 4] + d[k * 4 + 1] < 120)) { d[k * 4] = 10; d[k * 4 + 1] = 4; d[k * 4 + 2] = 14; d[k * 4 + 3] = 90; } }
    }
    g.putImageData(id, 0, 0);
    return c;
  };
  // увеличить без размытия
  PX.up = function (c, size) {
    const u = document.createElement('canvas'); u.width = u.height = size;
    const g = u.getContext('2d'); g.imageSmoothingEnabled = false;
    const k = Math.max(1, Math.floor(size / c.width)), w = c.width * k, o = Math.floor((size - w) / 2);
    g.drawImage(c, o, o, w, w);
    u.pixel = 1;
    return u;
  };
  // включены ли пиксельные значки (настройка «Значки»)
  PX.on = () => { const f = E.UI && E.UI.FX3; return !f || f.icons !== 0; };
})(window.EOF);
