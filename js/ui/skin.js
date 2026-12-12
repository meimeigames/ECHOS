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
  // где логотип и подпись (меню ставится ниже — js/ui/screens.js)
  function titleLayout(W, H) {
    const lw = Math.min(W * 0.8, H * 1.35, 1250), ly = Math.max(lw * 0.19, H * 0.22);
    return { lw, ly, subY: ly + lw * 0.135 };
  }
  // главное меню: абстрактный живой фон (js/ui/menubg.js), логотип с анимацией (js/ui/logo.js), строки меню
  function titlePaint(ctx, t, o) {
    const W = Math.round(t.cols * t.cw), H = Math.round(t.rows * t.ch), now = o.now, cw = t.cw, ch = t.ch;
    if (E.MenuBg) E.MenuBg.draw(ctx, W, H, now);
    else { ctx.fillStyle = '#05050a'; ctx.fillRect(0, 0, W, H); }
    // логотип
    const { lw, ly, subY } = titleLayout(W, H);
    if (E.Logo) E.Logo.draw(ctx, W / 2, ly, lw, now - (o.t0 || 0));
    const lt = now - (o.t0 || 0), fadeIn = Math.max(0, Math.min(1, (lt - 1500) / 900));
    // подпись
    ctx.save(); ctx.globalAlpha = fadeIn;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = Math.round(ch * 0.95) + 'px "JetBrains Mono", monospace'; ctx.fillStyle = 'rgba(232,222,206,0.72)';
    ctx.fillText(o.sub, W / 2, subY);
    // строки меню: без плашек — тонкий свет под выбранной и звёздочки по бокам
    const px = o.bx * cw, pw = o.bw * cw;
    for (const r of o.rows) {
      const y = r.y * ch + ch * 0.5;
      if (r.on) {
        const g = ctx.createLinearGradient(px, 0, px + pw, 0);
        g.addColorStop(0, 'rgba(255,230,190,0)'); g.addColorStop(0.5, 'rgba(255,230,190,0.16)'); g.addColorStop(1, 'rgba(255,230,190,0)');
        ctx.fillStyle = g; ctx.fillRect(px, y - ch * 0.85, pw, ch * 1.7);
        const lg = ctx.createLinearGradient(px, 0, px + pw, 0);
        lg.addColorStop(0, 'rgba(255,236,200,0)'); lg.addColorStop(0.5, 'rgba(255,236,200,0.75)'); lg.addColorStop(1, 'rgba(255,236,200,0)');
        ctx.fillStyle = lg; ctx.fillRect(px, y + ch * 0.82, pw, 1);
        const tw = 1 + 0.15 * Math.sin(now / 260);
        for (const sx of [px + pw * 0.08, px + pw * 0.92]) {
          ctx.save(); ctx.shadowColor = 'rgba(255,214,160,0.8)'; ctx.shadowBlur = ch * 0.6; ctx.fillStyle = 'rgb(255,246,230)';
          ctx.beginPath(); const R = ch * 0.42 * tw;
          for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, rr2 = k % 2 ? R * 0.16 : R; const qx = sx + Math.sin(a) * rr2, qy = y - Math.cos(a) * rr2; if (k) ctx.lineTo(qx, qy); else ctx.moveTo(qx, qy); }
          ctx.closePath(); ctx.fill(); ctx.restore();
        }
      } else {
        const g2 = ctx.createLinearGradient(px, 0, px + pw, 0); g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(0.5, 'rgba(0,0,0,0.3)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g2; ctx.fillRect(px, y - ch * 0.7, pw, ch * 1.4);
      }
    }
    ctx.restore();
  }

  const cache = new Map();
  E.Skin = {
    title: titlePaint,
    titleLayout,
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
