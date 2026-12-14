/* ---------- Package 4: Inn, Pit, Captives, Tribute Hoard, Cut Rights & Craft Owners (Б5, Б6, Б4б) ---------- */
// Pure view layer reading g.builds, a.captive/a.thrall, a.car, SIM.meetView, SIM.captivesView,
// SIM.fortView().hoard, SIM.woodlandView().cutRight, SIM.ironView, SIM.wayView()[i].ware.
// All 3D models use Package 0 shared instanced pools (0 new draw calls).

function p4EventMatch(e) {
  if (!e || !e.text) return null;
  const t = e.text;
  if (e.type === 'battle' && /уводят в плен/i.test(t)) return { name: 'chain', label: 'Пленные', tone: 'danger' };
  if (e.type === 'law') {
    if (/выкупает из плена/i.test(t)) return { name: 'scale', label: 'Выкуп из плена', tone: 'accent' };
    if (/остаётся.*рабом|становится рабом/i.test(t)) return { name: 'chain', label: 'Рабство', tone: 'danger' };
    if (/отпускает на волю/i.test(t)) return { name: 'flag', label: 'Воля', tone: 'accent' };
    if (/бежит из плена|бежит из рабства/i.test(t)) return { name: 'bolt', label: 'Побег', tone: 'accent' };
  }
  if (e.type === 'market' && /постоялый двор/i.test(t)) return { name: 'inn', label: 'Постоялый двор', tone: 'accent' };
  if (e.type === 'forest' && /право рубить лес|право рубки/i.test(t)) return { name: 'forest', label: 'Право рубки', tone: 'accent' };
  if (e.type === 'trade' && /заморский корабль/i.test(t)) return { name: 'ship', label: 'Заморский корабль', tone: 'accent' };
  if (e.type === 'tech' || e.type === 'trade' || e.type === 'gov') {
    if (/становится хозяином кузни|хозяином кузни|забирает кузню|хозяином печи|хозяином горна|хозяином солеварни/i.test(t)) {
      return { name: 'anvil', label: 'Хозяин мастерской', tone: 'accent' };
    }
    if (/богаче вождя/i.test(t)) return { name: 'coin', label: 'Богаче вождя', tone: 'accent' };
    if (/зависит от железа/i.test(t)) return { name: 'anvil', label: 'Зависимость от железа', tone: 'danger' };
  }
  return null;
}

if (typeof EVENT_ICON_RULES !== 'undefined') EVENT_ICON_RULES.push(p4EventMatch);

// Click handler for [data-person="id"] buttons (jump to person card & map)
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('[data-person]');
  if (!b) return;
  const id = +b.dataset.person;
  const a = S && S._a && S._a.get(id);
  if (!a) return;
  ev.preventDefault(); ev.stopPropagation();
  const vh = $('vhist'); if (vh && b.closest('#vhist')) vh.hidden = true;
  if (typeof selHouse !== 'undefined') selHouse = null;
  sel = id; follow = false; followVillage = directed = null;
  card();
  const pos = (typeof D !== 'undefined' && D.get(id)) || a;
  if (pos && typeof gotoMapPoint === 'function') gotoMapPoint(pos.x, pos.y, 2.8, 220);
});

/* ---------- 1. Roadside Inn (inn, 14x9) ---------- */
registerBuildingKind('inn', {
  label: 'постоялый двор', fp: { width: 14, depth: 9 }, minZoom2D: 1.15,
  build3D(B, bd, state, { P, roofC }) {
    const { width: w, depth: d } = buildFootprint(bd);
    if (state === 'ruin' || state === 'burned') { buildGenericRuin3D(B, w, d, state, P); return; }
    const worn = state === 'worn', closed = !!bd.closed, hs = worn ? 0.86 : 1;
    const wCol = worn || closed ? P.rot : P.hallWall;
    const rCol = worn || closed ? P.rot : P.shingleWarm;
    // Main long timber inn house shifted back to leave front wagon courtyard (tavern.glb)
    if (B.kit.pools.tavern) {
      const sx = w / 11, sz = (d * 0.68) / 8;
      const tint = new B.kit.T.Color(worn || closed ? 0x9b9082 : 0xf2e8d8);
      B.put('tavern', 0, 0, -1.5, sx, hs, sz, tint, 0, 0, worn ? 0.06 : 0);
      if (!closed && !worn) {
        B.smoke(3.1 * sx, 11.7 * hs, -1.5 - 1.5 * sz, 0.85);
        B.put('glowBox', -3.2 * sx, 3.05 * hs, -1.5 + 3.45 * sz, 1.3 * sx, 0.95 * hs, 0.25);
      }
    } else {
      B.put(worn || closed ? 'wornBox' : 'woodBox', 0, 2.8 * hs, -1.5, w, 5.6 * hs, d * 0.62, wCol);
      B.put(worn || closed ? 'wornRoof' : 'shingleX', 0, 5.4 * hs, -1.5, w + 0.5, 4.4 * hs, d * 0.68, rCol, 0, 0, worn ? 0.08 : 0);
      B.put('stoneBox', w * 0.28, 9.2 * hs, -2.2, 1.5, 4.0, 1.5, P.chimney);
      if (!closed && !worn) {
        B.smoke(w * 0.28, 11.8 * hs, -2.2, 0.85);
        B.put('glowBox', -w * 0.18, 2.4 * hs, -1.5 + d * 0.315, 1.6, 1.3, 0.3);
      }
    }
    // Courtyard wattle fence with wide wagon gate in front (+Z)
    const fy = d * 0.52;
    B.put('woodBox', -w * 0.5, 0.65, 1.2, 0.32, 1.3, d * 0.65, P.fence);
    B.put('woodBox', w * 0.5, 0.65, 1.2, 0.32, 1.3, d * 0.65, P.fence);
    B.put('woodBox', -w * 0.34, 0.65, fy, w * 0.32, 1.3, 0.32, P.fence);
    B.put('woodBox', w * 0.34, 0.65, fy, w * 0.32, 1.3, 0.32, P.fence);
    // Wide gate posts + hanging inn signboard
    B.put('woodCyl', -2.4, 2.0, fy, 0.95, 4.0, 0.95, P.palisade);
    B.put('woodCyl', 2.4, 2.0, fy, 0.95, 4.0, 0.95, P.palisade);
    B.put('woodBox', 0, 3.8, fy, 5.6, 0.75, 0.8, P.palisade);
    // Hitching rail outside front right
    B.put('woodCyl', w * 0.3, 0.9, fy + 1.6, 0.45, 1.8, 0.45, P.fence);
    B.put('woodCyl', w * 0.48, 0.9, fy + 1.6, 0.45, 1.8, 0.45, P.fence);
    B.put('woodBox', w * 0.39, 1.5, fy + 1.6, w * 0.22, 0.35, 0.35, P.fence);
    if (closed) {
      // Boarded shutters & barred gate when inn is closed
      B.put('wornBox', 0, 2.2, fy, 4.6, 2.4, 0.5, P.rot);
      B.put('wornBox', -3.0, 2.6, 1.4, 2.6, 1.6, 0.4, P.rot);
      B.put('wornBox', 3.0, 2.6, 1.4, 2.6, 1.6, 0.4, P.rot);
    } else {
      B.put('accentBox', 2.9, 3.2, fy + 0.6, 1.6, 1.2, 0.35, P.gold);
    }
  },
  draw2D(c, bd, state, { px }) {
    const { width: w, depth: d } = buildFootprint(bd);
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, w, d, state, px); return; }
    const closed = !!bd.closed;
    // Front courtyard
    c.fillStyle = C.dark ? 'rgba(130,108,74,.32)' : 'rgba(182,152,102,.32)';
    c.fillRect(-w / 2, -d / 2, w, d);
    c.strokeStyle = C.dark ? '#b6925e' : '#7b582c'; c.lineWidth = px(1.1);
    c.strokeRect(-w / 2, -d / 2, w, d);
    // Main long roof
    c.fillStyle = closed ? (C.dark ? '#544b42' : '#786e62') : (C.dark ? '#b8763e' : '#c67c3c');
    c.fillRect(-w / 2, -d / 2, w, d * 0.62);
    c.strokeStyle = closed ? (C.dark ? '#8a7e72' : '#4a423a') : (C.dark ? '#f0ca7a' : '#5e3814');
    c.lineWidth = px(1.3); c.strokeRect(-w / 2, -d / 2, w, d * 0.62);
    if (closed) {
      // Boarded X over closed inn
      c.beginPath(); c.moveTo(-w * 0.35, -d * 0.4); c.lineTo(w * 0.35, d * 0.05);
      c.moveTo(w * 0.35, -d * 0.4); c.lineTo(-w * 0.35, d * 0.05); c.stroke();
    } else {
      // Wide gate gap mark + hitching post
      c.fillStyle = C.dark ? '#f0ca7a' : '#8a5a18';
      c.fillRect(-2.4, d / 2 - 1.1, 1.2, 2.2); c.fillRect(1.2, d / 2 - 1.1, 1.2, 2.2);
    }
  }
});

/* ---------- 2. Captives Pit (pit, 4x4) ---------- */
registerBuildingKind('pit', {
  label: 'яма для пленных', fp: { width: 4, depth: 4 }, minZoom2D: 1.25,
  build3D(B, bd, state, { P }) {
    B.put('earthBox', 0, 0.25, 0, 5.2, 0.55, 5.2, P.earth);
    B.put('earthBox', 0, 0.45, 0, 3.8, 0.45, 3.8, P.ditch);
    if (state !== 'ruin' && state !== 'burned') {
      // Pole grate laid across the pit
      for (const lx of [-1.4, -0.45, 0.45, 1.4]) B.put('woodCyl', lx, 0.78, 0, 0.36, 4.4, 0.36, P.palisade, 0, Math.PI / 2, 0);
      for (const lz of [-1.4, 1.4]) B.put('woodCyl', 0, 0.92, lz, 0.38, 4.4, 0.38, P.palisade, 0, 0, Math.PI / 2);
    }
  },
  draw2D(c, bd, state, { px }) {
    c.fillStyle = C.dark ? '#181410' : '#3a3026';
    c.fillRect(-2.4, -2.4, 4.8, 4.8);
    c.strokeStyle = C.dark ? '#a88456' : '#6c4e28'; c.lineWidth = px(1.1);
    c.strokeRect(-2.4, -2.4, 4.8, 4.8);
    if (state !== 'ruin' && state !== 'burned') {
      c.beginPath();
      for (const x of [-1.2, 0, 1.2]) { c.moveTo(x, -2.4); c.lineTo(x, 2.4); }
      c.moveTo(-2.4, 0); c.lineTo(2.4, 0);
      c.stroke();
    }
  }
});

/* ---------- 3. Craft Workshops (smithy, kiln, bloomery, saltern + B5/B3b bath, thing, tavern, mill) ---------- */
registerBuildingKind('smithy', {
  label: 'кузня', fp: { width: 10, depth: 8 }, minZoom2D: 1.25,
  build3D(B, bd, state, { P }) {
    const { width: w, depth: d } = buildFootprint(bd);
    if (state === 'ruin' || state === 'burned') { buildGenericRuin3D(B, w, d, state, P); return; }
    const worn = state === 'worn', hs = worn ? 0.86 : 1;
    const ironDark = new B.kit.T.Color(0x3a3d42);
    if (B.kit.pools.smithyWall) {
      const sx = w / 10, sz = d / 8, tilt = worn ? 0.07 : 0;
      B.put('smithyWall', 0, 0, 0, sx, hs, sz, worn ? P.rot : P.longWall, 0, 0, tilt);
      B.put('smithyRoof', 0, 0, 0, sx, hs, sz, worn ? P.rot : P.tesRoof, 0, 0, tilt);
      B.put('smithyStone', 0, 0, 0, sx, hs, sz, P.stone);
      B.put('smithyTrim', 0, 0, 0, sx, hs, sz, ironDark);
      if (!worn) B.put('smithyEmber', 0, 0, 0, sx, hs, sz);
      B.smoke(3.1 * sx, 12.2 * hs, -0.5 * sz, 0.95);
    } else {
      // Fallback: Early-medieval dark timber smithy with stone hearth/chimney & glowing forge
      B.put(worn ? 'wornBox' : 'woodBox', 0, 2.5 * hs, 0, w, 5.0 * hs, d, worn ? P.rot : P.darkTimber);
      B.put(worn ? 'wornRoof' : 'shingleX', 0, 4.9 * hs, 0, w + 0.4, 3.6 * hs, d + 0.4, worn ? P.rot : P.tesDark);
      B.put('stoneCyl', w * 0.32, 6.8 * hs, -d * 0.15, 2.2, 7.6, 2.2, P.chimney);
      B.put('glowBox', w * 0.35, 1.6, d * 0.25, 2.2, 1.8, 1.6);
      B.put('charBox', -w * 0.3, 1.0, d * 0.56, 2.2, 1.5, 1.2, ironDark); // outdoor anvil
      B.smoke(w * 0.32, 11.4 * hs, -d * 0.15, 0.95);
    }
  },
  draw2D(c, bd, state, { px }) {
    const { width: w, depth: d } = buildFootprint(bd);
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, w, d, state, px); return; }
    c.fillStyle = C.dark ? '#4d525a' : '#646a72'; c.fillRect(-w / 2, -d / 2, w, d);
    c.strokeStyle = C.dark ? '#b8c0ca' : '#2c3036'; c.lineWidth = px(1.1); c.strokeRect(-w / 2, -d / 2, w, d);
    c.fillStyle = '#ff8828'; c.beginPath(); c.arc(w * 0.25, 0, 1.5, 0, 7); c.fill();
  }
});

registerBuildingKind('kiln', {
  label: 'гончарная печь', fp: { width: 8, depth: 8 }, minZoom2D: 1.25,
  build3D(B, bd, state, { P }) {
    if (state === 'ruin' || state === 'burned') { buildGenericRuin3D(B, 8, 8, state, P); return; }
    const worn = state === 'worn', hs = worn ? 0.88 : 1;
    if (B.kit.pools.furnace) {
      const tint = new B.kit.T.Color(worn ? 0xa69888 : 0xf4e4d6);
      B.put('furnace', 0, 0, 0, 1, hs, 1, tint, 0, 0, worn ? 0.05 : 0);
      if (!worn) B.put('glowBox', -1.2, 1.15, 3.25, 1.25, 1.1, 0.35);
      B.smoke(-1.2, 8.6 * hs, 0, 0.72);
    } else {
      const clay = new B.kit.T.Color(C.dark ? 0xb46d44 : 0xc97b4c);
      B.put('earthCone', -1.2, 2.2, 0, 6.4, 4.4, 6.4, clay);
      B.put('stoneCyl', -1.2, 4.8, 0, 2.0, 2.6, 2.0, clay);
      B.put('woodBox', 2.8, 1.6, 0, 3.6, 3.2, 5.2, P.storeWall);
      B.put('roofX', 2.8, 3.1, 0, 4.0, 2.0, 5.6, P.storeRoof);
      B.smoke(-1.2, 6.8, 0, 0.72);
    }
  },
  draw2D(c, bd, state, { px }) {
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, 8, 8, state, px); return; }
    c.fillStyle = C.dark ? '#b86c42' : '#c67546';
    c.beginPath(); c.arc(0, 0, 3.6, 0, 7); c.fill();
    c.strokeStyle = C.dark ? '#e6a67c' : '#6c3416'; c.lineWidth = px(1.0); c.stroke();
    c.fillStyle = '#ff9638'; c.beginPath(); c.arc(0, 0, 1.1, 0, 7); c.fill();
  }
});

registerBuildingKind('bloomery', {
  label: 'сыродутный горн', fp: { width: 9, depth: 8 }, minZoom2D: 1.25,
  build3D(B, bd, state, { P }) {
    if (state === 'ruin' || state === 'burned') { buildGenericRuin3D(B, 9, 8, state, P); return; }
    const worn = state === 'worn', hs = worn ? 0.88 : 1;
    if (B.kit.pools.furnace) {
      const tint = new B.kit.T.Color(worn ? 0x8a8078 : 0xb8aca4);
      B.put('furnace', 0, 0, 0, 1.06, 1.08 * hs, 1.04, tint, 0, 0, worn ? 0.05 : 0);
      if (!worn) B.put('glowBox', -1.28, 1.25 * hs, 3.38, 1.45, 1.3, 0.4);
      B.put('charBox', -4.2, 0.85, 1.6, 2.6, 1.7, 2.6, P.burnt); // charcoal stack
      B.smoke(-1.28, 9.2 * hs, 0, 1.0);
    } else {
      const clay = new B.kit.T.Color(C.dark ? 0x8a5b44 : 0x9e6a50);
      B.put('earthCone', 0, 3.0, 0, 5.4, 6.0, 5.4, clay);
      B.put('stoneCyl', 0, 6.4, 0, 2.4, 2.6, 2.4, P.chimney);
      B.put('glowBox', 0, 1.3, 2.4, 1.8, 1.6, 1.0);
      B.put('charBox', -3.6, 0.9, 1.4, 2.8, 1.8, 2.8, P.burnt);
      B.smoke(0, 8.6, 0, 1.0);
    }
  },
  draw2D(c, bd, state, { px }) {
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, 9, 8, state, px); return; }
    c.fillStyle = C.dark ? '#5a463e' : '#765c52';
    c.beginPath(); c.arc(0, 0, 3.8, 0, 7); c.fill();
    c.strokeStyle = C.dark ? '#a89a92' : '#3a2c26'; c.lineWidth = px(1.1); c.stroke();
    c.fillStyle = '#ff6e20'; c.beginPath(); c.arc(0, 0, 1.4, 0, 7); c.fill();
    c.fillStyle = '#221e1c'; c.fillRect(-4.6, 1.2, 2.4, 2.4);
  }
});

registerBuildingKind('saltern', {
  label: 'солеварня', fp: { width: 10, depth: 8 }, minZoom2D: 1.25,
  build3D(B, bd, state, { P }) {
    const { width: w, depth: d } = buildFootprint(bd);
    if (state === 'ruin' || state === 'burned') { buildGenericRuin3D(B, w, d, state, P); return; }
    const worn = state === 'worn';
    const saltCrust = new B.kit.T.Color(0xd8d4c8);
    putLogBuilding3D(B, -1.2, 0, 0, w * 0.72, 4.0, d * 0.84, worn ? P.rot : P.logWall, worn ? P.rot : P.daubRoof, 'thatch', 0, worn, false, P);
    // Stone brine-hearth pan with wooden rim and recessed pale salt crust (replaces untextured white cube!)
    B.put('stoneBox', 3.0, 0.65, 0, 3.6, 1.3, 4.4, P.stone);
    B.put('woodBox', 3.0, 1.32, 0, 3.3, 0.24, 4.1, P.darkTimber);
    B.put('earthBox', 3.0, 1.42, 0, 2.7, 0.16, 3.5, saltCrust);
    // Two weathered wooden salt barrels beside the shed
    B.put('woodCyl', -4.2, 0.68, d * 0.36, 1.05, 1.35, 1.05, P.barrel);
    B.put('woodCyl', -3.0, 0.62, d * 0.44, 0.92, 1.24, 0.92, P.barrel);
    B.smoke(-1.2, 7.6, 0, 0.8);
  },
  draw2D(c, bd, state, { px }) {
    const { width: w, depth: d } = buildFootprint(bd);
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, w, d, state, px); return; }
    c.fillStyle = C.dark ? '#8e7a5a' : '#b29b74'; c.fillRect(-w / 2, -d / 2, w * 0.65, d);
    c.fillStyle = C.dark ? '#e4e8ec' : '#f7f9fb'; c.fillRect(w * 0.12, -d * 0.36, w * 0.38, d * 0.72);
    c.strokeStyle = C.dark ? '#c8d0d8' : '#7a828a'; c.lineWidth = px(1.0); c.strokeRect(-w / 2, -d / 2, w, d);
  }
});

// Sculpted early-medieval silhouettes for B5 & B3b builds (tavern, bath, thing, mill)
registerBuildingKind('tavern', {
  label: 'корчма', fp: { width: 11, depth: 8 }, minZoom2D: 1.3,
  build3D(B, bd, state, { P }) {
    const { width: w, depth: d } = buildFootprint(bd);
    if (state === 'ruin' || state === 'burned') { buildGenericRuin3D(B, w, d, state, P); return; }
    const worn = state === 'worn', hs = worn ? 0.86 : 1;
    if (B.kit.pools.tavern) {
      const sx = w / 11, sz = d / 8;
      const tint = worn ? new B.kit.T.Color(0xa69b8a) : null;
      B.put('tavern', 0, 0, 0, sx, hs, sz, tint, 0, 0, worn ? 0.06 : 0);
      if (!worn) {
        B.put('glowBox', 3.2 * sx, 3.05 * hs, 3.45 * sz, 1.3 * sx, 0.95 * hs, 0.25);
        B.smoke(3.1 * sx, 11.8 * hs, -1.5 * sz, 0.78);
      }
    } else {
      B.put('woodBox', 0, 2.6, 0, w, 5.2, d, P.brewWall);
      B.put('shingleX', 0, 5.1, 0, w + 0.4, 3.8, d + 0.4, P.tesRoof);
      B.put('glowBox', w * 0.18, 2.1, d * 0.505, 1.6, 1.2, 0.25);
      B.put('woodCyl', -w * 0.35, 1.0, d * 0.58, 1.8, 2.0, 1.8, P.barrel);
      B.smoke(w * 0.25, 9.6, 0, 0.78);
    }
  },
  draw2D(c, bd, state, { px }) {
    const { width: w, depth: d } = buildFootprint(bd);
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, w, d, state, px); return; }
    c.fillStyle = C.dark ? '#b66936' : '#c67238'; c.fillRect(-w / 2, -d / 2, w, d);
    c.strokeStyle = C.dark ? '#eab86e' : '#5e2e10'; c.lineWidth = px(1.0); c.strokeRect(-w / 2, -d / 2, w, d);
  }
});

registerBuildingKind('bath', {
  label: 'баня', fp: { width: 6, depth: 5 }, minZoom2D: 1.4,
  build3D(B, bd, state, { P }) {
    if (state === 'ruin' || state === 'burned') { buildGenericRuin3D(B, 6, 5, state, P); return; }
    const worn = state === 'worn';
    putLogBuilding3D(B, 0, 0, 0, 6.2, 3.3, 5.2, worn ? P.rot : P.logWall, worn ? P.rot : P.storeRoof, 'shingle', 0, worn, false, P);
    B.put('stoneBox', 1.4, 5.2, -0.9, 1.15, 2.6, 1.15, P.chimney);
    B.smoke(1.4, 6.8, -0.9, 0.55);
  },
  draw2D(c, bd, state, { px }) {
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, 6, 5, state, px); return; }
    c.fillStyle = C.dark ? '#8e7454' : '#ab8d64'; c.fillRect(-3, -2.5, 6, 5);
    c.strokeStyle = C.dark ? '#4d3a24' : '#6c5232'; c.lineWidth = px(0.9); c.strokeRect(-3, -2.5, 6, 5);
  }
});

registerBuildingKind('thing', {
  label: 'место схода', fp: { width: 10, depth: 10 }, minZoom2D: 1.35,
  build3D(B, bd, state, { P }) {
    if (state === 'ruin' || state === 'burned') return;
    const rad = 4.6;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      B.put('stoneBox', Math.cos(a) * rad, 0.7, Math.sin(a) * rad, 1.8, 1.4, 1.2, P.stone, a + Math.PI / 2);
    }
    if (bd.overgrown && B.kit.pools.foliage) {
      B.put('foliage', 0, 1.2, 0, 4.4, 2.0, 4.4, new B.kit.T.Color(0x527a3e));
    }
  },
  draw2D(c, bd, _state, { px }) {
    c.strokeStyle = bd.overgrown ? (C.dark ? '#5a784c' : '#6e8c58') : (C.dark ? '#b6b0a2' : '#7b766c');
    c.lineWidth = px(1.1); c.setLineDash([px(2), px(2)]);
    c.beginPath(); c.arc(0, 0, 4.8, 0, 7); c.stroke(); c.setLineDash([]);
  }
});

registerBuildingKind('mill', {
  label: 'водяная мельница', fp: { width: 10, depth: 8 }, minZoom2D: 1.25,
  build3D(B, bd, state, { P }) {
    const { width: w, depth: d } = buildFootprint(bd);
    if (state === 'ruin' || state === 'burned') { buildGenericRuin3D(B, w, d, state, P); return; }
    const worn = state === 'worn', hs = worn ? 0.88 : 1;
    if (B.kit.pools.mill) {
      const tint = worn ? new B.kit.T.Color(0xa69b8a) : null;
      B.put('mill', 0, 0, 0, w / 10, hs, d / 8, tint, 0, 0, worn ? 0.05 : 0);
    } else {
      B.put('woodBox', 0, 2.7, 0, w, 5.4, d, P.logWall);
      B.put('shingleX', 0, 5.3, 0, w + 0.4, 4.0, d + 0.4, P.shingle);
      B.put('woodCyl', w * 0.56, 2.2, 0, 4.8, 1.1, 4.8, P.palisade, 0, 0, Math.PI / 2);
    }
  },
  draw2D(c, bd, state, { px, roof }) {
    const { width: w, depth: d } = buildFootprint(bd);
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, w, d, state, px); return; }
    c.fillStyle = roof || (C.dark ? '#9c784a' : '#b28854'); c.fillRect(-w / 2, -d / 2, w, d);
    c.strokeStyle = C.dark ? '#59b3cf' : '#2a6f8c'; c.lineWidth = px(1.3);
    c.beginPath(); c.moveTo(w / 2 + 1.4, -2.6); c.lineTo(w / 2 + 1.4, 2.6); c.stroke();
  }
});

/* ---------- Person Card Line for Captives & Thralls ---------- */
function captivePersonTxt(a) {
  if (!a) return '';
  const f = a.sex === 'f';
  if (a.captive) {
    const byG = a.captive.by && S._g.get(a.captive.by);
    const byName = byG ? `«${esc(byG.name)}»` : 'чужой деревне';
    const fromName = a.captive.fromName ? `, родом из «${esc(a.captive.fromName)}»` : '';
    const yrTxt = a.captive.t !== undefined ? ` (с г.${Math.floor(a.captive.t / 360)})` : '';
    return `<p class="rel" style="color:var(--red)">${uiIcon('chain', 'card-ico')}<b>В плену</b> у ${byName}${fromName}${yrTxt}${evLink(a.captive.ev)}.</p>`;
  }
  if (a.thrall) {
    const byG = a.thrall.by && S._g.get(a.thrall.by);
    const byName = byG ? `«${esc(byG.name)}»` : 'чужой деревне';
    const fromName = a.thrall.fromName ? `, родом из «${esc(a.thrall.fromName)}»` : '';
    const yrTxt = a.thrall.t !== undefined ? ` (с г.${Math.floor(a.thrall.t / 360)})` : '';
    return `<p class="rel">${uiIcon('chain', 'card-ico')}<b>${f ? 'Рабыня' : 'Раб'}</b> в ${byName}${fromName}${yrTxt}.</p>`;
  }
  return '';
}

/* ---------- Caravan Cargo Glyph on 2D Map ---------- */
function drawCaravanCargo2D(c, cx, cy, good, px) {
  if (good === 'iron' || good === 'ironTools') {
    // Dark iron bloom / anvil bar
    c.fillStyle = C.dark ? '#9ea8b4' : '#3a4048';
    c.fillRect(cx - 4.5, cy - 6.8, 9, 3.8);
    c.strokeStyle = C.dark ? '#dce4ec' : '#181c20'; c.lineWidth = px(0.8);
    c.strokeRect(cx - 4.5, cy - 6.8, 9, 3.8);
  } else if (good === 'salt') {
    // Bright whitish salt mound
    c.fillStyle = '#f2f4f7';
    c.beginPath(); c.moveTo(cx - 4.5, cy - 3.2); c.lineTo(cx, cy - 7.8); c.lineTo(cx + 4.5, cy - 3.2); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(70,80,90,.65)'; c.lineWidth = px(0.7); c.stroke();
  } else if (good === 'pots') {
    // Terracotta pot
    c.fillStyle = C.dark ? '#d67e4c' : '#b85a2a';
    c.beginPath(); c.arc(cx, cy - 5.2, 2.8, 0, 7); c.fill();
    c.fillRect(cx - 1.6, cy - 8.2, 3.2, 1.4);
  } else {
    const col = good === 'wood' ? (C.dark ? '#b07a45' : '#8a5a2b')
      : good === 'stone' ? (C.dark ? '#a8adb5' : '#7d8590')
      : good === 'tools' ? C.slate
      : (C.dark ? '#d6b04e' : '#c79a2e');
    c.fillStyle = col;
    c.fillRect(cx - 4.5, cy - 6.5, 9, 3.5);
  }
}

/* ---------- Village Cards: Inn, Hoard, Captives, Cut Rights & Craft Owners ---------- */
const CRAFT_OWNER_ROLE = {
  smithy: ['Кузня', 'кузнец'],
  kiln: ['Гончарная печь', 'гончар'],
  bloomery: ['Сыродутный горн', 'мастер'],
  saltern: ['Солеварня', 'солевар']
};

function formatCraftOwner(kind, o) {
  if (!o) return null;
  const [title, role] = CRAFT_OWNER_ROLE[kind] || [kind, 'хозяин'];
  if (o.type === 'community') return `${title} — община`;
  if (o.type === 'chief') return `${title} — вождь${o.name ? ` ${o.name}` : ''}`;
  return `${title} — ${role}${o.name ? ` ${o.name}` : ''}`;
}

function vhInnAndCrafts(gid) {
  const g = S._g.get(gid);
  if (!g) return '';
  const mv = typeof SIM.meetView === 'function' ? SIM.meetView(S, g) : null;
  const cv = typeof SIM.captivesView === 'function' ? SIM.captivesView(S, g) : null;
  const fv = typeof SIM.fortView === 'function' ? SIM.fortView(S, g) : null;
  const wv = typeof SIM.woodlandView === 'function' ? SIM.woodlandView(S, g) : null;
  const iv = typeof SIM.ironView === 'function' ? SIM.ironView(S, g) : null;

  const parts = [];
  // Inn
  const innBuild = (g.builds || []).find(b => b.kind === 'inn' && b.state !== 'ruin');
  if (mv && mv.inn) {
    parts.push(`<p><b>Постоялый двор:</b> хозяин — ${esc(mv.inn.keeper || 'община')}${innBuild ? ` <button type="button" class="evlink" data-goto="${innBuild.x.toFixed(1)},${innBuild.y.toFixed(1)}">на карте</button>` : ''}.</p>`);
  } else if (innBuild && innBuild.closed) {
    parts.push(`<p><b>Постоялый двор:</b> закрыт (ставни заколочены).</p>`);
  }
  // Hoard
  if (fv && fv.hoard > 0) {
    parts.push(`<p><b>Казна дани:</b> ${fv.hoard} мер добра.</p>`);
  }
  // Woodland cut right
  if (wv && wv.cutRight) {
    parts.push(`<p><b>Право рубки:</b> рубит лес у «${esc(wv.cutRight.from)}» до г.${Math.floor(wv.cutRight.until / 360)}.</p>`);
  }
  // Captives & Thralls
  if (cv && (cv.captives.length || cv.thralls.length || cv.pit)) {
    const capHtml = cv.captives.map(p => `${esc(p.name)} <small>(из «${esc(p.from)}», г.${Math.floor(p.since / 360)})</small> <button type="button" class="evlink" data-person="${p.id}">к человеку</button>`).join('; ');
    const thrHtml = cv.thralls.map(p => `${esc(p.name)} <small>(из «${esc(p.from)}», г.${Math.floor(p.since / 360)})</small> <button type="button" class="evlink" data-person="${p.id}">к человеку</button>`).join('; ');
    const sub = [];
    if (capHtml) sub.push(`в плену: ${capHtml}`);
    if (thrHtml) sub.push(`рабы: ${thrHtml}`);
    if (!sub.length && cv.pit) sub.push('есть яма для пленных (сейчас пуста)');
    parts.push(`<p><b>Пленные и рабы:</b> ${sub.join('; ')}.</p>`);
  }
  // Craft owners & iron dependence
  if (iv) {
    const ows = ['smithy', 'kiln', 'bloomery', 'saltern'].map(k => formatCraftOwner(k, iv.owners && iv.owners[k])).filter(Boolean);
    if (ows.length) parts.push(`<p><b>Мастерские:</b> ${ows.map(esc).join('; ')}.</p>`);
    if (iv.ironDep) {
      parts.push(`<p><b>Железо:</b> зависит от железа «${esc(iv.ironDep.name)}» <button type="button" class="evlink" data-vh="${iv.ironDep.id}">к деревне</button>.</p>`);
    }
  }
  if (!parts.length) return '';
  return `<h4>${uiIcon('anvil', 'card-ico')}Двор, казна и мастерские</h4><div class="vh-crafts">${parts.join('')}</div>`;
}

function portraitCraftsLine(g) {
  if (!g) return '';
  const mv = typeof SIM.meetView === 'function' ? SIM.meetView(S, g) : null;
  const cv = typeof SIM.captivesView === 'function' ? SIM.captivesView(S, g) : null;
  const fv = typeof SIM.fortView === 'function' ? SIM.fortView(S, g) : null;
  const wv = typeof SIM.woodlandView === 'function' ? SIM.woodlandView(S, g) : null;
  const iv = typeof SIM.ironView === 'function' ? SIM.ironView(S, g) : null;
  const bits = [];
  if (mv && mv.inn) bits.push(`постоялый двор (${mv.inn.keeper || 'община'})`);
  if (fv && fv.hoard > 0) bits.push(`казна ${fv.hoard}`);
  if (cv && cv.captives.length) bits.push(`пленных ${cv.captives.length}`);
  if (cv && cv.thralls.length) bits.push(`рабов ${cv.thralls.length}`);
  if (wv && wv.cutRight) bits.push(`рубит лес у «${wv.cutRight.from}» до г.${Math.floor(wv.cutRight.until / 360)}`);
  if (iv && iv.owners) {
    const ows = ['smithy', 'kiln', 'bloomery', 'saltern'].map(k => formatCraftOwner(k, iv.owners[k])).filter(Boolean);
    if (ows.length) bits.push(ows.join(', '));
  }
  if (iv && iv.ironDep) bits.push(`зависит от железа «${iv.ironDep.name}»`);
  return bits.length ? `Хозяйство: ${esc(bits.join('; '))}.` : '';
}
