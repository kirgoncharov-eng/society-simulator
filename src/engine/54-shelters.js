/* ---------- shelters: lean-tos of the families still without a roof (from householdsMonth) ---------- */
// The first families of a new village, and any family that has no house and nobody to lodge with, sleep in a lean-to of
// poles, branches and turf (шалаш) until their house stands: at the back of the yard they will build on, else at the edge
// of the village. It is pulled down when the family has a roof. (Early medieval settlers' temporary shelters: the
// sunken and post-built huts of the first years at West Stow and Mucking.) A shelter changes where the family sleeps and
// starts its day; it adds no cold or sickness.
const SHELTER = { width: 4, depth: 3 };

function sheltersMonth(S, g, roofless) {
  const list = g.shelters || [];
  const heads = new Map(roofless.map(([k, ms]) => [k, ms]));
  // pulled down when the family has a roof (its own house or a place with kin) or has gone
  const keep = list.filter(sh => heads.has(sh.head));
  const blocked = shelterBlocks(S, g);
  for (const sh of keep) if (blocked(sh)) Object.assign(sh, shelterSpot(S, g, sh.head, keep, blocked) || {}); // a site began over it
  let made = 0;
  for (const [k, ms] of heads) {
    let sh = keep.find(x => x.head === k);
    if (!sh) {
      const at = shelterSpot(S, g, k, keep, blocked); if (!at) continue;
      sh = { id: (S.shelterId = (S.shelterId || 0) + 1), head: k, t: S.tick, ...at };
      keep.push(sh); made++;
    }
    for (const m of ms) m.shelter = sh.id;
  }
  for (const id of g.members) { const a = S._a.get(id); if (a && a.house) a.shelter = null; }
  if (keep.length) g.shelters = keep; else delete g.shelters; // delete, not undefined: the key order must survive save/load
  if (!made) return;
  const Z = shelterStats(S); Z.made += made; Z.most = Math.max(Z.most, keep.length);
  // the chronicle: once, when a village first lives in lean-tos
  if (!g.shelterNote) {
    g.shelterNote = S.tick;
    const p = keep[0], n = keep.length;
    note(S, 'house', `${n > 1 ? `${n} ${pl(n, 'семья', 'семьи', 'семей')}` : 'Семья'} в «${g.name}» ${n > 1 ? 'живут' : 'живёт'} в шалашах, пока ставят дома`, p.x, p.y, g.hue,
      { why: sent(['изба строится месяцами, а спать надо сегодня', 'шалаш из жердей, ветвей и дёрна ставят за день в глубине будущего двора']), gs: [g.id] });
  }
}
function shelterStats(S) { return S.stats.shelters || (S.stats.shelters = { made: 0, most: 0 }); }
// what a lean-to must keep off: houses, yards' buildings, buildings and the site being built
function shelterBlocks(S, g) {
  const taken = fpTaken(S), site = g.site && Number.isFinite(g.site.x) && BUILD_KINDS[g.site.kind] ? buildContours(g.site, 1) : [];
  return sh => { const R = fpRect(sh.x, sh.y, SHELTER.width, SHELTER.depth, sh.angle, 1); return !fpClear(S, [R], { taken }) || site.some(Q => fpOverlap(R, Q)); };
}
// where: behind the house being built for this family; else at the back of a free lot; else on free dry ground at the
// edge of the village. Never on a lot's front, a street or in the water.
function shelterSpot(S, g, head, others, blocked) {
  const dry = siteApproach(S), near = p => others.some(o => o.head !== head && dist(o, p) < 7);
  const ok = p => siteLand(S, p.x, p.y) && !near(p) && !blocked({ ...p }) && dry(g.home, p);
  const behind = (p, back) => { const d = backDir(p), r = { x: p.x + d.x * back, y: p.y + d.y * back, angle: p.angle || 0, why: 'двор' }; return ok(r) ? r : null; };
  const site = g.site && g.site.kind === 'house' && g.site.forH === head ? g.site : null;
  if (site) { const r = behind(site, ((site.footprint?.depth) || 10) / 2 + 9); if (r) return r; }
  const T = g.town;
  if (T && T.streets.length) {
    const taken = fpTakenCached(S);
    const free = T.lots.filter(l => townLotFree(g, l)).sort((a, b) => townRank(a) - townRank(b) || a.id - b.id);
    // families take the lots in turn from the square, one lean-to to a lot
    for (const l of free) {
      const p = townLotSite(S, g, T, l, 10, 10, taken); if (!p) continue;
      const r = behind(p, 5 + 9); if (r) return r;
    }
  }
  for (let ring = 0; ring < 3; ring++) for (let k = 0; k < 12; k++) {
    const a = (k + (head % 12)) / 12 * 2 * Math.PI + ring * 0.26, r = 26 + ring * 10;
    const p = { x: g.home.x + Math.cos(a) * r, y: g.home.y + Math.sin(a) * r, angle: a + Math.PI / 2, why: 'край' };
    if (!(g.town && townLotHit(g, p, 3)) && ok(p)) return p;
  }
  return null;
}
// where a person sleeps and starts the day: the house, else the family's lean-to, else the middle of the village
function roofOf(g, a, h) {
  if (h && !h.ruined) return h;
  const sh = a.shelter && g.shelters?.find(s => s.id === a.shelter);
  return sh || g.home;
}
// for the page: the lean-tos of a village, who sleeps in each and since when
function sheltersView(S, g) {
  return (g?.shelters || []).map(sh => {
    const H = S._a.get(sh.head), people = g.members.map(id => S._a.get(id)).filter(m => m && m.shelter === sh.id);
    return { id: sh.id, x: sh.x, y: sh.y, angle: sh.angle, width: SHELTER.width, depth: SHELTER.depth, since: sh.t, where: sh.why,
      head: H ? H.name : null, headId: sh.head, people: people.map(m => ({ id: m.id, name: m.name, age: Math.floor(m.age) })) };
  });
}
