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
// one deed ordered on a copy: its price, its line in the chronicle, and what it gives to whom
function tryDeed(S, seed, hid, g, V, x) {
  const a = S._a.get(hid);
  assert.ok(x.label.includes(String(x.v).replace('.', ',')), `${seed}: the price is not on the button: ${x.label}`);
  assert.ok(a.wealth - x.v >= V.keep - 1e-9, `${seed}: the deed leaves less than the hero keeps`);
  const args = x.to != null ? { by: hid, to: x.to } : { by: hid, v: x.v }, Z = copy(S); SIM.step(Z); const w0 = Z._a.get(hid).wealth, O = order(S, x.cmd, args);
  assert.ok(O.ok, `${seed}: ${x.cmd} refused: ${O.why}`);
  const a1 = O.C._a.get(hid); assert.ok(Math.abs((w0 - a1.wealth) - x.v) < 0.6, `${seed}: ${x.cmd} cost ${w0 - a1.wealth} (against the same day without it), the button said ${x.v}`);
  const e = evs(O.C).filter(y => y.t >= S.tick && (y.who || []).includes(hid))[0];
  assert.ok(e && /хлеба|свадьбу|общий амбар/.test(e.text), `${seed}: ${x.cmd} is not in the chronicle`);
  if (x.cmd === 'kinbread') {
    const b = S._a.get(x.to), b1 = O.C._a.get(x.to), bz = Z._a.get(x.to); assert.ok(b.wealth < 1, `${seed}: kin was not hungry`);
    assert.ok(b1.wealth - (bz ? bz.wealth : b.wealth) >= x.v - 0.6, `${seed}: kin did not get the bread`);
    assert.ok(((b1.bonds || {})[hid] || [])[0] === 'debt' || (b1.trust[hid] || 0) > (b.trust[hid] || 0), `${seed}: kin does not remember`);
  }
  if (x.cmd === 'wed') assert.ok(!SIM.spendView(O.C).acts.some(y => y.cmd === 'wed' && y.to === x.to), `${seed}: the same wedding offered twice`);
  if (x.cmd === 'dole') { assert.ok(g && g.leader !== hid, `${seed}: the chief offered the villager's gift`); assert.ok(O.C._g.get(g.id).treasury - Z._g.get(g.id).treasury >= x.v - 0.6, `${seed}: the granary did not get it`); }
  return args;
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
          const args = tryDeed(S, seed, hid, g, V, x);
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
// bread for kin: hunger is rare in 12 years, so it is made on a copy — a grown kin of the hero with nothing, in a village
// whose granary is empty — and the deed must then be offered, cost its price and reach the kin
{
  // the first settlers have no parents on the island: by the 15th year the children born there are grown
  const S = SIM.newWorld(SEEDS[0], {}); for (let d = 0; d < 360 * 15; d++) SIM.step(S);
  const kinOf = m => S.agents.find(o => o !== m && o.age >= 15 && o.group && o.id !== m.spouse && (o.mother === m.id || o.father === m.id || (m.mother && o.mother === m.mother) || o.id === m.mother || o.id === m.father));
  const a = S.agents.find(m => m.age >= 25 && m.age <= 45 && m.group && S._g.get(m.group).home && S._g.get(m.group).leader !== m.id && kinOf(m)); assert.ok(a, 'no hero with grown kin');
  SIM.setHero(S, a.id); assert.ok(SIM.queueDayIntent(S, { id: 'd', day: S.tick, revision: 1, kind: 'decide', args: { on: true } })); SIM.step(S);
  const me = S._a.get(a.id); me.wealth = Math.max(me.wealth, 12);
  const b = kinOf(me);
  assert.ok(b, 'no grown kin to feed');
  b.wealth = 0; S._g.get(b.group).treasury = 0;
  const x = SIM.spendView(S).acts.find(y => y.cmd === 'kinbread' && y.to === b.id);
  assert.ok(x, `bread for hungry ${b.name} not offered: ${JSON.stringify(SIM.spendView(S))}`);
  const Z = copy(S); SIM.step(Z); const O = order(S, 'kinbread', { by: me.id, to: b.id });
  assert.ok(O.ok, `kinbread refused: ${O.why}`);
  assert.ok(Math.abs((Z._a.get(me.id).wealth - O.C._a.get(me.id).wealth) - x.v) < 0.6, 'bread for kin did not cost its price');
  assert.ok(O.C._a.get(b.id).wealth - Z._a.get(b.id).wealth >= x.v - 0.6, 'the kin did not get the bread');
  assert.ok((O.C._a.get(b.id).bonds || {})[me.id], 'the kin does not remember');
  assert.ok(!SIM.spendView(O.C).acts.some(y => y.cmd === 'kinbread' && y.to === b.id), 'bread for the same kin offered again within the wait');
  console.log(`хлеб родне: ${b.name} получает ${x.v} — «${x.label}»`);
}
// a poor village is a matter of luck on one island, so the gift to the granary is also tried on a store made short on purpose
{
  const seed = SEEDS[0], S = SIM.newWorld(seed, {}); for (let d = 0; d < 360 * 6; d++) SIM.step(S);
  const me = pick(S); SIM.setHero(S, me.id); assert.ok(SIM.queueDayIntent(S, { id: 'd', day: S.tick, revision: 1, kind: 'decide', args: { on: true } })); SIM.step(S);
  let n = 0; const gift = C => SIM.spendView(C).acts.find(y => y.cmd === 'dole');
  for (let k = 0; k < 6; k++, SIM.step(S)) {
    const C = copy(S), a = C._a.get(me.id), g = C._g.get(a.group); if (!g || g.leader === a.id) continue;
    a.wealth = Math.max(a.wealth, 14 + k * 3); g.treasury = g.members.length * 4; assert.ok(!gift(C), 'a gift is asked for a granary that is not short');
    g.treasury = g.members.length * (0.5 + k * 0.4); const V = SIM.spendView(C), x = gift(C); assert.ok(x, `the granary is short (${g.treasury} for ${g.members.length}), and the gift is not offered`);
    tryDeed(C, seed, me.id, g, V, x); T.cards++; T.dole++; n++;
  }
  assert.ok(n >= 4, `the gift to a short granary was tried ${n} times`);
}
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
