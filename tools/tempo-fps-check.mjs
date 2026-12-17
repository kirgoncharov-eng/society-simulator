// ИВ5 «Темп не зависит от кадров»: node tools/tempo-fps-check.mjs [секунд=30] [--page=путь-к-index.html]
// The campaign at «Дни» (a day a second) is played in 2D and 3D with the frames held to 60 and 15 a second, and in 2D at
// 4 and 0.8 a second. Game days per second of play must agree within 10 %. Headless 3D draws slower than
// 15 frames anyway: then it is the slowest case, and the point stands — fewer frames, not fewer days.
// Needs a browser, so not in npm test. The world does not change: only the page's clock.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const SEC = +(process.argv.find(x => /^\d+$/.test(x)) || 30);
const PAGE = (process.argv.find(x => x.startsWith('--page=')) || '').slice(7) || fileURLToPath(new URL('../dist/index.html', import.meta.url));
const pageURL = pathToFileURL(PAGE);
pageURL.searchParams.set('seed', '5000');
const CASES = [['2d', 60], ['2d', 15], ['3d', 60], ['3d', 15], ['2d', 4], ['2d', 0.8]];

async function play(view, fps) {
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, offline: true, reducedMotion: 'reduce' });
    // hold the frames: the next one no sooner than 1/fps after the last
    await ctx.addInitScript(`{ const raf = window.requestAnimationFrame.bind(window); let last = 0;
      window.requestAnimationFrame = cb => window.__fpsTempoLimit
        ? setTimeout(() => raf(t => { last = performance.now(); cb(t); }), Math.max(0, last + 1000 / ${fps} - performance.now()))
        : raf(cb); }`);
    const p = await ctx.newPage(), errors = [];
    p.on('pageerror', e => errors.push(String(e)));
    await p.goto(pageURL.href);
    await p.evaluate(() => {
      document.getElementById('v2d').click();
      window.__labTempo.title();
    });
    await p.getByText('Новая сага', { exact: true }).click();
    await p.locator('button.hero-pick').nth(1).click();
    await p.getByText('Начать жить').click();
    if (view === '2d') await p.evaluate(() => document.getElementById('v2d').click());
    else {
      await p.evaluate(() => document.getElementById('v3d').click());
      await p.waitForFunction(() => window.__v3().on && window.__v3().ready, null, { polling: 100 });
    }
    const go = () => p.evaluate(() => { const b = document.querySelector('#focus [data-ask-opt]') || document.querySelector('#focus #go'); if (b) b.click(); else if (!document.getElementById('focus').hidden) document.getElementById('focus').hidden = true; window.__labTempo.play(); });
    for (let i = 0; i < 8; i++) { await go(); await p.waitForTimeout(250); }
    await p.evaluate(() => { window.__fpsTempoLimit = true; });
    const look = () => p.evaluate(() => ({
      ...window.__labTempo.state(), ...window.__labTempo.frames(),
      t: performance.now(), day: window.__lab().tick + window.__lab().minute / SIM.DAY_MINUTES,
      is3d: !!(window.__labCam && window.__labCam().is3d)
    }));
    let prev = await look(), ms = 0, days = 0, frames = 0;
    // only the time the clock ran at «Дни»: stops and their answers are not counted
    for (const end = Date.now() + SEC * 1000; Date.now() < end;) {
      await p.waitForTimeout(500);
      const st = await look();
      if (prev.playing && st.playing && !st.ff && st.mode === 'days' && prev.mode === 'days') { ms += st.t - prev.t; days += st.day - prev.day; frames += st.frames - prev.frames; }
      if (!st.playing) await go();
      prev = st;
    }
    assert.equal(prev.is3d, view === '3d', `${view}: the view did not switch`);
    assert.deepEqual(errors, []);
    assert.ok(ms > SEC * 400, `${view} ${fps}: the clock ran only ${Math.round(ms / 1000)} s of ${SEC}`);
    return { view, fps, real: Math.round(frames / ms * 10000) / 10, sec: Math.round(ms / 100) / 10, days, rate: days / ms * 1000 };
  } finally { await browser.close(); }
}

const out = [];
for (const [view, fps] of CASES) {
  const r = await play(view, fps); out.push(r);
  console.log(`  ${r.view} ≤${r.fps} кадров: на деле ${String(r.real).replace('.', ',')} кадра/с, ${r.days.toFixed(2)} дн. за ${String(r.sec).replace('.', ',')} с — ${r.rate.toFixed(2).replace('.', ',')} дн./с`);
}
const rates = out.map(r => r.rate), lo = Math.min(...rates), hi = Math.max(...rates);
console.log(`tempo-fps: дней в секунду от ${lo.toFixed(2)} до ${hi.toFixed(2)}, расхождение ${Math.round((hi / lo - 1) * 100)} %`);
assert.ok(hi / lo < 1.1, `the tempo depends on the frames: ${lo.toFixed(2)}…${hi.toFixed(2)} days a second`);
assert.ok(rates.every(rate => Math.abs(rate - 1) < 0.1), '«Дни» must advance one day a second within 10 %');
console.log('tempo-fps: ok');
