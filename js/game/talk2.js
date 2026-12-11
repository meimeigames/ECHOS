'use strict';
// Беседы: темы с ветками и уточнениями, ответы зависят от характера, ремесла, настроения и отношения.
// Тон ответа (шутка, грубость, теплота, флирт, хитрость) по-разному действует на разных людей.
// Проверки убеждения. Жители сами задают вопросы, запоминают ответы и замечают, когда врёшь.
(function (E) {
  const D = E.D, G = E.G, Gm = E.Gm, U = E.U, Dlg = E.Dlg;
  const TD = D.deep = D.deep || { topics: [], ask: [], recall: [], open: [] };
  const rnd = Math.random;
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const day = () => Math.floor(G.S.time / 1440);
  const T = E.Talk = {};

  // ---------- состояние ----------
  const st = T.st = () => (G.S.deep = G.S.deep || { npc: {}, me: {}, lies: 0, told: {} });
  const nst = T.nst = (id) => { const s = st(); return (s.npc[id] = s.npc[id] || { done: {}, ans: {}, asked: {}, n: 0 }); };

  // ---------- характер: к какому складу относится житель ----------
  const GRP = { kind: 'warm', cheerful: 'warm', chatty: 'warm', honest: 'warm', grumpy: 'cold', suspicious: 'cold', gloomy: 'cold', proud: 'cold', greedy: 'cold', shy: 'shy', coward: 'shy', lazy: 'shy', dreamer: 'odd', curious: 'odd', drunk: 'odd', liar: 'odd', pious: 'pious', brave: 'warm', hard: 'warm' };
  T.grp = (n) => { for (const t of n.traits || []) if (GRP[t]) return GRP[t]; return '_'; };

  // ---------- контекст для подстановок ----------
  T.ctx = function (e) {
    const id = e.npc, n = Gm.npc(id), job = E.Sim.job(id), j = D.jobs[job] || {};
    const sid = E.Sim.settOf(id);
    const fam = (E.Sim.famOf(id) || []).filter((x) => E.Sim.isAlive(x)).map((x) => Gm.npc(x).first);
    const dead = (E.Sim.famOf(id) || []).filter((x) => !E.Sim.isAlive(x)).map((x) => Gm.npc(x).first);
    const sett = sid >= 0 ? G.W.settlements[sid] : null;
    let ruler = '';
    try { const ss = sid >= 0 ? G.S.sett[sid] : null; const f = ss && G.W.factions.find((x) => x.id === ss.fac); const rid = f && G.S.fac[f.id].ruler; if (rid != null) ruler = Gm.npc(rid).first; } catch (er) { /* */ }
    return {
      e, id, n, job, sex: n.sex, tr: n.traits || [], grp: T.grp(n), op: Gm.opinion(id), age: E.Sim.age(id),
      jobw: j[n.sex] || j.m || 'житель', town: sett ? (sett.name || sett.nom || 'эти края') : 'эти края', townloc: sett ? sett.loc : 'здесь',
      fam, dead, fear: D.fears[n.fear] || 'темноты', habit: (D.habits[n.habit] || ['живёт как живётся'])[0],
      season: ['весна', 'лето', 'осень', 'зима'][Gm.season()] || 'весна', weather: Gm.weather(), night: Gm.night(), ruler: ruler || 'наш правитель',
      adult: E.Sim.age(id) >= 18 && job !== 'child' && Gm.age() >= 18,
    };
  };
  const SEAS_GEN = { 'весна': 'весны', 'лето': 'лета', 'осень': 'осени', 'зима': 'зимы' };
  T.fill = function (s, c) {
    if (s == null) return '';
    s = String(s)
      .replace(/\$name/g, c.n.first).replace(/\$me/g, G.P.name || 'путник')
      .replace(/\$job/g, c.jobw).replace(/\$townloc/g, c.townloc).replace(/\$town/g, c.town)
      .replace(/\$fam/g, c.fam[0] || 'сестра').replace(/\$fam2/g, c.fam[1] || c.fam[0] || 'брат').replace(/\$dead/g, c.dead[0] || 'отец')
      .replace(/\$fear/g, c.fear).replace(/\$habit/g, c.habit).replace(/\$seasonG/g, SEAS_GEN[c.season]).replace(/\$season/g, c.season)
      .replace(/\$ruler/g, c.ruler).replace(/\$age/g, String(c.age));
    return Gm.fmt(s, c.n);
  };
  // ответ: строка, список, функция или словарь по складу характера / чертам / ремеслу
  T.val = function (a, c, seed) {
    for (let k = 0; k < 6 && a != null; k++) {
      if (typeof a === 'function') { a = a(c); continue; }
      if (Array.isArray(a)) { a = seed != null ? a[U.hash(seed, k) % a.length] : pick(a); continue; }
      if (typeof a === 'object') {
        let v;
        for (const t of c.tr) if (a[t]) { v = a[t]; break; }
        if (v == null && a[c.job]) v = a[c.job];
        if (v == null && a[c.grp]) v = a[c.grp];
        if (v == null) v = a._;
        a = v; continue;
      }
      return a;
    }
    return a;
  };

  // ---------- тон: как люди принимают шутку, грубость, теплоту ----------
  const TONE = {
    joke: { c: '#e8d890', warm: 2, cold: -1, shy: 1, odd: 2, pious: 0, _: 1, cheerful: 3, gloomy: -2, proud: -2 },
    rude: { c: '#e09080', warm: -4, cold: -2, shy: -5, odd: -2, pious: -4, _: -3, proud: -7, brave: -1, grumpy: 0 },
    kind: { c: '#a8e0a8', warm: 2, cold: 1, shy: 3, odd: 1, pious: 2, _: 1, suspicious: 0 },
    flirt: { c: '#f0a8c8', warm: 1, cold: -2, shy: -1, odd: 1, pious: -3, _: 0 },
    smart: { c: '#a8c8f0', warm: 1, cold: 2, shy: 1, odd: 2, pious: 1, _: 1, curious: 3, proud: 2 },
    lie: { c: '#c8a8f0', _: 0 },
    pray: { c: '#e0d0ff', pious: 4, _: 0, odd: -1 },
  };
  const toneDelta = (tone, c) => { const t = TONE[tone]; if (!t) return 0; for (const x of c.tr) if (t[x] != null) return t[x]; return t[c.grp] != null ? t[c.grp] : t._; };
  T.react = function (tone, c, d) {
    if (tone === 'rude' && d < -2) return pick(['*морщится*', '*сжимает губы*', '*смотрит исподлобья*', '*отворачивается*']);
    if (tone === 'joke' && d > 1) return pick(['*смеётся*', '*фыркает от смеха*', '*улыбается до ушей*']);
    if (tone === 'joke' && d < 0) return pick(['*не улыбается*', '*вздыхает*']);
    if (tone === 'kind' && d > 1) return pick(['*теплеет взглядом*', '*улыбается*']);
    if (tone === 'flirt' && d > 0) return pick(['*краснеет*', '*прячет улыбку*', '*смеётся, отводя глаза*']);
    if (tone === 'flirt' && d < 0) return pick(['*поднимает бровь*', '*отступает на шаг*']);
    return '';
  };

  // ---------- проверки ----------
  const SK = { cha: ['Обаяние', (P) => (P.st.luck || 5) * 0.4 + (P.st.wil || 0) + (P.st.int || 5) * 0.6], int: ['Разум', (P) => P.st.int || 5], str: ['Сила', (P) => P.st.str || 5], fai: ['Вера', (P) => P.st.fai || 5], luck: ['Удача', (P) => P.st.luck || 5], dex: ['Ловкость', (P) => P.st.dex || 5] };
  T.chance = function (chk, c) { const sk = SK[chk.s] || SK.cha; const v = sk[1](G.P); return U.clamp(0.5 + (v - 5) * 0.07 + c.op / 300 - ((chk.d || 50) - 50) / 100, 0.05, 0.95); };
  T.chkLabel = (chk, c) => (SK[chk.s] || SK.cha)[0] + ' ' + Math.round(T.chance(chk, c) * 100) + '%';

  // ---------- последствия ----------
  T.apply = function (fx, c) {
    if (!fx) return;
    const id = c.id, SO = E.Social;
    if (fx.op) Gm.op(id, fx.op);
    if (SO) { if (fx.tr) SO.tr(id, fx.tr); if (fx.rs) SO.rs(id, fx.rs); if (fx.fe) SO.fe(id, fx.fe); if (fx.love) SO.love(id, fx.love); }
    if (fx.gold) { if (fx.gold > 0) Gm.give('gold', fx.gold); else G.P.gold = Math.max(0, G.P.gold + fx.gold); }
    if (fx.give && D.items[fx.give]) Gm.give(fx.give);
    if (fx.flag) G.S.flags[fx.flag] = 1;
    if (fx.rumor && E.Life) E.Life.addRumor(T.fill(fx.rumor, c));
    if (fx.note) Gm.note(T.fill(fx.note, c));
    if (fx.mem && E.Life) E.Life.remember(id, T.fill(fx.mem, c), 0);
    if (fx.fx) Gm.fx(fx.fx[0], fx.fx[1]);
    if (fx.xp) Gm.xp(fx.xp);
    if (fx.cnt) Gm.cnt(fx.cnt);
  };

  // ---------- узел беседы в вариант ответа ----------
  T.opt = function (node, c, top) {
    // формулировка не прыгает от перерисовки к перерисовке: своя на каждый день и собеседника
    const t = T.fill(T.val(node.t, c, U.hash(c.id, node.id || String(node.t).slice(0, 24), day())), c);
    const o = { t, deep: 1, f: () => T.run(node, c, top) };
    if (node.tone && TONE[node.tone]) o.c = TONE[node.tone].c;
    if (node.chk) o.chk = T.chkLabel(node.chk, c);
    if (node.c) o.c = node.c;
    return o;
  };
  const ok = (node, c) => { try { return !node.if || node.if(c); } catch (er) { return false; } };
  T.run = function (node, c, top) {
    c.op = Gm.opinion(c.id);
    const ns = nst(c.id);
    let a = node.a, fx = node.fx, fol = node.f;
    let pre = '';
    if (node.chk) {
      const win = rnd() < T.chance(node.chk, c);
      if (!win) { a = node.no || 'Нет уж.'; fx = node.nofx; fol = node.nof; pre = ''; } else Gm.cnt('persuaded');
    }
    if (node.tone) {
      const d = toneDelta(node.tone, c);
      if (d) Gm.op(c.id, d);
      pre = T.react(node.tone, c, d);
      if (node.tone === 'rude' && E.Social) E.Social.fe(c.id, 2);
    }
    T.apply(fx, c);
    if (top) { ns.done[top] = day(); ns.n++; if (ns.n % 4 === 0) Gm.op(c.id, 1); Gm.cnt('deep_talks'); }
    let say = T.fill(T.val(a, c), c);
    if (pre) say = pre + ' ' + say;
    const says = [say];
    if (node.a2) says.push(T.fill(T.val(node.a2, c), c));
    let opts = (fol || []).filter((x) => ok(x, c)).map((x) => T.opt(x, c, null));
    // житель сам спрашивает
    if (!opts.length && !node.end && rnd() < 0.28) { const q = T.pickAsk(c); if (q) { says.push(T.fill(T.val(q.q, c), c)); opts = T.askOpts(q, c); } }
    if (node.close) return { say: says, close: 1 };
    return { say: says, opts: opts.length ? opts : null, me: node.me ? T.fill(T.val(node.me, c), c) : undefined };
  };

  // ---------- вопросы жителей ----------
  T.pickAsk = function (c) {
    const ns = nst(c.id);
    const pool = TD.ask.filter((q) => !ns.asked[q.id] && ok(q, c));
    return pool.length ? pick(pool) : null;
  };
  T.askOpts = function (q, c) {
    const ns = nst(c.id), s = st();
    return q.ans.filter((x) => ok(x, c)).map((x) => {
      const o = T.opt({ t: x.t, tone: x.tone, chk: x.chk }, c, null);
      o.f = () => {
        ns.asked[q.id] = day();
        ns.ans[q.id] = x.v;
        let lie = '';
        // ты говорил иное другому — слухи доходят
        const prev = s.me[q.id];
        if (x.v && q.fact) {
          if (prev && prev.v !== x.v && prev.who !== c.id && rnd() < 0.45) {
            s.lies++;
            Gm.op(c.id, -3); if (E.Social) E.Social.tr(c.id, -6);
            lie = T.fill(pick(TD.caught || ['Хм. А $who говорит, ты рассказывал[|а] иначе. Ну-ну.']).replace('$who', prev.whoN || 'кто-то'), c);
          }
          if (!prev) s.me[q.id] = { v: x.v, who: c.id, whoN: c.n.first, t: day() };
        }
        T.apply(x.fx, c);
        if (x.tone) { const d = toneDelta(x.tone, c); if (d) Gm.op(c.id, d); }
        const says = [T.fill(T.val(x.a || q.a || 'Вот как.', c), c)];
        if (lie) says.push(lie);
        const fol = (x.f || []).filter((y) => ok(y, c)).map((y) => T.opt(y, c, null));
        return { say: says, opts: fol.length ? fol : null };
      };
      return o;
    });
  };
  // житель вспоминает, что ты ему рассказывал
  T.recall = function (c) {
    const ns = nst(c.id);
    const keys = Object.keys(ns.ans).filter((k) => TD.recall[k] && TD.recall[k][ns.ans[k]]);
    if (!keys.length) return null;
    const k = pick(keys);
    return T.fill(T.val(TD.recall[k][ns.ans[k]], c), c);
  };

  // ---------- какие темы предложить сегодня ----------
  T.hooks = function (e, max) {
    const c = T.ctx(e), ns = nst(e.npc), d = day();
    const pool = TD.topics.filter((tp) => {
      if (tp.job && !String(tp.job).split('|').includes(c.job)) return false;
      if (tp.trait && !String(tp.trait).split('|').some((x) => c.tr.includes(x))) return false;
      if (tp.min != null && c.op < tp.min) return false;
      if (ns.done[tp.id] != null && d - ns.done[tp.id] < (tp.cd || 12)) return false;
      return ok(tp, c);
    });
    // своё ремесло и характер — в первую очередь
    const seed = U.hash(e.npc, d, ns.n);
    const sc = pool.map((tp, i) => [tp, (tp.job ? 3 : tp.trait ? 2 : 1) + ((U.hash(seed, i) % 1000) / 1000) * 2.2]);
    sc.sort((a, b) => b[1] - a[1]);
    return sc.slice(0, max || 3).map(([tp]) => T.opt(tp, c, tp.id));
  };

  // ---------- в разговоре: новые темы сверху ----------
  const opt0 = Dlg.options;
  Dlg.options = function (e) {
    const opts = opt0.apply(this, arguments);
    if (e.npc == null || e.asleep || e.ghost || e.ghostShop != null || Gm.fxFlag('mute')) return opts;
    if (Gm.opinion(e.npc) < -50 && !e.guard) return opts;
    let hk = [];
    try { hk = T.hooks(e, 3); } catch (er) { console.warn('talk hooks', er); }
    const c = T.ctx(e);
    const more = { t: 'Поговорить по душам о разном…', c: '#e0c890', sub: () => { const all = T.hooks(e, 9); return all.length ? all : [{ t: '(Темы на сегодня кончились — завтра будет о чём)', f: () => 'Давай завтра. Голова уже гудит от разговоров.' }]; } };
    const ask = { t: 'Спросить о чём-нибудь…', c: '#c8d8f0', sub: () => T.askMenu(e) };
    const k = Math.max(0, opts.findIndex((o) => /^Поговорить$/.test(o.t)));
    opts.splice(k, 0, ...hk, more, ask);
    void c;
    return opts;
  };
  // короткие вопросы «в лоб»: куда идти, что поесть, кто здесь главный...
  T.askMenu = function (e) {
    const c = T.ctx(e);
    return (TD.quick || []).filter((q) => ok(q, c)).map((q) => T.opt(q, c, null));
  };

  // ---------- начало разговора: житель может заговорить первым ----------
  T.opener = function (e) {
    if (e.npc == null || e.asleep || e.ghost || e.ghostShop != null) return null;
    const c = T.ctx(e), ns = nst(e.npc);
    if (c.op < -20) return null;
    const r = rnd();
    if (r < 0.18) { const t = T.recall(c); if (t) return { say: t }; }
    if (r < 0.36 && Gm.knows(e.npc)) { const q = T.pickAsk(c); if (q) return { say: T.fill(T.val(q.q, c), c), opts: T.askOpts(q, c) }; }
    if (r < 0.5 && TD.open.length) { const o = pick(TD.open.filter((x) => ok(x, c))); if (o) { const fol = (o.f || []).filter((x) => ok(x, c)).map((x) => T.opt(x, c, null)); return { say: T.fill(T.val(o.a, c), c), opts: fol.length ? fol : null }; } }
    void ns;
    return null;
  };
})(window.EOF);
