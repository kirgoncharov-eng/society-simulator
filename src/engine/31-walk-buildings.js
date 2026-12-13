/* A house has a door. Standing buildings take up ground even inside a passable tile. */
const WALK_MARGIN = 0.4;
const WALK_OPEN_BUILDINGS = new Set(['bridge', 'palisade', 'pier', 'rampart', 'cemetery', 'thing']);

function walkingBuildings(S) {
  if (S._walkingBuildings) return S._walkingBuildings;
  const cells = new Map();
  const add = (r, door) => {
    const obstacle = { r, door };
    for (const c of fpCells(r)) (cells.get(c) || cells.set(c, []).get(c)).push(obstacle);
  };
  for (const g of S.groups) {
    if (!g.home || g.dead) continue;
    for (const h of g.houses) {
      if (h.ruined) continue;
      const [body, ...out] = houseContours(h);
      add(body, h.entrance);
      for (const shed of out) add(shed);
    }
    for (const b of g.builds) {
      if (b.state === 'ruin' || WALK_OPEN_BUILDINGS.has(b.kind)) continue;
      for (const r of buildContours(b)) add(r, b.entrance);
    }
  }
  return S._walkingBuildings = cells;
}

function crossesBuilding(a, b, r) {
  if (Math.max(a.x, b.x) <= r.minX || Math.min(a.x, b.x) >= r.maxX ||
      Math.max(a.y, b.y) <= r.minY || Math.min(a.y, b.y) >= r.maxY) return false;
  const x = a.x - r.x, y = a.y - r.y, dx = b.x - a.x, dy = b.y - a.y;
  const u = x * r.u0 + y * r.u1, v = y * r.u0 - x * r.u1;
  const du = dx * r.u0 + dy * r.u1, dv = dy * r.u0 - dx * r.u1;
  let lo = 0, hi = 1;
  if (du) {
    const t0 = (-r.w - u) / du, t1 = (r.w - u) / du;
    lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1));
  } else if (Math.abs(u) >= r.w) return false;
  if (dv) {
    const t0 = (-r.d - v) / dv, t1 = (r.d - v) / dv;
    lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1));
  } else if (Math.abs(v) >= r.d) return false;
  return hi - lo > 1e-8;
}

function walkBlocker(cells, a, b = a) {
  if (!cells.size) return null;
  const hit = c => cells.get(c)?.find(o => crossesBuilding(a, b, o.r));
  const from = cellAt(a.x, a.y);
  if (from === cellAt(b.x, b.y)) return hit(from) || null;
  let obstacle = null;
  visitLine(a, b, CS, N, c => {
    obstacle = hit(c);
    return !obstacle;
  });
  return obstacle || null;
}

function walkDryPoint(S, p) {
  if (p.x < 0 || p.y < 0 || p.x >= N * CS || p.y >= N * CS) return false;
  const c = cellAt(p.x, p.y);
  return S.ter[c] !== 'w' && !!navigationCosts(S)[c];
}

const byBuilding = (r, u, v) => ({ x: r.x + u * r.u0 - v * r.u1, y: r.y + u * r.u1 + v * r.u0 });

// The door, or the nearest outside face for a legacy house or a workplace without a recorded door.
function walkPoint(S, cells, p) {
  const obstacle = walkBlocker(cells, p);
  if (!obstacle) return p;
  const { r, door } = obstacle;
  const clear = q => walkDryPoint(S, q) && !walkBlocker(cells, q);
  if (door && clear(door)) return door;
  const x = p.x - r.x, y = p.y - r.y;
  const u = x * r.u0 + y * r.u1, v = y * r.u0 - x * r.u1;
  const w = r.w + WALK_MARGIN, d = r.d + WALK_MARGIN;
  const points = [[-w, v], [w, v], [u, -d], [u, d], [-w, -d], [-w, d], [w, -d], [w, d]];
  let best = null, distance = Infinity;
  for (const [cu, cv] of points) {
    const off = (u - cu) ** 2 + (v - cv) ** 2;
    if (off >= distance) continue;
    const q = byBuilding(r, cu, cv);
    if (clear(q)) { best = q; distance = off; }
  }
  return best;
}

// Search around the corners near the blocked segment, adding adjacent buildings if they block the way out.
function walkAroundBuilding(S, cells, start, end, obstacle) {
  const points = [start, end], known = new Set();
  const costs = navigationCosts(S), walls = wallCells(S);
  const add = o => {
    known.add(o);
    const r = o.r, w = r.w + WALK_MARGIN, d = r.d + WALK_MARGIN;
    for (const [u, v] of [[-w, -d], [-w, d], [w, -d], [w, d]]) {
      const p = byBuilding(r, u, v);
      if (walkDryPoint(S, p) && !walkBlocker(cells, p)) points.push(p);
    }
  };
  let nearby = new Set([obstacle]);
  while (nearby.size) {
    for (const o of nearby) add(o);
    nearby = new Set();
    const distance = points.map(() => Infinity), previous = points.map(() => -1), settled = new Set();
    distance[0] = 0;
    for (;;) {
      let best = -1;
      for (let i = 0; i < points.length; i++)
        if (Number.isFinite(distance[i]) && !settled.has(i) && (best < 0 || distance[i] < distance[best])) best = i;
      if (best < 0) break;
      if (best === 1) {
        const route = [];
        for (let i = 1; i > 0; i = previous[i]) route.push(points[i]);
        return route.reverse();
      }
      settled.add(best);
      const a = points[best];
      for (let i = 1; i < points.length; i++) {
        if (settled.has(i)) continue;
        const b = points[i], length = distance[best] + dist(a, b);
        if (length >= distance[i]) continue;
        const o = walkBlocker(cells, a, b);
        if (o) {
          if (!known.has(o)) nearby.add(o);
          continue;
        }
        if (!Number.isFinite(walkingChord(S, a, b, costs, walls))) continue;
        distance[i] = length; previous[i] = best;
      }
    }
  }
  return null;
}

function walkPastBuildings(S, cells, points) {
  const route = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const a = route[route.length - 1], b = points[i];
    if (i < points.length - 1 && walkBlocker(cells, b)) continue;
    const obstacle = walkBlocker(cells, a, b);
    if (obstacle) {
      const around = walkAroundBuilding(S, cells, a, b, obstacle);
      if (!around) return null;
      route.push(...around);
    } else {
      if (a !== points[i - 1] && !Number.isFinite(walkingChord(S, a, b, navigationCosts(S), wallCells(S)))) return null;
      route.push(b);
    }
  }
  return route;
}
