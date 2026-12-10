/* ---------- Settlement geometry shared by the simulation and both map views ---------- */
function siteLand(S, x, y, highGround = false) {
  if (x < 12 || x > 988 || y < 12 || y > 988) return false;
  const t = S.ter[cellAt(x, y)];
  return t !== 's' && t !== 'w' && (highGround || t !== 'h');
}
function lineOnLand(S, a, b) {
  if (!siteLand(S, a.x, a.y) || !siteLand(S, b.x, b.y)) return false;
  const marks = [0, 1];
  for (const axis of ['x', 'y']) {
    const low = Math.min(a[axis], b[axis]), high = Math.max(a[axis], b[axis]);
    for (let p = (Math.floor(low / CS) + 1) * CS; p < high; p += CS) marks.push((p - a[axis]) / (b[axis] - a[axis]));
  }
  marks.sort((u, v) => u - v);
  for (let i = 1; i < marks.length; i++) {
    const t = (marks[i - 1] + marks[i]) / 2;
    if (!siteLand(S, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return false;
  }
  return true;
}
function alongStreet(g, along, across = 0) {
  const { ux, uy } = g.plan;
  return { x: g.home.x + along * ux - across * uy, y: g.home.y + along * uy + across * ux };
}
function streetFor(S, g) {
  const ends = [-1, 1].map(direction => {
    let last = 0;
    for (let n = 4; n <= 144; n += 4) {
      const p = alongStreet(g, n * direction);
      if (!lineOnLand(S, alongStreet(g, last * direction), p)) break;
      last = n;
    }
    return alongStreet(g, last * direction);
  });
  return { a: ends[0], b: ends[1], width: 6 };
}
function streetApproach(S, g) {
  const h = cellAt(g.home.x, g.home.y), ci = h % N, cj = Math.floor(h / N);
  let point = null, best = 0;
  for (let j = Math.max(0, cj - 7); j <= Math.min(N - 1, cj + 7); j++) {
    for (let i = Math.max(0, ci - 7); i <= Math.min(N - 1, ci + 7); i++) {
      const c = j * N + i, road = S.road[c], wear = S.wear[c];
      if (!road && wear < 80) continue;
      const x = i * CS + CS / 2, y = j * CS + CS / 2, d = Math.hypot(x - g.home.x, y - g.home.y);
      if (d < 28 || d > 144 || !siteLand(S, x, y)) continue;
      const score = (1 + 2 * road + Math.min(wear, 520) / 150) / (1 + d / 50);
      if (score <= best || !reach(S, g.home.x, g.home.y, x, y)) continue;
      best = score;
      point = { x, y };
    }
  }
  const destination = point || waterSrc(S, g);
  if (!destination) return null;
  const path = getPath(S, h, cellAt(destination.x, destination.y));
  if (!path || path.length < 2) return null;
  const first = path[Math.min(2, path.length - 1)];
  return {
    x: (first % N) * CS + CS / 2, y: Math.floor(first / N) * CS + CS / 2,
    toward: point ? 'тропе' : 'воде',
  };
}
function distanceToSegment(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const u = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(p.x - a.x - dx * u, p.y - a.y - dy * u);
}
function streetClear(g, p, width) {
  if (g.geometry?.type === (g.planType || 'street') && g.geometry.since === (g.planSince || 0)) return !nearPlanPath(g.geometry, p, width);
  const street = g.plan?.street;
  return !street || distanceToSegment(p, street.a, street.b) >= street.width / 2 + width;
}
function lineCrossing(a, b, c, d) {
  const x = b.x - a.x, y = b.y - a.y, u = d.x - c.x, v = d.y - c.y;
  const den = x * v - y * u;
  if (Math.abs(den) < 1e-8) return null;
  const dx = c.x - a.x, dy = c.y - a.y;
  const t = (dx * v - dy * u) / den, q = (dx * y - dy * x) / den;
  return t > 0 && t < 1.000001 && q >= 0 && q <= 1 ? t : null;
}

// Ф7: a palisade is a closed ring round the village's dwellings, not a stretch of wall facing the enemy. It runs a few
// steps outside the yards, closes on the sea where the village stands on the shore (the sea is the one barrier no one
// walks round; a river is forded or crossed on the ice, so the ring does not end on it), and opens in gates where the
// street and the roads cross it. Where the ring would cut through a yard, a field or a building of the village, these
// are taken in. A village that has not the timber or the hands for its whole core rings a smaller one, or waits.
const RING_MARGIN = 6, RING_GATE = 9, RING_STEP = 3;
function rectCorners(r) {
  const ax = r.w * r.u0, ay = r.w * r.u1, bx = -r.d * r.u1, by = r.d * r.u0;
  return [{ x: r.x + ax + bx, y: r.y + ay + by }, { x: r.x + ax - bx, y: r.y + ay - by }, { x: r.x - ax - bx, y: r.y - ay - by }, { x: r.x - ax + bx, y: r.y - ay + by }];
}
// the convex hull of points (Andrew's monotone chain), counter-clockwise
function hull(points) {
  const P = points.slice().sort((a, b) => a.x - b.x || a.y - b.y);
  if (P.length < 3) return P;
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower = [], upper = [];
  for (const p of P) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop(); lower.push(p); }
  for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop(); upper.push(p); }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}
function insidePoly(poly, p) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
// the ring round a set of contours: their hull, pushed out by the margin
function ringOutline(rects) {
  const pts = [];
  for (const r of rects) for (const c of rectCorners(r)) for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4; pts.push({ x: c.x + Math.cos(a) * RING_MARGIN, y: c.y + Math.sin(a) * RING_MARGIN });
  }
  // a short side is folded into its neighbours: the posts follow a few long lines
  const H = hull(pts), out = [];
  for (const p of H) if (!out.length || dist(out[out.length - 1], p) >= 5) out.push(p);
  if (out.length > 2 && dist(out[0], out[out.length - 1]) < 5) out.pop();
  return out;
}
// the walk round a closed outline, every RING_STEP: where it is, which side of the outline and how far along
function ringSamples(poly) {
  const out = [];
  let along = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], len = dist(a, b), n = Math.max(1, Math.ceil(len / RING_STEP));
    for (let k = 0; k < n; k++) out.push({ x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n, side: i, s: along + len * k / n });
    along += len;
  }
  return { samples: out, length: along };
}
// the posts of the ring: the outline without its gates and without what lies on the sea
function ringSegments(poly, cuts) {
  const segments = [];
  let along = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], len = dist(a, b);
    let parts = [[along, along + len]];
    for (const [c0, c1] of cuts) parts = parts.flatMap(([u, v]) => c1 <= u || c0 >= v ? [[u, v]] : [[u, Math.max(u, c0)], [Math.min(v, c1), v]].filter(([x, y]) => y - x > 0.5));
    for (const [u, v] of parts) {
      const at = t => ({ x: a.x + (b.x - a.x) * (t - along) / len, y: a.y + (b.y - a.y) * (t - along) / len });
      segments.push({ a: at(u), b: at(v) });
    }
    along += len;
  }
  return segments;
}
function wallSite(S, g) {
  const existing = g.fortifications || [], K = BUILD_KINDS.palisade;
  if (existing.some(w => w.ring)) { delete g.wallWood; return null; } // the ring stands
  if (existing.length && S.tick - existing[existing.length - 1].built < 360) return null;
  const foes = S.groups.filter(o => o !== g && o.home && !allied(S, g.id, o.id) && dist(g.home, o.home) < 460)
    .map(o => ({ o, threat: S.wars.some(w => w.att === o.id && w.def === g.id) ? 2 : S.hostility[key(g.id, o.id)] || 0 }))
    .filter(({ threat }) => threat > 0.6)
    .sort((a, b) => b.threat - a.threat || dist(g.home, a.o.home) - dist(g.home, b.o.home));
  if (!foes.length) return null;
  const foe = foes[0].o;
  // the village's own ground: what the ring keeps outside its posts, or takes in
  const mine = [];
  for (const h of g.houses) if (!h.ruined) { mine.push({ at: h, rects: [...houseContours(h), ...(h.angle !== undefined ? [houseYard(h)] : [])] }); }
  for (const b of g.builds) if (b.state !== 'ruin' && pointBuilding(b)) { const r = buildContours(b); if (r.length) mine.push({ at: b, rects: r }); }
  for (const f of g.fields) mine.push({ at: f, rects: [fieldContour(f)], field: true });
  const others = S.groups.filter(o => o !== g && o.home && !o.dead && dist(o.home, g.home) < 300);
  const theirs = others.flatMap(o => [...o.houses.filter(h => !h.ruined).flatMap(h => houseContours(h)), ...o.builds.filter(b => b.state !== 'ruin').flatMap(b => buildContours(b)), ...o.fields.map(f => fieldContour(f))]);
  const pending = S.groups.filter(o => o !== g && o.home && !o.dead && o.site?.kind === 'palisade' && o.site.layout?.segments?.length &&
    dist(o.home, g.home) < 200).map(o => ({ g: o, segments: o.site.layout.segments }));
  let dry = null, taken = null, reached = null, cheapest = null;
  const n = g.members.length;
  // the dwellings first; the smaller cores are tried when the larger cannot be had
  for (const R of [80, 60, 45, 32]) {
    const core = new Set(mine.filter(m => !m.field && m.at.x !== undefined && dist(m.at, g.home) < R));
    // the ring is for the dwellings: at least half the living yards are in it, or this ring is not worth raising
    const homes = mine.filter(m => g.houses.includes(m.at)).length;
    if (!homes || [...core].filter(m => g.houses.includes(m.at)).length * 2 < homes) continue;
    let poly = null, ok = false;
    for (let round = 0; round < 5; round++) {
      poly = ringOutline([fpRect(g.home.x, g.home.y, 8, 8), ...[...core].flatMap(m => m.rects)]);
      if (poly.length < 3) break;
      // what the ring now cuts: taken in, or the ring is given up
      const segs = poly.map((p, i) => fpSegment(p, poly[(i + 1) % poly.length], 2, FP_GAP));
      const cut = mine.filter(m => !core.has(m) && m.rects.some(r => segs.some(q => fpOverlap(q, r))));
      if (!cut.length) { ok = true; break; }
      for (const m of cut) core.add(m);
    }
    if (!ok || poly.length < 3) continue;
    const { samples, length } = ringSamples(poly);
    if (length > 900) continue;
    // the ring keeps to the village's own land and off the river; on the sea it is not built
    let wet = false, foreign = false;
    const cuts = [];
    for (const p of samples) {
      const c = cellAt(p.x, p.y), t = S.ter[c];
      if (!t || (t === 'w' && !S.bridge[c])) { wet = true; break; }
      if (t === 's') { cuts.push([p.s - RING_STEP / 2, p.s + RING_STEP / 2]); continue; }
      if (!usable(S, c, g)) { foreign = true; break; }
    }
    if (wet || foreign) continue;
    if (others.some(o => insidePoly(poly, o.home)) || theirs.some(r => poly.some((p, i) => fpOverlap(fpSegment(p, poly[(i + 1) % poly.length], 2, FP_GAP), r)))) continue;
    if (g.cemetery && poly.some((p, i) => distanceToSegment(g.cemetery, p, poly[(i + 1) % poly.length]) < 8)) continue;
    // the gates: where the street of the village and the roads and tracks cross the ring; every road gets its gate
    const street = planOf(S, g).street, ways = [];
    const along = (side, p) => { let s0 = 0; for (let i = 0; i < side; i++) s0 += dist(poly[i], poly[(i + 1) % poly.length]); return s0 + dist(poly[side], p); };
    const meet = (a, b, w) => { for (let i = 0; i < poly.length; i++) { const u = poly[i], v = poly[(i + 1) % poly.length], t = lineCrossing(u, v, a, b); if (t !== null) { const p = { x: u.x + (v.x - u.x) * t, y: u.y + (v.y - u.y) * t }; ways.push({ p: { ...p, side: i, s: along(i, p) }, w }); } } };
    if (street) meet(street.a, street.b, 4);
    if (g.geometry?.paths) for (const path of g.geometry.paths) for (let i = 1; i < path.points.length; i++) meet(path.points[i - 1], path.points[i], 3);
    for (const t of S.trails || []) if (!t.trace && (t.level === 'road' || t.level === 'track')) for (let i = 1; i < t.pts.length; i++) meet(t.pts[i - 1], t.pts[i], t.level === 'road' ? 2 : 1);
    const gates = [];
    for (const { p, w } of ways.sort((a, b) => b.w - a.w || a.p.s - b.p.s)) {
      if (S.ter[cellAt(p.x, p.y)] === 's') continue;
      // two crossings close together share a gate; a road farther along than the gate's own width gets its own (m78)
      if (gates.some(q => Math.min(Math.abs(q.s - p.s), length - Math.abs(q.s - p.s)) < (w >= 2 ? RING_GATE / 2 + 2 : 16))) continue;
      if (cuts.some(([c0, c1]) => p.s > c0 - RING_GATE && p.s < c1 + RING_GATE)) continue;
      if (w < 2 && gates.length >= 4) continue; // a track gets a gate while there are few; a road always does
      gates.push(p);
    }
    // no road crosses it: one gate on the side of the fields, or of the home's nearest open ground
    if (!gates.length) {
      const toward = g.fields.length ? g.fields.reduce((m, f) => dist(f, g.home) < dist(m, g.home) ? f : m) : foe.home;
      const p = samples.filter(q => S.ter[cellAt(q.x, q.y)] !== 's').sort((a, b) => dist(a, toward) - dist(b, toward))[0];
      if (p) gates.push(p);
    }
    if (!gates.length) continue;
    const gateCuts = gates.map(q => [q.s - RING_GATE / 2, q.s + RING_GATE / 2]);
    const gateAt = q => { const i = q.side, a = poly[i], b = poly[(i + 1) % poly.length]; return { x: q.x, y: q.y, width: RING_GATE, angle: Math.atan2(b.y - a.y, b.x - a.x) }; };
    // a cut that runs over the start of the outline goes on at its end, and the other way round
    const wrap = [...cuts, ...gateCuts].flatMap(([c0, c1]) => c0 < 0 ? [[0, c1], [length + c0, length]] : c1 > length ? [[c0, length], [0, c1 - length]] : [[c0, c1]]);
    const segments = ringSegments(poly, wrap.sort((a, b) => a[0] - b[0])).filter(q => dist(q.a, q.b) > 1);
    if (!segments.length) continue;
    const posts = segments.reduce((m, q) => m + Math.ceil(dist(q.a, q.b) / 1.55), 0);
    const wood = Math.ceil(posts / K.postsPerWood) + gates.length * K.gateWood, need = K.need + posts * K.postWork;
    // the timber is there and the hands can raise it within a season; else a smaller ring, or later
    if (wood > g.wood || need > n * 18) { if (!cheapest || wood < cheapest) cheapest = wood; continue; }
    const gateList = gates.map(gateAt), first = gateList[0];
    const work = { x: first.x + (g.home.x - first.x) / dist(first, g.home) * 4, y: first.y + (g.home.y - first.y) / dist(first, g.home) * 4 };
    const entrance = { x: first.x, y: first.y };
    if (!usable(S, cellAt(work.x, work.y), g) || !reach(S, g.home.x, g.home.y, work.x, work.y)) continue;
    if (!(dry ||= dryApproaches(S, pending))(g.home, entrance)) continue; // Ф4: the works are reached without a ford
    const layout = { segments, gates: gateList, ring: true, outline: poly, posts, height: 11, threatId: foe.id, threatName: foe.name };
    const site = { kind: 'palisade', ...work, entrance, angle: gateList[0].angle, footprint: { width: length, depth: K.fp[1] }, prog: 0, need, wood, layout };
    if (!siteClear(S, g, site, taken ||= fpTaken(S))) continue; // Ф4: the posts keep off every building and yard
    // Ф4/Ф7: every building, yard and field of the village and of its neighbours that is reached now is reached through
    // the gates once the ring stands, and the neighbours' homes too: the roads go on through the gates
    reached ||= [...others.flatMap(o => o.houses.filter(h => !h.ruined).map(h => ({ home: o.home, way: [h.entrance || h] }))),
      ...g.houses.filter(h => !h.ruined).map(h => ({ home: g.home, way: [h.entrance || h] })),
      ...g.fields.map(f => ({ home: g.home, way: [f] })),
      ...g.builds.filter(b => b.state !== 'ruin' && pointBuilding(b)).map(b => ({ home: g.home, way: [b.entrance || b] })),
      ...others.map(o => ({ home: g.home, way: [o.home] }))].filter(({ home, way }) => way.some(q => dry(home, q)));
    const walled = dryApproaches(S, pending.concat([{ g, segments }]));
    if (!reached.every(({ home, way }) => way.some(q => walled(home, q)))) continue;
    delete g.wallWood;
    return site;
  }
  if (cheapest) g.wallWood = cheapest; else delete g.wallWood; // the timber a ring would want: the village gathers it (jobs)
  return null;
}

function wallCover(g, from) {
  if (!from || !g.home) return false;
  // Ф7: a closed ring covers the village from every side, its gates shut; a single stretch only from the side it faces
  return g.fortifications?.some(wall => wall.ring || wall.segments.some(({ a, b }) => lineCrossing(g.home, from, a, b) !== null));
}

function wallCells(S) {
  if (S._wallCells && S._wallV === S.wallV) return S._wallCells;
  const cells = [];
  for (const g of S.groups) for (const wall of g.fortifications || []) for (const segment of wall.segments) {
    const { a, b } = segment;
    const x0 = (cellAt(Math.min(a.x, b.x) - 6, 0) % N), x1 = (cellAt(Math.max(a.x, b.x) + 6, 0) % N);
    const y0 = (cellAt(0, Math.min(a.y, b.y) - 6) / N) | 0, y1 = (cellAt(0, Math.max(a.y, b.y) + 6) / N) | 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) (cells[y * N + x] ||= []).push(segment);
  }
  S._wallV = S.wallV;
  return S._wallCells = cells;
}
