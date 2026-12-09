/* ---------- Package 3: Faith Buildings (Б7) — 4 shrine forms, priest house, chapel, hostel, skete, cloister ---------- */
// Pure view layer reading g.shrine.form, g.builds, g.monastery, g.site and SIM.holyView(S, g).
// Uses Package 0 shared instanced pools (0 new draw calls).

function holyEventMatch(e) {
  if (!e || e.type !== 'faith' || !e.text) return null;
  if (/становится монастырём/i.test(e.text)) return { name: 'monastery', label: 'Монастырь', tone: 'accent' };
  if (/ставить скит|ставит скит/i.test(e.text)) return { name: 'chapel', label: 'Скит', tone: 'accent' };
  if (/ставят часовню|ставит часовню/i.test(e.text)) return { name: 'chapel', label: 'Часовня у тропы', tone: 'accent' };
  if (/перестраивает святилище в храм/i.test(e.text)) return { name: 'temple', label: 'Храм', tone: 'accent' };
  if (/везут хлеб голодным/i.test(e.text)) return { name: 'grain', label: 'Милостыня', tone: 'accent' };
  if (/приют для паломников/i.test(e.text)) return { name: 'inn', label: 'Приют паломников', tone: 'accent' };
  if (/дом жреца/i.test(e.text)) return { name: 'house', label: 'Дом жреца', tone: 'accent' };
  return null;
}

if (typeof EVENT_ICON_RULES !== 'undefined') EVENT_ICON_RULES.push(holyEventMatch);

function faithHueOf(g, bd, W0) {
  const fid = (g && g.monastery && g.monastery.faith) || (bd && bd.owner && bd.owner.type === 'faith' && bd.owner.id) || (g && g.faith);
  const f = fid && W0 && W0.faiths && W0.faiths[fid];
  return f ? f.hue : (g ? g.hue : 42);
}

function shrineFormOf(bd, g, W0) {
  if (bd && bd.form) return bd.form;
  if (g && g.shrine && g.shrine.form) return g.shrine.form;
  if (g && typeof SIM.holyView === 'function') {
    const hv = SIM.holyView(W0, g);
    if (hv && hv.shrine && hv.shrine.form) return hv.shrine.form;
  }
  return 'hall';
}

function faithDyeCol(T, hue) {
  // Restrained early-medieval natural dye/pigment for ribbons, crests & spires (never neon)
  return new T.Color().setHSL(((hue % 360) + 360) % 360 / 360, 0.28, 0.36);
}

/* ---------- 1. Four Shrine Forms (grove, ring, hall, temple) ---------- */
registerBuildingKind('shrine', {
  label: 'святилище', fp: { width: 10, depth: 10 }, minZoom2D: 0,
  build3D(B, bd, state, { P, g, W0 }) {
    const fh = faithHueOf(g, bd, W0);
    const fCol = faithDyeCol(B.kit.T, fh);
    const form = shrineFormOf(bd, g, W0);
    const worn = state === 'worn', burned = state === 'burned', ruined = state === 'ruin' || burned;
    const season = SIM.seasonOf(W0.tick, W0.climate), winter = season === 0, autumn = season === 3;

    if (form === 'grove') {
      // Sacred grove: circular wattle fence, ancient trees tied with faith-colored ribbons, central idol/stone
      const rad = 7.0;
      for (let i = 0; i < 8; i++) {
        if (i === 0) continue; // entrance gap
        const a = (i / 8) * Math.PI * 2;
        B.put(burned ? 'charBox' : 'woodBox', Math.cos(a) * rad, 0.9, Math.sin(a) * rad, 5.2, 1.8, 0.5, burned ? P.burnt : P.fence, a + Math.PI / 2, 0, 0, true);
      }
      const leafC = new B.kit.T.Color(winter ? 0x76898d : autumn ? 0xbd842c : 0x346e32);
      const trees = [[-3.8, -3.2, 1.1], [3.6, -3.0, 0.95], [-2.8, 3.8, 1.0], [3.2, 3.4, 0.9]];
      for (const [tx, tz, sc] of trees) {
        if (burned) {
          B.put('charCyl', tx, 2.2 * sc, tz, 1.1 * sc, 4.4 * sc, 1.1 * sc, P.burnt);
        } else {
          B.put('woodCyl', tx, 3.6 * sc, tz, 1.3 * sc, 7.2 * sc, 1.3 * sc, P.longWall);
          // Graceful faith-colored cloth band & hanging sacred ribbon tied around each old trunk
          B.put('accentBox', tx, 4.1 * sc, tz, 1.38 * sc, 0.22, 1.38 * sc, fCol);
          B.put('accentBox', tx + 0.78 * sc, 3.55 * sc, tz + 0.18 * sc, 0.18, 1.05 * sc, 0.10, fCol, 0.35, 0, -0.18);
          if (B.kit.pools.foliage) B.put('foliage', tx, 8.2 * sc, tz, 5.6 * sc, 4.8 * sc, 5.6 * sc, leafC, tx);
        }
      }
      // Central standing idol / sacred stone
      B.put(burned ? 'charCyl' : 'stoneCyl', 0, 2.5, 0, 2.2, 5.0, 2.2, burned ? P.burnt : P.stone);
      if (!ruined) B.put('accentCone', 0, 5.6, 0, 2.4, 2.4, 2.4, fCol);
      return;
    }

    if (form === 'ring') {
      // Ancient weathered northern standing-stone circle: slightly leaning tapered boulders + mossy altar slab
      const rad = 6.8, n = 7;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + ((i % 2) ? 0.08 : -0.06);
        const h = (ruined ? 2.2 : 4.8) + (i % 3) * 1.15;
        const lean = ruined ? 0.38 : (((i % 3) - 1) * 0.075);
        const sx = 1.65 + (i % 2) * 0.45, sz = 1.15 + ((i + 1) % 2) * 0.35;
        B.put('stoneCyl', Math.cos(a) * rad, h * 0.46, Math.sin(a) * rad, sx, h, sz, P.stone, a + Math.PI / 2, lean, (i % 2 ? 0.04 : -0.04), true);
      }
      B.put('stoneCyl', 0, 0.72, 0, 4.1, 1.45, 3.2, P.stone, 0.3);
      if (!ruined) B.put('accentBox', 0, 1.54, 0, 2.0, 0.22, 1.5, fCol, 0.3);
      return;
    }

    if (form === 'temple') {
      // Grand temple: sculpted early-medieval stone-and-timber sanctuary (temple.glb) + faith-colored spire & gold cross
      if (ruined) {
        B.put('stoneBox', 0, 1.3, 0, 12.2, 2.6, 12.2, P.stone);
        buildGenericRuin3D(B, 10, 10, state, P);
        return;
      }
      const hs = worn ? 0.88 : 1;
      if (B.kit.pools.temple) {
        const tint = worn ? new B.kit.T.Color(0xa69b8a) : null;
        B.put('temple', 0, 0, 0, 1, hs, 1, tint, 0, 0, worn ? 0.05 : 0);
        // Faith-dyed spire/tent cap atop lantern tambour + gold finial cross
        B.put('accentCone', 0, 22.8 * hs, 0, 6.9, 8.8 * hs, 6.9, worn ? P.rot : fCol, Math.PI / 4);
        if (!worn) {
          B.put('accentBox', 0, 28.0 * hs, 0, 0.7, 3.4, 0.7, P.gold);
          B.put('accentBox', 0, 28.6 * hs, 0, 2.4, 0.65, 0.65, P.gold);
        }
        return;
      }
      const wCol = worn ? P.rot : P.stone;
      const rCol = worn ? P.rot : P.tesDark;
      B.put('stoneBox', 0, 1.5, 0, 12.6, 3.0, 12.6, P.stone);
      B.put(worn ? 'wornBox' : 'stoneBox', 0, 3.0 + 4.4 * hs, 0, 10.4, 8.8 * hs, 10.4, wCol);
      B.put(worn ? 'wornRoof' : 'shingleX', 0, 3.0 + 8.6 * hs, 0, 11.2, 5.2 * hs, 11.2, rCol, 0, 0, worn ? 0.08 : 0);
      B.put(worn ? 'wornBox' : 'stoneBox', 0, 3.0 + 13.4 * hs, 0, 5.4, 4.2 * hs, 5.4, wCol);
      B.put('accentCone', 0, 3.0 + 19.6 * hs, 0, 6.8, 9.2 * hs, 6.8, worn ? P.rot : fCol, Math.PI / 4);
      if (!worn) {
        B.put('accentBox', 0, 3.0 + 25.0 * hs, 0, 0.7, 3.4, 0.7, P.gold);
        B.put('accentBox', 0, 3.0 + 25.6 * hs, 0, 2.4, 0.65, 0.65, P.gold);
      }
      return;
    }

    // Default 'hall': timber shrine-hall on notched-log house.glb with steep тёс roof & faith-dyed gable finials
    if (ruined) { buildGenericRuin3D(B, 10, 11, state, P); return; }
    const hs = worn ? 0.86 : 1;
    const wCol = worn ? P.rot : P.hallWall;
    const rCol = worn ? P.rot : P.tesRoof;
    putLogBuilding3D(B, 0, 0, 0, 11.2, 6.8, 9.0, wCol, rCol, 'shingle', Math.PI / 2, worn, false, P);
    if (!worn) {
      B.put('accentCone', 0, 14.0 * hs, -5.6, 1.5, 2.5, 1.5, fCol);
      B.put('accentCone', 0, 14.0 * hs, 5.6, 1.5, 2.5, 1.5, fCol);
    }
  },
  draw2D(c, bd, state, { g, W0, px, zoom }) {
    const form = shrineFormOf(bd, g, W0);
    // At low island overview zoom, keep temples prominent; hide small shrine forms slightly or render crisp markers
    if (form !== 'temple' && zoom !== undefined && zoom < 1.05) return;
    const fh = faithHueOf(g, bd, W0);
    const fc = hueC(fh, 1, C.dark ? 6 : -6);
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, 10, 10, state, px); return; }

    if (form === 'grove') {
      c.strokeStyle = C.dark ? 'rgba(196,162,108,.85)' : 'rgba(128,94,50,.85)';
      c.lineWidth = px(1.2); c.setLineDash([px(2.5), px(1.5)]);
      c.beginPath(); c.arc(0, 0, 7.2, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
      c.fillStyle = C.dark ? '#3f8440' : '#4a8c44';
      for (const [tx, ty] of [[-3.6, -3.2], [3.6, -3.0], [-2.8, 3.6], [3.2, 3.4]]) {
        c.beginPath(); c.arc(tx, ty, 2.8, 0, 7); c.fill();
      }
      c.fillStyle = fc; c.beginPath(); c.arc(0, 0, 2.2, 0, 7); c.fill();
      return;
    }
    if (form === 'ring') {
      c.strokeStyle = C.dark ? 'rgba(176,172,162,.45)' : 'rgba(105,100,92,.45)';
      c.lineWidth = px(1.0); c.beginPath(); c.arc(0, 0, 6.8, 0, Math.PI * 2); c.stroke();
      c.fillStyle = C.dark ? '#b6b1a4' : '#7b766c';
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        c.beginPath(); c.arc(Math.cos(a) * 6.8, Math.sin(a) * 6.8, 1.55, 0, 7); c.fill();
      }
      c.fillStyle = fc; c.fillRect(-2.4, -1.7, 4.8, 3.4);
      return;
    }
    if (form === 'temple') {
      c.fillStyle = C.dark ? '#9c9688' : '#b2aba0';
      c.fillRect(-6.5, -6.5, 13, 13);
      c.strokeStyle = C.dark ? '#f5dc90' : '#4b3616';
      c.lineWidth = Math.max(1.5, px(1.6)); c.strokeRect(-6.5, -6.5, 13, 13);
      c.fillStyle = fc;
      c.beginPath();
      c.moveTo(0, -6.2); c.lineTo(5.4, 0); c.lineTo(0, 6.2); c.lineTo(-5.4, 0);
      c.closePath(); c.fill();
      c.strokeStyle = C.dark ? '#fff2c2' : '#fff8e4';
      c.lineWidth = Math.max(1.2, px(1.4));
      c.beginPath(); c.moveTo(-3.2, 0); c.lineTo(3.2, 0); c.moveTo(0, -3.2); c.lineTo(0, 3.2); c.stroke();
      return;
    }
    // 'hall'
    c.fillStyle = C.dark ? '#9a764c' : '#b28858';
    c.fillRect(-4.6, -5.6, 9.2, 11.2);
    c.strokeStyle = fc; c.lineWidth = px(1.6);
    c.strokeRect(-4.6, -5.6, 9.2, 11.2);
    c.beginPath(); c.moveTo(0, -5.6); c.lineTo(0, 5.6); c.stroke();
  }
});

/* ---------- 2. Temple Construction Site (rebuilding shrine into temple) ---------- */
registerBuildingKind('temple', {
  label: 'храм', fp: { width: 10, depth: 10 },
  site3D(B, st, { P, g, W0 }) {
    const frac = Math.max(0.1, Math.min(1, (st.prog || 0) / Math.max(1, st.need || 160)));
    B.put('stoneBox', 0, 1.3, 0, 12.4, 2.6, 12.4, P.stone);
    if (frac > 0.25) {
      const h = 3 + 7.5 * Math.min(1, (frac - 0.25) / 0.5);
      for (const dx of [-4.6, 4.6]) for (const dz of [-4.6, 4.6]) B.put('woodBox', dx, 2.6 + h * 0.5, dz, 0.9, h, 0.9, P.siteTimber);
    }
    if (frac > 0.65) {
      const fCol = hsl3(faithHueOf(g, st, W0), 0);
      B.put('accentCone', 0, 14.5, 0, 6.2, 6.8, 6.2, fCol, Math.PI / 4);
    }
  },
  site2D(c, st) {
    c.fillStyle = C.dark ? 'rgba(218,178,106,.22)' : 'rgba(180,126,52,.22)';
    c.fillRect(-6.5, -6.5, 13, 13); c.strokeRect(-6.5, -6.5, 13, 13);
  }
});

/* ---------- 3. Priest's House (priesthouse, 8x7) ---------- */
registerBuildingKind('priesthouse', {
  label: 'дом жреца', fp: { width: 8, depth: 7 }, minZoom2D: 1.25,
  build3D(B, bd, state, { P, g, W0 }) {
    const { width: w, depth: d } = buildFootprint(bd);
    if (state === 'ruin' || state === 'burned') { buildGenericRuin3D(B, w, d, state, P); return; }
    const worn = state === 'worn', hs = worn ? 0.86 : 1;
    putLogBuilding3D(B, 0, 0, 0, w, 5.0, d, worn ? P.rot : P.midWall, worn ? P.rot : P.tesRoof, 'shingle', 0, worn, false, P);
    if (!worn) {
      B.put('accentBox', 0, 9.8 * hs, 0, w * 0.82, 0.52, 0.52, P.gold);
      B.put('stoneBox', w * 0.25, 8.2 * hs, -d * 0.2, 1.3, 3.0, 1.3, P.chimney);
    }
  },
  draw2D(c, bd, state, { g, W0, px }) {
    const { width: w, depth: d } = buildFootprint(bd);
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, w, d, state, px); return; }
    const fc = hueC(faithHueOf(g, bd, W0), 1, C.dark ? 4 : -8);
    c.fillStyle = C.dark ? '#9c8a6c' : '#c6b492'; c.fillRect(-w / 2, -d / 2, w, d);
    c.strokeStyle = fc; c.lineWidth = px(1.5); c.strokeRect(-w / 2, -d / 2, w, d);
    c.beginPath(); c.moveTo(-w / 2 + 1, 0); c.lineTo(w / 2 - 1, 0); c.stroke();
  }
});

/* ---------- 4. Wayside Chapel on Pilgrim Way (chapel, 5x6) ---------- */
registerBuildingKind('chapel', {
  label: 'часовня у тропы', fp: { width: 5, depth: 6 }, minZoom2D: 0.95,
  build3D(B, bd, state, { P, g, W0 }) {
    if (state === 'ruin' || state === 'burned') { buildGenericRuin3D(B, 5, 6, state, P); return; }
    const worn = state === 'worn', hs = worn ? 0.86 : 1;
    B.put('stoneBox', 0, 0.45, 0, 5.6, 0.9, 6.4, P.stone);
    putLogBuilding3D(B, 0, 0.85, 0, 5.6, 4.2, 4.8, worn ? P.rot : P.logWall, worn ? P.rot : P.tesRoof, 'shingle', Math.PI / 2, worn, false, P);
    if (!worn) {
      // Small standing cross atop the chapel gable
      B.put('accentBox', 0, 9.6 * hs, 0, 0.55, 2.8, 0.55, P.gold);
      B.put('accentBox', 0, 10.1 * hs, 0, 1.9, 0.5, 0.5, P.gold);
    }
  },
  draw2D(c, bd, state, { g, W0, px }) {
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, 5, 6, state, px); return; }
    const fc = hueC(faithHueOf(g, bd, W0), 1, C.dark ? 10 : -8);
    c.fillStyle = C.dark ? 'rgba(18,24,34,.88)' : 'rgba(248,242,230,.92)';
    c.beginPath(); c.arc(0, 0, 4.4, 0, 7); c.fill();
    c.strokeStyle = fc; c.lineWidth = Math.max(1.3, px(1.5)); c.stroke();
    // Small crisp cross
    c.beginPath();
    c.moveTo(0, -3.2); c.lineTo(0, 3.2);
    c.moveTo(-2.5, -0.6); c.lineTo(2.5, -0.6);
    c.stroke();
  }
});

/* ---------- 5. Pilgrim Hostel (hostel, 12x8) ---------- */
registerBuildingKind('hostel', {
  label: 'приют для паломников', fp: { width: 12, depth: 8 }, minZoom2D: 1.2,
  build3D(B, bd, state, { P, g, W0 }) {
    const { width: w, depth: d } = buildFootprint(bd);
    if (state === 'ruin' || state === 'burned') { buildGenericRuin3D(B, w, d, state, P); return; }
    const worn = state === 'worn', hs = worn ? 0.86 : 1;
    if (B.kit.pools.tavern) {
      const tint = new B.kit.T.Color(worn ? 0xa09686 : 0xe4d7c2);
      B.put('tavern', 0, 0, 0, w / 11, hs, d / 8, tint, 0, 0, worn ? 0.06 : 0);
      if (!worn) B.put('accentBox', 0, 10.6 * hs, -0.4, 0.9, 1.4, 0.9, P.gold);
    } else {
      B.put(worn ? 'wornBox' : 'woodBox', 0, 2.6 * hs, -0.8, w, 5.2 * hs, d - 1.8, worn ? P.rot : P.logWall);
      B.put(worn ? 'wornRoof' : 'shingleX', 0, 5.0 * hs, -0.8, w + 0.5, 4.2 * hs, d - 1.2, worn ? P.rot : P.shingle, 0, 0, worn ? 0.09 : 0);
      for (const px0 of [-w * 0.42, -w * 0.14, w * 0.14, w * 0.42]) {
        B.put('woodCyl', px0, 1.9 * hs, d * 0.46, 0.65, 3.8 * hs, 0.65, P.fence);
      }
      B.put(worn ? 'wornBox' : 'woodBox', 0, 3.8 * hs, d * 0.34, w, 0.55, 2.6, worn ? P.rot : P.storeRoof, 0, 0.25, 0);
      if (!worn) B.put('accentBox', 0, 9.4 * hs, -0.8, 1.0, 1.4, 1.0, P.gold);
    }
  },
  draw2D(c, bd, state, { g, W0, px }) {
    const { width: w, depth: d } = buildFootprint(bd);
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, w, d, state, px); return; }
    const fc = hueC(faithHueOf(g, bd, W0), 1, C.dark ? 4 : -8);
    c.fillStyle = C.dark ? '#8e7350' : '#b29368'; c.fillRect(-w / 2, -d / 2, w, d - 2);
    // Front canopy awning
    c.fillStyle = C.dark ? '#6e583c' : '#9c7e52'; c.fillRect(-w / 2, d / 2 - 2.2, w, 2.4);
    c.strokeStyle = fc; c.lineWidth = px(1.4); c.strokeRect(-w / 2, -d / 2, w, d);
    c.beginPath(); c.moveTo(-w / 2 + 1, -1); c.lineTo(w / 2 - 1, -1); c.stroke();
  }
});

/* ---------- 6. Monastery Cloister (cloister, 30x30, visible from island overview) ---------- */
registerBuildingKind('cloister', {
  label: 'монастырь', fp: { width: 30, depth: 30 }, minZoom2D: 0, seatEach: true,
  build3D(B, bd, state, { P, g, W0 }) {
    const fCol = faithDyeCol(B.kit.T, faithHueOf(g, bd, W0));
    const worn = state === 'worn', burned = state === 'burned', ruined = state === 'ruin' || burned;
    const half = 14.2, wallH = ruined ? 2.2 : worn ? 4.0 : 5.0;
    const wPool = burned ? 'charBox' : 'stoneBox';
    const wCol = burned ? P.burnt : worn ? P.rot : P.stone;

    // 1. Cloister perimeter stone wall (with front gate opening at +Z)
    B.put(wPool, 0, wallH * 0.5, -half, half * 2 + 1.2, wallH, 1.8, wCol);
    B.put(wPool, -half, wallH * 0.5, 0, 1.8, wallH, half * 2, wCol);
    B.put(wPool, half, wallH * 0.5, 0, 1.8, wallH, half * 2, wCol);
    B.put(wPool, -half * 0.58, wallH * 0.5, half, half * 0.85, wallH, 1.8, wCol);
    B.put(wPool, half * 0.58, wallH * 0.5, half, half * 0.85, wallH, 1.8, wCol);
    if (!ruined) {
      // Gatehouse arch beam
      B.put('stoneBox', 0, wallH + 1.2, half, 7.6, 2.2, 2.4, P.stone);
      B.put('shingleX', 0, wallH + 2.2, half, 8.2, 2.6, 3.0, P.tesDark);
    }
    // Corner pilasters
    for (const sx of [-half, half]) for (const sz of [-half, half]) {
      B.put(wPool, sx, wallH * 0.58, sz, 2.8, wallH * 1.16, 2.8, wCol);
    }

    if (ruined) {
      B.put(burned ? 'charBox' : 'wornBox', 0, 1.6, -4, 9.0, 3.2, 11.0, burned ? P.burnt : P.rubble);
      return;
    }

    // 2. Monk cells lining left & right cloister walls (notched-log house.glb wings, 0 extra draw calls)
    const rCol = worn ? P.rot : P.tesDark;
    for (const side of [-1, 1]) {
      putLogBuilding3D(B, side * (half - 3.2), 0, 1.2, 18.0, 4.2, 4.4, worn ? P.rot : P.daubWall, rCol, 'shingle', Math.PI / 2, worn, false, P);
    }

    // 3. Monastery church (sculpted temple.glb sanctuary + restrained faith-dyed spire + gold cross)
    const hs = worn ? 0.88 : 1;
    if (B.kit.pools.temple) {
      const tint = worn ? new B.kit.T.Color(0xa69b8a) : null;
      B.put('temple', 0, 0, -4.2, 0.88, hs, 1.04, tint, 0, 0, worn ? 0.05 : 0);
      B.put('accentCone', 0, 22.8 * hs, -4.2, 6.0, 8.6 * hs, 6.0, worn ? P.rot : fCol, Math.PI / 4);
      if (!worn) {
        B.put('accentBox', 0, 27.8 * hs, -4.2, 0.7, 3.2, 0.7, P.gold);
        B.put('accentBox', 0, 28.4 * hs, -4.2, 2.4, 0.6, 0.6, P.gold);
        B.put('stoneCyl', 0, 0.8, 6.5, 3.4, 1.6, 3.4, P.stone);
        B.put('accentBox', 0, 3.0, 6.5, 0.5, 3.0, 0.5, P.gold);
        B.put('accentBox', 0, 3.5, 6.5, 1.7, 0.45, 0.45, P.gold);
      }
    } else {
      B.put('stoneBox', 0, 1.3, -4.2, 10.6, 2.6, 13.6, P.stone);
      B.put(worn ? 'wornBox' : 'stoneBox', 0, 2.6 + 4.4 * hs, -4.2, 8.8, 8.8 * hs, 11.8, worn ? P.rot : P.stone);
      B.put(worn ? 'wornRoof' : 'shingleZ', 0, 2.6 + 8.6 * hs, -4.2, 9.4, 5.2 * hs, 12.4, rCol);
      B.put('stoneBox', 0, 2.6 + 13.4 * hs, -5.8, 5.0, 4.6 * hs, 5.0, P.stone);
      B.put('accentCone', 0, 2.6 + 19.6 * hs, -5.8, 6.2, 8.8 * hs, 6.2, worn ? P.rot : fCol, Math.PI / 4);
      if (!worn) {
        B.put('accentBox', 0, 2.6 + 24.8 * hs, -5.8, 0.7, 3.2, 0.7, P.gold);
        B.put('accentBox', 0, 2.6 + 25.4 * hs, -5.8, 2.4, 0.6, 0.6, P.gold);
        B.put('stoneCyl', 0, 0.8, 6.5, 3.4, 1.6, 3.4, P.stone);
        B.put('accentBox', 0, 3.0, 6.5, 0.5, 3.0, 0.5, P.gold);
        B.put('accentBox', 0, 3.5, 6.5, 1.7, 0.45, 0.45, P.gold);
      }
    }
  },
  site3D(B, st, { P, g, W0 }) {
    const half = 14.2, frac = Math.max(0.08, Math.min(1, (st.prog || 0) / Math.max(1, st.need || 240)));
    const phase = st.phase || 'ground';
    const wallH = phase === 'ground' ? 1.4 : 4.2;
    B.put('stoneBox', 0, wallH * 0.5, -half, half * 2, wallH, 1.6, P.stone);
    B.put('stoneBox', -half, wallH * 0.5, 0, 1.6, wallH, half * 2, P.stone);
    B.put('stoneBox', half, wallH * 0.5, 0, 1.6, wallH, half * 2, P.stone);
    B.put('stoneBox', -half * 0.58, wallH * 0.5, half, half * 0.85, wallH, 1.6, P.stone);
    B.put('stoneBox', half * 0.58, wallH * 0.5, half, half * 0.85, wallH, 1.6, P.stone);
    if (phase === 'cells' || phase === 'church') {
      for (const side of [-1, 1]) B.put('woodBox', side * (half - 3.2), 2.1, 1.2, 4.2, 4.2, 17.0, P.siteTimber);
    }
    if (phase === 'church') {
      const fCol = hsl3(faithHueOf(g, st, W0), 0);
      B.put('stoneBox', 0, 1.3, -4.2, 10.4, 2.6, 13.0, P.stone);
      B.put('woodBox', 0, 6.5, -4.2, 8.6, 8.0, 11.2, P.sitePatch);
      if (frac > 0.78) B.put('accentCone', 0, 14.5, -5.8, 5.6, 7.2, 5.6, fCol, Math.PI / 4);
    }
  },
  draw2D(c, bd, state, { g, W0, px }) {
    const fh = faithHueOf(g, bd, W0);
    const fc = hueC(fh, 1, C.dark ? 8 : -8);
    const half = 14.2, ruined = state === 'ruin' || state === 'burned';
    c.fillStyle = ruined ? (C.dark ? 'rgba(38,34,30,.65)' : 'rgba(72,66,58,.45)') : (C.dark ? 'rgba(26,34,42,.55)' : 'rgba(222,212,190,.55)');
    c.fillRect(-half, -half, half * 2, half * 2);
    // Outer cloister stone wall
    c.strokeStyle = C.dark ? '#bfb8aa' : '#645e54';
    c.lineWidth = Math.max(2.2, px(2.6));
    c.strokeRect(-half, -half, half * 2, half * 2);
    if (!ruined) {
      // Cell wings along left & right walls
      c.fillStyle = C.dark ? '#8a785c' : '#b29b76';
      c.fillRect(-half + 1.5, -7, 4.2, 16);
      c.fillRect(half - 5.7, -7, 4.2, 16);
      // Central church in faith color with bright cross
      c.fillStyle = fc;
      c.fillRect(-4.6, -10.2, 9.2, 12.2);
      c.strokeStyle = C.dark ? '#fff2c2' : '#fffaf0';
      c.lineWidth = Math.max(1.4, px(1.6));
      c.beginPath(); c.moveTo(0, -8.8); c.lineTo(0, 0.5); c.moveTo(-3.4, -4.5); c.lineTo(3.4, -4.5); c.stroke();
    }
  },
  site2D(c) {
    c.strokeRect(-14.2, -14.2, 28.4, 28.4);
    c.strokeRect(-4.6, -10.2, 9.2, 12.2);
  }
});

/* ---------- Skete Cross Landmark (for sketes without cloister yet) ---------- */
function buildSketes3D(kit, W0, P) {
  for (const g of W0.groups || []) {
    if (!g.home || !g.monastery || g.monastery.kind === 'monastery') continue;
    if ((g.builds || []).some(b => b.kind === 'cloister' && b.state !== 'ruin')) continue;
    const fCol = hsl3(faithHueOf(g, null, W0), C.dark ? 6 : -4);
    const x = g.home.x + 2, z = g.home.y - 2, y = gh(x, z);
    kit.pools.stoneBox.add(x, y + 0.7, z, 3.6, 1.4, 3.6, 0, P.stone);
    kit.pools.woodBox.add(x, y + 5.6, z, 0.9, 9.8, 0.9, 0, P.logWall);
    kit.pools.woodBox.add(x, y + 8.0, z, 4.4, 0.85, 0.85, 0, P.logWall);
    kit.pools.accentBox.add(x, y + 8.0, z, 1.3, 1.3, 1.15, 0, fCol);
  }
}

function drawSketes2D(c, W0, px) {
  for (const g of W0.groups || []) {
    if (!g.home || !g.monastery || g.monastery.kind === 'monastery') continue;
    if ((g.builds || []).some(b => b.kind === 'cloister' && b.state !== 'ruin')) continue;
    const fc = hueC(faithHueOf(g, null, W0), 1, C.dark ? 10 : -8);
    const x = g.home.x, y = g.home.y;
    c.save();
    c.translate(x, y);
    c.fillStyle = C.dark ? 'rgba(18,24,34,.82)' : 'rgba(248,242,230,.88)';
    c.beginPath(); c.arc(0, 0, 7.2, 0, 7); c.fill();
    c.strokeStyle = fc; c.lineWidth = Math.max(1.5, px(1.8)); c.stroke();
    c.beginPath(); c.moveTo(0, -4.8); c.lineTo(0, 4.8); c.moveTo(-3.6, -1.0); c.lineTo(3.6, -1.0); c.stroke();
    c.restore();
  }
}

/* ---------- Village & Monastery Cards: «Вера» / «Обитель» from SIM.holyView(S, g) ---------- */
function vhHoly(gid) {
  const g = S._g.get(gid);
  if (!g || typeof SIM.holyView !== 'function') return '';
  const hv = SIM.holyView(S, g);
  if (!hv) return '';
  const parts = [];
  if (hv.monastery) {
    const m = hv.monastery;
    const who = m.sex === 'f' ? (m.monks === 1 ? 'монахиня' : m.monks < 5 ? 'монахини' : 'монахинь') : (m.monks === 1 ? 'монах' : m.monks < 5 ? 'монаха' : 'монахов');
    const fid = g.monastery && g.monastery.faith;
    const fObj = fid && S.faiths && S.faiths[fid];
    parts.push(`<p><b>Обитель:</b> ${esc(m.word)}${m.faith ? ` веры ${fObj ? `<i class="lore-sw" style="background:${hueC(fObj.hue)}"></i>` : ''}«${esc(m.faith)}»` : ''}; здесь ${m.monks} ${who}${m.from ? `, вышли из «${esc(m.from)}»` : ''}.</p>`);
  }
  const bList = [];
  if (hv.shrine) bList.push(`святилище — ${esc(hv.shrine.word)}`);
  if (hv.priestHouse) bList.push('дом жреца у святилища');
  if (hv.hostel) bList.push('приют для паломников');
  if (bList.length) parts.push(`<p><b>Постройки веры:</b> ${bList.join('; ')}.</p>`);
  if (hv.chapels && hv.chapels.length) {
    const chLinks = hv.chapels.map((ch, i) => `<button type="button" class="evlink" data-goto="${ch.x.toFixed(1)},${ch.y.toFixed(1)}">часовня ${hv.chapels.length > 1 ? i + 1 : 'на карте'}</button>`).join(', ');
    parts.push(`<p><b>Часовни у троп:</b> ${hv.chapels.length} (${chLinks}).</p>`);
  }
  if (hv.tithe) parts.push(`<p><b>Десятина:</b> деревня несёт десятину обители «${esc(hv.tithe)}».</p>`);
  if (hv.building && g.site) {
    const lbl = BUILD_LABEL[hv.building] || hv.building;
    const ph = BUILD_PHASE_LABEL[g.site.phase] || 'в работе';
    const pDone = Math.floor(100 * (g.site.prog || 0) / Math.max(1, g.site.need || 1));
    parts.push(`<p><b>Строится:</b> ${esc(lbl)} (${esc(ph)}, ${pDone}%).</p>`);
  }
  if (!parts.length) return '';
  const headIcon = hv.monastery ? 'monastery' : (hv.shrine && hv.shrine.form === 'temple' ? 'temple' : 'faith');
  const title = hv.monastery ? (hv.monastery.kind === 'monastery' ? 'Монастырь' : 'Скит') : 'Постройки веры';
  return `<h4>${uiIcon(headIcon, 'card-ico')}${title}</h4><div class="vh-holy">${parts.join('')}</div>`;
}

function portraitHolyLine(g) {
  if (!g || typeof SIM.holyView !== 'function') return '';
  const hv = SIM.holyView(S, g);
  if (!hv) return '';
  const bits = [];
  if (hv.monastery) {
    const m = hv.monastery;
    bits.push(`${m.word} (${m.monks} ${m.sex === 'f' ? 'мон.' : 'мон.'}${m.from ? `, из «${m.from}»` : ''})`);
  }
  if (hv.shrine) bits.push(hv.shrine.word);
  if (hv.priestHouse) bits.push('дом жреца');
  if (hv.hostel) bits.push('приют паломников');
  if (hv.chapels && hv.chapels.length) bits.push(`часовен ${hv.chapels.length}`);
  if (hv.tithe) bits.push(`десятина «${hv.tithe}»`);
  return bits.length ? `Вера на карте: ${esc(bits.join(', '))}.` : '';
}
