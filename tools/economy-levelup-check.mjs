// Stock at each month end. Fork the same island to play an ordinary free adult.
// No orders, added resources or hand-picked prosperous households in the control.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
const M = createRequire(import.meta.url)('../dist/sim.cjs');
const seeds = [5000, 12919, 20838, 1915035629, 1225799565, 3122098854];
const digest = S => createHash('sha256').update(M.serialize(S)).digest('hex');
const median = arr => {
  const a = [...arr].sort((x, y) => x - y), i = a.length >> 1;
  return (a[i] + a[(a.length - 1) >> 1]) / 2;
};
const months = [], last = [], personal = [], kinds = new Set();
let lean = 0;
function queue(S, cmd, id) {
  assert.ok(M.queueDayIntent(S, { ...cmd, id, revision: 1, day: S.tick }));
}
function business(world, seed, index) {
  let S = M.restore(M.serialize(world));
  const target = ['tavern','smokehouse','loom'][index % 3];
  const ready = m => {
    const g = S._g.get(m.group);
    if (!g?.home || g.wood < 9) return false;
    if (target === 'loom') return g.wool >= 0.5 && g.grain >= 1 && m.wealth >= 8;
    if (target === 'tavern') return g.grain >= 1 && m.wealth >= 9;
    return g.freshFood > 1 && m.wealth >= 5;
  };
  const adults = S.agents.filter(m => m.age >= 18 && !m.thrall && !m.captive && !m.bond && S._g.get(m.group)?.home && S._g.get(m.group).leader !== m.id);
  const a = adults.find(ready) || adults.find(m => m.wealth >= 5 && S._g.get(m.group).freshFood > 0.5) || adults[0];
  assert.ok(a);
  M.setHero(S, a.id);
  queue(S, { kind: 'decide', args: { on: true } }, 'decide');
  M.step(S);
  let row;
  for (; S.tick < 1000 && a.group && S._g.get(a.group)?.leader !== a.id; M.step(S)) {
    if (S.tick % 15) continue;
    const old = digest(S), rows = M.businessCanFound(S);
    assert.equal(rows.length, 3);
    assert.equal(old, digest(S));
    const g = S._g.get(a.group);
    const can = rows.filter(x => !x.no && x.cmd && (x.kind === 'smokehouse' ? g.freshFood > 0.2 && g.wood > x.buy + 2 :
      x.kind === 'loom' ? g.wool >= 0.5 && g.grain >= 1 : g.grain >= 1));
    row = can.find(x => x.kind === target) || can[0];
    if (row) break;
  }
  assert.ok(row, seed + ' нет своего дела');
  const { cmd, kind } = row, id = a.id, gid = a.group, start = S.tick;
  assert.ok(M.raiseCheck(S, kind, cmd.args.x, cmd.args.y, cmd.args.ang, 'business').ok);
  queue(S, { kind: 'business', args: { ...cmd.args, x: -1 } }, 'aBad');
  queue(S, cmd, 'found'); queue(S, cmd, 'zAgain');
  M.step(S);
  const result = name => M.dayIntentView(S, name).result;
  assert.ok(result('aBad').why && result('zAgain').why);
  assert.ok(result('found').ok, JSON.stringify(result('found')));
  const bid = result('found').bid;
  const read = () => M.heroBusiness(S).owned.find(x => x.bid === bid);
  assert.equal(read().current.cost, row.price);
  assert.equal(read().state, 'building');
  S = M.restore(M.serialize(S));
  const g = S._g.get(gid), b = g.builds.find(x => x.id === bid);
  assert.deepEqual(b.owner, { type: 'family', id });
  assert.deepEqual([b.x,b.y,b.angle], [cmd.args.x,cmd.args.y,cmd.args.ang]);
  let paid, report;
  while (S.tick < 1080 && read()) {
    M.step(S);
    if (!paid && b.earned > 0) {
      assert.ok(b.processed > 0 && b.built > start && read()?.current.receipts > 0);
      const v = M.economyView(S, g);
      const seen = v.businesses.find(x => x.bid === bid);
      assert.equal(seen.processed, b.processed);
      assert.equal(seen.earned, b.earned);
      if (kind === 'loom') {
        assert.ok(v.cloth.stock > 0);
        assert.equal(b.made, b.processed * 2);
        assert.equal(b.earned, b.processed / 2);
      } else if (kind === 'smokehouse') {
        assert.ok(v.salt.smoked > 0);
        assert.ok(Math.abs(b.kept + b.earned - b.processed) < 1e-8);
      } else assert.ok(b.earned >= b.processed * 8 / 7 - 1e-8);
      paid = S.tick;
    }
    report = M.heroDaylife(S).season?.lines.find(l => l.bid === bid && l.receipts > 0);
    if (paid && report) break;
  }
  console.log(seed, kind, { start, paid, processed: b.processed, earned: b.earned, report: report?.receipts });
  assert.ok(paid && report, 'нет выручки ' + seed);
  kinds.add(kind);
}
for (const [i, seed] of seeds.entries()) {
  const S = M.newWorld(seed, {}), sample = [], at15 = [];
  let short = false;
  while (S.tick < 5400) {
    M.step(S);
    if (S.tick === 630) {
      business(S, seed, i);
      if (i === 0) {
        const T = M.restore(M.serialize(S)), g = T.groups.find(x => x.home), { x, y } = g.home;
        const sx = x + 2;
        T.springs = [{ x: sx, y }];
        assert.equal(M.waterDist(T, g, sx, y), 0);
        T.springs[0].dry = true;
        assert.ok(M.waterDist(T, g, sx, y) > 0);
        T.springs[0].dry = false;
        T.springs[0].allow = [];
        assert.ok(M.waterDist(T, g, sx, y) > 0);
      }
    }
    if (S.tick % 30 || S.tick < 3600) continue;
    const hash = S.tick === 5400 && digest(S);
    for (const g of S.groups) {
      if (!g.home || g.dead || !g.members.length) continue;
      const v = M.economyView(S, g);
      for (const k of ['food','cloth','wood','tools','salt']) {
        assert.ok(Number.isFinite(v[k].stock + v[k].delta + v[k].perCap));
        assert.ok(v[k].word && v[k].why && !v[k].why.includes('%'));
      }
      if (v.food.months < 1 || (M.seasonOf(S.tick, S.climate) === 0 && ((g.heat < 0.5 && g.hearths) || v.cloth.status === 'short'))) short = true;
      sample.push(v.food.months);
      if (S.tick === 5400) at15.push(v.food.months);
      for (const id of g.members) if (id !== g.leader) personal.push(S._a.get(id).wealth);
    }
    if (hash) assert.equal(digest(S), hash);
  }
  months.push(...sample); last.push(...at15);
  if (short) lean++;
  console.log(seed, 'месяцев, годы 10–15 / конец 15-го', median(sample).toFixed(2), median(at15).toFixed(2));
}
console.log('Все деревни', median(months), median(last), 'двор', median(personal), 'нехватка', lean, 'дела', ...kinds);
assert.ok(median(months) >= 3 && median(months) <= 9 && median(last) >= 3 && median(last) <= 10);
assert.ok(median(personal) < 40 && lean >= 3);
assert.equal(kinds.size, 3);
