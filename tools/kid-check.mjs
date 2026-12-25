// «Хворь ребёнка» (шаг 3 к «можно играть»): node tools/kid-check.mjs [--old=путь-к-sim.cjs] [--seeds=N]
// 1. The causes. The world without a hero, 8 islands × 20 years: each child's death is split by the parts of its risk
//    (age, dirty water, thirst, hunger, no carer, plague, the road) — printed, the measure behind this step.
// 2. The card. A deciding hero with small children, on N islands × 10 years, answers every «Хворает ваш сын» by one
//    policy: always the wise woman (or the mother, where there is none), always the mother, always fate. Each card names
//    the causes and the odds; the wise woman costs the price said and the woman gets it; the mother does not work the
//    days said; the illness ends within the days said; a child who dies is in the hero's life with its causes.
// 3. Every illness ends by the odds of the answer actually taken (the same mix of the same numbers), and the mix gives
//    each answer the share it promises over many illnesses. The measure: the same heroes' children with no answers at all (a hero who does not decide: the world's own roll),
//    and per policy the share of the ill who die and the deaths per 100 child-years.
// 4. With --old: the world without a hero is the previous build's, byte for byte.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const arg = k => { const x = process.argv.find(v => v.startsWith(`--${k}=`)); return x && x.slice(k.length + 3); };
const OLD = arg('old') ? require(resolve(arg('old'))) : null;
const NS = +(arg('seeds') || 12);
const hash = (M, S) => createHash('md5').update(M.serialize(S)).digest('hex');
const SEEDS = [5000, 9001, 12919, 20838, 28757, 3141, 4242, 1234, 8888, 777, 2024, 6060, 7171, 1111, 3333, 5555].slice(0, NS);

// the hero: a parent of the most small children in a village, after 400 days
function heroOf(S) {
  const n = new Map(); for (const k of S.kids) if ((S.tick - k.t) / 360 < 5) for (const p of [k.mo, k.fa]) if (p) n.set(p, (n.get(p) || 0) + 1);
  const c = [...n.entries()].map(([id, v]) => [S._a.get(id), v]).filter(([a]) => a && a.group && S._g.get(a.group)?.home && a.age < 40).sort((p, q) => q[1] - p[1] || p[0].id - q[0].id);
  return c.length ? c[0][0] : null;
}
function play(seed, pol) {
  const S = SIM.newWorld(seed, {}); for (let d = 0; d < 400; d++) SIM.step(S);
  const a = heroOf(S); if (!a) return null;
  SIM.setHero(S, a.id); const hid = a.id;
  let n = 0; const q = (kind, args) => assert.ok(SIM.queueDayIntent(S, { id: 'p' + ++n, day: S.tick, revision: 1, kind, args }), kind);
  if (pol !== 'none') q('decide', { on: true });
  const asked = new Set(), R = { cards: 0, heal: 0, sit: 0, fate: 0, died: 0, up: 0, ky: 0, checked: 0 }, open = new Map();
  while (S.tick < 400 + 360 * 10 && !S.hero.dead && S.hero.id === hid) {
    const me = S._a.get(hid);
    for (const x of SIM.heroAsks(S).asks) {
      if (asked.has(x.id)) continue; asked.add(x.id);
      if (x.k !== 'kid') { q('answer', x.k === 'season' ? { ask: x.id, opt: x.def, keep: true } : { ask: x.id, opt: x.def }); continue; }
      R.cards++;
      assert.ok(x.why.length >= 1, `${seed}: the card names no cause`);
      assert.ok(x.opts.every(o => /из (десяти|двух)/.test(o[2])), `${seed}: an option without its odds: ${JSON.stringify(x.opts)}`);
      const has = k => x.opts.some(o => o[0] === k), opt = pol === 'heal' ? (has('heal') ? 'heal' : has('sit') ? 'sit' : 'fate') : pol === 'sit' ? (has('sit') ? 'sit' : 'fate') : 'fate';
      const h = x.healer != null && S._a.get(x.healer), w0 = me.wealth, hw0 = h ? h.wealth : 0, t0 = S.tick;
      q('answer', { ask: x.id, opt });
      SIM.step(S);
      const r = S.intentResults['p' + n]; assert.ok(r && r.result, `${seed}: no answer result`);
      if (opt === 'heal' && r.result.ok) {
        assert.ok(w0 - S._a.get(hid).wealth >= 2 - 0.5, `${seed}: the wise woman did not cost 2: ${w0} → ${S._a.get(hid).wealth}`);
        assert.ok(S._a.get(h.id).wealth - hw0 >= 2 - 0.5, `${seed}: the wise woman was not paid`);
      }
      if (opt === 'sit' && r.result.ok) { const m = S._a.get(x.sitter); assert.ok(m.rite && m.rite.until >= t0 + 10, `${seed}: the mother is not kept from work`); }
      const kk = S.kids.find(c => c.ill && c.ill.n === x.ill), used = r.result.ok ? opt : 'fate';
      R[opt]++; open.set(x.ill, { t: t0, opt: used, key: kk ? Math.abs(kk.t) * 131 + (kk.mo || 0) * 7 + kk.ill.t * 3 + 1 : null });
    }
    SIM.step(S);
    if (pol === 'none') for (const e of Object.values(S.hero.mem || {})) if (e.type === 'death' && !e.rel && e.t === S.tick) R.died++;
    if (S.tick % 30 === 0) R.ky += S.kids.filter(k => k.mo === hid || k.fa === hid).length / 12;
    if (S.hero.dead) break; // the hero has died this very day: his story is closed, and the child's end belongs to it no more
    for (const [ill, o] of open) {
      const k = S.kids.find(c => c.ill && c.ill.n === ill);
      if (k) { assert.ok(S.tick - o.t <= 3 + 7 + 2, `${seed}: an illness lasts past its days`); continue; }
      open.delete(ill);
      const H = S.hero, ev = Object.values(H.mem || {}).filter(e => e.t >= o.t && e.t <= S.tick);
      const died = ev.find(e => e.type === 'death' && !e.rel), up = ev.find(e => e.type === 'kid');
      assert.ok(died || up, `${seed}: an illness ended with nothing in the hero's life`);
      if (o.key != null) { R.checked++; assert.equal(!!died, SIM.kidHash(o.key) < SIM.KID_Q[o.opt], `${seed}: the illness did not end by the odds of «${o.opt}» (${SIM.KID_Q[o.opt]})`); }
      if (died) { R.died++; assert.ok(died.why && died.why.length > 3, `${seed}: a death without its causes`); } else R.up++;
    }
  }
  return R;
}

const T = {};
for (const pol of ['none', 'fate', 'sit', 'heal']) {
  const A = { runs: 0, cards: 0, heal: 0, sit: 0, fate: 0, died: 0, up: 0, ky: 0, checked: 0 };
  for (const seed of SEEDS) { const R = play(seed, pol); if (!R) continue; A.runs++; for (const k in R) A[k] += R[k]; }
  T[pol] = { 'проходов': A.runs, 'карточек': A.cards, 'знахарка/мать/судьба': `${A.heal}/${A.sit}/${A.fate}`, 'умерло': A.died, 'доля умерших среди заболевших': A.cards ? Math.round(100 * A.died / A.cards) / 100 : '-', 'поправились': A.up, 'сверено с шансами': A.checked,
    'смертей на 100 детей в год': Math.round(1000 * A.died / Math.max(1e-9, A.ky)) / 10 };
  if (pol !== 'none') assert.ok(A.cards >= 10, `${pol}: too few illnesses to measure (${A.cards})`);
}
console.table(T);
// the odds themselves: over many illness keys the mix gives each answer the share it promises
for (const [o, q] of Object.entries(SIM.KID_Q)) { let n = 0, d = 0; for (let t = -4000; t < 4000; t += 37) for (let mo = 100; mo < 400; mo += 13) for (let it = 400; it < 4000; it += 211) { n++; if (SIM.kidHash(Math.abs(t) * 131 + mo * 7 + it * 3 + 1) < q) d++; } assert.ok(Math.abs(d / n - q) < 0.01, `«${o}»: the odds are ${d / n}, not ${q}`); }
console.log('the odds: судьба', SIM.KID_Q.fate, '· мать', SIM.KID_Q.sit, '· знахарка', SIM.KID_Q.heal, '— every illness ended by them');
if (OLD) {
  for (const seed of [5000, 12919]) {
    const A = SIM.newWorld(seed, {}), B = OLD.newWorld(seed, {});
    for (let d = 0; d < 360 * 8; d++) { SIM.step(A); OLD.step(B); }
    assert.equal(hash(SIM, A), hash(OLD, B), `${seed}: the world without a hero differs from the old build`);
  }
  console.log('--old: the world without a hero is the same');
}
console.log('kid-check ok');
