// КМ10.3 «Обещания — условия власти»: node tools/promise-check.mjs [островов] [--old=путь-к-sim.cjs]
// The islands 5000 + 7919·i, after each year from the 2nd to the 9th (until m96 only the even years; the scene is rare and
// the world shuffles with each model change, so it looks in more years). npm test looks at 4 islands since m97: in the m97
// world the scene falls on the 4th island (28757, year 8), not on the first two. In the largest village the hero is the first grown-up
// (not the chief) who already has enough people behind him to take power.
// 1. Before the gathering: he gives every promise he can.
//    - Those it speaks to trust him more and are written down as its backers.
//    - The same promise twice, or a fourth, is refused.
// 2. He stands against the chief and takes power. From then his word is the terms of his rule. The world is copied:
//    - in one copy he keeps his word for a year: nothing is broken;
//    - in the other he takes the large share of the common grain, though he promised not to: the promise is broken,
//      it stands in the chronicle with its reason, its backers trust him less, and whoever stops trusting him at all
//      leaves for a neighbour.
// 3. With --old, a world without a playing hero is the previous build's, byte for byte.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const oldArg = process.argv.find(x => x.startsWith('--old='));
const OLD = oldArg ? require(resolve(oldArg.slice(6))) : null;
const nums = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number);
const ISL = nums[0] || 6;
const pl = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c;
const hash = (M, S) => createHash('md5').update(M.serialize(S)).digest('hex');

let n = 0;
const act = (S, kind, args) => { const id = `p${++n}`; assert.ok(SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }), `${kind} did not queue`); SIM.step(S); return SIM.dayIntentView(S, id).result; };
const answerAll = S => { for (const x of SIM.heroAsks(S).asks) act(S, 'answer', { ask: x.id, opt: x.def }); };
const T = { scenes: 0, given: 0, backers: 0, trustUp: 0, refused: 0, chief: 0, kept: 0, keptBroken: 0, broken: 0, chron: 0, cooled: 0, left: 0 }, lines = [];

for (let i = 0; i < ISL * 8; i++) {
  const seed = 5000 + 7919 * (i >> 3), y0 = 2 + (i & 7), S0 = SIM.newWorld(seed, {});
  while (S0.tick < 360 * y0) SIM.step(S0);
  const base = SIM.serialize(S0);
  const g0 = S0.groups.filter(x => x.home && !x.dead && x.members.length >= 6 && x.gov !== 'assembly').sort((p, q) => q.members.length - p.members.length)[0];
  if (!g0) continue;
  // the hero: the first grown-up who can already take power
  let S = null, a = null;
  for (const id of g0.members.slice().sort((p, q) => p - q)) {
    const W = SIM.restore(base), m = W._a.get(id);
    if (!m || m.id === W._g.get(g0.id).leader || m.age < 20 || m.age > 50) continue;
    SIM.setHero(W, m.id); act(W, 'decide', { on: true }); answerAll(W);
    const P = SIM.heroPower(W);
    if (P && P.L && !P.cool && P.frac > P.need) { S = W; a = m; break; }
  }
  if (!S) continue;
  T.scenes++;
  const g = S._g.get(a.group), R0 = SIM.heroPromises(S);
  // 1. the promises
  for (const c of R0.can.slice(0, 3)) {
    const t0 = new Map(g.members.map(id => [id, (S._a.get(id).trust[a.id] || 0)]));
    const r = act(S, 'promise', { by: a.id, k: c.k });
    assert.ok(r && r.ok, `${seed}/${y0}: promise ${c.k} refused: ${r && r.why}`);
    T.given++; T.backers += r.backers;
    const p = S.hero.promises.find(p => p.k === c.k);
    for (const id of p.backers) if ((S._a.get(id).trust[a.id] || 0) > t0.get(id)) T.trustUp++;
  }
  const again = act(S, 'promise', { by: a.id, k: R0.can[0].k });
  assert.ok(!again.ok, `${seed}/${y0}: the same promise was taken twice`); T.refused++;
  if (R0.can[3]) { const fourth = act(S, 'promise', { by: a.id, k: R0.can[3].k }); assert.ok(!fourth.ok, `${seed}/${y0}: a fourth promise was taken`); T.refused++; }
  const R1 = SIM.heroPromises(S);
  assert.equal(R1.list.length, Math.min(3, R0.can.length), `${seed}/${y0}: the page does not show the promises`);
  if (!R1.list.some(x => x.k === 'share')) continue; // the break below needs the promise of the share
  // 2. power
  const c = act(S, 'challenge', { by: a.id });
  if (!c || !c.won) { answerAll(S); continue; }
  T.chief++;
  answerAll(S);
  const after = SIM.serialize(S);
  // kept: a year of rule by the usual answers (no raid, no share, the custom kept by the default answer)
  const K = SIM.restore(after);
  for (let d = 0; d < 360; d++) { answerAll(K); SIM.step(K); }
  const RK = SIM.heroPromises(K);
  if (RK && RK.list.length) { if (RK.list.every(x => x.st === 'kept')) T.kept++; else T.keptBroken++; }
  // broken: the large share
  const B = SIM.restore(after), gB = B._g.get(g.id), aB = B._a.get(a.id);
  const p = B.hero.promises.find(p => p.k === 'share'), backers = p.backers.filter(id => { const m = B._a.get(id); return m && m.group === gB.id; });
  const t0 = new Map(backers.map(id => [id, B._a.get(id).trust[aB.id] || 0])), ev0 = B.evId;
  const r = act(B, 'share', { by: aB.id, lvl: 'high' });
  assert.ok(r && r.ok, `${seed}/${y0}: the share order refused: ${r && r.why}`);
  for (let d = 0; d < 3; d++) { answerAll(B); SIM.step(B); }
  const pb = B.hero.promises.find(p => p.k === 'share');
  assert.equal(pb.st, 'broken', `${seed}/${y0}: the large share did not break the promise`);
  T.broken++;
  const ev = B.events.find(e => e.id > ev0 && /нарушает слово/.test(e.text));
  assert.ok(ev && ev.why, `${seed}/${y0}: the broken word is not in the chronicle with its reason`); T.chron++;
  for (const id of backers) { const m = B._a.get(id); if (m && (m.trust[aB.id] || 0) < t0.get(id)) T.cooled++; }
  T.left += pb.left.length;
  for (const id of pb.left) { const m = B._a.get(id); assert.ok(!m || m.group !== gB.id, `${seed}/${y0}: ${m && m.name} is said to leave but stays`); }
  if (lines.length < 6) lines.push(`${seed}/${y0}: ${ev.text}. ${ev.why}${pb.left.length ? ` Ушли: ${pb.left.map(id => B._a.get(id)).filter(Boolean).map(m => `${m.name} → «${(B._g.get(m.group) || {}).name || '?'}»`).join(', ')}.` : ''}`);
}
console.log(`promise: ${T.scenes} ${pl(T.scenes, 'сцена', 'сцены', 'сцен')}; обещаний ${T.given}, их сторонников ${T.backers}, у ${T.trustUp} доверие выросло; повтор отклонён ${T.refused} ${pl(T.refused, 'раз', 'раза', 'раз')}`);
console.log(`promise: взяли власть ${T.chief}; год по слову — сдержано всё ${T.kept}, что-то нарушено ${T.keptBroken}; большая доля вопреки слову — нарушено ${T.broken}, в летописи ${T.chron}, остыли ${T.cooled}, ушли ${T.left}`);
for (const l of lines) console.log(`  ${l}`);
assert.ok(T.scenes >= 1 && T.given >= 1, 'no promise was given');
assert.ok(T.trustUp >= 1, 'a promise moved no one');
if (ISL >= 3) { assert.ok(T.broken >= 1, 'no promise was broken on any island'); assert.ok(T.cooled >= 1, 'a broken word cooled no one'); }

if (OLD) {
  for (const seed of [5000, 12919]) {
    const A = SIM.newWorld(seed, {}), Bw = OLD.newWorld(seed, {});
    for (let t = 0; t < 360 * 5; t++) { SIM.step(A); OLD.step(Bw); }
    assert.equal(hash(SIM, A), hash(OLD, Bw), `promise: ${seed}: the world without a hero changed`);
  }
  console.log('promise: мир без героя побайтно как в прежней сборке — 2 острова × 5 лет');
}
console.log('promise-check: ok');
