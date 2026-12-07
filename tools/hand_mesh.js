// Сборка данных объёмной руки от первого лица (js/ui/hand_mesh_data.js) из базовой модели MakeHuman.
//
// Источник — MakeHuman (makehumancommunity/makehuman): базовая сетка hm08, скелет default и его веса,
// цели формы (пол, мышцы, предплечье, пальцы). Всё это выпущено под CC0 1.0 (см. LICENSE.md там же).
// Берём правое предплечье с кистью: вершины, четырёхугольники, веса костей (до четырёх на вершину),
// вершины-помощники суставов (по ним считаются суставы) и разницы форм (их смешивает игра по облику героя).
//
//   node tools/hand_mesh.js <папка с файлами MakeHuman>
// В папке: base.obj, default.mhskel, default_weights.mhw и цели *.target (имена — ниже, в DELTAS).
// Скачать: https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/…
//   3dobjs/base.obj, rigs/default.mhskel, rigs/default_weights.mhw, targets/macrodetails/…, targets/armslegs/…
'use strict';
const fs = require('fs');
const path = require('path');
const dir = process.argv[2];
if (!dir) { console.error('usage: node tools/hand_mesh.js <makehuman-files-dir>'); process.exit(1); }
const rd = (n) => fs.readFileSync(path.join(dir, n), 'utf8');

// ---------- сетка ----------
const V = [], F = [];
let g = null;
for (const ln of rd('base.obj').split('\n')) {
  if (ln.startsWith('v ')) V.push(ln.split(/\s+/).slice(1, 4).map(Number));
  else if (ln.startsWith('g ')) g = ln.split(/\s+/)[1];
  else if (ln.startsWith('f ') && g === 'body') F.push(ln.trim().split(/\s+/).slice(1).map((t) => parseInt(t, 10) - 1));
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
// основа — средний молодой мужчина
const MALE = target('caucasian-male-young');
const P = V.map((v, i) => { const d = MALE.get(i); return d ? [v[0] + d[0], v[1] + d[1], v[2] + d[2]] : v.slice(); });
// разницы форм: женская рука, мышцы, худоба, предплечье, пальцы, размер кисти
const FEM = target('caucasian-female-young');
const DELTAS = {
  female: (() => { const d = new Map(); for (let i = 0; i < V.length; i++) { const a = MALE.get(i) || [0, 0, 0], b = FEM.get(i) || [0, 0, 0]; d.set(i, [b[0] - a[0], b[1] - a[1], b[2] - a[2]]); } return d; })(),
  muscle: target('universal-male-young-maxmuscle-averageweight'),
  lean: target('universal-male-young-averagemuscle-minweight'),
  heavy: target('universal-male-young-maxmuscle-maxweight'),
  farm: target('r-lowerarm-muscle-incr'),
  ffat: target('r-lowerarm-fat-incr'),
  fdiamP: target('r-hand-fingers-diameter-incr'),
  fdiamM: target('r-hand-fingers-diameter-decr'),
  flenP: target('r-hand-fingers-length-incr'),
  flenM: target('r-hand-fingers-length-decr'),
  hscP: target('r-hand-scale-incr'),
  hscM: target('r-hand-scale-decr'),
  fdistM: target('r-hand-fingers-distance-decr'),
};

// ---------- скелет ----------
const sk = JSON.parse(rd('default.mhskel'));
const W = JSON.parse(rd('default_weights.mhw')).weights;
const BONES = ['lowerarm01', 'lowerarm02', 'wrist', 'finger1-1', 'finger1-2', 'finger1-3',
  'metacarpal1', 'finger2-1', 'finger2-2', 'finger2-3', 'metacarpal2', 'finger3-1', 'finger3-2', 'finger3-3',
  'metacarpal3', 'finger4-1', 'finger4-2', 'finger4-3', 'metacarpal4', 'finger5-1', 'finger5-2', 'finger5-3'].map((b) => b + '.R');
const bi = new Map(BONES.map((b, i) => [b, i]));
const vw = V.map(() => []);
for (const b of BONES) for (const [v, w] of W[b] || []) vw[v].push([bi.get(b), w]);
const rw = vw.map((l) => l.reduce((s, x) => s + x[1], 0));
// предплечье с кистью: грани, у которых все вершины весят на этих костях хотя бы на треть
const faces = F.filter((f) => f.every((v) => rw[v] >= 0.33));
const used = new Set();
for (const f of faces) for (const v of f) used.add(v);
// вершины-помощники суставов
const joints = {};
for (const b of BONES) for (const end of ['head', 'tail']) {
  const j = sk.bones[b][end];
  joints[j] = sk.joints[j];
  for (const v of sk.joints[j]) used.add(v);
}
const ids = [...used].sort((a, b) => a - b), loc = new Map(ids.map((v, i) => [v, i]));
const n = ids.length;
console.log('verts', n, 'faces', faces.length);

// ---------- упаковка ----------
const c = [0, 1, 2].map((k) => ids.reduce((s, v) => s + P[v][k], 0) / n);
const PS = 4000, DS = 8000;
const pos = new Int16Array(n * 3);
ids.forEach((v, i) => { for (let k = 0; k < 3; k++) pos[i * 3 + k] = Math.round((P[v][k] - c[k]) * PS); });
const quads = new Uint16Array(faces.length * 4);
faces.forEach((f, i) => { for (let k = 0; k < 4; k++) quads[i * 4 + k] = loc.get(f[k]); });
// веса: до четырёх костей; недостающее — предплечью (у локтя — плечо, его тут нет)
const wb = new Uint8Array(n * 4), ww = new Uint8Array(n * 4);
ids.forEach((v, i) => {
  const l = vw[v].slice().sort((a, b) => b[1] - a[1]).slice(0, 4);
  let s = l.reduce((t, x) => t + x[1], 0);
  if (!l.length) { l.push([0, 1]); s = 1; }
  const q = l.map((x) => Math.round(x[1] / s * 255));
  q[0] += 255 - q.reduce((t, x) => t + x, 0);
  l.forEach((x, k) => { wb[i * 4 + k] = x[0]; ww[i * 4 + k] = q[k]; });
});
const deltas = {};
for (const [name, d] of Object.entries(DELTAS)) {
  const idx = [], val = [];
  ids.forEach((v, i) => { const x = d.get(v); if (x && (Math.abs(x[0]) + Math.abs(x[1]) + Math.abs(x[2])) > 1e-5) { idx.push(i); val.push(...x.map((t) => Math.round(t * DS))); } });
  deltas[name] = { i: b64(new Uint16Array(idx)), d: b64(new Int16Array(val)) };
}
const jl = {};
for (const [j, vs] of Object.entries(joints)) jl[j.replace('.R____', '_')] = vs.map((v) => loc.get(v));
const bones = BONES.map((b) => ({ n: b.replace('.R', ''), p: sk.bones[b].parent && bi.has(sk.bones[b].parent) ? bi.get(sk.bones[b].parent) : -1, h: sk.bones[b].head.replace('.R____', '_'), t: sk.bones[b].tail.replace('.R____', '_') }));
function b64(a) { return Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64'); }

const out = `'use strict';
// Объёмная рука от первого лица: правое предплечье с кистью из базовой модели MakeHuman (hm08),
// скелет default и его веса, цели формы. Источник: makehumancommunity/makehuman, лицензия CC0 1.0.
// Собрано tools/hand_mesh.js — руками не править.
window.EOF = window.EOF || {};
window.EOF.HAND_MESH = ${JSON.stringify({ n, ps: PS, ds: DS, c, pos: b64(pos), quads: b64(quads), wb: b64(wb), ww: b64(ww), bones, joints: jl, deltas })};
`;
fs.writeFileSync(path.join(__dirname, '..', 'js', 'ui', 'hand_mesh_data.js'), out);
console.log('written', out.length, 'bytes');
