'use strict';
// Правки по итогам проверки качества: то, что мешало играть, но не было ошибкой в коде.
//  • Прибытие на карту (лестница в подземелье, телепорт, загрузка): взгляд не упирается в стену в полуклетке —
//    камера поворачивается туда, где больше всего видно. Переход через край земли (идёшь дальше) — не трогает взгляд.
(function (E) {
  const G = E.G, Gm = E.Gm, TL = E.TL;
  const P8 = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => k * Math.PI / 4);
  // сколько клеток видно прямо по направлению yaw (вперёд — (sin, -cos))
  function sight(m, x0, y0, yaw, max) {
    const dx = Math.sin(yaw), dy = -Math.cos(yaw);
    let n = 0;
    for (let s = 1; s <= max; s++) {
      const x = Math.floor(x0 + 0.5 + dx * s), y = Math.floor(y0 + 0.5 + dy * s);
      if (x < 0 || y < 0 || x >= m.w || y >= m.h) break;
      const t = TL[m.tiles[y * m.w + x]];
      if (!t || !t.see) break;
      n++;
    }
    return n;
  }
  E.Polish = {
    // повернуть взгляд в самую открытую сторону, если сейчас перед глазами стена
    faceOpen: function (force) {
      const V3 = E.UI && E.UI.V3, m = G.map, P = G.P;
      if (!V3 || !m || !P) return false;
      const cur = sight(m, P.x, P.y, V3.yaw || 0, 6);
      if (cur >= 3 && !force) return false;
      let best = V3.yaw || 0, bs = cur;
      for (const a of P8) { const s = sight(m, P.x, P.y, a, 8) + sight(m, P.x, P.y, a + 0.3, 5) * 0.3 + sight(m, P.x, P.y, a - 0.3, 5) * 0.3; if (s > bs + 0.5) { bs = s; best = a; } }
      if (best === V3.yaw) return false;
      V3.yaw = V3.yawT = best;
      V3.pitch = 0;
      return true;
    },
    sight,
  };
  const lm0 = Gm.loadMap;
  Gm.loadMap = function (key, px, py, how) {
    const was = G.map ? G.map.kind : null;
    const r = lm0.apply(this, arguments);
    try {
      const edge = how === 'walk' && was === 'over' && G.map && G.map.kind === 'over';
      if (!edge) E.Polish.faceOpen(false);
    } catch (e) { console.warn('polish face', e); }
    return r;
  };
  // начало жизни и загрузка ставят героя на место уже после карты (переулок, у костра, где сохранились)
  const sl0 = Gm.startLife;
  Gm.startLife = function () { const r = sl0.apply(this, arguments); try { if (G.map) E.Polish.faceOpen(false); } catch (e) { console.warn('polish start', e); } return r; };
  if (E.Save && E.Save.load) {
    const ld0 = E.Save.load;
    E.Save.load = function () { const r = ld0.apply(this, arguments); try { if (r && G.map) E.Polish.faceOpen(false); } catch (e) { console.warn('polish load', e); } return r; };
  }
})(window.EOF);
