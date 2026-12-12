'use strict';
// Картинки вещей — у каждой своя, нарисованная: 128×128, вектором, со светом слева сверху, контуром,
// бликами и тенью. Хлеб — не «хлеб вообще»: каравай с надрезами, крендель, сдоба в глазури, блины стопкой
// со сметаной, пельмени в пароварке; у каждого молока свой кувшин, у каждого зелья своя склянка,
// у каждой травы свой пучок, у каждого посоха своё навершие.
// UI.itemArt(it) → холст или null (тогда — старый рисунок по виду вещи).
(function (E) {
  const UI = E.UI, D = E.D;
  const SZ = 128, K = SZ / 64; // рисуем в «64 единицах»
  const O = '#1c130c', TAU = Math.PI * 2;
  let x = null; // текущий холст
  // ---------- цвет ----------
  const hexRgb = (h) => { h = String(h).replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); const n = parseInt(h.slice(0, 6), 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const tone = (h, k) => { const [r, g, b] = hexRgb(h); const f = (v) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k)); return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')'; };
  const rgba = (h, a) => { const [r, g, b] = hexRgb(h); return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')'; };
  function LG(x0, y0, x1, y1, ...st) { const g = x.createLinearGradient(x0, y0, x1, y1); st.forEach((c, i) => (Array.isArray(c) ? g.addColorStop(c[0], c[1]) : g.addColorStop(st.length > 1 ? i / (st.length - 1) : 0, c))); return g; }
  function RG(cx, cy, r0, r1, ...st) { const g = x.createRadialGradient(cx, cy, r0, cx, cy, r1); st.forEach((c, i) => (Array.isArray(c) ? g.addColorStop(c[0], c[1]) : g.addColorStop(st.length > 1 ? i / (st.length - 1) : 0, c))); return g; }
  // объём: светло слева сверху, темно справа снизу
  const sh = (col, x0, y0, x1, y1, k) => LG(x0, y0, x1, y1, tone(col, k == null ? 0.35 : k), col, tone(col, -0.45));
  const SH = (col, cx, cy, r) => RG(cx - r * 0.35, cy - r * 0.4, r * 0.1, r * 1.25, tone(col, 0.45), col, tone(col, -0.5));
  // ---------- контуры ----------
  function fs(fill, lw, stroke) { if (fill) { x.fillStyle = fill; x.fill(); } if (lw !== 0) { x.lineWidth = lw || 2; x.strokeStyle = stroke || O; x.stroke(); } }
  function poly(pts, fill, lw, stroke) { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); fs(fill, lw, stroke); }
  function ell(cx, cy, rx, ry, fill, lw, r, stroke) { x.beginPath(); x.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), r || 0, 0, TAU); fs(fill, lw, stroke); }
  function circ(cx, cy, r, fill, lw, stroke) { ell(cx, cy, r, r, fill, lw, 0, stroke); }
  function rr(x0, y0, w, h, r, fill, lw, stroke) { r = Math.min(r, w / 2, h / 2); x.beginPath(); x.moveTo(x0 + r, y0); x.arcTo(x0 + w, y0, x0 + w, y0 + h, r); x.arcTo(x0 + w, y0 + h, x0, y0 + h, r); x.arcTo(x0, y0 + h, x0, y0, r); x.arcTo(x0, y0, x0 + w, y0, r); x.closePath(); fs(fill, lw, stroke); }
  function ln(x0, y0, x1, y1, col, w, out) { x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); if (out !== 0) { x.lineWidth = w + (out || 2); x.strokeStyle = O; x.stroke(); } x.lineWidth = w; x.strokeStyle = col; x.stroke(); }
  // гладкая линия по точкам
  function curve(pts, col, w, out) { x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i++) x.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); const l = pts[pts.length - 1]; x.lineTo(l[0], l[1]); if (out !== 0) { x.lineWidth = w + (out || 2); x.strokeStyle = O; x.stroke(); } x.lineWidth = w; x.strokeStyle = col; x.stroke(); }
  function blob(pts, fill, lw) { x.beginPath(); const n = pts.length; const m = (i) => [(pts[i % n][0] + pts[(i + 1) % n][0]) / 2, (pts[i % n][1] + pts[(i + 1) % n][1]) / 2]; let s = m(n - 1); x.moveTo(s[0], s[1]); for (let i = 0; i < n; i++) { const e = m(i); x.quadraticCurveTo(pts[i][0], pts[i][1], e[0], e[1]); } x.closePath(); fs(fill, lw); }
  const hl = (pts, a, w) => { x.beginPath(); pts.forEach(([p, q], i) => (i ? x.lineTo(p, q) : x.moveTo(p, q))); x.lineWidth = w || 1.6; x.strokeStyle = 'rgba(255,255,255,' + (a == null ? 0.55 : a) + ')'; x.stroke(); };
  const spot = (cx, cy, rx, ry, a, r) => ell(cx, cy, rx, ry, 'rgba(255,255,255,' + (a == null ? 0.5 : a) + ')', 0, r);
  function shadow(cx, cy, rx, ry) { x.save(); x.fillStyle = RG(cx, cy, 0, rx, 'rgba(0,0,0,0.42)', 'rgba(0,0,0,0)'); x.scale(1, (ry || rx * 0.24) / rx); x.beginPath(); x.arc(cx, cy * rx / (ry || rx * 0.24), rx, 0, TAU); x.fill(); x.restore(); }
  function glow(cx, cy, r, col, a) { x.save(); x.globalCompositeOperation = 'lighter'; x.fillStyle = RG(cx, cy, 0, r, rgba(col, a == null ? 0.6 : a), rgba(col, 0)); x.fillRect(cx - r, cy - r, r * 2, r * 2); x.restore(); }
  function star(cx, cy, r, col, a) { x.save(); x.globalAlpha = a == null ? 1 : a; poly([[cx, cy - r], [cx + r * 0.2, cy - r * 0.2], [cx + r, cy], [cx + r * 0.2, cy + r * 0.2], [cx, cy + r], [cx - r * 0.2, cy + r * 0.2], [cx - r, cy], [cx - r * 0.2, cy - r * 0.2]], col || '#ffffff', 0); x.restore(); }
  function rot(cx, cy, a, fn) { x.save(); x.translate(cx, cy); x.rotate(a); fn(); x.restore(); }
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

  // ---------- материалы ----------
  const MAT = {
    steel: ['#c8ced8', '#f4f6fa', '#6a707c'], iron: ['#8a8e96', '#c8ccd4', '#45484e'], dark: ['#4a4a58', '#8a8aa0', '#1e1e28'], gold: ['#e0b040', '#fff0a0', '#8a6010'],
    silver: ['#d8dce6', '#ffffff', '#8a90a0'], bronze: ['#c08a48', '#f0c890', '#6a4418'], copper: ['#c87848', '#f8b890', '#6a3418'], bone: ['#e8dcc0', '#fffaf0', '#a09070'],
    wood: ['#9a6a3a', '#c8945a', '#5a3818'], dwood: ['#6a4424', '#9a6a3a', '#3a2210'], lwood: ['#c8a070', '#ecd0a0', '#8a6a40'], leather: ['#8a5a30', '#b8844c', '#4a2c14'],
    dleather: ['#5a3820', '#86603a', '#2a180a'], red: ['#b83a2a', '#e87a60', '#6a1810'], crystal: ['#a0e0ff', '#ffffff', '#3a7ab0'],
  };
  const mat = (m, x0, y0, x1, y1) => { const c = MAT[m] || [m, tone(m, 0.5), tone(m, -0.5)]; return LG(x0, y0, x1, y1, [0, c[1]], [0.35, c[0]], [1, c[2]]); };
  const across = (m, w) => { const c = MAT[m] || [m, tone(m, 0.5), tone(m, -0.5)]; return LG(-w / 2, 0, w / 2, 0, [0, c[2]], [0.3, c[1]], [0.55, c[0]], [1, c[2]]); };

  // ============================================================
  // Оружие
  // ============================================================
  // клинок по диагонали: остриё вправо вверх
  function sword(o) {
    o = Object.assign({ len: 40, w: 6, tip: 7, guard: 16, grip: 9, pom: 3.2, bl: 'steel', gr: '#6a3a1c', gd: 'gold', fuller: true }, o);
    o.w *= 1.35; o.guard *= 1.2; o.pom *= 1.15;
    rot(32, 32, Math.PI / 4, () => {
      const T = o.len + 3.6 + o.grip + o.pom * 2, b0 = T / 2, top = -T / 2;
      // навершие и рукоять
      circ(0, b0 - o.pom, o.pom, mat(o.gd, -o.pom, b0 - o.pom * 2, o.pom, b0), 1.8);
      const gy0 = b0 - o.pom * 2, gy1 = gy0 - o.grip;
      rr(-2.4, gy1, 4.8, o.grip, 1.6, across(o.gr, 4.8), 1.8);
      for (let y = gy1 + 1.6; y < gy0 - 0.5; y += 2.2) { x.beginPath(); x.moveTo(-2.4, y + 1.4); x.lineTo(2.4, y); x.lineWidth = 0.9; x.strokeStyle = 'rgba(0,0,0,0.45)'; x.stroke(); }
      // гарда
      const gy = gy1 - 1.8;
      if (o.guardShape === 'crown') { poly([[-o.guard / 2, gy + 1.8], [-o.guard / 2 - 2, gy - 3], [-o.guard / 4, gy - 0.5], [0, gy - 4], [o.guard / 4, gy - 0.5], [o.guard / 2 + 2, gy - 3], [o.guard / 2, gy + 1.8]], mat(o.gd, -8, gy - 4, 8, gy + 2), 1.6); }
      else if (o.guardShape === 'wings') { for (const s of [-1, 1]) poly([[0, gy + 1.8], [s * o.guard / 2, gy - 4], [s * o.guard / 2.6, gy + 1], [s * 3, gy + 2.5]], mat(o.gd, -8, gy - 4, 8, gy + 2), 1.5); }
      else if (o.guard > 0) { rr(-o.guard / 2, gy - 1.8, o.guard, 3.6, 1.6, mat(o.gd, -o.guard / 2, gy - 2, o.guard / 2, gy + 2), 1.8); circ(-o.guard / 2, gy, 1.8, mat(o.gd, -2, -2, 2, 2), 1.3); circ(o.guard / 2, gy, 1.8, mat(o.gd, -2, -2, 2, 2), 1.3); }
      // клинок
      const yb = gy - 1.8, w = o.w;
      let pts;
      if (o.broken) pts = [[-w / 2, yb], [w / 2, yb], [w / 2, top + o.len * 0.42], [w * 0.1, top + o.len * 0.36], [-w * 0.15, top + o.len * 0.47], [-w / 2, top + o.len * 0.4]];
      else if (o.curve) pts = [[-w / 2, yb], [w / 2, yb], [w / 2 + o.curve * 0.4, top + o.tip + o.len * 0.3], [w * 0.2 + o.curve, top + 2], [o.curve * 0.6, top], [-w / 2 + o.curve * 0.3, top + o.tip + o.len * 0.2]];
      else if (o.serr) { pts = [[-w / 2, yb]]; for (let y = yb; y > top + o.tip; y -= 4) { pts.push([-w / 2 - 1.6, y - 2]); pts.push([-w / 2, y - 4]); } pts.push([0, top]); pts.push([w / 2, top + o.tip]); pts.push([w / 2, yb]); }
      else pts = [[-w / 2, yb], [w / 2, yb], [w / 2, top + o.tip], [0, top], [-w / 2, top + o.tip]];
      if (o.glow) glow(0, (yb + top) / 2, o.len * 0.7, o.glow, 0.35);
      poly(pts, across(o.bl, w + 2), 1.8);
      if (o.fuller && !o.broken) { x.beginPath(); x.moveTo(0, yb - 2); x.lineTo(0, top + o.tip + 4); x.lineWidth = Math.max(1, w * 0.18); x.strokeStyle = 'rgba(0,0,0,0.22)'; x.stroke(); }
      hl([[-w / 2 + 1, yb - 1], [-w / 2 + 1, top + o.tip + 1], [-0.5, top + 2]], 0.6, 1.1);
      if (o.stars) { const R = rng(7); for (let i = 0; i < 7; i++) star((R() - 0.5) * w * 0.7, yb - 3 - R() * (o.len - 8), 1 + R() * 1.4, '#e8f0ff'); }
      if (o.runes) for (let y = yb - 5; y > top + o.tip + 4; y -= 5) { x.beginPath(); x.moveTo(-1, y); x.lineTo(1, y - 2); x.lineTo(-1, y - 3); x.lineWidth = 0.9; x.strokeStyle = o.runes; x.stroke(); }
      if (o.gem) { circ(0, gy, 1.9, SH(o.gem, 0, gy, 2), 1.1); }
    });
  }
  function haft(x0, y0, x1, y1, m, w) { // древко с контуром и бликом
    m = m || 'wood'; w = w || 3.6;
    const c = MAT[m] ? MAT[m] : [m, tone(m, 0.4), tone(m, -0.5)];
    ln(x0, y0, x1, y1, c[0], w, 2.2);
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
    ln(x0 + nx * w * 0.22, y0 + ny * w * 0.22, x1 + nx * w * 0.22, y1 + ny * w * 0.22, c[1], w * 0.3, 0);
    ln(x0 - nx * w * 0.28, y0 - ny * w * 0.28, x1 - nx * w * 0.28, y1 - ny * w * 0.28, c[2], w * 0.25, 0);
  }
  function wrap(x0, y0, x1, y1, n, col) { for (let i = 0; i < n; i++) { const t = i / Math.max(1, n - 1), cx = x0 + (x1 - x0) * t, cy = y0 + (y1 - y0) * t; ell(cx, cy, 2.6, 1.3, col || '#6a3a1c', 1, Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2); } }
  function axe(o) {
    o = o || {};
    haft(14, 56, 44, 12, o.haft || 'wood', 4);
    wrap(16, 52, 20, 46, 3, '#4a2a12');
    const bl = o.bl || 'steel';
    rot(42, 15, Math.PI / 4 + 0.15, () => {
      if (o.double) { poly([[-3, -5], [-16, -13], [-19, 0], [-16, 13], [-3, 5]], mat(bl, -19, -13, -3, 13), 2); hl([[-17.5, -10], [-18.5, 0], [-17, 9]], 0.7, 1.2); }
      poly([[-3, -5], [12, -14], [16, 0], [12, 14], [-3, 5]], mat(bl, -3, -14, 16, 14), 2);
      hl([[14, -11], [15.5, 0], [13.5, 10]], 0.75, 1.3);
      rr(-5, -6, 8, 12, 2, mat('iron', -5, -6, 3, 6), 1.6);
    });
  }
  function hammer(o) {
    o = o || {};
    haft(16, 58, 38, 18, o.haft || 'wood', 4);
    wrap(17, 55, 21, 48, 3, '#3a2010');
    rot(38, 16, Math.PI / 4 + 0.35, () => {
      const w = o.w || 22, h = o.h || 11;
      rr(-w / 2, -h / 2, w, h, 2, mat(o.bl || 'iron', -w / 2, -h / 2, w / 2, h / 2), 2);
      if (o.spike) poly([[w / 2, -3], [w / 2 + 9, 0], [w / 2, 3]], mat('steel', w / 2, -3, w / 2 + 9, 3), 1.6);
      rr(-w / 2 - 1.5, -h / 2 - 0.6, 3, h + 1.2, 1, mat('steel', -w / 2, -h / 2, w / 2, h / 2), 1.4);
      hl([[-w / 2 + 2, -h / 2 + 1.5], [w / 2 - 2, -h / 2 + 1.5]], 0.6, 1.3);
      if (o.worn) { const R = rng(3); for (let i = 0; i < 6; i++) circ(-w / 2 + R() * w, -h / 2 + R() * h, 0.9, 'rgba(120,60,20,0.6)', 0); }
    });
  }

  // посох: древко снизу слева вверх вправо, навершие сверху
  function staff(head, o) {
    o = o || {};
    haft(14, 60, 40, 16, o.shaft || 'dwood', 3.8);
    wrap(18, 52, 22, 46, 3, o.wrapc || '#4a2a14');
    const hx = 43, hy = 12, c = o.col || '#a0e0ff';
    if (o.glow !== false) glow(hx, hy, 18, c, 0.45);
    const H = STAFFHEAD[head] || STAFFHEAD.orb;
    x.save(); x.translate(hx, hy); x.scale(1.3, 1.3); x.translate(-hx, -hy); H(hx, hy, c, o); x.restore();
  }
  const STAFFHEAD = {
    orb(hx, hy, c) { for (const s of [-1, 1]) curve([[hx - 2, hy + 8], [hx + s * 7, hy + 4], [hx + s * 6, hy - 4]], '#8a6a30', 1.8); circ(hx, hy, 6.5, SH(c, hx, hy, 6.5), 2); spot(hx - 2.2, hy - 2.4, 2, 1.3, 0.7, -0.6); },
    crystal(hx, hy, c) { poly([[hx, hy - 12], [hx + 5, hy - 3], [hx + 3, hy + 7], [hx - 3, hy + 7], [hx - 5, hy - 3]], LG(hx - 5, hy - 12, hx + 5, hy + 7, '#ffffff', c, tone(c, -0.5)), 1.8); hl([[hx - 1, hy - 9], [hx - 3, hy - 2]], 0.8, 1.2); poly([[hx + 4, hy - 4], [hx + 8, hy - 8], [hx + 7, hy + 2]], LG(hx + 4, hy - 8, hx + 8, hy + 2, '#ffffff', c), 1.4); },
    flame(hx, hy, c) { circ(hx, hy + 4, 4, mat('bronze', hx - 4, hy, hx + 4, hy + 8), 1.6); blob([[hx, hy - 14], [hx + 7, hy - 4], [hx + 5, hy + 3], [hx - 5, hy + 3], [hx - 7, hy - 4]], LG(hx, hy - 14, hx, hy + 3, '#fff0a0', '#ff9020', '#c02a0a'), 1.6); blob([[hx, hy - 7], [hx + 3, hy - 1], [hx, hy + 2], [hx - 3, hy - 1]], '#fff8d0', 0); },
    ice(hx, hy, c) { for (const [a, l] of [[-0.5, 12], [0, 15], [0.5, 11], [0.95, 8], [-0.95, 8]]) rot(hx, hy + 5, a, () => poly([[-2.4, 0], [0, -l], [2.4, 0]], LG(-2, -l, 2, 0, '#ffffff', '#a8e0ff', '#4a8ac8'), 1.4)); circ(hx, hy + 5, 3, '#d8f4ff', 1.4); },
    storm(hx, hy, c) { circ(hx, hy, 7, RG(hx - 2, hy - 2, 1, 8, '#ffffff', '#9ad0ff', '#2a4a8a'), 2); poly([[hx + 1, hy - 6], [hx - 3, hy + 1], [hx, hy + 1], [hx - 2, hy + 7], [hx + 3, hy - 1], [hx, hy - 1]], '#fff8a0', 1); for (const s of [-1, 1]) curve([[hx - 2, hy + 9], [hx + s * 9, hy + 5], [hx + s * 8, hy - 5]], '#7a7a88', 1.8); },
    stone(hx, hy) { blob([[hx - 7, hy - 5], [hx + 2, hy - 9], [hx + 8, hy - 2], [hx + 5, hy + 7], [hx - 5, hy + 6]], SH('#8a8478', hx, hy, 8), 2); hl([[hx - 5, hy - 4], [hx + 1, hy - 7]], 0.4, 1.3); for (const [a, b] of [[hx - 2, hy], [hx + 3, hy + 2]]) ln(a, b, a + 3, b - 3, 'rgba(40,30,20,0.6)', 1, 0); },
    sun(hx, hy, c) { for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; poly([[hx + Math.cos(a - 0.15) * 6, hy + Math.sin(a - 0.15) * 6], [hx + Math.cos(a) * 12, hy + Math.sin(a) * 12], [hx + Math.cos(a + 0.15) * 6, hy + Math.sin(a + 0.15) * 6]], '#f8d040', 1.2); } circ(hx, hy, 6.5, RG(hx - 2, hy - 2, 1, 7, '#fffbe0', '#f8d040', '#c88a10'), 1.8); },
    skull(hx, hy) { blob([[hx - 7, hy - 3], [hx - 5, hy - 9], [hx + 5, hy - 9], [hx + 7, hy - 3], [hx + 5, hy + 4], [hx + 3, hy + 8], [hx - 3, hy + 8], [hx - 5, hy + 4]], SH('#e8dcc0', hx, hy, 8), 1.8); ell(hx - 3, hy - 1, 2.2, 2.6, '#1a1010', 0); ell(hx + 3, hy - 1, 2.2, 2.6, '#1a1010', 0); poly([[hx, hy + 2], [hx - 1, hy + 4], [hx + 1, hy + 4]], '#1a1010', 0); for (let i = -2; i <= 2; i++) ln(hx + i * 1.4, hy + 6, hx + i * 1.4, hy + 8, '#3a2a20', 0.8, 0); ell(hx - 3, hy - 1, 0.8, 0.8, '#80ff80', 0); ell(hx + 3, hy - 1, 0.8, 0.8, '#80ff80', 0); },
    leaf(hx, hy) { for (const [a, col] of [[-0.9, '#4a9a3a'], [-0.3, '#5ab048'], [0.3, '#4a9a3a'], [0.9, '#6ac058']]) rot(hx, hy + 6, a, () => blob([[0, 0], [-4, -7], [0, -14], [4, -7]], LG(-4, -14, 4, 0, '#8ad870', col, '#2a6a1a'), 1.4)); circ(hx, hy - 4, 2.4, '#f07ab0', 1.2); circ(hx + 4, hy - 1, 1.8, '#f8e060', 1); },
    arcane(hx, hy, c) { for (const s of [-1, 1]) curve([[hx, hy + 9], [hx + s * 9, hy + 3], [hx + s * 6, hy - 7], [hx + s * 2, hy - 5]], '#3a2a4a', 2.2); circ(hx, hy, 5.5, RG(hx - 2, hy - 2, 1, 6, '#ffffff', c, tone(c, -0.6)), 1.6); star(hx + 6, hy - 8, 2.4, '#ffffff'); star(hx - 7, hy - 6, 1.6, '#ffffff'); },
    archmage(hx, hy, c) { STAFFHEAD.arcane(hx, hy, c); circ(hx, hy + 9, 2.6, mat('gold', hx - 3, hy + 6, hx + 3, hy + 12), 1.4); for (let i = 0; i < 3; i++) star(hx - 9 + i * 9, hy - 12 + (i % 2) * 3, 1.8, '#fff4c0'); },
    wave(hx, hy, c) { circ(hx, hy, 7, RG(hx - 2, hy - 2, 1, 8, '#e0f8ff', c, '#0a3a6a'), 2); for (let k = -1; k <= 1; k++) { x.beginPath(); x.moveTo(hx - 6, hy + k * 3); x.quadraticCurveTo(hx - 3, hy + k * 3 - 2.4, hx, hy + k * 3); x.quadraticCurveTo(hx + 3, hy + k * 3 + 2.4, hx + 6, hy + k * 3); x.lineWidth = 1.1; x.strokeStyle = 'rgba(255,255,255,0.7)'; x.stroke(); } },
    wind(hx, hy) { for (let k = 0; k < 3; k++) { x.beginPath(); x.arc(hx, hy, 3 + k * 3, k, k + 4.4); x.lineWidth = 3.4; x.strokeStyle = O; x.stroke(); x.lineWidth = 1.8; x.strokeStyle = ['#e8f8ff', '#b8e0f0', '#88c0e0'][k]; x.stroke(); } },
    metal(hx, hy) { rr(hx - 3, hy - 12, 6, 22, 2, across('steel', 8), 1.8); for (const y of [hy - 8, hy - 2, hy + 4]) rr(hx - 4.5, y, 9, 2.4, 1, mat('iron', hx - 4, y, hx + 4, y + 2), 1.2); poly([[hx - 3, hy - 12], [hx, hy - 17], [hx + 3, hy - 12]], mat('steel', hx - 3, hy - 17, hx + 3, hy - 12), 1.4); },
    blood(hx, hy) { blob([[hx, hy - 12], [hx + 6, hy - 1], [hx + 5, hy + 5], [hx - 5, hy + 5], [hx - 6, hy - 1]], RG(hx - 2, hy - 2, 1, 9, '#ff8080', '#b01818', '#4a0606'), 1.8); spot(hx - 2, hy - 1, 1.4, 2.4, 0.6, 0.3); for (const s of [-1, 1]) curve([[hx, hy + 8], [hx + s * 8, hy + 4], [hx + s * 7, hy - 4]], '#3a1a1a', 1.8); },
    shadow(hx, hy) { circ(hx, hy, 7, RG(hx - 2, hy - 2, 1, 8, '#6a4a8a', '#1a0a2a', '#000000'), 2); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; curve([[hx + Math.cos(a) * 6, hy + Math.sin(a) * 6], [hx + Math.cos(a + 0.4) * 10, hy + Math.sin(a + 0.4) * 10], [hx + Math.cos(a + 0.9) * 12, hy + Math.sin(a + 0.9) * 12]], 'rgba(120,80,160,0.7)', 1.2, 0); } circ(hx - 2, hy - 2, 1.2, '#c0a0ff', 0); },
    venom(hx, hy) { blob([[hx - 6, hy - 4], [hx, hy - 10], [hx + 6, hy - 4], [hx + 5, hy + 5], [hx - 5, hy + 5]], RG(hx - 2, hy - 3, 1, 9, '#d0ff80', '#4ab018', '#143a06'), 1.8); for (const [a, b] of [[hx - 2, hy - 2], [hx + 2, hy + 1]]) circ(a, b, 1.2, 'rgba(255,255,200,0.7)', 0); poly([[hx - 1, hy + 5], [hx, hy + 11], [hx + 1, hy + 5]], '#6ad028', 1); },
    steam(hx, hy) { rr(hx - 5, hy - 6, 10, 14, 3, mat('copper', hx - 5, hy - 6, hx + 5, hy + 8), 1.8); for (const y of [hy - 3, hy + 3]) ln(hx - 5, y, hx + 5, y, '#5a2a10', 1, 0); ln(hx + 5, hy - 2, hx + 9, hy - 6, '#c87848', 2.4); for (let i = 0; i < 3; i++) ell(hx + 9 + i * 2, hy - 9 - i * 3, 2 + i, 1.6 + i * 0.6, 'rgba(240,240,240,0.7)', 0); },
    magma(hx, hy) { blob([[hx - 7, hy - 4], [hx - 1, hy - 9], [hx + 7, hy - 4], [hx + 6, hy + 5], [hx - 5, hy + 6]], SH('#3a2a24', hx, hy, 8), 2); for (const p of [[[hx - 5, hy - 2], [hx - 1, hy + 1], [hx + 4, hy - 3]], [[hx - 2, hy + 4], [hx + 1, hy + 1], [hx + 5, hy + 3]]]) curve(p, '#ff8a20', 1.6, 0); glow(hx, hy, 10, '#ff6010', 0.4); },
    blizzard(hx, hy) { STAFFHEAD.ice(hx, hy, '#c0e8ff'); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; star(hx + Math.cos(a) * 11, hy + 3 + Math.sin(a) * 9, 1.6, '#ffffff'); } },
    sunb(hx, hy) { STAFFHEAD.sun(hx, hy); circ(hx, hy, 3, '#fffbe8', 0); },
    twilight(hx, hy) { circ(hx, hy, 7, LG(hx - 7, hy, hx + 7, hy, '#f8b060', '#a050a0', '#2a2060'), 2); x.save(); x.beginPath(); x.arc(hx, hy, 7, 0, TAU); x.clip(); circ(hx + 3, hy - 2, 6, 'rgba(20,10,40,0.55)', 0); x.restore(); star(hx - 3, hy - 3, 1.6, '#fff4c0'); },
    rot(hx, hy) { blob([[hx - 6, hy - 2], [hx - 3, hy - 9], [hx + 4, hy - 8], [hx + 7, hy], [hx + 3, hy + 6], [hx - 4, hy + 6]], SH('#7a6a3a', hx, hy, 8), 1.8); for (const [a, b, r] of [[hx - 2, hy - 3, 2.4], [hx + 3, hy + 1, 1.8], [hx - 3, hy + 3, 1.4]]) circ(a, b, r, '#9ab040', 1); ell(hx + 4, hy - 10, 3, 1.6, '#b0c060', 1); },
    astral(hx, hy, c) { ell(hx, hy, 10, 3.5, null, 1.4, -0.4, '#c8b0ff'); circ(hx, hy, 5.5, RG(hx - 2, hy - 2, 1, 6, '#ffffff', '#8ab0ff', '#1a1a5a'), 1.6); ell(hx, hy, 10, 3.5, null, 1.2, 0.7, '#ffe8a0'); star(hx + 8, hy - 8, 2, '#ffffff'); star(hx - 8, hy + 6, 1.4, '#ffffff'); },
    hourglass(hx, hy) { rr(hx - 7, hy - 11, 14, 2.6, 1, mat('gold', hx - 7, hy - 11, hx + 7, hy - 8), 1.4); rr(hx - 7, hy + 8, 14, 2.6, 1, mat('gold', hx - 7, hy + 8, hx + 7, hy + 11), 1.4); poly([[hx - 5, hy - 8], [hx + 5, hy - 8], [hx + 1, hy], [hx + 5, hy + 8], [hx - 5, hy + 8], [hx - 1, hy]], 'rgba(220,240,255,0.45)', 1.6); poly([[hx - 4, hy + 8], [hx + 4, hy + 8], [hx, hy + 3]], '#e8c870', 0); ln(hx, hy, hx, hy + 6, '#e8c870', 0.8, 0); },
    dream(hx, hy) { blob([[hx - 9, hy + 3], [hx - 6, hy - 3], [hx, hy - 2], [hx + 5, hy - 5], [hx + 9, hy + 2], [hx + 4, hy + 6], [hx - 5, hy + 6]], SH('#e8e0ff', hx, hy, 9), 1.6); x.beginPath(); x.arc(hx + 2, hy - 7, 5, 0.6, 4.6); x.arc(hx + 4, hy - 8, 4, 4.3, 0.9, true); x.closePath(); fs('#fff0b0', 1.3); star(hx - 6, hy - 8, 1.6, '#ffffff'); },
    lyre(hx, hy) { for (const s of [-1, 1]) curve([[hx, hy + 8], [hx + s * 7, hy + 4], [hx + s * 6, hy - 6], [hx + s * 8, hy - 11]], '#e0b040', 2.2); ln(hx - 6, hy - 6, hx + 6, hy - 6, '#c89a30', 2); for (let i = -2; i <= 2; i++) ln(hx + i * 2, hy - 6, hx + i * 1.4, hy + 6, 'rgba(255,255,240,0.85)', 0.6, 0); },
    bone(hx, hy) { for (const s of [-1, 1]) curve([[hx, hy + 8], [hx + s * 5, hy - 2], [hx + s * 9, hy - 10]], '#e8dcc0', 2.6); circ(hx, hy, 4.5, SH('#e8dcc0', hx, hy, 5), 1.6); ell(hx - 1.6, hy - 0.5, 1, 1.3, '#2a1a10', 0); ell(hx + 1.6, hy - 0.5, 1, 1.3, '#2a1a10', 0); },
    branch(hx, hy) { curve([[hx - 4, hy + 10], [hx - 1, hy], [hx - 5, hy - 8]], '#6a4a2a', 2.4); curve([[hx - 1, hy], [hx + 5, hy - 6]], '#6a4a2a', 2); ell(hx - 5, hy - 10, 3, 2, '#6ab048', 1.1); ell(hx + 6, hy - 8, 3, 2, '#6ab048', 1.1, 0.6); },
    shell(hx, hy) { x.beginPath(); x.moveTo(hx, hy + 6); for (let i = 0; i <= 8; i++) { const a = Math.PI + i / 8 * Math.PI; x.lineTo(hx + Math.cos(a) * 9, hy + 2 + Math.sin(a) * 9); } x.closePath(); fs(SH('#f0d0c0', hx, hy, 9), 1.8); for (let i = 1; i < 8; i++) { const a = Math.PI + i / 8 * Math.PI; ln(hx, hy + 6, hx + Math.cos(a) * 8, hy + 2 + Math.sin(a) * 8, 'rgba(160,100,80,0.6)', 0.9, 0); } },
  };

  function bow(o) {
    o = o || {};
    x.beginPath(); x.moveTo(14, 6); x.quadraticCurveTo(52, 10, 58, 50); x.lineWidth = 6.4; x.strokeStyle = O; x.stroke(); x.lineWidth = 4.2; x.strokeStyle = mat(o.m || 'wood', 14, 6, 58, 50); x.stroke();
    x.beginPath(); x.moveTo(15, 7.5); x.quadraticCurveTo(50, 12, 56.5, 49); x.lineWidth = 1; x.strokeStyle = 'rgba(255,230,190,0.5)'; x.stroke();
    ln(14, 6, 58, 50, '#ece4cc', 0.9, 0.8);
    rr(33.5, 21, 7, 7, 1.5, '#5a3418', 1.4);
    // стрела на тетиве
    ln(20, 44, 46, 18, '#c8a070', 1.6, 1.4); poly([[46, 18], [51, 11], [49, 18.5]], mat('steel', 46, 11, 51, 19), 1.2); poly([[19, 45], [15, 46], [17, 42], [21, 41]], '#e8e0d0', 1);
  }
  function crossbow() {
    ln(10, 54, 44, 20, '#7a4a26', 6, 2.2); hl([[12, 51], [42, 21]], 0.35, 1.2);
    x.beginPath(); x.moveTo(24, 12); x.quadraticCurveTo(46, 14, 54, 38); x.lineWidth = 5.6; x.strokeStyle = O; x.stroke(); x.lineWidth = 3.6; x.strokeStyle = mat('iron', 24, 12, 54, 38); x.stroke();
    ln(24, 12, 54, 38, '#e8e0cc', 0.8, 0.6);
    ln(26, 38, 50, 14, '#c8a070', 1.6, 1.2); poly([[50, 14], [55, 9], [53, 15]], mat('steel', 50, 9, 55, 15), 1.1);
    rr(18, 42, 6, 3, 1, '#3a3a40', 1.2);
  }
  function sling() { curve([[10, 8], [18, 30], [28, 44]], '#8a5a30', 1.8); curve([[54, 8], [44, 30], [36, 44]], '#8a5a30', 1.8); ell(32, 46, 8, 5, mat('leather', 24, 41, 40, 51), 1.8); circ(32, 44, 3.4, SH('#9a9080', 32, 44, 3.4), 1.3); circ(10, 8, 2.4, '#6a4424', 1.3); }
  function spear(o) {
    o = o || {};
    haft(8, 60, 46, 14, o.haft || 'wood', 3.4);
    rot(48, 12, Math.PI / 4, () => {
      if (o.tri) { for (const s of [-1, 1]) { ln(s * 5, 4, s * 5, -8, '#3aa8a0', 2.2, 1.6); poly([[s * 5 - 2, -8], [s * 5, -13], [s * 5 + 2, -8]], mat('#3aa8a0', -2, -13, 2, -8), 1.2); } ln(-5, 4, 5, 4, '#3aa8a0', 2.4, 1.6); poly([[-2.4, -6], [0, -17], [2.4, -6]], mat('#5ad0c0', -2, -17, 2, -6), 1.4); rr(-2.2, 2, 4.4, 6, 1, mat('#2a7a70', -2, 2, 2, 8), 1.2); return; }
      poly([[-3.4, 0], [0, -16], [3.4, 0], [0, 3]], mat(o.bl || 'steel', -3.4, -16, 3.4, 3), 1.8);
      hl([[-2.4, -1], [-0.4, -13]], 0.7, 1.1);
      rr(-1.8, 2, 3.6, 5, 1, mat('iron', -2, 2, 2, 7), 1.3);
      if (o.sun) { glow(0, -6, 12, '#ffd040', 0.45); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; ln(Math.cos(a) * 3.6, 4 + Math.sin(a) * 3.6, Math.cos(a) * 6, 4 + Math.sin(a) * 6, '#f8c830', 1.2, 0.8); } }
    });
    if (o.pennant) { poly([[38, 22], [30, 14], [36, 13], [44, 20]], o.pennant, 1.4); poly([[34, 17.5], [32, 15], [36, 13], [38, 16]], '#f0e8d0', 0); }
    if (o.lance) { poly([[22, 48], [14, 40], [26, 30], [32, 38]], mat('#c8c0b0', 14, 30, 32, 48), 1.8); }
  }
  function sickle(o) {
    o = o || {};
    haft(14, 58, 24, 42, 'wood', 4.2);
    x.beginPath(); x.moveTo(24, 41); x.bezierCurveTo(14, 26, 24, 8, 46, 10); x.bezierCurveTo(30, 14, 24, 26, 30, 38); x.closePath(); fs(mat(o.bl || 'steel', 20, 8, 46, 40), 1.8);
    hl([[23, 36], [21, 24], [28, 14], [42, 11]], 0.65, 1.1);
    if (o.glow) glow(30, 22, 18, o.glow, 0.4);
  }
  function scythe() {
    haft(12, 60, 40, 8, 'wood', 3.4); ln(22, 40, 28, 42, '#7a4a26', 2.4, 1.6);
    x.beginPath(); x.moveTo(40, 8); x.bezierCurveTo(30, 2, 14, 4, 6, 14); x.bezierCurveTo(16, 9, 30, 9, 39, 13); x.closePath(); fs(mat('steel', 6, 2, 40, 14), 1.8); hl([[9, 12], [22, 6], [36, 8]], 0.6, 1);
  }
  function pick() { haft(14, 58, 38, 18, 'wood', 4); x.beginPath(); x.moveTo(16, 12); x.quadraticCurveTo(38, 6, 56, 26); x.quadraticCurveTo(38, 13, 18, 17); x.closePath(); fs(mat('iron', 16, 6, 56, 26), 1.8); hl([[20, 13], [38, 10], [52, 22]], 0.5, 1.1); rr(33, 11, 7, 7, 1.5, mat('dark', 33, 11, 40, 18), 1.4); }
  function shovel(o) { o = o || {}; haft(14, 58, 40, 22, o.haft || 'wood', 3.4); ln(10, 55, 18, 61, o.haft === 'dwood' ? '#5a3418' : '#8a5a30', 3.4); rot(44, 18, Math.PI / 4, () => { poly([[-7, 4], [7, 4], [7, -8], [0, -15], [-7, -8]], mat(o.bl || 'iron', -7, -15, 7, 4), 1.8); hl([[-5, 2], [-5, -7], [-1, -12]], 0.5, 1); }); if (o.skull) { circ(40, 21, 3.6, SH('#e8dcc0', 40, 21, 4), 1.2); circ(39, 20.5, 0.8, '#1a1010', 0); circ(41, 20.5, 0.8, '#1a1010', 0); } }
  function mace(o) {
    o = o || {};
    haft(14, 58, 38, 24, o.haft || 'wood', 3.8);
    wrap(15, 55, 19, 49, 3, '#3a2010');
    if (o.club) { blob([[30, 34], [36, 18], [46, 10], [54, 16], [48, 28], [38, 38]], sh('#8a5a30', 30, 10, 54, 38), 2); for (const [a, b] of [[44, 18], [40, 26], [48, 22]]) circ(a, b, 1.6, '#4a2a12', 0.8); hl([[38, 20], [46, 12]], 0.35, 1.4); return; }
    circ(42, 20, 8, SH('#9aa0aa', 42, 20, 8), 2);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; poly([[42 + Math.cos(a - 0.3) * 7, 20 + Math.sin(a - 0.3) * 7], [42 + Math.cos(a) * 12, 20 + Math.sin(a) * 12], [42 + Math.cos(a + 0.3) * 7, 20 + Math.sin(a + 0.3) * 7]], mat('steel', 30, 8, 54, 32), 1.3); }
    spot(39, 17, 2.6, 1.6, 0.6, -0.6);
  }
  function flail() { haft(10, 60, 28, 38, 'wood', 3.8); for (let i = 0; i < 5; i++) ell(30 + i * 2.6, 35 - i * 3.6, 1.6, 1.1, null, 1.3, -0.8, '#8a8e96'); circ(46, 14, 7, SH('#8a8e96', 46, 14, 7), 2); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; poly([[46 + Math.cos(a - 0.3) * 6, 14 + Math.sin(a - 0.3) * 6], [46 + Math.cos(a) * 10.5, 14 + Math.sin(a) * 10.5], [46 + Math.cos(a + 0.3) * 6, 14 + Math.sin(a + 0.3) * 6]], mat('steel', 36, 4, 56, 24), 1.2); } }

  // ============================================================
  // Одежда и доспех
  // ============================================================
  // рубаха/куртка: силуэт с рукавами
  function shirt(col, o) {
    o = o || {};
    const L = o.long ? 60 : 54;
    const body = [[22, 8], [27, 6], [37, 6], [42, 8], [56, 16], [60, 30], [52, 33], [47, 22], [47, L], [17, L], [17, 22], [12, 33], [4, 30], [8, 16]];
    if (o.robe) body.splice(8, 2, [50, 60], [14, 60]);
    poly(body, LG(8, 6, 56, L, tone(col, 0.3), col, tone(col, -0.4)), 2);
    // ворот
    x.beginPath(); x.moveTo(26, 6.5); x.quadraticCurveTo(32, 14, 38, 6.5); fs(tone(col, -0.55), 1.6);
    if (o.lace) { ln(32, 12, 32, 24, tone(col, -0.6), 1, 0); for (let y = 14; y < 24; y += 3) ln(30, y, 34, y + 1.6, '#e8d8b0', 0.8, 0); }
    if (o.trim) { ln(17, L - 3, 47, L - 3, o.trim, 2.4, 0); ln(5, 29, 12, 32, o.trim, 2.4, 0); ln(52, 32, 59, 29, o.trim, 2.4, 0); x.beginPath(); x.moveTo(26, 7); x.quadraticCurveTo(32, 15, 38, 7); x.lineWidth = 2; x.strokeStyle = o.trim; x.stroke(); }
    if (o.embroid) { const R = rng(5); for (let i = 0; i < 6; i++) { const cx = 22 + (i % 3) * 10, cy = L - 7; poly([[cx, cy - 2.4], [cx + 2.4, cy], [cx, cy + 2.4], [cx - 2.4, cy]], o.embroid, 0.8); } for (let i = 0; i < 4; i++) poly([[32, 16 + i * 6 - 2], [34, 16 + i * 6], [32, 16 + i * 6 + 2], [30, 16 + i * 6]], o.embroid, 0.6); }
    if (o.quilt) { for (let y = 14; y < L; y += 5) ln(17.5, y, 46.5, y, 'rgba(0,0,0,0.25)', 1, 0); for (let xx = 22; xx < 46; xx += 6) ln(xx, 10, xx, L - 1, 'rgba(0,0,0,0.18)', 1, 0); }
    if (o.mail) { x.save(); poly(body, null, 0); x.clip(); for (let y = 8; y < L + 2; y += 2.6) for (let xx = 4 + (Math.round(y / 2.6) % 2) * 1.4; xx < 60; xx += 2.8) { x.beginPath(); x.arc(xx, y, 1.3, 0, TAU); x.lineWidth = 0.8; x.strokeStyle = 'rgba(30,30,40,0.55)'; x.stroke(); x.beginPath(); x.arc(xx - 0.3, y - 0.3, 1.1, 3.6, 5.2); x.strokeStyle = 'rgba(255,255,255,0.4)'; x.stroke(); } x.restore(); }
    if (o.scales) { x.save(); poly(body, null, 0); x.clip(); for (let y = 10; y < L + 4; y += 3.6) for (let xx = 4 + (Math.round(y / 3.6) % 2) * 2.2; xx < 62; xx += 4.4) { x.beginPath(); x.arc(xx, y, 2.4, 0, Math.PI); x.fillStyle = LG(xx, y, xx, y + 2.4, tone(o.scales, 0.3), tone(o.scales, -0.3)); x.fill(); x.lineWidth = 0.7; x.strokeStyle = 'rgba(0,0,0,0.5)'; x.stroke(); } x.restore(); }
    if (o.plate) { poly([[19, 12], [45, 12], [46, 36], [32, 44], [18, 36]], mat('steel', 19, 12, 46, 44), 1.8); ln(32, 13, 32, 42, 'rgba(0,0,0,0.25)', 1.2, 0); hl([[21, 15], [23, 32]], 0.6, 1.6); rr(17, 44, 30, 4, 1, mat('iron', 17, 44, 47, 48), 1.4); for (const s of [1, -1]) poly([[32 + s * 10, 8], [32 + s * 24, 13], [32 + s * 25, 22], [32 + s * 14, 18]], mat('steel', 0, 8, 64, 22), 1.6); }
    if (o.fur) { for (const [a, b, c2, d] of [[17, L - 1, 47, L - 1], [8, 16, 4, 30], [56, 16, 60, 30]]) { const n = 9; for (let i = 0; i <= n; i++) { const t = i / n; circ(a + (c2 - a) * t, b + (d - b) * t, 2.6, o.fur, 0.9, 'rgba(60,40,20,0.6)'); } } x.beginPath(); x.moveTo(24, 7); x.quadraticCurveTo(32, 18, 40, 7); x.lineWidth = 5; x.strokeStyle = o.fur; x.stroke(); }
    if (o.belt) { rr(17, 36, 30, 4, 1, o.belt, 1.4); rr(30, 35.5, 5, 5, 1, mat('gold', 30, 35, 35, 40), 1.1); }
    if (o.patches) { rr(20, 40, 8, 7, 1, '#8a7a5a', 1); rr(38, 20, 6, 6, 1, '#6a7a5a', 1); for (const [a, b] of [[24, 40], [41, 20]]) { x.setLineDash([1.4, 1.2]); x.strokeStyle = '#2a2010'; x.lineWidth = 0.7; x.strokeRect(a - 3.6, b + 0.6, 7.6, 6); x.setLineDash([]); } poly([[17, L], [21, L - 5], [24, L], [29, L - 4], [33, L]], '#1c130c', 0); }
    hl([[19, 12], [19, L - 4]], 0.22, 2);
  }
  function pants(col, o) {
    o = o || {};
    poly([[16, 6], [48, 6], [52, 58], [38, 58], [33, 22], [31, 22], [26, 58], [12, 58]], LG(12, 6, 52, 58, tone(col, 0.25), col, tone(col, -0.45)), 2);
    rr(15.5, 5, 33, 5, 1, tone(col, -0.35), 1.6);
    if (o.lace) for (let i = 0; i < 4; i++) ln(30 + i * 1.4, 6, 30 + i * 1.4, 10, '#d8c8a0', 0.6, 0);
    if (o.skirt) { poly([[18, 6], [46, 6], [56, 58], [8, 58]], LG(8, 6, 56, 58, tone(col, 0.25), col, tone(col, -0.45)), 2); for (const xx of [22, 32, 42]) ln(xx, 10, xx + (xx - 32) * 0.5, 56, 'rgba(0,0,0,0.2)', 1.2, 0); ln(9, 54, 55, 54, o.trim || '#c84a4a', 2, 0); rr(17.5, 5, 29, 5, 1, tone(col, -0.35), 1.6); return; }
    hl([[18, 12], [15, 54]], 0.25, 2);
    ln(32, 10, 32, 22, 'rgba(0,0,0,0.3)', 1, 0);
  }
  function boots(col, o) {
    o = o || {};
    for (const dx of [0, 18]) {
      x.save(); x.translate(dx - 4, 0);
      poly([[12, 8], [24, 8], [24, 40], [36, 44], [37, 54], [10, 54]], LG(10, 8, 37, 54, tone(col, 0.25), col, tone(col, -0.5)), 2);
      rr(9, 52, 29, 4, 1.5, '#2a1a10', 1.6);
      if (o.fur) { rr(10, 5, 16, 8, 3, '#e8dcc8', 1.6); for (let i = 0; i < 5; i++) circ(12 + i * 3, 12, 1.8, '#d8ccb8', 0); }
      else ln(12, 11, 24, 11, tone(col, -0.5), 1.6, 0);
      if (o.bast) { x.save(); poly([[12, 8], [24, 8], [24, 40], [36, 44], [37, 54], [10, 54]], null, 0); x.clip(); for (let i = -10; i < 60; i += 4) { ln(i, 8, i + 30, 56, 'rgba(90,60,20,0.55)', 1.2, 0); ln(i + 30, 8, i, 56, 'rgba(255,240,190,0.35)', 1, 0); } x.restore(); }
      hl([[14, 14], [14, 48]], 0.3, 1.6);
      x.restore();
    }
  }
  function gloves(col, o) {
    o = o || {};
    for (const [dx, f] of [[-1, 1], [1, -1]]) {
      x.save(); x.translate(32 + dx * 11, 34); x.scale(f, 1);
      if (o.mitten) blob([[-8, 22], [-9, 4], [-12, -4], [-9, -8], [-5, -2], [-5, -16], [3, -20], [9, -12], [8, 22]], LG(-10, -20, 9, 22, tone(col, 0.3), col, tone(col, -0.45)), 1.8);
      else poly([[-8, 22], [-8, 2], [-12, -6], [-9, -9], [-5, -3], [-5, -18], [-2, -19], [-1, -6], [0, -21], [3, -21], [3, -6], [5, -18], [8, -17], [8, 22]], o.metal ? mat('steel', -12, -21, 8, 22) : LG(-12, -21, 8, 22, tone(col, 0.3), col, tone(col, -0.45)), 1.8);
      rr(-9, 14, 18, 8, 2, o.metal ? mat('iron', -9, 14, 9, 22) : tone(col, -0.3), 1.5);
      if (o.mitten) for (let i = 0; i < 3; i++) ln(-7, 16 + i * 2, 7, 16 + i * 2, o.pat || '#c84a4a', 1, 0);
      if (o.metal) for (const y of [-2, 4, 10]) ln(-8, y, 8, y, 'rgba(0,0,0,0.35)', 1, 0);
      x.restore();
    }
  }
  function cloak(col, o) {
    o = o || {};
    poly([[24, 8], [40, 8], [50, 30], [58, 60], [6, 60], [14, 30]], LG(6, 8, 58, 60, tone(col, 0.3), col, tone(col, -0.5)), 2);
    for (const xx of [20, 32, 44]) curve([[xx + (xx - 32) * 0.1, 14], [xx + (xx - 32) * 0.4, 36], [xx + (xx - 32) * 0.7, 58]], 'rgba(0,0,0,0.22)', 1.6, 0);
    x.beginPath(); x.moveTo(20, 9); x.quadraticCurveTo(32, 22, 44, 9); x.quadraticCurveTo(32, 14, 20, 9); fs(o.lining || tone(col, -0.5), 1.6);
    if (o.fur) { for (let i = 0; i <= 10; i++) circ(19 + i * 2.6, 10 + Math.sin(i / 10 * Math.PI) * 6, 2.6, o.fur, 0.8, 'rgba(60,40,20,0.5)'); for (let i = 0; i <= 13; i++) circ(7 + i * 3.9, 59, 2.4, o.fur, 0.8, 'rgba(60,40,20,0.5)'); }
    if (o.feathers) { const R = rng(11); for (let i = 0; i < 26; i++) { const cx = 12 + R() * 40, cy = 18 + R() * 40; ell(cx, cy, 2, 4.4, i % 2 ? '#c89a5a' : '#8a6a3a', 0.8, (cx - 32) * 0.02); } }
    if (o.frost) { const R = rng(4); for (let i = 0; i < 9; i++) star(12 + R() * 40, 18 + R() * 38, 1.6 + R() * 1.4, 'rgba(240,250,255,0.9)'); }
    if (o.storm) { poly([[30, 20], [24, 34], [30, 34], [26, 48], [38, 30], [32, 30], [36, 20]], '#fff4a0', 1.2); }
    circ(32, 11, 3, mat(o.clasp || 'gold', 29, 8, 35, 14), 1.4);
    hl([[16, 32], [10, 56]], 0.25, 2);
  }
  function hood(col, o) {
    o = o || {};
    blob([[32, 4], [50, 14], [54, 36], [52, 56], [12, 56], [10, 36], [14, 14]], LG(10, 4, 54, 56, tone(col, 0.3), col, tone(col, -0.5)), 2);
    blob([[32, 18], [42, 26], [42, 44], [32, 50], [22, 44], [22, 26]], RG(32, 34, 2, 18, '#0a0604', '#1e140c', '#3a2a1a'), 1.6);
    hl([[18, 18], [14, 40]], 0.25, 2);
  }
  function helm(o) {
    o = o || {};
    if (o.great) { rr(14, 8, 36, 46, 10, mat('steel', 14, 8, 50, 54), 2); rr(16, 26, 32, 3.2, 1, '#1a1a20', 0); for (let i = 0; i < 6; i++) circ(22 + i * 4, 38, 0.9, '#1a1a20', 0); ln(32, 9, 32, 25, 'rgba(0,0,0,0.25)', 1.2, 0); hl([[18, 12], [17, 46]], 0.6, 1.6); return; }
    x.beginPath(); x.moveTo(12, 44); x.lineTo(12, 30); x.bezierCurveTo(12, 8, 52, 8, 52, 30); x.lineTo(52, 44); x.closePath(); fs(mat('steel', 12, 8, 52, 44), 2);
    rr(10, 40, 44, 6, 2, mat('iron', 10, 40, 54, 46), 1.6);
    rr(29.5, 30, 5, 18, 1.5, mat('steel', 29, 30, 35, 48), 1.4);
    ln(32, 10, 32, 30, 'rgba(0,0,0,0.25)', 1.4, 0);
    for (let i = 0; i < 7; i++) circ(14 + i * 6, 43, 0.9, '#e8ecf2', 0.6);
    hl([[16, 30], [20, 16], [28, 11]], 0.65, 1.6);
  }

  // ============================================================
  // Сосуды
  // ============================================================
  function bottle(liq, o) {
    o = o || {};
    const sh2 = o.shape || 'round';
    shadow(32, 60, 16, 3);
    let body;
    const bp = () => {
    x.beginPath();
    if (sh2 === 'round') { x.moveTo(28, 6); x.lineTo(36, 6); x.lineTo(36, 22); x.bezierCurveTo(50, 26, 52, 46, 44, 54); x.quadraticCurveTo(32, 62, 20, 54); x.bezierCurveTo(12, 46, 14, 26, 28, 22); x.closePath(); body = [18, 30, 46, 58]; }
    else if (sh2 === 'tall') { x.moveTo(29, 4); x.lineTo(35, 4); x.lineTo(35, 16); x.quadraticCurveTo(42, 18, 42, 26); x.lineTo(42, 56); x.quadraticCurveTo(32, 60, 22, 56); x.lineTo(22, 26); x.quadraticCurveTo(22, 18, 29, 16); x.closePath(); body = [22, 26, 42, 58]; }
    else if (sh2 === 'square') { x.moveTo(28, 6); x.lineTo(36, 6); x.lineTo(36, 18); x.lineTo(46, 22); x.lineTo(46, 56); x.lineTo(18, 56); x.lineTo(18, 22); x.lineTo(28, 18); x.closePath(); body = [18, 22, 46, 56]; }
    else if (sh2 === 'vial') { x.moveTo(27, 6); x.lineTo(37, 6); x.lineTo(37, 50); x.quadraticCurveTo(32, 60, 27, 50); x.closePath(); body = [27, 14, 37, 56]; }
    else if (sh2 === 'heart') { x.moveTo(29, 6); x.lineTo(35, 6); x.lineTo(35, 18); x.bezierCurveTo(46, 12, 56, 26, 44, 40); x.lineTo(32, 56); x.lineTo(20, 40); x.bezierCurveTo(8, 26, 18, 12, 29, 18); x.closePath(); body = [12, 22, 52, 56]; }
    else if (sh2 === 'gourd') { x.moveTo(29, 6); x.lineTo(35, 6); x.lineTo(35, 14); x.bezierCurveTo(42, 16, 42, 28, 37, 30); x.bezierCurveTo(50, 34, 50, 56, 32, 57); x.bezierCurveTo(14, 56, 14, 34, 27, 30); x.bezierCurveTo(22, 28, 22, 16, 29, 14); x.closePath(); body = [16, 30, 48, 57]; }
    else { x.moveTo(26, 8); x.lineTo(38, 8); x.lineTo(38, 16); x.bezierCurveTo(52, 20, 54, 50, 46, 56); x.lineTo(18, 56); x.bezierCurveTo(10, 50, 12, 20, 26, 16); x.closePath(); body = [14, 20, 50, 56]; }
    };
    bp(); x.save(); x.clip();
    x.fillStyle = 'rgba(210,230,240,0.22)'; x.fillRect(0, 0, 64, 64);
    const lv = body[1] + (body[3] - body[1]) * (1 - (o.level == null ? 0.62 : o.level));
    x.fillStyle = LG(body[0], lv, body[2], body[3], tone(liq, 0.25), liq, tone(liq, -0.55)); x.fillRect(0, lv, 64, 64);
    ell((body[0] + body[2]) / 2, lv, (body[2] - body[0]) / 2, 2.2, tone(liq, 0.45), 0);
    if (o.bubbles) { const R = rng(hash(liq)); for (let i = 0; i < 6; i++) circ(body[0] + 4 + R() * (body[2] - body[0] - 8), lv + 3 + R() * (body[3] - lv - 6), 0.8 + R() * 1.4, null, 0.7, 'rgba(255,255,255,0.7)'); }
    if (o.swirl) { x.beginPath(); x.arc(32, (lv + body[3]) / 2, 5, 0, 5); x.lineWidth = 1.3; x.strokeStyle = o.swirl; x.stroke(); }
    if (o.inner) o.inner();
    x.restore();
    bp(); x.lineWidth = 2; x.strokeStyle = O; x.stroke();
    // блики на стекле
    hl([[body[0] + 3, body[1] + 4], [body[0] + 2.4, body[3] - 6]], 0.6, 1.8); spot(body[2] - 5, body[1] + 5, 1.2, 2.4, 0.4);
    // пробка
    if (o.stop === 'gold') { rr(27, 1.5, 10, 6, 2, mat('gold', 27, 1, 37, 8), 1.6); circ(32, 1.5, 2.4, mat('gold', 30, -1, 34, 4), 1.2); }
    else if (o.stop === 'wax') { rr(27, 2, 10, 6, 2, '#a01818', 1.6); blob([[26, 7], [30, 10], [34, 8], [38, 11], [38, 6], [26, 6]], '#a01818', 0); }
    else if (o.stop === 'fuse') { rr(27.5, 2, 9, 6, 2, '#8a6a40', 1.6); curve([[32, 2], [36, -2], [40, 0], [42, -3]], '#3a2a1a', 1.2); glow(42, -2, 6, '#ffb040', 0.9); }
    else if (o.stop !== false) { rr(27.5, 2, 9, 6.5, 2, LG(27, 2, 37, 9, '#d8a870', '#8a5a30'), 1.6); for (let i = 0; i < 3; i++) circ(29.5 + i * 2.5, 4 + (i % 2), 0.5, '#5a3418', 0); }
    if (o.label) { rr(body[0] + 4, (body[1] + body[3]) / 2 - 2, body[2] - body[0] - 8, 10, 1, '#efe2c0', 1.2); o.label((body[0] + body[2]) / 2, (body[1] + body[3]) / 2 + 3); }
    if (o.string) { ln(28, 10, 36, 10, '#c8b080', 1.2, 0.6); }
    if (o.glow) glow(32, (lv + body[3]) / 2, 22, o.glow, 0.35);
  }
  function mug(liq, o) {
    o = o || {};
    shadow(30, 58, 18, 3);
    const m = o.m || 'wood';
    // ручка
    x.beginPath(); x.moveTo(44, 24); x.bezierCurveTo(58, 24, 58, 46, 44, 46); x.lineWidth = 7; x.strokeStyle = O; x.stroke(); x.lineWidth = 4.4; x.strokeStyle = mat(m, 44, 24, 58, 46); x.stroke();
    rr(12, 16, 34, 42, 4, mat(m, 12, 16, 46, 58), 2);
    if (m === 'wood') { for (const y of [24, 48]) rr(11, y, 36, 3.4, 1, mat('iron', 11, y, 47, y + 3), 1.3); for (const xx of [20, 29, 38]) ln(xx, 17, xx, 57, 'rgba(0,0,0,0.25)', 1, 0); }
    ell(29, 17, 17, 4.2, tone(liq, -0.2), 1.8);
    if (o.foam) { blob([[12, 18], [14, 10], [22, 8], [30, 11], [38, 7], [46, 12], [46, 19], [29, 22]], LG(0, 6, 0, 22, '#ffffff', '#efe6cc'), 1.6); for (const [a, b] of [[20, 13], [33, 12], [40, 14]]) circ(a, b, 1.3, null, 0.6, 'rgba(160,140,100,0.6)'); }
    else ell(29, 17.5, 14, 3, LG(0, 14, 0, 20, tone(liq, 0.35), liq), 0);
    if (o.steam) steam(29, 10);
    hl([[16, 22], [16, 52]], 0.35, 2);
  }
  let PXM = false; // рисуем для пиксельного значка — пар крупнее и проще
  function steam(cx, cy) { if (PXM) { for (const i of [-1, 1]) { x.beginPath(); x.moveTo(cx + i * 5, cy + 1); x.bezierCurveTo(cx + i * 5 - 5, cy - 4, cx + i * 5 + 5, cy - 8, cx + i * 5, cy - 14); x.lineWidth = 4.4; x.strokeStyle = 'rgba(255,255,255,0.62)'; x.stroke(); } return; } for (let i = -1; i <= 1; i++) { x.beginPath(); x.moveTo(cx + i * 6, cy); x.bezierCurveTo(cx + i * 6 - 4, cy - 4, cx + i * 6 + 4, cy - 7, cx + i * 6, cy - 11); x.lineWidth = 2.4; x.strokeStyle = 'rgba(255,255,255,0.55)'; x.stroke(); } }
  function jug(liq, o) {
    o = o || {};
    shadow(32, 60, 18, 3);
    x.beginPath(); x.moveTo(44, 18); x.bezierCurveTo(58, 20, 56, 40, 46, 44); x.lineWidth = 6.4; x.strokeStyle = O; x.stroke(); x.lineWidth = 4; x.strokeStyle = o.body || '#c87a48'; x.stroke();
    x.beginPath(); x.moveTo(22, 8); x.lineTo(42, 8); x.lineTo(40, 16); x.bezierCurveTo(54, 24, 54, 52, 44, 58); x.lineTo(20, 58); x.bezierCurveTo(10, 52, 10, 24, 24, 16); x.closePath();
    fs(SH(o.body || '#c87a48', 30, 36, 24), 2);
    poly([[23, 8], [17, 6], [23, 12]], o.body || '#c87a48', 1.4);
    ell(32, 8.5, 10, 2.6, liq, 1.6);
    if (o.band) { ln(13, 34, 51, 34, o.band, 2.6, 0); }
    if (o.mark) o.mark(32, 42);
    hl([[18, 24], [16, 48]], 0.4, 2);
  }
  function cup(liq, o) {
    o = o || {};
    shadow(32, 58, 22, 3);
    ell(32, 54, 22, 5, mat(o.saucer || '#e8e4dc', 10, 49, 54, 59), 1.8);
    x.beginPath(); x.moveTo(14, 30); x.quadraticCurveTo(16, 54, 32, 54); x.quadraticCurveTo(48, 54, 50, 30); x.closePath(); fs(SH(o.body || '#f0ece4', 30, 40, 22), 2);
    x.beginPath(); x.moveTo(49, 35); x.bezierCurveTo(58, 34, 58, 46, 46, 46); x.lineWidth = 4.6; x.strokeStyle = O; x.stroke(); x.lineWidth = 2.4; x.strokeStyle = o.body || '#f0ece4'; x.stroke();
    ell(32, 30, 18, 4.4, liq, 1.8);
    if (o.pat) { for (let i = 0; i < 5; i++) circ(20 + i * 6, 40, 1.4, o.pat, 0); }
    if (o.steam) steam(32, 24);
  }
  function goblet(liq, o) {
    o = o || {};
    shadow(32, 60, 14, 2.6);
    ell(32, 57, 12, 3.4, mat(o.m || 'silver', 20, 54, 44, 60), 1.8);
    rr(30, 38, 4, 18, 1.4, mat(o.m || 'silver', 30, 38, 34, 56), 1.4); circ(32, 44, 3, mat(o.m || 'silver', 29, 41, 35, 47), 1.2);
    x.beginPath(); x.moveTo(16, 12); x.quadraticCurveTo(16, 38, 32, 38); x.quadraticCurveTo(48, 38, 48, 12); x.closePath(); fs(mat(o.m || 'silver', 16, 12, 48, 38), 2);
    ell(32, 12, 16, 4, LG(16, 8, 48, 16, tone(liq, 0.3), liq, tone(liq, -0.4)), 1.8);
    if (o.slice) { ell(42, 9, 5, 5, '#f8a830', 1.3); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; ln(42, 9, 42 + Math.cos(a) * 4, 9 + Math.sin(a) * 4, '#ffe0a0', 0.6, 0); } }
    if (o.steam) steam(30, 5);
    hl([[19, 16], [22, 30]], 0.6, 1.6);
    if (o.gems) { for (const [a, c] of [[24, '#c83040'], [32, '#3a8ad8'], [40, '#30b050']]) circ(a, 26, 1.8, SH(c, a, 26, 2), 1); }
  }
  function bowl(fill, o) {
    o = o || {};
    shadow(32, 56, 24, 3.4);
    ell(32, 30, 25, 7, tone(fill, -0.2), 1.8);
    x.save(); x.beginPath(); x.ellipse(32, 30, 23, 5.6, 0, 0, TAU); x.clip(); x.fillStyle = RG(30, 29, 1, 24, tone(fill, 0.3), fill, tone(fill, -0.35)); x.fillRect(0, 20, 64, 20); if (o.inner) o.inner(); x.restore();
    x.beginPath(); x.moveTo(7, 30); x.bezierCurveTo(8, 50, 20, 56, 32, 56); x.bezierCurveTo(44, 56, 56, 50, 57, 30); x.bezierCurveTo(50, 37, 14, 37, 7, 30); fs(mat(o.m || 'lwood', 7, 30, 57, 56), 2);
    if (o.band) ln(11, 42, 53, 42, o.band, 1.8, 0);
    hl([[11, 34], [18, 48]], 0.35, 2);
    if (o.spoon) { ln(40, 26, 54, 10, '#c8a070', 2.6, 1.6); }
    if (o.steam) steam(32, 22);
  }
  function plate(o) { shadow(32, 54, 26, 3); ell(32, 44, 27, 10, mat(o && o.m || '#e8e4dc', 5, 34, 59, 54), 1.8); ell(32, 43, 19, 6.4, null, 1, 0, 'rgba(0,0,0,0.18)'); }
  function board() { shadow(32, 54, 26, 3); rr(6, 38, 52, 12, 4, mat('lwood', 6, 38, 58, 50), 1.8); circ(52, 44, 1.6, '#4a2a12', 0.8); for (let i = 0; i < 3; i++) ln(10, 41 + i * 3, 46, 41 + i * 3, 'rgba(120,80,40,0.3)', 0.8, 0); }

  // ============================================================
  // Еда
  // ============================================================
  function loaf(o) {
    o = o || {};
    shadow(32, 52, 26, 4);
    blob([[6, 40], [8, 26], [20, 16], [44, 16], [56, 26], [58, 40], [48, 48], [16, 48]], LG(0, 14, 0, 50, o.top || '#e8b060', o.mid || '#c07a30', o.bot || '#7a4418'), 2);
    for (const a of [-14, -4, 6, 16]) { x.beginPath(); x.moveTo(32 + a - 4, 20); x.quadraticCurveTo(32 + a + 1, 26, 32 + a + 2, 36); x.lineWidth = 3; x.strokeStyle = o.slash || '#f8dca0'; x.stroke(); x.lineWidth = 0.8; x.strokeStyle = 'rgba(90,50,20,0.6)'; x.stroke(); }
    spot(20, 22, 8, 2.6, 0.3, -0.25);
    if (o.flour) { const R = rng(9); for (let i = 0; i < 30; i++) circ(12 + R() * 40, 18 + R() * 16, 0.5, 'rgba(255,255,255,0.7)', 0); }
  }
  function fishShape(cx, cy, s, o) {
    o = o || {};
    x.save(); x.translate(cx, cy); x.scale(s, s); x.rotate(o.r || 0);
    poly([[18, 0], [28, -9], [26, 0], [28, 9]], LG(18, -9, 28, 9, o.fin || '#6a8a9a', tone(o.fin || '#6a8a9a', -0.4)), 1.8);
    poly([[-2, -7], [6, -13], [12, -7]], o.fin || '#6a8a9a', 1.4);
    poly([[2, 6], [8, 11], [10, 6]], o.fin || '#6a8a9a', 1.2);
    ell(0, 0, 20, 8, LG(0, -8, 0, 8, o.back || '#3e5e6a', o.side || '#9ab8c8', o.belly || '#f0f4f4'), 1.9);
    if (o.spots) { const R = rng(3); for (let i = 0; i < 9; i++) ell(-10 + R() * 22, -4 + R() * 6, 1.4, 1, o.spots, 0); }
    if (o.grill) for (let i = -2; i <= 2; i++) ln(i * 6 - 2, -7, i * 6 + 3, 7, 'rgba(50,20,8,0.75)', 1.6, 0);
    for (let i = 0; i < 5; i++) { x.beginPath(); x.arc(-4 + i * 4, -1, 3, -1.2, 1.2); x.lineWidth = 0.7; x.strokeStyle = 'rgba(255,255,255,0.25)'; x.stroke(); }
    x.beginPath(); x.arc(-11, 0, 6, -1.1, 1.1); x.lineWidth = 1; x.strokeStyle = 'rgba(20,30,30,0.55)'; x.stroke();
    circ(-15, -2, 2, o.cooked ? '#f0e0c0' : '#f4f0e0', 0.9); circ(-15.4, -2, 1, '#101010', 0);
    spot(-4, -4.5, 8, 1.4, 0.35);
    x.restore();
  }
  function meat(o) {
    o = o || {};
    shadow(32, 54, 24, 3.4);
    if (o.bone !== false) { ln(40, 40, 54, 50, '#f2ead8', 5.4); circ(55, 48, 3.2, '#f2ead8', 1.6); circ(53, 52.5, 3.2, '#f2ead8', 1.6); }
    blob([[8, 32], [14, 16], [32, 12], [46, 18], [50, 34], [40, 46], [18, 46]], LG(0, 12, 0, 46, o.top || '#e05048', o.mid || '#b02828', o.bot || '#6a1410'), 2);
    if (o.fat !== false) { x.beginPath(); x.moveTo(12, 24); x.quadraticCurveTo(26, 28, 38, 18); x.lineWidth = 2.6; x.strokeStyle = o.fat || '#f4e0d0'; x.stroke(); x.beginPath(); x.moveTo(16, 36); x.quadraticCurveTo(30, 34, 44, 38); x.lineWidth = 1.6; x.stroke(); }
    if (o.grill) for (let i = 0; i < 4; i++) ln(14 + i * 8, 18, 20 + i * 8, 42, 'rgba(40,14,6,0.7)', 2, 0);
    spot(22, 18, 7, 2, 0.35, -0.2);
  }
  function berries(col, o) {
    o = o || {};
    shadow(32, 54, 22, 3);
    if (o.leaves !== false) { for (const [a, b, r] of [[16, 18, -0.7], [44, 16, 0.6]]) { rot(a, b, r, () => blob([[0, 6], [-5, 0], [0, -8], [5, 0]], LG(-5, -8, 5, 6, '#7ac860', '#3a8a2a'), 1.5)); } }
    const R = rng(hash(col)), pts = [];
    for (let i = 0; i < (o.n || 11); i++) pts.push([16 + R() * 32, 24 + R() * 26, (o.r || 5) * (0.8 + R() * 0.4)]);
    pts.sort((a, b) => a[1] - b[1]);
    for (const [a, b, r] of pts) { circ(a, b, r, SH(col, a, b, r), 1.5); spot(a - r * 0.35, b - r * 0.35, r * 0.28, r * 0.22, 0.7); if (o.bloom) circ(a, b, r * 0.92, 'rgba(200,210,255,0.18)', 0); if (o.crown) poly([[a - 1.4, b - r + 0.4], [a, b - r - 1.4], [a + 1.4, b - r + 0.4]], '#2a1a20', 0); }
  }
  function mushroom(cx, cy, s, cap, o) {
    o = o || {};
    x.save(); x.translate(cx, cy); x.scale(s, s);
    blob([[-5, 18], [-4, 0], [4, 0], [5, 18]], LG(-5, 0, 5, 0, '#fffaf0', o.stem || '#e8dcc0', '#b8a888'), 1.6);
    if (o.ring) ell(0, 4, 5.4, 1.6, '#f4f0e8', 1);
    x.beginPath(); if (o.flat) { x.moveTo(-14, 2); x.quadraticCurveTo(-10, -8, 0, -9); x.quadraticCurveTo(10, -8, 14, 2); x.quadraticCurveTo(0, 5, -14, 2); } else { x.moveTo(-14, 2); x.bezierCurveTo(-14, -16, 14, -16, 14, 2); x.quadraticCurveTo(0, 5, -14, 2); }
    fs(LG(-14, -14, 14, 4, tone(cap, 0.35), cap, tone(cap, -0.45)), 1.8);
    if (o.dots) for (const [a, b] of [[-7, -5], [0, -9], [6, -5], [-2, -3], [9, -1]]) ell(a, b, 1.6, 1.2, '#fff8f0', 0.6);
    spot(-6, -7, 4, 1.6, 0.4, -0.4);
    x.restore();
  }
  function herbBundle(o) {
    // пучок трав, перевязанный бечёвкой
    const R = rng(hash(o.k || 'h'));
    const n = o.n || 5;
    for (let i = 0; i < n; i++) {
      const bx = 32 + (i - (n - 1) / 2) * 1.6, tx = 32 + (i - (n - 1) / 2) * (o.spread || 6) + (R() - 0.5) * 3, ty = 8 + R() * 6;
      curve([[bx, 58], [bx + (tx - bx) * 0.4, 36], [tx, ty]], o.stem || '#4a7a30', 1.4, 1.2);
      if (o.leaf) for (let k = 1; k <= (o.lc || 4); k++) { const t = k / ((o.lc || 4) + 1), lx = bx + (tx - bx) * (0.4 + t * 0.6) * t * 1.1, ly = 58 + (ty - 58) * t; o.leaf(lx, ly, (k % 2 ? -1 : 1), R); }
      if (o.top) o.top(tx, ty, R, i);
    }
    if (o.root) o.root();
    rr(27.5, 44, 9, 5, 1.5, '#c8a870', 1.4); ln(28, 46.5, 36, 46.5, '#8a6a40', 0.7, 0);
  }
  const leafL = (col, l, w) => (lx, ly, s) => rot(lx, ly, s * 0.9, () => blob([[0, 0], [-w, -l * 0.45], [0, -l], [w, -l * 0.45]], LG(-w, -l, w, 0, tone(col, 0.35), col, tone(col, -0.35)), 1));
  const flower = (col, r, petals, center) => (tx, ty) => { for (let i = 0; i < (petals || 6); i++) { const a = i / (petals || 6) * TAU; ell(tx + Math.cos(a) * r, ty + Math.sin(a) * r, r * 0.8, r * 0.45, col, 0.7, a); } circ(tx, ty, r * 0.55, center || '#f0c030', 0.7); };

  // ============================================================
  // Мелочи, украшения, материалы
  // ============================================================
  function ring(m, gem, o) { o = o || {}; shadow(32, 54, 16, 3); x.beginPath(); x.ellipse(32, 38, 15, 12, 0, 0, TAU); x.lineWidth = 8.4; x.strokeStyle = O; x.stroke(); x.lineWidth = 5.2; x.strokeStyle = mat(m, 17, 26, 47, 50); x.stroke(); x.beginPath(); x.ellipse(32, 37, 14, 11, 0, 3.6, 5.4); x.lineWidth = 1.4; x.strokeStyle = 'rgba(255,255,255,0.6)'; x.stroke(); if (gem) { rr(26, 18, 12, 10, 2, mat(m, 26, 18, 38, 28), 1.6); poly([[27, 22], [32, 15], [37, 22], [32, 28]], LG(27, 15, 37, 28, '#ffffff', gem, tone(gem, -0.5)), 1.6); spot(30, 19.5, 1.4, 0.9, 0.8); } if (o.seal) { rr(24, 16, 16, 12, 3, mat(m, 24, 16, 40, 28), 1.8); ln(28, 20, 36, 24, tone('#8a6010', -0.3), 1, 0); ln(36, 20, 28, 24, tone('#8a6010', -0.3), 1, 0); } }
  function pendant(chain, body) { x.beginPath(); x.moveTo(12, 6); x.bezierCurveTo(14, 30, 50, 30, 52, 6); x.lineWidth = 1.6; x.strokeStyle = chain || '#d8b040'; x.setLineDash([2, 1.2]); x.stroke(); x.setLineDash([]); body(32, 40); }
  function coin(cx, cy, r, m, o) { o = o || {}; ell(cx, cy + 1.6, r, r * 0.95, tone(MAT[m] ? MAT[m][2] : m, -0.2), 1.8); circ(cx, cy, r, mat(m, cx - r, cy - r, cx + r, cy + r), 1.8); circ(cx, cy, r * 0.72, null, 1, 0, 'rgba(0,0,0,0.3)'); if (o.hole) circ(cx, cy, r * 0.25, '#1a120a', 1.2); else if (o.face !== false) { blob([[cx - 2, cy - 4], [cx + 3, cy - 4], [cx + 4, cy + 1], [cx + 1, cy + 4], [cx - 3, cy + 3]], 'rgba(0,0,0,0.2)', 0); } spot(cx - r * 0.4, cy - r * 0.45, r * 0.3, r * 0.15, 0.7, -0.6); }
  function gem(cx, cy, r, col, o) { o = o || {}; if (o.glow) glow(cx, cy, r * 2.4, col, 0.45); const n = o.n || 6, pts = [], ins = []; for (let i = 0; i < n; i++) { const a = i / n * TAU - Math.PI / 2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * (o.tall || 1)]); ins.push([cx + Math.cos(a) * r * 0.5, cy + Math.sin(a) * r * 0.5 * (o.tall || 1) - r * 0.08]); } poly(pts, RG(cx - r * 0.3, cy - r * 0.3, r * 0.1, r * 1.3, '#ffffff', col, tone(col, -0.6)), 1.8); for (let i = 0; i < n; i++) poly([pts[i], pts[(i + 1) % n], ins[(i + 1) % n], ins[i]], i % 2 ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.18)', 0.6, 'rgba(255,255,255,0.35)'); poly(ins, 'rgba(255,255,255,0.25)', 0.8, 'rgba(255,255,255,0.6)'); star(cx - r * 0.3, cy - r * 0.35, r * 0.35, '#ffffff', 0.9); }
  function crystals(col, o) { o = o || {}; shadow(32, 56, 20, 3); if (o.glow !== false) glow(32, 34, 28, col, 0.35); for (const [a, h, w] of [[-0.45, 24, 6], [0.4, 22, 5.4], [0, 34, 7], [-0.15, 16, 4.6], [0.7, 14, 4]]) rot(32, 54, a, () => { poly([[-w, 0], [-w, -h + w], [0, -h], [w, -h + w], [w, 0]], LG(-w, -h, w, 0, '#ffffff', col, tone(col, -0.55)), 1.6); ln(0, -h + 1, 0, -2, 'rgba(255,255,255,0.45)', 1, 0); }); }
  function rock(col, o) { o = o || {}; shadow(32, 54, 22, 3.4); blob([[8, 42], [12, 24], [26, 12], [44, 14], [56, 28], [52, 48], [30, 52]], SH(col, 30, 32, 26), 2); const R = rng(hash(col)); for (let i = 0; i < 6; i++) { const a = 14 + R() * 36, b = 18 + R() * 28; ln(a, b, a + 4 + R() * 4, b + (R() - 0.5) * 6, 'rgba(0,0,0,0.25)', 1, 0); } if (o.veins) for (let i = 0; i < (o.vn || 7); i++) { const a = 16 + R() * 32, b = 20 + R() * 24; blob([[a, b - 2.4], [a + 3, b], [a, b + 2.4], [a - 3, b]], SH(o.veins, a, b, 3), 1); } hl([[16, 24], [28, 14]], 0.3, 1.8); if (o.sparks) for (let i = 0; i < 6; i++) star(16 + R() * 32, 18 + R() * 26, 1.6 + R(), o.sparks); }
  function scroll(o) { o = o || {}; shadow(32, 54, 24, 3); rr(10, 14, 44, 36, 2, LG(10, 14, 54, 50, '#f4ead0', '#e2d2a8'), 1.8); for (const xx of [10, 54]) { ell(xx, 32, 4, 19, mat('lwood', xx - 4, 13, xx + 4, 51), 1.6); circ(xx, 12, 2.4, '#8a5a30', 1.2); circ(xx, 52, 2.4, '#8a5a30', 1.2); } for (let i = 0; i < 6; i++) ln(16, 20 + i * 4.4, 48 - (i % 3) * 5, 20 + i * 4.4, o.ink || 'rgba(70,50,30,0.6)', 1, 0); if (o.seal) { circ(40, 44, 4.4, o.seal, 1.4); star(40, 44, 2, 'rgba(255,255,255,0.4)'); } if (o.burnt) { blob([[44, 14], [56, 14], [56, 26], [50, 22], [46, 18]], '#3a2410', 0); ln(44, 15, 54, 25, '#c86020', 1, 0); } }
  function letter(seal, o) { o = o || {}; shadow(32, 54, 24, 3); rr(8, 16, 48, 34, 2, LG(8, 16, 56, 50, '#f6eed8', '#dccca0'), 1.8); poly([[8, 16], [32, 36], [56, 16]], null, 1.2, 'rgba(90,70,40,0.6)'); ln(8, 50, 26, 32, 'rgba(90,70,40,0.4)', 1, 0); ln(56, 50, 38, 32, 'rgba(90,70,40,0.4)', 1, 0); blob([[27, 33], [32, 29], [37, 33], [36, 39], [28, 39]], SH(seal, 32, 34, 6), 1.4); if (o.heart) { x.save(); x.translate(32, 34); x.scale(0.5, 0.5); heartPath(0, 0, 8); fs('rgba(255,200,200,0.5)', 0); x.restore(); } else star(32, 34, 2.4, 'rgba(255,255,255,0.35)'); if (o.ribbon) { ln(8, 26, 56, 26, o.ribbon, 2.4, 0); } }
  function heartPath(cx, cy, r) { x.beginPath(); x.moveTo(cx, cy + r * 0.9); x.bezierCurveTo(cx - r * 1.4, cy - r * 0.2, cx - r * 0.6, cy - r * 1.2, cx, cy - r * 0.4); x.bezierCurveTo(cx + r * 0.6, cy - r * 1.2, cx + r * 1.4, cy - r * 0.2, cx, cy + r * 0.9); x.closePath(); }
  function book(col, o) {
    o = o || {};
    shadow(32, 56, 24, 3.4);
    poly([[14, 12], [50, 8], [54, 50], [18, 56]], LG(14, 8, 54, 56, '#f4ecd4', '#d8c8a0'), 1.6);
    poly([[10, 10], [46, 6], [50, 50], [14, 54]], LG(10, 6, 50, 54, tone(col, 0.3), col, tone(col, -0.45)), 2);
    poly([[10, 10], [14, 9.5], [18, 53.5], [14, 54]], tone(col, -0.5), 1.2);
    for (const t of [0.22, 0.78]) { const a = [10 + 4 * t, 10 + 44 * t], b = [46 + 4 * t, 6 + 44 * t]; ln(a[0] + 2, a[1], b[0], b[1], o.band || '#c8a040', 1.4, 0); }
    if (o.emblem) o.emblem(31, 30);
    else { rr(22, 20, 16, 14, 2, null, 1.2, o.band || '#c8a040'); }
    if (o.lock) { rr(46, 26, 6, 8, 1, mat('gold', 46, 26, 52, 34), 1.2); }
    hl([[14, 14], [17, 50]], 0.25, 1.6);
  }

  function bagArt(k, o) {
    o = o || {};
    const c = o.col || '#8a5a30';
    shadow(32, 58, 24, 3.4);
    if (k === 'pouch') { blob([[16, 22], [12, 40], [18, 54], [46, 54], [52, 40], [48, 22]], SH(c, 30, 38, 24), 2); poly([[18, 14], [46, 14], [48, 24], [16, 24]], tone(c, -0.25), 1.8); curve([[18, 22], [32, 27], [46, 22]], o.cord || '#d8c090', 1.8, 1.4); if (o.coins) coin(42, 18, 5, 'gold'); if (o.emb) for (let i = 0; i < 5; i++) star(20 + i * 6, 40, 1.8, o.emb); if (o.herb) for (const s of [-1, 1]) rot(32 + s * 4, 14, s * 0.4, () => blob([[0, 0], [-3, -6], [0, -12], [3, -6]], '#5ab048', 1.2)); }
    else if (k === 'belt') { rr(4, 30, 56, 8, 2, mat('dleather', 4, 30, 60, 38), 1.8); rr(14, 24, 36, 28, 4, SH(c, 32, 36, 22), 2); poly([[14, 24], [50, 24], [50, 36], [14, 36]], tone(c, -0.2), 1.6); rr(29, 32, 6, 6, 1, mat('gold', 29, 32, 35, 38), 1.2); if (o.pockets) for (let i = 0; i < 4; i++) { rr(6 + i * 14, 26, 10, 14, 2, SH(c, 11 + i * 14, 32, 8), 1.4); rr(6 + i * 14, 26, 10, 5, 1.5, tone(c, -0.25), 1.2); } }
    else if (k === 'basket' || k === 'back_basket') { const tall = k === 'back_basket'; const top = tall ? 10 : 24; x.beginPath(); x.moveTo(10, top); x.lineTo(54, top); x.lineTo(48, 56); x.lineTo(16, 56); x.closePath(); fs(LG(0, top, 0, 56, '#d8b070', '#a07a40', '#6a4a20'), 2); x.save(); x.clip(); for (let y = top + 2; y < 56; y += 4) { ln(8, y, 56, y, 'rgba(90,60,20,0.55)', 1, 0); for (let xx = 10 + (y % 8 ? 3 : 0); xx < 56; xx += 6) ell(xx, y + 2, 2.4, 1.6, 'rgba(255,230,170,0.35)', 0); } x.restore(); ell(32, top, 22, 4, '#5a3a18', 1.8); if (!tall) { x.beginPath(); x.moveTo(14, 24); x.bezierCurveTo(16, 2, 48, 2, 50, 24); x.lineWidth = 5; x.strokeStyle = O; x.stroke(); x.lineWidth = 3; x.strokeStyle = '#c8a060'; x.stroke(); } else { ln(18, 12, 20, 56, '#6a3a1c', 2.4, 1.2); ln(46, 12, 44, 56, '#6a3a1c', 2.4, 1.2); } }
    else if (k === 'sack' || k === 'bundle') { if (k === 'bundle') haft(4, 30, 58, 10, 'wood', 3); blob([[14, 26], [8, 46], [18, 58], [46, 58], [56, 46], [50, 26], [40, 20], [24, 20]], SH(c, 30, 40, 26), 2); blob([[24, 20], [26, 10], [32, 14], [38, 10], [40, 20]], tone(c, -0.15), 1.6); ln(22, 20, 42, 20, '#6a5030', 2, 1.2); if (k === 'bundle') { for (let i = 0; i < 4; i++) ln(14 + i * 10, 32, 18 + i * 10, 54, 'rgba(160,40,40,0.5)', 2, 0); } else { const R = rng(5); for (let i = 0; i < 40; i++) circ(14 + R() * 36, 28 + R() * 26, 0.5, 'rgba(0,0,0,0.25)', 0); } }
    else if (k === 'satchel') { x.beginPath(); x.moveTo(12, 24); x.bezierCurveTo(12, -4, 52, -4, 52, 24); x.lineWidth = 5; x.strokeStyle = O; x.stroke(); x.lineWidth = 3; x.strokeStyle = tone(c, -0.2); x.stroke(); rr(8, 22, 48, 34, 5, SH(c, 30, 38, 30), 2); x.beginPath(); x.moveTo(8, 27); x.quadraticCurveTo(32, 22, 56, 27); x.lineTo(56, 40); x.quadraticCurveTo(32, 46, 8, 40); x.closePath(); fs(tone(c, -0.2), 1.8); rr(28, 38, 8, 8, 1.5, mat(o.clasp || 'gold', 28, 38, 36, 46), 1.4); if (o.stars) { const R = rng(13); for (let i = 0; i < 9; i++) star(12 + R() * 40, 26 + R() * 26, 1 + R() * 1.4, '#e8e0ff'); } if (o.book) { rr(40, 12, 8, 12, 1, '#7a2a2a', 1.3); rr(46, 14, 7, 10, 1, '#2a4a7a', 1.3); } if (o.feather) { ln(16, 24, 10, 6, '#7a6a50', 1, 0.8); ell(12, 12, 2.4, 6, '#e8e0d0', 1, -0.3); } if (o.void) { ell(32, 32, 10, 3, '#000000', 1.4); glow(32, 32, 14, '#8a5ad8', 0.6); } }
    else if (k === 'backpack') { rr(12, 10, 40, 48, 8, SH(c, 30, 32, 30), 2); rr(12, 10, 40, 18, 7, tone(c, -0.2), 1.8); rr(18, 34, 28, 18, 3, SH(tone(c, 0.1), 32, 42, 16), 1.6); rr(29, 24, 6, 7, 1, mat('gold', 29, 24, 35, 31), 1.2); for (const xx of [16, 48]) ln(xx, 6, xx, 12, '#4a2c14', 2.6, 1.2); if (o.roll) { rr(10, 2, 44, 9, 4.5, '#6a7a4a', 1.6); ln(16, 2, 16, 11, '#3a2a10', 1, 0); ln(48, 2, 48, 11, '#3a2a10', 1, 0); } if (o.frame) { for (const xx of [8, 56]) ln(xx, 4, xx, 60, '#7a5a30', 2.4, 1.4); ln(8, 6, 56, 6, '#7a5a30', 2.4, 1.4); } if (o.pan) { circ(48, 46, 6, '#3a3a40', 1.6); ln(48, 52, 50, 60, '#2a2a30', 2, 1); } if (o.badge) { circ(32, 43, 3.4, mat('bronze', 29, 40, 35, 46), 1.2); } }
    else if (k === 'box' || k === 'chest' || k === 'korob') { const birch = k === 'korob'; rr(10, 18, 44, 38, 3, birch ? LG(0, 18, 0, 56, '#efe6d0', '#d8ccb0', '#a89a7a') : mat('wood', 10, 18, 54, 56), 2); if (birch) { const R = rng(3); for (let i = 0; i < 18; i++) { const a = 12 + R() * 38, b = 20 + R() * 34; ln(a, b, a + 3 + R() * 6, b, '#2a2018', 1 + R(), 0); } ln(10, 24, 54, 24, '#8a6a40', 1.6, 0); } else { for (const y of [26, 46]) rr(9, y, 46, 3, 1, mat('iron', 9, y, 55, y + 3), 1.2); for (const xx of [18, 46]) rr(xx - 1.4, 18, 2.8, 38, 1, mat('iron', xx - 1, 18, xx + 2, 56), 1); rr(28, 28, 8, 9, 1.4, mat('gold', 28, 28, 36, 37), 1.3); circ(32, 33, 1, '#1a1008', 0); } if (k === 'chest') { x.beginPath(); x.moveTo(10, 20); x.bezierCurveTo(10, 8, 54, 8, 54, 20); x.closePath(); fs(mat('wood', 10, 8, 54, 20), 2); } if (k === 'box') { poly([[12, 18], [52, 18], [56, 12], [8, 12]], mat('lwood', 8, 12, 56, 18), 1.6); for (let i = 0; i < 4; i++) rr(14 + i * 9, 6, 7, 7, 1, ['#c84a4a', '#e8c050', '#4a8ac8', '#6ab048'][i], 1); } }
    else if (k === 'bandolier') { x.beginPath(); x.moveTo(6, 6); x.lineTo(58, 58); x.lineWidth = 11; x.strokeStyle = O; x.stroke(); x.lineWidth = 8; x.strokeStyle = mat('leather', 6, 6, 58, 58); x.stroke(); for (let i = 0; i < 5; i++) { const t = 0.15 + i * 0.17, cx = 6 + 52 * t, cy = 6 + 52 * t; rot(cx, cy, Math.PI / 4, () => { rr(-4, -6, 8, 10, 1.4, mat('dleather', -4, -6, 4, 4), 1.2); rr(-2, -11, 4, 6, 1.4, ['#c83030', '#3a8ad8', '#5ab048', '#e8c050', '#9a5ad8'][i], 1); }); } }
    else if (k === 'hunter') { bagArt('satchel', { col: '#5a6a3a', clasp: 'bronze' }); for (const s of [0, 1]) ell(18 + s * 8, 52, 3, 6, s ? '#8a5a3a' : '#c8a070', 1.2, 0.3); return; }
  }

  function arrows(o) {
    o = o || {};
    for (const d of [-6, 0, 6]) {
      ln(10 + d, 56, 48 + d, 12, '#c8a070', 1.8, 1.6);
      rot(48 + d, 12, Math.PI / 4, () => {
        if (o.tip === 'broad') poly([[-4, 2], [0, -8], [4, 2]], mat(o.m || 'steel', -4, -8, 4, 2), 1.3);
        else if (o.tip === 'bodkin') poly([[-1.6, 2], [0, -10], [1.6, 2]], mat('dark', -2, -10, 2, 2), 1.2);
        else if (o.tip === 'bolt') poly([[-2.6, 2], [0, -6], [2.6, 2]], mat('iron', -3, -6, 3, 2), 1.3);
        else if (o.tip === 'barb') { poly([[-2, 2], [0, -8], [2, 2]], mat('iron', -2, -8, 2, 2), 1.2); ln(-1, -2, -4, 1, '#8a8e96', 1, 0.8); ln(1, -2, 4, 1, '#8a8e96', 1, 0.8); }
        else poly([[-2.6, 2], [0, -7], [2.6, 2]], mat(o.m || 'steel', -3, -7, 3, 2), 1.3);
      });
      poly([[9 + d, 57], [5 + d, 58], [7 + d, 53], [12 + d, 51]], o.fl || '#e8e0d0', 1);
      poly([[11 + d, 59], [10 + d, 62], [14 + d, 56], [15 + d, 53]], tone(o.fl || '#e8e0d0', -0.2), 1);
      if (o.fire) { glow(48 + d, 14, 8, '#ff8020', 0.8); blob([[46 + d, 16], [48 + d, 8], [52 + d, 12], [50 + d, 17]], '#ffb040', 0); }
      if (o.frost) { star(49 + d, 11, 3, '#e0f8ff'); }
      if (o.poison) { circ(50 + d, 16, 1.6, '#80e040', 0.8); }
    }
    rr(18, 38, 14, 6, 2, '#8a5a30', 1.4);
  }

  // ============================================================
  // Таблица: вещь → рисунок
  // ============================================================
  const A = {};
  // ---------- оружие ----------
  A.knife = () => sword({ len: 22, w: 6.4, tip: 9, guard: 0, grip: 12, pom: 2.4, gr: '#7a4a26', fuller: false });
  A.dagger = () => sword({ len: 24, w: 5.6, tip: 7, guard: 12, grip: 9 });
  A.shortsword = () => sword({ len: 32, w: 6 });
  A.sword = () => sword({ len: 42, w: 6.2, gem: '#c83040' });
  A.longsword = () => sword({ len: 50, w: 5.6, grip: 13, guard: 20, gr: '#3a2a4a' });
  A.heir_sword = () => sword({ len: 44, w: 6.4, broken: true, guardShape: 'crown', gd: 'gold', gr: '#5a1a2a', gem: '#e04a6a' });
  A.a_dawnblade = () => sword({ len: 46, w: 6.4, bl: '#f8e8a0', gd: 'gold', glow: '#ffd060', guardShape: 'wings', runes: '#c88a10' });
  A.a_spiteblade = () => sword({ len: 44, w: 6.4, bl: '#8a2a2a', gd: 'dark', serr: true, glow: '#c02020', gr: '#1a1010' });
  A.a_whisper = () => sword({ len: 26, w: 4.6, bl: 'dark', gd: 'dark', glow: '#9a5ad8', gr: '#1a1a24', fuller: false });
  A.a_wyrmfang = () => sword({ len: 28, w: 6.4, bl: 'bone', curve: 5, guard: 10, gd: '#4a6a3a', gr: '#3a4a2a', fuller: false, glow: '#80d040' });
  A.a_starblade = () => sword({ len: 46, w: 6.2, bl: '#3a4a8a', gd: 'silver', stars: true, glow: '#8ab0ff' });
  A.axe = () => axe();
  A.hatchet = () => { axe({ haft: 'lwood' }); };
  A.cleaver = () => sword({ len: 24, w: 10, tip: 3, guard: 0, grip: 11, pom: 2.2, gr: '#5a3418', fuller: false });
  A.rondel = () => sword({ len: 32, w: 3.4, tip: 10, guard: 9, grip: 10, pom: 4.2, gr: '#3a2a20', gd: 'iron', fuller: false });
  A.falchion = () => sword({ len: 38, w: 8.4, tip: 5, curve: 2.5, gr: '#5a2a1a', gd: 'iron' });
  A.saber = () => sword({ len: 42, w: 5, tip: 8, curve: 6, gr: '#2a1a12', gd: 'gold' });
  A.rapier = () => sword({ len: 50, w: 2.8, tip: 8, guard: 18, grip: 10, gr: '#3a2420', gd: 'silver', fuller: false });
  A.claymore = () => sword({ len: 52, w: 6, grip: 14, guard: 22, guardShape: 'wings', gr: '#4a2a18', gd: 'iron' });
  A.halberd = () => { spear({ haft: 'dwood' }); axe2(); };
  A.glaive = () => spear({ bl: 'steel', haft: 'dwood' });
  A.morningstar = () => mace();
  A.war_pick = () => pick();
  A.quarterstaff = () => { haft(8, 60, 56, 6, 'wood', 4); haft(8, 60, 14, 54, 'iron', 4.2); haft(50, 12, 56, 6, 'iron', 4.2); wrap(28, 38, 36, 30, 4, '#5a3418'); };
  A.longbow = () => bow({ m: 'lwood' });
  function axe2() { rot(42, 22, Math.PI / 4, () => { poly([[0, -2], [8, -8], [10, 0], [8, 8], [0, 2]], mat('steel', 0, -8, 10, 8), 1.6); poly([[0, -1], [-6, 3], [-1, 1]], mat('iron', -6, -1, 0, 3), 1.2); }); }
  A.waraxe = () => axe({ double: true, haft: 'dwood' });
  A.mace = () => mace();
  A.club = () => mace({ club: true });
  A.warhammer = () => hammer({ w: 24, h: 13, spike: true, haft: 'dwood' });
  A.old_hammer = () => hammer({ w: 18, h: 10, worn: true });
  A.smith_relic = () => { hammer({ w: 20, h: 11, worn: true, bl: 'bronze' }); glow(40, 16, 16, '#ffb040', 0.3); };
  A.flail = () => flail();
  A.spear = () => spear();
  A.a_sunspear = () => spear({ bl: 'gold', sun: true });
  A.a_tourney = () => spear({ pennant: '#c83030', lance: true, bl: 'silver' });
  A.a_tidetrident = () => spear({ tri: true, haft: '#2a5a5a' });
  A.sickle = () => sickle();
  A.a_moonsickle = () => sickle({ bl: 'silver', glow: '#c0d8ff' });
  A.scythe = () => scythe();
  A.pickaxe = () => pick();
  A.shovel = () => shovel();
  A.a_graveshovel = () => shovel({ haft: 'dwood', bl: 'dark', skull: true });
  A.bow = () => bow();
  A.crossbow = () => crossbow();
  A.sling = () => sling();
  A.a_dragonbone = () => { haft(14, 58, 38, 24, 'bone', 4.4); blob([[30, 30], [34, 16], [44, 8], [56, 12], [52, 24], [40, 32]], SH('#e8dcc0', 44, 20, 14), 2); for (const [a, b] of [[46, 12], [52, 18], [42, 22]]) poly([[a, b], [a + 4, b - 6], [a + 2, b + 1]], '#f4ecd8', 1); ln(34, 26, 48, 14, 'rgba(120,100,70,0.5)', 1.2, 0); };
  // посохи
  const ST = {
    staff: ['branch', '#8a6a3a', 'wood'], wand: ['branch', '#a0c070', 'lwood'], staff_crystal: ['crystal', '#a0e0ff'], staff_bone: ['bone', '#d8f0a0', 'bone'], a_nightstaff: ['twilight', '#8a7aff'], a_pilgrim_staff: ['shell', '#f0d8b0', 'wood'],
    staff_fire: ['flame', '#ff8030'], staff_ice: ['ice', '#a8e0ff'], staff_storm: ['storm', '#9ad0ff'], staff_stone: ['stone', '#c8b890'], staff_light: ['sun', '#fff0a0'], staff_grave: ['skull', '#a0ff90'], staff_wild: ['leaf', '#90e070', 'wood'], staff_arcane: ['arcane', '#c080ff'], staff_archmage: ['archmage', '#e0a0ff'],
    staff2_water: ['wave', '#60b8ff'], staff2_wind: ['wind', '#d0f0ff'], staff2_metal: ['metal', '#d8dce4', 'iron'], staff2_blood: ['blood', '#ff4040'], staff2_shadow: ['shadow', '#8a5ad8'], staff2_venom: ['venom', '#90e040'], staff2_steam: ['steam', '#f0d0b0', 'copper'], staff2_magma: ['magma', '#ff6010'],
    staff2_blizzard: ['blizzard', '#d0f0ff'], staff2_sun: ['sunb', '#ffd040', 'lwood'], staff2_twilight: ['twilight', '#d080c0'], staff2_rot: ['rot', '#b0c060'], staff2_astral: ['astral', '#b0b0ff'], staff2_crystal: ['crystal', '#f0a0ff'], staff2_time: ['hourglass', '#f0e0a0'], staff2_dream: ['dream', '#e0d0ff'], staff2_song: ['lyre', '#ffe8a0'],
  };
  for (const k in ST) A[k] = () => staff(ST[k][0], { col: ST[k][1], shaft: ST[k][2] || 'dwood', glow: ST[k][0] !== 'branch' && ST[k][0] !== 'shell' });

  // ---------- одежда ----------
  A.tunic = () => shirt('#d8c8a0', { lace: true });
  A.linen_shirt = () => shirt('#e8dcc0', { lace: true, trim: '#b85040' });
  A.shirt_wool = () => shirt('#8a7a6a', { trim: '#5a4a3a' });
  A.shirt_fine = () => shirt('#f0ece0', { embroid: '#c83030', trim: '#c83030' });
  A.under_linen = () => shirt('#ece4d0', { lace: false });
  A.under_wool = () => shirt('#b8a890', { trim: '#8a7a60' });
  A.under_silk = () => { shirt('#e8c8d8', { trim: '#f8e8f0' }); hl([[24, 20], [26, 50]], 0.35, 3); };
  A.rags = () => shirt('#8a7a5a', { patches: true });
  A.leather = () => shirt('#8a5a30', { lace: true, belt: '#3a2010' });
  A.gambeson = () => shirt('#c8b890', { quilt: true, belt: '#5a3a1a' });
  A.chain = () => shirt('#9aa0aa', { mail: true, belt: '#3a2a18' });
  A.scale = () => shirt('#7a7e86', { scales: '#a8acb4', belt: '#3a2a18' });
  A.plate = () => shirt('#6a6e76', { plate: true });
  A.furcoat = () => shirt('#8a5a30', { fur: '#e0d4bc', long: true });
  A.robe = () => shirt('#4a3a6a', { robe: true, long: true, trim: '#d8b040', belt: '#2a2040' });
  A.trousers = () => pants('#a89470');
  A.pants_wool = () => pants('#6a5a4a');
  A.pants_leather = () => pants('#6a4224', { lace: true });
  A.skirt = () => pants('#6a3a5a', { skirt: true, trim: '#e8c050' });
  A.shoes_bast = () => boots('#c8a868', { bast: true });
  A.boots = () => boots('#6a4224');
  A.fur_boots = () => boots('#8a6a48', { fur: true });
  A.gloves = () => gloves('#8a5a30');
  A.mittens = () => gloves('#c8b8a0', { mitten: true, pat: '#c83030' });
  A.gauntlets = () => gloves('#9aa0aa', { metal: true });
  A.cloak = () => cloak('#5a4a3a');
  A.wool_cloak = () => cloak('#6a6a5a', { lining: '#3a3a30' });
  A.furcloak = () => cloak('#6a4a2a', { fur: '#e0d4bc' });
  A.frost_cloak = () => cloak('#a8d0e8', { frost: true, clasp: 'silver', lining: '#4a7a9a' });
  A.griffin_cloak = () => cloak('#a87a40', { feathers: true });
  A.a_stormcloak = () => cloak('#2a3a5a', { storm: true, clasp: 'silver' });
  A.hood = () => hood('#5a4a3a');
  A.furhat = () => { shadow(32, 54, 22, 3); blob([[12, 40], [14, 18], [32, 10], [50, 18], [52, 40]], SH('#8a5a30', 32, 28, 24), 2); rr(8, 36, 48, 14, 7, LG(0, 36, 0, 50, '#f0e6d0', '#c8b898'), 1.8); const R = rng(2); for (let i = 0; i < 24; i++) circ(10 + R() * 44, 38 + R() * 10, 1, 'rgba(120,100,70,0.5)', 0); };
  A.helm = () => helm();
  A.greathelm = () => helm({ great: true });
  A.mask = () => { shadow(32, 56, 18, 3); blob([[14, 14], [32, 8], [50, 14], [52, 34], [42, 52], [22, 52], [12, 34]], SH('#f0ece4', 32, 30, 22), 2); ell(24, 28, 5, 3, '#1a1414', 1); ell(40, 28, 5, 3, '#1a1414', 1); hl([[18, 18], [17, 34]], 0.5, 1.6); };
  A.a_festmask = () => { shadow(32, 56, 20, 3); blob([[10, 20], [32, 14], [54, 20], [52, 38], [32, 46], [12, 38]], LG(10, 14, 54, 46, '#e83a5a', '#a01a3a'), 2); x.save(); x.beginPath(); x.rect(32, 0, 32, 64); x.clip(); blob([[10, 20], [32, 14], [54, 20], [52, 38], [32, 46], [12, 38]], LG(10, 14, 54, 46, '#3a5ad8', '#1a2a8a'), 2); x.restore(); ell(22, 28, 5, 3.4, '#1a1010', 1); ell(42, 28, 5, 3.4, '#1a1010', 1); for (const [a, c] of [[14, '#e8c050'], [32, '#f0f0f0'], [50, '#e8c050']]) { curve([[a, 16], [a - 4, 6], [a - 1, 2]], c, 2); circ(a - 1, 2, 2, c, 1); } };
  A.a_crown = () => { shadow(32, 54, 22, 3); poly([[10, 50], [8, 20], [20, 32], [32, 12], [44, 32], [56, 20], [54, 50]], mat('gold', 8, 12, 56, 50), 2); rr(8, 44, 48, 8, 2, mat('gold', 8, 44, 56, 52), 1.8); for (const [a, c] of [[20, '#c83040'], [32, '#3a8ad8'], [44, '#30b050']]) gem(a, 48, 3, c, { n: 4 }); for (const [a, b] of [[8, 20], [32, 12], [56, 20]]) circ(a, b, 2.4, mat('gold', a - 2, b - 2, a + 2, b + 2), 1.2); };
  A.a_rootcrown = () => { shadow(32, 54, 22, 3); for (let i = 0; i < 7; i++) { const a = Math.PI + i / 6 * Math.PI; curve([[32 + Math.cos(a) * 20, 44], [32 + Math.cos(a) * 22, 30], [32 + Math.cos(a) * 18 + 3, 14 + (i % 2) * 6]], '#6a4a2a', 3); } ell(32, 44, 22, 6, null, 5, 0, '#5a3a1a'); for (const [a, b] of [[16, 30], [46, 24], [30, 18]]) ell(a, b, 3.4, 2, '#6ab048', 1, 0.5); circ(32, 44, 2.6, '#e8d040', 1); };
  A.a_moonantler = () => { shadow(32, 56, 22, 3); glow(32, 30, 30, '#c0d8ff', 0.35); for (const s of [-1, 1]) { curve([[32 + s * 6, 50], [32 + s * 16, 36], [32 + s * 22, 18], [32 + s * 20, 6]], '#e8eef8', 3.2); curve([[32 + s * 17, 32], [32 + s * 26, 28]], '#e8eef8', 2.4); curve([[32 + s * 21, 20], [32 + s * 28, 14]], '#e8eef8', 2.2); } ell(32, 50, 12, 4, mat('silver', 20, 46, 44, 54), 1.6); x.beginPath(); x.arc(32, 46, 4, 0.6, 5.6); fs('#f8f0c0', 1); };
  A.shield = () => { shadow(32, 60, 20, 3); poly([[10, 8], [54, 8], [54, 30], [32, 58], [10, 30]], mat('wood', 10, 8, 54, 58), 2); poly([[14, 12], [50, 12], [50, 29], [32, 52], [14, 29]], LG(14, 12, 50, 52, '#c84040', '#8a1a1a'), 1.4); ln(32, 9, 32, 56, '#e0b040', 2.4, 1.4); ln(11, 20, 53, 20, '#e0b040', 2.4, 1.4); circ(32, 20, 4, mat('gold', 28, 16, 36, 24), 1.4); for (const [a, b] of [[12, 10], [52, 10], [32, 56]]) circ(a, b, 1.2, '#d8dce4', 0.8); };
  A.basilisk_shield = () => { shadow(32, 60, 20, 3); poly([[10, 8], [54, 8], [54, 30], [32, 58], [10, 30]], mat('#3a6a4a', 10, 8, 54, 58), 2); x.save(); poly([[10, 8], [54, 8], [54, 30], [32, 58], [10, 30]], null, 0); x.clip(); for (let y = 10; y < 60; y += 4) for (let xx = 8 + (Math.round(y / 4) % 2) * 2.5; xx < 58; xx += 5) { x.beginPath(); x.arc(xx, y, 2.8, 0, Math.PI); x.fillStyle = LG(xx, y, xx, y + 3, '#8ad0a0', '#2a5a3a'); x.fill(); x.lineWidth = 0.6; x.strokeStyle = 'rgba(0,0,0,0.5)'; x.stroke(); } x.restore(); ell(32, 26, 7, 4, '#e8d040', 1.4); ell(32, 26, 1.4, 4, '#1a1010', 0); };

  // ---------- сумки ----------
  A.pouch = () => bagArt('pouch'); A.coin_purse = () => bagArt('pouch', { col: '#7a2a4a', emb: '#e8c050', coins: true, cord: '#e8c050' }); A.herb_pouch = () => bagArt('pouch', { col: '#7a8a50', herb: true });
  A.belt_bag = () => bagArt('belt', { col: '#7a4a26' }); A.bandolier = () => bagArt('bandolier');
  A.basket = () => bagArt('basket'); A.back_basket = () => bagArt('back_basket');
  A.sack = () => bagArt('sack', { col: '#c8b080' }); A.bundle = () => bagArt('bundle', { col: '#d8c8a0' }); A.knapsack = () => bagArt('sack', { col: '#8a7a50' });
  A.shoulder_bag = () => bagArt('satchel', { col: '#8a6a40' }); A.satchel = () => bagArt('satchel', { col: '#7a4a26' }); A.hunter_bag = () => bagArt('hunter');
  A.scholar_bag = () => bagArt('satchel', { col: '#5a3a2a', book: true, feather: true }); A.mage_satchel = () => bagArt('satchel', { col: '#3a2a6a', stars: true, clasp: 'silver' }); A.bottomless_bag = () => bagArt('satchel', { col: '#2a1a3a', void: true, clasp: 'silver' });
  A.backpack = () => bagArt('backpack', { col: '#7a5a34', roll: true }); A.soldier_pack = () => bagArt('backpack', { col: '#5a5a3a', badge: true }); A.explorer_pack = () => bagArt('backpack', { col: '#6a5030', roll: true, pan: true }); A.frame_pack = () => bagArt('backpack', { col: '#7a6a4a', frame: true });
  A.korob = () => bagArt('korob'); A.pedlar_box = () => bagArt('box'); A.travel_chest = () => bagArt('chest');

  // ---------- припасы ----------
  A.arrow_bodkin = () => arrows({ tip: 'bodkin' }); A.arrow_broad = () => arrows({ tip: 'broad' }); A.arrow_fire = () => arrows({ fire: true, fl: '#e8a060' }); A.arrow_frost = () => arrows({ frost: true, m: '#a8e0ff', fl: '#c8e8ff' });
  A.arrow_poison = () => arrows({ poison: true, m: '#6ab048', fl: '#a0c870' }); A.arrow_silver = () => arrows({ m: 'silver', fl: '#f0f0f8' });
  A.bolt_heavy = () => arrows({ tip: 'bolt', fl: '#8a6a40' }); A.bolt_barbed = () => arrows({ tip: 'barb', fl: '#6a4a30' }); A.bolt_fire = () => arrows({ tip: 'bolt', fire: true, fl: '#c87040' });
  A.shot_lead = () => { bagArt('pouch', { col: '#6a5a4a' }); for (const [a, b] of [[22, 50], [30, 53], [38, 50], [46, 54]]) circ(a, b, 3.4, SH('#7a7e88', a, b, 3.4), 1.3); };
  A.shot_clay = () => { shadow(32, 56, 22, 3); for (const [a, b] of [[22, 40], [42, 38], [32, 48]]) { circ(a, b, 9, SH('#b8704a', a, b, 9), 1.8); rr(a - 2, b - 12, 4, 4, 1, '#6a4a30', 1); ln(a, b - 12, a + 3, b - 16, '#3a2a1a', 0.9, 0); } };

  // ---------- инструменты ----------
  A.lantern = () => { shadow(32, 60, 14, 3); x.beginPath(); x.arc(32, 10, 7, Math.PI, 0); x.lineWidth = 3.6; x.strokeStyle = O; x.stroke(); x.lineWidth = 1.8; x.strokeStyle = '#8a8e96'; x.stroke(); poly([[22, 14], [42, 14], [38, 10], [26, 10]], mat('iron', 22, 10, 42, 14), 1.6); glow(32, 34, 22, '#ffc060', 0.55); rr(22, 14, 20, 36, 2, LG(22, 14, 42, 50, 'rgba(255,240,190,0.9)', 'rgba(255,180,80,0.85)'), 2); for (const xx of [22, 32, 42]) ln(xx, 14, xx, 50, '#3a3a40', 1.8, 0.8); blob([[32, 24], [35, 32], [32, 36], [29, 32]], '#fff8d0', 0); rr(20, 48, 24, 6, 1.5, mat('iron', 20, 48, 44, 54), 1.6); };
  A.lantern_crystal = () => { shadow(32, 60, 14, 3); x.beginPath(); x.arc(32, 10, 7, Math.PI, 0); x.lineWidth = 3.6; x.strokeStyle = O; x.stroke(); x.lineWidth = 1.8; x.strokeStyle = '#c8ccd4'; x.stroke(); glow(32, 34, 24, '#80d8ff', 0.6); rr(22, 14, 20, 36, 6, 'rgba(200,240,255,0.45)', 2); gem(32, 32, 7, '#80d8ff', { n: 6, tall: 1.4 }); rr(20, 48, 24, 6, 1.5, mat('silver', 20, 48, 44, 54), 1.6); rr(22, 12, 20, 4, 1, mat('silver', 22, 12, 42, 16), 1.4); };
  A.torch = () => { haft(16, 60, 38, 22, 'wood', 4.4); rot(40, 18, Math.PI / 4, () => { rr(-4, -2, 8, 9, 2, '#6a4a30', 1.6); for (let i = 0; i < 3; i++) ln(-4, i * 3, 4, i * 3 + 1, '#3a2a1a', 1, 0); }); glow(42, 12, 20, '#ff9030', 0.7); blob([[38, 16], [36, 6], [41, -2], [46, 4], [48, 12], [44, 17]], LG(0, -2, 0, 17, '#fff0a0', '#ff9020', '#d0300a'), 1.4); blob([[40, 14], [40, 8], [43, 5], [45, 11], [43, 15]], '#fffbe0', 0); };
  A.rod = () => { haft(8, 60, 50, 6, 'lwood', 2.6); ln(50, 6, 54, 40, 'rgba(240,240,230,0.9)', 0.6, 0); ell(54, 42, 2.4, 3.6, LG(0, 38, 0, 46, '#e83a2a', '#e83a2a', '#f4f0e8', '#f4f0e8'), 1.1); circ(16, 50, 4.6, mat('iron', 12, 46, 20, 54), 1.4); circ(16, 50, 1.4, '#3a3a40', 0); };
  A.rope = () => { shadow(32, 54, 22, 3.4); for (let i = 0; i < 4; i++) { x.beginPath(); x.ellipse(32, 34 - i * 1.4, 20 - i * 4, 14 - i * 3, 0, 0, TAU); x.lineWidth = 6.4; x.strokeStyle = O; x.stroke(); x.lineWidth = 4.4; x.strokeStyle = mat('#c8a870', 12, 20, 52, 48); x.stroke(); x.setLineDash([2, 2]); x.lineWidth = 4.4; x.strokeStyle = 'rgba(120,90,50,0.45)'; x.stroke(); x.setLineDash([]); } curve([[50, 38], [56, 46], [52, 56]], '#c8a870', 4.4); };
  A.boat = () => { shadow(32, 54, 28, 3); x.beginPath(); x.moveTo(4, 30); x.quadraticCurveTo(32, 58, 60, 30); x.lineTo(54, 30); x.quadraticCurveTo(32, 40, 10, 30); x.closePath(); fs(mat('wood', 4, 30, 60, 50), 2); x.beginPath(); x.moveTo(4, 30); x.quadraticCurveTo(32, 58, 60, 30); for (const t of [0.35, 0.6]) { x.beginPath(); x.moveTo(6, 30 + t * 8); x.quadraticCurveTo(32, 30 + t * 28, 58, 30 + t * 8); x.lineWidth = 1; x.strokeStyle = 'rgba(0,0,0,0.3)'; x.stroke(); } haft(14, 46, 52, 12, 'lwood', 2.4); ell(52, 12, 3, 6, mat('lwood', 49, 6, 55, 18), 1.4, 0.8); };
  // посуда для готовки и подачи
  A.pot = () => { shadow(32, 58, 22, 3.4); x.beginPath(); x.moveTo(10, 28); x.bezierCurveTo(10, 52, 20, 57, 32, 57); x.bezierCurveTo(44, 57, 54, 52, 54, 28); x.closePath(); fs(SH('#b8683a', 28, 40, 26), 2); ell(32, 28, 22, 5.6, '#3a2418', 1.8); ell(32, 29, 19, 4, '#5a3a24', 0); x.beginPath(); x.moveTo(11, 28); x.bezierCurveTo(12, 2, 52, 2, 53, 28); x.lineWidth = 3.4; x.strokeStyle = '#1a120c'; x.stroke(); x.lineWidth = 1.8; x.strokeStyle = '#8a8a92'; x.stroke(); hl([[15, 34], [19, 48]], 0.45, 2); for (const sx of [10, 54]) circ(sx, 28, 2.4, '#5a5a62', 1.2); };
  A.kazan = () => { shadow(32, 58, 26, 3.6); x.beginPath(); x.moveTo(6, 26); x.bezierCurveTo(6, 50, 18, 56, 32, 56); x.bezierCurveTo(46, 56, 58, 50, 58, 26); x.closePath(); fs(SH('#3a3838', 28, 38, 30), 2); ell(32, 26, 26, 6.4, '#1a1818', 1.8); ell(32, 27, 22, 4.6, '#2a2626', 0); for (const sx of [-1, 1]) { x.beginPath(); x.ellipse(32 + sx * 28, 28, 5, 4, 0, 0, TAU); x.lineWidth = 3.6; x.strokeStyle = '#1a1818'; x.stroke(); x.lineWidth = 1.8; x.strokeStyle = '#5a5656'; x.stroke(); } hl([[12, 32], [16, 46]], 0.3, 2); };
  A.clay_pot = () => { shadow(32, 58, 18, 3); x.beginPath(); x.moveTo(20, 16); x.bezierCurveTo(6, 26, 8, 54, 32, 56); x.bezierCurveTo(56, 54, 58, 26, 44, 16); x.closePath(); fs(SH('#b8643a', 26, 36, 26), 2); ell(32, 15, 13, 4, '#8a4424', 1.8); ell(32, 12, 11, 3.2, SH('#c8784a', 30, 10, 12), 1.6); circ(32, 9, 2.6, '#8a4424', 1.2); ln(14, 34, 50, 34, '#7a3a1c', 1.4, 0); hl([[16, 26], [17, 44]], 0.4, 2); };
  A.frypan = () => { shadow(30, 54, 24, 3); haft(40, 40, 62, 26, '#5a3418', 5); ell(26, 42, 22, 9, SH('#3a3a40', 22, 38, 24), 2); ell(26, 40, 18, 6.6, '#24242a', 1.2); hl([[12, 40], [18, 38]], 0.35, 1.6); };
  A.bowl = () => bowl('#3a2416', { m: 'lwood' });
  A.dish_plate = () => { plate({ m: '#c8784a' }); ell(32, 43, 19, 6.4, '#d8905a', 0); ln(14, 44, 50, 44, 'rgba(255,255,255,0.15)', 1, 0); };
  A.mortar = () => { shadow(32, 58, 18, 3); x.beginPath(); x.moveTo(12, 30); x.quadraticCurveTo(14, 56, 32, 56); x.quadraticCurveTo(50, 56, 52, 30); x.closePath(); fs(SH('#a09888', 30, 42, 22), 2); ell(32, 30, 20, 5, '#5a5248', 1.8); ell(32, 31, 16, 3.4, '#6a8a4a', 0); haft(26, 30, 46, 6, '#b0a898', 5.4); hl([[16, 34], [20, 50]], 0.35, 2); };
  A.flint = () => { shadow(32, 54, 22, 3); blob([[10, 40], [14, 26], [26, 22], [32, 34], [24, 46]], SH('#5a5a62', 22, 34, 12), 1.8); x.beginPath(); x.moveTo(30, 46); x.bezierCurveTo(30, 26, 56, 26, 56, 40); x.lineTo(52, 42); x.bezierCurveTo(50, 32, 36, 32, 36, 46); x.closePath(); fs(mat('steel', 30, 26, 56, 46), 1.8); for (let i = 0; i < 5; i++) star(30 + i * 3, 20 - (i % 2) * 4, 1.8, '#ffd060'); };
  A.powder = () => { shadow(32, 58, 20, 3); rr(14, 14, 36, 44, 10, mat('wood', 14, 14, 50, 58), 2); for (const y of [20, 50]) rr(13, y, 38, 3.4, 1, mat('iron', 13, y, 51, y + 3), 1.3); for (const xx of [24, 32, 40]) ln(xx, 15, xx, 57, 'rgba(0,0,0,0.22)', 1, 0); ell(32, 14, 16, 4, '#3a2a1a', 1.6); for (let i = 0; i < 12; i++) circ(22 + (i * 7) % 20, 12 + (i % 3), 0.8, '#2a2a2a', 0); rr(26, 32, 12, 8, 1, '#efe2c0', 1); poly([[30, 34], [32, 38], [34, 34]], '#c83030', 0); curve([[44, 12], [50, 6], [54, 8]], '#3a2a1a', 1.2); };
  A.lute = () => { shadow(28, 58, 18, 3); haft(30, 34, 54, 6, 'dwood', 5); rr(50, 2, 8, 8, 2, '#5a3418', 1.4); blob([[10, 46], [12, 30], [24, 22], [38, 28], [40, 44], [26, 56]], SH('#c8884a', 26, 40, 18), 2); circ(24, 38, 4.6, '#2a1a10', 1.4); for (let i = -1; i <= 1; i++) ln(20 + i * 1.6, 50, 52 + i * 1.6, 6, 'rgba(255,250,230,0.8)', 0.5, 0); rr(16, 46, 12, 3, 1, '#4a2a12', 1); };
  A.flute = () => { rot(32, 32, -Math.PI / 4, () => { rr(-26, -3.6, 52, 7.2, 3.6, LG(0, -3.6, 0, 3.6, '#e8c890', '#c8a060', '#8a6030'), 2); for (let i = 0; i < 6; i++) circ(-10 + i * 5.4, 0, 1.3, '#2a1a10', 0); ell(-20, 0, 2, 1.4, '#2a1a10', 0); for (const xx of [-24, 22]) ln(xx, -3.6, xx, 3.6, '#6a4424', 1.4, 0); }); };
  A.bedroll = () => { shadow(32, 54, 26, 3); rr(8, 24, 48, 24, 12, LG(0, 24, 0, 48, '#8a9a6a', '#5a6a3a', '#3a4a2a'), 2); ell(52, 36, 5, 12, '#c8b890', 1.6); x.beginPath(); x.ellipse(52, 36, 3, 8, 0, 0, TAU); x.lineWidth = 1; x.strokeStyle = 'rgba(90,70,40,0.6)'; x.stroke(); for (const xx of [20, 38]) rr(xx, 22, 4, 28, 1, mat('leather', xx, 22, xx + 4, 50), 1.3); };
  A.lockpick = () => { shadow(32, 54, 24, 3); rr(8, 28, 48, 22, 3, mat('dleather', 8, 28, 56, 50), 1.8); for (let i = 0; i < 5; i++) { const xx = 14 + i * 9; ln(xx, 46, xx + 2, 14 + (i % 2) * 4, '#c8ccd4', 1.4, 1.2); ln(xx + 2, 14 + (i % 2) * 4, xx + 5, 12 + (i % 3) * 2, '#c8ccd4', 1.2, 1); } rr(8, 36, 48, 4, 1, '#3a2010', 0); };
  A.house_plan = () => { scroll({ ink: 'rgba(30,60,140,0.7)' }); x.save(); x.strokeStyle = 'rgba(30,60,140,0.8)'; x.lineWidth = 1.1; x.strokeRect(20, 26, 18, 14); x.beginPath(); x.moveTo(18, 26); x.lineTo(29, 18); x.lineTo(40, 26); x.stroke(); x.strokeRect(27, 33, 4, 7); x.restore(); };

  // ---------- еда ----------
  A.bread = () => loaf({ flour: true });
  A.sweet_bun = () => { shadow(32, 52, 22, 3.4); blob([[10, 40], [12, 24], [32, 14], [52, 24], [54, 40], [32, 48]], LG(0, 14, 0, 48, '#f8c870', '#d08a30', '#8a4a18'), 2); blob([[16, 28], [24, 20], [40, 20], [48, 28], [40, 32], [24, 32]], 'rgba(255,250,235,0.85)', 0); for (let i = 0; i < 10; i++) circ(18 + (i * 13) % 28, 22 + (i * 7) % 10, 0.8, '#f8e8c0', 0); spot(22, 22, 6, 2, 0.35, -0.3); };
  A.rusk = () => { shadow(32, 54, 24, 3); for (const [a, b, r] of [[22, 38, -0.2], [38, 34, 0.15], [30, 46, 0.05]]) rot(a, b, r, () => { rr(-10, -6, 20, 12, 2, LG(0, -6, 0, 6, '#f0c880', '#c89040'), 1.8); for (let i = 0; i < 6; i++) circ(-6 + (i * 5) % 12, -3 + (i % 3) * 3, 0.8, 'rgba(120,70,20,0.6)', 0); rr(-10, -6, 20, 2.6, 1, '#a86a28', 0); }); };
  A.crumbs = () => { shadow(32, 52, 20, 3); const R = rng(21); for (let i = 0; i < 22; i++) { const a = 14 + R() * 36, b = 34 + R() * 16, r = 1.4 + R() * 2.4; blob([[a - r, b], [a, b - r], [a + r, b], [a, b + r * 0.6]], R() < 0.5 ? '#d8a050' : '#f0d090', 1); } };
  A.pretzel = () => { shadow(32, 54, 22, 3); x.beginPath(); x.moveTo(20, 50); x.bezierCurveTo(4, 40, 8, 14, 28, 22); x.bezierCurveTo(36, 26, 40, 40, 32, 46); x.bezierCurveTo(24, 40, 28, 26, 36, 22); x.bezierCurveTo(56, 14, 60, 40, 44, 50); x.lineWidth = 9.6; x.strokeStyle = O; x.stroke(); x.lineWidth = 7; x.strokeStyle = LG(0, 14, 0, 52, '#c87a30', '#8a4a18'); x.stroke(); x.lineWidth = 2; x.strokeStyle = 'rgba(255,220,160,0.35)'; x.stroke(); const R = rng(4); for (let i = 0; i < 16; i++) circ(10 + R() * 44, 18 + R() * 32, 0.9, '#ffffff', 0); };
  A.pie = () => { shadow(32, 54, 26, 3.4); ell(32, 38, 26, 13, mat('#b8b0a8', 6, 25, 58, 51), 1.8); ell(32, 34, 23, 10, LG(0, 24, 0, 44, '#f0c070', '#c88a3a'), 1.8); x.save(); x.beginPath(); x.ellipse(32, 34, 21, 8.6, 0, 0, TAU); x.clip(); x.fillStyle = '#8a1a3a'; x.fillRect(0, 0, 64, 64); for (let i = -3; i <= 3; i++) { ln(32 + i * 7 - 6, 24, 32 + i * 7 + 6, 44, '#e8b060', 3, 1); ln(32 + i * 7 + 6, 24, 32 + i * 7 - 6, 44, '#e8b060', 3, 1); } x.restore(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; circ(32 + Math.cos(a) * 22, 34 + Math.sin(a) * 9.4, 2, '#e0a050', 0.8); } };
  A.meat_pie = () => { shadow(32, 52, 22, 3); blob([[8, 38], [14, 24], [32, 18], [50, 24], [56, 38], [32, 46]], LG(0, 18, 0, 46, '#f0b860', '#c07a30', '#7a4018'), 2); x.beginPath(); for (let i = 0; i <= 14; i++) { const t = i / 14, xx = 12 + t * 40, yy = 26 - Math.sin(t * Math.PI) * 6; if (i) x.lineTo(xx, yy + (i % 2 ? 2 : -1)); else x.moveTo(xx, yy); } x.lineWidth = 2.6; x.strokeStyle = '#a86020'; x.stroke(); spot(22, 28, 6, 2, 0.3, -0.2); for (const a of [26, 32, 38]) ln(a, 32, a + 2, 36, '#8a4a18', 1, 0); };
  A.festival_cake = () => { shadow(32, 58, 26, 3.4); for (const [y, w, col] of [[44, 24, '#f4e4d0'], [30, 18, '#f8d8e0']]) { rr(32 - w, y - 8, w * 2, 14, 3, LG(0, y - 8, 0, y + 6, col, tone(col, -0.2)), 1.8); ell(32, y - 8, w, 3.4, tone(col, 0.3), 1.4); for (let i = 0; i < 8; i++) circ(32 - w + 3 + i * (w * 2 - 6) / 7, y - 6, 1.4, '#c83050', 0.6); } ln(10, 46, 54, 46, '#e8c050', 1.6, 0); for (const a of [24, 32, 40]) { rr(a - 1.2, 10, 2.4, 10, 0.8, ['#f08080', '#80b0f0', '#f0d060'][(a - 24) / 8], 0.8); glow(a, 8, 5, '#ffc060', 0.8); ell(a, 8, 1.2, 2.2, '#ffd070', 0); } };
  A.bliny = () => { plate(); for (let i = 0; i < 5; i++) ell(32, 42 - i * 3, 20, 7, LG(0, 35 - i * 3, 0, 49 - i * 3, '#f0c878', '#d89848'), 1.4); ell(32, 29, 18, 6, '#f0c878', 1.4); for (const [a, b] of [[26, 28], [36, 30], [31, 27]]) circ(a, b, 1, 'rgba(160,90,30,0.6)', 0); blob([[26, 26], [30, 22], [38, 23], [40, 27], [34, 29]], '#fffaf0', 1.2); hl([[28, 24], [33, 23]], 0.7, 1); };
  A.dumplings = () => { shadow(32, 58, 26, 3.4); ell(32, 44, 26, 12, mat('lwood', 6, 32, 58, 56), 2); rr(6, 40, 52, 10, 3, mat('lwood', 6, 40, 58, 50), 1.6); for (let i = 0; i < 6; i++) ln(10 + i * 9, 41, 10 + i * 9, 49, 'rgba(100,70,30,0.5)', 0.8, 0); ell(32, 38, 23, 8, '#e8e0c8', 1.4); for (const [a, b] of [[22, 36], [32, 34], [42, 36], [27, 40], [38, 40]]) { blob([[a - 6, b + 2], [a - 3, b - 4], [a, b - 5], [a + 3, b - 4], [a + 6, b + 2]], LG(0, b - 5, 0, b + 2, '#ffffff', '#ece4d4'), 1.2); for (let k = -2; k <= 2; k++) ln(a + k * 1.6, b - 4, a + k * 1.8, b - 2, 'rgba(160,150,130,0.6)', 0.6, 0); } steam(32, 26); };
  A.mooncake = () => { shadow(32, 56, 22, 3.4); ell(32, 44, 22, 8, '#8a5a28', 1.8); rr(10, 22, 44, 22, 3, LG(0, 22, 0, 44, '#e0a050', '#a86a28'), 1.8); ell(32, 22, 22, 8, LG(0, 14, 0, 30, '#f8c878', '#d89040'), 1.8); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; circ(32 + Math.cos(a) * 18, 22 + Math.sin(a) * 6, 1.4, '#c88030', 0); } x.beginPath(); x.arc(32, 22, 6, 0, TAU); x.lineWidth = 1.2; x.strokeStyle = '#a06020'; x.stroke(); x.beginPath(); x.arc(30, 21, 4, 0.8, 5.2); x.stroke(); };
  A.rice_cake = () => { shadow(32, 54, 18, 3); blob([[14, 44], [16, 26], [32, 18], [48, 26], [50, 44], [32, 50]], RG(28, 30, 2, 24, '#ffffff', '#f4f0e8', '#d8d0c0'), 2); rr(15, 36, 34, 10, 1, '#1e2a1a', 1.4); for (let i = 0; i < 8; i++) circ(20 + i * 3.4, 26 + (i % 3) * 2, 0.6, '#e8e4d8', 0); spot(24, 26, 5, 2.4, 0.6, -0.4); };
  A.roasted_nuts = () => { shadow(32, 58, 18, 3); poly([[14, 22], [50, 22], [32, 60]], LG(14, 22, 50, 60, '#efe0c0', '#c8b088'), 1.8); for (let i = 0; i < 4; i++) ln(18 + i * 9, 22, 32, 58, 'rgba(120,90,50,0.35)', 0.8, 0); for (const [a, b] of [[22, 20], [30, 16], [38, 19], [44, 22], [26, 24], [34, 22]]) { ell(a, b, 4, 3.2, SH('#9a5a28', a, b, 4), 1.2); ln(a - 2, b, a + 2, b, 'rgba(60,30,10,0.6)', 0.6, 0); } };
  A.candied_apple = () => { shadow(32, 58, 16, 3); haft(32, 18, 38, 2, 'lwood', 2); circ(32, 36, 14, RG(26, 30, 1, 16, '#ff9070', '#d02828', '#6a0a0a'), 2); x.save(); x.beginPath(); x.arc(32, 36, 14, 0, TAU); x.clip(); blob([[16, 22], [32, 20], [48, 22], [46, 30], [40, 28], [36, 34], [30, 30], [24, 36], [18, 30]], 'rgba(255,190,60,0.75)', 0); x.restore(); spot(26, 28, 4, 2.4, 0.75, -0.6); ell(36, 50, 3, 2, 'rgba(255,190,60,0.9)', 0.8); };
  A.holiday_sweets = () => { shadow(32, 56, 24, 3); for (const [a, b, c] of [[20, 40, '#c83040'], [42, 42, '#3a8ad8'], [31, 30, '#e8c050']]) { ell(a, b, 7, 5, SH(c, a, b, 7), 1.6); for (const s of [-1, 1]) poly([[a + s * 6, b], [a + s * 12, b - 4], [a + s * 11, b + 4]], c, 1.3); hl([[a - 3, b - 2], [a + 2, b - 3]], 0.6, 1); } blob([[38, 24], [46, 20], [52, 26], [50, 34], [42, 32]], LG(0, 20, 0, 34, '#d89048', '#8a5020'), 1.6); ln(42, 26, 48, 28, '#fffaf0', 1, 0); };
  A.honey = () => { shadow(32, 58, 18, 3); x.beginPath(); x.moveTo(18, 16); x.lineTo(46, 16); x.lineTo(48, 24); x.bezierCurveTo(56, 30, 56, 52, 46, 56); x.lineTo(18, 56); x.bezierCurveTo(8, 52, 8, 30, 16, 24); x.closePath(); fs(RG(28, 36, 2, 26, '#ffd060', '#e09010', '#8a4a08'), 2); rr(14, 12, 36, 7, 2, LG(0, 12, 0, 19, '#efe2c0', '#c8b088'), 1.6); ln(14, 18, 50, 18, '#a01818', 1.6, 0); blob([[18, 24], [22, 30], [20, 34], [17, 29]], '#ffd060', 1); haft(36, 24, 50, 2, 'lwood', 2.4); for (let i = 0; i < 3; i++) ell(50, 4 + i * 2, 3.4, 1, '#c88a40', 0.8); spot(22, 34, 3, 8, 0.4); };
  A.star_jelly = () => { plate({ m: '#d8e4f0' }); glow(32, 34, 22, '#a0c0ff', 0.5); blob([[14, 42], [16, 24], [32, 16], [48, 24], [50, 42], [32, 46]], 'rgba(150,190,255,0.65)', 2); for (const [a, b, r] of [[24, 30, 2.6], [38, 26, 2], [32, 38, 2.4], [42, 36, 1.6]]) star(a, b, r, '#ffffff'); spot(22, 24, 6, 2.4, 0.6, -0.4); };
  A.cheese = () => { shadow(32, 54, 26, 3.4); x.beginPath(); x.moveTo(6, 38); x.bezierCurveTo(6, 22, 58, 22, 58, 38); x.lineTo(58, 44); x.bezierCurveTo(58, 56, 6, 56, 6, 44); x.closePath(); fs(LG(0, 24, 0, 54, '#f8d860', '#e0a820', '#a07010'), 2); poly([[32, 38], [58, 38], [58, 44], [32, 46]], '#f0c840', 1.4); poly([[32, 38], [46, 26], [58, 38]], '#fff0a0', 1.4); for (const [a, b, r] of [[40, 40, 2], [50, 42, 1.4], [46, 33, 1.4], [16, 40, 2.4], [24, 44, 1.6]]) ell(a, b, r, r * 0.7, 'rgba(160,110,10,0.6)', 0); ln(6, 40, 32, 40, 'rgba(120,70,10,0.4)', 1, 0); };
  // рыба
  A.fish_raw = () => { shadow(32, 52, 26, 3); fishShape(31, 34, 1.3, { r: -0.2 }); };
  A.fish_big = () => { shadow(32, 54, 28, 3); fishShape(31, 36, 1.2, { back: '#3a5a2a', side: '#8aa868', belly: '#e8f0d0', fin: '#a05a3a', spots: 'rgba(240,250,220,0.7)', r: -0.15 }); };
  A.fish_cooked = () => { plate(); fishShape(32, 40, 0.95, { back: '#7a4418', side: '#d08a40', belly: '#f0c880', fin: '#a06030', grill: true, cooked: true }); for (const [a, b] of [[16, 46], [46, 46]]) ell(a, b, 3, 1.6, '#6ab048', 0.8, 0.4); };
  A.fish_baked = () => { board(); fishShape(32, 36, 0.95, { back: '#8a5020', side: '#e0a050', belly: '#f8d898', fin: '#b07040', cooked: true }); for (const [a, b] of [[18, 30], [28, 28], [40, 29]]) ell(a, b, 3.4, 1.6, '#5aa040', 0.8, 0.6); circ(50, 44, 4, '#f8e060', 1.2); };
  A.smoked_fish = () => { ln(20, 2, 26, 12, '#c8b090', 1, 0.6); ln(44, 2, 38, 12, '#c8b090', 1, 0.6); rot(32, 36, Math.PI / 2, () => fishShape(0, 0, 1, { back: '#6a3010', side: '#c88030', belly: '#e8b060', fin: '#8a4a18', cooked: true })); };
  A.eel = () => { shadow(32, 54, 26, 3); x.beginPath(); x.moveTo(8, 44); x.bezierCurveTo(18, 24, 30, 56, 42, 36); x.bezierCurveTo(48, 26, 54, 28, 58, 22); x.lineWidth = 9; x.strokeStyle = O; x.stroke(); x.lineWidth = 6.6; x.strokeStyle = LG(0, 20, 0, 50, '#5a6a3a', '#2a3a1a'); x.stroke(); x.lineWidth = 2; x.strokeStyle = 'rgba(220,220,170,0.4)'; x.stroke(); circ(56, 22, 1.2, '#f0f0d0', 0); };
  A.eel_fried = () => { plate(); haft(8, 50, 56, 22, 'lwood', 1.6); for (let i = 0; i < 4; i++) { const t = 0.2 + i * 0.2, a = 8 + 48 * t, b = 50 - 28 * t; ell(a, b, 6, 4.6, SH('#c88030', a, b, 6), 1.6, -0.5); ell(a, b, 2.4, 1.6, '#f0d8b0', 0.6, -0.5); } };
  A.crayfish = () => crayfish('#6a5a3a');
  A.crayfish_boiled = () => { plate(); crayfish('#e04020', true); for (const [a, b] of [[14, 46], [50, 46]]) ell(a, b, 3, 1.4, '#6ab048', 0.6, 0.6); };
  function crayfish(col, small) {
    if (!small) shadow(32, 54, 24, 3);
    for (let i = 0; i < 4; i++) { ln(28 - i * 3, 38, 18 - i * 4, 48 + i, col, 1.2, 1); ln(36 + i * 3, 38, 46 + i * 4, 48 + i, col, 1.2, 1); }
    for (const s of [-1, 1]) { curve([[32 + s * 6, 26], [32 + s * 14, 20], [32 + s * 16, 12]], col, 2.4); blob([[32 + s * 13, 12], [32 + s * 20, 4], [32 + s * 22, 12], [32 + s * 16, 16]], SH(col, 32 + s * 18, 10, 6), 1.4); }
    for (let i = 0; i < 5; i++) ell(32, 28 + i * 5, 7 - i * 0.6, 3.4, SH(col, 32, 28 + i * 5, 7), 1.4);
    blob([[26, 52], [32, 60], [38, 52]], SH(col, 32, 54, 6), 1.2);
    ell(32, 22, 7, 6, SH(col, 32, 22, 7), 1.6); circ(29, 18, 1, '#101010', 0); circ(35, 18, 1, '#101010', 0);
    curve([[30, 17], [22, 8], [12, 6]], tone(col, -0.3), 0.8, 0); curve([[34, 17], [42, 8], [52, 6]], tone(col, -0.3), 0.8, 0);
  }
  // мясо
  A.meat_raw = () => meat();
  A.meat_cooked = () => { plate(); x.save(); x.translate(2, 6); x.scale(0.92, 0.92); meat({ top: '#d0884a', mid: '#9a4a1e', bot: '#5a2408', fat: '#f0c890', grill: true }); x.restore(); };
  A.jerky = () => { shadow(32, 54, 24, 3); for (const [a, r] of [[-8, -0.2], [0, 0.05], [8, 0.25]]) rot(32 + a, 34, r, () => blob([[-4, -20], [3, -21], [5, 0], [3, 20], [-3, 21], [-5, 0]], LG(-5, 0, 5, 0, '#8a3a1a', '#5a1a08', '#3a1004'), 1.6)); ln(16, 34, 48, 34, '#c8a870', 2, 1.4); };
  A.stew = () => bowl('#8a5a2a', { steam: true, spoon: true, inner: () => { for (const [a, b, c] of [[24, 29, '#e07a20'], [36, 31, '#f0e0b0'], [30, 27, '#6aa040'], [42, 28, '#a85a3a']]) ell(a, b, 3, 2, c, 0.8); } });
  const ICOL = (b) => (/meat|jerky/.test(b) ? '#a8523a' : /fish|eel|cray/.test(b) ? '#f0c8a0' : /blue/.test(b) ? '#3a3a8a' : /cloud/.test(b) ? '#f8a030' : /berr|lingon/.test(b) ? '#c02848' : /mush/.test(b) ? '#a8703a' : /cabbage|seaweed|^h_|herb|onion/.test(b) ? '#6ab048' : /turnip/.test(b) ? '#efe4e8' : /bread|rusk|crumb|rice|rye/.test(b) ? '#e8c070' : /honey|dates/.test(b) ? '#e8a020' : /milk/.test(b) ? '#f8f4ec' : /cheese/.test(b) ? '#f0c840' : /apple|cactus/.test(b) ? '#d83a2a' : /nut/.test(b) ? '#9a5a28' : /egg/.test(b) ? '#f8d040' : /water/.test(b) ? '#a8c8e0' : '#c89a5a');
  // своё блюдо: картинка по роду (it.dv.s), цвета и кусочки — по тому, из чего сварено
  const DISH_STYLE = (it) => {
    if (it.dv && it.dv.s) return it.dv.s;
    const n = (it.n || '').toLowerCase(), ing = it.ing || [];
    if (E.Cook && E.Cook.dishStyle && ing.length) return E.Cook.dishStyle(it.n, ing, false, it.drink);
    return it.drink ? 'compote' : ing.includes('water') || /суп|похл|уха|щи|каш/.test(n) ? 'soup' : 'roast';
  };
  A.dish = (it) => {
    it = it || {};
    const all = it.ing || [], ing = all.filter((b) => b !== 'water' && b !== 'salt'), nm = it.n || '', R = rng(hash(nm + all.join()));
    const burnt = /подгор/.test(nm) || (it.dv && it.dv.burnt);
    const cols = ing.length ? ing.map(ICOL) : ['#c88a3a', '#6ab048', '#e8c070'];
    const kind = (b) => (E.Cook && E.Cook.tag ? E.Cook.tag(b).k : '');
    const ofK = (...ks) => ing.filter((b) => ks.includes(kind(b)));
    const main = cols[0], C = (i) => (burnt ? ['#2a2420', '#3a2e24', '#1e1814'][i % 3] : cols[i % cols.length]);
    const herbs = ofK('herb', 'veg').map(ICOL), fruit = ofK('fruit').map(ICOL);
    const greens = () => { if (burnt) return; for (let i = 0; i < 4; i++) { const a = 18 + R() * 28, b = 28 + R() * 10; rot(a, b, R() * 3, () => blob([[0, 2.4], [-3.4, 0], [0, -2.4], [3.4, 0]], LG(-3, -2, 3, 2, '#9ae070', '#3a8a2a'), 0.7)); } };
    const smoke = () => { if (burnt) { x.save(); x.globalAlpha = 0.6; steam(32, 20); x.restore(); } else steam(32, 20); };
    // кусочки в жидкости или на тарелке: мясо — кубики, рыба — ломтики, овощи — полукружья, ягоды — шарики
    const bit = (b, a, c, s) => {
      const k = kind(b), col = burnt ? '#2a2420' : ICOL(b);
      if (k === 'meat') rr(a - 3 * s, c - 2.4 * s, 6 * s, 4.8 * s, 1.4 * s, SH(col, a, c, 4 * s), 0.9);
      else if (k === 'fish') { ell(a, c, 4 * s, 2.4 * s, SH(col, a, c, 4 * s), 0.9, R() - 0.5); ln(a - 2 * s, c, a + 2 * s, c, 'rgba(200,120,80,0.6)', 0.6, 0); }
      else if (k === 'fruit') circ(a, c, 2 * s, SH(col, a, c, 2 * s), 0.8);
      else if (k === 'mush') { ell(a, c - 0.6 * s, 3.4 * s, 2 * s, SH(col, a, c, 3 * s), 0.8); rr(a - 1 * s, c, 2 * s, 2.4 * s, 0.6, '#efe2c8', 0.6); }
      else if (k === 'herb') rot(a, c, R() * 3, () => blob([[0, 2 * s], [-3 * s, 0], [0, -2 * s], [3 * s, 0]], LG(-3, -2, 3, 2, '#9ae070', '#3a8a2a'), 0.6));
      else if (k === 'grain') rr(a - 2.6 * s, c - 2 * s, 5.2 * s, 4 * s, 1 * s, SH(col, a, c, 3 * s), 0.8);
      else ell(a, c, 3 * s, 2 * s, SH(col, a, c, 3 * s), 0.8, R() * 3);
    };
    const pieces = (n, x0, y0, w, h, s) => { const src = ing.length ? ing : ['meat']; for (let i = 0; i < n; i++) bit(src[i % src.length], x0 + R() * w, y0 + R() * h, s || 1); };
    const liquid = (k) => { const L = ofK(k); return L.length ? ICOL(L[0]) : null; };
    const st = DISH_STYLE(it);
    switch (st) {
      case 'fishsoup': case 'soup': {
        const broth = burnt ? '#3a2a1a' : st === 'fishsoup' ? '#e8c890' : nm.match(/щи/i) ? '#c88a4a' : ofK('mush').length ? '#a87a48' : ofK('meat').length ? '#b86a3a' : ofK('veg').length ? '#d0a050' : tone(main, -0.1);
        bowl(broth, { steam: !burnt, spoon: true, m: R() < 0.5 ? 'lwood' : '#e8e4dc', band: R() < 0.5 ? (R() < 0.5 ? '#3a6ab0' : '#b83a2a') : null, inner: () => {
          for (let i = 0; i < 14; i++) ell(12 + R() * 40, 25 + R() * 9, 1 + R(), 0.6, 'rgba(255,230,150,0.45)', 0);
          pieces(7, 14, 26, 34, 6, 0.9); greens();
          if (st === 'fishsoup' && !burnt) for (let i = 0; i < 3; i++) circ(20 + i * 10, 28 + R() * 3, 1.2, '#f08030', 0.4);
        } });
        if (burnt) { x.save(); x.globalAlpha = 0.6; steam(32, 22); x.restore(); }
        return;
      }
      case 'porridge': {
        const base = burnt ? '#4a3a2a' : ofK('dairy').length ? '#f4ead0' : /ржан|rye/.test(nm + all.join()) ? '#a87a50' : '#e0c080';
        bowl(base, { steam: !burnt, spoon: true, m: '#d8c8a8', band: '#a03030', inner: () => {
          for (let i = 0; i < 40; i++) circ(12 + R() * 40, 25 + R() * 9, 0.7, tone(base, R() < 0.5 ? 0.3 : -0.2), 0);
          ell(32, 28, 6, 2.6, burnt ? '#3a2a1a' : '#f8d860', 0.6); spot(30, 27.4, 2.6, 0.8, 0.7); // масло
          if (fruit.length) for (let i = 0; i < 6; i++) circ(18 + R() * 28, 26 + R() * 6, 1.6, SH(fruit[i % fruit.length], 0, 0, 2), 0.6);
          if (ing.includes('honey')) curve([[18, 27], [26, 30], [36, 27], [44, 30]], 'rgba(240,170,40,0.85)', 1.6, 0);
        } });
        return;
      }
      case 'tea': {
        const herb = herbs[0] || '#6ab048', t = burnt ? '#2a1a10' : ing.includes('milk') ? '#d8c8a0' : tone(herb, -0.1);
        cup(LG(14, 26, 50, 34, tone(t, 0.35), t, tone(t, -0.4)), { steam: true, pat: '#3a6ab0' });
        if (!burnt) { for (const [a, b, r] of [[22, 29, -0.4], [40, 30.5, 0.5]]) rot(a, b, r, () => blob([[0, 2], [-4, 0], [0, -2], [4, 0]], LG(-4, -2, 4, 2, tone(herb, 0.4), tone(herb, -0.3)), 0.6)); if (ing.includes('honey')) { haft(46, 46, 58, 34, 'lwood', 1.8); ell(58, 33, 3, 2, '#e8a020', 0.8); } }
        return;
      }
      case 'compote': case 'milkdrink': {
        const liq = burnt ? '#2a1a10' : st === 'milkdrink' ? (ing.includes('honey') ? '#f4dca0' : '#f6f0e4') : /кисель/i.test(nm) ? tone(fruit[0] || main, -0.2) : fruit[0] ? tone(fruit[0], 0.1) : ing.includes('kvass') ? '#6a3a14' : ing.includes('ale') ? '#d89a30' : '#d89a50';
        if (R() < 0.5 || st === 'milkdrink') jug(liq, { body: st === 'milkdrink' ? '#e0d4c0' : '#c87a48', band: '#7a3a20' });
        else { goblet(liq, { m: 'lwood' }); }
        if (!burnt && fruit.length) { for (let i = 0; i < 4; i++) { const a = 44 + (i % 2) * 6, b = 50 + Math.floor(i / 2) * 5; circ(a, b, 2.6, SH(fruit[i % fruit.length], a, b, 2.6), 0.9); } }
        if (!burnt && herbs.length) rot(16, 50, -0.4, () => blob([[0, 3], [-6, 0], [0, -3], [6, 0]], LG(-6, -3, 6, 3, '#9ae070', '#3a8a2a'), 0.9));
        return;
      }
      case 'jar': {
        const j = burnt ? '#2a1a10' : tone(fruit[0] || (ing.includes('honey') ? '#e8a020' : main), -0.1);
        shadow(32, 58, 18, 3);
        x.beginPath(); x.moveTo(17, 18); x.lineTo(47, 18); x.bezierCurveTo(54, 24, 54, 52, 46, 57); x.lineTo(18, 57); x.bezierCurveTo(10, 52, 10, 24, 17, 18); x.closePath(); fs(RG(28, 38, 2, 26, tone(j, 0.4), j, tone(j, -0.55)), 2);
        for (let i = 0; i < 9; i++) circ(18 + R() * 28, 26 + R() * 26, 1.8 + R(), rgba('#000000', 0.18), 0);
        x.beginPath(); x.moveTo(13, 18); x.quadraticCurveTo(20, 8, 32, 7); x.quadraticCurveTo(44, 8, 51, 18); x.closePath(); fs(LG(0, 7, 0, 18, '#f4ecd8', '#c8b090'), 1.6);
        for (let i = 0; i < 6; i++) circ(17 + i * 6, 15 + (i % 2), 1, '#c83030', 0);
        ln(13, 19, 51, 19, '#a01818', 2, 1.2); rr(20, 34, 24, 10, 2, '#f4ecd8', 1.2); ln(24, 39, 40, 39, 'rgba(80,50,30,0.6)', 1, 0);
        spot(19, 30, 2.6, 8, 0.45);
        return;
      }
      case 'pie': case 'sweetpie': {
        shadow(32, 54, 26, 3.4); ell(32, 40, 27, 12, mat('#b8b0a8', 5, 28, 59, 52), 1.8);
        const crust = burnt ? '#3a2a1a' : '#e0a050';
        ell(32, 36, 24, 10, LG(0, 26, 0, 46, tone(crust, 0.35), crust, tone(crust, -0.3)), 1.8);
        if (st === 'sweetpie') {
          const f = burnt ? '#1e1410' : fruit[0] ? tone(fruit[0], -0.15) : ing.includes('honey') ? '#e8a020' : '#f4ead0';
          x.save(); x.beginPath(); x.ellipse(32, 35, 20, 7.8, 0, 0, TAU); x.clip(); x.fillStyle = RG(30, 34, 1, 20, tone(f, 0.3), f, tone(f, -0.4)); x.fillRect(0, 0, 64, 64);
          for (let i = 0; i < 10; i++) circ(14 + R() * 36, 29 + R() * 12, 1.6, tone(f, 0.4), 0);
          for (let i = -2; i <= 2; i++) { ln(32 + i * 9 - 5, 26, 32 + i * 9 + 5, 44, tone(crust, 0.2), 2.6, 1); ln(32 + i * 9 + 5, 26, 32 + i * 9 - 5, 44, tone(crust, 0.2), 2.6, 1); }
          x.restore();
        } else {
          // закрытый пирог: купол, надрезы и косичка, из среза видна начинка
          blob([[9, 38], [12, 26], [24, 17], [40, 17], [52, 26], [55, 38], [32, 44]], LG(0, 16, 0, 44, tone(crust, 0.5), crust, tone(crust, -0.3)), 1.8);
          curve([[12, 34], [22, 38], [32, 39], [42, 38], [52, 34]], tone(crust, 0.25), 2.4, 1);
          for (let i = -1; i <= 1; i++) { ln(28 + i * 9, 23, 33 + i * 9, 30, tone(crust, -0.55), 1.6, 0); }
          for (const [a2, b2] of [[22, 22], [40, 22]]) rot(a2, b2, 0.4, () => blob([[0, 2.4], [-5, 0], [0, -2.4], [5, 0]], LG(-5, -2, 5, 2, tone(crust, 0.5), tone(crust, -0.2)), 0.8));
          poly([[32, 36], [52, 31], [54, 40]], LG(32, 30, 54, 40, tone(C(0), 0.2), tone(C(0), -0.3)), 1.4);
          for (let i = 0; i < 4; i++) bit(ing[i % Math.max(1, ing.length)] || 'meat', 44 + i * 2.2, 35 + (i % 2) * 2, 0.5);
        }
        for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; circ(32 + Math.cos(a) * 23, 36 + Math.sin(a) * 9.6, 1.9, tone(crust, -0.05), 0.7); }
        spot(22, 30, 6, 1.6, 0.4);
        if (!burnt && st === 'pie') greens(); smoke();
        return;
      }
      case 'pies': {
        board();
        for (const [a, b] of [[20, 38], [36, 36], [28, 30], [44, 30]]) { blob([[a - 9, b + 2], [a - 6, b - 5], [a + 6, b - 5], [a + 9, b + 2], [a, b + 4]], LG(0, b - 5, 0, b + 4, burnt ? '#4a3020' : '#f0b860', burnt ? '#2a1a10' : '#b86a28'), 1.4); for (let k = -2; k <= 2; k++) ln(a + k * 2.6, b - 4.6, a + k * 2.6 + 1, b - 2, 'rgba(120,60,20,0.6)', 0.8, 0); spot(a - 3, b - 3, 3, 1, 0.4); }
        smoke(); return;
      }
      case 'loaf': {
        const rye = /ржан|rye/.test(nm + all.join());
        loaf(rye ? { top: '#8a5a38', mid: '#6a3a1c', bot: '#3a1e0a', slash: '#c89a6a' } : burnt ? { top: '#3a2a1a', mid: '#2a1a10', bot: '#140a04', slash: '#4a3a2a' } : { flour: true });
        if (!burnt && herbs.length) for (let i = 0; i < 6; i++) circ(14 + R() * 36, 20 + R() * 16, 1, '#4a8a2a', 0);
        return;
      }
      case 'flat': {
        plate();
        const fc = burnt ? '#3a2a1a' : /блин/i.test(nm) ? '#f0c060' : /сырник|творож/i.test(nm) ? '#e8b060' : '#e0b060';
        for (let i = 0; i < 4; i++) { const b = 42 - i * 3.2; ell(32, b, 20 - i * 0.5, 6.4, LG(0, b - 6, 0, b + 6, tone(fc, 0.3), fc, tone(fc, -0.35)), 1.4); for (let k = 0; k < 6; k++) circ(18 + R() * 28, b - 2 + R() * 3, 0.9, tone(fc, -0.4), 0); }
        const top = fruit[0] || (ing.includes('honey') ? '#e8a020' : ofK('dairy').length ? '#fff8ec' : herbs[0] || null);
        if (top && !burnt) { blob([[24, 31], [30, 28], [40, 29], [42, 32], [32, 34]], LG(0, 28, 0, 34, tone(top, 0.35), top), 1); if (fruit.length) for (let i = 0; i < 4; i++) circ(26 + i * 4, 30 + (i % 2), 1.8, SH(fruit[0], 0, 0, 2), 0.6); }
        smoke(); return;
      }
      case 'salad': {
        bowl(burnt ? '#2a2420' : '#5a9a3a', { m: R() < 0.5 ? 'lwood' : '#e8e4dc', inner: () => {
          for (let i = 0; i < 12; i++) { const a = 12 + R() * 40, b = 22 + R() * 10; rot(a, b, R() * 3, () => blob([[0, 4], [-6, 0], [0, -4], [6, 0]], LG(-6, -4, 6, 4, burnt ? '#3a3020' : tone(herbs[i % Math.max(1, herbs.length)] || '#6ab048', 0.35), burnt ? '#1a1410' : tone(herbs[i % Math.max(1, herbs.length)] || '#6ab048', -0.3)), 0.8)); }
          pieces(6, 16, 23, 30, 6, 0.8);
        } });
        if (!burnt) for (let i = 0; i < 5; i++) { const a = 16 + R() * 32, b = 18 + R() * 8; rot(a, b, R() * 3, () => blob([[0, 4], [-6, 0], [0, -4], [6, 0]], LG(-6, -4, 6, 4, '#9ae070', '#3a8a2a'), 1)); }
        return;
      }
      case 'sweets': {
        board();
        const sc = fruit.length ? fruit : ing.includes('honey') ? ['#e8a020'] : ofK('nut').length ? ['#9a5a28'] : [main];
        if (/козинак|орех/i.test(nm) || ofK('nut').length) { for (let i = 0; i < 3; i++) { const a = 14 + i * 13; rr(a, 30 - i * 2, 12, 9, 2, LG(0, 28, 0, 40, '#f0b850', '#b8701c'), 1.3); for (let k = 0; k < 6; k++) ell(a + 2 + R() * 8, 32 - i * 2 + R() * 5, 1.4, 1, '#7a4418', 0); spot(a + 3, 31 - i * 2, 3, 1, 0.5); } }
        else { for (let i = 0; i < 6; i++) { const c = burnt ? '#2a1a10' : sc[i % sc.length], a = 14 + (i % 3) * 13, b = 34 - Math.floor(i / 3) * 8; rr(a, b, 11, 8, 2, LG(a, b, a + 11, b + 8, tone(c, 0.45), c, tone(c, -0.4)), 1.3); for (let k = 0; k < 5; k++) circ(a + 2 + R() * 7, b + 1.6 + R() * 4, 0.5, 'rgba(255,255,255,0.8)', 0); spot(a + 3, b + 2, 3, 1, 0.5); } }
        return;
      }
      case 'crayfish': {
        plate(); x.save(); x.translate(10, 12); x.scale(0.68, 0.68);
        for (let i = 0; i < 4; i++) { ln(28 - i * 3, 38, 18 - i * 4, 48 + i, '#e04020', 1.2, 1); ln(36 + i * 3, 38, 46 + i * 4, 48 + i, '#e04020', 1.2, 1); }
        for (let i = 0; i < 5; i++) ell(32, 28 + i * 5, 7 - i * 0.6, 3.4, SH('#e04020', 32, 28 + i * 5, 7), 1.4);
        ell(32, 22, 7, 6, SH('#e04020', 32, 22, 7), 1.6); x.restore();
        mug('#d89a30', { m: 'lwood', foam: true }); return;
      }
      case 'cutlets': {
        plate();
        const cc = burnt ? '#2a1a10' : ofK('fish').length ? '#d8a060' : '#9a5a2a';
        for (const [a, b] of [[22, 40], [38, 41], [30, 34]]) { ell(a, b, 9, 5.4, SH(cc, a, b, 9), 1.6); for (let k = 0; k < 8; k++) circ(a - 6 + R() * 12, b - 3 + R() * 5, 0.7, tone(cc, 0.4), 0); spot(a - 3, b - 2.4, 3, 1, 0.4); }
        greens(); smoke(); return;
      }
      case 'fish': {
        plate();
        const fc = burnt ? '#2a1a10' : '#c88040';
        x.save(); x.translate(32, 40); x.scale(0.95, 0.95); x.translate(-32, -40);
        fishShape(30, 40, 0.9, { back: tone(fc, -0.35), side: fc, belly: tone(fc, 0.4), fin: tone(fc, -0.2), grill: true, cooked: true });
        x.restore();
        for (let i = 0; i < 3; i++) { const a = 44 + i * 4, b = 46 - i * 2; ell(a, b, 3, 1.4, '#f8e060', 0.8, 0.4); }
        greens(); if (ing.length > 1) pieces(4, 14, 44, 10, 4, 0.7); smoke(); return;
      }
      case 'pan': {
        shadow(32, 54, 26, 3); ln(46, 40, 62, 48, '#3a2a1a', 4);
        ell(28, 42, 24, 10, LG(0, 32, 0, 52, '#4a4a52', '#1a1a20'), 2); ell(28, 40, 20, 7, '#2a2a30', 0);
        x.save(); x.beginPath(); x.ellipse(28, 40, 20, 7, 0, 0, TAU); x.clip(); x.fillStyle = RG(28, 40, 1, 20, burnt ? '#2a2018' : '#8a5a2a', burnt ? '#14100c' : '#4a2a14'); x.fillRect(0, 30, 64, 20);
        const ms = ofK('mush'); for (let i = 0; i < 7; i++) { const a = 13 + R() * 30, b = 36 + R() * 7; const c = burnt ? '#2a2018' : tone(ms[i % Math.max(1, ms.length)] ? ICOL(ms[i % ms.length]) : '#a8703a', 0.15); ell(a, b, 5.2, 3.2, SH(c, a, b, 4.6), 1.1); ell(a, b + 1, 1.2, 1.4, burnt ? '#3a2a1a' : '#e8d0a0', 0); }
        pieces(4, 14, 36, 28, 6, 0.7); x.restore(); greens(); smoke(); return;
      }
      case 'stew': {
        x.save(); plate({ m: '#d8c8a8' }); x.restore();
        const sc = burnt ? '#3a2a1a' : herbs[0] ? tone(herbs[0], -0.1) : '#c88a3a';
        blob([[12, 42], [16, 34], [30, 30], [46, 32], [52, 40], [44, 48], [22, 48]], RG(30, 38, 2, 22, tone(sc, 0.3), sc, tone(sc, -0.35)), 1.4);
        pieces(9, 16, 33, 32, 11, 0.9); greens(); smoke(); return;
      }
      default: { // жаркое: в горшочке или на тарелке
        if (R() < 0.5) {
          shadow(32, 58, 22, 3.4);
          x.beginPath(); x.moveTo(10, 28); x.bezierCurveTo(8, 50, 20, 58, 32, 58); x.bezierCurveTo(44, 58, 56, 50, 54, 28); x.closePath(); fs(SH('#b05a2a', 28, 40, 26), 2);
          ln(9, 34, 55, 34, '#7a3414', 2, 0); for (let i = 0; i < 6; i++) circ(16 + i * 6.4, 44, 1.2, '#f0c890', 0);
          ell(32, 28, 22, 6, '#6a2a10', 1.8);
          x.save(); x.beginPath(); x.ellipse(32, 28, 20, 4.8, 0, 0, TAU); x.clip(); x.fillStyle = burnt ? '#2a1a10' : '#8a4a20'; x.fillRect(0, 20, 64, 20); pieces(8, 14, 24, 36, 6, 0.9); x.restore();
          greens(); steam(32, 20);
        } else {
          plate(); pieces(12, 16, 32, 32, 12, 1.2); greens(); smoke();
        }
      }
    }
  };
  A.burnt = () => { shadow(32, 54, 22, 3); blob([[12, 44], [16, 28], [30, 22], [48, 26], [52, 42], [36, 50]], SH('#2a2420', 32, 38, 20), 2); for (let i = 0; i < 6; i++) ln(18 + i * 5, 30 + (i % 2) * 4, 22 + i * 5, 40, '#4a3a30', 1, 0); x.save(); x.globalAlpha = 0.5; steam(32, 20); x.restore(); };
  A.mushroom_fried = () => { shadow(32, 54, 26, 3); ln(46, 38, 62, 46, '#3a2a1a', 4); ell(28, 40, 24, 10, LG(0, 30, 0, 50, '#4a4a52', '#1a1a20'), 2); ell(28, 38, 20, 7, '#2a2a30', 0); for (const [a, b] of [[20, 36], [30, 34], [38, 38], [26, 40]]) { ell(a, b, 5, 3, SH('#a8703a', a, b, 5), 1.2); ell(a, b + 1, 1.4, 1.6, '#e8d0a0', 0); } for (const [a, b] of [[34, 40], [18, 39]]) ell(a, b, 2, 1, '#6aa040', 0); };
  A.sweet_rice = () => bowl('#f4ecd8', { m: '#e8e4dc', band: '#c83030', inner: () => { for (const [a, b, c] of [[26, 28, '#c83040'], [34, 30, '#3a3a8a'], [40, 27, '#c83040'], [30, 26, '#e8c050']]) circ(a, b, 1.6, c, 0.6); } });
  // овощи и плоды
  A.apple = () => { shadow(32, 56, 18, 3); x.beginPath(); x.moveTo(32, 20); x.bezierCurveTo(48, 10, 58, 30, 50, 46); x.bezierCurveTo(44, 58, 36, 54, 32, 52); x.bezierCurveTo(28, 54, 20, 58, 14, 46); x.bezierCurveTo(6, 30, 16, 10, 32, 20); fs(RG(24, 28, 2, 28, '#ff8a70', '#d02a2a', '#6a0a0a'), 2); haft(32, 22, 34, 10, 'wood', 2); blob([[34, 14], [42, 8], [48, 12], [40, 16]], LG(34, 8, 48, 16, '#8ad870', '#3a8a2a'), 1.3); spot(22, 28, 4, 2.6, 0.6, -0.6); for (let i = 0; i < 8; i++) circ(20 + (i * 11) % 26, 32 + (i * 7) % 16, 0.6, 'rgba(255,240,150,0.5)', 0); };
  A.berries = () => berries('#c02848');
  A.lingonberry = () => berries('#d01830', { r: 3.6, n: 18 });
  A.blueberry = () => berries('#3a3a8a', { r: 4, n: 15, bloom: true, crown: true });
  A.cloudberry = () => { shadow(32, 54, 20, 3); for (const s of [-1, 1]) rot(32 + s * 10, 20, s * 0.5, () => blob([[0, 6], [-7, 0], [-4, -8], [0, -6], [4, -8], [7, 0]], LG(-7, -8, 7, 6, '#7ac860', '#3a8a2a'), 1.4)); for (const [cx, cy] of [[22, 40], [42, 38]]) { const R = rng(cx); for (let i = 0; i < 16; i++) { const a = R() * TAU, d = R() * 8; circ(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.9, 3.6, SH('#f8a030', cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.9, 3.6), 0.9); } } };
  A.hazelnut = () => { shadow(32, 54, 20, 3); for (const [a, b] of [[21, 34], [43, 32], [32, 46]]) { blob([[a - 10, b - 3], [a - 8, b - 12], [a, b - 16], [a + 8, b - 12], [a + 10, b - 3], [a, b + 3]], LG(0, b - 16, 0, b, '#a8d070', '#5a8a30'), 1.4); ell(a, b + 3, 8.4, 8.8, SH('#a86a30', a, b + 3, 8), 1.8); ell(a, b - 2, 5.4, 2, '#e8c890', 0.8); spot(a - 3, b + 1, 2, 1.4, 0.5, -0.5); } };
  A.mushrooms = () => { shadow(32, 56, 24, 3); mushroom(22, 32, 1, '#8a5a30'); mushroom(42, 36, 0.85, '#a86a3a'); mushroom(32, 44, 0.6, '#7a4a28'); };
  A.mushroom_white = () => { shadow(32, 56, 22, 3); mushroom(30, 30, 1.25, '#7a4420', { stem: '#f0e4c8' }); mushroom(46, 40, 0.7, '#8a5028', { stem: '#f0e4c8' }); };
  A.mushroom_fly = () => { shadow(32, 56, 22, 3); mushroom(32, 30, 1.3, '#d82a1a', { dots: true, ring: true }); };
  A.seaweed = () => { shadow(32, 56, 22, 3); for (let i = 0; i < 5; i++) { const b = 16 + i * 8; curve([[b, 58], [b - 6, 44], [b + 4, 30], [b - 2, 16], [b + 3, 6]], ['#3a7a4a', '#4a9a5a', '#2a6a3a'][i % 3], 4, 2); } };
  A.wild_onion = () => herbBundle({ k: 'onion', n: 4, stem: '#5aa040', spread: 7, root: () => { for (let i = 0; i < 3; i++) { const a = 26 + i * 6; ell(a, 54, 4.4, 5, SH('#f0e8f0', a, 54, 5), 1.4); for (let k = -1; k <= 1; k++) ln(a + k, 58, a + k * 2, 62, '#c8b8a0', 0.6, 0); } } });
  A.dates = () => { shadow(32, 54, 22, 3); curve([[14, 8], [30, 16], [48, 12]], '#8a6a3a', 1.8); for (const [a, b] of [[18, 28], [26, 34], [34, 30], [42, 36], [30, 42], [22, 44], [38, 46]]) { ell(a, b, 4, 7, SH('#8a3a14', a, b, 6), 1.4, 0.2); spot(a - 1.4, b - 3, 1, 2.4, 0.5, 0.2); } };
  A.cactus_fruit = () => { shadow(32, 56, 18, 3); ell(32, 36, 14, 18, RG(28, 30, 2, 20, '#ff90b0', '#d02868', '#6a0a30'), 2); for (let i = 0; i < 12; i++) { const a = 22 + (i * 13) % 22, b = 24 + (i * 7) % 26; ln(a, b, a + 1.4, b - 1.4, '#f8f0c0', 0.6, 0); circ(a, b, 0.8, '#f8f0c0', 0); } blob([[24, 18], [28, 12], [32, 16], [36, 12], [40, 18]], '#5a9a3a', 1.2); spot(26, 26, 3, 5, 0.4, 0.3); };
  A.cattail = () => { shadow(32, 58, 18, 3); for (const [a, b] of [[26, 0], [38, 1]]) { haft(a, 58, a + b * 4, 8, '#7a8a40', 2); rr(a + b * 4 - 3.4 + (a - 26) * -0.1, 12, 6.8, 18, 3.4, LG(0, 12, 0, 30, '#8a5a30', '#5a3418'), 1.6); } blob([[20, 50], [26, 44], [34, 48], [40, 46], [44, 54], [32, 58]], SH('#e8dcc0', 32, 52, 12), 1.6); };
  A.turnip = () => { shadow(32, 58, 18, 3); for (const [a, r] of [[-0.4, 18], [0, 22], [0.4, 18]]) rot(32, 26, a, () => blob([[0, 0], [-4, -r * 0.5], [0, -r], [4, -r * 0.5]], LG(-4, -r, 4, 0, '#8ad870', '#3a8a2a'), 1.3)); x.beginPath(); x.moveTo(32, 58); x.bezierCurveTo(16, 50, 12, 26, 32, 24); x.bezierCurveTo(52, 26, 48, 50, 32, 58); fs(LG(0, 24, 0, 58, '#b04a9a', '#e8d8e0', '#f8f0f0'), 2); spot(24, 34, 3, 5, 0.4, 0.3); ln(32, 58, 33, 63, '#c8b8a8', 0.8, 0); };
  A.cabbage = () => { shadow(32, 56, 22, 3); circ(32, 36, 20, RG(28, 30, 2, 22, '#e0f8c0', '#9ad070', '#4a8a30'), 2); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3; x.beginPath(); x.arc(32 + Math.cos(a) * 6, 36 + Math.sin(a) * 6, 14, a + 1.6, a + 3.4); x.lineWidth = 1.2; x.strokeStyle = 'rgba(60,110,40,0.6)'; x.stroke(); } for (let i = 0; i < 4; i++) ln(32, 36, 32 + Math.cos(i * 1.6) * 16, 36 + Math.sin(i * 1.6) * 16, 'rgba(240,255,220,0.5)', 1, 0); spot(26, 28, 5, 3, 0.4, -0.5); };
  // напитки
  A.ale = () => mug('#d89030', { foam: true });
  A.kvass = () => mug('#6a3a14', { m: 'lwood' });
  A.sbiten = () => mug('#a85a20', { m: '#b8704a', steam: true });
  A.tea = () => cup('#b8702a', { pat: '#3a6ab0', steam: true });
  A.mulled_wine = () => goblet('#8a1a2a', { slice: true, steam: true });
  A.milk = () => jug('#f8f8f0');
  const MILK = { milk_meadow: ['#f8f8f0', '#d8b8e0', (a, b) => flower('#f0f0f0', 2.4, 6, '#f0c030')(a, b)], milk_forest: ['#f0f4e8', '#6a8a4a', (a, b) => leafL('#5aa040', 12, 4)(a + 2, b + 6, 0)], milk_mountain: ['#f4f8ff', '#8a9ab0', (a, b) => poly([[a - 8, b + 5], [a, b - 6], [a + 8, b + 5]], '#a8b0c0', 1)], milk_sand: ['#f8ecd0', '#d8a868', (a, b) => { circ(a, b - 1, 4, '#f8c040', 1); for (let i = 0; i < 8; i++) { const q = i / 8 * TAU; ln(a + Math.cos(q) * 5, b - 1 + Math.sin(q) * 5, a + Math.cos(q) * 7, b - 1 + Math.sin(q) * 7, '#f8c040', 1, 0); } }], milk_snow: ['#f4faff', '#a8d0f0', (a, b) => { for (let i = 0; i < 3; i++) ln(a + Math.cos(i * 1.05) * 6, b + Math.sin(i * 1.05) * 6, a - Math.cos(i * 1.05) * 6, b - Math.sin(i * 1.05) * 6, '#ffffff', 1.4, 1); }], milk_bog: ['#e8ecd8', '#6a7a4a', (a, b) => { circ(a - 3, b, 2.4, '#7a8a40', 1); circ(a + 3, b + 2, 1.6, '#7a8a40', 1); }], milk_ember: ['#fff0e0', '#c84a20', (a, b) => { blob([[a, b - 7], [a + 4, b], [a, b + 4], [a - 4, b]], '#ff9030', 1); glow(a, b, 8, '#ff8020', 0.6); }] };
  for (const k in MILK) A[k] = () => jug(MILK[k][0], { body: MILK[k][1], band: tone(MILK[k][1], -0.3), mark: MILK[k][2] });
  // зелья
  const POT = {
    p_heal: ['#e02a3a', { shape: 'round', label: (a, b) => { x.save(); x.translate(a, b - 1); heartPath(0, 0, 3.4); fs('#c82030', 0.8); x.restore(); } }],
    p_spirit: ['#3a7ae0', { shape: 'tall', glow: '#80b0ff', swirl: 'rgba(220,240,255,0.7)' }],
    p_antidote: ['#4ac04a', { shape: 'square', label: (a, b) => { ln(a - 3, b, a + 3, b, '#2a8a2a', 1.4, 0); ln(a, b - 3, a, b + 3, '#2a8a2a', 1.4, 0); } }],
    p_night: ['#7a3ad0', { shape: 'gourd', inner: () => { x.beginPath(); x.arc(32, 44, 4, 0.6, 5.6); x.fillStyle = 'rgba(255,250,200,0.7)'; x.fill(); } }],
    p_breath: ['#2ab0b0', { shape: 'round', bubbles: true }],
    p_str: ['#e05a20', { shape: 'square', stop: 'wax', label: (a, b) => { ln(a - 3, b + 2, a, b - 3, '#8a2a10', 1.4, 0); ln(a, b - 3, a + 3, b + 2, '#8a2a10', 1.4, 0); } }],
    p_warm: ['#f09020', { shape: 'gourd', glow: '#ffa040' }],
    p_sleep: ['#a890e0', { shape: 'tall', inner: () => { for (const [a, b] of [[28, 38], [36, 46], [30, 50]]) star(a, b, 1.6, '#ffffff'); } }],
    p_sludge: ['#6a6030', { shape: 'flat', bubbles: true, level: 0.5 }],
    holy_water: ['#c8e8ff', { shape: 'heart', stop: 'gold', glow: '#fff0b0', level: 0.7 }],
    p_fire: ['#ff5a10', { shape: 'round', stop: 'fuse', glow: '#ff6010' }],
    p_acid: ['#a0e030', { shape: 'vial', bubbles: true, level: 0.75 }],
    cure: ['#e8d8a0', { shape: 'vial', string: true, label: (a, b) => { ln(a - 2, b, a + 2, b, '#8a2a2a', 1, 0); } }],
  };
  for (const k in POT) A[k] = () => { bottle(POT[k][0], POT[k][1]); if (k === 'p_acid') { x.save(); x.globalAlpha = 0.6; steam(32, 4); x.restore(); } };
  A.empty_bottle = () => bottle('#c8e0e8', { shape: 'round', level: 0.02, stop: false });
  A.soul_bottle = () => bottle('#c8d0e8', { shape: 'round', glow: '#c0d0ff', inner: () => { for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(32, 42, 4 + i * 3, i, i + 3.6); x.lineWidth = 2; x.strokeStyle = 'rgba(255,255,255,0.55)'; x.stroke(); } } });
  A.lamp_oil = () => bottle('#e0b840', { shape: 'flat', level: 0.6 });
  A.wyvern_venom = () => bottle('#6ad040', { shape: 'vial', swirl: 'rgba(160,80,200,0.8)', stop: 'wax' });
  A.waterskin = () => { shadow(32, 58, 18, 3); blob([[16, 22], [10, 40], [18, 56], [46, 56], [52, 40], [44, 22], [38, 18], [26, 18]], SH('#8a5a30', 30, 38, 24), 2); rr(26, 8, 12, 12, 2, mat('dwood', 26, 8, 38, 20), 1.6); rr(25, 5, 14, 5, 2, '#3a2010', 1.4); curve([[18, 24], [8, 10], [30, 4], [26, 8]], '#5a3418', 1.6); x.setLineDash([2, 2]); x.beginPath(); x.moveTo(14, 46); x.quadraticCurveTo(32, 52, 50, 46); x.lineWidth = 1; x.strokeStyle = 'rgba(240,220,180,0.6)'; x.stroke(); x.setLineDash([]); spot(20, 32, 3, 7, 0.3, 0.3); };
  // ---------- травы ----------
  const HERB = {
    h_plantain: { stem: '#5a8a30', n: 3, spread: 10, leaf: (a, b, s) => rot(a, b, s * 0.6, () => { blob([[0, 0], [-6, -8], [0, -18], [6, -8]], LG(-6, -18, 6, 0, '#9ad870', '#3a8a2a'), 1.2); for (const k of [-2, 0, 2]) ln(k * 0.4, -1, k, -16, 'rgba(230,255,200,0.6)', 0.6, 0); }), lc: 2 },
    h_wormwood: { stem: '#8a9a88', n: 6, leaf: (a, b, s) => { for (let i = 0; i < 3; i++) ln(a, b, a + s * (4 + i), b - 2 - i * 2, '#b8c8b8', 1.2, 0.8); }, lc: 4 },
    h_mandrake: { stem: '#4a7a30', n: 4, spread: 8, leaf: leafL('#4a8a2a', 10, 4), lc: 2, root: () => { blob([[24, 44], [30, 40], [38, 42], [40, 50], [44, 58], [38, 56], [34, 62], [30, 58], [24, 62], [26, 54], [20, 52]], SH('#b89060', 32, 50, 14), 1.8); circ(29, 46, 0.9, '#2a1a10', 0); circ(34, 46, 0.9, '#2a1a10', 0); x.beginPath(); x.arc(31.5, 49, 2, 0.2, Math.PI - 0.2); x.lineWidth = 0.8; x.strokeStyle = '#2a1a10'; x.stroke(); } },
    h_moonwort: { stem: '#6a8aa0', n: 4, leaf: (a, b, s) => { x.beginPath(); x.arc(a + s * 3, b, 4, 0, TAU); fs(LG(a, b - 4, a, b + 4, '#e0f0ff', '#8ab0d0'), 1); }, lc: 3, top: (a, b) => { x.beginPath(); x.arc(a, b, 4, 0.6, 5.6); fs('#f0f0c0', 1); glow(a, b, 7, '#d0e0ff', 0.5); } },
    h_bloodroot: { stem: '#6a3a2a', n: 4, leaf: leafL('#4a7a3a', 9, 3.4), lc: 2, top: flower('#ffffff', 2.4, 8, '#f0c030'), root: () => { for (let i = 0; i < 3; i++) curve([[28 + i * 4, 48], [26 + i * 5, 56], [30 + i * 4, 62]], '#b02020', 3); } },
    h_ashbloom: { stem: '#5a5a5a', n: 4, leaf: leafL('#7a7a70', 8, 3), lc: 2, top: flower('#c8c0b8', 3, 6, '#ff6a20') },
    h_frost: { stem: '#8ab0c8', n: 5, leaf: leafL('#c0e0f0', 9, 3), lc: 2, top: (a, b) => star(a, b, 4, '#f0faff') },
    h_saltmoss: { stem: '#b0b8a8', n: 6, spread: 5, leaf: (a, b) => circ(a, b, 2.4, '#e8ece0', 0.8), lc: 4 },
    h_sundew: { stem: '#9a3a3a', n: 5, leaf: (a, b, s) => { ln(a, b, a + s * 6, b - 3, '#c84a3a', 1, 0.6); circ(a + s * 6, b - 3, 1.4, 'rgba(220,250,255,0.9)', 0.6); }, lc: 3, top: (a, b) => circ(a, b, 2, 'rgba(220,250,255,0.9)', 0.8) },
    h_sage: { stem: '#7a9070', n: 4, leaf: leafL('#9ab090', 12, 4.4), lc: 3 },
    h_chamomile: { stem: '#5a9a3a', n: 5, leaf: (a, b, s) => ln(a, b, a + s * 5, b - 3, '#6ab048', 1, 0.6), lc: 2, top: flower('#ffffff', 3, 10, '#f8c820') },
    h_mint: { stem: '#3a8a3a', n: 4, leaf: leafL('#5ad050', 9, 4.4), lc: 4 },
    h_nettle: { stem: '#3a6a2a', n: 4, leaf: (a, b, s) => rot(a, b, s * 0.9, () => { poly([[0, 0], [-4, -3], [-5, -6], [-3, -8], [-4, -11], [0, -15], [4, -11], [3, -8], [5, -6], [4, -3]], LG(-5, -15, 5, 0, '#6aa040', '#2a5a1a'), 1); }), lc: 4 },
    h_thyme: { stem: '#6a5a3a', n: 6, spread: 5, leaf: (a, b) => ell(a, b, 1.6, 1, '#6a9a4a', 0.5), lc: 5, top: (a, b) => { for (let i = 0; i < 4; i++) circ(a + (i % 2) * 2 - 1, b + i * 2, 1.4, '#c080d0', 0.5); } },
    h_garlic: { stem: '#4a9a3a', n: 3, spread: 12, leaf: (a, b, s) => rot(a, b, s * 0.4, () => blob([[0, 0], [-5, -10], [0, -24], [5, -10]], LG(-5, -24, 5, 0, '#8ae070', '#2a8a2a'), 1.2)), lc: 1, top: flower('#ffffff', 1.6, 6, '#f8f0c0') },
    h_rosehip: { stem: '#6a3a20', n: 4, leaf: leafL('#4a8a3a', 7, 3), lc: 2, top: (a, b) => { ell(a, b, 3.4, 4.4, SH('#e04020', a, b, 4), 1.2); poly([[a - 2, b - 4], [a, b - 7], [a + 2, b - 4]], '#3a2a10', 0); } },
    h_yarrow: { stem: '#5a8a3a', n: 5, leaf: (a, b, s) => { for (let i = 0; i < 4; i++) ln(a + s * i, b - i, a + s * (i + 2), b - i - 2, '#6ab048', 0.6, 0); }, lc: 3, top: (a, b) => { for (let i = 0; i < 7; i++) circ(a + (i % 4) * 2 - 3, b + Math.floor(i / 4) * 2, 1.3, '#f8f4e8', 0.5); } },
    h_stjohn: { stem: '#5a7a30', n: 5, leaf: leafL('#6aa040', 6, 2.4), lc: 3, top: flower('#f8d020', 2.6, 5, '#e09010') },
    h_lavender: { stem: '#6a8a6a', n: 6, spread: 5, leaf: leafL('#90a890', 6, 1.6), lc: 2, top: (a, b) => { for (let i = 0; i < 5; i++) ell(a, b + i * 2.4, 1.8, 1.4, '#9a6ad8', 0.5); } },
    h_lichen: { stem: '#8a9a7a', n: 0, root: () => { const R = rng(17); for (let i = 0; i < 26; i++) { const a = 14 + R() * 36, b = 18 + R() * 34; blob([[a - 4, b], [a - 2, b - 4], [a + 2, b - 3], [a + 4, b + 1], [a, b + 3]], ['#a8b890', '#8a9a70', '#c8d0b0'][Math.floor(R() * 3)], 0.8); } } },
  };
  for (const k in HERB) A[k] = () => { shadow(32, 60, 16, 2.6); herbBundle(Object.assign({ k }, HERB[k])); };
  A.bouquet = () => { shadow(32, 60, 16, 2.6); herbBundle({ k: 'bq', n: 7, spread: 6, stem: '#4a8a30', leaf: leafL('#5ab048', 7, 3), lc: 1, top: (a, b, R, i) => flower(['#f07ab0', '#f8e060', '#ffffff', '#a080f0', '#f05050'][i % 5], 3, 6, '#f8c030')(a, b) }); };
  A.wreath = () => { shadow(32, 56, 22, 3); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; rot(32 + Math.cos(a) * 18, 34 + Math.sin(a) * 14, a + Math.PI / 2, () => blob([[0, 4], [-3, 0], [0, -6], [3, 0]], LG(-3, -6, 3, 4, '#8ad870', '#3a8a2a'), 1)); } for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2; flower(['#f8e060', '#ffffff', '#f07ab0'][i % 3], 2.2, 6, '#f8a030')(32 + Math.cos(a) * 18, 34 + Math.sin(a) * 14); } };
  A.fern_flower = () => { glow(32, 26, 30, '#ff6030', 0.6); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) rot(32, 50, s * (0.5 + i * 0.35), () => { curve([[0, 0], [0, -20]], '#3a7a2a', 1.4, 1); for (let k = 2; k < 18; k += 3) { ln(0, -k, -4, -k - 3, '#5ab048', 1, 0.6); ln(0, -k, 4, -k - 3, '#5ab048', 1, 0.6); } }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; blob([[32, 24], [32 + Math.cos(a - 0.3) * 8, 24 + Math.sin(a - 0.3) * 8], [32 + Math.cos(a) * 12, 24 + Math.sin(a) * 12], [32 + Math.cos(a + 0.3) * 8, 24 + Math.sin(a + 0.3) * 8]], LG(20, 12, 44, 36, '#fff0a0', '#ff6020'), 1.2); } circ(32, 24, 3.4, '#fffbe0', 1); };
  // ---------- материалы ----------
  A.mana_shard = () => crystals('#60a0ff');
  A.crystal = () => crystals('#c8e8ff', { glow: false });
  A.star_shard = () => { glow(32, 32, 30, '#fff0a0', 0.55); gem(32, 32, 14, '#fff4c0', { n: 5 }); for (const [a, b] of [[14, 14], [50, 18], [48, 50]]) star(a, b, 3, '#ffffff'); };
  A.iron_ore = () => rock('#5a524c', { veins: '#b8703a' });
  A.star_metal = () => rock('#2a2a3a', { veins: '#5a6aa0', sparks: '#c8d8ff' });
  A.silver_nugget = () => { shadow(32, 54, 18, 3); blob([[16, 40], [18, 26], [30, 18], [44, 22], [50, 36], [40, 48], [24, 48]], SH('#d8dce6', 32, 34, 18), 2); for (const [a, b] of [[26, 28], [38, 34]]) spot(a, b, 3, 1.6, 0.7, -0.4); };
  A.gold_nugget = () => { shadow(32, 54, 18, 3); blob([[14, 38], [20, 24], [34, 18], [46, 24], [50, 38], [36, 48], [22, 46]], SH('#f0c040', 32, 34, 18), 2); for (const [a, b] of [[24, 28], [40, 32]]) spot(a, b, 3, 1.6, 0.75, -0.4); star(44, 22, 3, '#ffffff'); };
  A.iron_ingot = () => { shadow(32, 54, 24, 3); blob([[10, 40], [14, 26], [32, 20], [50, 26], [54, 40], [32, 48]], SH('#6a6a72', 32, 34, 22), 2); const R = rng(8); for (let i = 0; i < 14; i++) circ(16 + R() * 32, 26 + R() * 18, 0.8 + R(), 'rgba(30,30,36,0.6)', 0); hl([[16, 30], [30, 23]], 0.35, 1.8); };
  A.stone_block = () => { shadow(32, 56, 24, 3); poly([[10, 26], [32, 16], [54, 26], [32, 36]], '#b8b0a4', 1.8); poly([[10, 26], [32, 36], [32, 56], [10, 46]], '#8a8478', 1.8); poly([[32, 36], [54, 26], [54, 46], [32, 56]], '#6a645a', 1.8); for (const [a, b] of [[18, 36], [40, 40], [24, 24]]) ln(a, b, a + 4, b + 2, 'rgba(0,0,0,0.3)', 0.8, 0); };
  A.nails = () => { shadow(32, 54, 22, 3); for (let i = 0; i < 6; i++) { const a = 14 + i * 7, r = (i % 3 - 1) * 0.3; rot(a, 38, r, () => { rr(-1.2, -14, 2.4, 26, 0.8, across('iron', 3), 1.2); ell(0, -14, 3.4, 1.4, mat('iron', -3, -15, 3, -13), 1); poly([[-1.2, 12], [0, 16], [1.2, 12]], '#8a8e96', 0.8); }); } };
  A.wood = () => { shadow(32, 54, 26, 3); rr(8, 24, 44, 22, 3, LG(0, 24, 0, 46, '#9a6a3a', '#7a4a24', '#4a2a12'), 2); for (let i = 0; i < 5; i++) ln(10, 28 + i * 4, 48, 28 + i * 4 + (i % 2), 'rgba(30,16,6,0.45)', 1, 0); ell(52, 35, 6, 11, '#e0b878', 1.8); for (let r = 1; r <= 3; r++) ell(52, 35, r * 1.6, r * 3, null, 0.8, 0, '#a87848'); blob([[16, 22], [20, 14], [24, 16], [22, 24]], '#5aa040', 1); };
  A.hide = () => { shadow(32, 56, 24, 3); blob([[10, 14], [20, 8], [32, 12], [44, 8], [54, 14], [52, 30], [58, 44], [46, 52], [32, 48], [18, 52], [6, 44], [12, 30]], LG(10, 8, 54, 52, '#c8945a', '#9a6a3a', '#6a4220'), 2); const R = rng(6); for (let i = 0; i < 40; i++) { const a = 14 + R() * 36, b = 14 + R() * 32; ln(a, b, a + 2, b + 1, 'rgba(60,30,10,0.3)', 0.8, 0); } };
  A.bone = () => { shadow(32, 54, 24, 3); rot(32, 34, -0.6, () => { rr(-16, -3.4, 32, 6.8, 3, LG(0, -4, 0, 4, '#fffaf0', '#e8dcc0', '#b0a080'), 1.8); for (const s of [-1, 1]) { circ(s * 17, -4, 4.4, SH('#ece2c8', s * 17, -4, 4.4), 1.8); circ(s * 17, 4, 4.4, SH('#ece2c8', s * 17, 4, 4.4), 1.8); } }); };
  A.skull = () => { shadow(32, 58, 20, 3); blob([[12, 30], [16, 12], [32, 6], [48, 12], [52, 30], [46, 42], [42, 52], [22, 52], [18, 42]], SH('#ece2c8', 30, 26, 24), 2); ell(24, 30, 5, 6, '#1a1010', 1); ell(40, 30, 5, 6, '#1a1010', 1); poly([[32, 36], [29, 42], [35, 42]], '#1a1010', 1); for (let i = -3; i <= 3; i++) ln(32 + i * 3, 46, 32 + i * 3, 52, '#6a5a40', 1, 0); ln(22, 46, 42, 46, '#6a5a40', 1, 0); hl([[18, 18], [26, 10]], 0.5, 2); };
  A.pearl = () => { shadow(32, 52, 14, 3); circ(32, 36, 12, RG(28, 31, 1, 14, '#ffffff', '#f0e8f0', '#b0a0c0'), 1.8); spot(28, 31, 3.4, 2.4, 0.9, -0.5); circ(36, 40, 6, 'rgba(255,220,240,0.2)', 0); };
  A.moon_pearl = () => { glow(32, 36, 22, '#c0d0ff', 0.6); circ(32, 36, 12, RG(28, 31, 1, 14, '#ffffff', '#d8e0ff', '#7080c0'), 1.8); x.beginPath(); x.arc(32, 36, 7, 0.7, 5.5); x.lineWidth = 1.2; x.strokeStyle = 'rgba(255,255,255,0.7)'; x.stroke(); spot(28, 31, 3, 2, 0.9, -0.5); };
  A.feather = () => feather('#f0ece0', '#b8b0a0');
  A.owl_feather = () => feather('#c8a878', '#6a4a2a', true);
  A.griffin_feather = () => { glow(32, 30, 26, '#ffd070', 0.3); feather('#e0a850', '#8a5a20', true, 1.2); };
  function feather(c1, c2, bars, s) {
    s = s || 1;
    x.save(); x.translate(32, 34); x.scale(s, s); x.rotate(0.6);
    blob([[0, 26], [-7, 10], [-8, -10], [-2, -26], [3, -24], [8, -8], [7, 10]], LG(-8, -26, 8, 26, tone(c1, 0.3), c1, c2), 1.8);
    if (bars) for (let i = -20; i < 18; i += 5) { ln(-7, i + 3, 7, i, rgba(c2, 0.6), 1.6, 0); }
    for (let i = -22; i < 20; i += 2.6) { ln(0, i + 4, -7, i, 'rgba(0,0,0,0.12)', 0.6, 0); ln(0, i + 4, 7, i, 'rgba(0,0,0,0.12)', 0.6, 0); }
    ln(0, 30, 0, -24, '#f8f4e8', 1.2, 1);
    x.restore();
  }
  A.salt = () => { shadow(32, 56, 22, 3); blob([[10, 44], [12, 30], [24, 24], [40, 24], [52, 30], [54, 44], [32, 52]], SH('#c8b080', 32, 40, 22), 2); blob([[16, 32], [24, 18], [32, 14], [42, 18], [48, 32], [32, 36]], RG(30, 24, 2, 20, '#ffffff', '#f0f0f4', '#c8ccd8'), 1.6); const R = rng(3); for (let i = 0; i < 14; i++) poly([[0, -1], [1, 0], [0, 1], [-1, 0]].map(([a, b]) => { const cx = 20 + R() * 24, cy = 18 + R() * 16; return [cx + a, cy + b]; }), '#ffffff', 0); };
  A.spores = () => { glow(32, 34, 26, '#c0e070', 0.4); const R = rng(5); for (let i = 0; i < 22; i++) { const a = 12 + R() * 40, b = 12 + R() * 40, r = 1 + R() * 3; circ(a, b, r, RG(a - r * 0.3, b - r * 0.3, 0, r, '#ffffe0', '#c8e070', 'rgba(120,160,40,0.4)'), 0); } };
  A.ashpile = () => { shadow(32, 56, 24, 3); blob([[8, 50], [16, 36], [28, 26], [40, 28], [52, 40], [56, 50]], LG(0, 26, 0, 50, '#b8b0a8', '#7a7470', '#4a4440'), 2); const R = rng(9); for (let i = 0; i < 30; i++) circ(14 + R() * 38, 32 + R() * 16, 0.7, R() < 0.2 ? '#ff8030' : 'rgba(40,36,34,0.6)', 0); };
  A.silk = () => skein('#f4f0f8', '#c8c0d8');
  A.frost_silk = () => { skein('#d8f0ff', '#88b8e0'); for (const [a, b] of [[16, 20], [46, 18], [40, 48]]) star(a, b, 2.4, '#ffffff'); };
  A.linen_thread = () => { shadow(32, 56, 16, 3); rr(20, 10, 24, 6, 2, mat('lwood', 20, 10, 44, 16), 1.6); rr(20, 46, 24, 6, 2, mat('lwood', 20, 46, 44, 52), 1.6); rr(23, 16, 18, 30, 2, LG(23, 0, 41, 0, '#d8ccb0', '#f0e8d4', '#b8aa88'), 1.6); for (let y = 18; y < 46; y += 2) ln(23, y, 41, y + 1, 'rgba(120,100,60,0.4)', 0.6, 0); curve([[41, 30], [50, 36], [48, 50]], '#e8dcc0', 1, 0.8); };
  function skein(c1, c2) { shadow(32, 54, 22, 3); for (let i = 0; i < 6; i++) { x.beginPath(); x.ellipse(32, 34, 20 - i * 1.4, 10 - i * 0.6, -0.3 + i * 0.06, 0, TAU); x.lineWidth = 4.4; x.strokeStyle = O; x.stroke(); x.lineWidth = 3; x.strokeStyle = LG(12, 24, 52, 44, '#ffffff', c1, c2); x.stroke(); } rr(28, 24, 8, 20, 2, c2, 1.4); }
  A.scale_mat = () => { shadow(32, 54, 22, 3); for (const [a, b, c] of [[22, 30, '#5a8a6a'], [40, 28, '#4a7a5a'], [30, 42, '#6a9a7a']]) { x.beginPath(); x.moveTo(a - 10, b - 6); x.quadraticCurveTo(a, b - 14, a + 10, b - 6); x.quadraticCurveTo(a + 8, b + 10, a, b + 12); x.quadraticCurveTo(a - 8, b + 10, a - 10, b - 6); fs(LG(a - 10, b - 14, a + 10, b + 12, tone(c, 0.4), c, tone(c, -0.5)), 1.8); ln(a, b - 8, a, b + 8, 'rgba(255,255,255,0.3)', 1, 0); } };
  A.basilisk_scale = () => { glow(32, 32, 24, '#80ffa0', 0.3); x.beginPath(); x.moveTo(14, 18); x.quadraticCurveTo(32, 2, 50, 18); x.quadraticCurveTo(48, 46, 32, 56); x.quadraticCurveTo(16, 46, 14, 18); fs(LG(14, 6, 50, 56, '#d0ffe0', '#3aa060', '#0a3a20'), 2); x.save(); x.globalCompositeOperation = 'lighter'; x.fillStyle = LG(14, 10, 50, 50, 'rgba(255,80,200,0)', 'rgba(255,80,200,0.25)', 'rgba(80,120,255,0.25)', 'rgba(255,80,200,0)'); x.fill(); x.restore(); for (let i = 0; i < 4; i++) ln(32, 12 + i * 4, 32, 48 - i * 2, 'rgba(255,255,255,0.2)', 1, 0); };
  A.moon_antler = () => { glow(32, 32, 26, '#c0d8ff', 0.35); curve([[14, 58], [22, 40], [28, 22], [36, 6]], '#e8eef8', 4); curve([[24, 34], [36, 30], [46, 20]], '#e8eef8', 3); curve([[28, 22], [40, 14], [50, 6]], '#e8eef8', 2.6); curve([[20, 46], [12, 36]], '#e8eef8', 2.4); };
  A.ectoplasm = () => { shadow(32, 56, 22, 3); glow(32, 38, 24, '#80ffb0', 0.45); blob([[12, 50], [14, 38], [22, 30], [30, 34], [36, 24], [46, 30], [52, 44], [48, 52], [32, 54]], 'rgba(140,255,180,0.7)', 2); for (const [a, b] of [[24, 40], [40, 36], [34, 46]]) circ(a, b, 2, 'rgba(255,255,255,0.5)', 0); };
  A.seeds_rye = () => seedPack('#d8c070', (a, b) => { for (let i = 0; i < 4; i++) ell(a, b - 6 + i * 3.4, 1.4, 2, '#c8a040', 0.6); });
  A.seeds_turnip = () => seedPack('#b8a0c8', (a, b) => { ell(a, b, 4, 4.6, '#c86ab0', 0.8); ln(a, b - 5, a, b - 8, '#5ab048', 1, 0); });
  A.seeds_cabbage = () => seedPack('#b8d0a0', (a, b) => circ(a, b, 4.6, '#8ad070', 0.8));
  A.seeds_flax = () => seedPack('#a8c0e0', (a, b) => flower('#6a8ae0', 1.8, 5, '#f0e8a0')(a, b));
  A.seeds_herb = () => seedPack('#c8d8b0', (a, b) => leafL('#5ab048', 9, 3.4)(a, b + 4, 0));
  A.seed = () => { shadow(32, 52, 12, 2.4); glow(32, 36, 16, '#a0ff80', 0.4); ell(32, 36, 7, 10, SH('#8a6a3a', 32, 36, 9), 1.8, 0.3); ln(30, 28, 34, 44, 'rgba(255,230,170,0.5)', 1, 0); blob([[33, 26], [36, 18], [40, 20], [36, 26]], '#7ad860', 1); };
  function seedPack(col, pic) { shadow(32, 58, 18, 3); poly([[14, 14], [50, 14], [50, 56], [14, 56]], LG(14, 14, 50, 56, '#f4ead0', '#d8c8a0'), 1.8); poly([[14, 14], [50, 14], [48, 20], [16, 20]], tone(col, -0.2), 1.4); rr(20, 24, 24, 24, 3, col, 1.2); pic(32, 36); for (let i = 0; i < 5; i++) ell(18 + i * 7, 52, 1.2, 1.8, '#a07a40', 0.5); }
  A.rye = () => { shadow(32, 60, 14, 2.4); for (let i = 0; i < 7; i++) { const tx = 32 + (i - 3) * 4, ty = 6 + (i % 2) * 4; curve([[32 + (i - 3) * 0.8, 58], [tx, ty + 18]], '#c8a040', 1.2, 0.8); for (let k = 0; k < 5; k++) { ell(tx - 1.4, ty + k * 3, 1.3, 2, '#e0b850', 0.5, -0.4); ell(tx + 1.4, ty + k * 3, 1.3, 2, '#e8c058', 0.5, 0.4); } ln(tx, ty, tx - 2, ty - 6, 'rgba(240,220,150,0.8)', 0.5, 0); } rr(27, 40, 10, 5, 1.5, '#a07a40', 1.3); };
  A.flax = () => { shadow(32, 60, 14, 2.4); herbBundle({ k: 'flax', n: 7, spread: 5, stem: '#8aa060', top: (a, b) => flower('#6a8ae0', 2, 5, '#f8f0c0')(a, b) }); };
  // ---------- мелочи ----------
  A.old_coin = () => { shadow(32, 54, 18, 3); coin(32, 34, 14, 'bronze'); };
  A.holed_coin = () => { shadow(32, 54, 18, 3); coin(32, 34, 14, 'silver', { hole: true }); ln(32, 6, 32, 20, '#c8a870', 1, 0.6); };
  A.old_mug = () => mug('#5a4a3a', { m: 'iron' });
  A.cup = () => goblet('#6a2a3a', { m: 'gold', gems: true });
  A.holy_vessel = () => { glow(32, 30, 28, '#fff0a0', 0.4); goblet('#e8f0ff', { m: 'gold', gems: true }); star(32, 8, 3, '#ffffff'); };
  A.horn_cup = () => { shadow(32, 56, 18, 3); x.beginPath(); x.moveTo(12, 16); x.bezierCurveTo(14, 42, 36, 58, 56, 50); x.bezierCurveTo(40, 46, 28, 34, 30, 14); x.closePath(); fs(LG(12, 14, 56, 56, '#f0e0c0', '#c8a070', '#6a4a20'), 2); ell(21, 15, 9, 3, '#5a2a14', 1.6); for (const t of [0.3, 0.6]) ln(12 + t * 10, 16 + t * 24, 30 - t * 2 + t * 6, 14 + t * 22, mat('silver', 0, 0, 64, 64), 2, 1.2); };
  A.temple_stone = () => { rock('#9a948a'); x.save(); x.strokeStyle = 'rgba(255,240,180,0.7)'; x.lineWidth = 1.6; x.beginPath(); x.arc(32, 32, 7, 0, TAU); x.moveTo(32, 22); x.lineTo(32, 42); x.moveTo(22, 32); x.lineTo(42, 32); x.stroke(); x.restore(); };
  A.broken_clock = () => { shadow(32, 56, 20, 3); circ(32, 32, 20, mat('bronze', 12, 12, 52, 52), 2); circ(32, 32, 16, '#f4ecd8', 1.6); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; ln(32 + Math.cos(a) * 13, 32 + Math.sin(a) * 13, 32 + Math.cos(a) * 15, 32 + Math.sin(a) * 15, '#3a2a1a', 1, 0); } ln(32, 32, 32, 21, '#1a1a1a', 1.6, 0); ln(32, 32, 40, 36, '#1a1a1a', 1.2, 0); ln(22, 18, 30, 30, 'rgba(60,60,70,0.8)', 0.8, 0); ln(30, 30, 28, 40, 'rgba(60,60,70,0.8)', 0.8, 0); ln(30, 30, 40, 26, 'rgba(60,60,70,0.8)', 0.8, 0); circ(32, 10, 3, mat('bronze', 29, 7, 35, 13), 1.4); };
  A.rusty_key = () => key('#8a5a3a', true);
  function key(col, rust) { shadow(32, 56, 22, 3); rot(32, 32, -Math.PI / 4, () => { x.beginPath(); x.arc(-16, 0, 8, 0, TAU); x.arc(-16, 0, 4, 0, TAU, true); fs(mat(col, -24, -8, -8, 8), 1.8); rr(-8, -2.4, 30, 4.8, 1.4, mat(col, -8, -3, 22, 3), 1.6); poly([[14, 2], [14, 9], [18, 9], [18, 6], [21, 6], [21, 2]], mat(col, 14, 2, 21, 9), 1.4); }); if (rust) { const R = rng(4); for (let i = 0; i < 10; i++) circ(16 + R() * 30, 16 + R() * 30, 0.9 + R(), 'rgba(160,70,20,0.55)', 0); } }
  A.blank_book = () => book('#8a6a4a', { band: '#5a3a20', emblem: () => {} });
  A.book = () => book('#7a2a2a', { emblem: (a, b) => { star(a, b, 5, '#e8c050'); } });
  A.tome_time = () => book('#2a3a5a', { lock: true, band: '#c8b060', emblem: (a, b) => { circ(a, b, 6, '#e8d8a0', 1.2); ln(a, b, a, b - 4.4, '#2a2a2a', 1, 0); ln(a, b, a + 3, b + 1, '#2a2a2a', 1, 0); } });
  A.tome_dream = () => book('#4a3a7a', { band: '#c8b8ff', emblem: (a, b) => { x.beginPath(); x.arc(a, b, 5.4, 0.7, 5.6); x.arc(a + 2.4, b - 1, 4.4, 5.3, 1.0, true); x.closePath(); fs('#fff0b0', 1); star(a + 6, b - 6, 1.6, '#ffffff'); } });
  A.tome_song = () => book('#7a3a2a', { band: '#e8c050', emblem: (a, b) => { ln(a - 2, b + 4, a - 2, b - 5, '#e8c050', 1.4, 0); ln(a + 4, b + 2, a + 4, b - 7, '#e8c050', 1.4, 0); ln(a - 2, b - 5, a + 4, b - 7, '#e8c050', 2, 0); ell(a - 4, b + 4, 2.4, 1.8, '#e8c050', 0, -0.4); ell(a + 2, b + 2, 2.4, 1.8, '#e8c050', 0, -0.4); } });
  A.caravan_ledger = () => book('#6a4a2a', { band: '#a87a40', lock: true, emblem: (a, b) => coin(a, b, 5, 'gold') });
  A.doll = () => { shadow(32, 58, 16, 3); poly([[22, 26], [42, 26], [48, 56], [16, 56]], LG(16, 26, 48, 56, '#e86a6a', '#a83a3a'), 1.8); for (let i = 0; i < 4; i++) circ(22 + i * 7, 44, 1.4, '#f8f0d0', 0); circ(32, 18, 9, SH('#f0e4d0', 32, 18, 9), 1.8); x.beginPath(); x.arc(32, 16, 10, Math.PI, 0); fs('#c8a050', 1.4); circ(28.5, 19, 1, '#2a1a10', 0); circ(35.5, 19, 1, '#2a1a10', 0); x.beginPath(); x.arc(32, 21.5, 2, 0.3, Math.PI - 0.3); x.lineWidth = 0.8; x.strokeStyle = '#a03030'; x.stroke(); ln(18, 32, 12, 40, '#f0e4d0', 3, 1.4); ln(46, 32, 52, 40, '#f0e4d0', 3, 1.4); };
  A.mirror_shard = () => { shadow(32, 54, 20, 3); poly([[16, 50], [22, 14], [36, 8], [48, 24], [40, 52]], LG(16, 8, 48, 52, '#ffffff', '#a8c0d8', '#4a6a8a'), 2); x.save(); x.globalAlpha = 0.6; poly([[22, 30], [30, 14], [34, 16], [26, 34]], '#ffffff', 0); x.restore(); ln(28, 22, 42, 40, 'rgba(255,255,255,0.5)', 0.8, 0); };
  A.handmirror = () => { shadow(32, 58, 16, 3); haft(32, 42, 32, 60, 'wood', 4.4); circ(32, 26, 16, mat('silver', 16, 10, 48, 42), 2); circ(32, 26, 12.5, LG(20, 14, 44, 38, '#ffffff', '#b8d0e8', '#6a8aa8'), 1.4); poly([[24, 20], [30, 15], [33, 18], [26, 24]], 'rgba(255,255,255,0.7)', 0); };
  A.shell = () => { shadow(32, 54, 20, 3); x.beginPath(); x.moveTo(32, 54); for (let i = 0; i <= 10; i++) { const a = Math.PI * 1.05 + i / 10 * Math.PI * 0.9; x.lineTo(32 + Math.cos(a) * 24, 44 + Math.sin(a) * 30); } x.closePath(); fs(LG(8, 14, 56, 54, '#fff0e8', '#f0c0a8', '#b07a68'), 2); for (let i = 1; i < 10; i++) { const a = Math.PI * 1.05 + i / 10 * Math.PI * 0.9; ln(32, 52, 32 + Math.cos(a) * 22, 44 + Math.sin(a) * 28, 'rgba(160,90,70,0.55)', 1, 0); } rr(26, 50, 12, 6, 2, '#e8b8a0', 1.4); };
  A.bell = () => { shadow(32, 58, 16, 3); x.beginPath(); x.moveTo(32, 10); x.bezierCurveTo(46, 10, 44, 40, 52, 48); x.lineTo(12, 48); x.bezierCurveTo(20, 40, 18, 10, 32, 10); fs(mat('gold', 12, 10, 52, 48), 2); ell(32, 48, 20, 4, mat('gold', 12, 44, 52, 52), 1.8); circ(32, 52, 3.4, mat('bronze', 29, 49, 35, 55), 1.4); x.beginPath(); x.arc(32, 8, 4, Math.PI, 0); x.lineWidth = 3; x.strokeStyle = O; x.stroke(); x.lineWidth = 1.6; x.strokeStyle = '#c8a040'; x.stroke(); hl([[22, 20], [18, 42]], 0.6, 2); ln(14, 40, 50, 40, 'rgba(120,80,10,0.5)', 1.2, 0); };
  A.candle = () => { shadow(32, 60, 14, 2.6); ell(32, 56, 14, 4, mat('bronze', 18, 52, 46, 60), 1.6); rr(24, 22, 16, 34, 3, LG(24, 0, 40, 0, '#fffaf0', '#f0e4c8', '#c8b898'), 1.8); blob([[24, 24], [28, 30], [30, 24], [34, 32], [36, 24], [40, 26], [40, 22], [24, 22]], '#fffaf0', 0); ln(32, 22, 32, 18, '#2a1a10', 1, 0); glow(32, 12, 14, '#ffc060', 0.7); blob([[32, 4], [35, 12], [32, 17], [29, 12]], LG(0, 4, 0, 17, '#fffbe0', '#ffb040'), 0.8); };
  A.letter = () => letter('#a01818');
  A.sealed_letter = () => letter('#2a4a9a', { ribbon: '#c8a040' });
  A.love_letter = () => letter('#d84a7a', { heart: true });
  A.king_letter = () => scroll({ seal: '#c8a020', ink: 'rgba(40,20,10,0.75)' });
  A.map_scrap = () => { shadow(32, 54, 22, 3); poly([[10, 14], [44, 10], [54, 20], [50, 50], [16, 54], [8, 34]], LG(10, 10, 54, 54, '#f0e0b0', '#d0b880'), 1.8); curve([[16, 40], [26, 30], [30, 34], [42, 22]], 'rgba(120,40,30,0.75)', 1.2, 0); x.setLineDash([2, 2]); curve([[14, 24], [24, 20], [34, 44], [46, 40]], 'rgba(60,40,20,0.6)', 1, 0); x.setLineDash([]); ln(39, 19, 45, 25, '#c02020', 1.6, 0); ln(45, 19, 39, 25, '#c02020', 1.6, 0); for (const [a, b] of [[20, 44], [24, 46]]) poly([[a - 3, b + 2], [a, b - 3], [a + 3, b + 2]], 'rgba(90,70,40,0.6)', 0); };
  A.lost_page = () => scroll({ burnt: true });
  A.abyss_note = () => { glow(32, 32, 28, '#6a2aa0', 0.5); scroll({ ink: 'rgba(120,60,200,0.8)' }); x.save(); x.fillStyle = '#4a1a6a'; ell(30, 40, 3, 2.2, '#3a0a5a', 0, -0.4); ln(32.6, 39, 32.6, 26, '#3a0a5a', 1.4, 0); x.restore(); };
  A.dragon_egg = () => { shadow(32, 58, 16, 3); glow(32, 36, 24, '#ff8040', 0.35); ell(32, 36, 15, 20, RG(26, 28, 2, 22, '#ffd8a0', '#c8602a', '#5a1a08'), 2); x.save(); x.beginPath(); x.ellipse(32, 36, 15, 20, 0, 0, TAU); x.clip(); for (let y = 18; y < 60; y += 5) for (let xx = 16 + (Math.round(y / 5) % 2) * 3; xx < 50; xx += 6) { x.beginPath(); x.arc(xx, y, 3, 0, Math.PI); x.lineWidth = 0.8; x.strokeStyle = 'rgba(60,10,0,0.45)'; x.stroke(); } x.restore(); ln(26, 22, 30, 30, 'rgba(255,240,160,0.8)', 1, 0); ln(30, 30, 28, 36, 'rgba(255,240,160,0.8)', 1, 0); spot(26, 26, 3, 5, 0.4, 0.3); };
  A.compass = () => { shadow(32, 56, 20, 3); circ(32, 32, 20, mat('bronze', 12, 12, 52, 52), 2); circ(32, 32, 15.5, LG(16, 16, 48, 48, '#f4ecd8', '#d8c8a0'), 1.6); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; ln(32 + Math.cos(a) * 11, 32 + Math.sin(a) * 11, 32 + Math.cos(a) * 14, 32 + Math.sin(a) * 14, '#3a2a1a', i % 2 ? 0.8 : 1.4, 0); } circ(32, 32, 2, mat('gold', 30, 30, 34, 34), 1); circ(32, 10, 3, mat('bronze', 29, 7, 35, 13), 1.4); spot(24, 24, 6, 3, 0.3, -0.6); };
  A.spore_heart = () => { glow(32, 34, 24, '#c0a0ff', 0.45); blob([[14, 34], [18, 18], [32, 14], [46, 18], [50, 34], [40, 50], [24, 50]], SH('#8a5a9a', 32, 32, 20), 2); for (const [a, b, r] of [[24, 26, 3.4], [38, 24, 2.6], [32, 38, 4], [42, 36, 2], [22, 40, 2.4]]) circ(a, b, r, RG(a - 1, b - 1, 0, r, '#ffffff', '#e0c0ff', '#9a6ac0'), 0.8); };
  A.fish_gold = () => { glow(32, 34, 26, '#ffd040', 0.5); shadow(32, 52, 22, 3); fishShape(32, 34, 0.9, { back: '#c88a10', side: '#f8c830', belly: '#fff4c0', fin: '#f0a020' }); star(18, 22, 2.6, '#ffffff'); star(46, 44, 2, '#ffffff'); };
  A.spoon = () => { shadow(32, 56, 22, 3); rot(32, 32, -Math.PI / 4, () => { rr(-3, -2, 30, 4.4, 2.2, mat('lwood', -3, -2, 27, 3), 1.6); ell(-12, 0, 11, 7, mat('lwood', -23, -7, -1, 7), 1.8); ell(-12, 0, 7.4, 4.4, 'rgba(90,50,20,0.35)', 0); for (let i = 0; i < 3; i++) ln(8 + i * 5, -2, 10 + i * 5, 2.4, '#c83030', 1, 0); }); };
  A.pipe = () => { shadow(32, 54, 22, 3); ln(12, 30, 40, 40, '#4a3020', 3.4); rr(38, 30, 14, 18, 4, mat('wood', 38, 30, 52, 48), 2); ell(45, 30, 7, 2.4, '#1a1008', 1.4); x.save(); x.globalAlpha = 0.6; steam(45, 24); x.restore(); };
  A.whistle = () => { shadow(32, 54, 20, 3); rot(32, 34, -0.3, () => { rr(-18, -6, 34, 12, 4, mat('silver', -18, -6, 16, 6), 1.8); rr(-6, -6, 8, 5, 1, '#1a1a20', 1); circ(14, 0, 8, mat('silver', 6, -8, 22, 8), 1.8); x.beginPath(); x.arc(-22, 0, 4, 0, TAU); x.lineWidth = 2.4; x.strokeStyle = O; x.stroke(); x.lineWidth = 1.2; x.strokeStyle = '#d8dce4'; x.stroke(); }); };
  A.figurine = () => { shadow(32, 58, 14, 3); rr(22, 50, 20, 6, 2, mat('dwood', 22, 50, 42, 56), 1.6); blob([[26, 50], [24, 36], [28, 26], [36, 26], [40, 36], [38, 50]], SH('#c8a070', 32, 38, 14), 1.8); circ(32, 20, 7, SH('#c8a070', 32, 20, 7), 1.8); blob([[24, 18], [32, 10], [40, 18], [36, 14], [28, 14]], '#a88050', 1.2); ln(29, 38, 35, 38, 'rgba(90,60,30,0.5)', 1, 0); };
  A.paper_lantern = () => { ln(32, 2, 32, 10, '#3a2a1a', 1, 0.6); glow(32, 34, 24, '#ff9050', 0.5); x.beginPath(); x.ellipse(32, 34, 16, 20, 0, 0, TAU); fs(RG(32, 34, 2, 22, '#fff0c0', '#f08040', '#a83018'), 2); for (let i = -3; i <= 3; i++) { x.beginPath(); x.ellipse(32, 34, Math.abs(i) * 5, 20, 0, -Math.PI / 2, Math.PI / 2); x.lineWidth = 0.8; x.strokeStyle = 'rgba(120,40,10,0.45)'; x.stroke(); } rr(24, 12, 16, 4, 1, '#3a2a1a', 1.2); rr(24, 52, 16, 4, 1, '#3a2a1a', 1.2); ln(32, 56, 32, 62, '#c83030', 1.4, 0.6); };
  A.dice = () => { shadow(32, 56, 24, 3); for (const [cx, cy, s, r] of [[22, 36, 14, -0.2], [42, 40, 12, 0.3]]) rot(cx, cy, r, () => { rr(-s / 2, -s / 2, s, s, 3, LG(-s / 2, -s / 2, s / 2, s / 2, '#ffffff', '#f0e8d8', '#c8b898'), 1.8); const p = s * 0.26; for (const [a, b] of (s > 13 ? [[-p, -p], [p, p], [0, 0], [p, -p], [-p, p]] : [[-p, -p], [p, p], [0, 0]])) circ(a, b, 1.3, '#a02020', 0); }); };
  A.comb = () => { shadow(32, 54, 22, 3); rr(10, 20, 44, 12, 4, mat('bone', 10, 20, 54, 32), 1.8); for (let i = 0; i < 12; i++) rr(12 + i * 3.4, 30, 2, 16 - (i % 2) * 2, 0.8, mat('bone', 12 + i * 3.4, 30, 14 + i * 3.4, 46), 0.9); for (let i = 0; i < 3; i++) circ(22 + i * 10, 26, 1.6, '#c83050', 0.6); };
  A.beads = () => { shadow(32, 56, 20, 3); for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; const cx = 32 + Math.cos(a) * 18, cy = 30 + Math.sin(a) * 16; circ(cx, cy, 2.6, SH(i % 4 ? '#6a3a2a' : '#e8c050', cx, cy, 2.6), 1); } ln(32, 46, 32, 56, '#6a3a2a', 1.2, 0.8); poly([[28, 52], [36, 52], [32, 60]], mat('gold', 28, 52, 36, 60), 1.2); };
  A.medallion = () => pendant('#d8b040', (a, b) => { circ(a, b, 12, mat('gold', a - 12, b - 12, a + 12, b + 12), 2); circ(a, b, 8, mat('gold', a + 8, b + 8, a - 8, b - 8), 1.2); star(a, b, 5, '#fff4c0'); });
  A.brooch = () => { shadow(32, 54, 18, 3); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; circ(32 + Math.cos(a) * 11, 34 + Math.sin(a) * 11, 3.6, mat('silver', 20, 22, 44, 46), 1.2); } gem(32, 34, 8, '#3a8ad8', { n: 8 }); };
  A.bracelet = () => { shadow(32, 56, 20, 3); x.beginPath(); x.ellipse(32, 38, 18, 9, 0, 0, TAU); x.lineWidth = 8; x.strokeStyle = O; x.stroke(); x.lineWidth = 5.4; x.strokeStyle = mat('gold', 14, 29, 50, 47); x.stroke(); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.2; gem(32 + Math.cos(a) * 18, 38 + Math.sin(a) * 9, 2.2, ['#c83040', '#3a8ad8', '#30b050'][i % 3], { n: 4 }); } };
  A.horseshoe = () => { shadow(32, 56, 20, 3); x.beginPath(); x.arc(32, 28, 16, Math.PI * 0.9, Math.PI * 2.1, false); x.lineWidth = 10; x.strokeStyle = O; x.stroke(); x.lineWidth = 7; x.strokeStyle = mat('iron', 16, 12, 48, 44); x.stroke(); for (let i = 0; i < 6; i++) { const a = Math.PI * 0.95 + i / 5 * Math.PI * 1.1; circ(32 + Math.cos(a) * 16, 28 + Math.sin(a) * 16, 0.9, '#2a2a30', 0); } ln(15, 34, 15, 46, '#8a8e96', 7, 2); ln(49, 34, 49, 46, '#8a8e96', 7, 2); };
  A.ring = () => ring('gold', '#c83040');
  A.silver_ring = () => ring('silver');
  A.gold_ring = () => ring('gold');
  A.signet = () => ring('gold', null, { seal: true });
  A.a_memring = () => { glow(32, 34, 22, '#c0a0ff', 0.4); ring('silver', '#9a6ad8'); };
  A.a_oathring = () => { glow(32, 34, 22, '#ffd060', 0.35); ring('gold', '#ffffff'); ln(20, 40, 44, 40, 'rgba(120,70,10,0.5)', 0.6, 0); };
  A.amulet = () => pendant('#d8b040', (a, b) => { circ(a, b, 10, mat('gold', a - 10, b - 10, a + 10, b + 10), 2); gem(a, b, 6, '#3a8ad8', { n: 6 }); });
  A.charm = () => pendant('#c8a870', (a, b) => { blob([[a - 8, b], [a - 4, b - 10], [a + 4, b - 10], [a + 8, b], [a, b + 12]], SH('#c8a070', a, b, 10), 1.8); for (let i = 0; i < 3; i++) ln(a - 4, b - 4 + i * 4, a + 4, b - 4 + i * 4, '#7a2a2a', 1.2, 0); });
  A.pearl_amulet = () => pendant('#e8e0f0', (a, b) => { circ(a, b, 10, mat('silver', a - 10, b - 10, a + 10, b + 10), 1.8); circ(a, b, 7, RG(a - 2, b - 2, 0.5, 8, '#ffffff', '#f0e8f0', '#b0a0c0'), 1.4); });
  A.crystal_pendant = () => pendant('#c8ccd4', (a, b) => { glow(a, b, 14, '#a0e0ff', 0.45); poly([[a, b - 12], [a + 6, b - 2], [a, b + 14], [a - 6, b - 2]], LG(a - 6, b - 12, a + 6, b + 14, '#ffffff', '#a0e0ff', '#3a7ab0'), 1.8); ln(a, b - 12, a, b + 14, 'rgba(255,255,255,0.5)', 0.8, 0); });
  A.bone_talisman = () => pendant('#8a6a40', (a, b) => { rot(a, b, 0.5, () => { rr(-3, -12, 6, 22, 2, mat('bone', -3, -12, 3, 10), 1.6); circ(0, -12, 3, '#ece2c8', 1.2); }); for (const [c, d] of [[a - 8, b + 8], [a + 8, b + 6]]) ell(c, d, 2.2, 4, '#c8a870', 1, 0.3); });
  A.dreamcatcher = () => { shadow(32, 60, 16, 2.4); x.beginPath(); x.arc(32, 26, 15, 0, TAU); x.lineWidth = 4.4; x.strokeStyle = O; x.stroke(); x.lineWidth = 2.6; x.strokeStyle = '#8a5a30'; x.stroke(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, b2 = (i + 3) / 8 * TAU; ln(32 + Math.cos(a) * 14, 26 + Math.sin(a) * 14, 32 + Math.cos(b2) * 6, 26 + Math.sin(b2) * 6, 'rgba(240,230,200,0.8)', 0.6, 0); } circ(32, 26, 2, '#3a8ad8', 0.8); for (const dx of [-8, 0, 8]) { ln(32 + dx, 41, 32 + dx, 50, '#c8b088', 0.8, 0); ell(32 + dx, 54, 2.4, 6, dx ? '#e8e0d0' : '#c89a5a', 0.8, 0.15); } };
  A.a_golem_heart = () => { glow(32, 34, 24, '#ffb040', 0.45); blob([[12, 34], [16, 18], [32, 12], [48, 18], [52, 34], [42, 50], [22, 50]], SH('#7a7470', 32, 32, 22), 2); for (const p of [[[20, 24], [28, 32], [24, 42]], [[44, 22], [36, 30], [42, 44]], [[28, 32], [36, 30]]]) curve(p, '#ffb040', 1.6, 0); gem(32, 32, 5, '#ffc060', { n: 5 }); };
  A.a_tear = () => { glow(32, 36, 22, '#a0e0ff', 0.5); blob([[32, 8], [44, 32], [42, 46], [32, 52], [22, 46], [20, 32]], RG(28, 34, 1, 22, '#ffffff', '#a8e0ff', '#3a7ab0'), 2); spot(27, 34, 2.4, 5, 0.75, 0.3); };
  A.a_mirrorshield = () => { shadow(32, 58, 22, 3); circ(32, 32, 24, mat('silver', 8, 8, 56, 56), 2); circ(32, 32, 19, LG(14, 14, 50, 50, '#ffffff', '#c8d8e8', '#7a90a8'), 1.6); poly([[20, 24], [30, 15], [34, 18], [24, 28]], 'rgba(255,255,255,0.7)', 0); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; circ(32 + Math.cos(a) * 21.5, 32 + Math.sin(a) * 21.5, 1.2, '#e0b040', 0.6); } };
  A.a_gauntlet = () => { gloves('#5a3a4a', { metal: true }); glow(32, 30, 22, '#c03030', 0.35); x.save(); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(120,20,30,0.3)'; x.fillRect(0, 0, 64, 64); x.restore(); ell(32, 34, 5, 3, '#e8d040', 1.2); ell(32, 34, 1.2, 3, '#1a0a0a', 0); };
  A.a_voidlantern = () => { shadow(32, 60, 14, 3); x.beginPath(); x.arc(32, 10, 7, Math.PI, 0); x.lineWidth = 3.6; x.strokeStyle = O; x.stroke(); x.lineWidth = 1.8; x.strokeStyle = '#4a4a5a'; x.stroke(); rr(22, 14, 20, 36, 2, RG(32, 32, 2, 20, '#000000', '#1a0a2a', '#4a2a6a'), 2); glow(32, 32, 16, '#8a5ad8', 0.5); for (const xx of [22, 32, 42]) ln(xx, 14, xx, 50, '#2a2a34', 1.8, 0.8); rr(20, 48, 24, 6, 1.5, mat('dark', 20, 48, 44, 54), 1.6); circ(32, 32, 3, '#000000', 0); };
  A.a_hourglass = () => { shadow(32, 60, 18, 3); rr(14, 6, 36, 6, 2, mat('dwood', 14, 6, 50, 12), 1.8); rr(14, 52, 36, 6, 2, mat('dwood', 14, 52, 50, 58), 1.8); for (const xx of [17, 47]) rr(xx - 1.4, 12, 2.8, 40, 1, mat('dwood', xx - 1, 12, xx + 2, 52), 1); poly([[20, 12], [44, 12], [34, 32], [44, 52], [20, 52], [30, 32]], 'rgba(220,240,255,0.4)', 1.8); hl([[23, 15], [30, 30]], 0.6, 1.2); };
  A.a_deadbell = () => { A.bell(); x.save(); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(40,60,50,0.45)'; x.fillRect(0, 0, 64, 64); x.restore(); glow(32, 30, 22, '#80ffb0', 0.25); };
  A.a_blindeye = () => { glow(32, 32, 26, '#e0e0ff', 0.35); ell(32, 32, 22, 13, RG(32, 32, 2, 22, '#ffffff', '#e8e4f0', '#9a90b0'), 2); circ(32, 32, 9, RG(30, 30, 1, 10, '#f8f8ff', '#c8c0e0', '#8a80a8'), 1.4); ln(14, 26, 50, 38, 'rgba(60,40,80,0.4)', 1, 0); spot(26, 27, 3, 1.6, 0.8, -0.3); };
  A.a_frostheart = () => { glow(32, 34, 26, '#a0e0ff', 0.5); x.save(); x.translate(32, 32); heartPath(0, 0, 16); fs(LG(-16, -16, 16, 16, '#ffffff', '#a8e0ff', '#3a7ab0'), 2); x.restore(); for (const [a, b] of [[24, 26], [38, 30], [32, 40]]) star(a, b, 2.4, '#ffffff'); };
  A.a_starheart = () => { glow(32, 32, 30, '#fff0a0', 0.6); x.save(); x.translate(32, 32); heartPath(0, 0, 16); fs(RG(-4, -4, 1, 20, '#ffffff', '#ffe080', '#c87010'), 2); x.restore(); star(32, 30, 6, '#ffffff'); };
  A.a_echo = () => { glow(32, 32, 26, '#a0c0ff', 0.35); for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(32, 32, 6 + i * 6, -0.8, 0.8); x.lineWidth = 3.4 - i * 0.5; x.strokeStyle = 'rgba(180,210,255,' + (0.9 - i * 0.2) + ')'; x.stroke(); x.beginPath(); x.arc(32, 32, 6 + i * 6, Math.PI - 0.8, Math.PI + 0.8); x.stroke(); } circ(32, 32, 4, RG(31, 31, 0, 4, '#ffffff', '#a0c0ff'), 1); };
  A.a_griffinplume = () => { A.griffin_feather(); rr(16, 46, 10, 6, 2, mat('gold', 16, 46, 26, 52), 1.2); };
  A.a_caravanseal = () => { shadow(32, 56, 18, 3); rr(26, 8, 12, 24, 4, mat('dwood', 26, 8, 38, 32), 1.8); ell(32, 40, 16, 8, mat('bronze', 16, 32, 48, 48), 2); ell(32, 38, 12, 5, '#c89a50', 1.2); poly([[24, 38], [30, 34], [36, 38], [42, 34]], null, 1.2, '#5a3a10'); };
  A.a_hexdoll = () => { A.doll(); for (let i = 0; i < 3; i++) ln(20 + i * 6, 30, 22 + i * 6, 50, '#3a1a3a', 1, 0); glow(32, 30, 20, '#9a5ad8', 0.3); };
  A.a_basiliskeye = () => { shadow(32, 56, 18, 3); glow(32, 32, 24, '#a0ff60', 0.4); circ(32, 32, 16, RG(28, 28, 1, 18, '#f0ff90', '#c0d020', '#4a5a08'), 2); ell(32, 32, 3, 14, '#0a0a04', 0); spot(26, 25, 3.4, 2, 0.8, -0.5); };
  A.a_aurora = () => { glow(32, 32, 26, '#80ffd0', 0.35); for (const [c, o] of [['#60f0a0', 0], ['#80c0ff', 4], ['#d080ff', 8]]) curve([[6, 40 - o], [18, 20 - o], [32, 38 - o], [46, 18 - o], [58, 30 - o]], c, 2.4, 1.2); };
  A.a_battlehorn = () => { shadow(32, 54, 24, 3); x.beginPath(); x.moveTo(8, 46); x.bezierCurveTo(14, 20, 36, 10, 58, 14); x.lineTo(58, 26); x.bezierCurveTo(40, 22, 24, 34, 16, 50); x.closePath(); fs(LG(8, 10, 58, 50, '#f0e0c0', '#c8a070', '#6a4a20'), 2); ell(58, 20, 3.4, 6.4, '#3a2410', 1.6); for (const t of [0.25, 0.5, 0.75]) { const a = 8 + 50 * t, b = 46 - 32 * t; ln(a - 2, b - 4 - t * 4, a + 3, b + 6 - t * 6, mat('gold', 0, 0, 64, 64), 2.2, 1.2); } };
  A.a_springflask = () => bottle('#80d8ff', { shape: 'gourd', stop: 'gold', glow: '#c0f0ff', string: true });
  A.a_spyglass = () => { shadow(32, 54, 26, 3); rot(32, 32, -0.5, () => { rr(-26, -4, 18, 8, 2, mat('dleather', -26, -4, -8, 4), 1.6); rr(-10, -5, 18, 10, 2, mat('bronze', -10, -5, 8, 5), 1.6); rr(6, -6.4, 20, 12.8, 2, mat('bronze', 6, -6, 26, 6), 1.8); ell(26, 0, 2.4, 6, LG(24, -6, 28, 6, '#ffffff', '#80b0e0'), 1.2); for (const xx of [-8, 8]) rr(xx - 1, -6, 2, 12, 0.6, mat('gold', xx - 1, -6, xx + 1, 6), 0.8); }); };
  A.a_kobold_lamp = () => { shadow(32, 58, 20, 3); x.beginPath(); x.moveTo(8, 40); x.bezierCurveTo(12, 30, 40, 28, 48, 36); x.lineTo(58, 32); x.lineTo(52, 42); x.bezierCurveTo(40, 52, 14, 52, 8, 40); fs(mat('bronze', 8, 28, 58, 52), 2); x.beginPath(); x.moveTo(10, 38); x.bezierCurveTo(2, 34, 2, 46, 12, 44); x.lineWidth = 3; x.strokeStyle = O; x.stroke(); x.lineWidth = 1.6; x.strokeStyle = '#c08a48'; x.stroke(); glow(56, 26, 14, '#ffb040', 0.8); blob([[55, 30], [54, 22], [57, 18], [60, 24], [58, 30]], LG(0, 18, 0, 30, '#fff4b0', '#ff9020'), 0.8); ell(28, 32, 8, 2, '#4a2a10', 1); };
  // запасной путь для «уникальных» и прочих: по ключевым словам названия

  // ============================================================
  // Кеш и вход
  // ============================================================
  const cache = new Map();
  // ---------- живописная обработка поверх рисунка ----------
  // Как у нарисованных вручную иконок RPG: объём светом слева сверху, тёплый контровой свет по краю,
  // тень по нижней кромке своего же цвета, одна звёздочка-блик на металле и стекле, зерно краски,
  // чуть сочнее цвет. Тень под вещью — мягче. Всё — составными режимами холста, один раз на рисунок.
  let grainCv = null;
  function grainOf() {
    if (grainCv) return grainCv;
    grainCv = document.createElement('canvas'); grainCv.width = grainCv.height = SZ;
    const g = grainCv.getContext('2d'), im = g.createImageData(SZ, SZ), R = rng(77);
    for (let i = 0; i < SZ * SZ; i++) { const v = R(), l = v > 0.5 ? 255 : 0; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = l; im.data[i * 4 + 3] = Math.abs(v - 0.5) * 70; }
    g.putImageData(im, 0, 0);
    return grainCv;
  }
  const SHINY = /sword|dagger|knife|axe|mace|spear|pick|shovel|hammer|blade|helm|plate|chain|scale|gauntlet|ring|amulet|pendant|crown|shield|crystal|shard|gem|pearl|p_|potion|bottle|flask|holy|coin|ingot|nugget|lantern|mirror|star/;
  function polish(c, it) {
    const W = c.width, H = c.height;
    const src = document.createElement('canvas'); src.width = W; src.height = H;
    const s = src.getContext('2d');
    // сочнее и чуть контрастнее
    try { s.filter = 'saturate(1.18) contrast(1.07)'; } catch (e) { /* */ }
    s.drawImage(c, 0, 0); s.filter = 'none';
    // маска силуэта
    const mk = (dx, dy) => { const m = document.createElement('canvas'); m.width = W; m.height = H; const g = m.getContext('2d'); g.drawImage(c, dx, dy); return m; };
    const band = (dx, dy, col) => {
      // кромка: силуэт минус силуэт, сдвинутый внутрь
      const m = mk(0, 0), g = m.getContext('2d');
      g.globalCompositeOperation = 'destination-out'; g.drawImage(c, dx, dy);
      g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, W, H);
      return m;
    };
    // объём: свет слева сверху, сумрак справа снизу
    s.save(); s.globalCompositeOperation = 'source-atop';
    const g1 = s.createLinearGradient(0, 0, W, H);
    g1.addColorStop(0, 'rgba(255,244,220,0.20)'); g1.addColorStop(0.45, 'rgba(255,244,220,0)'); g1.addColorStop(0.62, 'rgba(30,16,40,0)'); g1.addColorStop(1, 'rgba(30,16,40,0.30)');
    s.fillStyle = g1; s.fillRect(0, 0, W, H);
    // зерно краски
    s.globalAlpha = 0.5; s.globalCompositeOperation = 'source-atop'; s.drawImage(grainOf(), 0, 0); s.globalAlpha = 1;
    s.restore();
    // тень по нижней правой кромке и тёплый контровой свет по верхней левой
    s.save(); s.globalAlpha = 0.55; s.drawImage(band(-3, -3, 'rgb(28,14,30)'), 0, 0); s.restore();
    s.save(); s.globalCompositeOperation = 'lighter'; s.globalAlpha = 0.5; s.drawImage(band(3, 3, 'rgb(255,226,170)'), 0, 0); s.restore();
    // рамка-ореол: мягкая тёмная обводка снаружи, чтобы вещь читалась на любом фоне
    const out = document.createElement('canvas'); out.width = W; out.height = H;
    const o = out.getContext('2d');
    o.save(); o.shadowColor = 'rgba(0,0,0,0.75)'; o.shadowBlur = 5; o.shadowOffsetY = 2; o.drawImage(src, 0, 0); o.restore();
    o.drawImage(src, 0, 0);
    // блик-звёздочка на блестящем: в самой светлой точке верхней левой части
    const b = it && it.b ? it.b : '';
    if (SHINY.test(b) || it.art) {
      const d = s.getImageData(0, 0, W, H).data;
      let best = -1, bx = 0, by = 0;
      for (let y = 4; y < H * 0.7; y += 2) for (let xx = 4; xx < W * 0.75; xx += 2) {
        const i = (y * W + xx) * 4; if (d[i + 3] < 250) continue;
        const l = d[i] + d[i + 1] + d[i + 2] - (xx + y) * 1.2;
        if (l > best) { best = l; bx = xx; by = y; }
      }
      if (best > 480) {
        o.save(); o.globalCompositeOperation = 'lighter';
        const r = W * 0.075, gg = o.createRadialGradient(bx, by, 0, bx, by, r);
        gg.addColorStop(0, 'rgba(255,255,240,0.9)'); gg.addColorStop(1, 'rgba(255,255,240,0)');
        o.fillStyle = gg; o.fillRect(bx - r, by - r, r * 2, r * 2);
        o.fillStyle = 'rgba(255,255,250,0.95)';
        for (const [w, h] of [[r * 1.3, 1.6], [1.6, r * 1.3]]) { o.beginPath(); o.ellipse(bx, by, w, h, 0, 0, TAU); o.fill(); }
        o.restore();
      }
    }
    const cg = c.getContext('2d'); cg.clearRect(0, 0, W, H); cg.drawImage(out, 0, 0);
  }
  UI.itemArtHas = (it) => !!(it && A[it.b]);
  UI.itemArtReset = () => cache.clear();
  UI.iconPx = () => !!(E.Pixel && E.Pixel.on());
  UI.itemArt = function (it) {
    if (!it) return null;
    const f = A[it.b] || (D.items[it.b] && D.items[it.b].look && A[D.items[it.b].look]);
    if (!f) return null;
    const key = it.b + (it.b === 'dish' ? '|' + (it.n || '') + '|' + (it.dv ? it.dv.s : '') + '|' + (it.ing || []).join() : '') + (it.art ? '|a' : '');
    let c = cache.get(key);
    if (c) return c;
    if (cache.size > 700) cache.clear();
    c = document.createElement('canvas'); c.width = c.height = SZ;
    x = c.getContext('2d'); x.save(); x.scale(K, K); x.lineJoin = 'round'; x.lineCap = 'round';
    PXM = !!(E.Pixel && E.Pixel.on());
    try { f(it); } catch (e) { x.restore(); x = null; if (window.console) console.warn('itemArt', it.b, e); return null; }
    x.restore();
    if (it.art) { x.save(); x.globalCompositeOperation = 'source-atop'; const g = x.createLinearGradient(0, 0, SZ, SZ); g.addColorStop(0.25, 'rgba(255,220,255,0)'); g.addColorStop(0.5, 'rgba(255,220,255,0.28)'); g.addColorStop(0.75, 'rgba(255,220,255,0)'); x.fillStyle = g; x.fillRect(0, 0, SZ, SZ); x.restore(); }
    x = null;
    if (E.Pixel && E.Pixel.on()) {
      // пиксель-арт 32×32: из рисунка — сетка, палитра, контур, свет по краю; показывается крупно, без размытия
      try { c = E.Pixel.up(E.Pixel.make(c, 32, { colors: it.art ? 14 : 12, shine: SHINY.test(it.b) || !!it.art || /potion|gem|ring|amulet/.test(it.b) }), 128); } catch (e) { /* останется рисунок */ }
    } else if (!UI.ICON_FLAT) { try { polish(c, it); } catch (e) { /* без обработки */ } }
    cache.set(key, c);
    return c;
  };
  UI.itemArtKeys = () => Object.keys(A).filter((k) => typeof A[k] === 'function');
})(window.EOF);
