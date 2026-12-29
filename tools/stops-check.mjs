// «Меньше остановок»: как часто игра останавливает время ради решения. Сначала npm run build. Без браузера.
// Запуск: node tools/stops-check.mjs [островов=14] [--report]
// Три человека на острове (холостой, семейный, глава) живут 600 дней: день — секунда, это первые десять минут игры.
// Два игрока: один не трогает вопросы сбоку, другой отвечает на них сразу. Остановка — вопрос, который не ждёт сбоку,
// совет сезона и событие семьи (рождение, смерть), как их считает страница (49-choice, 49-life).
// 1. Сцена останавливает время, только если завтра будет поздно, она помечена now или продолжает начатое игроком;
//    остальные ждут сбоку не меньше SIDE_DAYS дней (вечер большой главы — не меньше STEP_DAYS), и у вопроса есть ответ по умолчанию.
//    После долгой тишины (STILL дней) время останавливает любая: тишину кто-то должен прервать.
// 2. Случайная остановка в деле сезона (метель, свежий след) не приходит скоро после другой.
// 3. Остановок за десять минут в среднем не больше MEAN, в худшей жизни — не больше WORST, в самой тихой — не меньше LEAST;
//    ни в какие тридцать дней их не больше MONTH (директор ритма держит три, четвёртая — беда: смерть, болезнь, война).
//    Фаза А: мерка — 5–9 остановок в год, то есть 8–15 за 600 дней; раньше было 5,5, но с провалами тишины по 300 дней.
// Пять островов — пятнадцать жизней — гуляли на полостановки от одной перетасовки мира, поэтому их четырнадцать.
// Было до правила: в среднем 17, в худшей жизни 21. Приёмка настоящей страницы — tools/first-minute-check.mjs.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const SIM = createRequire(import.meta.url)('../dist/sim.cjs');
const islands = +(process.argv.slice(2).find(x => /^\d+$/.test(x)) || 14), report = process.argv.includes('--report');
const STEP = /^(elder|mut|hungry|hand|call|sail)\./, STEP_DAYS = 10, STILL = 40; // an evening of a great chapter waits aside its own days: the chapter does not stand still (58-chronicler PACE_STEP_KEY)
const DAYS = 600, SIDE_DAYS = 25, CHANCE_GAP = 60, MEAN = { still: 10, busy: 11 }, WORST = 14, LEAST = 3, MONTH = 4;
const SEEDS = [5000, 12919, 20838, 31, 77, 404, 1234, 9, 7, 501, 902, 3333, 4444, 6161, 7272, 8383, 9494, 10111, 11222, 13333].slice(0, islands), HEAVY = new Set(['retainer', 'faith']);
const WHO = [a => !a.spouse && a.age < 30 && a.role !== 'leader', a => a.spouse && a.role !== 'leader', a => a.role === 'leader'];
const out = { still: [], busy: [] }, kinds = { still: {}, busy: {} };
let aside = 0, now = 0, month = 0;

function live(seed, pick, busy) {
  const S = SIM.newWorld(seed, {}), a = S.agents.filter(x => x.age >= 17 && x.age < 42 && x.group).find(WHO[pick]);
  if (!a) return;
  SIM.setHero(S, a.id);
  let n = 0, life = S.hero.lifeId || 0, last = -1e9;
  const send = (kind, args) => SIM.queueDayIntent(S, { id: `p${++n}`, day: S.tick, revision: 1, kind, args });
  send('decide', { on: true }); SIM.step(S);
  const t0 = S.tick, seen = new Set(), met = new Set(), sent = new Set(), stops = [], at30 = [];
  while (S.tick - t0 < DAYS && !S.hero.dead) {
    const asks = SIM.heroAsks(S).asks, at = `сид ${seed}, день ${S.tick}`;
    let stop = (S.hero.lifeId || 0) < life ? 'семья' : '';
    life = S.hero.lifeId || 0;
    const due = asks.filter(x => x.council != null && x.council <= S.tick && !met.has(x.id));
    for (const x of due) met.add(x.id);
    if (due.length > 1 || due.some(x => HEAVY.has(x.k))) stop ||= 'совет';
    for (const x of asks) {
      if (!seen.has(x.id)) {
        seen.add(x.id);
        assert.ok(x.opts.some(o => o[0] === x.def), `${at}: у вопроса «${x.title}» нет ответа по умолчанию`);
        if (x.k === 'scene') { if (x.side) { aside++; assert.ok(x.left >= (STEP.test(((S.scenes.open.find(q => q.ask === x.id)) || {}).key) ? STEP_DAYS : SIDE_DAYS), `${at}: «${x.title}» ждёт сбоку только ${x.left} дн.`); } else { now++; assert.ok(x.left <= 8 || S.tick - Math.max(last, t0) >= STILL, `${at}: «${x.title}» остановила время, хотя ждёт ${x.left} дн.`); } }
        if (!x.side) {
          if (x.k === 'case' && x.urgent) assert.ok(S.tick - last >= CHANCE_GAP, `${at}: «${x.title}» — через ${S.tick - last} дн. после другой остановки`);
          last = S.tick; stop ||= x.k;
        }
      }
      if (!sent.has(x.id) && (busy || !x.side || met.has(x.id))) { sent.add(x.id); send('answer', { ask: x.id, opt: x.k === 'season' && x.opts.some(o => o[0] === 'roof') ? 'roof' : x.def, keep: x.k === 'season' }); }
    }
    if (stop) { stops.push(stop); at30.push(S.tick); const m = at30.filter(t => S.tick - t < 30).length; month = Math.max(month, m); if (!report) assert.ok(m <= MONTH, `${at}: ${m} остановок за тридцать дней`); }
    SIM.step(S);
  }
  const k = busy ? 'busy' : 'still';
  out[k].push(stops.length); for (const s of stops) kinds[k][s] = (kinds[k][s] || 0) + 1;
}
for (const seed of SEEDS) for (const pick of [0, 1, 2]) for (const busy of [false, true]) live(seed, pick, busy);

for (const [k, name] of [['still', 'сбоку не отвечает'], ['busy', 'отвечает на всё']]) {
  const v = out[k], mean = v.reduce((a, b) => a + b, 0) / v.length;
  console.log(`  ${name}: за ${DAYS} дней остановок ${mean.toFixed(1)}, от ${Math.min(...v)} до ${Math.max(...v)} · ${Object.entries(kinds[k]).sort((a, b) => b[1] - a[1]).map(([s, c]) => `${s} ${(c / v.length).toFixed(1)}`).join(', ')}`);
  if (report) continue;
  assert.ok(mean <= MEAN[k], `остановок в среднем ${mean.toFixed(1)} — больше ${MEAN[k]}`);
  assert.ok(Math.max(...v) <= WORST, `в худшей жизни остановок ${Math.max(...v)} — больше ${WORST}`); assert.ok(Math.min(...v) >= LEAST, `в самой тихой жизни остановок ${Math.min(...v)} — меньше ${LEAST}`);
}
console.log(`stops: ${out.still.length + out.busy.length} жизней; сцен сбоку ${aside}, остановили время ${now}; самый тесный месяц ${month}`);
console.log('stops: ok');
