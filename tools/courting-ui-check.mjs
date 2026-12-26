// «Пять вечеров» in the page (docs/COURTING.md): the hero of the campaign goes courting — on a Mac and on an iPad.
// Checked: the button of an old order «свататься» opens the page; it names who decides and who else comes; nothing begins
// without consent; every evening can be played by clicks; nothing sticks out of the screen; a save made in the middle
// opens at the same table; the end is the world's own, and the life goes on. On a Mac it is played in the village itself
// (49-woo-town): every scene has its people, portraits clear of each other and of the panels, and the camera is given back;
// on an iPad the player turns to the list in the middle («Списком») and plays the bare page to the end.
// node tools/courting-ui-check.mjs [папка для снимков]   (около минуты; нужен playwright)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { courtingPlayers, die } from './courting-players.mjs';
import { boardClean } from './winter-board.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const shots = process.argv[2], browser = await chromium.launch(), T0 = Date.now(), { choose } = courtingPlayers(null);
const DEV = { mac: { opt: { viewport: { width: 1440, height: 900 } }, play: 'spy', place: 1, a: 48, b: 66 }, ipad: { opt: { viewport: { width: 1024, height: 768 }, hasTouch: true }, play: 'kind', place: 1, a: 64, b: 60, fork: 0 } };
async function run(name, { opt, play, place, a, b, fork }) {
  const page = await (await browser.newContext(opt)).newPage(), errs = [], R = die(11 + a); page.on('pageerror', e => errs.push(e.message)); page.setDefaultTimeout(60000);
  await page.addInitScript(f => { window.__noSea = 1; window.__winterFast = f; }, shots ? 'full' : 'rough'); // without pictures the field is drawn small: a check looks at the page
  const url = 'file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url)); await page.goto(url);
  let n = 0; const shot = async k => { if (shots) { await page.waitForTimeout(750); await page.screenshot({ path: `${shots}/${name}-${String(n++).padStart(2, '0')}-${k}.png` }); } };
  const click = sel => page.locator(sel).first().click({ timeout: 20000 }); // scrolls to it and tries again if the page has just been drawn anew
  const wide = async at => { const over = await page.evaluate(() => [...document.querySelectorAll('#wooTable button,#wooTable .wn-card,#wooTable h1,#wooTable h2,#wooTable p')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1); }).map(e => e.innerText.slice(0, 40))); assert.deepEqual(over, [], `${name}, ${at}: вылезает за экран`); const t = await page.evaluate(() => document.getElementById('wooTable').innerText); assert.ok(!/undefined|NaN|\[object|[<{\[][а-яё]*\|/.test(t), `${name}, ${at}: сломанная строка`); };
  // a known village in its third winter; the hero is a single one of it: on a Mac a man, on an iPad a woman
  await page.waitForSelector('[data-ts=winter]', { state: 'visible', timeout: 90000 });
  await page.evaluate(i => window.__labWinter.start(i), place); await page.waitForFunction(() => window.__labWinter.stage() === 'who', null, { timeout: 90000 });
  const pick = { a, b };
  await page.evaluate(a => { window.__labWinter.leave(); document.body.classList.add('drawer-closed'); document.body.classList.remove('camp-setup'); window.__labHero(a); window.__labPause(); }, a);
  await page.waitForTimeout(400); await page.evaluate(() => { document.getElementById('focus').hidden = true; });
  for (let i = 0; i < 8; i++) { await page.evaluate(async () => { try { await window.__labAdvance(1); } catch (e) {} }); if (await page.evaluate(id => !!window.__labWoo.can(id), pick.b)) break; await page.waitForTimeout(150); }
  await page.evaluate(() => { window.__labPause(); if (window.__labWinter.stage() === 'plan') window.__labWinter.leave(); document.getElementById('focus').hidden = true; });
  // the village under the page: the scene is alive, its people have portraits, nobody is under a panel
  const saw = new Set(), field = async at => {
    const s = await page.evaluate(() => window.__labWoo.state()); if (!s.town) return false; saw.add(s.key.replace(/\d+(:\d+)?$/, ''));
    await page.waitForFunction(() => window.__labWoo.state().live, null, { timeout: 20000 }); await boardClean(page, `${name}, ${at}, ${s.key}`, s.cast.length, ['.wo .wn-side', '.wo .wn-head', '.wo .wn-top', '.wo .wn-say']); return true;
  };
  // the winter against the chief may ask for its turn at the same time: one page after the other, never both
  const winter = async () => { await page.waitForTimeout(900); if (await page.evaluate(() => window.__labWinter.stage() === 'plan')) { assert.ok(!await page.evaluate(() => window.__labWoo.state().on), `${name}: две страницы сразу`); await click('[data-wn=later]'); } };
  await winter();
  // the old button of the person's card opens the page
  const c = await page.evaluate(id => { const S = window.__lab(); S.hero.asks = []; window.__labSelect(id); return window.__labWoo.can(id); }, pick.b); assert.ok(c && c.ok, `${name}: нельзя: ${c && c.why}`);
  if (await page.locator(`#card [data-hero-cmd="court:${pick.b}"]:not(:disabled)`).count()) await click(`#card [data-hero-cmd="court:${pick.b}"]`); else await page.evaluate(id => window.__labWoo.open(id), pick.b);
  await page.waitForFunction(() => window.__labWoo.state().stage === 'plan'); await wide('план'); assert.ok(await field('план'), `${name}: сватовство не в деревне`); await shot('plan');
  const text = await page.evaluate(() => document.getElementById('wooTable').innerText); assert.ok(text.includes(c.kname) && (!c.rname || text.includes(c.rname)), `${name}: не сказано, кто решает и кто ещё ходит`);
  await click('[data-wo=later]'); assert.ok(!await page.evaluate(() => window.__labWoo.state().town || document.body.classList.contains('woo-town')), `${name}: сцена осталась после отказа`); assert.equal(await page.evaluate(() => window.__labWoo.view()), null, `${name}: началось без согласия`);
  await winter(); await page.evaluate(id => { window.__labPause(); window.__labWoo.open(id); }, pick.b); await click('[data-wo=begin]'); await page.waitForFunction(() => window.__labWoo.state().stage === 'play');
  let saved = false; const seen = {};
  for (let i = 0; i < 90; i++) {
    const q = await page.evaluate(() => ({ s: window.__labWoo.state(), v: window.__labWoo.view(), over: !!document.querySelector('#wooTable [data-wo=next]') })), v = q.v, at = q.over ? 'итог' : `${q.s.stage}-${v.ph}`;
    if (q.s.busy) { await page.waitForTimeout(120); continue; } await wide(at); if (await field(at)) seen.town = (seen.town || 0) + 1; else seen.list = (seen.list || 0) + 1; if (!(seen[at] > 1)) { seen[at] = (seen[at] || 0) + 1; await shot(at); }
    if (q.s.stage === 'end') break; if (q.over) { await click('#wooTable [data-wo=next]'); continue; }
    if (q.s.stage === 'sum') { await click('[data-wo=sum]'); continue; }
    if (v.ph === 'eve' && v.even === 3 && !saved) { // closed in the middle and opened again: the same table, nothing lost
      saved = true; const st = () => page.evaluate(() => { const v = window.__labWoo.view(); return [v.even, v.ph, v.h, v.kv, v.wealth, v.plan && v.plan.k, v.bname]; }), was = await st();
      await page.evaluate(() => window.__labStore().saveSlot('courting-check')); await page.goto(url); await page.waitForSelector('[data-ts=continue]', { state: 'visible', timeout: 90000 });
      await click('#tsMore'); await click('[data-ts-load="courting-check"]'); await page.waitForFunction(() => window.__labWoo.state().stage === 'play', null, { timeout: 20000 }); assert.deepEqual(await st(), was, `${name}: после загрузки вечер другой`); if (name === 'ipad') { await click('[data-wo=flat]'); assert.ok(!await page.evaluate(() => window.__labWoo.state().town), 'ipad: «Списком» не сработало'); } continue;
    }
    const m = v.ph === 'choice' && fork !== undefined ? v.fork.opts[fork] : choose(v, play, R); if (v.ph === 'eve') { await click(`button.wn-tok[data-wo="pick:${m.to}"], .wo-track [data-wo="pick:${m.to}"], .wo-who [data-wo="pick:${m.to}"]`); await wide('человек'); if (!seen.who) { seen.who = 1; await shot('who'); } await click(`.wn-side [data-wo="act:${m.op}:${m.to}"]`); } else await click(`#wooTable [data-wo="act:${m.op}:0"]`);
  }
  if (name === 'mac') { assert.ok(!seen.list, 'mac: часть вечеров прошла без деревни'); for (const k of ['plan', 'eve', 'deed', 'other', 'table', 'end:']) assert.ok([...saw].some(s => s.startsWith(k)), `mac: сцены «${k}» не было: ${[...saw].join(', ')}`); } else assert.ok(seen.town > 3 && seen.list > 3, 'ipad: не сыграны оба вида');
  const e = await page.evaluate(() => window.__labWoo.view().end); assert.ok(e, `${name}: до конца не дошло`);
  await click('[data-wo=live]'); await page.waitForFunction(() => !document.body.classList.contains('woo-on') && !document.body.classList.contains('woo-town')); assert.equal(await page.evaluate(() => window.__v3().cam.near), 2, `${name}: камера не отдана`); await page.waitForTimeout(500);
  const now = await page.evaluate(b => { window.__labPause(); const S = window.__lab(), a = S._a.get(S.hero.id); return { sp: a.spouse, b, words: (S.oaths || []).filter(o => o.k === 'bride').length, tick: S.tick }; }, pick.b); await shot('after');
  if (['wed', 'cold', 'run'].includes(e.how)) assert.equal(now.sp, pick.b, `${name}: свадьба была, а жены нет`); else assert.ok(!now.sp, `${name}: свадьбы не было, а в паре`);
  assert.equal(now.words, e.how === 'run' ? 0 : e.prom.length, `${name}: обещания потерялись`);
  await winter();
  await page.evaluate(async () => { try { await window.__labAdvance(3); } catch (e) {} }); assert.ok(await page.evaluate(t => window.__lab().tick > t, now.tick), `${name}: жизнь не пошла дальше`);
  assert.deepEqual(errs, [], `${name}: ошибки страницы`);
  console.log(`${name}: «${e.name}» (${e.how}), обещаний ${e.prom.length}; ${Math.round((Date.now() - T0) / 1000)} с`);
}
try { await Promise.all(Object.entries(DEV).filter(([k]) => !process.env.DEV || process.env.DEV === k).map(([k, o]) => run(k, o))); console.log('courting-ui-check: ok'); } finally { await browser.close(); }
