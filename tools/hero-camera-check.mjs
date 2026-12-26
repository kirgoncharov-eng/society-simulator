// ИВ4 «Камера у героя»: проверка камеры по умолчанию, кнопки «К герою», клавиши C (включая русскую раскладку),
// выхода из дневной сцены, 2D-карты и всех видов жилья (своя изба, постой, шалаш, ватага без деревни) на 3 сидах.
// Сначала node tools/build.mjs. Запуск: node tools/hero-camera-check.mjs [5000|12919|20838|scene] (одна часть; без слова — всё)
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const pageUrl = 'file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url));
const ONLY = process.argv[2] || '';
const SEEDS = [5000, 12919, 20838].filter(s => !ONLY || ONLY === String(s));
// Камера живёт у двора (src/ui/29-hero-view.js): стоит низко и чуть впереди двора, лицом к деревне. Двор обязан быть
// в свободной середине экрана: не под нижними карточками и не под верхней полосой.
const MAX_TARGET_ERR = 40;   // цель камеры стоит между двором и деревней (ед. карты)
const DIST = [100, 200];     // дальше люди рисуются простыми фигурами, ближе не видно соседей

async function waitFor3D(page) {
  await page.waitForFunction(() => {
    const v3 = window.__v3 && window.__v3();
    return !!(v3 && v3.ready && v3.on && v3.cam && v3.ctl && window.THREE);
  }, { timeout: 25000 });
}

async function waitFlySettled(page, ms = 2200) {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    const flying = await page.evaluate(() => {
      const v3 = window.__v3 && window.__v3();
      return !!(v3 && v3.fly);
    });
    if (!flying) break;
    await page.waitForTimeout(80);
  }
  await page.waitForTimeout(260);
}

async function measure3D(page) {
  return page.evaluate(() => {
    const S = window.__lab();
    const V3 = window.__v3();
    const cam = window.__labCam();
    const yard = cam.yard;
    const tg = V3.ctl.target;
    const pos = V3.cam.position;
    const dist = pos.distanceTo(tg);
    const dxYard = yard ? Math.hypot(tg.x - yard.x, tg.z - yard.y) : Infinity;
    let proj = null;
    if (yard && window.THREE) {
      const yH = Math.max(0, cam.gh(yard.x, yard.y));
      const v = new window.THREE.Vector3(yard.x, yH + 2, yard.y).project(V3.cam);
      proj = { nx: +v.x.toFixed(3), ny: +v.y.toFixed(3), nz: +v.z.toFixed(3) };
    }
    const elevRatio = (pos.y - tg.y) / Math.max(1, dist);
    const tState = window.__labTempo.state();
    return {
      sewn: V3.sewnOn,
      button: document.querySelector('[data-camp="eye"]')?.innerText.trim() || '',
      tick: S.tick,
      hero: S.hero?.id ?? null,
      yard,
      target: { x: tg.x, z: tg.z },
      dist: +dist.toFixed(1),
      dxYard: +dxYard.toFixed(1),
      elevRatio: +elevRatio.toFixed(3),
      proj,
      follow: cam.follow,
      playing: tState.playing,
      held: tState.held,
      mode: tState.mode
    };
  });
}

function assertCameraFrame(m, refDist, label) {
  assert.ok(m.yard, `${label}: не определена точка двора героя`);
  assert.ok(m.dxYard <= MAX_TARGET_ERR, `${label}: цель камеры слишком далеко от двора (${m.dxYard} > ${MAX_TARGET_ERR})`);
  assert.ok(m.dist >= DIST[0] && m.dist <= DIST[1], `${label}: расстояние ${m.dist} вне коридора [${DIST}] (у «Первой крыши» ${refDist})`);
  assert.ok(m.proj && m.proj.nz <= 1 && Math.abs(m.proj.nx) <= 0.35 && m.proj.ny <= 0.3 && m.proj.ny >= -0.6,
    `${label}: двор героя не в свободной середине экрана (${JSON.stringify(m.proj)})`);
  assert.ok(m.sewn, `${label}: люди нарисованы простыми фигурами, как издалека`);
  assert.equal(m.button, 'Остров', `${label}: кнопка вида не предлагает остров`);
  assert.ok(m.elevRatio >= 0.45, `${label}: камера смотрит слишком полого (elevRatio=${m.elevRatio})`);
}

async function openSeedPage(ctx, seed) {
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(`${pageUrl}?seed=${seed}`);
  await waitFor3D(page);
  await page.waitForTimeout(400);
  return { page, errors };
}

async function launchBrowser() {
  const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'];
  try {
    return await chromium.launch({ args });
  } catch (e) {
    return await chromium.launch({ channel: 'chrome', args: ['--enable-webgl', '--ignore-gpu-blocklist'] });
  }
}

const browser = await launchBrowser();

try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, offline: true });
  await ctx.addInitScript('window.Worker = undefined; window.__winterFast = "rough"; window.__noSea = 1;'); // the picture is drawn small: the check looks at the place of the camera

  // 0. Эталон: «Первая крыша» (seed 5000, день 210)
  let refDist = 0;
  {
    const { page, errors } = await openSeedPage(ctx, 5000);
    await page.evaluate(() => window.__labTempo.title());
    await page.waitForTimeout(300);
    await page.locator('[data-ts="roof"]').click();
    await page.waitForFunction(() => {
      const s = window.__lab();
      return !!(s && s.hero && s.tick >= 210);
    }, { timeout: 25000 });
    await waitFlySettled(page, 2600);
    const m = await measure3D(page);
    refDist = m.dist;
    assertCameraFrame(m, refDist, 'Первая крыша');
    assert.deepEqual(errors, [], `Первая крыша: ошибки JS: ${errors.join('; ')}`);
    console.log(`REF Первая крыша (seed 5000, d${m.tick}): dist=${m.dist}, dxYard=${m.dxYard}, kind=${m.yard.kind}, proj=${JSON.stringify(m.proj)}`);
    await page.close();
  }

  const seenKinds = new Set();

  // 1. Три сида: старт «Новая сага» (ватага без деревни) + заселённые герои (своя изба, постой, шалаш) + 2D + клавиша C
  for (const seed of SEEDS) {
    const { page, errors } = await openSeedPage(ctx, seed);
    await page.evaluate(() => window.__labTempo.title());
    await page.waitForTimeout(300);
    await page.getByText('Новая сага', { exact: true }).click();
    await page.waitForTimeout(500);
    await page.locator('button.hero-pick').first().click();
    await page.waitForTimeout(800);
    await page.getByText('Начать жить').click();
    await page.evaluate(() => window.__labPause());
    await waitFlySettled(page);

    // 1a. Старт в ватаге (день 0, деревни ещё нет)
    const mStart = await measure3D(page);
    assertCameraFrame(mStart, refDist, `seed ${seed} старт`);
    seenKinds.add(mStart.yard.kind);

    // 1b. «Показать весь остров» → «К герою» на старте
    await page.evaluate(() => document.getElementById('camIsland').click());
    await waitFlySettled(page, 1800);
    const mIsl = await measure3D(page);
    assert.ok(mIsl.dist > 900, `seed ${seed}: «Весь остров» не отдалил камеру (dist=${mIsl.dist})`);
    assert.equal(mIsl.button, 'Двор', `seed ${seed}: с острова кнопка не зовёт домой`);
    await page.locator('button.chc-port[data-camp="follow"]').click();
    await waitFlySettled(page);
    const mFollow0 = await measure3D(page);
    assertCameraFrame(mFollow0, refDist, `seed ${seed} старт после «К герою»`);
    assert.equal(mFollow0.playing, false, `seed ${seed}: «К герою» сняло паузу`);

    // 1c. Промотка до ~260 дня, чтобы появились дома, постой и шалаши
    await page.evaluate(() => window.__labAdvance(260));
    await page.waitForTimeout(400);

    // Находим по одному реальному герою каждого доступного типа жилья
    const candidates = await page.evaluate(() => {
      const S = window.__lab();
      const picks = [];
      const add = (tag, fn) => {
        const a = S.agents.find(x => x.age >= 17 && x.group != null && fn(x, S._g.get(x.group)));
        if (a) picks.push({ tag, id: a.id, name: a.name });
      };
      add('house', (a, g) => g && g.home && a.house != null && !a.lodger && (g.houses || []).some(h => h.id === a.house && !h.ruined));
      add('lodge', (a, g) => g && g.home && a.house != null && a.lodger && (g.houses || []).some(h => h.id === a.house && !h.ruined));
      add('shelter', (a, g) => g && g.home && a.house == null && a.shelter != null && (g.shelters || []).some(sh => sh.id === a.shelter));
      return picks;
    });
    assert.ok(candidates.length >= 2, `seed ${seed}: мало видов жилья на дне 260 (${candidates.map(c => c.tag).join(', ')})`);

    for (const cand of candidates) {
      await page.evaluate(id => window.__labHero(id), cand.id);
      await page.waitForTimeout(350);
      await page.evaluate(() => {
        const f = document.getElementById('focus');
        if (f) f.hidden = true;
        window.__labPause();
      });
      await waitFlySettled(page);

      const mHero = await measure3D(page);
      assert.equal(mHero.yard.kind, cand.tag, `seed ${seed} ${cand.name}: ожидался тип ${cand.tag}, получили ${mHero.yard.kind}`);
      assertCameraFrame(mHero, refDist, `seed ${seed} ${cand.tag} (${cand.name}) старт`);
      seenKinds.add(cand.tag);

      // Отдаляем на весь остров и сбиваем угол, затем жмём «К герою»
      await page.evaluate(() => document.getElementById('camIsland').click());
      await waitFlySettled(page, 1600);
      await page.locator('button.chc-port[data-camp="follow"]').click();
      await waitFlySettled(page);
      const mBtn = await measure3D(page);
      assertCameraFrame(mBtn, refDist, `seed ${seed} ${cand.tag} «К герою»`);
      assert.equal(mBtn.playing, false, `seed ${seed} ${cand.tag}: кнопка «К герою» нарушила паузу`);

      // Искусственно уводим камеру низко на склон горы вдали от деревни, затем жмём клавишу C в русской раскладке (key:'с', code:'KeyC')
      await page.evaluate(() => {
        const V3 = window.__v3();
        V3.fly = null;
        V3.ctl.target.set(180, 15, 820);
        V3.cam.position.set(220, 48, 910);
        V3.ctl.update();
      });
      await page.waitForTimeout(120);
      await page.evaluate(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'с', code: 'KeyC', bubbles: true, cancelable: true }));
      });
      await waitFlySettled(page);
      const mKey = await measure3D(page);
      assertCameraFrame(mKey, refDist, `seed ${seed} ${cand.tag} клавиша C (RU)`);
      assert.equal(mKey.playing, false, `seed ${seed} ${cand.tag}: клавиша C нарушила паузу`);
    }

    // 1d. Кнопка «Остров» ⇄ «Двор» и клавиша M; повернул — двор остаётся в кадре, отвёл карту — камера не возвращается без спроса
    await page.locator('[data-camp="eye"]').click();
    await waitFlySettled(page, 1800);
    assert.ok((await measure3D(page)).dist > 900, `seed ${seed}: кнопка «Остров» не показала остров`);
    await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ь', code: 'KeyM', bubbles: true, cancelable: true })));
    await waitFlySettled(page);
    assertCameraFrame(await measure3D(page), refDist, `seed ${seed} клавиша M вернула к двору`);
    const drag = async button => { await page.mouse.move(640, 330); await page.mouse.down({ button }); await page.mouse.move(720, 390, { steps: 4 }); await page.mouse.up({ button }); await page.waitForTimeout(500); };
    await drag('left');
    const turned = await measure3D(page);
    assert.ok(turned.dxYard <= MAX_TARGET_ERR && turned.button === 'Остров', `seed ${seed}: поворот вида увёл камеру от двора (${turned.dxYard}, «${turned.button}»)`);
    await drag('right');
    await page.waitForTimeout(500);
    const away = await page.evaluate(() => ({ x: window.__v3().ctl.target.x, z: window.__v3().ctl.target.z }));
    assert.ok(Math.hypot(away.x - turned.target.x, away.z - turned.target.z) > 5, `seed ${seed}: карта не сдвинулась`);
    await page.evaluate(() => window.__labAdvance(3)); await page.waitForTimeout(700);
    const still = await page.evaluate(() => ({ x: window.__v3().ctl.target.x, z: window.__v3().ctl.target.z }));
    assert.ok(Math.hypot(still.x - away.x, still.z - away.z) < 6, `seed ${seed}: камера сама ушла от места, куда её поставил игрок`);
    assert.equal((await measure3D(page)).button, 'Двор', `seed ${seed}: игрок отвёл камеру, а кнопка не зовёт к двору`);

    // 1e. Проверка 2D-карты на том же герое (кнопка 3D/2D в HUD кампании)
    await page.locator('button[data-camp="toggle3d"]').click();
    await page.waitForTimeout(200);
    await page.evaluate(() => document.getElementById('camIsland').click());
    await page.waitForTimeout(450);
    await page.evaluate(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', code: 'KeyC', bubbles: true, cancelable: true }));
    });
    await page.waitForTimeout(900);
    const m2d = await page.evaluate(() => {
      const cam = window.__labCam();
      const cv = document.getElementById('cv');
      const W = cv.width, H = cv.height, s = Math.min(W, H) / 1000;
      const k = s * cam.view.z, ox = W / 2 - cam.view.x * k, oy = H / 2 - cam.view.y * k;
      const sx = cam.yard.x * k + ox, sy = cam.yard.y * k + oy;
      return {
        is3d: cam.is3d,
        z: +cam.view.z.toFixed(2),
        vtZ: +cam.vt.z.toFixed(2),
        vtErr: +Math.hypot(cam.vt.x - cam.yard.x, cam.vt.y - cam.yard.y).toFixed(1),
        inScreen: sx >= W * 0.04 && sx <= W * 0.96 && sy >= H * 0.04 && sy <= H * 0.96
      };
    });
    assert.equal(m2d.is3d, false, `seed ${seed}: не переключилось в 2D`);
    assert.ok(m2d.vtErr <= 2, `seed ${seed} 2D: vt не навёлся на двор (${m2d.vtErr})`);
    assert.ok(m2d.vtZ >= 2.0 && m2d.vtZ <= 3.0, `seed ${seed} 2D: масштаб vt.z=${m2d.vtZ}`);
    assert.ok(m2d.inScreen, `seed ${seed} 2D: двор героя не попал в окно`);
    await page.locator('button[data-camp="toggle3d"]').click();
    await waitFor3D(page);

    assert.deepEqual(errors, [], `seed ${seed}: ошибки JS: ${errors.join('; ')}`);
    console.log(`PASS seed ${seed}: start=${mStart.yard.kind}(d=${mStart.dist}), settled=[${candidates.map(c => c.tag).join(',')}], 2D z=${m2d.z}`);
    await page.close();
  }

  if (!ONLY) for (const need of ['band', 'shelter', 'lodge', 'house']) {
    assert.ok(seenKinds.has(need), `не проверен тип жилья: ${need} (проверены: ${[...seenKinds].join(', ')})`);
  }

  // 2. Выход из дневной сцены («Утро Рохи», seed 5000): камера возвращается на двор, не остаётся в лесу
  if (!ONLY || ONLY === 'scene') {
    const { page, errors } = await openSeedPage(ctx, 5000);
    await page.evaluate(() => window.__labDayScene({ paused: true }));
    await page.waitForFunction(() => !!document.querySelector('[data-ds-exit-day]'), { timeout: 25000 });
    await page.waitForTimeout(700);
    // Смещаем камеру в лес (типичное положение во время дневной сцены)
    await page.evaluate(() => {
      const V3 = window.__v3();
      V3.fly = null;
      V3.ctl.target.set(410, 6, 235);
      V3.cam.position.set(435, 160, 390);
      V3.ctl.update();
    });
    await page.waitForTimeout(150);
    await page.locator('[data-ds-exit-day]').click();
    await waitFlySettled(page, 2600);
    const mExit = await measure3D(page);
    assertCameraFrame(mExit, refDist, 'Выход из дневной сцены');
    assert.deepEqual(errors, [], `Дневная сцена: ошибки JS: ${errors.join('; ')}`);
    console.log(`PASS day-scene exit (seed 5000): dist=${mExit.dist}, dxYard=${mExit.dxYard}, kind=${mExit.yard.kind}, proj=${JSON.stringify(mExit.proj)}`);
    await page.close();
  }

  console.log(`ALL HERO CAMERA CHECKS PASSED (kinds: ${[...seenKinds].join(', ')}, refDist=${refDist})`);
} finally {
  await browser.close();
}
