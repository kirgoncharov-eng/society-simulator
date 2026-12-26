/* ---------- time and movement within a simulated day ---------- */
const DAY_MINUTES = 24 * 60;
const CELL_METRES = 240;
const METRES_PER_UNIT = CELL_METRES / CS;
const WALK_SPEED = 4000 / 60 / METRES_PER_UNIT;
const LOAD_SPEED = 3000 / 60 / METRES_PER_UNIT;
const LONG_WALK = 24000 / METRES_PER_UNIT;
const CAMP_WALK = WALK_SPEED * 25;
const RETURN_LOAD = new Set(['farm', 'gather', 'wood', 'stone', 'water', 'fish', 'hay']);
const boatMinutes = (a, b) => Math.ceil(moveDistance(b.x - a.x, b.y - a.y) * METRES_PER_UNIT / (5500 / 60));

function daylightHours(tick) {
  const halfDay = 6 - 2 * Math.cos((tick % 360 - 45) * Math.PI / 180);
  return { sunrise: 12 - halfDay, sunset: 12 + halfDay };
}

// The committed world is the one at the start of the displayed day. An
// observed day can be calculated ahead from that same world, including its RNG.
function prepareDay(S) {
  const end = restore(serializeDay(S)), plans = new Map();
  step(end, plans);
  staggerVillageDay(S, plans);
  dayLife(end, plans); // Ж3: errands, meals, visits, evenings and children of the watched day (55-day-life.js)
  preparedDayEnds.set(S, { end, params: JSON.stringify(S.params), dayWork: S.dayWork });
  return { end, plans };
}

function advanceMinutes(S, elapsed) {
  if (!Number.isSafeInteger(elapsed) || elapsed < 0) throw new RangeError('Expected nonnegative whole minutes');
  const total = S.minute + elapsed;
  for (let days = Math.floor(total / DAY_MINUTES); days > 0; days--) advanceDay(S);
  S.minute = total % DAY_MINUTES;
}

function eventTime(ev) {
  // An untimed event belongs to the midnight at which its day's outcome commits.
  return Number.isInteger(ev.minute) && ev.minute >= 0 && ev.minute < DAY_MINUTES
    ? Math.max(0, ev.t - 1) * DAY_MINUTES + ev.minute
    : ev.t * DAY_MINUTES;
}

function wallBetween(walls, a, b) {
  const from = cellAt(a.x, a.y), to = cellAt(b.x, b.y);
  const cuts = segment => lineCrossing(a, b, segment.a, segment.b) !== null;
  if (walls[from]?.some(cuts) || (from !== to && walls[to]?.some(cuts))) return true;
  const x = to % N - from % N, y = Math.floor(to / N) - Math.floor(from / N);
  return !!(x && y && (walls[from + x]?.some(cuts) || walls[to - x]?.some(cuts)));
}

function cellCenter(c) {
  return { x: (c % N + 0.5) * CS, y: (Math.floor(c / N) + 0.5) * CS };
}

function walkingRoute(S, a, x0, y0, x1, y1) {
  const buildings = walkingBuildings(S);
  const saved = a._walkRoute;
  const same = saved && saved.buildings === buildings && saved.x0 === x0 && saved.y0 === y0 && saved.x1 === x1 && saved.y1 === y1;
  if (same && saved.nav === S.navV && saved.wall === S.wallV) return saved.route;

  const c0 = cellAt(x0, y0), c1 = cellAt(x1, y1);
  const costs = navigationCosts(S), walls = wallCells(S);
  const direct = c0 === c1 && !!costs[c0] && S.ter[c0] !== 'w' && !walls[c0] &&
    (!buildings.has(c0) || !walkBlocker(buildings, { x: x0, y: y0 }, { x: x1, y: y1 }));
  let route;
  // A dry same-tile walk is independent of changes to remote tiles.
  if (direct) {
    if (same && saved.direct) {
      saved.nav = S.navV; saved.wall = S.wallV;
      return saved.route;
    }
    const length = moveDistance(x1 - x0, y1 - y0);
    route = { points: [{ x: x0, y: y0 }, { x: x1, y: y1 }],
      distances: [0, length], length, crossings: [], backCrossings: [] };
  } else {
    let shared = S._walkRoutes;
    if (!shared || shared.nav !== S.navV || shared.wall !== S.wallV || shared.buildings !== buildings) {
      shared = S._walkRoutes = { nav: S.navV, wall: S.wallV, buildings, routes: new Map() };
    }
    const key = x0 + ',' + y0 + ',' + x1 + ',' + y1;
    route = shared.routes.get(key);
    if (route === undefined) {
      const points = walkPoints(S, { x: x0, y: y0 }, { x: x1, y: y1 }, buildings);
      route = points && measureWalk(S, points);
      if (shared.routes.size >= 4096) shared.routes.clear();
      shared.routes.set(key, route);
    }
  }
  a._walkRoute = { nav: S.navV, wall: S.wallV, buildings, x0, y0, x1, y1, route, direct };
  return route;
}

function positionOnRoute(route, distance, position) {
  const { points, distances, length } = route;
  if (distance <= 0) {
    position.x = points[0].x;
    position.y = points[0].y;
    return;
  }
  if (distance >= length) {
    position.x = points[points.length - 1].x;
    position.y = points[points.length - 1].y;
    return;
  }
  let i = 1;
  while (distances[i] < distance) i++;
  const f = (distance - distances[i - 1]) / (distances[i] - distances[i - 1]);
  position.x = points[i - 1].x + f * (points[i].x - points[i - 1].x);
  position.y = points[i - 1].y + f * (points[i].y - points[i - 1].y);
}

function followRoute(S, a, route, distance, reverse, wear, fordRisk, loaded, purpose, activity, depart, speed) {
  let traveled = distance, safe = true;
  const crossings = reverse ? route.backCrossings : route.crossings;
  for (const f of crossings) {
    if (f >= distance) break;
    const g = S._groupsById[a.group];
    if (g) g.cross = (g.cross || 0) + 1;
    if (rnd(S) >= fordRisk * (loaded ? 3 : 1) * (a.age > 55 ? 1.5 : 1) * (S.hero && a.id === brinkHero(S) ? BRINK_X : 1)) continue; // 58-danger
    traveled = f;
    positionOnRoute(route, reverse ? route.length - traveled : traveled, a);
    const minute = depart + Math.ceil(f / speed);
    const light = daylightHours(S.tick);
    const crossing = S.riverPassage;
    const atNight = minute < light.sunrise * 60 || minute >= light.sunset * 60;
    (S._drown || (S._drown = [])).push({ a, crossing, loaded, atNight, activity, minute });
    safe = false;
    break;
  }
  if (safe && !reverse) positionOnRoute(route, Math.min(distance, route.length), a);
  if (wear && traveled > 0) leaveTracks(S, a, route, traveled, reverse, wear, purpose);
  return safe;
}

function walkedNear(a, place, radius) {
  const trip = a._travel;
  if (!trip?.route || !trip.distance) return within(a.x - place.x, a.y - place.y, radius);
  const { points, distances } = trip.route;
  for (let i = 1; i < points.length; i++) {
    const partial = distances[i] >= trip.distance;
    if (distanceToSegment(place, points[i - 1], partial ? a : points[i]) < radius) return true;
    if (partial) return false;
  }
  return false;
}

function planMovement(S, a, tx, ty, trip, shelter, house, light, fordRisk, plans, outing, resting = false) {
  const door = shelter?.entrance || shelter || a;
  const route = walkingRoute(S, a, door.x, door.y, resting ? door.x : tx, resting ? door.y : ty);
  const origin = route?.points[0] || walkPoint(S, walkingBuildings(S), door) || door;
  const start = Math.ceil(light.sunrise * 60 + a.id % 11 * 2) + (outing?.child?.minutes || 0);
  const finish = Math.floor(light.sunset * 60) - (outing?.child?.minutes || 0);
  const laden = !!(a.haul || a.car);
  const carryBack = !resting && !a.haul && (!!outing || RETURN_LOAD.has(a.job));
  const speed = outing?.child ? FISH_CHILD_SPEED : laden ? LOAD_SPEED : WALK_SPEED;
  const backSpeed = outing?.child ? FISH_CHILD_SPEED : carryBack ? LOAD_SPEED : WALK_SPEED;
  const outMinutes = route ? Math.ceil(route.length / speed) : 0;
  const backMinutes = route && shelter ? Math.ceil(route.length / backSpeed) : 0;
  const local = !!shelter;
  if (local && route && !route.crossings.length && !plans && start + outMinutes + backMinutes <= finish) {
    a._workBlocked = false;
    a.commute = outMinutes + backMinutes;
    a._travel = null;
    const distance = route.length;
    const point = distance ? route.points[route.points.length - 1] : route.points[0];
    a.x = point.x; a.y = point.y;
    if (distance && (S.tick + a.id) % 3 === 0) {
      leaveTracks(S, a, route, distance, false, 3, outing ? 5 : trailPurpose(a, trip), 2);
    }
    return;
  }
  a._workBlocked = !route || (local && start + outMinutes + backMinutes > finish);
  a.commute = local ? (a._workBlocked ? null : outMinutes + backMinutes) : 0;
  a._travel = null;

  let distance = 0;
  // Observe ordinary commutes on one of every three days, staggered by walker.
  // Unusual journeys and wet crossings leave a trace on each day they occur.
  const regular = local && route && !route.crossings.length;
  const wear = regular ? ((S.tick + a.id) % 3 === 0 ? 3 : 0) : a.car ? 7 : a.war ? 3 : 1;
  if (!a._workBlocked) {
    distance = local ? route.length : Math.min(route.length, trip ? LONG_WALK : CAMP_WALK, (finish - start) * speed);
    const purpose = outing ? 5 : trailPurpose(a, trip);
    let safe = true;
    if (local && !route.crossings.length) {
      const point = distance ? route.points[route.points.length - 1] : route.points[0];
      a.x = point.x; a.y = point.y;
      if (wear && distance) leaveTracks(S, a, route, distance, false, wear, purpose, 2);
    } else {
      const activity = outing ? 'riverFish' : trip || (a.haul ? 'delivery' : a.job || 'wander');
      const leave = outing ? Math.min(finish - backMinutes, start + outMinutes + 180) : finish - backMinutes;
      safe = followRoute(S, a, route, distance, false, wear, fordRisk, laden, purpose, activity, start, speed);
      if (safe && local) followRoute(S, a, route, distance, true, wear, fordRisk, carryBack, purpose, activity, leave, backSpeed);
    }
    if (safe && distance === route.length) {
      if (trip === 'relocation') delete a.relocation;
      if (trip === 'escape') delete a.escape;
    }
  } else if (local && navigationCosts(S)[cellAt(origin.x, origin.y)]) {
    a.x = origin.x;
    a.y = origin.y;
  }

  if (trip) a._travel = { route, distance, arrived: !!route && distance === route.length };
  if (plans) {
    plans.set(a.id, {
      kind: outing ? 'riverFish' : trip || (resting || a._workBlocked ? 'home' : a.haul ? 'delivery' : a.rite && S.tick < a.rite.until ? 'rite' : a.job || 'gather'),
      home: house && !house.ruined ? house.id : null,
      origin: { x: origin.x, y: origin.y },
      destination: { x: a.x, y: a.y },
      route: distance > 0 ? { points: route.points, distances: route.distances, length: route.length } : null,
      distance, depart: start, arrive: start + Math.ceil(distance / speed),
      leave: local && distance > 0 ? (outing ? Math.min(finish - backMinutes, start + outMinutes + 180) : finish - backMinutes) : null,
      finish: outing ? Math.min(finish, start + outMinutes + 180 + backMinutes) : finish,
      ...(outing ? { fishing: { spot: outing.spot.id, ...(outing.child ? {
        child: { born: outing.child.k.t, mother: outing.child.k.mo, father: outing.child.k.fa, relation: outing.child.role,
          minutes: outing.child.minutes, approach: { points: outing.child.approach.points, distances: outing.child.approach.distances, length: outing.child.approach.length } }
      } : {}) } } : {}),
      ...(regular && !trip && !a.haul && !outing && house && !house.ruined &&
          !route.backCrossings.length ? { localShift: true } : {}),
      commuteMinutes: a.commute,
      blocked: a._workBlocked
    });
  }
}

function routinePosition(plan, minute, position) {
  const work = plan.workSegments?.find(s => s.start <= minute && minute < s.end);
  if (work) { dayWorkPosition(work, minute, position); return; }
  if (plan.visits && visitPosition(plan.visits, minute, position)) return;
  if (plan.mapFishing && minute >= plan.mapFishing.back) {
    position.x = plan.origin.x;
    position.y = plan.origin.y;
    return;
  }
  if (plan.sea) {
    if (seaBoatPosition(plan.sea, minute, position)) return;
    if (plan.sea.lost && minute >= plan.sea.lossAt) {
      const p = plan.sea.water.at(-1); position.x = p.x; position.y = p.y; return;
    }
    const f = minute <= plan.atPier ? clamp((minute - plan.depart) / Math.max(1, plan.atPier - plan.depart), 0, 1)
      : clamp((plan.finish - minute) / Math.max(1, plan.finish - plan.land), 0, 1);
    positionOnRoute(plan.route, plan.route.length * f, position);
    return;
  }
  if (!plan.route || minute <= plan.depart) {
    position.x = plan.origin.x;
    position.y = plan.origin.y;
    return;
  }
  let progress = Math.min(1, (minute - plan.depart) / (plan.arrive - plan.depart));
  if (plan.leave !== null && minute > plan.leave) {
    progress = Math.max(0, (plan.finish - minute) / (plan.finish - plan.leave));
  }
  positionOnRoute(plan.route, progress * plan.distance, position);
}
