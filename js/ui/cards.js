'use strict';
// Карточки персонажей.
//  • «Я» (C): слева — фигура героя в полный рост (крутится мышью или [ ]), имя, народ, путь, уровень;
//    справа — вкладки: Обзор, Стати, Снаряжение, Эффекты, Жизнь. Всё щёлкается мышью и выбирается клавишами.
//  • «Люди» (N): список знакомых с маленькими портретами и карточка выбранного — облик, черты, ремесло, семья,
//    отношения шкалами, что {он|она} помнит о тебе, с кем в ссоре и дружбе, что любит. Скрытое (страхи, привычки,
//    вкусы) открывается, когда растёт доверие или когда узнаёшь сам[|а].
(function (E) {
  const UI = E.UI, G = E.G, D = E.D, U = E.U, COL = UI.COL;
  const Gm = () => E.Gm;
  const fmt = (s, n) => Gm().fmt(s, n);
  const hex = (c) => { const v = parseInt(String(c).slice(1, 7), 16) || 0; return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
  const mix = (a, b, k) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };

  // ---------- общие рисовалки (поверх сетки) ----------
  // фигура в полный рост: спрайт модели под углом yaw, тень на земле, мягкий фон-ниша
  const YAWS = 24;
  UI.figure = function (ctx, key, o, x, y, w, h, yaw) {
    const PX = E.Gfx && E.Gfx.PX;
    if (!PX) return false;
    const q = ((Math.round(yaw / (Math.PI * 2 / YAWS)) % YAWS) + YAWS) % YAWS, ya = q * Math.PI * 2 / YAWS;
    const sp = PX.sprite(key, o, { yaw: ya, pitch: 0.1, ppu: 96, levels: 9 });
    // ниша
    const g = ctx.createRadialGradient(x + w / 2, y + h * 0.55, h * 0.05, x + w / 2, y + h * 0.55, h * 0.7);
    g.addColorStop(0, mix(COL.panel, COL.accent, 0.16)); g.addColorStop(1, mix(COL.panel, '#000000', 0.45));
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    if (!sp) return false;
    const k = Math.min((w * 0.92) / sp.w, (h * 0.9) / sp.h);
    const dw = sp.w * k, dh = sp.h * k, dx = x + (w - dw) / 2, dy = y + h - dh - h * 0.05;
    ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h * 0.95, Math.min(w * 0.3, dw * 0.45), h * 0.025, 0, 0, Math.PI * 2); ctx.fill();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sp.cv, Math.round(dx), Math.round(dy), Math.round(dw), Math.round(dh));
    ctx.strokeStyle = mix(COL.border, COL.accent, 0.3); ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    return true;
  };
  // полоса со скруглением и подписью
  function bar(ctx, t, cx, cy, cwN, v, max, col, txt) {
    const x = cx * t.cw, y = cy * t.ch + t.ch * 0.2, w = cwN * t.cw, h = t.ch * 0.6, k = U.clamp(v / Math.max(1e-6, max), 0, 1), r = Math.min(h / 2, 4);
    const rr = (xx, ww) => { ctx.beginPath(); ctx.moveTo(xx + r, y); ctx.lineTo(xx + ww - r, y); ctx.quadraticCurveTo(xx + ww, y, xx + ww, y + r); ctx.lineTo(xx + ww, y + h - r); ctx.quadraticCurveTo(xx + ww, y + h, xx + ww - r, y + h); ctx.lineTo(xx + r, y + h); ctx.quadraticCurveTo(xx, y + h, xx, y + h - r); ctx.lineTo(xx, y + r); ctx.quadraticCurveTo(xx, y, xx + r, y); ctx.closePath(); };
    rr(x, w); ctx.fillStyle = mix(col, '#000000', 0.74); ctx.fill();
    if (k > 0) { ctx.save(); rr(x, w); ctx.clip(); const gg = ctx.createLinearGradient(0, y, 0, y + h); gg.addColorStop(0, mix(col, '#ffffff', 0.35)); gg.addColorStop(0.55, col); gg.addColorStop(1, mix(col, '#000000', 0.35)); ctx.fillStyle = gg; ctx.fillRect(x, y, Math.max(2, w * k), h); ctx.restore(); }
    rr(x + 0.5, w - 1); ctx.strokeStyle = mix(col, '#000000', 0.45); ctx.lineWidth = 1; ctx.stroke();
    if (txt) { ctx.font = Math.round(t.ch * 0.55) + 'px ' + t.family; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillText(txt, x + w / 2 + 1, y + h / 2 + 1); ctx.fillStyle = '#fff6e0'; ctx.fillText(txt, x + w / 2, y + h / 2); }
  }
  // шкала отношения −100…100: середина — ноль
  function rbar(ctx, t, cx, cy, cwN, v, lo, col) {
    const x = cx * t.cw, y = cy * t.ch + t.ch * 0.28, w = cwN * t.cw, h = t.ch * 0.44;
    ctx.fillStyle = mix(col, '#000000', 0.78); ctx.fillRect(x, y, w, h);
    if (lo < 0) {
      const mid = x + w / 2, k = U.clamp(v / 100, -1, 1);
      ctx.fillStyle = k >= 0 ? col : mix(col, '#d05050', 0.7);
      if (k >= 0) ctx.fillRect(mid, y, w / 2 * k, h); else ctx.fillRect(mid + w / 2 * k, y, -w / 2 * k, h);
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(Math.round(mid), y - 1, 1, h + 2);
    } else { ctx.fillStyle = col; ctx.fillRect(x, y, w * U.clamp(v / 100, 0, 1), h); }
    ctx.strokeStyle = mix(col, '#000000', 0.5); ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }
  const itemIcon = (ctx, t, it, cx, cy, sz) => { const c = UI.itemArt && UI.itemArt(it); if (!c) return; ctx.imageSmoothingEnabled = true; ctx.drawImage(c, cx * t.cw, cy * t.ch + (t.ch - sz) / 2, sz, sz); };
  // кнопка-ярлык: [ текст ]
  function button(t, x, y, label, on, fn, c) {
    const s = ' ' + label + ' ';
    t.text(x, y, s, on ? COL.selfg : (c || COL.text), on ? COL.sel : mix(COL.panel, '#ffffff', 0.05));
    t.hot(x, y, s.length, 1, () => { fn(); UI.render(); });
    return s.length;
  }
  // строки списка внутри карточки (выбор стрелками, Enter, мышь)
  function rows(t, s, list, x, y, w, h, opt) {
    opt = opt || {};
    s.sel = U.clamp(s.sel || 0, 0, Math.max(0, list.length - 1));
    s.scroll = s.scroll || 0;
    if (s.sel < s.scroll) s.scroll = s.sel;
    if (s.sel >= s.scroll + h) s.scroll = s.sel - h + 1;
    s.scroll = U.clamp(s.scroll, 0, Math.max(0, list.length - h));
    for (let k = 0; k < h && k + s.scroll < list.length; k++) {
      const i = k + s.scroll, it = list[i], on = i === s.sel && opt.focus !== false;
      const bg = on ? COL.sel : COL.panel;
      t.fill(x, y + k, w, 1, ' ', COL.text, bg);
      const ix = it.icon ? 3 : 1;
      t.text(x + ix, y + k, fmt(it.t), it.dis ? COL.faint : on ? COL.selfg : (it.c || COL.text), bg, w - ix - 1 - (it.r ? String(it.r).length + 1 : 0));
      if (it.r != null) t.text(x + w - 1 - String(it.r).length, y + k, String(it.r), it.rc || COL.dim, bg);
      if (it.icon) { const yy = y + k, f = it.icon; t.post.push((ctx) => f(ctx, x + 0.5, yy)); }
      if (it.draw) { const yy = y + k, f = it.draw; t.post.push((ctx) => f(ctx, yy)); }
      t.hot(x, y + k, w, 1, () => { if (s.sel === i && it.f) it.f(); else s.sel = i; UI.render(); }, it.tip ? { tip: () => it.tip } : null);
    }
    if (list.length > h) t.text(x + w - 6, y + h, (s.sel + 1) + '/' + list.length, COL.dim, COL.panel);
  }

  // ---------- что даёт каждая стать (по Gm.calc и бою) ----------
  const STAT_D = {
    str: 'Урон в ближнем бою и кулаком, сбить с ног, сколько унесёшь без устали (25 + 3 за единицу).',
    dex: 'Точность ударов и выстрелов, уклонение (+2 за единицу), крит (+1 за каждые три).',
    con: 'Здоровье (+5 за единицу), защита (+1 за каждые четыре), стойкость.',
    int: 'Дух (+3 за единицу) — для умений и заклинаний; разгадка тайнописи.',
    fai: 'Дух (+2 за единицу) и сила молитв.',
    luck: 'Уклонение и крит (+1 за единицу), находки и удачные случайности.',
    wil: 'Здоровье (+2 за единицу) — открывается после сотого уровня.',
    res: 'Стойкость к чарам и проклятиям — открывается после сотого уровня.',
  };
  const STAT_C = { str: '#d07060', dex: '#70c070', con: '#d0a060', int: '#7090e0', fai: '#e0d080', luck: '#c080e0', wil: '#e0a0a0', res: '#a0d0d0' };
  const TABS = ['Обзор', 'Стати', 'Снаряжение', 'Эффекты', 'Жизнь'];
  const word = (v, a) => (v < 30 ? a[0] : v < 60 ? a[1] : v < 85 ? a[2] : a[3]);
  const MOODH = { n: 'спокойно', h: 'хорошо на душе', a: 'настороже', s: 'тоскливо', f: 'страшно', z: 'без сил' };

  // ====================== «Я» ======================
  UI.character = function (tab) {
    const s = {
      name: 'char', full: true, tab: tab || 0, sel: 0, yaw: 0.32,
      draw(t, top) {
        const P = G.P, st = P.st, cols = t.cols, rowsN = t.rows;
        const ph = UI.phone && UI.phone.on ? 1 : 0;
        t.box(0, ph, cols, rowsN - ph, COL.border, COL.panel, P.name);
        const narrow = cols < 76;
        const LW = narrow ? 0 : Math.max(24, Math.min(34, Math.floor(cols * 0.3)));
        const y0 = ph + 1, H = rowsN - ph - 3;
        // ---- левая колонка: фигура и паспорт
        if (LW) {
          const fh = Math.max(6, H - 9);
          const hk = UI.heroKey ? UI.heroKey() : null;
          const fx = 2, fy = y0 + 1, fw = LW - 2;
          if (hk) t.post.push((ctx) => UI.figure(ctx, hk.key, { c: hk.c, f: 0 }, fx * t.cw, fy * t.ch, fw * t.cw, fh * t.ch, s.yaw));
          t.hot(fx, fy, fw, fh, () => { s.yaw += Math.PI / 6; UI.render(); }, { tip: () => ['Ты', 'Тяни мышью или жми [ ] — повернуться. Щелчок — шаг поворота.'] });
          button(t, fx, fy + fh - 1, '⟲', false, () => { s.yaw -= Math.PI / 6; });
          button(t, fx + fw - 3, fy + fh - 1, '⟳', false, () => { s.yaw += Math.PI / 6; });
          let y = fy + fh + 1;
          const R = E.Realms, race = R && R.raceName ? R.raceName(P.race || 'human', P.sex) : (P.race || '');
          t.text(2, y++, U.cap(race) + ', ' + Gm().age() + ' ' + U.plural(Gm().age(), 'год', 'года', 'лет'), COL.title, null, LW - 2);
          t.text(2, y++, UI.clsLabel ? UI.clsLabel() : '', COL.accent, null, LW - 2);
          t.text(2, y, P.level >= 999 ? 'Уровень —' : 'Уровень ' + P.level, COL.text);
          if (P.level < 999) { const yy = y; t.post.push((ctx) => bar(ctx, t, 13, yy, LW - 13, P.xp, Gm().need(P.level), COL.xp, P.xp + ' / ' + Gm().need(P.level))); }
          y++;
          t.text(2, y++, 'На душе: ' + (MOODH[UI.heroMood ? UI.heroMood() : 'n'] || 'спокойно'), COL.dim, null, LW - 2);
          t.text(2, y++, 'Кошелёк: ' + (Gm().purseStr ? Gm().purseStr(true) : P.gold + ' монет'), '#e0c070', null, LW - 2);
          if (P.pts > 0 || P.talentPts > 0) t.text(2, y++, '✦ Свободных очков: ' + P.pts + (P.talentPts ? ' (+' + P.talentPts + ' древ)' : ''), '#f0e080', null, LW - 2);
        }
        // ---- вкладки
        const RX = LW ? LW + 1 : 1, RW = cols - RX - 1;
        let tx = RX + 1;
        TABS.forEach((nm, i) => { tx += button(t, tx, y0, (i + 1) + ' ' + nm, s.tab === i, () => { s.tab = i; s.sel = 0; s.scroll = 0; }, i === 1 && P.pts > 0 ? '#f0e080' : null) + 1; });
        t.hline(RX, y0 + 1, RW, COL.border, '─');
        const bx = RX + 1, by = y0 + 2, bw = RW - 2, bh = H - 3;
        const list = [];
        if (s.tab === 0) s.drawOverview(t, bx, by, bw, bh, list);
        else if (s.tab === 1) s.drawStats(t, bx, by, bw, bh, list);
        else if (s.tab === 2) s.drawGear(t, bx, by, bw, bh, list);
        else if (s.tab === 3) s.drawFx(t, bx, by, bw, bh, list);
        else s.drawLife(t, bx, by, bw, bh, list);
        s.list = list;
        t.text(2, rowsN - 2, cols >= 100 ? 'Tab, ←/→ или 1–5 — вкладки · ↑/↓, Enter — выбор · [ ] или мышью — повернуться · Esc — закрыть' : 'Tab — вкладки · Enter — выбор · [ ] — повернуться · Esc — закрыть', COL.faint, null, cols - 4);
      },
      // ---------- Обзор
      drawOverview(t, x, y, w, h, list) {
        const P = G.P, st = P.st;
        const half = Math.floor((w - 2) / 2), lw = Math.min(half, 44);
        const th = Math.round(P.thirst || 0), nd = Math.round(P.need || 0);
        const B = [
          ['Здоровье', P.hp, P.mhp, COL.hp, Math.ceil(P.hp) + ' / ' + P.mhp],
          ['Дух', P.mp, P.mmp, COL.mp, Math.floor(P.mp) + ' / ' + P.mmp],
          ['Сытость', P.hunger, 100, COL.food, word(100 - P.hunger, ['сыт' + (P.sex === 'f' ? 'а' : ''), 'перекусить бы', 'голодно', 'голод!'])],
          ['Жажда', 100 - th, 100, '#50a8c8', word(th, ['не хочется', 'хочется пить', 'сильная', 'нестерпимая'])],
          ['Нужда', 100 - nd, 100, '#a08860', word(nd, ['нет', 'есть', 'пора', 'невтерпёж'])],
        ];
        let yy = y;
        for (const [n, v, m, c, txt] of B) { t.text(x, yy, n, COL.text); const q = yy; t.post.push((ctx) => bar(ctx, t, x + 10, q, lw - 10, v, m, c, txt)); yy++; }
        yy++;
        const kv = [['Защита', st.def], ['Уклонение', st.dodge], ['Крит', st.crit + '%'], ['Ноша', (Math.round(Gm().weight() * 10) / 10) + ' / ' + (25 + st.str * 3)]];
        kv.forEach(([k, v], i) => { const cx = x + (i % 2) * Math.floor(lw / 2), cy = yy + Math.floor(i / 2); t.text(cx, cy, k + ': ', COL.dim); t.text(cx + k.length + 2, cy, String(v), COL.title); });
        yy += 3;
        // правая половина: кто ты
        const rx = x + lw + 3, rw = w - lw - 3;
        let ry = y;
        const put = (txt, c) => { for (const l of U.wrap(fmt(txt), rw)) { if (ry >= y + h - 9) return; t.text(rx, ry++, l, c || COL.text); } };
        if (rw >= 20) {
          put(U.cap(fmt(Gm().dressName())) + '.', COL.text);
          if (Gm().handLine) put(Gm().handLine(P) + '.', COL.dim);
          if (Gm().tasteLine) put(Gm().tasteLine(P), COL.dim);
          if (Gm().markLine) { const ml = Gm().markLine(P); if (ml) put(ml, '#d8b8f0'); }
          if (P.cls) { const c = D.classes[P.cls]; const pts = Math.floor(P.prog[P.cls] || 0), r = D.rankOf(pts); put('«' + c.d + '»', COL.dim); put(c.res + ': ' + pts + ' / ' + D.rankPts(r + 1), COL.accent); }
          const fx = P.fx.map((f) => D.effects[f.id]).filter(Boolean);
          if (fx.length) put('На тебе: ' + fx.slice(0, 6).map((d) => d.n).join(', ') + (fx.length > 6 ? '…' : ''), '#c0a0d0');
        }
        // значки эффектов строкой
        const fxs = P.fx.filter((f) => D.effects[f.id]).slice(0, Math.floor(lw / 2));
        if (fxs.length && UI.drawFxIcon) { const q = yy; fxs.forEach((f, i) => { t.post.push((ctx) => UI.drawFxIcon(ctx, f.id, (x + i * 2) * t.cw, q * t.ch, Math.max(12, t.ch))); t.hot(x + i * 2, q, 2, 1, () => { s.tab = 3; s.sel = i; }, { tip: () => UI.fxTip(f.id) }); }); yy += 2; }
        // действия
        const acts = [
          { t: 'Одежда (O)', f: () => UI.outfit() }, { t: 'Тело: вода и нужда (B)', f: () => UI.body() },
          { t: 'Умения (K)', f: () => UI.skills() }, { t: 'Молитвы (P)', f: () => UI.prayers() },
          { t: 'Люди (N)', f: () => UI.relations() }, { t: 'Статистика мира (T)', f: () => UI.worldStats() },
        ];
        const ay = Math.max(yy, y + h - acts.length - 1);
        t.text(x, ay - 1, 'Действия', COL.title);
        for (const a of acts) list.push(a);
        rows(t, s, list, x, ay, Math.min(w, 40), Math.min(acts.length, y + h - ay));
      },
      // ---------- Стати
      drawStats(t, x, y, w, h, list) {
        const P = G.P, keys = ['str', 'dex', 'con', 'int', 'fai', 'luck'].concat(P.level >= 100 ? ['wil', 'res'] : []);
        const mx = Math.max(20, ...keys.map((k) => P.st[k] || 0));
        t.text(x, y, P.pts > 0 ? '✦ Свободных очков: ' + P.pts + '. Выбери стать и нажми Enter (или щёлкни [+]).' : 'Очки даются с каждым уровнем.', P.pts > 0 ? '#f0e080' : COL.dim, null, w);
        const bwN = Math.max(8, Math.min(26, w - 40));
        for (const k of keys) {
          const cur = P.st[k] || 0, base = P.base[k] || 0;
          list.push({
            t: U.pad(E.STATN[k], 11) + U.padl(cur, 3) + (base !== cur ? ' (' + base + (cur > base ? '+' + (cur - base) : '−' + (base - cur)) + ')' : ''),
            r: P.pts > 0 ? '[+]' : '', rc: '#f0e080', c: STAT_C[k], tip: [E.STATN[k], STAT_D[k] || ''],
            draw: (ctx, yy) => bar(ctx, t, x + 24, yy, bwN, cur, mx, STAT_C[k]),
            f: () => { if (P.pts > 0) { P.base[k]++; P.pts--; Gm().calc(); } },
          });
        }
        if (P.talentPts > 0) for (const [n, k1, k2] of [['Древо Эха', 'luck', 'dex'], ['Древо Пепла', 'str', 'con'], ['Древо Пустоты', 'int', 'fai']]) list.push({ t: '◆ ' + n, r: '+2 ' + E.STATN[k1] + ', +2 ' + E.STATN[k2], c: '#e0c0ff', f: () => { P.talentPts--; P.base[k1] += 2; P.base[k2] += 2; Gm().calc(); } });
        for (const cid of P.paths) { const c = D.classes[cid]; list.push({ t: (P.cls === cid ? '► ' : '  ') + c.n + ' ' + U.roman(P.rank[cid] || 1), r: P.cls === cid ? 'текущий путь' : 'принять путь', c: P.cls === cid ? COL.accent : '#c0b0e0', tip: [c.n, '«' + c.d + '»'], f: () => { if (P.cls !== cid) { Gm().setClass(cid); Gm().msg('Ты принимаешь путь: ' + c.n + '.', '#ffd0a0'); } } }); }
        const lh = Math.min(list.length, h - 6);
        rows(t, s, list, x, y + 2, w, lh);
        const cur = list[s.sel];
        if (cur && cur.tip) { let yy = y + 3 + lh; t.text(x, yy++, cur.tip[0], COL.title); for (const l of U.wrap(cur.tip[1], w).slice(0, 3)) t.text(x, yy++, l, COL.dim); }
      },
      // ---------- Снаряжение
      drawGear(t, x, y, w, h, list) {
        const P = G.P;
        const warm = Math.round(Object.values(P.eq).reduce((a, it) => a + ((it && it.warm) || 0), 0) * 10) / 10;
        t.text(x, y, U.cap(fmt(Gm().dressName())) + '.  Тепло: ' + warm + '.  Защита: ' + P.st.def + '.', COL.dim, null, w);
        const sz = Math.max(12, t.ch - 2);
        for (const [sl] of D.SLOTS) {
          const it = P.eq[sl];
          list.push({
            t: U.pad(Gm().slotName(P, sl), 13) + (it ? E.Items.name(it) : sl === 'off' && P.light > 0 ? 'горящий факел' : '—'),
            c: it ? COL.text : COL.dim, r: it ? ((it.def ? 'защ ' + it.def + ' ' : '') + (it.warm ? 'тепло ' + it.warm : '') + (it.mw ? ' ' + Math.round((it.wr / it.mw) * 100) + '%' : '')).trim() : '',
            icon: it ? (ctx, cx, cy) => itemIcon(ctx, t, it, cx, cy, sz) : null,
            tip: it ? UI.itemTip(it) : null,
            f: () => { UI.outfit(); const o = UI.top(); if (o && o.o && o.o.items) { const its = o.o.items(); const i = its.findIndex((q) => q.slot === sl); if (i >= 0) { o.sel = i; } } },
          });
        }
        const lh = Math.min(list.length, h - 8);
        rows(t, s, list, x, y + 2, w, lh);
        const cur = list[s.sel];
        if (cur && cur.tip) { let yy = y + 3 + lh; for (const l of cur.tip.slice(0, 1)) t.text(x, yy++, fmt(l), COL.title, null, w); for (const l of U.wrap(cur.tip.slice(1).join(' · '), w).slice(0, 3)) t.text(x, yy++, fmt(l), COL.dim); }
        t.text(x, y + h - 1, 'Enter — сменить вещь на этом месте', COL.faint, null, w);
      },
      // ---------- Эффекты
      drawFx(t, x, y, w, h, list) {
        const P = G.P;
        for (const f of P.fx) {
          const d = D.effects[f.id]; if (!d) continue;
          const left = f.until && f.until < 1e14 ? Math.max(0, Math.round((f.until - G.S.time) / 60)) : null;
          list.push({
            t: d.n, c: d.kind === 'curse' ? '#d090d0' : d.kind === 'bless' ? '#90c8f0' : d.kind === 'bad' ? '#e09080' : '#d0b090',
            r: Gm().fxKnown && !Gm().fxKnown(f.id) ? '?' : left == null ? 'навсегда' : left >= 48 ? Math.round(left / 24) + ' дн.' : left + ' ч',
            icon: UI.drawFxIcon ? (ctx, cx, cy) => UI.drawFxIcon(ctx, f.id, cx * t.cw, cy * t.ch + 1, Math.max(10, t.ch - 2)) : null,
            tip: UI.fxTip(f.id), f: () => UI.popup(d.n, UI.fxTip(f.id).slice(1).join('\n\n')),
          });
        }
        if (!list.length) { t.text(x, y, 'Сейчас на тебе ничего нет: ни благословений, ни проклятий, ни хвори.', COL.dim, null, w); return; }
        const lw = Math.min(w, Math.max(28, Math.floor(w * 0.45)));
        rows(t, s, list, x, y, lw, Math.min(list.length, h));
        const cur = list[s.sel];
        if (cur && cur.tip && w - lw >= 22) { let yy = y; const rx = x + lw + 2, rw = w - lw - 2; t.text(rx, yy++, fmt(cur.tip[0]), COL.title, null, rw); for (const l of U.wrap(cur.tip.slice(1).map((q) => fmt(q)).join('\n'), rw).slice(0, h - 2)) t.text(rx, yy++, l, COL.text); }
      },
      // ---------- Жизнь
      drawLife(t, x, y, w, h, list) {
        const P = G.P, c = P.c;
        const day0 = E.Time ? E.Time.day(G.S.time) - P.startDay : 0;
        const facts = [
          ['Прожито дней', day0], ['Шагов', c.steps || 0], ['Земель повидано', c.regions || 0], ['Убито', (c.kills || 0) + (c.npc_kills ? ' (людей ' + c.npc_kills + ')' : '')],
          ['Боссов', c.bosses || 0], ['Книг прочитано', c.books || 0], ['Зелий сварено', c.brews || 0], ['Рыбы поймано', c.fish || 0],
          ['Молитв', P.prayers.length], ['Тайн', Object.keys(P.secrets).length], ['Знакомых по имени', Object.values(P.known.npc).filter((k) => k && k.name).length],
        ];
        if (E.Feats) facts.push(['Тайных заслуг', E.Feats.count()]);
        if (E.Docs) { const dc = E.Docs.S().c; facts.push(['Бумаг прочитано', dc.read || 0], ['Писем доставлено', dc.delivered || 0]); }
        const colW = Math.max(26, Math.floor(w / 2) - 1), per = Math.ceil(facts.length / 2);
        facts.forEach(([k, v], i) => { const cx = x + Math.floor(i / per) * (colW + 2), cy = y + (i % per); t.text(cx, cy, k, COL.dim); t.text(cx + colW - String(v).length, cy, String(v), COL.title); });
        let yy = y + per + 1;
        if (P.lineage && P.lineage.length) { for (const l of U.wrap('До тебя в этом мире жили: ' + P.lineage.join(', ') + '.', w).slice(0, 2)) t.text(x, yy++, l, '#b0a0c0'); yy++; }
        list.push({ t: 'Летопись жизни', f: () => UI.lifeStats() }, { t: 'Записи и заметки (J)', f: () => UI.memory && UI.memory() });
        if (E.Feats) list.push({ t: 'Тайные заслуги', c: '#e0c060', f: () => E.Feats.screen() });
        if (UI.lifeMenu) list.push({ t: 'Досуг (U)', f: () => UI.lifeMenu() });
        t.text(x, yy++, 'Ещё', COL.title);
        rows(t, s, list, x, yy, Math.min(w, 40), Math.min(list.length, y + h - yy));
      },
      key(c) {
        const n = s.list ? s.list.length : 0;
        if (c.k === 'esc') { UI.pop(); return; }
        if (c.k === 'tab' || c.k === 'right') { s.tab = (s.tab + 1) % TABS.length; s.sel = 0; s.scroll = 0; return; }
        if (c.k === 'left') { s.tab = (s.tab + TABS.length - 1) % TABS.length; s.sel = 0; s.scroll = 0; return; }
        if (c.n >= 1 && c.n <= TABS.length) { s.tab = c.n - 1; s.sel = 0; s.scroll = 0; return; }
        if (c.code === 'BracketLeft' || c.k === 'tl') { s.yaw -= Math.PI / 12; return; }
        if (c.code === 'BracketRight') { s.yaw += Math.PI / 12; return; }
        if (c.k === 'char') { UI.pop(); return; }
        if (c.k === 'up' && n) s.sel = (s.sel - 1 + n) % n;
        else if (c.k === 'down' && n) s.sel = (s.sel + 1) % n;
        else if ((c.k === 'enter' || c.k === 'act') && s.list && s.list[s.sel] && s.list[s.sel].f) s.list[s.sel].f();
        else if (c.k === 'outfit') UI.outfit(); else if (c.k === 'body') UI.body(); else if (c.k === 'rel') UI.relations();
      },
      drag(dx) { s.yaw += dx * 0.012; UI.render(); },
      wheel(d) { s.key({ k: d > 0 ? 'down' : 'up' }); UI.render(); },
    };
    return UI.push(s);
  };

  // ====================== Жители ======================
  const SO = () => E.Social;
  const npcEnt = (id) => { const m = G.map; const e = m && m.ents.find((q) => q.npc === id && !q.dead); return e || { kind: 'npc', npc: id, job: E.Sim.job(id), c: (Gm().npc(id) || {}).col }; };
  const fullName = (n) => n.first + (n.sur ? ' ' + n.sur : '');
  const jobName = (id, n) => { const j = D.jobs[E.Sim.job(id)]; return j ? (n.sex === 'f' ? j.f : j.m) : ''; };
  const traitName = (k, n) => { const w = D.traits[k]; if (!w) return ''; return n.sex === 'f' && U.adj ? U.adj(w, 'f') : w; };
  const known = (id) => !!(G.P.known.npc[id] && G.P.known.npc[id].name);
  const nm = (id) => { const n = Gm().npc(id); return n ? (known(id) ? fullName(n) : n.first) : 'кто-то'; };
  // что известно о жителе: глубина — от доверия и дружбы
  function npcFacts(id) {
    const n = Gm().npc(id), S = SO(), v = S ? S.vals(id) : { op: 0, tr: 0, rs: 0, love: 0, fe: 0 };
    const out = { n, v, alive: E.Sim.isAlive(id) };
    out.trust = Math.max(v.tr || 0, (v.op || 0) * 0.8);
    out.age = E.Sim.age(id);
    out.sett = E.Sim.settOf ? E.Sim.settOf(id) : n.sett;
    out.job = jobName(id, n);
    out.race = E.Realms && E.Realms.raceName ? E.Realms.raceName(E.Realms.raceOf(n), n.sex) : '';
    out.traits = (n.traits || []).map((k) => traitName(k, n)).filter(Boolean);
    out.fear = out.trust >= 30 && D.fears[n.fear] ? D.fears[n.fear] : null;
    out.habit = out.trust >= 15 && D.habits[n.habit] ? D.habits[n.habit][0] : null;
    const ls = E.Life ? E.Life.S() : null;
    out.taste = E.Life && E.Life.tastes && ls && ls.knownTaste && ls.knownTaste[id] ? E.Life.tastes(id) : null;
    out.fam = [];
    if (n.mate != null && Gm().npc(n.mate)) out.fam.push([n.mate, 'супруг' + (Gm().npc(n.mate).sex === 'f' ? 'а' : '')]);
    for (const f of n.fam || []) { if (f === n.mate) continue; const q = Gm().npc(f); if (!q) continue; const a = E.Sim.age(f), rel = a < out.age - 14 ? (q.sex === 'f' ? 'дочь' : 'сын') : a > out.age + 14 ? (q.sex === 'f' ? 'мать' : 'отец') : (q.sex === 'f' ? 'сестра' : 'брат'); out.fam.push([f, rel]); }
    out.friends = (n.friends || []).filter((f) => Gm().npc(f));
    out.enemies = (n.enemies || []).filter((f) => Gm().npc(f));
    out.nb = E.Nb ? E.Nb.of(id).filter((r) => Gm().npc(r.a) && Gm().npc(r.b)) : [];
    const q = E.Sim.st(id) || {};
    out.mem = [];
    if (ls && ls.mem && ls.mem[id]) for (const m of ls.mem[id]) out.mem.push([m.s, m.v]);
    for (const m of q.pm || []) out.mem.push([m.s, 0]);
    out.stage = S ? S.stage(id) : ['', COL.text];
    out.tags = S ? S.tags(id) : [];
    return out;
  }
  const KN = { feud: 'вражда', friend: 'дружба', love: 'любовь', debt: 'долг', rival: 'соперничество', couple: 'семья' };
  const KC = { feud: '#e07070', friend: '#90d080', love: '#f0a0c8', debt: '#e0c070', rival: '#e0a060', couple: '#f0c0e0' };
  // правая часть «Людей» и отдельная карточка
  function drawNpc(t, s, id, x, y, w, h) {
    const F = npcFacts(id), n = F.n;
    const pw = w >= 60 ? Math.min(22, Math.floor(w * 0.3)) : 0;
    const e = npcEnt(id);
    if (pw) {
      const ph = Math.min(h - 2, Math.round(pw * 2.1 * (t.cw / t.ch) * 1.1) + 4);
      const key = UI.entKey ? UI.entKey(e) : null;
      if (key) t.post.push((ctx) => UI.figure(ctx, key, { c: e.c || n.col || '#b89878', f: 0, seed: id }, x * t.cw, y * t.ch, pw * t.cw, ph * t.ch, s.yaw || 0.32));
      t.hot(x, y, pw, ph, () => { s.yaw = (s.yaw || 0.32) + Math.PI / 6; UI.render(); }, { tip: () => [fullName(n), 'Тяни мышью или жми [ ] — повернуть.'] });
      let yy = y + ph + 1;
      const mood = UI.moodWord ? UI.moodWord(e) : '';
      if (mood && e.x != null) t.text(x, yy++, '(' + mood + ')', '#a89cb8', null, pw);
      if (!F.alive) t.text(x, yy++, '† нет в живых', '#a08080', null, pw);
      else if (e.x != null) { const P = G.P; t.text(x, yy++, 'рядом, ' + Math.round(U.dist(e.x, e.y, P.x, P.y)) + ' шаг.', '#90c090', null, pw); }
    }
    const rx = x + (pw ? pw + 2 : 0), rw = w - (pw ? pw + 2 : 0);
    let ry = y;
    const line = (txt, c) => { for (const l of U.wrap(fmt(txt, n), rw)) { if (ry >= y + h) return; t.text(rx, ry++, l, c || COL.text); } };
    t.text(rx, ry++, fullName(n) + (F.alive ? '' : ' †'), COL.title, null, rw);
    line(U.cap([F.race, F.age + ' ' + U.plural(F.age, 'год', 'года', 'лет'), F.job].filter(Boolean).join(', ')) + (F.sett >= 0 && G.W.settlements[F.sett] ? ' · ' + (G.W.settlements[F.sett].nom || G.W.settlements[F.sett].name || '') : ''), COL.text);
    if (n.look) line(U.cap(n.look) + '.', COL.dim);
    t.text(rx, ry, F.stage[0] || '', F.stage[1] || COL.text); if (F.tags.length) t.text(rx + (F.stage[0] || '').length + 2, ry, fmt(F.tags.join(' · '), n), '#b8a8c8', null, rw - (F.stage[0] || '').length - 2); ry++;
    ry++;
    if (SO()) for (const [bn, val, lo, c] of SO().bars(id)) { if (ry >= y + h) break; t.text(rx, ry, U.pad(bn, 9), COL.dim); const q = ry, vv = val; t.post.push((ctx) => rbar(ctx, t, rx + 9, q, Math.min(24, rw - 15), vv, lo, c)); t.text(rx + 10 + Math.min(24, rw - 15), ry, String(Math.round(val)), c); ry++; }
    ry++;
    if (F.traits.length) line('Характер: ' + F.traits.join(', ') + '.', '#d8c8a0');
    line('Боится: ' + (F.fear || '— не скажет, пока не начнёт доверять (доверие 30)'), F.fear ? '#d0a0a0' : COL.faint);
    line('Привычка: ' + (F.habit || '— узнаешь, когда сблизитесь (доверие 15)'), F.habit ? '#a0c0d0' : COL.faint);
    const TN = (E.D.life && E.D.life.tagName) || {};
    line('Любит поесть: ' + (F.taste ? F.taste.like.slice(0, 3).map((q) => TN[q] || q).join(', ') + '; не выносит — ' + (TN[F.taste.hate] || 'странное') : '— спроси «Что ты любишь поесть?» или угадай подарком'), F.taste ? '#c8d8a0' : COL.faint);
    if (F.fam.length) line('Семья: ' + F.fam.slice(0, 5).map(([f, r]) => r + ' ' + nm(f) + (E.Sim.isAlive(f) ? '' : ' †')).join(', ') + '.', '#c0b0d0');
    const rel = F.nb.slice(0, 3).map((r) => { const o = r.a === id ? r.b : r.a; return KN[r.k] + ' с ' + U.nameCase(nm(o), (Gm().npc(o) || {}).sex, 'ins') + (r.why ? ' (' + r.why + ')' : ''); });
    if (rel.length) line('Соседи: ' + rel.join('; ') + '.', '#d8c0e0');
    else if (F.friends.length || F.enemies.length) line((F.friends.length ? 'Дружит с: ' + F.friends.slice(0, 3).map(nm).join(', ') + '. ' : '') + (F.enemies.length ? 'Не ладит с: ' + F.enemies.slice(0, 2).map(nm).join(', ') + '.' : ''), '#d8c0e0');
    if (F.mem.length && ry < y + h - 1) { ry++; t.text(rx, ry++, fmt('Что {он|она} помнит о тебе:', n), COL.title); for (const [m, v] of F.mem.slice(-5).reverse()) line('• ' + m, v > 0 ? '#a0d090' : v < 0 ? '#e09090' : COL.dim); }
    return F;
  }

  UI.npcCard = function (id) {
    const s = {
      name: 'npccard', full: true, yaw: 0.32,
      draw(t) {
        const n = Gm().npc(id), ph = UI.phone && UI.phone.on ? 1 : 0;
        t.box(0, ph, t.cols, t.rows - ph, COL.border, COL.panel, n ? fullName(n) : '');
        if (n) drawNpc(t, s, id, 2, ph + 1, t.cols - 4, t.rows - ph - 4);
        const e = npcEnt(id), near = e.x != null && U.dist(e.x, e.y, G.P.x, G.P.y) <= 2 && E.Sim.isAlive(id);
        let bx = 2;
        if (near) bx += button(t, bx, t.rows - 2, 'Поговорить (Enter)', false, () => { UI.pop(); UI.talk(e); }) + 1;
        button(t, bx, t.rows - 2, 'Закрыть (Esc)', false, () => UI.pop());
      },
      key(c) {
        if (c.k === 'esc' || c.k === 'rel') UI.pop();
        else if (c.code === 'BracketLeft' || c.k === 'left') s.yaw -= Math.PI / 12;
        else if (c.code === 'BracketRight' || c.k === 'right') s.yaw += Math.PI / 12;
        else if (c.k === 'enter' || c.k === 'act') { const e = npcEnt(id); if (e.x != null && U.dist(e.x, e.y, G.P.x, G.P.y) <= 2 && E.Sim.isAlive(id)) { UI.pop(); UI.talk(e); } }
      },
      drag(dx) { s.yaw += dx * 0.012; UI.render(); },
    };
    return UI.push(s);
  };

  // «Люди» (N): слева список с портретами, справа — карточка выбранного
  UI.relations = function () {
    const P = G.P;
    const S = SO();
    const score = (id) => { const v = S ? S.vals(id) : { op: 0, tr: 0, love: 0, fe: 0 }; return (v.rel ? 1000 : 0) + (v.love || 0) * 2 + Math.abs(v.op || 0) + Math.abs(v.tr || 0) + (v.fe || 0); };
    const FILT = ['все', 'рядом', 'друзья', 'недруги', 'сердце'];
    const s = {
      name: 'relations', full: true, sel: 0, scroll: 0, filt: 0, yaw: 0.32, q: '',
      ids() {
        let ids = Object.keys(P.known.npc).map(Number).filter((id) => P.known.npc[id] && P.known.npc[id].name && G.W.npcs[id]);
        const m = G.map;
        if (s.filt === 1) ids = ids.filter((id) => m && m.ents.some((e) => e.npc === id && !e.dead));
        if (s.filt === 2) ids = ids.filter((id) => S && S.vals(id).op >= 20);
        if (s.filt === 3) ids = ids.filter((id) => S && (S.vals(id).op <= -15 || S.vals(id).fe >= 30));
        if (s.filt === 4) ids = ids.filter((id) => S && (S.vals(id).love >= 15 || S.vals(id).rel));
        ids.sort((a, b) => score(b) - score(a));
        return ids;
      },
      draw(t) {
        const ph = UI.phone && UI.phone.on ? 1 : 0;
        t.box(0, ph, t.cols, t.rows - ph, COL.border, COL.panel, 'Люди');
        const ids = s.ids(); s.list = ids;
        let fx = 2;
        FILT.forEach((f, i) => { fx += button(t, fx, ph + 1, f, s.filt === i, () => { s.filt = i; s.sel = 0; s.scroll = 0; }) + 1; });
        const y0 = ph + 3, H = t.rows - ph - 6;
        const wide = t.cols >= 80;
        const LW = wide ? Math.min(40, Math.floor(t.cols * 0.36)) : t.cols - 4;
        if (!ids.length) { t.text(2, y0, fmt(s.filt ? 'Таких среди знакомых нет.' : 'Ты ещё ни с кем не познакомил[ся|ась] по-настоящему. Спроси у людей имя — они появятся здесь.'), COL.dim, null, t.cols - 4); }
        // строки по две клетки высотой: мини-портрет + имя + кто и шкала дружбы
        const rh = 2, per = Math.max(1, Math.floor(H / rh));
        s.sel = U.clamp(s.sel, 0, Math.max(0, ids.length - 1));
        if (s.sel < s.scroll) s.scroll = s.sel;
        if (s.sel >= s.scroll + per) s.scroll = s.sel - per + 1;
        for (let k = 0; k < per && k + s.scroll < ids.length; k++) {
          const i = k + s.scroll, id = ids[i], n = Gm().npc(id), on = i === s.sel, yy = y0 + k * rh;
          const bg = on ? COL.sel : COL.panel;
          t.fill(2, yy, LW, rh, ' ', COL.text, bg);
          const [sg, sc] = S ? S.stage(id) : ['', COL.text], alive = E.Sim.isAlive(id);
          t.text(7, yy, fullName(n) + (alive ? '' : ' †'), on ? COL.selfg : alive ? COL.title : '#908080', bg, LW - 6);
          t.text(7, yy + 1, sg + ' · ' + jobName(id, n), alive ? sc : '#807878', bg, LW - 6);
          const e = npcEnt(id);
          if (UI.portrait) t.post.push((ctx) => { try { UI.portrait(ctx, e, 2.5 * t.cw, yy * t.ch + 1, 4 * t.cw, rh * t.ch - 2); } catch (er) { /* */ } });
          if (S) { const v = S.vals(id); if (v.love >= 15) t.text(2 + LW - 2, yy, '♥', '#f0a0c8', bg); if (e.x != null) t.text(2 + LW - 2, yy + 1, '•', '#90d080', bg); }
          t.hot(2, yy, LW, rh, () => { if (s.sel === i) s.open(); else s.sel = i; UI.render(); });
        }
        if (ids.length > per) t.text(2 + LW - 8, y0 + per * rh, (s.sel + 1) + '/' + ids.length, COL.dim, COL.panel);
        if (wide && ids[s.sel] != null) drawNpc(t, s, ids[s.sel], LW + 4, y0, t.cols - LW - 6, H);
        t.text(2, t.rows - 2, '↑/↓ — выбрать · Enter — карточка · Tab, ←/→ — отбор · [ ] — повернуть · Esc — закрыть', COL.faint, null, t.cols - 4);
      },
      open() { const id = s.list && s.list[s.sel]; if (id != null) UI.npcCard(id); },
      key(c) {
        const n = s.list ? s.list.length : 0;
        if (c.k === 'esc' || c.k === 'rel') UI.pop();
        else if (c.k === 'up' && n) s.sel = (s.sel - 1 + n) % n;
        else if (c.k === 'down' && n) s.sel = (s.sel + 1) % n;
        else if (c.k === 'pgup') s.sel = Math.max(0, s.sel - 8);
        else if (c.k === 'pgdn') s.sel = Math.min(n - 1, s.sel + 8);
        else if (c.k === 'tab' || c.k === 'right') { s.filt = (s.filt + 1) % FILT.length; s.sel = 0; s.scroll = 0; }
        else if (c.k === 'left') { s.filt = (s.filt + FILT.length - 1) % FILT.length; s.sel = 0; s.scroll = 0; }
        else if (c.code === 'BracketLeft') s.yaw -= Math.PI / 12;
        else if (c.code === 'BracketRight') s.yaw += Math.PI / 12;
        else if (c.k === 'enter' || c.k === 'act') s.open();
      },
      drag(dx) { s.yaw += dx * 0.012; UI.render(); },
      wheel(d) { s.key({ k: d > 0 ? 'down' : 'up' }); UI.render(); },
    };
    return UI.push(s);
  };
})(window.EOF);
