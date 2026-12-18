// Дворовые стройки доходят до конца (m97, разбор 5): node tools/yard-check.mjs [лет=15] [--old=путь-к-sim.cjs]
// An extension, an outbuilding, a rebuilding has its point inside the house or behind its fence; the builders stopped at
// the edge, 8–13 steps off, and neither the logs (handed over within 7 steps) nor the work (within 11) got there. The
// work stood for good, and as a village builds one thing at a time, it built nothing else: no new houses for years
// (in the measure of разбор 5 an extension stood 5 years with 200 logs in the store; a hero's house «next in turn» waited
// all that time). Now a yard work is worked from the house's door, and a store is reached where the haulers hand in.
// Checked on the islands where it stood: no yard work stands a year with hands on it; extensions are finished.
// With --old (the build before m97) the same islands show the stall, so the check does catch it.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const require = createRequire(import.meta.url);
const oldArg = process.argv.find(x => x.startsWith('--old='));
const SIM = require(oldArg ? resolve(oldArg.slice(6)) : '../dist/sim.cjs');
const YEARS = +(process.argv.slice(2).find(x => /^\d+$/.test(x)) || 15);
const out = { stuck: [], ext: 0, yard: 0 };
for (const seed of [36676, 44595, 20838]) {
  const S = SIM.newWorld(seed, {}), seen = new WeakMap(), done = new WeakSet();
  for (let d = 0; d < 360 * YEARS; d++) {
    const before = new Map(S.groups.map(g => [g, g.site]));
    SIM.step(S);
    for (const [g, st] of before) if (st && st.hid !== undefined && g.site !== st && !done.has(st)) { done.add(st); out.yard++; if (st.kind === 'extend') out.ext++; }
    if (S.tick % 30) continue;
    for (const g of S.groups) {
      const st = g.site; if (!st || st.hid === undefined) continue;
      const s0 = seen.get(st), hands = g.members.some(id => { const m = S._a.get(id); return m && m.job === 'build'; });
      if (!s0) { seen.set(st, { t: S.tick, p: st.prog, hands: 0 }); continue; }
      if (st.prog > s0.p + 0.01) { s0.p = st.prog; s0.t = S.tick; s0.hands = 0; continue; }
      if (hands) s0.hands++;
      if (S.tick - s0.t >= 360 && s0.hands >= 6 && !s0.rep) { s0.rep = true; out.stuck.push(`${seed} «${g.name}» ${st.kind}: ${Math.round(st.prog * 10) / 10} из ${st.need} с д${s0.t}, люди на ней ${s0.hands} мес.`); }
    }
  }
}
for (const l of out.stuck) console.log(`  стоит: ${l}`);
console.log(`yard: дворовых работ закончено ${out.yard} (пристроек ${out.ext}), стоят год с людьми ${out.stuck.length}`);
assert.equal(out.stuck.length, 0, 'a yard work stands a year with hands on it');
assert.ok(out.ext >= 3, `only ${out.ext} extensions finished`);
// The house a wife raised is not left empty by her wedding (m97, разбор 5: the heroine of pass 13 had her own house, married
// into a village where her husband had none, and lodged there two years). Of a couple from two villages the wife goes
// to the husband, unless she has a house of her own and he none: then he comes to her.
{
  const S = SIM.newWorld(5000, {}); for (let d = 0; d < 360 * 3; d++) SIM.step(S);
  const own = (g, a) => g.houses.some(h => h.owner === a.id && !h.ruined);
  const f = S.agents.find(a => a.sex === 'f' && a.age >= 18 && a.role !== 'leader' && a.group && S._g.get(a.group).houses.some(h => !h.ruined && h.owner !== a.id));
  const m = S.agents.find(a => a.sex === 'm' && a.age >= 18 && a.role !== 'leader' && a.group && a.group !== f.group && !own(S._g.get(a.group), a));
  const gf = S._g.get(f.group), h = gf.houses.find(x => !x.ruined && x.owner !== f.id);
  assert.equal(SIM.wedMover(S, f, m), own(gf, f) ? m : f, 'the wedding rule without her own house');
  const h0 = h.owner; h.owner = f.id;
  assert.equal(SIM.wedMover(S, f, m), m, 'a wife with her own house went to a husband with none');
  h.owner = h0;
  console.log(`yard: свадьба — ${f.name} со своей избой в «${gf.name}»: ${m.name} переедет к ней; без избы — она к нему`);
}
console.log('yard: ok');
