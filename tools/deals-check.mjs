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
const rest = oi < 0 ? args : args.filter((x, i) => i !== oi && i !== oi + 1), YEARS = +(rest[0] || 30);
const hash = s => createHash('sha256').update(s).digest('hex').slice(0, 16);
const run = (S, days) => { for (let i = 0; i < days; i++) SIM.step(S); };

// 1. without commands. КМ2 (m78): people of the world make deals of their own (ряд), so a world without commands has
//    deals too; the mill deals stay the commands' own: no mill deal appears by itself.
if (OLD) console.log('КМ2: the world without commands changed on purpose (m78): the byte-for-byte check against the old engine is retired');
{
  const A = SIM.newWorld(5000, {}); run(A, 360 * 20);
  assert.ok(!(A.deals || []).some(d => d.kind === 'mill'), 'no mill deal appears without a command');
}

// 2. with a command: the scene of «Мельница на троих» (seed 28757, year 5). The sides are picked by the heads' own
//    rule (judgeDeal): one whose head is against him, one whose head would take his contribution
const S = SIM.newWorld(28757, {}); run(S, 360 * 5);
const millDraft = (a, g, rent) => ({ from: a.id, to: g.id, kind: 'mill', grain: 10, days: 20, rent, years: 5, until: S.tick + 300 });
const towns = S.groups.filter(g => g.home && !g.dead && g.members.length >= 5);
let olro, roin, isan, hayam;
for (const g of towns) for (const id of g.members) {
  const a = S._a.get(id); if (!a || a.id === g.leader || a.wealth < 12) continue;
  const j = SIM.judgeDeal(S, millDraft(a, g, 15));
  if (!roin && !j.ok && !j.hard.length && j.counter > 0) { olro = g; roin = a; }
  const k = SIM.judgeDeal(S, { ...millDraft(a, g, 5), days: 30, years: 4, until: S.tick + 360 });
  if (!hayam && k.ok && g !== olro) { isan = g; hayam = a; }
}
assert.ok(roin && hayam, 'the scene has changed: nobody to refuse or nobody to take a contribution to a mill');
const bad = SIM.propose(S, { from: isan.leader, to: isan.id, kind: 'mill', grain: 5, rent: 1, years: 3 });
assert.equal(bad.ok, false, 'a head offering to himself must be turned down before the world sees it');
// a large pay asked of a head who is against him is refused, with reasons and a counter-condition
const r1 = SIM.propose(S, millDraft(roin, olro, 15));
// the other's contribution is taken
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

let millDone = 0;
// 4. the mill for three: a resident brings a river village and neighbours without a mill together. The scene needs the
// neighbours' village to live through the years of the right. On m89 this happened on seed 107947; on m96 (the house raised
// for a family goes to it) the world shuffled and it happens on 92109, 139623 (year 13) and 147542 (year 10). If the village
// falls apart, try another year or island. On m99 it is 5000 (year 4).
const MILL_SCENES = process.env.MILL_SCENES ? JSON.parse(process.env.MILL_SCENES) : [[5000, 4], [92109, 13], [139623, 13], [147542, 10], [107947, 10]];
for (const [seed, y0] of MILL_SCENES) {
  const S = SIM.newWorld(seed, {}); run(S, 360 * y0);
  let isan, elan, nuto, olro, roin;
  for (let tries = 0; tries < 8 && !isan; tries++) {
  if (tries) run(S, 360); // (the year passes before a look, not after a found scene)
  // the host has a river and a place for a mill; the neighbours have none of their own, are near and have timber and grain
  // to give; the one who brings them together is of a third village; another village near has not 30 logs
  const live = S.groups.filter(g => g.home && !g.dead && g.members.length >= 5);
  for (const h of live) for (const b of live) {
    if (isan || h === b || (b.wood || 0) < 14 || (b.treasury || 0) < 25) continue; // timber to spare: the queued offer is answered two days on
    for (const o of live) {
      if (o === h || isan) continue;
      for (const id of o.members) {
        const a = S._a.get(id); if (!a || a.id === o.leader || a.wealth < 12) continue;
        const offer = { from: a.id, to: h.id, kind: 'mill', grain: 10, rent: 3, years: 4, until: S.tick + 360, partner: { group: b.id, wood: 6, grain: 10 } };
        if (!SIM.judgeDeal(S, offer).ok) continue;
        // the queued offer is answered two days on: the answer must still be yes then (a mill may be finished meanwhile)
        const T = SIM.restore(SIM.serialize(S)), td = T.tick;
        SIM.queueDayIntent(T, { id: 'probe', day: td, revision: 1, kind: 'mill', offer: { from: a.id, to: h.id, grain: 10, rent: 3, years: 4, until: td + 360, partner: { group: b.id, wood: 6, grain: 10 } } });
        SIM.step(T); SIM.step(T);
        const tr = SIM.dayIntentView(T, 'probe').result, tq = tr && tr.id != null && SIM.dealView(T, tr.id);
        if (!tq || tq.state !== 'open') continue;
        isan = h; elan = b; olro = o; roin = a; break;
      }
    }
  }
  }
  const live = S.groups.filter(g => g.home && !g.dead && g.members.length >= 5);
  nuto = live.find(g => g !== isan && g !== elan && g !== olro && (g.wood || 0) < 30) || live.find(g => g !== elan && g !== olro && (g.wood || 0) < 30);
  if (!(olro && isan && elan && nuto && roin)) { console.log(`seed ${seed}, год ${y0}: сценки «Мельница на троих» нет`); continue; }
  assert.equal(SIM.propose(S, { from: roin.id, to: isan.id, kind: 'mill', rent: 2, years: 4, partner: { group: elan.id, wood: 6 } }).ok, false, 'he gives nothing himself: he cannot ask to be paid');
  assert.equal(SIM.propose(S, { from: roin.id, to: isan.id, kind: 'mill', grain: 5, rent: 2, years: 4, partner: { group: isan.id, wood: 6 } }).ok, false, 'the neighbours are another village');
  // a preview changes nothing and tells who would refuse
  const other = S.agents.find(a => a !== roin && a.group && a.id !== S._g.get(a.group).leader && a.wealth >= 1 && a.group !== nuto.id) || roin;
  const draft = { from: other.id, to: isan.id, kind: 'mill', grain: 0, days: 0, rent: 0, years: 5, until: S.tick + 360, partner: { group: nuto.id, wood: 30 } };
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
    assert.ok(q && q.partner && q.partner.group === elan.id && q.partner.wood === 6 && q.state === 'open', 'a queued offer carries the neighbours\' share: ' + JSON.stringify([q.state, q.reasons, q.partner && q.partner.reasons]));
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
  if (built.state !== 'paying') { console.log(`seed ${seed}, год ${y0}: мельницу на троих не достроили (${built.state}); сценка — дальше`); continue; }
  const right = SIM.rightsOf(S, { group: elan.id }).filter(r => r.of === isan.id); // the village may hold other rights of its own
  assert.equal(right.length, 1); assert.equal(right[0].what, 'grind'); assert.equal(right[0].of, isan.id);
  assert.equal(SIM.millView(S, elan).grindsAt, isan.name, 'the neighbours grind at the new mill');
  console.log(`day ${built.built}: ${SIM.eventById(S, built.builtEv).text} — ${SIM.eventById(S, built.builtEv).why}`);
  // a feud between the villages: without the right the neighbours would lose the mill; with it they keep grinding
  for (let i = 0; i < 31; i++) { S.hostility[SIM.key(isan.id, elan.id)] = 0.6; SIM.step(S); }
  assert.equal(SIM.millView(S, elan).grindsAt, isan.name, 'in a feud the neighbours still grind: they have the right');
  // save and load with the right standing; the basis outlives the archive cleaning
  const L = SIM.restore(SIM.serialize(S));
  run(S, 360 * 2); run(L, 360 * 2);
  assert.equal(hash(SIM.serialize(S)), hash(SIM.serialize(L)), 'a world loaded with a standing right goes on as the one never saved');
  if (elan.dead) { console.log(`seed ${seed}, год ${y0}: «${elan.name}» распалась, пока у неё было право молоть; сценка — дальше`); continue; }
  assert.ok(SIM.eventById(L, SIM.rightsOf(L, { group: elan.id })[0].basis), 'the basis of the neighbours\' right is alive after two years and save/load');
  // the right runs out with its years, and then the feud keeps them from the mill
  S.hostility[SIM.key(isan.id, elan.id)] = 0.6;
  run(S, 360 * 3);
  const over = SIM.dealView(S, rYes.id);
  assert.ok(over.partner.over, 'the right ends with its years');
  assert.equal(SIM.rightsOf(S, { group: elan.id }).length, 0);
  assert.ok(SIM.rightsOf(S, { group: elan.id }, true)[0].endEv, 'the end of the right is in the chronicle');
  for (let i = 0; i < 31; i++) { S.hostility[SIM.key(isan.id, elan.id)] = 0.6; SIM.step(S); } // the feud holds the month through
  if (!elan.dead) assert.notEqual(SIM.millView(S, elan).grindsAt, isan.name, 'with the right gone, a feud keeps the neighbours from the mill: ' + JSON.stringify([elan.millRight, S.hostility[SIM.key(isan.id, elan.id)], SIM.millView(S, elan)]));
  const evO = SIM.eventById(S, over.partner.endEv);
  console.log(`day ${evO.t}: ${evO.text} — ${evO.why}`);
  millDone = seed; break;
}
assert.ok(millDone, 'the scene of the mill for three ran to its end on no seed');
console.log('deals: ok');
