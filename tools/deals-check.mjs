// КМ1.1 acceptance check: a deal about a common mill, from the offer to the end.
// 1. A world without commands is the world as it was: with --old <sim.cjs> (the engine before the change) the
//    snapshots of three seeds must match byte for byte every year.
// 2. With a command: an offer is answered at the next day boundary; the answer and its reasons are in the chronicle;
//    a deal is kept or broken by what happens; a mill built with a contribution pays grain after every harvest;
//    the end of a deal is in the chronicle too, with its causes.
// 3. Save and load in the middle of a deal: the loaded world goes on exactly as the one that was never saved.
// Usage: node tools/deals-check.mjs [--old path/to/old/sim.cjs] [years=30]
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const args = process.argv.slice(2), oi = args.indexOf('--old');
const OLD = oi >= 0 ? require(resolve(args[oi + 1])) : null;
const rest = args.filter((x, i) => i !== oi && i !== oi + 1), YEARS = +(rest[0] || 30);
const hash = s => createHash('sha256').update(s).digest('hex').slice(0, 16);
const run = (S, days) => { for (let i = 0; i < days; i++) SIM.step(S); };

// 1. without commands
if (OLD) {
  for (const seed of [5000, 12919, 20838]) {
    const A = SIM.newWorld(seed, {}), B = OLD.newWorld(seed, {});
    for (let y = 1; y <= YEARS; y++) {
      for (let i = 0; i < 360; i++) { SIM.step(A); OLD.step(B); }
      assert.equal(hash(SIM.serialize(A)), hash(OLD.serialize(B)), `seed ${seed}, year ${y}: the world without commands changed`);
    }
    assert.ok(!('deals' in A), `seed ${seed}: a world without commands got deals`);
    console.log(`seed ${seed}: ${YEARS} yearly snapshots match the old engine (${hash(SIM.serialize(A))})`);
  }
}

// 2. with a command: the scene of «Мельница на троих» (seed 5000, year 10)
const S = SIM.newWorld(5000, {}); run(S, 360 * 10);
const byName = (n, g) => S.agents.find(a => a.name === n && a.group === g.id);
const olro = S.groups.find(g => g.name === 'Престол Олро'), isan = S.groups.find(g => g.name === 'Артель Исан');
const roin = byName('Роин', olro), hayam = byName('Хаям', isan);
assert.ok(roin && hayam, 'the scene has changed: no Роин in «Престол Олро» or Хаям in «Артель Исан»');
const bad = SIM.propose(S, { from: isan.leader, to: isan.id, kind: 'mill', grain: 5, rent: 1, years: 3 });
assert.equal(bad.ok, false, 'a head offering to himself must be turned down before the world sees it');
// Роин is the enemy of his head: a large pay is refused, with reasons and a counter-condition
const r1 = SIM.propose(S, { from: roin.id, to: olro.id, kind: 'mill', grain: 10, days: 20, rent: 15, years: 5, until: S.tick + 300 });
// Хаям's contribution in «Артель Исан» is taken
const r2 = SIM.propose(S, { from: hayam.id, to: isan.id, kind: 'mill', grain: 10, days: 30, rent: 5, years: 4, until: S.tick + 360 });
assert.ok(r1.ok && r2.ok);
const t0 = S.tick;
assert.equal(SIM.dealView(S, r1.id).state, 'offer', 'an offer waits for the day boundary');
SIM.step(S);
const d1 = SIM.dealView(S, r1.id), d2 = SIM.dealView(S, r2.id);
assert.equal(d1.state, 'refused'); assert.ok(d1.reasons.length && d1.counter > 0 && d1.counter < 15, 'a refusal names its reasons and the pay the head would give');
assert.equal(d2.state, 'open');
const ev1 = SIM.eventById(S, d1.ev), ev2 = SIM.eventById(S, d2.ev);
assert.ok(ev1 && ev1.t === t0 + 1 && /отказывает/.test(ev1.text) && ev1.why, 'the refusal and its reasons are in the chronicle');
assert.ok(ev2 && /принимает/.test(ev2.text), 'the acceptance is in the chronicle');
assert.ok(roin.bio.some(b => b[3] === d1.ev), 'the refusal is in the biography of the one who offered');
console.log(`day ${t0 + 1}: ${ev1.text} — ${ev1.why}`);
console.log(`day ${t0 + 1}: ${ev2.text} — ${ev2.why}`);

// 3. save and load in the middle of the deal
run(S, 60);
assert.equal(SIM.dealView(S, r2.id).state, 'open');
const saved = SIM.serialize(S), L = SIM.restore(saved);
for (let i = 0; i < 330; i++) { SIM.step(S); SIM.step(L); }
assert.equal(hash(SIM.serialize(S)), hash(SIM.serialize(L)), 'a world loaded in the middle of a deal goes on as the one never saved');
const built = SIM.dealView(S, r2.id);
assert.ok(built.state === 'paying' || built.state === 'broken', `the mill is built or the deal broken by now (${built.state})`);
if (built.state === 'paying') {
  const b = SIM.eventById(S, built.builtEv);
  assert.ok(b && (b.causes || []).includes(built.ev), 'the built mill is in the chronicle and refers to the deal');
  const L = S._a.get(isan.leader);
  assert.ok(L.bonds && L.bonds[hayam.id] && L.bonds[hayam.id][0] === 'debt', 'the head owes the contributor');
  console.log(`day ${b.t}: ${b.text} — ${b.why}`);
  // the pay after the harvests, to the end of the deal
  run(S, 360 * built.years + 30);
  const paid = SIM.dealView(S, r2.id);
  assert.ok(paid.paidYears >= 1, 'the village pays after the harvest');
  assert.ok(paid.state === 'kept' || paid.state === 'broken' || paid.state === 'void', `the deal has ended (${paid.state})`);
  console.log(`paid ${paid.paid} grain in ${paid.paidYears} of ${paid.years} years`);
}
const end = SIM.dealView(S, r2.id), evE = SIM.eventById(S, end.endEv);
assert.ok(evE && evE.why && (evE.causes || []).includes(end.ev), 'the end of the deal is in the chronicle and refers to its beginning');
// the chronicle of the deal outlives a year's archive cleaning, and a second save and load
run(S, 400);
const S3 = SIM.restore(SIM.serialize(S));
assert.ok(SIM.eventById(S3, end.ev) && SIM.eventById(S3, end.endEv), 'the events of the deal outlive the archive cleaning and save/load');
console.log(`day ${evE.t}: ${evE.text} — ${evE.why}`);
console.log('deals: ok');
