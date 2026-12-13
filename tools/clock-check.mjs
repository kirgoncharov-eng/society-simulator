// A household across the ford has a longer walk while fields are in season.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const DAY = SIM.DAY_MINUTES;
const copy = S => SIM.restore(SIM.serialize(S));

const winter = SIM.newWorld(5000, {}, { climate: 'temperate' });
winter.tick = 179;
const riverX = 25, ford = 30 * 50 + riverX;
winter.ter = Array.from({ length: 2500 }, (_, i) => i % 50 === riverX ? 'w' : 'g').join('');
winter.ford = { [ford]: 1 };
const village = winter.groups[0];
const far = winter._a.get(village.members[1]), near = winter._a.get(village.members[2]);
village.home = { x: 410, y: 410 };
village.houses = [{ id: 1, ...village.home, owner: far.id }];
village.fields = [{ x: 610, y: 410, fert: 1 }, { x: 450, y: 410, fert: 1 }];
village.wsrc = { x: 350, y: 410, d: 60, kind: 'spring' };
village.well = null;
for (const [slot, adult] of [far, near].entries()) {
  Object.assign(adult, { ...village.home, job: 'farm', slot, house: 1, load: 0, haul: false });
}
winter.kids.push({ t: winter.tick - 2 * 360, mo: far.id, fa: null, g: village.id, sex: 'f', ...village.home });
assert.ok(SIM.kidsOf(winter, far));
const before = SIM.serialize(winter);
const { plans, end } = SIM.prepareDay(winter);
const crossing = plans.get(far.id), short = plans.get(near.id);
assert.equal(SIM.serialize(winter), before, 'Planning changed the opening snapshot');
assert.equal(crossing.kind, 'farm');
assert.ok(crossing.commuteMinutes > short.commuteMinutes);
const crossed = new Set();
const riverCenter = riverX * 20 + 10;
for (let i = 1; i < crossing.route.points.length; i++) {
  const a = crossing.route.points[i - 1], b = crossing.route.points[i];
  if (Math.min(a.x, b.x) >= riverCenter || Math.max(a.x, b.x) < riverCenter) continue;
  const ratio = (riverCenter - a.x) / (b.x - a.x);
  crossed.add(Math.floor((a.y + (b.y - a.y) * ratio) / 20) * 50 + riverX);
}
assert.deepEqual([...crossed], [ford], 'The route crossed outside the open ford');
assert.equal(end._a.get(far.id).commute, crossing.commuteMinutes);
assert.equal(end.tick, winter.tick + 1);
const position = {};
SIM.routinePosition(crossing, crossing.depart, position);
assert.deepEqual(position, crossing.origin);
SIM.routinePosition(crossing, crossing.arrive, position);
assert.deepEqual(position, crossing.destination);
SIM.routinePosition(crossing, crossing.finish, position);
assert.deepEqual(position, crossing.origin);

// The shortest chord from the doorstep to the fields would cut through a workshop.
{
  const town = copy(winter), g = town._g.get(village.id), home = g.houses[0];
  home.entrance = { x: 416, y: 410 };
  g.workshop = { x: 421, y: 410, footprint: { width: 6, depth: 8 } };
  const goal = { x: 430, y: 410 };
  const path = SIM.walkPoints(town, home, goal);
  assert.deepEqual(path[0], home.entrance);
  assert.deepEqual(path.at(-1), goal);
  let length = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const segment = Math.hypot(b.x - a.x, b.y - a.y);
    length += segment;
    const samples = Math.ceil(segment * 5);
    for (let j = 0; j <= samples; j++) {
      const x = a.x + (b.x - a.x) * j / samples, y = a.y + (b.y - a.y) * j / samples;
      assert.ok(Math.abs(x - 421) >= 3 || Math.abs(y - 410) >= 4, 'The walk went through the workshop');
    }
  }
  assert.ok(length > 14, 'The detour must contribute to the walk distance');
  const plan = SIM.prepareDay(town).plans.get(far.id);
  assert.deepEqual(plan.origin, home.entrance);
  assert.deepEqual(SIM.prepareDay(copy(town)).plans.get(far.id), plan);
}

// A stale farm assignment must not send people to unworked fields in winter.
const dormant = copy(winter);
dormant.tick = 4;
const off = SIM.prepareDay(dormant).plans.get(far.id);
assert.equal(off.kind, 'home');
assert.equal(off.commuteMinutes, 0);
assert.deepEqual(off.destination, off.origin);
const ritual = copy(dormant);
ritual._a.get(far.id).rite = { x: 610, y: 410, until: 7 };
const riteTrip = SIM.prepareDay(ritual).plans.get(far.id);
assert.equal(riteTrip.kind, 'rite');
assert.ok(riteTrip.destination.x > riverX * 20);
const north = copy(winter);
north.climate = 'north';
north.bridge = { [20 * 50 + riverX]: 1 };
north.tick = 347;
assert.equal(SIM.prepareDay(north).plans.get(far.id).commuteMinutes, 0);
north.tick = 113;
assert.equal(SIM.prepareDay(north).plans.get(far.id).kind, 'farm');

const closed = copy(winter);
closed.ford = {};
assert.ok(SIM.prepareDay(closed).plans.get(far.id).blocked, 'A closed ford allowed passage');
const flooded = copy(winter);
flooded.tick = 100;
flooded.riverSrc = 350;
assert.ok(SIM.prepareDay(flooded).plans.get(far.id).blocked, 'A flooded downstream ford allowed passage');
flooded.riverSrc = 555;
assert.ok(SIM.prepareDay(flooded).plans.get(far.id).blocked, 'A shallow ford opened during flood season');
flooded.bridge = { [20 * 50 + riverX]: 1 };
assert.ok(!SIM.prepareDay(flooded).plans.get(far.id).blocked, 'The bridge was closed by the flood');

// Use an errand that still happens in winter to exercise transitions at both banks.
for (const [climate, days] of [['temperate', [14, 40, 73]], ['north', [355, 49, 99]]]) {
  const firm = days[1];
  for (const day of days) {
    const ice = copy(winter);
    ice.climate = climate;
    ice.tick = day - 1;
    ice._a.get(far.id).rite = { x: 610, y: 410, until: day + 5 };
    assert.equal(SIM.prepareDay(ice).plans.get(far.id).blocked, day !== firm,
      `${climate}, day ${day}: only firm ice at a ford offers a crossing`);
    ice.ford = {};
    assert.ok(SIM.prepareDay(ice).plans.get(far.id).blocked, 'Ice away from a marked crossing opened');
    ice.bridge = { [20 * 50 + riverX]: 1 };
    assert.ok(!SIM.prepareDay(ice).plans.get(far.id).blocked, 'The bridge was closed by ice');
  }
}

const bridged = copy(closed);
bridged.bridge = { [20 * 50 + riverX]: 1 };
assert.ok(SIM.prepareDay(bridged).plans.get(far.id).commuteMinutes < crossing.commuteMinutes);

// An ordinary crew starts harvesting on day 300 even when its village reckons later.
const harvest = copy(winter);
harvest.tick = 299;
harvest.bridge = { [20 * 50 + riverX]: 1 };
const harvestVillage = harvest._g.get(village.id);
harvestVillage.site = { kind: 'workshop', ...harvestVillage.home, need: 17, prog: 0 };
for (const id of harvestVillage.members) harvest._a.get(id).job = 'build';
const harvestDay = SIM.prepareDay(harvest);
assert.ok(harvestVillage.members.some(id => harvestDay.plans.get(id)?.kind === 'farm'));
assert.ok(harvestVillage.members.every(id => harvestDay.plans.get(id)?.kind !== 'build'));
assert.equal(harvestDay.end._g.get(village.id).site?.prog, 0);

const noon = copy(winter);
SIM.advanceMinutes(noon, 14 * 60 + 37);
const loaded = copy(noon);
assert.equal(loaded.minute, 877);
assert.deepEqual(SIM.prepareDay(loaded).plans.get(far.id), crossing);
SIM.advanceMinutes(loaded, DAY - 877);
assert.equal(SIM.serialize(loaded), SIM.serialize(end), 'Midday reload changed midnight');
assert.equal(SIM.eventTime({ t: end.tick, minute: 0 }), winter.tick * DAY);
assert.equal(SIM.eventTime({ t: end.tick, minute: 18 * 60 }), winter.tick * DAY + 18 * 60);
assert.equal(SIM.eventTime({ t: end.tick }), end.tick * DAY);

const snapshots = [1, 7, 30].map(batch => {
  let world = copy(winter);
  for (let elapsed = 0; elapsed < 91; elapsed += batch) {
    SIM.advanceMinutes(world, Math.min(batch, 91 - elapsed) * DAY);
  }
  SIM.advanceMinutes(world, 877);
  world = copy(world);
  SIM.advanceMinutes(world, DAY - 877);
  return SIM.serialize(world);
});
assert.equal(snapshots[0], snapshots[1]);
assert.equal(snapshots[0], snapshots[2]);

// Force an inland route more than 24 km long without giving the walker shortcuts.
const road = copy(winter);
const terrain = new Array(2500).fill('s');
for (let row = 2; row <= 14; row += 2) {
  for (let x = 2; x <= 47; x++) terrain[row * 50 + x] = 'g';
  if (row < 14) terrain[(row + 1) * 50 + (row % 4 === 2 ? 47 : 2)] = 'g';
}
road.ter = terrain.join('');
for (const a of road.agents) { a.x = 50; a.y = 50; }
const traveller = road._a.get(far.id);
traveller.relocation = true;
road._g.get(village.id).home = { x: 950, y: 290 };
const firstLeg = SIM.prepareDay(road);
const march = firstLeg.plans.get(traveller.id);
assert.ok(Math.abs(march.distance * (SIM.CELL_METRES / 20) - 24000) < 0.001);
assert.ok(firstLeg.end._a.get(traveller.id).relocation, 'The long route should continue tomorrow');
const secondLeg = SIM.prepareDay(firstLeg.end);
const resumedMarch = secondLeg.plans.get(traveller.id);
assert.deepEqual(resumedMarch.origin, march.destination);
assert.notDeepEqual(resumedMarch.destination, march.destination);
const cell = p => [Math.floor(p.x / 20), Math.floor(p.y / 20)];
assert.notDeepEqual(cell(resumedMarch.route.points[1]), cell(resumedMarch.origin),
  'Resuming a trip must not walk back to the center of the current cell');

const shortTrip = copy(winter);
shortTrip._a.get(far.id).relocation = true;
shortTrip._g.get(village.id).home = { x: 610, y: 410 };
const arrived = SIM.prepareDay(shortTrip);
assert.equal(arrived.end._a.get(far.id).relocation, undefined);
assert.deepEqual(arrived.plans.get(far.id).destination, { x: 610, y: 410 });

// Force a fatal fight at the leader's wake, triggered by a shock between daily steps.
{
  const world = SIM.newWorld(5000);
  for (let day = 0; day < 29; day++) SIM.step(world);
  const group = world.groups.slice().sort((a, b) => b.members.length - a.members.length)[0];
  const leader = world._a.get(group.leader);
  const guests = group.members.filter(id => id !== leader.id).map(id => world._a.get(id));
  assert.ok(group.home && guests.length >= 4);
  group.cemetery ||= { ...group.home, graves: 0 };
  group.treasury = group.grain = 500;
  leader.age = 45;
  for (const guest of guests) {
    Object.assign(guest, { age: 30, sex: 'm', ambition: 0.9, coop: 0.1, wealth: 30, grainW: 10 });
  }
  const [attacker, victim] = guests;
  attacker.bonds = { [victim.id]: ['enemy', 0, 0.9, 'ссора'] };
  world.rng = 63; // the quarrel at this wake turns fatal
  const killed = world.stats.killed || 0;

  SIM.shock(world, 'decap');

  assert.equal(world.stats.beer.kills, 1, 'Expected one fatal fight at the wake');
  assert.equal(world.events.find(e => e.type === 'brawl')?.who[1], victim.id);
  const reloaded = copy(world);
  for (const state of [world, reloaded]) {
    assert.ok(!state._a.has(victim.id), 'The fatal fight left its victim alive');
    assert.ok(!state._g.get(group.id).members.includes(victim.id));
    assert.equal(state.stats.killed, killed + 1);
  }
  const after = SIM.prepareDay(reloaded).end;
  SIM.step(world);
  assert.equal(SIM.serialize(world), SIM.serialize(after), 'A reload after shock changed the following day');
}

console.log('clock: winter ford, closed crossing, bridge, 14:37 restore, day batches, multi-day trip and wake after shock passed');
