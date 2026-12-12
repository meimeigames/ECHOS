'use strict';
// Добыча со зверей и чудищ — и что из неё можно сделать.
//  • С оленя — оленина, с кабана — кабанятина, с медведя — медвежатина и лапа, с паука — лапы,
//    со скорпиона — хвост, со слизня — студень, с саламандры — огненный хвост, с тролля — мясо,
//    что само зарастает, с лунного ползуна — светящийся студень… Мяса разумных народов здесь нет и не будет.
//  • Заготовки: жарка, варка, запекание в углях, копчение, засолка, вяление и сушка, квашение,
//    маринование, брожение. У каждого способа — своё: что нужно (огонь, вода, соль, уксус, мёд),
//    сколько времени, как меняется сытость, жажда, цена и срок хранения. Сырое и жареное портится
//    за пару дней, копчёное, солёное и вяленое — нет. Долгие способы (вяление, квашение, маринование,
//    брожение) идут сами: заготовка дозревает в мешке и через нужные часы сама оказывается в сумке.
//  • У народов — свои блюда (не из народов!): эльфийская лепёшка в листе, гномий хлеб с грибами,
//    орочья похлёбка на костях, кошколюдская вяленая рыбка… Их продают трактирщики и лавочники
//    того же народа.
// Сохранения: новые вещи и очередь заготовок (G.S.prep) — только добавляются, старое не трогается.
(function (E) {
  const D = E.D, G = E.G, Gm = E.Gm, U = E.U, UI = E.UI, Items = E.Items;
  const CK = E.Cook;
  if (!D || !Gm || !Items) return;
  const MF = E.MonFood = {};
  const hexN = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const mix = (a, b, t) => { const x = hexN(a), y = hexN(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const G4 = { m: 0, f: 1, n: 2, p: 3 };

  // ============================================================
  // Сырьё: id, имя (существительное), род, вид, сытость, цена, облик в руке, с кого падает, свойства
  // вид: meat — мясо, fish — рыба, egg — яйцо, jelly — студень, bug — членистое, mush — гриб, sap — живица, bone — кость
  // ============================================================
  const RAW = [
    ['venison', 'оленина', 'f', 'meat', 9, 6, { s: 'drum', c: '#a83a30', i: '#c85a50' }, [['deer', 0.9], ['migrating_elk', 0.9]], { d: 'Тёмное, нежирное мясо. Пахнет лесом.' }],
    ['hare_meat', 'зайчатина', 'f', 'meat', 6, 4, { s: 'legs', c: '#c06a5a', i: '#d88a7a' }, [['hare', 0.7]], { d: 'Немного, но мясо сладкое.' }],
    ['boar_meat', 'кабанятина', 'f', 'meat', 10, 6, { s: 'slab', c: '#b04038', i: '#c85a50', fat: '#f0dcd0' }, [['boar', 0.9]], { d: 'С салом в палец толщиной.' }],
    ['wolf_meat', 'волчатина', 'f', 'meat', 7, 3, { s: 'slab', c: '#8a3028', i: '#a84a40' }, [['wolf', 0.5], ['frostwolf', 0.4]], { d: 'Жёсткая и жилистая. Без огня — не жевать.', tags: ['meat', 'vile'] }],
    ['bear_meat', 'медвежатина', 'f', 'meat', 12, 8, { s: 'slab', c: '#7a2a24', i: '#9a4038', fat: '#f4e4c8' }, [['bear', 1], ['owlbear', 0.7]], { d: 'Тяжёлое, жирное мясо. Сил с него — на целый день.', fx: ['might', 60] }],
    ['bear_paw', 'медвежья лапа', 'f', 'meat', 10, 25, { s: 'drum', c: '#5a3020', i: '#8a4a38', s2: 1.1 }, [['bear', 0.35]], { d: 'Редкость. Говорят, князья платят за неё серебром.', tags: ['meat', 'fancy'], fx: ['might', 120] }],
    ['mammoth_meat', 'мамонтятина', 'f', 'meat', 14, 10, { s: 'slab', c: '#8a3a2a', i: '#a85040', fat: '#f8ecd8' }, [['mammoth', 1]], { d: 'Кусок с ладонь толщиной. Одного хватит на неделю.', fx: ['warmth', 120] }],
    ['marrow_bone', 'мозговая кость', 'f', 'bone', 6, 6, { s: 'drum', c: '#e8dcc0', i: '#f0d8a0' }, [['mammoth', 0.6], ['troll', 0.3], ['deer', 0.15]], { d: 'Внутри — костный мозг. Сварить — и бульон на всю артель.' }],
    ['snake_meat', 'змеятина', 'f', 'meat', 5, 5, { s: 'eel', c: '#7a9a5a', i: '#f0e8d8' }, [['snake', 0.6]], { d: 'Белое мясо в чешуе. Яд — в голове, а голова уже отрезана.', tags: ['meat', 'vile'] }],
    ['croc_tail', 'хвост ящера', 'm', 'meat', 11, 9, { s: 'drum', c: '#4a6a3a', i: '#f0d8c8' }, [['croc', 0.6]], { d: 'Мясо белое, как у курицы, а пахнет болотом.', tags: ['meat'] }],
    ['crab_meat', 'крабовое мясо', 'n', 'fish', 6, 7, { s: 'crayfish', c: '#8a4a3a' }, [['crab', 0.6]], { d: 'Из клешней и панциря. Сладкое.', tags: ['fish', 'fancy'] }],
    ['bird_meat', 'дичь', 'f', 'meat', 7, 5, { s: 'drum', c: '#d8a890', i: '#f0d0c0', s2: 0.85 }, [['eagle', 0.6], ['griffin', 0.8], ['harpy', 0]], { d: 'Птичье мясо: грудка, ножки, крылья.' }],
    ['spider_legs', 'паучьи лапы', 'p', 'bug', 5, 6, { s: 'legs', c: '#3a3030', i: '#e8e0d0' }, [['spider', 0.5]], { d: 'Внутри хитина — белое мясо, как у рака. В подземельях — лакомство.', tags: ['meat', 'vile'] }],
    ['scorpion_tail', 'хвост скорпиона', 'm', 'bug', 5, 8, { s: 'crayfish', c: '#8a6a30' }, [['scorpion', 0.5]], { d: 'Жало вырезано. Остальное — съедобно.', tags: ['meat', 'vile'] }],
    ['worm_meat', 'мясо песчаного червя', 'n', 'meat', 13, 6, { s: 'slab', c: '#d8a890', i: '#e8c8b0', gl: 1 }, [['sandworm', 1]], { d: 'Бледное, упругое, с песком в складках. Пустынники его коптят.', tags: ['meat', 'vile'] }],
    ['rat_meat', 'крысятина', 'f', 'meat', 3, 1, { s: 'legs', c: '#a86058', i: '#c88078' }, [['rat', 0.35]], { d: 'От голода и не такое едят.', tags: ['meat', 'vile'] }],
    ['bat_wings', 'крылья нетопыря', 'p', 'meat', 3, 3, { s: 'strip', c: '#4a3a3a', i: '#7a5050' }, [['bat', 0.4]], { d: 'Кожа да косточки. Колдуны их сушат.', tags: ['meat', 'vile'] }],
    ['slime_jelly', 'студень слизня', 'm', 'jelly', 6, 4, { s: 'jelly', c: '#7ac860', i: '#a0e080' }, [['slime', 0.7]], { d: 'Дрожит. Пахнет огурцом. Утоляет жажду.', thirst: -15, tags: ['vile'] }],
    ['salamander_tail', 'хвост саламандры', 'm', 'meat', 7, 14, { s: 'eel', c: '#d0501a', i: '#f0a060' }, [['salamander', 0.5]], { d: 'Тёплый даже холодным. Съешь — и полдня не зябнешь.', fx: ['warmth', 360] }],
    ['troll_meat', 'мясо тролля', 'n', 'meat', 10, 12, { s: 'slab', c: '#5a6a4a', i: '#8a9a6a' }, [['troll', 0.7]], { d: 'Отрезанный кусок ещё пытается зарасти. Говорят, раны от него затягиваются быстрее.', fx: ['regenbuff', 180], tags: ['meat', 'vile'] }],
    ['blood_wolf_meat', 'мясо кровавого волка', 'n', 'meat', 9, 10, { s: 'slab', c: '#6a0a14', i: '#a01828' }, [['bloodwolf', 0.7]], { d: 'Чёрно-красное, тёплое. Кровь в нём будто ещё бежит.', fx: ['fury', 60], tags: ['meat', 'vile'] }],
    ['dreamfish', 'летучая рыба', 'f', 'fish', 7, 12, { s: 'fish', c: '#8a7ad8', belly: '#c8c0f0', i: '#f0e0f0', fin: '#b0a0f0' }, [['dreamfish', 0.8]], { d: 'Плыла по воздуху во сне. Съешь — и сны станут ярче.', fx: ['focus', 120] }],
    ['moon_jelly', 'лунный студень', 'm', 'jelly', 6, 16, { s: 'jelly', c: '#d0d8f8', i: '#f0f4ff', glow: 1 }, [['mooncrawler', 0.6]], { d: 'Светится в темноте. Холодный, как лунный свет. Прибавляет сил духу.', mp: 12 }],
    ['crawler_meat', 'мясо слепого ползуна', 'n', 'meat', 8, 9, { s: 'slab', c: '#c8c0b0', i: '#e8e0d0', gl: 1 }, [['deepcrawler', 0.7]], { d: 'Белое, как у пещерной рыбы. Глаза после него видят в темноте.', fx: ['nighteye', 240], tags: ['meat', 'vile'] }],
    ['harpy_egg', 'яйцо гарпии', 'n', 'egg', 8, 10, { s: 'egg', c: '#c8b088', i: '#f0b030', speck: '#6a4a2a' }, [['harpy', 0.3]], { d: 'Большое, пятнистое. Гарпия будет искать вора.' }],
    ['croc_egg', 'яйцо ящера', 'n', 'egg', 7, 8, { s: 'egg', c: '#e8e4d8', i: '#f0c840' }, [['croc', 0.2]], { d: 'Кожистое, тёплое.' }],
    ['shroom_cap', 'шляпка грибника', 'f', 'mush', 6, 5, { s: 'mush', c: '#b060c0', sc: '#e8d8f0', r: 0.75, warts: 1 }, [['mushroomer', 0.4]], { d: 'Пахнет землёй и чем-то сладким. Сырой — лучше не надо.', shroom: 1 }],
    ['treant_sap', 'живица древня', 'f', 'sap', 4, 12, { s: 'jar', glass: 1, fill: '#d8a030' }, [['treant', 0.6]], { d: 'Густая, янтарная, пахнет хвоей и мёдом.', tags: ['sweet'] }],
  ];

  // ============================================================
  // Способы заготовки
  // need: fire — у огня, water — вода, salt / vinegar / honey — расходуется по 1 на 2 куска
  // t — минуты работы; wait — часы дозревания (идёт само); f — сытость ×, th — жажда, v — цена ×, keep — не портится
  // ============================================================
  const ADJ = (a) => [a + 'ый', a + 'ая', a + 'ое', a + 'ые'];
  const METH = {
    fry: { n: 'Жарка', a: ADJ('Жарен'), need: ['fire'], t: 15, f: 4.2, th: 4, v: 2.2, perish: 3, kinds: ['meat', 'fish', 'egg', 'bug', 'mush', 'bone'], txt: 'Шипит жир, мясо схватывается корочкой.' },
    boil: { n: 'Варка', a: ['Варёный', 'Варёная', 'Варёное', 'Варёные'], need: ['fire', 'water'], t: 40, f: 4.6, th: -12, v: 2.2, perish: 2, heal: 4, kinds: ['meat', 'fish', 'egg', 'bug', 'mush', 'bone', 'sap'], txt: 'Котелок булькает, пена снимается ложкой.' },
    bake: { n: 'Запекание в углях', a: ['Печёный', 'Печёная', 'Печёное', 'Печёные'], need: ['fire'], t: 35, f: 4.8, th: 2, v: 2.4, perish: 3, kinds: ['meat', 'fish', 'egg', 'bug', 'mush', 'bone'], txt: 'Обмазываешь глиной, закапываешь в угли. Пахнет так, что текут слюнки.' },
    smoke: { n: 'Копчение', a: ['Копчёный', 'Копчёная', 'Копчёное', 'Копчёные'], need: ['fire'], t: 180, f: 3.8, th: 7, v: 3, keep: 1, kinds: ['meat', 'fish', 'bug'], txt: 'Сырые ветки, густой дым, три часа терпения.' },
    salt: { n: 'Засолка', a: ['Солёный', 'Солёная', 'Солёное', 'Солёные'], need: ['salt'], t: 30, f: 3.4, th: 12, v: 2.6, keep: 1, kinds: ['meat', 'fish', 'egg', 'mush', 'jelly'], txt: 'Натираешь крупной солью, укладываешь слоями.' },
    dry: { n: 'Вяление', a: ADJ('Вялен'), a2: ['Сушёный', 'Сушёная', 'Сушёное', 'Сушёные'], need: [], t: 10, wait: 10, f: 3.2, th: 9, v: 2.8, w: 0.4, keep: 1, kinds: ['meat', 'fish', 'bug', 'mush', 'jelly'], txt: 'Режешь тонко, развешиваешь на ветру. Дозреет само — через полсуток.' },
    ferment: { n: 'Квашение', a: ADJ('Квашен'), need: ['salt'], t: 20, wait: 24, f: 3.6, th: 6, v: 3.2, keep: 1, kinds: ['fish', 'mush', 'jelly', 'egg'], fx: ['content', 120], txt: 'В кадку, под гнёт, в тёмное место. Сутки — и запах будет слышен за версту.' },
    pickle: { n: 'Маринование', a: ADJ('Маринованн'), need: ['vinegar'], t: 20, wait: 6, f: 3.6, th: 5, v: 3, keep: 1, kinds: ['meat', 'fish', 'egg', 'mush'], txt: 'Уксус, лук, перец — и ждать.' },
    brew: { n: 'Брожение', need: ['water', 'honey'], t: 20, wait: 48, f: 1.2, th: -25, v: 4, keep: 1, kinds: ['sap', 'jelly'], drink: 1, txt: 'Разводишь водой, кладёшь ложку мёда, закрываешь. Двое суток — и забродит.' },
  };
  // готовые блюда из общего мяса и рыбы — там, где у игры уже есть своё
  const SAME = { 'meat_raw:fry': 'meat_cooked', 'meat_raw:dry': 'jerky', 'meat_raw:salt': 'lard', 'fish_raw:fry': 'fish_cooked', 'fish_raw:bake': 'fish_baked', 'fish_raw:smoke': 'smoked_fish', 'fish_raw:salt': 'herring', 'fish_raw:dry': 'dried_roach', 'egg:boil': 'boiled_egg', 'mushrooms:fry': 'mushroom_fried', 'mushrooms:pickle': 'pickled_shrooms', 'mushrooms:dry': 'dried_shrooms', 'honey:brew': 'mead' };
  // общее сырьё тоже можно заготовить
  const BASE_RAW = [['meat_raw', 'мясо', 'n', 'meat'], ['fish_raw', 'рыба', 'f', 'fish'], ['fish_big', 'рыба', 'f', 'fish'], ['egg', 'яйцо', 'n', 'egg'], ['mushrooms', 'грибы', 'p', 'mush'], ['eel', 'угорь', 'm', 'fish'], ['crayfish', 'раки', 'p', 'bug'], ['honey', 'мёд', 'm', 'sap']];
  // имена браги
  const BREW_N = { treant_sap: 'Древесная брага', moon_jelly: 'Лунная брага', slime_jelly: 'Слизневая брага', honey: 'Медовуха' };

  // ---------- облик готового в руке ----------
  const TONE = { fry: ['#7a4018', 0.55, '#e0b090', 0.45], boil: ['#e0ccb0', 0.45, '#f0e0d0', 0.5], bake: ['#8a4a1c', 0.6, '#e8c098', 0.4], smoke: ['#7a4410', 0.65, '#d8a060', 0.4], salt: ['#d8ccc4', 0.28, '#e8d8d0', 0.3], dry: ['#4a1e10', 0.6, '#6a2a18', 0.55], ferment: ['#7a7a40', 0.35, '#c8c090', 0.35], pickle: ['#a08a40', 0.3, '#d8c890', 0.3] };
  function lookOf(raw, m, kind) {
    const L = raw.look, tn = TONE[m];
    const c = L.c ? mix(L.c, tn[0], tn[1]) : null, i = L.i ? mix(L.i, tn[2], tn[3]) : null;
    if (m === 'boil' && kind !== 'egg') return { s: 'bowl', fill: mix(c || '#a87850', '#d8b880', 0.4), thin: 1, lumps: [c || '#8a5030', '#e07a2a', '#f0e0b0'], steam: 1, a: 'spoon', juice: [mix(c || '#a87850', '#d8b880', 0.4)] };
    if (m === 'pickle' || (m === 'ferment' && kind !== 'fish')) return { s: 'jar', glass: 1, fill: m === 'pickle' ? '#c8b880' : '#a8a060', lumps: c || '#c8a070', a: 'spoon', juice: ['#c8b880'] };
    if (kind === 'egg') return m === 'boil' ? { s: 'egg', c: '#f8f6f0', i: '#f8f6f0', yolk: L.i || '#f0b830', cr: ['#f0b830'] } : Object.assign({}, L, { c, cr: [c] });
    if (m === 'dry' && kind === 'meat') return { s: 'strip', c, i, salt: 0, cr: [c] };
    if (m === 'dry' && kind === 'fish') return Object.assign({}, L, { c, i, dry: 1, th: 0.11, cr: [c] });
    if (m === 'dry' && kind === 'mush') return { s: 'heap', c, n: 10, pr: 0.2, flat: 1, cone: 'cloth', matte: 1, a: 'toss', cr: [c] };
    if (m === 'dry' && kind === 'jelly') return { s: 'brick', c, i, h: [0.3, 0.45, 0.12], cr: [c] };
    if (m === 'fry' && kind === 'meat' && L.s === 'slab') return { s: 'skewer', cs: [c, mix(c, '#3a1a08', 0.3)], is: [i], juice: [mix(c, '#c07040', 0.5)], steam: 1 };
    const o = Object.assign({}, L, { c, i });
    if (L.belly) o.belly = mix(L.belly, tn[0], tn[1] * 0.7);
    if (m === 'salt') o.salt = 1;
    if (m === 'fry' || m === 'bake') { o.grill = 1; o.steam = 1; }
    if (m === 'smoke' || m === 'salt' || m === 'dry') o.dry = 1;
    o.cr = [c || '#a87850']; if (m === 'fry' || m === 'bake' || m === 'boil') o.juice = [mix(c || '#a87850', '#e0a060', 0.5)];
    o.a = null;
    return o;
  }

  // ============================================================
  // Создание вещей
  // ============================================================
  const PROD = MF.PROD = {}; // raw → { method: product id }
  const item = (id, o) => { if (!D.items[id]) D.items[id] = Object.assign({ id, w: 0.4, st: 1, d: '' }, o); return D.items[id]; };
  const LOOK_ICON = { meat: 'meat_raw', fish: 'fish_raw', egg: 'egg', jelly: 'star_jelly', bug: 'crayfish', mush: 'mushrooms', sap: 'honey', bone: 'bone' };
  const ICON_M = { fry: 'meat_cooked', boil: 'stew', bake: 'meat_cooked', smoke: 'jerky', salt: 'lard', dry: 'jerky', ferment: 'sauerkraut', pickle: 'pickled_shrooms', brew: 'mead' };
  const ICON_MF = { fry: 'fish_cooked', boil: 'stew', bake: 'fish_baked', smoke: 'smoked_fish', salt: 'herring', dry: 'dried_roach', ferment: 'herring', pickle: 'pickled_shrooms' };
  const TAGK = { meat: 'meat', fish: 'fish', egg: 'misc', jelly: 'sweet', bug: 'meat', mush: 'mush', sap: 'sweet', bone: 'meat' };
  const RAWS = MF.RAWS = {};
  for (const r of RAW) {
    const [id, noun, g, kind, food, v, look, drops, x] = r;
    RAWS[id] = { id, noun, g, kind, food, v, look, x };
    const rawAdj = ['Сырой', 'Сырая', 'Сырое', 'Сырые'][G4[g]];
    const n = kind === 'sap' || kind === 'jelly' || kind === 'egg' || kind === 'bone' ? U.cap(noun) : rawAdj + ' ' + noun;
    item(id, Object.assign({ n, g, t: 'food', food, v, raw: kind === 'meat' || kind === 'fish' || kind === 'bug' ? 1 : 0, perish: kind === 'sap' || kind === 'bone' ? 0 : 2, look: LOOK_ICON[kind], fd: look, monfood: kind }, x));
    if (CK && CK.TG && !CK.TG[id]) CK.TG[id] = Object.assign({ k: TAGK[kind] }, x.fx ? { fx: x.fx } : {}, x.mp ? { mp: x.mp } : {});
    // с кого падает
    for (const [mid, p] of drops) { const M = D.mons && D.mons[mid]; if (!M || !p) continue; M.drops = M.drops || []; if (!M.drops.some((q) => q[0] === id)) M.drops.push([id, p]); }
  }
  for (const [id, noun, g, kind] of BASE_RAW) if (D.items[id]) RAWS[id] = RAWS[id] || { id, noun, g, kind, food: D.items[id].food || 6, v: D.items[id].v || 3, look: (UI.FOOD3D && UI.FOOD3D.R[id]) || { s: 'slab', c: '#a84040', i: '#c86060' }, x: {}, base: 1 };
  // готовое: «Копчёная оленина», «Квашеная летучая рыба», «Варёная мозговая кость» (бульон)
  for (const id in RAWS) {
    const r = RAWS[id];
    PROD[id] = {};
    for (const m in METH) {
      const M = METH[m];
      if (!M.kinds.includes(r.kind)) continue;
      const same = SAME[id + ':' + m];
      if (same && D.items[same]) { PROD[id][m] = same; continue; }
      if (r.base && m === 'fry' && D.items[id].cook) { PROD[id][m] = D.items[id].cook; continue; }
      const pid = id + '_' + m;
      let n;
      if (m === 'brew') n = BREW_N[id] || ('Брага: ' + r.noun);
      else if (m === 'boil' && (r.kind === 'bone' || r.kind === 'sap')) n = r.kind === 'bone' ? 'Мозговой бульон' : 'Древесный сироп';
      else n = ((m === 'dry' && (r.kind === 'mush' || r.kind === 'jelly')) ? M.a2 : M.a)[G4[r.g]] + ' ' + r.noun;
      const x = r.x || {};
      const fx = x.fx || M.fx;
      const look = M.drink ? { v: 'bottle', liq: id === 'moon_jelly' ? '#c8d8ff' : id === 'slime_jelly' ? '#a0d070' : '#d8a030', glow: id === 'moon_jelly' ? 1 : 0, a: 'swig' } : lookOf(r, m, r.kind);
      const it = item(pid, {
        n, g: m === 'boil' && (r.kind === 'bone' || r.kind === 'sap') ? 'm' : r.g,
        t: 'food', food: Math.round(r.food * M.f), v: Math.round(r.v * M.v), w: Math.max(0.1, 0.4 * (M.w || 1)), thirst: (x.thirst || 0) + M.th,
        heal: (M.heal || 0) + (r.kind === 'bone' && m === 'boil' ? 10 : 0), perish: M.keep ? 0 : M.perish, fx, mp: x.mp, tags: (x.tags || [r.kind === 'fish' ? 'fish' : 'meat']).concat(m === 'salt' || m === 'smoke' || m === 'dry' ? ['salty'] : []).filter((t) => !(m !== 'fry' && t === 'vile' && (m === 'smoke' || m === 'ferment'))),
        look: m === 'brew' ? 'mead' : (r.kind === 'fish' ? ICON_MF : ICON_M)[m], fd: look, drink: M.drink ? 1 : 0, monfood: r.kind, from: id, how: m,
        d: describe(r, m, M),
      });
      if (m === 'brew') it.thirst = M.th;
      PROD[id][m] = pid;
      if (CK && CK.TG && !CK.TG[pid]) CK.TG[pid] = Object.assign({ k: M.drink ? 'drink' : TAGK[r.kind] }, fx ? { fx } : {}, x.mp ? { mp: x.mp } : {});
    }
    // огонь из старой жарки (Пожарить сырое) знает, во что превращается
    if (!r.base && PROD[id].fry && !D.items[id].cook) D.items[id].cook = PROD[id].fry;
  }
  function describe(r, m, M) {
    const base = (r.x && r.x.d) ? ' ' + r.x.d.split('.')[0] + '.' : '';
    const t = {
      fry: 'С корочкой, ещё шипит.', boil: 'Горячий, наваристый. Греет и поит.', bake: 'Томилось в углях под глиной — мягкое, сочное.',
      smoke: 'Золотистое от дыма. Не портится месяцами.', salt: 'В крупной соли. Хранится долго, но пить потом хочется.',
      dry: 'Тонкие ломти, твёрдые, как кора. Лёгкие — удобно в дорогу.', ferment: 'Запах — на любителя. Вкус — тоже. Но сытно и долго хранится.',
      pickle: 'Кисло-пряное, с луком и перцем.', brew: 'Хмельное. Утоляет жажду и веселит.',
    }[m];
    return t + base;
  }

  // ============================================================
  // Заготовить: выбор способа
  // ============================================================
  const nm = (b) => (D.items[b] ? D.items[b].n : b);
  const has = (b) => Gm.count && Gm.count(b) > 0;
  const waterOk = () => (Gm.nearWater && Gm.nearWater(2)) || (G.P.inv || []).some((it) => it.cont && it.water);
  function canDo(M) {
    const miss = [];
    for (const n of M.need) {
      if (n === 'fire' && !(Gm.nearFire && Gm.nearFire(1))) miss.push('огонь рядом');
      if (n === 'water' && !waterOk()) miss.push('вода (фляга или родник рядом)');
      if (n === 'salt' && !has('salt')) miss.push('соль');
      if (n === 'vinegar' && !has('vinegar')) miss.push('уксус');
      if (n === 'honey' && !has('honey')) miss.push('мёд');
    }
    return miss;
  }
  MF.canPrep = (b) => !!(PROD[b] && Object.keys(PROD[b]).length);
  MF.menu = function (b) {
    const P = G.P;
    if (!MF.canPrep(b)) { Gm.msg('Это не заготовишь.'); return; }
    const q = Gm.count(b);
    const items = [];
    for (const m in PROD[b]) {
      const M = METH[m], pid = PROD[b][m], miss = canDo(M);
      const tm = M.wait ? 'дозреет за ' + M.wait + ' ч' : M.t >= 60 ? Math.round(M.t / 60) + ' ч' : M.t + ' мин';
      items.push({ t: (miss.length ? '  ' : '▶ ') + M.n + ' → ' + nm(pid) + ' (' + tm + ')' + (miss.length ? ' — нужно: ' + miss.join(', ') : ''), dim: miss.length ? 1 : 0, g: UI.itemGlyph ? UI.itemGlyph({ b: pid }) : null, f: () => {
        if (miss.length) { Gm.msg('Для этого нужно: ' + miss.join(', ') + '.'); return 'keep'; }
        UI.pop(); MF.prep(b, m, q); return 'keep';
      } });
    }
    UI.list({ title: 'Заготовить: ' + nm(b).toLowerCase() + ' (' + q + ')', header: 'Копчёное, солёное, вяленое и квашеное не портится. Сырое и жареное — через пару дней.', items });
  };
  MF.prep = function (b, m, q) {
    const P = G.P, M = METH[m], pid = PROD[b] && PROD[b][m];
    if (!M || !pid) return;
    q = Math.min(q || 1, Gm.count(b));
    if (q <= 0) return;
    if (canDo(M).length) return;
    // соль, уксус, мёд — по одной на два куска
    for (const n of ['salt', 'vinegar', 'honey']) if (M.need.includes(n)) Gm.take(n, Math.max(1, Math.ceil(q / 2)));
    if (M.need.includes('water') && !(Gm.nearWater && Gm.nearWater(2))) { const c = P.inv.find((it) => it.cont && it.water); if (c) { const bs = D.items[c.b] || {}; if (bs.sips) { c.sips = (c.sips == null ? bs.sips : c.sips) - 1; if (c.sips <= 0) { c.water = null; c.sips = null; } } else if (c.b !== 'holy_vessel') c.water = null; } }
    Gm.take(b, q);
    Gm.msg(M.txt, '#e0c890');
    if (M.wait) {
      G.S.prep = G.S.prep || [];
      G.S.prep.push({ b: pid, q, at: G.S.time + M.wait * 60 + M.t, how: m });
      Gm.msg('Заготовка дозревает: ' + nm(pid).toLowerCase() + ' × ' + q + '. Через ' + M.wait + ' ч будет готово.', '#c8b890');
    } else {
      Gm.give(pid, q);
    }
    P.known = P.known || {}; P.known.prep = P.known.prep || {};
    if (!P.known.prep[pid]) { P.known.prep[pid] = 1; Gm.xp && Gm.xp(2); }
    Gm.cnt && Gm.cnt('preserved', q);
    Gm.endTurn(Math.max(1, Math.round(M.t / 10)));
  };
  // дозревшее — в сумку
  function ripen() {
    const S = G.S;
    if (!S || !S.prep || !S.prep.length || !G.P || G.P.dead) return;
    const now = S.time, left = [];
    for (const p of S.prep) {
      if (now >= p.at && D.items[p.b]) { Gm.give(p.b, p.q, true); Gm.msg('Заготовка готова: ' + nm(p.b).toLowerCase() + ' × ' + p.q + '. Ты перекладываешь в сумку.', '#e0d0a0'); }
      else left.push(p);
    }
    S.prep = left;
  }
  const tk0 = Gm.tick;
  Gm.tick = function () { const r = tk0.apply(this, arguments); try { ripen(); } catch (e) { /* */ } return r; };
  MF.pending = () => ((G.S && G.S.prep) || []).map((p) => ({ n: nm(p.b), q: p.q, h: Math.max(0, Math.ceil((p.at - G.S.time) / 60)) }));

  // у огня — «Заготовки»
  if (CK && CK.menu) {
    const menu0 = CK.menu;
    CK.menu = function () {
      menu0.apply(this, arguments);
      const s = UI.top();
      if (!s || !s.o || !Array.isArray(s.o.items)) return;
      const raws = [...new Set(G.P.inv.filter((it) => MF.canPrep(it.b)).map((it) => it.b))];
      const pend = MF.pending();
      const add = [];
      if (raws.length) add.push({ t: 'Заготовки: копчение, засолка, вяление… (' + raws.length + ')', f: () => { UI.pop(); prepList(raws); return 'keep'; } });
      if (pend.length) add.push({ t: 'Дозревает: ' + pend.map((p) => p.n.toLowerCase() + ' — ' + p.h + ' ч').join(', '), f: () => 'keep', dim: 1 });
      s.o.items.splice(1, 0, ...add);
    };
  }
  function prepList(raws) {
    UI.list({ title: 'Заготовки', header: 'Что заготовить? У каждого способа — свой вкус, срок и польза.', items: raws.map((b) => ({ t: nm(b) + ' (' + Gm.count(b) + ')', g: UI.itemGlyph ? UI.itemGlyph({ b }) : null, f: () => { UI.pop(); MF.menu(b); return 'keep'; } })) });
  }
  // в меню вещи — «Заготовить…»
  if (UI.itemMenu) {
    const im0 = UI.itemMenu;
    UI.itemMenu = function (it) {
      im0.apply(this, arguments);
      if (!it || !MF.canPrep(it.b)) return;
      const s = UI.top();
      if (!s || !s.o || !Array.isArray(s.o.items)) return;
      const k = s.o.items.findIndex((x) => /Осмотреть/.test(x.t));
      s.o.items.splice(k < 0 ? s.o.items.length - 1 : k, 0, { t: 'Заготовить… (копчение, засолка, вяление)', f: () => { UI.pop(); MF.menu(it.b); return 'keep'; } });
    };
  }
  // съеденное: дух (ОМ) — у лунного студня и того, что из него
  const eat0 = Gm.eat;
  Gm.eat = function (it) {
    const b = D.items[it.b] || {};
    const r = eat0.apply(this, arguments);
    if (b.mp && G.P && !G.P.dead) G.P.mp = Math.min(G.P.mmp, G.P.mp + b.mp);
    return r;
  };

  // ============================================================
  // Блюда народов (из того, что народы едят, — не из них самих)
  // ============================================================
  const RD = [
    ['elf', 'elf_leafbread', 'Эльфийская лепёшка в листе', 'f', 30, 18, { s: 'disc', c: '#e8d8a0', i: '#f4ecd0', r: 0.6, th: 0.1, rim: '#6a9a4a' }, 'Тонкая, медовая, завёрнута в лист. Одной хватает на полдня пути.', { w: 0.1, tags: ['fancy', 'sweet'] }],
    ['elf', 'elf_dew', 'Эльфийский цветочный настой', 'm', 4, 14, { v: 'goblet', liq: '#e8d8f0', vm: 'c:#d8e0e8/g', a: 'sip' }, 'Пахнет жасмином и утром.', { drink: 1, thirst: -30, fx: ['calm', 180] }],
    ['dwarf', 'dwarf_shroombread', 'Гномий хлеб с грибами', 'm', 34, 10, { s: 'loaf', c: '#6a4a2a', i: '#a8885a', r: 0.42, sc: 4, seeds: '#c8b070' }, 'Тяжёлый, как камень, тёмный, с грибами. Гномы пекут его в горне.', { w: 0.6 }],
    ['dwarf', 'dwarf_stout', 'Гномий подземный стаут', 'm', 6, 9, { v: 'tankard', liq: '#1a0e08', foam: '#d8b890', vm: 'c:#7a7a84/g', a: 'gulp' }, 'Чёрный, густой, с привкусом угля.', { drink: 1, thirst: -20, fx: ['ironskin', 60] }],
    ['orc', 'orc_bonebroth', 'Орочья похлёбка на костях', 'f', 40, 8, { s: 'bowl', fill: '#7a3a1a', thin: 1, lumps: ['#e8dcc0', '#8a2a1a'], steam: 1, a: 'spoon', clay: 1 }, 'Острая, жгучая, кости — для навара. Орки едят её перед дракой.', { fx: ['might', 90], thirst: 8 }],
    ['halfling', 'halfling_pie', 'Полуросличий пирог с крыжовником', 'm', 34, 14, { s: 'wedge', c: '#d8a050', i: '#8ab040', lattice: 1 }, 'Второй завтрак, третий завтрак — пирог всегда кстати.', { tags: ['sweet', 'fancy'] }],
    ['darkelf', 'darkelf_cavebread', 'Пещерный рулет с черными грибами', 'm', 28, 14, { s: 'roll', c: '#5a5a6a', i: '#2a1a3a' }, 'Тёмный, пряный, светится по краям. Пекут без огня — на горячих камнях.', { fx: ['nighteye', 120] }],
    ['goblin', 'goblin_crunch', 'Гоблинская хрустелка', 'f', 18, 4, { s: 'heap', cs: ['#5a3a1a', '#8a5a2a', '#3a2a1a'], n: 14, pr: 0.14, cone: 'paper', matte: 1, a: 'toss' }, 'Жареные жуки и корешки в кульке. Хрустит. Не спрашивай.', { tags: ['vile'] }],
    ['lizard', 'lizard_marshroll', 'Ящеролюдский болотный рулет', 'm', 28, 10, { s: 'roll', c: '#4a6a3a', i: '#c8a070' }, 'Рыба в листьях кувшинки, томлёная в иле. На вкус — лучше, чем звучит.', { tags: ['fish'] }],
    ['catfolk', 'cat_fishjerky', 'Кошколюдская вяленая рыбка', 'f', 18, 8, { s: 'fish', c: '#c8a060', belly: '#e0c890', i: '#d8b080', l: 1.8, r: 0.3, th: 0.1, dry: 1 }, 'Маленькая, солоноватая. Кошколюды носят её в кармане — от скуки.', { thirst: 8, tags: ['fish', 'salty'] }],
    ['tiefling', 'tief_pepperbun', 'Тифлингская перечная булка', 'f', 24, 9, { s: 'bun', c: '#a8301a', i: '#f0c890', glaze: 1, dots: '#2a0a08' }, 'Огненная, с жгучим перцем. Рога от неё не растут — проверено.', { fx: ['warmth', 240], thirst: 10 }],
    ['giant', 'giant_flatcake', 'Великанская лепёшка', 'f', 50, 10, { s: 'disc', c: '#c8904a', i: '#f0d8a0', r: 0.9, th: 0.16 }, 'С колесо телеги. Великаны отламывают по краю.', { w: 0.9 }],
    ['taur', 'taur_cheesewheel', 'Таврский сырный круг', 'm', 30, 16, { s: 'cheese', c: '#f4e0a0', i: '#f8ecc0', rind: '#d8a040' }, 'Из своего молока, на лугах. Мягкий, сливочный.', { tags: ['dairy', 'fancy'] }],
    ['fae', 'fae_petal', 'Фейская роса в лепестке', 'f', 6, 20, { s: 'jelly', c: '#f0b0d8', i: '#fff0f8', glow: 1, stars: '#ffffff' }, 'Капля росы, собранная до рассвета. Крошечная — и сытнее, чем кажется.', { mp: 8, w: 0.05, fx: ['luckbuff', 120] }],
    ['merfolk', 'mer_seasalad', 'Русалочий салат из водорослей', 'm', 20, 10, { s: 'bowl', fill: '#2a6a4a', lumps: ['#e8c8b0', '#f0a070'], mound: 1, a: 'spoon', noSpoon: 0 }, 'Водоросли, мидии, морская соль. Пахнет прибоем.', { thirst: -5, fx: ['gills', 60] }],
    ['vampire', 'vamp_pomegranate', 'Вампирское гранатовое вино', 'n', 4, 22, { v: 'goblet', liq: '#5a0818', vm: 'c:#2a2a30/g', a: 'sip' }, 'Тёмно-красное, терпкое. Вампиры пьют его вместо… неважно чего.', { drink: 1, thirst: -20, tags: ['fancy'] }],
    ['wolfkin', 'wolf_marrowbone', 'Волколюдская кость с мозгом', 'f', 26, 8, { s: 'drum', c: '#9a5a2a', i: '#e8c890' }, 'Запечённая на углях. Мозг высасывают, кость грызут.', { fx: ['might', 60] }],
    ['kitsune', 'kitsune_pocket', 'Лисий кармашек с рисом', 'm', 22, 12, { s: 'patty', c: '#c8782a', i: '#f4f0e4' }, 'Жареная сладкая корочка, внутри — рис. Лисы говорят, это их любимое.', { tags: ['sweet', 'fancy'] }],
    ['dragonborn', 'dragon_emberbread', 'Драконья угольная лепёшка', 'f', 30, 12, { s: 'disc', c: '#3a2a24', i: '#c84a1a', r: 0.6, th: 0.14, pat: '#ff7020' }, 'Пеклась в живом огне. Внутри — тлеющая перечная начинка.', { fx: ['warmth', 360], thirst: 12 }],
    ['bunny', 'bunny_carrotcake', 'Морковный пирог зайцелюдов', 'm', 28, 12, { s: 'wedge', c: '#e08a3a', i: '#f0c070', layers: '#f8f0e0' }, 'Пышный, рыжий, с белой глазурью.', { tags: ['sweet'] }],
    ['dryad', 'dryad_nectar', 'Древесный нектар дриад', 'm', 8, 16, { v: 'ladle', liq: '#e8c840', a: 'gulp' }, 'Собран с цветущих лип. Сладкий, тягучий.', { drink: 1, thirst: -25, heal: 6 }],
    ['satyr', 'satyr_goatcheese', 'Козий сыр сатиров с мёдом', 'm', 24, 12, { s: 'cheese', c: '#f8f4e8', i: '#fffaf0', rind: '#e0b040' }, 'Белый, солоноватый, полит мёдом. К нему положено вино.', { tags: ['dairy', 'sweet'] }],
    ['birdfolk', 'bird_seedbar', 'Зерновой батончик пернатых', 'm', 20, 8, { s: 'brick', c: '#c8a060', i: '#e0c890', h: [0.28, 0.7, 0.14] }, 'Семечки, орехи, мёд. Лёгкий — в полёте самое то.', { w: 0.1, tags: ['sweet'] }],
    ['mousefolk', 'mouse_cheesecrumb', 'Мышиный сырный пирожок', 'm', 18, 8, { s: 'patty', c: '#e0b060', i: '#f4dc80' }, 'Маленький, с хрустящим краем и тягучим сыром внутри.', { tags: ['dairy'] }],
    ['succubus', 'succ_darkchoco', 'Тёмный шоколад с перцем', 'm', 12, 24, { s: 'brick', c: '#5a2c1c', i: '#7a3a22', h: [0.42, 0.95, 0.1], wrap: '#8a1028', cr: ['#5a2c1c', '#7a3a22'] }, 'Горький, жгучий, сладкий — по очереди. Говорят, тает не во рту, а в сердце.', { tags: ['sweet', 'fancy'], fx: ['joy', 120] }],
    ['human', 'human_shchi', 'Щи с кислой капустой', 'm', 38, 8, { s: 'bowl', fill: '#c8b060', thin: 1, lumps: ['#e0d890', '#e07a2a', '#8a4a24'], steam: 1, a: 'spoon' }, 'Кислые, наваристые, на говяжьей косточке. Как у бабушки.', { thirst: -10 }],
    ['femboy', 'femboy_macarons', 'Пирожные-безе с лентой', 'p', 14, 16, { s: 'heap', cs: ['#f0b8d0', '#c8b8f0', '#f8e0a0', '#b8e8d8'], n: 8, pr: 0.2, cone: 'paper', a: 'toss' }, 'Хрупкие, разноцветные, в коробочке с бантом.', { tags: ['sweet', 'fancy'], fx: ['joy', 60] }],
  ];
  MF.RACE = {};
  for (const [race, id, n, g, food, v, look, d, x] of RD) {
    const drink = !!(x && x.drink);
    item(id, Object.assign({ n, g, t: 'food', food, v, d, fd: look, perish: drink ? 0 : 5, look: drink ? (look.v === 'goblet' ? 'mead' : 'ale') : look.s === 'bowl' ? 'stew' : look.s === 'cheese' ? 'cheese' : look.s === 'wedge' ? 'pie' : 'bread', racefood: race }, x || {}));
    (MF.RACE[race] = MF.RACE[race] || []).push(id);
    if (CK && CK.TG && !CK.TG[id]) CK.TG[id] = { k: drink ? 'drink' : look.s === 'bowl' ? 'meat' : 'grain' };
  }
  // в лавке и трактире — блюда народа хозяина; охотник продаёт сырьё своих краёв
  const Dlg = E.Dlg;
  if (Dlg && Dlg.shopStock) {
    const ss0 = Dlg.shopStock;
    Dlg.shopStock = function (e, kind) {
      const items = ss0.apply(this, arguments);
      try {
        const key = (e.npc != null ? e.npc : 'g' + e.ghostShop) + ':' + kind, sh = G.S.shops && G.S.shops[key];
        if (sh && !sh.mf && Array.isArray(items)) {
          sh.mf = 1;
          const r = U.rng(G.W.seed, key + ':mf', sh.day);
          const npc = e.npc != null && Gm.npc ? Gm.npc(e.npc) : null, race = npc && npc.race;
          if ((kind === 'inn' || kind === 'bakery' || kind === 'general') && race && MF.RACE[race]) for (const b of MF.RACE[race]) if (r.chance(0.6)) { const it = Items.make(b); if (it.q) it.q = r.int(1, 3); items.push(it); }
          if (kind === 'hunter') for (let i = 0; i < 2; i++) { const b = r.pick(['venison', 'boar_meat', 'hare_meat', 'bear_meat', 'bird_meat', 'venison_smoke', 'boar_meat_salt', 'venison_dry']); if (D.items[b]) { const it = Items.make(b); if (it.q) it.q = r.int(1, 3); items.push(it); } }
          if (kind === 'general' && r.chance(0.4) && D.items.vinegar) { const it = Items.make('vinegar'); items.push(it); }
        }
      } catch (er) { /* лавка без добавок */ }
      return items;
    };
  }
  // охотник учит: в лавке охотника и у трактирщика иногда — соль и уксус
  if (Dlg && Dlg.SHOP) {
    if (Dlg.SHOP.hunter && D.items.salt) Dlg.SHOP.hunter.push('salt');
    if (Dlg.SHOP.inn) for (const b of ['venison_bake', 'bird_meat_fry', 'marrow_bone_boil']) if (D.items[b]) Dlg.SHOP.inn.push(b);
  }
  MF.ids = () => Object.keys(D.items).filter((b) => D.items[b].monfood || D.items[b].racefood);
  // картинка в сумке: облик берётся у похожей вещи (через её облик, если у неё самой — чужой)
  if (UI.itemArtHas) for (const b of MF.ids()) {
    let l = D.items[b].look, k = 0;
    while (l && !UI.itemArtHas({ b: l }) && D.items[l] && D.items[l].look && k++ < 4) l = D.items[l].look;
    if (l) D.items[b].look = l;
  }
})(window.EOF);
