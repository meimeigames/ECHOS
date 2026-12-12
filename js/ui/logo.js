'use strict';
// Логотип INFINITEVENTUM: имя шрифтом Cinzel (большая «I» и капитель), наклонная орбита с разрывами
// (верхняя дуга уходит за буквы, нижняя — перед ними), четырёхлучевая звезда у правого края орбиты.
// Анимация: орбита прочерчивается, буквы проявляются по одной, звезда вспыхивает; потом по орбите
// бежит блик, звезда мерцает, по буквам изредка проходит полоса света.
(function (E) {
  const L = E.Logo = {};
  const TXT = 'Infiniteventum';
  const FONT = '"Cinzel", "Times New Roman", serif';
  const TAU = Math.PI * 2;
  const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3));
  const back = (x) => { if (x <= 0) return 0; if (x >= 1) return 1; const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  const rgba = (c, a) => 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';

  // орбита в долях ширины надписи (по наброску): центр, полуоси, наклон
  const ORB = { cx: 0.41, cy: 0.0, a: 0.34, b: 0.085, tilt: -0.37 };
  // две дуги: [от, до] в углах эллипса; 0 — правый конец, π — левый
  const ARCS = [[-2.28, 0.62], [1.32, Math.PI + 0.62]];
  function orbPt(o, th, ext) {
    const x = Math.cos(th) * o.a, y = Math.sin(th) * o.b;
    const c = Math.cos(o.tilt), s = Math.sin(o.tilt);
    return [o.x + (x * c - y * s) * ext, o.y + (x * s + y * c) * ext];
  }
  // дуга-серп: толще у кончиков эллипса, сходит на нет к концам
  function arcPath(ctx, o, th0, th1, w) {
    const n = 90, up = [], dn = [];
    for (let i = 0; i <= n; i++) {
      const k = i / n, th = th0 + (th1 - th0) * k;
      const p = orbPt(o, th, 1), q = orbPt(o, th + 0.002, 1);
      let nx = -(q[1] - p[1]), ny = q[0] - p[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      const tip = Math.pow(Math.abs(Math.cos(th)), 3); // у кончиков эллипса — толще
      const fade = Math.pow(Math.sin(Math.PI * k), 0.75);
      const hw = w * (0.18 + 0.82 * tip) * fade * 0.5;
      up.push([p[0] + nx * hw, p[1] + ny * hw]); dn.push([p[0] - nx * hw, p[1] - ny * hw]);
    }
    ctx.beginPath(); ctx.moveTo(up[0][0], up[0][1]);
    for (const p of up) ctx.lineTo(p[0], p[1]);
    for (let i = dn.length - 1; i >= 0; i--) ctx.lineTo(dn[i][0], dn[i][1]);
    ctx.closePath();
  }
  // четырёхлучевая звезда
  function star(ctx, x, y, r, rot) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = rot + i * Math.PI / 4, rr = i % 2 ? r * 0.13 : (i % 4 === 0 ? r : r * 0.82);
      const px = x + Math.sin(a) * rr, py = y - Math.cos(a) * rr;
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.closePath();
  }
  // хвостик-завиток (засечка «I» влево и «M» вправо, как на наброске)
  function swash(ctx, x0, y0, len, dir, w) {
    ctx.beginPath();
    ctx.moveTo(x0, y0 - w);
    ctx.quadraticCurveTo(x0 + dir * len * 0.45, y0 - w * 0.2, x0 + dir * len, y0 - len * 0.05);
    ctx.quadraticCurveTo(x0 + dir * len * 0.45, y0 + w * 0.9, x0, y0 + w * 0.5);
    ctx.closePath();
  }

  // раскладка букв для данного размера (кэш)
  let lay = null;
  function layout(ctx, width) {
    if (lay && lay.width === width) return lay;
    const fs = width * 0.118; // кегль подобран так, что надпись ≈ ширина
    ctx.save();
    ctx.font = '400 ' + fs + 'px ' + FONT;
    const ls = fs * 0.07, ch = [];
    let x = 0;
    for (let i = 0; i < TXT.length; i++) { const w = ctx.measureText(TXT[i]).width; ch.push({ c: TXT[i], x, w }); x += w + ls; }
    const tw = x - ls;
    const k = width / tw; // подгонка ровно под ширину
    const fs2 = fs * k;
    for (const c of ch) { c.x *= k; c.w *= k; }
    ctx.restore();
    lay = { width, fs: fs2, ch, tw: width };
    return lay;
  }

  // нарисовать логотип: (cx, cy) — центр надписи, width — её ширина, t — мс с начала показа
  L.draw = function (ctx, cx, cy, width, t, opt) {
    opt = opt || {};
    const col = opt.color || [238, 230, 218], glow = opt.glow || [255, 214, 160];
    const ly = layout(ctx, width), fs = ly.fs;
    const x0 = cx - width / 2, base = cy + fs * 0.34;
    const o = { x: x0 + width * ORB.cx, y: cy + width * ORB.cy, a: width * ORB.a, b: width * ORB.b, tilt: ORB.tilt + Math.sin(t / 5200) * 0.012 };
    const W0 = Math.max(1.4, width * 0.0115); // толщина орбиты
    const tOrb = ease((t - 150) / 1500), tStar = back((t - 1350) / 650), idle = Math.max(0, t - 2200);
    ctx.save();
    ctx.lineJoin = 'round';
    // дуги орбиты: верхняя — до букв, нижняя — после
    const drawArc = (k, front) => {
      const [a0, a1] = ARCS[k];
      const end = a0 + (a1 - a0) * tOrb;
      if (end <= a0 + 0.02) return;
      ctx.save();
      ctx.shadowColor = rgba(glow, 0.35); ctx.shadowBlur = W0 * 3;
      ctx.fillStyle = rgba(col, front ? 1 : 0.94);
      arcPath(ctx, o, a0, end, W0 * (0.35 + 0.65 * Math.min(1, tOrb * 1.3)));
      ctx.fill();
      ctx.restore();
      // блик бежит по дуге
      if (idle > 0) {
        const per = 6400, ph = ((idle + k * per * 0.5) % per) / per;
        if (ph < 0.6) {
          const kk = ph / 0.6, th = a0 + (a1 - a0) * kk, p = orbPt(o, th, 1);
          const a = Math.sin(Math.PI * kk) * 0.85;
          const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], W0 * 3.5);
          g.addColorStop(0, 'rgba(255,250,235,' + a + ')'); g.addColorStop(0.4, rgba(glow, a * 0.25)); g.addColorStop(1, rgba(glow, 0));
          ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(p[0] - W0 * 4, p[1] - W0 * 4, W0 * 8, W0 * 8);
          ctx.globalCompositeOperation = 'source-over';
        }
      }
    };
    drawArc(0, false);
    // буквы: проявляются по одной, чуть поднимаясь
    ctx.font = '400 ' + fs + 'px ' + FONT;
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    const sweep = idle > 0 ? ((idle % 9000) / 9000) * 1.8 - 0.4 : -1; // полоса света по буквам
    for (let i = 0; i < ly.ch.length; i++) {
      const c = ly.ch[i];
      const k = ease((t - 450 - i * 70) / 700);
      if (k <= 0) continue;
      const x = x0 + c.x, y = base + (1 - k) * fs * 0.12;
      ctx.save();
      ctx.globalAlpha = k;
      ctx.shadowColor = rgba(glow, 0.28 + 0.25 * (1 - k)); ctx.shadowBlur = fs * (0.12 + 0.4 * (1 - k));
      let fill = rgba(col, 1);
      if (sweep > -0.5) {
        const g = ctx.createLinearGradient(x0 + width * (sweep - 0.12), 0, x0 + width * (sweep + 0.12), fs);
        g.addColorStop(0, rgba(col, 1)); g.addColorStop(0.5, 'rgb(255,250,238)'); g.addColorStop(1, rgba(col, 1));
        fill = g;
      }
      ctx.fillStyle = fill;
      ctx.fillText(c.c, x, y);
      ctx.restore();
    }
    // хвостики у «I» и «M»
    const ks = ease((t - 900) / 800);
    if (ks > 0) {
      ctx.save(); ctx.globalAlpha = ks; ctx.fillStyle = rgba(col, 1);
      const f = ly.ch[0], m = ly.ch[ly.ch.length - 1];
      swash(ctx, x0 + f.x + f.w * 0.3, base - fs * 0.01, fs * 0.28 * ks, -1, fs * 0.022); ctx.fill();
      swash(ctx, x0 + m.x + m.w * 0.93, base - fs * 0.01, fs * 0.34 * ks, 1, fs * 0.022); ctx.fill();
      ctx.restore();
    }
    drawArc(1, true);
    // звезда у правого конца орбиты
    if (tStar > 0) {
      const tip = orbPt(o, 0, 1);
      const sx = tip[0] + width * 0.05, sy = tip[1] + width * 0.012;
      const tw = idle > 0 ? 1 + 0.08 * Math.sin(idle / 380) + 0.06 * Math.sin(idle / 1270) : 1;
      const r = width * 0.034 * tStar * tw;
      ctx.save();
      // вспышка при появлении и мягкий ореол
      const fl = Math.max(0, 1 - Math.abs((t - 1600) / 500));
      const halo = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * (1.6 + fl * 3));
      halo.addColorStop(0, rgba(glow, 0.14 + fl * 0.5)); halo.addColorStop(1, rgba(glow, 0));
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = halo; ctx.fillRect(sx - r * 6, sy - r * 6, r * 12, r * 12);
      if (fl > 0) { ctx.strokeStyle = 'rgba(255,245,225,' + fl * 0.7 + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(sx - r * 5 * fl, sy); ctx.lineTo(sx + r * 5 * fl, sy); ctx.moveTo(sx, sy - r * 4 * fl); ctx.lineTo(sx, sy + r * 4 * fl); ctx.stroke(); }
      ctx.globalCompositeOperation = 'source-over';
      ctx.shadowColor = rgba(glow, 0.6); ctx.shadowBlur = r * 0.8;
      ctx.fillStyle = 'rgb(250,244,234)';
      star(ctx, sx, sy, r, idle > 0 ? Math.sin(idle / 2600) * 0.05 : 0); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  };
  L.DONE = 2200; // через столько мс логотип полностью проявлен

  // значок: «I» в орбите со звездой (для иконки приложения)
  L.icon = function (ctx, S, opt) {
    opt = opt || {};
    const col = [238, 230, 218];
    if (!opt.clear) {
      const g = ctx.createRadialGradient(S * 0.5, S * 0.45, 0, S * 0.5, S * 0.5, S * 0.72);
      g.addColorStop(0, '#1c1830'); g.addColorStop(1, '#07060c');
      ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
    }
    const o = { x: S * 0.5, y: S * 0.52, a: S * 0.4, b: S * 0.12, tilt: -0.5 };
    ctx.fillStyle = rgba(col, 1);
    arcPath(ctx, o, -2.28, 0.62, S * 0.07); ctx.fill();
    ctx.font = '400 ' + Math.round(S * 0.62) + 'px ' + FONT;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.save(); ctx.shadowColor = 'rgba(255,214,160,0.35)'; ctx.shadowBlur = S * 0.04;
    ctx.fillText('I', S * 0.5, S * 0.56); ctx.restore();
    arcPath(ctx, o, 1.32, Math.PI + 0.62, S * 0.07); ctx.fill();
    const tip = orbPt(o, 0, 1);
    ctx.fillStyle = 'rgb(250,244,234)';
    star(ctx, tip[0] - S * 0.01, tip[1] - S * 0.15, S * 0.11, 0); ctx.fill();
  };
})(window.EOF);
