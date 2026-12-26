/* ---------- КМ9.2 Место выбирает игрок: где ставить то, что велел глава ---------- */
// Astra: «as chief I want to see on the map where the building goes and who carries what from where». A chief who orders
// a granary, a bath, a workshop, a tower, a shrine or a new field is offered two or three places the village's own rule
// allows (placeBy with many, fieldSpots — the same filters and scores, read only), each with its price in words: how far
// from the middle of the village, from timber and from water, whose field it stands by, how good the soil is. The places
// are marked on the map. If he does not choose, the village builds where its rule would (the place is chosen when the
// building is begun, as before). A place chosen and then taken by the time the timber is in: the journal says so and the
// building goes where the rule puts it.
// Only the hero who decides is asked; a world without a playing hero does not change.

const PLACE_KINDS = new Set(['field', 'granary', 'tower', 'workshop', 'bath', 'shrine']);
const PLACE_N = 3;
const STEPS = 16;                // steps in a world unit (a cell of 20 units is 240 m, about 1.35 steps to a metre)
const stepsW = d => { const s = Math.max(50, Math.round(d * STEPS / 50) * 50); return `${s} ${pl(s, 'шаг', 'шага', 'шагов')}`; };
const COMPASS = ['к востоку', 'к юго-востоку', 'к югу', 'к юго-западу', 'к западу', 'к северо-западу', 'к северу', 'к северо-востоку'];
const compassOf = (g, p) => COMPASS[((Math.round(Math.atan2(p.y - g.home.y, p.x - g.home.x) / (Math.PI / 4)) % 8) + 8) % 8];

/* --- the places --- */
// the open land fieldSpot would weigh, best first, the same filters and value, and its strip fits; read only
function fieldSpots(S, g, n) {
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
    if (out.some(s => dist(s, o) < PLACE_APART)) continue;
    const shape = fieldStrip(S, o.c, o, o.strip.angle, o.strip.yard, layout.type);
    if (fieldFits(S, g, o, shape)) out.push({ kind: 'field', x: o.x, y: o.y, c: o.c, fert: o.t === 'r' ? 1 : 0.6, prog: 0, need: 40, strip: shape, ford: o.ford ? 1 : 0 });
  }
  return out;
}
function placeSpots(S, g, k) {
  if (!PLACE_KINDS.has(k) || !g.home) return [];
  if (k === 'field') return fieldSpots(S, g, PLACE_N);
  return placeBy(S, g, k, g.home, PLACE_N) || [];
}
// the price of a place, in words
function placeWords(S, g, k, p) {
  const out = [], fc = nearestForest(S, p, g, false);
  out.push(`до середины деревни ${stepsW(dist(p, g.home))}`);
  if (fc != null && k !== 'field') out.push(`до строевого леса ${stepsW(dist(p, cellCenter(fc)))}`);
  let w = riverDist(S, p.x, p.y);
  for (const b of g._buildingViews.well || []) if (!b.dry) w = Math.min(w, dist(p, b));
  for (const sp of S.springs || []) if (!sp.dry) w = Math.min(w, dist(p, sp));
  if (w < 400 && k !== 'field') out.push(`до воды ${stepsW(w)}`);
  const f = g.fields.filter(x => x.c !== p.c).reduce((b, x) => (!b || dist(x, p) < dist(b, p) ? x : b), null), O = f && f.owner && S._a.get(f.owner);
  if (k === 'granary' && f) out.push(`до ближнего поля ${stepsW(dist(p, f))}`);
  else if (f && dist(f, p) < 30) out.push(O ? `рядом поле ${nameCase(O, 'genitive')}` : 'рядом общее поле');
  if (k === 'workshop' && g.stoneCell != null) out.push(`до камня ${stepsW(dist(p, cellCenter(g.stoneCell)))}`);
  if (k === 'field') { out.push(p.fert >= 1 ? 'земля жирная, пойменная' : 'земля средняя, луговая'); if (p.ford) out.push('пахарям ходить вброд'); }
  return out;
}
function placeLabel(S, g, p) {
  const d = dist(p, g.home);
  return d < 24 ? 'у самой середины деревни' : `${compassOf(g, p)} от середины${riverDist(S, p.x, p.y) < 40 ? ', у реки' : ''}`;
}

/* --- the question, when the chief has ordered --- */
function askPlace(S, a, g, B) {
  if (!deciding(S, a) || !PLACE_KINDS.has(B.k) || B.at || askOpen(S, 'place')) return;
  const ps = placeSpots(S, g, B.k); if (ps.length < 2) return; // one place or none: nothing to choose
  const keys = ['a', 'b', 'c'], opts = [], spots = [];
  ps.forEach((p, i) => {
    opts.push([keys[i], `${i + 1}. ${ucFirst(placeLabel(S, g, p))}`, `${ucFirst(placeWords(S, g, B.k, p).join('; '))}.${i ? '' : ' Так решили бы старшие.'}`]);
    spots.push({ opt: keys[i], n: i + 1, x: Math.round(p.x), y: Math.round(p.y) });
  });
  ask(S, 'place', {
    g2: g.id, o: B.o, bk: B.k, def: 'a', spots, sites: ps,
    title: `Где ставить ${BUILD_ACC[B.k]}?`,
    why: [`места отмечены на карте цифрами ${ps.map((_, i) => i + 1).join(', ')}`, B.k === 'field' ? 'поле займут, как только оттает и дойдут руки' : 'место держат до начала стройки; займут его раньше — поставят, где решат старшие', 'не выберете — поставят, где решат старшие'],
    opts
  });
}
function placeResolve(S, a, x, opt, late, said) {
  const B = S.hero.build, g = S._g.get(x.g2), i = ['a', 'b', 'c'].indexOf(opt), p = x.sites && x.sites[i];
  if (!B || B.o !== x.o || B.begun || !g || !g.home) return said('Поздно: стройку уже начали или отменили', false);
  if (late) return said('Место выберут старшие');
  if (!p) return said('Такого места нет', false);
  B.at = p; const Pl = S.hero.placed || (S.hero.placed = {}); Pl[B.k] = (Pl[B.k] || 0) + 1;
  const O = orderOpen(S, o => o.n === B.o), word = placeLabel(S, g, p);
  if (O) { O.at = { x: p.x, y: p.y, n: i + 1, word }; O.h.push([S.tick, O.st, `место выбрано: ${word}`]); if (O.h.length > ORD_HIST) O.h.shift(); O.ch = S.tick; }
  return said(`${ucFirst(BUILD_NOM[B.k])} поставят на месте ${i + 1}: ${word}`);
}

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
