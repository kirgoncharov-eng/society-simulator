/* ---------- site choice by land, access and the needs of the building ---------- */
function placeBy(S, g, kind, focus = g.home) {
  const K = BUILD_KINDS[kind];
  if (!K || !g.home) return null;
  if (kind === 'bridge') return bridgeSpot(S, g);
  if (kind === 'palisade') return wallSite(S, g);
  if (kind === 'fboat') return g.landing ? { kind, x: g.landing.x, y: g.landing.y, prog: 0, need: K.need } : null;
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
  let choice = null, best = -Infinity;
  for (const r of radii) {
    if (kind === 'well' && r > (otherWells.length ? 105 : 58)) break;
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6 + angle;
      const p = { x: g.home.x + r * Math.cos(a), y: g.home.y + r * Math.sin(a) };
      if (reserved && dist(p, common) < common.radius + radius) continue;
      if (otherWells.some(b => dist(p, b) < 45) || !plotOk(S, g, p, radius, hill)) continue;
      if (!fpClear(S, [fpRect(p.x, p.y, fw, fd, angle, FP_GAP)], { taken })) continue;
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
      if (score > best) { best = score; choice = p; }
    }
    if (choice && kind === 'house') break;
  }
  if (!choice) return null;
  const need = kind === 'well' && wellOk(S, choice.x, choice.y) < 0.5 ? K.deepNeed : K.need;
  return { kind, ...choice, angle, prog: 0, need };
}
