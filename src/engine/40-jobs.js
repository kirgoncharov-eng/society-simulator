const TITLE = { hay: 'сенокосец', farm: 'мастер-земледелец', wood: 'мастер-лесоруб', build: 'мастер-строитель', stone: 'каменотёс', craft: 'мастер-ремесленник', gather: 'опытный охотник',
  digClay: 'знаток глины', digOre: 'рудокоп', firePots: 'гончар', burnCharcoal: 'углежог',
  smeltIron: 'плавильщик', forgeIron: 'мастер ковки', boilSalt: 'солевар' };
const JOBX = ['farm', 'wood', 'build', 'stone', 'craft', 'gather'];
const jobSkill = (m, j) => m.skill * (1 + 0.6 * Math.min(1, (m.xp && m.xp[j]) || 0));
function jobs(S, g, chooseSite = true) {
  const mem = g.members.map(id => S._a.get(id)), n = mem.length, season = seasonOf(S.tick, S.climate);
  const houseCount = livingHouses(g).length, cap = houseCount * 4;
  // a roof is one's own house or a place in a kinsman's (see households); before the first month, the old rule
  if (g.home && g.wantH !== undefined) for (const m of mem) m.shel = !!m.house;
  else mem.slice().sort((a, b) => (b.role === 'leader') - (a.role === 'leader') || b.status - a.status).forEach((m, i) => { m.shel = i < cap; });
  if (!g.home) { for (const m of mem) m.job = 'gather'; return; }
  const wantH = g.wantH !== undefined ? Math.max(1, g.wantH) : Math.ceil(n / 4), wantF = Math.max(1, Math.ceil(n / 2.2));
  if ((S.tick - monthDay(g)) % 90 === 0 || g.woodCell == null || S.wood[g.woodCell] <= 0.25) g.woodCell = nearestForest(S, g.home, g);
  g.wattleNeed = houseCount < wantH && g.wood < 1 && g.woodCell == null;
  if (g.hearths || g.wattleNeed || n >= 6) g.fuelCell = nearestForest(S, g.home, g, true);
  if ((S.tick - monthDay(g)) % 360 === 0 || g.stoneDist === undefined) { const h = nearestHill(S, g.home, g); g.stoneCell = h.c; g.stoneDist = h.d; }
  const needWS = !g.workshop && g.stoneCell !== null && n >= 5 && g.houses.length >= 2;
  const needGR = !g.granary && g.treasury > n * 3 && n >= 4;
  const industry = n >= 6 ? craftPlan(S, g) : null;
  const threat = threatOf(S, g); let site = null;
  const buildingSeason = constructionSeason(S, g, season), open = buildingSeason === 'open', window = open ? buildWindow(S, g) : 0;
  const { bridge, palisade, shrine, house, fboat, granary, workshop } = BUILD_KINDS;
  g.threat = threat;
  // in a lean season the first thing to build is another field, not a house
  const lean0 = ((n <= 6 && g.treasury < n * 3) || g.treasury < n * 1.2) && season !== 0;
  // изба вождю (58-chief): his own house, ordered, comes first of what he ordered — else his builds would keep it waiting
  if (chooseSite && !g.site && S.hero && S.hero.home && buildingSeason !== 'frozen' && heroHomeOrdered(S, g) && g.yardNext && g.yardNext.head === heroFamily(S, g, S._a.get(S.hero.id))[0] && (site = newHouseSite(S, g))) beginSite(S, g, site);
  // The monthly crew must not start at a default location before the player can pick a spot.
  if (S.hero?.build?.g === g.id && askOpen(S, 'place', x => x.o === S.hero.build.o)) chooseSite = false;
  if (chooseSite && !g.site && S.hero && S.hero.build) heroBuildSite(S, g); // m84: what a hero chief ordered comes first
  if (chooseSite && !g.site && lean0 && g.fields.length < wantF) g.site = fieldSpot(S, g) || (season !== 0 ? clearSpot(S, g) : null); // Л2: no open land, clear the forest
  if (chooseSite && !g.site) {
    if (threat > 0.6 && g.houses.length >= 3 && buildingSeason !== 'frozen' && g.wood >= palisade.wood && (site = placeBy(S, g, 'palisade')) && beginSite(S, g, site)) {}
    else if (open && !g.shrine && n >= 7 && g.trauma > 0 && g.houses.length >= 2 && g.wood >= shrine.wood && (site = placeBy(S, g, 'shrine'))) beginSite(S, g, site);
    else if (window >= bridge.window && g.bridgeAt == null && n >= 8 && houseCount >= 3 &&
        g.wood >= bridge.wood + bridge.spanWood && (Math.max(g.cross || 0, g.cross12 || 0) >= 10 || g.drowned) &&
        (site = placeBy(S, g, 'bridge')) && beginSite(S, g, site)) g.bridgeAt = -1;
    // КМ1.6: a mill promised by a deal comes before boats and piers once every family has a roof
    else if (g.millDeal && !lean0 && buildingSeason !== 'frozen' && g.houses.length >= wantH && g.wood >= BUILD_KINDS.mill.wood && (g.stone || 0) >= BUILD_KINDS.mill.stone && (site = pledgedMillSite(S, g)) && beginSite(S, g, site)) {}
    else if (open && (g.landing || g.shoreAt && shoreLanding(S, g)) && (g.fboats || 0) < Math.ceil(n / 8) && g.houses.length >= 2 && g.wood >= fboat.wood && n >= 4) {
      beginSite(S, g, placeBy(S, g, 'fboat'));
    } else if (open && (g.fboats || 0) >= 2 && n >= 9 && g.wood >= BUILD_KINDS.pier.wood + 4 &&
        (site = fishingPierSite(S, g)) && beginSite(S, g, site)) {}
    else if ((open || S.tick - g.burnedAt < 360) && g.houses.some(h => h.ruined) && livingHouses(g).length < wantH && g.wood >= 2 && (site = ruinSite(S, g))) {
      beginSite(S, g, site, 2);
    } else if (buildingSeason !== 'frozen' && g.houses.length < wantH && (site = newHouseSite(S, g)) && beginSite(S, g, site)) {}
    else if (buildingSeason !== 'frozen' && houseCount < wantH && g.wood < house.wood
      && (g.woodCell == null || houseCount <= wantH - 2) && beginEarthHouse(S, g)) {}
    // КМ1.1: a village that took a contribution to its mill puts it up once the timber and stone are there
    else if (g.millDeal && !lean0 && buildingSeason !== 'frozen' && g.wood >= BUILD_KINDS.mill.wood && (g.stone || 0) >= BUILD_KINDS.mill.stone && (site = pledgedMillSite(S, g)) && beginSite(S, g, site)) {}
    else if ((site = yardSite(S, g, true, buildingSeason)) && beginSite(S, g, site)) {}
    else if (g.fields.length < wantF && season !== 0 && (site = fieldSpot(S, g) || clearSpot(S, g))) g.site = site; // Л2: no open land, clear the forest
    else if (!lean0 && open && (site = herdSite(S, g, season)) && beginSite(S, g, site)) {}
    else if (!lean0 && (site = craftSite(S, g, industry, n, window)) && beginSite(S, g, site)) {}
    else if (window >= granary.window && needGR && g.wood >= granary.wood && (site = placeBy(S, g, 'granary'))) beginSite(S, g, site);
    else if (!lean0 && window >= workshop.window && needWS && g.wood >= workshop.wood && g.stone >= workshop.stone && (site = placeBy(S, g, 'workshop'))) beginSite(S, g, site);
    // Б3б: a water mill where the grain is plenty, a tavern where roads meet
    // Б6: a watchtower, a rampart, a hillfort, a lord's castle
    else if (buildingSeason !== 'frozen' && (site = fortSite(S, g, threat)) && beginSite(S, g, site)) {}
    // Б5: a bathhouse, an assembly ground
    else if (buildingSeason !== 'frozen' && (site = meetSite(S, g)) && beginSite(S, g, site)) {}
    // Б7: a temple, the priest's house, a hostel for pilgrims, a monastery's cloister
    else if (buildingSeason !== 'frozen' && (site = holySite(S, g)) && beginSite(S, g, site)) {}
    else if (!lean0 && buildingSeason !== 'frozen' && g.wood >= BUILD_KINDS.mill.wood + 12 && (g.stone || 0) >= BUILD_KINDS.mill.stone && (site = millSite(S, g)) && beginSite(S, g, site)) {}
    else if (!lean0 && buildingSeason !== 'frozen' && g.wood >= BUILD_KINDS.tavern.wood + 12 && (site = tavernSite(S, g)) && beginSite(S, g, site)) {}
    else if (!lean0 && (site = yardSite(S, g, false, buildingSeason)) && beginSite(S, g, site)) {}
    else if (!lean0 && open) beginSite(S, g, upkeepSite(g));
  }
  const L = S._a.get(g.leader);
  const pool = mem.filter(m => {
    if (S.hero?.shops?.length && familyWorkerAt(S, g, m)) { m.job = 'craft'; return false; }
    return !(m === L && n > 4) && !m.car && !m.war;
  });
  if (L && n > 4) L.job = 'lead';
  const woodNeed = houseCount < wantH || yardWood(g) > g.wood || (threat > 0.6 && g.houses.length >= 3 && !g.walls && g.wood < Math.max(20, g.wallWood || 0)) || (needGR && g.wood < granary.wood) || (needWS && g.wood < workshop.wood) || (g.workshop && g.wood < 6) || !!(g.millDeal && g.wood < BUILD_KINDS.mill.wood + 2) || (!!S.hero && !!S.hero.build && heroBuildWood(S, g));
  const stoneNeed = g.stoneCell !== null && ((needWS && g.stone < workshop.stone) || (g.workshop && g.stone < 6) || !!(g.millDeal && (g.stone || 0) < BUILD_KINDS.mill.stone) || (!!S.hero && !!S.hero.build && heroBuildStone(S, g)));
  const lean = lean0, wellCrew = g.site?.kind === 'well';
  g.craftOrders = craftOrders(S, g, industry, lean);
  const craftFuel = (g.craftOrders.boilSalt ? 3 : 0) + (g.craftOrders.firePots ? 2 : 0);
  const demand = hearthDemand(S, g, season === 0 || S.tick % 360 > 315);
  const stock = (g.fuel || 0) + 0.6 * (g.dung || 0) + 0.55 * (g.straw || 0);
  const needWattles = g.wattleNeed && (g.fuel || 0) < 1;
  const fuelCrew = g.fuelCell != null && (stock < demand * 33 || needWattles || (g.fuel || 0) < craftFuel + demand * 3) && (!lean || season === 0 || needWattles)
    ? Math.min(Math.max(1, Math.round(n * 0.14)), Math.max(1, Math.ceil(demand / 0.85) + (craftFuel ? 1 : 0))) : 0;
  // разбор 4: a hero chief's order to haul timber for what he ordered (58-chief): hands even in a lean season
  const haul = !!S.hero && !!S.hero.haul && heroHaul(S, g);
  const timberCrew = g.woodCell != null && ((woodNeed && !lean) || haul) ? Math.max(haul ? HAUL_N : 1, Math.round(n * 0.18)) : 0;
  timberShortage(S, g, woodNeed);
  const herdSize = livestockHeads(g);
  const pigWatch = season === 3 && g.pigRange && n >= 9 && grazingNeed(g) > 0 ? 2 : 1;
  const harvesting = g.fields.length && inHarvest(S.tick);
  const siteKind = g.site?.kind;
  const canBuild = g.site && buildAllowed(S, g, g.site, buildingSeason) &&
    (!harvesting || urgentBuild(S, g, g.site)) &&
    (!lean || wellCrew || siteKind === 'field' || siteKind === 'clear' || (siteKind === 'house' && houseCount < wantH * 0.67));
  const workshopCrew = siteKind === 'workshop';
  const crew = workshopCrew ? (n >= 8 ? 3 : 2) : siteKind === 'palisade' ? 2 : 1;
  const quota = {
    // Ф7: a stockade is raised by the whole village turning out, not by a couple of builders
    build: canBuild ? Math.max(crew, Math.round(n * (siteKind === 'palisade' ? 0.45 : 0.2))) : 0,
    wood: fuelCrew + timberCrew,
    stone: stoneNeed ? Math.max(1, Math.round(n * 0.12)) : 0,
    craft: lean ? 0 : (g.workshop && g.wood >= 1 && g.stone >= 1 && g.tools < n * 1.2) || (n >= 5 && ((g.wool >= 1 || (g.goats || 0) >= 4) && (g.cloth || 0) < n * 0.6)) ? Math.max(1, Math.round(n * 0.1)) : 0,
    farm: farmQuota(season, g.fields.length, pool.length),
    pray: g.shrine && !(g.unpriest > S.tick) ? 1 : 0, // ответ жрецу: a hero chief set the priest aside for a year
    water: g.wNeed || 0,
    fish: g.fboats && (g.landing || g.shoreAt && shoreLanding(S, g)) ? Math.min(g.fboats * 2, Math.ceil(n * 0.3)) : 0,
    herd: herdSize > 0 && season !== 0 ? Math.max(pigWatch, Math.round(herdSize / 15)) : 0,
    hay: season === 2 && g.meadows?.some(p => openHayPlot(S, g, p)) ? Math.min(g.meadows.length + 1, Math.max(1, Math.round(n * (lean ? 0.09 : 0.23)))) : 0,
    guard: threat > 0.5 || S.tick - g.raided < 720 || g.lord ? Math.max(1, Math.round(n * (0.08 + 0.18 * Math.min(1.5, threat)))) : 0
  };
  const free = new Set(pool);
  // A well can repay its crew by freeing water carriers. Keep its crew on the job in a lean village.
  const priorities = harvesting ? ['water', 'guard', 'build', 'herd', 'farm', 'fish', 'pray', 'craft', 'stone', 'wood']
    : wellCrew ? ['water', 'guard', 'build', 'pray', 'herd', 'fish', 'craft', 'stone', 'farm', 'wood']
    : workshopCrew ? ['water', 'guard', 'herd', 'build', 'pray', 'fish', 'farm', 'craft', 'stone', 'wood']
    : season === 3 ? ['water', 'pray', 'guard', 'herd', 'fish', 'build', 'farm', 'craft', 'stone', 'wood']
    : ['water', 'pray', 'guard', 'herd', 'fish', 'hay', 'craft', 'build', 'stone', 'farm', 'wood'];
  if (wellCrew && quota.hay) priorities.splice(priorities.indexOf('farm'), 0, 'hay');
  if (haul && !harvesting) { priorities.splice(priorities.indexOf('wood'), 1); priorities.splice(priorities.indexOf('guard') + 1, 0, 'wood'); }
  for (const job of CRAFT_JOBS) {
    if (g.craftOrders[job]) { quota[job] = 1; priorities.push(job); }
  }
  for (const job of priorities) {
    const q = Math.min(quota[job], free.size);
    if (!q) continue;
    const ranked = [...free].sort((a, b) => job === 'pray' ? (((b.xp.pray || 0) - (a.xp.pray || 0)) || (b.coop * (1 + b.status / 10) - a.coop * (1 + a.status / 10))) : (((b.xp[job] || 0) - (a.xp[job] || 0)) || a.id - b.id));
    let fi = 0;
    for (const m of ranked.slice(0, q)) {
      m.job = job; free.delete(m);
      if (job === 'farm') m.slot = fi++;
      if (job === 'wood') m.firewood = fi++ < fuelCrew;
      if (job === 'hay') m.haySlot = fi++;
      if (job === 'herd') m.herdSlot = fi++;
    }
    if (job === 'water') g.wGot = q;
  }
  if (!quota.water) g.wGot = 0;
  // КМ2: one who took a field исполу ploughs it in the field season, whatever else the village would have him do
  if (S.deals && quota.farm) for (const f of g.fields) { const t = f.share && shareTenant(S, f), m = t && S._a.get(t); if (m && m.group === g.id && m.job !== 'guard' && m.job !== 'water' && m.id !== g.leader) { m.job = 'farm'; free.delete(m); } }
  assignFields(S, g, mem);
  // the old who are not needed elsewhere sit by the house, mind the children and the garden
  for (const m of free) m.job = m.age > 62 && m.house ? 'home' : 'gather';
  if (S.deals) dealJobs(S, g, mem, buildingSeason, harvesting); // КМ1.1: a contributor works for the mill
  if (S.hero && (g.site || S.hero.build)) heroHands(S, g, buildingSeason); // КМ9.3: the chief's word on the hands and the foreman
  if (S.hero && S.hero.task) heroTaskJob(S, g); // m82: the hero's work for the season
}


// who works which field: on private land an owner takes his own field first, then a field of his household; the rest go to
// the common fields and then to the others' (as hired hands). On common land the order is as it was.
function assignFields(S, g, mem) {
  // Л2: on common land only the cleared fields (assarts) have owners, and their clearers work them first
  const own = f => g.land === 'private' || f.assart ? f.owner : null;
  if (!g.fields.length || (g.land !== 'private' && !g.fields.some(f => f.assart && f.owner))) return;
  const farmers = mem.filter(m => m && m.job === 'farm'); if (!farmers.length) return;
  const taken = new Set(), slot = new Map(), houseOf = id => { const o = S._a.get(id); return o && o.house; };
  const take = (m, test) => { const i = g.fields.findIndex((f, k) => !taken.has(k) && test(f)); if (i >= 0) { taken.add(i); slot.set(m, i); } };
  if (S.deals) for (const m of farmers) take(m, f => shareTenant(S, f) === m.id); // КМ2: a field taken исполу goes to its tenant
  for (const m of farmers) take(m, f => own(f) === m.id);
  for (const m of farmers) if (!slot.has(m) && m.house) take(m, f => own(f) && houseOf(own(f)) === m.house);
  const rest = g.fields.map((f, k) => k).filter(k => !taken.has(k)).sort((a, b) => (own(g.fields[a]) ? 1 : 0) - (own(g.fields[b]) ? 1 : 0) || a - b);
  let r = 0;
  for (const m of farmers) if (!slot.has(m)) slot.set(m, rest.length ? rest[r++ % rest.length] : r++ % g.fields.length);
  for (const [m, i] of slot) m.slot = i;
}
