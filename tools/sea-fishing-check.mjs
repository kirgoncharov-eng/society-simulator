import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs');
const S = SIM.newWorld(12919, {});
const gid = 47, day = 249; // m70: a pier and two boats with crews on the same day
const voyages = d => [...new Map([...d.plans.values()].filter(p => p.sea?.village === gid)
  .map(p => [p.sea.boat, p.sea])).values()];
const cell = p => Math.floor(p.y / 20) * 50 + Math.floor(p.x / 20);
while (S.tick < day) SIM.step(S);

const g = S._g.get(gid), view = SIM.seaFishingView(S, gid), saved = SIM.serialize(S);
const pier = g.builds.find(b => b.id === view.launch.pier);
assert.equal(pier.kind, 'pier');
assert.equal(pier.materials.wood, 6);
assert.equal(S.ter[pier.water], 's');
assert.ok(S.stats.seaBoatsBuilt >= 2);
assert.equal(SIM.BUILD_KINDS.fboat.wood, 8);

// Exercise both launch sites with the same fleet and crew, independent of the day
// the village chooses to build its pier.
const beach = SIM.restore(saved), beachVillage = beach._g.get(gid);
beachVillage.builds = beachVillage.builds.filter(b => b.kind !== 'pier');
const beachTrips = voyages(SIM.prepareDay(beach));
assert.equal(beachTrips.length, 2);
assert.ok(beachTrips.every(v => v.launch.pier === null));

const forecast = SIM.prepareDay(S), trips = voyages(forecast);
assert.equal(trips.length, 2);
assert.deepEqual(trips[0].launch, trips[1].launch);
assert.equal(trips[0].launch.pier, pier.id);
assert.notEqual(trips[0].sector, trips[1].sector);
assert.ok(trips.every(t => t.crew.length >= 1 && t.crew.length <= 2));
assert.ok(trips.some(t => t.crew.length === 2));
const crew = trips.flatMap(t => t.crew);
assert.equal(new Set(crew).size, crew.length);
assert.ok(trips.every((t, i) => t.boat === beachTrips[i].boat));
assert.deepEqual(forecast.end._g.get(gid).landing, g.landing);
for (const v of trips) {
  assert.ok(v.sail < v.fishAt && v.fishAt < v.leave && v.leave < v.land);
  assert.equal(v.seaCells[0], pier.water);
  for (let i = 0; i < v.seaCells.length; i++) {
    const c = v.seaCells[i];
    assert.equal(S.ter[c], 's');
    if (i) {
      const before = v.seaCells[i - 1];
      assert.equal(Math.abs(c % 50 - before % 50) + Math.abs(Math.floor(c / 50) - Math.floor(before / 50)), 1);
    }
  }
  for (const id of v.crew) {
    const p = forecast.plans.get(id), a = {}, boat = {};
    assert.ok(p.depart < v.sail && p.finish > v.land);
    assert.equal(SIM.seaBoatPosition(v, v.sail - 1, boat), false);
    assert.equal(SIM.seaBoatPosition(v, v.fishAt, boat), true);
    SIM.routinePosition(p, v.fishAt, a);
    assert.deepEqual(a, boat);
    assert.equal(S.ter[cell(a)], 's');
    SIM.routinePosition(p, p.finish, a);
    assert.deepEqual(a, p.origin);
  }
  assert.ok(v.catch > 0);
  assert.equal(forecast.end._g.get(gid).fishingBoats.find(b => b.id === v.boat).last.tick, day + 1);
}
const dayCatch = [...new Map([...forecast.plans.values()].filter(p => p.sea)
  .map(p => [p.sea.boat, p.sea])).values()].reduce((n, v) => n + (v.catch || 0), 0);
assert.ok(Math.abs((forecast.end.stats.seaCatch - S.stats.seaCatch) - dayCatch) < 1e-8);
assert.equal(SIM.serialize(S), saved); // Looking ahead never pays the catch.
const mid = Math.min(...trips.map(t => t.fishAt));
SIM.advanceMinutes(S, mid);
assert.equal(S.tick, day);
assert.equal(S.stats.seaCatch, JSON.parse(saved).stats.seaCatch);
const loaded = SIM.restore(SIM.serialize(S));
assert.deepEqual(voyages(SIM.prepareDay(loaded)), trips);
SIM.advanceMinutes(loaded, SIM.DAY_MINUTES - mid);
assert.equal(SIM.serialize(loaded), SIM.serialize(forecast.end));
const after = loaded.stats.seaCatch;
SIM.advanceMinutes(loaded, 90);
assert.equal(loaded.stats.seaCatch, after);

let storm;
for (let rng = 0; rng < 500; rng++) {
  const w = SIM.restore(saved); w.weather.rng = rng;
  const d = SIM.prepareDay(w);
  if (d.end.weather.kind === 'storm') { storm = d; break; }
}
assert.ok(storm);
assert.ok([...storm.plans.values()].every(p => !p.sea));
assert.equal(storm.end.stats.seaCatch, JSON.parse(saved).stats.seaCatch);
const empty = SIM.restore(saved), noFleet = empty._g.get(gid);
noFleet.fboats = 0;
noFleet.fishingBoats = [];
assert.equal(voyages(SIM.prepareDay(empty)).length, 0);
console.log('sea fishing: natural pier, two boats, disjoint crews/sectors, route geometry, save at sea, one unload, storm and no fleet passed');
