// Звук деревни (65-village-sound) в браузере: node tools/sound-check.mjs
// 1. It is on after the first press and off by the player's own word; «off» is kept.
// 2. Every blow has its man: the axe and the hammer are heard only from one who is at that work now, a voice only from one who
//    speaks or stands with another; nothing is heard from further than the ear reaches; the calls are not a din.
// 3. Every voice can be played without an error, and the sum of them stays quiet (an offline rendering).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url), SIM = require('../dist/sim.cjs'), { chromium } = require('playwright'), T0 = Date.now();
let w; for (let seed = 5000; !w; seed += 131) { const S = SIM.newWorld(seed, {}); while (S.tick < 1000) SIM.step(S); const h = S.agents.filter(a => a.group && a.age >= 20 && a.age < 45 && a.house && S._g.get(a.group).members.some(i => ['wood', 'build'].includes(S._a.get(i).job)))[0]; if (!h) continue; SIM.setHero(S, h.id); SIM.queueDayIntent(S, { id: 'd', day: S.tick, revision: 1, kind: 'decide', args: { on: true } }); SIM.step(S); S.hero.asks = []; if (SIM.strollCan(S).ok) w = SIM.serialize(S); }
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await (await b.newContext({ viewport: { width: 900, height: 600 }, offline: true })).newPage(), errors = []; p.setDefaultTimeout(60000); p.on('pageerror', e => errors.push(String(e.stack || e).slice(0, 300)));
await p.addInitScript(() => { window.__noSea = 1; window.__winterFast = 'rough'; }); await p.goto('file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url))); await p.waitForFunction(() => window.__v3 && __v3().ready, null, { polling: 200 });
await p.locator('#loadFileInput').setInputFiles({ name: 'l.json', mimeType: 'application/json', buffer: Buffer.from(w) }); await p.waitForFunction(() => __lab().hero && document.querySelector('[data-stroll]') && __v3().actors.size > 3, null, { polling: 300 });
await p.evaluate(() => { __labPause(); document.getElementById('focus').hidden = true; }); await p.mouse.move(5, 5); await p.keyboard.press('Shift'); await p.waitForTimeout(300); assert.ok((await p.evaluate(() => __labSound())).on, 'звук не включился с первого нажатия');
await p.evaluate(() => __labStroll.open());
// he stands beside those who work; a blow is taken down together with what its man is doing at that moment
const seen = await p.evaluate(async () => {
  const S = __lab(), v = __v3(), out = { bad: [], n: {}, at: 0 }; let from = performance.now(), last = 0; const end = from + 16000;
  while (performance.now() < end) {
    if (performance.now() - last > 4000) { last = performance.now(); const busy = [...v.actors].filter(([id, a]) => (a.chopping || a.digging) && !a.hidden && id !== S.hero.id); const x = busy[out.at++ % Math.max(1, busy.length)]; if (x) __labStroll.put(x[1].x + 6, x[1].z + 6); }
    await new Promise(d => requestAnimationFrame(d)); const says = new Set(__labStroll.state().says.map(q => q[0]));
    for (const e of __labSound().log.filter(e => e.t > from)) { from = e.t; out.n[e.k] = (out.n[e.k] || 0) + 1; const a = v.actors.get(e.id); if (e.d > 95) out.bad.push(['далеко', e]); if (e.k === 'axe' && !(a && a.chopping) || (e.k === 'timber' || e.k === 'hoe') && !(a && a.digging) || e.k === 'say' && !says.has(e.id)) out.bad.push(['ничей', e]); }
  } return out;
});
assert.deepEqual(seen.bad, [], 'звук без хозяина'); const blows = (seen.n.axe || 0) + (seen.n.timber || 0) + (seen.n.hoe || 0); assert.ok(blows > 0, `никто не стучит: ${JSON.stringify(seen.n)}`); assert.ok(Object.values(seen.n).reduce((s, x) => s + x, 0) < 160, `гвалт: ${JSON.stringify(seen.n)}`);
const loud = await p.evaluate(() => __labSoundTry()); for (const [k, q] of Object.entries(loud)) assert.ok(q.peak > 0.0005 && q.peak < 0.35, `голос «${k}» ${q.peak < 0.001 ? 'не слышен' : 'слишком громок'}: ${q.peak}`);
await p.evaluate(() => __labStroll.close()); await p.waitForTimeout(400); await p.evaluate(() => { const c = document.getElementById('villageSound'); c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); }); assert.equal(await p.evaluate(() => localStorage.getItem('isleborn.sound')), '0', 'выключенный звук не запомнен');
assert.deepEqual(errors, []); await b.close(); console.log(`sound ok (${Math.round((Date.now() - T0) / 1000)} s): ${JSON.stringify(seen.n)}; громкость ${Object.entries(loud).map(([k, q]) => `${k} ${q.peak.toFixed(3)}`).join(', ')}`);
