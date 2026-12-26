// Звук деревни (65-village-sound) в браузере: node tools/sound-check.mjs
// 1. It is on after the first press and off by the player's own word; «off» is kept.
// 2. Every blow has its man: the axe and the hammer are heard only from one who is at that work now, a voice only from one who
//    speaks or stands with another; nothing is heard from further than the ear reaches; the calls are not a din.
// 2а. A village has one song and keeps it; no two villages have the same (65-stage-sound).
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
// the song: the same whenever it is asked for, another in another village, within what a man can sing; heard and not loud both ways
const song = await p.evaluate(async () => { const G = __lab().groups.filter(g => g.home && !g.dead).slice(0, 6), out = { one: [], two: [], bad: [] }; for (const g of G) { const T = __labSong(g.id); out.one.push(JSON.stringify(T)); out.two.push(JSON.stringify(__labSong(g.id))); if (T.notes.some(([s, l]) => !(s >= -4 && s <= 10) || !(l > 0)) || T.notes.length < 12) out.bad.push(T); } for (const slow of [false, true]) { const [l] = await __labSongTry(G[0].id, slow, 12); let m = 0, e = 0; for (const x of l) { m = Math.max(m, Math.abs(x)); e += x * x; } out[slow ? 'lament' : 'feast'] = [m, Math.sqrt(e / l.length)]; } return out; });
// at a feast beside him they play the song of that very village; when the feast is over they do not
const feast = await p.evaluate(async () => { const S = __lab(), me = S._a.get(S.hero.id), st = __labStroll.state(), was = S.rites, n = k => __labSound().log.filter(e => e.k === k), wait = ms => new Promise(d => setTimeout(d, ms)), at = { x: st.x + 30, z: st.y }; const before = n('song').length; S.rites = [{ kind: 'feast', x: at.x, y: at.z, t: S.tick, until: S.tick + 3, g: me.group }]; await wait(2500); const played = n('song').slice(before).map(e => e.id); S.rites = [{ kind: 'feast', x: at.x, y: at.z, t: S.tick - 5, until: S.tick - 1, g: me.group }]; await wait(9000); const after = n('song').length - before; S.rites = was; return { played, after, g: me.group }; });
assert.deepEqual(feast.played, [feast.g], 'на празднике не играют песню деревни'); assert.equal(feast.after, 1, 'праздник кончился, а музыка началась снова');
assert.deepEqual(song.one, song.two, 'песня меняется'); assert.equal(new Set(song.one).size, song.one.length, 'у двух деревень одна песня'); assert.deepEqual(song.bad, []); for (const k of ['feast', 'lament']) assert.ok(song[k][0] < 0.45 && song[k][1] > 0.004, `песня (${k}): ${song[k]}`);
await p.evaluate(() => __labStroll.close()); await p.waitForTimeout(400); await p.evaluate(() => { const c = document.getElementById('villageSound'); c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); }); assert.equal(await p.evaluate(() => localStorage.getItem('isleborn.sound')), '0', 'выключенный звук не запомнен');
assert.deepEqual(errors, []); await b.close(); console.log(`sound ok, песен ${song.one.length}, пик ${song.feast[0].toFixed(2)} и ${song.lament[0].toFixed(2)} (${Math.round((Date.now() - T0) / 1000)} s): ${JSON.stringify(seen.n)}; громкость ${Object.entries(loud).map(([k, q]) => `${k} ${q.peak.toFixed(3)}`).join(', ')}`);
