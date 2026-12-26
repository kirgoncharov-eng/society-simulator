/* ---------- Ж3: people live in plain view — the errands, meals, visits and evenings of a watched day ---------- */
// The world decides each day where a person works; this module only fills the hours around that work with what a
// village did in between, so that a watched day looks lived in. A worker whose field is a few minutes away comes home
// to eat at noon; one who works farther off gets his meal brought out by his wife (obed v pole). The youngest woman of a
// household fetches water from the well in the morning and towards evening. Old people sit at the gate of their yard;
// people resting at home go to see their parents, children or brothers and sisters. On the village's own day of the
// month the men meet at the assembly stones in the morning; once a week a village with a bath heats it and the
// households go in turn after work; men drink in the tavern in the evening; in winter the young women spin together.
// Small children stay in the yard, a baby goes everywhere with its mother; children of seven to eleven play together on
// the green, girls go with their mother to the well; from twelve a child works beside the father or the mother.
// At a funeral the mourners walk to the burial ground at the hour of the funeral and come back after it; wedding guests
// come to the feast before sunset. (Ethnography of the Russian and Scandinavian village day: Gromyko 1986 on youth
// gatherings and the bath; Hanawalt 1986 on the medieval peasant household's day; Rybakov on the vecha.)
// Nothing here is part of the world: it is computed only for a watched day (prepareDay), from the day's plans, by hashes
// of the day and the person, without the world's random stream; it leaves no tracks and changes no state.
const LIFE_WORD = {
  home: 'дома', work: 'за работой', walk: 'в пути', meal: 'обедает дома', lunch: 'несёт обед в поле', water: 'по воду',
  kin: 'в гостях у родни', bench: 'сидит у ворот', thing: 'на сходе', bath: 'в бане', tavern: 'в корчме', inn: 'на постоялом дворе',
  raise: 'на своей стройке', swing: 'у качелей', raising: 'на толоке', fair: 'на торгу', crowd: 'там, где вся деревня', barn: 'у овина', smoke: 'у коптильни', hall: 'за общим столом', holy: 'у заветного места', games: 'на ристалище', spin: 'на посиделках', yard: 'во дворе', play: 'играет с ребятами', carried: 'на руках у матери', beside: 'работает со старшими',
  funeral: 'на похоронах', wedding: 'на свадьбе', feast: 'на празднике'
};
// how one sits or stands at a place: for the drawing
const LIFE_POSE = { raise: 'stand', swing: 'stand', raising: 'stand', fair: 'stand', crowd: 'stand', barn: 'stand', smoke: 'stand', hall: 'inside', holy: 'stand', games: 'stand', kin: 'sit', bench: 'sit', thing: 'stand', bath: 'inside', tavern: 'sit', inn: 'sit', spin: 'sit', meal: 'inside', water: 'stand', lunch: 'sit', play: 'play', yard: 'play' };
const LIFE_TRIPS = new Set(['war', 'caravan', 'scout', 'pilgrim', 'relocation', 'escape', 'riverFish', 'delivery']);
const LIFE_NOON = new Set(['farm', 'wood', 'build', 'stone', 'craft', 'hay', 'gather', 'pray', 'water']);
const LIFE_REACH = 90; // a well, a kin's house or the green farther than this is not an errand of a day

function lifeHash(a, b, c) {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x632be5ab, 0xc2b2ae35) ^ Math.imul((c | 0) + 0x27d4eb2f, 0x165667b1);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
// a walking route for an errand; routes that wade a river are not taken on an errand
function lifeRoute(S, from, to) {
  const buildings = walkingBuildings(S);
  let cache = S._lifeRoutes;
  if (!cache || cache.nav !== S.navV || cache.wall !== S.wallV || cache.buildings !== buildings)
    cache = S._lifeRoutes = { nav: S.navV, wall: S.wallV, buildings, routes: new Map() };
  const key = from.x + ',' + from.y + ',' + to.x + ',' + to.y;
  let route = cache.routes.get(key);
  if (route === undefined) {
    const points = walkPoints(S, from, to, buildings), m = points && measureWalk(S, points);
    route = m && !m.crossings.length ? { points: m.points, distances: m.distances, length: m.length } : null;
    if (cache.routes.size >= 8192) cache.routes.clear();
    cache.routes.set(key, route);
  }
  return route;
}
const lifeLand = (S, p) => p.x > 4 && p.y > 4 && p.x < 996 && p.y < 996 && !!navigationCosts(S)[cellAt(p.x, p.y)] && S.ter[cellAt(p.x, p.y)] !== 'w';
// a point near a place, on land, the same for the same person and place
function lifeNear(S, p, r, seed) {
  const buildings = walkingBuildings(S), base = p.entrance || p;
  if (!r) return walkPoint(S, buildings, base) || base;
  const ang = lifeHash(seed, 11, 0) * Math.PI * 2, d = r * Math.sqrt(lifeHash(seed, 13, 0));
  const q = { x: Math.round((base.x + Math.cos(ang) * d) * 10) / 10, y: Math.round((base.y + Math.sin(ang) * d) * 10) / 10 };
  return lifeLand(S, q) && !walkBlocker(buildings, q) ? q : walkPoint(S, buildings, base) || base;
}
// the gate of a yard faces the middle of the village; the yard itself lies behind the house
function lifeGate(S, g, h, out) {
  if (out && h.entrance && lifeLand(S, h.entrance)) return h.entrance;
  const c = g.geometry?.center || g.home, dx = c.x - h.x, dy = c.y - h.y, d = Math.hypot(dx, dy);
  const ux = d > 1 ? dx / d : 1, uy = d > 1 ? dy / d : 0, r = out ? 7 : -6;
  const p = { x: Math.round((h.x + ux * r) * 10) / 10, y: Math.round((h.y + uy * r) * 10) / 10 };
  return lifeLand(S, p) ? p : { x: h.x, y: h.y };
}
// the still parts of a plan: at home before leaving, at work, at home after coming back; work a stone's throw from
// the house (the cattle in the yard, the loom) counts as being at home
function lifeStays(plan) {
  const ordinary = ordinaryLifeStays(plan);
  if (!plan.mapFishing) return ordinary;
  const { start, back } = plan.mapFishing;
  return [...ordinary.filter(s => s.from < start).map(s => ({ ...s, to: Math.min(s.to, start) })),
    { from: back, to: DAY_MINUTES, at: plan.origin, where: 'home' }];
}

function ordinaryLifeStays(plan) {
  if (!plan.route) return [{ from: 0, to: DAY_MINUTES, at: plan.origin, where: 'home' }];
  if (plan.sea) return plan.sea.lost ? [{ from: 0, to: plan.depart, at: plan.origin, where: 'home' }]
    : [{ from: 0, to: plan.depart, at: plan.origin, where: 'home' }, { from: plan.finish, to: DAY_MINUTES, at: plan.origin, where: 'home' }];
  if (plan.leave === null) return [];
  return [{ from: 0, to: plan.depart, at: plan.origin, where: 'home' }, { from: plan.arrive, to: plan.leave, at: plan.destination, where: plan.distance < 15 ? 'home' : 'work' },
    { from: plan.finish, to: DAY_MINUTES, at: plan.origin, where: 'home' }];
}
// put an errand into a plan: be at the place at minute t for `stay` minutes, walking there from wherever the plan has
// the person stand at that hour and back; nothing is added if it does not fit the day or the route is not walkable
function addVisit(S, plan, kind, place, t, stay, where) {
  const stays = plan._stays || (plan._stays = lifeStays(plan));
  for (const s of stays) {
    if (where && s.where !== where) continue;
    const near = Math.hypot(place.x - s.at.x, place.y - s.at.y) < 0.5;
    const route = near ? null : lifeRoute(S, s.at, place);
    if (!near && !route) continue;
    const out = route ? Math.max(1, Math.ceil(route.length / WALK_SPEED)) : 0;
    const go = Math.round(t) - out, end = Math.round(t) + stay + out;
    if (go < s.from || end > s.to || go < 0 || end >= DAY_MINUTES) continue;
    if (plan.workSegments?.some(step => step.start < end && step.end > go)) continue;
    const V = plan.visits || [];
    if (V.some(v => go < v.end + 2 && end > v.go - 2)) return null;
    const stop = route ? route.points[route.points.length - 1] : place;
    const v = { kind, place: { x: stop.x, y: stop.y }, go, at: go + out, back: go + out + stay, end, route, pose: LIFE_POSE[kind] || 'stand' };
    V.push(v); V.sort((x, y) => x.go - y.go); plan.visits = V;
    return v;
  }
  return null;
}
// a child walks along with a grown-up: to the same place at the same time, from the child's own spot in the yard
const copyVisit = (S, plan, v) => addVisit(S, plan, v.kind, v.place, v.at, v.back - v.at, 'home');
const nearestBuild = (g, kind, p, reach) => {
  let best = null, bd = reach;
  for (const b of g.builds || []) if (b.kind === kind && b.state !== 'ruin' && !b.dry && !b.closed) { const d = Math.hypot(b.x - p.x, b.y - p.y); if (d < bd) { bd = d; best = b; } }
  return best;
};

// rites: the hour of the funeral or the feast decides when the mourners and the guests walk
function riteHours(S, plan, a, light) {
  const own = S.hero && S.hero.raise && S.hero.raise.site; // «Строю сам»: a toloka, not a feast
  if (own && own.called !== undefined && Math.hypot(own.x - plan.destination.x, own.y - plan.destination.y) < 16) { plan.rite = 'raising'; return; }
  const r = (S.rites || []).find(x => x.g === a.group && x.until > S.tick && Math.hypot(x.x - plan.destination.x, x.y - plan.destination.y) < 16);
  if (!r) return;
  plan.rite = r.kind;
  if (!plan.route || plan.leave === null) return;
  const out = plan.arrive - plan.depart, back = plan.finish - plan.leave;
  const hour = r.kind === 'funeral' ? 11 * 60 + Math.round((lifeHash(r.t, r.g, 1) - 0.5) * 60) : Math.round(light.sunset * 60) - 60;
  const stay = r.kind === 'funeral' ? (S.tick - r.t <= 1 ? 90 : 40) : 240;
  const depart = hour - out - Math.floor(lifeHash(a.id, S.tick, 2) * 8), leave = Math.min(DAY_MINUTES - 1 - back, hour + stay);
  if (depart < 0 || leave <= depart + out) return;
  plan.depart = depart; plan.arrive = depart + out; plan.leave = leave; plan.finish = leave + back;
  plan._stays = null;
}

function dayLife(S, plans) {
  const light = daylightHours(S.tick), season = seasonOf(S.tick, S.climate), winter = season === 0;
  const kind = S.weather?.kind, wet = kind === 'rain' || kind === 'storm';
  const rise = Math.ceil(light.sunrise * 60), set = Math.floor(light.sunset * 60), day = S.tick;
  const kidsBy = new Map();
  for (let i = 0; i < (S.kids || []).length; i++) { const k = S.kids[i]; if (k.g == null) continue; (kidsBy.get(k.g) || kidsBy.set(k.g, []).get(k.g)).push(k); }
  const ord = new Map();
  for (const g of S.groups) {
    if (g.dead || !g.home) continue;
    const people = [], byId = new Map();
    for (const id of g.members) {
      const a = S._a.get(id), plan = a && plans.get(id);
      if (!plan) continue;
      if (plan.kind === 'rite') { riteHours(S, plan, a, light); continue; }
      if (LIFE_TRIPS.has(plan.kind) || (plan.route && plan.leave === null)) continue;
      const P = { a, plan, house: houseOf(g, a.house) };
      people.push(P); byId.set(id, P);
    }
    const homeOf = P => P.house && !P.house.ruined ? P.house : null;
    // the assembly: on the village's own day of the month the men meet at the stones in the morning
    const thing = buildOf(g, 'thing');
    if (thing && monthDay(g) === day % 30) {
      const meet = rise + 150 + Math.round((lifeHash(g.id, day, 3) - 0.5) * 40);
      for (const P of people) if (P.a.sex === 'm' && P.a.age >= 16 && !P.a.captive && !P.a.thrall)
        addVisit(S, P.plan, 'thing', lifeNear(S, thing, 6, P.a.id * 7 + 1), meet + Math.floor(lifeHash(P.a.id, day, 4) * 10), 90);
    }
    if (S.hero && S.hero.raise) raiseVisits(S, g, people, homeOf, light); // «Строю сам»
    // the bath day: once a week, households in turn after work
    const bath = buildOf(g, 'bath'), bathDay = bath && (day + g.id) % 7 === 0;
    const houses = g.houses.filter(h => !h.ruined), slot = new Map(houses.map((h, i) => [h.id, i]));
    if (bathDay) for (const P of people) {
      const h = homeOf(P); if (!h) continue;
      addVisit(S, P.plan, 'bath', lifeNear(S, bath, 4, P.a.id * 7 + 2), set + 20 + (slot.get(h.id) % 8) * 25, 45, 'home');
    }
    // noon: a meal at home, or brought out to the field by the wife or, if she is out at work too, by a child
    const hungry = new Map();
    if (!winter) for (const P of people) {
      const { a, plan } = P;
      if (!plan.route || plan.sea || !LIFE_NOON.has(plan.kind) || plan.distance < 15) continue;
      const out = plan.arrive - plan.depart, noon = 12 * 60 + Math.round((lifeHash(a.id, day, 5) - 0.5) * 40);
      if (out <= 12) { addVisit(S, plan, 'meal', plan.origin, noon, 40, 'work'); continue; }
      const w = a.spouse && byId.get(a.spouse);
      if (out > 45 || lifeHash(a.id, day, 6) >= 0.7) continue;
      const v = w && w.a.sex === 'f' && a.sex === 'm' && addVisit(S, w.plan, 'lunch', lifeNear(S, plan.destination, 3, a.id * 7 + 3), noon, 30, 'home');
      if (!v) hungry.set(a.id, { at: lifeNear(S, plan.destination, 3, a.id * 7 + 3), noon });
    }
    // water: the youngest grown woman of each household goes to the well in the morning and towards evening
    const women = new Map();
    for (const P of people) {
      const h = homeOf(P); if (!h || P.a.sex !== 'f' || P.a.age < 16 || P.a.age >= 60) continue;
      const cur = women.get(h.id); if (!cur || P.a.age < cur.a.age) women.set(h.id, P);
    }
    const water = new Map();
    for (const [hid, P] of women) {
      const h = homeOf(P), well = nearestBuild(g, 'well', h, LIFE_REACH); if (!well) continue;
      const spot = lifeNear(S, well, 5, P.a.id * 7 + 4), u = lifeHash(hid, day, 7);
      const am = addVisit(S, P.plan, 'water', spot, rise + 60 + Math.round(u * 90), 8, 'home') || addVisit(S, P.plan, 'water', spot, rise - 20, 8, 'home');
      const pm = addVisit(S, P.plan, 'water', spot, set - 120 + Math.round(u * 60), 8, 'home') || addVisit(S, P.plan, 'water', spot, P.plan.finish + 15 + Math.round(u * 20), 8, 'home');
      water.set(hid, [am, pm].filter(Boolean));
    }
    // visits to kin: people at home for the day go to see their parents, children, brothers and sisters
    const houseOfPerson = id => { const o = S._a.get(id); return o && o.group === g.id ? houseOf(g, o.house) : null; };
    const children = new Map();
    for (const P of people) for (const p of [P.a.mother, P.a.father]) if (p) (children.get(p) || children.set(p, []).get(p)).push(P.a.id);
    for (const P of people) {
      const { a, plan } = P, h = homeOf(P);
      if (!h || a.age < 16) continue;
      if (lifeHash(a.id, day, 8) >= (wet ? 0.08 : a.age >= 55 ? 0.3 : 0.2)) continue;
      const kin = [];
      for (const id of [a.mother, a.father, ...(children.get(a.id) || [])]) { const k = id && houseOfPerson(id); if (k && !k.ruined && k.id !== h.id) kin.push(k); }
      if (a.mother) for (const o of g.members) { const s = S._a.get(o); if (s && s !== a && s.mother === a.mother) { const k = houseOf(g, s.house); if (k && !k.ruined && k.id !== h.id) kin.push(k); } }
      const uniq = [...new Map(kin.map(k => [k.id, k])).values()].filter(k => Math.hypot(k.x - h.x, k.y - h.y) < LIFE_REACH * 1.5);
      if (!uniq.length) continue;
      const k = uniq[Math.floor(lifeHash(a.id, day, 9) * uniq.length)];
      const t = 14 * 60 + Math.round(lifeHash(a.id, day, 10) * 120);
      addVisit(S, plan, 'kin', lifeGate(S, g, k, true), Math.min(t, set - 90), 60 + Math.round(lifeHash(a.id, day, 11) * 40), 'home');
    }
    // old people sit at the gate in the morning and in the afternoon, when it is warm and dry
    if (!wet && !(winter && kind !== 'clear')) for (const P of people) {
      const { a, plan } = P, h = homeOf(P);
      if (!h || a.age < 55) continue;
      const gate = lifeNear(S, lifeGate(S, g, h, true), 1.5, a.id * 7 + 5), u = lifeHash(a.id, day, 12);
      addVisit(S, plan, 'bench', gate, Math.max(rise + 120, 10 * 60) + Math.round(u * 40), winter ? 45 : 90, 'home');
      addVisit(S, plan, 'bench', gate, Math.min(set - 100, 16 * 60) + Math.round(u * 40), winter ? 40 : 80, 'home');
    }
    // a summer evening: after work people sit out at their gates and talk with the neighbours
    if (!wet && !winter) for (const P of people) {
      const { a, plan } = P, h = homeOf(P);
      if (!h || a.age < 16 || lifeHash(a.id, day, 19) >= 0.3) continue;
      const from = Math.max(set - 30, plan.route && !plan.sea ? plan.finish : set - 30) + 10 + Math.round(lifeHash(a.id, day, 20) * 30);
      addVisit(S, plan, 'bench', lifeNear(S, lifeGate(S, g, h, true), 2, a.id * 7 + 8), from, 40 + Math.round(lifeHash(a.id, day, 21) * 40), 'home');
    }
    // the evening: men in the tavern, young women spinning together in winter
    const tavern = tavernOf(g) || innOf(g);
    if (tavern) for (const P of people) {
      const { a, plan } = P;
      if (a.sex !== 'm' || a.age < 18 || a.age >= 60 || a.captive || a.thrall) continue;
      if (lifeHash(a.id, day, 13) >= (winter ? 0.25 : 0.15)) continue;
      const from = Math.max(set, plan.route ? plan.finish : set) + 30 + Math.round(lifeHash(a.id, day, 14) * 40);
      addVisit(S, plan, tavern.kind === 'inn' ? 'inn' : 'tavern', lifeNear(S, tavern, 6, a.id * 7 + 6), from, 80 + Math.round(lifeHash(a.id, day, 15) * 60), 'home');
    }
    if (houses.length && spinningBee(S, g)) {
      const loom = S.hero && worksAt(g, 'loom'), host = loom || houses[Math.floor(lifeHash(g.id, day, 16) * houses.length)], spot = loom ? raiseFace(loom, loom.footprint.depth / 2 + 2) : lifeGate(S, g, host, true); // 58-town-works: they spin where the looms are
      for (const P of people) {
        const { a, plan } = P;
        if (a.sex !== 'f' || a.age < 16 || a.age >= 30 || lifeHash(a.id, day, 17) >= 0.7) continue;
        addVisit(S, plan, 'spin', lifeNear(S, spot, 3, a.id * 7 + 7), Math.max(set, plan.route ? plan.finish : set) + 30, 180, 'home');
      }
    }
    // children
    const common = (S.hero && S.hero.raise && raiseSwing(S, g, g.geometry?.center || g.home)) || (g.geometry?.common?.kind === 'green' && g.geometry.common) || nearestBuild(g, 'well', g.geometry?.center || g.home, LIFE_REACH) || g.home;
    for (const k of kidsBy.get(g.id) || []) {
      const n = (ord.get(k.mo + ':' + k.t) || 0); ord.set(k.mo + ':' + k.t, n + 1);
      const carer = S._a.get(k.mo) || S._a.get(k.fa); if (!carer) continue;
      const age = (day - k.t) / 360, mother = byId.get(k.mo), father = byId.get(k.fa), parent = mother || father;
      const h = houseOf(g, carer.house), home = roofOf(g, carer, h), seed = (k.mo || 0) * 31 + k.t * 7 + n;
      const yard = lifeNear(S, lifeGate(S, g, home, false), 3, seed);
      const base = { kind: 'yard', home: h ? h.id : null, origin: yard, destination: yard, route: null, distance: 0, depart: 0, arrive: 0, leave: null, finish: DAY_MINUTES,
        kid: { born: k.t, mother: k.mo || null, father: k.fa || null, sex: k.sex, age: Math.floor(age) } };
      const fishing = [k.mo, k.fa].map(id => id && plans.get(id)).find(p => p?.fishing?.child?.born === k.t);
      let plan = base;
      if (fishing) plan = { ...fishing, kind: 'riverFish', with: fishing === plans.get(k.mo) ? k.mo : k.fa, kid: base.kid };
      else if (age < 2 && mother && !mother.plan.sea) plan = { ...mother.plan, visits: mother.plan.visits?.map(v => ({ ...v })), kind: 'carried', with: k.mo, kid: base.kid, _stays: null };
      else if (age >= 12) {
        const elder = (k.sex === 'm' ? father : mother) || parent;
        if (elder && elder.plan.kind !== 'home' && !elder.plan.sea) plan = { ...elder.plan, visits: elder.plan.visits?.filter(v => !['thing', 'tavern', 'inn', 'spin', 'lunch'].includes(v.kind)).map(v => ({ ...v })), kind: 'beside', work: elder.plan.kind, with: elder.a.id, kid: base.kid, _stays: null };
      }
      if (plan === base) {
        if (parent && h) {
          for (const v of parent.plan.visits || []) if (v.kind === 'bath' || (v.kind === 'kin' && age < 7)) copyVisit(S, plan, v);
          if (k.sex === 'f' && age >= 8 && mother) for (const v of water.get(h.id) || []) if (mother.plan.visits?.includes(v)) copyVisit(S, plan, v);
        }
        const worker = age >= 8 && [father, mother].find(p => p && hungry.has(p.a.id));
        if (worker) { const m = hungry.get(worker.a.id); if (addVisit(S, plan, 'lunch', m.at, m.noon, 30)) hungry.delete(worker.a.id); }
        if (age >= 6 && !wet && !(winter && kind === 'storm')) {
          const spot = lifeNear(S, common, (common.radius || 8) * 0.7, seed + 1), u = lifeHash(seed, day, 18);
          const t = (winter ? 11 * 60 + 30 : 10 * 60 + 30) + Math.round(u * 60), stay = winter ? 90 + Math.round(u * 60) : 240 + Math.round(u * 90);
          addVisit(S, plan, 'play', spot, Math.min(t, set - stay - 20), stay);
        }
      }
      delete plan._stays;
      plans.set('kid:' + (k.mo || 0) + ':' + k.t + ':' + n, plan);
    }
    for (const P of people) delete P.plan._stays;
  }
}
// the key of a child's plan in the day's plans, in the order of S.kids (twins are told apart by their order)
function kidPlanKeys(S) {
  const ord = new Map();
  return (S.kids || []).map(k => { const id = (k.mo || 0) + ':' + k.t, n = ord.get(id) || 0; ord.set(id, n + 1); return 'kid:' + id + ':' + n; });
}
// where a person on an errand is at this minute; false if the minute is not within one
function visitPosition(visits, minute, position) {
  for (const v of visits) {
    if (minute <= v.go || minute >= v.end) continue;
    if (!v.route) { position.x = v.place.x; position.y = v.place.y; return true; }
    const f = minute < v.at ? (minute - v.go) / Math.max(1, v.at - v.go) : minute <= v.back ? 1 : (v.end - minute) / Math.max(1, v.end - v.back);
    positionOnRoute(v.route, f * v.route.length, position);
    return true;
  }
  return false;
}
// what the person is doing at this minute: the key of LIFE_WORD
function routineDoing(plan, minute) {
  const work = plan.workSegments?.find(s => s.start <= minute && minute < s.end);
  if (work) return work.route ? 'walk' : 'work';
  for (const v of plan.visits || []) if (minute > v.go && minute < v.end) return minute < v.at || minute > v.back ? 'walk' : v.kind;
  if (plan.mapFishing && minute >= plan.mapFishing.back) return 'home';
  const k = plan.kind, carried = k === 'carried';
  const at = carried ? 'carried' : k === 'yard' ? 'yard' : k === 'beside' ? 'beside' : k === 'rite' ? plan.rite || 'feast' : k === 'home' ? 'home' : 'work';
  if (!plan.route) return at;
  if (plan.sea) return minute <= plan.depart || minute >= plan.finish ? 'home' : minute < plan.atPier || minute > plan.land ? 'walk' : 'work';
  if (minute <= plan.depart || (plan.leave !== null && minute >= plan.finish)) return carried ? 'carried' : 'home';
  if (minute < plan.arrive || (plan.leave !== null && minute > plan.leave)) return carried ? 'carried' : 'walk';
  return at;
}
