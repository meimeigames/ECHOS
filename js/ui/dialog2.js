'use strict';
// Живой разговор: камера поворачивается к собеседнику и чуть приближается, окно выезжает снизу.
// Сверху — лента реплик с портретами (собеседник слева, ты справа), имена и «пузыри»,
// ответ собеседника печатается по буквам. Снизу — твои варианты, сгруппированные по смыслу.
(function (E) {
  const D = E.D, G = E.G, Gm = E.Gm, U = E.U, UI = E.UI, Dlg = E.Dlg;
  const CPS = 75; // букв в секунду
  const now = () => performance.now();
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  // ---------- что говорит герой, выбирая вариант ----------
  const SPEAK = {
    'Поговорить': ['Как жизнь?', 'Ну, как ты тут?', 'Поболтаем немного?', 'Как дела, как здоровье?'],
    'Что нового?': ['Что нового?', 'Какие вести?', 'Что слышно в округе?'],
    'Расскажи о себе': ['Расскажи о себе.', 'А ты сам{|а} кто будешь?', 'Давно здесь живёшь?'],
    'Уйти': ['Ну, бывай.', 'Мне пора.', 'Ещё увидимся.', 'Береги себя.'],
  };
  const ACT = /^(Торговать|Посмотреть товар|Подарить|Дать монет|Напасть|Купить|Отправиться|Заплатить|Починить|Снять|Попросить|Поучиться|Разбудить|Сыграть|Отдать|Лот:|Нанять|Арендовать|Продать|Обменять|Предложить|Обнять|Поцеловать|Взять за руку|Подмигнуть|Пригласить)/;
  function heroLine(o, n) {
    if (o.say) return { who: 'me', text: Gm.fmt(typeof o.say === 'function' ? o.say() : o.say, n) };
    const t = Gm.fmt(o.t, n).replace(/\s*\([^)]*\)\s*$/, '').replace(/…$|\.\.\.$/, '');
    if (SPEAK[o.t]) return { who: 'me', text: Gm.fmt(pick(SPEAK[o.t]), n) };
    if (o.act || ACT.test(t)) return { who: 'act', text: 'Ты: ' + t.charAt(0).toLowerCase() + t.slice(1) + '.' };
    return { who: 'me', text: /[?!.»]$/.test(t) ? t : t + '.' };
  }

  // ---------- раскладка вариантов по разделам ----------
  const G_TALK = /^(Поговорить|Что нового|Расскажи о себе|Расспросить|Поговорить о погоде|Рассказать шутку|Спросить совета|Что ты любишь|Сделать комплимент|Рассказать слух|Спросить о праздниках)/;
  const G_BIZ = /^(Торговать|Починить|Снять|Попросить|Поучиться|Купить|Отправиться с|Заплатить|Может, тебе помочь|Арендовать|Нанять)/;
  const G_DEED = /^(Подарить|Дать монет|Напасть|Сыграть в кости)/;
  function grouped(main) {
    if (main.length <= 9) return main;
    const talk = [], biz = [], deed = [], top = [];
    let leave = null;
    for (const o of main) {
      if (o.sub || o.story || o.deep || o.c) { if (o.t === 'Уйти') leave = o; else top.push(o); continue; }
      if (o.t === 'Уйти') leave = o;
      else if (G_TALK.test(o.t)) talk.push(o);
      else if (G_BIZ.test(o.t)) biz.push(o);
      else if (G_DEED.test(o.t)) deed.push(o);
      else top.push(o);
    }
    const out = [];
    const deep = top.filter((o) => o.deep), rest = top.filter((o) => !o.deep);
    out.push(...deep);
    if (talk.length) out.push({ t: 'Пустяки и расспросы…', c: '#e8d8a0', sub: () => talk, grp: 1 });
    out.push(...rest);
    if (biz.length) out.push({ t: 'Дела…', c: '#a8c8e8', sub: () => biz, grp: 1 });
    if (deed.length) out.push({ t: 'Поступки…', c: '#d8b090', sub: () => deed, grp: 1 });
    if (leave) out.push(leave);
    return out;
  }

  // ---------- камера: повернуться к собеседнику и приблизиться ----------
  function turnTo(e) {
    const V3 = UI.V3, P = G.P;
    if (!V3 || !P || e.x == null) return null;
    const px = P.posX != null ? P.posX : P.x + 0.5, py = P.posY != null ? P.posY : P.y + 0.5;
    const tx = e.x + 0.5 - px, tz = e.y + 0.5 - py;
    if (Math.hypot(tx, tz) < 0.05) return null;
    const want = Math.atan2(tx, -tz);
    let d = want - V3.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    return { y0: V3.yaw, d, p0: V3.pitch || 0 };
  }

  const prevDialogSay = UI.dialogSay;
  UI.dialogSay = function (npc, text) {
    const s = UI.stack.find((x) => x.name === 'dialog');
    if (!s || !s.say) return prevDialogSay ? prevDialogSay(npc, text) : false;
    G.dlgReply = text;
    s.say(text);
    return true;
  };

  UI.talk = function (e) {
    Dlg.onTalk(e);
    const n = e.npc != null ? Gm.npc(e.npc) : null;
    const greet = e.npc != null ? Gm.fmt(Dlg.greet(e), n) : (e.greet || (e.ghostShop != null ? 'Мы торгуем тем, чего у живых нет. Платят нам по-разному.' : '...'));
    const s = {
      name: 'dialog', e, anim: true, log: [], sel: 0, subT: null, thread: null, t0: now(), scroll: 0, opts: [],
      cam: turnTo(e),
      get reply() { const l = s.log.filter((x) => x.who === 'npc').pop(); return l ? l.text : ''; },
      set reply(v) { s.say(v); },
      say(text, who) {
        if (!text) return;
        const last = s.log[s.log.length - 1];
        if (last && last.who === (who || 'npc') && last.text === text) return;
        let t0 = now();
        for (let i = s.log.length - 1; i >= 0; i--) { const q = s.log[i]; if (q.who === 'npc') { t0 = Math.max(t0, q.t + q.text.length * 1000 / CPS + 280); break; } }
        s.log.push({ who: who || 'npc', text: String(text), t: t0 });
        if (s.log.length > 80) s.log.shift();
        s.scroll = 0;
        s.kick();
      },
      typing() { const l = s.log[s.log.length - 1]; return l && l.who === 'npc' && (now() - l.t) * CPS / 1000 < l.text.length; },
      finish() { for (const l of s.log) l.t = -1e9; },
      busy() { return now() - s.t0 < 520 || s.typing(); },
      kick() {
        if (s.loop) return;
        s.loop = true;
        const step = () => {
          if (UI.top() !== s) { s.loop = false; return; }
          s.camStep();
          UI.render();
          if (s.busy()) requestAnimationFrame(step); else { s.loop = false; UI.render(); }
        };
        requestAnimationFrame(step);
      },
      camStep() {
        const c = s.cam, V3 = UI.V3;
        if (!c || !V3) return;
        const k = Math.min(1, (now() - s.t0) / 480), q = 1 - Math.pow(1 - k, 3);
        V3.yaw = c.y0 + c.d * q; V3.yawT = V3.yaw;
        V3.pitch = c.p0 * (1 - q) + 0.02 * q;
        if (k >= 1) s.cam = null;
      },
      list() {
        if (s.thread) return s.thread.concat([{ t: '← Сменить тему', back: 2, c: '#a09080' }]);
        const main = Dlg.options(e);
        const g = grouped(main);
        if (s.subT) {
          const so = g.find((o) => o.t === s.subT && o.sub) || main.find((o) => o.t === s.subT && o.sub);
          if (so) { s.subC = so.c; return so.sub().concat([{ t: '← Назад', back: 1, c: '#a09080' }]); }
          s.subT = null;
        }
        return g;
      },
      open() {
        s.say(greet);
        try { const op = E.Talk && E.Talk.opener(e); if (op) { for (const x of [].concat(op.say)) s.say(x); if (op.opts) s.thread = op.opts; } } catch (er) { console.warn('opener', er); }
      },
      draw(t) {
        const COL = UI.COL;
        const T = now();
        const intro = Math.min(1, (T - s.t0) / 420), ease = 1 - Math.pow(1 - intro, 3);
        const opts = s.list();
        s.opts = opts;
        // только над картинкой мира: боковая панель остаётся видна; сверху видно лицо собеседника
        const L = UI.layout(t);
        const AW = L.wide ? L.mw : t.cols;
        const W = Math.min(AW - 2, 112);
        const H = Math.min(t.rows - 2, Math.max(20, Math.round(t.rows * 0.7)));
        const x0 = Math.floor((AW - W) / 2);
        const y0 = Math.max(0, t.rows - H - 1) + Math.round((1 - ease) * 7);
        t.box(x0, y0, W, H, COL.border, COL.panel, Dlg.label(e));
        const icons = [];
        // --- шапка: облик, черты, настроение, шкалы отношений
        const SO = E.Social;
        let y = y0 + 1;
        const look = n ? (Gm.knows(e.npc) ? U.cap(n.look) : '') : '';
        const tags = n && SO ? SO.tags(e.npc) : [];
        const mood = n && UI.moodWord ? UI.moodWord(e) : '';
        const parts = [look, tags.length ? Gm.fmt(tags.join(' · '), n) : '', mood ? '(' + mood + ')' : ''].filter(Boolean);
        // не влезает — сжимаем промежутки, потом укорачиваем облик (настроение и черты важнее), а не режем на полуслове
        let head = parts.join('   ');
        if (head.length > W - 4) head = parts.join('  ');
        if (head.length > W - 4 && look && parts.length > 1) {
          const rest = parts.slice(1).join('  '), room = W - 4 - rest.length - 3;
          head = room >= 8 ? look.slice(0, room - 1).replace(/[\s,]+\S*$/, '') + '…  ' + rest : rest;
        }
        t.text(x0 + 2, y, head.slice(0, W - 4), '#a89cb8', COL.panel);
        y++;
        if (n && SO) {
          const [sg, sc] = SO.stage(e.npc);
          let bx = x0 + 2;
          t.text(bx, y, sg, sc, COL.panel); bx += sg.length + 3;
          for (const [nm, val, lo, c] of SO.bars(e.npc)) {
            if (bx + nm.length + 8 > x0 + W - 2) break;
            const k = U.clamp(Math.round(((val - lo) / (100 - lo)) * 5), 0, 5);
            t.text(bx, y, nm, '#8a7a6a', COL.panel); bx += nm.length + 1;
            for (let q = 0; q < 5; q++) t.put(bx + q, y, q < k ? '■' : '·', q < k ? c : '#3a3230', COL.panel);
            bx += 7;
          }
        }
        const logTop = y + 1;
        // --- варианты снизу
        const maxVis = Math.max(4, Math.min(opts.length, Math.floor(H * 0.34)));
        const yo = y0 + H - 1 - maxVis;
        const lab = s.thread ? ' ответ ' : s.subT ? ' ' + Gm.fmt(s.subT.replace('…', ''), n).toLowerCase() + ' ' : ' твои слова ';
        t.hline(x0 + 1, yo - 1, W - 2, '#3a3448');
        t.text(x0 + Math.floor((W - lab.length) / 2), yo - 1, lab, s.subC && s.subT ? s.subC : '#8a8098', COL.panel);
        s.sel = U.clamp(s.sel, 0, opts.length - 1);
        const off = U.clamp(s.sel - maxVis + 1, 0, Math.max(0, opts.length - maxVis));
        for (let i = off; i < opts.length && i - off < maxVis; i++) {
          const o = opts[i], yy = yo + (i - off), on = i === s.sel;
          const bg = on ? COL.sel : COL.panel;
          t.fill(x0 + 2, yy, W - 4, 1, ' ', COL.text, bg);
          const mark = o.back ? '←' : o.sub ? '◇' : o.story ? '✦' : o.deep ? '»' : o.chk ? '◆' : '›';
          const fg = on ? COL.selfg : o.story ? '#d0c0ff' : o.c || COL.text;
          const num = i < 9 ? String(i + 1) : ' ';
          t.text(x0 + 3, yy, num, on ? COL.accent : '#6a6078', bg);
          t.text(x0 + 5, yy, mark, on ? COL.accent : (o.c || '#8a7a9a'), bg);
          const label = (o.back ? o.t.replace(/^← /, '') : Gm.fmt(o.t, n)) + (o.sub ? '  ›' : '') + (o.chk ? '  [' + o.chk + ']' : '');
          t.text(x0 + 7, yy, label, fg, bg, W - 10);
          const ii = i;
          t.hot(x0 + 2, yy, W - 4, 1, () => { if (s.sel === ii) s.choose(); else s.sel = ii; UI.render(); });
        }
        if (off > 0) t.text(x0 + W - 4, yo, '▲', '#8a8098', COL.panel);
        if (off + maxVis < opts.length) t.text(x0 + W - 4, yo + maxVis - 1, '▼', '#8a8098', COL.panel);
        // --- лента реплик (новые снизу)
        const IW = 7, IH = 3;
        const area = [logTop, yo - 2];
        const bwMax = W - 4 - IW - 6;
        const blocks = [];
        for (let i = s.log.length - 1; i >= 0; i--) {
          const l = s.log[i];
          let txt = l.text;
          let typing = false;
          if (l.who === 'npc') { const k = Math.floor((T - l.t) * CPS / 1000); if (k < txt.length) { txt = txt.slice(0, Math.max(0, k)); typing = true; } }
          if (l.who === 'act' || l.who === 'sys') { const lines = U.wrap(l.text, W - 10); blocks.push({ l, lines, h: lines.length + 1 }); continue; }
          const lines = U.wrap(txt + (typing ? '▌' : ''), bwMax);
          const full = U.wrap(l.text, bwMax);
          blocks.push({ l, lines, h: Math.max(IH, full.length + 1) + 1, bw: Math.max(...full.map((x) => x.length), 8), typing });
        }
        let skip = s.scroll;
        s.maxScroll = 0;
        let tot = 0; for (const b of blocks) tot += b.h;
        // короткая беседа — сверху, как в начале разговора, а не прижатой ко дну с пустотой над ней
        let yb = s.scroll ? area[1] + 1 : Math.min(area[1] + 1, area[0] + 1 + tot);
        s.maxScroll = Math.max(0, blocks.length - 1);
        for (const b of blocks) {
          if (skip-- > 0) continue;
          const top = yb - b.h;
          if (top < area[0]) {
            if (yb - 1 > area[0]) t.text(x0 + Math.floor(W / 2) - 1, area[0], '···', '#5a5068', COL.panel);
            break;
          }
          const l = b.l;
          if (l.who === 'act' || l.who === 'sys') {
            b.lines.forEach((ln, k) => t.text(x0 + Math.floor((W - ln.length) / 2), top + k, ln, l.c || '#a09484', COL.panel));
          } else if (l.who === 'npc') {
            const ix = x0 + 2, bx = ix + IW + 1;
            icons.push({ who: 'npc', x: ix, y: top, w: IW, h: IH, talk: b.typing });
            const nm = n ? (Gm.knows(e.npc) ? n.first : U.cap(Dlg.label(e))) : Dlg.label(e);
            t.fill(bx, top, b.bw + 3, b.h - 1, ' ', COL.text, '#241e2c');
            t.put(bx - 1, top + 1, '◀', '#241e2c', COL.panel);
            t.text(bx + 1, top, nm, '#f0c878', '#241e2c');
            b.lines.forEach((ln, k) => t.text(bx + 1, top + 1 + k, ln, '#efe3c4', '#241e2c'));
          } else {
            const ix = x0 + W - 2 - IW, bw = b.bw + 3, bx = ix - 1 - bw;
            icons.push({ who: 'me', x: ix, y: top, w: IW, h: IH });
            t.fill(bx, top, bw, b.h - 1, ' ', COL.text, '#1c2a33');
            t.put(ix - 1, top + 1, '▶', '#1c2a33', COL.panel);
            const pn = G.P.name || 'Ты';
            t.text(bx + bw - 1 - pn.length, top, pn, '#9fd4ff', '#1c2a33');
            b.lines.forEach((ln, k) => t.text(bx + bw - 1 - ln.length, top + 1 + k, ln, '#d8ecf6', '#1c2a33'));
          }
          yb = top;
        }
        if (s.scroll > 0) t.text(x0 + W - 12, area[1], '↓ ещё ниже', '#7a7088', COL.panel);
        // портреты — поверх сетки
        const cw = t.cw, ch = t.ch;
        t.over = (ctx) => {
          ctx.globalAlpha = ease;
          for (const ic of icons) {
            const px = ic.x * cw, py = ic.y * ch, pw = ic.w * cw, ph = ic.h * ch;
            const sz = Math.min(pw, ph * 1.15);
            const qx = px + (pw - sz) / 2;
            try {
              if (ic.who === 'npc') { ctx.fillStyle = '#2a2230'; ctx.fillRect(qx, py, sz, ph); if (UI.portrait) UI.portrait(ctx, e, qx, py, sz, ph); }
              else if (UI.heroFace) UI.heroFace(ctx, qx, py, sz, ph);
            } catch (er) { /* портрет не обязателен */ }
            if (ic.talk) { const a = 0.45 + 0.35 * Math.sin(T / 110); ctx.strokeStyle = 'rgba(240,200,120,' + a + ')'; ctx.lineWidth = 2; ctx.strokeRect(qx - 1, py - 1, sz + 2, ph + 2); }
          }
          ctx.globalAlpha = 1;
        };
      },
      choose() {
        if (s.typing()) { s.finish(); return; }
        const o = s.opts[s.sel];
        if (!o) return;
        if (o.back === 2) { s.thread = null; s.sel = 0; return; }
        if (o.back) { s.subT = null; s.sel = 0; return; }
        if (o.sub) { s.subT = o.t; s.sel = 0; return; }
        const nn = e.npc != null ? Gm.npc(e.npc) : null;
        const hl = heroLine(o, nn);
        hl.t = now(); s.log.push(hl);
        const lg = G.log.length;
        G.dlgReply = null;
        s.choosing = true;
        let r;
        try { r = o.f(); } finally { s.choosing = false; }
        // всё, что случилось в мире за этот выбор, — тихой строкой в ленту
        const fresh = G.log.slice(lg).filter((x) => x && x.s && !/^.{1,40}: «/.test(x.s)).slice(-3);
        const sayLog = [];
        if (r === 'close') { if (UI.top() === s) UI.pop(); return; }
        if (r && typeof r === 'object' && !Array.isArray(r)) {
          if (r.me) { hl.who = 'me'; hl.text = Gm.fmt(r.me, nn); }
          if (r.act) s.log.push({ who: 'act', text: Gm.fmt(r.act, nn), t: now() });
          if (r.say) for (const x of [].concat(r.say)) if (x) sayLog.push(Gm.fmt(x, nn));
          s.thread = r.opts && r.opts.length ? r.opts : null;
          s.sel = 0;
          if (r.close) { for (const x of sayLog) s.say(x); setTimeout(() => { if (UI.top() === s) { UI.pop(); UI.render(); } }, 900); }
        } else if (typeof r === 'string') sayLog.push(Gm.fmt(r, nn));
        else if (G.dlgReply && s.reply !== G.dlgReply) sayLog.push(G.dlgReply);
        for (const x of fresh) s.log.push({ who: 'sys', text: x.s, c: x.c, t: now() });
        for (const x of sayLog) s.say(x);
        if (!s.thread && s.subT && o.thread) s.subT = null;
        s.kick();
        if (e.dead && UI.top() === s) UI.pop();
      },
      wheel(dy) { s.scroll = U.clamp(s.scroll + (dy < 0 ? 1 : -1), 0, s.maxScroll || 0); UI.render(); },
      key(c) {
        const k = s.opts ? s.opts.length : 0;
        if (c.k === 'up') s.sel = (s.sel - 1 + k) % k;
        else if (c.k === 'down') s.sel = (s.sel + 1) % k;
        else if (c.k === 'enter' || c.k === 'act') s.choose();
        else if (c.k === 'esc' || (c.k === 'left' && (s.subT || s.thread))) { if (s.thread) { s.thread = null; s.sel = 0; } else if (s.subT) { s.subT = null; s.sel = 0; } else UI.pop(); }
        else if (c.n >= 1 && c.n <= 9 && c.n <= k) { s.finish(); s.sel = c.n - 1; s.choose(); }
      },
      close() { if (UI.V3) UI.V3.zoomT = 0; },
    };
    if (UI.V3) UI.V3.zoomT = 1;
    UI.push(s);
    s.kick();
  };
})(window.EOF);
