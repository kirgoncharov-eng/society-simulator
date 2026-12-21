// Ш2 «Сцены»: node tools/scene-check.mjs
// Checked:
// 1. The die of drama: dramaRoll never moves the world's die (S.rng); a roll hangs on its key, not on the order.
// 2. A scene begins from the world (a word's term is near, the grain is short), casts the one the word was given to,
//    asks the hero with a default; its opening does not move the world's die: a twin world where the scene does not
//    begin goes byte for byte the same way while the answer changes nothing.
// 3. Answers go through the engine's doors: a delay moves the term, giving all one has moves exactly that grain.
// 4. Bound to the world: the cast dies — the scene falls away and its question is gone; one who must stay in the village
//    leaves it — the same.
// 5. Not a circus: one scene at a time, and SCENE_GAP days between two.
// 6. Reading heroScenes changes nothing.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const ok = r => !!(r && r.result && r.result.ok);
const hash = S => createHash('md5').update(SIM.serialize(S)).digest('hex');

function start(seed) {
  const S = SIM.newWorld(seed, {}); for (let d = 0; d < 30; d++) SIM.step(S);
  const h = S.agents.filter(a => a.group && S._g.get(a.group).home && a.age >= 20 && a.age < 35 && S.agents.some(o => o.group === a.group && o.age >= 16 && o.age < 60 && o.id !== a.id))
    .sort((a, b) => a.id - b.id)[0];
  SIM.setHero(S, h.id); let n = 0;
  const q = (kind, args) => { const id = 's' + ++n; SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }); return id; };
  q('decide', { on: true }); SIM.step(S);
  return { S, h, q };
}
const neighbour = (S, h) => S.agents.filter(a => a.group === h.group && a.id !== h.id && a.age >= 16 && a.age < 60 && a.spouse !== h.id && a.mother !== h.id && a.father !== h.id).sort((a, b) => a.id - b.id)[0];
const sceneAsk = S => SIM.heroAsks(S).asks.find(x => x.k === 'scene');
// the world answers everything but scenes by default; scenes are answered by the check
function day(W, seen = W.seen || (W.seen = new Set())) {
  for (const x of SIM.heroAsks(W.S).asks) if (x.k !== 'scene' && !seen.has(x.id)) { seen.add(x.id); W.q('answer', { ask: x.id, opt: x.def }); }
  SIM.step(W.S);
}
// a word of v grain due in `days`, the hero's store set below it
function promise(W, days, v = 20) {
  const { S, h } = W, b = neighbour(S, h);
  const id = W.q('oath', { by: h.id, to: b.id, k: 'grain', v, days, open: true }); day(W);
  assert.ok(ok(S.intentResults[id]), `the word is given: ${JSON.stringify(S.intentResults[id])}`);
  return { b, o: S.oaths.find(x => x.id === S.intentResults[id].result.id) };
}
const poor = W => { const a = W.S._a.get(W.h.id); a.wealth = 2; };

// 1. the die of drama
{
  const A = SIM.newWorld(31, {}), B = SIM.newWorld(31, {}), r0 = A.rng;
  const a1 = SIM.dramaRoll(A, 'x'), a2 = SIM.dramaRoll(A, 'y'), b2 = SIM.dramaRoll(B, 'y'), b1 = SIM.dramaRoll(B, 'x');
  assert.equal(A.rng, r0, 'the die of drama does not move the world\'s die');
  assert.equal(a1, b1); assert.equal(a2, b2); assert.notEqual(a1, a2);
  assert.notEqual(SIM.dramaRoll(A, 'x'), a1, 'the same key thrown again gives a new number');
  const C = SIM.newWorld(32, {}); assert.notEqual(SIM.dramaRoll(C, 'x'), a1, 'another world, another roll');
}

// 2–3. the scene of a word's term; a twin where it does not begin
{
  const A = start(4242), B = start(4242);
  const pa = promise(A, 12), pb = promise(B, 300);
  poor(A); poor(B);
  let opened = null;
  for (let d = 0; d < 12 && !opened; d++) { day(A); day(B); opened = sceneAsk(A.S); }
  assert.ok(opened, 'the scene begins when the term is near and the grain short');
  assert.ok(!sceneAsk(B.S), 'no scene with the term far off');
  assert.equal(A.S.rng, B.S.rng, 'the scene\'s beginning does not move the world\'s die');
  const V = SIM.heroScenes(A.S);
  assert.equal(V.open.length, 1); assert.equal(V.open[0].cast.find(c => c.role === 'to').id, pa.b.id, 'the one the word was given to is cast');
  assert.match(opened.title, new RegExp(pa.b.name));
  assert.equal(opened.def, 'c'); assert.ok(opened.opts.length === 3, 'three answers, one of them giving all one has');
  console.log(`сцена: «${opened.title}» — ${opened.why.join('; ')}`);
  for (const o of opened.opts) console.log(`  ${o[0]}) ${o[1]} — ${o[2]}`);
  // the default answer changes nothing in the world: the twins stay the same until the term
  const id = A.q('answer', { ask: opened.id, opt: 'c' }); day(A); day(B);
  assert.ok(ok(A.S.intentResults[id]), 'the silence is answered');
  assert.equal(A.S.rng, B.S.rng, 'silence changes nothing in the world');
  for (let d = 0; d < 12 && pa.o.st === 'open'; d++) { day(A); day(B); }
  assert.equal(pa.o.st, 'broken', 'silence, and the term ran out: the word is broken');
  assert.equal(SIM.heroScenes(A.S).done[0].opt, 'c');
  assert.ok(!sceneAsk(A.S), 'the same word is not asked about twice');
  void pb;
}
{ // a delay or giving all one has
  const out = {};
  for (const [seed, opt] of [[4242, 'a'], [5151, 'a'], [6161, 'a'], [7171, 'b']]) {
    const W = start(seed), p = promise(W, 10); poor(W);
    let x = null; for (let d = 0; d < 10 && !x; d++) { day(W); x = sceneAsk(W.S); }
    assert.ok(x, `${seed}: the scene begins`);
    const due0 = p.o.due, a = W.S._a.get(W.h.id), w0 = a.wealth, bw0 = W.S._a.get(p.b.id).wealth, v0 = p.o.what.v, rng0 = W.S.rng;
    const id = W.q('answer', { ask: x.id, opt }); day(W);
    assert.ok(ok(W.S.intentResults[id]), `${seed}: answered`);
    const sc = SIM.heroScenes(W.S).done[0];
    if (opt === 'a') {
      assert.ok(sc.roll && (sc.roll.win === 0 || sc.roll.win === 1), 'a hidden roll is kept');
      assert.equal(p.o.due, due0 + (sc.roll.win ? 30 : 0), 'a delay moves the term by a month only if agreed');
      out[sc.roll.win ? 'win' : 'lose'] = (out[sc.roll.win ? 'win' : 'lose'] || 0) + 1;
      console.log(`${seed}: отсрочка — ${W.S.intentResults[id].result.said} (шанс ${sc.roll.p})`);
    } else {
      const given = Math.round((w0 - W.S._a.get(W.h.id).wealth) * 10) / 10;
      assert.ok(Math.abs(given - Math.round(w0 * 10) / 10) < 0.11, `all the store given: ${given} of ${w0}`);
      assert.ok(Math.abs(W.S._a.get(p.b.id).wealth - bw0 - given) < 0.11, 'the grain reached the one it was promised to');
      assert.ok(Math.abs(p.o.what.v - (v0 - given)) < 0.11 && p.o.st === 'open', 'the rest stays promised');
      console.log(`${seed}: ${W.S.intentResults[id].result.said}; осталось ${p.o.what.v}`);
    }
    void rng0;
  }
  assert.ok(Object.keys(out).length >= 1);
}

// 4. bound to the world: the cast dies; one who must stay leaves
{
  const W = start(4242), p = promise(W, 10); poor(W);
  let x = null; for (let d = 0; d < 10 && !x; d++) { day(W); x = sceneAsk(W.S); }
  assert.ok(x);
  const b = W.S._a.get(p.b.id); b.health = -1; b.age = 99;
  for (let d = 0; d < 4 && W.S._a.get(p.b.id); d++) day(W);
  assert.ok(!W.S._a.get(p.b.id), 'the one the word was given to is dead');
  assert.ok(!sceneAsk(W.S), 'the scene with the dead falls away');
  const gone = SIM.heroScenes(W.S).done[0];
  assert.equal(gone.st, 'gone'); assert.ok(gone.why, `why it fell away: ${gone.why}`);
  console.log(`сцена снята: ${gone.why}`);
}
{
  let on = false;
  SIM.sceneAdd({ key: 'test.near', near: ['friend'], who: 'friend',
    when: (S, a) => on ? { g: a.group } : null,
    roles: { friend: (S, c) => S.agents.filter(m => m.group === c.g && m.age >= 16).map(m => m.id) },
    title: '{friend} {friend?зовёт|зовёт} вас', opts: [{ id: 'a', label: 'Пойти', then: '' }, { id: 'b', label: 'Не ходить', then: '', say: '{hero} не идёт к {friend.dat}' }], def: 'b' });
  const W = start(5151); on = true; day(W); on = false;
  const x = sceneAsk(W.S); assert.ok(x, 'the test scene begins');
  const sc = SIM.heroScenes(W.S).open[0], f = W.S._a.get(sc.cast[0].id);
  assert.equal(f.group, W.S._a.get(W.h.id).group, 'cast from the village');
  // the cast is chosen by the die of drama: the same world casts the same person
  const W2 = start(5151); on = true; day(W2); on = false;
  assert.equal(SIM.heroScenes(W2.S).open[0].cast[0].id, f.id, 'the same world casts the same person');
  const other = W.S.groups.find(g => g.id !== f.group && !g.dead && g.home);
  f.group = other.id; day(W);
  assert.ok(!sceneAsk(W.S), 'one who left the village takes the scene with him');
  assert.match(SIM.heroScenes(W.S).done[0].why, /не в той деревне/);
  // 5. not a circus: within the gap no new scene, after it one
  on = true; day(W);
  assert.ok(!sceneAsk(W.S), 'no scene within the gap after the last');
  for (let d = 0; d < 14 && !sceneAsk(W.S); d++) day(W);
  const y = sceneAsk(W.S); assert.ok(y, 'after the gap a scene may begin again');
  assert.equal(SIM.heroScenes(W.S).open.length, 1, 'one scene at a time');
  // the default falls by itself
  for (let d = 0; d < 6 && sceneAsk(W.S); d++) { on = false; day(W); }
  const last = SIM.heroScenes(W.S).done[0];
  assert.ok(last.st === 'done' && last.opt === 'b' || last.st === 'gone', `an unanswered scene falls to its default: ${JSON.stringify(last)}`);
  // 6. views change nothing
  const before = hash(W.S); SIM.heroScenes(W.S); SIM.heroAsks(W.S); assert.equal(hash(W.S), before, 'reading the scenes changes nothing');
}
console.log('scene-check: ок');
