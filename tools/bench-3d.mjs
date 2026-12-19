// Г2–Г10 3D benchmark & offline asset check for MacBook Pro M1 Pro and iPad Pro 11.
// Measures real WebGL FPS (avg/p95 frame ms), draw calls (budget ~300), triangles (ref ~1.5M),
// Retina DPR buffer size, dist/assets/ loading (budget <= 40 MB) and file:// embedded fallback.
//
// Usage:
//   node tools/bench-3d.mjs [--seed=84190] [--year=80] [--frames=90] [--shots=DIR] [--json=FILE]
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import os from 'node:os';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const SIM = require(join(root, 'dist/sim.cjs'));

function loadPlaywright() {
  try { return require('playwright'); } catch (_) {}
  const npxDir = join(os.homedir(), '.npm', '_npx');
  if (existsSync(npxDir)) {
    for (const d of readdirSync(npxDir)) {
      const candidate = join(npxDir, d, 'node_modules', 'playwright');
      if (existsSync(candidate)) return require(candidate);
    }
  }
  throw new Error('Playwright not found. Install playwright or set NODE_PATH to its node_modules.');
}

const arg = (name, def = null) => {
  const hit = process.argv.find(a => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : def;
};
const SEED = Number(arg('seed', 84190));
const YEAR = Number(arg('year', 80));
const FRAMES = Math.max(30, Number(arg('frames', 90)));
const SHOTS = arg('shots', '');
const JSON_OUT = arg('json', '');
const BUDGET_CALLS = 300;
const BUDGET_ASSETS_MB = 40;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.cjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
};

function scanDistAssets() {
  const dir = join(root, 'dist/assets');
  let count = 0, glbCount = 0, bytes = 0;
  function walk(cur) {
    if (!existsSync(cur)) return;
    for (const ent of readdirSync(cur, { withFileTypes: true })) {
      const full = join(cur, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (ent.isFile()) {
        count++;
        if (extname(ent.name).toLowerCase() === '.glb') glbCount++;
        bytes += statSync(full).size;
      }
    }
  }
  walk(dir);
  return { count, glbCount, bytes, mb: +(bytes / 1e6).toFixed(2) };
}

function startStaticServer(dir) {
  return new Promise(resolveServer => {
    const srv = createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      const full = resolve(dir, rel);
      if (!full.startsWith(resolve(dir)) || !existsSync(full) || statSync(full).isDirectory()) {
        res.writeHead(404); res.end('Not found'); return;
      }
      res.writeHead(200, { 'Content-Type': MIME[extname(full).toLowerCase()] || 'application/octet-stream' });
      res.end(readFileSync(full));
    });
    srv.listen(0, '127.0.0.1', () => resolveServer({ srv, port: srv.address().port }));
  });
}

function buildYearSnapshots(seed, year) {
  const t0 = performance.now();
  const S = SIM.newWorld(seed, {});
  // Winter day in year Y (around day 25, clear/snowy midday), then advance to summer day (around day 215, clear morning).
  const winterTarget = year * 360 + 25;
  while (S.tick < winterTarget) SIM.step(S);
  // Pick a clear/light-snow winter day within 10 days for reproducible snow benchmark
  for (let i = 0; i < 10 && S.weather?.kind === 'rain'; i++) SIM.step(S);
  const Wwin = SIM.restore(SIM.serialize(S));
  SIM.advanceMinutes(Wwin, 10 * 60 + 30);
  const winterSnap = SIM.serialize(Wwin);

  const summerTarget = year * 360 + 215;
  while (S.tick < summerTarget) SIM.step(S);
  for (let i = 0; i < 14 && S.weather?.kind !== 'clear'; i++) SIM.step(S);
  const Wsum = SIM.restore(SIM.serialize(S));
  SIM.advanceMinutes(Wsum, 9 * 60);
  const summerSnap = SIM.serialize(Wsum);

  const live = Wsum.groups.filter(g => !g.dead && g.home && (g.houses?.length || 0) > 0)
    .sort((a, b) => (b.members?.length || 0) - (a.members?.length || 0));
  const best = live[0] || Wsum.groups.find(g => !g.dead && g.home);
  if (!best) throw new Error(`Seed ${seed} has no living village at year ${year}`);
  const adults = best.members.filter(id => { const a = Wsum._a.get(id); return a && a.age >= 16; }).length;
  const stats = {
    seed,
    year,
    model: SIM.MODEL.v,
    genMs: Math.round(performance.now() - t0),
    villages: live.length,
    totalAdults: Wsum.agents.filter(a => !a.dead && a.age >= 16).length,
    totalHouses: live.reduce((n, g) => n + g.houses.filter(h => !h.ruined).length, 0),
    focusVillage: {
      id: best.id, name: best.name,
      x: Math.round(best.home.x), y: Math.round(best.home.y),
      adults, houses: best.houses.filter(h => !h.ruined).length,
    },
    winterDate: SIM.date(Wwin.tick, Wwin.climate),
    summerDate: SIM.date(Wsum.tick, Wsum.climate),
  };
  return { summerSnap, winterSnap, stats };
}

async function launchBrowser(chromium) {
  const gpuArgs = ['--use-gl=angle', '--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist'];
  try {
    return await chromium.launch({ channel: 'chrome', headless: true, args: gpuArgs });
  } catch (_) {
    return await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  }
}

async function loadSnapshotAndSetCamera(page, snap, viewKind, focus) {
  await page.evaluate(({ snap, viewKind, focus }) => {
    const res = window.__labStore().restoreRecord({ w: snap, viewMode: 'days' });
    if (!res.ok) throw new Error('restoreRecord failed: ' + res.error);
    // Dismiss any start/title overlay and left drawer so the live 3D canvas is unobstructed
    const title = document.getElementById('titleScreen');
    if (title) title.hidden = true;
    const focusEl = document.getElementById('focus');
    if (focusEl) focusEl.hidden = true;
    const closeDrawer = document.getElementById('drawerClose');
    if (closeDrawer && closeDrawer.offsetParent !== null) closeDrawer.click();
    const V3 = window.__v3();
    const gh = window.__labCam().gh;
    V3.fly = null;
    if (viewKind === 'village') {
      const y = Math.max(0, gh(focus.x, focus.y));
      V3.ctl.target.set(focus.x, y + 2, focus.y);
      // Angled isometric close-up matching hero-yard framing (~140 units distance)
      V3.cam.position.set(focus.x + 88, y + 96, focus.y + 88);
    } else {
      V3.ctl.target.set(500, 10, 500);
      V3.cam.position.set(500, 640, 1180);
    }
    V3.ctl.update();
    V3.objKey = '';
    V3.atmoKey = '';
  }, { snap, viewKind, focus });
}

async function measureFrames(page, sampleFrames) {
  return page.evaluate(n => new Promise(resolve => {
    const V3 = window.__v3();
    const warmup = 25;
    let i = 0, prev = 0;
    const dts = [], calls = [], tris = [];
    function tick(now) {
      if (i >= warmup) {
        if (prev) dts.push(now - prev);
        const info = V3.ren?.info?.render;
        if (info) { calls.push(info.calls); tris.push(info.triangles); }
      }
      prev = now;
      i++;
      if (dts.length >= n) {
        const sorted = [...dts].sort((a, b) => a - b);
        const avgMs = dts.reduce((s, x) => s + x, 0) / dts.length;
        const p95Ms = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
        const fps = 1000 / avgMs;
        const maxCalls = Math.max(...calls);
        const avgCalls = calls.reduce((s, x) => s + x, 0) / calls.length;
        const avgTris = tris.reduce((s, x) => s + x, 0) / tris.length;
        const dom = V3.ren.domElement;
        resolve({
          fps: +fps.toFixed(1),
          avgMs: +avgMs.toFixed(2),
          p95Ms: +p95Ms.toFixed(2),
          calls: Math.round(avgCalls),
          maxCalls,
          tris: Math.round(avgTris),
          dpr: +(V3.ren.getPixelRatio ? V3.ren.getPixelRatio() : 1).toFixed(2),
          bufW: dom.width,
          bufH: dom.height,
          isMob: !!V3.isMob,
          painterly: !!(V3.painterly && V3.painterlySupported),
          glbSource: V3.glb?.source || 'unknown',
          glbExt: V3.glb?.external?.length || 0,
          glbEmb: V3.glb?.embedded?.length || 0,
          glbMissing: V3.glb?.missing?.length || 0,
        });
        return;
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }), sampleFrames);
}

async function run() {
  const { chromium, devices } = loadPlaywright();
  const assets = scanDistAssets();
  const { summerSnap, winterSnap, stats } = buildYearSnapshots(SEED, YEAR);
  const { srv, port } = await startStaticServer(join(root, 'dist'));
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });

  console.log(`\n=== ISLEBORN Г2 3D Benchmark (model ${stats.model}, seed ${SEED}, year ${YEAR}) ===`);
  console.log(`World: ${stats.villages} villages, ${stats.totalAdults} adults, ${stats.totalHouses} houses; focus «${stats.focusVillage.name}» (${stats.focusVillage.adults} adults, ${stats.focusVillage.houses} houses)`);
  console.log(`dist/assets/: ${assets.count} files (${assets.glbCount} GLB), ${assets.mb} MB / ${BUDGET_ASSETS_MB} MB budget`);

  const browser = await launchBrowser(chromium);
  const rows = [];
  let rendererName = 'unknown';
  let fallbackCheck = null;
  let portraitCheck = null;

  try {
    const ipadLand = devices['iPad Pro 11 landscape'];
    const ipadPort = devices['iPad Pro 11'];
    const profiles = [
      {
        id: 'macbook',
        label: 'MacBook Pro M1 Pro (1512×982 @2x)',
        context: { viewport: { width: 1512, height: 982 }, deviceScaleFactor: 2, hasTouch: false },
      },
      {
        id: 'ipad',
        label: 'iPad Pro 11 landscape (1194×834 @2x)',
        context: {
          viewport: ipadLand.viewport,
          deviceScaleFactor: ipadLand.deviceScaleFactor,
          isMobile: ipadLand.isMobile,
          hasTouch: ipadLand.hasTouch,
          userAgent: ipadLand.userAgent,
        },
      },
    ];

    const scenes = [
      { id: 'summer-village', label: `Лето · деревня (${stats.summerDate})`, snap: summerSnap, view: 'village' },
      { id: 'summer-island', label: `Лето · остров (${stats.summerDate})`, snap: summerSnap, view: 'island' },
      { id: 'winter-village', label: `Зима · деревня (${stats.winterDate})`, snap: winterSnap, view: 'village' },
      { id: 'winter-island', label: `Зима · остров (${stats.winterDate})`, snap: winterSnap, view: 'island' },
    ];

    for (const prof of profiles) {
      const ctx = await browser.newContext(prof.context);
      const externalReqs = [], errors = [];
      await ctx.route('**/*', route => {
        const u = route.request().url();
        if (u.startsWith(`http://127.0.0.1:${port}/`) || u.startsWith('blob:') || u.startsWith('data:')) route.continue();
        else {
          // Optional Google Fonts stylesheet is aborted offline; any external script/fetch/asset is a hard failure.
          if (!u.startsWith('https://fonts.googleapis.com/') && !u.startsWith('https://fonts.gstatic.com/')) externalReqs.push(u);
          route.abort();
        }
      });
      const page = await ctx.newPage();
      page.on('pageerror', e => errors.push(String(e)));
      await page.goto(`http://127.0.0.1:${port}/index.html?seed=${SEED}`);
      await page.waitForFunction(() => !!(window.__v3?.()?.ready && window.__v3?.()?.on), { timeout: 30000 });
      if (rendererName === 'unknown') {
        rendererName = await page.evaluate(() => {
          const gl = window.__v3()?.ren?.getContext?.();
          const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
          return gl ? (ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) : 'unknown';
        });
        console.log(`WebGL Renderer: ${rendererName}\n`);
      }

      for (const sc of scenes) {
        const errBefore = errors.length;
        await loadSnapshotAndSetCamera(page, sc.snap, sc.view, stats.focusVillage);
        const m = await measureFrames(page, FRAMES);
        const scErrs = errors.length - errBefore;
        const row = { device: prof.id, deviceLabel: prof.label, scene: sc.id, sceneLabel: sc.label, ...m, errors: scErrs, externalReqs: externalReqs.length };
        rows.push(row);
        if (SHOTS) {
          await page.screenshot({ path: join(SHOTS, `${prof.id}-${sc.id}.jpg`), type: 'jpeg', quality: 88 });
        }
        console.log(
          `${prof.id.padEnd(7)} | ${sc.id.padEnd(14)} | ${String(m.fps).padStart(5)} FPS | avg ${String(m.avgMs).padStart(5)}ms | p95 ${String(m.p95Ms).padStart(5)}ms | calls ${String(m.calls).padStart(3)}/${BUDGET_CALLS} | tris ${String(Math.round(m.tris / 1000)).padStart(4)}k | dpr ${m.dpr} (${m.bufW}×${m.bufH}) | src=${m.glbSource}(${m.glbExt}) | mob=${m.isMob} | err=${scErrs}`
        );
      }
      await ctx.close();
    }

    // Verify iPad Pro 11 portrait also runs full Style V (not phone fallback)
    {
      const ctx = await browser.newContext({
        viewport: ipadPort.viewport, deviceScaleFactor: ipadPort.deviceScaleFactor,
        isMobile: ipadPort.isMobile, hasTouch: ipadPort.hasTouch, userAgent: ipadPort.userAgent,
      });
      const errors = [];
      const page = await ctx.newPage();
      page.on('pageerror', e => errors.push(String(e)));
      await page.goto(`http://127.0.0.1:${port}/index.html?seed=${SEED}`);
      await page.waitForFunction(() => !!(window.__v3?.()?.ready && window.__v3?.()?.on), { timeout: 30000 });
      portraitCheck = await page.evaluate(() => ({
        isMob: !!__v3().isMob,
        dpr: __v3().ren?.getPixelRatio?.(),
        painterly: !!(__v3().painterly && __v3().painterlySupported),
        glbSource: __v3().glb?.source,
        ext: __v3().glb?.external?.length || 0,
      }));
      portraitCheck.errors = errors.length;
      console.log(`\niPad Pro 11 portrait (834×1194 @2x): isMob=${portraitCheck.isMob}, dpr=${portraitCheck.dpr}, painterly=${portraitCheck.painterly}, src=${portraitCheck.glbSource}(${portraitCheck.ext}), err=${portraitCheck.errors}`);
      await ctx.close();
    }

    // Verify fallback when dist/assets/ is unreachable (file:// offline)
    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, offline: true });
      const errors = [];
      const page = await ctx.newPage();
      page.on('pageerror', e => errors.push(String(e)));
      await page.goto(pathToFileURL(join(root, 'dist/index.html')).href + `?seed=${SEED}`);
      await page.waitForFunction(() => !!(window.__v3?.()?.ready && window.__v3?.()?.on), { timeout: 30000 });
      fallbackCheck = await page.evaluate(() => ({
        ready: !!__v3().ready,
        glbSource: __v3().glb?.source,
        emb: __v3().glb?.embedded?.length || 0,
        missing: __v3().glb?.missing?.length || 0,
      }));
      fallbackCheck.errors = errors.length;
      console.log(`Offline file:// fallback: ready=${fallbackCheck.ready}, src=${fallbackCheck.glbSource}(${fallbackCheck.emb}), missing=${fallbackCheck.missing}, err=${fallbackCheck.errors}`);
      await ctx.close();
    }
  } finally {
    await browser.close();
    srv.close();
  }

  const report = { renderer: rendererName, assets, stats, budget: { fps: 60, calls: BUDGET_CALLS, assetsMb: BUDGET_ASSETS_MB, trisRef: 1_500_000 }, rows, portraitCheck, fallbackCheck };
  if (JSON_OUT) {
    mkdirSync(dirname(resolve(JSON_OUT)), { recursive: true });
    writeFileSync(JSON_OUT, JSON.stringify(report, null, 2));
  }

  const failures = [];
  if (assets.mb > BUDGET_ASSETS_MB) failures.push(`dist/assets/ ${assets.mb} MB > ${BUDGET_ASSETS_MB} MB`);
  for (const r of rows) {
    if (r.errors > 0) failures.push(`${r.device}/${r.scene}: ${r.errors} JS errors`);
    if (r.externalReqs > 0) failures.push(`${r.device}/${r.scene}: ${r.externalReqs} external network requests`);
    if (r.calls > BUDGET_CALLS) failures.push(`${r.device}/${r.scene}: calls ${r.calls} > ${BUDGET_CALLS}`);
    if (r.isMob) failures.push(`${r.device}/${r.scene}: unexpectedly fell back to mobile mode`);
    if (assets.glbCount > 0 && (r.glbSource !== 'dist/assets' || r.glbExt !== assets.glbCount)) {
      failures.push(`${r.device}/${r.scene}: GLB source ${r.glbSource} (${r.glbExt}/${assets.glbCount})`);
    }
  }
  if (portraitCheck?.isMob || portraitCheck?.errors) failures.push(`iPad portrait check failed: ${JSON.stringify(portraitCheck)}`);
  if (!fallbackCheck?.ready || fallbackCheck.glbSource !== 'embedded' || fallbackCheck.errors) failures.push(`file:// fallback failed: ${JSON.stringify(fallbackCheck)}`);

  if (failures.length) {
    console.error('\nFAILURES:\n- ' + failures.join('\n- '));
    process.exit(1);
  }
  console.log('\nPASS: all Г2 budget, offline dist/assets/, and embedded fallback checks succeeded.');
}

run().catch(err => { console.error(err); process.exit(1); });
