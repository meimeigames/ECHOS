'use strict';
// Мини-игры в 3D: каждое дело — на весь экран, в своём месте и в перспективе.
// Механика та же (UI.minigame: бегунок, удержание, ритм, знаки, круг), меняется только вид:
//   рубка      — бревно на чурбаках посреди поляны, топор ходит над ним, щепа летит;
//   кирка      — штольня с фонарём, по стене тянется жила, искры и крошка;
//   травы      — луг, сорвать нужный стебель серпом;  грядка — лопата над рыхлой землёй;
//   стройка    — брус на козлах, молот над гвоздём;  взлом — замок вблизи, штифты встают по одному;
//   кузня, верстак — наковальня с раскалённым слитком, доска с разметкой (когда станция — списком);
//   рыбалка    — закатное озеро с мостков: поплавок, рыба под водой, круги по воде;
//   зелья, сковорода, вертел, печь, коптильня — огонь живой: держишь — разгорается;
//   посев, жатва, котелок, станок — метки едут к тебе по дорожке в перспективе;
//   рунный камень — ночной круг камней, руны вспыхивают на плитах;  ювелир — камень на шпинделе.
// Сбоку — понятная шкала (для «держи»), снизу — попадания и промахи. UI.MG3_OFF = true — старый вид.
(function (E) {
  const UI = E.UI;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k;
  const hex = (c) => { c = String(c).replace('#', ''); if (c.length === 3) c = c.split('').map((v) => v + v).join(''); return [parseInt(c.slice(0, 2), 16) || 0, parseInt(c.slice(2, 4), 16) || 0, parseInt(c.slice(4, 6), 16) || 0]; };
  const tone = (col, k) => { if (col[0] !== '#') return col; const v = hex(col); return 'rgb(' + v.map((x) => Math.round(k >= 0 ? x + (255 - x) * k : x * (1 + k))).join(',') + ')'; };
  const rgba = (col, a) => 'rgba(' + hex(col).join(',') + ',' + a + ')';
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const LIGHT = norm([-0.45, 0.85, 0.55]);
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ---------- камера и рисование ----------
  let c = null, C = null, W = 0, H = 0;
  function camera(eye, tg, fk) {
    const fw = norm(sub(tg, eye)), rt = norm(cross(fw, [0, 1, 0])), up = cross(rt, fw), f = H * (fk || 1.1), cx = W / 2, cy = H / 2;
    return { eye, f, fw, P(x, y, z) { const d = [x - eye[0], y - eye[1], z - eye[2]], zz = Math.max(0.05, dot(d, fw)); return [cx + dot(d, rt) * f / zz, cy - dot(d, up) * f / zz, zz]; } };
  }
  const P = (x, y, z) => C.P(x, y, z);
  const sc = (p) => C.f / p[2]; // пикселей на единицу мира на глубине точки
  function path(pts) { c.beginPath(); pts.forEach((q, i) => { const p = P(q[0], q[1], q[2]); if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.closePath(); }
  function fillP(pts, fill, stroke, lw) { path(pts); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.lineWidth = lw || 1; c.strokeStyle = stroke; c.stroke(); } }
  function shadeOf(col, n) { const k = 0.3 + 0.7 * Math.max(0, dot(n, LIGHT)); return tone(col, (k - 0.62) * 1.25); }
  function box(x0, y0, z0, x1, y1, z1, col, o) {
    o = o || {};
    const e = C.eye, F = [
      [e[2] > z1, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1]],
      [e[2] < z0, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [0, 0, -1]],
      [e[0] < x0, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0]],
      [e[0] > x1, [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [1, 0, 0]],
      [e[1] > y1, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0]],
    ];
    for (const [vis, pts, n] of F) if (vis) fillP(pts, n[1] && o.top ? o.top : n[2] > 0 && o.front ? o.front : shadeOf(col, n), o.line || shadeOf(col, n), o.line ? 1 : 0.6);
  }
  // цилиндр вдоль оси: полосами, каждая — своим светом; торцы — если видны
  function cyl(axis, t0, t1, u, v, r, col, o) {
    o = o || {};
    const n = o.n || 20, e = C.eye;
    const pt = (t, a) => (axis === 'y' ? [u + Math.cos(a) * r, t, v + Math.sin(a) * r] : axis === 'x' ? [t, u + Math.cos(a) * r, v + Math.sin(a) * r] : [u + Math.cos(a) * r, v + Math.sin(a) * r, t]);
    const nr = (a) => (axis === 'y' ? [Math.cos(a), 0, Math.sin(a)] : axis === 'x' ? [0, Math.cos(a), Math.sin(a)] : [Math.cos(a), Math.sin(a), 0]);
    for (let i = 0; i < n; i++) {
      const a0 = i / n * TAU, a1 = (i + 1) / n * TAU, am = (a0 + a1) / 2, nn = nr(am), pm = pt((t0 + t1) / 2, am);
      if (dot(nn, sub(e, pm)) <= 0) continue;
      const fill = shadeOf(col, nn);
      fillP([pt(t0, a0), pt(t0, a1), pt(t1, a1), pt(t1, a0)], fill, fill, 0.8);
    }
    for (const [t, s] of [[t0, -1], [t1, 1]]) {
      const cn = axis === 'y' ? [0, s, 0] : axis === 'x' ? [s, 0, 0] : [0, 0, s], cp = pt(t, 0).map((x, i) => (i === (axis === 'x' ? 0 : axis === 'y' ? 1 : 2) ? x : (i === (axis === 'x' ? 1 : 0) ? u : v)));
      if (dot(cn, sub(e, cp)) <= 0) continue;
      const pts = []; for (let i = 0; i < n; i++) pts.push(pt(t, i / n * TAU));
      fillP(pts, o.cap ? (typeof o.cap === 'function' ? null : o.cap) : shadeOf(col, cn), 'rgba(0,0,0,0.35)', 1);
      if (typeof o.cap === 'function') o.cap(t, s);
    }
  }
  function disc(x, y, z, r, fill, stroke, lw, n) { n = n || 32; const pts = []; for (let i = 0; i < n; i++) { const a = i / n * TAU; pts.push([x + Math.cos(a) * r, y, z + Math.sin(a) * r]); } fillP(pts, fill, stroke, lw); }
  function ring3(axis, x, y, z, r, fill, stroke, lw) { const pts = []; for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; pts.push(axis === 'x' ? [x, y + Math.cos(a) * r, z + Math.sin(a) * r] : [x + Math.cos(a) * r, y + Math.sin(a) * r, z]); } fillP(pts, fill, stroke, lw); }
  function sphere(x, y, z, r, col, a) {
    const p = P(x, y, z), R = r * sc(p);
    const g = c.createRadialGradient(p[0] - R * 0.35, p[1] - R * 0.4, R * 0.1, p[0], p[1], R);
    g.addColorStop(0, tone(col, 0.5)); g.addColorStop(0.55, col); g.addColorStop(1, tone(col, -0.55));
    c.globalAlpha = a == null ? 1 : a; c.fillStyle = g; c.beginPath(); c.arc(p[0], p[1], Math.max(0.5, R), 0, TAU); c.fill(); c.globalAlpha = 1;
  }
  // плоский камень: эллипс на земле с объёмом
  function stone(x, y, z, r, col) { const p = P(x, y, z), R = r * sc(p); const g = c.createRadialGradient(p[0] - R * 0.3, p[1] - R * 0.35, R * 0.1, p[0], p[1], R); g.addColorStop(0, tone(col, 0.3)); g.addColorStop(1, tone(col, -0.5)); c.fillStyle = g; c.beginPath(); c.ellipse(p[0], p[1] - R * 0.25, R, R * 0.55, 0, 0, TAU); c.fill(); c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 1; c.stroke(); }
  // цветок: лепестки вокруг жёлтой середины, в экранной плоскости
  function flower(x, y, z, r, col) { const p = P(x, y, z), R = r * sc(p); c.fillStyle = col; c.strokeStyle = 'rgba(40,20,50,0.35)'; c.lineWidth = 1; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU - 1.57; c.beginPath(); c.ellipse(p[0] + Math.cos(a) * R * 0.6, p[1] + Math.sin(a) * R * 0.45, R * 0.48, R * 0.32, a, 0, TAU); c.fill(); c.stroke(); } c.fillStyle = '#f0c030'; c.beginPath(); c.arc(p[0], p[1], R * 0.3, 0, TAU); c.fill(); }
  function line3(a, b, col, w) { const p = P(a[0], a[1], a[2]), q = P(b[0], b[1], b[2]); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.lineWidth = Math.max(1, w * (sc(p) + sc(q)) / 2); c.strokeStyle = col; c.lineCap = 'round'; c.stroke(); }
  function glowAt(sx, sy, r, col, a) { c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(sx, sy, 0, sx, sy, Math.max(1, r)); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(sx - r, sy - r, r * 2, r * 2); c.restore(); }
  function glow3(x, y, z, r, col, a) { const p = P(x, y, z); glowAt(p[0], p[1], r * sc(p), col, a); }
  // живой огонь: три языка, мерцают
  function flame(x, y, z, s, now, seed, k) {
    const p = P(x, y, z), S = s * sc(p) * (0.5 + 0.7 * (k == null ? 1 : k));
    glowAt(p[0], p[1] - S * 0.4, S * 2.6, '#ff8a30', 0.35 + 0.25 * (k || 1));
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const [col, m] of [['#c03010', 1], ['#ff7a20', 0.78], ['#ffd060', 0.52], ['#fff6d0', 0.28]]) {
      for (let j = -1; j <= 1; j++) {
        const fl = Math.sin(now / 90 + seed * 3 + j * 1.7) * 0.18 + Math.sin(now / 47 + j + seed) * 0.08, hh = S * m * (1.1 - Math.abs(j) * 0.28) * (1 + fl), ww = S * m * 0.42, bx = p[0] + j * S * 0.28 * m;
        c.beginPath(); c.moveTo(bx - ww, p[1]); c.bezierCurveTo(bx - ww, p[1] - hh * 0.5, bx + fl * ww * 2, p[1] - hh * 0.7, bx + fl * ww * 3, p[1] - hh);
        c.bezierCurveTo(bx + ww * 0.4, p[1] - hh * 0.6, bx + ww, p[1] - hh * 0.4, bx + ww, p[1]); c.closePath();
        c.fillStyle = rgba(col, 0.55); c.fill();
      }
    }
    c.restore();
  }
  // нарисованный предмет из старых сцен — в точку мира, своего размера по глубине
  const LIB = () => (UI.MGS && UI.MGS.lib) || null;
  function sprite(kind, name, x, y, z, size, rot, extra) { const L = LIB(); if (!L || !L[kind][name]) return; const p = P(x, y, z); L.at(c, p[0], p[1], size * sc(p), rot || 0, (cc) => L[kind][name](cc, extra && extra.now, extra && extra.col)); }
  // ---------- окружение ----------
  function sky(top, mid, bot, hz) { const g = c.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, top); g.addColorStop(0.6, mid); g.addColorStop(1, bot); c.fillStyle = g; c.fillRect(0, 0, W, hz + 2); }
  const horizon = () => P(0, 0, -2000)[1];
  function groundFill(top, bot, hz) { const g = c.createLinearGradient(0, hz, 0, H); g.addColorStop(0, top); g.addColorStop(1, bot); c.fillStyle = g; c.fillRect(0, hz, W, H - hz); }
  function hills(zz, hgt, col, R, n) { const pts = []; for (let i = 0; i <= n; i++) { const x = -zz * 1.6 + (i / n) * zz * 3.2; pts.push([x, hgt * (0.4 + R() * 0.6), -zz]); } c.beginPath(); const a = P(pts[0][0], 0, -zz); c.moveTo(a[0], H); pts.forEach((q) => { const p = P(q[0], q[1], q[2]); c.lineTo(p[0], p[1]); }); const b = P(pts[n][0], 0, -zz); c.lineTo(b[0], H); c.closePath(); c.fillStyle = col; c.fill(); }
  function tree(x, z, h, col, R) {
    cyl('y', 0, h * 0.35, x, z, h * 0.05, '#5a3a20', { n: 8 });
    for (let k = 0; k < 4; k++) { const y0 = h * (0.25 + k * 0.17), w = h * (0.36 - k * 0.07), y1 = y0 + h * 0.34; const a = P(x - w, y0, z), b = P(x + w, y0, z), t = P(x + (R() - 0.5) * w * 0.2, y1, z); c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo((a[0] + t[0]) / 2 - 3, (a[1] + t[1]) / 2, t[0], t[1]); c.quadraticCurveTo((b[0] + t[0]) / 2 + 3, (b[1] + t[1]) / 2, b[0], b[1]); c.closePath(); const g = c.createLinearGradient(a[0], 0, b[0], 0); g.addColorStop(0, tone(col, 0.18)); g.addColorStop(1, tone(col, -0.4)); c.fillStyle = g; c.fill(); }
  }
  function tufts(n, x0, x1, z0, z1, cols, R, hgt) { const L = []; for (let i = 0; i < n; i++) L.push([lerp(x0, x1, R()), lerp(z0, z1, R())]); L.sort((a, b) => a[1] - b[1]); for (const [x, z] of L) { const p = P(x, 0, z), s = sc(p) * (hgt || 0.14); c.strokeStyle = cols[Math.floor(R() * cols.length)]; c.lineWidth = Math.max(1, s * 0.12); for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(p[0] + k * s * 0.12, p[1]); c.quadraticCurveTo(p[0] + k * s * 0.2, p[1] - s * 0.6, p[0] + k * s * 0.45, p[1] - s * (0.9 + R() * 0.4)); c.stroke(); } } }
  function stars(R, n, hz) { for (let i = 0; i < n; i++) { const x = R() * W, y = R() * hz * 0.9, r = R() * 1.4 + 0.3; c.fillStyle = 'rgba(255,250,230,' + (0.3 + R() * 0.7) + ')'; c.fillRect(x, y, r, r); } }
  function wallStones(x0, x1, y0, y1, z, cols, R, bw, bh) { for (let y = y0, r = 0; y < y1; y += bh, r++) for (let x = x0 - (r % 2 ? bw / 2 : 0); x < x1; x += bw) { const xa = Math.max(x0, x), xb = Math.min(x1, x + bw); if (xb <= xa) continue; fillP([[xa + 0.02, y + 0.02, z], [xb - 0.02, y + 0.02, z], [xb - 0.02, Math.min(y1, y + bh) - 0.02, z], [xa + 0.02, Math.min(y1, y + bh) - 0.02, z]], cols[Math.floor(R() * cols.length)], 'rgba(0,0,0,0.45)', 1); } }
  function vignette(a) { const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,' + (a == null ? 0.55 : a) + ')'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  // ---------- частицы ----------
  function burst(ss, n, at3, cols, spd, up, size, life, grav, shape) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = spd * (0.4 + Math.random() * 0.8); ss.parts.push({ p: at3.slice(), v: [Math.cos(a) * s, up * (0.5 + Math.random()), Math.sin(a) * s * 0.6 + 0.4 * s], col: cols[Math.floor(Math.random() * cols.length)], s: size * (0.6 + Math.random() * 0.8), life: life * (0.6 + Math.random() * 0.6), t: 0, g: grav == null ? 9 : grav, sh: shape || 0, rot: Math.random() * TAU }); } }
  function parts(ss, dt) {
    ss.parts = ss.parts.filter((q) => (q.t += dt) < q.life);
    for (const q of ss.parts) {
      q.v[1] -= q.g * dt; q.p[0] += q.v[0] * dt; q.p[1] += q.v[1] * dt; q.p[2] += q.v[2] * dt;
      if (q.g > 0 && q.p[1] < (q.floor || 0)) { q.p[1] = q.floor || 0; q.v[1] *= -0.3; q.v[0] *= 0.6; q.v[2] *= 0.6; }
      const p = P(q.p[0], q.p[1], q.p[2]), s = Math.max(1, q.s * sc(p)), a = clamp(1 - q.t / q.life, 0, 1);
      c.globalAlpha = q.sh === 2 ? a * 0.5 : a;
      if (q.sh === 1) { c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = q.col; c.fillRect(p[0] - s / 2, p[1] - s / 2, s, s); c.restore(); }
      else if (q.sh === 2) { c.fillStyle = q.col; c.beginPath(); c.arc(p[0], p[1], s * (1 + q.t / q.life), 0, TAU); c.fill(); }
      else { c.save(); c.translate(p[0], p[1]); c.rotate(q.rot + q.t * 6); c.fillStyle = q.col; c.fillRect(-s / 2, -s / 3, s, s * 0.66); c.restore(); }
    }
    c.globalAlpha = 1;
  }

  // ============================================================
  // Сцены «бегунок»: орудие ходит вдоль работы (x от -L до L), зона — светлая метка на ней
  // ============================================================
  const TIM = {
    chop: {
      cam: [[0.9, 2.7, 6.2], [0, 1.0, 0], 1.25], L: 2.6, y: 1.35, z: 0, tool: 'axe', chips: ['#e8c890', '#d0a868', '#f4dcb0', '#8a5a30'],
      env(R) {
        const hz = horizon(); sky('#5d8ec4', '#a8c8e0', '#e8e4c8', hz); hills(60, 7, '#8aa8a0', R, 9); hills(40, 5, '#6a8a78', R, 11);
        groundFill('#6a9a48', '#2e4e22', hz);
        for (let i = 0; i < 22; i++) { const x = -18 + R() * 36, z = -9 - R() * 14; tree(x, z, 3 + R() * 2.5, R() < 0.5 ? '#2e5a3a' : '#3a6a40', R); }
        tufts(160, -7, 7, -8, 3, ['#4a7a34', '#6a9a48', '#3a6028', '#8ab060'], R);
        for (const sx of [-2, 2]) cyl('y', 0, 0.9, sx, 0, 0.42, '#7a5030', { cap: '#c8a070' });
        cyl('x', -3.2, 3.2, 1.35, 0, 0.45, '#6a4224', { cap: (t) => { for (let k = 1; k <= 4; k++) ring3('x', t, 1.35, 0, 0.45 * k / 4.5, null, 'rgba(120,80,40,0.6)', 1); }, n: 22 });
        for (let i = 0; i < 26; i++) { const x = -3 + R() * 6, a = 0.6 + R() * 1.2; line3([x, 1.35 + Math.cos(a) * 0.45, Math.sin(a) * 0.45], [x + 0.2 + R() * 0.5, 1.35 + Math.cos(a) * 0.45, Math.sin(a) * 0.45], 'rgba(40,20,8,0.35)', 0.012); }
      },
      surf(a, b, pa, pb, now) {
        // светлая зарубка-метка, обнимает бревно сверху и спереди
        const band = (x0, x1, fill) => { const pts = []; for (let i = 0; i <= 8; i++) { const an = lerp(-0.2, 1.3, i / 8); pts.push([x0, 1.35 + Math.cos(an) * 0.462, Math.sin(an) * 0.462]); } for (let i = 8; i >= 0; i--) { const an = lerp(-0.2, 1.3, i / 8); pts.push([x1, 1.35 + Math.cos(an) * 0.462, Math.sin(an) * 0.462]); } fillP(pts, fill); };
        c.save(); c.shadowColor = '#ffe0a0'; c.shadowBlur = 14; band(a, b, 'rgba(255,225,160,' + (0.7 + 0.15 * Math.sin(now / 160)) + ')'); c.restore(); band(pa, pb, 'rgba(255,252,230,0.95)');
      },
      mark(x) { fillP([[x - 0.13, 1.81, 0.05], [x, 1.58, 0.3], [x + 0.13, 1.81, 0.05]], '#f0d8a8', '#3a2410', 1.2); fillP([[x - 0.1, 1.7, 0.36], [x, 1.5, 0.42], [x + 0.1, 1.7, 0.36]], '#c8a070', '#3a2410', 1); },
    },
    mine: {
      cam: [[0.4, 1.9, 4.6], [0, 1.5, -1], 1.2], L: 2.8, y: 1.6, z: -0.88, tool: 'pick', chips: ['#8a8278', '#b0a898', '#5a5450', '#e8c860'], sparks: true,
      env(R) {
        c.fillStyle = '#0c0a0a'; c.fillRect(0, 0, W, H);
        fillP([[-6, 0, -1], [6, 0, -1], [6, 4.2, -1], [-6, 4.2, -1]], '#3a332e');
        for (let i = 0; i < 90; i++) { const x = -5.8 + R() * 11.6, y = R() * 4, r = 0.15 + R() * 0.45, k = 5 + Math.floor(R() * 3), pts = []; for (let j = 0; j < k; j++) { const a = j / k * TAU; pts.push([x + Math.cos(a) * r * (0.7 + R() * 0.5), y + Math.sin(a) * r * (0.7 + R() * 0.5), -0.99]); } fillP(pts, ['#463e36', '#2e2824', '#504640', '#3e3630'][Math.floor(R() * 4)], 'rgba(0,0,0,0.5)', 1); }
        fillP([[-6, 0, -1], [6, 0, -1], [6, 0, 5], [-6, 0, 5]], '#2a2420');
        for (let i = 0; i < 18; i++) stone(-4 + R() * 8, 0, -0.6 + R() * 3, 0.08 + R() * 0.12, ['#5a5048', '#4a423a'][i % 2]);
        for (const sx of [-3.2, 3.2]) { box(sx - 0.18, 0, -0.9, sx + 0.18, 3.6, -0.55, '#6a4a28'); }
        box(-3.4, 3.4, -0.95, 3.4, 3.75, -0.55, '#5a3e22');
        // фонарь
        line3([-2.6, 3.4, -0.7], [-2.6, 2.9, -0.7], '#2a2420', 0.02); box(-2.75, 2.5, -0.82, -2.45, 2.9, -0.58, '#3a3028', { line: '#1a1410' });
        glow3(-2.6, 2.7, -0.7, 2.6, '#ffb050', 0.55); glow3(-2.6, 2.7, -0.7, 0.4, '#fff0c0', 0.9);
        vignette(0.75);
      },
      surf(a, b, pa, pb, now) {
        const y = 1.6, z = -0.97, pts = [], seg = 9;
        for (let i = 0; i <= seg; i++) { const x = lerp(a, b, i / seg); pts.push([x, y + (i % 2 ? 0.1 : -0.08), z]); }
        for (let i = seg; i >= 0; i--) { const x = lerp(a, b, i / seg); pts.push([x, y + (i % 2 ? -0.02 : -0.2), z]); }
        c.save(); c.shadowColor = '#ffd060'; c.shadowBlur = 18; fillP(pts, 'rgba(240,200,90,' + (0.75 + 0.2 * Math.sin(now / 200)) + ')', '#6a4a10', 1); c.restore();
        fillP([[pa, y + 0.05, z], [pb, y + 0.05, z], [pb, y - 0.12, z], [pa, y - 0.12, z]], 'rgba(255,250,210,0.9)');
      },
      mark(x) { const pts = []; for (let j = 0; j < 7; j++) { const a = j / 7 * TAU; pts.push([x + Math.cos(a) * 0.18, 1.6 + Math.sin(a) * 0.14, -0.96]); } fillP(pts, '#141010', '#000', 1); },
    },
    herb: {
      cam: [[0, 2.2, 4.4], [0, 0.4, -0.3], 1.2], L: 2.6, y: 0.75, z: 0, tool: 'trowel', chips: ['#6ab048', '#9ae070', '#4a8a2a', '#5a3a20'],
      env(R) {
        const hz = horizon(); sky('#7ab0e0', '#c8e0f0', '#f4f0d8', hz); hills(50, 6, '#9ab890', R, 8); groundFill('#78a850', '#3a5a28', hz);
        for (let i = 0; i < 14; i++) tree(-20 + R() * 40, -14 - R() * 10, 3 + R() * 2, '#3e6a44', R);
        tufts(220, -6, 6, -7, 3, ['#5a8a3a', '#7aaa50', '#4a7a30', '#a0c070'], R, 0.18);
        for (let i = 0; i < 40; i++) { const x = -5 + R() * 10, z = -6 + R() * 8, p = P(x, 0.15, z), s = sc(p) * 0.05; c.fillStyle = ['#f0f0f0', '#f0d040', '#d080e0', '#ff9090'][i % 4]; c.beginPath(); c.arc(p[0], p[1], Math.max(1, s), 0, TAU); c.fill(); }
        for (let i = 0; i < 11; i++) { const x = -2.6 + i * 0.52; for (let k = 0; k < 5; k++) { const a = (k - 2) * 0.35; line3([x, 0, 0], [x + Math.sin(a) * 0.3, 0.55 + Math.cos(a) * 0.2, Math.cos(a) * 0.05], '#4a8a30', 0.025); } flower(x, 0.62, 0, 0.11, ['#e8d8f8', '#f0b8d0', '#c8b8f0'][i % 3]); }
      },
      surf(a, b, pa, pb) { fillP([[a, 0.01, -0.3], [b, 0.01, -0.3], [b, 0.01, 0.3], [a, 0.01, 0.3]], 'rgba(200,255,170,0.45)', 'rgba(255,255,220,0.8)', 1.4); const m = (a + b) / 2; for (let k = 0; k < 7; k++) { const an = (k - 3) * 0.28; line3([m, 0, 0], [m + Math.sin(an) * 0.4, 0.9 + Math.cos(an) * 0.2, 0.05], '#7ad050', 0.035); } flower(m, 1.0, 0.05, 0.2, '#fff4fc'); glow3(m, 0.6, 0, 1, '#c8ffa0', 0.4); fillP([[pa, 0.015, -0.2], [pb, 0.015, -0.2], [pb, 0.015, 0.2], [pa, 0.015, 0.2]], 'rgba(255,255,230,0.6)'); },
      mark(x) { disc(x, 0.01, 0, 0.16, '#4a2e18', 'rgba(0,0,0,0.5)', 1, 10); },
    },
    till: {
      cam: [[0.6, 2.8, 4.6], [0, 0.2, -0.2], 1.2], L: 2.8, y: 0.3, z: 0, tool: 'shovel', chips: ['#6a4a2a', '#8a6a40', '#4a3018', '#3a2410'],
      env(R) {
        const hz = horizon(); sky('#80a8d0', '#c8d8e0', '#f0e8d0', hz); hills(55, 6, '#98a888', R, 8); groundFill('#7aa050', '#3e5a2a', hz);
        for (let i = 0; i < 8; i++) { const x = -12 + i * 3.4; box(x, 0, -7, x + 0.12, 1.1, -6.9, '#8a6a40'); } box(-12, 0.7, -7, 14, 0.8, -6.9, '#9a7a48'); box(-12, 0.3, -7, 14, 0.4, -6.9, '#9a7a48');
        tufts(120, -7, 7, -6, 3, ['#5a8a3a', '#7aaa50', '#4a7a30'], R);
        box(-3.4, 0, -0.7, 3.4, 0.25, 0.7, '#5a3a1e', { top: '#6a4a28' });
        for (let i = 0; i < 40; i++) stone(-3.2 + R() * 6.4, 0.25, -0.6 + R() * 1.2, 0.035 + R() * 0.04, ['#4a3018', '#7a5a34'][i % 2]);
        for (let k = 0; k < 5; k++) { const x = -3 + k * 1.5; for (const s of [-1, 1]) line3([x, 0.25, 0], [x + s * 0.2, 0.55, 0.05], '#5aa040', 0.03); }
      },
      surf(a, b, pa, pb) { fillP([[a, 0.26, -0.55], [b, 0.26, -0.55], [b, 0.26, 0.55], [a, 0.26, 0.55]], 'rgba(140,100,60,0.95)', 'rgba(255,230,180,0.7)', 1.4); for (let i = 0; i < 14; i++) stone(lerp(a, b, (i * 37 % 14) / 14), 0.26, -0.45 + (i * 53 % 10) / 10, 0.05, '#a07a50'); fillP([[pa, 0.27, -0.4], [pb, 0.27, -0.4], [pb, 0.27, 0.4], [pa, 0.27, 0.4]], 'rgba(255,240,200,0.45)'); },
      mark(x) { fillP([[x - 0.2, 0.26, -0.3], [x + 0.2, 0.26, -0.3], [x + 0.25, 0.26, 0.35], [x - 0.25, 0.26, 0.35]], '#2a1a0c', 'rgba(0,0,0,0.6)', 1); },
    },
    build: {
      cam: [[0.8, 2.6, 4.4], [0, 1, 0], 1.25], L: 2.6, y: 1.25, z: 0.05, tool: 'hammer', chips: ['#e8c890', '#d0a868', '#c8ccd4'], sparks: true,
      env(R) {
        const hz = horizon(); sky('#88b0d8', '#d0dce8', '#f0e8d8', hz); hills(55, 7, '#90a8a0', R, 8); groundFill('#8a9a60', '#4a5030', hz);
        // недостроенный сруб позади
        for (let k = 0; k < 6; k++) cyl('x', -4, 2, 0.2 + k * 0.42, -5, 0.21, '#8a6038', { n: 10 });
        for (let k = 0; k < 5; k++) { box(-4 + k * 1.5, 0, -5.4, -3.85 + k * 1.5, 3.4, -5.2, '#7a5430'); }
        tufts(90, -6, 6, -4, 3, ['#6a8a3a', '#8aaa50'], R);
        for (const sx of [-2.2, 2.2]) { box(sx - 0.08, 0, -0.3, sx + 0.08, 1.05, -0.2, '#6a4a28'); box(sx - 0.08, 0, 0.3, sx + 0.08, 1.05, 0.4, '#6a4a28'); box(sx - 0.1, 0.95, -0.35, sx + 0.1, 1.05, 0.45, '#7a5430'); }
        box(-3.2, 1.05, -0.3, 3.2, 1.25, 0.4, '#b08050', { top: '#c89a68' });
        for (let i = 0; i < 18; i++) { const x = -3 + R() * 6; line3([x, 1.252, -0.25], [x + 0.6 + R(), 1.252, -0.25 + R() * 0.6], 'rgba(90,50,20,0.35)', 0.008); }
      },
      surf(a, b, pa, pb, now) { fillP([[a, 1.252, -0.25], [b, 1.252, -0.25], [b, 1.252, 0.35], [a, 1.252, 0.35]], 'rgba(255,230,170,0.35)', 'rgba(255,240,200,0.6)', 1); const m = (a + b) / 2; cyl('y', 1.25, 1.55, m, 0.05, 0.025, '#a0a8b4', { n: 8 }); disc(m, 1.55, 0.05, 0.07, '#d0d4dc', '#3a3a40', 1, 12); glow3(m, 1.5, 0.05, 0.6, '#fff0c0', 0.35 + 0.15 * Math.sin(now / 180)); fillP([[pa, 1.253, -0.1], [pb, 1.253, -0.1], [pb, 1.253, 0.2], [pa, 1.253, 0.2]], 'rgba(255,250,220,0.5)'); },
      mark(x) { disc(x, 1.256, 0.05, 0.06, '#8a9098', '#2a2a30', 1, 10); },
    },
    lock: {
      cam: [[0, 0.5, 5.6], [0, 0.05, 0], 1.25], L: 1.8, y: -0.35, z: 0.35, tool: null, chips: ['#ffe080', '#fff0c0'], sparks: true, lock: true,
      env(R) {
        c.fillStyle = '#1a120c'; c.fillRect(0, 0, W, H);
        for (let i = 0; i < 9; i++) { const x = -4.5 + i; fillP([[x, -3, -0.5], [x + 0.98, -3, -0.5], [x + 0.98, 3, -0.5], [x, 3, -0.5]], ['#4a2e18', '#563620', '#3e2614'][i % 3], 'rgba(0,0,0,0.6)', 1); for (let k = 0; k < 7; k++) { const y = -3 + R() * 6; line3([x + 0.1, y, -0.49], [x + 0.9, y + (R() - 0.5) * 0.3, -0.49], 'rgba(20,10,4,0.35)', 0.01); } }
        box(-2.4, -1.3, -0.45, 2.4, 1.3, 0.2, '#8a7448', { line: '#2a2010' });
        for (const [x, y] of [[-2.1, 1.0], [2.1, 1.0], [-2.1, -1.0], [2.1, -1.0]]) sphere(x, y, 0.22, 0.08, '#c8b070');
        // корпус цилиндра с прорезью
        cyl('x', -2, 2, -0.1, 0.25, 0.55, '#b8963c', { n: 28 });
        vignette(0.7);
      },
      surf(a, b, pa, pb, now, st, o) {
        const n = o.need, gap = 3.6 / (n + 1);
        for (let i = 0; i < n; i++) { const x = -1.8 + gap * (i + 1), set = i < st.good; box(x - 0.12, set ? 0.42 : 0.05, 0.62, x + 0.12, set ? 0.95 : 0.58, 0.82, set ? '#f0c850' : '#8a8a90', { line: '#20180c' }); if (set) glow3(x, 0.7, 0.8, 0.5, '#ffe080', 0.35); }
        fillP([[a, -0.42, 0.82], [b, -0.42, 0.82], [b, -0.25, 0.82], [a, -0.25, 0.82]], 'rgba(255,230,140,' + (0.55 + 0.25 * Math.sin(now / 160)) + ')', '#ffe8a0', 1);
        fillP([[pa, -0.4, 0.83], [pb, -0.4, 0.83], [pb, -0.27, 0.83], [pa, -0.27, 0.83]], 'rgba(255,255,240,0.9)');
      },
      runner(x, kk) {
        line3([-3.2, -0.6, 0.85], [x - 0.05, -0.35 + kk * 0.06, 0.85], '#d8dce4', 0.04); line3([x - 0.05, -0.35 + kk * 0.06, 0.85], [x + 0.1, -0.2 + kk * 0.1, 0.85], '#f0f4fa', 0.035);
        box(-3.4, -0.75, 0.8, -2.6, -0.45, 0.9, '#3a3a40');
        line3([-2.4, -0.9, 0.85], [-1.6, -0.9, 0.85], '#9aa0aa', 0.05); line3([-1.6, -0.9, 0.85], [-1.6, -0.7, 0.85], '#9aa0aa', 0.05);
      },
      mark() {},
    },
    forge: {
      cam: [[0.6, 2.4, 3.8], [0, 1.05, 0], 1.25], L: 1.5, y: 1.25, z: 0.05, tool: 'hammer', chips: ['#ffd060', '#ff9030', '#fff0b0'], sparks: true, hot: true,
      env(R) {
        c.fillStyle = '#140c08'; c.fillRect(0, 0, W, H);
        wallStones(-6, 6, 0, 4.5, -2.5, ['#3a2a22', '#46342a', '#30241c'], R, 0.9, 0.45);
        box(-1.2, 0, -2.4, 1.2, 1.4, -1.6, '#4a3a30'); glow3(0, 1.1, -1.9, 2.2, '#ff7020', 0.55);
        fillP([[-0.9, 1.4, -1.6], [0.9, 1.4, -1.6], [0.6, 1.0, -1.6], [-0.6, 1.0, -1.6]], '#ff8a30');
        fillP([[-6, 0, -2.5], [6, 0, -2.5], [6, 0, 5], [-6, 0, 5]], '#1e1610');
        box(-0.5, 0, -0.35, 0.5, 0.75, 0.35, '#2a2a30'); box(-0.85, 0.75, -0.25, 0.85, 0.9, 0.3, '#3a3a42'); box(-1.7, 0.9, -0.3, 1.7, 1.12, 0.35, '#4a4a54', { top: '#6a6a74' });
        fillP([[1.7, 0.9, -0.3], [2.4, 1.05, 0], [1.7, 1.12, 0.35]], '#3e3e48', '#1a1a20', 1);
        vignette(0.6);
      },
      surf(a, b, pa, pb, now) {
        box(-1.5, 1.12, -0.12, 1.5, 1.25, 0.22, '#ff7a20', { top: '#ff9a40' }); glow3(0, 1.2, 0.05, 1.6, '#ff8030', 0.35);
        c.save(); c.shadowColor = '#fff0a0'; c.shadowBlur = 20; fillP([[a, 1.252, -0.1], [b, 1.252, -0.1], [b, 1.252, 0.2], [a, 1.252, 0.2]], 'rgba(255,230,120,' + (0.8 + 0.15 * Math.sin(now / 120)) + ')'); c.restore();
        fillP([[pa, 1.254, -0.05], [pb, 1.254, -0.05], [pb, 1.254, 0.15], [pa, 1.254, 0.15]], 'rgba(255,255,230,0.95)');
      },
      mark(x) { fillP([[x - 0.06, 1.253, -0.1], [x + 0.06, 1.253, -0.1], [x + 0.06, 1.253, 0.2], [x - 0.06, 1.253, 0.2]], 'rgba(120,30,8,0.6)'); },
    },
    saw: {
      cam: [[0.6, 2.6, 3.8], [0, 1, 0], 1.25], L: 2, y: 1.12, z: 0.05, tool: 'saw', chips: ['#f0d8a0', '#e0c080', '#c8a060'],
      env(R) {
        c.fillStyle = '#20160e'; c.fillRect(0, 0, W, H);
        for (let i = 0; i < 14; i++) { const x = -7 + i; fillP([[x, 0, -2.5], [x + 0.98, 0, -2.5], [x + 0.98, 4.5, -2.5], [x, 4.5, -2.5]], ['#5a3e24', '#4e3420', '#644428'][i % 3], 'rgba(0,0,0,0.5)', 1); }
        for (const [x, y] of [[-3, 2.8], [-2.4, 2.9], [2.6, 2.7]]) { line3([x, y, -2.45], [x, y - 0.8, -2.45], '#8a8a90', 0.04); }
        fillP([[-7, 0, -2.5], [7, 0, -2.5], [7, 0, 5], [-7, 0, 5]], '#3a2a1a');
        for (const sx of [-2, 2]) for (const sz of [-0.5, 0.5]) box(sx - 0.1, 0, sz - 0.1, sx + 0.1, 0.9, sz + 0.1, '#5a3a20');
        box(-2.6, 0.9, -0.7, 2.6, 1.0, 0.7, '#7a5430', { top: '#8a6038' });
        box(-2.2, 1.0, -0.2, 2.2, 1.12, 0.3, '#d8b078', { top: '#e8c890' });
        glow3(-3, 3.5, 0, 4, '#ffe0a0', 0.2);
      },
      surf(a, b, pa, pb) { line3([-2.2, 1.122, 0.05], [2.2, 1.122, 0.05], 'rgba(40,30,20,0.6)', 0.008); fillP([[a, 1.122, -0.1], [b, 1.122, -0.1], [b, 1.122, 0.2], [a, 1.122, 0.2]], 'rgba(255,240,190,0.6)', '#5a3a1a', 1); fillP([[pa, 1.123, -0.05], [pb, 1.123, -0.05], [pb, 1.123, 0.15], [pa, 1.123, 0.15]], 'rgba(255,255,235,0.9)'); },
      mark(x) { fillP([[x - 0.015, 1.123, -0.2], [x + 0.015, 1.123, -0.2], [x + 0.015, 1.123, 0.3], [x - 0.015, 1.123, 0.3]], '#2a1808'); },
    },
  };

  // ============================================================
  // «Держи»: живой огонь или вода, справа — шкала с окошком и меткой
  // ============================================================
  const HOLD = {
    fish: {
      cam: [[0, 1.6, 4], [0, 0.2, -4], 1.2], thing: 'fish', meter: ['#3a8ac8', '#a0e0ff'], label: 'Леска',
      env(R) {
        const hz = horizon(); sky('#2a2050', '#c86a50', '#f8c070', hz);
        const sp = P(-3, 3, -60); glowAt(sp[0], sp[1], H * 0.35, '#ffb060', 0.5); c.fillStyle = '#fff0c0'; c.beginPath(); c.arc(sp[0], sp[1], H * 0.05, 0, TAU); c.fill();
        hills(70, 6, '#3a2a40', R, 10); for (let i = 0; i < 30; i++) tree(-40 + R() * 80, -40 - R() * 6, 3 + R() * 2, '#221a2a', R);
        const g = c.createLinearGradient(0, hz, 0, H); g.addColorStop(0, '#d08a68'); g.addColorStop(0.25, '#5a4a6a'); g.addColorStop(1, '#1a2a40'); c.fillStyle = g; c.fillRect(0, hz, W, H - hz);
        for (let i = 0; i < 60; i++) { const z = -2 - R() * 40, x = (R() - 0.5) * z * 1.2, p = P(x, 0, z), s = sc(p) * (0.3 + R() * 0.8); c.fillStyle = 'rgba(255,210,160,' + (0.15 + R() * 0.3) + ')'; c.fillRect(p[0] - s, p[1], s * 2, Math.max(1, s * 0.06)); }
        // мостки
        for (let i = 0; i < 6; i++) box(-1.2 + i * 0.4, 0.2, 1.2, -0.84 + i * 0.4, 0.3, 4, '#5a3a22', { top: '#6a4a2a' });
        for (const sx of [-1.25, 1.2]) cyl('y', -0.5, 0.45, sx, 1.4, 0.09, '#4a3020', { n: 8 });
      },
      anim(now, holding, st, o, ss) {
        const fx = lerp(-2.2, 2.2, st.fish), dip = st.inside ? 0.08 : 0.02 * Math.sin(now / 300);
        // рыба под водой
        c.save(); c.globalAlpha = 0.45; const p = P(fx, -0.25, -5.5), s = sc(p); c.fillStyle = '#0a1420'; c.beginPath(); c.ellipse(p[0], p[1], s * 0.45, s * 0.12, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(p[0] + s * 0.4, p[1]); c.lineTo(p[0] + s * 0.65, p[1] - s * 0.12); c.lineTo(p[0] + s * 0.65, p[1] + s * 0.12); c.fill(); c.restore();
        // круги
        if (!ss.rip || now - ss.ripT > (st.inside ? 500 : 1400)) { ss.rip = (ss.rip || []).concat([{ t: now, x: 0 }]).slice(-4); ss.ripT = now; }
        for (const r of ss.rip) { const k = (now - r.t) / 1600; if (k > 1) continue; const pts = []; for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; pts.push([Math.cos(a) * (0.1 + k * 0.9), 0, -5 + Math.sin(a) * (0.1 + k * 0.9)]); } fillP(pts, null, 'rgba(255,230,200,' + (0.5 * (1 - k)) + ')', 1.2); }
        // поплавок
        const fy = -dip; cyl('y', fy - 0.06, fy + 0.15, 0, -5, 0.09, '#f0f0f0', { n: 10 }); cyl('y', fy + 0.15, fy + 0.34, 0, -5, 0.09, '#e03020', { n: 10 }); cyl('y', fy + 0.34, fy + 0.5, 0, -5, 0.015, '#f0f0f0', { n: 6 });
        // удилище и леска
        const tip = [1.6, 2.2, 1.8], tp = P(tip[0], tip[1], tip[2]), fp = P(0, fy + 0.5, -5);
        c.strokeStyle = 'rgba(240,240,240,0.7)'; c.lineWidth = 1; c.beginPath(); c.moveTo(tp[0], tp[1]); c.quadraticCurveTo((tp[0] + fp[0]) / 2, Math.max(tp[1], fp[1]) + (holding ? 0 : 40), fp[0], fp[1]); c.stroke();
        line3([2.6, 0.6, 3.6], tip, '#6a4020', 0.05); line3([2.6, 0.6, 3.6], [2.3, 1.0, 3.2], '#2a1a10', 0.08);
        if (st.inside && Math.random() < 0.15) burst(ss, 2, [fx, 0, -5.5], ['rgba(220,240,255,0.9)'], 0.6, 1.5, 0.05, 0.6, 5, 1);
      },
    },
    brew: {
      cam: [[0, 2.4, 3.8], [0, 0.8, -0.5], 1.2], thing: 'bubble', meter: ['#6a3ab0', '#d8a0ff'], label: 'Варево',
      env(R) {
        c.fillStyle = '#120c14'; c.fillRect(0, 0, W, H);
        wallStones(-6, 6, 0, 5, -2.5, ['#2e2834', '#38303e', '#26202c'], R, 0.8, 0.4);
        for (const y of [2.2, 3.3]) { box(-4.5, y, -2.5, -1.5, y + 0.08, -2.1, '#5a3a22'); box(1.5, y, -2.5, 4.5, y + 0.08, -2.1, '#5a3a22'); for (let i = 0; i < 6; i++) { const x = (i < 3 ? -4.2 : 1.8) + (i % 3) * 0.95, col = ['#c04050', '#40a0c0', '#60c050', '#e0b040', '#a060d0', '#d07030'][(i + Math.floor(y)) % 6]; cyl('y', y + 0.08, y + 0.45, x, -2.3, 0.12, col, { n: 10 }); cyl('y', y + 0.45, y + 0.6, x, -2.3, 0.04, '#a08060', { n: 8 }); } }
        fillP([[-6, 0, -2.5], [6, 0, -2.5], [6, 0, 5], [-6, 0, 5]], '#1e1a20');
        for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; cyl('x', -0.6, 0.6, 0.1, Math.sin(a) * 0.2 - 0.3, 0.08, '#5a3a22', { n: 8 }); }
      },
      anim(now, holding, st, o, ss) {
        const heat = ss.heat = lerp(ss.heat || 0.4, holding ? 1 : 0.25, 0.05);
        for (let i = 0; i < 3; i++) flame(-0.3 + i * 0.3, 0.15, -0.1, 0.45, now, i, heat);
        cyl('y', 0.35, 1.2, 0, -0.3, 0.8, '#2a2a30', { n: 26 }); cyl('y', 1.2, 1.28, 0, -0.3, 0.88, '#3a3a42', { n: 26 });
        const col = o.col || '#a060e0'; disc(0, 1.18, -0.3, 0.76, col, tone(col, -0.5), 1.5);
        glow3(0, 1.2, -0.3, 1.2, col, 0.3 + (st.inside ? 0.2 : 0));
        if (Math.random() < (st.inside ? 0.6 : 0.2) + heat * 0.3) burst(ss, 1, [(Math.random() - 0.5) * 1.1, 1.2, -0.3 + (Math.random() - 0.5) * 0.8], [tone(col, 0.5), tone(col, 0.2)], 0.05, 1.2, 0.08, 0.7, -0.6, 2);
        if (Math.random() < 0.08) burst(ss, 1, [(Math.random() - 0.5) * 0.8, 1.3, -0.3], ['rgba(230,220,255,0.35)'], 0.1, 0.6, 0.18, 1.6, -0.3, 2);
      },
    },
    fry: {
      cam: [[0, 2.6, 3.4], [0, 0.6, -0.2], 1.25], thing: 'egg', meter: ['#c86a20', '#ffd080'], label: 'Жар',
      env(R) {
        c.fillStyle = '#160e0a'; c.fillRect(0, 0, W, H);
        wallStones(-6, 6, 0, 5, -2, ['#5a3a2a', '#6a4430', '#4a2e22'], R, 0.6, 0.3);
        for (let i = 0; i < 4; i++) { line3([-3 + i * 0.5, 3.2, -1.95], [-3 + i * 0.5, 2.6, -1.95], '#3a2a1a', 0.02); cyl('y', 2.2, 2.6, -3 + i * 0.5, -1.9, 0.12, ['#8a6040', '#c0c0c8'][i % 2], { n: 8 }); }
        box(-2.5, 0, -1.4, 2.5, 0.35, 1, '#4a3a32', { top: '#2a2420' });
        for (let i = 0; i < 30; i++) stone(-0.9 + R() * 1.8, 0.35, -0.6 + R() * 1, 0.06 + R() * 0.05, ['#3a1a10', '#5a2a14'][i % 2]);
      },
      anim(now, holding, st, o, ss) {
        const heat = ss.heat = lerp(ss.heat || 0.4, holding ? 1 : 0.25, 0.05);
        for (let i = 0; i < 4; i++) flame(-0.6 + i * 0.4, 0.38, -0.1, 0.3, now, i, heat);
        glow3(0, 0.4, 0, 1.6, '#ff6020', 0.25 + heat * 0.25);
        cyl('y', 0.75, 0.88, 0, -0.1, 0.85, '#2a2a30', { n: 28 }); disc(0, 0.885, -0.1, 0.78, '#1a1a1e');
        line3([0.8, 0.85, 0.1], [2.2, 0.95, 0.9], '#2a2a30', 0.08); line3([1.6, 0.9, 0.55], [2.2, 0.95, 0.9], '#5a3a20', 0.1);
        const R2 = rng(5); for (let i = 0; i < 6; i++) { const x = (R2() - 0.5) * 1, z = -0.1 + (R2() - 0.5) * 0.8, j = Math.sin(now / 80 + i) * 0.01 * heat; sphere(x, 0.93 + j, z, 0.13, ['#c87a3a', '#e0b060', '#a85030'][i % 3]); }
        if (Math.random() < heat * 0.6) burst(ss, 1, [(Math.random() - 0.5), 0.95, -0.1], ['#fff0c0', '#ffd080'], 0.5, 1.6, 0.025, 0.4, 6, 1);
        if (Math.random() < 0.07) burst(ss, 1, [(Math.random() - 0.5) * 0.8, 1, -0.1], ['rgba(230,230,230,0.3)'], 0.1, 0.6, 0.15, 1.4, -0.3, 2);
      },
    },
    roast: {
      cam: [[0, 1.9, 3.6], [0, 0.8, -0.3], 1.2], thing: 'meat', meter: ['#b84a20', '#ffc070'], label: 'Жар', spit: true,
      env(R) {
        const hz = horizon(); sky('#060814', '#141a34', '#2a2440', hz); stars(R, 160, hz); hills(60, 6, '#0e1018', R, 10);
        for (let i = 0; i < 26; i++) tree(-30 + R() * 60, -14 - R() * 16, 4 + R() * 3, '#0c1210', R);
        groundFill('#2a2418', '#120e08', hz);
        for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; stone(Math.cos(a) * 0.75, 0, -0.3 + Math.sin(a) * 0.5, 0.15, '#4a4640'); }
        for (const sx of [-1.3, 1.3]) { line3([sx, 0, -0.3], [sx, 1.25, -0.3], '#5a3a20', 0.06); line3([sx, 1.1, -0.3], [sx - 0.15, 1.35, -0.3], '#5a3a20', 0.05); line3([sx, 1.1, -0.3], [sx + 0.15, 1.35, -0.3], '#5a3a20', 0.05); }
      },
      anim(now, holding, st, o, ss) {
        const heat = ss.heat = lerp(ss.heat || 0.4, holding ? 1 : 0.25, 0.05);
        const p0 = P(0, 0.1, -0.3); glowAt(p0[0], p0[1], H * 0.6, '#ff7a30', 0.2 + heat * 0.15);
        for (let i = 0; i < 3; i++) cyl('x', -0.5, 0.5, 0.1, -0.3 + (i - 1) * 0.15, 0.06, '#3a2410', { n: 8 });
        for (let i = 0; i < 3; i++) flame(-0.25 + i * 0.25, 0.12, -0.25, 0.5, now, i + 3, heat);
        line3([-1.5, 1.15, -0.3], [1.6, 1.15, -0.3], '#8a8a90', 0.03);
        const a = now / 900, p = P(0, 1.15, -0.3), s = sc(p);
        c.save(); c.translate(p[0], p[1]); c.rotate(Math.sin(a) * 0.1); const g = c.createRadialGradient(-s * 0.1, -s * 0.1, 2, 0, 0, s * 0.4); g.addColorStop(0, '#e08a50'); g.addColorStop(0.6, '#a04a20'); g.addColorStop(1, '#4a1a08'); c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, s * 0.45, s * 0.28, 0, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(40,14,4,0.6)'; c.lineWidth = Math.max(1, s * 0.02); for (let i = -2; i <= 2; i++) { const xx = i * s * 0.14 + Math.sin(a * 2) * s * 0.07; c.beginPath(); c.moveTo(xx, -s * 0.24); c.lineTo(xx + s * 0.05, s * 0.24); c.stroke(); } c.restore();
        if (Math.random() < 0.3) burst(ss, 1, [(Math.random() - 0.5) * 0.4, 0.5, -0.3], ['#ffb050', '#ffe080'], 0.3, 2.5, 0.025, 1.2, 0.8, 1);
      },
    },
    oven: {
      cam: [[0, 1.6, 3.6], [0, 1.1, -0.5], 1.2], thing: 'loaf', meter: ['#c8682a', '#ffd890'], label: 'Жар',
      env(R) {
        c.fillStyle = '#1a100a'; c.fillRect(0, 0, W, H);
        wallStones(-6, 6, 0, 5, -1.6, ['#3a2a20', '#44322a', '#30221a'], R, 0.9, 0.45);
        box(-1.8, 0, -1.5, 1.8, 2.6, -0.6, '#8a4a30');
        wallStones(-1.8, 1.8, 0, 2.6, -0.6, ['#a05838', '#8a4a30', '#b06a44', '#7a3e28'], R, 0.42, 0.21);
        fillP([[-6, 0, -1.6], [6, 0, -1.6], [6, 0, 5], [-6, 0, 5]], '#2a1e16');
        for (let i = 0; i < 5; i++) cyl('x', -2.8, -2.1, 0.12 + i * 0.22, 0.3, 0.1, '#6a4424', { n: 8 });
      },
      anim(now, holding, st, o, ss) {
        const heat = ss.heat = lerp(ss.heat || 0.4, holding ? 1 : 0.25, 0.05);
        const pts = []; for (let i = 0; i <= 16; i++) { const a = Math.PI * i / 16; pts.push([Math.cos(a) * 0.75, 0.6 + Math.sin(a) * 0.75, -0.59]); } pts.push([-0.75, 0.6, -0.59]);
        const g0 = P(0, 0.8, -0.59); fillP(pts, '#200a04'); c.save(); path(pts); c.clip(); glowAt(g0[0], g0[1], H * 0.35, '#ff7a20', 0.5 + heat * 0.4); for (let i = 0; i < 4; i++) flame(-0.45 + i * 0.3, 0.62, -0.9, 0.35, now, i, heat); sprite('THINGS', 'loaf', 0, 0.85, -0.7, 0.75, 0, { now }); c.restore();
        fillP(pts, null, '#3a1a0c', 3);
        glow3(0, 0.9, -0.4, 2, '#ff8030', 0.15 + heat * 0.2);
      },
    },
    smoke: {
      cam: [[0, 1.8, 3.8], [0, 1.3, -0.5], 1.2], thing: 'smoked', meter: ['#8a7a6a', '#e0d0b0'], label: 'Дым',
      env(R) {
        c.fillStyle = '#140e0a'; c.fillRect(0, 0, W, H);
        for (let i = 0; i < 14; i++) { const x = -7 + i; fillP([[x, 0, -1.5], [x + 0.98, 0, -1.5], [x + 0.98, 4.5, -1.5], [x, 4.5, -1.5]], ['#3a2818', '#322214', '#40301c'][i % 3], 'rgba(0,0,0,0.5)', 1); }
        fillP([[-7, 0, -1.5], [7, 0, -1.5], [7, 0, 5], [-7, 0, 5]], '#1e1610');
        line3([-2.4, 2.6, -0.6], [2.4, 2.6, -0.6], '#5a3a20', 0.06);
        for (let i = 0; i < 7; i++) { const x = -1.8 + i * 0.6; line3([x, 2.6, -0.6], [x, 2.3, -0.6], '#8a7050', 0.012); sprite('THINGS', 'smoked', x, 1.85, -0.6, 0.7, 0, {}); }
        for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; stone(Math.cos(a) * 0.7, 0, -0.4 + Math.sin(a) * 0.4, 0.14, '#3e3a36'); }
      },
      anim(now, holding, st, o, ss) {
        const heat = ss.heat = lerp(ss.heat || 0.4, holding ? 1 : 0.25, 0.05);
        for (let i = 0; i < 12; i++) { const x = -0.5 + (i % 4) * 0.33, z = -0.5 + Math.floor(i / 4) * 0.2, p = P(x, 0.12, z), s = sc(p) * 0.07; glowAt(p[0], p[1], s * 3, '#ff6020', 0.3 + heat * 0.4 * (0.6 + 0.4 * Math.sin(now / 200 + i))); }
        if (Math.random() < 0.15 + heat * 0.5) burst(ss, 1, [(Math.random() - 0.5) * 0.8, 0.3, -0.4], ['rgba(190,180,170,0.45)', 'rgba(150,140,130,0.4)'], 0.2, 0.9, 0.3, 3.2, -0.25, 2);
      },
    },
  };

  // ============================================================
  // Ритм: дорожка уходит вдаль, метки едут к тебе, черта — у ног
  // ============================================================
  const LANE = { z0: -14, z1: 2.2, hit: 0.85 };
  const laneZ = (y) => lerp(LANE.z0, LANE.z1, y);
  const RHY = {
    sow: {
      cam: [[0, 2.3, 4.2], [0, 0, -4], 1.15], note: 'seed', y: 0, cols: ['#e8c868', '#a07830'],
      env(R) {
        const hz = horizon(); sky('#6a9ad0', '#b8d0e0', '#f0e8d0', hz); hills(60, 6, '#8aa080', R, 9); groundFill('#7a5a34', '#3a2614', hz);
        for (let k = -6; k <= 6; k++) { if (!k) continue; const p = P(k * 0.9, 0, -60), q = P(k * 0.9, 0, 3); c.strokeStyle = 'rgba(40,24,10,0.5)'; c.lineWidth = 3; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); c.strokeStyle = 'rgba(160,120,70,0.3)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(p[0] + 2, p[1]); c.lineTo(q[0] + 4, q[1]); c.stroke(); }
        for (let i = 0; i < 12; i++) { const z = -20 + i * 1.8; box(-6.2, 0, z, -6.1, 1, z + 0.1, '#8a6a40'); box(6.1, 0, z, 6.2, 1, z + 0.1, '#8a6a40'); }
      },
    },
    reap: {
      cam: [[0, 2.4, 4.2], [0, 0.2, -4], 1.15], note: 'ear', y: 0.1, cols: ['#e8d070', '#c0a040'],
      env(R) {
        const hz = horizon(); sky('#80a8d8', '#f0d8a8', '#f8e8c0', hz); hills(60, 5, '#c0a870', R, 9); groundFill('#c8a850', '#6a5020', hz);
        for (let i = 0; i < 700; i++) { const z = -30 + R() * 32, side = R() < 0.5 ? -1 : 1, x = side * (0.9 + R() * 8), p = P(x, 0, z), s = sc(p) * (0.6 + R() * 0.3); c.strokeStyle = ['#d8b850', '#e8c860', '#b89838'][i % 3]; c.lineWidth = Math.max(1, s * 0.03); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0] + s * 0.05, p[1] - s); c.stroke(); c.fillStyle = '#f0d070'; c.fillRect(p[0] + s * 0.03, p[1] - s * 1.12, Math.max(1, s * 0.06), Math.max(2, s * 0.18)); }
        fillP([[-0.9, 0.001, LANE.z0 - 20], [0.9, 0.001, LANE.z0 - 20], [0.9, 0.001, 3], [-0.9, 0.001, 3]], '#9a7a38');
        for (let i = 0; i < 120; i++) { const p = P(-0.85 + R() * 1.7, 0, -30 + R() * 33), s = sc(p) * 0.05; c.fillStyle = '#7a5a28'; c.fillRect(p[0], p[1], Math.max(1, s * 2), Math.max(1, s * 0.6)); }
      },
    },
    soup: {
      cam: [[0, 2.6, 4], [0, 0.6, -4], 1.15], note: 'veg', y: 0.9, cols: ['#e0b060', '#fff0c0'],
      env(R) {
        c.fillStyle = '#160e0a'; c.fillRect(0, 0, W, H);
        wallStones(-8, 8, 0, 6, -15, ['#4a3426', '#3e2a1e', '#56402e'], R, 1.2, 0.6);
        box(-1.6, 0, -15, 1.6, 0.9, 3, '#5a3a20', { top: '#7a5430' });
        for (let i = 0; i < 30; i++) { const z = -14 + R() * 16; line3([-1.5, 0.902, z], [1.5, 0.902, z + (R() - 0.5) * 0.2], 'rgba(40,20,8,0.35)', 0.01); }
        for (let i = 0; i < 10; i++) { const z = -14 + i * 1.6; cyl('y', 0.9, 1.25, -1.35, z, 0.12, ['#c0c0c8', '#8a6040', '#c87040'][i % 3], { n: 10 }); }
        glow3(3, 4, -8, 8, '#ffd090', 0.18);
      },
      front(now, st) {
        cyl('y', 0.9, 1.35, 0, 1.0, 0.75, '#2a2a30', { n: 26 }); cyl('y', 1.35, 1.41, 0, 1.0, 0.8, '#3a3a42', { n: 26 }); disc(0, 1.36, 1.0, 0.72, '#c88a40', '#5a3010', 1.5);
        for (let i = 0; i < 6; i++) sphere(Math.sin(now / 600 + i) * 0.4, 1.38, 1.0 + Math.cos(now / 600 + i * 2) * 0.3, 0.06, ['#e07a20', '#6aa040', '#f0e0b0'][i % 3]);
        if (Math.random() < 0.06) burst(st.s3, 1, [(Math.random() - 0.5) * 0.6, 1.45, 1.0], ['rgba(240,240,240,0.3)'], 0.1, 0.6, 0.15, 1.4, -0.3, 2);
      },
    },
    loom: {
      cam: [[0, 2.2, 4], [0, 0.6, -4], 1.15], note: 'shuttle', y: 0.6, cols: ['#f0e0c0', '#d8c0a0'],
      env(R) {
        c.fillStyle = '#1a120c'; c.fillRect(0, 0, W, H);
        for (let i = 0; i < 14; i++) { const x = -7 + i; fillP([[x, 0, -16], [x + 0.98, 0, -16], [x + 0.98, 5, -16], [x, 5, -16]], ['#4a3420', '#3e2a18', '#564028'][i % 3], 'rgba(0,0,0,0.5)', 1); }
        fillP([[-7, 0, -16], [7, 0, -16], [7, 0, 5], [-7, 0, 5]], '#2a1e14');
        for (const sx of [-1.4, 1.4]) { box(sx - 0.1, 0, -14, sx + 0.1, 1.6, -13.8, '#6a4424'); box(sx - 0.1, 0, 1.6, sx + 0.1, 1.2, 1.8, '#6a4424'); line3([sx, 0.6, -14], [sx, 0.6, 1.7], '#5a3a20', 0.08); }
        for (let k = 0; k < 16; k++) { const x = -1.2 + k * 0.16; line3([x, 0.62, -14], [x, 0.62, 1.7], 'rgba(240,230,210,0.45)', 0.008); }
        glow3(-3, 4, -6, 6, '#ffe0a0', 0.15);
      },
      front(now, st) { const n = st.good || 0; for (let r = 0; r < n * 3; r++) { const z = 1.6 - r * 0.07; fillP([[-1.2, 0.625, z], [1.2, 0.625, z], [1.2, 0.625, z - 0.06], [-1.2, 0.625, z - 0.06]], r % 2 ? '#b84040' : '#d8c8a8'); } },
    },
  };

  // ============================================================
  // Общий кадр
  // ============================================================
  const cacheBG = new Map();
  function bgCanvas(key, k, fn) {
    const id = key + '|' + W + '|' + H + '|' + k;
    let cv = cacheBG.get(id);
    if (cv) return cv;
    if (cacheBG.size > 12) cacheBG.clear();
    cv = document.createElement('canvas'); cv.width = Math.round(W * k); cv.height = Math.round(H * k);
    const g = cv.getContext('2d'), keep = c; g.scale(k, k); g.lineJoin = 'round'; g.lineCap = 'round';
    c = g; try { fn(rng(key.length * 977 + 13)); } finally { c = keep; }
    cacheBG.set(id, cv);
    return cv;
  }
  const FONT = (t) => t.family || 'serif';
  function txt(s, x, y, size, col, t, o) { o = o || {}; c.font = (o.w || '600') + ' ' + Math.round(size) + 'px ' + (o.serif ? 'Georgia, "Times New Roman", serif' : FONT(t)); c.textAlign = o.al || 'center'; c.textBaseline = 'middle'; c.save(); c.shadowColor = 'rgba(0,0,0,0.85)'; c.shadowBlur = size * 0.35; c.shadowOffsetY = 2; c.fillStyle = col; c.fillText(s, x, y); c.restore(); }
  function rr(x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function hud(t, o, st, now, holding, kind, spec) {
    const u = Math.max(12, Math.min(W, H * 1.6) / 70);
    // заголовок и подсказка
    const g = c.createLinearGradient(0, 0, 0, u * 6); g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, u * 6);
    txt(o.title, W / 2, u * 1.7, u * 1.7, '#f4dca0', t, { serif: true, w: '700' });
    txt(o.hint || '', W / 2, u * 3.5, u * 0.95, 'rgba(240,230,210,0.9)', t, {});
    // низ: попадания и промахи
    const gb = c.createLinearGradient(0, H - u * 6, 0, H); gb.addColorStop(0, 'rgba(0,0,0,0)'); gb.addColorStop(1, 'rgba(0,0,0,0.6)'); c.fillStyle = gb; c.fillRect(0, H - u * 6, W, u * 6);
    if (kind !== 'hold' && kind !== 'seq') {
      const n = o.need, r = u * 0.6, gap = u * 1.8, x0 = W / 2 - (n - 1) * gap / 2, y = H - u * 2.2;
      for (let i = 0; i < n; i++) { const on = i < st.good; c.beginPath(); c.arc(x0 + i * gap, y, r, 0, TAU); c.fillStyle = on ? '#f0c850' : 'rgba(30,24,20,0.8)'; c.fill(); c.lineWidth = 2; c.strokeStyle = on ? '#fff0b0' : 'rgba(240,210,150,0.5)'; c.stroke(); if (on) glowAt(x0 + i * gap, y, r * 3, '#ffd060', 0.35); }
      if (o.tries < 99) for (let i = 0; i < o.tries; i++) { const x = W / 2 + (n - 1) * gap / 2 + gap * 1.4 + i * u * 1.2, on = i < st.bad; c.strokeStyle = on ? '#ff6a50' : 'rgba(240,210,150,0.25)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - u * 0.35, y - u * 0.35); c.lineTo(x + u * 0.35, y + u * 0.35); c.moveTo(x + u * 0.35, y - u * 0.35); c.lineTo(x - u * 0.35, y + u * 0.35); c.stroke(); }
    }
    if (kind === 'seq') txt((st.show ? 'Смотри и запоминай…   ' : 'Повтори!   ') + 'Верно: ' + st.i + ' / ' + st.seq.length + (o.tries < 99 ? '    Ошибок: ' + st.bad + ' / ' + o.tries : ''), W / 2, u * 5.1, u * 0.95, st.show ? '#c8c0ff' : '#ffe08a', t);
    if (kind === 'hold') {
      // шкала: стеклянная трубка, окошко, метка
      const tw = u * 3.2, th = H * 0.56, tx = W - u * 7, ty = H * 0.2;
      c.save(); c.shadowColor = 'rgba(0,0,0,0.7)'; c.shadowBlur = u; rr(tx - u * 0.6, ty - u * 0.6, tw + u * 1.2, th + u * 1.2, u * 0.9); c.fillStyle = 'rgba(30,20,14,0.85)'; c.fill(); c.restore();
      rr(tx - u * 0.6, ty - u * 0.6, tw + u * 1.2, th + u * 1.2, u * 0.9); c.lineWidth = 2; c.strokeStyle = 'rgba(232,200,120,0.6)'; c.stroke();
      const gt = c.createLinearGradient(tx, 0, tx + tw, 0); gt.addColorStop(0, 'rgba(255,255,255,0.05)'); gt.addColorStop(0.3, 'rgba(255,255,255,0.14)'); gt.addColorStop(1, 'rgba(255,255,255,0.03)'); rr(tx, ty, tw, th, u * 0.6); c.fillStyle = gt; c.fill();
      const wy = ty + th * (1 - st.win - o.zone), wh = th * o.zone;
      rr(tx + 2, wy, tw - 4, wh, u * 0.4); c.fillStyle = st.inside ? 'rgba(140,230,140,0.45)' : 'rgba(150,200,240,0.3)'; c.fill(); c.lineWidth = 2; c.strokeStyle = st.inside ? '#b0ffb0' : '#a8d0f0'; c.stroke();
      const fy = ty + th * (1 - st.fish), L = LIB();
      if (L) L.at(c, tx + tw / 2, fy, tw * 0.8, 0, (cc) => L.THINGS[spec.thing](cc, now, o.col));
      if (st.inside) glowAt(tx + tw / 2, fy, tw, '#c0ffc0', 0.35);
      txt(spec.label || '', tx + tw / 2, ty - u * 1.4, u * 0.85, '#e8dcc0', t);
      // готовность — полоса снизу
      const bw = Math.min(W * 0.4, u * 26), bx = W / 2 - bw / 2, by = H - u * 2.8;
      rr(bx, by, bw, u * 1.1, u * 0.55); c.fillStyle = 'rgba(20,14,10,0.85)'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = 'rgba(232,200,120,0.5)'; c.stroke();
      const pg = c.createLinearGradient(bx, 0, bx + bw, 0); pg.addColorStop(0, spec.meter[0]); pg.addColorStop(1, spec.meter[1]); rr(bx + 2, by + 2, Math.max(0, (bw - 4) * st.prog), u * 1.1 - 4, u * 0.45); c.fillStyle = pg; c.fill();
      txt(holding ? 'держишь' : 'отпущено', bx - u * 1, by + u * 0.55, u * 0.85, holding ? '#ffe08a' : '#c8bca0', t, { al: 'right' });
    }
    txt('Esc — бросить', W - u * 1.2, H - u * 0.9, u * 0.75, 'rgba(220,200,170,0.6)', t, { al: 'right' });
    // вспышка попадания
    const fl = st.flash && now - st.flash.t < 600 ? st.flash : null;
    if (fl) {
      const a = 1 - (now - fl.t) / 600, col = fl.good ? (fl.perfect ? '#ffe68a' : '#a8f0a0') : '#ff8a7a';
      const vg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, rgba(fl.good ? (fl.perfect ? '#ffd860' : '#80e080') : '#ff4030', 0.35 * a)); c.fillStyle = vg; c.fillRect(0, 0, W, H);
      c.save(); c.globalAlpha = a; txt(fl.good ? (fl.perfect ? 'Точно!' : 'Есть!') : 'Мимо', W / 2, H * 0.2 - (1 - a) * u * 2, u * 2.2, col, t, { serif: true, w: '700' }); c.restore();
    }
    if (st.msg) { c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(0, H * 0.42, W, u * 4.5); txt(st.msg, W / 2, H * 0.42 + u * 2.25, u * 2.8, st.msg === 'Не вышло.' ? '#ff9a80' : '#ffe08a', t, { serif: true, w: '700' }); }
  }

  const ARR = ['up', 'right', 'down', 'left'], ARRG = { up: '▲', right: '▶', down: '▼', left: '◀' };
  function frame(ctx, t, o, st, holding, now) {
    const ss = st.s3 || (st.s3 = { parts: [], marks: [], last: now, flashT: 0, lastZc: st.zc, t0: now });
    const dt = Math.min(0.05, Math.max(0, (now - ss.last) / 1000)); ss.last = now;
    const fresh = st.flash && st.flash.t !== ss.flashT ? st.flash : null;
    if (fresh) ss.flashT = st.flash.t;
    const k = (ctx.getTransform ? ctx.getTransform().a : 1) || 1;
    c = ctx; W = t.cols * t.cw; H = t.rows * t.ch;
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // тряска при ударе
    const shk = ss.shake = Math.max(0, (ss.shake || 0) - dt * 3);
    const key = o.scene;
    let spec, kind;
    if (TIM[key]) { spec = TIM[key]; kind = 'timing'; } else if (HOLD[key]) { spec = HOLD[key]; kind = 'hold'; } else if (RHY[key]) { spec = RHY[key]; kind = 'rhythm'; } else if (key === 'gem') { spec = GEM; kind = 'arc'; } else { spec = RUNES; kind = 'seq'; }
    const intro = clamp((now - ss.t0) / 600, 0, 1);
    const cam0 = spec.cam;
    C = camera(cam0[0], cam0[1], cam0[2]);
    const camKey = key;
    ctx.translate(Math.sin(now / 21) * shk * 6, Math.cos(now / 17) * shk * 5);
    ctx.drawImage(bgCanvas(camKey, k, (R) => spec.env(R)), 0, 0, W, H);
    if (kind === 'timing') {
      const L = spec.L, z = o.zone / 2, X = (v) => lerp(-L, L, v);
      for (const m of ss.marks) spec.mark(X(m));
      spec.surf(X(st.zc - z), X(st.zc + z), X(st.zc - z * 0.35), X(st.zc + z * 0.35), now, st, o);
      const x = X(st.pos);
      if (fresh) {
        if (fresh.good) { ss.marks.push(ss.lastZc); burst(ss, spec.sparks ? 26 : 16, [X(ss.lastZc), spec.y, spec.z + 0.1], spec.chips, spec.sparks ? 2.5 : 1.6, spec.sparks ? 3 : 4, spec.sparks ? 0.035 : 0.07, 0.9, spec.sparks ? 6 : 9, spec.sparks ? 1 : 0); ss.shake = 0.6; }
        else { burst(ss, 6, [x, spec.y, spec.z + 0.1], spec.chips, 0.8, 2, 0.05, 0.5, 9, 0); ss.shake = 0.25; }
        ss.hitT = now;
      }
      const kk = ss.hitT && now - ss.hitT < 170 ? 1 - (now - ss.hitT) / 170 : 0;
      if (spec.runner) spec.runner(x, kk);
      else if (spec.tool) { const p = P(x, spec.y, spec.z + 0.15), s = sc(p) * 0.62, lift = (1 - kk) * s * 0.35, L2 = LIB(); if (L2) L2.at(c, p[0], p[1] - lift, s, -0.35 * (1 - kk), L2.TOOLS[spec.tool]); }
      const pp = P(x, spec.y, spec.z + 0.4); c.fillStyle = rgba(o.col || '#e8c060', 0.8); c.beginPath(); c.arc(pp[0], pp[1] + 6, 3, 0, TAU); c.fill();
      ss.lastZc = st.zc;
      if (spec.hot && Math.random() < 0.12) burst(ss, 1, [(Math.random() - 0.5) * 2, 1.3, 0], ['#ffb050'], 0.2, 1.5, 0.02, 0.8, -0.2, 1);
    } else if (kind === 'hold') {
      spec.anim(now, holding, st, o, ss);
    } else if (kind === 'rhythm') {
      const y = spec.y, hz = laneZ(LANE.hit);
      fillP([[-0.85, y + 0.005, LANE.z0], [0.85, y + 0.005, LANE.z0], [0.85, y + 0.005, LANE.z1], [-0.85, y + 0.005, LANE.z1]], 'rgba(20,14,8,0.28)', 'rgba(255,230,170,0.35)', 1.5);
      c.save(); c.shadowColor = '#ffd870'; c.shadowBlur = 16; fillP([[-1.0, y + 0.01, hz - 0.12], [1.0, y + 0.01, hz - 0.12], [1.0, y + 0.01, hz + 0.12], [-1.0, y + 0.01, hz + 0.12]], 'rgba(255,220,120,' + (0.6 + 0.2 * Math.sin(now / 150)) + ')'); c.restore();
      const notes = st.notes.slice().sort((a, b) => a.y - b.y);
      for (const n of notes) {
        if (!n.id) { ss.nid = (ss.nid || 0) + 1; n.id = ss.nid; }
        const z = laneZ(n.y), p = P(0, y + 0.35, z), s = sc(p) * 0.9;
        if (n.done && !n.miss) { if (!n.fx) { n.fx = 1; burst(ss, 12, [0, y + 0.2, z], spec.cols, 1.4, 3, 0.06, 0.8, 8, 0); } continue; }
        c.globalAlpha = n.miss ? 0.35 : clamp(n.y * 4, 0, 1);
        const sh = P(0, y, z); c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(sh[0], sh[1], s * 0.35, s * 0.1, 0, 0, TAU); c.fill();
        const L2 = LIB(); if (L2) L2.at(c, p[0], p[1], s, Math.sin(now / 300 + n.id) * 0.2, (cc) => L2.NOTES[spec.note](cc, n.id));
        c.globalAlpha = 1;
      }
      if (spec.front) spec.front(now, st);
    } else if (kind === 'arc') {
      GEM.anim(now, st, o, ss, fresh);
    } else {
      RUNES.anim(now, st, o, ss);
    }
    parts(ss, dt);
    if (intro < 1) { c.fillStyle = 'rgba(0,0,0,' + (1 - intro) + ')'; c.fillRect(-20, -20, W + 40, H + 40); }
    hud(t, o, st, now, holding, kind, spec);
    if (kind === 'seq') RUNES.buttons(t, o, st, now);
    ctx.restore();
    c = null;
  }

  // ---------- ювелир: камень на шпинделе, кольцо граней на столе ----------
  const GEM = {
    cam: [[0, 3.4, 5.6], [0, 0.7, 0], 1.25],
    env(R) {
      c.fillStyle = '#100c14'; c.fillRect(0, 0, W, H);
      fillP([[-6, 0, -4], [6, 0, -4], [6, 0, 4], [-6, 0, 4]], '#2a1a30');
      for (let i = 0; i < 300; i++) { const p = P(-5 + R() * 10, 0, -4 + R() * 8); c.fillStyle = 'rgba(80,50,90,0.25)'; c.fillRect(p[0], p[1], 2, 1); }
      glow3(-1.5, 3, -1, 4, '#fff0d0', 0.22);
      cyl('y', 0, 0.12, 0, 0, 1.9, '#3a2a44', { n: 32 });
      for (let i = 0; i < 32; i++) { const a0 = i / 32 * TAU, a1 = (i + 1) / 32 * TAU; fillP([[Math.cos(a0) * 1.5, 0.125, Math.sin(a0) * 1.5], [Math.cos(a1) * 1.5, 0.125, Math.sin(a1) * 1.5], [Math.cos(a1) * 1.85, 0.125, Math.sin(a1) * 1.85], [Math.cos(a0) * 1.85, 0.125, Math.sin(a0) * 1.85]], i % 2 ? '#4a3a58' : '#54446a', 'rgba(0,0,0,0.3)', 1); }
      cyl('y', 0.12, 0.55, 0, 0, 0.06, '#c8c8d0', { n: 10 });
    },
    anim(now, st, o, ss, fresh) {
      const za = o.zone * Math.PI, col = o.col || '#a0e0ff';
      const sector = (a0, a1, fill) => { const pts = []; for (let i = 0; i <= 10; i++) { const a = lerp(a0, a1, i / 10); pts.push([Math.cos(a) * 1.85, 0.13, Math.sin(a) * 1.85]); } for (let i = 10; i >= 0; i--) { const a = lerp(a0, a1, i / 10); pts.push([Math.cos(a) * 1.5, 0.13, Math.sin(a) * 1.5]); } fillP(pts, fill); };
      c.save(); c.shadowColor = col; c.shadowBlur = 18; sector(st.zc - za, st.zc + za, rgba(col, 0.6)); c.restore(); sector(st.zc - za * 0.35, st.zc + za * 0.35, 'rgba(255,255,255,0.85)');
      // камень: восьмигранник, вертится
      const rot = now / 900 + st.good * 0.7, top = [0, 1.9, 0], bot = [0, 0.6, 0], n = 6, Rr = 0.6, mid = [];
      for (let i = 0; i < n; i++) { const a = rot + i / n * TAU; mid.push([Math.cos(a) * Rr, 1.3, Math.sin(a) * Rr]); }
      const faces = [];
      for (let i = 0; i < n; i++) { const a = mid[i], b = mid[(i + 1) % n]; faces.push([top, a, b]); faces.push([bot, b, a]); }
      faces.map((f) => { const nn = norm(cross(sub(f[1], f[0]), sub(f[2], f[0]))), cc = [(f[0][0] + f[1][0] + f[2][0]) / 3, (f[0][1] + f[1][1] + f[2][1]) / 3, (f[0][2] + f[1][2] + f[2][2]) / 3]; return { f, nn, d: dot(sub(cc, C.eye), C.fw) }; })
        .filter((q) => dot(q.nn, sub(C.eye, q.f[0])) > 0).sort((a, b) => b.d - a.d)
        .forEach((q) => { const l = Math.max(0, dot(q.nn, LIGHT)), sp = Math.pow(Math.max(0, dot(q.nn, norm([0.2, 0.9, 0.6]))), 12); fillP(q.f, tone(col, -0.45 + l * 0.7 + sp * 0.5), rgba('#ffffff', 0.35), 1); });
      glow3(0, 1.05, 0, 1.4, col, 0.25);
      // резец
      const a = st.ang, tip = [Math.cos(a) * 1.68, 0.2, Math.sin(a) * 1.68], back = [Math.cos(a) * 2.6, 0.55, Math.sin(a) * 2.6];
      line3(back, [Math.cos(a) * 2.2, 0.4, Math.sin(a) * 2.2], '#6a4424', 0.09); line3([Math.cos(a) * 2.2, 0.4, Math.sin(a) * 2.2], tip, '#d8dce4', 0.035);
      if (fresh && fresh.good) burst(ss, 18, tip, ['#ffffff', '#c0f0ff', col], 1.5, 2, 0.03, 0.8, 4, 1);
    },
  };
  // ---------- рунный круг ----------
  const RUNES = {
    cam: [[0, 1.8, 4.2], [0, 1.1, -1], 1.15],
    env(R) {
      const hz = horizon(); sky('#04060e', '#0e1430', '#1e2244', hz); stars(R, 220, hz);
      const mp = P(3.5, 6, -50); glowAt(mp[0], mp[1], H * 0.2, '#c8d0ff', 0.35); c.fillStyle = '#eef0ff'; c.beginPath(); c.arc(mp[0], mp[1], H * 0.04, 0, TAU); c.fill();
      hills(60, 5, '#0a0e18', R, 10); groundFill('#1a2418', '#0a0e08', hz);
      for (let i = 0; i < 9; i++) { const a = Math.PI + i / 8 * Math.PI, x = Math.cos(a) * 7, z = -6 + Math.sin(a) * 3, h = 1.8 + R() * 1.2; box(x - 0.35, 0, z - 0.2, x + 0.35, h, z + 0.2, '#4a5048', { top: '#5a6058' }); }
      tufts(120, -7, 7, -6, 3, ['#2a3a24', '#3a4a30'], R);
    },
    pos(i, n) { const span = Math.min(5.2, n * 1.1), x = -span / 2 + span * (n === 1 ? 0.5 : i / (n - 1)); return [x, -0.5 - Math.abs(x) * 0.25]; },
    anim(now, st, o) {
      const n = st.seq.length, RK = o.runes || ['fire', 'water', 'bolt', 'moon'], L = LIB();
      for (let i = 0; i < n; i++) {
        const [x, z] = RUNES.pos(i, n);
        box(x - 0.42, 0, z - 0.18, x + 0.42, 1.5, z + 0.18, '#5a6058', { top: '#6a7068', front: '#545a52' });
        const kk = st.seq[i], showNow = st.show && now - st.showT > 300 + i * 520, done = i < st.i, vis = showNow || done, kind = RK[ARR.indexOf(kk)];
        const p = P(x, 0.85, z + 0.19), s = sc(p) * 0.72;
        if (vis) glowAt(p[0], p[1], s * 1.4, done ? '#8ce08a' : (L && L.RUNE_COL[kind]) || '#c0b0ff', 0.55);
        if (L) L.at(c, p[0], p[1], s, 0, (cc) => L.rune(cc, vis ? kind : null, done ? '#8ce08a' : L.RUNE_COL[kind] || '#c0b0ff', vis, 1));
      }
    },
    buttons(t, o, st, now) {
      const L = LIB(), RK = o.runes || ['fire', 'water', 'bolt', 'moon'], u = Math.max(12, Math.min(W, H * 1.6) / 70);
      const bw = Math.min(10, Math.floor((t.cols - 6) / 4)), bx0 = Math.floor((t.cols - bw * 4) / 2), by = t.rows - 4;
      ARR.forEach((k, i) => {
        const x = (bx0 + i * bw) * t.cw, y = by * t.ch, w = (bw - 1) * t.cw, h = t.ch * 2.4;
        rr(x, y - t.ch * 0.7, w, h, u * 0.6); c.fillStyle = st.show ? 'rgba(20,20,30,0.6)' : 'rgba(40,36,60,0.85)'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = st.show ? 'rgba(160,150,200,0.25)' : 'rgba(200,190,255,0.7)'; c.stroke();
        if (L) L.at(c, x + w * 0.35, y + h * 0.5 - t.ch * 0.7, h * 0.75, 0, (cc) => L.rune(cc, RK[i], L.RUNE_COL[RK[i]] || '#c0b0ff', !st.show, 1));
        txt(ARRG[k], x + w * 0.75, y + h * 0.5 - t.ch * 0.7, u * 1.1, st.show ? 'rgba(200,190,230,0.4)' : '#e8e0ff', t);
      });
    },
  };

  UI.MG3 = {
    has: (o) => !UI.MG3_OFF && !!(o && o.scene && (TIM[o.scene] || HOLD[o.scene] || RHY[o.scene] || o.scene === 'gem' || o.scene === 'runes')),
    // кадр поверх всего экрана; ввод — как у обычной мини-игры
    draw(t, o, st, holding, api) {
      t.hot(0, 0, t.cols, t.rows, () => { if (o.type !== 'hold' && o.type !== 'seq') api.press(); });
      if (o.type === 'seq') {
        const bw = Math.min(10, Math.floor((t.cols - 6) / 4)), bx0 = Math.floor((t.cols - bw * 4) / 2), by = t.rows - 4;
        ARR.forEach((k, i) => t.hot(bx0 + i * bw, by - 1, bw - 1, 3, () => api.arrow(k)));
      }
      t.post.push((ctx) => { try { frame(ctx, t, o, st, holding(), performance.now()); } catch (e) { c = null; if (window.console) console.warn('mg3d', e); } });
    },
    scenes: () => Object.keys(TIM).concat(Object.keys(HOLD), Object.keys(RHY), ['gem', 'runes']),
    // набор для других сцен (промысел руками — js/ui/mgplay3d.js): та же камера, свет, тела и частицы
    kit: {
      begin(ctx, t, cam) { c = ctx; W = t.cols * t.cw; H = t.rows * t.ch; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; if (cam) C = camera(cam[0], cam[1], cam[2]); return { W, H }; },
      cam(eye, tg, fk) { C = camera(eye, tg, fk); return C; },
      end() { c = null; },
      get c() { return c; }, get W() { return W; }, get H() { return H; }, get C() { return C; }, LIGHT,
      P, sc, path, fillP, shadeOf, box, cyl, disc, ring3, sphere, stone, flower, line3, glowAt, glow3, flame, sprite, LIB,
      sky, horizon, groundFill, hills, tree, tufts, stars, wallStones, vignette, burst, parts, bgCanvas, txt, rr,
      clamp, lerp, hex, tone, rgba, rng, sub, dot, cross, norm,
    },
  };
})(window.EOF);
