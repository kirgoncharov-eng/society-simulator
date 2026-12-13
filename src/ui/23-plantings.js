/* ---------- Package 2: Plantings (Л4) — coppice, orchards, hedges, memorial trees ---------- */
// Pure view layer reading SIM.plantingsView(S, g), g.fields[].hedge, and S.trees.
// Uses Package 0 shared instanced pools (woodBox, woodCyl, foliage — only +1 draw call for all foliage).

function plantingsEventMatch(e) {
  if (!e || !e.text) return null;
  if (e.type === 'forest' && /огораживает порослевую рощу/i.test(e.text)) {
    return { name: 'forest', label: 'Порослевая роща', tone: 'accent' };
  }
  if (e.type === 'battle' && /вырубают сад/i.test(e.text)) {
    return { name: 'orchard', label: 'Вырублен сад', tone: 'danger' };
  }
  return null;
}

if (typeof EVENT_ICON_RULES !== 'undefined') EVENT_ICON_RULES.push(plantingsEventMatch);

const HEDGE_GROWN_TICKS = 7 * 360;

function coppiceCellSet(W0) {
  const set = new Set();
  for (const g of W0.groups || []) {
    for (const k of g.coppice || []) set.add(k.c);
  }
  return set;
}

/* ---------- 3D Plantings ---------- */
function buildPlantings3D(kit, W0, season, P, lod = 2) {
  const T = kit.T;
  const winter = season === 0, spring = season === 1, autumn = season === 3;
  const { woodBox, woodCyl, foliage } = kit.pools;
  if (!foliage) return;

  // Rich painterly olive-forest foliage palette (harmonized to concept-3d-village.jpg, no cartoon neon green!)
  const barkCol = new T.Color(C.dark ? 0x664b30 : 0x765838);
  const poleCol = new T.Color(C.dark ? 0x9b7a4c : 0xb5915d);
  const shootCol = new T.Color(winter ? 0x6f6858 : spring ? 0x5c843c : autumn ? 0xb88630 : 0x4b7034);
  const youngLeafCol = new T.Color(spring ? 0x729e4a : autumn ? 0xc48e32 : 0x5c823d);
  const orchardCrownCol = new T.Color(spring ? 0xeed2da : autumn ? 0x9c8e32 : 0x4f7436);
  const fruitCol = new T.Color(0xd24632);
  const fruitGoldCol = new T.Color(0xe6982e);
  const hedgeYoungCol = new T.Color(winter ? 0x676f68 : autumn ? 0x9c7b38 : 0x5c7c40);
  const hedgeGrownCols = winter
    ? [new T.Color(0x5a645e), new T.Color(0x6b746e), new T.Color(0x4e5854)]
    : spring
      ? [new T.Color(0x52763c), new T.Color(0x65884a), new T.Color(0x476a34)]
      : autumn
        ? [new T.Color(0x9a7236), new T.Color(0x885830), new T.Color(0x76783c)]
        : [new T.Color(0x426434), new T.Color(0x50723e), new T.Color(0x3a5a2e)];
  const hedgeGrownCol = hedgeGrownCols[0];
  const memCol = new T.Color(winter ? 0x85949a : spring ? 0x58863c : autumn ? 0xd48e2c : 0x3f6830);
  if (!C.dark) {
    shootCol.offsetHSL(0, 0.04, 0.05);
    orchardCrownCol.offsetHSL(0, 0.02, 0.04);
    hedgeGrownCol.offsetHSL(0, 0.03, 0.05);
    memCol.offsetHSL(0, 0.03, 0.05);
  }

  for (const g of W0.groups || []) {
    if (!g.home || typeof SIM.plantingsView !== 'function') continue;
    const pv = SIM.plantingsView(W0, g);
    if (!pv) continue;

    // 1. Coppice plots: at high overview (lod === 0) use organic low foliage tuft (no wooden slab); close-up shows slender wattle hurdles & stools
    for (const k of pv.coppice || []) {
      const cx = k.x, cz = k.y, half = 9.0;
      const freshCut = (W0.tick - k.cut) < 360;
      const frac = Math.max(0, Math.min(1, (k.stock || 0) / 40));
      if (lod === 0) {
        const cy = gh(cx, cz);
        if (!freshCut && (!winter || frac > 0.45)) {
          const shH = 2.6 + frac * 5.2;
          foliage.add(cx, cy + shH * 0.50, cz, 11.2, shH * 0.50, 11.2, 0, frac >= 0.3 ? shootCol : youngLeafCol);
        }
        continue;
      }
      // Terrain-hugging early-medieval wattle hurdle around managed coppice cell (zero floating planks on slopes!)
      const c0 = { x: cx - half, y: cz - half }, c1 = { x: cx + half, y: cz - half };
      const c2 = { x: cx + half, y: cz + half }, c3 = { x: cx - half, y: cz + half };
      if (typeof addSlopeFence3D === 'function') {
        addSlopeFence3D(kit, c0, c1, P, 0.92);
        addSlopeFence3D(kit, c1, c2, P, 0.92);
        addSlopeFence3D(kit, c2, c3, P, 0.92);
        addSlopeFence3D(kit, c3, c0, P, 0.92);
      } else {
        woodBox.add(cx, gh(cx, cz - half) + 0.45, cz - half, 18.0, 0.9, 0.24, 0, P.fence);
        woodBox.add(cx, gh(cx, cz + half) + 0.45, cz + half, 18.0, 0.9, 0.24, 0, P.fence);
        woodBox.add(cx - half, gh(cx - half, cz) + 0.45, cz, 0.24, 0.9, 18.0, 0, P.fence);
        woodBox.add(cx + half, gh(cx + half, cz) + 0.45, cz, 0.24, 0.9, 18.0, 0, P.fence);
      }

      // Organic stools («пни-головы») with multi-stem shoots & varied natural foliage crowns (no rigid lollipop grid!)
      for (const r of [-1, 1]) for (const c0 of [-1, 1]) {
        const hSeed = Math.abs(Math.round(cx * 13 + cz * 29 + (r + 2) * 41 + (c0 + 2) * 67));
        const jx = (((hSeed % 11) / 10) - 0.5) * 2.4;
        const jz = ((((hSeed >> 4) % 11) / 10) - 0.5) * 2.4;
        const sx = cx + c0 * 4.3 + jx, sz = cz + r * 4.3 + jz, sy = gh(sx, sz);
        const yaw = (hSeed % 628) / 100;
        const sc = 0.84 + ((hSeed >> 7) % 6) * 0.065;
        woodCyl.add(sx, sy + 0.65, sz, 1.35, 1.3, 1.35, yaw, barkCol);
        if (freshCut) {
          if (!winter && r === c0) foliage.add(sx, sy + 1.6, sz, 2.0 * sc, 1.4 * sc, 2.0 * sc, yaw, youngLeafCol);
        } else {
          const tall = (k.stock || 0) >= 12;
          const shH = (1.8 + frac * 6.4) * sc;
          woodCyl.add(sx - 0.35, sy + 1.0 + shH * 0.5, sz - 0.22, tall ? 0.42 : 0.30, shH, tall ? 0.42 : 0.30, yaw, poleCol, 0.10, -0.09);
          woodCyl.add(sx + 0.35, sy + 1.0 + shH * 0.46, sz + 0.22, tall ? 0.38 : 0.28, shH * 0.90, tall ? 0.38 : 0.28, yaw + 1.1, poleCol, -0.09, 0.11);
          woodCyl.add(sx + 0.12, sy + 1.0 + shH * 0.42, sz - 0.34, tall ? 0.34 : 0.24, shH * 0.82, tall ? 0.34 : 0.24, yaw + 2.3, poleCol, 0.08, 0.08);
          if (!winter) {
            const cr = ((tall ? 4.4 : 2.8) + frac * 2.1) * sc;
            const cVar = (tall ? shootCol : youngLeafCol).clone();
            cVar.offsetHSL((((hSeed % 5) - 2) * 0.014), (((hSeed >> 3) % 5) - 2) * 0.025, (((hSeed >> 5) % 5) - 2) * 0.03);
            foliage.add(sx, sy + 1.2 + shH * 0.80, sz, cr * 1.08, cr * 0.84, cr * 0.98, yaw, cVar);
          }
        }
      }
      // Stacked bundles of harvested poles on freshly cut plots
      if (freshCut) {
        const by = gh(cx, cz + 6.4);
        woodCyl.add(cx - 3.2, by + 0.7, cz + 6.8, 1.25, 5.4, 1.25, 0.12, poleCol, 0, Math.PI / 2);
        woodCyl.add(cx + 3.2, by + 0.7, cz + 6.8, 1.25, 5.4, 1.25, -0.1, poleCol, 0, Math.PI / 2);
      }
    }

    // 2. Orchards: neat 2x3 rows of fruit trees near rich yards
    for (const o of pv.orchards || []) {
      const cx = o.x, cz = o.y;
      if (lod === 0) {
        if (o.bears && !winter) foliage.add(cx, gh(cx, cz) + 5.6, cz, 12.0, 5.2, 12.0, 0, orchardCrownCol);
        continue;
      }
      // Subtle low orchard corner markers
      for (const sx of [-8.4, 8.4]) for (const sz of [-8.4, 8.4]) {
        woodCyl.add(cx + sx, gh(cx + sx, cz + sz) + 0.85, cz + sz, 0.65, 1.7, 0.65, 0, P.fence);
      }
      for (let r = 0; r < 2; r++) for (let c0 = 0; c0 < 3; c0++) {
        const hSeed = Math.abs(Math.round(cx * 11 + cz * 17 + r * 31 + c0 * 53));
        const jx = (((hSeed % 11) / 10) - 0.5) * 2.1;
        const jz = ((((hSeed >> 4) % 11) / 10) - 0.5) * 2.3;
        const tx = cx + (c0 - 1) * 5.7 + jx, tz = cz + (r - 0.5) * 7.6 + jz, ty = gh(tx, tz);
        const yaw = ((hSeed % 628) / 100);
        const sc = 0.86 + ((hSeed >> 8) % 7) * 0.055;
        if (!o.bears) {
          // Young orchard sapling (organic leafy shoot with gentle height/lean variety)
          woodCyl.add(tx, ty + 1.2 * sc, tz, 0.30, 2.4 * sc, 0.30, yaw, barkCol, 0.05, -0.04);
          if (!winter) foliage.add(tx, ty + 2.5 * sc, tz, 2.7 * sc, 2.1 * sc, 2.6 * sc, yaw, youngLeafCol);
        } else {
          // Mature bearing fruit tree: gnarled forked trunk + lush asymmetrical 13-lobe canopy (no lollipop uniformity!)
          const trPool = kit.pools.treeTrunk;
          if (trPool) trPool.add(tx, ty, tz, 5.4 * sc, 5.6 * sc, 5.4 * sc, yaw, barkCol, (((hSeed >> 2) % 5) - 2) * 0.03, (((hSeed >> 6) % 5) - 2) * 0.03);
          else woodCyl.add(tx, ty + 2.3 * sc, tz, 0.9, 4.6 * sc, 0.9, yaw, barkCol);
          if (winter) {
            if (!trPool) {
              woodCyl.add(tx - 0.9, ty + 5.1, tz, 0.42, 2.8, 0.42, 0, barkCol, 0.15, 0.55);
              woodCyl.add(tx + 0.9, ty + 5.1, tz + 0.3, 0.42, 2.6, 0.42, 0, barkCol, -0.2, -0.52);
            }
          } else {
            const cVar = orchardCrownCol.clone();
            cVar.offsetHSL((((hSeed % 5) - 2) * 0.012), (((hSeed >> 3) % 5) - 2) * 0.02, (((hSeed >> 5) % 5) - 2) * 0.025);
            foliage.add(tx, ty + 5.3 * sc, tz, 6.2 * sc, 4.8 * sc, 5.8 * sc, yaw, cVar);
            if (autumn) {
              // Visible autumn apples/pears studded on the crown
              foliage.add(tx + 1.4 * sc, ty + 5.5 * sc, tz + 1.2 * sc, 0.95, 0.95, 0.95, 0, fruitCol);
              foliage.add(tx - 1.3 * sc, ty + 5.9 * sc, tz - 1.0 * sc, 0.90, 0.90, 0.90, 0, fruitGoldCol);
              foliage.add(tx + 0.3 * sc, ty + 6.5 * sc, tz - 1.4 * sc, 0.85, 0.85, 0.85, 0, fruitCol);
            }
          }
        }
      }
    }

    // 3. Ф7 Field hedges along Ф3 contour edges (f.strip.points) with village-side entrance gap, gateposts & obstacle checks
    const waterFloor = (typeof WATER_Y === 'number' ? WATER_Y : -3.6) + 0.4;
    const checkBld = typeof isPointInsideBuilding3D === 'function';
    if (lod >= 1) for (const f of g.fields || []) {
      if (!f.hedge) continue;
      const grown = (W0.tick - f.hedge) > HEDGE_GROWN_TICKS;
      const pts = typeof fieldStripPoints === 'function' ? fieldStripPoints(f) : null;
      const poly = (pts && pts.length >= 3) ? pts : (() => {
        const ang = f.angle || 0, ca = Math.cos(ang), sa = Math.sin(ang);
        return [[-9.2, -7.2], [9.2, -7.2], [9.2, 7.2], [-9.2, 7.2]].map(([lx, lz]) => ({
          x: f.x + lx * ca - lz * sa, y: f.y + lx * sa + lz * ca
        }));
      })();
      // Pick the edge facing the village home to leave a clean farmer entrance gap with twin wooden gateposts
      let gateEdge = 0, bestD = Infinity;
      const hx = g.home ? g.home.x : f.x, hy = g.home ? g.home.y : f.y;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        const mx = (a.x + b.x) * 0.5, my = (a.y + b.y) * 0.5;
        const d = Math.hypot(mx - hx, my - hy);
        if (d < bestD) { bestD = d; gateEdge = i; }
      }
      const step = grown ? 2.45 : 4.6;
      for (let i = 0; i < poly.length; i++) {
        const p0 = poly[i], p1 = poly[(i + 1) % poly.length];
        const dx = p1.x - p0.x, dy = p1.y - p0.y, len = Math.hypot(dx, dy);
        if (len < 1.2) continue;
        // Outward normal nudging hedge just outside the tilled furrow border
        const mx0 = (p0.x + p1.x) * 0.5, my0 = (p0.y + p1.y) * 0.5;
        let nx = -dy / len, ny = dx / len;
        if (nx * (mx0 - f.x) + ny * (my0 - f.y) < 0) { nx = -nx; ny = -ny; }
        const outShift = 0.72;
        const hasGate = i === gateEdge && len >= 6.5;
        const gateHalf = 2.35;
        const yaw = Math.atan2(dy, dx);
        if (hasGate) {
          for (const side of [-1, 1]) {
            const gx = mx0 + (dx / len) * side * gateHalf + nx * outShift;
            const gz = my0 + (dy / len) * side * gateHalf + ny * outShift;
            const gy = gh(gx, gz);
            if (gy >= waterFloor && (!checkBld || !isPointInsideBuilding3D(gx, gz, 0.8))) {
              woodCyl.add(gx, gy + 0.98, gz, 0.32, 1.98, 0.32, 0, P.palisade);
            }
          }
        }
        const cnt = Math.max(1, Math.round(len / step));
        for (let k = 0; k < cnt; k++) {
          const u = (k + 0.5) / cnt;
          const along = (u - 0.5) * len;
          if (hasGate && Math.abs(along) < gateHalf + 0.65) continue;
          const h0 = Math.abs(Math.round((p0.x + k * 7) * 19 + (p0.y + i * 11) * 31));
          const jitter = ((h0 % 5) - 2) * 0.16;
          const wx = p0.x + dx * u + nx * (outShift + jitter);
          const wz = p0.y + dy * u + ny * (outShift + jitter);
          const wy = gh(wx, wz);
          if (wy < waterFloor) continue;
          if (checkBld && isPointInsideBuilding3D(wx, wz, 1.0)) continue;
          const hVar = 0.84 + (h0 % 5) * 0.12;
          const sz = (grown ? 2.42 : 1.35) * hVar;
          const col = grown ? hedgeGrownCols[h0 % hedgeGrownCols.length] : hedgeYoungCol;
          foliage.add(wx, wy + sz * 0.38, wz, sz * 1.22, sz * (grown ? 0.92 : 0.72), sz * 1.12, yaw + (h0 % 7) * 0.45, col);
          // Young hedgerows have rustic wooden support stakes keeping cattle out while shoots grow
          if (!grown && (k % 2 === 0)) {
            woodCyl.add(wx, wy + 0.65, wz, 0.22, 1.35, 0.22, 0, P.fence);
          }
        }
      }
    }
  }

  // 4. Memorial trees (S.trees) on mounds, cemeteries & shrines — grow with age
  for (const tr of W0.trees || []) {
    const age = Math.max(1, (W0.tick - (tr.t || 0)) / 360);
    const sc = 0.58 + 1.02 * Math.min(1, age / 45);
    const tx = tr.x, tz = tr.y, ty = gh(tx, tz);
    const trunkH = 6.8 * sc;
    woodCyl.add(tx, ty + trunkH * 0.5, tz, 1.25 * sc, trunkH, 1.25 * sc, 0, barkCol);
    if (winter) {
      woodCyl.add(tx - 1.3 * sc, ty + trunkH * 0.95, tz, 0.52 * sc, 3.6 * sc, 0.52 * sc, 0, barkCol, 0.2, 0.55);
      woodCyl.add(tx + 1.3 * sc, ty + trunkH * 0.95, tz + 0.5 * sc, 0.52 * sc, 3.4 * sc, 0.52 * sc, 0, barkCol, -0.2, -0.5);
      foliage.add(tx, ty + trunkH + 2.4 * sc, tz, 5.2 * sc, 3.8 * sc, 5.2 * sc, tr.x * 0.1, memCol);
    } else {
      foliage.add(tx, ty + trunkH + 2.8 * sc, tz, 6.8 * sc, 5.4 * sc, 6.8 * sc, tr.x * 0.1, memCol);
      foliage.add(tx + 2.2 * sc, ty + trunkH + 1.8 * sc, tz - 1.4 * sc, 4.4 * sc, 3.8 * sc, 4.4 * sc, tr.y * 0.1, memCol);
      foliage.add(tx - 2.0 * sc, ty + trunkH + 2.0 * sc, tz + 1.5 * sc, 4.2 * sc, 3.6 * sc, 4.2 * sc, tr.t * 0.01, memCol);
    }
  }
}

/* ---------- 2D Plantings ---------- */
function drawPlantings2D(c, W0, px, zoom, season) {
  const winter = season === 0, spring = season === 1, autumn = season === 3;
  const detail = zoom >= 1.25;

  for (const g of W0.groups || []) {
    if (!g.home || typeof SIM.plantingsView !== 'function') continue;
    const pv = SIM.plantingsView(W0, g);
    if (!pv) continue;

    // 1. Coppice plots
    for (const k of pv.coppice || []) {
      const freshCut = (W0.tick - k.cut) < 360;
      const frac = Math.max(0, Math.min(1, (k.stock || 0) / 40));
      c.save();
      c.translate(k.x, k.y);
      // Managed ground bed + wattle fence square
      c.fillStyle = freshCut
        ? (C.dark ? 'rgba(92,76,52,.45)' : 'rgba(176,154,112,.42)')
        : (C.dark ? 'rgba(42,74,46,.42)' : 'rgba(116,162,92,.36)');
      c.fillRect(-9, -9, 18, 18);
      c.strokeStyle = C.dark ? 'rgba(196,162,108,.82)' : 'rgba(128,94,50,.85)';
      c.lineWidth = px(1.25);
      c.strokeRect(-9, -9, 18, 18);
      if (detail) {
        // 3x3 neat grid of stools + shoots scaling with stock
        for (let r = -1; r <= 1; r++) for (let c0 = -1; c0 <= 1; c0++) {
          const sx = c0 * 5.2, sy = r * 5.2;
          if (freshCut) {
            c.fillStyle = C.dark ? '#8a6b48' : '#7b5a34';
            c.beginPath(); c.arc(sx, sy, 1.35, 0, 7); c.fill();
          } else {
            const rad = 1.4 + frac * 1.9;
            c.fillStyle = winter ? (C.dark ? '#697874' : '#859690') : autumn ? (C.dark ? '#b68a38' : '#c49636') : (C.dark ? '#549c48' : '#589e44');
            c.beginPath(); c.arc(sx, sy, rad, 0, 7); c.fill();
            c.fillStyle = C.dark ? '#5e452b' : '#6e4e2c';
            c.beginPath(); c.arc(sx, sy, 0.75, 0, 7); c.fill();
          }
        }
        if (freshCut) {
          c.strokeStyle = C.dark ? '#cfa970' : '#8d6634'; c.lineWidth = px(1.4);
          c.beginPath(); c.moveTo(-6, 6.8); c.lineTo(-1, 6.8); c.moveTo(1, 6.8); c.lineTo(6, 6.8); c.stroke();
        }
      }
      c.restore();
    }

    // 2. Orchards
    for (const o of pv.orchards || []) {
      c.save();
      c.translate(o.x, o.y);
      c.fillStyle = winter ? (C.dark ? 'rgba(84,92,88,.25)' : 'rgba(180,186,178,.28)') : (C.dark ? 'rgba(54,88,46,.32)' : 'rgba(138,178,104,.32)');
      c.fillRect(-8.5, -8.5, 17, 17);
      c.strokeStyle = C.dark ? 'rgba(154,186,118,.5)' : 'rgba(92,126,64,.55)';
      c.lineWidth = px(0.9); c.setLineDash([px(2), px(2)]);
      c.strokeRect(-8.5, -8.5, 17, 17); c.setLineDash([]);
      for (let r = 0; r < 2; r++) for (let c0 = 0; c0 < 3; c0++) {
        const tx = (c0 - 1) * 5.4, ty = (r - 0.5) * 7.2;
        if (!o.bears) {
          c.fillStyle = winter ? (C.dark ? '#8a7a68' : '#7b6a56') : (C.dark ? '#82be5a' : '#6aa644');
          c.beginPath(); c.arc(tx, ty, 1.35, 0, 7); c.fill();
        } else if (winter) {
          c.strokeStyle = C.dark ? '#9c866e' : '#6b5540'; c.lineWidth = px(1.1);
          c.beginPath(); c.moveTo(tx - 1.8, ty); c.lineTo(tx + 1.8, ty); c.moveTo(tx, ty - 1.8); c.lineTo(tx, ty + 1.8); c.stroke();
        } else {
          c.fillStyle = spring ? (C.dark ? '#e8c4cf' : '#f2c2d0') : autumn ? (C.dark ? '#8ea03e' : '#9ab044') : (C.dark ? '#549646' : '#589c46');
          c.beginPath(); c.arc(tx, ty, 2.7, 0, 7); c.fill();
          if (autumn && detail) {
            c.fillStyle = '#d94432';
            c.beginPath(); c.arc(tx + 1.0, ty - 0.8, 0.85, 0, 7); c.arc(tx - 0.9, ty + 0.9, 0.85, 0, 7); c.fill();
          }
        }
      }
      c.restore();
    }

    // 3. Ф7 Field hedges along Ф3 contour edges with village-side entrance gap & organic leafy stipple
    for (const f of g.fields || []) {
      if (!f.hedge) continue;
      const grown = (W0.tick - f.hedge) > HEDGE_GROWN_TICKS;
      const pts = typeof fieldStripPoints === 'function' ? fieldStripPoints(f) : null;
      const poly = (pts && pts.length >= 3) ? pts : (() => {
        const ang = f.angle || 0, ca = Math.cos(ang), sa = Math.sin(ang);
        return [[-9.5, -7.5], [9.5, -7.5], [9.5, 7.5], [-9.5, 7.5]].map(([lx, ly]) => ({
          x: f.x + lx * ca - ly * sa, y: f.y + lx * sa + ly * ca
        }));
      })();
      let gateEdge = 0, bestD = Infinity;
      const hx = g.home ? g.home.x : f.x, hy = g.home ? g.home.y : f.y;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        const d = Math.hypot((a.x + b.x) * 0.5 - hx, (a.y + b.y) * 0.5 - hy);
        if (d < bestD) { bestD = d; gateEdge = i; }
      }
      c.save();
      c.strokeStyle = winter
        ? (C.dark ? '#6a7870' : '#78867e')
        : autumn
          ? (C.dark ? '#9e7a3a' : '#8a662a')
          : (C.dark ? '#548c46' : '#3d7434');
      c.fillStyle = c.strokeStyle;
      c.lineWidth = px(grown ? 2.1 : 1.35);
      if (!grown) c.setLineDash([px(2.0), px(2.4)]);
      c.beginPath();
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
        if (len < 0.5) continue;
        if (i === gateEdge && len >= 6.5) {
          const u1 = 0.5 - 2.2 / len, u2 = 0.5 + 2.2 / len;
          c.moveTo(a.x, a.y); c.lineTo(a.x + dx * u1, a.y + dy * u1);
          c.moveTo(a.x + dx * u2, a.y + dy * u2); c.lineTo(b.x, b.y);
        } else {
          c.moveTo(a.x, a.y); c.lineTo(b.x, b.y);
        }
      }
      c.stroke();
      c.setLineDash([]);
      if (grown && detail) {
        for (let i = 0; i < poly.length; i++) {
          const a = poly[i], b = poly[(i + 1) % poly.length];
          const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
          if (len < 2) continue;
          const nDot = Math.max(1, Math.round(len / 4.2));
          for (let k = 0; k < nDot; k++) {
            const u = (k + 0.5) / nDot;
            if (i === gateEdge && len >= 6.5 && Math.abs((u - 0.5) * len) < 2.4) continue;
            c.beginPath(); c.arc(a.x + dx * u, a.y + dy * u, px(1.55), 0, Math.PI * 2); c.fill();
          }
        }
      }
      c.restore();
    }
  }

  // 4. Memorial trees (S.trees) on mounds & cemeteries
  for (const tr of W0.trees || []) {
    const age = Math.max(1, (W0.tick - (tr.t || 0)) / 360);
    const rad = 2.6 + 3.2 * Math.min(1, age / 45);
    c.save();
    c.translate(tr.x, tr.y);
    c.fillStyle = winter ? (C.dark ? '#82949c' : '#96a8b0') : autumn ? (C.dark ? '#d89634' : '#cf8422') : (C.dark ? '#4c9442' : '#408236');
    c.beginPath(); c.arc(0, 0, rad, 0, 7); c.fill();
    c.strokeStyle = C.dark ? 'rgba(240,224,180,.55)' : 'rgba(42,64,30,.55)';
    c.lineWidth = px(1.0); c.stroke();
    c.fillStyle = C.dark ? '#6e5232' : '#5e4224';
    c.beginPath(); c.arc(0, 0, Math.max(0.9, rad * 0.25), 0, 7); c.fill();
    c.restore();
  }
}

/* ---------- Village Cards: «Посадки» from SIM.plantingsView(S, g) ---------- */
function vhPlantings(gid) {
  const g = S._g.get(gid);
  if (!g || typeof SIM.plantingsView !== 'function') return '';
  const pv = SIM.plantingsView(S, g);
  if (!pv) return '';
  const cop = pv.coppice || [], orch = pv.orchards || [], hdg = pv.hedges || 0;
  if (!cop.length && !orch.length && !hdg) return '';
  const parts = [];
  if (cop.length) {
    const lastCut = cop.reduce((m, k) => Math.max(m, k.cut || 0), 0);
    const ready = cop.filter(k => (k.stock || 0) >= 24).length;
    const plU = n => n % 10 === 1 && n % 100 !== 11 ? 'участок' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) ? 'участка' : 'участков';
    parts.push(`<p><b>Порослевая роща:</b> ${cop.length} ${plU(cop.length)} за плетнём${ready ? ` (готовы к рубке ${ready})` : ''}; последний раз рубили в г.${Math.floor(lastCut / 360)}.</p>`);
  }
  if (orch.length) {
    const list = orch.slice(0, 6).map(o => `${esc(o.owner || 'двор')} (${o.bears ? 'плодоносит' : 'молодой'}, с г.${Math.floor(o.planted / 360)})`);
    parts.push(`<p><b>Сады:</b> ${orch.length} — ${list.join('; ')}${orch.length > 6 ? ` и ещё ${orch.length - 6}` : ''}.</p>`);
  }
  if (hdg) {
    const grown = (g.fields || []).filter(f => f.hedge && (S.tick - f.hedge) > HEDGE_GROWN_TICKS).length;
    parts.push(`<p><b>Живые изгороди:</b> у ${hdg} ${hdg === 1 ? 'поля' : 'полей'}${grown ? ` (выросли у ${grown})` : ' (ещё молодые)'}.</p>`);
  }
  return `<h4>${uiIcon('orchard', 'card-ico')}Посадки</h4><div class="vh-plantings">${parts.join('')}</div>`;
}

function portraitPlantingsLine(g) {
  if (!g || typeof SIM.plantingsView !== 'function') return '';
  const pv = SIM.plantingsView(S, g);
  if (!pv) return '';
  const bits = [];
  if ((pv.coppice || []).length) bits.push(`роща ${pv.coppice.length} уч.`);
  if ((pv.orchards || []).length) {
    const bear = pv.orchards.filter(o => o.bears).length;
    bits.push(`садов ${pv.orchards.length}${bear ? ` (${bear} плодоносят)` : ''}`);
  }
  if (pv.hedges) bits.push(`изгороди у ${pv.hedges} полей`);
  return bits.length ? `Посадки: ${esc(bits.join(', '))}.` : '';
}
