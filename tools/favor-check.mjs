// КМ10.1 «Заслужить делом»: node tools/favor-check.mjs [островов] [--old=путь-к-sim.cjs]
// The islands 5000 + 7919·i. After the first year (and, on the same island, after the sixth), an adult who is not the chief becomes the hero in the largest village.
// The hero's page lists those who are close to standing with him; for each one it shows what he needs (bread, a debt,
// a roof, wood for a boat, hands for the field, an old grudge) or why he still keeps to the chief. Then the hero helps
// each one who has a need.
// Checks:
// - every person on the list has either a need with a deed or a reason;
// - every deed is a real transfer (grain or wood leaves the hero) and leaves the person obliged to him;
// - on these islands, helping wins the hero at least one voice in all.
// A season's work on the field of someone who needs hands is played to the end of the season.
// With --old, a world without a playing hero must be byte for byte the same as in the previous build.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const oldArg = process.argv.find(x => x.startsWith('--old='));
const OLD = oldArg ? require(resolve(oldArg.slice(6))) : null;
const nums = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number);
const ISL = nums[0] || 4;
const hash = (M, S) => createHash('md5').update(M.serialize(S)).digest('hex');

let n = 0;
const act = (S, kind, args) => { const id = `f${++n}`; assert.ok(SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }), `${kind} did not queue`); SIM.step(S); return SIM.dayIntentView(S, id).result; };
// the season question and the others: the usual answer, so the clock runs
const answerAll = S => { for (const x of SIM.heroAsks(S).asks) act(S, 'answer', { ask: x.id, opt: x.def }); };

const T = { islands: 0, listed: 0, needs: {}, why: 0, helped: 0, gap: 0, kinds: {}, won: 0, sup0: 0, sup1: 0, work: 0, workDone: 0 }, lines = [];
for (let i = 0; i < ISL * 2; i++) {
  const seed = 5000 + 7919 * (i >> 1), y0 = i & 1 ? 6 : 1, S = SIM.newWorld(seed, {}); // the first year, and a settled village
  while (S.tick < 360 * y0) SIM.step(S);
  const g = S.groups.filter(x => x.home && !x.dead && x.members.length >= 8).sort((p, q) => q.members.length - p.members.length)[0];
  if (!g) { console.log(`favor: ${seed}: нет деревни от восьми человек`); continue; }
  const a = g.members.map(id => S._a.get(id)).filter(m => m && m.id !== g.leader && m.age >= 20 && m.age <= 45).sort((p, q) => p.id - q.id)[0];
  if (!a) continue;
  SIM.setHero(S, a.id); act(S, 'decide', { on: true }); answerAll(S);
  a.wealth += 25; // the scene: a hero with grain to give, so every deed can be tried
  const F = SIM.heroFavors(S);
  assert.ok(F, `favor: ${seed}: no list for a hero who is not the chief`);
  T.islands++; T.listed += F.list.length;
  const P0 = SIM.heroPower(S); T.sup0 += P0.n;
  for (const x of F.list) {
    assert.ok(x.need ? x.need.text && x.need.act : x.why, `favor: ${seed}: ${x.name} is listed with neither a need nor a reason`);
    if (!x.need) { T.why++; continue; }
    T.needs[x.need.k] = (T.needs[x.need.k] || 0) + 1;
  }
  // the deeds, one by one: each changes the list (the village raises one house first, a family is helped once)
  const tried = new Set();
  for (let k = 0; k < 6; k++) {
    const x = SIM.heroFavors(S).list.find(y => y.need && y.need.give !== 'work' && !tried.has(y.id));
    if (!x) break;
    tried.add(x.id);
    if (k) for (let d = 0; d < 30; d++) { answerAll(S); SIM.step(S); } // one deed a month
    if (!SIM.heroFavors(S).list.some(y => y.id === x.id && y.need)) continue; // the need passed while he waited
    const m = S._a.get(x.id), w0 = a.wealth, l0 = S.hero.logs || 0, won0 = (S.stats.asks || {}).favorWon || 0;
    const r = act(S, 'favor', { by: a.id, to: x.id });
    assert.ok(r && r.ok, `favor: ${seed}: helping ${x.name} (${x.need.k}) refused: ${r && r.why}`);
    assert.ok(a.wealth < w0 - 0.5 || (S.hero.logs || 0) < l0, `favor: ${seed}: helping ${x.name} cost the hero nothing`);
    const b = m && m.bonds && m.bonds[a.id];
    assert.ok(!m || (b && b[0] === 'debt'), `favor: ${seed}: ${x.name} is not obliged after the help`);
    T.helped++; T.kinds[x.need.k] = (T.kinds[x.need.k] || 0) + 1;
    const won = ((S.stats.asks || {}).favorWon || 0) > won0; if (won) T.won++;
    if (lines.length < 10 && !lines.some(l => l.k === x.need.k)) lines.push({ k: x.need.k, t: `${x.name}: ${x.need.text} → ${x.need.act}${won ? ' — теперь за героя' : ' — ещё не за героя'}` });
    if (!k) { const y = SIM.heroFavors(S).list.find(z => z.need && z.id !== x.id); if (y) { const r2 = act(S, 'favor', { by: a.id, to: y.id }); assert.ok(!r2.ok && /через/.test(r2.why), `favor: ${seed}: two deeds in one month`); T.gap++; } }
    answerAll(S);
  }
  for (let d = 0; d < 30; d++) { answerAll(S); SIM.step(S); }
  // a season's work for one who needs hands
  const W = SIM.heroFavors(S).list.find(x => x.need && x.need.give === 'work' && !x.need.busy);
  if (W) {
    T.work++;
    const r = act(S, 'favor', { by: a.id, to: W.id });
    assert.ok(r && r.ok, `favor: ${seed}: the season's work for ${W.name} refused: ${r && r.why}`);
    const key = S.hero.task && S.hero.task.key;
    for (let d = 0; d < 140 && S.hero.task && S.hero.task.favor; d++) { answerAll(S); SIM.step(S); }
    const m = S._a.get(W.id), b = m && m.bonds && m.bonds[a.id];
    const past = SIM.heroSeason(S).past.slice(-2).map(x => x.lines.join('; ')).join(' | ');
    if (b && b[0] === 'debt') T.workDone++;
    if (lines.length < 12) lines.push({ k: 'work', t: `${W.name}: ${W.need.text} → ${W.need.act}. Итог сезона: ${past}` });
  }
  T.sup1 += SIM.heroPower(S).n || 0;
}
console.log(`favor: ${T.islands} ${T.islands % 10 === 1 && T.islands % 100 !== 11 ? 'сцена' : T.islands % 10 >= 2 && T.islands % 10 <= 4 && (T.islands % 100 < 12 || T.islands % 100 > 14) ? 'сцены' : 'сцен'} (1-й и 6-й год), в списках ${T.listed} человек: с нуждой ${T.listed - T.why} (${Object.entries(T.needs).map(([k, v]) => `${k} ${v}`).join(', ')}), без нужды — с причиной ${T.why}`);
console.log(`favor: помогли ${T.helped} (${Object.entries(T.kinds).map(([k, v]) => `${k} ${v}`).join(', ')}), перешли на сторону героя ${T.won}; за героя было ${T.sup0}, стало ${T.sup1}; сезон работы на чужом поле — ${T.workDone} из ${T.work}; вторая помощь в тот же месяц отклонена ${T.gap} ${T.gap % 10 >= 2 && T.gap % 10 <= 4 && (T.gap % 100 < 12 || T.gap % 100 > 14) ? "раза" : "раз"}`);
for (const l of lines) console.log(`  ${l.t}`);
assert.ok(T.islands >= 1 && T.listed >= 1, 'no one to win over');
assert.ok(T.helped >= 1, 'no deed was done');
if (ISL >= 3) assert.ok(T.won >= 1, 'help won no voice on any island');
assert.ok(T.workDone >= T.work - (T.work > 2 ? 1 : 0), 'a season of work left no one obliged');

if (OLD) { // a world without a playing hero is the previous build's
  for (const seed of [5000, 12919]) {
    const A = SIM.newWorld(seed, {}), B = OLD.newWorld(seed, {});
    for (let t = 0; t < 360 * 5; t++) { SIM.step(A); OLD.step(B); }
    assert.equal(hash(SIM, A), hash(OLD, B), `favor: ${seed}: the world without a hero changed`);
  }
  console.log('favor: мир без героя побайтно как в прежней сборке — 2 острова × 5 лет');
}
console.log('favor-check: ok');
