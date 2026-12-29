// СХ.1 «Сезон как ход»: ровное время кампании в настоящей странице (нужен браузер, поэтому не в npm test).
// Сначала npm run build. Запуск: node tools/tempo-check.mjs [лет=1]
// Игрок начинает «Новую сагу», отвечает на каждый вопрос первым вариантом и больше ничего не трогает.
// Проверяем: за игровой год темп в кампании всегда «Дни» (режиссёр не сбрасывает его к герою и не скачет на «Годы»),
// время останавливают только вопросы, а итог года приходит письмом в углу и часы идут дальше.
// Чтобы год прошёл за минуты, день на «Днях» в этой странице короче (MODE_DAY_MS.days); сам ход дней — прежний.
// ИВ3 «Время слушается игрока»: на панели времени три кнопки — «Пауза», «Идти», «До следующей сцены», без круга-дубля и без
// «Прожить день». Пауза игрока держится: ответ на вопрос, «Закрыть» у карточки летописи, крестик письма, совет — время
// не пускают. Карточка, открытая на ходу, по закрытии отдаёт время. «До следующей сцены» не кончается на смене года:
// только на решении о деле, вопросе или событии семьи; пропущенное приходит одним письмом.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const years = +(process.argv[2] || 1), shot = (process.argv.find(x => x.startsWith('--shot=')) || '').slice(7);
const page = 'file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url));

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, offline: true });
  await ctx.addInitScript('window.Worker = undefined');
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
  const dock = await p.evaluate(() => ({ btns: [...document.querySelectorAll('#campTimeDock button')].map(b => b.innerText.trim()).filter(t => !t.startsWith('Выйти к своим')) /* the stroll's own button, only where the 3D village is */, disc: !!document.querySelector('#campTimeDock .ctd-disc') }));
  assert.deepEqual(dock, { btns: ['Пауза', 'Идти', 'До следующей сцены'], disc: false }, 'ИВ3: на панели времени три кнопки, без круга и «Прожить день»');
  // a question answered in the village shows its outcome there (49-stage) with the panels away: «Дальше», as the player does
  // (an ordinary outcome stops nothing since Фаза А: the days run on, and the next question or a birth in the family may be there already)
  const stageOver = async () => { for (let i = 0; i < 60; i++) { if (await p.evaluate(() => { document.querySelector('[data-stage-next],#focus [data-came-next]')?.click(); const q = window.__labStage(); return !q.on && !window.__labCame.open() || q.phase === 'ask' && !document.getElementById('focus').hidden; })) return; await p.waitForTimeout(250); } assert.fail('сцена в деревне не кончилась'); };
  // the dock is redrawn with the next refresh: on a slow page the button may come a few frames later
  // and the page of the winter against the chief, which comes by itself once in a life and hides the dock, is answered «Ещё не время»
  // and a card played in the village (a child is born) hides the dock too: it is closed or answered first, as the player does
  const dockBtn = label => p.waitForFunction(l => { if (document.body.classList.contains('winter-on')) { document.querySelector('[data-wn=later]')?.click(); return false; } if (window.__labStage().on) { (document.querySelector('[data-stage-next]') || document.querySelector('#focus #go') || document.querySelector('#focus #cmEvX') || document.querySelector('#focus [data-ask-opt]'))?.click(); return false; } const b = [...document.querySelectorAll('#campTimeDock button')].find(b => b.innerText.trim().startsWith(l)); if (b) b.click(); return !!b; }, label, { timeout: 15000 });
  const st = () => p.evaluate(() => window.__labTempo.state());
  const held = [];
  // 1. a pause by the player's hand holds through the answer to a question
  for (let k = 0; k < 600; k++) {
    if (await p.evaluate(() => !document.getElementById('focus').hidden && !!document.querySelector('#focus [data-ask-opt]'))) break;
    await p.waitForTimeout(200);
  }
  await dockBtn('Пауза'); await p.waitForTimeout(300);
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
  // 4. «Идти» lifts it; a card opened on the run gives the time back when closed
  // (slow days here: at 60 ms a day a new question could come between the press and the look, and stop time rightly)
  await p.evaluate(() => { document.getElementById('focus').hidden = true; window.__labTempo.dayMs(20000); });
  await dockBtn('Идти'); await p.waitForTimeout(600);
  s = await st(); assert.ok(s.playing && !s.held, '«Идти» не пустило время');
  if (await ev()) {
    await p.waitForTimeout(500);
    assert.ok(!(await st()).playing, 'карточка летописи на ходу не остановила время');
    await p.evaluate(() => document.getElementById('go').click()); await p.waitForTimeout(800);
    assert.ok((await st()).playing, 'карточка, открытая на ходу, не отдала время');
  }
  await p.evaluate(() => window.__labTempo.dayMs(60));
  console.log(`  пауза игрока держится: ${held.join(', ')}; «Идти» снимает её`);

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
    if (!v.ff) modes.set(v.mode, (modes.get(v.mode) || 0) + 1);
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
  await p.evaluate(() => window.__labTempo.scene());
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

  // 5. «До следующей сцены»: not the turn of a year; a decision, a question or the family's event; one letter
  await p.evaluate(() => { document.getElementById('focus').hidden = true; window.__labTempo.play(); });
  const ffRuns = [];
  for (let run = 0; run < 3; run++) {
    const s0 = await st();
    await dockBtn('До следующей сцены'); await p.waitForTimeout(400);
    let v = null;
    // years without a scene happen (a kept habit asks nothing); without a worker and a video card they take minutes
    for (let k = 0; k < 1800; k++) {
      v = await p.evaluate(() => ({ ...window.__labTempo.state(), card: document.getElementById('focus').hidden ? '' : document.getElementById('focus').innerText.replace(/\s+/g, ' ').slice(0, 90), ask: !!document.querySelector('#focus [data-ask-opt], #focus [data-work-pick], #focus .cm-council, #focus .life-you, #focus [data-hero-heir]'), note: document.getElementById('campNote') && !document.getElementById('campNote').hidden ? document.getElementById('campNote').innerText.replace(/\s+/g, ' ').slice(0, 90) : '' }));
      if (!v.ff) break;
      await p.waitForTimeout(200);
    }
    assert.ok(!v.ff, '«До следующей сцены» не кончилась за 6 минут');
    assert.ok(v.ask, `перемотка кончилась не на сцене: «${v.card}»`);
    ffRuns.push(`${s0.tick}→${v.tick}: ${v.card.slice(0, 60)}${v.note ? ` | письмо: ${v.note.slice(0, 50)}` : ''}`);
    if (Math.floor(v.tick / 360) > Math.floor(s0.tick / 360)) assert.match(v.note, /позади/, 'годы прошли, а письма нет');
    await p.evaluate(() => { const b = document.querySelector('#focus [data-ask-opt], #focus [data-work-pick]'); if (b) b.click(); else document.getElementById('focus').hidden = true; });
    await p.waitForTimeout(1200); await stageOver();
    await p.evaluate(() => { document.querySelector('#focus:not([hidden]) :is([data-cm-close],#cmEvX)')?.click(); document.getElementById('focus').hidden = true; window.__labTempo.play(); });
  }
  for (const r of ffRuns) console.log(`  до следующей сцены: ${r}`);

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
