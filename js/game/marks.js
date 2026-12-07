'use strict';
// Метки и аспекты героя.
//   Метка — знак на теле, с которым душа приходит в мир (выбирается у Богини). Одна на жизнь.
//   Аспекты — черты характера, две на жизнь. Немного силы там, немного слабости тут.
// Жители замечают метку и черты: в разговоре, в цене, в том, как на тебя смотрят.
(function (E) {
  const D = E.D, G = E.G, Gm = E.Gm, U = E.U;

  // поля: st — к основе (раз и навсегда), night/day/morn — к силам в своё время суток,
  // xp, op (мнение), buy/sell (цены), hunger/thirst (часовой расход), dmg/hurt (урон наносимый/получаемый),
  // heal (лечение), dodge, cold (холод слабее), fx (постоянное свойство)
  const MARKS = [
    { id: 'none', n: 'Без метки', at: '', d: 'Чистая кожа, никаких знаков. Мир не будет ждать от тебя чудес — и не станет за них спрашивать.' },
    { id: 'moon', n: 'Лунный серп', at: 'на запястье', d: 'Ночью серп светится едва заметно. Ночью Удача +2 и Ловкость +1.', night: { luck: 2, dex: 1 } },
    { id: 'sun', n: 'Солнечное пятно', at: 'на плече', d: 'Тёплое, как нагретый камень. Днём Сила +1 и Вера +1.', day: { str: 1, fai: 1 } },
    { id: 'star', n: 'Звёздная россыпь', at: 'на щеке', d: 'Семь крошечных родинок, как ковш. Опыт приходит на десятую часть быстрее.', xp: 1.1 },
    { id: 'flame', n: 'Огненный завиток', at: 'на ладони', d: 'Ладонь всегда тёплая. Холод тебе почти не страшен, но пить хочется чаще.', cold: 1, thirst: 0.8 },
    { id: 'wave', n: 'Волна', at: 'на шее', d: 'Пахнет морем, даже вдали от моря. Жажда приходит медленно, Вера +1.', thirst: -1, st: { fai: 1 } },
    { id: 'heart', n: 'Сердечко', at: 'над ключицей', d: 'Маленькое, розовое, очень заметное, если ворот расстёгнут. Люди к тебе теплее.', op: 6 },
    { id: 'coin', n: 'Монетка', at: 'за ухом', d: 'Круглая, с щербинкой. Говорят, к деньгам. Покупаешь дешевле, продаёшь дороже.', buy: 0.93, sell: 1.06 },
    { id: 'thorn', n: 'Терновник', at: 'вдоль спины', d: 'Тонкая колючая ветвь. Удары по тебе слабее, но люди чуть сторонятся.', hurt: 0.9, op: -3 },
    { id: 'raven', n: 'Вороново перо', at: 'у глаза', d: 'Чёрное перо под левым глазом. Ты видишь в темноте, но богам ты не очень нравишься (Вера −1).', fx: 'nighteye', st: { fai: -1 } },
    { id: 'leaf', n: 'Кленовый лист', at: 'на лодыжке', d: 'Осенний лист, рыжий. Голод приходит медленнее, лечение сильнее.', hunger: 0.82, heal: 1.1 },
    { id: 'scar', n: 'Шрам без памяти', at: 'поперёк брови', d: 'Ты не помнишь, откуда он. Тело помнит: Стойкость +1, удары на двадцатую часть сильнее.', st: { con: 1 }, dmg: 1.05 },
    { id: 'kiss', n: 'След поцелуя', at: 'на шее', d: 'Будто кто-то поцеловал тебя перед рождением — и след остался. Богиня улыбается: Удача +1, люди теплее.', st: { luck: 1 }, op: 3 },
  ];
  const ASPECTS = [
    { id: 'brave', n: ['Храбрец', 'Храбрая'], d: 'Бьёшь сильнее, но лезешь на рожон: урон +8%, уклонение −2.', dmg: 1.08, dodge: -2 },
    { id: 'careful', n: ['Осторожный', 'Осторожная'], d: 'Сначала смотришь, потом шагаешь. Уклонение +5.', dodge: 5 },
    { id: 'charming', n: ['Обаяшка', 'Обаяшка'], d: 'Улыбка открывает двери. Мнение людей +5.', op: 5 },
    { id: 'haggler', n: ['Торгаш', 'Торговка'], d: 'Сбиваешь цену и набиваешь свою. Цены на шестую часть лучше.', buy: 0.94, sell: 1.06 },
    { id: 'glutton', n: ['Обжора', 'Обжора'], d: 'Ешь много — и это видно по плечам. Стойкость +1, голод быстрее.', st: { con: 1 }, hunger: 1.25 },
    { id: 'lighteater', n: ['Малоежка', 'Малоежка'], d: 'Тебе хватает корки. Голод приходит на четверть медленнее.', hunger: 0.75 },
    { id: 'bookworm', n: ['Книжник', 'Книжница'], d: 'Читаешь всё, даже вывески. Разум +1, опыт +8%, Сила −1.', st: { int: 1, str: -1 }, xp: 1.08 },
    { id: 'owl', n: ['Сова', 'Сова'], d: 'Живёшь ночью. Ночью Ловкость +1 и Разум +1; утром ты сонн[ый|ая] (Ловкость −1).', night: { dex: 1, int: 1 }, morn: { dex: -1 } },
    { id: 'lark', n: ['Жаворонок', 'Жаворонок'], d: 'Встаёшь с солнцем. Утром Сила +1 и Удача +1.', morn: { str: 1, luck: 1 } },
    { id: 'lucky', n: ['Везунчик', 'Везунья'], d: 'Монеты падают орлом. Удача +2.', st: { luck: 2 } },
    { id: 'pious', n: ['Набожный', 'Набожная'], d: 'Молишься перед едой и перед дракой. Вера +2.', st: { fai: 2 } },
    { id: 'tough', n: ['Толстокожий', 'Толстокожая'], d: 'Синяки — не повод останавливаться. Урон по тебе −7%.', hurt: 0.93 },
    { id: 'strong', n: ['Силач', 'Силачка'], d: 'Подковы гнёшь от скуки. Сила +2, Ловкость −1.', st: { str: 2, dex: -1 } },
    { id: 'nimble', n: ['Ловкач', 'Ловкачка'], d: 'Пальцы быстрее мысли. Ловкость +2, Стойкость −1.', st: { dex: 2, con: -1 } },
    { id: 'healer', n: ['Лекарь', 'Знахарка'], d: 'Знаешь, как перевязать рану. Лечение на пятую часть сильнее.', heal: 1.2 },
    { id: 'curious', n: ['Любопытный', 'Любопытная'], d: 'Суёшь нос везде. Опыт +5%, Удача +1.', xp: 1.05, st: { luck: 1 } },
    { id: 'greedy', n: ['Скупердяй', 'Скупердяйка'], d: 'Каждая монета на счету. Продаёшь на десятую часть дороже, но люди это чуют (мнение −3).', sell: 1.1, op: -3 },
    { id: 'cute', n: ['Милашка', 'Милашка'], d: 'Щёки, ресницы, ямочки. Мнение +4, Удача +1, но всерьёз тебя не принимают (Сила −1).', op: 4, st: { luck: 1, str: -1 } },
    { id: 'stubborn', n: ['Упрямец', 'Упрямица'], d: 'Не сдаёшься. Стойкость +2, Разум −1.', st: { con: 2, int: -1 } },
    { id: 'romantic', n: ['Сердцеед', 'Сердцеедка'], d: 'Взгляд — как приглашение. Тебя любят те, кому ты нравишься: мнение +3, Удача +1.', op: 3, st: { luck: 1 } },
  ];
  const MK = {}, AS = {};
  for (const m of MARKS) MK[m.id] = m;
  for (const a of ASPECTS) AS[a.id] = a;
  E.Marks = { MARKS, ASPECTS, MK, AS };

  const perks = (P) => {
    P = P || G.P;
    if (!P) return [];
    const o = [];
    if (P.mark && MK[P.mark]) o.push(MK[P.mark]);
    if (P.aspects) for (const a of P.aspects) if (AS[a]) o.push(AS[a]);
    return o;
  };
  const prod = (k, P) => perks(P).reduce((m, p) => m * (p[k] != null ? p[k] : 1), 1);
  const sum = (k, P) => perks(P).reduce((m, p) => m + (p[k] || 0), 0);
  E.Marks.perks = perks;

  // при рождении: постоянные прибавки — к основе
  E.Marks.apply = function (P) {
    for (const p of perks(P)) if (p.st) for (const k in p.st) P.base[k] = Math.max(1, (P.base[k] || 5) + p.st[k]);
  };
  const aspName = (a, P) => a.n[P && P.sex === 'f' ? 1 : 0];
  E.Marks.aspName = aspName;
  Gm.markLine = function (P) {
    const out = [];
    const m = P.mark && MK[P.mark];
    if (m && m.id !== 'none') out.push('Метка: ' + m.n.toLowerCase() + ' ' + m.at);
    if (P.aspects && P.aspects.length) out.push('Черты: ' + P.aspects.filter((a) => AS[a]).map((a) => aspName(AS[a], P).toLowerCase()).join(', '));
    return out.join('. ') + (out.length ? '.' : '');
  };

  // силы по времени суток
  const always = (id) => { const P = G.P; if (!P || !D.effects[id]) return; const ex = P.fx.find((f) => f.id === id); if (!ex) P.fx.push({ id, until: 1e15, t0: G.S.time, mark: 1 }); else if (ex.until < 1e14) ex.until = 1e15; };
  const c0 = Gm.calc;
  Gm.calc = function () {
    const r = c0.apply(this, arguments);
    const P = G.P;
    if (!P || !P.st) return r;
    const ps = perks(P);
    if (!ps.length) return r;
    const night = Gm.night && Gm.night(), h = Gm.hour ? Gm.hour() : 12, morn = h >= 5 && h < 11;
    for (const p of ps) {
      const add = (o) => { if (o) for (const k in o) P.st[k] = (P.st[k] || 0) + o[k]; };
      if (night) add(p.night); else add(p.day);
      if (morn) add(p.morn);
      if (p.dodge) P.st.dodge += p.dodge;
    }
    for (const k of ['str', 'dex', 'con', 'int', 'fai', 'luck']) P.st[k] = Math.max(1, P.st[k]);
    return r;
  };
  const lm0 = Gm.loadMap;
  Gm.loadMap = function () { const r = lm0.apply(this, arguments); try { for (const p of perks()) if (p.fx) always(p.fx); } catch (e) { /* без героя */ } return r; };

  // опыт, мнение, цены
  const xp0 = Gm.xp;
  Gm.xp = function (n) { return xp0.call(this, n * prod('xp')); };
  const op0 = Gm.opinion;
  Gm.opinion = function (id) { return op0.apply(this, arguments) + (G.P ? sum('op') : 0); };
  const Dlg = E.Dlg;
  if (Dlg && Dlg.priceMul) {
    const pm0 = Dlg.priceMul;
    Dlg.priceMul = function (e, b, buy) { const m = pm0.apply(this, arguments); return G.P ? m * prod(buy ? 'buy' : 'sell') : m; };
  }
  // тело: голод, жажда, холод
  const ph0 = Gm.playerHour;
  Gm.playerHour = function () {
    const P = G.P;
    const h0 = P ? P.hunger : 0;
    const r = ph0.apply(this, arguments);
    if (!P || P.dead) return r;
    const lost = h0 - P.hunger, hm = prod('hunger');
    if (lost > 0 && lost < 15 && hm !== 1) P.hunger = U.clamp(P.hunger + lost * (1 - hm), 0, 100);
    const th = sum('thirst');
    if (th && P.thirst != null) P.thirst = U.clamp(P.thirst + th, 0, 100);
    // полнолуние будит лунный серп, солнцестояние — солнечное пятно
    try {
      const T = E.Time, d = Math.floor(G.S.time / 1440);
      if (P.mark === 'moon' && T.fullMoon(G.S.time) && Gm.night() && P.flags.moonGlow !== d) { P.flags.moonGlow = d; Gm.fx('blessed', 300); Gm.msg('Серп на запястье светится серебром. Луна смотрит на тебя — и ты чувствуешь удачу.', '#d0e0ff'); }
      if (P.mark === 'sun' && T.month(G.S.time) === 5 && T.dom(G.S.time) === 15 && !Gm.night() && P.flags.sunGlow !== d) { P.flags.sunGlow = d; Gm.fx('blessed', 600); Gm.msg('Солнцестояние. Пятно на плече горячее, как уголёк, — день на твоей стороне.', '#ffe0a0'); }
    } catch (err) { /* */ }
    return r;
  };
  const cl0 = Gm.coldLevel;
  Gm.coldLevel = function () { const c = cl0.apply(this, arguments); const k = G.P ? sum('cold') : 0; return k ? Math.max(0, c - k) : c; };
  // бой и лечение
  const Cb = E.Combat;
  if (Cb && Cb.playerDmg) {
    const pd0 = Cb.playerDmg;
    Cb.playerDmg = function () { const r = pd0.apply(this, arguments); const k = prod('dmg'); if (r && r.dmg > 0 && k !== 1) r.dmg = Math.max(1, Math.round(r.dmg * k)); return r; };
  }
  const NOARM = { starve: 1, thirst: 1, cold: 1, age: 1 };
  const hp0 = Gm.hurtPlayer;
  Gm.hurtPlayer = function (dmg, cause) {
    const k = G.P && !NOARM[cause] ? prod('hurt') : 1;
    if (k !== 1 && dmg > 0) dmg = Math.max(1, Math.round(dmg * k));
    const a = Array.prototype.slice.call(arguments); a[0] = dmg;
    return hp0.apply(this, a);
  };
  const hl0 = Gm.healPlayer;
  Gm.healPlayer = function (n, quiet) { return hl0.call(this, n * (G.P ? prod('heal') : 1), quiet); };

  // жители замечают метку: иногда — первым словом при встрече
  const NOTICE = {
    moon: ['Это у тебя на запястье... серп? Говорят, такие видят луну даже в тучи.'],
    sun: ['На плече у тебя пятно — как солнышко. К урожаю, говорят.'],
    star: ['Родинки на щеке — прямо ковш! Счастлив[ый|ая], кому звёзды так легли.'],
    flame: ['Руки у тебя тёплые, как печка. Счастлив, кто с тобой зимой.'],
    wave: ['От тебя морем пахнет. Ты с побережья?'],
    heart: ['Ой, а что это у тебя над ключицей? Сердечко? Мило...', 'Сердечко на коже? Кому-то повезёт.'],
    coin: ['За ухом — монетка? Знак к деньгам. Может, и мне перепадёт?'],
    thorn: ['Это... шипы у тебя на спине? Нарисованные хоть?'],
    raven: ['Перо под глазом... Вороний знак. Ты уж не обижайся, но я перекрещусь.'],
    leaf: ['Листок на лодыжке! Осенний ребёнок, значит.'],
    scar: ['Шрам у тебя на брови. Откуда? Не помнишь? Ну, бывает.'],
    kiss: ['Это... след поцелуя у тебя на шее? Ой. Прости, не моё дело.', 'Кто это тебя так поцеловал? Хи-хи.'],
  };
  E.Marks.notice = function (e) {
    const P = G.P;
    if (!P || !P.mark || !NOTICE[P.mark] || !e || e.npc == null) return null;
    const st = E.Sim.st(e.npc);
    if (st.mkSeen) return null;
    // не каждый замечает — и только вблизи
    if (Math.random() > 0.22) return null;
    st.mkSeen = 1;
    return NOTICE[P.mark][Math.floor(Math.random() * NOTICE[P.mark].length)];
  };
  if (Dlg && Dlg.greet) {
    const gr0 = Dlg.greet;
    Dlg.greet = function (e) {
      if (e && e.npc != null && !e.asleep && !e.hostile) { try { const l = E.Marks.notice(e); if (l) return l; } catch (err) { /* */ } }
      return gr0.apply(this, arguments);
    };
  }
})(window.EOF);
