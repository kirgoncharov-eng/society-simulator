// КМ10.2 «Сход с лицами»: node tools/gathering-check.mjs [островов] [--old=путь-к-sim.cjs]
// The islands 5000 + 7919·i. After the 1st, 4th and 8th year an adult who is not the chief becomes the hero in the
// largest village. The hero's page shows the gathering with faces. The check covers four things:
// 1. The faces.
//    - Every grown-up of the village except the chief is in the list.
//    - The named reasons add up to the very measure the rule of coups uses (leanOf).
//    - Everyone has a reason; everyone who wavers has a «what sways him».
//    - The count matches the meter «За вас встанут».
// 2. The vouch. The hero asks the firmest supporter of weight to vouch for him. The waverers who trust him, or are his
//    kin, now go with the hero. The meter counts them, and on these islands at least one follows a voucher.
// 3. The outcome. The same world is copied: in one copy the hero challenges without a voucher, in the other with one.
//    A voucher never takes support away, and somewhere he turns the outcome or the count.
// 4. With --old, a world without a playing hero is the previous build's, byte for byte.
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
const act = (S, kind, args) => { const id = `g${++n}`; assert.ok(SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }), `${kind} did not queue`); SIM.step(S); return SIM.dayIntentView(S, id).result; };
const answerAll = S => { for (const x of SIM.heroAsks(S).asks) act(S, 'answer', { ask: x.id, opt: x.def }); };
const T = { scenes: 0, faces: 0, sides: {}, waver: 0, sway: 0, swayNeed: 0, swayVouch: 0, vouch: 0, vouchNo: 0, fol: 0, won0: 0, won1: 0, turned: 0, more: 0 }, lines = [];

for (let i = 0; i < ISL * 3; i++) {
  const seed = 5000 + 7919 * Math.floor(i / 3), y0 = [1, 4, 8][i % 3], S = SIM.newWorld(seed, {});
  while (S.tick < 360 * y0) SIM.step(S);
  const g = S.groups.filter(x => x.home && !x.dead && x.members.length >= 8).sort((p, q) => q.members.length - p.members.length)[0];
  if (!g) continue;
  const a = g.members.map(id => S._a.get(id)).filter(m => m && m.id !== g.leader && m.age >= 20 && m.age <= 45).sort((p, q) => p.id - q.id)[0];
  if (!a) continue;
  SIM.setHero(S, a.id); act(S, 'decide', { on: true }); answerAll(S);
  const G = SIM.heroGathering(S); if (!G) continue;
  const L = S._a.get(G.L), P = SIM.heroPower(S);
  T.scenes++;
  // 1. the faces
  const adults = g.members.filter(id => id !== L.id && id !== a.id).length;
  assert.equal(G.list.length, adults, `${seed}/${y0}: not every grown-up is in the gathering`);
  assert.equal(G.n, P.n, `${seed}/${y0}: the gathering and the meter disagree`);
  for (const x of G.list) {
    T.faces++; T.sides[x.side] = (T.sides[x.side] || 0) + 1;
    const m = S._a.get(x.id), sum = SIM.leanParts(S, L, a, m).reduce((t, [v]) => t + v, 0);
    assert.ok(Math.abs(sum - SIM.leanOf(S, L, a, m)) < 1e-9, `${seed}/${y0}: the reasons of ${x.name} do not add up to the measure`);
    assert.ok(x.why.length || Math.abs(x.lean) < 0.01, `${seed}/${y0}: ${x.name} has no reason`);
    if (x.side === 'waver') { T.waver++; assert.ok(x.sway, `${seed}/${y0}: ${x.name} wavers with nothing to sway him`); T.sway++; if (x.swayBy === 'need') T.swayNeed++; else if (x.swayBy === 'vouch') T.swayVouch++; }
  }
  if (lines.length < 6) { const w = G.list.find(x => x.side === 'waver'), f = G.list.find(x => x.side === 'for'), ag = G.list.find(x => x.side === 'against');
    lines.push(`${seed}/${y0}: за ${G.for}, колеблются ${G.waver}, против ${G.against}, дружина ${G.guard}; нужно ${G.needN} из ${G.of}` + [f && `\n    за: ${f.name} — ${f.why.join('; ')}`, w && `\n    колеблется: ${w.name} — ${w.why.join('; ')}; склонит: ${w.sway}`, ag && `\n    против: ${ag.name} — ${ag.why.join('; ')}`].filter(Boolean).join('')); }
  // 2. the vouch — in a copy, so the outcome below starts from the same world
  const v = G.list.filter(x => x.canVouch).sort((p, q) => q.lean - p.lean)[0];
  if (!v) continue;
  const base = SIM.serialize(S);
  const W0 = SIM.restore(base), W1 = SIM.restore(base);
  const r = act(W1, 'vouch', { by: a.id, to: v.id });
  if (!r.ok) { T.vouchNo++; continue; }
  T.vouch++;
  const G1 = SIM.heroGathering(W1), P1 = SIM.heroPower(W1);
  assert.equal(G1.n, P1.n, `${seed}/${y0}: after the vouch the gathering and the meter disagree`);
  assert.ok(G1.list.some(x => x.id === v.id && x.vouched), `${seed}/${y0}: the voucher is not marked`);
  T.fol += G1.follow;
  if (G1.follow && lines.length < 9) lines.push(`${seed}/${y0}: ручается ${v.name} — за ${v.name} идут ${G1.list.filter(x => x.side === 'follow').map(x => `${x.name} (${x.why[0]})`).join(', ')}; за героя ${G.n} → ${G1.n} из ${G1.of}, нужно ${G1.needN}`);
  // 3. the outcome: the same day's challenge, with the voucher and without
  SIM.step(W0); // the vouching copy spent a day on the order
  const n0 = SIM.heroPower(W0).n, n1 = SIM.heroPower(W1).n;
  assert.ok(n1 >= n0, `${seed}/${y0}: the voucher took support away (${n0} → ${n1})`);
  if (n1 > n0) T.more++;
  const c0 = act(W0, 'challenge', { by: a.id }), c1 = act(W1, 'challenge', { by: a.id });
  if (c0 && c0.won) T.won0++; if (c1 && c1.won) T.won1++;
  if (!!(c0 && c0.won) !== !!(c1 && c1.won)) T.turned++;
}
console.log(`gathering: ${T.scenes} сцен, лиц ${T.faces}: ${Object.entries(T.sides).map(([k, v]) => `${k} ${v}`).join(', ')}; колеблющихся ${T.waver}, у всех «что склонит» (помощь ${T.swayNeed}, поручитель ${T.swayVouch}, прочее ${T.sway - T.swayNeed - T.swayVouch})`);
console.log(`gathering: поручились ${T.vouch} (отказов ${T.vouchNo}), за поручителями пошли ${T.fol}; поддержка выросла в ${T.more} копиях; выход против вождя без поручителя — побед ${T.won0}, с поручителем — ${T.won1}, исход переломлен ${T.turned} раз`);
for (const l of lines) console.log(`  ${l}`);
assert.ok(T.scenes >= 1 && T.faces >= 1, 'no gathering to look at');
if (ISL >= 3) { assert.ok(T.vouch >= 1, 'no one vouched on any island'); assert.ok(T.fol >= 1, 'no one followed a voucher on any island'); }

if (OLD) {
  for (const seed of [5000, 12919]) {
    const A = SIM.newWorld(seed, {}), B = OLD.newWorld(seed, {});
    for (let t = 0; t < 360 * 5; t++) { SIM.step(A); OLD.step(B); }
    assert.equal(hash(SIM, A), hash(OLD, B), `gathering: ${seed}: the world without a hero changed`);
  }
  console.log('gathering: мир без героя побайтно как в прежней сборке — 2 острова × 5 лет');
}
console.log('gathering-check: ok');
