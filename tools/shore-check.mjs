// Первый день саги и темп (49-stroll, 49-pace) в браузере: node tools/shore-check.mjs [папка для снимков]
// «Новая сага» → «Сойти на берег»: the player stands among those who came with him before any table; he talks with one of
// them, «В путь» — and the time goes. Quiet days gather pace up to three a second and fall back when the player stirs.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright'), shots = process.argv[2], T0 = Date.now(), b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 1100, height: 700 }, offline: true })).newPage(), errors = []; p.setDefaultTimeout(60000); p.on('pageerror', e => errors.push(String(e.stack || e).slice(0, 300)));
await p.addInitScript(rough => { window.__noSea = 1; window.__winterFast = rough ? 'rough' : true; }, !shots);
await p.goto('file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url)) + '?seed=5000'); await p.waitForFunction(() => window.__v3 && __v3().ready, null, { polling: 200 }); await p.evaluate(() => __labTempo.title());
await p.getByText('Новая сага', { exact: true }).click(); await p.locator('button.hero-pick').first().click(); await p.getByText('Начать жить').waitFor(); await p.getByText('Сойти на берег').click();
const st = () => p.evaluate(() => __labStroll.state()), until = async (f, w) => { for (let t = Date.now(); ;) { const s = await st(); if (f(s)) return s; assert.ok(Date.now() - t < 30000, `не дождались: ${w} ${JSON.stringify(s)}`); await p.waitForTimeout(150); } };
await until(s => s.on, 'сошёл на берег'); assert.equal(await p.evaluate(() => __lab().tick), 0); await p.waitForTimeout(2500); if (shots) await p.screenshot({ path: `${shots}/shore.png` });
const who = await p.evaluate(() => { const S = __lab(), g = S._g.get(S._a.get(S.hero.id).group), me = __labStroll.state(); return g.members.filter(i => i !== S.hero.id && S._a.get(i).age >= 16 && __v3().actors.has(i)).sort((x, y) => { const d = i => { const a = __v3().actors.get(i); return Math.hypot(a.x - me.x, a.z - me.y); }; return d(x) - d(y); })[0]; });
await p.evaluate(i => __labStroll.meet(i), who); await until(s => s.with === who, 'подошёл'); await p.locator('[data-st=talk]').click(); await until(s => s.said && !s.busy, 'разговор'); assert.match(await p.locator('.st-know').innerText(), /1/, 'знакомство не посчитано');
await p.locator('[data-st-leave]').click(); await p.locator('[data-st-home]').click(); await p.waitForFunction(() => __labTempo.state().playing && __lab().tick > 0, null, { polling: 200 }); assert.ok(await p.evaluate(() => Object.keys(__lab().hero.stroll.met).length === 1), 'мир забыл разговор на берегу');
// the pace has one owner (49-pace): the life that begins on the shore goes at 1×, and nothing hurries it by itself
const pace = await p.evaluate(() => __labPace()); assert.deepEqual([pace.now, pace.k, pace.dayMs], [1, 1, [2000, 667, 167]], `на берегу время идёт не на 1×: ${JSON.stringify(pace)}`);
assert.deepEqual(errors, []); await b.close(); console.log(`shore ok (${Math.round((Date.now() - T0) / 1000)} s)`);
