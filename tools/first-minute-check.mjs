// СХ.2 «Своё дело с первой минуты» («Сезон как ход»): приёмка обычного старта в настоящей странице.
// Нужен браузер, поэтому не в npm test. Сначала npm run build.
// Запуск: node tools/first-minute-check.mjs [--report] [--runs=5000:1,12919:0,20838:2] [--player=list|lazy] [--shots=папка]
//   --report  только замер, без порогов (исходная цифра на нынешнем main);
//   --player  только один из двух игроков (без него — оба);
//   --runs    сид острова и номер старта в «Кем вы будете?» (0 — молодой, 1 — с семьёй, 2 — глава);
//   --shots   куда сложить скриншоты: первый выбор и первое видимое последствие.
// Игрок честный и простой: жмёт «Начать жить», время идёт само, в темпе по умолчанию (1×: день — две секунды). На вопросе
// о деле на сезон он выбирает «Ставить свою избу», если она есть в списке (его цель — первая крыша), на остальных — то, что
// игра предлагает по умолчанию. Чтобы десять минут прошли быстрее, день в странице короче, а время считается в днях игры:
// при 1× минута — 30 дней, десять минут — 300 дней.
// Игроков двое, потому что остановки зависят от того, отвечает ли он на просьбы сбоку («Ждёт вашего слова»):
//   list  отвечает в списке сбоку, времени это не останавливает: до последнего дня просьба не доходит;
//   lazy  на список не смотрит: в последний день каждая просьба останавливает время (решение автора 2026-12-30,
//         docs/council/001-time-clarity.md: ни один срок не сгорает молча).
// Пороги (решение автора и Codex, 2026-12-14; счёт минут — с 2026-12-30 по новому темпу 1×):
//   — первый осмысленный выбор (приказ или выбор, который меняет, чем занят герой; не «Начать жить» и не «Пуск»)
//     можно сделать не позже чем через минуту после «Начать жить»;
//   — оба: за первые 5 минут не больше 5 остановок;
//   — оба: за любые 30 дней не больше 3 (беды не в счёт); list: за 10 минут не больше 9 — это годовой порог фазы А «Ритм»
//     (решение автора 2026-12-28, tools/pace-check.mjs). У lazy за 10 минут порога нет, число печатается: это цена честных
//     сроков для того, кто не отвечает ни на что;
//   — ни один вопрос не останавливает время дважды и ни один не решается сам, не показавшись в свои последние дни;
//   — за первые 10 минут видно последствие своего приказа: брёвна на свою избу, рубка в выбранном лесу или своя изба.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const arg = k => (process.argv.find(x => x.startsWith(`--${k}=`)) || '').slice(k.length + 3);
const report = process.argv.includes('--report');
const runs = (arg('runs') || '5000:1,12919:0,20838:2').split(',').map(r => r.split(':').map(Number));
const shots = arg('shots');
if (shots) mkdirSync(shots, { recursive: true });
const PAGE = 'file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url));
const MINUTE = 30, FIVE = 150, TEN = 300, STOPS = 5, MONTH_STOPS = 3, YEAR_STOPS = 9, LAST = 3, DAY_MS = 60, PLAYERS = arg('player') ? [arg('player')] : ['list', 'lazy'], TROUBLE = new Set(['brink', 'kid', 'war', 'threat', 'fall']);

async function play(browser, seed, start, player) {
  // a smaller window: the pages draw the village side by side without a video card, and the stops do not depend on its size
  const ctx = await browser.newContext({ viewport: shots ? { width: 1440, height: 900 } : player === 'lazy' ? { width: 1024, height: 640 } : { width: 900, height: 520 }, offline: true });
  if (player === 'lazy') await ctx.addInitScript('window.Worker = undefined'); // one player on the page's own runner, the other on the worker: the terms are kept by both
  const p = await ctx.newPage(), errors = []; p.setDefaultTimeout(90000);
  p.on('pageerror', e => errors.push(String(e)));
  await p.goto(`${PAGE}?seed=${seed}`);
  if (player === 'lazy' && !shots) { await p.waitForFunction(() => window.__lab && window.__lab()); await p.evaluate(() => document.getElementById('v2d').click()); } // the same stops on the flat map, and the machine draws three villages, not six
  await p.waitForTimeout(2500);
  await p.evaluate(() => window.__labTempo.title());
  await p.waitForTimeout(800);
  await p.getByText('Новая сага', { exact: true }).click();
  await p.waitForTimeout(800);
  const pick = p.locator('button.hero-pick').nth(start);
  const who = (await pick.innerText()).split('\n').slice(0, 2).join(' · ');
  await pick.click();
  await p.waitForTimeout(1500);
  const d0 = await p.evaluate(() => window.__lab().tick); // the minutes are counted from the click, not from the first look
  await p.getByText('Начать жить').click();
  assert.equal(await p.evaluate(() => window.__labTempo.pace()), 2000, 'в кампании день на 1× — две секунды'); // the minutes below are counted by it
  assert.equal(await p.evaluate(() => window.CAMP_SPEED.now), 1, 'жизнь начинается не на 1×');
  await p.evaluate(ms => window.__labTempo.dayMs(ms), DAY_MS);
  const L = () => p.evaluate(() => ({ ...window.__labTempo.state(), ask: window.__labTempo.ask(), hero: window.__labTempo.hero(),
    card: document.getElementById('focus').hidden ? '' : document.getElementById('focus').innerText.replace(/\s+/g, ' ').slice(0, 90),
    council: document.getElementById('focus').hidden ? 0 : document.querySelectorAll('#focus .cm-council .ca-row').length,
    byHand: window.__byHand, aside: [...document.querySelectorAll('#campAsks:not([hidden]) .ca-head b')].map(b => b.textContent) }));
  // a card he has opened himself from the list is no stop of the game
  await p.evaluate(() => document.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('#campAsks [data-ask-open]'); if (b) window.__byHand = +b.dataset.askOpen; }, true));
  // every question at its term: had it been on the screen, the time standing, in its last days?
  await p.evaluate(LAST => { const W = window.__terms = new Map(), box = document.getElementById('focus'); const see = () => { const S = window.__lab(), H = S.hero, C = window.__labChoice; if (!H || H.dead) return; for (const x of H.asks || []) if (!W.has(x.id)) W.set(x.id, { title: x.title, k: x.k, until: x.until }); for (const [id, q] of W) if (!q.gone && !(H.asks || []).some(x => x.id === id)) { q.gone = S.tick; q.sent = C.sent.has(id); } if (!box.hidden && !window.__labTempo.state().playing) for (const id of [C.open, ...[...box.querySelectorAll('[data-ask-row]')].map(e => +e.dataset.askRow)]) { const q = W.get(id); if (q && q.until - S.tick <= LAST) q.call = 1; } }; new MutationObserver(see).observe(box, { attributes: true, childList: true, subtree: true, attributeFilter: ['hidden'] }); setInterval(see, 8); }, LAST);
  const r = { seed, who, player, stops: [], offer: null, choice: null, effect: null, settled: null, errors, aside: new Set() };
  async function councilAnswer() {
    for (let i = 0; i < 12; i++) {
      const more = await p.evaluate(() => { const b = document.querySelector('#focus .ca-row:not(.done) .ca-opt.is-def'); if (b && !b.disabled) { b.click(); return true; } return !!document.querySelector('#focus .ca-row:not(.done) .ca-opt'); });
      if (!more) break;
      await p.waitForTimeout(350);
    }
    await p.evaluate(() => { const go = document.querySelector('#focus .cm-council-go'); if (go && !document.getElementById('focus').hidden) go.click(); });
    await p.waitForTimeout(300);
  }
  let v = await L(), last = v.tick, idle = 0, logs0 = null;
  const t0 = Date.now(), day = () => v.tick - d0;
  while (day() < TEN) {
    assert.ok(Date.now() - t0 < 6 * 60000, `сид ${seed}: десять минут игры не прошли за 6 минут (день ${day()})`);
    v = await L();
    if (r.settled == null && v.hero?.settled) r.settled = day();
    for (const t of v.aside || []) r.aside.add(t);
    if (shots && v.aside?.length && !v.card && !r.asideShot) { r.asideShot = true; await p.screenshot({ path: `${shots}/${seed}-aside.png` }); }
    if (r.choice && !r.effect) {
      const h = v.hero, mine = h && (h.logs > logs0 + 0.01 || h.wood > 0 || h.house);
      if (mine) {
        r.effect = { day: day(), what: h.house ? 'своя изба' : h.wood > 0 ? `рубка в выбранном лесу: ${h.wood.toFixed(2)} воза` : `брёвна на свою избу: ${h.logs.toFixed(2)} воза` };
      }
    }
    // the picture of the consequence: the first moment after it with no card over the map (what the map shows is for
    // a person to judge — this check knows the engine's side of it)
    if (r.effect && !r.effectShot && !v.card) {
      r.effectShot = true;
      if (shots) await p.screenshot({ path: `${shots}/${seed}-effect.png` });
    }
    // the attentive player answers what waits aside, in the list itself, before it burns; a scene there he opens and answers
    if (player === 'list' && v.playing && v.aside?.length) await p.evaluate(() => { const b = document.querySelector('#campAsks:not([hidden]) .ca-opt.is-def:not([disabled])'); if (b) b.click(); else document.querySelector('#campAsks:not([hidden]) [data-ask-open]')?.click(); });
    // СХ.3: the council of the season (with or without the season's work) is one stop; the player answers what waits
    // there with the game's default and lives on. Questions aside do not stop time: this simple player leaves them.
    if (!v.playing && !v.ask && v.council) {
      r.stops.push({ day: day(), k: 'совет', title: `ждут слова: ${v.council}` });
      if (shots && !r.councilShot) { r.councilShot = true; await p.screenshot({ path: `${shots}/${seed}-council.png` }); }
      await councilAnswer();
      idle = 0; last = v.tick;
      continue;
    }
    // the page of the winter against the chief comes by itself once in a life: a stop too; this simple player is not ready
    if (await p.evaluate(() => { const b = document.body.classList.contains('winter-on') && document.querySelector('[data-wn=later]'); if (b) { b.click(); window.__labTempo.play(); } return !!b; })) {
      r.stops.push({ day: day(), k: 'зима', title: 'поднять деревню против вождя', close: await p.evaluate(() => { const T = SIM.restore(SIM.serialize(window.__lab())); T.tick += 11; const c = SIM.winterCan(T); return !!(c && c.wait); }) });
      idle = 0; last = v.tick;
      continue;
    }
    if (!v.playing && v.ask) {
      const x = v.ask, pickOpt = x.k === 'season' && x.opts.includes('roof') ? 'roof' : x.def;
      if (r.asked !== x.id && !(player === 'list' && v.byHand === x.id)) r.stops.push({ day: day(), id: x.id, k: x.k === 'season' && v.council ? 'совет' : x.k, title: x.title + (v.council ? ` · ждут слова: ${v.council}` : '') });
      r.asked = x.id; // a card that still comes in is the same stop
      if (shots && v.council && !r.councilShot) { r.councilShot = true; await p.screenshot({ path: `${shots}/${seed}-council.png` }); }
      if (x.k === 'season' && !r.offer) {
        r.offer = { day: day(), opts: x.opts };
        if (shots) await p.screenshot({ path: `${shots}/${seed}-first-choice.png` });
      }
      await p.evaluate(([id, k]) => document.querySelector(`#focus [data-ask-opt="${id}:${k}"]`)?.click(), [x.id, pickOpt]);
      await p.waitForTimeout(400);
      if (v.council) await councilAnswer();
      await p.evaluate(() => window.__labTempo.play());
      if (x.k === 'season' && !r.choice) { r.choice = { day: day(), opt: pickOpt }; logs0 = v.hero?.logs || 0; }
      idle = 0; last = v.tick;
      continue;
    }
    // what came of his answer (49-stage, 49-came): the same stop, read and gone
    if (!v.playing && await p.evaluate(() => { const b = document.querySelector('#focus:not([hidden]) :is([data-stage-next],[data-came-next])'); if (b) b.click(); return !!b; })) { idle = 0; last = v.tick; await p.waitForTimeout(250); continue; }
    if (!v.playing && v.tick === last && ++idle > 8) {
      r.stops.push({ day: day(), k: 'карточка', title: v.card || '(пауза без карточки)' });
      await p.evaluate(() => { document.getElementById('focus').hidden = true; window.__labTempo.play(); });
      idle = 0;
    } else if (v.playing) idle = 0;
    last = v.tick;
    await p.waitForTimeout(250);
  }
  r.silent = await p.evaluate(() => { const S = window.__lab(), a = S._a.get(S.hero.id); return [...window.__terms.values()].filter(q => q.gone && q.gone >= q.until && !q.call && !q.sent && !(q.k === 'lodge' && a && a.house)).map(q => q.title); });
  await ctx.close();
  return r;
}

const browser = await chromium.launch();
const results = [];
try {
  // the lives go side by side, each in its own page: three minutes instead of nine, the same stops
  results.push(...await Promise.all(PLAYERS.flatMap(who => runs.map(([seed, start]) => play(browser, seed, start ?? 1, who)))));
} finally {
  await browser.close();
}

const sec = d => d == null ? '—' : `${d * 60 / MINUTE} с`;
let bad = 0;
for (const r of results) {
  const stops10 = r.stops.length, stops5 = r.stops.filter(x => x.day < FIVE).length;
  const fails = [];
  if (r.offer == null || r.offer.day > MINUTE) fails.push(`первый выбор ${r.offer ? `через ${sec(r.offer.day)}` : 'не пришёл за 10 минут'}`);
  const calm = r.stops.filter(x => !TROUBLE.has(x.k)).map(x => x.day), most = n => Math.max(0, ...calm.map(d => calm.filter(x => x >= d && x < d + n).length));
  if (most(30) > MONTH_STOPS) fails.push(`остановок за 30 дней ${most(30)}`);
  if (stops5 > STOPS) fails.push(`остановок за 5 минут ${stops5}`);
  if (r.player === 'list' && calm.length > YEAR_STOPS) fails.push(`остановок за 10 минут ${calm.length}`);
  const ids = r.stops.map(x => x.id).filter(Boolean); if (new Set(ids).size < ids.length) fails.push('один вопрос остановил время дважды');
  if (r.silent.length) fails.push(`решилось молча: ${r.silent.join('; ')}`);
  if (!r.effect) fails.push('нет видимого последствия своего приказа');
  if (r.errors.length) fails.push(`ошибки страницы: ${r.errors[0]}`);
  // the winter's page comes unasked: never within three months of another decision (the season's council aside); in the last
  // days it can be begun at all, a month is enough (wncGap in 58-winter-camp)
  r.stops.forEach((x, i) => { const p = r.stops.slice(0, i).filter(y => !['season', 'совет', 'карточка'].includes(y.k)).pop(); if (x.k === 'зима' && p && x.day - p.day < (x.close ? 29 : 85)) fails.push(`зима против вождя пришла через ${x.day - p.day} дн. после «${p.title}»`); });
  bad += fails.length ? 1 : 0;
  console.log(`\nсид ${r.seed} · ${r.who} · ${r.player === 'list' ? 'отвечает на просьбы сбоку' : 'просьбы сбоку не замечает'}`);
  console.log(`  община встала на берег: ${sec(r.settled)}`);
  console.log(`  первый осмысленный выбор предложен: ${sec(r.offer?.day)}${r.offer ? ` (${r.offer.opts.join(', ')})` : ''}; сделан: ${r.choice ? `${sec(r.choice.day)}, «${r.choice.opt}»` : '—'}`);
  console.log(`  первое последствие: ${r.effect ? `${sec(r.effect.day)} — ${r.effect.what}` : '—'}`);
  console.log(`  остановок за 5 минут: ${stops5}, за 10 минут: ${stops10}`);
  for (const s of r.stops) console.log(`    ${sec(s.day)} · ${s.k}: ${s.title}`);
  console.log(`  сбоку, без остановки: ${r.aside.size}${r.aside.size ? ' — ' + [...r.aside].join('; ') : ''}`);
  console.log(`  итог: ${fails.length ? 'не принято — ' + fails.join('; ') : 'принято'}`);
}
console.log(`\nfirst-minute: принято ${results.length - bad} из ${results.length}${report ? ' (замер, без порогов)' : ''}`);
const mean = who => { const L = results.filter(r => r.player === who); return L.length ? L.reduce((s, r) => s + r.stops.length, 0) / L.length : 0; };
console.log(`остановок за 10 минут в среднем: ${PLAYERS.map(k => `${k === 'list' ? 'отвечает сбоку' : 'не замечает'} — ${mean(k).toFixed(1)}`).join(', ')}`);
if (!report) assert.equal(bad, 0, 'приёмка СХ.2 не пройдена');
