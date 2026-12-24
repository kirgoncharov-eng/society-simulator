/* ---------- «Пять вечеров» in the village itself (docs/COURTING.md) ---------- */
// Only the show; the rules are 58-woo's, the panels 49-woo's, the walk, the light and the portraits are lent from the
// winter's board (49-winter-town). An evening opens from above: who lives where and where the rival is going. A deed is seen
// close by: he stands at her door, and then, elsewhere, the rival at another. On the last evening the two roads become a
// table: the rival sits at one end, the hero at the other, and those who decide sit nearer to the one they lean to.
// Without 3D, on a phone or by the player's choice («Списком») the page stays as it was.
const WOT = { set: null, g: 0, step: 0, on: false, live: false, mesh: null };
const WOT_STEP = 1.75, WOT_RUN = WOT_STEP * 3 + 2.7; // a seat for every notch of the road, and the two ends
const wooTownOn = () => WOO.on && !WOO.flat && !!(S && S.hero && V3.on && V3.ready && !V3.ctxLost && V3.houseById) && innerWidth > 820;
const wooHome = () => { const W = S.hero.woo, at = WOO.stage === 'plan' ? (S._a.get(WOO.can.id) || {}).group : WOO.stage === 'end' && wooFeast() ? (S._a.get(wooFeast()[0]) || {}).group : W && W.gb, g = at && S._g.get(at); return g && g.home && !g.dead ? g : S._g.get((S._a.get(S.hero.id) || {}).group); };
// whose wedding is played at the end: [the two]; null: there is none
function wooFeast() {
  const W = S.hero.woo, E = W && W.end; if (!E) return null; const b = S._a.get(W.b); if (!b || !b.spouse) return null;
  return ['wed', 'cold', 'rule'].includes(E.how) ? [b.id, W.a] : ['match', 'lost', 'gone'].includes(E.how) && b.spouse !== W.a && S._a.has(b.spouse) ? [b.id, b.spouse] : null;
}
/* --- places --- */
// open ground near a point: no house, no well, no water, no slope; far: how far one may look for it
function townSpot(g, x0, y0, near, far, room = 11) {
  let best = { x: x0, y: y0 }, bw = 1e9; const pits = [[g.home.x - 4.2, g.home.y + 3.6], [g.home.x + 5.5, g.home.y + 4.5]]; // the fire and the banner
  for (let r = near; r <= far; r += 4) for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8, x = x0 + Math.cos(a) * r, y = y0 + Math.sin(a) * r, h = gh(x, y); let w = r * 0.6; for (const [px, py] of pits) w += Math.max(0, room + 1 - Math.hypot(px - x, py - y)) * 12;
    for (const o of g.houses) if (!o.ruined) w += Math.max(0, room + 7 - Math.hypot(o.x - x, o.y - y)) * 6; for (const o of g.builds || []) w += Math.max(0, room + 5 - Math.hypot(o.x - x, o.y - y)) * 6;
    for (let k = 0; k < 24; k++) { const q = room * (k % 2 ? 1 : 0.55); if (isPointInsideBuilding3D(x + Math.cos(k * 0.262) * q, y + Math.sin(k * 0.262) * q, 1)) w += 30; } // a barrow, a stack, a tree
    for (let k = 0; k < 8; k++) { const q = gh(x + Math.cos(k * 0.785) * room, y + Math.sin(k * 0.785) * room); w += q < WATER_Y + 1 ? 80 : Math.max(0, Math.abs(q - h) - 0.8) * 5; }
    if (w < bw) { bw = w; best = { x, y }; }
  }
  return best;
}
// one's own doorstep; who has come from another village waits by the road
function wooDoor(id, g, by) {
  const a = S._a.get(id); if (a && a.group === g.id && a.house && V3.houseById.has(`${g.id}:${a.house}`)) return { ...winDoor(id), own: 1 };
  const h = a && S._g.get(a.group), c = by || g.home, dx = h && h.home && h !== g ? h.home.x - c.x : (id % 7) - 3, dy = h && h.home && h !== g ? h.home.y - c.y : 5, d = Math.hypot(dx, dy) || 1; return townSpot(g, c.x + dx / d * 34, c.y + dy / d * 34, 0, 12, 6);
}
// before a door: at(steps out of it, steps aside), and the side to look from, the hero on the right
function wooStep(id, g) {
  const p = wooDoor(id, g); let nx = 0, ny = 1, d = p;
  if (p.own) { const o = winDoor(id, 1), n = Math.hypot(o.x - p.x, o.y - p.y); if (n > 0.5) { nx = (o.x - p.x) / n; ny = (o.y - p.y) / n; } }
  return townStep(g, d, nx, ny);
}
function townStep(g, d, nx, ny) {
  const at = (out, side) => townClear(g, d.x + nx * out - ny * side, d.y + ny * out + nx * side), mid = at(4.5, 0), base = Math.atan2(nx, ny);
  const yaw = [-62, -40, -85, 62, 40, 85].map(q => base + q * Math.PI / 180).map((q, i) => [q, stageBlock(g, mid, q) + i * 0.3 + (Math.cos(q) < -0.2 ? 1.5 : 0)]).sort((p, q) => p[1] - q[1])[0][0];
  return { d, nx, ny, at, yaw, far: k => ({ x: d.x + nx * k, y: d.y + ny * k }) };
}
/* --- the scenes: { key, g, h, goals, start, cast, low, yaw, fire, table, say } --- */
const wooSet = (key, g, h, more) => ({ key, g: g.id, h, light: SIM.daylightHours(S.tick), sky: '', goals: new Map(), start: new Map(), cast: [], yaw: 0, ...more });
function wooScene(v) {
  const g = wooHome(), sun = SIM.daylightHours(S.tick).sunset, st = WOO.stage, r = WOO.res, W = S.hero.woo, me = S.hero.id; if (!g || !g.home) return null; WOT.g = g.id;
  if (st === 'plan') return wooAtDoor(wooSet('plan', g, sun - 0.3), WOO.can.id, { more: [WOO.can.k, WOO.can.r], come: 1 });
  if (!W) return null; if (st === 'end' || v.ph === 'end') return wooEndScene(v, g, sun);
  if (st === 'days') return wooBoard(v, g, 8.9, true);
  if (st === 'sum' || st === 'fork' || v.ph === 'talk' || (r && r.was === 'talk')) return wooTable3(v, g, sun);
  if (r && WOT.step && r.other) { // what the other side did meanwhile
    const P = r.plan || {}, two = r.other.k === 'dirt', host = two || !P.to ? W.k : P.to, he = P.who && P.who !== W.k ? P.who : 0;
    return wooAtDoor(wooSet(`other${v.even}`, g, sun + 0.8), host, { guest: he, more: two || !he ? [host === W.k ? W.b : W.k] : [], block: r.other.beat && r.to === host, say: wooWords(r.other.text, he || host) });
  }
  const host = r ? r.was === 'ask' ? r.who : r.to : v.ph === 'ask' ? v.ask.who : 0;
  if (!host) return wooBoard(v, g, sun - 0.12, false);
  const text = r ? r.text : v.ask.text, fx = r ? r.fx.filter(f => f.who).map(f => f.who === 'b' ? W.b : W.k) : [];
  return wooAtDoor(wooSet(`deed${v.even}:${host}`, g, sun + 0.25), host, { more: r && r.op === 'watch' ? [] : fx, come: 1, op: r ? r.op : '', met: !!r && fx.length > 0, say: wooWords(text, host) });
}
// from above: every one of them at his own door, the rival already on his way
function wooBoard(v, g, h, day) {
  const s = wooSet(day ? 'days' : `eve`, g, h, { board: 1 }), W = S.hero.woo, b = wooDoor(W.b, g), put = (id, p) => { if (p && S._a.has(id)) { s.goals.set(id, p); s.cast.push(id); } };
  for (const p of v.people) if (!p.out) put(p.id, wooDoor(p.id, g, b)); put(W.a, wooDoor(W.a, g, b));
  const P = v.plan; if (P && P.who && P.who !== W.k && s.goals.has(P.who)) { const to = wooDoor(P.to || W.k, g, b), a = s.goals.get(P.who); s.goals.set(P.who, { x: a.x + (to.x - a.x) * 0.42, y: a.y + (to.y - a.y) * 0.42, look: to, pace: 5 }); s.way = [a, to]; }
  s.houses = g.houses.filter(q => !q.ruined && s.cast.some(id => S._a.get(id)?.house === q.id && S._a.get(id).group === g.id)); return s;
}
// close by, before somebody's door: the host on the doorstep, the guest before him
function wooAtDoor(s, host, { guest = S.hero.id, more = [], come, op, block, met, say } = {}) {
  const g = S._g.get(s.g), T = wooStep(host, g), me = S.hero.id, spy = op === 'watch' && !met, walk = op === 'walk', put = (id, out, side, look) => { if (id && S._a.has(id) && !s.goals.has(id)) { const [x, y] = T.at(out, side); s.goals.set(id, { x, y, look }); s.cast.push(id); } };
  const H = { x: T.at(walk ? 6.6 : 1.5, walk ? -1.3 : 0)[0], y: T.at(walk ? 6.6 : 1.5, walk ? -1.3 : 0)[1] }, G = { x: T.at(6.4, 0)[0], y: T.at(6.4, 0)[1] };
  put(host, walk ? 6.6 : 1.5, walk ? -1.3 : 0, spy ? T.far(-6) : G);
  if (guest) put(guest, spy ? 15 : walk ? 6.6 : op === 'face' || op === 'squeeze' ? 5.2 : 6.4, spy ? -5 : walk ? 1.5 : 0, H);
  [...new Set(more)].filter(id => id && id !== host && id !== guest).forEach((id, i) => put(id, i ? 8.6 : 2.4, i ? -5 : -4.2, G)); // those it touches look on from the side
  if (block) put(me, 4.4, 3.4, G);
  if (come && guest) s.start.set(guest, T.far(20)); if (walk) s.start.set(host, { x: T.far(20).x + T.ny * 2, y: T.far(20).y - T.nx * 2 });
  return Object.assign(s, { low: STG_LOW, yaw: T.yaw, say });
}
/* --- the last evening --- */
function wooTable3(v, g, sun) {
  const W = S.hero.woo, k0 = `table${W.t0}`, was = WOT.set && WOT.set.key === k0 ? WOT.set.table : null, d = wooDoor(W.k, g), at = was || townSpot(g, d.x, d.y, 9, 34);
  const s = wooSet(k0, g, sun + 0.2, { low: { x: 0, y: 0.42, z: 0.9 }, near: 30, table: at }), said = WOO.stage === 'sum' ? WOO.beat : WOO.stage === 'fork' ? 2 : 0, P = k => wooPerson(v, k), rv = P('r'), front = { x: at.x, y: at.y + 20 };
  if (!at.yaw) at.yaw = [0, 0.5, -0.5, 1.1, -1.1, 3.14].map((q, i) => [q || 0.001, stageBlock(g, at, q, s.low, WOT_RUN) + i * 0.4]).sort((p, q) => p[1] - q[1])[0][0]; s.yaw = at.yaw;
  const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw), to = (x, z) => ({ x: at.x + x * cs + z * sn, y: at.y - x * sn + z * cs }), put = (id, x, z, look, sit) => { if (id && S._a.has(id) && !s.goals.has(id)) { s.goals.set(id, { ...to(x, z), look, pose: sit ? 'sit' : '' }); s.cast.push(id); } };
  const seat = (p, i) => winClamp(p.side, -3, 3) * WOT_STEP + (P('b').side === P('k').side ? (i ? 0.95 : -0.95) : 0), mid = to(0, 0);
  // the answer is given standing: with him, or away from him
  const answer = (p, i, yes) => { if (yes) put(p.id, WOT_RUN + (i ? 5.4 : 1.7), i ? 1.2 : 2.9, i ? to(WOT_RUN, 1.6) : to(WOT_RUN, 1.6)); else put(p.id, -WOT_RUN - (i ? 7 : 3.4), i ? 1.6 : 3, to(-WOT_RUN - 24, 9)); };
  const b = P('b'), k = P('k');
  if (said > 0) answer(k, 1, v.yes[1]); else put(k.id, seat(k, 1), -1.75, to(seat(k, 1), 9), 1);
  if (said > 1) answer(b, 0, v.yes[0]); else put(b.id, seat(b, 0), -1.75, to(seat(b, 0), 9), 1);
  put(W.a, WOT_RUN, said ? 1.6 : 0, said ? to(0, 5) : mid, !said); if (rv && !rv.out) put(rv.id, -WOT_RUN, 0, mid, 1);
  const f = P('f'), rest = g.members.filter(id => !s.goals.has(id) && id !== (f && f.id) && S._a.get(id)?.age >= 14 && !(rv && rv.id === id)), kin = rest.filter(id => S._a.get(id).house === S._a.get(W.k)?.house && S._a.get(W.k)?.group === g.id);
  s.extra = [f && f.id, ...kin, ...rest.filter(id => !kin.includes(id))].filter(Boolean).slice(0, 7); s.extra.forEach((id, i, L) => { const x = (i - (L.length - 1) / 2) * 2.7; if (S._a.has(id)) s.goals.set(id, { ...to(x, -5.4 - (i % 2) * 1.5), look: mid }); });
  s.pts = [to(-WOT_RUN - 2, 0), to(WOT_RUN + 2, 0)]; s.glow = at;
  const r = WOO.res, G = v.ph === 'talk' && !r ? v.talk : null; s.say = r ? wooWords(r.text, 0) : G && G.who ? wooWords(G.text, G.who) : WOO.stage === 'sum' && WOO.beat ? wooWords(WOO.beat > 1 ? v.says.b : v.says.k, WOO.beat > 1 ? W.b : W.k) : null;
  return s;
}
// planks on trestles, a bench behind, bowls, a jug, two candles
function wooTableMesh(at) {
  const T = THREE;
  if (!WOT.mesh) {
    const m = c => new T.MeshLambertMaterial({ color: c }), G = new T.Group(), wood = m(0xb98a55), dark = m(0x7a5736), linen = m(0xe9dfc6), red = m(0xa83c2c), clay = m(0xb0683f), wax = m(0xf0e2bd), add = (geo, mat, x, y, z) => { const o = new T.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; G.add(o); return o; }, L = WOT_RUN * 2 - 2.4;
    for (const z of [-0.62, 0, 0.62]) add(new T.BoxGeometry(L, 0.13, 0.58), wood, 0, 1.28, z);
    for (const x of [-L / 2 + 0.9, 0, L / 2 - 0.9]) for (const z of [-0.55, 0.55]) add(new T.BoxGeometry(0.16, 1.9, 0.16), dark, x, 0.3, z).rotation.x = z > 0 ? -0.22 : 0.22;
    add(new T.BoxGeometry(L, 0.12, 0.62), dark, 0, 0.62, -1.9); for (const x of [-L / 2 + 0.6, 0, L / 2 - 0.6]) add(new T.BoxGeometry(0.2, 1.4, 0.5), dark, x, -0.08, -1.9);
    for (const x of [-WOT_RUN, WOT_RUN]) add(new T.CylinderGeometry(0.42, 0.46, 1.3, 9), dark, x, 0, 0);
    add(new T.BoxGeometry(L - 1.6, 0.03, 1.0), linen, 0, 1.36, 0); for (const x of [-1, 1]) for (const k of [0, 0.42]) add(new T.BoxGeometry(0.2, 0.035, 1.01), red, x * (L / 2 - 1.05 - k), 1.362, 0); // a cloth with red ends
    const bowl = new T.CylinderGeometry(0.24, 0.14, 0.17, 9); for (let i = -3; i <= 3; i++) add(bowl, clay, i * WOT_STEP + 0.35, 1.43, -0.4 + (i % 2) * 0.12);
    add(new T.CylinderGeometry(0.17, 0.25, 0.6, 9), clay, -0.6, 1.64, 0.25); add(new T.SphereGeometry(0.36, 9, 6), m(0xc08a45), 0.9, 1.45, 0.2).scale.y = 0.55;
    for (const x of [-WOT_STEP * 1.5, WOT_STEP * 1.5]) add(new T.CylinderGeometry(0.07, 0.08, 0.42, 7), wax, x, 1.55, 0.3);
    WOT.mesh = G; V3.scene.add(G);
  }
  const G = WOT.mesh; G.visible = true; G.position.set(at.x, gh(at.x, at.y), at.y); G.rotation.y = at.yaw;
  const sn = Math.sin(at.yaw), cs = Math.cos(at.yaw); return [-1, 1].map(k => { const x = k * WOT_STEP * 1.5, z = 0.3; return [at.x + x * cs + z * sn, gh(at.x, at.y) + 1.76, at.y - x * sn + z * cs, 0.17]; });
}
/* --- how it ended --- */
function wooEndScene(v, g, sun) {
  const W = S.hero.woo, how = v.end.how, two = wooFeast(), me = S.hero.id, b = W.b, k = W.k, s = wooSet(`end:${how}`, g, sun - 0.05), put = (id, x, y, look, o) => { if (id && S._a.has(id) && !s.goals.has(id)) { s.goals.set(id, { x, y, look, ...o }); if (!o || !o.rest) s.cast.push(id); } };
  if (two) { // a wedding by the fire, his own or another's
    const f = s.fire = winFire(g), out = { x: f.x, y: f.y + 60 }, cold = how === 'cold' || how === 'rule', mine = two.includes(me);
    if (Math.hypot(g.home.x - 4.2 - f.x, g.home.y + 3.6 - f.y - 7) < 5) f.x += 5; // the young ones do not stand in the village's own pit
    put(two[0], f.x - (cold ? 4.5 : 1.7), f.y + 7, cold ? { x: f.x - 40, y: f.y + 20 } : out); put(two[1], f.x + 1.7, f.y + 7, out); if (!mine) put(me, f.x + 12, f.y + 10, f);
    const kin = S._a.get(k); if (kin && kin.group === g.id) put(k, f.x - 9, f.y + 3, f);
    g.members.filter(id => !s.goals.has(id) && S._a.get(id)?.age >= 12).slice(0, 14).forEach((id, i, L) => { const a = (198 + 144 * (i + 0.5) / L.length) * Math.PI / 180, q = i % 2 ? 16 : 12.5; put(id, f.x + Math.cos(a) * q * 1.2, f.y + Math.sin(a) * q * 0.8, f, { rest: 1 }); });
    return Object.assign(s, { low: STG_LOW });
  }
  // away from her door, alone or together
  const T = wooStep(S._a.get(b)?.group === g.id ? b : k, g), P = (o, d) => { const [x, y] = T.at(o, d); return { x, y }; }, go = { pace: 2.2 };
  s.h = how === 'run' ? 22.5 : sun + 0.5;
  if (how === 'run') { put(me, ...T.at(17, 1.3), T.far(60), go); put(b, ...T.at(18.6, -1.3), T.far(60), go); s.start.set(me, P(4, 1.3)); s.start.set(b, P(4.6, -1.3)); }
  else if (how === 'wait') { put(b, ...T.at(4, 0), P(6.4, 0)); put(me, ...T.at(6.4, 0), P(4, 0)); }
  else { put(b, ...T.at(1.5, 0), T.far(20)); put(k, ...T.at(1.2, -3.4), T.far(20)); put(me, ...T.at(15, 0), T.far(60), go); s.start.set(me, P(4, 0)); }
  return Object.assign(s, { low: STG_LOW, yaw: T.yaw });
}
/* --- what is said aloud, and by whom: «…», — говорит Имя; «…, — говорит Имя. — …»; вы --- */
function wooWords(text, def) {
  const W = S.hero.woo, names = new Map(), villages = new Set([...S._g.values()].map(g => g.name)), SAID = 'говор|спраш|отвеч|повтор|просит|смеётся|шепч|кивает'; if (WOT.set) for (const id of WOT.set.cast) if (S._a.has(id) && id !== S.hero.id) names.set(S._a.get(id).name, id); for (const id of W ? [W.b, W.k, W.r, W.f] : []) if (id && S._a.has(id)) names.set(S._a.get(id).name, id);
  const t = String(text || ''), all = [...t.matchAll(/«([^«»]{3,240})»/g)].filter(m => !villages.has(m[1])); if (!all.length) return null;
  for (const m of all) {
    const before = t.slice(Math.max(0, m.index - 42), m.index), after = t.slice(m.index + m[0].length, m.index + m[0].length + 46), aside = (m[1].match(/[,.!?…]? — ([^—]*?)\. — /) || m[1].match(/, — ([^—]*?), — /) || [])[1] || '', near = `${aside}|${(after.match(/^,? — ([^.«]*)/) || [])[1] || ''}|${(before.match(/([^.!?»]*):\s*$/) || [])[1] || ''}`;
    let id = /(^|[ |])вы([ |,.]|$)/i.test(near) && new RegExp(SAID).test(near) ? S.hero.id : 0; if (!id) for (const [n, q] of names) if (near.includes(n)) { id = q; break; }
    if (!id && all.length === 1 && def) id = def; if (!id) continue;
    let q = m[1].replace(/([!?…]) — [^—]*?\. — /g, '$1 ').replace(/,? — [^—]*?\. — /g, '. ').replace(/, — [^—]*?, — /g, ', ').replace(/\.\./g, '.').trim();
    if (q.length > 118) { const cut = q.slice(0, 118), e = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? ')); q = e > 24 ? cut.slice(0, e + 1) : `${cut.slice(0, cut.lastIndexOf(' '))}…`; } else if (/[.!?] /.test(q) && !/[.!?…]$/.test(q)) q += '.';
    return { id, text: q };
  }
  return null;
}
/* --- the page over it --- */
function wooTownHtml(v, hit) {
  const s = WOT.set; if (!s) return ''; const r = WOO.res, fx = r ? WOT.step && r.other ? r.other.fx : r.fx : [], moved = new Map(), P = id => v && v.people.find(p => p.id === id); for (const f of fx) if (f.who) { const id = wooPerson(v, f.who).id; moved.set(id, (moved.get(id) || 0) + f.to - f.from); }
  if (hit) { moved.set(wooPerson(v, 'b').id, hit[0]); moved.set(wooPerson(v, 'k').id, hit[1]); }
  const eve = v && v.ph === 'eve' && WOO.stage === 'play' && !r, aim = eve && v.plan ? v.plan.hit.map(h => wooPerson(v, h[0]).id) : [];
  return `<div class="wn-town"><svg class="wn-lines" aria-hidden="true"></svg>${s.cast.filter(id => S._a.has(id)).map(id => {
    const p = P(id), a = S._a.get(id), me = id === S.hero.id, d = moved.get(id) || 0, tag = eve && p ? 'button' : 'div', say = s.say && s.say.id === id ? `<q class="sg-say">${esc(s.say.text)}</q>` : '';
    return `<${tag} ${tag === 'button' ? `type="button" data-wo="pick:${id}"` : ''} class="wn-tok ${me ? 'wn-me' : 'wn-face'} ${say ? 'sg-lead' : ''} ${p && p.stand ? WIN_SIDE(p.side) : p && p.kind === 'r' ? 'no' : ''}${WOO.sel === id ? ' on' : ''}" data-tok="${id}">${say}<span class="wn-por">${wooPort(id, 'v')}</span>${aim.includes(id) ? `<span class="wn-aim" title="${esc(v.plan.text)}">${winSvg(v.plan.icon, 15)}</span>` : ''}${d ? `<span class="wn-hit ${WIN_SIDE(d)}">${d > 0 ? '▲' : '▼'}</span>` : ''}<strong>${me ? 'Вы' : esc(a.name)}</strong>${p && !me ? `<small>${esc(p.stand || p.role)}</small>` : ''}</${tag}>`;
  }).join('')}</div>`;
}
// the two roads in brief: where each of them stands now, and what he waits for
function wooRoads(v) {
  const one = k => { const p = wooPerson(v, k), to = v.need[k]; return `<section class="wo-mini ${WIN_SIDE(p.side)}"><header><strong>${esc(p.name)}</strong><span>${esc(p.stand)}</span></header><div class="wo-dots" role="img" aria-label="${esc(`${p.name}: ${p.stand}`)}">${[-3, -2, -1, 0, 1, 2, 3].map(q => `<i class="${q > p.top ? 'shut' : ''}${q >= to ? ' ok' : ''}"></i>`).join('')}<b class="wo-tok" data-id="${k}" style="--x:${p.side + 3}">${wooPort(p.id, k)}</b><em style="--x:${to + 2.5}">«да»</em></div><p>${p.want ? `${esc(p.want)}${p.done ? `. <b>${p.stuck ? v.truth ? 'Мешает то, что вы узнали' : 'Но что-то не пускает дальше' : 'Сделано'}</b>` : ''}` : 'Чего хочет, пока не знаете'}</p></section>`; };
  return `<div class="wo-minis">${one('b')}${one('k')}</div>`;
}
// one frame of the evening
function wooTownFrame(now) {
  const on = wooTownOn(); if (on !== WOT.on) { wooDraw(); if (!on) return; }
  const s = WOT.set; if (!on || !s) return;
  if (window.__winterFast && WOT.live && now - WTN.at < Math.max(300, WTN.cost * 4)) return;
  const el = wooRoot(), t = el.querySelector('.wn-town'), flames = V3.flameAt; if (WOT.mesh) WOT.mesh.visible = false;
  let mine = 0; if (s.table) { mine = V3.flameAt = [...(flames || []), ...wooTableMesh(s.table)]; V3.lamps = [[s.table.x, gh(s.table.x, s.table.y) + 2.2, s.table.y, 0.9]]; } // and the light of its candles
  try { townShow(now, s, winFree(el), t, `${s.key},${s.cast.length}`); } finally { if (V3.flameAt === mine) V3.flameAt = flames; V3.lamps = null; } // fires built anew in this very frame stay
  if (t && s.way) { const svg = t.querySelector('.wn-lines'); svg.innerHTML = `<polyline class="wn-way" points="${winPath(s.way[0], s.way[1])}"/>${svg.innerHTML}`; }
  WOT.live = true;
}
// the page has changed: who stands where now; another place is a cut, the same place is a walk
function wooTownDraw(v) {
  const was = WOT.on; WOT.on = wooTownOn(); document.body.classList.toggle('woo-town', WOT.on);
  if (WOT.on !== was) { winTownCam(WOT.on); if (WOT.on) { winTownReset(); WOT.set = null; WOT.g = 0; } else { wooTownOff(); } }
  if (!WOT.on) return false;
  const s = wooScene(v), old = WOT.set; if (!s) { WOT.on = false; wooTownOff(); winTownCam(false); document.body.classList.remove('woo-town'); return false; }
  WOT.live = false; WOT.set = s; const glide = old && (old.key === s.key || old.board && s.board);
  if (glide) { WTN.goals = s.goals; s.yaw = old.key === s.key ? old.yaw : s.yaw; } else { townCut(s); winSound(s.table || s.fire ? 'gather' : s.board ? 'owl' : 'door'); }
  return true;
}
function wooTownOff() { if (WOT.mesh) WOT.mesh.visible = false; if (V3.actors && WOT.set) for (const id of WOT.set.goals.keys()) V3.actors.delete(id); WOT.set = null; WOT.g = WOT.step = 0; winTownReset(); routineWorld = null; }
/* --- the panels, laid over the village: the same words as on the bare page (49-woo) --- */
const wooTone = fx => { const d = fx.reduce((n, f) => n + (f.who ? f.to - f.from : 0), 0); return d < 0 ? 'no' : d > 0 ? 'yes' : 'day'; };
const wooDark = () => !!WOT.set && !WOT.set.table && !WOT.set.fire && WOO.stage !== 'plan';
const wooAside = (html, cls = '') => `<main class="wn-main"><div class="wn-left"></div><aside class="wn-side ${cls}">${html}</aside></main>`;
function wooTownPage(v) {
  const st = WOO.stage, r = WOO.res;
  if (st === 'plan') return `${wooTownHtml(null)}${wooAside(wooPlanHtml(WOO.can), 'wo-page')}`;
  if (st === 'end' || v.ph === 'end') return `${wooTownHtml(null)}${wooAside(wooEndHtml(v), 'wo-page')}`;
  if (st === 'days') return `${wooTownHtml(null)}${wooHead(v)}<div class="wn-mid"><h1 class="wn-pass">Проходит пять дней</h1></div>`;
  if (st === 'fork') return `${wooTownHtml(v)}${wooAside(wooForkHtml(v), 'wo-page')}`;
  if (st === 'sum') {
    const n = WOO.beat, k = n > 1 ? 'b' : 'k', p = wooPerson(v, k), yes = v.yes[k === 'b' ? 0 : 1], b = v.yes[0] && v.yes[1];
    return `${wooTownHtml(v)}${wooHead(v)}<div class="wn-say ${n ? yes ? 'yes' : 'no' : ''}" aria-live="polite"><span class="wn-por">${wooPort(p.id, 's')}</span><div><h2>${n ? `${esc(p.name)}: ${yes ? 'да' : 'нет'}` : 'Все смотрят на двоих'}</h2><p>${n ? esc(v.says[k]) : `Сначала скажет ${esc(p.name)}.`}</p></div><button type="button" class="${n < 2 ? 'wn-mini' : 'wn-go'}" data-wo="sum" data-main>${n < 2 ? 'Дальше' : b ? 'Играть свадьбу' : v.yes[0] || v.yes[1] ? 'И что теперь?' : 'Уйти'}</button></div>`;
  }
  const G = v.ph === 'talk' && !r ? v.talk : null, eve = v.ph === 'eve' && !r, side = r ? wooResTown(v) : G ? wooTalkHtml(v) : v.ph === 'ask' ? wooAskTown(v) : wooSide(v);
  return `${wooTownHtml(v, G && G.hit)}${wooHead(v)}<main class="wn-main"><div class="wn-left"><div class="wn-top">
      ${eve ? `<div class="wn-plan"><span class="wn-por">${wooPort(v.plan ? v.plan.who : v.b, 'z')}</span><div><small>${v.plan ? 'Что задумали против вас на сегодня' : 'Сегодня вам никто не мешает'}</small><p>${v.plan ? `${winSvg(v.plan.icon)}<span><b>${esc(v.plan.text)}.</b> ${v.plan.hit.map(h => wooChip(v, h[0], h[1])).join(' ')}</span>` : '<span><b>Вечер ваш.</b></span>'}</p></div></div>` : ''}
      ${wooRoads(v)}${eve ? v.morning.map(t => `<p class="wn-news">${esc(t)}</p>`).join('') : ''}${v.truth && (eve || G) ? `<p class="wn-news wo-truth">${winSvg('key', 18)} <b>${esc(v.truth)}.</b></p>` : ''}
      </div></div><aside class="wn-side">${WOO.note ? `<p class="wn-news">${esc(WOO.note)}</p>` : ''}${side}${eve && !WOO.sel ? wooPast(v) : ''}</aside></main>`;
}
// what came of the deed; what the other side did meanwhile is told apart, where it happened
function wooResTown(v) {
  const r = WOO.res, o = r.other, two = WOT.step && o, fx = wooFx(v, two ? o.fx : r.fx);
  return `<article class="wn-res" aria-live="polite">${two ? `<small>${o.beat ? 'Вы опередили' : 'А в это время'}</small><p class="wn-text big">${esc(o.text)}</p>` : `<h2>${esc(r.title)}</h2><p class="wn-text">${esc(r.text)}</p>`}${fx ? `<ul class="wn-fx">${fx}</ul>` : ''}
    <button type="button" class="wn-go" data-wo="next" data-main>${o && !two ? 'А в это время…' : v.ph === 'over' ? v.even >= v.last ? 'К последнему вечеру' : 'К следующему вечеру' : 'Дальше'}</button></article>`;
}
function wooAskTown(v) {
  const q = v.ask; return `<div class="wn-who"><span class="wn-por">${wooPort(q.who, 'q')}</span><div><h2>${esc(q.name)}</h2></div></div><p class="wn-text big">${esc(q.text)}</p><div class="wn-acts">${q.opts.map(o => `<button type="button" class="wn-act" data-wo="act:${o.op}:0"><span class="wn-l">${esc(o.label)}</span></button>`).join('')}</div>`;
}
const wooPast = v => v.log.length ? `<h4>Прошлые вечера</h4><ol class="wo-past">${v.log.map(q => `<li>${esc(q.me)}${q.by ? `. <em class="${q.beat ? 'yes' : 'no'}">${esc(q.by)}: ${q.beat ? 'не вышло' : 'своё сделано'}</em>` : ''}</li>`).join('')}</ol>` : '';
