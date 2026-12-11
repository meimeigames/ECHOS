'use strict';
// Бумаги мира. Их находят в сундуках, на полках, под половиками, на фонарных столбах; жители просят отнести письмо.
// Почти каждая бумага — не просто текст:
//  • письмо — настоящему жителю другого поселения: донести, прочитать по дороге (печать!), забрать вложенные деньги;
//  • расписка — должник жив: взыскать, простить, вернуть кредитору;
//  • объявление — пропал кот (ищи в бочках того города), коза, кольцо;
//  • записка о встрече — приди в полночь к колодцу/статуе и узнай, кто там;
//  • записка о тайнике, тайнопись, дневник из пяти страниц — тайник правда есть;
//  • рецепт — блюдо по нему выходит сытнее (система готовки знает название).
(function (E) {
  const D = E.D, G = E.G, Gm = E.Gm, U = E.U, T = E.T, TL = E.TL, Items = E.Items;
  const DC = D.docs;
  const rnd = () => Math.random();
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const Docs = E.Docs = {};
  const S = Docs.S = () => {
    const st = G.S.docs = G.S.docs || {};
    st.caches = st.caches || []; st.meets = st.meets || []; st.rec = st.rec || {}; st.series = st.series || {};
    st.quests = st.quests || []; st.c = st.c || {}; st.asked = st.asked || {};
    return st;
  };
  const cnt = Docs.cnt = (k, n) => { const s = S(); s.c[k] = (s.c[k] || 0) + (n == null ? 1 : n); return s.c[k]; };
  const day = () => Math.floor(G.S.time / 1440);

  // ---------- бумаги как вещи ----------
  const add = (id, n, g, look, d) => { if (!D.items[id]) D.items[id] = { id, n, g, t: 'book', w: 0.02, v: 1, look, d, doc: 1 }; };
  add('doc_letter', 'Письмо', 'n', 'sealed_letter', 'Сложенный лист, на обороте — имя.');
  add('doc_note', 'Записка', 'f', 'letter', 'Клочок бумаги, исписанный чьей-то рукой.');
  add('doc_bill', 'Расписка', 'f', 'sealed_letter', 'Долговая бумага с подписью.');
  add('doc_poster', 'Объявление', 'n', 'letter', 'Сорвано со столба. Края в клею.');
  add('doc_recipe', 'Рецепт', 'm', 'lost_page', 'Листок с рецептом, в пятнах жира.');
  add('doc_cipher', 'Тайнопись', 'f', 'map_scrap', 'Буквы идут как-то не так.');
  add('doc_page', 'Страница дневника', 'f', 'lost_page', 'Вырванная страница. Нумерация в углу.');

  // ---------- жители и места ----------
  const nm = (id) => { const n = Gm.npc(id); return n ? n.first + (n.sur ? ' ' + n.sur : '') : 'кто-то'; };
  const sexOf = (id) => { const n = Gm.npc(id); return n ? n.sex : 'm'; };
  const nmC = (id, c) => (Gm.npc(id) ? U.nameCase(nm(id), sexOf(id), c) : { gen: 'кого-то', dat: 'кому-то', acc: 'кого-то', ins: 'кем-то' }[c]);
  const settName = (sid) => { const s = G.W.settlements[sid]; return s ? (s.name || s.nom || 'городок') : 'дальний город'; };
  const adults = (sid) => (E.Sim.settAlive[sid] || []).filter((id) => { try { return E.Sim.age(id) >= 16 && E.Sim.job(id) !== 'child'; } catch (e) { return false; } });
  Docs.npcIn = function (sid) { const a = adults(sid); return a.length ? pick(a) : null; };
  // поселение неподалёку (где уже живут люди)
  Docs.settNear = function (notSid) {
    const W = G.W, m = G.map;
    const reg = m && m.region ? m.region : (m && m.sett >= 0 ? W.regions[W.settlements[m.sett].region] : null);
    const rx = reg ? reg.x : 0, ry = reg ? reg.y : 0;
    const c = [];
    for (let i = 0; i < W.settlements.length; i++) {
      if (i === notSid) continue;
      const s = W.settlements[i]; if (!s || !(E.Sim.settAlive[i] || []).length) continue;
      if (G.S.sett[i] && G.S.sett[i].destroyed) continue;
      const r = W.regions[s.region]; if (!r) continue;
      const d = Math.abs(r.x - rx) + Math.abs(r.y - ry);
      if (d <= 24) c.push([i, d]);
    }
    if (!c.length) return null;
    c.sort((a, b) => a[1] - b[1]);
    return pick(c.slice(0, 12))[0];
  };
  const here = () => { const m = G.map; return m && m.sett >= 0 && (E.Sim.settAlive[m.sett] || []).length ? m.sett : null; };
  const regKeyOfSett = (sid) => { const s = G.W.settlements[sid]; const r = s && G.W.regions[s.region]; return r ? 'o:' + r.x + ':' + r.y : null; };
  // дикое место рядом с поселением (соседняя земля)
  const wildNear = (sid) => {
    const s = G.W.settlements[sid], r = s && G.W.regions[s.region];
    if (!r) return null;
    for (let k = 0; k < 12; k++) {
      const x = r.x + Math.floor(rnd() * 5) - 2, y = r.y + Math.floor(rnd() * 5) - 2;
      if (x < 0 || y < 0 || x >= E.C.WS || y >= E.C.WS) continue;
      const g = G.W.regions[y * E.C.WS + x];
      if (g && g.settlement < 0 && g.biome !== 'ocean' && g.biome !== 'sea' && g.biome !== 'lake') return { key: 'o:' + x + ':' + y, name: g.name || 'дикие земли' };
    }
    return null;
  };

  // ---------- подстановки ----------
  Docs.fill = function (s, c) {
    s = String(s);
    s = s.replace(/\$A([gda])\b/g, (_, k) => (c.Ac && c.Ac[k]) || c.A || '').replace(/\$R([gda])\b/g, (_, k) => (c.Rc && c.Rc[k]) || c.R || '').replace(/\$Af\b/g, c.Af || '').replace(/\$A\b/g, c.A || '').replace(/\$Rf\b/g, c.Rf || '').replace(/\$R\b/g, c.R || '')
      .replace(/\$rtown\b/g, c.rtown || 'дальнем городе').replace(/\$town\b/g, c.town || 'нашем городке').replace(/\$sum\b/g, c.sum || 10)
      .replace(/\$place\b/g, c.place || 'старого места').replace(/\$hour\b/g, c.hour || 'полночь').replace(/\$dish\b/g, c.dish || 'похлёбка').replace(/\$ingr\b/g, c.ingr || 'что есть');
    s = s.replace(/<([^|<>]*)\|([^<>]*)>/g, (_, a, b) => (c.rsex === 'f' ? b : a));
    return Gm.fmt(s, { sex: c.asex || 'm' });
  };
  const ctxOf = (a, r) => {
    const A = a != null ? Gm.npc(a) : null, R = r != null ? Gm.npc(r) : null;
    return {
      Ac: a != null ? { g: nmC(a, 'gen'), d: nmC(a, 'dat'), a: nmC(a, 'acc') } : null, Rc: r != null ? { g: nmC(r, 'gen'), d: nmC(r, 'dat'), a: nmC(r, 'acc') } : null,
      A: a != null ? nm(a) : 'Неизвестный', Af: A ? A.first : 'аноним', asex: A ? A.sex : 'm',
      R: r != null ? nm(r) : 'тебе', Rf: R ? R.first : 'друг', rsex: R ? R.sex : 'm',
      town: A ? settName(A.sett) : 'нашем городке', rtown: R ? settName(R.sett) : 'дальнем городе',
    };
  };
  // слова задом наперёд — тайнопись
  const scramble = (s) => s.split(' ').map((w) => w.split('').reverse().join('')).join(' ');

  // ---------- создание ----------
  Docs.make = function (kind, o) {
    o = o || {};
    const s = S();
    let it = null;
    if (kind === 'letter') {
      const sa = o.asid != null ? o.asid : (here() != null ? here() : Docs.settNear(-1));
      if (sa == null) return Docs.make('note');
      const a = o.a != null ? o.a : Docs.npcIn(sa);
      const sr = o.rsid != null ? o.rsid : (rnd() < 0.7 ? Docs.settNear(sa) : sa);
      let r = o.r != null ? o.r : (sr != null ? Docs.npcIn(sr) : null);
      if (a == null || r == null || r === a) return Docs.make('note');
      const sub = o.sub || pick(Object.keys(DC.body));
      const c = ctxOf(a, r); c.sum = 5 + Math.floor(rnd() * 40);
      const text = [Docs.fill(pick(DC.open[sub]), c), Docs.fill(pick(DC.body[sub]), c), Docs.fill(pick(DC.close[sub]), c)].join('\n\n');
      it = Items.make('doc_letter');
      it.n = 'Письмо для ' + nmC(r, 'gen') + ' (' + settName(Gm.npc(r).sett) + ')';
      it.doc = { k: 'letter', sub, a, r, sealed: 1, money: rnd() < 0.18 ? 3 + Math.floor(rnd() * 12) : 0, from: o.from || null };
      it.text = text;
    } else if (kind === 'bill') {
      const sa = here() != null ? here() : Docs.settNear(-1);
      if (sa == null) return Docs.make('note');
      const a = Docs.npcIn(sa), sr = rnd() < 0.6 ? sa : Docs.settNear(sa), r = sr != null ? Docs.npcIn(sr) : null;
      if (a == null || r == null || a === r) return Docs.make('note');
      const c = ctxOf(a, r); c.sum = 8 + Math.floor(rnd() * 45);
      it = Items.make('doc_bill');
      it.n = 'Расписка: ' + nm(r) + ' должн' + (sexOf(r) === 'f' ? 'а' : 'ен') + ' ' + c.sum;
      it.doc = { k: 'bill', a, r, sum: c.sum };
      it.text = Docs.fill(pick(DC.bill), c);
    } else if (kind === 'poster') {
      const sid = here() != null ? here() : Docs.settNear(-1);
      const p = o.p || pick(DC.poster);
      const a = sid != null ? Docs.npcIn(sid) : null;
      if ((p.k === 'cat' || p.k === 'goat' || p.k === 'lost') && a == null) return Docs.make('note');
      const c = ctxOf(a, null); c.town = sid != null ? settName(sid) : 'городе'; c.sum = 8 + Math.floor(rnd() * 15);
      it = Items.make('doc_poster');
      it.n = { cat: 'Объявление: пропал кот', goat: 'Объявление: ушла коза', wanted: 'Объявление: розыск', job: 'Объявление: работа', fair: 'Объявление: ярмарка', warn: 'Объявление: осторожно!', lost: 'Объявление: потеряно кольцо' }[p.k] || 'Объявление';
      it.doc = { k: 'poster', p: p.k, a, sid, sum: c.sum };
      it.text = Docs.fill(p.t, c);
    } else if (kind === 'recipe') {
      const CK = E.Cook;
      const pool = CK && CK.COMBO ? CK.COMBO.filter((x) => x.n && !x.bad && x.all.every((el) => el[0] === '#' || el === 'water' || D.items[el])) : [];
      if (!pool.length) return Docs.make('note');
      const cb = pick(pool);
      const ingr = cb.all.map((el) => DC.tagName[el] || (D.items[el] ? D.items[el].n.toLowerCase() : el)).join(', ') + (cb.oven ? ' — и в печь' : '');
      const c = { dish: cb.n.toLowerCase(), ingr, town: pick(['Три пескаря', 'Сытый гусь', 'У старого моста', 'Кривая подкова', 'Медовый ковш']) };
      it = Items.make('doc_recipe');
      it.n = 'Рецепт: ' + cb.n.toLowerCase();
      it.doc = { k: 'recipe', dish: cb.n };
      it.text = Docs.fill(pick(DC.recipeIntro), c);
    } else if (kind === 'cipher' || kind === 'cache' || kind === 'meet') {
      const sid = here() != null && rnd() < 0.6 ? here() : Docs.settNear(-1);
      if (sid == null) return Docs.make('note');
      const wild = kind !== 'meet' && rnd() < 0.35 ? wildNear(sid) : null;
      const pl = wild ? pick(DC.cachePlaces.wild) : pick(DC.cachePlaces.town);
      const place = pl[1] + (wild ? ' в землях «' + wild.name + '», что у ' + settName(sid) : ' в ' + settName(sid));
      const a = Docs.npcIn(sid);
      const c = ctxOf(a, null); c.place = place; c.town = settName(sid); c.rsex = rnd() < 0.5 ? 'f' : 'm';
      const target = { sid: wild ? null : sid, key: wild ? wild.key : null, tile: pl[0], tname: pl[1], place };
      if (kind === 'meet') {
        const mt = pick(DC.meet);
        it = Items.make('doc_note');
        it.n = 'Записка о встрече в полночь';
        it.doc = Object.assign({ k: 'meet', mk: mt.k, a }, target);
        it.text = Docs.fill(mt.t, c);
      } else if (kind === 'cache') {
        it = Items.make('doc_note');
        it.n = 'Записка про тайник';
        it.doc = Object.assign({ k: 'cache' }, target);
        it.text = Docs.fill(pick(DC.cache), c);
      } else {
        it = Items.make('doc_cipher');
        it.n = 'Лист тайнописи';
        const plain = Docs.fill(pick(DC.cipher), c);
        it.doc = Object.assign({ k: 'cipher', plain }, target);
        it.text = scramble(plain);
      }
    } else if (kind === 'page') {
      const open = DC.series.filter((sr) => !(s.series[sr.id] && s.series[sr.id].done));
      if (!open.length) return Docs.make('note');
      const sr = o.sr ? DC.series.find((x) => x.id === o.sr) : pick(open);
      const st = Docs.seriesState(sr);
      if (!st) return Docs.make('note');
      const missing = [0, 1, 2, 3, 4].filter((i) => !st.got.includes(i) && !st.out.includes(i));
      const idx = missing.length ? pick(missing) : Math.floor(rnd() * 5);
      if (!st.out.includes(idx)) st.out.push(idx);
      it = Items.make('doc_page');
      it.n = sr.n + ', стр. ' + (idx + 1);
      it.doc = { k: 'page', sr: sr.id, i: idx };
      it.text = Docs.fill(sr.pages[idx], { town: settName(st.sid) });
    } else {
      it = Items.make('doc_note');
      const t = pick(DC.notes);
      it.n = 'Записка';
      it.doc = { k: 'note' };
      it.text = t;
    }
    return it;
  };
  // у каждой серии дневников — своё поселение в этом мире (одно на всю игру)
  Docs.seriesState = function (sr) {
    const s = S();
    let st = s.series[sr.id];
    if (!st) {
      const sid = Docs.settNear(-1);
      if (sid == null) return null;
      st = s.series[sr.id] = { sid, got: [], out: [], done: 0 };
    }
    return st;
  };
  // что найдётся в этот раз
  Docs.random = function (where) {
    const w = [['letter', 26], ['note', 24], ['bill', 7], ['poster', 6], ['recipe', 9], ['cipher', 3], ['cache', 4], ['meet', 4], ['page', where === 'dun' ? 26 : 8]];
    let tw = 0; for (const x of w) tw += x[1];
    let r = rnd() * tw;
    for (const [k, v] of w) { r -= v; if (r <= 0) return Docs.make(k); }
    return Docs.make('note');
  };
  Docs.give = function (it, how) {
    if (!it) return;
    G.P.inv.push(it);
    cnt('found');
    Gm.msg((how || 'Ты находишь бумагу') + ': ' + Items.name(it).toLowerCase() + '.', '#e0d4a8');
  };

  // ---------- чтение ----------
  const read0 = Gm.read;
  Gm.read = function (it) {
    if (!it || !D.items[it.b] || !D.items[it.b].doc) return read0.apply(this, arguments);
    if (!it.doc || !it.text) { const nu = Docs.make(it.b === 'doc_letter' ? 'letter' : 'note'); if (nu) { it.doc = nu.doc; it.text = nu.text; it.n = nu.n; } }
    const d = it.doc;
    if (d.k === 'letter' && d.sealed) {
      E.UI.confirm('Письмо запечатано. Сломать печать и прочитать чужое письмо?', () => { d.sealed = 0; d.opened = 1; cnt('peeked_letters'); Docs.read(it); });
      return;
    }
    Docs.read(it);
  };
  Docs.read = function (it) {
    const d = it.doc, s = S();
    const first = !it.read;
    it.read = 1;
    if (first) { cnt('read'); Gm.xp(4); }
    let title = Items.name(it), text = it.text;
    const after = [];
    if (d.k === 'letter') {
      if (d.money && !d.took) after.push('В письмо вложено ' + d.money + ' ' + U.plural(d.money, 'монета', 'монеты', 'монет') + '.');
      after.push(Gm.nalive(d.r) ? 'Адресат: ' + nm(d.r) + ', ' + settName(Gm.npc(d.r).sett) + '.' : 'Адресата уже нет в живых. Письмо опоздало.');
    } else if (d.k === 'bill') {
      after.push(Gm.nalive(d.r) ? 'Должник жив: ' + nm(d.r) + ', ' + settName(Gm.npc(d.r).sett) + '. Расписку можно предъявить.' : 'Должника уже нет в живых.');
    } else if (d.k === 'poster' && first && ['cat', 'goat', 'lost'].includes(d.p) && d.a != null) {
      s.quests.push({ k: d.p, sid: d.sid, owner: d.a, sum: d.sum, st: 0, day: day() });
      after.push('Ты запоминаешь: ' + settName(d.sid) + ', спросить ' + nmC(d.a, 'acc') + '.');
    } else if (d.k === 'recipe') {
      if (!s.rec[d.dish]) { s.rec[d.dish] = 1; cnt('recipes'); after.push('Ты запоминаешь рецепт. Блюдо «' + d.dish + '» теперь будет выходить у тебя сытнее.'); }
      else after.push('Этот рецепт ты уже знаешь.');
    } else if (d.k === 'cipher') {
      if (d.solved) text = d.plain;
      else if (d.tryDay === day()) after.push('Сегодня буквы уже не складываются. Завтра, на свежую голову.');
      else {
        d.tryDay = day();
        const P = G.P, ch = 0.25 + (P.st.int || 5) * 0.06;
        if (rnd() < ch) { d.solved = 1; text = d.plain; cnt('ciphers'); Gm.xp(25); after.push('Ты разгадал[|а]: слова написаны задом наперёд! Теперь ясно, о чём речь.'); Docs.addCache(d, 'cipher'); }
        else after.push('Ты бьёшься над буквами, но смысл ускользает. Попробуй завтра.');
      }
    } else if (d.k === 'cache' && first) {
      Docs.addCache(d, 'note'); after.push('Похоже, тайник правда есть: ' + d.place + '.');
    } else if (d.k === 'meet' && first) {
      s.meets.push({ sid: d.sid, tile: d.tile, tname: d.tname, mk: d.mk, a: d.a, until: day() + 4 + Math.floor(rnd() * 4), done: 0 });
      after.push('Встреча — в полночь, ' + d.place + '. Записка свежая: дня три-пять ещё в силе.');
    } else if (d.k === 'page') {
      const sr = DC.series.find((x) => x.id === d.sr), st = sr && Docs.seriesState(sr);
      if (st && !st.got.includes(d.i)) {
        st.got.push(d.i); cnt('pages');
        if (st.got.length >= 5 && !st.done) {
          st.done = 1;
          const wild = sr.where === 'wild' ? wildNear(st.sid) : null;
          const c = { sid: wild ? null : st.sid, key: wild ? wild.key : null, tile: sr.place[0], tname: sr.place[1], place: sr.place[1] + (wild ? ' в землях «' + wild.name + '», что у ' + settName(st.sid) : ' в ' + settName(st.sid)), series: sr.id };
          Docs.addCache(c, 'series');
          after.push('Это последняя страница! Ты раскладываешь все пять по порядку — и понимаешь, где искать: ' + c.place + '.');
          cnt('series_done');
          Gm.note && Gm.note('Собран «' + sr.n + '». Искать: ' + c.place + '.', 'life');
        } else after.push('Страниц «' + sr.n + '»: ' + st.got.length + ' из 5.');
      }
    }
    // деньги в письме: взять себе — легко; объясняться потом с адресатом — нет
    const then = d.k === 'letter' && d.money && !d.took ? () => E.UI.confirm('Забрать ' + d.money + ' ' + U.plural(d.money, 'монету', 'монеты', 'монет') + ' из чужого письма?', () => { d.took = 1; Gm.give('gold', d.money); cnt('stole_letter_money'); }) : null;
    E.UI.popup(title, text + (after.length ? '\n\n— ' + after.map((x) => Gm.fmt(x)).join('\n— ') : ''), then ? { then } : undefined);
    Gm.endTurn(3);
  };

  // ---------- тайники ----------
  Docs.addCache = function (d, src) {
    const s = S();
    if (s.caches.some((c) => c.place === d.place && !c.done)) return;
    s.caches.push({ sid: d.sid, key: d.key, tile: d.tile, tname: d.tname, place: d.place, src, series: d.series || null, done: 0, day: day() });
  };
  const cacheHere = (x, y) => {
    const m = G.map, s = S(), t = m.tiles[y * m.w + x];
    for (const c of s.caches) {
      if (c.done) continue;
      if (c.sid != null ? m.sett !== c.sid : m.key !== c.key) continue;
      if (T[c.tile] !== t) continue;
      return c;
    }
    return null;
  };
  Docs.openCache = function (c) {
    const P = G.P, L = E.Life ? E.Life.mk({}) : null;
    c.done = 1; cnt('caches');
    const got = [];
    const sr = c.series ? DC.series.find((x) => x.id === c.series) : null;
    if (sr) {
      const r = sr.reward;
      for (const b of r.items || []) if (D.items[b]) { Gm.give(b, 1, true); got.push(D.items[b].n); }
      if (r.gold) { Gm.give('gold', r.gold, true); got.push(r.gold + ' монет'); }
      if (r.curio && E.Life) { const b = E.Life.curio(r.curio); if (b) { Gm.give(b, 1, true); got.push(D.items[b] ? D.items[b].n : b); } }
      if (r.fx && D.effects[r.fx[0]]) Gm.fx(r.fx[0], r.fx[1]);
      if (r.xp) Gm.xp(r.xp);
      if (r.rep && L) L.rep(r.rep);
      if (r.book) { const bk = Items.make('book', { n: '«' + r.book + '»', title: r.book, text: 'Тетрадь стихов, переписанных набело. На первой странице: «Марфе. И тебе, кто нашёл». Стихи смешные, неуклюжие и такие искренние, что щиплет в носу.' }); P.inv.push(bk); got.push('тетрадь «' + r.book + '»'); }
      E.UI.popup(sr.n, 'Ты находишь то, о чём писал автор дневника. ' + (got.length ? 'Внутри: ' + got.join(', ') + '.' : '') + '\n\nИстория дописана — тобой.');
      if (E.Life) E.Life.cnt('secrets');
      return;
    }
    const g = 12 + Math.floor(rnd() * 45);
    Gm.give('gold', g, true); got.push(g + ' монет');
    if (E.Life && rnd() < 0.7) { const b = E.Life.curio(rnd() < 0.3 ? 'rare' : 'lost'); if (b && D.items[b]) { Gm.give(b, 1, true); got.push(D.items[b].n); } }
    if (rnd() < 0.25) { const it = Docs.make(rnd() < 0.5 ? 'page' : 'letter'); if (it) { P.inv.push(it); got.push(Items.name(it).toLowerCase()); } }
    E.UI.popup('Тайник', 'У ' + c.tname + ' ты шаришь там, где сказано, — и пальцы натыкаются на свёрток. ' + got.join(', ') + '. Кто-то спрятал — ты наш[ёл|ла].'.replace('[ёл|ла]', G.P.sex === 'f' ? 'ла' : 'ёл'));
    if (E.Life) E.Life.cnt('secrets');
  };
  // на карте нет такого места? записка, видно, про другое (так честнее, чем тайник, до которого не добраться)
  const fixCaches = function () {
    const m = G.map, s = S();
    if (!m) return;
    for (const c of s.caches) {
      if (c.done || c.checked === m.key) continue;
      if (c.sid != null ? m.sett !== c.sid : m.key !== c.key) continue;
      c.checked = m.key;
      const has = (k) => { const id = T[k]; if (id == null) return false; for (let i = 0; i < m.tiles.length; i++) if (m.tiles[i] === id) return true; return false; };
      if (has(c.tile)) continue;
      const list = c.sid != null ? DC.cachePlaces.town : DC.cachePlaces.wild;
      // запасные приметы — то, что есть почти на любой карте (иначе тайник был бы недостижим)
      const FB = [['TREE', 'старого дерева'], ['PINE', 'одинокой сосны'], ['STONES', 'груды камней'], ['ICEROCK', 'ледяной глыбы'], ['HILL', 'холма'], ['MUSHROOM', 'грибного круга'], ['BUSH', 'куста'], ['SAPLING', 'молодого деревца'], ['DRIFT', 'большого сугроба'], ['STALL', 'прилавка'], ['DOOR', 'двери']];
      const alt = list.find((p) => has(p[0])) || DC.cachePlaces.town.concat(DC.cachePlaces.wild).find((p) => has(p[0])) || FB.find((p) => has(p[0]));
      if (alt) { Gm.msg('Ты сверяешься с запиской: «у ' + c.tname + '». Такого здесь нет… но, похоже, писавший имел в виду место у ' + alt[1] + '.', '#d8c890'); c.tile = alt[0]; c.tname = alt[1]; }
    }
  };
  const lm0 = Gm.loadMap;
  Gm.loadMap = function () { const r = lm0.apply(this, arguments); try { fixCaches(); } catch (e) { console.warn('docs caches', e); } return r; };

  // ---------- рецепты: блюдо по записанному рецепту сытнее ----------
  if (E.Cook && E.Cook.make) {
    const mk0 = E.Cook.make;
    E.Cook.make = function () {
      const r = mk0.apply(this, arguments);
      try { if (r && r.name && S().rec[r.name]) { r.food *= 1.2; r.hp *= 1.2; r.rec = 1; } } catch (e) { /* без мира */ }
      return r;
    };
  }

  // ---------- полночные встречи ----------
  Docs.meetCheck = function () {
    const m = G.map, P = G.P, s = S();
    if (!m || m.sett < 0) return false;
    const h = Math.floor(G.S.time / 60) % 24;
    if (h !== 23 && h !== 0) return false;
    for (const mt of s.meets) {
      if (mt.done || mt.sid !== m.sett || day() > mt.until) continue;
      const id = T[mt.tile];
      let near = false;
      for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) { const x = P.x + dx, y = P.y + dy; if (x >= 0 && y >= 0 && x < m.w && y < m.h && m.tiles[y * m.w + x] === id) { near = true; break; } }
      if (!near) continue;
      mt.done = 1; cnt('meets');
      E.Life.show(Docs.meetEvent(mt));
      return true;
    }
    return false;
  };
  Docs.meetEvent = function (mt) {
    const a = mt.a, an = a != null ? nm(a) : 'кто-то', who = a != null ? Gm.npc(a) : { sex: 'm', first: 'незнакомец', look: 'незнакомец' };
    const F = (x) => Gm.fmt(x, who);
    if (mt.mk === 'lovers') return { id: 'meet_lovers', title: 'Полночь у ' + mt.tname, text: F('Шаги. Из темноты выходит ' + an + ' — оглядывается, теребит платок. Вскоре появляется вторая тень. Они бросаются друг к другу. Записка была {его|её}.'),
      opts: [
        { t: 'Тихо уйти — не твоё дело', f: (L) => { L.xp(10); L.fx('calm', 120); return 'Ты уходишь, не скрипнув ни веткой. За спиной — шёпот и смех. Пусть у них всё будет хорошо.'; } },
        { t: 'Посторожить, чтобы им никто не помешал', f: (L) => { E.Life.goodDeed(); if (a != null) { L.op(a, 10); L.mem(a, 'стерег[|ла] нашу встречу у ' + mt.tname, 1); } if (E.Nb) E.Nb.bump(a, null, 'love', 2); return 'Ты стоишь на углу, пока луна не уходит за крышу. Раз мимо идёт ночной сторож — ты заговариваешь его про погоду. Влюблённые, уходя, кивают тебе. Тайна теперь общая.'; } },
        { t: 'Шантажировать: «Отец узнает»', f: (L) => { L.gold(6 + Math.floor(rnd() * 10)); L.rep(-2); if (a != null) { L.op(a, -25); L.mem(a, 'вымогал[|а] деньги за молчание', -1); } L.later(6, 'meet_blackmail_back', { s: who }); return F('{Он|Она} бледнеет и отдаёт тебе всё, что есть в кошеле. Глаза — как у загнанного зверька. Монеты жгут ладонь.'); } },
        { t: 'Выйти и поздороваться', f: (L) => F('Влюблённые шарахаются в разные стороны. ' + an + ', запинаясь, просит: «Только не говори никому…» Ты обещаешь. Неловко вышло.') },
      ] };
    if (mt.mk === 'smugglers') return { id: 'meet_smug', title: 'Полночь у ' + mt.tname, text: 'Двое в тёмных плащах выкатывают из темноты бочонки. Третий светит прикрытым фонарём. «Пароль?» — спрашивает он, глядя прямо на тебя.',
      opts: [
        { t: '«Сова летит на юг»', f: (L) => { if (L.chance(0.35 + L.stat('luck') * 0.03)) { L.give(pick(['wine', 'black_ale', 'salt', 'pepper', 'cinnamon'].filter((b) => D.items[b])), 2); return 'Пауза. Потом смешок: «Новенький? Ладно». Тебе суют пару свёртков «на пробу». Бесплатно. Ты не знаешь, что сказал[|а] — но сработало.'; } L.mon('bandit'); return '«Не тот пароль». Нож блестит в свете фонаря.'; } },
        { t: 'Привести стражу', f: (L) => { L.rep(4); L.give('gold', 15); L.later(10, 'meet_smug_revenge'); return 'Ты возвращаешься со стражей. Бочонки — в казну, двое — в подвал, третий ушёл. Староста жмёт руку и платит. Ушедший, говорят, злопамятен.'; } },
        { t: 'Притвориться пьяным и уйти', f: () => 'Ты затягиваешь песню и, шатаясь, уходишь. Тебя провожают взглядами, но не трогают. Пьяный — не свидетель.' },
      ] };
    if (mt.mk === 'spy') return { id: 'meet_spy', title: 'Полночь у ' + mt.tname, text: 'Человек в капюшоне ждёт, прислонившись к стене. «Принёс[|ла]?» Он принимает тебя за другого.',
      opts: [
        { t: 'Отдать ему сложенный лист из сумки', if: () => G.P.inv.some((i) => D.items[i.b] && D.items[i.b].doc), f: (L) => { const i = G.P.inv.findIndex((x) => D.items[x.b] && D.items[x.b].doc); G.P.inv.splice(i, 1); L.give('gold', 30); L.later(5, 'meet_spy_angry'); return 'Он, не глядя, суёт тебе кошель и исчезает. Тридцать монет. Когда он прочтёт, что купил, — будет очень недоволен.'; } },
        { t: '«Ты ошибся»', f: () => 'Капюшон дёргается. «Ошибся… Ты меня не видел[|а]». И он растворяется в темноте так быстро, что ты сомневаешься, был ли он.' },
        { t: 'Схватить его', f: (L) => { if (L.chance(0.3 + L.stat('dex') * 0.03)) { L.give('foreign_bill'); L.rep(3); L.xp(30); return 'Ты прыгаешь — и вместе вы катитесь по земле. Он вырывается, но в твоей руке остаётся его сумка: векселя, печати, чужие тайны.'; } L.hurt(5); return 'Короткий удар под рёбра — и капюшон уже на крыше. Профессионал.'; } },
      ] };
    return { id: 'meet_witch', title: 'Полночь у ' + mt.tname, text: 'У ' + mt.tname + ' сидит старуха с лучиной. Пламя не дрожит, хотя дует ветер. «Пришл[ел|а]. С пустыми руками? Хорошо. Садись».'.replace('[ел|а]', G.P.sex === 'f' ? 'а' : 'ел'),
      opts: [
        { t: 'Узнать судьбу', f: (L) => { L.fx('luckbuff', 1440); const P = G.P; const k = (P.c.kills || 0); return k > 30 ? '«За тобой тянется длинная тень. Много их было. Остановишься — тень станет короче. Не остановишься — она станет тобой». Лучина гаснет.' : (P.c.gifts || 0) > 5 ? '«Ты много отдаёшь. Мир это помнит. Скоро тебе вернут — не там, где ждёшь». Она улыбается беззубым ртом.' : '«Судьба твоя ещё не написана. Пиши разборчиво». Лучина гаснет, а старухи уже нет.'; } },
        { t: 'Спросить о любви', f: (L) => { L.fx('joy', 600); return '«Любовь? Она ходит рядом, а ты смотришь под ноги. Подними глаза в первый тёплый день». Ты не знаешь, что это значит. Но запомнишь.'; } },
        { t: 'Отдать каплю крови за силу', f: (L) => { L.hurt(4, 'misc'); G.P.base.con = (G.P.base.con || 5) + 1; Gm.calc(); return 'Иголка, капля, шёпот. Тебя бросает в жар. Наутро ты чувствуешь себя крепче. Стойкость +1. Старуху больше никто не видел.'; } },
        { t: 'Уйти, не садясь', f: () => '«Боишься — правильно делаешь», — хихикает она тебе вслед.' },
      ] };
  };
  // продолжения встреч
  const CH = D.life.chains;
  CH.meet_blackmail_back = { id: 'meet_blackmail_back', at: 'town', title: 'Ответ', text: 'Тебя ждут у ворот двое крепких парней. «Это ты деньги с влюблённых трясёшь?»', opts: [{ t: 'Драться', f: (L) => { L.mon('bandit'); L.mon('bandit'); return 'Разговор окончен.'; } }, { t: 'Вернуть деньги вдвойне (20)', if: (L) => L.money() >= 20, f: (L) => { L.gold(-20); return 'Ты отдаёшь. Парни переглядываются: «Ну… ладно». Уходят. Стыд остаётся.'; } }] };
  CH.meet_smug_revenge = { id: 'meet_smug_revenge', at: 'town|road', title: 'Тот, кто ушёл', text: 'Из-за угла выходит человек с фонарём — тот самый, что ушёл от стражи. «Помнишь меня?»', opts: [{ t: 'Драться', f: (L) => { L.mon('bandit'); return 'Он не один.'; } }, { t: 'Предложить мир (15 монет)', if: (L) => L.money() >= 15, f: (L) => { L.gold(-15); return '«Деньги — это разговор». Он прячет кошель и уходит. Надолго ли?'; } }] };
  CH.meet_spy_angry = { id: 'meet_spy_angry', at: 'any', title: 'Покупатель', text: 'Тот человек в капюшоне — снова здесь. В руке — твоя «бумага». «Ты продал[|а] мне список покупок».', opts: [{ t: 'Извиниться и вернуть 30', if: (L) => L.money() >= 30, f: (L) => { L.gold(-30); return '«Умно. Глупо, но умно», — говорит он и исчезает. Кажется, ты ему даже понравил[ся|ась].'; } }, { t: 'Рассмеяться', f: (L) => { L.hurt(6); return 'Он не смеётся. Он бьёт. Быстро и точно.'; } }] };

  // ---------- поиски по объявлениям ----------
  Docs.questFind = function (kind) {
    const m = G.map, s = S();
    if (!m || m.sett < 0) return false;
    const q = s.quests.find((x) => x.st === 0 && x.sid === m.sett && (kind === 'any' || x.k === kind));
    if (!q) return false;
    if (rnd() > 0.35) return false;
    q.st = 1;
    const txt = { cat: 'Из темноты на тебя смотрят два жёлтых глаза. Рыжий кот с драным ухом! Это же Барин из объявления. Он позволяет взять себя на руки — с видом «так и быть».', goat: 'Из-за угла доносится наглое «ме-е-е». Белая коза с кривыми рогами жуёт чьи-то штаны на верёвке. Зорька!', lost: 'Что-то блеснуло в щели. Серебряное колечко с царапиной — то самое, из объявления.' }[q.k];
    Gm.msg(txt, '#ffe0a0');
    if (q.k === 'lost') Gm.give('ring', 1, true);
    return true;
  };

  // ---------- разговоры: письма, расписки, находки, поручения ----------
  const Dlg = E.Dlg;
  const opt0 = Dlg.options;
  Dlg.options = function (e) {
    const opts = opt0.apply(this, arguments);
    const id = e.npc;
    if (id == null || e.asleep || e.ghost || e.ghostShop != null) return opts;
    const P = G.P, s = S(), add = [];
    try {
      for (const it of P.inv) {
        const d = it.doc;
        if (!d) continue;
        if (d.k === 'letter' && d.r === id) add.push({ t: 'Отдать письмо от ' + nmC(d.a, 'gen'), story: 1, c: '#f0d890', f: () => Docs.deliver(e, it) });
        if (d.k === 'bill' && d.r === id) add.push({ t: 'Предъявить расписку на ' + d.sum + ' монет', story: 1, c: '#e0b080', sub: () => Docs.billOpts(e, it) });
        if (d.k === 'bill' && d.a === id && Gm.nalive(d.r)) add.push({ t: 'Вернуть {ему|ей} расписку на ' + nmC(d.r, 'acc'), story: 1, c: '#c0d890', f: () => { P.inv.splice(P.inv.indexOf(it), 1); const g = Math.max(2, Math.round(d.sum / 4)); Gm.give('gold', g); Gm.op(id, 12); cnt('bills'); return { say: Gm.fmt('Моя расписка! Я уж думал{|а}, пропала. Держи, за честность — ' + g + ' монет. Теперь-то я с ' + U.nameCase(Gm.npc(d.r).first, sexOf(d.r), 'ins') + ' поговорю.', Gm.npc(id)) }; } });
      }
      for (const q of s.quests) {
        if (q.owner !== id || q.st !== 1) continue;
        const what = { cat: 'кота', goat: 'козу', lost: 'кольцо' }[q.k];
        add.push({ t: 'Вернуть ' + what + ' из объявления', story: 1, c: '#f0d890', f: () => Docs.questReturn(e, q, true) });
        if (q.k === 'cat') add.push({ t: 'Сказать, что кота не [нашёл|нашла] (оставить себе)', story: 1, c: '#a09080', f: () => Docs.questReturn(e, q, false) });
      }
      // поручение: «отнеси письмо» (раз в несколько дней у каждого)
      const ak = s.asked[id];
      if (!e.guard && (ak == null || day() - ak >= 8) && E.Sim.job(id) !== 'child') add.push({ t: 'Не нужно ли что-нибудь передать?', c: '#c8d8b0', f: () => Docs.courier(e) });
    } catch (er) { console.warn('docs dlg', er); }
    if (!add.length) return opts;
    const k = Math.max(0, opts.findIndex((o) => /^Поговорить$/.test(o.t)));
    opts.splice(k, 0, ...add.map((o) => Object.assign(o, { t: Gm.fmt(o.t, Gm.npc(id)) })));
    return opts;
  };
  Docs.courier = function (e) {
    const id = e.npc, s = S(), n = Gm.npc(id);
    s.asked[id] = day();
    if (rnd() > 0.45) return { say: Gm.fmt(pick(['Нет, спасибо. Мне писать некому. Да и не умею я, честно говоря.', 'Передать? Разве что привет. Всем. Особенно тем, кто мне должен.', 'Сейчас нет. Загляни потом — может, напишу кому.']), n) };
    const sr = Docs.settNear(n.sett);
    const it = Docs.make('letter', { a: id, asid: n.sett, rsid: sr, from: id, sub: pick(['love', 'family', 'family', 'sorry', 'trade', 'invite', 'gossip', 'debt']) });
    if (!it || it.doc.k !== 'letter') return { say: 'Хотел{|а} было написать — да передумал{|а}.' };
    it.doc.money = 0;
    G.P.inv.push(it);
    const pay = 2 + Math.floor(rnd() * 5);
    Gm.give('gold', pay, true);
    return { say: Gm.fmt('Есть! Вот, письмо для ' + nmC(it.doc.r, 'gen') + ', в ' + settName(Gm.npc(it.doc.r).sett) + '. Держи ' + pay + ' монет за труды. Только не читай, ладно? Там… личное.', n), act: 'Ты получаешь письмо.' };
  };
  Docs.deliver = function (e, it) {
    const id = e.npc, d = it.doc, P = G.P, n = Gm.npc(id), s = S();
    P.inv.splice(P.inv.indexOf(it), 1);
    cnt('delivered');
    const out = [];
    const F = (x) => Gm.fmt(Docs.fill(x, Object.assign(ctxOf(d.a, id), { rsex: sexOf(d.a) })), n);
    // в ответе: {} — сам адресат, <> — автор письма
    const R = (x) => Gm.fmt(String(x).replace(/<([^|<>]*)\|([^<>]*)>/g, (_, a, b) => (sexOf(d.a) === 'f' ? b : a)), n);
    let op = 8;
    if (d.opened && rnd() < 0.55) { op -= 14; out.push(R('{Он|Она} вертит письмо: «Печать сломана… Ты читал[|а]?» Взгляд тяжёлый.')); }
    if (d.money && d.took) { op -= 18; out.push(R('«Тут написано — вложено ' + d.money + ' монет. Где они?» Ты молчишь. Это и есть ответ.')); }
    if (!out.length || op > 0) out.push(R(pick(DC.reply[d.sub] || DC.reply.family)));
    if (d.money && !d.took) { out.push(R('Из письма выпадают монеты. {Он|Она} протягивает тебе одну: «За честность»')); Gm.give('gold', 1, true); }
    if (!d.opened && !d.took) { const g = 2 + Math.floor(rnd() * 6); Gm.give('gold', g, true); op += 2; }
    Gm.op(id, op); Gm.xp(15);
    if (E.Life && E.Life.remember) E.Life.remember(id, op > 0 ? 'принес[|ла] письмо от ' + nmC(d.a, 'gen') : 'принес[|ла] вскрытое письмо', op > 0 ? 1 : -1);
    if (d.from != null && Gm.nalive(d.from)) Gm.op(d.from, op > 0 ? 6 : -6);
    // соседские отношения: письмо меняет их связь
    if (E.Nb && op > 0) { const k = { love: 'love', sorry: 'friend', threat: 'feud', debt: 'debt', invite: 'friend', family: 'friend' }[d.sub]; if (k) E.Nb.bump(d.a, id, k, k === 'feud' ? 2 : 1, 'письмо'); }
    // ответное письмо
    if (op > 0 && Gm.nalive(d.a) && rnd() < 0.35 && ['love', 'family', 'sorry', 'trade', 'invite', 'debt'].includes(d.sub)) {
      const back = Docs.make('letter', { a: id, asid: n.sett, r: d.a, rsid: Gm.npc(d.a).sett, sub: d.sub, from: id });
      if (back && back.doc.k === 'letter') { back.doc.money = 0; P.inv.push(back); out.push(R('«Погоди! Отнеси и мой ответ. <Он|Она> ждёт, я знаю»') ); }
    }
    return { say: out, act: op > 0 ? null : 'Отношение испорчено.' };
  };
  Docs.billOpts = function (e, it) {
    const id = e.npc, d = it.doc, n = Gm.npc(id), P = G.P;
    const done = (txt) => { P.inv.splice(P.inv.indexOf(it), 1); cnt('bills'); return txt; };
    return [
      { t: 'Потребовать долг', f: () => { const can = rnd() < 0.55 + (P.st.str || 5) * 0.02; if (can) { Gm.give('gold', d.sum); Gm.op(id, -15); if (E.Life) E.Life.remember(id, 'выбил[|а] из меня долг', -1); return { say: done(Gm.fmt('{Он|Она} долго смотрит на подпись, потом молча отсчитывает ' + d.sum + ' монет. «Подавись». Бумага — {его|её}.', n)) }; } const g = Math.floor(d.sum / 3); Gm.give('gold', g); Gm.op(id, -8); return { say: done(Gm.fmt('«Нет у меня столько!» {Он|Она} выворачивает карманы: ' + g + ' монет. Больше не вытрясешь.', n)) }; } },
      { t: 'Простить долг и порвать расписку', f: () => { Gm.op(id, 25); if (E.Life) { E.Life.goodDeed(); E.Life.remember(id, 'порвал[|а] мою расписку', 1); } cnt('forgiven'); return { say: done(Gm.fmt('Ты рвёшь бумагу на мелкие клочки. {Он|Она} не верит глазам. Потом обнимает тебя так, что хрустят рёбра. «Я этого не забуду. Никогда».', n)) }; } },
      { t: 'Продать расписку {ему|ей} за полцены', f: () => { const g = Math.ceil(d.sum / 2); if (rnd() < 0.7) { Gm.give('gold', g); Gm.op(id, 4); return { say: done(Gm.fmt('Пол-долга — и бумага у {него|неё}. {Он|Она} тут же суёт её в печь. «Выгодная сделка. Для нас обоих».', n)) }; } return { say: Gm.fmt('«Полцены? У меня и четверти нет». Расписка остаётся у тебя.', n) }; } },
    ].map((o) => Object.assign(o, { t: Gm.fmt(o.t, n) }));
  };
  Docs.questReturn = function (e, q, give) {
    const id = e.npc, n = Gm.npc(id);
    q.st = 2;
    if (!give) { cnt('kept_cat'); Gm.fx('joy', 1440); if (G.P.flags) G.P.flags.catFriend = 1; return { say: Gm.fmt('«Не наш{ёл|ла}?.. Ну что ж. Может, сам вернётся». {Он|Она} вздыхает. А рыжий кот в это время сидит у тебя за пазухой и мурлычет. Предатель. Твой предатель.', n) }; }
    Gm.give('gold', q.sum); Gm.op(id, 18); Gm.xp(20); cnt('returned');
    if (E.Life) E.Life.remember(id, { cat: 'вернул[|а] моего кота', goat: 'вернул[|а] мою козу', lost: 'вернул[|а] кольцо' }[q.k], 1);
    if (q.k === 'lost') Gm.take('ring', 1);
    return { say: Gm.fmt({ cat: '«Барин! Барин, негодник!» Кот снисходительно позволяет себя расцеловать. Тебе — ' + q.sum + ' монет и кружка молока «от Барина».', goat: '«Зорька!» Коза бодает хозя{ина|йку} в живот — от радости, наверное. Тебе — ' + q.sum + ' монет и кувшин молока.', lost: '{Он|Она} хватает кольцо и надевает трясущимися руками. «Жена… то есть… спасибо!» ' + q.sum + ' монет — и просьба никому не рассказывать.' }[q.k], n) };
  };

  // ---------- где бумаги находятся ----------
  const oc0 = Gm.openChest;
  Gm.openChest = function (i, x, y) {
    const c = G.map.chests[i];
    try { if (c && !c.opened && !c.mimic && !c.docRoll) { c.docRoll = 1; if (rnd() < (G.map.kind === 'dun' ? 0.3 : 0.18)) { const it = Docs.random(G.map.kind === 'dun' ? 'dun' : 'town'); if (it) { c.items.push(it); cnt('found'); } } } } catch (e) { console.warn('docs chest', e); }
    return oc0.apply(this, arguments);
  };
  if (E.Life) {
    const Life = E.Life;
    const sh0 = Life.shelf;
    if (sh0) Life.shelf = function (x, y) { const r = sh0.apply(this, arguments); try { if (rnd() < 0.12) Docs.give(Docs.random('town'), 'Из книги на полке выпадает бумага'); } catch (e) { /* */ } return r; };
    const tl0 = Life.tile;
    Life.tile = function (x, y) {
      const m = G.map, k = Object.keys(T).find((n) => T[n] === m.tiles[y * m.w + x]);
      // кот, коза, кольцо из объявлений — ищутся по бочкам, ящикам, мешкам того города
      if ((k === 'BARREL' || k === 'CRATE' || k === 'SACK' || k === 'CART' || k === 'WOODPILE') && Docs.questFind('any')) { Gm.endTurn(2); return true; }
      const r = tl0.apply(this, arguments);
      try {
        if (r && ['RUG', 'CRATE', 'TABLE', 'BONES', 'BARREL', 'HEDGE'].includes(k) && rnd() < 0.07) Docs.give(Docs.random(m.kind === 'dun' ? 'dun' : 'town'), 'Там же — сложенный листок');
        if (r && k === 'LAMPPOST' && m.sett >= 0) { const s = S(), key = m.key + ':' + (y * m.w + x); s.lp = s.lp || {}; if (s.lp[key] == null || day() - s.lp[key] > 15) { s.lp[key] = day(); if (rnd() < 0.45) Docs.give(Docs.make('poster'), 'На столбе приклеено объявление. Ты срываешь его'); } }
      } catch (e) { console.warn('docs tile', e); }
      return r;
    };
    const se0 = Life.search;
    if (se0) Life.search = function () { const r = se0.apply(this, arguments); try { if (rnd() < 0.08) Docs.give(Docs.random(G.map.kind === 'dun' ? 'dun' : 'town'), 'В щели между камнями — бумага'); } catch (e) { /* */ } return r; };
    // полночные встречи — каждый час
    const hr0 = Life.hour;
    Life.hour = function () {
      try { const UI = E.UI; if (G.P && !G.P.dead && UI.top() && UI.top().name === 'game' && !Life.danger() && Docs.meetCheck()) return; } catch (e) { console.warn('docs meet', e); }
      return hr0.apply(this, arguments);
    };
  }
  // тайник — при действии у нужной клетки (раньше всех: колодец не откроет меню воды)
  const ia0 = Gm.interactAt;
  Gm.interactAt = function (x, y) {
    try { const c = cacheHere(x, y); if (c) { Docs.openCache(c); Gm.endTurn(5); return true; } } catch (e) { console.warn('docs cache', e); }
    return ia0.apply(this, arguments);
  };
  const pu0 = Gm.plainUse;
  Gm.plainUse = function (x, y) { if (pu0.apply(this, arguments)) return true; try { return !!cacheHere(x, y); } catch (e) { return false; } };
})(window.EOF);
