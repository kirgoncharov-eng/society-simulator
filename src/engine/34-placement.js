/* ---------- site choice by land, access and the needs of the building ---------- */
// does the straight way between two points run over the river (a bridge's cells count as dry)
function riverBetween(S, a, b) {
  return !visitLine(a, b, CS, N, c => S.ter[c] !== 'w' || !!S.bridge[c]);
}
// many > 0 (КМ9.2, the hero chief chooses the place): up to `many` places, the first the one placeBy would choose,
// the others at least PLACE_APART apart — the same rules, read only
function placeBy(S, g, kind, focus = g.home, many = 0) {
  const K = BUILD_KINDS[kind];
  if (!K || !g.home) return null;
  if (kind === 'bridge') return bridgeSpot(S, g);
  if (kind === 'palisade') return wallSite(S, g);
  if (kind === 'fboat') { const l = g.landing || (g.shoreAt && shoreLanding(S, g)); return l ? { kind, x: l.x, y: l.y, prog: 0, need: K.need } : null; } // КМ2: or a neighbour's beach by a deal
  let town = null;
  if (focus === g.home && townable(g) && (kind === 'well' || TOWN_COMMON[kind])) { // Ж4: by the square or on the street
    const st = kind === 'well' ? townWell(S, g) : townSite(S, g, kind);
    if (st && !many) return st;
    town = st;
  }
  const tags = K.place;
  if ((tags.includes('river') || tags.includes('downstream')) && !S.river) return null;
  const plan = planOf(S, g), angle = Math.atan2(plan.uy, plan.ux);
  const radius = kind === 'house' ? 6 : kind === 'cemetery' ? 10 : Math.ceil(Math.min(8, Math.min(...K.fp) / 2 + 1));
  const field = kind === 'granary' ? g.fields.reduce((near, f) => !near || dist(f, g.home) < dist(near, g.home) ? f : near, null) : null;
  const quarry = kind === 'workshop' && g.stoneCell != null ? cellCenter(g.stoneCell) : null;
  const wind = tags.includes('downwind') ? S.wind : null;
  const hill = tags.includes('hill'), shore = tags.includes('shore');
  const downstream = tags.includes('downstream'), riverbank = downstream || tags.includes('river');
  const common = g.geometry && g.geometry.type === g.planType ? g.geometry.common : null;
  const reserved = common && (kind !== 'well' || common.kind !== 'green');

  const brine = tags.includes('brine'), woodland = tags.includes('woodland'), deposit = tags.includes('deposit');
  if (focus === g.home && (brine || woodland || deposit)) {
    if (woodland) {
      const c = nearestForest(S, g.home, g, true);
      focus = c == null ? null : cellCenter(c);
    } else {
      const source = brine ? 'salt' : kind === 'kiln' ? 'clay' : 'ore';
      focus = depositsNear(S, g).find(d => d.kind === source);
    }
    if (!focus) return null;
  }
  const radii = brine || woodland ? [16, 28, 42, 58, 78, 105, 133, 162, 190, 220, 245] : [16, 28, 42, 58, 78, 105, 133, 162];
  const otherWells = kind === 'well' ? g._buildingViews.well : [];
  const [fw, fd] = K.fp, taken = fpTakenCached(S); // Ф4: the whole contour must find dry, free ground
  const cands = [];
  let site = null, dry = null;
  // Ф4: of the places in score order, the first one reached from the middle of the village without a ford
  const pick = () => {
    cands.sort((a, b) => b.score - a.score);
    for (const { p } of cands) {
      const st = siteAt(p);
      if (kind === 'house' && houseForestBlocked(S, g, st)) continue;
      if ((dry ||= dryApproaches(S))(g.home, st.entrance || st)) return st;
    }
    cands.length = 0;
    return null;
  };
  const siteAt = p => {
    const need = kind === 'well' && wellOk(S, p.x, p.y) < 0.5 ? K.deepNeed : K.need, st = { kind, ...p, angle, prog: 0, need };
    // a house on free ground faces the middle of the village: its door, and so its yard behind it, lie across its width
    if (kind === 'house') {
      let nx = -Math.sin(angle), ny = Math.cos(angle);
      if (nx * (g.home.x - p.x) + ny * (g.home.y - p.y) < 0) { nx = -nx; ny = -ny; }
      st.entrance = { x: p.x + nx * (fd / 2 + 1), y: p.y + ny * (fd / 2 + 1) };
    }
    return st;
  };
  for (const r of radii) {
    if (kind === 'well' && r > (otherWells.length ? 105 : 58)) break;
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6 + angle;
      const p = { x: g.home.x + r * Math.cos(a), y: g.home.y + r * Math.sin(a) };
      if (reserved && dist(p, common) < common.radius + radius) continue;
      if (g.town && townLotHit(g, p, radius)) continue; // Ж4: what is not built by the plan keeps off its yards and streets
      if (otherWells.some(b => dist(p, b) < 45) || !plotOk(S, g, p, radius, hill)) continue;
      if (!fpClear(S, [fpRect(p.x, p.y, fw, fd, angle, FP_GAP)], { taken })) continue;
      if (kind === 'house' && riverBetween(S, g.home, p)) continue; // a family settles on the village's own bank, not across a ford from it
      const street = distanceToSegment(p, plan.street.a, plan.street.b);
      const river = riverDist(S, p.x, p.y), tile = S.ter[cellAt(p.x, p.y)];
      if ((hill && tile !== 'h') || (shore && tile !== 'b') || (riverbank && river > 85) || (downstream && p.y <= g.home.y)) continue;
      const toSource = brine || woodland || deposit ? dist(p, focus) : 0;
      if ((brine && toSource > 42) || (woodland && toSource > 75)) continue;
      let score = -toSource - r - (tags.includes('road') ? street * 0.5 : 0);
      if (tags.includes('edge')) score += r * 2 - Math.abs(r - 75) * 2;
      if (tags.includes('center')) score -= Math.max(0, r - 58);
      if (tags.includes('river')) score -= river * 2;
      if (downstream) score += Math.min(p.y - g.home.y, 100) - river;
      if (wind) score += (p.x - g.home.x) * wind.x + (p.y - g.home.y) * wind.y;
      if (kind === 'granary') score += Math.min(50, river - 24) - (field ? dist(p, field) * 0.5 : 0);
      if (kind === 'haybarn') score -= dist(p, focus) * 0.6;
      if (kind === 'workshop') score -= (quarry ? dist(p, quarry) * 0.6 : 0) + Math.max(0, 24 - r) * 2;
      if (kind === 'well') score += wellOk(S, p.x, p.y) * 85 + 2 * (r - dist(p, focus));
      if (kind === 'cemetery') score = (r < 42 ? -500 : -Math.abs(r - 75)) + Math.min(40, street) * 0.8;
      cands.push({ score, p });
    }
    if (kind === 'house' && cands.length && (site = pick())) return site; // a house takes the nearest ring with room
  }
  if (many) return pickMany(many, town);
  return cands.length ? pick() : null;
  function pickMany(n, first) {
    const out = first ? [first] : [];
    cands.sort((a, b) => b.score - a.score);
    for (const { p } of cands) {
      if (out.length >= n) break;
      if (out.some(o => dist(o, p) < PLACE_APART)) continue;
      const st = siteAt(p);
      if ((dry ||= dryApproaches(S))(g.home, st.entrance || st)) out.push(st);
    }
    return out;
  }
}
const PLACE_APART = 36;          // КМ9.2: places offered to a chief lie at least ~1.8 cells (about 430 m) apart
