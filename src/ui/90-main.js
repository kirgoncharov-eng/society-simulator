{ const M = SIM.MODEL, [y, m, d] = M.date.split('-'); $('ver').textContent = `модель ${M.v} · ${+d} ${['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'][m - 1]} ${y}`; $('ver').title = M.note; }
let lastPaint = -Infinity;
// ИВ5: the world's clock takes the real time between frames (up to a second: a hidden tab does not rush the world on
// its return), so a slow video card shows fewer frames, not fewer days; animations keep the short step
const CLOCK_RUN = { frames: 0, ms: 0 };
function frame(now) {
  const raw = Math.max(0, now - last), dt = Math.min(100, raw); last = now;
  CLOCK_RUN.frames++; CLOCK_RUN.ms += raw;
  if (ATL.on || WIN.on || WOO.on || NINE.on || SEA.on) { if (SEA.on) seaFrame(now); else if (WIN.on) winTownFrame(now); else if (WOO.on) wooTownFrame(now); requestAnimationFrame(frame); return; } // «Одна зима»: the world stands, only its village is shown (49-winter-town)
  if (EX.on) {
    if (EX.playing && EX.A) {
      EX.acc = Math.min(60, EX.acc + dt * 12 * EX.speed / 1000);
      const days = Math.floor(EX.acc);
      if (!experimentRunner.busy && days >= Math.max(1, EX.speed / 4)) {
        EX.acc -= days;
        experimentRunner.advance(days, () => {});
      }
    }
    if (EX.A) { drawMini(EX.A, $('mA'), EX.tA); drawMini(EX.B, $('mB'), EX.tB); }
    if (now - EX.lastUi > 400) { exUi(); EX.lastUi = now; }
    requestAnimationFrame(frame); return;
  }
  if (strollFrame(now)) { if (now - lastUi > 700) { lastUi = now; strollDraw(); } requestAnimationFrame(frame); return; } // the hero walks among his people (49-stroll)
  if (stageFrame(now)) { if (now - lastUi > 350) { choiceStale(); lastUi = now; } requestAnimationFrame(frame); return; } // a question is played in the village (49-stage)
  advanceViewClock(Math.min(1000, raw));
  if (effectiveMode !== 'centuries' || now - lastPaint >= 32) {
    updateDailyView(now);
    if (V3.on && V3.ready) render3D(now); else draw(now);
    lastPaint = now;
  }
  if (now - lastUi > 350) { ui(); lastUi = now; }
  requestAnimationFrame(frame);
}

function dayAdvanced(completed) {
  if (!completed || S.tick % 30 || directed) return;
  checkStops(performance.now());
  if (!playing) clockCredit = 0;
}

$('play').addEventListener('click', () => {
  if (heroOn()) { CAMP_SPEED.toggle(); return; } // the campaign has its own panel (49-pace)
  playing = !playing;
  holdTime(!playing); // ИВ3: a pause by the player's own hand
  if (!playing) {
    clockCredit = 0;
    if (mainRunner.busy) mainRunner.reset();
  }
  if (playing && focusEv) closeFocus();
  syncPlay();
});
document.querySelectorAll('input[name=sp]').forEach(r => r.addEventListener('change', e => {
  viewMode = e.target.value;
  ignoredDirection = directed?.event.id ?? ignoredDirection;
  directed = null;
  if (mainRunner.busy) mainRunner.reset();
  clockCredit = 0;
  syncMode();
}));
$('director').addEventListener('change', () => {
  if (!$('director').checked) directed = null;
  else considerDirection(projection?.events.find(e => watchedEvent(e, watchTarget())));
});
$('fork').addEventListener('click', () => { forkSnap = SIM.serialize(S); forkLabel = SIM.date(S.tick, S.climate) + (S.minute ? ` · ${clockTime(S.minute)}` : ''); $('back').disabled = false; $('back').textContent = `Вернуться к ${forkLabel}`; });
$('back').addEventListener('click', () => {
  if (!forkSnap) return;
  const params = Object.assign({}, S.params);
  S = SIM.restore(forkSnap); S.params = params;
  if ($('fly').checked) S.rng = (Math.random() * 2147483647) | 0;
  S.evId = (S.evId || 0) + 1;
  S.events.unshift({ id: S.evId, t: S.tick, type: 'fork', text: $('fly').checked ? 'Возврат к развилке. Шум перемешан: история может пойти иначе' : 'Возврат к развилке. Шум тот же: расхождения дадут только ваши вводные' });
  resetView();
});
function startIsland(seed, setup, params) {
  $('worldSetup').open = false;
  world(seed, setup, params);
  intro();
}
$('reset').addEventListener('click', () => startIsland(randomSeed()));
$('repeatIsland').addEventListener('click', () => startIsland(S.seed, S.setup, S.startParams ?? S.params));
startForm.addEventListener('submit', e => {
  e.preventDefault();
  const fields = new FormData(startForm);
  startIsland(randomSeed(), startSetup(key => fields.get(key)));
});
document.querySelectorAll('[data-shock]').forEach(b => b.addEventListener('click', () => {
  if (typeof heroOn === 'function' && heroOn()) return; // КМ1.4: the hero lives by the world's rules, no shocks from above
  SIM.shock(S, b.dataset.shock); mainRunner.reset(); routineWorld = null; projection = chronicle = directed = null; seenEv = S.evId || 0; ui(true);
  if (S.events[0] && S.events[0].type !== 'genesis') { focus(S.events[0], false); plate.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); }
}));
$('portraits').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) { sel = +b.dataset.a; followVillage = directed = null; const ag = S._a.get(sel), gg = ag && S._g.get(ag.group); if (V3.on && gg && gg.home) fly3D(gg.home.x, gg.home.y); card(); plate.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' }); } });
document.querySelectorAll('.ptabs [data-p]').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.ptabs [data-p]').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', on); $('p-' + x.dataset.p).hidden = !on; });
  sizeCanvas(); portKey = ''; ui(true); if (b.dataset.p === 'fates') drawFates(true);
}));
$('cardx').addEventListener('click', () => { sel = followVillage = directed = null; if (typeof selHouse !== 'undefined') selHouse = null; follow = false; $('card').innerHTML = EMPTY; });
$('card').addEventListener('click', e => {
  if (!e.target.closest('#cfollow')) return;
  if (follow) {
    follow = false;
    directed = null;
    card();
  } else if (followVillage != null && S._g.has(followVillage)) {
    if (typeof stopVillageOrbit === 'function') stopVillageOrbit();
    follow = true;
    considerDirection(projection?.events.find(ev => watchedEvent(ev, watchTarget())));
    card();
  } else if (sel && typeof startPersonFollow === 'function') {
    startPersonFollow(sel);
  } else {
    follow = true;
    card();
  }
});
$('ticker').addEventListener('click', () => { const ev = visibleEvent(+$('ticker').dataset.event); if (ev) focus(ev, true); });
for (const [id, all, mine] of [['lf1', false, false], ['lf2', true, false], ['lf3', false, true]]) {
  $(id).addEventListener('click', () => {
    logAll = all; logMine = mine;
    resetArchiveSearch();
    updateChronicle(true);
  });
}
$('groups').addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (!b) return;
  sel = +b.dataset.a;
  followVillage = +b.dataset.g;
  directed = null;
  const village = S._g.get(followVillage);
  if (V3.on && village?.home) fly3D(village.home.x, village.home.y);
  card();
  plate.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
});
$('log').addEventListener('click', e => {
  const b = e.target.closest('[data-event]');
  const ev = b && visibleEvent(+b.dataset.event);
  if (ev) { focus(ev, true); plate.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' }); }
});
let mapDrag;
const zoom = $('camZoom');
function zoomCamera(value) {
  if (typeof stopVillageOrbit === 'function') stopVillageOrbit();
  const fraction = Math.max(0, Math.min(100, value)) / 100;
  if (!fraction) { islandCamera(); return; }
  zoom.value = Math.round(fraction * 100);
  if (V3.on && V3.ready) {
    V3.fly = null;
    const target = V3.ctl.target, pos = V3.cam.position, distance = overviewDistance() * (V3.ctl.minDistance / overviewDistance()) ** fraction;
    pos.sub(target).setLength(distance).add(target);
    V3.ctl.update();
  } else vt.z = 5 ** fraction;
}
$('camIsland').addEventListener('click', () => islandCamera());
zoom.addEventListener('input', () => zoomCamera(+zoom.value));
cv.addEventListener('wheel', e => {
  e.preventDefault();
  zoomCamera(+zoom.value - Math.sign(e.deltaY) * 6);
}, { passive: false });
cv.addEventListener('pointerdown', e => {
  if (mapDrag || e.button !== 0) return;
  mapDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false };
  cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove', e => {
  if (mapDrag?.id !== e.pointerId) {
    if (typeof handle2DWayHover === 'function') handle2DWayHover(e);
    if (typeof DAY_SCENE !== 'undefined') DAY_SCENE.onHover2D(e);
    return;
  }
  const dx = e.clientX - mapDrag.x, dy = e.clientY - mapDrag.y;
  if (Math.hypot(dx, dy) < 5 && !mapDrag.moved) return;
  mapDrag.moved = true; follow = false;
  if (typeof stopVillageOrbit === 'function') stopVillageOrbit();
  if (typeof hideWayTip === 'function') hideWayTip(true);
  const scale = cv.width / Math.max(1, cv.clientWidth) / T.k, half = 500 / vt.z;
  vt.x = Math.max(half, Math.min(1000 - half, mapDrag.vx - dx * scale));
  vt.y = Math.max(half, Math.min(1000 - half, mapDrag.vy - dy * scale));
});
cv.addEventListener('pointerleave', () => { if (typeof scheduleHideWayTip === 'function') scheduleHideWayTip(); });
cv.addEventListener('pointercancel', () => { mapDrag = null; });
cv.addEventListener('pointerup', e => {
  if (mapDrag?.id !== e.pointerId) return;
  const moved = mapDrag.moved; mapDrag = null;
  if (moved) return;
  const r = cv.getBoundingClientRect(), dx = cv.width / r.width;
  const x = ((e.clientX - r.left) * dx - T.ox) / T.k, y = ((e.clientY - r.top) * dx - T.oy) / T.k;
  let best = null, bd = 32 / view.z;
  if (effectiveMode !== 'centuries') {
    for (const a of S.agents) { const d = D.get(a.id); if (!d) continue; const dd = Math.hypot(d.x - x, d.y - y); if (dd < bd) { bd = dd; best = a; } }
  }
  // Живой мир: a person speaks, any building, field, place or village opens its card
  if (typeof clickWorld === 'function' && clickWorld(x, y, 10 / view.z, best)) return;
  if (!best && typeof DAY_SCENE !== 'undefined') {
    if (DAY_SCENE.onSiteClickAt && DAY_SCENE.onSiteClickAt(x, y)) return;
    const rSpot = typeof pickRiverSpotAt === 'function' ? pickRiverSpotAt(S, x, y, 22) : null;
    if (rSpot && DAY_SCENE.onRiverSpotClick && DAY_SCENE.onRiverSpotClick(rSpot)) return;
    if (DAY_SCENE.onForestClick && DAY_SCENE.onForestClick(x, y, false)) return;
  }
  if (!best && typeof handle2DWayClick === 'function' && handle2DWayClick(x, y, e.clientX, e.clientY)) return;
  if (typeof hideWayTip === 'function') hideWayTip(true);
  if (effectiveMode === 'centuries') return;
  if (typeof selHouse !== 'undefined') selHouse = null;
  if (typeof selThing !== 'undefined') selThing = null;
  sel = null;
  followVillage = directed = null;
  $('card').innerHTML = EMPTY;
  card();
});
new MutationObserver(readColors).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', readColors);

let introOpen = false;
function intro() {
  introOpen = true;
  playing = false; clockCredit = 0; syncPlay();
  const landing = firstLanding(S);
  if (landing) {
    vt = { x: landing.x1, y: landing.y1, z: 1.65 };
    view = { ...vt };
    zoom.value = Math.round(100 * Math.log(vt.z) / Math.log(5));
    fly3D(landing.x1, landing.y1, true);
  }
  const box = $('focus'); box.style.setProperty('--c', C.slate);
  const arrival = S.events.find(event => event.type === 'boat' && event.first);
  const opening = arrival?.why || 'Первые поселенцы ищут пресную воду и место для ночлега.';
  const landingTxt = typeof landingHtml === 'function' ? landingHtml() : '';
  // the author found the start unclear: a choice first, in plain words; the legend of the landing under a fold
  box.innerHTML = `<em>Год нулевой</em><strong>К пустому острову пристают первые лодки</strong>
    <p>Пролив, век закрытый льдом и туманом, открылся. Несколько семей сходят на пустой берег. Дальше всё пойдёт само: деревни, свадьбы, голод, вожди, войны.</p>
    <div class="start-choice">
      <button type="button" class="main start-big" id="goHero"><b>Играть</b><span>Прожить жизнь одного поселенца: семья, крыша, дети. После смерти — за своего ребёнка.</span></button>
      <button type="button" class="start-big" id="go"><b>Смотреть</b><span>Остров живёт сам, а вы наблюдаете и читаете хронику.</span></button>
    </div>
    <div class="acts">${roofButton('start', 'Первая крыша · короткая игра')}</div>
    ${landingTxt ? `<details class="lore-more"><summary>Предание: кто приплыл и почему</summary><div class="lore-landing">${landingTxt}</div></details>` : `<p class="who">${esc(opening)}</p>`}`;
  box.hidden = false;
  $('goHero').onclick = () => { introOpen = false; islandCamera(); if (typeof heroChooser === 'function') heroChooser(); else { box.hidden = true; openHeroPane(); } };
  $('go').onclick = () => { introOpen = false; box.hidden = true; islandCamera(); lastStop = performance.now(); playing = true; syncPlay(); };
}
function start(data) {
  readColors(); sizeCanvas();
  let restored = false;
  const link = linkedWorld();
  if (link) world(link.seed, link.setup, link.params);
  else if (data?.w) {
    try { S = SIM.restore(data.w); resetView(); restored = true; }
    catch (e) { world(randomSeed()); }
  } else world(randomSeed());
  if (restored && (S.minute > 0 || data.mode)) {
    viewMode = Object.hasOwn(MODE_DAY_MS, data.mode) ? data.mode : 'scene';
    document.querySelector(`input[name=sp][value="${viewMode}"]`).checked = true;
    $('director').checked = data.director !== false;
    playing = false;
    syncPlay();
  }
  if (restored && data?.fork) { forkSnap = data.fork; forkLabel = data.forkLabel || ''; $('back').disabled = false; $('back').textContent = `Вернуться к ${forkLabel}`; }
  window.claude?.hot?.snapshot?.(() => ({ w: SIM.serialize(S), fork: forkSnap, forkLabel, mode: viewMode, director: $('director').checked }));
  if (!restored) intro();
  if (typeof WORLD_STORE !== 'undefined') WORLD_STORE.bindPanel();
  set3D(true);
  requestAnimationFrame(t => { last = t; frame(t); });
  if (new URL(location.href).searchParams.get('roof') === '1') startFirstRoof();
  const spScene = new URL(location.href).searchParams;
  if (spScene.get('scene') === 'roha' && typeof DAY_SCENE !== 'undefined') {
    const paused = spScene.get('pause') === '1';
    setTimeout(() => DAY_SCENE.openRohaScene({ paused }), 0);
  }
}
window.__lab = () => S; window.__v3 = () => V3;
window.__labRunner = () => mainRunner;
window.__labStore = () => WORLD_STORE;
window.__labDayScene = opts => typeof DAY_SCENE !== 'undefined' ? DAY_SCENE.openRohaScene(opts) : null;
window.__labSelect = id => { if (typeof selHouse !== 'undefined') selHouse = null; sel = id; follow = false; card(); updateChronicle(true); };
window.__labSelectHouse = (gid, hid) => { if (typeof selectHouseCard === 'function') selectHouseCard(gid, hid); };
window.__labView = () => ({ mode: effectiveMode, flashes: F.map(f => f.id), night: dailyNight });
window.__labCam = () => ({
  is3d: !!(V3.on && V3.ready),
  yard: typeof heroYardTarget === 'function' ? heroYardTarget(S) : null,
  view: { x: view.x, y: view.y, z: view.z },
  vt: { x: vt.x, y: vt.y, z: vt.z },
  follow: !!follow,
  directed: typeof directedCamera === 'function' ? directedCamera() : false,
  gh: (x, z) => (typeof gh === 'function' && V3.heights ? gh(x, z) : 0)
});
window.__labAdvance = async days => {
  playing = CAMP_SPEED.ran = false;
  if (mainRunner.busy) mainRunner.reset();
  syncPlay();
  const target = S.tick + days;
  while (S.tick < target) {
    const completed = await new Promise(resolve => mainRunner.advance(Math.min(360, target - S.tick), resolve));
    if (!completed) throw new Error('World advance interrupted');
  }
  seenEv = S.evId || 0;
  routineWorld = null;
  projection = chronicle = null;
  ui(true);
};
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
