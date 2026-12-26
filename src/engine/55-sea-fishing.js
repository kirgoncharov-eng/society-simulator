/* Л7б: one day, one boat, one crew. The world commits at midnight;
   prepareDay exposes the very same voyage and its timed legs to observers. */
const SEA_RANGE = 10, SEA_WORK = 165, SEA_CAPACITY = 2;

function seaNeighbours(c) {
  return [c % N > 0 ? c - 1 : -1, c % N < N - 1 ? c + 1 : -1,
    c >= N ? c - N : -1, c < N * (N - 1) ? c + N : -1].filter(i => i >= 0);
}

function realFishingBoats(g) {
  // Old saves and arrivals carry a fleet count; nothing is added to that count here.
  const boats = g.fishingBoats ||= [];
  while (boats.length < (g.fboats || 0)) {
    const num = g.nextFishingBoat = (g.nextFishingBoat || 0) + 1;
    boats.push({ id: g.id + ':boat:' + num, capacity: SEA_CAPACITY, built: null });
  }
  return boats;
}

function launchPoint(S, g) {
  const pier = g.builds.find(b => b.kind === 'pier' && b.state !== 'ruin');
  if (pier && reach(S, g.home.x, g.home.y, pier.x, pier.y) && S.ter[pier.water] === 's')
    return { x: pier.x, y: pier.y, water: pier.water, pier: pier.id };
  const landing = g.landing || (g.shoreAt && shoreLanding(S, g)); // КМ2: a neighbour's beach by a deal
  if (!landing) return null;
  const { x, y } = landing, base = cellAt(x, y);
  const candidates = [base, ...seaNeighbours(base)];
  for (const c of candidates) {
    const p = cellCenter(c), water = seaNeighbours(c).find(i => S.ter[i] === 's');
    if (S.ter[c] === 'b' && water !== undefined && reach(S, g.home.x, g.home.y, p.x, p.y))
      return { ...p, water, pier: null };
  }
  return null;
}

function fishingPierSite(S, g) {
  const p = launchPoint(S, g);
  if (!p || p.pier) return null;
  // Ф4: the pier starts at the water's edge of the beach and runs out over its sea cell, not back into the yards; if the
  // landing's own beach is built up, a beach cell next to it is taken
  const base = cellAt(p.x, p.y), taken = fpTaken(S);
  for (const c of [base, ...seaNeighbours(base)]) {
    if (S.ter[c] !== 'b') continue;
    const at = cellCenter(c);
    if (c !== base && !reach(S, g.home.x, g.home.y, at.x, at.y)) continue;
    for (const water of seaNeighbours(c)) {
      if (S.ter[water] !== 's') continue;
      const sea = cellCenter(water), l = Math.hypot(sea.x - at.x, sea.y - at.y) || 1;
      const site = { x: at.x + (sea.x - at.x) / l * 8, y: at.y + (sea.y - at.y) / l * 8, water, pier: null, kind: 'pier',
        angle: Math.atan2(sea.y - at.y, sea.x - at.x) - Math.PI / 2, prog: 0, need: BUILD_KINDS.pier.need };
      if (siteClear(S, g, site, taken)) return site;
    }
  }
  return null;
}

function seaPaths(S, base) {
  const routes = (S._seaPaths ||= new Map());
  if (routes.has(base.water)) return routes.get(base.water);
  const prev = new Int16Array(N * N).fill(-1), depths = new Uint8Array(N * N);
  const queue = [base.water], spots = [], sectors = new Set();
  prev[base.water] = base.water;
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i], depth = depths[c], adjacent = seaNeighbours(c);
    if (depth >= 2 && adjacent.every(n => S.ter[n] === 's')) {
      const p = cellCenter(c), sector = sectorOf(S, p.x, p.y);
      // BFS visits the nearest spot in each sector first. Farther spots
      // have the same stock and traffic, a lower score and a later return.
      if (!sectors.has(sector)) {
        sectors.add(sector);
        const path = [c];
        while (path.at(-1) !== base.water) path.push(prev[path.at(-1)]);
        spots.push({ c, depth, sector, cells: path.reverse() });
      }
    }
    if (depth === SEA_RANGE) continue;
    for (const n of adjacent) {
      if (S.ter[n] !== 's' || prev[n] !== -1) continue;
      prev[n] = c; depths[n] = depth + 1; queue.push(n);
    }
  }
  routes.set(base.water, spots);
  return spots;
}

function seaSection(route, depart, sail, fishAt, leave, land) {
  const out = Math.ceil(route.length / WALK_SPEED), back = Math.ceil(route.length / LOAD_SPEED);
  return { origin: route.points[0], route: { points: route.points, distances: route.distances, length: route.length },
    depart: depart - out, atPier: depart, sail, fishAt, leave, land, finish: land + back };
}

function planSeaFishing(S, light, plans) {
  if (S.weather?.kind === 'storm') return null;
  const winter = seasonOf(S.tick, S.climate) === 0;
  const byPerson = new Map(), voyages = [], traffic = new Uint16Array(12);
  for (const g of S.groups) {
    if (!g.home || !(g.landing || g.shoreAt) || !g.fboats || (S.tick + g.id) % 3 ||
        (winter && g.treasury >= (g.members.length + 1) * 2)) continue;
    const base = launchPoint(S, g);
    if (!base) continue;
    const spots = seaPaths(S, base);
    if (!spots.length) continue;
    const sailors = [];
    for (const id of g.members) {
      const a = S._a.get(id);
      if (!a || a.job !== 'fish' || a.role === 'leader' || a.captive || a.energy < 0.25 ||
          a.haul || a.car || a.war || a.relocation || a.escape || a.pilgrim || a.visit || a.scout || a.sea ||
          (a.rite && S.tick < a.rite.until)) continue;
      const home = riverFisherHome(g, a), route = walkingRoute(S, a, home.x, home.y, base.x, base.y);
      if (route && !route.crossings.length) sailors.push({ a, route });
    }
    const fleet = realFishingBoats(g);
    if (!sailors.length) continue;
    S.seaFish ||= Array.from({ length: 12 }, () => ({ amt: 220, cap: 220 }));
    const visited = new Set();
    let i = 0;
    for (const boat of fleet) {
      const crew = sailors.slice(i, i += boat.capacity);
      if (!crew.length) break;
      const depart = Math.ceil(light.sunrise * 60) + Math.max(...crew.map(p => Math.ceil(p.route.length / WALK_SPEED)));
      const sail = depart + (base.pier ? 8 : 22);
      const choices = spots.filter(p => !visited.has(p.sector));
      const pool = choices.length ? choices : spots;
      const back = Math.max(...crew.map(q => Math.ceil(q.route.length / LOAD_SPEED)));
      const deadline = Math.floor(light.sunset * 60) - back;
      const stagePerCell = boatMinutes(base, cellCenter(base.water));
      let best = null, score = -Infinity;
      for (const p of pool) {
        const stock = S.seaFish[p.sector], value = (stock.amt / stock.cap + 0.1) / (1 + p.depth / 7 + traffic[p.sector] * 0.35);
        const sailing = stagePerCell * (p.depth + 1);
        const finish = sail + sailing * 2 + SEA_WORK;
        if (finish <= deadline && value > score) { best = p; score = value; }
      }
      if (!best) continue;
      visited.add(best.sector); traffic[best.sector]++;
      const water = [{ x: base.x, y: base.y }, ...best.cells.map(cellCenter)];
      const tripMinutes = boatMinutes(water[0], water[1]) * (water.length - 1);
      const voyage = { boat: boat.id, crew: crew.map(p => p.a.id), village: g.id, launch: base, sector: best.sector,
        water, seaCells: best.cells, sail, fishAt: sail + tripMinutes, leave: sail + tripMinutes + SEA_WORK,
        land: sail + 2 * tripMinutes + SEA_WORK };
      for (const { a, route } of crew) {
        byPerson.set(a.id, { voyage, route });
        if (plans) {
          const leg = seaSection(route, depart, sail, voyage.fishAt, voyage.leave, voyage.land);
          plans.set(a.id, { ...leg, kind: 'seaFish', home: a.house ?? null,
            destination: base, distance: route.length, arrive: leg.atPier, blocked: false, sea: voyage });
        }
      }
      voyages.push({ boat, voyage });
    }
  }
  return voyages.length ? { byPerson, voyages } : null;
}

function settleSeaFishing(S, trips) {
  if (!trips) return;
  const season = seasonOf(S.tick, S.climate);
  for (const { boat, voyage: v } of trips.voyages.sort((a, b) => a.voyage.land - b.voyage.land)) {
    const g = S._g.get(v.village);
    const crew = v.crew.map(id => S._a.get(id)).filter(a => a?.group === g?.id);
    if (!g || !crew.length) continue;
    for (const a of crew) a.seaDays = (a.seaDays || 0) + 1;
    const risk = [0.0025, 0.0005, 0.00025, 0.0012][season] / 10 *
      (crew.some(a => a.seaDays > 360) ? 0.5 : 1);
    S.stats.seaVoyages = (S.stats.seaVoyages || 0) + 1;
    if (rnd(S) < risk) {
      g.fishingBoats.splice(g.fishingBoats.indexOf(boat), 1); g.fboats--;
      v.lost = true; v.lossAt = v.leave;
      S.stats.seaLostVoyages = (S.stats.seaLostVoyages || 0) + 1;
      if (S.hero && brinkSea(S, crew, g, v.water.at(-1))) continue; // «На краю» (58-danger): the hero was aboard
      const where = v.water.at(-1), shown = !S.firstLost || S.tick - S.firstLost > 2160;
      const ev = (shown ? log : note)(S, 'drown', `Лодка из «${g.name}» не вернулась с моря: ${crew.map(a => a.name).join(', ')}`,
        where.x, where.y, g.hue, { first: !S.firstLost, minute: v.lossAt,
          why: 'Волна опрокинула лодку вдали от берега. Весь экипаж был на борту.', who: v.crew, gs: [g.id] });
      if (shown) S.firstLost = S.tick;
      for (const a of crew) { memSea(S, g, a, ev); removeAgent(S, a, 'lostAtSea'); }
      continue;
    }
    const stock = S.seaFish[v.sector];
    const amount = Math.min(stock.amt / 0.55, crew.reduce((n, a) => n + 0.34 * (0.4 + a.energy * 0.6), 0) *
      (0.3 + 0.7 * stock.amt / stock.cap) * (season === 0 ? 0.45 : 1));
    stock.amt -= amount * 0.55;
    if (!g.thin) animalFoodIn(g, amount);
    if (g.shoreDeal) shoreCatch(S, g, amount); // КМ2: a fifth is owed to the beach's village
    v.catch = amount;
    boat.last = { tick: S.tick, ...v };
    S.stats.seaCatch = (S.stats.seaCatch || 0) + amount;
    const used = S.stats.seaSectors ||= {};
    used[v.sector] = (used[v.sector] || 0) + 1;
    // Keep the earlier roughly monthly probability of forming a bond.
    if ((S.tick + g.id) % 30 < 3) boatFriends(S, g, crew);
  }
}

function seaBoatPosition(v, minute, out) {
  if (minute < v.sail || minute > v.land || (v.lost && minute >= v.lossAt)) return false;
  const last = v.water.length - 1, fraction = minute < v.fishAt ? (minute - v.sail) / (v.fishAt - v.sail)
    : minute < v.leave ? 1 : (v.land - minute) / (v.land - v.leave);
  const k = fraction * last, i = Math.floor(k), p = v.water[i], q = v.water[Math.min(last, i + 1)];
  out.x = p.x + (q.x - p.x) * (k - i);
  out.y = p.y + (q.y - p.y) * (k - i);
  return true;
}

function seaFishingView(S, group) {
  const g = S._g.get(group);
  return g?.home ? { launch: launchPoint(S, g),
    boats: (g.fishingBoats || []).map(b => ({ ...b })), pierSite: g.site?.kind === 'pier' ? g.site : null } : null;
}
