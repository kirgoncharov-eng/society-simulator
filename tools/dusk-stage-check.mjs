// «Успеть» in the page (src/ui/49-dusk.js, docs/HERO.md). On a Mac: «Моё дело» shows what is left with a button for each;
// on the last evening all who have come sit round him; after the death the village stands at the fire and speaks in turn,
// one word over one head, «Дальше» goes to the next, then the card of the heirs opens with the same words; the fire is not
// shown twice. On a phone there is no film: the card has the words at once.
// node tools/dusk-stage-check.mjs [папка для снимков]   (≈ минута; нужен playwright)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const shots = process.argv[2], browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), T0 = Date.now();
async function start(opt, three) {
  const page = await (await browser.newContext(opt)).newPage(), errs = []; page.on('pageerror', e => errs.push(e.stack.slice(0, 300))); page.setDefaultTimeout(45000);
  await page.addInitScript(() => { window.__noSea = 1; window.__winterFast = 'film'; localStorage.setItem('sto-zim.called', '["x"]'); });
  await page.goto('file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url))); await page.waitForSelector('[data-ts=winter]', { state: 'visible' }); if (three) await page.waitForFunction(() => window.__v3().ready);
  await page.evaluate(() => window.__labWinter.start(0)); await page.waitForFunction(() => window.__labWinter.stage() === 'who');
  await page.evaluate(() => { window.__labWinter.leave(); document.body.classList.add('drawer-closed'); document.body.classList.remove('camp-setup'); window.__labHero(55); }); await page.waitForTimeout(1200); return { page, errs };
}
// his last year as the engine keeps it; days: how many are left
const last = (page, days, eve) => page.evaluate(([days, eve]) => {
  window.__labPause(); const S = window.__lab(), H = S.hero, a = S._a.get(H.id), o = S.agents.filter(m => m.group === a.group && m.id !== a.id && m.age > 20 && m.id !== a.spouse); a.age = 60; a.life = 60 + days / 360; H.asks = [];
  H.dusk = { t: S.tick - 200, told: 'all', L: o.slice(0, 3).map((m, i) => ({ id: i + 1, k: ['foe', 'thanks', 'word'][i], who: m.id, st: days > 60 && i ? 'open' : 'done', how: 'sorry', t: S.tick - 50, t0: S.tick - 900, what: 'внести 6 мер зерна', v: 6 })), rest: 0, came: 1, ...(days < 40 && { bed: S.tick - 20 }), ...(eve && { eve: 'e', eveT: S.tick - 1 }) };
  (o[1].bonds ||= {})[a.id] = ['debt', S.tick - 700, 0.8, 'кормил мою семью в голод']; window.__labWorker.reset(); return S.tick;
}, [days, eve]);
const day = page => page.evaluate(async () => { if (document.body.classList.contains('winter-on')) document.querySelector('[data-wn=later]')?.click(); document.getElementById('focus').hidden = true; if (!window.__lab().hero.dead) { window.__lab().hero.asks = []; window.__labWorker.reset(); } try { await window.__labAdvance(1); } catch (e) { /* a day cut short by a question */ } });
const shot = async (page, k) => { if (shots) await page.screenshot({ path: `${shots}/${k}.png` }); };
async function mac() {
  const { page, errs } = await start({ viewport: shots ? { width: 1440, height: 900 } : { width: 1024, height: 640 } }, true);
  // 1. «Моё дело»
  await last(page, 200); await day(page); const M = await page.evaluate(() => { const S = window.__lab(); S.hero.aim = 'dusk'; return window.__labAim(); });
  assert.ok(M.aim && M.aim.key === 'dusk' && M.aim.rows.length === 3, `«Успеть» не собрано: ${JSON.stringify(M.aim && M.aim.key)}`); assert.equal(M.aim.rows.filter(r => r.act).length, 2, 'кнопки не у всех, к кому можно пойти');
  // 2. the last evening
  await last(page, 5.5); let ask = null; for (let i = 0; i < 4 && !ask; i++) { await day(page); ask = await page.evaluate(() => { const q = ((window.__lab().scenes || {}).open || []).find(c => c.key === 'dusk.eve'); if (!q) return null; const e = document.createElement('button'); e.dataset.askOpen = q.ask; document.body.appendChild(e); e.click(); e.remove(); return q.ask; }); }
  assert.ok(ask, 'последнего вечера не было'); await page.waitForFunction(() => window.__labStage().on && window.__labStage().live); const e = await page.evaluate(() => window.__labStage()); assert.equal(e.key, 'dusk.eve'); assert.ok(e.cast.length >= 3, `вокруг него только ${e.cast.length}`); await page.waitForTimeout(shots ? 2500 : 100); await shot(page, 'eve');
  await page.evaluate(() => { document.getElementById('focus').hidden = true; }); await page.waitForFunction(() => !window.__labStage().on);
  // 3. the fire
  await last(page, 1.5, true); for (let i = 0; i < 5; i++) { await day(page); if (await page.evaluate(() => !!window.__lab().hero.dead)) break; }
  await page.keyboard.press('Shift'); await page.waitForFunction(() => window.__labDusk.on()); const F = await page.evaluate(() => window.__labDusk.fire()); assert.ok(F.lines.length >= 3, 'у костра почти никто не говорит'); assert.ok(await page.evaluate(() => document.getElementById('focus').hidden), 'карточка наследников закрыла костёр');
  const heard = []; for (let i = 0; i < 14; i++) {
    const s = await page.evaluate(() => ({ on: window.__labDusk.on(), at: window.__labDusk.at(), say: [...document.querySelectorAll('#stage .sg-say')].map(q => q.textContent), cap: document.querySelector('#stage .sg-cap b')?.textContent, box: document.querySelector('#stage .sg-cap')?.getBoundingClientRect().toJSON(), innerH: innerHeight })); if (!s.on) break;
    assert.ok(s.say.length <= 1, 'говорят двое сразу'); if (s.at >= 0 && s.say[0] && !heard.includes(s.at)) { heard.push(s.at); assert.equal(s.say[0], F.lines[s.at].text || '…'); assert.ok(s.cap.startsWith(F.lines[s.at].name), `подпись не о том: ${s.cap}`); } assert.ok(s.box.left >= 0 && s.box.bottom <= s.innerH, 'подпись не помещается');
    if (i === 2) await shot(page, 'fire'); await page.evaluate(at => { if (window.__labDusk.at() === at) document.querySelector('[data-dusk-next]')?.click(); }, s.at); await page.waitForFunction(([at, cap]) => !window.__labDusk.on() || window.__labDusk.at() !== at || document.querySelector('#stage .sg-cap b')?.textContent !== cap, [s.at, s.cap]);
  }
  assert.deepEqual(heard, F.lines.map((_, i) => i), `услышаны не все: ${heard}`); { const log = (await page.evaluate(() => window.__labSound())).log, said = new Set(log.filter(e => e.k === 'word').map(e => e.id)); assert.deepEqual(F.lines.filter(l => said.has(l.id) !== !!l.text).map(l => l.name), [], 'голос слышен не у тех, кто говорит'); assert.ok(log.some(e => e.k === 'lament'), 'у костра не поют'); } await page.waitForSelector('#focus .cm-dynasty', { state: 'visible' }); await words(page, F); await shot(page, 'card'); assert.equal(await page.evaluate(() => window.__labDusk.no()), 'уже показан'); assert.deepEqual(errs, []); console.log(`Мак: дел ${M.aim.rows.length}, вечером пришли ${e.cast.length}, у костра сказали ${F.lines.length} (${((Date.now() - T0) / 1000).toFixed(0)} с)`);
}
const words = async (page, F) => assert.deepEqual(await page.locator('.dk-fire li p').evaluateAll(l => l.map(p => p.firstChild.textContent)), F.lines.filter(l => l.text).map(l => `«${l.text}»`), 'слова на карточке не те, что у костра');
async function phone() {
  const { page, errs } = await start({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, false);
  await last(page, 1.5, true); for (let i = 0; i < 5; i++) { await day(page); if (await page.evaluate(() => !!window.__lab().hero.dead)) break; } await page.waitForSelector('#focus .dk-fire', { state: 'visible' }); await words(page, await page.evaluate(() => window.__labDusk.fire()));
  const w = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth, Math.max(...[...document.querySelectorAll('.dk-fire li')].map(l => l.getBoundingClientRect().right))]); assert.ok(w[2] <= w[1], `слова уезжают за край: ${w}`); assert.ok(!(await page.evaluate(() => window.__labDusk.on())), 'на телефоне костёр не играют'); await shot(page, 'phone'); assert.deepEqual(errs, []); console.log(`телефон: слова на карточке (${((Date.now() - T0) / 1000).toFixed(0)} с)`);
}
await Promise.all([mac(), phone()]); await browser.close(); console.log('dusk stage ok');
