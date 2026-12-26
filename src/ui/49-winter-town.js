/* ---------- «Одна зима»: the village itself is the board (docs/ONE_WINTER.md) ---------- */
// Only the show: the rules are 58-winter's, the panels are 49-winter's. Here the 3D village stands under the table:
// - everyone waits at his own door, with a portrait over his head; by night they are indoors and the windows glow;
// - the chief walks to the one he means to win over, you walk to yours, and both can be seen on the way;
// - at the gathering all come to the fire, and a person who changes his mind crosses to the other side of it.
// Nothing of the world is moved: the hour, the snow, the fires and the clock's switches are lent to one frame and given
// back, the people's places are the view's own (D). Without 3D (a phone, a flat map, no WebGL) the old three columns stay.
const WTN = { at: 0, cost: 0, clock: 0, fig: new Map(), tok: new Map(), off: new Map(), cam: null, to: null, fit: '', seed: -1, on: false, live: false, goals: new Map() };
const WTN_PACE = 15, WTN_TILT = { x: 0.03, y: 0.7, z: 0.71 };
const WTN_HOUR = { day: 11.5, night: 22, event: 9.5 };
const winTownOn = () => WIN.on && !WIN.flat && WIN.stage !== 'fail' && !!(S && V3.on && V3.ready && !V3.ctxLost) && innerWidth > 820;
function winTownReset() { if (WTN.extra && V3.actors) for (const id of WTN.extra.keys()) V3.actors.delete(id); WTN.extra = null; WTN.fig.clear(); WTN.tok.clear(); WTN.off.clear(); WTN.goals = new Map(); WTN.cam = WTN.to = null; WTN.fit = ''; WTN.seed = -1; WTN.clock = 0; WTN.spot = null; WTN.up = 0; townGrow(); D = new Map(); dailyRoutes = new Map(); }

/* --- where everyone is --- */
const winGroup = () => { const id = !S ? 0 : SEA.on ? SEA.g : WOO.on && WOT.g ? WOT.g : STG.on ? STG.g : WIN.stage === 'plan' ? WIN.can && WIN.can.g : S.hero && S.hero.winter ? S.hero.winter.g : WIN.where && WIN.where.g; return id && S._g.get(id); };
// the camera of the campaign is lent too, and goes back where the player had left it
function winTownCam(on) {
  if (!V3.cam || !V3.ctl) return;
  if (on) { if (!WTN.eye) WTN.eye = { p: V3.cam.position.clone(), t: V3.ctl.target.clone(), fly: V3.fly, framed: HW.iso ? '' : HW.framed, seed: S && S.seed }; }
  else if (WTN.eye) { if (S && WTN.eye.seed === S.seed) { V3.cam.position.copy(WTN.eye.p); V3.ctl.target.copy(WTN.eye.t); V3.cam.lookAt(WTN.eye.t); V3.fly = WTN.eye.fly; HW.framed = WTN.eye.framed; HW.iso = 0; } WTN.eye = null; }
}
// the fire of the gathering: the nearest open ground to the middle of the village, clear of houses, the well and water
function winFire(g) {
  if (WTN.spot && WTN.spot.g === g.id && WTN.spot.seed === S.seed) return WTN.spot;
  const hard = [...g.houses.filter(h => !h.ruined).map(h => [h.x, h.y, 25]), ...(g.builds || []).map(b => [b.x, b.y, 20])];
  let best = null, bw = 1e9;
  for (let r = 0; r <= 60; r += 4) for (let i = 0; i < (r ? 16 : 1); i++) {
    const a = i * Math.PI / 8, x = g.home.x + Math.cos(a) * r, y = g.home.y + Math.sin(a) * r, h = gh(x, y);
    let w = r; for (const [hx, hy, d] of hard) w += Math.max(0, d - Math.hypot(hx - x, hy - y)) * 6;
    for (let k = 0; k < 8; k++) { const q = gh(x + Math.cos(k * 0.785) * 17, y + Math.sin(k * 0.785) * 13); w += q < WATER_Y + 1 ? 80 : Math.max(0, Math.abs(q - h) - 1.5) * 4; }
    if (w < bw) { bw = w; best = { x, y }; }
  }
  return WTN.spot = { ...best, g: g.id, seed: S.seed };
}
// the doorstep of a person's house; a guest stops a step further from the door than the host
function winDoor(id, guest = 0) {
  const a = S._a.get(id), g = winGroup(); if (!a || !g || !g.home) return null;
  const obs = a.house && V3.houseById && V3.houseById.get(`${g.id}:${a.house}`);
  if (!obs) return { x: g.home.x + (id % 7) - 3, y: g.home.y - 8 + (id % 5) };
  const d = { x: 0, z: 0, yaw: 0 }, mates = g.members.filter(x => S._a.get(x)?.house === a.house).sort((p, q) => p - q);
  houseDoorPoint3D(obs, guest ? 2 : 2 + (mates.indexOf(id) % 5) - (Math.min(5, mates.length) >> 1), d);
  // salt 0…4 stands them side by side along the wall
  const far = guest ? 4.2 : 0;
  return { x: d.x + Math.sin(d.yaw) * far + Math.cos(d.yaw) * (guest - 1) * 2.6, y: d.z + Math.cos(d.yaw) * far - Math.sin(d.yaw) * (guest - 1) * 2.6 };
}
// round the fire: the chief on the left, you on the right, those who have not decided between you
function winRing(v, sideOf) {
  const out = new Map(), f = winFire(winGroup()), put = (list, from, to) => list.forEach((p, i) => { const a = (from + (to - from) * (i + 0.5) / list.length) * Math.PI / 180, r = i % 2 && list.length > 4 ? 19 : 14.5; out.set(p.id, { x: f.x + Math.cos(a) * r * 1.25, y: f.y + Math.sin(a) * r * 0.86, look: f }); });
  put(v.people.filter(p => sideOf(p) < 0), 232, 128); put(v.people.filter(p => sideOf(p) === 0), 242, 298); put(v.people.filter(p => sideOf(p) > 0), -52, 52);
  out.set(v.L, { x: f.x - 7, y: f.y + 1, look: f }); out.set(v.me, { x: f.x + 7, y: f.y + 1, look: f });
  return out;
}
// the whole circle at once: the frame does not move when a person crosses to the other side
const winRound = g => { const f = winFire(g); return new Map(Array.from({ length: 12 }, (_, i) => [i, { x: f.x + Math.cos(i * Math.PI / 6) * 21, y: f.y + Math.sin(i * Math.PI / 6) * 14 }])); };
function winTownGoals(v) {
  const out = winTownPlaces(v), g = winGroup(); if (!g || !g.home || !v || !v.people) return out;
  // in a big village not everyone has a voice: the rest are at their doors, and at the gathering they stand behind the others
  const rest = g.members.filter(id => !out.has(id) && S._a.get(id)?.age >= 16), f = winStageKey(v) === 'ring' && winFire(g), night = v.ph === 'night' || v.ph === 'over';
  rest.forEach((id, i) => { const a = (200 + 140 * (i + 0.5) / rest.length) * Math.PI / 180, d = f ? { x: f.x + Math.cos(a) * 29, y: f.y + Math.sin(a) * 21, look: f } : winDoor(id); if (d) out.set(id, { ...d, in: night && !f }); });
  return out;
}
function winTownPlaces(v) {
  const g = winGroup(), out = new Map(); if (!g || !g.home) return out;
  if (!v || !v.people) { for (const id of g.members) if (S._a.get(id)?.age >= 16) out.set(id, winDoor(id)); return out; }
  const r = WIN.res, votes = WIN.stage === 'vote' || WIN.stage === 'end' ? v.votes || [] : null;
  if (votes && votes.length) { const said = new Map(votes.slice(0, WIN.stage === 'end' ? votes.length : WIN.vote).map(x => [x.id, x.yes ? 1 : -1])); return winRing(v, p => said.get(p.id) || 0); }
  if (v.ph === 'gather' || v.ph === 'vote' || (r && r.op === 'face')) return winRing(v, p => p.side);
  const night = v.ph === 'night' || v.ph === 'over', home = id => { const d = winDoor(id); return d && { ...d, in: night && !(r && r.was === 'day') }; };
  for (const p of v.people) out.set(p.id, home(p.id));
  out.set(v.L, home(v.L)); out.set(v.me, home(v.me));
  if (v.chief.some(c => c.k === 'away')) out.set(v.L, { ...home(v.L), gone: 1 });
  if (v.ph === 'event' && v.event) { const e = v.event; if (e.k === 'offer') out.set(v.me, winDoor(v.L, 1)); else if (e.k !== 'ice') out.set(e.face, winDoor(v.me, 1)); return out; }
  const yard = (host, who) => who.forEach((id, i) => { const d = winDoor(host), a = i * 2.4; if (d) out.set(id, { x: d.x + Math.cos(a) * (3 + i), y: d.y + 5 + Math.sin(a) * (2 + i * 0.6), look: d }); });
  if (!r) { if (night && v.chief.some(c => c.k === 'guard')) v.people.filter(p => p.tie === 'дружинник вождя').forEach((p, i) => out.set(p.id, winDoor(v.L, i + 1))); return out; }
  if (r.was === 'day') { // the chief goes himself to the first, his man to the next; he who came too late turns back half way
    const men = [v.L, ...v.people.filter(p => p.tie === 'дружинник вождя').map(p => p.id)];
    v.chief.filter(c => c.to).forEach((c, i) => { const who = men[i] === c.to ? 0 : men[i], a = who && winDoor(who), b = winDoor(c.to, 2); if (a && b) out.set(who, c.beat ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, look: b } : b); });
    if (v.chief.some(c => c.k === 'feast' && !c.beat)) yard(v.L, v.people.filter(p => p.side <= 0 && !p.lock).map(p => p.id));
  }
  if (r.op === 'feast' && r.was === 'day') yard(v.me, v.people.filter(p => p.side >= 0).map(p => p.id));
  else if (r.to && r.was !== 'event') { const b = winDoor(r.to, 1); if (b) { out.set(v.me, b); if (r.was === 'night' && r.op !== 'trail') out.set(r.to, winDoor(r.to)); } }
  else if (r.op === 'watch') { const b = winDoor(v.L, 1); if (b) out.set(v.me, { x: b.x + 7, y: b.y + 5, look: b }); }
  return out;
}
// those the winter is about, and each at his own door
const winCast = v => v && v.people ? [v.L, v.me, ...v.people.map(p => p.id)] : winGroup().members.filter(id => S._a.get(id)?.age >= 16);
const winHome = v => new Map(winCast(v).map(id => [id, winDoor(id)]));
function winHour(v) {
  const sunset = SIM.daylightHours(S.tick).sunset;
  if (WIN.stage === 'who' || WIN.stage === 'plan') return WTN_HOUR.day; if (WIN.stage === 'story') return sunset - 0.05;
  if (WIN.stage === 'week') return 8.9; if (!v || !v.ph) return WTN_HOUR.day;
  if (['gather', 'vote', 'end'].includes(v.ph) || WIN.stage === 'vote' || WIN.stage === 'end') return sunset - 0.05;
  if (v.ph === 'event') return ['ice'].includes(v.event.k) ? WTN_HOUR.event : v.event.k === 'offer' ? sunset - 0.2 : 21;
  return (v.ph === 'night' && !(WIN.res && WIN.res.was === 'day')) || v.ph === 'over' ? WTN_HOUR.night : WIN.res && WIN.res.was === 'day' ? sunset - 0.6 : WTN_HOUR.day;
}

/* --- the camera: everybody in the free part of the screen, whatever the village --- */
// c: what is looked at, from how far; for the scenes of the campaign (49-stage) also from which side and how low
const winEye = (c, cam) => {
  const y = Math.max(0, gh(c.x, c.z)), t = c.low || WTN_TILT, s = Math.sin(c.yaw || 0), k = Math.cos(c.yaw || 0), x = c.x + c.d * (t.x * k + t.z * s), z = c.z + c.d * (t.z * k - t.x * s);
  cam.position.set(x, Math.max(y + c.d * t.y, gh(x, z) + (c.low ? 5 : 14)), z); const up = c.lift ?? (c.low ? 3 : 0); cam.lookAt(c.x, y + up, c.z); return y + up;
};
function winFree(el = winRoot()) { // the part of the screen that no panel covers
  const box = s => el.querySelector(s)?.getBoundingClientRect(), side = box('.wn-side'), top = box('.wn-top'), head = box('.wn-head'), low = box('.wn-say');
  return { l: 10, r: (side ? side.left : innerWidth) - 10, t: (top && top.height ? top.bottom : head ? head.bottom : 0) + 8, b: (low ? low.top : innerHeight) - 10 };
}
function winFit(goals, R, houses, o = {}) {
  const pts = [...goals.values()].filter(Boolean).map(p => new THREE.Vector3(p.x, Math.max(0, gh(p.x, p.y)) + 5, p.y)), heads = pts.length;
  if (o.low) for (const p of [...goals.values()].filter(Boolean)) pts.push(new THREE.Vector3(p.x, Math.max(0, gh(p.x, p.y)), p.y)); // close by they are seen from head to foot
  for (const h of houses || []) pts.push(new THREE.Vector3(h.x, Math.max(0, gh(h.x, h.y)) + 3, h.y)); if (!pts.length) return null;
  const cam = WTN.probe || (WTN.probe = V3.cam.clone()), v = new THREE.Vector3(), c = { x: 0, z: 0, d: 0, yaw: o.yaw || 0, low: o.low }, tilt = (o.low || WTN_TILT).y, sn = Math.sin(c.yaw), cs = Math.cos(c.yaw);
  cam.fov = V3.cam.fov; cam.aspect = V3.cam.aspect; cam.updateProjectionMatrix();
  for (const p of pts) { c.x += p.x / pts.length; c.z += p.z / pts.length; }
  const px = o.px || 48, up = o.up || 104, low = 14; // room for a portrait over every head
  for (c.d = o.near || 62; c.d < 330; c.d *= 1.07) {
    let b;
    for (let i = 0; i < (o.low ? 9 : 4); i++) {
      winEye(c, cam); cam.updateMatrixWorld(); b = [1e9, -1e9, 1e9, -1e9];
      pts.forEach((p, i) => { v.copy(p).project(cam); const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight, head = i < heads; b = [Math.min(b[0], x - px), Math.max(b[1], x + px), Math.min(b[2], y - (head ? up : 30)), Math.max(b[3], y + (head ? low : 46))]; });
      const unit = 2 * c.d * Math.tan(cam.fov * Math.PI / 360) / innerHeight;
      const mx = ((b[0] + b[1]) / 2 - (R.l + R.r) / 2) * unit, mz = ((b[2] + b[3]) / 2 - (R.t + R.b) / 2) * unit / tilt; c.x += mx * cs + mz * sn; c.z += mz * cs - mx * sn;
    }
    if (b[1] - b[0] <= R.r - R.l && b[3] - b[2] <= R.b - R.t && (!o.low || b[0] > R.l - 12 && b[1] < R.r + 12 && b[2] > R.t - 12 && b[3] < R.b + 12)) break;
  }
  return c;
}

/* --- a frame --- */
// everybody goes to his place; D is what the 3D village draws
// a check does not draw every frame (four pages on one processor); one heavy frame must not put it to sleep for long
function winIdle(now) { return now - WTN.at < Math.min(1500, Math.max(300, WTN.cost * 4)); }
function townWalk(dt) {
  for (const [id, to] of WTN.goals) {
    const a = S._a.get(id) || (WTN.extra && WTN.extra.get(id)); if (!a || !to) continue;
    let f = WTN.fig.get(id); if (!f) { WTN.fig.set(id, f = { x: to.x, y: to.y }); if (V3.actors) V3.actors.delete(id); } // he is seen there at once, he does not come running from his work
    const dx = to.x - f.x, dy = to.y - f.y, d = Math.hypot(dx, dy), step = Math.min(d, (to.pace || Math.max(WTN_PACE, d * 0.8)) * dt); f.walk = d > 0.6;
    if (reduce || window.__winterFast) { f.x = to.x; f.y = to.y; f.walk = false; const act = V3.actors && V3.actors.get(id); if (act && d > 0.5) { act.x = f.x; act.z = f.y; } } else if (d > 0.01) { f.x += dx / d * step; f.y += dy / d * step; }
    f.in = !!to.in && !f.walk || !!to.gone;
    D.set(id, { x: f.x, y: f.y, stop: { x: f.x, y: f.y, pose: f.in ? 'inside' : !f.walk && to.pose || 'stand', doing: f.in ? 'sleep' : 'walk', arm: to.arm, load: to.load, up: to.up } });
    const act = V3.actors && V3.actors.get(id); if (act && !f.walk && to.look) act.yaw = lerpAngle3D(act.yaw, Math.atan2(to.look.x - act.x, to.look.y - act.z), 1 - Math.exp(-dt * 5));
  }
  for (const id of [...D.keys()]) if (!WTN.goals.has(id)) { D.delete(id); WTN.fig.delete(id); }
}
// one frame of the village at an hour of its own: the hour, the sky, the fire and the clock's switches are lent and given back
function townLend(now, { g, h, light, sky, fire, glow, who }) {
  const all = S.agents, keep = [S.minute, S.weather, S.rites, S.wars, dayWatch, dailyNight, effectiveMode, playing, sel, follow, F], near = V3.cam.near, heat = g && g.heat, rings = V3.riteRings, scene = DAY_SCENE.render3D;
  try {
    if (WTN.extra) S.agents = all.concat([...WTN.extra.values()]); // figures without a name (49-stage-war) are drawn, never lived
    S.wars = []; // the great standard of a march is a sign for the map, not for a street
    if (g) g.heat = Math.max(g.heat || 0, 0.5); // somebody is at home: a rushlight burns in the window even where the wood has run out
    if (fire) S.rites = [{ kind: fire.kind || 'feast', x: fire.x, y: fire.y, t: S.tick, until: S.tick + 1 }];
    V3.riteRings = null; if (rings) rings.visible = false;
    DAY_SCENE.render3D = (W0, t) => { dayWatch = false; scene(W0, t); dayWatch = true; }; // the marks of the campaign's live day stay away
    if (S.hero) { HW.framed = `${S.seed}:${S.hero.id}`; HW.iso = 0; }
    sel = null; follow = false; F = []; dayWatch = true; effectiveMode = 'scene'; playing = true; V3.fly = null;
    S.minute = h * 60; if (sky) S.weather = { ...S.weather, kind: sky };
    dailyNight = Math.max(0, Math.min(1, Math.max(light.sunrise - h, h - light.sunset) + 0.5));
    const y = winEye(WTN.cam, V3.cam); V3.ctl.target.set(WTN.cam.x, y, WTN.cam.z);
    winGlow(g, dailyNight, now, fire || glow);
    if (WTN.cam.low && !(SEA.on && SEA.pose)) { // a banner or a pole before the eye hides nobody: what is nearer than the people is cut away, the ground at the foot of the screen stays
      const p = V3.cam.position, v = V3.cam.getWorldDirection(new THREE.Vector3()), half = V3.cam.fov * Math.PI / 360, down = Math.asin(-v.y) + half, foot = (p.y - y) / Math.sin(Math.max(0.2, down)) * Math.cos(half);
      const near1 = Math.min(...(who || []).map(q => (q.x - p.x) * v.x + (y - p.y) * v.y + (q.y - p.z) * v.z)) - 7; V3.cam.near = Math.max(near, WTN.cam.d * 0.42, Math.min(near1, foot * 0.92)); V3.cam.updateProjectionMatrix(); townThin(who || []);
    }
    render3D(now);
  } finally { S.agents = all; [S.minute, S.weather, S.rites, S.wars, dayWatch, dailyNight, effectiveMode, playing, sel, follow, F] = keep; if (V3.cam.near !== near) { V3.cam.near = near; V3.cam.updateProjectionMatrix(); } if (g) g.heat = heat; V3.riteRings = rings; DAY_SCENE.render3D = scene; for (const m of WTN.glow || []) m.visible = false; }
}
// a scene is set: { goals, start, h, … } — another place is a cut: nobody walks across the village to it
function townCut(s) { winTownReset(); WTN.seed = S.seed; WTN.goals = s.goals; WTN.extra = s.extra || null; WTN.clock = s.h; if (V3.actors) for (const id of s.goals.keys()) V3.actors.delete(id); for (const [id, p] of s.start || []) if (s.goals.has(id)) WTN.fig.set(id, { ...p }); }
// nobody stands in a fire: the village's own pit is by the banner (60-view3d)
function townClear(g, x, y) {
  for (const p of [{ x: g.home.x - 4.2, y: g.home.y + 3.6 }, ...(V3.bonfires || []).map(b => ({ x: b[0], y: b[2] }))]) { const d = Math.hypot(x - p.x, y - p.y); if (d < 3.4) { const k = d < 0.1 ? 0 : 3.4 / d; return k ? [p.x + (x - p.x) * k, p.y + (y - p.y) * k] : [x + 3.4, y]; } }
  return [x, y];
}
// does anything solid (a tree, a roof, a banner) stand between this place and an eye that looks at it from there?
function townHidden(x, z, yaw, low, h = 3) {
  const now = performance.now(); if (!WTN.solid || now - WTN.solidAt > 400) {
    const people = new Set([V3.bodies, V3.heads, V3.legs, V3.arms, V3.hats, V3.cloaks, V3.wGear, V3.axe]); WTN.solid = []; WTN.solidAt = now;
    V3.scene.traverseVisible(m => { if (!m.isMesh || people.has(m) || m.name.startsWith('people-') || m.isInstancedMesh && !m.count || m.material.transparent || m.material.isShaderMaterial || !m.geometry.attributes.position || m.geometry.attributes.position.count > 15000) return; if (m.isInstancedMesh) m.boundingSphere = null; WTN.solid.push(m); });
  }
  const r = WTN.ray || (WTN.ray = new THREE.Raycaster()); r.far = 72; r.ray.origin.set(x, Math.max(0, gh(x, z)) + h, z); r.ray.direction.set(Math.sin(yaw) * low.z, low.y, Math.cos(yaw) * low.z).normalize();
  return r.intersectObjects(WTN.solid, false).length > 0;
}
// trees between the eye and the people are taken away while the scene is played, and stand there again after it
const townWoods = () => [V3.trees, V3.trunks, V3.bushes, V3.g6?.birchTrunks, V3.g6?.birchCrowns].filter(m => m && m.isInstancedMesh);
function townThin(who) {
  const p = V3.cam.position, n = who.length; if (!n) return; const c = who.reduce((q, w) => ({ x: q.x + w.x / n, y: q.y + w.y / n }), { x: 0, y: 0 }), d = Math.hypot(p.x - c.x, p.z - c.y) || 1, ux = (p.x - c.x) / d, uy = (p.z - c.y) / d;
  const front = Math.max(...who.map(w => (w.x - c.x) * ux + (w.y - c.y) * uy)) + 2.5, half = Math.max(...who.map(w => Math.abs((w.y - c.y) * ux - (w.x - c.x) * uy))) + 9;
  const stand = SEA.on && SEA.set ? [...SEA.set.goals.values()] : []; // on a wild shore nobody stands inside a bush
  for (const m of townWoods()) {
    const A = m.instanceMatrix.array; let hit = false;
    for (let i = 0; i < m.count; i++) { const k = i * 16; if (!A[k + 5] && !A[k]) continue; const x = A[k + 12] - c.x, y = A[k + 14] - c.y, a = x * ux + y * uy; if (!stand.some(q => Math.abs(q.x - A[k + 12]) < 3.6 && Math.abs(q.y - A[k + 14]) < 3.6)) if (a < front || a > d + 14 || Math.abs(y * ux - x * uy) > half) continue; (WTN.cut || (WTN.cut = [])).push([m, k, A.slice(k, k + 12)]); A.fill(0, k, k + 12); hit = true; }
    if (hit) m.instanceMatrix.needsUpdate = true;
  }
}
function townGrow() { for (const [m, k, was] of WTN.cut || []) { const A = m.instanceMatrix.array; if (!A[k] && !A[k + 5] && !A[k + 10]) { A.set(was, k); m.instanceMatrix.needsUpdate = true; } } WTN.cut = null; }
// a frame of a set scene (the campaign's questions, the five evenings): people walk to their places, the camera holds those
// the scene is about in the free part of the screen, the portraits stand over them. s.low: close by; without it: from above
function townShow(now, s, R, el, key) {
  const dt = Math.min(0.1, Math.max(0.004, (now - WTN.at) / 1000)), t0 = performance.now(), fast = reduce || window.__winterFast, ids = s.cast; WTN.at = now; WTN.up = s.low ? 4.2 : 5.4;
  { const left = ((s.h - WTN.clock) % 24 + 24) % 24; if (left > 0.02 && left < 23.9) WTN.clock += fast ? left : Math.min(left, Math.max(0.6, left * 1.9) * dt); } // the sun goes only forward
  townWalk(dt); const fit = [key, innerWidth, innerHeight, Math.round(R.t / 24), Math.round(R.b / 24), Math.round(R.r)].join();
  if (fit !== WTN.fit) {
    WTN.fit = fit; const at = new Map(s.frame ? [] : ids.map(id => [id, s.goals.get(id)])); (s.frame || s.pts || []).forEach((p, i) => at.set(`p${i}`, p));
    WTN.to = winFit(at, R, s.houses, s.low ? { yaw: s.yaw, low: s.low, near: s.near || 40, px: 96, up: 190 } : { near: 74 }) || WTN.to; if (WTN.cam && (WTN.cam.yaw !== WTN.to.yaw || !WTN.cam.low !== !WTN.to.low)) WTN.cam = null;
  }
  if (!WTN.cam) WTN.cam = { ...WTN.to, d: WTN.to.d * (s.low ? 1.5 : 1.25) };
  { const k = fast ? 1 : 1 - Math.exp(-dt * 1.7); for (const q of ['x', 'z', 'd']) WTN.cam[q] += (WTN.to[q] - WTN.cam[q]) * k; }
  townLend(now, { g: S._g.get(s.g.id || s.g), h: WTN.clock % 24, light: s.light, sky: s.sky || '', fire: s.fire, glow: s.glow, who: s.frame || ids.map(id => s.goals.get(id)).concat(s.pts || []).filter(Boolean) }); WTN.cost = performance.now() - t0;
  if (el) el.querySelector('.wn-lines').innerHTML = townFaces(el, R, dt).join('');
}
function winTownFrame(now) {
  const on = winTownOn(); if (on !== WTN.on) { WTN.on = on; winDraw(); }
  if (!on) return;
  // a check in a slow browser needs the buttons more than the frames
  if (window.__winterFast && WTN.live && winIdle(now)) return;
  const dt = Math.min(0.1, Math.max(0.004, (now - WTN.at) / 1000)), v = WIN.view; WTN.at = now;
  // the sun goes only forward: a night is lived through to the morning
  const hour = winHour(v); if (!WTN.clock) WTN.clock = hour;
  { const left = ((hour - WTN.clock) % 24 + 24) % 24; if (left > 0.02 && left < 23.9) WTN.clock += reduce || window.__winterFast ? left : Math.min(left, Math.max(0.6, left * 1.9) * dt); }
  const t0 = performance.now(), h = WTN.clock % 24, light = SIM.daylightHours(S.tick), g = winGroup();
  if (WTN.seed === S.seed && g && g.home) {
    townWalk(dt);
    const R = winFree(), key = [WIN.stage, winStageKey(v), innerWidth, innerHeight, Math.round(R.t / 24), Math.round(R.b / 24), Math.round(R.r)].join();
    if (key !== WTN.fit) { WTN.fit = key; WTN.to = (winStageKey(v) === 'ring' ? winFit(winRound(g), R) : winFit(winHome(v), R, g.houses.filter(h => !h.ruined && winCast(v).some(id => S._a.get(id)?.house === h.id)))) || WTN.to; }
  }
  const P = WINTER_PLACES[WIN.place]; if (!WTN.to) WTN.to = g && g.home ? { x: g.home.x, z: g.home.y, d: 210 } : { x: P.x, z: P.y, d: 210 }; if (!WTN.cam) WTN.cam = { ...WTN.to, d: WTN.to.d * 1.25 };
  { const k = reduce || window.__winterFast ? 1 : 1 - Math.exp(-dt * 2.2); for (const q of ['x', 'z', 'd']) WTN.cam[q] += (WTN.to[q] - WTN.cam[q]) * k; }
  const snow = S.hero && S.hero.winter && WIN.stage !== 'end' && (h > 17 || h < 10 || (v && v.kind && v.kind.key === 'snow'));
  townLend(now, { g, h, light, sky: S.hero && S.hero.winter ? (snow ? 'frost' : 'clear') : '', fire: g && g.home && WTN.seed === S.seed && winStageKey(v) === 'ring' ? winFire(g) : null });
  WTN.cost = performance.now() - t0;
  if (WTN.seed !== S.seed && V3.houseById) { WTN.seed = S.seed; WTN.goals = winTownGoals(v); }
  winTownPlace(dt); WTN.live = WTN.seed === S.seed;
}
// warm light on the snow: at every door where somebody lives, and round the fire
function winGlow(g, night, now, fire) {
  if (!WTN.glow) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), q = x.createRadialGradient(64, 64, 2, 64, 64, 64);
    q.addColorStop(0, 'rgba(255,196,110,1)'); q.addColorStop(0.35, 'rgba(255,150,60,.42)'); q.addColorStop(1, 'rgba(255,120,30,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c), geo = () => new THREE.PlaneGeometry(1, 1, 12, 12).rotateX(-Math.PI / 2);
    WTN.glow = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(geo(), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.visible = m.frustumCulled = false; V3.scene.add(m); return m; });
  }
  if (!g || !g.home || WTN.seed !== S.seed || night < 0.03) return;
  const at = []; if (fire) at.push([fire.x, fire.y, 58, 0.5]);
  const seen = new Set(); for (const id of g.members) { const a = S._a.get(id); if (!a || !a.house || seen.has(a.house)) continue; seen.add(a.house); const front = V3.kit?.flues?.get(a.house)?.front, d = front ? { x: front.x, y: front.z } : winDoor(id); if (d) at.push([d.x, d.y, 24, 0.75]); }
  at.slice(0, WTN.glow.length).forEach(([x, z, size, k], i) => { const m = WTN.glow[i], fl = reduce ? 1 : 0.93 + 0.07 * Math.sin(now * 0.006 + i * 2.1); m.visible = true; m.position.set(x, 0, z); m.scale.set(size, 1, size);
    const key = `${x},${z},${size}`; if (m.userData.key !== key) { m.userData.key = key; const p = m.geometry.attributes.position; for (let k = 0; k < p.count; k++) p.setY(k, Math.max(-0.5, gh(x + p.getX(k) * size, z + p.getZ(k) * size)) + 0.45); p.needsUpdate = true; } // it lies on the ground, not on the roofs
    m.material.opacity = Math.min(1, night * 1.3) * k * fl; });
}
const winStageKey = v => v && (['gather', 'vote', 'end'].includes(v.ph) || (WIN.res && WIN.res.op === 'face')) ? 'ring' : 'yard';

/* --- portraits over the heads, and the lines between people --- */
function winTownHtml(v, hits) {
  const said = WIN.stage === 'vote' ? new Map(v.votes.slice(0, WIN.vote).map(x => [x.id, x.yes ? 1 : -1])) : null, now = said && v.votes[WIN.vote - 1];
  const live = !said && !WIN.res && (v.ph === 'day' || v.ph === 'night'), tag = live ? 'button' : 'div';
  const chief = `<${tag}${live ? ` type="button" data-wn="pick:${v.L}"` : ''} class="wn-tok wn-boss${live && WIN.sel === v.L ? ' on' : ''}" data-tok="${v.L}"><span class="wn-por">${winPort(v.L, 'f')}</span><strong>${esc(v.Lname)}</strong><small>вождь</small></${tag}>`, me = `<div class="wn-tok wn-me" data-tok="${v.me}"><span class="wn-por">${winPort(v.me, 'f')}</span><strong>Вы</strong></div>`;
  return `<div class="wn-town"><svg class="wn-lines" aria-hidden="true"></svg>${v.people.map(p => said ? `<div class="wn-tok wn-face ${WIN_SIDE(said.get(p.id) || 0)}${now && now.id === p.id ? ' on' : ''}" data-tok="${p.id}"><span class="wn-por">${winPort(p.id, 'f')}</span><strong>${esc(p.name)}</strong></div>` : winFace(v, p, { hits, tok: 1 })).join('')}${chief}${me}</div>`;
}
// how the village leans, in one line: a mark for every voter, and how many are needed
function winScore(v) {
  const n = f => v.people.filter(f).length, no = n(p => p.side < 0), yes = v.for;
  return `<div class="wn-score" role="img" aria-label="За вождя ${no}, за вас ${yes}, нужно ${v.need}"><b class="no">За вождя ${no}</b><span>${v.people.slice().sort((p, q) => p.side - q.side || p.id - q.id).map(p => `<i class="${WIN_SIDE(p.side)} s${Math.abs(p.side)}"></i>`).join('')}</span><b class="yes">За вас ${yes} <em>из ${v.need} нужных</em></b></div>`;
}
const winAt = (id, up = WTN.up || 5.4) => { const f = WTN.fig.get(id); if (!f) return null; const act = V3.actors && V3.actors.get(id), x = act && !f.in ? act.x : f.x, z = act && !f.in ? act.z : f.y; const to = WTN.goals.get(id); return winPx(x, (to && to.up !== undefined ? to.up : Math.max(-0.5, gh(x, z))) + (to && to.head || up), z); };
const winPx = (x, y, z) => { const v = (WTN.v || (WTN.v = new THREE.Vector3())).set(x, y, z).project(V3.cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; };
function winPath(a, b) { // a trail on the snow from one place to another
  const out = []; for (let i = 0; i <= 14; i++) { const k = i / 14, x = a.x + (b.x - a.x) * k + Math.sin(k * Math.PI) * (b.y - a.y) * 0.12, z = a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * (b.x - a.x) * 0.12, p = winPx(x, Math.max(-0.5, gh(x, z)) + 0.8, z); out.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`); }
  return out.join(' ');
}
// the portraits find their places over the heads; gives back the stems from a portrait to its person
function townFaces(el, R, dt) {
  const L = [];
  for (const n of el.querySelectorAll('[data-tok]')) { const id = +n.dataset.tok, a = winAt(id), w = n.offsetWidth, h = n.offsetHeight, goal = WTN.goals.get(id), gone = !a || goal?.gone || goal?.away && (WTN.fig.get(id)?.in || a.x < R.l || a.x > R.r || a.y > R.b), o = WTN.off.get(id); n.style.visibility = gone ? 'hidden' : ''; if (!gone) L.push({ id, n, a, w, h, o, x: 0, y: 0 }); }
  L.sort((p, q) => p.id - q.id);
  const at = p => [p.a.x, p.a.y - p.h / 2 - 12], far = p => Math.hypot(p.x - at(p)[0], p.y - at(p)[1]), sum = () => L.reduce((n, p) => n + far(p), 0);
  const put = (p, x, y) => { p.x = Math.max(R.l + p.w / 2, Math.min(R.r - p.w / 2, x)); p.y = Math.max(R.t + p.h / 2, Math.min(R.b - p.h / 2, y)); };
  const free = (p, gap = 4) => L.every(q => q === p || (p.w + q.w) / 2 + gap <= Math.abs(p.x - q.x) || (p.h + q.h) / 2 + gap <= Math.abs(p.y - q.y)), clean = () => L.every(p => free(p));
  // portraits push each other apart and stay inside the free part of the screen
  const push = () => {
    for (let k = 0; k < 300; k++) { // a column that has run out of height spreads sideways: from the 40th turn the push goes both ways
      let hit = false;
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
        const p = L[i], q = L[j], ox = (p.w + q.w) / 2 + 5 - Math.abs(p.x - q.x), oy = (p.h + q.h) / 2 + 5 - Math.abs(p.y - q.y); if (ox <= 0 || oy <= 0) continue;
        hit = true; if (k > 40 && k % 3 === 0 ? ox >= oy : ox < oy) { const s = (p.x < q.x || (p.x === q.x && p.id < q.id) ? -1 : 1) * ox * 0.52; p.x += s; q.x -= s; } else { const s = (p.y < q.y || (p.y === q.y && p.id < q.id) ? -1 : 1) * oy * 0.52; p.y += s; q.y -= s; }
      }
      for (const p of L) put(p, p.x, p.y);
      if (!hit) break;
    }
    // still no room in the crowd: one after another takes the nearest free place
    if (!clean()) for (const p of L) if (!free(p)) { const [x, y] = at(p), was = [p.x, p.y]; let ok = false; for (let r = 0; r < 900 && !ok; r += 16) for (let k = 0; k < 16 && !ok; k++) { put(p, x + Math.cos(k * 0.3927) * r, y + Math.sin(k * 0.3927) * r); ok = free(p, 5); } if (!ok) [p.x, p.y] = was; }
  };
  // as they stand now; each goes back towards his own person as far as nobody is in his way, so nobody trembles
  for (const p of L) { const [x, y] = at(p); put(p, x + (p.o ? p.o.x : 0), y + (p.o ? p.o.y : 0)); }
  // pushed apart they may have got each other's places: two change over when both together come nearer to their people; then each goes home as far as he can
  const settle = () => {
    for (let k = 0, more = true; k < 6 && more; k++) {
      more = false;
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const p = L[i], q = L[j], n = far(p) + far(q); if (n < 24) continue; const P = [p.x, p.y], Q = [q.x, q.y]; put(p, ...Q); put(q, ...P); if (far(p) + far(q) < n - 6 && free(p) && free(q)) more = true; else { [p.x, p.y] = P; [q.x, q.y] = Q; } }
      for (const p of L) if (far(p) > 0.5) { const [x, y] = at(p), dx = p.x - x, dy = p.y - y, was = [p.x, p.y]; let ok = false; for (const k of [0, 0.3, 0.6, 0.85, 0.96]) { put(p, x + dx * k, y + dy * k); if (ok = free(p, 5)) break; } if (!ok) [p.x, p.y] = was; else if (Math.hypot(p.x - was[0], p.y - was[1]) > 6) more = true; }
    }
  };
  if (!clean()) push();
  settle();
  // people have walked away from under their portraits, or there is a crowd: everyone takes his place anew, tried in two ways (all push at once;
  // one after another, the hardest pressed first, takes the nearest free place), and the closest places win
  { const ok = clean(), n = sum(); if (!ok || n > L.length * 12) {
    const keep = () => ({ ok: clean(), n: sum(), at: L.map(p => [p.x, p.y]) }), was = keep(), tries = [];
    for (const p of L) put(p, ...at(p)); push(); settle(); tries.push(keep());
    { const mid = L.reduce((c, p) => [c[0] + p.a.x / L.length, c[1] + p.a.y / L.length], [0, 0]), done = []; for (const p of [...L].sort((p, q) => Math.hypot(p.a.x - mid[0], p.a.y - mid[1]) - Math.hypot(q.a.x - mid[0], q.a.y - mid[1]) || p.id - q.id)) { let best = null, bf = 1e9; const [x, y] = at(p); for (let r = 0; r < 700 && r < bf + 14; r += 14) for (let k = 0; k < (r ? 20 : 1); k++) { put(p, x + Math.cos(k * 0.31416) * r, y + Math.sin(k * 0.31416) * r); const f = far(p); if (f < bf && done.every(q => (p.w + q.w) / 2 + 5 <= Math.abs(p.x - q.x) || (p.h + q.h) / 2 + 5 <= Math.abs(p.y - q.y))) { bf = f; best = [p.x, p.y]; } } if (best) [p.x, p.y] = best; done.push(p); } settle(); tries.push(keep()); }
    const b = tries.sort((p, q) => q.ok - p.ok || p.n - q.n)[0], to = was.ok && (!b.ok || b.n > was.n * 0.94) ? was : b; L.forEach((p, i) => { [p.x, p.y] = to.at[i]; });
  } }
  WTN.off.clear(); for (const p of L) WTN.off.set(p.id, { x: p.x - p.a.x, y: p.y - (p.a.y - p.h / 2 - 12) }); // the next frame begins from here, so nobody jumps from side to side
  const ease = !dt || reduce || window.__winterFast ? 1 : 1 - Math.exp(-dt * 9), stem = [];
  for (const p of L) {
    const was = WTN.tok.get(p.id), o = was ? { x: was.x + (p.x - was.x) * ease, y: was.y + (p.y - was.y) * ease } : { x: p.x, y: p.y }; WTN.tok.set(p.id, o);
    p.n.style.transform = `translate(${(o.x - p.w / 2).toFixed(1)}px,${(o.y - p.h / 2).toFixed(1)}px)`;
    const foot = o.y + p.h / 2; if (Math.hypot(p.a.x - o.x, p.a.y - foot) > 16) stem.push(`<line x1="${o.x.toFixed(1)}" y1="${(p.a.y > foot ? foot - 2 : o.y).toFixed(1)}" x2="${p.a.x.toFixed(1)}" y2="${p.a.y.toFixed(1)}"/><circle cx="${p.a.x.toFixed(1)}" cy="${p.a.y.toFixed(1)}" r="2.6"/>`);
  }
  return stem;
}
window.__labFaces = () => [...WTN.off.values()].map(o => Math.round(Math.hypot(o.x, o.y))); // how far each portrait stands from its person
function winTownPlace(dt = 0) {
  const el = winRoot().querySelector('.wn-town'); if (!el || WTN.seed !== S.seed) return;
  const stem = townFaces(el, winFree(), dt);
  const v = WIN.view, svg = el.querySelector('.wn-lines'), way = [];
  if (v && v.people && WIN.stage === 'play') {
    if (v.ph === 'day' && !WIN.res) for (const c of v.chief) if (c.to) { const a = winDoor(v.L), b = winDoor(c.to, 1); if (a && b) way.push(`<polyline class="wn-way" points="${winPath(a, b)}"/>`); }
    const p = !WIN.res && WIN.sel && v.people.find(x => x.id === WIN.sel); if (p) for (const q of p.nearIds) { const a = WTN.tok.get(p.id), b = WTN.tok.get(q); if (a && b) way.push(`<line class="wn-tie" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`); }
  }
  svg.innerHTML = way.join('') + stem.join('');
}

/* --- a few sounds, when the village sound is on (65-village-sound) --- */
function winSound(k) {
  if (typeof VS === 'undefined' || !VS.on || !VS.ctx) return; const t = VS.ctx.currentTime + 0.03;
  if (k === 'day') for (let i = 0; i < 4; i++) vsKnock((i % 2) * 0.3 - 0.15, 0.05, t + i * 0.36, 90, 520); // steps on the snow
  else if (k === 'door') for (let i = 0; i < 3; i++) vsKnock(0.1, 0.16, t + i * 0.24, 170, 900);
  else if (k === 'gather') for (let i = 0; i < 3; i++) vsKnock(0, 0.3, t + i * 0.8, 62, 260);
  else if (k === 'yes') vsKnock(0.5, 0.26, t, 130, 700); else if (k === 'no') vsKnock(-0.5, 0.26, t, 70, 320);
  else if (k === 'owl') vsOwl(-0.4);
  else if (k === 'march') for (let i = 0; i < 10; i++) vsKnock((i % 3) * 0.25 - 0.25, 0.1, t + i * 0.34, 74, 420); // many feet
  else if (k === 'clash') for (let i = 0; i < 7; i++) vsKnock((i % 4) * 0.4 - 0.6, 0.2 - i * 0.012, t + i * 0.19 + (i % 3) * 0.05, i % 2 ? 210 : 330, i % 2 ? 1500 : 2900); // wood on wood, iron on wood
}
