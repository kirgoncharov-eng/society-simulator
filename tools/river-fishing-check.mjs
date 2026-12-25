import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs');

function riverVillage(relation, rods = 10, wood = 8) {
  const w = SIM.newWorld(5000, {}, { climate: 'temperate' });
  const g = w.groups[0];
  const father = w._a.get(g.members.find(id => id !== g.leader));
  const grandpa = w._a.get(g.members.find(id => id !== g.leader && id !== father.id));
  const angler = relation === 'parent' ? father : grandpa;
  w.tick = 150;
  while ((w.tick + 1 + g.id) % 3 || (w.tick + 1 + g.id * 7) % 9 >= 4) w.tick++;
  assert.equal((w.tick + 1 + g.id) % 3, 0);
  assert.ok((w.tick + 1 + g.id * 7) % 9 < 4);
  w.ter = Array.from({ length: 2500 }, (_, i) => i % 50 === 25 ? 'w' : 'g').join('');
  w.riverFish = [{ id: 1024, x: 496, y: 410, kind: 'pool', cap: 1.65, stock: 1.65 }];
  w.ford = {};
  g.home = { x: 450, y: 410 };
  const childHome = { id: 1, ...g.home, entrance: { x: 456, y: 410 }, owner: father.id };
  g.houses = [childHome, { id: 2, x: 430, y: 410, entrance: { x: 436, y: 410 }, owner: grandpa.id }];
  g.wood = wood;
  for (const id of g.members) Object.assign(w._a.get(id), {
    ...g.home, age: 24, energy: 0.95, job: 'farm', house: 1, haul: false, load: 0,
  });
  Object.assign(angler, { job: 'gather', rod: rods });
  father.father = grandpa.id;
  grandpa.age = 58;
  grandpa.house = 2;
  const born = w.tick - 8 * 360;
  w.kids = [{ t: born, fa: father.id, mo: null, sex: 'm', g: g.id, ...g.home }];
  return { w, g, angler, born, childHome };
}

for (const relation of ['parent', 'grandparent']) {
  const { w, angler, born, childHome, g } = riverVillage(relation);
  const snap = SIM.serialize(w);
  const { end, plans } = SIM.prepareDay(w);
  assert.equal(SIM.serialize(w), snap);
  const trip = plans.get(angler.id);
  assert.equal(trip.kind, 'riverFish');
  assert.equal(trip.fishing.child.relation, relation);
  assert.equal(trip.fishing.child.born, born);
  assert.equal(trip.fishing.spot, 1024);
  const child = {}, adult = {};
  for (const t of [trip.depart, trip.arrive, trip.leave, trip.finish]) {
    assert.ok(SIM.riverFishingChildPosition(trip, t, child));
    SIM.routinePosition(trip, t, adult);
    assert.deepEqual(child, adult);
  }
  SIM.riverFishingChildPosition(trip, trip.finish + trip.fishing.child.minutes, child);
  assert.deepEqual(child, childHome.entrance);
  assert.equal(end._a.get(angler.id).rod, 9);
  assert.equal(end.kids.find(k => k.t === born).riverFishSkill, 0.04);
  assert.equal(end.stats.riverFamilyTrips, 1);
  assert.ok(end.stats.riverCatch > 0);
  assert.ok(end._g.get(g.id).freshFood > 0);
  assert.ok(Math.abs(end.riverFish[0].stock + end.stats.riverCatch - 1.65) < 1e-9);
  w.minute = trip.arrive + 10;
  const restored = SIM.restore(SIM.serialize(w));
  assert.deepEqual(SIM.prepareDay(restored).plans.get(angler.id), trip);
  SIM.advanceMinutes(restored, SIM.DAY_MINUTES - restored.minute);
  assert.equal(SIM.serialize(restored), SIM.serialize(end));
}
{
  const { w, angler } = riverVillage('parent', 0);
  const { plans, end } = SIM.prepareDay(w);
  assert.equal(end._a.get(angler.id).rod, 24);
  assert.equal(end.stats.riverRods, 1);
  assert.equal(end.stats.riverCatch, undefined);
  assert.notEqual(plans.get(angler.id).kind, 'riverFish');
  const empty = riverVillage('parent', 0, 0);
  assert.equal(SIM.prepareDay(empty.w).end.stats.riverRods, undefined);
}
{
  const { w } = riverVillage('parent');
  w.tick = 98; // high water, no fishing, the adjacent pool recovers
  w.riverFish[0].stock = 0.2;
  const { end } = SIM.prepareDay(w);
  assert.equal(end.stats.riverCatch, undefined);
  assert.ok(end.riverFish[0].stock > 0.2 && end.riverFish[0].stock < 1.65);
}
{
  const S = SIM.newWorld(12919);
  const spots = SIM.riverFishingView(S);
  assert.ok(spots.length > 2 && new Set(spots.map(p => p.kind)).size > 1);
  assert.ok(spots.every(p => !'ws'.includes(S.ter[Math.floor(p.y / 20) * 50 + Math.floor(p.x / 20)])));
  for (let i = 0; i < 360; i++) SIM.step(S);
  assert.ok(S.stats.riverRods > 0 && S.stats.riverFamilyTrips > 0);
  assert.ok(Object.keys(S.stats.riverSpotsUsed).length > 1);
}
// Л7а: an explicit order replaces part of the hero's working day without changing the autonomous rules.
{
  // a woodcutter without a rod who may leave the wood for the river that morning and would have felled something:
  // island, day, who, spot (when the model moves, RIVER="seed,day,who,spot" tries others)
  const [seed, day, id, spotId] = (process.env.RIVER || '404,216,51,1272').split(',').map(Number), minute = 9 * 60, w = SIM.newWorld(seed);
  while (w.tick < day) SIM.step(w);
  SIM.setHero(w, id);
  w.hero.decide = true;
  const a = w._a.get(id), g = w._g.get(a.group);
  assert.equal(a.job, 'wood');
  assert.equal(a.rod || 0, 0);
  const order = { day: w.tick, minute, kind: 'fishRiver', spot: spotId };
  const initial = SIM.serialize(w);
  const preview = SIM.dayWorkOption(w, order);
  assert.ok(preview.ok, preview.why);
  assert.equal(SIM.serialize(w), initial, 'a preview neither crafts a rod nor uses up fish');
  assert.equal(preview.craft, true);
  assert.deepEqual(preview.segments.map(s => s.kind), ['walk', 'craftRod', 'walk', 'riverFish', 'carryFish']);
  assert.ok(minute < preview.arrive && preview.arrive < preview.until && preview.until < preview.back);
  assert.ok(preview.catch > 0);

  const unaltered = SIM.prepareDay(w).end;
  assert.equal(unaltered.hero.fishWork, undefined);
  assert.deepEqual(SIM.orderDayWork(w, order), preview);
  assert.equal(SIM.orderDayWork(w, order).ok, false, 'cannot repeat the outing');
  w.minute = preview.arrive + 10;
  const saved = SIM.restore(SIM.serialize(w));
  const { end, plans } = SIM.prepareDay(w);
  const plan = plans.get(id), point = {};
  assert.deepEqual(SIM.prepareDay(saved).plans.get(id), plan);
  assert.equal(plan.mapFishing.spot, spotId);
  SIM.routinePosition(plan, w.minute, point);
  assert.deepEqual(point, { x: preview.spot.x, y: preview.spot.y });
  SIM.routinePosition(plan, preview.back, point);
  assert.deepEqual(point, plan.origin);
  assert.equal(SIM.routineDoing(plan, preview.back), 'home');
  assert.equal(end._a.get(id).rod, 23);
  assert.ok(end._g.get(g.id).freshFood > unaltered._g.get(g.id).freshFood);
  assert.ok(end.stats.timberCut < unaltered.stats.timberCut, 'time on the river replaces woodcutting');
  assert.equal(end.stats.riverSpotsUsed[spotId], unaltered.stats.riverSpotsUsed[spotId] + 1);
  const totalFish = world => world.riverFish.reduce((sum, p) => sum + p.stock, 0);
  assert.ok(Math.abs(totalFish(unaltered) - totalFish(end) -
    (end.stats.riverCatch - unaltered.stats.riverCatch)) < 1e-9);
  assert.ok(end.riverFish.find(p => p.id === spotId).stock < unaltered.riverFish.find(p => p.id === spotId).stock);
  assert.deepEqual(end.hero.fishWork, { day: order.day, spot: spotId, minutes: preview.minutes, catch: preview.catch });
  SIM.advanceMinutes(saved, SIM.DAY_MINUTES - saved.minute);
  assert.equal(SIM.serialize(saved), SIM.serialize(end));
  assert.ok(SIM.commitPreparedDay(w, end));
  assert.equal(w.dayWork.orders[0].kind, 'fishRiver', 'committing a forecast returns a new world');

  const ready = SIM.restore(initial);
  ready._a.get(id).rod = 2;
  const withRod = SIM.orderDayWork(ready, order);
  assert.ok(withRod.ok, withRod.why);
  assert.equal(withRod.craft, false);
  assert.deepEqual(withRod.segments.map(s => s.kind), ['walk', 'riverFish', 'carryFish']);
  assert.equal(SIM.prepareDay(ready).end._a.get(id).rod, 1);
  assert.ok(withRod.arrive < preview.arrive);

  const noRod = SIM.restore(initial);
  noRod._g.get(g.id).wood = 0;
  assert.match(SIM.dayWorkOption(noRod, order).why, /не хватает дерева/);
  const highWater = SIM.restore(initial);
  highWater.tick = 100;
  assert.match(SIM.dayWorkOption(highWater, { ...order, day: 100 }).why, /половодье/);
  const before = SIM.restore(initial);
  assert.equal(SIM.dayWorkOption(before, { ...order, spot: -1 }).ok, false);
  assert.equal(SIM.dayWorkOption(before, { ...order, minute: 19 * 60 }).ok, false);
  assert.equal(before.dayWork, undefined);
}

{
  const { w, angler } = riverVillage('parent');
  w.tick++;
  angler.job = 'home';
  w.riverFish.push({ id: 1026, x: 524, y: 410, kind: 'pool', cap: 1.65, stock: 1.65 });
  SIM.setHero(w, angler.id);
  w.hero.decide = true;
  const attempt = { day: w.tick, minute: 9 * 60, kind: 'fishRiver' };
  assert.match(SIM.dayWorkOption(w, { ...attempt, spot: 1026 }).why, /сухого пути/);
  const exact = SIM.orderDayWork(w, { ...attempt, spot: 1024 });
  assert.ok(exact.ok, exact.why);
  const { end } = SIM.prepareDay(w);
  assert.ok(Math.abs(end.riverFish[0].stock + exact.catch - 1.65) < 1e-9);
  assert.equal(end.riverFish[1].stock, 1.65);
}

console.log('river fishing: rods, bank routes, parent and grandparent, river stock, food, map order and mid-day save passed');
