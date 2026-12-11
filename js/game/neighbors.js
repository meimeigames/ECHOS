'use strict';
// Соседи живут сами по себе: каждый день в поселениях вокруг кто-то с кем-то ссорится из-за межи,
// мирится, влюбляется, женится, занимает деньги, соперничает за торговое место.
// Это видно: слухи, сцены на улице («Икона и Ждан опять ругаются у колодца»), соседские новости в досуге (U),
// и в разговоре — «Что у тебя с …?»: помирить, подлить масла в огонь, передать весточку, заплатить чужой долг.
(function (E) {
  const D = E.D, G = E.G, Gm = E.Gm, U = E.U;
  const rnd = () => Math.random();
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const Nb = E.Nb = {};
  const day = () => Math.floor(G.S.time / 1440);
  const S = Nb.S = () => { const s = G.S.nb = G.S.nb || {}; s.rel = s.rel || {}; s.log = s.log || []; s.c = s.c || {}; return s; };
  const cnt = Nb.cnt = (k) => { const s = S(); s.c[k] = (s.c[k] || 0) + 1; return s.c[k]; };
  const key = (a, b) => (a < b ? a + ':' + b : b + ':' + a);
  const nm = (id) => { const n = Gm.npc(id); return n ? n.first : 'кто-то'; };
  const full = (id) => { const n = Gm.npc(id); return n ? n.first + (n.sur ? ' ' + n.sur : '') : 'кто-то'; };
  // в падеже: fullC(id, 'gen'|'dat'|'acc'|'ins'), nmC — только имя
  const fullC = (id, c) => { const n = Gm.npc(id); return n ? U.nameCase(full(id), n.sex, c) : { gen: 'кого-то', dat: 'кому-то', acc: 'кого-то', ins: 'кем-то' }[c]; };
  const nmC = (id, c) => { const n = Gm.npc(id); return n ? U.nameCase(n.first, n.sex, c) : { gen: 'кого-то', dat: 'кому-то', acc: 'кого-то', ins: 'кем-то' }[c]; };
  const job = (id) => { try { return E.Sim.job(id); } catch (e) { return null; } };
  const adult = (id) => { try { return Gm.nalive(id) && E.Sim.age(id) >= 16 && job(id) !== 'child'; } catch (e) { return false; } };

  const WHY = {
    feud: ['из-за межи', 'из-за потравленного огорода', 'из-за пса, что воет по ночам', 'из-за старого долга', 'из-за песни на свадьбе', 'из-за забора, сдвинутого на вершок', 'из-за сплетни', 'из-за украденной курицы', 'из-за места на ярмарке', 'не помнят уже из-за чего'],
    friend: ['вместе тушили пожар', 'вместе вытаскивали телегу из грязи', 'сошлись на рыбалке', 'оба терпеть не могут сборщика податей', 'выпили мировую', 'вместе пели на празднике'],
    love: ['с весенних гуляний', 'с того дня, как {он|она} помог{|ла} донести вёдра', 'с ярмарки', 'с первого снега', 'с того танца у костра'],
    debt: ['на корову', 'на лекаря', 'на свадьбу дочери', 'на новую крышу', 'на семена', 'проигрался в кости'],
    rival: ['за лучшее место на торгу', 'за славу лучшего мастера', 'за внимание одной вдовы', 'за звание первого певца', 'за должность старосты'],
  };
  const KN = { feud: 'вражда', friend: 'дружба', love: 'любовь', debt: 'долг', rival: 'соперничество', couple: 'семья' };

  Nb.rel = (a, b) => S().rel[key(a, b)] || null;
  Nb.of = function (id) {
    const s = S(), out = [];
    for (const k in s.rel) { const r = s.rel[k]; if (r.a === id || r.b === id) out.push(r); }
    return out;
  };
  const log = (sid, text) => {
    const s = S();
    s.log.push({ d: day(), sid, t: text });
    if (s.log.length > 80) s.log.splice(0, s.log.length - 80);
    if (E.Life && E.Life.addRumor) E.Life.addRumor(text);
  };
  Nb.set = function (a, b, k, v, why) {
    if (a == null || b == null || a === b) return null;
    const s = S(), kk = key(a, b);
    const r = s.rel[kk] = s.rel[kk] || { a, b, k, v: 0, d: day(), why: why || '' };
    if (r.k !== k) { r.k = k; r.v = 0; r.why = why || r.why; }
    r.v = U.clamp((v == null ? r.v + 1 : v), 0, 6);
    r.d = day();
    return r;
  };
  Nb.drop = (a, b) => { delete S().rel[key(a, b)]; };
  // письмо, встреча, разговор игрока — сдвиг в отношениях (b == null — к той паре, что уже есть)
  Nb.bump = function (a, b, k, dv, why) {
    if (a == null) return;
    if (b == null) { const r = Nb.of(a).find((x) => x.k === k); if (!r) return; b = r.a === a ? r.b : r.a; }
    const r = Nb.rel(a, b);
    if (r && r.k === k) { r.v = U.clamp(r.v + (dv || 1), 0, 6); r.d = day(); }
    else if (k === 'friend' && r && r.k === 'feud') { Nb.set(a, b, 'friend', 1, why || 'помирились'); log(Gm.npc(a).sett, full(a) + ' и ' + full(b) + ' помирились. Говорят, после чьего-то письма.'); }
    else Nb.set(a, b, k, dv || 1, why);
    const r2 = Nb.rel(a, b);
    if (r2 && r2.k === 'love' && r2.v >= 5) Nb.wed(a, b);
  };
  Nb.wed = function (a, b) {
    const r = Nb.set(a, b, 'couple', 3, 'свадьба');
    if (!r) return;
    const sid = Gm.npc(a).sett;
    log(sid, 'В ' + sett(sid) + ' сыграли свадьбу: ' + full(a) + ' и ' + full(b) + '! Гуляли три дня.');
    try { Gm.chron && Gm.chron('Свадьба в ' + sett(sid) + ': ' + full(a) + ' и ' + full(b) + '.'); } catch (e) { /* */ }
    cnt('weddings');
  };
  const sett = (sid) => { const s = G.W.settlements[sid]; return s ? (s.name || s.nom || 'городке') : 'городке'; };
  const F = (s, id) => Gm.fmt(s, Gm.npc(id) || { sex: 'm' });

  // ---------- день: соседи живут ----------
  Nb.day = function () {
    const s = S(), m = G.map;
    const sids = [];
    if (m && m.sett >= 0) sids.push(m.sett);
    if (E.Docs) for (let k = 0; k < 4; k++) { const x = E.Docs.settNear(m && m.sett >= 0 ? m.sett : -1); if (x != null && !sids.includes(x)) sids.push(x); }
    for (const sid of sids) {
      const ids = (E.Sim.settAlive[sid] || []).filter(adult);
      if (ids.length < 3) continue;
      const n = rnd() < 0.6 ? 1 : 2;
      for (let i = 0; i < n; i++) Nb.step(sid, ids);
      // не больше десятка связей на поселение — старые забываются
      const mine = Object.keys(s.rel).filter((k) => { const r = s.rel[k]; const nn = Gm.npc(r.a); return nn && nn.sett === sid; });
      if (mine.length > 10) { mine.sort((x, y) => s.rel[x].d - s.rel[y].d); for (const k of mine.slice(0, mine.length - 10)) if (s.rel[k].k !== 'couple') delete s.rel[k]; }
    }
    // умершие — из связей вон
    for (const k in s.rel) { const r = s.rel[k]; if (!Gm.nalive(r.a) || !Gm.nalive(r.b)) delete s.rel[k]; }
  };
  Nb.step = function (sid, ids) {
    const s = S();
    // сначала — то, что уже тянется
    const live = Object.values(s.rel).filter((r) => { const n = Gm.npc(r.a); return n && n.sett === sid; });
    if (live.length && rnd() < 0.55) {
      const r = pick(live), a = r.a, b = r.b, x = rnd();
      const A = full(a), B = full(b);
      if (r.k === 'feud') {
        if (x < 0.18) { Nb.set(a, b, 'friend', 1, 'выпили мировую'); log(sid, A + ' и ' + B + ' помирились. Выпили мировую у трактира, и теперь не разлей вода.'); }
        else if (x < 0.45) { r.v = Math.min(6, r.v + 1); r.d = day(); if (r.v >= 4 && rnd() < 0.5) log(sid, A + ' и ' + B + ' подрались ' + r.why + '. Разнимали всей улицей.'); else log(sid, A + ' снова не здоровается с ' + fullC(b, 'ins') + '. Всё ' + r.why + '.'); }
      } else if (r.k === 'love') {
        if (x < 0.14 && r.v >= 2) Nb.wed(a, b);
        else if (x < 0.22) { Nb.set(a, b, 'feud', 1, 'разбитое сердце'); log(sid, A + ' и ' + B + ' разругались. Было — и нету. Соседки шепчутся, кто виноват.'); }
        else { r.v = Math.min(6, r.v + 1); r.d = day(); if (rnd() < 0.5) log(sid, A + ' и ' + B + ' гуляли вчера до темноты у реки. Все делают вид, что не заметили.'); }
      } else if (r.k === 'debt') {
        if (x < 0.3) { Nb.set(a, b, 'friend', 1, 'долг вернули'); log(sid, B + ' вернул' + (Gm.npc(b).sex === 'f' ? 'а' : '') + ' долг ' + fullC(a, 'dat') + '. С процентами — пирогом.'); }
        else if (x < 0.45) { Nb.set(a, b, 'feud', 2, 'из-за невозвращённого долга'); log(sid, A + ' требует с ' + fullC(b, 'gen') + ' долг при всех. Дело идёт к старосте.'); }
      } else if (r.k === 'rival') {
        if (x < 0.15) { Nb.set(a, b, 'feud', 2, r.why); log(sid, 'Соперничество ' + fullC(a, 'gen') + ' и ' + fullC(b, 'gen') + ' переросло в ссору.'); }
        else if (x < 0.25) { Nb.set(a, b, 'friend', 1, 'уважают друг друга'); log(sid, A + ' и ' + B + ' перестали соперничать — признали, что оба мастера.'); }
      } else if (r.k === 'friend') {
        if (x < 0.08) { Nb.set(a, b, 'feud', 1, pick(WHY.feud)); log(sid, 'Кто бы мог подумать: ' + A + ' и ' + B + ' поссорились. Старые друзья!'); }
      }
      return;
    }
    // новая связь
    const a = pick(ids); let b = pick(ids); let t = 0;
    while (b === a && t++ < 5) b = pick(ids);
    if (a === b || Nb.rel(a, b)) return;
    const na = Gm.npc(a), nb = Gm.npc(b);
    const w = [['friend', 30], ['feud', 26], ['love', na.sex !== nb.sex ? 18 : 3], ['debt', 14], ['rival', job(a) === job(b) ? 22 : 5]];
    let tw = 0; for (const q of w) tw += q[1];
    let r = rnd() * tw, k = 'friend';
    for (const q of w) { r -= q[1]; if (r <= 0) { k = q[0]; break; } }
    const why = F(pick(WHY[k]), a);
    Nb.set(a, b, k, 1, why);
    const A = full(a), B = full(b);
    log(sid, ({
      feud: A + ' и ' + B + ' поссорились ' + why + '.',
      friend: A + ' и ' + B + ' сдружились: ' + why + '.',
      love: 'Говорят, ' + A + ' и ' + B + ' друг к другу неравнодушны — ' + why + '.',
      debt: B + ' занял' + (nb.sex === 'f' ? 'а' : '') + ' денег у ' + fullC(a, 'gen') + ' — ' + why + '.',
      rival: A + ' и ' + B + ' соперничают ' + why + '.',
    })[k]);
  };
  const dc0 = Gm.dayChange;
  Gm.dayChange = function () { const r = dc0.apply(this, arguments); try { if (G.W && G.S) Nb.day(); } catch (e) { console.warn('nb day', e); } return r; };

  // ---------- на улице видно ----------
  const SCENE = {
    feud: ['$A и $B громко спорят посреди улицы — опять $why.', '$A демонстративно переходит на другую сторону, завидев $Ba.', '$A что-то бурчит вслед $Bd. Слов не разобрать, но тон понятен.'],
    friend: ['$A и $B хохочут над чем-то своим, хлопая друг друга по плечу.', '$A угощает $Ba яблоком. $B делится с {ним|ней} хлебом.'],
    love: ['$A украдкой суёт $Bd цветок и краснеет до ушей.', '$A и $B стоят слишком близко для простых соседей и делают вид, что говорят о погоде.'],
    debt: ['$A многозначительно смотрит на $Ba. $B вдруг очень заинтересовал{ся|ась} облаками.', '$A напоминает $Bd о долге. $B обещает «на днях».'],
    rival: ['$A и $B меряются, у кого товар лучше. Покупатели наслаждаются.', '$A косится на прилавок $Bg. Взаимно.'],
    couple: ['$A и $B идут под руку. Молодожёны — это видно за версту.', '$A поправляет $Bd воротник. Семейное.'],
  };
  Nb.scene = function () {
    const m = G.map, P = G.P;
    if (!m || m.sett < 0) return false;
    const by = new Map();
    for (const e of m.ents) if (e.npc != null && !e.dead && !e.asleep && !e.hostile && U.dist(e.x, e.y, P.x, P.y) < 12) by.set(e.npc, e);
    if (by.size < 2) return false;
    for (const r of Object.values(S().rel)) {
      const ea = by.get(r.a), eb = by.get(r.b);
      if (!ea || !eb || U.dist(ea.x, ea.y, eb.x, eb.y) > 10) continue;
      const line = pick(SCENE[r.k] || SCENE.friend).replace(/\$B([gda])/g, (_, c) => fullC(r.b, { g: 'gen', d: 'dat', a: 'acc' }[c])).replace(/\$A/g, full(r.a)).replace(/\$B/g, full(r.b)).replace(/\$why/g, r.why || 'по старой памяти');
      Gm.msg(F(line, r.k === 'debt' ? r.b : r.a), '#b8c0a8');
      cnt('scenes');
      return true;
    }
    return false;
  };
  if (E.Life) {
    const hr0 = E.Life.hour;
    E.Life.hour = function () { const r = hr0.apply(this, arguments); try { if (rnd() < 0.3) Nb.scene(); } catch (e) { console.warn('nb scene', e); } return r; };
    const oh0 = E.Life.overhear;
    if (oh0) E.Life.overhear = function (w, force) {
      try {
        const m = G.map;
        if (m && m.sett >= 0 && rnd() < 0.35) {
          const mine = S().log.filter((x) => x.sid === m.sett && day() - x.d < 20);
          if (mine.length) { Gm.msg('Краем уха: «' + pick(mine).t + '»', '#b0b8c8'); return true; }
        }
      } catch (e) { /* */ }
      return oh0.apply(this, arguments);
    };
  }

  // ---------- разговор: «Что у тебя с …?» ----------
  const ANS = {
    feud: { a: ['С <ним|ней>? Не напоминай. Всё $why. Я перв{ый|ая} не подойду.', 'Да ну <его|её>. Был человек — и нет человека. $why, представляешь?'], },
    friend: { a: ['Лучший человек в округе! $why — с тех пор и держимся друг за друга.', 'Друг. Настоящий. Таких мало.'] },
    love: { a: ['С… с кем? Ни с кем. Ничего. Почему ты спрашиваешь? Я покраснел{|а}? Это от печки.', 'Ох… Ты заметил[|а]? Только никому. Я сам{|а} ещё не знаю, что это.'] },
    debt: { a: ['Деньги я <ему|ей> одолжил{|а}. $why. Жду. Терпеливо. Пока.', 'Я долж{ен|на}… Знаю. Отдам. Когда-нибудь. Не дави.'] },
    rival: { a: ['Соперни{к|ца}! Думает, что лучше меня. Ха! Посмотрим.', 'Мы с <ним|ней> делим — $why. Пусть победит достойный. То есть я.'] },
    couple: { a: ['Это мо{й|я}… Ну, ты знаешь. Мы поженились! Лучшее, что со мной было.', 'Семья у нас теперь. Ругаемся, миримся — всё как у людей.'] },
  };
  const opt0 = E.Dlg.options;
  E.Dlg.options = function (e) {
    const opts = opt0.apply(this, arguments);
    const id = e.npc;
    if (id == null || e.asleep || e.ghost || e.ghostShop != null) return opts;
    let rels = [];
    try { rels = Nb.of(id).filter((r) => Gm.nalive(r.a) && Gm.nalive(r.b)).slice(0, 2); } catch (er) { return opts; }
    if (!rels.length) return opts;
    const add = rels.map((r) => {
      const o = r.a === id ? r.b : r.a;
      return { t: 'Что у тебя с ' + fullC(o, 'ins') + '?', c: '#d8c0e0', story: 1, sub: () => Nb.talk(e, r, o) };
    });
    const k = Math.max(0, opts.findIndex((x) => /^Поговорить$/.test(x.t)));
    opts.splice(k, 0, ...add);
    return opts;
  };
  Nb.talk = function (e, r, o) {
    const id = e.npc, n = Gm.npc(id), P = G.P;
    // <а|б> — по второму, {а|б} — по самому собеседнику
    const say = (s) => F(String(s).replace(/\$why/g, r.why || 'так вышло').replace(/<([^|<>]*)\|([^<>]*)>/g, (_, a, b) => (Gm.npc(o).sex === 'f' ? b : a)), id);
    const head = { t: '(выслушать)', f: () => ({ say: say(r.k === 'debt' ? ANS.debt.a[r.a === id ? 0 : 1] : pick(ANS[r.k].a)) }) };
    const L = [head];
    const lifeMem = (who, t, tone) => { if (E.Life && E.Life.remember) E.Life.remember(who, t, tone); };
    if (r.k === 'feud') {
      L.push({ t: 'Помирить их', f: () => {
        const ch = 0.3 + (P.st.luck || 5) * 0.02 + (P.st.wil || 5) * 0.02 + (Gm.opinion(id) > 20 ? 0.15 : 0) - r.v * 0.05;
        if (rnd() < ch) { Nb.set(r.a, r.b, 'friend', 1, 'ты помирил[|а]'); Gm.op(id, 10); Gm.op(o, 10); lifeMem(id, 'помирил[|а] меня с ' + nmC(o, 'ins'), 1); lifeMem(o, 'помирил[|а] меня с ' + nmC(id, 'ins'), 1); if (E.Life) E.Life.goodDeed(); cnt('reconciled'); log(n.sett, full(id) + ' и ' + full(o) + ' помирились. Говорят, кто-то из приезжих уговорил.'); return { say: say('Ну… Может, ты и прав[|а]. Сколько можно. Пойду к <нему|ней>. Прямо сейчас, пока не передумал{|а}.'), act: 'Вражда окончена.' }; }
        Gm.op(id, -3); return { say: say('Не лезь в это. Ты не знаешь, как всё было.') };
      } });
      L.push({ t: 'Подлить масла в огонь', f: () => { r.v = Math.min(6, r.v + 2); Gm.op(id, 4); Gm.op(o, -10); lifeMem(o, 'настраивал[|а] против меня соседей', -1); cnt('stoked'); if (r.v >= 5 && rnd() < 0.5) log(n.sett, full(id) + ' и ' + full(o) + ' подрались. Кто-то их здорово накрутил.'); return { say: say('Вот и я говорю! Ну, <он|она> у меня попляшет.'), act: 'Вражда разгорается.' }; } });
    } else if (r.k === 'love') {
      L.push({ t: 'Предложить отнести весточку', f: () => {
        if (!E.Docs) return { say: 'Спасибо… не надо.' };
        const it = E.Docs.make('letter', { a: id, asid: n.sett, r: o, rsid: Gm.npc(o).sett, sub: 'love', from: id });
        if (!it || !it.doc || it.doc.k !== 'letter') return { say: 'Я… не могу подобрать слов.' };
        it.doc.money = 0; P.inv.push(it); Gm.op(id, 6);
        return { say: say('Правда? Ой… Подожди. Сейчас.'), act: 'Ты получаешь письмо — торопливое, с кляксой.' };
      } });
      L.push({ t: 'Посмеяться над ними', f: () => { Gm.op(id, -12); lifeMem(id, 'смеял[ся|ась] над моими чувствами', -1); return { say: say('Ах так… Уходи.') }; } });
    } else if (r.k === 'debt') {
      const debtor = r.b, sum = 8 + (r.v * 4);
      L.push({ t: 'Заплатить долг ' + nmC(debtor, 'gen') + ' (' + sum + ' монет)', f: () => {
        if (P.gold < sum) return { say: 'У тебя столько нет.' };
        P.gold -= sum; Nb.set(r.a, r.b, 'friend', 1, 'долг закрыт'); Gm.op(debtor, 20); Gm.op(r.a, 8); lifeMem(debtor, 'заплатил[|а] мой долг', 1); if (E.Life) E.Life.goodDeed(); cnt('paid_debts');
        log(n.sett, 'Долг ' + fullC(debtor, 'gen') + ' кто-то заплатил. Чужой человек! Вот чудеса.');
        return { say: say(debtor === id ? 'Ты… за меня? Чужой человек? Ну… Спасибо. Не знаю, что и сказать.' : 'Ты… за <него|неё>? Чужой человек? Ну… Теперь мы с <ним|ней> квиты. Спасибо.'), act: 'Долг закрыт.' };
      } });
    } else if (r.k === 'rival') {
      L.push({ t: 'Сказать, что {он|она} лучше', f: () => { Gm.op(id, 10); Gm.op(o, -4); return { say: say('Вот! Хоть кто-то понимает!') }; } });
      L.push({ t: 'Сказать, что соперник лучше', f: () => { Gm.op(id, -10); Gm.op(o, 6); return { say: say('Что?! Да ты… ничего не понимаешь в ремесле.') }; } });
    } else if (r.k === 'couple' || r.k === 'friend') {
      L.push({ t: 'Передать привет ' + nmC(o, 'dat'), f: () => { Gm.op(o, 3); Gm.op(id, 2); return { say: say('Передам! <Он|Она> обрадуется.') }; } });
    }
    return L.map((x) => Object.assign(x, { t: Gm.fmt(x.t, n) }));
  };

  // ---------- соседские новости (досуг) ----------
  if (E.UI && E.UI.lifeMenu) {
    const lm0 = E.UI.lifeMenu;
    E.UI.lifeMenu = function () {
      const m = G.map;
      const um = E.UI.menu;
      E.UI.menu = function (hd, opts) {
        E.UI.menu = um;
        try {
          const k = opts.findIndex((o) => o.t === 'Коллекции');
          const extra = [];
          if (m && m.sett >= 0) extra.push({ t: 'Соседские новости', c: '#c0b0d0', f: () => Nb.news(m.sett) });
          if (E.Feats) extra.push({ t: 'Тайные заслуги', c: '#e0c060', f: () => E.Feats.screen() });
          opts.splice(k >= 0 ? k : opts.length - 1, 0, ...extra);
        } catch (e) { console.warn('nb menu', e); }
        return um.apply(this, arguments);
      };
      try { return lm0.apply(this, arguments); } finally { E.UI.menu = um; }
    };
  }
  Nb.news = function (sid) {
    const s = S();
    const mine = s.log.filter((x) => x.sid === sid).slice(-18).reverse();
    const lines = mine.length ? mine.map((x) => { const ago = day() - x.d; return (ago <= 0 ? 'Сегодня' : ago === 1 ? 'Вчера' : ago + ' дн. назад') + ': ' + x.t; }) : ['Пока ничего не слышно. Посиди в трактире, послушай людей — новости сами найдут.'];
    const now = Object.values(s.rel).filter((r) => { const n = Gm.npc(r.a); return n && n.sett === sid; });
    if (now.length) { lines.push('', 'Кто с кем:'); for (const r of now) lines.push('  ' + full(r.a) + ' — ' + full(r.b) + ': ' + KN[r.k] + (r.why ? ' (' + r.why + ')' : '')); }
    E.UI.textScreen('Соседские новости: ' + sett(sid), lines);
  };
})(window.EOF);
