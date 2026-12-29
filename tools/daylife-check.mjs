// Ш6. Each policy branch starts from the same morning as its manual control.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const M = createRequire(import.meta.url)('../dist/sim.cjs');
const next = (s, n = 1) => { for (let i = 0; i < n; i++) M.step(s); };
const copy = s => M.restore(M.serialize(s));
function queue(s, id, kind, args) {
  const key = 'q' + s.tick + '-' + id;
  assert.ok(M.queueDayIntent(s, { id: key, day: s.tick, revision: 1, kind, args }), kind);
  return key;
}
function policy(s, args, ok = true) {
  const id = queue(s, 'policy', 'daylife', { by: s.hero.id, ...args });
  next(s);
  const r = M.dayIntentView(s, id).result;
  assert.equal(r.ok, ok, JSON.stringify(r));
  if (!ok) assert.match(r.why, /[а-я]/);
}
function start(seed) {
  const s = M.newWorld(seed, {});
  next(s, 30);
  assert.ok(!s.hero && !s.daylife);
  const h = s.agents.find(a => a.age >= 18 && a.age < 36 && s._g.get(a.group)?.home && s._g.get(a.group).leader !== a.id);
  M.setHero(s, h.id);
  queue(s, 'decide', 'decide', { on: true });
  next(s);
  return s;
}
const inc = (counts, k) => counts[k] = (counts[k] || 0) + 1;
const typical = ['repeat', 'orders', 'foreman', 'guests', 'share', 'lodge', 'noLoan', 'aid'];
// by hand he answers what the rules would: bread to a hungry neighbour while two measures a season last
const given = new Map();
function bread(s, auto) {
  if (!s.hero.task) return 'b'; // the rules speak only for a season with a task
  const k = `${s.seed}:${auto}:${s.hero.task.key}`, a = s._a.get(s.hero.id), n = given.get(k) || 0;
  if (n + 1 > 2 || a.wealth < 1) return 'b';
  given.set(k, n + 1); return 'a';
}
function play(s, auto, counts) {
  if (auto) for (const rule of typical) queue(s, rule, 'daylife', { by: s.hero.id, rule,
    ...(rule === 'aid' || rule === 'lodge' ? { limit: 2 } : {}) });
  const scenes = [];
  for (let i = 0; i < 720 && !s.hero.dead; i++) {
    next(s);
    const asks = M.heroAsks(s).asks;
    for (const x of asks) {
      inc(counts.asks, x.k);
      if (x.k === 'case') inc(counts.cases, x.c);
      if (!x.side) inc(counts.stops, x.k);
      if (x.k === 'scene') scenes.push([s.tick, x.title, x.opts]);
      const opt = x.k === 'lodge' ? (x.rent <= 2 ? 'yes' : 'no') : x.k === 'ryadIn' ? 'yes' : x.k === 'case' && x.c === 'hungry' ? bread(s, auto) : x.def;
      queue(s, 'answer' + x.id, 'answer', { ask: x.id, opt });
    }
    for (const x of s.hero.daylife?.pending || []) assert.notEqual(x.k, 'scene');
    counts.days++;
  }
  return scenes;
}
function measure() {
  const init = () => ({ days: 0, asks: {}, cases: {}, stops: {} });
  const manual = init(), auto = init();
  const seeds = [5000, 12919, 20838, 28757, 36676, 44595, 52514, 60433];
  for (const seed of seeds) {
    const s = start(seed);
    const one = copy(s), two = copy(s);
    const plain = play(one, false, manual), ruled = play(two, true, auto);
    assert.equal(one.hero.daylife, undefined);
    assert.equal(two.rng, one.rng, 'world dice on island ' + seed);
    assert.deepEqual(two.stats.asks, one.stats.asks, 'same answers on island ' + seed);
    // two answers of one morning may be heard in another order: the sum is the same, the last binary digit need not be
    const folk = w => w.agents.map(a => [a.id, +a.wealth.toFixed(9), Object.fromEntries(Object.entries(a.trust).map(([k, v]) => [k, +v.toFixed(9)]))]);
    assert.deepEqual(folk(two), folk(one));
    assert.deepEqual(ruled, plain, 'scene days, lines and options on island ' + seed);
  }
  const annual = c => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v * 360 / manual.days]));
  assert.equal(manual.days, auto.days);
  for (const [mode, counts] of [['вручную', manual], ['уклад', auto]])
    console.log('В год —', mode, 'вопросы', annual(counts.asks), 'остановки', annual(counts.stops), 'всего дней', counts.days);
  assert.ok(auto.stops.season <= manual.stops.season / 3);
  assert.ok(auto.stops.scene > 0);
}

// Isolated requests below use ordinary season resolvers with controlled actors and offers.
// The paired runs above only use player commands.
const base = start(5000), by = base.hero.id;
next(base);
const first = M.heroAsks(base).asks.find(x => x.k === 'season');
queue(base, 'work', 'answer', { ask: first.id, opt: 'serve' });
next(base);
assert.equal(base.hero.task.k, 'serve');
function request(s, c, fields = {}) {
  const x = { id: ++s.hero.askId, t: s.tick, until: s.tick + 7, k: 'case', c,
    opts: [['a', 'Согласиться'], ['b', 'Отказать']], def: 'b', title: c, ...fields };
  s.hero.asks.push(x);
  return x;
}
{
  const s = copy(base);
  policy(s, { by: 33, rule: 'repeat' }, false);
  policy(s, { rule: 'aid', limit: -1 }, false);
  policy(s, { duty: 'work', who: by }, false);
  assert.equal(s.hero.daylife, undefined);
  policy(s, { rule: 'aid', limit: 1 });
  const a = s._a.get(by);
  a.wealth = 12;
  for (const who of [33, 34]) request(s, 'hungry', { who });
  const control = copy(s);
  delete control.hero.daylife;
  for (const [i, x] of control.hero.asks.filter(x => x.c === 'hungry').entries()) queue(control, 'reply' + i, 'answer', { ask: x.id, opt: i ? 'b' : 'a' });
  next(control); next(s);
  for (const id of [by, 33, 34]) {
    const m = s._a.get(id), n = control._a.get(id);
    assert.equal(m.wealth, n.wealth);
    assert.deepEqual(m.trust, n.trust);
    assert.deepEqual(m.bonds, n.bonds);
  }
  assert.equal(s.rng, control.rng);
  const loaded = copy(s);
  next(loaded, 114 - loaded.tick); next(s, 114 - s.tick);
  assert.ok(M.serialize(s) === M.serialize(loaded), 'save and resume in mid-season');
  const before = M.serialize(s), view = M.heroDaylife(s);
  assert.equal(view.season.given, 1);
  assert.deepEqual(view.season.lines.map(x => x.opt), ['a', 'b']);
  assert.ok(view.season.changes.length && view.season.changes.every(m => Math.abs(m.towardHero) || Math.abs(m.towardThem)));
  view.season.changes[0].name = '?'; view.season.lines[0].text = '?'; view.rules[0].on = true;
  assert.ok(M.serialize(s) === before, 'detached view');
  assert.equal(s.hero.daylife.current.given, 0);
}
{
  const s = copy(base);
  policy(s, { rule: 'repeat' });
  next(s, 114 - s.tick);
  assert.equal(s.hero.daylife.pending[0].k, 'season');
  assert.ok(!M.heroAsks(s).asks.some(x => x.k === 'season'));
  const direct = copy(s);
  next(direct);
  const restored = copy(s);
  next(restored);
  assert.ok(M.serialize(direct) === M.serialize(restored), 'save during pending answer');
  const p = M.prepareDay(s);
  queue(s, 'off', 'daylife', { by, rule: 'repeat', off: true });
  const cancelled = M.commitPreparedDay(s, p.end);
  assert.ok(M.heroAsks(cancelled).asks.some(x => x.k === 'season'), 'cancel after forecast');
  assert.equal(direct.hero.task.k, 'serve');
}
{
  const s = copy(base);
  policy(s, { rule: 'aid', limit: 1 });
  policy(s, { duty: 'yard', who: 32 });
  assert.equal(M.daylifeBusy(s, 32), true);
  policy(s, { duty: 'build', who: 32 }, false);
  s._a.get(by).wealth = 12;
  request(s, 'hungry', { who: 34 });
  const runs = [1, 0].map(v => {
    const w = copy(s), m = w._a.get(32);
    m.skill = 1; m.norm = m.coop = v; m.ambition = 1 - v; m.trust[by] = v;
    next(w);
    const line = M.heroDaylife(w).current.at(-1);
    assert.equal(line.by, 32);
    return line;
  });
  assert.deepEqual(runs.map(x => x.opt), ['a', 'b']);
  assert.notEqual(runs[0].why, runs[1].why);
  policy(s, { duty: 'yard', off: true });
  assert.equal(M.daylifeBusy(s, 32), false);
  policy(s, { duty: 'work', who: 32 });
  const m = s._a.get(32);
  m.skill = 1; m.norm = m.coop = 0; m.ambition = 1; m.trust[by] = -0.6;
  s._a.get(by).energy = 1;
  request(s, 'order', { g2: 47, pay: 3 });
  const manual = copy(s);
  delete manual.hero.daylife;
  queue(manual, 'accept', 'answer', { ask: manual.hero.askId, opt: 'a' });
  next(manual); next(s);
  const line = M.heroDaylife(s).current.at(-1);
  assert.equal(line.taken, 0.5, JSON.stringify(line));
  assert.equal(s.rng, manual.rng);
  assert.equal(m.wealth, manual._a.get(32).wealth + line.taken);
  assert.equal(s._a.get(by).wealth, manual._a.get(by).wealth - line.taken);
  m.health = -1; m.age = 99;
  next(s, 3);
  assert.equal(M.daylifeBusy(s, 32), false);
  assert.ok(M.heroDaylife(s).current.some(x => x.by === 32 && /снято/.test(x.text)));
}
{
  const s = copy(base);
  policy(s, { rule: 'sell' });
  s.hero.logs = 20; s._a.get(36).wealth = 30;
  request(s, 'leaderLogs', { who: 36, opts: [['b','Оставить'], ['c','Продать']] });
  const control = copy(s);
  delete control.hero.daylife;
  next(s); next(control);
  assert.equal(s.hero.logs, control.hero.logs - 3);
  assert.equal(s._g.get(37).wood, control._g.get(37).wood + 3);
  assert.equal(s._a.get(by).wealth, control._a.get(by).wealth + 1);
  assert.equal(s._a.get(36).wealth, control._a.get(36).wealth - 1);
}
console.log('Ш6 — правила, лимит, ручной ответ, отмена, управляющие, продажа и сохранение прошли');
measure();
