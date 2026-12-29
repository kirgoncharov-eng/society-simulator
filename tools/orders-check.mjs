// КМ9.1 «Судьба приказа»: node tools/orders-check.mjs [сколько-островов] [лет] [--old=путь-к-sim.cjs прежней версии]
// The islands of Astra's reading (seeds 5000 + 7919·i, proto/ford/power.mjs): the one who can take power takes it (or the
// leader of the biggest village rules), then rules with a small share. Two plays: «astra» takes the first building offered
// every season (as Astra did), «mixed» goes round building, raid, peace and retinue. Every order of the chief must be in
// his journal; at every moment each order has a reason in words, and a closed one says how it ended. With --old the same
// plays on the previous build: the world (everything but S.hero) must be byte for byte the same.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mapOrder } from './by-map.mjs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const oldArg = process.argv.find(x => x.startsWith('--old='));
const OLD = oldArg ? require(resolve(oldArg.slice(6))) : null;
const nums = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number);
const ISL = nums[0] || 4, YEARS = nums[1] || 4;
// the world without S.hero; КМ9.2 adds only bookkeeping: the questions «where?» counted, the town lots it weighed, and the
// answers' own results
const hashWorld = (M, S) => {
  const o = JSON.parse(M.serialize(S)); delete o.hero; delete o.intentResults;
  if (o.stats) { delete o.stats.town; for (const k in o.stats.asks || {}) if (/^(place|hands|boss)/.test(k)) delete o.stats.asks[k]; }
  return createHash('md5').update(JSON.stringify(o)).digest('hex');
};
const hashAll = (M, S) => createHash('md5').update(M.serialize(S)).digest('hex');

function play(M, seed, plan, journal) {
  let n = 0;
  const act = (S, kind, args) => { const id = `o${++n}`; assert.ok(M.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args })); M.step(S); return M.dayIntentView(S, id).result; };
  const S = M.newWorld(seed, {});
  while (S.tick < 360) M.step(S);
  // the challenger with the surest support, as in proto/ford/power.mjs; else the leader of the biggest village
  const cand = [];
  for (const a of S.agents) {
    const g = S._g.get(a.group);
    if (!g || !g.home || g.dead || g.members.length < 4 || a.age < 18 || g.leader === a.id) continue;
    M.setHero(S, a.id); S.hero.decide = 1;
    const p = M.heroPower(S); if (p && p.L && !p.cool && p.frac > p.need) cand.push({ a, v: p.frac - p.need });
  }
  delete S.hero;
  const best = cand.sort((u, v) => v.v - u.v || u.a.id - v.a.id)[0];
  const big = S.groups.filter(g => g.home && !g.dead && S._a.has(g.leader)).sort((x, y) => y.members.length - x.members.length || x.id - y.id)[0];
  const a = best ? best.a : S._a.get(big.leader), by = a.id, gid = a.group;
  M.setHero(S, by); assert.ok(act(S, 'decide', { on: true }).ok);
  const won = best ? !!act(S, 'challenge', { by }).won : true;
  const r = { seed, plan, name: a.name, village: S._g.get(gid).name, won, accepted: 0, given: { build: 0 }, turn: 0 };
  if (!won || S._g.get(gid).leader !== by) return { r, S };
  assert.ok(act(S, 'share', { by, lvl: 'low' }).ok);
  const seen = new Set(), rot = ['build', 'raid', 'peace', 'retinue', 'build', 'rule'];
  const order = S => { const x = S._a.has(by) && S._g.get(gid)?.leader === by && !S.hero.build && mapOrder(M, S); if (!x) return; const z = act(S, 'raise', x); if (z && z.ok) r.given.build++; };
  const t0 = S.tick;
  while (S.tick - t0 < 360 * YEARS) {
    if (plan === 'astra' && (S.tick - t0) % 90 === 45) order(S); // Astra builds every season
    for (const x of (S.hero.asks || []).slice()) {
      if (seen.has(x.id)) continue; seen.add(x.id);
      if (x.k === 'place' || x.k === 'hands' || x.k === 'boss') continue; // КМ9.2, КМ9.3: the place, the hands and the foreman are left to the village's rule (the questions lapse)
      let opt = x.def;
      if (x.k === 'season') {
        const ks = x.opts.map(o => o[0]);
        if (plan === 'astra') opt = ks.includes('build') ? 'build' : x.def;
        else { const order = rot.slice(r.turn % rot.length).concat(rot.slice(0, r.turn % rot.length)); r.turn++; opt = order.find(k => ks.includes(k)) || x.def; }
      } else if (x.k === 'wed') opt = 'yes';
      else if (x.k === 'war') opt = r.turn % 3 === 2 ? 'c' : 'b';
      const res = act(S, 'answer', { ask: x.id, opt });
      // the council only names what the village waits for: he goes to the map and says where
      if (res && res.ok && x.k === 'season' && opt === 'build') order(S);
      if (res && res.ok) r.accepted++;
    }
    M.step(S);
    if (journal) journal(S);
    if (!S._a.has(by) || S._g.get(gid)?.leader !== by) break;
  }
  r.days = S.tick - t0; r.end = !S._a.has(by) ? 'умер' : S._g.get(gid)?.leader === by ? 'глава' : 'не глава';
  return { r, S };
}

const T = { orders: 0, st: {}, kinds: {}, why: {}, lines: [] };
for (let i = 0; i < ISL; i++) {
  const seed = 5000 + 7919 * i;
  for (const plan of ['astra', 'mixed']) {
    const seenO = new Map(); let bad = 0;
    const journal = S => {
      const v = SIM.heroOrders(S); if (!v) return;
      for (const O of v.open.concat(v.closed)) {
        if (!O.why) { bad++; if (bad < 4) console.log(`  без причины: ${seed} ${plan} день ${S.tick}: ${JSON.stringify(O)}`); }
        seenO.set(O.n, O);
      }
    };
    const { r, S } = play(SIM, seed, plan, journal);
    if (!r.won) { T.lines.push(`  ${seed} ${plan}: ${r.name} не взял власть`); continue; }
    assert.equal(bad, 0, `${seed} ${plan}: orders without a reason`);
    const all = [...seenO.values()];
    const builds = all.filter(O => O.k === 'build').reduce((n, O) => n + 1 + O.rep, 0); // an order repeated is one record
    assert.equal(builds, r.given.build, `${seed} ${plan}: ${r.given.build} buildings ordered, ${builds} in the journal`);
    for (const O of all) {
      T.orders++; T.kinds[O.k] = (T.kinds[O.k] || 0) + 1;
      const fin = O.end != null ? O.st : 'open-' + O.st; T.st[fin] = (T.st[fin] || 0) + 1;
      if (O.end != null) { assert.ok(O.why, `${seed}: a closed order without a reason`); const w = O.why.replace(/\d+/g, '#').split(':')[0]; T.why[`${O.k} ${O.st}: ${w}`] = (T.why[`${O.k} ${O.st}: ${w}`] || 0) + 1; }
    }
    const bk = all.filter(O => O.k === 'build');
    // begun buildings that stood with nobody on them, and why (the world, not the journal: see HERO.md «Судьба приказа»)
    for (const O of bk) { const st = O.h.filter(h => /стоит:/.test(h.why)); if (!st.length) continue; T.stood = (T.stood || 0) + 1; if (st.some(h => /скудно/.test(h.why))) T.lean = (T.lean || 0) + 1; }
    T.begun = (T.begun || 0) + bk.filter(O => O.h.some(h => /^начали/.test(h.why))).length;
    T.lines.push(`  ${seed} ${plan} ${r.name} «${r.village}», ${r.end} через ${r.days} дн.: распоряжений ${all.length}, строек ${bk.length} — ` +
      `${['done', 'work', 'wait', 'off'].map(s => `${s} ${bk.filter(O => O.st === s).length}`).join(', ')}, повторов ${bk.reduce((n, O) => n + O.rep, 0)}`);
    if (plan === 'astra' && i === 0) for (const O of bk) T.lines.push(`      №${O.n} ${O.what} (день ${O.t}${O.rep ? `, повторено ${O.rep}` : ''}): ${O.stWord} — ${O.why}${O.h.length > 1 ? `  [${O.h.map(h => h.why).join(" → ")}]` : ''}`);
    // save/load in the middle of a reign: the same world and the same journal
    const R = SIM.restore(SIM.serialize(S));
    for (let k = 0; k < 30; k++) { SIM.step(S); SIM.step(R); }
    assert.equal(hashAll(SIM, R), hashAll(SIM, S), `${seed} ${plan}: save/load changed the world or the journal`);
    // the journal only reads the world
    if (OLD) {
      const o = play(OLD, seed, plan, null), nw = play(SIM, seed, plan, null);
      assert.equal(hashWorld(OLD, o.S), hashWorld(SIM, nw.S), `${seed} ${plan}: the world differs from the previous build`);
      T.same = (T.same || 0) + 1;
    }
  }
}
console.log(`orders: распоряжений ${T.orders} ${JSON.stringify(T.kinds)}`);
console.log(`orders: итог ${JSON.stringify(T.st)}`);
console.log('orders: чем кончились:\n' + Object.entries(T.why).sort((p, q) => q[1] - p[1]).map(([k, v]) => `    ${v} × ${k}`).join('\n'));
console.log(T.lines.join('\n'));
console.log(`orders: начатых строек ${T.begun || 0}; стояли без работников ${T.stood || 0}, из них из-за скудости ${T.lean || 0}`);
if (OLD) console.log(`orders: мир побайтно как в прежней сборке — ${T.same} прохождений`);
console.log('orders: ok');
