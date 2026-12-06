// Ж3: the errands, meals, visits and children of a watched day. They are drawn only for the watched day and must not
// change the world: the day after prepareDay is the same as the day after a plain step, day after day.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const DAY = SIM.DAY_MINUTES;
const seed = Number(process.argv[2] || 5000), year = Number(process.argv[3] || 25), days = Number(process.argv[4] || 12);

let S = SIM.newWorld(seed, {});
while (S.tick < year * 360 + 200) SIM.step(S);
// water errands need a working well within a day's errand of a house; on an island that has none yet, wait a year more
const wellNear = () => S.groups.some(g => g.home && !g.dead && g.builds.some(b => b.kind === 'well' && b.state !== 'ruin' && !b.dry && !b.closed &&
  g.houses.some(h => !h.ruined && Math.hypot(h.x - b.x, h.y - b.y) < 90)));
let wait = 0;
for (; !wellNear() && wait < 40; wait++) for (let d = 0; d < 360; d++) SIM.step(S);
const seen = {}, doing = {}, pos = {};
let visits = 0, kidPlans = 0, worst = 0;
for (let d = 0; d < days; d++) {
  const opening = SIM.serialize(S), plain = SIM.restore(opening);
  SIM.step(plain);
  const t0 = performance.now(), { end, plans } = SIM.prepareDay(S);
  worst = Math.max(worst, performance.now() - t0);
  assert.equal(SIM.serialize(S), opening, 'prepareDay changed the opening world');
  assert.equal(SIM.serialize(end), SIM.serialize(plain), `day ${end.tick}: the watched day differs from a plain step`);
  const keys = new Set(SIM.kidPlanKeys(end));
  for (const [id, plan] of plans) {
    if (typeof id === 'string') { assert.ok(keys.has(id), `unknown child plan ${id}`); kidPlans++; }
    const V = plan.visits || [];
    for (let i = 0; i < V.length; i++) {
      const v = V[i];
      visits++; seen[v.kind] = (seen[v.kind] || 0) + 1;
      assert.ok(SIM.LIFE_WORD[v.kind], `no word for ${v.kind}`);
      assert.ok(v.go >= 0 && v.go <= v.at && v.at <= v.back && v.back <= v.end && v.end < DAY, `bad times ${JSON.stringify(v)}`);
      if (i) assert.ok(V[i - 1].end <= v.go, 'errands overlap');
      if (v.route) {
        const last = v.route.points.at(-1);
        assert.ok(Math.hypot(last.x - v.place.x, last.y - v.place.y) < 0.01, 'the route does not end at the place');
      }
    }
    for (let m = 0; m < DAY; m += 10) {
      SIM.routinePosition(plan, m, pos);
      const what = SIM.routineDoing(plan, m);
      assert.ok(SIM.LIFE_WORD[what], `no word for doing ${what}`);
      doing[what] = (doing[what] || 0) + 1;
      if (V.some(v => m > v.go && m < v.end)) {
        const c = Math.floor(pos.y / 20) * 50 + Math.floor(pos.x / 20);
        assert.ok(end.ter[c] !== 'w' || end.bridge?.[c], `an errand walks through water at ${Math.round(pos.x)},${Math.round(pos.y)}`);
      }
    }
  }
  S = end; // the page goes on from the watched day's end, as the world runner does
}
for (const k of ['water', 'play', 'bench', 'meal']) assert.ok(seen[k], `no ${k} in ${days} days`);
console.log(`day life ok: seed ${seed}, ${days} days from year ${year + wait}; errands ${visits} ${JSON.stringify(seen)}; children's plans ${kidPlans}; slowest prepareDay ${worst.toFixed(0)} ms`);
console.log(`what people do (every 10 minutes): ${JSON.stringify(doing)}`);
