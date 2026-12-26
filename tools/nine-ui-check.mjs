// «Девять дней» in the page (docs/NINE_DAYS.md): the harm comes by itself, the page opens over the game, the whole search
// is played with its own buttons on a Mac and an iPad, closed and opened again in the middle; nothing is wider than the
// screen, every deed is written in words, the end tells what was hidden, the world goes on.
// node tools/nine-ui-check.mjs [папка для снимков]   (около двух минут; нужен playwright)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { nineMove, die } from './nine-players.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const shots = process.argv[2], browser = await chromium.launch();
const DEV = { mac: { opt: { viewport: { width: 1440, height: 900 } }, play: 'careful', place: 0, a: 104, kind: 'barn', twist: 'plant' }, ipad: { opt: { viewport: { width: 1024, height: 768 }, hasTouch: true }, play: 'careful', place: 1, a: 46, kind: 'beat', twist: 'shield' } };
async function run(name, { opt, play, place, a, kind, twist }) {
  const page = await (await browser.newContext(opt)).newPage(), errs = [], R = die(5 + a); page.on('pageerror', e => errs.push(e.message)); page.setDefaultTimeout(60000); await page.addInitScript(() => { window.__noSea = 1; window.__winterFast = true; });
  const url = 'file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url)); await page.goto(url);
  let n = 0; const shot = async k => { if (shots) { await page.waitForTimeout(500); await page.screenshot({ path: `${shots}/${name}-${String(n++).padStart(2, '0')}-${k}.png` }); } };
  const click = sel => page.locator(sel).first().click({ timeout: 20000 });
  const wide = async at => { const bad = await page.evaluate(() => { const s = document.querySelector('.wn-side'), L = document.querySelector('.wn-left'); return [...document.querySelectorAll('#nineTable button,#nineTable .wn-card,#nineTable h1,#nineTable h2,#nineTable p,#nineTable li')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1); }).map(e => e.innerText.slice(0, 40)).concat([s, L].filter(e => e && e.scrollWidth > e.clientWidth + 1).map(e => e.className)); }); assert.deepEqual(bad, [], `${name}, ${at}: вылезает за экран`); const t = await page.evaluate(() => document.getElementById('nineTable').innerText); assert.ok(!/undefined|NaN|\[object|[{}|]/.test(t), `${name}, ${at}: ${(t.match(/.{0,40}(undefined|NaN|\[object|[{}|]).{0,40}/) || [])[0]}`); };
  await page.waitForSelector('[data-ts=winter]', { state: 'visible', timeout: 90000 });
  await page.evaluate(i => window.__labWinter.start(i), place); await page.waitForFunction(() => window.__labWinter.stage() === 'who', null, { timeout: 90000 });
  await page.evaluate(a => { window.__labWinter.leave(); document.body.classList.add('drawer-closed'); document.body.classList.remove('camp-setup'); document.getElementById('v2d')?.click(); window.__labHero(a); window.__labPause(); }, a);
  await page.waitForTimeout(400); await page.evaluate(() => { document.getElementById('focus').hidden = true; });
  for (let i = 0; i < 8 && !await page.evaluate(() => !!window.__labNine.can()); i++) { await page.evaluate(async () => { try { await window.__labAdvance(1); } catch (e) {} }); await page.waitForTimeout(150); }
  await page.evaluate(() => { window.__labPause(); if (window.__labWinter.stage() === 'plan') window.__labWinter.leave(); document.getElementById('focus').hidden = true; });
  const was = await page.evaluate(([kind, twist]) => { const S = window.__lab(), a = S._a.get(S.hero.id), w = a.wealth, q = window.__labNine.begin({ kind, twist }); return { q, w, now: a.wealth, tick: S.tick }; }, [kind, twist]); assert.ok(was.q.ok, `${name}: ${was.q.why}`); if (kind === 'barn') assert.ok(was.now < was.w * 0.7, 'амбар сгорел, а зерно на месте');
  // the winter against the chief may have opened in the same moment: one page after the other, never both
  for (let i = 0; i < 60 && !await page.evaluate(() => window.__labNine.state().on); i++) { if (await page.evaluate(() => window.__labWinter.stage() === 'plan')) await click('[data-wn=later]'); await page.waitForTimeout(300); }
  assert.equal(await page.evaluate(() => window.__labNine.state().on && window.__labNine.view().ph), 'new', `${name}: страница не открылась`); await wide('начало'); await shot('new'); await click('[data-nd="act:seek:0"]');
  let saved = false; const seen = {}, st = () => page.evaluate(() => { const v = window.__labNine.view(); return JSON.stringify([v.day, v.ph, v.bel, v.signs, v.people, v.plan]); });
  for (let i = 0; i < 90; i++) {
    const q = await page.evaluate(() => ({ s: window.__labNine.state(), v: window.__labNine.view(), next: !!document.querySelector('#nineTable [data-nd=next]') })), v = q.v, at = q.next ? 'итог' : v.ph;
    if (q.s.busy) { await page.waitForTimeout(100); continue; } await wide(at); if (!(seen[at] > 3)) { seen[at] = (seen[at] || 0) + 1; await shot(at); }
    if (q.next) { await click('#nineTable [data-nd=next]'); continue; } if (v.ph === 'end') break;
    if (v.ph === 'day' && v.day === 4 && !saved) { // closed in the middle and opened again: the same table, nothing lost
      saved = true; const now = await st(); await page.evaluate(() => window.__labStore().saveSlot('slot-nine')); await page.goto(url); await page.waitForSelector('[data-ts=continue]', { state: 'visible', timeout: 90000 }); await click('#tsMore'); await click('[data-ts-load="slot-nine"]'); await page.waitForFunction(() => window.__labNine.state().on, null, { timeout: 20000 }); assert.equal(await st(), now, `${name}: после загрузки другая партия`); continue;
    }
    const m = nineMove(v, play, R); assert.ok(m, `${name}: нет хода в «${v.ph}»`); const man = v.people.some(p => p.id === m.to) && v.ph === 'day';
    if (man) { await click(`#nineTable .wd-man[data-id="${m.to}"]`); await wide('человек'); if (!seen.man) { seen.man = 1; await shot('man'); } }
    await click(`#nineTable [data-nd="act:${m.op}:${m.to || 0}"]`);
  }
  const e = await page.evaluate(() => window.__labNine.view().end); assert.ok(e && e.name && e.hid.length, `${name}: конец не рассказал, что было скрыто`); const text = await page.evaluate(() => document.getElementById('nineTable').innerText); for (const t of [e.name, ...e.hid, ...e.after]) assert.ok(text.includes(t), `${name}: на экране нет «${t}»`);
  await click('[data-nd=live]'); await page.waitForFunction(() => !window.__labNine.state().on); const t0 = await page.evaluate(() => window.__lab().tick); assert.ok(t0 > was.tick + 3, `${name}: дни не шли`); await page.evaluate(() => window.__labAdvance(2)); assert.ok(await page.evaluate(() => window.__lab().tick) > t0, `${name}: мир встал`); await page.waitForTimeout(900); assert.ok(!await page.evaluate(() => window.__labNine.state().on), `${name}: страница открылась снова`); await shot('life');
  assert.deepEqual(errs, [], name); console.log(`${name}: «${e.name}» (${e.key})`); await page.context().close(); // it would go on drawing and slow the next one down
}
try { for (const k of Object.keys(DEV)) if (!process.argv[3] || process.argv[3] === k) await run(k, DEV[k]); console.log('nine-ui-check: ok'); } finally { await browser.close(); }
