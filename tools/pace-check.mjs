// The rhythm of «Сто зим» (docs/HERO.md, Фаза А): node tools/pace-check.mjs [жизней=3] [лет=6] [первых годов=8] [--seed=5000]
// Whole lives are played by the curious player of tools/whole-life.mjs, and their days are counted:
// 1. any thirty days hold three stops at most, a year nine (a tenth only to break a long silence) — trouble apart (illness, death, war, fire, hunger);
// 2. no silence is longer than 130 days (a chapter he has begun himself, a winter, a voyage or the five evenings of a courtship, is no silence), but for mourning and a hamlet of five;
// 3. what came of an answer holds the clock only at a turn of life (H.last1.turn), never after an ordinary one;
// 4. requests that wait aside are a handful a season, not a heap;
// 5. the first year differs from life to life: the sea and the stones do not come to everybody in the same month, and the
//    first evenings are about the work he has chosen;
// 6. the budget is part of the world: saved and loaded it goes on the same, and a world without a hero has none.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { wholeLife, rhythm } from './whole-life.mjs';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs');
const nums = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number), N = nums[0] ?? 3, YEARS = nums[1] ?? 6, FIRST = nums[2] ?? 8, SEED = +((process.argv.find(x => x.startsWith('--seed=')) || '--seed=5000').slice(7));
const TURNS = new Set(['death', 'exile', 'power', 'chapter', 'loss']);
let answers = 0, held = 0;
for (let i = 0; i < N; i++) {
  const L = wholeLife(SEED + 7919 * i, YEARS), q = rhythm(L), w = `остров ${L.seed}`, own = L.days.filter(d => /^(зима|море|девять дней|пять вечеров)$/.test(d.k)).map(d => [d.t - L.t0, 1, 9]), dead = L.days.filter(d => d.k === 'смерть').map(d => d.t - L.t0);
  // silences: from one thing that mattered to the next. Not counted: a hamlet of five and fewer (there is nobody to come), the mourning and the first days of an heir
  const P = [[0, 0, 9], ...[...q.stops, ...own].sort((x, y) => x[0] - y[0])]; let small = 0; q.gap = 0;
  for (let k = 1; k < P.length; k++) { const d = P[k][0] - P[k - 1][0]; if (dead.some(t => t >= P[k - 1][0] && t <= P[k][0])) continue; if (L.days.some(x => x.t - L.t0 > P[k - 1][0] && x.t - L.t0 < P[k][0] && x.n < 6)) small = Math.max(small, d); else q.gap = Math.max(q.gap, d); }
  console.log(`${w}: остановок по годам ${q.years.join(' ')} (без бед ${q.calm.join(' ')}); тишина ${q.gap} дн.${small > q.gap ? ` (в хуторе ${small})` : ''}; тесный месяц ${q.month} (без бед ${q.monthCalm}); сбоку ${q.side.join(' ')}; «Дальше» ${L.next.all} ${JSON.stringify(L.next.turns)}`);
  assert.ok(q.monthCalm <= 3, `${w}: в тесный месяц ${q.monthCalm} остановок без бед`);
  // a tenth stop of a year comes only to break a long silence
  for (const [y, n] of q.calm.entries()) { const l = q.stops.filter(x => !x[1] && Math.floor(x[0] / 360) === y), late = l.filter((x, k) => k >= 9 && x[0] - (q.stops.filter(z => z[0] < x[0]).at(-1) || [0])[0] < 75); assert.ok(n <= 9 || n === 10 && !late.length, `${w}: в ${y}-м году ${n} остановок без бед`); }
  for (const [y, n] of q.years.slice(0, -1).entries()) assert.ok(n >= 4 || small > 75 || dead.length, `${w}: в ${y}-м году всего ${n} остановок`);
  assert.ok(q.gap <= 130, `${w}: тишина ${q.gap} дней`); for (const n of q.side) assert.ok(n <= 30, `${w}: просьб сбоку ${n} за год`);
  assert.equal(L.next.plain, 0); for (const k in L.next.turns) assert.ok(TURNS.has(k), `${w}: карточка «Дальше» без причины: ${k}`);
  const A = L.days.filter(d => d.stop === 1 && d.did); answers += A.length; held += L.next.all;
  // the state goes through a save
  const S = L.S; if (S.hero && !S.hero.dead) { const P = SIM.restore(SIM.serialize(S)), Q = SIM.restore(SIM.serialize(S)); assert.deepEqual(SIM.heroPace(P), SIM.heroPace(S)); for (let d = 0; d < 40; d++) { SIM.step(P); SIM.step(Q); } assert.equal(SIM.serialize(P), SIM.serialize(Q), `${w}: счёт остановок не пережил сохранение`); }
}
if (N) { assert.ok(held < answers * 0.25, `итог держит часы после ${held} из ${answers} ответов`); console.log(`итог держит часы после ${held} из ${answers} ответов`); }
// the first year
const seen = {}, early = {}, themes = new Set(); let lives = 0, work = 0, first = 0; const WHO = ['young', 'family', 'chief'];
for (let i = 0; i < FIRST; i++) {
  const L = wholeLife(SEED + 1301 * (i + 1), 1, 'warm', WHO[i % 3]); if (!L) continue; lives++; const F = rhythm(L).first; for (const k of new Set(F.map(x => x[1]))) seen[k] = (seen[k] || 0) + 1; for (const x of F) if (x[0] < 120) early[x[1]] = (early[x[1]] || 0) + 1;
  const two = L.days.filter(d => d.stop === 1 && (d.k === 'сцена' || d.k === 'case')).slice(0, 2); first += two.length; for (const d of two) themes.add((d.key || d.title).split('.')[0].replace(/[А-ЯЁ][а-яё]+/g, '#').slice(0, 24));
}
if (FIRST) {
  console.log(`первый год (${lives}): море ${seen['sea.fire'] || 0}, раньше 120-го дня ${early['sea.fire'] || 0}; камни ${seen['stones.first'] || 0}; разных начал ${themes.size}: ${[...themes].join(', ')}`);
  assert.ok((early['sea.fire'] || 0) <= lives * 0.3, 'море зовёт всех в первые месяцы'); assert.ok((seen['sea.fire'] || 0) <= lives * 0.75, 'море приходит в первый год почти ко всем');
  assert.ok((seen['stones.first'] || 0) <= lives * 0.6, 'камни приходят в первый год почти ко всем'); assert.ok(themes.size >= Math.min(4, lives), `первые вечера одинаковы: ${[...themes]}`);
}
// nobody's world: no count, no scenes
{ const S = SIM.newWorld(SEED, {}); for (let d = 0; d < 60; d++) SIM.step(S); assert.equal(SIM.heroPace(S), null); assert.ok(!/"halts"|"sides"|"stopW"/.test(SIM.serialize(S)), 'у мира без героя счёт остановок'); }
console.log('pace: ok');
