// КМ11.2 «Знакомства помнят»: встреча начинается с прошлого. Сначала npm run build.
// Запуск: node tools/past-check.mjs [островов] [--old=путь/к/старому/sim.cjs]
// Острова 5000 + 7919·i, 3-й год. Герой — первый взрослый не глава самой большой деревни. Проверяем:
// — обещание сходу: те, кого оно тронуло, при встрече начинают с него («Ты обещал …»), и в карточке оно первым;
// — визит к тому же человеку второй раз начинается с прошлого визита («Ты просил меня … на днях»);
// — помощь семье (КМ10.1): человек помнит её («Я помню, как ты нам помог …»);
// — слова при встрече — те, что карточка показала накануне; чтение карточки мир не меняет;
// — serialize/restore даёт тот же мир; с --old мир без героя побайтно как в старой сборке.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const oldArg = process.argv.find(x => x.startsWith('--old='));
const OLD = oldArg ? require(resolve(oldArg.slice(6))) : null;
const nums = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number);
const ISL = nums[0] || 3;
const hash = S => createHash('md5').update(SIM.serialize(S)).digest('hex');
let n = 0;
const act = (S, kind, args) => { const id = `pa${++n}`; assert.ok(SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }), `${kind} не встал в очередь`); SIM.step(S); return SIM.dayIntentView(S, id).result; };
const answerAll = S => { for (const x of SIM.heroAsks(S).asks) act(S, 'answer', x.k === 'season' ? { ask: x.id, opt: x.def, keep: true } : { ask: x.id, opt: x.def }); };
const T = { scenes: 0, promise: 0, again: 0, favor: 0, said: 0 }, lines = [];

for (let i = 0; i < ISL; i++) {
  const seed = 5000 + 7919 * i, S = SIM.newWorld(seed, {});
  while (S.tick < 360 * 3) SIM.step(S);
  const g0 = S.groups.filter(x => x.home && !x.dead && x.members.length >= 6).sort((p, q) => q.members.length - p.members.length || p.id - q.id)[0];
  if (!g0) continue;
  const a = g0.members.map(id => S._a.get(id)).filter(m => m && m.id !== g0.leader && m.age >= 20 && m.age <= 50).sort((p, q) => p.id - q.id)[0];
  if (!a) continue;
  SIM.setHero(S, a.id); act(S, 'decide', { on: true }); answerAll(S);
  T.scenes++;
  const visit = (o, check) => {
    const before = SIM.pastView(S, o.id), h0 = hash(S);
    SIM.pastView(S, o.id); assert.equal(hash(S), h0, `${seed}: чтение «Что было между вами» не меняет мир`);
    const r = act(S, 'guardian', { by: a.id, to: o.id });
    assert.ok(r.ok, `${seed}: визит к ${o.name}: ${r.why}`);
    if (before && before.said) { assert.equal(r.past, before.said, `${seed}: при встрече — то, что показала карточка`); T.said++; }
    else assert.ok(!r.past, `${seed}: без прошлого встреча начинается с дела`);
    if (check) check(r, before);
    return r;
  };
  const near = () => S._g.get(a.group).members.map(id => S._a.get(id)).filter(m => m && m !== a && m.age >= 18 && !m.war && !m.car && !m.scout && !m.pilgrim).sort((p, q) => p.id - q.id);

  // 1. a promise: its backers open with it
  const R = SIM.heroPromises(S), c = R && R.can && R.can[0];
  if (c) {
    const r = act(S, 'promise', { by: a.id, k: c.k });
    const P = S.hero.promises.find(p => p.k === c.k), B = r.ok && P.backers.map(id => S._a.get(id)).find(m => m && near().includes(m));
    if (B) {
      const V = SIM.pastView(S, B.id);
      assert.ok(V.list[0].k === 'promise' && /обещал/.test(V.said), `${seed}: обещание — первым в карточке ${B.name}: ${V.said}`);
      visit(B, x => { assert.match(x.past, /обещал/, `${seed}: ${B.name} начинает с обещания`); lines.push(`${seed}: ${B.name}: «${x.past}»`); });
      T.promise++; 
    }
  }
  // 2. the same man twice: the second meeting opens with the first
  const backers = new Set((S.hero.promises || []).flatMap(p => p.backers));
  const X = near().find(m => !backers.has(m.id) && !(S.hero.favors && S.hero.favors[m.id] != null));
  if (X) {
    visit(X);
    for (let d = 0; d < 20; d++) { answerAll(S); SIM.step(S); }
    visit(X, x => { assert.match(x.past, /просил.* под опеку/, `${seed}: второй визит к ${X.name} начинается с первого: ${x.past}`); lines.push(`${seed}: ${X.name}: «${x.past}»`); });
    T.again++;
  }
  // 3. a favour to a family: the man remembers it
  const F = SIM.heroFavors(S), fz = F && F.list && F.list.find(x => x.need && x.id !== (X && X.id));
  if (fz) {
    const r = act(S, 'favor', { by: a.id, to: fz.id });
    if (r.ok) {
      const V = SIM.pastView(S, fz.id);
      assert.ok(V.list.some(x => x.k === 'favor' && x.tone === 'warm'), `${seed}: помощь в «Что было между вами»`);
      T.favor++; lines.push(`${seed}: ${S._a.get(fz.id).name}: ${V.list.map(x => x.fact).join(' | ')}`);
    }
  }
  // restore gives the same world
  { const snap = SIM.serialize(S), A = SIM.restore(snap), B2 = SIM.restore(snap); for (let d = 0; d < 30; d++) { SIM.step(A); SIM.step(B2); } assert.equal(hash(A), hash(B2), `${seed}: restore`); }
}
// Разбор 2: a fight for power between the hero and a man is the first thing between them, both ways round
{
  const S = SIM.newWorld(5000, {});
  let found = null;
  for (let d = 0; d < 360 * 40 && !found; d++) {
    SIM.step(S);
    if (d % 30) continue;
    found = S.events.find(e => e.type === 'coup' && e.who && e.who.length >= 2 && S._a.has(e.who[0]) && S._a.has(e.who[1]) && S.tick - e.t < 360 * 5);
  }
  assert.ok(found, 'за 40 лет ни одного переворота с живыми сторонами');
  const lost = /проигрывает/.test(found.text);
  for (const [h, m] of [[found.who[0], found.who[1]], [found.who[1], found.who[0]]]) {
    const C = SIM.restore(SIM.serialize(S));
    assert.ok(SIM.setHero(C, h).ok !== false);
    C.hero.ev[found.id] = [C.tick, 'self'];
    const V = SIM.pastView(C, m);
    assert.ok(V && V.list[0].k === 'coup' && V.list[0].tone === 'cold', `${found.text}: в карточке первым не переворот: ${JSON.stringify(V && V.list[0])}`);
    assert.match(V.said, h === found.who[0] ? (lost ? /выходил.* против меня/ : /отнял.* власть/) : /Сход тогда/, `${found.text}: слова при встрече: ${V.said}`);
    lines.push(`переворот: ${C._a.get(m).name} — «${V.said}» (${V.list[0].fact})`);
  }
}
for (const l of lines) console.log('  ' + l);
console.log(`past: островов ${T.scenes}: обещание вспомнили ${T.promise}, второй визит с первого ${T.again}, помощь вспомнили ${T.favor}, слова совпали с карточкой ${T.said}`);
assert.ok(T.promise >= 1 && T.again >= 1, 'обещание и повторный визит встретились');

if (OLD) {
  for (let i = 0; i < ISL; i++) {
    const A = SIM.newWorld(5000 + 7919 * i, {}), B = OLD.newWorld(5000 + 7919 * i, {});
    for (let d = 0; d < 360 * 4; d++) { SIM.step(A); OLD.step(B); }
    assert.equal(hash(A), createHash('md5').update(OLD.serialize(B)).digest('hex'), `${5000 + 7919 * i}: мир без героя как в старой сборке`);
  }
  console.log(`past: мир без героя побайтно как в старой сборке (${ISL} × 4 года)`);
}
console.log('past: ok');
