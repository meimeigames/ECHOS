'use strict';
// Посуда. Похлёбку не сваришь в ладонях: нужен котелок, казан или горшок; жарить — на сковороде,
// в казане или на прутике над углями; в печи — на поду или в печном горшке. У очага в доме висит
// хозяйский казан, у печи — свои горшки: ими можно пользоваться, но с собой их не унесёшь.
// Готовое раскладывается по мискам (похлёбки, каши), на тарелки (жаркое, рыба, пироги) и в кружки
// (отвары, компоты) — сколько их есть в сумке. Что не влезло — остаётся в котле, и есть его можно
// прямо оттуда, порцию за порцией. Только котёл, что стоит на сильном огне, — горячий: сначала
// убавь огонь (E у огня → «Убавить огонь»), иначе обожжёшься. Пустая миска возвращается в сумку.
// Сохранения: новые вещи и поля блюд (pot, por, vsB, hot, potAt) — только добавляются.
(function (E) {
  const D = E.D, G = E.G, Gm = E.Gm, U = E.U, T = E.T, TL = E.TL, UI = E.UI, Items = E.Items, CK = E.Cook;
  if (!D || !Gm || !CK || !Items) return;
  const CW = E.Cookware = {};
  const item = (id, o) => { if (!D.items[id]) D.items[id] = Object.assign({ id, t: 'misc', st: 0 }, o); };
  item('pot', { n: 'Котелок', g: 'm', w: 1.6, v: 14, cookware: 'pot', d: 'Медный походный котелок с дужкой. Вешается над костром на треногу. Похлёбка, каша, уха, отвар — на три миски.' });
  item('kazan', { n: 'Казан', g: 'm', w: 4, v: 32, cookware: 'kazan', d: 'Тяжёлый чугунный казан с ушками. Варить, тушить и жарить — на пятерых.' });
  item('clay_pot', { n: 'Глиняный горшок', g: 'm', w: 1, v: 5, cookware: 'clay_pot', d: 'Горшок под крышкой. В печи или в очаге томит кашу и щи — на двоих.' });
  item('frypan', { n: 'Сковорода', g: 'f', w: 1.5, v: 12, cookware: 'frypan', d: 'Чугунная сковорода на длинной ручке. Мясо, рыба, грибы, оладьи — на двоих.' });
  item('bowl', { n: 'Миска', g: 'f', w: 0.3, v: 2, st: 1, serve: 'bowl', d: 'Деревянная миска. Под похлёбку, кашу, рагу.' });
  item('dish_plate', { n: 'Тарелка', g: 'f', w: 0.3, v: 3, st: 1, serve: 'plate', d: 'Глиняная тарелка. Под жаркое, рыбу, пирог.' });

  // ---------- в чём готовить ----------
  // cap — сколько порций, wet — варить, dry — жарить, at — у какого огня, own — своя вещь
  const V = CW.V = {
    pot: { n: 'Котелок', pre: 'котелке', gen: 'котелка', cap: 3, wet: 1, dry: 0, at: ['CAMPFIRE', 'HEARTH', 'KILN'], own: 'pot' },
    kazan: { n: 'Казан', pre: 'казане', gen: 'казана', cap: 5, wet: 1, dry: 1, at: ['CAMPFIRE', 'HEARTH', 'KILN', 'OVEN'], own: 'kazan' },
    clay_pot: { n: 'Глиняный горшок', pre: 'горшке', gen: 'горшка', cap: 2, wet: 1, dry: 0, at: ['OVEN', 'HEARTH'], own: 'clay_pot' },
    frypan: { n: 'Сковорода', pre: 'сковороде', gen: 'сковороды', cap: 2, wet: 0, dry: 1, at: ['CAMPFIRE', 'HEARTH', 'KILN', 'OVEN'], own: 'frypan' },
    spit: { n: 'Прутик над углями', pre: 'на прутике', gen: 'прутика', cap: 1, wet: 0, dry: 1, spit: 1, at: ['CAMPFIRE', 'HEARTH', 'KILN'] },
    hearth_kazan: { n: 'Казан у очага', pre: 'казане у очага', gen: 'казана', cap: 4, wet: 1, dry: 1, at: ['HEARTH'], borrowed: 1 },
    oven_pot: { n: 'Печной горшок', pre: 'печном горшке', gen: 'горшка', cap: 3, wet: 1, dry: 0, at: ['OVEN'], borrowed: 1 },
    oven_floor: { n: 'Под печи', pre: 'на поду', gen: 'печи', cap: 4, wet: 0, dry: 1, at: ['OVEN'], borrowed: 1, floor: 1 },
  };
  const inPre = (id) => { const p = (V[id] || V.pot).pre; return /^на /.test(p) ? p : 'в ' + p; };
  CK.potGen = (id) => (V[id] ? V[id].gen : 'котла');
  const FIRES = ['OVEN', 'HEARTH', 'CAMPFIRE', 'KILN'];
  // огонь рядом: какой и где
  CW.fireHere = function (pref) {
    const m = G.map, P = G.P;
    if (!m || !P) return null;
    let best = null;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = P.x + dx, y = P.y + dy;
      if (x < 0 || y < 0 || x >= m.w || y >= m.h) continue;
      const tid = m.tiles[y * m.w + x];
      const k = FIRES.find((f) => T[f] != null && T[f] === tid);
      if (!k) continue;
      const pr = (pref && k === pref ? -10 : 0) + FIRES.indexOf(k) + Math.abs(dx) + Math.abs(dy);
      if (!best || pr < best.pr) best = { k, x, y, pr, key: m.key + ':' + x + ':' + y };
    }
    return best;
  };
  const kindsOf = (list) => new Set(list.map((b) => CK.tag(b).k));
  const isWet = (list) => { const ks = kindsOf(list); return ks.has('water') || ks.has('drink') || list.some((b) => /^milk/.test(b)); };
  const spitOk = (list) => list.every((b) => ['meat', 'fish', 'mush', 'veg', 'herb', 'spice'].includes(CK.tag(b).k)) && list.some((b) => ['meat', 'fish', 'mush'].includes(CK.tag(b).k));
  CW.fits = function (id, list, oven) {
    const v = V[id];
    if (!v) return false;
    const wet = isWet(list);
    if (wet) return !!v.wet;
    if (v.floor) return !!oven;
    if (v.spit) return spitOk(list);
    return !!v.dry;
  };
  const has = (b) => (G.P.inv || []).some((it) => it.b === b);
  // всё, в чём можно готовить у этого огня
  CW.options = function (fire) {
    fire = fire || CW.fireHere();
    if (!fire) return [];
    const out = [];
    for (const id in V) {
      const v = V[id];
      if (!v.at.includes(fire.k)) continue;
      if (v.own && !has(v.own)) continue;
      out.push(id);
    }
    return out;
  };
  // что выбрать само: своя посуда, потом хозяйская, прутик — в последнюю очередь
  const ORDER = ['oven_floor', 'pot', 'kazan', 'clay_pot', 'frypan', 'hearth_kazan', 'oven_pot', 'spit'];
  CK.vesselFor = function (list, oven, prefer) {
    const fire = CW.fireHere(oven ? 'OVEN' : null);
    if (!fire) return null;
    const opts = CW.options(fire).filter((id) => CW.fits(id, list, oven));
    if (prefer && opts.includes(prefer)) return CW.vessel(prefer, fire);
    opts.sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
    return opts.length ? CW.vessel(opts[0], fire) : null;
  };
  CW.vessel = (id, fire) => Object.assign({ id, fire: fire || CW.fireHere() }, V[id]);
  CK.vesselWhy = function (list, oven) {
    if (isWet(list)) return 'Варить не в чем. Нужен котелок, казан или глиняный горшок (у кузнеца, в лавке) — или очаг с казаном, печь с горшками.';
    if (oven) return 'Печь здесь, но печь не в чем.';
    return 'Жарить не в чем: нужна сковорода или казан. На прутике над углями можно только мясо, рыбу, грибы и коренья.';
  };

  // ---------- раскладываем ----------
  // какое блюдо во что: миска — жидкое и каши, тарелка — жаркое и рыба, кружка — питьё
  const WET = new Set(['soup', 'fishsoup', 'stew', 'porridge', 'salad', 'jar']);
  const DRINK = new Set(['compote', 'tea', 'milkdrink']);
  const PLATE = new Set(['roast', 'pan', 'cutlets']);
  const HAND = new Set(['fish', 'crayfish', 'flat', 'pie', 'sweetpie', 'loaf', 'pies', 'sweets', 'skewer']);
  const CUPS = ['cup', 'horn_cup'];
  let lastObj = null;
  // взять одну посудину: стопкой (миски, тарелки) — по счёту; кружку — пустую, ту самую
  function takeOne(ids) {
    lastObj = null;
    for (const b of ids) {
      if (!D.items[b]) continue;
      if (D.items[b].cont) { const o = G.P.inv.find((x) => x.b === b && !x.water); if (o) { Gm.removeItem(o); lastObj = o; return b; } continue; }
      if (Gm.count(b) > 0) { Gm.take(b, 1); return b; }
    }
    return null;
  }
  CK.serve = function (out, res, vs) {
    if (!out.length) return { text: '' };
    const sty = out[0].dv && out[0].dv.s;
    const P = G.P;
    // на прутике выходит шашлык; на поду — пироги и хлеб: им посуда не нужна
    if (vs && vs.spit) for (const it of out) { it.dv = Object.assign({}, it.dv, { s: 'skewer' }); }
    const style = vs && vs.spit ? 'skewer' : sty;
    let nBowl = 0, nPlate = 0, nCup = 0, nHand = 0;
    const left = [];
    for (const it of out) {
      let got = null;
      if (DRINK.has(style)) { got = takeOne(CUPS.concat(['bowl'])); if (got) { it.vsB = got; if (lastObj) it.vsU = lastObj; it.vs = got === 'bowl' ? 'bowl' : 'cup'; got === 'bowl' ? nBowl++ : nCup++; } }
      else if (WET.has(style)) { got = takeOne(['bowl']); if (got) { it.vsB = got; it.vs = 'bowl'; nBowl++; } }
      else if (PLATE.has(style)) { got = takeOne(['dish_plate', 'bowl']); if (got) { it.vsB = got; it.vs = got === 'bowl' ? 'bowl' : 'plate'; got === 'bowl' ? nBowl++ : nPlate++; } }
      else { got = takeOne(['dish_plate']); if (got) { it.vsB = got; it.vs = 'plate'; nPlate++; } else { nHand++; Gm.give(it); continue; } }
      if (got) Gm.give(it); else left.push(it);
    }
    // что не разложили — в котле: одна вещь «блюдо в котле» с порциями
    let pot = 0;
    if (left.length) {
      const it = left[0];
      it.pot = vs ? vs.id : 'pot';
      it.por = left.length;
      it.hot = G.S.time;
      it.potAt = vs && vs.fire ? vs.fire.key : null;
      if (vs && vs.borrowed) it.borrowed = 1;
      else if (vs && vs.own) { const v = P.inv.find((x) => x.b === vs.own); if (v) { Gm.removeItem(v); it.potU = v; } }
      it.w = (it.w || 0.6) + (it.potU ? it.potU.w || 1 : 0);
      Gm.give(it);
      pot = left.length;
    }
    const parts = [];
    if (nBowl) parts.push(nBowl + ' ' + U.plural(nBowl, 'миска', 'миски', 'мисок'));
    if (nPlate) parts.push(nPlate + ' ' + U.plural(nPlate, 'тарелка', 'тарелки', 'тарелок'));
    if (nCup) parts.push(nCup + ' ' + U.plural(nCup, 'кружка', 'кружки', 'кружек'));
    if (nHand) parts.push(nHand + ' ' + U.plural(nHand, 'порция', 'порции', 'порций') + ' в руки');
    if (pot) parts.push((parts.length ? 'остальное — ' : 'всё — ') + inPre(left[0].pot) + ' (' + pot + ' ' + U.plural(pot, 'порция', 'порции', 'порций') + ')');
    return { text: parts.join(', '), bowls: nBowl, plates: nPlate, cups: nCup, pot };
  };
  // после еды: порция из котла — котёл остаётся, пока не опустеет; миска — назад в сумку
  CK.afterEat = function (it) {
    if (it.pot && (it.por || 1) > 1) { it.por--; return; }
    Gm.removeItem(it);
    if (it.pot) {
      if (it.potU) { Gm.give(it.potU); Gm.msg('Котёл опустел: ' + (V[it.pot] ? V[it.pot].n.toLowerCase() : 'котелок') + ' — снова в сумке.', '#c8b890'); }
      else if (it.borrowed) Gm.msg('Котёл опустел. Ты ставишь его на место.', '#c8b890');
    }
    if (it.vsU) Gm.give(it.vsU); else if (it.vsB && D.items[it.vsB]) Gm.give(it.vsB, 1, true);
  };
  // имя: «Щи — в котелке (2 порции)», «Уха (в миске)»
  const name0 = Items.name;
  Items.name = function (it) {
    const n = name0.apply(this, arguments);
    if (!it || it.b !== 'dish') return n;
    if (it.pot) { const v = V[it.pot] || V.pot, k = it.por || 1; return n + ' — ' + inPre(it.pot) + ' (' + k + ' ' + U.plural(k, 'порция', 'порции', 'порций') + ')'; }
    if (it.vs) return n + (it.vs === 'plate' ? ' (на тарелке)' : it.vs === 'cup' ? ' (в кружке)' : ' (в миске)');
    return n;
  };

  // ---------- огонь: сильный или угли ----------
  const lowMap = () => (G.S.fireLow = G.S.fireLow || {});
  CW.isLow = (key) => !!key && (lowMap()[key] || 0) > G.S.time;
  CW.setLow = function (key, on) {
    const L = lowMap();
    for (const k in L) if (L[k] <= G.S.time) delete L[k];
    if (on) L[key] = G.S.time + 240; else delete L[key];
  };
  // горячо: котёл с огня, огонь рядом сильный, сварено недавно
  CW.burnRisk = function (it) {
    if (!it || !it.pot || it.hot == null) return false;
    if (G.S.time - it.hot > 50) return false;
    const f = CW.fireHere();
    if (!f || (it.potAt && it.potAt !== f.key)) return false;
    return !CW.isLow(f.key);
  };
  // у огня — «Убавить огонь» / «Раздуть огонь»
  const menu0 = CK.menu;
  CK.menu = function () {
    menu0.apply(this, arguments);
    const s = UI.top(), f = CW.fireHere();
    if (!s || !s.o || !Array.isArray(s.o.items) || !f) return;
    const low = CW.isLow(f.key);
    const it = { t: low ? 'Раздуть огонь (сейчас — угли)' : 'Убавить огонь — оставить угли', f: () => { CW.setLow(f.key, !low); Gm.msg(low ? 'Ты подкладываешь щепу и раздуваешь — пламя встаёт снова.' : 'Ты разгребаешь поленья и сбиваешь пламя. Остаются ровные угли — котёл можно трогать.', '#e0c890'); UI.pop(); Gm.endTurn(1); return 'keep'; } };
    const k = s.o.items.findIndex((x) => /Погреть руки/.test(x.t));
    s.o.items.splice(k < 0 ? s.o.items.length : k, 0, it);
    // есть из котла прямо тут
    const pots = G.P.inv.filter((x) => x.b === 'dish' && x.pot);
    if (pots.length) s.o.items.splice(1, 0, { t: 'Поесть из котла: ' + (pots[0].n0 || pots[0].n).toLowerCase() + (CW.burnRisk(pots[0]) ? ' (огонь сильный — горячо!)' : ''), f: () => { UI.pop(); Gm.use(pots[0]); return 'keep'; } });
  };
  // есть из котла: чужой казан — только у его очага; горячий — обжечься
  const use0 = Gm.use;
  Gm.use = function (it) {
    if (it && it.b === 'dish' && it.pot && it.borrowed) {
      const f = CW.fireHere();
      if (!f || (it.potAt && it.potAt !== f.key)) { Gm.msg('Казан остался у очага. Есть из него — только там.', '#c0a080'); return; }
    }
    const risk = it && it.b === 'dish' && CW.burnRisk(it);
    const r = use0.apply(this, arguments);
    if (risk) {
      setTimeout(() => {
        const P = G.P;
        if (!P || P.dead || !P.inv.includes(it)) return;
        Gm.hurtPlayer(Math.max(2, Math.round(P.mhp * 0.05)), 'fire');
        Gm.msg('Ай! Котёл прямо на огне — обжигаешь пальцы о дужку и губы о ложку. Убавь огонь, прежде чем есть.', '#ff9060');
      }, 1100);
    }
    return r;
  };
  // где стоит котёл, пока ешь из него: на том огне, где варился (js/game/handheld.js)
  const TOP = { CAMPFIRE: 0.16, HEARTH: 0.22, OVEN: 0.46, KILN: 0.12 };
  if (E.Hold) {
    E.Hold.placeHook = function (it) {
      if (!it || it.b !== 'dish' || !it.pot) return null;
      const f = CW.fireHere();
      if (!f || (it.potAt && it.potAt !== f.key)) return null;
      const P = G.P, V3 = UI.V3;
      const px = P.posX != null ? P.posX : P.x + 0.5, py = P.posY != null ? P.posY : P.y + 0.5;
      // на край огня, ближний к тебе
      const fx = f.x + 0.5, fy = f.y + 0.5, d = Math.hypot(px - fx, py - fy) || 1;
      const off = f.k === 'CAMPFIRE' || f.k === 'KILN' ? 0.42 : 0.3; // на камнях с краю, не в самом пламени
      return { map: G.map.key, x: fx + (px - fx) / d * off, y: fy + (py - fy) / d * off, top: TOP[f.k] || 0.15, yaw: V3 ? V3.yaw : 0, sit: f.k === 'OVEN' ? 0 : 1, fire: f.k };
    };
  }

  // ---------- где взять ----------
  const SH = E.Dlg && E.Dlg.SHOP;
  if (SH) {
    if (SH.general) SH.general.push('bowl', 'bowl', 'dish_plate', 'pot', 'clay_pot', 'frypan');
    if (SH.smith) SH.smith.push('pot', 'frypan', 'kazan');
    if (SH.inn) SH.inn.push('bowl', 'dish_plate');
    if (SH.bakery) SH.bakery.push('clay_pot');
    if (SH.junk) SH.junk.push('bowl', 'clay_pot');
    if (SH.tools) SH.tools.push('pot', 'frypan');
  }
  // походный набор: котелок и миски — каждому (и в старых сохранениях), один раз
  function kit() {
    const P = G.P;
    if (!P || P.dead || !P.flags || P.flags.cookkit1) return;
    P.flags.cookkit1 = 1;
    Gm.give('pot', 1, true); Gm.give('bowl', 2, true); Gm.give('dish_plate', 1, true);
    Gm.msg('В сумке звякает: походный котелок, две миски и тарелка. Есть из чего и в чём варить.', '#c8b890');
  }
  const tk0 = Gm.tick;
  Gm.tick = function () { const r = tk0.apply(this, arguments); try { kit(); } catch (e) { /* */ } return r; };
  // у огня «Сварить или пожарить» — у самого огня, в 3D (js/ui/cook3d.js); старый список — если UI.COOK_LIST
  {
    const mix0 = CK.mix0 = CK.mix;
    CK.mix = function (oven) {
      if (UI.COOK_LIST || !UI.cook3d || !CW.fireHere(oven ? 'OVEN' : null)) return mix0.apply(this, arguments);
      UI.cook3d(oven);
    };
  }
})(window.EOF);
