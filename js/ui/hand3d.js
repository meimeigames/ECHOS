'use strict';
// Рука героя от первого лица — пиксельный спрайт, как в старых RPG.
// Кулак и оружие сначала строятся в объёме (фаланги пальцев, костяшки, ладонь, большой палец,
// запястье и наруч; рукоять с обмоткой, гарда, клинок с ребром, навершие…) и освещаются
// как на картине: тёплый свет сверху-слева, холодный подсвет снизу, яркий контровой край.
// Потом картинка сводится к пиксель-арту: короткие палитры со сдвигом оттенка (тень уходит
// в бордово-лиловое, свет — в жёлто-тёплое), тёмная обводка по силуэту и линии-складки
// между пальцами. Кадр удара — свой рисунок, а не поворот готовой картинки.
// Правша держит оружие справа, левша — слева; горящий факел — в другой руке.
(function (E) {
  const UI = E.UI, G = E.G, D = E.D;
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  // ============================================================
  // Палитры: ступени цвета от глубокой тени до блика
  // ============================================================
  function rgb2hsl([r, g, b]) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0; if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; } return [h, s, l]; }
  function hsl2rgb([h, s, l]) { const f = (p, q, t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }; if (!s) return [l * 255, l * 255, l * 255]; const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; return [f(p, q, h + 1 / 3) * 255, f(p, q, h) * 255, f(p, q, h - 1 / 3) * 255]; }
  // ступени со сдвигом оттенка: тени — к красно-лиловому, свет — к жёлтому
  function ramp(baseHex, n, opt) {
    opt = opt || {};
    const [h, s, l] = rgb2hsl(hex(baseHex));
    const out = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1); // 0 тень … 1 блик
      const hh = h + (t - 0.55) * (opt.shift == null ? 0.07 : opt.shift);
      const ss = clamp(s * (opt.sat || 1) * (1.15 - Math.abs(t - 0.45) * 0.55), 0, 1);
      const ll = clamp(l * (0.28 + t * 1.05) + (t > 0.8 ? (t - 0.8) * (opt.hi || 0.5) : 0), 0.03, 0.97);
      out.push(hsl2rgb([(hh + 1) % 1, ss, ll]).map(Math.round));
    }
    return out;
  }
  const SKIN = ['#d9a07a', '#c58a62', '#a8704a', '#7e5034', '#e8b896', '#5e3a24'];
  const RAMPS = {};
  // L — облик руки (цвета кожи, ногтей, рукава); у остального — свои ступени
  function rampOf(mat, L) {
    const dyn = L && L.col && L.col[mat];
    const key = mat + '|' + (dyn || '');
    if (RAMPS[key]) return RAMPS[key];
    let r;
    switch (mat) {
      case 'skin': r = ramp(dyn || SKIN[0], 7, { shift: 0.09, sat: 0.9 }); break;
      case 'glove': r = ramp('#6e4a2c', 6, { shift: 0.05 }); break;
      case 'knuckle': r = ramp(dyn || SKIN[0], 7, { shift: 0.12, sat: 1.05 }).map((c) => [Math.min(255, c[0] * 1.05 + 6), c[1] * 0.96, c[2] * 0.95]); break;
      case 'nail': r = ramp(dyn || '#d8a898', 6, { shift: 0.05, sat: 0.75, hi: 0.45 }); break;
      case 'cuff': r = ramp(dyn || '#c8bca0', 6, { shift: 0.05 }); break;
      case 'sleeve': r = ramp(dyn || '#7a5a40', 6, { shift: 0.06 }); break;
      case 'lace': r = ramp(dyn || '#ece4d2', 6, { shift: 0.03, sat: 0.5, hi: 0.3 }); break;
      case 'liquid': r = ramp(dyn || '#c02030', 6, { shift: 0.04, sat: 1.1, hi: 0.6 }); break;
      case 'mail': r = [[18, 20, 26], [38, 42, 50], [62, 68, 78], [96, 104, 116], [140, 148, 160], [196, 204, 214]]; break;
      case 'fur': r = ramp('#7a5a3a', 6, { shift: 0.05 }); break;
      case 'glass': r = [[40, 60, 70], [70, 100, 110], [110, 150, 160], [160, 200, 205], [215, 240, 240], [250, 255, 255]]; break;
      case 'parch': r = ramp('#d8c8a0', 6, { shift: 0.04, sat: 0.7 }); break;
      case 'tome': r = ramp('#3a3a6a', 6, { shift: 0.06 }); break;
      case 'bread': r = ramp('#c08040', 6, { shift: 0.07 }); break;
      case 'herb': r = ramp('#5a8a3a', 6, { shift: 0.06 }); break;
      case 'flower': r = ramp('#8a6ac8', 6, { shift: 0.05 }); break;
      case 'burlap': r = ramp('#8a6a44', 6, { shift: 0.05 }); break;
      case 'cork': r = ramp('#a07850', 5, { shift: 0.04 }); break;
      case 'ember': r = [[120, 40, 10], [200, 80, 20], [255, 150, 50], [255, 210, 120], [255, 245, 210]]; break;
      case 'lampglass': r = [[110, 70, 20], [190, 130, 40], [240, 190, 80], [255, 230, 150], [255, 250, 220]]; break;
      case 'redwhite': r = [[90, 16, 16], [170, 30, 30], [220, 60, 50], [240, 230, 220], [255, 255, 250]]; break;
      case 'wool': r = ramp('#8a4a3e', 6, { shift: 0.04 }); break;
      case 'bracer': r = ramp('#6a4426', 6, { shift: 0.06 }); break;
      case 'strap': r = ramp('#3e2616', 5, { shift: 0.04 }); break;
      case 'wrap': r = ramp('#4a2e1c', 5, { shift: 0.05 }); break;
      case 'wood': r = ramp('#7a5030', 6, { shift: 0.05 }); break;
      case 'wooddark': r = ramp('#40303a', 6, { shift: 0.04 }); break;
      case 'bone': r = ramp('#cfc2a0', 6, { shift: 0.05 }); break;
      case 'rag': r = ramp('#4e3c2c', 5, { shift: 0.04 }); break;
      case 'steel': r = [[22, 26, 34], [40, 48, 60], [66, 78, 94], [100, 116, 134], [142, 158, 176], [190, 204, 218], [236, 244, 250]]; break;
      case 'steeldark': r = [[16, 18, 24], [30, 34, 42], [50, 56, 68], [76, 84, 98], [110, 120, 136], [160, 170, 184]]; break;
      case 'gauntlet': r = [[24, 26, 32], [46, 52, 62], [74, 84, 98], [110, 122, 138], [156, 168, 184], [210, 220, 232]]; break;
      case 'gold': r = [[52, 30, 8], [100, 62, 16], [150, 100, 28], [200, 148, 46], [232, 196, 84], [255, 240, 170]]; break;
      case 'dawn': r = [[90, 48, 20], [160, 96, 36], [214, 150, 60], [240, 196, 110], [255, 230, 170], [255, 250, 225]]; break;
      case 'spite': r = [[30, 16, 34], [58, 32, 64], [92, 56, 100], [130, 90, 140], [170, 130, 180], [214, 186, 222]]; break;
      case 'gem': r = [[60, 8, 16], [120, 16, 30], [180, 36, 50], [230, 80, 96], [255, 170, 180]]; break;
      case 'crystal': r = [[60, 30, 110], [100, 56, 170], [150, 100, 230], [196, 160, 255], [236, 220, 255], [255, 255, 255]]; break;
      case 'nightcrystal': r = [[20, 30, 90], [40, 60, 160], [80, 110, 230], [140, 170, 255], [210, 225, 255], [255, 255, 255]]; break;
      case 'firecrystal': r = [[90, 20, 10], [170, 50, 20], [235, 110, 40], [255, 180, 90], [255, 230, 170], [255, 255, 235]]; break;
      case 'icecrystal': r = [[20, 60, 100], [40, 110, 170], [90, 170, 230], [160, 215, 255], [220, 245, 255], [255, 255, 255]]; break;
      case 'stormcrystal': r = [[40, 40, 90], [80, 90, 170], [140, 160, 240], [200, 210, 255], [240, 245, 255], [255, 255, 255]]; break;
      case 'holycrystal': r = [[110, 90, 30], [190, 160, 60], [240, 215, 120], [255, 240, 180], [255, 252, 230], [255, 255, 255]]; break;
      case 'sun': r = [[110, 60, 10], [190, 110, 20], [240, 170, 40], [255, 214, 100], [255, 240, 190]]; break;
      // особые вещи: звёздная сталь, лунное серебро, прилив, пустота, призрачная зелень, яд, клык, чешуя…
      case 'star': r = [[10, 14, 40], [24, 34, 90], [50, 70, 160], [110, 140, 230], [190, 210, 255], [250, 252, 255]]; break;
      case 'starsteel': r = [[6, 8, 18], [12, 14, 32], [20, 24, 50], [32, 38, 74], [52, 60, 104], [90, 100, 150], [150, 160, 210]]; break;
      case 'moon': r = [[60, 70, 100], [110, 124, 160], [160, 176, 210], [205, 215, 240], [235, 240, 255], [255, 255, 255]]; break;
      case 'tide': r = [[10, 50, 60], [20, 90, 100], [40, 140, 150], [90, 200, 200], [170, 240, 235], [235, 255, 250]]; break;
      case 'void': r = [[8, 2, 14], [24, 8, 40], [50, 20, 80], [90, 40, 140], [150, 90, 210], [210, 170, 255]]; break;
      case 'ghost': r = [[20, 50, 30], [40, 90, 60], [80, 150, 100], [140, 210, 150], [200, 250, 210], [240, 255, 245]]; break;
      case 'venom': r = [[20, 60, 10], [50, 120, 20], [110, 190, 40], [170, 240, 90], [230, 255, 180]]; break;
      case 'eye': r = [[80, 60, 0], [160, 120, 10], [230, 190, 40], [255, 230, 120], [255, 250, 210]]; break;
      case 'paperlamp': r = [[120, 30, 20], [190, 60, 30], [240, 110, 50], [255, 170, 100], [255, 220, 170]]; break;
      case 'fang': r = ramp('#e6dab4', 6, { shift: 0.05, sat: 0.8 }); break;
      case 'wyrm': r = [[12, 26, 18], [24, 48, 30], [40, 76, 46], [64, 112, 66], [104, 152, 94], [164, 204, 144]]; break;
      case 'rust': r = ramp('#7a4a2a', 6, { shift: 0.06 }); break;
      case 'brass': r = [[50, 34, 10], [90, 64, 20], [140, 104, 40], [190, 150, 70], [225, 196, 120], [250, 236, 190]]; break;
      case 'mirror': r = [[40, 50, 60], [90, 104, 120], [150, 166, 184], [200, 214, 230], [235, 244, 252], [255, 255, 255]]; break;
      case 'scale': r = ramp('#5a7050', 6, { shift: 0.06 }); break;
      case 'stone': r = ramp('#8a8680', 6, { shift: 0.03, sat: 0.6 }); break;
      case 'flintstone': r = ramp('#4a4a56', 6, { shift: 0.04 }); break;
      case 'hemp': r = ramp('#b09868', 6, { shift: 0.05 }); break;
      case 'redcloth': r = ramp('#9a2a2a', 6, { shift: 0.05 }); break;
      case 'bluecloth': r = ramp('#2e4e9a', 6, { shift: 0.05 }); break;
      case 'blueprint': r = ramp('#3a5a8a', 6, { shift: 0.04 }); break;
      case 'coral': r = ramp('#d06a5a', 6, { shift: 0.06 }); break;
      case 'ash': r = ramp('#c8b090', 6, { shift: 0.05 }); break;
      // цвет прямо в имени: «c:#rrggbb/вид» (еда и питьё — js/ui/food3d.js)
      default: r = mat && mat.startsWith('c:') ? ramp(mat.slice(2, 9), 6, { shift: 0.06, hi: /\/[ge]$/.test(mat) ? 0.65 : 0.45 }) : ramp('#808080', 6);
    }
    RAMPS[key] = r;
    return r;
  }
  const EMISSIVE = new Set(['crystal', 'nightcrystal', 'sun', 'ember', 'lampglass', 'firecrystal', 'icecrystal', 'stormcrystal', 'holycrystal', 'star', 'moon', 'tide', 'void', 'ghost', 'venom', 'eye', 'paperlamp']);
  const METAL = new Set(['steel', 'steeldark', 'gauntlet', 'gold', 'dawn', 'spite', 'gem', 'crystal', 'nightcrystal', 'sun', 'mail', 'glass', 'firecrystal', 'icecrystal', 'stormcrystal', 'holycrystal', 'starsteel', 'wyrm', 'brass', 'mirror', 'star', 'moon', 'tide']);

  // ============================================================
  // Объёмные формы (расстояние до поверхности)
  // ============================================================
  function capsule(a, b, r0, r1) {
    const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2], bb = bax * bax + bay * bay + baz * baz || 1e-6;
    return (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2]; const h = clamp((px * bax + py * bay + pz * baz) / bb, 0, 1); const dx = px - bax * h, dy = py - bay * h, dz = pz - baz * h; return Math.sqrt(dx * dx + dy * dy + dz * dz) - (r0 + (r1 - r0) * h); };
  }
  const sphere = (c, r) => (x, y, z) => Math.hypot(x - c[0], y - c[1], z - c[2]) - r;
  const rbox = (c, h, r) => (x, y, z) => { const qx = Math.abs(x - c[0]) - h[0] + r, qy = Math.abs(y - c[1]) - h[1] + r, qz = Math.abs(z - c[2]) - h[2] + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r; };
  const cylY = (cx, cz, y0, y1, r) => (x, y, z) => { const d = Math.hypot(x - cx, z - cz) - r, e = Math.max(y0 - y, y - y1); return Math.min(Math.max(d, e), 0) + Math.hypot(Math.max(d, 0), Math.max(e, 0)); };
  // клинок: ромб в сечении (ребро посередине), сужается к острию
  const bladeY = (y0, y1, hw, ht, tip) => (x, y, z) => {
    const t = (y - y0) / (y1 - y0);
    let w = hw * (1 - t * 0.12);
    if (y > y1 - tip) w *= clamp((y1 - y) / tip, 0, 1);
    const th = ht * (w / hw + 0.15);
    const d2 = (Math.abs(x) * th + Math.abs(z) * w - w * th) / Math.hypot(w, th);
    const dy = Math.max(y0 - y, y - y1);
    return Math.max(d2, dy);
  };
  // эллипсоид (приближённо) и тор в плоскости XY (кольцо смотрит на глаз)
  const ell = (c, r) => { const m = Math.min(r[0], r[1], r[2]); return (x, y, z) => (Math.hypot((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]) - 1) * m; };
  const cylZ = (cx, cy, z0, z1, r) => (x, y, z) => { const d = Math.hypot(x - cx, y - cy) - r, e = Math.max(z0 - z, z - z1); return Math.min(Math.max(d, e), 0) + Math.hypot(Math.max(d, 0), Math.max(e, 0)); };
  // кольцо вокруг оси Y; кольцо с любой нормалью n; обмотка — косые витки вдоль рукояти (одна форма, повтор по шагу)
  const ringY = (c, R, r) => (x, y, z) => Math.hypot(Math.hypot(x - c[0], z - c[2]) - R, y - c[1]) - r;
  const ringN = (c, n, R, r) => { const l = Math.hypot(n[0], n[1], n[2]); const N = [n[0] / l, n[1] / l, n[2] / l]; return (x, y, z) => { const px = x - c[0], py = y - c[1], pz = z - c[2], d = px * N[0] + py * N[1] + pz * N[2]; const qx = px - N[0] * d, qy = py - N[1] * d, qz = pz - N[2] * d; return Math.hypot(Math.hypot(qx, qy, qz) - R, d) - r; }; };
  const wrapY = (y0, y1, R, r, step, tilt) => { const n = Math.max(0, Math.floor((y1 - y0) / step)); return (x, y, z) => { const yy = y - x * (tilt || 0.3); const k = clamp(Math.round((yy - y0) / step), 0, n); return Math.hypot(Math.hypot(x, z) - R, yy - (y0 + k * step)) - r; }; };
  const torus = (c, R, r) => (x, y, z) => Math.hypot(Math.hypot(x - c[0], y - c[1]) - R, z - c[2]) - r;
  const octa = (c, r, sy) => (x, y, z) => (Math.abs(x - c[0]) + Math.abs((y - c[1]) / sy) + Math.abs(z - c[2]) - r) * 0.55;
  // плоская фигура (клинок, лезвие топора) с толщиной th посередине и скосом к кромке
  function sdPoly(v, px, py) {
    let d = (px - v[0][0]) ** 2 + (py - v[0][1]) ** 2, sg = 1;
    for (let i = 0, j = v.length - 1; i < v.length; j = i, i++) {
      const ex = v[j][0] - v[i][0], ey = v[j][1] - v[i][1], wx = px - v[i][0], wy = py - v[i][1];
      const h = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1), bx = wx - ex * h, by = wy - ey * h;
      d = Math.min(d, bx * bx + by * by);
      const c1 = py >= v[i][1], c2 = py < v[j][1], c3 = ex * wy > ey * wx;
      if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) sg = -sg;
    }
    return sg * Math.sqrt(d);
  }
  // gr — дол: желобок по оси клинка [ширина, низ, верх, глубина]
  const plate = (poly, th, bevel, edge, gr) => (x, y, z) => {
    const d = sdPoly(poly, x, y);
    let t = (edge || 0.012) + (th - (edge || 0.012)) * clamp(-d / bevel, 0, 1);
    if (gr && y > gr[1] && y < gr[2]) { const k = clamp(1 - Math.abs(x) / gr[0], 0, 1) * clamp(Math.min(y - gr[1], gr[2] - y) / 0.15, 0, 1); t -= gr[3] * Math.sqrt(k); }
    return Math.max(d, Math.abs(z) - t);
  };
  const polyBox = (poly, th) => { const b = [1e9, 1e9, -th - 0.02, -1e9, -1e9, th + 0.02]; for (const [x, y] of poly) { b[0] = Math.min(b[0], x - 0.02); b[1] = Math.min(b[1], y - 0.02); b[3] = Math.max(b[3], x + 0.02); b[4] = Math.max(b[4], y + 0.02); } return b; };
  const arc = (cx, cy, rx, ry, a0, a1, n) => { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); } return o; };
  const smin = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h); };

  // ============================================================
  // Модель: кулак, обнимающий рукоять (ось — вверх), и то, что в руке
  // ============================================================
  // часть: { f, mat, id, g — группа для мягкого слияния, box: [x0,y0,z0,x1,y1,z1] }
  function boxOfCapsule(a, b, r) { return [Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.min(a[2], b[2]) - r, Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r, Math.max(a[2], b[2]) + r]; }
  // Рукоять — по оси Y. Глаз смотрит с +Z: ладонь и предплечье — ближе к глазу, пальцы обнимают
  // рукоять с дальней стороны, большой палец ложится сверху поперёк указательного.
  const WRIST = [0.5, -0.32, 1.55];
  // ---------- облик руки: народ, пол, сложение, кожа, ногти, рукав ----------
  const RACE_HAND = { human: { sc: 1, th: 1, len: 1, arm: 1 }, elf: { sc: 0.97, th: 0.82, len: 1.12, arm: 0.88 }, dwarf: { sc: 0.98, th: 1.22, len: 0.84, arm: 1.2 }, orc: { sc: 1.08, th: 1.24, len: 1.0, arm: 1.24 }, halfling: { sc: 0.9, th: 1.08, len: 0.86, arm: 0.95 }, dragonborn: { sc: 1.06, th: 1.18, len: 1.0, arm: 1.18 }, mousefolk: { sc: 0.86, th: 0.9, len: 0.9, arm: 0.86 }, bunny: { sc: 0.92, th: 0.9, len: 1.02, arm: 0.9 }, kitsune: { sc: 0.96, th: 0.88, len: 1.08, arm: 0.9 }, birdfolk: { sc: 0.95, th: 0.84, len: 1.12, arm: 0.88 } };
  const RACE_SKIN = { elf: ['#f0d8c4', '#e8ccb4', '#dcc0ac'], dwarf: ['#e2a282', '#d09070', '#be8068'], orc: ['#7e9c5c', '#6a8a52', '#8c9c6c'], halfling: ['#eac2a2', '#d8a880', '#c89878'], dragonborn: ['#a84a3a', '#4a6a8a', '#5a8a4a'], dryad: ['#c8c090', '#b8c890', '#d0c8a0'], succubus: ['#d890b0', '#c87898', '#e0a8c0'], kitsune: ['#f0dcc8', '#e8c8a8', '#d8b090'], mousefolk: ['#f0d8c8', '#e8c8b8', '#d8b8a8'] };
  // что на предплечье: верхняя одежда, под ней — рубаха (манжета)
  const SLEEVE = {
    leather: { col: '#5e3c22', bracer: 1 }, gambeson: { col: '#8a7a5a', quilt: 1 }, chain: { col: '#7a7e86', mail: 1 }, scale: { col: '#6a6e76', plate: 1 }, plate: { col: '#8a92a0', plate: 1 },
    furcoat: { col: '#6a4a2e', fur: 1 }, robe: { col: '#4a3a5a', wide: 1 }, rags: { col: '#5a4e40', torn: 1 },
    tunic: { col: '#b0a080', linen: 1 }, shirt_wool: { col: '#6a5a4a' }, shirt_fine: { col: '#ddd4c2', linen: 1 },
  };
  const shadeHex = (h, k) => { const c = hex(h); return '#' + c.map((v) => Math.round(clamp(v * k, 0, 255)).toString(16).padStart(2, '0')).join(''); };
  function handLook(P) {
    const race = P.race || 'human', f = P.sex === 'f', rh = RACE_HAND[race] || RACE_HAND.human;
    const st = P.st || {}, mass = clamp(1 + ((st.str || 5) + (st.con || 5) - 10) * 0.012, 0.9, 1.2);
    const skin = RACE_SKIN[race] ? RACE_SKIN[race][(P.skin || 0) % 3] : SKIN[(P.skin || 0) % SKIN.length];
    const b = P.eq && P.eq.body, sh = P.eq && P.eq.shirt;
    const outer = b && SLEEVE[b.b], inner = sh && SLEEVE[sh.b];
    const sl = outer || inner || null;
    // манжета: рубаха из-под верхней одежды или подвёрнутый край рукава
    const cuffCol = outer && inner ? inner.col : sl && !sl.plate && !sl.mail ? shadeHex(sl.col, sl.linen ? 0.92 : 0.78) : null;
    const lace = f && ((inner && inner.linen) || (sl && sl.linen));
    const nail = race === 'orc' ? { len: 1.6, col: '#3e3626', claw: 1 } : race === 'dwarf' ? { len: 0.8, col: '#c49a88' } : f ? { len: 1.45, col: P.nail || '#d48c8c' } : { len: 1, col: race === 'elf' ? '#ead2c8' : '#d8aa98' };
    const L = {
      race, f, sc: rh.sc * (f ? 0.93 : 1), th: rh.th * (f ? 0.85 : 1) * (0.94 + 0.06 * mass), len: rh.len * (f ? 1.05 : 1), arm: rh.arm * (f ? 0.86 : 1) * mass,
      nail, sl, lace, hairy: race === 'dwarf' || (race === 'human' && !f && mass > 1.08),
      col: { skin, knuckle: skin, nail: nail.col, sleeve: sl ? sl.col : skin, cuff: cuffCol || skin, lace: '#ece4d2' },
    };
    L.key = [race, f ? 'f' : 'm', Math.round(mass * 10), skin, b ? b.b : '-', sh ? sh.b : '-', nail.col].join(',');
    return L;
  }
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  // согнуть направление к ладони (вокруг оси рукояти Y)
  const curlDir = (d, a) => { const p = norm([d[2], 0, -d[0]]); return norm([d[0] * Math.cos(a) + p[0] * Math.sin(a), d[1], d[2] * Math.cos(a) + p[2] * Math.sin(a)]); };
  // pose: grip — обнимает рукоять; open — открытая ладонь, пальцы чуть согнуты (покой без оружия)
  function handParts(L, gloveMat, out, pose) {
    const skin = gloveMat || 'skin', bare = !gloveMat;
    const knuck = bare ? 'knuckle' : skin;
    let id = 10;
    const add = (f, mat, box, g, ex) => out.push(Object.assign({ f, mat, id: id, g: g || 'hand', box }, ex || {}));
    const cap = (a, b, r0, r1, mat, g, ex) => add(capsule(a, b, r0, r1), mat, boxOfCapsule(a, b, Math.max(r0, r1)), g, ex);
    // точка вокруг рукояти: угол 0 — справа, 90° — дальняя сторона, 180° — слева
    const at = (R, deg, y) => { const a = deg * Math.PI / 180; return [R * Math.cos(a), y, -R * Math.sin(a)]; };
    const th = L.th, ln = L.len, sc = L.sc;
    // ноготь на последней фаланге: n — наружная сторона пальца
    const nailOn = (a, b, n, r) => {
      if (!bare) return;
      const d = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), nl = L.nail.len;
      const c = [(a[0] + b[0]) / 2 + n[0] * r * 0.62, (a[1] + b[1]) / 2 + n[1] * r * 0.62, (a[2] + b[2]) / 2 + n[2] * r * 0.62];
      const p0 = [c[0] - d[0] * 0.06, c[1] - d[1] * 0.06, c[2] - d[2] * 0.06], p1 = [c[0] + d[0] * 0.07 * nl + n[0] * (L.nail.claw ? -0.03 : 0), c[1] + d[1] * 0.07 * nl, c[2] + d[2] * 0.07 * nl + n[2] * (L.nail.claw ? -0.03 : 0)];
      id++; cap(p0, p1, r * 0.36, r * (L.nail.claw ? 0.14 : nl > 1.2 ? 0.26 : 0.3), 'nail', 'nail');
    };
    // пальцы: указательный сверху … мизинец снизу (высота, толщина, длина)
    const FING = [[0.6, 0.192, 1.0], [0.19, 0.2, 1.05], [-0.22, 0.188, 0.98], [-0.58, 0.158, 0.84]];
    for (const [fy0, r0, k0] of FING) {
      const fy = fy0 * sc, r = r0 * th, k = Math.min(1.12, k0 * ln);
      const mcp = [0.64 - (1 - k0) * 0.12, fy + 0.03, 0.06 + (1 - k0) * 0.25];
      let pip, dip, tip, outN;
      if (pose === 'open') {
        // пальцы вперёд (−z, прочь от глаза), чуть к ладони и веером
        let d = norm([-0.3, fy0 * 0.38, -1]);
        const segs = [0.58, 0.4, 0.3].map((v) => v * k0 * ln), curl = [0.38, 0.78, 0.6];
        const pts = [mcp];
        for (let i = 0; i < 3; i++) { d = curlDir(d, curl[i]); const q = pts[i]; pts.push([q[0] + d[0] * segs[i], q[1] + d[1] * segs[i], q[2] + d[2] * segs[i]]); }
        [, pip, dip, tip] = pts;
        outN = norm([-d[2], 0, d[0]]);
      } else {
        const R = 0.29 + r * 0.98;
        pip = at(R + 0.03, 72, fy); dip = at(R, 72 + 66 * k, fy - 0.02); tip = at(R - 0.02, 72 + 66 * k + 52 * k, fy - 0.04);
        const mx = (dip[0] + tip[0]) / 2, mz = (dip[2] + tip[2]) / 2, ol = Math.hypot(mx, mz) || 1;
        outN = [mx / ol, 0, mz / ol];
      }
      // к кончику палец тоньше
      id++; cap(mcp, pip, r * 1.06, r * 0.95, skin);
      add(sphere(mcp, r * 1.14), knuck, boxOfCapsule(mcp, mcp, r * 1.16)); // костяшка
      id++; cap(pip, dip, r * 0.95, r * 0.84, skin);
      add(sphere(pip, r * 1.0), skin, boxOfCapsule(pip, pip, r * 1.02));
      id++; cap(dip, tip, r * 0.84, r * 0.7, skin);
      add(sphere(tip, r * 0.72), skin, boxOfCapsule(tip, tip, r * 0.74));
      nailOn(dip, tip, outN, r);
    }
    // тыльная сторона кисти и ладонь; на тыльной стороне — сухожилия к костяшкам
    id++;
    const pw = 0.19 * Math.sqrt(th), ph = 0.72 * sc, pl = 0.55 * Math.sqrt(ln);
    add(rbox([0.5, 0.02 * sc, 0.62], [pw, ph, pl], 0.18), skin, [0.25, -0.85, -0.05, 0.75, 0.85, 1.25]);
    add(capsule([0.28, -0.6 * sc, 0.62], [0.32, -0.2 * sc, 0.7], 0.26 * th, 0.26 * th), skin, [0.0, -0.95, 0.3, 0.6, 0.1, 1.0]); // ребро ладони
    if (bare) for (const [fy] of FING) cap([0.66, fy * sc * 0.35 - 0.12, 1.12], [0.7, fy * sc * 0.95, 0.3], 0.05 * th, 0.045 * th, skin);
    // большой палец
    id++;
    const tr = th;
    add(sphere([0.2, 0.52 * sc, 0.62], 0.32 * tr), skin, [-0.2, 0.1, 0.25, 0.6, 0.95, 1.0]);
    if (pose === 'open') {
      // отведён в сторону и вверх — кисть «тянется» к чему-то
      const t0 = [0.2, 0.62 * sc, 0.62], t1 = [-0.02, 1.02 * sc, 0.5], t2 = [-0.2, 1.34 * sc, 0.32], t3 = [-0.3, 1.58 * sc, 0.12];
      cap(t0, t1, 0.24 * tr, 0.21 * tr, skin);
      id++; cap(t1, t2, 0.21 * tr, 0.185 * tr, skin); add(sphere(t1, 0.215 * tr), skin, boxOfCapsule(t1, t1, 0.22 * tr));
      id++; cap(t2, t3, 0.185 * tr, 0.16 * tr, skin); add(sphere(t3, 0.16 * tr), skin, boxOfCapsule(t3, t3, 0.17 * tr));
      nailOn(t2, t3, norm([0.3, 0.1, 1]), 0.185 * tr);
    } else {
      cap([0.2, 0.62 * sc, 0.62], [-0.04, 0.96 * sc, 0.3], 0.24 * tr, 0.21 * tr, skin);
      id++;
      cap([-0.04, 0.96 * sc, 0.3], [-0.36, 0.95 * sc, 0.02], 0.21 * tr, 0.185 * tr, skin);
      add(sphere([-0.04, 0.96 * sc, 0.3], 0.215 * tr), skin, boxOfCapsule([-0.04, 0.96 * sc, 0.3], [-0.04, 0.96 * sc, 0.3], 0.22 * tr));
      id++;
      cap([-0.36, 0.95 * sc, 0.02], [-0.5, 0.86 * sc, -0.26], 0.185 * tr, 0.155 * tr, skin);
      if (bare) { id++; cap([-0.36, 0.95 * sc + 0.15 * tr, -0.02], [-0.46, 0.86 * sc + 0.18 * tr, -0.2], 0.085 * tr, 0.075 * tr, 'nail', 'nail'); }
    }
    // запястье — уже кисти
    id++;
    const ws = Math.sqrt(L.arm);
    cap([0.46, -0.1, 1.05], [0.5, -0.32, 1.55], 0.34 * ws, 0.33 * ws, skin);
    armParts(L, skin, out, id + 1);
  }
  // предплечье: кожа у запястья, манжета (у женских рубах — кружево), рукав, наруч или латы
  // geo — для руки из модели (js/ui/hand_real.js): своя ось предплечья и толщина, голую кожу не строим
  function armParts(L, skin, out, id0, geo) {
    let id = id0;
    const A0 = geo ? geo.A0 : WRIST, A1 = geo ? geo.A1 : [0.9, -4.2, 4.6];
    const ax = [A1[0] - A0[0], A1[1] - A0[1], A1[2] - A0[2]];
    const P3 = (t) => [A0[0] + ax[0] * t, A0[1] + ax[1] * t, A0[2] + ax[2] * t];
    const ar = geo ? geo.ar : (t) => (0.39 + 0.47 * t) * L.arm;
    const add = (f, mat, box, ex) => out.push(Object.assign({ f, mat, id: id++, g: 'arm', box, axis: [A0, A1] }, ex || {}));
    const cap = (t0, t1, r0, r1, mat, ex) => add(capsule(P3(t0), P3(t1), r0, r1), mat, boxOfCapsule(P3(t0), P3(t1), Math.max(r0, r1)), ex);
    const sl = L.sl;
    // ext > 1: рука продолжается за локоть (плечо уходит за край кадра — без обрыва)
    const te = geo && geo.ext ? geo.ext : 1;
    if (!sl) {
      if (!(geo && geo.skinless)) cap(0, 1, ar(0), ar(1), skin, { pat: L.hairy ? 'hair' : null });
      else if (te > 1) cap(0.9, te, ar(0.9) - 0.02, ar(te), skin, { pat: L.hairy ? 'hair' : null });
      return;
    }
    const pad = sl.wide ? 0.16 : sl.fur ? 0.12 : 0.06;
    if (!(geo && geo.skinless)) cap(0, 0.12, ar(0), ar(0.12), skin, { pat: L.hairy ? 'hair' : null });
    // рукав
    cap(0.1, te, ar(0.1) + pad, ar(te) + pad, sl.mail ? 'mail' : sl.plate ? 'gauntlet' : 'sleeve', { pat: sl.mail ? 'mail' : sl.quilt ? 'quilt' : sl.fur ? 'fur' : sl.plate ? 'plate' : 'cloth', torn: sl.torn });
    // манжета: рубаха из-под рукава
    if (!sl.plate) cap(0.07, 0.14, ar(0.08) + pad + 0.05, ar(0.13) + pad + 0.05, sl.mail ? 'cuff' : 'cuff', { pat: 'cuff' });
    // кружево — оборка вокруг запястья
    if (L.lace) {
      const u = norm([ax[1], -ax[0], 0]), w = norm([ax[1] * u[2] - ax[2] * u[1], ax[2] * u[0] - ax[0] * u[2], ax[0] * u[1] - ax[1] * u[0]]);
      const c = P3(0.06), R = ar(0.06) + pad + 0.1;
      for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2, rr = R + (k % 2 ? 0.04 : 0); const q = [c[0] + (u[0] * Math.cos(a) + w[0] * Math.sin(a)) * rr, c[1] + (u[1] * Math.cos(a) + w[1] * Math.sin(a)) * rr, c[2] + (u[2] * Math.cos(a) + w[2] * Math.sin(a)) * rr]; add(sphere(q, 0.085), 'lace', boxOfCapsule(q, q, 0.09)); }
    }
    // наруч поверх кожаной куртки; латный наруч
    if (sl.bracer) cap(0.12, 0.42, ar(0.12) + pad + 0.07, ar(0.42) + pad + 0.07, 'bracer', { pat: 'bracer' });
    if (sl.plate) { cap(0.06, 0.4, ar(0.06) + 0.12, ar(0.4) + 0.12, 'gauntlet', { pat: 'plate' }); cap(0.4, 0.46, ar(0.4) + 0.16, ar(0.46) + 0.16, 'steeldark'); }
    if (sl.fur) cap(0.08, 0.16, ar(0.08) + pad + 0.1, ar(0.16) + pad + 0.1, 'fur', { pat: 'fur' });
  }
  // то, что в руке
  // оружие строится плоскостью клинка по X; в руке клинок повёрнут плашмя к глазу
  const WR = 1.2;
  function weaponParts(kind, b, out, opt) {
    const n0 = out.length;
    weaponLocal(kind, b, out, opt || {});
    const c = Math.cos(WR), s = Math.sin(WR);
    for (let i = n0; i < out.length; i++) {
      const p = out[i], f = p.f;
      p.f = (x, y, z) => f(x * c + z * s, y, -x * s + z * c);
      if (p.box) {
        const b = p.box, nb = [1e9, b[1], 1e9, -1e9, b[4], -1e9];
        for (const lx of [b[0], b[3]]) for (const lz of [b[2], b[5]]) { const x = lx * c - lz * s, z = lx * s + lz * c; nb[0] = Math.min(nb[0], x); nb[3] = Math.max(nb[3], x); nb[2] = Math.min(nb[2], z); nb[5] = Math.max(nb[5], z); }
        p.box = nb;
      }
    }
  }
  // ---------- свои модели у отдельных вещей (по id): у каждой — свой облик ----------
  // T: add, cap, grip, haft, blade — те же строители, что и в weaponLocal
  const UNIQ = {
    shortsword(T) {
      T.grip(-0.95, 1.0, 0.25, 'wrap');
      T.cap([-0.8, 1.18, 0], [0.8, 1.18, 0], 0.12, 0.12, 'steeldark');
      T.blade([[-0.42, 1.3], [0.42, 1.3], [0.5, 2.6], [0.36, 3.9], [0, 4.6], [-0.36, 3.9], [-0.5, 2.6]], 0.12, 0.24, 'steel', [0.09, 1.5, 3.6, 0.05]);
      T.add(capsule([0, -1.2, -0.1], [0, -1.2, 0.1], 0.27, 0.27), 'steeldark', [-0.3, -1.5, -0.4, 0.3, -0.9, 0.4]);
    },
    // меч Сломанной Короны: клинок обломан, гарда — зубцы короны
    heir_sword(T) {
      T.grip(-1.05, 1.15, 0.255, 'redcloth');
      T.cap([-1.0, 1.32, 0], [1.0, 1.32, 0], 0.15, 0.15, 'gold');
      for (const x of [-0.9, -0.45, 0, 0.45, 0.9]) T.cap([x, 1.35, 0], [x, x ? 1.7 : 1.85, 0], 0.08, 0.03, 'gold');
      T.add(sphere([0, 1.3, 0.17], 0.13), 'gem', [-0.14, 1.16, 0.02, 0.14, 1.44, 0.31]);
      T.blade([[-0.44, 1.45], [0.44, 1.45], [0.42, 4.25], [0.22, 4.6], [0.06, 4.32], [-0.14, 4.75], [-0.42, 4.42]], 0.12, 0.22, 'steel', [0.1, 1.6, 4.0, 0.06]);
      T.add(sphere([0, -1.3, 0], 0.27), 'gold', [-0.28, -1.58, -0.28, 0.28, -1.02, 0.28]);
    },
    // Клинок Последнего Рассвета: солнце за гардой, лучи, лезвие цвета зари
    a_dawnblade(T) {
      T.grip(-1.05, 1.15, 0.255, 'wrap');
      T.add(capsule([0, 1.35, -0.06], [0, 1.35, 0.06], 0.5, 0.5), 'gold', [-0.6, 0.8, -0.2, 0.6, 1.9, 0.2]);
      for (let k = 0; k < 9; k++) { const a = Math.PI * (0.05 + k * 0.1125) - Math.PI * 0.0; const ca = Math.cos(a), sa = Math.sin(a); T.cap([ca * 0.5, 1.35 + sa * 0.5 - 0.15, 0], [ca * (k % 2 ? 0.95 : 1.25), 1.35 + sa * (k % 2 ? 0.6 : 0.8) - 0.3, 0], 0.07, 0.02, 'gold'); }
      T.add(sphere([0, 1.35, 0.15], 0.2), 'sun', [-0.22, 1.13, -0.05, 0.22, 1.57, 0.37]);
      T.blade([[-0.48, 1.7], [0.48, 1.7], [0.56, 3.0], [0.44, 4.6], [0, 6.0], [-0.44, 4.6], [-0.56, 3.0]], 0.13, 0.26, 'dawn', [0.12, 1.9, 4.8, 0.06]);
      T.cap([0, 1.9, 0.0], [0, 4.7, 0.0], 0.05, 0.03, 'sun');
      T.add(octa([0, -1.32, 0], 0.32, 1.4), 'gold', [-0.34, -1.8, -0.34, 0.34, -0.85, 0.34]);
    },
    // Звёздный Клинок: тёмная звёздная сталь, по долу — искры звёзд
    a_starblade(T) {
      T.grip(-1.05, 1.15, 0.25, 'bluecloth');
      T.cap([-0.95, 1.5, 0], [0, 1.28, 0], 0.13, 0.11, 'starsteel'); T.cap([0.95, 1.5, 0], [0, 1.28, 0], 0.13, 0.11, 'starsteel');
      T.add(octa([0, 1.32, 0.12], 0.26, 1.0), 'star', [-0.3, 1.0, -0.15, 0.3, 1.65, 0.4]);
      T.blade([[-0.42, 1.45], [0.42, 1.45], [0.38, 4.3], [0, 5.8], [-0.38, 4.3]], 0.12, 0.22, 'starsteel', [0.12, 1.7, 4.5, 0.07]);
      for (let k = 0; k < 6; k++) { const y = 1.9 + k * 0.5; T.add(octa([0, y, 0], 0.15 + (k % 2) * 0.04, 1.0), 'star', [-0.22, y - 0.22, -0.22, 0.22, y + 0.22, 0.22]); }
      T.add(octa([0, -1.32, 0], 0.3, 1.2), 'star', [-0.34, -1.72, -0.34, 0.34, -0.92, 0.34]);
    },
    // Клык Виверны: изогнутый клык с ядовитым жёлобом, рукоять в чешуе
    a_wyrmfang(T) {
      T.grip(-0.95, 1.05, 0.24, 'wyrm');
      for (let k = 0; k < 5; k++) T.add(sphere([0, -0.75 + k * 0.42, 0.2], 0.09), 'wyrm', null);
      for (const s of [-1, 1]) T.cap([0, 1.18, 0], [s * 0.6, 1.0, 0], 0.12, 0.04, 'fang');
      T.blade([[-0.3, 1.2], [0.34, 1.2], [0.44, 2.0], [0.4, 2.8], [0.16, 3.5], [-0.3, 3.95], [-0.06, 3.1], [-0.14, 2.2]], 0.1, 0.2, 'fang');
      for (const z of [-0.075, 0.075]) T.cap([0.12, 1.4, z], [0.12, 2.9, z], 0.045, 0.02, 'venom');
      for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + (k - 1) * 0.7; T.cap([0, -1.0, 0], [Math.cos(a) * 0.35, -1.0 + Math.sin(a) * 0.35, (k - 1) * 0.12], 0.08, 0.03, 'fang'); }
    },
    // Кинжал Шёпота: тонкая чёрная игла, без гарды, кольцо-навершие
    a_whisper(T) {
      T.grip(-0.95, 1.0, 0.2, 'strap');
      T.add(cylY(0, 0, 1.0, 1.18, 0.26), 'spite', [-0.27, 0.98, -0.27, 0.27, 1.2, 0.27]);
      T.blade([[-0.2, 1.15], [0.2, 1.15], [0.12, 3.0], [0, 4.1], [-0.12, 3.0]], 0.07, 0.14, 'spite');
      T.cap([0, 1.3, 0.05], [0, 3.6, 0.05], 0.025, 0.012, 'moon');
      T.add(torus([0, -1.32, 0], 0.26, 0.07), 'spite', [-0.36, -1.66, -0.1, 0.36, -0.98, 0.1]);
    },
    // Меч Обиды: зазубренный, шипы в рукояти, гарда — шипами к руке
    a_spiteblade(T) {
      T.grip(-1.05, 1.15, 0.25, 'wrap');
      for (let k = 0; k < 6; k++) { const a = k * 2.1, y = -0.8 + k * 0.36; T.cap([Math.cos(a) * 0.2, y, Math.sin(a) * 0.2], [Math.cos(a) * 0.38, y + 0.05, Math.sin(a) * 0.38], 0.05, 0.008, 'steeldark'); }
      for (const s of [-1, 1]) { T.cap([0, 1.32, 0], [s * 1.05, 1.32, 0], 0.15, 0.1, 'spite'); T.cap([s * 1.05, 1.32, 0], [s * 1.25, 0.8, 0], 0.1, 0.02, 'spite'); }
      T.add(octa([0, 1.32, 0.15], 0.2, 1.3), 'void', [-0.24, 1.0, -0.1, 0.24, 1.65, 0.38]);
      const L = 5.1, pts = [[-0.44, 1.45], [0.44, 1.45]];
      for (let k = 1; k <= 7; k++) { const y = 1.45 + k * 0.52; pts.push([0.36 + (k % 2 ? 0.16 : 0), y]); }
      pts.push([0, 1.45 + L]);
      for (let k = 7; k >= 1; k--) { const y = 1.45 + k * 0.52 - 0.26; pts.push([-0.36 - (k % 2 ? 0.16 : 0), y]); }
      T.blade(pts, 0.12, 0.22, 'spite', [0.1, 1.6, 1.45 + L * 0.72, 0.06]);
      T.cap([0, -1.15, 0], [0, -1.75, 0], 0.18, 0.02, 'spite');
    },
    // Кость Первого Дракона: костяное древко, навершие — череп с рогами, угли в трещинах
    a_dragonbone(T) {
      T.haft(-1.25, 2.9, 0.22, 'bone');
      for (const y of [-0.2, 0.9, 2.0]) T.add(sphere([0, y, 0], 0.3), 'bone', null);
      T.add(ell([0, 3.45, 0], [0.62, 0.72, 0.58]), 'bone', [-0.65, 2.7, -0.6, 0.65, 4.2, 0.6]);
      T.cap([0, 3.3, 0.35], [0, 3.1, 0.75], 0.34, 0.22, 'bone');
      for (const s of [-1, 1]) { T.cap([s * 0.4, 3.75, -0.1], [s * 0.95, 4.25, -0.35], 0.18, 0.1, 'bone'); T.cap([s * 0.95, 4.25, -0.35], [s * 1.05, 4.75, -0.65], 0.1, 0.02, 'bone'); }
      for (const s of [-1, 1]) T.add(sphere([s * 0.25, 3.55, 0.5], 0.11), 'ember', null);
      for (const [x, y, z] of [[0.45, 3.2, 0.3], [-0.5, 3.4, 0.2], [0.2, 1.4, 0.18], [-0.12, 2.4, 0.18]]) T.add(sphere([x, y, z], 0.08), 'ember', null);
    },
    // Копьё Полудня: солнечное кольцо у наконечника
    a_sunspear(T) {
      T.haft(-1.25, 6.2, 0.18, 'wood');
      for (const y of [1.5, 3.0, 4.5]) T.add(cylY(0, 0, y - 0.07, y + 0.07, 0.22), 'gold', null);
      T.add(torus([0, 6.05, 0], 0.5, 0.07), 'gold', [-0.6, 5.45, -0.1, 0.6, 6.65, 0.1]);
      for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; T.cap([Math.cos(a) * 0.56, 6.05 + Math.sin(a) * 0.56, 0], [Math.cos(a) * (k % 2 ? 0.72 : 0.85), 6.05 + Math.sin(a) * (k % 2 ? 0.72 : 0.85), 0], 0.05, 0.015, 'sun'); }
      T.blade([[0, 6.0], [0.4, 6.6], [0.32, 7.2], [0, 8.1], [-0.32, 7.2], [-0.4, 6.6]], 0.1, 0.2, 'sun');
      T.add(cylY(0, 0, 5.8, 6.15, 0.21), 'gold', [-0.22, 5.78, -0.22, 0.22, 6.17, 0.22]);
    },
    // Копьё Победителя: турнирное — расписанный конус, тарель у руки, ленты
    a_tourney(T) {
      T.haft(-1.25, 1.6, 0.2, 'wood');
      T.add(cylY(0, 0, 1.5, 1.6, 0.72), 'steel', [-0.75, 1.45, -0.75, 0.75, 1.65, 0.75]); T.add(capsule([0, 1.55, 0], [0, 1.9, 0], 0.5, 0.36), 'steel', [-0.55, 1.0, -0.55, 0.55, 2.3, 0.55]);
      for (let k = 0; k < 10; k++) { const y0 = 1.7 + k * 0.58, r0 = 0.42 - k * 0.035, r1 = 0.42 - (k + 1) * 0.035; T.cap([0, y0, 0], [0, y0 + 0.58, 0], r0, r1, k % 2 ? 'lace' : 'redcloth'); }
      for (const a of [0, 2.1, 4.2]) T.cap([0, 7.4, 0], [Math.cos(a) * 0.14, 7.75, Math.sin(a) * 0.14], 0.06, 0.02, 'steel');
      T.cap([0.3, 6.0, 0], [0.75, 4.6, 0.15], 0.06, 0.04, 'bluecloth'); T.cap([0.75, 4.6, 0.15], [0.6, 3.6, 0.2], 0.04, 0.02, 'bluecloth');
      T.cap([-0.3, 6.1, 0], [-0.8, 4.9, -0.1], 0.06, 0.04, 'redcloth'); T.cap([-0.8, 4.9, -0.1], [-0.7, 4.0, -0.2], 0.04, 0.02, 'redcloth');
    },
    // Лунный Серп: тонкий светящийся полумесяц
    a_moonsickle(T) {
      T.haft(-1.2, 1.55, 0.17, 'wooddark');
      for (const y of [-0.6, 0.4, 1.3]) T.add(cylY(0, 0, y - 0.05, y + 0.05, 0.2), 'mirror', null);
      const R = 1.05, top = 1.45;
      const outer = arc(-R * 0.95, top, R, R * 0.95, 0.0, Math.PI * 1.02, 14), inner = arc(-R * 0.95, top - R * 0.05, R * 0.86, R * 0.74, Math.PI * 1.02, 0.08, 14);
      T.blade(outer.concat(inner), 0.06, 0.14, 'moon');
      T.add(sphere([0, 1.5, 0], 0.15), 'mirror', null);
    },
    // Лопата Могильщика: ржавый штык, череп на шейке, ручка-перекладина
    a_graveshovel(T) {
      T.haft(-1.25, 3.3, 0.17, 'wooddark');
      T.cap([-0.45, -1.3, 0], [0.45, -1.3, 0], 0.13, 0.13, 'wooddark');
      T.add(rbox([0, 3.95, 0], [0.52, 0.66, 0.05], 0.14), 'rust', [-0.57, 3.2, -0.1, 0.57, 4.65, 0.1]);
      T.cap([-0.15, 3.6, 0.06], [0.1, 4.25, 0.06], 0.035, 0.02, 'ghost'); T.cap([0.1, 4.25, 0.06], [0.28, 4.4, 0.06], 0.03, 0.015, 'ghost');
      T.add(sphere([0, 3.05, 0.1], 0.26), 'bone', [-0.28, 2.75, -0.18, 0.28, 3.35, 0.38]);
      for (const s of [-1, 1]) T.add(sphere([s * 0.1, 3.08, 0.32], 0.06), 'ghost', null);
    },
    // Трезубец Отлива: светящиеся изогнутые зубцы, кораллы, соль
    a_tidetrident(T) {
      T.haft(-1.25, 6.2, 0.18, 'wooddark');
      for (const x of [-1, 0, 1]) { const tx = x * 0.62; T.cap([x * 0.45, 6.2, 0], [tx, x ? 7.05 : 7.5, 0], 0.1, 0.035, 'tide'); if (x) T.cap([tx, 7.05, 0], [tx - x * 0.18, 6.85, 0], 0.05, 0.015, 'tide'); }
      T.cap([-0.5, 6.15, 0], [0.5, 6.15, 0], 0.1, 0.1, 'steeldark');
      for (const [x, y, z] of [[0.2, 5.6, 0.16], [-0.18, 5.2, -0.14], [0.15, 4.6, 0.15]]) T.add(sphere([x, y, z], 0.13), 'coral', null);
      for (const [x, y, z] of [[-0.12, 3.6, 0.17], [0.15, 2.4, 0.16], [-0.1, 1.3, 0.17]]) T.add(sphere([x, y, z], 0.07), 'lace', null);
    },
    warhammer(T) {
      T.haft(-1.25, 3.0, 0.2, 'wood');
      for (const s of [-1, 1]) T.cap([0, 2.0, s * 0.2], [0, 3.0, s * 0.2], 0.05, 0.05, 'steeldark');
      T.add(rbox([0.25, 3.35, 0], [0.55, 0.4, 0.4], 0.06), 'steeldark', [-0.35, 2.9, -0.45, 0.85, 3.8, 0.45]);
      T.add(rbox([0.82, 3.35, 0], [0.08, 0.44, 0.44], 0.04), 'steel', [0.7, 2.85, -0.5, 0.95, 3.85, 0.5]);
      T.cap([-0.3, 3.35, 0], [-1.15, 3.15, 0], 0.22, 0.03, 'steeldark');
      T.cap([0, 3.7, 0], [0, 4.3, 0], 0.15, 0.02, 'steel');
    },
    // старый молот кузнеца: короткая треснувшая рукоять, маленький сбитый боёк
    old_hammer(T) {
      T.haft(-1.2, 2.55, 0.19, 'ash');
      T.cap([0.1, 0.4, 0.19], [0.05, 1.5, 0.19], 0.025, 0.02, 'wooddark');
      T.add(rbox([0.1, 2.75, 0], [0.62, 0.26, 0.26], 0.08), 'rust', [-0.6, 2.45, -0.3, 0.8, 3.05, 0.3]);
      T.add(rbox([0.72, 2.75, 0], [0.06, 0.24, 0.24], 0.05), 'steeldark', null);
    },
    // жезл из ясеня: тонкий, резной, на конце — искра
    wand(T) {
      T.add(capsule([0, -1.0, 0], [0, 3.0, 0], 0.17, 0.08), 'ash', [-0.2, -1.2, -0.2, 0.2, 3.1, 0.2]);
      for (let k = 0; k < 6; k++) { const y = 1.0 + k * 0.32; T.add(cylY(0, 0, y - 0.03, y + 0.03, 0.15 - k * 0.012), 'wooddark', null); }
      T.add(cylY(0, 0, -1.05, -0.85, 0.2), 'brass', null);
      T.add(octa([0, 3.12, 0], 0.13, 1.4), 'crystal', [-0.15, 2.9, -0.15, 0.15, 3.35, 0.15]);
    },
    // лютня: держишь за гриф, корпус — сверху
    lute(T) {
      T.add(rbox([0, 0.8, 0.05], [0.2, 1.85, 0.1], 0.06), 'wood', [-0.25, -1.1, -0.1, 0.25, 2.7, 0.2]);
      T.add(rbox([0, -1.25, -0.08], [0.22, 0.35, 0.08], 0.04), 'wooddark', [-0.26, -1.65, -0.2, 0.26, -0.85, 0.05]);
      for (const s of [-1, 1]) for (const y of [-1.45, -1.2, -1.0]) T.cap([s * 0.2, y, -0.08], [s * 0.34, y, -0.08], 0.04, 0.04, 'bone');
      T.add(ell([0, 3.3, -0.12], [1.0, 1.3, 0.48]), 'wood', [-1.05, 2.0, -0.62, 1.05, 4.65, 0.4]);
      T.add(ell([0, 3.3, 0.25], [0.9, 1.18, 0.08]), 'ash', [-0.95, 2.1, 0.15, 0.95, 4.5, 0.36]);
      T.add(capsule([0, 3.0, 0.3], [0, 3.0, 0.36], 0.24, 0.24), 'wooddark', [-0.26, 2.74, 0.26, 0.26, 3.26, 0.4]);
      T.add(rbox([0, 3.95, 0.33], [0.4, 0.06, 0.05], 0.02), 'wooddark', null);
      for (const x of [-0.12, -0.06, 0, 0.06, 0.12]) T.cap([x * 0.8, -0.85, 0.17], [x * 1.6, 3.95, 0.37], 0.012, 0.012, 'lace');
    },
    flute(T) {
      T.add(cylY(0, 0, -1.2, 3.2, 0.13), 'wood', [-0.14, -1.21, -0.14, 0.14, 3.21, 0.14]);
      for (const y of [-1.15, 1.2, 3.12]) T.add(cylY(0, 0, y - 0.06, y + 0.06, 0.16), 'brass', null);
      for (let k = 0; k < 5; k++) T.add(sphere([0, 1.45 + k * 0.3, 0.12], 0.045), 'wooddark', null);
      T.add(sphere([0, 2.95, 0.12], 0.06), 'wooddark', null);
    },
    // верёвка: моток из трёх петель, хвост свисает
    rope(T) {
      for (let k = 0; k < 3; k++) T.add(torus([0, 1.25, -0.18 + k * 0.17], 0.85 - k * 0.04, 0.13), 'hemp', [-1.05, 0.2, -0.35 + k * 0.17, 1.05, 2.3, 0.0 + k * 0.17]);
      T.cap([0.55, 0.6, 0.2], [0.9, -0.8, 0.35], 0.11, 0.1, 'hemp'); T.cap([0.9, -0.8, 0.35], [0.75, -1.5, 0.4], 0.1, 0.08, 'hemp');
      T.add(cylY(0, 0, 0.25, 0.45, 0.25), 'strap', null);
    },
    // ступка с пестиком
    mortar(T) {
      const bowl = cylY(0, 0, 0.6, 1.45, 0.72), hole = cylY(0, 0, 0.85, 1.6, 0.55);
      T.add((x, y, z) => Math.max(bowl(x, y, z), -hole(x, y, z)) - 0.03, 'stone', [-0.78, 0.55, -0.78, 0.78, 1.5, 0.78]);
      T.add(cylY(0, 0, -0.5, 0.65, 0.3), 'stone', [-0.31, -0.51, -0.31, 0.31, 0.66, 0.31]);
      T.cap([0.1, 1.0, 0.05], [0.5, 2.1, -0.15], 0.14, 0.1, 'stone');
    },
    // огниво: кремень и кресало
    flint(T) {
      T.add(octa([0.05, 1.25, 0.05], 0.55, 1.15), 'flintstone', [-0.55, 0.55, -0.55, 0.65, 1.95, 0.6]);
      const ring = torus([0.95, 0.5, 0.2], 0.45, 0.085);
      T.add((x, y, z) => Math.max(ring(x, y, z), y > 0.62 ? 0.2 : -1), 'steeldark', [0.4, -0.05, 0.05, 1.5, 0.75, 0.35]);
      T.cap([0.5, 0.62, 0.2], [1.4, 0.62, 0.2], 0.09, 0.09, 'steeldark');
    },
    // скатка: свёрнутое одеяло на ремне
    bedroll(T) {
      T.cap([0, 0.3, 0], [0, 1.0, 0], 0.07, 0.07, 'strap');
      T.add(capsule([-1.25, 1.55, 0], [1.25, 1.55, 0], 0.55, 0.55), 'wool', [-1.85, 0.95, -0.6, 1.85, 2.15, 0.6]);
      for (let k = 0; k < 3; k++) T.add(torus([0, 1.55, 0], 0.32 + k * 0.1, 0.035), 'redcloth', null);
      for (const x of [-0.8, 0.8]) T.add((xx, y, z) => Math.hypot(Math.hypot(y - 1.55, z) - 0.58, xx - x) - 0.06, 'strap', [x - 0.1, 0.9, -0.7, x + 0.1, 2.2, 0.7]);
    },
    // отмычки веером на кольце
    lockpick(T) {
      T.add(torus([0, 0.2, 0], 0.3, 0.05), 'brass', [-0.38, -0.15, -0.08, 0.38, 0.55, 0.08]);
      for (let k = 0; k < 4; k++) { const a = (k - 1.5) * 0.18, x = Math.sin(a) * 2.2, y = 0.45 + Math.cos(a) * 2.2; T.cap([0, 0.45, 0], [x, y, 0], 0.035, 0.025, 'steel'); T.cap([x, y, 0], [x + (k % 2 ? 0.12 : -0.1), y + 0.08, 0], 0.025, 0.02, 'steel'); }
    },
    // лодка в руке не поместится — несёшь весло
    boat(T) {
      T.haft(-1.25, 3.5, 0.16, 'wood');
      T.add(ell([0, 4.5, 0], [0.52, 1.25, 0.1]), 'wood', [-0.55, 3.2, -0.12, 0.55, 5.8, 0.12]);
      T.add(cylY(0, 0, -1.35, -1.1, 0.2), 'wood', null);
    },    // ---------- новые разновидности ----------
    hatchet(T) {
      T.add(capsule([0.03, -1.15, 0], [0, 2.75, 0], 0.2, 0.17), 'ash', [-0.25, -1.4, -0.25, 0.25, 3.0, 0.25]);
      T.add(wrapY(-0.9, 0.5, 0.2, 0.035, 0.17, 0.35), 'strap', null);
      T.add(cylY(0, 0, 2.15, 2.75, 0.23), 'steeldark', null);
      T.blade([[0.05, 2.7], [-0.45, 2.62], [-0.85, 2.85], [-1.05, 2.4], [-0.95, 1.8], [-0.6, 1.95], [-0.38, 2.2], [0.05, 2.2]], 0.1, 0.26, 'steeldark');
      T.blade([[-0.85, 2.82], [-1.03, 2.4], [-0.93, 1.85], [-0.86, 1.9], [-0.93, 2.4], [-0.78, 2.75]], 0.05, 0.05, 'steel');
      T.blade([[0.05, 2.62], [0.36, 2.55], [0.36, 2.3], [0.05, 2.27]], 0.12, 0.08, 'steeldark');
    },
    cleaver(T) {
      T.add(rbox([0, 0, 0], [0.2, 0.95, 0.15], 0.1), 'wooddark', [-0.22, -1.0, -0.2, 0.22, 1.0, 0.2]);
      for (const y of [-0.5, 0.2]) for (const z of [-0.16, 0.16]) T.add(sphere([0, y, z], 0.055), 'steel', null);
      T.blade([[-0.2, 1.0], [0.25, 1.0], [0.75, 1.2], [0.85, 2.6], [0.6, 2.75], [-0.2, 2.75]], 0.08, 0.3, 'steel');
      T.add(torus([0.5, 2.45, 0], 0.09, 0.03), 'steeldark', null);
    },
    rondel(T) {
      T.grip(-0.95, 0.95, 0.2, 'wooddark');
      for (let k = 0; k < 5; k++) T.add(ringY([0, -0.75 + k * 0.38, 0], 0.205, 0.03), 'brass', null);
      for (const y of [-1.12, 1.1]) T.add(cylY(0, 0, y - 0.07, y + 0.07, 0.48), 'steeldark', [-0.5, y - 0.09, -0.5, 0.5, y + 0.09, 0.5]);
      T.add(sphere([0, -1.12, 0], 0.15), 'brass', null);
      // гранёное жало: квадрат в сечении, к острию в иглу
      T.add((x, y, z) => { const t = clamp((y - 1.15) / 2.85, 0, 1), w = 0.15 * (1 - t * 0.92); return Math.max((Math.abs(x) + Math.abs(z)) * 0.707 - w, Math.max(1.15 - y, y - 4.0)); }, 'steel', [-0.2, 1.1, -0.2, 0.2, 4.05, 0.2]);
    },
    falchion(T) {
      T.grip(-1.0, 1.1, 0.25, 'wrap');
      T.add(wrapY(-0.9, 1.0, 0.25, 0.03, 0.2, 0.4), 'strap', null);
      T.cap([-0.75, 1.3, 0], [0.75, 1.3, 0], 0.12, 0.12, 'steeldark'); for (const s of [-1, 1]) T.add(sphere([s * 0.8, 1.3, 0], 0.13), 'steeldark', null);
      T.blade([[-0.36, 1.42], [0.34, 1.42], [0.4, 3.0], [0.62, 4.4], [0.48, 4.95], [0.05, 5.25], [-0.36, 4.9], [-0.38, 3.0]], 0.12, 0.32, 'steel');
      T.cap([-0.25, 1.6, 0], [-0.25, 4.6, 0], 0.07, 0.05, 'steeldark');
      T.add(octa([0, -1.25, 0], 0.3, 1.0), 'steeldark', [-0.32, -1.6, -0.32, 0.32, -0.9, 0.32]);
    },
    saber(T) {
      T.grip(-0.95, 1.05, 0.22, 'strap');
      T.add(wrapY(-0.85, 0.95, 0.22, 0.03, 0.16, 0.4), 'brass', null);
      // дужка-гарда: от перекрестья к навершию, прикрывает пальцы
      const bow = [[0.55, 1.25], [0.75, 0.6], [0.72, -0.2], [0.55, -0.85], [0.18, -1.1]];
      for (let i = 0; i < bow.length - 1; i++) T.cap([bow[i][0], bow[i][1], 0], [bow[i + 1][0], bow[i + 1][1], 0], 0.06, 0.06, 'gold');
      T.cap([-0.5, 1.22, 0], [0.55, 1.25, 0], 0.1, 0.08, 'gold'); T.add(sphere([-0.55, 1.22, 0], 0.1), 'gold', null);
      const pts = [], back = [];
      for (let i = 0; i <= 10; i++) { const t = i / 10, y = 1.35 + t * 4.0, c = t * t * 0.9; pts.push([0.24 - c - (i === 10 ? 0.12 : 0), y]); back.push([-0.2 - c - t * 0.06, y - (i === 10 ? 0.25 : 0)]); }
      T.blade(pts.concat(back.reverse()), 0.1, 0.22, 'steel');
      T.add(sphere([0.1, -1.15, 0], 0.17), 'gold', null);
    },
    rapier(T) {
      T.grip(-0.9, 1.0, 0.2, 'wooddark');
      T.add(wrapY(-0.85, 0.95, 0.205, 0.028, 0.12, 0.45), 'mirror', null);
      // корзина: прямое перекрестье, кольца-«ослы» над клинком, дужка и боковые ветви
      T.cap([-1.1, 1.18, 0], [1.1, 1.18, 0], 0.07, 0.07, 'mirror'); for (const s of [-1, 1]) T.add(sphere([s * 1.12, 1.18, 0], 0.1), 'mirror', null);
      for (const s of [-1, 1]) T.add(ringN([0, 1.38, s * 0.22], [0, 0, 1], 0.22, 0.04), 'mirror', [-0.3, 1.1, s * 0.22 - 0.06, 0.3, 1.66, s * 0.22 + 0.06]);
      const bowp = [[0.95, 1.18], [1.0, 0.5], [0.8, -0.3], [0.45, -0.85], [0.1, -1.0]];
      for (let i = 0; i < 4; i++) T.cap([bowp[i][0], bowp[i][1], 0], [bowp[i + 1][0], bowp[i + 1][1], 0], 0.05, 0.05, 'mirror');
      for (const z of [-0.35, 0.35]) T.cap([0.95, 1.18, 0], [0.55, 0.5, z], 0.04, 0.04, 'mirror');
      T.add(ringN([0, 1.25, 0], [0, 1, 0], 0.32, 0.05), 'mirror', null);
      T.add(rbox([0, 1.58, 0], [0.12, 0.25, 0.06], 0.02), 'steeldark', null);
      T.add(bladeY(1.6, 7.0, 0.13, 0.05, 1.2), 'steel', [-0.16, 1.55, -0.08, 0.16, 7.05, 0.08]);
      T.add(ell([0, -1.15, 0], [0.22, 0.28, 0.22]), 'mirror', null);
    },
    claymore(T) {
      T.grip(-1.6, 1.2, 0.26, 'strap');
      T.add(wrapY(-1.5, 1.1, 0.26, 0.032, 0.22, 0.4), 'wrap', null);
      T.add(ringY([0, -0.2, 0], 0.27, 0.04), 'steeldark', null);
      // дужки наклонены к острию, на концах — четырёхлистники из колечек
      for (const s of [-1, 1]) {
        T.cap([0, 1.35, 0], [s * 1.05, 1.75, 0], 0.13, 0.09, 'steeldark');
        const q = [s * 1.18, 1.85, 0];
        for (const [a, b2] of [[0.14, 0], [-0.14, 0], [0, 0.14], [0, -0.14]]) T.add(ringN([q[0] + a, q[1] + b2, 0], [0, 0, 1], 0.09, 0.03), 'steeldark', [q[0] + a - 0.14, q[1] + b2 - 0.14, -0.05, q[0] + a + 0.14, q[1] + b2 + 0.14, 0.05]);
      }
      T.add(rbox([0, 1.38, 0], [0.26, 0.2, 0.2], 0.06), 'steeldark', null);
      for (const s of [-1, 1]) T.cap([s * 0.1, 1.5, 0], [s * 0.12, 1.9, 0], 0.06, 0.03, 'steeldark');
      T.add(rbox([0, 1.95, 0], [0.34, 0.25, 0.09], 0.03), 'steeldark', null);
      T.blade([[-0.45, 2.15], [0.45, 2.15], [0.4, 5.7], [0.18, 6.55], [0, 6.85], [-0.18, 6.55], [-0.4, 5.7]], 0.12, 0.22, 'steel', [0.09, 2.3, 5.4, 0.05]);
      T.add(sphere([0, -1.85, 0], 0.27), 'steeldark', null); T.cap([0, -2.1, 0], [0, -2.25, 0], 0.08, 0.04, 'steeldark');
    },
    halberd(T) {
      T.haft(-1.25, 6.9, 0.18, 'wooddark');
      T.add(wrapY(-0.9, 0.9, 0.185, 0.03, 0.18, 0.3), 'strap', null);
      for (const z of [-0.17, 0.17]) T.cap([0, 4.8, z], [0, 6.0, z], 0.04, 0.04, 'steeldark');
      for (const y of [5.0, 5.4, 5.8]) T.add(sphere([0, y, 0.19], 0.045), 'steel', null);
      // топорище-полумесяц вперёд, крюк назад, жало вверх
      T.blade([[0.1, 6.65], [0.6, 6.95], [1.05, 7.1], [1.25, 6.6], [1.2, 6.0], [0.95, 5.55], [0.6, 5.85], [0.1, 6.0]], 0.1, 0.3, 'steeldark');
      T.blade([[1.06, 7.05], [1.22, 6.6], [1.17, 6.0], [0.97, 5.6], [0.92, 5.72], [1.1, 6.05], [1.14, 6.6], [1.0, 6.98]], 0.05, 0.05, 'steel');
      T.blade([[-0.1, 6.55], [-0.55, 6.6], [-0.95, 6.95], [-0.62, 6.35], [-0.1, 6.15]], 0.1, 0.18, 'steeldark');
      T.add(bladeY(6.6, 8.2, 0.16, 0.07, 0.6), 'steel', null);
      T.add(cylY(0, 0, 5.95, 6.7, 0.2), 'steeldark', null);
      T.cap([0.1, 6.5, 0], [0.35, 6.2, 0.1], 0.04, 0.02, 'redcloth');
    },
    glaive(T) {
      T.haft(-1.25, 5.6, 0.18, 'wooddark');
      for (const y of [1.5, 3.0, 4.5]) T.add(ringY([0, y, 0], 0.19, 0.04), 'steeldark', null);
      T.add(capsule([0, 5.2, 0], [0, 6.0, 0], 0.22, 0.14), 'steeldark', null);
      const pts = [], back = [];
      for (let i = 0; i <= 10; i++) { const t = i / 10, y = 5.9 + t * 2.1, c = t * t * 0.55; pts.push([0.45 - c * 0.2 - (i === 10 ? 0.5 : 0) + Math.sin(t * Math.PI) * 0.25, y]); back.push([-0.15 - c, y - (i === 10 ? 0.15 : 0)]); }
      T.blade(pts.concat(back.reverse()), 0.1, 0.25, 'steel');
      T.blade([[-0.18, 6.3], [-0.55, 6.55], [-0.2, 6.65]], 0.08, 0.06, 'steeldark');
    },
    morningstar(T) {
      T.haft(-1.25, 2.9, 0.21, 'wood');
      T.add(wrapY(-1.05, 0.8, 0.215, 0.035, 0.17, 0.35), 'strap', null);
      for (const z of [-0.2, 0.2]) T.cap([0, 1.6, z], [0, 2.9, z], 0.045, 0.045, 'steeldark');
      for (const y of [1.8, 2.3, 2.8]) T.add(ringY([0, y, 0], 0.22, 0.04), 'steeldark', null);
      const c = [0, 3.5, 0];
      T.add(sphere(c, 0.6), 'steeldark', [-0.62, 2.88, -0.62, 0.62, 4.12, 0.62]);
      T.add(ringY([0, 3.5, 0], 0.6, 0.06), 'steel', null);
      const N = 18, ga = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < N; i++) { const yy = 1 - (i + 0.5) / N * 2, rr = Math.sqrt(1 - yy * yy), a = i * ga, d = [Math.cos(a) * rr, yy, Math.sin(a) * rr]; if (d[1] < -0.75) continue; T.cap([c[0] + d[0] * 0.5, c[1] + d[1] * 0.5, c[2] + d[2] * 0.5], [c[0] + d[0] * 1.05, c[1] + d[1] * 1.05, c[2] + d[2] * 1.05], 0.12, 0.012, 'steel'); }
    },
    war_pick(T) {
      T.haft(-1.25, 3.3, 0.19, 'wooddark');
      T.add(wrapY(-1.0, 0.7, 0.195, 0.035, 0.17, 0.3), 'strap', null);
      for (const z of [-0.19, 0.19]) T.cap([0, 2.2, z], [0, 3.2, z], 0.045, 0.045, 'steeldark');
      T.add(rbox([0, 3.45, 0], [0.24, 0.3, 0.24], 0.05), 'steeldark', null);
      const L = arc(0, 2.6, 1.5, 0.9, Math.PI * 0.95, Math.PI * 0.62, 8);
      for (let i = 0; i < 8; i++) { const t = i / 8; T.cap([L[i][0] + 0.0, L[i][1] + 0.8, 0], [L[i + 1][0], L[i + 1][1] + 0.8, 0], 0.17 - t * 0.15, 0.17 - (t + 0.125) * 0.15, 'steel'); }
      T.add(rbox([0.42, 3.45, 0], [0.2, 0.18, 0.18], 0.04), 'steeldark', null);
      for (let i = 0; i < 4; i++) T.cap([0.62, 3.33 + (i >> 1) * 0.24, -0.06 + (i & 1) * 0.12], [0.72, 3.33 + (i >> 1) * 0.24, -0.06 + (i & 1) * 0.12], 0.05, 0.01, 'steel');
      T.cap([0, 3.75, 0], [0, 4.1, 0], 0.12, 0.02, 'steel');
    },
    quarterstaff(T) {
      T.add(cylY(0, 0, -2.6, 4.0, 0.2), 'wood', [-0.21, -2.61, -0.21, 0.21, 4.01, 0.21]);
      T.add(wrapY(-0.9, 0.9, 0.205, 0.04, 0.17, 0.3), 'strap', null);
      for (const [y0, y1] of [[-2.7, -2.1], [3.5, 4.1]]) { T.add(cylY(0, 0, y0, y1, 0.235), 'steeldark', null); for (const y of [y0 + 0.1, y1 - 0.1]) T.add(ringY([0, y, 0], 0.24, 0.035), 'steel', null); }
    },
    // фонари: Пустоты (тьма за стеклом), кристальный, бумажный
    a_voidlantern(T) { lanternOf(T, 'spite', 'void'); for (const s of [-1, 1]) T.cap([s * 0.3, 2.85, 0], [s * 0.55, 3.35, 0], 0.07, 0.01, 'spite'); },
    lantern_crystal(T) { lanternOf(T, 'brass', 'icecrystal'); },
    paper_lantern(T) {
      T.haft(-0.9, 1.0, 0.1, 'wooddark');
      T.cap([0, 1.0, 0], [0, 1.35, 0], 0.03, 0.03, 'strap');
      T.add(ell([0, 2.1, 0], [0.62, 0.78, 0.62]), 'paperlamp', [-0.65, 1.3, -0.65, 0.65, 2.9, 0.65]);
      for (const y of [1.7, 2.1, 2.5]) { const R = 0.62 * Math.sqrt(Math.max(0, 1 - ((y - 2.1) / 0.78) ** 2)) + 0.01; T.add((x, yy, z) => Math.hypot(Math.hypot(x, z) - R, yy - y) - 0.025, 'wooddark', [-R - 0.05, y - 0.05, -R - 0.05, R + 0.05, y + 0.05, R + 0.05]); }
      for (const y of [1.33, 2.87]) T.add(cylY(0, 0, y - 0.05, y + 0.05, 0.22), 'wooddark', null);
      T.cap([0, 2.92, 0], [0.05, 3.3, 0.05], 0.025, 0.02, 'redcloth');
    },
    // щиты: зеркальный и из чешуи василиска
    a_mirrorshield(T) { shieldOf(T, 'mirror', 'gold', 'gold'); },
    basilisk_shield(T) {
      const c = shieldOf(T, 'scale', 'steeldark', null);
      for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const x = i * 0.36 + (j % 2 ? 0.18 : 0), y = j * 0.32; if (Math.hypot(x, y) > 1.3 || Math.hypot(x, y) < 0.5) continue; T.add(sphere([c[0] + x, c[1] + y, c[2] + 0.04], 0.14), 'scale', null); }
      T.add(ell([c[0], c[1], c[2] + 0.1], [0.42, 0.24, 0.1]), 'eye', [c[0] - 0.45, c[1] - 0.28, c[2], c[0] + 0.45, c[1] + 0.28, c[2] + 0.24]);
      T.add(ell([c[0], c[1], c[2] + 0.17], [0.06, 0.2, 0.06]), 'void', null);
    },
    // чертёж дома: синий свиток на деревянных валиках
    house_plan(T) {
      T.add(cylY(0, 0, -0.85, 1.85, 0.27), 'blueprint', [-0.28, -0.86, -0.28, 0.28, 1.86, 0.28]);
      for (const y of [-0.95, 1.95]) T.add(sphere([0, y, 0], 0.14), 'wood', null);
      for (const y of [-0.85, 1.85]) T.add(cylY(0, 0, y - 0.05, y + 0.05, 0.3), 'lace', null);
      T.add(cylY(0, 0, 0.9, 1.05, 0.29), 'redcloth', null);
    },
  };
  function lanternOf(T, fm, gm) {
    T.add(cylY(0, 0, -0.55, 0.55, 0.11), fm, [-0.12, -0.56, -0.12, 0.12, 0.56, 0.12]);
    T.cap([0, 0.5, 0], [0, 0.95, 0], 0.06, 0.06, fm);
    T.add(rbox([0, 1.0, 0], [0.5, 0.08, 0.5], 0.04), fm, [-0.55, 0.9, -0.55, 0.55, 1.1, 0.55]);
    T.add(rbox([0, 2.55, 0], [0.42, 0.1, 0.42], 0.04), fm, [-0.48, 2.42, -0.48, 0.48, 2.68, 0.48]);
    T.add(octa([0, 2.85, 0], 0.32, 1.2), fm, [-0.35, 2.5, -0.35, 0.35, 3.25, 0.35]);
    for (const [x, z] of [[0.42, 0.42], [-0.42, 0.42], [0.42, -0.42], [-0.42, -0.42]]) T.cap([x, 1.05, z], [x, 2.5, z], 0.06, 0.06, fm);
    T.add(rbox([0, 1.78, 0], [0.36, 0.7, 0.36], 0.05), gm, [-0.4, 1.05, -0.4, 0.4, 2.5, 0.4]);
  }
  function shieldOf(T, face, rim, boss) {
    const c = [0.3, 0.35, 1.05];
    T.add(cylZ(c[0], c[1], c[2] - 0.08, c[2] + 0.08, 1.55), face, [c[0] - 1.6, c[1] - 1.6, c[2] - 0.12, c[0] + 1.6, c[1] + 1.6, c[2] + 0.12]);
    for (let k = 0; k < 20; k++) { const a0 = k / 20 * Math.PI * 2, a1 = (k + 1) / 20 * Math.PI * 2; T.cap([c[0] + Math.cos(a0) * 1.58, c[1] + Math.sin(a0) * 1.58, c[2] + 0.06], [c[0] + Math.cos(a1) * 1.58, c[1] + Math.sin(a1) * 1.58, c[2] + 0.06], 0.1, 0.1, rim); }
    if (boss) { T.add(sphere([c[0], c[1], c[2] + 0.12], 0.3), boss, [c[0] - 0.32, c[1] - 0.32, c[2] - 0.2, c[0] + 0.32, c[1] + 0.32, c[2] + 0.45]); T.add(sphere([c[0], c[1], c[2] + 0.38], 0.1), 'gem', null); }
    return c;
  }
  function weaponLocal(kind, b, out, opt) {
    let id = 40;
    const add = (f, mat, box) => out.push({ f, mat, id: id++, g: 'w' + id, box });
    const cap = (a, c, r0, r1, mat) => add(capsule(a, c, r0, r1), mat, boxOfCapsule(a, c, Math.max(r0, r1)));
    const grip = (y0, y1, r, mat) => add(cylY(0, 0, y0, y1, r), mat || 'wrap', [-r, y0, -r, r, y1, r]);
    const haft = (y0, y1, r, mat) => add(cylY(0, 0, y0, y1, r), mat || 'wood', [-r, y0, -r, r, y1, r]);
    const blade = (poly, th, bevel, mat, gr) => add(plate(poly, th, bevel, 0.012, gr), mat || 'steel', polyBox(poly, th));
    if (UNIQ[b] && kind !== 'fist') { UNIQ[b]({ add, cap, grip, haft, blade }); return; }
    const fancy = /heir|dawn|spite/.test(b), bm = /dawn/.test(b) ? 'dawn' : /spite/.test(b) ? 'spite' : 'steel', gm = fancy ? 'gold' : 'steeldark';
    switch (kind) {
      case 'fist': out.push({ f: cylY(0, 0, -0.75, 0.75, 0.3), mat: out[0].mat, id: 18, g: 'hand', box: [-0.3, -0.75, -0.3, 0.3, 0.75, 0.3] }); break;
      case 'knife': {
        // нож: рукоять из двух щёчек на клёпках, больстер, клинок с подъёмом обуха и спуском
        add(rbox([0, 0.05, 0], [0.2, 0.95, 0.16], 0.1), 'wood', [-0.22, -0.95, -0.2, 0.22, 1.05, 0.2]);
        for (const y of [-0.55, 0.05, 0.6]) for (const z of [-0.17, 0.17]) add(sphere([0, y, z], 0.06), 'brass', null);
        add(rbox([0, 1.08, 0], [0.22, 0.1, 0.17], 0.05), 'steeldark', [-0.25, 0.95, -0.2, 0.25, 1.2, 0.2]);
        blade([[-0.18, 1.15], [0.24, 1.15], [0.28, 1.9], [0.18, 2.5], [-0.04, 2.9], [-0.12, 2.4], [-0.18, 1.7]], 0.07, 0.15, 'steel', [0.05, 1.3, 2.2, 0.025]);
        add(rbox([0, -1.0, 0], [0.22, 0.06, 0.17], 0.04), 'steeldark', null);
        break;
      }
      case 'dagger': {
        // кинжал: обмотка проволокой между кольцами, гарда с изогнутыми усами, гранёный клинок, навершие-«жёлудь»
        grip(-0.95, 1.05, 0.22, 'wrap');
        add(wrapY(-0.85, 0.95, 0.225, 0.035, 0.16, 0.35), 'brass', [-0.28, -0.95, -0.28, 0.28, 1.05, 0.28]);
        for (const y of [-0.95, 1.05]) add(ringY([0, y, 0], 0.23, 0.05), 'gold', [-0.3, y - 0.07, -0.3, 0.3, y + 0.07, 0.3]);
        cap([-0.62, 1.22, 0], [0.62, 1.22, 0], 0.11, 0.11, 'gold');
        for (const s of [-1, 1]) { cap([s * 0.6, 1.24, 0], [s * 0.78, 1.5, 0], 0.08, 0.04, 'gold'); add(sphere([s * 0.8, 1.53, 0], 0.07), 'gold', null); }
        add(rbox([0, 1.25, 0], [0.18, 0.14, 0.15], 0.05), 'gold', [-0.22, 1.08, -0.2, 0.22, 1.42, 0.2]);
        add(sphere([0, 1.24, 0.13], 0.09), 'gem', [-0.1, 1.12, 0.0, 0.1, 1.36, 0.25]);
        blade([[-0.34, 1.32], [0.34, 1.32], [0.3, 2.1], [0.22, 3.0], [0, 3.75], [-0.22, 3.0], [-0.3, 2.1]], 0.1, 0.24, 'steel', [0.05, 1.5, 3.1, 0.03]);
        add(sphere([0, -1.15, 0], 0.22), 'gold', [-0.24, -1.4, -0.24, 0.24, -0.92, 0.24]);
        cap([0, -1.3, 0], [0, -1.48, 0], 0.1, 0.03, 'gold');
        break;
      }
      case 'sword': case 'longsword': {
        // меч: рукоять в коже с перехватами, проволока у гарды, перекрестье с «гайкой» и загнутыми концами,
        // рикассо (незаточенная пятка клинка), дол, навершие-«колесо» с заклёпкой хвостовика
        const LS = kind === 'longsword', L = LS ? 5.1 : 4.3, g0 = LS ? -1.45 : -1.05;
        grip(g0, 1.15, 0.255, 'wrap');
        add(wrapY(g0 + 0.1, 1.05, 0.255, 0.03, 0.2, 0.4), 'strap', [-0.3, g0, -0.3, 0.3, 1.15, 0.3]);
        for (const y of [g0 + 0.5, 0.15, 0.75]) add(ringY([0, y, 0], 0.265, 0.035), 'strap', null);
        add(ringY([0, 1.1, 0], 0.27, 0.05), gm, [-0.33, 1.03, -0.33, 0.33, 1.17, 0.33]);
        // перекрестье: прямое, сужается и чуть загибается к острию
        for (const s of [-1, 1]) { cap([0, 1.32, 0], [s * 0.85, 1.36, 0], 0.15, 0.1, gm); cap([s * 0.85, 1.36, 0], [s * 1.08, 1.52, 0], 0.1, 0.07, gm); add(sphere([s * 1.1, 1.56, 0], 0.11), gm, null); }
        add(rbox([0, 1.32, 0], [0.24, 0.22, 0.2], 0.06), gm, [-0.28, 1.08, -0.24, 0.28, 1.56, 0.24]);
        if (fancy) add(sphere([0, 1.3, 0.18], 0.12), 'gem', [-0.13, 1.17, 0.03, 0.13, 1.43, 0.32]);
        // рикассо и клинок
        add(rbox([0, 1.68, 0], [0.32, 0.16, 0.085], 0.03), 'steeldark', [-0.36, 1.5, -0.1, 0.36, 1.86, 0.1]);
        blade([[-0.42, 1.82], [0.42, 1.82], [0.38, 1.45 + L - 1.05], [0.2, 1.45 + L - 0.35], [0, 1.45 + L], [-0.2, 1.45 + L - 0.35], [-0.38, 1.45 + L - 1.05]], 0.12, 0.22, bm, [0.1, 1.95, 1.45 + L * 0.72, 0.06]);
        // навершие: колесо с выпуклой серединой и шляпкой заклёпки
        const py = g0 - 0.28;
        add(cylZ(0, py, -0.16, 0.16, 0.3), gm, [-0.32, py - 0.32, -0.18, 0.32, py + 0.32, 0.18]);
        for (const z of [-0.16, 0.16]) add(sphere([0, py, z], 0.15), gm, null);
        cap([0, py - 0.3, 0], [0, py - 0.42, 0], 0.07, 0.05, gm);
        break;
      }
      case 'axe': case 'waraxe': {
        const top = 4.3, hy = top - 0.45, wx = kind === 'waraxe';
        // топорище с изгибом у пятки, кожаная обмотка у хвата, лангеты (железные полосы) под проушиной
        add(capsule([0.04, -1.3, 0], [0, top + 0.2, 0], 0.23, 0.19), 'wood', [-0.3, -1.55, -0.3, 0.3, top + 0.45, 0.3]);
        add(sphere([0.12, -1.35, 0], 0.27), 'wood', null);
        add(wrapY(-1.0, 0.9, 0.23, 0.035, 0.18, 0.35), 'strap', [-0.3, -1.05, -0.3, 0.3, 0.95, 0.3]);
        for (const z of [-0.2, 0.2]) cap([0, hy - 1.3, z], [0, hy - 0.3, z], 0.045, 0.045, 'steeldark');
        for (const y of [hy - 1.1, hy - 0.7]) for (const z of [-0.22, 0.22]) add(sphere([0, y, z], 0.05), 'steel', null);
        // бородатое лезвие: проушина, щека и широкая дуга кромки; светлая полоса заточки
        const head = (sx, k) => [[0.05 * sx, hy + 0.32], [-0.5 * sx * k, hy + 0.26], ...arc(-0.62 * sx * k, hy - 0.05, 0.55 * sx * k, 0.95 * k, Math.PI - 1.25, Math.PI + 1.35, 12).map(([x, y]) => [x - 0.08 * sx, y]), [-0.48 * sx * k, hy - 0.3], [0.05 * sx, hy - 0.32]];
        blade(head(1, wx ? 1.15 : 1), 0.12, 0.34, 'steeldark');
        blade(arc(-0.62 * (wx ? 1.15 : 1), hy - 0.05, 0.58 * (wx ? 1.15 : 1), 0.98 * (wx ? 1.15 : 1), Math.PI - 1.2, Math.PI + 1.3, 12).map(([x, y]) => [x - 0.08, y]).concat(arc(-0.62 * (wx ? 1.15 : 1), hy - 0.05, 0.42 * (wx ? 1.15 : 1), 0.8 * (wx ? 1.15 : 1), Math.PI + 1.3, Math.PI - 1.2, 12).map(([x, y]) => [x - 0.08, y])), 0.06, 0.1, 'steel');
        if (wx) { blade(head(-1, 0.9), 0.12, 0.3, 'steeldark'); for (const s of [-1, 1]) add(sphere([0, hy, s * 0.24], 0.07), 'gold', null); }
        else blade([[0.0, hy + 0.22], [0.5, hy + 0.12], [0.58, hy - 0.08], [0.0, hy - 0.22]], 0.12, 0.1, 'steeldark');
        add(cylY(0, 0, hy - 0.38, hy + 0.38, 0.28), 'steeldark', [-0.29, hy - 0.39, -0.29, 0.29, hy + 0.39, 0.29]);
        add(sphere([0, top + 0.2, 0], 0.08), 'steel', null);
        break;
      }
      case 'mace': case 'hammer': case 'club': case 'flail': {
        if (kind === 'club') {
          // дубина: корневище с сучьями и вбитыми гвоздями, ремённая петля на рукояти
          add(capsule([0, -1.15, 0], [0.08, 3.4, 0.02], 0.22, 0.52), 'wood', [-0.62, -1.4, -0.62, 0.66, 3.95, 0.62]);
          for (let i = 0; i < 7; i++) { const a = i * 2.3, y = 1.0 + i * 0.4, r = 0.2 + 0.05 * i; cap([Math.cos(a) * r * 0.6, y, Math.sin(a) * r * 0.6], [Math.cos(a) * (r + 0.28), y + 0.12, Math.sin(a) * (r + 0.28)], 0.1, 0.04, 'wooddark'); }
          for (let i = 0; i < 9; i++) { const a = i * 1.7 + 0.4, y = 2.2 + (i % 4) * 0.33, r = 0.42 + 0.03 * (i % 4); cap([Math.cos(a) * r * 0.8, y, Math.sin(a) * r * 0.8], [Math.cos(a) * (r + 0.2), y, Math.sin(a) * (r + 0.2)], 0.04, 0.012, 'steeldark'); }
          add(wrapY(-1.0, 0.4, 0.23, 0.04, 0.2, 0.3), 'strap', [-0.3, -1.05, -0.3, 0.3, 0.45, 0.3]);
          break;
        }
        const bone = /dragonbone/.test(b);
        haft(-1.25, kind === 'flail' ? 1.6 : 3.0, 0.2, bone ? 'bone' : 'wood');
        add(wrapY(-1.05, 0.8, 0.205, 0.035, 0.17, 0.35), 'strap', [-0.27, -1.1, -0.27, 0.27, 0.85, 0.27]);
        add(cylY(0, 0, -1.4, -1.15, 0.26), 'steeldark', null);
        if (kind === 'hammer') {
          // молот: квадратный боёк с насечкой, клюв с другой стороны, лангеты по рукояти
          add(rbox([0.1, 3.35, 0], [0.55, 0.38, 0.38], 0.07), 'steeldark', [-0.5, 2.92, -0.42, 0.7, 3.78, 0.42]);
          add(rbox([0.72, 3.35, 0], [0.08, 0.42, 0.42], 0.04), 'steel', [0.6, 2.88, -0.48, 0.84, 3.82, 0.48]);
          for (const y of [3.15, 3.35, 3.55]) cap([0.81, y, -0.38], [0.81, y, 0.38], 0.02, 0.02, 'steeldark');
          cap([-0.45, 3.35, 0], [-1.2, 3.1, 0], 0.2, 0.03, 'steeldark');
          for (const z of [-0.19, 0.19]) cap([0, 2.1, z], [0, 3.0, z], 0.045, 0.045, 'steeldark');
          break;
        }
        if (kind === 'flail') {
          // кистень: кольцо на конце рукояти, звенья цепи поочерёдно в двух плоскостях, гиря в шипах
          add(ringY([0, 1.75, 0], 0.16, 0.05), 'steeldark', null);
          const c0 = [0, 1.85, 0], c1 = [-0.95, 0.95, 0.3];
          for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6, p = [c0[0] + (c1[0] - c0[0]) * t, c0[1] + (c1[1] - c0[1]) * t - Math.sin(t * Math.PI) * 0.25, c0[2] + (c1[2] - c0[2]) * t]; add(ringN(p, i % 2 ? [0, 0, 1] : [0.7, 0.7, 0], 0.12, 0.035), 'steeldark', [p[0] - 0.2, p[1] - 0.2, p[2] - 0.2, p[0] + 0.2, p[1] + 0.2, p[2] + 0.2]); }
          const c = [-1.05, 0.8, 0.32];
          add(sphere(c, 0.5), 'steeldark', [c[0] - 0.52, c[1] - 0.52, c[2] - 0.52, c[0] + 0.52, c[1] + 0.52, c[2] + 0.52]);
          for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0.7, 0.7, 0], [-0.7, -0.7, 0], [0.7, 0, 0.7], [-0.7, 0, -0.7], [0, 0.7, 0.7], [0, -0.7, -0.7]]) cap([c[0] + d[0] * 0.42, c[1] + d[1] * 0.42, c[2] + d[2] * 0.42], [c[0] + d[0] * 0.82, c[1] + d[1] * 0.82, c[2] + d[2] * 0.82], 0.11, 0.012, 'steel');
          break;
        }
        // булава: семь граней-перьев вокруг навершия, шишак сверху, оковка рукояти
        const c = [0, 3.45, 0];
        add(cylY(0, 0, 2.7, 3.0, 0.24), 'steeldark', null);
        add(capsule([0, 2.95, 0], [0, 3.95, 0], 0.32, 0.24), 'steeldark', [-0.36, 2.6, -0.36, 0.36, 4.25, 0.36]);
        for (let k = 0; k < 7; k++) {
          const a = k / 7 * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
          const poly = [[0.18, 2.95], [0.5, 3.2], [0.66, 3.55], [0.46, 3.92], [0.18, 4.0]];
          const fl = plate(poly, 0.06, 0.12, 0.01);
          add((x, y, z) => fl(x * ca + z * sa, y, -x * sa + z * ca), 'steel', [-0.7, 2.9, -0.7, 0.7, 4.05, 0.7]);
        }
        cap([0, 3.95, 0], [0, 4.4, 0], 0.16, 0.03, 'steel');
        break;
      }
      case 'spear': case 'trident': {
        haft(-1.25, 6.2, 0.18);
        add(wrapY(-0.9, 0.9, 0.185, 0.03, 0.18, 0.3), 'strap', [-0.24, -0.95, -0.24, 0.24, 0.95, 0.24]);
        add(cylY(0, 0, -1.45, -1.2, 0.2), 'steeldark', null); cap([0, -1.45, 0], [0, -1.7, 0], 0.12, 0.03, 'steeldark');
        if (kind === 'trident') { for (const x of [-0.5, 0, 0.5]) add(bladeY(6.1, x ? 7.1 : 7.5, 0.1, 0.05, 0.35), 'steel', null); for (const x of [-0.5, 0.5]) cap([x, 6.95, 0], [x * 1.35, 6.75, 0], 0.05, 0.015, 'steel'); cap([-0.52, 6.15, 0], [0.52, 6.15, 0], 0.09, 0.09, 'steeldark'); }
        else {
          // копьё: лавровый лист с ребром, длинная втулка с кольцами и гвоздём, лангеты по древку
          blade([[0, 6.25], [0.38, 6.75], [0.34, 7.25], [0, 8.0], [-0.34, 7.25], [-0.38, 6.75]], 0.12, 0.24, /sun/.test(b) ? 'sun' : 'steel');
          add(capsule([0, 5.55, 0], [0, 6.35, 0], 0.21, 0.1), 'steeldark', [-0.23, 5.3, -0.23, 0.23, 6.5, 0.23]);
          for (const y of [5.6, 5.95]) add(ringY([0, y, 0], 0.2, 0.035), 'steeldark', null);
          add(sphere([0, 5.75, 0.2], 0.05), 'steel', null);
          for (const z of [-0.17, 0.17]) cap([0, 4.9, z], [0, 5.6, z], 0.04, 0.04, 'steeldark');
        }
        break;
      }
      case 'staff': {
        const night = /night/.test(b);
        // кристалл светится цветом выбранного заклинания
        const CRY = { fire: 'firecrystal', ice: 'icecrystal', storm: 'stormcrystal', holy: 'holycrystal', arcane: 'crystal', void: 'nightcrystal', dark: 'nightcrystal', acid: 'crystal' };
        const cm = opt.el && CRY[opt.el] ? CRY[opt.el] : night ? 'nightcrystal' : 'crystal';
        haft(-1.3, 4.95, 0.2, night ? 'wooddark' : 'wood');
        for (const y of [1.9, 3.6]) add(cylY(0, 0, y - 0.08, y + 0.08, 0.24), 'gold', [-0.25, y - 0.1, -0.25, 0.25, y + 0.1, 0.25]);
        // когти держателя
        for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4, ox = Math.cos(a), oz = Math.sin(a); cap([ox * 0.16, 4.9, oz * 0.16], [ox * 0.42, 5.35, oz * 0.42], 0.08, 0.06, 'gold'); cap([ox * 0.42, 5.35, oz * 0.42], [ox * 0.24, 5.8, oz * 0.24], 0.06, 0.03, 'gold'); }
        add(octa([0, 5.62, 0], 0.4, 1.7), cm, [-0.45, 4.9, -0.45, 0.45, 6.35, 0.45]);
        break;
      }
      case 'sickle': case 'scythe': {
        const sc = kind === 'scythe', top = sc ? 4.4 : 1.4, R = sc ? 1.55 : 0.95;
        haft(-1.2, top + 0.15, 0.18);
        // полумесяц: внешняя дуга и внутренняя, острие загнуто вниз
        const outer = arc(-R * 0.95, top, R, R * 0.85, 0.05, Math.PI * 0.98, 12), inner = arc(-R * 0.95, top - R * 0.12, R * 0.82, R * 0.58, Math.PI * 0.98, 0.12, 12);
        blade(outer.concat(inner), 0.08, 0.16);
        break;
      }
      case 'bow': {
        // лук: плечи с изгибом на концах (рекурв), роговые накладки, кожаная рукоять с полочкой, тетива с узлами
        const LB = b === 'longbow', H0 = LB ? 3.9 : 3.0, D0 = LB ? 0.5 : 0.75;
        const pts = [];
        for (let i = 0; i <= 16; i++) { const t = i / 16 * 2 - 1, rec = LB ? 0 : Math.max(0, Math.abs(t) - 0.82) * 2.4; pts.push([-0.15 - Math.cos(t * 1.25) * D0 + rec, t * H0, -0.1]); }
        for (let i = 0; i < 16; i++) { const th = 0.15 - Math.abs(i - 8) * 0.009; cap(pts[i], pts[i + 1], th, 0.15 - Math.abs(i + 1 - 8) * 0.009, LB ? 'ash' : 'wood'); }
        for (const e of [0, 16]) { const p = pts[e]; add(sphere(p, 0.1), 'bone', null); }
        add(rbox([-0.85 + (LB ? 0.25 : 0), 0, -0.1], [0.2, 0.62, 0.18], 0.1), 'strap', [-1.1, -0.7, -0.32, -0.5, 0.7, 0.12]);
        grip(-0.55, 0.55, 0.17, 'wrap');
        add(wrapY(-0.5, 0.5, 0.175, 0.03, 0.14, 0.2), 'strap', null);
        cap([pts[0][0] + 0.02, pts[0][1], -0.1], [pts[16][0] + 0.02, pts[16][1], -0.1], 0.022, 0.022, 'lace');
        for (const e of [1, 15]) add(sphere([pts[e][0] + 0.03, pts[e][1], -0.1], 0.04), 'lace', null);
        break;
      }
      case 'crossbow': {
        // арбалет: ложе с прикладом, стальная дуга, стремя спереди, орех и спусковой рычаг, болт в жёлобе
        add(rbox([0, 1.25, 0], [0.17, 2.45, 0.22], 0.06), 'wood', [-0.25, -1.3, -0.3, 0.25, 3.8, 0.3]);
        add(rbox([0, -0.9, 0.1], [0.2, 0.5, 0.36], 0.12), 'wooddark', [-0.25, -1.45, -0.3, 0.25, -0.35, 0.5]);
        const arcP = [];
        for (let i = 0; i <= 12; i++) { const t = i / 12 * 2 - 1; arcP.push([t * 1.75, 3.35 - t * t * 0.45, -0.25 + Math.abs(t) * 0.05]); }
        for (let i = 0; i < 12; i++) cap(arcP[i], arcP[i + 1], 0.13 - Math.abs(i - 6) * 0.006, 0.13 - Math.abs(i + 1 - 6) * 0.006, 'steeldark');
        cap(arcP[0], [0, 2.4, -0.2], 0.025, 0.025, 'lace'); cap(arcP[12], [0, 2.4, -0.2], 0.025, 0.025, 'lace');
        add(ringN([0, 3.85, -0.15], [1, 0, 0], 0.3, 0.05), 'steeldark', [-0.1, 3.5, -0.5, 0.1, 4.2, 0.2]);
        add(cylZ(0, 2.4, -0.32, 0.05, 0.14), 'bone', null);
        cap([0, 2.42, -0.26], [0, 3.95, -0.26], 0.05, 0.045, 'wood'); cap([0, 3.95, -0.26], [0, 4.2, -0.26], 0.07, 0.01, 'steel');
        for (const s of [-1, 1]) cap([s * 0.06, 2.5, -0.26], [s * 0.14, 2.75, -0.3], 0.02, 0.06, 'redcloth');
        add(rbox([0, 3.35, -0.05], [0.22, 0.2, 0.24], 0.04), 'steeldark', [-0.27, 3.1, -0.32, 0.27, 3.6, 0.27]);
        cap([0.05, 0.0, 0.25], [0.05, -0.85, 0.5], 0.05, 0.04, 'steeldark');
        break;
      }
      case 'rod': {
        haft(-1.2, 6.4, 0.11, 'wood');
        for (const y of [1.6, 3.4, 5.0]) add(cylY(0, 0, y - 0.05, y + 0.05, 0.14), 'steeldark', null);
        cap([0, 6.4, 0], [-0.9, 2.0, -0.4], 0.012, 0.012, 'bone');
        add(sphere([-0.9, 1.92, -0.4], 0.17), 'redwhite', [-1.1, 1.7, -0.6, -0.7, 2.1, -0.2]);
        break;
      }
      case 'lantern': {
        // кулак держит дужку, фонарь — над рукой
        add(cylY(0, 0, -0.55, 0.55, 0.11), 'steeldark', [-0.12, -0.56, -0.12, 0.12, 0.56, 0.12]);
        cap([0, 0.5, 0], [0, 0.95, 0], 0.06, 0.06, 'steeldark');
        add(rbox([0, 1.0, 0], [0.5, 0.08, 0.5], 0.04), 'steeldark', [-0.55, 0.9, -0.55, 0.55, 1.1, 0.55]);
        add(rbox([0, 2.55, 0], [0.42, 0.1, 0.42], 0.04), 'steeldark', [-0.48, 2.42, -0.48, 0.48, 2.68, 0.48]);
        add(rbox([0, 2.8, 0], [0.22, 0.18, 0.22], 0.06), 'steeldark', [-0.3, 2.6, -0.3, 0.3, 3.0, 0.3]);
        for (const [x, z] of [[0.42, 0.42], [-0.42, 0.42], [0.42, -0.42], [-0.42, -0.42]]) cap([x, 1.05, z], [x, 2.5, z], 0.06, 0.06, 'steeldark');
        add(rbox([0, 1.78, 0], [0.36, 0.7, 0.36], 0.05), 'lampglass', [-0.4, 1.05, -0.4, 0.4, 2.5, 0.4]);
        break;
      }
      case 'candle': add(cylY(0, 0, -0.7, 1.55, 0.2), 'lace', [-0.21, -0.71, -0.21, 0.21, 1.56, 0.21]); cap([0, 1.55, 0], [0, 1.72, 0], 0.025, 0.02, 'wooddark'); break;
      case 'potion': {
        add(capsule([0, 0.2, 0], [0, 0.95, 0], 0.4, 0.4), 'liquid', [-0.45, -0.25, -0.45, 0.45, 1.4, 0.45]);
        add(cylY(0, 0, 1.2, 1.75, 0.13), 'glass', [-0.14, 1.15, -0.14, 0.14, 1.76, 0.14]);
        add(cylY(0, 0, 1.7, 1.95, 0.16), 'cork', [-0.17, 1.68, -0.17, 0.17, 1.96, 0.17]);
        add(sphere([0.16, 1.12, 0.26], 0.09), 'glass', null);
        break;
      }
      case 'book': {
        add(rbox([-0.75, 0.9, -0.05], [0.8, 1.05, 0.17], 0.05), 'tome', [-1.6, -0.2, -0.25, 0.1, 2.0, 0.15]);
        add(rbox([-0.8, 0.9, -0.05], [0.79, 0.98, 0.13], 0.02), 'parch', [-1.62, -0.1, -0.2, 0.0, 1.9, 0.1]);
        add(octa([-0.75, 0.95, 0.13], 0.26, 1.2), 'gold', [-1.05, 0.6, 0.0, -0.45, 1.3, 0.3]);
        break;
      }
      case 'scroll': {
        add(cylY(0, 0, -0.85, 1.85, 0.27), 'parch', [-0.28, -0.86, -0.28, 0.28, 1.86, 0.28]);
        for (const y of [-0.85, 1.85]) add(cylY(0, 0, y - 0.06, y + 0.06, 0.31), 'parch', null);
        add(cylY(0, 0, 0.95, 1.08, 0.29), 'gem', null);
        break;
      }
      case 'pouch': {
        add(cylY(0, 0, -0.5, 0.65, 0.18), 'burlap', [-0.19, -0.51, -0.19, 0.19, 0.66, 0.19]);
        add(cylY(0, 0, 0.58, 0.72, 0.23), 'strap', null);
        add(sphere([0, 1.4, 0.05], 0.72), 'burlap', [-0.75, 0.65, -0.7, 0.75, 2.15, 0.8]);
        add(sphere([0.12, 0.78, 0.0], 0.3), 'burlap', null);
        break;
      }
      case 'key': {
        add(cylY(0, 0, -0.5, 1.0, 0.08), 'steeldark', [-0.09, -0.51, -0.09, 0.09, 1.01, 0.09]);
        for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; add(sphere([Math.cos(a) * 0.3, 1.32 + Math.sin(a) * 0.3, 0], 0.075), 'gold', null); }
        add(cylY(0, 0, 1.6, 3.2, 0.075), 'gold', [-0.08, 1.6, -0.08, 0.08, 3.21, 0.08]);
        add(rbox([0.17, 2.95, 0], [0.16, 0.22, 0.05], 0.02), 'gold', [0, 2.7, -0.06, 0.34, 3.2, 0.06]);
        break;
      }
      case 'compass': {
        add(cylY(0, 0, -0.5, 0.75, 0.1), 'gold', null);
        add(capsule([0, 1.3, -0.08], [0, 1.3, 0.08], 0.55, 0.55), 'gold', [-0.65, 0.65, -0.65, 0.65, 1.95, 0.65]);
        add(capsule([0, 1.3, 0.06], [0, 1.3, 0.12], 0.45, 0.45), 'parch', null);
        add(capsule([0, 1.06, 0.2], [0, 1.54, 0.2], 0.05, 0.02), 'gem', null);
        add(sphere([0, 1.3, 0.22], 0.06), 'steeldark', null);
        break;
      }
      case 'herbs': {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6 - 0.5) * 1.1, top = [Math.sin(a) * 0.55, 2.0 + Math.cos(i * 1.7) * 0.25, -0.1 + Math.cos(a * 3) * 0.15];
          cap([Math.sin(a) * 0.06, -0.75, 0], top, 0.05, 0.035, 'herb');
          for (let k = 0; k < 5; k++) { const t = 0.55 + k * 0.1; add(sphere([top[0] * t, -0.75 + (top[1] + 0.75) * t, top[2] * t], 0.1 - k * 0.008), 'flower', null); }
        }
        break;
      }
      case 'bread': add(capsule([0, -0.6, 0.05], [0.1, 1.55, -0.08], 0.36, 0.32), 'bread', [-0.45, -1.0, -0.45, 0.5, 1.95, 0.45]); for (let k = 0; k < 3; k++) cap([0.3, 0.75 + k * 0.3, 0.14], [0.2, 0.95 + k * 0.3, 0.28], 0.04, 0.04, 'cork'); break;
      case 'mug': {
        add(cylY(0, 0, -0.45, 0.45, 0.1), 'wood', null);
        cap([0, 0.42, 0], [-0.62, 0.48, 0], 0.09, 0.09, 'wood'); cap([0, -0.42, 0], [-0.62, -0.45, 0], 0.09, 0.09, 'wood');
        add(cylY(-1.2, 0, -0.8, 0.75, 0.62), 'wood', [-1.85, -0.81, -0.63, -0.55, 0.76, 0.63]);
        for (const y of [-0.55, 0.5]) add(cylY(-1.2, 0, y - 0.06, y + 0.06, 0.65), 'steeldark', null);
        add(cylY(-1.2, 0, 0.72, 0.9, 0.58), 'lace', null);
        break;
      }
      case 'horn': {
        const hp = [[0, -0.8, 0], [0, 0.2, 0], [0.12, 1.1, 0], [0.5, 1.85, 0], [1.1, 2.35, 0], [1.8, 2.55, 0]];
        for (let i = 0; i < hp.length - 1; i++) cap(hp[i], hp[i + 1], 0.16 + i * 0.07, 0.16 + (i + 1) * 0.07, 'bone');
        for (const i of [1, 3]) add(sphere(hp[i], 0.2 + i * 0.07), 'gold', null);
        add(cylY(0, 0, -0.95, -0.75, 0.13), 'gold', null);
        break;
      }
      case 'shield': {
        // круглый щит: доски с щелями, железный обод на заклёпках, умбон с фланцем, кожаная оковка по краю
        const c = [0.3, 0.35, 1.05];
        add(cylZ(c[0], c[1], c[2] - 0.08, c[2] + 0.08, 1.55), 'wood', [c[0] - 1.6, c[1] - 1.6, c[2] - 0.12, c[0] + 1.6, c[1] + 1.6, c[2] + 0.12]);
        for (const dx of [-0.95, -0.38, 0.19, 0.76]) { const h = Math.sqrt(Math.max(0, 1.5 * 1.5 - dx * dx)); cap([c[0] + dx, c[1] - h, c[2] + 0.085], [c[0] + dx, c[1] + h, c[2] + 0.085], 0.02, 0.02, 'wooddark'); }
        add(ringN([c[0], c[1], c[2]], [0, 0, 1], 1.56, 0.1), 'steeldark', [c[0] - 1.7, c[1] - 1.7, c[2] - 0.12, c[0] + 1.7, c[1] + 1.7, c[2] + 0.12]);
        for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; add(sphere([c[0] + Math.cos(a) * 1.42, c[1] + Math.sin(a) * 1.42, c[2] + 0.09], 0.055), 'steel', null); }
        add(cylZ(c[0], c[1], c[2] + 0.06, c[2] + 0.14, 0.55), 'steeldark', [c[0] - 0.57, c[1] - 0.57, c[2] + 0.04, c[0] + 0.57, c[1] + 0.57, c[2] + 0.16]);
        add(sphere([c[0], c[1], c[2] + 0.08], 0.42), 'steel', [c[0] - 0.44, c[1] - 0.44, c[2] - 0.2, c[0] + 0.44, c[1] + 0.44, c[2] + 0.52]);
        for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; add(sphere([c[0] + Math.cos(a) * 0.49, c[1] + Math.sin(a) * 0.49, c[2] + 0.15], 0.045), 'steel', null); }
        break;
      }
      case 'small': add(rbox([0, 0.6, 0], [0.32, 0.5, 0.26], 0.08), 'burlap', null); break;
      case 'sling': cap([0, 0.6, 0], [-0.25, -2.2, 0.3], 0.06, 0.06, 'strap'); add(sphere([-0.28, -2.4, 0.32], 0.25), 'bracer', null); break;
      case 'pick': {
        // кирка: изогнутые клювы — острый и плоский, проушина с клином, лангеты
        haft(-1.25, 3.5, 0.2);
        add(wrapY(-1.0, 0.6, 0.205, 0.035, 0.18, 0.3), 'strap', null);
        const L = arc(0, 2.4, 1.4, 1.3, Math.PI * 0.9, Math.PI * 0.55, 8), R = arc(0, 2.4, 1.4, 1.3, Math.PI * 0.1, Math.PI * 0.45, 8);
        for (let i = 0; i < 8; i++) { const t = i / 8; cap([L[i][0], L[i][1], 0], [L[i + 1][0], L[i + 1][1], 0], 0.18 - t * 0.15, 0.18 - (t + 0.125) * 0.15, 'steeldark'); cap([R[i][0], R[i][1], 0], [R[i + 1][0], R[i + 1][1], 0], 0.18 - t * 0.07, 0.18 - (t + 0.125) * 0.07, 'steeldark'); }
        add(rbox([0, 3.68, 0], [0.26, 0.26, 0.26], 0.06), 'steeldark', null);
        add(sphere([0, 3.95, 0], 0.08), 'wood', null);
        for (const z of [-0.2, 0.2]) cap([0, 2.7, z], [0, 3.4, z], 0.04, 0.04, 'steeldark');
        break;
      }
      case 'shovel': {
        // лопата: тулья с заклёпками, штык с наступом и ребром, ручка-перекладина
        haft(-1.0, 3.2, 0.17);
        add(capsule([0, 2.9, 0], [0, 3.4, 0], 0.17, 0.23), 'steeldark', null);
        for (const y of [3.0, 3.25]) add(sphere([0, y, 0.2], 0.04), 'steel', null);
        const sp = plate([[-0.52, 3.35], [0.52, 3.35], [0.52, 4.2], [0.25, 4.55], [0, 4.62], [-0.25, 4.55], [-0.52, 4.2]], 0.05, 0.25, 0.012, [0.08, 3.4, 4.3, -0.03]);
        add((x, y, z) => sp(x, y, z - Math.pow(x / 0.55, 2) * 0.08), 'steeldark', [-0.56, 3.3, -0.15, 0.56, 4.66, 0.15]);
        cap([-0.52, 3.37, 0], [0.52, 3.37, 0], 0.05, 0.05, 'steel');
        cap([-0.4, -1.25, 0], [0.4, -1.25, 0], 0.12, 0.12, 'wood');
        for (const s of [-1, 1]) cap([s * 0.05, -1.0, 0], [s * 0.38, -1.22, 0], 0.08, 0.08, 'wood');
        break;
      }
      case 'torch': {
        // факел: палка, промасленная тряпка в несколько слоёв, перевязь бечёвкой, обугленная верхушка
        haft(-1.2, 2.5, 0.17, 'wood');
        add(capsule([0, 2.15, 0], [0, 2.75, 0], 0.27, 0.3), 'rag', [-0.33, 1.85, -0.33, 0.33, 3.08, 0.33]);
        add(wrapY(2.1, 2.7, 0.29, 0.04, 0.17, -0.5), 'rag', [-0.36, 2.0, -0.36, 0.36, 2.85, 0.36]);
        for (const y of [2.08, 2.55]) add(ringY([0, y, 0], 0.3, 0.03), 'hemp', null);
        add(capsule([0, 2.8, 0], [0, 2.95, 0], 0.27, 0.2), 'wooddark', [-0.3, 2.5, -0.3, 0.3, 3.2, 0.3]);
        break;
      }
    }
  }

  // ============================================================
  // Отрисовка объёма: лучи, свет, тени — по кусочку за кадр
  // ============================================================
  const L1 = (() => { const v = [-0.55, 0.72, 0.48], l = Math.hypot(...v); return v.map((x) => x / l); })();  // тёплый ключевой свет
  const L2 = (() => { const v = [0.65, -0.35, 0.45], l = Math.hypot(...v); return v.map((x) => x / l); })();  // холодный подсвет
  const L3 = (() => { const v = [0.85, 0.25, -0.5], l = Math.hypot(...v); return v.map((x) => x / l); })();   // контровой край
  function rotMat(rx, ry, rz) {
    const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
    // вид = Rz * Rx * Ry (модель → вид)
    const Ry = [cy, 0, sy, 0, 1, 0, -sy, 0, cy], Rx = [1, 0, 0, 0, cx, -sx, 0, sx, cx], Rz = [cz, -sz, 0, sz, cz, 0, 0, 0, 1];
    const m = (A, B) => { const o = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]); return o; };
    return m(Rz, m(Rx, Ry));
  }
  // задание на рисунок: модель → буферы (свет, материал, часть, глубина)
  function makeJob(parts, opt) {
    const M = rotMat(opt.rx, opt.ry, opt.rz), Mi = [M[0], M[3], M[6], M[1], M[4], M[7], M[2], M[5], M[8]];
    const pv = opt.pivot || [0, 0, 0];
    const toView = (p) => { const x = p[0] - pv[0], y = p[1] - pv[1], z = p[2] - pv[2]; return [M[0] * x + M[1] * y + M[2] * z, M[3] * x + M[4] * y + M[5] * z, M[6] * x + M[7] * y + M[8] * z]; };
    // рамки частей в виде
    let vb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (const p of parts) {
      if (!p.box) { p.vbox = null; continue; }
      const b = p.box, vbx = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
      for (let k = 0; k < 8; k++) { const c = toView([b[k & 1 ? 3 : 0], b[k & 2 ? 4 : 1], b[k & 4 ? 5 : 2]]); for (let i = 0; i < 3; i++) { vbx[i] = Math.min(vbx[i], c[i]); vbx[i + 3] = Math.max(vbx[i + 3], c[i]); } }
      p.vbox = vbx;
      for (let i = 0; i < 3; i++) { vb[i] = Math.min(vb[i], vbx[i]); vb[i + 3] = Math.max(vb[i + 3], vbx[i + 3]); }
    }
    // части без рамки — рамка из соседей (мелочь: шипы, сучки)
    for (const p of parts) if (!p.vbox) p.vbox = vb.slice();
    const S = opt.ss, ppu = opt.ppu * S;
    // кадр: рука по низу может уходить за край
    const x0 = vb[0] - 0.1, x1 = vb[3] + 0.1, y0 = Math.max(vb[1], opt.cutY == null ? -1e9 : opt.cutY) - 0.1, y1 = vb[4] + 0.1;
    const W = Math.ceil((x1 - x0) * ppu), H = Math.ceil((y1 - y0) * ppu);
    return { parts, M, Mi, pv, x0, y0, x1, y1, W, H, S, ppu, row: 0, lit: new Float32Array(W * H), mat: new Int16Array(W * H).fill(-1), pid: new Int16Array(W * H).fill(-1), dep: new Float32Array(W * H), nrm: new Float32Array(W * H * 3) };
  }
  function sceneSD(job, cand, vx, vy, vz, want) {
    const Mi = job.Mi, pv = job.pv;
    const x = Mi[0] * vx + Mi[1] * vy + Mi[2] * vz + pv[0], y = Mi[3] * vx + Mi[4] * vy + Mi[5] * vz + pv[1], z = Mi[6] * vx + Mi[7] * vy + Mi[8] * vz + pv[2];
    let best = 1e9, bp = null, hand = 1e9, hp = null, bestHandPart = 1e9;
    for (const p of cand) {
      const d = p.f(x, y, z);
      if (p.g === 'hand') { if (d < bestHandPart) { bestHandPart = d; hp = p; } hand = hand === 1e9 ? d : smin(hand, d, 0.05); }
      else if (d < best) { best = d; bp = p; }
    }
    if (hand < best) { best = hand; bp = hp; }
    if (want) want.p = bp;
    return best;
  }
  // часть работы: несколько строк за раз
  function runJob(job, until) {
    const { W, H, ppu, x0, y1, parts } = job;
    const out = { p: null };
    while (job.row < H) {
      const j = job.row++;
      const vy = y1 - (j + 0.5) / ppu;
      for (let i = 0; i < W; i++) {
        const vx = x0 + (i + 0.5) / ppu;
        const cand = [];
        let z1 = -1e9, z0 = 1e9;
        for (const p of parts) { const b = p.vbox; if (vx < b[0] - 0.05 || vx > b[3] + 0.05 || vy < b[1] - 0.05 || vy > b[4] + 0.05) continue; cand.push(p); z1 = Math.max(z1, b[5]); z0 = Math.min(z0, b[2]); }
        if (!cand.length) continue;
        let z = z1 + 0.05, hit = false;
        for (let s = 0; s < 90 && z > z0 - 0.05; s++) {
          const d = sceneSD(job, cand, vx, vy, z, null);
          if (d < 0.004) { hit = true; break; }
          z -= Math.max(d * 0.9, 0.004);
        }
        if (!hit) continue;
        const k = j * W + i;
        sceneSD(job, cand, vx, vy, z, out);
        const p = out.p;
        // нормаль
        const e = 0.008;
        const nx = sceneSD(job, cand, vx + e, vy, z, null) - sceneSD(job, cand, vx - e, vy, z, null);
        const ny = sceneSD(job, cand, vx, vy + e, z, null) - sceneSD(job, cand, vx, vy - e, z, null);
        const nz = sceneSD(job, cand, vx, vy, z + e, null) - sceneSD(job, cand, vx, vy, z - e, null);
        const nl = Math.hypot(nx, ny, nz) || 1;
        const n = [nx / nl, ny / nl, nz / nl];
        // затенение во впадинах
        let ao = 0;
        for (let q = 1; q <= 3; q++) { const h = q * 0.07; ao += (h - sceneSD(job, cand, vx + n[0] * h, vy + n[1] * h, z + n[2] * h, null)) / h; }
        ao = clamp(1 - ao * 0.22, 0.25, 1);
        // тень от себя: большой палец на пальцах, гарда на кулаке
        let sh = 1, t = 0.04;
        // тень бросают только части, мимо которых проходит луч к свету
        const sx0 = vx + L1[0] * 1.6, sy1 = vy + L1[1] * 1.6, sz1 = z + L1[2] * 1.6, shc = [];
        for (const q of parts) { const b = q.vbox; if (b[3] < sx0 - 0.05 || b[0] > vx + 0.05 || b[4] < vy - 0.05 || b[1] > sy1 + 0.05 || b[5] < z - 0.05 || b[2] > sz1 + 0.05) continue; shc.push(q); }
        for (let q = 0; q < 14 && t < 1.6 && shc.length; q++) { const d = sceneSD(job, shc, vx + L1[0] * t, vy + L1[1] * t, z + L1[2] * t, null); sh = Math.min(sh, clamp(10 * d / t, 0, 1)); if (sh < 0.05) break; t += Math.max(0.03, d); }
        const metal = METAL.has(p.mat);
        let I;
        const dif = Math.max(0, n[0] * L1[0] + n[1] * L1[1] + n[2] * L1[2]);
        const fil = Math.max(0, n[0] * L2[0] + n[1] * L2[1] + n[2] * L2[2]);
        const rim = Math.pow(Math.max(0, n[0] * L3[0] + n[1] * L3[1] + n[2] * L3[2]), 2) * (1 - Math.max(0, n[2]) * 0.6);
        if (metal) {
          // металл: отражает небо (светлее сверху) и даёт острый блик
          const rx = 2 * n[2] * n[0], ry = 2 * n[2] * n[1], rz = 2 * n[2] * n[2] - 1; // отражение взгляда (0,0,-1)
          const env = clamp(0.5 - rx * 1.7 + ry * 0.6, 0, 1);
          const spec = Math.pow(Math.max(0, rx * L1[0] + ry * L1[1] + rz * L1[2]), 24) * sh;
          I = 0.26 * ao + 0.62 * dif * (0.4 + 0.6 * sh) + 0.22 * env + 0.9 * spec + 0.25 * rim;
        } else {
          I = 0.24 * ao + 0.72 * dif * (0.35 + 0.65 * sh) * (0.7 + 0.3 * ao) + 0.16 * fil * ao + 0.4 * rim * ao;
        }
        job.lit[k] = I;
        job.mat[k] = matIdx(p.mat);
        job.pid[k] = p.id;
        job.dep[k] = z;
        // узоры по месту: ремешки наруча, обмотка рукояти, складки рукава, кольца кольчуги, стёжка, мех, волоски
        if (p.pat || p.mat === 'wrap') {
          const Mi = job.Mi, pv = job.pv;
          const mx = Mi[0] * vx + Mi[1] * vy + Mi[2] * z + pv[0], my = Mi[3] * vx + Mi[4] * vy + Mi[5] * z + pv[1], mz = Mi[6] * vx + Mi[7] * vy + Mi[8] * z + pv[2];
          if (p.mat === 'wrap') { const band = (my * 3.2 + Math.atan2(mz, mx) * 0.32) % 1; if (Math.abs(band) < 0.18 || Math.abs(band) > 0.82) job.lit[k] *= 0.6; }
          else if (p.axis) {
            const [A0, A1] = p.axis, dx = A1[0] - A0[0], dy = A1[1] - A0[1], dz = A1[2] - A0[2], LL = dx * dx + dy * dy + dz * dz;
            const tt = ((mx - A0[0]) * dx + (my - A0[1]) * dy + (mz - A0[2]) * dz) / LL;
            const cx = mx - A0[0] - dx * tt, cy = my - A0[1] - dy * tt, cz = mz - A0[2] - dz * tt;
            const ang = Math.atan2(cy, cx * 0.7 + cz * 0.7);
            const n1 = Math.sin(tt * 61 + ang * 3) * 0.5 + Math.sin(tt * 23 - ang * 5) * 0.5;
            switch (p.pat) {
              case 'bracer':
                if (Math.abs((tt - 0.12) * 9 % 1 - 0.5) < 0.12) { job.mat[k] = MATS.indexOf('strap'); job.lit[k] *= 0.9; }
                else if (Math.abs((tt - 0.12) * 9 % 1 - 0.5) < 0.2 && Math.abs(ang - 0.6) < 0.25) job.lit[k] += 0.35; // пряжка
                break;
              case 'cloth': job.lit[k] *= 0.9 + 0.12 * Math.sin(tt * 26 + Math.sin(ang * 2) * 1.5) + 0.04 * n1; if (p.torn && Math.sin(tt * 70 + ang * 9) > 0.93) job.lit[k] *= 0.55; break;
              case 'cuff': job.lit[k] *= 0.95 + 0.08 * Math.sin(ang * 11); break;
              case 'quilt': { const a = (tt * 14 + ang * 1.2) % 1, b = (tt * 14 - ang * 1.2) % 1; if (Math.abs(a) < 0.08 || Math.abs(b) < 0.08) job.lit[k] *= 0.72; break; }
              case 'mail': { const ring = Math.abs(Math.sin(tt * 160) * Math.sin(ang * 22)); job.lit[k] *= 0.7 + ring * 0.5; break; }
              case 'plate': if (Math.abs((tt * 6) % 1 - 0.5) < 0.06) job.lit[k] *= 0.6; break;
              case 'fur': job.lit[k] *= 0.8 + 0.3 * Math.abs(Math.sin(tt * 90 + ang * 13 + Math.sin(ang * 31) * 2)); break;
              case 'hair': if (tt > 0.05 && Math.sin(tt * 140 + ang * 37) > 0.92 && Math.sin(ang * 3) > -0.3) job.lit[k] *= 0.7; break;
            }
          }
        }
        if (p.mat === 'wood' || p.mat === 'wooddark') { const Mi = job.Mi; const my = Mi[3] * vx + Mi[4] * vy + Mi[5] * z; job.lit[k] *= 0.9 + 0.12 * Math.sin(my * 9 + Math.sin(vx * 13) * 2); }
      }
      if (performance.now() > until) return false;
    }
    return true;
  }
  const matIdx = (m) => { let i = MATS.indexOf(m); if (i < 0) { MATS.push(m); i = MATS.length - 1; } return i; };
  const MATS = ['knuckle', 'nail', 'cuff', 'sleeve', 'lace', 'liquid', 'mail', 'fur', 'glass', 'parch', 'tome', 'bread', 'herb', 'flower', 'burlap', 'cork', 'ember', 'lampglass', 'redwhite', 'firecrystal', 'icecrystal', 'stormcrystal', 'holycrystal', 'skin', 'glove', 'wool', 'gauntlet', 'bracer', 'strap', 'wrap', 'wood', 'wooddark', 'bone', 'rag', 'steel', 'steeldark', 'gold', 'dawn', 'spite', 'gem', 'crystal', 'nightcrystal', 'sun'];

  // ============================================================
  // Из объёма — в пиксель-арт: палитра, обводка, складки
  // ============================================================
  const B2 = [[0, 0.5], [0.75, 0.25]];
  function pixelize(job, P) {
    const S = job.S, W = Math.floor(job.W / S), H = Math.floor(job.H / S);
    const n = W * H;
    const lit = new Float32Array(n), mat = new Int16Array(n).fill(-1), pid = new Int16Array(n).fill(-1), dep = new Float32Array(n);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      let c = 0, sum = 0, dz = -1e9; const votes = {};
      for (let b = 0; b < S; b++) for (let a = 0; a < S; a++) {
        const k = (j * S + b) * job.W + i * S + a;
        if (job.mat[k] < 0) continue;
        c++; sum += job.lit[k]; dz = Math.max(dz, job.dep[k]);
        const v = job.mat[k] * 1000 + job.pid[k]; votes[v] = (votes[v] || 0) + 1;
      }
      if (c * 2 < S * S) continue;
      const k = j * W + i;
      let bv = -1, bc = 0; for (const v in votes) if (votes[v] > bc) { bc = votes[v]; bv = +v; }
      lit[k] = sum / c; mat[k] = Math.floor(bv / 1000); pid[k] = bv % 1000; dep[k] = dz;
    }
    const cv = document.createElement('canvas'), em = document.createElement('canvas');
    cv.width = em.width = W; cv.height = em.height = H;
    const ia = cv.getContext('2d').createImageData(W, H), ib = em.getContext('2d').createImageData(W, H);
    const on = (i, j) => i >= 0 && j >= 0 && i < W && j < H && mat[j * W + i] >= 0;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i;
      if (mat[k] < 0) continue;
      const mname = MATS[mat[k]], R = rampOf(mname, job.look), N = R.length;
      let idx = Math.round(clamp(lit[k], 0, 1.05) / 1.05 * (N - 1) + (B2[j & 1][i & 1] - 0.375) * 0.45);
      idx = clamp(idx, 0, N - 1);
      // складка: сосед — другая часть и ближе к глазу → тёмная линия по шву
      let crease = false;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ii = i + di, jj = j + dj;
        if (!on(ii, jj)) continue;
        const kk = jj * W + ii;
        if (pid[kk] !== pid[k] && dep[kk] > dep[k] + 0.06) { crease = true; break; }
      }
      let col = R[idx];
      // обводка силуэта: тёмный цвет того же материала
      const edge = !on(i - 1, j) || !on(i + 1, j) || !on(i, j - 1) || !on(i, j + 1);
      if (edge) col = mixc(R[0], [10, 6, 10], 0.45);
      else if (crease) col = mixc(R[0], R[1], 0.4);
      if (UI.HAND_DEBUG) { const hh = (pid[k] * 0.618) % 1; col = hsl2rgb([hh, 0.7, 0.25 + 0.5 * clamp(lit[k], 0, 1)]); }
      const t = EMISSIVE.has(mname) && !edge ? ib : ia;
      const q = k * 4;
      t.data[q] = col[0]; t.data[q + 1] = col[1]; t.data[q + 2] = col[2]; t.data[q + 3] = 255;
    }
    cv.getContext('2d').putImageData(ia, 0, 0); em.getContext('2d').putImageData(ib, 0, 0);
    // где на картинке точка хвата (центр рукояти) и верх оружия
    const pvx = Math.round((0 - job.x0) * job.ppu / S), pvy = Math.round((job.y1 - 0) * job.ppu / S);
    const sp = (q) => q && [Math.round((q[0] - job.x0) * job.ppu / S), Math.round((job.y1 - q[1]) * job.ppu / S)];
    return { cv, em, w: W, h: H, px: pvx, py: pvy, top: sp(job.topPt), wrist: sp(job.wristPt), grip: sp(job.gripPt) };
  }

  // ============================================================
  // Что в руке
  // ============================================================
  // вещи, что держат по-своему (своя модель — в UNIQ)
  const ID_KIND = { wand: 'wand', a_wyrmfang: 'dagger', a_tourney: 'spear', lute: 'lute', flute: 'flute', rope: 'rope', mortar: 'mortar', flint: 'flint', bedroll: 'bedroll', lockpick: 'lockpick', boat: 'oar', a_mirrorshield: 'shield', basilisk_shield: 'shield', a_voidlantern: 'lantern', lantern_crystal: 'lantern', paper_lantern: 'lantern', house_plan: 'scroll', hatchet: 'axe', cleaver: 'knife', rondel: 'dagger', falchion: 'sword', saber: 'sword', rapier: 'sword', claymore: 'longsword', halberd: 'spear', glaive: 'spear', morningstar: 'mace', war_pick: 'pick', quarterstaff: 'staff', longbow: 'bow' };
  function weaponKind(it) {
    if (!it) return 'fist';
    const b = it.b || '';
    if (ID_KIND[b]) return ID_KIND[b];
    if (/knife/.test(b)) return 'knife';
    if (/dagger|whisper/.test(b)) return 'dagger';
    if (/longsword|spite/.test(b)) return 'longsword';
    if (/sword|blade/.test(b)) return 'sword';
    if (/waraxe/.test(b)) return 'waraxe';
    if (/pickaxe/.test(b)) return 'pick';
    if (/axe/.test(b)) return 'axe';
    if (/warhammer|old_hammer/.test(b)) return 'hammer';
    if (/mace|dragonbone/.test(b)) return 'mace';
    if (/flail/.test(b)) return 'flail';
    if (/club/.test(b)) return 'club';
    if (/trident/.test(b)) return 'trident';
    if (/spear/.test(b)) return 'spear';
    if (/staff/.test(b)) return 'staff';
    if (/scythe/.test(b)) return 'scythe';
    if (/sickle/.test(b)) return 'sickle';
    if (/crossbow/.test(b)) return 'crossbow';
    if (/bow/.test(b)) return 'bow';
    if (/sling/.test(b)) return 'sling';
    if (/shovel/.test(b)) return 'shovel';
    const d = D.items[b] || {};
    if (d.dmg) return 'sword';
    // не оружие — то, что держишь: фонарь, щит, зелье, книга, ключ, хлеб…
    if (b === 'lantern') return 'lantern';
    if (b === 'shield') return 'shield';
    if (b === 'rod') return 'rod';
    if (b === 'candle') return 'candle';
    if (b === 'torch') return 'torch';
    if (d.t === 'potion' || /bottle|holy_water/.test(b)) return 'potion';
    if (d.t === 'book' || /book/.test(b)) return 'book';
    if (/letter|page|map_scrap|note/.test(b)) return 'scroll';
    if (/key/.test(b)) return 'key';
    if (/compass|clock/.test(b)) return 'compass';
    if (d.herb || /mushrooms|berries|flower/.test(b)) return 'herbs';
    if (/mug|cup|vessel/.test(b)) return 'mug';
    if (/horn/.test(b)) return 'horn';
    if (d.t === 'food') return 'bread';
    if (/waterskin|powder|seed|pouch|purse/.test(b)) return 'pouch';
    return 'small';
  }
  // цвет зелья по его сути
  const LIQ = { p_heal: '#c02030', p_spirit: '#3050d0', p_antidote: '#40a040', p_night: '#5030a0', p_breath: '#30a0c0', p_str: '#d06020', p_warm: '#e08030', p_sleep: '#9070c0', p_fire: '#ff6020', p_acid: '#80d020', holy_water: '#a0c8ff', soul_bottle: '#80ffe0', empty_bottle: '#a8c0c8' };
  function gloveMat(P) {
    const g = P.eq && P.eq.hands;
    if (!g) return null;
    if (/gauntlet/.test(g.b)) return 'gauntlet';
    if (/mitten/.test(g.b)) return 'wool';
    return 'glove';
  }
  // позы: покой и удар (удар — свой рисунок: рука повёрнута у запястья)
  // Удар — поворот кисти в запястье (рука с наручем остаётся на месте): замах назад, потом рубящий взмах влево
  const POSE = {
    idle: { rx: 0.6, ry: 0.95, rz: 0.2 },
    wind: { rx: 0.6, ry: 0.95, rz: 0.2, wrist: -0.45 },
    swing: { rx: 0.6, ry: 0.95, rz: 0.2, wrist: 1.05 },
  };
  // повернуть кисть с оружием вокруг оси взгляда через запястье
  function bendWrist(parts, po) {
    const M = rotMat(po.rx, po.ry, po.rz), a = [M[6], M[7], M[8]], W = WRIST;
    const rot = (v, ang) => { const c = Math.cos(ang), s = Math.sin(ang), d = a[0] * v[0] + a[1] * v[1] + a[2] * v[2]; const cx = a[1] * v[2] - a[2] * v[1], cy = a[2] * v[0] - a[0] * v[2], cz = a[0] * v[1] - a[1] * v[0]; return [v[0] * c + cx * s + a[0] * d * (1 - c), v[1] * c + cy * s + a[1] * d * (1 - c), v[2] * c + cz * s + a[2] * d * (1 - c)]; };
    for (const p of parts) {
      if (p.g === 'arm') continue;
      const f = p.f;
      p.f = (x, y, z) => { const q = rot([x - W[0], y - W[1], z - W[2]], -po.wrist); return f(q[0] + W[0], q[1] + W[1], q[2] + W[2]); };
      if (p.box) {
        const b = p.box, nb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
        for (let k = 0; k < 8; k++) { const q = rot([b[k & 1 ? 3 : 0] - W[0], b[k & 2 ? 4 : 1] - W[1], b[k & 4 ? 5 : 2] - W[2]], po.wrist); for (let i = 0; i < 3; i++) { nb[i] = Math.min(nb[i], q[i] + W[i]); nb[i + 3] = Math.max(nb[i + 3], q[i] + W[i]); } }
        p.box = nb;
      }
    }
  }

  // ============================================================
  // Кэш рисунков и задания «в фоне»
  // ============================================================
  const done = new Map(), jobs = new Map();
  function want(key, build, keep) {
    keep.add(key);
    const d = done.get(key);
    if (d) return d;
    if (!jobs.has(key)) jobs.set(key, build());
    return null;
  }
  function pump(budget, keep) {
    for (const key of [...jobs.keys()]) if (!keep.has(key)) jobs.delete(key); // сменил оружие — старое не дорисовываем
    const until = performance.now() + budget;
    for (const [key, j] of jobs) {
      if (runJob(j.job, until)) { done.set(key, pixelize(j.job, j.P)); jobs.delete(key); if (done.size > 24) done.delete(done.keys().next().value); }
      if (performance.now() > until) break;
    }
  }
  // где у оружия верх (для пламени факела и следа удара)
  const TIP = { hand: 1.4, crossbow: 4.2, rod: 6.4, lantern: 2.9, candle: 1.72, potion: 2.6, book: 2.0, scroll: 1.9, pouch: 2.1, key: 3.2, compass: 1.85, herbs: 2.3, bread: 2.2, mug: 0.9, horn: 2.6, shield: 1.9, small: 1.1, fist: 0.8, knife: 2.85, dagger: 3.75, sword: 5.75, longsword: 6.55, axe: 4.5, waraxe: 4.5, hammer: 3.7, mace: 4.45, club: 3.9, flail: 1.9, spear: 7.95, trident: 7.5, staff: 6.3, sickle: 2.2, scythe: 5.8, bow: 3, crossbow: 3, sling: 0.6, pick: 3.7, shovel: 4.6, torch: 2.95, wand: 3.3, lute: 4.6, flute: 3.2, rope: 2.2, mortar: 1.5, flint: 1.4, bedroll: 2.1, lockpick: 2.6, oar: 5.7 };
  // у отдельных вещей верх — свой
  const TIPB = { shortsword: 4.6, heir_sword: 4.6, a_dawnblade: 6.0, a_starblade: 5.8, a_wyrmfang: 3.9, a_whisper: 4.1, a_tourney: 7.7, a_moonsickle: 2.3, a_sunspear: 8.1, a_dragonbone: 4.2, warhammer: 3.8, old_hammer: 3.0, a_tidetrident: 7.5, paper_lantern: 2.9, hatchet: 3.0, cleaver: 2.75, rondel: 4.0, falchion: 5.2, saber: 5.3, rapier: 7.0, claymore: 6.85, halberd: 8.2, glaive: 8.0, morningstar: 4.5, war_pick: 4.1, quarterstaff: 4.1, longbow: 3.9 };
  const tipOf = (kind, b) => TIPB[b] || TIP[kind] || 1.2;
  // эффекты вещей в руке: m — как летят искры (rise — вверх, fall — капают, orbit — вокруг верха,
  // twinkle — мерцают по клинку, swirl — кружат вдоль, burst — снопом, glint — редкий блик);
  // c — цвет (больше 1 — ярче), n — сколько, y0…y1 — откуда (вдоль вещи), r — в стороны, lt — свет [r, g, b, сила]
  const ITEM_FX = {
    a_dawnblade: { m: 'rise', c: [1.7, 1.15, 0.5], n: 12, y0: 1.8, y1: 6.0, r: 0.5, s: 1, lt: [1, 0.75, 0.42, 0.8] },
    a_starblade: { m: 'twinkle', c: [1.2, 1.45, 2.0], n: 14, y0: 1.6, y1: 5.8, r: 0.7, s: 1.1, lt: [0.6, 0.7, 1, 0.6] },
    a_wyrmfang: { m: 'fall', c: [0.6, 1.7, 0.3], n: 4, y0: 2.6, y1: 3.4, r: 0.15, s: 0.9 },
    a_spiteblade: { m: 'rise', c: [0.55, 0.18, 0.85], n: 12, y0: 1.6, y1: 6.5, r: 0.6, s: 1.6, sp: 0.35, lt: [0.6, 0.25, 0.9, 0.45] },
    a_whisper: { m: 'swirl', c: [0.75, 0.85, 1.0], n: 7, y0: 1.2, y1: 4.1, r: 0.45, s: 0.8 },
    heir_sword: { m: 'glint', c: [1.8, 1.6, 1.1], n: 2, y0: 1.6, y1: 4.4, r: 0.1, s: 1.6 },
    a_dragonbone: { m: 'rise', c: [1.9, 0.7, 0.2], n: 12, y0: 2.8, y1: 4.2, r: 0.7, s: 0.9, sp: 1.3, lt: [1, 0.5, 0.2, 0.7] },
    a_sunspear: { m: 'rise', c: [1.8, 1.35, 0.5], n: 10, y0: 5.6, y1: 8.1, r: 0.8, s: 1, lt: [1, 0.8, 0.45, 0.8] },
    a_tourney: { m: 'glint', c: [1.8, 1.6, 1.0], n: 3, y0: 2.0, y1: 7.4, r: 0.3, s: 1.4 },
    a_moonsickle: { m: 'swirl', c: [1.2, 1.35, 1.7], n: 9, y0: 0.6, y1: 2.6, r: 1.0, s: 0.9, lt: [0.7, 0.8, 1, 0.6] },
    a_graveshovel: { m: 'sink', c: [0.45, 1.5, 0.7], n: 9, y0: 3.0, y1: 4.6, r: 0.6, s: 1.5, sp: 0.4, lt: [0.4, 1, 0.5, 0.45] },
    a_tidetrident: { m: 'fall', c: [0.5, 1.25, 1.6], n: 9, y0: 6.3, y1: 7.5, r: 0.65, s: 0.9, lt: [0.4, 0.9, 1, 0.6] },
    wand: { m: 'orbit', c: [1.3, 0.95, 1.9], n: 7, y0: 3.1, y1: 3.1, r: 0.35, s: 0.8, lt: [0.8, 0.6, 1, 0.4] },
    lute: { m: 'rise', c: [1.5, 1.3, 0.8], n: 3, y0: 2.6, y1: 4.0, r: 1.0, s: 1.3, sp: 0.4 },
    flute: { m: 'rise', c: [1.3, 1.3, 1.0], n: 3, y0: 2.8, y1: 3.2, r: 0.3, s: 1.1, sp: 0.4 },
    flint: { m: 'burst', c: [2.0, 1.0, 0.3], n: 8, y0: 1.0, y1: 1.0, r: 0.4, s: 0.7 },
    a_mirrorshield: { m: 'glint', c: [2, 2, 2], n: 3, y0: -0.8, y1: 1.5, r: 1.0, s: 1.8, x: 0.3, z: 1.2 },
    basilisk_shield: { m: 'glint', c: [1.9, 1.5, 0.3], n: 1, y0: 0.35, y1: 0.35, r: 0.05, s: 1.4, x: 0.3, z: 1.3 },
    a_voidlantern: { m: 'orbit', c: [0.6, 0.25, 1.0], n: 10, y0: 1.8, y1: 1.8, r: 0.9, s: 1.2, sp: -0.6, lt: [0.6, 0.3, 1, 0.9] },
    lantern_crystal: { m: 'twinkle', c: [1.0, 1.6, 2.0], n: 6, y0: 1.2, y1: 2.5, r: 0.6, s: 0.8, lt: [0.6, 0.85, 1, 0.8] },
    paper_lantern: { m: 'rise', c: [1.8, 0.8, 0.4], n: 3, y0: 2.8, y1: 3.0, r: 0.2, s: 0.7, sp: 0.5, lt: [1, 0.55, 0.35, 0.9] },
  };
  // у посоха — искры цвета заклинания вокруг кристалла
  const EL_FX = { fire: [2.0, 0.8, 0.25], ice: [0.8, 1.5, 2.0], storm: [1.3, 1.4, 2.0], holy: [2.0, 1.8, 1.0], arcane: [1.5, 1.0, 2.0], void: [0.7, 0.3, 1.3], dark: [0.7, 0.3, 1.3], acid: [0.8, 1.8, 0.4] };
  ITEM_FX.$staff = (opt) => ({ m: 'orbit', c: EL_FX[opt && opt.el] || [1.4, 1.0, 2.0], n: 8, y0: 5.62, y1: 5.62, r: 0.75, s: 0.9 });
  // что ещё влияет на рисунок вещи: цвет кристалла посоха (выбранное заклинание), цвет зелья
  function itemOpt(kind, it, P) {
    const o = {};
    if (kind === 'staff' && E.Loadout) { const x = E.Loadout.cur(it); if (x && x.a) o.el = x.a.el; }
    if (kind === 'potion') o.liq = LIQ[it && it.b] || '#c02030';
    return o;
  }
  function buildJob(kind, it, P, pose, ppu) {
    const parts = [];
    const L = handLook(P), opt = itemOpt(kind, it, P);
    if (opt.liq) L.col = Object.assign({}, L.col, { liquid: opt.liq });
    handParts(L, gloveMat(P), parts, kind === 'hand' ? 'open' : 'grip');
    if (kind !== 'hand') weaponParts(kind, (it && it.b) || '', parts, opt);
    const po = POSE[pose];
    if (po.wrist) bendWrist(parts, po);
    const job = makeJob(parts, { rx: po.rx, ry: po.ry, rz: po.rz, ppu, ss: UI.HAND_SS || 1, cutY: -4.0, pivot: [0, 0, 0] });
    // верх оружия и рукоять поворачиваются вместе с кистью
    const bend = (q) => { if (!po.wrist) return q; const M = rotMat(po.rx, po.ry, po.rz), a = [M[6], M[7], M[8]], W = WRIST, c = Math.cos(po.wrist), sn = Math.sin(po.wrist), v = [q[0] - W[0], q[1] - W[1], q[2] - W[2]], d = a[0] * v[0] + a[1] * v[1] + a[2] * v[2]; return [v[0] * c + (a[1] * v[2] - a[2] * v[1]) * sn + a[0] * d * (1 - c) + W[0], v[1] * c + (a[2] * v[0] - a[0] * v[2]) * sn + a[1] * d * (1 - c) + W[1], v[2] * c + (a[0] * v[1] - a[1] * v[0]) * sn + a[2] * d * (1 - c) + W[2]]; };
    const tp = bend([0, tipOf(kind, it && it.b), 0]), gp = bend([0, 0, 0]);
    const M = job.M;
    const vw = (q) => [M[0] * q[0] + M[1] * q[1] + M[2] * q[2], M[3] * q[0] + M[4] * q[1] + M[5] * q[2]];
    job.topPt = vw(tp); job.wristPt = vw(WRIST); job.gripPt = vw(gp);
    job.look = L;
    return { job, P };
  }
  // для объёмной руки в 3D (js/ui/hand_gl.js): те же формы, что и у рисунка
  UI.HAND_SDF = { tipOf, ITEM_FX, handLook, handParts, armParts, weaponLocal, gloveMat, itemOpt, rampOf, EMISSIVE, METAL, WRIST, WR, TIP, weaponKind, smin };
  UI.handKindOf = (it) => (it ? weaponKind(it) : 'hand');
  UI.handKind = () => (G.P && G.P.eq.hand ? weaponKind(G.P.eq.hand) : 'hand');
  // для проверки и снимков: позы, рисунок сразу целиком, готовность; а также UI.HAND_SW (фаза удара),
  // UI.HAND_BUDGET (мс на кадр), UI.HAND_SS (сглаживание), UI.HAND_DEBUG (части разными цветами)
  UI.HAND_POSE = POSE;
  UI.handSpriteSync = (kind, it, pose, ppu) => { const j = buildJob(kind, it, G.P, pose || 'idle', ppu || 16); runJob(j.job, 1e15); return pixelize(j.job, G.P); };
  UI.handReady = () => jobs.size === 0;

  // ---------- пламя факела: живое, рисуется каждый кадр ----------
  function drawFlame(c, x, y, s, t) {
    for (let yy = -16; yy <= 0; yy++) for (let xx = -6; xx <= 6; xx++) {
      const h = -yy / 16;
      const wv = Math.sin(yy * 0.6 + t * 9) * 1.4 + Math.sin(yy * 1.3 - t * 13) * 0.6;
      const w = (1 - Math.pow(h, 1.5)) * 5.2;
      const dx = Math.abs(xx - wv * h);
      if (dx > w) continue;
      const k = 1 - dx / Math.max(1, w);
      c.fillStyle = k > 0.62 && h < 0.55 ? '#fff4c8' : k > 0.3 ? '#ffb040' : '#e85a18';
      c.fillRect(Math.round(x + xx * s), Math.round(y + yy * s), Math.ceil(s), Math.ceil(s));
    }
  }
  // след удара: бледная дуга по пути острия
  function drawSmear(c, cx, cy, a0, a1, r, w, k) {
    const n = Math.ceil(Math.abs(a1 - a0) * r / Math.max(1, w * 0.6));
    for (let i = 0; i <= n; i++) {
      const f = i / n, a = a0 + (a1 - a0) * f, al = k * f * f * 0.55;
      if (al < 0.03) continue;
      for (let j = 0; j < 3; j++) {
        const rr = r * (1 - j * 0.09);
        c.fillStyle = 'rgba(' + (j ? '210,225,240' : '255,255,255') + ',' + (al * (1 - j * 0.3)).toFixed(3) + ')';
        c.fillRect(Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr), Math.ceil(w), Math.ceil(w));
      }
    }
  }

  // ============================================================
  // Кадр
  // ============================================================
  let HC = null, TC = null, shown = null;
  const MELEE_THRUST = new Set(['staff', 'spear', 'trident']), RANGED = new Set(['bow', 'crossbow', 'sling']);
  // вещи, которыми не рубят: удар — «применить» (выпить, съесть, прочесть) или толчок
  const HELD = new Set(['lantern', 'candle', 'potion', 'book', 'scroll', 'pouch', 'key', 'compass', 'herbs', 'bread', 'mug', 'horn', 'shield', 'small', 'rod']);
  // спрайты одной руки: покой и (для рубящего) замах и взмах; у открытой ладони — кулак для удара
  function handSet(kind, it, P, ppu, gk, keep, needSwing) {
    const L = handLook(P), op = itemOpt(kind, it, P);
    const kb = kind + '|' + ((it && it.b) || '') + '|' + L.key + '|' + gk + '|' + ppu + '|' + (op.el || '') + (op.liq || '');
    const idle = want(kb + '|idle', () => buildJob(kind, it, P, 'idle', ppu), keep);
    const slash = !MELEE_THRUST.has(kind) && !RANGED.has(kind) && !HELD.has(kind) && kind !== 'fist' && kind !== 'torch' && kind !== 'hand';
    let wind = null, swing = null, fist = null;
    if (idle && slash && needSwing) { wind = want(kb + '|wind', () => buildJob(kind, it, P, 'wind', ppu), keep); swing = want(kb + '|swing', () => buildJob(kind, it, P, 'swing', ppu), keep); }
    if (idle && kind === 'hand') { const fb = 'fist|' + L.key + '|' + gk + '|' + ppu; fist = want(fb + '|idle', () => buildJob('fist', null, P, 'idle', ppu), keep); }
    return { kind, kb, idle, wind, swing, fist };
  }
  // где спрайт в момент удара: sw — 0…1 от начала удара
  function strikePose(hs, sw, u) {
    const r = { spr: hs.idle, dx: 0, dy: 0, smear: 0 };
    if (!(sw >= 0 && sw < 1)) return r;
    const k = Math.sin(sw * Math.PI), kind = hs.kind;
    if (RANGED.has(kind)) r.dy = k * 8 * u;
    else if (MELEE_THRUST.has(kind)) { r.dy = -k * 24 * u; r.dx = -k * 8 * u; }
    else if (kind === 'hand') { if (hs.fist) r.spr = hs.fist; r.dx = -k * 30 * u; r.dy = -k * 16 * u; }
    else if (HELD.has(kind)) { r.dx = -k * 14 * u; r.dy = -k * 18 * u; }
    else if (kind === 'fist' || kind === 'torch') { r.dx = -k * 30 * u; r.dy = -k * 16 * u; }
    else if (hs.wind && hs.swing) {
      // замах → взмах (со следом) → возврат; кисть поворачивается в запястье, а рука чуть подаётся, чтобы кулак не уходил за край
      const lift = (sp, q) => [(sp.px - sp.grip[0]) * q, (sp.py - sp.grip[1]) * q];
      if (sw < 0.2) { r.spr = hs.wind; const e = sw / 0.2, [lx, ly] = lift(hs.wind, 0.5); r.dx = lx + 4 * u * e; r.dy = ly - 4 * u * e; }
      else if (sw < 0.6) { r.spr = hs.swing; const e = (sw - 0.2) / 0.4, [lx, ly] = lift(hs.swing, 0.75); r.dx = lx - 10 * u + 4 * u * e; r.dy = ly - 2 * u + 4 * u * e; r.smear = 1 - e; }
      else { const e = (sw - 0.6) / 0.4; r.dx = -6 * u * (1 - e); r.dy = 4 * u * (1 - e); }
    } else { r.dx = -k * 22 * u; r.dy = k * 12 * u; }
    return r;
  }
  UI.drawHand3D = function (ctx, v) {
    const P = G.P;
    if (!P || P.dead) return;
    const fw = v.fw, fh = v.fh;
    const base = Math.min(fh, fw * 1.15);
    const ppu = Math.max(10, Math.round(base * 0.122));
    const left = P.hand === 'L';
    const gk = (P.eq.hands && P.eq.hands.b) || '';
    const keep = new Set();
    const RT = E.RT;
    const swM = UI.HAND_SW != null ? UI.HAND_SW : RT ? (v.now - (RT.swing || 0)) / 420 : 9;
    const swO = UI.HAND_SW_OFF != null ? UI.HAND_SW_OFF : RT ? (v.now - (RT.swingOff || 0)) / 420 : 9;
    // главная рука и вторая: оружие, горящий факел или пустой кулак (пустую вторую руку не показываем)
    // пустая главная рука — открытая ладонь (в ударе — кулак)
    const main = handSet(P.eq.hand ? weaponKind(P.eq.hand) : 'hand', P.eq.hand, P, ppu, gk, keep, true);
    const offIt = P.eq.off;
    let off = null;
    if (main.idle) {
      if (offIt) off = handSet(weaponKind(offIt), offIt, P, ppu, gk, keep, true);
      else if (P.light > 0) off = handSet('torch', null, P, ppu, gk, keep, false);
      else if (swO >= 0 && swO < 1 && !(E.Gm.twoHanded && E.Gm.twoHanded(P.eq.hand))) off = handSet('fist', null, P, ppu, gk, keep, false);
    }
    // рисуем по кусочку за кадр; пока руки нет совсем — щедрее
    pump(UI.HAND_BUDGET || (main.idle || shown ? 8 : 40), keep);
    let idle = main.idle || done.get(main.kb + '|idle');
    if (idle) { shown = idle; main.idle = idle; } else if (shown) main.idle = idle = shown; else return;
    // свет вокруг: небо, солнце, огни
    const sk = v.sky;
    let L = [0.07, 0.065, 0.08];
    for (let i = 0; i < 3; i++) L[i] += sk.amb[i] * (v.inside ? 0.7 : 1.05) + sk.sun[i] * (v.inside ? 0.12 : 0.6);
    for (const l of v.lights.slice(0, 4)) { const d = Math.hypot(l.x - (v.cam ? v.cam.x : l.x), l.z - (v.cam ? v.cam.z : l.z)); const a = Math.max(0, 1 - d / l.r); for (let i = 0; i < 3; i++) L[i] += l.col[i] * l.i * a * a * 0.8; }
    if (P.light > 0) { L[0] += 0.5; L[1] += 0.33; L[2] += 0.16; }
    L = L.map((x) => Math.min(1.0, x));
    // покачивание на ходу
    const t = v.now / 1000, u = ppu / 12;
    let bx = Math.sin((v.walked || 0) * 2.6) * 2.5 * u, by = Math.abs(Math.cos((v.walked || 0) * 2.6)) * 3.2 * u;
    if (!v.moving) { bx = Math.sin(t * 1.1) * 0.8 * u; by = Math.sin(t * 1.7) * 1.1 * u; }
    if (!HC) { HC = document.createElement('canvas'); TC = document.createElement('canvas'); }
    if (HC.width !== fw || HC.height !== fh) { HC.width = TC.width = fw; HC.height = TC.height = fh; }
    const hc = HC.getContext('2d'), tc = TC.getContext('2d');
    hc.clearRect(0, 0, fw, fh);
    hc.imageSmoothingEnabled = false; tc.imageSmoothingEnabled = false;
    const place = (c, sp, img, px, py, mirror) => {
      c.save();
      c.translate(Math.round(px), Math.round(py));
      if (mirror) c.scale(-1, 1);
      c.drawImage(img, -sp.px, -sp.py);
      c.restore();
    };
    const tint = 'rgb(' + Math.round(L[0] * 255) + ',' + Math.round(L[1] * 255) + ',' + Math.round(L[2] * 255) + ')';
    const lit = (sp, px, py, mirror) => {
      tc.globalCompositeOperation = 'source-over'; tc.clearRect(0, 0, fw, fh);
      place(tc, sp, sp.cv, px, py, mirror);
      tc.globalCompositeOperation = 'multiply'; tc.fillStyle = tint; tc.fillRect(0, 0, fw, fh);
      tc.globalCompositeOperation = 'destination-in'; place(tc, sp, sp.cv, px, py, mirror);
      tc.globalCompositeOperation = 'source-over';
      hc.drawImage(TC, 0, 0);
      place(hc, sp, sp.em, px, py, mirror);
    };
    // точка спрайта → экран (с учётом зеркала)
    const at = (sp, pt, px, py, mirror) => [px + (mirror ? -1 : 1) * (pt[0] - sp.px), py + pt[1] - sp.py];
    // одна рука: hs — спрайты, sw — фаза удара, (hx, hy) — где кулак, mirror — левая рука
    const drawOne = (hs, sw, hx, hy, mirror, bobK) => {
      const r = strikePose(hs, sw, u);
      const spr = r.spr || hs.idle;
      const px = hx + bx * bobK + (mirror ? -r.dx : r.dx), py = hy + by * bobK + r.dy;
      if (r.smear > 0 && hs.idle.top && spr.top) {
        // дуга от верхнего положения острия к нижнему вокруг запястья
        const c0 = at(spr, spr.wrist, px, py, mirror), p0 = at(hs.idle, hs.idle.top, px, py, mirror), p1 = at(spr, spr.top, px, py, mirror);
        const a0 = Math.atan2(p0[1] - c0[1], p0[0] - c0[0]), a1 = Math.atan2(p1[1] - c0[1], p1[0] - c0[0]);
        let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
        drawSmear(hc, c0[0], c0[1], a0, a0 + da, Math.hypot(p1[0] - c0[0], p1[1] - c0[1]), Math.max(1, u * 1.2), r.smear);
      }
      lit(spr, px, py, mirror);
      if ((hs.kind === 'torch' || hs.kind === 'candle') && spr.top) { const [fx, fy] = at(spr, spr.top, px, py, mirror); drawFlame(hc, fx, fy + u, Math.max(1, Math.round(ppu / (hs.kind === 'candle' ? 26 : 11))), t); }
    };
    // вторая рука — у другого края; факел держат ниже и ближе к краю
    if (off && off.idle) {
      const torch = off.kind === 'torch';
      const ox = left ? fw * (torch ? 0.84 : 0.76) : fw * (torch ? 0.16 : 0.24), oy = fh - base * (torch ? 0.14 : 0.22);
      drawOne(off, swO, ox, oy, !left, -0.6);
    }
    // главная: кулак у нижнего края, оружие тянется вверх
    drawOne(main, swM, left ? fw * 0.28 : fw * 0.72, fh - base * 0.25, left, 1);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(HC, v.vx0, v.vy0, fw * v.px, fh * v.px);
    ctx.restore();
  };
})(window.EOF);
