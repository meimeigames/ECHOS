'use strict';
// Что для 3D-мира значит каждая клетка (стена, крыша, вещь, свет), подсказка [E] и кнопка действия.
(function (E) {
  const U = E.U, T = E.T, TL = E.TL, UI = E.UI, G = E.G, Gfx = E.Gfx, Time = E.Time;

  // ---------- клетка → рисунок ----------
  const N = TL.length;
  const GK = new Array(N).fill(null), BK = new Array(N).fill(null), OK = new Array(N).fill(null), FIX = new Array(N).fill(null);
  const LOW = new Uint8Array(N); // 1 — вода и лава (берег), 2 — пропасть (обрыв)
  const g = (key, ...ids) => ids.forEach((id) => { GK[T[id]] = key; });
  const b = (key, ...ids) => ids.forEach((id) => { BK[T[id]] = key; });
  const o = (key, ...ids) => ids.forEach((id) => { OK[T[id]] = key; });
  g('void', 'VOID'); g('grass', 'GRASS'); g('tallgrass', 'TALLGRASS'); g('flowers', 'FLOWERS'); g('roots', 'ROOTS'); g('sand', 'SAND'); g('dune', 'DUNE');
  g('stones', 'STONES'); g('snow', 'SNOW'); g('drift', 'DRIFT'); g('ice', 'ICE'); g('hill', 'HILL'); g('rock', 'ROCKFLOOR');
  g('floor', 'FLOOR'); g('stonefloor', 'STONEFLOOR'); g('road', 'ROAD'); g('cobble', 'COBBLE'); g('water', 'WATER'); g('shallow', 'SHALLOW');
  g('stream', 'STREAM'); g('swamp', 'SWAMP'); g('bog', 'BOG'); g('lava', 'LAVA'); g('ash', 'ASH'); g('cloud', 'CLOUD'); g('deck', 'BRIDGE', 'DOCK');
  g('rubble', 'RUBBLE'); g('bones', 'BONES'); g('field', 'FIELD'); g('soil', 'SOIL'); g('mirrorwater', 'MIRRORWATER'); g('blacksnow', 'BLACKSNOW');
  g('flesh', 'FLESH'); g('moondust', 'MOONDUST'); g('crater', 'CRATER'); g('dreamfloor', 'DREAMFLOOR'); g('voidfloor', 'VOIDFLOOR'); g('timefloor', 'TIMEFLOOR');
  g('seafloor', 'SEAFLOOR'); g('spiritfloor', 'SPIRITFLOOR'); g('mist', 'MIST'); g('nightgrass', 'NIGHTGRASS'); g('nightflower', 'NIGHTFLOWER');
  b('wall', 'WALL'); b('townwall', 'TOWNWALL'); b('treewall', 'TREEWALL'); b('coralwall', 'CORALWALL'); b('window', 'WINDOW'); b('door', 'DOOR');
  b('cave', 'CAVEWALL'); b('crackwall', 'CRACKWALL'); b('mountain', 'MOUNTAIN'); b('peak', 'PEAK'); b('icerock', 'ICEROCK'); b('basalt', 'BASALT');
  b('ore', 'ORE'); b('bigtree', 'BIGTREE'); b('fleshwall', 'FLESHWALL'); b('dreamwall', 'DREAMWALL'); b('clockwall', 'CLOCKWALL'); b('shelf', 'SHELF');
  o('bush', 'BUSH'); o('tree', 'TREE'); o('pine', 'PINE'); o('deadtree', 'DEADTREE'); o('boulder', 'BOULDER'); o('cactus', 'CACTUS'); o('reeds', 'REEDS');
  o('stairs_down', 'DOWN'); o('stairs_up', 'UP'); o('shrine', 'SHRINE'); o('altar', 'ALTAR'); o('inscription', 'INSCRIPTION'); o('statue', 'STATUE');
  o('pillar', 'PILLAR'); o('grave', 'GRAVE'); o('well', 'WELL'); o('campfire', 'CAMPFIRE'); o('hearth', 'HEARTH'); o('chest', 'CHEST'); o('bed', 'BED');
  o('table', 'TABLE'); o('anvil', 'ANVIL'); o('counter', 'COUNTER'); o('alchtable', 'ALCHTABLE'); o('throne', 'THRONE'); o('crystal', 'CRYSTAL');
  o('mushroom', 'MUSHROOM'); o('bigshroom', 'BIGSHROOM'); o('portal', 'PORTAL'); o('whirlpool', 'WHIRLPOOL'); o('mine', 'MINE'); o('tent', 'TENT');
  o('coral', 'CORAL'); o('sign', 'SIGN'); o('lighthouse', 'LIGHTHOUSE'); o('lighthouse', 'MAGETOWER'); o('fern', 'FERN'); o('sapling', 'SAPLING'); o('gate', 'GATE');
  o('chair', 'CHAIR'); o('bench', 'BENCH'); o('outhouse', 'OUTHOUSE');
  o('barrel', 'BARREL'); o('crate', 'CRATE'); o('stall', 'STALL'); o('hay', 'HAY'); o('lamppost', 'LAMPPOST'); o('boat', 'BOAT'); o('cart', 'CART');
  o('rack', 'RACK'); o('workbench', 'WORKBENCH'); o('rug', 'RUG');
  o('anvil', 'JEWELER'); o('workbench', 'LOOM'); o('hearth', 'SMOKER'); o('statue', 'RUNESTONE'); o('pillar', 'MENHIR'); o('sign', 'TELESCOPE'); o('well', 'SPRING'); o('hay', 'NEST');
  o('belfry', 'BELFRY'); o('watchtower', 'WATCHTOWER'); o('gallows', 'GALLOWS'); o('pillory', 'PILLORY'); o('gibbet', 'GIBBET'); o('pike', 'PIKE'); o('banner', 'BANNER');
  o('waycross', 'WAYCROSS'); o('woodpile', 'WOODPILE'); o('trough', 'TROUGH'); o('kiln', 'KILN'); o('windmill', 'WINDMILL'); o('oven', 'OVEN'); o('vat', 'VAT'); o('sack', 'SACK'); o('palisade', 'PALISADE');
  b('boarded', 'BOARDED');
  g('mud', 'MUD'); g('flags', 'FLAGS'); g('deck', 'STAGE');
  o('bush', 'HEDGE'); o('well', 'FOUNTAIN'); o('vat', 'BATH'); o('sign', 'NOTICE'); o('lamppost', 'MAYPOLE'); o('lamppost', 'PLANTERN'); o('workbench', 'SCAFFOLD');
  FIX[T.CHAIR] = 'floor'; FIX[T.BENCH] = 'floor'; FIX[T.RUG] = 'floor'; FIX[T.BOAT] = 'water';
  FIX[T.WHIRLPOOL] = 'water'; FIX[T.GATE] = 'road'; FIX[T.CORAL] = 'seafloor'; FIX[T.REEDS] = 'swamp';
  for (const k of ['WATER', 'SHALLOW', 'STREAM', 'BOG', 'LAVA', 'MIRRORWATER', 'WHIRLPOOL']) LOW[T[k]] = 1;
  LOW[T.VOID] = 2; LOW[T.CLOUD] = 2;
  UI.artOfTile = (id) => GK[id] || BK[id] || OK[id];

  // ---------- существа → рисунок ----------
  const MON = {
    dol_meadow: 'm_dolyn', dol_forest: 'm_dolyn', dol_mountain: 'm_dolyn', dol_sand: 'm_dolyn', dol_snow: 'm_dolyn', dol_bog: 'm_dolyn', dol_ember: 'm_dolyn',
    hare: 'm_hare', deer: 'm_deer', boar: 'm_boar', wolf: 'm_wolf', bear: 'm_bear', fox: 'm_fox', rat: 'm_rat', bat: 'm_bat', snake: 'm_snake',
    spider: 'm_spider', scorpion: 'm_scorpion', crab: 'm_crab', croc: 'm_croc', frostwolf: 'm_wolf', mammoth: 'm_mammoth', eagle: 'm_eagle',
    sandworm: 'm_worm', leech: 'm_leech', bandit: 'm_bandit', archer: 'm_archer', cultist: 'm_cultist', deserter: 'm_soldier', soldier: 'm_soldier',
    zombie: 'm_zombie', skeleton: 'm_skeleton', ghoul: 'm_ghoul', wraith: 'm_ghost', drowned: 'm_zombie', blackdead: 'm_zombie', barrowlord: 'm_barrow',
    slime: 'm_slime', golem: 'm_golem', imp: 'm_imp', salamander: 'm_lizard', ashghost: 'm_ghost', troll: 'm_troll', kikimora: 'm_hag', leshy: 'm_leshy',
    treant: 'm_treant', harpy: 'm_harpy', cloudling: 'm_ghost', deepone: 'm_fishman', mushroomer: 'm_shroom', sporelord: 'm_shroombig', madbeast: 'm_wolf',
    bloodwolf: 'm_wolf', hound: 'm_wolf', golem_ice: 'm_golem', mimic: 'm_mimic', nightmare: 'm_nightmare', dreamfish: 'm_fish', voidling: 'm_void',
    reflection: 'm_reflection', mooncrawler: 'm_crawler', timewisp: 'm_wisp', antibody: 'm_blob', spirit: 'm_ghost', abyssal: 'm_herald',
    deepcrawler: 'm_crawler', seaguard: 'm_trident', ally_wolf: 'm_wolf', ally_spirit: 'm_ghost', ally_bones: 'm_skeleton', ally_shade: 'm_reflection',
    ally_golem: 'm_golem', ally_dragonling: 'm_dragonling',
    griffin: 'm_griffin', owlbear: 'm_owlbear', moonstag: 'm_moonstag', bogwisp: 'm_wisp', basilisk: 'm_basilisk', frostspider: 'm_frostspider',
    wyvern: 'm_wyvern', gravehound: 'm_gravehound', seaserpent: 'm_seaserpent', kobold: 'm_imp', mandrake: 'm_imp', migrating_elk: 'm_deer',
    pilgrim_ghost: 'm_ghost', wildspark: 'm_wisp', champion: 'm_soldier',
  };
  const FAM = [['dragon', 'm_dragonling'], ['undead', 'm_zombie'], ['spirit', 'm_ghost'], ['plant', 'm_leshy'], ['insect', 'm_spider'], ['stone', 'm_golem'], ['water', 'm_fishman'], ['human', 'm_bandit'], ['beast', 'm_beast']];
  const BOSS = [['dragon', 'b_dragon'], ['god', 'b_god'], ['undead', 'b_undead'], ['spirit', 'b_spirit'], ['plant', 'b_plant'], ['water', 'b_water'], ['stone', 'b_stone'], ['fire', 'b_fire'], ['insect', 'b_insect'], ['human', 'b_human'], ['beast', 'b_beast']];
  const ALWAYS = new Set(['m_bat', 'm_eagle', 'm_harpy', 'm_griffin', 'm_wyvern', 'm_seaserpent', 'm_ghost', 'm_wisp', 'm_void', 'm_slime', 'm_snake', 'm_fish', 'npc_bard', 'm_mimic']);
  const JOB = {
    guard: 'npc_guard', veteran: 'npc_guard', priest: 'npc_hood', monk: 'npc_hood', hermit: 'npc_wander', gravedigger: 'npc_hood', mage: 'npc_mage',
    smith: 'npc_smith', miner: 'npc_smith', farmer: 'npc_hat', shepherd: 'npc_hat', laborer: 'npc_hat', woodcutter: 'npc_hat', potter: 'npc_hat', weaver: 'npc_hat',
    fisher: 'npc_fisher', boatman: 'npc_fisher', hunter: 'npc_hunter', merchant: 'npc_trader', innkeeper: 'npc_trader', baker: 'npc_trader', caravaneer: 'npc_trader',
    noble: 'npc_noble', ruler: 'npc_noble', bard: 'npc_bard', beggar: 'npc_beggar', librarian: 'npc_scholar', scholar: 'npc_scholar',
    healer: 'npc_healer', herbalist: 'npc_healer', alchemist: 'npc_healer', wanderer: 'npc_wander', shadow: 'npc_wander', elder: 'npc_elder', child: 'npc_child',
  };
  function entArt(e) {
    if (e.kind === 'npc' && e.npc == null) return e.art || JOB[e.job] || (e.g === 'f' ? 'npc_f' : 'npc_m');
    if (e.kind === 'npc') {
      const n = E.Gm.npc(e.npc);
      const age = E.Sim.age(e.npc);
      if (e.job === 'child' || age < 13) return 'npc_child';
      const k = JOB[e.job];
      if (k) return k;
      if (age >= 62) return 'npc_elder';
      return n && n.sex === 'f' ? 'npc_f' : 'npc_m';
    }
    if (e.kind === 'boss') {
      if (e.boss === 'b_mirror') return 'player';
      for (const [t, k] of BOSS) if (e.tags && e.tags.includes(t)) return k;
      return 'b_other';
    }
    if (MON[e.tpl]) return MON[e.tpl];
    for (const [t, k] of FAM) if (e.tags && e.tags.includes(t)) return k;
    return 'm_thing';
  }
  UI.entArt = entArt;
  // облик жителя: народ, пол, «изящный юноша», настроение на лице, приметы
  const RCODE = { human: 'h', elf: 'e', dwarf: 'd', orc: 'o', halfling: 'l', succubus: 's', darkelf: 'k', goblin: 'g', lizard: 'z', catfolk: 'c', tiefling: 't', giant: 'b', taur: 'w', femboy: 'y', fae: 'a', merfolk: 'q', vampire: 'v', wolfkin: 'u', kitsune: 'x', dragonborn: 'r', bunny: 'n', dryad: 'i', satyr: 'p', birdfolk: 'j', mousefolk: 'm' };
  UI.RCODE = RCODE;
  UI.moodOf = function (e) {
    if (e.asleep) return 'z';
    const now = performance.now();
    if (e.mood && now - (e.moodT || 0) < 25000) return e.mood;
    if (e.hostile || e.hostileToP) return 'a';
    if (e.flee || (G.hitEnt === e.id && now - (G.hitEntT || 0) < 1500)) return 'f';
    if (e.npc == null) return 'n';
    const st = (G.S && G.S.npc[e.npc]) || {};
    if (st.rel) return 'l';
    if (st.grief && G.S.time - st.grief.t < 1440 * 20) return 's';
    const n = E.Gm.npc(e.npc);
    const race = E.Realms ? E.Realms.raceOf(n) : 'human';
    let op = 0;
    try { op = E.Gm.opinion(e.npc); } catch (err) { op = 0; }
    if (op < -20) return 'a';
    if (race === 'succubus') return op > 30 ? 'l' : 'c';
    if (op > 35) return 'h';
    // день на день не приходится: кто весел, кто хмур, кто задумался
    const h = U.hash(e.npc, Math.floor(G.S.time / 180)) % 10;
    const tr = n.traits || [];
    if (tr.includes('cheerful') && h < 6) return 'h';
    if ((tr.includes('gloomy') || tr.includes('grumpy')) && h < 6) return h < 3 ? 's' : 'a';
    return ['n', 'n', 'n', 'n', 'h', 'h', 's', 'u', 'n', 'c'][h];
  };
  UI.entVar = function (e) {
    if (e.kind !== 'npc' || e.npc == null) return null;
    const n = E.Gm.npc(e.npc);
    if (!n) return null;
    const race = E.Realms ? E.Realms.raceOf(n) : 'human';
    const ag = n.age == null ? 'a' : n.age < 13 ? 'c' : n.age < 18 ? 't' : n.age >= 58 ? 'o' : 'a';
    return (RCODE[race] || 'h') + (n.sex === 'f' ? 'f' : 'm') + (n.fb ? '1' : '0') + UI.moodOf(e) + ((n.skin != null ? n.skin : e.npc) % 10) + ag;
  };
  UI.entKey = (e) => { const k = entArt(e), v = UI.entVar(e); return v ? k + '~' + v : k; };
  const ITEM = { weapon: 'item_weapon', armor: 'item_armor', food: 'item_food', potion: 'item_potion', book: 'item_book', gold: 'item_gold', trinket: 'item_trinket', tool: 'item_tool', misc: 'item_misc', mat: 'item_mat', art: 'item_art' };
  const itemArt = (it) => { const t = it.t || (E.D.items[it.b] && E.D.items[it.b].t) || 'misc'; return (it.b && it.b.startsWith('a_')) || it.art ? 'item_art' : ITEM[t] || 'item_misc'; };

  // цвет одежды игрока по пути
  const CLS = { warrior: '#c06050', ranger: '#5a9a50', assassin: '#6a6a8a', mage: '#6a7ad0', priest: '#e0d090', alchemist: '#60b0a0', wanderer: '#b09060' };

  // ---------- крыши ----------
  const ROOF = { home: null, tavern: 'tiles', temple: 'temple', palace: 'palace', guard: 'slate', smithy: 'slate', library: 'wood', alch: 'tiles' };
  const HOMEROOF = ['thatch', 'thatch', 'wood', 'tiles'];
  // народ дома — по тем, кто в нём живёт (у смешанного посёлка дома разные)
  function homeRace(m, bd) {
    const hs = m.spots && m.spots.home;
    const k = hs ? hs.indexOf(bd) : -1;
    if (k < 0 || m.sett == null || m.sett < 0 || !G.W) return null;
    const s = G.W.settlements[m.sett];
    if (!s || !s.npcs || !s.npcs.length) return null;
    const cnt = {};
    // большой город по плану: кто где живёт — решает js/game/citylife.js
    const cp = bd.pi != null && E.CityLife ? E.CityLife.planOf(m) : null;
    const mine = cp ? cp.homes[bd.pi] : null;
    for (const id of s.npcs) {
      let n = null;
      try { n = G.W.npcs[id]; } catch (e) { n = null; }
      if (!n) continue;
      if (cp) { if (E.CityLife.homeB(cp, id) !== mine) continue; } else {
        const h = n.house == null || n.house < 0 ? id : n.house;
        if (h % hs.length !== k) continue;
      }
      const rc = n.race || 'human';
      cnt[rc] = (cnt[rc] || 0) + (n.age >= 18 ? 2 : 1);
    }
    let best = null, bv = 0;
    for (const rc in cnt) if (cnt[rc] > bv) { bv = cnt[rc]; best = rc; }
    // изящные юноши живут в домах своего народа; инкуб без суккубы — тоже
    return best === 'femboy' && m.race && m.race !== 'human' ? m.race : best;
  }
  function roofsOf(m) {
    if (m._roofs !== undefined) return m._roofs;
    const out = [];
    for (const bd of m.blds || []) {
      const r = bd.rect;
      if (r.w < 3 || r.h < 3) continue;
      let style = ROOF[bd.type];
      if (!style) style = m.biome === 'mountain' || m.biome === 'tundra' || m.biome === 'ice' ? 'slate' : m.biome === 'forest' || m.biome === 'ancient' ? 'wood' : HOMEROOF[(r.x * 7 + r.y * 13) % HOMEROOF.length];
      let chim = null;
      for (let y = r.y + 1; y < r.y + r.h - 1 && !chim; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) if (m.tiles[y * m.w + x] === T.HEARTH) { chim = { x, y: r.y + ((r.h - 1) >> 1) }; break; }
      if (bd.roof) style = bd.roof;
      // из чего стены: из построения посёлка или по крыше
      let mat = bd.mat || (style === 'thatch' || style === 'wood' || style === 'moss' ? 'timber' : style === 'temple' || style === 'palace' ? 'stone' : 'brick');
      let tall = !!bd.tall, pitch = bd.pitch || 0.42, shape = 'gable', deco = null;
      // свой дом у каждого народа: кто живёт в доме — так он и построен (js/ui/arch3d.js)
      const race = bd.race || homeRace(m, bd) || m.race;
      const ar = race && UI.ARCH ? UI.ARCH.pick(race, bd) : null;
      if (ar) { style = ar.roof; mat = ar.mat; shape = ar.shape; pitch = ar.pitch || pitch; tall = !!ar.tall; deco = ar.deco || null; }
      out.push({ rect: r, style, chim, door: bd.door, mat, tall, pitch, shape, deco, race: race || 'human' });
    }
    m._roofs = out;
    return out;
  }
  // крыша цела, пока стоят углы и почти все стены (разбитый дом стоит без крыши)
  const roofIntact = (m, r) => {
    if (![[r.x, r.y], [r.x + r.w - 1, r.y], [r.x, r.y + r.h - 1], [r.x + r.w - 1, r.y + r.h - 1]].every(([x, y]) => TL[m.tiles[y * m.w + x]].auto)) return false;
    let n = 0, ok = 0;
    for (let x = r.x; x < r.x + r.w; x++) for (const y of [r.y, r.y + r.h - 1]) { n++; const t = TL[m.tiles[y * m.w + x]]; if (t.auto || t.conn) ok++; }
    for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (const x of [r.x, r.x + r.w - 1]) { n++; const t = TL[m.tiles[y * m.w + x]]; if (t.auto || t.conn) ok++; }
    return ok >= n * 0.85;
  };

  // ---------- соединения стен ----------
  function wallMask(m, x, y) {
    const open = (xx, yy) => {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const a = xx + dx, c = yy + dy;
        if (a < 0 || c < 0 || a >= m.w || c >= m.h) continue;
        const t = TL[m.tiles[c * m.w + a]];
        if (!t.auto && !t.conn) return true;
      }
      return false;
    };
    const conn = (xx, yy) => {
      if (xx < 0 || yy < 0 || xx >= m.w || yy >= m.h) return false;
      const t = TL[m.tiles[yy * m.w + xx]];
      if (t.conn) return true;
      return !!t.auto && open(xx, yy);
    };
    return (conn(x, y - 1) ? 1 : 0) | (conn(x + 1, y) ? 2 : 0) | (conn(x, y + 1) ? 4 : 0) | (conn(x - 1, y) ? 8 : 0);
  }

  // ---------- плавное движение ----------
  const DUR = 110;
  const tw = new Map();
  let twKey = null;
  // в живом мире существа шагают раз в ход мира — скользят весь ход, а не прыгают
  const durOf = (id) => { const RT = E.RT; if (!RT || !RT.on) return DUR; return id === 'P' ? 900 / RT.speed() : RT.TICK * 1000 * 0.95; };
  const curPos = (s, now) => { const k = s.t0 ? Math.min(1, (now - s.t0) / (s.dur || DUR)) : 1; return [s.fx + (s.x - s.fx) * k, s.fy + (s.y - s.fy) * k, k < 1]; };
  // где существо сейчас на экране (между клетками, пока идёт)
  UI.trackPos = (e) => { const s = tw.get(e.id); if (!s) return [e.x, e.y]; const p = curPos(s, performance.now()); return [p[0], p[1]]; };
  function track(id, x, y, now) {
    let s = tw.get(id);
    if (!s) { s = { x, y, fx: x, fy: y, t0: 0, flip: false, step: 0, seen: now }; tw.set(id, s); }
    s.seen = now;
    if (s.x !== x || s.y !== y) {
      const [cx, cy] = curPos(s, now);
      if (Math.abs(x - cx) > 1.6 || Math.abs(y - cy) > 1.6) { s.fx = x; s.fy = y; s.t0 = 0; }
      else {
        s.fx = cx; s.fy = cy; s.t0 = now; s.dur = durOf(id);
        // идёт без остановок — скользит всё время между шагами, а не рывками «шаг — стоп»
        const RT = E.RT, iv = s.lastMove ? now - s.lastMove : 1e9;
        if (id !== 'P' && RT && RT.on && iv < RT.TICK * 1000 * 2.6) s.dur = Math.max(s.dur, Math.min(iv, RT.TICK * 1000 * 2.2) * 1.04);
        UI.animUntil = Math.max(UI.animUntil || 0, now + s.dur + 20);
      }
      s.lastMove = now;
      if (x < s.x) s.flip = true; else if (x > s.x) s.flip = false;
      s.x = x; s.y = y; s.step++;
    }
    return s;
  }

  // ---------- масштаб ----------
  UI.zoomK = (() => { try { const v = parseFloat(localStorage.getItem('eotf_zoom')); return v > 0.4 && v < 3 ? v : 1; } catch (e) { return 1; } })();
  UI.zoom = function (dir) {
    UI.zoomK = U.clamp(Math.round((UI.zoomK + dir * 0.1) * 10) / 10, 0.6, 2);
    try { localStorage.setItem('eotf_zoom', String(UI.zoomK)); } catch (e) { /* только на эту сессию */ }
    E.Gm.msg('Масштаб: ' + Math.round(UI.zoomK * 100) + '%', '#808090');
    UI.render();
  };

  // ---------- освещение по месту ----------
  const DIM_AMB = { dream: [[26, 12, 44], 0.5], spirit: [[0, 26, 24], 0.55], void: [[6, 6, 16], 0.68], time: [[26, 20, 6], 0.42], moon: [[12, 12, 28], 0.42], flesh: [[34, 4, 12], 0.58], sea: [[0, 12, 34], 0.62], depths: [[26, 8, 0], 0.72], mirror: [[20, 24, 36], 0.3] };
  const LIGHTS = { [T.CAMPFIRE]: [4.5, 'rgba(255,150,60,0.22)'], [T.HEARTH]: [3.5, 'rgba(255,140,50,0.2)'], [T.LAVA]: [1.6, 'rgba(255,90,20,0.1)'], [T.PORTAL]: [3, 'rgba(190,110,255,0.2)'], [T.CRYSTAL]: [2, 'rgba(150,110,255,0.16)'], [T.WHIRLPOOL]: [2, 'rgba(100,160,255,0.12)'], [T.LIGHTHOUSE]: [6, 'rgba(255,240,180,0.18)'], [T.NIGHTFLOWER]: [1.2, 'rgba(160,176,255,0.1)'], [T.ALTAR]: [1.6, 'rgba(255,200,120,0.12)'], [T.SHRINE]: [1.8, 'rgba(255,230,140,0.12)'] };

  // огни для «почти реальности»: цвет, сила, радиус, мерцание
  const HLIGHT = {
    [T.CAMPFIRE]: [[1, 0.58, 0.24], 1.7, 6.5, 1], [T.HEARTH]: [[1, 0.55, 0.22], 1.4, 5, 1], [T.LAVA]: [[1, 0.35, 0.1], 0.7, 2.6, 0],
    [T.PORTAL]: [[0.75, 0.45, 1], 1.2, 4.5, 0], [T.CRYSTAL]: [[0.6, 0.45, 1], 0.8, 3, 0], [T.LIGHTHOUSE]: [[1, 0.95, 0.7], 2, 10, 0],
    [T.NIGHTFLOWER]: [[0.6, 0.7, 1], 0.45, 1.8, 0], [T.ALTAR]: [[1, 0.75, 0.4], 0.8, 2.8, 1], [T.SHRINE]: [[1, 0.9, 0.5], 0.8, 3.2, 0], [T.WHIRLPOOL]: [[0.4, 0.6, 1], 0.5, 2.5, 0],
    [T.LAMPPOST]: [[1, 0.78, 0.45], 1.1, 5, 1], [T.OVEN]: [[1, 0.5, 0.2], 1.2, 4, 1], [T.KILN]: [[1, 0.4, 0.15], 0.9, 3.5, 1],
    // всё, что светится, светит: горн у наковальни, грибы и кристаллы в пещерах, лунная пыль, туман духов
    [T.ANVIL]: [[1, 0.48, 0.18], 0.7, 3, 1], [T.BIGSHROOM]: [[0.45, 0.85, 0.8], 0.55, 3.2, 0],
    [T.BELFRY]: [[1, 0.7, 0.35], 0.5, 3, 1], [T.MAGETOWER]: [[0.7, 0.5, 1], 1.4, 9, 0],
    [T.SMOKER]: [[1, 0.5, 0.2], 0.6, 2.6, 1], [T.RUNESTONE]: [[0.5, 0.65, 1], 0.7, 3.5, 0], [T.SPRING]: [[0.55, 0.85, 1], 0.6, 3.2, 0],
    [T.PLANTERN]: [[1, 0.5, 0.3], 0.9, 4, 1], [T.BATH]: [[1, 0.55, 0.3], 0.4, 2, 1],
  };
  const OBJH = Gfx.HF ? Gfx.HF.OBJH : {};
  UI.objHeight = (k) => OBJH[k] || 0.4;

  // клетка мира под точкой экрана
  UI.mvTileAt = function (px, py) {
    const v = UI.mv;
    if (!v) return null;
    return [Math.floor((px - v.vx0) / v.TW + v.camX), Math.floor((py - v.vy0) / v.TH + v.camY)];
  };
  // прямоугольник клетки мира на экране (для подсказок)
  UI.mvRect = function (x, y) {
    const v = UI.mv;
    return { x: Math.round(v.vx0 + (x - v.camX) * v.TW), y: Math.round(v.vy0 + (y - v.camY) * v.TH), w: v.TW, h: v.TH };
  };

  // ---------- подсказка [E] ----------
  // list: [{ x, y, main, dy, self, tall }] в клетках мира; rect(x, y) — где клетка на экране
  UI.drawBadges = function (ctx, t, list, rect, clip) {
    ctx.save();
    ctx.beginPath(); ctx.rect(clip.x, clip.y, clip.w, clip.h); ctx.clip();
    const fpx = Math.max(9, Math.round(t.fpx * 0.82));
    ctx.font = '700 ' + fpx + 'px ' + t.family; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const cw = ctx.measureText('M').width;
    const bw = Math.round(cw * 3.2), bh = Math.round(fpx * 1.3);
    for (const o of list) {
      const r = rect(o.x, o.y);
      if (!r) continue;
      const lift = o.self ? r.h * 0.55 : o.tall ? r.h * 0.6 : 0;
      const x = Math.round(r.x + r.w / 2 - bw / 2);
      const y = o.dy === 1 && !o.self ? Math.round(r.y + r.h + 1) : Math.round(r.y - bh - 1 - lift);
      ctx.globalAlpha = o.main ? 1 : 0.6;
      ctx.fillStyle = 'rgba(8,6,4,0.82)'; ctx.fillRect(x, y, bw, bh);
      ctx.fillStyle = o.main ? '#ffe080' : '#a08850';
      ctx.fillText('[', x + cw * 0.55, y + bh / 2 + 1); ctx.fillText(']', x + bw - cw * 0.55, y + bh / 2 + 1);
      ctx.fillStyle = o.main ? '#ffffff' : '#f0c060';
      ctx.fillText('E', x + bw / 2, y + bh / 2 + 1);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  };
  // для мира от первого лица (js/ui/view3d.js)
  UI.mvTiles = { GK, BK, OK, FIX, LOW, roofsOf, roofIntact, entArt, itemArt, track, curPos, HLIGHT, ALWAYS, CLS, DIM_AMB };
  UI.tallAt = (x, y) => { const m = G.map, tid = m.tiles[y * m.w + x]; const k = BK[tid] || OK[tid]; if (!k) return false; if (BK[tid]) return true; if (UI.gfxLevel >= 3) return (OBJH[k] || 0.4) > 0.8; const sz = Gfx.size(k); return sz && sz.h > 2; };
  // кнопка «Действие» на сенсорной панели загорается, когда есть очевидное дело
  let actBtn, actOn = null;
  UI.syncAct = function (on) {
    if (actOn === on) return;
    actOn = on;
    if (!actBtn) actBtn = document.querySelectorAll('#touch [data-k="act"], #phone [data-p="act"]');
    for (const b of actBtn) b.classList.toggle('ready', on);
  };
})(window.EOF);
