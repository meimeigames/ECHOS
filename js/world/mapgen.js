'use strict';
// Генерация локальных карт: регионы мира, поселения, подземелья, измерения.
(function (E) {
  const U = E.U, D = E.D, T = E.T, TL = E.TL, C = E.C;
  const MW = C.MW, MH = C.MH;
  const MG = E.MapGen = {};

  function newMap(key, kind) {
    return { key, kind, w: MW, h: MH, tiles: new Uint8Array(MW * MH), feat: {}, items: [], ents: [], spots: {}, chests: {}, lairs: [], camps: [], npcsPlaced: [], dark: false, outdoor: true, depth: 0, sett: -1 };
  }
  MG.newMap = newMap;
  const inb = (x, y) => x >= 0 && y >= 0 && x < MW && y < MH;
  const I = (x, y) => y * MW + x;
  const get = (m, x, y) => (inb(x, y) ? m.tiles[I(x, y)] : T.VOID);
  const set = (m, x, y, t) => { if (inb(x, y)) m.tiles[I(x, y)] = t; };
  MG.I = I;

  MG.parseKey = function (key) {
    const p = key.split(':');
    if (p[0] === 'o') return { t: 'o', x: +p[1], y: +p[2], v: p[3] || '' };
    if (p[0] === 'd' || p[0] === 'm') return { t: p[0], r: +p[1], l: +p[2] };
    if (p[0] === 'dim') return { t: 'dim', n: p[1], x: +p[2], y: +p[3] };
    if (p[0] === 'sea') return { t: 'sea', r: +p[1] };
    return null;
  };

  MG.build = function (key) {
    const W = E.G.W;
    const k = MG.parseKey(key);
    let m;
    // большой мир: поселение заселяется, когда строится его карта (и подводный город — тоже)
    if (W.lazy) {
      const g = k.t === 'o' && k.x >= 0 && k.y >= 0 && k.x < C.WS && k.y < C.WS ? W.regions[k.y * C.WS + k.x] : null;
      if (g && g.settlement >= 0) E.World.materialize(W, g.settlement);
      // земля большого города: жители всего города нужны и здесь
      if (g && g.suburb != null && g.settlement < 0) E.World.materialize(W, g.suburb);
      if (g && g.seaCity != null) E.World.materialize(W, g.seaCity);
      if (k.t === 'sea' && W.regions[k.r] && W.regions[k.r].seaCity != null) E.World.materialize(W, W.regions[k.r].seaCity);
    }
    if (k.t === 'o') m = buildOver(W, k.x, k.y, k.v, key);
    else if (k.t === 'd' || k.t === 'm') m = buildDungeon(W, k.r, k.l, k.t, key);
    else if (k.t === 'dim') m = k.n === 'mirror' ? buildMirror(W, k.x, k.y, key) : buildDim(W, k.n, k.x, k.y, key);
    else if (k.t === 'sea') m = buildSea(W, k.r, key);
    m.key = key;
    return m;
  };

  // ---------- биом в точке мира (с дрожанием границ) ----------
  function regionBiomeBase(g) { return g.exist === 'cyclic' ? 'ocean' : g.biome; }
  function biomeAt(W, wx, wy, self, selfB) {
    const s = W.seed;
    const jx = wx + (U.noise(s + 71, wx / 13, wy / 13) - 0.5) * 30;
    const jy = wy + (U.noise(s + 72, wx / 13, wy / 13) - 0.5) * 16;
    const rx = Math.floor(jx / MW), ry = Math.floor(jy / MH);
    if (rx < 0 || ry < 0 || rx >= C.WS || ry >= C.WS) return 'ocean';
    const g = W.regions[ry * C.WS + rx];
    if (g === self && selfB) return selfB;
    return regionBiomeBase(g);
  }
  const LANDLIKE = (b) => b !== 'ocean' && b !== 'sky';

  // большой мир: лес — сплошными массивами с опушками и тропами, луг — открытый, в пятнах цветов и высокой травы
  const WOODS = { forest: [0.42, 0.04], plains: [0.68, 0.035], coast: [0.72, 0.03], tundra: [0.56, 0.04] };
  function terrain3(W, b, wx, wy, rr) {
    const s = W.seed;
    const wd = U.fbm(s + 201, wx / 17, wy / 17, 3);
    const h = U.h2(s + 103, wx, wy) / 4294967296;
    const [lim, edge] = WOODS[b];
    const cold = b === 'tundra' || rr.t < 0.4;
    const TR = cold ? T.PINE : (b === 'forest' && U.noise(s + 205, wx / 23, wy / 23) > 0.62 ? T.PINE : T.TREE);
    // тропа петляет через чащу
    const trail = Math.abs(U.noise(s + 204, wx / 9, wy / 9) - 0.5) < 0.028;
    if (wd > lim + edge) {
      if (trail) return h < 0.12 ? T.FERN : T.GRASS;
      if (h < 0.7) return TR;
      if (h < 0.8) return b === 'tundra' ? T.SNOW : T.FERN;
      if (h < 0.86) return T.BUSH;
      if (h < 0.875 && !cold) return T.MUSHROOM;
      return b === 'tundra' ? T.SNOW : T.GRASS;
    }
    if (wd > lim - edge) {
      // опушка: подлесок, молодняк, кусты
      if (h < 0.22) return TR;
      if (h < 0.4) return T.BUSH;
      if (h < 0.48) return T.SAPLING != null ? T.SAPLING : T.BUSH;
      if (h < 0.58) return b === 'tundra' ? T.SNOW : T.FERN;
      return b === 'tundra' ? T.SNOW : T.TALLGRASS;
    }
    // луг: открытый, цветы и высокая трава — пятнами, одинокое дерево — редкость
    if (b === 'tundra') { if (h < 0.06) return T.STONES; if (h < 0.1) return T.DRIFT; return h < 0.55 ? T.SNOW : T.GRASS; }
    if (b === 'coast' && U.noise(s + 102, wx / 3.5, wy / 3.5) < 0.33) return T.SAND;
    const fl = U.fbm(s + 202, wx / 6, wy / 6, 2), tg = U.fbm(s + 203, wx / 8, wy / 8, 2);
    if (h < 0.004) return TR;
    if (h < 0.01) return T.BUSH;
    if (b === 'plains' && U.fbm(s + 101, wx / 11, wy / 11, 3) < 0.26 && U.noise(s + 102, wx / 3.5, wy / 3.5) > 0.62) return T.HILL;
    if (fl > 0.64 && h < 0.75) return T.FLOWERS;
    if (tg > 0.58 && h < 0.8) return T.TALLGRASS;
    if (h < 0.03) return T.FLOWERS;
    if (h < 0.08) return T.TALLGRASS;
    return T.GRASS;
  }
  function terrain(W, b, wx, wy, m, x, y, rr) {
    if (W.ver >= 3 && WOODS[b]) return terrain3(W, b, wx, wy, rr);
    const s = W.seed;
    const n = U.fbm(s + 101, wx / 11, wy / 11, 3);
    const n2 = U.noise(s + 102, wx / 3.5, wy / 3.5);
    const h = U.h2(s + 103, wx, wy) / 4294967296;
    switch (b) {
      case 'plains':
        if (n > 0.66 && n2 > 0.45) return h < 0.6 ? T.TREE : T.BUSH;
        if (n < 0.28 && n2 > 0.6) return T.HILL;
        if (h < 0.03) return T.FLOWERS;
        if (h < 0.1) return T.TALLGRASS;
        if (h < 0.13) return T.BUSH;
        return T.GRASS;
      case 'forest': {
        const cold = rr.t < 0.4;
        if (n > 0.4 && n2 > 0.3) return h < 0.85 ? (cold ? T.PINE : T.TREE) : T.BUSH;
        if (n2 > 0.75) return cold ? T.PINE : T.TREE;
        if (h < 0.06) return T.FERN;
        if (h < 0.16) return T.BUSH;
        if (h < 0.22) return T.TALLGRASS;
        if (h < 0.235) return T.MUSHROOM;
        return T.GRASS;
      }
      case 'ancient': {
        const cx = Math.floor(wx / 9), cy = Math.floor(wy / 7);
        const hh = U.h2(s + 104, cx, cy);
        const tx = cx * 9 + 2 + (hh % 5), ty = cy * 7 + 1 + ((hh >> 4) % 4);
        if ((hh & 3) !== 0 && wx >= tx && wx < tx + 2 && wy >= ty && wy < ty + 2) return T.BIGTREE;
        if (n2 > 0.8) return T.TREE;
        if (h < 0.12) return T.ROOTS;
        if (h < 0.22) return T.FERN;
        if (h < 0.24) return T.MUSHROOM;
        return T.GRASS;
      }
      case 'swamp':
        if (n > 0.62) return h < 0.7 ? T.BOG : T.REEDS;
        if (n2 > 0.72) return T.SHALLOW;
        if (h < 0.05) return T.DEADTREE;
        if (h < 0.12) return T.REEDS;
        if (h < 0.14) return T.MUSHROOM;
        return h < 0.6 ? T.SWAMP : T.GRASS;
      case 'desert':
        if (n2 > 0.66) return T.DUNE;
        if (n < 0.25 && n2 < 0.3) return T.STONES;
        if (h < 0.006) return T.CACTUS;
        if (h < 0.012) return T.BOULDER;
        if (h < 0.015) return T.BONES;
        return T.SAND;
      case 'tundra':
        if (n > 0.68 && n2 > 0.5) return T.PINE;
        if (n2 > 0.8) return T.ICE;
        if (h < 0.08) return T.STONES;
        if (h < 0.12) return T.DRIFT;
        return h < 0.5 ? T.SNOW : T.GRASS;
      case 'ice':
        if (n > 0.66) return n2 > 0.4 ? T.ICEROCK : T.ICE;
        if (n < 0.22 && n2 > 0.55) return T.WATER;
        if (h < 0.15) return T.DRIFT;
        if (h < 0.25) return T.ICE;
        return T.SNOW;
      case 'mountain':
      case 'living':
        if (n > 0.58) return n > 0.7 && n2 > 0.5 ? T.PEAK : T.MOUNTAIN;
        if (n > 0.52) return n2 > 0.3 ? T.MOUNTAIN : T.ROCKFLOOR;
        if (h < 0.1) return T.STONES;
        if (h < 0.13) return T.BOULDER;
        if (b === 'living' && n2 > 0.82) return T.FLESH;
        if (rr.t < 0.3 && h < 0.5) return T.SNOW;
        return h < 0.75 ? T.ROCKFLOOR : T.GRASS;
      case 'volcanic': {
        // острова в море
        const cxw = (rr.x + 0.5) * MW, cyw = (rr.y + 0.5) * MH;
        const d = Math.hypot((wx - cxw) / (MW * 0.42), (wy - cyw) / (MH * 0.42));
        if (d + (n - 0.5) * 0.6 > 1) return d > 1.15 ? T.WATER : T.SHALLOW;
        if (n2 > 0.72 && d < 0.75) return T.LAVA;
        if (n > 0.62) return T.BASALT;
        if (h < 0.05) return T.DEADTREE;
        return h < 0.7 ? T.ASH : T.ROCKFLOOR;
      }
      case 'ash':
        if (n2 > 0.78) return T.RUBBLE;
        if (n > 0.66 && n2 > 0.55) return T.WALL;
        if (h < 0.04) return T.DEADTREE;
        if (h < 0.06) return T.BONES;
        if (h < 0.1) return T.RUBBLE;
        return h < 0.6 ? T.ASH : T.ROCKFLOOR;
      case 'ocean':
        return T.WATER;
      case 'coast':
        if (n2 < 0.33) return T.SAND;
        if (n > 0.7) return T.TREE;
        if (h < 0.1) return T.TALLGRASS;
        if (h < 0.13) return T.STONES;
        return T.GRASS;
      case 'sky': {
        const v = U.fbm(s + 105, wx / 9, wy / 6, 3);
        if (v > 0.52) return h < 0.08 ? T.FLOWERS : h < 0.14 ? T.STONES : T.GRASS;
        if (v > 0.47) return T.CLOUD;
        return T.VOID;
      }
      case 'nightland':
        if (n > 0.66 && n2 > 0.45) return T.TREE;
        if (h < 0.06) return T.NIGHTFLOWER;
        if (h < 0.1) return T.MIST;
        return T.NIGHTGRASS;
    }
    return T.GRASS;
  }
  // ---------- реки через весь мир ----------
  // Русло — линия уровня мирового шума со сдвигом: оно тянется через границы земель,
  // петляет, то сужается до ручья, то разливается. 2 — стремнина, 1 — мелко у берега.
  const RIVER_B = { plains: 1, forest: 1, ancient: 1, swamp: 1, tundra: 1, coast: 1, mountain: 0.6, living: 0.6, nightland: 1 };
  function riverAt(W, wx, wy, b) {
    const k = RIVER_B[b];
    if (!k) return 0;
    const s = W.seed;
    const qx = wx + (U.noise(s + 211, wx / 23, wy / 23) - 0.5) * 18, qy = wy + (U.noise(s + 212, wx / 23, wy / 23) - 0.5) * 12;
    const v = U.fbm(s + 213, qx / 64, qy / 40, 2);
    const d = Math.abs(v - 0.5);
    // реки есть не везде: в сухих краях русло мелеет и пропадает
    const pres = U.noise(s + 216, wx / 170, wy / 170);
    if (pres < 0.42) return 0;
    const w = (0.003 + U.noise(s + 214, wx / 80, wy / 80) * 0.008) * k * Math.min(1, (pres - 0.42) / 0.12);
    if (d >= w) return 0;
    // брод: каждые несколько десятков клеток стремнина мелеет
    const ford = U.noise(s + 215, wx / 9, wy / 9) > 0.78;
    return d < w * 0.5 && !ford ? 2 : 1;
  }
  MG.riverAt = riverAt;
  // клетка открытой земли по мировым координатам — без посёлков и построек (для дальнего вида)
  MG.terrainAt = function (W, wx, wy) {
    const rx = Math.floor(wx / MW), ry = Math.floor(wy / MH);
    if (rx < 0 || ry < 0 || rx >= C.WS || ry >= C.WS) return T.WATER;
    const g = W.regions[ry * C.WS + rx];
    const b = biomeAt(W, wx, wy, null, null);
    const r = riverAt(W, wx, wy, b);
    if (r) return r === 2 ? T.WATER : T.SHALLOW;
    return terrain(W, b, wx, wy, null, 0, 0, g);
  };
  const FLOOR_FOR = { plains: T.GRASS, forest: T.GRASS, ancient: T.GRASS, swamp: T.SWAMP, desert: T.SAND, tundra: T.SNOW, ice: T.SNOW, mountain: T.ROCKFLOOR, living: T.ROCKFLOOR, volcanic: T.ASH, ash: T.ASH, ocean: T.SHALLOW, coast: T.SAND, sky: T.GRASS, nightland: T.NIGHTGRASS };

  // ---------- карта региона ----------
  function buildOver(W, rx, ry, variant, key) {
    const g = W.regions[ry * C.WS + rx];
    const m = newMap(key, 'over');
    m.region = g;
    m.rid = g.id;
    let selfB = null;
    if (variant === 'c' || variant === 'i') selfB = 'coast';
    if (variant === 'n') { selfB = 'nightland'; m.tint = 'night'; m.nightland = 1; }
    m.biome = selfB || regionBiomeBase(g);
    const rng = U.rng(W.seed, 'map', g.id, variant);
    // сетка биомов с полями по 3 клетки
    const PAD = 3, GW = MW + PAD * 2, GH = MH + PAD * 2;
    const bg = new Array(GW * GH);
    for (let y = -PAD; y < MH + PAD; y++) for (let x = -PAD; x < MW + PAD; x++) {
      const wx = rx * MW + x, wy = ry * MH + y;
      let b = biomeAt(W, wx, wy, g, selfB);
      if (variant === 'c' || variant === 'i') {
        const d = Math.hypot((x - MW / 2) / (MW * 0.38), (y - MH / 2) / (MH * 0.38)) + (U.noise(W.seed + 9, wx / 6, wy / 6) - 0.5) * 0.4;
        b = d < 1 ? 'coast' : 'ocean';
      }
      bg[(y + PAD) * GW + x + PAD] = b;
    }
    const BA = (x, y) => bg[(U.clamp(y, -PAD, MH + PAD - 1) + PAD) * GW + U.clamp(x, -PAD, MW + PAD - 1) + PAD];
    // где течёт река: такую воду посёлок не засыпает (озёра и болотные лужи — засыпает)
    const RIV = m._riv = new Uint8Array(MW * MH);
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const wx = rx * MW + x, wy = ry * MH + y;
      const b = BA(x, y);
      let t = terrain(W, b, wx, wy, m, x, y, g);
      if (b === 'ocean') {
        let near = false;
        for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2], [3, 3], [-3, -3]]) { if (LANDLIKE(BA(x + dx, y + dy))) { near = true; break; } }
        if (near) t = T.SHALLOW;
        else if (U.fbm(W.seed + 106, wx / 7, wy / 7, 2) > 0.8) t = T.SAND;
      }
      if (b === 'coast' && variant !== 'c' && variant !== 'i') {
        let near = false;
        for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) if (BA(x + dx, y + dy) === 'ocean') { near = true; break; }
        if (near) t = T.SAND;
      }
      if (variant !== 'c' && variant !== 'i' && variant !== 'n' && g.exist !== 'cyclic') {
        const r = riverAt(W, wx, wy, b);
        if (r) { t = r === 2 ? (b === 'tundra' && g.t < 0.3 ? T.ICE : T.WATER) : T.SHALLOW; m.river = 1; RIV[I(x, y)] = 1; }
      }
      m.tiles[I(x, y)] = t;
    }
    // ручьи и озёра
    const V5 = W.ver >= 5;
    m._w5 = V5;
    if (g.features.includes('stream') && m.biome !== 'ocean') drawStream(m, rng, g, V5);
    if (g.features.includes('lake') && m.biome !== 'ocean') drawLake(m, rng, rng.int(14, MW - 14), rng.int(8, MH - 8), rng.int(3, 6), m.biome === 'ice' ? T.ICE : T.WATER);
    // вода не должна касаться себя только углом: иначе река рвётся на квадратные лужи
    if (V5) seamWater(m, rx, ry, W, BA);
    // дороги
    const mask = W.roads[g.id] || 0;
    const cx = Math.floor(MW / 2), cy = Math.floor(MH / 2);
    const edges = [];
    if (mask & 1) edges.push([cx, 0]);
    if (mask & 2) edges.push([MW - 1, cy]);
    if (mask & 4) edges.push([cx, MH - 1]);
    if (mask & 8) edges.push([0, cy]);
    // дорога выбирает, где перейти реку поперёк, а не идёт вдоль неё по мосту
    for (const [ex, ey] of edges) (V5 ? routeRoad : drawRoad)(m, rng, cx, cy, ex, ey);
    // поселение
    const sid = variant === 'c' ? W.regions[g.id].settlement : (g.exist === 'cyclic' ? -1 : g.settlement);
    // большой город: один план на все его земли (js/world/cityplan.js)
    const cityP = !variant && E.CityPlan ? E.CityPlan.of(W, g) : null;
    if (cityP) E.CityPlan.stamp(m, W, cityP, g, rng);
    else if (sid >= 0 && !(variant === 'n')) {
      const s = W.settlements[sid];
      if (s.type !== 'sea') buildSettlement(m, W, s, rng);
    }
    else if (g.suburb != null && variant !== 'n' && W.settlements[g.suburb]) buildSuburb(m, W, W.settlements[g.suburb], g, rng);
    const reserved = (x, y) => m.reserve && m.reserve[I(x, y)];
    // особенности: место ищем так, чтобы вся постройка (w×h вокруг точки) не задела посёлок
    const clearOf = (p, w, h) => { if (!m.reserve) return true; for (let y = p.y - h; y <= p.y + h; y++) for (let x = p.x - w; x <= p.x + w; x++) if (inb(x, y) && m.reserve[I(x, y)]) return false; return true; };
    const fpos = (w, h) => { if (w == null) return freeSpot(m, rng, reserved, 6); for (let k = 0; k < 40; k++) { const p = freeSpot(m, rng, reserved, 6); if (!p) return null; if (clearOf(p, w || 2, h || 2)) return p; } return null; };
    if (variant !== 'n') {
      for (const f of g.features) {
        if (f === 'dungeon' && g.dun) {
          // в городе — спуск в погреб во дворе
          const p = fpos(2, 2) || freeSpot(m, rng, reserved, 6) || (m.cityFree && m.cityFree.length ? m.cityFree[rng.int(0, m.cityFree.length - 1)] : null); if (!p) continue;
          clearArea(m, p.x - 1, p.y - 1, 3, 3, floorOf(m));
          set(m, p.x, p.y, T.DOWN);
          const dn = { cave: 'вход в пещеру', mine_old: 'старая штольня', ruins: 'спуск в руины', crypt: 'вход в склеп', barrow: 'вход в курган', sunken: 'затопленный провал', tomb: 'вход в гробницу', flooded: 'морской грот', ice: 'ледяная пещера', lava: 'огненный провал', roots: 'лаз под корнями', flesh: 'пасть горы', abyss: 'Провал' }[g.dun.type] || 'спуск вниз';
          m.feat[I(p.x, p.y)] = { k: 'link', to: 'd:' + g.id + ':1', name: dn };
          m.dunEntry = p;
        } else if (f === 'ruins' && m.biome !== 'ocean') buildRuins(m, rng, W, g, () => fpos(8, 5));
        else if (f === 'shrine') {
          const p = W.ver >= 2 ? fpos(4, 4) || fpos(3, 3) : fpos(3, 3); if (!p) continue;
          shrineOf(m, rng, p, g.shrine);
        } else if (f === 'camp') {
          const p = fpos(5, 4); if (!p) continue;
          clearArea(m, p.x - 4, p.y - 3, 9, 7, floorOf(m));
          set(m, p.x, p.y, T.CAMPFIRE);
          for (const [dx, dy] of [[-3, -2], [3, -2], [-3, 2], [3, 2]]) set(m, p.x + dx, p.y + dy, T.TENT);
          m.camps.push({ x: p.x, y: p.y });
          addChest(m, p.x + 2, p.y, [], rng);
        } else if (f === 'inscription') {
          const p = fpos(); if (!p) continue;
          set(m, p.x, p.y, T.INSCRIPTION);
          m.feat[I(p.x, p.y)] = { k: 'inscr', lang: U.hash(W.seed, g.id) % D.langs.length, text: D.inscr[U.hash(W.seed, g.id, 'i') % D.inscr.length] };
        } else if (f === 'altar') {
          const p = fpos(3, 2); if (!p) continue;
          clearArea(m, p.x - 2, p.y - 1, 5, 3, T.STONEFLOOR);
          set(m, p.x, p.y, T.ALTAR); m.feat[I(p.x, p.y)] = { k: 'altar', god: D.gods[U.hash(W.seed, g.id, 'alt') % D.gods.length].id };
        } else if (f === 'ore') {
          let k = 0;
          for (let i = 0; i < 400 && k < 14; i++) { const x = rng.int(1, MW - 2), y = rng.int(1, MH - 2); const t = get(m, x, y); if (t === T.MOUNTAIN || t === T.PEAK) { set(m, x, y, T.ORE); k++; } }
        } else if (f === 'whirlpool') {
          const p = { x: rng.int(10, MW - 10), y: rng.int(6, MH - 6) };
          set(m, p.x, p.y, T.WHIRLPOOL);
          m.feat[I(p.x, p.y)] = { k: 'link', to: g.seaCity != null ? 'sea:' + g.id : 'd:' + g.id + ':1', name: 'водоворот' };
          if (g.seaCity == null && !g.dun) g.dun = { type: 'flooded', depth: 2 };
        } else if (f === 'temple') buildTemple(m, rng, () => fpos(6, 4));
        else if (f === 'peak') { m.peak = fpos(); }
      }
    }
    if (m.nightland) {
      // ночные земли: особые цветы, туман, иногда торговец
      m.nightMerchant = fpos();
    }
    // размещения (сюжеты, тайники)
    applyPlacements(m, W, g, rng, fpos);
    // уникальные предметы в сундуках
    const uq = W.uqOver[g.id] || [];
    if (uq.length && variant !== 'n') {
      const chestIdx = Object.keys(m.chests);
      for (let i = 0; i < uq.length; i++) {
        let ci = chestIdx.length ? chestIdx[i % chestIdx.length] : null;
        if (ci == null) { const p = fpos(); if (!p) break; addChest(m, p.x, p.y, [], rng); ci = I(p.x, p.y); chestIdx.push(ci); }
        m.chests[ci].items.push({ uq: uq[i] });
      }
    }
    // логова боссов
    for (const bi of W.bossByRegion[g.id] || []) {
      const b = W.bosses[bi];
      if (b.where !== 'over') continue;
      const p = freeSpot(m, rng, reserved, 10, true) || fpos();
      if (p) m.lairs.push({ b: bi, x: p.x, y: p.y });
    }
    // связность
    const pts = edges.slice();
    pts.push([0, cy], [MW - 1, cy], [cx, 0], [cx, MH - 1]);
    for (const k in m.feat) { const f = m.feat[k]; if (f.k === 'link' || f.k === 'shrine' || f.k === 'altar') pts.push([k % MW, Math.floor(k / MW)]); }
    for (const k in m.chests) pts.push([k % MW, Math.floor(k / MW)]);
    for (const l of m.lairs) pts.push([l.x, l.y]);
    if (m.biome !== 'ocean' && m.biome !== 'sky') ensureConn(m, rng, m.settCenter || findWalkNear(m, cx, cy), pts);
    if (m.biome === 'sky') skyBridges(m, rng, cx, cy);
    // мост без воды по бокам — просто дорога
    if (V5) for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      if (get(m, x, y) !== T.BRIDGE || m.biome === 'sky') continue;
      if (!U.DIR4.some(([dx, dy]) => inb(x + dx, y + dy) && TL[get(m, x + dx, y + dy)].water)) set(m, x, y, T.ROAD);
    }
    m.spawn = { biome: m.biome, danger: g.danger };
    delete m._riv; delete m._w5; delete m._wasW;
    return m;
  }
  // сшить воду: где две клетки воды касаются только углом, одна из двух соседних тоже становится водой (мелью);
  // на краю карты смотрим в соседнюю карту через саму реку — так шов одинаков с обеих сторон
  // вода, которую посёлок оставляет: река и ручей
  const riverKeep = (m, x, y) => { const t = get(m, x, y); return TL[t].water && (t === T.STREAM || !!(m._riv && m._riv[I(x, y)])); };
  function seamWater(m, rx, ry, W, BA) {
    const wetAt = (x, y) => {
      if (inb(x, y)) return TL[get(m, x, y)].water ? 1 : 0;
      const b = BA(x, y);
      return riverAt(W, rx * MW + x, ry * MH + y, b) ? 1 : 0;
    };
    for (let pass = 0; pass < 2; pass++) for (let y = -1; y < MH; y++) for (let x = -1; x < MW; x++) {
      const a = wetAt(x, y), b = wetAt(x + 1, y), c = wetAt(x, y + 1), d = wetAt(x + 1, y + 1);
      let fill = null;
      if (a && d && !b && !c) fill = (U.hash(rx * MW + x, ry * MH + y, 77) & 1) ? [x + 1, y] : [x, y + 1];
      else if (b && c && !a && !d) fill = (U.hash(rx * MW + x, ry * MH + y, 78) & 1) ? [x, y] : [x + 1, y + 1];
      if (!fill || !inb(fill[0], fill[1])) continue;
      const t = get(m, fill[0], fill[1]);
      if (TL[t].link || t === T.DOWN) continue;
      // ручей сшивается ручьём, лёд — льдом, остальное — мелью
      const nb = [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]].map(([px, py]) => (inb(px, py) ? get(m, px, py) : -1));
      set(m, fill[0], fill[1], nb.includes(T.STREAM) ? T.STREAM : nb.includes(T.ICE) ? T.ICE : T.SHALLOW);
      if (m._riv && [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]].some(([px, py]) => inb(px, py) && m._riv[I(px, py)])) m._riv[I(fill[0], fill[1])] = 1;
    }
  }

  function floorOf(m) { return FLOOR_FOR[m.biome] || T.GRASS; }
  // святилище: у каждого бога — своё убранство
  function shrineOf(m, rng, p, god) {
    const ring = (r, t, n) => { for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + 0.4; const x = Math.round(p.x + Math.cos(a) * r), y = Math.round(p.y + Math.sin(a) * r); if (x > 0 && y > 0 && x < m.w - 1 && y < m.h - 1 && (x !== p.x || y !== p.y + 1)) set(m, x, y, t); } };
    const ST = {
      silent: [T.STONEFLOOR, () => ring(3, T.MENHIR, 8)],
      hungry: [T.STONEFLOOR, () => { ring(2, T.BONES, 6); set(m, p.x + 2, p.y, T.CAMPFIRE); set(m, p.x - 2, p.y, T.BARREL != null ? T.BARREL : T.BONES); }],
      giant: [T.ROCKFLOOR, () => { ring(3, T.BOULDER, 7); set(m, p.x, p.y - 2, T.STATUE); }],
      ash: [T.ASH != null ? T.ASH : T.STONEFLOOR, () => { ring(2, T.BONES, 4); set(m, p.x - 2, p.y - 1, T.CAMPFIRE); set(m, p.x + 2, p.y - 1, T.CAMPFIRE); }],
      horns: [T.GRASS, () => { ring(3, T.TREE, 9); ring(1.6, T.FLOWERS, 6); set(m, p.x, p.y - 2, T.MENHIR); }],
      moon: [T.MOONDUST != null ? T.MOONDUST : T.STONEFLOOR, () => { ring(2, T.NIGHTFLOWER != null ? T.NIGHTFLOWER : T.FLOWERS, 7); set(m, p.x, p.y - 2, T.SPRING != null ? T.SPRING : T.WELL); ring(3, T.PILLAR, 4); }],
      sun: [T.STONEFLOOR, () => { for (const [dx, dy] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) set(m, p.x + dx, p.y + dy, T.LAMPPOST != null ? T.LAMPPOST : T.PILLAR); set(m, p.x, p.y - 2, T.STATUE); }],
      deep: [T.STONEFLOOR, () => { ring(2.5, T.SHALLOW, 10); for (const [dx, dy] of [[-2, -2], [2, -2]]) set(m, p.x + dx, p.y + dy, T.PILLAR); }],
      faceless: [T.STONEFLOOR, () => { set(m, p.x - 1, p.y - 2, T.MIRRORWATER); set(m, p.x + 1, p.y - 2, T.MIRRORWATER); set(m, p.x, p.y - 2, T.STATUE); ring(3, T.PILLAR, 4); }],
      chron: [T.STONEFLOOR, () => { ring(2.5, T.PILLAR, 6); set(m, p.x, p.y - 2, T.RUNESTONE != null ? T.RUNESTONE : T.INSCRIPTION); }],
      throne: [T.STONEFLOOR, () => { set(m, p.x, p.y - 2, T.THRONE); ring(3, T.PILLAR, 6); set(m, p.x - 2, p.y - 2, T.BANNER != null ? T.BANNER : T.PILLAR); set(m, p.x + 2, p.y - 2, T.BANNER != null ? T.BANNER : T.PILLAR); }],
      wind: [T.STONES, () => { ring(3, T.MENHIR, 5); set(m, p.x - 2, p.y - 2, T.BANNER != null ? T.BANNER : T.PILLAR); set(m, p.x + 2, p.y + 2, T.BANNER != null ? T.BANNER : T.PILLAR); }],
    };
    const d = ST[god] || [T.STONEFLOOR, () => { for (const [dx, dy] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) set(m, p.x + dx, p.y + dy, T.PILLAR); }];
    clearArea(m, p.x - 3, p.y - 3, 7, 7, d[0]);
    d[1]();
    // тропка к алтарю — свободна
    for (let k = 1; k <= 3; k++) if (p.y + k < m.h - 1) set(m, p.x, p.y + k, d[0]);
    set(m, p.x, p.y, T.SHRINE); m.feat[I(p.x, p.y)] = { k: 'shrine', god };
  }
  function clearArea(m, x0, y0, w, h, t) { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (inb(x, y)) set(m, x, y, t); }
  function freeSpot(m, rng, reserved, margin, far) {
    margin = margin || 4;
    for (let i = 0; i < 300; i++) {
      const x = rng.int(margin, MW - 1 - margin), y = rng.int(Math.min(margin, 4), MH - 1 - Math.min(margin, 4));
      if (reserved && reserved(x, y)) continue;
      if (m.settRect && x >= m.settRect.x - 2 && x <= m.settRect.x + m.settRect.w + 2 && y >= m.settRect.y - 2 && y <= m.settRect.y + m.settRect.h + 2) continue;
      const t = get(m, x, y);
      if (!TL[t].walk || TL[t].water || TL[t].fall || t === T.ROAD || t === T.COBBLE) continue;
      if (far && Math.abs(x - MW / 2) + Math.abs(y - MH / 2) < 14) continue;
      return { x, y };
    }
    return null;
  }
  function findWalkNear(m, x, y) {
    for (let r = 0; r < 30; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const xx = x + dx, yy = y + dy;
      if (inb(xx, yy) && TL[get(m, xx, yy)].walk && !TL[get(m, xx, yy)].fall) return { x: xx, y: yy };
    }
    return { x, y };
  }
  MG.findWalkNear = findWalkNear;
  function drawStream(m, rng, g, seam) {
    if (seam) return drawStream5(m, rng);
    const vertical = rng.chance(0.5);
    let x = vertical ? rng.int(10, MW - 10) : 0, y = vertical ? 0 : rng.int(6, MH - 6);
    for (let k = 0; k < 400; k++) {
      if (!inb(x, y)) break;
      const t = get(m, x, y);
      if (t !== T.WATER && t !== T.LAVA) set(m, x, y, T.STREAM);
      if (rng.chance(0.3)) set(m, x + (vertical ? 1 : 0), y + (vertical ? 0 : 1), T.STREAM);
      const px = x, py = y;
      if (vertical) { y++; x += rng.int(-1, 1); } else { x++; y += rng.int(-1, 1); }
      x = U.clamp(x, 1, MW - 2); y = U.clamp(y, 0, MH);
      // шаг вкось — с перемычкой, чтобы ручей не рвался
      if (seam && x !== px && y !== py && inb(x, py) && get(m, x, py) !== T.WATER && get(m, x, py) !== T.LAVA) set(m, x, py, T.STREAM);
      if (vertical && y >= MH) break; if (!vertical && x >= MW - 1) { set(m, MW - 1, y, T.STREAM); break; }
    }
    m.stream = 1;
  }
  // ручей нового мира: плавные излучины, ровная ширина, без разрывов и лесенок
  function drawStream5(m, rng) {
    const vertical = rng.chance(0.5), L = vertical ? MH : MW, S = vertical ? MW : MH;
    const wide = rng.chance(0.4);
    let p = vertical ? rng.int(12, MW - 12) : rng.int(7, MH - 7), slope = rng.range(-0.3, 0.3);
    const p0 = p;
    const put = (a, b) => { const x = vertical ? b : a, y = vertical ? a : b; if (!inb(x, y)) return; const t = get(m, x, y); if (t === T.WATER || t === T.LAVA || TL[t].link || t === T.DOWN) return; set(m, x, y, T.STREAM); };
    let prev = Math.round(p);
    for (let a = 0; a < L; a++) {
      // излучины: уклон меняется плавно и тянется обратно к своей долине
      slope = U.clamp(slope + rng.range(-0.14, 0.14) + (p0 - p) * 0.012, -0.5, 0.5);
      // не уходить к краю вдоль
      if (p < 4) slope = Math.abs(slope); if (p > S - 5) slope = -Math.abs(slope);
      p += slope;
      const q = Math.round(p);
      // перемычка поперёк, если сдвинулись больше чем на клетку
      for (let b = Math.min(prev, q); b <= Math.max(prev, q); b++) put(a, b);
      if (wide) put(a, q + (slope > 0 ? 1 : -1));
      prev = q;
    }
    m.stream = 1;
  }
  function drawLake(m, rng, cx, cy, r, t) {
    for (let y = cy - r - 2; y <= cy + r + 2; y++) for (let x = cx - r * 2 - 3; x <= cx + r * 2 + 3; x++) {
      if (!inb(x, y)) continue;
      const d = Math.hypot((x - cx) / 2, y - cy) + rng.next() * 0.8;
      if (d < r) set(m, x, y, t);
      else if (d < r + 1.2 && t === T.WATER) set(m, x, y, T.SHALLOW);
    }
  }
  function drawRoad(m, rng, x0, y0, x1, y1) {
    let x = x0, y = y0;
    for (let k = 0; k < 300; k++) {
      const t = get(m, x, y);
      if (TL[t].water) set(m, x, y, T.BRIDGE);
      else if (t !== T.BRIDGE && t !== T.DOWN) set(m, x, y, T.ROAD);
      if (x === x1 && y === y1) break;
      const dx = x1 - x, dy = y1 - y;
      if (Math.abs(dx) > Math.abs(dy) || (Math.abs(dx) === Math.abs(dy) && rng.chance(0.5))) x += Math.sign(dx);
      else y += Math.sign(dy);
      if (rng.chance(0.15) && Math.abs(dx) > 3 && Math.abs(dy) > 3) { if (Math.abs(dx) > Math.abs(dy)) y += rng.pick([-1, 1]); else x += rng.pick([-1, 1]); }
      x = U.clamp(x, 0, MW - 1); y = U.clamp(y, 0, MH - 1);
    }
  }
  function skyBridges(m, rng, cx, cy) {
    // мосты из облаков от центра к краям
    const c = findWalkNear(m, cx, cy);
    for (const [ex, ey] of [[cx, 0], [cx, MH - 1], [0, cy], [MW - 1, cy]]) {
      let x = c.x, y = c.y;
      for (let k = 0; k < 200; k++) {
        if (TL[get(m, x, y)].fall) set(m, x, y, T.BRIDGE);
        if (x === ex && y === ey) break;
        if (x !== ex && (y === ey || rng.chance(0.6))) x += Math.sign(ex - x); else y += Math.sign(ey - y);
      }
    }
  }
  // ---------- пути по карте ----------
  // цена шага: по земле дёшево, по воде и сквозь заросли — дороже, сквозь стены домов — почти никогда
  function stepCost(m, i) {
    const t = m.tiles[i], tl = TL[t], bld = m.reserve && m.reserve[i] === 2;
    if (t === T.DOOR || t === T.GATE || tl.link) return 1;
    if (bld && !tl.walk) return 500;
    if (t === T.TOWNWALL) return 300;
    // вброд по ручью дорога не идёт: вода всегда дорога, переходят её поперёк
    if (m._w5 && tl.water) return 14;
    if (tl.walk && !tl.fall && !tl.lava) return t === T.ROAD || t === T.COBBLE || t === T.BRIDGE ? 0.7 : 1;
    if (tl.water) return 5;
    if (tl.lava || tl.fall) return 80;
    return 9;
  }
  function cheapPath(m, sx, sy, isGoal) {
    const N = MW * MH, dist = new Float64Array(N).fill(1e9), prev = new Int32Array(N).fill(-1);
    const hp = [], hd = [];
    const swap = (a, b) => { const t = hp[a]; hp[a] = hp[b]; hp[b] = t; const u = hd[a]; hd[a] = hd[b]; hd[b] = u; };
    const push = (i, d) => { hp.push(i); hd.push(d); let k = hp.length - 1; while (k > 0) { const q = (k - 1) >> 1; if (hd[q] <= hd[k]) break; swap(q, k); k = q; } };
    const pop = () => { const i = hp[0], d = hd[0], li = hp.pop(), ld = hd.pop(); if (hp.length) { hp[0] = li; hd[0] = ld; let k = 0; for (;;) { const a = 2 * k + 1, b = a + 1; let sm = k; if (a < hp.length && hd[a] < hd[sm]) sm = a; if (b < hp.length && hd[b] < hd[sm]) sm = b; if (sm === k) break; swap(sm, k); k = sm; } } return [i, d]; };
    const s0 = I(sx, sy); dist[s0] = 0; push(s0, 0);
    while (hp.length) {
      const [i, d] = pop();
      if (d > dist[i]) continue;
      if (isGoal(i)) { const path = []; for (let k = i; k >= 0; k = prev[k]) path.push(k); return path.reverse(); }
      const x = i % MW, y = (i / MW) | 0;
      for (const [dx, dy] of U.DIR4) { const xx = x + dx, yy = y + dy; if (!inb(xx, yy)) continue; const j = I(xx, yy), nd = d + stepCost(m, j); if (nd < dist[j]) { dist[j] = nd; prev[j] = i; push(j, nd); } }
    }
    return null;
  }
  // пробить проход по пути: вода — мост, стена дома — дверь, городская стена — ворота, мебель и заросли — пол
  function carve(m, path, floor) {
    for (const i of path) {
      const t = m.tiles[i], tl = TL[t];
      if ((tl.walk && !tl.fall && !tl.lava) || tl.link || m.chests[i] || m.feat[i]) continue;
      if (tl.water) m.tiles[i] = T.BRIDGE;
      else if (t === T.TOWNWALL) m.tiles[i] = T.GATE;
      else if (m.reserve && m.reserve[i] === 2) m.tiles[i] = [T.WALL, T.WINDOW, T.TREEWALL].includes(t) ? T.DOOR : T.FLOOR;
      else m.tiles[i] = floor;
    }
  }
  // дорога в обход домов
  function routeRoad(m, rng, x0, y0, x1, y1) {
    const path = cheapPath(m, x0, y0, (i) => i === I(x1, y1));
    if (!path) { drawRoad(m, rng, x0, y0, x1, y1); return; }
    for (const i of path) {
      const t = m.tiles[i];
      if (m.reserve && m.reserve[i] === 2) continue;
      if ([T.DOOR, T.BRIDGE, T.DOWN, T.DOCK, T.GATE, T.COBBLE, T.MINE, T.WELL].includes(t) || m.chests[i] || m.feat[i]) continue;
      if (TL[t].water && m._riv) (m._wasW || (m._wasW = {}))[i] = t;
      m.tiles[i] = TL[t].water ? T.BRIDGE : T.ROAD;
    }
  }
  // Проводит пути ко всем важным точкам
  function ensureConn(m, rng, start, pts) {
    const floor = floorOf(m);
    const passable = (t) => TL[t].walk && !TL[t].fall && !TL[t].lava;
    const reach = new Uint8Array(MW * MH);
    const bfs = () => {
      reach.fill(0);
      const q = [I(start.x, start.y)];
      reach[q[0]] = 1;
      for (let h = 0; h < q.length; h++) {
        const i = q[h], x = i % MW, y = (i / MW) | 0;
        for (const [dx, dy] of U.DIR4) {
          const xx = x + dx, yy = y + dy;
          if (!inb(xx, yy)) continue;
          const j = I(xx, yy);
          if (reach[j]) continue;
          if (passable(m.tiles[j]) || TL[m.tiles[j]].link) { reach[j] = 1; q.push(j); }
        }
      }
    };
    bfs();
    for (const [px, py] of pts) {
      if (!inb(px, py)) continue;
      let ok = false;
      for (const [dx, dy] of [[0, 0], ...U.DIR8]) if (inb(px + dx, py + dy) && reach[I(px + dx, py + dy)]) { ok = true; break; }
      if (ok) continue;
      // самый дешёвый путь к уже доступному: в обход домов, через воду — мостом
      const path = cheapPath(m, px, py, (j) => reach[j] === 1);
      if (path) carve(m, path, floor);
      bfs();
    }
  }
  MG.ensureConn = ensureConn;

  function addChest(m, x, y, items, rng, o) {
    if (!inb(x, y)) return null;
    set(m, x, y, T.CHEST);
    const c = Object.assign({ items: items || [], opened: 0 }, o || {});
    m.chests[I(x, y)] = c;
    return c;
  }
  MG.addChest = addChest;

  function buildRuins(m, rng, W, g, fpos) {
    const p = fpos(); if (!p) return;
    const w = rng.int(8, 14), h = rng.int(6, 9);
    const x0 = U.clamp(p.x - (w >> 1), 1, MW - w - 1), y0 = U.clamp(p.y - (h >> 1), 1, MH - h - 1);
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const edge = x === x0 || y === y0 || x === x0 + w - 1 || y === y0 + h - 1;
      if (edge) set(m, x, y, rng.chance(0.65) ? T.WALL : T.RUBBLE);
      else set(m, x, y, rng.chance(0.15) ? T.RUBBLE : T.STONEFLOOR);
    }
    set(m, x0 + (w >> 1), y0 + h - 1, T.RUBBLE);
    if (rng.chance(0.5)) set(m, x0 + 2, y0 + 2, T.STATUE);
    if (rng.chance(0.4)) set(m, x0 + w - 3, y0 + 2, T.PILLAR);
    addChest(m, x0 + w - 2, y0 + h - 2, [], rng);
    if (rng.chance(0.35)) { set(m, x0 + 1, y0 + h - 2, T.INSCRIPTION); m.feat[I(x0 + 1, y0 + h - 2)] = { k: 'inscr', lang: rng.int(0, D.langs.length - 1), text: rng.pick(D.inscr) }; }
    m.ruins = (m.ruins || 0) + 1;
    m.ruinRect = { x: x0, y: y0, w, h };
  }
  function buildTemple(m, rng, fpos) {
    const p = fpos(); if (!p) return;
    const w = 11, h = 7;
    const x0 = U.clamp(p.x - 5, 1, MW - w - 1), y0 = U.clamp(p.y - 3, 1, MH - h - 1);
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const edge = x === x0 || y === y0 || x === x0 + w - 1 || y === y0 + h - 1;
      set(m, x, y, edge ? (rng.chance(0.7) ? T.WALL : T.RUBBLE) : (rng.chance(0.1) ? T.RUBBLE : T.STONEFLOOR));
    }
    set(m, x0 + 5, y0 + h - 1, T.RUBBLE);
    set(m, x0 + 5, y0 + 1, T.ALTAR);
    m.feat[I(x0 + 5, y0 + 1)] = { k: 'altar', god: 'silent', ruined: 1 };
    for (const dx of [2, 8]) { set(m, x0 + dx, y0 + 2, T.PILLAR); set(m, x0 + dx, y0 + 4, T.PILLAR); }
    m.templeSpot = { x: x0 + 4, y: y0 + 3 };
  }

  function applyPlacements(m, W, g, rng, fpos) {
    const pl = W.placements[g.id] || [];
    pl.forEach((p, i) => {
      if (m.nightland) return;
      const mk = (o) => Object.assign({ b: o.b }, o);
      if (p.k === 'item') {
        if (p.inTemple && m.templeSpot) { m.items.push({ x: m.templeSpot.x, y: m.templeSpot.y, it: { b: p.b }, pid: g.id + ':' + i }); return; }
        if (p.onThrone && m.throneSpot) { m.items.push({ x: m.throneSpot.x, y: m.throneSpot.y + 1, it: { b: p.b }, pid: g.id + ':' + i }); return; }
        const extra = Object.assign({}, p); delete extra.k; delete extra.chest; delete extra.inTemple; delete extra.nest; delete extra.grave; delete extra.corpse; delete extra.story;
        if (p.grave) {
          const s = fpos(); if (!s) return;
          set(m, s.x, s.y, T.GRAVE); m.feat[I(s.x, s.y)] = { k: 'grave', text: 'Имя стёрто.', item: mk(extra) };
          return;
        }
        if (p.chest) {
          const ks = Object.keys(m.chests);
          if (ks.length && rng.chance(0.7)) { m.chests[rng.pick(ks)].items.push(mk(extra)); return; }
          const s = fpos(); if (!s) return; addChest(m, s.x, s.y, [mk(extra)], rng); return;
        }
        if (p.corpse) {
          const s = fpos(); if (!s) return; set(m, s.x, s.y, T.BONES); m.items.push({ x: s.x, y: s.y, it: mk(extra) }); return;
        }
        const s = fpos(); if (!s) return;
        if (p.nest) { for (const [dx, dy] of U.DIR8) if (TL[get(m, s.x + dx, s.y + dy)].walk) set(m, s.x + dx, s.y + dy, T.BONES); }
        m.items.push({ x: s.x, y: s.y, it: mk(extra) });
      } else if (p.k === 'npc') {
        const s = fpos(); if (!s) return; m.npcsPlaced.push({ id: p.id, x: s.x, y: s.y });
      } else if (p.k === 'grave') {
        const s = fpos(); if (!s) return; set(m, s.x, s.y, T.GRAVE); m.feat[I(s.x, s.y)] = { k: 'grave', text: p.text };
      } else if (p.k === 'corpse') {
        const s = fpos(); if (!s) return;
        set(m, s.x, s.y, T.BONES);
        if (p.item) m.items.push({ x: s.x, y: s.y, it: Object.assign({}, p.item) });
        if (p.loot) m.items.push({ x: s.x, y: s.y, it: { b: rng.pick(['bread', 'rusk', 'torch', 'knife', 'rope', 'p_heal', 'flint', 'cloak']) } });
        if (p.npc != null) m.feat[I(s.x, s.y)] = { k: 'corpse', npc: p.npc };
      } else if (p.k === 'site') {
        const s = fpos(); if (!s) return;
        if (p.s === 'lighthouse') { clearArea(m, s.x - 2, s.y - 2, 5, 5, T.STONEFLOOR); set(m, s.x, s.y, T.LIGHTHOUSE); m.feat[I(s.x, s.y)] = { k: 'lighthouse' }; }
        else if (p.s === 'hungry_altar') { clearArea(m, s.x - 3, s.y - 2, 7, 5, T.STONEFLOOR); set(m, s.x, s.y, T.ALTAR); m.feat[I(s.x, s.y)] = { k: 'altar', god: 'hungry' }; for (const [dx, dy] of [[-3, -2], [3, -2], [-3, 2], [3, 2]]) set(m, s.x + dx, s.y + dy, T.BONES); }
        else if (p.s === 'graveyard') { for (let k = 0; k < 10; k++) { const x = s.x + rng.int(-4, 4), y = s.y + rng.int(-2, 2); if (inb(x, y) && TL[get(m, x, y)].walk) { set(m, x, y, T.GRAVE); m.feat[I(x, y)] = { k: 'grave', text: rng.pick(E.N.male.concat(E.N.female)) + '. Покойся.' }; } } }
        else if (p.s === 'wreck') { clearArea(m, s.x - 3, s.y - 1, 7, 3, T.SAND); for (let k = 0; k < 6; k++) set(m, s.x + rng.int(-3, 3), s.y + rng.int(-1, 1), rng.pick([T.BONES, T.RUBBLE])); addChest(m, s.x, s.y, [{ b: 'rusk' }, { b: 'gold', q: rng.int(20, 80) }], rng); }
        else if (p.s === 'throne_ruin') {
          clearArea(m, s.x - 5, s.y - 3, 11, 7, T.STONEFLOOR);
          for (let x = s.x - 5; x <= s.x + 5; x++) { set(m, x, s.y - 3, rng.chance(0.7) ? T.WALL : T.RUBBLE); set(m, x, s.y + 3, rng.chance(0.5) ? T.WALL : T.RUBBLE); }
          set(m, s.x, s.y - 2, T.THRONE); m.feat[I(s.x, s.y - 2)] = { k: 'throne', ruined: 1 };
          for (const dx of [-3, 3]) { set(m, s.x + dx, s.y - 1, T.PILLAR); set(m, s.x + dx, s.y + 1, T.PILLAR); }
          m.throneSpot = { x: s.x, y: s.y - 2 };
        }
      } else if (p.k === 'vault') {
        const s = fpos(); if (!s) return;
        for (let y = s.y - 2; y <= s.y + 2; y++) for (let x = s.x - 3; x <= s.x + 3; x++) if (inb(x, y)) set(m, x, y, (Math.abs(y - s.y) === 2 || Math.abs(x - s.x) === 3) ? T.WALL : T.STONEFLOOR);
        set(m, s.x, s.y + 2, T.DOOR); m.feat[I(s.x, s.y + 2)] = { k: 'locked', key: 'rusty_key' };
        addChest(m, s.x, s.y - 1, [{ b: 'gold', q: 500 }, { uq: (U.hash(W.seed, 'vault') % 4200) }, { uq: (U.hash(W.seed, 'vault2') % 4200) }, { b: 'p_heal', q: 3 }], rng);
      }
    });
  }

  // ---------- поселения ----------
  function buildSettlement(m, W, s, rng) {
    const T0 = s.type;
    // в новом мире село — овал вдоль улиц, ему нужно чуть больше простора
    const size = (W.ver >= 5 && { village: [54, 28], hamlet: [36, 18] }[T0]) || { capital: [62, 30], town: [56, 28], village: [48, 24], tree: [46, 24], hamlet: [32, 16], farm: [16, 10], vanish: [36, 20] }[T0] || [30, 16];
    const [aw, ah] = size;
    const x0 = Math.floor((MW - aw) / 2), y0 = Math.floor((MH - ah) / 2);
    m.sett = s.id;
    m.settRect = { x: x0, y: y0, w: aw, h: ah };
    // народ посёлка: по нему строят мастерские, трактир и прочее общее (дома — по жильцам)
    const cu = E.Realms && E.Realms.cultOf ? E.Realms.cultOf(W, s.id) : null;
    m.race = cu ? (cu.succ ? 'succubus' : cu.race || 'human') : 'human';
    m.reserve = new Uint8Array(MW * MH);
    m.stalls = m.stalls || {};
    const urban = T0 === 'capital' || T0 === 'town';
    const rural = !urban && T0 !== 'tree' && T0 !== 'vanish';
    const ground = urban ? T.COBBLE : (m.biome === 'desert' ? T.SAND : m.biome === 'tundra' || m.biome === 'ice' ? T.SNOW : T.GRASS);
    const street = urban ? T.COBBLE : T.ROAD;
    const wallT = T0 === 'tree' ? T.TREEWALL : T.WALL;
    // новый мир (5): сёла растут вдоль кривых улиц, а не квадратами; река через посёлок не засыпается — через неё мосты;
    // у городов стены со срезанными углами
    const V5 = W.ver >= 5, ORG = V5 && (T0 === 'village' || T0 === 'hamlet' || T0 === 'farm');
    const cx = Math.floor(MW / 2), cy = Math.floor(MH / 2);
    let vx = [], hy = [], blocks = [], dz = false;
    if (ORG) organicVillage(m, W, s, rng, { x0, y0, aw, ah, cx, cy, T0, wallT, street, ground });
    else {
    // город ручьи убирает в трубы; остаётся только река
    if (V5) { for (let y = y0; y < y0 + ah; y++) for (let x = x0; x < x0 + aw; x++) if (!riverKeep(m, x, y) || get(m, x, y) === T.STREAM) set(m, x, y, ground); }
    else clearArea(m, x0, y0, aw, ah, ground);
    if (!urban) for (let y = y0; y < y0 + ah; y++) for (let x = x0; x < x0 + aw; x++) if (rng.chance(0.08) && !TL[get(m, x, y)].water) set(m, x, y, T.TALLGRASS);
    // восьмиугольная стена: углы срезаны, за ними — своя земля
    const cut = V5 && s.b.walls ? (T0 === 'capital' ? 6 : 5) : 0;
    const inOct = (x, y) => !cut || ((x - x0) + (y - y0) >= cut && (x0 + aw - 1 - x) + (y - y0) >= cut && (x - x0) + (y0 + ah - 1 - y) >= cut && (x0 + aw - 1 - x) + (y0 + ah - 1 - y) >= cut);
    const wetAt = (x, y) => V5 && TL[get(m, x, y)].water;
    const pave = (x, y, t) => { if (!inOct(x, y)) return; set(m, x, y, wetAt(x, y) ? T.BRIDGE : t); };
    // стены
    if (s.b.walls && cut) {
      const nat = floorOf(m);
      for (let y = y0; y < y0 + ah; y++) for (let x = x0; x < x0 + aw; x++) {
        if (!inOct(x, y)) { if (!TL[get(m, x, y)].water) set(m, x, y, nat); continue; }
        let edge = x === x0 || y === y0 || x === x0 + aw - 1 || y === y0 + ah - 1;
        for (let dy = -1; dy <= 1 && !edge; dy++) for (let dx = -1; dx <= 1; dx++) if (!inOct(x + dx, y + dy)) { edge = true; break; }
        if (edge && !TL[get(m, x, y)].water) set(m, x, y, T.TOWNWALL);
      }
      for (const [gx, gy] of [[cx, y0], [cx, y0 + ah - 1], [x0, cy], [x0 + aw - 1, cy]]) { set(m, gx, gy, T.GATE); (m.spots.gate = m.spots.gate || []).push({ x: gx, y: gy }); }
    } else if (s.b.walls) {
      for (let x = x0; x < x0 + aw; x++) { set(m, x, y0, T.TOWNWALL); set(m, x, y0 + ah - 1, T.TOWNWALL); }
      for (let y = y0; y < y0 + ah; y++) { set(m, x0, y, T.TOWNWALL); set(m, x0 + aw - 1, y, T.TOWNWALL); }
      for (const [gx, gy] of [[cx, y0], [cx, y0 + ah - 1], [x0, cy], [x0 + aw - 1, cy]]) { set(m, gx, gy, T.GATE); (m.spots.gate = m.spots.gate || []).push({ x: gx, y: gy }); }
    } else {
      m.spots.gate = [{ x: cx, y: y0 }, { x: cx, y: y0 + ah - 1 }, { x: x0, y: cy }, { x: x0 + aw - 1, y: cy }];
    }
    // улицы: линии разреза кварталов
    vx = [cx]; hy = [cy];
    // боковые улицы — там, где их меньше заливает река (иначе мост тянется вдоль воды)
    const wetLineV = (x) => { let n = 0; for (let y = y0 + 1; y < y0 + ah - 1; y++) if (inOct(x, y) && wetAt(x, y)) n++; return n; };
    if (T0 === 'capital' || T0 === 'town') for (const base of [x0 + Math.floor(aw / 4), x0 + Math.floor(aw * 3 / 4)]) {
      let bx = base, bn = V5 ? wetLineV(base) : 0;
      if (bn) for (const d of [1, -1, 2, -2, 3, -3]) { const n = wetLineV(base + d); if (n < bn) { bn = n; bx = base + d; } }
      vx.push(bx);
    }
    for (const x of vx) for (let y = y0 + 1; y < y0 + ah - 1; y++) { if (!inOct(x, y) || get(m, x, y) === T.TOWNWALL) continue; pave(x, y, street); m.reserve[I(x, y)] = 1; }
    for (const y of hy) for (let x = x0 + 1; x < x0 + aw - 1; x++) { if (!inOct(x, y) || get(m, x, y) === T.TOWNWALL) continue; pave(x, y, street); m.reserve[I(x, y)] = 1; }
    // площадь
    const pw = urban ? 8 : T0 === 'farm' ? 2 : 6, ph = urban ? 4 : T0 === 'farm' ? 1 : 3;
    for (let y = cy - (ph >> 1); y <= cy + (ph >> 1); y++) for (let x = cx - (pw >> 1); x <= cx + (pw >> 1); x++) { pave(x, y, street); m.reserve[I(x, y)] = 1; }
    if (T0 !== 'farm') set(m, cx + 2, cy - 1, T.WELL);
    m.spots.square = [];
    for (let y = cy - (ph >> 1); y <= cy + (ph >> 1); y++) for (let x = cx - (pw >> 1); x <= cx + (pw >> 1); x++) if (TL[get(m, x, y)].walk) m.spots.square.push({ x, y });
    m.settCenter = { x: cx, y: cy };
    // кварталы
    const xs = [x0].concat(vx.slice().sort((a, b) => a - b), [x0 + aw - 1]);
    const ys = [y0].concat(hy.slice().sort((a, b) => a - b), [y0 + ah - 1]);
    blocks = [];
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
      const b = { x: xs[i] + 1, y: ys[j] + 1, x2: xs[i + 1] - 1, y2: ys[j + 1] - 1 };
      if (b.x2 - b.x >= 4 && b.y2 - b.y >= 3) { b.d = Math.abs((b.x + b.x2) / 2 - cx) + Math.abs((b.y + b.y2) / 2 - cy); blocks.push(b); }
    }
    blocks.sort((a, b) => a.d - b.d);
    // большой мир: город делится на кварталы знати, середины и бедноты (старые миры строятся как прежде)
    dz = W.ver >= 3 && urban;
    if (dz) {
      const richUp = (U.hash(W.seed, s.id, 'rich') & 1) === 0;
      for (const b of blocks) {
        const mx = (b.x + b.x2) / 2, my = (b.y + b.y2) / 2;
        const inner = Math.abs(mx - cx) < aw / 4, up = (my < cy) === richUp;
        b.dist = up && inner ? 'rich' : !up && !inner ? 'poor' : 'mid';
      }
      m.districts = blocks.map((b) => ({ x: b.x - 1, y: b.y - 1, x2: b.x2 + 1, y2: b.y2 + 1, k: b.dist }));
    }
    let curDist = null;
    // здания: [тип, ширина, высота]
    const specials = [];
    if (s.b.palace) specials.push(['palace', 13, 8]);
    if (s.b.temple) specials.push(['temple', 11, 6]);
    if (s.b.tavern) specials.push(['tavern', 11, 6]);
    if (s.b.market) specials.push(['market', 10, 5]);
    if (s.b.library) specials.push(['library', 9, 5]);
    if (s.b.smith) specials.push(['smithy', 7, 5]);
    if (s.b.alch) specials.push(['alch', 7, 5]);
    if (s.b.guard) specials.push(['guard', 7, 5]);
    // часовня с колокольней — у каждого села без храма
    if (!s.b.temple && T0 !== 'farm' && T0 !== 'vanish') specials.push(['chapel', 9, 6]);
    if (!s.b.market && (T0 === 'village' || T0 === 'hamlet')) specials.push(['market', 8, 4]);
    // ремёсла и заведения — на то место, что останется после жилья
    const extras = [];
    if (urban || T0 === 'village') extras.push(['bakery', 7, 5]);
    if (urban || (T0 === 'village' && s.houses >= 6)) extras.push(['pub', 8, 5]);
    if (rural) extras.push(['barn', 9, 5]);
    if (urban || T0 === 'village') extras.push(['workshop', 7, 5]);
    if (urban || (T0 === 'village' && rng.chance(0.45))) extras.push(['brewery', 8, 5]);
    if (rural && rng.chance(0.6)) extras.push(['herbal', 6, 4]);
    if (urban) extras.push(['tannery', 7, 5]);
    if (urban || (T0 === 'village' && rng.chance(0.6))) extras.push(['flea', 8, 4]);
    // в большом мире у знати свои усадьбы, у города — баня
    if (dz) { specials.push(['manor', 11, 7]); extras.unshift(['bath', 8, 5]); if (T0 === 'capital') extras.unshift(['manor', 10, 6]); }
    else if (W.ver >= 3 && T0 === 'village' && rng.chance(0.5)) extras.push(['bath', 7, 5]);
    m.spots.home = [];
    const isFree = (bx, by, bw, bh) => {
      if (bx < x0 + 1 || by < y0 + 1 || bx + bw > x0 + aw - 1 || by + bh > y0 + ah - 1) return false;
      for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) if (m.reserve[I(x, y)] || get(m, x, y) === T.WELL || wetAt(x, y) || !inOct(x, y) || get(m, x, y) === T.TOWNWALL) return false;
      for (let y = by - 1; y <= by + bh; y++) for (let x = bx - 1; x <= bx + bw; x++) if (m.reserve[I(x, y)] === 2) return false;
      return true;
    };
    // у стены дома снаружи — улица (а не глухой пустырь)
    const byStreet = (bx, by, bw, bh) => {
      const st = (x, y) => inb(x, y) && m.reserve[I(x, y)] === 1 && TL[get(m, x, y)].walk;
      for (let x = bx; x < bx + bw; x++) if (st(x, by - 1) || st(x, by + bh)) return true;
      for (let y = by; y < by + bh; y++) if (st(bx - 1, y) || st(bx + bw, y)) return true;
      return false;
    };
    const side = (bx, by, bw, bh) => {
      // дверь — туда, где снаружи проходимо и не стена города
      const out = (x, y) => inb(x, y) && m.reserve[I(x, y)] !== 2 && get(m, x, y) !== T.TOWNWALL && TL[get(m, x, y)].walk && x > x0 && x < x0 + aw - 1 && y > y0 && y < y0 + ah - 1;
      const midx = bx + (bw >> 1), midy = by + (bh >> 1);
      const c = [];
      if (out(midx, by - 1)) c.push(['t', Math.abs(by - 1 - cy)]);
      if (out(midx, by + bh)) c.push(['b', Math.abs(by + bh - cy)]);
      if (out(bx - 1, midy)) c.push(['l', Math.abs(bx - 1 - cx) + 4]);
      if (out(bx + bw, midy)) c.push(['r', Math.abs(bx + bw - cx) + 4]);
      c.sort((a, b2) => a[1] - b2[1]);
      return c.length ? c[0][0] : 'b';
    };
    const put = (type, bx, by, bw, bh) => {
      for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) m.reserve[I(x, y)] = 2;
      const spot = buildBuilding(m, rng, type, bx, by, bw, bh, wallT, cx, cy, s, side(bx, by, bw, bh), curDist);
      if (type === 'home' || type === 'manor') { m.spots.home.push(spot); if (type === 'manor') (m.spots.manors = m.spots.manors || []).push(spot); }
      else if (!m.spots[type]) m.spots[type] = spot;
    };
    // где какому зданию стоять: дворец и усадьбы — у знати, кожевня и барахолка — у бедноты
    const PREF = { palace: 'rich', manor: 'rich', library: 'rich', temple: 'mid', alch: 'mid', tavern: 'mid', market: 'mid', smithy: 'mid', guard: 'mid', bakery: 'mid', bath: 'mid', tannery: 'poor', flea: 'poor', pub: 'poor', brewery: 'poor', workshop: 'poor' };
    const RANK = { rich: { rich: 0, mid: 1, poor: 2 }, mid: { mid: 0, rich: 1, poor: 1 }, poor: { poor: 0, mid: 1, rich: 2 } };
    const blocksFor = (type) => (dz && PREF[type] ? blocks.slice().sort((a, b) => RANK[PREF[type]][a.dist] - RANK[PREF[type]][b.dist]) : blocks);
    // особые здания — в ближайших кварталах
    const placeSpecial = (type, bw, bh) => {
      for (const b of blocksFor(type)) for (const by of [b.y, b.y2 - bh + 1]) for (let bx = b.x; bx + bw - 1 <= b.x2; bx++) if (isFree(bx, by, bw, bh)) { curDist = b.dist || null; put(type, bx, by, bw, bh); curDist = null; return true; }
      return false;
    };
    for (const [type, bw, bh] of specials) placeSpecial(type, bw, bh);
    // дома — рядами по кварталам: сначала на каждую семью, потом ремёсла, потом запасные (их и жгут, и бросают)
    const hh = T0 === 'capital' ? 5 : 4;
    const homes = (n, only) => {
      let left = n;
      for (const b of blocks) {
        if (only && b.dist !== only) continue;
        // у знати дома просторные, у бедноты — тесные лачуги
        const H0 = b.dist === 'rich' ? hh + 1 : b.dist === 'poor' ? 4 : hh;
        curDist = b.dist || null;
        for (let ry = b.y; ry + H0 - 1 <= b.y2 && left > 0; ry += H0 + 1) {
          let bx = b.x;
          while (bx <= b.x2 && left > 0) {
            const bw = b.dist === 'rich' ? rng.int(7, 9) : b.dist === 'poor' ? rng.int(4, 5) : rng.int(5, 7) + (T0 === 'capital' ? 1 : 0);
            if (bx + bw - 1 > b.x2) break;
            if (isFree(bx, ry, bw, H0)) { put('home', bx, ry, bw, H0); left--; bx += bw + (b.dist === 'poor' ? 0 : 1); }
            else bx++;
          }
        }
        curDist = null;
      }
      // в новом мире — добрать дома в любые щели квартала, лишь бы дверью к улице (стены со срезанными углами и река съедают ряды)
      if (V5 && left > 0) for (const b of blocks) {
        if (only && b.dist !== only) continue;
        curDist = b.dist || null;
        for (let ry = b.y; ry + 3 <= b.y2 && left > 0; ry++) for (let bx = b.x; bx + 3 <= b.x2 && left > 0; bx++) {
          for (const [bw, bh] of [[6, 4], [5, 4], [4, 4]]) {
            if (bx + bw - 1 > b.x2 || ry + bh - 1 > b.y2 || !isFree(bx, ry, bw, bh) || !byStreet(bx, ry, bw, bh)) continue;
            put('home', bx, ry, bw, bh); left--; break;
          }
        }
        curDist = null;
      }
    };
    // в городе в высоком доме живут по две семьи, в селе тоже бывает тесно
    // большая семья живёт под одной крышей: в городе дом высокий, в селе — просторный
    homes(Math.max(1, Math.ceil(s.houses * (urban ? 0.4 : 0.5))) + (T0 === 'farm' ? 0 : 1));
    for (const [type, bw, bh] of extras) placeSpecial(type, bw, bh);
    homes(Math.max(0, Math.round(s.houses * 0.3) + 1));
    // у знати дома всегда есть; беднота живёт теснее — лачуги до краёв квартала
    if (dz) { homes(2, 'rich'); homes(T0 === 'capital' ? 14 : 9, 'poor'); }
    }
    // в мрачном мире не все дома живы: одни сгорели, другие брошены и заколочены
    const danger = (W.regions[s.region] && W.regions[s.region].danger) || 0;
    const need = Math.max(1, Math.ceil(s.houses * (urban ? 0.4 : 0.5))) + 1;
    for (const b of m.spots.home.slice()) {
      if (m.spots.home.length <= need) break;
      if (b.type === 'manor') continue;
      const k = rng.next();
      if (k < 0.05 + danger * 0.02) ruinHouse(m, rng, b, true);
      else if (k < 0.1 + danger * 0.02) ruinHouse(m, rng, b, false);
    }
    s.housesBuilt = m.spots.home.length;
    // частокол вокруг села, если неспокойно (или просто так — от зверя)
    if (!s.b.walls && (T0 === 'village' || T0 === 'hamlet') && (danger >= 2 || rng.chance(0.35))) { if (ORG) palisadeRing(m); else palisade(m, rng, x0, y0, aw, ah, cx, cy); }
    // поля
    if (s.b.fields) {
      m.spots.field = [];
      for (let k = 0; k < (T0 === 'farm' ? 2 : 4); k++) {
        const fw = rng.int(6, 10), fh = rng.int(3, 5);
        const sd = rng.int(0, 3);
        let fx, fy;
        if (sd === 0) { fx = rng.int(2, MW - fw - 2); fy = rng.int(1, Math.max(1, y0 - fh - 1)); }
        else if (sd === 1) { fx = rng.int(2, MW - fw - 2); fy = rng.int(Math.min(MH - fh - 2, y0 + ah + 1), MH - fh - 1); }
        else if (sd === 2) { fx = rng.int(1, Math.max(1, x0 - fw - 1)); fy = rng.int(2, MH - fh - 2); }
        else { fx = rng.int(Math.min(MW - fw - 2, x0 + aw + 1), MW - fw - 1); fy = rng.int(2, MH - fh - 2); }
        const cells = [];
        for (let y = fy; y < fy + fh; y++) for (let x = fx; x < fx + fw; x++) if (inb(x, y) && !m.reserve[I(x, y)] && TL[get(m, x, y)].walk && !TL[get(m, x, y)].water) { set(m, x, y, T.FIELD); m.spots.field.push({ x, y }); cells.push([x, y]); }
        // у поля — стог и телега
        if (cells.length > 8) {
          for (const [tx, tt] of [[fx - 1, T.HAY], [fx + fw, rng.chance(0.5) ? T.CART : T.HAY]]) {
            const ty = fy + rng.int(0, fh - 1);
            if (inb(tx, ty) && !m.reserve[I(tx, ty)] && TL[get(m, tx, ty)].walk && !TL[get(m, tx, ty)].water && get(m, tx, ty) !== T.ROAD) { set(m, tx, ty, tt); m.reserve[I(tx, ty)] = 3; }
          }
        }
      }
    }
    // кладбище
    if (s.b.grave) {
      // место под восемь могил за околицей: ни домов, ни дорог, ни воды
      const fits = (gx, gy) => { for (let y = gy - 1; y <= gy + 4; y++) for (let x = gx - 1; x <= gx + 7; x++) { if (!inb(x, y)) return false; const t = get(m, x, y); if (m.reserve[I(x, y)] || !TL[t].walk || TL[t].water || TL[t].link || t === T.ROAD || t === T.COBBLE || t === T.GATE) return false; } return true; };
      let gx = -1, gy = -1;
      const tries = [[x0 + aw + 2, y0 + 1], [x0 - 9, y0 + 1], [x0 + aw + 2, y0 + ah - 5], [x0 - 9, y0 + ah - 5], [x0 + 2, y0 - 6], [x0 + aw - 10, y0 + ah + 2]];
      for (const [tx, ty] of tries) if (fits(tx, ty)) { gx = tx; gy = ty; break; }
      for (let k = 0; k < 300 && gx < 0; k++) { const tx = rng.int(1, MW - 9), ty = rng.int(1, MH - 6); if (fits(tx, ty)) { gx = tx; gy = ty; } }
      m.spots.grave = [];
      if (gx >= 0) {
        for (let k = 0; k < 8; k++) { const x = gx + (k % 4) * 2, y = gy + Math.floor(k / 4) * 2; if (inb(x, y)) { set(m, x, y, T.GRAVE); m.reserve[I(x, y)] = 3; m.feat[I(x, y)] = { k: 'grave', text: null, sid: s.id, n: k }; m.spots.grave.push({ x: x, y: y + 1 }); } }
        // склеп-костница рядом с могилами
        for (const [kx, ky, sd] of [[gx + 8, gy - 1, 'l'], [gx - 6, gy - 1, 'r'], [gx + 1, gy + 4, 't'], [gx + 1, gy - 5, 'b']]) {
          let ok = true;
          for (let y = ky - 1; y <= ky + 4 && ok; y++) for (let x = kx - 1; x <= kx + 5; x++) { if (!inb(x, y)) { ok = false; break; } const t = get(m, x, y); if (m.reserve[I(x, y)] || !TL[t].walk || TL[t].water || TL[t].link || t === T.ROAD || t === T.COBBLE) { ok = false; break; } }
          if (!ok) continue;
          for (let y = ky; y < ky + 4; y++) for (let x = kx; x < kx + 5; x++) m.reserve[I(x, y)] = 2;
          buildBuilding(m, rng, 'crypt', kx, ky, 5, 4, T.WALL, gx + 3, gy + 1, s, sd);
          break;
        }
      }
    }
    // причал на сваях, у него лодки
    if (s.b.dock) buildPier(m, rng, cx, cy);
    // шахта
    if (s.b.mine) {
      let p = null;
      for (let i = 0; i < 400 && !p; i++) { const x = rng.int(2, MW - 3), y = rng.int(2, MH - 3); if (m.reserve[I(x, y)]) continue; if ([T.MOUNTAIN, T.PEAK, T.ORE].some((t) => [get(m, x + 1, y), get(m, x - 1, y), get(m, x, y + 1), get(m, x, y - 1)].includes(t)) && TL[get(m, x, y)].walk) p = { x, y }; }
      if (!p) p = freeSpot(m, rng, (x, y) => m.reserve[I(x, y)], 4) || { x: 4, y: 4 };
      set(m, p.x, p.y, T.MINE);
      m.feat[I(p.x, p.y)] = { k: 'link', to: 'm:' + s.region + ':1', name: 'вход в шахту', mine: s.id };
      m.spots.mine = [p];
      routeRoad(m, rng, cx, cy, p.x, p.y);
      set(m, p.x, p.y, T.MINE);
    }
    // окраины — для охотников и лесорубов
    m.spots.edge = [];
    for (let i = 0; i < 40; i++) { const x = rng.int(2, MW - 3), y = rng.int(2, MH - 3); if (!m.reserve[I(x, y)] && TL[get(m, x, y)].walk && (x < x0 - 1 || x > x0 + aw || y < y0 - 1 || y > y0 + ah)) m.spots.edge.push({ x, y }); }
    if (!m.spots.edge.length) m.spots.edge = m.spots.square.slice();
    m.spots.patrol = (m.spots.gate || []).concat(m.spots.square.slice(0, 4));
    // утварь на улицах: бочки и ящики у дверей, фонари вдоль улиц, скамьи на площади
    decorate(m, rng, s, { x0, y0, aw, ah, cx, cy, urban, rural, vx, hy, street });
    if (dz) districtDecor(m, rng, s, blocks, { cx, cy });
    medieval(m, rng, s, { x0, y0, aw, ah, cx, cy, urban, rural, danger, wallT });
    // до каждой двери — тропа от площади (за рекой — мостки)
    if (V5) linkDoors(m, street);
    // бродячие торговцы: стоянка с шатрами и телегой за околицей; в городе — ещё и на площади
    m.spots.merchants = [];
    if (T0 !== 'farm' && T0 !== 'vanish') merchantCamp(m, rng, s, x0, y0, aw, ah);
    if (urban || T0 === 'village') { const sq = m.spots.square; for (let k = 0; k < (urban ? 2 : 1); k++) { const p = sq[(k * 5 + 3) % sq.length]; if (p) m.spots.merchants.push({ x: p.x, y: p.y, kind: ['junk', 'tools', 'herbs', 'general'][(U.hash(s.id, k) >>> 0) % 4], idx: k }); } }
    // улицы — чтобы люди не толпились на одной площади
    m.spots.street = [];
    for (let y = y0 + 1; y < y0 + ah - 1; y++) for (let x = x0 + 1; x < x0 + aw - 1; x++) { const tt = get(m, x, y); if ((tt === T.COBBLE || tt === T.ROAD) && !m.spots.square.some((p) => p.x === x && p.y === y)) m.spots.street.push({ x, y }); }
  }

  // дверь, до которой с площади не дойти, получает свою тропу: самым дешёвым путём, воду — мостками
  function linkDoors(m, street) {
    const c = m.settCenter; if (!c || !m.blds) return;
    const reach = new Uint8Array(MW * MH);
    const ok = (t) => (TL[t].walk && !TL[t].fall && !TL[t].lava) || TL[t].link;
    const bfs = () => {
      reach.fill(0); const s0 = I(c.x, c.y), q = [s0]; reach[s0] = 1;
      for (let h = 0; h < q.length; h++) { const i = q[h], x = i % MW, y = (i / MW) | 0; for (const [dx, dy] of U.DIR4) { const xx = x + dx, yy = y + dy; if (!inb(xx, yy)) continue; const j = I(xx, yy); if (reach[j] || !ok(m.tiles[j])) continue; reach[j] = 1; q.push(j); } }
    };
    bfs();
    for (const b of m.blds) {
      if (!b.door || !b.rect) continue;
      const r = b.rect, d = b.door, o = d.y === r.y ? [0, -1] : d.y === r.y + r.h - 1 ? [0, 1] : d.x === r.x ? [-1, 0] : [1, 0];
      const ox = d.x + o[0], oy = d.y + o[1];
      if (!inb(ox, oy) || reach[I(ox, oy)]) continue;
      const path = cheapPath(m, ox, oy, (j) => reach[j] === 1);
      if (!path) continue;
      for (const i of path) {
        if (reach[i]) break;
        const t = m.tiles[i];
        if (m.reserve && m.reserve[i] === 2) continue;
        if (TL[t].link || m.chests[i] || m.feat[i] || t === T.WELL || t === T.DOOR || t === T.GATE || t === T.BRIDGE) continue;
        m.tiles[i] = TL[t].water ? T.BRIDGE : street;
        if (m.reserve && !m.reserve[i]) m.reserve[i] = 1;
      }
      bfs();
    }
  }

  // ============================================================
  // Село по-живому: кривые улицы от околицы к площади, дома вдоль улиц дверью к дороге,
  // разные отступы и просветы, деревья во дворах, огороды за домами; река остаётся рекой — через неё мостки
  // ============================================================
  // посад большого города: улицы от городских ворот, дома тесными рядами, огороды и поля дальше от стен
  function buildSuburb(m, W, s, g, rng) {
    const cg = W.regions[s.region], dx = Math.sign(cg.x - g.x), dy = Math.sign(cg.y - g.y);
    const cap = s.type === 'capital';
    const cx = Math.floor(MW / 2), cy = Math.floor(MH / 2);
    m.reserve = new Uint8Array(MW * MH);
    m.stalls = m.stalls || {};
    m.suburbOf = s.id;
    const cu = E.Realms && E.Realms.cultOf ? E.Realms.cultOf(W, s.id) : null;
    m.race = cu ? (cu.succ ? 'succubus' : cu.race || 'human') : 'human';
    // застроенная часть — ближе к городу; дальний край — поля
    const ax0 = dx > 0 ? 18 : dx < 0 ? 2 : 6, ax1 = dx < 0 ? MW - 19 : dx > 0 ? MW - 3 : MW - 7;
    const ay0 = dy > 0 ? 9 : dy < 0 ? 1 : 3, ay1 = dy < 0 ? MH - 10 : dy > 0 ? MH - 2 : MH - 4;
    const free = (x, y) => inb(x, y) && !m.reserve[I(x, y)] && !TL[get(m, x, y)].water && !TL[get(m, x, y)].link && get(m, x, y) !== T.DOWN;
    // расчистка
    const ground = m.biome === 'desert' ? T.SAND : m.biome === 'tundra' || m.biome === 'ice' ? T.SNOW : T.GRASS;
    for (let y = ay0; y <= ay1; y++) for (let x = ax0; x <= ax1; x++) if (free(x, y)) set(m, x, y, rng.chance(0.06) ? T.TALLGRASS : ground);
    // улицы: главная — к городу (через середину), поперечные — каждые 7–9 клеток
    const pave = (x, y) => { if (!inb(x, y)) return; const t = get(m, x, y); if (TL[t].link) return; set(m, x, y, TL[t].water ? T.BRIDGE : T.COBBLE); m.reserve[I(x, y)] = 1; };
    // главные улицы доходят до края, что смотрит на город
    for (let x = dx < 0 ? 0 : ax0; x <= (dx > 0 ? MW - 1 : ax1); x++) pave(x, cy);
    for (let y = dy < 0 ? 0 : ay0; y <= (dy > 0 ? MH - 1 : ay1); y++) pave(cx, y);
    const vs = [], hs = [];
    for (let x = ax0 + 8; x < ax1 - 4; x += rng.int(8, 11)) if (Math.abs(x - cx) > 4) vs.push(x);
    for (let y = ay0 + 6; y < ay1 - 3; y += rng.int(7, 9)) if (Math.abs(y - cy) > 3) hs.push(y);
    for (const x of vs) for (let y = ay0; y <= ay1; y++) pave(x, y);
    for (const y of hs) for (let x = ax0; x <= ax1; x++) pave(x, y);
    // кварталы между улицами — заполняем домами вдоль улиц
    const xsL = [ax0 - 1].concat(vs, [cx], [ax1 + 1]).sort((a, b) => a - b), ysL = [ay0 - 1].concat(hs, [cy], [ay1 + 1]).sort((a, b) => a - b);
    let nb = 0;
    const blockFree = (bx, by, bw, bh) => { for (let y = by - 1; y <= by + bh; y++) for (let x = bx - 1; x <= bx + bw; x++) { if (!inb(x, y)) return false; if (y >= by && y < by + bh && x >= bx && x < bx + bw && !free(x, y)) return false; } return true; };
    for (let i = 0; i < xsL.length - 1; i++) for (let j = 0; j < ysL.length - 1; j++) {
      const qx0 = xsL[i] + 1, qx1 = xsL[i + 1] - 1, qy0 = ysL[j] + 1, qy1 = ysL[j + 1] - 1;
      if (qx1 - qx0 < 4 || qy1 - qy0 < 3) continue;
      // дома лицом к верхней и нижней улице квартала
      for (const top of [true, false]) {
        const bh = rng.int(4, 5);
        if (qy1 - qy0 + 1 < bh * (top ? 1 : 2) + (top ? 0 : 1)) continue;
        const by = top ? qy0 : qy1 - bh + 1;
        for (let x = qx0; x + 4 <= qx1 + 1;) {
          const bw = Math.min(rng.int(5, 7), qx1 - x + 1);
          if (bw < 5) break;
          if (blockFree(x, by, bw, bh) && rng.chance(cap ? 0.92 : 0.8)) {
            const rich = cap && rng.chance(0.3);
            buildBuilding(m, rng, 'home', x, by, bw, bh, T.WALL, cx, cy, s, top ? 't' : 'b', rich ? 'mid' : 'poor');
            for (let y = by; y < by + bh; y++) for (let xx = x; xx < x + bw; xx++) m.reserve[I(xx, y)] = 2;
            nb++;
          }
          x += bw + (rng.chance(0.3) ? 2 : 1);
        }
      }
    }
    // площадь у главного перекрёстка: колодец, у столицы — торговые ряды
    set(m, cx + 2, cy - 1, T.WELL); m.reserve[I(cx + 2, cy - 1)] = 3;
    m.spots.square = [];
    for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 3; x <= cx + 3; x++) if (TL[get(m, x, y)].walk) m.spots.square.push({ x, y });
    if (cap) {
      const sx = dx > 0 ? cx - 12 : cx + 4, sy = cy + 2;
      if (blockFree(sx, sy, 8, 3)) { buildBuilding(m, rng, 'flea', sx, sy, 8, 3, T.WALL, cx, cy, s, 't'); for (let y = sy; y < sy + 3; y++) for (let x = sx; x < sx + 8; x++) m.reserve[I(x, y)] = 2; }
    }
    // фонари вдоль главной улицы
    for (let k = ax0 + 3; k < ax1; k += 6) if (free(k, cy - 1) && get(m, k, cy - 2) !== T.DOOR && TL[get(m, k, cy - 1)].walk) { set(m, k, cy - 1, T.LAMPPOST); m.reserve[I(k, cy - 1)] = 3; }
    // поля за посадом — со стороны, дальней от города
    m.spots.field = m.spots.field || [];
    const fx0 = dx > 0 ? 2 : dx < 0 ? MW - 16 : 3, fx1 = dx > 0 ? 15 : dx < 0 ? MW - 3 : MW - 4;
    const fy0 = dy > 0 ? 1 : dy < 0 ? MH - 8 : 1, fy1 = dy > 0 ? 7 : dy < 0 ? MH - 2 : MH - 2;
    if (dx || dy) for (let k = 0; k < 6; k++) {
      const w = rng.int(4, 7), h = rng.int(2, 4), x0 = rng.int(fx0, Math.max(fx0, fx1 - w)), y0 = rng.int(fy0, Math.max(fy0, fy1 - h));
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (free(x, y) && TL[get(m, x, y)].walk) { set(m, x, y, T.FIELD); m.spots.field.push({ x, y }); m.reserve[I(x, y)] = 3; }
    }
    m.settCenter = { x: cx, y: cy };
    m.suburbHouses = nb;
  }
  function organicVillage(m, W, s, rng, o) {
    const { x0, y0, aw, ah, cx, cy, T0, wallT, street, ground } = o;
    const ex = aw / 2, ey = ah / 2;
    const nd = (x, y) => Math.hypot((x - cx) / ex, (y - cy) / ey);
    m._org = { cx, cy, ex, ey };
    // где дороги края выходят из села
    const exits = [];
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const t = get(m, x, y);
      if (t !== T.ROAD && t !== T.BRIDGE) continue;
      const d = nd(x, y);
      if (d > 1.0 && d < 1.4) exits.push({ x, y, a: Math.atan2((y - cy) / ey, (x - cx) / ex), d });
    }
    exits.sort((a, b) => a.d - b.d);
    const ends = [];
    for (const e of exits) if (!ends.some((q) => Math.abs(Math.atan2(Math.sin(q.a - e.a), Math.cos(q.a - e.a))) < 0.9)) ends.push(e);
    // без дорог — своя улица насквозь
    while (ends.length < 2) {
      const a = ends.length ? ends[0].a + Math.PI + rng.range(-0.4, 0.4) : rng.range(0, Math.PI * 2);
      const x = Math.round(cx + Math.cos(a) * ex * 1.08), y = Math.round(cy + Math.sin(a) * ey * 1.08);
      ends.push({ x: U.clamp(x, 1, MW - 2), y: U.clamp(y, 1, MH - 2), a, d: 1.08 });
    }
    // расчистка: камни и чащу — прочь, часть деревьев остаётся во дворах; вода — как была
    for (let y = y0; y < y0 + ah; y++) for (let x = x0; x < x0 + aw; x++) {
      const d = nd(x, y); if (d > 1.0) continue;
      const t = get(m, x, y), tl = TL[t];
      if (tl.water) { if (!riverKeep(m, x, y)) set(m, x, y, ground); continue; }
      // мост дороги через реку: вода под ним остаётся рекой, улица потом сама перекинет мостки где нужно
      if (t === T.BRIDGE && m._wasW && m._wasW[I(x, y)] != null) { const w = m._wasW[I(x, y)]; if (w === T.STREAM || (m._riv && m._riv[I(x, y)])) { set(m, x, y, w); continue; } }
      if (t === T.ROAD || t === T.BRIDGE) { set(m, x, y, ground); continue; }
      if (!tl.walk || tl.link || tl.fall || tl.lava) { if ((t === T.TREE || t === T.PINE) && d > 0.32 && rng.chance(0.4)) continue; set(m, x, y, rng.chance(0.12) ? T.TALLGRASS : ground); }
      else if (t !== T.TALLGRASS && t !== T.FLOWERS && t !== T.BUSH && rng.chance(0.06)) set(m, x, y, T.TALLGRASS);
    }
    const cells = [];
    const paint = (x, y, main) => {
      if (!inb(x, y) || x < 1 || y < 1 || x > MW - 2 || y > MH - 2) return;
      const t = get(m, x, y);
      if (t === T.WELL) return;
      set(m, x, y, TL[t].water ? T.BRIDGE : street);
      if (!m.reserve[I(x, y)]) cells.push({ x, y, main });
      m.reserve[I(x, y)] = 1;
    };
    // кривая улица: квадратичная кривая с выгибом, проложенная по клеткам без диагональных шагов
    // путь улицы по клеткам (без рисования)
    const track = (ax, ay, bx, by, bend, r2) => {
      const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, px = -dy / L, py = dx / L;
      const kx = (ax + bx) / 2 + px * bend * L, ky = (ay + by) / 2 + py * bend * L;
      let lx = Math.round(ax), ly = Math.round(ay);
      const out = [[lx, ly]];
      const n = Math.ceil(L * 3);
      for (let i = 1; i <= n; i++) {
        const t = i / n, u = 1 - t, x = Math.round(u * u * ax + 2 * u * t * kx + t * t * bx), y = Math.round(u * u * ay + 2 * u * t * ky + t * t * by);
        while (lx !== x || ly !== y) {
          // над водой шагаем прямо, чтобы мостки шли поперёк, а не лесенкой
          const wet = inb(lx, ly) && TL[get(m, lx, ly)].water, last = out.length > 1 ? [lx - out[out.length - 2][0], ly - out[out.length - 2][1]] : null;
          let sx = lx !== x && (ly === y || r2() < 0.5);
          if (wet && last && lx !== x && ly !== y) sx = last[0] !== 0;
          if (sx) lx += Math.sign(x - lx); else ly += Math.sign(y - ly);
          out.push([lx, ly]);
        }
      }
      return out;
    };
    const wetN = (cs) => { let n = 0; for (const [x, y] of cs) if (inb(x, y) && TL[get(m, x, y)].water) n++; return n; };
    // кривая улица: из нескольких изгибов берём тот, что реже лезет в воду; проулок, которому без воды никак, — не строим
    const lane = (ax, ay, bx, by, bend, main) => {
      let best = null, bw = 1e9;
      for (const b of [bend, 0, -bend, 0.3, -0.3]) {
        const sd = U.hash(ax, ay, bx * 97 + by, Math.round(b * 100) + 500);
        let k = sd; const r2 = () => { k = (k * 1103515245 + 12345) >>> 0; return (k >>> 8) / 16777216; };
        const cs = track(ax, ay, bx, by, b, r2), w = wetN(cs);
        if (w < bw) { bw = w; best = cs; }
        if (!w) break;
      }
      if (!main && bw > 3) return;
      for (const [x, y] of best) paint(x, y, main);
    };
    // площадь — лужайка с колодцем, вокруг утоптано
    const pr = T0 === 'farm' ? 1.2 : T0 === 'hamlet' ? 2.2 : 3.2;
    m.spots.square = [];
    for (let y = cy - 3; y <= cy + 3; y++) for (let x = cx - 6; x <= cx + 6; x++) {
      const d = Math.hypot((x - cx) / (pr * 1.7), (y - cy) / pr);
      if (d > 1) continue;
      if (TL[get(m, x, y)].water) set(m, x, y, T.BRIDGE);
      else set(m, x, y, d < 0.55 && T0 !== 'farm' ? (m.biome === 'desert' ? T.SAND : T.GRASS) : street);
      m.reserve[I(x, y)] = 1;
    }
    if (T0 !== 'farm') { set(m, cx, cy, T.WELL); m.reserve[I(cx, cy)] = 1; }
    for (let y = cy - 3; y <= cy + 3; y++) for (let x = cx - 6; x <= cx + 6; x++) if (m.reserve[I(x, y)] === 1 && TL[get(m, x, y)].walk) m.spots.square.push({ x, y });
    m.settCenter = { x: cx, y: cy };
    // главные улицы: от площади к околице
    for (const e of ends) {
      const sx = cx + Math.round(Math.cos(e.a) * pr * 1.6), sy = cy + Math.round(Math.sin(e.a) * pr);
      lane(sx, sy, e.x, e.y, rng.range(-0.22, 0.22), 1);
    }
    // проулки: от главной улицы вбок, к краю села
    const nLanes = T0 === 'village' ? rng.int(3, 4) + (s.houses > 14 ? 1 : 0) : T0 === 'hamlet' ? rng.int(1, 2) : 0;
    for (let k = 0; k < nLanes; k++) {
      const mains = cells.filter((c) => c.main && nd(c.x, c.y) > 0.3 && nd(c.x, c.y) < 0.7);
      if (!mains.length) break;
      const c = mains[rng.int(0, mains.length - 1)];
      const a0 = Math.atan2((c.y - cy) / ey, (c.x - cx) / ex) + (rng.chance(0.5) ? 1 : -1) * rng.range(1.0, 1.6);
      const tx = Math.round(cx + Math.cos(a0) * ex * 0.92), ty = Math.round(cy + Math.sin(a0) * ey * 0.92);
      lane(c.x, c.y, tx, ty, rng.range(-0.25, 0.25), 0);
    }
    // околица: где улица пересекает край — там въезд
    m.spots.gate = [];
    for (const e of ends) {
      // последняя клетка улицы внутри края
      let best = null, bd = 1e9;
      for (const c of cells) { const d = Math.abs(nd(c.x, c.y) - 0.98) + Math.hypot(c.x - e.x, c.y - e.y) * 0.05; if (d < bd && nd(c.x, c.y) <= 1.02) { bd = d; best = c; } }
      if (best) m.spots.gate.push({ x: best.x, y: best.y, out: Math.abs(Math.cos(e.a)) * ex > Math.abs(Math.sin(e.a)) * ey ? [Math.sign(Math.cos(e.a)), 0] : [0, Math.sign(Math.sin(e.a))] });
    }
    // что строить
    const specials = [];
    if (s.b.temple) specials.push(['temple', 11, 6]);
    if (s.b.tavern) specials.push(['tavern', 10, 6]);
    if (s.b.library) specials.push(['library', 8, 5]);
    if (s.b.smith) specials.push(['smithy', 7, 5]);
    if (s.b.alch) specials.push(['alch', 6, 5]);
    if (s.b.guard) specials.push(['guard', 7, 5]);
    if (!s.b.temple && T0 !== 'farm') specials.push(['chapel', 8, 6]);
    if (T0 === 'village' || T0 === 'hamlet' || s.b.market) specials.push(['market', 8, 4]);
    const extras = [];
    if (T0 === 'village') extras.push(['bakery', 7, 5], ['workshop', 6, 5]);
    if (T0 === 'village' && s.houses >= 6) extras.push(['pub', 7, 5]);
    extras.push(['barn', 8, 5]);
    if (T0 === 'village' && rng.chance(0.45)) extras.push(['brewery', 7, 5]);
    if (rng.chance(0.6)) extras.push(['herbal', 6, 4]);
    if (T0 === 'village' && rng.chance(0.6)) extras.push(['flea', 7, 4]);
    if (W.ver >= 3 && T0 === 'village' && rng.chance(0.5)) extras.push(['bath', 7, 5]);
    m.spots.home = [];
    // свободно ли место: внутри села, на суше, не на улице, от других домов — хотя бы клетка просвета
    const free = (bx, by, bw, bh) => {
      if (bx < Math.max(1, x0 - 1) || by < Math.max(1, y0 - 1) || bx + bw > Math.min(MW - 1, x0 + aw + 1) || by + bh > Math.min(MH - 1, y0 + ah + 1)) return false;
      for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) { const t = get(m, x, y), r = m.reserve[I(x, y)]; if (r === 1 || r === 2 || TL[t].water || TL[t].link || t === T.WELL || nd(x + 0.5, y + 0.5) > 1.12) return false; }
      for (let y = by - 1; y <= by + bh; y++) for (let x = bx - 1; x <= bx + bw; x++) { if (!inb(x, y)) return false; if (m.reserve[I(x, y)] === 2) return false; }
      return true;
    };
    // место у улицы: дом встаёт сбоку от клетки улицы, дверью к ней, иногда с палисадником в клетку
    const spotsFor = (bw, bh, nearFirst) => {
      const out = [];
      for (const c of cells) {
        for (const [dx, dy, ds] of [[0, -1, 'b'], [0, 1, 't'], [-1, 0, 'r'], [1, 0, 'l']]) {
          const nx = c.x + dx, ny = c.y + dy;
          if (!inb(nx, ny) || m.reserve[I(nx, ny)] === 1) continue;
          for (const gap of [0, 1]) {
            let bx, by;
            if (ds === 'b') { bx = c.x - (bw >> 1); by = c.y - gap - bh; }
            else if (ds === 't') { bx = c.x - (bw >> 1); by = c.y + 1 + gap; }
            else if (ds === 'r') { bx = c.x - gap - bw; by = c.y - (bh >> 1); }
            else { bx = c.x + 1 + gap; by = c.y - (bh >> 1); }
            out.push({ bx, by, ds, gap, d: Math.hypot(c.x - cx, (c.y - cy) * 2) + (nearFirst ? 0 : rng.next() * 6) + gap * 0.6 + rng.next() * 1.5 });
          }
        }
      }
      out.sort((a, b) => a.d - b.d);
      return out;
    };
    const put = (type, bx, by, bw, bh, ds) => {
      for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) m.reserve[I(x, y)] = 2;
      const b = buildBuilding(m, rng, type, bx, by, bw, bh, wallT, cx, cy, s, ds, null);
      if (type === 'home') m.spots.home.push(b);
      else if (!m.spots[type]) m.spots[type] = b;
      b._ds = ds;
      // перед дверью — утоптанная тропка до улицы
      const d = b.door, ox = d.x + (ds === 'l' ? -1 : ds === 'r' ? 1 : 0), oy = d.y + (ds === 't' ? -1 : ds === 'b' ? 1 : 0);
      if (inb(ox, oy) && !m.reserve[I(ox, oy)] && TL[get(m, ox, oy)].walk && !TL[get(m, ox, oy)].water) { set(m, ox, oy, street); m.reserve[I(ox, oy)] = 1; }
      return b;
    };
    const place = (type, bw, bh, nearFirst) => {
      for (const p of spotsFor(bw, bh, nearFirst)) if (free(p.bx, p.by, bw, bh)) return put(type, p.bx, p.by, bw, bh, p.ds);
      // запасное: где угодно в селе, дверью к середине
      for (let k = 0; k < 300; k++) {
        const bx = rng.int(x0, x0 + aw - bw), by = rng.int(y0, y0 + ah - bh);
        if (!free(bx, by, bw, bh)) continue;
        const ds = Math.abs(bx + bw / 2 - cx) / ex > Math.abs(by + bh / 2 - cy) / ey ? (bx + bw / 2 < cx ? 'r' : 'l') : (by + bh / 2 < cy ? 'b' : 't');
        return put(type, bx, by, bw, bh, ds);
      }
      return null;
    };
    // двор: за домом — огород в грядках, у стены — дерево; сбоку — изгородь
    const yard = (b, ds) => {
      if (!b || b.type === 'market' || b.type === 'flea' || !rng.chance(b.type === 'home' ? 0.75 : 0.35)) return;
      const r = b.rect, back = ds === 'b' ? [0, -1] : ds === 't' ? [0, 1] : ds === 'r' ? [-1, 0] : [1, 0];
      const gw = back[1] ? Math.min(r.w, rng.int(3, 5)) : 2, gh = back[1] ? 2 : Math.min(r.h, rng.int(3, 4));
      const gx = back[1] ? r.x + rng.int(0, Math.max(0, r.w - gw)) : back[0] < 0 ? r.x - 3 : r.x + r.w + 1;
      const gy = back[1] ? (back[1] < 0 ? r.y - 3 : r.y + r.h + 1) : r.y + rng.int(0, Math.max(0, r.h - gh));
      let ok = true;
      for (let y = gy; y < gy + gh && ok; y++) for (let x = gx; x < gx + gw; x++) { const t = get(m, x, y); if (!inb(x, y) || m.reserve[I(x, y)] || TL[t].water || !TL[t].walk || nd(x, y) > 1.1) { ok = false; break; } }
      if (ok) {
        const veg = rng.chance(0.55);
        for (let y = gy; y < gy + gh; y++) for (let x = gx; x < gx + gw; x++) { set(m, x, y, veg ? T.SOIL : (rng.chance(0.7) ? T.FLOWERS : T.TALLGRASS)); m.reserve[I(x, y)] = 3; }
      }
      // дерево у угла дома
      if (rng.chance(0.4)) for (const [tx, ty] of [[r.x - 2, r.y - 1], [r.x + r.w + 1, r.y + r.h], [r.x + r.w + 1, r.y - 1], [r.x - 2, r.y + r.h]]) {
        if (!inb(tx, ty) || m.reserve[I(tx, ty)] || !TL[get(m, tx, ty)].walk || TL[get(m, tx, ty)].water) continue;
        if (U.DIR4.some(([dx, dy]) => m.reserve[I(tx + dx, ty + dy)] === 1)) continue;
        set(m, tx, ty, ['forest', 'tundra', 'mountain', 'ancient'].includes(m.biome) ? T.PINE : T.TREE); m.reserve[I(tx, ty)] = 3; break;
      }
    };
    specials.sort((a, b) => b[1] * b[2] - a[1] * a[2]);
    for (const [type, bw, bh] of specials) place(type, bw, bh, true);
    const homesN = (n, near) => { for (let k = 0; k < n; k++) { const bw = rng.int(5, 6), bh = rng.chance(0.3) ? 5 : 4; if (!place('home', bw, bh, near) && !place('home', 5, 4, near) && !place('home', 4, 4, near)) break; } };
    homesN(Math.max(1, Math.ceil(s.houses * 0.5)) + (T0 === 'farm' ? 0 : 1), true);
    for (const [type, bw, bh] of extras) place(type, bw, bh, false);
    homesN(Math.max(0, Math.round(s.houses * 0.3) + 1), false);
    // дворы — когда все дома уже стоят
    for (const b of (m.blds || []).slice()) yard(b, b._ds);
  }
  // частокол по кругу села; ворота — где выходят улицы
  function palisadeRing(m) {
    const o = m._org; if (!o) return;
    const nd = (x, y) => Math.hypot((x - o.cx) / (o.ex + 1.5), (y - o.cy) / (o.ey + 1.2));
    const ring = [];
    for (let y = 1; y < MH - 1; y++) for (let x = 1; x < MW - 1; x++) {
      if (nd(x, y) < 1) continue;
      let inside = false;
      for (let dy = -1; dy <= 1 && !inside; dy++) for (let dx = -1; dx <= 1; dx++) if (nd(x + dx, y + dy) < 1) { inside = true; break; }
      if (inside) ring.push([x, y]);
    }
    const gates = [];
    for (const [x, y] of ring) {
      const t = get(m, x, y);
      if (m.reserve[I(x, y)] === 2 || TL[t].water || TL[t].link) continue;
      if (t === T.ROAD || t === T.COBBLE || t === T.BRIDGE || m.reserve[I(x, y)] === 1) {
        // ворота — одни на улицу: соседняя по кругу клетка дороги уже ворота — эта просто остаётся проходом
        if (gates.some((g) => Math.abs(g.x - x) + Math.abs(g.y - y) <= 2)) continue;
        if (t !== T.BRIDGE) set(m, x, y, T.GATE);
        const a = Math.atan2((y - o.cy) / o.ey, (x - o.cx) / o.ex);
        gates.push({ x, y, out: Math.abs(Math.cos(a)) * o.ex > Math.abs(Math.sin(a)) * o.ey ? [Math.sign(Math.cos(a)), 0] : [0, Math.sign(Math.sin(a))] });
        m.reserve[I(x, y)] = 1;
        continue;
      }
      if (!TL[t].walk && t !== T.TREE && t !== T.PINE && t !== T.BUSH) continue;
      set(m, x, y, T.PALISADE); m.reserve[I(x, y)] = 3;
    }
    if (gates.length) m.spots.gate = gates;
  }

  // причал: от берега в воду, буквой «Т»; вдоль — лодки; на берегу — бочки и ящики
  function buildPier(m, rng, cx, cy) {
    let best = null;
    for (let y = 1; y < MH - 1; y++) for (let x = 1; x < MW - 1; x++) {
      const t = get(m, x, y);
      if (!TL[t].walk || TL[t].water || m.reserve[I(x, y)] === 2) continue;
      for (const [dx, dy] of U.DIR4) {
        let deep = true;
        for (let k = 1; k <= 4 && deep; k++) { const a = x + dx * k, b = y + dy * k; if (!inb(a, b) || !TL[get(m, a, b)].water || a === 0 || b === 0 || a === MW - 1 || b === MH - 1) deep = false; }
        if (!deep) continue;
        const d = Math.abs(x - cx) + Math.abs(y - cy);
        if (!best || d < best.d) best = { x, y, dx, dy, d };
      }
    }
    if (!best) return;
    m.spots.dock = [];
    const { dx, dy } = best;
    let px = best.x, py = best.y, len = 0;
    for (let k = 1; k <= rng.int(5, 8); k++) {
      const x = best.x + dx * k, y = best.y + dy * k;
      if (!inb(x, y) || !TL[get(m, x, y)].water) break;
      set(m, x, y, T.DOCK); m.reserve[I(x, y)] = 3; m.spots.dock.push({ x, y }); px = x; py = y; len = k;
    }
    // поперечина на конце
    for (const s of [-1, 1]) for (let k = 1; k <= 2; k++) { const x = px + dy * s * k, y = py + dx * s * k; if (inb(x, y) && TL[get(m, x, y)].water) { set(m, x, y, T.DOCK); m.reserve[I(x, y)] = 3; m.spots.dock.push({ x, y }); } else break; }
    // лодки у причала
    for (let k = 2; k <= len; k += 2) for (const s of [-1, 1]) {
      if (rng.chance(0.4)) continue;
      const x = best.x + dx * k + dy * s, y = best.y + dy * k + dx * s;
      if (inb(x, y) && TL[get(m, x, y)].water && get(m, x, y) !== T.DOCK) { set(m, x, y, T.BOAT); m.reserve[I(x, y)] = 3; }
    }
    // на берегу — бочки и ящики
    for (const [ox, oy] of [[dy, dx], [-dy, -dx], [dy - dx, dx - dy]]) {
      const x = best.x + ox, y = best.y + oy;
      if (inb(x, y) && TL[get(m, x, y)].walk && !TL[get(m, x, y)].water && !m.reserve[I(x, y)] && rng.chance(0.75)) { set(m, x, y, rng.chance(0.5) ? T.BARREL : T.CRATE); m.reserve[I(x, y)] = 3; }
    }
    m.spots.dock.push({ x: best.x, y: best.y });
    routeRoad(m, rng, cx, cy, best.x, best.y);
  }

  // утварь на улицах
  function decorate(m, rng, s, o) {
    // ставим по одной вещи; если после неё хоть одна дверь стала недоступна от площади — убираем
    const doors = (m.blds || []).map((b) => I(b.door.x, b.door.y));
    const reachOK = () => {
      const seen = new Uint8Array(MW * MH), q = [I(o.cx, o.cy)]; seen[q[0]] = 1;
      for (let h = 0; h < q.length; h++) { const i = q[h], x = i % MW, y = (i / MW) | 0; for (const [dx, dy] of U.DIR4) { const xx = x + dx, yy = y + dy; if (!inb(xx, yy)) continue; const j = I(xx, yy); if (seen[j]) continue; const t = TL[m.tiles[j]]; if (t.walk || t.link) { seen[j] = 1; q.push(j); } } }
      return doors.every((d) => seen[d]);
    };
    const before = reachOK();
    const safeSet = (x, y, t) => { const old = get(m, x, y); set(m, x, y, t); if (before && !reachOK()) { set(m, x, y, old); return false; } m.reserve[I(x, y)] = 3; return true; };
    const ok = (x, y) => inb(x, y) && !m.reserve[I(x, y)] && TL[get(m, x, y)].walk && !TL[get(m, x, y)].water && ![T.ROAD, T.DOOR, T.GATE, T.BRIDGE, T.DOCK, T.FIELD].includes(get(m, x, y));
    // не загородить проход: рядом с клеткой должно остаться свободно хотя бы с двух сторон
    const roomy = (x, y) => U.DIR4.filter(([dx, dy]) => TL[get(m, x + dx, y + dy)].walk).length >= 3;
    const nearDoor = (x, y) => U.DIR8.some(([dx, dy]) => get(m, x + dx, y + dy) === T.DOOR);
    // у домов: бочка или ящик у стены, рядом с дверью, но не перед ней
    for (const b of m.blds || []) {
      if (b.type === 'home' && !rng.chance(0.45)) continue;
      const r = b.rect, cand = [];
      for (let x = r.x; x < r.x + r.w; x++) cand.push([x, r.y - 1], [x, r.y + r.h]);
      for (let y = r.y; y < r.y + r.h; y++) cand.push([r.x - 1, y], [r.x + r.w, y]);
      rng.shuffle(cand);
      let n = b.type === 'home' ? 1 : 2;
      for (const [x, y] of cand) { if (n <= 0) break; if (!ok(x, y) || nearDoor(x, y) || !roomy(x, y)) continue; if (safeSet(x, y, b.type === 'smithy' || b.type === 'workshop' ? (rng.chance(0.5) ? T.CRATE : T.BARREL) : b.type === 'home' && rng.chance(0.55) ? T.WOODPILE : rng.chance(0.6) ? T.BARREL : T.CRATE)) n--; }
    }
    // в городе — фонари по краям улиц
    if (o.urban) {
      for (const x of o.vx) for (let y = o.y0 + 3; y < o.y0 + o.ah - 3; y += 5) for (const sx of [-1, 1]) { const xx = x + sx; if (ok(xx, y) && !nearDoor(xx, y) && roomy(xx, y)) { if (safeSet(xx, y, T.LAMPPOST)) break; } }
      for (const y of o.hy) for (let x = o.x0 + 3; x < o.x0 + o.aw - 3; x += 6) for (const sy of [-1, 1]) { const yy = y + sy; if (ok(x, yy) && !nearDoor(x, yy) && roomy(x, yy)) { if (safeSet(x, yy, T.LAMPPOST)) break; } }
    }
    // скамьи по краю площади
    for (const [x, y] of [[o.cx - 3, o.cy - 2], [o.cx + 3, o.cy + 2]]) if (inb(x, y) && TL[get(m, x, y)].walk && m.reserve[I(x, y)] !== 2 && get(m, x, y) !== T.DOOR && !nearDoor(x, y) && get(m, x, y) !== T.WELL && x !== o.cx && y !== o.cy) { set(m, x, y, T.BENCH); }
  }

  // кварталы: у знати — плиты, фонтан, сады за живой изгородью; у бедноты — грязь, хлам, лужи
  function districtDecor(m, rng, s, blocks, o) {
    const doors = (m.blds || []).filter((b) => !b.boarded).map((b) => I(b.door.x, b.door.y));
    const reachOK = () => {
      const seen = new Uint8Array(MW * MH), q = [I(o.cx, o.cy)]; seen[q[0]] = 1;
      for (let h = 0; h < q.length; h++) { const i = q[h], x = i % MW, y = (i / MW) | 0; for (const [dx, dy] of U.DIR4) { const xx = x + dx, yy = y + dy; if (!inb(xx, yy)) continue; const j = I(xx, yy); if (seen[j]) continue; const t = TL[m.tiles[j]]; if (t.walk || t.link) { seen[j] = 1; q.push(j); } } }
      return doors.every((d) => seen[d]);
    };
    const nearDoor = (x, y) => U.DIR8.some(([dx, dy]) => get(m, x + dx, y + dy) === T.DOOR);
    const open = (x, y) => inb(x, y) && !m.reserve[I(x, y)] && get(m, x, y) === T.COBBLE;
    const put = (x, y, t) => { if (!open(x, y) || nearDoor(x, y)) return false; set(m, x, y, t); if (!TL[t].walk && !reachOK()) { set(m, x, y, T.COBBLE); return false; } m.reserve[I(x, y)] = 3; return true; };
    m.spots.rich = []; m.spots.poor = []; m.spots.beg = [];
    for (const b of blocks) {
      const cells = [];
      for (let y = b.y; y <= b.y2; y++) for (let x = b.x; x <= b.x2; x++) if (open(x, y)) cells.push([x, y]);
      if (b.dist === 'rich') {
        for (const [x, y] of cells) { set(m, x, y, T.FLAGS); m.spots.rich.push({ x, y }); }
        // фонтан посреди квартала, если есть место
        const mx = (b.x + b.x2) >> 1, my = (b.y + b.y2) >> 1;
        let done = false;
        for (let r = 0; r <= 5 && !done; r++) for (let dy = -r; dy <= r && !done; dy++) for (let dx = -r; dx <= r && !done; dx++) {
          const x = mx + dx, y = my + dy;
          let ok = true; for (const [xx, yy] of [[x, y], [x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) if (!inb(xx, yy) || m.reserve[I(xx, yy)] || get(m, xx, yy) !== T.FLAGS) { ok = false; break; }
          if (ok) { set(m, x, y, T.COBBLE); if (put(x, y, T.FOUNTAIN)) done = true; else set(m, x, y, T.FLAGS); }
        }
        // сад у каждой усадьбы: цветы, по краю — живая изгородь
        for (const bd of m.blds || []) {
          if (bd.dist !== 'rich' || !bd.rect) continue;
          const r = bd.rect;
          for (let x = r.x; x < r.x + r.w; x++) for (const y of [r.y - 1, r.y + r.h]) {
            if (!inb(x, y) || m.reserve[I(x, y)] || get(m, x, y) !== T.FLAGS || nearDoor(x, y)) continue;
            const edge = x === r.x || x === r.x + r.w - 1;
            set(m, x, y, edge && rng.chance(0.6) ? T.HEDGE : T.FLOWERS);
            if (TL[get(m, x, y)].walk || reachOK()) m.reserve[I(x, y)] = 3; else set(m, x, y, T.FLAGS);
          }
        }
        // фонари и скамьи
        for (let k = 0; k < 3; k++) { const c = cells[rng.int(0, Math.max(0, cells.length - 1))]; if (c && get(m, c[0], c[1]) === T.FLAGS) { set(m, c[0], c[1], T.COBBLE); if (!put(c[0], c[1], k ? T.BENCH : T.LAMPPOST)) set(m, c[0], c[1], T.FLAGS); } }
      } else if (b.dist === 'poor') {
        for (const [x, y] of cells) { set(m, x, y, rng.chance(0.82) ? T.MUD : rng.chance(0.5) ? T.RUBBLE : T.ROAD); m.spots.poor.push({ x, y }); }
        // хлам у стен, бочки под водосток, поленницы
        let n = Math.max(2, Math.round(cells.length / 18));
        rng.shuffle(cells);
        for (const [x, y] of cells) { if (n <= 0) break; if (!U.DIR4.some(([dx, dy]) => !TL[get(m, x + dx, y + dy)].walk && get(m, x + dx, y + dy) !== T.MUD)) continue; set(m, x, y, T.COBBLE); if (put(x, y, rng.pick([T.BARREL, T.CRATE, T.WOODPILE, T.SACK]))) n--; else set(m, x, y, T.MUD); }
        for (const p of m.spots.poor) if (rng.chance(0.08)) m.spots.beg.push(p);
      }
    }
    // нищие — у храма, у ворот и в бедном квартале
    for (const k of ['temple', 'chapel', 'tavern']) { const b = m.spots[k]; if (b && b.door) { const p = findWalkNear(m, b.door.x + 1, b.door.y + (b.door.y <= b.rect.y ? -1 : 1)); if (p) m.spots.beg.push(p); } }
    for (const g of m.spots.gate || []) m.spots.beg.push(g);
  }
  // стоянка бродячих торговцев: шатры, костёр, телега, сено
  function merchantCamp(m, rng, s, x0, y0, aw, ah) {
    for (let t = 0; t < 200; t++) {
      const sd = rng.int(0, 3);
      const x = sd === 0 ? x0 - rng.int(5, 9) : sd === 1 ? x0 + aw + rng.int(4, 8) : rng.int(x0, x0 + aw - 1);
      const y = sd === 2 ? y0 - rng.int(4, 6) : sd === 3 ? y0 + ah + rng.int(3, 5) : rng.int(y0 + 2, y0 + ah - 3);
      if (x < 4 || y < 3 || x > MW - 5 || y > MH - 4) continue;
      let good = true;
      for (let yy = y - 2; yy <= y + 2 && good; yy++) for (let xx = x - 3; xx <= x + 3; xx++) { const tt = get(m, xx, yy); if (m.reserve[I(xx, yy)] || !TL[tt].walk || TL[tt].water || TL[tt].link || tt === T.ROAD || tt === T.FIELD) { good = false; break; } }
      if (!good) continue;
      set(m, x, y, T.CAMPFIRE);
      set(m, x - 2, y - 1, T.TENT); set(m, x + 2, y - 1, T.TENT);
      set(m, x + 2, y + 1, T.CART); set(m, x - 2, y + 1, rng.chance(0.5) ? T.HAY : T.CRATE);
      for (let yy = y - 2; yy <= y + 2; yy++) for (let xx = x - 3; xx <= x + 3; xx++) m.reserve[I(xx, yy)] = 3;
      m.camps.push({ x, y });
      m.spots.merchants.push({ x: x + 1, y: y + 1, kind: ['general', 'junk', 'hunter', 'herbs', 'tools'][(U.hash(s.id, 'camp') >>> 0) % 5], idx: 9 });
      m.spots.merchants.push({ x: x - 1, y: y, kind: 'junk', idx: 10, night: 1 });
      return;
    }
  }

  // из чего и как построен дом: по краю, по достатку посёлка и по назначению
  function archOf(m, type, s, rng) {
    const b = m.biome, T0 = s.type, urban = T0 === 'capital' || T0 === 'town';
    const cold = ['tundra', 'ice', 'mountain'].includes(b), woody = ['forest', 'ancient', 'swamp', 'living'].includes(b), dry = ['desert', 'ash', 'volcanic'].includes(b);
    let mat, roof, tall = false, pitch = 0.46 + rng.next() * 0.12;
    if (['temple', 'chapel', 'palace', 'crypt', 'hall'].includes(type)) { mat = 'stone'; roof = type === 'palace' ? 'palace' : 'slate'; pitch = 0.66; tall = type === 'temple' || type === 'palace' || type === 'hall'; }
    else if (type === 'guard' || type === 'smithy') { mat = cold || rng.chance(0.5) ? 'field' : 'stone'; roof = 'slate'; pitch = 0.5; }
    else if (type === 'barn') { mat = 'log'; roof = rng.chance(0.5) ? 'moss' : 'thatch'; pitch = 0.62; }
    else if (type === 'tavern') { mat = woody || cold ? 'log' : 'timber'; roof = urban ? 'tiles' : 'shingle'; tall = true; pitch = 0.55; }
    else if (dry) { mat = 'daub'; roof = rng.chance(0.5) ? 'wood' : 'thatch'; pitch = 0.3; }
    else if (cold) { mat = rng.chance(0.6) ? 'log' : 'field'; roof = rng.chance(0.5) ? 'shingle' : 'slate'; pitch = 0.62; }
    else if (woody) { mat = rng.chance(0.7) ? 'log' : 'daub'; roof = rng.pick(['moss', 'shingle', 'thatch']); pitch = 0.58; }
    else if (urban) { mat = rng.pick(['timber', 'timber', 'brick', 'field', 'stone']); roof = rng.pick(['tiles', 'slate', 'shingle']); tall = type !== 'flea' && rng.chance(0.5); pitch = 0.52 + rng.next() * 0.16; }
    else { mat = rng.pick(['timber', 'daub', 'daub', 'log']); roof = rng.pick(['thatch', 'moss', 'thatch', 'shingle']); pitch = 0.55; }
    return { mat, roof, tall, pitch };
  }
  function buildBuilding(m, rng, type, bx, by, bw, bh, wallT, cx, cy, s, ds, dist) {
    const floorT = type === 'temple' || type === 'palace' || type === 'hall' || type === 'guard' || type === 'bath' || (type === 'manor' && T.STONEFLOOR != null) ? T.STONEFLOOR : T.FLOOR;
    const open = type === 'market' || type === 'flea';
    for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) {
      const edge = x === bx || y === by || x === bx + bw - 1 || y === by + bh - 1;
      if (open) set(m, x, y, T.COBBLE);
      else set(m, x, y, edge ? wallT : floorT);
    }
    const inside = [];
    // дверь — к центру
    let door;
    const midx = bx + (bw >> 1), midy = by + (bh >> 1);
    if (ds === 't') door = [midx, by];
    else if (ds === 'b') door = [midx, by + bh - 1];
    else if (ds === 'l') door = [bx, midy];
    else if (ds === 'r') door = [bx + bw - 1, midy];
    else door = [midx, by + bh - 1];
    if (!open) {
      set(m, door[0], door[1], T.DOOR);
      // окна — по всем стенам, не у самой двери и не в углах
      for (let x = bx + 1; x < bx + bw - 1; x++) for (const y of [by, by + bh - 1]) if ((x - bx) % 3 === 2 && Math.abs(x - door[0]) + Math.abs(y - door[1]) > 1 && get(m, x, y) === wallT && rng.chance(0.8)) set(m, x, y, T.WINDOW);
      for (let y = by + 1; y < by + bh - 1; y++) for (const x of [bx, bx + bw - 1]) if ((y - by) % 3 === 2 && Math.abs(x - door[0]) + Math.abs(y - door[1]) > 1 && get(m, x, y) === wallT && rng.chance(0.6)) set(m, x, y, T.WINDOW);
      // проход у двери снаружи
      const ox = door[0] + (door[0] === bx ? -1 : door[0] === bx + bw - 1 ? 1 : 0), oy = door[1] + (door[1] === by ? -1 : door[1] === by + bh - 1 ? 1 : 0);
      if (inb(ox, oy) && !TL[get(m, ox, oy)].walk) set(m, ox, oy, T.ROAD);
      if (inb(ox, oy)) drawRoadTo(m, ox, oy, cx, cy);
    }
    if (open) furnishOpen(m, rng, type, bx, by, bw, bh);
    else furnish(m, rng, type, bx, by, bw, bh, door, floorT, s, dist);
    for (let y = (open ? by : by + 1); y < (open ? by + bh : by + bh - 1); y++) for (let x = (open ? bx : bx + 1); x < (open ? bx + bw : bx + bw - 1); x++) if (TL[get(m, x, y)].walk) inside.push({ x, y });
    const res = Object.assign({ type, door: { x: door[0], y: door[1] }, in: inside.length ? inside : [{ x: door[0], y: door[1] }], rect: { x: bx, y: by, w: bw, h: bh } }, archOf(m, type, s, rng));
    if (dist) {
      res.dist = dist;
      // дом знати — камень и черепица, высокий; лачуга — мазанка под соломой, низкая
      if (type === 'manor' || (dist === 'rich' && type === 'home')) { res.mat = rng.pick(['stone', 'brick', 'stone']); res.roof = rng.pick(['slate', 'tiles']); res.tall = true; res.pitch = 0.62; }
      else if (dist === 'poor' && type === 'home') { res.mat = rng.pick(['daub', 'daub', 'log', 'timber']); res.roof = rng.pick(['thatch', 'thatch', 'moss']); res.tall = false; res.pitch = 0.42 + rng.next() * 0.1; }
    }
    if (!open) (m.blds = m.blds || []).push(res);
    return res;
  }

  // рынок и барахолка: ряды прилавков под навесами, между ними — проход
  function furnishOpen(m, rng, type, bx, by, bw, bh) {
    const kinds = type === 'flea' ? ['junk', 'junk', 'tools', 'junk'] : ['inn', 'bakery', 'fish', 'herbs', 'general', 'hunter', 'tools'];
    let k = rng.int(0, 10);
    for (const y of [by, by + bh - 1]) for (let x = bx + 1; x < bx + bw - 1; x += 2) {
      set(m, x, y, T.STALL);
      m.stalls[I(x, y)] = kinds[k++ % kinds.length];
    }
    // по краям — ящики и бочки с товаром
    for (const [x, y] of [[bx, by], [bx + bw - 1, by + bh - 1]]) set(m, x, y, rng.chance(0.5) ? T.CRATE : T.BARREL);
    if (type === 'flea') { const x = bx + bw - 1, y = by; set(m, x, y, T.CART); }
  }

  // мебель в доме: спинкой к стене, лицом к проходу; от двери — свободная дорожка
  function furnish(m, rng, type, bx, by, bw, bh, door, floorT, s, dist) {
    const ix0 = bx + 1, iy0 = by + 1, ix1 = bx + bw - 2, iy1 = by + bh - 2;
    const iw = ix1 - ix0 + 1, ih = iy1 - iy0 + 1;
    const ddx = door[0] === bx ? 1 : door[0] === bx + bw - 1 ? -1 : 0, ddy = door[1] === by ? 1 : door[1] === by + bh - 1 ? -1 : 0;
    const din = [door[0] + ddx, door[1] + ddy];
    const keep = new Set([I(din[0], din[1]), I(din[0] + ddx, din[1] + ddy)]);
    const inR = (x, y) => x >= ix0 && x <= ix1 && y >= iy0 && y <= iy1;
    const free = (x, y) => inR(x, y) && get(m, x, y) === floorT && !keep.has(I(x, y));
    const place = (x, y, t) => { if (!free(x, y)) return false; set(m, x, y, t); return true; };
    // дальняя от двери стена и боковые
    let far, sideA, sideB;
    if (ddy === 1) { far = []; for (let x = ix0; x <= ix1; x++) far.push([x, iy1]); sideA = [ix0, null]; sideB = [ix1, null]; }
    else if (ddy === -1) { far = []; for (let x = ix0; x <= ix1; x++) far.push([x, iy0]); sideA = [ix0, null]; sideB = [ix1, null]; }
    else if (ddx === 1) { far = []; for (let y = iy0; y <= iy1; y++) far.push([ix1, y]); sideA = [null, iy0]; sideB = [null, iy1]; }
    else { far = []; for (let y = iy0; y <= iy1; y++) far.push([ix0, y]); sideA = [null, iy0]; sideB = [null, iy1]; }
    const sideCells = (sd) => { const out = []; if (sd[0] != null) for (let y = iy0; y <= iy1; y++) out.push([sd[0], y]); else for (let x = ix0; x <= ix1; x++) out.push([x, sd[1]]); return out; };
    const midOf = (arr) => arr[(arr.length - 1) >> 1];
    const mx = ix0 + (iw >> 1), my = iy0 + (ih >> 1);
    const tableAt = (x, y, both) => { if (!place(x, y, T.TABLE)) return false; const ax = ddy ? [[-1, 0], [1, 0]] : [[0, -1], [0, 1]]; for (const [ax0, ay0] of both ? ax : ax.slice(0, 1)) { const xx = x + ax0, yy = y + ay0; if (free(xx, yy)) set(m, xx, yy, T.CHAIR); } return true; };
    const corners = [[ix0, iy0], [ix1, iy0], [ix0, iy1], [ix1, iy1]];
    // местные оси: a — от дальней стены к двери, b — вбок от середины
    const fcx = ddy ? mx : ddx === 1 ? ix1 : ix0, fcy = ddx ? my : ddy === 1 ? iy1 : iy0;
    const L = (a, b) => [fcx - ddx * a + (ddy ? b : 0), fcy - ddy * a + (ddx ? b : 0)];
    const DEP = ddy ? ih : iw, HW = Math.floor(((ddy ? iw : ih) - 1) / 2);
    if (type === 'home') {
      // кровати у дальней стены, в углах
      const fc = [far[0], far[far.length - 1]];
      place(fc[0][0], fc[0][1], T.BED);
      if (iw * ih > 6) place(fc[1][0], fc[1][1], T.BED);
      // очаг — посередине боковой стены
      const hs = rng.chance(0.5) ? sideA : sideB, hc = midOf(sideCells(hs));
      if (!place(hc[0], hc[1], T.HEARTH)) { const o = midOf(sideCells(hs === sideA ? sideB : sideA)); place(o[0], o[1], T.HEARTH); }
      // сундук — у кровати
      if (far.length > 3) { const c = far[1]; if (free(c[0], c[1])) addChest(m, c[0], c[1], [], rng, dist ? { home: 1, dist } : { home: 1 }); }
      else if (dist === 'poor') { const c = far[far.length > 1 ? 1 : 0]; if (free(c[0], c[1])) set(m, c[0], c[1], T.SACK); }
      // у знати — книжная полка и ковёр
      if (dist === 'rich') { const sa = sideCells(rng.chance(0.5) ? sideA : sideB); const c = sa[sa.length - 1]; if (c && free(c[0], c[1]) && Math.abs(c[0] - din[0]) + Math.abs(c[1] - din[1]) > 1) set(m, c[0], c[1], T.SHELF); }
      // стол со стулом посередине
      if (!tableAt(mx, my, iw * ih > 8)) for (const [x, y] of [[mx + 1, my], [mx - 1, my], [mx, my + 1], [mx, my - 1]]) if (tableAt(x, y, false)) break;
      // половик у очага и бочка в углу у двери
      for (const [x, y] of [[mx, my + (ddy || 1)], [mx + (ddx || 1), my]]) if (free(x, y)) { set(m, x, y, T.RUG); break; }
      for (const [x, y] of corners) if (free(x, y) && Math.abs(x - din[0]) + Math.abs(y - din[1]) > 1 && rng.chance(0.5)) { set(m, x, y, rng.chance(0.5) ? T.BARREL : T.CRATE); break; }
      // нужник за домом
      if (rng.chance(0.45)) for (const [ox, oy] of [[bx - 2, by], [bx + bw + 1, by], [bx - 2, by + bh - 1], [bx + bw + 1, by + bh - 1]]) { if (!inb(ox, oy)) continue; const tt = get(m, ox, oy); if (TL[tt].walk && !TL[tt].indoor && !m.reserve[I(ox, oy)] && ![T.ROAD, T.COBBLE, T.DOOR, T.GATE, T.BRIDGE, T.DOCK].includes(tt) && !TL[tt].water) { set(m, ox, oy, T.OUTHOUSE); m.reserve[I(ox, oy)] = 3; break; } }
    } else if (type === 'tavern' || type === 'pub') {
      // стойка вдоль дальней стены от угла, за ней — бочки; конец стойки открыт для хозяина
      const n = Math.min(type === 'pub' ? 3 : 4, far.length - 2);
      for (let k = 0; k < n; k++) {
        const [fx, fy] = far[k];
        const cx2 = fx - ddx, cy2 = fy - ddy;
        if (place(cx2, cy2, T.COUNTER)) m.stalls[I(cx2, cy2)] = 'inn';
        if (k < n - 1) place(fx, fy, T.BARREL);
      }
      // очаг — на противоположной боковой стене
      const sc = sideCells(sideB);
      const hc = midOf(sc); place(hc[0], hc[1], T.HEARTH);
      if (free(hc[0] - (sideB[0] != null ? 1 : 0), hc[1] - (sideB[1] != null ? 1 : 0))) set(m, hc[0] - (sideB[0] != null ? 1 : 0), hc[1] - (sideB[1] != null ? 1 : 0), T.RUG);
      // столы со стульями по залу, с проходами
      for (let y = iy0 + 1; y <= iy1 - 1; y += 2) for (let x = ix0 + 2; x <= ix1 - 2; x += 3) { if (Math.abs(x - din[0]) + Math.abs(y - din[1]) <= 1) continue; tableAt(x, y, true); }
      // постели для постояльцев — в дальнем углу
      if (type === 'tavern') { const c = far[far.length - 1]; place(c[0], c[1], T.BED); const c2 = far[far.length - 2]; if (c2) place(c2[0], c2[1], T.BED); }
      // скамьи у стены с дверью
      for (let x = ix0; x <= ix1; x += 2) for (const y of ddy ? [ddy === 1 ? iy0 : iy1] : []) if (free(x, y) && Math.abs(x - din[0]) > 1) set(m, x, y, T.BENCH);
    } else if (type === 'manor') {
      // усадьба: зал с очагом и столом, спальня у дальней стены, книги, ковры, сундук с добром
      const fc = [far[0], far[far.length - 1]];
      place(fc[0][0], fc[0][1], T.BED); place(fc[1][0], fc[1][1], T.BED);
      const mid = midOf(far); if (free(mid[0], mid[1])) addChest(m, mid[0], mid[1], [], rng, { home: 1, dist: 'rich', manor: 1 });
      const sa = sideCells(sideA), sb = sideCells(sideB);
      place(midOf(sa)[0], midOf(sa)[1], T.HEARTH);
      for (const [x, y] of sb) if ((x + y) % 2 === 0) place(x, y, T.SHELF);
      tableAt(mx, my, true); tableAt(mx + (ddy ? 2 : 0), my + (ddx ? 2 : 0), true);
      for (let a = 1; a < DEP; a++) { const c = L(a, 0); if (free(c[0], c[1])) set(m, c[0], c[1], T.RUG); }
      for (const [x, y] of corners) if (free(x, y) && Math.abs(x - din[0]) + Math.abs(y - din[1]) > 1) { set(m, x, y, T.STATUE); break; }
    } else if (type === 'bath') {
      // баня: купели в ряд, каменка, лавки, бочка с водой; у входа — банщик за стойкой
      const n = Math.max(1, Math.min(3, Math.floor((far.length - 1) / 2)));
      for (let k = 0; k < n; k++) { const c = far[1 + k * 2]; if (c) place(c[0], c[1], T.BATH); }
      const sa = sideCells(sideA), sb = sideCells(sideB);
      place(midOf(sa)[0], midOf(sa)[1], T.HEARTH);
      for (const [x, y] of sb) if (free(x, y) && (x + y) % 2 === 1) set(m, x, y, T.BENCH);
      place(far[0][0], far[0][1], T.BARREL);
      for (const [x, y] of [[din[0] + (ddy ? 2 : ddx), din[1] + (ddx ? 2 : ddy)], [din[0] - (ddy ? 2 : 0), din[1] - (ddx ? 2 : 0)]]) if (free(x, y)) { set(m, x, y, T.COUNTER); m.stalls[I(x, y)] = 'bath'; break; }
    } else if (type === 'temple') {
      const ac = L(0, 0);
      set(m, ac[0], ac[1], T.ALTAR);
      m.feat[I(ac[0], ac[1])] = { k: 'altar', god: D.gods[U.hash(E.G.W.seed, s.id, 'tg') % D.gods.length].id, temple: 1 };
      // колонны вдоль боковых стен, между ними — скамьи лицом к алтарю, посередине — ковёр
      for (let a = 1; a < DEP - 1; a += 2) for (const b of [-HW, HW]) { const c = L(a, b); place(c[0], c[1], T.PILLAR); }
      for (let a = 2; a < DEP - 1; a += 2) for (let b = -HW + 1; b <= HW - 1; b++) { if (b === 0) continue; const c = L(a, b); place(c[0], c[1], T.BENCH); }
      for (let a = 1; a < DEP; a++) { const c = L(a, 0); if (free(c[0], c[1])) set(m, c[0], c[1], T.RUG); }
    } else if (type === 'library') {
      for (const sd of [sideA, sideB]) for (const [x, y] of sideCells(sd)) if ((x + y) % 2 === 0) place(x, y, T.SHELF);
      for (const [x, y] of far) if ((x + y) % 2 === 1) place(x, y, T.SHELF);
      tableAt(mx, my, true);
      if (free(mx, my + 1)) set(m, mx, my + 1, T.RUG);
    } else if (type === 'smithy') {
      // горн у дальней стены, перед ним — наковальня; верстак и стойка с оружием по бокам
      const fc = L(0, 0);
      set(m, fc[0], fc[1], T.HEARTH);
      const an = L(1, 0); place(an[0], an[1], T.ANVIL);
      const br = L(1, 1); place(br[0], br[1], T.BARREL);
      const sa = sideCells(sideA), sb = sideCells(sideB);
      place(midOf(sa)[0], midOf(sa)[1], T.WORKBENCH);
      place(midOf(sb)[0], midOf(sb)[1], T.RACK);
      for (const [x, y] of corners) if (free(x, y) && Math.abs(x - din[0]) + Math.abs(y - din[1]) > 1) { set(m, x, y, T.CRATE); break; }
    } else if (type === 'alch') {
      const fc = midOf(far); place(fc[0], fc[1], T.ALCHTABLE);
      place(far[0][0], far[0][1], T.SHELF); place(far[far.length - 1][0], far[far.length - 1][1], T.SHELF);
      const sa = sideCells(sideA); place(midOf(sa)[0], midOf(sa)[1], T.BARREL);
      const sb = sideCells(sideB); place(midOf(sb)[0], midOf(sb)[1], T.CRATE);
      if (free(mx, my)) set(m, mx, my, T.RUG);
    } else if (type === 'guard') {
      for (const [x, y] of far) if ((x + y) % 2 === 0) place(x, y, T.BED);
      tableAt(mx, my, true);
      const sa = sideCells(sideA); place(midOf(sa)[0], midOf(sa)[1], T.RACK);
      const sb = sideCells(sideB), cb = sb[0]; if (free(cb[0], cb[1])) addChest(m, cb[0], cb[1], [], rng, { guard: 1 });
    } else if (type === 'workshop') {
      const sa = sideCells(sideA), sb = sideCells(sideB);
      place(midOf(far)[0], midOf(far)[1], T.WORKBENCH);
      place(midOf(sa)[0], midOf(sa)[1], T.WORKBENCH);
      place(midOf(sb)[0], midOf(sb)[1], T.RACK);
      place(far[0][0], far[0][1], T.CRATE); place(far[far.length - 1][0], far[far.length - 1][1], T.BARREL);
      // прилавок у входа: здесь продают инструменты
      for (const [x, y] of [[din[0] + (ddy ? 2 : ddx), din[1] + (ddx ? 2 : ddy)], [din[0] - (ddy ? 2 : 0), din[1] - (ddx ? 2 : 0)]]) if (free(x, y)) { set(m, x, y, T.COUNTER); m.stalls[I(x, y)] = 'tools'; break; }
    } else if (type === 'hall') {
      // ратуша и цеховая палата: длинный стол совета, кресло старшины у дальней стены, шкафы с грамотами, сундук казны
      const tc = L(0, 0);
      set(m, tc[0], tc[1], T.CHAIR);
      for (let a = 2; a < DEP - 1; a++) { const c = L(a, 0); if (free(c[0], c[1])) { set(m, c[0], c[1], T.TABLE); for (const b of [-1, 1]) { const q = L(a, b); if (free(q[0], q[1])) set(m, q[0], q[1], T.CHAIR); } } }
      for (const [x, y] of sideCells(sideA)) if ((x + y) % 2 === 0) place(x, y, T.SHELF);
      for (const [x, y] of sideCells(sideB)) if ((x + y) % 3 === 0) place(x, y, T.SHELF);
      const c0 = L(0, -HW); if (free(c0[0], c0[1])) addChest(m, c0[0], c0[1], [{ b: 'gold', q: 60 }], rng, { treasury: 1 });
    } else if (type === 'palace') {
      const tc = L(0, 0);
      set(m, tc[0], tc[1], T.THRONE);
      m.feat[I(tc[0], tc[1])] = { k: 'throne', sett: s.id };
      for (let a = 1; a < DEP - 1; a += 2) for (const b of [-HW + 1, HW - 1]) { const c = L(a, b); place(c[0], c[1], T.PILLAR); }
      for (let a = 1; a < DEP; a++) { const c = L(a, 0); if (free(c[0], c[1])) set(m, c[0], c[1], T.RUG); }
      const c0 = L(0, -HW); if (free(c0[0], c0[1])) addChest(m, c0[0], c0[1], [{ b: 'gold', q: 300 }], rng, { treasury: 1 });
      const c1 = L(0, HW); if (free(c1[0], c1[1])) addChest(m, c1[0], c1[1], [], rng, { treasury: 1 });
      for (const b of [-HW, HW]) { const c = L(Math.floor(DEP / 2), b); place(c[0], c[1], T.TABLE); }
    }
    else if (type === 'chapel' || type === 'crypt') {
      const ac = L(0, 0);
      if (type === 'chapel') { set(m, ac[0], ac[1], T.ALTAR); m.feat[I(ac[0], ac[1])] = { k: 'altar', god: D.gods[U.hash(E.G.W.seed, s.id, 'tg') % D.gods.length].id, temple: 1 }; }
      else set(m, ac[0], ac[1], T.ALTAR);
      if (type === 'chapel') for (let a = 2; a < DEP - 1; a += 2) for (let b = -HW; b <= HW; b++) { if (b === 0) continue; const c = L(a, b); place(c[0], c[1], T.BENCH); }
      else { for (const b of [-HW, HW]) for (let a = 0; a < DEP; a++) { const c = L(a, b); if (free(c[0], c[1])) set(m, c[0], c[1], T.BONES); } const ch = L(0, HW); if (free(ch[0], ch[1])) addChest(m, ch[0], ch[1], [], rng, {}); }
      for (let a = 1; a < DEP; a++) { const c = L(a, 0); if (free(c[0], c[1])) set(m, c[0], c[1], type === 'chapel' ? T.RUG : T.BONES); }
    } else if (type === 'bakery') {
      const oc = L(0, 0); place(oc[0], oc[1], T.OVEN);
      const sa = sideCells(sideA), sb = sideCells(sideB);
      place(midOf(sa)[0], midOf(sa)[1], T.SACK); place(far[0][0], far[0][1], T.SACK);
      place(midOf(sb)[0], midOf(sb)[1], T.TABLE); place(far[far.length - 1][0], far[far.length - 1][1], T.BARREL);
      for (const [x, y] of [[din[0] + (ddy ? 2 : ddx), din[1] + (ddx ? 2 : ddy)], [din[0] - (ddy ? 2 : 0), din[1] - (ddx ? 2 : 0)]]) if (free(x, y)) { set(m, x, y, T.COUNTER); m.stalls[I(x, y)] = 'bakery'; break; }
    } else if (type === 'brewery') {
      for (const b of [-HW, HW]) { const c = L(0, b); place(c[0], c[1], T.VAT); }
      const c0 = L(0, 0); place(c0[0], c0[1], T.HEARTH);
      for (const [x, y] of sideCells(sideA)) if ((x + y) % 2 === 0) place(x, y, T.BARREL);
      for (const [x, y] of sideCells(sideB)) if ((x + y) % 2 === 1) place(x, y, T.SACK);
      for (const [x, y] of [[din[0] + (ddy ? 2 : ddx), din[1] + (ddx ? 2 : ddy)], [din[0] - (ddy ? 2 : 0), din[1] - (ddx ? 2 : 0)]]) if (free(x, y)) { set(m, x, y, T.COUNTER); m.stalls[I(x, y)] = 'inn'; break; }
    } else if (type === 'tannery') {
      for (const b of [-HW, HW]) { const c = L(0, b); place(c[0], c[1], T.VAT); }
      const sa = sideCells(sideA), sb = sideCells(sideB);
      place(midOf(sa)[0], midOf(sa)[1], T.RACK); place(midOf(sb)[0], midOf(sb)[1], T.WORKBENCH);
      const c0 = L(0, 0); place(c0[0], c0[1], T.CRATE);
      for (const [x, y] of [[din[0] + (ddy ? 2 : ddx), din[1] + (ddx ? 2 : ddy)], [din[0] - (ddy ? 2 : 0), din[1] - (ddx ? 2 : 0)]]) if (free(x, y)) { set(m, x, y, T.COUNTER); m.stalls[I(x, y)] = 'hunter'; break; }
    } else if (type === 'barn') {
      for (const [x, y] of far) if ((x + y) % 2 === 0) place(x, y, T.HAY);
      const sa = sideCells(sideA), sb = sideCells(sideB);
      place(midOf(sa)[0], midOf(sa)[1], T.TROUGH); place(midOf(sb)[0], midOf(sb)[1], T.CART);
      for (const [x, y] of corners) if (free(x, y) && Math.abs(x - din[0]) + Math.abs(y - din[1]) > 1) { set(m, x, y, T.SACK); break; }
    } else if (type === 'herbal') {
      const fc = midOf(far); place(fc[0], fc[1], T.ALCHTABLE);
      place(far[0][0], far[0][1], T.SHELF); place(far[far.length - 1][0], far[far.length - 1][1], T.SACK);
      for (const [x, y] of [[din[0] + (ddy ? 1 : ddx), din[1] + (ddx ? 1 : ddy)], [din[0] - (ddy ? 1 : 0), din[1] - (ddx ? 1 : 0)]]) if (free(x, y) && !keep.has(I(x, y))) { set(m, x, y, T.COUNTER); m.stalls[I(x, y)] = 'herbs'; break; }
    }
    fixRoom(m, ix0, iy0, ix1, iy1, din, floorT);
  }
  // сгоревший дом: обвалившиеся стены, пепел, кости; брошенный — дверь заколочена
  function ruinHouse(m, rng, b, burnt) {
    const r = b.rect;
    const k = m.spots.home.indexOf(b); if (k >= 0) m.spots.home.splice(k, 1);
    for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) delete m.chests[I(x, y)];
    if (!burnt) { set(m, b.door.x, b.door.y, T.BOARDED); b.type = 'abandoned'; b.boarded = 1; return; }
    b.type = 'ruin'; b.burnt = 1; b.mat = 'burnt';
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      const edge = x === r.x || y === r.y || x === r.x + r.w - 1 || y === r.y + r.h - 1, t = get(m, x, y);
      if (edge) { if (t === T.DOOR || rng.chance(0.4)) set(m, x, y, T.RUBBLE); }
      else set(m, x, y, rng.chance(0.18) ? T.RUBBLE : rng.chance(0.06) ? T.BONES : T.ASH);
    }
  }
  // частокол по краю села, ворота — там, где выходят улицы и дороги
  function palisade(m, rng, x0, y0, aw, ah, cx, cy) {
    const gates = new Set([I(cx, y0), I(cx, y0 + ah - 1), I(x0, cy), I(x0 + aw - 1, cy)]);
    m.spots.gate = [];
    const put = (x, y) => {
      if (!inb(x, y) || m.reserve[I(x, y)] === 2) return;
      const t = get(m, x, y);
      if (TL[t].water || !TL[t].walk || TL[t].link) return;
      if (gates.has(I(x, y)) || t === T.ROAD || t === T.COBBLE || t === T.BRIDGE) { set(m, x, y, T.GATE); m.spots.gate.push({ x, y }); m.reserve[I(x, y)] = 1; return; }
      set(m, x, y, T.PALISADE); m.reserve[I(x, y)] = 3;
    };
    for (let x = x0; x < x0 + aw; x++) { put(x, y0); put(x, y0 + ah - 1); }
    for (let y = y0 + 1; y < y0 + ah - 1; y++) { put(x0, y); put(x0 + aw - 1, y); }
  }
  // мрачные приметы средневековья: колокольни, виселица, позорный столб, клетка у дороги, черепа на кольях,
  // знамёна у ворот, придорожные знаки, корыта, углежоги, мельницы, сторожевые вышки
  function medieval(m, rng, s, o) {
    const T0 = s.type;
    const doors = (m.blds || []).filter((b) => !b.boarded).map((b) => I(b.door.x, b.door.y));
    const reachOK = () => {
      const seen = new Uint8Array(MW * MH), q = [I(o.cx, o.cy)]; seen[q[0]] = 1;
      for (let h = 0; h < q.length; h++) { const i = q[h], x = i % MW, y = (i / MW) | 0; for (const [dx, dy] of U.DIR4) { const xx = x + dx, yy = y + dy; if (!inb(xx, yy)) continue; const j = I(xx, yy); if (seen[j]) continue; const t = TL[m.tiles[j]]; if (t.walk || t.link) { seen[j] = 1; q.push(j); } } }
      return doors.every((d) => seen[d]);
    };
    const groundOk = (x, y, sq) => inb(x, y) && (!m.reserve[I(x, y)] || (sq && m.reserve[I(x, y)] === 1)) && TL[get(m, x, y)].walk && !TL[get(m, x, y)].water && !TL[get(m, x, y)].link && ![T.ROAD, T.DOOR, T.GATE, T.BRIDGE, T.DOCK, T.FIELD, T.WELL].includes(get(m, x, y));
    const place = (x, y, t, sq) => { if (!groundOk(x, y, sq)) return false; const old = get(m, x, y); set(m, x, y, t); if (!reachOK()) { set(m, x, y, old); return false; } m.reserve[I(x, y)] = 3; return true; };
    const area = (x, y, r) => { for (let yy = y - r; yy <= y + r; yy++) for (let xx = x - r; xx <= x + r; xx++) if (!groundOk(xx, yy)) return false; return true; };
    // колокольни у часовни и храма — на углу, дальнем от двери
    for (const b of m.blds || []) {
      if (b.type !== 'chapel' && b.type !== 'temple') continue;
      const r = b.rect, cs = [[r.x - 1, r.y - 1], [r.x + r.w, r.y - 1], [r.x - 1, r.y + r.h], [r.x + r.w, r.y + r.h]];
      cs.sort((a, c) => Math.hypot(c[0] - b.door.x, c[1] - b.door.y) - Math.hypot(a[0] - b.door.x, a[1] - b.door.y));
      for (const [x, y] of cs) if (place(x, y, T.BELFRY)) break;
    }
    // на площади: позорный столб; в городе — ещё и виселица; у колодца — корыто
    const sq = m.spots.square || [];
    const corners = sq.filter((p) => p.x !== o.cx && p.y !== o.cy).sort((a, b) => Math.hypot(b.x - o.cx, b.y - o.cy) - Math.hypot(a.x - o.cx, a.y - o.cy));
    if (T0 !== 'farm') for (const p of corners) if (place(p.x, p.y, T.PILLORY, true)) break;
    if (o.urban) for (const p of corners.slice().reverse()) if (place(p.x, p.y, T.GALLOWS, true)) break;
    for (const [x, y] of [[o.cx + 3, o.cy - 1], [o.cx + 2, o.cy - 2], [o.cx + 1, o.cy - 1]]) if (place(x, y, T.TROUGH, true)) break;
    // у ворот снаружи: в городе — знамёна и клетка на столбе у дороги, в опасных краях — черепа на кольях
    let pikes = 0;
    for (const g of m.spots.gate || []) {
      const out = g.out || [g.x === o.x0 ? -1 : g.x === o.x0 + o.aw - 1 ? 1 : 0, g.y === o.y0 ? -1 : g.y === o.y0 + o.ah - 1 ? 1 : 0];
      if (!out[0] && !out[1]) continue;
      const side = [out[1], out[0]];
      if (s.b.walls) for (const sd of [-1, 1]) place(g.x + out[0] + side[0] * sd, g.y + out[1] + side[1] * sd, T.BANNER);
      if (o.urban && rng.chance(0.5)) for (let k = 3; k <= 5; k++) if (place(g.x + out[0] * k + side[0] * 2, g.y + out[1] * k + side[1] * 2, T.GIBBET)) break;
      if ((o.danger >= 2 || (o.rural && rng.chance(0.2))) && (pikes = (pikes || 0) + 1) <= 2) place(g.x + out[0] * 2 + side[0] * 2, g.y + out[1] * 2 + side[1] * 2, T.PIKE);
    }
    // придорожные знаки — у дорог за околицей
    let crosses = 0;
    for (let k = 0; k < 400 && crosses < 2; k++) {
      const x = rng.int(2, MW - 3), y = rng.int(2, MH - 3);
      if (get(m, x, y) !== T.ROAD) continue;
      if (x > o.x0 - 3 && x < o.x0 + o.aw + 3 && y > o.y0 - 3 && y < o.y0 + o.ah + 3) continue;
      for (const [dx, dy] of U.DIR4) if (place(x + dx, y + dy, T.WAYCROSS)) { crosses++; break; }
    }
    // за околицей: мельница у полей, сторожевая вышка, в лесных краях — углежогная яма
    const outside = (r, minD, maxD, tries) => { for (let k = 0; k < (tries || 300); k++) { const sd = rng.int(0, 3), d = rng.int(minD, maxD); const x = sd === 0 ? o.x0 - d : sd === 1 ? o.x0 + o.aw - 1 + d : rng.int(o.x0, o.x0 + o.aw - 1); const y = sd === 2 ? o.y0 - d : sd === 3 ? o.y0 + o.ah - 1 + d : rng.int(o.y0, o.y0 + o.ah - 1); if (area(x, y, r)) return { x, y }; } return null; };
    if ((o.rural || T0 === 'farm') && s.b.fields) { const p = outside(1, 3, 9); if (p && place(p.x, p.y, T.WINDMILL)) for (let yy = p.y - 1; yy <= p.y + 1; yy++) for (let xx = p.x - 1; xx <= p.x + 1; xx++) m.reserve[I(xx, yy)] = 3; }
    if (T0 !== 'farm' && T0 !== 'vanish') { const n = o.urban ? 2 : o.danger >= 1 ? 1 : rng.chance(0.5) ? 1 : 0; for (let k = 0; k < n; k++) { const p = outside(0, 1, 3); if (p) place(p.x, p.y, T.WATCHTOWER); } }
    if (['forest', 'ancient', 'swamp', 'tundra'].includes(m.biome) && o.rural) { const p = outside(1, 4, 10); if (p) place(p.x, p.y, T.KILN); }
  }
  // в комнате всё должно быть доступно: от двери можно дойти до любой свободной клетки и встать рядом с любой вещью
  function fixRoom(m, ix0, iy0, ix1, iy1, din, floorT) {
    const inR = (x, y) => x >= ix0 && x <= ix1 && y >= iy0 && y <= iy1;
    for (let pass = 0; pass < 12; pass++) {
      const reach = new Set([I(din[0], din[1])]), q = [din];
      if (!TL[get(m, din[0], din[1])].walk) set(m, din[0], din[1], floorT);
      while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of U.DIR4) { const xx = x + dx, yy = y + dy; if (!inR(xx, yy) || reach.has(I(xx, yy)) || !TL[get(m, xx, yy)].walk) continue; reach.add(I(xx, yy)); q.push([xx, yy]); } }
      // вещь, к которой не подойти, или клетка, до которой не дойти — убрать то, что загораживает
      let fixed = false;
      for (let y = iy0; y <= iy1 && !fixed; y++) for (let x = ix0; x <= ix1 && !fixed; x++) {
        const t = get(m, x, y), walk = TL[t].walk;
        const touch = U.DIR4.some(([dx, dy]) => reach.has(I(x + dx, y + dy)));
        if (walk && !reach.has(I(x, y))) {
          // ищем загораживающую вещь рядом, которая сама соседствует с доступным
          for (const [dx, dy] of U.DIR4) { const xx = x + dx, yy = y + dy; if (!inR(xx, yy)) continue; const t2 = get(m, xx, yy); if (!TL[t2].walk && U.DIR4.some(([ex, ey]) => reach.has(I(xx + ex, yy + ey)))) { set(m, xx, yy, floorT); delete m.chests[I(xx, yy)]; fixed = true; break; } }
        } else if (!walk && !touch && t !== T.SHELF) { set(m, x, y, floorT); delete m.chests[I(x, y)]; fixed = true; }
      }
      if (!fixed) return;
    }
  }
  function drawRoadTo(m, x, y, cx, cy) {
    // короткая тропинка к ближайшей улице
    for (let k = 0; k < 12; k++) {
      const t = get(m, x, y);
      if (t === T.COBBLE || t === T.ROAD) return;
      if (!TL[t].walk) return;
      if (t !== T.DOOR) set(m, x, y, T.ROAD);
      if (Math.abs(cx - x) > Math.abs(cy - y)) x += Math.sign(cx - x); else y += Math.sign(cy - y);
      if (m.reserve && m.reserve[I(x, y)] === 2) return;
    }
  }

  // ---------- подземелья ----------
  function buildDungeon(W, rid, lvl, kind, key) {
    const g = W.regions[rid];
    const m = newMap(key, 'dun');
    m.region = g; m.rid = rid;
    m.outdoor = false; m.dark = true; m.depth = lvl;
    const rng = U.rng(W.seed, 'dun', rid, lvl, kind);
    let type = kind === 'm' ? 'mine' : (g.dun ? g.dun.type : 'cave');
    const maxD = kind === 'm' ? 2 : (g.dun ? g.dun.depth : 2);
    if (type === 'abyss' && lvl >= 10) m.abyss = 1;
    m.dtype = type;
    m.biome = 'dungeon';
    const pal = {
      cave: [T.ROCKFLOOR, T.CAVEWALL], mine: [T.ROCKFLOOR, T.CAVEWALL], mine_old: [T.ROCKFLOOR, T.CAVEWALL], sunken: [T.ROCKFLOOR, T.CAVEWALL], ice: [T.ICE, T.ICEROCK], lava: [T.ASH, T.BASALT],
      roots: [T.ROOTS, T.CAVEWALL], flesh: [T.FLESH, T.FLESHWALL], abyss: [T.ROCKFLOOR, T.CAVEWALL], crypt: [T.STONEFLOOR, T.WALL], barrow: [T.STONEFLOOR, T.CAVEWALL],
      tomb: [T.STONEFLOOR, T.WALL], ruins: [T.STONEFLOOR, T.WALL], flooded: [T.STONEFLOOR, T.WALL],
    }[type] || [T.ROCKFLOOR, T.CAVEWALL];
    const [FL, WL] = pal;
    const rooms = ['crypt', 'tomb', 'ruins', 'flooded', 'barrow'].includes(type);
    m.tiles.fill(WL);
    let up, down;
    if (rooms) {
      const rs = [];
      for (let a = 0; a < 200 && rs.length < 12; a++) {
        const w = rng.int(5, 12), h = rng.int(4, 7), x = rng.int(1, MW - w - 2), y = rng.int(1, MH - h - 2);
        if (rs.some((r) => x < r.x + r.w + 2 && x + w + 2 > r.x && y < r.y + r.h + 2 && y + h + 2 > r.y)) continue;
        rs.push({ x, y, w, h });
      }
      for (const r of rs) clearArea(m, r.x, r.y, r.w, r.h, FL);
      for (let i = 1; i < rs.length; i++) {
        const a = rs[i - 1], b = rs[i];
        let x = a.x + (a.w >> 1), y = a.y + (a.h >> 1);
        const tx = b.x + (b.w >> 1), ty = b.y + (b.h >> 1);
        while (x !== tx) { set(m, x, y, FL); x += Math.sign(tx - x); }
        while (y !== ty) { set(m, x, y, FL); y += Math.sign(ty - y); }
      }
      for (const r of rs) {
        if (type === 'crypt' || type === 'tomb' || type === 'barrow') for (let k = 0; k < 2; k++) { const x = r.x + rng.int(0, r.w - 1), y = r.y + rng.int(0, r.h - 1); if (get(m, x, y) === FL) { set(m, x, y, rng.chance(0.6) ? T.GRAVE : T.BONES); if (get(m, x, y) === T.GRAVE) m.feat[I(x, y)] = { k: 'grave', text: rng.chance(0.3) ? rng.pick(E.N.male) + '. Король этих мест.' : 'Буквы стёрты.' }; } }
        if (type === 'flooded') for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (rng.chance(0.4)) set(m, x, y, T.SHALLOW);
        if (rng.chance(0.25)) set(m, r.x, r.y, T.PILLAR);
      }
      up = { x: rs[0].x + 1, y: rs[0].y + 1 };
      const last = rs[rs.length - 1];
      down = { x: last.x + last.w - 2, y: last.y + last.h - 2 };
      m.rooms = rs;
    } else {
      // клеточный автомат
      const a = new Uint8Array(MW * MH);
      for (let i = 0; i < a.length; i++) a[i] = rng.chance(type === 'abyss' && lvl > 15 ? 0.4 : 0.45) ? 1 : 0;
      for (let it = 0; it < 4; it++) {
        const b = new Uint8Array(MW * MH);
        for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
          if (x === 0 || y === 0 || x === MW - 1 || y === MH - 1) { b[I(x, y)] = 1; continue; }
          let c = 0;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) c += a[I(x + dx, y + dy)];
          b[I(x, y)] = c >= 5 ? 1 : 0;
        }
        a.set(b);
      }
      for (let i = 0; i < a.length; i++) m.tiles[i] = a[i] ? WL : FL;
      // оставить крупнейшую область
      const lab = new Int32Array(MW * MH).fill(-1);
      let best = -1, bestN = 0, lid = 0;
      for (let i = 0; i < a.length; i++) {
        if (a[i] || lab[i] >= 0) continue;
        const q = [i]; lab[i] = lid; let n = 0;
        for (let h = 0; h < q.length; h++) { const j = q[h]; n++; const x = j % MW, y = (j / MW) | 0; for (const [dx, dy] of U.DIR4) { const xx = x + dx, yy = y + dy; if (!inb(xx, yy)) continue; const k = I(xx, yy); if (!a[k] && lab[k] < 0) { lab[k] = lid; q.push(k); } } }
        if (n > bestN) { bestN = n; best = lid; }
        lid++;
      }
      for (let i = 0; i < a.length; i++) if (!a[i] && lab[i] !== best) m.tiles[i] = WL;
      if (bestN < 300) { clearArea(m, 4, 4, MW - 8, MH - 8, FL); }
      const cells = [];
      for (let i = 0; i < a.length; i++) if (m.tiles[i] === FL) cells.push(i);
      // самые удалённые точки
      const c0 = cells[rng.int(0, cells.length - 1)];
      const far = (from) => { const dist = bfsDist(m, from % MW, (from / MW) | 0); let bi = from, bd = 0; for (const c of cells) if (dist[c] > bd && dist[c] < 1e8) { bd = dist[c]; bi = c; } return bi; };
      const ui = far(c0), di = far(ui);
      up = { x: ui % MW, y: (ui / MW) | 0 };
      down = { x: di % MW, y: (di / MW) | 0 };
      // декор
      for (const c of cells) {
        const h = rng.next();
        if (type === 'sunken' && h < 0.15) m.tiles[c] = T.SHALLOW;
        else if (type === 'lava' && h < 0.06) m.tiles[c] = T.LAVA;
        else if (type === 'ice' && h < 0.05) m.tiles[c] = T.SNOW;
        else if ((type === 'mine' || type === 'mine_old') && h < 0.02) m.tiles[c] = T.RUBBLE;
        else if (type === 'abyss' && lvl >= 10 && h < 0.04) m.tiles[c] = T.VOIDFLOOR;
        else if (h < 0.015) m.tiles[c] = T.BONES;
        else if (type === 'cave' && h < 0.025) m.tiles[c] = T.MUSHROOM;
      }
      if (type === 'mine' || type === 'mine_old' || type === 'cave') {
        for (let i = 0; i < 30; i++) { const c = rng.pick(cells); const x = c % MW, y = (c / MW) | 0; for (const [dx, dy] of U.DIR4) if (get(m, x + dx, y + dy) === WL && rng.chance(0.5)) { set(m, x + dx, y + dy, T.ORE); break; } }
        for (let i = 0; i < (type === 'cave' ? 4 : 0); i++) { const c = rng.pick(cells); const x = c % MW, y = (c / MW) | 0; for (const [dx, dy] of U.DIR4) if (get(m, x + dx, y + dy) === WL) { set(m, x + dx, y + dy, T.CRYSTAL); break; } }
      }
      if (type === 'abyss' && lvl >= 15) m.tint = 'abyss';
      // скрытые трещины в стене
      if (rng.chance(0.3)) { for (let i = 0; i < 200; i++) { const c = rng.pick(cells); const x = c % MW, y = (c / MW) | 0; const [dx, dy] = rng.pick(U.DIR4); if (get(m, x + dx, y + dy) === WL && WL === T.CAVEWALL) { set(m, x + dx, y + dy, T.CRACKWALL); break; } } }
    }
    set(m, up.x, up.y, T.UP);
    m.feat[I(up.x, up.y)] = { k: 'link', to: lvl === 1 ? 'up' : (kind + ':' + rid + ':' + (lvl - 1)), down: 1, name: lvl === 1 ? 'выход наверх' : 'подъём' };
    m.entry = up;
    if (lvl < maxD) { set(m, down.x, down.y, T.DOWN); m.feat[I(down.x, down.y)] = { k: 'link', to: kind + ':' + rid + ':' + (lvl + 1), name: 'спуск глубже' }; m.downAt = down; }
    m.bossSpot = down;
    // сундуки и уникальные предметы
    const uq = kind === 'd' ? (W.uqDun[rid] || []).filter((_, i) => i % maxD === lvl - 1) : [];
    const nChest = rng.int(1, 3) + Math.ceil(uq.length / 2);
    const chestKeys = [];
    for (let k = 0; k < nChest; k++) {
      const p = freeCell(m, rng, FL);
      if (!p) break;
      const c = addChest(m, p.x, p.y, [], rng);
      if (rng.chance(0.06)) c.mimic = 1;
      chestKeys.push(I(p.x, p.y));
    }
    uq.forEach((u, i) => { if (chestKeys.length) m.chests[chestKeys[i % chestKeys.length]].items.push({ uq: u }); });
    for (const ck of chestKeys) { const c = m.chests[ck]; if (rng.chance(0.7)) c.items.push({ b: 'gold', q: rng.int(5, 30) * lvl }); if (rng.chance(0.5)) c.items.push({ b: rng.pick(['p_heal', 'p_spirit', 'torch', 'rusk', 'p_antidote', 'book', 'h_mandrake', 'crystal', 'iron_ore']) }); }
    // боссы
    for (const bi of W.bossByRegion[rid] || []) {
      const b = W.bosses[bi];
      if (b.where === 'dun' && (b.depth === lvl || (lvl === maxD && b.depth > maxD)) && kind === 'd') m.lairs.push({ b: bi, x: down.x, y: down.y });
    }
    m.spawn = { biome: 'dungeon', danger: g.danger + lvl * 2 + (type === 'abyss' ? lvl * 2 : 0), dtype: type, abyss: m.abyss };
    if (type === 'flesh') m.spawn.biome = 'flesh';
    return m;
  }
  function freeCell(m, rng, FL) {
    for (let i = 0; i < 500; i++) { const x = rng.int(1, MW - 2), y = rng.int(1, MH - 2); if (get(m, x, y) === FL && !m.feat[I(x, y)]) return { x, y }; }
    return null;
  }
  function bfsDist(m, sx, sy) {
    const d = new Int32Array(MW * MH).fill(1e9);
    const q = [I(sx, sy)];
    d[q[0]] = 0;
    for (let h = 0; h < q.length; h++) {
      const i = q[h], x = i % MW, y = (i / MW) | 0;
      for (const [dx, dy] of U.DIR4) { const xx = x + dx, yy = y + dy; if (!inb(xx, yy)) continue; const j = I(xx, yy); if (d[j] < 1e9 || !TL[m.tiles[j]].walk) continue; d[j] = d[i] + 1; q.push(j); }
    }
    return d;
  }
  MG.bfsDist = bfsDist;

  // ---------- измерения ----------
  function buildDim(W, name, gx, gy, key) {
    const m = newMap(key, 'dim');
    m.dimName = name; m.dim = 1;
    const dd = D.dims[name];
    m.biome = dd.biome;
    m.dark = !!dd.dark;
    m.outdoor = !dd.dark;
    m.dimGrid = dd.size;
    m.gx = gx; m.gy = gy;
    const rng = U.rng(W.seed, 'dim', name, gx, gy);
    const center = gx === (dd.size >> 1) && gy === (dd.size >> 1);
    const s = W.seed + name.length * 97;
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const wx = gx * MW + x, wy = gy * MH + y;
      const n = U.fbm(s, wx / 10, wy / 10, 3), n2 = U.noise(s + 1, wx / 4, wy / 4), h = U.h2(s + 2, wx, wy) / 4294967296;
      let t;
      switch (name) {
        case 'dream': t = n > 0.66 ? T.DREAMWALL : n < 0.22 ? T.WATER : h < 0.03 ? T.FLOWERS : h < 0.05 ? T.STATUE : T.DREAMFLOOR; break;
        case 'spirit': t = n > 0.7 ? T.MIST : n < 0.2 ? T.WATER : h < 0.02 ? T.GRAVE : T.SPIRITFLOOR; break;
        case 'time': t = n > 0.68 && n2 > 0.4 ? T.CLOCKWALL : h < 0.02 ? T.PILLAR : T.TIMEFLOOR; break;
        case 'void': t = n > 0.72 ? T.VOID : h < 0.01 ? T.CRYSTAL : T.VOIDFLOOR; break;
        case 'moon': t = n > 0.7 ? T.BOULDER : n2 > 0.75 ? T.CRATER : T.MOONDUST; break;
        case 'flesh': t = n > 0.6 ? T.FLESHWALL : h < 0.03 ? T.BONES : T.FLESH; break;
        case 'depths': t = n > 0.58 ? T.CAVEWALL : h < 0.02 ? T.ORE : T.ROCKFLOOR; break;
        default: t = T.ROCKFLOOR;
      }
      if (x === 0 || y === 0 || x === MW - 1 || y === MH - 1) {
        // края измерения закрыты, если дальше нет клеток
        const ex = x === 0 ? gx - 1 : x === MW - 1 ? gx + 1 : gx, ey = y === 0 ? gy - 1 : y === MH - 1 ? gy + 1 : gy;
        if (ex < 0 || ey < 0 || ex >= dd.size || ey >= dd.size) t = name === 'void' ? T.VOID : name === 'flesh' ? T.FLESHWALL : name === 'dream' ? T.DREAMWALL : name === 'time' ? T.CLOCKWALL : name === 'depths' ? T.CAVEWALL : name === 'spirit' ? T.MIST : T.BOULDER;
      }
      m.tiles[I(x, y)] = t;
    }
    const cx = MW >> 1, cy = MH >> 1;
    if (center) {
      clearArea(m, cx - 6, cy - 3, 13, 7, m.tiles[I(cx, cy)] === T.VOID ? T.VOIDFLOOR : (name === 'void' ? T.VOIDFLOOR : name === 'flesh' ? T.FLESH : name === 'dream' ? T.DREAMFLOOR : name === 'spirit' ? T.SPIRITFLOOR : name === 'time' ? T.TIMEFLOOR : name === 'moon' ? T.MOONDUST : T.ROCKFLOOR));
      if (name === 'void') { set(m, cx, cy - 2, T.THRONE); m.feat[I(cx, cy - 2)] = { k: 'throne', void: 1 }; }
      if (name === 'time') { for (let x = cx - 5; x <= cx + 5; x += 2) set(m, x, cy - 3, T.SHELF); m.feat[I(cx - 1, cy - 3)] = { k: 'archive' }; m.feat[I(cx + 1, cy - 3)] = { k: 'archive' }; }
      if (name === 'depths') { set(m, cx, cy, T.ANVIL); m.feat[I(cx, cy)] = { k: 'forge' }; set(m, cx + 2, cy, T.HEARTH); }
      if (name === 'spirit') { for (let x = 1; x < MW - 1; x++) for (let y = cy + 4; y <= cy + 6; y++) set(m, x, y, T.WATER); m.npcsPlaced.push({ id: W.special.ferryman, x: cx, y: cy + 3 }); }
      if (name === 'moon') m.npcsPlaced.push({ id: W.special.moonmaid, x: cx - 3, y: cy });
    }
    // выходы
    if (name === 'dream' && (gx + gy) % 2 === 0) { const p = freeCell(m, rng, T.DREAMFLOOR); if (p) { set(m, p.x, p.y, T.PORTAL); m.feat[I(p.x, p.y)] = { k: 'link', to: 'wake', name: 'дверь пробуждения' }; } }
    if (name === 'void' && gx === 0 && gy === 0) { const p = freeCell(m, rng, T.VOIDFLOOR); if (p) { set(m, p.x, p.y, T.PORTAL); m.feat[I(p.x, p.y)] = { k: 'link', to: 'ret', name: 'трещина света' }; } }
    if ((name === 'moon' || name === 'depths') && center) { set(m, cx + 4, cy + 2, name === 'moon' ? T.DOWN : T.UP); m.feat[I(cx + 4, cy + 2)] = { k: 'link', to: 'ret', name: name === 'moon' ? 'лестница вниз' : 'путь наверх' }; }
    if (name === 'time' && center) { set(m, cx, cy + 2, T.PORTAL); m.feat[I(cx, cy + 2)] = { k: 'link', to: 'ret', name: 'щель между секундами' }; }
    if (name === 'spirit' && center) { /* перевозчик возвращает */ }
    // боссы измерений
    for (const b of W.bosses) if (b.dim === name && center) m.lairs.push({ b: b.i, x: cx + 8, y: cy });
    m.entry = findWalkNear(m, cx, cy + 1);
    ensureConn(m, rng, m.entry, [[cx, 1], [cx, MH - 2], [1, cy], [MW - 2, cy]].filter(([x, y]) => TL[get(m, x, y)].walk));
    m.spawn = { biome: dd.biome === 'undersea' ? 'undersea' : name, danger: (D.biomes[dd.biome].dg || 5) + 4 };
    return m;
  }

  function buildMirror(W, mx, my, key) {
    // отражение: регион (C.WS-1-x, y), зеркально перевёрнутый
    const src = buildOver(W, C.WS - 1 - mx, my, '', 'tmp');
    const m = newMap(key, 'dim');
    m.dimName = 'mirror'; m.dim = 1; m.dimGrid = C.WS; m.gx = mx; m.gy = my;
    m.biome = 'mirror'; m.tint = 'mirror'; m.outdoor = true;
    m.region = src.region; m.mirrorOf = src.region.id;
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) m.tiles[I(x, y)] = src.tiles[I(MW - 1 - x, y)];
    for (const k in src.feat) { const f = src.feat[k]; const x = k % MW, y = Math.floor(k / MW); if (f.k === 'link') { set(m, MW - 1 - x, y, T.RUBBLE); continue; } m.feat[I(MW - 1 - x, y)] = f; }
    for (const k in src.chests) { const x = k % MW, y = Math.floor(k / MW); m.chests[I(MW - 1 - x, y)] = { items: [], opened: 0 }; }
    m.spots = {};
    if (mx === (C.WS >> 1) && my === (C.WS >> 1)) m.lairs.push({ b: W.bossById.b_mirror.i, x: MW >> 1, y: MH >> 1 });
    else if (U.hash(W.seed, 'mir', mx, my) % 30 === 0) m.lairs.push({ b: W.bossById.b_mirror.i, x: MW >> 1, y: (MH >> 1) + 2 });
    m.spawn = { biome: 'mirror', danger: src.region.danger + 3 };
    m.entry = findWalkNear(m, MW >> 1, MH >> 1);
    return m;
  }

  function buildSea(W, rid, key) {
    const g = W.regions[rid];
    const s = W.settlements[g.seaCity];
    const m = newMap(key, 'dim');
    m.dimName = 'sea'; m.dim = 1; m.region = g; m.rid = rid; m.biome = 'undersea'; m.dark = true; m.outdoor = false; m.underwater = 1;
    const rng = U.rng(W.seed, 'sea', rid);
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const n = U.fbm(W.seed + 333, x / 8, y / 8, 3), h = rng.next();
      let t = h < 0.05 ? T.CORAL : T.SEAFLOOR;
      if (x === 0 || y === 0 || x === MW - 1 || y === MH - 1 || n > 0.72) t = T.CORAL;
      m.tiles[I(x, y)] = t;
    }
    if (s) {
      const fake = Object.assign({}, s, { b: Object.assign({}, s.b, { walls: 0, fields: 0, dock: 0, mine: 0, grave: 0 }) });
      buildSettlementSea(m, W, fake, rng);
    }
    const cx = MW >> 1, cy = MH >> 1;
    set(m, 3, 3, T.UP); m.feat[I(3, 3)] = { k: 'link', to: 'ret', name: 'к поверхности' };
    m.entry = { x: 4, y: 4 };
    m.npcsPlaced.push({ id: W.special.deepelder, x: cx + 1, y: cy + 1 });
    for (const b of W.bosses) if (b.dim === 'sea') { m.lairs.push({ b: b.i, x: MW - 6, y: MH - 5 }); break; }
    ensureConn(m, rng, m.entry, [[cx, cy]]);
    m.spawn = { biome: 'undersea', danger: g.danger + 2 };
    return m;
  }
  // для плана большого города (js/world/cityplan.js)
  MG._in = { biomeAt, riverAt, buildBuilding, ruinHouse, buildPier, floorOf };
  function buildSettlementSea(m, W, s, rng) {
    const saveBiome = m.biome;
    buildSettlement(m, W, s, rng);
    // заменить материалы на подводные
    for (let i = 0; i < m.tiles.length; i++) {
      const t = m.tiles[i];
      if (t === T.WALL || t === T.TOWNWALL) m.tiles[i] = T.CORALWALL;
      else if (t === T.GRASS || t === T.TALLGRASS || t === T.COBBLE || t === T.ROAD || t === T.FLOOR || t === T.STONEFLOOR) m.tiles[i] = T.SEAFLOOR;
      else if (t === T.WELL) m.tiles[i] = T.CORAL;
    }
    m.biome = saveBiome;
  }
})(window.EOF);
