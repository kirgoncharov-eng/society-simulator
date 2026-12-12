// КМ9.2 «Место выбирает игрок»: node tools/place-check.mjs [островов] [лет после выбора] [--old=путь-к-sim.cjs]
// The islands of Astra's reading (5000 + 7919·i). The one who takes power (proto/ford/power.mjs), or the leader of the
// biggest village, orders the first building offered every season. At the first question «where?» the world is copied
// and each place is chosen in its own copy. Then: where the building stands in each copy, and how worn the ground is
// around each offered place (the paths builders and ploughmen tread). Different places must give different buildings
// and paths. With --old a world without a playing hero must be byte for byte the previous build's.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const oldArg = process.argv.find(x => x.startsWith('--old='));
const OLD = oldArg ? require(resolve(oldArg.slice(6))) : null;
const nums = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number);
const ISL = nums[0] || 3, YEARS = nums[1] || 2;
const hash = (M, S) => createHash('md5').update(M.serialize(S)).digest('hex');

let n = 0;
const act = (S, kind, args) => { const id = `q${++n}`; assert.ok(SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args })); SIM.step(S); return SIM.dayIntentView(S, id).result; };
function chief(seed) {
  const S = SIM.newWorld(seed, {});
  while (S.tick < 360) SIM.step(S);
  const cand = [];
  for (const a of S.agents) {
    const g = S._g.get(a.group);
    if (!g || !g.home || g.dead || g.members.length < 4 || a.age < 18 || g.leader === a.id) continue;
    SIM.setHero(S, a.id); S.hero.decide = 1;
    const p = SIM.heroPower(S); if (p && p.L && !p.cool && p.frac > p.need) cand.push({ a, v: p.frac - p.need });
  }
  delete S.hero;
  const best = cand.sort((u, v) => v.v - u.v || u.a.id - v.a.id)[0];
  const big = S.groups.filter(g => g.home && !g.dead && S._a.has(g.leader)).sort((x, y) => y.members.length - x.members.length || x.id - y.id)[0];
  const a = best ? best.a : S._a.get(big.leader);
  SIM.setHero(S, a.id); act(S, 'decide', { on: true });
  if (best) act(S, 'challenge', { by: a.id });
  return { S, a, gid: a.group };
}
// answers everything; stops at a question «where?» not yet seen (returns it)
function live(S, seen, until, stopAt, build = 'build') {
  while (S.tick < until) {
    for (const x of (S.hero.asks || []).slice()) {
      if (seen.has(x.id)) continue;
      if (x.k === 'place' && stopAt) return x;
      seen.add(x.id);
      let opt = x.def;
      if (x.k === 'season' && x.opts.some(o => o[0] === build)) opt = build;
      else if (x.k === 'wed') opt = 'yes';
      act(S, 'answer', { ask: x.id, opt });
    }
    SIM.step(S);
  }
  return null;
}
const wearNear = (S, p, r = 30) => { // trail wear around a place (the ground is kept in fifths of a cell)
  const W = S.trailGround.wear, TN = Math.sqrt(W.length), st = 20 / 5; let s = 0;
  for (let j = Math.max(0, Math.floor((p.y - r) / st)); j <= Math.min(TN - 1, Math.floor((p.y + r) / st)); j++)
    for (let i = Math.max(0, Math.floor((p.x - r) / st)); i <= Math.min(TN - 1, Math.floor((p.x + r) / st)); i++) if (W[j * TN + i] >= 105) s++;
  return s;
};

const T = { asked: 0, kinds: {}, differ: 0, near: 0, compared: 0, lines: [] };
for (let i = 0; i < ISL; i++) {
  const seed = 5000 + 7919 * i, { S, a, gid } = chief(seed);
  if (S._g.get(gid)?.leader !== a.id) { T.lines.push(`  ${seed}: ${a.name} не взял власть`); continue; }
  const seen = new Set(), x = live(S, seen, 360 * 4, true);
  if (!x) { T.lines.push(`  ${seed}: вопроса о месте не было`); continue; }
  T.asked++; T.kinds[x.bk] = (T.kinds[x.bk] || 0) + 1;
  assert.ok(x.opts.length >= 2 && x.spots.length === x.opts.length, `${seed}: a question «where?» needs two places or more`);
  for (const o of x.opts) assert.ok(/шаг/.test(o[2]), `${seed}: the price of a place is not in words: ${o[2]}`);
  const snap = SIM.serialize(S), res = [];
  for (const [opt] of x.opts) {
    const R = SIM.restore(snap), sn = new Set(seen); sn.add(x.id);
    const r = act(R, 'answer', { ask: x.id, opt }); assert.ok(r.ok, `${seed}: answer ${opt}: ${r.said || r.why}`);
    // save/load with a place chosen and the building not yet begun: the same world
    const R2 = SIM.restore(SIM.serialize(R)); for (let k = 0; k < 20; k++) { SIM.step(R); SIM.step(R2); }
    assert.equal(hash(SIM, R2), hash(SIM, R), `${seed}: save/load with a chosen place changed the world`);
    const t0 = R.tick;
    live(R, sn, R.tick + 360 * YEARS, false, 'rule'); // after the choice the chief only rules: nothing replaces the order
    const V = SIM.heroOrders(R), O = V.open.concat(V.closed).find(o => o.n === x.o);
    const g = R._g.get(gid), spot = x.spots.find(s => s.opt === opt);
    let at = null;
    if (g && x.bk === 'field') { const f = O && O.st === 'done' && g.fields.find(f => f.x === spot.x && f.y === spot.y); if (f) at = { x: f.x, y: f.y }; }
    else if (g) { const b = (g.builds || []).filter(b => b.kind === x.bk && b.built >= t0).sort((p, q) => q.built - p.built)[0]; if (b) at = { x: Math.round(b.x), y: Math.round(b.y) }; }
    res.push({ opt, spot, at, gone: !g, why: O ? `${O.stWord}: ${O.why}${O.lost ? ` (${O.h.find(h => /место пропало/.test(h.why)).why})` : ""}` : "нет записи", wear: x.spots.map(s => wearNear(R, s)) });
  }
  const pos = res.filter(r => r.at).map(r => `${r.at.x},${r.at.y}`);
  if (new Set(pos).size >= 2) T.differ++;
  // the ground is trodden more around the chosen place than around the same place where another was chosen
  for (let k = 0; k < res.length; k++) { const own = res[k].wear[k], other = Math.max(...res.filter((_, j) => j !== k).map(r => r.wear[k])); T.compared++; if (own > other) T.near++; }
  T.lines.push(`  ${seed} ${a.name}: «${x.title}» ${x.opts.length} места`);
  for (const r of res) T.lines.push(`      ${r.spot.n} (${r.spot.x},${r.spot.y}) → ${r.at ? `стоит в (${r.at.x},${r.at.y})` : r.gone ? 'деревни больше нет' : 'не поставили'}; ${r.why}; тропы у мест ${r.wear.join('/')}`);
}
// a world without a playing hero: as the previous build
if (OLD) for (const seed of [5000, 12919]) {
  const A = OLD.newWorld(seed, {}), B = SIM.newWorld(seed, {});
  for (let d = 0; d < 360 * 5; d++) { OLD.step(A); SIM.step(B); }
  assert.equal(hash(OLD, A), hash(SIM, B), `${seed}: a world without a hero differs from the previous build`);
  T.same = (T.same || 0) + 1;
}
console.log(T.lines.join('\n'));
console.log(`place: вопросов о месте ${T.asked} ${JSON.stringify(T.kinds)}; стройка встала в разных местах на ${T.differ} из ${T.asked}; у выбранного места троп больше, чем там же в других копиях, — ${T.near} из ${T.compared}`);
if (OLD) console.log(`place: мир без героя побайтно как в прежней сборке — ${T.same} острова × 5 лет`);
assert.ok(T.asked >= 1, 'no question «where?» at all');
assert.ok(T.differ >= Math.ceil(T.asked / 2), 'different places did not give different buildings');
console.log('place: ok');
