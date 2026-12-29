// «Зима против вождя» in the page (docs/ONE_WINTER.md): the hero of the campaign takes the chief's place — or loses.
// On an iPad he promises to everyone, wins and then keeps his word; on a Mac he dares nothing, loses and leaves with his
// friends (the manners are those of winter-players, so the end is known). Checked: «Моё дело» leads to the winter, the page
// tells the stake before it begins, the table is the campaign's (no «Ещё раз», no title), nothing sticks out, the life goes
// on from the end, a word of the winter is kept.
// node tools/winter-camp-ui-check.mjs [папка для снимков]   (около минуты; нужен playwright)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { move, die } from './winter-players.mjs';
import { winterBoard } from './winter-board.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const shots = process.argv[2], browser = await chromium.launch(), T0 = Date.now();
const DEV = { mac: { opt: { viewport: { width: 1440, height: 900 } }, place: 1, id: 46, play: 'timid', seed: 5 }, ipad: { opt: { viewport: { width: 1024, height: 768 }, hasTouch: true }, place: 2, id: 46, play: 'liar', seed: 5 } };
// the page may have a day of its own on the way: then the asked days are asked again
const days = (page, n) => page.evaluate(async n => { const to = window.__lab().tick + n; for (let i = 0; i < 20 && window.__lab().tick < to; i++) try { await window.__labAdvance(to - window.__lab().tick); } catch (e) { await new Promise(r => setTimeout(r, 100)); } window.__labPause(); }, n);
// the page of the winter waits while a card is open, and on a slow page «Кто вы» may open after it was closed: closed again, as the player does
const plan = async (page, name) => { for (let i = 0; i < 120; i++) { if (await page.evaluate(() => { if (window.__labWinter.stage() === 'plan') return true; document.getElementById('focus').hidden = true; return false; })) return; await page.waitForTimeout(250); } assert.fail(`${name}: страница зимы не пришла`); };
async function run(name, { opt, place, id, play, seed }) {
  const page = await (await browser.newContext(opt)).newPage(), errs = [], whim = die(seed); page.on('pageerror', e => errs.push(e.message)); page.setDefaultTimeout(60000);
  await page.addInitScript(f => { window.__noSea = 1; window.__winterFast = f; }, shots ? 'full' : 'rough');
  await page.goto('file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url)));
  let n = 0; const shot = async k => { if (shots) { await page.waitForTimeout(750); await page.screenshot({ path: `${shots}/${name}-${String(n++).padStart(2, '0')}-${k}.png` }); } };
  const click = async sel => { const b = page.locator(sel).first(); await b.scrollIntoViewIfNeeded(); await b.click({ timeout: 20000 }); };
  const wide = async () => { const over = await page.evaluate(() => [...document.querySelectorAll('#winterTable button,#winterTable .wn-card,#winterTable h1,#winterTable h2')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1); }).map(e => e.innerText.slice(0, 40))); assert.deepEqual(over, [], `${name}: за краем экрана`); };
  // a known village in its third winter, and a neighbour of the chief for the hero
  await page.waitForSelector('[data-ts=winter]', { state: 'visible', timeout: 90000 });
  await page.evaluate(i => window.__labWinter.start(i), place); await page.waitForFunction(() => window.__labWinter.stage() === 'who', null, { timeout: 90000 });
  await page.evaluate(i => { window.__labWinter.leave(); document.body.classList.add('drawer-closed'); document.body.classList.remove('camp-setup'); document.getElementById('v2d')?.click(); window.__labHero(i); window.__labPause(); }, id);
  // he takes his life into his own hands at the next dawn
  await page.waitForTimeout(400); await page.evaluate(() => { document.getElementById('focus').hidden = true; }); await days(page, 1);
  // it is not his first aim until he has chosen it, and he chooses it by the tab (that the page calls him afterwards — fast-run-check)
  assert.notEqual(await page.evaluate(() => window.__labAim().aim.key), 'power', `${name}: место вождя стоит целью, хотя игрок его не выбирал`);
  await page.evaluate(() => { window.__labPause(); if (document.body.classList.contains('winter-on')) window.__labWinter.leave(); document.getElementById('focus').hidden = true; document.querySelector('[data-aim-key=power]').click(); }); await page.waitForSelector('#campAim [data-winter-open]'); await click('#campAim [data-winter-open]');
  await plan(page, name); await wide(); await shot('plan');
  const c = await page.evaluate(() => window.__labWinter.camp().can), text = await page.evaluate(() => document.getElementById('winterTable').innerText);
  assert.ok(c.ok && text.includes(`${c.need} из ${c.of}`) && text.includes(c.lose) && text.includes(c.win), `${name}: ставка не названа`);
  // not yet: the world stands as it was, and «Моё дело» keeps the way in
  await click('[data-wn=later]'); await page.waitForFunction(() => !document.body.classList.contains('winter-on')); assert.equal(await page.evaluate(() => window.__labWinter.view()), null, `${name}: зима началась без согласия`);
  await page.evaluate(() => { window.__labPause(); document.querySelector('[data-aim-key=power]')?.click(); }); await page.waitForSelector('#campAim [data-winter-open]'); await shot('aim');
  // on the iPad the winter begins on the village itself and after two weeks goes on in the list; on the Mac the flat map
  // leaves the three columns from the start
  let town = name === 'ipad'; if (town) { await page.evaluate(() => document.getElementById('v3d').click()); await page.waitForTimeout(1500); }
  await click('#campAim [data-winter-open]'); await click('[data-wn=begin]'); await page.waitForFunction(() => window.__labWinter.stage() === 'play'); await shot('day');
  let v0 = await page.evaluate(() => window.__labWinter.view()); assert.ok(v0.camp && v0.need === c.need && v0.for === c.start && v0.grain === c.grain, `${name}: зима началась не с тем, что обещано на странице`);
  for (let i = 0; i < 110; i++) {
    const q = await page.evaluate(() => ({ s: window.__labWinter.stage(), busy: window.__labWinter.busy(), v: window.__labWinter.view(), over: !!document.querySelector('.wn-res') })), v = q.v;
    if (q.busy) { await page.waitForTimeout(150); continue; } if (q.s === 'end') break;
    if (q.over) { await click('.wn-res [data-wn=next]'); continue; }
    if (q.s === 'vote') { await page.waitForSelector('[data-wn=verdict]'); await shot('voted'); await click('[data-wn=verdict]'); continue; }
    const m = move(v, whim, play); if (town && v.week === 3 && v.ph === 'day') { await click('[data-wn=flat]'); town = false; assert.equal(await page.locator('.wn-cols .wn-col').count(), 3, `${name}: списка нет`); }
    if (town) await winterBoard(page, `${name}, неделя ${v.week}, ${v.ph}`); if (m.to) await click(`[data-wn="pick:${m.to}"]`); await click(`.wn-side [data-wn="act:${m.op}:${m.to}"]`);
  }
  const e = await page.evaluate(() => window.__labWinter.view().end); assert.ok(e && e.camp, `${name}: до конца не дошло`); await wide(); await shot('end');
  assert.equal(await page.locator('#winterTable [data-wn=again], #winterTable [data-wn=title]').count(), 0, `${name}: в кампании предлагают «ещё раз» или титул`);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('sto-zim.winter') || '{}').n), undefined, `${name}: зима кампании попала в книгу короткой игры`);
  const st = () => page.evaluate(() => { const S = window.__lab(), a = S._a.get(S.hero.id), g = a && S._g.get(a.group); return { tick: S.tick, alive: !!a, g: g && g.id, lead: !!g && g.leader === a.id, words: (S.oaths || []).filter(o => o.k === 'spring').map(o => ({ id: o.id, w: o.what.w, st: o.st })), n: g ? g.members.length : 0 }; });
  const was = await st(); await click(e.split ? '[data-wn=split]' : '[data-wn=live]'); await page.waitForFunction(() => !document.body.classList.contains('winter-on')); await page.waitForTimeout(600); await page.evaluate(() => window.__labPause());
  let now = await st(); await shot('after');
  if (play === 'liar') assert.ok(e.how === 'win' && now.words.length, `${name}: ждали победы с обещаниями, а вышло ${e.how}, слов ${now.words.length}`); else assert.ok(e.how === 'loss' && e.split, `${name}: ждали ухода со своими, а вышло ${e.how}`);
  if (e.how === 'win') assert.ok(now.lead, `${name}: победил, а вождь другой`);
  if (e.split) assert.ok(now.lead && now.g !== was.g && now.n > 3, `${name}: увести своих не вышло`);
  if (e.exiled) assert.notEqual(now.g, v0.g, `${name}: изгнан, а живёт в деревне`);
  // the new chief keeps a word of the winter from «Моё дело»
  const due = now.words.find(w => ['seat', 'land'].includes(w.w) && w.st === 'open');
  if (e.how === 'win' && due) {
    await page.evaluate(() => { document.getElementById('focus').hidden = true; document.querySelector('[data-aim-key=chief]')?.click(); }); await page.waitForSelector(`#campAim [data-oath-keep="${due.id}"]`); await shot('word');
    await click(`#campAim [data-oath-keep="${due.id}"]`); await page.waitForTimeout(300); await days(page, 2); now = await st();
    assert.equal(now.words.find(w => w.id === due.id).st, 'kept', `${name}: обещание зимы не исполнилось`);
  }
  assert.deepEqual(errs, [], `${name}: ошибки страницы`);
  console.log(`${name}: ${e.name}, ${e.how}${e.split ? `, увёл ${e.split.length}` : e.exiled ? ', изгнан' : ''}; обещаний ${now.words.length}${due ? ', одно исполнено' : ''}; ${Math.round((Date.now() - T0) / 1000)} с`);
}
// a third way: from the chief's own card; the winter is saved in the middle and opened again; then the hero thinks better of it
async function quit(name, { opt, place, id }) {
  const page = await (await browser.newContext(opt)).newPage(), errs = []; page.on('pageerror', e => errs.push(e.message)); page.setDefaultTimeout(60000);
  await page.addInitScript(f => { window.__noSea = 1; window.__winterFast = f; }, shots ? 'full' : 'rough'); const url = 'file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url)), click = sel => page.locator(sel).first().click({ timeout: 20000 });
  await page.goto(url); await page.waitForSelector('[data-ts=winter]', { state: 'visible', timeout: 90000 });
  await page.evaluate(i => window.__labWinter.start(i), place); await page.waitForFunction(() => window.__labWinter.stage() === 'who', null, { timeout: 90000 });
  await page.evaluate(async i => { window.__labWinter.leave(); document.body.classList.add('drawer-closed'); document.body.classList.remove('camp-setup'); window.__labHero(i); window.__labPause(); }, id);
  await page.waitForTimeout(400); await page.evaluate(() => { document.getElementById('focus').hidden = true; }); await days(page, 1);
  // he has nothing against the chief and has not thought of his place: the page does not come by itself
  await page.waitForTimeout(2000); assert.equal(await page.evaluate(() => window.__labWinter.stage() === 'plan' || document.body.classList.contains('winter-on')), false, `${name}: мирного соседа позвали против вождя`);
  const L = await page.evaluate(() => { window.__labPause(); document.getElementById('focus').hidden = true; /* on a busy machine «Кто вы» opens later than it was put away above */ const S = window.__lab(), g = S._g.get(S._a.get(S.hero.id).group); window.__labSelect(g.leader); return g.leader; }); await page.waitForSelector('#card [data-winter-open]:not(:disabled)'); if (shots) await page.screenshot({ path: `${shots}/${name}-card.png` });
  await click('#card [data-winter-open]'); await click('[data-wn=begin]'); await page.waitForFunction(() => window.__labWinter.stage() === 'play');
  const m = await page.evaluate(() => window.__labWinter.view()).then(v => move(v, die(1), 'honest')); await click(`[data-wn="pick:${m.to}"]`); await click(`.wn-side [data-wn="act:${m.op}:${m.to}"]`);
  const was = await page.evaluate(async () => { await window.__labStore().saveSlot('winter-check'); const v = window.__labWinter.view(); return [v.week, v.ph, v.for, v.grain]; });
  await page.goto(url); await page.waitForSelector('[data-ts=continue]', { state: 'visible', timeout: 90000 }); await click('#tsMore'); await click('[data-ts-load="winter-check"]'); await page.waitForFunction(() => window.__labWinter.stage() === 'play', null, { timeout: 20000 });
  assert.deepEqual(await page.evaluate(() => { const v = window.__labWinter.view(); return [v.week, v.ph, v.for, v.grain]; }), was, `${name}: после загрузки зима другая`);
  await click('.wn-top [data-wn=exit], [data-wn=exit]'); if (shots) await page.screenshot({ path: `${shots}/${name}-ask.png` }); await click('.wn-over [data-wn=quit]'); await page.waitForFunction(() => window.__labWinter.stage() === 'end'); if (shots) await page.screenshot({ path: `${shots}/${name}-end.png` });
  await click('[data-wn=live]'); await page.waitForFunction(() => !document.body.classList.contains('winter-on')); await page.waitForTimeout(1800);
  assert.ok(await page.evaluate(L => { const S = window.__lab(), g = S._g.get(S._a.get(S.hero.id).group); return !document.body.classList.contains('winter-on') && g.leader === L; }, L), `${name}: после отказа вождь другой или стол открылся снова`);
  assert.deepEqual(errs, [], `${name}: ошибки страницы`); console.log(`${name}: с карточки вождя, сохранено и открыто снова, отступился; ${Math.round((Date.now() - T0) / 1000)} с`);
}
try { await Promise.all([...Object.entries(DEV).map(([k, o]) => run(k, o)), quit('small', { opt: { viewport: { width: 1280, height: 720 } }, place: 0, id: 55 })]); console.log('winter-camp-ui-check: ok'); } finally { await browser.close(); }
