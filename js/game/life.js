'use strict';
// Мелочи жизни, часть первая: вещи с секретами, еда и вкусы, «соединить», коллекции,
// случайные встречи с выбором и последствия, которые догоняют спустя дни.
// Все данные — в js/data/life_items.js, life_events.js, life_talk.js. Состояние — G.S.life.
(function (E) {
  const D = E.D, G = E.G, Gm = E.Gm, U = E.U, T = E.T, TL = E.TL, Items = E.Items, Time = E.Time;
  const LD = D.life;
  const Life = E.Life = {};
  const rnd = () => Math.random();
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const day = () => Math.floor(G.S.time / 1440);
  const S = Life.S = () => {
    const s = G.S.life = G.S.life || {};
    s.seen = s.seen || {}; s.later = s.later || []; s.tiles = s.tiles || {}; s.req = s.req || {};
    s.col = s.col || {}; s.c = s.c || {}; s.mem = s.mem || {}; s.rum = s.rum || []; s.diary = s.diary || [];
    return s;
  };
  const cnt = Life.cnt = (k, n) => { const s = S(); s.c[k] = (s.c[k] || 0) + (n == null ? 1 : n); return s.c[k]; };
  const nm = (b) => (D.items[b] ? D.items[b].n : b);
  const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);

  // ---------- незнакомцы ----------
  Life.stranger = function (sex) {
    sex = sex || (rnd() < 0.5 ? 'm' : 'f');
    const first = pick(sex === 'f' ? E.N.female : E.N.male);
    return { first, sex, look: pick(sex === 'f' ? STR_F : STR_M) };
  };
  const STR_M = ['сутулый старик', 'рыжий парень', 'бородач в заплатанном кафтане', 'тощий юнец', 'дородный мужик', 'седой путник с посохом', 'однорукий ветеран', 'чернявый весельчак', 'мужичок в лаптях', 'хмурый горец'];
  const STR_F = ['старушка в платке', 'рыжая девица', 'усталая женщина с корзиной', 'бойкая торговка', 'девчушка с косичками', 'высокая странница', 'вдова в чёрном', 'смешливая молодуха', 'суровая охотница', 'бледная девушка'];

  // ---------- помощник для событий ----------
  // L — то, через что события трогают мир: дать/отнять, мнение, слава, отложенные последствия
  Life.mk = function (ctx) {
    const P = G.P, m = G.map;
    const L = {
      ctx, s: ctx.s, P, m,
      day, rnd, pick, chance: (p) => rnd() < p,
      luck: (p) => rnd() < p + (P.st.luck || 0) * 0.015,
      stat: (k) => P.st[k] || 0,
      msg: (s, c) => Gm.msg(Life.F(s, ctx.s), c),
      give: (b, q) => { if (b === 'gold') return Gm.give('gold', q || 1); if (!D.items[b]) return null; return Gm.give(b, q || 1); },
      take: (b, q) => Gm.take(b, q || 1),
      has: (b, q) => Gm.count(b) >= (q || 1),
      gold: (n) => { if (n >= 0) { Gm.give('gold', n); return true; } if (P.gold < -n) return false; P.gold += n; Gm.cnt('gold_spent', -n); Gm.msg('−' + (-n) + ' ' + U.plural(-n, 'монета', 'монеты', 'монет'), '#c8a860'); return true; },
      money: () => P.gold,
      fx: (id, min) => { if (D.effects[id]) Gm.fx(id, min || 60); },
      rmfx: (id) => Gm.rmFx(id),
      hurt: (n, why) => Gm.hurtPlayer(Math.max(1, Math.round(n)), why || 'misc'),
      heal: (n) => Gm.healPlayer(n),
      mp: (n) => { P.mp = U.clamp(P.mp + n, 0, P.mmp); },
      hunger: (n) => { P.hunger = U.clamp(P.hunger + n, 0, 100); },
      xp: (n) => Gm.xp(n),
      rep: (n) => { if (m && m.sett >= 0 && G.S.sett[m.sett]) { const ss = G.S.sett[m.sett]; ss.rep = U.clamp((ss.rep || 0) + n, -100, 100); } },
      flag: (k, v) => { const s = S(); s.f = s.f || {}; if (v === undefined) return s.f[k]; s.f[k] = v; return v; },
      cnt, note: (s) => Gm.note(Gm.fmt(s, ctx.s), 'life'),
      later: (days, id, data) => Life.later(days, id, Object.assign({ s: ctx.s }, data || {})),
      place: () => Life.placeName(),
      town: () => !!(m && m.sett >= 0),
      night: () => Gm.night(),
      season: () => Gm.season(),
      weather: () => Gm.weather(),
      npc: ctx.npc || null,
      mem: (id, text, tone) => Life.remember(id, text, tone),
      op: (id, n) => Gm.op(id, n),
      curio: (pool) => Life.curio(pool),
      drop: (b) => { const it = Items.make(b); if (it) Gm.dropItem(P.x, P.y, it); },
      mon: (tid, lvl) => { try { return Gm.placeMon(m, tid, lvl || (m.spawn ? m.spawn.danger : 2)); } catch (e) { return null; } },
      end: (k) => { if (Gm.ending) Gm.ending(k); },
      chron: (s) => { try { Gm.chron(Gm.fmt(s, ctx.s)); } catch (e) { /* */ } },
      rumor: (s) => Life.addRumor(Gm.fmt(s, ctx.s)),
      sex: () => P.sex,
    };
    return L;
  };
  // текст события: имя и облик встречного, род — по встречному {…|…} и по тебе […|…]
  Life.F = function (s, who) {
    if (s == null) return '';
    s = String(s);
    if (who) s = s.replace(/\$s\b/g, who.first).replace(/\$look/g, who.look || 'незнакомец');
    return Gm.fmt(s, who || { sex: 'm' });
  };
  // итог действия с вещью: текст — во всплывающее окно, { next } — продолжение истории
  Life.res = function (title, r) {
    if (!r) return;
    const UI = E.UI;
    if (typeof r === 'object' && r.next) { const ev = (LD.chains && LD.chains[r.next]) || (LD.evById && LD.evById[r.next]); if (ev) { if (r.t && UI && UI.t) UI.popup(title, Gm.fmt(r.t), { then: () => Life.show(ev) }); else Life.show(ev); } return; }
    if (UI && UI.t) UI.popup(title, Gm.fmt(String(r))); else Gm.msg(Gm.fmt(String(r)));
  };
  Life.placeName = function () {
    const m = G.map;
    if (m && m.sett >= 0 && G.W.settlements[m.sett]) return G.W.settlements[m.sett].loc || G.W.settlements[m.sett].n || 'городок';
    const r = Gm.region();
    return r ? (r.n || 'эти края') : 'эти края';
  };
  // где мы: по этому событию решают, случиться ли им здесь
  Life.where = function () {
    const m = G.map, P = G.P;
    if (!m || !P) return {};
    const t = m.tiles[P.y * m.w + P.x];
    const w = {};
    w.town = m.sett >= 0 && !m.dim;
    w.indoor = !!TL[t].indoor;
    w.wild = m.kind === 'over' && m.sett < 0;
    w.dungeon = m.kind === 'dun' || (!m.outdoor && m.sett < 0 && !m.dim);
    w.dim = !!m.dim;
    w.road = t === T.ROAD || t === T.COBBLE || t === T.BRIDGE;
    w.water = Gm.nearWater(P.x, P.y, 3);
    w.coast = m.biome === 'coast' || (w.water && m.kind === 'over');
    w.forest = ['forest', 'ancient'].includes(m.biome);
    w.mountain = ['mountain', 'tundra', 'ice'].includes(m.biome);
    w.desert = m.biome === 'desert';
    w.swamp = m.biome === 'swamp';
    w.night = Gm.night();
    w.day = !w.night;
    w.outside = !w.indoor && !w.dungeon;
    w.any = true;
    w.inn = w.indoor && w.town && m.ents.some((e) => e.npc != null && E.Sim.job(e.npc) === 'innkeeper' && U.dist(e.x, e.y, P.x, P.y) < 12);
    w.npcs = m.ents.filter((e) => e.npc != null && e.kind === 'npc' && !e.hostile && !e.dead && !e.asleep && U.dist(e.x, e.y, P.x, P.y) < 9);
    w.biome = m.biome;
    return w;
  };
  Life.danger = function () { const m = G.map, P = G.P; return m.ents.some((e) => e.hostile && !e.dead && U.dist(e.x, e.y, P.x, P.y) < 12); };

  // ---------- память жителей о твоих поступках ----------
  Life.remember = function (id, text, tone) {
    if (id == null) return;
    const s = S();
    s.mem[id] = s.mem[id] || [];
    s.mem[id].push({ t: G.S.time, s: text, v: tone || 0 });
    if (s.mem[id].length > 6) s.mem[id].shift();
    try { E.Sim.mem(id, { k: 'life', s: text }); } catch (e) { /* */ }
    if (tone) Gm.op(id, tone);
  };
  Life.addRumor = function (s) { const r = S().rum; if (!r.includes(s)) r.push(s); if (r.length > 12) r.shift(); };

  // ---------- отложенные последствия ----------
  Life.later = function (days, id, data) {
    S().later.push({ at: G.S.time + Math.round(days * 1440 * (0.8 + rnd() * 0.4)), id, d: data || {} });
  };
  Life.runLater = function () {
    const s = S(), now = G.S.time;
    const due = s.later.filter((x) => x.at <= now);
    if (!due.length) return false;
    const x = due[0];
    const ev = LD.chains && LD.chains[x.id];
    if (!ev) { s.later.splice(s.later.indexOf(x), 1); return false; }
    const w = Life.where();
    // цепочке может понадобиться определённое место — тогда подождёт
    if (ev.at && !ev.at.split('|').some((k) => w[k])) { if (now - x.at > 1440 * 30) s.later.splice(s.later.indexOf(x), 1); return false; }
    s.later.splice(s.later.indexOf(x), 1);
    Life.show(ev, { s: x.d.s || Life.stranger(), d: x.d, chain: 1 });
    return true;
  };

  // ---------- показать событие ----------
  Life.show = function (ev, ctx) {
    const UI = E.UI;
    ctx = ctx || {};
    ctx.s = ctx.s || Life.stranger(ev.sex);
    const L = Life.mk(ctx);
    const F = (s) => Life.F(typeof s === 'function' ? s(L) : s, ctx.s);
    const text = F(ev.text);
    let opts = (typeof ev.opts === 'function' ? ev.opts(L) : ev.opts) || [];
    opts = opts.filter((o) => !o.if || o.if(L));
    if (!UI || !UI.t || !opts.length) { Gm.msg(text, '#d8c8a0'); return; }
    S().seen[ev.id] = day();
    cnt('events');
    const title = F(ev.title || ev.n || 'Встреча');
    UI.list({ title, header: text, w: 74, onEsc: () => { const o = opts[opts.length - 1]; if (o && !o.noesc) done(o); }, items: opts.map((o) => ({ t: F(o.t), c: o.c, f: () => { UI.pop(); done(o); return 'keep'; } })) });
    function done(o) {
      let r = null;
      try { r = o.f ? o.f(L) : null; } catch (e) { console.warn('life event', ev.id, e); }
      if (r && typeof r === 'object' && r.next) {
        const nx = LD.chains[r.next] || LD.evById[r.next];
        if (r.t) UI.popup(title, F(r.t), { then: () => nx && Life.show(nx, ctx) });
        else if (nx) Life.show(nx, ctx);
        return;
      }
      if (r) UI.popup(title, F(r));
      UI.render();
    }
  };

  // ---------- выбор события: где, когда, как часто ----------
  Life.pickEvent = function (w, force) {
    const s = S(), d = day(), list = LD.events || [];
    const pool = [];
    let tw = 0;
    for (const ev of list) {
      if (ev.min && d < ev.min) continue;
      if (ev.once && s.seen[ev.id] != null) continue;
      if (s.seen[ev.id] != null && d - s.seen[ev.id] < (ev.cd || 25)) continue;
      if (ev.at && !ev.at.split('|').some((k) => w[k])) continue;
      if (ev.not && ev.not.split('|').some((k) => w[k])) continue;
      if (ev.season != null && ev.season !== Gm.season()) continue;
      let ok = true;
      if (ev.cond) { try { ok = ev.cond(Life.mk({ s: null }), w); } catch (e) { ok = false; } }
      if (!ok) continue;
      const wt = ev.w == null ? 1 : ev.w;
      pool.push([ev, wt]); tw += wt;
    }
    if (!pool.length) return null;
    let r = rnd() * tw;
    for (const [ev, wt] of pool) { r -= wt; if (r <= 0) return ev; }
    return pool[pool.length - 1][0];
  };
  Life.hour = function () {
    const P = G.P, m = G.map, UI = E.UI;
    if (!P || P.dead || P.ended || !m || G.ff) return;
    if (UI && UI.top && UI.top() && UI.top().name !== 'game') return;
    if (P.asleep || Life.adv > 0 || Life.danger()) return;
    const s = S();
    if (Life.runLater()) return;
    const w = Life.where();
    // мелкие подробности мира — просто строчкой
    if (rnd() < (w.town ? 0.22 : 0.16) && LD.flavor) Life.flavor(w);
    if (w.npcs.length >= 2 && rnd() < 0.12) { if (Life.scene && Life.scene(w)) return; }
    // встреча с выбором
    if (G.S.time - (s.last || 0) < 60 * 5) return;
    let p = w.town ? 0.07 : w.wild ? 0.075 : w.dungeon ? 0.035 : 0.05;
    if (Gm.hasFx('luckbuff')) p *= 1.2;
    if (rnd() > p) return;
    const ev = Life.pickEvent(w);
    if (!ev) return;
    s.last = G.S.time;
    Life.show(ev);
  };
  Life.flavor = function (w) {
    const keys = [];
    for (const k in LD.flavor) if (k.split('|').every((x) => x === 'any' || w[x])) keys.push(k);
    if (!keys.length) return;
    const lines = LD.flavor[pick(keys)];
    const s = S();
    s.fl = s.fl || [];
    let line = null;
    for (let k = 0; k < 6; k++) { const c = pick(lines); if (!s.fl.includes(c)) { line = c; break; } }
    if (!line) return;
    s.fl.push(line); if (s.fl.length > 40) s.fl.shift();
    Gm.msg(Gm.fmt(line), '#a8b0a0');
  };
  // пока время проматывается (сон, рыбалка, дорога) — не до встреч
  Life.adv = 0;
  const adv0 = E.Sim.advance;
  E.Sim.advance = function (min) { const long = min > 60; if (long) Life.adv++; try { return adv0.apply(this, arguments); } finally { if (long) Life.adv--; } };
  const rest0 = Gm.rest;
  Gm.rest = function () { Life.adv++; try { return rest0.apply(this, arguments); } finally { Life.adv--; } };
  const ph0 = Gm.playerHour;
  Gm.playerHour = function () {
    const r = ph0.apply(this, arguments);
    try { Life.hour(); } catch (e) { console.warn('life hour', e); }
    return r;
  };

  // ---------- случайная диковина ----------
  Life.curio = function (pool) {
    const P = LD.loot;
    let list = P[pool || 'junk'] || P.junk;
    let b = pick(list);
    if (b === 'lost') b = pick(P.lost);
    return D.items[b] ? b : 'holed_coin';
  };

  // =================== ВЕЩИ ===================
  // осмотреть внимательно — открыть историю; иногда — секрет
  Life.examine = function (it) {
    const b = D.items[it.b] || {};
    const lines = [];
    if (b.lore && !it.seen) { it.seen = 1; cnt('examined'); }
    if (b.lore) lines.push(b.lore);
    const sec = LD.secret && LD.secret[it.b];
    if (sec && sec.look) { const r = sec.look(it, Life.mk({})); if (r) lines.push(r); }
    if (!lines.length) {
      // даже у обычной вещи иногда находится подробность
      const h = U.hash(it.u || 1, it.b.length);
      lines.push(LD.plainLook ? LD.plainLook[h % LD.plainLook.length].replace('$n', lc(Items.name(it))) : 'Ничего особенного.');
      if (!it.lookFound && rnd() < 0.04) { it.lookFound = 1; const c = Life.curio('lost'); lines.push('…и в складке, где никто не догадался бы посмотреть, — ' + lc(nm(c)) + '.'); Gm.give(c); cnt('found_in_things'); }
    }
    E.UI.popup(Items.name(it), Gm.fmt(lines.join('\n\n')));
    Gm.endTurn(2);
  };
  // разломать — что внутри
  const BREAK = {
    music_box: ['gears', 'mysterious_letter'], broken_clock: ['gears'], pocket_watch: ['gears', 'gears'], locked_box: ['@box'], empty_hourglass: ['@sand'],
    clockwork_beetle: ['gears', 'gears'], weathercock: ['nails'], birdcage: ['wood'], owl_stuffed: ['owl_feather', 'feather'], snuffbox: ['old_coin'],
    fake_crown: ['mirror_shard'], toy_horse: ['wood'], map_plate: ['map_scrap'], skull_lamp: ['skull', 'candle'], bottle_letter: ['@letter'], doll: ['linen_thread'],
    broken_spyglass: ['burning_lens'], wooden_leg: ['wood'], dented_helm: ['iron_ore'], kolobok: ['crumbs'], surprise_pie: ['@pie'], time_shard: ['@time'],
  };
  Life.canBreak = (it) => !!BREAK[it.b];
  Life.breakIt = function (it) {
    const out = BREAK[it.b];
    Gm.take(it.b, 1);
    const L = Life.mk({});
    const got = [];
    for (const o of out) {
      if (o === '@box') { const r = rnd(); if (r < 0.35) { Gm.give('gold', 10 + Math.floor(rnd() * 40)); got.push('монеты'); } else if (r < 0.7) { const c = Life.curio(rnd() < 0.3 ? 'rare' : 'junk'); Gm.give(c); got.push(lc(nm(c))); } else { got.push('пустоту и обломки — внутри было что-то стеклянное, теперь это осколки'); } continue; }
      if (o === '@sand') { got.push('горсть невидимого песка, который тут же уносит ветер. На миг тебе кажется, что ты помолодел[|а] на минуту'); continue; }
      if (o === '@letter') { got.push('письмо: «' + pick(LD.bottleLetters || ['Помогите']) + '»'); if (rnd() < 0.3) { Gm.give('map_scrap'); got.push('обрывок карты'); } continue; }
      if (o === '@pie') { got.push(pieSurprise(L)); continue; }
      if (o === '@time') { Gm.fx('haste', 60); got.push('мгновение вокруг застыло — капли висят в воздухе, птица замерла на взмахе. Ты успеваешь сделать три шага, пока мир не спохватился'); continue; }
      if (D.items[o]) { Gm.give(o, 1, true); got.push(lc(nm(o))); }
    }
    Gm.msg('Ты разламываешь: ' + lc(Items.name(it)) + '.', '#c0a080');
    E.UI.popup('Разломать', Gm.fmt('Внутри: ' + got.join('; ') + '.'));
    cnt('broken');
    Gm.endTurn(3);
  };
  function pieSurprise(L) {
    const r = rnd();
    if (r < 0.25) { Gm.give('gold', 5); return 'запечённая монетка — к богатству!'; }
    if (r < 0.4) { Gm.give('silver_ring'); return 'серебряное колечко. Пекарь, видно, кого-то сватает'; }
    if (r < 0.55) { L.hurt(2); return 'камешек. Хрусь. Зуб цел, но обидно'; }
    if (r < 0.7) { Gm.fx('luckbuff', 240); return 'бобовое зёрнышко — по обычаю, к удаче на весь день'; }
    if (r < 0.8) { Gm.give('mysterious_letter'); return 'записка в вощёной бумаге'; }
    return 'просто капуста. Очень вкусная капуста';
  }
  // починить: сломанное снова служит (у кого есть шестерёнки, гвозди или нитки)
  Life.canFix = function (it) {
    if (it.b === 'broken_clock' || it.b === 'clockwork_beetle' && it.wound === 0) return Gm.has('gears');
    if (it.b === 'broken_spyglass') return Gm.has('burning_lens') || Gm.has('mirror_shard');
    if (it.mw && it.wr < it.mw * 0.5 && it.wr > 0) return Gm.has('nails') || Gm.has('linen_thread') || Gm.has('hide');
    return false;
  };
  Life.fix = function (it) {
    if (it.b === 'broken_clock') { Gm.take('gears', 1); Gm.removeItem(it); Gm.give('pocket_watch'); E.UI.popup('Починить', 'Ты разбираешь часы, чистишь, ставишь новые шестерёнки. Тик-так. Они идут!'); cnt('fixed'); Gm.endTurn(20); return; }
    if (it.b === 'broken_spyglass') { if (!Gm.take('burning_lens', 1)) Gm.take('mirror_shard', 1); Gm.removeItem(it); Gm.give('a_spyglass'); E.UI.popup('Починить', 'Новая линза встаёт в оправу. Мир снова целый — и очень далёкий.'); cnt('fixed'); Gm.endTurn(20); return; }
    const mat = Gm.has('nails') ? 'nails' : Gm.has('linen_thread') ? 'linen_thread' : 'hide';
    Gm.take(mat, 1);
    const k = Math.round(it.mw * (0.25 + rnd() * 0.2));
    it.wr = Math.min(it.mw, it.wr + k);
    it.mw = Math.max(10, Math.round(it.mw * 0.95));
    Gm.msg('Ты чинишь как умеешь: ' + lc(Items.name(it)) + '. Держится — на честном слове и ' + (mat === 'nails' ? 'гвоздях' : mat === 'hide' ? 'заплатке из кожи' : 'нитках') + '.', '#c0d0a0');
    cnt('fixed'); Gm.calc(); Gm.endTurn(15);
  };
  // соединить с чем-то
  Life.combosFor = function (it) {
    const out = [];
    for (const c of LD.combos) {
      if (!D.items[c[0]] || !D.items[c[1]]) continue;
      if (c[0] === it.b && Gm.has(c[1]) && (c[0] !== c[1] || Gm.count(c[0]) >= 2)) out.push({ c, other: c[1] });
      else if (c[1] === it.b && c[0] !== c[1] && Gm.has(c[0])) out.push({ c, other: c[0] });
    }
    return out;
  };
  Life.combine = function (it, cb) {
    const [a, b, res, text, useB] = cb.c;
    const sec = LD.secret && LD.secret['combo:' + a + '+' + b];
    if (res) { Gm.take(a, 1); if (useB !== 0) Gm.take(b, 1); Gm.give(res); }
    else if (useB === undefined) { /* ничего не тратится */ }
    const extra = sec ? sec(Life.mk({})) : '';
    E.UI.popup('Соединить', Gm.fmt(text + (extra ? '\n\n' + extra : '')));
    const s = S(); s.combos = s.combos || {};
    if (!s.combos[a + '+' + b]) { s.combos[a + '+' + b] = 1; cnt('combos_found'); Gm.xp(5); }
    Life.checkCollections();
    Gm.endTurn(3);
  };

  // =================== КОЛЛЕКЦИИ ===================
  Life.checkCollections = function () {
    const s = S();
    for (const k in LD.collections) {
      const c = LD.collections[k];
      if (s.col[k]) continue;
      if (c.need.every((b) => Gm.has(b))) {
        s.col[k] = day();
        const P = G.P;
        for (const st in c.bonus) P.base[st] = (P.base[st] || 0) + c.bonus[st];
        Gm.calc();
        Gm.msg('Коллекция собрана: «' + c.n + '»!', '#ffe0a0');
        if (E.UI && E.UI.t) E.UI.popup('Коллекция: ' + c.n, Gm.fmt(c.reward + '\n\n(Навсегда: ' + Object.keys(c.bonus).map((x) => E.STATN[x] + ' +' + c.bonus[x]).join(', ') + '. Вещи остаются у тебя.)'));
        cnt('collections');
      }
    }
  };
  const give0 = Gm.give;
  Gm.give = function (b, q, silent) {
    const r = give0.apply(this, arguments);
    const id = typeof b === 'string' ? b : b && b.b;
    if (id && D.items[id] && D.items[id].col) { const s = S(); s.colSeen = s.colSeen || {}; if (!s.colSeen[id]) { s.colSeen[id] = 1; const ck = D.items[id].col; const c = LD.collections[ck]; if (c && !silent) Gm.msg('(Это для коллекции «' + c.n + '»: ' + c.need.filter((x) => Gm.has(x)).length + ' из ' + c.need.length + '.)', '#d0c090'); } setTimeout(() => { try { Life.checkCollections(); } catch (e) { /* */ } }, 0); }
    if (r && typeof r === 'object' && D.items[r.b] && D.items[r.b].perish && !r.t0) r.t0 = G.S.time;
    return r;
  };

  // =================== ЕДА ===================
  const eat0 = Gm.eat;
  Gm.eat = function (it) {
    const b = D.items[it.b] || {};
    if (b.inedible) { Gm.msg('Это не едят. Это продают. Или любуются.'); return; }
    const L = Life.mk({});
    const stale = b.perish && it.t0 && G.S.time - it.t0 > b.perish * 1440;
    const pre = LD.secret && LD.secret['eat:' + it.b];
    if (pre) { const r = pre(it, L); if (r === 'stop') return; }
    const r = eat0.apply(this, arguments);
    if (b.fx && D.effects[b.fx[0]]) Gm.fx(b.fx[0], b.fx[1]);
    if (b.spoilt || stale) {
      const p = b.spoilt ? 0.6 : 0.35;
      if (rnd() < p) { Gm.fx('nausea', 120); if (rnd() < 0.4) Gm.fx('poison', 15); Gm.msg(stale ? 'Несвежее. Ох, зря.' : 'Желудок сворачивается в узел.', '#b0a060'); }
      else Gm.msg(stale ? 'Чуть подкисло, но сошло.' : 'Обошлось. В этот раз.', '#b0a080');
    }
    if (b.spice) Gm.msg(pick(['Ты ешь приправу ложкой. Глаза слезятся, а сытости — ноль. Её кладут в котёл.', 'Голой приправой сыт не будешь. В котелок бы её.']), '#a09080');
    const tags = b.tags || [];
    // вкусы и настроение: сладкое радует, острое бодрит, хмельное веселит
    if (tags.includes('sweet') && rnd() < 0.35) Gm.fx('joy', 30);
    if (tags.includes('fancy')) { cnt('fancy_eaten'); if (rnd() < 0.5) Gm.msg(pick(['Вот это — еда! Не то что сухари.', 'Ты жуёшь медленно, чтобы запомнить вкус.', 'Такое едят нечасто. Ты закрываешь глаза.']), '#e0d0a0'); }
    if (tags.includes('vile') && !b.spoilt && rnd() < 0.3) Gm.msg(pick(['На любителя. Ты, кажется, не любитель.', 'Лицо само кривится.', 'Ты проглатываешь, не дыша.']), '#a0a080');
    // память вкусов: первая проба
    const s = S(); s.tasted = s.tasted || {};
    if (!s.tasted[it.b] && LD.ids && LD.ids.includes(it.b)) { s.tasted[it.b] = 1; const n = cnt('tasted'); if (n === 10 || n === 25 || n === 50) { Gm.msg('Гурман: ты попробовал[|а] уже ' + n + ' новых вкусов.', '#ffe0a0'); Gm.xp(n); if (n === 50) Gm.fx('luckbuff', 1440); } }
    return r;
  };
  const name0 = Items.name;
  Items.name = function (it) {
    let n = name0.apply(this, arguments);
    const b = it && D.items[it.b];
    if (b && b.perish && it.t0 && G.S && G.S.time - it.t0 > b.perish * 1440) n += ' (несвежее)';
    return n;
  };

  // ---------- оберег, кольцо, что не снимается ----------
  const fx0 = Gm.fx;
  Gm.fx = function (id, dur, data) {
    const d = D.effects[id];
    if (d && d.kind === 'curse' && G.P && Gm.has('ward_doll') && !Gm.hasFx(id)) {
      Gm.take('ward_doll', 1);
      Gm.msg('Кукла-оберег вспыхивает у тебя в сумке и рассыпается пеплом. «' + d.n + '» прошло мимо.', '#e0c0ff');
      cnt('ward_saved');
      return;
    }
    return fx0.apply(this, arguments);
  };
  const eq0 = Gm.equip;
  Gm.equip = function (it) {
    const P = G.P;
    if (it && it.b === 'stuck_ring') {
      const on = Object.keys(P.eq).some((k) => P.eq[k] === it);
      if (on && !it.freed) { Gm.msg('Кольцо не снимается. Палец распух, а камень будто смеётся. Сделай доброе дело — бескорыстно.', '#c0a0c0'); return; }
      if (!on && !it.worn) { it.worn = 1; Gm.msg('Кольцо садится как влитое. Слишком как влитое.', '#c0a0c0'); }
    }
    return eq0.apply(this, arguments);
  };
  Life.goodDeed = function () {
    const P = G.P;
    for (const k in P.eq) { const x = P.eq[k]; if (x && x.b === 'stuck_ring' && !x.freed) { x.freed = 1; Gm.msg('Кольцо вдруг легко скользит по пальцу. Его можно снять. Но удача, кажется, остаётся с ним.', '#c0e0a0'); } }
    cnt('good_deeds');
  };

  // =================== МЕНЮ ВЕЩИ ===================
  E.UI && (function () {
    const UI = E.UI;
    const im0 = UI.itemMenu;
    UI.itemMenu = function (it) {
      im0.apply(this, arguments);
      const s = UI.top();
      if (!s || !s.o || !Array.isArray(s.o.items)) return;
      const add = [];
      const wrap = (t, f) => ({ t, f: () => { UI.pop(); UI.pop(); f(); return 'keep'; } });
      const b = D.items[it.b] || {};
      add.push(wrap('Рассмотреть внимательно', () => Life.examine(it)));
      const sec = LD.secret && LD.secret[it.b];
      if (sec && sec.use && !(b.t === 'food')) add.push(wrap(sec.useT || 'Попробовать…', () => { const nm0 = Items.name(it); Life.res(nm0, sec.use(it, Life.mk({}))); Gm.endTurn(2); }));
      if (sec && sec.alt) add.push(wrap(sec.altT || 'Ещё…', () => { const nm0 = Items.name(it); Life.res(nm0, sec.alt(it, Life.mk({}))); Gm.endTurn(2); }));
      for (const cb of Life.combosFor(it)) add.push(wrap('Соединить с: ' + lc(nm(cb.other)), () => Life.combine(it, cb)));
      if (Life.canBreak(it)) add.push(wrap('Разломать', () => UI.confirm('Разломать «' + Items.name(it) + '»? Назад не собрать.', () => Life.breakIt(it))));
      if (Life.canFix(it)) add.push(wrap('Починить самому', () => Life.fix(it)));
      if (b.t === 'food' && !b.drink && !b.inedible) add.push(wrap('Понюхать', () => { const st = b.perish && it.t0 && G.S.time - it.t0 > b.perish * 1440; UI.popup('Понюхать', Gm.fmt(b.spoilt ? 'Фу. Это есть не надо.' : st ? 'Подозрительно. Вроде ещё ничего… или уже нет.' : pick(LD.smells || ['Пахнет едой.']))); }));
      if (b.t === 'food' && Gm.nearFire && Gm.nearFire(1) && ['egg', 'dough', 'moldy_bread', 'meat_raw', 'fish_raw'].includes(it.b)) add.push(wrap('Подержать над огнём', () => Life.roastQuick(it)));
      // вставить перед «Осмотреть»
      const k = s.o.items.findIndex((x) => /Осмотреть/.test(x.t));
      s.o.items.splice(k < 0 ? s.o.items.length - 1 : k, 0, ...add);
    };
  })();
  Life.roastQuick = function (it) {
    const to = { egg: 'boiled_egg', dough: 'rusk', moldy_bread: 'rusk', meat_raw: 'meat_cooked', fish_raw: 'fish_cooked' }[it.b];
    Gm.take(it.b, 1);
    if (rnd() < 0.15) { Gm.give('burnt'); Gm.msg('Передержал[|а]. Угли.', '#a08060'); }
    else { Gm.give(to); Gm.msg(it.b === 'moldy_bread' ? 'Плесень прогорела. Получился сухарь — почти честный.' : 'На палочке, над огнём — как в детстве.', '#d0b080'); }
    Gm.endTurn(5);
  };

  // =================== ИСПОЛЬЗОВАТЬ ===================
  const use0 = Gm.use;
  Gm.use = function (it) {
    const sec = LD.secret && LD.secret[it.b];
    const b = D.items[it.b] || {};
    if (sec && sec.use && b.t !== 'food') { const nm0 = Items.name(it); Life.res(nm0, sec.use(it, Life.mk({}))); Gm.endTurn(2); return; }
    if (b.cur && !b.s) { Gm.msg(Gm.fmt(pick(LD.fiddle || ['Ты вертишь вещицу в руках.']).replace('$n', lc(Items.name(it))))); Gm.endTurn(1); return; }
    return use0.apply(this, arguments);
  };

  // =================== ЛАВКИ, СУНДУКИ, НАХОДКИ ===================
  const SH = E.Dlg && E.Dlg.SHOP;
  if (SH) {
    const push = (k, arr) => { if (SH[k]) for (const b of arr) if (D.items[b]) SH[k].push(b); };
    push('junk', LD.loot.junk); push('junk', LD.loot.junk.slice(0, 12));
    push('inn', LD.loot.inn);
    push('general', ['flour', 'egg', 'butter', 'vinegar', 'pickles', 'sausage', 'lard', 'ink', 'quill', 'lilac_soap', 'sunflower_seeds', 'candy_rooster', 'field_rations']);
    push('bakery', LD.loot.bakery);
    push('fish', ['herring', 'dried_roach', 'red_caviar', 'fish_pie', 'salted_jelly']);
    push('herbs', ['herbal_tea', 'dandelion_tea', 'nettle_brew', 'bitter_root', 'horseradish', 'mustard', 'caraway', 'poppy_seeds']);
    push('hunter', ['lard', 'sausage', 'blood_sausage', 'feather_jay', 'feather_raven', 'yeti_tuft']);
    push('caravan', LD.loot.exotic); push('caravan', ['figurine_dragon', 'coin_sun', 'feather_peacock', 'vanilla', 'saffron', 'cinnamon', 'pepper', 'cloves', 'sugar_loaf']);
    push('witch', ['ward_doll', 'tarot', 'hagstone', 'tear_vial', 'wolf_berries', 'bitter_root', 'memory_knot']);
    push('magic', ['selfquill', 'empty_hourglass', 'crooked_compass', 'tuning_fork']);
    push('fair', ['candy_rooster', 'gingerbread', 'fake_crown', 'cheat_dice', 'tarot', 'toy_horse', 'clay_whistle', 'chestnuts']);
  }
  const oc0 = Gm.openChest;
  Gm.openChest = function (i, x, y) {
    const m = G.map, c = m.chests[i];
    if (c && !c.opened && !c.lifeAdd) {
      c.lifeAdd = 1;
      const r = U.rng(G.W.seed, 'lifech', m.key, i);
      if (r.chance(0.3)) c.items.push({ b: Life.curio(r.chance(0.15) ? 'rare' : r.chance(0.5) ? 'junk' : 'lost') });
      if (r.chance(0.2)) c.items.push({ b: r.pick(LD.loot.market.concat(LD.loot.inn)) });
    }
    return oc0.apply(this, arguments);
  };
  const ga0 = Gm.gather;
  Gm.gather = function (x, y) {
    const r = ga0.apply(this, arguments);
    if (rnd() < 0.04) { const b = Life.curio('wild'); Gm.give(b); Gm.msg('В траве что-то блеснуло.', '#d0c090'); }
    return r;
  };
  if (Gm.dig) { const dg0 = Gm.dig; Gm.dig = function (f, x, y) { const r = dg0.apply(this, arguments); if (rnd() < 0.12) { Gm.give(pick(['stone_snail', 'fossil_fern', 'fossil_fish', 'ammonite', 'amber_bug', 'coin_dead', 'button_bone', 'giant_tooth'])); Gm.msg('Лопата звякает о что-то маленькое.', '#c0b090'); } return r; }; }
})(window.EOF);
