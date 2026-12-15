// КМ11.3 «Тайны на местности»: место узнаёшь, только придя. Сначала npm run build.
// Запуск: node tools/find-check.mjs [островов] [лет] [--old=путь/к/старому/sim.cjs]
// Острова 5000 + 7919·i, с 3-го года. Герой — первый взрослый не глава самой большой деревни. Проверяем:
// — сначала герой знает только места у дома; остальные на карте безымянны (placeFound = false);
// — «Сходить посмотреть» к ближайшему неизвестному месту: место найдено, у него есть имя и что о нём видно/говорят,
//   герой вернулся усталым; вторая дорога в тот же день — отказ; дальше дня пути — отказ с причиной;
// — найденное остаётся найденным; письмо и список берут слова из findView;
// — чтение списков мир не меняет; restore даёт тот же мир; с --old мир без героя побайтно как в старой сборке.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const oldArg = process.argv.find(x => x.startsWith('--old='));
const OLD = oldArg ? require(resolve(oldArg.slice(6))) : null;
const nums = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number);
const ISL = nums[0] || 3, YEARS = nums[1] || 2;
const hash = (M, S) => createHash('md5').update(M.serialize(S)).digest('hex');
let n = 0;
const queue = (S, kind, args) => { const id = `fd${++n}`; assert.ok(SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }), `${kind} не встал в очередь`); return id; };
const act = (S, kind, args) => { const id = queue(S, kind, args); SIM.step(S); return SIM.dayIntentView(S, id).result; };
const answerAll = S => { for (const x of SIM.heroAsks(S).asks) act(S, 'answer', x.k === 'season' ? { ask: x.id, opt: x.def, keep: true } : { ask: x.id, opt: x.def }); };
const T = { scenes: 0, home: 0, all: 0, looks: 0, found: 0, tired: 0, twice: 0, far: 0, kinds: {}, old: 0, tales: 0 }, lines = [];

for (let i = 0; i < ISL; i++) {
  const seed = 5000 + 7919 * i, S = SIM.newWorld(seed, {});
  while (S.tick < 360 * 3) SIM.step(S);
  const g0 = S.groups.filter(x => x.home && !x.dead && x.members.length >= 5).sort((p, q) => q.members.length - p.members.length || p.id - q.id)[0];
  if (!g0) continue;
  const a = g0.members.map(id => S._a.get(id)).filter(m => m && m.id !== g0.leader && m.age >= 20 && m.age <= 50).sort((p, q) => p.id - q.id)[0];
  if (!a) continue;
  SIM.setHero(S, a.id); act(S, 'decide', { on: true }); answerAll(S);
  T.scenes++;
  const V0 = SIM.findView(S, 99);
  T.home += V0.total; T.all += V0.all;
  // the map: a place is named only once found
  for (const p of S.places || []) assert.equal(SIM.placeFound(S, p.id), V0.list.some(f => f.key === 'p' + p.id), `${seed}: «${p.name}» на карте — только если найдено`);
  const end = S.tick + YEARS * 360;
  while (S.tick < end && S._a.has(a.id)) {
    answerAll(S);
    const near = SIM.findNear(S, 6), x = near.find(z => z.can), far = near.find(z => !z.can);
    if (!x) { for (let d = 0; d < 30; d++) SIM.step(S); continue; }
    const h0 = hash(SIM, S); SIM.findView(S); SIM.findNear(S); assert.equal(hash(SIM, S), h0, `${seed}: чтение тайн не меняет мир`);
    const B = SIM.restore(SIM.serialize(S));
    // two roads on one day: the second is refused
    const id1 = queue(S, 'look', { by: a.id, x: x.x, y: x.y }), id2 = queue(S, 'look', { by: a.id, x: x.x + 1, y: x.y });
    SIM.step(S); SIM.step(B);
    const r = SIM.dayIntentView(S, id1).result, r2 = SIM.dayIntentView(S, id2).result;
    if (!r.ok) { lines.push(`${seed}: не сходили: ${r.why}`); for (let d = 0; d < 30; d++) SIM.step(S); continue; }
    T.looks++;
    assert.ok(!r2.ok && /одна дорога/.test(r2.why), `${seed}: вторая дорога за день — отказ: ${r2.why}`); T.twice++;
    assert.ok(S.hero.found[x.key] != null, `${seed}: сходили к месту — оно найдено (${x.key})`); // the same day may have brought it already
    T.found += r.found.length;
    const e1 = S._a.get(a.id).energy, e0 = B._a.get(a.id).energy;
    assert.ok(e1 < e0, `${seed}: вернулся усталым (${e0.toFixed(3)} → ${e1.toFixed(3)})`); T.tired++;
    const V = SIM.findView(S, 99), f = V.list.find(z => z.key === x.key);
    assert.ok(f && f.name && f.lines.length && f.lines.every(l => l && !/undefined|NaN/.test(l)), `${seed}: у находки есть имя и слова: ${JSON.stringify(f)}`);
    T.kinds[f.kind] = (T.kinds[f.kind] || 0) + 1;
    if (f.kind === 'old') { T.old++; if (f.lines.some(l => /говорят/.test(l))) T.tales++; }
    if (x.key[0] === 'p') assert.ok(SIM.placeFound(S, +x.key.slice(1)), `${seed}: после похода место названо на карте`);
    if (T.looks <= 6) lines.push(`${seed}: ${String(x.km).replace('.', ',')} км ${x.dir} → ${f.name} (${f.word}): ${f.lines.join(' ')}`);
    if (far && !T.far) {
      const rf = act(S, 'look', { by: a.id, x: far.x, y: far.y });
      assert.ok(!rf.ok && /далеко|сухого пути/.test(rf.why), `${seed}: дальше дня пути — отказ: ${rf.why}`); T.far++;
    }
    for (let d = 0; d < 20; d++) { answerAll(S); SIM.step(S); }
  }
  // restore gives the same world
  { const snap = SIM.serialize(S), A = SIM.restore(snap), B2 = SIM.restore(snap); for (let d = 0; d < 30; d++) { SIM.step(A); SIM.step(B2); } assert.equal(hash(SIM, A), hash(SIM, B2), `${seed}: restore`); }
}
for (const l of lines) console.log('  ' + l);
console.log(`find: островов ${T.scenes}: у дома знали ${T.home} из ${T.all}; походов ${T.looks}, найдено ${T.found}, устал ${T.tired}, вторая дорога отказана ${T.twice}, далёкая отказана ${T.far}; по видам ${JSON.stringify(T.kinds)}; следов Прежних ${T.old} (со сказаниями ${T.tales})`);
assert.ok(T.looks >= ISL && T.home < T.all, 'походы были, и не всё известно с порога');

if (OLD) {
  for (let i = 0; i < ISL; i++) {
    const A = SIM.newWorld(5000 + 7919 * i, {}), B = OLD.newWorld(5000 + 7919 * i, {});
    for (let d = 0; d < 360 * 5; d++) { SIM.step(A); OLD.step(B); }
    assert.equal(hash(SIM, A), hash(OLD, B), `${5000 + 7919 * i}: мир без героя как в старой сборке`);
  }
  console.log(`find: мир без героя побайтно как в старой сборке (${ISL} × 5 лет)`);
}
console.log('find: ok');
