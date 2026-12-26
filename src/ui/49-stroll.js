/* ---------- «Выйти в деревню»: the player walks among his people (движок — 58-stroll.js, docs/HERO.md) ---------- */
// One press and the camera is at the hero's shoulder. A tap on the ground — he goes there; on a person — he comes up and
// they talk, there in the street: the buttons are under them, the words over the head, what came of it over everybody it
// touched. The village lives its true day meanwhile (the plans of 55-day-life, the clock of the walk is STR.min): people
// go to work and to the well, and those the hero passes turn their heads and say what they really have on their mind.
// The calendar stands: one walk is one day. Nothing here moves the world but strollCmd, the player's own deed.
const STR = { on: false, min: 0, gid: 0, x: 0, y: 0, tx: null, ty: null, run: false, aim: null, with: null, V: null, said: null, reply: null, note: '', moves: null, busy: false, near: null,
  hold: new Map(), used: {}, says: new Map(), calls: [], hailed: new Set(), yaw: 0, el: 0.5, d: 52, cx: 0, cz: 0, cd: 0, cel: 0.5, keys: new Set(), at: 0, talkAt: 0, still: 0, moved: false, night: 0, work: null, was: null, plans: null, thin: 0, drawn: '', cardH: 0 };
const STR_RATE = 0.6;          // minutes of the village's day in a second: at this pace people walk like people
const STR_PACE = 8.5, STR_RUN = 15, STR_BY = 5.2, STR_SEE = 11, STR_EAR = 40;
const STR_LOW = 0.24, STR_HIGH = 1.15, STR_NEAR = 30, STR_FAR = 120;
const strollReady = () => !!(S && heroOn() && V3.on && V3.ready && !V3.ctxLost && V3.heights) && !STR.on && !STG.on && !WIN.on && !WOO.on && !NINE.on && !SEA.on;
const strollMe = () => S._a.get(S.hero.id);
const strollYears = n => n % 10 === 1 && n % 100 !== 11 ? 'год' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? 'года' : 'лет';
const strollEsc = t => esc(String(t || ''));

/* --- out of the door and back --- */
function strollOpen(o = {}) {
  if (!strollReady()) return false;
  const can = SIM.strollCan(S); if (!can.ok) { if (typeof campNote === 'function') campNote(`<em>Выйти в деревню</em><p>Сейчас не выйти: ${esc(can.why)}.</p>`, 6000); return false; }
  const a = strollMe(), g = S._g.get(a.group), light = SIM.daylightHours(S.tick);
  STR.was = { playing, p: V3.cam.position.clone(), t: V3.ctl.target.clone() };
  playing = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay();
  if (!$('focus').hidden) { $('focus').hidden = true; }
  document.body.classList.add('stroll-on', 'drawer-closed');
  Object.assign(STR, { on: true, shore: !!o.shore, talked: new Set(), gid: g.id, min: Math.max(can.from, Math.round(light.sunrise * 60) + 80, 480), tx: null, ty: null, aim: null, with: null, V: null, said: null, note: '', moves: null, busy: false, near: null, used: {}, talkAt: 0, still: 0, moved: false, work: null, thin: 0, drawn: '', at: 0, last: 0 });
  STR.hold.clear(); STR.says.clear(); STR.hailed.clear(); STR.keys.clear();
  const at = strollDoor(a, g); STR.x = at.x; STR.y = at.y;
  // the first look is from the door towards the village
  const mid = g.home || strollMiddle(g), dx = STR.x - mid.x, dy = STR.y - mid.y; STR.yaw = Math.hypot(dx, dy) > 6 ? Math.atan2(dx, dy) : 0.4; STR.el = STR.cel = 0.5; STR.d = 52; STR.cd = 95; STR.cx = STR.x; STR.cz = STR.y;
  V3.ctl.enabled = false; V3.fly = null; if (V3.actors) V3.actors.delete(a.id);
  STR.calls = SIM.strollCalls(S); if (!hasExactDailyView() && !mainRunner.busy) requestDailyView();
  strollDraw(); return true;
}
function strollDoor(a, g) {
  const h = V3.houseById && (a.house ? V3.houseById.get(`${g.id}:${a.house}`) : a.shelter ? V3.houseById.get(`sh:${g.id}:${a.shelter}`) : null);
  if (h) { const d = { x: 0, z: 0, yaw: 0 }; houseDoorPoint3D(h, a.id, d); return { x: d.x + Math.sin(d.yaw) * 3, y: d.z + Math.cos(d.yaw) * 3 }; }
  const act = V3.actors && V3.actors.get(a.id), p = act ? { x: act.x, y: act.z } : D.get(a.id) || a, o = { x: p.x, z: p.y }; if (gh(o.x, o.z) < WATER_Y + 0.4) { const m = strollMiddle(g); return gh(m.x, m.y) < WATER_Y + 0.4 ? p : m; }
  pushOutOfObstacles3D(p.x, p.y, 1.5, null, o); return { x: o.x, y: o.z };
}
const strollMiddle = g => { const l = g.members.map(id => D.get(id) || S._a.get(id)).filter(Boolean); return { x: l.reduce((n, p) => n + p.x, 0) / l.length, y: l.reduce((n, p) => n + p.y, 0) / l.length }; };
function strollClose() {
  if (!STR.on) return;
  STR.on = false; STR.with = STR.V = STR.aim = null; STR.keys.clear(); if (STR.mark) STR.mark.visible = false; document.body.classList.remove('stroll-on', 'stroll-veil'); $('stroll').hidden = true; $('stroll').innerHTML = ''; STR.says.clear(); townGrow();
  V3.ctl.enabled = true; NB.look.clear(); if (V3.actors) V3.actors.delete(S.hero.id);
  const w = STR.was; if (w) { V3.cam.position.copy(w.p); V3.ctl.target.copy(w.t); V3.cam.lookAt(w.t); V3.fly = null; }
  focusHeroYard({ now: false, force: true }); routineWorld = null; if (w && w.playing) resumeTime(); else syncPlay();
  if (typeof CAMP_HUD !== 'undefined' && CAMP_HUD.update) CAMP_HUD.update(true);
}

/* --- a frame of the walk --- */
function strollFrame(now) {
  if (!STR.on) return false;
  if (!S || !heroOn() || !S._a.has(S.hero.id) || !V3.on || V3.ctxLost || STR.gid !== strollMe().group) { strollClose(); return false; }
  const slow = window.__winterFast, dt = Math.min(slow ? 0.4 : 0.1, Math.max(0.004, (now - (STR.last || now - 16)) / 1000)); STR.last = now;
  if (!STR.busy) STR.min += dt * STR_RATE; if (STR.min >= SIM.strollCan(S).end) { strollClose(); return false; }
  if (!mainRunner.busy && (routineWorld !== S || routineTick !== S.tick)) requestDailyView();
  const light = SIM.daylightHours(S.tick), h = STR.min / 60, me = S.hero.id;
  STR.night = Math.max(0, Math.min(1, Math.max(light.sunrise - h, h - light.sunset) + 0.5));
  strollStep(dt); if (slow && STR.drew && now - STR.drew < Math.min(2500, Math.max(400, STR.cost * 4))) return true; // a check in a slow browser needs the walk more than the frames
  const t0 = performance.now(), keep = [S.minute, S.wars, dayWatch, dailyNight, effectiveMode, playing, sel, follow, F], scene = DAY_SCENE.render3D, plans = new Map();
  try {
    DAY_SCENE.render3D = (W0, t) => { dayWatch = false; scene(W0, t); dayWatch = true; }; // the marks of the other live day stay away
    HW.framed = `${S.seed}:${me}`; HW.iso = 0; S.wars = []; S.minute = STR.min; dayWatch = true; effectiveMode = 'scene'; playing = true; follow = false; sel = me; F = []; V3.fly = null;
    updateDailyView(now); dailyNight = STR.night; strollPlaces(now, plans); strollCamera(now, dt); render3D(now);
  } finally { [S.minute, S.wars, dayWatch, dailyNight, effectiveMode, playing, sel, follow, F] = keep; DAY_SCENE.render3D = scene; for (const [id, p] of plans) if (p) dailyRoutes.set(id, p); else dailyRoutes.delete(id); }
  strollAround(now); strollFloat(now); STR.cost = performance.now() - t0; STR.drew = performance.now(); return true;
}
// where the hero and those he holds stand: the rest are where their own day has them
function strollPlaces(now, plans) {
  const me = S.hero.id, lend = (id, p) => { if (!plans.has(id)) plans.set(id, dailyRoutes.get(id)); if (p) dailyRoutes.set(id, p); else dailyRoutes.delete(id); };
  // at work together both do what that person's day has him do; else they stand and talk
  const W = STR.work && STR.work.doing === 'work' ? STR.work : null, mate = W && dailyRoutes.get(W.id), life = mate && agentLifeState(mate, W.min), at = (id, p, on) => { lend(id, on ? mate : null); D.set(id, { x: p.x, y: p.y, stop: { x: p.x, y: p.y, pose: on ? life.pose : 'stand', doing: on ? 'work' : id === me ? 'walk' : 'home', minute: on ? W.min : undefined } }); };
  at(me, STR, !!mate); for (const [id, p] of STR.hold) at(id, p, !!mate && W.id === id);
}
/* --- he walks --- */
const strollFree = (x, y) => gh(x, y) >= WATER_Y + 0.35 && x > 6 && x < 994 && y > 6 && y < 994;
function strollGo(x, y, run) { STR.tx = x; STR.ty = y; STR.run = !!run; STR.still = 0; STR.again = false; STR.route = null; STR.moved = true; }
// The way round houses, mounds and water: a grid of steps between him and the place, the shortest free one, straightened.
// No way there — he goes as near as he can.
const STR_CELL = 2.4;
const strollShut = (x, y, pad = 1.5) => !strollFree(x, y) || pushOutOfObstacles3D(x, y, pad, null, STR.probe || (STR.probe = { x: 0, z: 0 }));
function strollClear(ax, ay, bx, by) { const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 1.2); for (let i = 1; i <= n; i++) if (strollShut(ax + (bx - ax) * i / n, ay + (by - ay) * i / n, 1.46)) return false; return true; }
function strollRoute(tx, ty) {
  if (strollClear(STR.x, STR.y, tx, ty)) return [{ x: tx, y: ty }];
  const m = 45, x0 = Math.min(STR.x, tx) - m, y0 = Math.min(STR.y, ty) - m, w = Math.min(170, Math.ceil((Math.abs(STR.x - tx) + 2 * m) / STR_CELL)), h = Math.min(170, Math.ceil((Math.abs(STR.y - ty) + 2 * m) / STR_CELL));
  const at = (x, y) => Math.max(0, Math.min(h - 1, Math.round((y - y0) / STR_CELL))) * w + Math.max(0, Math.min(w - 1, Math.round((x - x0) / STR_CELL))), px = c => x0 + (c % w) * STR_CELL, py = c => y0 + Math.floor(c / w) * STR_CELL, far = c => Math.hypot(px(c) - tx, py(c) - ty) / STR_CELL;
  const cost = new Float32Array(w * h).fill(Infinity), from = new Int32Array(w * h).fill(-1), shut = new Int8Array(w * h), from0 = at(STR.x, STR.y), heap = [[far(from0), from0]]; cost[from0] = 0; shut[from0] = 1; let near = from0, nd = far(from0);
  const push = e => { let i = heap.push(e) - 1; while (i) { const q = (i - 1) >> 1; if (heap[q][0] <= heap[i][0]) break; [heap[q], heap[i]] = [heap[i], heap[q]]; i = q; } }, pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (;;) { let q = i * 2 + 1; if (q >= heap.length) break; if (q + 1 < heap.length && heap[q + 1][0] < heap[q][0]) q++; if (heap[i][0] <= heap[q][0]) break; [heap[q], heap[i]] = [heap[i], heap[q]]; i = q; } } return top; };
  while (heap.length) {
    const [f, c] = pop(); if (f > cost[c] + far(c) + 1e-3) continue; const d = far(c); if (d < nd) { nd = d; near = c; } if (d < 0.9) break; const cx = c % w, cy = Math.floor(c / w);
    for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const nx = cx + dx, ny = cy + dy; if (!dx && !dy || nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const n = ny * w + nx; if (!shut[n]) shut[n] = strollShut(px(n), py(n)) ? 2 : 1; if (shut[n] === 2 || dx && dy && (shut[cy * w + nx] === 2 || shut[ny * w + cx] === 2)) continue; const k = cost[c] + (dx && dy ? 1.414 : 1); if (k < cost[n] - 1e-4) { cost[n] = k; from[n] = c; push([k + far(n), n]); } }
  }
  const way = []; for (let c = near; c >= 0 && c !== from0; c = from[c]) way.push({ x: px(c), y: py(c) }); way.reverse(); if (nd < 1 && !strollShut(tx, ty)) way.push({ x: tx, y: ty }); if (!way.length) return [];
  const out = []; let q = { x: STR.x, y: STR.y }; for (let i = 0; i < way.length;) { let j = Math.min(way.length - 1, i + 24); while (j > i && !strollClear(q.x, q.y, way[j].x, way[j].y)) j--; out.push(q = way[j]); i = j + 1; } return out;
}
function strollStep(dt) {
  if (STR.busy || STR.work) return;
  const K = STR.keys, kx = (K.has('r') ? 1 : 0) - (K.has('l') ? 1 : 0), ky = (K.has('d') ? 1 : 0) - (K.has('u') ? 1 : 0); let mx = 0, my = 0, left = Infinity, pace = STR_PACE;
  if (kx || ky) { // the arrows go as the player looks
    if (STR.with) strollLeave(); STR.aim = null; STR.tx = null; STR.moved = true; const n = Math.hypot(kx, ky), c = Math.cos(STR.yaw), s = Math.sin(STR.yaw); mx = (kx * c + ky * s) / n; my = (ky * c - kx * s) / n; pace = K.has('run') ? STR_RUN : STR_PACE * 1.15;
  } else {
    if (STR.aim != null) { const p = strollAt(STR.aim); if (!p) { STR.aim = null; STR.tx = null; } else { STR.tx = p.x; STR.ty = p.y; if (Math.hypot(p.x - STR.x, p.y - STR.y) <= STR_BY) { strollMeet(STR.aim); return; } } }
    if (STR.tx == null) return; const R = STR.route; STR.routeT = (STR.routeT || 0) + dt;
    if (!R || Math.hypot(R.tx - STR.tx, R.ty - STR.ty) > (STR.aim != null ? 3 : 0.01) && (STR.aim == null || STR.routeT > 0.7)) { STR.route = strollRoute(STR.tx, STR.ty); STR.route.tx = STR.tx; STR.route.ty = STR.ty; STR.routeT = 0; }
    const way = STR.route; while (way.length && Math.hypot(way[0].x - STR.x, way[0].y - STR.y) < (way.length > 1 ? 1.4 : 0.8)) way.shift(); if (!way.length) { STR.tx = null; STR.route = null; if (STR.aim != null) strollMeetNear(); return; }
    const dx = way[0].x - STR.x, dy = way[0].y - STR.y, all = Math.hypot(STR.tx - STR.x, STR.ty - STR.y); left = Math.hypot(dx, dy); mx = dx / left; my = dy / left; if (STR.run || all > 45) pace = STR_RUN;
  }
  const step = Math.min(left, pace * dt); let nx = STR.x, ny = STR.y, best = -1;
  // straight ahead, or along the wall and the shore: the nearest free way that still brings him closer
  for (const q of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6]) {
    const turn = STR.side && Math.sign(q) === -STR.side ? 0.3 : 0, c = Math.cos(q), s = Math.sin(q), x = STR.x + (mx * c - my * s) * step, y = STR.y + (my * c + mx * s) * step, o = { x, z: y }; if (!strollFree(x, y)) continue;
    pushOutOfObstacles3D(x, y, 1.45, null, o); if (!strollFree(o.x, o.z)) continue; const gone = (o.x - STR.x) * (mx * c - my * s) + (o.z - STR.y) * (my * c + mx * s); if (gone < step * 0.5) continue;
    const v = Math.cos(q) - turn; if (v > best) { best = v; nx = o.x; ny = o.z; STR.turn = Math.sign(q); if (q === 0) break; }
  }
  if (best > -1) STR.side = STR.turn || (STR.sideT > 0 ? STR.side : 0); STR.sideT = STR.turn ? 0.6 : Math.max(0, (STR.sideT || 0) - dt);
  STR.x = nx; STR.y = ny;
  // held up by the crowd or a corner: he looks for the way anew, and after that gives up
  if (left < Infinity && STR.route && STR.route[0]) { const l2 = Math.hypot(STR.route[0].x - STR.x, STR.route[0].y - STR.y); if (l2 < left - step * 0.2) STR.still = 0; else if ((STR.still += dt) > 0.6) { STR.still = 0; if (STR.again) { STR.again = false; STR.tx = null; STR.route = null; if (STR.aim != null) strollMeetNear(); } else { STR.again = true; STR.route = null; } } }
  strollMark();
}
// he could not get right up to him (a fence, a boat): a few steps away is near enough to speak
function strollMeetNear() { const p = STR.aim != null && strollAt(STR.aim); if (p && Math.hypot(p.x - STR.x, p.y - STR.y) < 16) strollMeet(STR.aim); else STR.aim = null; }
// he goes up to a person, wherever that person may be going himself
function strollSeek(id) { const p = strollAt(id); if (!p) return; strollGo(p.x, p.y); STR.aim = id; }
function strollMark() {
  if (!STR.mark) { const geo = new THREE.RingGeometry(0.75, 1.1, 28); geo.rotateX(-Math.PI / 2); STR.mark = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xf6e3ae, transparent: true, opacity: 0.8, depthWrite: false })); STR.mark.renderOrder = 5; V3.scene.add(STR.mark); }
  STR.mark.visible = STR.tx != null && STR.aim == null; if (STR.mark.visible) STR.mark.position.set(STR.tx, Math.max(0, gh(STR.tx, STR.ty)) + 0.22, STR.ty);
}
const strollAt = id => { const h = STR.hold.get(id); if (h) return h; const a = V3.actors && V3.actors.get(id); return a && !a.hidden ? { x: a.x, y: a.z } : null; };

/* --- the camera at his shoulder --- */
function strollCamera(now, dt) {
  const w = STR.with != null && strollAt(STR.with), act = V3.actors && V3.actors.get(S.hero.id), px = act ? act.x : STR.x, pz = act ? act.z : STR.y, k = q => reduce ? 1 : 1 - Math.exp(-dt * q);
  // two who talk are seen from the side, above the card; on a long way the eye slowly comes round behind him
  if (w && STR.turnTo != null) { STR.yaw = lerpAngle3D(STR.yaw, STR.turnTo, k(2.6)); if (Math.abs(angleWrap3D(STR.turnTo - STR.yaw)) < 0.02) STR.turnTo = null; }
  else if (!w && !STR.keys.size && !strollDrag && STR.tx != null && Math.hypot(STR.tx - STR.x, STR.ty - STR.y) > 22 && act) { const q = angleWrap3D(act.yaw + Math.PI - STR.yaw); if (Math.abs(q) > 0.5) STR.yaw += Math.sign(q) * Math.min(Math.abs(q), dt * 0.45); }
  const td = w ? Math.min(STR.d, 34) : STR.d, low = w ? Math.min(td * 0.75, STR.cardH * 0.5 / innerHeight * 2 * td * Math.tan(V3.cam.fov * Math.PI / 360) / Math.sin(Math.max(0.35, STR.cel))) : 0, tx = (w ? (px + w.x) / 2 : px) + Math.sin(STR.yaw) * low, tz = (w ? (pz + w.y) / 2 : pz) + Math.cos(STR.yaw) * low; STR.cx += (tx - STR.cx) * k(5); STR.cz += (tz - STR.cz) * k(5); STR.cd += (td - STR.cd) * k(3);
  if (Math.hypot(tx - STR.cx, tz - STR.cz) > 90) { STR.cx = tx; STR.cz = tz; }
  const y = Math.max(0, gh(STR.cx, STR.cz)) + 2.6, sx = Math.sin(STR.yaw), sz = Math.cos(STR.yaw), base = w ? Math.min(STR.el, 0.42) : STR.el;
  // a roof or a slope between them: the eye rises over it instead of going into the wall
  let el = base; for (let r = 4; r < STR.cd * Math.cos(el); r += 3) { const x = STR.cx + sx * r, z = STR.cz + sz * r, top = isPointInsideBuilding3D(x, z, 0.8) ? gh(x, z) + 8.5 : gh(x, z) + 1.5; if (top > y + r * Math.tan(el)) el = Math.min(STR_HIGH, Math.atan2(top - y, r)); }
  STR.cel += (el - STR.cel) * k(3.5); const d = STR.cd, e = STR.cel;
  V3.cam.position.set(STR.cx + sx * d * Math.cos(e), y + d * Math.sin(e), STR.cz + sz * d * Math.cos(e)); V3.ctl.target.set(STR.cx, y, STR.cz); V3.cam.lookAt(STR.cx, y, STR.cz);
  if (now - STR.thin > 220) { STR.thin = now; townGrow(); strollThin(w); }
}
// the trees between the eye and the people stand aside; they are back a moment later
function strollThin(w) { const l = [{ x: STR.x, y: STR.y }]; if (w) l.push(w); townThin(l); }

/* --- those around --- */
function strollAround(now) {
  if (now - STR.at < 180) return; STR.at = now; NB.look.clear(); const g = S._g.get(STR.gid); let near = null, nd = STR_SEE;
  for (const [id, act] of V3.actors) {
    if (id === S.hero.id || act.hidden || now - act.lastSeen > 500) continue; const d = Math.hypot(act.x - STR.x, act.z - STR.y), a = d < STR_SEE + 3 && S._a.get(id); if (!a) continue;
    const foe = (a.trust[S.hero.id] || 0) < -0.15; NB.look.set(id, { x: STR.x, z: STR.y, away: STR.with === id ? !!STR.sour : foe, until: now + 900 });
    if (a.group === g.id && a.age >= 14 && d < nd) { nd = d; near = id; }
  }
  if (STR.with != null) { const act = V3.actors.get(S.hero.id), p = strollAt(STR.with); if (act && p && !STR.work) NB.look.set(S.hero.id, { x: p.x, z: p.y, until: now + 900 }); }
  if (STR.near !== near) { STR.near = near; strollDraw(); }
  // he passes by: a word of greeting, once; from a little further the village is heard talking of its own matters
  if (STR.with == null && !STR.busy && near != null && !STR.hailed.has(near)) { STR.hailed.add(near); const V = SIM.strollView(S, near, STR.used); if (V) strollSay(near, V.hail.text, { tone: V.hail.tone, ms: 4200 }); }
  if (STR.with == null && !STR.busy && now > STR.talkAt) {
    STR.talkAt = now + 4200 + (nbHash(S.tick, Math.floor(STR.min), 7) * 3800 | 0); if ([...STR.says.values()].filter(q => q.until > now).length < 2) {
      let best = null, bd = STR_EAR; const v = new THREE.Vector3(); for (const [id, act] of V3.actors) { const a = S._a.get(id); if (!a || id === S.hero.id || act.hidden || a.age < 14 || a.group !== g.id || STR.hailed.has(-id) || STR.says.has(id) || now - act.lastSeen > 500) continue; const d = Math.hypot(act.x - STR.x, act.z - STR.y); if (d < STR_SEE || d > bd) continue; v.set(act.x, gh(act.x, act.z) + 4, act.z).project(V3.cam); if (v.z > 1 || Math.abs(v.x) > 0.8 || Math.abs(v.y) > 0.75) continue; bd = d; best = a; }
      const c = best && SIM.strollMind(S, strollMe(), best, STR.used)[0]; if (c && !/^(you|fond)$/.test(c.topic)) { STR.hailed.add(-best.id); STR.used[c.topic] = (STR.used[c.topic] || 0) + 1; strollSay(best.id, c.text, { ms: 5600, far: true }); }
    }
  }
}
const strollStands = () => [...V3.actors].filter(([id, act]) => id !== S.hero.id && id !== STR.with && !act.hidden && S._a.has(id) && S._a.get(id).group === STR.gid && Math.hypot(act.x - STR.x, act.z - STR.y) < 26).sort((p, q) => Math.hypot(p[1].x - STR.x, p[1].z - STR.y) - Math.hypot(q[1].x - STR.x, q[1].z - STR.y)).map(x => x[0]).slice(0, 8);

/* --- he has come up to somebody --- */
function strollMeet(id) {
  STR.aim = null; STR.tx = null; const p = strollAt(id), V = SIM.strollView(S, id, STR.used); if (!p || !V) { strollHint('Сейчас не до разговоров.'); return; }
  STR.with = id; STR.V = V; STR.sour = false; STR.said = null; STR.note = ''; STR.moves = null; STR.hold.set(id, { x: p.x, y: p.y }); STR.hailed.add(id); STR.says.clear(); strollSay(id, V.hail.text, { tone: V.hail.tone, ms: 1e9 }); STR.turnTo = strollSide(p); strollDraw();
}
// from which side the two are seen best: across the line between them, with no wall before them, turning as little as possible
function strollSide(p) {
  const line = Math.atan2(p.x - STR.x, p.y - STR.y), cx = (p.x + STR.x) / 2, cz = (p.y + STR.y) / 2, y = Math.max(0, gh(cx, cz)) + 2.6; let best = STR.yaw, cost = 1e9;
  for (const q of [1.57, -1.57, 1.1, -1.1, 2.05, -2.05]) { const a = line + q, turn = Math.abs(angleWrap3D(a - STR.yaw)); let w = turn * 0.5 + Math.abs(Math.abs(q) - 1.57); for (let r = 5; r < 32; r += 4) { const x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r; if (isPointInsideBuilding3D(x, z, 1)) w += 1.6; if (gh(x, z) > y + r * 0.4) w += 1.2; } if (w < cost) { cost = w; best = a; } }
  return best;
}
function strollLeave() { if (STR.with == null) return; STR.says.delete(STR.with); STR.hold.delete(STR.with); STR.with = null; STR.V = STR.said = null; STR.note = ''; STR.moves = null; STR.calls = SIM.strollCalls(S); strollDraw(); }
async function strollDo(op, k) {
  if (STR.busy || STR.with == null) return; const id = STR.with, c = STR.said; STR.busy = true; strollDraw();
  const r = await mainRunner.stroll({ by: S.hero.id, to: id, op, minute: Math.floor(STR.min), near: strollStands(), ...(op === 'talk' && { topic: Object.entries(STR.used).flatMap(([t, n]) => Array(Math.ceil(n)).fill(t)).slice(0, 40).join(',') }), ...(op === 'reply' && { topic: c.topic, k }) });
  if (!STR.on || STR.with !== id) { STR.busy = false; return; }
  if (!r || !r.ok) { STR.busy = false; STR.note = r && r.why ? `${r.why[0].toUpperCase()}${r.why.slice(1)}.` : 'Это сейчас не сделать.'; strollDraw(); return; }
  if (r.minutes >= 40) { // the work and the sitting are lived through: they are seen at it, then the sun has moved on
    STR.says.delete(id); strollDraw(); if (op !== 'help') await strollWait(700); if (!STR.on) return; document.body.classList.add('stroll-veil'); await strollWait(430); if (!STR.on) return;
    const mid = STR.min + r.minutes * 0.5, at = op === 'help' && strollWork(id, mid); STR.min = r.min;
    if (at) { STR.hold.set(id, { x: at.x, y: at.y }); STR.x = at.hx; STR.y = at.hy; STR.cx = STR.x; STR.cz = STR.y; STR.turnTo = null; if (V3.actors) { V3.actors.delete(id); V3.actors.delete(S.hero.id); } }
    STR.work = op === 'help' ? { id, min: mid, doing: at ? 'work' : 'home' } : null; document.body.classList.remove('stroll-veil'); await strollWait(op === 'help' ? 3000 : 300); if (!STR.on) return; STR.work = null;
  } else STR.min = Math.max(STR.min, r.min);
  STR.busy = false; if (op === 'talk') { STR.used[r.topic] = (STR.used[r.topic] || 0) + 1; STR.said = r; STR.talked.add(id); } else STR.said = null;
  STR.V = SIM.strollView(S, id, STR.used); STR.note = r.said || ''; STR.moves = r.moves; STR.sour = !!r.bad; strollPop(r.moves); strollSay(id, r.say, { tone: r.bad || r.no ? 'bad' : (r.moves.find(m => m.id === id) || {}).d > 0 ? 'good' : '', ms: 1e9 });
  if (typeof winSound === 'function') winSound(r.bad || r.no ? 'no' : op === 'talk' ? '' : 'yes'); STR.calls = SIM.strollCalls(S); strollDraw();
}
// where that person really works today, and a place beside him; null: his work is here, or out at sea
function strollWork(id, min) {
  const p = dailyRoutes.get(id); if (!p || p.sea || agentLifeState(p, min).doing !== 'work') return null; const o = { x: 0, y: 0 }; SIM.routinePosition(p, min, o); if (!strollFree(o.x, o.y)) return null;
  for (let i = 0; i < 12; i++) { const a = i * 0.524 + id, x = o.x + Math.cos(a) * 4.4, y = o.y + Math.sin(a) * 4.4; if (strollFree(x, y) && !isPointInsideBuilding3D(x, y, 1.6)) return { x: o.x, y: o.y, hx: x, hy: y }; } return null;
}
const strollWait = ms => new Promise(d => setTimeout(d, window.__winterFast ? 20 : ms));
// what a deed changed is seen over everyone it touched
function strollPop(moves) { const now = performance.now(); for (const m of moves || []) { const p = strollAt(m.id); if (p) STR.pops.push({ id: m.id, d: m.d, at: now }); } }
STR.pops = [];
function strollSay(id, text, o = {}) { if (!text) return; const now = performance.now(); if (o.ms < 1e8 && STR.says.size > 3) for (const [k, q] of STR.says) if (q.until < 1e8 + now && k !== STR.with) { STR.says.delete(k); break; } STR.says.set(id, { text, tone: o.tone || '', far: !!o.far, until: now + (o.ms || 4000) }); vsSpeak(id, text, o.tone); }
function strollHint(t) { STR.hint = t; STR.hintT = performance.now() + 2600; strollDraw(); }

/* --- what is drawn over the village --- */
function strollRoot() {
  let el = $('stroll'); if (!el) { el = document.createElement('section'); el.id = 'stroll'; el.setAttribute('aria-label', 'Прогулка по деревне'); document.body.appendChild(el); } return el;
}
// the first day: he gets to know those who came in the same boat
const strollFolk = () => S._g.get(STR.gid).members.filter(id => id !== S.hero.id && S._a.get(id)?.age >= 14).length;
const strollShoreHint = () => STR.talked.size < 1 ? 'Подойдите к кому-нибудь и заговорите.' : STR.talked.size < 3 ? 'Этих людей вы будете знать всю жизнь. Поговорите ещё с кем-нибудь.' : 'Когда будете готовы, нажмите «В путь»: община пойдёт искать место для деревни.';
const strollHour = () => `${String(Math.floor(STR.min / 60)).padStart(2, '0')}:${String(Math.floor(STR.min / 10) * 10 % 60).padStart(2, '0')}`;
function strollTie(m) { const r = SCENE_UI.rel ? SCENE_UI.rel(m) : null; return r && r.label ? { t: r.label, tone: r.tone === 'good' || r.tone === 'gold' ? 'good' : r.tone === 'bad' ? 'bad' : '' } : strollTrust(m); }
function strollTrust(m) { const v = m.trust[S.hero.id] || 0, f = m.sex === 'f'; return v > 0.4 ? { t: 'верит вам', tone: 'good' } : v > 0.12 ? { t: `${f ? 'расположена' : 'расположен'} к вам`, tone: 'good' } : v < -0.3 ? { t: 'не выносит вас', tone: 'bad' } : v < -0.08 ? { t: 'недолюбливает вас', tone: 'bad' } : { t: 'мало вас знает', tone: '' }; }
function strollExtra(id) { // the great requests of the person card: they are weighed overnight, as always
  if (typeof SIM.personDeeds !== 'function') return []; const D0 = SIM.personDeeds(S, id); return ((D0 && D0.acts) || []).filter(x => x.ok && x.k === 'cmd' && ['court', 'favor', 'vouch', 'guardian', 'feast'].includes(x.cmd)).slice(0, 2);
}
function strollDraw() {
  if (!STR.on) return; const el = strollRoot(); el.hidden = false; const m = STR.with != null && S._a.get(STR.with), V = STR.V; let low = '';
  if (m && V) {
    const tie = strollTie(m), row = (x, i, a) => `<button type="button" class="st-act${x.op === 'spat' || x.k === 'hard' ? ' is-bad' : ''}" ${a}${x.ok && !STR.busy ? '' : ' disabled'}><kbd>${i + 1}</kbd><b>${strollEsc(x.label)}</b>${x.ok ? x.sub ? `<small>${strollEsc(x.sub)}</small>` : '' : `<small>${strollEsc(x.why)}</small>`}</button>`;
    const acts = STR.said ? STR.said.opts.map((x, i) => row(x, i, `data-st-say="${x.k}"`)).join('') : V.acts.map((x, i) => row(x, i, `data-st="${x.op}"`)).join(''), extra = STR.said ? [] : strollExtra(m.id);
    const touched = (STR.moves || []).filter(q => q.id !== m.id && S._a.has(q.id) && !STR.note.includes(S._a.get(q.id).name)), up = touched.filter(q => q.d > 0), dn = touched.filter(q => q.d < 0), names = l => l.slice(0, 4).map(q => esc(S._a.get(q.id).name)).join(', ') + (l.length > 4 ? ` и ещё ${l.length - 4}` : '');
    low = `<div class="st-card"><div class="st-who"><span class="st-por ${tie.tone}">${winPort(m.id, 't')}</span><div><strong>${esc(m.name)}</strong><small>${V.age} ${strollYears(V.age)}${tie.t ? ` · <i class="${tie.tone}">${esc(tie.t)}</i>` : ''}</small></div><button type="button" class="st-x" data-st-leave>Пойти дальше</button></div>
      ${STR.note || up.length || dn.length ? `<p class="st-note">${strollEsc(STR.note)}${up.length ? ` <i class="good">▲ Ближе: ${names(up)}</i>` : ''}${dn.length ? ` <i class="bad">▼ Дальше: ${names(dn)}</i>` : ''}</p>` : ''}
      <div class="st-acts">${acts}</div>${extra.length ? `<div class="st-more"><span>Решится к утру:</span>${extra.map(x => `<button type="button" data-st-big="${x.cmd}:${x.to ?? ''}" ${STR.sent === `${S.tick}:${x.cmd}:${x.to}` ? 'disabled' : ''}>${esc(x.label)}</button>`).join('')}</div>` : ''}</div>`;
  } else {
    const n = STR.near != null && S._a.get(STR.near), hint = performance.now() < (STR.hintT || 0) ? STR.hint : STR.shore && STR.moved ? strollShoreHint() : !STR.moved ? 'Нажмите на землю — пойдёте туда. На человека — подойдёте к нему.' : '';
    low = n ? `<button type="button" class="st-go" data-st-near="${n.id}"><b>Поговорить: ${esc(n.name)}</b><kbd>Е</kbd></button>` : hint ? `<p class="st-hint">${esc(hint)}</p>` : '';
  }
  const folk = STR.shore ? strollFolk() : 0, top = `<div class="st-top">${STR.shore ? `<span class="st-know">Поговорили: <b>${STR.talked.size}</b> из ${folk}</span>` : ''}<span class="st-time"></span><button type="button" class="st-home" data-st-home>${STR.shore ? 'В путь' : 'Домой'}</button></div>`, key = top + low; if (STR.drawn === key && el.firstChild) return; STR.drawn = key;
  el.innerHTML = `<div class="st-over" aria-live="polite"></div>${top}<div class="st-low">${low}</div>`; STR.nodes = new Map(); const card = el.querySelector('.st-card'); STR.cardH = card ? card.offsetHeight + 18 : 0;
}
// the words, the marks over those who have something to say, and what has changed: placed anew every frame
function strollFloat(now) {
  const el = $('stroll'), box = el && el.querySelector('.st-over'); if (!box) return; const t = el.querySelector('.st-time'), h = STR.min / 60, light = SIM.daylightHours(S.tick), word = h < light.sunrise + 3 ? 'Утро' : h > light.sunset + 0.4 ? 'Стемнело' : h > light.sunset - 2 ? 'Вечер' : 'День', tt = `${word} · ${strollHour()}`; if (t.textContent !== tt) t.textContent = tt;
  if (STR.hintT && now > STR.hintT) { STR.hintT = 0; strollDraw(); return; }
  const want = new Map(), W = innerWidth, H = innerHeight, v = STR.v || (STR.v = new THREE.Vector3()), at = (id, up) => { const p = strollAt(id); if (!p) return null; v.set(p.x, Math.max(-0.4, gh(p.x, p.y)) + up, p.y).project(V3.cam); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, back: v.z > 1 }; };
  for (const [id, q] of STR.says) { if (now > q.until) { STR.says.delete(id); continue; } const p = S._a.get(id); if (p) want.set(`s${id}`, { id, cls: `st-say ${q.tone}${q.far ? ' far' : ''}`, html: `${id === STR.with ? '' : `<b>${esc(p.name)}</b>`}<span>${esc(q.text)}</span>`, up: 4.3, say: 1 }); }
  if (STR.with == null) for (const c of STR.calls) if (!STR.says.has(c.id) && S._a.has(c.id)) want.set(`c${c.id}`, { id: c.id, cls: 'st-call', html: `<b>${esc(S._a.get(c.id).name)}</b><i>…</i>`, up: 4.1, edge: 1 });
  STR.pops = STR.pops.filter(q => now - q.at < 2600); for (const q of STR.pops) want.set(`p${q.id}`, { id: q.id, cls: `st-pop ${q.d > 0 ? 'good' : 'bad'}`, html: q.d > 0 ? '▲' : '▼', up: 5.4 + (now - q.at) / 900 });
  for (const [k, n] of STR.nodes) if (!want.has(k)) { n.remove(); STR.nodes.delete(k); }
  const put = []; for (const [k, w] of want) {
    let n = STR.nodes.get(k); if (!n) { n = document.createElement(w.edge ? 'button' : 'div'); if (w.edge) { n.type = 'button'; n.dataset.stGo = w.id; } STR.nodes.set(k, n); box.appendChild(n); } if (n.className !== w.cls) n.className = w.cls; if (n._h !== w.html) { n._h = w.html; n.innerHTML = w.html; n._w = n.offsetWidth; n._t = n.offsetHeight; }
    const p = at(w.id, w.up); if (!p) { n.style.visibility = 'hidden'; continue; } let x = p.back ? W - p.x : p.x, y = p.back ? H : p.y; const hw = n._w / 2 + 8, out = p.back || x < hw || x > W - hw || y < 70 || y > H - 40;
    if (out && !w.edge && !(w.say && w.id === STR.with)) { n.style.visibility = 'hidden'; continue; } n.classList.toggle('edge', !!(out && w.edge)); x = Math.max(hw, Math.min(W - hw, x)); y = Math.max(74 + n._t, Math.min(H - Math.max(90, STR.cardH + 12), y)); let top = y - n._t - 6; if (!k.startsWith('p')) for (let i = 0, up = true; i < 6; i++) { const r = put.find(q => Math.abs(q.x - x) < (q.w + n._w) / 2 + 4 && top < q.y + q.h + 4 && top + n._t + 4 > q.y); if (!r) break; if (up && r.y - n._t - 6 < 64) { up = false; } top = up ? r.y - n._t - 6 : r.y + r.h + 6; }
    if (!k.startsWith('p')) put.push({ id: w.id, x, y: top, w: n._w, h: n._t }); if (k.startsWith('p')) { const q = put.find(q => q.id === w.id); if (q) { x = Math.min(W - 16, q.x + q.w / 2 + 14); top = q.y + q.h / 2 - 20 - (now - (STR.pops.find(o => o.id === w.id) || { at: now }).at) / 90; } } n.style.visibility = ''; n.style.transform = `translate(${(x - n._w / 2).toFixed(1)}px,${top.toFixed(1)}px)`;
  }
}

/* --- the hand: a tap goes, a drag turns, two fingers and the wheel come nearer --- */
function strollPick(ev) {
  const r = V3.ren.domElement.getBoundingClientRect(); V3.ptr.set((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1); V3.ray.setFromCamera(V3.ptr, V3.cam);
  // the person whose figure on the screen is nearest to the finger
  const v = new THREE.Vector3(); let best = null, bd = ev.pointerType === 'touch' ? 40 : 26; for (const [id, act] of V3.actors) { if (id === S.hero.id || act.hidden || performance.now() - act.lastSeen > 500 || !S._a.has(id)) continue; v.set(act.x, gh(act.x, act.z) + 2, act.z).project(V3.cam); if (v.z > 1) continue; const d = Math.hypot((v.x + 1) / 2 * r.width + r.left - ev.clientX, ((1 - v.y) / 2 * r.height + r.top - ev.clientY) * 0.7); if (d < bd) { bd = d; best = id; } }
  if (best != null) return { person: best }; const hit = V3.ground && V3.ray.intersectObject(V3.ground)[0]; return hit ? { x: hit.point.x, y: hit.point.z } : null;
}
function strollTap(ev) {
  const p = strollPick(ev); if (!p || STR.busy) return; if (p.person != null) { const o = S._a.get(p.person); if (STR.with === p.person) return; strollLeave(); if (o.group !== STR.gid || o.age < 14) { strollHint(o.age < 14 ? 'Дети заняты своим.' : 'Это чужой человек, не из ваших.'); return; } strollSeek(p.person); return; }
  strollLeave(); STR.aim = null; let { x, y } = p; const h = pickHouseAt(x, y), obs = h && V3.houseById.get(`${h.gid}:${h.hid}`); if (obs) { const d = { x: 0, z: 0, yaw: 0 }; houseDoorPoint3D(obs, 2, d); x = d.x; y = d.z; }
  strollGo(x, y, Math.hypot(x - STR.x, y - STR.y) > 45); strollDraw();
}
const strollFingers = new Map(); let strollDrag = null;
const strollOurs = ev => STR.on && (ev.target === (V3.ren && V3.ren.domElement));
addEventListener('pointerdown', ev => { if (!strollOurs(ev)) return; ev.stopPropagation(); ev.preventDefault(); strollFingers.set(ev.pointerId, [ev.clientX, ev.clientY]); strollDrag = strollFingers.size === 1 ? { x: ev.clientX, y: ev.clientY, far: 0 } : { far: 99, gap: strollGap() }; }, true);
const strollGap = () => { const [a, b] = [...strollFingers.values()]; return b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0; };
addEventListener('pointermove', ev => {
  if (!STR.on) return; if (!strollFingers.has(ev.pointerId)) { if (strollOurs(ev)) ev.stopPropagation(); return; } ev.stopPropagation(); const was = strollFingers.get(ev.pointerId); strollFingers.set(ev.pointerId, [ev.clientX, ev.clientY]);
  if (strollFingers.size > 1) { const g = strollGap(); if (strollDrag && strollDrag.gap) STR.d = Math.max(STR_NEAR, Math.min(STR_FAR, STR.d * strollDrag.gap / Math.max(20, g))); strollDrag = { far: 99, gap: g }; return; }
  if (!strollDrag) return; strollDrag.far = Math.max(strollDrag.far, Math.hypot(ev.clientX - strollDrag.x, ev.clientY - strollDrag.y)); if (strollDrag.far > 7) { STR.yaw -= (ev.clientX - was[0]) * 0.006; STR.el = Math.max(STR_LOW, Math.min(STR_HIGH, STR.el + (ev.clientY - was[1]) * 0.004)); }
}, true);
const strollUp = ev => { if (!strollFingers.has(ev.pointerId)) return; strollFingers.delete(ev.pointerId); if (!STR.on) return; ev.stopPropagation(); if (strollDrag && strollDrag.far <= 7 && ev.type === 'pointerup') strollTap(ev); if (!strollFingers.size) strollDrag = null; };
addEventListener('pointerup', strollUp, true); addEventListener('pointercancel', strollUp, true);
addEventListener('wheel', ev => { if (!strollOurs(ev)) return; ev.preventDefault(); ev.stopPropagation(); STR.d = Math.max(STR_NEAR, Math.min(STR_FAR, STR.d * Math.exp(Math.max(-60, Math.min(60, ev.deltaY)) * 0.004))); }, { capture: true, passive: false });
const STR_KEY = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 'run', ShiftRight: 'run' };
addEventListener('keydown', ev => {
  if (!STR.on || ev.metaKey || ev.ctrlKey || ev.altKey) return; const k = STR_KEY[ev.code]; ev.stopPropagation(); if (k) { STR.keys.add(k); ev.preventDefault(); return; } if (ev.repeat) return;
  if (ev.code === 'Escape') { if (STR.busy) return; if (STR.with != null) strollLeave(); else strollClose(); return; }
  if ((ev.code === 'KeyE' || ev.code === 'KeyT') && STR.with == null && STR.near != null) { ev.preventDefault(); strollSeek(STR.near); return; }
  if (/^Digit[1-4]$/.test(ev.code) && STR.with != null) { const b = $('stroll').querySelectorAll('.st-act')[+ev.code.slice(5) - 1]; if (b && !b.disabled) b.click(); }
}, true);
addEventListener('keyup', ev => { const k = STR_KEY[ev.code]; if (k) STR.keys.delete(k); }, true);
addEventListener('blur', () => STR.keys.clear());
document.addEventListener('click', ev => {
  const q = s => ev.target.closest && ev.target.closest(s); if (q('[data-stroll]')) { strollOpen(); return; } if (!STR.on) return; let b;
  if (q('[data-st-home]')) { if (!STR.busy) strollClose(); } else if (q('[data-st-leave]')) { if (!STR.busy) strollLeave(); }
  else if ((b = q('[data-st-near]'))) strollSeek(+b.dataset.stNear); else if ((b = q('[data-st-go]'))) { strollSeek(+b.dataset.stGo); strollDraw(); }
  else if ((b = q('[data-st]'))) strollDo(b.dataset.st); else if ((b = q('[data-st-say]'))) strollDo('reply', b.dataset.stSay);
  else if ((b = q('[data-st-big]'))) { const [cmd, to] = b.dataset.stBig.split(':'), x = strollExtra(STR.with).find(y => y.cmd === cmd), a = strollMe(); if (!x) return; STR.sent = `${S.tick}:${cmd}:${x.to}`; heroOrder(cmd, { by: a.id, ...(to && { to: +to }) }, x.label.toLowerCase()).then(ok => { STR.note = ok ? 'Сказано. Утром узнаете ответ.' : 'Это сейчас не сделать.'; strollDraw(); }); }
});
window.__labStroll = {
  // tools/stroll-ui-check.mjs: does he get there? The same steps as in the walk, without the frames
  trip(x, y) { const from = { x: STR.x, y: STR.y }, t = performance.now(); strollGo(x, y); STR.route = strollRoute(x, y); STR.route.tx = x; STR.route.ty = y; const ms = performance.now() - t; let n = 0, wet = false; while (STR.tx != null && n++ < 4000) { strollStep(0.05); if (strollShut(STR.x, STR.y, 1.2)) wet = true; } const left = Math.hypot(STR.x - x, STR.y - y); STR.x = from.x; STR.y = from.y; STR.tx = null; return { left, sec: n * 0.05, ms, wet, d: Math.hypot(from.x - x, from.y - y) }; },
  door(gid, hid) { const o = V3.houseById.get(`${gid}:${hid}`), d = { x: 0, z: 0, yaw: 0 }; if (!o) return null; houseDoorPoint3D(o, 2, d); return strollShut(d.x, d.z, 1.5) ? null : { x: d.x, y: d.z }; },
  open: strollOpen, close: strollClose, meet: strollSeek, put: (x, y) => { STR.x = x; STR.y = y; }, go: strollGo, state: () => ({ on: STR.on, min: STR.min, x: STR.x, y: STR.y, with: STR.with, near: STR.near, busy: STR.busy, going: STR.tx != null || STR.aim != null, said: STR.said && STR.said.topic, note: STR.note, moves: STR.moves, calls: STR.calls, says: [...STR.says].map(([id, q]) => [id, q.text]) }) };
