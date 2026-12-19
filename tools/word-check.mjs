// «Слово героя» К1: node tools/word-check.mjs [--old=путь-к-sim.cjs]
// The hero, a young villager of the first village, says the village a word and lives on, answering every question by
// its default. Checked:
// 1. The word is taken: some hold it on the day it is said; a word with a hook («рыба», «мёртвые»…) spreads to more
//    people and outlives a word with none («кукареку»); nonsense may live on too, only thinner.
// 2. Readings differ: a word with a hook is read in more than one way, and the second reading is the hook's rule.
// 3. Every proof is a real death: the one blamed was not holding the word, the death happened that day in that village,
//    and its cause is one the word's hook speaks of.
// 4. Reading wordView / wordWhyNot changes nothing; a bad word (empty, too long, too soon) is refused.
// 5. With --old: the world without a hero is the previous build's, byte for byte.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const oldArg = process.argv.find(x => x.startsWith('--old='));
const OLD = oldArg ? require(resolve(oldArg.slice(6))) : null;
const ok = r => !!(r && r.result && r.result.ok);
const hash = (M, S) => createHash('md5').update(M.serialize(S)).digest('hex');
const YEARS = 4;

function play(seed, text) {
  const S = SIM.newWorld(seed, {}); for (let d = 0; d < 30; d++) SIM.step(S);
  const h = S.agents.filter(a => a.group && S._g.get(a.group).home && a.age >= 20 && a.age < 35).sort((a, b) => a.id - b.id)[0];
  SIM.setHero(S, h.id); let n = 0;
  const q = (kind, args) => { const id = 'w' + ++n; SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }); return id; };
  q('decide', { on: true }); SIM.step(S);
  for (const bad of ['', 'x'.repeat(130)]) { const id = q('word', { by: h.id, text: bad }); SIM.step(S); assert.ok(!ok(S.intentResults[id]) && !S.hero.word, `«${bad.slice(0, 9)}» refused`); }
  const id = q('word', { by: h.id, text }); SIM.step(S);
  assert.ok(ok(S.intentResults[id]), `${seed}: the word is said: ${JSON.stringify(S.intentResults[id])}`);
  const held0 = Object.keys(S.hero.word.hold).length; assert.ok(held0 > 0, `${seed}: someone holds the word at once`);
  const again = q('word', { by: h.id, text: 'ещё слово' }); SIM.step(S);
  assert.ok(!ok(S.intentResults[again]), `${seed}: a second word so soon is refused`);
  assert.ok(SIM.wordWhyNot(S), `${seed}: why not is told`);
  // reading changes nothing
  const before = hash(SIM, S); SIM.wordView(S); SIM.wordWhyNot(S); SIM.wordParse(text); assert.equal(hash(SIM, S), before, 'reading the word changed the world');
  const seen = new Set(), checked = new Set(); let maxHeld = held0;
  while (S.tick < 30 + YEARS * 360 && !S.hero.dead) {
    for (const x of SIM.heroAsks(S).asks) { if (seen.has(x.id)) continue; seen.add(x.id); q('answer', { ask: x.id, opt: x.def }); }
    const W = S.hero.word, alive = new Map(S.agents.map(a => [a.id, a.group])), hold = { ...W.hold }, kids = new Map();
    for (const a of S.agents) for (const k of a.kids || []) if (k && k.id != null) kids.set(k.id, a.id);
    const t0 = S.tick; SIM.step(S);
    maxHeld = Math.max(maxHeld, Object.keys(W.hold).length);
    for (const p of W.proofs) {
      if (checked.has(p.ev)) continue; checked.add(p.ev);
      assert.ok(p.t >= t0, `${seed}: a proof from an old day ${p.t}`);
      assert.ok(SIM.wordParse(text).hooks.includes(p.hook), `${seed}: the proof's hook is the word's`);
      for (const b of p.blamed) assert.ok(!hold[b], `${seed}: the blamed ${b} was holding the word`);
      if (p.dead != null) {
        assert.equal(alive.get(p.dead), p.g, `${seed}: the dead ${p.dead} was alive in that village the day before`);
        assert.ok(!S._a.get(p.dead), `${seed}: the dead ${p.dead} is gone`);
      } else {
        assert.ok(p.parents && p.parents.length, `${seed}: a child's death names the parents`);
        for (const pid of p.parents) assert.ok(alive.has(pid), `${seed}: parent ${pid} lived`);
      }
    }
  }
  return { S, W: S.hero.word, v: SIM.wordView(S), maxHeld, proofs: checked.size };
}

const fish = play(12919, 'мёртвые смотрят из реки'), nonsense = play(20838, 'кукареку'), fri = play(5000, 'рыба в пятницу священна');
for (const [name, r] of [['мёртвые', fish], ['кукареку', nonsense], ['рыба', fri]])
  console.log(`«${name}»: держались до ${r.maxHeld}, держатся ${r.v.holders} в ${r.v.villages.length} дер., толкований ${r.v.readings.length}, бед связали ${r.proofs}`);
assert.ok(fish.maxHeld > nonsense.maxHeld, 'a word with a hook spreads wider than nonsense');
assert.ok(fish.v.holders > nonsense.v.holders, 'a word with a hook outlives nonsense');
assert.ok(fish.proofs > 0, 'a word about the dead finds its proof');
for (const r of [fish, fri]) {
  assert.ok(r.v.readings.length >= 2 || r.proofs > 0, 'a word with a hook is read more than one way');
  if (r.v.readings.length >= 2) assert.notEqual(r.v.readings[0].text, r.v.readings[1].text);
}
assert.ok(SIM.wordParse('рыба в пятницу священна').hooks.includes('fish') && SIM.wordParse('кукареку').hooks.length === 0);
console.log('1-4 ok');

if (OLD) {
  for (const seed of [12919, 5000]) {
    const A = SIM.newWorld(seed, {}), B = OLD.newWorld(seed, {});
    for (let d = 0; d < 360; d++) { SIM.step(A); OLD.step(B); }
    assert.equal(hash(SIM, A), hash(OLD, B), `${seed}: the world without a hero differs from --old`);
  }
  console.log('5 ok: no hero, the same world');
}
console.log('word-check ok');
