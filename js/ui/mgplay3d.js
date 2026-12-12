'use strict';
// Промысел руками (js/ui/mgplay.js) — в объёме, как остальные мини-игры: своя камера, свет,
// частицы, тряска, стеклянные шкалы и кнопки, которые можно держать пальцем.
//   взлом   — латунный замок в разрезе на дубовой двери: пружины, штифты, линия разлома, отмычка;
//   рыбалка — закатное озеро с мостков: удилище гнётся, леска звенит, рыба режет воду и выпрыгивает;
//   рубка   — сосна посреди поляны: подруб клином, запил щелью, топор в замахе, дерево валится;
//   кирка   — стена штольни из камней при фонаре: выемки, блёстки руды, пыль из пустот, обвал;
//   травы   — луг и земля в разрезе: корни видны, где копал, стебель тянется и дрожит.
// UI.MGP3.frame(ctx, t, o, g, st, held, GM, now) рисует кадр и возвращает места кнопок (в пикселях);
// UI.MGP3.pick(g, x, y) — какая клетка под пальцем (стена, земля).
(function (E) {
  const UI = E.UI;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k;
  let K = null, c = null, W = 0, H = 0, u = 12;
  const P = (x, y, z) => K.P(x, y, z), sc = (p) => K.sc(p);
  // детерминированный шум для формы камней и комьев
  const hash = (a, b, s) => { let h = (a * 374761393 + b * 668265263 + (s || 0) * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

  // ---------- общие части интерфейса ----------
  function wrap(s, maxW) {
    const words = String(s || '').split(' '), out = [''];
    for (const w of words) { const l = out[out.length - 1], tr = (l ? l + ' ' : '') + w; if (c.measureText(tr).width > maxW && l) out.push(w); else out[out.length - 1] = tr; }
    return out;
  }
  function font(px, t, o) { c.font = ((o && o.w) || '600') + ' ' + Math.round(px) + 'px ' + (o && o.serif ? 'Georgia, "Times New Roman", serif' : t.family || 'serif'); }
  // стеклянная трубка-шкала: зелёная полоса — «как надо», красная шапка — «перебор»
  function tube(x, y, w, h, v, cols, label, t, o) {
    o = o || {};
    c.save(); c.shadowColor = 'rgba(0,0,0,0.7)'; c.shadowBlur = u; K.rr(x - u * 0.5, y - u * 0.5, w + u, h + u, u * 0.8); c.fillStyle = 'rgba(28,20,14,0.86)'; c.fill(); c.restore();
    K.rr(x - u * 0.5, y - u * 0.5, w + u, h + u, u * 0.8); c.lineWidth = 1.5; c.strokeStyle = 'rgba(232,200,120,0.55)'; c.stroke();
    if (o.band) { K.rr(x + 1, y + h * (1 - o.band[1]), w - 2, h * (o.band[1] - o.band[0]), u * 0.3); c.fillStyle = 'rgba(120,230,120,0.16)'; c.fill(); c.lineWidth = 1; c.strokeStyle = 'rgba(160,255,160,0.45)'; c.stroke(); }
    if (o.red) { c.fillStyle = 'rgba(255,80,60,0.22)'; c.fillRect(x + 1, y, w - 2, h * o.red); }
    const vv = clamp(v, 0, 1), fh = h * vv;
    if (fh > 1) {
      const g = c.createLinearGradient(0, y + h, 0, y + h - fh); g.addColorStop(0, cols[0]); g.addColorStop(1, cols[1]);
      K.rr(x + 2, y + h - fh, w - 4, fh, Math.min(u * 0.4, fh / 2)); c.fillStyle = g; c.fill();
      K.glowAt(x + w / 2, y + h - fh, w * 1.2, cols[1], o.glow == null ? 0.35 : o.glow);
    }
    const gl = c.createLinearGradient(x, 0, x + w, 0); gl.addColorStop(0, 'rgba(255,255,255,0.03)'); gl.addColorStop(0.3, 'rgba(255,255,255,0.18)'); gl.addColorStop(0.5, 'rgba(255,255,255,0.04)'); gl.addColorStop(1, 'rgba(255,255,255,0.02)');
    K.rr(x, y, w, h, u * 0.45); c.fillStyle = gl; c.fill();
    if (label) K.txt(label, x + w / 2, y + h + u * 1.3, u * 0.8, '#e8dcc0', t);
  }
  // горизонтальная полоса
  function bar(x, y, w, h, v, cols, label, t, icon) {
    K.rr(x, y, w, h, h / 2); c.fillStyle = 'rgba(20,14,10,0.86)'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = 'rgba(232,200,120,0.5)'; c.stroke();
    const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, cols[0]); g.addColorStop(1, cols[1]);
    const fw = Math.max(0, (w - 4) * clamp(v, 0, 1)); if (fw > 1) { K.rr(x + 2, y + 2, fw, h - 4, (h - 4) / 2); c.fillStyle = g; c.fill(); }
    if (label) K.txt(label, x - u * 0.8, y + h / 2, u * 0.85, '#e8dcc0', t, { al: 'right' });
    if (icon) icon(x + 2 + fw, y + h / 2);
  }
  // плашки состояния: [подпись, значение, цвет]
  function chips(list, y, t) {
    font(u * 0.9, t);
    const pad = u * 0.8, ws = list.map(([a, b]) => c.measureText(a + ' ' + b).width + pad * 2), gap = u * 0.7, tot = ws.reduce((s, w) => s + w, 0) + gap * (list.length - 1);
    let x = W / 2 - tot / 2;
    list.forEach(([a, b, col], i) => {
      const w = ws[i];
      K.rr(x, y - u * 0.85, w, u * 1.7, u * 0.85); c.fillStyle = 'rgba(16,12,10,0.72)'; c.fill(); c.lineWidth = 1; c.strokeStyle = 'rgba(232,200,120,0.35)'; c.stroke();
      const aw = c.measureText(a + ' ').width;
      K.txt(a, x + pad, y, u * 0.9, 'rgba(230,215,190,0.75)', t, { al: 'left' });
      K.txt(String(b), x + pad + aw, y, u * 0.9, col || '#ffe8a8', t, { al: 'left', w: '700' });
      x += w + gap;
    });
  }
  // кнопки внизу: держать пальцем или мышью; возвращает места
  function buttons(bs, held, t) {
    const n = bs.length, gap = u * 0.7, bw = Math.min(u * 10.5, (Math.min(W, u * 80) - gap * (n - 1)) / n), bh = u * 2.5, tot = n * bw + gap * (n - 1);
    let x = W / 2 - tot / 2; const y = H - bh - u * 0.9, out = [];
    for (const b of bs) {
      const on = !!held[b.id];
      c.save(); c.shadowColor = on ? 'rgba(255,210,120,0.6)' : 'rgba(0,0,0,0.6)'; c.shadowBlur = on ? u * 1.2 : u * 0.6;
      K.rr(x, y, bw, bh, bh / 2);
      const g = c.createLinearGradient(0, y, 0, y + bh);
      if (on) { g.addColorStop(0, '#8a6a30'); g.addColorStop(1, '#4a3418'); } else { g.addColorStop(0, 'rgba(60,46,36,0.92)'); g.addColorStop(1, 'rgba(26,20,16,0.92)'); }
      c.fillStyle = g; c.fill(); c.restore();
      K.rr(x, y, bw, bh, bh / 2); c.lineWidth = 1.5; c.strokeStyle = on ? '#ffe0a0' : 'rgba(232,200,120,0.55)'; c.stroke();
      K.rr(x + 3, y + 2, bw - 6, bh * 0.42, bh / 3); c.fillStyle = 'rgba(255,255,255,0.06)'; c.fill();
      K.txt(b.lab, x + bw / 2, y + bh / 2, u * (b.lab.length > 9 ? 0.85 : 1.0), on ? '#fff4d0' : '#f0dca8', t, { w: '700' });
      if (b.key) K.txt(b.key, x + bw / 2, y - u * 0.55, u * 0.62, 'rgba(220,200,170,0.55)', t);
      out.push({ id: b.id, x, y, w: bw, h: bh });
      x += bw + gap;
    }
    return out;
  }
  function header(t, o, hint) {
    const hg = c.createLinearGradient(0, 0, 0, u * 7.5); hg.addColorStop(0, 'rgba(0,0,0,0.62)'); hg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = hg; c.fillRect(0, 0, W, u * 7.5);
    K.txt(o.title, W / 2, u * 1.7, u * 1.7, '#f4dca0', t, { serif: true, w: '700' });
    font(u * 0.9, t);
    const lines = wrap(hint, Math.min(W - u * 4, u * 62)).slice(0, 3);
    lines.forEach((l, i) => K.txt(l, W / 2, u * 3.4 + i * u * 1.15, u * 0.9, 'rgba(240,230,210,0.9)', t));
    K.txt('Esc — бросить', W - u * 1.2, u * 1.2, u * 0.75, 'rgba(220,200,170,0.6)', t, { al: 'right' });
  }
  function footer() { const g = c.createLinearGradient(0, H - u * 9, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.7)'); c.fillStyle = g; c.fillRect(0, H - u * 9, W, u * 9); }
  function flashFx(st, now, t) {
    const fl = st.flash && now - st.flash.t < 900 ? st.flash : null;
    if (fl) {
      const a = 1 - (now - fl.t) / 900, col = fl.good ? (fl.perfect ? '#ffe68a' : '#a8f0a0') : '#ff8a7a';
      const vg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, K.rgba(fl.good ? (fl.perfect ? '#ffd860' : '#80e080') : '#ff4030', 0.32 * a)); c.fillStyle = vg; c.fillRect(0, 0, W, H);
      c.save(); c.globalAlpha = Math.min(1, a * 1.6); K.txt(fl.text || (fl.good ? 'Есть!' : 'Мимо'), W / 2, H * 0.27 - (1 - a) * u * 2, u * 2.1, col, t, { serif: true, w: '700' }); c.restore();
    }
    if (st.msg) { const g = c.createLinearGradient(0, H * 0.4, 0, H * 0.4 + u * 5); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,0.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, H * 0.4, W, u * 5); K.txt(st.msg, W / 2, H * 0.4 + u * 2.5, u * 2.8, st.msg === 'Не вышло.' ? '#ff9a80' : '#ffe08a', t, { serif: true, w: '700' }); }
  }
  // плавающие слова над местом удара («звон», «гул», «щёлк»)
  function words(ss, now, t) {
    ss.words = (ss.words || []).filter((w) => now - w.t < 1300);
    for (const w of ss.words) { const k = (now - w.t) / 1300, p = P(w.p[0], w.p[1] + k * 0.5, w.p[2]); c.save(); c.globalAlpha = 1 - k * k; K.txt(w.s, p[0], p[1], u * (1.1 + 0.2 * (1 - k)), w.col, t, { serif: true, w: '700' }); c.restore(); }
  }
  // металлический штифт/брусок в экранной плоскости: градиент поперёк, блик
  function bar3(x, y0, y1, z, r, stops, o) {
    const a = P(x - r, y1, z), b = P(x + r, y1, z), d = P(x - r, y0, z), e = P(x + r, y0, z);
    const g = c.createLinearGradient(a[0], 0, b[0], 0); stops.forEach(([k, col]) => g.addColorStop(k, col));
    c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(e[0], e[1]);
    if (o && o.point) { const m = P(x, y0 - r * 1.3, z); c.lineTo(m[0], m[1]); }
    c.lineTo(d[0], d[1]); c.closePath(); c.fillStyle = g; c.fill(); c.lineWidth = 1; c.strokeStyle = 'rgba(0,0,0,0.55)'; c.stroke();
  }
  const STEEL = [[0, '#5e646e'], [0.35, '#e6eaf0'], [0.55, '#b8bec8'], [1, '#666c76']];
  const BRASS = [[0, '#7a5a1c'], [0.35, '#ffe08a'], [0.55, '#d8b050'], [1, '#7a5a20']];
  const BRASS_SET = [[0, '#a07820'], [0.35, '#fff4c0'], [0.55, '#ffd860'], [1, '#a07a22']];

  // =====================================================================
  const SC = {};
  // ---------------------------- ВЗЛОМ ----------------------------------
  SC.lock = {
    cam: [[0, 0.15, 6.4], [0, 0.05, 0], 1.25],
    env(R) {
      c.fillStyle = '#1a120c'; c.fillRect(0, 0, W, H);
      // дубовые доски двери
      for (let i = 0; i < 11; i++) {
        const x = -5.5 + i; K.fillP([[x, -4, -0.6], [x + 0.98, -4, -0.6], [x + 0.98, 4, -0.6], [x, 4, -0.6]], ['#4a2e18', '#563620', '#3e2614', '#50321c'][i % 4], 'rgba(0,0,0,0.6)', 1);
        for (let k = 0; k < 9; k++) { const y = -4 + R() * 8, l = 0.4 + R() * 1.4; K.line3([x + 0.1 + R() * 0.8, y, -0.59], [x + 0.1 + R() * 0.8, y + l, -0.59], 'rgba(20,10,4,0.35)', 0.01); }
      }
      // кованые полосы с гвоздями
      for (const y of [-2.9, 2.9]) { K.box(-5.5, y - 0.22, -0.6, 5.5, y + 0.22, -0.52, '#2a2a2e', { line: '#101012' }); for (let x = -5; x <= 5; x += 1.25) K.sphere(x, y, -0.5, 0.07, '#5a5a62'); }
      // накладка
      K.box(-2.9, -2.05, -0.52, 2.9, 2.05, -0.36, '#8a6e38', { line: '#2a1e0c', front: '#9a7c40' });
      for (const [x, y] of [[-2.6, 1.75], [2.6, 1.75], [-2.6, -1.75], [2.6, -1.75]]) K.sphere(x, y, -0.33, 0.1, '#d8b870');
      // корпус замка в разрезе: задняя стенка каналов
      const bg = P(-2.5, 1.55, -0.34), bd = P(2.5, -1.35, -0.34);
      const g = c.createLinearGradient(0, bg[1], 0, bd[1]); g.addColorStop(0, '#6a5228'); g.addColorStop(1, '#3a2a12');
      K.fillP([[-2.5, -1.35, -0.34], [2.5, -1.35, -0.34], [2.5, 1.55, -0.34], [-2.5, 1.55, -0.34]], g, '#1a1208', 1.5);
      K.glow3(-3.6, 3.2, 1, 7, '#ffb060', 0.16);
    },
    draw(t, g, st, held, now, ss) {
      const n = g.n, x0 = -2.0, span = 4.0, colW = span / n, top = 1.35, shear = 0.25, plugB = -1.1, R = (top - shear) * 0.42;
      const X = (i) => x0 + colW * (i + 0.5);
      // события: щелчок, срыв, изгиб
      const pv = ss.pv || (ss.pv = { bi: g.bi, over: g.over, broke: g.broke });
      if (g.bi > pv.bi) { const i = g.order[g.bi - 1], x = X(i); K.burst(ss, 22, [x, shear, 0.2], ['#ffe080', '#fff4c0', '#ffd040'], 1.6, 2.2, 0.035, 0.8, 4, 1); ss.words.push({ s: 'щёлк', p: [x, shear + 0.5, 0.3], col: '#ffe08a', t: now }); ss.shake = 0.35; }
      if (g.over > pv.over) { const x = X(g.cur); K.burst(ss, 14, [x, shear, 0.2], ['#c8ccd8', '#ffffff', '#ff9a60'], 2.2, 2.5, 0.025, 0.6, 6, 1); ss.words.push({ s: 'дзынь', p: [x, top, 0.3], col: '#ff9a80', t: now }); ss.shake = 0.6; }
      if (g.broke > pv.broke) { K.burst(ss, 18, [-2.3, plugB - 0.2, 0.3], ['#c8ccd8', '#ff7a50'], 2.6, 2, 0.03, 0.7, 6, 1); ss.shake = 1; }
      pv.bi = g.bi; pv.over = g.over; pv.broke = g.broke;
      // каналы, пружины, штифты
      for (let i = 0; i < n; i++) {
        const p = g.pins[i], x = X(i), pr = colW * 0.17, shk = (Math.random() - 0.5) * p.shake * 0.05;
        const lift = p.set ? p.h : p.lift, keyTop = shear + p.h * R - lift * R, drvTop = top - 0.45 - lift * R;
        // канал
        const a = P(x - pr * 1.35, top + 0.1, -0.3), b = P(x + pr * 1.35, plugB, -0.3), cg = c.createLinearGradient(a[0], 0, b[0], 0); cg.addColorStop(0, '#0c0804'); cg.addColorStop(0.5, '#24180c'); cg.addColorStop(1, '#0c0804');
        c.fillStyle = cg; c.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
        if (i === g.cur) K.glow3(x, (top + shear) / 2, 0, 1.3, '#ffe0a0', 0.18);
        // пружина
        const zz = [], N = 10; for (let k = 0; k <= N; k++) zz.push([x + shk + (k % 2 ? pr : -pr) * (k === 0 || k === N ? 0 : 0.95), top + 0.05 - (top + 0.05 - drvTop) * k / N, 0]);
        for (let k = 0; k < N; k++) K.line3(zz[k], zz[k + 1], k % 2 ? '#b0b4c0' : '#e8ecf4', 0.022);
        // верхний штифт — сталь, нижний — латунь
        bar3(x + shk, keyTop, drvTop, 0, pr, STEEL);
        bar3(x + shk, plugB + 0.15, keyTop, 0.01, pr, p.set ? BRASS_SET : BRASS, { point: true });
      }
      // цилиндр (пробка) закрывает всё ниже линии разлома — что внутри, видно только по выходу наверх
      const pa = P(-2.45, shear, 0.05), pb = P(2.45, plugB - 0.15, 0.05);
      const pg = c.createLinearGradient(0, pa[1], 0, pb[1]); pg.addColorStop(0, '#9a7a38'); pg.addColorStop(0.18, '#f0d080'); pg.addColorStop(0.45, '#c8a050'); pg.addColorStop(1, '#5a4018');
      K.rr(pa[0], pa[1], pb[0] - pa[0], pb[1] - pa[1], 6); c.fillStyle = pg; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#2a1e0a'; c.stroke();
      for (let k = 0; k < 14; k++) { const y = lerp(pa[1] + 4, pb[1] - 4, hash(k, 3)); c.strokeStyle = 'rgba(90,60,20,0.18)'; c.lineWidth = 1; c.beginPath(); c.moveTo(pa[0] + 8, y); c.lineTo(pb[0] - 8, y); c.stroke(); }
      // скважина
      const kw = P(-2.45, plugB + 0.2, 0.06), kw2 = P(2.2, plugB + 0.42, 0.06);
      c.fillStyle = '#120c06'; c.beginPath(); c.moveTo(kw[0], kw[1]); c.lineTo(kw2[0], kw[1]); c.lineTo(kw2[0], kw2[1]); c.lineTo(kw[0] + (kw2[0] - kw[0]) * 0.15, kw2[1]); c.closePath(); c.fill();
      // линия разлома: стоящие штифты — светятся
      K.line3([-2.45, shear, 0.06], [2.45, shear, 0.06], 'rgba(30,20,8,0.9)', 0.02);
      for (let i = 0; i < n; i++) if (g.pins[i].set) { const x = X(i); K.line3([x - colW * 0.28, shear, 0.07], [x + colW * 0.28, shear, 0.07], '#fff0a0', 0.04); K.glow3(x, shear, 0.1, 0.6, '#ffd860', 0.5); }
      // что почуяла рука
      for (let i = 0; i < n; i++) {
        const f = g.felt[i]; if (!f) continue;
        const p = P(X(i), top + 0.35, 0.1);
        K.txt(f, p[0], p[1], u * 0.82, f === 'тугой' ? '#ffc870' : f === 'стоит' ? '#ffe890' : '#a8c0d8', t, { serif: true });
      }
      // отмычка — из скважины под текущий штифт, кончик поднимается
      const cp = g.pins[g.cur], cx = X(g.cur), lift = cp.set ? 0 : cp.lift, tip = [cx, plugB + 0.36 + lift * 0.5, 0.12], kink = [cx - 0.35, plugB + 0.3, 0.12];
      K.line3([-4.2, plugB + 0.15, 0.12], kink, '#9aa0aa', 0.06); K.line3([-4.2, plugB + 0.17, 0.13], kink, '#eef2f8', 0.025);
      K.line3(kink, tip, '#dfe4ec', 0.05); K.glow3(tip[0], tip[1], tip[2], 0.25, '#ffffff', 0.4);
      K.box(-4.9, plugB, 0.05, -4.1, plugB + 0.32, 0.2, '#3a2a22', { line: '#120a06' });
      // натяжитель: дрожит и краснеет от изгиба
      const sw = (Math.random() - 0.5) * g.strain * 0.05, scol = g.strain > 0.7 ? '#ff8a6a' : g.strain > 0.4 ? '#e0b090' : '#a8acb8';
      K.line3([-4.2, plugB - 0.35 + sw, 0.12], [-2.6, plugB - 0.35 + sw, 0.12], scol, 0.07); K.line3([-2.6, plugB - 0.35 + sw, 0.12], [-2.6, plugB + 0.05, 0.12], scol, 0.07);
      if (g.strain > 0.7) K.glow3(-2.6, plugB - 0.2, 0.12, 0.6, '#ff6040', 0.35 * (0.5 + 0.5 * Math.sin(now / 80)));
      // свет фонаря
      const lg = c.createRadialGradient(W * 0.2, H * 0.1, 0, W * 0.2, H * 0.1, W * 0.7); lg.addColorStop(0, 'rgba(255,190,110,0.10)'); lg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = lg; c.fillRect(0, 0, W, H);
    },
    hud(t, g, st, held, now, o) {
      const th = H * 0.42, tw = u * 2.4, tx = W - u * 9.5, ty = H * 0.24;
      tube(tx, ty, tw, th, g.force, g.force > 0.85 ? ['#c04020', '#ff8a6a'] : g.force > 0.5 ? ['#a07020', '#ffd070'] : ['#3a7ab0', '#a0d8ff'], 'упор', t);
      tube(tx + tw + u * 2.2, ty, tw, th, g.strain, ['#7a3aa0', g.strain > 0.7 ? '#ff7a6a' : '#d0a8ff'], 'изгиб', t, { red: 0.3 });
      // штифты-точки
      const pins = Array.from({ length: g.n }, (_, i) => (i < g.bi ? '●' : '○')).join(' ');
      chips([['Штифты', pins, '#ffd870'], ['Отмычка', ['цела', 'гнётся', 'еле жива', 'сломана'][Math.min(3, g.broke)], g.broke ? '#ff9a80' : '#c8f0b0'], ['Срывов', g.over, g.over ? '#ff9a80' : '#e8dcc0']], H - u * 5.6, t);
    },
  };

  // ---------------------------- РЫБАЛКА --------------------------------
  SC.reel = {
    cam: [[0, 1.75, 3.6], [0, 0.35, -8], 1.15],
    env(R) {
      const hz = K.horizon(); K.sky('#2a2050', '#c86a50', '#f8c070', hz);
      const sp = P(-4, 3.2, -60); K.glowAt(sp[0], sp[1], H * 0.4, '#ffb060', 0.5); c.fillStyle = '#fff0c0'; c.beginPath(); c.arc(sp[0], sp[1], H * 0.055, 0, TAU); c.fill();
      for (let i = 0; i < 5; i++) { const y = sp[1] - H * 0.12 + i * H * 0.03; c.fillStyle = 'rgba(80,40,70,' + (0.25 + i * 0.05) + ')'; c.beginPath(); c.ellipse(W * (0.2 + R() * 0.6), y, W * (0.12 + R() * 0.1), H * 0.008, 0, 0, TAU); c.fill(); }
      K.hills(80, 7, '#3e2c46', R, 11); K.hills(60, 5, '#2a1e32', R, 13);
      for (let i = 0; i < 40; i++) K.tree(-48 + R() * 96, -44 - R() * 8, 3 + R() * 2.5, '#1e1626', R);
      const g = c.createLinearGradient(0, hz, 0, H); g.addColorStop(0, '#f0a878'); g.addColorStop(0.12, '#b87a80'); g.addColorStop(0.45, '#4e5078'); g.addColorStop(1, '#1a2640'); c.fillStyle = g; c.fillRect(0, hz, W, H - hz);
      // солнечная дорожка
      for (let i = 0; i < 90; i++) { const z = -3 - R() * 45, x = -4 + (R() - 0.5) * (2 + z * -0.12), p = P(x, 0, z), s = sc(p) * (0.25 + R() * 0.7); c.fillStyle = 'rgba(255,200,140,' + (0.12 + R() * 0.35) + ')'; c.fillRect(p[0] - s, p[1], s * 2, Math.max(1, s * 0.05)); }
      // отражение солнца — столбом к мосткам
      for (let i = 0; i < 70; i++) { const z = -2 - Math.pow(R(), 0.7) * 50, x = -4 * (z / -60) + (R() - 0.5) * (0.4 + -z * 0.03), p = P(x, 0, z), s = sc(p) * (0.4 + R() * 0.9); c.fillStyle = 'rgba(255,' + Math.round(190 + R() * 50) + ',140,' + (0.25 + R() * 0.45) + ')'; c.fillRect(p[0] - s, p[1], s * 2, Math.max(1, s * 0.06)); }
      // тростник по краям
      for (let i = 0; i < 46; i++) { const side = i % 2 ? 1 : -1, z = -1.5 - R() * 5, x = side * (2.4 - z * 0.55 + R() * 2.5); K.line3([x, -0.1, z], [x + (R() - 0.5) * 0.3, 0.9 + R() * 1.2, z], ['#2a2a22', '#3a3424', '#1e1e18'][i % 3], 0.025); }
      // мостки
      for (let i = 0; i < 7; i++) K.box(-1.4 + i * 0.4, 0.2, 1.4, -1.04 + i * 0.4, 0.3, 4.4, '#5a3a22', { top: i % 2 ? '#6a4a2a' : '#62442a' });
      for (const sx of [-1.45, 1.4]) K.cyl('y', -0.6, 0.55, sx, 1.6, 0.09, '#4a3020', { n: 8 });
    },
    draw(t, g, st, held, now, ss) {
      const fz = lerp(-19, -2.6, 1 - g.dist), fx = g.fx * (2.2 + (1 - g.dist) * 0.4) * (0.6 + 0.4 * (1 - g.dist)) * 1.6;
      // блики по воде — движутся
      for (let i = 0; i < 26; i++) { const z = -2 - ((i * 7.3 + now / 900) % 30), x = Math.sin(i * 12.9 + now / 1300) * 4, p = P(x, 0, z), s = sc(p) * 0.4; c.fillStyle = 'rgba(255,220,170,' + (0.1 + 0.15 * Math.sin(now / 300 + i)) + ')'; c.fillRect(p[0] - s, p[1], s * 2, Math.max(1, s * 0.05)); }
      // смена поведения: рывок — бурун и иногда прыжок
      if (ss.phase !== g.phase) { if (g.phase === 'run') { K.burst(ss, 16, [fx, 0, fz], ['#e8f4ff', '#a8d0f0', '#ffffff'], 1.2, 3, 0.06, 0.8, 7, 2); if (g.S > 0.35 && Math.random() < 0.45) ss.jump = { t: now, x: fx, z: fz, d: g.dirT }; } ss.phase = g.phase; }
      if (g.phase === 'run' && Math.random() < 0.35) K.burst(ss, 2, [fx - g.dirT * 0.2, 0.02, fz], ['#dff0ff', '#ffffff'], 0.6, 1.4, 0.04, 0.5, 6, 2);
      // круги
      if (!ss.rip || now - ss.ripT > (g.phase === 'run' ? 260 : 900)) { ss.rip = (ss.rip || []).concat([{ t: now, x: fx, z: fz }]).slice(-7); ss.ripT = now; }
      for (const r of ss.rip) { const k = (now - r.t) / 1700; if (k > 1) continue; const pts = []; for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; pts.push([r.x + Math.cos(a) * (0.1 + k * 1.1), 0, r.z + Math.sin(a) * (0.1 + k * 0.8)]); } K.fillP(pts, null, 'rgba(220,240,255,' + (0.5 * (1 - k)) + ')', 1.2); }
      // след буруна
      if (g.phase === 'run') for (const s of [-1, 1]) K.line3([fx, 0.01, fz], [fx - g.dirT * 1.2, 0.01, fz + s * 0.5], 'rgba(230,245,255,0.45)', 0.02);
      // рыба под водой
      const fp = P(fx, -0.08, fz), fs = sc(fp) * (0.55 + (g.big ? 0.25 : 0));
      c.save(); c.globalAlpha = 0.55; c.translate(fp[0], fp[1]); c.scale(g.fv < 0 ? -1 : 1, 1); c.fillStyle = '#0a1420';
      c.beginPath(); c.ellipse(0, 0, fs * 0.5, fs * 0.13, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(-fs * 0.42, 0); c.lineTo(-fs * 0.72, -fs * 0.15); c.lineTo(-fs * 0.72, fs * 0.15); c.closePath(); c.fill(); c.restore();
      // прыжок: серебристая дуга
      let jy = 0;
      if (ss.jump && now - ss.jump.t < 700) {
        const k = (now - ss.jump.t) / 700; jy = Math.sin(k * Math.PI) * 0.9;
        const jx = ss.jump.x + ss.jump.d * k * 0.8, p = P(jx, jy, ss.jump.z), s = sc(p) * (g.big ? 0.8 : 0.6), ang = (0.5 - k) * 1.6 * ss.jump.d;
        c.save(); c.translate(p[0], p[1]); c.rotate(-ang); c.scale(ss.jump.d, 1);
        const fg = c.createLinearGradient(0, -s * 0.2, 0, s * 0.2); fg.addColorStop(0, '#5a7a8a'); fg.addColorStop(0.45, '#e8f0f4'); fg.addColorStop(1, '#a8b8c0');
        c.fillStyle = fg; c.beginPath(); c.ellipse(0, 0, s * 0.5, s * 0.16, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(-s * 0.42, 0); c.lineTo(-s * 0.75, -s * 0.2); c.lineTo(-s * 0.68, 0); c.lineTo(-s * 0.75, s * 0.2); c.closePath(); c.fill();
        c.fillStyle = '#101418'; c.beginPath(); c.arc(s * 0.34, -s * 0.03, s * 0.03, 0, TAU); c.fill(); c.restore();
        if (k > 0.85 && !ss.jump.sp) { ss.jump.sp = 1; K.burst(ss, 20, [jx, 0, ss.jump.z], ['#ffffff', '#cfe8ff'], 1.6, 3.4, 0.06, 0.9, 7, 2); }
      }
      // удилище: изгиб от натяжения, кончик в сторону ведения
      const T = clamp(g.T, 0, 1.1), butt = P(0.55, 0.15, 2.6), mid = P(0.55 + g.rod * 0.5, 1.5 - T * 0.2, 0.4), tipW = [0.55 + g.rod * 1.6 + g.fx * T * 0.3, 2.5 - T * 0.9, -0.9 - T * 0.4], tp = P(tipW[0], tipW[1], tipW[2]);
      const vib = g.T > 0.85 ? (Math.random() - 0.5) * 4 : 0;
      const segs = 18;
      for (let i = 0; i < segs; i++) {
        const k0 = i / segs, k1 = (i + 1) / segs, q = (k) => [lerp(lerp(butt[0], mid[0], k), lerp(mid[0], tp[0] + vib, k), k), lerp(lerp(butt[1], mid[1], k), lerp(mid[1], tp[1], k), k)];
        const a = q(k0), b = q(k1); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineWidth = lerp(u * 0.75, u * 0.12, k0); c.strokeStyle = i < 4 ? '#c8a070' : i % 5 === 0 ? '#2a1a10' : '#7a4a24'; c.lineCap = 'round'; c.stroke();
      }
      // катушка
      const rl = P(0.6, 0.85, 1.2), rs = sc(rl) * 0.07;
      c.fillStyle = '#3a3a42'; c.beginPath(); c.arc(rl[0] + rs, rl[1], rs, 0, TAU); c.fill(); c.strokeStyle = '#a8acb8'; c.lineWidth = 2; c.stroke();
      const sa = held.A ? now / 60 : 0; c.beginPath(); c.moveTo(rl[0] + rs, rl[1]); c.lineTo(rl[0] + rs + Math.cos(sa) * rs, rl[1] + Math.sin(sa) * rs); c.stroke();
      // леска
      const wp = P(fx, jy, ss.jump && now - ss.jump.t < 700 ? ss.jump.z : fz), sag = (1 - clamp(g.T / 0.4, 0, 1)) * H * 0.16;
      const lc = g.T > 0.88 ? '#ff7a6a' : g.T < 0.12 ? 'rgba(200,210,220,0.6)' : '#f4f8ff';
      c.beginPath(); c.moveTo(tp[0] + vib, tp[1]); c.quadraticCurveTo((tp[0] + wp[0]) / 2, (tp[1] + wp[1]) / 2 + sag, wp[0], wp[1]); c.lineWidth = g.T > 0.88 ? 2.2 : 1.3; c.strokeStyle = lc; c.stroke();
      if (g.T > 0.88) { c.save(); c.shadowColor = '#ff5040'; c.shadowBlur = 12; c.stroke(); c.restore(); }
      // стрелка рывка над водой
      if (g.phase === 'run') { const ap = P(fx, 0.9, fz); K.txt(g.dirT < 0 ? '⟵' : '⟶', ap[0], ap[1], u * 2, 'rgba(255,230,160,' + (0.55 + 0.3 * Math.sin(now / 120)) + ')', t, { w: '700' }); }
      K.vignette(0.45);
    },
    hud(t, g, st, held, now) {
      const th = H * 0.48, tw = u * 2.4, ty = H * 0.2;
      tube(u * 3, ty, tw, th, g.T / 1.0, g.T > 0.88 ? ['#c03020', '#ff8a6a'] : g.T < 0.12 ? ['#4a5a6a', '#9ab0c8'] : ['#2a8ac0', '#c0f0ff'], 'леска', t, { band: [0.22, 0.82], red: 0.12 });
      tube(W - u * 5.4, ty, tw, th, g.S, ['#6a3a9a', '#d8b0ff'], 'рыба', t);
      const L = K.LIB(), bw = Math.min(W * 0.42, u * 28);
      bar(W / 2 - bw / 2, H - u * 7.2, bw, u * 1.1, 1 - g.dist, ['#3a8ac8', '#a0ffb0'], 'к берегу', t, L ? (x, y) => L.at(c, x, y, u * 1.6, 0, (cc) => L.THINGS.fish(cc, now, '#9cc8e8')) : null);
      chips([['Рыба', g.phase === 'run' ? (g.dirT < 0 ? 'рвётся влево!' : 'рвётся вправо!') : 'затихла', g.phase === 'run' ? '#ffb070' : '#b8e0b0'], ['Силы', Math.round(g.S * 100) + '%', '#d8b0ff']], H - u * 9.2, t);
    },
  };

  // ---------------------------- РУБКА ----------------------------------
  SC.chop = {
    cam: [[0.3, 1.9, 7.2], [0, 1.9, 0], 1.2],
    env(R) {
      const hz = K.horizon(); K.sky('#5d8ec4', '#a8c8e0', '#ece4c8', hz);
      const sp = P(6, 9, -70); K.glowAt(sp[0], sp[1], H * 0.3, '#fff0c0', 0.35);
      K.hills(70, 8, '#8aa8a0', R, 9); K.hills(48, 5.5, '#6a8a78', R, 11);
      K.groundFill('#6a9a48', '#2e4e22', hz);
      for (let i = 0; i < 30; i++) { const x = -22 + R() * 44, z = -9 - R() * 16; if (Math.abs(x) < 3 && z > -12) continue; K.tree(x, z, 3.5 + R() * 3, R() < 0.5 ? '#2e5a3a' : '#3a6a40', R); }
      K.tufts(200, -8, 8, -8, 4, ['#4a7a34', '#6a9a48', '#3a6028', '#8ab060'], R);
      for (let i = 0; i < 30; i++) { const x = -6 + R() * 12, z = -6 + R() * 8; K.flower(x, 0.08, z, 0.05, ['#f0f0f0', '#f0d040', '#d080e0'][i % 3]); }
      // старый пень и колода сбоку
      K.cyl('y', 0, 0.5, -4.2, -1.5, 0.45, '#6a4a2c', { cap: '#c8a070' });
      K.cyl('x', 2.8, 5.2, 0.32, -1.8, 0.32, '#5a3a20', { cap: '#b89060', n: 14 });
    },
    draw(t, g, st, held, now, ss) {
      const r = 0.42, cutY = 0.55, hgt = 4.2, lean = g.lean;
      const pv = ss.pv || (ss.pv = { sw: 0, stuck: 0, fall: 0 });
      // падение — вокруг недоруба
      const fallA = g.fall ? Math.min(1.5, g.fall * g.fall * 1.7) : 0, ang = lean * (0.06 + fallA);
      const piv = P(lean * (r - 0.05), cutY, 0.2);
      const crown = (R0) => { for (let k = 0; k < 6; k++) { const y0 = cutY + hgt * (0.32 + k * 0.11), w = 1.9 - k * 0.27, y1 = y0 + 1.25, sway = Math.sin(now / 900 + k) * 0.04; const a = P(-w, y0, 0), b = P(w, y0, 0), tp = P(sway, y1, 0); c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo((a[0] + tp[0]) / 2 - 4, (a[1] + tp[1]) / 2, tp[0], tp[1]); c.quadraticCurveTo((b[0] + tp[0]) / 2 + 4, (b[1] + tp[1]) / 2, b[0], b[1]); c.closePath(); const gg = c.createLinearGradient(a[0], 0, b[0], 0); gg.addColorStop(0, '#4e8a50'); gg.addColorStop(0.5, '#2e6a3a'); gg.addColorStop(1, '#1a3e24'); c.fillStyle = gg; c.fill(); c.strokeStyle = 'rgba(10,30,14,0.35)'; c.lineWidth = 1; c.stroke(); } };
      // тень дерева
      const sh = P(0, 0.01, 0.3); c.fillStyle = 'rgba(10,20,8,0.35)'; c.beginPath(); c.ellipse(sh[0], sh[1], sc(sh) * 1.2, sc(sh) * 0.25, 0, 0, TAU); c.fill();
      // пень
      K.cyl('y', 0, cutY, 0, 0, r, '#6a4a2c', { n: 18 });
      for (let k = 1; k < 6; k++) K.line3([-r + k * r / 3, 0.02, r * 0.95], [-r + k * r / 3 + 0.02, cutY - 0.02, r * 0.95], 'rgba(30,18,8,0.45)', 0.012);
      // ствол и крона — поворачиваются вместе
      c.save(); c.translate(piv[0], piv[1]); c.rotate(ang * 0.9); c.translate(-piv[0], -piv[1]);
      K.cyl('y', cutY, cutY + hgt * 0.75, 0, 0, r * 0.92, '#6a4a2c', { n: 18 });
      for (let k = 0; k < 7; k++) { const x = -r * 0.8 + k * r * 0.8 / 3; K.line3([x, cutY + 0.1, r * 0.85], [x + 0.03, cutY + hgt * 0.7, r * 0.85], 'rgba(30,18,8,0.4)', 0.012); }
      crown();
      c.restore();
      // подруб: светлый клин со стороны наклона
      const dN = 2 * r * g.notch, dB = 2 * r * g.back, ex = lean * r;
      if (dN > 0.01) {
        K.fillP([[ex, cutY + dN * 0.9, r * 0.95], [ex - lean * dN, cutY, r * 0.95], [ex, cutY - 0.02, r * 0.95]], '#e8d0a0', '#5a3a18', 1.2);
        K.fillP([[ex - lean * dN, cutY, r * 0.96], [ex, cutY - 0.02, r * 0.96], [ex, cutY + 0.03, r * 0.96]], '#c8a870');
        for (let k = 1; k < 4; k++) K.line3([ex - lean * dN * k / 4, cutY + 0.01, r * 0.97], [ex, cutY + dN * 0.9 * k / 4, r * 0.97], 'rgba(150,110,60,0.45)', 0.006);
      }
      if (dB > 0.01) { K.fillP([[-ex, cutY + 0.06, r * 0.96], [-ex + lean * dB, cutY + 0.02, r * 0.96], [-ex + lean * dB, cutY - 0.01, r * 0.96], [-ex, cutY + 0.0, r * 0.96]], '#1a0e06', '#e8d0a0', 1); }
      // стрелка наклона
      if (!g.fall) { const ap = P(lean * 2.6, cutY + 1.6, 0.5); K.txt(lean < 0 ? '⟵ клонится' : 'клонится ⟶', ap[0], ap[1], u * 1.1, 'rgba(255,245,210,0.85)', t, { serif: true, w: '700' }); }
      // удар: щепа и иголки
      if (g.swings > pv.sw) { const hx = g.side * r; K.burst(ss, 16, [hx, cutY + 0.05, r], ['#f0d8a8', '#d0a868', '#e8c890', '#8a5a30'], 1.8, 3.2, 0.07, 1, 9, 0); K.burst(ss, 6, [(Math.random() - 0.5) * 2, cutY + hgt * 0.7, 0.5], ['#3a7040', '#5a9a50'], 0.4, 0.2, 0.06, 1.6, 2, 0); ss.shake = g.stuck ? 0.9 : 0.45; ss.hitT = now; }
      if (g.stuck > pv.stuck && g.stuck >= 3) ss.words.push({ s: 'завяз!', p: [g.side * 1.2, cutY + 0.8, 0.5], col: '#ff9a80', t: now });
      if (g.fall && !pv.fall) ss.words.push({ s: 'бере-гись!', p: [lean * 1.5, cutY + 2.4, 0.5], col: '#ffe08a', t: now });
      if (g.fall > 0.95 && !ss.landed) { ss.landed = 1; K.burst(ss, 40, [lean * 3.5, 0.2, 0.3], ['#8a7a5a', '#6a5a3a', '#3a7040'], 2.5, 2.2, 0.1, 1.2, 5, 2); ss.shake = 1.4; }
      pv.sw = g.swings; pv.stuck = g.stuck; pv.fall = g.fall ? 1 : 0;
      // топор: руки — точка вне ствола, замах уводит лезвие вверх-назад
      const L = K.LIB(), side = g.side, hand = P(side * (r + 1.05), cutY + 0.75, 0.6), hit = P(side * (r + 0.02), cutY + 0.05, r), kk = ss.hitT && now - ss.hitT < 130 ? 1 : 0;
      const R0 = Math.hypot(hit[0] - hand[0], hit[1] - hand[1]), a0 = Math.atan2(hit[1] - hand[1], hit[0] - hand[0]);
      const wind = g.stuck ? Math.sin(now / 60) * 0.06 : kk ? 0 : g.pow * 1.9, aa = a0 + side * wind;
      const bx = hand[0] + Math.cos(aa) * R0, by = hand[1] + Math.sin(aa) * R0, rot = Math.atan2(hand[1] - by, hand[0] - bx) + Math.PI / 2;
      if (L) L.at(c, bx, by, R0 * 0.62, rot, L.TOOLS.axe);
      if (g.stuck) K.glowAt(bx, by, u * 3, '#ff6040', 0.3 + 0.2 * Math.sin(now / 90));
      if (g.pow > 0.97 && !g.stuck) K.glowAt(bx, by, u * 4, '#ff5030', 0.4);
      else if (g.pow >= g.band[0] && g.pow <= g.band[1]) K.glowAt(bx, by, u * 3, '#b0ff90', 0.35);
    },
    hud(t, g, st, held, now) {
      const th = H * 0.46, tw = u * 2.6, ty = H * 0.22;
      const sweet = g.pow >= g.band[0] && g.pow <= g.band[1];
      tube(u * 3, ty, tw, th, g.pow / 1.12, g.pow > 0.97 ? ['#a02010', '#ff7a5a'] : sweet ? ['#2a8a30', '#b8ff90'] : ['#a07020', '#ffd070'], 'замах', t, { band: [g.band[0] / 1.12, g.band[1] / 1.12], red: 1 - 0.97 / 1.12 });
      tube(W - u * 5.6, ty, tw, th, g.stam, g.stam < 0.25 ? ['#a03020', '#ff8a6a'] : ['#6a3a9a', '#d8b0ff'], 'силы', t);
      chips([['Подруб', Math.round(g.notch / 0.45 * 100) + '%', g.notch >= 0.25 ? '#b8f0a0' : '#ffe0a0'], ['Запил', Math.round(g.back * 100) + '%', '#ffe0a0'], ['Бьёшь', (g.side < 0 ? 'слева' : 'справа') + (g.side === g.lean ? ' — подруб' : ' — запил'), g.side === g.lean ? '#b8f0a0' : '#ffd0a0']], H - u * 5.6, t);
    },
  };

  // ---------------------------- КИРКА ----------------------------------
  const VG = { x0: -3.6, x1: 3.6, y0: 0.45, y1: 3.25, z: -0.97 };
  SC.vein = {
    cam: [[0, 1.85, 5.4], [0, 1.75, -1], 1.18],
    env(R) {
      c.fillStyle = '#0c0a0a'; c.fillRect(0, 0, W, H);
      K.fillP([[-7, -0.2, -1], [7, -0.2, -1], [7, 4.6, -1], [-7, 4.6, -1]], '#2e2824');
      for (let i = 0; i < 120; i++) { const x = -6.8 + R() * 13.6, y = -0.2 + R() * 4.8, rr = 0.15 + R() * 0.45, k = 5 + Math.floor(R() * 3), pts = []; for (let j = 0; j < k; j++) { const a = j / k * TAU; pts.push([x + Math.cos(a) * rr * (0.7 + R() * 0.5), y + Math.sin(a) * rr * (0.7 + R() * 0.5), -0.995]); } K.fillP(pts, ['#3a332c', '#2a2420', '#423a32', '#322c26'][Math.floor(R() * 4)], 'rgba(0,0,0,0.5)', 1); }
      K.fillP([[-7, 0, -1], [7, 0, -1], [7, 0, 6], [-7, 0, 6]], '#221c18');
      for (let i = 0; i < 26; i++) K.stone(-5 + R() * 10, 0, -0.6 + R() * 3.4, 0.07 + R() * 0.13, ['#5a5048', '#4a423a', '#3a342e'][i % 3]);
      // крепь
      for (const sx of [-4.3, 4.3]) { K.box(sx - 0.2, 0, -0.95, sx + 0.2, 3.95, -0.55, '#6a4a28'); for (let k = 0; k < 5; k++) K.line3([sx - 0.15, 0.3 + k * 0.7, -0.54], [sx + 0.12, 0.6 + k * 0.7, -0.54], 'rgba(30,18,8,0.5)', 0.012); }
      K.box(-4.6, 3.7, -0.98, 4.6, 4.1, -0.5, '#5a3e22');
      // фонарь на крюке
      K.line3([-3.6, 3.7, -0.7], [-3.6, 3.25, -0.7], '#1a1612', 0.02); K.box(-3.78, 2.8, -0.85, -3.42, 3.25, -0.55, '#3a3028', { line: '#141010' });
      // вагонетка у стены
      K.box(3.0, 0.12, -0.2, 4.2, 0.75, 0.6, '#4a3a2c', { top: '#2a2018' }); for (const x of [3.25, 3.95]) { K.ring3('z', x, 0.14, 0.61, 0.14, '#2a2a2e', '#0a0a0c', 1.5); K.ring3('z', x, 0.14, 0.62, 0.04, '#6a6a70', null, 1); }
      for (let i = 0; i < 6; i++) K.stone(3.2 + (i % 3) * 0.35, 0.75, 0.0 + Math.floor(i / 3) * 0.3, 0.12, '#5a5048');
    },
    cell(g, q, r) { const cw = (VG.x1 - VG.x0) / g.C, ch = (VG.y1 - VG.y0) / g.R; return { x0: VG.x0 + q * cw, x1: VG.x0 + (q + 1) * cw, y0: VG.y1 - (r + 1) * ch, y1: VG.y1 - r * ch }; },
    draw(t, g, st, held, now, ss) {
      const G = SC.vein, picks = [];
      const pv = ss.pv || (ss.pv = { strikes: g.strikes, got: g.got, falls: g.falls });
      // фонарь мерцает
      const fl = 0.5 + 0.08 * Math.sin(now / 90) + 0.05 * Math.sin(now / 37);
      const lp = P(-3.6, 3.0, -0.7); K.glowAt(lp[0], lp[1], sc(lp) * 3.4, '#ffb050', fl); K.glowAt(lp[0], lp[1], sc(lp) * 0.4, '#fff0c0', 0.9);
      for (const cc of g.cells) {
        const b = G.cell(g, cc.q, cc.r), mx = (b.x0 + b.x1) / 2, my = (b.y0 + b.y1) / 2, rw = (b.x1 - b.x0) / 2 * 0.92, rh = (b.y1 - b.y0) / 2 * 0.9;
        const pts = []; for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + 0.2, j = 0.82 + hash(cc.q * 9 + k, cc.r * 7 + 1) * 0.22; pts.push([mx + Math.cos(a) * rw * j * 1.08, my + Math.sin(a) * rh * j * 1.05, VG.z]); }
        const pc = P(mx, my, VG.z), pr = sc(pc) * rw;
        const sa = P(b.x0, b.y1, VG.z), sb = P(b.x1, b.y0, VG.z); picks.push({ q: cc.q, r: cc.r, x0: sa[0], y0: sa[1], x1: sb[0], y1: sb[1] });
        if (cc.broken) {
          // выемка: тёмная, светлее снизу
          const gg = c.createRadialGradient(pc[0], pc[1] - pr * 0.2, pr * 0.1, pc[0], pc[1], pr * 1.1); gg.addColorStop(0, '#000'); gg.addColorStop(0.7, '#0e0a08'); gg.addColorStop(1, '#2a221c');
          K.fillP(pts, gg, 'rgba(90,76,60,0.7)', 1.5);
          if (cc.ore) { K.sphere(mx, my - rh * 0.25, VG.z + 0.1, rw * 0.32, '#c87a30'); K.glowAt(pc[0], pc[1], pr * 1.1, '#ffb050', 0.35); }
          else if (cc.hollow) { for (let i = 0; i < 4; i++) { const k = ((now / 1100 + i / 4) % 1), p = P(mx + (i - 1.5) * rw * 0.3, b.y1 - (b.y1 - b.y0) * k, VG.z + 0.02); c.fillStyle = 'rgba(190,170,140,' + (1 - k) * 0.7 + ')'; c.fillRect(p[0], p[1], 2, 2); } }
          else {
            const VN = UI.mgGames.vein, nOre = VN.near(g, cc, 'ore'), nH = VN.near(g, cc, 'hollow');
            for (let i = 0; i < nOre; i++) { const a = i / Math.max(1, nOre) * TAU + now / 1500, p = P(mx + Math.cos(a) * rw * 0.45, my + Math.sin(a) * rh * 0.4, VG.z + 0.02), tw = 0.5 + 0.5 * Math.sin(now / 220 + i * 2); K.glowAt(p[0], p[1], pr * 0.35, '#ffd070', 0.5 * tw + 0.2); c.fillStyle = '#fff4c0'; c.fillRect(p[0] - 1.5, p[1] - 1.5, 3, 3); }
            if (nH) for (let i = 0; i < 3; i++) { const k = ((now / 900 + i / 3) % 1), p = P(mx + (i - 1) * rw * 0.35, b.y1 - (b.y1 - b.y0) * k, VG.z + 0.02); c.fillStyle = 'rgba(200,180,150,' + (1 - k) * 0.8 + ')'; c.fillRect(p[0], p[1], 2, 2); }
          }
          continue;
        }
        // камень: объёмный, свет от фонаря слева сверху
        const base = ['#5a5046', '#625646', '#544a40', '#5e5248', '#584e44'][(cc.q * 3 + cc.r * 7) % 5];
        const gg = c.createRadialGradient(pc[0] - pr * 0.4, pc[1] - pr * 0.45, pr * 0.1, pc[0], pc[1], pr * 1.25); gg.addColorStop(0, K.tone(base, 0.3)); gg.addColorStop(0.6, base); gg.addColorStop(1, K.tone(base, -0.6));
        K.fillP(pts, gg, 'rgba(0,0,0,0.6)', 1.5);
        if (cc.seen && cc.ore) { for (let i = 0; i < 3; i++) K.line3([mx - rw * 0.4 + i * rw * 0.25, my - rh * 0.1, VG.z + 0.02], [mx - rw * 0.2 + i * rw * 0.25, my + rh * 0.25, VG.z + 0.02], '#e0a050', 0.03); K.glowAt(pc[0], pc[1], pr * 0.8, '#ffa040', 0.2); }
        if (cc.sound) { // трещина после первого удара
          K.line3([mx - rw * 0.2, my + rh * 0.5, VG.z + 0.02], [mx, my, VG.z + 0.02], 'rgba(10,6,4,0.9)', 0.02); K.line3([mx, my, VG.z + 0.02], [mx + rw * 0.25, my - rh * 0.45, VG.z + 0.02], 'rgba(10,6,4,0.9)', 0.018); K.line3([mx, my, VG.z + 0.02], [mx - rw * 0.4, my - rh * 0.2, VG.z + 0.02], 'rgba(10,6,4,0.8)', 0.012);
          const lab = P(mx, b.y0 + 0.08, VG.z + 0.05); K.txt(cc.sound, lab[0], lab[1], u * 0.8, cc.sound === 'звон' ? '#ffd890' : cc.sound === 'гул' ? '#a8c8f0' : '#b8a890', t, { serif: true });
        }
      }
      ss.picks = picks;
      // события
      const cur = G.cell(g, g.cur.q, g.cur.r), cx = (cur.x0 + cur.x1) / 2, cy = (cur.y0 + cur.y1) / 2;
      if (g.strikes < pv.strikes) {
        const cc = g.at(g.cur.q, g.cur.r);
        K.burst(ss, cc && cc.ore ? 26 : 14, [cx, cy, VG.z + 0.15], cc && cc.ore ? ['#ffd060', '#fff0b0', '#ff9a30'] : ['#ffe0a0', '#fff4d0'], 2.4, 2.5, 0.03, 0.6, 6, 1);
        K.burst(ss, 8, [cx, cy, VG.z + 0.15], ['#8a8278', '#b0a898', '#5a5450'], 1.4, 1.6, 0.06, 1, 9, 0);
        ss.shake = 0.4; ss.hitT = now;
        if (cc && cc.sound && !cc.broken) ss.words.push({ s: cc.sound === 'звон' ? 'дзинь!' : cc.sound === 'гул' ? 'бумм…' : 'тук', p: [cx, cur.y1 + 0.1, VG.z + 0.3], col: cc.sound === 'звон' ? '#ffd890' : cc.sound === 'гул' ? '#a8c8f0' : '#c8b8a0', t: now });
      }
      if (g.got > pv.got) ss.words.push({ s: 'руда!', p: [cx, cur.y1 + 0.3, VG.z + 0.3], col: '#ffc860', t: now });
      if (g.falls > pv.falls) { K.burst(ss, 50, [cx, cur.y1, VG.z + 0.3], ['#8a7a60', '#a8987a', '#5a5040'], 2, 0.5, 0.18, 1.6, 2, 2); K.burst(ss, 16, [cx, VG.y1 + 0.3, VG.z + 0.3], ['#5a5048', '#6a6058'], 1.2, 0.5, 0.12, 1.5, 9, 0); ss.shake = 1.5; }
      pv.strikes = g.strikes; pv.got = g.got; pv.falls = g.falls;
      // курсор и кирка
      const ca = P(cur.x0, cur.y1, VG.z), cb = P(cur.x1, cur.y0, VG.z);
      c.save(); c.shadowColor = '#ffd890'; c.shadowBlur = u; K.rr(ca[0] + 3, ca[1] + 3, cb[0] - ca[0] - 6, cb[1] - ca[1] - 6, u * 0.6); c.lineWidth = 2.5; c.strokeStyle = 'rgba(255,230,160,' + (0.7 + 0.25 * Math.sin(now / 180)) + ')'; c.stroke(); c.restore();
      const L = K.LIB(), kk = ss.hitT && now - ss.hitT < 160 ? 1 - (now - ss.hitT) / 160 : 0, pp = P(cx + 0.3, cy - 0.05, VG.z + 0.4);
      if (L) L.at(c, pp[0], pp[1], sc(pp) * 0.55, kk ? 0.35 : -0.55, L.TOOLS.pick);
      K.vignette(0.7);
    },
    hud(t, g, st, held, now, o) {
      tube(W - u * 5.6, H * 0.22, u * 2.4, H * 0.46, g.strikes / g.max, g.strikes / g.max < 0.25 ? ['#a03020', '#ff8a6a'] : ['#6a3a9a', '#d8b0ff'], 'удары', t);
      const ore = Array.from({ length: o.need }, (_, i) => (i < g.got ? '◆' : '◇')).join(' ');
      chips([['Руда', ore, '#ffc860'], ['Ударов', g.strikes, '#e8dcc0'], ['Обвалов', g.falls + ' / ' + o.tries, g.falls ? '#ff9a80' : '#e8dcc0']], H - u * 5.6, t);
    },
    pick(g, x, y, ss) { const p = (ss.picks || []).find((q) => x >= q.x0 && x < q.x1 && y >= q.y0 && y < q.y1); return p ? { q: p.q, r: p.r } : null; },
  };

  // ---------------------------- ТРАВЫ ----------------------------------
  const DG = { x0: -3.15, x1: 3.15, y0: -2.5, y1: 0, z: 0.7 };
  SC.dig = {
    cam: [[0, 0.55, 6.6], [0, -0.55, 0], 1.12],
    env(R) {
      const hz = K.horizon(); K.sky('#7ab0e0', '#c8e0f0', '#f4f0d8', hz);
      const sp = P(-8, 10, -70); K.glowAt(sp[0], sp[1], H * 0.3, '#fff8d0', 0.35);
      K.hills(60, 6, '#9ab890', R, 8); K.hills(40, 4, '#7a9a70', R, 10);
      K.groundFill('#78a850', '#4a6a30', hz);
      for (let i = 0; i < 16; i++) K.tree(-22 + R() * 44, -14 - R() * 10, 3 + R() * 2, '#3e6a44', R);
      K.tufts(240, -7, 7, -7, DG.z, ['#5a8a3a', '#7aaa50', '#4a7a30', '#a0c070'], R, 0.18);
      for (let i = 0; i < 50; i++) { const x = -6 + R() * 12, z = -6 + R() * 6.5; K.flower(x, 0.12, z, 0.05, ['#f0f0f0', '#f0d040', '#d080e0', '#ff9090'][i % 4]); }
      // земля в разрезе: слои
      const a = P(-7, 0, DG.z), b = P(7, -4, DG.z), sg = c.createLinearGradient(0, a[1], 0, b[1]);
      sg.addColorStop(0, '#5a3e24'); sg.addColorStop(0.1, '#4a321c'); sg.addColorStop(0.5, '#3a2614'); sg.addColorStop(1, '#22160c');
      c.fillStyle = sg; c.fillRect(0, a[1], W, H - a[1]);
      for (let i = 0; i < 160; i++) { const x = -7 + R() * 14, y = -R() * 3.6, p = P(x, y, DG.z + 0.01), s = sc(p) * (0.02 + R() * 0.05); c.fillStyle = ['#6a5a48', '#2a1c10', '#7a6a50', '#4a3a28'][i % 4]; c.beginPath(); c.ellipse(p[0], p[1], s, s * 0.7, R(), 0, TAU); c.fill(); }
      // кромка дёрна
      for (let i = 0; i < 160; i++) { const x = -7 + i * 0.09, p = P(x, 0, DG.z), s = sc(p) * 0.16; c.strokeStyle = ['#4a7a30', '#6a9a40', '#3a6020'][i % 3]; c.lineWidth = Math.max(1, s * 0.1); c.beginPath(); c.moveTo(p[0], p[1]); c.quadraticCurveTo(p[0] + s * 0.1, p[1] - s * 0.5, p[0] + (R() - 0.5) * s * 0.6, p[1] - s * (0.7 + R() * 0.5)); c.stroke(); }
    },
    cell(g, q, r) { const cw = (DG.x1 - DG.x0) / g.C, ch = (DG.y1 - DG.y0) / g.R; return { x0: DG.x0 + q * cw, x1: DG.x0 + (q + 1) * cw, y0: DG.y1 - (r + 1) * ch, y1: DG.y1 - r * ch }; },
    draw(t, g, st, held, now, ss) {
      const G = SC.dig, picks = [], lift = g.prog * 0.45;
      const pv = ss.pv || (ss.pv = { dig: 0, cuts: 0 });
      for (const cc of g.cells) {
        const b = G.cell(g, cc.q, cc.r), a = P(b.x0, b.y1, DG.z + 0.02), d = P(b.x1, b.y0, DG.z + 0.02);
        picks.push({ q: cc.q, r: cc.r, x0: a[0], y0: a[1], x1: d[0], y1: d[1] });
        if (cc.loose) {
          // рыхлая: светлее, комья
          c.fillStyle = 'rgba(140,100,60,0.55)'; c.fillRect(a[0] + 1, a[1] + 1, d[0] - a[0] - 2, d[1] - a[1] - 2);
          for (let i = 0; i < 7; i++) { const x = lerp(b.x0, b.x1, 0.15 + 0.7 * hash(cc.q, cc.r * 9 + i)), y = lerp(b.y0, b.y1, 0.15 + 0.7 * hash(cc.q * 5 + i, cc.r)); K.stone(x, y, DG.z + 0.03, 0.05 + 0.03 * hash(i, cc.q), '#8a6a44'); }
        } else if (!cc.known) {
          // ещё неизвестно — темно, плотно
          c.fillStyle = 'rgba(10,6,2,0.5)'; c.fillRect(a[0], a[1], d[0] - a[0], d[1] - a[1]);
          c.strokeStyle = 'rgba(60,40,20,0.35)'; c.lineWidth = 1; for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(a[0] + (d[0] - a[0]) * k / 4, a[1]); c.lineTo(a[0], a[1] + (d[1] - a[1]) * k / 4); c.stroke(); }
        } else { c.fillStyle = 'rgba(120,90,50,0.12)'; c.fillRect(a[0], a[1], d[0] - a[0], d[1] - a[1]); }
        c.strokeStyle = 'rgba(20,12,6,0.4)'; c.lineWidth = 1; c.strokeRect(a[0], a[1], d[0] - a[0], d[1] - a[1]);
      }
      ss.picks = picks;
      // корни: сеть из видимых клеток, тянется вверх вместе со стеблем
      const ctr = (cc) => { const b = G.cell(g, cc.q, cc.r); return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2 + (cc.cut ? 0 : lift * (1 - cc.r * 0.2)), DG.z + 0.05]; };
      const vis = (cc) => cc && cc.root && (cc.seen || cc.cut);
      const strain = g.ten, rc = strain > 0.8 ? '#f0d8a0' : '#e8dcc0';
      for (const cc of g.cells) {
        if (!vis(cc)) continue;
        const p0 = ctr(cc);
        for (const [dq, dr] of [[1, 0], [0, 1], [-1, 0]]) {
          const z = g.at(cc.q + dq, cc.r + dr); if (!vis(z)) continue;
          const p1 = ctr(z), w = cc.root === 2 && z.root === 2 ? 0.1 : 0.045, mid = [(p0[0] + p1[0]) / 2 + Math.sin(cc.q + cc.r) * 0.08, (p0[1] + p1[1]) / 2 + 0.06, p0[2]];
          K.line3(p0, mid, cc.cut || z.cut ? '#6a4a2a' : rc, w); K.line3(mid, p1, cc.cut || z.cut ? '#6a4a2a' : rc, w * 0.85);
        }
        // корневые волоски
        for (let i = 0; i < 4; i++) { const a = hash(cc.q * 4 + i, cc.r) * TAU; K.line3(p0, [p0[0] + Math.cos(a) * 0.22, p0[1] + Math.sin(a) * 0.16, p0[2]], 'rgba(230,220,190,0.5)', 0.01); }
        const below = g.at(cc.q, cc.r + 1);
        if (cc.root === 2 && !(below && below.root)) K.line3(p0, [p0[0], p0[1] - 0.3, p0[2]], rc, 0.04);
        if (cc.cut) { const p = P(p0[0], p0[1], p0[2]); K.txt('✕', p[0], p[1], u * 1.2, '#ff8a6a', t, { w: '700' }); }
      }
      // стебель над землёй: тянется вверх с прогрессом, дрожит от натяжения
      const mid = G.cell(g, 3, 0), sx = (mid.x0 + mid.x1) / 2, base = lift, sh = (Math.random() - 0.5) * strain * 0.05, stc = strain > 0.8 ? '#c8c050' : strain > 0.5 ? '#90b040' : '#5aa040';
      K.line3([sx, base - 0.1, DG.z + 0.05], [sx + sh, base + 0.55, DG.z + 0.05], stc, 0.05); K.line3([sx + sh, base + 0.55, DG.z + 0.05], [sx + sh * 2, base + 1.1, DG.z + 0.05], stc, 0.04);
      for (let i = 0; i < 5; i++) { const y = base + 0.22 + i * 0.17, s = i % 2 ? 1 : -1, p = P(sx + sh, y, DG.z + 0.05), q = P(sx + sh + s * 0.3, y + 0.1, DG.z + 0.05); c.save(); c.translate(p[0], p[1]); c.rotate(Math.atan2(q[1] - p[1], q[0] - p[0])); const L = Math.hypot(q[0] - p[0], q[1] - p[1]); const lg = c.createLinearGradient(0, -L * 0.2, 0, L * 0.2); lg.addColorStop(0, '#8ad060'); lg.addColorStop(1, '#3a7a30'); c.fillStyle = lg; c.beginPath(); c.ellipse(L / 2, 0, L / 2, L * 0.2, 0, 0, TAU); c.fill(); c.restore(); }
      K.flower(sx + sh * 2, base + 1.18, DG.z + 0.05, 0.12, '#e8d0f8'); K.flower(sx + sh * 2 - 0.16, base + 1.02, DG.z + 0.05, 0.08, '#f0c0e0');
      if (held.B) { const p = P(sx, base + 0.5, DG.z + 0.1); K.glowAt(p[0], p[1], u * 3, strain > 0.8 ? '#ff6040' : '#ffe0a0', 0.35); K.txt('⇡', p[0] + u * 1.6, p[1], u * 1.6, 'rgba(255,240,200,0.8)', t, { w: '700' }); }
      // копнул — комья летят; подрезал — слово
      if (g.digT && g.digT !== pv.dig) { const b = G.cell(g, g.cur.q, g.cur.r); K.burst(ss, 14, [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, DG.z + 0.2], ['#6a4a2a', '#8a6a40', '#4a3018', '#3a2410'], 1.4, 2.4, 0.07, 0.9, 8, 0); ss.shake = 0.25; ss.hitT = now; pv.dig = g.digT; }
      if (g.cuts > pv.cuts) { const b = G.cell(g, g.cur.q, g.cur.r); ss.words.push({ s: 'хрусть', p: [(b.x0 + b.x1) / 2, b.y1 + 0.2, DG.z + 0.3], col: '#ff9a80', t: now }); pv.cuts = g.cuts; }
      // курсор и совок
      const cur = G.cell(g, g.cur.q, g.cur.r), ca = P(cur.x0, cur.y1, DG.z + 0.05), cb = P(cur.x1, cur.y0, DG.z + 0.05);
      c.save(); c.shadowColor = '#ffe8a0'; c.shadowBlur = u; K.rr(ca[0] + 3, ca[1] + 3, cb[0] - ca[0] - 6, cb[1] - ca[1] - 6, u * 0.5); c.lineWidth = 2.5; c.strokeStyle = 'rgba(255,235,170,' + (0.7 + 0.25 * Math.sin(now / 180)) + ')'; c.stroke(); c.restore();
      const L = K.LIB(), kk = ss.hitT && now - ss.hitT < 150, pp = P(cur.x1 - 0.1, cur.y1 - (kk ? 0.35 : 0.05), DG.z + 0.3);
      if (L) L.at(c, pp[0], pp[1], sc(pp) * 0.42, kk ? 0.2 : 0.5, L.TOOLS.trowel);
    },
    hud(t, g, st, held, now, o) {
      const th = H * 0.42, tw = u * 2.4, ty = H * 0.2;
      tube(u * 3, ty, tw, th, g.ten, g.ten > 0.8 ? ['#a02010', '#ff7a5a'] : g.ten > 0.5 ? ['#a07020', '#ffd070'] : ['#2a8a30', '#b8ff90'], 'стебель', t, { red: 0.2 });
      tube(W - u * 5.4, ty, tw, th, g.prog, ['#2a7a30', '#c0ff90'], 'вытянуто', t);
      chips([['Земля держит', Math.round(g.tightF * 100) + '%', g.tightF > 0.5 ? '#ffb080' : '#b8f0a0'], ['Подрезано', g.cuts + ' / ' + o.tries, g.cuts ? '#ff9a80' : '#e8dcc0']], H - u * 5.6, t);
    },
    pick(g, x, y, ss) { const p = (ss.picks || []).find((q) => x >= q.x0 && x < q.x1 && y >= q.y0 && y < q.y1); return p ? { q: p.q, r: p.r } : null; },
  };

  // =====================================================================
  const KEYS = { L: '← A', R: '→ D', U: '↑ W', D: '↓ S', A: 'Пробел', B: 'F' };
  UI.MGP3 = {
    has: (k) => !!(SC[k] && UI.MG3 && UI.MG3.kit),
    frame(ctx, t, o, g, st, held, GM, now) {
      const sp = SC[o.play];
      K = UI.MG3.kit; K.begin(ctx, t, sp.cam); c = ctx; W = K.W; H = K.H; u = Math.max(12, Math.min(W, H * 1.6) / 70);
      const ss = g._ss || (g._ss = { parts: [], words: [], shake: 0, last: now, t0: now });
      g._play = o.play;
      const dt = Math.min(0.05, Math.max(0, (now - ss.last) / 1000)); ss.last = now;
      const k = (ctx.getTransform ? ctx.getTransform().a : 1) || 1;
      ctx.save();
      ss.shake = Math.max(0, ss.shake - dt * 3);
      ctx.translate(Math.sin(now / 21) * ss.shake * 6, Math.cos(now / 17) * ss.shake * 5);
      ctx.drawImage(K.bgCanvas('mgp_' + o.play, k, (R) => { const keep = c; c = K.c; try { sp.env(R); } finally { c = keep; } }), 0, 0, W, H);
      sp.draw(t, g, st, held, now, ss);
      K.parts(ss, dt);
      words(ss, now, t);
      ctx.restore();
      const intro = clamp((now - ss.t0) / 600, 0, 1);
      if (intro < 1) { c.fillStyle = 'rgba(0,0,0,' + (1 - intro) + ')'; c.fillRect(0, 0, W, H); }
      // интерфейс
      header(t, o, GM.hint(g, o));
      footer();
      sp.hud(t, g, st, held, now, o);
      if (st.note) K.txt(st.note, W / 2, H - u * 7.6 - (o.play === 'reel' ? u * 3.2 : 0), u * 0.95, '#ffe0a8', t, { serif: true });
      const rects = buttons(GM.buttons(g, o).map((b) => Object.assign({ key: KEYS[b.id] }, b)), held, t);
      flashFx(st, now, t);
      K.end(); c = null;
      return rects;
    },
    pick(g, x, y) { const sp = SC[g._play]; return sp && sp.pick && g._ss ? sp.pick(g, x, y, g._ss) : null; },
  };
})(window.EOF);
