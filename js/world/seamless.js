'use strict';
// Бесшовный мир. Квадраты на карте мира — только отметки «где был» и «где ты», а не отдельные местности:
//  • соседние земли (восемь вокруг) живут вместе с твоей: их люди, звери и чудища стоят на своих местах,
//    ходят по своим делам, и их видно издали — лагерь за границей не пустеет, пока не шагнёшь в его квадрат;
//  • перешёл границу — там те же самые люди и звери, что ты видел, а позади — те, кого оставил (никто не исчезает
//    и не появляется заново);
//  • звери и чудища бродят через границы; голодный волк, заметивший тебя из соседней земли, придёт следом;
//  • название земли не вспыхивает на каждом шагу через границу — только когда приходишь в новую.
(function (E) {
  const G = E.G, Gm = E.Gm, Ent = E.Ent, U = E.U, C = E.C;
  const MW = C.MW, MH = C.MH;
  const Seam = E.Seam = {};
  G.near = new Set();
  let real = null; // карта, где стоишь (пока считаем соседей, G.map подменяется)

  function regionKey(rx, ry) {
    if (rx < 0 || ry < 0 || rx >= C.WS || ry >= C.WS) return null;
    const v = E.Sim.variant(ry * C.WS + rx);
    if (v === null) return null;
    return 'o:' + rx + ':' + ry + (v ? ':' + v : '');
  }
  const fresh = (m) => m && m.live && m.ents && G.S.time - (m.liveT || -1e9) < Gm.LIVE_TTL;
  // ключи восьми соседних земель
  function refreshNear() {
    const m = G.map, s = new Set();
    if (m && m.kind === 'over' && m.region) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const k = regionKey(m.region.x + dx, m.region.y + dy);
      if (k) s.add(k);
    }
    G.near = s;
  }
  Seam.refresh = refreshNear;
  // живые соседние земли — для рисования
  Seam.liveNear = function () {
    const out = [], m = G.map;
    if (!m || m.kind !== 'over') return out;
    for (const k of G.near) { const o = G.cache.get(k); if (o && o !== m && fresh(o) && o.region) out.push(o); }
    return out;
  };
  // сдвиг соседней земли относительно твоей (в клетках)
  const offOf = (o, m) => [(o.region.x - m.region.x) * MW, (o.region.y - m.region.y) * MH];
  Seam.offOf = offOf;

  // подменить G.map на соседнюю землю; герой — в её клетках (для «кто рядом», «не наступить на героя»)
  let RP = null; // где герой на своей земле
  function within(o, fn) {
    const P = G.P, m0 = G.map, sx = P.x, sy = P.y, outer = !real;
    if (outer) { real = m0; RP = { x: sx, y: sy }; }
    const [ox, oy] = offOf(o, real);
    G.map = o; P.x = RP.x - ox; P.y = RP.y - oy;
    try { return fn(ox, oy); } finally { G.map = m0; P.x = sx; P.y = sy; if (outer) { real = null; RP = null; } }
  }

  // заселить соседнюю землю, которую видно, — тем же порядком, что и при входе (без боссов и событий)
  function shadowPop(o) {
    const msg0 = Gm.msg;
    Gm.msg = () => {};
    try {
      within(o, () => {
        o.ents = []; o.occ = new Map();
        const since = G.S.time - (o.dyn.v || -1e9);
        Gm.populateCore(o, since, false);
        try { if (E.Dolyni && E.Dolyni.populate) E.Dolyni.populate(); } catch (e) { /* скотина — не обязательно */ }
        try { if (E.City && E.City.street) E.City.street(o); } catch (e) { /* */ }
      });
    } finally { Gm.msg = msg0; }
    o.live = true; o.liveT = G.S.time; o.shadow = 1;
  }

  // кто может уйти через границу: звери, чудища, бродяги без дома — не боссы, не союзники, не хозяева мест
  const crossable = (e) => !e.dead && !e.boss && e.kind !== 'boss' && !e.ally && e.kind !== 'ally' && !e.immortal && !e.custom && !e.under &&
    (e.kind === 'mon' || (e.kind === 'npc' && e.npc == null && !e.tgt));
  Seam.crossable = crossable;
  // перевести существо в соседнюю землю (из G.map, на клетку lx, ly за её краем)
  // force — житель с делом в соседней земле (его ведёт js/game/citylife.js)
  function tryCross(e, lx, ly, force) {
    const src = G.map, base = real || src;
    if (!src || src.kind !== 'over' || !src.region || !(force || crossable(e))) return false;
    const gx = src.region.x * MW + lx, gy = src.region.y * MH + ly;
    const rx = Math.floor(gx / MW), ry = Math.floor(gy / MH);
    let dst = null;
    if (base.region.x === rx && base.region.y === ry) dst = base;
    else { const k = regionKey(rx, ry); const o = k && G.near.has(k) ? G.cache.get(k) : null; if (fresh(o)) dst = o; }
    if (!dst || dst === src) return false;
    const tx = gx - rx * MW, ty = gy - ry * MH;
    let ok = false;
    if (dst === G.map) ok = Ent.passable(tx, ty, e);
    else if (dst === base) {
      // назад, на землю героя: проверить по ней, с героем на его месте
      const P = G.P, m0 = G.map, sx = P.x, sy = P.y;
      G.map = base; P.x = RP.x; P.y = RP.y;
      try { ok = Ent.passable(tx, ty, e); } finally { G.map = m0; P.x = sx; P.y = sy; }
    } else ok = within(dst, () => Ent.passable(tx, ty, e));
    if (!ok) return false;
    const i = src.ents.indexOf(e);
    if (i >= 0) src.ents.splice(i, 1);
    if (src.occ.get(e.y * src.w + e.x) === e) src.occ.delete(e.y * src.w + e.x);
    e.x = tx; e.y = ty; e.path = null;
    dst.ents.push(e); dst.occ.set(ty * dst.w + tx, e);
    if (dst === base && e.kind === 'mon' && e.seesP) e.aware = 1;
    return true;
  }
  Seam.cross = tryCross;
  Seam.within = within;

  // в своей земле звери тоже бредут к краю и уходят за него
  const w0 = Ent.wander;
  Ent.wander = function (e, p) {
    const m = G.map;
    if (!m || m.kind !== 'over' || !crossable(e)) return w0.apply(this, arguments);
    if (Math.random() > (p || 0.3)) return;
    const [dx, dy] = U.DIR8[(Math.random() * 8) | 0];
    const nx = e.x + dx, ny = e.y + dy;
    if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h) { tryCross(e, nx, ny); return; }
    if (Ent.passable(nx, ny, e)) Ent.move(e, nx, ny);
  };

  // шаг к герою (в клетках соседней земли), с переходом через границу
  function chase(e) {
    const P = G.P, m = G.map;
    const sx = Math.sign(P.x - e.x), sy = Math.sign(P.y - e.y);
    for (const [dx, dy] of [[sx, sy], [sx, 0], [0, sy]]) {
      if (!dx && !dy) continue;
      const nx = e.x + dx, ny = e.y + dy;
      if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h) { if (tryCross(e, nx, ny)) return; continue; }
      if (Ent.passable(nx, ny, e)) { Ent.move(e, nx, ny); return; }
    }
  }
  // один шаг жителя соседней земли
  function act(e) {
    if (e.asleep || e.ai === 'still' || e.ai === 'sleep') return;
    const P = G.P;
    if ((e.kind === 'mon') && !e.flee && !e.tags.includes('passive')) {
      const d = Math.max(Math.abs(P.x - e.x), Math.abs(P.y - e.y));
      if (d <= 7 && (e.aware || e.hostile || Math.random() < 0.5)) { e.seesP = 1; chase(e); return; }
      Ent.wander(e, e.ai === 'erratic' ? 0.6 : 0.25);
      return;
    }
    if (e.kind === 'npc' && e.tgt) { Ent.followPath(e); return; }
    Ent.wander(e, e.kind === 'npc' ? 0.12 : 0.25);
  }
  function sim(o) {
    within(o, (ox, oy) => {
      const P = G.P;
      for (const e of o.ents.slice()) {
        if (e.dead) continue;
        // далеко от героя — стоит (его и не видно, а считать каждого дорого)
        if (Math.abs(e.x - P.x) > 64 || Math.abs(e.y - P.y) > 44) continue;
        e.en = (e.en || 0) + (e.sp || 10);
        let k = 0;
        while (e.en >= 10 && k++ < 2) { e.en -= 10; act(e); if (e.dead || G.map !== o || o.ents.indexOf(e) < 0) break; }
      }
    });
    o.liveT = G.S.time;
  }
  let lastHour = -1;
  Seam.step = function () {
    const m = G.map;
    if (!m || m.kind !== 'over' || !G.P || G.P.dead) return;
    refreshNear();
    // одна новая соседняя земля за ход — заселяется (так не бывает рывка, когда их сразу восемь)
    for (const k of G.near) {
      let o = G.cache.get(k);
      if (fresh(o)) continue;
      o = Gm.obtainMap(k, true);
      if (o && o !== m) shadowPop(o);
      break;
    }
    const h = Math.floor(G.S.time / 60);
    for (const o of Seam.liveNear()) {
      try {
        if (h !== lastHour && lastHour >= 0) within(o, () => { const msg0 = Gm.msg; Gm.msg = () => {}; try { Ent.hourly(); } catch (e) { /* */ } finally { Gm.msg = msg0; } });
        sim(o);
      } catch (err) { console.warn('seam', err); }
    }
    lastHour = h;
  };
  const tick0 = Gm.tick;
  Gm.tick = function () {
    const r = tick0.apply(this, arguments);
    try { Seam.step(); } catch (err) { console.warn('seam step', err); }
    return r;
  };

  // вход в землю, где жители уже были: модули, что добавляют своих (скотина, уличные, ярмарка), второй раз не ставят
  const same = (a, b) => (a.npc != null && a.npc === b.npc) || (a.custom && a.custom === b.custom) || (a.boss && a.boss === b.boss) ||
    (a.tpl && a.tpl === b.tpl && Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= 4);
  const lm0 = Gm.loadMap;
  Gm.loadMap = function () {
    const r = lm0.apply(this, arguments);
    try {
      const m = G.map;
      if (m && m.keptIds) {
        const kept = m.ents.filter((e) => m.keptIds.has(e.id));
        for (const e of m.ents.slice()) {
          if (m.keptIds.has(e.id) || e.ally || e.kind === 'ally') continue;
          if (kept.some((k) => same(e, k))) Gm.removeEnt(e);
        }
        m.keptIds = null;
      }
      refreshNear();
    } catch (err) { console.warn('seam load', err); }
    return r;
  };
  // название земли — в журнал только тогда, когда пришёл в новую (или в поселение); шаг через границу — не событие
  const da0 = Gm.describeArrival;
  Gm.describeArrival = function (m, how) {
    try {
      if (how === 'walk' && m && m.kind === 'over' && !(m.sett >= 0) && m.rid != null && G.P.known.regions[m.rid] < G.S.time - 1) return;
    } catch (e) { /* */ }
    return da0.apply(this, arguments);
  };
})(window.EOF);
