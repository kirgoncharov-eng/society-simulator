// ИВ8: сводка живой проверки — node tools/playtest-summary.mjs <папка или файлы записей .json> [ответы.csv] [--out=сводка.md]
//      node tools/playtest-summary.mjs --demo   (проверка самой сводки на придуманных записях; в npm test)
// Записи пишет игра, открытая с ?playtest=КОД (src/ui/99z-playtest.js). Ответы — таблица ведущего (docs/PLAYTEST.md),
// одна строка на игрока. Из записи считается то, что видно со стороны:
// - ИВ6: через сколько минут игрок сам начал первое дело: приказ с карточки человека, из «Моего дела», с панели героя
//   (не ответ в окне совета или вопроса);
// - ИВ3: запуски времени не рукой игрока после его же паузы (должно быть 0); запуски, которые игрок сам погасил за 3 секунды
//   (похоже на нечаянные — ведущий сверяет с видео); решения, которые решились сами, пока игрок не ответил;
// - СХ: остановки, которые сделала игра, на 10 минут;
// - ИВ7: что игрок выбрал на экране смерти (продолжить, ждать малого, закончить) и сколько игровых дней прожил потом.
// Из ответов — то, что нельзя увидеть в записи: история героя (события, имена), ответ про дело без меню, «где я?»,
// понял ли перемотку, объяснение решения родителя. Где запись и ведущий считают одно и то же, видны оба числа.
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const OWN = new Set(['карточка', 'моё дело', 'панель героя', 'карта', 'верх', 'ящик']); // a deed the player began himself
const BY_HAND = b => b && (b.camp === 'go' || b.camp === 'ff' || b.camp === 'pause' || b.key === 'Пробел');
const min = ms => Math.round(ms / 6000) / 10;

// one record → what it shows
export function measure(J) {
  const L = J.log || [];
  const heroes = L.filter(r => r[1] === 'hero');
  const first = heroes.find(r => r[2].id != null);
  const t0 = first ? first[0] : 0, end = J.ms || (L.length ? L[L.length - 1][0] : 0);
  const out = { code: J.code, model: J.model, minutes: min(end - t0), hero: first ? first[2].name : null };
  // ИВ6
  const own = L.find(r => r[1] === 'order' && r[0] >= t0 && OWN.has(r[2].from && r[2].from.area));
  const anyOrder = L.find(r => r[1] === 'order' && r[0] >= t0);
  out.firstOwnDeed = own ? min(own[0] - t0) : null; out.firstOwnDeedWhat = own ? own[2].label : null;
  out.firstAnyOrder = anyOrder ? min(anyOrder[0] - t0) : null;
  // ИВ3
  const times = L.filter(r => r[1] === 'time' && r[0] >= t0);
  let held = false, notHand = 0, undone = 0;
  for (let i = 0; i < times.length; i++) {
    const [at, , x] = times[i];
    if (x.on && held && !BY_HAND(x.by)) notHand++;
    if (x.on && !x.ff) { const nx = times[i + 1]; if (nx && !nx[2].on && nx[0] - at < 3000 && BY_HAND(nx[2].by)) undone++; }
    if (!x.on) held = !!x.held && BY_HAND(x.by); else held = false;
  }
  out.startsNotByHand = notHand; out.startsUndone = undone;
  out.lateDecisions = L.filter(r => r[1] === 'decided' && r[0] >= t0 && r[2].late).length;
  out.decisions = L.filter(r => r[1] === 'decided' && r[0] >= t0).length;
  // СХ: a stop the game made — not opened by a press a moment before
  const clicks = L.filter(r => r[1] === 'click' || r[1] === 'key').map(r => r[0]);
  const gameStops = L.filter(r => r[1] === 'stop' && r[0] >= t0 && !clicks.some(c => c <= r[0] && r[0] - c < 1000));
  out.gameStops = gameStops.length; out.stopsPer10 = out.minutes > 0 ? Math.round(gameStops.length / out.minutes * 100) / 10 : null;
  // ИВ7: the death, the choice, the life after
  const death = heroes.find((r, i) => i > 0 && r[2].id == null && heroes[i - 1][2].id != null);
  if (death) {
    const after = L.filter(r => r[0] > death[0]);
    const pick = after.find(r => r[1] === 'click' && r[2].data && (r[2].data['hero-heir'] || r[2].data['hero-wait'] || r[2].data['hero-end']));
    out.death = { at: min(death[0] - t0), tick: death[2].tick };
    out.choice = !pick ? 'не выбрал' : pick[2].data['hero-end'] ? 'закончить' : pick[2].data['hero-wait'] ? 'ждать малого' : 'продолжить';
    const heir = after.find(r => r[1] === 'hero' && r[2].id != null);
    const ticks = after.filter(r => (r[1] === 'pulse' || r[1] === 'time' || r[1] === 'asks' || r[1] === 'decided') && r[2].tick != null).map(r => r[2].tick);
    out.heirDays = heir ? Math.max(0, ...ticks, heir[2].tick) - heir[2].tick : 0;
    out.heirMinutes = heir ? min(end - heir[0]) : 0;
  }
  return out;
}

// the leader's table: a simple CSV with a header (comma or semicolon); «да/нет», numbers, text in quotes
export function readCsv(text) {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter(l => l.trim() && !l.startsWith('#'));
  if (!lines.length) return [];
  const sep = (lines[0].match(/;/g) || []).length > (lines[0].match(/,/g) || []).length ? ';' : ',';
  const cells = l => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { out.push(cur.trim()); cur = ''; } else cur += ch; } out.push(cur.trim()); return out; };
  const head = cells(lines[0]);
  return lines.slice(1).map(l => Object.fromEntries(cells(l).map((v, i) => [head[i], v])));
}
const yes = v => /^(да|yes|y|1|\+)$/i.test(String(v || '').trim());
const num = v => { const n = parseFloat(String(v || '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const has = v => v != null && String(v).trim() !== '';

// the acceptance of ИВ0–ИВ7, each: who counts, how many passed, the bar
export function summarize(logs, answers) {
  const M = logs.map(measure);
  const A = new Map(answers.map(r => [r.code, r]));
  const byCode = new Map(M.map(m => [m.code, m]));
  const codes = [...new Set([...M.map(m => m.code), ...answers.map(r => r.code)])].filter(Boolean);
  const rows = [];
  const crit = (id, what, bar, list, ok, need) => {
    const n = list.length, k = list.filter(ok).length;
    const pass = n === 0 ? 'нет данных' : need(k, n) ? 'прошло' : 'не прошло';
    rows.push({ id, what, bar, n, k, pass });
  };
  const sessA = codes.filter(c => (A.get(c)?.session || 'А').toUpperCase().replace('A', 'А') === 'А');
  const sessB = codes.filter(c => (A.get(c)?.session || '').toUpperCase().replace('B', 'Б') === 'Б' || byCode.get(c)?.death && !A.has(c));
  const ans = (c, k) => A.get(c) && A.get(c)[k];
  crit('ИВ0', 'противоречий на экране за 30 минут', 'у всех 0', sessA.filter(c => has(ans(c, 'iv0_contradictions'))), c => num(ans(c, 'iv0_contradictions')) === 0, (k, n) => k === n);
  crit('ИВ1', 'в истории героя 4+ события и 2+ имени, кроме супруга', 'у каждого', sessA.filter(c => has(ans(c, 'iv1_events'))), c => num(ans(c, 'iv1_events')) >= 4 && num(ans(c, 'iv1_names')) >= 2, (k, n) => k === n);
  crit('ИВ2', 'через 5 минут называет дело, помеху и попытку без меню', '4 из 5', sessA.filter(c => has(ans(c, 'iv2_no_menu'))), c => yes(ans(c, 'iv2_no_menu')), (k, n) => k / n >= 0.8);
  crit('ИВ3', 'за 10 минут ноль нечаянных запусков времени', 'у каждого', sessA.filter(c => has(ans(c, 'iv3_accidental')) || byCode.has(c)), c => (has(ans(c, 'iv3_accidental')) ? num(ans(c, 'iv3_accidental')) : byCode.get(c).startsNotByHand + byCode.get(c).startsUndone) === 0, (k, n) => k === n);
  crit('ИВ3', 'не больше одного потерянного решения', 'у каждого', sessA.filter(c => has(ans(c, 'iv3_lost')) || byCode.has(c)), c => (has(ans(c, 'iv3_lost')) ? num(ans(c, 'iv3_lost')) : byCode.get(c).lateDecisions) <= 1, (k, n) => k === n);
  crit('ИВ3', 'понимает, до какого места идёт перемотка', '7 из 8', sessA.filter(c => has(ans(c, 'iv3_ff_understood'))), c => yes(ans(c, 'iv3_ff_understood')), (k, n) => k / n >= 7 / 8);
  crit('ИВ4', 'за 10 минут не больше одного «где я?»', 'у каждого', sessA.filter(c => has(ans(c, 'iv4_where'))), c => num(ans(c, 'iv4_where')) <= 1, (k, n) => k === n);
  crit('ИВ4', 'на 10-й минуте показывает свой дом и жену', 'у каждого', sessA.filter(c => has(ans(c, 'iv4_home'))), c => yes(ans(c, 'iv4_home')), (k, n) => k === n);
  crit('ИВ6', 'первое своё дело меньше чем за 3 минуты', '4 из 5', sessA.filter(c => byCode.has(c)), c => byCode.get(c).firstOwnDeed != null && byCode.get(c).firstOwnDeed < 3, (k, n) => k / n >= 0.8);
  crit('ИВ7', 'добровольно играет за ребёнка ещё сезон', '6 из 10', sessB.filter(c => byCode.get(c)?.death || has(ans(c, 'iv7_season'))), c => has(ans(c, 'iv7_season')) ? yes(ans(c, 'iv7_season')) : byCode.get(c).choice !== 'закончить' && byCode.get(c).heirDays >= 90, (k, n) => k / n >= 0.6);
  crit('ИВ7', 'объясняет, как решение родителя изменило жизнь ребёнка', '7 из 10', sessB.filter(c => has(ans(c, 'iv7_explains'))), c => yes(ans(c, 'iv7_explains')), (k, n) => k / n >= 0.7);
  crit('ИВ7', 'называет конкретного человека и его поступок', '7 из 10', sessB.filter(c => has(ans(c, 'iv7_person'))), c => yes(ans(c, 'iv7_person')), (k, n) => k / n >= 0.7);
  return { M, rows, codes, A, sessA, sessB };
}

export function markdown({ M, rows, codes, A }) {
  const L = [], f = x => x == null ? '—' : String(x).replace('.', ',');
  L.push('# Сводка живой проверки «Игрок видит мир» (ИВ8)', '');
  L.push(`Записей: ${M.length}, игроков в таблице ведущего: ${A.size}. Модель мира: ${[...new Set(M.map(m => m.model))].join(', ') || '—'}.`, '');
  L.push('## Приёмка по шагам', '', '| Шаг | Что меряем | Планка | Прошло | Итог |', '|---|---|---|---|---|');
  for (const r of rows) L.push(`| ${r.id} | ${r.what} | ${r.bar} | ${r.n ? `${r.k} из ${r.n}` : '—'} | ${r.pass} |`);
  L.push('', '## По игрокам (из записи)', '', '| Код | Минут | Первое своё дело, мин | Запуски не рукой / погашенные | Решилось само | Остановок игры на 10 мин | Смерть героя → выбор, дней потом |', '|---|---|---|---|---|---|---|');
  for (const m of M) L.push(`| ${m.code} | ${f(m.minutes)} | ${f(m.firstOwnDeed)}${m.firstOwnDeedWhat ? ` (${m.firstOwnDeedWhat})` : ''} | ${m.startsNotByHand} / ${m.startsUndone} | ${m.lateDecisions} из ${m.decisions} | ${f(m.stopsPer10)} | ${m.death ? `${m.choice}, ${m.heirDays}` : '—'} |`);
  const quotes = codes.map(c => [c, A.get(c)?.quotes]).filter(([, q]) => has(q));
  if (quotes.length) { L.push('', '## Слова игроков', ''); for (const [c, q] of quotes) L.push(`- **${c}:** ${q}`); }
  L.push('', '## Решает автор', '',
    '1. Снимать ли заморозку с КМ12.2–КМ12.3 и нового контента.',
    '2. Пересматривать ли «мир без героя побайтно прежний», если ИВ1 и ИВ2 не прошли.',
    '', 'Открытые вопросы автору — в ROADMAP, ИВ8.');
  return L.join('\n') + '\n';
}

// --demo: three made-up players, the measures known in advance
function demo() {
  const rec = (code, log, ms) => ({ format: 'isleborn-playtest-v1', code, model: 'm96', ms, log });
  const click = (at, camp, extra = {}) => [at, 'click', { t: camp, area: 'время', data: { camp }, ...extra }];
  const P1 = rec('И1', [
    [0, 'start', {}], [1000, 'hero', { id: 5, name: 'Ава', tick: 0 }],
    [2000, 'time', { on: true, held: false, by: { t: 'Идти', camp: 'go' }, tick: 0 }],
    [60000, 'stop', { modal: 'council-scroll', tick: 30 }], [60000, 'time', { on: false, held: false, by: { t: 'игра' }, tick: 30 }],
    [65000, 'click', { t: 'Работать на общину', area: 'окно', data: { 'ask-opt': '1:work' } }],
    [65000, 'order', { kind: 'answer', label: 'совет', from: { area: 'окно' }, ok: true }],
    [70000, 'click', { t: 'Пауза', area: 'время', data: { camp: 'pause' } }], [70000, 'time', { on: false, held: true, by: { t: 'Пауза', camp: 'pause' }, tick: 31 }],
    [80000, 'time', { on: true, held: false, by: { t: 'Закрыть', area: 'окно' }, tick: 31 }], // after his own pause, not by his hand
    [100000, 'order', { kind: 'favor', label: 'помочь — Лейми', from: { area: 'карточка' }, ok: true }],
    [120000, 'time', { on: true, held: false, by: { t: 'Идти', camp: 'go' }, tick: 40 }], [121500, 'time', { on: false, held: true, by: { t: 'Пауза', camp: 'pause' }, tick: 41 }],
    [200000, 'decided', { label: 'x', late: true, tick: 60 }], [300000, 'decided', { label: 'y', late: false, tick: 90 }]
  ], 1801000);
  const P2 = rec('И2', [[0, 'start', {}], [500, 'hero', { id: 7, name: 'Бор', tick: 0 }], [400000, 'order', { kind: 'court', label: 'свататься', from: { area: 'моё дело' }, ok: true }]], 1800500);
  const P3 = rec('Б1', [
    [0, 'start', {}], [3000, 'hero', { id: 36, name: 'Мину', tick: 9630 }], [40000, 'pulse', { tick: 9660 }],
    [60000, 'hero', { id: null, tick: 9673 }], [60000, 'stop', { modal: 'dynasty', tick: 9673 }],
    [70000, 'click', { t: 'Продолжить жизнь за Венэл', area: 'окно', data: { 'hero-heir': '142' }, modal: 'dynasty' }],
    [70010, 'hero', { id: 142, name: 'Венэл', tick: 9673 }], [400000, 'pulse', { tick: 9780 }]
  ], 600000);
  const answers = readCsv(['code;session;iv0_contradictions;iv1_events;iv1_names;iv2_no_menu;iv3_accidental;iv3_lost;iv3_ff_understood;iv4_where;iv4_home;iv7_season;iv7_explains;iv7_person;quotes',
    'И1;А;0;5;2;да;;;да;0;да;;;;"Я хотел помочь Лейми, а время пошло само"', 'И2;А;1;3;1;нет;0;0;нет;2;нет;;;;', 'Б1;Б;;;;;;;;;;;да;да;'].join('\n'));
  const R = summarize([P1, P2, P3], answers);
  const [m1, m2, m3] = R.M;
  assert.equal(m1.firstOwnDeed, 1.7); assert.equal(m1.firstAnyOrder, 1.1); assert.equal(m2.firstOwnDeed, 6.7);
  assert.equal(m1.startsNotByHand, 1); assert.equal(m1.startsUndone, 1); assert.equal(m1.lateDecisions, 1); assert.equal(m1.decisions, 2);
  assert.equal(m1.gameStops, 1);
  assert.equal(m3.choice, 'продолжить'); assert.equal(m3.heirDays, 107); assert.ok(!m1.death);
  const row = (id, re) => R.rows.find(r => r.id === id && re.test(r.what));
  assert.deepEqual([row('ИВ6', /дело/).k, row('ИВ6', /дело/).n], [1, 2]);
  assert.deepEqual([row('ИВ3', /нечаянных/).k, row('ИВ3', /нечаянных/).n], [1, 2]); // И1: the log's 2, И2: the leader's 0
  assert.deepEqual([row('ИВ7', /сезон/).k, row('ИВ7', /сезон/).n, row('ИВ7', /сезон/).pass], [1, 1, 'прошло']);
  assert.equal(row('ИВ1', /истории/).pass, 'не прошло');
  assert.equal(row('ИВ5', /./), undefined);
  const md = markdown(R);
  assert.ok(md.includes('| И1 | 30 |') && md.includes('Я хотел помочь Лейми') && !/undefined|NaN/.test(md), md);
  console.log(`playtest-summary: демо — ${R.M.length} записи, ${R.rows.length} пунктов приёмки; меры сходятся`);
}

const main = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url); // imported by playtest-check: no command line
if (!main) { /* a library */ }
else if (process.argv.includes('--demo')) demo();
else {
  const args = process.argv.slice(2).filter(x => !x.startsWith('--'));
  const outArg = process.argv.find(x => x.startsWith('--out='));
  if (!args.length) { console.log('Использование: node tools/playtest-summary.mjs <папка или файлы записей> [ответы.csv] [--out=сводка.md]'); process.exit(1); }
  const files = args.flatMap(a => statSync(a).isDirectory() ? readdirSync(a).map(f => join(a, f)) : [a]);
  const logs = files.filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync(f, 'utf8'))).filter(j => j.format === 'isleborn-playtest-v1');
  const answers = files.filter(f => f.endsWith('.csv')).flatMap(f => readCsv(readFileSync(f, 'utf8')));
  const md = markdown(summarize(logs, answers));
  if (outArg) { writeFileSync(outArg.slice(6), md); console.log(`сводка: ${outArg.slice(6)}`); } else process.stdout.write(md);
}
