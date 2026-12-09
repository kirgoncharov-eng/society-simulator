// КМ1.2: node tools/day-intents-check.mjs [путь-к-sim.cjs]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);
const SIM = require(process.argv[2] ? resolve(process.argv[2]) : '../dist/sim.cjs');
assert.equal(typeof SIM.propose, 'function', 'the queue needs the mill deal from КМ1.1');

const original = SIM.newWorld(5000, {});
for (let day = 0; day < 3600; day++) SIM.step(original);
const baseline = SIM.serialize(original);
const village = original.groups.find(g => !g.dead && g.home && g.members.some(id => id !== g.leader));
assert.ok(village, 'test needs an inhabited village');
const member = village.members.find(id => id !== village.leader);
const day = original.tick;
const offer = { from: member, to: village.id, grain: 1, days: 1, rent: 1, years: 1, until: day + 360 };
const command = { id: 'mill-1', day, revision: 1, kind: 'mill', offer };

{
  const S = SIM.restore(baseline), control = SIM.restore(baseline);
  const old = SIM.prepareDay(S).end;
  assert.equal(SIM.cancelDayIntent(S, { ...command, revision: 2 }).status, 'cancelled');
  assert.equal(SIM.queueDayIntent(S, command).status, 'cancelled', 'late message resurrected cancelled intent');
  SIM.step(control);
  const end = SIM.commitPreparedDay(S, old);
  assert.equal(SIM.serialize(end), SIM.serialize(control), 'cancellation left a trace in the world');
  assert.equal(SIM.queueDayIntent(end, command), null, 'past-day delivery reopened cancelled intent');
}

{
  const S = SIM.restore(baseline);
  const eventsBefore = JSON.stringify(S.events);
  const { end } = SIM.prepareDay(S);
  const entered = SIM.queueDayIntent(S, command);
  entered.offer.grain = 500;
  assert.equal(SIM.dayIntentView(S, command.id).offer.grain, 1, 'public view mutated queue');
  const revised = { ...command, revision: 2, offer: { ...offer, grain: 3, rent: 2.5, years: 4 } };
  assert.equal(SIM.queueDayIntent(S, revised).offer.grain, 3);
  assert.equal(SIM.queueDayIntent(S, command).revision, 2);
  assert.equal(SIM.queueDayIntent(S, revised).revision, 2);
  assert.equal(JSON.stringify(S.events), eventsBefore, 'draft wrote to the chronicle');
  assert.equal(S._a.get(member).wealth, original._a.get(member).wealth);
  assert.equal(S._g.get(village.id).grain, original._g.get(village.id).grain);

  S.minute = SIM.DAY_MINUTES - 3;
  const restored = SIM.restore(SIM.serialize(S));
  assert.deepEqual(SIM.dayIntentView(restored, command.id), SIM.dayIntentView(S, command.id));
  assert.equal(SIM.commitPreparedDay(restored, end), null, 'a forecast from before load was reused');
  const committed = SIM.commitPreparedDay(S, end);
  assert.equal(SIM.commitPreparedDay(S, end), null, 'the same forecast committed twice');

  SIM.advanceMinutes(restored, 3);
  assert.equal(restored.tick, day + 1);
  assert.equal(SIM.serialize(committed), SIM.serialize(restored), 'loading mid-day changed the outcome');
  const receipt = SIM.dayIntentView(committed, command.id);
  assert.equal(receipt.revision, 2);
  const afterLoad = SIM.restore(SIM.serialize(committed));
  assert.deepEqual(SIM.queueDayIntent(afterLoad, { ...revised, day: day + 1 }), receipt);
  assert.deepEqual(SIM.cancelDayIntent(afterLoad, { ...revised, day: day + 1, revision: 3 }), receipt);
  assert.equal(SIM.serialize(afterLoad), SIM.serialize(committed), 'repeat delivery changed the result');

  assert.equal(receipt.status, 'submitted');
  assert.equal(committed.deals.length, 1);
  const deal = committed.deals[0];
  for (const field of ['from', 'to', 'grain', 'days', 'rent', 'years', 'until']) {
    assert.equal(deal[field], revised.offer[field], `the queue changed ${field}`);
  }
  assert.equal(deal.kind, 'mill');
  assert.equal(deal.state, 'offer');
  const next = SIM.prepareDay(committed).end;
  assert.equal(next.deals[0].id, receipt.result.id);
  assert.equal(next.deals[0].answered, day + 2);
  SIM.step(afterLoad);
  assert.equal(SIM.serialize(SIM.commitPreparedDay(committed, next)), SIM.serialize(afterLoad));
}

{
  const S = SIM.restore(baseline);
  const discarded = SIM.prepareDay(S).end;
  const latest = SIM.prepareDay(S).end;
  assert.equal(SIM.commitPreparedDay(S, discarded), null, 'an older forecast replaced a newer one');
  S.params.scarcity += 0.1;
  assert.equal(SIM.commitPreparedDay(S, latest), null, 'a forecast from different settings was accepted');
}

console.log('day intents: cancellation, latest revision, save/load, duplicate deliveries, annual grain payment and forecast parity passed');
