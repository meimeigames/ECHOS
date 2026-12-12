'use strict';
// Что в руках — живёт своей жизнью.
//  • Еду и питьё берёшь в руку и подносишь ко рту: откусываешь (сухое крошится), отпиваешь (капли).
//    Пока ешь — можно идти; съедено — когда рука опустилась.
//  • Тряхнёшь кружку с водой (резко крутанёшь головой, прыгнешь, бежишь) — расплещешь; сухой хлеб в руке крошится.
//  • Фонарь со свечой: свеча понемногу сгорает (12 ч), свет тускнеет, потом гаснет — вставь новую (E на фонаре в сумке).
//  • Кристальный фонарь: холодный голубой свет, не боится воды и ветра, но кристалл выдыхается — подпитай маной или осколком.
(function (E) {
  const D = E.D, G = E.G, Gm = E.Gm, U = E.U, UI = E.UI, Items = E.Items;
  const H = E.Hold = { cur: null, emitQ: [], lastFrame: 0, left: [] };
  const item = (id, n, g, t, o) => { if (!D.items[id]) D.items[id] = Object.assign({ id, n, g, t, w: 1, v: 1, d: '' }, o); };
  item('crumbs', 'Хлебные крошки', 'p', 'food', { w: 0.05, v: 0, food: 4, st: 1, d: 'Всё, что осталось от хлеба, который трясли.' });
  item('lantern_crystal', 'Кристальный фонарь', 'm', 'tool', { s: 'hand', w: 1.2, v: 140, d: 'Кристалл в серебряной клетке. Холодный голубой свет — ни ветер, ни вода не страшны. Кристалл выдыхается: подпитывай маной или осколком.' });
  if (D.items.candle) Object.assign(D.items.candle, { n: 'Свеча', st: 1, d: 'Восковая свеча. В фонаре горит полдня.' });
  if (D.items.lantern) D.items.lantern.d = 'Свеча за стеклом в железной клетке. Светит ровно, но свеча сгорает за полдня — носи запасные.';
  const FUEL = { lantern: 720, lantern_crystal: 1440 };
  const isLamp = (it) => !!(it && FUEL[it.b]);
  const fuelOf = (it) => (it.fuel == null ? FUEL[it.b] : it.fuel);
  H.fuelK = (it) => (isLamp(it) ? U.clamp(fuelOf(it) / FUEL[it.b], 0, 1) : 1);
  // насколько ярко светит вещь в руке: 0 — погасла
  H.glowK = (it) => { if (!isLamp(it)) return 1; const f = fuelOf(it); if (f <= 0) return 0; return it.b === 'lantern' ? 0.45 + 0.55 * Math.min(1, f / 240) : 0.3 + 0.7 * Math.min(1, f / 480); };
  const heldLamps = () => { const P = G.P; return P ? [P.eq.hand, P.eq.off].filter(isLamp) : []; };
  Gm.lanternHeld = () => heldLamps().some((it) => fuelOf(it) > 0);
  // свет фонаря для 3D: цвет, радиус, сила
  Gm.lanternLight = function () {
    const l = heldLamps().find((it) => fuelOf(it) > 0);
    if (!l) return null;
    const k = H.glowK(l);
    if (l.b === 'lantern_crystal') return { col: [0.55, 0.8, 1], r: 4 + 3.5 * k, i: 1.3 * k, crystal: 1 };
    return { col: [1, 0.8, 0.52], r: 3.5 + 3.5 * k, i: 1.25 * k * (0.92 + 0.08 * Math.sin(performance.now() / 90)) };
  };
  // имя в сумке: сколько осталось
  const name0 = Items.name;
  Items.name = function (it) {
    const n = name0.apply(this, arguments);
    if (!isLamp(it)) return n;
    const f = fuelOf(it);
    if (it.b === 'lantern') return n + (f > 0 ? ' (свеча: ' + Math.ceil(f / 60) + ' ч)' : ' (свеча догорела)');
    return n + (f > 0 ? ' (заряд: ' + Math.ceil(f / 60) + ' ч)' : ' (кристалл погас)');
  };
  // горит, пока в руке
  let lastT = null;
  function burn() {
    const P = G.P;
    if (!P || !G.S) return;
    const now = G.S.time;
    if (lastT == null || now < lastT || now - lastT > 1440 * 3) { lastT = now; return; }
    const dt = now - lastT;
    if (dt <= 0) return;
    lastT = now;
    for (const it of heldLamps()) {
      const f0 = fuelOf(it);
      if (f0 <= 0) continue;
      const f = Math.max(0, f0 - dt);
      it.fuel = f;
      if (it.b === 'lantern') {
        if (f0 > 60 && f <= 60) Gm.msg('Свеча в фонаре догорает — огонёк едва держится.', '#d0a060');
        if (f <= 0) { Gm.msg('Свеча догорела. Фонарь погас.' + (Gm.has('candle') ? ' В сумке есть свеча — вставь новую.' : ''), '#a08060'); Gm.calc && Gm.calc(); }
      } else {
        if (f0 > 120 && f <= 120) Gm.msg('Кристалл тускнеет — скоро нужна подпитка.', '#90b0e0');
        if (f <= 0) { Gm.msg('Кристалл погас. Подпитай его маной или осколком.', '#8090b0'); Gm.calc && Gm.calc(); }
      }
    }
  }
  const tk0 = Gm.tick;
  Gm.tick = function () { const r = tk0.apply(this, arguments); try { burn(); } catch (e) { /* */ } return r; };

  // фонарь в сумке: свеча, мана, осколок
  function lampMenu(it) {
    const P = G.P, items = [];
    if (it.b === 'lantern') {
      items.push({ t: 'Вставить новую свечу' + (Gm.has('candle') ? ' (свечи: ' + Gm.count('candle') + ')' : ' — нет свечи'), f: () => {
        if (!Gm.has('candle')) { Gm.msg('Свечи нет. Свечи продают в лавках и храмах.'); return 'keep'; }
        Gm.take('candle', 1); it.fuel = FUEL.lantern; UI.pop(); Gm.msg('Ты вставляешь свежую свечу. Фонарь снова светит ровно.', '#ffd890'); Gm.endTurn(1); return 'keep';
      } });
    } else {
      items.push({ t: 'Подпитать маной — 10 ОМ за 4 часа света (ОМ: ' + Math.floor(P.mp) + ')', f: () => {
        if (P.mp < 10) { Gm.msg('Не хватает маны.'); return 'keep'; }
        P.mp -= 10; it.fuel = Math.min(FUEL.lantern_crystal, fuelOf(it) + 240); Gm.msg('Мана стекает с пальцев в кристалл. Он теплеет голубым.', '#a0d0ff'); Gm.endTurn(1); return 'keep';
      } });
      items.push({ t: 'Вставить осколок маны — полный заряд' + (Gm.has('mana_shard') ? ' (осколки: ' + Gm.count('mana_shard') + ')' : ' — нет осколка'), f: () => {
        if (!Gm.has('mana_shard')) { Gm.msg('Осколка маны нет.'); return 'keep'; }
        Gm.take('mana_shard', 1); it.fuel = FUEL.lantern_crystal; UI.pop(); Gm.msg('Осколок тает в кристалле. Свет — как в первый день.', '#c0e0ff'); Gm.endTurn(1); return 'keep';
      } });
    }
    const slot = P.eq.hand === it ? 'hand' : P.eq.off === it ? 'off' : null;
    if (!slot && Gm.equip) items.push({ t: 'Взять в руку', f: () => { UI.pop(); Gm.equip(it); return 'keep'; } });
    UI.list({ title: Items.name(it), items });
  }

  // ---------- еда и питьё в руке ----------
  const DRY = /bread|rusk|pie|jerky|hazelnut|burnt|crumbs|cheese|dates|mushroom_fried/;
  const consumable = (it) => { const d = D.items[it.b] || {}; return d.t === 'food' || d.t === 'potion' || it.t === 'potion' || !!(it.cont && it.water); };
  const drinkish = (it) => { const d = D.items[it.b] || {}; return d.t === 'potion' || d.drink || it.drink || !!(it.cont && it.water); };
  H.dry = (it) => !!it && !drinkish(it) && (DRY.test(it.b) || (it.b === 'dish' && (it.ing || []).some((b) => /rye|bread|rusk/.test(b))));
  // как выглядит в руке: у каждой еды и питья — своя модель (js/ui/food3d.js); зелья и фляги — свои
  const F3 = () => UI.FOOD3D;
  // номер еды для руки: все стадии одной еды — «та же вещь» (в сохранение не попадает)
  let eatN = 0;
  const EID = new WeakMap();
  H.spriteOf = function (it, stage) {
    const d = D.items[it.b] || {};
    if (d.t === 'potion' || it.cont) return it;
    const rec = F3() && F3().recipe(it);
    if (rec) return { b: it.b, ing: it.ing, drink: it.drink, _eat: EID.get(it) || (EID.set(it, ++eatN), eatN), _bite: stage | 0 };
    if (drinkish(it)) return { b: 'old_mug' };
    if (d.herb || /berr|mushroom|shroom|onion|lingon|blueb|cloudb|seaweed/.test(it.b)) return { b: 'mushrooms' };
    return { b: 'bread' };
  };
  // живой ли кадр от первого лица: рука рисовалась только что
  H.live = () => !!(E.RT && E.RT.on && G.P && !G.P.dead && performance.now() - H.lastFrame < 1500 && !window.EOF_TEST_MG && !H.off);
  // как едят: сколько длится и когда «действия» (укус, глоток, горсть в рот, ложка)
  const ANIM = {
    bite: { dur: 2300, ev: [0.33, 0.5, 0.67] },
    toss: { dur: 2100, ev: [0.38, 0.56, 0.72] },
    spoon: { dur: 2500, ev: [0.32, 0.5, 0.68] },
    gulp: { dur: 1900, ev: [0.38, 0.54, 0.7] },
    sip: { dur: 2200, ev: [0.38, 0.56, 0.74] },
    swig: { dur: 1800, ev: [0.36, 0.52, 0.68] },
    potion: { dur: 1300, ev: [] },
    // со стола: блюдо перед собой, прибором — кусок за куском (три захода)
    table: { dur: 3600, ev: [0.3, 0.52, 0.74] },
  };
  // заход прибором: над блюдом → зачерпнуть (здесь блюдо убывает) → ко рту → снова над блюдом
  const TCYC = 0.22, TDIP = 0.34, TMOUTH = 0.72;
  H.start = function (it, done) {
    const drink = drinkish(it);
    const rec = F3() && F3().recipe(it), d = D.items[it.b] || {};
    const own = rec && d.t !== 'potion' && !it.cont;
    const tb = own && !H.noTable && F3().tableOf ? F3().tableOf(rec) : null;
    const anim = tb ? 'table' : own ? F3().animOf(rec) : drink ? 'potion' : 'bite';
    const A = ANIM[anim] || ANIM.bite;
    const stages = own ? [0, 1, 2, 3].map((s) => (tb ? Object.assign(H.spriteOf(it, s), { _tb: 1 }) : H.spriteOf(it, s))) : null;
    const dur = own ? A.dur : drink ? 1300 : 1550;
    const c = H.cur = { it, rec: own ? rec : null, anim, ev: own ? A.ev : [], stages, spr: stages ? stages[0] : H.spriteOf(it), drink: own ? !!rec.v : drink, dry: H.dry(it), t0: performance.now(), dur, done, bites: 0, fin: false };
    if (tb) {
      // стол: тарелка или доска по размеру блюда, прибор пустой и с куском
      const bx = F3().dishBox(stages[0]) || [-1, -0.5, -0.3, 1, 2, 0.3];
      // лёжа поперёк: длина (свой Y) — слева направо, ширина (свой X) — вглубь
      const len = (bx[4] - bx[1]) * 0.5, wid = (bx[3] - bx[0]) * 0.5;
      const pl = tb.plate === 'board' ? (len + 0.3).toFixed(1) + '|board|' + Math.max(0.9, wid + 0.4).toFixed(1) : (Math.max(len, wid) + 0.25).toFixed(1) + '|' + tb.plate;
      c.table = { tb, box: bx, plate: tb.plate ? { b: '$plate|' + pl } : null, ut0: { b: '$ut|' + tb.u }, ut1: { b: '$ut|' + tb.u + '|' + tb.mc + '|' + (tb.mi || '') + '|' + tb.mk, _bite: 1 } };
      // ставится в мир: на стол или стойку впереди, а нет — на землю у ног (тогда садишься)
      c.table.at = (H.placeHook && H.placeHook(it)) || placeDish(Math.max(len, wid) * 0.09 + 0.05);
      // каждый раз чуть по-разному: темп и места, откуда берёшь
      const j = () => (Math.random() - 0.5) * 0.035;
      c.ev = [0.3 + j(), 0.52 + j(), 0.74 + j()];
      c.dur = Math.round(c.dur * (0.92 + Math.random() * 0.2));
      c.table.spots = [0, 1, 2].map(() => [(Math.random() - 0.5) * 0.05, (Math.random() - 0.5) * 0.04]);
    }
    // все стадии собираются заранее — укус не мигает
    if (stages && UI.handGLPrep) UI.handGLPrep(c.table ? stages.concat([c.table.plate, c.table.ut0, c.table.ut1].filter(Boolean)) : stages);
    setTimeout(() => H.finish(c), c.dur + 400);
    UI.animUntil = Math.max(UI.animUntil || 0, performance.now() + c.dur + 100);
    return c;
  };
  H.finish = function (c) {
    c = c || H.cur;
    if (!c || c.fin) return;
    c.fin = true;
    if (H.cur === c) H.cur = null;
    // пустая посуда остаётся там, где ела (уходит из мира, только когда ушёл далеко)
    // посуда своя (миска, котёл) — забираешь с собой; на месте остаётся только трактирная
    if (c.table && c.table.at && !(c.it && (c.it.pot || c.it.vsB))) { H.left.push({ at: c.table.at, dish: c.stages[3], plate: c.table.plate, box: c.table.box, bowl: c.table.tb.bowl }); if (H.left.length > 4) H.left.shift(); }
    try { c.done(); } catch (e) { console.error(e); }
    UI.render && UI.render();
  };
  // что летит при действии: крошки (сухое), сок/капли (сочное, питьё), пар (горячее)
  function burst(c, i) {
    const r = c.rec;
    if (!r) { if (c.dry) H.emitQ.push({ k: 'crumb', n: 5 + Math.floor(Math.random() * 4) }); return; }
    if (r.v) { if (Math.random() < 0.7) H.emitQ.push({ k: 'drop', n: 1 + Math.floor(Math.random() * 3), c: [r.liq, r.foam || r.liq] }); return; }
    if (r.cr) H.emitQ.push({ k: 'crumb', n: 4 + Math.floor(Math.random() * 5) + (i === 0 ? 2 : 0), c: r.cr });
    if (r.juice) H.emitQ.push({ k: 'drop', n: 2 + Math.floor(Math.random() * 3), c: r.juice });
  }
  // каждый кадр (из отрисовки руки): фаза, укусы, конец
  H.frame = function (now) {
    H.lastFrame = now;
    const c = H.cur;
    if (!c) return null;
    const ph = (now - c.t0) / c.dur;
    if (ph >= 1) { H.finish(c); return null; }
    // поднести → есть/пить → опустить
    const r0 = c.rec ? 0.22 : 0.28, r1 = c.rec ? 0.84 : 0.82;
    const up = ph < r0 ? ph / r0 : ph > r1 ? (1 - ph) / (1 - r1) : 1;
    const e = up * up * (3 - 2 * up);
    let bob = 0, tilt = 0, jx = 0, jy = 0, jz = 0, roll = 0;
    if (!c.rec) {
      // зелья, фляги, прочее — как раньше
      if (c.drink) tilt = ph > 0.28 && ph < 0.82 ? Math.sin((ph - 0.28) / 0.54 * Math.PI) : 0;
      else {
        const bites = ph > 0.3 ? Math.min(3, Math.floor((ph - 0.3) / 0.17) + 1) : 0;
        if (bites > c.bites && ph < 0.82) { c.bites = bites; if (c.dry) H.emitQ.push({ k: 'crumb', n: 5 + Math.floor(Math.random() * 4) }); }
        bob = ph > 0.3 && ph < 0.82 ? Math.abs(Math.sin((ph - 0.3) / 0.17 * Math.PI)) : 0;
      }
      if (c.drink && ph > 0.4 && ph < 0.75 && Math.random() < 0.08) H.emitQ.push({ k: 'drop', n: 1 });
      return (c._last = { it: c.spr, e, bob, tilt, drink: c.drink, ph });
    }
    // действия: стадия растёт в самый момент укуса/глотка
    let st = 0, pulse = 0, pi = -1;
    for (let i = 0; i < c.ev.length; i++) {
      if (ph >= c.ev[i]) st = i + 1;
      const u = (ph - (c.ev[i] - 0.07)) / 0.13;
      if (u > 0 && u < 1) { const p = Math.sin(u * Math.PI); if (p > pulse) { pulse = p; pi = i; } }
    }
    if (st > c.bites) { for (let i = c.bites; i < st; i++) burst(c, i); c.bites = st; }
    if (c.table) return tableFrame(c, ph, st);
    const sgn = pi % 2 ? 1 : -1, after = (ph - (c.ev[0] || 0.3)) / Math.max(0.01, r1 - (c.ev[0] || 0.3));
    // между действиями жуют: рука чуть опускается в такт
    const chew = after > 0 && ph < r1 ? Math.abs(Math.sin(after * Math.PI * 9)) * (1 - pulse) : 0;
    switch (c.anim) {
      case 'bite':
        // рывок ко рту, «оторвать» кусок с поворотом кисти, отвести
        jz = 0.045 * pulse; jy = 0.012 * pulse - 0.008 * chew; jx = 0.012 * pulse;
        roll = sgn * 0.16 * Math.max(0, Math.sin(Math.min(1, pulse * 1.4) * Math.PI)) * (ph > (c.ev[pi] || 0) ? 1 : 0.3);
        bob = chew * 0.6;
        break;
      case 'toss':
        // вскинуть горсть и опрокинуть в рот
        jy = 0.05 * pulse; jz = 0.03 * pulse; tilt = 0.55 * pulse; bob = chew * 0.7;
        break;
      case 'spoon':
        // ложку зачерпнуть (миска чуть ниже), поднести (выше и ближе)
        // миску держат ниже — видно, что в ней; ложку подносят ко рту
        jy = -0.075 * e + 0.04 * pulse - 0.004 * chew; jz = 0.02 * pulse - 0.02 * e; jx = 0.03 * e; bob = chew * 0.4;
        break;
      default: {
        // питьё: наклон растёт к середине, на каждом глотке — ещё чуть больше
        const big = c.anim === 'swig' ? 1.25 : c.anim === 'sip' ? 0.7 : 1;
        const w = ph > r0 && ph < r1 ? Math.sin((ph - r0) / (r1 - r0) * Math.PI) : 0;
        tilt = (0.75 * w + 0.25 * pulse) * big; jz = 0.02 * w; jy = 0.01 * pulse;
      }
    }
    // горячее парит, пока в руке
    if (c.rec.steam && ph < r1 && Math.random() < 0.22) H.emitQ.push({ k: 'steam', n: 1 });
    c.spr = c.stages[Math.min(3, st)];
    return (c._last = { it: c.spr, e, bob, tilt, drink: c.drink, ph, jx, jy, jz, roll });
  };
  // кадр «со стола»: где блюдо (dishE — выдвинуто), где рука с прибором (ud — сдвиг, uw — кисть), что на приборе
  const sm = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
  const KF = {
    // [dx, dy, dz, кисть, поворот]: над блюдом, в блюде, у рта
    // шестое — насколько рука тянется за блюдом, где бы оно ни стояло (0 — у рта, по взгляду)
    hover: [-0.07, -0.035, -0.06, 0.55, 0.1, 0.7],
    dip: [-0.1, 0.045, 0.0, 1.02, 0.18, 1],
    mouth: [-0.29, -0.05, 0.2, -0.05, -0.28, 0],
  };
  H.TKF = KF;
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  function tableFrame(c, ph, st) {
    const T = c.table, ev = c.ev;
    // блюдо выдвигается снизу в начале и уходит в конце
    const dishE = sm(ph / 0.14) * sm((1 - ph) / 0.1);
    let kf = null, morsel = false, chew = 0;
    const c0 = ev[0] - TDIP * TCYC, cN = ev[ev.length - 1] + (1 - TDIP) * TCYC;
    let spot = null;
    if (ph < c0) kf = mix([0, 0, 0, 0, 0, 0], KF.hover, sm((ph - 0.06) / (c0 - 0.06)));
    else if (ph >= cN) kf = mix(KF.hover, [0, 0, 0, 0, 0, 0], sm((ph - cN) / 0.1));
    else {
      // какой заход: тот, чьё «зачерпнуть» ближе всего впереди или только что прошло
      let i = 0;
      while (i < ev.length - 1 && ph >= ev[i] + (1 - TDIP) * TCYC) i++;
      const u = (ph - (ev[i] - TDIP * TCYC)) / TCYC;
      if (u < TDIP) kf = mix(KF.hover, KF.dip, sm(u / TDIP));
      else if (u < TMOUTH) kf = mix(KF.dip, KF.mouth, sm((u - TDIP) / (TMOUTH - TDIP)));
      else { kf = mix(KF.mouth, KF.hover, sm((u - TMOUTH) / (1 - TMOUTH))); chew = Math.sin((u - TMOUTH) / (1 - TMOUTH) * Math.PI); }
      morsel = u >= TDIP && u < TMOUTH + 0.06;
      // у рта — наклон головы к прибору
      T.lean = u >= TDIP ? Math.sin(Math.min(1, (u - TDIP) / (TMOUTH - TDIP + 0.1)) * Math.PI) : 0;
      spot = T.spots && T.spots[i];
    }
    T.bob = chew; T.k = dishE;
    if (c.rec.steam && Math.random() < 0.18 * dishE) H.emitQ.push({ k: 'steam', n: 1, at: 'dish' });
    c.spr = c.stages[Math.min(3, st)];
    return { it: c.spr, table: true, dish: c.spr, plate: T.plate, box: T.box, bowl: T.tb.bowl, ut: morsel ? T.ut1 : T.ut0, dishE, ud: kf.slice(0, 3), uw: kf[3], ur: kf[4], fw: kf[5], spot, at: T.at, wp: T.wp, bob: chew * 0.5, e: 1, ph };
  }
  // ---------- блюдо в мире ----------
  // поверхности, на которые ставят еду: высота столешницы над землёй (как в моделях js/ui/view3d_furn.js)
  const TOPS = { TABLE: 0.46, ALCHTABLE: 0.46, COUNTER: 0.56, WORKBENCH: 0.5, BARREL: 0.56 };
  let TOPID = null;
  function placeDish(rad) {
    const P = G.P, m = G.map, V3 = UI.V3, T = E.T, RT = E.RT;
    if (!P || !m || !V3 || !T) return null;
    if (!TOPID) { TOPID = new Map(); for (const k in TOPS) if (T[k] != null) TOPID.set(T[k], TOPS[k]); }
    const px = P.posX != null && Math.floor(P.posX) === P.x ? P.posX : P.x + 0.5, py = P.posY != null && Math.floor(P.posY) === P.y ? P.posY : P.y + 0.5;
    const yaw = V3.yaw || 0, fx = Math.sin(yaw), fy = -Math.cos(yaw);
    const tileAt = (x, y) => (x < 0 || y < 0 || x >= m.w || y >= m.h ? -1 : m.tiles[y * m.w + x]);
    const blocked = (x, y) => (RT && RT.blocked ? RT.blocked(x, y) : false);
    const tx0 = Math.floor(px), ty0 = Math.floor(py);
    // вперёд по взгляду: первая столешница — туда; стена раньше — ставим на землю перед ней
    for (let t = 0.2; t <= 1.05; t += 0.05) {
      const x = px + fx * t, y = py + fy * t, tx = Math.floor(x), ty = Math.floor(y);
      if (tx === tx0 && ty === ty0) continue;
      const top = TOPID.get(tileAt(tx, ty));
      if (top != null) {
        // чуть внутрь от края, но не дальше середины
        const d = Math.min(t + 0.16, t + 0.5);
        return { map: m.key, x: px + fx * d, y: py + fy * d, top, yaw, sit: 0 };
      }
      if (blocked(tx, ty)) { const d = Math.max(0.2, Math.min(0.34, t - rad - 0.04)); return { map: m.key, x: px + fx * d, y: py + fy * d, top: 0, yaw, sit: 1 }; }
    }
    return { map: m.key, x: px + fx * 0.34, y: py + fy * 0.34, top: 0, yaw, sit: 1 };
  }
  const lerpA = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * k; };
  // голова (из js/ui/view3d.js, до руки): смотреть на блюдо, присесть к земле, кивнуть к ложке, жевать, запрокинуть кружку
  // ctx: { gox, goz, RO, groundAt }
  H.camHook = function (cam, ctx) {
    const c = H.cur, now = performance.now();
    // где стоит блюдо этого кадра (в координатах кадра)
    const wpOf = (at) => { const gx = ctx.gox + at.x, gz = ctx.goz + at.y; return [gx - ctx.RO[0], ctx.groundAt(gx, gz) + at.top, gz - ctx.RO[1]]; };
    for (const l of H.left) l.wp = l.at.map === (G.map && G.map.key) ? wpOf(l.at) : null;
    if (H.left.length) H.left = H.left.filter((l) => l.wp && Math.hypot(l.wp[0] - cam.x, l.wp[2] - cam.z) < 10);
    if (!c || c.fin) return;
    const ph = U.clamp((now - c.t0) / c.dur, 0, 1);
    if (c.table && c.table.at && c.table.at.map === (G.map && G.map.key)) {
      const T = c.table, wp = T.wp = wpOf(T.at);
      const k = sm(ph / 0.13) * sm((1 - ph) / 0.12);
      // сесть к блюду на земле
      cam.y -= 0.42 * T.at.sit * k;
      const dx = wp[0] - cam.x, dy = wp[1] - cam.y, dz = wp[2] - cam.z, hd = Math.hypot(dx, dz);
      const tp = Math.atan2(dy, hd) + 0.3, ty = Math.atan2(dx, -dz);
      cam.yaw = lerpA(cam.yaw, ty, k * 0.85);
      cam.pitch = cam.pitch + (tp - cam.pitch) * k - 0.06 * (T.lean || 0) * k;
      cam.y += -0.008 * (T.bob || 0);
      return;
    }
    // с руки: кивнуть к куску, жевать; пить — запрокинуть голову
    const f = c._last;
    if (!f) return;
    if (c.drink) cam.pitch += 0.28 * (f.tilt || 0);
    else { cam.pitch -= 0.05 * (f.e || 0) - 0.03 * (f.jz ? f.jz / 0.045 : 0); cam.y -= 0.006 * (f.bob || 0); }
  };
  const use0 = Gm.use;
  Gm.use = function (it) {
    if (it && isLamp(it)) { lampMenu(it); return; }
    if (!it || H.cur || !consumable(it) || !H.live()) return use0.apply(this, arguments);
    const P = G.P;
    // окна закрываются: еду — в руку
    while (UI.stack.length > 1 && UI.top() && UI.top().name !== 'game') UI.pop();
    H.start(it, () => {
      if (!P.inv.includes(it) || P.dead) return;
      use0.call(Gm, it);
      for (const s of ['hand', 'off']) if (P.eq[s] && !P.inv.includes(P.eq[s])) P.eq[s] = null;
    });
  };

  // ---------- тряска: расплескать, раскрошить ----------
  let lastSpill = 0;
  H.shake = function (rate, dt) {
    const P = G.P;
    if (!P || P.dead || !(rate > 0) || !(dt > 0)) return;
    const over = Math.max(0, rate - 4.5);
    if (!over) return;
    const held = [P.eq.hand, P.eq.off].filter(Boolean);
    if (H.cur && P.inv.includes(H.cur.it)) held.push(H.cur.it);
    for (const it of held) {
      const d = D.items[it.b] || {};
      const liquid = (it.cont && it.water) || (d.t === 'food' && d.drink);
      if (liquid) {
        it.slosh = (it.slosh || 0) + over * dt;
        if (Math.random() < over * dt * 2) H.emitQ.push({ k: 'drop', n: 2 + Math.floor(over) });
        if (it.slosh > 3) {
          it.slosh = 0;
          if (it.cont) {
            const base = D.items[it.b] || {};
            if (base.sips) { it.sips = (it.sips == null ? base.sips : it.sips) - 1; if (it.sips <= 0) { it.water = null; it.sips = null; } }
            else if (it.b !== 'holy_vessel') it.water = null;
          } else if ((it.q || 1) > 1) it.q--; else { Gm.removeItem(it); for (const s of ['hand', 'off']) if (P.eq[s] === it) P.eq[s] = null; }
          if (performance.now() - lastSpill > 3000) { lastSpill = performance.now(); Gm.msg(it.cont ? (it.water ? 'Вода плещет через край — часть пролилась.' : 'Расплескал всё до капли.') : 'Выплеснулось через край: ' + d.n.toLowerCase() + '.', '#80b0e0'); }
          H.emitQ.push({ k: 'drop', n: 10 });
        }
      } else if (H.dry(it) && d.t === 'food') {
        it.crumb = (it.crumb || 0) + over * dt;
        if (Math.random() < over * dt * 2.5) H.emitQ.push({ k: 'crumb', n: 2 + Math.floor(over / 2) });
        if (it.crumb > 6) {
          it.crumb = 0;
          if ((it.q || 1) > 1) it.q--; else { Gm.removeItem(it); for (const s of ['hand', 'off']) if (P.eq[s] === it) P.eq[s] = null; }
          Gm.give('crumbs', 1, true);
          if (performance.now() - lastSpill > 3000) { lastSpill = performance.now(); Gm.msg('Сухой хлеб крошится в руке — остались крошки.', '#c8b080'); }
        }
      }
    }
  };

  // ---------- где взять ----------
  const SH = E.Dlg && E.Dlg.SHOP;
  if (SH) {
    if (SH.general) SH.general.push('candle', 'candle');
    if (SH.magic) SH.magic.push('lantern_crystal');
    if (SH.tools) SH.tools.push('candle');
  }
  const CR = E.Crafts && E.Crafts.recipes;
  if (CR && CR.JEWELER) CR.JEWELER.list.push(['lantern_crystal', 1, { crystal: 2, silver_nugget: 1, mana_shard: 1 }, 5]);
})(window.EOF);
