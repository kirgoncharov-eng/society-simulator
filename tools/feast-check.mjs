// Ш4 «Пир и похвальба»: node tools/feast-check.mjs [лет]
// The hero lives a few years; at every feast he sits at, the boast scene comes and he answers by turns. Checked:
// 1. The scene comes only from a real feast: the hero was a guest that day or the day before, the boaster and the host
//    were at the table, the boaster lives in the village.
// 2. Its beginning does not move the world's die: a twin world where the hero forgets the feast at once goes the same.
// 3. Answers: a vow of grain or of a house goes into the register of words as 'vow', before witnesses from the table;
//    the hop either warms the table or vows double — only when the hero chose to drink; listening makes the boaster vow.
// 4. Vows end by the world: the hero keeps a grain vow by bringing the grain, a villager pays on the day or breaks it.
// 5. No vow by a command: 'vow' is refused outside a feast.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const YEARS = +(process.argv[2] || 4);
const ok = r => !!(r && r.result && r.result.ok);

function start(seed, young) {
  const S = SIM.newWorld(seed, {}); for (let d = 0; d < 30; d++) SIM.step(S);
  const h = S.agents.filter(a => a.group && S._g.get(a.group).home && (young ? a.age >= 15 && a.age < 21 : a.age >= 22 && a.age < 35) && S._g.get(a.group).members.length >= 8).sort((a, b) => a.id - b.id)[0];
  SIM.setHero(S, h.id); S.noTales = true; let n = 0; // the twin does not answer: only the feast may differ between the two
  const q = (kind, args) => { const id = 'f' + ++n; SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }); return id; };
  q('decide', { on: true }); SIM.step(S);
  return { S, h, q, seen: new Set() };
}
const answerRest = W => { for (const x of SIM.heroAsks(W.S).asks) if (x.k !== 'scene' && !W.seen.has(x.id)) { W.seen.add(x.id); W.q('answer', { ask: x.id, opt: x.def }); } };

// 5
{
  const W = start(4242), b = W.S.agents.find(a => a.group === W.h.group && a.id !== W.h.id && a.age >= 16);
  const id = W.q('oath', { by: W.h.id, to: b.id, k: 'vow', v: 2, days: 100 }); SIM.step(W.S);
  assert.ok(!ok(W.S.intentResults[id]) && /пир/.test(W.S.intentResults[id].result.why), 'a vow is given only at a feast');
}

const order = ['a', 'd', 'c', 'e', 'b', 'c', 'd', 'a'];
let k = 0;
const tally = { scenes: 0, a: 0, b: 0, c: 0, d: 0, e: 0, hop: [0, 0], kept: 0, broken: 0, heroKept: 0 };
for (const [seed, young] of [[5555], [4141, 1], [9191, 1], [4242], [5151], [1717], [2121]]) {
  const W = start(seed, young), T = start(seed, young), { S } = W;
  let twinChecked = false;
  while (S.tick < 30 + YEARS * 360 && !S.hero.dead) {
    answerRest(W);
    if (!twinChecked) { answerRest(T); }
    SIM.step(S);
    if (!twinChecked) { SIM.step(T.S); if (T.S.hero.feast) delete T.S.hero.feast; }
    const x = SIM.heroAsks(S).asks.find(y => y.k === 'scene' && !W.seen.has(y.id));
    if (!x) continue;
    W.seen.add(x.id);
    const sc = SIM.heroScenes(S).open.find(s => s.ask === x.id);
    if (sc.key !== 'feast.boast') { W.q('answer', { ask: x.id, opt: x.def }); if (!twinChecked) T.q('answer', { ask: x.id, opt: x.def }); continue; } // any other scene the twin lives through too
    tally.scenes++;
    // 1. bound to a real feast
    const F = S.hero.feast, a = S._a.get(S.hero.id), role = r => sc.cast.find(c => c.role === r).id;
    assert.ok(F && S.tick - F.t <= 1 && F.g === a.group && F.g === sc.g, `${seed}: the scene sits on the hero's feast`);
    assert.ok(F.guests.includes(a.id) && F.guests.includes(role('boaster')) && F.guests.includes(role('host')), `${seed}: hero, boaster and host were at the table`);
    assert.equal(S._a.get(role('boaster')).group, F.g, `${seed}: the boaster lives there`);
    // 2. the twin that forgot the feast goes the same way to this day
    if (!twinChecked) { assert.equal(S.rng, T.S.rng, `${seed}: the boast scene does not move the world's die`); twinChecked = true; }
    // 3. answer by turns (a house vow only if offered)
    let opt = order[k++ % order.length]; if (!x.opts.some(o => o[0] === opt)) opt = 'a';
    const n0 = (S.oaths || []).length, rep0 = a.rep || 0;
    const id = W.q('answer', { ask: x.id, opt }); answerRest(W); SIM.step(S);
    assert.ok(ok(S.intentResults[id]), `${seed}: answered ${opt}: ${JSON.stringify(S.intentResults[id])}`);
    const said = S.intentResults[id].result.said, done = SIM.heroScenes(S).done[0], fresh = (S.oaths || []).slice(n0);
    tally[opt]++;
    if (opt === 'a' || opt === 'b') {
      assert.equal(fresh.length, 1); const o = fresh[0];
      assert.ok(o.k === 'vow' && o.by === a.id && o.to === role('host') && o.what.do === (opt === 'a' ? 'grain' : 'house'), `${seed}: the hero's vow is in the register`);
      assert.ok(o.wit.length >= 3 && o.wit.every(w => F.guests.includes(w)), `${seed}: witnesses from the table: ${o.wit.length}`);
    } else if (opt === 'c') {
      tally.hop[done.roll.win]++;
      if (done.roll.win) assert.equal(fresh.length, 0, 'the hop was kind: no vow');
      else assert.ok(fresh.length === 1 && fresh[0].by === a.id && fresh[0].what.v >= 4, 'the hop vowed double');
    } else if (opt === 'd') {
      assert.equal(fresh.length, 0); assert.ok((a.rep || 0) !== rep0, `${seed}: cutting the boaster down moves the hero's name`);
    } else if (opt === 'e') {
      assert.ok(fresh.length === 1 && fresh[0].by === role('boaster') && fresh[0].wit.includes(a.id), `${seed}: the boaster vows before the hero`);
    }
    if (tally.scenes <= 6 || opt === 'b' || opt === 'd') console.log(`${seed} г.${Math.floor(S.tick / 360)} ${opt}: «${x.title}» → ${said}`);
    // the hero brings the grain he vowed when he can, half the time
    for (const o of S.oaths || []) if (o.st === 'open' && o.by === a.id && o.k === 'vow' && o.what.do === 'grain' && a.wealth >= o.what.v + 1 && (o.id % 2)) {
      const kid = W.q('oathkeep', { by: a.id, to: o.to, id: o.id }); answerRest(W); SIM.step(S);
      if (ok(S.intentResults[kid])) { assert.equal(o.st, 'kept'); tally.heroKept++; }
    }
  }
  for (const o of S.oaths || []) if (o.k === 'vow') { if (o.st === 'kept') tally.kept++; if (o.st === 'broken') tally.broken++; }
}
console.log(`пиров со сценой: ${tally.scenes}; ответы a${tally.a} b${tally.b} c${tally.c} d${tally.d} e${tally.e}; хмель: добрый ${tally.hop[1]}, обет вдвое ${tally.hop[0]}; обеты сдержаны ${tally.kept} (герой ${tally.heroKept}), нарушены ${tally.broken}`);
assert.ok(tally.scenes >= 6, 'feast scenes come');
assert.ok(tally.a && tally.b && tally.e && tally.c && tally.d, 'every answer was tried');
assert.ok(tally.kept + tally.broken >= 3, 'vows end by the world');
console.log('feast-check: ок');
