// Every option goes through a real day intent on its own copy of the same morning.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const M = createRequire(import.meta.url)('../dist/sim.cjs');
const copy = s => M.restore(M.serialize(s)), tested = new Set();
function send(s, cmd) {
  const id = 'pick-' + s.tick;
  assert.ok(M.queueDayIntent(s, { id, day: s.tick, revision: 1, ...cmd }));
  M.step(s);
  const result = M.dayIntentView(s, id).result;
  assert.ok(result.ok, JSON.stringify({ cmd, result }));
}
function inspect(s) {
  const before = M.serialize(s), rows = M.heroChances(s);
  assert.equal(M.serialize(s) === before, true, 'чтение изменило мир');
  assert.deepEqual(rows, M.heroChances(copy(s)));
  assert.ok(rows.length <= 6);
  assert.equal(new Set(rows.map(x => x.k)).size, rows.length);
  assert.equal(new Set(rows.map(x => x.id)).size, rows.length);
  for (const r of rows) {
    assert.match(r.why, /[а-я]/i);
    assert.doesNotMatch(r.title + r.why, /undefined|NaN|\[object/);
    assert.ok(r.until == null || r.until >= s.tick);
    assert.ok(r.who == null || s._a.has(r.who));
    if (r.cmd.kind === 'answer') assert.ok(s.hero.asks.some(q => q.k === 'season' && q.id === r.cmd.args.ask));
    if (!tested.has(r.k + '/' + r.cmd.kind)) {
      send(copy(s), r.cmd);
      tested.add(r.k + '/' + r.cmd.kind);
    }
  }
  const dirt = M.heroChances(s);
  for (const r of dirt) {
    if (r.where) r.where.x = -1;
    r.cmd.args.by = -1;
  }
  assert.deepEqual(M.heroChances(s), rows);
  return rows;
}
function start(seed, chief = false) {
  const s = M.newWorld(seed, {});
  for (let i = 0; i < 30; i++) M.step(s);
  assert.deepEqual(M.heroChances(s), []);
  assert.ok(!s.hero);
  const a = s.agents.find(m => m.age >= 18 && s._g.get(m.group)?.home && (s._g.get(m.group).leader === m.id) === chief);
  M.setHero(s, a.id);
  assert.deepEqual(M.heroChances(s), []);
  a.wealth = 30;
  send(s, { kind: 'decide', args: { on: true } });
  return s;
}
for (const seed of [5000, 12919, 20838]) {
  const s = start(seed), a = s._a.get(s.hero.id), g = s._g.get(a.group);
  M.step(s);
  const first = inspect(s), road = first.find(r => r.k === 'look');
  if (road) {
    const t = copy(s);
    send(t, road.cmd);
    assert.ok(!M.heroChances(t).some(r => r.id === road.id));
  }
  const roof = first.find(r => r.k === 'roof');
  if (roof) {
    const t = copy(s);
    send(t, { kind: 'answer', args: { ask: roof.cmd.args.ask, opt: 'serve' } });
    t._a.get(g.leader).master = 'wood';
    M.step(t);
    inspect(t);
  }
  send(s, { kind: 'oath', args: { by: a.id, to: g.leader, k: 'grain', v: 2, days: 10 } });
  const word = inspect(s).find(r => r.k === 'word');
  assert.equal(word.who, g.leader);
  const t = copy(s);
  send(t, word.cmd);
  assert.ok(!M.heroChances(t).some(r => r.id === word.id));
  a.wealth = 0;
  assert.ok(!inspect(s).some(x => ['feast', 'word', 'dole', 'wed', 'kinbread'].includes(x.k)));
  a.scout = true;
  assert.deepEqual(M.heroChances(s), []);
  delete a.scout;
  s.hero.dead = true;
  assert.deepEqual(M.heroChances(s), []);
  inspect(start(seed, true));
}
// Семья на грани голода, молодой двор и пустой общий амбар.
{
  const s = start(12919), a = s._a.get(s.hero.id), g = s._g.get(a.group);
  const [m, b] = g.members.map(id => s._a.get(id)).filter(o => o !== a && o.id !== a.spouse && o.age >= 16);
  g.treasury = 0;
  m.father = a.id; m.wealth = 0;
  inspect(s);
  m.wealth = 3; m.spouse = b.id; b.spouse = m.id;
  m.bio = [[s.tick, 'marry']];
  inspect(s);
}
{
  const s = start(5000), p = s.places.find(p => p.seal);
  s.hero.found = {};
  assert.ok(!inspect(s).some(r => r.k === 'dig' || r.k === 'guide'));
  s.hero.found['p' + p.id] = s.tick;
  inspect(s);
}
{
  const s = start(12919, true), g = s._g.get(s._a.get(s.hero.id).group);
  g.wood = 0;
  for (const id of g.members) if (s._a.get(id).job === 'wood') s._a.get(id).job = 'gather';
  s.hero.build = { g: g.id, k: 'granary' };
  inspect(s);
}
{
  const s = start(12919);
  const ford = s.places.find(p => p.kind === 'ford');
  s.hero.found = { ['p' + ford.id]: s.tick };
  s.springs.forEach(o => { o.dry = true; });
  inspect(s);
}
{
  const s = start(12919), a = s._a.get(s.hero.id), g = s._g.get(a.group);
  s._a.get(g.leader).master = 'wood';
  g.fields.push({ owner: a.id, assart: true });
  s.tick = 117;
  M.step(s);
  inspect(s);
  const ask = s.hero.asks.find(q => q.k === 'season');
  send(s, { kind: 'answer', args: { ask: ask.id, opt: 'serve' } });
  M.step(s);
  inspect(s);
}
for (const k of ['canvass/answer', 'canvass/work', 'field/work', 'haul/haul', 'guide/guide', 'field/answer', 'learn/answer', 'roof/work', 'learn/work', 'kinbread/kinbread', 'wed/wed', 'dole/dole', 'dig/dig', 'roof/answer','word/oathkeep','favor/favor','feast/feast','look/look']) assert.ok(tested.has(k), k);

// Inspect the same island with and without daily reads. In particular, a chief's
// building proposals used to count town lots again on each read of the season.
function readEveryDay(seed, chief, days) {
  const s = M.newWorld(seed, {});
  for (let i = 0; i < 360; i++) M.step(s);
  const h = s.agents.find(a => a.age >= 18 && s._g.get(a.group)?.home && (s._g.get(a.group).leader === a.id) === chief);
  M.setHero(s, h.id);
  const one = copy(s), two = copy(s);
  for (const t of [one, two]) send(t, { kind: 'decide', args: { on: true } });
  for (let i = 0; i < days && !one.hero.dead; i++) {
    for (const t of [one, two]) {
      if (i === 0) for (const rule of ['repeat', 'orders', 'foreman', 'guests', 'share', 'lodge', 'noLoan', 'aid'])
        M.queueDayIntent(t, { day: t.tick, id: rule, revision: 1, kind: 'daylife', args: { by: h.id, rule,
          ...(['aid', 'lodge'].includes(rule) ? { limit: 2 } : {}) } });
      if (t === two) { M.heroChances(t); M.heroDaylife(t); }
      for (const x of M.heroAsks(t).asks) M.queueDayIntent(t, { day: t.tick, id: 'a' + x.id, revision: 1,
        kind: 'answer', args: { ask: x.id, opt: x.def } });
      M.step(t);
    }
    if (i % 30 === 29) assert.ok(M.serialize(one) === M.serialize(two), 'чтение изменило мир ' + seed + ' на дне ' + (i + 1));
  }
}
readEveryDay(20838, true, 60);
console.log('На уме — проверены команды', [...tested].join(', '));
