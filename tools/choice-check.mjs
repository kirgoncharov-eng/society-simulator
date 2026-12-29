// m81 «Решать вам»: node tools/choice-check.mjs [путь-к-sim.cjs]
// A hero who decides is asked where a rule of the world would have chosen for him (a wedding, a roof, a retinue, faith,
// land for grain, a neighbour at his door, revenge); his answer goes through the day-boundary queue, a question nobody
// answers falls to the rule's own answer, and all of it survives save/load. The road to power: a feast wins trust,
// a challenge is measured by the rule of coups, a lost challenge makes the leader an enemy.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const require = createRequire(import.meta.url);
const SIM = require(process.argv[2] ? resolve(process.argv[2]) : '../dist/sim.cjs');
let n = 0;
const order = (S, kind, args) => { const id = `x${++n}`; assert.ok(SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }), `${kind} did not queue`); return id; };
const result = (S, id) => SIM.dayIntentView(S, id).result;
const heroOf = (S, f) => S.agents.filter(a => a.age >= 17 && a.age < 30 && a.group && a.role !== 'leader' && f(a)).sort((x, y) => x.id - y.id)[0];

// 1. the world asks instead of choosing; refusing a suitor keeps the hero single with him; save/load keeps the question
{
  const S = SIM.newWorld(5000, {});
  const h = heroOf(S, a => a.sex === 'f' && !a.spouse);
  SIM.setHero(S, h.id); order(S, 'decide', { on: true });
  let wed = null, kinds = new Set();
  for (let d = 0; d < 360 * 6 && !wed; d++) {
    for (const x of SIM.heroAsks(S).asks) { kinds.add(x.k); if (x.k === 'wed') wed = x; }
    if (!wed) SIM.step(S);
  }
  assert.ok(wed, `no suitor asked in 6 years: ${[...kinds]}`);
  assert.equal(S._a.get(h.id).spouse, null, 'the world married the hero without asking');
  assert.ok(wed.opts.length >= 2 && wed.why.length && wed.def === 'yes', 'a question names its reasons and the rule\'s answer');
  // save/load with the question open
  const T = SIM.restore(SIM.serialize(S));
  assert.equal(SIM.heroAsks(T).asks.length, SIM.heroAsks(S).asks.length, 'questions lost on save/load');
  const id = order(S, 'answer', { ask: wed.id, opt: 'no' });
  SIM.step(S);
  assert.equal(result(S, id).ok, true, `answer refused: ${JSON.stringify(result(S, id))}`);
  for (let d = 0; d < 300; d++) SIM.step(S);
  const a = S._a.get(h.id);
  assert.ok(!a || a.spouse !== wed.who, 'married the suitor she refused');
  // the copy, unanswered: the question falls to the rule (yes) when its days run out
  for (let d = 0; d < 20; d++) SIM.step(T);
  const b = T._a.get(h.id);
  assert.ok(b && b.spouse === wed.who, 'an unanswered question did not fall to the rule\'s answer');
  assert.ok(T.hero.last1 && T.hero.last1.late, 'the late answer is not marked');
  console.log(`choice: suitor ${wed.title} — refused stays refused, unanswered falls to «yes»; asked: ${[...kinds].join(', ')}`);
}

// 2. a hero who does not decide is not asked: the measured worlds of the tools stay as they were
{
  const A = SIM.newWorld(12919, {}), B = SIM.newWorld(12919, {});
  const h = heroOf(B, () => true); SIM.setHero(B, h.id);
  for (let d = 0; d < 360 * 2; d++) { SIM.step(A); SIM.step(B); }
  const strip = S => { const o = JSON.parse(SIM.serialize(S)); delete o.hero; return JSON.stringify(o); };
  assert.equal(strip(A), strip(B), 'a hero who only looks changed the world');
  assert.equal(SIM.heroAsks(B).asks.length, 0, 'a hero who does not decide was asked');
  console.log('choice: a hero who does not decide changes nothing in 2 years');
}

// 3. the road to power: a feast wins trust and costs grain; a challenge is measured by the rule of coups
{
  const S = SIM.newWorld(12919, {});
  for (let d = 0; d < 360 * 3; d++) SIM.step(S);
  // a village not just after a coup: there nobody follows a new man (m88: the biggest one on this seed had one)
  const g = S.groups.filter(x => x.home && !x.dead && x.members.length >= 6 && !(x.coupCool > S.tick + 2)).sort((x, y) => y.members.length - x.members.length)[0];
  const h = g.members.map(id => S._a.get(id)).filter(a => a.id !== g.leader && a.age >= 18).sort((x, y) => x.id - y.id)[0];
  h.wealth = 60;
  SIM.setHero(S, h.id); order(S, 'decide', { on: true }); SIM.step(S);
  const before = g.members.reduce((s, id) => s + ((S._a.get(id).trust || {})[h.id] || 0), 0), w0 = h.wealth;
  const f = order(S, 'feast', { by: h.id }); SIM.step(S);
  assert.equal(result(S, f).ok, true, `feast refused: ${JSON.stringify(result(S, f))}`);
  const after = g.members.reduce((s, id) => s + (((S._a.get(id) || {}).trust || {})[h.id] || 0), 0);
  assert.ok(after > before, 'a feast won no trust');
  assert.ok(h.wealth < w0, 'a feast cost nothing');
  const f2 = order(S, 'feast', { by: h.id }); SIM.step(S);
  assert.equal(result(S, f2).ok, false, 'two feasts in two days');
  const P = SIM.heroPower(S);
  assert.ok(P && P.L && P.of >= 1 && P.need > 0, `no measure of support: ${JSON.stringify(P)}`);
  const L = S._a.get(P.L), c = order(S, 'challenge', { by: h.id }); SIM.step(S);
  const r = result(S, c);
  assert.equal(r.ok, true, `challenge refused: ${JSON.stringify(r)}`);
  if (r.won) assert.equal(S._g.get(g.id).leader, h.id, 'won the challenge but not the seat');
  else assert.ok(L.bonds && L.bonds[h.id] && L.bonds[h.id][0] === 'enemy', 'a lost challenge did not make the leader an enemy');
  console.log(`choice: feast ${(after - before).toFixed(2)} trust for ${(w0 - h.wealth).toFixed(1)} grain; challenge with ${P.n} of ${P.of} (need ${P.need.toFixed(2)}) — ${r.won ? 'won' : r.exiled ? 'lost, driven out' : 'lost'}`);
}
// 8. An answer given on the last morning counts: every question here waits for its last day, then the player answers
//    against the default (review 8: the term ran out before the player was heard, and a blizzard always ended by itself).
{
  const S = SIM.newWorld(12919, {}); for (let d = 0; d < 20; d++) SIM.step(S);
  const pool = S.agents.filter(a => a.group && a.age >= 20 && a.age < 30 && a.role !== 'leader');
  SIM.setHero(S, pool[12919 % pool.length].id); order(S, 'decide', { on: true }); SIM.step(S);
  let heard = 0, silent = 0; const kinds = new Set();
  while (S.tick < 360 * 8 && S.hero && !S.hero.dead) {
    const x = SIM.heroAsks(S).asks.find(q => q.until - S.tick <= 1);
    if (!x) { SIM.step(S); continue; }
    const o = x.opts.find(p => p[0] !== x.def), speak = o && (heard + silent) % 5 !== 4; // every fifth is left to itself
    if (speak) order(S, 'answer', { ask: x.id, opt: o[0] });
    SIM.step(S);
    const L = SIM.heroAsks(S).last;
    if (!L || L.title !== x.title) continue; // two questions ended on one morning: the later one is «last»
    if (speak) { assert.ok(!L.late && L.opt === o[0], `ответ последнего дня потерян: «${x.title}» — выбрано ${o[0]}, вышло ${L.opt}${L.late ? ' по умолчанию' : ''}`); heard++; kinds.add(x.k); }
    else { assert.ok(L.late && L.opt === x.def, `молчание должно решаться само: «${x.title}»`); silent++; }
  }
  assert.ok(heard >= 15 && silent >= 3 && kinds.size >= 3, `мало вопросов: ${heard} / ${silent} / ${[...kinds]}`);
  console.log(`choice: ${heard} ответов в последний день услышано (${[...kinds].join(', ')}), ${silent} решились сами`);
}
console.log('choice-check: ok');
