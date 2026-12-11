'use strict';
// Мини-игры — нарисованные сцены, а не полоска со значком. У каждого дела своя картинка, и сама механика
// живёт внутри неё:
//  рубка — бревно, топор и свежие зарубки; кирка — забой, крепь и рудная жила; кузня — наковальня
//  и раскалённая полоса; верстак — доска на козлах и пила; травы — луг и куст с корнями; грядка — лопата
//  в борозде; стройка — брус, молоток и гвозди; взлом — замок в разрезе со штифтами и отмычка;
//  рыбалка — река под водой, рыба, леска и подсак; зелья — колба над горелкой; жарка, печь,
//  сковорода, коптильня — очаг и сама еда; посев — борозда и зерно; жатва — нива и серп;
//  станок — основа, челнок и растущее полотно; котелок — овощи падают в варево;
//  огранка — камень, грани и резец; рунный камень — плиты с вырезанными рунами.
// Рисуется холстом, вектором: контур, градиенты, блики, частицы — стружка, искры, брызги.
// UI.MGS.draw(ctx, x, y, w, h, o, st, now, holding) → true, если сцена нарисована.
(function (E) {
  const UI = E.UI;
  const O = '#1a120c', TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const lg = (c, x0, y0, x1, y1, stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); for (const [o, col] of stops) g.addColorStop(o, col); return g; };
  const rg = (c, x, y, r0, r1, stops) => { const g = c.createRadialGradient(x, y, r0, x, y, r1); for (const [o, col] of stops) g.addColorStop(o, col); return g; };
  function poly(c, pts, fill, lw, stroke) { c.beginPath(); pts.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = stroke || O; c.stroke(); } }
  function ell(c, x, y, rx, ry, fill, lw, rot, stroke) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = stroke || O; c.stroke(); } }
  function rect(c, x, y, w, h, fill, lw, stroke) { c.beginPath(); c.rect(x, y, w, h); if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = stroke || O; c.stroke(); } }
  function rrect(c, x, y, w, h, r, fill, lw, stroke) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = stroke || O; c.stroke(); } }
  // линия с тёмным контуром (как у иконок вещей)
  function ln(c, x0, y0, x1, y1, col, w, out) { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); if (out !== 0) { c.lineWidth = w + (out || 1.6); c.strokeStyle = O; c.stroke(); } c.lineWidth = w; c.strokeStyle = col; c.stroke(); }
  function st0(c, col, w) { c.lineWidth = w; c.strokeStyle = col; c.stroke(); }
  // нарисовать в «единицах иконки»: 32 ед. = s пикселей
  function at(c, x, y, s, rot, fn) { c.save(); c.translate(x, y); if (rot) c.rotate(rot); c.scale(s / 32, s / 32); c.lineJoin = 'round'; c.lineCap = 'round'; fn(c); c.restore(); }
  const STEEL = (c, x0, x1) => lg(c, x0, 0, x1, 0, [[0, '#6e747e'], [0.45, '#dfe3ea'], [0.6, '#b8bec8'], [1, '#7a808a']]);
  const WOOD = '#8a5a30', WOODL = '#b5804a', WOODD = '#5a3418';

  // ============================================================
  // Инструменты: начало — рабочая точка (лезвие, боёк, зубья), рукоять уходит вверх
  // ============================================================
  const TOOLS = {
    axe(c) {
      ln(c, 4, -54, 0, -16, WOOD, 4.4); c.beginPath(); c.moveTo(3, -52); c.lineTo(-0.6, -18); st0(c, WOODL, 1.2);
      poly(c, [[-5, -24], [5, -24], [6, -14], [13, -5], [12, 1.5], [-12, 1.5], [-13, -5], [-6, -14]], STEEL(c, -13, 13), 1.6);
      c.beginPath(); c.moveTo(-11, 0.4); c.lineTo(11, 0.4); st0(c, '#f6f8fc', 1.3);
      rect(c, -2.2, -22, 4.4, 6, '#3a3232');
    },
    pick(c) {
      ln(c, -6, -22, -1, -58, WOOD, 4.2);
      c.beginPath(); c.moveTo(-22, -29); c.quadraticCurveTo(-1, -31, 3, 1); c.quadraticCurveTo(-4, -20, -22, -23); c.closePath();
      c.fillStyle = STEEL(c, -22, 4); c.fill(); st0(c, O, 1.6);
      c.beginPath(); c.moveTo(-19, -28); c.quadraticCurveTo(-4, -28, 1, -6); st0(c, 'rgba(255,255,255,0.55)', 1);
      rect(c, -9, -30, 6, 9, '#4a4040', 1.2);
    },
    hammer(c) {
      ln(c, 1, -56, 0, -16, WOOD, 4.4); c.beginPath(); c.moveTo(0, -54); c.lineTo(-1, -18); st0(c, WOODL, 1.1);
      rrect(c, -10, -17, 20, 17, 2, lg(c, -10, 0, 10, 0, [[0, '#4e535c'], [0.4, '#b0b6c0'], [1, '#585e68']]), 1.6);
      c.beginPath(); c.moveTo(-9, -1); c.lineTo(9, -1); st0(c, '#e8ecf2', 1.2);
      c.beginPath(); c.moveTo(-10, -12); c.lineTo(10, -12); st0(c, '#2e3238', 1);
    },
    mallet(c) {
      ln(c, 2, -56, 0, -14, '#a0703a', 3.8);
      c.beginPath(); c.moveTo(6, -14); c.quadraticCurveTo(18, -16, 22, -28); c.lineTo(19, -28); c.quadraticCurveTo(15, -19, 5, -18); c.closePath();
      c.fillStyle = '#8a9098'; c.fill(); st0(c, O, 1.4);
      rrect(c, -7, -18, 14, 18, 3, lg(c, -7, 0, 7, 0, [[0, '#5a6068'], [0.45, '#c8ced6'], [1, '#606670']]), 1.6);
      c.beginPath(); c.moveTo(-6, -1); c.lineTo(6, -1); st0(c, '#f0f2f6', 1.1);
    },
    saw(c) {
      c.beginPath(); c.moveTo(-40, -12); c.lineTo(12, -17); c.lineTo(12, -1); c.lineTo(-40, -1);
      for (let x = -40; x <= 12; x += 3.4) { c.lineTo(x, -1); c.lineTo(x + 1.7, 2.2); }
      c.closePath(); c.fillStyle = lg(c, 0, -17, 0, 2, [[0, '#9aa0aa'], [0.5, '#e4e8ee'], [1, '#8a909a']]); c.fill(); st0(c, O, 1.3);
      c.beginPath(); c.moveTo(-36, -9); c.lineTo(8, -13); st0(c, 'rgba(255,255,255,0.5)', 0.9);
      rrect(c, 9, -26, 15, 24, 5, WOOD, 1.6); rrect(c, 13, -21, 7, 13, 3, '#2a1a10', 1);
      for (const y of [-14, -6]) ell(c, 10.5, y, 1.3, 1.3, '#d8c070', 0.8);
    },
    trowel(c) {
      ln(c, 0, -54, 0, -26, WOOD, 4.6); rect(c, -2.6, -27, 5.2, 4, '#9a9080', 1.2);
      c.beginPath(); c.moveTo(0, -23); c.bezierCurveTo(-11, -18, -6, -6, 0, 2); c.bezierCurveTo(6, -6, 11, -18, 0, -23); c.closePath();
      c.fillStyle = STEEL(c, -8, 8); c.fill(); st0(c, O, 1.5);
      c.beginPath(); c.moveTo(0, -21); c.lineTo(0, -2); st0(c, 'rgba(40,40,50,0.5)', 1);
    },
    shovel(c) {
      ln(c, 0, -60, 0, -20, WOOD, 3.8); ln(c, -7, -60, 7, -60, WOOD, 3.8);
      poly(c, [[-10, -21], [10, -21], [10, -7], [0, 3], [-10, -7]], lg(c, -10, 0, 10, 0, [[0, '#6a6e76'], [0.5, '#c0c6ce'], [1, '#70747c']]), 1.6);
      rect(c, -3, -25, 6, 5, '#5a5e66', 1.2);
      c.beginPath(); c.moveTo(-8, -6.5); c.lineTo(0, 1.5); c.lineTo(8, -6.5); st0(c, '#eef0f4', 1);
    },
  };

  // ============================================================
  // Еда, рыба, пузыри — то, что держишь «в окошке»
  // ============================================================
  const THINGS = {
    fish(c, now) {
      const wg = Math.sin(now / 110) * 0.35;
      c.save(); c.translate(12, 0); c.rotate(wg);
      poly(c, [[0, 0], [10, -8], [8, 0], [10, 8]], lg(c, 0, -8, 0, 8, [[0, '#5a7a6a'], [1, '#9ab8a8']]), 1.4);
      c.restore();
      ell(c, 0, 0, 14, 6.6, lg(c, 0, -7, 0, 7, [[0, '#3e5e52'], [0.45, '#8aa89a'], [0.7, '#d8e4dc'], [1, '#f0f4f0']]), 1.5);
      poly(c, [[-4, -6], [4, -11], [7, -5.5]], '#4a6a5a', 1.2);
      poly(c, [[-1, 4], [3, 9], [5, 4.5]], '#6a8a7a', 1);
      c.beginPath(); c.arc(-7, 0, 5, -1.1, 1.1); st0(c, 'rgba(30,50,40,0.6)', 1);
      for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(-1 + i * 3.4, -1, 2.2, -1.2, 1.2); st0(c, 'rgba(255,255,255,0.25)', 0.7); }
      ell(c, -10, -1.6, 1.9, 1.9, '#f4f0e0', 0.8); ell(c, -10.4, -1.6, 0.9, 0.9, '#101010');
    },
    bubble(c, now, col) {
      ell(c, 0, 0, 10, 10, rg(c, -3, -3, 1, 11, [[0, '#ffffff'], [0.35, col || '#a0e8a0'], [1, 'rgba(20,60,30,0.85)']]), 1.2);
      ell(c, -3.5, -4, 3, 2, 'rgba(255,255,255,0.75)', 0, -0.6);
      ell(c, 4, 4.5, 1.4, 1, 'rgba(255,255,255,0.4)');
    },
    meat(c, now) {
      ln(c, 5, 4, 15, 11, '#f2ead8', 4); ell(c, 15.5, 9.5, 2.8, 2.4, '#f2ead8', 1.2); ell(c, 13.5, 12.5, 2.8, 2.4, '#f2ead8', 1.2);
      ell(c, -3, -1, 12, 9, lg(c, 0, -10, 0, 9, [[0, '#d88a50'], [0.5, '#a8522a'], [1, '#6a2a14']]), 1.6, -0.35);
      for (const [a, b] of [[-8, -3], [-3, -5], [2, -3]]) { c.beginPath(); c.moveTo(a, b); c.lineTo(a + 3, b + 4); st0(c, 'rgba(50,20,10,0.6)', 1.2); }
      ell(c, -6, -5, 4, 1.6, 'rgba(255,230,180,0.45)', 0, -0.4);
    },
    loaf(c) {
      ell(c, 0, 2, 15, 8.5, lg(c, 0, -7, 0, 10, [[0, '#ecb860'], [0.55, '#c07a30'], [1, '#7a4418']]), 1.6);
      for (const a of [-8, -2, 4, 10]) { c.beginPath(); c.moveTo(a - 2, -3); c.quadraticCurveTo(a + 1, -1, a + 2, 4); st0(c, '#f8e0a0', 1.6); }
      ell(c, -6, -3, 5, 1.6, 'rgba(255,250,230,0.4)', 0, -0.2);
    },
    egg(c) {
      ln(c, 12, 2, 26, 5, WOODD, 3.6);
      ell(c, 0, 2, 15, 7.5, lg(c, 0, -6, 0, 10, [[0, '#4a4a52'], [1, '#18181c']]), 1.6);
      ell(c, 0, 1, 12.5, 5.5, '#2a2a30');
      c.beginPath(); c.moveTo(-9, 1); c.bezierCurveTo(-9, -5, 6, -6, 8, -1); c.bezierCurveTo(10, 4, -2, 6, -9, 1); c.fillStyle = '#f6f2ea'; c.fill(); st0(c, 'rgba(0,0,0,0.3)', 0.8);
      ell(c, -1, -0.5, 3.6, 2.8, rg(c, -2, -1.5, 0.5, 4, [[0, '#fff0a0'], [0.5, '#f8b020'], [1, '#d88010']]), 0.8);
    },
    smoked(c) {
      c.beginPath(); c.moveTo(0, -20); c.lineTo(0, -10); st0(c, '#c8b898', 1);
      ell(c, 0, 2, 6, 12, lg(c, -6, 0, 6, 0, [[0, '#7a4018'], [0.5, '#d89848'], [1, '#8a5020']]), 1.5);
      poly(c, [[0, 12], [-6, 19], [6, 19]], '#8a5020', 1.3);
      for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-5, -2 + i * 5); c.lineTo(5, 0 + i * 5); st0(c, 'rgba(60,30,10,0.45)', 0.8); }
      ell(c, -2, -6, 1.3, 1.3, '#201008');
    },
  };

  // падающие метки ритма
  const NOTES = {
    seed(c, i) { c.scale(1.7, 1.7); ell(c, 0, 0, 3.6, 6, lg(c, -4, 0, 4, 0, [[0, '#b08a40'], [0.5, '#f0d088'], [1, '#a07830']]), 1.3, 0.35); c.beginPath(); c.moveTo(-1, -4); c.lineTo(1.4, 4); st0(c, 'rgba(90,60,20,0.6)', 0.8); },
    ear(c, i) {
      c.beginPath(); c.moveTo(0, 16); c.quadraticCurveTo(1, 4, 0, -4); st0(c, O, 2.6); st0(c, '#c8a040', 1.2);
      for (let k = 0; k < 5; k++) { const y = 2 - k * 3.6; ell(c, -2.4, y, 2, 3, '#e8c058', 1, -0.5); ell(c, 2.4, y, 2, 3, '#e0b850', 1, 0.5); c.beginPath(); c.moveTo(-3, y - 2); c.lineTo(-7, y - 8); c.moveTo(3, y - 2); c.lineTo(7, y - 8); st0(c, 'rgba(240,220,150,0.8)', 0.6); }
      ell(c, 0, -17, 1.6, 2.6, '#e8c058', 1);
    },
    shuttle(c, i) {
      poly(c, [[-15, 0], [-7, -4.5], [7, -4.5], [15, 0], [7, 4.5], [-7, 4.5]], lg(c, 0, -5, 0, 5, [[0, '#d8a868'], [1, '#7a4a20']]), 1.4);
      rrect(c, -5, -2.6, 10, 5.2, 2, ['#c84a4a', '#4a7ac8', '#e8c050', '#5aa85a'][i % 4], 1);
      c.beginPath(); c.moveTo(5, 0); c.quadraticCurveTo(14, 8, 20, 4); st0(c, ['#c84a4a', '#4a7ac8', '#e8c050', '#5aa85a'][i % 4], 0.9);
    },
    veg(c, i) {
      const k = i % 5;
      if (k === 0) { poly(c, [[-4, -6], [4, -6], [0.5, 12]], lg(c, -4, 0, 4, 0, [[0, '#e06a18'], [0.5, '#ffa040'], [1, '#c85010']]), 1.3); for (const a of [-3, 0, 3]) ln(c, 0, -6, a, -13, '#4a9a3a', 1.4, 1); }
      else if (k === 1) { ell(c, 0, 2, 7, 7.5, lg(c, -7, 0, 7, 0, [[0, '#c89a58'], [0.5, '#f0d8a8'], [1, '#b88848']]), 1.4); c.beginPath(); c.moveTo(0, -5); c.quadraticCurveTo(2, -10, 0, -12); st0(c, '#8a6a38', 1.4); for (const a of [-3, 3]) { c.beginPath(); c.moveTo(a, -4); c.quadraticCurveTo(a * 1.4, 2, a, 8); st0(c, 'rgba(120,80,40,0.45)', 0.7); } }
      else if (k === 2) { rect(c, -2.4, 0, 4.8, 8, '#ece0c4', 1.2); c.beginPath(); c.arc(0, 1, 8, Math.PI, 0); c.closePath(); c.fillStyle = '#9a6a3a'; c.fill(); st0(c, O, 1.3); ell(c, -3, -3, 2, 1, 'rgba(255,240,210,0.4)'); }
      else if (k === 3) { ell(c, 0, 0, 8, 6, lg(c, 0, -6, 0, 6, [[0, '#c8a070'], [1, '#8a6038']]), 1.3); for (const [a, b] of [[-3, -1], [2, 2], [4, -2]]) ell(c, a, b, 0.9, 0.9, '#6a4420'); }
      else { c.beginPath(); c.moveTo(0, 10); c.quadraticCurveTo(-9, 0, 0, -10); c.quadraticCurveTo(9, 0, 0, 10); c.fillStyle = lg(c, -6, 0, 6, 0, [[0, '#3a7a2a'], [1, '#7ac860']]); c.fill(); st0(c, O, 1.2); c.beginPath(); c.moveTo(0, 10); c.lineTo(0, -8); st0(c, '#bfe8a0', 0.8); }
    },
  };

  // руны — вырезанные в плитке знаки
  function rune(c, kind, col, lit, a) {
    rrect(c, -14, -17, 28, 34, 4, lg(c, 0, -17, 0, 17, [[0, '#8a8a90'], [1, '#55555c']]), 1.6);
    c.beginPath(); c.moveTo(-11, -14); c.lineTo(11, -14); st0(c, 'rgba(255,255,255,0.2)', 1);
    ell(c, -8, 11, 4, 2, 'rgba(90,130,60,0.45)');
    if (!kind) { for (const [x0, y0, x1, y1] of [[-6, -6, 3, 2], [4, -8, -2, 6]]) { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); st0(c, 'rgba(30,30,36,0.35)', 0.8); } return; }
    c.beginPath();
    if (kind === 'fire') { c.moveTo(0, -11); c.quadraticCurveTo(-9, 0, -2, 10); c.moveTo(0, -11); c.quadraticCurveTo(9, 0, 2, 10); c.moveTo(0, -3); c.lineTo(0, 10); }
    else if (kind === 'water') { c.moveTo(-9, -4); c.quadraticCurveTo(-4.5, -10, 0, -4); c.quadraticCurveTo(4.5, 2, 9, -4); c.moveTo(-9, 5); c.quadraticCurveTo(-4.5, -1, 0, 5); c.quadraticCurveTo(4.5, 11, 9, 5); }
    else if (kind === 'bolt') { c.moveTo(4, -12); c.lineTo(-5, 1); c.lineTo(4, 1); c.lineTo(-4, 12); }
    else { c.arc(0, 0, 9, Math.PI * 0.3, Math.PI * 1.7); c.moveTo(6.6, -6.2); c.quadraticCurveTo(-4, 0, 6.6, 6.2); }
    c.lineWidth = 3.4; c.strokeStyle = 'rgba(20,20,24,0.75)'; c.stroke();
    if (lit) { c.save(); c.shadowColor = col; c.shadowBlur = 10 * (a == null ? 1 : a); c.lineWidth = 2; c.strokeStyle = col; c.globalAlpha = a == null ? 1 : a; c.stroke(); c.restore(); }
  }
  const RUNE_COL = { fire: '#ff9040', water: '#60b8ff', bolt: '#f8e860', moon: '#c8c0ff' };

  // ============================================================
  // Частицы: стружка, искры, брызги, комья земли
  // ============================================================
  function burst(ss, n, x, y, cols, sp, grav, size, life, up) {
    for (let i = 0; i < n; i++) {
      const a = (up ? -Math.PI / 2 : 0) + (Math.random() - 0.5) * (up ? 2.2 : TAU);
      const v = sp * (0.4 + Math.random() * 0.8);
      ss.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: grav, s: size * (0.6 + Math.random() * 0.8), life, t: life, col: cols[Math.floor(Math.random() * cols.length)], rot: Math.random() * TAU });
    }
  }
  function parts(c, ss, dt) {
    ss.parts = ss.parts.filter((p) => (p.t -= dt) > 0);
    for (const p of ss.parts) {
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 6;
      c.globalAlpha = clamp(p.t / p.life * 1.5, 0, 1);
      c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.col; c.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); c.restore();
    }
    c.globalAlpha = 1;
  }

  // ============================================================
  // Фоны: неподвижная часть рисуется один раз в свой холст
  // ============================================================
  const sky = (c, w, h, top, bot) => { c.fillStyle = lg(c, 0, 0, 0, h, [[0, top], [1, bot]]); c.fillRect(0, 0, w, h); };
  function trees(c, w, base, R, col, hgt, n) { for (let i = 0; i < n; i++) { const x = R() * w, s = hgt * (0.6 + R() * 0.6); poly(c, [[x, base - s], [x - s * 0.34, base], [x + s * 0.34, base]], col); poly(c, [[x, base - s * 1.25], [x - s * 0.24, base - s * 0.45], [x + s * 0.24, base - s * 0.45]], col); } }
  function hills(c, w, base, amp, col, R) { c.beginPath(); c.moveTo(0, base); const k = 2 + Math.floor(R() * 3); for (let i = 0; i <= 24; i++) { const x = i / 24 * w; c.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin(i / 24 * Math.PI * k + R() * 0.3))); } c.lineTo(w, base + 400); c.lineTo(0, base + 400); c.closePath(); c.fillStyle = col; c.fill(); }
  function grassTufts(c, w, y0, y1, R, n, cols) { for (let i = 0; i < n; i++) { const x = R() * w, y = y0 + R() * (y1 - y0), s = 3 + R() * 5; c.beginPath(); c.moveTo(x - s * 0.5, y); c.lineTo(x - s * 0.2, y - s * 1.6); c.lineTo(x, y); c.lineTo(x + s * 0.3, y - s * 1.9); c.lineTo(x + s * 0.5, y); c.fillStyle = cols[Math.floor(R() * cols.length)]; c.fill(); } }
  function bricks(c, x0, y0, w, h, bw, bh, cols, R, mortar) {
    c.fillStyle = mortar; c.fillRect(x0, y0, w, h);
    for (let r = 0, y = y0; y < y0 + h; r++, y += bh) for (let x = x0 - (r % 2 ? bw / 2 : 0); x < x0 + w; x += bw) { c.fillStyle = cols[Math.floor(R() * cols.length)]; c.fillRect(x + 1, y + 1, bw - 2, bh - 2); c.fillStyle = 'rgba(255,255,255,0.06)'; c.fillRect(x + 1, y + 1, bw - 2, 1.5); }
  }
  function planks(c, x0, y0, w, h, pw, cols, R, vertical) {
    for (let p = 0; p * pw < (vertical ? w : h); p++) {
      const col = cols[Math.floor(R() * cols.length)];
      if (vertical) { c.fillStyle = col; c.fillRect(x0 + p * pw, y0, pw - 1.5, h); for (let k = 0; k < 4; k++) { const gx = x0 + p * pw + R() * pw; c.beginPath(); c.moveTo(gx, y0); c.bezierCurveTo(gx + 3, y0 + h * 0.3, gx - 3, y0 + h * 0.6, gx + 1, y0 + h); st0(c, 'rgba(0,0,0,0.12)', 1); } c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x0 + p * pw + pw - 1.5, y0, 1.5, h); }
      else { c.fillStyle = col; c.fillRect(x0, y0 + p * pw, w, pw - 1.5); for (let k = 0; k < 4; k++) { const gy = y0 + p * pw + R() * pw; c.beginPath(); c.moveTo(x0, gy); c.bezierCurveTo(x0 + w * 0.3, gy + 2, x0 + w * 0.6, gy - 2, x0 + w, gy); st0(c, 'rgba(0,0,0,0.12)', 1); } c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x0, y0 + p * pw + pw - 1.5, w, 1.5); }
    }
  }
  function rocks(c, x0, y0, w, h, R, cols, n) { for (let i = 0; i < n; i++) { const cx = x0 + R() * w, cy = y0 + R() * h, r = 8 + R() * 22, k = 5 + Math.floor(R() * 3), pts = []; for (let j = 0; j < k; j++) { const a = j / k * TAU + R() * 0.5; pts.push([cx + Math.cos(a) * r * (0.7 + R() * 0.4), cy + Math.sin(a) * r * (0.6 + R() * 0.4)]); } poly(c, pts, cols[Math.floor(R() * cols.length)], 1.2, 'rgba(10,8,6,0.55)'); c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); c.lineTo(pts[1][0], pts[1][1]); st0(c, 'rgba(255,255,255,0.12)', 1.2); } }

  // ============================================================
  // Сцены
  // ============================================================
  const SC = {};
  // ---------- «бегунок»: бревно, жила, полоса, доска, грядка, брус, замок ----------
  SC.chop = {
    type: 'timing', tool: 'axe', chips: ['#e8c890', '#d0a868', '#f4dcb0', '#8a5a30'],
    bg(c, w, h, R, L) {
      sky(c, w, h, '#86aed0', '#d8e2c8'); hills(c, w, h * 0.42, h * 0.1, '#7a9a88', R); trees(c, w, h * 0.5, R, '#3e5e48', h * 0.2, 26); trees(c, w, h * 0.56, R, '#2c4836', h * 0.24, 18);
      c.fillStyle = lg(c, 0, h * 0.55, 0, h, [[0, '#5a8a40'], [1, '#2e4e26']]); c.fillRect(0, h * 0.55, w, h * 0.45); grassTufts(c, w, h * 0.6, h, R, 90, ['#4a7a34', '#6a9a48', '#3a6028']);
      // бревно на чурбаках
      for (const fx of [0.18, 0.82]) { rect(c, w * fx - 14, L.ty + L.th - 2, 28, h - L.ty - L.th + 2, lg(c, 0, L.ty, 0, h, [[0, '#7a5030'], [1, '#4a2e18']]), 1.4); ell(c, w * fx, L.ty + L.th - 2, 14, 4, '#c89868', 1.2); }
      rrect(c, -10, L.ty, w + 4, L.th, L.th * 0.45, lg(c, 0, L.ty, 0, L.ty + L.th, [[0, '#8a5c34'], [0.35, '#6a4224'], [1, '#3a2210']]), 1.8);
      for (let i = 0; i < 70; i++) { const x = R() * w, y = L.ty + 3 + R() * (L.th - 6); c.beginPath(); c.moveTo(x, y); c.lineTo(x + 6 + R() * 18, y + (R() - 0.5) * 2); st0(c, R() < 0.5 ? 'rgba(30,16,6,0.55)' : 'rgba(170,120,80,0.35)', 1 + R()); }
      ell(c, w - 4, L.ty + L.th / 2, L.th * 0.28, L.th / 2, '#d8b078', 1.6); for (let r = 1; r <= 4; r++) ell(c, w - 4, L.ty + L.th / 2, L.th * 0.28 * r / 4.5, L.th / 2 * r / 4.5, null, 0.8, 0, '#a87848');
      ell(c, w * 0.4, L.ty + 3, w * 0.25, 2, 'rgba(255,230,190,0.18)');
    },
    zone(c, a, b, pa, pb, L) {
      const d = L.th * 0.5;
      poly(c, [[a, L.ty], [(a + b) / 2, L.ty + d], [b, L.ty]], lg(c, 0, L.ty, 0, L.ty + d, [[0, '#f4d8a8'], [1, '#c89a60']]), 1.4);
      poly(c, [[pa, L.ty], [(pa + pb) / 2, L.ty + d * 0.75], [pb, L.ty]], 'rgba(255,248,220,0.85)');
      for (const x of [a, b]) { c.beginPath(); c.moveTo(x, L.ty - 2); c.lineTo(x, L.ty + 3); st0(c, '#2a1808', 1.4); }
    },
    mark(c, x, L) { poly(c, [[x - 6, L.ty], [x, L.ty + L.th * 0.45], [x + 6, L.ty]], '#e8c890', 1.2); },
  };
  SC.mine = {
    type: 'timing', tool: 'pick', chips: ['#8a8278', '#b0a898', '#5a5450', '#e8c860'],
    bg(c, w, h, R, L) {
      c.fillStyle = rg(c, w * 0.2, h * 0.1, 10, w * 0.9, [[0, '#5a4c40'], [0.5, '#2e2622'], [1, '#141010']]); c.fillRect(0, 0, w, h);
      rocks(c, 0, 0, w, h, R, ['#3a332e', '#463e36', '#2e2824', '#504640'], 60);
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, 0, w, h);
      for (const fx of [0.04, 0.96]) rect(c, w * fx - 9, 0, 18, h, lg(c, w * fx - 9, 0, w * fx + 9, 0, [[0, '#4a3018'], [0.5, '#8a5a30'], [1, '#4a3018']]), 1.4);
      rect(c, 0, 0, w, 16, lg(c, 0, 0, 0, 16, [[0, '#8a5a30'], [1, '#4a3018']]), 1.4);
      c.fillStyle = rg(c, w * 0.12, 30, 2, 60, [[0, 'rgba(255,200,120,0.55)'], [1, 'rgba(255,160,60,0)']]); c.fillRect(0, 0, w * 0.4, 120);
      rrect(c, w * 0.12 - 6, 20, 12, 16, 3, '#2a2420', 1.2); ell(c, w * 0.12, 28, 3, 4, '#ffd890');
      // пласт породы, по которому бьёшь
      c.fillStyle = lg(c, 0, L.ty, 0, L.ty + L.th, [[0, '#6a6058'], [1, '#3a332e']]); c.fillRect(0, L.ty, w, L.th);
      rocks(c, 0, L.ty, w, L.th, R, ['#5a524a', '#6e6458', '#4a443e'], 26);
      c.beginPath(); c.moveTo(0, L.ty); c.lineTo(w, L.ty); st0(c, 'rgba(255,255,255,0.18)', 1.5);
      c.fillStyle = lg(c, 0, L.ty + L.th, 0, h, [[0, '#2a2420'], [1, '#100c0a']]); c.fillRect(0, L.ty + L.th, w, h);
      rocks(c, 0, L.ty + L.th + 8, w, h - L.ty - L.th, R, ['#3a332e', '#2a2420'], 14);
    },
    zone(c, a, b, pa, pb, L, now) {
      c.save(); c.beginPath(); c.rect(a, L.ty, b - a, L.th); c.clip();
      c.fillStyle = 'rgba(200,150,70,0.28)'; c.fillRect(a, L.ty, b - a, L.th);
      const R = rng(Math.round(a * 7));
      c.beginPath(); c.moveTo(a, L.ty + L.th * 0.3); for (let x = a; x <= b; x += 4) c.lineTo(x, L.ty + L.th * (0.45 + Math.sin(x * 0.2) * 0.12)); st0(c, '#d8a040', 3); st0(c, '#ffe090', 1);
      for (let i = 0; i < 10; i++) { const x = a + R() * (b - a), y = L.ty + R() * L.th, tw = 0.5 + 0.5 * Math.sin(now / 160 + i * 1.7); poly(c, [[x, y - 3], [x + 2, y], [x, y + 3], [x - 2, y]], 'rgba(255,230,140,' + (0.4 + tw * 0.6).toFixed(2) + ')', 0.8, '#6a4a18'); }
      c.restore();
      c.fillStyle = 'rgba(255,240,180,0.35)'; c.fillRect(pa, L.ty, pb - pa, L.th);
    },
    mark(c, x, L) { poly(c, [[x - 5, L.ty], [x, L.ty + 9], [x + 5, L.ty], [x + 2, L.ty + 14], [x - 3, L.ty + 6]], '#1c1814', 1, '#0a0806'); },
  };
  SC.forge = {
    type: 'timing', tool: 'hammer', chips: ['#ffe080', '#ffb040', '#ff8020', '#fff4c0'], sparks: true,
    bg(c, w, h, R, L) {
      bricks(c, 0, 0, w, h, 34, 15, ['#4a2a22', '#3a201a', '#56322a', '#2e1a14'], R, '#1a100c');
      c.fillStyle = rg(c, 0, h * 0.75, 10, w * 0.7, [[0, 'rgba(255,140,40,0.6)'], [0.5, 'rgba(200,60,10,0.2)'], [1, 'rgba(0,0,0,0)']]); c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(0, 0, w, h);
      // наковальня
      const ax = w * 0.5, aw = w * 0.62, top = L.ty + L.th;
      poly(c, [[ax - aw / 2, top], [ax + aw / 2 - 30, top], [ax + aw / 2, top + 4], [ax + aw / 2 - 40, top + 22], [ax + aw * 0.18, top + 26], [ax + aw * 0.22, h * 0.94], [ax - aw * 0.22, h * 0.94], [ax - aw * 0.18, top + 26], [ax - aw / 2 + 10, top + 22]], lg(c, 0, top, 0, h, [[0, '#5a5e66'], [0.3, '#3a3e46'], [1, '#1e2026']]), 2);
      c.beginPath(); c.moveTo(ax - aw / 2 + 4, top + 2); c.lineTo(ax + aw / 2 - 32, top + 2); st0(c, 'rgba(255,200,150,0.35)', 2);
      rect(c, ax - aw * 0.3, h * 0.94, aw * 0.6, h * 0.06, '#3a2418', 1.4);
      // клещи держат полосу слева
      ln(c, -10, L.ty + L.th * 0.3, 40, L.ty + L.th * 0.45, '#3a3a40', 4); ln(c, -10, L.ty + L.th * 0.75, 40, L.ty + L.th * 0.55, '#3a3a40', 4);
    },
    track(c, w, L, now) {
      rrect(c, 34, L.ty + L.th * 0.18, w - 40, L.th * 0.64, 4, lg(c, 34, 0, w, 0, [[0, '#4a1a10'], [0.15, '#c83818'], [0.5, '#f06a20'], [0.85, '#c83818'], [1, '#5a2010']]), 1.6);
      c.beginPath(); c.moveTo(40, L.ty + L.th * 0.24); c.lineTo(w - 12, L.ty + L.th * 0.24); st0(c, 'rgba(255,220,150,' + (0.4 + 0.15 * Math.sin(now / 300)).toFixed(2) + ')', 1.6);
    },
    zone(c, a, b, pa, pb, L, now) {
      const cy = L.ty + L.th * 0.5, cx = (a + b) / 2;
      c.fillStyle = rg(c, cx, cy, 2, (b - a) * 0.75, [[0, 'rgba(255,255,220,0.95)'], [0.45, 'rgba(255,220,90,0.75)'], [1, 'rgba(255,120,20,0)']]); c.fillRect(a - (b - a) * 0.3, L.ty - 8, (b - a) * 1.6, L.th + 16);
      c.fillStyle = 'rgba(255,255,245,0.9)'; c.fillRect(pa, L.ty + L.th * 0.3, pb - pa, L.th * 0.4);
    },
    mark(c, x, L) { ell(c, x, L.ty + L.th * 0.5, 5, L.th * 0.24, 'rgba(90,20,8,0.5)'); },
  };
  SC.saw = {
    type: 'timing', tool: 'saw', chips: ['#f0d8a8', '#e0c088', '#f8ecd0'],
    bg(c, w, h, R, L) {
      planks(c, 0, 0, w, h, 38, ['#6a4a2a', '#5a3e22', '#76522e', '#4e341c'], R, true);
      c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(0, 0, w, h);
      // инструмент на стене
      ln(c, w * 0.1, 26, w * 0.1, 70, WOOD, 3); poly(c, [[w * 0.1 - 6, 70], [w * 0.1 + 6, 70], [w * 0.1 + 3, 84], [w * 0.1 - 3, 84]], '#9aa0a8', 1.2);
      ln(c, w * 0.84, 22, w * 0.92, 60, WOOD, 3); poly(c, [[w * 0.9, 56], [w * 0.95, 52], [w * 0.97, 64], [w * 0.92, 66]], '#9aa0a8', 1.2);
      // козлы и доска
      for (const fx of [0.2, 0.8]) { ln(c, w * fx - 22, h, w * fx, L.ty + L.th, WOODD, 6); ln(c, w * fx + 22, h, w * fx, L.ty + L.th, WOODD, 6); }
      rect(c, -2, L.ty, w + 4, L.th, lg(c, 0, L.ty, 0, L.ty + L.th, [[0, '#e8c48a'], [0.4, '#d0a468'], [1, '#9a7038']]), 1.8);
      for (let i = 0; i < 9; i++) { const y = L.ty + 3 + R() * (L.th - 6); c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * 0.3, y + (R() - 0.5) * 6, w * 0.6, y + (R() - 0.5) * 6, w, y); st0(c, 'rgba(120,80,40,0.35)', 1); }
      ell(c, w * 0.62, L.ty + L.th * 0.55, 7, 3.5, 'rgba(110,70,30,0.6)', 0.8);
      c.fillStyle = lg(c, 0, h * 0.92, 0, h, [[0, '#3a2818'], [1, '#2a1c10']]); c.fillRect(0, h * 0.92, w, h * 0.08);
    },
    zone(c, a, b, pa, pb, L) {
      c.fillStyle = 'rgba(255,250,220,0.35)'; c.fillRect(a, L.ty, b - a, L.th);
      for (const x of [a, b]) { c.beginPath(); c.moveTo(x, L.ty - 4); c.lineTo(x, L.ty + L.th); st0(c, '#3a3040', 1.3); }
      c.fillStyle = 'rgba(255,255,240,0.6)'; c.fillRect(pa, L.ty, pb - pa, L.th);
      c.beginPath(); c.moveTo((a + b) / 2, L.ty - 6); c.lineTo((a + b) / 2, L.ty + L.th); c.setLineDash([3, 3]); st0(c, '#2a2030', 1.2); c.setLineDash([]);
    },
    mark(c, x, L) { rect(c, x - 1.2, L.ty, 2.4, L.th * 0.55, '#3a2410'); },
  };
  SC.herb = {
    type: 'timing', tool: 'trowel', chips: ['#5a3a20', '#7a5030', '#6ab048', '#3a2414'],
    bg(c, w, h, R, L) {
      sky(c, w, h, '#a8cce0', '#e6ecd0'); hills(c, w, h * 0.4, h * 0.08, '#8ab07a', R); hills(c, w, h * 0.48, h * 0.06, '#6a9a58', R);
      c.fillStyle = lg(c, 0, h * 0.45, 0, L.ty, [[0, '#6aa048'], [1, '#4a8034']]); c.fillRect(0, h * 0.45, w, L.ty - h * 0.45);
      for (let i = 0; i < 40; i++) { const x = R() * w, y = h * 0.47 + R() * (L.ty - h * 0.47); ell(c, x, y, 1.8, 1.8, ['#f0e060', '#f0f0f0', '#d880c0', '#80a0f0'][Math.floor(R() * 4)]); }
      c.fillStyle = lg(c, 0, L.ty, 0, h, [[0, '#6a4424'], [1, '#3a2412']]); c.fillRect(0, L.ty, w, h - L.ty);
      for (let i = 0; i < 80; i++) ell(c, R() * w, L.ty + 6 + R() * (h - L.ty), 1 + R() * 2.4, 1 + R() * 1.6, R() < 0.5 ? '#4a2e16' : '#7a5232');
      grassTufts(c, w, L.ty, L.ty + 2, R, 120, ['#4a8a30', '#6aa848', '#3a7024']);
    },
    zone(c, a, b, pa, pb, L, now) {
      const cx = (a + b) / 2;
      ell(c, cx, L.ty + L.th * 0.3, (b - a) / 2, L.th * 0.42, 'rgba(40,22,10,0.55)');
      for (let i = 0; i < 7; i++) ell(c, a + (i + 0.5) / 7 * (b - a), L.ty + 2 + (i % 3) * 3, 2.4, 1.6, '#8a6038', 0.6);
      // корни видны в разрыхлённой земле
      for (const k of [-1, -0.4, 0.3, 1]) { c.beginPath(); c.moveTo(cx, L.ty); c.quadraticCurveTo(cx + k * 10, L.ty + L.th * 0.4, cx + k * 16, L.ty + L.th * 0.75); st0(c, '#e8d8b0', 1.2); }
      const sw = Math.sin(now / 400) * 0.08;
      c.save(); c.translate(cx, L.ty); c.rotate(sw);
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(2, -L.th * 0.6, 0, -L.th * 1.1); st0(c, O, 3.2); st0(c, '#5a9a38', 1.8);
      for (const [y, sgn] of [[0.3, -1], [0.5, 1], [0.7, -1], [0.85, 1]]) { c.beginPath(); c.moveTo(0, -L.th * y); c.quadraticCurveTo(sgn * 9, -L.th * y - 8, sgn * 16, -L.th * y - 3); c.quadraticCurveTo(sgn * 8, -L.th * y + 2, 0, -L.th * y); c.fillStyle = '#5aa040'; c.fill(); st0(c, O, 1.1); }
      for (let i = 0; i < 5; i++) { const a2 = i / 5 * TAU; ell(c, Math.cos(a2) * 4, -L.th * 1.1 + Math.sin(a2) * 4, 3, 2, '#c890e0', 0.8, a2); }
      ell(c, 0, -L.th * 1.1, 2, 2, '#f8e060', 0.8);
      c.restore();
      c.fillStyle = 'rgba(255,250,200,0.28)'; c.fillRect(pa, L.ty, pb - pa, L.th * 0.6);
    },
    mark(c, x, L) { ell(c, x, L.ty + 3, 7, 3, '#2e1a0c', 0.8); },
  };
  SC.till = {
    type: 'timing', tool: 'shovel', chips: ['#5a3a20', '#7a5030', '#3a2414', '#8a6038'],
    bg(c, w, h, R, L) {
      sky(c, w, h, '#9ec2da', '#ecead0'); hills(c, w, h * 0.38, h * 0.07, '#88a878', R);
      c.fillStyle = '#7aa058'; c.fillRect(0, h * 0.4, w, L.ty - h * 0.4);
      for (let x = 10; x < w; x += 46) { ln(c, x, h * 0.36, x, h * 0.5, WOODD, 3, 1); } ln(c, 0, h * 0.4, w, h * 0.4, WOOD, 2.4, 1); ln(c, 0, h * 0.46, w, h * 0.46, WOOD, 2.4, 1);
      c.fillStyle = lg(c, 0, L.ty, 0, h, [[0, '#7a5030'], [1, '#3a2412']]); c.fillRect(0, L.ty, w, h - L.ty);
      for (let r = 0; r < 5; r++) { const y = L.ty + 8 + r * (h - L.ty) / 5; c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= w; x += 12) c.lineTo(x, y + Math.sin(x * 0.08 + r) * 2); st0(c, 'rgba(30,16,6,0.5)', 2); }
      for (let i = 0; i < 60; i++) ell(c, R() * w, L.ty + R() * (h - L.ty), 1.5 + R() * 2, 1 + R() * 1.4, R() < 0.5 ? '#5a3a1c' : '#8a6038');
      for (let i = 0; i < 6; i++) { const x = R() * w; ell(c, x, L.ty - 1, 4, 2, '#8a8478', 1); }
    },
    zone(c, a, b, pa, pb, L) {
      ell(c, (a + b) / 2, L.ty + L.th * 0.25, (b - a) / 2, L.th * 0.3, lg(c, 0, L.ty, 0, L.ty + L.th * 0.5, [[0, '#4a2e16'], [1, '#2a180a']]));
      for (let i = 0; i < 8; i++) ell(c, a + (i + 0.5) / 8 * (b - a), L.ty + (i % 2) * 4, 2.6, 1.8, '#a07850', 0.6);
      c.fillStyle = 'rgba(255,245,200,0.25)'; c.fillRect(pa, L.ty - 4, pb - pa, L.th * 0.5);
    },
    mark(c, x, L) { ell(c, x, L.ty + 4, 9, 4, '#1e1008', 0.8); ell(c, x + 10, L.ty - 2, 5, 3, '#6a4424', 0.8); },
  };
  SC.build = {
    type: 'timing', tool: 'mallet', chips: ['#fff0b0', '#e0c890', '#c8ccd4'],
    bg(c, w, h, R, L) {
      sky(c, w, h, '#8cb6d6', '#e8e4d0'); hills(c, w, h * 0.55, h * 0.12, '#7a9a7a', R);
      // сруб на заднем плане
      for (let i = 0; i < 7; i++) rrect(c, w * 0.08, h * 0.18 + i * 13, w * 0.84, 12, 6, i % 2 ? '#9a6a3a' : '#8a5a30', 1.2);
      poly(c, [[w * 0.05, h * 0.18], [w * 0.5, h * 0.02], [w * 0.95, h * 0.18]], null, 2.4, '#6a4424');
      for (const fx of [0.04, 0.96]) ln(c, w * fx, h * 0.12, w * fx, h, '#c8a070', 4);
      for (let y = h * 0.2; y < h; y += 34) ln(c, w * 0.04, y, w * 0.96, y, '#c8a070', 2.4);
      // брус
      rect(c, -2, L.ty, w + 4, L.th, lg(c, 0, L.ty, 0, L.ty + L.th, [[0, '#f0d098'], [0.5, '#d8a868'], [1, '#a87840']]), 1.8);
      for (let i = 0; i < 8; i++) { const y = L.ty + 3 + R() * (L.th - 6); c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * 0.3, y + (R() - 0.5) * 5, w * 0.6, y + (R() - 0.5) * 5, w, y); st0(c, 'rgba(120,80,40,0.3)', 1); }
      rect(c, -2, L.ty + L.th, w + 4, h - L.ty - L.th, lg(c, 0, L.ty + L.th, 0, h, [[0, '#8a6038'], [1, '#5a3a1c']]), 1.6);
    },
    zone(c, a, b, pa, pb, L) {
      c.fillStyle = 'rgba(255,255,230,0.35)'; c.fillRect(a, L.ty, b - a, L.th);
      const cx = (a + b) / 2;
      rect(c, cx - 1.6, L.ty - 16, 3.2, 16, lg(c, cx - 2, 0, cx + 2, 0, [[0, '#7a7e86'], [0.5, '#d8dce4'], [1, '#7a7e86']]), 1);
      ell(c, cx, L.ty - 16, 5, 1.8, '#a8acb4', 1);
      c.fillStyle = 'rgba(255,255,240,0.45)'; c.fillRect(pa, L.ty, pb - pa, L.th);
    },
    mark(c, x, L) { ell(c, x, L.ty + 2, 4.5, 1.8, '#8a8e96', 1); ell(c, x - 1, L.ty + 1.5, 1.6, 0.8, '#e0e4ea'); },
  };
  SC.lock = {
    type: 'timing', tool: null, chips: ['#fff0a0', '#e0c060'],
    bg(c, w, h, R, L) {
      c.fillStyle = lg(c, 0, 0, w, h, [[0, '#3a3e46'], [1, '#1e2026']]); c.fillRect(0, 0, w, h);
      for (let i = 0; i < 300; i++) { c.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)'; c.fillRect(R() * w, R() * h, 2, 2); }
      for (const [fx, fy] of [[0.03, 0.06], [0.97, 0.06], [0.03, 0.94], [0.97, 0.94]]) { ell(c, w * fx, h * fy, 6, 6, rg(c, w * fx - 2, h * fy - 2, 1, 7, [[0, '#a8acb4'], [1, '#3a3e46']]), 1.2); }
      // корпус замка в разрезе
      const top = L.ty - L.th * 2.1;
      rrect(c, 20, top, w - 40, L.th * 3.4, 8, lg(c, 0, top, 0, top + L.th * 3.4, [[0, '#c8a050'], [0.5, '#a07830'], [1, '#6a4e1c']]), 2);
      // цилиндр и скважина
      rect(c, 26, L.ty - 4, w - 52, L.th + 8, '#8a6a28', 1.4);
      c.beginPath(); c.moveTo(26, L.ty - 4); c.lineTo(w - 26, L.ty - 4); st0(c, 'rgba(255,240,180,0.6)', 1.2);
      rect(c, 26, L.ty, w - 52, L.th, lg(c, 0, L.ty, 0, L.ty + L.th, [[0, '#141008'], [1, '#2a2010']]));
      // линия среза
      c.beginPath(); c.moveTo(26, L.ty - 4); c.lineTo(w - 26, L.ty - 4); c.setLineDash([5, 4]); st0(c, 'rgba(255,255,220,0.35)', 1); c.setLineDash([]);
    },
    zone(c, a, b, pa, pb, L, now) {
      c.fillStyle = 'rgba(255,240,170,0.32)'; c.fillRect(a, L.ty, b - a, L.th);
      c.fillStyle = 'rgba(255,250,220,0.6)'; c.fillRect(pa, L.ty, pb - pa, L.th);
    },
    extra(c, w, L, st, o, now) {
      // штифты: сколько нужно поставить, столько и пружинок; поставленные — на линии среза
      const n = o.need, x0 = 40, x1 = w - 40;
      for (let i = 0; i < n; i++) {
        const x = n === 1 ? (x0 + x1) / 2 : x0 + (x1 - x0) * i / (n - 1), set = i < st.good;
        const spTop = L.ty - L.th * 2 + 4, pinTop = set ? L.ty - L.th * 0.9 : L.ty - L.th * 0.55;
        rect(c, x - 6, spTop - 2, 12, L.ty - spTop + 2, '#3a2c10');
        c.beginPath(); for (let k = 0; k <= 8; k++) { const y = spTop + (pinTop - L.th * 0.4 - spTop) * k / 8; c.lineTo(x + (k % 2 ? 4 : -4), y); } st0(c, '#b0b4bc', 1.2);
        rrect(c, x - 4, pinTop - L.th * 0.4, 8, L.th * 0.4, 2, '#d8b860', 1);
        rrect(c, x - 4, pinTop + 1, 8, set ? L.th * 0.85 : L.th * 0.9, 2, set ? '#f8e080' : '#b89840', 1);
        if (set) { c.fillStyle = 'rgba(255,250,200,' + (0.4 + 0.3 * Math.sin(now / 200 + i)).toFixed(2) + ')'; c.fillRect(x - 6, L.ty - 6, 12, 3); }
      }
    },
    runner(c, px, L, s, k, now) {
      const y = L.ty + L.th * 0.62 - k * L.th * 0.25;
      c.beginPath(); c.moveTo(-10, y + 3); c.lineTo(px - 6, y); c.lineTo(px - 2, y - L.th * 0.35); st0(c, O, 4.4); st0(c, '#d8dce4', 2.4);
      c.beginPath(); c.moveTo(-10, y + 3); c.lineTo(px - 6, y); st0(c, 'rgba(255,255,255,0.6)', 0.8);
      rrect(c, -10, y - 4, 26, 12, 4, WOOD, 1.4);
      c.beginPath(); c.moveTo(-10, L.ty + L.th + 10); c.lineTo(40, L.ty + L.th - 2); st0(c, O, 4.4); st0(c, '#a8acb4', 2.4);
    },
    mark() {},
  };

  // ---------- «держи окошко»: рыба, колба, очаг, печь, сковорода, коптильня ----------
  const HOLD = {
    fish: {
      thing: 'fish', meter: ['#4a8ac8', '#9ad0f0'],
      bg(c, w, h, R) {
        c.fillStyle = lg(c, 0, 0, 0, h, [[0, '#4a8aa8'], [0.25, '#2e6a88'], [1, '#0e2638']]); c.fillRect(0, 0, w, h);
        c.fillStyle = lg(c, 0, 0, 0, 12, [[0, 'rgba(220,240,255,0.55)'], [1, 'rgba(220,240,255,0)']]); c.fillRect(0, 0, w, 12);
        for (let i = 0; i < 30; i++) ell(c, R() * w, h - 4 - R() * 14, 4 + R() * 9, 3 + R() * 5, ['#3a4a48', '#4a5a54', '#2a3a3a', '#5a6458'][Math.floor(R() * 4)], 1, 0, 'rgba(0,0,0,0.4)');
      },
      anim(c, w, h, now, holding, R) {
        c.save(); c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 6; i++) { const x = ((i * 137 + now / 60) % (w + 200)) - 100; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 40, 0); c.lineTo(x - 60, h); c.lineTo(x - 90, h); c.closePath(); c.fillStyle = 'rgba(160,220,255,0.05)'; c.fill(); }
        c.restore();
        for (let i = 0; i < 14; i++) { const ph = (now / 3000 + i * 0.37) % 1, x = (i * 97) % w + Math.sin(now / 500 + i) * 5; ell(c, x, h * (1 - ph), 1.5 + (i % 3), 1.5 + (i % 3), null, 0.8, 0, 'rgba(200,240,255,0.5)'); }
        for (let i = 0; i < 9; i++) { const x = (i * 211 + 40) % w, hh = h * (0.25 + (i % 4) * 0.08); c.beginPath(); c.moveTo(x, h); c.bezierCurveTo(x + Math.sin(now / 700 + i) * 14, h - hh * 0.4, x - Math.sin(now / 600 + i) * 12, h - hh * 0.7, x + Math.sin(now / 500 + i) * 9, h - hh); st0(c, O, 4.6); st0(c, i % 2 ? '#3a7a40' : '#4e9050', 3); }
      },
      col(c, r, now) { c.fillStyle = 'rgba(140,210,240,0.10)'; c.fillRect(r.x, r.y, r.w, r.h); c.beginPath(); c.moveTo(r.x, r.y); c.lineTo(r.x, r.y + r.h); c.moveTo(r.x + r.w, r.y); c.lineTo(r.x + r.w, r.y + r.h); st0(c, 'rgba(200,240,255,0.22)', 1); },
      win(c, r, inside, now) {
        // подсак: обод и сетка
        c.save(); c.beginPath(); c.rect(r.x, r.y, r.w, r.h); c.clip();
        c.fillStyle = inside ? 'rgba(170,240,170,0.18)' : 'rgba(200,230,255,0.1)'; c.fillRect(r.x, r.y, r.w, r.h);
        c.beginPath(); for (let x = r.x - r.h; x < r.x + r.w; x += 9) { c.moveTo(x, r.y); c.lineTo(x + r.h, r.y + r.h); c.moveTo(x + r.h, r.y); c.lineTo(x, r.y + r.h); } st0(c, 'rgba(230,240,230,0.35)', 1);
        c.restore();
        rrect(c, r.x - 3, r.y, r.w + 6, r.h, 8, null, 4, O); rrect(c, r.x - 3, r.y, r.w + 6, r.h, 8, null, 2.4, inside ? '#a8e8a0' : '#c8b088');
        ln(c, r.x + r.w + 3, r.y + r.h / 2, r.x + r.w + 40, r.y + r.h / 2 - 30, WOOD, 3);
      },
      after(c, r, fy, now, holding) {
        // леска от поплавка к рыбе: натянута, когда держишь
        const fx = r.x + r.w / 2 - 12, sx = r.x + r.w / 2 + 30;
        c.beginPath(); c.moveTo(sx, 0); if (holding) c.lineTo(fx, fy); else c.quadraticCurveTo(sx + 20, fy * 0.6, fx, fy); st0(c, 'rgba(240,240,230,0.8)', 1);
        ell(c, sx, 4, 4, 6, lg(c, 0, -2, 0, 10, [[0, '#e83a2a'], [0.5, '#e83a2a'], [0.5, '#f4f0e8'], [1, '#f4f0e8']]), 1.2);
      },
    },
    brew: {
      thing: 'bubble', meter: ['#4ab84a', '#b0f0a0'],
      bg(c, w, h, R) {
        bricks(c, 0, 0, w, h, 40, 18, ['#3a3440', '#2e2a34', '#45404c'], R, '#18161c');
        c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, 0, w, h);
        for (const sy of [0.3, 0.62]) { rect(c, 0, h * sy, w * 0.3, 6, WOOD, 1.2); rect(c, w * 0.7, h * sy, w * 0.3, 6, WOOD, 1.2);
          for (let i = 0; i < 5; i++) { const left = i < 3, x = left ? 12 + i * 26 : w * 0.7 + 12 + (i - 3) * 30, col = ['#c84a4a', '#4a8ac8', '#5ab85a', '#c8a040', '#9a5ad8'][Math.floor(R() * 5)], bh = 14 + R() * 10;
            rrect(c, x, h * sy - bh, 14, bh, 4, 'rgba(220,230,240,0.3)', 1.2); rect(c, x + 2, h * sy - bh * 0.6, 10, bh * 0.6 - 2, col); rect(c, x + 4, h * sy - bh - 5, 6, 6, WOOD, 1); } }
        c.fillStyle = rg(c, w * 0.5, h, 10, h * 0.9, [[0, 'rgba(255,170,80,0.35)'], [1, 'rgba(0,0,0,0)']]); c.fillRect(0, 0, w, h);
      },
      col(c, r, now, holding, o) {
        rrect(c, r.x - 6, r.y - 4, r.w + 12, r.h + 8, r.w * 0.4, 'rgba(210,230,240,0.16)', 2.4, '#1a2028');
        c.save(); rrect(c, r.x - 4, r.y - 2, r.w + 8, r.h + 4, r.w * 0.4); c.clip();
        c.fillStyle = lg(c, 0, r.y, 0, r.y + r.h, [[0, 'rgba(40,80,50,0.25)'], [1, 'rgba(60,140,70,0.55)']]); c.fillRect(r.x - 6, r.y, r.w + 12, r.h);
        for (let i = 0; i < 8; i++) { const ph = (now / 1600 + i * 0.13) % 1; ell(c, r.x + ((i * 29) % r.w), r.y + r.h * (1 - ph), 2 + (i % 3), 2 + (i % 3), null, 1, 0, 'rgba(220,255,220,0.5)'); }
        c.restore();
        c.beginPath(); c.moveTo(r.x + 4, r.y + 8); c.lineTo(r.x + 4, r.y + r.h - 8); st0(c, 'rgba(255,255,255,0.35)', 2);
        // горелка
        const fh = (holding ? 26 : 12) + Math.sin(now / 70) * 3, cx = r.x + r.w / 2, by = r.y + r.h + 4;
        for (const [k, col] of [[1, 'rgba(255,120,30,0.85)'], [0.6, 'rgba(255,220,90,0.95)']]) { c.beginPath(); c.moveTo(cx - 10 * k, by + 4); c.quadraticCurveTo(cx - 8 * k, by - fh * k * 0.5, cx, by - fh * k); c.quadraticCurveTo(cx + 8 * k, by - fh * k * 0.5, cx + 10 * k, by + 4); c.fillStyle = col; c.fill(); }
      },
      win(c, r, inside) {
        c.fillStyle = inside ? 'rgba(170,255,170,0.25)' : 'rgba(255,230,160,0.14)'; c.fillRect(r.x, r.y, r.w, r.h);
        for (const y of [r.y, r.y + r.h]) { c.beginPath(); c.moveTo(r.x - 8, y); c.lineTo(r.x + r.w + 8, y); st0(c, O, 3.6); st0(c, inside ? '#b0f0a0' : '#e8c878', 2); }
      },
    },
    roast: {
      thing: 'meat', meter: ['#e07a30', '#ffd080'],
      bg(c, w, h, R) {
        bricks(c, 0, 0, w, h, 44, 20, ['#6a5a50', '#5a4c44', '#7a6a5c'], R, '#2a221e');
        const ax = w * 0.18, aw = w * 0.64;
        c.beginPath(); c.moveTo(ax, h); c.lineTo(ax, h * 0.22); c.quadraticCurveTo(w * 0.5, -h * 0.05, ax + aw, h * 0.22); c.lineTo(ax + aw, h); c.closePath(); c.fillStyle = lg(c, 0, 0, 0, h, [[0, '#0e0a08'], [1, '#2a1408']]); c.fill(); st0(c, O, 2.4);
        for (const fx of [0.3, 0.7]) ln(c, w * fx, h * 0.98, w * fx + (fx < 0.5 ? 10 : -10), h * 0.3, '#3a3a40', 3);
        ln(c, w * 0.28, h * 0.32, w * 0.72, h * 0.32, '#5a5a62', 2.4);
        ln(c, w * 0.3, h * 0.93, w * 0.7, h * 0.88, '#4a2a14', 9); ln(c, w * 0.32, h * 0.88, w * 0.66, h * 0.95, '#5a3418', 9);
      },
      anim(c, w, h, now, holding) { fire(c, w * 0.5, h * 0.92, w * 0.42, (holding ? 0.42 : 0.24) * h, now); },
      col(c, r, now) { c.fillStyle = 'rgba(255,170,80,0.06)'; c.fillRect(r.x, r.y, r.w, r.h); },
      win(c, r, inside, now) { c.fillStyle = rg(c, r.x + r.w / 2, r.y + r.h / 2, 2, r.h, [[0, inside ? 'rgba(255,220,130,0.4)' : 'rgba(255,190,110,0.22)'], [1, 'rgba(255,160,60,0)']]); c.fillRect(r.x - 30, r.y, r.w + 60, r.h); for (const y of [r.y, r.y + r.h]) { c.beginPath(); c.moveTo(r.x - 6, y); c.lineTo(r.x + r.w + 6, y); st0(c, inside ? '#ffe090' : '#c88a50', 2); } },
      spit: true,
    },
    oven: {
      thing: 'loaf', meter: ['#d8902a', '#ffe0a0'],
      bg(c, w, h, R) {
        sky(c, w, h, '#3a2a22', '#241810');
        bricks(c, w * 0.06, 0, w * 0.88, h, 30, 14, ['#a8604a', '#985440', '#b86e52', '#8a4c38'], R, '#4a2a20');
        c.beginPath(); c.moveTo(w * 0.24, h); c.lineTo(w * 0.24, h * 0.3); c.arc(w * 0.5, h * 0.3, w * 0.26, Math.PI, 0); c.lineTo(w * 0.76, h); c.closePath(); c.fillStyle = lg(c, 0, h * 0.1, 0, h, [[0, '#2a1208'], [1, '#6a2a10']]); c.fill(); st0(c, O, 3);
        for (let i = 0; i <= 8; i++) { const a = Math.PI + i / 8 * Math.PI; ln(c, w * 0.5 + Math.cos(a) * w * 0.26, h * 0.3 + Math.sin(a) * w * 0.26, w * 0.5 + Math.cos(a) * w * 0.31, h * 0.3 + Math.sin(a) * w * 0.31, '#7a3a28', 4, 1); }
        rect(c, w * 0.2, h * 0.93, w * 0.6, h * 0.07, '#5a3a2a', 1.4);
      },
      anim(c, w, h, now, holding) { fire(c, w * 0.5, h * 0.92, w * 0.4, (holding ? 0.2 : 0.1) * h, now); c.fillStyle = rg(c, w * 0.5, h * 0.8, 4, h * 0.7, [[0, holding ? 'rgba(255,160,60,0.3)' : 'rgba(255,140,40,0.15)'], [1, 'rgba(0,0,0,0)']]); c.fillRect(0, 0, w, h); },
      col(c, r) { rect(c, r.x - 20, r.y + r.h + 2, r.w + 40, 4, '#3a3a40', 1); },
      win(c, r, inside) { c.fillStyle = inside ? 'rgba(255,230,150,0.28)' : 'rgba(255,200,120,0.14)'; c.fillRect(r.x, r.y, r.w, r.h); for (const y of [r.y, r.y + r.h]) { c.beginPath(); c.moveTo(r.x - 6, y); c.lineTo(r.x + r.w + 6, y); st0(c, inside ? '#ffe8a0' : '#c88a50', 2); } },
    },
    fry: {
      thing: 'egg', meter: ['#e8a030', '#fff0a0'],
      bg(c, w, h, R) {
        bricks(c, 0, 0, w, h, 36, 16, ['#8a7a6a', '#7a6a5c', '#9a8a78'], R, '#3a3028');
        rect(c, 0, h * 0.82, w, h * 0.18, lg(c, 0, h * 0.82, 0, h, [[0, '#4a4a52'], [1, '#26262c']]), 1.6);
        for (const fx of [0.2, 0.8]) { ln(c, w * fx, h * 0.84, w * fx, h, '#2a2a30', 6); }
        // полка с горшками
        rect(c, w * 0.05, h * 0.18, w * 0.25, 6, WOOD, 1.2); ell(c, w * 0.12, h * 0.18 - 10, 10, 10, '#a86a40', 1.4); ell(c, w * 0.23, h * 0.18 - 8, 8, 8, '#c8a070', 1.4);
        rect(c, w * 0.7, h * 0.24, w * 0.25, 6, WOOD, 1.2); for (let i = 0; i < 3; i++) ell(c, w * 0.74 + i * 16, h * 0.24 - 8, 6, 8, ['#c84a4a', '#e8c050', '#6a9a3a'][i], 1.2);
      },
      anim(c, w, h, now, holding) { fire(c, w * 0.5, h * 0.84, w * 0.3, (holding ? 0.16 : 0.08) * h, now); },
      col(c, r) { c.fillStyle = 'rgba(255,210,150,0.06)'; c.fillRect(r.x, r.y, r.w, r.h); },
      win(c, r, inside) { c.fillStyle = inside ? 'rgba(255,240,170,0.28)' : 'rgba(255,220,150,0.12)'; c.fillRect(r.x, r.y, r.w, r.h); for (const y of [r.y, r.y + r.h]) { c.beginPath(); c.moveTo(r.x - 6, y); c.lineTo(r.x + r.w + 6, y); st0(c, inside ? '#fff0a0' : '#c8a060', 2); } },
    },
    smoke: {
      thing: 'smoked', meter: ['#a08060', '#e8d0a0'],
      bg(c, w, h, R) {
        planks(c, 0, 0, w, h, 30, ['#4a3420', '#3e2c1a', '#56402a'], R, true);
        c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(0, 0, w, h);
        ln(c, 0, h * 0.08, w, h * 0.08, '#6a4a2a', 5);
        for (let i = 0; i < 6; i++) { const x = w * (0.08 + i * 0.17); if (Math.abs(x - w / 2) < w * 0.12) continue; ln(c, x, h * 0.08, x, h * 0.2, '#c8b898', 1, 0); at(c, x, h * 0.34, 34, 0, THINGS.smoked); }
        rect(c, w * 0.3, h * 0.9, w * 0.4, h * 0.1, '#3a3a40', 1.4);
      },
      anim(c, w, h, now, holding) {
        fire(c, w * 0.5, h * 0.92, w * 0.18, (holding ? 0.08 : 0.04) * h, now);
        for (let i = 0; i < 10; i++) { const ph = (now / 4000 + i * 0.1) % 1, x = w * 0.5 + Math.sin(now / 900 + i * 2) * 30 * ph; ell(c, x, h * 0.9 - ph * h * 0.95, 12 + ph * 30, 8 + ph * 18, 'rgba(200,200,200,' + ((1 - ph) * (holding ? 0.22 : 0.12)).toFixed(3) + ')'); }
      },
      col(c, r) { },
      win(c, r, inside) { c.fillStyle = inside ? 'rgba(230,230,210,0.25)' : 'rgba(200,200,190,0.12)'; c.fillRect(r.x, r.y, r.w, r.h); for (const y of [r.y, r.y + r.h]) { c.beginPath(); c.moveTo(r.x - 6, y); c.lineTo(r.x + r.w + 6, y); st0(c, inside ? '#f0f0d0' : '#a09070', 2); } },
    },
  };
  function fire(c, cx, by, fw, fh, now) {
    for (const [k, col] of [[1, 'rgba(200,60,10,0.75)'], [0.78, 'rgba(255,140,30,0.85)'], [0.5, 'rgba(255,230,120,0.9)']]) {
      c.beginPath(); c.moveTo(cx - fw / 2 * k, by);
      const n = 6;
      for (let i = 0; i <= n; i++) { const x = cx - fw / 2 * k + fw * k * i / n, t = Math.sin(now / 90 + i * 1.9) * 0.25 + 0.75, hh = fh * k * t * (1 - Math.abs(i / n - 0.5) * 1.2); c.quadraticCurveTo(x - fw * k / n / 2, by - hh * 0.4, x, by - hh); }
      c.lineTo(cx + fw / 2 * k, by); c.closePath(); c.fillStyle = col; c.fill();
    }
  }

  // ---------- ритм: посев, жатва, станок, котелок ----------
  const RHY = {
    sow: {
      note: 'seed', ns: 30,
      bg(c, w, h, R, L) {
        sky(c, w, h, '#a8c8dc', '#e8e4c8'); hills(c, w, h * 0.22, h * 0.06, '#8aa878', R);
        c.fillStyle = lg(c, 0, h * 0.2, 0, h, [[0, '#8a6038'], [1, '#4a2c14']]); c.fillRect(0, h * 0.2, w, h * 0.8);
        // борозды сходятся к горизонту
        for (let i = -6; i <= 6; i++) { c.beginPath(); c.moveTo(w / 2 + i * w * 0.03, h * 0.2); c.lineTo(w / 2 + i * w * 0.2, h); st0(c, 'rgba(40,20,8,0.45)', 3); st0(c, 'rgba(160,110,60,0.25)', 1); }
        for (let i = 0; i < 80; i++) ell(c, R() * w, h * 0.25 + R() * h * 0.75, 1 + R() * 2, 0.8 + R(), R() < 0.5 ? '#5a3a1c' : '#9a7040');
      },
      lane(c, r) { c.fillStyle = 'rgba(30,14,4,0.35)'; c.fillRect(r.x, r.y, r.w, r.h); },
      line(c, x0, x1, y, now) { ell(c, (x0 + x1) / 2, y, (x1 - x0) / 2 + 10, 7, lg(c, 0, y - 7, 0, y + 7, [[0, '#2a1608'], [1, '#5a3a1c']]), 1.6); c.beginPath(); c.moveTo(x0 - 10, y - 1); c.lineTo(x1 + 10, y - 1); st0(c, 'rgba(255,230,160,0.55)', 1.4); },
      done(c, x, y, s, now) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 2, y - s * 0.5, x, y - s * 0.8); st0(c, '#5aa040', 2); ell(c, x - 4, y - s * 0.7, 5, 2.4, '#7ac850', 1, -0.5); ell(c, x + 4, y - s * 0.8, 5, 2.4, '#7ac850', 1, 0.5); },
    },
    reap: {
      note: 'ear', ns: 40,
      bg(c, w, h, R, L) {
        sky(c, w, h, '#90bce0', '#f0e8c8'); hills(c, w, h * 0.2, h * 0.05, '#9ab080', R);
        c.fillStyle = lg(c, 0, h * 0.2, 0, h, [[0, '#d8b050'], [1, '#a07a28']]); c.fillRect(0, h * 0.2, w, h * 0.8);
        for (let i = 0; i < 260; i++) { const x = R() * w, y = h * 0.22 + R() * h * 0.8, s = 4 + (y / h) * 14; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (R() - 0.5) * 3, y - s); st0(c, R() < 0.5 ? '#b8902c' : '#e8c868', 1); ell(c, x, y - s, 1.2 + y / h * 1.6, 2 + y / h * 3, '#f0d070'); }
      },
      lane(c, r) { c.fillStyle = 'rgba(120,80,20,0.3)'; c.fillRect(r.x, r.y, r.w, r.h); for (let y = r.y + 6; y < r.y + r.h; y += 14) { c.beginPath(); c.moveTo(r.x + 4, y); c.lineTo(r.x + r.w - 4, y + 3); st0(c, 'rgba(240,210,120,0.3)', 1); } },
      line(c, x0, x1, y) {
        // серп поперёк дорожки
        const cx = (x0 + x1) / 2, rr = (x1 - x0) * 0.6;
        ln(c, x1 + 4, y + 2, x1 + 30, y + 14, WOOD, 5);
        c.beginPath(); c.arc(cx, y + rr * 0.55, rr, Math.PI * 1.15, Math.PI * 1.95); st0(c, O, 6); st0(c, '#c8ccd4', 3.6);
        c.beginPath(); c.arc(cx, y + rr * 0.55, rr - 1.6, Math.PI * 1.2, Math.PI * 1.9); st0(c, '#f4f6fa', 1);
      },
      done(c, x, y, s) { for (const k of [-1, 0, 1]) { c.beginPath(); c.moveTo(x + k * 3, y + 4); c.lineTo(x + k * 6, y - s * 0.4); st0(c, '#c8a040', 1.6); } ell(c, x, y - 2, s * 0.22, 3, '#a87828', 1); },
    },
    loom: {
      note: 'shuttle', ns: 34,
      bg(c, w, h, R, L) {
        c.fillStyle = lg(c, 0, 0, 0, h, [[0, '#3a2a1e'], [1, '#22180e']]); c.fillRect(0, 0, w, h);
        for (const fx of [0.03, 0.97]) rect(c, w * fx - 10, 0, 20, h, lg(c, w * fx - 10, 0, w * fx + 10, 0, [[0, '#5a3a1c'], [0.5, '#9a6a38'], [1, '#5a3a1c']]), 1.6);
        rect(c, 0, 4, w, 14, lg(c, 0, 4, 0, 18, [[0, '#9a6a38'], [1, '#5a3a1c']]), 1.6);
        // основа
        for (let x = w * 0.06; x < w * 0.94; x += 5) { c.beginPath(); c.moveTo(x, 18); c.lineTo(x, h); st0(c, x % 10 < 5 ? 'rgba(230,220,200,0.55)' : 'rgba(200,190,170,0.4)', 1); }
      },
      lane(c, r) { c.fillStyle = 'rgba(0,0,0,0.15)'; c.fillRect(r.x, r.y, r.w, r.h); },
      line(c, x0, x1, y, now, st, w) {
        // полотно растёт снизу с каждым броском
        const rows = st.good, cy = y + 10;
        for (let i = 0; i < rows; i++) { const yy = cy + i * 4; rect(c, 0.06 * w, yy, 0.88 * w, 4, ['#c84a4a', '#e8d8b0', '#4a7ac8', '#e8c050', '#5aa85a'][i % 5]); }
        rect(c, w * 0.04, y - 5, w * 0.92, 10, lg(c, 0, y - 5, 0, y + 5, [[0, '#c8945a'], [1, '#6a4420']]), 1.6);
        c.beginPath(); c.moveTo(w * 0.05, y - 3); c.lineTo(w * 0.95, y - 3); st0(c, 'rgba(255,230,180,0.5)', 1);
      },
      done(c, x, y, s) { },
    },
    soup: {
      note: 'veg', ns: 30,
      bg(c, w, h, R, L) {
        bricks(c, 0, 0, w, h, 40, 18, ['#6a5a4c', '#5c4e42', '#7a6a58'], R, '#2a221c');
        c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(0, 0, w, h);
        rect(c, w * 0.04, h * 0.2, w * 0.22, 6, WOOD, 1.2); for (let i = 0; i < 3; i++) ell(c, w * 0.08 + i * 18, h * 0.2 - 9, 7, 9, ['#c8a070', '#a86a40', '#d8c090'][i], 1.2);
        // треножник над огнём
        ln(c, w * 0.2, h, w * 0.5, h * 0.05, '#3a3a40', 4); ln(c, w * 0.8, h, w * 0.5, h * 0.05, '#3a3a40', 4);
        c.beginPath(); c.moveTo(w * 0.5, h * 0.05); c.lineTo(w * 0.5, h * 0.7); st0(c, '#2a2a2e', 2);
      },
      anim(c, w, h, now) { fire(c, w * 0.5, h, w * 0.4, h * 0.12, now); },
      lane(c, r) { },
      line(c, x0, x1, y, now) {
        const cx = (x0 + x1) / 2, rx = (x1 - x0) / 2 + 40;
        c.beginPath(); c.moveTo(cx - rx, y); c.bezierCurveTo(cx - rx, y + 70, cx + rx, y + 70, cx + rx, y); c.closePath(); c.fillStyle = lg(c, 0, y, 0, y + 60, [[0, '#3a3a42'], [1, '#141418']]); c.fill(); st0(c, O, 2);
        ell(c, cx, y, rx, 8, lg(c, 0, y - 8, 0, y + 8, [[0, '#d8a050'], [1, '#a06828']]), 2);
        for (let i = 0; i < 5; i++) ell(c, cx - rx * 0.6 + i * rx * 0.3 + Math.sin(now / 300 + i) * 4, y + Math.sin(now / 200 + i * 2), 3, 1.5, 'rgba(255,230,170,0.6)');
        for (let i = 0; i < 4; i++) { const ph = (now / 2000 + i * 0.25) % 1, sx = cx - rx * 0.5 + i * rx * 0.33; c.beginPath(); c.moveTo(sx, y - 6); c.bezierCurveTo(sx - 10, y - 20 - ph * 40, sx + 10, y - 30 - ph * 40, sx, y - 44 - ph * 50); st0(c, 'rgba(240,240,240,' + ((1 - ph) * 0.35).toFixed(2) + ')', 4); }
      },
      done(c, x, y, s) { },
    },
  };

  // ---------- огранка ----------
  const ARC = {
    gem: {
      bg(c, w, h, R) {
        c.fillStyle = rg(c, w / 2, h / 2, 10, Math.max(w, h) * 0.7, [[0, '#3a2a5a'], [1, '#140c22']]); c.fillRect(0, 0, w, h);
        for (let i = 0; i < 60; i++) { c.beginPath(); c.moveTo(R() * w, 0); c.lineTo(R() * w, h); st0(c, 'rgba(255,255,255,0.02)', 6); }
        // инструменты сбоку
        ln(c, w * 0.06, h * 0.85, w * 0.2, h * 0.6, '#c8ccd4', 2.4); ln(c, w * 0.04, h * 0.88, w * 0.08, h * 0.82, WOOD, 4);
        ell(c, w * 0.88, h * 0.22, 22, 22, 'rgba(200,230,255,0.12)', 4, 0, '#8a6a30'); ln(c, w * 0.88 + 16, h * 0.22 + 16, w * 0.97, h * 0.42, WOOD, 5);
        for (let i = 0; i < 6; i++) { const x = w * (0.8 + R() * 0.15), y = h * (0.7 + R() * 0.25); poly(c, [[x, y - 4], [x + 4, y], [x, y + 4], [x - 4, y]], ['#e04a6a', '#4ad0e0', '#f0d040', '#8ae06a'][i % 4], 0.8); }
      },
    },
  };
  function gemDraw(c, cx, cy, r, col, cuts, now) {
    const n = 8, pts = [], ins = [];
    for (let i = 0; i < n; i++) { const a = i / n * TAU + Math.PI / 8; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); ins.push([cx + Math.cos(a) * r * 0.52, cy + Math.sin(a) * r * 0.52]); }
    poly(c, pts, rg(c, cx - r * 0.3, cy - r * 0.3, r * 0.1, r * 1.2, [[0, '#ffffff'], [0.3, col], [1, 'rgba(10,20,40,0.9)']]), 2);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (i < cuts * 3) poly(c, [pts[i], pts[j], ins[j], ins[i]], i % 2 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.16)', 0.8, 'rgba(255,255,255,0.4)'); }
    poly(c, ins, 'rgba(255,255,255,0.2)', 1, 'rgba(255,255,255,0.6)');
    const tw = 0.5 + 0.5 * Math.sin(now / 300);
    c.save(); c.globalAlpha = tw; c.translate(cx - r * 0.3, cy - r * 0.35); poly(c, [[0, -9], [2, -2], [9, 0], [2, 2], [0, 9], [-2, 2], [-9, 0], [-2, -2]], '#ffffff'); c.restore();
  }

  // ============================================================
  // Сборка кадра
  // ============================================================
  const bgCache = new Map();
  function cached(key, w, h, k, fn) {
    const id = key + '|' + Math.round(w) + 'x' + Math.round(h) + '|' + k;
    let cv = bgCache.get(id);
    if (!cv) {
      if (bgCache.size > 12) bgCache.clear();
      cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
      const c = cv.getContext('2d'); c.scale(k, k); c.lineJoin = 'round'; c.lineCap = 'round';
      fn(c, rng(key.length * 7919 + 13));
      bgCache.set(id, cv);
    }
    return cv;
  }
  function meter(c, x, y, h, prog, cols) {
    rrect(c, x - 2, y - 2, 16, h + 4, 6, '#1a1410', 1.6);
    const fh = h * prog;
    rrect(c, x + 1, y + h - fh, 10, fh, 4, lg(c, 0, y + h - fh, 0, y + h, [[0, cols[1]], [1, cols[0]]]));
    for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(x, y + h * i / 4); c.lineTo(x + 12, y + h * i / 4); st0(c, 'rgba(255,255,255,0.15)', 1); }
    ell(c, x + 6, y - 6, 7, 7, lg(c, 0, y - 13, 0, y + 1, [[0, '#d8b060'], [1, '#7a5420']]), 1.4);
  }

  UI.MGS = {
    lib: { at, TOOLS, THINGS, NOTES, rune, RUNE_COL },
    has: (o) => !!(o && o.scene && (SC[o.scene] || HOLD[o.scene] || RHY[o.scene] || ARC[o.scene] || o.scene === 'runes')),
    rune(c, kind, cx, cy, s, lit) { at(c, cx, cy, s, 0, (c2) => rune(c2, kind, RUNE_COL[kind] || '#c0b0ff', lit)); },
    draw(ctx, x, y, w, h, o, st, now, holding) {
      if (!UI.MGS.has(o)) return false;
      const ss = st.sc || (st.sc = { parts: [], marks: [], last: now, flashT: 0, lastZc: st.zc });
      const dt = Math.min(0.05, Math.max(0, (now - ss.last) / 1000)); ss.last = now;
      const k = (ctx.getTransform ? ctx.getTransform().a : 1) || 1;
      const fresh = st.flash && st.flash.t !== ss.flashT ? st.flash : null;
      if (fresh) ss.flashT = st.flash.t;
      ctx.save(); ctx.translate(x, y); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      const c = ctx, sc = o.scene;
      if (SC[sc]) {
        const S = SC[sc], L = { ty: h * 0.6, th: clamp(h * 0.17, 18, 46) };
        c.drawImage(cached(sc, w, h, k, (cc, R) => S.bg(cc, w, h, R, L)), 0, 0, w, h);
        if (S.track) S.track(c, w, L, now);
        for (const mx of ss.marks) S.mark(c, mx * w, L);
        const z = o.zone / 2;
        S.zone(c, w * (st.zc - z), w * (st.zc + z), w * (st.zc - z * 0.35), w * (st.zc + z * 0.35), L, now);
        if (S.extra) S.extra(c, w, L, st, o, now);
        const px = w * st.pos;
        if (fresh) {
          if (fresh.good) { ss.marks.push(ss.lastZc); burst(ss, S.sparks ? 22 : 14, w * ss.lastZc, L.ty, S.chips, S.sparks ? 260 : 160, S.sparks ? 300 : 520, S.sparks ? 3 : 5, 0.7, true); }
          else burst(ss, 5, px, L.ty, S.chips, 90, 500, 3, 0.4, true);
          ss.hitT = now;
        }
        const kk = ss.hitT && now - ss.hitT < 170 ? 1 - (now - ss.hitT) / 170 : 0;
        const s = clamp(h * 0.28, 30, 110);
        if (S.runner) S.runner(c, px, L, s, kk, now);
        else if (S.tool) { const lift = (1 - kk) * s * 0.16, rot = -0.32 * (1 - kk); at(c, px, L.ty - lift, s, rot, TOOLS[S.tool]); }
        // тонкая отметка, куда сейчас придётся удар
        c.beginPath(); c.moveTo(px, L.ty + L.th + 3); c.lineTo(px, L.ty + L.th + 9); st0(c, o.col || '#e8c060', 2);
        ss.lastZc = st.zc;
      } else if (HOLD[sc]) {
        const S = HOLD[sc];
        c.drawImage(cached(sc, w, h, k, (cc, R) => S.bg(cc, w, h, R)), 0, 0, w, h);
        if (S.anim) S.anim(c, w, h, now, holding);
        const cw = clamp(w * 0.16, 46, 96), r = { x: w * 0.5 - cw / 2, y: h * 0.06, w: cw, h: h * 0.84 };
        if (S.col) S.col(c, r, now, holding, o);
        const wr = { x: r.x, y: r.y + r.h * (1 - st.win - o.zone), w: r.w, h: r.h * o.zone };
        S.win(c, wr, st.inside, now);
        const fy = r.y + r.h * (1 - st.fish), ts = clamp(cw * 0.75, 30, 64);
        if (S.after) S.after(c, r, fy, now, holding);
        if (S.spit) { ln(c, r.x - 30, fy, r.x + r.w + 30, fy, '#5a5a62', 2.4); }
        at(c, r.x + r.w / 2, fy, ts, 0, (cc) => THINGS[S.thing](cc, now, o.col));
        if (st.inside && Math.random() < dt * 8) burst(ss, 1, r.x + r.w / 2 + (Math.random() - 0.5) * cw, fy, sc === 'fish' ? ['rgba(220,250,255,0.9)'] : ['#fff0b0', '#ffd070'], 40, sc === 'fish' ? -60 : -30, 3, 0.8);
        meter(c, r.x + r.w + 24, r.y, r.h, st.prog, S.meter);
        // рука: держишь или отпустил
        c.font = '600 ' + Math.round(clamp(h * 0.05, 11, 15)) + 'px sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
        c.fillStyle = 'rgba(0,0,0,0.55)'; rrect(c, 6, h - 26, 96, 20, 6, 'rgba(0,0,0,0.45)'); c.fillStyle = holding ? '#ffe08a' : '#c8bca0'; c.fillText(holding ? 'держишь' : 'отпущено', 14, h - 16);
      } else if (RHY[sc]) {
        const S = RHY[sc], ly = h * 0.85, lw = clamp(w * 0.2, 60, 130), x0 = w / 2 - lw / 2;
        c.drawImage(cached(sc, w, h, k, (cc, R) => S.bg(cc, w, h, R)), 0, 0, w, h);
        if (S.anim) S.anim(c, w, h, now);
        S.lane(c, { x: x0, y: 0, w: lw, h });
        const ns = clamp(lw * 0.5, 22, 56);
        st.notes.forEach((n, i) => {
          if (!n.id) { ss.nid = (ss.nid || 0) + 1; n.id = ss.nid; }
          const ny = h * n.y;
          if (n.done && !n.miss) { if (!n.fx) { n.fx = 1; burst(ss, 8, w / 2, ny, sc === 'soup' ? ['#e0b060', '#fff0c0'] : sc === 'loom' ? ['#f0e0c0'] : ['#e8c868', '#a0d070'], 120, 400, 3, 0.6, true); } if (S.done) S.done(c, w / 2, ny, ns, now); return; }
          c.globalAlpha = n.miss ? 0.4 : 1;
          at(c, w / 2, ny, ns, n.miss ? 0.8 : Math.sin(now / 300 + n.id) * 0.15, (cc) => NOTES[S.note](cc, n.id));
          c.globalAlpha = 1;
        });
        S.line(c, x0, x0 + lw, ly, now, st, w);
      } else if (ARC[sc]) {
        const S = ARC[sc], cx = w / 2, cy = h / 2, r = Math.min(w, h) * 0.4;
        c.drawImage(cached(sc, w, h, k, (cc, R) => S.bg(cc, w, h, R)), 0, 0, w, h);
        // кольцо граней
        const n = 32;
        for (let i = 0; i < n; i++) { const a0 = i / n * TAU, a1 = (i + 1) / n * TAU; c.beginPath(); c.arc(cx, cy, r + 8, a0, a1); c.arc(cx, cy, r - 8, a1, a0, true); c.closePath(); c.fillStyle = i % 2 ? 'rgba(160,190,230,0.16)' : 'rgba(120,150,200,0.1)'; c.fill(); }
        c.beginPath(); c.arc(cx, cy, r + 8, 0, TAU); st0(c, 'rgba(200,220,255,0.35)', 1.2); c.beginPath(); c.arc(cx, cy, r - 8, 0, TAU); st0(c, 'rgba(200,220,255,0.25)', 1);
        const za = o.zone * Math.PI;
        c.save(); c.shadowColor = o.col || '#a0e0ff'; c.shadowBlur = 14;
        c.beginPath(); c.arc(cx, cy, r + 8, st.zc - za, st.zc + za); c.arc(cx, cy, r - 8, st.zc + za, st.zc - za, true); c.closePath(); c.fillStyle = 'rgba(220,245,255,0.55)'; c.fill();
        c.beginPath(); c.arc(cx, cy, r + 8, st.zc - za * 0.35, st.zc + za * 0.35); c.arc(cx, cy, r - 8, st.zc + za * 0.35, st.zc - za * 0.35, true); c.closePath(); c.fillStyle = 'rgba(255,255,255,0.85)'; c.fill();
        c.restore();
        gemDraw(c, cx, cy, r * 0.5, o.col || '#a0e0ff', st.good, now);
        // резец: от края к камню
        const ex = cx + Math.cos(st.ang) * (r + 18), ey = cy + Math.sin(st.ang) * (r + 18), tx = cx + Math.cos(st.ang) * (r - 6), ty = cy + Math.sin(st.ang) * (r - 6);
        ln(c, ex + Math.cos(st.ang) * 26, ey + Math.sin(st.ang) * 26, ex, ey, WOOD, 7);
        ln(c, ex, ey, tx, ty, '#d8dce4', 2.6);
        if (fresh && fresh.good) burst(ss, 16, cx + Math.cos(st.ang) * r, cy + Math.sin(st.ang) * r, ['#ffffff', '#c0f0ff', o.col || '#a0e0ff'], 160, 0, 3, 0.6);
      } else if (sc === 'runes') {
        // плиты: вспыхивают по очереди, потом гаснут — повтори
        c.fillStyle = lg(c, 0, 0, 0, h, [[0, '#2a3a2e'], [1, '#141c16']]); c.fillRect(0, 0, w, h);
        c.drawImage(cached('runes', w, h, k, (cc, R) => { rocks(cc, 0, 0, w, h, R, ['#3a4038', '#30362e', '#444a40'], 40); cc.fillStyle = 'rgba(0,0,0,0.3)'; cc.fillRect(0, 0, w, h); }), 0, 0, w, h);
        const n = st.seq.length, gap = w / (n + 1), s = clamp(Math.min(gap * 0.9, h * 0.6), 30, 90);
        const RK = o.runes || ['fire', 'water', 'bolt', 'moon'], AR = ['up', 'right', 'down', 'left'];
        st.seq.forEach((kk, i) => {
          const showNow = st.show && now - st.showT > 300 + i * 520, kind = RK[AR.indexOf(kk)];
          const visible = showNow || i < st.i;
          at(c, gap * (i + 1), h / 2, s, 0, (cc) => rune(cc, visible ? kind : null, i < st.i ? '#8ce08a' : RUNE_COL[kind] || '#c0b0ff', visible, showNow && !(i < st.i) ? clamp((now - st.showT - 300 - i * 520) / 300, 0, 1) : 1));
        });
      }
      parts(c, ss, dt);
      // рамка
      c.restore();
      ctx.save(); rrect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 6, null, 2, 'rgba(10,6,4,0.9)'); rrect(ctx, x + 2, y + 2, w - 4, h - 4, 5, null, 1, 'rgba(232,200,120,0.35)'); ctx.restore();
      return true;
    },
  };
})(window.EOF);
