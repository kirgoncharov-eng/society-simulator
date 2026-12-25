// КМ10.5 «После потери власти»: свергнутого героя спрашивают, что дальше; карточка показывает, что стало с его делами.
// Сначала npm run build. Запуск: node tools/fall-check.mjs [--old=путь/к/старому/sim.cjs]
// Герой — глава самой большой деревни. Деревня им недовольна (это поставлено проверкой: каждый месяц все, кроме пятерых
// верных, верят не ему, а самому честолюбивому), а переворот поднимает сам мир по своему правилу; герой выходит спорить и
// проигрывает. Раньше ждали переворота на одном мире, и сид приходилось искать заново после каждой правки вопросов.
// Проверка сама перебирает миры, пока не найдёт такой, где у свергнутого есть все четыре ответа. Проверяем:
// — после переворота мир не бросает кости за героя (не уводит верных сам), а спрашивает «что дальше»; вопрос
//   останавливает время;
// — каждый ответ делает то, что обещает: остаться — герой в своей деревне, новый глава к нему теплеет; уйти к другу —
//   семья в деревне друга (или отказ с причиной); увести своих — герой во главе новой деревни с верными; готовить
//   возвращение — цель «вернуть власть» открыта, верные теплеют, новый глава холодеет;
// — после ответа «остаться» или «готовить возвращение» сразу приходит вопрос о деле на сезон: «вы больше не глава»;
// — без ответа — «остаться», с пометкой «само»;
// — карточка «После власти» показывает нового главу, долю до и после, распоряжения героя и сколько верных осталось;
// — serialize/restore посреди вопроса даёт тот же мир; с --old мир без героя побайтно как в старой сборке.
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const M = require('../dist/sim.cjs');
const oldPath = (process.argv.find(x => x.startsWith('--old=')) || '').slice(6);
const SEED = +((process.argv.find(x => x.startsWith('--seed=')) || '--seed=305973').slice(7));
const md5 = s => createHash('md5').update(s).digest('hex');
let qn = 0;
const q = (S, kind, a) => assert.ok(M.queueDayIntent(S, { id: 'f' + ++qn, day: S.tick, revision: 1, kind, args: a }));
const answerAll = (S, seen, skip) => { for (const x of M.heroAsks(S).asks) if (!seen.has(x.id) && !(skip && skip(x))) { seen.add(x.id); q(S, 'answer', x.k === 'season' ? { ask: x.id, opt: x.def, keep: true } : { ask: x.id, opt: x.def }); } };

// Герою дают выстоять («Без вас — не вы», 58-will): он выходит говорить, и жребий бывает разный. Берём тот, при котором его не послушали.
const lost = (S, x) => { const snap = M.serialize(S); for (let n = 0; n < 80; n++) { const W = M.restore(snap); W.hero.chN = n; q(W, 'answer', { ask: x.id, opt: 'stand' }); M.step(W); const f = M.heroAsks(W).asks.find(y => y.k === 'fall'); if (f) return [W, f]; } return null; };
let S, seen, hid, fall = null, worlds = 0, falls = 0;
for (let i = 0; i < 70 && !fall; i++) {
  S = M.newWorld(SEED + i * 7, {}); seen = new Set();
  for (let d = 0; d < 60; d++) M.step(S);
  const g0 = S.groups.filter(g => g.home && !g.dead && g.members.length >= 10 && S._a.get(g.leader)).sort((a, b) => b.members.length - a.members.length || a.id - b.id)[0]; if (!g0) continue;
  worlds++; S.noTales = true; // the coup is the world's own: a tale (Ш8) would turn it another way
  hid = g0.leader; M.setHero(S, hid); q(S, 'decide', { on: true }); M.step(S);
  const cur = g0.members.map(id => S._a.get(id)).filter(m => m && m.id !== hid && m.id !== S._a.get(hid).spouse && m.age >= 18), ch = cur.slice().sort((a, b) => b.ambition - a.ambition || a.id - b.id)[0];
  const loyal = new Set(cur.filter(m => m !== ch).sort((a, b) => (b.trust[hid] || 0) - (a.trust[hid] || 0) || a.id - b.id).slice(0, 5));
  for (const end = S.tick + 3 * 360; S.tick < end && !fall && S._a.has(hid) && !S.hero.dead && g0.leader === hid && S._a.has(ch.id) && ch.group === g0.id;) {
    if (S.tick % 30 === 0) for (const m of cur) if (S._a.has(m.id)) { const mine = loyal.has(m); m.trust[hid] = mine ? 0.7 : -0.5; if (m !== ch) m.trust[ch.id] = mine ? -0.2 : 0.7; }
    const x = M.heroAsks(S).asks.find(y => y.k === 'will' && ['rise', 'priest'].includes(y.what) && !seen.has(y.id)), r = x && lost(S, x); if (r) { seen.add(x.id); [S, fall] = r; break; }
    answerAll(S, seen, y => y.k === 'fall'); M.step(S); fall = M.heroAsks(S).asks.find(y => y.k === 'fall') || null;
  }
  if (fall) falls++;
  if (fall && fall.opts.length < 4) fall = null; // all four answers are wanted
}
console.log(`fall: миров ${worlds}, переворотов ${falls}`);
assert.ok(fall, 'переворот случился и герой спрошен');
const a0 = S._a.get(hid), g = S._g.get(fall.g2);
assert.equal(a0.group, g.id, 'мир не увёл героя сам');
assert.equal(S.groups.filter(x => x.leader === hid).length, 0, 'мир не поставил героя во главе новой деревни');
assert.ok(!fall.side, 'вопрос после падения останавливает время');
const opts = fall.opts.map(o => o[0]);
console.log(`fall: переворот на ${fall.t}-й день: ${fall.title} — ${fall.why.join('; ')}`);
console.log(`fall: ответы: ${fall.opts.map(o => `${o[0]} «${o[1]}»`).join(', ')}`);
assert.deepEqual([...opts].sort(), ['back', 'friend', 'lead', 'stay'], 'есть все четыре ответа');
const snap = M.serialize(S);
// restore in the middle of the question gives the same world
{ const A = M.restore(snap), B = M.restore(snap); for (let d = 0; d < 60; d++) { M.step(A); M.step(B); } assert.equal(md5(M.serialize(A)), md5(M.serialize(B)), 'restore посреди вопроса'); }

const play = opt => {
  const W = M.restore(snap), s2 = new Set(seen); s2.add(fall.id);
  const L1 = W._a.get(fall.who), trust0 = L1 ? (L1.trust[hid] || 0) : 0;
  if (opt) q(W, 'answer', { ask: fall.id, opt });
  const kinds = [];
  for (let d = 0; d < (opt ? 5 : 40); d++) { for (const x of M.heroAsks(W).asks) if (!s2.has(x.id)) kinds.push([x.k, (x.why || []).join(' · ')]); answerAll(W, s2); M.step(W); }
  const a = W._a.get(hid), F = M.heroFall(W);
  return { W, a, L1: W._a.get(fall.who), trust0, F, kinds };
};
const out = {};
for (const opt of [...opts, null]) {
  const { W, a, L1, trust0, F, kinds } = play(opt), k = opt || 'само';
  if (opt === 'stay' || opt === 'back') assert.ok(kinds.some(([kk, w]) => kk === 'season' && /больше не глава/.test(w)), `${k}: сразу после ответа — вопрос о деле на сезон: «вы больше не глава деревни»`);
  assert.ok(F, `${k}: карточка «После власти» есть`);
  if (opt === 'stay' || opt == null) {
    assert.equal(a.group, g.id, `${k}: герой в своей деревне`);
    assert.ok((L1.trust[hid] || 0) > trust0, `${k}: новый глава теплеет`);
    assert.equal(F.opt, 'stay');
  }
  if (opt === 'friend') assert.ok(a.group === fall.g3 || (a.group === g.id && F.opt === 'stay'), 'уйти к другу: в деревне друга или отказ');
  if (opt === 'lead') {
    const ng = W._g.get(a.group);
    assert.ok(ng && ng.id !== g.id && ng.leader === hid && ng.members.length >= 4, 'увести своих: герой во главе новой деревни');
  }
  if (opt === 'back') {
    assert.equal(a.group, g.id, 'готовить возвращение: герой остаётся');
    assert.ok((a.goals || []).some(x => x.k === 'power' && !x.end), 'цель «вернуть власть» открыта');
    assert.ok((L1.trust[hid] || 0) < trust0, 'новый глава холодеет');
  }
  out[k] = `${W._g.get(a.group).name}${W._g.get(a.group).leader === hid ? ' (глава)' : ''}`;
  if (opt === 'stay') console.log(`fall: «После власти»: глава теперь ${F.now}; доля ${Math.round(F.take * 100)}% → ${Math.round(F.takeNow * 100)}%; распоряжений ${F.orders.length}${F.orders.length ? ` (${F.orders.map(o => `${o.what}: ${o.word}`).join('; ')})` : ''}; при вас построено ${F.yours.length}${F.yours.length ? ` (${F.yours.map(b => `${b.word} — ${b.state}`).join(', ')})` : ''}; верных ${F.loyal}`);
}
console.log(`fall: где герой после ответа: ${Object.entries(out).map(([k, v]) => `${k} → ${v}`).join(', ')}`);
// the late answer is the default, marked
{ const { W } = play(null); assert.ok((W.stats.asks || {}).fall_stay_late >= 1, 'без ответа — «остаться», с пометкой «само»'); }

if (oldPath) {
  const O = require(oldPath.startsWith('/') ? oldPath : process.cwd() + '/' + oldPath);
  for (const seed of [5000, 52514]) {
    const run = X => { const W = X.newWorld(seed, {}); for (let d = 0; d < 10 * 360; d++) X.step(W); return md5(X.serialize(W)); };
    assert.equal(run(M), run(O), `мир без героя побайтно прежний, сид ${seed}`);
  }
  console.log(`fall: мир без героя побайтно как в ${oldPath}`);
}
console.log('fall: ok');
