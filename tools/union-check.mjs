// КМ12.1 «Договор союза»: вклад, выгода, общий сбор, право выйти.
// Сначала npm run build. Запуск: node tools/union-check.mjs [островов] [лет] [--old=путь/к/старому/sim.cjs]
// На каждом острове мир идёт без героя, пока у какой-нибудь деревни не будет двух союзов; её глава становится героем и
// зовёт в договор всех союзников, на которых страница говорит «согласятся». Проверяем:
// — кому страница пророчит отказ, тот отказывает с теми же словами; кому согласие — тот входит;
// — каждый сезон каждая деревня договора кладёт свою долю; сбор не уходит в минус и сходится: положено − выдано − возвращено;
// — голодный амбар кормит сбор (хотя бы раз на всех островах), и это видно в летописи;
// — выбывший союзник забирает своё, причина словами; герой выводит свою деревню — договор кончается, остаток дома;
// — чтение не меняет мир; restore даёт тот же мир; с --old мир без героя побайтно как в старой сборке.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const oldArg = process.argv.find(x => x.startsWith('--old='));
const OLD = oldArg ? require(resolve(oldArg.slice(6))) : null;
const nums = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number);
const ISLES = nums[0] || 6, YEARS = nums[1] || 4;
const SEEDS = [305922, 5000, 7, 42, 1234, 99, 2026, 31337, 11, 808, 4242, 65537].slice(0, ISLES);
const hash = (M, S) => createHash('md5').update(M.serialize(S)).digest('hex');
let n = 0;
const act = (S, kind, args) => { const id = `un${++n}`; assert.ok(SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }), `${kind} не встал в очередь`); SIM.step(S); return SIM.dayIntentView(S, id).result; };
const answerAll = S => { for (const x of SIM.heroAsks(S).asks) act(S, 'answer', x.k === 'season' ? { ask: x.id, opt: x.def, keep: true } : { ask: x.id, opt: x.def }); };
const T = { isles: 0, asked: 0, agreed: 0, refused: 0, levies: 0, help: 0, out: 0, ended: 0, members: 0 };
const lines = [];
const sum = o => Object.values(o).reduce((s, v) => s + v, 0);

for (const seed of SEEDS) {
  const S = SIM.newWorld(seed, {});
  let g0 = null;
  for (let d = 0; d < 360 * 15 && !g0; d++) {
    SIM.step(S);
    if (d % 30) continue;
    g0 = S.groups.find(g => g.home && !g.dead && S._a.get(g.leader) && S.alliances.filter(x => (x.a === g.id || x.b === g.id) && [x.a, x.b].every(id => S._g.get(id) && !S._g.get(id).dead && S._g.get(id).home)).length >= 2) || null;
  }
  if (!g0) { console.log(`union: ${seed}: за 15 лет ни у кого двух союзов`); continue; }
  T.isles++;
  const hid = g0.leader; SIM.setHero(S, hid); act(S, 'decide', { on: true });
  const h0 = hash(SIM, S); const V0 = SIM.unionView(S); assert.equal(hash(SIM, S), h0, 'чтение не меняет мир');
  assert.ok(V0.can && V0.offers.length >= 2, `глава видит союзников: ${JSON.stringify(V0).slice(0, 200)}`);
  // one the page says would refuse a big share is asked for it first: he refuses with the page's words
  const hi = V0.offers.find(o => !o.will.high.ok);
  if (hi) { const r = act(S, 'pact', { by: hid, op: 'join', g: hi.g, share: 'high' }); T.asked++; T.refused++; assert.ok(!r.ok && hi.will.high.why.every(x => r.why.includes(x)), `отказ «${hi.name}» не теми словами: ${r.why} / ${hi.will.high.why}`); lines.push(`отказ: ${r.why}`); assert.equal(S.hero.union, undefined, 'отказ не заключает договора'); }
  for (const o of V0.offers) {
    const w = o.will.low; T.asked++;
    const r = act(S, 'pact', { by: hid, op: 'join', g: o.g, share: 'low' });
    if (!S._a.has(hid) || S._g.get(S._a.get(hid).group) !== g0 || g0.leader !== hid) break;
    if (w.ok) { assert.ok(r.ok, `страница обещала согласие «${o.name}», а вышло: ${r.why}`); T.agreed++; }
    else { assert.ok(!r.ok && w.why.every(x => r.why.includes(x)), `отказ «${o.name}» не теми словами: ${r.why} / ${w.why}`); T.refused++; lines.push(`отказ: ${r.why}`); }
  }
  const U = S.hero.union;
  if (!U) { console.log(`union: ${seed}: никто не согласился`); continue; }
  T.members += U.gs.length;
  const ev0 = S.evId;
  let levy = 0, last = -1, full = 0;
  const maxPot = (S, U) => U.gs.reduce((s, id) => s + S._g.get(id).members.length, 0) * 1.5 + U.gs.reduce((s, id) => s + S._g.get(id).treasury, 0) * 0.08 + 50;
  const until = Math.max((YEARS + 2) * 360, S.tick + YEARS * 360); // a treaty signed late has its years too
  while (S.tick < until && S._a.has(hid) && U.ended === undefined) {
    answerAll(S); SIM.step(S);
    if (U.levy !== undefined && U.levy !== last) { last = U.levy; levy++; if (U.notes[U.notes.length - 1].text.startsWith('Сбор полон')) full++; else for (const id of U.gs) assert.ok(U.paid[id] > 0 || S._g.get(id).treasury <= 0.1, `«${id}» не положила свою долю`); }
    assert.ok(U.pot <= maxPot(S, U) + 1e-9, 'сбор не копится сверх нужного');
    assert.ok(U.pot >= -1e-9, 'сбор не в минусе');
    assert.ok(Math.abs(U.pot - (sum(U.paid) - sum(U.got) - sum(U.back) - (U.lost || 0))) < 0.5, `сбор сходится: ${U.pot} против ${sum(U.paid)} − ${sum(U.got)} − ${sum(U.back)}`);
  }
  T.levies += levy;
  const helps = S.events.filter(e => e.type === 'aid' && e.id > ev0 && /^Общий сбор кормит/.test(e.text));
  T.help += helps.length; if (helps[0]) lines.push(`${helps[0].text}. ${helps[0].why}`);
  const outs = U.notes.filter(x => x.k === 'out'); T.out += outs.length; for (const x of outs.slice(0, 1)) { lines.push(`выход: ${x.text}`); assert.ok(x.text.length > 20 && !/undefined|NaN/.test(x.text), x.text); }
  const V = SIM.unionView(S) || {}; // null once the hero is dead
  for (const m of V.members || []) assert.ok(!/undefined|NaN/.test(JSON.stringify(m)), JSON.stringify(m));
  // the hero takes his village out: the store comes home, the treaty ends
  const a = S._a.get(hid), g = a && S._g.get(a.group);
  if (U.ended === undefined && g && g.leader === hid && g.id === U.home) {
    const pot = U.pot, rests = Object.fromEntries(U.gs.map(id => [id, S._g.get(id).treasury]));
    const twin = SIM.restore(SIM.serialize(S)); SIM.step(twin); // the same day without leaving: what the store loses by itself (eating, spoiling) is not the treaty's doing
    const r = act(S, 'pact', { by: hid, op: 'leave', g: g.id });
    assert.ok(r.ok, r.why); assert.notEqual(U.ended, undefined, 'договор кончился');
    assert.ok(U.pot === 0 && U.gs.length === 0, 'сбор роздан');
    assert.ok(Object.keys(rests).every(id => S._g.get(+id).treasury >= Math.min(rests[id], (twin._g.get(+id) || { treasury: 0 }).treasury) - 3), 'каждый забрал своё');
    lines.push(`конец: ${U.notes[U.notes.length - 1].text}; в сборе было ${pot}`);
  }
  if (U.ended !== undefined) T.ended++;
  const snap = SIM.serialize(S), A = SIM.restore(snap), B = SIM.restore(snap); for (let d = 0; d < 30; d++) { SIM.step(A); SIM.step(B); } assert.equal(hash(SIM, A), hash(SIM, B), 'restore');
  console.log(`union: ${seed}: «${g0.name}» звала ${V0.offers.length}, в договоре ${Object.keys(U.join).length} деревни; сборов ${levy} (полон ${full}), сбор кормил ${helps.length}, выбыли ${outs.length}`);
}
assert.ok(T.isles >= Math.min(4, ISLES), `островов с договором: ${T.isles}`);
assert.ok(T.agreed >= T.isles, 'на каждом острове хоть один союзник согласился');
assert.ok(T.levies >= T.isles * YEARS * 2, `сборы идут каждый сезон: ${T.levies}`);
if (ISLES >= 6) assert.ok(T.help >= 1, 'хоть раз сбор накормил голодных');
console.log(`union: ${T.isles} островов × ${YEARS} лет: звали ${T.asked}, согласились ${T.agreed}, отказали ${T.refused} (слова совпали со страницей); сборов ${T.levies}, сбор кормил ${T.help} раз, выбыли ${T.out}, договор распущен героем ${T.ended}`);
for (const l of lines.slice(0, 10)) console.log('  ' + l);
if (OLD) {
  for (const seed of SEEDS.slice(0, 2)) {
    const A = SIM.newWorld(seed, {}), B = OLD.newWorld(seed, {});
    for (let d = 0; d < 360 * 5; d++) { SIM.step(A); OLD.step(B); }
    assert.equal(hash(SIM, A), hash(OLD, B), `${seed}: мир без героя как в старой сборке`);
  }
  console.log('union: мир без героя побайтно как в старой сборке (2 × 5 лет)');
}
console.log('union: ok');
