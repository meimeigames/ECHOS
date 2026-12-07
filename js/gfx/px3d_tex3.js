'use strict';
// Стены и крыши разных народов: у эльфов — живое дерево и листовая чешуя, у гномов — тёсаный камень
// и плоские террасы, у орков — шкуры, у ящеров — тростник, у кицунэ — красный лак и бумага,
// у фей — шляпки грибов, у народа моря — перламутр… Всё бесшовное, 32×32, той же палитрой, что и прочие.
(function (E) {
  const P3 = E.Gfx.P3, T = P3.TEX, X = P3.TEXU;
  if (!T || !X) return;
  const { N, hex, mix, mul, put, get, fill, noisy, tileNoise } = X;
  const H = (c) => (typeof c === 'string' ? hex(c) : c);
  const wrap = (v) => ((v % N) + N) % N;
  // чешуя: ряды полукруглых пластинок (лист, перламутр, драконья чешуя, черепица)
  function scales(d, r, base, dark, hi, o) {
    o = o || {};
    const w = o.w || 8, h = o.h || 6, b = H(base), dk = H(dark), hl = H(hi), ks = [];
    for (let i = 0; i < 64; i++) ks.push(0.82 + r() * 0.3);
    fill(d, (x, y) => {
      const row = Math.floor(y / h), off = (row % 2) * (w / 2), fx = wrap(x + off) % w, fy = y % h, id = row * 8 + Math.floor(wrap(x + off) / w);
      const dx = (fx - (w - 1) / 2) / (w / 2), dy = fy / h;
      // край пластинки: нижняя дуга
      const edge = dx * dx + (dy - 0.15) * (dy - 0.15) * 1.6;
      if (edge > 1.05) return mul(dk, 0.8);
      let c = mul(b, ks[id % 64] * (1.08 - dy * 0.35));
      if (o.vein && Math.abs(dx) < 0.12) c = mix(c, dk, 0.5);
      if (edge < 0.25 && dy < 0.5) c = mix(c, hl, 0.35);
      return mul(c, 0.96 + r() * 0.08);
    });
  }
  // ===================== СТЕНЫ =====================
  // штукатурка: тёплая белая, мазки кельмы и редкие трещинки
  T.plaster = (d, name, r) => {
    noisy(d, r, hex('#b8ac94'), hex('#e2d8c2'), [[hex('#a89c84'), 0.04]], 3, 10);
    for (let i = 0; i < 5; i++) { const cx = r() * N, cy = r() * N; for (let k = -6; k < 6; k++) put(d, Math.round(cx + k), Math.round(cy + Math.sin(k * 0.5) * 1.5), mul(get(d, Math.round(cx + k), Math.round(cy)), 1.06)); }
    for (let i = 0; i < 2; i++) { let x = r() * N, y = r() * N; for (let k = 0; k < 6; k++) { put(d, Math.round(x), Math.round(y), hex('#8a7e68')); x += r() - 0.5; y += 1; } }
  };
  // красный лак и бумага (кицунэ): стойки по краям, между ними — сёдзи
  T.lacq = (d, name, r) => {
    fill(d, (x, y) => {
      if (x < 4 || x > 27) { const e = x === 0 || x === 31 ? 0.6 : x === 1 || x === 30 ? 1.18 : 1; return mul(hex('#9a2a22'), e * (0.92 + r() * 0.08)); }
      if (y < 2 || y > 29) return mul(hex('#5a1a14'), 0.95 + r() * 0.08);
      if ((x - 4) % 8 === 0 || y % 8 === 1) return hex('#3a2418');
      return mul(hex('#e8e0c8'), 0.92 + r() * 0.06);
    });
  };
  // шкуры, сшитые жилами (орки, кентавры)
  T.hide = (d, name, r) => {
    const pts = []; for (let i = 0; i < 7; i++) pts.push([r() * N, r() * N, 0.75 + r() * 0.4, r()]);
    const cols = ['#6a4a30', '#7e5a3a', '#5a3e28', '#8a6a48'].map(hex);
    fill(d, (x, y) => {
      let b1 = 1e9, b2 = 1e9, k = 0;
      for (let i = 0; i < pts.length; i++) for (const [ox, oy] of [[0, 0], [N, 0], [-N, 0], [0, N], [0, -N]]) { const dd = Math.hypot(x - pts[i][0] - ox, y - pts[i][1] - oy); if (dd < b1) { b2 = b1; b1 = dd; k = i; } else if (dd < b2) b2 = dd; }
      if (b2 - b1 < 1.2) return (x + y) % 3 === 0 ? hex('#d0b890') : hex('#2a1a10');
      const p = pts[k];
      return mul(cols[Math.floor(p[3] * 4)], p[2] * (1.05 - b1 / 16 * 0.3) * (0.94 + r() * 0.08));
    });
  };
  // тростник: вертикальные стебли, перехваченные вязками (ящеры)
  T.reedwall = (d, name, r) => {
    const ks = []; for (let i = 0; i < N; i++) ks.push(0.78 + r() * 0.35);
    fill(d, (x, y) => { if (y % 11 === 5 || y % 11 === 6) return mul(hex('#4a3a1e'), y % 11 === 5 ? 1.1 : 0.8); const c = x % 3 === 0 ? 0.62 : x % 3 === 1 ? 1.08 : 0.9; return mul(hex('#8a8048'), ks[x] * c * (0.95 + r() * 0.06)); });
  };
  // тёмный камень с лиловыми прожилками (тёмные эльфы, вампиры)
  T.darkstone = (d, name, r) => {
    const ks = []; for (let i = 0; i < 16; i++) ks.push(0.8 + r() * 0.3);
    const vn = tileNoise(r, 6);
    fill(d, (x, y) => {
      const row = y >> 3, off = (row % 2) * 6, fx = (x + off) % 12, fy = y % 8;
      if (fy === 7 || fx === 11) return hex('#0e0a12');
      let c = mul(hex('#2e2834'), ks[(row * 3 + ((x + off) / 12 | 0)) % 16]);
      if (fy === 0 || fx === 0) c = mul(c, 1.25);
      const v = vn(x, y); if (Math.abs(v - 0.5) < 0.025) c = mix(c, hex('#8a4ab0'), 0.6);
      return mul(c, 0.94 + r() * 0.1);
    });
  };
  // саман: песочная глина, солома в ней, расписной пояс (кошачий народ)
  T.adobe = (d, name, r) => {
    noisy(d, r, hex('#a06a3e'), hex('#d09a62'), [[hex('#e0b880'), 0.03], [hex('#8a5a30'), 0.04]], 3, 9);
    for (let i = 0; i < 26; i++) { const x = Math.floor(r() * N), y = Math.floor(r() * N); put(d, x, y, hex('#e8c890')); put(d, x + 1, y, hex('#c8a070')); }
    for (let x = 0; x < N; x++) { put(d, x, 13, hex('#2a5a7a')); put(d, x, 18, hex('#2a5a7a')); if ((x >> 2) % 2) for (let y = 14; y < 18; y++) put(d, x, y, hex('#c04a2a')); else for (let y = 14; y < 18; y++) put(d, x, y, hex('#e0c070')); }
  };
  // живое дерево: стволы срослись в стену, по ним мох и тонкие лозы (эльфы, дриады)
  T.livewood = (d, name, r) => {
    const ph = r() * 6;
    fill(d, (x, y) => { const s = Math.sin(x * 0.55 + Math.sin(y * 0.18 + ph) * 1.4); const v = Math.abs(s); return mul(mix(hex('#5a4a30'), hex('#8a7448'), v), 0.75 + v * 0.35 + (r() - 0.5) * 0.08); });
    for (let k = 0; k < 2; k++) { let x = r() * N; for (let y = 0; y < N; y++) { x += Math.sin(y * 0.4 + k * 3) * 0.6; put(d, Math.round(x), y, hex('#3a6a2a')); if (y % 5 === 2) { put(d, Math.round(x) + 1, y, hex('#5a9a3a')); put(d, Math.round(x) + 2, y - 1, hex('#6aaa44')); } } }
    for (let i = 0; i < 18; i++) put(d, Math.floor(r() * N), Math.floor(r() * N), mix(hex('#3e5a2a'), hex('#6a8a3a'), r()));
  };
  // коралловый камень: светлый, пористый, с ракушками (народ моря)
  T.coralwall = (d, name, r) => {
    noisy(d, r, hex('#c8a8a0'), hex('#f0dcd0'), [[hex('#a88880'), 0.05]], 3, 12);
    for (let i = 0; i < 30; i++) { const x = Math.floor(r() * N), y = Math.floor(r() * N); put(d, x, y, hex('#8a6a66')); }
    for (let i = 0; i < 4; i++) { const cx = Math.floor(r() * N), cy = Math.floor(r() * N); for (let a = 0; a < 5; a++) { put(d, cx + a - 2, cy, hex('#f8f0e8')); put(d, cx, cy - 1 + (a % 3), hex('#e8c8b8')); } put(d, cx, cy + 1, hex('#b08878')); }
  };
  // глыбы великанов: огромные, грубо обтёсанные
  T.giantstone = (d, name, r) => {
    const ks = [0.85 + r() * 0.3, 0.85 + r() * 0.3, 0.85 + r() * 0.3, 0.85 + r() * 0.3];
    fill(d, (x, y) => { const row = y >> 4, off = (row % 2) * 10, fx = (x + off) % 20, fy = y % 16, id = row * 2 + (((x + off) % 40) >= 20 ? 1 : 0); if (fy === 15 || fx === 19 || fy === 0 && fx < 3) return hex('#26241f'); let c = mul(hex('#7a766a'), ks[id % 4]); if (fy < 2 || fx < 2) c = mul(c, 1.2); else if (fy > 12 || fx > 16) c = mul(c, 0.78); return mul(c, 0.9 + r() * 0.15); });
    for (let i = 0; i < 12; i++) put(d, Math.floor(r() * N), Math.floor(r() * N), mix(hex('#3a4a2a'), hex('#5a6a3a'), r()));
  };
  // розовый мрамор с золотыми швами (суккубы)
  T.marble = (d, name, r) => {
    const vn = tileNoise(r, 5), vn2 = tileNoise(r, 9);
    fill(d, (x, y) => { if (y % 16 === 15 || (x + ((y >> 4) % 2) * 8) % 16 === 15) return hex('#c8a050'); let c = mix(hex('#d8b8c0'), hex('#f4e4e8'), vn2(x, y)); const v = Math.abs(vn(x, y) - 0.5); if (v < 0.03) c = mix(c, hex('#9a6a7a'), 0.7); return mul(c, 0.97 + r() * 0.05); });
  };
  // пепельный камень драконорождённых: тёмно-красные блоки, швы в саже
  T.emberstone = (d, name, r) => {
    const ks = []; for (let i = 0; i < 16; i++) ks.push(0.8 + r() * 0.35);
    fill(d, (x, y) => { const row = y >> 3, off = (row % 2) * 5, fx = (x + off) % 10, fy = y % 8; if (fy === 7 || fx === 9) return hex('#1a0e0a'); let c = mul(hex('#6a3428'), ks[(row * 4 + ((x + off) / 10 | 0)) % 16]); if (fy === 0) c = mul(c, 1.2); return mul(c, 0.92 + r() * 0.1); });
    for (let i = 0; i < 10; i++) put(d, Math.floor(r() * N), Math.floor(r() * N), hex('#2a1a14'));
  };
  // берёзовая обшивка: белая кора с чёрными чёрточками (народ-птицы, волчий народ)
  T.birch = (d, name, r) => {
    fill(d, (x, y) => { if (y % 8 === 7) return hex('#4a3e30'); return mul(hex('#d8d2c0'), 0.9 + (1 - (y % 8) / 8) * 0.12 + (r() - 0.5) * 0.06); });
    for (let i = 0; i < 22; i++) { const x = Math.floor(r() * N), y = Math.floor(r() * 4) * 8 + 2 + Math.floor(r() * 4), l = 2 + Math.floor(r() * 4); for (let k = 0; k < l; k++) put(d, x + k, y, hex('#2a2620')); }
  };
  // =================== КРЫШИ ===================
  // дёрн: трава с цветами поверх земли (полурослики, мышиный и заячий народ)
  T.roof_turf = (d, name, r) => {
    noisy(d, r, hex('#2e4a1e'), hex('#5a7a32'), [], 3, 12);
    for (let i = 0; i < 90; i++) { const x = Math.floor(r() * N), y = Math.floor(r() * N); put(d, x, y, r() < 0.5 ? hex('#7a9a44') : hex('#22381a')); put(d, x, y - 1, hex('#6a8a3a')); }
    const fl = ['#f0e060', '#f0f0f0', '#e080b0', '#a0a0f0'].map(hex);
    for (let i = 0; i < 10; i++) { const x = Math.floor(r() * N), y = Math.floor(r() * N), c = fl[Math.floor(r() * 4)]; put(d, x, y, c); put(d, x + 1, y, mul(c, 0.8)); }
  };
  // шкуры на шестах
  T.roof_hide = (d, name, r) => { T.hide(d, name, r); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) put(d, x, y, mul(get(d, x, y), 0.9)); for (let x = 0; x < N; x += 11) for (let y = 0; y < N; y++) put(d, x, y, hex('#3a2616')); };
  // длинный тростник (ящеры)
  T.roof_reed = (d, name, r) => { const ks = []; for (let i = 0; i < N; i++) ks.push(0.75 + r() * 0.4); fill(d, (x, y) => { if (y % 10 === 9) return hex('#3a3018'); const k = Math.sin(x * 1.7 + y * 0.12) * 0.5 + 0.5; return mul(mix(hex('#6a6232'), hex('#b0a060'), k), ks[x] * (1.05 - (y % 10) / 10 * 0.3)); }); };
  // листовая чешуя (эльфы, дриады)
  T.roof_leaf = (d, name, r) => scales(d, r, '#4a7a34', '#1e3016', '#9ac060', { w: 8, h: 7, vein: true });
  // шляпка гриба: красная, в белых крапинах (феи)
  T.roof_shroom = (d, name, r) => {
    noisy(d, r, hex('#8a1a1a'), hex('#c8342a'), [], 3, 10);
    const sp = [[5, 6, 3.4], [20, 4, 2.6], [13, 18, 3.8], [27, 21, 2.8], [4, 25, 2.4], [22, 13, 1.8]];
    for (const [cx, cy, rr] of sp) for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) { const dd = Math.hypot(x, y); if (dd < rr) put(d, cx + x, cy + y, mix(hex('#f8f0e0'), hex('#d8c8b0'), dd / rr)); }
  };
  // перламутр (народ моря)
  T.roof_shell = (d, name, r) => scales(d, r, '#a8c0d0', '#4a5a6a', '#f8f0ff', { w: 8, h: 6 });
  // драконья чешуя: бронза с зеленью (драконорождённые)
  T.roof_scale = (d, name, r) => scales(d, r, '#6a5a2a', '#1a140a', '#c0a050', { w: 6, h: 5 });
  // глазурь цвета нефрита, круглые торцы (кицунэ)
  T.roof_jade = (d, name, r) => { fill(d, (x, y) => { const fx = x % 6, fy = y % 8; if (fy === 7) return hex('#10241c'); const b = Math.sin(fx / 6 * Math.PI); return mul(hex('#2e6a52'), 0.6 + b * 0.55 + (1 - fy / 8) * 0.15 + (r() - 0.5) * 0.04); }); for (let x = 0; x < N; x += 6) for (let y = 6; y < N; y += 8) put(d, x + 3, y, hex('#e0c060')); };
  // тёмный сланец-чешуя (тёмные эльфы, вампиры)
  T.roof_dark = (d, name, r) => scales(d, r, '#3a3046', '#0c0a10', '#7a6a9a', { w: 6, h: 6 });
  // розовая глазурь (суккубы)
  T.roof_rose = (d, name, r) => scales(d, r, '#9a4a6a', '#2a0e1a', '#f0a0c0', { w: 8, h: 6 });
  // полосатое сукно шатров (кошачий народ, кентавры)
  T.roof_felt = (d, name, r) => { fill(d, (x, y) => { const s = (x >> 3) % 2; return mul(s ? hex('#b03a2a') : hex('#e0c890'), 0.9 + Math.sin(y * 0.4) * 0.05 + (r() - 0.5) * 0.06); }); for (let y = 0; y < N; y += 16) for (let x = 0; x < N; x++) put(d, x, y, hex('#3a2a6a')); };
  // латки: доски, ржавое железо, рогожа (гоблины)
  T.roof_patch = (d, name, r) => {
    const pts = []; for (let i = 0; i < 6; i++) pts.push([r() * N, r() * N, Math.floor(r() * 3)]);
    fill(d, (x, y) => {
      let b1 = 1e9, k = 0; for (let i = 0; i < pts.length; i++) for (const [ox, oy] of [[0, 0], [N, 0], [-N, 0], [0, N], [0, -N]]) { const dd = Math.max(Math.abs(x - pts[i][0] - ox), Math.abs(y - pts[i][1] - oy) * 1.3); if (dd < b1) { b1 = dd; k = pts[i][2]; } }
      if (k === 0) return y % 5 === 4 ? hex('#2a1a0e') : mul(hex('#6a4e2e'), 0.9 + r() * 0.12);
      if (k === 1) return mix(hex('#6a3a1e'), hex('#9a5a2a'), r()) ;
      return (x + y) % 4 === 0 ? hex('#4a4a30') : mul(hex('#7a7046'), 0.9 + r() * 0.1);
    });
    for (let i = 0; i < 14; i++) put(d, Math.floor(r() * N), Math.floor(r() * N), hex('#c0c0b0'));
  };
  // берёста пластами (волчий народ)
  T.roof_birch = (d, name, r) => { T.birch(d, name, r); for (let i = 0; i < 20; i++) put(d, Math.floor(r() * N), Math.floor(r() * N), mix(hex('#3a4a2a'), hex('#5a6a3a'), r())); };
  // кость/слоновая кость для рогов, клыков и наверший
  T.ivory = (d, name, r) => { noisy(d, r, hex('#b8a888'), hex('#eee2c8'), [[hex('#9a8a6a'), 0.03]], 2, 8); for (let y = 0; y < N; y += 5) for (let x = 0; x < N; x++) if (r() < 0.6) put(d, x, y, mul(get(d, x, y), 0.88)); };
  // подложка шляпки снизу — пластинки
  T.gills = (d, name, r) => { fill(d, (x, y) => mul(hex('#d8c8a8'), (x % 3 === 0 ? 0.7 : 1) * (0.9 + r() * 0.1))); };
  // уголь и железо жаровни
  T.ironbowl = (d, name, r) => noisy(d, r, hex('#1e1e22'), hex('#4a4a52'), [[hex('#6a5a4a'), 0.05]], 3, 10);
})(window.EOF);
