/* ---------- Package 7: Boats, Pier & Sea Fishing Voyages on 2D/3D Maps (Л7б) ---------- */
// Pure view layer reading SIM.seaFishingView(S, groupId), dailyRoutes (plan.kind === 'seaFish'),
// SIM.seaBoatPosition(plan.sea, minute, pos), S.boats, and overseas ship events.
// Visually separates 3 vessel types (fishing boat, settler boat, overseas trading ship) using
// Package 0 shared pools + existing V3.hull / V3.sail with instanceColor (+0 draw calls).

function seaEventMatch(e) {
  if (!e || !e.text) return null;
  if (e.type === 'drown' && /лодка.*не вернулась|опрокинула лодку/i.test(e.text)) {
    return { name: 'boat', label: 'Гибель лодки', tone: 'danger' };
  }
  return null;
}

if (typeof EVENT_ICON_RULES !== 'undefined') EVENT_ICON_RULES.push(seaEventMatch);

/* ---------- 1. MODEL_REGISTRY: Pier (kind: 'pier', +Z / +Y points toward sea) ---------- */
registerBuildingKind('pier', {
  label: 'пристань', fp: { width: 6, depth: 14 }, minZoom2D: 1.05,
  build3D(B, bd, state, { P }) {
    if (state === 'ruin' || state === 'burned') { buildGenericRuin3D(B, 6, 12, state, P); return; }
    const worn = state === 'worn';
    const deckCol = worn ? P.rot : P.logWall;
    const postCol = worn ? P.rot : P.palisade;
    if (B.kit.pools.pierWood) {
      B.put('pierWood', 0, 0, 0, 1, 1, 1, deckCol);
      B.put('pierTrim', 0, 0, 0, 1, 1, 1, postCol);
    } else {
      // Wooden walkway extending from beach (z=-4) out over water (z=+11)
      B.put(worn ? 'wornBox' : 'woodBox', 0, 1.35, 3.2, 4.6, 0.75, 15.0, deckCol);
      B.put('woodBox', -2.1, 1.85, 3.2, 0.45, 0.4, 14.8, postCol);
      B.put('woodBox', 2.1, 1.85, 3.2, 0.45, 0.4, 14.8, postCol);
      for (const lz of [-2.5, 2.0, 6.2, 10.0]) {
        for (const lx of [-2.0, 2.0]) {
          B.put('woodCyl', lx, -0.4, lz, 0.72, 5.2, 0.72, postCol);
        }
      }
      B.put('woodCyl', -2.0, 2.5, 10.2, 0.85, 1.5, 0.85, postCol);
      B.put('woodCyl', 2.0, 2.5, 10.2, 0.85, 1.5, 0.85, postCol);
      B.put('woodBox', -1.2, 2.2, -2.8, 1.8, 1.2, 1.6, P.barrel);
    }
  },
  site3D(B, st, { P }) {
    const p = Math.max(0.08, Math.min(1, (st.prog || 0) / Math.max(1, st.need || 1)));
    const postCol = P.palisade;
    const nPairs = p > 0.65 ? 4 : p > 0.35 ? 3 : 2;
    const zs = [-2.5, 2.0, 6.2, 10.0];
    for (let i = 0; i < nPairs; i++) {
      for (const lx of [-2.0, 2.0]) B.put('woodCyl', lx, -0.4, zs[i], 0.7, 5.0, 0.7, postCol);
    }
    if (p > 0.32) {
      const deckLen = Math.max(4, 14.5 * Math.min(1, (p - 0.25) / 0.75));
      B.put('woodBox', 0, 1.35, -4 + deckLen * 0.5, 4.4, 0.7, deckLen, P.logWall);
    }
  },
  draw2D(c, bd, state, { px }) {
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, 6, 12, state, px); return; }
    c.fillStyle = C.dark ? '#9c7848' : '#b28852';
    c.fillRect(-2.4, -4, 4.8, 15);
    c.strokeStyle = C.dark ? '#523b1e' : '#634622'; c.lineWidth = px(1.0);
    c.strokeRect(-2.4, -4, 4.8, 15);
    // Plank seams
    c.beginPath();
    for (let y = -2; y <= 9; y += 2.6) { c.moveTo(-2.4, y); c.lineTo(2.4, y); }
    c.stroke();
    // Mooring pilings
    c.fillStyle = C.dark ? '#d8b67c' : '#52381a';
    for (const y of [-2.5, 3, 9.8]) {
      c.beginPath(); c.arc(-2.4, y, px(1.0), 0, 7); c.arc(2.4, y, px(1.0), 0, 7); c.fill();
    }
  }
});

/* ---------- 2. Active Voyages, Resting Fishing Boats & Overseas Trading Ships ---------- */
function seaWaterDir(W0, launch) {
  if (!W0 || !launch) return { x: 1, y: 0 };
  if (launch.water !== undefined && launch.water !== null) {
    const wx = (launch.water % 50) * 20 + 10, wy = Math.floor(launch.water / 50) * 20 + 10;
    const dx = wx - launch.x, dy = wy - launch.y, d = Math.hypot(dx, dy) || 1;
    return { x: dx / d, y: dy / d };
  }
  if (W0.isle) {
    const dx = launch.x - W0.isle.x, dy = launch.y - W0.isle.y, d = Math.hypot(dx, dy) || 1;
    return { x: dx / d, y: dy / d };
  }
  return { x: 1, y: 0 };
}

function collectFishingBoats(W0, now) {
  const out = [];
  if (!W0 || typeof SIM.seaFishingView !== 'function') return out;
  const storm = W0.weather?.kind === 'storm';
  const showVoyage = !storm && (dayWatch || effectiveMode === 'days') && hasDailyView();

  // Deduplicate today's voyages by boat id
  const activeVoyages = new Map();
  if (showVoyage) {
    for (const plan of dailyRoutes.values()) {
      if (plan && plan.kind === 'seaFish' && plan.sea && plan.sea.boat) {
        activeVoyages.set(plan.sea.boat, plan.sea);
      }
    }
  }

  const pos = { x: 0, y: 0 }, probe = { x: 0, y: 0 };
  for (const g of W0.groups) {
    if (!g.home) continue;
    const view = SIM.seaFishingView(W0, g.id);
    if (!view || !view.launch || !view.boats || !view.boats.length) continue;
    const launch = view.launch;
    const dir = seaWaterDir(W0, launch);
    const seaAng = Math.atan2(dir.y, dir.x);
    const px = -dir.y, py = dir.x;

    for (let idx = 0; idx < view.boats.length; idx++) {
      const boat = view.boats[idx];
      const v = activeVoyages.get(boat.id);
      if (v && typeof SIM.seaBoatPosition === 'function' && SIM.seaBoatPosition(v, S.minute, pos)) {
        // Compute course heading from next/previous minute along plan.sea
        let ang = seaAng;
        if (S.minute < v.fishAt && SIM.seaBoatPosition(v, Math.min(v.fishAt, S.minute + 1), probe)) {
          const dx = probe.x - pos.x, dy = probe.y - pos.y;
          if (Math.hypot(dx, dy) > 0.05) ang = Math.atan2(dy, dx);
        } else if (S.minute > v.leave && SIM.seaBoatPosition(v, Math.min(v.land, S.minute + 1), probe)) {
          const dx = probe.x - pos.x, dy = probe.y - pos.y;
          if (Math.hypot(dx, dy) > 0.05) ang = Math.atan2(dy, dx);
        } else {
          // Gently drifting at fishing sector
          ang = seaAng + Math.PI * 0.5 + (reduce ? 0 : Math.sin(now / 1300 + idx + g.id) * 0.14);
        }
        out.push({
          id: boat.id, x: pos.x, y: pos.y, a: ang,
          atSea: true, crew: v.crew ? v.crew.length : 1,
          fishing: S.minute >= v.fishAt && S.minute <= v.leave,
          unloading: false, g
        });
      } else {
        // Г6: Natural mooring right alongside pier or wooden jetty (мостки), overflow boats pulled onto flanking shore
        const side = idx % 2 === 0 ? 1 : -1;
        const jitter = (((idx * 37 + g.id * 13) % 11) - 5) * 0.032;
        let bx, by, ang, mooredAtPier = false;
        if (launch.pier) {
          if (idx < 4) {
            const row = Math.floor(idx / 2);
            bx = launch.x + dir.x * (5.2 + row * 5.6) + px * side * (4.4 + (idx % 2) * 0.4);
            by = launch.y + dir.y * (5.2 + row * 5.6) + py * side * (4.4 + (idx % 2) * 0.4);
            ang = seaAng + jitter;
            mooredAtPier = true;
          } else {
            const slot = Math.floor((idx - 4) / 2);
            const shoreOff = 10.5 + slot * 6.8 + ((idx * 17) % 3) * 0.9;
            bx = launch.x - dir.x * 1.2 + px * side * shoreOff;
            by = launch.y - dir.y * 1.2 + py * side * shoreOff;
            ang = seaAng + side * 0.22 + jitter;
          }
        } else {
          if (idx < 2) {
            // Snug beside the Г6 wooden fishing jetty (мостки)
            bx = launch.x + dir.x * 4.8 + px * side * 3.4;
            by = launch.y + dir.y * 4.8 + py * side * 3.4;
            ang = seaAng + jitter;
            mooredAtPier = true;
          } else {
            const slot = Math.floor((idx - 2) / 2);
            const shoreOff = 8.2 + slot * 6.4;
            bx = launch.x - dir.x * 1.0 + px * side * shoreOff;
            by = launch.y - dir.y * 1.0 + py * side * shoreOff;
            ang = seaAng + side * 0.20 + jitter;
          }
        }
        const unloading = !!(v && S.minute >= v.land && S.minute <= v.land + 22);
        out.push({
          id: boat.id, x: bx, y: by, a: ang,
          atSea: false, crew: 0, fishing: false,
          unloading, pier: mooredAtPier, g
        });
      }
    }
  }
  return out;
}

function collectOverseasShips(W0, now) {
  const out = [];
  if (!W0 || !W0.events) return out;
  const seen = new Set();
  for (const e of W0.events) {
    if (e.type !== 'trade' || !e.text || !/заморский корабль/i.test(e.text)) continue;
    const age = W0.tick - e.t;
    if (age < 0 || age > 90 || e.x == null || e.y == null) continue;
    const key = `${Math.round(e.x)},${Math.round(e.y)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const ix = W0.isle ? W0.isle.x : 500, iy = W0.isle ? W0.isle.y : 500;
    const dx = e.x - ix, dy = e.y - iy, d = Math.hypot(dx, dy) || 1;
    const ux = dx / d, uy = dy / d;
    // Anchored off landing for 70 days, then sails off over the horizon
    const sailOut = age > 70 ? (age - 70) / 20 : 0;
    const dist = 34 + sailOut * 140;
    const fade = age > 75 ? Math.max(0, 1 - (age - 75) / 15) : 1;
    const ang = Math.atan2(uy, ux) + (sailOut > 0 ? 0 : Math.PI * 0.5 + (reduce ? 0 : Math.sin(now / 2200) * 0.08));
    out.push({ x: e.x + ux * dist, y: e.y + uy * dist, a: ang, fade });
  }
  return out;
}

/* ---------- 3. 3D Rendering of All 3 Vessel Types (reuses V3.hull & V3.sail with instanceColor, +0 draw calls) ---------- */
function renderSeaVessels3D(W0, now) {
  if (!V3.hull || !V3.sail) return;
  let hb = 0, sl = 0;
  const maxH = V3.hull.instanceMatrix.count, maxS = V3.sail.instanceMatrix.count;
  const T = THREE;
  const colSettlerHull = new T.Color(0x6b4a2e);
  const colSettlerSail = new T.Color(0xf2ece0);
  const colFishHull = new T.Color(0x966b3e);
  const colShipHull = new T.Color(0x4a2f1b);
  const colShipSail = new T.Color(0xf4d28c);

  // 1. Settler / emigrant boats (curved clinker hull + wind-billowed cream square sail, weather-reactive wave heave & pitch)
  const wy = typeof WATER_Y === 'number' ? WATER_Y : -3.6;
  const glbBoat = typeof GLB3D !== 'undefined' && !!GLB3D.boat?.hull;
  const wk = W0.weather?.kind || 'clear';
  const seaSwell = W0.frozen || reduce ? 0 : wk === 'storm' ? 1.95 : wk === 'rain' ? 1.38 : 1.0;
  // Snap a resting/beached boat to actual shoreline water edge so no vessel sits stranded on dry snow/hills
  const snapBoatToShore = (x, y, dx, dy) => {
    const h0 = gh(x, y);
    if (h0 <= wy + 0.65) return { x, y, yPos: Math.max(wy - 0.15, h0) };
    const len = Math.hypot(dx, dy);
    const dirs = len > 0.01
      ? [[dx / len, dy / len], [1, 0], [-1, 0], [0, 1], [0, -1], [0.707, 0.707], [-0.707, 0.707], [0.707, -0.707], [-0.707, -0.707]]
      : [[1, 0], [-1, 0], [0, 1], [0, -1], [0.707, 0.707], [-0.707, 0.707], [0.707, -0.707], [-0.707, -0.707]];
    for (const [ux, uy] of dirs) {
      for (let dist = 2; dist <= 26; dist += 2) {
        const nx = x + ux * dist, ny = y + uy * dist;
        if (nx < 6 || nx > 994 || ny < 6 || ny > 994) break;
        const hn = gh(nx, ny);
        if (hn <= wy + 0.55) return { x: nx, y: ny, yPos: Math.max(wy - 0.12, hn) };
      }
    }
    return null;
  };

  for (const b of W0.boats || []) {
    const p = boatPos(b, W0.tick);
    if (!p || hb >= maxH) continue;
    let bx = p.x, by = p.y;
    const ph = now / 520 + b.t * 0.7;
    const bob = p.beached ? 0 : Math.sin(ph) * 0.45 * seaSwell;
    const pitch = p.beached ? 0 : Math.cos(ph * 0.85) * 0.045 * seaSwell;
    const roll = p.beached ? 0 : Math.sin(ph * 1.15 + 1.1) * 0.065 * seaSwell;
    const afloat = wy + (glbBoat ? -0.25 : 0.5) + bob;
    let hullY = afloat;
    if (p.beached) {
      const snapped = snapBoatToShore(bx, by, -Math.cos(p.a), -Math.sin(p.a));
      if (!snapped) continue;
      bx = snapped.x; by = snapped.y; hullY = snapped.yPos;
    }
    const sc = p.fade * 0.92;
    setInst3(V3.hull, hb, bx, hullY + (glbBoat ? 0 : 1.4), by, sc, sc * 0.95, sc * 0.95, -p.a, pitch, roll);
    V3.hull.setColorAt(hb++, colSettlerHull);
    if (!p.beached && sl < maxS) {
      const billow = 1 + Math.sin(ph * 1.3) * 0.05 * seaSwell;
      setInst3(V3.sail, sl, bx, afloat + 10.8, by, sc, sc, sc * billow, -p.a, pitch * 0.65, roll * 0.85);
      V3.sail.setColorAt(sl++, colSettlerSail);
    }
  }

  // 2. Village sea fishing boats (curved open clinker skiff — gentle pier ripple when moored, full wave roll/pitch at sea!)
  for (const b of collectFishingBoats(W0, now)) {
    if (hb >= maxH) break;
    let bx = b.x, by = b.y;
    const phase = now / 580 + bx * 0.09 + by * 0.05;
    const rockK = b.atSea ? seaSwell : (b.pier ? seaSwell * 0.34 : 0);
    const bob = rockK > 0 ? Math.sin(phase) * 0.35 * rockK : 0;
    const roll = rockK > 0 ? Math.cos(phase * 0.85) * 0.085 * rockK : 0;
    const pitch = rockK > 0 ? Math.sin(phase * 0.65 + 0.7) * 0.045 * rockK : 0;
    let hullY;
    if (b.atSea) {
      hullY = wy + (glbBoat ? -0.18 : 0.05) + bob;
    } else if (b.pier) {
      hullY = wy + (glbBoat ? -0.12 : 0.25) + bob;
    } else {
      const snapped = snapBoatToShore(bx, by, Math.cos(b.a), Math.sin(b.a));
      if (!snapped) continue;
      bx = snapped.x; by = snapped.y; hullY = snapped.yPos;
    }
    setInst3(V3.hull, hb, bx, hullY + (glbBoat ? 0 : 0.45), by, 0.56, 0.58, 0.60, -b.a, pitch, roll);
    V3.hull.setColorAt(hb++, colFishHull);
  }

  // 2b. Г6: Honest bank-moored fishing skiffs for river/cove villages with g.fboats > 0 and no sea launch
  for (const rm of V3.g6?.riverMoorings || []) {
    const px = -rm.dy, py = rm.dx, baseAng = Math.atan2(rm.dy, rm.dx);
    for (let idx = 0; idx < rm.count && hb < maxH; idx++) {
      const side = idx % 2 === 0 ? 1 : -1;
      const jitter = (((idx * 29 + rm.g.id * 11) % 9) - 4) * 0.04;
      let bx, by, afloat = false;
      if (idx < 2) {
        bx = rm.x + rm.dx * 4.5 + px * side * 3.1;
        by = rm.y + rm.dy * 4.5 + py * side * 3.1;
        afloat = true;
      } else {
        const slot = Math.floor((idx - 2) / 2);
        bx = rm.x - rm.dx * 0.6 + px * side * (7.2 + slot * 5.8);
        by = rm.y - rm.dy * 0.6 + py * side * (7.2 + slot * 5.8);
      }
      const phase = now / 620 + bx * 0.08 + by * 0.06;
      const bob = afloat && !reduce ? Math.sin(phase) * 0.14 * seaSwell : 0;
      const roll = afloat && !reduce ? Math.cos(phase * 0.85) * 0.03 * seaSwell : 0;
      let hullY = wy + (glbBoat ? -0.14 : 0.22) + bob;
      if (!afloat) {
        const sn = snapBoatToShore(bx, by, rm.dx, rm.dy);
        if (!sn) continue;
        bx = sn.x; by = sn.y; hullY = sn.yPos;
      }
      setInst3(V3.hull, hb, bx, hullY + (glbBoat ? 0 : 0.42), by, 0.50, 0.52, 0.54, -(baseAng + jitter), 0, roll);
      V3.hull.setColorAt(hb++, colFishHull);
    }
  }

  // 3. Overseas trading ships (large broad clinker merchant cog + tall warm ochre-cream sail)
  for (const sh of collectOverseasShips(W0, now)) {
    if (hb >= maxH) break;
    const ph = now / 700 + sh.x * 0.04;
    const bob = Math.sin(ph) * 0.55 * seaSwell;
    const pitch = Math.cos(ph * 0.75) * 0.038 * seaSwell;
    const roll = Math.sin(ph * 0.95 + 0.9) * 0.055 * seaSwell;
    const sc = sh.fade;
    setInst3(V3.hull, hb, sh.x, wy + (glbBoat ? -0.45 : 3.0) + bob, sh.y, sc * 1.48, sc * 1.38, sc * 1.52, -sh.a, pitch, roll);
    V3.hull.setColorAt(hb++, colShipHull);
    if (sl < maxS) {
      const billow = 1 + Math.sin(ph * 1.2) * 0.045 * seaSwell;
      setInst3(V3.sail, sl, sh.x, wy + bob + 16.0, sh.y, sc * 1.35, sc * 1.48, sc * 1.48 * billow, -sh.a, pitch * 0.6, roll * 0.8);
      V3.sail.setColorAt(sl++, colShipSail);
    }
  }

  V3.hull.count = hb; V3.hull.visible = hb > 0;
  V3.sail.count = sl; V3.sail.visible = sl > 0;
  if (hb > 0) {
    V3.hull.instanceMatrix.needsUpdate = true;
    if (V3.hull.instanceColor) V3.hull.instanceColor.needsUpdate = true;
  }
  if (sl > 0) {
    V3.sail.instanceMatrix.needsUpdate = true;
    if (V3.sail.instanceColor) V3.sail.instanceColor.needsUpdate = true;
  }
}

/* ---------- 4. 2D Rendering of Fishing Boats, Crew, Unloading & Overseas Trading Ships ---------- */
function drawSeaVessels2D(c, W0, now, px) {
  if (!W0) return;

  // 1. Fishing boats (small open skiffs without sail, 1-2 seated crew inside, wake & catch unload)
  for (const b of collectFishingBoats(W0, now)) {
    c.save();
    c.translate(b.x, b.y);
    c.rotate(b.a);
    // Subtle water wake behind boat while sailing
    if (b.atSea && !b.fishing) {
      c.strokeStyle = C.dark ? 'rgba(190,232,250,.36)' : 'rgba(255,255,255,.55)';
      c.lineWidth = px(1.0);
      c.beginPath(); c.moveTo(-7.5, -1.5); c.lineTo(-14, -4); c.moveTo(-7.5, 1.5); c.lineTo(-14, 4); c.stroke();
    }
    // Small open pointed hull
    c.fillStyle = C.dark ? '#a87d4e' : '#855a30';
    c.beginPath(); c.moveTo(-7.2, -2.5); c.lineTo(5.2, -2.5); c.lineTo(8.5, 0); c.lineTo(5.2, 2.5); c.lineTo(-7.2, 2.5); c.closePath(); c.fill();
    c.strokeStyle = C.dark ? '#4d351a' : '#4a3016'; c.lineWidth = px(0.8); c.stroke();
    // Open interior deck + benches
    c.fillStyle = C.dark ? '#694b2b' : '#a87f52';
    c.fillRect(-5.2, -1.5, 9.2, 3.0);
    // Visible 1-2 crew silhouettes seated inside the boat
    if (b.atSea && b.crew > 0) {
      const col = b.g ? hueC(b.g.hue, 1, 8) : '#e2d8c8';
      const xs = b.crew >= 2 ? [-2.4, 2.2] : [0];
      for (const sx of xs) {
        c.fillStyle = col;
        c.beginPath(); c.arc(sx, 0, px(1.8), 0, 7); c.fill();
        c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = px(0.5); c.stroke();
      }
    }
    // Silvery fish catch unloading at the launch
    if (b.unloading) {
      c.fillStyle = C.dark ? '#c8e4f2' : '#4b809e';
      c.beginPath(); c.arc(-9.5, 0, px(2.0), 0, 7); c.fill();
    }
    c.restore();
  }

  // 2. Overseas trading ships (large merchant cog/knarr with broad striped sail & gold pennant)
  for (const sh of collectOverseasShips(W0, now)) {
    c.save();
    c.translate(sh.x, sh.y);
    c.rotate(sh.a);
    c.globalAlpha *= sh.fade;
    // Large broad merchant hull
    c.fillStyle = C.dark ? '#6b472b' : '#4f331c';
    c.beginPath(); c.moveTo(-18, -7); c.lineTo(13, -7); c.lineTo(22, 0); c.lineTo(13, 7); c.lineTo(-18, 7); c.closePath(); c.fill();
    c.strokeStyle = C.dark ? '#deb366' : '#2b1a0c'; c.lineWidth = px(1.1); c.stroke();
    // Tall broad square sail with warm gold stripe
    c.fillStyle = C.dark ? '#f2d99b' : '#fbf1d4';
    c.fillRect(-4, -14, 8, 28);
    c.fillStyle = C.dark ? '#c85042' : '#b83c30';
    c.fillRect(-4, -3.5, 8, 7);
    c.strokeStyle = 'rgba(40,28,16,.55)'; c.lineWidth = px(0.9);
    c.strokeRect(-4, -14, 8, 28);
    c.restore();
  }
}

/* ---------- 5. Person Card Line for Sea Fishing ---------- */
function seaFishCardTxt(a) {
  if (!a || !hasDailyView() || (!dayWatch && effectiveMode !== 'days')) return '';
  const plan = dailyRoutes.get(a.id);
  if (!plan || plan.kind !== 'seaFish' || !plan.sea) return '';
  const v = plan.sea;
  let txt;
  if (S.minute >= v.sail && S.minute <= v.land) {
    txt = S.minute >= v.fishAt && S.minute <= v.leave ? 'Ловит рыбу в открытом море с лодки' : S.minute < v.fishAt ? 'Выходит в море на рыбацкой лодке' : 'Возвращается на лодке с уловом';
  } else if (S.minute > v.land) {
    txt = 'Выгружает улов и возвращается от берега';
  } else {
    txt = v.launch && v.launch.pier ? 'Идёт к пристани в морской рейс' : 'Идёт к спуску лодок на берегу';
  }
  const pos = (typeof D !== 'undefined' && D.get(a.id)) || v.launch;
  const btn = pos ? ` <button type="button" class="evlink" data-goto="${pos.x.toFixed(1)},${pos.y.toFixed(1)}">на карте</button>` : '';
  return `<p class="rel">${uiIcon('boat', 'card-ico')}${txt}${btn}.</p>`;
}
