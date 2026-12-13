// С1.2: проверка ответной услуги на сцене 5000 / день 220 (Роха 64 рубит лес на избу, Миро 66 один готовит общее поле).
// Пока движок С1.1 (#200) не пишет S.hero.fieldHelp сам, проверка кладёт тестовую запись так, как её отдаст движок:
// в день работы, до вечера героя. Собственную рубку героя в день помощи эта проверка не уменьшает: это часть С1.1.
// Запуск: npm run build && node tools/help-back-check.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const sim = require('../dist/sim.cjs');

const HERO = 64, MIRO = 66, DAYS = 16;
function scene() {
  const w = sim.newWorld(5000);
  while (w.tick < 210) sim.step(w);
  sim.setHero(w, HERO);
  const send = (kind, args) => sim.queueDayIntent(w, { id: kind + w.tick, day: w.tick, revision: 1, kind, args });
  send('decide', { on: true });
  while (w.tick < 220) {
    const q = sim.heroAsks(w).asks[0];
    if (q) send('answer', { ask: q.id, opt: q.k === 'season' ? 'roof' : q.def, keep: true });
    sim.step(w);
  }
  return sim.serialize(w);
}
function answer(w) {
  const q = sim.heroAsks(w).asks[0];
  if (q) sim.queueDayIntent(w, { id: 'a' + w.tick, day: w.tick, revision: 1, kind: 'answer', args: { ask: q.id, opt: q.k === 'season' ? 'roof' : q.def, keep: true } });
}
// one branch: help (or none) on the first day, then the world runs on
function run(base, help, prep, cut) {
  const w = sim.restore(base);
  if (prep) prep(w);
  const g = w._g.get(w._a.get(MIRO).group), rows = [];
  let saved = null;
  for (let i = 0; i < DAYS; i++) {
    answer(w);
    if (i === 0 && help) w.hero.fieldHelp = { day: w.tick + 1, who: MIRO, ...help };
    const p0 = g.site ? g.site.prog : 0, l0 = w.hero.logs || 0;
    sim.step(w);
    const v = sim.helpBackView(w);
    rows.push({ day: w.tick, logs: +(w.hero.logs || 0).toFixed(3), dLogs: +((w.hero.logs || 0) - l0).toFixed(3),
      field: g.site ? +(g.site.prog - p0).toFixed(3) : null, miro: w._a.get(MIRO).job, state: v ? v.state : '-', why: v ? v.why : '' });
    if (cut === i) saved = sim.serialize(w);
  }
  return { w, rows, saved, end: sim.serialize(w) };
}

const base = scene();
const plain = run(base, null);
const helped = run(base, { minutes: 180, effort: 0.6 });
const short = run(base, { minutes: 20, effort: 0.1 });
const distrust = run(base, { minutes: 180, effort: 0.6 }, w => { w._a.get(MIRO).trust[HERO] = -0.3; });

const show = (name, r) => {
  console.log(`\n== ${name}`);
  for (const x of r.rows) console.log(`${x.day}\tвозов ${x.logs}\t+${x.dLogs}\tполе Миро +${x.field}\t${x.miro}\t${x.state}\t${x.why}`);
};
show('без помощи', plain); show('помощь 3 ч', helped); show('помощь 20 мин', short); show('Миро не верит', distrust);

let fail = 0;
const ok = (c, s) => { console.log((c ? 'ok   ' : 'FAIL ') + s); if (!c) fail++; };
console.log('\n== проверки');
const paidDay = helped.rows.find(x => /отработал/.test(x.why));
ok(!!paidDay, 'принятая помощь: Миро приходит в лес');
if (paidDay) {
  const p = plain.rows.find(x => x.day === paidDay.day);
  ok(paidDay.dLogs > p.dLogs, `в день отработки возов героя больше: ${paidDay.dLogs} против ${p.dLogs}`);
  ok(paidDay.field < p.field, `на поле Миро в этот день сделано меньше: ${paidDay.field} против ${p.field}`);
  ok(paidDay.day > 221, `отработка позже дня помощи (день ${paidDay.day})`);
}
const sumW = r => r.w._g.get(r.w._a.get(MIRO).group).wood;
const view = sim.helpBackView(helped.w);
ok(view && view.logs > 0 && view.logs <= 1, `в зачёт избы пошло срубленное: ${view && view.logs} воза`);
ok(/^thanks$/.test(sim.helpBackView(short.w).state), 'короткая помощь: благодарит, ничего не должен');
ok(sim.helpBackView(distrust.w).state === 'refused', 'нет доверия: помощь не принята, причина видна');
ok(!distrust.rows.some(x => /отработал/.test(x.why)), 'при отказе Миро в лес не приходит');
const b = helped.w._a.get(MIRO).bonds?.[HERO];
ok(!!b && b[0] === 'debt', `Миро помнит помощь: связь «${b && b[0]}», сила ${b && b[2].toFixed(2)}`);
console.log(`лес деревни к концу: без помощи ${sumW(plain).toFixed(2)}, с помощью ${sumW(helped).toFixed(2)}`);

// save in the evening of the pledge and load: the same world
const pl = helped.rows.findIndex(x => x.state === 'pledged');
if (pl >= 0) {
  const again = run(base, { minutes: 180, effort: 0.6 }, null, pl);
  const w2 = sim.restore(again.saved);
  for (let i = pl + 1; i < DAYS; i++) { answer(w2); sim.step(w2); }
  ok(sim.serialize(w2) === helped.end, 'сохранение в вечер обещания и загрузка дают тот же мир');
} else ok(false, 'обещание не найдено');
ok(run(base, { minutes: 180, effort: 0.6 }).end === helped.end, 'тот же сид и та же запись — тот же мир');
process.exit(fail ? 1 : 0);
