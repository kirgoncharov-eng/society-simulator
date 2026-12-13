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

// First Roof, m89. Branch the same dawn and use only the normal day queue.
const dawn = SIM.newWorld(5000);
while (dawn.tick < 210) SIM.step(dawn);
const copy = w => SIM.restore(SIM.serialize(w));
const send = (w, kind, args) => assert.ok(SIM.queueDayIntent(w, {
  id: kind + w.tick, day: w.tick, revision: 1, kind, args
}));
const first = w => SIM.heroAsks(w).asks[0];
function playTo(w, day, stop) {
  while (w.tick < day) {
    const x = first(w);
    if (x && x.c === stop && stop) break;
    if (x) send(w, 'answer', { ask: x.id, opt: x.def });
    SIM.step(w);
  }
}
function opening(opt) {
  const w = copy(dawn), lodge = opt === 'hostWork';
  SIM.setHero(w, 64);
  send(w, 'decide', { on: true });
  if (lodge) send(w, 'ryad', { kind: 'lodge', from: 64, to: 67, house: '70:160', rent: 1.5, years: 1 });
  SIM.step(w); SIM.step(w);
  const x = first(w);
  assert.equal(x.k, 'season');
  assert.equal(x.opts.some(([k]) => k === 'hostWork'), lodge);
  assert.equal(x.opts.some(([k]) => k === 'pairRoof'), !lodge);
  send(w, 'answer', { ask: x.id, opt, keep: true });
  SIM.step(w);
  return w;
}
const visit = opening('hostWork');
playTo(visit, 260, 'winterStay');
assert.equal(first(visit)?.c, 'winterStay');
assert.equal(visit.hero.task.helpDays, 30);
const lease = w => w.deals.find(d => d.from === 64 && d.kind === 'lodge');
for (const opt of ['a', 'b']) {
  const w = copy(visit);
  send(w, 'answer', { ask: first(w).id, opt });
  SIM.step(w);
  playTo(w, 360);
  const d = lease(w), hero = w._a.get(64);
  assert.equal(d.paid, 1.5);
  assert.equal(d.until, opt === 'a' ? 690 : 330);
  assert.equal(w.rights.find(r => r.id === d.rights[0]).years, opt === 'a' ? 2 : 1);
  if (opt === 'a') assert.equal(hero.house, d.house);
  else assert.ok(!hero.house && hero.shelter);
}
const stale = copy(visit);
stale._a.get(67).trust[64] = 0;
send(stale, 'answer', { ask: first(stale).id, opt: 'a' });
SIM.step(stale);
assert.equal(lease(stale).until, 330);

const solo = opening('roof'), paid = opening('pairRoof');
playTo(paid, 215);
assert.ok(paid.hero.task.bought > 0 && paid.hero.task.bought < 2);
const pair = copy(paid), cutter = pair.hero.task.cutter;
const close = (n, target) => assert.ok(Math.abs(n - target) < 1e-8, n + ' != ' + target);
let together, alone;
for (let day = 216; day <= 230; day++) {
  playTo(pair, day); playTo(solo, day);
  if (pair.hero.logs >= SIM.heroSeason(pair).now.need) together ??= day;
  if (solo.hero.logs >= SIM.heroSeason(solo).now.need) alone ??= day;
  if (day === 220) {
    assert.equal(pair.hero.task.bought, 2);
    close(pair.hero.logs - solo.hero.logs, 2);
    close(solo._a.get(64).wealth - pair._a.get(64).wealth, 2);
    close(pair._a.get(cutter).wealth - solo._a.get(cutter).wealth, 2);
  }
}
assert.ok(together < alone);
playTo(pair, 270);
assert.equal(pair.hero.task.k, 'roof');
assert.equal(pair.hero.task.cutter, undefined);
console.log('Первая крыша, зимовка и отказ проверены. Лес собран вдвоём и одному, дни', together, alone);

// Change today's plan without losing the yard queue or rerolling the hunt.
const turn = opening('roof');
playTo(turn, 230);
const snapshot = SIM.serialize(turn);
assert.ok(SIM.heroWork(turn).opts.some(p => p.opt === 'hunt'));
assert.equal(SIM.serialize(turn), snapshot, 'viewing the menu must not change the world');
const change = (w, opt) => send(w, 'work', { by: 64, since: w.hero.task.t, opt });
change(turn, 'hunt');
assert.equal(turn._a.get(64).job, 'wood');
const saved = copy(turn), cancelled = copy(turn);
SIM.cancelDayIntent(cancelled, { id: 'work230', day: 230, revision: 2 });
for (const w of [turn, saved, cancelled]) SIM.step(w);
assert.equal(cancelled._a.get(64).job, 'wood');
assert.equal(turn._a.get(64).job, 'gather');
assert.equal(turn.hero.habit, undefined);
assert.equal(turn.hero.logs, cancelled.hero.logs);
const timber = turn.hero.logs, luck = turn.hero.task.luck;
assert.ok(timber >= 6);
playTo(turn, 240); playTo(saved, 240);
assert.equal(turn.hero.logs, timber);
assert.ok(turn.hero.task.got > 0);
assert.deepEqual(saved.hero.task, turn.hero.task);
const invalid = copy(turn);
change(invalid, 'field');
SIM.step(invalid);
assert.equal(invalid.intentResults.work240.status, 'rejected');
assert.equal(invalid.hero.task.k, 'hunt');
const duty = copy(turn);
duty._a.get(64).job = 'water';
assert.match(SIM.heroWork(duty).why, /воду/);
const pending = copy(turn);
(pending.hero.asks ||= []).push({ k: 'case' });
assert.equal(SIM.heroWork(pending).opts.length, 0);
change(turn, 'roof'); SIM.step(turn);
assert.equal(turn._a.get(64).job, 'wood');
assert.equal(turn.hero.logs, timber);
playTo(turn, 246);
assert.ok(turn.hero.logs > timber);
change(turn, 'hunt'); SIM.step(turn);
assert.equal(turn.hero.task.luck, luck);
playTo(saved, 259);
assert.equal(SIM.heroWork(saved).opts.length, 0);
playTo(saved, 360);
assert.ok(saved._a.get(64).house && !saved._a.get(64).lodger, 'the house is built even after switching away');
console.log('work: roof → hunt → roof, queued save, cancel, duties and house passed');
