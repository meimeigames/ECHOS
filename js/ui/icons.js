'use strict';
// Иконки эффектов: у каждого благословения, проклятия и состояния — свой пиксельный значок
// (пламя, капля, снежинка, череп, щит, солнце, луна…), цвет — по смыслу, фон — по роду:
// проклятие — лиловый, благословение — синий, состояние — бурый. Те же значки — над головами
// существ (горит, отравлен, мокрый, заморожен, оглушён, в паутине, помечен).
(function (E) {
  const UI = E.UI, D = E.D;
  // эффект → [рисунок, цвет]
  const MAP = {
    // проклятия
    hungry_god: ['bowl', '#b89a6a'], silence: ['mute', '#a8a0c0'], blood: ['drop', '#c02a2a'], age: ['hourglass', '#c8b080'], hunted: ['target', '#d06040'],
    mirror: ['mirror', '#a0b8d0'], lonely: ['figure', '#9a90b0'], memory: ['book', '#8a7ab0'], plague: ['skull', '#9ab050'], spores: ['mushroom', '#a08aa0'],
    haunted: ['ghost', '#c8d0e8'], frail: ['bone', '#d8d0b8'], greed: ['coin', '#e0b030'], nightcurse: ['moon', '#6a5aa8'], rage: ['fist', '#d03a2a'], cold: ['snow', '#a8d8f8'],
    // тело
    thirsty: ['cup', '#80b8e0'], parched: ['cup', '#e06040'], bursting: ['drop', '#e0d050'], soiled: ['stink', '#a09050'], ashamed: ['sad', '#d09080'],
    content: ['smile', '#90d080'], nausea: ['spiral', '#a0c050'], chafed: ['bandage', '#d8b8a0'],
    poison: ['drop', '#70c040'], bleed: ['drop', '#d02020'], burn: ['flame', '#ff8a30'], slow: ['chain', '#a0a0b0'], stun: ['spiral', '#f0e060'],
    fear: ['scream', '#b080d0'], weak: ['fist', '#8a8a8a'], blind: ['blind', '#c0c0c0'], drunk: ['bottle', '#c07040'], webbed: ['web', '#e0e0e0'], exhausted: ['zzz', '#8a90a8'],
    drowsy: ['zzz', '#a0b0d0'], grief: ['tear', '#7090c0'], joy: ['smile', '#f0d060'], loved: ['heart', '#f070a0'], wanderlust: ['boot', '#b0905a'],
    // благословения
    sun: ['sun', '#f8c840'], moon: ['moon', '#c8d0f0'], sea: ['wave', '#50a8e0'], ash: ['flame', '#a09890'], dragon: ['wing', '#d05030'], king: ['crown', '#f0c040'],
    harvest: ['wheat', '#e0b040'], wind: ['wind', '#c0e0f0'], forest: ['leaf', '#60b040'], stone: ['mountain', '#a8a090'], star: ['star', '#f0f0a0'],
    deathward: ['shield', '#e8e8f8'], blessed: ['cross', '#f8e8a0'], warcry: ['horn', '#e0a060'], haste: ['wing', '#a0e0f0'], might: ['fist', '#e08040'],
    nighteye: ['eye', '#a0c0ff'], gills: ['fish', '#60c0b0'], warmth: ['flame', '#ffb050'], stealth: ['hood', '#7a7090'], shield: ['shield', '#80b0ff'],
    luckbuff: ['clover', '#60d060'], regenbuff: ['plus', '#60e080'], poisonblade: ['sword', '#80d040'], focus: ['target', '#80d0ff'], ironskin: ['shield', '#a0a0a8'],
    fury: ['fist', '#ff5030'], holyfire: ['flame', '#fff0a0'], calm: ['wave', '#a0d0c0'], echo: ['spiral', '#d0a0ff'], transcend: ['star', '#ffffff'], hoofgrace: ['boot', '#d0b070'], chosen: ['crown', '#fff0a0'], feasted: ['bowl', '#e8a050'], soaked: ['drop', '#6ab0f0'], wellrested: ['moon', '#e8d8a0'], colored: ['clover', '#ff80c0'], merry: ['cup', '#e0b050'], steamed: ['stink', '#e0e8f0'], hardened: ['shield', '#c0d8e8'],
    // на существах
    // стихии заклинаний
    el_fire: ['flame', '#ff8a30'], el_ice: ['snow', '#a8e4ff'], el_storm: ['bolt', '#e8e870'], el_earth: ['mountain', '#c8a878'], el_holy: ['cross', '#fff0a8'],
    el_dark: ['skull', '#b080e0'], el_nature: ['leaf', '#70c050'], el_arcane: ['star', '#ff9ce8'], el_acid: ['drop', '#a8e040'], el_poison: ['drop', '#70c040'], el_random: ['spiral', '#e0c0ff'],
    el_water: ['wave', '#5aa0ff'], el_wind: ['wind', '#d0f0e6'], el_metal: ['sword', '#c8ccd8'], el_blood: ['drop', '#e02838'], el_shadow: ['hood', '#8a70c0'], el_venom: ['drop', '#80e040'],
    el_steam: ['stink', '#e8e8f0'], el_magma: ['flame', '#ff5c14'], el_blizzard: ['snow', '#c0e6ff'], el_sun: ['sun', '#ffd85a'], el_twilight: ['moon', '#b070c0'], el_rot: ['mushroom', '#a0b040'],
    el_astral: ['star', '#8c9cff'], el_crystal: ['crack', '#a8fff0'], el_time: ['hourglass', '#f0d890'], el_dream: ['zzz', '#d8a0ff'], el_song: ['horn', '#ffb0d8'],
    freeze: ['snow', '#a8e4ff'], wet: ['drop', '#5aa0e8'], brittle: ['crack', '#c8e8f8'], mark: ['target', '#ffd060'], curse: ['skull', '#c080e0'], shock: ['bolt', '#e8e870'], regen: ['plus', '#60e080'], bless: ['cross', '#f8e8a0'],
  };
  // не нашли — подберём по слову в названии, иначе по роду
  const GUESS = [[/огн|пламен|жар|ожог/i, 'flame', '#ff8a30'], [/яд|отрав/i, 'drop', '#70c040'], [/кров/i, 'drop', '#d02020'], [/лёд|льд|холод|мороз|иней/i, 'snow', '#a8d8f8'],
    [/молни|гроз|гром/i, 'bolt', '#e8e870'], [/сила|мощ/i, 'fist', '#e08040'], [/щит|защит|кож/i, 'shield', '#80b0ff'], [/смерт|череп|мор/i, 'skull', '#c080e0'],
    [/сон|дрём|усталост/i, 'zzz', '#a0b0d0'], [/любов|сердц/i, 'heart', '#f070a0'], [/луна|ноч/i, 'moon', '#c8d0f0'], [/солн|свет/i, 'sun', '#f8c840'], [/звезд/i, 'star', '#f0f0a0'],
    [/вод|мор|рек/i, 'wave', '#50a8e0'], [/лес|трав|лист/i, 'leaf', '#60b040'], [/камн|гор/i, 'mountain', '#a8a090'], [/ветр|воздух/i, 'wind', '#c0e0f0'], [/скор|быстр|ног/i, 'boot', '#b0905a']];
  function pick(id) {
    if (MAP[id]) return MAP[id];
    const d = D.effects && D.effects[id], n = d ? d.n + ' ' + (d.d || '') : id;
    for (const [re, p, c] of GUESS) if (re.test(n)) return [p, c];
    return d && d.kind === 'curse' ? ['skull', '#c080e0'] : d && d.kind === 'bless' ? ['star', '#f0e0a0'] : ['dot', '#c0a080'];
  }
  // ============================================================
  // Нарисованные знаки: каждый — набор контуров в квадрате 64×64, залитых цветом эффекта
  // с объёмом (светлее сверху), обводкой тёмным своего же цвета и бликом. Значок — медальон рода:
  // проклятие — лиловый с шипами, благословение — синий в золотом кольце, состояние — бронзовый.
  // ============================================================
  const hexRGB = (h) => { const n = parseInt(String(h).slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const tone = (h, k) => { const c = hexRGB(h); return 'rgb(' + c.map((v) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k))).join(',') + ')'; };
  const rgba = (h, a) => 'rgba(' + hexRGB(h).join(',') + ',' + a + ')';
  const TAU = Math.PI * 2;
  const P2 = (d) => new Path2D(d);
  const circ = (cx, cy, r) => { const p = new Path2D(); p.arc(cx, cy, r, 0, TAU); return p; };
  const ellp = (cx, cy, rx, ry, a) => { const p = new Path2D(); p.ellipse(cx, cy, rx, ry, a || 0, 0, TAU); return p; };
  const rect = (x, y, w, h, r) => { const p = new Path2D(); r = r || 0; p.moveTo(x + r, y); p.arcTo(x + w, y, x + w, y + h, r); p.arcTo(x + w, y + h, x, y + h, r); p.arcTo(x, y + h, x, y, r); p.arcTo(x, y, x + w, y, r); p.closePath(); return p; };
  const starP = (cx, cy, R, r, n, a0) => { const p = new Path2D(); for (let i = 0; i < n * 2; i++) { const a = (a0 || -Math.PI / 2) + i * Math.PI / n, rr = i % 2 ? r : R; const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr; if (i) p.lineTo(x, y); else p.moveTo(x, y); } p.closePath(); return p; };
  // заливка с объёмом и обводкой
  function F(g, p, col, o) {
    o = o || {};
    const gr = g.createLinearGradient(0, o.y0 == null ? 4 : o.y0, 0, o.y1 == null ? 60 : o.y1);
    gr.addColorStop(0, tone(col, 0.5)); gr.addColorStop(0.45, col); gr.addColorStop(1, tone(col, -0.45));
    g.fillStyle = o.flat ? col : gr; g.fill(p, o.rule || 'nonzero');
    if (o.line !== 0) { g.lineWidth = o.line || 3; g.strokeStyle = o.stroke || tone(col, -0.78); g.stroke(p); }
  }
  // линия-штрих с обводкой (для ветра, паутины, волн)
  function S(g, p, col, w) { g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = w + 3.2; g.strokeStyle = tone(col, -0.78); g.stroke(p); g.lineWidth = w; g.strokeStyle = col; g.stroke(p); g.lineWidth = Math.max(1, w * 0.35); g.strokeStyle = 'rgba(255,255,255,0.35)'; g.stroke(p); }
  const shine = (g, cx, cy, rx, ry, a) => { g.fillStyle = 'rgba(255,255,255,' + (a == null ? 0.45 : a) + ')'; g.fill(ellp(cx, cy, rx, ry, -0.5)); };
  const DK = '#140c18';
  const face = (g, c) => { F(g, circ(32, 32, 26), c); shine(g, 22, 18, 8, 4); };
  const GL = {
    skull(g, c) { F(g, P2('M32 6 C17 6 9 17 9 30 C9 38 13 42 18 45 L18 54 L46 54 L46 45 C51 42 55 38 55 30 C55 17 47 6 32 6 Z'), c); for (const x of [23, 41]) F(g, ellp(x, 31, 6.5, 7), DK, { flat: 1, line: 0 }); F(g, P2('M32 37 L28.5 44 L35.5 44 Z'), DK, { flat: 1, line: 0 }); g.strokeStyle = DK; g.lineWidth = 2.4; for (const x of [26, 32, 38]) { g.beginPath(); g.moveTo(x, 47); g.lineTo(x, 54); g.stroke(); } shine(g, 22, 15, 7, 3.5); },
    flame(g, c) { F(g, P2('M32 3 C37 14 49 21 49 37 C49 49 41 59 32 59 C23 59 15 49 15 37 C15 27 21 22 23 13 C27 21 30 23 32 26 C34 19 35 11 32 3 Z'), c); F(g, P2('M32 30 C36 36 41 40 41 47 C41 53 37 57 32 57 C27 57 23 53 23 47 C23 41 30 38 32 30 Z'), tone(c, 0.6), { line: 0 }); F(g, ellp(32, 50, 4.5, 5.5), '#fffbe8', { line: 0, flat: 1 }); },
    drop(g, c) { F(g, P2('M32 5 C38 18 50 30 50 42 C50 52 42 60 32 60 C22 60 14 52 14 42 C14 30 26 18 32 5 Z'), c); shine(g, 24, 40, 4, 8, 0.5); },
    snow(g, c) { const p = new Path2D(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, ex = 32 + Math.cos(a) * 26, ey = 32 + Math.sin(a) * 26; p.moveTo(32, 32); p.lineTo(ex, ey); for (const k of [0.55, 0.78]) { const bx = 32 + Math.cos(a) * 26 * k, by = 32 + Math.sin(a) * 26 * k, l = 7 * (1.1 - k); for (const s of [-1, 1]) { p.moveTo(bx, by); p.lineTo(bx + Math.cos(a + s * 0.8) * l, by + Math.sin(a + s * 0.8) * l); } } } S(g, p, c, 4); F(g, starP(32, 32, 7, 3.5, 6, 0), tone(c, 0.5), { line: 2 }); },
    bolt(g, c) { F(g, P2('M39 3 L13 36 L29 36 L22 61 L51 25 L35 25 L44 3 Z'), c); },
    heart(g, c) { F(g, P2('M32 57 C20 47 7 38 7 23 C7 13 15 7 23 7 C28 7 31 10 32 14 C33 10 36 7 41 7 C49 7 57 13 57 23 C57 38 44 47 32 57 Z'), c); shine(g, 19, 19, 6, 4); },
    shield(g, c) { F(g, P2('M32 4 L55 12 L55 30 C55 45 45 55 32 61 C19 55 9 45 9 30 L9 12 Z'), c); F(g, P2('M32 11 L48 17 L48 30 C48 41 41 49 32 54 Z'), tone(c, 0.35), { line: 0 }); F(g, circ(32, 30, 5), tone(c, -0.3), { line: 2 }); },
    sword(g, c) { g.save(); g.translate(32, 32); g.rotate(Math.PI / 4); g.translate(-32, -32); F(g, P2('M32 0 L37 7 L37 40 L27 40 L27 7 Z'), c); g.strokeStyle = tone(c, -0.4); g.lineWidth = 1.6; g.beginPath(); g.moveTo(32, 7); g.lineTo(32, 38); g.stroke(); F(g, rect(16, 39, 32, 6, 2), '#c8a050'); F(g, rect(28.5, 45, 7, 12, 1), '#6a4024'); F(g, circ(32, 60, 4), '#c8a050'); g.restore(); },
    fist(g, c) { F(g, P2('M14 27 L50 27 L50 49 C50 56 44 61 37 61 L25 61 C18 61 14 56 14 49 Z'), c); for (let i = 0; i < 4; i++) F(g, rect(14 + i * 9, 12 + (i === 0 || i === 3 ? 3 : 0), 9, 20, 4.5), tone(c, 0.12)); F(g, P2('M15 36 C5 34 4 47 15 48 Z'), c); },
    boot(g, c) { F(g, P2('M19 5 L37 5 L37 35 L52 41 C59 44 59 55 52 57 L13 57 C10 57 10 52 13 50 L19 44 Z'), c); F(g, rect(17, 5, 22, 8, 2), tone(c, 0.35)); F(g, rect(11, 54, 48, 5, 2), tone(c, -0.45)); },
    wing(g, c) { F(g, P2('M5 12 C21 8 42 15 59 40 C51 40 45 38 39 36 C45 42 47 46 47 51 C39 49 31 45 26 41 C28 47 28 51 26 56 C17 47 9 32 5 12 Z'), c); g.strokeStyle = tone(c, -0.5); g.lineWidth = 1.5; for (const d of ['M12 18 C22 26 32 32 46 38', 'M12 26 C20 34 28 40 38 46', 'M14 34 C18 40 22 46 27 50']) g.stroke(P2(d)); },
    eye(g, c) { F(g, P2('M3 32 C14 15 50 15 61 32 C50 49 14 49 3 32 Z'), '#f4f0e8'); F(g, circ(32, 32, 11), c); F(g, circ(32, 32, 4.5), DK, { flat: 1, line: 0 }); shine(g, 28, 28, 3, 2, 0.8); },
    blind(g, c) { GL.eye(g, c); const p = P2('M10 10 L54 54 M54 10 L10 54'); S(g, p, '#e04040', 5); },
    moon(g, c) { F(g, P2('M42 6 A27 27 0 1 0 58 44 A21 21 0 1 1 42 6 Z'), c); shine(g, 18, 24, 3.5, 7); },
    sun(g, c) { for (let i = 0; i < 12; i++) { const a = i * TAU / 12, l = i % 2 ? 24 : 30; const p = new Path2D(); p.moveTo(32 + Math.cos(a - 0.17) * 15, 32 + Math.sin(a - 0.17) * 15); p.lineTo(32 + Math.cos(a) * l, 32 + Math.sin(a) * l); p.lineTo(32 + Math.cos(a + 0.17) * 15, 32 + Math.sin(a + 0.17) * 15); p.closePath(); F(g, p, tone(c, 0.1), { line: 2 }); } F(g, circ(32, 32, 15), c); shine(g, 27, 26, 5, 3); },
    star(g, c) { F(g, starP(32, 33, 29, 12, 5), c); shine(g, 26, 22, 4, 2.5); },
    leaf(g, c) { F(g, P2('M7 57 C7 30 24 9 57 7 C55 37 37 55 7 57 Z'), c); g.strokeStyle = tone(c, -0.55); g.lineWidth = 2; g.stroke(P2('M7 57 C20 44 34 28 50 14 M22 42 L22 30 M30 34 L32 22 M28 40 L40 40 M36 30 L46 30')); },
    wave(g, c) { S(g, P2('M5 24 C13 13 21 13 27 22 C33 31 41 31 49 20 C53 15 57 15 60 18'), c, 6); S(g, P2('M5 42 C13 31 21 31 27 40 C33 49 41 49 49 38 C53 33 57 33 60 36'), tone(c, 0.2), 6); },
    mountain(g, c) { F(g, P2('M3 55 L24 16 L33 30 L41 20 L61 55 Z'), c); F(g, P2('M24 16 L31 28 L27 26 L23 31 L19 25 Z'), '#f4f8ff', { line: 1.4 }); F(g, P2('M41 20 L46 29 L42 28 L38 31 L36 27 Z'), '#f4f8ff', { line: 1.4 }); },
    crown(g, c) { F(g, P2('M8 47 L5 16 L20 31 L32 9 L44 31 L59 16 L56 47 Z'), c); F(g, rect(7, 46, 50, 9, 2), tone(c, -0.15)); for (const [x, col] of [[18, '#d03040'], [32, '#3080e0'], [46, '#30b050']]) F(g, circ(x, 50.5, 3), col, { line: 1.6 }); for (const [x, y] of [[5, 16], [32, 9], [59, 16]]) F(g, circ(x, y, 3.4), tone(c, 0.3), { line: 1.6 }); },
    wheat(g, c) { S(g, P2('M32 60 L32 10'), tone(c, -0.2), 3); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) F(g, ellp(32 + s * 6, 14 + i * 8, 4, 7, s * 0.6), c, { line: 2 }); F(g, ellp(32, 8, 3.5, 6), c, { line: 2 }); },
    wind(g, c) { S(g, P2('M6 22 L40 22 C48 22 50 12 43 10 C38 9 36 14 38 16'), c, 4.5); S(g, P2('M4 34 L50 34 C58 34 60 44 53 46 C48 47 46 42 48 40'), tone(c, 0.2), 4.5); S(g, P2('M10 46 L30 46 C36 46 37 54 32 55'), c, 4.5); },
    cross(g, c) { F(g, P2('M26 4 L38 4 L38 20 L54 20 L54 32 L38 32 L38 60 L26 60 L26 32 L10 32 L10 20 L26 20 Z'), c); shine(g, 30, 12, 2, 5); },
    chain(g, c) { for (const [x, y, a] of [[18, 20, 0.8], [32, 32, -0.8], [46, 44, 0.8]]) { const p = new Path2D(); p.ellipse(x, y, 12, 7, a, 0, TAU); p.ellipse(x, y, 7, 3, a, 0, TAU); F(g, p, c, { rule: 'evenodd' }); } },
    spiral(g, c) { const p = new Path2D(); for (let i = 0; i <= 120; i++) { const a = i / 120 * TAU * 2.6, r = 2 + i / 120 * 25; const x = 32 + Math.cos(a) * r, y = 32 + Math.sin(a) * r; if (i) p.lineTo(x, y); else p.moveTo(x, y); } S(g, p, c, 5); },
    web(g, c) { const p = new Path2D(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; p.moveTo(32, 32); p.lineTo(32 + Math.cos(a) * 29, 32 + Math.sin(a) * 29); } for (const r of [9, 17, 25]) for (let i = 0; i <= 8; i++) { const a = i * TAU / 8, x = 32 + Math.cos(a) * r, y = 32 + Math.sin(a) * r; if (i) p.lineTo(x, y); else p.moveTo(x, y); } S(g, p, c, 2.4); },
    zzz(g, c) { for (const [x, y, s] of [[34, 6, 1], [18, 26, 0.8], [6, 44, 0.6]]) F(g, P2('M' + x + ' ' + y + ' l' + 24 * s + ' 0 l0 ' + 5 * s + ' l' + (-16 * s) + ' ' + 13 * s + ' l' + 16 * s + ' 0 l0 ' + 5 * s + ' l' + (-24 * s) + ' 0 l0 ' + (-5 * s) + ' l' + 16 * s + ' ' + (-13 * s) + ' l' + (-16 * s) + ' 0 Z'), c, { line: 2 }); },
    bottle(g, c) { const p = P2('M27 5 L37 5 L37 20 C48 24 52 32 52 42 C52 52 44 60 32 60 C20 60 12 52 12 42 C12 32 16 24 27 20 Z'); F(g, p, '#cfe4ee', { line: 0 }); g.save(); g.clip(p); F(g, rect(0, 36, 64, 30), c, { line: 0, y0: 36 }); g.restore(); g.lineWidth = 3; g.strokeStyle = DK; g.stroke(p); F(g, rect(25, 2, 14, 7, 2), '#a0784a', { line: 2 }); shine(g, 22, 40, 3, 7, 0.55); },
    cup(g, c) { S(g, P2('M48 22 C60 22 60 40 46 40'), tone(c, -0.1), 4); F(g, P2('M12 14 L52 14 L47 46 C46 53 40 57 32 57 C24 57 18 53 17 46 Z'), c); F(g, ellp(32, 15, 19, 4), tone(c, -0.5), { line: 1.6 }); shine(g, 22, 28, 3, 9); },
    tear(g, c) { F(g, circ(32, 30, 24), '#e8d0b0'); g.lineWidth = 2.6; g.strokeStyle = DK; g.stroke(P2('M18 26 C21 22 25 22 28 26 M36 26 C39 22 43 22 46 26 M24 44 C28 40 36 40 40 44')); F(g, P2('M22 30 C24 35 27 38 27 41 C27 44 25 46 22 46 C19 46 17 44 17 41 C17 38 20 35 22 30 Z'), c, { line: 2 }); },
    smile(g, c) { face(g, c); for (const x of [23, 41]) F(g, ellp(x, 26, 3, 4.5), DK, { flat: 1, line: 0 }); g.lineWidth = 3.2; g.strokeStyle = DK; g.lineCap = 'round'; g.stroke(P2('M19 37 C24 47 40 47 45 37')); },
    sad(g, c) { face(g, c); for (const x of [23, 41]) F(g, ellp(x, 27, 3, 4.5), DK, { flat: 1, line: 0 }); g.lineWidth = 3.2; g.strokeStyle = DK; g.lineCap = 'round'; g.stroke(P2('M20 46 C25 37 39 37 44 46')); },
    scream(g, c) { face(g, c); for (const x of [23, 41]) F(g, circ(x, 25, 4.5), DK, { flat: 1, line: 0 }); F(g, ellp(32, 44, 6, 9), DK, { flat: 1, line: 0 }); },
    hourglass(g, c) { F(g, rect(12, 4, 40, 6, 2), '#8a5a30'); F(g, rect(12, 54, 40, 6, 2), '#8a5a30'); const p = P2('M18 10 L46 10 C46 24 36 28 34 32 C36 36 46 40 46 54 L18 54 C18 40 28 36 30 32 C28 28 18 24 18 10 Z'); F(g, p, '#d8eef4', { line: 0 }); g.save(); g.clip(p); F(g, P2('M20 14 L44 14 L32 30 Z'), c, { line: 0 }); F(g, P2('M32 40 L46 54 L18 54 Z'), c, { line: 0 }); g.restore(); g.lineWidth = 2.6; g.strokeStyle = DK; g.stroke(p); },
    target(g, c) { for (const [r, k] of [[27, c], [20, '#f4ece0'], [13, c], [6, '#f4ece0']]) F(g, circ(32, 32, r), k, { line: 2 }); F(g, circ(32, 32, 3), tone(c, -0.3), { line: 0 }); },
    ghost(g, c) { F(g, P2('M13 30 C13 15 21 6 32 6 C43 6 51 15 51 30 L51 58 L45 52 L39 58 L32 52 L25 58 L19 52 L13 58 Z'), c); for (const x of [25, 39]) F(g, ellp(x, 27, 4, 6), DK, { flat: 1, line: 0 }); F(g, ellp(32, 40, 4, 3), DK, { flat: 1, line: 0 }); shine(g, 22, 16, 5, 3); },
    coin(g, c) { F(g, circ(32, 32, 26), c); g.lineWidth = 2; g.strokeStyle = tone(c, -0.45); g.stroke(circ(32, 32, 19)); F(g, starP(32, 32, 10, 4.5, 4, 0), tone(c, 0.4), { line: 1.6 }); shine(g, 22, 20, 6, 3); },
    mushroom(g, c) { F(g, P2('M23 33 L41 33 L43 57 L21 57 Z'), '#ecdcc0'); F(g, P2('M6 35 C6 18 19 7 32 7 C45 7 58 18 58 35 Z'), c); for (const [x, y, r] of [[22, 20, 4], [38, 15, 3.5], [44, 27, 3], [29, 29, 2.6]]) F(g, circ(x, y, r), '#fff8ee', { line: 1.2 }); },
    mute(g, c) { F(g, P2('M8 23 L21 23 L36 10 L36 54 L21 41 L8 41 Z'), c); S(g, P2('M44 24 L58 40 M58 24 L44 40'), '#e04040', 4.5); },
    mirror(g, c) { F(g, rect(28, 42, 8, 20, 2), '#8a5a30'); F(g, ellp(32, 26, 20, 23), '#c8a050'); F(g, ellp(32, 26, 15, 18), c, { line: 1.6 }); shine(g, 26, 18, 4, 8, 0.6); },
    figure(g, c) { F(g, circ(32, 15, 9), c); F(g, P2('M18 60 L21 35 C21 28 25 26 32 26 C39 26 43 28 43 35 L46 60 Z'), c); },
    book(g, c) { F(g, P2('M32 14 C24 9 12 9 4 12 L4 54 C12 51 24 51 32 56 Z'), c); F(g, P2('M32 14 C40 9 52 9 60 12 L60 54 C52 51 40 51 32 56 Z'), tone(c, 0.15)); F(g, P2('M32 17 C26 13 15 13 8 15 L8 50 C15 48 26 48 32 52 Z'), '#f4ecd8', { line: 1.2 }); F(g, P2('M32 17 C38 13 49 13 56 15 L56 50 C49 48 38 48 32 52 Z'), '#f8f2e0', { line: 1.2 }); g.strokeStyle = 'rgba(80,60,40,0.45)'; g.lineWidth = 1.4; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(12, 22 + i * 7); g.lineTo(28, 23 + i * 7); g.moveTo(36, 23 + i * 7); g.lineTo(52, 22 + i * 7); g.stroke(); } },
    bone(g, c) { const p = new Path2D(); p.moveTo(16, 20); p.lineTo(44, 48); S(g, p, c, 8); for (const [x, y] of [[13, 13], [21, 11], [11, 21], [51, 43], [43, 51], [53, 51]]) F(g, circ(x, y, 6), c, { line: 2.4 }); },
    bowl(g, c) { S(g, P2('M24 14 C20 10 28 6 24 2 M32 14 C28 10 36 6 32 2 M40 14 C36 10 44 6 40 2'), 'rgba(255,255,255,0.7)', 2.4); F(g, ellp(32, 26, 26, 7), tone(c, -0.3)); F(g, P2('M6 26 C7 46 20 56 32 56 C44 56 57 46 58 26 C50 34 14 34 6 26 Z'), c); },
    fish(g, c) { F(g, P2('M44 32 L60 18 L60 46 Z'), tone(c, -0.15)); F(g, ellp(28, 32, 24, 13), c); F(g, circ(14, 29, 3), DK, { flat: 1, line: 0 }); g.strokeStyle = tone(c, -0.5); g.lineWidth = 1.6; g.stroke(P2('M22 22 C26 28 26 36 22 42')); shine(g, 28, 24, 7, 2.5); },
    plus(g, c) { F(g, P2('M25 8 L39 8 L39 25 L56 25 L56 39 L39 39 L39 56 L25 56 L25 39 L8 39 L8 25 L25 25 Z'), c); shine(g, 30, 15, 2, 5); },
    clover(g, c) { S(g, P2('M32 34 C34 46 38 54 46 60'), tone(c, -0.3), 3.4); for (let i = 0; i < 4; i++) { g.save(); g.translate(32, 30); g.rotate(i * Math.PI / 2 + Math.PI / 4); F(g, P2('M0 0 C-4 -6 -14 -10 -14 -18 C-14 -24 -6 -26 0 -19 C6 -26 14 -24 14 -18 C14 -10 4 -6 0 0 Z'), c, { y0: -26, y1: 0 }); g.restore(); } },
    hood(g, c) { F(g, P2('M32 4 C14 4 7 23 7 38 L7 60 L57 60 L57 38 C57 23 50 4 32 4 Z'), c); F(g, P2('M32 16 C22 16 18 28 18 38 C18 48 24 54 32 54 C40 54 46 48 46 38 C46 28 42 16 32 16 Z'), DK, { flat: 1, line: 0 }); for (const x of [26, 38]) { F(g, ellp(x, 36, 3, 2), '#ffe080', { flat: 1, line: 0 }); } },
    horn(g, c) { F(g, P2('M5 52 C9 31 29 14 59 11 L59 25 C39 25 25 37 19 56 Z'), c); g.strokeStyle = tone(c, -0.5); g.lineWidth = 2.2; for (const d of ['M14 44 C18 46 22 48 24 50', 'M26 30 C28 34 30 36 32 38', 'M40 20 C42 24 42 26 44 28']) g.stroke(P2(d)); F(g, ellp(59, 18, 3, 7), tone(c, -0.4), { line: 2 }); },
    crack(g, c) { F(g, P2('M32 3 L46 22 L40 61 L24 61 L18 22 Z'), c); g.lineWidth = 2.6; g.strokeStyle = DK; g.stroke(P2('M32 6 L28 20 L36 30 L28 42 L34 58')); shine(g, 25, 22, 2.5, 7); },
    stink(g, c) { for (const x of [16, 32, 48]) S(g, P2('M' + x + ' 54 C' + (x - 6) + ' 46 ' + (x + 6) + ' 38 ' + x + ' 30 C' + (x - 6) + ' 22 ' + (x + 6) + ' 14 ' + x + ' 6'), c, 4.5); },
    bandage(g, c) { g.save(); g.translate(32, 32); g.rotate(-0.78); F(g, rect(-28, -10, 56, 20, 9), c, { y0: -10, y1: 10 }); F(g, rect(-9, -10, 18, 20, 2), tone(c, -0.15), { line: 1.6, y0: -10, y1: 10 }); g.fillStyle = tone(c, -0.5); for (const [x, y] of [[-4, -4], [4, -4], [-4, 4], [4, 4], [0, 0]]) { g.beginPath(); g.arc(x, y, 1.3, 0, TAU); g.fill(); } g.restore(); },
    dot(g, c) { F(g, circ(32, 32, 16), c); shine(g, 27, 26, 5, 3); },
  };
  // медальон рода
  const KIND = {
    curse: { a: '#4a2058', b: '#14061c', ring: '#7a3a94', hi: '#c88ae0', thorns: 1 },
    bless: { a: '#24507a', b: '#081626', ring: '#e0b040', hi: '#fff0a0', rays: 1 },
    state: { a: '#4a3a24', b: '#120c06', ring: '#a87a40', hi: '#f0c890' },
  };
  function medal(g, kind) {
    const k = KIND[kind] || KIND.state, R = k.thorns || k.rays ? 25 : 27;
    if (k.thorns) { for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + TAU / 16; const p = new Path2D(); p.moveTo(32 + Math.cos(a - 0.28) * 25, 32 + Math.sin(a - 0.28) * 25); p.lineTo(32 + Math.cos(a) * 32, 32 + Math.sin(a) * 32); p.lineTo(32 + Math.cos(a + 0.28) * 25, 32 + Math.sin(a + 0.28) * 25); p.closePath(); F(g, p, k.ring, { line: 1.6 }); } }
    if (k.rays) { for (let i = 0; i < 4; i++) { const a = i * TAU / 4 - Math.PI / 4; F(g, starP(32 + Math.cos(a) * 27.5, 32 + Math.sin(a) * 27.5, 4.5, 1.8, 4, 0), k.hi, { line: 1.2 }); } }
    const bg = g.createRadialGradient(26, 22, 2, 32, 32, 30); bg.addColorStop(0, k.a); bg.addColorStop(1, k.b);
    g.fillStyle = bg; g.fill(circ(32, 32, R));
    const rg = g.createLinearGradient(0, 4, 0, 60); rg.addColorStop(0, k.hi); rg.addColorStop(0.5, k.ring); rg.addColorStop(1, tone(k.ring, -0.55));
    g.lineWidth = 4.2; g.strokeStyle = rg; g.stroke(circ(32, 32, R));
    g.lineWidth = 1.2; g.strokeStyle = 'rgba(0,0,0,0.7)'; g.stroke(circ(32, 32, R + 2.4)); g.stroke(circ(32, 32, R - 2.4));
  }
  const cache = new Map();
  // значок нужного размера; bg — медальон рода (списки и панели), без — знак со свечением (над головами)
  function icon(id, px, bg) {
    px = Math.max(8, Math.round(px));
    const dpr = Math.min(3, (typeof window !== 'undefined' && window.devicePixelRatio) || 1), S2 = Math.round(px * dpr);
    const key = id + '|' + S2 + '|' + (bg ? 1 : 0) + (E.Pixel && E.Pixel.on() ? 'p' : '');
    let cv = cache.get(key);
    if (cv) return cv;
    const [pn, col] = pick(id), fn = GL[pn] || GL.dot;
    cv = document.createElement('canvas'); cv.width = cv.height = S2; cv.css = px;
    const g = cv.getContext('2d');
    g.scale(S2 / 64, S2 / 64); g.lineJoin = 'round'; g.lineCap = 'round';
    const kind = D.effects && D.effects[id] ? D.effects[id].kind : null;
    if (bg) {
      medal(g, kind);
      const gl = g.createRadialGradient(32, 32, 0, 32, 32, 22); gl.addColorStop(0, rgba(col, 0.45)); gl.addColorStop(1, rgba(col, 0));
      g.fillStyle = gl; g.fill(circ(32, 32, 24));
      g.save(); g.translate(32, 32); g.scale(0.6, 0.6); g.translate(-32, -32); fn(g, col); g.restore();
    } else {
      const gl = g.createRadialGradient(32, 32, 0, 32, 32, 32); gl.addColorStop(0, rgba(col, 0.5)); gl.addColorStop(1, rgba(col, 0));
      g.fillStyle = gl; g.fillRect(0, 0, 64, 64);
      g.save(); g.translate(32, 32); g.scale(0.86, 0.86); g.translate(-32, -32); fn(g, col); g.restore();
    }
    if (E.Pixel && E.Pixel.on()) {
      // пиксель-арт: сетка до 32 точек, крупнее — целым множителем, чтобы точки были ровные
      try {
        const k = Math.max(1, Math.round(S2 / 32)), N = Math.max(10, Math.floor(S2 / k));
        const pc = E.Pixel.make(cv, N, { colors: bg ? 11 : 8, pad: bg ? 0 : 1, shadow: false, alpha: bg ? 120 : 140, sat: 1.1 });
        const u = E.Pixel.up(pc, S2); u.css = px; cv = u;
      } catch (e) { /* останется рисунок */ }
    }
    if (cache.size > 600) cache.clear();
    cache.set(key, cv);
    return cv;
  }
  UI.fxIcon = (id, px) => icon(id, px, true);
  UI.fxIconBare = (id, px) => icon(id, px, false);
  UI.drawFxIcon = (ctx, id, x, y, px, bare) => { const c = icon(id, px, !bare); ctx.save(); ctx.imageSmoothingEnabled = !c.pixel; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(c, Math.round(x), Math.round(y), c.css, c.css); ctx.restore(); };
  UI.fxIconReset = () => cache.clear();
  UI.fxGlyphs = () => Object.keys(GL);
  UI.fxColor = (id) => pick(id)[1];
  // значок заклинания по стихии (или по школе)
  UI.spellIconId = (a) => { if (!a) return null; const el = a.el || (a.school && E.Schools && E.Schools.list[a.school] ? E.Schools.list[a.school].el : null); return el && MAP['el_' + el] ? 'el_' + el : null; };
})(window.EOF);
