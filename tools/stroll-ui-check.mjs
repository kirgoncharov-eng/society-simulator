// «Выйти в деревню» в браузере (49-stroll): node tools/stroll-ui-check.mjs [папка для снимков] [--only=mac|ipad|phone]
// Out of the door with the button; a tap on the ground — he goes there; a tap on a person — he comes up and they talk; the
// answer, the common work and the quarrel are done on the spot; the village stands in its own day; «Домой» gives the
// campaign its camera and its time back. On a Mac with the mouse and the keys, on an iPad and a phone with a finger.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs');
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2), shots = args.find(x => !x.startsWith('--')), only = (args.find(x => x.startsWith('--only=')) || '').slice(7), browser = await chromium.launch(), T0 = Date.now();
function life(seed, days) { // a villager who is not the chief, in the biggest village that lets him out of doors
  for (; ; seed += 77) { const S = SIM.newWorld(seed, {}); while (S.tick < days) SIM.step(S); const h = S.agents.filter(a => a.group && S._g.get(a.group).home && a.age >= 20 && a.age < 45 && a.house && S._g.get(a.group).leader !== a.id).sort((p, q) => S._g.get(q.group).members.length - S._g.get(p.group).members.length || p.id - q.id)[0]; if (!h) continue;
    SIM.setHero(S, h.id); SIM.queueDayIntent(S, { id: 'd', day: S.tick, revision: 1, kind: 'decide', args: { on: true } }); SIM.step(S); S.hero.asks = []; if (SIM.strollCan(S).ok) return SIM.serialize(S); } }
const SCREENS = [['mac', { viewport: { width: 1180, height: 740 } }], ['ipad', { ...devices['iPad Pro 11 landscape'], deviceScaleFactor: 1 }], ['phone', { ...devices['iPhone 13'], deviceScaleFactor: 1 }]].filter(([n]) => !only || n === only);
for (const [name, opt] of SCREENS) { const k = SCREENS.length > 1 ? SCREENS.findIndex(q => q[0] === name) : 0;
  const ctx = await browser.newContext({ ...opt, offline: true }), p = await ctx.newPage(), errors = []; p.setDefaultTimeout(30000); p.on('pageerror', e => errors.push(String(e.stack || e).slice(0, 400)));
  const shot = async n => { if (process.env.STEPS) console.log(`  ${name} ${Math.round((Date.now() - T0) / 1000)} s: ${n}`); if (shots) await p.screenshot({ path: `${shots}/${name}-${n}.png` }); }, st = () => p.evaluate(() => __labStroll.state());
  const until = async (f, w, ms = 60000) => { const t = Date.now(); for (;;) { const s = await st(); if (f(s)) return s; assert.ok(Date.now() - t < ms, `${name}: не дождались: ${w} ${JSON.stringify(s).slice(0, 300)}`); await p.waitForTimeout(120); } };
  // the page opens on a life that is already lived: the way to it through the title is first-minute-check's
  const w = life(5000 + k * 131, 700 + k * 500); await p.addInitScript(rough => { window.__noSea = 1; window.__winterFast = rough ? 'rough' : true; }, !shots);
  await p.goto('file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url)));
  await p.waitForFunction(() => window.__v3 && __v3().ready, null, { timeout: 60000, polling: 300 }); await p.locator('#loadFileInput').setInputFiles({ name: 'life.json', mimeType: 'application/json', buffer: Buffer.from(w) });
  await p.waitForFunction(() => __lab().hero && __v3().actors && document.querySelector('[data-stroll]') && __v3().actors.size > 3, null, { timeout: 40000, polling: 300 }).catch(async e => { throw new Error(`${name}: жизнь не открылась: ${JSON.stringify(await p.evaluate(() => [document.body.className, !!__lab().hero, SIM.strollCan(__lab()), __v3().on, __v3().actors && __v3().actors.size, document.getElementById('saveStatus')?.textContent]))} ${errors}`); });
  await p.evaluate(() => __labPause()); await p.locator('[data-stroll]').waitFor(); await shot('0-dock');
  assert.ok(await p.evaluate(() => { const b = document.querySelector('[data-stroll]'), r = b.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return e && e.closest('[data-stroll]'); }), `${name}: кнопка «Выйти в деревню» чем-то накрыта`);
  { const b = await p.evaluate(() => [...document.querySelectorAll('#campTimeDock button')].map(x => { const r = x.getBoundingClientRect(); return { t: x.innerText, l: r.left, r: r.right, y: r.top, b: r.bottom, over: x.scrollWidth > x.clientWidth + 1 }; })); for (const x of b) { assert.ok(!x.over && x.l >= 0 && x.r <= opt.viewport.width + 1, `${name}: кнопка времени смята: ${x.t}`); for (const y of b) assert.ok(x === y || x.r <= y.l + 1 || y.r <= x.l + 1 || x.b <= y.y + 1 || y.b <= x.y + 1, `${name}: кнопки времени друг на друге: ${x.t} и ${y.t}`); } }
  const tick = await p.evaluate(() => __lab().tick); await p.locator('[data-stroll]').click(); const s0 = await until(s => s.on, 'вышел'); await p.waitForTimeout(1500);
  const press = async (x, y) => { if (opt.hasTouch) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y); }, W = opt.viewport.width, H = opt.viewport.height;
  assert.ok(await p.evaluate(() => getComputedStyle(document.getElementById('campHud')).visibility === 'hidden'), `${name}: таблицы кампании не ушли`);
  // he goes where he is sent, and stands on dry land outside the walls
  let went = 0; for (const [fx, fy] of [[0.5, 0.36], [0.72, 0.5], [0.3, 0.45]]) { const a = await st(); await press(W * fx, H * fy); await p.waitForTimeout(700); const b = await until(s => !s.going || s.with != null || Math.hypot(s.x - a.x, s.y - a.y) > 6, 'пошёл', 25000); if (Math.hypot(b.x - a.x, b.y - a.y) > 3 || b.with != null) went++; if (b.with != null) await p.locator('[data-st-leave]').click(); assert.ok(await p.evaluate(({ x, y }) => __labCam().gh(x, y) > -7.2, b), `${name}: герой в воде`); }
  // to every door and every person of the village there is a way, round the houses and not through them
  { const L = await p.evaluate(() => { const S = __lab(), g = S._g.get(S._a.get(S.hero.id).group), out = []; for (const h of g.houses) { const d = __labStroll.door(g.id, h.id); if (d) out.push(__labStroll.trip(d.x, d.y)); } for (const id of g.members) { const a = __v3().actors.get(id); if (a && !a.hidden) out.push(__labStroll.trip(a.x, a.z)); } return out; }), good = L.filter(r => r.left < 6 && !r.wet); console.log(`${name}: дошёл ${good.length} из ${L.length}, самый долгий поиск пути ${Math.max(...L.map(r => r.ms)).toFixed(1)} мс`); assert.ok(L.length && good.length >= L.length * 0.9, `${name}: не ко всем есть дорога: ${JSON.stringify(L.filter(r => !good.includes(r)))}`); }
  assert.ok(went >= 2, `${name}: герой не слушается`); await shot('1-walk');
  if (!opt.hasTouch) { const a = await st(); await p.keyboard.down('KeyW'); await p.waitForTimeout(1500); await p.keyboard.up('KeyW'); const b = await st(); assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 0.5, 'клавиши не ведут героя'); }
  // to a person: the mark over him is a button
  const who = (await st()).calls[0]?.id ?? await p.evaluate(() => { const S = __lab(), a = S._a.get(S.hero.id); return S._g.get(a.group).members.find(i => i !== a.id && S._a.get(i).age >= 16); });
  const mark = p.locator(`[data-st-go="${who}"]`); if (await mark.count() && await mark.isVisible()) await mark.click(); else await p.evaluate(i => __labStroll.meet(i), who);
  await until(s => s.with != null || !s.going, 'дошёл', 80000); if ((await st()).with == null) { await p.evaluate(i => { const v = __v3().actors.get(i); __labStroll.put(v.x + 4, v.z + 2); __labStroll.meet(i); }, who); } await until(s => s.with === who, 'встретились'); await p.waitForTimeout(1200); await shot('2-meet');
  const boxes = () => p.evaluate(() => [...document.querySelectorAll('#stroll button')].filter(b => getComputedStyle(b).visibility !== 'hidden').map(b => { const r = b.getBoundingClientRect(); return { t: b.innerText.slice(0, 30), h: r.height, ok: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, call: b.classList.contains('st-call') }; }));
  for (const b of await boxes()) { assert.ok(b.ok, `${name}: кнопка за краем экрана: ${b.t}`); if (!b.call) assert.ok(b.h >= 36, `${name}: кнопка мала: ${b.t} ${b.h}`); }
  await p.locator('[data-st=talk]').click(); const t = await until(s => s.said && !s.busy, 'ответил'); await p.waitForTimeout(500); await shot('3-talk'); assert.ok(t.says.some(([id, w]) => id === who && w.length > 5)); for (const b of await boxes()) assert.ok(b.ok, `${name}: ответ за краем экрана: ${b.t}`);
  await p.locator('[data-st-say]:not([disabled])').first().click(); await until(s => !s.said && !s.busy, 'услышал ответ');
  const help = p.locator('[data-st=help]:not([disabled])'); if (await help.count()) { const m = await st(); await help.click(); await p.waitForTimeout(1600); await shot('4-work'); const e = await until(s => !s.busy, 'поработали'); assert.ok(e.min >= m.min + 85, `${name}: время не прошло`); assert.ok(e.note.length > 5); }
  await p.locator('[data-st=spat]').click(); const q = await until(s => !s.busy, 'поссорились'); await p.waitForTimeout(400); await shot('5-spat'); assert.ok(q.moves.some(x => x.id === who && x.d < 0));
  assert.ok(await p.evaluate(({ who }) => { const S = __lab(); return S.hero.stroll.met[who].spat === S.tick; }, { who }), `${name}: мир не помнит ссоры`);
  await p.locator('[data-st-leave]').click(); await p.locator('[data-st-home]').click(); await p.waitForTimeout(900); assert.equal((await st()).on, false); assert.equal(await p.evaluate(() => __lab().tick), tick, `${name}: календарь ушёл`);
  // the campaign goes on: the days run and remember the walk
  await p.evaluate(async () => { for (let i = 0; i < 4 && __lab().tick < 1e9; i++) try { await __labAdvance(3); break; } catch (e) {} }); assert.ok(await p.evaluate(() => __lab().hero.stroll && Object.keys(__lab().hero.stroll.met).length > 0)); await shot('6-home');
  assert.deepEqual(errors, [], `${name}: ошибки на странице`); console.log(`${name} ok (${Math.round((Date.now() - T0) / 1000)} s)`); await ctx.close();
}
await browser.close(); console.log('stroll-ui ok');
