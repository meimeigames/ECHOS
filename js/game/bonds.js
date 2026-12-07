'use strict';
// Связи: как метка, черты и род героя переплетаются с жителями мира.
//   • У части жителей тоже есть метки. Встретить «своего» — с той же меткой — редкость и радость.
//   • Метки роднят с народами: лунный серп — с лисолюдами и волчьим родом, лист — с дриадами и эльфами…
//   • Черты героя нравятся (или нет) жителям с разным характером и ремеслом: книжник — книжникам,
//     обжора — пекарям, набожный — жрецам; весельчаки любят милых, ворчуны — упрямых.
//   • Одежда жителей — по погоде и времени года: в жару — рукава закатаны и шляпы, зимой — шарфы
//     и меховые шапки, в дождь — капюшоны, на празднике — венки из цветов.
(function (E) {
  const D = E.D, G = E.G, Gm = E.Gm, U = E.U, UI = E.UI, TL = E.TL, Dlg = E.Dlg;
  const MK = () => E.Marks;
  const hsh = (a, b) => (U.hash(a, b) >>> 0);

  // ---------- метки жителей ----------
  // примерно у каждого четвёртого взрослого есть метка; какая — решает его судьба (номер)
  const BD = E.Bonds = {};
  BD.markOf = function (id) {
    const n = Gm.npc(id), M = MK();
    if (!n || !M) return null;
    if (n.age != null && n.age < 14) return null;
    const h = hsh(id, 9137);
    if (h % 4) return null;
    return M.MARKS[1 + ((h >>> 3) % (M.MARKS.length - 1))];
  };
  // метка ↔ народ, ремесло
  const MARK_RACE = {
    moon: { kitsune: 6, wolfkin: 6, vampire: 4, fae: 3 }, sun: { human: 3, dwarf: 3, taur: 4 }, star: { elf: 4, fae: 4 },
    flame: { dragonborn: 7, tiefling: 5, orc: 3 }, wave: { merfolk: 8, birdfolk: 4, lizard: 3 }, heart: { succubus: 6, satyr: 5, bunny: 3 },
    coin: { goblin: 6, halfling: 4 }, thorn: { darkelf: 4, lizard: 3 }, raven: { darkelf: 5, vampire: 5, birdfolk: 3 },
    leaf: { dryad: 8, elf: 5, halfling: 3, fae: 3 }, scar: { orc: 5, giant: 4, wolfkin: 3 }, kiss: { succubus: 5, catfolk: 3, femboy: 3 },
  };
  const MARK_JOB = { star: { mage: 6, librarian: 4 }, coin: { merchant: 6 }, scar: { veteran: 6, guard: 4 }, sun: { farmer: 4, priest: 3 }, raven: { priest: -6, shadow: 5 }, wave: { fisher: 6 }, leaf: { herbalist: 6, woodcutter: 3 }, flame: { smith: 6, baker: 3 }, moon: { shadow: 3, hunter: 3 } };
  // черта героя ↔ характер жителя
  const ASP_TRAIT = {
    cute: { cheerful: 4, kind: 3, grumpy: -3, proud: -2 }, charming: { cheerful: 3, shy: 2, suspicious: -3, proud: 2 }, romantic: { dreamer: 5, cheerful: 2, suspicious: -2 },
    pious: { pious: 6, liar: -2 }, greedy: { greedy: 3, honest: -3, kind: -2 }, haggler: { greedy: -3, chatty: 2 }, curious: { curious: 4, chatty: 3, suspicious: -2 },
    bookworm: { curious: 3, dreamer: 3, lazy: -2 }, brave: { brave: 5, coward: -2 }, careful: { coward: 3, shy: 3, brave: -2 }, glutton: { drunk: 3, lazy: 2 },
    owl: { dreamer: 2, lazy: 3, hard: -2 }, lark: { hard: 4, lazy: -2 }, stubborn: { grumpy: 3, proud: 2 }, tough: { brave: 2, hard: 2 }, strong: { hard: 3 },
    lucky: { cheerful: 2 }, healer: { kind: 4 }, nimble: { liar: 2 }, lighteater: { hard: 2 },
  };
  const ASP_JOB = {
    bookworm: { librarian: 6, mage: 5, alchemist: 3 }, healer: { herbalist: 5, priest: 4, alchemist: 3 }, glutton: { baker: 5, innkeeper: 5 }, strong: { smith: 5, miner: 5, woodcutter: 5 },
    haggler: { merchant: 4 }, pious: { priest: 6 }, nimble: { shadow: 5 }, brave: { guard: 4, veteran: 5 }, lark: { farmer: 4, baker: 3 }, lucky: { wanderer: 3 },
    curious: { mage: 3, wanderer: 3 }, owl: { shadow: 3, innkeeper: 2 }, tough: { veteran: 3, miner: 3 }, careful: { alchemist: 3 }, greedy: { merchant: 2, priest: -3 },
  };
  const raceOf = (n) => (E.Realms && E.Realms.raceOf ? E.Realms.raceOf(n) : (n && n.race) || 'human');
  // сколько жителю «по душе» герой — и за что (для строки при встрече)
  BD.affinity = function (id) {
    const P = G.P, n = Gm.npc(id);
    if (!P || !n) return { v: 0, why: [] };
    const job = E.Sim.job ? E.Sim.job(id) : n.job, tr = n.traits || [], why = [];
    let v = 0;
    const add = (d, w) => { if (!d) return; v += d; if (Math.abs(d) >= 4) why.push(w); };
    const pr = P.race || 'human', nr = raceOf(n);
    if (pr === nr && pr !== 'human') add(4, { k: 'race' });
    const pm = P.mark;
    if (pm && pm !== 'none') {
      add((MARK_RACE[pm] || {})[nr] || 0, { k: 'mrace', m: pm });
      add((MARK_JOB[pm] || {})[job] || 0, { k: 'mjob', m: pm, job });
      const nm = BD.markOf(id);
      if (nm && nm.id === pm) add(12, { k: 'kin', m: pm });
    }
    for (const a of P.aspects || []) {
      for (const t of tr) add((ASP_TRAIT[a] || {})[t] || 0, { k: 'trait', a, t });
      add((ASP_JOB[a] || {})[job] || 0, { k: 'ajob', a, job });
    }
    return { v, why };
  };
  // мнение считается часто: кэш на игровой час
  const affC = new Map();
  let affT = -1;
  const affV = (id) => {
    const h = Math.floor(G.S.time / 60);
    if (h !== affT) { affC.clear(); affT = h; }
    let v = affC.get(id);
    if (v == null) { try { v = BD.affinity(id).v; } catch (err) { v = 0; } affC.set(id, v); }
    return v;
  };
  const op0 = Gm.opinion;
  Gm.opinion = function (id) { const o = op0.apply(this, arguments); return G.P && id != null ? o + affV(id) : o; };

  // ---------- слова при встрече ----------
  const MN = (id) => { const m = MK() && MK().MK[id]; return m ? m.n.toLowerCase() : ''; };
  const KIN = {
    moon: 'Покажи-ка запястье... Серп! У меня такой же, вот. Мы с тобой одной луны, значит.', sun: 'У тебя на плече солнышко? И у меня! Мать говорила — такие к урожаю рождаются.',
    star: 'Родинки ковшом... как у меня. Звёзды нас пометили одинаково. Это что-то да значит.', flame: 'Дай руку. Тёплая? Так и знал[|а]. У меня такой же завиток на ладони.',
    wave: 'Ты пахнешь морем — и у тебя на шее волна. Как у меня. Мы оба — от воды.', heart: 'Ой... у тебя сердечко над ключицей? У меня тоже! Хи-хи. Это судьба, не иначе.',
    coin: 'За ухом монетка? Ха! Смотри — и у меня. Двое везучих — это уже артель.', thorn: 'Терновник на спине... Я думал[|а], я одн[ин|а] такая. Значит, нет.',
    raven: 'Вороново перо под глазом. У меня — под правым. Нас таких сторонятся. Будем держаться вместе?', leaf: 'Кленовый листок на лодыжке! У меня тоже. Осенние дети, мы с тобой.',
    scar: 'Шрам на брови... и не помнишь откуда? Я тоже не помню свой. Странно, да?', kiss: 'У тебя на шее... и у меня такой же след. Кто-то целует нас всех перед рождением, выходит.',
  };
  const TRAIT_HI = {
    pious: 'Ты молишься перед едой — я видел[|а]. Хорошо, когда в людях есть вера.', brave: 'Ты не из пугливых, это видно. Мне такие по душе.', cheerful: 'Ох, какое у тебя лицо — милое! Улыбнись ещё.',
    dreamer: 'В тебе есть что-то... как из песни. Ты знаешь об этом?', curious: 'Ты тоже всё на свете хочешь знать? Давай меняться новостями!', greedy: 'Каждая монета на счету, да? Понимаю тебя, понимаю.',
    hard: 'Ранняя птичка, а? Я тоже до рассвета на ногах.', grumpy: 'Упрям[ый|ая]... Это хорошо. Мягкотелых не люблю.', shy: '...Ты не громк[ий|ая]. Мне с тобой спокойно.',
  };
  const JOB_HI = {
    librarian: 'У тебя чернила на пальцах — книжник книжника видит издалека.', mage: 'Ты читаешь — я по глазам вижу. Редкость в наши дни.', baker: 'Ты, видно, поесть любишь! Заходи — угощу горячим.',
    innkeeper: 'Сразу видно доброго едока. Для таких у меня всегда лучшая миска.', smith: 'Руки у тебя крепкие. Молот бы удержал[|а].', miner: 'Плечи как у рудокопа! Не думал[|а] податься в шахту?',
    priest: 'В тебе живёт тихий свет. Храм тебе всегда рад.', herbalist: 'Ты знаешь, как перевязать рану. Травы тебя любят.', merchant: 'О, с тобой торговаться — себе дороже. Уважаю.',
    guard: 'Ты не боишься драки. Пригодишься, если что.', veteran: 'В тебе есть стать. Старый вояка такое чует.', farmer: 'Встаёшь с солнцем? Земля таких любит.', shadow: 'Ловкие пальцы... Мы найдём общий язык.',
    fisher: 'Морем от тебя пахнет. Ты наш человек.', woodcutter: 'Лес тебя знает — по глазам видно.',
  };
  const RACE_HI = 'Свои! Как же я рад[|а] видеть своих в этих краях.';
  BD.hello = function (e) {
    if (!e || e.npc == null) return null;
    const st = E.Sim.st(e.npc);
    if (st.bdHi) return null;
    const a = BD.affinity(e.npc);
    if (!a.why.length) return null;
    // самое сильное — первым словом, один раз
    const w = a.why.find((x) => x.k === 'kin') || a.why.find((x) => x.k === 'race') || a.why[0];
    let line = null;
    if (w.k === 'kin') line = KIN[w.m];
    else if (w.k === 'race') line = RACE_HI;
    else if (w.k === 'ajob' || w.k === 'mjob') line = JOB_HI[w.job];
    else if (w.k === 'trait') line = TRAIT_HI[w.t];
    else if (w.k === 'mrace') line = 'У тебя ' + MN(w.m) + '... У нашего народа такой знак — к добру.';
    if (!line) return null;
    st.bdHi = 1;
    if (w.k === 'kin') { Gm.op(e.npc, 6); Gm.msg('Родня по метке: ' + MN(w.m) + '.', '#f0c0e0'); }
    return line;
  };
  if (Dlg && Dlg.greet) {
    const gr0 = Dlg.greet;
    Dlg.greet = function (e) {
      if (e && e.npc != null && !e.asleep && !e.hostile && Math.random() < 0.7) { try { const l = BD.hello(e); if (l) return l; } catch (err) { /* */ } }
      return gr0.apply(this, arguments);
    };
  }
  // «расскажи о себе»: житель с меткой о ней скажет
  if (Dlg && Dlg.self) {
    const self0 = Dlg.self;
    const SAY = { moon: 'на запястье у меня лунный серп — мать говорила, к удаче ночью', sun: 'на плече — солнечное пятно, тёплое, как печной камень', star: 'на щеке у меня семь родинок ковшом', flame: 'ладонь у меня всегда тёплая — там огненный завиток', wave: 'на шее у меня волна — бабка говорила, я от моря', heart: 'над ключицей у меня сердечко — только никому не показывай', coin: 'за ухом монетка — к деньгам, да что-то не сбывается', thorn: 'вдоль спины у меня терновник — люди пугаются', raven: 'у глаза — вороново перо; жрецы косятся', leaf: 'на лодыжке — кленовый лист', scar: 'шрам на брови, а откуда — не помню', kiss: 'на шее след, будто поцелуй — с самого рождения' };
    Dlg.self = function (e) {
      let s = self0.apply(this, arguments);
      try {
        const nm = BD.markOf(e.npc);
        if (nm && SAY[nm.id]) { s += ' А ещё ' + SAY[nm.id] + '.'; if (G.P && G.P.mark === nm.id) s += ' Погоди... у тебя ведь такой же!'; const k = G.P.known.npc[e.npc]; if (k) k.notes = s; }
      } catch (err) { /* */ }
      return s;
    };
  }

  // ---------- одежда по погоде, времени года и празднику ----------
  // седьмая буква облика: n — обычная, s — жара, w — холод, r — дождь, f — праздник
  let ctxK = '', ctxV = null;
  const outfitCtx = () => {
    const m = G.map;
    const k = (m ? m.key : '') + '|' + Math.floor(G.S.time / 30);
    if (k === ctxK) return ctxV;
    ctxK = k;
    const v = { fest: false, w: 'none', se: 1, night: false, cold: false };
    if (m) {
      try { if (m.sett != null && m.sett >= 0 && E.Fests && E.Fests.today && E.Fests.today(m.sett)) v.fest = true; } catch (err) { /* */ }
      v.w = m.outdoor ? Gm.weather() : 'none';
      v.se = Gm.season();
      v.night = Gm.night();
      v.cold = ['ice', 'tundra', 'snow', 'mountain'].includes(m.biome) || v.w === 'snow' || v.w === 'blizzard';
    }
    ctxV = v;
    return v;
  };
  BD.outfit = function (e) {
    const m = G.map, c = outfitCtx();
    if (!m || !c) return 'n';
    if (e.bath) return 'b';
    const h = Gm.hour();
    if (c.fest && h >= 7 && h < 24) return 'f';
    const t = TL[m.tiles[e.y * m.w + e.x]];
    if (!m.outdoor || (t && t.indoor)) return c.se === 3 || c.cold ? 'w' : 'n';
    if (c.w === 'rain' || c.w === 'storm') return hsh(e.npc, 51) % 4 ? 'r' : 'n';
    if (c.se === 3 || c.cold) return 'w';
    if (c.se === 1 && !c.night && c.w !== 'cloudy' && c.w !== 'fog') return 's';
    return 'n';
  };
  // ---------- баня: днём в купальнях парятся горожане (в полотенцах, только взрослые) ----------
  const T = E.T, Ent = E.Ent;
  const adultN = (id) => { const n = Gm.npc(id); return n && (n.age == null || n.age >= 20) && n.age < 60; };
  function bathers(m) {
    if (!m || m.sett == null || m.sett < 0 || T.BATH == null) return;
    const h = Gm.hour();
    if (h < 9 || h > 21) return;
    const spots = [];
    for (let i = 0; i < m.tiles.length; i++) {
      if (m.tiles[i] !== T.BATH) continue;
      const x = i % m.w, y = (i / m.w) | 0;
      for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const a = x + dx, b = y + dy, t = TL[m.tiles[b * m.w + a]]; if (t && t.walk && t.indoor && !m.occ.has(b * m.w + a) && !(G.P && G.P.x === a && G.P.y === b)) spots.push([a, b]); }
    }
    if (!spots.length) return;
    const cand = m.ents.filter((e) => e.kind === 'npc' && e.npc != null && !e.guard && !e.asleep && !e.hostile && !e.shop && !e.shopKind && e.ai === 'npc' && adultN(e.npc) && !TL[m.tiles[e.y * m.w + e.x]].indoor);
    const rnd = new E.RNG((U.hash(m.sett, Math.floor(G.S.time / 240)) >>> 0) || 1);
    const n = Math.min(cand.length, spots.length, 1 + (rnd.next() * 3 | 0));
    for (let k = 0; k < n; k++) {
      const e = cand.splice(rnd.next() * cand.length | 0, 1)[0], sp = spots.splice(rnd.next() * spots.length | 0, 1)[0];
      if (!e || !sp || m.occ.has(sp[1] * m.w + sp[0])) continue;
      Ent.move(e, sp[0], sp[1]);
      e.bath = G.S.time + 90 + (rnd.next() * 150 | 0); e.ai = 'still';
    }
  }
  const lm0 = Gm.loadMap;
  Gm.loadMap = function () { const r = lm0.apply(this, arguments); try { bathers(G.map); } catch (err) { console.warn('bath', err); } return r; };
  const tk0 = Gm.tick;
  Gm.tick = function () {
    const r = tk0.apply(this, arguments);
    const m = G.map;
    if (m && m.ents) for (const e of m.ents) if (e.bath && G.S.time > e.bath) { e.bath = 0; e.ai = 'npc'; if (Ent.setTarget) try { Ent.setTarget(e); } catch (err) { /* */ } }
    return r;
  };
  const BATH_HI = ['Ой! Ты бы хоть постучал[|а]... Ладно, садись, пар сегодня добрый.', 'Не смотри так — полотенце на месте. Подай-ка лучше ковшик.', 'Ах, жарко... Плесни на камни, а? Только немного.', 'Тут все равны: ни господ, ни слуг — одни полотенца. Садись рядом.', 'Спинку потрёшь? Шучу, шучу. Хотя...'];
  if (Dlg && Dlg.greet) {
    const gr1 = Dlg.greet;
    Dlg.greet = function (e) { if (e && e.bath) return BATH_HI[(U.hash(e.npc, Math.floor(G.S.time / 60)) >>> 0) % BATH_HI.length]; return gr1.apply(this, arguments); };
  }
  const ev0 = UI.entVar;
  if (ev0) {
    UI.entVar = function (e) {
      const v = ev0.apply(this, arguments);
      if (!v || v.length !== 6) return v;
      let o = 'n';
      try { o = BD.outfit(e); } catch (err) { o = 'n'; }
      return o === 'n' ? v : v + o;
    };
  }
})(window.EOF);
