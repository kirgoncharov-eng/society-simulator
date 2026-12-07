/* Active-walker traces. Length, width and location are in world coordinates.
   Ground is authoritative; the graph and legacy tiles are monthly views. */
const TRAIL_STEP = CS / 5, TRAIL_N = N * 5, TRAIL_SIZE = TRAIL_N ** 2;
const PATH_WEAR = 105, TRACK_WEAR = 320, ROAD_WEAR = 790, OLD_TRACE = 110, MAX_WEAR = 1900;
const TRAIL_PURPOSE = ['other', 'field', 'wood', 'neighbor', 'holy', 'landing', 'water', 'stone', 'building', 'pasture', 'foraging', 'guard'];

function trailsInit(S) {
  S.trailGround = {
    wear: new Uint16Array(TRAIL_SIZE), cut: new Uint16Array(TRAIL_SIZE),
    first: new Uint32Array(TRAIL_SIZE), last: new Uint32Array(TRAIL_SIZE),
    use: new Uint32Array(TRAIL_SIZE), support: new Uint16Array(TRAIL_SIZE),
    transit: new Uint32Array(TRAIL_SIZE), transitSupport: new Uint16Array(TRAIL_SIZE),
    line: new Uint32Array(TRAIL_SIZE)
  };
  S._trailActive = [];
  S.trails = [];
  S.trailV = 0;
  S.nextTrailId = 1;
  S.trailGuides = new Array(N * N).fill(null);
}

function packTrailGround(ground) {
  const { wear, cut, first, last, use, support, transit, transitSupport, line } = ground, packed = [];
  for (let i = 0; i < wear.length; i++) {
    if (wear[i] || cut[i] || line[i]) packed.push(i, wear[i], cut[i], first[i], last[i], use[i], support[i], transit[i], transitSupport[i], line[i]);
  }
  return packed;
}

function unpackTrailGround(packed, S) {
  const temp = {};
  trailsInit(temp);
  const g = temp.trailGround;
  S._trailActive = [];
  for (let i = 0; i < packed.length; i += 10) {
    const p = packed[i];
    if (packed[i + 1] || packed[i + 2]) S._trailActive.push(p);
    g.wear[p] = packed[i + 1]; g.cut[p] = packed[i + 2]; g.first[p] = packed[i + 3]; g.last[p] = packed[i + 4];
    g.use[p] = packed[i + 5]; g.support[p] = packed[i + 6];
    g.transit[p] = packed[i + 7]; g.transitSupport[p] = packed[i + 8]; g.line[p] = packed[i + 9];
  }
  return g;
}

const fineTile = Uint16Array.from({ length: TRAIL_SIZE }, (_, p) =>
  ((p / TRAIL_N | 0) / 5 | 0) * N + ((p % TRAIL_N) / 5 | 0));


function trailPurpose(a, trip) {
  if (trip === 'pilgrim' || a.job === 'pray') return 4;
  if (trip === 'caravan' || trip === 'war' || trip === 'relocation') return 3;
  if (a.haul || a.job === 'build') return 8;
  switch (a.job) {
    case 'farm': return 1;
    case 'wood': return 2;
    case 'fish': return 5;
    case 'water': return 6;
    case 'stone': return 7;
    case 'herd': case 'hay': return 9;
    case 'gather': return 10;
    case 'guard': return 11;
    default: return 0;
  }
}

function measureWalk(S, points) {
  const distances = [0], crossings = [], backCrossings = [];
  let length = 0, wet = false;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], size = moveDistance(b.x - a.x, b.y - a.y);
    if (S.river && size) visitLine(a, b, CS, N, (c, at, end, corner) => {
      if (corner) return;
      const current = S.ter[c] === 'w' && !S.bridge[c];
      if (current !== wet) {
        (current ? crossings : backCrossings).push(length + at * size);
        wet = current;
      }
    });
    length += size;
    distances.push(length);
  }
  if (wet) backCrossings.push(length);
  backCrossings.reverse();
  for (let i = 0; i < backCrossings.length; i++) backCrossings[i] = length - backCrossings[i];
  return { points, distances, length, crossings, backCrossings };
}

function walkFootprint(S, route) {
  if (route._footprint) return route._footprint;
  const { points, distances } = route, pixels = [], starts = [], ends = [], steps = [];
  for (let i = 1; i < points.length; i++) {
    const length = distances[i - 1], size = distances[i] - length;
    if (!size) continue;
    visitLine(points[i - 1], points[i], TRAIL_STEP, TRAIL_N, (p, at, end, corner) => {
      if (corner) return;
      if (S.river) {
        const c = fineTile[p];
        if (S.ter[c] === 'w' && !S.ford[c] && !S.bridge[c]) return;
      }
      const previous = pixels.length - 1;
      if (pixels[previous] === p) ends[previous] = length + end * size;
      else { pixels.push(p); starts.push(length + at * size); ends.push(length + end * size); }
    });
  }
  for (let i = 0; i < pixels.length; i++) steps.push(Math.max(1, Math.round((ends[i] - starts[i]) / 2)));
  return route._footprint = { pixels, starts, ends, steps };
}

function leaveTracks(S, a, route, length, reverse, effort, purpose, passes = 1) {
  const { pixels, starts, ends, steps } = walkFootprint(S, route);
  const { wear, last, cut, first, use, support, transit: transitUse, transitSupport } = S.trailGround;
  const tick = S.tick, active = S._trailActive;
  const lo = reverse ? route.length - length : 0, hi = reverse ? route.length : length;
  const full = length >= route.length;
  const survey = (tick + a.id) % 7 === 0, key = (a.group || 0) * 16 + purpose + 1;
  const transit = purpose === 3 || purpose === 4 && a.pilgrim;
  for (let i = reverse ? pixels.length - 1 : 0; i >= 0 && i < pixels.length; i += reverse ? -1 : 1) {
    if (!full && (starts[i] >= hi || ends[i] <= lo)) break;
    const p = pixels[i];
    // A corner carries less wear than the traversed width of a pixel.
    const amount = full ? steps[i] * effort : Math.max(1, Math.round((Math.min(hi, ends[i]) - Math.max(lo, starts[i])) * effort / 2));
    if (!wear[p] && !cut[p]) active.push(p);
    wear[p] = Math.min(MAX_WEAR, wear[p] + amount * passes);
    if (!first[p]) first[p] = tick;
    last[p] = tick;
    if (transit) {
      const votes = transitSupport[p];
      if (!votes || transitUse[p] === key) {
        transitUse[p] = key;
        transitSupport[p] = Math.min(2000, votes + 12);
      } else transitSupport[p] = Math.max(0, votes - 12);
    }
    if (!survey) continue;
    if (use[p] === key) support[p] = Math.min(2000, support[p] + passes);
    else if (support[p]) support[p]--;
    else { use[p] = key; support[p] = 1; }
  }
}

function trailGuides(S) {
  const guides = new Array(N * N).fill(null), { wear } = S.trailGround;
  const rank = new Uint16Array(N * N);
  const add = (x, y, favor, score) => {
    const c = cellAt(x, y);
    if (rank[c] >= score || S.ter[c] === 'w' || S.ter[c] === 's') return;
    rank[c] = score;
    guides[c] = [x, y, favor];
  };
  for (const g of S.groups) {
    if (g.landing) add(g.landing.x, g.landing.y, 0.14, 1);
    const layout = g.geometry;
    if (!layout) continue;
    if (layout.common) add(layout.common.x, layout.common.y, 0.2, 2);
    for (const path of layout.paths) for (let i = 1; i < path.points.length; i++) {
      const a = path.points[i - 1], b = path.points[i], steps = Math.max(1, Math.ceil(dist(a, b) / 8));
      // Ж4: inside a village laid out by plan the street leads, not the ground worn across the yards
      for (let j = 0; j <= steps; j++) add(a.x + (b.x - a.x) * j / steps, a.y + (b.y - a.y) * j / steps, layout.town ? 0.45 : 0.18, layout.town ? 4000 : 2);
    }
  }
  for (const p of S._trailActive) {
    const w = wear[p];
    const favor = w >= ROAD_WEAR ? 0.48 : w >= TRACK_WEAR ? 0.35 : w >= PATH_WEAR ? 0.24 : 0;
    if (!favor) continue;
    const { x, y } = trailPoint(p);
    add(x, y, favor, w);
  }
  if (guides.some((g, c) => g?.[0] !== S.trailGuides[c]?.[0] || g?.[1] !== S.trailGuides[c]?.[1] || g?.[2] !== S.trailGuides[c]?.[2])) {
    S.trailGuides = guides;
    S.navV++;
  }
}

function trailView(S) { return { version: S.trailV, trails: S.trails }; }

const TRAIL_DIRECTIONS = [-TRAIL_N, 1 - TRAIL_N, 1, 1 + TRAIL_N, TRAIL_N, TRAIL_N - 1, -1, -TRAIL_N - 1];
const trailPoint = p => ({ x: (p % TRAIL_N + 0.5) * TRAIL_STEP, y: ((p / TRAIL_N | 0) + 0.5) * TRAIL_STEP });

function trailNeighbors(ink, p, pruneCorners) {
  const bits = ink[p - TRAIL_N] | (ink[p + 1 - TRAIL_N] << 1) | (ink[p + 1] << 2) |
    (ink[p + 1 + TRAIL_N] << 3) | (ink[p + TRAIL_N] << 4) | (ink[p - 1 + TRAIL_N] << 5) |
    (ink[p - 1] << 6) | (ink[p - 1 - TRAIL_N] << 7);
  return bits;
}
const TRAIL_CORNERS = Uint8Array.from({ length: 256 }, (_, mask) => {
  for (let d = 1; d < 8; d += 2) {
    if ((mask & (1 << (d - 1))) || (mask & (1 << ((d + 1) % 8)))) mask &= ~(1 << d);
  }
  return mask;
});
const TRAIL_DEGREE = Uint8Array.from({ length: 256 }, (_, n) => n.toString(2).replace(/0/g, '').length);

// Parallel deletion keeps junctions and connections between limbs of the same trail.
const TRAIL_THIN = [0, 1].map(pass => Uint8Array.from(TRAIL_DEGREE, (count, neighbors) => {
  if (count < 2 || count > 6 || TRAIL_DEGREE[neighbors & ~((neighbors << 1) | (neighbors >> 7))] !== 1) return 0;
  const a = pass ? 0b01000101 : 0b00010101, b = pass ? 0b01010001 : 0b01010100;
  return (neighbors & a) !== a && (neighbors & b) !== b ? 1 : 0;
}));
function trailSkeleton(ink, drawn) {
  const erase = [];
  let changed;
  do {
    changed = false;
    for (let pass = 0; pass < 2; pass++) {
      erase.length = 0;
      for (const p of drawn) {
        if (ink[p] && TRAIL_THIN[pass][trailNeighbors(ink, p)]) erase.push(p);
      }
      for (const p of erase) ink[p] = 0;
      changed ||= erase.length > 0;
    }
  } while (changed);
}

function traceTrails(S, ink, drawn) {
  trailSkeleton(ink, drawn);
  const adjacency = new Uint8Array(TRAIL_SIZE), degree = new Uint8Array(TRAIL_SIZE), chains = [];
  for (const p of drawn) if (ink[p]) {
    adjacency[p] = TRAIL_CORNERS[trailNeighbors(ink, p)];
    degree[p] = TRAIL_DEGREE[adjacency[p]];
  }
  const trace = start => {
    while (adjacency[start]) {
      const chain = [start];
      let p = start;
      do {
        const d = 31 - Math.clz32(adjacency[p] & -adjacency[p]);
        const next = p + TRAIL_DIRECTIONS[d];
        chain.push(next);
        adjacency[p] &= ~(1 << d);
        adjacency[next] &= ~(1 << ((d + 4) & 7));
        p = next;
      } while (p !== start && degree[p] === 2 && adjacency[p]);
      if (chain.length >= 5 || degree[start] > 2 && degree[p] > 2) chains.push(chain);
    }
  };
  for (const p of drawn) if (degree[p] !== 2) trace(p);
  for (const p of drawn) if (adjacency[p]) trace(p);
  return chains;
}

function trailDrawing(S, pixels) {
  const raw = pixels.map(trailPoint), walls = wallCells(S);
  const clear = (a, b) => visitLine(a, b, CS, N, c =>
    S.ter[c] !== 's' && (S.ter[c] !== 'w' || S.ford[c] || S.bridge[c])) && dryWallLine(walls, a, b);
  for (let i = 1; i < raw.length; i++) if (!clear(raw[i - 1], raw[i])) return null;
  const curved = [raw[0]];
  for (let i = 1; i < raw.length - 1; i++) {
    const a = raw[i - 1], b = raw[i], c = raw[i + 1];
    const p = { x: (a.x + b.x * 2 + c.x) / 4, y: (a.y + b.y * 2 + c.y) / 4 };
    curved.push(clear(curved[i - 1], p) && clear(p, c) ? p : b);
  }
  curved.push(raw[raw.length - 1]);
  // Keep the exact common endpoint at each fork. Reduce only within that edge.
  const result = [];
  const simplify = (lo, hi) => {
    if (hi === lo + 1) { result.push(curved[lo]); return; }
    let far = 0, split = (lo + hi) >> 1;
    for (let i = lo + 1; i < hi; i++) {
      const d = distanceToSegment(curved[i], curved[lo], curved[hi]);
      if (d > far) { far = d; split = i; }
    }
    if (far <= 1.65 && clear(curved[lo], curved[hi])) result.push(curved[lo]);
    else { simplify(lo, split); simplify(split, hi); }
  };
  simplify(0, curved.length - 1);
  result.push(curved[curved.length - 1]);
  return result;
}

function dominantTrailUse(counts) {
  return [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 3);
}

function monthlyTrailGraph(S, chains) {
  const ground = S.trailGround, previous = ground.line;
  const lines = [], reused = new Set(), current = new Uint32Array(TRAIL_SIZE);
  // Longest surviving section inherits the previous identifier after a split.
  chains.sort((a, b) => b.length - a.length || a[0] - b[0]);
  for (const chain of chains) {
    const pts = trailDrawing(S, chain);
    if (!pts) continue;
    let wear = 0, cut = 0, born = S.tick, lastUsed = 0;
    const former = new Map(), villages = new Map(), purposes = new Map(), passages = new Map();
    for (const p of chain) {
      wear += ground.wear[p]; cut += ground.cut[p];
      born = Math.min(born, ground.first[p]);
      lastUsed = Math.max(lastUsed, ground.last[p]);
      if (previous[p] && !reused.has(previous[p])) former.set(previous[p], (former.get(previous[p]) || 0) + 1);
      const transit = ground.transitSupport[p];
      const traveler = ground.transit[p];
      if (transit) passages.set(traveler, (passages.get(traveler) || 0) + transit);
      const vote = ground.support[p];
      if (!vote) continue;
      const code = ground.use[p] - 1, group = code / 16 | 0, why = code % 16;
      if (group) villages.set(group, (villages.get(group) || 0) + vote);
      purposes.set(why, (purposes.get(why) || 0) + vote);
    }
    let id = null, count = 1;
    for (const [candidate, votes] of former) if (votes > count) { id = candidate; count = votes; }
    if (id === null) id = S.nextTrailId++;
    reused.add(id);
    for (const p of chain) current[p] = id;
    wear = Math.round(wear / chain.length);
    cut = Math.round(cut / chain.length);
    const level = wear >= ROAD_WEAR ? 'road' : wear >= TRACK_WEAR ? 'track' : 'path';
    const trace = wear < PATH_WEAR;
    lines.push({
      id, pts, level, width: trace ? 1.2 : level === 'road' ? 5 : level === 'track' ? 3 : 1.8,
      wear, cut, born, lastUsed, trace,
      villages: dominantTrailUse(villages).map(([id, use]) => ({ id, use })),
      purposes: dominantTrailUse(purposes).map(([purpose, use]) => ({ kind: TRAIL_PURPOSE[purpose], use })),
      transit: dominantTrailUse(passages).map(([code, use]) => ({
        village: (code - 1) / 16 | 0, kind: TRAIL_PURPOSE[(code - 1) % 16], use
      }))
    });
  }
  ground.line = current;
  return lines;
}

function projectTrails(S, lines) {
  const road = new Array(N * N).fill(0), wear = new Array(N * N).fill(0);
  for (const trail of lines) {
    if (trail.trace) continue;
    const level = trail.level === 'road' ? 2 : 1;
    for (let i = 1; i < trail.pts.length; i++) visitLine(trail.pts[i - 1], trail.pts[i], CS, N, (c, a, b, corner) => {
      if (corner || S.ter[c] === 'w' && !S.bridge[c]) return;
      road[c] = Math.max(road[c], level);
      wear[c] = Math.max(wear[c], trail.wear * 0.6);
    });
  }
  if (road.some((v, c) => v !== S.road[c])) S.roadV++;
  S.road = road;
  S.wear = wear;
}

// Ж4: the ground where no trail is drawn: the yards and streets of a village laid out by plan (its streets are drawn
// as streets) and the contour of every standing building
function trailMask(S) {
  const mask = new Uint8Array(TRAIL_SIZE), half = TRAIL_STEP / 2, out = [];
  const fill = (minX, minY, maxX, maxY, inside, keep = false) => {
    for (let j = Math.max(0, Math.floor(minY / TRAIL_STEP)); j <= Math.min(TRAIL_N - 1, Math.floor(maxY / TRAIL_STEP)); j++)
      for (let i = Math.max(0, Math.floor(minX / TRAIL_STEP)); i <= Math.min(TRAIL_N - 1, Math.floor(maxX / TRAIL_STEP)); i++)
        if (inside({ x: i * TRAIL_STEP + half, y: j * TRAIL_STEP + half })) { mask[j * TRAIL_N + i] = 1; if (keep) out.push(j * TRAIL_N + i); }
  };
  const towns = S._townPix || (S._townPix = new Map());
  for (const g of S.groups) {
    if (!g.home || g.dead) continue;
    const T = g.town;
    if (T && T.streets.length) {
      // the yards and streets of a village change only when its plan does
      let c = towns.get(g.id);
      if (!c || c.T !== T || c.v !== T.v) {
        out.length = 0;
        const corners = [];
        for (const s of T.streets) for (const t of [-s.lo, s.hi]) for (const a of [-1, 1]) corners.push(townAt(T, s.k, t, a * TOWN.gap / 2));
        fill(Math.min(...corners.map(p => p.x)) - T.sq, Math.min(...corners.map(p => p.y)) - T.sq, Math.max(...corners.map(p => p.x)) + T.sq, Math.max(...corners.map(p => p.y)) + T.sq, p => townReserved(g, p), true);
        towns.set(g.id, c = { T, v: T.v, pixels: Int32Array.from(out) });
      } else for (const p of c.pixels) mask[p] = 1;
    }
    // a contour and two steps round it: a trail drawn past a corner does not cut it
    const rects = [];
    for (const h of g.houses) if (!h.ruined) rects.push(...houseContours(h, 2));
    for (const b of g.builds) if (b.state !== 'ruin' && b.kind !== 'bridge' && b.kind !== 'palisade') rects.push(...buildContours(b, 2));
    // a house or a building going up: the trail of last month does not run on through it when it is done
    const st = g.site;
    if (st && Number.isFinite(st.x) && BUILD_KINDS[st.kind] && !['bridge', 'palisade', 'field', 'clear', 'upkeep'].includes(st.kind)) rects.push(...buildContours(st, 2));
    for (const R of rects) fill(R.minX, R.minY, R.maxX, R.maxY, p => {
      const dx = p.x - R.x, dy = p.y - R.y;
      return Math.abs(dx * R.u0 + dy * R.u1) <= R.w && Math.abs(-dx * R.u1 + dy * R.u0) <= R.d;
    });
  }
  return mask;
}

// does a drawn trail run through this contour now (the trails are redrawn monthly: a building raised at once must keep
// off the line already there)
function trailUnder(S, R) {
  for (const trail of S.trails || []) {
    if (trail.trace) continue;
    const pts = trail.pts;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      if (Math.max(a.x, b.x) < R.minX || Math.min(a.x, b.x) > R.maxX || Math.max(a.y, b.y) < R.minY || Math.min(a.y, b.y) > R.maxY) continue;
      const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2));
      for (let j = 0; j <= n; j++) {
        const dx = a.x + (b.x - a.x) * j / n - R.x, dy = a.y + (b.y - a.y) * j / n - R.y;
        if (Math.abs(dx * R.u0 + dy * R.u1) <= R.w && Math.abs(-dx * R.u1 + dy * R.u0) <= R.d) return true;
      }
    }
  }
  return false;
}

function trailsMonth(S) {
  const g = S.trailGround, ink = new Uint8Array(TRAIL_SIZE), drawn = [], active = S._trailActive, mask = trailMask(S);
  let n = 0;
  active.sort((a, b) => a - b);
  for (const p of active) {
    const c = fineTile[p], t = S.ter[c];
    const wet = t === 'b' || t === 'm' || t === 'w' || t === 'r';
    if (g.wear[p] >= ROAD_WEAR && S.tick - g.last[p] < 30) g.cut[p] = Math.min(880, g.cut[p] + 12);
    else g.cut[p] = Math.max(0, g.cut[p] - (wet ? 4 : 6));
    g.wear[p] = Math.floor(g.wear[p] * (wet ? 0.92 : 0.88));
    g.support[p] = Math.floor(g.support[p] * 0.91);
    if (g.transitSupport[p]) g.transitSupport[p] = Math.floor(g.transitSupport[p] * 0.97);
    if (!g.cut[p] && !g.wear[p]) { g.first[p] = 0; g.last[p] = 0; g.support[p] = 0; g.use[p] = 0; g.transitSupport[p] = 0; g.transit[p] = 0; continue; }
    active[n++] = p;
    if ((g.wear[p] >= PATH_WEAR || g.cut[p] >= OLD_TRACE) && t !== 's' &&
        (t !== 'w' || S.bridge[c] || S.ford[c]) && !mask[p]) { ink[p] = 1; drawn.push(p); }
  }
  active.length = n;
  const lines = monthlyTrailGraph(S, traceTrails(S, ink, drawn));
  if (lines.length || S.trails.length) {
    S.trailV++;
    S.trails = lines;
    projectTrails(S, lines);
  }
  if (S.tick % 90 === 0) trailGuides(S);
}
