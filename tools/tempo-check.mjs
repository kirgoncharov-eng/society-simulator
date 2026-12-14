// СХ.1 «Сезон как ход»: ровное время кампании в настоящей странице (нужен браузер, поэтому не в npm test).
// Сначала npm run build. Запуск: node tools/tempo-check.mjs [лет=1]
// Игрок начинает «Новую сагу», отвечает на каждый вопрос первым вариантом и больше ничего не трогает.
// Проверяем: за игровой год темп в кампании всегда «Дни» (режиссёр не сбрасывает его к герою и не скачет на «Годы»),
// время останавливают только вопросы, а итог года приходит письмом в углу и часы идут дальше.
// Чтобы год прошёл за минуты, день на «Днях» в этой странице короче (MODE_DAY_MS.days); сам ход дней — прежний.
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
  const speeds = await p.locator('#campTimeDock .ctd-sp').allInnerTexts();
  assert.deepEqual(speeds, ['Прожить день'], 'в кампании нет «Дни / Годы», только вход в живой день');

  const modes = new Map(), stops = [], notes = new Set();
  let idle = 0, last = -1;
  const t0 = Date.now(), end = years * 360 + 15; // a little past the turn of the year, to see its letter
  while (true) {
    const v = await p.evaluate(() => {
      const box = document.getElementById('focus'), note = document.getElementById('campNote');
      return {
        ...window.__labTempo.state(),
        ask: !box.hidden && !!box.querySelector('[data-ask-opt]'),
        card: box.hidden ? '' : box.innerText.replace(/\s+/g, ' ').slice(0, 120),
        note: note && !note.hidden ? note.innerText.replace(/\s+/g, ' ').slice(0, 80) : ''
      };
    });
    if (v.tick >= end) break;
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
      if (v.tick === last && ++idle > 6) {
        stops.push(['не вопрос', v.tick, v.card || '(без карточки)']);
        await p.evaluate(() => { document.getElementById('focus').hidden = true; window.__labTempo.play(); });
        idle = 0;
      }
    } else idle = 0;
    last = v.tick;
    await p.waitForTimeout(250);
  }

  // «Прожить день» (живой день С1.2-UI) остаётся: полоска дня, лесосека с карты, «К сезонам» — снова ровный темп
  await p.evaluate(() => { document.getElementById('campNote')?.setAttribute('hidden', ''); });
  // the HUD is redrawn every tick, so the buttons are pressed in the page itself
  await p.evaluate(() => document.querySelector('#campTimeDock [data-camp="speed:scene"]').click());
  await p.waitForTimeout(2500);
  const day = await p.evaluate(() => ({ mode: window.__labTempo.state().mode, bar: !document.getElementById('daySceneBar').hidden }));
  assert.deepEqual(day, { mode: 'scene', bar: true }, '«Прожить день» открывает живой день с полоской дня');
  assert.ok(await p.evaluate(() => window.__labTempo.forest()), 'щелчок по лесу принят');
  await p.waitForTimeout(1500);
  assert.ok(await p.getByText('Рубить здесь').first().isVisible(), 'лесосека с карты: есть «Рубить здесь»');
  await p.evaluate(() => document.querySelector('[data-ds-exit-day]').click());
  await p.waitForTimeout(1500);
  assert.equal((await p.evaluate(() => window.__labTempo.state())).mode, 'days', '«К сезонам» возвращает ровный темп');
  console.log('  живой день: полоска дня, «Рубить здесь» на лесосеке, «К сезонам» → Дни');

  const asks = stops.filter(s => s[0] === 'вопрос'), other = stops.filter(s => s[0] !== 'вопрос');
  console.log(`tempo-check: ${years} г. игры за ${Math.round((Date.now() - t0) / 1000)} с; темп: ${[...modes].map(([m, n]) => `${m} ×${n}`).join(', ')}`);
  console.log(`  остановок: на вопросах ${asks.length}, иных ${other.length}; писем в углу: ${notes.size}`);
  for (const s of stops) console.log(`  день ${s[1]} · ${s[0]}: ${s[2]}`);
  for (const n of notes) console.log(`  письмо: ${n}`);
  assert.deepEqual([...modes.keys()], ['days'], 'в кампании один темп — «Дни»');
  assert.equal(other.length, 0, 'время останавливают только вопросы');
  assert.ok([...notes].some(n => /Год \d+ позади/i.test(n)), 'итог года пришёл письмом');
  assert.deepEqual(errors, []);
  console.log('tempo-check: ok');
} finally {
  await browser.close();
}
