/* ---------- КМ9.2 Место выбирает игрок: земля под то, что велел глава ---------- */
// Astra: «as chief I want to see on the map where the building goes and who carries what from where». For a while the
// village offered three numbered places in a card; now there is one way to build (Фаза А, docs/HERO.md): the chief sets the
// building down on the ground himself (58-town-raise, «Строить»), and this file keeps what stands behind it: the open land
// a field may take, and the place he chose — held till the building is begun, and said aloud in the journal if the ground
// is taken by then (the building goes where the village's rule puts it).
const COMPASS = ['к востоку', 'к юго-востоку', 'к югу', 'к юго-западу', 'к западу', 'к северо-западу', 'к северу', 'к северо-востоку'];
const compassOf = (g, p) => COMPASS[((Math.round(Math.atan2(p.y - g.home.y, p.x - g.home.x) / (Math.PI / 4)) % 8) + 8) % 8];

/* --- the places --- */
// the open land fieldSpot would weigh, best first, the same filters and value, and its strip fits; read only
function fieldSpots(S, g, n, apart = PLACE_APART) {
  if (seasonOf(S.tick, S.climate) === 0) return [];
  const layout = villageLayout(S, g), hc = cellAt(g.home.x, g.home.y), ci = hc % N, cj = Math.floor(hc / N), all = [];
  for (let dj = -8; dj <= 8; dj++) for (let di = -8; di <= 8; di++) {
    const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= N || j >= N) continue;
    const c = j * N + i, t = S.ter[c]; if ((t !== 'r' && t !== 'g') || S.forest[c] >= FOREST.stumps || S.occ[c] || (S.own && S.own[c] && S.own[c] !== g.id)) continue;
    const x = i * CS + 10, y = j * CS + 10, d = Math.hypot(x - g.home.x, y - g.home.y), p = { x, y };
    if (riverDist(S, x, y) < 28 || onMonument(S, x, y) || dreadAt(S, x, y, 40)) continue;
    if (d > 186 || !streetClear(g, p, 10) || townKeepsOut(S, p)) continue;
    const strip = fieldPlan(g, layout, p); if (!strip) continue;
    const sx = Math.cos(strip.angle), sy = Math.sin(strip.angle); let adj = 0;
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (i + ox < 0 || i + ox >= N || j + oy < 0 || j + oy >= N || S.occ[c + ox + oy * N] !== g.id) continue;
      adj += 0.12 + 0.45 * Math.abs(ox * sx + oy * sy);
    }
    const ford = fordOnWay(S, g.home, p);
    all.push({ v: (t === 'r' ? 1 : 0.6) * 2 - d / 110 + adj + strip.fit - (S.road[c] ? 1 : 0) - (ford ? 1.5 : 0), c, x, y, t, strip, ford, k: all.length });
  }
  all.sort((p, q) => q.v - p.v || p.k - q.k);
  const out = [];
  for (const o of all) {
    if (out.length >= n) break;
    if (out.some(s => dist(s, o) < apart)) continue;
    const shape = fieldStrip(S, o.c, o, o.strip.angle, o.strip.yard, layout.type);
    if (fieldFits(S, g, o, shape)) out.push({ kind: 'field', x: o.x, y: o.y, c: o.c, fert: o.t === 'r' ? 1 : 0.6, prog: 0, need: 40, strip: shape, ford: o.ford ? 1 : 0 });
  }
  return out;
}
// where it is, in a word, for the journal
const placeLabel = (S, g, p) => (dist(p, g.home) < 24 ? 'у самой середины деревни' : `${compassOf(g, p)} от середины${riverDist(S, p.x, p.y) < 40 ? ', у реки' : ''}`);

/* --- heroBuildSite: the chosen place, if it is still free --- */
function placeTake(S, g, B) {
  const p = B.at; if (!p) return null;
  if (B.k === 'field') {
    if (seasonOf(S.tick, S.climate) === 0) return null;
    const c = p.c, t = S.ter[c];
    const free = (t === 'r' || t === 'g') && S.forest[c] < FOREST.stumps && !S.occ[c] && !(S.own && S.own[c] && S.own[c] !== g.id) && fieldFits(S, g, p, p.strip);
    if (!free) { placeLost(S, B, 'поле там уже не поднять'); return null; }
    const site = { kind: 'field', x: p.x, y: p.y, c, fert: p.fert, prog: 0, need: 40, strip: p.strip };
    forestLand(S, c, FOREST.open); S.occ[c] = g.id; if (S.own) S.own[c] = g.id; site.owner = g.land === 'private' ? g.leader : null; // as fieldSpot
    return site;
  }
  return JSON.parse(JSON.stringify(p));
}
// beginSite refused the chosen place though timber, stone and the season allow: the ground is taken
function placeGround(S, g, site) {
  const K = BUILD_KINDS[site.kind] || {};
  const vt = g.veto && g.veto['build:' + site.kind]; if (vt && vt.until > S.tick) return false; // КМ9.4: the veche said no, the ground is not the matter
  return g.wood >= (site.wood ?? K.wood ?? 0) && (g.stone || 0) >= (K.stone || 0) && !g.site
    && buildAllowed(S, g, site, constructionSeason(S, g), buildingPhases(site.kind)?.[0][0]) && !(K.window && buildWindow(S, g) < K.window);
}
function placeLost(S, B, why) {
  B.at = null;
  const O = orderOpen(S, o => o.n === B.o);
  if (O) { O.h.push([S.tick, O.st, `выбранное место пропало: ${why}; поставят, где решат старшие`]); if (O.h.length > ORD_HIST) O.h.shift(); O.ch = S.tick; delete O.at; O.lost = 1; }
}
