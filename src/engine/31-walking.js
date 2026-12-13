/* Land routing. The coarse search supplies a corridor. Chords are checked against
   every crossed tile and costed before they replace a section of that corridor. */
function visitLine(a, b, size, row, visit) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const stepX = Math.sign(dx), stepY = Math.sign(dy);
  let x = Math.floor(a.x / size), y = Math.floor(a.y / size);
  const jumpX = dx ? size / Math.abs(dx) : Infinity, jumpY = dy ? size / Math.abs(dy) : Infinity;
  let tx = dx ? ((x + (dx > 0 ? 1 : 0)) * size - a.x) / dx : Infinity;
  let ty = dy ? ((y + (dy > 0 ? 1 : 0)) * size - a.y) / dy : Infinity;
  let at = 0;
  for (;;) {
    const next = Math.min(1, tx, ty), c = y * row + x;
    if (next > at && visit(c, at, next, false) === false) return false;
    if (next >= 1) return true;
    if (Math.abs(tx - ty) < 1e-10) {
      if (visit(c + stepX, next, next, true) === false || visit(c + stepY * row, next, next, true) === false) return false;
      x += stepX; y += stepY; tx += jumpX; ty += jumpY;
    } else if (tx < ty) {
      x += stepX; tx += jumpX;
    } else {
      y += stepY; ty += jumpY;
    }
    at = next;
  }
}

function streamNodes(S) {
  if (S._streamNodes?.key === S.navV) return S._streamNodes;
  const bridge = [], ford = [];
  for (const plan of S.bridgePlans || []) {
    if (plan.state === 'ruin' || !plan.approaches || !plan.cells.every(c => S.bridge[c])) continue;
    for (const c of plan.cells) bridge[c] = plan.approaches;
  }
  for (const key in S.ford) {
    const c = +key, y = cellCenter(c).y;
    ford[c] = y;
  }
  return S._streamNodes = { key: S.navV, bridge, ford };
}

function dryWallLine(walls, a, b) {
  return !walls.length || visitLine(a, b, CS, N, c => !walls[c]?.some(({ a: u, b: v }) =>
    lineCrossing(a, b, u, v) !== null || lineCrossing(b, a, u, v) !== null));
}

function walkingChord(S, a, b, costs, walls, styled = false) {
  const dx = b.x - a.x, dy = b.y - a.y, length = moveDistance(dx, dy);
  if (!length) return 0;
  const guides = S.trailGuides, relief = S.relief;
  const ux = dx / length, uy = dy / length;
  const wet = streamNodes(S);
  let sum = 0, wetCell = null;
  const ok = visitLine(a, b, CS, N, (c, from, to, corner) => {
    if (!costs[c]) return false;
    if (walls[c]?.some(({ a: u, b: v }) => lineCrossing(a, b, u, v) !== null || lineCrossing(b, a, u, v) !== null)) return false;
    if (corner) return true;
    let cost = costs[c];
    if (S.ter[c] === 'w') {
      const bridge = wet.bridge[c], ford = wet.ford[c];
      if (wetCell !== null && wetCell !== c && !S.frozen && (c / N | 0) !== (wetCell / N | 0)) return false;
      const low = a.y + dy * from, high = a.y + dy * to;
      if (bridge) {
        if (Math.max(Math.abs(low - bridge[0].y), Math.abs(high - bridge[0].y)) > 4.5) return false;
      } else if (ford != null && !S.frozen && Math.max(Math.abs(low - ford), Math.abs(high - ford)) > 6.5) return false;
      wetCell = c;
    } else {
      wetCell = null;
      if (relief) {
        const gx = (relief[c + 1] - relief[c - 1]) || 0, gy = (relief[c + N] - relief[c - N]) || 0;
        const grade = (gx * ux + gy * uy) / 90;
        cost += grade * grade;
      }
      const guide = guides[c];
      if (styled && guide) {
        const middle = (from + to) / 2;
        const offX = a.x + dx * middle - guide[0], offY = a.y + dy * middle - guide[1];
        const off = Math.sqrt(offX * offX + offY * offY) / 13;
        cost += cost * guide[2] * Math.min(1, off);
      }
    }
    sum += cost * (to - from);
    return true;
  });
  return ok ? length * sum : Infinity;
}

function bestGate(S, a, b, costs, walls) {
  let best = null, cost = Infinity;
  const gates = gateNodes(S);
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  for (const gate of gates) {
    if (!within(gate.x - mx, gate.y - my, 48)) continue;
    const through = walkingChord(S, a, gate, costs, walls) + walkingChord(S, gate, b, costs, walls);
    if (through < cost) { best = gate; cost = through; }
  }
  return best;
}

function gateNodes(S) {
  if (S._gateNodes && S._gateVersion === S.wallV) return S._gateNodes;
  S._gateVersion = S.wallV;
  return S._gateNodes = S.groups.flatMap(g => (g.fortifications || []).flatMap(f => f.gates || []));
}

function quickWalk(S, start, end, c0, c1, costs, walls) {
  if (c0 === c1 && S.ter[c0] !== 'w' && !walls[c0]) return true;
  if (Math.abs(start.x - end.x) > 38 || Math.abs(start.y - end.y) > 38) return false;
  const guides = S.trailGuides;
  return visitLine(start, end, CS, N, c => costs[c] && !walls[c] && !guides[c] && S.ter[c] !== 'w' && S.ter[c] !== 'h');
}

// A corridor's centre and guide points recur in many journeys. Cache
// their chord costs from the same version of the terrain, walls and trails.
function corridorChords(S) {
  let cache = S._corridorChords;
  if (!cache || cache.nav !== S.navV || cache.wall !== S.wallV) {
    cache = S._corridorChords = { nav: S.navV, wall: S.wallV, costs: new Map() };
  }
  return cache.costs;
}

function walkPoints(S, start, end, buildings = walkingBuildings(S)) {
  if (!buildings.size) return terrainWalk(S, start, end);
  start = walkPoint(S, buildings, start); end = walkPoint(S, buildings, end);
  if (!start || !end) return null;
  const from = townAtPoint(S, start), to = townAtPoint(S, end);
  if (from || to) {
    const street = townWalk(S, start, end, from, to);
    const route = street && walkPastBuildings(S, buildings, street);
    if (route) return route;
  }
  const points = walkGrid(S, start, end);
  return points && walkPastBuildings(S, buildings, points);
}
function terrainWalk(S, start, end) {
  const from = townAtPoint(S, start), to = townAtPoint(S, end);
  if (from || to) { const r = townWalk(S, start, end, from, to); if (r) return r; } // Ж4: by the streets of the village
  return walkGrid(S, start, end);
}
function walkGrid(S, start, end) {
  const c0 = cellAt(start.x, start.y), c1 = cellAt(end.x, end.y);
  const costs = navigationCosts(S), walls = wallCells(S);
  if (!costs[c0] || !costs[c1]) return null;
  if (quickWalk(S, start, end, c0, c1, costs, walls)) return [start, end];
  const cells = getPath(S, c0, c1);
  if (!cells) return null;

  const raw = [start], codes = [-1], cache = corridorChords(S);
  const add = (point, code = -1) => { raw.push(point); codes.push(code); };
  const costOf = (from, to, a, b, styled = false) => {
    if (a < 0 || b < 0) return walkingChord(S, from, to, costs, walls, styled);
    const key = (a * N * N * 2 + b) * 2 + Number(styled);
    let cost = cache.get(key);
    if (cost !== undefined) return cost;
    cost = walkingChord(S, from, to, costs, walls, styled);
    if (cache.size >= 16384) cache.clear();
    cache.set(key, cost);
    return cost;
  };
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i], guide = S.trailGuides[c], wet = S.ter[c] === 'w';
    if ((i === 0 || i === cells.length - 1) && !guide && !wet) continue;
    const center = cellCenter(c), guided = !!guide && !wet;
    const p = guided ? { x: guide[0], y: guide[1] } : center;
    const last = raw[raw.length - 1], lastCode = codes[codes.length - 1];
    const midCode = c * 2, pointCode = midCode + Number(guided);
    if (!Number.isFinite(costOf(last, p, lastCode, pointCode))) {
      if (!guided || !Number.isFinite(costOf(last, center, lastCode, midCode))) {
        const previousCell = cells[i - 1], previous = i > 0 ? cellCenter(previousCell) : null;
        if (previous && Number.isFinite(costOf(last, previous, lastCode, previousCell * 2)) &&
            Number.isFinite(costOf(previous, center, previousCell * 2, midCode))) add(previous, previousCell * 2);
        else {
          const gate = bestGate(S, last, center, costs, walls);
          if (!gate) return centreRoute(S, start, end, cells, costs, walls);
          add(gate);
        }
      }
      add(center, midCode);
    } else add(p, pointCode);
  }
  const last = raw[raw.length - 1];
  if (!Number.isFinite(walkingChord(S, last, end, costs, walls))) {
    const center = cellCenter(c1);
    if (Number.isFinite(costOf(last, center, codes[codes.length - 1], c1 * 2)) &&
        Number.isFinite(walkingChord(S, center, end, costs, walls))) add(center, c1 * 2);
    else {
      const gate = bestGate(S, last, end, costs, walls);
      if (!gate) return centreRoute(S, start, end, cells, costs, walls);
      add(gate);
    }
  }
  add(end);
  if (raw.length === 2) return raw;
  const cumulative = [0];
  for (let i = 1; i < raw.length; i++) {
    cumulative.push(cumulative[i - 1] + costOf(raw[i - 1], raw[i], codes[i - 1], codes[i], true));
  }
  const points = [start];
  for (let i = 0; i < raw.length - 1;) {
    let next = i + 1;
    for (let j = Math.min(i + 8, raw.length - 1); j > i + 1; j--) {
      const cut = costOf(raw[i], raw[j], codes[i], codes[j], true);
      if (cut <= (cumulative[j] - cumulative[i]) * 1.025) { next = j; break; }
    }
    points.push(raw[next]);
    i = next;
  }
  return points;
}


// A trail's guide point can lie on the far side of a wall's end from the next step: the smoothed line then finds no way
// on, though the grid path goes round the end. Such a walk keeps to the centres of the path's cells, as the grid did (Ф4).
// Ф7: where two cell centres are parted by a wall the grid let through at a gate, the walk goes by that gate.
function centreRoute(S, start, end, cells, costs, walls) {
  const points = [start, ...cells.map(cellCenter), end], out = [start];
  for (let i = 1; i < points.length; i++) {
    const a = out[out.length - 1], b = points[i];
    if (!Number.isFinite(walkingChord(S, a, b, costs, walls))) {
      const gate = bestGate(S, a, b, costs, walls);
      if (!gate) return null;
      out.push(gate);
    }
    out.push(b);
  }
  return out;
}

// Permanent building access uses the same routing with fords closed.
// This copy owns its navigation caches; checking it leaves the world alone.
// With `wall` ({ g, segments }) the copy has one more wall of village g: what a new wall would cut off.
function dryApproaches(S, wall = null) {
  const land = Object.fromEntries(Object.entries(S).filter(([key]) => !key.startsWith('_')));
  // walls not standing yet (a chosen line, a neighbour's palisade still building): one, or a list
  const extra = wall ? [].concat(wall).filter(w => w.segments?.length) : [];
  if (extra.length) land.groups = S.groups.map(o => !extra.some(w => w.g === o) ? o :
    Object.create(o, { fortifications: { value: (o.fortifications || []).concat(extra.filter(w => w.g === o).map(w => ({ segments: w.segments }))) } }));
  land.riverPassage = 'flood';
  land.frozen = false;
  const dry = c => !!land.ter[c] && land.ter[c] !== 's' && (land.ter[c] !== 'w' || !!land.bridge[c]);
  return (start, end) => {
    if (!dry(cellAt(start.x, start.y)) || !dry(cellAt(end.x, end.y))) return false;
    const points = terrainWalk(land, start, end);
    return !!points && points.slice(1).every((point, i) => visitLine(points[i], point, CS, N, dry));
  };
}

// Placements in a day's construction search share a dry copy and its path caches.
const siteApproaches = new WeakMap();
// does the ordinary walk from a to b wade a river (a ford or the ice): a field there costs a crossing every working day
function fordOnWay(S, a, b) {
  if (!S.river) return false;
  const points = terrainWalk(S, a, b); if (!points) return false;
  let wet = false;
  for (let i = 1; i < points.length && !wet; i++) visitLine(points[i - 1], points[i], CS, N, (c, at, end, corner) => {
    if (!corner && S.ter[c] === 'w' && !S.bridge[c]) wet = true;
  });
  return wet;
}
function siteApproach(S) {
  const prior = siteApproaches.get(S);
  if (prior?.tick === S.tick && prior.nav === S.navV && prior.wall === S.wallV) return prior.dry;
  const dry = dryApproaches(S);
  siteApproaches.set(S, { tick: S.tick, nav: S.navV, wall: S.wallV, dry });
  return dry;
}
