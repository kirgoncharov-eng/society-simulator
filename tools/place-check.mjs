// «Место выбирает игрок»: node tools/place-check.mjs [островов] [лет после выбора] [--old=путь-к-sim.cjs]
// The islands of Astra's reading (5000 + 7919·i). The one who takes power (proto/ford/power.mjs), or the leader of the
// biggest village, wants one building. Since Фаза А there is one way to say where: the map of «Строить» (raise, common).
// The world is copied and up to three different spots are chosen, each in its own copy. Then: the building stands on the
// very spot (or the journal says why the ground was lost), different spots give different buildings and paths, a chosen
// spot outlives save/load. Nobody asks «where?» in words any more, and neither the council nor «Моё дело» begins a
// building by itself. With --old a world without a playing hero must be byte for byte the previous build's.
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
// answers everything and rules; a question «where?» must never come
function live(S, seen, until, stop) {
  while (S.tick < until && !(stop && stop())) {
    for (const x of (S.hero.asks || []).slice()) {
      if (seen.has(x.id)) continue; seen.add(x.id);
      assert.notEqual(x.k, 'place', 'деревня снова спрашивает словами, где ставить');
      act(S, 'answer', { ask: x.id, opt: x.k === 'wed' ? 'yes' : x.def });
    }
    SIM.step(S);
  }
}
// up to three spots far enough from each other: the one the page suggests, then what the ground allows round the village
function spots(S, g, k) {
  const p0 = SIM.raiseSpot(S, k, true), out = p0 ? [p0] : [];
  for (let r = 24; r < 130 && out.length < 3; r += 14) for (let t = 0; t < 12 && out.length < 3; t++) {
    const x = Math.round((g.home.x + Math.cos(t * 0.5236) * r) * 10) / 10, y = Math.round((g.home.y + Math.sin(t * 0.5236) * r) * 10) / 10, c = SIM.raiseCheck(S, k, x, y, p0 ? p0.angle : 0, true); if (!c.ok || c.line) continue;
    const q = c.snap || { x, y, angle: p0 ? p0.angle : 0 }; if (out.every(o => Math.hypot(o.x - q.x, o.y - q.y) > 34)) out.push(q);
  }
  return out;
}
const wearNear = (S, p, r = 30) => { // trail wear around a place (the ground is kept in fifths of a cell)
  const W = S.trailGround.wear, TN = Math.sqrt(W.length), st = 20 / 5; let s = 0;
  for (let j = Math.max(0, Math.floor((p.y - r) / st)); j <= Math.min(TN - 1, Math.floor((p.y + r) / st)); j++)
    for (let i = Math.max(0, Math.floor((p.x - r) / st)); i <= Math.min(TN - 1, Math.floor((p.x + r) / st)); i++) if (W[j * TN + i] >= 105) s++;
  return s;
};

const T = { asked: 0, kinds: {}, differ: 0, near: 0, compared: 0, chosen: 0, stood: 0, lost: 0, lines: [] };
for (let i = 0; i < ISL; i++) {
  const seed = 5000 + 7919 * i, { S, a, gid } = chief(seed);
  if (S._g.get(gid)?.leader !== a.id) { T.lines.push(`  ${seed}: ${a.name} не взял власть`); continue; }
  // the first thing that may stand in more than one place (a field by turns with a building)
  const seen = new Set(), want = i % 2 ? ['field'] : ['granary', 'tower', 'bath', 'thing', 'workshop', 'market']; let m = null, L = [];
  live(S, seen, 360 * 4, () => { if (S.tick % 10 || S._g.get(gid)?.leader !== a.id || S._g.get(gid).site) return false; m = mapOrder(SIM, S, want); if (!m) return false; L = spots(S, S._g.get(gid), m.k); return L.length > 1; });
  if (L.length < 2) { T.lines.push(`  ${seed}: выбирать было не из чего`); continue; }
  T.asked++; T.kinds[m.k] = (T.kinds[m.k] || 0) + 1;
  const snap = SIM.serialize(S), res = [];
  for (const p of L) {
    const R = SIM.restore(snap), sn = new Set(seen), t0 = R.tick;
    const c = SIM.raiseCheck(R, m.k, p.x, p.y, p.angle || 0, true); assert.ok(c.good.length + c.bad.length > 0 || m.k !== 'field', `${seed}: о месте ничего не сказано`);
    const r = act(R, 'raise', { ...m, x: p.x, y: p.y, ang: p.angle || 0 }); assert.ok(r.ok, `${seed}: ${m.k}: ${r.said || r.why}`); if (r.tone === 0) continue;
    // save/load with a spot chosen and the building not yet begun: the same world
    const R2 = SIM.restore(SIM.serialize(R)); for (let k = 0; k < 20; k++) { SIM.step(R); SIM.step(R2); }
    assert.equal(hash(SIM, R2), hash(SIM, R), `${seed}: save/load with a chosen place changed the world`);
    live(R, sn, R.tick + 360 * YEARS); T.chosen++;
    const V = SIM.heroOrders(R), O = V && V.open.concat(V.closed).find(o => o.k === 'build' && o.t >= t0), g = R._g.get(gid);
    let at = null;
    if (g && m.k === 'field') { const f = g.fields.find(f => Math.hypot(f.x - p.x, f.y - p.y) < 0.2); if (f) at = f; }
    else if (g) at = (g.builds || []).find(b => b.kind === m.k && Math.hypot(b.x - p.x, b.y - p.y) < 0.2) || null;
    const lost = O && O.h.some(h => /место пропало/.test(h.why)); if (at) T.stood++; else if (lost) T.lost++;
    // done, and not where he said: then the journal must have told him that the ground was lost
    if (g && O && O.st === 'done' && !at) assert.ok(lost, `${seed}: ${m.k} готово, а стоит не там, где указано: ${JSON.stringify(O.h.map(h => h.why))}`);
    res.push({ p, at, gone: !g, why: O ? `${O.stWord}: ${O.why}` : 'нет записи', wear: L.map(q => wearNear(R, q)), k: L.indexOf(p) });
  }
  if (new Set(res.filter(r => r.at).map(r => `${r.at.x},${r.at.y}`)).size >= 2) T.differ++;
  // the ground is trodden more around the chosen spot than around the same spot where another was chosen
  for (const r of res) { const o = res.filter(q => q !== r).map(q => q.wear[r.k]); if (!o.length) continue; T.compared++; if (r.wear[r.k] > Math.max(...o)) T.near++; }
  T.lines.push(`  ${seed} ${a.name}: ${m.k}, мест ${L.length}`); for (const r of res) T.lines.push(`      (${r.p.x},${r.p.y}) → ${r.at ? 'стоит там' : r.gone ? 'деревни больше нет' : 'не там'}; ${r.why}; тропы у мест ${r.wear.join('/')}`);
}
// a world without a playing hero: as the previous build
if (OLD) for (const seed of [5000, 12919]) {
  const A = OLD.newWorld(seed, {}), B = SIM.newWorld(seed, {});
  for (let d = 0; d < 360 * 5; d++) { OLD.step(A); SIM.step(B); }
  assert.equal(hash(OLD, A), hash(SIM, B), `${seed}: a world without a hero differs from the previous build`);
  T.same = (T.same || 0) + 1;
}
console.log(T.lines.join('\n'));
console.log(`place: выбирали на карте на ${T.asked} островах ${JSON.stringify(T.kinds)}: мест ${T.chosen}, стоит ровно там ${T.stood}, землю потеряли и сказали ${T.lost}; в разных местах разные стройки на ${T.differ} из ${T.asked}; у выбранного места троп больше в ${T.near} из ${T.compared}`);
if (OLD) console.log(`place: мир без героя побайтно как в прежней сборке — ${T.same} острова × 5 лет`);
assert.ok(T.asked >= 1, 'no spot to choose at all');
assert.ok(T.differ >= Math.ceil(T.asked / 2), 'different places did not give different buildings');
assert.ok(T.stood >= Math.ceil(T.chosen / 2), 'половина построек не встала там, где указано');
console.log('place: ok');
