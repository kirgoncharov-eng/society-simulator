// Совет #2 / Q3: one repeatable, unretouched reference for every graphics PR.
// node tools/visual-bench.mjs --out /tmp/vb-check
// Prerequisites: node tools/build.mjs; Playwright + Chromium/Chrome installed.
// Three PNGs = two viewpoints (street/overview), the overview in both seasons.
// No UI/engine modifications. Only test hooks and renderer instrumentation, in the page.
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import os from 'node:os';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const outArg = args[args.indexOf('--out') + 1];
const out = args.find(x => x.startsWith('--out='))?.slice(6) || (args.includes('--out') ? outArg : null);
if (!out || out.startsWith('--')) {
  console.error('Usage: node tools/visual-bench.mjs --out <dir>'); process.exit(2);
}
const html = join(root, 'dist/index.html');
const SIM = require(join(root, 'dist/sim.cjs'));
const { chromium } = require('playwright');
const SEED = 12919, VILLAGE = 47, HOUSE = '47:119', HERO = 42;
const WARM = 2, SHOT_WARM = 2, FRAMES = 8;
const SCENES = [
  { id: 'village-summer', tick: 1290, minute: 720, season: 2, kind: 'overview' },
  { id: 'hero-yard-autumn-evening', tick: 1380, minute: 1080, season: 3, kind: 'street' },
  { id: 'village-winter', tick: 1470, minute: 720, season: 0, kind: 'overview' },
];
const profiles = [
  { id: 'desktop', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  { id: 'mobile', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
];
const camera = {
  // Same world coordinates in summer and winter; no auto-framing, zoom or current selection.
  overview: { x: 510, z: 780, dx: 95, dy: 115, dz: 115, lift: 3 },
  // In front of house 47:119, looking from the street towards its entrance (south-east).
  street: { x: 513.385, z: 791.766, dx: 16, dy: 17, dz: 36, lift: 3 },
};
function snapshots() {
  const S = SIM.newWorld(SEED, {});
  return SCENES.map(s => {
    while (S.tick < s.tick) SIM.step(S);
    const g = S._g.get(VILLAGE), a = S._a.get(HERO), h = g?.houses.find(h => h.id === HOUSE && !h.ruined);
    if (!g?.home || g.dead || !h || h.owner !== HERO || a?.group !== VILLAGE || a.house !== HOUSE || SIM.seasonOf(S.tick, S.climate) !== s.season) {
      throw Error(`Reference fixture changed at ${s.id}: deliberately failing rather than silently reframing a different village/house.`);
    }
    const W = SIM.restore(SIM.serialize(S));
    SIM.setHero(W, HERO); // a viewer of the actual yard, not a player who changes the history
    SIM.advanceMinutes(W, s.minute - (W.minute || 0));
    if (W.tick !== s.tick || W.minute !== s.minute) throw Error('Reference clock drift');
    const snap = SIM.serialize(W);
    return { ...s, snap, climate: W.climate, weather: W.weather?.kind, village: g.name, houses: g.houses.filter(h => !h.ruined).length,
      adults: g.members.length, hash: createHash('sha256').update(snap).digest('hex'), camera: camera[s.kind] };
  });
}
async function launch() {
  // Do not silently switch quality/hardware on launch failure. Report the actual GL renderer below.
  const candidates = [process.env.CHROME_PATH, chromium.executablePath(), '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  const executablePath = candidates.find(p => p && existsSync(p));
  if (!executablePath) throw Error('Chromium not found; run npx playwright install chromium or set CHROME_PATH.');
  return chromium.launch({ executablePath, headless: true,
    args: ['--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
}
const round = x => +x.toFixed(2);
async function restore(page, scene) {
  return page.evaluate(({ snap, tick, minute, camera }) => {
    const r = __labStore().restoreRecord({ w: snap, viewMode: 'scene', director: false });
    if (!r.ok) throw Error(r.error);
    __labPause(); __labSelect(__lab().hero.id);
    for (const id of ['titleScreen', 'focus']) { const e = document.getElementById(id); if (e) e.hidden = true; }
    const V = __v3(); V.fly = null; V.ctl.enableDamping = false;
    const y = Math.max(0, __labCam().gh(camera.x, camera.z));
    V.ctl.target.set(camera.x, y + camera.lift, camera.z);
    V.cam.position.set(camera.x + camera.dx, y + camera.dy, camera.z + camera.dz);
    V.ctl.update(); V.objKey = ''; V.atmoKey = '';
    if (__lab().tick !== tick || __lab().minute !== minute || __labTempo.state().playing) throw Error('Reference clock changed on restore');
    return { tick: __lab().tick, minute: __lab().minute };
  }, scene);
}
// Count every actual WebGL draw invocation (including shadows & all offscreen passes), not ren.info.render
// after the painterly compositor, which replaces its counters with scene+quad. Instrument only while measuring.
async function sample(page, scene, shot = false) {
  const result = await page.evaluate(({ warm, frames, shot, camera, tick, minute }) => new Promise((res, rej) => {
    const V = __v3(), r = V.ren, gl = r.getContext();
    if (!gl || gl.isContextLost()) return rej(Error('No working WebGL context'));
    const original = new Map(), series = [];
    let calls = 0, triangles = 0, submits = 0, i = 0, last = null;
    const tri = (mode, count) => mode === gl.TRIANGLES ? count / 3 : mode === gl.TRIANGLE_STRIP || mode === gl.TRIANGLE_FAN ? Math.max(0, count - 2) : 0;
    for (const [name, countIndex, instanceIndex] of [['drawArrays', 2, -1], ['drawElements', 1, -1], ['drawArraysInstanced', 2, 3], ['drawElementsInstanced', 1, 4]]) {
      if (typeof gl[name] !== 'function') continue;
      const fn = gl[name]; original.set(name, fn);
      gl[name] = function (...a) { calls++; triangles += tri(a[0], a[countIndex]) * (instanceIndex < 0 ? 1 : a[instanceIndex]); return fn.apply(this, a); };
    }
    const render = r.render;
    let png;
    r.render = function (...a) {
      const result = render.apply(this, a);
      if (r.getRenderTarget() === null) {
        submits++;
        // Read immediately after the real final pass: reliable with preserveDrawingBuffer=false, no HUD/retouching.
        if (shot && i >= warm && !png) png = r.domElement.toDataURL('image/png');
      }
      return result;
    };
    const clean = () => { clearTimeout(timeout); window.__vbFrames.hold(); r.render = render; for (const [k, fn] of original) gl[k] = fn; };
    const timeout = setTimeout(() => { clean(); rej(Error(`Timed out waiting for real WebGL frames: ${series.length}/${frames} measured, ${i} intervals after first submit`)); }, 600000);
    const place = phase => {
      const off = shot ? 0 : (phase - 0.5) * 56; // fixed 56-world-unit pan plus a 40° arc, same path on both devices
      const angle = shot ? 0 : (phase - 0.5) * Math.PI * 2 / 9;
      const x = camera.x + off, z = camera.z + off * 0.35;
      const y = Math.max(0, __labCam().gh(x, z));
      V.fly = null; V.ctl.target.set(x, y + camera.lift, z);
      V.cam.position.set(x + camera.dx * Math.cos(angle) - camera.dz * Math.sin(angle), y + camera.dy,
        z + camera.dx * Math.sin(angle) + camera.dz * Math.cos(angle)); V.ctl.update();
    };
    place(0);
    function frame(now) {
      try {
        if (gl.isContextLost()) throw Error('WebGL context lost');
        if (__lab().tick !== tick || __lab().minute !== minute || __labTempo.state().playing) throw Error('Clock changed during benchmark');
        // Our RAF is after the application's own frame. The draw counters are from the just-rendered frame.
        if (last !== null && submits > 0) {
          i++;
          if (i > warm) {
            series.push({ ms: now - last, calls, triangles, geometries: r.info.memory.geometries, textures: r.info.memory.textures });
            if (!shot && (series.length === 1 || series.length % 2 === 0)) console.info(`visual-bench: frame ${series.length}/${frames}`);
          }
        }
        if (submits > 0) last = now;
        calls = triangles = submits = 0;
        if (shot ? !!png : series.length >= frames) {
          const ext = gl.getExtension('WEBGL_debug_renderer_info');
          const meta = { renderer: gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL || gl.RENDERER), webgl: gl.getParameter(gl.VERSION),
            width: r.domElement.width, height: r.domElement.height, pixelRatio: r.getPixelRatio(), mobileMode: !!V.isMob,
            quality: V.picture, painterly: !!(V.painterly && V.painterlySupported), hour: V.skyHour,
            position: V.cam.position.toArray(), target: V.ctl.target.toArray() };
          clean(); res({ series, png, meta }); return;
        }
        place(Math.max(0, Math.min(1, (i - warm) / (frames - 1)))); requestAnimationFrame(frame);
      } catch (e) { clean(); rej(e); }
    }
    requestAnimationFrame(frame); window.__vbFrames.resume();
  }), { warm: shot ? SHOT_WARM : WARM, frames: FRAMES, shot, camera: scene.camera, tick: scene.tick, minute: scene.minute });
  if (shot) {
    if (!result.png?.startsWith('data:image/png;base64,')) throw Error('Missing reference PNG');
    const png = Buffer.from(result.png.split(',')[1], 'base64');
    if (png.length < 10000) throw Error('Reference PNG suspiciously empty');
    const name = `${scene.id}.png`; writeFileSync(join(out, name), png);
    return { file: name, ...result.meta };
  }
  const rows = result.series;
  if (rows.length !== FRAMES || rows.some(x => x.calls <= 0 || x.triangles <= 0 || x.ms <= 0)) throw Error('Missing real render samples');
  const avg = k => rows.reduce((s, r) => s + r[k], 0) / rows.length;
  const peak = k => Math.max(...rows.map(x => x[k]));
  const sorted = rows.map(x => x.ms).sort((a,b) => a-b);
  return { ...result.meta, frames: rows.length, fps: round(1000 / avg('ms')), frameMs: round(avg('ms')),
    p95FrameMs: round(sorted[Math.ceil(sorted.length * .95) - 1]), drawCalls: round(avg('calls')), peakDrawCalls: peak('calls'),
    triangles: round(avg('triangles')), peakTriangles: peak('triangles'), geometries: peak('geometries'), textures: peak('textures') };
}
async function run() {
  mkdirSync(out, { recursive: true });
  const scenes = snapshots(), browser = await launch();
  const report = { model: SIM.MODEL.v, seed: SEED, village: VILLAGE, hero: HERO, house: HOUSE,
    htmlSha256: createHash('sha256').update(readFileSync(html)).digest('hex'), browser: browser.version(), platform: `${os.platform()} ${os.arch()}`, cpu: os.cpus()[0]?.model,
    warmupFrames: WARM, screenshotWarmupFrames: SHOT_WARM, cameraPassFrames: FRAMES, capture: 'raw WebGL canvas; no HUD; full picture; native profile resolution; clock paused',
    scenes: scenes.map(({ snap, ...s }) => s), screenshots: [], profiles: [], errors: [] };
  try {
    for (const p of profiles) {
      const { id, ...context } = p;
      const ctx = await browser.newContext({ ...context, offline: true, reducedMotion: 'reduce' });
      try {
        await ctx.addInitScript(() => {
          window.__fullPicture = true; // no timing-dependent downshift
          // Hold RAF only while loading/restoring fixtures or transferring PNG bytes. During a sample
          // all callbacks are driven by the native RAF, including the application's real render loop.
          const nativeRAF = window.requestAnimationFrame.bind(window), nativeCancel = window.cancelAnimationFrame.bind(window);
          let held = true, seq = 0; const pending = new Map();
          function arm(id, entry) {
            entry.native = nativeRAF(t => {
              entry.native = null;
              if (held || !pending.has(id)) return;
              pending.delete(id); entry.fn(t);
            });
          }
          window.requestAnimationFrame = fn => {
            const id = ++seq, entry = { fn, native: null }; pending.set(id, entry);
            if (!held) arm(id, entry); return id;
          };
          window.cancelAnimationFrame = id => { const entry = pending.get(id); if (entry?.native != null) nativeCancel(entry.native); pending.delete(id); };
          window.__vbFrames = { hold: () => { held = true; }, resume: () => { held = false; for (const [id, entry] of pending) if (entry.native === null) arm(id, entry); } };
        });
        const page = await ctx.newPage(), errors = [];
        page.on('pageerror', e => errors.push({ type: 'pageerror', message: String(e) }));
        page.on('console', m => {
          if (m.text().startsWith('visual-bench: ')) console.error(m.text());
          if (m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED|ERR_NETWORK_CHANGED/.test(m.text())) errors.push({ type: 'console', message: m.text() });
        });
        await page.goto(pathToFileURL(html).href + '?seed=' + SEED, { waitUntil: 'load' });
        await page.waitForFunction(() => !!(window.__v3?.()?.ready && window.__v3?.()?.on && window.__v3().ren), null, { timeout: 60000, polling: 200 });
        console.error(`visual-bench: ${id} renderer ready`);
        if (id === 'desktop') for (const scene of scenes) {
          await restore(page, scene); console.error(`visual-bench: capture ${scene.id}`); report.screenshots.push(await sample(page, scene, true));
        }
        const scene = scenes[0]; await restore(page, scene);
        console.error(`visual-bench: ${id} camera pass`);
        const m = await sample(page, scene);
        report.profiles.push({ id, viewport: p.viewport, deviceScaleFactor: p.deviceScaleFactor, ...m, errors });
        if (m.mobileMode !== (id === 'mobile')) throw Error(`Unexpected ${id} renderer mode: ${m.mobileMode}`);
      } catch (e) {
        report.errors.push({ profile: id, message: String(e), jsErrors: errors });
        console.error(e.stack || e);
      } finally { await ctx.close(); }
    }
  } finally { await browser.close(); }
  console.log(JSON.stringify(report, null, 2));
  if (report.errors.length || report.profiles.some(p => p.errors.length)) process.exitCode = 1;
}
run().catch(e => { console.error(e.stack || e); process.exitCode = 1; });
