// КМ11.4 «Узнать построенное»: постройка говорит, чья она герою; деревня помнится такой, какой он её видел по годам.
// Сначала npm run build. Запуск: node tools/built-check.mjs [лет] [--old=путь/к/старому/sim.cjs]
// Сид 305922: герой — глава самой большой деревни и на совете сезона берёт «стройку», когда она есть. Проверяем:
// — дни, когда он глава, записаны (H.ruled); общие постройки этих дней — «при вас»;
// — постройка по его исполненному распоряжению — «по вашему слову»; своя изба — «ваша изба» / «ваш длинный дом»;
// — у героя не главы нет ни «при вас», ни «по вашему слову» (сид 5000);
// — деревня помнится по одному снимку в год; новое с первого года видно;
// — чтение мир не меняет; restore даёт тот же мир; с --old мир без героя побайтно как в старой сборке.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mapOrder } from './by-map.mjs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const oldArg = process.argv.find(x => x.startsWith('--old='));
const OLD = oldArg ? require(resolve(oldArg.slice(6))) : null;
const YEARS = +(process.argv.slice(2).find(x => /^\d+$/.test(x)) || 6);
const hash = (M, S) => createHash('md5').update(M.serialize(S)).digest('hex');
let n = 0;
const act = (S, kind, args) => { const id = `bt${++n}`; assert.ok(SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }), `${kind} не встал в очередь`); SIM.step(S); return SIM.dayIntentView(S, id).result; };
const answerAll = (S, pick) => { for (const x of SIM.heroAsks(S).asks) { const ks = x.opts.map(o => o[0]); const opt = pick && pick(x, ks) || x.def; act(S, 'answer', x.k === 'season' ? { ask: x.id, opt, keep: true } : { ask: x.id, opt }); } };
const lines = [];

// 1. the hero chief
{
  const S = SIM.newWorld(305922, {});
  const g0 = S.groups.filter(g => g.members.length >= 8).sort((a, b) => b.members.length - a.members.length || a.id - b.id)[0], hid = g0.leader;
  SIM.setHero(S, hid); act(S, 'decide', { on: true });
  while (S.tick < YEARS * 360 && S._a.has(hid)) { answerAll(S, (x, ks) => x.k === 'season' && ks.includes('build') ? 'build' : null); if (S.tick % 90 === 40) { const m = mapOrder(SIM, S); if (m) act(S, 'raise', m); } SIM.step(S); }
  const H = S.hero, a = S._a.get(hid), g = S._g.get(a.group);
  assert.ok(H.ruled && H.ruled.length && H.ruled.some(r => r.g === g0.id && r.to - r.from > 360), 'дни главы записаны');
  const h0 = hash(SIM, S);
  const V = g.builds.map(b => ({ b, v: SIM.builtView(S, g.id, b.id) }));
  const ruled = r => H.ruled.some(x => x.g === g.id && r >= x.from && r <= x.to);
  for (const { b, v } of V) {
    assert.ok(v && v.line && !/undefined|NaN/.test(v.line), `строка постройки: ${JSON.stringify(v)}`);
    const common = !(b.owner && b.owner.type === 'family');
    if (common && ruled(b.built)) assert.ok(/при вас|когда вы были главой|по вашему слову/.test(v.line), `при главе-герое: ${v.line}`);
    if (!ruled(b.built)) assert.ok(!/при вас|когда вы были главой/.test(v.line), `не при нём: ${v.line}`);
  }
  const done = (H.orders || []).filter(O => O.k === 'build' && O.st === 'done' && O.g === g.id && O.bk !== 'field' && O.bk !== 'fboat');
  let word = 0;
  for (const O of done) {
    const hit = V.find(({ b }) => b.kind === O.bk && b.built >= O.begun && b.built <= O.end);
    if (hit) { assert.match(hit.v.line, O.folk ? /по вашему почину/ : /по вашему слову/, `распоряжение «${O.what}» — по вашему слову`); word++; }
  }
  const house = a.house != null && g.houses.find(h => h.id === a.house);
  if (house && house.owner === a.id) { const hv = SIM.builtHouseView(S, g.id, house.id); assert.match(hv.mine, /^ваш/, `своя изба: ${hv.line}`); lines.push(`изба: ${hv.line}`); }
  const sv = SIM.seenView(S, g.id);
  assert.ok(sv && sv.years.length >= Math.min(YEARS, 12) - 1, `деревня по годам: ${sv && sv.years.length}`);
  assert.equal(new Set(sv.years.map(y => y.y)).size, sv.years.length, 'один снимок в год');
  assert.equal(hash(SIM, S), h0, 'чтение не меняет мир');
  for (const { v } of V.filter(x => x.v.mine).slice(0, 4)) lines.push(v.line);
  lines.push(`«${g.name}»: ${sv.years.map(y => `${y.y}: ${y.n} чел., ${y.houses} изб, ${y.works.length} общих`).join(' | ')}; появились: ${sv.fresh.join(', ')}`);
  console.log(`built: глава ${YEARS} лет: построек ${V.length}, «ваших» ${V.filter(x => x.v.mine).length}, по исполненному слову ${word} из ${done.length}; деревень увидено ${Object.keys(H.seenG).length}`);
  const snap = SIM.serialize(S), A = SIM.restore(snap), B = SIM.restore(snap); for (let d = 0; d < 30; d++) { SIM.step(A); SIM.step(B); } assert.equal(hash(SIM, A), hash(SIM, B), 'restore');
}
// 2. a hero who never ruled
{
  const S = SIM.newWorld(5000, {}); while (S.tick < 360 * 3) SIM.step(S);
  const g0 = S.groups.filter(x => x.home && x.members.length >= 5).sort((p, q) => q.members.length - p.members.length || p.id - q.id)[0];
  const a = g0.members.map(id => S._a.get(id)).find(m => m.id !== g0.leader && m.age >= 20);
  SIM.setHero(S, a.id); act(S, 'decide', { on: true });
  for (let d = 0; d < 360 * 2; d++) { answerAll(S); SIM.step(S); }
  if (!(S.hero.ruled || []).length) {
    for (const g of S.groups) for (const b of g.builds || []) { const v = SIM.builtView(S, g.id, b.id); assert.ok(!/при вас|по вашему слову|когда вы были главой/.test(v.line), `не глава: ${v.line}`); }
    console.log(`built: не глава: ни «при вас», ни «по вашему слову»; деревень увидено ${Object.keys(S.hero.seenG || {}).length}`);
  }
}
for (const l of lines) console.log('  ' + l);
if (OLD) {
  for (const seed of [305922, 5000]) {
    const A = SIM.newWorld(seed, {}), B = OLD.newWorld(seed, {});
    for (let d = 0; d < 360 * 5; d++) { SIM.step(A); OLD.step(B); }
    assert.equal(hash(SIM, A), hash(OLD, B), `${seed}: мир без героя как в старой сборке`);
  }
  console.log('built: мир без героя побайтно как в старой сборке (2 × 5 лет)');
}
console.log('built: ok');
