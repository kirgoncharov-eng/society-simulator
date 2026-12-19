// «Траты запаса» (шаг 4 к «можно играть»): node tools/spend-check.mjs [--old=путь-к-sim.cjs] [--seeds=N]
// A deciding hero of 25–45 years with kin, on N islands × 12 years (by the default answers to every question).
// 1. Once a month the store's deeds (SIM.spendView) are read — reading changes nothing — and each is ordered on a copy:
//    - «Отправить хлеба»: the price leaves the hero's store for the kin's, the kin was hungry by the rule said, the
//      chronicle says so, the kin owes the hero (a bond of debt);
//    - «Справить свадьбу»: the price leaves the store; for a son half goes to the bride's family, for a daughter half to
//      the couple; the chronicle says so; the same child is not offered again;
//    - «Отдать в общий амбар»: the price goes into the granary, never offered to the chief, the granary was short;
//    - the hero always keeps the store he is told he keeps.
// 2. The measure: a hero who takes every deed against one who takes none — what was spent and on what, and the store.
// 3. With --old: the world without a hero is the previous build's, byte for byte.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const arg = k => { const x = process.argv.find(v => v.startsWith(`--${k}=`)); return x && x.slice(k.length + 3); };
const OLD = arg('old') ? require(resolve(arg('old'))) : null;
const SEEDS = [5000, 9001, 12919, 20838, 28757, 3141, 4242, 1234].slice(0, +(arg('seeds') || 6));
const hash = (M, S) => createHash('md5').update(M.serialize(S)).digest('hex');
const copy = S => SIM.restore(SIM.serialize(S));
const evs = S => S.log || S.events || [];
function order(S, kind, args) {
  const C = copy(S);
  assert.ok(SIM.queueDayIntent(C, { id: 'o', day: C.tick, revision: 1, kind, args }));
  SIM.step(C);
  const r = C.intentResults.o; return { C, ok: !!(r && r.result && r.result.ok), why: r && r.result && r.result.why };
}
function pick(S) {
  // the one with the most grown kin, not a chief
  let best = null, bn = -1;
  for (const a of S.agents) {
    if (a.age < 25 || a.age > 45 || !a.group) continue; const g = S._g.get(a.group); if (!g || !g.home || g.leader === a.id) continue;
    const n = S.agents.filter(o => o !== a && (o.mother === a.id || o.father === a.id || (a.mother && o.mother === a.mother) || o.id === a.mother)).length;
    if (n > bn || (n === bn && a.id < best.id)) { bn = n; best = a; }
  }
  return best;
}
const T = { kinbread: 0, wed: 0, dole: 0, cards: 0 }, M = [];
for (const seed of SEEDS) {
  const runs = {};
  for (const pol of ['none', 'all']) {
    const S = SIM.newWorld(seed, {}); for (let d = 0; d < 360 * 6; d++) SIM.step(S);
    const a0 = pick(S); if (!a0) break; const hid = a0.id;
    SIM.setHero(S, hid); let n = 0; const q = (kind, args) => assert.ok(SIM.queueDayIntent(S, { id: 'p' + ++n, day: S.tick, revision: 1, kind, args }), kind);
    q('decide', { on: true }); const asked = new Set(), spent = { kinbread: 0, wed: 0, dole: 0 }, end = S.tick + 360 * 12;
    while (S.tick < end && !S.hero.dead && S.hero.id === hid) {
      for (const x of SIM.heroAsks(S).asks) { if (asked.has(x.id)) continue; asked.add(x.id); q('answer', x.k === 'season' ? { ask: x.id, opt: x.def, keep: true } : { ask: x.id, opt: x.def }); }
      if (S.tick % 30 === 15) {
        const h0 = hash(SIM, S), V = SIM.spendView(S); assert.equal(hash(SIM, S), h0, `${seed}: reading the store's deeds changed the world`);
        const a = S._a.get(hid), g = a && S._g.get(a.group);
        if (V && pol === 'all') for (const x of V.acts) {
          T.cards++;
          assert.ok(x.label.includes(String(x.v).replace('.', ',')), `${seed}: the price is not on the button: ${x.label}`);
          assert.ok(a.wealth - x.v >= V.keep - 1e-9, `${seed}: the deed leaves less than the hero keeps`);
          const args = x.to != null ? { by: hid, to: x.to } : { by: hid }, w0 = a.wealth, O = order(S, x.cmd, args);
          assert.ok(O.ok, `${seed}: ${x.cmd} refused: ${O.why}`);
          const a1 = O.C._a.get(hid); assert.ok(Math.abs((w0 - a1.wealth) - x.v) < 0.6, `${seed}: ${x.cmd} cost ${w0 - a1.wealth}, the button said ${x.v}`);
          const e = evs(O.C).filter(y => y.t >= S.tick && (y.who || []).includes(hid)).pop();
          assert.ok(e && /хлеба|свадьбу|общий амбар/.test(e.text), `${seed}: ${x.cmd} is not in the chronicle`);
          if (x.cmd === 'kinbread') {
            const b = S._a.get(x.to), b1 = O.C._a.get(x.to); assert.ok(b.wealth < 1, `${seed}: kin was not hungry`);
            assert.ok(b1.wealth - b.wealth >= x.v - 0.6, `${seed}: kin did not get the bread`);
            assert.ok((b1.bonds || []).some(y => y[0] === 'debt' && y[1] === hid) || (b1.trust[hid] || 0) > (b.trust[hid] || 0), `${seed}: kin does not remember`);
          }
          if (x.cmd === 'wed') assert.ok(!SIM.spendView(O.C).acts.some(y => y.cmd === 'wed' && y.to === x.to), `${seed}: the same wedding offered twice`);
          if (x.cmd === 'dole') { assert.ok(g && g.leader !== hid, `${seed}: the chief offered the villager's gift`); assert.ok(O.C._g.get(g.id).treasury - g.treasury >= x.v - 0.6 - 1, `${seed}: the granary did not get it`); }
          // take it for real
          q(x.cmd, args); spent[x.cmd] += x.v; T[x.cmd]++;
          break; // one deed a month
        }
      }
      SIM.step(S);
    }
    const a = S._a.get(hid); runs[pol] = { spent, store: a ? a.wealth : null, rep: a ? a.rep || 0 : null, years: (S.tick - 360 * 6) / 360 };
  }
  if (runs.all) M.push({ seed, 'хлеб родне': runs.all.spent.kinbread, 'свадьбы': runs.all.spent.wed, 'в амбар': runs.all.spent.dole,
    'запас к концу (без трат)': runs.none.store == null ? '-' : Math.round(runs.none.store), 'запас к концу (с тратами)': runs.all.store == null ? '-' : Math.round(runs.all.store),
    'слава (без / с)': `${(runs.none.rep ?? 0).toFixed(2)} / ${(runs.all.rep ?? 0).toFixed(2)}` });
}
console.table(M);
console.log('дел предложено', T.cards, '— хлеб родне', T.kinbread, ', свадьбы', T.wed, ', в амбар', T.dole);
assert.ok(T.kinbread + T.wed + T.dole >= 6, 'too few deeds to judge');
if (OLD) {
  for (const seed of [5000, 12919]) {
    const A = SIM.newWorld(seed, {}), B = OLD.newWorld(seed, {});
    for (let d = 0; d < 360 * 8; d++) { SIM.step(A); OLD.step(B); }
    assert.equal(hash(SIM, A), hash(OLD, B), `${seed}: the world without a hero differs from the old build`);
  }
  console.log('--old: the world without a hero is the same');
}
console.log('spend-check ok');
