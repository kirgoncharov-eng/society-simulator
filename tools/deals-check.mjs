// КМ1.1 acceptance check: a deal about a common mill, from the offer to the end.
// 1. A world without commands is the world as it was: with --old <sim.cjs> (the engine before the change) the
//    snapshots of three seeds must match byte for byte every year.
// 2. With a command: an offer is answered at the next day boundary; the answer and its reasons are in the chronicle;
//    a deal is kept or broken by what happens; a mill built with a contribution pays grain after every harvest;
//    the end of a deal is in the chronicle too, with its causes.
// 3. Save and load in the middle of a deal: the loaded world goes on exactly as the one that was never saved.
// 4. КМ1.6, the mill for three: a man of one village brings two others together; either head may refuse, each with
//    his reasons; the neighbours give timber and grain, grind at the new mill even in a feud, and their right to it
//    stands in the register with its basis until its years run out.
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

// 4. the mill for three (seed 5000, year 10): Роин of «Престол Олро» brings «Артель Исан» (the river) and
//    «Синдикат Элан» (no place for a mill of its own) together
{
  const S = SIM.newWorld(5000, {}); run(S, 360 * 10);
  const G = n => S.groups.find(g => g.name === n);
  const olro = G('Престол Олро'), isan = G('Артель Исан'), elan = G('Синдикат Элан'), nuto = G('Община Нуто');
  const roin = S.agents.find(a => a.name === 'Роин' && a.group === olro.id);
  assert.ok(olro && isan && elan && nuto && roin, 'the scene of the mill for three has changed');
  assert.equal(SIM.propose(S, { from: roin.id, to: isan.id, kind: 'mill', rent: 2, years: 4, partner: { group: elan.id, wood: 6 } }).ok, false, 'he gives nothing himself: he cannot ask to be paid');
  assert.equal(SIM.propose(S, { from: roin.id, to: isan.id, kind: 'mill', grain: 5, rent: 2, years: 4, partner: { group: isan.id, wood: 6 } }).ok, false, 'the neighbours are another village');
  // a preview changes nothing and tells who would refuse
  const draft = { from: roin.id, to: olro.id, kind: 'mill', grain: 0, days: 0, rent: 0, years: 5, until: S.tick + 360, partner: { group: nuto.id, wood: 30 } };
  const before = SIM.serialize(S), jp = SIM.judgeDeal(S, draft);
  assert.equal(SIM.serialize(S), before, 'judging a draft changes nothing');
  assert.ok(!jp.ok && jp.p && !jp.p.ok && jp.p.hard.some(h => h[0] === 'pCantGive'), 'the neighbours cannot give timber they do not have');
  // the same offer through the queue at the day boundary (КМ1.2) keeps the neighbours' share
  {
    const Q = SIM.restore(before), day = Q.tick;
    assert.ok(SIM.queueDayIntent(Q, { id: 'three-1', day, revision: 1, kind: 'mill', offer: { from: roin.id, to: isan.id, grain: 10, rent: 3, years: 4, until: day + 360, partner: { group: elan.id, wood: 6, grain: 10 } } }));
    SIM.step(Q);
    const qid = SIM.dayIntentView(Q, 'three-1').result.id;
    assert.equal(SIM.dealView(Q, qid).state, 'offer', 'a queued offer is made at the day boundary and answered at the next');
    SIM.step(Q);
    const q = SIM.dealView(Q, qid);
    assert.ok(q && q.partner && q.partner.group === elan.id && q.partner.wood === 6 && q.state === 'open', 'a queued offer carries the neighbours\' share');
  }
  const rNo = SIM.propose(S, draft);
  const rYes = SIM.propose(S, { from: roin.id, to: isan.id, kind: 'mill', grain: 10, rent: 3, years: 4, until: S.tick + 360, partner: { group: elan.id, wood: 6, grain: 10 } });
  assert.ok(rNo.ok && rYes.ok);
  const woodE = elan.wood, woodI = isan.wood, t0 = S.tick;
  SIM.step(S);
  const no = SIM.dealView(S, rNo.id), yes = SIM.dealView(S, rYes.id);
  assert.equal(no.state, 'refused'); assert.equal(no.refused, 'partner', 'the refusal says whose it is');
  assert.ok(no.partner.reasons.length && SIM.eventById(S, no.ev).why.includes(S._a.get(nuto.leader).name), 'the head who refused is named with his reasons');
  assert.equal(yes.state, 'open');
  assert.ok(Math.abs(elan.wood - (woodE - 6)) < 1e-9 || elan.wood < woodE, 'the neighbours gave their timber');
  const evY = SIM.eventById(S, yes.ev);
  assert.ok(evY && evY.t === t0 + 1 && evY.gs.includes(elan.id) && evY.who.includes(S._a.get(elan.leader).id), 'the deal of three is in the chronicle with both villages and both heads');
  console.log(`day ${evY.t}: ${evY.text} — ${evY.why}`);
  console.log(`day ${evY.t}: ${SIM.eventById(S, no.ev).text} — ${SIM.eventById(S, no.ev).why}`);
  // the mill goes up; the neighbours grind at it
  let k = 0; while (SIM.dealView(S, rYes.id).state === 'open' && k++ < 400) SIM.step(S);
  const built = SIM.dealView(S, rYes.id);
  assert.equal(built.state, 'paying', `the mill for three is built (${built.state})`);
  const right = SIM.rightsOf(S, { group: elan.id });
  assert.equal(right.length, 1); assert.equal(right[0].what, 'grind'); assert.equal(right[0].of, isan.id);
  assert.equal(SIM.millView(S, elan).grindsAt, isan.name, 'the neighbours grind at the new mill');
  console.log(`day ${built.built}: ${SIM.eventById(S, built.builtEv).text} — ${SIM.eventById(S, built.builtEv).why}`);
  // a feud between the villages: without the right the neighbours would lose the mill; with it they keep grinding
  S.hostility[SIM.key(isan.id, elan.id)] = 0.6;
  run(S, 31);
  assert.equal(SIM.millView(S, elan).grindsAt, isan.name, 'in a feud the neighbours still grind: they have the right');
  // save and load with the right standing; the basis outlives the archive cleaning
  const L = SIM.restore(SIM.serialize(S));
  run(S, 360 * 2); run(L, 360 * 2);
  assert.equal(hash(SIM.serialize(S)), hash(SIM.serialize(L)), 'a world loaded with a standing right goes on as the one never saved');
  assert.ok(SIM.eventById(L, SIM.rightsOf(L, { group: elan.id })[0].basis), 'the basis of the neighbours\' right is alive after two years and save/load');
  // the right runs out with its years, and then the feud keeps them from the mill
  S.hostility[SIM.key(isan.id, elan.id)] = 0.6;
  run(S, 360 * 3);
  const over = SIM.dealView(S, rYes.id);
  assert.ok(over.partner.over, 'the right ends with its years');
  assert.equal(SIM.rightsOf(S, { group: elan.id }).length, 0);
  assert.ok(SIM.rightsOf(S, { group: elan.id }, true)[0].endEv, 'the end of the right is in the chronicle');
  S.hostility[SIM.key(isan.id, elan.id)] = 0.6; run(S, 31);
  assert.notEqual(SIM.millView(S, elan).grindsAt, isan.name, 'with the right gone, a feud keeps the neighbours from the mill');
  const evO = SIM.eventById(S, over.partner.endEv);
  console.log(`day ${evO.t}: ${evO.text} — ${evO.why}`);
}
console.log('deals: ok');
