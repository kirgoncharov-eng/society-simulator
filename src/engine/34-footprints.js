/* ---------- Ф4: a building takes its real ground — footprints that do not overlap and do not stand in water ---------- */
// A site used to be checked as a point with a radius: the centre of a new house kept clear of other centres. A long
// house, a hall, a store-room behind the house or a pier that reaches inland have contours larger than that radius,
// and they overlapped their neighbours or reached into the river. Every place is now checked by the turned rectangle
// it will take when built: on dry ground (a bridge over its own river cells, a pier over its own sea cell), clear of
// every house, outbuilding, building and building site of every village by a step (FP_GAP). The same geometry as the
// smoke test's physical check (tools/physical-check.mjs): width along the building's angle, depth across it.
const FP_GAP = 1;
function fpRect(x, y, width, depth, angle = 0, gap = 0) {
  const u0 = Math.cos(angle), u1 = Math.sin(angle), w = width / 2 + gap, d = depth / 2 + gap;
  const dx = w * Math.abs(u0) + d * Math.abs(u1), dy = w * Math.abs(u1) + d * Math.abs(u0);
  return { x, y, u0, u1, w, d, minX: x - dx, maxX: x + dx, minY: y - dy, maxY: y + dy };
}
function fpSegment(a, b, depth, gap = 0) {
  return fpRect((a.x + b.x) / 2, (a.y + b.y) / 2, Math.hypot(b.x - a.x, b.y - a.y), depth, Math.atan2(b.y - a.y, b.x - a.x), gap);
}
// separating axes of two turned rectangles; touching is not overlapping
function fpOverlap(a, b) {
  if (a.maxX <= b.minX || b.maxX <= a.minX || a.maxY <= b.minY || b.maxY <= a.minY) return false;
  const dx = b.x - a.x, dy = b.y - a.y;
  const r = (p, x, y) => p.w * Math.abs(p.u0 * x + p.u1 * y) + p.d * Math.abs(-p.u1 * x + p.u0 * y);
  for (const [x, y] of [[a.u0, a.u1], [-a.u1, a.u0], [b.u0, b.u1], [-b.u1, b.u0]])
    if (Math.abs(dx * x + dy * y) >= r(a, x, y) + r(b, x, y) - 1e-8) return false;
  return true;
}
// the map cells a contour touches
function fpCells(r) {
  const out = [];
  for (let j = Math.max(0, Math.floor(r.minY / CS)); j <= Math.min(N - 1, Math.floor(r.maxY / CS)); j++)
    for (let i = Math.max(0, Math.floor(r.minX / CS)); i <= Math.min(N - 1, Math.floor(r.maxX / CS)); i++)
      if (fpOverlap(r, fpRect((i + 0.5) * CS, (j + 0.5) * CS, CS, CS))) out.push(j * N + i);
  return out;
}
const fpSize = (b, kind) => {
  const K = BUILD_KINDS[kind];
  return [b.footprint?.width ?? b.width ?? K?.fp[0], b.footprint?.depth ?? b.depth ?? K?.fp[1]];
};
// the contours of a standing house with its outbuildings, or of a standing building
function houseContours(h, gap = 0) {
  const [w, d] = fpSize(h, h.kind || 'house'), out = [fpRect(h.x, h.y, w, d, h.angle ?? 0, gap)];
  for (const o of yardLayout(h).out) out.push(fpRect(o.x, o.y, o.width, o.depth, o.angle ?? 0, gap));
  return out;
}
function buildContours(b, gap = 0) {
  const [w, d] = fpSize(b, b.kind);
  if (!Number.isFinite(w) || !Number.isFinite(d)) return [];
  if (b.kind === 'bridge' && b.approaches?.length === 2) return [fpSegment(b.approaches[0], b.approaches[1], d, gap)];
  if (b.kind === 'palisade') { const s = b.segments || b.layout?.segments; if (s?.length) return s.map(({ a, b: e }) => fpSegment(a, e, d, gap)); }
  return [fpRect(b.x, b.y, w, d, b.angle ?? 0, gap)];
}
// the yard behind a house, kept for its store-room, byre and an extra room: nothing else is put there but what the
// family builds on it, or a married child's house in the parents' yard
function houseYard(h) {
  const d = backDir(h), [w, dp] = fpSize(h, h.kind || 'house');
  return fpRect(h.x + d.x * (dp / 2 + 6), h.y + d.y * (dp / 2 + 6), Math.max(w, 15), 12, h.angle ?? 0);
}
// A conservative rotated hull covers the seeded margins of the cultivated strip.
function fieldContour(f, strip = f.strip, gap = 0) {
  return fpRect(f.x, f.y, strip?.length ?? 18, strip?.width ?? 14, strip?.angle ?? 0, gap);
}
// what a building site will take when it is done (null: nothing new on the ground)
function siteContours(S, g, st, gap = 0) {
  if (!st) return null;
  const k = st.kind;
  if (k === 'house') { const [w, d] = BUILD_KINDS[st.hk || 'house'].fp; return [fpRect(st.x, st.y, w, d, st.angle ?? 0, gap)]; }
  const h = (k === 'rebuild' || k === 'extend' || k === 'yardOut' || k === 'repair') && st.hid !== undefined ? houseOf(g, st.hid) : k === 'repair' && st.idx !== undefined ? g.houses[st.idx] : null;
  if (k === 'rebuild' && h) { const [w, d] = BUILD_KINDS[st.hk].fp; return houseContours({ ...h, x: st.nx ?? h.x, y: st.ny ?? h.y, footprint: { width: w, depth: d } }, gap); }
  if (k === 'extend' && h) { const p = shiftPlace(h, backDir(h), EXT_DEPTH / 2); return houseContours({ ...h, x: p.x, y: p.y, footprint: { width: h.footprint?.width ?? 10, depth: (h.footprint?.depth ?? 10) + EXT_DEPTH } }, gap); }
  if (k === 'yardOut' && h) return houseContours({ ...h, out: { ...(h.out || {}), [st.part]: S.tick } }, gap).slice(1);
  if (k === 'repair' && h) return houseContours(h, gap);
  if (k === 'field' || k === 'clear') return [fieldContour(st, st.strip, gap)];
  if (k === 'fboat' || k === 'upkeep' || k === 'mend' || !BUILD_KINDS[k]) return null;
  return buildContours({ ...st, layout: st.layout, segments: st.layout?.segments }, gap);
}
// the ground taken on the island now: a cell index of contours with their owners
function fpTaken(S) {
  const cells = new Map(), add = (r, owner, yard = false) => { for (const c of fpCells(r)) (cells.get(c) || cells.set(c, []).get(c)).push({ r, owner, yard }); };
  for (const g of S.groups) {
    if (!g.home || g.dead) continue;
    for (const h of g.houses) if (!h.ruined) { for (const r of houseContours(h)) add(r, h); if (h.angle !== undefined) add(houseYard(h), h, true); }
    for (const b of g.builds) if (b.state !== 'ruin') for (const r of buildContours(b)) add(r, b);
    for (const f of g.fields) add(fieldContour(f), f);
    if (S.hero && S.hero.raise && S.hero.raise.site && S.hero.raise.site.g === g.id) for (const r of buildContours(S.hero.raise.site)) add(r, S.hero.raise.site); // «Строю сам»: the hero's own site (58-raise)
    if (g.site) for (const r of siteContours(S, g, g.site) || []) add(r, g.site.hid !== undefined ? houseOf(g, g.site.hid) || g.site : g.site);
  }
  return cells;
}
// a candidate scan looks at the ground many times in a row: it is read once while nothing has been built or begun
function fpTakenCached(S) {
  let key = S.tick;
  for (const g of S.groups) if (g.home && !g.dead) key = key * 31 + g.houses.length * 7 + g.builds.length * 13 + g.fields.length * 17 + (g.site ? g.site.started + 1 : 0) | 0;
  if (S.hero && S.hero.raise) key += S.hero.raise.site ? S.hero.raise.n * 1000003 : 0.5;
  if (S._fpTaken?.key !== key) S._fpTaken = { key, cells: fpTaken(S) };
  return S._fpTaken.cells;
}
// may these contours be built: dry ground (wet(c) allows a cell of water) and nothing else there but `skip`
function fpClear(S, rects, { skip = null, wet = null, taken = null, yards = true, skipYard = null } = {}) {
  const cells = taken || fpTaken(S);
  for (const r of rects) {
    if (r.minX < 0 || r.minY < 0 || r.maxX > N * CS || r.maxY > N * CS) return false;
    for (const c of fpCells(r)) {
      const t = S.ter[c];
      if ((t === 'w' || t === 's') && !(wet && wet(c))) return false;
      for (const o of cells.get(c) || []) if (o.owner !== skip && (yards || !o.yard) && !(o.yard && o.owner === skipYard) && fpOverlap(r, o.r)) return false;
    }
  }
  return true;
}
const fpWet = st => st.kind === 'bridge' ? c => (st.cells || []).includes(c) : st.kind === 'pier' ? c => c === st.water : null;
// a site is begun only on ground it can take (from beginSite); FP_GAP keeps a step between neighbours
function fpStats(S) { return S.stats.footprint || (S.stats.footprint = { ok: {}, no: {} }); }
function siteClear(S, g, st, taken) {
  const rects = siteContours(S, g, st, FP_GAP);
  if (!rects) return true;
  const own = st.hid !== undefined ? houseOf(g, st.hid) : st.kind === 'repair' && st.idx !== undefined ? g.houses[st.idx] : null;
  const parent = st.parentH !== undefined ? houseOf(g, st.parentH) : null; // a married child builds in the parents' yard
  // a new building keeps off the yards; work on a yard that already stands is checked against buildings only
  // an outbuilding is set clear of its own house too: only the house's other outbuildings, laid out anew, are skipped
  const body = st.kind === 'yardOut' && own ? houseContours(own)[0] : null;
  const ok = !(body && rects.some(r => fpOverlap(r, body))) &&
    fpClear(S, rects, { skip: own, skipYard: parent, wet: fpWet(st), taken, yards: !YARD_WORKS.has(st.kind) && st.kind !== 'repair' }), F = fpStats(S), k = st.kind === 'yardOut' ? st.part : st.kind === 'rebuild' ? 'rebuild:' + st.hk : st.kind;
  (ok ? F.ok : F.no)[k] = ((ok ? F.ok : F.no)[k] || 0) + 1;
  return ok;
}
// the first ruin of the village that can be put back up where it stood (from jobs): a ruin whose ground has since been
// taken by another building is left to be taken apart for its timber
function ruinSite(S, g) {
  let taken = null;
  for (let idx = 0; idx < g.houses.length; idx++) {
    const hh = g.houses[idx];
    if (!hh.ruined) continue;
    const site = { kind: 'repair', idx, x: hh.x, y: hh.y, angle: hh.angle, footprint: hh.footprint, prog: 0, need: 20 };
    if (siteClear(S, g, site, taken ||= fpTaken(S))) return site;
  }
  return null;
}
