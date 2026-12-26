/* River angling is an outing on foot, not a sea voyage. A spot is a
   bank position with its own stock; no agents stand in a river cell to fish. */
const RIVER_FISH_WORD = { pool: 'заводь', mouth: 'устье', riffle: 'перекат' };
const RIVER_FISH_DISTANCE = 165;
const FISH_CHILD_SPEED = 2700 / 60 / METRES_PER_UNIT;

function riverFishInit(S) {
  const spots = [];
  if (!S.river) return spots;
  for (let c = 0; c < N * N; c++) {
    if (S.ter[c] !== 'w') continue;
    const x = c % N, y = c / N | 0;
    const adjacent = [x > 0 ? c - 1 : -1, x < N - 1 ? c + 1 : -1, y > 0 ? c - N : -1, y < N - 1 ? c + N : -1];
    const mouth = adjacent.some(i => S.ter[i] === 's');
    for (const bank of adjacent) {
      if (bank < 0 || !'bgrfm'.includes(S.ter[bank])) continue;
      const point = cellCenter(bank);
      if (spots.some(p => p.id === bank || (p.side === Math.sign(bank % N - x) && dist(p, point) < 55))) continue;
      const water = cellCenter(c), calm = hash01(bank + S.seed * 17);
      const kind = mouth ? 'mouth' : calm < 0.48 ? 'pool' : 'riffle';
      const cap = kind === 'mouth' ? 2.4 : kind === 'pool' ? 1.65 : 0.65;
      spots.push({ id: bank, x: point.x * 0.7 + water.x * 0.3, y: point.y * 0.7 + water.y * 0.3,
        side: Math.sign(bank % N - x), kind, cap, stock: cap });
    }
  }
  return spots;
}

function riverFisherHome(g, a) {
  const h = houseOf(g, a.house);
  return h && !h.ruined ? h.entrance || h : g.home;
}

function fishingRelatives(S) {
  const kinByAdult = new Map(), agents = S._agentsById, groups = S._groupsById;
  for (const k of S.kids) {
    const age = S.tick - k.t;
    if (age < 6 * 360 || age >= 15 * 360) continue;
    const father = agents[k.fa], mother = agents[k.mo], carer = mother || father;
    const g = carer && groups[carer.group];
    if (!g?.home) continue;
    const home = riverFisherHome(g, carer), seen = [];
    const add = a => {
      if (!a || a.group !== g.id || seen.includes(a)) return;
      seen.push(a);
      const adultHome = riverFisherHome(g, a);
      if (adultHome !== home && dist(adultHome, home) > 45) return;
      let list = kinByAdult.get(a.id);
      if (!list) kinByAdult.set(a.id, list = []);
      list.push({ k, home, role: a === father || a === mother ? 'parent' : 'grandparent' });
    };
    // Keep the original parent-and-grandparent iteration order.
    if (father) { add(father); add(agents[father.father]); add(agents[father.mother]); }
    if (mother) { add(mother); add(agents[mother.father]); add(agents[mother.mother]); }
  }
  return kinByAdult;
}

const riverSpotsByHome = new WeakMap();
function nearRiverSpots(spots, home) {
  let cached = riverSpotsByHome.get(home);
  if (!cached || cached.spots !== spots || cached.x !== home.x || cached.y !== home.y) {
    cached = { spots, x: home.x, y: home.y, near: spots.filter(p => dist(p, home) < RIVER_FISH_DISTANCE + 50) };
    riverSpotsByHome.set(home, cached);
  }
  return cached.near;
}

const RIVER_ROD_WOOD = 0.2;

function riverFishingOpen(S) {
  const day = S.tick % 360;
  return !S.frozen && (day < 90 || day >= 150) && S.weather?.kind !== 'storm';
}

function makeRiverRod(S, g, a) {
  if (g.wood < RIVER_ROD_WOOD) return false;
  g.wood -= RIVER_ROD_WOOD;
  a.rod = 24;
  S.stats.riverRods = (S.stats.riverRods || 0) + 1;
  return true;
}

function planRiverFishing(S, light, directedFisher) {
  const spots = S.riverFish ||= riverFishInit(S);
  if (!spots.length) return null;
  for (const p of spots) p.stock += (p.cap - p.stock) * (S.frozen ? 0.005 : 0.022);
  if (!riverFishingOpen(S)) return null;
  const outings = new Map(), assignedKids = new Set();
  let relatives;
  for (const g of S.groups) {
    if (!g.home || (S.tick + g.id) % 3) continue;
    const near = nearRiverSpots(spots, g.home);
    if (!near.length) continue;
    const familyDay = (S.tick + g.id * 7) % 9 < 4;
    if (familyDay) relatives ||= fishingRelatives(S);
    let best, bestScore = -1;
    for (const id of g.members) {
      const a = S._agentsById[id];
      if (a.age < 15 || a.energy < 0.35 || a.captive || a.role === 'leader' || a.haul || a.car || a.war ||
          a.relocation || a.escape || a.pilgrim || a.visit || a.scout || (a.rite && S.tick < a.rite.until) ||
          (a.job !== 'gather' && a.job !== 'home' && a.job !== 'fish')) continue;
      // Sea fishers keep their own schedule.
      if (a.job === 'fish' && g.fboats) continue;
      const score = (a.rod > 0 ? 0.3 : 0) + (a.riverFishSkill || 0) * 0.3 +
        hash01(Math.imul(a.id, 31) + Math.imul(S.tick, 131)) +
        (familyDay && relatives.has(a.id) ? 0.4 : 0);
      if (score > bestScore) { best = a; bestScore = score; }
    }
    if (!best) continue;
    const home = riverFisherHome(g, best);
    const memories = best.riverFishSeen || [];
    let child = null;
    if (familyDay) {
      for (const candidate of relatives.get(best.id) || []) {
        if (assignedKids.has(candidate.k)) continue;
        const { x, y } = candidate.home;
        const path = walkingRoute(S, best, x, y, home.x, home.y);
        if (!path || path.crossings.length || path.length > 55) continue;
        child = { ...candidate, approach: path, minutes: Math.ceil(path.length / FISH_CHILD_SPEED) };
        break;
      }
    }
    const candidates = [];
    for (const p of near) {
      const d = dist(home, p);
      if (d > RIVER_FISH_DISTANCE || !reach(S, home.x, home.y, p.x, p.y)) continue;
      const known = memories.find(m => m.id === p.id);
      const estimated = known ? 0.65 * known.yield + 0.35 * (p.cap * 0.25) : p.cap * 0.21;
      const explore = (S.tick + best.id) % 7 < 2;
      const score = (estimated + (explore && !known ? 0.25 : 0)) / (1 + d / 100) +
        hash01(Math.imul(best.id + p.id, 97) + Math.imul(S.tick, 53)) * 0.11 + (child && p.kind === 'pool' ? 0.22 : 0);
      candidates.push({ p, score });
    }
    if (!candidates.length) continue;
    candidates.sort((a, b) => b.score - a.score || a.p.id - b.p.id);
    const minutes = Math.floor((light.sunset - light.sunrise) * 60);
    const found = candidates.find(({ p }) => {
      const route = walkingRoute(S, best, home.x, home.y, p.x, p.y);
      return route && !route.crossings.length && route.length <= RIVER_FISH_DISTANCE * 1.4 &&
        2 * Math.ceil(route.length / FISH_CHILD_SPEED) + 2 * (child?.minutes || 0) + 200 < minutes;
    });
    if (!found) continue;
    if (!(best.rod > 0)) {
      // A straight sapling, twisted fibre and a bone/wood hook are made together.
      // The small wood cost comes from stored timber, with no iron or workshop gate.
      if (best.id !== directedFisher) makeRiverRod(S, g, best);
      continue;
    }
    const spot = found.p;
    if (spot.kind !== 'pool') child = null;
    if (child) assignedKids.add(child.k);
    outings.set(best.id, { spot, child, g });
  }
  return outings.size ? outings : null;
}

function finishRiverFishing(S, a, trip, budget) {
  const p = trip.spot, g = trip.g;
  const rate = { pool: 0.14, mouth: 0.2, riffle: 0.075 }[p.kind];
  const luck = 0.55 + 0.75 * hash01(Math.imul(S.tick, 67) + Math.imul(a.id, 211) + p.id * 17);
  const amount = Math.min(p.stock, rate * Math.min(3, budget.work) * (0.12 + 0.88 * p.stock / p.cap) *
    (0.8 + 0.35 * (a.riverFishSkill || 0)) * luck);
  p.stock -= amount;
  a.rod--;
  a.riverFishSkill = Math.min(1, (a.riverFishSkill || 0) + 0.025);
  const seen = a.riverFishSeen ||= [];
  const old = seen.findIndex(m => m.id === p.id);
  const yieldEstimate = old < 0 ? amount : 0.7 * amount + 0.3 * seen[old].yield;
  if (old >= 0) seen.splice(old, 1);
  seen.push({ id: p.id, yield: yieldEstimate });
  if (seen.length > 6) seen.shift();
  if (trip.child) {
    const k = trip.child.k;
    k.riverFishSkill = Math.min(0.6, (k.riverFishSkill || 0) + 0.04);
    k.riverFishHome = p.id;
    S.stats.riverFamilyTrips = (S.stats.riverFamilyTrips || 0) + 1;
    if (trip.child.role === 'grandparent') S.stats.riverGrandparentTrips = (S.stats.riverGrandparentTrips || 0) + 1;
  }
  if (!g.thin) animalFoodIn(g, amount); // 58-hungry: under the ice of that winter there is nothing for a day's outing
  S.stats.riverTrips = (S.stats.riverTrips || 0) + 1;
  S.stats.riverCatch = (S.stats.riverCatch || 0) + amount;
  S.stats.riverSpotsUsed ||= {};
  S.stats.riverSpotsUsed[p.id] = (S.stats.riverSpotsUsed[p.id] || 0) + 1;
  return amount;
}

function riverFishingView(S) {
  return (S.riverFish || []).map(({ id, x, y, kind, stock, cap }) =>
    ({ id, x, y, kind, label: RIVER_FISH_WORD[kind], stock, cap }));
}

// The observer can project a child along the same outing as the adult, including
// the short approach if they meet at the adult's house instead of living together.
function riverFishingChildPosition(plan, minute, position) {
  const child = plan.fishing?.child;
  if (!child) return false;
  const path = child.approach;
  if (path.length && minute < plan.depart) {
    const f = clamp(1 - (plan.depart - minute) / child.minutes, 0, 1);
    positionOnRoute(path, path.length * f, position);
  } else if (path.length && minute > plan.finish) {
    const f = clamp(1 - (minute - plan.finish) / child.minutes, 0, 1);
    positionOnRoute(path, path.length * f, position);
  } else routinePosition(plan, minute, position);
  return true;
}
