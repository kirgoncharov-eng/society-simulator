// КМ4 «Род и наследник»: node tools/kin-check.mjs [путь-к-sim.cjs]
// Men court as well as women choose; an orphan goes to a named guardian or to kin; the hero can court,
// name a guardian, feed the children first, take the family to another village and name a minor heir,
// each by an order through the day-boundary queue; all of it survives save/load.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const require = createRequire(import.meta.url);
const SIM = require(process.argv[2] ? resolve(process.argv[2]) : '../dist/sim.cjs');
let n = 0;
const order = (S, kind, args) => { const id = `k${++n}`; assert.ok(SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }), `${kind} did not queue`); return id; };
const result = (S, id) => SIM.dayIntentView(S, id).result;
const run = (S, days) => { for (let d = 0; d < days; d++) SIM.step(S); };
const same = (S, days) => {
  const copy = SIM.restore(SIM.serialize(S));
  for (let d = 0; d < days; d++) {
    SIM.step(S); SIM.step(copy);
    if (d % 30 && d !== days - 1) continue;
    const a = SIM.serialize(S), b = SIM.serialize(copy);
    if (a === b) continue;
    const diff = (x, y, path) => { if (JSON.stringify(x) === JSON.stringify(y)) return null; if (x && y && typeof x === 'object' && typeof y === 'object') { for (const k of new Set(Object.keys(x).concat(Object.keys(y)))) { const r = diff(x[k], y[k], path + '.' + k); if (r) return r; } } return path + ' ' + JSON.stringify(x)?.slice(0, 120) + ' vs ' + JSON.stringify(y)?.slice(0, 120); };
    if (process.env.KIN_DIFF) console.log(diff(JSON.parse(a), JSON.parse(b), 'S'));
    let i = 0; while (a[i] === b[i]) i++;
    assert.fail(`the family rules changed with save/load by day ${d}: …${a.slice(Math.max(0, i - 160), i + 60)}… vs …${b.slice(i, i + 60)}…`);
  }
};

// 1. men court in the world, and orphans find kin
{
  const S = SIM.newWorld(5000, {}); run(S, 360 * 30);
  const k = S.stats.kin || {};
  assert.ok(k.courted > 5 && k.wed > 0, `men did not court: ${JSON.stringify(k)}`);
  assert.ok(k.wed <= k.courted, 'more weddings than suits');
  console.log(`kin: 30 years, ${k.courted} suits, ${k.wed} weddings, ${k.ward} orphans taken in`);
  same(S, 360 * 2);
}

// 2. the hero courts, names a guardian, feeds the children, moves the family
{
  const S = SIM.newWorld(28757, {}); run(S, 360 * 20);
  const single = S.agents.find(a => !a.spouse && S.tick - (a.widowT || -1e9) >= 360 && a.age >= 18 && a.age < 45 && SIM.courtChoices(S, a.id, 3).length);
  assert.ok(single, 'no single man to play');
  SIM.setHero(S, single.id);
  const ch = SIM.courtChoices(S, single.id, 3);
  assert.ok(ch.every(c => typeof c.v === 'number' && c.name), 'court choices without a reckoning');
  const id = order(S, 'court', { by: single.id, to: ch[0].id }); run(S, 2);
  const r = result(S, id);
  assert.ok(r.ok, `court refused: ${r.why}`);
  if (r.wed) assert.equal(S._a.get(single.id).spouse, ch[0].id, 'wed but no spouse');
  else assert.ok(r.why, 'a refusal without a reason');
  console.log(`kin: hero ${single.name} courts ${ch[0].name} (${ch[0].v.toFixed(2)}): ${r.wed ? 'wed' : 'refused, ' + r.why}`);
  { const bad = order(S, 'court', { by: single.id, to: single.id }); run(S, 2); assert.equal(result(S, bad).ok, false, 'courting oneself passed'); }

  // the hero's weddings are between grown people: whoever is not eighteen yet neither courts nor is courted, and the
  // matchmakers of the world bring no such question
  {
    const W = SIM.newWorld(28757, {}); run(W, 360 * 20);
    const h = W.agents.find(a => !a.spouse && a.group && W.tick - (a.widowT || -1e9) >= 360 && a.age >= 18 && a.age < 25 && SIM.courtChoices(W, a.id, 9).length); assert.ok(h, 'nobody to try');
    SIM.setHero(W, h.id); assert.ok(W.hero); SIM.queueDayIntent(W, { id: 'kd', day: W.tick, revision: 1, kind: 'decide', args: { on: true } }); run(W, 1);
    const y = W._a.get(SIM.courtChoices(W, h.id, 9)[0].id), was = y.age; y.age = 17.5;
    assert.ok(!SIM.courtChoices(W, h.id, 99).some(c => c.id === y.id), 'one of seventeen among those to court');
    const n = (W.hero.asks || []).length; assert.equal(SIM.askWed(W, h.sex === 'f' ? h : y, h.sex === 'f' ? y : h), true); assert.equal((W.hero.asks || []).length, n, 'a wedding with one of seventeen is asked about');
    const o = order(W, 'court', { by: h.id, to: y.id }); run(W, 1); assert.equal(result(W, o).ok, false, 'courting one of seventeen passed'); assert.ok(!h.spouse && !y.spouse);
    y.age = was < 18 ? 18.5 : was; assert.ok(SIM.courtChoices(W, h.id, 99).some(c => c.id === y.id), 'a grown one is not among those to court');
  }

  // a parent with children: guardian, feeding, moving
  const par = S.agents.find(a => a.group && a.age < 45 && (S.kids || []).some(k => k.mo === a.id || k.fa === a.id) && S.groups.filter(g => g.home && !g.dead && g.id !== a.group).length);
  assert.ok(par, 'no parent to play');
  SIM.setHero(S, par.id);
  const g = S._g.get(par.group);
  const friend = g.members.map(x => S._a.get(x)).find(m => m && m.id !== par.id && m.id !== par.spouse && m.age >= 25);
  const gi = order(S, 'guardian', { by: par.id, to: friend.id }); const fi = order(S, 'feed', { by: par.id });
  run(S, 2);
  const gr = result(S, gi);
  assert.ok(gr.ok, `guardian refused: ${gr.why}`);
  if (gr.agreed) assert.ok(S.rights.some(x => x.what === 'ward' && x.of === par.id && x.who === friend.id && x.end === undefined), 'no ward right in the register');
  assert.ok(result(S, fi).ok && S._a.get(par.id).feedKids, 'feed did not take');
  { // a father's word feeds them too, while their mother lives (it used to do nothing)
    const da = S.agents.find(x => x.sex === 'm' && x.group && x.spouse && (S._a.get(x.spouse) || {}).group === x.group && (S.kids || []).some(k => k.fa === x.id && k.mo === x.spouse)); assert.ok(da, 'no father to try');
    const month = on => { const W = SIM.restore(SIM.serialize(S)), d = W._a.get(da.id), q = W._g.get(da.group); d.wealth = 50; q.treasury = 0; W._a.get(d.spouse).wealth = 20; if (on) d.feedKids = 1; else delete d.feedKids; delete W._a.get(d.spouse).feedKids; let low = 0; for (let i = 0; i < 31; i++) SIM.step(W); low = (W._a.get(da.id) || d).wealth; return low; };
    const n = S.kids.filter(k => k.fa === da.id && k.mo === da.spouse).length, less = month(false) - month(true); assert.ok(less > 0.3, `the father feeds ${n} and his store is the same (${less.toFixed(2)})`);
  }
  const other = S.groups.filter(x => x.home && !x.dead && x.id !== par.group).sort((x, y) => y.treasury - x.treasury)[0];
  const mi = order(S, 'move', { by: par.id, to: other.id }); run(S, 2);
  const mr = result(S, mi);
  assert.ok(mr.ok, `move refused: ${mr.why}`);
  if (mr.moved) assert.equal(S._a.get(par.id).group, other.id, 'moved but not in the new village');
  console.log(`kin: ${par.name} names ${friend.name} guardian (${gr.agreed ? 'agrees' : 'refuses'}), moves to «${other.name}»: ${mr.moved ? 'taken' : mr.why}`);
  same(S, 360);
}

// 3. a named guardian takes the orphans; a minor heir carries the line on when grown
{
  const S = SIM.newWorld(28757, {}); run(S, 360 * 15);
  const par = S.agents.find(a => a.group && (S.kids || []).some(k => (k.mo === a.id || k.fa === a.id) && S.tick - k.t < 360 * 4));
  assert.ok(par, 'no parent of a small child');
  SIM.setHero(S, par.id);
  const g = S._g.get(par.group);
  const near = g.members.map(x => S._a.get(x)).filter(m => m && m.id !== par.id && m.id !== par.spouse && m.age >= 25 && m.age < 45);
  near.sort((x, y) => (y.trust[par.id] || 0) - (x.trust[par.id] || 0));
  let friend = near[0], gi;
  for (const m of near.slice(0, 5)) { friend = m; gi = order(S, 'guardian', { by: par.id, to: m.id }); run(S, 2); if (result(S, gi).agreed) break; }
  const kid = S.kids.find(k => (k.mo === par.id || k.fa === par.id) && S.tick - k.t < 360 * 4);
  const hi = order(S, 'heir', { t: kid.t, sex: kid.sex });
  run(S, 2);
  assert.ok(result(S, hi).ok, `heir refused: ${result(S, hi).why}`);
  assert.equal(kid.heir, par.id);
  const agreed = result(S, gi).agreed;
  // the hero and spouse die: the orphan goes to the named guardian (or kin, if he refused)
  const sp = par.spouse && S._a.get(par.spouse);
  par.life = par.age; if (sp) sp.life = sp.age; // their time has come
  run(S, 40);
  assert.ok(!S._a.has(par.id), 'the hero did not die');
  if (S.kids.includes(kid)) {
    assert.equal(kid.mo0 !== undefined ? (kid.mo0 === par.id || kid.fa0 === par.id) : true, true, 'the true parents are lost');
    if (agreed && S._a.has(friend.id) && !(sp && S._a.has(sp.id))) assert.equal(kid.mo === friend.id || kid.fa === friend.id, true, 'the named guardian did not take the child');
  }
  same(S, 360);
  run(S, 360 * 16);
  const heir = S.agents.find(a => a.bornT === kid.t && a.sex === kid.sex && (a.mother === par.id || a.father === par.id || (S.hero && S.hero.id === a.id)));
  if (heir) {
    assert.equal(S.hero && S.hero.id, heir.id, 'the grown heir did not become the hero');
    assert.ok(S.hero.line && S.hero.line.some(x => x.id === par.id), 'the line forgot the parent');
  }
  console.log(`kin: guardian ${agreed ? 'named' : 'refused'}, heir ${heir ? `${heir.name} grown and playing` : 'did not live to grow up'}`);
}
// 4. an older minor heir: the line resumes in him or her
{
  const S = SIM.newWorld(12919, {}); run(S, 360 * 25);
  const kid = (S.kids || []).filter(k => S.tick - k.t > 360 * 11 && S._a.get(k.mo || k.fa)).sort((x, y) => x.t - y.t)[0];
  assert.ok(kid, 'no older child');
  const par = S._a.get(kid.mo || kid.fa);
  SIM.setHero(S, par.id);
  const hi = order(S, 'heir', { t: kid.t, sex: kid.sex }); run(S, 2);
  assert.ok(result(S, hi).ok);
  par.life = par.age; run(S, 30);
  run(S, 360 * 5);
  const heir = S.agents.find(a => a.bornT === kid.t && a.sex === kid.sex && (a.mother === par.id || a.father === par.id || (S.hero && S.hero.id === a.id)));
  assert.ok(heir || !S.kids.includes(kid), 'the child neither grew up nor died');
  if (heir) { assert.equal(S.hero.id, heir.id, 'the grown heir did not become the hero'); assert.ok(S.hero.line.some(x => x.id === par.id)); }
  console.log(`kin: older heir ${heir ? `${heir.name} plays on, knows ${Object.keys(S.hero.ev).length} events of the family` : 'died young'}`);
}
console.log('kin: courting, guardians, feeding, moving and the minor heir passed, save/load passed');
