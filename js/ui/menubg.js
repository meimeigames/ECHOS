'use strict';
// Фоны главного меню: сто абстрактных живых картин — десять приёмов × десять палитр.
// Каждый запуск берёт другой фон (последние десять не повторяются) и своё зерно: даже тот же номер
// ложится иначе — другие изгибы, орбиты, течения. Всё рисуется кодом, без картинок.
(function (E) {
  const U = E.U;
  const MB = E.MenuBg = {};
  const TAU = Math.PI * 2;
  const rgba = (c, a) => 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a + ')';
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

  const PAL = [
    { n: 'Полночь', bg: ['#04050d', '#0b1026'], c: [[90, 120, 255], [160, 100, 255], [70, 200, 255], [235, 225, 255]] },
    { n: 'Аметист', bg: ['#090410', '#1b0a26'], c: [[190, 100, 255], [255, 120, 200], [120, 80, 230], [255, 225, 250]] },
    { n: 'Янтарь', bg: ['#0c0703', '#1d1007'], c: [[255, 170, 70], [255, 110, 45], [255, 220, 150], [210, 90, 40]] },
    { n: 'Изумруд', bg: ['#020a07', '#061a11'], c: [[40, 220, 150], [130, 255, 200], [30, 150, 120], [210, 255, 225]] },
    { n: 'Пепел и роза', bg: ['#0d0608', '#1e0f15'], c: [[255, 140, 165], [205, 125, 185], [255, 205, 185], [150, 90, 130]] },
    { n: 'Лёд', bg: ['#030910', '#0a1b28'], c: [[150, 220, 255], [225, 245, 255], [90, 160, 235], [180, 200, 255]] },
    { n: 'Кровавая луна', bg: ['#0b0304', '#1b0508'], c: [[235, 55, 65], [255, 125, 85], [160, 25, 45], [255, 205, 165]] },
    { n: 'Бирюза', bg: ['#021011', '#052327'], c: [[45, 220, 220], [90, 255, 200], [35, 145, 185], [230, 255, 250]] },
    { n: 'Золото и индиго', bg: ['#05051a', '#0e0a2c'], c: [[255, 200, 95], [125, 105, 255], [255, 240, 195], [85, 65, 205]] },
    { n: 'Серебро', bg: ['#060607', '#121217'], c: [[225, 225, 235], [165, 165, 180], [255, 255, 255], [115, 115, 130]] },
  ];
  const STY = [
    { n: 'Туманность', init: initNebula, draw: drawNebula },
    { n: 'Орбиты', init: initOrbits, draw: drawOrbits },
    { n: 'Течение', init: initFlow, draw: drawFlow },
    { n: 'Сияние', init: initAurora, draw: drawAurora },
    { n: 'Созвездия', init: initConst, draw: drawConst },
    { n: 'Дым', init: initSmoke, draw: drawSmoke },
    { n: 'Мандала', init: initMandala, draw: drawMandala },
    { n: 'Прыжок', init: initWarp, draw: drawWarp },
    { n: 'Дюны', init: initDunes, draw: drawDunes },
    { n: 'Жидкое стекло', init: initLiquid, draw: drawLiquid },
  ];
  // сто фонов: номер → приём и палитра (палитры перемешаны, чтобы соседние номера не были похожи)
  MB.list = [];
  for (let i = 0; i < 100; i++) { const s = i % 10, p = (i * 3 + Math.floor(i / 10) * 7) % 10; MB.list.push({ id: i + 1, s, p, n: STY[s].n + ' · ' + PAL[p].n }); }

  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  function bgFill(ctx, W, H, pal, alpha) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, pal.bg[0]); g.addColorStop(1, pal.bg[1]);
    ctx.globalAlpha = alpha == null ? 1 : alpha; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
  }
  function glow(ctx, x, y, r, c, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(c, a)); g.addColorStop(0.4, rgba(c, a * 0.35)); g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function stars(rng, n) { const a = []; for (let i = 0; i < n; i++) a.push({ x: rng.next(), y: rng.next(), r: 0.3 + Math.pow(rng.next(), 3) * 1.6, p: rng.next() * TAU, s: 0.4 + rng.next() * 2 }); return a; }
  function drawStars(ctx, st, W, H, t, col) {
    for (const s of st) {
      const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t / 1000 * s.s + s.p));
      ctx.fillStyle = rgba(col, a * 0.85); ctx.fillRect(s.x * W, s.y * H, s.r, s.r);
      if (s.r > 1.4) glow(ctx, s.x * W + s.r / 2, s.y * H + s.r / 2, s.r * 5, col, a * 0.25);
    }
  }

  // ---------- 1. туманность ----------
  function initNebula(S) {
    const { W, H, rng } = S, q = 4, w = Math.ceil(W / q), h = Math.ceil(H / q);
    S.layers = [];
    for (let L = 0; L < 2; L++) {
      const cv = mk(w, h), g = cv.getContext('2d'), img = g.createImageData(w, h), d = img.data;
      const sd = rng.int(1, 1e9), sc = (L ? 2.2 : 1.4) / Math.max(w, h) * rng.range(1.5, 3.2), c1 = S.c[L * 2 % 4], c2 = S.c[(L * 2 + 1) % 4];
      const th = rng.range(0.38, 0.5);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const n = U.fbm(sd, x * sc, y * sc, 5), m = U.noise(sd + 7, x * sc * 0.7, y * sc * 0.7);
        const v = Math.max(0, (n - th) / (1 - th)); const a = Math.min(1, Math.pow(v, 1.4) * 2.6);
        const c = mix(c1, c2, m), i = (y * w + x) * 4;
        d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = a * 255 * (L ? 0.55 : 0.8);
      }
      g.putImageData(img, 0, 0); S.layers.push({ cv, dx: rng.range(-1, 1), dy: rng.range(-1, 1), sp: rng.range(0.6, 1.4) });
    }
    S.st = stars(rng, Math.round(W * H / 4500));
  }
  function drawNebula(ctx, S, t) {
    const { W, H } = S;
    bgFill(ctx, W, H, S.pal);
    drawStars(ctx, S.st, W, H, t, S.c[3]);
    ctx.globalCompositeOperation = 'lighter';
    S.layers.forEach((L, k) => {
      const z = 1.12 + 0.04 * Math.sin(t / 23000 * L.sp + k), ox = Math.sin(t / 31000 * L.sp) * W * 0.04 * L.dx, oy = Math.cos(t / 27000 * L.sp) * H * 0.04 * L.dy;
      ctx.drawImage(L.cv, (W - W * z) / 2 + ox, (H - H * z) / 2 + oy, W * z, H * z);
    });
    ctx.globalCompositeOperation = 'source-over';
  }

  // ---------- 2. орбиты ----------
  function initOrbits(S) {
    const { W, H, rng } = S;
    S.cx = W * rng.range(0.3, 0.7); S.cy = H * rng.range(0.35, 0.65); S.tilt = rng.range(-0.6, 0.6); S.k = rng.range(0.22, 0.5);
    S.rings = [];
    const n = rng.int(6, 10);
    for (let i = 0; i < n; i++) {
      const r = Math.max(W, H) * (0.08 + i * rng.range(0.05, 0.09));
      S.rings.push({ r, w: 0.4 / Math.pow(r / 100, 1.2) * rng.range(0.6, 1.4), p: rng.next() * TAU, c: S.c[i % 4], m: 1 + rng.int(0, 2), sz: rng.range(1.5, 4.5) });
    }
    S.st = stars(rng, Math.round(W * H / 6000));
  }
  function drawOrbits(ctx, S, t) {
    const { W, H } = S;
    bgFill(ctx, W, H, S.pal);
    drawStars(ctx, S.st, W, H, t, S.c[3]);
    ctx.save(); ctx.translate(S.cx, S.cy); ctx.rotate(S.tilt + Math.sin(t / 40000) * 0.05);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 0, 0, Math.min(W, H) * 0.22, S.c[0], 0.35);
    for (const R of S.rings) {
      ctx.strokeStyle = rgba(R.c, 0.16); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(0, 0, R.r, R.r * S.k, 0, 0, TAU); ctx.stroke();
      for (let j = 0; j < R.m; j++) {
        const a = R.p + j * TAU / R.m + t / 1000 * R.w;
        // след за телом
        for (let s = 1; s <= 14; s++) { const b = a - s * 0.03; ctx.fillStyle = rgba(R.c, 0.22 * (1 - s / 15)); ctx.fillRect(Math.cos(b) * R.r - 1, Math.sin(b) * R.r * S.k - 1, 2, 2); }
        const x = Math.cos(a) * R.r, y = Math.sin(a) * R.r * S.k;
        glow(ctx, x, y, R.sz * 6, R.c, 0.6);
        ctx.fillStyle = rgba(mix(R.c, [255, 255, 255], 0.6), 0.95); ctx.beginPath(); ctx.arc(x, y, R.sz * 0.6, 0, TAU); ctx.fill();
      }
    }
    ctx.restore(); ctx.globalCompositeOperation = 'source-over';
  }

  // ---------- 3. течение ----------
  function initFlow(S) {
    const { W, H, rng } = S;
    S.q = 2; S.cv = mk(W / S.q, H / S.q); S.g = S.cv.getContext('2d');
    bgFill(S.g, S.cv.width, S.cv.height, S.pal);
    S.sd = rng.int(1, 1e9); S.sc = rng.range(0.0025, 0.006) * S.q; S.tw = rng.range(1.5, 3.5); S.sp = rng.range(0.6, 1.3);
    S.ps = []; const n = Math.round(W * H / 1800);
    for (let i = 0; i < n; i++) S.ps.push({ x: rng.next() * S.cv.width, y: rng.next() * S.cv.height, c: S.c[i % 3], l: rng.int(40, 300) });
  }
  function drawFlow(ctx, S, t) {
    const g = S.g, w = S.cv.width, h = S.cv.height;
    g.globalCompositeOperation = 'source-over'; bgFill(g, w, h, S.pal, 0.045);
    g.globalCompositeOperation = 'lighter'; g.lineWidth = 0.8;
    const z = t * 0.00004;
    for (const p of S.ps) {
      const a = U.noise(S.sd, p.x * S.sc + z, p.y * S.sc - z) * TAU * S.tw;
      const nx = p.x + Math.cos(a) * S.sp, ny = p.y + Math.sin(a) * S.sp;
      g.strokeStyle = rgba(p.c, 0.13); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(nx, ny); g.stroke();
      p.x = nx; p.y = ny;
      if (--p.l < 0 || p.x < 0 || p.y < 0 || p.x > w || p.y > h) { p.x = Math.random() * w; p.y = Math.random() * h; p.l = 80 + Math.random() * 300; }
    }
    ctx.drawImage(S.cv, 0, 0, S.W, S.H);
  }

  // ---------- 4. сияние ----------
  function initAurora(S) {
    const { W, H, rng } = S;
    S.cur = [];
    const n = rng.int(3, 5);
    for (let i = 0; i < n; i++) {
      const c = S.c[i % 3], strip = mk(1, 256), g = strip.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, rgba(c, 0)); gr.addColorStop(0.55, rgba(c, 0.12)); gr.addColorStop(0.9, rgba(mix(c, [255, 255, 255], 0.4), 0.55)); gr.addColorStop(1, rgba(c, 0));
      g.fillStyle = gr; g.fillRect(0, 0, 1, 256);
      S.cur.push({ strip, sd: rng.int(1, 1e9), base: rng.range(0.15, 0.55), amp: rng.range(0.06, 0.18), len: rng.range(0.22, 0.45), sc: rng.range(0.0012, 0.003), sp: rng.range(0.4, 1.2) });
    }
    S.st = stars(rng, Math.round(W * H / 5000));
  }
  function drawAurora(ctx, S, t) {
    const { W, H } = S;
    bgFill(ctx, W, H, S.pal);
    drawStars(ctx, S.st, W, H, t, S.c[3]);
    // занавеси — в буфере вчетверо меньше (так дёшево), потом растянуть: они и так мягкие
    if (!S.cv) { S.cv = mk(W / 4, H / 4); S.g = S.cv.getContext('2d'); }
    const g = S.g, w = S.cv.width, h = S.cv.height;
    g.clearRect(0, 0, w, h); g.globalCompositeOperation = 'lighter';
    const step = 2;
    for (const C of S.cur) {
      const z = t * 0.00003 * C.sp;
      for (let x = 0; x < w; x += step) {
        const X = x * 4;
        const n = U.fbm(C.sd, X * C.sc + z, z * 0.7, 3);
        const y0 = h * (C.base + (n - 0.5) * C.amp * 4), hh = h * C.len * (0.5 + U.noise(C.sd + 5, X * C.sc * 3 - z * 2, 0));
        g.globalAlpha = 0.25 + 0.5 * U.noise(C.sd + 9, X * C.sc * 6 + z * 4, 1);
        g.drawImage(C.strip, x, y0 - hh, step, hh);
      }
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.8; ctx.drawImage(S.cv, 0, 0, W, H); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  // ---------- 5. созвездия ----------
  function initConst(S) {
    const { W, H, rng } = S;
    S.ps = []; const n = Math.round(Math.min(160, W * H / 11000));
    for (let i = 0; i < n; i++) S.ps.push({ x: rng.next() * W, y: rng.next() * H, vx: rng.range(-0.12, 0.12), vy: rng.range(-0.12, 0.12), c: S.c[i % 4], r: rng.range(0.8, 2.4) });
    S.D = Math.min(W, H) * rng.range(0.12, 0.2); S.shoot = null;
    S.st = stars(rng, Math.round(W * H / 7000));
  }
  function drawConst(ctx, S, t) {
    const { W, H } = S;
    bgFill(ctx, W, H, S.pal);
    drawStars(ctx, S.st, W, H, t, S.c[3]);
    ctx.globalCompositeOperation = 'lighter';
    const P = S.ps, D = S.D;
    for (const p of P) { p.x += p.vx; p.y += p.vy; if (p.x < -20) p.x = W + 20; if (p.x > W + 20) p.x = -20; if (p.y < -20) p.y = H + 20; if (p.y > H + 20) p.y = -20; }
    ctx.lineWidth = 0.8;
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const dx = P[i].x - P[j].x, dy = P[i].y - P[j].y; if (Math.abs(dx) > D || Math.abs(dy) > D) continue;
      const d = Math.hypot(dx, dy); if (d > D) continue;
      ctx.strokeStyle = rgba(mix(P[i].c, P[j].c, 0.5), 0.3 * (1 - d / D)); ctx.beginPath(); ctx.moveTo(P[i].x, P[i].y); ctx.lineTo(P[j].x, P[j].y); ctx.stroke();
    }
    for (const p of P) { glow(ctx, p.x, p.y, p.r * 6, p.c, 0.5); ctx.fillStyle = rgba(mix(p.c, [255, 255, 255], 0.6), 1); ctx.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r); }
    // падающая звезда
    if (!S.shoot && Math.random() < 0.004) S.shoot = { x: Math.random() * W, y: Math.random() * H * 0.5, vx: 6 + Math.random() * 6, vy: 2 + Math.random() * 3, l: 1 };
    if (S.shoot) { const s = S.shoot; const g = ctx.createLinearGradient(s.x, s.y, s.x - s.vx * 14, s.y - s.vy * 14); g.addColorStop(0, rgba(S.c[3], s.l)); g.addColorStop(1, rgba(S.c[3], 0)); ctx.strokeStyle = g; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 14, s.y - s.vy * 14); ctx.stroke(); s.x += s.vx; s.y += s.vy; s.l -= 0.012; if (s.l <= 0 || s.x > W + 200) S.shoot = null; }
    ctx.globalCompositeOperation = 'source-over';
  }

  // ---------- 6. дым ----------
  function initSmoke(S) {
    const { W, H, rng } = S;
    S.bl = []; const n = rng.int(18, 30);
    for (let i = 0; i < n; i++) S.bl.push({ x: rng.next(), y: rng.next(), r: rng.range(0.12, 0.38), c: S.c[i % 4], a: rng.range(0.05, 0.14), sp: rng.range(0.4, 1.4), p: rng.next() * TAU, sd: rng.int(1, 1e9) });
    S.q = 3; S.cv = mk(W / S.q, H / S.q); S.g = S.cv.getContext('2d');
  }
  function drawSmoke(ctx, S, t) {
    const g = S.g, w = S.cv.width, h = S.cv.height;
    bgFill(g, w, h, S.pal);
    g.globalCompositeOperation = 'lighter';
    for (const b of S.bl) {
      const z = t / 1000 * 0.02 * b.sp;
      const x = (b.x + (U.noise(b.sd, z, 0) - 0.5) * 0.5) * w, y = ((b.y - z * 0.15) % 1.3 + 1.3) % 1.3 * h * 1.1 - h * 0.15;
      const r = b.r * Math.max(w, h) * (0.85 + 0.25 * Math.sin(z * 3 + b.p));
      glow(g, x, y, r, b.c, b.a * 2.2);
    }
    g.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = true; ctx.drawImage(S.cv, 0, 0, S.W, S.H);
  }

  // ---------- 7. мандала ----------
  function initMandala(S) {
    const { W, H, rng } = S;
    S.cx = W * rng.range(0.4, 0.6); S.cy = H * rng.range(0.4, 0.6);
    S.L = []; const n = rng.int(6, 11), R = Math.max(W, H) * rng.range(0.5, 0.75);
    for (let i = 0; i < n; i++) S.L.push({ r: R * (i + 1) / n, k: rng.pick([3, 4, 5, 6, 7, 8, 9, 12]), skip: rng.pick([1, 1, 2, 3]), sp: rng.range(0.01, 0.05) * (i % 2 ? -1 : 1), c: S.c[i % 4], ph: rng.next() * TAU });
    S.st = stars(rng, Math.round(W * H / 9000));
  }
  function drawMandala(ctx, S, t) {
    const { W, H } = S;
    bgFill(ctx, W, H, S.pal);
    drawStars(ctx, S.st, W, H, t, S.c[3]);
    ctx.save(); ctx.translate(S.cx, S.cy); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 0, 0, Math.min(W, H) * 0.3, S.c[0], 0.18);
    let prev = null;
    for (const L of S.L) {
      const a0 = L.ph + t / 1000 * L.sp, pts = [];
      for (let i = 0; i < L.k; i++) { const a = a0 + i * TAU / L.k; pts.push([Math.cos(a) * L.r, Math.sin(a) * L.r]); }
      ctx.strokeStyle = rgba(L.c, 0.22); ctx.lineWidth = 1; ctx.beginPath();
      for (let i = 0; i <= L.k; i++) { const p = pts[(i * L.skip) % L.k]; if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }
      ctx.stroke();
      if (prev) { ctx.strokeStyle = rgba(L.c, 0.08); ctx.beginPath(); for (let i = 0; i < pts.length; i++) { const q = prev[i % prev.length]; ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(q[0], q[1]); } ctx.stroke(); }
      for (const p of pts) glow(ctx, p[0], p[1], 8, L.c, 0.5);
      prev = pts;
    }
    ctx.restore(); ctx.globalCompositeOperation = 'source-over';
  }

  // ---------- 8. прыжок (звёзды летят навстречу) ----------
  function initWarp(S) {
    const { W, H, rng } = S;
    S.cx = W * rng.range(0.35, 0.65); S.cy = H * rng.range(0.35, 0.6); S.v = rng.range(0.0015, 0.004);
    S.s = []; const n = Math.round(W * H / 2500);
    for (let i = 0; i < n; i++) S.s.push({ x: rng.range(-1, 1), y: rng.range(-1, 1), z: rng.range(0.05, 1), c: S.c[i % 4] });
  }
  function drawWarp(ctx, S, t) {
    const { W, H } = S, F = Math.max(W, H) * 0.5;
    bgFill(ctx, W, H, S.pal);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, S.cx, S.cy, Math.min(W, H) * 0.35, S.c[0], 0.2);
    for (const s of S.s) {
      const z0 = s.z; s.z -= S.v; if (s.z <= 0.02) { s.z = 1; s.x = Math.random() * 2 - 1; s.y = Math.random() * 2 - 1; continue; }
      const x1 = S.cx + s.x / z0 * F * 0.3, y1 = S.cy + s.y / z0 * F * 0.3, x2 = S.cx + s.x / s.z * F * 0.3, y2 = S.cy + s.y / s.z * F * 0.3;
      const a = Math.min(1, (1 - s.z) * 1.2);
      ctx.strokeStyle = rgba(s.c, a * 0.7); ctx.lineWidth = Math.max(0.5, (1 - s.z) * 2.2); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // ---------- 9. дюны ----------
  function initDunes(S) {
    const { W, H, rng } = S;
    S.L = []; const n = rng.int(5, 8);
    for (let i = 0; i < n; i++) S.L.push({ sd: rng.int(1, 1e9), y: 0.55 + i * (0.42 / n), amp: rng.range(0.05, 0.14) * (1 - i / n * 0.5), sc: rng.range(0.0012, 0.003), sp: (i + 1) * rng.range(0.004, 0.009), k: i / (n - 1) });
    S.sun = { x: W * (rng.chance(0.5) ? rng.range(0.08, 0.22) : rng.range(0.78, 0.92)), y: H * rng.range(0.42, 0.55), r: Math.min(W, H) * rng.range(0.04, 0.08) };
    S.st = stars(rng, Math.round(W * H / 8000));
  }
  function drawDunes(ctx, S, t) {
    const { W, H } = S;
    bgFill(ctx, W, H, S.pal);
    drawStars(ctx, S.st, W, H * 0.6, t, S.c[3]);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, S.sun.x, S.sun.y, S.sun.r * 5, S.c[0], 0.25);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = rgba(mix(S.c[3], S.c[0], 0.3), 0.6); ctx.beginPath(); ctx.arc(S.sun.x, S.sun.y, S.sun.r, 0, TAU); ctx.fill();
    const dark = hex(S.pal.bg[0]), step = Math.max(4, Math.round(W / 300));
    for (const L of S.L) {
      const c = mix(mix(S.c[1], S.c[2], L.k), dark, 0.45 + L.k * 0.5), z = t * 0.001 * L.sp;
      const g = ctx.createLinearGradient(0, H * (L.y - L.amp), 0, H);
      g.addColorStop(0, rgba(mix(c, S.c[0], 0.25), 1)); g.addColorStop(1, rgba(mix(c, dark, 0.7), 1));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x <= W + step; x += step) ctx.lineTo(x, H * (L.y + (U.fbm(L.sd, x * L.sc + z, 0, 4) - 0.5) * L.amp * 3));
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    }
  }

  // ---------- 10. жидкое стекло ----------
  function initLiquid(S) {
    const { rng } = S;
    S.bl = []; const n = rng.int(5, 8);
    for (let i = 0; i < n; i++) S.bl.push({ ax: rng.range(0.2, 0.45), ay: rng.range(0.2, 0.45), fx: rng.range(0.03, 0.09), fy: rng.range(0.03, 0.09), p: rng.next() * TAU, r: rng.range(0.25, 0.5), c: S.c[i % 4] });
    S.rings = rng.int(5, 12); S.q = 3; S.cv = mk(S.W / S.q, S.H / S.q); S.g = S.cv.getContext('2d');
  }
  function drawLiquid(ctx, S, t) {
    const g = S.g, w = S.cv.width, h = S.cv.height, s = t / 1000;
    bgFill(g, w, h, S.pal);
    g.globalCompositeOperation = 'lighter';
    const pos = S.bl.map((b) => [w * (0.5 + b.ax * Math.sin(s * b.fx + b.p)), h * (0.5 + b.ay * Math.cos(s * b.fy + b.p * 1.3))]);
    S.bl.forEach((b, i) => glow(g, pos[i][0], pos[i][1], b.r * Math.max(w, h), b.c, 0.26));
    g.globalCompositeOperation = 'source-over';
    ctx.drawImage(S.cv, 0, 0, S.W, S.H);
    // тонкие кольца — как разводы на стекле
    ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = 1;
    S.bl.forEach((b, i) => {
      const x = pos[i][0] * S.q, y = pos[i][1] * S.q;
      for (let k = 1; k <= 3; k++) { const r = (k * 0.12 + ((s * 0.02 + i * 0.1) % 0.12)) * Math.max(S.W, S.H); ctx.strokeStyle = rgba(b.c, 0.07 * (1 - k / 4)); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); }
    });
    ctx.globalCompositeOperation = 'source-over';
  }

  // ---------- выбор и показ ----------
  let cur = null, grain = null;
  const HK = 'eotf_bgh';
  function history() { try { return JSON.parse(localStorage.getItem(HK) || '[]'); } catch (e) { return []; } }
  MB.pick = function (idx) {
    let i = idx;
    if (i == null) {
      const h = history(), free = MB.list.map((b, k) => k).filter((k) => !h.includes(k));
      i = free[Math.floor(Math.random() * free.length)];
      try { localStorage.setItem(HK, JSON.stringify(h.concat([i]).slice(-10))); } catch (e) { /* без хранилища — просто случайно */ }
    }
    cur = { i, b: MB.list[i], seed: (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0, S: null, t0: performance.now() };
    return cur.b;
  };
  MB.next = function () { const i = cur ? (cur.i + 1 + Math.floor(Math.random() * 98)) % 100 : null; return MB.pick(i); };
  MB.current = () => (cur ? cur.b : null);
  function makeGrain() {
    const c = mk(128, 128), g = c.getContext('2d'), img = g.createImageData(128, 128);
    for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 22; }
    g.putImageData(img, 0, 0); return c;
  }
  MB.draw = function (ctx, W, H, now) {
    if (!cur) MB.pick();
    const st = STY[cur.b.s], pal = PAL[cur.b.p];
    if (!cur.S || cur.S.W !== W || cur.S.H !== H) {
      const rng = U.rng(cur.seed, cur.i);
      // палитра чуть сдвинута по кругу — от запуска к запуску другие сочетания
      const rot = rng.int(0, 3), c = pal.c.slice(rot).concat(pal.c.slice(0, rot));
      cur.S = { W, H, rng, pal, c };
      st.init(cur.S);
    }
    const t = now - cur.t0;
    ctx.save();
    st.draw(ctx, cur.S, t);
    // зерно и виньетка — общие для всех
    if (!grain) grain = makeGrain();
    ctx.globalAlpha = 0.5; ctx.fillStyle = ctx.createPattern(grain, 'repeat'); ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
    const vg = ctx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.62)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    ctx.restore();
    // плавное появление
    if (t < 1200) { ctx.fillStyle = 'rgba(0,0,0,' + (1 - t / 1200) + ')'; ctx.fillRect(0, 0, W, H); }
  };
})(window.EOF);
