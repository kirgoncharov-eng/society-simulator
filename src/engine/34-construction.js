/* Building projects reserve stock, then require work and supplies at the plot. */
const HARVEST_START = 300, HARVEST_END = 330;
function inHarvest(tick) {
  const day = tick % 360;
  return day >= HARVEST_START && day < HARVEST_END;
}
function constructionSeason(S, g, season = seasonOf(S.tick, S.climate)) {
  const earlySpring = (S.tick % 360) < (S.climate === 'north' ? 144 : 120);
  if (season === 0 || S.weather?.kind === 'frost') return 'frozen';
  if (g.fields.length && ((season === 1 && earlySpring) || inHarvest(S.tick))) return 'fieldRush';
  return 'open';
}
function urgentBuild(S, g, site) {
  if (site.kind === 'house') {
    const family = site.forH && S._agentsById[site.forH];
    return family ? !family.shel : livingHouses(g).length * 4 < g.members.length;
  }
  return (site.kind === 'repair' && S.tick - g.burnedAt < 360)
    || (site.kind === 'palisade' && g.threat > 0.6)
    || (site.kind === 'rebuild' && site.urgent);
}
function buildAllowed(S, g, site, season, phase = site.phase) {
  if (site.kind === 'field') return season !== 'frozen';
  if (season === 'open') return true;
  if (!urgentBuild(S, g, site)) return false;
  return season !== 'frozen' || (phase !== 'ground' && phase !== 'dig' && phase !== 'supports');
}
function buildWindow(S, g) {
  const day = S.tick % 360;
  if (g.fields.length && day < HARVEST_START) return HARVEST_START - day;
  return (S.climate === 'north' ? 348 : 360) - day;
}
function beginSite(S, g, site, wood = site?.wood ?? BUILD_KINDS[site?.kind]?.wood ?? 0, stone = BUILD_KINDS[site?.kind]?.stone ?? 0) {
  const wattles = site?.wattles || 0;
  if (!site || g.site || g.wood < wood || (g.stone || 0) < stone || (g.fuel || 0) < wattles) return false;
  const phases = buildingPhases(site.kind);
  if (!buildAllowed(S, g, site, constructionSeason(S, g), phases?.[0][0])) return false;
  const K = BUILD_KINDS[site.hk] || BUILD_KINDS[site.kind];
  if (K?.window && buildWindow(S, g) < K.window) return false;
  if (!siteClear(S, g, site)) return false; // Ф4: nothing is begun on ground another building takes, or in water
  const clearing = settlementSiteClearing(S, g, site);
  if (clearing.some(c => settlementForestBlocked(S, g, c))) return false;
  if (!assentBuild(S, g, site)) return false; // КМ9.4: a big building where there is a veche needs the gathering
  // Foundations and yards take only part of a forest cell, unlike clearing it for a field.
  const work = clearing.reduce((sum, c) => sum + (clearanceOf(S, c)?.work || 0) / 8, 0);
  if (work > 0) site.clearing = { cells: clearing, work };
  if (wood) g.wood -= wood;
  if (stone) g.stone -= stone;
  if (wattles) g.fuel -= wattles;
  if (K && !site.footprint) site.footprint = footprintOf(K);
  site.id = g.id + ':' + S.tick;
  site.started = S.tick;
  site.approvedBy = g.leader;
  site.materials = wattles ? { wood, stone, fuel: wattles } : { wood, stone };
  site.delivered = { wood: 0, stone: 0 };
  site.phase = buildingPhases(site.kind)?.[0][0];
  g.site = site;
  return true;
}
function siteMaterial(site) {
  if (!site.materials || site.prog < site.need * buildingPhases(site.kind)[0][1]) return null;
  if (site.delivered.wood < site.materials.wood) return 'wood';
  if (site.delivered.stone < site.materials.stone) return 'stone';
  return (site.delivered.fuel || 0) < (site.materials.fuel || 0) ? 'fuel' : null;
}
function nearSite(a, point, radius = 11) { return Math.hypot(a.x - point.x, a.y - point.y) < radius; }
// m97 (разбор 5): a work in a standing house's yard (an extension, an outbuilding, a rebuilding) has its point inside
// the house or behind the fence, and the walkers stop at their edge, 8–13 steps off: neither the logs nor the hands got
// there, the work stood for good and the village built nothing else for years. It is worked from the house's door.
function siteSpot(g, site) { const h = site.hid !== undefined && houseOf(g, site.hid); return (h && h.entrance) || site; }
function siteTarget(g, worker) {
  const site = g.site, material = siteMaterial(site);
  if (!material) return site.kind === 'palisade' ? wallWorkPoint(site) : siteSpot(g, site);
  return worker.siteTrip?.id === site.id && worker.siteTrip.kind === material ? siteSpot(g, site) : storeOf(g, material);
}
function wallWorkPoint(site) {
  const { segments } = site.layout;
  const active = Math.min(segments.length - 1, Math.floor(site.prog / site.need * segments.length));
  const { a, b } = segments[active];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}
function workSite(S, g, worker, effort, season) {
  const site = g.site;
  if (!buildAllowed(S, g, site, season)) return false;
  const material = siteMaterial(site);
  if (material) {
    if (worker.siteTrip?.id !== site.id || worker.siteTrip.kind !== material) {
      // m97: the store is reached where the haulers hand in (deliver, 16 steps): the middle of the village or the
      // workshop has a building on it, and a builder stopped at its wall, 8 steps off, never took the logs
      if (!nearSite(worker, storeOf(g, material), 16)) return false;
      worker.siteTrip = { id: site.id, kind: material };
    } else {
      if (!nearSite(worker, siteSpot(g, site), 7)) return false;
      site.delivered[material] = Math.min(site.materials[material], (site.delivered[material] || 0) + CAP[material]);
      worker.siteTrip = null;
      updateSitePhase(site);
    }
    return true;
  }
  if (!nearSite(worker, siteTarget(g, worker))) return false;
  if (worker.siteTrip) worker.siteTrip = null;
  if (site.clearing) {
    site.clearing.work -= effort;
    if (site.clearing.work <= 0) {
      clearSettlementForest(S, g, site.clearing.cells, site.fell ? BUILD_ACC[site.kind] : 'двор', site);
      delete site.clearing;
    }
    return true;
  }
  const phases = buildingPhases(site.kind);
  if (!phases) { site.prog += effort; }
  else {
    const firstLimit = site.need * phases[0][1];
    const next = Math.min(site.need, site.prog + effort);
    site.prog = site.materials && site.prog < firstLimit ? Math.min(firstLimit, next) : next;
    updateSitePhase(site);
  }
  if (site.prog >= site.need) finishSite(S, g);
  return true;
}

function updateSitePhase(site) {
  const phases = buildingPhases(site.kind);
  site.phase = siteMaterial(site) ? 'supply'
    : phases.find(([, end]) => site.prog < site.need * end)?.[0] || phases[phases.length - 1][0];
}
