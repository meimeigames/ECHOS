'use strict';
// Вода и трясина: в трясину можно войти — ноги вязнут, идёшь медленно; в глубокую воду — вплавь.
// Вплавь: медленно, голова у самой воды, бегом и прыжком нельзя, факел гаснет; тяжёлый доспех или
// перегруз тянут на дно — сбрось лишнее или выбирайся на берег. Звери и люди за тобой в воду не идут.
(function (E) {
  const G = E.G, Gm = E.Gm, T = E.T, TL = E.TL, RT = E.RT, U = E.U;
  // трясина — проходима, но вязкая (как мелководье, только медленнее)
  if (TL[T.BOG]) Object.assign(TL[T.BOG], { walk: 1, water: 1, cost: 3, bog: 1 });
  // плыть может каждый
  Gm.swim = () => true;
  const deepAt = (x, y) => { const m = G.map; if (!m || x < 0 || y < 0 || x >= m.w || y >= m.h) return false; const t = TL[m.tiles[y * m.w + x]]; return !!t && t.water === 2 && !t.walk && !m.underwater; };
  // в прыжке над водой ты ещё не в воде: ни скорости не теряешь, ни факела
  const airborne = () => !!(RT && (RT.jy > 0.02 || RT.jv > 0));
  Gm.swimming = () => { const P = G.P; return !!(P && deepAt(P.x, P.y) && !airborne()); };
  // тяжесть: латы, кольчуга или сумка тяжелее, чем по силам
  const heavy = () => {
    const P = G.P, body = P.eq && (P.eq.body || P.eq.armor);
    const armor = body && /plate|mail|lat|кольч|лат/i.test(String(body.b || '') + ' ' + String(body.n || ''));
    return armor || (Gm.weight && Gm.cap && Gm.weight() > Gm.cap() * 0.85);
  };
  if (RT) {
    const sp0 = RT.speed;
    RT.speed = function () { let v = sp0.apply(this, arguments); if (Gm.swimming()) v = Math.min(v, RT.WALK * 0.45); return v; };
    const j0 = RT.jump;
    RT.jump = function () { if (Gm.swimming()) return false; return j0.apply(this, arguments); };
  }
  let was = false, lastPull = 0, lastBog = 0;
  // каждый ход мира: что делает вода
  const tk0 = Gm.tick;
  Gm.tick = function () {
    const r = tk0.apply(this, arguments);
    try {
      const P = G.P, m = G.map;
      if (!P || P.dead || !m) return r;
      const sw = Gm.swimming();
      if (sw && !was) {
        Gm.msg('Ты плывёшь. Медленно, бегом не выйдет.', '#80b0e0');
        if (P.light > 0) { P.light = 0; Gm.msg('Факел шипит и гаснет.', '#a0a0a0'); }
        if (E.RT) E.RT.run = false;
      }
      if (sw) {
        if (E.RT) E.RT.run = false;
        if (heavy() && performance.now() - lastPull > 2200) {
          lastPull = performance.now();
          Gm.hurtPlayer(Math.max(1, Math.round(P.mhp * 0.05)), 'drown');
          if (!P.dead) Gm.msg('Тяжесть тянет на дно! Сбрось доспех или плыви к берегу.', '#ff9a80');
        }
      }
      was = sw;
      const t = TL[m.tiles[P.y * m.w + P.x]];
      if (t && t.bog && performance.now() - lastBog > 20000) { lastBog = performance.now(); Gm.msg('Трясина засасывает ноги — каждый шаг через силу.', '#90a070'); }
    } catch (e) { /* вода подождёт */ }
    return r;
  };
  // ---------- мокрая одежда ----------
  // P.wet 0…100: вброд — промокаешь по пояс (55), вплавь — насквозь (100), под дождём — понемногу.
  // Сохнешь со временем: у огня быстро, под крышей и в зной — быстрее, в мороз — медленно.
  // Мокрому в холод холоднее: к холоду места прибавляется до целой ступени; в прохладу (север, ночь, зима)
  // насквозь мокрого начинает знобить, даже если сухому было бы терпимо.
  const D = E.D;
  if (D.effects && !D.effects.soaked) D.effects.soaked = { id: 'soaked', n: 'Мокрая одежда', kind: 'state', d: 'Одежда мокрая и липнет к телу. В холод мёрзнешь сильнее. Обсохнуть — у огня или под крышей.' };
  const wetCold = () => { const w = (G.P && G.P.wet) || 0; return w > 60 ? 1 : w > 25 ? 0.5 : 0; };
  const cool = () => { const m = G.map; if (!m || !m.outdoor) return false; const b = D.biomes[m.biome] || {}; if (b.hot || /desert|savanna|volcan|ash/.test(m.biome || '')) return false; return (m.region && m.region.t < 0.5) || Gm.season() === 3 || (Gm.night() && Gm.season() !== 1); };
  const cl0 = Gm.coldLevel;
  Gm.coldLevel = function () {
    let c = cl0.apply(this, arguments);
    const w = wetCold();
    if (!w) return c;
    if (c > 0) return c + w;
    const m = G.map;
    if (!m || !m.outdoor || (E.TL[m.tiles[G.P.y * m.w + G.P.x]] || {}).indoor) return c;
    return w >= 1 && cool() ? 0.5 : c;
  };
  Gm.wetLevel = () => (G.P && G.P.wet) || 0;
  let lastT = null, wasWet = 0, lastWetMsg = -1e9;
  const tk1 = Gm.tick;
  Gm.tick = function () {
    const r = tk1.apply(this, arguments);
    try {
      const P = G.P, m = G.map;
      if (!P || P.dead || !m) return r;
      const now = G.S.time, dt = lastT == null ? 0 : Math.max(0, Math.min(120, now - lastT));
      lastT = now;
      const t = TL[m.tiles[P.y * m.w + P.x]] || {};
      let w = P.wet || 0;
      const before = w;
      if (!airborne() && !m.underwater) {
        if (Gm.swimming()) w = 100;
        else if (t.water && !t.boat && !t.bridge) w = Math.max(w, t.bog ? 65 : 55);
      }
      const roof = !m.outdoor || t.indoor;
      const rain = !roof && ['rain', 'storm'].includes(Gm.weather());
      if (rain) { const cloak = P.eq && Object.values(P.eq).some((it) => it && /cloak|плащ|hood|капюш/i.test((it.b || '') + ' ' + (it.n || ''))); w = Math.min(cloak ? 45 : 80, w + dt * (Gm.weather() === 'storm' ? 1.2 : 0.6) * (cloak ? 0.5 : 1)); }
      else if (dt && !(t.water && !airborne())) {
        let k = 0.8;
        if (Gm.nearFire && Gm.nearFire(2)) k *= 4;
        if (roof) k *= 1.5;
        const b = D.biomes[m.biome] || {};
        if (b.hot || /desert|savanna|volcan/.test(m.biome || '')) k *= 2;
        if (b.cold) k *= 0.5;
        if (!roof && !Gm.night() && Gm.weather() === 'clear') k *= 1.4;
        w = Math.max(0, w - dt * k);
      }
      P.wet = w;
      if (w > 20) { if (!Gm.hasFx('soaked')) Gm.fx('soaked', 600); else { const f = P.fx.find((x) => x.id === 'soaked'); if (f) f.until = now + 600; } }
      else if (Gm.hasFx('soaked')) { Gm.rmFx('soaked'); if (wasWet > 20) Gm.msg('Ты обсох[|ла].', '#e0d0a0'); }
      if (before <= 25 && w > 25 && performance.now() - lastWetMsg > 15000) { lastWetMsg = performance.now(); Gm.msg(w >= 100 ? 'Ты промок[|ла] до нитки.' : 'Ноги и подол промокли.', '#80b0e0'); if (Gm.coldLevel() > 0) Gm.msg('Мокрая одежда холодит — в такую погоду это опасно. Обсохни у огня.', '#a0c0ff'); }
      wasWet = w;
    } catch (e) { /* сухо */ }
    return r;
  };

  // голова у воды: камера ниже, пока плывёшь
  const UI = E.UI;
  UI.swimDip = () => (Gm.swimming() ? 0.42 : 0);
})(window.EOF);
