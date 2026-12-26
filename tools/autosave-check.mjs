// Автосохранение in the page (49-autosave): a life goes on after the tab is closed without a word to the player.
// A new saga is begun, a season is lived, the page is opened anew: «Продолжить род» goes on with this very life at once.
// A manual save stays in the list; the short winter from the title and the title itself are not written.
// node tools/autosave-check.mjs   (около минуты; нужен playwright)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch(), T0 = Date.now(), url = 'file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url));
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), page = await ctx.newPage(), errs = []; await page.addInitScript(() => { window.__noSea = 1; }); page.on('pageerror', e => errs.push(e.message)); page.setDefaultTimeout(90000);
  const slots = () => page.evaluate(() => window.__labStore().listSlots()), title = async () => { await page.goto(url); await page.waitForSelector('[data-ts=winter]', { state: 'visible' }); await page.waitForTimeout(500); };
  const days = n => page.evaluate(async n => { const to = window.__lab().tick + n; for (let i = 0; i < 40 && window.__lab().tick < to; i++) try { await window.__labAdvance(Math.min(20, to - window.__lab().tick)); } catch (e) { await new Promise(r => setTimeout(r, 100)); } window.__labPause(); }, n);
  await title(); assert.equal((await slots()).length, 0); assert.ok(await page.locator('#tsMore').isHidden(), 'сохранений нет, а кнопка есть');
  // the short winter is not a life of the campaign
  await page.evaluate(() => window.__labWinter.start(0)); await page.waitForFunction(() => window.__labWinter.stage() === 'who'); await page.waitForTimeout(3500); assert.equal((await slots()).length, 0, 'короткая зима записалась как жизнь');
  // a life of the campaign: written at the start, then at the new season
  await page.evaluate(() => { window.__labWinter.leave(); document.body.classList.add('drawer-closed'); document.body.classList.remove('camp-setup'); const S = window.__lab(), g = S.groups.find(x => x.home && x.members.length > 7); window.__labHero(g.members.find(i => i !== g.leader && S._a.get(i).age >= 18)); window.__labPause(); });
  await page.waitForTimeout(400); await page.evaluate(() => { document.getElementById('focus').hidden = true; }); await days(1); await page.evaluate(() => { document.querySelector('[data-wn=later]')?.click(); });
  await page.waitForFunction(() => window.__labAuto().tick >= 0); const first = (await slots())[0]; assert.ok(first && first.auto && first.id.startsWith('auto-'), 'жизнь не записалась сама');
  await page.evaluate(() => window.__labStore().saveSlot('slot-hand')); await days(100); await page.evaluate(() => { document.querySelector('[data-wn=later]')?.click(); }); const was = await page.evaluate(() => { const S = window.__lab(); return [S.seed, S.hero.id, S.tick]; });
  // the season's save may be a few days old: the page looks every three seconds, and the days go on meanwhile
  const saved = () => page.waitForFunction(() => { const A = window.__labAuto(), t = window.__lab().tick; return !A.busy && Math.floor(A.tick / 90) === Math.floor(t / 90) && A.tick; }).then(h => h.jsonValue()); was[2] = await saved(); let l = await slots(); assert.equal(l.length, 2, `слотов ${l.length}`); assert.ok(l[0].auto && l[0].tick === was[2], 'новый сезон не записан');
  await title(); assert.ok(await page.locator('#tsContinueSub').innerText() === l[0].title, 'на титуле не последняя жизнь'); await page.click('#tsMore'); await page.waitForSelector('[data-ts-load="slot-hand"]'); assert.match(await page.locator('#tsSlotsList').innerText(), /сохранилось само/);
  await page.click('#tsContinue'); await page.waitForFunction(() => !document.body.classList.contains('title-screen')); const now = await page.evaluate(() => { const S = window.__lab(); return [S.seed, S.hero && S.hero.id, S.tick]; });
  assert.deepEqual(now.slice(0, 2), was.slice(0, 2), 'продолжилась другая жизнь'); assert.ok(now[2] >= was[2] && now[2] < was[2] + 5, `продолжили со дня ${now[2]}, а было ${was[2]}`);
  // a save opened from the menu shows the hero's yard, as «Продолжить» does, and not the shore the camera last stood over
  const eye = await page.evaluate(async () => { const st = window.__labStore(), r = st.restoreRecord(await st.loadSlot('slot-hand')), c = window.__labCam(); return [r.ok, c.follow, Math.hypot(c.view.x - c.yard.x, c.view.y - c.yard.y)]; });
  assert.ok(eye[0] && eye[1] && eye[2] < 1, `после загрузки из меню камера в ${Math.round(eye[2])} шагах от двора героя`);
  // many worlds: the three latest lives stay, the manual save is not touched
  await page.evaluate(async () => { const st = window.__labStore(); for (const n of [1, 2, 3, 4]) await st.saveSlot(`auto-${n}`, { auto: 1 }); }); await days(95); await page.evaluate(() => { document.querySelector('[data-wn=later]')?.click(); }); await saved();
  l = await slots(); assert.equal(l.filter(s => s.auto).length, 3, `своих записей ${l.filter(s => s.auto).length}`); assert.ok(l.some(s => s.id === 'slot-hand'), 'ручное сохранение пропало'); assert.deepEqual(errs, []);
  console.log(`autosave-check: ok — «${l[0].title}», запись ${Math.round(l[0].bytes / 1024)} КБ; ${Math.round((Date.now() - T0) / 1000)} с`);
} finally { await browser.close(); }
