// Stock at each month end. Fork the same island to play an ordinary free adult.
// No orders, added resources or hand-picked prosperous households in the control.
import assert from 'node:assert/strict';
import { mapOrder } from './by-map.mjs';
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
  'return { logisticsView,', 'return { _check: { foodSpoilage, businessCmd, familyFairTrade, familyNeighborSale, familyCargoDeliver, familyCancelSupply, nearestForest, forestAvailable, cellCenter, cellAt, usable, removeAgent, tavernMonth, familySupplyDay, leave, dissolve, dist, reach }, logisticsView,'));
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
  // Q4: explicit raw purchase, a forged quote, recurring delivery, and pure views.
  if (isSmoke || cloth) {
    const Q = T.restore(snapshot), qg = Q._g.get(gid), qb = qg.builds.find(x => x.id === bid),
      qa = Q._a.get(a.id), qm = Q._a.get(manager.id);
    delete qa.visit;
    const field = isSmoke ? 'freshFood' : 'wool', product = isSmoke ? 'curedFood' : 'cloth';
    const command = op => T.heroBusiness(Q).owned.find(x => x.bid === bid).actions.find(x => x.cmd.args.op === op)?.cmd.args;
    const cash = () => qg.grain + qa.wealth + qm.wealth;
    const raw = qg[field], goods = qg[product], beforeCash = cash(), wood = qg.wood;
    const purchase = command('procure'); assert.ok(purchase);
    assert.equal(F.businessCmd(Q, {...purchase, amount: purchase.amount+1}).ok, false);
    assert.ok(F.businessCmd(Q,purchase).ok);
    near(qg[field], raw-purchase.amount); near(qg[product],goods+purchase.amount*(isSmoke?1:2));
    near(cash(),beforeCash); near(qg.wood,wood-(isSmoke?purchase.amount*0.1:0));
    assert.ok(!F.businessCmd(Q,purchase).ok);
    const supplier = qg.members.map(id=>Q._a.get(id)).find(m=>m!==qa&&m!==qm&&m.age>=18&&!m.bond&&!m.thrall&&!m.captive&&m.id!==qg.leader);
    assert.ok(supplier); supplier.job=cloth?'herd':'fish'; supplier.trust[qa.id]=0.5;
    const deal = T.heroBusiness(Q).owned.find(x=>x.bid===bid).actions.find(x=>x.cmd.args.op==='supply'&&x.cmd.args.who===supplier.id);
    assert.ok(deal, 'нет договора с доступным поставщиком '+b.kind);
    {
      assert.ok(F.businessCmd(Q,deal.cmd.args).ok);
      Q.tick+=7; const raw0=qg[field], cash0=cash()+supplier.wealth, p0=qb.processed;
      F.familySupplyDay(Q,qa,qg,qb);
      assert.ok(qb.processed>p0); assert.ok(qg[field]<raw0);
      near(cash()+supplier.wealth,cash0);
      const after=T.serialize(Q); F.familySupplyDay(Q,qa,qg,qb); assert.equal(T.serialize(Q),after);
      checkLogistics(Q,qg); assert.ok(qb.familyBook.total.purchased>0 && qb.lastSupply.who===supplier.id);
      if (isSmoke) {
        // No local catch: actual journey, real stock at the far end, then real cargo home.
        const dest=Q._g.get(other.id);
        qg.treasury-=qg.freshFood; qg.freshFood=0;
        dest.thin=0; dest.grain=dest.members.length*5+30; dest.freshFood=8; dest.curedFood=0; dest.treasury=dest.grain+8;
        // This fixture starts at the destination of an already approved trip.
        // Coordinates model arrival; the integration replay below uses only real steps.
        supplier.visit={g:dest.id,x:dest.home.x,y:dest.home.y,t0:Q.tick,why:'familySupply'};
        supplier.x=dest.home.x; supplier.y=dest.home.y; qb.supply.trip={to:dest.id,t:Q.tick,back:false,amount:0};
        const total=()=>qg.treasury+dest.treasury+qa.wealth+qm.wealth+supplier.wealth+(qb.supply.trip?.amount||0);
        const all=total(), old=dest.freshFood;
        F.familySupplyDay(Q,qa,qg,qb);
        assert.ok(qb.supply.trip.amount>0); near(old-dest.freshFood,qb.supply.trip.amount); near(total(),all);
        supplier.x=qg.home.x;supplier.y=qg.home.y;
        const p=qb.processed;F.familySupplyDay(Q,qa,qg,qb);
        assert.ok(qb.processed>p); near(total(),all); assert.ok(!qb.supply.trip);
        const closed=T.serialize(Q);F.familySupplyDay(Q,qa,qg,qb);assert.equal(T.serialize(Q),closed);
        checkLogistics(Q,qg);

        // A direct purchase uses the firewood pile rather than inventing
        // timber when the logs are gone. The actual wallet/store transfer is
        // conserved, and a stale offer cannot be replayed.
        const V=T.restore(T.serialize(Q)), vg=V._g.get(gid), vb=vg.builds.find(x=>x.id===bid), va=V._a.get(qa.id);
        vg.wood=0;vg.fuel=0;vb.fuelStock=0;va.wealth=20;
        const fuelOffer=()=>T.heroBusiness(V).owned.find(x=>x.bid===bid).actions.find(x=>x.cmd.args.op==='buyFuel')?.cmd.args;
        assert.ok(!fuelOffer());vg.fuel=100;
        const fuelBuy=fuelOffer();assert.ok(fuelBuy&&fuelBuy.price===fuelBuy.amount*0.5);
        const moneyV=vg.treasury+va.wealth, stockV=vg.fuel, pV=vb.processed;
        assert.ok(F.businessCmd(V,fuelBuy).ok);near(vg.fuel+vb.fuelStock,stockV);near(vb.fuelStock,fuelBuy.amount);
        near(vg.treasury+va.wealth,moneyV);near(vb.processed,pV);near(vg.wood,0);
        assert.ok(!F.businessCmd(V,fuelBuy).ok);checkLogistics(V,vg);

        // Fuel shortage: actual neighbour's wood is only debited at arrival,
        // transported separately from food, paid for once at return. The
        // supplier may have been reassigned to a field in the meantime.
        const W=T.restore(T.serialize(Q)), wg=W._g.get(gid), wb=wg.builds.find(x=>x.id===bid),
          wa=W._a.get(qa.id), wm=W._a.get(supplier.id), wd=W._g.get(other.id);
        delete wm.visit; wm.job='farm'; wm.load=0; wm.energy=1; wm.x=wg.home.x;wm.y=wg.home.y;
        wg.wood=0;wg.fuel=0;wb.fuelStock=0;wa.wealth=20;wd.wood=8;wd.fuel=0;
        wg.freshFood=0;W.hostility[M.key(wg.id,wd.id)]=0;
        wb.supply.next=W.tick;wb.supply.until=W.tick+90;
        // Controlled destination; a different reachable neighbour may also
        // exist, so use the approved visit state for the accounting check.
        const amount=()=>wd.wood+(wb.fuelStock||0)+(wb.supply?.trip?.amount||0);
        const money=()=>wd.treasury+wg.treasury+wa.wealth+wm.wealth+(wb.cash||0)+(wb.supply?.trip?.pay||0);
        const cashStart=money(), fuelStart=amount(), produced=wb.processed, wageStart=wm.wealth;
        wb.supply.kind='wood';wb.supply.trip={kind:'wood',to:wd.id,t:W.tick,back:false,amount:0};
        wm.visit={g:wd.id,x:wd.home.x,y:wd.home.y,t0:W.tick,why:'familySupply'};
        F.familySupplyDay(W,wa,wg,wb);near(wd.wood,8);near(wm.wealth,wageStart);near(money(),cashStart);
        wm.x=wd.home.x;wm.y=wd.home.y;F.familySupplyDay(W,wa,wg,wb);
        const cargo=wb.supply.trip;assert.ok(cargo.amount>0&&cargo.pay>0);near(amount(),fuelStart);near(money(),cashStart);
        assert.ok(wd.wood>=2);near(wm.wealth,wageStart);near(wb.processed,produced);near(wb.fuelStock,0);
        const R=T.restore(T.serialize(W)), rg=R._g.get(gid), rb=rg.builds.find(x=>x.id===bid),
          ra=R._a.get(wa.id), rm=R._a.get(wm.id), rd=R._g.get(wd.id);
        assert.deepEqual(rb.supply.trip,cargo);
        // Loss must release held pay into the business cash; no delivery.
        const L=T.restore(T.serialize(R)), lg=L._g.get(gid), lb=lg.builds.find(x=>x.id===bid);
        const lost=lb.familyBook.total.lostCargo||0, purse=lb.cash||0;F.familyCancelSupply(L,lb);
        near(lb.cash,purse+cargo.pay);near(lb.familyBook.total.lostCargo,lost+cargo.amount);assert.equal(lb.fuelStock,0);
        rm.x=rg.home.x;rm.y=rg.home.y;F.familySupplyDay(R,ra,rg,rb);
        near(rb.fuelStock,cargo.amount);near(rm.wealth,wageStart+cargo.pay);near(rb.processed,produced);
        near(rd.wood+rb.fuelStock,fuelStart);near(rd.treasury+rg.treasury+ra.wealth+rm.wealth+(rb.cash||0),cashStart);
        assert.ok(!rb.supply.trip);const settled=T.serialize(R);F.familySupplyDay(R,ra,rg,rb);assert.equal(T.serialize(R),settled);
        checkLogistics(R,rg);

        // Local legal forest: stock is cut only at the actual tree cell,
        // and only enters the shop at the worker's physical return.
        const J=T.restore(T.serialize(R)), jg=J._g.get(gid), jb=jg.builds.find(x=>x.id===bid),
          ja=J._a.get(wa.id), jm=J._a.get(wm.id), cell=F.nearestForest(J,jg.home,jg,true);
        assert.notEqual(cell,null,'expected accessible fuel woodland');
        const point=F.cellCenter(cell);delete jm.visit;jm.x=jg.home.x;jm.y=jg.home.y;jm.energy=1;jb.fuelStock=0;
        jb.supply.kind='wood';jb.supply.trip={kind:'wood',to:jg.id,cell,t:J.tick,back:false,amount:0};
        jm.visit={g:jg.id,...point,t0:J.tick,why:'familySupply'};
        const forest=F.forestAvailable(J,cell,true), wages=jm.wealth, wallet=ja.wealth;
        if(F.dist(jm,point)>=24){F.familySupplyDay(J,ja,jg,jb);near(F.forestAvailable(J,cell,true),forest);}
        jm.x=point.x;jm.y=point.y;F.familySupplyDay(J,ja,jg,jb);
        const load=jb.supply.trip;assert.ok(load.amount>0&&load.pay>0);near(forest-F.forestAvailable(J,cell,true),load.amount);near(ja.wealth+load.pay,wallet);near(jm.wealth,wages);near(jb.fuelStock,0);
        jm.x=jg.home.x;jm.y=jg.home.y;F.familySupplyDay(J,ja,jg,jb);near(jb.fuelStock,load.amount);near(jm.wealth,wages+load.pay);near(ja.wealth+jm.wealth,wallet+wages);near(jb.processed,produced);
        checkLogistics(J,jg);

        // A shore collector consumes the very same finite fish node that
        // ordinary gatherers use; his catch and wage stay in transit.
        const K=T.restore(T.serialize(J)), kg=K._g.get(gid), kb=kg.builds.find(x=>x.id===bid),
          ka=K._a.get(wa.id), km=K._a.get(wm.id);
        const spot=K.nodes.find(n=>n.kind==='fish'&&F.usable(K,F.cellAt(n.x,n.y),kg)&&F.reach(K,kg.home.x,kg.home.y,n.x,n.y));
        assert.ok(spot,'controlled smokehouse must have a reachable fishing ground');
        spot.amt=5;K.weather={...K.weather,kind:'clear'};delete km.visit;km.energy=1;ka.wealth=20;
        kg.freshFood=0;kg.curedFood=0;kg.grain=100;kg.treasury=100;kb.fuelStock=2;
        kb.supply.kind='freshFood';kb.supply.trip={to:kg.id,node:spot.id,t:K.tick,back:false,amount:0};
        km.visit={g:kg.id,x:spot.x,y:spot.y,t0:K.tick,why:'familySupply'};km.x=spot.x;km.y=spot.y;
        const money0=kg.treasury+ka.wealth+km.wealth+K._a.get(qm.id).wealth, before=kb.processed;
        for(let i=0;i<5&&!kb.supply.trip.back;i++){K.tick++;F.familySupplyDay(K,ka,kg,kb);if(i===0){const once=T.serialize(K);F.familySupplyDay(K,ka,kg,kb);assert.equal(T.serialize(K),once);}}
        const haul=kb.supply.trip;assert.ok(haul.back&&haul.amount>0&&haul.amount<=4&&haul.pay>0);
        near(spot.amt+haul.amount,5);near(kb.processed,before);near(kg.freshFood,0);near(kg.treasury+ka.wealth+km.wealth+K._a.get(qm.id).wealth+haul.pay,money0);
        km.x=kg.home.x;km.y=kg.home.y;F.familySupplyDay(K,ka,kg,kb);
        near(kb.processed-before,haul.amount);near(kg.curedFood,haul.amount);near(spot.amt+kg.curedFood,5);
        near(kg.treasury+ka.wealth+km.wealth+K._a.get(qm.id).wealth,money0+haul.amount);
        assert.ok(!kb.supply.trip);checkLogistics(K,kg);
      }
    }
  }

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
function runMidgame(seed,role,exact=false,policy='batch') {
const S=M.newWorld(seed,{}), out={seed,role,model:M.MODEL.v,cards:[],halts:[],orders:[],shops:[],opportunities:[],deliveries:[],heirs:[],annual:[],foundBlocks:{},errors:[],death:null};
// Liquidating a business is a legal command, not a way to keep it working.
const directOps=['procure','batch','buyFuel','serve','upkeep','collect','hire','expand'];
const pre=role==='owner'?1080:role.startsWith('heir')?9000:6;
while(S.tick<pre)M.step(S);
const home=a=>S._g.get(a.group), kids=id=>S.agents.filter(a=>(a.mother===id||a.father===id||a.parents?.includes(id))&&a.age>=16).sort((a,b)=>b.age-a.age||a.id-b.id), eligible=a=>a.age>=18&&home(a)?.home&&!a.captive&&!a.thrall&&!a.bond&&!a.car&&!a.war;
let h;
if(role==='owner'){
 for(const a of S.agents.filter(a=>eligible(a)&&home(a).leader!==a.id).sort((a,b)=>b.wealth-a.wealth||a.id-b.id)){M.setHero(S,a.id);S.hero.decide=1;if(M.businessCanFound(S).some(x=>x.cmd)){h=a;break;}}
}else if(role==='heirshop'){
 const pool=S.agents.filter(a=>eligible(a)&&home(a).leader!==a.id&&kids(a.id).length&&a.life-a.age>=2&&a.life-a.age<=12).sort((a,b)=>(a.life-a.age)-(b.life-b.age)||a.id-b.id);
 for(const a of pool){M.setHero(S,a.id);S.hero.decide=1;if(M.businessCanFound(S).some(x=>x.cmd)){h=a;break;}}
}else if(role==='heir'){
 h=S.agents.filter(a=>eligible(a)&&kids(a.id).length).sort((a,b)=>(a.life-a.age)-(b.life-b.age)||a.id-b.id)[0];
}else h=S.agents.filter(a=>a.group&&a.age>=18&&a.age<34&&(role==='chief'?a.role==='leader':a.role!=='leader'&&a.spouse)).sort((a,b)=>a.age-b.age||a.id-b.id)[0];
if(!h)throw Error('no hero'); M.setHero(S,h.id); const start=S.tick; out.start={tick:start,id:h.id,name:h.name,age:h.age,life:h.life,group:h.group,role:h.role,wealth:h.wealth,children:kids(h.id).map(x=>x.id)};
let lastAlive, checkedReturn=false; const seenSupply=new Map(), seenTrade=new Map(), seenTrips=new Map(); let n=0, end=start+7200, pending=[], seen=new Set(), stops=new Set(), last=new Map(), initialFound=false, inherited=false, yStart=start;
const cmd=(kind,args,log=true)=>{const id=`diag${++n}`,ok=M.queueDayIntent(S,{id,day:S.tick,revision:1,kind,args});if(ok)pending.push({id,t:S.tick,kind,args,log});else if(log)out.orders.push({t:S.tick,kind,op:args.op,k:args.kind||args.k,ok:false,why:'queue rejected'});return ok;};
const snapshot=()=>{const a=S._a.get(S.hero.id);return {id:S.hero.id,group:a?.group,role:a?.role,age:a?.age,wealth:a?.wealth,house:a?.house,mem:Object.keys(S.hero.mem||{}).length,ev:Object.keys(S.hero.ev||{}).length,task:S.hero.task?.k,aim:S.hero.aim?.key??S.hero.aim,logs:S.hero.logs||0,shops:S.groups.flatMap(g=>(g.builds||[]).filter(b=>b.familyWork&&b.owner?.id===S.hero.id).map(b=>({g:g.id,id:b.id,k:b.kind,state:b.state,p:b.processed,e:b.earned,book:b.familyBook?.total,rep:b.familyBook?.reputation,absentee:!!b.absentee}))),craft:S.hero.craft?{sales:S.hero.craft.sales,folk:S.hero.craft.folk?.length,buyer:S.hero.craft.buyer,legacy:!!S.hero.craft.legacy,levy:!!S.hero.craft.levy,pupil:!!S.hero.craft.pupil}:null,managers:S.hero.shops?.length||0,line:S.hero.line?.length||0};};
cmd('decide',{on:true});
for(;S.tick<end && (!exact || S.tick<=10942);){
 if(S.hero.dead){const k=kids(S.hero.id)[0];const before=snapshot();if(!k){out.death={tick:S.tick,hero:S.hero.id,children:S.kids.filter(k=>k.mo===S.hero.id||k.fa===S.hero.id).length};break;}const t=S.tick; M.setHero(S,k.id,true); const after=snapshot();out.heirs.push({t,before,lastAlive,after});cmd('decide',{on:true});if(role.startsWith('heir')&&!inherited){inherited=true;yStart=t;end=t+7200;}}
 const a=S._a.get(S.hero.id); if(!a)throw Error('no living hero');
 const g=home(a), H=S.hero;
 if((S.tick-yStart)%360===0||!out.annual.length)out.annual.push({t:S.tick,...snapshot(),village:g?.members.length});
 for(const t of H.halts||[]){const id=H.id+':'+t;if(!stops.has(id)){stops.add(id);out.halts.push({t,grave:(H.graves||[]).includes(t)});}}
 for(const x of M.heroAsks(S).asks){if(x.sent)continue; const sc=S.scenes?.open.find(q=>q.ask===x.id),key=sc?.key||x.k, token=H.id+':'+x.id; if(!seen.has(token)){seen.add(token);out.cards.push({t:S.tick,opened:sc?.t??S.tick,hero:H.id,key,title:x.title,side:!!x.side});}
  const o=x.opts.find(o=>o[0]===(x.k==='season'?'roof':x.def))||x.opts[0];if(o)cmd('answer',{ask:x.id,opt:o[0],keep:x.k==='season'},false);
 }
 // Every month make a legal business action; owner prioritizes the existing operation; other roles try founding too, unless chief.
 if(H.decide&&(S.tick%30===12||role==='owner'&&!initialFound||(!exact&&(!role.startsWith('heir')||inherited)&&S.tick%7===2))){
   const v=M.heroBusiness(S), owned=v.owned.filter(b=>b.state!=='building');
   const actions=owned.flatMap(b=>[...(b.actions||[]).map(x=>x.cmd.args.op),...(b.hands.some(m=>m.share||m.wage)?['hire']:[]),...(b.expand?['expand']:[]),...(b.sell?['sell']:[]),...(b.exit?['exit']:[])]);
   out.opportunities.push({t:S.tick,owned:owned.length,direct:actions.some(op=>directOps.includes(op)),order:actions.some(op=>['supply','market','delegate','return'].includes(op))});
   if(v.owned.length===0&&g?.home&&(S.tick%30===12||role==='owner'&&!initialFound)){const f=M.businessCanFound(S), row=f.filter(x=>x.cmd&&(exact||!initialFound||x.income>0)).sort((a,b)=>b.income-a.income)[0];if(row){cmd(row.cmd.kind,row.cmd.args);initialFound=true;}else {initialFound=true;for(const x of f)out.foundBlocks[x.no]=(out.foundBlocks[x.no]||0)+1;}}
   else if(owned.length){
     const after=!exact&&(!role.startsWith('heir')||inherited), b=owned.find(b=>!b.manager&&b.hands.some(m=>m.share))||owned.find(b=>b.expand);
     let c=b?.expand||b?.hands.find(m=>m.share)?.share;
     if(after && !c) {
       const actions=owned.flatMap(b=>b.actions||[]); 
       const priority=policy==='contract'?['return','collect','supply','buyFuel','procure','batch','serve','upkeep','market']:['return','collect','procure','batch','serve','supply','market','upkeep','buyFuel'];
       c=priority.map(op=>actions.find(x=>x.cmd.args.op===op)?.cmd).find(Boolean);
     }
     if(policy==='niche' && after && !c && g?.home && v.owned.length<2 && S.tick%30===12) {
       const row=M.businessCanFound(S).filter(x=>x.cmd&&x.income>0).sort((a,b)=>b.income-a.income)[0];
       if(row)c=row.cmd;
     }
     if(c)cmd(c.kind,c.args);
   }
 }
 if(H.decide&&S.tick%90===48&&g?.home){const c=mapOrder(M,S);if(c){if(g.leader!==a.id&&a.wealth>8)c.grain=1;cmd('raise',c);}}
 if(H.decide&&S.tick%30===29){for(const g of S.groups)for(const b of g.builds||[]){if(!b.familyWork||b.owner?.id!==a.id||b.closed||!['standing','worn'].includes(b.state))continue; const key=b.id, v=M.heroBusiness(S).owned.find(x=>x.bid===b.id&&x.where.g===g.id),prev=last.get(key);if(prev)out.shops.push({t:S.tick,hero:a.id,key,kind:b.kind,processed:(b.processed||0)-prev.p,earned:(b.earned||0)-prev.e,why:b.idleWhy||v?.idleWhy||'',state:b.state,manager:!!v?.manager});last.set(key,{p:b.processed||0,e:b.earned||0});}}
 if(role==='heirshop') lastAlive=snapshot();
 if(exact && S.tick===10583) {
   const title='building:82:smokehouse:20', own=M.heroBusiness(S).owned.find(b=>b.bid===title);
   assert.equal(H.id,149); assert.ok(own,'title at '+S.tick);
   assert.equal(own.where.g,82);
   const b=S._g.get(own.where.g).builds.find(x=>x.id===title);
   assert.equal(b.owner.id,149); assert.ok(b.familyBook.total.processed>0);
   checkLogistics(S,S._g.get(own.where.g));
   const R0=T.restore(M.serialize(S));
   assert.deepEqual(T.heroBusiness(R0).owned.find(x=>x.bid===title),own);

   // Кейс A: отсутствующий владелец без общины, удалённое управление и пеший возврат без телепорта.
   const A=T.restore(M.serialize(S)), aa=A._a.get(149);
   if(aa.group!=null) F.leave(A,aa,'wander');
   assert.ok(!aa.group,'ожидался владелец без общины');
   const ownA=T.heroBusiness(A).owned.find(x=>x.bid===title);
   assert.ok(ownA && ownA.where.g===82);
   assert.equal(A._g.get(82).builds.find(x=>x.id===title).owner.id,149);
   assert.ok(ownA.actions.length||ownA.sell||ownA.exit||ownA.returnWhy);
   checkLogistics(A,A._g.get(82));
   const RA=T.restore(T.serialize(A));
   assert.deepEqual(T.heroBusiness(RA).owned.find(x=>x.bid===title),ownA);
   const R1=T.restore(T.serialize(A));
   const management=ownA.actions.find(x=>x.cmd.args.op==='delegate')?.cmd||ownA.sell?.cmd||ownA.exit?.cmd;
   assert.ok(management,'no actionable remote management'); assert.ok(F.businessCmd(R1,management.args).ok);
   if(ownA.exit) {
     const E=T.restore(T.serialize(A)), B=E._g.get(82).builds.find(x=>x.id===title);
     const before=structuredClone(B.familyBook.total);
     assert.ok(F.businessCmd(E,ownA.exit.cmd.args).ok); assert.equal(B.closed,E.tick);
     assert.equal(B.familyBook.total.processed,before.processed);
   }
   const Rret=T.restore(T.serialize(A)), g82ret=Rret._g.get(82), Aret=Rret._a.get(149);
   g82ret.grain+=30; g82ret.treasury+=30; g82ret.thin=0;
   const retCmd=T.heroBusiness(Rret).owned.find(x=>x.bid===title)?.actions.find(x=>x.cmd.args.op==='return')?.cmd;
   assert.ok(retCmd,'не найдена команда возвращения');
   const retXY=[Aret.x,Aret.y];
   assert.ok(F.businessCmd(Rret,retCmd.args).ok);
   assert.deepEqual([Aret.x,Aret.y],retXY,'возвращение не должно переносить человека мгновенно');
   assert.equal(Aret.group,82);

   // Кейс B: слияние общины 82 → соседняя достижимая деревня через штатный dissolve.
   const M1=T.restore(T.serialize(A)), g82=M1._g.get(82), b82=g82.builds.find(x=>x.id===title);
   const okNext=x=>x && x.id!==82 && x.home && !x.dead && F.dist(b82,x.home)<=280 && F.reach(M1,b82.x,b82.y,x.home.x,x.home.y);
   const next=okNext(M1._g.get(139))?M1._g.get(139):M1.groups.find(okNext);
   assert.ok(next,'нет достижимой соседней общины на 36757');
   const siteXY=[b82.x,b82.y], bookBefore=structuredClone(b82.familyBook);
   (M1.arch ||= {})[82]={into:next.id};
   F.dissolve(M1,g82,true);
   assert.equal(g82.dead,true);
   const ownM=T.heroBusiness(M1).owned.find(x=>x.bid===title);
   assert.ok(ownM && ownM.where.g===next.id,'дело не перешло в общину '+next.id);
   const bm=next.builds.find(x=>x.id===title);
   assert.ok(bm); assert.deepEqual([bm.x,bm.y],siteXY);
   assert.equal(bm.owner.id,149); assert.deepEqual(bm.familyBook,bookBefore);
   checkLogistics(M1,next);
   assert.deepEqual(T.heroBusiness(T.restore(T.serialize(M1))).owned.find(x=>x.bid===title),ownM);

   // Кейс C: настоящий распад общины без преемника → архив утраты familyLost.
   const M2=T.restore(T.serialize(A));
   if(M2.arch) delete M2.arch[82];
   F.dissolve(M2,M2._g.get(82),true);
   assert.ok(!T.heroBusiness(M2).owned.find(x=>x.bid===title));
   const loss=M2.hero.familyLost?.find(x=>x.bid===title);
   assert.ok(loss && loss.state==='lost' && loss.familyBook?.total?.processed===bookBefore.total.processed);

   checkedReturn=true;
   console.log('36757',S.tick,'наследование #149, без общины, слияние 82→'+next.id+', распад в архив, книга',bookBefore.total.processed);
   break;
 }
 M.step(S);
 if(!exact) for(const h of S.hero.shops||[]){
   const g=S._g.get(h.g), b=g?.builds.find(x=>x.id===h.bid);if(!b)continue;
   const trip=b.supply?.trip, previous=seenTrips.get(b.id), d=b.lastSupply;
   if(trip){
     if(trip.amount>0 && (!previous||previous.t!==trip.t||previous.amount<trip.amount)){
       const m=S._a.get(b.supply.who), at=trip.cell!=null?F.cellCenter(trip.cell):trip.node!=null?S.nodes.find(n=>n.id===trip.node):S._g.get(trip.to)?.home;
       assert.ok(m&&at&&F.dist(m,at)<24,'груз взят до прибытия '+b.id);
     }
     seenTrips.set(b.id,{...trip});
   }
   if(d?.who&&seenSupply.get(b.id)!==d.t){
     seenSupply.set(b.id,d.t);
     const journey=!!(previous?.amount>0&&!trip&&d.t>=previous.t&&d.who===b.supply?.who&&d.from===previous.to);
     if(journey){const m=S._a.get(d.who);assert.ok(m&&F.dist(m,g.home)<24,'поставка зачислена до возвращения '+b.id);}
     out.deliveries.push({...d,bid:b.id,type:'supply',journey});
   }
   if(!trip)seenTrips.delete(b.id);
   const trade=b.familyBook?.total?.orderedTrade||0, prior=seenTrade.get(b.id);
   if(trade>(prior??0)&&b.lastTrade&&b.marketOrder?.filled>0&&b.marketOrder.until===b.lastTrade.t)
     out.deliveries.push({t:b.lastTrade.t,bid:b.id,type:'trade',amount:prior==null?b.marketOrder.filled:trade-prior});
   seenTrade.set(b.id,trade);
 }
 for(const p of pending){const r=S.intentResults?.[p.id]?.result;if(p.log)out.orders.push({t:p.t,kind:p.kind,op:p.args.op,k:p.args.kind||p.args.k,ok:!!r?.ok,why:r?.why||'',said:r?.said||'',bid:r?.bid});else if(!r?.ok)out.errors.push({t:p.t,kind:p.kind,why:r?.why||'no result'});}pending=[];
 
}
if(exact) assert.ok(checkedReturn,'не проверена доступная команда возвращения');
out.end=S.tick;out.final=snapshot();out.yStart=yStart;out.inherited=inherited;return out;
}
if (process.argv.includes('--midgame')) {
  const cases=[[5000,'resident'],[12919,'owner'],[20838,'chief'],[84190,'heir'],[36757,'heirshop']];
  for (const [seed,role] of cases) {
    if (process.argv[3] && !process.argv[3].startsWith('--') && process.argv[3]!==role) continue;
    const policy=process.argv.find(x=>x.startsWith('--policy='))?.slice(9)||'batch';
    const out=runMidgame(seed,role,false,policy);
    const years=Array(17).fill(0), seasons=Array(68).fill(0), accepted=out.orders.filter(o=>o.ok&&o.t>=out.yStart+1080&&o.t<out.yStart+7200);
    for(const o of accepted){years[Math.floor((o.t-out.yStart)/360)-3]++;seasons[Math.floor((o.t-out.yStart)/90)-12]++;}
    const shops=out.shops.filter(o=>o.t>=out.yStart+1080&&o.t<out.yStart+7200), idle=shops.filter(o=>o.processed<=0);
    const direct=accepted.filter(o=>['procure','batch','buyFuel','serve','upkeep','collect','hire','expand','sell','exit'].includes(o.op));
    const active=new Set(shops.map(o=>Math.floor((o.t-out.yStart)/90)-12));
    const directSeasons=new Set(direct.map(o=>Math.floor((o.t-out.yStart)/90)-12));
    const season=o=>Math.floor((o.t-out.yStart)/90)-12, inWindow=o=>season(o)>=0&&season(o)<68;
    const available=new Set(out.opportunities.filter(o=>inWindow(o)&&o.direct).map(season));
    const sampled=new Set(out.opportunities.filter(o=>inWindow(o)&&o.owned).map(season));
    const delivered=out.deliveries.filter(inWindow), deliverySeasons=new Set(delivered.map(season));
    const outputSeasons=new Set(shops.filter(o=>o.processed>0).map(o=>Math.floor((o.t-out.yStart)/90)-12));
    console.log(JSON.stringify({seed,role,policy,emptyDirectSeasons:68-directSeasons.size,sampledOwnedSeasons:sampled.size,noAvailableDirectSeasons:[...sampled].filter(x=>!available.has(x)).length,journeysDelivered:delivered.filter(o=>o.journey).length,ownedNoDirectOrDeliverySeasons:[...active].filter(x=>!directSeasons.has(x)&&!deliverySeasons.has(x)).length,fulfilledSupplies:delivered.filter(o=>o.type==='supply').length,woodDeliveries:delivered.filter(o=>o.kind==='wood').length,forestDeliveries:delivered.filter(o=>o.cell!=null).length,shoreDeliveries:delivered.filter(o=>o.node!=null).length,fulfilledTrades:delivered.filter(o=>o.type==='trade').length,ownedEmptyDirectSeasons:[...active].filter(x=>!directSeasons.has(x)).length,ownedNoOutputSeasons:[...active].filter(x=>!outputSeasons.has(x)).length,emptyYears:years.filter(x=>!x).length,emptySeasons:seasons.filter(x=>!x).length,accepted:accepted.length,idle:idle.length,months:shops.length,noCatch:idle.filter(o=>o.why.includes('улова')).length,end:out.end,orders:out.orders,shops:out.shops,deliveries:out.deliveries,opportunities:out.opportunities}));
  }
  process.exit(0);
}
runMidgame(36757,'heirshop',true);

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
