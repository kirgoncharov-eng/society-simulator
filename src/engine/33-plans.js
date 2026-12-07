/* ---------- Village plan geometry (Б8б) ---------- */
function planPoint(p, a, r) {
  return { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r };
}

function planAngle(from, to) { return Math.atan2(to.y - from.y, to.x - from.x); }

function planFrontage(p, outward, setback = 14) {
  return { ...planPoint(p, outward, setback), angle: outward + Math.PI / 2,
    entrance: planPoint(p, outward, setback - 5), frontage: p };
}

function localPlanPath(S, g, a, b) {
  if (!lineOnLand(S, a, b)) return false;
  const walls = wallCells(S);
  let last = a;
  const steps = Math.max(1, Math.ceil(dist(a, b) / 5));
  for (let i = 0; i <= steps; i++) {
    const x = a.x + (b.x - a.x) * i / steps, y = a.y + (b.y - a.y) * i / steps;
    const p = { x, y };
    if (S.occ[cellAt(x, y)] || wallBetween(walls, last, p) || g.cemetery && within(x - g.cemetery.x, y - g.cemetery.y, 13)) return false;
    last = p;
  }
  return true;
}

function clippedLane(S, g, start, angle, length) {
  let end = start;
  for (let n = 5; n <= length; n += 5) {
    const p = planPoint(start, angle, n);
    if (!localPlanPath(S, g, end, p) || g.houses.some(h => !h.ruined && distanceToSegment(h, end, p) < 8)) break;
    end = p;
  }
  return end;
}

function shorePlan(S, g, landing) {
  // Derive a shore normal from the nearest sea cell, then survey parallel stations inland.
  const c = cellAt(landing.x, landing.y), ix = c % N, iy = Math.floor(c / N);
  let sea = null, best = 1e9;
  for (let j = Math.max(0, iy - 4); j <= Math.min(N - 1, iy + 4); j++) for (let i = Math.max(0, ix - 4); i <= Math.min(N - 1, ix + 4); i++) {
    const k = j * N + i;
    if (S.ter[k] !== 's') continue;
    const p = cellCenter(k), d = dist(p, landing);
    if (d < best) { best = d; sea = p; }
  }
  const inland = planAngle(sea || landing, sea ? landing : g.home), tangent = inland + Math.PI / 2;
  const row = [];
  for (let k = -8; k <= 8; k++) {
    const station = planPoint(landing, tangent, k * 18);
    let previous = null;
    for (let d = -65; d <= 50; d += 3) {
      const p = planPoint(station, inland, d), t = S.ter[cellAt(p.x, p.y)];
      if (previous === 's' && (t === 'b' || t === 'g' || t === 'r' || t === 'f')) {
        const front = planPoint(p, inland, 8);
        if (siteLand(S, front.x, front.y)) row.push({ ...front, station: k });
        break;
      }
      previous = t;
    }
  }
  const paths = [];
  for (let i = 1; i < row.length; i++) {
    const a = row[i - 1], b = row[i];
    if (b.station === a.station + 1 && dist(a, b) <= 34 && localPlanPath(S, g, a, b)) paths.push({ kind: 'shore', width: 4, points: [a, b] });
  }
  return { row, paths, inland };
}

function villageLayout(S, g) {
  if (townable(g)) return townLayout(S, g); // Ж4: the elder's streets and lots
  const plan = planOf(S, g), type = g.planType || 'street', since = g.planSince || 0;
  const previous = g.geometry;
  const priorLane = previous?.type === type && previous.since === since && previous.phase;
  const phase = type === 'street' && (priorLane || g.houses.length >= 8 || g.members.length >= 28) ? 1 : 0;
  const landing = type === 'shore' ? g.landing || beachNear(S, g.home.x, g.home.y, 170) : null;
  if (previous?.type === type && previous.since === since && previous.phase === phase &&
      previous.landing?.x === landing?.x && previous.landing?.y === landing?.y) return previous;

  const angle = Math.atan2(plan.uy, plan.ux);
  const well = type === 'cluster' && g.well && dist(g.home, g.well) <= 28 ? g.well : g.home;
  const center = { x: well.x, y: well.y };
  const layout = { type, since, phase, center, angle, landing, paths: [], common: null, row: [] };
  if (type === 'street') {
    const { a, b, width } = plan.street;
    layout.paths.push({ kind: 'street', points: [a, b], width });
    if (phase) {
      const perpendicular = angle + Math.PI / 2;
      const ends = [clippedLane(S, g, center, perpendicular + Math.PI, 85), clippedLane(S, g, center, perpendicular, 85)];
      if (dist(...ends) >= 25) layout.paths.push({ kind: 'lane', points: ends, width: 4 });
    }
  } else if (type === 'shore' && landing) {
    Object.assign(layout, shorePlan(S, g, landing));
  } else if (type === 'ring') {
    layout.common = { ...center, radius: 23, kind: 'pen' };
    for (const a of [angle, angle + Math.PI]) {
      const end = clippedLane(S, g, center, a, 60);
      if (dist(center, end) < 42) continue;
      layout.paths.push({ kind: 'exit', points: [center, end], width: 5 });
    }
  } else if (type === 'cluster') {
    layout.common = { ...center, radius: 13, kind: 'green' };
    for (let i = 0; i < 4; i++) {
      const a = angle + Math.PI * i / 2;
      const bend = clippedLane(S, g, center, a, 26);
      if (dist(bend, center) < 15) continue;
      const turn = (hash01(g.id * 41 + i) - 0.5) * 0.75;
      const end = clippedLane(S, g, bend, a + turn, 35);
      layout.paths.push({ kind: 'lane', points: [center, bend, end], width: 4 });
    }
  }
  return g.geometry = layout;
}

function nearPlanPath(layout, p, width) {
  for (const path of layout.paths) for (let i = 1; i < path.points.length; i++) {
    if (distanceToSegment(p, path.points[i - 1], path.points[i]) < width + path.width / 2) return true;
  }
  return false;
}

function radialPlots(g, layout) {
  const { type, center, angle } = layout, plots = [];
  const tiers = type === 'ring' ? [[44, 15], [51, 15], [70, 19]]
    : type === 'cluster' ? [[27, 8], [48, 14], [67, 18]] : [[37, 6], [66, 9], [96, 12], [128, 14]];
  for (let tier = 0; tier < tiers.length; tier++) {
    const [radius, count] = tiers[tier];
    for (let i = 0; i < count; i++) {
      const seed = g.id * 131 + tier * 47 + i;
      const bend = type === 'ring' ? 0 : (hash01(seed) - 0.5) * 0.35;
      const a = angle + 2 * Math.PI * (i + 0.45 * (tier % 2)) / count + bend;
      const r = radius + (type === 'ring' ? 0 : (hash01(seed + 592) - 0.5) * 9);
      if (type === 'ring' && layout.paths.some(path => Math.cos(a - planAngle(center, path.points[1])) > 0.967)) continue;
      const setback = type === 'ring' || type === 'cluster' ? 11 : 9;
      plots.push(planFrontage(planPoint(center, a, r - setback), a, setback));
    }
  }
  return plots;
}

function plotCandidates(S, g) {
  if (!g?.home) return [];
  if (townable(g)) return townCandidates(S, g).filter(p => localPlanPath(S, g, p.entrance, p.frontage)); // Ж4
  const layout = villageLayout(S, g), sites = [];
  if (layout.type === 'street') {
    for (let i = 0; i < 32; i++) { const site = plotPos(g, i); if (site) sites.push(site); }
    const lane = layout.paths.find(p => p.kind === 'lane');
    if (lane) {
      const [a, b] = lane.points, axis = planAngle(a, b);
      for (let d = 10; d < dist(a, b) - 5; d += 18) {
        const front = planPoint(a, axis, d);
        for (const side of [-1, 1]) sites.push(planFrontage(front, axis + side * Math.PI / 2, 13));
      }
    }
  } else if (layout.type === 'shore') {
    for (const front of layout.row) sites.push(planFrontage(front, layout.inland, 14));
  } else {
    sites.push(...radialPlots(g, layout));
  }
  const live = layout.type === 'hamlets' ? livingHouses(g) : [], taken = fpTakenCached(S), [hw, hd] = BUILD_KINDS.house.fp;
  return sites.filter(p => {
    if (!fpClear(S, [fpRect(p.x, p.y, hw, hd, p.angle ?? 0, FP_GAP)], { taken })) return false; // Ф4: a cottage's contour fits
    if (layout.common && dist(layout.common, p) < layout.common.radius + 7) return false;
    if (live.some(h => dist(h, p) < 22)) return false;
    return plotOk(S, g, p) && !houseForestBlocked(S, g, p) && localPlanPath(S, g, p.entrance, p.frontage);
  });
}

function planGeometry(S, g) {
  const geo = g?.town && g.town.o.x === g.home?.x && g.town.o.y === g.home?.y ? (g.geometry?.town === g.town.v && g.geometry.type === (g.planType || 'street') ? g.geometry : townGeometry(g)) : g?.geometry; // Ж4
  if (!geo) return null;
  const { type, since, common, row, paths } = geo;
  const approaches = [];
  for (const h of livingHouses(g)) {
    if (!h.entrance || !h.frontage) continue;
    const points = localPlanPath(S, g, h.frontage, h.entrance) ? [h.frontage, h.entrance] : [];
    if (h.plotPlan === 'hamlets' && points.length && localPlanPath(S, g, g.home, h.frontage)) {
      points.unshift(g.home);
    }
    if (points.length) approaches.push({ kind: 'yard', width: 2, house: h.id, points });
  }
  return { type, since, common, row, paths: paths.concat(approaches) };
}

function fieldPlan(g, layout, p) {
  const { type, angle, center } = layout;
  const d = dist(p, center);
  if (type === 'hamlets') {
    let yard = null, near = Infinity;
    for (const h of g.houses) {
      if (h.ruined) continue;
      const distance = dist(h, p);
      if (distance < near) { near = distance; yard = h; }
    }
    if (yard && (near < 21 || near > 85) || !yard && d < 45) return null;
    return { angle: planAngle(yard || center, p), yard: yard?.id, fit: yard ? Math.max(0, 0.65 - Math.abs(near - 36) / 80) : 0 };
  }
  if (type === 'street') {
    const x = p.x - center.x, y = p.y - center.y;
    const along = x * Math.cos(angle) + y * Math.sin(angle), side = y * Math.cos(angle) - x * Math.sin(angle);
    if (d < 48 || Math.abs(side) < 29 && Math.abs(along) < 122) return null;
    return { angle: Math.abs(along) < 122 ? angle + Math.PI / 2 : angle, fit: 0 };
  }
  if (type === 'shore' && layout.row.length) {
    const a = layout.inland, nearest = layout.row.reduce((best, q) => dist(q, p) < dist(best, p) ? q : best);
    const inland = (p.x - nearest.x) * Math.cos(a) + (p.y - nearest.y) * Math.sin(a);
    return inland < 31 ? null : { angle: a, fit: 0 };
  }
  const edge = type === 'ring' ? 61 : 48;
  return d < edge ? null : { angle: planAngle(center, p), fit: 0 };
}
