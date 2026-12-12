'use strict';
// Еда и питьё в руке — у каждой свой вид и своё «как едят».
// Хлеб — буханка с надрезами, мякиш внутри; рыбу держат за хвост, и с каждым укусом проступает хребет
// с рёбрами; у окорочка под мясом — кость; у яблока — сердцевина с семечками; ягоды, орехи и семечки —
// горкой в листе или кульке, их закидывают в рот; кашу и похлёбку едят ложкой из миски — уровень падает;
// пьют из своей посуды: эль из кружки с пеной, чай — из чашки с паром, вино — из бутылки или кубка,
// медовуху — из рога, берёзовый сок — из ковша.
// Каждый вид еды — форма (SH), цвета снаружи и внутри; укус вырезает из формы полукруглые выемки зубов,
// и в выемке виден свой цвет (мякиш, мясо, мякоть): внешняя корка срезана чуть глубже внутренней.
// Стадии: 0 — целое, 1 и 2 — надкушено, 3 — что остаётся (кость, огрызок, хребет, пустая миска).
(function (E) {
  const UI = E.UI, D = E.D;
  const H = UI.HAND_SDF;
  if (!H) return;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  // ---------- формы (расстояние до поверхности) ----------
  const sphere = (c, r) => (x, y, z) => Math.hypot(x - c[0], y - c[1], z - c[2]) - r;
  const ell = (c, r) => (x, y, z) => {
    const px = (x - c[0]) / r[0], py = (y - c[1]) / r[1], pz = (z - c[2]) / r[2];
    const k0 = Math.hypot(px, py, pz), k1 = Math.hypot(px / r[0], py / r[1], pz / r[2]);
    return k1 ? k0 * (k0 - 1) / k1 : -Math.min(r[0], r[1], r[2]);
  };
  function capsule(a, b, r0, r1) {
    const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2], bb = bax * bax + bay * bay + baz * baz || 1e-6;
    return (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2]; const h = clamp((px * bax + py * bay + pz * baz) / bb, 0, 1); const dx = px - bax * h, dy = py - bay * h, dz = pz - baz * h; return Math.sqrt(dx * dx + dy * dy + dz * dz) - (r0 + (r1 - r0) * h); };
  }
  const cylY = (cx, cz, y0, y1, r) => (x, y, z) => { const dx = Math.hypot(x - cx, z - cz) - r, dy = Math.max(y0 - y, y - y1); return Math.min(Math.max(dx, dy), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0)); };
  const cylZ = (cx, cy, z0, z1, r) => (x, y, z) => { const dx = Math.hypot(x - cx, y - cy) - r, dz = Math.max(z0 - z, z - z1); return Math.min(Math.max(dx, dz), 0) + Math.hypot(Math.max(dx, 0), Math.max(dz, 0)); };
  const rbox = (c, h, r) => (x, y, z) => { const qx = Math.abs(x - c[0]) - h[0] + r, qy = Math.abs(y - c[1]) - h[1] + r, qz = Math.abs(z - c[2]) - h[2] + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r; };
  const torusY = (c, R, r) => (x, y, z) => Math.hypot(Math.hypot(x - c[0], z - c[2]) - R, y - c[1]) - r;
  const torusZ = (c, R, r) => (x, y, z) => Math.hypot(Math.hypot(x - c[0], y - c[1]) - R, z - c[2]) - r;
  const smin = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h); };
  const U = (...fs) => (x, y, z) => { let d = 1e9; for (const f of fs) d = Math.min(d, f(x, y, z)); return d; };
  const SU = (k, ...fs) => (x, y, z) => { let d = fs[0](x, y, z); for (let i = 1; i < fs.length; i++) d = smin(d, fs[i](x, y, z), k); return d; };
  const cutOut = (f, g) => (x, y, z) => Math.max(f(x, y, z), -g(x, y, z));
  // плоская фигура (многоугольник в XY), толщина th по Z, скругление rr
  function poly2(pts) {
    return (x, y) => {
      let d = 1e9, s = 1;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i++) {
        const a = pts[i], b = pts[j], ex = b[0] - a[0], ey = b[1] - a[1], wx = x - a[0], wy = y - a[1];
        const h = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1), dx = wx - ex * h, dy = wy - ey * h;
        d = Math.min(d, dx * dx + dy * dy);
        const c1 = y >= a[1], c2 = y < b[1], c3 = ex * wy > ey * wx;
        if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
      }
      return s * Math.sqrt(d);
    };
  }
  const slab = (pts, z0, th, rr) => { const p = poly2(pts); return (x, y, z) => { const d2 = p(x, y) + rr, dz = Math.abs(z - z0) - th + rr; return Math.min(Math.max(d2, dz), 0) + Math.hypot(Math.max(d2, 0), Math.max(dz, 0)) - rr; }; };
  // неровность живого: корка, кожура, мясо
  const wob = (f, a, fr, s) => (x, y, z) => f(x, y, z) + a * Math.sin(x * fr + s) * Math.sin(y * fr * 1.31 + s * 2.1) * Math.sin(z * fr * 0.87 + s * 3.7);
  // скрутка вокруг Y (вяленое мясо, крендель)
  const twistY = (f, k) => (x, y, z) => { const a = y * k, c = Math.cos(a), s = Math.sin(a); return f(c * x - s * z, y, s * x + c * z) * 0.9; };
  // зерно для разброса
  const hsh = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

  // ---------- материалы: «c:#цвет/вид» — l корка/кожа, w дерево, p гладкое, g блестящее, c ткань, e светится ----------
  const M = (hex, t) => { const m = 'c:' + hex + (t ? '/' + t : ''); if (t === 'e') H.EMISSIVE.add(m); return m; };
  const WOOD = M('#9a6a3a', 'w'), WOODD = M('#6a4424', 'w'), BONE = M('#e8dcc0', 'p'), LEAF = M('#4e8a34', 'p'), CLAY = M('#a85a34', 'l'), STICK = M('#b08a5a', 'w');
  const BIRCH = M('#e8e2d0', 'c'), IRON = M('#4a4a52', 'g'), GLASSG = M('#3a6a4a', 'g'), GLASSB = M('#6a4a2a', 'g'), GLASS = M('#a8c8d0', 'g'), PAPER = M('#d8c8a0', 'c');

  // ============================================================
  // Сборщик частей: съедобное режется укусом, остальное (кость, палочка, миска) — нет
  // ============================================================
  // рамка формы без рамки: пробами по области, где бывает еда и посуда
  function autoBox(f) {
    const st = 0.14, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (let z = -1.5; z <= 1.7; z += st) for (let y = -1.9; y <= 3.3; y += st) for (let x = -2.7; x <= 2.7; x += st) {
      if (f(x, y, z) < 0.16) { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (z < b[2]) b[2] = z; if (x > b[3]) b[3] = x; if (y > b[4]) b[4] = y; if (z > b[5]) b[5] = z; }
    }
    return b[0] > b[3] ? null : [b[0] - 0.16, b[1] - 0.16, b[2] - 0.16, b[3] + 0.16, b[4] + 0.16, b[5] + 0.16];
  }
  const boxAt = (p, r) => [p[0] - r, p[1] - r, p[2] - r, p[0] + r, p[1] + r, p[2] + r];
  function builder(out, st) {
    let id = 40;
    const B = { st, top: 2, bot: 0, w: 0.4 };
    const push = (f, mat, box) => { const bx = box || autoBox(f); if (bx) out.push({ f, mat, id: id++, g: 'w' + id, box: bx }); };
    // где сейчас край укуса
    B.edge = () => B.top - (B.top - B.bot) * [0, 0.28, 0.58, 1][B.st];
    // выемка от укуса: всё выше края и три полукруглые выемки зубов под ним
    const biteR = () => {
      const h = B.edge() + 0.05, w = B.w, rb = Math.max(0.14, w * 0.5);
      const c = [[-w * 0.48, h, w * 0.3], [w * 0.06, h + 0.04, -w * 0.25], [w * 0.55, h - 0.02, w * 0.12]];
      return (x, y, z) => { let d = h - y; for (const q of c) d = Math.min(d, Math.hypot(x - q[0], y - q[1], z - q[2]) - rb); return d; };
    };
    B.cut = (top, bot, w) => { B.top = top; B.bot = bot; B.w = w; };
    // съедобное: снаружи (mat) и внутри (inner) — в укусе виден внутренний цвет
    B.eat = (f, mat, inner, box) => {
      if (!B.st) { push(f, mat, box); return; }
      const R = biteR();
      push((x, y, z) => Math.max(f(x, y, z), 0.045 - R(x, y, z)), mat, box);
      if (inner) push((x, y, z) => Math.max(f(x, y, z) + 0.05, -R(x, y, z)), inner, box);
    };
    // кусочек целиком (ягода, орех, пельмень): съеден, если выше края укуса
    B.piece = (f, mat, cy, box) => { if (B.st && cy > B.edge() - 0.02) return; push(f, mat, box); };
    B.keep = (f, mat, box) => push(f, mat, box);
    B.add = push;
    return B;
  }

  // ============================================================
  // Формы еды. Кулак обхватывает Y от −0.75 до 0.75; верх (+Y) идёт ко рту.
  // ============================================================
  const SH = {
    // буханка / батон: надрезы, мякиш; o.l — длина, o.r — толщина
    loaf(B, o) {
      const l = o.l || 2.5, r = o.r || 0.4, cy = l / 2 - 0.85;
      B.cut(cy + l / 2, -0.25, r);
      const base = wob(ell([0, cy, 0], [r, l / 2, r * 0.86]), 0.015, 9, 1.3);
      let f = base;
      for (let k = 0; k < (o.sc == null ? 3 : o.sc); k++) { const y = cy - l * 0.22 + k * l * 0.22; f = cutOut(f, capsule([-r * 0.7, y - 0.14, r * 0.9], [r * 0.7, y + 0.14, r * 0.9], 0.055, 0.055)); }
      B.eat(f, M(o.c, 'l'), M(o.i, 'c'), [-r - 0.05, cy - l / 2 - 0.05, -r, r + 0.05, cy + l / 2 + 0.05, r]);
      if (o.spots) for (let k = 0; k < 7; k++) { const a = hsh(k, 1) * 6.28, y = cy + (hsh(k, 2) - 0.4) * l * 0.8, rr = r * Math.sqrt(Math.max(0.05, 1 - ((y - cy) / (l / 2)) ** 2)); B.eat(sphere([Math.cos(a) * rr * 0.86, y, Math.sin(a) * rr * 0.76], 0.09 + hsh(k, 3) * 0.06), M(o.spots, 'c')); }
      if (o.seeds) for (let k = 0; k < 16; k++) { const a = hsh(k, 4) * 3 - 1.5 + Math.PI / 2, y = cy + (hsh(k, 5) - 0.5) * l * 0.85, rr = r * Math.sqrt(Math.max(0.05, 1 - ((y - cy) / (l / 2)) ** 2)); B.eat(sphere([Math.cos(a) * rr, y, Math.sin(a) * rr * 0.86], 0.035), M(o.seeds, 'p')); }
    },
    // сухарь, паёк, пряник-кирпичик: брусок
    brick(B, o) {
      const h = o.h || [0.32, 0.75, 0.2], cy = h[1] - 0.6;
      B.cut(cy + h[1], -0.3, h[0]);
      B.eat(wob(rbox([0, cy, 0], h, 0.07), 0.012, 11, 0.7), M(o.c, 'l'), o.i ? M(o.i, 'c') : null, [-h[0], cy - h[1], -h[2], h[0], cy + h[1], h[2]]);
      if (o.wrap) { B.keep(rbox([0, -0.45, 0], [h[0] + 0.03, 0.5, h[2] + 0.03], 0.05), M(o.wrap, 'c')); B.keep(cylY(0, 0, -0.1, -0.02, Math.max(h[0], h[2]) + 0.06), M('#a89060', 'c')); }
    },
    // булка, колобок: шар; o.r, o.sq (приплюснутость), o.glaze, o.face, o.dots
    bun(B, o) {
      const r = o.r || 0.62, sq = o.sq || 0.85, cy = 0.3 + r * sq;
      B.cut(cy + r * sq, 0.2, r);
      B.eat(wob(ell([0, cy, 0], [r, r * sq, r * 0.95]), 0.012, 8, 2.1), M(o.c, o.glaze ? 'g' : 'l'), M(o.i, 'c'), [-r, cy - r, -r, r, cy + r, r]);
      if (o.dots) for (let k = 0; k < 14; k++) { const a = hsh(k, 7) * 6.28, e = 0.3 + hsh(k, 8) * 1.1; B.eat(sphere([Math.cos(a) * Math.cos(e) * r, cy + Math.sin(e) * r * sq, Math.sin(a) * Math.cos(e) * r * 0.95], 0.035), M(o.dots, 'p')); }
      if (o.face) { for (const s of [-1, 1]) B.eat(sphere([s * 0.2, cy + 0.12, r * 0.9], 0.06), M('#2a1a10', 'p')); B.eat(capsule([-0.18, cy - 0.12, r * 0.9], [0.18, cy - 0.12, r * 0.9], 0.035, 0.035), M('#7a2a1a', 'p')); }
    },
    // рисовый колобок треугольником, с полоской сушёных водорослей
    onigiri(B, o) {
      B.cut(1.9, 0.3, 0.55);
      const tri = slab([[-0.72, 0.35], [0.72, 0.35], [0, 1.75]], 0, 0.3, 0.2);
      B.eat(tri, M('#f2efe6', 'c'), M('#e8e2d0', 'c'), [-0.75, 0.3, -0.32, 0.75, 1.8, 0.32]);
      B.keep(rbox([0, 0.55, 0], [0.32, 0.28, 0.33], 0.04), M('#1e2a1a', 'p'));
    },
    // плоский круг: пряник, лунный пряник, сырники стопкой
    disc(B, o) {
      const r = o.r || 0.7, th = o.th || 0.16, cy = 0.75 + r * 0.7, n = o.n || 1;
      B.cut(cy + r, cy - r * 0.4, r * 0.8);
      for (let k = 0; k < n; k++) {
        const z = (k - (n - 1) / 2) * th * 2.05, f = (x, y, zz) => { const dr = Math.hypot(x, y - cy) - r, dz = Math.abs(zz - z) - th; return Math.min(Math.max(dr, dz), 0) + Math.hypot(Math.max(dr, 0), Math.max(dz, 0)) - 0.05; };
        B.eat(f, M(o.c, o.glaze ? 'g' : 'l'), M(o.i, 'c'), [-r - 0.06, cy - r - 0.06, z - th - 0.06, r + 0.06, cy + r + 0.06, z + th + 0.06]);
      }
      const zf = (n - 1) / 2 * th * 2.05 + th;
      if (o.rim) B.eat(torusZ([0, cy, zf], r * 0.82, 0.05), M(o.rim, 'l'));
      if (o.pat) for (let k = 0; k < 8; k++) { const a = k / 8 * 6.28; B.eat(sphere([Math.cos(a) * r * 0.45, cy + Math.sin(a) * r * 0.45, zf], 0.07), M(o.pat, 'l')); }
      if (o.pat) B.eat(sphere([0, cy, zf], 0.14), M(o.pat, 'l'));
    },
    // кусок пирога / торта клином, острым углом вверх; слои крема, ягоды сверху
    wedge(B, o) {
      const w = o.w || 0.85, hgt = o.hgt || 2.1, th = o.th || 0.36, y0 = -0.4;
      B.cut(y0 + hgt, 0.0, 0.42);
      const pts = [[-w, y0], [w, y0], [0, y0 + hgt]];
      B.eat(slab(pts, 0, th, 0.06), M(o.c, 'l'), M(o.i, 'c'), [-w - 0.05, y0 - 0.05, -th - 0.05, w + 0.05, y0 + hgt + 0.05, th + 0.05]);
      // корочка по краю (бортик)
      B.eat(capsule([-w + 0.05, y0 + 0.02, 0], [w - 0.05, y0 + 0.02, 0], th * 1.02, th * 1.02), M(o.crust || o.c, 'l'), M(o.i, 'c'));
      if (o.layers) for (const t of [0.35, 0.65]) { const y = y0 + hgt * t * 0.85, hw = w * (1 - (y - y0) / hgt); B.eat(rbox([0, y, 0], [hw * 0.95, 0.05, th + 0.015], 0.03), M(o.layers, 'p')); }
      if (o.lattice) for (let k = -2; k <= 2; k++) { const y = y0 + hgt * (0.25 + (k + 2) * 0.14), hw = w * (1 - (y - y0) / hgt); B.eat(capsule([-hw * 0.9, y, th + 0.02], [hw * 0.9, y, th + 0.02], 0.045, 0.045), M(o.c, 'l')); }
      if (o.berry) for (let k = 0; k < 3; k++) B.piece(sphere([(k - 1) * 0.28, y0 + hgt * 0.32 + (k % 2) * 0.12, th + 0.08], 0.11), M(o.berry, 'g'), y0 + hgt * 0.32);
      if (o.holes) for (let k = 0; k < 5; k++) B.add(sphere([(hsh(k, 9) - 0.5) * w, y0 + 0.3 + hsh(k, 10) * hgt * 0.55, th], 0.08 + hsh(k, 11) * 0.06), M(o.i, 'p'));
    },
    // сыр: клин с дырками и коркой
    cheese(B, o) {
      const w = 0.8, hgt = 1.6, th = 0.42, y0 = -0.35;
      B.cut(y0 + hgt, 0.05, 0.45);
      let f = slab([[-w, y0], [w, y0], [0, y0 + hgt]], 0, th, 0.04);
      for (let k = 0; k < 7; k++) f = cutOut(f, sphere([(hsh(k, 12) - 0.5) * w * 1.2, y0 + 0.2 + hsh(k, 13) * hgt * 0.7, (hsh(k, 14) > 0.5 ? 1 : -1) * th], 0.07 + hsh(k, 15) * 0.08));
      B.eat(f, M(o.c, 'p'), M(o.i || o.c, 'p'), [-w, y0, -th, w, y0 + hgt, th]);
      B.eat(capsule([-w + 0.04, y0 + 0.03, 0], [w - 0.04, y0 + 0.03, 0], th * 1.02, th * 1.02), M(o.rind || '#c89838', 'l'), M(o.i || o.c, 'p'));
    },
    // блины: сложенные треугольником, стопкой; с икрой сверху
    blin(B, o) {
      B.cut(1.85, 0.1, 0.5);
      for (let k = 0; k < 2; k++) {
        const z = (k - 0.5) * 0.14, dx = (k - 0.5) * 0.12;
        B.eat(wob(slab([[-0.85 + dx, -0.3], [0.85 + dx, -0.3], [dx, 1.7]], z, 0.055, 0.04), 0.02, 6, k), M('#d8a050', 'l'), M('#f0d090', 'c'));
      }
      for (let k = 0; k < 9; k++) B.eat(sphere([(hsh(k, 16) - 0.5) * 1.1, 0.1 + hsh(k, 17) * 1.2, 0.13], 0.05), M('#9a5a20', 'l'));
      if (o.caviar) for (let k = 0; k < 22; k++) { const y = 0.25 + hsh(k, 18) * 1.0, x = (hsh(k, 19) - 0.5) * 1.2 * (1 - y / 1.7); B.piece(sphere([x, y, 0.19 + hsh(k, 20) * 0.05], 0.06), M(o.caviar, 'g'), y); }
    },
    // крендель: три петли
    pretzel(B, o) {
      B.cut(2.1, 0.3, 0.6);
      const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40 * Math.PI * 2; pts.push([Math.sin(t) * 0.75 * (1 + 0.25 * Math.cos(t)), 1.2 + Math.cos(t) * 0.55 + Math.sin(2 * t) * 0.18, Math.sin(t * 2) * 0.06]); }
      const segs = []; for (let i = 0; i < 40; i++) segs.push(capsule(pts[i], pts[i + 1], 0.15, 0.15));
      segs.push(capsule([-0.45, 1.0, 0.05], [0.45, 1.55, -0.05], 0.14, 0.14), capsule([0.45, 1.0, 0.05], [-0.45, 1.55, -0.05], 0.14, 0.14));
      B.eat(U(...segs), M(o.c || '#9a5020', 'g'), M('#e8c890', 'c'), [-1.05, 0.4, -0.3, 1.05, 2.0, 0.3]);
      for (let k = 0; k < 10; k++) { const p = pts[(k * 4 + 1) % 40]; B.eat(sphere([p[0], p[1], p[2] + 0.14], 0.035), M('#f4f0e8', 'p')); }
    },
    // рулет: цилиндр, внутри — спираль (мак, начинка)
    roll(B, o) {
      B.cut(2.0, -0.2, 0.4);
      B.eat(cylY(0, 0, -0.6, 2.0, 0.4), M(o.c, 'l'), M(o.i, 'c'), [-0.42, -0.62, -0.42, 0.42, 2.02, 0.42]);
      if (o.glaze) for (let k = 0; k < 5; k++) B.eat(capsule([-0.38, 0.2 + k * 0.38, 0.2], [0.38, 0.35 + k * 0.38, 0.22], 0.04, 0.04), M(o.glaze, 'p'));
    },
    // пирожок: овал со швом-«косичкой»
    patty(B, o) {
      B.cut(1.95, 0.1, 0.45);
      B.eat(wob(ell([0, 0.85, 0], [0.48, 1.05, 0.36]), 0.015, 7, 0.4), M(o.c || '#c07a34', 'g'), M(o.i || '#e8d0a0', 'c'), [-0.5, -0.25, -0.4, 0.5, 1.95, 0.4]);
      for (let k = 0; k < 8; k++) B.eat(sphere([0.42 * Math.sin(k * 0.37 - 1.3) * 0.2, -0.05 + k * 0.26, 0.33], 0.07), M(o.c || '#c07a34', 'g'));
    },
    // бутерброд: хлеб, сыр, колбаса, зелень — слоями
    sandwich(B, o) {
      B.cut(1.9, 0.0, 0.5);
      B.eat(rbox([0, 0.75, -0.2], [0.5, 1.05, 0.11], 0.08), M('#b87838', 'l'), M('#ead2a0', 'c'));
      B.eat(rbox([0.02, 0.8, -0.05], [0.47, 1.0, 0.04], 0.03), M('#e8c040', 'p'));
      for (let k = 0; k < 3; k++) B.eat(cylZ(0.05 + (k - 1) * 0.12, 0.3 + k * 0.55, -0.01, 0.05, 0.33), M('#b04040', 'p'), M('#d07070', 'p'));
      B.eat(wob(rbox([0.06, 0.95, 0.09], [0.56, 0.85, 0.018], 0.015), 0.012, 9, 1), LEAF);
      B.eat(rbox([0, 0.75, 0.23], [0.5, 1.05, 0.11], 0.08), M('#c08040', 'l'), M('#ead2a0', 'c'));
    },
    // рыба: держат за хвост; внутри — хребет с рёбрами (показывается, когда объедаешь)
    fish(B, o) {
      const l = o.l || 2.6, r = o.r || 0.42, th = o.th || 0.17, y0 = -0.35, cy = y0 + l / 2;
      B.cut(y0 + l, y0 + 0.15, r * 0.9);
      // хребет и рёбра — не едят
      B.keep(capsule([0, y0 - 0.1, 0], [0, y0 + l - 0.45, 0], 0.05, 0.04), BONE);
      for (let k = 0; k < 9; k++) { const y = y0 + 0.4 + k * (l - 0.9) / 9, hw = r * 0.82 * Math.sqrt(Math.max(0, 1 - ((y - cy) / (l / 2)) ** 2)); for (const s of [-1, 1]) B.keep(capsule([0, y, 0], [s * hw, y - 0.14, s * 0.02], 0.028, 0.016), BONE); }
      B.keep(slab([[0, y0 + 0.08], [-0.5, y0 - 0.55], [0, y0 - 0.32], [0.5, y0 - 0.55]], 0, 0.025, 0.012), M(o.fin || o.c, 'p'));
      // тело, брюшко, плавники, глаз
      const body = ell([0, cy, 0], [r, l / 2, th]);
      B.eat(body, M(o.c, o.dry ? 'l' : 'g'), M(o.i, 'c'), [-r, y0, -th, r, y0 + l, th]);
      B.eat(ell([-r * 0.32, cy + 0.05, 0], [r * 0.7, l * 0.42, th * 1.04]), M(o.belly || o.c, o.dry ? 'l' : 'g'), M(o.i, 'c'));
      B.eat(slab([[r * 0.7, cy - 0.3], [r * 1.25, cy - 0.1], [r * 1.15, cy + 0.35], [r * 0.75, cy + 0.45]], 0, 0.025, 0.012), M(o.fin || o.c, 'p'));
      const ey = y0 + l - r * 0.75;
      for (const s of [-1, 1]) { B.eat(sphere([r * 0.25, ey, s * th * 0.82], 0.075), M('#f0e8d0', 'p')); B.eat(sphere([r * 0.27, ey, s * th * 0.92], 0.04), M('#101010', 'g')); }
      B.eat(capsule([-r * 0.5, ey - 0.22, th * 0.85], [r * 0.6, ey - 0.3, th * 0.85], 0.02, 0.02), M(o.gill || '#5a3a30', 'p'));
      if (o.grill) for (let k = 0; k < 4; k++) B.eat(capsule([-r * 0.8, cy - 0.6 + k * 0.38, th * 0.85], [r * 0.8, cy - 0.35 + k * 0.38, th * 0.85], 0.03, 0.03), M('#3a2010', 'l'));
    },
    // угорь: длинный, изогнутый
    eel(B, o) {
      B.cut(2.6, -0.1, 0.25);
      const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push([Math.sin(t * 5.2) * 0.28, -0.7 + t * 3.3, Math.cos(t * 4) * 0.05]); }
      B.keep(capsule([0, -0.6, 0], [0, 2.4, 0], 0.03, 0.03), BONE);
      const segs = []; for (let i = 0; i < 12; i++) segs.push(capsule(pts[i], pts[i + 1], 0.12 + i * 0.008, 0.12 + (i + 1) * 0.008));
      B.eat(U(...segs), M(o.c, 'g'), M(o.i, 'c'));
      if (o.slices) for (let k = 0; k < 5; k++) B.eat(cylY(pts[k * 2 + 2][0], pts[k * 2 + 2][2], pts[k * 2 + 2][1] - 0.04, pts[k * 2 + 2][1] + 0.04, 0.23), M('#3a2010', 'l'));
    },
    // раки: хвост — к рту, панцирь и клешни остаются
    crayfish(B, o) {
      B.cut(2.0, 0.55, 0.3);
      B.keep(ell([0, 0.25, 0], [0.32, 0.55, 0.28]), M(o.c, 'g'));
      for (const s of [-1, 1]) { B.keep(capsule([s * 0.2, 0.0, 0], [s * 0.6, -0.5, 0.1], 0.07, 0.09), M(o.c, 'g')); B.keep(ell([s * 0.72, -0.75, 0.12], [0.16, 0.3, 0.1]), M(o.c, 'g')); B.keep(capsule([0.05 * s, -0.3, 0.2], [s * 0.5, -1.4, 0.3], 0.012, 0.006), M(o.c, 'p')); }
      for (let k = 0; k < 6; k++) B.eat(ell([0, 0.9 + k * 0.2, 0], [0.26 - k * 0.025, 0.14, 0.22 - k * 0.02]), M(o.c, 'g'), M('#f4e0d0', 'c'));
      B.eat(slab([[0, 2.0], [-0.3, 2.25], [0.3, 2.25]], 0, 0.04, 0.02), M(o.c, 'p'));
    },
    // кусок мяса на кости: под мясом — кость с суставом
    drum(B, o) {
      const s = o.s || 1, my = 1.25 * s;
      B.cut(my + 0.85 * s, 0.75, 0.5 * s);
      B.keep(capsule([0, -0.95, 0], [0, my + 0.5 * s, 0], 0.11 * s, 0.12 * s), BONE);
      for (const x of [-1, 1]) B.keep(sphere([x * 0.1 * s, -1.0, 0], 0.13 * s), BONE);
      B.eat(wob(SU(0.25, ell([0, my, 0], [0.55 * s, 0.85 * s, 0.48 * s]), capsule([0, my - 0.7 * s, 0], [0, 0.45, 0], 0.3 * s, 0.13 * s)), 0.03, 7, 0.9), M(o.c, o.raw ? 'g' : 'l'), M(o.i, 'c'));
      if (o.grill) for (let k = 0; k < 3; k++) B.eat(capsule([-0.45 * s, my - 0.35 * s + k * 0.32 * s, 0.42 * s], [0.45 * s, my - 0.15 * s + k * 0.32 * s, 0.4 * s], 0.035, 0.035), M('#2a1408', 'l'));
      if (o.fat) B.eat(ell([0.25 * s, my + 0.2, 0.3 * s], [0.2 * s, 0.45 * s, 0.2 * s]), M(o.fat, 'p'));
    },
    // лягушачьи лапки — две косточки
    legs(B, o) {
      B.cut(1.8, 0.4, 0.35);
      for (const s of [-1, 1]) {
        B.keep(capsule([s * 0.05, -0.8, 0], [s * 0.3, 1.6, 0], 0.045, 0.04), BONE);
        B.eat(capsule([s * 0.12, 0.2, 0], [s * 0.3, 1.5, 0.02], 0.2, 0.13), M(o.c, 'l'), M(o.i, 'c'));
        B.eat(capsule([s * 0.3, 1.5, 0.02], [s * 0.4, 1.85, 0.02], 0.1, 0.06), M(o.c, 'l'), M(o.i, 'c'));
      }
    },
    // пласт: сырое мясо, сало — с прожилками жира
    slab(B, o) {
      B.cut(1.85, 0.05, 0.55);
      B.eat(o.block ? rbox([0, 0.7, 0], [0.5, 1.1, 0.24], 0.16) : wob(SU(0.3, ell([0.05, 0.95, 0], [0.55, 0.95, 0.22]), ell([-0.1, 0.2, 0], [0.45, 0.75, 0.2])), 0.05, 4.5, 2.3), M(o.c, o.gl ? 'g' : 'p'), M(o.i || o.c, 'p'), [-0.7, -0.6, -0.3, 0.7, 1.95, 0.3]);
      if (o.fat) { B.eat(wob(capsule([0.5, -0.3, 0], [0.45, 1.75, 0], 0.13, 0.1), 0.03, 6, 1), M(o.fat, 'p'), M(o.fat, 'p')); for (let k = 0; k < 5; k++) B.eat(capsule([-0.45, 0.1 + k * 0.32, 0.19], [0.4, 0.2 + k * 0.32 + hsh(k, 21) * 0.15, 0.19], 0.025, 0.02), M(o.fat, 'p')); }
      if (o.stripe) B.eat(rbox([0, 0.7, 0], [0.57, 1.17, 0.06], 0.03), M(o.stripe, 'p'));
      if (o.salt) for (let k = 0; k < 18; k++) B.eat(sphere([(hsh(k, 22) - 0.5) * 1.0, -0.2 + hsh(k, 23) * 2.0, 0.2], 0.03), M('#f4f4f4', 'p'));
      if (o.rind) B.eat(capsule([-0.58, -0.4, 0], [-0.55, 1.8, 0], 0.1, 0.1), M(o.rind, 'l'));
    },
    // вяленое мясо: скрученная полоса
    strip(B, o) {
      B.cut(2.0, 0.2, 0.32);
      B.eat(twistY(wob(rbox([0, 0.7, 0], [0.32, 1.3, 0.06], 0.05), 0.04, 7, 3), 0.7), M(o.c, 'l'), M(o.i || o.c, 'l'), [-0.4, -0.65, -0.4, 0.4, 2.05, 0.4]);
      if (o.salt) for (let k = 0; k < 12; k++) B.eat(sphere([(hsh(k, 24) - 0.5) * 0.5, -0.2 + hsh(k, 25) * 2.0, (hsh(k, 26) - 0.5) * 0.3], 0.03), M('#f4f4f4', 'p'));
    },
    // колбаса: изогнутая, перетянута бечёвкой на конце
    sausage(B, o) {
      const r = o.r || 0.27;
      B.cut(2.05, -0.1, r);
      const pts = [[0, -0.75, 0], [0.06, 0.2, 0.02], [0.18, 1.1, 0.03], [0.32, 1.85, 0.02]];
      B.eat(U(capsule(pts[0], pts[1], r, r), capsule(pts[1], pts[2], r, r), capsule(pts[2], pts[3], r, r * 0.95)), M(o.c, 'g'), M(o.i, 'p'));
      B.keep(cylY(0, 0, -1.0, -0.85, 0.08), M('#c8b890', 'c'));
      B.keep(capsule([0, -1.0, 0], [-0.1, -1.4, 0.05], 0.025, 0.025), M('#c8b890', 'c'));
      if (o.dots) for (let k = 0; k < 10; k++) B.eat(sphere([(hsh(k, 27) - 0.5) * 0.3, -0.4 + hsh(k, 28) * 2.2, r * 0.6], 0.045), M(o.dots, 'p'));
    },
    // шашлык: палочка с кусками
    skewer(B, o) {
      B.cut(2.3, 0.6, 0.32);
      B.keep(capsule([0, -0.9, 0], [0, 2.55, 0], 0.04, 0.025), STICK);
      const cs = o.cs || [o.c], is = o.is || [o.i];
      for (let k = 0; k < 4; k++) { const y = 0.95 + k * 0.42, c = cs[k % cs.length], i = is[k % is.length]; B.eat(wob(rbox([0, y, 0], [0.3, 0.19, 0.26], 0.1), 0.035, 9, k), M(c, 'l'), M(i, 'c')); }
    },
    // плод: яблоко, груша, кактус, репа; внутри — сердцевина
    fruit(B, o) {
      const r = o.r || 0.6, cy = 0.2 + r * 0.92, pear = o.pear;
      B.cut(cy + r * (pear ? 1.6 : 1.0), cy - r * 0.45, r * 0.85);
      if (o.core !== false) {
        B.keep(capsule([0, cy - r * 0.6, 0], [0, cy + r * (pear ? 1.3 : 0.6), 0], 0.12, 0.08), M(o.coreC || '#e8d8a0', 'p'));
        for (let k = 0; k < 4; k++) { const a = k / 4 * 6.28; B.keep(ell([Math.cos(a) * 0.1, cy, Math.sin(a) * 0.1], [0.04, 0.07, 0.04]), M('#3a2010', 'g')); }
      }
      const body = pear ? SU(0.25, sphere([0, cy, 0], r), sphere([0, cy + r * 0.95, 0], r * 0.55)) : ell([0, cy, 0], [r, r * 0.92, r]);
      const dimple = o.root ? body : cutOut(body, sphere([0, cy + r * (pear ? 1.55 : 1.02), 0], r * 0.22));
      B.eat(wob(dimple, 0.01, 8, 1.7), M(o.c, o.matte ? 'l' : 'g'), M(o.i, 'p'), [-r, cy - r, -r, r, cy + r * (pear ? 1.6 : 1), r]);
      if (o.blush) B.eat(ell([r * 0.35, cy + r * 0.2, r * 0.5], [r * 0.5, r * 0.5, r * 0.45]), M(o.blush, 'g'), M(o.i, 'p'));
      if (o.spikes) for (let k = 0; k < 16; k++) { const a = hsh(k, 29) * 6.28, e = (hsh(k, 30) - 0.5) * 2.4; B.eat(sphere([Math.cos(a) * Math.cos(e) * r, cy + Math.sin(e) * r * 0.92, Math.sin(a) * Math.cos(e) * r], 0.04), M(o.spikes, 'p')); }
      if (!o.root) { B.eat(capsule([0, cy + r * (pear ? 1.45 : 0.8), 0], [0.08, cy + r * (pear ? 1.85 : 1.25), 0.02], 0.03, 0.025), WOODD); if (o.leaf) B.eat(ell([0.2, cy + r * (pear ? 1.75 : 1.12), 0.02], [0.2, 0.06, 0.1]), LEAF); }
      if (o.root) { for (let k = 0; k < 5; k++) { const a = (k / 5 - 0.5) * 1.2; B.keep(capsule([0, cy - r * 0.8, 0], [Math.sin(a) * 0.4, -0.9, Math.cos(k * 1.3) * 0.15], 0.07, 0.03), M(o.leaves || '#4e8a34', 'p')); } B.eat(capsule([0, cy + r * 0.8, 0], [0.04, cy + r * 1.2, 0], 0.05, 0.015), M('#8a6a40', 'p')); }
      if (o.stick) B.keep(capsule([0, -0.9, 0], [0, cy + 0.2, 0], 0.05, 0.05), STICK);
    },
    // корешок / луковица / водоросли
    root(B, o) {
      B.cut(2.1, 0.2, 0.26);
      if (o.onion) {
        for (let k = 0; k < 4; k++) B.keep(capsule([(k - 1.5) * 0.06, -0.9, 0], [(k - 1.5) * 0.18, 0.7, 0.03 * k], 0.05, 0.04), M('#5a9a3a', 'p'));
        B.eat(SU(0.2, sphere([0, 1.35, 0], 0.42), capsule([0, 0.7, 0], [0, 1.2, 0], 0.12, 0.25)), M('#f0ece0', 'g'), M('#f8f4ea', 'p'));
        B.eat(capsule([0, 1.75, 0], [0.03, 1.95, 0], 0.06, 0.02), M('#c8b890', 'p'));
        return;
      }
      if (o.weed) { for (let k = 0; k < 3; k++) { const x0 = (k - 1) * 0.18; const segs = []; for (let i = 0; i < 8; i++) segs.push(capsule([x0 + Math.sin(i * 1.4 + k) * 0.18, -0.7 + i * 0.36, (k - 1) * 0.05], [x0 + Math.sin((i + 1) * 1.4 + k) * 0.18, -0.7 + (i + 1) * 0.36, (k - 1) * 0.05], 0.09, 0.09)); B.eat(U(...segs), M(o.c, 'g'), M(o.i || o.c, 'g')); } return; }
      const pts = []; for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push([Math.sin(t * 4 + 1) * 0.08 * (o.gnarl || 1), -0.8 + t * 2.85, Math.cos(t * 3) * 0.05]); }
      const segs = []; for (let i = 0; i < 6; i++) segs.push(capsule(pts[i], pts[i + 1], (o.r || 0.24) * (1 - i * 0.11), (o.r || 0.24) * (1 - (i + 1) * 0.11)));
      B.eat(wob(U(...segs), 0.02, 13, 0.3), M(o.c, 'l'), M(o.i, 'p'));
      if (o.hairs) for (let k = 0; k < 6; k++) { const p = pts[1 + (k % 5)]; B.eat(capsule(p, [p[0] + (k % 2 ? 0.3 : -0.3), p[1] + 0.15, p[2]], 0.012, 0.006), M(o.c, 'p')); }
      if (o.top) for (let k = 0; k < 3; k++) B.keep(capsule([0, -0.8, 0], [(k - 1) * 0.3, -1.4, 0.1], 0.06, 0.03), M(o.top, 'p'));
    },
    // гриб: ножка в кулаке, шляпка сверху
    mush(B, o) {
      const r = o.r || 0.62;
      B.cut(1.75, 0.45, r * 0.8);
      B.eat(wob(capsule([0, -0.5, 0], [0, 1.15, 0], o.stem || 0.22, (o.stem || 0.22) * 0.8), 0.015, 9, 0.6), M(o.sc || '#ece4d0', 'p'), M('#f4f0e4', 'p'));
      const cap = cutOut(ell([0, 1.3, 0], [r, r * 0.55, r]), sphere([0, 0.55, 0], r * 0.85));
      B.eat(cap, M(o.c, 'g'), M('#f0ead8', 'p'), [-r, 0.9, -r, r, 1.65, r]);
      if (o.gills) B.eat(cylY(0, 0, 1.08, 1.14, r * 0.95), M(o.gills, 'p'));
      if (o.warts) for (let k = 0; k < 10; k++) { const a = hsh(k, 31) * 6.28, e = 0.35 + hsh(k, 32) * 0.9; B.eat(sphere([Math.cos(a) * Math.cos(e) * r * 0.95, 1.3 + Math.sin(e) * r * 0.55, Math.sin(a) * Math.cos(e) * r * 0.95], 0.06), M('#f4f0e8', 'p')); }
      if (o.ring) B.eat(cylY(0, 0, 0.62, 0.7, 0.3), M('#f4f0e8', 'p'));
    },
    // гроздь: несколько грибов, ягод на веточке
    bunch(B, o) {
      B.cut(1.8, 0.5, 0.6);
      for (let k = 0; k < 3; k++) {
        const x = (k - 1) * 0.42, h = 1.1 + (k % 2) * 0.35, r = 0.32 + (k % 2) * 0.08;
        B.eat(capsule([x * 0.3, -0.6, 0], [x, h, 0.05 * k], 0.12, 0.1), M('#ece0c8', 'p'), M('#f4efe0', 'p'));
        B.eat(cutOut(ell([x, h + 0.12, 0.05 * k], [r, r * 0.6, r]), sphere([x, h - 0.3, 0.05 * k], r * 0.85)), M(o.c, 'g'), M('#f0ead8', 'p'));
      }
    },
    // горсть в листе или кульке: ягоды, орехи, семечки, конфеты
    heap(B, o) {
      B.cut(1.55, 0.6, 0.6);
      // кулёк или лист
      if (o.cone === 'leaf') { B.keep(cutOut(ell([0, 0.75, 0], [0.75, 0.5, 0.72]), U(ell([0, 0.82, 0], [0.69, 0.45, 0.66]), (x, y) => 0.95 - y)), LEAF); B.keep(capsule([0, 0.3, 0], [0, -0.9, 0], 0.05, 0.04), M('#3a6a24', 'p')); for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28; B.keep(capsule([0, 0.3, 0], [Math.cos(a) * 0.7, 0.92, Math.sin(a) * 0.68], 0.02, 0.015), M('#8ab860', 'p')); } }
      else B.keep(cutOut(capsule([0, -0.9, 0], [0, 0.85, 0], 0.08, 0.6), sphere([0, 1.25, 0.05], 0.55)), M(o.cone === 'paper' ? '#d8c8a0' : '#a8885a', 'c'));
      const n = o.n || 18, pr = o.pr || 0.15;
      for (let k = 0; k < n; k++) {
        const a = hsh(k, 33) * 6.28, rr = Math.sqrt(hsh(k, 34)) * 0.5, y = 0.75 + (1 - rr / 0.5) * 0.55 * hsh(k, 35) + (k / n) * 0.35;
        const p = [Math.cos(a) * rr, y, Math.sin(a) * rr * 0.8];
        const c = o.cs ? o.cs[k % o.cs.length] : o.c;
        const f = o.long ? ell(p, [pr * 0.6, pr * 1.25, pr * 0.55]) : o.flat ? ell(p, [pr * 0.55, pr, pr * 0.3]) : sphere(p, pr * (0.85 + hsh(k, 36) * 0.3));
        B.piece(f, M(c, o.matte ? 'l' : 'g'), y, boxAt(p, pr * 1.4 + 0.05));
        if (o.cap) B.piece(cutOut(sphere([p[0], p[1] + pr * 0.45, p[2]], pr * 0.8), sphere([p[0], p[1] - pr * 0.1, p[2]], pr * 0.85)), M(o.cap, 'l'), y, boxAt(p, pr * 1.4 + 0.05));
        if (o.drupe) for (let q = 0; q < 4; q++) { const aa = q / 4 * 6.28; B.piece(sphere([p[0] + Math.cos(aa) * pr * 0.6, p[1] + 0.03, p[2] + Math.sin(aa) * pr * 0.6], pr * 0.45), M(c, 'g'), y, boxAt(p, pr * 1.4 + 0.05)); }
      }
    },
    // яйцо; варёное — белок и желток внутри
    egg(B, o) {
      B.cut(1.75, 0.35, 0.38);
      B.eat(ell([0, 1.05, 0], [0.42, 0.6, 0.42]), M(o.c, o.gold ? 'g' : 'p'), M(o.i || '#f4f0e4', 'p'), [-0.43, 0.43, -0.43, 0.43, 1.66, 0.43]);
      if (o.yolk) B.eat(sphere([0, 0.98, 0], 0.24), M(o.yolk, 'p'));
      if (o.speck) for (let k = 0; k < 12; k++) { const a = hsh(k, 37) * 6.28, e = (hsh(k, 38) - 0.5) * 2.6; B.eat(sphere([Math.cos(a) * Math.cos(e) * 0.42, 1.05 + Math.sin(e) * 0.6, Math.sin(a) * Math.cos(e) * 0.42], 0.04), M(o.speck, 'p')); }
    },
    // студень, медуза: купол
    jelly(B, o) {
      B.cut(1.75, 0.6, 0.6);
      B.eat(wob(ell([0, 1.15, 0], [0.7, 0.6, 0.7]), 0.03, 6, 1.1), M(o.c, o.glow ? 'e' : 'g'), M(o.i || o.c, o.glow ? 'e' : 'g'), [-0.75, 0.5, -0.75, 0.75, 1.8, 0.75]);
      if (o.stars) for (let k = 0; k < 14; k++) { const a = hsh(k, 50) * 6.28, e = (hsh(k, 51) - 0.3) * 1.4; B.eat(sphere([Math.cos(a) * Math.cos(e) * 0.68, 1.15 + Math.sin(e) * 0.58, Math.sin(a) * Math.cos(e) * 0.68], 0.05 + hsh(k, 52) * 0.04), M(o.stars, 'e')); }
      if (o.tent) for (let k = 0; k < 6; k++) B.keep(capsule([(k - 2.5) * 0.18, 0.65, 0.1], [(k - 2.5) * 0.25, -0.6 - (k % 2) * 0.3, 0.2], 0.03, 0.015), M(o.c, 'g'));
    },
    // солёный огурец
    pickle(B, o) {
      B.cut(1.95, 0.0, 0.3);
      let f = capsule([0, -0.7, 0], [0.06, 1.75, 0], 0.3, 0.28);
      const bumps = []; for (let k = 0; k < 14; k++) { const a = hsh(k, 39) * 6.28, y = -0.5 + hsh(k, 40) * 2.2; bumps.push(sphere([Math.cos(a) * 0.29, y, Math.sin(a) * 0.29], 0.06)); }
      f = SU(0.05, f, ...bumps);
      B.eat(f, M(o.c || '#5a7a2a', 'g'), M(o.i || '#b8c890', 'p'));
      if (o.dill) for (let k = 0; k < 3; k++) B.eat(capsule([0.3, 0.2 + k * 0.5, 0.2], [0.5, 0.45 + k * 0.5, 0.25], 0.02, 0.01), M('#3a6a20', 'p'));
    },
    // горелое: чёрный ком с тлеющими прожилками
    lump(B, o) {
      B.cut(1.7, 0.45, 0.55);
      B.eat(wob(sphere([0, 1.05, 0], 0.6), 0.09, 6, 2.7), M(o.c, 'l'), M(o.i || o.c, 'l'), [-0.75, 0.3, -0.75, 0.75, 1.8, 0.75]);
      if (o.ember) for (let k = 0; k < 5; k++) { const a = hsh(k, 41) * 6.28; B.eat(capsule([Math.cos(a) * 0.5, 0.8 + hsh(k, 42) * 0.5, Math.sin(a) * 0.5], [Math.cos(a + 0.4) * 0.55, 0.9 + hsh(k, 43) * 0.5, Math.sin(a + 0.4) * 0.55], 0.03, 0.03), M(o.ember, 'e')); }
    },
    // соты: шестигранные ячейки
    comb(B, o) {
      B.cut(1.9, 0.2, 0.5);
      let f = rbox([0, 0.75, 0], [0.55, 1.1, 0.2], 0.06);
      for (let j = 0; j < 7; j++) for (let i = -2; i <= 2; i++) { const x = i * 0.22 + (j % 2) * 0.11, y = -0.2 + j * 0.3; f = cutOut(f, cylZ(x, y, 0.12, 0.4, 0.085)); }
      B.eat(f, M(o.c || '#d89a28', 'g'), M('#f0c060', 'g'), [-0.6, -0.4, -0.25, 0.6, 1.9, 0.25]);
      B.eat(rbox([0, 0.75, 0.0], [0.5, 1.05, 0.12], 0.04), M('#f0b030', 'g'));
    },
    // леденец на палочке: петушок
    candy(B, o) {
      B.cut(2.1, 0.9, 0.45);
      B.keep(capsule([0, -0.9, 0], [0, 1.0, 0], 0.045, 0.04), STICK);
      const c = M(o.c || '#d0401a', 'g');
      B.eat(U(slab([[-0.45, 0.85], [0.35, 0.85], [0.55, 1.4], [0.2, 1.75], [-0.1, 1.6], [-0.55, 1.35]], 0, 0.08, 0.05), sphere([0.3, 1.85, 0], 0.2), slab([[-0.4, 1.3], [-0.85, 1.75], [-0.75, 1.15]], 0, 0.06, 0.04)), c, c);
      for (let k = 0; k < 3; k++) B.eat(sphere([0.2 + k * 0.1, 2.06 + (k % 2) * 0.05, 0], 0.08), c);
      B.eat(sphere([0.36, 1.88, 0.12], 0.035), M('#2a0a08', 'g'));
    },
    // миска: ложка, уровень падает; o.fill — цвет, o.lumps — куски, o.pan — сковородка, o.axe — топор
    bowl(B, o) {
      const c = [0, 1.55, 0], R = o.R || 0.92;
      const L = [1.5, 1.28, 1.05, 0.82][B.st];
      // сама миска: полушар-оболочка на ножке
      const shell = (x, y, z) => Math.max(Math.abs(Math.hypot(x - c[0], y - c[1], z - c[2]) - R + 0.05) - 0.05, y - c[1]);
      if (o.pan) { B.keep(cutOut(cylY(0, 0, 0.75, 1.3, R), cylY(0, 0, 0.85, 1.4, R - 0.08)), IRON); B.keep(capsule([R - 0.05, 1.1, 0], [R + 1.1, 0.9, 0], 0.08, 0.08), WOODD); }
      else { B.keep(shell, o.clay ? CLAY : WOOD, [-R - 0.05, c[1] - R - 0.05, -R - 0.05, R + 0.05, c[1] + 0.05, R + 0.05]); B.keep(cylY(0, 0, 0.55, 0.72, 0.36), o.clay ? CLAY : WOOD); B.keep(torusY([0, c[1] - 0.02, 0], R - 0.04, 0.055), o.clay ? CLAY : WOODD); }
      // что в миске
      const fy = o.pan ? Math.min(L, 1.12) - 0.15 * B.st : L, inner = o.pan ? cylY(0, 0, 0.8, 1.35, R - 0.1) : sphere(c, R - 0.09);
      if (B.st < 3 || o.pan) { const mound = o.mound && !B.st ? 0.18 : 0; const fill = (x, y, z) => Math.max(inner(x, y, z), y - fy - mound * Math.max(0, 1 - Math.hypot(x, z) / (R * 0.9))); B.add(o.mound ? wob(fill, 0.02, 14, 0.5) : fill, M(o.fill, o.thin ? 'g' : 'l'), null); }
      else B.add((x, y, z) => Math.max(inner(x, y, z), y - (c[1] - R + 0.16)), M(o.fill, 'g'), null);
      const n = o.lumps ? o.lumps.length * 3 : 0;
      for (let k = 0; k < n && B.st < 3; k++) { const a = hsh(k, 44) * 6.28, rr = Math.sqrt(hsh(k, 45)) * (R - 0.3), lc = o.lumps[k % o.lumps.length]; const p = [Math.cos(a) * rr, fy + 0.02, Math.sin(a) * rr]; B.add(o.dumpling ? ell(p, [0.2, 0.1, 0.14]) : wob(sphere(p, o.lumpR || 0.12), 0.02, 12, k), M(lc, o.dumpling ? 'p' : 'l'), null); }
      if (o.beads && B.st < 3) for (let k = 0; k < 26; k++) { const a = hsh(k, 46) * 6.28, rr = Math.sqrt(hsh(k, 47)) * (R - 0.25); B.add(sphere([Math.cos(a) * rr, fy + 0.03, Math.sin(a) * rr], 0.06), M(o.beads, 'g'), null); }
      // ложка
      if (!o.noSpoon) { B.keep(capsule([0.2, fy, 0.15], [0.85, 2.55, 0.45], 0.05, 0.06), WOODD); B.keep(ell([0.12, fy - 0.02, 0.1], [0.2, 0.08, 0.28]), WOODD); }
      if (o.axe) { B.keep(slab([[-0.2, 1.3], [0.35, 1.25], [0.45, 2.0], [-0.3, 2.05]], 0.1, 0.06, 0.02), IRON); B.keep(capsule([0.0, 1.9, 0.1], [-0.6, 2.6, 0.2], 0.07, 0.07), WOODD); }
    },
    // котёл с варевом: котелок (медь, дужка), казан (чугун, ушки), горшок (глина) — едят прямо из него
    cauldron(B, o) {
      const k = o.kind || 'pot', R = k === 'kazan' ? 1.3 : k === 'clay' ? 0.95 : 1.1, c1 = k === 'kazan' ? 1.35 : 1.6;
      const L = [c1 - 0.18, c1 - 0.4, c1 - 0.62, 0.55][B.st];
      const mat = k === 'kazan' ? M('#2e2c2c', 'g') : k === 'clay' ? CLAY : M('#a8603a', 'g');
      const body = k === 'kazan'
        ? (x, y, z) => Math.max(Math.abs(Math.hypot(x, (y - c1) * 1.35, z) - R) - 0.07, y - c1)
        : k === 'clay'
          ? (x, y, z) => { const rr = R * (0.78 + 0.32 * Math.sin(clamp((y - 0.2) / 1.6, 0, 1) * 3.0)); return Math.max(Math.abs(Math.hypot(x, z) - rr) - 0.07, Math.max(0.2 - y, y - c1)); }
          : (x, y, z) => Math.max(Math.abs(Math.hypot(x, Math.min(0, y - 0.95) * 1.2, z) - R) - 0.06, Math.max(0.25 - y, y - c1));
      B.keep(body, mat, [-R - 0.2, 0, -R - 0.2, R + 0.2, c1 + 0.1, R + 0.2]);
      B.keep(torusY([0, c1, 0], R - 0.02, 0.07), k === 'clay' ? M('#8a4424', 'l') : mat);
      if (k === 'pot') { B.keep((x, y, z) => Math.hypot(Math.hypot(x, y - c1) - R * 1.02, z) - 0.035, IRON, [-R - 0.1, c1 - 0.1, -0.1, R + 0.1, c1 + R + 0.1, 0.1]); }
      if (k === 'kazan') for (const sx of [-1, 1]) B.keep(torusZ([sx * (R + 0.08), c1 - 0.08, 0], 0.16, 0.05), mat);
      if (k === 'clay') B.keep(torusY([0, c1 - 0.25, 0], R * 0.95, 0.04), M('#6a3018', 'l'));
      // варево: уровень падает от ложки к ложке
      const inner = k === 'kazan' ? (x, y, z) => Math.hypot(x, (y - c1) * 1.35, z) - R + 0.09 : (x, y, z) => Math.hypot(x, z) - R + 0.1;
      if (B.st < 3) {
        const mound = o.mound && !B.st ? 0.16 : 0;
        const fill = (x, y, z) => Math.max(inner(x, y, z), Math.max(0.3 - y, y - L - mound * Math.max(0, 1 - Math.hypot(x, z) / R)));
        B.add(o.mound ? wob(fill, 0.02, 14, 0.5) : fill, M(o.fill, o.thin ? 'g' : 'l'), null);
        const n = o.lumps ? o.lumps.length * 4 : 0;
        for (let q = 0; q < n; q++) { const a = hsh(q, 54) * 6.28, rr = Math.sqrt(hsh(q, 55)) * (R - 0.35); B.add(wob(sphere([Math.cos(a) * rr, L + 0.02, Math.sin(a) * rr], 0.13), 0.02, 12, q), M(o.lumps[q % o.lumps.length], 'l'), null); }
      } else B.add((x, y, z) => Math.max(inner(x, y, z), Math.max(0.3 - y, y - 0.42)), M(o.fill, 'g'), null);
      // половник в котле
      if (!o.noSpoon) { B.keep(capsule([0.25, L, 0.2], [0.95, c1 + 1.0, 0.5], 0.05, 0.06), WOODD); B.keep(ell([0.18, L - 0.02, 0.14], [0.24, 0.1, 0.3]), WOODD); }
    },
    // горшочек / банка: мёд, маринады
    jar(B, o) {
      const L = [1.55, 1.3, 1.05, 0.7][B.st];
      const g = o.glass;
      B.keep(cutOut(SU(0.15, cylY(0, 0, 0.45, 1.6, 0.62), cylY(0, 0, 1.5, 1.85, 0.5)), cylY(0, 0, 0.55, 1.95, g ? 0.54 : 0.44)), g ? GLASS : CLAY, [-0.7, 0.4, -0.7, 0.7, 1.9, 0.7]);
      B.keep(torusY([0, 1.85, 0], 0.48, 0.05), g ? GLASS : CLAY);
      B.add((x, y, z) => Math.max(cylY(0, 0, 0.56, 1.9, g ? 0.53 : 0.5)(x, y, z), y - L), M(o.fill, 'g'), null);
      if (o.lumps) for (let k = 0; k < 6; k++) { const y = 0.75 + k * 0.17; if (y > L) break; B.add(sphere([(hsh(k, 48) - 0.5) * 0.6, y, (hsh(k, 49) - 0.5) * 0.6], 0.16), M(o.lumps, 'g'), null); }
      if (o.dipper) { B.keep(capsule([0.1, L - 0.3, 0], [0.55, 2.55, 0.2], 0.05, 0.05), WOODD); for (let k = 0; k < 3; k++) B.keep(torusY([0.13, L - 0.3 + k * 0.1, 0.01], 0.12, 0.04), WOODD); }
      if (o.cloth) B.keep(cylY(0, 0, 1.6, 1.68, 0.66), M(o.cloth, 'c'));
    },
  };
  // ---------- посуда для питья: L — уровень по стадии ----------
  const lv = (st, a, b) => a - (a - b) * st / 3;
  const VS = {
    // кружка: ручка в кулаке, тело сбоку; пена сверху
    tankard(B, o) {
      const cx = -1.2, L = lv(B.st, 0.68, -0.55);
      B.keep(cylY(0, 0, -0.45, 0.45, 0.1), o.vm || WOOD);
      B.keep(capsule([0, 0.42, 0], [-0.62, 0.48, 0], 0.09, 0.09), o.vm || WOOD); B.keep(capsule([0, -0.42, 0], [-0.62, -0.45, 0], 0.09, 0.09), o.vm || WOOD);
      B.keep(cutOut(cylY(cx, 0, -0.8, 0.75, 0.62), cylY(cx, 0, -0.7, 0.9, 0.53)), o.vm || WOOD, [cx - 0.65, -0.81, -0.65, cx + 0.65, 0.76, 0.65]);
      for (const y of [-0.55, 0.45]) B.keep(cylY(cx, 0, y - 0.06, y + 0.06, 0.65), IRON);
      B.add(cylY(cx, 0, -0.7, L, 0.54), M(o.liq, 'g'), null);
      if (o.foam && B.st < 3) B.add(wob(cylY(cx, 0, L - 0.02, L + (B.st ? 0.08 : 0.24), 0.55 + (B.st ? 0 : 0.04)), 0.03, 11, 1), M(o.foam, 'p'), null);
    },
    // чашка/кружечка с ручкой: чай, сбитень, морс
    cup(B, o) {
      const cx = -0.95, L = lv(B.st, 0.5, -0.4);
      B.keep(torusZ([-0.42, 0, 0], 0.32, 0.075), o.vm || CLAY);
      B.keep(cutOut(SU(0.1, cylY(cx, 0, -0.55, 0.6, 0.5), cylY(cx, 0, -0.6, -0.5, 0.36)), cylY(cx, 0, -0.45, 0.8, 0.43)), o.vm || CLAY, [cx - 0.55, -0.62, -0.55, cx + 0.55, 0.62, 0.55]);
      B.keep(torusY([cx, 0.58, 0], 0.47, 0.04), o.rim || o.vm || CLAY);
      if (o.band) B.keep(cylY(cx, 0, 0.05, 0.15, 0.51), M(o.band, 'p'));
      B.add(cylY(cx, 0, -0.45, L, 0.44), M(o.liq, 'g'), null);
      if (o.slice && B.st < 2) B.add(cylY(cx + 0.12, 0.05, L, L + 0.05, 0.17), M(o.slice, 'p'), null);
    },
    // кувшин: молоко, кумыс
    jug(B, o) {
      const cx = -1.15, L = lv(B.st, 0.95, -0.5);
      B.keep(capsule([0, 0.75, 0], [-0.6, 0.9, 0], 0.09, 0.09), o.vm || CLAY); B.keep(capsule([0, -0.4, 0], [-0.6, -0.55, 0], 0.09, 0.09), o.vm || CLAY); B.keep(cylY(0, 0, -0.45, 0.8, 0.1), o.vm || CLAY);
      const body = SU(0.25, ell([cx, -0.1, 0], [0.7, 0.75, 0.7]), cylY(cx, 0, 0.3, 1.1, 0.45));
      B.keep(cutOut(body, U(cylY(cx, 0, -0.5, 1.3, 0.38), ell([cx, -0.1, 0], [0.62, 0.67, 0.62]))), o.vm || CLAY, [cx - 0.75, -0.9, -0.75, cx + 0.75, 1.15, 0.75]);
      B.keep(capsule([cx - 0.38, 1.05, 0], [cx - 0.55, 1.18, 0], 0.06, 0.06), o.vm || CLAY);
      if (o.band) B.keep(cylY(cx, 0, -0.05, 0.05, 0.72), M(o.band, 'p'));
      B.add((x, y, z) => Math.max(U(cylY(cx, 0, -0.5, 1.3, 0.37), ell([cx, -0.1, 0], [0.61, 0.66, 0.61]))(x, y, z), y - L), M(o.liq, 'p'), null);
    },
    // бутылка: держат за тулово, горлышко вверх
    bottle(B, o) {
      const L = lv(B.st, 1.15, -0.6), g = o.vm || GLASSG, r = o.r || 0.4;
      B.keep(cutOut(SU(0.25, cylY(0, 0, -0.85, 1.0, r), cylY(0, 0, 1.0, 2.0, 0.14)), U(cylY(0, 0, -0.75, 1.0, r - 0.05), cylY(0, 0, 0.9, 2.1, 0.09))), g, [-r - 0.05, -0.9, -r - 0.05, r + 0.05, 2.05, r + 0.05]);
      B.keep(torusY([0, 1.95, 0], 0.14, 0.045), g);
      B.add((x, y, z) => Math.max(U(cylY(0, 0, -0.74, 1.0, r - 0.055), cylY(0, 0, 0.9, 2.0, 0.085))(x, y, z), y - L), M(o.liq, o.glow ? 'e' : 'g'), null);
      if (B.st === 0 && o.cork !== false) B.keep(cylY(0, 0, 1.92, 2.2, 0.1), M('#9a7a4a', 'w'));
      if (o.label) B.keep(cutOut(cylY(0, 0, -0.3, 0.4, r + 0.01), cylY(0, 0, -0.4, 0.5, r - 0.02)), M(o.label, 'c'));
      if (o.wick) B.keep(capsule([0, 2.1, 0], [0.05, 2.45, 0.02], 0.03, 0.02), M('#e8e0c8', 'c'));
    },
    // кубок: ножка в кулаке, чаша сверху
    goblet(B, o) {
      const L = lv(B.st, 1.88, 1.05), m = o.vm || M('#c8a040', 'g');
      B.keep(cylY(0, 0, -0.9, 0.8, 0.09), m); B.keep(cylY(0, 0, -1.0, -0.88, 0.42), m); B.keep(sphere([0, 0.15, 0], 0.15), m);
      B.keep(cutOut(ell([0, 1.45, 0], [0.55, 0.75, 0.55]), U(ell([0, 1.5, 0], [0.48, 0.7, 0.48]), (x, y) => 1.95 - y)), m, [-0.6, 0.75, -0.6, 0.6, 1.98, 0.6]);
      B.add((x, y, z) => Math.max(ell([0, 1.5, 0], [0.47, 0.69, 0.47])(x, y, z), y - L), M(o.liq, o.glow ? 'e' : 'g'), null);
      if (o.gem) B.keep(sphere([0, 1.2, 0.53], 0.08), M(o.gem, 'g'));
    },
    // рог: широкий край — ко рту
    horn(B, o) {
      const hp = [[0, -0.8, 0], [0, 0.1, 0], [0.08, 0.75, 0], [0.33, 1.25, 0], [0.72, 1.58, 0], [1.18, 1.72, 0]];
      for (let i = 0; i < hp.length - 1; i++) B.keep(capsule(hp[i], hp[i + 1], 0.14 + i * 0.05, 0.14 + (i + 1) * 0.05), M('#d8c8a0', 'p'));
      for (const i of [1, 3]) B.keep(torusY(hp[i], 0.16 + i * 0.05, 0.04), M('#c8a040', 'g'));
      if (B.st < 3) B.add(sphere([1.2, 1.72, 0], 0.33 - B.st * 0.06), M(o.liq, 'g'), null);
    },
    // ковш: ручка в кулаке, ковшик сверху
    ladle(B, o) {
      const L = lv(B.st, 1.82, 1.32), m = o.vm || BIRCH;
      B.keep(capsule([0, -0.9, 0], [0, 1.3, 0.1], 0.11, 0.09), m);
      B.keep(cutOut(ell([0, 1.65, 0.5], [0.55, 0.38, 0.6]), U(ell([0, 1.72, 0.5], [0.47, 0.32, 0.52]), (x, y) => 1.9 - y)), m, [-0.6, 1.2, -0.15, 0.6, 2.0, 1.15]);
      B.add((x, y, z) => Math.max(ell([0, 1.72, 0.5], [0.46, 0.31, 0.51])(x, y, z), y - L), M(o.liq, 'g'), null);
      B.keep(capsule([0, -0.95, 0], [0, -1.05, 0.05], 0.13, 0.13), m);
    },
    // пиала: кумыс, айран
    piala(B, o) { SH.bowl(B, { fill: o.liq, noSpoon: true, thin: true, clay: true, R: 0.8 }); },
  };

  // ============================================================
  // Что есть что: форма, цвета, как едят (a), что сыплется (fx)
  // ============================================================
  // a: bite — откусывать; toss — закидывать горстью; spoon — ложкой; gulp — глотками; sip — горячее, по глотку; swig — из горла
  const R = {};
  const def = (ids, rec) => { for (const id of ids.split(' ')) R[id] = rec; };
  // хлеб, выпечка
  def('bread', { s: 'loaf', c: '#b8763a', i: '#ecd6a4', cr: ['#c89850', '#e0c080'] });
  def('moon_bread', { s: 'loaf', c: '#c8c4dc', i: '#f2f0fa', cr: ['#d8d8f0', '#ffffff'], r: 0.38 });
  def('moldy_bread', { s: 'loaf', c: '#9a8048', i: '#c8b888', spots: '#6a8a4a', cr: ['#8a9a5a', '#c8b080'] });
  def('rusk', { s: 'brick', c: '#b8783a', i: '#d8b070', h: [0.3, 0.6, 0.18], cr: ['#c89850', '#e0c080'] });
  def('field_rations', { s: 'brick', c: '#8a5a30', i: '#a87850', h: [0.4, 0.55, 0.26], wrap: '#8a8060', cr: ['#8a5a30'] });
  def('pie', { s: 'wedge', c: '#c88a40', i: '#8a2a3a', lattice: 1, cr: ['#d8a060', '#8a2a3a'] });
  def('fish_pie', { s: 'wedge', c: '#c07a34', i: '#e8dcc0', cr: ['#d8a060'] });
  def('surprise_pie', { s: 'wedge', c: '#b8702c', i: '#c86a2a', lattice: 1, cr: ['#d8a060', '#c86a2a'] });
  def('festival_cake', { s: 'wedge', c: '#e8c890', i: '#f4ece0', layers: '#c03050', berry: '#d02040', crust: '#c89050', cr: ['#f4ece0', '#e8c890'] });
  def('meat_pie pirozhki', { s: 'patty', c: '#c07a34', i: '#8a5030', cr: ['#d8a060'] });
  R.pirozhki = Object.assign({}, R.meat_pie, { i: '#c8c890' });
  def('sweet_bun', { s: 'bun', c: '#c8843a', i: '#f0dcb0', glaze: 1, dots: '#f4f0e8', cr: ['#e0c080'] });
  def('kolobok', { s: 'bun', c: '#d08a3a', i: '#f0d8a0', r: 0.6, sq: 0.95, face: 1, cr: ['#e0c080'] });
  def('rice_cake', { s: 'onigiri', cr: ['#f4f0e8'] });
  def('mooncake', { s: 'disc', c: '#b8702c', i: '#6a3a20', r: 0.62, th: 0.24, rim: '#a8602a', pat: '#a8602a', cr: ['#c88a40'] });
  def('gingerbread', { s: 'disc', c: '#9a5a28', i: '#c08a50', r: 0.7, th: 0.12, glaze: 1, pat: '#f0e8d8', cr: ['#a8703a'] });
  def('syrniki', { s: 'disc', c: '#c8843a', i: '#f4ecd0', r: 0.5, th: 0.12, n: 3, cr: ['#e0c080'] });
  def('poppy_roll', { s: 'roll', c: '#b8702c', i: '#2a2a34', glaze: '#f0e8d8', cr: ['#2a2a34', '#c88a40'] });
  def('smoked_eel_roll', { s: 'roll', c: '#c07a34', i: '#6a4a30', cr: ['#d8a060'] });
  def('pretzel', { s: 'pretzel', c: '#8a4418', cr: ['#a86030', '#f4f0e8'] });
  def('bliny', { s: 'blin', cr: ['#e0b060'] });
  def('caviar_blini', { s: 'blin', caviar: '#e85a1a', cr: ['#e0b060', '#e85a1a'] });
  def('sandwich', { s: 'sandwich', cr: ['#c89850', '#e8c040'] });
  def('candied_apple', { s: 'fruit', c: '#b8301a', i: '#f0e0a0', stick: 1, cr: ['#e0a030'], juice: ['#f0d080'] });
  def('candy_rooster', { s: 'candy', cr: ['#e05020', '#f08040'] });
  def('holiday_sweets', { s: 'heap', cs: ['#d03040', '#f0c030', '#40a060', '#f4f0e8'], n: 12, pr: 0.17, cone: 'paper', a: 'toss', cr: ['#f4f0e8'] });
  def('honeycomb', { s: 'comb', cr: ['#f0b030'], juice: ['#f0b030', '#e09020'] });
  def('crumbs', { s: 'heap', c: '#d0a060', n: 20, pr: 0.08, cone: 'paper', matte: 1, a: 'toss', cr: ['#d0a060', '#e0c080'] });
  // рыба
  def('fish_raw fish_big', { s: 'fish', c: '#8a9aa8', belly: '#d8dce0', i: '#e8b0a0', fin: '#7a8a98', juice: ['#c0d0e0'] });
  R.fish_big = Object.assign({}, R.fish_raw, { l: 3.0, r: 0.52 });
  def('fish_cooked', { s: 'fish', c: '#b8782c', belly: '#d8a050', i: '#f4ecdc', grill: 1, cr: ['#d8a060'] });
  def('fish_baked', { s: 'fish', c: '#c88a3a', belly: '#e0b060', i: '#f4ecdc', l: 2.8, r: 0.48, cr: ['#d8a060'], steam: 1 });
  def('smoked_fish', { s: 'fish', c: '#b8701c', belly: '#d8a038', i: '#e8c890', dry: 1, cr: ['#c8902c'] });
  def('herring', { s: 'fish', c: '#4a6a8a', belly: '#c8d4e0', i: '#e8d0c0', l: 2.4, r: 0.36, juice: ['#c0c8d0'] });
  def('dried_roach', { s: 'fish', c: '#a89068', belly: '#d8c8a0', i: '#c8a070', l: 2.2, r: 0.42, th: 0.12, dry: 1, fin: '#b06040', cr: ['#c8b080'] });
  def('eel', { s: 'eel', c: '#3a4a2a', i: '#f0e8d8', juice: ['#a0a890'] });
  def('eel_fried', { s: 'eel', c: '#8a5020', i: '#f0e0c0', slices: 1, cr: ['#c08040'] });
  def('crayfish', { s: 'crayfish', c: '#4a4a30', juice: ['#a0a080'] });
  def('crayfish_boiled', { s: 'crayfish', c: '#d03a1a', juice: ['#e8a080'], steam: 1 });
  def('red_caviar', { s: 'bowl', fill: '#e85a1a', beads: '#f06a20', R: 0.7, cr: ['#f06a20'], a: 'spoon' });
  def('salted_jelly', { s: 'jelly', c: '#c8d8e0', tent: 1, juice: ['#e0f0f8'] });
  // мясо
  def('meat_cooked', { s: 'drum', c: '#8a4a1c', i: '#d8a080', grill: 1, juice: ['#c07040', '#e0a060'], steam: 1 });
  def('meat_raw', { s: 'slab', c: '#b02a2a', i: '#c84040', fat: '#f0e0d0', gl: 1, juice: ['#a01818', '#c02828'] });
  def('jerky', { s: 'strip', c: '#5a2414', i: '#7a3420', cr: ['#6a2a18'] });
  def('sausage', { s: 'sausage', c: '#7a2a1a', i: '#c86a5a', dots: '#f0e0d0', cr: ['#c86a5a'] });
  def('blood_sausage', { s: 'sausage', c: '#2a1014', i: '#4a1a20', dots: '#d8c8a0', r: 0.3, cr: ['#3a1418'] });
  def('lard', { s: 'slab', block: 1, c: '#f4ece0', i: '#f8f2ea', stripe: '#d08080', salt: 1, rind: '#c89060', cr: ['#f4f4f4'] });
  def('frog_legs', { s: 'legs', c: '#c8a070', i: '#f0e0d0', juice: ['#e0c090'] });
  // плоды, корни, грибы
  def('apple', { s: 'fruit', c: '#b8302a', i: '#f4ecc0', blush: '#d84a2a', leaf: 1, juice: ['#f4f0c0', '#e8e0a0'] });
  def('ice_apple', { s: 'fruit', c: '#8ac0e0', i: '#e8f4ff', blush: '#c0e0f8', juice: ['#d0ecff', '#ffffff'] });
  def('dragon_pear', { s: 'fruit', pear: 1, c: '#c8402a', i: '#f8e0a0', blush: '#f0a020', juice: ['#f8c060'] });
  def('cactus_fruit', { s: 'fruit', c: '#c83a6a', i: '#f0a0c0', spikes: '#f0e0a0', core: false, juice: ['#e05080'] });
  def('turnip', { s: 'fruit', c: '#e8e0c0', i: '#f8f4e8', blush: '#a050a0', root: 1, core: false, juice: ['#f8f4e8'] });
  def('baked_turnip', { s: 'fruit', c: '#c08a40', i: '#f0d8a0', root: 1, core: false, matte: 1, cr: ['#d8b070'], steam: 1 });
  def('cabbage', { s: 'fruit', c: '#9ac860', i: '#e0f0c0', core: false, root: 1, matte: 1, leaves: '#7aa850', juice: ['#c8e0a0'] });
  def('wild_onion', { s: 'root', onion: 1, juice: ['#f0f0e0'] });
  def('horseradish', { s: 'root', c: '#c8b088', i: '#f4f0e4', r: 0.26, hairs: 1, top: '#5a8a3a', cr: ['#f4f0e4'] });
  def('bitter_root', { s: 'root', c: '#6a4a2a', i: '#d8c090', gnarl: 2.5, hairs: 1, cr: ['#8a6a40'] });
  def('cattail', { s: 'root', c: '#c8b898', i: '#f0ece0', r: 0.18, cr: ['#e0d8c0'] });
  def('seaweed', { s: 'root', weed: 1, c: '#2a6a4a', juice: ['#80b090'] });
  def('pickles', { s: 'pickle', dill: 1, juice: ['#c8d8a0'] });
  def('mushrooms', { s: 'bunch', c: '#8a5a30', juice: ['#d8c8a8'] });
  def('mushroom_white', { s: 'mush', c: '#7a4a24', sc: '#ece4d0', r: 0.66, stem: 0.3, juice: ['#e8e0c8'] });
  def('mushroom_fly', { s: 'mush', c: '#c8201a', warts: 1, ring: 1, gills: '#f4f0e0', juice: ['#f0e0d0'] });
  def('mushroom_fried', { s: 'bowl', pan: 1, fill: '#8a5a28', lumps: ['#6a3a18', '#a87038'], lumpR: 0.16, steam: 1, cr: ['#a87038'] });
  def('pickled_shrooms dried_shrooms', { s: 'jar', glass: 1, fill: '#c8b070', lumps: '#e8d8b0', a: 'spoon', juice: ['#c8b070'] });
  R.dried_shrooms = { s: 'heap', c: '#8a6a40', n: 10, pr: 0.2, flat: 1, cone: 'cloth', matte: 1, a: 'toss', cr: ['#8a6a40'] };
  // горсти
  def('berries', { s: 'heap', cs: ['#c02a3a', '#3a3a8a', '#e06a2a'], n: 20, pr: 0.13, cone: 'leaf', a: 'toss', juice: ['#c02a3a', '#3a3a8a'] });
  def('lingonberry', { s: 'heap', c: '#d02a2a', n: 26, pr: 0.1, cone: 'leaf', a: 'toss', juice: ['#d02a2a'] });
  def('blueberry', { s: 'heap', c: '#3a3a7a', n: 24, pr: 0.11, cone: 'leaf', a: 'toss', juice: ['#4a2a6a'] });
  def('cloudberry', { s: 'heap', c: '#f0a030', n: 9, pr: 0.15, drupe: 1, cone: 'leaf', a: 'toss', juice: ['#f0a030'] });
  def('wolf_berries', { s: 'heap', c: '#1a1a24', n: 16, pr: 0.13, cone: 'leaf', a: 'toss', juice: ['#6a1a3a'] });
  def('hazelnut', { s: 'heap', c: '#9a6a34', cap: '#6a8a3a', n: 10, pr: 0.17, cone: 'cloth', a: 'toss', cr: ['#c8a070'] });
  def('roasted_nuts', { s: 'heap', c: '#7a4a20', n: 14, pr: 0.15, cone: 'paper', matte: 1, a: 'toss', cr: ['#a8703a'] });
  def('chestnuts', { s: 'heap', c: '#5a2a14', n: 9, pr: 0.2, cone: 'paper', a: 'toss', cr: ['#e0c890'], steam: 1 });
  def('sunflower_seeds', { s: 'heap', c: '#2a2a2a', n: 30, pr: 0.08, long: 1, cone: 'paper', a: 'toss', cr: ['#e8e0d0', '#2a2a2a'] });
  def('dates', { s: 'heap', c: '#6a3414', n: 8, pr: 0.2, long: 1, cone: 'cloth', matte: 1, a: 'toss', juice: ['#8a4a20'] });
  def('quail_eggs', { s: 'heap', c: '#d8c8a8', n: 7, pr: 0.17, long: 1, cone: 'leaf', a: 'toss', cr: ['#f4f0e4'] });
  // яйца, молочное
  def('egg', { s: 'egg', c: '#ece0c8', i: '#f4c040', juice: ['#f4c040', '#f8f0d8'] });
  def('boiled_egg', { s: 'egg', c: '#f8f6f0', i: '#f8f6f0', yolk: '#f0b830', cr: ['#f0b830', '#f8f6f0'] });
  def('rotten_egg', { s: 'egg', c: '#a8a888', i: '#6a7a3a', speck: '#4a5a2a', juice: ['#7a8a3a'] });
  def('golden_egg', { s: 'egg', c: '#e0b030', gold: 1, i: '#f8e080', juice: ['#f0c040'] });
  def('cheese', { s: 'cheese', c: '#f0c848', i: '#f4d870', cr: ['#f0c848'] });
  def('butter', { s: 'brick', c: '#f4e090', i: '#f8ecb0', h: [0.32, 0.5, 0.24], cr: ['#f4e090'] });
  def('curd', { s: 'bowl', fill: '#f8f6ee', mound: 1, a: 'spoon', cr: ['#f8f6ee'] });
  def('sour_cream', { s: 'jar', fill: '#f8f6ee', a: 'spoon', cloth: '#c8b8a0' });
  def('honey', { s: 'jar', fill: '#e09a20', dipper: 1, a: 'spoon', juice: ['#e09a20', '#f0b030'] });
  // каши и похлёбки — ложкой
  def('stew', { s: 'bowl', fill: '#8a4a24', thin: 1, lumps: ['#6a3418', '#e07a2a', '#f0e0b0'], steam: 1, a: 'spoon', juice: ['#8a4a24'] });
  def('kasha', { s: 'bowl', fill: '#7a4a28', mound: 1, steam: 1, a: 'spoon', cr: ['#7a4a28'] });
  def('millet_porridge', { s: 'bowl', fill: '#f0c040', mound: 1, steam: 1, a: 'spoon', cr: ['#f0c040'] });
  def('sweet_rice', { s: 'bowl', fill: '#f4f0e4', mound: 1, lumps: ['#5a2a2a'], lumpR: 0.06, steam: 1, a: 'spoon', cr: ['#f4f0e4'] });
  def('sauerkraut', { s: 'bowl', fill: '#e0d890', mound: 1, lumps: ['#e07a2a'], lumpR: 0.07, a: 'spoon', juice: ['#e0d890'] });
  def('axe_soup', { s: 'bowl', fill: '#a8783a', mound: 1, axe: 1, steam: 1, a: 'spoon', cr: ['#a8783a'] });
  def('dumplings', { s: 'bowl', fill: '#c89050', thin: 1, lumps: ['#f4ece0'], dumpling: 1, steam: 1, a: 'spoon', juice: ['#c89050'] });
  def('dough', { s: 'bun', c: '#f0e4c8', i: '#f4ead4', r: 0.55, sq: 0.8, cr: ['#f0e4c8'] });
  def('flour', { s: 'heap', c: '#f4f0e8', n: 14, pr: 0.12, cone: 'cloth', matte: 1, a: 'toss', cr: ['#f8f8f4'] });
  def('star_jelly', { s: 'jelly', c: '#5a3aa8', i: '#9a80e8', glow: 1, stars: '#fff0a0', juice: ['#a0b0ff', '#fff0a0'] });
  def('burnt', { s: 'lump', c: '#2a1e16', i: '#4a3420', ember: '#c84a1a', cr: ['#2a1e16', '#4a3420'] });
  // приправы, если всё же съесть
  def('pepper cinnamon cloves caraway poppy_seeds mustard saffron vanilla', { s: 'heap', c: '#5a3a20', n: 14, pr: 0.07, cone: 'paper', matte: 1, a: 'toss', cr: ['#5a3a20'] });
  R.saffron = Object.assign({}, R.pepper, { c: '#d04a10', cr: ['#d04a10'] }); R.mustard = Object.assign({}, R.pepper, { c: '#c8a020', cr: ['#c8a020'] }); R.poppy_seeds = Object.assign({}, R.pepper, { c: '#2a2a34', cr: ['#2a2a34'] });
  def('vinegar', { v: 'bottle', liq: '#d8c8a0', a: 'swig' });
  def('sugar_loaf', { s: 'fruit', pear: 1, c: '#f8f8f4', i: '#ffffff', core: false, matte: 1, cr: ['#ffffff'] });
  // питьё
  def('ale cider', { v: 'tankard', liq: '#c88a28', foam: '#f4ecd8', a: 'gulp' });
  R.cider = { v: 'tankard', liq: '#e0b040', foam: '#f8f0d0', a: 'gulp' };
  def('kvass', { v: 'tankard', liq: '#5a2a10', foam: '#d8b880', a: 'gulp' });
  def('black_ale', { v: 'tankard', liq: '#1e120a', foam: '#c8a070', a: 'gulp' });
  def('wormwood_beer', { v: 'tankard', liq: '#7a8a2a', foam: '#e8ecc8', a: 'gulp' });
  def('tea', { v: 'cup', liq: '#9a5a1a', band: '#3a5a9a', a: 'sip', steam: 1 });
  def('herbal_tea', { v: 'cup', liq: '#8a8a30', a: 'sip', steam: 1 });
  def('dandelion_tea', { v: 'cup', liq: '#d8b830', band: '#f0d040', a: 'sip', steam: 1 });
  def('honey_tea', { v: 'cup', liq: '#b8702a', slice: '#f0e070', a: 'sip', steam: 1 });
  def('nettle_brew', { v: 'cup', liq: '#3a5a1a', a: 'sip', steam: 1 });
  def('sbiten', { v: 'cup', liq: '#7a2a10', band: '#c83a1a', a: 'sip', steam: 1 });
  def('hot_chocolate', { v: 'cup', liq: '#3a1e10', band: '#e8e0d0', a: 'sip', steam: 1 });
  def('cranberry_mors', { v: 'cup', liq: '#a01828', a: 'gulp' });
  def('pear_compote', { v: 'cup', liq: '#d8b060', slice: '#e8d890', a: 'gulp' });
  def('mulled_wine', { v: 'goblet', liq: '#6a1020', vm: M('#8a8a94', 'g'), a: 'sip', steam: 1 });
  def('star_dew', { v: 'goblet', liq: '#9ac0ff', glow: 1, gem: '#c0d8ff', a: 'sip' });
  def('milk goat_milk honey_milk sour_milk milk_meadow milk_forest milk_mountain milk_sand milk_snow milk_bog milk_ember', { v: 'jug', liq: '#f8f6ee', band: '#3a5a9a', a: 'gulp' });
  R.goat_milk = { v: 'jug', liq: '#f4f2e4', band: '#8a6a3a', a: 'gulp' };
  R.honey_milk = { v: 'jug', liq: '#f0e0b0', band: '#d8a030', a: 'gulp' };
  R.sour_milk = { v: 'jug', liq: '#e8e8d0', a: 'gulp' };
  R.milk_forest = { v: 'jug', liq: '#eef2e0', band: '#4a7a3a', a: 'gulp' };
  R.milk_mountain = { v: 'jug', liq: '#f8f8fa', band: '#8a8aa0', a: 'gulp' };
  R.milk_sand = { v: 'jug', liq: '#f4ead0', band: '#c8a060', a: 'gulp' };
  R.milk_snow = { v: 'jug', liq: '#f0f6ff', band: '#a0c0e0', a: 'gulp' };
  R.milk_bog = { v: 'jug', liq: '#e4ead0', band: '#5a6a3a', a: 'gulp' };
  R.milk_ember = { v: 'jug', liq: '#f8e8d0', band: '#c84a1a', a: 'gulp' };
  def('kumis', { v: 'piala', liq: '#f0f0e6', a: 'gulp' });
  def('sour_wine', { v: 'bottle', liq: '#7a1a2a', a: 'swig', label: '#d8c8a0' });
  def('widow_tear', { v: 'bottle', liq: '#d8d8a0', vm: GLASS, a: 'swig', label: '#2a2a2a' });
  def('ruff_liquor', { v: 'bottle', liq: '#b09050', r: 0.32, vm: GLASSB, a: 'swig' });
  def('dragonfire', { v: 'bottle', liq: '#ff5010', glow: 1, r: 0.3, vm: GLASSB, wick: 1, a: 'swig' });
  def('brine', { v: 'jarDrink', liq: '#b8c890', a: 'gulp' });
  def('mead', { v: 'horn', liq: '#d89a28', a: 'gulp' });
  def('birch_sap spring_water', { v: 'ladle', liq: '#e8f0e4', a: 'gulp' });
  R.spring_water = { v: 'ladle', liq: '#a8d0f0', a: 'gulp' };
  VS.jarDrink = (B, o) => SH.jar(B, { glass: 1, fill: o.liq, lumps: '#5a7a2a' });

  // блюдо из котла: по составу
  const KCOL = { meat: '#8a4a24', fish: '#d8c8a0', grain: '#c8a060', veg: '#a8b860', fruit: '#b03040', nut: '#9a6a34', sweet: '#e0a030', dairy: '#f4f0e4', mush: '#8a6a40', herb: '#6a8a3a', drink: '#c88a28', spice: '#a85a2a', water: '#a8c0d0', misc: '#a88060' };
  const shade = (h, k) => { const n = parseInt(h.slice(1), 16), f = (v) => Math.round(clamp(k >= 0 ? v + (255 - v) * k : v * (1 + k), 0, 255)); return '#' + [f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)].map((v) => v.toString(16).padStart(2, '0')).join(''); };
  // свой вид у каждого рода блюда (js/game/cookery.js CK.dishStyle): похлёбка — в миске, жаркое — ломтём,
  // рыба — целиком, пирог — клином, оладьи — стопкой, отвар — в кружке; и посуда — та, в которой подали
  // (миска, тарелка) или в которой варилось (котелок, казан, горшок, сковорода, прутик)
  const POT_KIND = { pot: 'pot', kazan: 'kazan', hearth_kazan: 'kazan', clay_pot: 'clay', oven_pot: 'clay', frypan: 'pan' };
  function dishRec(it) {
    const CK = E.Cook, ing = (it && it.ing) || [];
    const ks = ing.map((b) => (CK && CK.tag ? CK.tag(b).k : 'misc'));
    const main = ks.find((k) => k !== 'water' && k !== 'spice' && k !== 'herb') || ks[0] || 'misc';
    const wet = ks.includes('water') || ks.includes('dairy') || ks.includes('drink');
    const dv = (it && it.dv) || {}, burnt = !!dv.burnt;
    const col = (k) => { const c = KCOL[k] || '#a88060'; return burnt ? shade(c, -0.45) : c; };
    const cm = col(main);
    const lumps = [...new Set(ks.filter((k) => k !== 'water' && k !== main))].slice(0, 2).map(col);
    const kk = ks.slice().sort().join('') + (dv.s || '') + (it && it.pot ? '@' + it.pot : '') + (it && it.vs ? '#' + it.vs : '') + (burnt ? '!' : '');
    let sty = dv.s || (it && it.drink ? 'compote' : wet ? 'soup' : 'roast');
    if (it && it.drink && !['compote', 'tea', 'milkdrink'].includes(sty)) sty = 'compote';
    const bowlR = (o) => Object.assign({ s: 'bowl', fill: cm, lumps: lumps.length ? lumps : null, steam: 1, a: 'spoon', cr: [cm], k: kk }, o);
    let r;
    switch (sty) {
      case 'compote': case 'tea': case 'milkdrink':
        r = { v: 'cup', liq: sty === 'tea' ? '#b07a30' : sty === 'milkdrink' ? '#f0e8d8' : cm, a: 'sip', steam: sty !== 'compote' ? 1 : 0, k: kk }; break;
      case 'soup': case 'fishsoup': r = bowlR({ thin: 1 }); break;
      case 'stew': r = bowlR({ mound: 1 }); break;
      case 'porridge': r = bowlR({ fill: ks.includes('dairy') ? shade(col('grain'), 0.35) : col('grain'), mound: 1, lumps: lumps.filter((c) => c !== col('grain')).slice(0, 1) }); break;
      case 'salad': r = bowlR({ mound: 1, steam: 0, lumps: [col('veg'), col('herb')].concat(lumps).slice(0, 3), lumpR: 0.15 }); break;
      case 'jar': r = { s: 'jar', fill: col('sweet'), lumps: lumps[0] || null, a: 'spoon', dipper: 1, k: kk }; break;
      case 'pan': r = bowlR({ pan: 1, mound: 1, lumpR: 0.16 }); break;
      case 'roast':
        r = main === 'meat' ? { s: 'slab', c: shade(col('meat'), -0.25), i: shade(col('meat'), 0.35), grill: 1, steam: 1, juice: [cm], cr: [cm], k: kk } : bowlR({ mound: 1 }); break;
      case 'cutlets': r = { s: 'patty', c: shade(cm, -0.2), i: shade(cm, 0.3), cr: [cm], steam: 1, k: kk }; break;
      case 'fish': r = { s: 'fish', c: burnt ? '#3a2410' : '#b8782c', belly: '#d8a050', i: '#f4ecdc', grill: 1, cr: ['#d8a060'], steam: 1, k: kk }; break;
      case 'crayfish': r = { s: 'crayfish', c: '#d03a1a', juice: ['#e8a080'], steam: 1, k: kk }; break;
      case 'flat': r = { s: 'blin', c: burnt ? '#6a4020' : undefined, cr: ['#e0b060'], k: kk }; break;
      case 'pie': r = { s: 'wedge', c: burnt ? '#5a3418' : '#c88a40', i: cm, cr: ['#d8a060', cm], k: kk }; break;
      case 'sweetpie': r = { s: 'wedge', c: burnt ? '#5a3418' : '#d09a48', i: col(ks.includes('fruit') ? 'fruit' : 'sweet'), lattice: 1, cr: ['#d8a060'], k: kk }; break;
      case 'loaf': r = { s: 'loaf', c: burnt ? '#4a2a10' : '#a8662a', i: '#e8d0a0', cr: ['#c89850'], k: kk }; break;
      case 'pies': r = { s: 'patty', c: burnt ? '#5a3418' : '#c07a34', i: cm, cr: ['#d8a060'], k: kk }; break;
      case 'sweets': r = { s: 'heap', cs: [cm].concat(lumps).concat(['#f0d8a0']).slice(0, 3), n: 12, pr: 0.15, cone: 'paper', a: 'toss', cr: [cm], k: kk }; break;
      case 'skewer': r = { s: 'skewer', cs: [shade(cm, -0.2), shade(cm, -0.45)], is: [shade(cm, 0.3)], juice: [cm], steam: 1, k: kk }; break;
      default: r = bowlR({ thin: wet ? 1 : 0, mound: wet ? 0 : 1 });
    }
    // подано: в миске — похлёбкой или горкой; на тарелке — как есть
    if (it && it.vs === 'bowl' && r.s && r.s !== 'bowl' && r.s !== 'jar' && !r.v) r = bowlR({ mound: 1 });
    if (it && it.vs === 'plate' && r.s === 'bowl' && !r.thin) r.plate = 'clay';
    if (it && it.vs === 'plate') r.plate = r.plate || 'clay';
    // в чём варилось: котелок, казан, горшок, сковорода — едят прямо оттуда
    const pk = it && it.pot && POT_KIND[it.pot];
    if (pk === 'pan') r = bowlR({ pan: 1, mound: 1, lumpR: 0.16 });
    else if (pk) r = Object.assign(bowlR({ thin: wet ? 1 : 0, mound: wet ? 0 : 1 }), { s: 'cauldron', kind: pk, noSpoon: 0 });
    r.k = kk;
    return r;
  }
  // общий подбор: по таблице, по описанию нового (d.fd), по виду
  function recipe(it) {
    if (!it) return null;
    const b = it.b || '', d = D.items[b] || {};
    if (b[0] === '$') return tableRec(b);
    if (b === 'dish') return dishRec(it);
    if (R[b]) return R[b];
    if (d.fd) return d.fd;
    if (d.t !== 'food') return null;
    // запасной вид: по названию
    if (d.drink) return { v: 'tankard', liq: '#c88a28', a: 'gulp' };
    if (/meat|steak|ham/.test(b)) return R.meat_cooked;
    if (/fish|perch|pike|carp/.test(b)) return R.fish_cooked;
    if (/berr/.test(b)) return R.berries;
    if (/mush|shroom/.test(b)) return R.mushroom_white;
    if (/nut/.test(b)) return R.hazelnut;
    if (/soup|stew|porridge|kasha/.test(b)) return R.stew;
    if (/cake|bun|pie/.test(b)) return R.sweet_bun;
    return R.bread;
  }
  // как съедается (по умолчанию — откусывать; посуда — глотками)
  const animOf = (rec) => (rec ? rec.a || (rec.v ? 'gulp' : rec.s === 'bowl' || rec.s === 'jar' || rec.s === 'cauldron' ? 'spoon' : rec.s === 'heap' ? 'toss' : 'bite') : 'bite');

  // ============================================================
  // Подключение к руке (js/ui/hand3d.js, js/ui/hand_gl.js)
  // ============================================================
  const wk0 = H.weaponKind;
  H.weaponKind = function (it) {
    if (it && (it._eat || recipe(it))) {
      const d = D.items[it.b] || {};
      if (d.t === 'potion' || it.cont) return wk0(it);
      const r = recipe(it);
      if (r) return r.v === 'piala' || r.v === 'jarDrink' ? 'bowl' : r.v ? 'drink' : r.s === 'bowl' || r.s === 'jar' || r.s === 'cauldron' ? 'bowl' : 'food';
    }
    return wk0(it);
  };
  const io0 = H.itemOpt;
  H.itemOpt = function (kind, it, P) {
    if (kind !== 'food' && kind !== 'drink' && kind !== 'bowl') return io0(kind, it, P);
    const r = recipe(it) || {};
    return { bite: (it && it._bite) | 0, fk: (r.k || '') + (it && it._tb ? 'T' : ''), rec: it && it._tb ? Object.assign({}, r, { noSpoon: true, dipper: false }) : r };
  };
  const wl0 = H.weaponLocal;
  H.weaponLocal = function (kind, b, out, opt) {
    if (kind !== 'food' && kind !== 'drink' && kind !== 'bowl') return wl0(kind, b, out, opt);
    const r = (opt && opt.rec) || recipe({ b }) || R.bread;
    const B = builder(out, clamp((opt && opt.bite) | 0, 0, 3));
    const fn = r.v ? VS[r.v] : SH[r.s];
    try { (fn || SH.loaf)(B, r); } catch (e) { if (window.console) console.warn('food3d', b, e); }
    if (!out.length) SH.loaf(B, R.bread);
  };
  // где верх (оттуда крошки и капли): край укуса или край посуды
  const tip0 = H.tipOf;
  H.tipOf = function (kind, b, it) {
    if (kind !== 'food' && kind !== 'drink' && kind !== 'bowl') return tip0(kind, b);
    const r = (it && recipe(it)) || recipe({ b }) || {};
    if (r.v) return r.v === 'horn' ? 1.8 : r.v === 'bottle' ? 2.1 : r.v === 'goblet' || r.v === 'ladle' ? 1.9 : 0.8;
    const st = (it && it._bite) | 0;
    const top = { loaf: 1.9, brick: 1.2, bun: 1.6, onigiri: 1.8, disc: 1.9, wedge: 1.7, cheese: 1.25, blin: 1.7, pretzel: 2.0, roll: 2.0, patty: 1.9, sandwich: 1.9, fish: 2.2, eel: 2.6, crayfish: 2.1, drum: 2.1, legs: 1.8, slab: 1.85, strip: 2.0, sausage: 2.0, skewer: 2.3, fruit: 1.7, root: 2.0, mush: 1.7, bunch: 1.7, heap: 1.4, egg: 1.65, jelly: 1.75, pickle: 1.9, lump: 1.65, comb: 1.85, candy: 2.1, bowl: 1.6, jar: 1.8, cauldron: 1.7 }[r.s] || 2;
    return r.s === 'bowl' || r.s === 'jar' || r.s === 'heap' || r.s === 'cauldron' ? top : top - (top - 0.6) * st / 3.4;
  };
  // ============================================================
  // Еда со стола (как «погружённая» еда): блюдо стоит перед тобой на тарелке или доске,
  // в руке — вилка, ложка или палочки; берёшь кусок, подносишь ко рту, блюдо убывает.
  // Служебные вещи: «$plate|r|вид», «$ut|прибор|цвет|цвет|кусок».
  // ============================================================
  // тарелка, доска, поднос — Y вверх, верх на y = 0.12
  SH.plate = function (B, o) {
    const r = o.r || 1.3;
    if (o.kind === 'board') {
      const hx = r, hz = o.d || r * 0.7;
      B.keep(wob(rbox([0, 0, 0], [hx, 0.12, hz], 0.06), 0.008, 9, 1.3), WOOD, [-hx - 0.1, -0.2, -hz - 0.1, hx + 0.1, 0.2, hz + 0.1]);
      B.keep(cylY(hx - 0.25, 0, 0.1, 0.14, 0.08), WOODD);
      for (let k = 0; k < 6; k++) B.keep(capsule([-hx * 0.8 + k * 0.33, 0.125, -hz * 0.6], [-hx * 0.75 + k * 0.33 + 0.2, 0.125, hz * 0.4], 0.012, 0.012), M('#7a5030', 'w'));
    } else {
      const col = o.kind === 'tin' ? IRON : o.kind === 'fine' ? M('#e8e4dc', 'g') : CLAY;
      // плоское дно, пологий борт
      B.keep((x, y, z) => { const rr = Math.hypot(x, z); const lip = Math.max(0, rr - r * 0.7) * 0.45; return Math.max(Math.abs(y - lip) - 0.07, rr - r); }, col, [-r - 0.05, -0.12, -r - 0.05, r + 0.05, 0.32, r + 0.05]);
      B.keep(torusY([0, (r - r * 0.7) * 0.45, 0], r - 0.02, 0.06), o.kind === 'fine' ? M('#3a5a9a', 'g') : col);
    }
  };
  // приборы: рукоять в кулаке (Y ≈ −0.6…0.6), рабочий конец наверху (Y ≈ 2.4)
  SH.utensil = function (B, o) {
    const u = o.u, tipY = 2.35;
    if (u === 'chop') {
      for (const s of [-1, 1]) B.keep(capsule([s * 0.09, -0.7, 0], [s * 0.035, tipY + 0.15, s * 0.03], 0.05, 0.025), M('#c8a060', 'w'));
      B.keep(cylY(0, 0, -0.75, -0.45, 0.13), M('#8a2a1a', 'g'));
    } else {
      B.keep(SU(0.08, capsule([0, -0.7, 0], [0, 1.4, 0.05], 0.08, 0.06), ell([0, -0.55, 0], [0.12, 0.18, 0.07])), u === 'spoon' ? WOODD : IRON);
      if (u === 'spoon') B.keep(cutOut(ell([0, tipY - 0.35, 0.12], [0.3, 0.46, 0.2]), ell([0, tipY - 0.32, 0.26], [0.25, 0.4, 0.17])), WOODD);
      else {
        B.keep(capsule([0, 1.35, 0.05], [0, 1.75, 0.12], 0.07, 0.11), IRON);
        for (let k = 0; k < 3; k++) B.keep(capsule([(k - 1) * 0.11, 1.7, 0.12], [(k - 1) * 0.12, tipY + 0.1, 0.18], 0.035, 0.025), IRON);
      }
    }
    if (!B.st || !o.mc) return;
    // кусочек на приборе
    const mc = M(o.mc, 'l'), mi = M(o.mi || o.mc, 'c');
    if (u === 'spoon') {
      B.add((x, y, z) => Math.max(ell([0, tipY - 0.32, 0.18], [0.26, 0.42, 0.17])(x, y, z), z - 0.28 - (o.mk === 'mound' ? 0.12 * Math.max(0, 1 - Math.hypot(x, y - tipY + 0.32) / 0.4) : 0)), M(o.mc, o.mk === 'mound' ? 'l' : 'g'), null);
      if (o.mi) B.add(wob(sphere([0.06, tipY - 0.3, 0.3], 0.1), 0.02, 12, 1), M(o.mi, 'l'), null);
    } else if (u === 'chop') {
      if (o.mk === 'dumpling') B.add(ell([0, tipY - 0.05, 0.03], [0.24, 0.16, 0.2]), M(o.mc, 'p'), null);
      else B.add(wob(rbox([0, tipY - 0.05, 0.03], [0.17, 0.13, 0.15], 0.06), 0.02, 10, 2), mc, null);
    } else {
      // кусок на зубцах: корка снаружи, мякоть на срезе
      B.add(wob(rbox([0, tipY - 0.15, 0.17], [0.26, 0.2, 0.19], 0.07), 0.02, 9, 3), mc, null);
      B.add(rbox([0, tipY - 0.15, 0.37], [0.21, 0.15, 0.02], 0.02), mi, null);
    }
  };
  const TREC = {};
  function tableRec(b) {
    if (TREC[b]) return TREC[b];
    const a = b.split('|');
    let r = null;
    if (a[0] === '$plate') r = { s: 'plate', r: +a[1] || 1.3, kind: a[2] || 'clay', d: +a[3] || 0, k: b };
    else if (a[0] === '$ut') r = { s: 'utensil', u: a[1] || 'fork', mc: a[2] || '', mi: a[3] || '', mk: a[4] || '', k: b };
    if (r) TREC[b] = r;
    return r;
  }
  // что ставится на стол и чем есть
  const FORK = new Set(['disc', 'wedge', 'cheese', 'blin', 'fish', 'slab', 'patty', 'jelly', 'roll']);
  function tableOf(rec) {
    if (!rec || rec.v || rec.hand) return null;
    if (rec.s === 'cauldron') return { u: 'spoon', plate: null, bowl: true, pot: rec.kind, mc: rec.fill || '#a88060', mi: rec.lumps ? rec.lumps[0] : '', mk: rec.mound ? 'mound' : 'liq' };
    if (rec.s === 'bowl' || rec.s === 'jar') {
      const chop = rec.dumpling || rec.chop;
      return { u: chop ? 'chop' : 'spoon', plate: null, bowl: true, mc: rec.fill || '#a88060', mi: rec.lumps ? rec.lumps[0] : '', mk: chop ? 'dumpling' : rec.mound ? 'mound' : 'liq' };
    }
    if (!FORK.has(rec.s)) return null;
    const meat = rec.s === 'fish' || rec.s === 'slab';
    return { u: 'fork', plate: rec.plate || (meat ? 'board' : rec.s === 'jelly' || rec.s === 'disc' && rec.glaze ? 'fine' : 'clay'), bowl: false, mc: rec.c || rec.fill || '#a88060', mi: rec.i || rec.c || '', mk: 'chunk' };
  }
  // рамка блюда (по частям целого), чтобы поставить на тарелку
  const BOXC = new Map();
  function dishBox(it) {
    const r = recipe(it);
    if (!r) return null;
    const key = (it.b || '') + '|' + (r.k || '');
    if (BOXC.has(key)) return BOXC.get(key);
    const out = [], B = builder(out, 0);
    try { (SH[r.s] || SH.loaf)(B, Object.assign({}, r, { noSpoon: true, dipper: false })); } catch (e) { /* */ }
    const bx = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (const q of out) if (q.box) for (let i = 0; i < 3; i++) { bx[i] = Math.min(bx[i], q.box[i]); bx[i + 3] = Math.max(bx[i + 3], q.box[i + 3]); }
    const v = bx[0] > bx[3] ? [-1, -0.5, -0.3, 1, 2, 0.3] : bx;
    BOXC.set(key, v);
    return v;
  }
  UI.FOOD3D = { recipe, animOf, R, SH, VS, dishRec, tableOf, dishBox };
  // для проверок
  UI.FOOD3D.ids = () => Object.keys(R);
})(window.EOF);
