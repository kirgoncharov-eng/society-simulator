/* ---------- navigation: relief, river, fords, bridges, roads ---------- */
function navInit(S) {
  S.ford = {}; S.bridge = {}; S.wear = new Array(N * N).fill(0); S.road = new Array(N * N).fill(0); S.navV = 1; S.roadV = 0; S.frozen = false;
  trailsInit(S);
  for (const [lo, hi] of [[0.12, 0.3], [0.42, 0.58], [0.7, 0.88]]) {
    let best = -1, bw = 99;
    for (let t = 0; t < 12; t++) { const j = Math.floor((lo + (hi - lo) * rnd(S)) * N); let w = 0; for (let i = 0; i < N; i++) if (S.ter[j * N + i] === 'w') w++; if (w > 0 && w < bw) { bw = w; best = j; } }
    if (best >= 0) for (let i = 0; i < N; i++) if (S.ter[best * N + i] === 'w') S.ford[best * N + i] = 1;
  }
  // Short streams can fall between the three usual sampling bands.
  if (S.river && !Object.keys(S.ford).length) {
    const banks = /[bgfhrm]w{1,2}[bgfhrm]/g;
    for (let j = 0; j < N; j++) {
      const row = S.ter.slice(j * N, (j + 1) * N);
      const crossing = [...row.matchAll(banks)][0];
      if (!crossing) continue;
      for (let i = 1; i < crossing[0].length - 1; i++) S.ford[j * N + crossing.index + i] = 1;
      break;
    }
  }
}
function passCost(S, c) {
  const t = S.ter[c];
  if (t === 's') return 0;
  if (t === 'w') {
    if (S.bridge[c]) return 0.9;
    const passage = S.riverPassage || riverPassage(S.tick, S.climate, S.frozen);
    if (!S.ford[c] || passage === 'thinIce' || passage === 'flood') return 0;
    return passage === 'ice' ? 8 : 9;
  }
  let k = t === 'h' ? 3 : t === 'f' ? 1.8 : t === 'b' ? 1.2 : t === 'm' ? 1.65 : 1;
  const r = S.trailGuides[c]?.[2] || 0;
  k *= 1 - r;
  return k;
}
function riverPassage(tick, climate, frozen) {
  const day = tick % 360;
  if (frozen) {
    const thin = climate === 'north' ? day >= 352 || day < 4 || day >= 94 : day < 20 || day >= 70;
    return thin ? 'thinIce' : 'ice';
  }
  return day >= 90 && day < 150 ? 'flood' : 'ford';
}
function navigationCosts(S) {
  if (S._costs && S._costsVersion === S.navV) return S._costs;
  const costs = S._costs || (S._costs = new Float64Array(N * N));
  for (let c = 0; c < costs.length; c++) {
    costs[c] = passCost(S, c);
  }
  S._costsVersion = S.navV;
  return costs;
}
const WALK_DX = [-1, 0, 1, -1, 1, -1, 0, 1];
const WALK_DY = [-1, -1, -1, 0, 0, 1, 1, 1];
const WALK_OFFSET = WALK_DX.map((dx, i) => WALK_DY[i] * N + dx);

function walkingEdges(S, c, costs, walls, edges) {
  const cx = c % N, cy = (c / N) | 0, tiles = S.ter, relief = S.relief;
  const wet = tiles[c] === 'w', base = c * WALK_OFFSET.length;
  for (let i = 0; i < WALK_OFFSET.length; i++) {
    const slot = base + i, dx = WALK_DX[i], dy = WALK_DY[i];
    const nx = cx + dx, ny = cy + dy, nc = c + WALK_OFFSET[i];
    edges.cost[slot] = 0;
    if (nx < 0 || ny < 0 || nx >= N || ny >= N || !costs[nc]) continue;
    const nextWet = tiles[nc] === 'w';
    // a diagonal step does not cut the corner of an unfrozen river cell, a bridge's included: the walked line (walkingChord)
    // would clip the water there, and the route would break where the grid had let it through (Ф4)
    if (dx && dy && (!costs[c + dx] || !costs[nc - dx] ||
        (wet || nextWet) && (!S.frozen || S.bridge[c] || S.bridge[nc]) ||
        !S.frozen && (tiles[c + dx] === 'w' || tiles[nc - dx] === 'w'))) continue;
    // a river is crossed along a row only (a ford, a bridge deck): unfrozen water is not stepped into or out of from above
    // or below, as the walked line does not allow it either
    if (dy && !S.frozen && (wet || nextWet)) continue;
    if (walls[c] || walls[nc]) {
      const from = cellCenter(c), to = cellCenter(nc);
      if (wallBetween(walls, from, to) && !bestGate(S, from, to, costs, walls)) continue;
    }
    const length = dx && dy ? Math.SQRT2 : 1;
    const rise = relief && !wet && !nextWet ? (relief[nc] - relief[c]) / (45 * length) : 0;
    edges.cost[slot] = (costs[nc] + rise * rise) * length;
  }
  edges.ready[c] = 1;
}

const gridX = Uint8Array.from({ length: N * N }, (_, c) => c % N);
const gridY = Uint8Array.from({ length: N * N }, (_, c) => (c / N) | 0);
const walkHeuristic = Float64Array.from(gridX, (x, c) => {
  const y = gridY[c];
  return (Math.max(x, y) + 0.414 * Math.min(x, y)) * 0.5;
});
const SEARCH_LIMIT = 6000;

function aStar(S, c0, c1) {
  if (c0 === c1) return [c0];
  const costs = navigationCosts(S), walls = wallCells(S);
  if (!costs[c1]) return null;
  const NN = N * N;
  const edges = S._walkEdges || (S._walkEdges = {
    ready: new Uint8Array(NN), cost: new Float64Array(NN * WALK_OFFSET.length)
  });
  if (edges.nav !== S.navV || edges.wall !== S.wallV) {
    edges.ready.fill(0);
    edges.nav = S.navV;
    edges.wall = S.wallV;
  }
  const gS = S._gS || (S._gS = new Float64Array(NN)), from = S._from || (S._from = new Int32Array(NN)), seen = S._seen || (S._seen = new Int32Array(NN));
  S._stamp = (S._stamp || 0) + 1; const stamp = S._stamp;
  const tx = gridX[c1], ty = gridY[c1];
  const h = c => walkHeuristic[Math.abs(gridY[c] - ty) * N + Math.abs(gridX[c] - tx)];
  const heap = S._pathHeap || (S._pathHeap = new Int16Array(SEARCH_LIMIT * WALK_OFFSET.length + 1));
  const hf = S._pathPriorities || (S._pathPriorities = new Float64Array(heap.length));
  let size = 0;
  const push = (cell, priority) => {
    let i = size++;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (hf[parent] <= priority) break;
      heap[i] = heap[parent];
      hf[i] = hf[parent];
      i = parent;
    }
    heap[i] = cell;
    hf[i] = priority;
  };
  const pop = () => {
    const top = heap[0];
    const last = heap[--size], priority = hf[size];
    if (!size) return top;
    let i = 0;
    for (let child = 2 * i + 1; child < size; child = 2 * i + 1) {
      const right = child + 1;
      if (right < size && hf[right] < hf[child]) child = right;
      if (hf[child] >= priority) break;
      heap[i] = heap[child];
      hf[i] = hf[child];
      i = child;
    }
    heap[i] = last;
    hf[i] = priority;
    return top;
  };
  seen[c0] = stamp; gS[c0] = 0; from[c0] = -1; push(c0, h(c0));
  const closed = S._closed || (S._closed = new Int32Array(NN));
  let it = 0;
  while (size && it++ < SEARCH_LIMIT) {
    const c = pop(); if (closed[c] === stamp) continue; closed[c] = stamp;
    if (c === c1) { const out = []; for (let q = c; q !== -1; q = from[q]) out.push(q); return out.reverse(); }
    if (!edges.ready[c]) walkingEdges(S, c, costs, walls, edges);
    const base = c * WALK_OFFSET.length, cost = gS[c];
    for (let i = 0; i < WALK_OFFSET.length; i++) {
      const edge = edges.cost[base + i];
      if (!edge) continue;
      const nc = c + WALK_OFFSET[i], ng = cost + edge;
      if (seen[nc] !== stamp || ng < gS[nc]) {
        seen[nc] = stamp;
        gS[nc] = ng;
        from[nc] = c;
        push(nc, ng + h(nc));
      }
    }
  }
  return null;
}
function getPath(S, c0, c1) {
  if (!S._pc || S._pcv !== S.navV || S._pcWall !== S.wallV) {
    S._pc = new Map(); S._pcv = S.navV; S._pcWall = S.wallV;
  }
  const k = c0 * 2500 + c1;
  const cached = S._pc.get(k);
  if (cached !== undefined) return cached;
  const C = comps(S); if (!C[c1] || (C[c0] && C[c0] !== C[c1])) { S._pc.set(k, null); return null; }
  const p = aStar(S, c0, c1);
  if (S._pc.size > 6000) S._pc.clear();
  S._pc.set(k, p);
  return p;
}
function comps(S) {
  const key = S.navV + '|' + (S.frozen ? 1 : 0);
  if (S._comp && S._compK === key) return S._comp;
  const costs = navigationCosts(S);
  const C = S._comp || (S._comp = new Int32Array(N * N));
  C.fill(0);
  let id = 0;
  const stack = [];
  const visit = c => {
    if (!C[c] && costs[c]) { C[c] = id; stack.push(c); }
  };
  for (let c = 0; c < N * N; c++) {
    if (C[c] || !costs[c]) continue;
    id++;
    visit(c);
    while (stack.length) {
      const next = stack.pop(), x = next % N;
      if (x < N - 1) visit(next + 1);
      if (x > 0) visit(next - 1);
      if (next < N * (N - 1)) visit(next + N);
      if (next >= N) visit(next - N);
    }
  }
  S._compK = key;
  return C;
}
function reach(S, x0, y0, x1, y1) { const C = comps(S), a = C[cellAt(x0, y0)], b = C[cellAt(x1, y1)]; return !!a && a === b; }
function blocked(S, x0, y0, x1, y1) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 9);
  for (let i = 1; i <= n; i++) { const c = cellAt(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n), t = S.ter[c]; if (t === 'h' || t === 's' || (t === 'w' && !S.bridge[c])) return true; }
  return false;
}
function drown(S, { a, crossing, loaded, atNight, activity, minute, sure }) {
  if (!S._a.has(a.id)) return;
  if (!sure && S.hero && brinkRiver(S, { a, crossing, loaded, atNight, activity, minute })) return; // «На краю» (58-danger): the hero is asked
  const g = a.group && S._g.get(a.group);
  if (g) g.drowned = (g.drowned || 0) + 1;
  S.stats.drowned = (S.stats.drowned || 0) + 1;
  if (!S._beerDeaths?.has(a)) {
    const deaths = S.stats.riverDeaths ||= {};
    const key = [crossing, Number(loaded), Number(atNight), activity].join('/');
    deaths[key] = (deaths[key] || 0) + 1;
  }
  const first = !S.firstDrown, yr = Math.floor(S.tick / 360);
  if (first || (S.drownLog || 0) < yr - 3) {
    S.firstDrown = true; S.drownLog = yr;
    const ice = crossing === 'ice' || crossing === 'thinIce';
    const reason = ice ? 'лёд на переправе проломился' : crossing === 'flood' ? 'разлившаяся река сбила с ног' : 'на броде снесло течением';
    log(S, 'drown', `${a.name}${g ? ` из «${g.name}»` : ''} тонет, переходя реку ${ice ? 'по льду' : 'вброд'}`, a.x, a.y, g ? g.hue : 200,
      { first, minute, why: sent([reason, loaded ? 'тяжёлая ноша мешала выбраться' : '', g && !g.bridgeAt ? 'деревня задумается о мосте, если люди будут часто ходить на тот берег' : '']),
        who: [a.id], gs: g ? [g.id] : [] });
  }
  removeAgent(S, a, 'drown');
}
function toLand(S, a) {
  const c0 = cellAt(a.x, a.y); if (passCost(S, c0) && S.ter[c0] !== 'w') return;
  const ci = c0 % N, cj = (c0 / N) | 0;
  for (let r = 1; r < 12; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const x = ci + dx, y = cj + dy; if (x < 0 || y < 0 || x >= N || y >= N) continue;
    const q = y * N + x, t = S.ter[q]; if (t === 's' || t === 'w' || t === 'h') continue;
    a.x = x * CS + 10 + gauss(S) * 3; a.y = y * CS + 10 + gauss(S) * 3; return;
  }
}
function bridgeSpot(S, g) {
  const K = BUILD_KINDS.bridge, spans = [];
  for (let j = 0; j < N; j++) {
    const ws = []; for (let i = 0; i < N; i++) if (S.ter[j * N + i] === 'w') ws.push(j * N + i);
    if (!ws.length || ws.some(c => S.bridge[c])) continue;
    if (S.groups.some(o => o !== g && o.site?.kind === 'bridge' && o.site.cells.some(c => ws.includes(c)))) continue;
    const y = j * CS + 10, x = (ws[0] % N) * CS + 10, d = Math.hypot(x - g.home.x, y - g.home.y);
    if (d > 320) continue;
    let near = false; for (const c in S.bridge) if (Math.abs(((+c / N) | 0) - j) < 6) near = true;
    if (near) continue;
    const lo = ws[0] - 1, hi = ws[ws.length - 1] + 1;
    if (Math.floor(lo / N) !== j || Math.floor(hi / N) !== j || hi - lo !== ws.length + 1) continue;
    const bank = c => ({ x: (c % N) * CS + CS / 2, y });
    const approaches = [bank(lo), bank(hi)];
    if (approaches.some(p => !siteLand(S, p.x, p.y))) continue;
    if (![lo, hi].every(c => [c - N, c + N, c === lo ? c - 1 : c + 1].some(q =>
      q >= 0 && q < N * N && siteLand(S, (q % N) * CS + CS / 2, Math.floor(q / N) * CS + CS / 2)
    ))) continue;
    const here = g.home.x < x ? approaches[0] : approaches[1];
    if (!reach(S, g.home.x, g.home.y, here.x, here.y)) continue;
    const traffic = Math.min(S.wear[lo], S.wear[hi], 450) / 12;
    const ford = ws.some(c => S.ford[c]) ? 60 : 0;
    const v = -ws.length * 60 - d / 4 + (S.road[lo] + S.road[hi]) * 20 + ford + traffic;
    spans.push({ v, site: { kind: 'bridge', cells: ws, approaches, ...here, angle: 0, footprint: { width: dist(...approaches), depth: K.fp[1] }, prog: 0, need: K.need + ws.length * K.spanWork, wood: K.wood + ws.length * K.spanWood } });
  }
  // Ф4: the best span whose deck and banks are free; a span that would run into a house on the bank is passed over for
  // the next one up or down the river, not tried again and again while the village keeps wading
  spans.sort((a, b) => b.v - a.v);
  let taken = null;
  for (const { site } of spans) if (siteClear(S, g, site, taken ||= fpTaken(S))) return site;
  return null;
}
function planOf(S, g) {
  if (g.plan) { if (!g.plan.street) g.plan.street = streetFor(S, g); return g.plan; }
  let ang;
  if (riverDist(S, g.home.x, g.home.y) < 220) ang = Math.PI / 2 + gauss(S) * 0.25;
  else { const fc = nearestForest(S, g.home, g); ang = fc !== null ? Math.atan2(Math.floor(fc / N) * CS + 10 - g.home.y, (fc % N) * CS + 10 - g.home.x) : rnd(S) * Math.PI; }
  const approach = streetApproach(S, g);
  if (approach) ang = Math.atan2(approach.y - g.home.y, approach.x - g.home.x);
  g.plan = { ux: Math.cos(ang), uy: Math.sin(ang), k: 0, toward: approach?.toward };
  g.plan.street = streetFor(S, g);
  return g.plan;
}
function plotPos(g, k) {
  const street = g.plan.street;
  const side = k % 2 ? -1 : 1, row = (k >> 1) % 2 ? -1 : 1, slot = (k >> 2) + 1;
  const variation = ((g.id * 17 + k * 31) % 11) - 5;
  const frontage = alongStreet(g, row * (slot * 18 - 7) + variation);
  if (distanceToSegment(frontage, street.a, street.b) > 1) return null;
  const setback = 13 + ((g.id + k * 3) % 6);
  const angle = Math.atan2(g.plan.uy, g.plan.ux);
  const at = alongStreet(g, row * (slot * 18 - 7) + variation, side * setback);
  const entrance = { x: at.x + side * g.plan.uy * 5, y: at.y - side * g.plan.ux * 5 };
  return { ...at, angle, entrance, frontage };
}
function plotOk(S, g, p, radius = 6, highGround = false) {
  if (riverDist(S, p.x, p.y) < 24 || !streetClear(g, p, radius)) return false;
  for (const [dx, dy] of [[0, 0], [-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    const x = p.x + dx * radius, y = p.y + dy * radius;
    if (!siteLand(S, x, y, highGround) || S.occ[cellAt(x, y)]) return false;
  }
  if (!reach(S, g.home.x, g.home.y, p.x, p.y)) return false;
  for (const h of g.houses) if (dist(h, p) < radius + 5) return false;
  for (const b of g.builds) if (pointBuilding(b) && b.state !== 'ruin' && dist(b, p) < radius + 8) return false;
  if (g.cemetery && dist(g.cemetery, p) < radius + 14) return false;
  return !g.fortifications?.some(w => w.segments.some(({ a, b }) => distanceToSegment(p, a, b) < radius + 2));
}

function riverDist(S, x, y) { const r = S.river; if (!r) return 1e9; const k = clamp(Math.round((y + 20) / 20), 0, r.length - 1); return Math.abs(x - r[k][0]); }
function dryRing(S, cx, cy, a0, r) {
  for (let t = 0; t < 12; t++) { const a = a0 + t * 0.52, x = clamp(cx + Math.cos(a) * r, 10, 990), y = clamp(cy + Math.sin(a) * r, 10, 990); if (riverDist(S, x, y) > 24 && S.ter[cellAt(x, y)] !== 's') return { x, y }; }
  return { x: clamp(cx + Math.cos(a0) * r, 10, 990), y: clamp(cy + Math.sin(a0) * r, 10, 990) };
}
function usable(S, c, g) { const o = S.own && S.own[c]; return !o || !g || o === g.id || allied(S, o, g.id) || g.lord === o || !!(g.cutRight && g.cutRight.o === o && g.cutRight.until > S.tick); } // Л3: a bought right to cut
// Geometry is stable for a search origin. Check the live stocks, rights and
// routes in distance order, with the original cell order breaking ties.
const forestSearches = new WeakMap();
const searchCellX = Array.from({ length: N * N }, (_, c) => (c % N) * CS + 10);
const searchCellY = Array.from({ length: N * N }, (_, c) => Math.floor(c / N) * CS + 10);
function nearestForest(S, p, g, fuel = false) {
  let search = forestSearches.get(p);
  if (!search || search.x !== p.x || search.y !== p.y) {
    const cells = [], distances = new Float64Array(N * N);
    for (let c = 0; c < S.wood.length; c++) {
      const distance = (searchCellX[c] - p.x) ** 2 + (searchCellY[c] - p.y) ** 2;
      if (distance < 420 ** 2) {
        cells.push(c);
        distances[c] = distance;
      }
    }
    cells.sort((a, b) => distances[a] - distances[b] || a - b);
    search = { x: p.x, y: p.y, cells };
    forestSearches.set(p, search);
  }
  for (const c of search.cells) {
    if (forestAvailable(S, c, fuel) <= 0.25) continue;
    if (S.occ[c] || !usable(S, c, g) || forestClosed(S, c, g) ||
        (g && !reach(S, p.x, p.y, searchCellX[c], searchCellY[c]))) continue;
    return c;
  }
  return null;
}
