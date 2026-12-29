// Two real establishments. No injected grain, new buildings or synthetic titles in the purchase test.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const M = createRequire(import.meta.url)('../dist/sim.cjs');
const copy = s => M.restore(M.serialize(s));
const step = (s, n = 1) => { for (let i = 0; i < n; i++) M.step(s); };
const near = (actual, expected, eps = 1e-8) => assert.ok(Math.abs(actual - expected) < eps, actual + ' vs ' + expected);
const own = s => M.heroBusiness(s).owned[0];
const balance = (s, id) => s._a.get(id).wealth;
function queue(s, cmd, id = 'do' + s.tick) {
  assert.ok(cmd);
  assert.ok(M.queueDayIntent(s, { ...cmd, id, day: s.tick, revision: 1 }));
  return id;
}
function send(s, cmd, ok = true) {
  const key = queue(s, cmd);
  step(s);
  const r = M.dayIntentView(s, key).result;
  assert.equal(r.ok, ok, JSON.stringify([cmd, r]));
  if (!ok) assert.match(r.why, /[а-я]/);
}
function natural(seed, day, gid, kind) {
  const s = M.newWorld(seed, {});
  step(s, day);
  const before = M.serialize(s);
  assert.deepEqual(M.heroBusiness(s), { owned: [], offers: [] });
  assert.ok(!s.hero && before === M.serialize(s));
  const g = s._g.get(gid), b = g.builds.find(x => x.kind === kind && x.owner.type === 'family' && x.state !== 'ruin' && !x.closed);
  const adults = g.members.map(id => s._a.get(id)).filter(p => p.id !== b.owner.id && p.id !== g.leader && p.age >= 18 && !p.captive && !p.thrall);
  const a = adults.sort((l, r) => r.wealth - l.wealth)[0];
  M.setHero(s, a.id);
  send(s, { kind: 'decide', args: { on: true } });
  const saved = M.serialize(s), offer = M.heroBusiness(s).offers.find(o => o.bid === b.id);
  assert.ok(offer.cmd && offer.rival && offer.rivalPrice > 0);
  assert.deepEqual(M.heroChances(s).find(x => x.k === 'business').cmd, offer.cmd);
  assert.ok(saved === M.serialize(s));
  const by = a.id, seller = b.owner.id, price = offer.price;
  // Vary only the drama stream. The economic transfer, the title and the
  // one-year restriction have to agree on both outcomes.
  const draw = copy(s), outcomes = new Set(), key = 'shop:match:' + b.id;
  assert.ok(offer.contest && offer.contest.price < price);
  for (let n = 0; n < 24 && outcomes.size < 2; n++) {
    const t = copy(draw), idle = copy(draw);
    const id = queue(t, offer.contest.cmd);
    step(t); step(idle);
    const r = M.dayIntentView(t, id).result;
    assert.ok(r.ok);
    outcomes.add(r.won);
    const winner = r.won ? by : offer.rival, loser = r.won ? offer.rival : by;
    near(balance(t, winner), balance(idle, winner) - offer.contest.price);
    near(balance(t, seller), balance(idle, seller) + offer.contest.price);
    near(balance(t, loser), balance(idle, loser));
    assert.equal(t.rng, idle.rng);
    assert.equal(t._g.get(gid).builds.find(x => x.id === b.id).owner.id, winner);
    if (r.won) {
      assert.equal(own(t).pledged, t.tick + 360);
      assert.equal(own(t).sell, null); assert.equal(own(t).exit, null);
    } else assert.ok(!M.heroBusiness(t).offers.some(x => x.bid === b.id));
    send(t, offer.cmd, false);
    M.dramaRoll(draw, key);
  }
  assert.equal(outcomes.size, 2);
  // A stale price, a late withdrawal, a public mill or a ruined shop cannot be bought.
  for (const reason of ['price', 'money', 'owner', 'public', 'ruin', 'hostile']) {
    const t = copy(s), v = t._g.get(gid).builds.find(x => x.id === b.id);
    const cmd = structuredClone(offer.cmd);
    if (reason === 'price') cmd.args.price = 1;
    if (reason === 'money') t._a.get(by).wealth = 0;
    if (reason === 'owner') v.owner.id = offer.rival;
    if (reason === 'public') v.owner.type = 'community';
    if (reason === 'ruin') v.state = 'ruin';
    if (reason === 'hostile') t._a.get(seller).trust[by] = -1;
    send(t, cmd, false);
    assert.notEqual(v.owner.id, by);
  }
  const control = copy(s);
  step(control);
  const first = queue(s, offer.cmd, 'a'), second = queue(s, offer.cmd, 'b');
  const restored = copy(s);
  step(s); step(restored);
  assert.ok(M.serialize(s) === M.serialize(restored), 'save between offer and acceptance');
  assert.equal(M.dayIntentView(s, first).result.ok, true);
  assert.equal(M.dayIntentView(s, second).result.ok, false);
  assert.equal(b.owner.id, by);
  near(balance(s, by), balance(control, by) - price);
  near(balance(s, seller), balance(control, seller) + price);
  assert.equal(own(s).balance, -price);
  assert.equal(s.rng, control.rng);
  const sale = own(s).sell;
  assert.ok(sale && sale.price < price);
  const sold = copy(s), keep = copy(s);
  send(sold, sale.cmd); step(keep);
  near(balance(sold, by), balance(keep, by) + sale.price);
  near(balance(sold, sale.id), balance(keep, sale.id) - sale.price);
  assert.equal(sold._g.get(gid).builds.find(x => x.id === b.id).owner.id, sale.id);
  assert.ok(!own(sold));
  console.log(kind, seed, 'покупка', price, 'продажа', sale.price, 'у другого покупателя', offer.rivalPrice);
  return s;
}

// island, day and village of a mill and of an inn that a villager can buy; when the model moves, take others (MILL="seed,day,village" INN="…" YEAR="…" try them)
const spot = (env, d) => (process.env[env] || d).split(',').map(Number);
const mill = natural(...spot('MILL', '5000,4981,63'), 'mill');
const inn = natural(...spot('INN', '1234,4171,47'), 'tavern');
for (const s of [mill, inn]) {
  const hired = copy(s), h = own(hired).hands[0], by = s.hero.id;
  const control = copy(s); step(control);
  send(hired, h.wage);
  near(balance(hired, h.id), balance(control, h.id) + 0.25);
  near(balance(hired, by), balance(control, by) - 0.25);
  assert.ok(M.daylifeBusy(hired, h.id));
  const duty = { kind: 'daylife', args: { by, duty: 'yard', who: h.id } };
  send(hired, duty, false);
  const other = copy(s); send(other, duty);
  assert.ok(!own(other).hands.some(x => x.id === h.id));
  send(other, h.share, false);
  const old = own(hired).expand;
  assert.ok(old);
  const released = copy(hired); send(released, own(released).release);
  assert.ok(!M.daylifeBusy(released, h.id));
  send(released, old, false);
  const unbuilt = copy(hired); step(unbuilt);
  send(hired, old);
  near(balance(hired, by), balance(unbuilt, by) - 4);
  near(balance(hired, h.id), balance(unbuilt, h.id) + 4);
  send(hired, old, false);
  assert.ok(own(hired).expanded && !own(hired).expand);
  const t = copy(hired), title = own(t);
  send(t, title.exit.cmd);
  const closed = t._g.get(title.where.g).builds.find(x => x.id === title.bid);
  assert.ok(!own(t) && !M.daylifeBusy(t, h.id));
  if (title.kind === 'mill') assert.equal(closed.owner.type, 'community');
  else assert.ok(closed.closed);
  const death = copy(hired), manager = death._a.get(h.id);
  manager.health = -1; manager.age = 99;
  step(death, 3);
  assert.ok(!death._a.has(h.id) && !M.daylifeBusy(death, h.id));
  assert.ok(M.heroDaylife(death).current.some(l => l.who === h.id && l.text.includes('умер')));
  const gone = copy(hired);
  gone._a.get(h.id).thrall = 1;
  step(gone);
  assert.ok(!M.daylifeBusy(gone, h.id) && !own(gone).manager);
  const when = hired.hero.shops[0].since;
  step(hired, when + 29 - hired.tick);
  assert.equal(own(hired).manager.id, h.id);
  hired._a.get(by).wealth = 0;
  step(hired);
  assert.ok(!M.daylifeBusy(hired, h.id), 'no wage, no post');
  const v = M.heroBusiness(s), before = M.serialize(s);
  v.owned[0].hands[0].name = 'x'; v.owned[0].where.x = -1; v.owned[0].current.net = 1;
  assert.ok(before === M.serialize(s));
}
{
  const s = copy(inn), h = own(s).hands.sort((a, b) => b.skill - a.skill)[0];
  send(s, h.share);
  send(s, own(s).expand);
  step(s, 5);
  const t = copy(s);
  step(s, 92); step(t, 92);
  assert.ok(M.serialize(s) === M.serialize(t), 'save in mid-season');
  const report = M.heroDaylife(s).season.lines.find(x => x.profit != null);
  assert.ok(report.receipts > 0 && report.extra > 0 && report.customers > 0);
  near(report.paid, (report.receipts + report.extra) / 5, 0.012);
  near(report.net, report.profit - report.cost, 0.012);
  near(own(s).balance, report.net + (own(s).current?.net || 0), 0.012);
  console.log(report.text);
}
// The toll needs grain and a real settlement day. Check a whole crop year,
// including at least one quiet season, and compare the exact share with the book.
{
  const s = natural(...spot('YEAR', '5000,5130,63'), 'mill'), h = own(s).hands.sort((a, b) => b.skill - a.skill)[0];
  send(s, h.share);
  const initial = own(s).balance;
  let profit = 0, seasons = 0, quiet = 0, previous;
  for (let i = 0; i < 360; i++) {
    step(s);
    const season = M.heroDaylife(s).season;
    if (!season || previous === season.key) continue;
    previous = season.key;
    const r = season.lines.find(l => l.profit != null);
    assert.ok(r);
    near(r.paid, (r.receipts + r.extra) / 5, 0.012);
    profit += r.profit;
    seasons++;
    if (r.receipts === 0) quiet++;
  }
  assert.ok(quiet > 0 && profit > 0 && seasons >= 3);
  near(own(s).balance, initial + profit + (own(s).current?.profit || 0), 0.04);
}
console.log('business-check: ok');

// Optional comparison. Start each strategy just after the same purchase.
// Quote cumulative balance, including capital, at the same date three years later.
if (process.argv.includes('--compare')) {
  for (const start of [mill, inn]) for (const how of ['self', 'wage', 'share', 'expand']) {
    const s = copy(start), shop = own(s), begin = s.tick, end = begin + 1080;
    const hand = shop.hands.sort((a, b) => b.skill - a.skill || a.id - b.id)[0];
    if (how !== 'self') send(s, how === 'wage' ? hand.wage : hand.share);
    if (how === 'expand') send(s, own(s).expand);
    let day = null, lost = 0, last = null, stop = null;
    while (s.tick < end) {
      M.step(s);
      const item = M.heroBusiness(s).owned.find(x => x.bid === shop.bid);
      if (!item) { stop = s.tick - begin; break; }
      if (item.balance >= 0 && day == null) day = s.tick - begin;
      const season = s.hero.daylife.season;
      if (season && season.key !== last) {
        last = season.key;
        for (const line of season.lines) if (line.k === 'business' && line.bid === shop.bid && line.profit != null)
          lost += line.taken;
      }
    }
    const current = own(s);
    if (current) lost += current.current?.taken || 0;
    console.log(JSON.stringify({ seed: s.seed, kind: shop.kind, how, paidBack: day, stopped: stop,
      balance: current?.balance ?? null, taken: Math.round(lost * 100) / 100 }));
  }
}
