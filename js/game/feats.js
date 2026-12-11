'use strict';
// Тайные заслуги: скрытые достижения. Заранее не видно, что их вообще можно получить —
// в списке открытые, число скрытых и три загадки-подсказки. Многие требуют нескольких условий сразу
// или находятся только экспериментом. Награды маленькие: опыт, удача, редкий эффект, — и строчка в летописи.
(function (E) {
  const D = E.D, G = E.G, Gm = E.Gm, U = E.U;
  const Feats = E.Feats = {};
  const P = () => G.P;
  const pc = (k) => (G.P && G.P.c && G.P.c[k]) || 0;
  const lc = (k) => { try { return (E.Life && E.Life.S().c[k]) || 0; } catch (e) { return 0; } };
  const dc = (k) => { try { return (E.Docs && E.Docs.S().c[k]) || 0; } catch (e) { return 0; } };
  const nc = (k) => { try { return (E.Nb && E.Nb.S().c[k]) || 0; } catch (e) { return 0; } };
  const hour = () => Math.floor(G.S.time / 60) % 24;
  const fx = (id) => Gm.hasFx && Gm.hasFx(id);
  // id, имя, за что (видно после получения), загадка (видна как подсказка), проверка, награда
  const L = Feats.list = [
    ['postman', 'Почтальон', 'Доставить десять писем.', 'Чужие слова тяжелее, чем кажутся.', () => dc('delivered') >= 10, { xp: 80, luck: 1 }],
    ['first_letter', 'Голубь', 'Доставить первое письмо.', null, () => dc('delivered') >= 1, { xp: 15 }],
    ['nosy', 'Любопытная Варвара', 'Вскрыть пять чужих писем.', 'Печать — это лишь воск.', () => dc('peeked_letters') >= 5, { xp: 20 }],
    ['thief_ink', 'Чернильный вор', 'Забрать деньги из чужого письма.', null, () => dc('stole_letter_money') >= 1, { xp: 5 }],
    ['forgiver', 'Отпустивш[ий|ая] долги', 'Простить три чужих долга по распискам.', 'Бумагу можно не только предъявить.', () => dc('forgiven') >= 3, { xp: 60, fx: ['blessed', 1440] }],
    ['cook_scholar', 'Кухонный книжник', 'Выучить пять рецептов.', 'Пятна жира — тоже письмена.', () => dc('recipes') >= 5, { xp: 50 }],
    ['decoder', 'Тайновед', 'Разгадать тайнопись.', 'Иногда надо читать с конца.', () => dc('ciphers') >= 1, { xp: 40 }],
    ['cachehunter', 'Кладоискатель', 'Найти три тайника по запискам.', 'Записки не всегда врут.', () => dc('caches') >= 3, { xp: 70, luck: 1 }],
    ['diarist', 'Собиратель страниц', 'Собрать дневник из пяти страниц.', null, () => dc('series_done') >= 1, { xp: 60 }],
    ['archivist', 'Хранитель чужих жизней', 'Собрать три дневника целиком.', 'Пять страниц — одна жизнь.', () => dc('series_done') >= 3, { xp: 150, fx: ['focus', 2880] }],
    ['midnight', 'Полуночни[к|ца]', 'Прийти на тайную встречу в полночь.', 'Кто-то ждёт у колодца, когда все спят.', () => dc('meets') >= 1, { xp: 30 }],
    ['catkeeper', 'Кошачья совесть', 'Найти кота по объявлению — и оставить себе.', 'Рыжий, наглый, левое ухо драное.', () => dc('kept_cat') >= 1, { xp: 10, fx: ['joy', 2880] }],
    ['finder', 'Бюро находок', 'Вернуть хозяевам три пропажи по объявлениям.', null, () => dc('returned') >= 3, { xp: 60 }],
    ['paper_hoard', 'Бумажная душа', 'Найти тридцать бумаг.', null, () => dc('found') >= 30, { xp: 40 }],
    ['peacemaker', 'Миротвор[ец|ица]', 'Помирить три враждующие пары соседей.', 'Межа делит землю, а не людей.', () => nc('reconciled') >= 3, { xp: 90, fx: ['blessed', 2880] }],
    ['agitator', 'Подстрекатель', 'Трижды подлить масла в соседскую ссору.', null, () => nc('stoked') >= 3, { xp: 10 }],
    ['benefactor', 'Благодетель', 'Заплатить чужой долг.', null, () => nc('paid_debts') >= 1, { xp: 30 }],
    ['matchmaker', 'Сват[|ья]', 'Дождаться свадьбы, к которой ты приложил[|а] руку.', 'Письмо, ещё письмо — и каравай.', () => nc('weddings') >= 1 && dc('delivered') >= 2, { xp: 80, fx: ['joy', 2880] }],
    ['watcher', 'Глаза улицы', 'Заметить двадцать соседских сцен.', null, () => nc('scenes') >= 20, { xp: 30 }],
    ['bench_sage', 'Мудрец с лавки', 'Посидеть на лавках полсотни раз.', 'Ноги — не главное в жизни. Но главное — не ноги.', () => lc('sat') >= 50, { xp: 40, fx: ['calm', 1440] }],
    ['rummager', 'Ворошитель бочек', 'Перерыть тридцать чужих бочек, ящиков и мешков.', null, () => lc('rummaged') >= 30, { xp: 30 }],
    ['peeper', 'Подглядывающ[ий|ая]', 'Заглянуть в пятнадцать чужих окон.', 'За стеклом — чужая жизнь.', () => lc('peeked') >= 15, { xp: 15 }],
    ['wishmaker', 'Щедрый фонтан', 'Бросить в фонтаны двадцать монет.', 'Седьмая монета — счастливая. А двадцатая?', () => lc('fountain_coins') >= 20, { xp: 30, luck: 1 }],
    ['star_gazer', 'Звездочёт', 'Тридцать раз смотреть на небо.', null, () => lc('sky_looks') >= 30, { xp: 40, fx: ['focus', 1440] }],
    ['songbird', 'Певчая птица', 'Спеть тридцать песен.', null, () => lc('songs_sung') >= 30, { xp: 30 }],
    ['performer', 'Подмостки', 'Выступить на помосте десять раз.', 'Публика любит смелых. И тухлые яйца.', () => lc('performances') >= 10, { xp: 50 }],
    ['strongback', 'Ворочатель валунов', 'Сдвинуть десять валунов.', 'Под камнем тоже есть жизнь.', () => lc('boulders') >= 10, { xp: 40, str: 1 }],
    ['petlover', 'Друг зверей', 'Погладить пятнадцать зверей.', null, () => lc('petted') >= 15, { xp: 30 }],
    ['bird_friend', 'Птичья мать', 'Покормить птиц двадцать раз.', 'Крошки возвращаются.', () => lc('birds_fed') >= 20, { xp: 30 }],
    ['good_soul', 'Добрая душа', 'Сделать двадцать добрых дел.', null, () => lc('good_deeds') >= 20, { xp: 100, fx: ['blessed', 2880] }],
    ['jester', 'Шут гороховый', 'Рассказать двадцать шуток.', null, () => lc('jokes') >= 20, { xp: 25 }],
    ['secret_keeper', 'Хранитель тайн', 'Найти пятнадцать тайников и секретов.', 'Под половиком, за камнем, в дупле…', () => lc('secrets') >= 15, { xp: 120, luck: 1 }],
    // несколько условий сразу — находятся экспериментом
    ['night_song', 'Серенада', 'Спеть песню в полночь под фонарём в городе.', 'Фонарь, полночь, голос.', () => Feats._flag('night_song'), { xp: 40, fx: ['joy', 1440] }],
    ['rain_dance', 'Под дождём', 'Плясать (размяться) под проливным дождём.', 'Небо плачет — а ты?', () => Feats._flag('rain_dance'), { xp: 30 }],
    ['moon_wish', 'Лунное желание', 'Бросить монету в фонтан в полнолуние, ночью.', 'Серебро в воде, серебро в небе.', () => Feats._flag('moon_wish'), { xp: 60, luck: 1 }],
    ['hungry_reader', 'Голодный книжник', 'Читать бумаги, когда сам[|а] голод[ен|на].', null, () => Feats._flag('hungry_reader'), { xp: 15 }],
    ['grave_poet', 'Поэт кладбищ', 'Прочитать надписи на десяти могилах.', 'Имена хотят, чтобы их читали.', () => pc('graves_read') >= 10, { xp: 50 }],
    ['wanderer', 'Перекати-поле', 'Побывать в тридцати землях.', null, () => pc('regions') >= 30, { xp: 120 }],
    ['nightwalker', 'Ночная тень', 'Пройти тысячу шагов ночью.', null, () => pc('steps_night') >= 1000, { xp: 60 }],
    ['bookworm', 'Книжный червь', 'Прочитать двадцать книг и бумаг.', null, () => pc('books') + dc('read') >= 20, { xp: 50, int: 1 }],
    ['silent', 'Молчун', 'Провести три дня ни с кем не разговаривая.', null, () => pc('silent_days') >= 3, { xp: 30 }],
    ['alms', 'Подающ[ий|ая]', 'Подать милостыню десять раз.', null, () => pc('alms') >= 10, { xp: 40 }],
    ['storm_child', 'Дитя бури', 'Пережить пять гроз под открытым небом.', null, () => pc('storms') >= 5, { xp: 40 }],
    ['ghost_friend', 'Собеседник мёртвых', 'Поговорить с духами пять раз.', 'Ночью череп иногда смотрит в ответ.', () => pc('ghost_talks') + pc('spirit_talks') >= 5, { xp: 70 }],
    ['all_trades', 'Мастер на все руки', 'Найти тридцать сочетаний вещей.', null, () => lc('combos_found') >= 30, { xp: 100 }],
    ['very_rare', 'Белая ворона', 'Получить двадцать пять тайных заслуг.', 'Ты читаешь это — значит, на верном пути.', () => Feats.count() >= 25, { xp: 300, fx: ['blessed', 4320], luck: 1 }],
  ];
  const S = () => { const p = G.P; if (!p) return {}; p.feats = p.feats || {}; return p.feats; };
  Feats.count = () => Object.keys(S()).filter((k) => k[0] !== '_').length;
  Feats._flag = (k) => !!S()['_' + k];
  Feats.setFlag = (k) => { if (!G.P) return; S()['_' + k] = 1; Feats.check(); };
  Feats.has = (id) => !!S()[id];
  Feats.check = function () {
    if (!G.P || G.P.dead) return;
    const s = S();
    for (const f of L) {
      if (s[f[0]]) continue;
      let ok = false;
      try { ok = f[4](); } catch (e) { ok = false; }
      if (!ok) continue;
      s[f[0]] = Math.floor(G.S.time / 1440) + 1;
      Feats.reward(f);
    }
  };
  Feats.reward = function (f) {
    const r = f[5] || {}, p = G.P;
    if (r.xp) Gm.xp(r.xp);
    if (r.luck) p.base.luck = (p.base.luck || 5) + r.luck;
    if (r.str) p.base.str = (p.base.str || 5) + r.str;
    if (r.int) p.base.int = (p.base.int || 5) + r.int;
    if (r.fx && D.effects[r.fx[0]]) Gm.fx(r.fx[0], r.fx[1]);
    if (r.luck || r.str || r.int) Gm.calc();
    Gm.msg('✦ Тайная заслуга: «' + Gm.fmt(f[1]) + '». ' + Gm.fmt(f[2]), '#ffe080');
    try { Gm.note('Тайная заслуга: «' + Gm.fmt(f[1]) + '» — ' + Gm.fmt(f[2]), 'life'); } catch (e) { /* */ }
    if (E.Feats.toast) E.Feats.toast(f);
  };
  // всплывашка сверху: имя заслуги, держится несколько секунд и гаснет
  Feats.toast = function (f) { Feats.last = { n: Gm.fmt(f[1]), t: performance.now() }; if (E.UI && E.UI.render) E.UI.render(); };
  if (E.UI && E.UI.drawHUD3D) {
    const hud0 = E.UI.drawHUD3D;
    E.UI.drawHUD3D = function (ctx, t, v) {
      hud0.apply(this, arguments);
      const l = Feats.last;
      if (!l) return;
      const age = performance.now() - l.t;
      if (age > 5200) { Feats.last = null; return; }
      const a = age < 300 ? age / 300 : age > 4400 ? 1 - (age - 4400) / 800 : 1;
      const fpx = Math.max(11, Math.round(t.fpx * 0.95));
      ctx.save(); ctx.globalAlpha = Math.max(0, a);
      ctx.font = fpx + 'px ' + t.family; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const s1 = 'ТАЙНАЯ ЗАСЛУГА', s2 = l.n;
      const w = Math.max(ctx.measureText(s1).width, ctx.measureText(s2).width) + fpx * 3;
      const cx = v.vx0 + v.vw / 2, y = v.vy0 + fpx * 4.6;
      ctx.fillStyle = 'rgba(20,14,6,0.82)'; ctx.fillRect(cx - w / 2, y - fpx * 1.3, w, fpx * 2.7);
      ctx.strokeStyle = '#d8b050'; ctx.lineWidth = 1; ctx.strokeRect(cx - w / 2 + 0.5, y - fpx * 1.3 + 0.5, w - 1, fpx * 2.7 - 1);
      ctx.fillStyle = '#c8a050'; ctx.fillText(s1, cx, y - fpx * 0.55);
      ctx.fillStyle = '#ffe8a0'; ctx.fillText(s2, cx, y + fpx * 0.65);
      ctx.restore();
      if (E.UI) E.UI.animUntil = Math.max(E.UI.animUntil || 0, performance.now() + 200);
    };
  }
  Feats.screen = function () {
    Feats.check();
    const s = S(), lines = [];
    const got = L.filter((f) => s[f[0]]), left = L.filter((f) => !s[f[0]]);
    lines.push('Открыто: ' + got.length + ' из ' + L.length + '. Остальные — скрыты, пока не случатся.', '');
    for (const f of got) lines.push('✦ ' + Gm.fmt(f[1]) + ' — ' + Gm.fmt(f[2]));
    const hints = left.filter((f) => f[3]);
    if (hints.length) {
      lines.push('', 'Загадки (три из ещё не открытых):');
      const dd = Math.floor(G.S.time / 1440);
      for (let i = 0; i < Math.min(3, hints.length); i++) lines.push('  ? ' + Gm.fmt(hints[(dd + i * 7) % hints.length][3]));
    }
    E.UI.textScreen('Тайные заслуги', lines);
  };
  // проверка — раз в несколько ходов и каждый час
  let tick = 0;
  const et0 = Gm.endTurn;
  Gm.endTurn = function () { const r = et0.apply(this, arguments); if (++tick % 25 === 0) { try { Feats.check(); } catch (e) { console.warn('feats', e); } } return r; };
  // условия, что ловятся в момент действия
  if (E.Life) {
    const Life = E.Life;
    const T = E.T;
    const nearT = (id) => { const m = G.map, p = G.P; if (!m || id == null) return false; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = p.x + dx, y = p.y + dy; if (x >= 0 && y >= 0 && x < m.w && y < m.h && m.tiles[y * m.w + x] === id) return true; } return false; };
    const sing0 = Life.sing;
    if (sing0) Life.sing = function () { const r = sing0.apply(this, arguments); try { const h = hour(); if ((h === 23 || h === 0) && G.map.sett >= 0 && nearT(T.LAMPPOST)) Feats.setFlag('night_song'); } catch (e) { /* */ } return r; };
    const ex0 = Life.exercise;
    if (ex0) Life.exercise = function () { const r = ex0.apply(this, arguments); try { if (['rain', 'storm'].includes(Gm.weather()) && Gm.outdoors()) Feats.setFlag('rain_dance'); } catch (e) { /* */ } return r; };
    // монета в фонтан (счёт ведёт досуг): ночью в полнолуние — особое желание
    let coins = -1;
    const et1 = Gm.endTurn;
    Gm.endTurn = function () { const r = et1.apply(this, arguments); try { const c = lc('fountain_coins'); if (coins >= 0 && c > coins && Gm.night() && Gm.fullMoon && Gm.fullMoon()) Feats.setFlag('moon_wish'); coins = c; } catch (e) { /* */ } return r; };
  }
  if (E.Docs) {
    const rd0 = E.Docs.read;
    E.Docs.read = function () { try { if ((G.P.hunger || 100) < 15) Feats.setFlag('hungry_reader'); } catch (e) { /* */ } const r = rd0.apply(this, arguments); Feats.check(); return r; };
  }
})(window.EOF);
