'use strict';
// Оформление интерфейса: окна, боковая панель, полоса статуса, журнал и подсветка выбора.
// Рисуется подложкой под символьной сеткой (Term.render), цвета берутся из темы (UI.COL).
(function (E) {
  const hex = (c) => {
    c = String(c || '#000').replace('#', '');
    if (c.length === 3) c = c.split('').map((v) => v + v).join('');
    return [parseInt(c.slice(0, 2), 16) || 0, parseInt(c.slice(2, 4), 16) || 0, parseInt(c.slice(4, 6), 16) || 0];
  };
  const mix = (a, b, k) => { const x = hex(a), y = hex(b); return 'rgb(' + x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',') + ')'; };
  const rgba = (c, a) => 'rgba(' + hex(c).join(',') + ',' + a + ')';
  const shade = (c, k) => 'rgb(' + hex(c).map((v) => Math.round(v * k)).join(',') + ')';

  // зерно: мелкая «кожа/пергамент», чтобы панели не были плоскими
  let grain = null;
  function grainPat(ctx) {
    if (grain) return ctx.createPattern(grain, 'repeat');
    const n = 160, cv = document.createElement('canvas'); cv.width = cv.height = n;
    const g = cv.getContext('2d'), im = g.createImageData(n, n);
    let s = 1234567;
    const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
    for (let i = 0; i < n * n; i++) {
      const v = rnd(), x = i % n, y = (i / n) | 0;
      const fib = Math.sin(x * 0.09 + Math.sin(y * 0.05) * 3) * 0.5 + 0.5; // волокна
      const a = v > 0.985 ? 60 : v * 18 + fib * 10;
      const l = v > 0.5 ? 255 : 0;
      im.data[i * 4] = l; im.data[i * 4 + 1] = l * 0.92; im.data[i * 4 + 2] = l * 0.8; im.data[i * 4 + 3] = a;
    }
    g.putImageData(im, 0, 0);
    grain = cv;
    return ctx.createPattern(grain, 'repeat');
  }
  function rr(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function texture(ctx, a) { ctx.globalAlpha = a; ctx.fillStyle = grainPat(ctx); ctx.fill(); ctx.globalAlpha = 1; }
  // ромб с бликом
  function gem(ctx, x, y, r, acc) {
    ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.8, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.8, y); ctx.closePath();
    const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r); g.addColorStop(0, mix(acc, '#ffffff', 0.55)); g.addColorStop(0.5, acc); g.addColorStop(1, shade(acc, 0.45));
    ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,0.65)'; ctx.stroke();
  }
  // угловой орнамент: уголок-скоба с завитком и камнем
  function corner(ctx, x, y, sx, sy, s, acc) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 3.2;
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(x + sx * s * 2.4, y); ctx.lineTo(x, y); ctx.lineTo(x, y + sy * s * 2.4);
      ctx.moveTo(x + sx * s * 2.4, y); ctx.quadraticCurveTo(x + sx * s * 2.9, y + sy * s * 0.55, x + sx * s * 2.35, y + sy * s * 0.75);
      ctx.moveTo(x, y + sy * s * 2.4); ctx.quadraticCurveTo(x + sx * s * 0.55, y + sy * s * 2.9, x + sx * s * 0.75, y + sy * s * 2.35);
      ctx.moveTo(x + sx * s * 0.55, y + sy * s * 1.5); ctx.quadraticCurveTo(x + sx * s * 0.55, y + sy * s * 0.55, x + sx * s * 1.5, y + sy * s * 0.55);
    };
    path(); ctx.stroke();
    ctx.strokeStyle = mix(acc, '#fff0c0', 0.2); ctx.lineWidth = 1.4; path(); ctx.stroke();
    gem(ctx, x, y, s * 0.62, acc);
  }

  function paintBox(ctx, t, p, SK) {
    const cw = t.cw, ch = t.ch;
    const X = p.x * cw + 1, Y = p.y * ch + 1, W = p.w * cw - 2, H = p.h * ch - 2;
    const base = p.base || p.bg || SK.panel, acc = SK.accent, brd = p.fg || SK.border;
    const R = Math.max(4, ch * 0.35);
    // тень и тело
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = ch * 1.6; ctx.shadowOffsetY = ch * 0.35;
    rr(ctx, X, Y, W, H, R); ctx.fillStyle = shade(base, 0.8); ctx.fill(); ctx.restore();
    rr(ctx, X, Y, W, H, R);
    const g = ctx.createLinearGradient(0, Y, 0, Y + H);
    g.addColorStop(0, mix(base, acc, 0.09)); g.addColorStop(0.18, mix(base, '#ffffff', 0.025)); g.addColorStop(1, shade(base, 0.62));
    ctx.fillStyle = g; ctx.fill();
    texture(ctx, 0.5);
    // мягкий свет сверху
    const rg = ctx.createRadialGradient(X + W / 2, Y, 0, X + W / 2, Y, Math.max(W, H) * 0.7);
    rg.addColorStop(0, rgba(acc, 0.07)); rg.addColorStop(1, rgba(acc, 0));
    ctx.fillStyle = rg; rr(ctx, X, Y, W, H, R); ctx.fill();
    // внешний край
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; rr(ctx, X, Y, W, H, R); ctx.stroke();
    ctx.lineWidth = 1; ctx.strokeStyle = rgba(brd, 0.9); rr(ctx, X + 2, Y + 2, W - 4, H - 4, R - 1); ctx.stroke();
    // золотая двойная рамка по середине бортовых клеток
    const ix = p.x * cw + cw / 2, iy = p.y * ch + ch / 2, iw = (p.w - 1) * cw, ih = (p.h - 1) * ch;
    const fg = ctx.createLinearGradient(ix, iy, ix + iw, iy + ih);
    fg.addColorStop(0, mix(acc, '#fff4d0', 0.35)); fg.addColorStop(0.5, shade(acc, 0.7)); fg.addColorStop(1, mix(acc, '#fff4d0', 0.2));
    ctx.lineWidth = 1.6; ctx.strokeStyle = fg; ctx.strokeRect(ix, iy, iw, ih);
    ctx.lineWidth = 1; ctx.strokeStyle = rgba(acc, 0.28); ctx.strokeRect(ix + 3.5, iy + 3.5, iw - 7, ih - 7);
    // ромбики посередине бортов
    if (p.h > 6) { gem(ctx, ix, iy + ih / 2, ch * 0.28, acc); gem(ctx, ix + iw, iy + ih / 2, ch * 0.28, acc); }
    if (!p.title && p.w > 10) gem(ctx, ix + iw / 2, iy, ch * 0.28, acc);
    gem(ctx, ix + iw / 2, iy + ih, ch * 0.28, acc);
    const s = Math.max(4, ch * 0.42);
    corner(ctx, ix, iy, 1, 1, s, acc); corner(ctx, ix + iw, iy, -1, 1, s, acc);
    corner(ctx, ix, iy + ih, 1, -1, s, acc); corner(ctx, ix + iw, iy + ih, -1, -1, s, acc);
    // табличка заголовка
    if (p.title && p.title.trim()) {
      const tw = p.title.length * cw, tx = p.tx * cw, py = p.y * ch, ph = ch * 1.15;
      const px0 = tx - ch * 0.5, pw = tw + ch;
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
      ctx.beginPath();
      ctx.moveTo(px0 - ch * 0.45, py + ch / 2); ctx.lineTo(px0, py + ch / 2 - ph / 2); ctx.lineTo(px0 + pw, py + ch / 2 - ph / 2);
      ctx.lineTo(px0 + pw + ch * 0.45, py + ch / 2); ctx.lineTo(px0 + pw, py + ch / 2 + ph / 2); ctx.lineTo(px0, py + ch / 2 + ph / 2); ctx.closePath();
      const pg = ctx.createLinearGradient(0, py, 0, py + ch);
      pg.addColorStop(0, mix(base, acc, 0.32)); pg.addColorStop(0.5, mix(base, acc, 0.12)); pg.addColorStop(1, shade(base, 0.55));
      ctx.fillStyle = pg; ctx.fill(); ctx.restore();
      ctx.lineWidth = 1.3; ctx.strokeStyle = fg; ctx.stroke();
      gem(ctx, px0 - ch * 0.45, py + ch / 2, ch * 0.3, acc); gem(ctx, px0 + pw + ch * 0.45, py + ch / 2, ch * 0.3, acc);
    }
  }
  function paintSide(ctx, t, p, SK) {
    const cw = t.cw, ch = t.ch, X = p.x * cw, Y = p.y * ch, W = p.w * cw, H = p.h * ch;
    const base = SK.panel, acc = SK.accent;
    ctx.beginPath(); ctx.rect(X, Y, W, H);
    const g = ctx.createLinearGradient(X, 0, X + W, 0);
    g.addColorStop(0, shade(base, 0.7)); g.addColorStop(0.08, mix(base, acc, 0.04)); g.addColorStop(1, shade(base, 0.85));
    ctx.fillStyle = g; ctx.fill();
    const v = ctx.createLinearGradient(0, Y, 0, Y + H); v.addColorStop(0, rgba(acc, 0.06)); v.addColorStop(0.3, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = v; ctx.fill();
    texture(ctx, 0.45);
    // тень на картинку и золотой кант
    const sh = ctx.createLinearGradient(X - ch, 0, X, 0); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = sh; ctx.fillRect(X - ch, Y, ch, H);
    const e = ctx.createLinearGradient(0, Y, 0, Y + H);
    e.addColorStop(0, rgba(acc, 0)); e.addColorStop(0.12, rgba(acc, 0.85)); e.addColorStop(0.5, shade(acc, 0.6)); e.addColorStop(0.88, rgba(acc, 0.85)); e.addColorStop(1, rgba(acc, 0));
    ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(X + cw * 0.5 - 2, Y, 4, H);
    ctx.fillStyle = e; ctx.fillRect(X + cw * 0.5 - 1, Y, 2, H);
    ctx.fillStyle = rgba(acc, 0.18); ctx.fillRect(X + cw * 0.5 + 3, Y, 1, H);
    for (const k of [0.12, 0.5, 0.88]) gem(ctx, X + cw * 0.5, Y + H * k, ch * 0.3, acc);
  }
  function paintStrip(ctx, t, p, SK) {
    const cw = t.cw, ch = t.ch, X = p.x * cw, Y = p.y * ch, W = p.w * cw, H = p.h * ch;
    const base = SK.bar || SK.panel, acc = SK.accent;
    ctx.beginPath(); ctx.rect(X, Y, W, H);
    const g = ctx.createLinearGradient(0, Y, 0, Y + H); g.addColorStop(0, mix(base, acc, 0.1)); g.addColorStop(1, shade(base, 0.6));
    ctx.fillStyle = g; ctx.fill(); texture(ctx, 0.4);
    const e = ctx.createLinearGradient(X, 0, X + W, 0);
    e.addColorStop(0, rgba(acc, 0.1)); e.addColorStop(0.5, rgba(acc, 0.75)); e.addColorStop(1, rgba(acc, 0.1));
    if (p.flip) {
      ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(X, Y - 1, W, 2);
      ctx.fillStyle = e; ctx.fillRect(X, Y + 1, W, 1);
      const sh = ctx.createLinearGradient(0, Y - ch * 0.6, 0, Y); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.45)');
      ctx.fillStyle = sh; ctx.fillRect(X, Y - ch * 0.6, W, ch * 0.6);
      return;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(X, Y + H - 1, W, 2);
    ctx.fillStyle = e; ctx.fillRect(X, Y + H - 2, W, 1);
    const sh = ctx.createLinearGradient(0, Y + H, 0, Y + H + ch * 0.6); sh.addColorStop(0, 'rgba(0,0,0,0.45)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh; ctx.fillRect(X, Y + H, W, ch * 0.6);
  }
  function paintLog(ctx, t, p, SK) {
    const cw = t.cw, ch = t.ch, X = p.x * cw, Y = p.y * ch, W = p.w * cw, H = p.h * ch;
    const base = SK.logbg || SK.panel, acc = SK.accent;
    ctx.beginPath(); ctx.rect(X, Y, W, H);
    const g = ctx.createLinearGradient(0, Y, 0, Y + H); g.addColorStop(0, mix(base, acc, 0.05)); g.addColorStop(1, shade(base, 0.7));
    ctx.fillStyle = g; ctx.fill(); texture(ctx, 0.4);
    const sh = ctx.createLinearGradient(0, Y - ch * 0.8, 0, Y); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = sh; ctx.fillRect(X, Y - ch * 0.8, W, ch * 0.8);
    ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(X, Y, W, 3);
    const e = ctx.createLinearGradient(X, 0, X + W, 0);
    e.addColorStop(0, rgba(acc, 0.15)); e.addColorStop(0.5, rgba(acc, 0.8)); e.addColorStop(1, rgba(acc, 0.15));
    ctx.fillStyle = e; ctx.fillRect(X, Y + 1, W, 1);
    gem(ctx, X + W / 2, Y + 1.5, ch * 0.3, acc);
  }

  // ---------- заставка ----------
  let tcache = null;
  function ridge(ctx, W, H, base, amp, seed, col, step) {
    let s = seed;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const pts = [], n = Math.ceil(W / step) + 2;
    // сумма октав: крупные вершины + мелкая щербатость
    const o = [[rnd() * 9, 0.004], [rnd() * 9, 0.011], [rnd() * 9, 0.031], [rnd() * 9, 0.09]];
    for (let i = 0; i < n; i++) {
      const x = i * step;
      let h = 0;
      h += Math.sin(x * o[0][1] + o[0][0]) * 0.55 + Math.sin(x * o[1][1] + o[1][0]) * 0.28;
      h += Math.abs(Math.sin(x * o[2][1] + o[2][0])) * 0.22 + Math.sin(x * o[3][1] + o[3][0]) * 0.05;
      pts.push([x, base - h * amp]);
    }
    ctx.beginPath(); ctx.moveTo(0, H);
    for (const p of pts) ctx.lineTo(p[0], p[1]);
    ctx.lineTo(W, H); ctx.closePath();
    ctx.fillStyle = col; ctx.fill();
    return pts;
  }
  function titleBg(W, H) {
    const cv = document.createElement('canvas'); cv.width = Math.max(1, W); cv.height = Math.max(1, H);
    const c = cv.getContext('2d');
    const sky = c.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#04050b'); sky.addColorStop(0.35, '#0f1024'); sky.addColorStop(0.62, '#2a1a34'); sky.addColorStop(0.78, '#4a2430'); sky.addColorStop(1, '#120a10');
    c.fillStyle = sky; c.fillRect(0, 0, W, H);
    // звёзды
    let sd = 99;
    const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    for (let i = 0; i < W * H / 2200; i++) {
      const x = rnd() * W, y = rnd() * H * 0.6, r = rnd() < 0.08 ? 1.4 : 0.7;
      c.globalAlpha = 0.25 + rnd() * 0.6 * (1 - y / (H * 0.6)); c.fillStyle = rnd() < 0.2 ? '#ffd8b0' : '#d8e0ff';
      c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    }
    c.globalAlpha = 1;
    // луна
    const mx = W * 0.83, my = H * 0.17, mr = Math.max(14, H * 0.065);
    const halo = c.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 6);
    halo.addColorStop(0, 'rgba(255,220,190,0.28)'); halo.addColorStop(0.3, 'rgba(200,150,170,0.09)'); halo.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = halo; c.fillRect(0, 0, W, H);
    const mg = c.createRadialGradient(mx - mr * 0.35, my - mr * 0.35, mr * 0.1, mx, my, mr);
    mg.addColorStop(0, '#fff6e6'); mg.addColorStop(0.7, '#e8d0b8'); mg.addColorStop(1, '#b89a8a');
    c.fillStyle = mg; c.beginPath(); c.arc(mx, my, mr, 0, 7); c.fill();
    c.fillStyle = 'rgba(120,90,90,0.25)';
    for (const [dx, dy, r] of [[-0.3, 0.1, 0.22], [0.25, -0.2, 0.15], [0.1, 0.35, 0.12], [-0.05, -0.4, 0.08]]) { c.beginPath(); c.arc(mx + dx * mr, my + dy * mr, r * mr, 0, 7); c.fill(); }
    // горы: дальние светлее, в дымке
    const layers = [[0.6, 0.16, 11, '#2c2340', 6], [0.68, 0.14, 23, '#211a30', 5], [0.77, 0.12, 37, '#161222', 4], [0.88, 0.1, 51, '#0b0910', 3]];
    layers.forEach((L, k) => {
      const pts = ridge(c, W, H, H * L[0], H * L[1], L[2], L[3], L[4]);
      // светлый край хребта от луны
      c.strokeStyle = 'rgba(255,200,180,' + (0.12 - k * 0.025) + ')'; c.lineWidth = 1;
      c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke();
      const fog = c.createLinearGradient(0, H * (L[0] - 0.05), 0, H * (L[0] + 0.12));
      fog.addColorStop(0, 'rgba(90,60,90,0)'); fog.addColorStop(0.6, 'rgba(90,60,90,' + (0.18 - k * 0.03) + ')'); fog.addColorStop(1, 'rgba(90,60,90,0)');
      c.fillStyle = fog; c.fillRect(0, H * (L[0] - 0.05), W, H * 0.17);
      if (k === 2) {
        // разрушенная башня на холме
        const tx = W * 0.2, ty = H * 0.72, tw = H * 0.05, th = H * 0.2;
        c.fillStyle = '#100c18';
        c.beginPath(); c.moveTo(tx - tw, ty); c.lineTo(tx - tw * 0.8, ty - th); c.lineTo(tx - tw * 0.45, ty - th * 1.08); c.lineTo(tx - tw * 0.2, ty - th * 0.93);
        c.lineTo(tx + tw * 0.1, ty - th * 1.0); c.lineTo(tx + tw * 0.35, ty - th * 0.82); c.lineTo(tx + tw * 0.8, ty - th * 0.86); c.lineTo(tx + tw, ty); c.closePath(); c.fill();
        c.fillStyle = 'rgba(255,170,90,0.85)';
        for (const [wx, wy] of [[-0.3, 0.5], [0.3, 0.35], [-0.1, 0.72]]) c.fillRect(tx + wx * tw, ty - th * wy, Math.max(2, tw * 0.14), Math.max(3, tw * 0.25));
        const wg = c.createRadialGradient(tx, ty - th * 0.5, 0, tx, ty - th * 0.5, th * 0.6); wg.addColorStop(0, 'rgba(255,150,80,0.12)'); wg.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = wg; c.fillRect(tx - th, ty - th * 1.2, th * 2, th * 1.4);
      }
    });
    // сухие деревья по краям
    const tree = (x, y, h, a, d) => {
      if (d <= 0 || h < 2) return;
      const x2 = x + Math.sin(a) * h, y2 = y - Math.cos(a) * h;
      c.lineWidth = Math.max(1, d * 1.3); c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke();
      tree(x2, y2, h * 0.72, a - 0.45 + rnd() * 0.2, d - 1); tree(x2, y2, h * 0.68, a + 0.4 + rnd() * 0.2, d - 1);
    };
    c.strokeStyle = '#06040a'; c.lineCap = 'round';
    tree(W * 0.05, H, H * 0.14, 0.12, 6); tree(W * 0.95, H, H * 0.16, -0.15, 6); tree(W * 0.87, H, H * 0.09, 0.2, 5);
    return cv;
  }
  const embers = [];
  function titlePaint(ctx, t, o) {
    const W = Math.round(t.cols * t.cw), H = Math.round(t.rows * t.ch), now = o.now, cw = t.cw, ch = t.ch;
    if (!tcache || tcache.W !== W || tcache.H !== H) tcache = { W, H, cv: titleBg(W, H) };
    ctx.drawImage(tcache.cv, 0, 0, W, H);
    // плывущий туман
    for (let i = 0; i < 6; i++) {
      const x = ((now * (0.006 + i * 0.002) + i * 400) % (W + 600)) - 300, y = H * (0.66 + (i % 3) * 0.09);
      const g = ctx.createRadialGradient(x, y, 0, x, y, H * 0.3);
      g.addColorStop(0, 'rgba(120,90,120,0.10)'); g.addColorStop(1, 'rgba(120,90,120,0)');
      ctx.fillStyle = g; ctx.fillRect(x - H * 0.3, y - H * 0.3, H * 0.6, H * 0.6);
    }
    // угли поднимаются снизу
    while (embers.length < 70) embers.push({ x: Math.random(), y: 1 + Math.random() * 0.5, v: 0.0004 + Math.random() * 0.0008, r: 0.6 + Math.random() * 1.8, p: Math.random() * 7 });
    ctx.globalCompositeOperation = 'lighter';
    for (const e of embers) {
      e.y -= e.v * 16; e.x += Math.sin(now / 900 + e.p) * 0.0004;
      if (e.y < 0.15) { e.y = 1.05; e.x = Math.random(); }
      const a = Math.min(1, (e.y - 0.15) * 2) * (0.6 + 0.4 * Math.sin(now / 200 + e.p));
      const x = e.x * W, y = e.y * H, rg = ctx.createRadialGradient(x, y, 0, x, y, e.r * 4);
      rg.addColorStop(0, 'rgba(255,190,110,' + a + ')'); rg.addColorStop(0.3, 'rgba(240,110,50,' + a * 0.5 + ')'); rg.addColorStop(1, 'rgba(200,60,30,0)');
      ctx.fillStyle = rg; ctx.fillRect(x - e.r * 4, y - e.r * 4, e.r * 8, e.r * 8);
    }
    ctx.globalCompositeOperation = 'source-over';
    // заголовок
    const fs = Math.min(W / 7.2, H * 0.15), ty = H * 0.25;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '700 ' + Math.round(fs) + 'px "JetBrains Mono", monospace';
    try { ctx.letterSpacing = Math.round(fs * 0.12) + 'px'; } catch (e) { /* старый браузер */ }
    ctx.save(); ctx.shadowColor = 'rgba(255,150,70,0.55)'; ctx.shadowBlur = fs * 0.4;
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillText('ECHOES', W / 2 + 3, ty + 4);
    ctx.restore();
    const g = ctx.createLinearGradient(0, ty - fs / 2, 0, ty + fs / 2);
    g.addColorStop(0, '#fff2d0'); g.addColorStop(0.45, '#f0c068'); g.addColorStop(0.55, '#b0702a'); g.addColorStop(1, '#f0b060');
    ctx.fillStyle = g; ctx.fillText('ECHOES', W / 2, ty);
    ctx.lineWidth = Math.max(1, fs / 40); ctx.strokeStyle = 'rgba(60,24,8,0.9)'; ctx.strokeText('ECHOES', W / 2, ty);
    const fs2 = fs * 0.3, ty2 = ty + fs * 0.72;
    ctx.font = '700 ' + Math.round(fs2) + 'px "JetBrains Mono", monospace';
    try { ctx.letterSpacing = Math.round(fs2 * 0.6) + 'px'; } catch (e) { /* */ }
    ctx.fillStyle = '#e8d0b0'; ctx.fillText('OF THE FALL', W / 2, ty2);
    const half = ctx.measureText('OF THE FALL').width / 2 + fs2 * 0.6;
    try { ctx.letterSpacing = '0px'; } catch (e) { /* */ }
    const lw = half + fs * 1.6, acc = '#f0c060';
    for (const sx of [-1, 1]) {
      const lg = ctx.createLinearGradient(W / 2 + sx * half, 0, W / 2 + sx * lw, 0); lg.addColorStop(0, rgba(acc, 0.9)); lg.addColorStop(1, rgba(acc, 0));
      ctx.fillStyle = lg; ctx.fillRect(Math.min(W / 2 + sx * half, W / 2 + sx * lw), ty2 - 1, lw - half, 2);
      gem(ctx, W / 2 + sx * half, ty2, fs2 * 0.35, acc);
    }
    ctx.font = Math.round(ch * 0.95) + 'px "JetBrains Mono", monospace'; ctx.fillStyle = 'rgba(220,200,190,0.75)';
    ctx.fillText(o.sub, W / 2, ty2 + fs * 0.42);
    // плашки меню
    const px = o.bx * cw, pw = o.bw * cw;
    for (const r of o.rows) {
      const y = r.y * ch - ch * 0.35, h = ch * 1.7;
      ctx.save(); ctx.shadowColor = r.on ? 'rgba(255,170,80,0.45)' : 'rgba(0,0,0,0.6)'; ctx.shadowBlur = r.on ? 18 : 8; ctx.shadowOffsetY = r.on ? 0 : 3;
      rr(ctx, px, y, pw, h, h * 0.25);
      const pg = ctx.createLinearGradient(0, y, 0, y + h);
      if (r.on) { pg.addColorStop(0, 'rgba(120,80,40,0.92)'); pg.addColorStop(0.5, 'rgba(70,40,24,0.92)'); pg.addColorStop(1, 'rgba(40,20,14,0.92)'); }
      else { pg.addColorStop(0, 'rgba(40,30,46,0.78)'); pg.addColorStop(1, 'rgba(14,10,18,0.82)'); }
      ctx.fillStyle = pg; ctx.fill(); ctx.restore();
      rr(ctx, px, y, pw, h, h * 0.25); texture(ctx, 0.35);
      ctx.lineWidth = r.on ? 1.6 : 1; ctx.strokeStyle = r.on ? '#f0c068' : 'rgba(200,170,130,0.35)'; rr(ctx, px, y, pw, h, h * 0.25); ctx.stroke();
      if (r.on) {
        ctx.fillStyle = 'rgba(255,240,200,0.18)'; ctx.fillRect(px + h * 0.3, y + 2, pw - h * 0.6, 1);
        gem(ctx, px, y + h / 2, ch * 0.42, acc); gem(ctx, px + pw, y + h / 2, ch * 0.42, acc);
      }
    }
    // виньетка
    const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.6)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  }

  const cache = new Map();
  E.Skin = {
    title: titlePaint,
    // готовые подложки кэшируются: перерисовка только при смене размера, темы или заголовка
    paint(ctx, t, p, SK) {
      if (p.kind === 'bare') return;
      const fn = p.kind === 'side' ? paintSide : p.kind === 'strip' ? paintStrip : p.kind === 'log' ? paintLog : paintBox;
      const pad = Math.ceil(t.ch * 2.5), dpr = t.dpr || 1;
      const key = [p.kind, p.w, p.h, t.cw, t.ch, dpr, p.title || '', (p.tx || 0) - p.x, p.fg || '', p.bg || '', p.base || '', p.flip ? 1 : 0, SK.panel, SK.accent, SK.border, SK.bar, SK.logbg].join('|');
      let c = cache.get(key);
      if (!c) {
        const W = p.w * t.cw + pad * 2, H = p.h * t.ch + pad * 2;
        const cv = document.createElement('canvas'); cv.width = Math.ceil(W * dpr); cv.height = Math.ceil(H * dpr);
        const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.translate(pad - p.x * t.cw, pad - p.y * t.ch);
        fn(g, t, p, SK);
        c = { cv, W, H };
        cache.set(key, c);
        if (cache.size > 40) cache.delete(cache.keys().next().value);
      }
      ctx.drawImage(c.cv, p.x * t.cw - pad, p.y * t.ch - pad, c.W, c.H);
    },
    // полоска значения: желобок, заливка с бликом, риски
    bar(ctx, x, y, w, h, k, col) {
      const bh = Math.max(6, h * 0.56), by = y + (h - bh) / 2, r = bh / 2;
      rr(ctx, x + 1, by, w - 2, bh, r); ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fill();
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,240,210,0.12)'; ctx.stroke();
      const fw = (w - 4) * k;
      if (fw > 1) {
        rr(ctx, x + 2, by + 1, Math.max(bh - 2, fw), bh - 2, r - 1);
        const g = ctx.createLinearGradient(0, by, 0, by + bh);
        g.addColorStop(0, mix(col, '#ffffff', 0.45)); g.addColorStop(0.45, col); g.addColorStop(1, shade(col, 0.5));
        ctx.fillStyle = g; ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(x + 2 + r * 0.6, by + 2, Math.max(0, fw - r * 1.2), 1);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      for (let i = 1; i < 10; i++) ctx.fillRect(Math.round(x + 2 + (w - 4) * i / 10), by + 2, 1, bh - 4);
    },
    // выбранная строка: светящаяся плашка с золотым краем слева
    sel(ctx, x, y, w, h, SK) {
      const acc = SK.accent;
      rr(ctx, x + 1, y + 1, w - 2, h - 2, h * 0.3);
      const g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, rgba(acc, 0.34)); g.addColorStop(0.35, rgba(acc, 0.16)); g.addColorStop(1, rgba(acc, 0.03));
      ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = 1; ctx.strokeStyle = rgba(acc, 0.35); ctx.stroke();
      ctx.fillStyle = mix(acc, '#fff4d0', 0.3); ctx.fillRect(x + 1, y + 2, 2.5, h - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(x + 4, y + 2, w - 8, 1);
    },
  };
})(window.EOF);
