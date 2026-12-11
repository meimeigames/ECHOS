'use strict';
// Ремесло в 3D: подходишь к станции — и склоняешься над ней. Слева — что можно сделать,
// справа — открытый сундук с твоими вещами, посередине — стол в перспективе.
// Материалы достаёшь из сундука (тянешь мышью/пальцем или щёлкаешь — сами прилетят) и кладёшь
// на стол; когда всё на месте — «Соединить»: вещи стягиваются к середине в заготовку,
// и начинается работа руками — у каждой станции своя:
//   кузня   — молот ходит над раскалённым слитком, бей, когда он над жаром (искры, слиток плющится);
//   верстак — резец над заготовкой, режь по разметке (стружка, на дереве остаются насечки);
//   станок  — челнок бежит по основе, бросай, когда зев открыт (ткань растёт ряд за рядом);
//   ювелир  — камень вертится на шпинделе, останови, когда грань ловит луч (блёстки);
//   коптильня — держи жар: зажми — подбросить щепы, отпусти — притушить (дым гуще и реже).
// Итог — та же оценка { ok, q }, что у старых мини-игр: E.Crafts.apply решает, что выйдет.
(function (E) {
  const UI = E.UI, G = E.G, D = E.D, U = E.U, COL = UI.COL;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k, sm = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const nm = (b) => (D.items[b] ? D.items[b].n : b);
  const cnt = (b) => E.Gm.count(b);
  const hex = (c) => { c = String(c).replace('#', ''); if (c.length === 3) c = c.split('').map((v) => v + v).join(''); return [parseInt(c.slice(0, 2), 16) || 0, parseInt(c.slice(2, 4), 16) || 0, parseInt(c.slice(4, 6), 16) || 0]; };
  const tone = (c, k) => { const v = hex(c); return 'rgb(' + v.map((x) => Math.round(k >= 0 ? x + (255 - x) * k : x * (1 + k))).join(',') + ')'; };
  const rgba = (c, a) => 'rgba(' + hex(c).join(',') + ',' + a + ')';
  // ---------- векторы и камера ----------
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  // k: 0 — стоишь прямо, 1 — склонился над столом
  function camera(k, cx, cy, f, sh) {
    const eye = [sh[0], lerp(3.6, 7.6, k) + sh[1], lerp(10.5, 5.6, k)];
    const tg = [0, lerp(1.4, -0.4, k), lerp(-1, 0.35, k)];
    const fw = norm(sub(tg, eye)), rt = norm(cross(fw, [0, 1, 0])), up = cross(rt, fw);
    return {
      eye, f, cx, cy,
      P(x, y, z) { const d = [x - eye[0], y - eye[1], z - eye[2]], zz = Math.max(0.05, dot(d, fw)); return [cx + dot(d, rt) * f / zz, cy - dot(d, up) * f / zz, zz]; },
      // точка на высоте h под пикселем
      onPlane(sx, sy, h) {
        const a = (sx - cx) / f, b = -(sy - cy) / f;
        const dir = norm([fw[0] + rt[0] * a + up[0] * b, fw[1] + rt[1] * a + up[1] * b, fw[2] + rt[2] * a + up[2] * b]);
        const t = Math.abs(dir[1]) < 1e-4 ? 10 : (h - eye[1]) / dir[1];
        return [eye[0] + dir[0] * t, h, eye[2] + dir[2] * t];
      },
    };
  }
  // ---------- рисование в 3D ----------
  function poly(c, C, pts, fill, stroke, lw) {
    c.beginPath();
    pts.forEach((p, i) => { const q = C.P(p[0], p[1], p[2]); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); });
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.lineWidth = lw || 1; c.strokeStyle = stroke; c.stroke(); }
  }
  function box(c, C, x0, y0, z0, x1, y1, z1, col, o) {
    o = o || {};
    const e = C.eye;
    if (e[2] > z1) poly(c, C, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], o.front || tone(col, -0.12), o.line);
    if (e[2] < z0) poly(c, C, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], tone(col, -0.3), o.line);
    if (e[0] < x0) poly(c, C, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], tone(col, -0.32), o.line);
    if (e[0] > x1) poly(c, C, [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], tone(col, -0.38), o.line);
    if (e[1] > y1) poly(c, C, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], o.top || tone(col, 0.12), o.line);
  }
  function disc(c, C, x, y, z, r, fill, stroke, n) {
    n = n || 28; const pts = [];
    for (let i = 0; i < n; i++) { const a = i / n * TAU; pts.push([x + Math.cos(a) * r, y, z + Math.sin(a) * r]); }
    poly(c, C, pts, fill, stroke);
  }
  // вертикальный цилиндр: бок полосой по силуэту + крышка
  function cyl(c, C, x, z, y0, y1, r, col, top) {
    const n = 24, bot = [], tp = [];
    for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; bot.push(C.P(x + Math.cos(a) * r, y0, z + Math.sin(a) * r)); tp.push(C.P(x + Math.cos(a) * r, y1, z + Math.sin(a) * r)); }
    c.beginPath(); bot.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); for (let i = tp.length - 1; i >= 0; i--) c.lineTo(tp[i][0], tp[i][1]); c.closePath();
    const L = C.P(x - r, y0, z), R = C.P(x + r, y0, z), g = c.createLinearGradient(L[0], 0, R[0], 0);
    g.addColorStop(0, tone(col, -0.45)); g.addColorStop(0.35, tone(col, 0.15)); g.addColorStop(1, tone(col, -0.55));
    c.fillStyle = g; c.fill();
    disc(c, C, x, y1, z, r, top || tone(col, 0.08), 'rgba(0,0,0,0.35)');
  }
  function glow(c, x, y, r, col, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, Math.max(1, r));
    g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // ---------- станции ----------
  const STN = {
    ANVIL: { mech: 'timing', need: 3, tries: 3, speed: 1.1, zone: 0.18, ck: 'forged', col: '#ff9040', top: '#3a3430', top2: '#2a2522', hint: 'Бей (Пробел/щелчок), когда молот над раскалённым пятном' },
    WORKBENCH: { mech: 'timing', need: 3, tries: 3, speed: 0.95, zone: 0.22, ck: 'crafts', col: '#d8b070', top: '#8a6038', top2: '#6e4a2a', hint: 'Режь по разметке: жми, когда резец над чертой' },
    JEWELER: { mech: 'arc', need: 3, tries: 3, speed: 1, zone: 0.12, ck: 'crafts', col: '#a0e0ff', top: '#5a3a2e', top2: '#46281e', hint: 'Останови камень, когда грань ловит луч' },
    LOOM: { mech: 'timing', need: 5, tries: 3, speed: 1.15, zone: 0.2, ck: 'crafts', col: '#e0d0b0', top: '#7a5a3a', top2: '#5e4428', hint: 'Бросай челнок, когда он в открытом зеве' },
    SMOKER: { mech: 'hold', zone: 0.3, speed: 0.7, rate: 1.2, ck: 'crafts', col: '#ffb060', top: '#5a3a30', top2: '#46302a', hint: 'Зажми — подбросить щепы, отпусти — притушить. Жар держи в окне' },
  };
  const easeOf = (k) => Math.min(0.5, ((G.P && G.P.c && G.P.c[k]) || 0) / 60);

  UI.craft3d = function (stKey, def) {
    const CR = E.Crafts, cfg = STN[stKey];
    if (!cfg) { UI.CRAFT_LIST = 1; try { UI.craftAt(stKey); } finally { UI.CRAFT_LIST = 0; } return; }
    const m0 = G.map;
    const s = {
      name: 'craft3d', full: true, st: stKey, sel: 0, scroll: 0, shelfScroll: 0,
      phase: 'pick', t0: performance.now(), tokens: [], parts: [], slots: [], msg: '', msgT: 0, shake: 0, _drag: null,
    };
    let raf = 0, alive = true, holding = false, last = performance.now();
    const recipes = () => def.list;
    const rows = () => {
      const out = recipes().map((r, i) => ({ r, i }));
      if (stKey === 'ANVIL' && CR.repairList) for (const it of CR.repairList()) out.push({ repair: it });
      return out;
    };
    const cur = () => { const L = rows(); s.sel = clamp(s.sel, 0, Math.max(0, L.length - 1)); return L[s.sel]; };
    const say = (t, col) => { s.msg = t; s.msgCol = col || '#e8d8b0'; s.msgT = performance.now(); };
    // гнёзда на столе — по одному на каждый материал рецепта
    function setSlots() {
      s.tokens = []; s.slots = [];
      const row = cur();
      if (!row || !row.r) return;
      const need = row.r[2], ks = Object.keys(need), n = ks.length, gap = Math.min(2.1, 7.4 / Math.max(1, n));
      ks.forEach((b, i) => s.slots.push({ b, q: need[b], x: (i - (n - 1) / 2) * gap, z: 2.05, tok: null }));
    }
    setSlots();
    const allIn = () => s.slots.length > 0 && s.slots.every((sl) => sl.tok && sl.tok.state !== 'back');
    // ---------- жетоны вещей на столе ----------
    function place(b, from) {
      if (s.phase !== 'pick') return false;
      const sl = s.slots.find((x) => x.b === b && !x.tok);
      if (!sl) { say(s.slots.some((x) => x.b === b) ? 'Это уже на столе.' : nm(b) + ' — здесь не нужно.', '#c0a080'); return false; }
      if (cnt(b) < sl.q) { say('Не хватает: ' + nm(b).toLowerCase() + ' ×' + sl.q + ' (есть ' + cnt(b) + ').', '#e09070'); s.shake = 0.25; return false; }
      const tok = { b, q: sl.q, x: from[0], y: from[1], z: from[2], fx: from[0], fy: from[1], fz: from[2], tx: sl.x, ty: 0, tz: sl.z, state: 'fly', t0: performance.now(), dur: 520, rot: rnd(-0.3, 0.3), sl };
      sl.tok = tok; s.tokens.push(tok);
      return true;
    }
    function unplace(sl) {
      if (!sl.tok || s.phase !== 'pick') return;
      const k = sl.tok; k.state = 'back'; k.t0 = performance.now(); k.fx = k.x; k.fy = k.y; k.fz = k.z; k.tx = 6.5; k.ty = 2.2; k.tz = 0.5; k.dur = 420;
      sl.tok = null;
    }
    function autoPlace() {
      const sl = s.slots.find((x) => !x.tok);
      if (!sl) return false;
      return place(sl.b, [6.2, 2.4, 0.8]);
    }
    // ---------- работа руками ----------
    function startWork() {
      const row = cur();
      if (!row || !row.r) return;
      const r = row.r, o = r[4];
      if (o && o.once && G.S.taken[r[0]]) { say('Такую вещь в мире уже сделали. Второй не будет.', '#c0a080'); return; }
      if (!CR.have(r[2])) { say('Не хватает: ' + CR.needStr(r[2]) + '.', '#e09070'); return; }
      const e = easeOf(cfg.ck);
      const W = s.w = {
        r, mech: cfg.mech, need: cfg.need ? cfg.need + (stKey === 'ANVIL' && r[3] >= 6 ? 1 : 0) : 0, tries: cfg.tries || 99,
        speed: (cfg.speed || 1) * (1 - e * 0.35), zone: Math.min(cfg.mech === 'hold' ? 0.5 : 0.4, cfg.zone * (1 + e * 0.8)),
        good: 0, bad: 0, perfect: 0, pos: 0, dir: 1, zc: rnd(0.25, 0.75), ang: 0, strike: null, cuts: [], rowsDone: 0,
        win: 0.3, wv: 0, tgt: 0.5, tv: 0, ttgt: 0.5, prog: 0.25, t0: performance.now(),
      };
      if (W.mech === 'arc') W.zc = rnd(0, TAU);
      s.phase = 'merge'; s.mt0 = performance.now();
      for (const k of s.tokens) { k.state = 'merge'; k.fx = k.x; k.fy = k.y; k.fz = k.z; k.t0 = performance.now(); }
    }
    const qOf = (W) => clamp(W.mech === 'hold' ? W.prog : (W.good + W.perfect * 0.5) / Math.max(1, W.need * 1.25), 0, 1);
    function endWork(ok) {
      const W = s.w; if (!W || s.phase !== 'work') return;
      const q = qOf(W), res = { ok, q: ok ? Math.max(0.35, q) : 0, perfect: W.perfect };
      s.phase = 'done'; s.dt0 = performance.now(); s.res = res;
      const before = {}; for (const it of G.P.inv) before[it.b] = (before[it.b] || 0) + (it.q || 1);
      try { CR.apply(stKey, W.r, res); } catch (err) { console.error(err); }
      s.out = ok ? W.r[0] : null;
      if (ok) { say(q > 0.85 ? 'Мастерски! ' + nm(W.r[0]) + '.' : 'Готово: ' + nm(W.r[0]) + '.', '#ffe08a'); burst(0, 1.4, -0.2, 46, cfg.col, 'star'); }
      else { say('Не вышло. Часть материала испорчена.', '#e09070'); burst(0, 1.1, -0.2, 34, '#706860', 'dust'); }
    }
    function press() {
      const W = s.w; if (!W || s.phase !== 'work') return;
      const now = performance.now();
      if (W.strike && now - W.strike.t < 160) return;
      let good = false, perfect = false;
      if (W.mech === 'timing') { const d = Math.abs(W.pos - W.zc), z = W.zone / 2; good = d <= z; perfect = d <= z * 0.35; }
      else if (W.mech === 'arc') { const d = Math.abs(((W.ang - W.zc) % TAU + TAU * 1.5) % TAU - Math.PI); good = d <= W.zone * Math.PI; perfect = d <= W.zone * Math.PI * 0.35; }
      else return;
      W.strike = { t: now, good, perfect, pos: W.pos };
      s.shake = good ? 0.35 : 0.15;
      const wx = (W.pos - 0.5) * 2.4;
      if (good) {
        W.good++; if (perfect) W.perfect++;
        if (stKey === 'ANVIL') burst(wx, 1.45, -0.2, perfect ? 40 : 24, '#ffb040', 'spark');
        else if (stKey === 'WORKBENCH') { burst(wx, 1.15, -0.2, 18, '#e8c890', 'curl'); W.cuts.push(W.pos); }
        else if (stKey === 'LOOM') { W.rowsDone++; burst(0, 0.9, 0.6, 8, '#f0e4c8', 'dust'); }
        else if (stKey === 'JEWELER') burst(0, 1.35, -0.2, perfect ? 30 : 18, '#c8f0ff', 'star');
        W.zc = W.mech === 'arc' ? rnd(0, TAU) : rnd(0.15, 0.85); W.speed *= W.mech === 'arc' ? 1.1 : 1.08;
        if (W.good >= W.need) setTimeout(() => endWork(true), 260);
      } else {
        W.bad++;
        burst(wx, 1.2, -0.2, 8, '#8a8078', 'dust');
        if (W.bad >= W.tries) setTimeout(() => endWork(false), 260);
      }
    }
    // ---------- частицы ----------
    function burst(x, y, z, n, col, kind) {
      for (let i = 0; i < n; i++) {
        const a = rnd(0, TAU), sp = kind === 'spark' ? rnd(2, 6) : kind === 'star' ? rnd(0.8, 3) : rnd(0.4, 1.8);
        s.parts.push({ x, y, z, vx: Math.cos(a) * sp, vy: rnd(1, kind === 'spark' ? 6 : 3), vz: Math.sin(a) * sp * 0.6, life: 0, max: rnd(0.4, kind === 'star' ? 1.4 : 0.9), col, kind, r: rnd(0.02, 0.07) });
      }
    }
    // ---------- шаг ----------
    function step(now) {
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (G.map !== m0 || !G.P || G.P.dead) { close(); return; }
      for (const k of s.tokens) {
        if (k.state === 'fly' || k.state === 'back') {
          const u = clamp((now - k.t0) / k.dur, 0, 1), e = sm(u);
          k.x = lerp(k.fx, k.tx, e); k.z = lerp(k.fz, k.tz, e); k.y = lerp(k.fy, k.ty, e) + Math.sin(u * Math.PI) * (k.state === 'fly' ? 1.8 : 1.2);
          if (u >= 1) { if (k.state === 'fly') { k.state = 'land'; k.t0 = now; burst(k.x, 0.05, k.z, 6, '#a08a70', 'dust'); } else k.dead = true; }
        } else if (k.state === 'land') { const u = (now - k.t0) / 260; k.y = Math.abs(Math.sin(u * Math.PI)) * 0.25 * (1 - u); if (u >= 1) { k.state = 'rest'; k.y = 0; } }
        else if (k.state === 'merge') {
          const u = clamp((now - k.t0) / 700, 0, 1), e = sm(u), a = u * 5;
          k.x = lerp(k.fx, 0, e) + Math.cos(a) * (1 - e) * 0.8; k.z = lerp(k.fz, -0.2, e) + Math.sin(a) * (1 - e) * 0.5; k.y = lerp(k.fy, 1.6, e) + Math.sin(u * Math.PI) * 1.2;
          k.scale = 1 - e * 0.85;
        }
      }
      s.tokens = s.tokens.filter((k) => !k.dead);
      if (s.phase === 'merge' && now - s.mt0 > 760) { s.phase = 'work'; s.tokens = []; s.w.t0 = now; burst(0, 1.4, -0.2, 26, cfg.col, 'star'); s.shake = 0.3; }
      const W = s.w;
      if (s.phase === 'work' && W) {
        if (W.mech === 'timing') { W.pos += W.dir * dt * 0.9 * W.speed; if (W.pos > 1) { W.pos = 1; W.dir = -1; } if (W.pos < 0) { W.pos = 0; W.dir = 1; } }
        if (W.mech === 'arc') W.ang += dt * 3.2 * W.speed;
        if (W.mech === 'hold') {
          W.wv += (holding ? 2.6 : -2.2) * dt; W.wv = clamp(W.wv, -1.2, 1.2); W.win = clamp(W.win + W.wv * dt, 0, 1 - W.zone); if (W.win <= 0 || W.win >= 1 - W.zone) W.wv *= 0.3;
          if (Math.random() < dt * (0.9 + W.speed)) W.ttgt = clamp(W.ttgt + rnd(-0.45, 0.45) * W.speed, 0.05, 0.95);
          W.tv += (W.ttgt - W.tgt) * dt * 3 * W.speed; W.tv *= 0.92; W.tgt = clamp(W.tgt + W.tv * dt * 4, 0, 1);
          W.inside = W.tgt >= W.win && W.tgt <= W.win + W.zone;
          W.prog = clamp(W.prog + (W.inside ? 0.16 : -0.12) * dt * (cfg.rate || 1), 0, 1);
          if (Math.random() < dt * (4 + W.win * 22)) s.parts.push({ x: rnd(-0.8, 0.8), y: 0.7, z: rnd(-0.6, 0.2), vx: rnd(-0.15, 0.15), vy: rnd(0.6, 1.2), vz: rnd(-0.1, 0.1), life: 0, max: rnd(1.6, 2.6), col: '#9a9090', kind: 'smoke', r: rnd(0.2, 0.4) });
          if (Math.random() < dt * (2 + W.win * 10)) s.parts.push({ x: rnd(-0.7, 0.7), y: 0.45, z: rnd(-0.5, 0.1), vx: rnd(-0.3, 0.3), vy: rnd(1, 2.4), vz: 0, life: 0, max: rnd(0.4, 0.9), col: '#ff9a40', kind: 'spark', r: 0.03 });
          if (W.prog >= 1) endWork(true); else if (W.prog <= 0) endWork(false);
        }
        if (W.mech !== 'hold' && (now - W.t0) / 1000 > 24) endWork(W.good >= Math.ceil(W.need * 0.6));
        // кузня: угли постреливают сами
        if (stKey === 'ANVIL' && Math.random() < dt * 3) s.parts.push({ x: rnd(-1, 1), y: 1.3, z: -0.2, vx: rnd(-0.5, 0.5), vy: rnd(0.5, 1.5), vz: 0, life: 0, max: 0.6, col: '#ff8a30', kind: 'spark', r: 0.025 });
      }
      if (s.phase === 'done' && now - s.dt0 > 1700) { s.phase = 'pick'; s.w = null; s.out = null; setSlots(); }
      for (const p of s.parts) {
        p.life += dt;
        if (p.kind === 'smoke') { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += dt * 0.25; continue; }
        p.vy -= (p.kind === 'star' ? 2.5 : 9.8) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < 0.02) { p.y = 0.02; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; }
      }
      s.parts = s.parts.filter((p) => p.life < p.max);
      if (s.parts.length > 400) s.parts.splice(0, s.parts.length - 400);
      s.shake = Math.max(0, s.shake - dt * 1.6);
      UI.render();
      raf = requestAnimationFrame(step);
    }
    // ---------- ввод ----------
    const HK = ['Space', 'Enter', 'KeyE', 'NumpadEnter'];
    const kd = (ev) => { if (HK.includes(ev.code)) holding = true; };
    const ku = (ev) => { if (HK.includes(ev.code)) holding = false; };
    const pd = () => { if (s.phase === 'work') holding = true; };
    const pu = () => { holding = false; dropDrag(); };
    function attach() { window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true); window.addEventListener('pointerdown', pd, true); window.addEventListener('pointerup', pu, true); document.addEventListener('mouseup', pu, true); }
    function detach() { window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true); window.removeEventListener('pointerdown', pd, true); window.removeEventListener('pointerup', pu, true); document.removeEventListener('mouseup', pu, true); }
    const cursor = () => (UI.locked && UI.vcur ? UI.vcur : UI.mpx || [0, 0]);
    function dropDrag() {
      const d = s._drag; s._drag = null;
      if (!d) return;
      const p = cursor(), moved = Math.hypot(p[0] - d.sx, p[1] - d.sy) > 8;
      if (!s.cam) return;
      if (!moved) { place(d.b, s.cam.onPlane(d.sx, d.sy, 2.2)); return; }
      if (s.lay && p[0] > s.lay.tx0 && p[0] < s.lay.tx1) place(d.b, s.cam.onPlane(p[0], p[1], 1.4));
    }
    function close() {
      if (!alive) return;
      alive = false; cancelAnimationFrame(raf); detach();
      if (UI.top() === s) UI.pop();
    }
    // тянуть мышью (main.js зовёт top.drag): при захваченной мыши курсор двигаем сами
    s.drag = (dx, dy) => { if (UI.locked && UI.vcur && UI.t) { UI.vcur[0] = clamp(UI.vcur[0] + dx, 0, UI.t.cols * UI.t.cw - 1); UI.vcur[1] = clamp(UI.vcur[1] + dy, 0, UI.t.rows * UI.t.ch - 1); } };
    s.wheel = (dy) => { s.shelfScroll = Math.max(0, s.shelfScroll + (dy > 0 ? 1 : -1)); UI.render(); };
    s.key = (c) => {
      if (c.k === 'esc') { if (s.phase === 'work') { endWork(false); return; } close(); return; }
      if (s.phase === 'work') { if (['enter', 'act', 'fire', 'jump', 'wait'].includes(c.k) && cfg.mech !== 'hold') press(); return; }
      if (s.phase !== 'pick') return;
      const L = rows();
      if (c.k === 'up' || c.k === 'down') { const old = s.sel; s.sel = (s.sel + (c.k === 'up' ? -1 : 1) + L.length) % L.length; if (old !== s.sel) setSlots(); return; }
      if (['enter', 'act', 'jump'].includes(c.k)) {
        const row = cur();
        if (row && row.repair) { CR.repair(row.repair); burst(0, 1.4, -0.2, 20, '#ffb040', 'spark'); s.shake = 0.3; return; }
        if (allIn()) startWork(); else if (!autoPlace() && !s.slots.find((x) => !x.tok)) startWork();
      }
    };
    s.open = () => { attach(); raf = requestAnimationFrame(step); };
    s.close = () => { alive = false; cancelAnimationFrame(raf); detach(); };

    // ---------- рисунок ----------
    s.draw = function (t) {
      const now = performance.now(), cw = t.cw, ch = t.ch;
      t.fill(0, 0, t.cols, t.rows, ' ', COL.text, null);
      const narrow = t.cols < 90;
      const LW = narrow ? 0 : clamp(Math.floor(t.cols * 0.25), 26, 36), RW = clamp(Math.floor(t.cols * (narrow ? 0.34 : 0.23)), 20, 32);
      const y0 = 1, H = t.rows - 2;
      // полосы сверху и снизу
      t.fill(0, 0, t.cols, 1, ' ', COL.text, COL.bar); t.panel(0, 0, t.cols, 1, 'strip');
      t.center(0, def.n + (s.w ? ' — ' + nm(s.w.r[0]) : ''), COL.title);
      t.fill(0, t.rows - 1, t.cols, 1, ' ', COL.text, COL.bar); t.panel(0, t.rows - 1, t.cols, 1, 'strip', { flip: 1 });
      const foot = s.phase === 'work' ? cfg.hint + ' · Esc — бросить' : '↑↓ — рецепт · тяни вещи из сундука на стол (или щёлкни) · Enter — ' + (allIn() ? 'соединить' : 'положить') + ' · Esc — отойти';
      t.text(1, t.rows - 1, foot, COL.dim, COL.bar, t.cols - 2);
      // ---- слева: рецепты ----
      const L = rows(), row = cur();
      if (LW) {
        t.box(0, y0, LW, H, COL.border, COL.panel, 'Что сделать');
        const infoH = 7, listH = H - 2 - infoH, per = 2, vis = Math.max(1, Math.floor(listH / per));
        if (s.sel < s.scroll) s.scroll = s.sel; if (s.sel >= s.scroll + vis) s.scroll = s.sel - vis + 1;
        for (let k = 0; k < vis && k + s.scroll < L.length; k++) {
          const i = k + s.scroll, R = L[i], y = y0 + 1 + k * per, on = i === s.sel;
          const bg = on ? COL.sel : COL.panel;
          t.fill(1, y, LW - 2, per, ' ', COL.text, bg);
          if (R.repair) {
            t.text(5, y, 'Починить: ' + E.Items.name(R.repair), on ? COL.selfg : '#c8b8a0', bg, LW - 7);
            t.text(5, y + 1, Math.round(100 * R.repair.wr / R.repair.mw) + '% · крица или 2 руды', COL.dim, bg, LW - 7);
          } else {
            const r = R.r, ok = CR.canMake(r), done = r[4] && r[4].once && G.S.taken[r[0]];
            t.text(5, y, nm(r[0]) + (r[1] > 1 ? ' ×' + r[1] : ''), on ? COL.selfg : ok ? '#f0e0b8' : '#a09888', bg, LW - 8);
            t.text(LW - 3, y, done ? '·' : ok ? '✓' : '', ok ? '#90d080' : COL.dim, bg);
            t.text(5, y + 1, done ? 'уже есть в мире' : r[3] + ' ч · ' + Object.keys(r[2]).map((b) => nm(b).toLowerCase()).join(', '), COL.dim, bg, LW - 7);
          }
          const ic = UI.itemIcon(R.repair || { b: R.r[0] });
          t.post.push((ctx) => { ctx.imageSmoothingEnabled = !UI.iconPx(); ctx.drawImage(ic, 1.4 * cw, y * ch + ch * 0.05, ch * 1.9, ch * 1.9); });
          t.hot(1, y, LW - 2, per, () => { if (s.phase !== 'pick') return; if (s.sel !== i) { s.sel = i; setSlots(); } else s.key({ k: 'enter' }); UI.render(); });
        }
        // что нужно для выбранного
        const iy = y0 + H - 1 - infoH;
        t.hline(2, iy, LW - 4, COL.border, '─');
        if (row && row.r) {
          t.text(2, iy + 1, 'Нужно:', COL.accent, COL.panel);
          let yy = iy + 2;
          for (const b of Object.keys(row.r[2])) { const q = row.r[2][b], h = cnt(b); if (yy >= iy + infoH) break; t.text(3, yy++, '• ' + nm(b).toLowerCase() + ' ×' + q + '  (' + h + ')', h >= q ? '#a8d898' : '#e09070', COL.panel, LW - 5); }
          t.text(2, iy + infoH - 1, 'Работы: ' + row.r[3] + ' ч', COL.dim, COL.panel, LW - 4);
        } else if (row && row.repair) t.text(2, iy + 1, 'Enter — починить', COL.accent, COL.panel);
      }
      // узкий экран: рецепт листается стрелками над столом
      if (!LW && row) {
        const lab = row.repair ? 'Починить: ' + E.Items.name(row.repair) : nm(row.r[0]) + (row.r[1] > 1 ? ' ×' + row.r[1] : '') + (CR.canMake(row.r) ? ' ✓' : '');
        const rx0 = t.cols - RW, bw = Math.min(rx0 - 2, lab.length + 10), bx = Math.floor((rx0 - bw) / 2);
        t.box(bx, 1, bw, 3, COL.border, COL.panel);
        t.text(bx + 2, 2, '◀', COL.accent, COL.panel); t.text(bx + bw - 3, 2, '▶', COL.accent, COL.panel);
        t.text(bx + Math.floor((bw - lab.length) / 2), 2, lab, COL.selfg, COL.panel, bw - 6);
        t.hot(bx, 1, 4, 3, () => s.key({ k: 'up' })); t.hot(bx + bw - 4, 1, 4, 3, () => s.key({ k: 'down' }));
      }
      // ---- справа: сундук ----
      const rx = t.cols - RW;
      t.box(rx, y0, RW, H, '#c8a868', null, '');
      // ---- середина: стол ----
      const W = t.cols * cw, Hp = t.rows * ch;
      const tx0 = LW * cw, tx1 = rx * cw;
      const k = sm((now - s.t0) / 900);
      const sh = s.shake > 0 ? [Math.sin(now / 23) * s.shake * 0.12, Math.cos(now / 19) * s.shake * 0.1] : [0, 0];
      const C = s.cam = camera(k, (tx0 + tx1) / 2, Hp * 0.5, Math.min(tx1 - tx0, Hp) * 0.95, sh);
      s.lay = { tx0, tx1 };
      t.under = (ctx) => drawScene(ctx, C, tx0, tx1, Hp, now);
      // гнёзда: щелчок по положенной вещи — вернуть
      for (const sl of s.slots) {
        const p = C.P(sl.x, 0, sl.z), r = C.f / p[2] * 0.75;
        const cx0 = Math.floor((p[0] - r) / cw), cy0 = Math.floor((p[1] - r * 1.6) / ch);
        t.hot(cx0, cy0, Math.ceil(r * 2 / cw), Math.ceil(r * 2 / ch) + 1, () => { if (s.phase === 'pick') unplace(sl); }, { tip: () => [nm(sl.b) + ' ×' + sl.q] });
      }
      // кнопка «Соединить»
      if (s.phase === 'pick' && allIn()) {
        const bw = 22, bx = Math.floor((LW + rx) / 2 - bw / 2), by = t.rows - 5;
        t.box(bx, by, bw, 3, COL.accent, COL.panel);
        const lab = 'Соединить · Enter';
        t.text(bx + Math.floor((bw - lab.length) / 2), by + 1, lab, '#fff0c8', COL.panel);
        t.hot(bx, by, bw, 3, () => startWork());
      }
      // работа: щелчок по столу — удар
      if (s.phase === 'work' && cfg.mech !== 'hold') t.hot(LW, 1, rx - LW, t.rows - 2, () => press());
      // сундук рисуем поверх рамки
      drawShelf(t, rx, y0, RW, H, row);
      // сообщение
      if (s.msg && now - s.msgT < 2600) {
        const a = clamp(1 - (now - s.msgT - 2000) / 600, 0, 1), msg = s.msg, col = s.msgCol;
        t.post.push((ctx) => {
          ctx.save(); ctx.globalAlpha = a; ctx.font = '700 ' + Math.round(ch * 0.95) + 'px ' + t.family; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          const mx = (tx0 + tx1) / 2, my = ch * 2.6, w = ctx.measureText(msg).width + ch * 2;
          ctx.fillStyle = 'rgba(10,6,4,0.72)'; ctx.fillRect(mx - w / 2, my - ch * 0.8, w, ch * 1.6);
          ctx.strokeStyle = rgba(cfg.col, 0.6); ctx.strokeRect(mx - w / 2 + 0.5, my - ch * 0.8 + 0.5, w - 1, ch * 1.6 - 1);
          ctx.fillStyle = col; ctx.fillText(msg, mx, my); ctx.restore();
        });
      }
      // работа: счёт
      if (s.phase === 'work' && s.w) {
        const Wk = s.w;
        t.post.push((ctx) => {
          const mx = (tx0 + tx1) / 2, my = Hp - ch * 3.2;
          if (Wk.mech === 'hold') {
            const bw = Math.min(tx1 - tx0 - ch * 4, ch * 18);
            ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(mx - bw / 2, my - 5, bw, 10);
            const g = ctx.createLinearGradient(mx - bw / 2, 0, mx + bw / 2, 0); g.addColorStop(0, '#a05020'); g.addColorStop(1, '#ffd070');
            ctx.fillStyle = g; ctx.fillRect(mx - bw / 2, my - 5, bw * Wk.prog, 10);
            ctx.strokeStyle = 'rgba(255,220,160,0.5)'; ctx.strokeRect(mx - bw / 2 + 0.5, my - 4.5, bw - 1, 9);
            return;
          }
          const n = Wk.need, r = ch * 0.42;
          for (let i = 0; i < n; i++) {
            const x = mx + (i - (n - 1) / 2) * r * 2.8;
            ctx.beginPath(); ctx.arc(x, my, r, 0, TAU);
            ctx.fillStyle = i < Wk.good ? cfg.col : 'rgba(0,0,0,0.55)'; ctx.fill();
            ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,230,180,0.6)'; ctx.stroke();
            if (i < Wk.good) glow(ctx, x, my, r * 3, cfg.col, 0.35);
          }
          for (let i = 0; i < Wk.tries; i++) {
            const x = mx + (i - (Wk.tries - 1) / 2) * r * 2.2, y = my + r * 2.6;
            ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, TAU); ctx.fillStyle = i < Wk.bad ? '#e05040' : 'rgba(255,255,255,0.12)'; ctx.fill();
          }
        });
      }
      // вещь в руке (тянем)
      if (s._drag) {
        const ic = UI.itemIcon({ b: s._drag.b });
        t.over = (ctx) => {
          const p = cursor(), z = ch * 3.2, a = Math.sin(now / 160) * 0.08;
          ctx.save(); ctx.translate(p[0], p[1]);
          ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(z * 0.15, z * 0.55, z * 0.4, z * 0.14, 0, 0, TAU); ctx.fill();
          ctx.rotate(a); ctx.imageSmoothingEnabled = !UI.iconPx(); ctx.drawImage(ic, -z / 2, -z / 2 - z * 0.15, z, z); ctx.restore();
        };
      }
    };
    // ---------- сундук ----------
    function shelfList(row) {
      const map = new Map();
      for (const it of G.P.inv) { if (!it || !it.b) continue; const o = map.get(it.b) || { b: it.b, q: 0, it }; o.q += it.q || 1; map.set(it.b, o); }
      const need = row && row.r ? row.r[2] : {};
      const all = [...map.values()];
      const mats = new Set(); for (const r of recipes()) for (const b in r[2]) mats.add(b);
      all.sort((a, b) => ((need[b.b] ? 2 : mats.has(b.b) ? 1 : 0) - (need[a.b] ? 2 : mats.has(a.b) ? 1 : 0)) || nm(a.b).localeCompare(nm(b.b)));
      return { all, need, mats };
    }
    function drawShelf(t, rx, y0, RW, H, row) {
      const cw = t.cw, ch = t.ch, X = rx * cw, Y = y0 * ch, Wd = RW * cw, Hd = H * ch;
      const { all, need, mats } = shelfList(row);
      const cols = 3, pad = ch * 0.9, innerW = Wd - pad * 2, top = Y + ch * 2.4, bot = Y + Hd - pad;
      const rowsN = Math.max(1, Math.floor((bot - top) / (innerW / cols * 0.92)));
      const maxS = Math.max(0, Math.ceil(all.length / cols) - rowsN);
      s.shelfScroll = clamp(s.shelfScroll, 0, maxS);
      const list = all.slice(s.shelfScroll * cols, (s.shelfScroll + rowsN) * cols);
      // перспектива: дальний ряд уже, ближний шире — как открытый ящик под взглядом сверху
      const rowY = (i) => lerp(top, bot, i / rowsN), rowW = (i) => innerW * lerp(0.84, 1, i / rowsN);
      const cells = [];
      list.forEach((o, i) => {
        const r = Math.floor(i / cols), c = i % cols;
        const ya = rowY(r), yb = rowY(r + 1), wa = rowW(r), wb = rowW(r + 1), cx = X + Wd / 2;
        const quad = [[cx - wa / 2 + wa * c / cols, ya], [cx - wa / 2 + wa * (c + 1) / cols, ya], [cx - wb / 2 + wb * (c + 1) / cols, yb], [cx - wb / 2 + wb * c / cols, yb]];
        cells.push({ o, quad });
        const minx = Math.min(quad[0][0], quad[3][0]), maxx = Math.max(quad[1][0], quad[2][0]);
        t.hot(Math.floor(minx / cw), Math.floor(ya / ch), Math.max(1, Math.round((maxx - minx) / cw)), Math.max(1, Math.round((yb - ya) / ch)), (h, cx1, cy1, btn, px, py) => {
          if (s.phase !== 'pick') return;
          const p = cursor();
          s._drag = { b: o.b, sx: px != null ? px : p[0], sy: py != null ? py : p[1] };
        }, { tip: () => [nm(o.b) + ' ×' + o.q, need[o.b] ? 'Нужно для рецепта: ×' + need[o.b] : mats.has(o.b) ? 'Материал этой станции' : ''] });
      });
      t.post.push((ctx) => {
        const now = performance.now();
        // ящик: стенки, дно, доски
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = ch; ctx.fillStyle = '#2a1a0e'; ctx.fillRect(X + 2, Y + 2, Wd - 4, Hd - 4); ctx.restore();
        const g = ctx.createLinearGradient(0, Y, 0, Y + Hd); g.addColorStop(0, '#5a3a20'); g.addColorStop(1, '#3a2412');
        ctx.fillStyle = g; ctx.fillRect(X + 4, Y + 4, Wd - 8, Hd - 8);
        // внутренние стенки в перспективе
        const cx = X + Wd / 2, wT = rowW(0), wB = rowW(rowsN);
        ctx.beginPath(); ctx.moveTo(X + 6, Y + ch * 1.6); ctx.lineTo(X + Wd - 6, Y + ch * 1.6); ctx.lineTo(cx + wT / 2, top); ctx.lineTo(cx - wT / 2, top); ctx.closePath();
        const g2 = ctx.createLinearGradient(0, Y + ch * 1.6, 0, top); g2.addColorStop(0, '#7a5230'); g2.addColorStop(1, '#4a2e18'); ctx.fillStyle = g2; ctx.fill();
        for (const sx of [-1, 1]) {
          ctx.beginPath(); ctx.moveTo(cx + sx * (Wd / 2 - 6), Y + ch * 1.6); ctx.lineTo(cx + sx * wT / 2, top); ctx.lineTo(cx + sx * wB / 2, bot); ctx.lineTo(cx + sx * (Wd / 2 - 6), Y + Hd - 6); ctx.closePath();
          ctx.fillStyle = sx < 0 ? '#5e3c20' : '#3e2612'; ctx.fill();
        }
        ctx.beginPath(); ctx.moveTo(cx - wT / 2, top); ctx.lineTo(cx + wT / 2, top); ctx.lineTo(cx + wB / 2, bot); ctx.lineTo(cx - wB / 2, bot); ctx.closePath();
        const g3 = ctx.createLinearGradient(0, top, 0, bot); g3.addColorStop(0, '#3a2414'); g3.addColorStop(1, '#5a3a20'); ctx.fillStyle = g3; ctx.fill();
        // окантовка ящика и уголки
        ctx.strokeStyle = '#1a0e06'; ctx.lineWidth = 3; ctx.strokeRect(X + 4, Y + 4, Wd - 8, Hd - 8);
        ctx.strokeStyle = 'rgba(240,200,140,0.35)'; ctx.lineWidth = 1; ctx.strokeRect(X + 7, Y + 7, Wd - 14, Hd - 14);
        for (const [qx, qy] of [[X + 4, Y + 4], [X + Wd - 4, Y + 4], [X + 4, Y + Hd - 4], [X + Wd - 4, Y + Hd - 4]]) { const gg = ctx.createRadialGradient(qx, qy, 0, qx, qy, ch); gg.addColorStop(0, '#e0b070'); gg.addColorStop(1, '#6a4420'); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(qx, qy, ch * 0.45, 0, TAU); ctx.fill(); }
        ctx.font = '700 ' + Math.round(ch * 0.9) + 'px ' + t.family; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#f0d8a8';
        ctx.fillText('Сундук', cx, Y + ch * 0.95);
        // ячейки
        for (const c of cells) {
          const q = c.quad, o = c.o, nd = need[o.b], ok = nd ? o.q >= nd : true;
          ctx.beginPath(); q.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
          const cg = ctx.createLinearGradient(0, q[0][1], 0, q[3][1]); cg.addColorStop(0, 'rgba(0,0,0,0.45)'); cg.addColorStop(1, 'rgba(0,0,0,0.15)');
          ctx.fillStyle = cg; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,220,170,0.12)'; ctx.stroke();
          const cx1 = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, cy1 = (q[0][1] + q[3][1]) / 2, sz = Math.min(q[1][0] - q[0][0], q[3][1] - q[0][1]) * 0.86;
          const inUse = s.slots.some((sl) => sl.b === o.b && sl.tok);
          if (nd && !inUse) { const pul = 0.25 + 0.2 * Math.sin(now / 260); glow(ctx, cx1, cy1, sz * 0.75, ok ? '#ffd070' : '#ff6040', pul); }
          ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(cx1, cy1 + sz * 0.36, sz * 0.32, sz * 0.09, 0, 0, TAU); ctx.fill();
          ctx.globalAlpha = inUse || (s._drag && s._drag.b === o.b) ? 0.35 : 1;
          ctx.imageSmoothingEnabled = !UI.iconPx(); ctx.drawImage(UI.itemIcon(o.it), cx1 - sz / 2, cy1 - sz / 2 - sz * 0.06, sz, sz);
          ctx.globalAlpha = 1;
          if (o.q > 1 || nd) {
            const lab = nd ? o.q + '/' + nd : '×' + o.q;
            ctx.font = '700 ' + Math.round(ch * 0.72) + 'px ' + t.family; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
            ctx.lineWidth = 3; ctx.strokeStyle = '#120a04'; ctx.strokeText(lab, q[2][0] - 3, q[2][1] - 3);
            ctx.fillStyle = nd ? (ok ? '#b8f0a0' : '#ff9070') : '#f0e0c0'; ctx.fillText(lab, q[2][0] - 3, q[2][1] - 3);
          }
        }
        if (!cells.length) { ctx.fillStyle = 'rgba(240,220,190,0.6)'; ctx.font = Math.round(ch * 0.85) + 'px ' + t.family; ctx.textAlign = 'center'; ctx.fillText('пусто', cx, (top + bot) / 2); }
        if (maxS > 0) { ctx.fillStyle = 'rgba(240,210,160,0.7)'; ctx.font = Math.round(ch * 0.7) + 'px ' + t.family; ctx.textAlign = 'center'; ctx.fillText('колесо — листать (' + (s.shelfScroll + 1) + '/' + (maxS + 1) + ')', cx, Y + Hd - ch * 0.5); }
      });
    }
    // ---------- сцена ----------
    function drawScene(c, C, tx0, tx1, Hp, now) {
      const Wp = UI.t.cols * UI.t.cw;
      // мастерская: тёмная стена, свет лампы
      const bg = c.createLinearGradient(0, 0, 0, Hp); bg.addColorStop(0, '#120c0a'); bg.addColorStop(0.6, '#24160e'); bg.addColorStop(1, '#0c0806');
      c.fillStyle = bg; c.fillRect(0, 0, Wp, Hp);
      // доски стены
      for (let i = -8; i <= 8; i++) poly(c, C, [[i * 1.2, 0, -5], [i * 1.2 + 1.16, 0, -5], [i * 1.2 + 1.16, 7, -5], [i * 1.2, 7, -5]], i % 2 ? '#2a1c12' : '#2e1f14', 'rgba(0,0,0,0.5)');
      // инструменты на стене — силуэты
      c.fillStyle = 'rgba(0,0,0,0.45)';
      for (let i = 0; i < 6; i++) { const p = C.P(-4 + i * 1.6, 4.2, -4.9), q = C.P(-4 + i * 1.6, 2.6 + (i % 3) * 0.3, -4.9); c.fillRect(p[0] - 2, p[1], 4, q[1] - p[1]); c.beginPath(); c.arc(q[0], q[1], (C.f / q[2]) * 0.15, 0, TAU); c.fill(); }
      // свет лампы и огня станции
      const lamp = C.P(-2.2, 4.6, -2.5);
      glow(c, lamp[0], lamp[1], C.f * 0.9, '#ffb060', 0.22);
      if (stKey === 'ANVIL' || stKey === 'SMOKER') { const fp = C.P(-3.4, 1.2, -4.2); glow(c, fp[0], fp[1], C.f * (0.7 + 0.05 * Math.sin(now / 90)), '#ff6a20', 0.35); }
      // стол
      const T0 = [-5.6, 0, -3.8], T1 = [5.6, 0, 3.3];
      poly(c, C, [[T0[0], -0.5, T1[2]], [T1[0], -0.5, T1[2]], [T1[0], 0, T1[2]], [T0[0], 0, T1[2]]], tone(cfg.top2, -0.25), 'rgba(0,0,0,0.6)');
      const planks = 8;
      for (let i = 0; i < planks; i++) {
        const za = lerp(T0[2], T1[2], i / planks), zb = lerp(T0[2], T1[2], (i + 1) / planks);
        poly(c, C, [[T0[0], 0, za], [T1[0], 0, za], [T1[0], 0, zb], [T0[0], 0, zb]], i % 2 ? cfg.top : cfg.top2, 'rgba(0,0,0,0.45)');
        // волокна
        c.strokeStyle = 'rgba(0,0,0,0.12)'; c.lineWidth = 1;
        for (let j = 0; j < 3; j++) { const z = lerp(za, zb, (j + 1) / 4); c.beginPath(); for (let x = T0[0]; x <= T1[0]; x += 0.55) { const p = C.P(x, 0, z + Math.sin(x * 1.7 + i * 2 + j) * 0.04); if (x === T0[0]) c.moveTo(p[0], p[1]); else c.lineTo(p[0], p[1]); } c.stroke(); }
      }
      // нагар у кузни, бархат у ювелира
      if (stKey === 'ANVIL') { const p = C.P(0, 0, -0.2); const g = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], C.f * 0.5); g.addColorStop(0, 'rgba(0,0,0,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(p[0] - C.f, p[1] - C.f, C.f * 2, C.f * 2); }
      if (stKey === 'JEWELER') disc(c, C, 0, 0.01, -0.2, 1.7, '#4a1420', 'rgba(0,0,0,0.4)', 40);
      // свет лампы на столе
      const lp = C.P(-1.5, 0, -0.5), lg = c.createRadialGradient(lp[0], lp[1], 0, lp[0], lp[1], C.f * 0.8);
      lg.addColorStop(0, 'rgba(255,200,130,0.16)'); lg.addColorStop(1, 'rgba(255,200,130,0)'); c.fillStyle = lg; c.fillRect(0, 0, Wp, Hp);
      // мелочи на столе
      props(c, C, now);
      // гнёзда
      for (const sl of s.slots) {
        const pulse = sl.tok ? 0 : 0.5 + 0.5 * Math.sin(now / 300);
        disc(c, C, sl.x, 0.005, sl.z, 0.62, sl.tok ? 'rgba(0,0,0,0.18)' : 'rgba(255,210,140,' + (0.06 + pulse * 0.06) + ')', sl.tok ? 'rgba(255,220,160,0.2)' : 'rgba(255,220,160,' + (0.35 + pulse * 0.35) + ')');
        if (!sl.tok) {
          const p = C.P(sl.x, 0.02, sl.z), sz = C.f / p[2] * 0.8;
          c.globalAlpha = 0.28; c.drawImage(UI.itemIcon({ b: sl.b }), p[0] - sz / 2, p[1] - sz * 0.8, sz, sz); c.globalAlpha = 1;
          c.font = '700 ' + Math.round(sz * 0.26) + 'px ' + UI.t.family; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(255,230,190,0.8)';
          c.fillText('×' + sl.q, p[0], p[1] + sz * 0.42);
        }
      }
      // работа: заготовка и инструмент
      workpiece(c, C, now);
      // вещи на столе (дальние — раньше)
      const toks = s.tokens.slice().sort((a, b) => a.z - b.z);
      for (const k of toks) {
        const base = C.P(k.x, 0, k.z), p = C.P(k.x, k.y, k.z), sz = C.f / p[2] * 1.15 * (k.scale == null ? 1 : k.scale);
        const ha = clamp(1 - k.y / 3, 0.15, 1);
        c.fillStyle = 'rgba(0,0,0,' + (0.45 * ha) + ')'; c.beginPath(); c.ellipse(base[0], base[1], sz * 0.36 * (1.2 - ha * 0.2), sz * 0.11, 0, 0, TAU); c.fill();
        const ic = UI.itemIcon({ b: k.b }), n = Math.min(3, k.q);
        c.save(); c.translate(p[0], p[1]); c.rotate(k.rot * (k.state === 'rest' ? 0.3 : 1)); c.imageSmoothingEnabled = !UI.iconPx();
        for (let i = n - 1; i >= 0; i--) c.drawImage(ic, -sz / 2 + i * sz * 0.08, -sz * 0.92 - i * sz * 0.06, sz, sz);
        c.restore();
        if (k.q > 1 && k.state === 'rest') { c.font = '700 ' + Math.round(sz * 0.24) + 'px ' + UI.t.family; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = '#120a04'; c.strokeText('×' + k.q, p[0] + sz * 0.32, p[1] - sz * 0.05); c.fillStyle = '#f8e8c8'; c.fillText('×' + k.q, p[0] + sz * 0.32, p[1] - sz * 0.05); }
      }
      // частицы
      for (const pt of s.parts) {
        const p = C.P(pt.x, pt.y, pt.z), a = 1 - pt.life / pt.max, r = Math.max(1, C.f / p[2] * pt.r);
        if (pt.kind === 'smoke') { const g = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], r * 2); g.addColorStop(0, 'rgba(150,140,140,' + (0.22 * a) + ')'); g.addColorStop(1, 'rgba(150,140,140,0)'); c.fillStyle = g; c.fillRect(p[0] - r * 2, p[1] - r * 2, r * 4, r * 4); continue; }
        if (pt.kind === 'spark' || pt.kind === 'star') { c.globalCompositeOperation = 'lighter'; glow(c, p[0], p[1], r * 4, pt.col, a * 0.8); c.fillStyle = rgba('#fff8e0', a); c.fillRect(p[0] - r * 0.5, p[1] - r * 0.5, r, r); c.globalCompositeOperation = 'source-over'; continue; }
        if (pt.kind === 'curl') { c.strokeStyle = rgba(pt.col, a); c.lineWidth = Math.max(1, r * 0.5); c.beginPath(); c.arc(p[0], p[1], r * 1.3, pt.life * 9, pt.life * 9 + 4); c.stroke(); continue; }
        c.fillStyle = rgba(pt.col, a * 0.6); c.beginPath(); c.arc(p[0], p[1], r, 0, TAU); c.fill();
      }
      // итог: вещь поднимается, вертится и светится
      if (s.phase === 'done' && s.out) {
        const u = clamp((now - s.dt0) / 1700, 0, 1), y = 1.4 + sm(u / 0.5) * 1.3, p = C.P(0, y, -0.2), sz = C.f / p[2] * 1.9 * (u > 0.8 ? 1 - (u - 0.8) * 3 : 1);
        const rays = 12, rr = sz * 1.2;
        c.save(); c.translate(p[0], p[1]); c.rotate(now / 1400); c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < rays; i++) { c.rotate(TAU / rays); c.fillStyle = rgba(cfg.col, 0.12); c.beginPath(); c.moveTo(0, 0); c.lineTo(rr, -rr * 0.08); c.lineTo(rr, rr * 0.08); c.closePath(); c.fill(); }
        c.restore(); c.globalCompositeOperation = 'source-over';
        glow(c, p[0], p[1], sz, cfg.col, 0.45);
        const sp = Math.cos(now / 260);
        c.save(); c.translate(p[0], p[1]); c.scale(Math.max(0.08, Math.abs(sp)), 1); c.imageSmoothingEnabled = !UI.iconPx(); c.drawImage(UI.itemIcon({ b: s.out }), -sz / 2, -sz / 2, sz, sz); c.restore();
      }
      // виньетка и лёгкий тёплый тон
      const vg = c.createRadialGradient((tx0 + tx1) / 2, Hp * 0.55, Hp * 0.25, (tx0 + tx1) / 2, Hp * 0.55, Hp * 0.95);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.65)'); c.fillStyle = vg; c.fillRect(0, 0, Wp, Hp);
    }
    // постоянные вещи станции
    function props(c, C, now) {
      if (stKey === 'ANVIL') {
        // ведро с водой и клещи
        cyl(c, C, -4.2, -2.6, 0, 0.9, 0.55, '#5a4a3a', '#2a4050');
        for (const dx of [-0.08, 0.08]) poly(c, C, [[3.2 + dx, 0.03, -2.8], [4.6 + dx, 0.03, -1.9], [4.6 + dx + 0.06, 0.03, -1.86], [3.2 + dx + 0.06, 0.03, -2.76]], '#2a2a2e');
        // наковальня: основание, шейка, рабочая плита, рог
        box(c, C, -1.1, 0, -0.9, 1.1, 0.35, 0.5, '#3a3a40');
        box(c, C, -0.6, 0.35, -0.6, 0.6, 0.95, 0.2, '#44444c');
        box(c, C, -1.25, 0.95, -0.75, 1.15, 1.25, 0.35, '#55555e', { top: '#7a7a86' });
        poly(c, C, [[1.15, 0.95, -0.7], [2.3, 1.18, -0.2], [1.15, 1.25, 0.3]], '#4a4a54', 'rgba(0,0,0,0.4)');
        poly(c, C, [[1.15, 1.25, -0.75], [2.3, 1.2, -0.2], [1.15, 1.25, 0.35]], '#6e6e7a');
        if (s.phase !== 'work') { // молот лежит
          box(c, C, 2.6, 0, 0.6, 4.4, 0.16, 0.82, '#6a4a2a');
          box(c, C, 4.2, 0, 0.35, 4.75, 0.42, 1.05, '#4a4a52');
        }
      } else if (stKey === 'WORKBENCH') {
        // тиски
        box(c, C, -5.0, 0, 1.6, -3.9, 0.7, 2.6, '#5a5a62');
        box(c, C, -5.3, 0.25, 2.0, -3.6, 0.38, 2.15, '#3a3a40');
        // пила и стамески
        poly(c, C, [[2.2, 0.02, -2.9], [4.8, 0.02, -2.4], [4.8, 0.02, -1.9], [2.4, 0.02, -2.5]], '#a8acb4', 'rgba(0,0,0,0.5)');
        box(c, C, 1.5, 0, -2.95, 2.3, 0.22, -2.45, '#7a4a28');
        for (let i = 0; i < 3; i++) { box(c, C, 3.1 + i * 0.5, 0, 0.9, 3.3 + i * 0.5, 0.12, 2.1, '#7a5030'); box(c, C, 3.13 + i * 0.5, 0, 0.3, 3.27 + i * 0.5, 0.06, 0.9, '#b0b4bc'); }
        // стружка
        c.strokeStyle = 'rgba(230,200,150,0.6)'; c.lineWidth = 1.5;
        for (let i = 0; i < 8; i++) { const p = C.P(-3 + (i * 0.9) % 5, 0.02, -2.6 + (i * 0.53) % 1.2); c.beginPath(); c.arc(p[0], p[1], 3 + (i % 3), i, i + 4); c.stroke(); }
      } else if (stKey === 'JEWELER') {
        // свеча, лупа
        cyl(c, C, -3.6, -2.4, 0, 0.9, 0.22, '#e8dcc0');
        const f = C.P(-3.6, 1.1, -2.4); glow(c, f[0], f[1], C.f * 0.25, '#ffc060', 0.6 + 0.1 * Math.sin(now / 80));
        c.fillStyle = '#fff0c0'; c.beginPath(); c.ellipse(f[0], f[1], 2.5, 6, 0, 0, TAU); c.fill();
        disc(c, C, 3.4, 0.05, -2.2, 0.55, 'rgba(180,220,255,0.18)', '#c8a050');
        poly(c, C, [[3.8, 0.04, -1.8], [4.9, 0.04, -0.9], [4.98, 0.04, -1.0], [3.88, 0.04, -1.9]], '#6a4a2a');
      } else if (stKey === 'LOOM') {
        // рама станка: задний и передний брус
        box(c, C, -3.2, 0, -2.2, 3.2, 0.45, -1.8, '#6a4628');
        box(c, C, -3.2, 0, 1.0, 3.2, 0.45, 1.4, '#6a4628');
        for (const x of [-3.4, 3.2]) box(c, C, x, 0, -2.3, x + 0.2, 0.9, 1.5, '#5a3a20');
      } else if (stKey === 'SMOKER') {
        // очаг из кирпича
        box(c, C, -1.6, 0, -1.4, 1.6, 0.4, 0.8, '#7a3a2a', { top: '#2a1a14' });
        for (let i = 0; i < 9; i++) { const p = C.P(-1.2 + (i % 3) * 1.2, 0.42, -1.0 + Math.floor(i / 3) * 0.6), r = C.f / p[2] * 0.22; glow(c, p[0], p[1], r * 2.4, '#ff6020', 0.5 + 0.2 * Math.sin(now / 150 + i)); c.fillStyle = '#ffb060'; c.beginPath(); c.arc(p[0], p[1], r * 0.35, 0, TAU); c.fill(); }
        // решётка и перекладина
        for (let i = 0; i < 7; i++) poly(c, C, [[-1.5 + i * 0.5, 0.6, -1.3], [-1.45 + i * 0.5, 0.6, -1.3], [-1.45 + i * 0.5, 0.6, 0.7], [-1.5 + i * 0.5, 0.6, 0.7]], '#2a2a2e');
        box(c, C, -2, 2.6, -0.4, 2, 2.72, -0.28, '#5a3a20');
      }
    }
    // заготовка во время работы
    function workpiece(c, C, now) {
      const W = s.w;
      if (!W || (s.phase !== 'work' && !(s.phase === 'done' && !s.out))) return;
      const pos = W.mech === 'timing' ? (W.pos - 0.5) * 2.4 : 0, st = W.strike, sa = st ? clamp((now - st.t) / 180, 0, 1) : 1;
      if (stKey === 'ANVIL') {
        const flat = W.good / Math.max(1, W.need);
        const y0 = 1.25, y1 = y0 + 0.28 * (1 - flat * 0.5), hw = 1.1 + flat * 0.3;
        // слиток светится: от красного к жёлтому
        box(c, C, -hw, y0, -0.45, hw, y1, 0.05, '#d04a10', { top: '#ff9a30', front: '#b03a08' });
        // жар — место, куда бить
        const zx = (W.zc - 0.5) * 2.4, zw = W.zone * 1.2;
        poly(c, C, [[zx - zw, y1 + 0.01, -0.45], [zx + zw, y1 + 0.01, -0.45], [zx + zw, y1 + 0.01, 0.05], [zx - zw, y1 + 0.01, 0.05]], 'rgba(255,240,150,' + (0.6 + 0.25 * Math.sin(now / 90)) + ')');
        const zp = C.P(zx, y1, -0.2); glow(c, zp[0], zp[1], C.f * 0.2, '#ffd060', 0.5);
        // молот над слитком: при ударе падает
        const hy = st && sa < 1 ? lerp(y1 + 0.05, y1 + 1.6, Math.abs(sa * 2 - 1)) : y1 + 1.6 + Math.sin(now / 200) * 0.05;
        const hx = st && sa < 1 ? (st.pos - 0.5) * 2.4 : pos;
        box(c, C, hx + 0.25, hy + 0.15, -0.28, hx + 2.6, hy + 0.32, -0.12, '#6a4a2a');
        box(c, C, hx - 0.32, hy, -0.5, hx + 0.32, hy + 0.48, 0.1, '#5a5a64', { top: '#8a8a96' });
        if (!st || sa >= 1) { const sp = C.P(hx, y1, -0.2); c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(sp[0], sp[1], C.f / sp[2] * 0.32, C.f / sp[2] * 0.1, 0, 0, TAU); c.fill(); }
      } else if (stKey === 'WORKBENCH') {
        box(c, C, -1.6, 0, -0.6, 1.6, 0.42, 0.25, '#c89458', { top: '#e0b070' });
        for (const cu of W.cuts) { const x = (cu - 0.5) * 2.4; poly(c, C, [[x - 0.06, 0.43, -0.6], [x + 0.06, 0.43, -0.6], [x + 0.06, 0.43, 0.25], [x - 0.06, 0.43, 0.25]], '#5a3a1a'); }
        const zx = (W.zc - 0.5) * 2.4, zw = W.zone * 1.2;
        poly(c, C, [[zx - zw, 0.425, -0.6], [zx + zw, 0.425, -0.6], [zx + zw, 0.425, 0.25], [zx - zw, 0.425, 0.25]], 'rgba(255,240,200,0.28)');
        poly(c, C, [[zx - 0.02, 0.43, -0.62], [zx + 0.02, 0.43, -0.62], [zx + 0.02, 0.43, 0.27], [zx - 0.02, 0.43, 0.27]], '#2a1a10');
        const hy = st && sa < 1 ? lerp(0.45, 1.3, Math.abs(sa * 2 - 1)) : 1.3 + Math.sin(now / 180) * 0.04, hx = st && sa < 1 ? (st.pos - 0.5) * 2.4 : pos;
        box(c, C, hx - 0.08, hy + 0.35, -0.3, hx + 0.08, hy + 1.3, -0.1, '#7a5030');
        poly(c, C, [[hx - 0.12, hy + 0.35, -0.2], [hx + 0.12, hy + 0.35, -0.2], [hx, hy, -0.2]], '#c0c4cc', '#2a2a2a');
      } else if (stKey === 'LOOM') {
        // основа: нити от заднего бруса к переднему; ткань растёт от переднего
        const rowsN = W.need, grown = W.rowsDone / rowsN;
        c.strokeStyle = 'rgba(240,230,210,0.7)'; c.lineWidth = 1;
        for (let i = 0; i <= 26; i++) { const x = -2.8 + i * 5.6 / 26, a = C.P(x, 0.45, -1.8), b = C.P(x, 0.45, 1.0); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
        if (grown > 0) poly(c, C, [[-2.8, 0.46, 1.0 - grown * 2.4], [2.8, 0.46, 1.0 - grown * 2.4], [2.8, 0.46, 1.0], [-2.8, 0.46, 1.0]], '#c8a878', 'rgba(0,0,0,0.3)');
        const lineZ = 1.0 - grown * 2.4 - 0.3;
        // зев: где челнок пройдёт
        const zx = (W.zc - 0.5) * 5, zw = W.zone * 2.6;
        poly(c, C, [[zx - zw, 0.47, lineZ - 0.15], [zx + zw, 0.47, lineZ - 0.15], [zx + zw, 0.47, lineZ + 0.15], [zx - zw, 0.47, lineZ + 0.15]], 'rgba(255,230,160,' + (0.3 + 0.15 * Math.sin(now / 120)) + ')');
        const sx = (W.pos - 0.5) * 5;
        poly(c, C, [[sx - 0.6, 0.55, lineZ], [sx - 0.2, 0.62, lineZ - 0.14], [sx + 0.2, 0.62, lineZ - 0.14], [sx + 0.6, 0.55, lineZ], [sx + 0.2, 0.62, lineZ + 0.14], [sx - 0.2, 0.62, lineZ + 0.14]], '#8a5a30', '#2a1a0a');
        // бёрдо: ударяет при броске
        const bz = st && sa < 1 ? lerp(lineZ + 0.1, lineZ + 0.9, Math.abs(sa * 2 - 1)) : lineZ + 0.9;
        box(c, C, -3, 0.45, bz, 3, 0.75, bz + 0.12, '#7a5030');
      } else if (stKey === 'JEWELER') {
        // шпиндель и камень
        cyl(c, C, 0, -0.2, 0, 0.7, 0.25, '#8a7a5a');
        const gp = C.P(0, 1.3, -0.2), R = C.f / gp[2] * 0.75, a0 = W.ang, n = 8;
        // луч от свечи к камню
        const lp = C.P(-3.6, 1.1, -2.4); c.globalCompositeOperation = 'lighter';
        const bg = c.createLinearGradient(lp[0], lp[1], gp[0], gp[1]); bg.addColorStop(0, 'rgba(255,220,150,0.0)'); bg.addColorStop(1, 'rgba(255,220,150,0.25)');
        c.fillStyle = bg; c.beginPath(); c.moveTo(lp[0], lp[1]); c.lineTo(gp[0] - R * 0.3, gp[1] - R * 0.2); c.lineTo(gp[0] + R * 0.3, gp[1] + R * 0.2); c.closePath(); c.fill(); c.globalCompositeOperation = 'source-over';
        // грани: каждая темнее/светлее по углу
        for (let i = 0; i < n; i++) {
          const a = a0 + i / n * TAU, b = a + TAU / n, mid = (a + b) / 2;
          const facing = Math.cos(mid - W.zc), lit = clamp(0.25 + facing * 0.6, 0.08, 1);
          c.beginPath(); c.moveTo(gp[0], gp[1] - R * 0.9); c.lineTo(gp[0] + Math.cos(a) * R, gp[1] + Math.sin(a) * R * 0.35); c.lineTo(gp[0] + Math.cos(b) * R, gp[1] + Math.sin(b) * R * 0.35); c.closePath();
          c.fillStyle = tone('#5ab0e8', lit - 0.5); c.fill(); c.strokeStyle = 'rgba(220,250,255,0.5)'; c.lineWidth = 1; c.stroke();
          c.beginPath(); c.moveTo(gp[0], gp[1] + R * 0.8); c.lineTo(gp[0] + Math.cos(a) * R, gp[1] + Math.sin(a) * R * 0.35); c.lineTo(gp[0] + Math.cos(b) * R, gp[1] + Math.sin(b) * R * 0.35); c.closePath();
          c.fillStyle = tone('#3a80c0', lit - 0.7); c.fill(); c.stroke();
        }
        // кольцо-подсказка: светлый сектор и бегущая метка
        c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,0.12)'; c.beginPath(); c.ellipse(gp[0], gp[1], R * 1.45, R * 0.55, 0, 0, TAU); c.stroke();
        c.strokeStyle = 'rgba(255,240,180,0.85)'; c.beginPath(); c.ellipse(gp[0], gp[1], R * 1.45, R * 0.55, 0, W.zc - W.zone * Math.PI, W.zc + W.zone * Math.PI); c.stroke();
        const mx = gp[0] + Math.cos(a0) * R * 1.45, my = gp[1] + Math.sin(a0) * R * 0.55; glow(c, mx, my, R * 0.4, '#a0e0ff', 0.9); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(mx, my, 3, 0, TAU); c.fill();
        if (st && sa < 1 && st.good) glow(c, gp[0], gp[1], R * 2.2 * (1 - sa), '#e0f8ff', 0.6);
      } else if (stKey === 'SMOKER') {
        // кусок на крюке
        const p = C.P(0, 2.0, -0.35), r = C.f / p[2] * 0.5;
        c.strokeStyle = '#3a3a3e'; c.lineWidth = 2; const hk = C.P(0, 2.6, -0.35); c.beginPath(); c.moveTo(hk[0], hk[1]); c.lineTo(p[0], p[1] - r); c.stroke();
        const g = c.createRadialGradient(p[0] - r * 0.3, p[1] - r * 0.3, r * 0.1, p[0], p[1], r * 1.2); g.addColorStop(0, tone('#c06040', W.prog * 0.2)); g.addColorStop(1, tone('#6a2a18', -0.2 - W.prog * 0.3));
        c.fillStyle = g; c.beginPath(); c.ellipse(p[0], p[1], r * 0.7, r, 0, 0, TAU); c.fill();
        // градусник жара: окно игрока и нужный жар
        const gx0 = C.P(2.6, 0.5, -0.2), gx1 = C.P(2.6, 2.7, -0.2), gw = C.f / gx0[2] * 0.25;
        c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(gx0[0] - gw / 2, gx1[1], gw, gx0[1] - gx1[1]);
        const yAt = (v) => lerp(gx0[1], gx1[1], v);
        c.fillStyle = W.inside ? 'rgba(140,230,120,0.55)' : 'rgba(255,170,90,0.45)'; c.fillRect(gx0[0] - gw / 2, yAt(W.win + W.zone), gw, yAt(W.win) - yAt(W.win + W.zone));
        const ty = yAt(W.tgt); glow(c, gx0[0], ty, gw * 1.4, '#ffe0a0', 0.8); c.fillStyle = '#fff4d0'; c.fillRect(gx0[0] - gw * 0.8, ty - 2, gw * 1.6, 4);
        c.strokeStyle = '#c8a060'; c.lineWidth = 1.5; c.strokeRect(gx0[0] - gw / 2, gx1[1], gw, gx0[1] - gx1[1]);
      }
    }
    UI.push(s);
    return s;
  };
})(window.EOF);
