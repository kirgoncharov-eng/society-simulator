/* ---------- Б8 (Claude): what plan a village keeps and who settles where in it ---------- */
// The shape of a village follows its people and its place (Roberts 1996, *Landscapes of Settlement*; Hamerow 2002):
// a street along a road or a river; a row along the shore where people live by their boats; a cluster round a well and
// a green where one kin holds together; a ring with an open middle where danger is near and cattle is penned at night
// (the Rundling); scattered farmsteads where land is private and the times are quiet. Within it, who lives where is
// social: the ruler's kin by the middle, kin next to kin, newcomers on the edge, people of another folk or faith at their
// own end, fishers by the boats. The plan type is data for the geometry of the plots (Б8, Codex); until it lands, the
// choice of a plot among the street's places already follows the quarters and the type's pull (compact, spread, shore).
const PLAN_KIND = {
  street: { word: 'улица', how: 'дворы встают вдоль дороги' },
  shore: { word: 'ряд вдоль берега', how: 'рыбаки ставят дома вдоль берега, у своих лодок' },
  cluster: { word: 'кучевая деревня', how: 'род держится вместе: дворы теснятся вокруг колодца и луга' },
  ring: { word: 'круговая деревня', how: 'опасно и есть скот: дворы встают кругом, скот на ночь загоняют в середину' },
  hamlets: { word: 'хутора', how: 'земля своя и вокруг мирно: семьи ставят дворы порознь, у своих полей' }
};
const QUARTER_WORD = { center: 'у середины деревни, рядом с вождём', kin: 'рядом с родней', edge: 'на краю: пришлые', people: 'на своём конце, среди своего народа', shore: 'у берега, у лодок', any: '' };
function quarterStats(S) { return S.stats.quarter || (S.stats.quarter = { plans: {}, changes: 0, zone: {}, kinDist: [0, 0], randDist: [0, 0] }); }
// how strongly each plan fits the village now, with the reasons
function planScores(S, g) {
  const mem = g.members.map(id => S._a.get(id)).filter(Boolean), n = mem.length || 1, adults = mem.filter(a => a.age >= 16);
  // how much one kin holds the village: the share of adults from its biggest line
  const lines = new Map(); for (const a of adults) { const l = linOf(S, a); if (l) lines.set(l, (lines.get(l) || 0) + 1); }
  const founders = adults.length >= 3 ? Math.max(0, ...lines.values()) / adults.length : 0;
  const shoreNear = g.landing && Math.hypot(g.landing.x - g.home.x, g.landing.y - g.home.y) < 110;
  const riverNear = riverDist(S, g.home.x, g.home.y) < 120, threat = g.threat || 0, herd = (g.goats || 0) / n;
  const sc = {
    street: [0.6 + (riverNear ? 0.3 : 0) + (g.plan && g.plan.toward ? 0.2 : 0) + (g.origin === 'colonists' || g.origin === 'traders' ? 0.4 : 0) + (n >= 40 ? 0.3 : 0), riverNear ? 'вдоль реки' : 'вдоль дороги'],
    shore: [(g.origin === 'fishers' ? 1.6 : 0) + (shoreNear ? 0.8 : -9) + Math.min(1, (g.fboats || 0) / 3), 'деревня живёт морем'],
    cluster: [(founders >= 0.4 ? 1.2 : founders >= 0.25 ? 0.6 : 0) + (g.origin === 'exiles' ? 0.4 : 0) + (g.land !== 'private' ? 0.3 : 0) + (n < 30 ? 0.2 : 0), `${Math.round(founders * 100)} % взрослых — из одного рода`],
    ring: [(threat > 0.5 ? 1.2 : threat > 0.3 ? 0.5 : 0) + (herd >= 0.5 ? 0.8 : herd >= 0.25 ? 0.3 : 0) + (g.origin === 'refugees' ? 0.9 : 0), threat > 0.3 ? 'соседи опасны' : g.origin === 'refugees' ? 'беглецы помнят войну' : 'скота много'],
    hamlets: [g.land === 'private' && threat < 0.2 && n >= 10 ? 1 + (g.room === undefined ? 0.2 : g.room * 0.6) : 0, 'земля поделена, вокруг мирно']
  };
  return sc;
}
function bestPlan(sc, g) {
  let best = null; for (const k of Object.keys(PLAN_KIND)) { const v = sc[k][0] + hash01(g.id * 7 + k.length) * 0.05; if (!best || v > best[1]) best = [k, v]; }
  return best;
}
// the first plan at founding; later the village changes its plan only for a real and lasting reason (three years)
function planYear(S, g) {
  if (!g.home) return;
  const sc = planScores(S, g), [k, v] = bestPlan(sc, g), Q = quarterStats(S);
  if (!g.planType) {
    g.planType = k; g.planSince = S.tick; g.planWhy = sc[k][1]; Q.plans[k] = (Q.plans[k] || 0) + 1;
    note(S, 'plan', `«${g.name}» строится: ${PLAN_KIND[k].word}`, g.home.x, g.home.y, g.hue, { why: sent([PLAN_KIND[k].how, sc[k][1]]), gs: [g.id] });
    return;
  }
  if (k === g.planType || v < sc[g.planType][0] + 1) { g.planNext = null; return; }
  if (!g.planNext || g.planNext.k !== k) { g.planNext = { k, t: S.tick }; return; }
  if (S.tick - g.planNext.t < 360 * 3) return;
  const old = g.planType; g.planType = k; g.planSince = S.tick; g.planWhy = sc[k][1]; g.planNext = null; Q.changes++;
  log(S, 'plan', `«${g.name}» перестраивается: была ${PLAN_KIND[old].word}, новые дворы встают иначе — ${PLAN_KIND[k].word}`, g.home.x, g.home.y, g.hue, { why: sent([PLAN_KIND[k].how, sc[k][1], 'старые дворы стоят, где стояли']), gs: [g.id] });
}
// where a family wants its new yard: returns { zone, anchor (a house id), why }
function quarterFor(S, g, ms, H) {
  const L = S._a.get(g.leader), houseOfA = a => { const h = a && a.group === g.id && houseOf(g, a.house); return h && !h.ruined ? h : null; };
  if (L && ms.some(m => m === L || kin(m, L))) return { zone: 'center', why: QUARTER_WORD.center };
  // kin: the parents' or a sibling's house, else anyone of the same line
  for (const m of ms) {
    for (const pid of [m.father, m.mother]) { const h = houseOfA(S._a.get(pid)); if (h) return { zone: 'kin', anchor: h.id, why: QUARTER_WORD.kin }; }
  }
  for (const m of ms) {
    const sib = g.members.map(id => S._a.get(id)).find(o => o && o !== m && !ms.includes(o) && ((m.father && o.father === m.father) || (m.mother && o.mother === m.mother)) && houseOfA(o));
    if (sib) return { zone: 'kin', anchor: houseOfA(sib).id, why: QUARTER_WORD.kin };
  }
  // another people or faith than most of the village: their own end, by those like them
  const own = peopleOfA(S, H), faithful = H.faith && g.faith && H.faith !== g.faith;
  if ((own && g.people && own !== g.people) || faithful) {
    const like = g.members.map(id => S._a.get(id)).find(o => o && !ms.includes(o) && houseOfA(o) && (faithful ? o.faith === H.faith : peopleOfA(S, o) === own));
    if (like) return { zone: 'people', anchor: houseOfA(like).id, why: QUARTER_WORD.people };
  }
  if (ms.some(m => m.job === 'fish') && g.landing) return { zone: 'shore', why: QUARTER_WORD.shore };
  // newcomers: came in the last five years and have nobody here
  if (H.joined && S.tick - H.joined < 360 * 5 && !(H.home0 && H.home0.g === g.id)) return { zone: 'edge', why: QUARTER_WORD.edge };
  const line = linOf(S, H), sameLine = line && g.members.map(id => S._a.get(id)).find(o => o && !ms.includes(o) && o.lin === line && houseOfA(o));
  if (sameLine) return { zone: 'kin', anchor: houseOfA(sameLine).id, why: QUARTER_WORD.kin };
  return { zone: 'any', why: '' };
}
// the place among the street's plots that suits the family's quarter and the village's plan
function plotChoice(S, g, q, depth) {
  const plan = planOf(S, g), anchor = q && q.anchor && houseOf(g, q.anchor), Q = quarterStats(S);
  const live = livingHouses(g), cands = [];
  for (let k = 0; k < 32; k++) {
    const p = plotPos(g, k);
    if (!p || !plotOk(S, g, p) || !lineOnLand(S, p.entrance, p.frontage)) continue;
    if (g.fortifications?.some(w => w.segments.some(({ a, b }) => lineCrossing(p.entrance, p.frontage, a, b) !== null))) continue;
    cands.push(p);
  }
  if (!cands.length) return null;
  const dHome = p => Math.hypot(p.x - g.home.x, p.y - g.home.y), nearest = p => live.reduce((m, h) => Math.min(m, dist(h, p)), 1e9);
  const score = p => {
    let v = 0;
    const z = q ? q.zone : 'any';
    if (z === 'center') v -= dHome(p);
    else if (z === 'edge') v += dHome(p) * 0.6;
    else if ((z === 'kin' || z === 'people') && anchor) v -= dist(anchor, p) * 1.2;
    else if (z === 'shore' && g.landing) v -= dist(g.landing, p);
    else v -= dHome(p) * 0.3; // otherwise the next free place from the middle, as before
    const t = g.planType;
    if (t === 'cluster' && live.length) v -= nearest(p) * 0.5;
    else if (t === 'hamlets' && live.length) v += Math.min(60, nearest(p)) * 0.5;
    else if (t === 'shore' && g.landing && z !== 'shore') v -= dist(g.landing, p) * 0.4;
    return v;
  };
  let best = cands[0], bv = score(best); for (const p of cands.slice(1)) { const v = score(p); if (v > bv) { bv = v; best = p; } }
  // for the audit: how close to its kin a family settles, against a place picked blindly from the same list
  if (anchor && q.zone === 'kin') { Q.kinDist[0] += dist(anchor, best); Q.kinDist[1]++; const r = cands[Math.floor(hash01(S.tick + g.id) * cands.length) % cands.length]; Q.randDist[0] += dist(anchor, r); Q.randDist[1]++; }
  return { kind: 'house', ...best, prog: 0, need: BUILD_KINDS.house.need, zone: q ? q.zone : 'any' };
}
// for the observer
function planView(S, g) {
  if (!g || !g.planType) return null;
  return { type: g.planType, word: PLAN_KIND[g.planType].word, how: PLAN_KIND[g.planType].how, why: g.planWhy, since: g.planSince, next: g.planNext ? g.planNext.k : null };
}
