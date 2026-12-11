'use strict';
// Мелочи жизни, часть вторая: живые разговоры (погода, шутки, советы, просьбы, кости, слухи),
// вкусы жителей и память о поступках, сценки между соседями и подслушанное,
// мебель и всякая всячина вокруг (лавки, бочки, статуи, фонтаны, ковры, валуны…),
// и «Досуг» (U): присесть, лечь в траву, напеть, покормить птиц, блинчики по воде, дневник, коллекции.
(function (E) {
  const D = E.D, G = E.G, Gm = E.Gm, U = E.U, T = E.T, TL = E.TL, Items = E.Items, Dlg = E.Dlg, UI = E.UI, Life = E.Life;
  const LD = D.life;
  const S = Life.S, cnt = Life.cnt;
  const rnd = () => Math.random();
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const day = () => Math.floor(G.S.time / 1440);
  const nm = (b) => (D.items[b] ? D.items[b].n : b);
  const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  const F = (s, n) => Gm.fmt(s, n);

  // =================== ВКУСЫ ЖИТЕЛЕЙ ===================
  const ALL_TAGS = ['sweet', 'sour', 'spicy', 'salty', 'booze', 'meat', 'fish', 'veg', 'dairy', 'grain', 'fancy', 'warm', 'nut', 'egg'];
  Life.tastes = function (id) {
    const job = E.Sim.job(id);
    const like = (LD.foodLikes[job] || ['grain']).slice();
    const h = U.hash(id * 7 + 3, 11);
    const extra = ALL_TAGS[h % ALL_TAGS.length];
    if (!like.includes(extra)) like.push(extra);
    let hate = ALL_TAGS[(h >> 4) % ALL_TAGS.length];
    if (like.includes(hate)) hate = ALL_TAGS[(ALL_TAGS.indexOf(hate) + 5) % ALL_TAGS.length];
    if (like.includes(hate)) hate = 'vile';
    const n = Gm.npc(id);
    if (n && (n.traits || []).includes('drunk') && !like.includes('booze')) like.push('booze');
    if (job === 'priest' || job === 'monk' || job === 'child') { const i = like.indexOf('booze'); if (i >= 0) like.splice(i, 1); hate = job === 'child' ? 'spicy' : 'booze'; }
    return { like, hate };
  };

  // =================== ПОДАРКИ ===================
  const gift0 = Dlg.gift;
  Dlg.gift = function (e, it) {
    const n = Gm.npc(e.npc), job = E.Sim.job(e.npc), L = Life.mk({ npc: n });
    const sp = LD.giftTo && LD.giftTo[it.b];
    if (sp) {
      const r = sp(Object.assign({ id: e.npc }, n), job, L, it);
      if (r) { Gm.removeItem(it); Gm.cnt('gifts'); Gm.gain('gift'); Gm.op(e.npc, 10); Life.remember(e.npc, 'подарил[|а] ' + lc(nm(it.b)), 0); Life.goodDeed(); Gm.say(n, r); cnt('special_gifts'); return; }
    }
    const b = D.items[it.b] || {};
    const tags = b.tags;
    if (job === 'beggar' || job === 'child') Life.goodDeed();
    if (b.t !== 'food' || !tags) return gift0.apply(this, arguments);
    const stale = b.spoilt || (b.perish && it.t0 && G.S.time - it.t0 > b.perish * 1440);
    const t = Life.tastes(e.npc);
    let d = 0, line;
    if (stale || tags.includes('vile') && t.hate === 'vile') { d = -15; line = pick(LD.giftVile); }
    else if (tags.includes(t.hate)) { d = -8; line = pick(LD.giftHate); }
    else if (tags.some((x) => t.like.includes(x))) { d = 14; line = pick(LD.giftLove); const s = S(); s.knownTaste = s.knownTaste || {}; s.knownTaste[e.npc] = 1; }
    else { line = pick(LD.giftMeh); }
    gift0.apply(this, arguments);
    if (d) Gm.op(e.npc, d);
    if (d > 0) Life.remember(e.npc, 'угостил[|а] меня ' + lc(b.n), 0);
    if (d < -10) Life.remember(e.npc, 'подсунул[|а] мне тухлятину', -5);
    Gm.say(n, line);
  };
  const gg0 = Dlg.giveGold;
  Dlg.giveGold = function (e) { const r = gg0.apply(this, arguments); if (E.Sim.job(e.npc) === 'beggar') { Life.goodDeed(); Life.remember(e.npc, 'подал[|а] мне монет', 0); } return r; };

  // =================== ПАМЯТЬ: ПРИВЕТСТВИЯ ===================
  const greet0 = Dlg.greet;
  Dlg.greet = function (e) {
    const id = e.npc;
    if (id != null && !e.asleep) {
      const mem = (S().mem[id] || []).filter((m) => G.S.time - m.t < 1440 * 60);
      if (mem.length && rnd() < 0.4) {
        const m = mem[mem.length - 1];
        const pool = m.v < 0 ? LD.memGreet.bad : LD.memGreet.good;
        return pick(pool).replace('$m', m.s);
      }
    }
    return greet0.apply(this, arguments);
  };

  // =================== НОВОЕ В РАЗГОВОРЕ ===================
  const opt0 = Dlg.options;
  Dlg.options = function (e) {
    const opts = opt0.apply(this, arguments);
    const id = e.npc;
    if (id == null || e.asleep || Gm.fxFlag('mute')) return opts;
    if (Gm.opinion(id) < -50 && !e.guard) return opts;
    const n = Gm.npc(id), job = E.Sim.job(id);
    const s = S();
    const add = [];
    const daily = (k) => { s.dly = s.dly || {}; const key = k + ':' + id; if (s.dly[key] === day()) return false; s.dly[key] = day(); return true; };
    add.push({ t: 'Поговорить о погоде', f: () => {
      const w = Gm.weather();
      const pr = pick(LD.weatherTalk[w] || LD.weatherTalk.clear);
      Gm.msg('Ты: «' + pr[0] + '»', '#b0b0c0');
      if (daily('wx')) Gm.op(id, 1);
      cnt('weather_talks');
      return pr[1];
    } });
    add.push({ t: 'Рассказать шутку', f: () => {
      const j = pick(LD.jokes);
      Gm.msg('Ты: «' + j + '»', '#b0b0c0');
      const tr = n.traits || [];
      let p = 0.55 + Gm.opinion(id) * 0.004 + (G.P.st.luck || 0) * 0.01;
      if (tr.includes('grim') || tr.includes('proud')) p -= 0.25;
      if (tr.includes('merry') || tr.includes('drunk') || job === 'bard' || job === 'child') p += 0.2;
      cnt('jokes');
      if (rnd() < p) { if (daily('joke')) Gm.op(id, 3); return pick(['*хохочет до слёз* Ой, не могу! Ещё одну!', '*фыркает в рукав* Ну ты даёшь.', 'Ха! Надо запомнить. Расскажу своим.', '*смеётся* Старая, но хорошая.']); }
      if (daily('jokebad')) Gm.op(id, -1);
      return pick(['…Не смешно.', 'Это шутка была? Я не понял{|а}.', '*вежливо улыбается* Ага. Да. Смешно.', 'Тебе бы к скоморохам. Чтоб они поучились, как не надо.']);
    } });
    add.push({ t: 'Спросить совета', f: () => {
      if (!daily('adv')) return 'Я тебе уже всё сказал{|а}. Голова не бездонная.';
      cnt('advice');
      return pick(LD.advice);
    } });
    // любимая еда
    if (Gm.opinion(id) >= 10 || (s.knownTaste && s.knownTaste[id])) add.push({ t: 'Что ты любишь поесть?', f: () => { const t = Life.tastes(id); s.knownTaste = s.knownTaste || {}; s.knownTaste[id] = 1; return 'Я-то? ' + U.cap(t.like.slice(0, 2).map((x) => LD.tagName[x]).join(' да ')) + '. А вот ' + (LD.tagName[t.hate] || 'странное') + ' — терпеть не могу.'; } });
    // просьба
    const rq = s.req[id];
    if (!rq) {
      if (!s.reqAsk || s.reqAsk[id] !== day()) add.push({ t: 'Может, тебе помочь чем?', f: () => {
        s.reqAsk = s.reqAsk || {}; s.reqAsk[id] = day();
        const pool = (LD.requests[job] || []).concat(rnd() < 0.3 ? LD.requests.any : []);
        if (!pool.length || rnd() < 0.25) return pick(['Да нет, спасибо. Справляюсь.', 'Помочь? Мне? Ну… нет. Но спасибо, что спросил[|а].', 'Ничего не надо. Разве что поговорить — а это мы уже.']);
        const r = pick(pool);
        if (r[0] !== 'water' && !D.items[r[0]]) return 'Да нет, ничего.';
        s.req[id] = { b: r[0], q: r[1], rw: r[3], t: G.S.time };
        Gm.note((n.first || 'Житель') + ' просит: ' + (r[0] === 'water' ? 'воды' : lc(nm(r[0]))) + (r[1] > 1 ? ' ×' + r[1] : '') + '.', 'life');
        return r[2];
      } });
    } else {
      const have = rq.b === 'water' ? G.P.inv.some((i) => i.cont && i.water) : Gm.count(rq.b) >= rq.q;
      add.push({ t: have ? 'Отдать, что просил{|а}: ' + (rq.b === 'water' ? 'воду' : lc(nm(rq.b))) + (rq.q > 1 ? ' ×' + rq.q : '') : '(Просьба: ' + (rq.b === 'water' ? 'вода' : lc(nm(rq.b))) + (rq.q > 1 ? ' ×' + rq.q : '') + ')', c: have ? '#c0e0a0' : '#8a8a9a', f: () => {
        if (!have) return 'Ну что, принёс[|ла]? Нет? Ничего, я подожду.';
        if (rq.b === 'water') { const c = G.P.inv.find((i) => i.cont && i.water); c.water = 0; } else Gm.take(rq.b, rq.q);
        delete s.req[id];
        Gm.op(id, 12); cnt('requests_done'); Life.goodDeed();
        Life.remember(id, 'выполнил[|а] мою просьбу', 0);
        return Life.reward(id, rq.rw);
      } });
    }
    // кости
    const inn = Life.where().inn;
    if ((Gm.has('dice') || Gm.has('cheat_dice') || inn) && G.P.gold >= 3 && job !== 'priest' && job !== 'monk' && job !== 'child') add.push({ t: 'Сыграть в кости (3 монеты)', f: () => Life.dice(e) });
    // слухи
    if (s.rum.length) add.push({ t: 'Рассказать слух', f: () => {
      const r = pick(s.rum);
      Gm.msg('Ты: «' + r + '»', '#b0b0c0');
      cnt('gossip');
      if (daily('gossip')) Gm.op(id, 2);
      return pick(['Да ты что! Вот это новость!', 'Слыхал{|а} уже. Но от тебя — интереснее.', 'Брешут, поди. Но я всем расскажу.', 'Ох… Только никому, что я знаю!']);
    } });
    // ухаживание по-простому: подмигнуть, спросить имя
    if (n.age >= 18 && n.age < 60 && job !== 'child' && Gm.opinion(id) > 15) add.push({ t: 'Сделать комплимент', f: () => {
      const tr = n.traits || [];
      if (!daily('compl')) return 'Ты сегодня уже говорил[|а] мне приятное. Не перехвали.';
      cnt('compliments');
      if (rnd() < 0.6 + (G.P.st.luck || 0) * 0.02 - (tr.includes('proud') ? 0.2 : 0)) { Gm.op(id, 4); return pick(['*краснеет* Да ну тебя…', 'Ох. Спасибо. Мне давно такого не говорили.', '*улыбается* Льстец[|льстица]. Но приятный.', 'Ещё скажи — и я поверю.']); }
      Gm.op(id, -1); return pick(['Это ты всем так говоришь?', 'Хм. Чего тебе надо?', '*закатывает глаза*']);
    } });
    const k = opts.findIndex((o) => /^Подарить/.test(o.t));
    opts.splice(k < 0 ? Math.max(0, opts.length - 1) : k, 0, ...add);
    return opts;
  };
  Life.reward = function (id, rw) {
    const L = Life.mk({});
    if (!rw) { Gm.give('gold', 5); return 'Спасибо! Вот, держи.'; }
    if (rw === '@secret') { const r = pick(LD.overheard.filter((x) => x[3])); if (r) { if (r[3].flag) L.flag(r[3].flag, 1); if (r[3].rumor) Life.addRumor(r[3].rumor); return 'Наклонись. *шёпотом* ' + (r[3].rumor || r[0]); } return '*шёпотом* У кузнеца в подвале живёт ёж. Его зовут Борис.'; }
    if (rw === '@bless') { Gm.fx('blessed', 1440); return 'Благослови тебя небо. Иди с миром.'; }
    if (rw === '@karma') { Gm.fx('luckbuff', 1440); return 'Добрая ты душа… Удача тебя не оставит. Я старый, я знаю.'; }
    if (rw === '@rumor') { const r = pick(LD.overheard.filter((x) => x[3])) || LD.overheard[0]; if (r[3]) { if (r[3].flag) L.flag(r[3].flag, 1); if (r[3].rumor) Life.addRumor(r[3].rumor); } return 'Ох, хорошо пошло! Слушай, что скажу: ' + ((r[3] && r[3].rumor) || r[0]); }
    if (rw === '@rep') { L.rep(3); return 'Спасибо. Я скажу ребятам, что ты свой человек.'; }
    if (rw === '@song') { G.P.flags.song = (G.P.flags.song || 0) + 1; L.rep(4); Gm.fx('joy', 1440); return 'Я сложу про тебя песню! Через неделю её будут петь во всех трактирах.'; }
    const mg = /^@gold(\d+)$/.exec(rw);
    if (mg) { Gm.give('gold', +mg[1]); return 'Спасибо! Держи — за труды.'; }
    if (D.items[rw]) { Gm.give(rw); return 'Спасибо тебе! Вот, возьми ' + lc(nm(rw)) + '.'; }
    Gm.give('gold', 5); return 'Спасибо!';
  };
  Life.dice = function (e) {
    const n = Gm.npc(e.npc), P = G.P;
    if (P.gold < 3) return 'Без денег в кости не играют.';
    const cheat = !!Gm.has('cheat_dice');
    const me = cheat ? 7 + Math.floor(rnd() * 6) : 2 + Math.floor(rnd() * 6) + Math.floor(rnd() * 6);
    const he = 2 + Math.floor(rnd() * 6) + Math.floor(rnd() * 6);
    cnt('dice_games');
    if (cheat && rnd() < 0.12) { P.gold -= 3; Gm.op(e.npc, -20); Life.remember(e.npc, 'жульничал[|а] со мной в кости', -5); return 'Стоп! *хватает тебя за руку* Кости-то с грузом! Жулик[|жульница]! Монеты — мне, и чтоб духу твоего тут не было!'; }
    Gm.msg('Ты выбрасываешь ' + me + ', ' + (n.first || 'соперник') + ' — ' + he + '.', '#c0c0a0');
    if (me > he) { Gm.give('gold', 3, true); Gm.msg('+3 монеты', '#e8c860'); return pick(['Тьфу! Везёт же некоторым.', 'Ладно, твоя взяла. Ещё кон?', '*ворчит* Кости у тебя заговорённые.']); }
    if (me < he) { P.gold -= 3; return pick(['Ха! Моя! Ещё сыграем?', 'Кости любят меня. Не обижайся.', '*сгребает монеты* Спасибо за угощение!']); }
    return 'Ничья. Перебрасываем? Да нет, на сегодня хватит.';
  };

  // =================== СЦЕНКИ И ПОДСЛУШАННОЕ ===================
  Life.overhear = function (w, force) {
    const P = G.P;
    const ns = w.npcs.filter((x) => x.npc != null);
    if (ns.length < 2) return false;
    const a = ns[Math.floor(rnd() * ns.length)];
    let b = ns[Math.floor(rnd() * ns.length)];
    for (let k = 0; k < 5 && b === a; k++) b = ns[Math.floor(rnd() * ns.length)];
    if (a === b) return false;
    const na = Gm.npc(a.npc), nb = Gm.npc(b.npc);
    const s = S(); s.ovh = s.ovh || [];
    let line = null;
    for (let k = 0; k < 8; k++) { const c = pick(LD.overheard); if (!s.ovh.includes(LD.overheard.indexOf(c))) { line = c; break; } }
    if (!line) line = pick(LD.overheard);
    s.ovh.push(LD.overheard.indexOf(line)); if (s.ovh.length > 18) s.ovh.shift();
    const last = line[line.length - 1];
    const extra = typeof last === 'object' ? last : null;
    const parts = line.filter((x) => typeof x === 'string');
    const who = [na, nb];
    const L = Life.mk({});
    if (force && E.UI && E.UI.t) {
      const txt = parts.map((p, i) => (who[i % 2].first || 'Кто-то') + ': «' + F(p, who[i % 2]) + '»').join('\n');
      E.UI.popup('Подслушанное', txt);
    } else parts.forEach((p, i) => Gm.msg((who[i % 2].first || 'Кто-то') + ' — ' + (who[(i + 1) % 2].first || 'соседу') + ': «' + F(p, who[i % 2]) + '»', '#b8b0a0'));
    if (extra) { if (extra.flag) L.flag(extra.flag, 1); if (extra.rumor) Life.addRumor(extra.rumor); Gm.msg('(Ты запоминаешь это.)', '#8a8a9a'); }
    cnt('overheard');
    return true;
  };
  Life.scene = function (w, force) {
    if (!w.town || (w.night && !force)) return Life.overhear(w, force);
    if (!force && rnd() < 0.6) return Life.overhear(w, false);
    const ns = w.npcs.filter((x) => x.npc != null && E.Sim.job(x.npc) !== 'child');
    if (ns.length < 2) return Life.overhear(w, force);
    const a = ns[Math.floor(rnd() * ns.length)];
    let b = ns.find((x) => x !== a);
    if (!b) return false;
    const na = Gm.npc(a.npc), nb = Gm.npc(b.npc);
    const sc = pick(LD.scenes);
    const sub = (s) => F(s.replace(/\$a/g, na.first).replace(/\$b/g, nb.first), nb);
    const L = Life.mk({});
    const done = (txt) => { E.UI.popup('На улице', F(txt + ' ' + pick(LD.sceneEnd))); cnt('scenes'); };
    E.UI.list({ title: 'На улице', header: sub(sc.t), w: 72, items: [
      { t: sub(sc.opt[0]), f: () => { E.UI.pop(); Life.remember(a.npc, 'заступил[ся|ась] за меня', 8); Life.remember(b.npc, 'был[|а] против меня в споре', -6); done(na.first + ' благодарно кивает тебе. ' + nb.first + ' смотрит исподлобья.'); return 'keep'; } },
      { t: sub(sc.opt[1]), f: () => { E.UI.pop(); Life.remember(b.npc, 'заступил[ся|ась] за меня', 8); Life.remember(a.npc, 'был[|а] против меня в споре', -6); done(nb.first + ' благодарно кивает тебе. ' + na.first + ' смотрит исподлобья.'); return 'keep'; } },
      { t: sub(sc.opt[2]), f: () => { E.UI.pop(); if (L.luck(0.45 + (G.P.st.int || 5) * 0.02)) { Life.remember(a.npc, 'помирил[|а] нас с соседом', 5); Life.remember(b.npc, 'помирил[|а] нас с соседом', 5); L.rep(2); done('Ты находишь слова. ' + na.first + ' и ' + nb.first + ' переглядываются — и начинают смеяться.'); } else { Gm.op(a.npc, -2); Gm.op(b.npc, -2); done('Не вышло: теперь оба злятся — и на тебя тоже.'); } return 'keep'; } },
      { t: 'Пройти мимо', f: () => { E.UI.pop(); return 'keep'; } },
    ] });
    return true;
  };

  // =================== МЕБЕЛЬ И ВСЯКАЯ ВСЯЧИНА ===================
  const TILE_PLAIN = ['BENCH', 'CHAIR', 'FOUNTAIN', 'STATUE', 'BARREL', 'CRATE', 'SACK', 'CART', 'STAGE'];
  const TILE_HIDDEN = ['RUG', 'BOULDER', 'DEADTREE', 'BONES', 'PILLAR', 'BANNER', 'LAMPPOST', 'WINDOW', 'TABLE', 'RACK', 'VAT', 'BOAT', 'HEDGE', 'RUBBLE', 'BED'];
  const TSET = {};
  for (const k of TILE_PLAIN.concat(TILE_HIDDEN)) if (T[k] != null) { TSET[T[k]] = k; TL[T[k]].use = 1; }
  const PLAIN = new Set(TILE_PLAIN.filter((k) => T[k] != null).map((k) => T[k]));
  const pu0 = Gm.plainUse;
  Gm.plainUse = function (x, y) { const m = G.map; if (pu0.apply(this, arguments)) return true; return PLAIN.has(m.tiles[y * m.w + x]) && !m.feat[y * m.w + x]; };
  const tkey = (x, y) => G.map.key + ':' + (y * G.map.w + x);
  const once = (x, y, days) => { const s = S(), k = tkey(x, y); if (s.tiles[k] != null && day() - s.tiles[k] < (days || 9999)) return false; s.tiles[k] = day(); return true; };
  const seen = () => { const P = G.P; return G.map.ents.some((x) => x.npc != null && !x.hostile && !x.asleep && U.dist(x.x, x.y, P.x, P.y) < 7 && (!E.Ent.sees || E.Ent.sees(x))); };
  const town = () => G.map.sett >= 0;
  const msg = (s, c) => Gm.msg(F(s), c || '#c8c0a8');
  Life.sit = function (what) {
    const P = G.P;
    if (!Gm.fxFlag('noRegen')) P.hp = Math.min(P.mhp, P.hp + Math.ceil(P.mhp * 0.03));
    P.mp = Math.min(P.mmp, P.mp + 2);
    msg(pick(['Ты садишься ' + what + ' и вытягиваешь ноги. Хорошо.', 'Ты присаживаешься ' + what + '. Ноги гудят — и благодарят.', 'Посидеть ' + what + ', ни о чём не думать. Роскошь.']));
    cnt('sat');
    if (rnd() < 0.08) { const ev = LD.evById.sit_stranger; if (ev) setTimeout(() => Life.show(ev), 0); }
    Gm.endTurn(10);
  };
  Life.tile = function (x, y) {
    const m = G.map, P = G.P, i = y * m.w + x, t = m.tiles[i], k = TSET[t];
    if (!k) return false;
    const L = Life.mk({});
    switch (k) {
      case 'BENCH': Life.sit('на лавку'); return true;
      case 'CHAIR': Life.sit('на стул'); return true;
      case 'BED': if (town() && m.tiles[P.y * m.w + P.x] !== T.BED && seen()) { msg('Чужая кровать. Хозяева смотрят так, что ложиться расхочется.'); return true; } if (E.UI.rest) { E.UI.rest(); return true; } return false;
      case 'FOUNTAIN': {
        E.UI.list({ title: 'Фонтан', header: 'Вода журчит, в чаше блестят монеты — чьи-то желания.', items: [
          { t: 'Умыться', f: () => { E.UI.pop(); Gm.rmFx('soiled'); Gm.thirstAdd && Gm.thirstAdd(-20); msg('Холодная вода — и голова яснее.'); Gm.endTurn(3); return 'keep'; } },
          { t: 'Бросить монету и загадать', f: () => { E.UI.pop(); if (Gm.has('wish_coin')) { Gm.take('wish_coin', 1); Life.show(LD.chains.wish); return 'keep'; } if (G.P.gold < 1) { msg('Монет нет. Желания придётся исполнять самому.'); return 'keep'; } G.P.gold -= 1; const n = cnt('fountain_coins'); if (n % 7 === 0) { Gm.fx('luckbuff', 1440); msg('Монета падает — и вода на миг вспыхивает золотом. Седьмая монета — счастливая.', '#ffe0a0'); } else msg(pick(['Плюх. Желание ушло на дно — ждать.', 'Монета кружится и ложится рядом с другими.', 'Ты загадываешь — и сам[|а] не знаешь, чего хочешь. Может, это и есть желание.'])); return 'keep'; } },
          { t: 'Выудить чужие монеты', f: () => { E.UI.pop(); if (seen()) { L.rep(-3); msg('«Эй! Это желания, а не казна!» Кто-то видел. Стыдно.', '#d09090'); return 'keep'; } if (!once(x, y, 7)) { msg('Чаша уже пуста — ты постарал[ся|ась] в прошлый раз.'); return 'keep'; } Gm.give('gold', 3 + Math.floor(rnd() * 8)); if (rnd() < 0.15) Gm.give('wish_coin'); Gm.fx('greed', 600); return 'keep'; } },
          { t: 'Уйти', f: () => { E.UI.pop(); return 'keep'; } },
        ] });
        return true;
      }
      case 'STATUE': {
        const h = U.hash(m.key.length * 31 + i, 5);
        const who = ['основателя города с ключом в руке', 'безымянного воина без носа', 'богини урожая со снопом', 'всадника, у которого конь моложе всадника', 'старого короля, которого никто уже не помнит', 'девушки, ждущей у моря'][h % 6];
        if (once(x, y)) {
          const r = rnd();
          if (r < 0.12) { Gm.give(Life.curio('rare')); msg('Статуя ' + who + '. Ты ощупываешь постамент — один камень шатается. За ним — тайничок!', '#ffe0a0'); cnt('secrets'); }
          else if (r < 0.3) { Gm.fx('blessed', 300); msg('Статуя ' + who + '. Ты касаешься холодной ноги — на счастье, как все. Нога отполирована до блеска тысячами рук.'); }
          else msg('Статуя ' + who + '. На постаменте выбито: «' + pick(['Помни', 'Он[|а] не отступил', 'Сим камнем заложен град', 'Лучшим из нас', 'Спите спокойно, мы стоим']) + '». Голуби, судя по всему, с надписью не согласны.');
        } else msg('Статуя ' + who + '. Голубь на голове смотрит на тебя свысока.');
        Gm.endTurn(2); return true;
      }
      case 'BARREL': case 'CRATE': case 'SACK': {
        const what = { BARREL: 'бочку', CRATE: 'ящик', SACK: 'мешки' }[k];
        if (town() && seen()) { L.rep(-1); msg('Ты суёшь нос в чужую ' + what + '. «Эй! Не твоё!» — кричат из окна.', '#d09090'); Gm.endTurn(1); return true; }
        if (!once(x, y, 20)) { msg('Ты уже здесь всё перерыл[|а].'); return true; }
        const r = rnd();
        if (k === 'BARREL') {
          if (r < 0.25) { Gm.give(pick(['pickles', 'sauerkraut', 'herring', 'ale', 'kvass', 'cider', 'pickled_shrooms'])); msg('В бочке — соленья. Ты берёшь немного. Хозяин не обеднеет. Наверное.'); }
          else if (r < 0.35) { const e = L.mon('rat'); msg('Из бочки выпрыгивает крыса — огромная, наглая!', '#ff9090'); }
          else if (r < 0.42) { Gm.give(Life.curio('lost')); msg('На дне бочки, в рассоле, — чья-то потерянная вещица. Пахнет огурцами.'); }
          else if (r < 0.47) { msg('Ты наклоняешься над бочкой — и оттуда на тебя смотрит лицо. Твоё. Отражение в дождевой воде. Фух.'); }
          else msg(pick(['Бочка пустая. Пахнет кислым.', 'Вода. Дождевая, с листьями.', 'В бочке — гвозди. Ржавые.']));
        } else if (k === 'CRATE') {
          if (r < 0.3) { Gm.give(pick(['nails', 'rope', 'candle', 'flint', 'wood', 'linen_thread', 'apple', 'turnip'])); msg('В ящике — всякое хозяйственное. Кое-что пригодится.'); }
          else if (r < 0.4) { Gm.give(Life.curio('junk')); msg('Под соломой в ящике — диковинка. Кто-то спрятал? Забыл?'); }
          else if (r < 0.45) { Gm.give('gold', 2 + Math.floor(rnd() * 6)); msg('В щели между досками — монеты.'); }
          else msg(pick(['Пустой ящик. Только солома.', 'Ящик заколочен намертво.', 'Внутри — котята! Мама-кошка шипит. Ты тихо закрываешь крышку.']));
        } else {
          if (r < 0.35) { Gm.give(pick(['flour', 'rye', 'seeds_rye', 'turnip', 'cabbage', 'salt', 'hazelnut', 'sunflower_seeds'])); msg('Мешки с зерном и мукой. Горсть — твоя.'); }
          else if (r < 0.42) { msg('Из мешка выбегает мышь и удирает. Мешок прогрызен — зерно сыплется.'); }
          else msg('Мешки тяжёлые, пахнут пылью и хлебом.');
        }
        if (town()) cnt('rummaged'); Gm.endTurn(3); return true;
      }
      case 'CART': {
        if (once(x, y, 10)) { if (rnd() < 0.3) { Gm.give(pick(['hay', 'wood', 'rope', 'apple', 'cabbage', 'turnip', 'nails'].filter((b) => D.items[b]))); msg('В телеге — остатки груза. Что-то перепадает тебе.'); } else msg(pick(['Телега без колеса. Кто-то уехал на трёх?', 'В телеге спит кот. Не буди.', 'Телега пахнет сеном и лошадью.'])); }
        else msg('Телега. Колесо скрипит, даже когда стоит.');
        Gm.endTurn(1); return true;
      }
      case 'STAGE': {
        E.UI.list({ title: 'Помост', header: 'Деревянный помост для глашатаев, скоморохов и казней. Сейчас пусто.', items: [
          { t: 'Выступить: спеть', f: () => { E.UI.pop(); Life.perform('song'); return 'keep'; } },
          { t: 'Выступить: рассказать байку', f: () => { E.UI.pop(); Life.perform('tale'); return 'keep'; } },
          { t: 'Произнести речь', f: () => { E.UI.pop(); Life.perform('speech'); return 'keep'; } },
          { t: 'Уйти', f: () => { E.UI.pop(); return 'keep'; } },
        ] });
        return true;
      }
      case 'RUG': {
        if (!once(x, y)) { msg('Под половиком — только пыль. Ты уже смотрел[|а].'); return true; }
        if (town() && seen()) { msg('Ты поднимаешь чужой половик. Хозяйка смотрит на тебя, как на сумасшедш[его|ую].'); return true; }
        const r = rnd();
        if (r < 0.15) { Gm.give('gold', 5 + Math.floor(rnd() * 20)); msg('Под половиком — расшатанная половица, под ней — заначка! Хозяин, видно, копил на чёрный день.', '#ffe0a0'); cnt('secrets'); if (town()) Gm.crime && Gm.crime(null, 'theft'); }
        else if (r < 0.25) { Gm.give(pick(['love_letter', 'sealed_letter', 'mysterious_letter', 'lost_page'])); msg('Под половиком — спрятанное письмо.'); }
        else msg(pick(['Под половиком — пыль и дохлый таракан.', 'Ты поднимаешь половик — и чихаешь три раза подряд.', 'Под половиком прячется паук. Вы смотрите друг на друга.']));
        Gm.endTurn(2); return true;
      }
      case 'BOULDER': {
        if (!once(x, y)) { msg('Валун лежит, как лежал. Ты уже пытал[ся|ась].'); return true; }
        if (rnd() < 0.15 + (G.P.st.str || 5) * 0.03) {
          const r = rnd();
          if (r < 0.3) { Gm.give(Life.curio('wild')); msg('Ты наваливаешься плечом — валун откатывается. Под ним, во влажной земле, — находка.', '#e0d0a0'); }
          else if (r < 0.5) { Gm.give('gold', 10 + Math.floor(rnd() * 25)); msg('Под валуном — горшок с монетами! Чей-то клад, забытый на сто лет.', '#ffe0a0'); cnt('secrets'); }
          else if (r < 0.6) { L.mon('snake'); msg('Из-под валуна выползает змея, страшно недовольная.', '#ff9090'); }
          else msg('Валун сдвигается. Под ним — червяки, жуки и чувство выполненного долга.');
          cnt('boulders');
        } else { Gm.fx('weak', 20); msg('Ты толкаешь валун. Валун не толкается. Спина — да.'); }
        Gm.endTurn(4); return true;
      }
      case 'DEADTREE': {
        if (TL[t].wood && Gm.toolEq('axe')) return false;
        if (!once(x, y)) { msg('Дупло пустое — ты его уже обшарил[|а].'); return true; }
        const r = rnd();
        if (L.flag('hollow_purse') && r < 0.7) { L.flag('hollow_purse', 0); Gm.give('gold', 25 + Math.floor(rnd() * 25)); msg('В дупле — тот самый кошель, о котором шептались! Слухи не врут.', '#ffe0a0'); cnt('secrets'); }
        else if (r < 0.2) { Gm.give(pick(['honeycomb', 'feather_raven', 'owl_feather', 'hazelnut', 'silver_button'])); msg('В дупле мёртвого дерева кто-то устроил кладовую.'); }
        else if (r < 0.28) { L.mon('bat'); msg('Из дупла с писком вылетает летучая мышь!', '#ff9090'); }
        else msg(pick(['Дупло. Пусто. Пахнет гнилью и временем.', 'В дупле — старое птичье гнездо. Птенцы давно выросли.', 'Ты суёшь руку в дупло — и вытаскиваешь паутину.']));
        Gm.endTurn(2); return true;
      }
      case 'BONES': {
        if (!once(x, y)) { msg('Кости. Ты их уже потревожил[|а]. Хватит.'); return true; }
        const r = rnd();
        if (r < 0.2) { Gm.give(pick(['holed_coin', 'coin_dead', 'rusty_key', 'ring', 'button_bone', 'bone_talisman'].filter((b) => D.items[b]))); msg('Среди костей — то, что не истлело.'); }
        else if (r < 0.3) { Gm.fx('fear', 30); msg('Ты касаешься черепа — и в голове на миг звучит чужой голос: «…не дошёл…»', '#c0a0c0'); }
        else msg(pick(['Кости. Давние. Кто это был — уже не узнать.', 'Ты складываешь кости аккуратнее. Хоть так.', 'Звериные. Волк, наверное. Или большая собака.']));
        Gm.endTurn(2); return true;
      }
      case 'PILLAR': { if (once(x, y) && rnd() < 0.1) { Gm.give(pick(['old_coin', 'temple_stone', 'mirror_shard'])); msg('В трещине колонны что-то блеснуло. Монета — кто-то спрятал «на удачу».'); } else msg(pick(['Колонна холодная. На ней — тысячи царапин: имена, даты, сердечки.', 'Ты стучишь по колонне — гулко. Или кажется.', 'На уровне глаз нацарапано: «Здесь был Ратмир». Ниже: «И я». Ещё ниже: «Все тут были».'])); Gm.endTurn(1); return true; }
      case 'BANNER': { msg(pick(['Знамя полощется на ветру. Герб выцвел — когда-то это был лев, теперь — кот.', 'Знамя с дырой от стрелы. Его не зашили — гордятся.', 'Ты разглаживаешь край знамени. Пыль, кровь, золотая нить.'])); Gm.endTurn(1); return true; }
      case 'LAMPPOST': { msg(Gm.night() ? pick(['Фонарь горит. Мотыльки кружат вокруг него, как вокруг солнца.', 'Под фонарём кто-то нацарапал: «Жду тебя здесь каждую ночь». Свежо.']) : pick(['Фонарь погашен. Фонарщик придёт к вечеру.', 'На фонарном столбе — объявление: «Пропал кот. Рыжий. Наглый. Вернуть за вознаграждение».'])); Gm.endTurn(1); return true; }
      case 'WINDOW': { if (seen()) { L.rep(-1); msg('Ты заглядываешь в окно. Из окна на тебя смотрят. «Чего уставил[ся|ась]?!»', '#d09090'); return true; } msg(pick(['В окне — чужая жизнь: стол, лампа, кот на подоконнике.', 'За стеклом старуха вяжет носок и разговаривает сама с собой.', 'В окне — семья за ужином. Смеются. Тебе почему-то одиноко.', 'Окно запотело. Кто-то пальцем нарисовал на нём сердечко.'])); cnt('peeked'); Gm.endTurn(1); return true; }
      case 'TABLE': { if (town() && seen()) { msg('Стол. Чужой. Ты присаживаешься на край — хозяева не против, кажется.'); Life.sit('за стол'); return true; } if (once(x, y, 30) && rnd() < 0.25) { Gm.give(pick(['crumbs', 'bread', 'apple', 'candle', 'spoon', 'cup', 'dice', 'letter'].filter((b) => D.items[b]))); msg('На столе что-то осталось. Хозяевам, похоже, уже не нужно.'); } else Life.sit('за стол'); return true; }
      case 'RACK': { msg(pick(['Оружейная стойка. Копья, щиты — чужие.', 'На стойке — тренировочные мечи из дерева, все в зазубринах.', 'Стойка пуста. Кто-то ушёл на войну — или в трактир.'])); Gm.endTurn(1); return true; }
      case 'VAT': { if (once(x, y, 15) && rnd() < 0.3) { Gm.give(pick(['kvass', 'ale', 'black_ale', 'mead'])); msg('В чане бродит что-то хмельное. Ты зачерпываешь кружку.'); } else msg('В чане бродит что-то кислое. Пузыри лопаются, как сплетни.'); Gm.endTurn(1); return true; }
      case 'BOAT': { if (once(x, y, 30) && rnd() < 0.3) { Gm.give(pick(['rope', 'fish_raw', 'rod', 'shell_crab', 'coin_sea'].filter((b) => D.items[b]))); msg('На дне лодки — забытая мелочь.'); } else msg(pick(['Лодка с пробитым дном. Отплавала.', 'В лодке вода и вёсла. Хозяин где-то рядом.', 'Ты садишься в лодку — она качается на песке, как колыбель.'])); Gm.endTurn(1); return true; }
      case 'HEDGE': { if (once(x, y) && rnd() < 0.12) { Gm.give(pick(['silver_button', 'button_glass', 'feather_jay', 'pressed_flower', 'love_letter'].filter((b) => D.items[b]))); msg('В живой изгороди что-то застряло.'); } else msg(pick(['Изгородь подстрижена ровно — кто-то очень старается.', 'В изгороди гнездо дроздов. Пищат.', 'Из изгороди торчит чей-то башмак. Только башмак. Ты не хочешь знать.'])); Gm.endTurn(1); return true; }
      case 'RUBBLE': { if (once(x, y) && rnd() < 0.15) { Gm.give(pick(['stone_block', 'old_coin', 'nails', 'fossil_fern', 'ammonite'].filter((b) => D.items[b]))); msg('Ты разгребаешь обломки — и находишь кое-что.'); Gm.endTurn(5); return true; } return false; }
    }
    return false;
  };
  Life.perform = function (kind) {
    const L = Life.mk({}), P = G.P;
    const w = Life.where();
    const crowd = w.npcs.length;
    cnt('performances');
    const skill = (P.st.luck || 0) * 0.02 + (kind === 'song' ? (P.c.music || 0) * 0.005 : kind === 'tale' ? (P.st.int || 5) * 0.02 : (P.st.fai || 5) * 0.02);
    if (!crowd) { msg('Ты выступаешь перед пустой площадью. Голубь слушает внимательно, потом улетает.'); Gm.endTurn(10); return; }
    if (rnd() < 0.35 + skill) {
      const g = crowd * (1 + Math.floor(rnd() * 3));
      Gm.give('gold', g); L.rep(1); Gm.fx('joy', 300);
      msg(kind === 'song' ? 'Ты поёшь — и площадь замирает. Потом хлопает. Монеты летят на помост.' : kind === 'tale' ? 'Ты рассказываешь байку про жадного купца и хитрую лису. Хохочут даже стражники.' : 'Ты говоришь о дороге, о доме, о том, что все мы похожи. Кто-то утирает слезу. Кто-то кидает монету.', '#e0d0a0');
    } else { Gm.fx('ashamed', 120); if (rnd() < 0.4) Gm.give('rotten_egg'); msg('Публика недовольна. В тебя летит тухлое яйцо. Ты ловишь его — хоть что-то удалось.', '#d0a0a0'); }
    Gm.endTurn(15);
  };
  const ia0 = Gm.interactAt;
  Gm.interactAt = function (x, y) {
    const m = G.map, t = m.tiles[y * m.w + x];
    // книжные полки, указатели, мельницы — теперь интереснее
    if (t === T.SHELF && !m.feat[y * m.w + x]) { Life.shelf(x, y); return true; }
    if (t === T.SIGN && !m.feat[y * m.w + x]) { Life.sign(x, y); return true; }
    if (t === T.WINDMILL && Life.mill(x, y)) return true;
    if (t === T.WOODPILE) { Life.woodpile(x, y); return true; }
    const r = ia0.apply(this, arguments);
    if (r) return r;
    if (m.feat[y * m.w + x]) return r;
    try { return Life.tile(x, y); } catch (e) { console.warn('life tile', e); return false; }
  };
  Life.shelf = function (x, y) {
    const L = Life.mk({});
    const titles = ['«Травник, или Как не отравить тёщу»', '«Записки о драконах (с картинками)»', '«Счётная книга купца Ерофеева за 12 лет»', '«Поучения отрокам о вреде браги»', '«Песни северных рыбаков»', '«Сонник. Если снится сапог — к дороге»', '«Обрядник: как гнать домового и как мириться»', '«Повесть о Ратмире и деве из реки»', '«О звёздах и о том, почему они не падают нам на головы»', '«Поваренная книга. Глава 1: Каша»'];
    const lines = ['Ты листаешь ' + pick(titles) + '. ' + pick(['Скучно, но поучительно.', 'Половина страниц вырвана — самые интересные.', 'На полях кто-то спорит с автором карандашом.', 'Между страниц — засушенный цветок. Чья-то закладка на всю жизнь.', 'Ты зачитываешься — и вздрагиваешь, когда хлопает дверь.'])];
    if (once(x, y, 30)) {
      const r = rnd();
      if (r < 0.15) { Gm.give('pressed_flower'); lines.push('Из книги выпадает засушенный цветок.'); }
      else if (r < 0.22) { Gm.give(pick(['love_letter', 'map_scrap', 'lost_page'])); lines.push('Между страниц — сложенный листок.'); }
      else if (r < 0.3) { Gm.give('gold', 3 + Math.floor(rnd() * 8)); lines.push('В корешке кто-то хранил монеты.'); }
      else if (r < 0.5) { Gm.xp(5); cnt('books_browsed'); lines.push('Ты узнаёшь кое-что новое.'); }
    }
    if (cnt('shelf_reads') === 25) { G.P.base.int = (G.P.base.int || 5) + 1; Gm.calc(); lines.push('Ты прочитал[|а] столько чужих книг, что голова стала яснее. Разум +1.'); }
    msg(lines.join(' '));
    Gm.endTurn(10);
  };
  Life.sign = function (x, y) {
    const m = G.map;
    const h = U.hash(m.key.length * 13 + x * 7 + y, 3);
    const t = ['«Осторожно: злая собака». Ниже: «Собака добрая. Злая — хозяйка».', '«До столицы — далеко. До трактира — рядом».', '«Не сорить!» — вокруг таблички насорено особенно старательно.', '«Здесь продаётся счастье. Спросить у Фомы». Фомы нигде нет.', '«Брод — левее. Кто пошёл правее — светлая память».', '«Добро пожаловать!» Кто-то пририсовал зубы.', '«Ярмарка — каждый седьмой день». Седьмой от чего — не сказано.', '«Охота запрещена. Кроме как на комаров».'];
    msg('На указателе: ' + t[h % t.length]);
    Gm.endTurn(1);
  };
  Life.mill = function (x, y) {
    const L = Life.mk({});
    if (L.flag('mill_treasure') && Gm.toolEq('dig')) { L.flag('mill_treasure', 0); Gm.give('gold', 80 + Math.floor(rnd() * 60)); Gm.give(Life.curio('rare')); E.UI.popup('Казна графа', 'Третий камень от двери поддаётся лопате. Под ним — окованный ларец. Пьяный не соврал! Монеты, перстни и вещица, которая стоит больше, чем всё остальное.'); cnt('secrets'); Gm.endTurn(30); return true; }
    if (L.flag('mill_treasure')) { msg('Третий камень от двери мельницы… Сидит крепко. Нужна лопата.'); return true; }
    return false;
  };
  Life.woodpile = function (x, y) {
    const L = Life.mk({});
    E.UI.list({ title: 'Поленница', header: 'Чужая поленница. Ровная, пахнет смолой.', items: [
      { t: 'Взять полено', f: () => { E.UI.pop(); Gm.give('wood'); if (G.map.sett >= 0 && seen()) { L.rep(-2); msg('«Эй! Положь на место!» Заметили.', '#d09090'); } return 'keep'; } },
      { t: 'Наколоть хозяевам дров', f: () => { E.UI.pop(); if (!Gm.toolEq('axe')) { msg('Без топора не наколешь.'); return 'keep'; } if (!once(x, y, 3)) { msg('Ты уже наколол[|а] сегодня. Руки гудят.'); return 'keep'; } L.rep(2); Gm.fx('weak', 30); Life.goodDeed(); msg('Ты колешь дрова, пока не начинают гореть ладони. Из дома выглядывает хозяйка и молча выносит кружку молока.'); Gm.give('milk'); Gm.endTurn(30); return 'keep'; } },
      { t: 'Уйти', f: () => { E.UI.pop(); return 'keep'; } },
    ] });
  };
  // присесть: встреча с подсевшим незнакомцем
  LD.events.push({ id: 'sit_stranger', w: 0, at: 'any', title: 'Подсел', text: 'К тебе подсаживается $look по имени $s. Вздыхает. «Можно? Ноги уже не те». Молчит. Потом: «Хочешь, расскажу, как я однажды…»',
    opts: [
      { t: 'Слушать', f: (L) => { L.xp(8); L.fx('calm', 120); return pick(['…и {он|она} рассказывает, как в молодости переплыл{|а} реку на спор и выиграл{|а} гуся. Гуся потом съели всей деревней.', '…и {он|она} рассказывает про первую любовь, которая уехала с ярмаркой. «Может, и к лучшему. Она пела ужасно».', '…и {он|она} рассказывает, как видел{|а} дракона. Издалека. «Красивый. Не дай боги ближе».']); } },
      { t: 'Предложить еды', if: (L) => E.G.P.inv.some((i) => E.D.items[i.b] && E.D.items[i.b].t === 'food' && !E.D.items[i.b].drink), f: (L) => { const it = E.G.P.inv.find((i) => E.D.items[i.b] && E.D.items[i.b].t === 'food' && !E.D.items[i.b].drink); L.take(it.b); E.Life.goodDeed(); L.give(L.curio('lost')); return '{Он|Она} ест молча, потом достаёт из-за пазухи вещицу: «Возьми. Мне уже не нужно, а тебе пригодится».'; } },
      { t: 'Встать и уйти', f: () => '«Ну иди, иди. Молодым всё некогда».' },
    ] });
  LD.evById.sit_stranger = LD.events[LD.events.length - 1];

  // =================== ДОСУГ (U) ===================
  UI.lifeMenu = function () {
    const P = G.P, m = G.map;
    if (!P || P.dead) return;
    const w = Life.where();
    const s = S();
    const near = (fn) => { for (const [dx, dy] of [[0, 0]].concat(U.DIR8)) { const x = P.x + dx, y = P.y + dy; if (x >= 0 && y >= 0 && x < m.w && y < m.h && fn(m.tiles[y * m.w + x], x, y)) return [x, y]; } return null; };
    const opts = [];
    const seat = near((t) => t === T.BENCH || t === T.CHAIR || TL[t].seat);
    opts.push({ t: seat ? 'Присесть на лавку' : w.outside ? 'Присесть на землю' : 'Присесть', f: () => Life.sit(seat ? 'на лавку' : w.outside ? 'прямо на землю' : 'у стены') });
    if (w.outside) opts.push({ t: w.night ? 'Лечь и смотреть на звёзды' : 'Лечь в траву и смотреть на облака', f: () => Life.lookSky() });
    opts.push({ t: 'Напеть песню', f: () => Life.sing() });
    if (w.npcs.some((e) => E.Sim.job(e.npc) === 'bard') || w.inn) opts.push({ t: 'Послушать музыку', f: () => { Gm.fx('joy', 240); Gm.fx('calm', 240); msg(pick(['Бард играет что-то простое и светлое. Ты притоптываешь в такт.', 'Скрипка плачет, лютня утешает. Ты слушаешь, подперев щёку.', 'Музыка такая, что хочется встать и пойти — куда угодно, лишь бы с ней.'])); cnt('music_heard'); Gm.endTurn(15); } });
    else opts.push({ t: 'Прислушаться к миру', f: () => Life.listen(w) });
    if (Gm.has('bread') || Gm.has('crumbs') || Gm.has('sunflower_seeds') || Gm.has('rusk')) if (w.outside) opts.push({ t: 'Покормить птиц', f: () => Life.feedBirds() });
    if (w.water && w.outside) opts.push({ t: 'Пускать блинчики по воде', f: () => Life.skip() });
    if (near((t) => t === T.FLOWERS)) opts.push({ t: 'Нарвать цветов', f: () => { const n = cnt('flowers_picked'); if (n % 5 === 0 && D.items.bouquet) Gm.give('bouquet'); else Gm.give(rnd() < 0.08 ? 'lucky_clover' : 'pressed_flower'); msg('Ты собираешь цветы. Пахнут летом.'); Gm.endTurn(5); } });
    const beast = m.ents.find((e) => !e.dead && !e.hostile && e.kind !== 'npc' && e.kind !== 'ally' && D.mons[e.tid] && D.mons[e.tid].ai === 'passive' && U.dist(e.x, e.y, P.x, P.y) <= 2);
    if (beast) opts.push({ t: 'Погладить: ' + lc(beast.n || 'зверя'), f: () => { if (rnd() < 0.5) { Gm.fx('joy', 120); Gm.fx('calm', 120); msg('Зверь замирает, принюхивается — и позволяет. Шерсть тёплая. Сердце колотится — твоё и его.'); cnt('petted'); } else msg('Зверь отскакивает и смотрит на тебя издали. Не сегодня.'); Gm.endTurn(2); } });
    if (w.npcs.length >= 2) opts.push({ t: 'Подслушать, о чём говорят', f: () => { if (!Life.overhear(w, true)) msg('Никто ничего интересного не говорит.'); Gm.endTurn(5); } });
    if (w.town && w.npcs.length >= 2 && !w.indoor) opts.push({ t: 'Поглазеть на прохожих', f: () => { if (!Life.scene(w, true)) msg('Ничего не происходит. Город живёт своей жизнью.'); Gm.endTurn(10); } });
    opts.push({ t: 'Осмотреться внимательно', f: () => Life.search(w) });
    opts.push({ t: 'Размяться', f: () => Life.exercise() });
    opts.push({ t: 'Помедитировать', f: () => Life.meditate() });
    opts.push({ t: 'Пересчитать монеты', f: () => { msg('У тебя ' + P.gold + ' ' + U.plural(P.gold, 'монета', 'монеты', 'монет') + '. ' + (P.gold === 0 ? 'Пересчитывать быстро.' : P.gold < 20 ? 'Негусто.' : P.gold < 200 ? 'Жить можно.' : 'Богатство! Не свети им.')); if (rnd() < 0.05) { Gm.give('gold', 1 + Math.floor(rnd() * 3)); msg('В подкладке нашлось ещё немного. Приятно.', '#e8c860'); } Gm.endTurn(1); } });
    opts.push({ t: 'Порыться в карманах', f: () => { if (rnd() < 0.04 && !s.pocketDay || s.pocketDay !== day() && rnd() < 0.04) { s.pocketDay = day(); const b = Life.curio('lost'); Gm.give(b); msg('В дальнем кармане — ' + lc(nm(b)) + '. Откуда? Не помнишь.', '#e0d0a0'); } else msg(pick(['В карманах: крошки, нитка, камешек. Камешек ты зачем-то хранишь.', 'Дырка в кармане. Вот куда всё девается.', 'Ты находишь в кармане узелок с солью. Бабушкина привычка — не помнишь, твоя или чужая.', 'Ничего, кроме собственной руки.'])); Gm.endTurn(1); } });
    if ((Gm.has('quill') && Gm.has('ink')) || Gm.has('blank_book') || Gm.has('selfquill')) opts.push({ t: 'Записать в дневник', f: () => Life.diary() });
    if (s.diary.length) opts.push({ t: 'Перечитать дневник', f: () => E.UI.textScreen('Дневник', s.diary.map((d) => d)) });
    if (Gm.hasFx('grief') || Gm.hasFx('fear') || Gm.hasFx('ashamed')) opts.push({ t: 'Выговориться вслух', f: () => { Gm.rmFx('grief'); Gm.rmFx('fear'); Gm.rmFx('ashamed'); Gm.fx('calm', 120); msg(w.npcs.length ? 'Ты говоришь — и кто-то рядом молча слушает. Потом кивает. Становится легче.' : 'Ты говоришь в пустоту — ветру, деревьям, себе. Пустота не перебивает. Становится легче.'); Gm.endTurn(10); } });
    opts.push({ t: 'Вздремнуть часок', f: () => Gm.rest(1) });
    opts.push({ t: 'Коллекции', c: '#d0c090', f: () => UI.collections() });
    opts.push({ t: 'Летопись мелочей', c: '#a0a0b0', f: () => UI.lifeLog() });
    opts.push({ t: 'Назад', f: () => {} });
    const hd = U.cap(w.town ? 'вокруг люди и дела.' : w.dungeon ? 'вокруг темнота и тишина.' : w.wild ? 'вокруг простор.' : 'вокруг тихо.') + (w.night ? ' Ночь.' : '') + ' Чем заняться?';
    UI.menu(hd, opts);
  };
  Life.lookSky = function () {
    const w = Gm.weather();
    if (['rain', 'storm', 'snow'].includes(w)) { msg('Ты ложишься — и тебе в лицо летит ' + (w === 'snow' ? 'снег' : 'дождь') + '. Небо сегодня не для любования.'); Gm.endTurn(2); return; }
    Gm.fx('calm', 240); G.P.mp = Math.min(G.P.mmp, G.P.mp + 5);
    msg(Gm.night() ? pick(LD.stars) : pick(LD.clouds));
    cnt('sky_looks');
    if (Gm.night() && rnd() < 0.12 && LD.evById.shooting_star) setTimeout(() => Life.show(LD.evById.shooting_star), 0);
    Gm.endTurn(15);
  };
  Life.sing = function () {
    const w = Life.where();
    msg(pick(LD.songs));
    Gm.fx('joy', 120);
    const n = cnt('songs_sung');
    if (w.npcs.length) { if (rnd() < 0.5) { Life.mk({}).rep(rnd() < 0.7 ? 1 : 0); msg(pick(['Кто-то рядом подхватывает припев.', 'Прохожий улыбается и кивает в такт.', 'Ребёнок пускается в пляс.']), '#c0d0a0'); } else msg(pick(['На тебя косятся.', 'Кто-то демонстративно затыкает уши.', '«Тише ты!» — шикают из окна.']), '#c0a0a0'); }
    if (n === 30) { G.P.c.music = (G.P.c.music || 0) + 10; msg('Ты столько пел[|а], что голос окреп. Теперь петь — не стыдно.', '#ffe0a0'); }
    Gm.endTurn(5);
  };
  Life.listen = function (w) {
    const lines = w.dungeon ? ['Капает вода. Где-то шуршит. Сердце стучит. Это тоже музыка.', 'Тишина звенит в ушах.'] : w.forest ? ['Лес поёт: дрозд, иволга, далёкий дятел.', 'Шумят верхушки сосен — как море, только зелёное.'] : w.water ? ['Вода плещет, журчит, шепчет.', 'Лягушки начинают свой хор.'] : w.town ? ['Город гудит: голоса, колёса, молоты, собаки.', 'Где-то играет дудка. Где-то ругаются. Где-то смеются.'] : ['Ветер в траве, кузнечики, далёкий колокол.', 'Тишина. Настоящая. Её почти не бывает.'];
    msg(pick(lines));
    Gm.fx('calm', 120);
    Gm.endTurn(5);
  };
  Life.feedBirds = function () {
    const b = ['crumbs', 'sunflower_seeds', 'rusk', 'bread'].find((x) => Gm.has(x));
    Gm.take(b, 1);
    const n = cnt('birds_fed');
    Gm.fx('joy', 180);
    msg(pick(['Воробьи слетаются со всех сторон, дерутся за крошки, как торговки на базаре.', 'Голуби важно расхаживают у ног. Один садится на плечо.', 'Синица берёт крошку прямо с ладони. Лёгкая, как мысль.']));
    if (n % 8 === 0) { Life.later(2, 'bird_gift', {}); }
    Gm.endTurn(5);
  };
  Life.skip = function () {
    const s = S();
    const n = 1 + Math.floor(rnd() * (5 + (G.P.st.dex || 5) * 0.6));
    const rec = s.skip || 0;
    s.skip = Math.max(rec, n);
    cnt('skips');
    let t = 'Камешек прыгает: ' + n + ' ' + U.plural(n, 'раз', 'раза', 'раз') + '.';
    if (n > rec && rec) t += ' Новый рекорд! (Было ' + rec + '.)';
    if (n >= 11 && !s.skipSecret) { s.skipSecret = 1; Gm.give('hagstone'); t += ' На одиннадцатом прыжке камень исчезает — а у берега волна выносит гальку с дыркой. Река отвечает на хороший бросок.'; }
    msg(t);
    Gm.endTurn(2);
  };
  Life.exercise = function () {
    const P = G.P, s = S();
    if (s.exDay === day() && (s.exN || 0) >= 2) { msg('На сегодня хватит. Мышцы гудят.'); return; }
    if (s.exDay !== day()) { s.exDay = day(); s.exN = 0; }
    s.exN++;
    P.hunger = Math.max(0, P.hunger - 3);
    const n = cnt('exercise');
    msg(pick(['Ты отжимаешься, пока руки не дрожат. ' + (n % 10) * 10 + '… сто!', 'Приседания, наклоны, бой с тенью. Тень, кажется, побеждает.', 'Ты подтягиваешься на ветке. Ветка трещит, но держит.']));
    s.exGains = s.exGains || 0;
    if (n % 30 === 0 && s.exGains < 3) { s.exGains++; P.base.str = (P.base.str || 5) + 1; Gm.calc(); msg('Отшельник был прав: каждый день — и ты сильнее. Сила +1.', '#ffe0a0'); }
    Gm.endTurn(20);
  };
  Life.meditate = function () {
    const P = G.P, s = S();
    P.mp = Math.min(P.mmp, P.mp + Math.ceil(P.mmp * 0.1));
    const n = cnt('meditate');
    Gm.fx('calm', 120);
    msg(pick(['Ты закрываешь глаза и дышишь. Мысли — как облака: приходят, уходят.', 'Ты сидишь неподвижно, пока не перестаёшь замечать, что сидишь.', 'В тишине ты слышишь собственное сердце. Оно говорит: «Ещё».']));
    if (n === 20 && !s.medGain) { s.medGain = 1; P.base.wil = (P.base.wil || 0) + 1; P.base.fai = (P.base.fai || 5) + 1; Gm.calc(); msg('Двадцатая медитация — и что-то внутри встаёт на место. Вера +1, воля +1.', '#ffe0a0'); }
    Gm.endTurn(30);
  };
  Life.search = function (w) {
    const P = G.P, m = G.map, s = S(), L = Life.mk({});
    // карта сокровищ
    const tm = P.inv.find((i) => i.b === 'treasure_map' && i.tgt != null);
    if (tm && m.kind === 'over' && m.rid === tm.tgt) { Gm.removeItem(tm); Gm.give('gold', 60 + Math.floor(rnd() * 90)); Gm.give(Life.curio('rare')); Gm.give(Life.curio('rare')); E.UI.popup('Клад!', 'Река, три холма, крестик… Здесь! Ты копаешь руками, ножом, чем придётся — и упираешься в крышку сундучка. Монеты, вещицы, истлевшая записка: «Тому, кто дошёл». Ты дошёл[|ла].'); cnt('secrets'); cnt('treasures'); Gm.endTurn(40); return; }
    // слух про яблоню
    if (L.flag('apple_tree_cache') && w.outside) { for (const [dx, dy] of U.DIR8) { const t = m.tiles[(P.y + dy) * m.w + P.x + dx]; if (t === T.TREE) { L.flag('apple_tree_cache', 0); Gm.give('gold', 20 + Math.floor(rnd() * 30)); Gm.give('silver_ring'); msg('Под корнями старого дерева — холщовый мешочек. Сон того мужика не врал: монеты и серебряное колечко.', '#ffe0a0'); cnt('secrets'); Gm.endTurn(15); return; } } }
    const k = m.key + ':' + day();
    s.srch = s.srch || {};
    if (s.srch[k] >= 2) { msg('Ты уже всё здесь облазил[|а]. Глаза замылились.'); return; }
    s.srch[k] = (s.srch[k] || 0) + 1;
    const r = rnd();
    const pool = w.coast ? 'shore' : w.outside && !w.town ? 'wild' : 'lost';
    if (r < 0.1 + (P.st.luck || 0) * 0.008) { const b = Life.curio(pool); Gm.give(b); msg('Ты замечаешь то, мимо чего прошли сотни людей: ' + lc(nm(b)) + '.', '#e0d0a0'); cnt('found_searching'); }
    else if (r < 0.14) { Gm.give('gold', 1 + Math.floor(rnd() * 4)); msg('В пыли — монетка. Кто-то обронил.'); }
    else msg(F(pick(Life.details(w))));
    Gm.endTurn(10);
  };
  Life.details = function (w) {
    if (w.dungeon) return ['На стене — копоть от чьих-то факелов. Здесь проходили до тебя.', 'В углу — выцарапанная стрелка. Куда она указывает — ты не понимаешь.', 'Пол здесь стёрт — по нему ходили веками.', 'На камне — отпечаток ладони. Маленькой. Детской?'];
    if (w.indoor) return ['Над дверью висит подкова — концами вверх, на счастье.', 'На притолоке — зарубки: рост детей, год за годом. Последняя — давно.', 'В щели между брёвнами — сухая трава. Утеплялись.', 'На окне — отпечаток носа. Кто-то ждал.'];
    if (w.town) return ['На камне мостовой выбито: «Здесь был потоп. Вода стояла до сих пор». Отметка — тебе по пояс.', 'В стене дома — пушечное ядро. Старое, вросшее. Никто не вынимает — гордятся.', 'Под крыльцом спит собака и видит сны: лапы дёргаются.', 'На колодезном срубе — сотни зарубок. Кто-то считал вёдра.'];
    if (w.forest) return ['На коре — следы когтей. Медведь метил территорию. Высоко.', 'Муравейник выше тебя ростом. Муравьи заняты своими делами.', 'Тропинку пересекает след — лось, судя по размеру.', 'На пне — годовые кольца. Ты насчитываешь двести и сбиваешься.'];
    if (w.water) return ['На песке — следы птичьих лап, как письмена.', 'В воде у берега — мальки, стайкой.', 'Камыши шуршат. В них кто-то возится.', 'Ракушки на берегу выложены кругом. Дети играли? Или не дети?'];
    return ['В траве — старая подкова. Ржавая.', 'На камне — мох в форме сердца.', 'Ветер приносит запах дыма. Где-то жильё.', 'Под ногами — норка. Из неё на тебя смотрят два глаза-бусинки.'];
  };
  Life.diary = function () {
    const P = G.P, s = S();
    if (s.diaryDay === day()) { msg('Сегодня ты уже писал[|а]. Завтра будет о чём.'); return; }
    s.diaryDay = day();
    const place = Life.placeName();
    const bits = [];
    bits.push('День ' + (day() + 1) + '. ' + U.cap(place) + '.');
    const fx = P.fx.map((f) => D.effects[f.id]).filter((d) => d && d.kind !== 'curse').map((d) => lc(d.n)).slice(0, 2);
    if (fx.length) bits.push('На душе: ' + fx.join(', ') + '.');
    bits.push(pick(['Встретил[|а] многих — запомнил[|а] немногих.', 'Дорога длинная, сапоги стоптанные.', 'Ел[|а] хорошо. Это важно.', 'Думал[|а] о доме. Есть ли он у меня?', 'Видел[|а] небо. Оно было на месте.', 'Ничего не случилось. Это тоже хорошо.']));
    s.diary.push(Gm.fmt(bits.join(' ')));
    const n = s.diary.length;
    Gm.fx('calm', 120);
    msg('Ты записываешь день в дневник. Буквы ложатся неровно, но честно.');
    if (n % 7 === 0) { Gm.xp(15); Gm.fx('joy', 600); msg('Неделя записей. Перечитываешь — и видишь, как много прожил[|а].', '#ffe0a0'); }
    Gm.endTurn(10);
  };
  UI.collections = function () {
    const s = S();
    const lines = [];
    for (const k in LD.collections) {
      const c = LD.collections[k];
      const got = c.need.filter((b) => Gm.has(b) || (s.colSeen && s.colSeen[b]));
      lines.push((s.col[k] ? '★ ' : '  ') + c.n + ' — ' + got.length + ' из ' + c.need.length + (s.col[k] ? ' (собрана)' : ''));
      lines.push('    ' + c.need.map((b) => (Gm.has(b) ? D.items[b].n : s.colSeen && s.colSeen[b] ? '(' + D.items[b].n + ')' : '???')).join(', '));
      lines.push('');
    }
    lines.push('Чтобы коллекция засчиталась, все её вещи должны быть у тебя одновременно.');
    E.UI.textScreen('Коллекции', lines);
  };
  UI.lifeLog = function () {
    const c = S().c, s = S();
    const row = (t, k) => (c[k] ? t + ': ' + c[k] : null);
    const lines = [
      row('Встреч и историй', 'events'), row('Подслушано разговоров', 'overheard'), row('Уличных сценок', 'scenes'),
      row('Шуток рассказано', 'jokes'), row('Разговоров о погоде', 'weather_talks'), row('Советов получено', 'advice'), row('Просьб выполнено', 'requests_done'),
      row('Добрых дел', 'good_deeds'), row('Особых подарков', 'special_gifts'), row('Партий в кости', 'dice_games'), row('Слухов пересказано', 'gossip'),
      row('Вещей рассмотрено', 'examined'), row('Сочетаний найдено', 'combos_found'), row('Разломано', 'broken'), row('Починено своими руками', 'fixed'),
      row('Новых вкусов', 'tasted'), row('Изысканных блюд', 'fancy_eaten'), row('Коллекций собрано', 'collections'), row('Тайн раскрыто', 'secrets'), row('Кладов', 'treasures'),
      row('Песен спето', 'songs_sung'), row('Выступлений', 'performances'), row('Птиц накормлено', 'birds_fed'), row('Блинчиков по воде', 'skips'),
      row('Разминок', 'exercise'), row('Медитаций', 'meditate'), row('Взглядов в небо', 'sky_looks'), row('Посиделок', 'sat'), row('Зверей поглажено', 'petted'),
    ].filter(Boolean);
    if (s.skip) lines.push('Рекорд блинчиков: ' + s.skip);
    if (s.diary.length) lines.push('Записей в дневнике: ' + s.diary.length);
    if (!lines.length) lines.push('Пока пусто. Мир большой — живи.');
    E.UI.textScreen('Летопись мелочей', lines);
  };
})(window.EOF);
