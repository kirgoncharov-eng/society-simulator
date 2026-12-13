// The short real campaign opening that used to skip a question (a wedding, m87) inside a fast batch. Since m88 the first
// question on this seed is another (a neighbour's errand); the clock must stop at its dawn all the same.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import SIM from '../dist/sim.cjs';

const source = readFileSync(new URL('../src/ui/01-world-runner.js', import.meta.url), 'utf8');
const playback = runInNewContext(source.split('\nfunction backgroundWorlds(')[0] + '\nstepPlayback', { SIM, performance });
const S = SIM.newWorld(5000, {});
const a = S.agents.find(p => p.name === 'Нумэха');
assert.ok(a);
SIM.setHero(S, a.id);
assert.ok(SIM.queueDayIntent(S, { id: 'start', day: 0, revision: 1, kind: 'decide', args: { on: true } }));
for (let d = 0; d < 30; d++) SIM.step(S);

const baseline = SIM.restore(SIM.serialize(S));
for (let d = 0; d < 30; d++) SIM.step(baseline);
assert.equal(SIM.heroAsks(baseline).last?.late, 1, 'fixture must really time out inside a single batch');

const result = playback(S, 30, null, null);
const ask = SIM.heroAsks(result.world).asks.find(x => x.id === result.ask);
assert.ok(ask, 'the batch stopped on no question');
assert.ok(result.world.tick < 60, 'the batch ran past the question');
assert.equal(ask.t, result.world.tick);
if (ask.k === 'wed') assert.equal(result.world._a.get(a.id).spouse, null);
const stopAt = result.world.tick, other = (ask.opts.find(o => o[0] !== ask.def) || ask.opts[0])[0];

// A postponed question need not stop the next day, but a queued answer must be applied before resuming.
const postponed = playback(SIM.restore(SIM.serialize(S)), 1, null, null);
assert.equal(postponed.world.tick, stopAt + 1);
assert.equal(postponed.ask, undefined);
assert.ok(SIM.queueDayIntent(S, { id: 'refuse', day: S.tick, revision: 1, kind: 'answer', args: { ask: ask.id, opt: other } }));
const prepared = SIM.prepareDay(S);
const done = playback(S, 1, null, SIM.commitPreparedDay(S, prepared.end)).world;
assert.equal(SIM.heroAsks(done).last?.opt, other);
assert.equal(SIM.heroAsks(done).last?.late, 0);
if (ask.k === 'wed') assert.equal(done._a.get(a.id).spouse, null);
console.log(`campaign-clock: the first question (${ask.k}) stops at dawn ${stopAt}; an explicit answer is applied`);
