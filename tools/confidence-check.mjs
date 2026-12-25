// Ш3. Use the same March morning in every branch. No private case files, no forced dice.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const M = createRequire(import.meta.url)('../dist/sim.cjs');
const initial = M.newWorld(4242, {});
const days = (s, n) => { for (let i = 0; i < n; i++) M.step(s); };
days(initial, 30);
assert.equal(initial.secretsP, undefined);
assert.equal(initial.rumors, undefined);
const village = initial.groups.filter(g => g.home).sort((a, b) => b.members.length - a.members.length)[0];
const [hero, friend, spouse, other, last] = village.members.filter(id => initial._a.get(id).age >= 16);
assert.equal(initial._a.get(friend).spouse, spouse);
const run = (s, kind, args, ok = true) => {
  const id = 'confidence-' + s.tick;
  assert.ok(M.queueDayIntent(s, { id, day: s.tick, revision: 1, kind, args }));
  M.step(s);
  const r = M.dayIntentView(s, id).result;
  assert.equal(r.ok, ok, JSON.stringify(r));
  if (!ok) assert.match(r.why, /[а-я]/i);
  return r;
};
M.setHero(initial, hero);
run(initial, 'decide', { on: true });
const grain = { k: 'grain', by: hero, to: friend, v: 3, days: 120 };
const publicWorld = M.restore(M.serialize(initial));
run(publicWorld, 'oath', { ...grain, open: true });
assert.equal(publicWorld.secretsP, undefined);
run(initial, 'oath', grain);
const id = initial.oaths[0].secretId, r = M.heroSecrets(initial)[0].rumor;
M.step(initial);
const ask = M.heroAsks(initial).asks.find(x => x.k === 'scene');
assert.ok(ask && ask.opts.length === 3);
assert.equal(ask.why.length, 3);
assert.ok(!JSON.stringify(ask).includes('{neighbor'));
const start = M.serialize(initial);
const choose = opt => {
  const s = M.restore(start);
  run(s, 'answer', { ask: ask.id, opt });
  return s;
};
const silence = s => s.oaths.find(x => x.k === 'silence');
const news = { by: hero, to: other, id };
const oath = { by: hero, to: friend, k: 'silence', secret: id, days: 7 };
{
  const s = choose('a');
  assert.equal(silence(s).st, 'open');
  assert.equal(M.heroSecrets(s)[0].silence, silence(s).id);
  run(s, 'oath', oath, false);
  run(s, 'oathkeep', { by: hero, id: silence(s).id, to: friend }, false);
  run(s, 'reveal', { ...news, by: friend }, false);
  run(s, 'reveal', { ...news, to: friend }, false);
  assert.equal(silence(s).st, 'open');
  const rng = s.rng;
  assert.ok(M.tell(s, friend, spouse, r).ok);
  assert.equal(s.rng, rng);
  assert.ok(M.hear(s, spouse, r));
  assert.ok(!M.knows(s, spouse, id));
  assert.equal(M.reveal(s, id, other, { from: spouse }).ok, false);
  assert.equal(silence(s).st, 'open', 'someone else spoke');
  const leak = run(s, 'reveal', news);
  assert.ok(M.knows(s, other, id));
  assert.equal(silence(s).st, 'broken');
  assert.equal(M.obsessOf(s, friend).k, 'grudge');
  const end = M.eventById(s, silence(s).endEv);
  assert.deepEqual(end.causes, [silence(s).ev, leak.ev]);
  assert.ok(M.eventById(s, leak.ev).causes.includes(s.oaths[0].ev));
  run(s, 'reveal', news, false);
  assert.equal(s._a.get(hero).oathsBroken, 1);
  const before = M.serialize(s);
  M.secretOf(s, hero)[0].knows.push(last);
  M.heroSecrets(s); M.hear(s, spouse, r); M.obsessOf(s, friend).strength = 0;
  M.heroRumors(s); M.heroOaths(s);
  assert.equal(M.serialize(s), before);
  days(s, 360);
  assert.ok(M.eventById(s, leak.ev));
  assert.ok(M.eventById(s, silence(s).ev));
}
{
  const s = choose('a');
  const copy = M.restore(M.serialize(s));
  for (const w of [s, copy]) {
    days(w, silence(w).due - w.tick);
    assert.equal(silence(w).st, 'open');
    M.step(w);
    assert.equal(silence(w).st, 'kept');
  }
  assert.equal(M.serialize(s), M.serialize(copy));
}
{
  const s = choose('b');
  assert.equal(silence(s), undefined);
  assert.equal(M.secretOf(s, hero)[0].knows.length, 3);
  const silent = M.restore(start);
  days(silent, 6);
  assert.equal(silence(silent), undefined);
  assert.equal(M.secretOf(silent, hero)[0].knows.length, 2);
  const stale = M.restore(start);
  stale._a.get(friend).scout = { t: 10 };
  assert.equal(M.reveal(stale, id, friend, { from: hero }).ok, false);
  delete stale._a.get(friend).scout;
  assert.ok(M.reveal(stale, id, other, { from: hero }).ok);
  M.step(stale);
  assert.equal(M.heroScenes(stale).open.length, 0);
  assert.equal(M.heroScenes(stale).done[0].st, 'gone');
}
{
  const s = choose('c');
  run(s, 'oath', { ...oath, secret: 999 }, false);
  run(s, 'oath', { ...oath, to: last }, false);
  run(s, 'oath', oath);
  run(s, 'tell', { ...news, id: r });
  assert.equal(silence(s).st, 'broken');
  assert.equal(M.knows(s, other, id), false);
  assert.equal(M.tell(s, other, last, r).ok, true);
  assert.equal(M.hear(s, last, r).from, other);
  assert.equal(M.tell(s, last, other, r).ok, false);
  M.setHero(s, last);
  M.step(s);
  assert.deepEqual(M.heroSecrets(s), []);
  assert.deepEqual(M.heroScenes(s).done, [], 'heir cannot read private scenes');
  assert.equal(M.heroRumors(s)[0].from, other);
  assert.ok(!M.knowsEv(s, s.oaths[0].ev));
  assert.equal(M.reveal(s, id, last, { from: hero }).ok, true);
  assert.equal(M.heroSecrets(s)[0].from, hero);
}
{
  const s = choose('a');
  const a = s._a.get(hero);
  a.health = -1; a.age = 99;
  days(s, 5);
  assert.ok(!s._a.has(hero));
  assert.equal(silence(s).st, 'void');
  assert.equal(M.reveal(s, id, other, { from: hero }).ok, false);
  assert.ok(M.knows(s, friend, id));
  M.setHero(s, last, 'heir');
  assert.deepEqual(M.heroSecrets(s), []);
  assert.deepEqual(M.heroScenes(s).done, [], 'heir cannot read private scenes');
  assert.ok(!M.knowsEv(s, s.oaths[0].ev), 'no inherited private conversation');
  assert.ok(M.reveal(s, id, other, { from: friend }).ok);
}
{
  const s = choose('c'), before = M.serialize(s);
  const copies = ['grudge', 'loyalty'].map(k => {
    const w = M.restore(before);
    assert.ok(M.obsessSet(w, friend, k, hero, 1, w.oaths[0].ev));
    days(w, 60 - w.tick);
    return w;
  });
  const [angry, loyal] = copies;
  const report = M.hear(angry, spouse, r);
  assert.ok(report);
  assert.equal(M.hear(loyal, spouse, r), null);
  assert.notEqual(report.text, M.heroSecrets(angry)[0].text);
  assert.equal(angry.rng, loyal.rng);
  assert.equal(M.knows(angry, spouse, id), false);
  assert.equal(M.tell(angry, spouse, last, r).ok, true);
  assert.ok(!M.knows(angry, last, id));
  console.log('Факт:', M.heroSecrets(angry)[0].text, '→ слух:', report.text, '→ дальше:', M.hear(angry, last, r).text);
}
console.log('Ш3: три ответа, срок, чужой пересказ, нарушение, смерть, память, повтор и отдельная кость — ок');

// Full branch through player commands alone. A household retells a private offer during the month of silence.
{
  const s = M.newWorld(4209, {});
  days(s, 34);
  M.setHero(s, 31);
  run(s, 'decide', { on: true });
  run(s, 'oath', { k: 'grain', by: 31, to: 30, v: 3, days: 120 });
  M.step(s);
  const scene = w => M.heroAsks(w).asks.find(x => x.k === 'scene');
  run(s, 'answer', { ask: scene(s).id, opt: 'a' });
  days(s, 60 - s.tick);
  const y = scene(s);
  assert.equal(y.who, 32);
  assert.match(y.why.join(' '), /половину урожая/);
  assert.equal(M.knows(s, y.who, 1), false);
  console.log('Сид 4209, день 60:', ...y.why);
  for (const opt of ['a', 'b', 'c', 'timeout']) {
    const w = M.restore(M.serialize(s));
    if (opt === 'timeout') days(w, 5);
    else run(w, 'answer', { ask: y.id, opt });
    assert.equal(M.knows(w, y.who, 1), opt === 'a');
    assert.equal(w.rumors[0].heard.find(h => h.to === y.who).hushed != null, opt === 'b');
    assert.equal(silence(w).st, opt === 'a' ? 'broken' : 'open');
    days(w, 70 - w.tick);
    assert.equal(silence(w).st, opt === 'a' ? 'broken' : 'kept');
    assert.equal(M.heroScenes(w).done.length, 2);
  }
}

// A single listener is the bridge to another household. Branch after the same question, with no dice overrides.
{
  const s = M.newWorld(4391, {});
  s.noTales = true; // only the news travels here: a tale would change who trusts whom by day 180
  days(s, 34);
  M.setHero(s, 76);
  run(s, 'decide', { on: true });
  run(s, 'oath', { k: 'grain', by: 76, to: 78, v: 3, days: 120 });
  M.step(s);
  const scene = w => M.heroAsks(w).asks.find(x => x.k === 'scene');
  run(s, 'answer', { ask: scene(s).id, opt: 'a' });
  days(s, 60 - s.tick);
  assert.equal(scene(s).who, 80);
  const branches = ['b', 'c'].map(opt => {
    const w = M.restore(M.serialize(s));
    run(w, 'answer', { ask: scene(w).id, opt });
    days(w, 180 - w.tick);
    assert.equal(silence(w).st, 'kept');
    return w.rumors[0].heard.map(h => [h.t, h.from, h.to]);
  });
  assert.deepEqual(branches[0], [[60, 78, 80]]);
  assert.deepEqual(branches[1].slice(0, 2), [[60, 78, 80], [150, 80, 83]]); // and from there on only by those who have heard it
  branches[1].forEach(([t, from], i, L) => assert.ok(!i || L.slice(0, i).some(h => h[2] === from && h[0] < t), 'the news came from one who had not heard it'));
  console.log('Сид 4391, день 180. Весть после окрика и после молчания:', branches);
}

// Optional incidence study. One opening per seed, no selection for a dramatic outcome.
if (process.argv.includes('--sample')) {
  const count = { islands: 0, first: 0, sealed: 0, told: 0, distorted: 0, asked: 0 };
  for (let seed = 4200; seed < 4320; seed++) {
    const s = M.newWorld(seed, {});
    days(s, 34);
    count.islands++;
    const home = s.groups.filter(g => g.home).sort((a, b) => b.members.length - a.members.length)[0];
    const [to, by, witness] = (home?.members || []).filter(id => s._a.get(id).age >= 16);
    if (witness == null) continue;
    M.setHero(s, by);
    run(s, 'decide', { on: true });
    if (!s._a.has(by)) { console.log('Герой умер до разговора', seed, by); continue; }
    run(s, 'oath', { by, to, k: 'grain', v: 3, days: 120 });
    M.step(s);
    const first = s.scenes?.open.find(c => c.key === 'confidence.sack');
    if (!first) continue;
    count.first++;
    run(s, 'answer', { ask: first.ask, opt: 'a' });
    if (!silence(s)) continue;
    count.sealed++;
    days(s, 60 - s.tick);
    if (s.rumors[0].heard.length) count.told++;
    if (s.rumors[0].heard.some(h => h.version)) count.distorted++;
    if (s.scenes.open.some(c => c.key === 'confidence.price')) count.asked++;
  }
  console.log('Сиды 4200–4319 к дню 60', count);
}
