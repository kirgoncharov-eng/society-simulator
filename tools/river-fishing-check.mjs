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
console.log('river fishing: rods, bank routes, parent and grandparent, river stock, food and mid-day save passed');
