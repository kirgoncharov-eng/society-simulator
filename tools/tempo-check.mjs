// СХ.1 «Сезон как ход»: ровное время кампании в настоящей странице (нужен браузер, поэтому не в npm test).
// Сначала npm run build. Запуск: node tools/tempo-check.mjs [лет=1]
// Игрок начинает «Новую сагу», отвечает на каждый вопрос первым вариантом и больше ничего не трогает.
// Проверяем: за игровой год темп в кампании всегда «Дни» (режиссёр не сбрасывает его к герою и не скачет на «Годы»),
// время останавливают только вопросы, а итог года приходит письмом в углу и часы идут дальше.
// Чтобы год прошёл за минуты, день на «Днях» в этой странице короче (MODE_DAY_MS.days); сам ход дней — прежний.
// ИВ3 «Время слушается игрока»: на панели времени пауза, ход и быстрый ход, без круга-дубля и без «Прожить день». Пауза
// игрока держится: ответ на вопрос, «Закрыть» у карточки летописи, крестик письма, совет — время не пускают. Карточка,
// открытая на ходу, по закрытии отдаёт время. На 12× (49-pace) время встаёт только на вопросе, совете или событии семьи, а
// после ответа само возвращается к 12×. Сроки, ⏸ на карточке и плавность хода проверяет fast-run-check.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const years = +(process.argv[2] || 1), shot = (process.argv.find(x => x.startsWith('--shot=')) || '').slice(7);
const page = 'file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url));

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: shot ? { width: 1440, height: 900 } : { width: 1000, height: 600 }, offline: true }); // the page's own runner, without a worker, is first-minute-check's
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(String(e)));
  await p.goto(page);
  await p.waitForTimeout(2500);
  await p.getByText('Новая сага', { exact: true }).click();
  await p.waitForTimeout(800);
  await p.locator('button.hero-pick').nth(1).click();
  await p.waitForTimeout(1500);
  await p.getByText('Начать жить').click();
  await p.evaluate(() => window.__labTempo.dayMs(60));
  // the buttons by what they do, not by their words: the panel of the four paces (data-camp-speed) and the one before it (data-camp)
  const DOCK = { 0: '[data-camp-speed="0"],[data-camp=pause]', 1: '[data-camp-speed="1"],[data-camp=go]', 12: '[data-camp-speed="12"],[data-camp=ff]' };
  const dock = await p.evaluate(D => ({ n: Object.values(D).map(q => document.querySelectorAll(`#campTimeDock :is(${q})`).length), extra: [...document.querySelectorAll('#campTimeDock .ctd-disc, #campTimeDock [data-camp^="speed:"]')].length }), DOCK);
  assert.deepEqual(dock, { n: [1, 1, 1], extra: 0 }, 'ИВ3: на панели времени пауза, ход и быстрый ход, без круга и «Прожить день»');
  // a question answered in the village shows its outcome there (49-stage) with the panels away: «Дальше», as the player does
  // (an ordinary outcome stops nothing since Фаза А: the days run on, and the next question or a birth in the family may be there already)
  const stageOver = async () => { for (let i = 0; i < 60; i++) { if (await p.evaluate(() => { document.querySelector('[data-stage-next],#focus [data-came-next]')?.click(); const q = window.__labStage(); return !q.on && !window.__labCame.open() || q.phase === 'ask' && !document.getElementById('focus').hidden; })) return; await p.waitForTimeout(250); } assert.fail('сцена в деревне не кончилась'); };
  // the dock is redrawn with the next refresh: on a slow page the button may come a few frames later
  // and the page of the winter against the chief, which comes by itself once in a life and hides the dock, is answered «Ещё не время»
  // and a card played in the village (a child is born) hides the dock too: it is closed or answered first, as the player does
  const dockBtn = n => p.waitForFunction(q => { if (document.body.classList.contains('winter-on')) { document.querySelector('[data-wn=later]')?.click(); return false; } if (window.__labStage().on) { (document.querySelector('[data-stage-next]') || document.querySelector('#focus #go') || document.querySelector('#focus #cmEvX') || document.querySelector('#focus [data-ask-opt]'))?.click(); return false; } const b = document.querySelector(`#campTimeDock :is(${q})`); if (b) b.click(); return !!b; }, DOCK[n], { timeout: 15000 });
  const st = () => p.evaluate(() => window.__labTempo.state());
  const held = [];
  // 1. a pause by the player's hand holds through the answer to a question
  for (let k = 0; k < 600; k++) {
    if (await p.evaluate(() => !document.getElementById('focus').hidden && !!document.querySelector('#focus [data-ask-opt]'))) break;
    await p.waitForTimeout(200);
  }
  await dockBtn(0); await p.waitForTimeout(300);
  await p.locator('#focus [data-ask-opt]').first().click(); await p.waitForTimeout(1500);
  let s = await st();
  assert.ok(!s.playing && s.held, 'ответ на вопрос снял паузу игрока');
  held.push('ответ на вопрос');
  // 2. a card of the chronicle opened on the player's pause: «Закрыть» keeps it
  await p.evaluate(() => { document.getElementById('focus').hidden = true; });
  const ev = () => p.evaluate(() => { const b = document.querySelector('[data-ev]'); if (b) { b.click(); return true; } return false; });
  if (await ev()) {
    await p.waitForTimeout(500);
    const word = await p.evaluate(() => document.getElementById('go')?.innerText.trim());
    assert.equal(word, 'Закрыть', 'на паузе игрока кнопка карточки — «Закрыть»');
    await p.evaluate(() => document.getElementById('go').click()); await p.waitForTimeout(800);
    s = await st(); assert.ok(!s.playing, '«Закрыть» у карточки летописи пустило время');
    held.push('карточка летописи');
  }
  // 3. a letter's cross keeps it
  await p.evaluate(() => { if (typeof campNote === 'function') campNote('<em>Проверка</em><p>Письмо</p>'); });
  await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('#campNote .cn-x')?.click()); await p.waitForTimeout(800);
  s = await st(); assert.ok(!s.playing, 'крестик письма пустил время'); held.push('крестик письма');
  // 4. ▶ lifts it; a card opened on the run gives the time back when closed
  // (slow days here: at 60 ms a day a new question could come between the press and the look, and stop time rightly)
  await p.evaluate(() => { document.getElementById('focus').hidden = true; window.__labTempo.dayMs(20000); });
  await dockBtn(1); await p.waitForTimeout(600);
  s = await st(); assert.ok(s.playing && !s.held, '▶ не пустило время');
  if (await ev()) {
    await p.waitForTimeout(500);
    assert.ok(!(await st()).playing, 'карточка летописи на ходу не остановила время');
    await p.evaluate(() => document.getElementById('go').click()); await p.waitForTimeout(800);
    assert.ok((await st()).playing, 'карточка, открытая на ходу, не отдала время');
  }
  // the year goes on the flat map: the machine that checks has no video card, and the stops are the same
  await p.evaluate(() => { document.getElementById('v2d').click(); window.__labTempo.dayMs(60); });
  console.log(`  пауза игрока держится: ${held.join(', ')}; ▶ снимает её`);

  const modes = new Map(), stops = [], notes = new Set();
  let idle = 0, last = -1;
  const t0 = Date.now(), end = years * 360 + 15; // a little past the turn of the year, to see its letter
  while (true) {
    const v = await p.evaluate(() => {
      const box = document.getElementById('focus'), note = document.getElementById('campNote');
      return {
        ...window.__labTempo.state(),
        ask: !box.hidden && !!box.querySelector('[data-ask-opt]'),
        // ИВ1: an event of the hero's own family stops the clock too, with its card «Почему + участники»
        life: !box.hidden && window.__labLife.shown().length > 0 && (e => box.innerText.includes((e.you || e.text).slice(0, 40)))(window.__labLife.shown().slice(-1)[0]), // of his own family it says «у вас»
        card: box.hidden ? '' : box.innerText.replace(/\s+/g, ' ').slice(0, 120),
        note: note && !note.hidden ? note.innerText.replace(/\s+/g, ' ').slice(0, 80) : '',
        letters: window.__labNow().letters
      };
    });
    for (const n of v.letters) notes.add(n); // one that waits its turn behind another has come too; and the last look counts
    if (v.tick >= end) break;
    // the page of the winter against the chief comes by itself once in a life: «Ещё не время»
    if (await p.evaluate(() => { const b = document.body.classList.contains('winter-on') && document.querySelector('[data-wn=later]'); if (b) { b.click(); window.__labTempo.play(); } return !!b; })) { stops.push(['вопрос', v.tick, 'зима против вождя']); idle = 0; continue; }
    assert.ok(Date.now() - t0 < 8 * 60000 * years, `год не прошёл за ${8 * years} минут (день ${v.tick})`);
    modes.set(v.mode, (modes.get(v.mode) || 0) + 1);
    if (v.note && !notes.has(v.note)) { notes.add(v.note); if (shot && /позади/i.test(v.note)) await p.screenshot({ path: shot }); }
    if (!v.playing) {
      if (v.ask) {
        stops.push(['вопрос', v.tick, v.card]);
        await p.locator('#focus [data-ask-opt]').first().click();
        await p.waitForTimeout(300);
        await p.evaluate(() => window.__labTempo.play());
        continue;
      }
      if (await p.evaluate(() => !!document.querySelector('#focus [data-stage-next],#focus [data-came-next]'))) { await stageOver(); idle = 0; continue; } // what came of the answer: the same stop, it leaves by itself
      if (v.life) {
        stops.push(['семья', v.tick, v.card]);
        await p.evaluate(() => { (document.querySelector('#focus #go') || document.querySelector('#focus #cmEvX'))?.click(); window.__labTempo.play(); });
        await p.waitForTimeout(300);
        continue;
      }
      if (v.tick === last && ++idle > 6) {
        stops.push(['не вопрос', v.tick, v.card || '(без карточки)']);
        await p.evaluate(() => { document.getElementById('focus').hidden = true; window.__labTempo.play(); });
        idle = 0;
      }
    } else idle = 0;
    last = v.tick;
    await p.waitForTimeout(250);
  }

  // живой день (С1.2-UI) остаётся в прологе и «Утре Рохи»: полоска дня, лесосека с карты, «К сезонам» — снова ровный темп
  await p.evaluate(() => { document.getElementById('campNote')?.setAttribute('hidden', ''); });
  // the HUD is redrawn every tick, so the buttons are pressed in the page itself
  await p.evaluate(() => { document.getElementById('v3d').click(); window.__labTempo.scene(); });
  // the bar comes with the next panel refresh: on a slow page that is a few frames (ИВ5: the clock no longer waits for them)
  let day = null;
  for (let k = 0; k < 40; k++) { await p.waitForTimeout(250); day = await p.evaluate(() => ({ mode: window.__labTempo.state().mode, bar: !document.getElementById('daySceneBar').hidden })); if (day.bar) break; }
  assert.deepEqual(day, { mode: 'scene', bar: true }, '«Прожить день» открывает живой день с полоской дня');
  for (let k = 0; k < 2; k++) {
    if (await p.evaluate(() => { const b = document.body.classList.contains('winter-on') && document.querySelector('[data-wn=later]'); if (b) b.click(); return !!b; })) await p.waitForTimeout(500);
    assert.ok(await p.evaluate(() => window.__labTempo.forest()), 'щелчок по лесу принят');
    if (await p.getByText('Рубить здесь').first().waitFor({ state: 'visible', timeout: 15000 }).then(() => true, () => false)) break;
  }
  assert.ok(await p.getByText('Рубить здесь').first().isVisible(), 'лесосека с карты: есть «Рубить здесь»');
  await p.evaluate(() => document.querySelector('[data-ds-exit-day]').click());
  await p.waitForTimeout(1500);
  assert.equal((await p.evaluate(() => window.__labTempo.state())).mode, 'days', '«К сезонам» возвращает ровный темп');
  console.log('  живой день: полоска дня, «Рубить здесь» на лесосеке, «К сезонам» → Дни');

  // 5. 12×: one press. It stops for a question, the council or the family's event, and comes back by itself after the answer
  await p.evaluate(() => { document.getElementById('focus').hidden = true; document.getElementById('v2d').click(); });
  await dockBtn(12); const fast = [];
  for (let run = 0; run < 3; run++) {
    const s0 = await st(); let v = null, was = '';
    for (let k = 0; k < 600; k++) {
      v = await p.evaluate(() => { const f = document.getElementById('focus'); return { ...window.__labTempo.state(), card: f.hidden ? '' : f.innerText.replace(/\s+/g, ' ').slice(0, 90), ask: !f.hidden && !!f.querySelector('[data-ask-opt], [data-ask-open], .life-you, [data-hero-heir]'), win: document.body.classList.contains('winter-on') }; });
      if (v.win) await p.evaluate(() => document.querySelector('[data-wn=later]')?.click()); // the winter against the chief: «Ещё не время»
      else if (!v.playing && v.card && v.card === was) break; // a card that stands, not one that is changing
      was = v.playing ? '' : v.card; await p.waitForTimeout(150);
    }
    assert.ok(v.ask, `на 12× время встало не ради важного: «${v.card}» (день ${v.tick})`); assert.equal(v.want, 12, 'остановка сбила выбранную скорость');
    fast.push(`${s0.tick}→${v.tick}: ${v.card.slice(0, 60)}`);
    await p.evaluate(() => window.__labTempo.dayMs(20000)); // slow days: the next question does not come between the answer and the look
    let back = null;
    for (let k = 0; k < 120; k++) { back = await st(); if (back.playing && back.speed === 12 && back.k === 12) break; await p.evaluate(() => { const f = document.getElementById('focus'); if (!f.hidden) f.querySelector('[data-stage-next],[data-came-next],[data-ask-opt]:not([disabled]),.cm-council-go,#go,#cmEvX')?.click(); }); await p.waitForTimeout(200); }
    assert.ok(back.playing && back.speed === 12 && back.k === 12, `после ответа 12× не вернулась сама: ${JSON.stringify(back)}`);
    await p.evaluate(() => window.__labTempo.dayMs(60));
  }
  for (const r of fast) console.log(`  на 12× до остановки: ${r}`);

  const asks = stops.filter(s => s[0] === 'вопрос'), other = stops.filter(s => s[0] !== 'вопрос' && s[0] !== 'семья');
  console.log(`tempo-check: ${years} г. игры за ${Math.round((Date.now() - t0) / 1000)} с; темп: ${[...modes].map(([m, n]) => `${m} ×${n}`).join(', ')}`);
  console.log(`  остановок: на вопросах ${asks.length}, событий семьи ${stops.length - asks.length - other.length}, иных ${other.length}; писем в углу: ${notes.size}`);
  for (const s of stops) console.log(`  день ${s[1]} · ${s[0]}: ${s[2]}`);
  for (const n of notes) console.log(`  письмо: ${n}`);
  assert.deepEqual([...modes.keys()], ['days'], 'в кампании один темп — «Дни»');
  assert.equal(other.length, 0, 'время останавливают только вопросы и события семьи героя (ИВ1)');
  assert.ok([...notes].some(n => /Год \d+ позади/i.test(n)), 'итог года пришёл письмом');
  assert.deepEqual(errors, []);
  console.log('tempo-check: ok');
} finally {
  await browser.close();
}
