// Сборка данных своего тела от первого лица (js/ui/body_mesh_data.js) из базовой модели MakeHuman.
//
// Источник — MakeHuman (makehumancommunity/makehuman): базовая сетка hm08 с сетками-помощниками
// («трико» — по нему шьётся облегающая одежда, «юбка» — по ней подол), скелет default и его веса,
// цели формы. Всё это выпущено под CC0 1.0 (см. LICENSE.md там же).
// Голову и шею не берём: глаза героя — сама камера. Кости сведены в 13 частей тела.
//
//   node tools/body_mesh.js <папка с файлами MakeHuman>
// В папке: base.obj, default.mhskel, default_weights.mhw и цели *.target (имена — ниже, в DELTAS).
'use strict';
const fs = require('fs');
const path = require('path');
const dir = process.argv[2];
if (!dir) { console.error('usage: node tools/body_mesh.js <makehuman-files-dir>'); process.exit(1); }
const rd = (n) => fs.readFileSync(path.join(dir, n), 'utf8');

// ---------- сетка ----------
const V = [], FG = {};
let g = null;
for (const ln of rd('base.obj').split('\n')) {
  if (ln.startsWith('v ')) V.push(ln.split(/\s+/).slice(1, 4).map(Number));
  else if (ln.startsWith('g ')) g = ln.split(/\s+/)[1];
  else if (ln.startsWith('f ')) (FG[g] = FG[g] || []).push(ln.trim().split(/\s+/).slice(1).map((t) => parseInt(t, 10) - 1));
}
const target = (n) => {
  const d = new Map();
  for (const ln of rd(n + '.target').split('\n')) {
    if (!ln.trim() || ln[0] === '#') continue;
    const a = ln.trim().split(/\s+/);
    d.set(+a[0], [+a[1], +a[2], +a[3]]);
  }
  return d;
};
const MALE = target('caucasian-male-young');
const P = V.map((v, i) => { const d = MALE.get(i); return d ? [v[0] + d[0], v[1] + d[1], v[2] + d[2]] : v.slice(); });
const FEM = target('caucasian-female-young');
const DELTAS = {
  female: (() => { const d = new Map(); for (let i = 0; i < V.length; i++) { const a = MALE.get(i) || [0, 0, 0], b = FEM.get(i) || [0, 0, 0]; d.set(i, [b[0] - a[0], b[1] - a[1], b[2] - a[2]]); } return d; })(),
  muscle: target('universal-male-young-maxmuscle-averageweight'),
  lean: target('universal-male-young-averagemuscle-minweight'),
  heavy: target('universal-male-young-maxmuscle-maxweight'),
};

// ---------- кости → части тела ----------
const GROUPS = ['torso', 'thigh.L', 'shin.L', 'foot.L', 'thigh.R', 'shin.R', 'foot.R', 'uarm.L', 'farm.L', 'hand.L', 'uarm.R', 'farm.R', 'hand.R', 'head'];
const gi = new Map(GROUPS.map((n, i) => [n, i]));
function groupOf(b) {
  const s = b.endsWith('.L') ? '.L' : b.endsWith('.R') ? '.R' : '';
  if (/^upperleg/.test(b)) return 'thigh' + s;
  if (/^lowerleg/.test(b)) return 'shin' + s;
  if (/^(foot|toe)/.test(b)) return 'foot' + s;
  if (/^(shoulder|upperarm)/.test(b)) return 'uarm' + s;
  if (/^lowerarm/.test(b)) return 'farm' + s;
  if (/^(wrist|metacarpal|finger)/.test(b)) return 'hand' + s;
  if (/^(root|spine|pelvis|breast|clavicle)/.test(b)) return 'torso';
  return 'head';
}
const W = JSON.parse(rd('default_weights.mhw')).weights;
const vw = V.map(() => new Float32Array(GROUPS.length));
for (const b of Object.keys(W)) { const k = gi.get(groupOf(b)); for (const [v, w] of W[b]) vw[v][k] += w; }
const HEAD = gi.get('head');
const keep = (v) => { const s = vw[v].reduce((a, x) => a + x, 0) || 1; return vw[v][HEAD] / s < 0.3; };

// ---------- суставы ----------
const sk = JSON.parse(rd('default.mhskel'));
const J = {
  hipL: ['upperleg01.L', 'head'], hipR: ['upperleg01.R', 'head'], kneeL: ['lowerleg01.L', 'head'], kneeR: ['lowerleg01.R', 'head'],
  ankleL: ['foot.L', 'head'], ankleR: ['foot.R', 'head'], ballL: ['foot.L', 'tail'], ballR: ['foot.R', 'tail'],
  shL: ['upperarm01.L', 'head'], shR: ['upperarm01.R', 'head'], elbL: ['lowerarm01.L', 'head'], elbR: ['lowerarm01.R', 'head'],
  wrL: ['wrist.L', 'head'], wrR: ['wrist.R', 'head'], neck: ['neck01', 'head'], pelvis: ['spine05', 'head'], chest: ['spine02', 'head'],
};
const jointsV = {};
for (const [k, [b, end]] of Object.entries(J)) jointsV[k] = sk.joints[sk.bones[b][end]];
// глаза — середина меж двумя кубиками-суставами глаз
const eyeV = [];
for (const f of FG['joint-l-eye'].concat(FG['joint-r-eye'])) for (const v of f) eyeV.push(v);
jointsV.eye = [...new Set(eyeV)];
const groundV = []; for (const f of FG['joint-ground']) for (const v of f) groundV.push(v);
jointsV.ground = [...new Set(groundV)];

// ---------- слои: тело, трико, юбка ----------
const LAYERS = ['body', 'helper-tights', 'helper-skirt'];
const used = new Set(), layerFaces = {};
for (const L of LAYERS) {
  layerFaces[L] = FG[L].filter((f) => f.length === 4 && f.every(keep));
  for (const f of layerFaces[L]) for (const v of f) used.add(v);
}
for (const vs of Object.values(jointsV)) for (const v of vs) used.add(v);
const ids = [...used].sort((a, b) => a - b), loc = new Map(ids.map((v, i) => [v, i]));
const n = ids.length;
for (const L of LAYERS) console.log(L, 'quads', layerFaces[L].length);
console.log('verts', n);

// ---------- упаковка ----------
const PS = 2000;
const pos = new Int16Array(n * 3);
ids.forEach((v, i) => { for (let k = 0; k < 3; k++) pos[i * 3 + k] = Math.round(P[v][k] * PS); });
const quads = {};
for (const L of LAYERS) { const q = new Uint16Array(layerFaces[L].length * 4); layerFaces[L].forEach((f, i) => { for (let k = 0; k < 4; k++) q[i * 4 + k] = loc.get(f[k]); }); quads[L.replace('helper-', '')] = b64(q); }
// веса: до трёх частей тела
const wb = new Uint8Array(n * 3), ww = new Uint8Array(n * 3);
ids.forEach((v, i) => {
  const l = []; vw[v].forEach((w, k) => { if (w > 0.004 && k !== HEAD) l.push([k, w]); });
  l.sort((a, b) => b[1] - a[1]); l.length = Math.min(3, l.length);
  if (!l.length) l.push([0, 1]);
  const s = l.reduce((t, x) => t + x[1], 0), q = l.map((x) => Math.round(x[1] / s * 255));
  q[0] += 255 - q.reduce((t, x) => t + x, 0);
  l.forEach((x, k) => { wb[i * 3 + k] = x[0]; ww[i * 3 + k] = q[k]; });
});
// разницы форм — плотно, по байту на ось: шаг = m / 127
const deltas = {};
for (const [name, d] of Object.entries(DELTAS)) {
  let m = 1e-6;
  ids.forEach((v) => { const x = d.get(v); if (x) for (const t of x) m = Math.max(m, Math.abs(t)); });
  const q = new Int8Array(n * 3);
  ids.forEach((v, i) => { const x = d.get(v); if (x) for (let k = 0; k < 3; k++) q[i * 3 + k] = Math.round(x[k] / m * 127); });
  deltas[name] = { m: +m.toFixed(4), d: b64(q) };
}
const joints = {};
for (const [k, vs] of Object.entries(jointsV)) joints[k] = vs.map((v) => loc.get(v));
function b64(a) { return Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64'); }

const out = `'use strict';
// Своё тело от первого лица: базовая модель MakeHuman (hm08) без головы, с сетками-помощниками «трико» и «юбка»,
// скелет default и его веса (сведены в части тела), цели формы. Источник: makehumancommunity/makehuman, лицензия CC0 1.0.
// Собрано tools/body_mesh.js — руками не править.
window.EOF = window.EOF || {};
window.EOF.BODY_MESH = ${JSON.stringify({ n, ps: PS, groups: GROUPS.slice(0, -1), pos: b64(pos), quads, wb: b64(wb), ww: b64(ww), joints, deltas })};
`;
fs.writeFileSync(path.join(__dirname, '..', 'js', 'ui', 'body_mesh_data.js'), out);
console.log('written', out.length, 'bytes');
