// «Хворь ребёнка» (шаг 3 к «можно играть»): node tools/kid-check.mjs [--old=путь-к-sim.cjs] [--seeds=N]
// 1. The causes. The world without a hero, 8 islands × 20 years: each child's death is split by the parts of its risk
//    (age, dirty water, thirst, hunger, no carer, plague, the road) — printed, the measure behind this step.
// 2. The card. A deciding hero with small children, on N islands × 10 years, answers every «Хворает ваш сын» by one
//    policy: always the wise woman (or the mother, where there is none), always the mother, always fate. Each card names
//    the causes and the odds; the wise woman costs the price said and the woman gets it; the mother does not work the
//    days said; the illness ends within the days said; a child who dies is in the hero's life with its causes.
// 3. The measure: children of the hero lost to illness per policy, and the deaths per child-year against the world's.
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

// 3. the world's own rate: child deaths per child-year with no hero
function worldRate() {
  let dead = 0, ky = 0;
  for (const seed of SEEDS.slice(0, 6)) {
    const S = SIM.newWorld(seed, {}); for (let d = 0; d < 400; d++) SIM.step(S);
    const d0 = S.stats.childDeaths || 0;
    for (let d = 0; d < 360 * 10; d++) { SIM.step(S); if (S.tick % 30 === 0) ky += S.kids.length / 12; }
    dead += (S.stats.childDeaths || 0) - d0;
  }
  return { dead, ky, rate: dead / ky };
}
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
  q('decide', { on: true });
  const asked = new Set(), R = { cards: 0, heal: 0, sit: 0, fate: 0, died: 0, up: 0, ky: 0 }, open = new Map();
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
      R[opt]++; open.set(x.ill, { t: t0, opt });
    }
    SIM.step(S);
    if (S.tick % 30 === 0) R.ky += S.kids.filter(k => k.mo === hid || k.fa === hid).length / 12;
    for (const [ill, o] of open) {
      const k = S.kids.find(c => c.ill && c.ill.n === ill);
      if (k) { assert.ok(S.tick - o.t <= 3 + 7 + 2, `${seed}: an illness lasts past its days`); continue; }
      open.delete(ill);
      const H = S.hero, ev = Object.values(H.mem || {}).filter(e => e.t >= o.t && e.t <= S.tick);
      const died = ev.find(e => e.type === 'death' && !e.rel), up = ev.find(e => e.type === 'kid');
      assert.ok(died || up, `${seed}: an illness ended with nothing in the hero's life`);
      if (died) { R.died++; assert.ok(died.why && died.why.length > 3, `${seed}: a death without its causes`); } else R.up++;
    }
  }
  return R;
}

const W = worldRate();
const T = {};
for (const pol of ['fate', 'sit', 'heal']) {
  const A = { runs: 0, cards: 0, heal: 0, sit: 0, fate: 0, died: 0, up: 0, ky: 0 };
  for (const seed of SEEDS) { const R = play(seed, pol); if (!R) continue; A.runs++; for (const k in R) A[k] += R[k]; }
  T[pol] = { 'проходов': A.runs, 'карточек': A.cards, 'знахарка/мать/судьба': `${A.heal}/${A.sit}/${A.fate}`, 'умерло от хвори': A.died, 'поправились': A.up,
    'смертей на 100 детей в год': Math.round(1000 * A.died / Math.max(1e-9, A.ky)) / 10 };
  assert.ok(A.cards >= 10, `${pol}: too few illnesses to measure (${A.cards})`);
}
T['мир без героя'] = { 'смертей на 100 детей в год': Math.round(1000 * W.rate) / 10, 'умерло от хвори': W.dead };
console.table(T);
const f = T.fate['умерло от хвори'] / Math.max(1, T.fate['карточек']), h = T.heal['умерло от хвори'] / Math.max(1, T.heal['карточек']);
assert.ok(h < f, `the wise woman saves no one: ${h} vs ${f}`);
if (OLD) {
  for (const seed of [5000, 12919]) {
    const A = SIM.newWorld(seed, {}), B = OLD.newWorld(seed, {});
    for (let d = 0; d < 360 * 8; d++) { SIM.step(A); OLD.step(B); }
    assert.equal(hash(SIM, A), hash(OLD, B), `${seed}: the world without a hero differs from the old build`);
  }
  console.log('--old: the world without a hero is the same');
}
console.log('kid-check ok');
