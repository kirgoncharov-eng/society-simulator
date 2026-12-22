// Same people, same calendar, same routes. Count target changes before 3D
// steering, including new days and visits. This is not a rendering FPS test.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import SIM from '../dist/sim.cjs';

const source = readFileSync(new URL('../src/ui/19-daily-rhythm.js', import.meta.url), 'utf8');
function observer() {
  return runInNewContext(source + `
    ({ start(world, plans) {
         S = routineWorld = world; routineTick = S.tick; projection = {};
         dailyRoutes = plans; effectiveMode = 'days'; playing = true;
       },
       position(a, plan, p, now) {
         const stop = dailyStop(a.id, plan, a, now);
         if (stop) { p.x = stop.x; p.y = stop.y; }
         else drawAgentPosition(a, plan, p);
         return stop;
       },
       inspect(a, plan, mode, run) {
         effectiveMode = mode; playing = run; dayWatch = mode === 'scene';
         return dailyStop(a.id, plan, a);
       },
       ms: MODE_DAY_MS.days
    })`, { SIM, $: () => ({}), S: null, playing: false, reduce: false });
}
const view = observer(), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
assert.equal(Math.round(view.ms * 360), 150000);
const o = { x: 11, y: 10 }, dest = { x: 21, y: 10 };
const route = { points: [o, dest], distances: [0, 10], length: 10 };
const sample = { kind: 'farm', home: 1, origin: o, destination: dest, route,
  depart: 400, arrive: 410, leave: 980, finish: 990, distance: 10 };
assert.ok(SIM.villageMoment(sample, 4, 1, 409).pending);
assert.equal(SIM.villageMoment(sample, 4, 1, 410).x, dest.x);
for (const extra of [{ kind: 'war' }, { kind: 'rite' }, { kind: 'caravan' }, { kind: 'escape' },
  { kind: 'relocation' }, { sea: {} }, { workSegments: [] }, { leave: null }, { kind: 'riverFish' },
  { visits: [{ kind: 'thing', at: 500, back: 610 }] }])
  assert.equal(SIM.villageMoment({ ...sample, ...extra }, 4, 1, 550), null);
const seen = { kind: 'bench', go: 615, at: 620, back: 700, end: 705, place: dest };
const home = { ...sample, route: null, kind: 'home', visits: [seen] };
assert.equal(SIM.villageMoment(home, 1, 0, 619).x, o.x);
assert.equal(SIM.villageMoment(home, 1, 0, 622).pose, 'sit');
const actor = { id: 1, ...o };
view.start({ tick: 1, minute: 720, weather: { kind: 'rain' } }, new Map());
assert.equal(view.inspect(actor, { ...home, visits: [] }, 'days', true).pose, 'inside');
assert.equal(view.inspect(actor, sample, 'days', false), null);
assert.equal(view.inspect(actor, sample, 'scene', true), null);

// The committed position of a returning crew member is the landing;
// replaying this on the following morning creates a spurious second trip.
const ashore = observer();
ashore.start({ tick: 7, minute: 150 }, new Map());
assert.equal(ashore.position({ ...actor, x: 490 }, { ...sample, kind: 'fish' }, {}).x, o.x);
const fade = observer();
fade.start({ tick: 7, minute: 800 }, new Map());
const far = { ...sample, destination: { x: 101, y: 10 }, distance: 90,
  route: { points: [o, { x: 101, y: 10 }], distances: [0, 90], length: 90 } };
fade.position(actor, sample, {}, 100);
assert.equal(fade.position(actor, far, {}, 150).x, dest.x);
assert.equal(fade.position(actor, far, {}, 270).alpha, 0);
assert.equal(fade.position(actor, far, {}, 450).alpha, 1);
assert.equal(fade.inspect(actor, far, 'days', false), null);

const long = process.argv.includes('--compare');
for (const seed of long ? [84190, 5000, 12919] : [5000]) {
  let S = SIM.newWorld(seed, {});
  while (S.tick < 360 * 5 + 110) SIM.step(S);
  const obs = observer(), last = new Map();
  let exact = 0, calm = 0, allExact = 0, allCalm = 0, trips = 0, starts = 0, ends = 0;
  for (let n = 0; n < (long ? 30 : 4); n++) {
    const saved = SIM.serialize(S), plain = SIM.restore(saved);
    SIM.step(plain);
    const { end, plans } = SIM.prepareDay(S);
    assert.equal(SIM.serialize(end), SIM.serialize(plain));
    assert.equal(SIM.serialize(S), saved);
    if (!n) assert.deepEqual(SIM.prepareDay(SIM.restore(saved)).plans, plans);
    obs.start(S, plans);
    const local = new Set(), out = [], back = [];
    for (const [id, p] of plans) {
      if (!p.localShift || p.kid || !p.route || p.leave == null || p.blocked || p.kind === 'rite') continue;
      assert.ok(p.depart < p.arrive && p.arrive <= p.leave && p.leave < p.finish);
      assert.equal(p.arrive - p.depart + p.finish - p.leave, p.commuteMinutes);
      out.push(p.depart); back.push(p.finish); local.add(id); trips++;
    }
    if (out.length) {
      starts = Math.max(starts, Math.max(...out) - Math.min(...out));
      ends = Math.max(ends, Math.max(...back) - Math.min(...back));
    }
    for (let m = 0; m < 1440; m += 24) {
      S.minute = m;
      for (const a of S.agents) {
        const p = plans.get(a.id);
        if (!p) continue;
        const before = {}, after = {};
        SIM.routinePosition(p, m, before);
        const stop = obs.position(a, p, after);
        assert.ok(Number.isFinite(after.x + after.y));
        if (stop?.tick === S.tick) {
          assert.ok(stop.minute <= m);
          const check = {};
          SIM.routinePosition(p, stop.minute, check);
          assert.equal(dist(check, after), 0);
        }
        const prev = last.get(a.id);
        if (prev) {
          const d = dist(before, prev.before), e = dist(after, prev.after);
          allExact += d; allCalm += e;
          if (local.has(a.id)) { exact += d; calm += e; }
        }
        last.set(a.id, { before, after });
      }
    }
    S.minute = 0;
    assert.equal(SIM.serialize(S), saved);
    S = end;
  }
  const ratio = (a, b) => (100 * (1 - a / b)).toFixed(1);
  console.log(seed, { trips, starts, ends, localReduction: ratio(calm, exact), allReduction: ratio(allCalm, allExact) });
  assert.ok(trips >= 10 && starts > 35 && ends > 25);
  assert.ok(calm < 0.4 * exact);
}
