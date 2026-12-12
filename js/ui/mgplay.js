'use strict';
// Мини-игры промысла, где надо не «жать вовремя», а думать руками. Пять дел:
//   lock  — взлом: ищешь на ощупь штифт, который держит замок; поднимаешь его до щелчка
//           и отпускаешь. Свободный штифт пружинит, держащий упирается, на линии разлома
//           сопротивление проседает. Перебор срывает штифт, лишний нажим гнёт отмычку;
//   reel  — вываживание: рыба рвётся в стороны, ведёшь удилище ей наперерез и подматываешь.
//           Леска перетянута — лопнет, провисла надолго — рыба сойдёт. Уставшая рыба идёт сама;
//   chop  — рубка: дерево клонится на одну сторону. Подруби с наклона, потом пили с другой.
//           Замах держишь: слабо — скользом, через край — топор завязнет, расшатывай ◀ ▶;
//   vein  — кирка: стена породы, жила в ней спрятана. Удар по камню отзывается звуком,
//           в разбитой выемке видно, сколько руды рядом. Пустоты обрушивают кровлю, удары кончаются;
//   dig   — травы: рыхли землю вокруг корня, не задев его, потом тяни понемногу —
//           пока земля держит корень, стебель натягивается и может лопнуть.
// Вызов: UI.mgPlay({ type: <старый вид>, play: 'lock'|'reel'|'chop'|'vein'|'dig', ... }, done) →
// done({ ok, q }). Если в localStorage eotf_mg = 'classic' — прежняя мини-игра по полю type.
// Управление: стрелки или WASD, Пробел/Enter — основное действие (держать или жать),
// у «трав» F/E — тянуть; на экране — кнопки (их можно держать пальцем), клетки — касанием.
(function (E) {
  const UI = E.UI, COL = UI.COL;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), rnd = (a, b) => a + Math.random() * (b - a), ri = (a, b) => Math.floor(rnd(a, b + 1));
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const KEYS = { ArrowLeft: 'L', KeyA: 'L', ArrowRight: 'R', KeyD: 'R', ArrowUp: 'U', KeyW: 'U', ArrowDown: 'D', KeyS: 'D', Space: 'A', Enter: 'A', NumpadEnter: 'A', KeyE: 'A', KeyF: 'B' };
  const GAMES = {};
  UI.mgClassic = () => { try { return localStorage.getItem('eotf_mg') === 'classic'; } catch (e) { return false; } };
  UI.mgGames = GAMES;

  // ---------- общая рамка: ввод, кнопки, рисунок ----------
  UI.mgInteract = function (o, done) {
    const GM = GAMES[o.play];
    o = Object.assign({ need: 3, tries: 3, speed: 1, zone: 0.2, col: '#e8c060', time: 60 }, o);
    // навык: TR.play расширяет zone и замедляет speed; zone0 — исходная ширина
    o.ez = clamp(o.zone / (o.zone0 || o.zone), 1, 1.9);
    const held = { L: false, R: false, U: false, D: false, A: false, B: false }, ptr = {};
    const keymap = Object.assign({}, KEYS, GM.keys || {});
    let finished = false, raf = 0, last = performance.now(), btnRects = [], area = null;
    const st = { t0: performance.now(), flash: null, msg: '', note: '', bad: 0, good: 0 };
    const api = {
      o, st, held,
      flash(good, text, perfect) { st.flash = { good, text, perfect, t: performance.now() }; },
      note(s) { st.note = s; },
      finish(ok, q) {
        if (finished) return;
        finished = true; cancelAnimationFrame(raf); detach();
        q = ok ? clamp(q == null ? 0.6 : q, 0.35, 1) : 0;
        st.msg = ok ? (q > 0.85 ? 'Мастерски!' : 'Получилось.') : 'Не вышло.';
        UI.render();
        setTimeout(() => { if (UI.top() === s) UI.pop(); UI.render(); done && done({ ok, q, perfect: q > 0.9 ? 1 : 0 }); }, ok ? 650 : 800);
      },
      miss() { if (o.onMiss) o.onMiss(st); },
      elapsed: () => (performance.now() - st.t0) / 1000,
    };
    const g = GM.init(o, api);
    const tap = (id) => { if (!finished && GM.tap) GM.tap(g, id, api); UI.render(); };
    const step = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!finished) {
        GM.step(g, dt, held, api);
        if (!finished && api.elapsed() > o.time) { api.flash(false, 'Время вышло'); GM.timeout ? GM.timeout(g, api) : api.finish(false); }
      }
      UI.render();
      if (!finished) raf = requestAnimationFrame(step);
    };
    // ввод
    const kd = (ev) => {
      if (UI.top() !== s) return;
      const id = keymap[ev.code]; if (!id) return;
      ev.preventDefault();
      if (ev.repeat) { if (GM.rep && 'LRUD'.includes(id)) tap(id); return; }
      held[id] = true; tap(id);
    };
    const ku = (ev) => { const id = keymap[ev.code]; if (id) { held[id] = false; if (GM.up) GM.up(g, id, api); } };
    const cellOf = (ev) => {
      const t = UI.t;
      // мышь захвачена игрой — щёлкают там, где нарисованный курсор
      if (document.pointerLockElement === t.cv && UI.vcur) return [UI.vcur[0], UI.vcur[1]];
      const r = t.cv.getBoundingClientRect(); return [(ev.clientX - r.left), (ev.clientY - r.top)];
    };
    const pd = (ev) => {
      if (UI.top() !== s || finished) return;
      const [px, py] = cellOf(ev);
      const b = btnRects.find((q) => px >= q.x && px < q.x + q.w && py >= q.y && py < q.y + q.h);
      if (b) { held[b.id] = true; ptr[ev.pointerId] = b.id; tap(b.id); return; }
      if (s.d3) { const cell = UI.MGP3.pick(g, px, py); if (cell && GM.cellTap) { GM.cellTap(g, cell.q, cell.r, api); UI.render(); } return; }
      if (area && GM.click && px >= area.x && px < area.x + area.w && py >= area.y && py < area.y + area.h) { GM.click(g, (px - area.x) / area.w, (py - area.y) / area.h, api); UI.render(); }
    };
    const pu = (ev) => { const id = ptr[ev.pointerId]; if (id) { delete ptr[ev.pointerId]; held[id] = false; if (GM.up) GM.up(g, id, api); } };
    const blur = () => { for (const k in held) held[k] = false; };
    const attach = () => { window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true); window.addEventListener('pointerdown', pd, true); window.addEventListener('pointerup', pu, true); window.addEventListener('pointercancel', pu, true); window.addEventListener('blur', blur); };
    const detach = () => { window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true); window.removeEventListener('pointerdown', pd, true); window.removeEventListener('pointerup', pu, true); window.removeEventListener('pointercancel', pu, true); window.removeEventListener('blur', blur); };
    const s = {
      name: 'minigame', full: true, mg: o.play,
      draw(t) {
        // объёмная сцена на весь экран — как у остальных мини-игр (UI.MG3_OFF = true — плоский вид)
        s.d3 = !!(UI.MGP3 && UI.MGP3.has(o.play) && !UI.MG3_OFF);
        if (s.d3) {
          t.hot(0, 0, t.cols, t.rows, () => {});
          t.post.push((ctx) => { try { btnRects = UI.MGP3.frame(ctx, t, o, g, st, held, GM, performance.now()) || btnRects; } catch (e) { if (window.console) console.warn('mgplay3d', e); } });
          return;
        }
        // на весь экран: тёмный фон, посередине — окно дела
        for (let yy = 0; yy < t.rows; yy++) t.text(0, yy, ' '.repeat(t.cols), COL.faint, COL.bg);
        const W = Math.min(t.cols - 2, 92), H = Math.min(t.rows - 1, 32);
        const x0 = Math.floor((t.cols - W) / 2), y0 = Math.max(0, Math.floor((t.rows - H) / 2));
        t.box(x0, y0, W, H, COL.accent, COL.panel, o.title);
        // подсказка — до трёх строк
        const words = (GM.hint(g, o) || '').split(' '), lines = [''], HL = t.rows < 26 ? 2 : 3;
        for (const w of words) { const l = lines[lines.length - 1]; if ((l + ' ' + w).trim().length > W - 4 && lines.length < HL) lines.push(w); else lines[lines.length - 1] = (l + ' ' + w).trim(); }
        lines.forEach((l, i) => t.text(x0 + 2, y0 + 1 + i, l, COL.dim, COL.panel, W - 4));
        // строка состояния и кнопки
        const stat = GM.status(g, o) + (st.msg ? '   ' + st.msg : '');
        t.text(x0 + 2, y0 + H - 4, stat, st.msg ? COL.accent : COL.text, COL.panel, W - 4);
        if (st.note) t.text(x0 + 2, y0 + H - 5, st.note, '#c8b890', COL.panel, W - 4);
        const bs = GM.buttons(g, o), gap = 1, bw = Math.max(6, Math.min(16, Math.floor((W - 4 - gap * (bs.length - 1)) / bs.length)));
        const tot = bs.length * bw + gap * (bs.length - 1); let bx = x0 + Math.floor((W - tot) / 2);
        const by = y0 + H - 2; btnRects = [];
        for (const b of bs) {
          const on = held[b.id], lab = b.lab.length > bw - 1 ? b.lab.slice(0, bw - 1) : b.lab, pad = Math.floor((bw - lab.length) / 2);
          t.text(bx, by, ' '.repeat(bw), COL.text, on ? '#5a4c70' : '#2a2432');
          t.text(bx + pad, by, lab, on ? '#fff0c0' : COL.accent, on ? '#5a4c70' : '#2a2432');
          t.hot(bx, by, bw, 1, () => {}, b.tip ? { tip: () => [b.tip] } : undefined);
          btnRects.push({ id: b.id, x: bx * t.cw, y: by * t.ch, w: bw * t.cw, h: t.ch }); bx += bw + gap;
        }
        t.text(x0 + W - 17, y0 + H - 1, ' Esc — бросить ', COL.faint, COL.panel);
        const top = y0 + 1 + lines.length;
        const px = (x0 + 1) * t.cw, py = top * t.ch, pw = (W - 2) * t.cw, ph = (y0 + H - 6 - top) * t.ch;
        area = { x: px, y: py, w: pw, h: ph };
        t.hot(x0 + 1, top, W - 2, y0 + H - 6 - top, () => {});
        t.post.push((ctx) => {
          ctx.save(); ctx.beginPath(); ctx.rect(px, py, pw, ph); ctx.clip();
          const now = performance.now();
          try { GM.draw(ctx, px, py, pw, ph, g, now, held, t, o); } catch (e) { if (window.console) console.warn('mgplay', e); }
          const fl = st.flash && now - st.flash.t < 900 ? st.flash : null;
          if (fl) {
            const a = 1 - (now - fl.t) / 900;
            ctx.font = '700 ' + Math.round(t.fpx * 1.15) + 'px ' + t.family; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.globalAlpha = a; ctx.shadowColor = '#000'; ctx.shadowBlur = 5;
            ctx.fillStyle = fl.good ? (fl.perfect ? '#ffe68a' : '#a8f0a0') : '#ff8a7a';
            ctx.fillText(fl.text || (fl.good ? 'Да!' : 'Мимо'), px + pw / 2, py + t.ch * 1.2 - (1 - a) * 10);
          }
          ctx.restore();
        });
      },
      key(c) { if (c.k === 'esc') { api.flash(false, 'Бросил'); api.finish(false); } },
    };
    attach();
    UI.push(s);
    raf = requestAnimationFrame(step);
    UI.mgActive = () => !finished;
    s.g = g; s.api = api; s.held = held; s.tap = tap; // для проверок
    return s;
  };

  // ---------- рисовальные мелочи ----------
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  const meter = (c, x, y, w, h, v, col, lab, t, band) => {
    c.fillStyle = 'rgba(10,8,14,0.85)'; rr(c, x, y, w, h, 3); c.fill();
    if (band) { c.fillStyle = 'rgba(140,220,120,0.22)'; c.fillRect(x + w * band[0], y, w * (band[1] - band[0]), h); }
    c.fillStyle = col; rr(c, x + 1, y + 1, Math.max(0, (w - 2) * clamp(v, 0, 1)), h - 2, 2); c.fill();
    if (lab) { c.font = Math.round(t.fpx * 0.72) + 'px ' + t.family; c.textAlign = 'left'; c.textBaseline = 'bottom'; c.fillStyle = '#c8bca0'; c.fillText(lab, x, y - 2); }
  };
  const vmeter = (c, x, y, w, h, v, col, lab, t, band) => {
    c.fillStyle = 'rgba(10,8,14,0.85)'; rr(c, x, y, w, h, 3); c.fill();
    if (band) { c.fillStyle = 'rgba(140,220,120,0.22)'; c.fillRect(x, y + h * (1 - band[1]), w, h * (band[1] - band[0])); }
    const vv = clamp(v, 0, 1); c.fillStyle = col; rr(c, x + 1, y + h * (1 - vv) + 1, w - 2, Math.max(0, h * vv - 2), 2); c.fill();
    if (lab) { c.font = Math.round(t.fpx * 0.7) + 'px ' + t.family; c.textAlign = 'center'; c.textBaseline = 'top'; c.fillStyle = '#c8bca0'; c.fillText(lab, x + w / 2, y + h + 3); }
  };
  const label = (c, s, x, y, px, col, t, al) => { c.font = Math.round(px) + 'px ' + t.family; c.textAlign = al || 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, x, y); };

  // =====================================================================
  // ВЗЛОМ — найти держащий штифт на ощупь, поднять до щелчка, отпустить
  // =====================================================================
  GAMES.lock = {
    init(o, api) {
      const n = clamp(o.need, 2, 6);
      const pins = Array.from({ length: n }, () => ({ h: rnd(0.38, 0.82), lift: 0, set: false, shake: 0 }));
      return { n, pins, order: shuffle(pins.map((_, i) => i)), bi: 0, cur: 0, strain: 0, broke: 0, over: 0, tol: 0.05 * o.ez, was: false, force: 0, felt: {}, picks: o.tries };
    },
    keys: { KeyE: 'A' },
    hint: () => 'Найди штифт, что держит замок: свободный пружинит, держащий упирается. Поднимай его (держи Пробел), упор провалился — отпусти. Пережмёшь — сорвётся.',
    status: (g) => 'Штифтов: ' + g.bi + ' / ' + g.n + '   Отмычка: ' + ['цела', 'гнётся', 'еле жива'][Math.min(2, g.broke)] + '   Срывов: ' + g.over,
    buttons: () => [{ id: 'L', lab: '◀ штифт' }, { id: 'A', lab: 'Поднимать', tip: 'Держи — отмычка давит вверх' }, { id: 'R', lab: 'штифт ▶' }],
    tap(g, id) { if (id === 'L') g.cur = Math.max(0, g.cur - 1); if (id === 'R') g.cur = Math.min(g.n - 1, g.cur + 1); },
    click(g, fx) { g.cur = clamp(Math.floor((fx - 0.22) / 0.7 * g.n), 0, g.n - 1); },
    step(g, dt, held, api) {
      const hold = held.A || held.U, p = g.pins[g.cur], bind = g.order[g.bi], isB = g.cur === bind;
      // отпустил — ставится ли
      if (g.was && !hold && !p.set && isB && p.lift > 0.05) {
        if (Math.abs(p.lift - p.h) <= g.tol) {
          const exact = Math.abs(p.lift - p.h) < g.tol * 0.4;
          p.set = true; p.lift = p.h; g.bi++; api.st.good++;
          g.felt = {}; g.pins.forEach((q, i) => { if (q.set) g.felt[i] = 'стоит'; }); // держит теперь другой — прощупывать заново
          api.flash(true, 'Щёлк!', exact); api.note('');
          if (g.bi >= g.n) { const t = api.elapsed(); api.finish(true, 1 - g.over * 0.1 - g.broke * 0.2 - Math.max(0, t - 12) / 80); return; }
        } else if (p.lift < p.h - g.tol) api.note('Рано отпустил — штифт ещё не дошёл.');
      }
      g.pins.forEach((q, i) => { if ((i !== g.cur || !hold) && !q.set) q.lift = Math.max(0, q.lift - dt * 2.6); q.shake *= 0.9; });
      g.force = 0;
      if (hold && !p.set) {
        if (isB) {
          p.lift += dt * 0.3 * api.o.speed;
          const inWin = Math.abs(p.lift - p.h) <= g.tol;
          // упор: растёт с подъёмом, на линии разлома — проваливается
          g.force = inWin ? 0.35 : clamp(0.55 + 0.4 * p.lift / p.h, 0, 1);
          p.shake = inWin ? 0.15 : 0.6;
          g.felt[g.cur] = 'тугой';
          if (p.lift > p.h + g.tol) {
            p.lift = 0; g.over++; g.strain += 0.3; api.st.bad++;
            api.flash(false, 'Перебор — штифт сорвался'); api.miss();
            // сорвавшийся штифт иногда тянет за собой уже стоящий
            if (g.bi > 0 && Math.random() < 0.35) { g.bi--; g.pins[g.order[g.bi]].set = false; g.pins[g.order[g.bi]].lift = 0; g.felt = {}; g.pins.forEach((q, i) => { if (q.set) g.felt[i] = 'стоит'; }); api.note('Натяжитель дрогнул — один штифт упал обратно.'); }
          }
        } else {
          p.lift = Math.min(0.95, p.lift + dt * 0.95 * api.o.speed);
          g.force = 0.12 + (p.lift >= 0.95 ? 0.5 : 0);
          g.felt[g.cur] = 'пружинит';
          if (p.lift >= 0.95) { g.strain += dt * 0.45; p.shake = 0.3; }
        }
      } else if (hold && p.set) { g.force = 0.05; g.felt[g.cur] = 'стоит'; }
      g.was = hold;
      g.strain = Math.max(0, g.strain - dt * 0.05);
      if (g.strain >= 1) {
        g.broke++; g.strain = 0.25; api.st.bad++;
        api.flash(false, 'Отмычка гнётся!'); api.miss();
        if (g.bi > 0) { g.bi--; g.pins[g.order[g.bi]].set = false; }
        g.felt = {}; g.pins.forEach((q, i) => { if (q.set) g.felt[i] = 'стоит'; });
        if (g.broke >= g.picks) api.finish(false);
      }
    },
    timeout(g, api) { api.finish(false); },
    draw(c, x, y, w, h, g, now, held, t) {
      const bg = c.createLinearGradient(0, y, 0, y + h); bg.addColorStop(0, '#16121c'); bg.addColorStop(1, '#0c0a10'); c.fillStyle = bg; c.fillRect(x, y, w, h);
      const lx = x + w * 0.2, lw = w * 0.62, top = y + h * 0.1, shear = y + h * 0.42, plugB = y + h * 0.78, colW = lw / g.n;
      // корпус замка и цилиндр
      c.fillStyle = '#5a4a2a'; rr(c, lx - 12, top - 8, lw + 24, plugB - top + 26, 8); c.fill();
      c.fillStyle = '#8a7440'; c.fillRect(lx - 6, shear, lw + 12, plugB - shear + 6);
      c.strokeStyle = 'rgba(30,20,10,0.7)'; c.lineWidth = 2; c.beginPath(); c.moveTo(lx - 6, shear); c.lineTo(lx + lw + 6, shear); c.stroke();
      const R = (shear - top) * 0.42;
      g.pins.forEach((p, i) => {
        const cx = lx + colW * (i + 0.5), pw = Math.min(26, colW * 0.42), sh = (Math.random() - 0.5) * p.shake * 4;
        c.fillStyle = '#231a10'; c.fillRect(cx - pw / 2 - 3, top, pw + 6, plugB - top - 4); // канал
        const lift = p.set ? p.h : p.lift, keyTop = shear + p.h * R - lift * R;
        // пружина; верх у всех штифтов одинаков — по виду не угадать, какой сколько поднимать
        const drvTop = top + (shear - top) * 0.45 - lift * R;
        c.strokeStyle = '#9a9aa8'; c.lineWidth = 1.5; c.beginPath();
        for (let k = 0; k <= 8; k++) { const yy = top + (drvTop - top) * k / 8; c.lineTo(cx + (k % 2 ? pw / 2 : -pw / 2) * 0.8 + sh, yy); }
        c.stroke();
        // верхний штифт (сталь) и нижний (латунь)
        c.fillStyle = '#b8c0cc'; c.fillRect(cx - pw / 2 + sh, drvTop, pw, keyTop - drvTop - 1);
        c.fillStyle = p.set ? '#ffd870' : '#d0a850'; c.fillRect(cx - pw / 2 + sh, keyTop, pw, plugB - 6 - keyTop);
        c.beginPath(); c.moveTo(cx - pw / 2 + sh, plugB - 6); c.lineTo(cx + sh, plugB + 2); c.lineTo(cx + pw / 2 + sh, plugB - 6); c.fill();
        // цилиндр закрывает то, что ниже линии разлома: видно только, что вылезло выше
        c.fillStyle = '#8a7440'; c.fillRect(cx - pw / 2 - 4, shear + 1, pw + 8, plugB - shear - 2);
        c.fillStyle = 'rgba(40,28,12,0.5)'; c.fillRect(cx - 1, shear + 4, 2, plugB - shear - 8);
        if (p.set) { c.fillStyle = 'rgba(255,230,140,0.9)'; c.fillRect(cx - pw / 2 - 4, shear - 1, pw + 8, 3); }
        // что почуяла рука
        const f = g.felt[i];
        if (f) label(c, f, cx, plugB + 22, t.fpx * 0.66, f === 'тугой' ? '#f0c070' : f === 'стоит' ? '#ffe08a' : '#90a0b0', t);
        if (i === g.cur) { c.strokeStyle = 'rgba(255,240,180,0.6)'; c.lineWidth = 2; c.strokeRect(cx - colW / 2 + 3, top - 4, colW - 6, plugB - top + 36); }
      });
      // отмычка: из замочной скважины слева под текущий штифт
      const cp = g.pins[g.cur], cx = lx + colW * (g.cur + 0.5), tipY = plugB + 2 - (cp.set ? 0 : cp.lift) * R * 0.22;
      c.strokeStyle = '#d8dce8'; c.lineWidth = 3; c.beginPath(); c.moveTo(x + 6, plugB + 12); c.lineTo(cx - 8, plugB + 8); c.lineTo(cx, tipY); c.stroke();
      // натяжитель и его напряжение
      c.strokeStyle = g.strain > 0.7 ? '#ff8a6a' : '#a8acb8'; c.lineWidth = 4; c.beginPath(); c.moveTo(x + 6, plugB + 24); c.lineTo(lx - 2, plugB + 24); c.lineTo(lx - 2, plugB + 10); c.stroke();
      // правая колонка: упор под рукой и изгиб отмычки
      const mx = x + w * 0.86, mh = h * 0.6;
      vmeter(c, mx, top, 14, mh, g.force, g.force > 0.85 ? '#ff8a6a' : g.force > 0.5 ? '#f0c070' : '#8cc0e0', 'упор', t);
      vmeter(c, mx + 44, top, 14, mh, g.strain, g.strain > 0.7 ? '#ff6a5a' : '#c0a0e0', 'изгиб', t);
    },
  };

  // =====================================================================
  // РЫБАЛКА — вываживание: веди удилище наперерез рывку и держи леску в меру
  // =====================================================================
  GAMES.reel = {
    init(o) {
      const big = o.speed > 1.2;
      return { dist: 1, T: 0.35, S: 1, fx: 0, fv: 0, dirT: rnd(-1, 1), rod: 0, phase: 'rest', ph: 1.2, slack: 0, run: 0, safe: 0, total: 0, big, snapT: 0, splash: [] };
    },
    keys: { KeyE: 'A' },
    hint: () => 'Держи Пробел — мотать. Рыба рвётся вбок — веди удилище в другую сторону (◀ ▶). Леска в зелёном — хорошо; перетянешь — лопнет, провиснет надолго — сойдёт.',
    status: (g) => 'До берега: ' + Math.round(g.dist * 100) + '%   Силы рыбы: ' + Math.round(g.S * 100) + '%   ' + (g.phase === 'run' ? 'Рвётся ' + (g.fx < 0 ? 'влево!' : 'вправо!') : 'Затихла'),
    buttons: () => [{ id: 'L', lab: '◀ удилище' }, { id: 'A', lab: 'Мотать', tip: 'Держи — подматываешь леску' }, { id: 'R', lab: 'удилище ▶' }],
    step(g, dt, held, api) {
      const o = api.o, sp = o.speed, ez = o.ez;
      // удилище — к нажатой стороне, само возвращается к середине
      const want = held.L && !held.R ? -1 : held.R && !held.L ? 1 : 0;
      g.rod += (want - g.rod) * Math.min(1, dt * 5);
      // поведение рыбы: рывки и отдых
      g.ph -= dt;
      if (g.ph <= 0) {
        if (g.phase === 'rest') { g.phase = 'run'; g.dirT = Math.random() < 0.5 ? -1 : 1; if (Math.abs(g.fx) > 0.5 && Math.random() < 0.7) g.dirT = -Math.sign(g.fx); g.ph = rnd(1.2, 2.4) * (0.5 + g.S * 0.6); api.note(''); }
        else { g.phase = 'rest'; g.ph = rnd(0.9, 1.8) / Math.max(0.6, sp) * (1.4 - g.S * 0.4); }
      }
      const pull = g.phase === 'run' ? (0.55 + 0.45 * sp) * (0.35 + 0.65 * g.S) : 0.12;
      g.fv += ((g.phase === 'run' ? g.dirT : -g.fx * 0.4) * 1.2 - g.fv) * dt * 2.2;
      g.fx = clamp(g.fx + g.fv * dt * 0.9, -1, 1);
      // наперерез: удилище против рывка гасит тягу
      const side = g.phase === 'run' ? g.dirT : Math.sign(g.fx) || 0, align = -g.rod * side; // 1 — верно, -1 — в ту же сторону
      const reel = held.A;
      let dT = (reel ? 0.42 : -0.5) + pull * (0.75 - 0.55 * align) - 0.2;
      dT /= 0.75 + 0.25 * ez;
      g.T = clamp(g.T + dT * dt, 0, 1.2);
      // расстояние: мотаешь при живой леске — ближе; рывок без лески — дальше
      if (reel && g.T > 0.12) g.dist -= dt * (0.085 - 0.04 * pull * (1 - align)) * (0.8 + 0.25 * ez);
      if (g.phase === 'run' && !reel) g.dist += dt * 0.035 * pull;
      g.dist = clamp(g.dist, 0, 1);
      // силы рыбы тают, когда держишь её наперерез и в натяге
      if (g.phase === 'run') g.S = clamp(g.S - dt * (0.035 + 0.05 * Math.max(0, align)) * (g.T > 0.25 ? 1.3 : 0.6) / Math.max(0.8, sp * 0.9), 0, 1);
      else g.S = clamp(g.S + dt * 0.012 * (reel ? 0.3 : 1), 0, 1);
      // слабина и обрыв
      g.total += dt; if (g.T >= 0.22 && g.T <= 0.82) g.safe += dt;
      if (g.T < 0.1) { g.slack += dt; if (g.slack > 0.5) api.note('Леска провисла — рыба может сойти!'); } else { g.slack = Math.max(0, g.slack - dt * 2); if (g.slack < 0.3 && api.st.note.startsWith('Леска провисла')) api.note(''); }
      if (g.T > 0.88) api.note('Леска звенит — ослабь!');
      else if (api.st.note.startsWith('Леска звенит')) api.note('');
      if (g.T >= 1) { g.snapT = performance.now(); api.flash(false, 'Леска лопнула!'); api.finish(false); return; }
      if (g.slack > 2.2 + ez) { api.flash(false, 'Сошла…'); api.finish(false); return; }
      if (g.dist <= 0) { api.flash(true, 'Вытащил!', true); api.finish(true, 0.4 + 0.6 * g.safe / Math.max(1, g.total)); }
    },
    draw(c, x, y, w, h, g, now, held, t) {
      // закатное озеро, мостки снизу
      const sky = c.createLinearGradient(0, y, 0, y + h * 0.3); sky.addColorStop(0, '#3a2a48'); sky.addColorStop(1, '#c07858'); c.fillStyle = sky; c.fillRect(x, y, w, h * 0.3);
      const wat = c.createLinearGradient(0, y + h * 0.3, 0, y + h); wat.addColorStop(0, '#2a4060'); wat.addColorStop(1, '#0e1a28'); c.fillStyle = wat; c.fillRect(x, y + h * 0.3, w, h * 0.7);
      c.strokeStyle = 'rgba(255,200,150,0.18)'; c.lineWidth = 1;
      for (let i = 0; i < 9; i++) { const yy = y + h * (0.34 + i * 0.07), o = Math.sin(now / 700 + i) * 20; c.beginPath(); c.moveTo(x + w * 0.1 + o, yy); c.lineTo(x + w * 0.9 + o, yy); c.stroke(); }
      // рыба: вдали — у горизонта, ближе — внизу
      const fy = y + h * (0.36 + 0.42 * (1 - g.dist)), fxp = x + w * (0.5 + g.fx * 0.4);
      const rx = x + w * (0.5 + g.rod * 0.2), ry = y + h * 0.88;
      // удилище и леска (провисает при слабине)
      c.strokeStyle = '#8a6a40'; c.lineWidth = 4; c.beginPath(); c.moveTo(x + w * 0.5, y + h + 10); c.lineTo(rx, ry - h * 0.12); c.stroke();
      const sag = (1 - clamp(g.T / 0.4, 0, 1)) * h * 0.12, tc = g.T > 0.88 ? '#ff7a6a' : g.T < 0.12 ? '#8a9aa8' : '#e8f0f8';
      c.strokeStyle = tc; c.lineWidth = g.T > 0.88 ? 2 : 1.2; c.beginPath(); c.moveTo(rx, ry - h * 0.12);
      c.quadraticCurveTo((rx + fxp) / 2, (ry - h * 0.12 + fy) / 2 + sag, fxp, fy); c.stroke();
      // всплески и сама рыба
      const sc = 0.6 + (1 - g.dist) * 0.9;
      if (g.phase === 'run' && Math.random() < 0.3) g.splash.push({ x: fxp, y: fy, t: now });
      g.splash = g.splash.filter((s) => now - s.t < 700);
      for (const s of g.splash) { const k = (now - s.t) / 700; c.strokeStyle = 'rgba(200,230,255,' + (1 - k) * 0.6 + ')'; c.beginPath(); c.ellipse(s.x, s.y, 6 + k * 26 * sc, 2 + k * 7 * sc, 0, 0, Math.PI * 2); c.stroke(); }
      c.save(); c.translate(fxp, fy); c.scale(g.fv < 0 ? -1 : 1, 1);
      c.fillStyle = g.big ? '#a8b8a0' : '#8aa8b8'; c.beginPath(); c.ellipse(0, 0, 16 * sc, 6 * sc, 0, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.moveTo(-14 * sc, 0); c.lineTo(-24 * sc, -7 * sc); c.lineTo(-24 * sc, 7 * sc); c.fill(); c.restore();
      // шкалы: натяжение (зелёное — как надо), силы рыбы
      vmeter(c, x + 10, y + h * 0.12, 14, h * 0.7, g.T, tc, 'леска', t, [0.22, 0.82]);
      vmeter(c, x + w - 26, y + h * 0.12, 14, h * 0.7, g.S, '#c0a0e0', 'рыба', t);
      meter(c, x + w * 0.3, y + 8, w * 0.4, 8, 1 - g.dist, '#8ce08a', '', t);
    },
  };

  // =====================================================================
  // РУБКА — подруб со стороны наклона, потом запил с другой; замах держать
  // =====================================================================
  GAMES.chop = {
    init(o) {
      const lean = Math.random() < 0.5 ? -1 : 1;
      const lo = clamp(0.6 - 0.06 * (o.ez - 1) * 2, 0.45, 0.6), hi = clamp(0.86 + 0.03 * (o.ez - 1), 0.86, 0.9);
      return { lean, side: -lean, notch: 0, back: 0, pow: 0, was: false, stam: 1, stuck: 0, alt: '', swings: 0, sweet: 0, band: [lo, hi], fall: 0, chips: [], swingT: 0 };
    },
    keys: { KeyE: 'A' },
    hint: (g) => 'Дерево клонится ' + (g.lean < 0 ? 'влево' : 'вправо') + '. Сначала подруби с этой стороны, потом руби с другой. Держи Пробел — замах, отпусти в зелёном. Перемахнёшь — топор завязнет: ◀ ▶ попеременно.',
    status: (g) => 'Подруб: ' + Math.round(g.notch * 100) + '%   Запил: ' + Math.round(g.back * 100) + '%   Сторона: ' + (g.side < 0 ? 'левая' : 'правая') + (g.side === g.lean ? ' (подруб)' : ' (запил)') + '   Силы: ' + Math.round(g.stam * 100) + '%',
    buttons: (g) => [{ id: 'L', lab: g.stuck ? '◀ шатать' : '◀ слева' }, { id: 'A', lab: 'Замах', tip: 'Держи — замах растёт; отпусти — удар' }, { id: 'R', lab: g.stuck ? 'шатать ▶' : 'справа ▶' }],
    tap(g, id, api) {
      if (id !== 'L' && id !== 'R') return;
      if (g.stuck) { if (id !== g.alt) { g.alt = id; g.stuck--; g.stam -= 0.015; if (!g.stuck) { api.flash(true, 'Вынул топор'); api.note(''); } } return; }
      g.side = id === 'L' ? -1 : 1;
    },
    step(g, dt, held, api) {
      if (g.fall) { g.fall += dt; if (g.fall > 1.1) api.finish(true, g.q); return; }
      const hold = held.A && !g.stuck;
      if (hold) { g.pow += dt * 0.8 * api.o.speed; g.stam -= dt * 0.02; if (g.pow > 1.12) { g.was = false; this.strike(g, api, g.pow); g.pow = 0; return; } }
      else { if (g.was && g.pow > 0.05) this.strike(g, api, g.pow); g.pow = 0; if (!g.stuck) g.stam = Math.min(1, g.stam + dt * 0.04); }
      g.was = hold;
      if (g.stam <= 0) { api.flash(false, 'Выдохся'); api.finish(false); }
    },
    strike(g, api, p) {
      g.swings++; g.swingT = performance.now(); g.stam -= 0.05 + p * 0.06;
      if (p < 0.3) { api.flash(false, 'Скользом'); return; }
      if (p > 0.97) { g.stuck = 4; g.alt = ''; api.st.bad++; api.flash(false, 'Топор завяз!'); api.note('Расшатывай: ◀ ▶ попеременно.'); if (api.st.bad >= api.o.tries + 1) { api.finish(false); } return; }
      const sweet = p >= g.band[0] && p <= g.band[1];
      if (sweet) g.sweet++;
      const amt = (0.07 + 0.13 * p) * (sweet ? 1.25 : 0.75);
      for (let i = 0; i < 6; i++) g.chips.push({ x: g.side * 0.1, y: 0, vx: g.side * rnd(0.2, 0.9), vy: -rnd(0.4, 1.1), t: performance.now() });
      if (g.side === g.lean) { g.notch = Math.min(0.45, g.notch + amt); api.flash(true, sweet ? 'Чисто!' : 'Тук', sweet); }
      else {
        g.back += amt;
        if (g.notch < 0.25 && g.back > 0.3) {
          // запил без подруба — ствол садится на топор
          g.back = 0.28; g.stuck = 5; g.alt = ''; api.st.bad++;
          api.flash(false, 'Ствол зажал топор!'); api.note('Без подруба с наклона дерево садится на запил. Расшатай и подруби с ' + (g.lean < 0 ? 'левой' : 'правой') + '.');
          if (api.st.bad >= api.o.tries + 1) api.finish(false);
          return;
        }
        api.flash(true, sweet ? 'Чисто!' : 'Тук', sweet);
      }
      if (g.notch >= 0.25 && g.notch + g.back >= 0.8) {
        const hinge = 1 - g.notch - g.back;
        g.q = 0.45 + 0.45 * g.sweet / Math.max(1, g.swings) + (hinge > 0.03 ? 0.1 : -0.05) - api.st.bad * 0.08;
        g.fall = 0.01; api.flash(true, 'Падает!', true); api.note(hinge > 0.03 ? 'Ушло ровно, по наклону.' : 'Перепилил недорубку — завалилось как попало.');
      }
    },
    draw(c, x, y, w, h, g, now, held, t) {
      const sky = c.createLinearGradient(0, y, 0, y + h); sky.addColorStop(0, '#24382a'); sky.addColorStop(1, '#141c14'); c.fillStyle = sky; c.fillRect(x, y, w, h);
      const gy = y + h * 0.86; c.fillStyle = '#2c2418'; c.fillRect(x, gy, w, h - (gy - y));
      const cx = x + w * 0.5, tw = Math.min(70, w * 0.1), cutY = gy - h * 0.12;
      // ствол: наклон и падение
      const ang = g.lean * (0.05 + (g.fall ? Math.min(1.45, g.fall * g.fall * 1.6) : 0));
      c.save(); c.translate(cx, cutY); c.rotate(ang);
      c.fillStyle = '#6a5034'; c.fillRect(-tw / 2, -h * 0.66, tw, h * 0.66);
      c.fillStyle = '#2c5a30'; for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(Math.sin(now / 900 + i) * 3, -h * (0.7 - i * 0.09), tw * (1.7 - i * 0.2), h * 0.08, 0, 0, Math.PI * 2); c.fill(); }
      c.restore();
      // пень и вырубы: подруб — клином, запил — щелью
      c.fillStyle = '#6a5034'; c.fillRect(cx - tw / 2, cutY, tw, gy - cutY);
      c.fillStyle = '#d8c090';
      const nW = tw * g.notch, bW = tw * g.back;
      if (nW > 0) { const sx = g.lean < 0 ? cx - tw / 2 : cx + tw / 2; c.beginPath(); c.moveTo(sx, cutY - nW * 1.1); c.lineTo(sx - g.lean * nW, cutY); c.lineTo(sx, cutY + 2); c.fill(); }
      if (bW > 0) { const sx = g.lean < 0 ? cx + tw / 2 : cx - tw / 2; c.fillRect(Math.min(sx, sx + g.lean * bW), cutY + 2, bW, 3); }
      // стрелка наклона
      label(c, g.lean < 0 ? '⟵ клонится' : 'клонится ⟶', cx, y + 14, t.fpx * 0.8, '#b0c8a0', t);
      // топорище с нужной стороны: замах отводит его
      const ax = cx + g.side * (tw / 2 + 10), sw = now - g.swingT < 140 ? 0 : g.pow;
      c.save(); c.translate(ax + g.side * 60, cutY + 30); c.rotate(g.side * (-0.4 - sw * 1.4));
      c.strokeStyle = '#8a6a40'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 0); c.lineTo(-g.side * 60, -30); c.stroke();
      c.fillStyle = g.stuck ? '#ff9a7a' : '#c8ccd4'; c.fillRect(-g.side * 60 - 8, -40, 16, 18); c.restore();
      // щепа
      g.chips = g.chips.filter((p) => now - p.t < 700);
      c.fillStyle = '#e8d0a0';
      for (const p of g.chips) { const k = (now - p.t) / 1000; c.fillRect(cx + (p.x + p.vx * k) * w * 0.3, cutY + (p.vy * k + 1.6 * k * k) * h * 0.4, 4, 3); }
      // шкала замаха: зелёное — сила в меру, за краем — завязнет
      const mx = x + w * 0.08, mh = h * 0.6;
      vmeter(c, mx, y + h * 0.15, 16, mh, g.pow / 1.12, g.pow > 0.97 ? '#ff7a6a' : g.pow >= g.band[0] && g.pow <= g.band[1] ? '#8ce08a' : '#e8c060', 'замах', t, [g.band[0] / 1.12, g.band[1] / 1.12]);
      c.fillStyle = 'rgba(255,120,100,0.4)'; c.fillRect(mx, y + h * 0.15, 16, mh * (1 - 0.97 / 1.12));
      vmeter(c, x + w * 0.9, y + h * 0.15, 16, mh, g.stam, g.stam < 0.25 ? '#ff8a6a' : '#c0a0e0', 'силы', t);
    },
  };

  // =====================================================================
  // КИРКА — стена с жилой: звук удара и блеск в выемках подсказывают, где руда
  // =====================================================================
  GAMES.vein = {
    rep: true,
    init(o) {
      const C = 9, R = 5, cells = [];
      for (let r = 0; r < R; r++) for (let q = 0; q < C; q++) cells.push({ q, r, ore: false, hollow: false, hard: Math.random() < 0.35 ? 2 : 1, broken: false, sound: '' });
      const at = (q, r) => (q >= 0 && q < C && r >= 0 && r < R ? cells[r * C + q] : null);
      // жила — ломаная полоса от края
      let q = Math.random() < 0.5 ? 0 : C - 1, r = ri(1, R - 2); const dq = q === 0 ? 1 : -1, nOre = o.need + 2;
      const ore = [];
      while (ore.length < nOre) { const cc = at(q, r); if (cc && !cc.ore) { cc.ore = true; cc.hard = 2; ore.push(cc); } q += Math.random() < 0.75 ? dq : 0; r = clamp(r + ri(-1, 1), 0, R - 1); if (q < 0 || q >= C) break; }
      // пустоты — по бокам жилы и в глубине
      const nH = 2 + (o.speed > 1.1 ? 1 : 0);
      let guard = 0;
      for (let k = 0; k < nH && guard < 200; guard++) { const cc = cells[ri(0, cells.length - 1)]; if (!cc.ore && !cc.hollow) { cc.hollow = true; cc.hard = 2; k++; } }
      ore[0].seen = true; // выход жилы на поверхность
      const strikes = Math.round(12 + o.need * 2 + (o.ez - 1) * 8);
      return { C, R, cells, at, cur: { q: Math.floor(C / 2), r: Math.floor(R / 2) }, strikes, max: strikes, got: 0, falls: 0, dust: [], hitT: 0 };
    },
    hint: () => 'Бей по камню (Пробел или касание). Руда звенит, пустота гудит — её не добивай. Блёстки в выемке — сколько руды рядом, сыплется песок — рядом пустота.',
    status: (g, o) => 'Руды: ' + g.got + ' / ' + o.need + '   Ударов: ' + g.strikes + '   Обвалов: ' + g.falls + ' / ' + o.tries,
    buttons: () => [{ id: 'L', lab: '◀' }, { id: 'U', lab: '▲' }, { id: 'A', lab: 'Бить' }, { id: 'D', lab: '▼' }, { id: 'R', lab: '▶' }],
    tap(g, id, api) {
      const c = g.cur;
      if (id === 'L') c.q = Math.max(0, c.q - 1); if (id === 'R') c.q = Math.min(g.C - 1, c.q + 1);
      if (id === 'U') c.r = Math.max(0, c.r - 1); if (id === 'D') c.r = Math.min(g.R - 1, c.r + 1);
      if (id === 'A') this.hit(g, api);
    },
    click(g, fx, fy, api) {
      const q = clamp(Math.floor((fx - 0.1) / 0.8 * g.C), 0, g.C - 1), r = clamp(Math.floor((fy - 0.08) / 0.84 * g.R), 0, g.R - 1);
      this.cellTap(g, q, r, api);
    },
    cellTap(g, q, r, api) { if (g.cur.q === q && g.cur.r === r) this.hit(g, api); else { g.cur.q = q; g.cur.r = r; } },
    near(g, cc, k) { let n = 0; for (let dr = -1; dr <= 1; dr++) for (let dq = -1; dq <= 1; dq++) { if (!dq && !dr) continue; const z = g.at(cc.q + dq, cc.r + dr); if (z && !z.broken && z[k]) n++; } return n; },
    hit(g, api) {
      const cc = g.at(g.cur.q, g.cur.r);
      if (!cc || cc.broken) { api.note('Тут уже пусто — бей по целому камню.'); return; }
      g.strikes--; g.hitT = performance.now();
      cc.hard--;
      cc.sound = cc.ore ? 'звон' : cc.hollow ? 'гул' : 'стук';
      if (cc.hard > 0) { api.note('Удар отозвался: ' + (cc.ore ? 'звонко — там металл.' : cc.hollow ? 'глухо, гулко — за камнем пусто!' : 'тупо — простая порода.')); }
      else {
        cc.broken = true;
        if (cc.ore) { g.got++; api.st.good++; api.flash(true, 'Руда!', true); }
        else if (cc.hollow) {
          api.st.bad++; g.falls++; api.flash(false, 'Обвал!'); api.miss();
          g.strikes = Math.max(0, g.strikes - 3); api.note('Из пустоты посыпалась кровля — придётся разгребать (−3 удара).');
          for (let i = 0; i < 20; i++) g.dust.push({ q: cc.q + rnd(-1, 1), r: cc.r - rnd(0, 1), t: performance.now(), v: rnd(0.5, 1.4) });
          if (api.st.bad >= api.o.tries) { api.finish(false); return; }
        } else { const n = this.near(g, cc, 'ore'), hv = this.near(g, cc, 'hollow'); api.note(n ? 'В выемке блестит: руда рядом (' + n + ').' : hv ? 'Сыплется песок — где-то рядом пустота.' : 'Пустая порода, ни блёстки.'); }
      }
      if (g.got >= api.o.need) { api.finish(true, 0.45 + 0.55 * g.strikes / g.max - api.st.bad * 0.1); return; }
      if (g.strikes <= 0) { api.flash(false, 'Сил больше нет'); api.finish(false); }
    },
    step() {},
    timeout(g, api) { api.finish(g.got >= api.o.need, 0.4); },
    draw(c, x, y, w, h, g, now, held, t) {
      c.fillStyle = '#100c0a'; c.fillRect(x, y, w, h);
      const lamp = c.createRadialGradient(x + w * 0.5, y + h * 0.45, 10, x + w * 0.5, y + h * 0.45, w * 0.6); lamp.addColorStop(0, 'rgba(255,200,120,0.18)'); lamp.addColorStop(1, 'rgba(0,0,0,0)');
      const gx = x + w * 0.1, gy = y + h * 0.08, cw = w * 0.8 / g.C, ch = h * 0.84 / g.R;
      for (const cc of g.cells) {
        const px = gx + cc.q * cw, py = gy + cc.r * ch, seed = (cc.q * 7 + cc.r * 13) % 5;
        if (cc.broken) {
          c.fillStyle = '#060404'; rr(c, px + 2, py + 2, cw - 4, ch - 4, 6); c.fill();
          if (cc.ore) { label(c, '◆', px + cw / 2, py + ch / 2, ch * 0.4, '#e0a860', t); continue; }
          if (cc.hollow) { label(c, '∴', px + cw / 2, py + ch / 2, ch * 0.4, '#806a50', t); continue; }
          const n = this.near(g, cc, 'ore'), hv = this.near(g, cc, 'hollow');
          for (let i = 0; i < n; i++) { const a = now / 600 + i * 2.1; c.fillStyle = 'rgba(255,220,140,' + (0.5 + 0.5 * Math.sin(a)) + ')'; c.fillRect(px + cw * (0.25 + 0.17 * i), py + ch * (0.35 + 0.1 * Math.sin(i * 3)), 4, 4); }
          if (hv) for (let i = 0; i < 3; i++) { const k = ((now / 900 + i / 3) % 1); c.fillStyle = 'rgba(180,160,130,' + (1 - k) * 0.7 + ')'; c.fillRect(px + cw * (0.3 + 0.2 * i), py + ch * k, 2, 2); }
          continue;
        }
        const base = ['#4a4038', '#504438', '#463c34', '#52463c', '#4c4238'][seed];
        c.fillStyle = base; rr(c, px + 1, py + 1, cw - 2, ch - 2, 5); c.fill();
        c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 1; c.stroke();
        if (cc.hard < (cc.ore ? 2 : 2) && cc.sound) { c.strokeStyle = 'rgba(20,10,5,0.9)'; c.lineWidth = 2; c.beginPath(); c.moveTo(px + cw * 0.3, py + ch * 0.2); c.lineTo(px + cw * 0.5, py + ch * 0.5); c.lineTo(px + cw * 0.4, py + ch * 0.8); c.stroke(); }
        if (cc.seen && cc.ore) { c.fillStyle = 'rgba(220,160,90,0.8)'; c.fillRect(px + cw * 0.55, py + ch * 0.55, cw * 0.25, ch * 0.12); }
        if (cc.sound) label(c, cc.sound, px + cw / 2, py + ch * 0.82, Math.min(ch * 0.22, t.fpx * 0.7), cc.sound === 'звон' ? '#ffd890' : cc.sound === 'гул' ? '#9ab0c8' : '#a09080', t);
      }
      c.fillStyle = lamp; c.fillRect(x, y, w, h);
      // пыль обвала
      g.dust = g.dust.filter((d) => now - d.t < 1400);
      c.fillStyle = 'rgba(170,150,120,0.8)';
      for (const d of g.dust) { const k = (now - d.t) / 1000; c.fillRect(gx + d.q * cw + cw / 2, gy + (d.r + k * k * 3 * d.v) * ch, 3, 3); }
      // курсор и кирка
      const kx = gx + g.cur.q * cw, ky = gy + g.cur.r * ch, sw = now - g.hitT < 150;
      c.strokeStyle = '#ffe8a0'; c.lineWidth = 2; rr(c, kx + 2, ky + 2, cw - 4, ch - 4, 6); c.stroke();
      label(c, '⛏', kx + cw * (sw ? 0.6 : 0.85), ky + ch * (sw ? 0.4 : 0.1), ch * 0.45, '#d8dce8', t);
      vmeter(c, x + w - 22, y + h * 0.1, 12, h * 0.7, g.strikes / g.max, g.strikes / g.max < 0.25 ? '#ff8a6a' : '#c0a0e0', 'силы', t);
    },
  };

  // =====================================================================
  // ТРАВЫ — рыхлить землю вокруг корней, не задев их, и тянуть понемногу
  // =====================================================================
  GAMES.dig = {
    rep: true,
    keys: { KeyE: 'B', KeyF: 'B', KeyQ: 'B' },
    init(o) {
      const C = 7, R = 4, cells = [];
      for (let r = 0; r < R; r++) for (let q = 0; q < C; q++) cells.push({ q, r, root: 0, loose: false, cut: false, seen: false, known: r === 0 });
      const at = (q, r) => (q >= 0 && q < C && r >= 0 && r < R ? cells[r * C + q] : null);
      // стержневой корень вниз, боковые — в стороны
      const mid = 3, depth = ri(2, 3);
      for (let r = 0; r < depth; r++) at(mid, r).root = 2;
      const sides = 2 + (o.speed > 1 ? 1 : 0);
      for (let k = 0; k < sides; k++) {
        let q = mid, r = ri(0, depth - 1); const d = Math.random() < 0.5 ? -1 : 1, len = ri(1, 2);
        for (let i = 0; i < len; i++) { q += d; if (Math.random() < 0.4) r = clamp(r + 1, 0, R - 1); const cc = at(q, r); if (cc && !cc.root) cc.root = 1; }
      }
      for (const cc of cells) if (cc.r === 0 && cc.root) cc.seen = true; // у поверхности корни видно
      return { C, R, cells, at, cur: { q: mid - 1, r: 0 }, ten: 0, prog: 0, cuts: 0, pulled: false, digT: 0, tightF: 1 };
    },
    hint: () => 'Рыхли землю вокруг корня (Пробел или касание), не задев его: копнёшь — видно соседние клетки, тёмные ещё неизвестны. Потом тяни (F или «Тянуть») понемногу, давая стеблю отдохнуть.',
    status: (g, o) => 'Вытянуто: ' + Math.round(g.prog * 100) + '%   Стебель: ' + (g.ten > 0.8 ? 'вот-вот лопнет!' : g.ten > 0.5 ? 'натянут' : 'спокоен') + '   Земля держит: ' + Math.round(g.tightF * 100) + '%   Подрезано: ' + g.cuts + ' / ' + o.tries,
    buttons: () => [{ id: 'L', lab: '◀' }, { id: 'U', lab: '▲' }, { id: 'D', lab: '▼' }, { id: 'R', lab: '▶' }, { id: 'A', lab: 'Рыхлить' }, { id: 'B', lab: 'Тянуть', tip: 'Держи — тянешь стебель' }],
    tap(g, id, api) {
      const c = g.cur;
      if (id === 'L') c.q = Math.max(0, c.q - 1); if (id === 'R') c.q = Math.min(g.C - 1, c.q + 1);
      if (id === 'U') c.r = Math.max(0, c.r - 1); if (id === 'D') c.r = Math.min(g.R - 1, c.r + 1);
      if (id === 'A') this.dig(g, api);
    },
    click(g, fx, fy, api) {
      const gy0 = 0.3, q = clamp(Math.floor((fx - 0.12) / 0.76 * g.C), 0, g.C - 1), r = Math.floor((fy - gy0) / 0.66 * g.R);
      if (r < 0 || r >= g.R) return;
      this.cellTap(g, q, r, api);
    },
    cellTap(g, q, r, api) { if (g.cur.q === q && g.cur.r === r) this.dig(g, api); else { g.cur.q = q; g.cur.r = r; } },
    reveal(g, cc) { for (const [dq, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const z = g.at(cc.q + dq, cc.r + dr); if (z) { z.known = true; if (z.root) z.seen = true; } } },
    tight(g) {
      // доля корня, который ещё держит плотная земля
      let tot = 0, hold = 0;
      for (const cc of g.cells) {
        if (!cc.root || cc.cut) continue; tot++;
        let n = 0, k = 0;
        for (const [dq, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const z = g.at(cc.q + dq, cc.r + dr); if (z && !z.root) { n++; if (!z.loose) k++; } }
        hold += n ? k / n : 0;
      }
      return tot ? hold / tot : 0;
    },
    dig(g, api) {
      const cc = g.at(g.cur.q, g.cur.r);
      if (!cc || cc.loose || cc.cut) return;
      g.digT = performance.now();
      if (cc.root) {
        cc.seen = true;
        if (cc.root === 2) { api.flash(false, 'Перерубил главный корень!'); api.note('Без стержня трава завянет — не годится.'); api.finish(false); return; }
        cc.cut = true; g.cuts++; api.st.bad++; api.flash(false, 'Подрезал корешок');
        if (g.cuts >= api.o.tries) { api.note('Корни посечены — растение не жилец.'); api.finish(false); }
        return;
      }
      cc.loose = true; this.reveal(g, cc);
      g.tightF = this.tight(g);
    },
    step(g, dt, held, api) {
      g.tightF = this.tight(g);
      const pull = held.B;
      if (pull) {
        g.ten += dt * (0.22 + 1.1 * g.tightF) * api.o.speed / (0.7 + 0.3 * api.o.ez);
        g.prog += dt * 0.32 * (1 - 0.75 * g.tightF) * (g.ten < 0.85 ? 1 : 0.4);
      } else g.ten = Math.max(0, g.ten - dt * 0.7);
      if (g.ten >= 1) { api.flash(false, 'Стебель лопнул!'); api.note('Корень остался в земле.'); api.finish(false); return; }
      if (g.prog >= 1) { api.flash(true, 'С корнем!', true); api.finish(true, 1 - g.cuts * 0.2 - Math.max(0, api.elapsed() - 15) / 90); }
    },
    draw(c, x, y, w, h, g, now, held, t) {
      const sky = c.createLinearGradient(0, y, 0, y + h * 0.3); sky.addColorStop(0, '#2a3a30'); sky.addColorStop(1, '#4a6a3a'); c.fillStyle = sky; c.fillRect(x, y, w, h * 0.3);
      const gx = x + w * 0.12, gy = y + h * 0.3, cw = w * 0.76 / g.C, ch = h * 0.66 / g.R;
      c.fillStyle = '#3a2a1c'; c.fillRect(x, gy, w, h - h * 0.3);
      // стебель над землёй: тянется вверх с прогрессом, дрожит от натяжения
      const sx = gx + cw * 3.5, lift = g.prog * ch * 0.9, sh = (Math.random() - 0.5) * g.ten * 5;
      c.strokeStyle = g.ten > 0.8 ? '#e0c060' : '#70b050'; c.lineWidth = 4; c.beginPath(); c.moveTo(sx + sh, gy - lift); c.lineTo(sx + sh, y + h * 0.06); c.stroke();
      c.fillStyle = '#80c060'; for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(sx + sh + (i % 2 ? 12 : -12), y + h * (0.08 + i * 0.05), 11, 5, (i % 2 ? 0.5 : -0.5), 0, Math.PI * 2); c.fill(); }
      if (held.B) label(c, '✋', sx + sh, y + h * 0.04 + 8, t.fpx, '#f0d8b0', t);
      for (const cc of g.cells) {
        const px = gx + cc.q * cw, py = gy + cc.r * ch - (cc.root && !cc.cut ? lift * (1 - cc.r * 0.2) * 0.3 : 0);
        c.fillStyle = cc.loose ? '#6a4c30' : cc.known ? ['#4e3a26', '#523c28', '#4a3824'][(cc.q + cc.r) % 3] : ['#2e2014', '#322216', '#2a1e12'][(cc.q + cc.r) % 3];
        c.fillRect(gx + cc.q * cw + 1, gy + cc.r * ch + 1, cw - 2, ch - 2);
        if (cc.loose) { c.fillStyle = '#8a6a48'; for (let i = 0; i < 5; i++) c.fillRect(px + cw * ((i * 37) % 90) / 100, gy + cc.r * ch + ch * ((i * 53) % 80) / 100, 3, 3); }
        if (cc.root && (cc.seen || cc.cut)) {
          c.strokeStyle = cc.cut ? '#7a5a3a' : cc.root === 2 ? '#e8d8b0' : '#d0b890'; c.lineWidth = cc.root === 2 ? 6 : 3;
          c.beginPath(); c.moveTo(px + cw * 0.5, py); c.lineTo(px + cw * 0.5 + Math.sin(cc.q + cc.r) * 6, py + ch); c.stroke();
          if (cc.root === 1) { c.beginPath(); c.moveTo(px, py + ch * 0.5); c.lineTo(px + cw, py + ch * 0.6); c.stroke(); }
          if (cc.cut) label(c, '✕', px + cw / 2, py + ch / 2, ch * 0.4, '#ff8a6a', t);
        }
      }
      // курсор: совок
      const kx = gx + g.cur.q * cw, ky = gy + g.cur.r * ch, sw = now - g.digT < 140;
      c.strokeStyle = '#ffe8a0'; c.lineWidth = 2; c.strokeRect(kx + 2, ky + 2, cw - 4, ch - 4);
      label(c, '⚒', kx + cw * 0.8, ky + ch * (sw ? 0.5 : 0.2), ch * 0.4, '#d8dce8', t);
      vmeter(c, x + 10, y + h * 0.1, 14, h * 0.7, g.ten, g.ten > 0.8 ? '#ff7a6a' : g.ten > 0.5 ? '#e8c060' : '#8ce08a', 'стебель', t);
      vmeter(c, x + w - 24, y + h * 0.1, 14, h * 0.7, g.prog, '#8ce08a', 'вытянуто', t);
    },
  };

  // ---------- врезка в общий вызов ----------
  const mg0 = UI.minigame;
  UI.minigame = function (o, done) {
    if (o && o.play && GAMES[o.play] && !UI.mgClassic()) return UI.mgInteract(o, done);
    return mg0.call(this, o, done);
  };
})(window.EOF);
