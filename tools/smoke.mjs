// Smoke test: runs a few island worlds and checks invariants. Exit code 1 on any failure.
// Usage: node tools/smoke.mjs [worlds=3] [years=40]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { checkPhysical } from './physical-check.mjs';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');

// A well-fed founder should regain some energy over a day.
{
  const S = SIM.newWorld(5000, {});
  const founder = S.agents[0];
  const tiredEnergy = 0.25;
  founder.energy = tiredEnergy;
  SIM.step(S);
  assert.ok(founder.energy > tiredEnergy, 'A well-fed founder did not recover energy');
}

// Protect the geography and setup contract used by the opening controls.
{
  const start = { settlers: 'fishers', homelands: 3 };
  for (const seed of [0, 5000, 31337, 0xffffffff]) {
    const automatic = SIM.newWorld(seed);
    assert.equal(SIM.serialize(automatic), SIM.serialize(SIM.newWorld(seed)));
    const terrains = new Set();
    for (const island of Object.keys(SIM.ISLANDS)) {
      const setup = { ...start, island, climate: 'north' };
      const S = SIM.newWorld(seed, {}, setup);
      assert.equal(S.islandType, island);
      assert.equal(S.climate, 'north');
      assert.deepEqual(S.setupUsed, start);
      assert.equal(S.homelands.length, 3);
      assert.ok(S.homelands.every(home => home.origin === 'fishers'));
      assert.equal(S.ter.length, 50 * 50);
      assert.ok(S.ter.startsWith('s'.repeat(50)));
      assert.equal(S.nodes.filter(n => !n.kind).length, 16);
      assert.equal(S.nodes.filter(n => n.kind === 'fish').length, 11);
      if (island === 'springs') {
        assert.equal(S.river, null);
        assert.ok(S.springs.filter(spring => spring.perennial).length >= 3);
      } else {
        assert.ok(S.river.some(([x]) => x >= 0));
        assert.ok(Object.keys(S.ford).some(c => S.ter[c] === 'w'));
      }
      assert.equal(SIM.serialize(SIM.restore(SIM.serialize(S))), SIM.serialize(S));
      terrains.add(S.ter);
    }
    assert.equal(terrains.size, Object.keys(SIM.ISLANDS).length);
  }
  assert.equal(SIM.seasonOf(105, 'north'), 0);
  assert.equal(SIM.seasonOf(105, 'temperate'), 1);
  assert.equal(SIM.seasonOf(348, 'north'), 0);
  assert.equal(SIM.seasonOf(348, 'south'), 3);
  console.log('islands: seeded starts, all seven profiles, north season, fords, springs, supplies and save/load passed');
}

// Without mature timber, housing must still be possible with gathered wattles.
{
  const S = SIM.newWorld(255);
  let village;
  // the window is wide enough for small shifts of history (Б8 moved it to year 12.3 on this seed; timber from taken-apart
  // ruins moved it to 16.3)
  for (let day = 0; day < 24 * 360 && !village; day++) {
    SIM.step(S);
    village = S.groups.find(g => g.site?.wattles);
  }
  assert.ok(village && S.stats.timberGone !== undefined, 'Expected a wattle house after timber ran out');
  assert.equal(village.site.materials.wood, 0);
  assert.equal(village.site.materials.fuel, 1);
  const restored = SIM.restore(SIM.serialize(S));
  // A seasonal pause can push completion beyond the following winter.
  // wait for this village's own wattle house: another village may finish one first
  const own = W => (W._g.get(village.id).wattleHomes || 0) >= 1;
  for (let day = 0; day < 2 * 360 && !own(restored); day++) {
    SIM.step(S);
    SIM.step(restored);
  }
  assert.ok(restored.stats.wattleHomes >= 1, 'The wattle house never finished');
  assert.ok(restored._g.get(village.id).houses.some(h => h.earth && !h.ruined));
  assert.equal(SIM.serialize(restored), SIM.serialize(S), 'Reload changed construction of the wattle house');
}

// One harvest, one village: only the stored hay changes the winter decision.
{
  const S = SIM.newWorld(5000, {}, { settlers: 'colonists', climate: 'temperate' });
  for (let day = 0; day < 302; day++) SIM.step(S);
  const village = S.groups.find(g => g.home && g.hayEvents?.hay && g.hay >= SIM.livestockView(S, g).winterHay);
  assert.ok(village, 'A village should cut, dry and carry enough hay in its first summer');
  // Give the head of the village the cattle to exercise ownership after a winter loss.
  const owner = S._a.get(village.leader);
  for (const kind of ['cow', 'sheep']) {
    for (const id of village.members) {
      const person = S._a.get(id);
      if (person.livestock) delete person.livestock[kind];
    }
    (owner.livestock ||= {})[kind] = village.livestock[kind];
  }
  const snapshot = SIM.serialize(S), loaded = SIM.restore(snapshot), shortage = SIM.restore(snapshot);
  const before = SIM.livestockView(S, village);
  assert.deepEqual(SIM.livestockView(loaded, loaded._g.get(village.id)), before);
  assert.ok(SIM.eventById(S, before.events.hay).causes.includes(before.events.mow));
  shortage._g.get(village.id).hay = 0;
  for (let day = 0; day < 96; day++) {
    SIM.step(S);
    SIM.step(loaded);
    SIM.step(shortage);
  }
  assert.equal(SIM.serialize(loaded), SIM.serialize(S), 'Reload changed harvest or overwintering');
  const full = SIM.livestockView(S, S._g.get(village.id));
  const short = SIM.livestockView(shortage, shortage._g.get(village.id));
  assert.equal(full.events.cull, undefined);
  assert.ok(short.events.cull && SIM.eventById(shortage, short.events.cull).causes.includes(before.events.hay));
  assert.ok(short.animals.cow < full.animals.cow, 'A shortage of fodder should reduce survival');
  const privatelyOwned = short.owners.reduce((total, a) => total + (a.animals.cow || 0), 0);
  assert.ok(Math.abs(privatelyOwned - short.animals.cow) < 1e-6, 'The leader shares in the losses of their own herd');
  console.log('livestock: harvest, winter decision, chronicle and save/load passed');
}

// One controlled coast exercises five plans without choosing a village's social rules. Ж4: the four village plans
// lay streets and lots by the elder's plan (the plan type sets the square and the axis); farmsteads keep the old rules.
{
  const S = SIM.newWorld(5000);
  S.ter = Array.from({ length: 2500 }, (_, i) => i % 50 < 12 ? 's' : i % 50 === 12 ? 'b' : 'g').join('');
  S.river = null;
  S.navV++;
  const g = S.groups[0];
  g.home = { x: 325, y: 510 };
  g.landing = { x: 250, y: 510 };
  g.plan = { ux: 0, uy: 1, street: { a: { x: 325, y: 366 }, b: { x: 325, y: 654 }, width: 6 }, k: 0 };
  for (const type of ['street', 'shore', 'cluster', 'ring', 'hamlets']) {
    g.planType = type;
    if (type === 'hamlets' || type === 'ring') { delete g.town; delete g.geometry; } // a new village of this plan
    const plots = SIM.plotCandidates(S, g), layout = SIM.planGeometry(S, g);
    assert.ok(plots.length >= 6, `too few valid plots for ${type}`);
    assert.equal(layout.type, type);
    assert.ok(plots.every(p => p.x >= 246 && p.entrance.x >= 240 && p.frontage.x >= 240));
    if (type !== 'hamlets') {
      // the main street runs along the shore; every lot faces its street: the door between the house and the street
      const main = layout.paths.find(p => p.kind === 'street'), [a, b] = main.points;
      assert.ok(Math.abs(a.x - b.x) < 1 && plots.every(p => p.lot && Math.hypot(p.entrance.x - p.frontage.x, p.entrance.y - p.frontage.y) < Math.hypot(p.x - p.frontage.x, p.y - p.frontage.y)));
      assert.ok(plots.every(p => Math.abs(p.angle - Math.atan2(b.y - a.y, b.x - a.x)) % Math.PI < 1e-9), `${type}: a house turned off its street`);
    }
    if (type === 'ring') {
      assert.ok(layout.common.kind === 'pen');
      const granary = SIM.placeBy(S, g, 'granary');
      assert.ok(granary && granary.lots && Math.hypot(granary.x - layout.common.x, granary.y - layout.common.y) >= layout.common.radius);
    }
    if (type === 'cluster') assert.equal(layout.common.kind, 'green');
    if (type === 'hamlets') assert.ok(Math.min(...plots.map(p => Math.hypot(p.x - g.home.x, p.y - g.home.y))) > 28);
    const restored = SIM.restore(SIM.serialize(S));
    assert.deepEqual(SIM.plotCandidates(restored, restored._g.get(g.id)), plots);
  }
  g.houses.push({ id: 'old-yard', x: 342, y: 525 });
  g.planType = 'ring';
  SIM.plotCandidates(S, g);
  assert.deepEqual(g.houses[0], { id: 'old-yard', x: 342, y: 525 }, 'A change of plan moved an existing house');
}

const W = +(process.argv[2] || 3), Y = +(process.argv[3] || 40);
let fail = 0, totalStepMs = 0, totalPersonDays = 0;
const microsPerPersonDay = (ms, personDays) => (ms * 1000 / Math.max(1, personDays)).toFixed(2);
const bad = (seed, msg) => { fail++; console.error(`FAIL seed ${seed}: ${msg}`); };
for (let i = 0; i < W; i++) {
  const seed = 5000 + i * 7919, S = SIM.newWorld(seed, {}), t0 = Date.now();
  let wet = 0, samples = 0, stepMs = 0, personDays = 0;
  const reported = new Set(), previousFailures = fail;
  try {
    for (let start = 0; start < 360 * Y; start += 90) {
      const end = Math.min(start + 90, 360 * Y), ts = performance.now();
      // Keep the same first-day sampling schedule while timing only the simulation.
      personDays += S.agents.length;
      SIM.step(S);
      stepMs += performance.now() - ts;
      for (const a of S.agents) {
        samples++;
        if (!Number.isFinite(a.x) || !Number.isFinite(a.y) || !Number.isFinite(a.wealth) || !Number.isFinite(a.energy)) throw new Error(`NaN in agent ${a.id} at tick ${S.tick}`);
        const c = Math.floor(a.y / 20) * 50 + Math.floor(a.x / 20), t = S.ter[c];
        if (t === 's' || (t === 'w' && !S.bridge[c] && !S.ford[c] && !S.frozen)) wet++;
      }
      checkPhysical(SIM, S, (id, message) => {
        if (reported.has(id)) return;
        reported.add(id);
        const year = Math.floor(S.tick / 360), day = S.tick % 360;
        bad(seed, `год ${year}, день ${day}, ${message}`);
      });
      const blockStart = performance.now();
      for (let d = start + 1; d < end; d++) {
        personDays += S.agents.length;
        SIM.step(S);
      }
      stepMs += performance.now() - blockStart;
    }
  } catch (e) { bad(seed, `exception: ${e.stack}`); continue; }
  const pop = SIM.popOf(S);
  if (pop <= 0) bad(seed, 'everyone died');
  if (wet / Math.max(1, samples) > 0.01) bad(seed, `${wet} of ${samples} agent samples stand in water`);
  if (!S.events.every(e => typeof e.text === 'string' && e.text.length)) bad(seed, 'event without text');
  // Ж2: every standing house of a living village is roofed with a known material, and the roof survives a reload
  for (const g of S.groups) if (!g.dead && g.home) for (const h of g.houses) if (!h.ruined && h.built < S.tick - 30 && !SIM.ROOF[h.roof]) bad(seed, `house ${h.id} in ${g.name} has no roof`);
  const snap = SIM.serialize(S), R = SIM.restore(snap);
  for (const g of S.groups) for (const h of g.houses) { const r = R._g.get(g.id)?.houses.find(x => x.id === h.id); if (r && (r.roof !== h.roof || r.roofT !== h.roofT)) bad(seed, `roof of ${h.id} lost on reload`); }
  for (let d = 0; d < 360; d++) SIM.step(R);
  totalStepMs += stepMs;
  totalPersonDays += personDays;
  console.log(`${fail === previousFailures ? 'ok' : 'failed'} seed ${seed}: ${Y} years, population ${pop}, groups ${S.groups.length}, ${Date.now() - t0} ms, ${microsPerPersonDay(stepMs, personDays)} мкс/человеко-день`);
}
if (fail) { console.error(`${fail} failure(s)`); process.exit(1); }
console.log(`simulation: ${microsPerPersonDay(totalStepMs, totalPersonDays)} мкс/человеко-день (${totalPersonDays} человеко-дней)`);
console.log('smoke: all good');
