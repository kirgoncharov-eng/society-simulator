// КМ2 acceptance check: «ряд», deals as a system.
// 1. People of the world make deals themselves (исполу, постой, берег, заклад), break them, go to the judge; the
//    breach and the ruling are in the chronicle with their causes, and a repeated ruling becomes a custom.
// 2. The hero makes the same deals by command; the answer comes at the next day boundary with its reasons, and a
//    preview (judgeDeal) changes nothing.
// 3. A field taken исполу is worked by its tenant, who owes half of his share after the harvest; a field pledged
//    serves its lender and comes back when it is bought back.
// 4. The hero breaks a deal by command (SIM.breach): the wronged answers by the rule, or as the hero said (SIM.grieve).
// 5. Save and load in the middle of a deal: the world goes on as the one never saved.
// Usage: node tools/ryad-check.mjs [years=30]
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const YEARS = +(process.argv[2] || 30);
const hash = s => createHash('sha256').update(s).digest('hex').slice(0, 16);
const run = (S, days) => { for (let i = 0; i < days; i++) SIM.step(S); };
const ev = (S, id) => SIM.eventById(S, id);

// 1. the world without commands
{
  const S = SIM.newWorld(12919, {}); run(S, 360 * YEARS);
  const st = S.stats, D = S.deals || [];
  console.log(`seed 12919, ${YEARS} years: исполу ${st.ryad_share || 0}, постой ${st.ryad_lodge || 0}, берег ${st.ryad_shore || 0}, заклад ${st.ryad_pledge || 0}; на сходе при свидетелях ${st.ryadMir || 0}; нарушено ${st.ryadBroken || 0}; суд: по ряду ${st.ryadSuit_restore || 0}, по силе ${st.ryadSuit_strong || 0}`);
  assert.ok(st.ryad_share > 0 && st.ryad_lodge > 0, 'people make deals of their own: a field исполу, a roof');
  assert.ok(st.ryadBroken > 0, 'deals get broken');
  const broken = D.find(d => d.breach && d.breach.ev && ev(S, d.breach.ev));
  assert.ok(broken, 'a breach is in the chronicle');
  const b = ev(S, broken.breach.ev);
  assert.ok(/нарушает ряд/.test(b.text) && b.why && (b.causes || []).includes(broken.ev), 'the breach says what was broken and refers to the deal');
  console.log(`  ${SIM.date(b.t)}: ${b.text} — ${b.why}`);
  const sued = D.find(d => d.breach && d.breach.suitEv && ev(S, d.breach.suitEv));
  if (sued) { const s = ev(S, sued.breach.suitEv); assert.ok((s.causes || []).includes(sued.breach.ev), 'the ruling refers to the breach'); console.log(`  ${SIM.date(s.t)}: ${s.text} — ${s.why}`); }
  const custom = S.groups.find(g => g.customs && g.customs.ryad);
  if (custom) console.log(`  обычай: «${custom.name}» — ${SIM.CASE_LABEL.ryad[custom.customs.ryad]}`);
}

// the scene for the hero: a village with private land, an owner with a field to spare and a man with no field
function scene() {
  const S = SIM.newWorld(5000, {});
  for (let y = 0; y < 60; y++) {
    run(S, 360);
    if (S.tick % 360 > 200) continue;
    for (const g of S.groups) {
      if (!g.home || g.dead || g.land !== 'private' || g.members.length < 6) continue;
      const mem = g.members.map(id => S._a.get(id));
      const owners = mem.filter(o => g.fields.filter(f => f.owner === o.id && !f.pledge && !f.share).length >= 2 && o.wealth > 40);
      const free = mem.filter(m => m.age >= 20 && m.age < 50 && m.id !== g.leader && !g.fields.some(f => f.owner === m.id) && !(S.deals || []).some(d => d.from === m.id && d.state === 'open'));
      for (const O of owners) for (const H of free) {
        if (H === O) continue;
        const f = g.fields.find(x => x.owner === O.id && !x.pledge && !x.share);
        if (SIM.judgeDeal(S, { kind: 'share', from: H.id, to: O.id, field: f.c, years: 3 }).ok) return { S, g, O, H, f };
      }
    }
  }
  return null;
}
const sc = scene();
assert.ok(sc, 'no scene: no village with private land where an owner would give a field исполу');
const { S, g, O, H, f } = sc;
console.log(`scene: ${SIM.date(S.tick)}, «${g.name}»: ${H.name} asks ${O.name} for a field исполу`);

// 2. the hero's offer
SIM.setHero(S, H.id);
const before = SIM.serialize(S), j = SIM.judgeDeal(S, { kind: 'share', from: H.id, to: O.id, field: f.c, years: 3 });
assert.equal(SIM.serialize(S), before, 'judging a draft changes nothing');
assert.ok(j.ok && j.plus.length);
const bad = SIM.propose(S, { kind: 'share', from: H.id, to: H.id, field: f.c, years: 3 });
assert.equal(bad.ok, false, 'not from himself');
const r = SIM.propose(S, { kind: 'share', from: H.id, to: O.id, field: f.c, years: 0 });
assert.ok(r.ok, 'years 0 means the usual term: ' + r.why);
assert.equal(SIM.dealView(S, r.id).state, 'offer', 'the offer waits for the day boundary');
SIM.step(S);
const d0 = SIM.dealView(S, r.id);
assert.equal(d0.state, 'open', `the owner gives the field: ${JSON.stringify(d0.reasons)}`);
const e0 = ev(S, d0.ev);
assert.ok(e0 && e0.why && !e0.quiet, 'a command\'s deal is in the feed with its reasons');
assert.ok(SIM.rightsOf(S, H.id).some(x => x.what === 'share'), 'the hero has the right to the field');
assert.ok(SIM.heroKnowledge(S, 1e9).some(k => k.how === 'deal'), 'the hero knows his deal');
console.log(`  ${SIM.date(e0.t)}: ${e0.text} — ${e0.why}`);

// 5. save and load in the middle of the deal
const L = SIM.restore(SIM.serialize(S));
run(S, 400); run(L, 400);
assert.equal(hash(SIM.serialize(S)), hash(SIM.serialize(L)), 'a world loaded in the middle of a deal goes on as the one never saved');

// 3. the tenant works the field and pays after the harvest
const d1 = SIM.dealView(S, r.id);
assert.ok(d1.state !== 'open' || (d1.paid || 0) > 0 || d1.breach, `after a harvest the owner has his half, or the deal broke (${d1.state}, paid ${d1.paid})`);
console.log(`  after a harvest: ${d1.state}, the owner got ${d1.paid || 0} grain`);

// 4. the hero breaks: he keeps the owner's half at the next harvest; he has said he bears no wrong himself
if (d1.state === 'open' && !d1.breach) {
  assert.equal(SIM.breach(S, { deal: r.id, by: O.id }).ok, true, 'any side may be named, the owner too');
  // only the hero's own breach is a command: undo the owner's queued one, keep the hero's
  S.dealQ = S.dealQ.filter(q => !(q[0] === 'breach' && q[2] === O.id));
  assert.equal(SIM.breach(S, { deal: r.id, by: H.id }).ok, true);
  for (let i = 0; i < 400 && !SIM.dealView(S, r.id).breach; i++) SIM.step(S);
  const d2 = SIM.dealView(S, r.id);
  assert.ok(d2.breach && d2.breach.by === H.id && d2.breach.how === 'withhold', 'the hero kept the owner\'s half');
  const b = ev(S, d2.breach.ev);
  assert.ok(b && /нарушает ряд/.test(b.text) && (b.causes || []).includes(d2.ev), 'the breach is in the chronicle and refers to the deal');
  assert.ok(d2.breach.resp, 'the owner answered: to the judge, himself or bore it');
  const right = SIM.rightsOf(S, H.id, true).find(x => x.what === 'share' && x.deal === r.id);
  assert.ok(right, 'the tenant still has a record in the register');
  if (d2.state === 'open') {
    assert.equal(d2.breach.suit, 'restore', 'only a ruling to honour the deal keeps the right open');
    assert.equal(right.end, undefined, 'the court kept the right to the field');
    assert.ok(ev(S, d2.breach.suitEv)?.causes?.includes(d2.breach.ev), 'the ruling cites the breach');
  } else {
    assert.equal(right.end, d2.end, 'the tenant right ended with the deal');
    assert.equal(right.endEv, d2.endEv, 'the right cites the end of the deal');
  }
  console.log(`  ${SIM.date(b.t)}: ${b.text} — ${b.why}; ${O.name}: ${d2.breach.resp}${d2.breach.suit ? ', суд — ' + d2.breach.suit : ''}`);
  if (d2.breach.suitEv) console.log(`  ${ev(S, d2.breach.suitEv).text} — ${ev(S, d2.breach.suitEv).why}`);
}

// the pledge: the hero pledges a field of his own (given to him for the check) and buys it back after the harvest. A hero
// who dies before the harvest cannot buy it back: then another grown man or woman of the village plays the scene
// (m88: on this seed the first hero dies in that month)
let pledgeDone = false;
const pledgers = [H.id, ...g.members.filter(id => { const m = S._a.get(id); return m && m !== H && m !== O && m.id !== g.leader && m.age >= 20 && m.age < 45; }).sort((p, q) => p - q)];
for (let late = 0; late < Math.min(4, pledgers.length) && !pledgeDone; late++) {
  const P = SIM.restore(before);
  while (P.tick % 360 !== 300) SIM.step(P); // a month before the harvest ends
  const Hp = P._a.get(pledgers[late]), Op = P._a.get(O.id), gp = P._g.get(g.id);
  if (!Hp || !Op || !gp || Hp.group !== gp.id) continue;
  const fp = gp.fields.find(x => x.owner === Op.id && !x.pledge && !x.share) || gp.fields.find(x => x.owner && x.owner !== Hp.id && !x.pledge && !x.share);
  assert.ok(Hp.group === gp.id && fp, 'the hero is still in his village and there is a field to give him');
  fp.owner = Hp.id;
  const lender = gp.members.map(id => P._a.get(id)).filter(m => m !== Hp && m.wealth > 40).sort((a, b) => b.wealth - a.wealth)[0];
  assert.ok(lender, 'somebody rich to lend');
  SIM.setHero(P, Hp.id);
  SIM.grieve(P, { how: 'sue' }); // if the lender will not give the field back, the hero goes to the judge
  const rp = SIM.propose(P, { kind: 'pledge', from: Hp.id, to: lender.id, field: fp.c, grain: 12, years: 2, mir: true });
  assert.ok(rp.ok, rp.why);
  SIM.step(P);
  const dp = SIM.dealView(P, rp.id);
  assert.equal(dp.state, 'open', `the pledge is taken: ${JSON.stringify(dp.reasons)}`);
  assert.equal(fp.owner, lender.id, 'the field serves the lender meanwhile');
  assert.ok(dp.witnesses.length === 2, 'made at the assembly before two witnesses');
  console.log(`  ${ev(P, dp.ev).text} — ${ev(P, dp.ev).why}`);
  Hp.wealth += 30; // he has the grain to buy it back
  for (let i = 0; i < 400 && SIM.dealView(P, rp.id).state === 'open' && !SIM.dealView(P, rp.id).breach; i++) SIM.step(P);
  const dq = SIM.dealView(P, rp.id);
  if (!P._a.has(Hp.id) || Hp.group !== gp.id) { console.log(`  ${Hp.name}: ${P._a.has(Hp.id) ? 'не в деревне' : 'нет в живых'} к выкупу; сценку играет другой`); continue; }
  pledgeDone = true;
  if (dq.state === 'kept') { assert.equal(fp.owner, Hp.id, 'bought back, the field is his again'); console.log(`  ${ev(P, dq.endEv).text} — ${ev(P, dq.endEv).why}`); }
  else { assert.ok(dq.breach, 'pledge: ' + JSON.stringify([dq.state, dq.breach, P.tick, dq.until, Hp.wealth, fp.owner, lender.id, Hp.id, gp.fields.find(x => x.c === fp.c), Hp.group, gp.id, P._a.has(lender.id)])); assert.ok(dq.breach && dq.breach.how === 'keep' && dq.breach.resp === 'sue', 'the lender kept the field and the hero went to the judge, as he said'); console.log(`  ${ev(P, dq.breach.ev).text}; ${ev(P, dq.breach.suitEv).text}`); }
}
assert.ok(pledgeDone, 'no hero lived to buy back the pledge');
console.log('ryad: ok');
