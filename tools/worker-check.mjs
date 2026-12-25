// Разбор-1: the campaign with the real background worker (the way a player has it), node tools/worker-check.mjs
// The worker sends a fresh copy of the world every day and is a step ahead while it counts the next one.
// 1. «Вы в летописи» does not start over every day: what was shown yesterday is not shown again (LIFE resets once).
// 2. An order given while the worker counts the next day is not refused for the date: it goes to the new day.
// 3. Разбор 6: an order given just as the world pauses in the same world (a card opens and the worker is put back to
//    the page's world before it has answered) is not lost: it goes to the world as it now stands, and is applied.
//    Run alone: node tools/worker-check.mjs pause
// Needs a browser, so not in npm test.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const DAYS = +(process.argv[2] || 40);
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, offline: true });
  const p = await ctx.newPage(), errors = [];
  p.on('pageerror', e => errors.push(String(e)));
  await p.goto('file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url)));
  await p.waitForTimeout(2500);
  await p.getByText('Новая сага', { exact: true }).click(); await p.waitForTimeout(800);
  await p.locator('button.hero-pick').nth(1).click(); await p.waitForTimeout(1500);
  await p.getByText('Начать жить').click(); await p.waitForTimeout(1000);
  assert.ok(await p.evaluate(() => window.__labWorker.hasWorker()), 'no worker: the check needs the real one');
  await p.evaluate(() => window.__labTempo.dayMs(40));
  // what a player does to let the time go on: answers the question, closes the card, presses «Идти». «Зима против вождя»,
  // «Пять вечеров» and «Девять дней» take the whole screen, and the world waits for them: he puts them off or leaves them
  await p.evaluate(() => { window.__go = () => {
    const away = ['[data-wn=later]', '[data-wo=later]', '[data-nd=live]', '[data-nd=quit]', '[data-nd=exit]'].map(q => document.querySelector(q)).find(Boolean); if (away) { away.click(); return; }
    const f = document.getElementById('focus'), b = f.querySelector('[data-ask-opt]:not(:disabled), #go, .cm-council-go, #cmEvX'); if (f.hidden) ; else if (b) b.click(); else f.hidden = true; window.__labTempo.play(); }; });
  const go = () => p.evaluate(() => window.__go());
  if (process.argv[2] === 'pause') {
    let given = 0, lost = 0, applied = 0;
    for (let k = 0; k < 12; k++) {
      await go(); await p.waitForTimeout(150 + 37 * k);
      const r = await p.evaluate(async () => { const before = Object.keys(window.__lab().intentResults || {}).length; const ok = await window.__labWorker.lookPaused(); return { ok, before }; });
      if (r.ok === null) continue;
      given++; if (!r.ok) lost++;
      await go(); // a slow machine needs more than a blink for the next day; a lost order would never come, however long one waits
      if (await p.waitForFunction(n => { const N = window.__lab(), d = performance.now(); if (N.tick === window.__goT && d - window.__goAt > 1000) { window.__go(); window.__goAt = d; } else if (N.tick !== window.__goT) { window.__goT = N.tick; window.__goAt = d; }
        return Object.values(N.intentResults || {}).filter(x => x.result && x.result.ok !== undefined).length > n; }, r.before, { timeout: 15000, polling: 200 }).then(() => true, () => false)) applied++;
    }
    console.log(`worker pause: приказов с паузой ${given}, потеряно ${lost}, применено ${applied}`);
    assert.ok(given >= 6, `too few orders (${given})`); assert.equal(lost, 0, 'an order given as the world paused was lost');
    assert.ok(applied >= given - 1, `orders not applied: ${applied} of ${given}`); assert.deepEqual(errors, []);
    console.log('worker pause: ok'); process.exit(0);
  }
  const t0 = await p.evaluate(() => window.__lab().tick), res0 = await p.evaluate(() => window.__labLife.resets());
  let busyOrders = 0, refused = 0, last = t0;
  // on a slow machine many days go by between two looks: then it watches longer, till there are orders enough to judge
  for (let k = 0; k < 4000 && (last - t0 < DAYS || busyOrders < 2 && last - t0 < DAYS * 12); k++) {
    // an order at the moment the worker is a day ahead
    const r = await p.evaluate(async () => {
      for (let t = performance.now(); performance.now() - t < 3000;) { if (window.__labWorker.busy()) return window.__labWorker.look(); await new Promise(r => setTimeout(r, 1)); }
      return null;
    });
    if (r !== null) { busyOrders++; if (!r) refused++; }
    last = await p.evaluate(() => window.__lab().tick);
    if (r === null || !(await p.evaluate(() => window.__labTempo.state().playing))) await go();
    await p.waitForTimeout(30);
  }
  const resets = await p.evaluate(() => window.__labLife.resets()) - res0;
  const shown = await p.evaluate(() => window.__labLife.shown().map(x => x.id));
  console.log(`worker: ${last - t0} дней; приказов во время счёта ${busyOrders}, отказано ${refused}; летопись начиналась заново ${resets} раз; показано ${shown.length}`);
  assert.ok(last - t0 >= DAYS, `only ${last - t0} days went by`);
  assert.equal(refused, 0, 'an order given while the worker counted was refused');
  assert.ok(busyOrders >= 2, `too few orders while the worker counted (${busyOrders})`);
  assert.equal(resets, 0, '«Вы в летописи» started over while the same life went on');
  assert.equal(new Set(shown).size, shown.length, 'one event was shown twice');
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
console.log('worker: ok');
