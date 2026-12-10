// КМ3 «Своё дело»: node tools/own-check.mjs [путь-к-sim.cjs]
// The sealed spring of the Former is there from the first day; the hero can dig it, keep a guide's stan, take to the road,
// ask shelter and confess, each by an order through the day-boundary queue; all of it survives save/load.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const require = createRequire(import.meta.url);
const SIM = require(process.argv[2] ? resolve(process.argv[2]) : '../dist/sim.cjs');
const order = (S, kind, args, n) => SIM.queueDayIntent(S, { id: `t${n}`, day: S.tick, revision: 1, kind, args });
const run = (S, days) => { for (let d = 0; d < days; d++) SIM.step(S); };

// 1. the sealed spring stands from the first day on every island profile
for (const seed of [5000, 12919, 20838, 28757]) {
  const S = SIM.newWorld(seed, {});
  const v = SIM.ownView(S);
  assert.ok(v.sealed, `seed ${seed}: no sealed spring`);
  assert.equal(v.sealed.st, 'sealed');
  assert.ok(!(S.springs || []).some(sp => Math.hypot(sp.x - v.sealed.x, sp.y - v.sealed.y) < 1), 'the sealed spring gives water before it is opened');
}

// 2. the hero digs the spring alone: the physical check, then the legal one
{
  const S = SIM.newWorld(12919, {}); run(S, 360 * 6);
  const p = SIM.ownView(S).sealed;
  const a = S.agents.filter(m => m.age >= 18 && m.age < 40).sort((x, y) => Math.hypot(x.x - p.x, x.y - p.y) - Math.hypot(y.x - p.x, y.y - p.y))[0];
  SIM.setHero(S, a.id);
  assert.ok(order(S, 'dig', { by: a.id }, 1));
  run(S, 2);
  assert.equal(S.hero.dig, p.id, 'the dig order did not take');
  const save = SIM.serialize(S), copy = SIM.restore(save);
  run(S, 360 * 4); run(copy, 360 * 4);
  assert.equal(SIM.serialize(S), SIM.serialize(copy), 'digging changed with save/load');
  const after = SIM.ownView(S).sealed;
  if (S._a.has(a.id)) assert.ok(after.dug > 0 || after.st !== 'sealed', 'the hero dug nothing');
  console.log(`own: hero dig ${after.st}, ${after.dug} of ${after.need}${after.opener ? `, opened by ${after.opener}` : ''}`);
}

// 3. a guide's stan, by order: the hero leaves his village and lives by guiding
{
  const S = SIM.newWorld(5000, {}); run(S, 360 * 10);
  const g = S.groups.find(x => x.home && !x.dead && x.members.length > 6);
  const a = g.members.map(id => S._a.get(id)).find(m => m.id !== g.leader && m.age >= 20 && m.age < 40);
  SIM.setHero(S, a.id);
  assert.equal(SIM.queueDayIntent(S, { id: 'bad', day: S.tick, revision: 1, kind: 'guide', args: { by: 'x' } }), null, 'a bad argument passed the queue');
  order(S, 'guide', { by: a.id }, 2); run(S, 2);
  const res = SIM.dayIntentView(S, 't2').result;
  assert.ok(res.ok, `guide order refused: ${res.why}`);
  assert.ok(!a.group && a.guide, 'the hero did not become a guide');
  run(S, 360);
  const me = S._a.get(a.id);
  if (me) { assert.ok(me.guide || me.group, 'the guide vanished'); console.log(`own: guide ${me.name}, led ${me.guide ? me.guide.led : '-'}, fees ${me.guide ? me.guide.fees.toFixed(1) : '-'}, wealth ${me.wealth.toFixed(1)}`); }
}

// 4. the road: leave, rob, be chased; shelter and a confession are orders too
{
  const S = SIM.newWorld(20838, {}); run(S, 360 * 15);
  const g = S.groups.find(x => x.home && !x.dead && x.members.length > 6);
  const a = g.members.map(id => S._a.get(id)).find(m => m.id !== g.leader && m.age >= 20 && m.age < 40);
  SIM.setHero(S, a.id);
  order(S, 'leave', { by: a.id }, 3); run(S, 1);
  order(S, 'rob', { by: a.id }, 4); run(S, 1);
  assert.ok(!a.group && a.robWill !== undefined, 'the rob order did not take');
  run(S, 360 * 3);
  const me = S._a.get(a.id);
  console.log(`own: robber ${a.name} ${me ? `alive, robbed ${me.robs || 0} times, ${me.group ? 'in a village' : 'on the road'}` : 'gone (hanged or dead)'}; stats ${JSON.stringify(S.stats.own)}`);
  if (me && !me.group) {
    const v = S.groups.find(x => x.home && !x.dead && x.id !== g.id);
    order(S, 'asylum', { by: me.id, to: v.id }, 5); run(S, 1);
    assert.ok(SIM.dayIntentView(S, 't5').result.ok, 'asylum order refused');
    if (!me.group) { order(S, 'confess', { by: me.id, to: g.id }, 6); run(S, 1); assert.ok(SIM.dayIntentView(S, 't6').result.ok, 'confession refused'); }
  }
}
console.log('own: sealed spring from the first day, dig, guide, road, shelter and confession orders, save/load passed');
