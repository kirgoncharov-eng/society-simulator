// Stock at each month end. Fork the same island to play an ordinary free adult.
// No orders, added resources or hand-picked prosperous households in the control.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const require = createRequire(import.meta.url), M = require('../dist/sim.cjs');
// Isolated accounting checks use exactly the built engine's internal monthly
// doors, without exposing mutating test hooks to the UI or mixing in a day's
// unrelated meals, harvest, deaths and redistribution.
const temp = mkdtempSync(join(tmpdir(), 'phase-b-'));
const internal = join(temp, 'sim.cjs');
writeFileSync(internal, readFileSync(new URL('../dist/sim.cjs', import.meta.url), 'utf8').replace(
  'return { logisticsView,', 'return { _check: { foodSpoilage, businessCmd, familyFairTrade, familyNeighborSale, familyCargoDeliver, removeAgent, tavernMonth }, logisticsView,'));
const T = require(internal);
rmSync(temp, { recursive: true, force: true });
const F = T._check;
const near = (a,b) => assert.ok(Math.abs(a-b) < 1e-8, `${a} != ${b}`);
const conversion = new Set(), calibration = { months: 0, wood: 0, salt: 0, all: 0, allWood: 0, allSalt: 0 };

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
function checkLogistics(S, g) {
  const before = digest(S), rng = S.rng, v = M.logisticsView(S, g);
  assert.equal(digest(S), before); assert.equal(S.rng, rng);
  const coords = new Set(), add = p => { if (p) coords.add(p.x + ':' + p.y); };
  for (const o of S.groups) {
    add(o.home); add(o.pasture); add(o.workshop); add(o.granary); add(o.site);
    for (const b of o.builds || []) add(b);
    for (const h of o.houses || []) { add(h); add(h.entrance); }
    for (const f of o.fields || []) add(f);
    for (const c of [o.woodCell, o.fuelCell]) if (c != null) add({ x: c % 50 * 20 + 10, y: Math.floor(c / 50) * 20 + 10 });
    for (const b of o.fishingBoats || []) if (b.last) { add(b.last.launch); for (const p of b.last.water) add(p); }
  }
  for (const p of [...S.agents, ...(S.riverFish || []), ...(S.fairs || [])]) add(p);
  for (const f of v.flows) {
    assert.ok(['wood','food','fish','wool','cloth','tools','trade'].includes(f.kind));
    assert.ok(f.active && Number.isInteger(f.workers) && f.workers > 0 && f.note);
    for (const p of [f.from,f.to]) assert.ok(coords.has(p.x + ':' + p.y) && p.label, JSON.stringify(f));
  }
  for (const x of v.shops) {
    const b = g.builds.find(b => b.id === x.bid);
    assert.ok(b && b.x === x.x && b.y === x.y && b.owner.id === x.ownerId && b.kind === x.kind);
    assert.equal(x.isHero, S.hero?.id === b.owner.id);
    const own = M.heroBusiness(S).owned.find(r => r.bid === x.bid);
    if (b.familyWork && own) for (const k of ['processedSeason','earnedSeason','managerName','idleWhy']) assert.equal(x[k], own[k]);
  }
  if (v.bottleneck) assert.ok(coords.has(v.bottleneck.x + ':' + v.bottleneck.y) && v.bottleneck.text);
  return v;
}
function checkConversion(world, gid, bid) {
  const S = T.restore(M.serialize(world)), g = S._g.get(gid), b = g.builds.find(x => x.id === bid), a = S._a.get(b.owner.id);
  if (conversion.has(b.kind)) return;
  const other = S.groups.find(o => o.home && !o.dead && o !== g && o.members.length >= 2);
  if (!other || g.members.length < 4) return;
  const n = g.members.length, tn = other.members.length, isSmoke = b.kind === 'smokehouse', cloth = b.kind === 'loom';
  // Real built shop and real inhabitants, with an explicit controlled winter stock.
  // Same state and same RNG on the branch without a manager/shop.
  S.tick = (Math.floor(S.tick / 360) + 1) * 360 + 15;
  delete S.hero.task; a.wealth = 20; g.thin = 0;
  for (const p of g.members.map(id => S._a.get(id))) {
    p.wealth = 20; p.res = 0; p.drunk = null;
    for (const k of ['car','war','sea','visit','scout','pilgrim','escape','relocation','rite']) delete p[k];
  }
  g.wood = 10; g.wool = 4; g.salt = 0; g.freshFood = isSmoke ? 12 : 0; g.curedFood = 0;
  g.grain = n * 5 + 30; g.treasury = g.grain + g.freshFood; g.cloth = cloth ? n * 0.65 : 0;
  b.inventory = 0;
  const row = T.heroBusiness(S).owned.find(x => x.bid === bid);
  const hand = row?.hands.find(x => x.share);
  if (!hand) return;
  assert.ok(F.businessCmd(S, hand.share.args).ok);
  const manager = S._a.get(hand.id);
  a.visit = { g: other.id, x: other.home.x, y: other.home.y };
  const snapshot = T.serialize(S), control = T.restore(snapshot), cg = control._g.get(gid), cb = cg.builds.find(x => x.id === bid);
  control.hero.shops = [];
  const money = () => a.wealth + manager.wealth + g.treasury;
  const prev = { processed: b.processed, earned: b.earned, paid: b.familyBook.total.paid, money: money(), cloth: g.cloth, wool: g.wool, aw: a.wealth, mw: manager.wealth };
  if (isSmoke || cloth) {
    F.foodSpoilage(control, cg, n); F.foodSpoilage(S, g, n);
    near(cb.processed, prev.processed);
    assert.ok(b.processed > prev.processed);
    const x = b.processed - prev.processed, fee = b.earned - prev.earned;
    near(a.wealth - prev.aw, fee * 0.8); near(manager.wealth - prev.mw, fee * 0.2);
    near(b.familyBook.total.paid - prev.paid, fee * 0.2);
    if (isSmoke) {
      near(g.wood, cg.wood - 0.4); near(g.grain, cg.grain);
      const preserved = x - fee;
      near(g.curedFood, preserved * 0.994);
      near(g.treasury + fee - cg.treasury, preserved * (0.16 - 0.006) + fee * 0.16);
      assert.ok(g.treasury >= g.grain + g.curedFood + g.freshFood - 1e-8);
    } else {
      near(prev.wool - g.wool, x); near(g.cloth - prev.cloth, x * 2);
      near(fee, x / 2); assert.ok(g.cloth >= n * 0.5);
      assert.ok(g.treasury < cg.treasury); assert.ok(g.grain <= g.treasury + 1e-8);
    }
    const v = checkLogistics(S, g);
    assert.ok(v.shops.find(x => x.bid === bid).managerName === manager.name);
    // A fair exchanges from the actual produced pile; the buyer's grain is
    // split between the seller's store, owner and manager. No source of money.
    other.thin = 0; other.grain = tn * 5 + 30; other.treasury = other.grain;
    other.curedFood = 0; other.cloth = 0;
    if (isSmoke) { g.curedFood += n * 0.25; g.treasury += n * 0.25; }
    S.hostility[M.key(g.id, other.id)] = 0;
    const fair = { id: 98765, x: (g.home.x + other.home.x) / 2, y: (g.home.y + other.home.y) / 2, came: [g.id,other.id], last: S.tick, name: 'Торжище' };
    (S.fairs ||= []).push(fair);
    const beforeTrade = T.serialize(S), field = cloth ? 'cloth' : 'curedFood';
    const sumFood = () => g.treasury + other.treasury + a.wealth + manager.wealth;
    const f0 = sumFood(), c0 = g[field] + other[field], bought0 = other[field], inv0 = b.inventory;
    F.familyFairTrade(S, fair, [g, other]);
    assert.ok(b.lastTrade?.amount > 0);
    near(sumFood(), f0); near(g[field] + other[field], c0);
    near(b.inventory, inv0 - (other[field] - bought0));
    assert.ok(checkLogistics(S, g).flows.some(x => x.note === 'Товар продан на торжище'));
    // Visiting neighbour pays out of his own wallet and takes a real cargo
    // home. It is credited exactly once on arrival.
    const C = T.restore(beforeTrade), from = C._g.get(gid), dest = C._g.get(other.id), trader = C._a.get(dest.members.find(id => C._a.get(id).age >= 16));
    trader.wealth = 20; trader.car = { from: dest.id, to: from.id, phase: 'go', x: 'wood', y: 'food' };
    const bb = from.builds.find(x => x.id === bid), owner = C._a.get(a.id), helper = C._a.get(manager.id);
    const total = () => from.treasury + dest.treasury + owner.wealth + helper.wealth + trader.wealth + (trader.car.familyCargo?.kind === 'curedFood' ? trader.car.familyCargo.amount : 0);
    const goods = () => from[field] + dest[field] + (trader.car.familyCargo?.amount || 0);
    const cash0 = total(), goods0 = goods();
    F.familyNeighborSale(C, from, trader);
    assert.ok(trader.car.familyCargo?.amount > 0);
    near(total(), cash0); near(goods(), goods0);
    F.familyCargoDeliver(dest, trader.car); F.familyCargoDeliver(dest, trader.car);
    near(total(), cash0); near(goods(), goods0); assert.ok(!trader.car.familyCargo);
  } else {
    F.tavernMonth(control, cg, cg.members.map(id => control._a.get(id)));
    F.tavernMonth(S, g, g.members.map(id => S._a.get(id)));
    near(cb.processed, prev.processed);
    assert.ok(b.processed > prev.processed && manager.wealth > prev.mw);
    near(g.grain, cg.grain); near(g.treasury, cg.treasury);
  }
  // Choose an actual living villager as the grown child in the controlled family.
  // The same building and its complete ledger must survive a real death and
  // the normal SIM.setHero inheritance path, including serialized state.
  const heir = g.members.map(id => S._a.get(id)).find(p => p !== a && p !== manager && p.age >= 18 && !p.captive && !p.thrall && p.id !== g.leader);
  if (!heir) return;
  heir[a.sex === 'f' ? 'mother' : 'father'] = a.id;
  delete a.visit;
  const book = structuredClone(b.familyBook), title = b.id;
  F.removeAgent(S, a, 'death');
  assert.ok(T.setHero(S, heir.id, 'heir').ok);
  const R = T.restore(T.serialize(S)), B = R._g.get(gid).builds.find(x => x.id === title);
  assert.equal(B.owner.id, heir.id);
  assert.deepEqual(B.familyBook, book);
  const v = T.heroBusiness(R).owned.find(x => x.bid === title);
  assert.ok(v && v.reputation === book.reputation);
  assert.equal(v.processedSeason, Math.round(book.current.processed * 100) / 100);
  // Rollover read does not mutate the book; the previous season is still exact.
  R.tick += 120;
  const next = T.heroBusiness(R).owned.find(x => x.bid === title);
  assert.equal(next.processedSeason, 0);
  assert.equal(next.processedLastSeason, v.processedSeason);
  conversion.add(b.kind);
  console.log('Баланс, управляющий, наследник', b.kind, b.id, heir.id);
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
    for (const x of rows) {
      assert.equal(x.needWood, x.wood); assert.equal(x.haveWood, x.own); assert.equal(x.needGrain, x.price);
      assert.ok(Number.isFinite(x.villageWood + x.haveGrain));
    }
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
  checkLogistics(S, g);
  checkConversion(S, gid, bid);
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
    if (S.tick % 30) continue;
    if (S.tick <= 3600) {
      const alive = S.groups.filter(g => g.home && !g.dead && g.members.length).sort((a,b) => b.members.length - a.members.length || a.id - b.id);
      for (const [i,g] of alive.entries()) {
        const v = M.economyView(S, g);
        calibration.all++; calibration.allWood += v.wood.status === 'short'; calibration.allSalt += v.salt.status === 'short';
        if (i === 0) { calibration.months++; calibration.wood += v.wood.status === 'short'; calibration.salt += v.salt.status === 'short'; }
        if (v.salt.status === 'short') assert.ok(v.food.fresh >= Math.max(0.5, v.pop * 0.12) && v.salt.stock * 6 < v.food.fresh && v.salt.lossIfUnsalted >= Math.max(0.2, v.pop * 0.1));
        assert.ok(Number.isFinite(v.wood.logs) && Number.isFinite(v.wood.fuel));
        if (S.tick % 360 === 0) checkLogistics(S, g);
      }
    }
    if (S.tick < 3600) continue;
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

console.log('Калибровка 6×10 лет:', calibration, 'лес', (calibration.wood/calibration.months*100).toFixed(1)+'%', 'соль', (calibration.salt/calibration.months*100).toFixed(1)+'%');
assert.ok(calibration.months >= 700 && calibration.wood / calibration.months <= 0.35);
assert.ok(calibration.allWood / calibration.all <= 0.35);
assert.equal(conversion.size, 3, 'нет контролируемой проверки всех трёх дел');
