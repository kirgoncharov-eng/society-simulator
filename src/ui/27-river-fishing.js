/* ---------- Package 6: River Fishing & Family Outings on 2D/3D Maps (Л7а) ---------- */
// Pure view layer reading SIM.riverFishingView(S), dailyRoutes (plan.kind === 'riverFish'),
// and SIM.riverFishingChildPosition(plan, minute, pos). Uses existing shared instanced pools (+0 draw calls).

const RIVER_SPOT_GEN = { pool: 'заводи', mouth: 'устья', riffle: 'переката' };
const RIVER_SPOT_CAP = { pool: 'Заводь', mouth: 'Устье реки', riffle: 'Перекат' };

function riverSpotRichnessWord(s) {
  if (!s || !s.cap) return 'тихая вода';
  const r = Math.max(0, Math.min(1, (s.stock || 0) / s.cap));
  if (r >= 0.72) return 'рыба плещется, клёв богатый';
  if (r >= 0.42) return 'клёв ровный';
  if (r >= 0.18) return 'клёв слабый';
  return 'почти пусто, вода отдыхает';
}

function pickRiverSpotAt(W0, x, y, maxR = 24) {
  if (!W0 || typeof SIM.riverFishingView !== 'function' || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const spots = SIM.riverFishingView(W0);
  if (!spots || !spots.length) return null;
  let best = null, bestD = maxR;
  for (const s of spots) {
    const dir = riverWaterDir(W0, s.x, s.y);
    const dBank = Math.hypot(s.x - x, s.y - y);
    const dWater = Math.hypot((s.x + dir.x * 8.5) - x, (s.y + dir.y * 8.5) - y);
    const d = Math.min(dBank, dWater);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

function appendRiverSpotLabels3D(W0, w, h, placed3D, out, hit3D) {
  if (!W0 || !V3 || !V3.cam || !V3.ctl) return;
  if (typeof heroOn !== 'function' || !heroOn()) return;
  if (W0.frozen || W0.weather?.kind === 'storm') return;
  if (typeof SIM.riverFishingView !== 'function') return;
  const distCam = V3.cam.position.distanceTo(V3.ctl.target);
  if (distCam > 460) return;
  const ha = typeof heroA === 'function' ? heroA() : null;
  const hg = ha && ha.group != null && W0._g && W0._g.get(ha.group);
  const origin = (hg && hg.home) || ha;
  if (!origin) return;
  const spots = (SIM.riverFishingView(W0) || [])
    .map(s => ({ s, d: Math.hypot(s.x - origin.x, s.y - origin.y) }))
    .filter(x => x.d <= 155)
    .sort((a, b) => a.d - b.d)
    .slice(0, 3);
  if (!spots.length) return;
  const v = new THREE.Vector3();
  for (const { s } of spots) {
    const sy0 = Math.max(WATER_Y + 0.5, gh(s.x, s.y)) + 8.5;
    v.set(s.x, sy0, s.y).project(V3.cam);
    if (v.z > 1 || Math.abs(v.x) > 1.02 || Math.abs(v.y) > 1.02) continue;
    const sx = (v.x + 1) / 2 * w, sy = (1 - v.y) / 2 * h;
    if (sy < 92 || sy > h - 78) continue;
    const nm = RIVER_SPOT_CAP[s.kind] || s.label || 'Рыбное место';
    const label = `${nm} · рыбачить`;
    const bw = Math.max(94, label.length * 6.4 + 22), bh = 22;
    const x1 = sx - bw * 0.5, y1 = sy - bh, x2 = sx + bw * 0.5, y2 = sy + 4;
    if (hit3D(x1, y1, x2, y2, 4)) continue;
    placed3D.push({ x1, y1, x2, y2 });
    out.push(`<span class="l3fish" data-fish-spot="${s.id}" style="left:${sx.toFixed(0)}px;top:${sy.toFixed(0)}px" title="Посмотреть путь и порыбачить здесь"><i>≈</i> ${esc(label)}</span>`);
  }
}

// Direction from a bank spot toward its nearest adjacent river/sea cell
function riverWaterDir(W0, x, y) {
  if (!W0 || !W0.ter) return { x: 1, y: 0 };
  const ix = Math.max(0, Math.min(49, Math.floor(x / 20)));
  const iy = Math.max(0, Math.min(49, Math.floor(y / 20)));
  let bestDx = 1, bestDy = 0, bestD = 999;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = ix + dx, ny = iy + dy;
      if (nx < 0 || nx >= 50 || ny < 0 || ny >= 50) continue;
      const t = W0.ter[ny * 50 + nx];
      if (t !== 'w' && t !== 's') continue;
      const cx = nx * 20 + 10, cy = ny * 20 + 10;
      const d = Math.hypot(cx - x, cy - y);
      if (d < bestD) { bestD = d; bestDx = (cx - x) / (d || 1); bestDy = (cy - y) / (d || 1); }
    }
  }
  return { x: bestDx, y: bestDy };
}

function riverSpotMap(W0) {
  if (!W0 || typeof SIM.riverFishingView !== 'function') return new Map();
  const list = SIM.riverFishingView(W0) || [];
  const m = new Map();
  for (const s of list) m.set(s.id, s);
  return m;
}

function childWordForFishing(W0, adult, child) {
  if (!child) return '';
  const kid = (W0.kids || []).find(k => k.t === child.born && (k.mo === child.mother || k.fa === child.father));
  const f = kid && kid.sex === 'f';
  if (child.relation === 'grandparent') return f ? 'с внучкой' : 'с внуком';
  return f ? 'с дочерью' : 'с сыном';
}

/* ---------- 1. 3D Quiet Bank Landmarks (uses Package 0 shared kit pools, +0 draw calls) ---------- */
function buildRiverFishing3D(kit, W0, season, P, lod = 2) {
  if (lod === 0 || !W0 || typeof SIM.riverFishingView !== 'function') return;
  const spots = SIM.riverFishingView(W0);
  if (!spots || !spots.length) return;
  const T = kit.T;
  const { woodBox, woodCyl, stoneBox, foliage } = kit.pools;
  const winter = season === 0, autumn = season === 3;
  const willowCol = new T.Color(autumn ? (C.dark ? 0xb59c44 : 0xcab050) : (C.dark ? 0x5c8a48 : 0x74a656));
  const rockCol = new T.Color(C.dark ? 0x7b8085 : 0x9aa0a6);

  for (const s of spots) {
    const dir = riverWaterDir(W0, s.x, s.y);
    const ang = Math.atan2(dir.y, dir.x);
    const y0 = gh(s.x, s.y);
    if (s.kind === 'pool') {
      // Quiet wooden planks / duckboard jutting slightly toward the calm pool + bank willow
      const px = s.x + dir.x * 3.8, pz = s.y + dir.y * 3.8;
      const py = Math.max(-0.8, Math.min(y0, gh(px, pz) + 0.5));
      woodBox.add(px, py + 0.45, pz, 5.2, 0.55, 2.4, -ang, P.rot);
      woodCyl.add(px + dir.x * 2.0, py - 0.4, pz + dir.y * 2.0, 0.55, 2.2, 0.55, 0, P.palisade);
      // Small weeping willow beside the bank
      const wx = s.x - dir.y * 5.2 - dir.x * 2.0, wz = s.y + dir.x * 5.2 - dir.y * 2.0;
      const wy = gh(wx, wz);
      woodCyl.add(wx, wy + 2.2, wz, 0.72, 4.4, 0.72, 0.14, P.fence);
      if (!winter && foliage) foliage.add(wx, wy + 5.2, wz, 4.8, 3.6, 4.8, 0, willowCol);
    } else if (s.kind === 'mouth') {
      // Low wooden foot-stage + mossy stone at river mouth
      const px = s.x + dir.x * 3.5, pz = s.y + dir.y * 3.5;
      const py = Math.max(-0.8, y0 - 0.2);
      woodBox.add(px, py + 0.4, pz, 4.6, 0.5, 2.0, -ang, P.fence);
      stoneBox.add(s.x - dir.y * 3.6, y0 + 0.75, s.y + dir.x * 3.6, 2.4, 1.5, 2.0, 0.4, rockCol);
    } else {
      // Riffle: cluster of smooth river boulders along the bank
      stoneBox.add(s.x + dir.x * 2.2, y0 + 0.7, s.y + dir.y * 2.2, 2.6, 1.4, 2.2, 0.2, rockCol);
      stoneBox.add(s.x - dir.y * 3.0 + dir.x * 1.4, y0 + 0.55, s.y + dir.x * 3.0 + dir.y * 1.4, 1.9, 1.1, 1.7, 0.9, rockCol);
    }
  }
}

/* ---------- 2. 3D Ripples, Rods & Fishing Children (reuses V3.springM, V3.bodies/heads, V3.cargoW, +0 draw calls) ---------- */
function appendRiverRipples3D(W0, now, si2) {
  if (!W0 || W0.frozen || !V3.springM || typeof SIM.riverFishingView !== 'function') return si2;
  const maxRipples = V3.springM.instanceMatrix.count;
  const spots = SIM.riverFishingView(W0) || [];
  for (const s of spots) {
    if (si2 >= maxRipples) break;
    const ratio = s.cap > 0 ? Math.max(0, Math.min(1, s.stock / s.cap)) : 0;
    if (ratio < 0.28) continue;
    const dir = riverWaterDir(W0, s.x, s.y);
    const rx = s.x + dir.x * 9.5, rz = s.y + dir.y * 9.5;
    const phase = reduce ? 0.55 : ((now / (2200 - ratio * 700) + s.id * 0.37) % 1);
    const sc = (0.12 + phase * (0.18 + ratio * 0.16));
    setInst3(V3.springM, si2++, rx, -1.75, rz, sc, 0.2, sc, 0, 0, 0);
  }
  return si2;
}

function appendRiverFishing3D(W0, now, bodyCount, cargoWCount) {
  if (!W0 || effectiveMode === 'centuries' || !hasDailyView() || (!dayWatch && effectiveMode !== 'days')) {
    return [bodyCount, cargoWCount];
  }
  const cpos = { x: 0, y: 0 };
  const maxB = V3.bodies ? V3.bodies.instanceMatrix.count : 0;
  const maxW = V3.cargoW ? V3.cargoW.instanceMatrix.count : 0;
  const spots = riverSpotMap(W0);

  for (const a of W0.agents) {
    const plan = dailyRoutes.get(a.id);
    const seg = plan && Array.isArray(plan.workSegments)
      ? plan.workSegments.find(s => s.start <= S.minute && S.minute < s.end)
      : null;
    const isMapFish = !!(plan && plan.mapFishing && seg && seg.kind === 'riverFish');
    const isRegFish = !!(plan && plan.kind === 'riverFish');
    if (!isRegFish && !isMapFish) continue;
    const g = a.group && W0._g.get(a.group);
    const col = g ? hsl3(g.hue, 12) : new THREE.Color(0x9aa4a8);
    const ad = D.get(a.id) || a;
    const atBank = isMapFish || (S.minute >= plan.arrive && S.minute <= plan.leave);
    const spotId = isMapFish ? plan.mapFishing.spot : (plan.fishing && plan.fishing.spot);
    const spot = spotId != null ? spots.get(spotId) : null;
    const dir = spot ? riverWaterDir(W0, spot.x, spot.y) : { x: 1, y: 0 };
    const rodYaw = -Math.atan2(dir.y, dir.x);
    const gentleDip = reduce ? 0 : Math.sin(now * 0.0024 + a.id * 1.3) * 0.06;

    // Fishing rod for adult sitting/standing on the bank (both regular & hero map-ordered fishing!)
    const sewn = !!PEOPLE3.data && (V3.lod ?? 2) >= 2; // near, the rod is in his own hands (61-people3d)
    if (atBank && !sewn && cargoWCount < maxW) {
      const ay = gh(ad.x, ad.y);
      const rx = ad.x + dir.x * 4.8, rz = ad.y + dir.y * 4.8;
      setInst3(V3.cargoW, cargoWCount++, rx, ay + 4.4, rz, 1.48, 0.16, 0.16, rodYaw, 0, 0.22 + gentleDip);
    }

    // Child accompanying parent or grandparent
    if (plan.fishing && plan.fishing.child && typeof SIM.riverFishingChildPosition === 'function') {
      if (SIM.riverFishingChildPosition(plan, S.minute, cpos) && bodyCount < maxB) {
        // Gentle side-by-side offset so child walks/sits beside adult rather than clipping inside them
        const px = -dir.y * 3.4, pz = dir.x * 3.4;
        const cx = cpos.x + px, cz = cpos.y + pz;
        const cy = gh(cx, cz);
        const bob = (!atBank && !reduce) ? Math.abs(Math.sin(now / 150 + a.id)) * 0.55 : 0;
        const s = 0.62, glbVil = typeof GLB3D !== 'undefined' && !!GLB3D.villager?.body;
        const sc = s * 0.68;
        if (sewn && PEOPLE3.n < PEOPLE3.rows) {
          drawKid3D({ kid: { born: a.id * 3, mother: a.id, age: 9 }, g, pose: 'stand' }, 0, { yaw: Math.atan2(dir.x, dir.y), phase: now / 150 }, { x: cx, y: cy, z: cz, s: 0.62 * 0.45, rod: atBank, walk: atBank ? 0 : 0.8, near: true, season: SIM.seasonOf(W0.tick, W0.climate), still: reduce, now }, 1); continue;
        }
        setInst3(V3.bodies, bodyCount, cx, cy + (glbVil ? 0 : 2.9 * sc) + bob, cz, sc, sc, sc, rodYaw, 0, 0);
        setInst3(V3.heads, bodyCount, cx, cy + (glbVil ? 6.15 : 6.9) * sc + bob, cz, sc, sc, sc, rodYaw, 0, 0);
        V3.bodies.setColorAt(bodyCount, col.clone().lerp(new THREE.Color(0xfff0d4), 0.16));
        V3.heads.setColorAt(bodyCount, new THREE.Color(0xebbf98));
        bodyCount++;
        // Tiny second fishing twig when child sits beside adult at the pool
        if (atBank && cargoWCount < maxW) {
          setInst3(V3.cargoW, cargoWCount++, cx + dir.x * 3.5, cy + 2.9, cz + dir.y * 3.5, 1.05, 0.13, 0.13, rodYaw + 0.08, 0, 0.18);
        }
      }
    }
  }
  return [bodyCount, cargoWCount];
}

/* ---------- 3. 2D River Fishing Spots, Ripples, Rods & Children ---------- */
function drawRiverFishingSpots2D(c, W0, now, px) {
  if (!W0 || view.z < 1.2 || typeof SIM.riverFishingView !== 'function') return;
  const spots = SIM.riverFishingView(W0);
  if (!spots || !spots.length) return;
  const frozen = !!W0.frozen;

  c.save();
  for (const s of spots) {
    const dir = riverWaterDir(W0, s.x, s.y);
    const ang = Math.atan2(dir.y, dir.x);
    const ratio = s.cap > 0 ? Math.max(0, Math.min(1, s.stock / s.cap)) : 0;

    // Quiet bank landmark
    c.save();
    c.translate(s.x, s.y);
    c.rotate(ang);
    if (s.kind === 'pool') {
      c.fillStyle = C.dark ? '#8a6c44' : '#9c7848';
      c.fillRect(0.5, -1.6, 5.2, 3.2);
      c.strokeStyle = C.dark ? '#4d3a22' : '#5e4524'; c.lineWidth = px(0.7);
      c.strokeRect(0.5, -1.6, 5.2, 3.2);
      // Small bank willow tuft
      c.fillStyle = C.dark ? 'rgba(98,148,74,.72)' : 'rgba(90,148,66,.78)';
      c.beginPath(); c.arc(-2.4, -4.4, 2.8, 0, 7); c.fill();
    } else if (s.kind === 'mouth') {
      c.fillStyle = C.dark ? '#8a6c44' : '#9c7848';
      c.fillRect(0.5, -1.3, 4.4, 2.6);
      c.fillStyle = C.dark ? '#7c8288' : '#8f969c';
      c.beginPath(); c.arc(-1.6, 3.2, 1.7, 0, 7); c.fill();
    } else {
      // Riffle boulders
      c.fillStyle = C.dark ? '#7c8288' : '#8f969c';
      c.beginPath(); c.arc(1.8, -1.2, 1.8, 0, 7); c.arc(0.4, 2.2, 1.4, 0, 7); c.fill();
    }
    c.restore();

    // Water richness (stock / cap) shown as living ripples & splashes — never numbers
    if (!frozen && ratio > 0.22) {
      const wx = s.x + dir.x * 9.5, wy = s.y + dir.y * 9.5;
      const rings = ratio > 0.7 ? 2 : 1;
      for (let i = 0; i < rings; i++) {
        const phase = reduce ? (0.35 + i * 0.4) : ((now / (2200 - ratio * 750) + s.id * 0.29 + i * 0.5) % 1);
        const rad = 1.6 + phase * (3.6 + ratio * 3.4);
        const alpha = (1 - phase) * (0.3 + ratio * 0.48);
        c.strokeStyle = C.dark ? `rgba(176,226,248,${alpha.toFixed(2)})` : `rgba(255,255,255,${(alpha * 1.1).toFixed(2)})`;
        c.lineWidth = px(1.0);
        c.beginPath(); c.arc(wx, wy, rad, 0, 7); c.stroke();
      }
    }
  }
  c.restore();
}

function drawRiverFishingActors2D(c, W0, now, px, base) {
  if (!W0 || effectiveMode === 'centuries' || !hasDailyView() || (!dayWatch && effectiveMode !== 'days')) return;
  const cpos = { x: 0, y: 0 };
  const spots = riverSpotMap(W0);

  c.save();
  for (const a of W0.agents) {
    const plan = dailyRoutes.get(a.id);
    const seg = plan && Array.isArray(plan.workSegments)
      ? plan.workSegments.find(s => s.start <= S.minute && S.minute < s.end)
      : null;
    const isMapFish = !!(plan && plan.mapFishing && seg && (seg.kind === 'riverFish' || seg.kind === 'carryFish'));
    const isRegFish = !!(plan && plan.kind === 'riverFish');
    if (!isRegFish && !isMapFish) continue;
    const ad = D.get(a.id) || a;
    const g = a.group && W0._g.get(a.group);
    const spotId = isMapFish ? plan.mapFishing.spot : (plan.fishing && plan.fishing.spot);
    const spot = spotId != null ? spots.get(spotId) : null;
    const dir = spot ? riverWaterDir(W0, spot.x, spot.y) : { x: 1, y: 0 };
    const atBank = isMapFish ? seg.kind === 'riverFish' : (S.minute >= plan.arrive && S.minute <= plan.leave);
    const returning = isMapFish ? seg.kind === 'carryFish' : (S.minute > plan.leave && S.minute < plan.finish);

    if (atBank) {
      // Curved wooden rod + line + tiny bobber on water
      const tipX = ad.x + dir.x * 8.5, tipY = ad.y + dir.y * 8.5;
      c.strokeStyle = C.dark ? '#d2ad74' : '#6c4920';
      c.lineWidth = px(1.2);
      c.beginPath(); c.moveTo(ad.x, ad.y); c.lineTo(tipX, tipY); c.stroke();
      const bob = reduce ? 0 : Math.sin(now / 320 + a.id) * 0.8;
      const bx = tipX + dir.x * 2.5, by = tipY + dir.y * 2.5 + bob;
      c.strokeStyle = C.dark ? 'rgba(220,235,245,.55)' : 'rgba(60,80,95,.5)';
      c.lineWidth = px(0.7);
      c.beginPath(); c.moveTo(tipX, tipY); c.lineTo(bx, by); c.stroke();
      c.fillStyle = '#e55444';
      c.beginPath(); c.arc(bx, by, px(1.3), 0, 7); c.fill();
    } else if (returning) {
      // Silvery catch carried home
      c.fillStyle = C.dark ? '#b6d8e8' : '#4a7a96';
      c.beginPath(); c.ellipse(ad.x + px(3.2), ad.y - px(2.5), px(2.4), px(1.1), 0.3, 0, 7); c.fill();
    }

    // Child walking alongside & sitting on the bank
    if (plan.fishing && plan.fishing.child && typeof SIM.riverFishingChildPosition === 'function') {
      if (SIM.riverFishingChildPosition(plan, S.minute, cpos)) {
        const cx = cpos.x - dir.y * 3.6, cy = cpos.y + dir.x * 3.6;
        const cr = px(base * 0.72);
        c.fillStyle = g ? hueC(g.hue, 1, 14) : rgba(C.muted, 0.9);
        c.beginPath(); c.arc(cx, cy, cr, 0, 7); c.fill();
        c.strokeStyle = C.dark ? 'rgba(246,232,196,.75)' : 'rgba(70,50,24,.6)';
        c.lineWidth = px(0.9); c.stroke();
        if (atBank) {
          c.strokeStyle = C.dark ? '#d2ad74' : '#6c4920';
          c.lineWidth = px(0.95);
          c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + dir.x * 6.5, cy + dir.y * 6.5); c.stroke();
        }
      }
    }
  }
  c.restore();
}

/* ---------- 4. Person Card Line (strictly from daily plan data) ---------- */
function riverFishCardTxt(a) {
  if (!a || !hasDailyView() || (!dayWatch && effectiveMode !== 'days')) return '';
  const plan = dailyRoutes.get(a.id);
  if (!plan || plan.kind !== 'riverFish' || !plan.fishing) return '';
  const spot = riverSpotMap(S).get(plan.fishing.spot);
  const kindWord = RIVER_SPOT_GEN[spot && spot.kind] || 'реки';
  const child = plan.fishing.child;
  const withTxt = child ? ` ${childWordForFishing(S, a, child)}` : '';
  const atBank = S.minute >= plan.arrive && S.minute <= plan.leave;
  const returning = S.minute > plan.leave && S.minute < plan.finish;
  const action = atBank ? `Рыбачит у ${kindWord}${withTxt}`
    : returning ? `Возвращается с рыбалки у ${kindWord}${withTxt}`
    : `Идёт на рыбалку к ${spot && spot.kind === 'pool' ? 'заводи' : spot && spot.kind === 'mouth' ? 'устью' : 'перекату'}${withTxt}`;
  const btn = spot ? ` <button type="button" class="evlink" data-goto="${spot.x.toFixed(1)},${spot.y.toFixed(1)}">на карте</button>` : '';
  return `<p class="rel">${uiIcon('fish', 'card-ico')}${action}${btn}.</p>`;
}
