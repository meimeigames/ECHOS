'use strict';
// Жизнь большого города, что лежит на нескольких землях (план — js/world/cityplan.js):
//  • у каждой семьи — свой дом где-то в городе (знать — в усадьбах у кремля, беднота — у стен и реки);
//  • житель появляется в той земле города, где он сейчас должен быть: дома, в храме, в таверне, на площади;
//    город больше не «повторяется» целиком в каждой своей земле;
//  • кому пора в другой конец города — идёт по улице к краю земли и переходит в соседнюю, как звери через границы;
//  • шаг из одного квартала в другой — не «прибытие в город» (имя города в журнале не повторяется).
(function (E) {
  const G = E.G, Gm = E.Gm, Ent = E.Ent, U = E.U, C = E.C, TL = E.TL, Time = E.Time;
  const MW = C.MW, MH = C.MH;
  const CL = E.CityLife = {};

  const planOf = (m) => (m && m.cityLvl && m.region && m.sett >= 0 && E.CityPlan ? E.CityPlan.of(G.W, m.region) : null);
  CL.planOf = planOf;

  // ---------- дома семей ----------
  const SC = { ruler: 100, noble: 90, merchant: 62, caravaneer: 55, mage: 56, alchemist: 50, priest: 52, librarian: 46, scholar: 46, innkeeper: 44, smith: 40, healer: 40, monk: 30, guard: 30, veteran: 28, baker: 30, bard: 16, boatman: 14, fisher: 12, miner: 10, farmer: 10, laborer: 10, hunter: 12, woodcutter: 10, gravedigger: 6, shadow: 8, wanderer: 6, beggar: 0, child: 10, elder: 30 };
  const sc1 = (id) => { const n = Gm.npc(id); if (!n) return 0; if (n.lordOf != null && G.W.titles && G.W.titles[n.lordOf] && G.W.titles[n.lordOf].lord === id) return 120; const j = E.Sim.job(id); return SC[j] != null ? SC[j] : 20; };
  const famOf = (id) => { const st = G.S.npc[id], n = Gm.npc(id); const h = st && st.h != null ? st.h : n ? n.house : null; return h == null || h < 0 ? null : h; };
  const RANK = (b) => (b.t === 'manor' ? 0 : b.dist === 'rich' ? 1 : b.dist === 'poor' ? 3 : 2);
  const asg = new Map(); // sid -> {day, n, map: fam -> home}
  function assign(p) {
    const s = G.W.settlements[p.sid];
    const day = Math.floor(G.S.time / 1440);
    const ids = (s && s.npcs) || [];
    const a = asg.get(p.sid);
    if (a && a.p === p && a.day === day && a.n === ids.length) return a.map;
    const fam = new Map();
    for (const id of ids) {
      const h = famOf(id); if (h == null) continue;
      try { fam.set(h, Math.max(fam.has(h) ? fam.get(h) : -1, sc1(id))); } catch (e) { /* */ }
    }
    const fams = [...fam.keys()].sort((x, y) => fam.get(y) - fam.get(x) || ((U.hash(x, 71) >>> 0) - (U.hash(y, 71) >>> 0)));
    const d2 = (b) => (b.x + b.w / 2 - p.sqc.x) ** 2 + (b.y + b.h / 2 - p.sqc.y) ** 2;
    const ord = p.homes.slice().sort((x, y) => RANK(x) - RANK(y) || d2(x) - d2(y));
    const map = new Map(), F = fams.length, H = ord.length;
    if (H) fams.forEach((h, k) => map.set(h, ord[Math.min(H - 1, Math.floor(k * H / Math.max(1, F)))]));
    asg.set(p.sid, { p, day, n: ids.length, map });
    return map;
  }
  // дом жителя в плане города (или null)
  CL.homeB = function (p, id) {
    const h = famOf(id);
    const mp = assign(p);
    if (h != null && mp.has(h)) return mp.get(h);
    return p.homes.length ? p.homes[(id >>> 0) % p.homes.length] : null;
  };
  // достаток дома жителя (для сословия) — где бы в городе дом ни стоял
  CL.homeInfo = function (id) {
    const p = planOf(G.map);
    if (!p) return null;
    const b = CL.homeB(p, id);
    return b ? { dist: b.dist, type: b.t } : null;
  };
  const sqReg = (p) => { const i = p.sqc.y * p.PW + p.sqc.x; return p.regAt[i] >= 0 ? p.regAt[i] : p.coreReg; };
  const BLD = { tavern: 1, temple: 1, palace: 1, smithy: 1, library: 1, alch: 1, market: 1 };
  // в какой земле города житель должен быть, когда он «в месте» place
  CL.anchor = function (p, id, place) {
    const hb = CL.homeB(p, id);
    const homeR = hb ? hb.reg : p.coreReg;
    if (place === 'home' || place === 'here' || place === 'gone' || place === 'field' || place === 'edge') return homeR;
    if (BLD[place]) return p.spec[place] != null ? p.spec[place] : p.coreReg;
    if (place === 'mine') return p.mineReg >= 0 ? p.mineReg : homeR;
    if (place === 'dock') return p.dockReg >= 0 ? p.dockReg : homeR;
    if (place === 'patrol' || place === 'gate') return p.regs[(U.hash(id, 'gd') >>> 0) % p.regs.length];
    if (place === 'grave') return p.spec.temple != null ? p.spec.temple : p.coreReg;
    // площадь, улица, богатые и бедные кварталы: треть — на главную площадь, прочие — у себя
    return id % 3 === 0 ? sqReg(p) : homeR;
  };
  // кто из жителей города сейчас «здесь» (в земле m)
  CL.here = function (m, ids, hour) {
    const p = planOf(m);
    if (!p) return ids;
    const out = [];
    for (const id of ids) {
      let pl;
      try { pl = Ent.place(id, hour); } catch (e) { continue; }
      if (CL.anchor(p, id, pl) === m.region.id) out.push(id);
    }
    return out;
  };

  // дом: только если он в этой земле
  const ho0 = Ent.homeOf;
  Ent.homeOf = function (id) {
    const m = G.map, p = planOf(m);
    if (!p) return ho0.apply(this, arguments);
    const n = Gm.npc(id);
    if (!n || n.sett !== m.sett) return ho0.apply(this, arguments);
    const b = CL.homeB(p, id);
    if (!b || b.reg !== m.region.id) return null;
    const pi = p.homes.indexOf(b);
    return (m.spots.home || []).find((h) => h.pi === pi) || null;
  };

  // заселение и ежечасный выход из домов — только тех, кто сейчас в этой земле, и не тех, кто уже ходит по соседней
  function withHere(m, fn) {
    const sid = m.sett, A = E.Sim.settAlive;
    const all = A[sid];
    if (!all) return fn();
    const busy = Gm.nearNpcIds ? Gm.nearNpcIds(m) : new Set();
    A[sid] = CL.here(m, all, Time.hour(G.S.time)).filter((id) => !busy.has(id));
    try { return fn(); } finally { A[sid] = all; }
  }
  const pop0 = Ent.populate;
  Ent.populate = function () {
    const m = G.map, args = arguments;
    if (!planOf(m)) return pop0.apply(this, args);
    return withHere(m, () => pop0.apply(this, args));
  };
  const hr0 = Ent.hourly;
  Ent.hourly = function () {
    const m = G.map, args = arguments;
    if (!planOf(m)) return hr0.apply(this, args);
    const r = withHere(m, () => hr0.apply(this, args));
    try { sendAway(m); } catch (e) { console.warn('citylife', e); }
    return r;
  };

  // ---------- переходы по городу ----------
  // клетки края земли, по которым можно уйти в соседнюю (улицы; если их нет — любая проходимая)
  function edgeCells(m) {
    if (m._cedge) return m._cedge;
    const out = { 0: [], 1: [], 2: [], 3: [] }; // 0 — север, 1 — восток, 2 — юг, 3 — запад
    const ok = (x, y) => { const t = TL[m.tiles[y * m.w + x]]; return t.walk && !t.water && !t.link; };
    for (let x = 1; x < MW - 1; x++) { if (ok(x, 0)) out[0].push({ x, y: 0 }); if (ok(x, MH - 1)) out[2].push({ x, y: MH - 1 }); }
    for (let y = 1; y < MH - 1; y++) { if (ok(MW - 1, y)) out[1].push({ x: MW - 1, y }); if (ok(0, y)) out[3].push({ x: 0, y }); }
    for (const k in out) { const st = out[k].filter((q) => m.reserve && m.reserve[q.y * m.w + q.x] === 1); if (st.length) out[k] = st; }
    m._cedge = out;
    return out;
  }
  const SIDE = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  // к какой стороне идти, чтобы попасть в землю rid
  function sideTo(m, rid) {
    const g = G.W.regions[rid];
    if (!g) return -1;
    const dx = Math.sign(g.x - m.region.x), dy = Math.sign(g.y - m.region.y);
    const E4 = edgeCells(m);
    const cand = [];
    if (dx) cand.push(dx > 0 ? 1 : 3);
    if (dy) cand.push(dy > 0 ? 2 : 0);
    if (Math.abs(g.y - m.region.y) > Math.abs(g.x - m.region.x)) cand.reverse();
    for (const s of cand) if (E4[s].length) return s;
    return -1;
  }
  function headOut(m, e, rid) {
    const sd = sideTo(m, rid);
    if (sd < 0) { e.xto = null; return false; }
    const arr = edgeCells(m)[sd];
    // ближайшая клетка края
    let best = null, bd = 1e9;
    for (const q of arr) { const d = Math.abs(q.x - e.x) + Math.abs(q.y - e.y) + ((U.hash(e.npc, q.x, q.y) >>> 0) % 5); if (d < bd) { bd = d; best = q; } }
    if (!best) { e.xto = null; return false; }
    e.xto = rid; e.xside = sd; e.tgt = { x: best.x, y: best.y }; e.path = null;
    return true;
  }
  // после смены часа: кому дела в другой земле города — в путь
  function sendAway(m) {
    const p = planOf(m);
    if (!p) return;
    for (const e of m.ents) {
      if (e.npc == null || e.dead || e.hostile || e.flee || e.asleep || e.ally || e.duel || e.keep || e.talking) continue;
      const n = Gm.npc(e.npc);
      if (!n || n.sett !== m.sett) continue;
      const rid = CL.anchor(p, e.npc, e.place || Ent.place(e.npc, Time.hour(G.S.time)));
      if (rid === m.region.id) { e.xto = null; continue; }
      headOut(m, e, rid);
    }
  }
  CL.sendAway = sendAway;
  // перейти через край: в соседнюю живую землю (там же — новая цель), иначе — ушёл из виду
  function crossOver(e) {
    const m = G.map;
    const [dx, dy] = SIDE[e.xside];
    const lx = e.x + dx, ly = e.y + dy;
    if (E.Seam && E.Seam.cross && E.Seam.cross(e, lx, ly, true)) { e.xto = null; e.tgt = null; e.reTgt = 1; return; }
    // соседняя земля не живёт (далеко от героя) или край занят
    const rx = m.region.x + (lx < 0 ? -1 : lx >= MW ? 1 : 0), ry = m.region.y + (ly < 0 ? -1 : ly >= MH ? 1 : 0);
    const k = 'o:' + rx + ':' + ry;
    const o = G.cache.get(k);
    const live = o && o.live && G.near && (G.near.has(k) || o === G.map);
    if (live) { e.wait = (e.wait || 0) + 1; if (e.wait < 12) return; }
    Gm.removeEnt(e);
  }
  const fp0 = Ent.followPath;
  Ent.followPath = function (e) {
    if (e.reTgt) { e.reTgt = 0; try { Ent.setTarget(e); const p = planOf(G.map); if (p) { const rid = CL.anchor(p, e.npc, e.place); if (rid !== G.map.region.id) headOut(G.map, e, rid); } } catch (err) { /* */ } }
    if (e.xto != null && e.tgt && e.x === e.tgt.x && e.y === e.tgt.y) { crossOver(e); return; }
    if (e.xto != null && !e.tgt) e.xto = null;
    return fp0.apply(this, arguments);
  };

  // ---------- журнал: из квартала в квартал — не «прибытие» ----------
  let prevSett = -1;
  const lv0 = Gm.leaveMap;
  Gm.leaveMap = function () {
    const m = G.map;
    prevSett = m && m.kind === 'over' && m.cityLvl && m.sett >= 0 ? m.sett : -1;
    return lv0.apply(this, arguments);
  };
  const da0 = Gm.describeArrival;
  Gm.describeArrival = function (m, how) {
    if (how === 'walk' && m && m.cityLvl && m.sett >= 0 && m.sett === prevSett) return;
    return da0.apply(this, arguments);
  };
})(window.EOF);
