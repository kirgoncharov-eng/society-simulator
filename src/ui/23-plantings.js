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

  const barkCol = new T.Color(C.dark ? 0x62472d : 0x735436);
  const poleCol = new T.Color(C.dark ? 0x9b7a4c : 0xb5915d);
  const shootCol = new T.Color(winter ? 0x6f6858 : spring ? 0x689e46 : autumn ? 0xb48a34 : 0x4f893b);
  const youngLeafCol = new T.Color(spring ? 0x86c45c : autumn ? 0xc29336 : 0x5da045);
  const orchardCrownCol = new T.Color(spring ? 0xf2d6de : autumn ? 0x8ca238 : 0x4b8d3f);
  const fruitCol = new T.Color(0xd94432);
  const fruitGoldCol = new T.Color(0xeb9b2d);
  const hedgeYoungCol = new T.Color(winter ? 0x656c64 : autumn ? 0x9a7d34 : 0x5c9142);
  const hedgeGrownCol = new T.Color(winter ? 0x55605a : spring ? 0x4b873a : autumn ? 0x8e6b2c : 0x3b7230);
  const memCol = new T.Color(winter ? 0x85949a : spring ? 0x5ba346 : autumn ? 0xd48e2c : 0x3e7d34);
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
      // Slender early-medieval wattle hurdle around managed coppice cell (data-backed enclosure)
      woodBox.add(cx, gh(cx, cz - half) + 0.45, cz - half, 18.0, 0.9, 0.24, 0, P.fence);
      woodBox.add(cx, gh(cx, cz + half) + 0.45, cz + half, 18.0, 0.9, 0.24, 0, P.fence);
      woodBox.add(cx - half, gh(cx - half, cz) + 0.45, cz, 0.24, 0.9, 18.0, 0, P.fence);
      woodBox.add(cx + half, gh(cx + half, cz) + 0.45, cz, 0.24, 0.9, 18.0, 0, P.fence);
      for (const sx of [-half, half]) for (const sz of [-half, half]) {
        woodCyl.add(cx + sx, gh(cx + sx, cz + sz) + 0.72, cz + sz, 0.42, 1.45, 0.42, 0, P.palisade);
      }

      // Neat 2x2 rows of stools («пни-головы») with shoots growing by stock
      for (const r of [-1, 1]) for (const c0 of [-1, 1]) {
        const sx = cx + c0 * 4.4, sz = cz + r * 4.4, sy = gh(sx, sz);
        woodCyl.add(sx, sy + 0.7, sz, 1.45, 1.4, 1.45, 0, barkCol);
        if (freshCut) {
          if (!winter && r === c0) foliage.add(sx, sy + 1.8, sz, 1.5, 1.1, 1.5, r + c0, youngLeafCol);
        } else {
          const tall = (k.stock || 0) >= 12;
          const shH = 2.0 + frac * 7.8;
          woodCyl.add(sx - 0.35, sy + 1.2 + shH * 0.5, sz - 0.22, tall ? 0.48 : 0.34, shH, tall ? 0.48 : 0.34, 0, poleCol, 0.06, -0.05);
          woodCyl.add(sx + 0.35, sy + 1.2 + shH * 0.46, sz + 0.22, tall ? 0.44 : 0.32, shH * 0.92, tall ? 0.44 : 0.32, 0, poleCol, -0.05, 0.06);
          if (!winter) {
            const cr = (tall ? 3.2 : 2.1) + frac * 1.6;
            foliage.add(sx, sy + 1.4 + shH * 0.85, sz, cr, cr * 0.78, cr, (r * 3 + c0) * 0.7, tall ? shootCol : youngLeafCol);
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
        const tx = cx + (c0 - 1) * 5.6, tz = cz + (r - 0.5) * 7.6, ty = gh(tx, tz);
        if (!o.bears) {
          // Young sapling twigs
          woodCyl.add(tx, ty + 1.7, tz, 0.42, 3.4, 0.42, 0, barkCol);
          if (!winter) foliage.add(tx, ty + 3.4, tz, 1.8, 1.7, 1.8, r + c0, youngLeafCol);
        } else {
          // Mature bearing fruit tree: forked oak/apple trunk (broadleaf.glb) + multi-lobe crown
          const trPool = kit.pools.treeTrunk;
          if (trPool) trPool.add(tx, ty, tz, 6.2, 6.4, 6.2, (r * 3 + c0) * 1.7, barkCol);
          else woodCyl.add(tx, ty + 2.5, tz, 0.95, 5.0, 0.95, 0, barkCol);
          if (winter) {
            if (!trPool) {
              woodCyl.add(tx - 0.9, ty + 5.1, tz, 0.42, 2.8, 0.42, 0, barkCol, 0.15, 0.55);
              woodCyl.add(tx + 0.9, ty + 5.1, tz + 0.3, 0.42, 2.6, 0.42, 0, barkCol, -0.2, -0.52);
            }
          } else {
            foliage.add(tx, ty + 6.2, tz, 5.2, 4.6, 5.2, (r * 3 + c0) * 1.1, orchardCrownCol);
            if (autumn) {
              // Visible autumn apples/pears studded on the crown
              foliage.add(tx + 1.5, ty + 6.4, tz + 1.3, 1.05, 1.05, 1.05, 0, fruitCol);
              foliage.add(tx - 1.4, ty + 6.8, tz - 1.1, 1.0, 1.0, 1.0, 0, fruitGoldCol);
              foliage.add(tx + 0.3, ty + 7.6, tz - 1.5, 0.95, 0.95, 0.95, 0, fruitCol);
            }
          }
        }
      }
    }

    // 3. Field hedges along rotated field edges (18x14, f.angle) — skip sub-pixel tufts at high overview
    if (lod >= 1) for (const f of g.fields || []) {
      if (!f.hedge) continue;
      const grown = (W0.tick - f.hedge) > HEDGE_GROWN_TICKS;
      const ang = f.angle || 0, ca = Math.cos(ang), sa = Math.sin(ang);
      const putEdge = (lx, lz, s) => {
        const wx = f.x + lx * ca - lz * sa, wz = f.y + lx * sa + lz * ca;
        foliage.add(wx, gh(wx, wz) + s * 0.45, wz, s * 1.15, s * 0.85, s * 1.15, -ang + lx * 0.3, grown ? hedgeGrownCol : hedgeYoungCol);
      };
      if (grown) {
        for (let lx = -8.5; lx <= 8.5; lx += 3.4) { putEdge(lx, -7.2, 2.5); putEdge(lx, 7.2, 2.5); }
        for (let lz = -4.2; lz <= 4.2; lz += 4.2) { putEdge(-9.2, lz, 2.5); putEdge(9.2, lz, 2.5); }
      } else {
        for (const lx of [-8.0, 0, 8.0]) { putEdge(lx, -7.2, 1.45); putEdge(lx, 7.2, 1.45); }
        putEdge(-9.2, 0, 1.45); putEdge(9.2, 0, 1.45);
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

    // 3. Field hedges along rotated fields
    for (const f of g.fields || []) {
      if (!f.hedge) continue;
      const grown = (W0.tick - f.hedge) > HEDGE_GROWN_TICKS;
      c.save();
      c.translate(f.x, f.y);
      if (f.angle) c.rotate(f.angle);
      c.strokeStyle = winter
        ? (C.dark ? '#6a7870' : '#78867e')
        : autumn
          ? (C.dark ? '#a68236' : '#8f6c28')
          : (C.dark ? '#56a04a' : '#3d8234');
      c.lineWidth = px(grown ? 2.3 : 1.5);
      if (!grown) c.setLineDash([px(2.2), px(2.6)]);
      c.strokeRect(-9.5, -7.5, 19, 15);
      c.setLineDash([]);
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
