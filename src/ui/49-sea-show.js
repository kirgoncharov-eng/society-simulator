/* ---------- «За морем»: what stands where, and a frame of it (the story and the panels — 49-sea.js) ---------- */
// Every scene of the sea is set here: who is on the deck and who on the sand, the hour, the sky, where one looks from. The
// people walk and wear their portraits by the winter's board (49-winter-town); places on the deck are the boat's own.
const SEA_HOUR = { 'voy.storm': 18.4, 'voy.fog': 8.6, 'voy.calm': 13, 'voy.over': 17.4, 'voy.stars': 22.9, 'isle.kin': 19.6, 'isle.again': 19.4, 'isle.chief': 18.8, 'isle.trade': 11, 'isle.bread': 17, 'isle.leave': 20.6, 'isle.master': 13, 'isle.judge': 12, 'isle.wrestle': 15.4, 'isle.bye': 8.3, 'sea.home': 17.3, 'sea.fire': 22.4,
  'isle.hall': 18.8, 'isle.mute': 10.4, 'isle.kids': 12.6, 'isle.hearth': 17.6, 'isle.old': 18.6, 'isle.part': 8.3, 'isle.sand': 14 };
const SEA_DUSK = /^isle\.(woo|woo2|shy|shy2|promise|cape|grave)$/, SEA_DOOR = /^isle\.(kin|again|chief|need|bread|leave|master|hall|hearth|old)$/, SEA_BEACH = /^(isle\.(shore|bye|sand|part)|sea\.home)$/;
const seaUp = u => Math.atan2(u.x, u.y); // the side a camera stands on: it looks against u
function seaBase(kind, h) {
  const g = S._g.get(S.sea.guest ? S.sea.g : (S._a.get(S.hero.id) || {}).group), s = { kind, g: g ? g.id : 0, h, light: SIM.daylightHours(S.tick), sky: '', goals: new Map(), start: new Map(), cast: [], extra: new Map(), yaw: 0 };
  SEAW.want = 0; SEAW.cut = true; SEA.g = s.g; SEA.mist = null; for (const m of S.guests || []) s.extra.set(m.id, m); const T = !S.sea.guest && S.sea.trip; if (T) T.folk.forEach((p, i) => { const like = S.agents[0]; s.extra.set(-(8001 + i), { ...like, ...p, id: -(8001 + i), role: '', job: '', group: null, house: null, car: 0, load: 0, spouse: null }); }); return s;
}
function seaCut(s, soft) { SEA.set = s; SEA.g = s.g; SEA.cam = null; SEA.live = false; if (soft) { WTN.goals = s.goals; WTN.extra = s.extra; WTN.fit = ''; } else townCut(s); }
// those in the boat: at home the hero, his crew and whoever comes back with him; on the other side the guests and theirs
function seaBoard() {
  const Z = S.sea, me = S.hero.id; if (Z.guest) return [me, ...S.guests.map(m => m.id).filter(id => id !== me), ...Z.folk].slice(0, SEAB_SEAT.length);
  const T = Z.trip; return T ? [me, ...T.crew, ...T.folk.map((_, i) => -(8001 + i))].slice(0, SEAB_SEAT.length) : [me];
}
function seaAboard(s, now) {
  const P = SEA.pose; seaBoatPlace(P, now); if (s.off && s.goals.has(s.off)) { const q = s.goals.get(s.off); q.up = WATER_Y - 0.9 + (SEAW.k > 0.02 ? seaWaveH(q.x, q.y, reduce ? 0 : now / 1000) : 0); const act = V3.actors && V3.actors.get(s.off); if (act) { act.x = q.x; act.z = q.y; act.walkMix = 0; } }
  seaBoard().forEach((id, i) => {
    if (s.off && s.off === id || !s.extra.has(id) && !S._a.has(id)) return; const q = seaBoatSeat(P, i); s.goals.set(id, q); WTN.fig.set(id, { x: q.x, y: q.y });
    const act = V3.actors && V3.actors.get(id); if (act) { act.x = q.x; act.z = q.y; act.walkMix = 0; act.yaw = Math.PI / 2 - P.ang; }
  });
}
/* --- the shore --- */
// at(out, side): from the water's edge inland is minus
function seaBrink(P) { const u = seaDirOf(P), b = seaBerth(P), w = { x: P.x + u.x * b.edge, y: P.y + u.y * b.edge }; return { u, b, w, at: (out, side) => ({ x: w.x + u.x * out - u.y * side, y: w.y + u.y * out + u.x * side }) }; }
const seaFolk = (s, not = []) => { const g = S._g.get(s.g); return g ? g.members.filter(id => !not.includes(id) && !(S._a.get(id) || {}).sea && (S._a.get(id) || {}).age >= 13) : []; };
function seaWatch(s, P, n, arrive) {
  const B = seaBrink(P), not = [...seaBoard(), ...(S.sea.trip ? S.sea.trip.crew : [])], armed = arrive && !S.sea.visits && !S.sea.lit;
  seaFolk(s, not).slice(0, n).forEach((id, i) => { const side = (i % 2 ? 1 : -1) * (9 + (i >> 1) * 3.4), row = -3.2 - (i * 7 % 3) * 1.8, q = B.at(row, side); s.goals.set(id, { ...q, look: B.at(60, side * 0.4), pose: !arrive && i % 3 !== 2 ? 'cheer' : '', arm: armed && i % 2 === 0, pace: 6 }); if (arrive) s.start.set(id, B.at(row - 26 - i * 3, side * 1.4)); });
}
function seaParty(s, p, gap) { S.guests.forEach((m, i) => { const w = i * 2.1 + 0.6; s.goals.set(m.id, { x: p.x + (i ? Math.cos(w) * gap : 0), y: p.y + (i ? Math.sin(w) * gap * 0.8 : 3), pace: 17 }); }); }
function seaShoreSet(key, x, s) {
  const P = S.sea.guest ? S.sea.at : S.sea.boat, B = seaBrink(P), me = S.hero.id, home = key === 'sea.home', cast = seaCastOf(x), lead = cast[0], hero = B.at(-3, 0), first = /^isle\.(shore|sand)$/.test(key) && !S.sea.visits, bye = /^isle\.(bye|part)$/.test(key);
  s.cast = cast.slice(0, 3); s.lead = lead; s.goals.set(me, { ...hero, look: B.at(-20, 0) }); s.goals.set(lead, { ...B.at(home ? -5.8 : -9, 0), look: hero, arm: first && !S.sea.lit });
  if (home) { SEA.pose = { ...B.b, p: 1, load: 1 }; seaBoatPlace(SEA.pose, performance.now()); s.goals.set(me, { ...seaBoatSeat(SEA.pose, 0), look: B.at(-20, 0) }); s.goals.set(lead, { ...B.at(1.1, 1.6), look: B.at(8, 0) }); s.start.set(lead, B.at(-22, 3)); }
  const mates = S.sea.guest ? S.guests.map(m => m.id).filter(id => id !== me).concat(bye ? S.sea.folk : []) : [...S.sea.after.crew, ...S.sea.after.came].filter(id => S._a.has(id)); mates.forEach((id, i) => { if (id !== lead) s.goals.set(id, { ...B.at(-1.4 + (i % 2) * 1.1, (i % 2 ? 1 : -1) * (3.6 + (i >> 1) * 2.8)), look: B.at(-20, 0) }); });
  seaFolk(s, [...mates, ...cast, me]).slice(0, home ? 14 : 11).forEach((id, i, L) => { const a = (i + 0.5) / L.length * 2 - 1, q = B.at(-12.5 - (i % 3) * 2.6, a * 14); s.goals.set(id, { ...q, look: hero, arm: first && i % 2 === 0, pose: home && i % 3 === 0 ? 'cheer' : '' }); });
  if (first && S.sea.lit) { s.h = s.light.sunset + 0.3; s.fire = B.at(-9, 9); } else if (first) s.h = 16.8; else if (/^isle\.(shore|sand)$/.test(key)) s.h = 14; if (bye && /не помогает|не вышел/.test(x.title)) for (const [, q] of s.goals) q.pose = '';
  s.low = { x: 0, y: 0.34, z: 0.94 }; s.near = 46; s.pts = [B.at(-14, -7), B.at(-14, 7)]; s.yaw = [0.75, -0.75, 1.15, -1.15].map((q, i) => [seaUp(B.u) + q, stageBlock(S._g.get(s.g), B.at(-6, 0), seaUp(B.u) + q, s.low) + i * 0.2]).sort((p, q) => p[1] - q[1])[0][0];
  s.after = () => { if (home) { SEA.pose = null; s.goals.set(me, { ...B.at(-3.4, -0.4), look: B.at(-3.4, 2) }); s.goals.set(lead, { ...B.at(-3.4, 1.7), look: B.at(-3.4, 0) }); } if (first) for (const [id, q] of s.goals) s.goals.set(id, { ...q, arm: S.sea && S.sea.rel < -0.1 ? q.arm : false }); }; return s;
}
const seaCastOf = x => { const sc = S.scenes.open.find(o => o.ask === x.id), ids = sc ? Object.values(sc.cast || {}) : []; return [...new Set([x.who, ...ids])].filter(id => id != null && id !== S.hero.id && S._a.has(id)); };
/* --- by night on one's own shore: a fire far over the water --- */
function seaFireSet(s, cast) {
  const V = SIM.seaView(S), B = seaBrink(V.spot || S.sea.boat), me = S.hero.id, a = -0.2, u = { x: B.u.x * Math.cos(a) - B.u.y * Math.sin(a), y: B.u.x * Math.sin(a) + B.u.y * Math.cos(a) }, far = { x: B.w.x + u.x * 2300, y: B.w.y + u.y * 2300 };
  s.goals.set(me, { ...B.at(-5.6, 1.5), look: far }); cast.forEach((id, i) => { s.goals.set(id, { ...B.at(-5.4, -1.6 - i * 2.6), look: far }); s.start.set(id, B.at(-15, -3)); }); s.cast = cast; s.lead = cast[0];
  SEA.glow = { ...far, k: 1 }; s.low = { x: 0, y: 0.13, z: 0.99 }; s.shot = { p: B.at(-5, 0), d: seaPhone() ? 30 : 25, lift: 5.8 }; s.yaw = seaUp({ x: -B.u.x, y: -B.u.y }) - 0.12; s.h = 22.4; s.after = opt => { if (opt === 'a') { s.fire = B.at(-4.5, 6.5); s.h = 23.2; } }; return s;
}
/* --- on the deck --- */
function seaVoySet(key, x, s) {
  const P = S.sea.boat, back = S.sea.st === 'back', T = S.sea.trip, k = key.slice(4), u = seaDirOf(P), cast = seaCastOf(x), w = SEA.mast === S.sea.n ? { nomast: 1 } : {};
  SEA.pose = seaRoadPose(P, back ? 430 : 420 + T.d * 60, { home: back ? 1 : 0, ...w, ...({ storm: { wild: 1, go: 1, sail: 0 }, fog: { wild: 0.05, go: 0, sail: 0 }, calm: { wild: 0, go: 0, sail: 1, slack: 1 }, over: { wild: 0.75, go: 0, sail: 1 }, stars: { wild: 0.08, go: 1, sail: 1 } }[k]) });
  s.sky = { storm: 'storm', over: 'rain' }[k] || 'clear'; s.aboard = 1; SEA.thick = k === 'fog' ? 1 : 0; s.cast = cast.slice(0, 1); s.lead = cast[0]; s.low = { x: 0, y: k === 'stars' ? 0.24 : 0.32, z: 0.95 }; s.near = k === 'fog' ? 30 : 36;
  s.yaw = Math.atan2(-u.x, -u.y) + (back ? -1.15 : 1.15); const c = Math.cos(SEA.pose.ang), n = Math.sin(SEA.pose.ang), at = (f, a) => ({ x: SEA.pose.x + f * c - a * n, y: SEA.pose.y + f * n + a * c }); s.frame = [at(-8, 0), at(8, 0), at(0, 2)];
  if (k === 'over') { const side = Math.sin(s.yaw) * -n + Math.cos(s.yaw) * c > 0 ? 1 : -1, q = at(-3, 9.5 * side); s.off = cast[0]; s.goals.set(cast[0], { ...q, up: WATER_Y - 0.9, head: 2.7, pose: 'cheer', look: at(0, 0) }); s.frame.push(at(-3, 12 * side)); }
  if (k === 'storm') s.h = s.light.sunset - 0.1; SEAW.want = { storm: 1, over: 0.42 }[k] || 0; SEAW.x = SEA.pose.x; SEAW.z = SEA.pose.y; SEAW.a = SEA.pose.ang + 0.42; seaWaves(performance.now()); seaBoatPlace(SEA.pose, performance.now());
  seaBoard().forEach((id, i) => { if (id !== s.off && (s.extra.has(id) || S._a.has(id))) s.goals.set(id, seaBoatSeat(SEA.pose, i)); });
  s.after = opt => { if (k === 'storm' && opt === 'c') SEA.mast = S.sea.n; if (SEA.mast === S.sea.n) SEA.pose = { ...SEA.pose, nomast: 1, row: 1 }; if (k === 'over') { s.off = 0; if (!S._a.has(cast[0])) s.goals.delete(cast[0]); s.cast = s.cast.filter(id => S._a.has(id)); } if (k === 'fog') SEA.thick = 0.45; if (k === 'calm' && opt === 'a') SEA.pose = { ...SEA.pose, row: 1, sail: 0, go: 1 }; if (k === 'storm') { SEAW.want = 0.35; s.sky = 'rain'; } }; return s;
}
/* --- before a door, or on open ground --- */
function seaPlaceSet(key, x, s) {
  const g = S._g.get(s.g), cast = seaCastOf(x), me = S.hero.id, lead = cast[0], mates = S.guests.map(m => m.id).filter(id => id !== me && !cast.includes(id)), W = SEA.at || S._a.get(me), rest = seaFolk(s, [...cast, ...S.sea.folk]), k = key.slice(5);
  s.cast = cast.slice(0, 3); s.lead = lead; s.low = STG_LOW;
  if (SEA_DOOR.test(key) && lead && V3.houseById.has(`${g.id}:${(S._a.get(lead) || {}).house}`)) {
    const T = wooStep(lead, g), put = (id, out, side, look, o) => { const [px, py] = T.at(out, side); s.goals.set(id, { x: px, y: py, look, ...o }); return { x: px, y: py }; }, H = { x: T.at(1.5, 0)[0], y: T.at(1.5, 0)[1] }, G = put(me, 6.2, 0, H); put(lead, 1.5, 0, G);
    cast.slice(1, 3).forEach((id, i) => put(id, 5.4, i ? -4 : 4, H)); mates.slice(0, 3).forEach((id, i) => put(id, 9.6 + (i >> 1) * 2.4, i % 2 ? -3.4 : 3.4, H)); s.start.set(me, T.far(20)); s.yaw = T.yaw;
    const kin = rest.filter(id => S._a.get(id).house === S._a.get(lead).house).slice(0, 3); (k === 'kin' || k === 'again' || k === 'bread' || k === 'hearth' || k === 'old' ? kin : k === 'hall' ? rest.slice(0, 3) : k === 'chief' ? rest.slice(0, 2) : k === 'need' ? rest.slice(0, 3) : []).forEach((id, i) => put(id, 1.2, [3.4, -3.4, 5.6][i], G)); s.near = 30; return s;
  }
  const near = SEA_DUSK.test(key) && k !== 'cape' && k !== 'grave' ? 0 : 2, c = townSpot(g, W.x, W.y, near, 22, 8), yaw = [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 3.1].map((q, i) => { const y = seaUp(seaDirOf(S.sea.at)) + q; return [y, stageBlock(g, c, y) + i * 0.15]; }).sort((p, q) => p[1] - q[1])[0][0]; s.yaw = yaw;
  const sn = Math.sin(yaw), cs = Math.cos(yaw), at = (px, pz) => ({ x: c.x + px * cs + pz * sn, y: c.y - px * sn + pz * cs }), put = (id, px, pz, look, o) => { if (id != null) s.goals.set(id, { ...at(px, pz), look, ...o }); };
  const ring = (n, r, a0, a1) => rest.filter(id => !s.goals.has(id)).slice(0, n).forEach((id, i, L) => { const a = (a0 + (a1 - a0) * (i + 0.5) / L.length) * Math.PI / 180; put(id, Math.cos(a) * r, Math.sin(a) * r * 0.8 - 1, at(0, 0), { pose: k === 'wrestle' && i % 3 === 0 ? 'cheer' : '' }); });
  if (k === 'judge') { put(lead, -4.6, 0, at(4.6, 0)); put(cast[1], 4.6, 0, at(-4.6, 0)); put(me, 0, -2.4, at(0, 8)); ring(7, 12, 195, 345); }
  else { put(lead, -2.5, 0, k === 'cape' || k === 'grave' ? at(0, -40) : at(2.5, 0)); put(me, 2.5, 0.4, k === 'cape' || k === 'grave' ? at(0, -40) : at(-2.5, 0)); if (k === 'grave' && cast[1]) put(cast[1], -5.4, 1.4, at(0, -40)); if (k === 'wrestle') ring(11, 11, 185, 355); else if (k === 'trade') ring(4, 9, 200, 330); }
  if (!/^(woo|woo2|shy|shy2|promise)$/.test(k)) mates.slice(0, 3).forEach((id, i) => put(id, 6.6 + i * 2.2, 1.5 - i * 1.6, at(-2, 0))); if (cast.includes(mates[0])) put(mates[0], 5, 2, at(-2.5, 0));
  if (k === 'cape') s.fire = at(-7, -4); s.after = opt => { if (k === 'wrestle' && opt === 'a') { const won = S.sea.rel > (s.rel0 || 0) + 0.1; s.goals.set(won ? lead : me, { ...s.goals.get(won ? lead : me), pose: 'fallen' }); s.goals.set(won ? me : lead, { ...s.goals.get(won ? me : lead), pose: 'cheer' }); } }; s.rel0 = S.sea.rel; return s;
}
function seaSet(key, x) {
  SEA.glow = null; SEA.thick = 0; SEA.pose = SEA.sails = null; const s = seaBase(key, SEA_HOUR[key] || 12); if (SEA_DUSK.test(key)) s.h = s.light.sunset - (/cape|woo|shy/.test(key) ? 0 : 0.5); if (!seaIs3D()) { s.cast = seaCastOf(x); return s; }
  try { return key === 'sea.fire' ? seaFireSet(s, seaCastOf(x)) : key.startsWith('voy.') ? seaVoySet(key, x, s) : key.startsWith('sail.') ? sailSet(key, x, s) : /^isle\.(mute|kids|rite)$/.test(key) ? seaFarSet(key, x, s) : SEA_BEACH.test(key) ? seaShoreSet(key, x, s) : seaPlaceSet(key, x, s); }
  catch (e) { // a place that cannot be set (a house just burnt, a shore built over): they stand in the middle of the village, the story goes on
    console.error('sea set', e); const g = S._g.get(s.g), h = g && g.home || S.sea.at || S.sea.boat; SEA.pose = null; s.cast = seaCastOf(x).slice(0, 3); s.goals.clear(); [S.hero.id, ...s.cast].forEach((id, i) => s.goals.set(id, { x: h.x + i * 4 - 2, y: h.y + 6, look: h })); s.low = STG_LOW; s.yaw = 0; return s;
  }
}
/* --- getting ready: they stand by the boat --- */
function seaPrepSet() {
  SEA.glow = null; SEA.pose = null; SEA.thick = 0; const V = SIM.seaView(S), s = seaBase('prep', 10.4), me = S.hero.id; if (!seaIs3D()) return s; if (!V.boat) return seaFireSet(s, []);
  const B = seaBoatRest(V.boat, V.boat.p), u = seaDirOf(V.boat), n = { x: -u.y, y: u.x }, ids = [me, ...SEA.pick].filter(id => S._a.has(id)), done = V.boat.p >= 1, at = (f, a) => ({ x: B.x + u.x * f + n.x * a, y: B.y + u.y * f + n.y * a });
  ids.forEach((id, i) => { const q = done ? at(-B.edge > 0 ? 0 : -10.5 - (i % 2) * 2.2, (i - (ids.length - 1) / 2) * 3.1) : at(-6 + i * 3.2, i % 2 ? 6.4 : 5.2); s.goals.set(id, { ...q, look: { x: B.x, y: B.y } }); }); s.cast = ids.filter(id => id !== me); s.faces = 1;
  s.frame = [at(-9, 0), at(9, 0), at(0, 5), ...ids.map(id => s.goals.get(id))]; s.low = { x: 0, y: 0.36, z: 0.93 }; s.near = 44; s.yaw = done ? seaUp({ x: -u.x, y: -u.y }) + 0.75 : [1.2, 1.9, 0.6].map((q, i) => [seaUp(u) + q, stageBlock(S._g.get(s.g), at(0, 4), seaUp(u) + q, s.low) + i * 0.2]).sort((p, q) => p[1] - q[1])[0][0]; return s;
}
/* --- the whole village, its life, and the places one may go to --- */
function seaHubSet() {
  SEA.glow = null; SEA.pose = null; SEA.thick = 0; const s = seaBase('hub', 10 + (5 - S.sea.left) * 1.7), V = SIM.seaView(S), g = S._g.get(s.g); s.places = V.places; if (!seaIs3D() || !g) return s;
  const B = seaBrink(S.sea.at), party = SEA.at || seaGate(g, B.at(-5, 0)); s.idle = 1; s.h = Math.min(s.h, s.light.sunset - 0.6); seaParty(s, party, 5); for (const [id, q] of s.goals) s.start.set(id, { x: q.x, y: q.y });
  for (const id of seaFolk(s, S.sea.folk)) { const q = seaRoam(g, id); s.start.set(id, q); s.goals.set(id, { ...q, pace: 4.4 }); } S.sea.folk.forEach((id, i) => s.goals.set(id, B.at(-4 - i * 2, 6)));
  s.yaw = seaUp(B.u); s.low = { x: 0, y: 0.66, z: 0.75 }; s.near = 84; s.wide = 1; s.frame = [...V.places, { x: g.home.x, y: g.home.y }]; return s;
}
// strangers stop half way from the water to the houses, on open ground
function seaGate(g, from) { for (const k of [0.62, 0.5, 0.72, 0.36, 0.2]) { const q = { x: from.x + (g.home.x - from.x) * k, y: from.y + (g.home.y - from.y) * k }; if (!isPointInsideBuilding3D(q.x, q.y, 3) && gh(q.x, q.y) > WATER_Y + 1) return q; } return from; }
function seaRoam(g, id) {
  const pick = () => { const r = Math.random(), m = g.members[Math.random() * g.members.length | 0]; const d = r < 0.5 ? winDoor(id, 1) : r < 0.75 ? winDoor(m, 1) : { x: g.home.x + (Math.random() - 0.5) * 30, y: g.home.y + (Math.random() - 0.5) * 26 }; return d || g.home; };
  for (let i = 0; i < 6; i++) { const d = pick(), q = { x: d.x + (Math.random() - 0.5) * 7, y: d.y + (Math.random() - 0.5) * 7 }; if (!isPointInsideBuilding3D(q.x, q.y, 1.4) && gh(q.x, q.y) > WATER_Y + 1) return q; } return { x: g.home.x, y: g.home.y };
}
function seaIdle(s, now) { const g = S._g.get(s.g); for (const [id, q] of s.goals) { if (s.extra.has(id) || S.sea.folk && S.sea.folk.includes(id)) continue; const t = SEA.idle.get(id); if (t === undefined) { SEA.idle.set(id, now + Math.random() * 9000); continue; } if (now > t) { SEA.idle.set(id, now + 5000 + Math.random() * 14000); s.goals.set(id, { ...seaRoam(g, id), pace: 4 + Math.random() * 1.6 }); } } }
/* --- the light far over the water --- */
function seaGlow(now) {
  const Q = SEA.glow; if (!Q && !SEA.lamp) return; if (!SEA.lamp) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), q = x.createRadialGradient(64, 64, 1, 64, 64, 64); for (const [k, c] of [[0, '255,240,204,1'], [0.07, '255,206,124,.95'], [0.16, '255,150,62,.42'], [0.34, '255,120,44,.12'], [0.6, '255,110,40,.025'], [1, '255,110,30,0']]) q.addColorStop(k, `rgba(${c})`); x.fillStyle = q; x.fillRect(0, 0, 128, 128);
    const c2 = document.createElement('canvas'); c2.width = 64; c2.height = 512; { const y = c2.getContext('2d'); for (let i = 0; i < 130; i++) { const k = i / 130, w = (3 + 9 * k) * (0.5 + ((i * 37) % 17) / 17), a = 0.95 * Math.pow(1 - k, 1.5) * (0.45 + ((i * 53) % 11) / 20); y.fillStyle = `rgba(255,${190 - k * 50 | 0},${110 - k * 50 | 0},${a})`; y.beginPath(); y.ellipse(32 + Math.sin(i * 2.4) * 5 * k, k * 508 + 2, w, 1.6 + k * 0.7, 0, 0, 7); y.fill(); } } const t2 = new THREE.CanvasTexture(c2);
    const t = new THREE.CanvasTexture(c), m = o => new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...o }); SEA.lamp = { fire: new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })), trail: new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).rotateY(Math.PI), m({ map: t2 })) }; SEA.lamp.trail.renderOrder = 5;
    { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0c1524, fog: false })); SEA.lamp.land = m; } V3.scene.add(SEA.lamp.fire, SEA.lamp.trail, SEA.lamp.land); }
  const L = SEA.lamp; L.fire.visible = L.trail.visible = L.land.visible = !!Q; if (!Q) return; const p = V3.cam.position, fl = reduce ? 1 : 0.86 + 0.1 * Math.sin(now * 0.011) + 0.06 * Math.sin(now * 0.029), d = Math.hypot(Q.x - p.x, Q.y - p.z) || 1; { const ux = (Q.x - p.x) / d, uy = (Q.y - p.z) / d; L.land.position.set(Q.x + ux * 90 - uy * 170, WATER_Y - 6, Q.y + uy * 90 + ux * 170); L.land.scale.set(520, 46, 90); L.land.rotation.y = -Math.atan2(ux, -uy); } // the other shore: a dark back over the water
  L.fire.position.set(Q.x, WATER_Y + 34, Q.y); L.fire.scale.setScalar(620 * fl * Q.k); L.fire.material.opacity = Math.min(1, fl);
  const len = d * 0.86; L.trail.position.set(Q.x + (p.x - Q.x) / d * len * 0.5, WATER_Y + 0.5, Q.y + (p.z - Q.y) / d * len * 0.5); L.trail.scale.set(90, 1, len); L.trail.rotation.y = Math.atan2(p.x - Q.x, p.z - Q.y); L.trail.material.opacity = 0.62 * fl;
}
// a place seen from a given distance, in the middle of the free part of the screen
function seaShot(s, R) { const u = 2 * s.shot.d * Math.tan(V3.cam.fov * Math.PI / 360) / innerHeight * (innerWidth / 2 - (R.l + R.r) / 2); return { x: s.shot.p.x + Math.cos(s.yaw) * u, z: s.shot.p.y - Math.sin(s.yaw) * u, d: s.shot.d, yaw: s.yaw, low: s.low, lift: s.shot.lift }; }
/* --- a frame --- */
const seaRootSeed = () => (S && S.sea && S.sea.home ? S.sea.home.seed : S && S.seed);
function seaFrame(now) {
  if (!S || !S.hero || !S._a.has(S.hero.id) || SEA.root !== undefined && SEA.root !== seaRootSeed()) { seaExit(); return; }
  if (SEA.step === 'ask' && $('focus').hidden && SEA.x) seaCard(SEA.x); if (SEA.step === 'end' && $('focus').hidden) seaGo('next');
  const s = SEA.set; if (SEA.chart || !s || !seaIs3D() || !(s.goals.size || SEA.pose)) return; if (window.__winterFast && SEA.live && winIdle(now)) return;
  const dt = Math.min(0.1, Math.max(0.004, (now - WTN.at) / 1000)), t0 = performance.now(), fast = seaAll(), R = seaFree(), el = seaRoot(); WTN.at = now; WTN.up = s.wide ? 6.5 : 4.2;
  { const left = ((s.h - WTN.clock) % 24 + 24) % 24; if (left > 0.02 && left < 23.9) WTN.clock += fast ? left : Math.min(left, Math.max(0.6, left * 1.9) * dt); }
  if (SEA.pose) seaAboard(s, now); if (SEA.sails && s.crew) sailAboard(s, now); if (s.idle) seaIdle(s, now); townWalk(dt); if (s.places) s.places.forEach((p, i) => WTN.fig.set(900001 + i, { x: p.x, y: p.y }));
  if (SEA.cam) WTN.cam = { ...SEA.cam };
  else {
    const fit = [SEA.step === 'end' ? 'ask' : SEA.step, innerWidth, innerHeight, Math.round(R.t / 24), Math.round(R.b / 24), Math.round(R.r)].join();
    if (fit !== WTN.fit) { WTN.fit = fit; const at = new Map(s.frame ? [] : [...new Set([S.hero.id, ...s.cast])].filter(id => s.goals.has(id)).map(id => [id, s.goals.get(id)])); (s.frame || s.pts || []).forEach((p, i) => at.set(`p${i}`, p)); WTN.to = s.shot ? seaShot(s, R) : winFit(at, R, null, { yaw: s.yaw, low: s.low || STG_LOW, near: s.near || 40, px: s.wide ? 70 : 96, up: s.wide ? 70 : seaPhone() ? 120 : 190 }) || WTN.to; if (WTN.cam && WTN.to && WTN.cam.yaw !== WTN.to.yaw) WTN.cam = null; }
    if (!WTN.to) return; if (!WTN.cam) WTN.cam = { ...WTN.to, d: WTN.to.d * (s.wide ? 1.3 : 1.45) }; const k = fast ? 1 : 1 - Math.exp(-dt * 1.7); for (const q of ['x', 'z', 'd']) WTN.cam[q] += (WTN.to[q] - WTN.cam[q]) * k;
  }
  const who = SEA.cam || s.wide ? [] : (s.frame || [...s.cast, S.hero.id].map(id => s.goals.get(id)).concat(s.pts || [])).filter(Boolean); seaGlow(now); seaWaves(now); seaProps(s);
  townLend(now, { g: S._g.get(s.g), h: WTN.clock % 24, light: s.light, sky: s.sky || '', fire: s.fire, glow: s.glow, who }); WTN.cost = performance.now() - t0; SEA.live = true;
  const L = el.querySelector('.wn-lines'); if (L) L.innerHTML = townFaces(el, R, dt).join('');
}
window.__labSea = () => ({ me: S && S.hero && WTN.fig.get(S.hero.id), at: S && S.sea && S.sea.at, home: S && S.sea && S.sea.g && S._g.get(S.sea.g).home, cam: WTN.cam, ped: S && S.hero && D.get(S.hero.id),  on: SEA.on, step: SEA.step, key: SEA.x ? seaKeyOf(SEA.x) : '', guest: !!(S && S.sea && S.sea.guest), st: S && S.sea && S.sea.st, live: SEA.live, set: SEA.set && SEA.set.kind, err: window.__seaErr || '' });
