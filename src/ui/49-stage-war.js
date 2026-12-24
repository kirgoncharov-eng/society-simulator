/* ---------- Битвы и набеги на глазах: the war of the hero's village is seen on the ground (docs/HERO.md) ---------- */
// A battle or a ransom the chronicle tells (49-life gives the moment) is played where it happened: the band comes to the
// houses, the two sides meet, somebody falls, one side runs; only then the card with the words opens. The chief's own
// questions («идти на соседей?», «на вас собирают войско») are asked before armed people too.
// Only the show. Who came, who defended, who fell and who was led away are read from the world; nobody is named who was
// not there. The fallen are no longer people of the world: figures without a name stand in for them, and for messengers.
const WAR_ROW = 5, WAR_MAX = 10;
const warDead = (e, G) => Object.values(S.shades || {}).filter(q => q.why === 'war' && q.died === e.t && q.group === G.name);
const warDid = (o, e, re) => (o.bio || []).some(b => b[0] === e.t && re.test(b[1]));
const warAble = (g, no = []) => g.members.map(id => S._a.get(id)).filter(o => o && o.id !== S.hero.id && !no.includes(o.id) && o.age >= 16 && o.age < 62 && !o.captive && !o.thrall && !o.car);
// what the event shows; null: the card opens as it always did
function warMoment(e) {
  const [A, B] = (e.gs || []).map(id => S._g.get(id)), me = S._a.get(S.hero.id), who = e.who || []; if (!A || !B || !me || e.causes || A.dead || B.dead || !A.home || !B.home) return null;
  const near = id => id !== me.id && (id === me.spouse || [me.mother, me.father].includes(id) || S._a.get(id)?.mother === me.id || S._a.get(id)?.father === me.id || !!(me.bonds || {})[id]), x = { id: `life${e.id}`, k: 'life', type: e.type, title: e.text || '', label: new Map() };
  if (e.type === 'ransom') {
    const home = me.group === A.id ? A : B, L = home === A ? who[0] : who[1]; x.place = home.id; x.war = { A: A.id, B: B.id, pay: 1 }; x.cast = [L].filter(id => id !== me.id && S._a.has(id)); if (x.cast.length) x.label.set(L, home.leader === L ? 'вождь' : ''); return x;
  }
  // the last name is the chief of the defenders; he may have fallen, or be the only one who is not of the band
  const last = who[who.length - 1], lost = S.shades && S.shades[last], LB = who.length > 1 && (S._a.has(last) ? S._a.get(last).group !== A.id : lost && lost.group === B.name) ? last : 0, band = who.filter(id => id !== LB && S._a.has(id));
  const def = B.members.map(id => S._a.get(id)).filter(o => o && !band.includes(o.id) && warDid(o, e, /^battle[LW]$/)).map(o => o.id), T = e.text || '';
  const W = x.war = { A: A.id, B: B.id, win: /берёт верх|наголову разбивает/.test(T), rout: /наголову разбивает|обращают в бегство/.test(T), food: /уносит/.test(T), burnt: /дом сожжён/.test(T) ? (S.ruins || []).find(r => r.cause === 'burnt' && r.t === e.t && r.name === B.name) || null : null, band, def, LB: S._a.has(LB) ? LB : 0, LA: band.includes(A.leader) ? A.leader : band[0], fellA: warDead(e, A).length, fellB: warDead(e, B).length, led: S.agents.filter(o => o.captive && o.captive.t === e.t && o.captive.from === B.id).map(o => o.id) };
  x.place = B.id; x.cast = [...new Set([W.LA, W.LB, ...W.led.slice(0, 2), ...band.concat(def).filter(near).slice(0, 2)])].filter(id => id && id !== me.id && S._a.has(id)).slice(0, 5);
  for (const id of x.cast) x.label.set(id, W.led.includes(id) ? `в плену` : id === W.LA ? 'ведёт войско' : id === W.LB && B.leader === id ? 'вождь' : warDid(S._a.get(id), e, /^wounded$/) ? sexW(S._a.get(id), 'ранен', 'ранена') : '');
  return x;
}
// for the card, on a phone too: who of his own village did not come back
function warLosses(e) {
  const g = e.type === 'battle' && !e.causes && S._g.get(heroA().group); if (!g) return '';
  const say = (L, one) => !L.length ? '' : L.length === 1 ? `${sexW(L[0], one[0], one[1])} ${L[0].name}` : `${one[2]}: ${L.map(q => q.name).join(', ')}`;
  return [say(warDead(e, g), ['Погиб', 'Погибла', 'Погибли']), say(g.members.map(id => S._a.get(id)).filter(o => o && o.id !== S.hero.id && warDid(o, e, /^wounded$/)), ['ранен', 'ранена', 'ранены'])].filter(Boolean).join('; ').replace(/^./, c => c.toUpperCase());
}
// who stands before the chief when he is asked about a war
function warCast(x) {
  const g = S._g.get(S._a.get(S.hero.id).group); if (!g) return [];
  if (x.k === 'war') return warAble(g).sort((p, q) => (q.job === 'guard') - (p.job === 'guard') || Math.abs(p.age - 22) - Math.abs(q.age - 22)).slice(0, 3).map(o => o.id);
  return warAble(g).sort((p, q) => (q.status || 0) - (p.status || 0)).slice(0, 2).map(o => o.id);
}
/* --- the ground --- */
const warWay = (g, o) => { const dx = o && o.home ? o.home.x - g.home.x : 0, dy = o && o.home ? o.home.y - g.home.y : 1, d = Math.hypot(dx, dy) || 1; return { x: dx / d, y: dy / d }; };
// where the houses stand close together: the banner may be far from them
function warHeart(g) {
  const L = g.houses.filter(o => !o.ruined); if (!L.length) return g.home; const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y), m = L.map(o => [L.reduce((w, q) => w + Math.min(60, d(o, q)), 0) + d(o, g.home) * 0.3, o]).sort((p, q) => p[0] - q[0])[0][1], K = L.filter(o => d(o, m) < 34);
  return { x: K.reduce((w, o) => w + o.x, 0) / K.length, y: K.reduce((w, o) => w + o.y, 0) / K.length };
}
// open ground on the side the enemy comes from; u may turn a little to the side where there is room to come
function warField(g, u, burnt) {
  let best = null, bw = 1e9; const H = warHeart(g);
  const hs = g.houses.filter(o => !o.ruined), pole = { x: g.home.x + 5.5, y: g.home.y + 4.5 }, hard = [...hs, ...(g.site && g.site.x != null ? [g.site] : []), ...(S.ruins || []).flatMap(r => Math.hypot(r.x - H.x, r.y - H.y) < 90 ? r.houses || [] : [])];
  for (const t of [0, -0.5, 0.5, -1, 1, -1.5, 1.5]) for (let r = 12; r <= 62; r += 5) {
    const v = { x: u.x * Math.cos(t) - u.y * Math.sin(t), y: u.x * Math.sin(t) + u.y * Math.cos(t) }, c = { x: H.x + v.x * r, y: H.y + v.y * r }; let w = Math.abs(t) * 7; const h0 = gh(c.x, c.y);
    for (let a = -14; a <= 32; a += 4.6) for (const b of [-8, 0, 8]) { const x = c.x + v.x * a - v.y * b, y = c.y + v.y * a + v.x * b, h = gh(x, y), k = a > 14 ? 0.4 : 1; w += h < WATER_Y + 0.8 ? 26 * k : Math.max(0, Math.abs(h - h0) - 1.2) * 1.6 * k; if (isPointInsideBuilding3D(x, y, 0.8)) w += 9 * k; }
    // the houses are right behind the defenders, and nothing is underfoot
    for (const o of hard) for (const a of [-7, 1, 9]) w += Math.max(0, 13 - Math.hypot(o.x - c.x - v.x * a, o.y - c.y - v.y * a)) * 3; if (burnt) w += Math.abs(Math.hypot(burnt.x - c.x, burnt.y - c.y) - 24) * 0.6; w += Math.abs(Math.min(60, ...hs.map(o => Math.hypot(o.x - c.x, o.y - c.y))) - 18) * 0.8;
    for (const o of [...(g.builds || []), pole]) for (const a of [-6, 2, 10]) w += Math.max(0, 9 - Math.hypot(o.x - c.x - v.x * a, o.y - c.y - v.y * a)) * 3;
    if (w < bw) { bw = w; best = { ...c, u: v }; }
  }
  return best;
}
// a figure without a name: a messenger, or one who did not come back
function warExtra(s, g, o = {}) {
  const L = s.extra || (s.extra = new Map()), like = S.agents.find(a => a.group === g.id && a.age > 18) || S.agents[0], id = -7001 - L.size; L.set(id, { ...like, id, name: '', role: '', job: '', war: null, car: 0, load: 0, captive: null, thrall: null, house: null, shelter: null, siteTrip: null, wc: 0, spouse: null, ...o }); return id;
}
/* --- the scenes --- */
function warSet(x) {
  const me = S.hero.id, light = SIM.daylightHours(S.tick), g = S._g.get(x.place || S._a.get(me).group), s = { key: `war.${x.k === 'life' ? x.type : x.k}`, g, h: 12, light, goals: new Map(), start: new Map(), fire: null, yaw: 0, low: STG_LOW, cast: stageCast(x), crowd: true, near: 34 };
  return x.k !== 'life' ? warAsk(x, s) : x.type === 'ransom' ? warRansom(x, s) : warBattle(x, s);
}
// from the side, and from where the enemy came: both lines are seen, and the houses behind the defenders
function warEye(s, c, u) { const base = Math.atan2(u.x, u.y); s.yaw = [58, -58, 72, -72, 45, -45, 90, -90].map(q => base + q * Math.PI / 180).map((q, i) => [q, stageBlock(s.g, c, q, s.low, 9) + i * 0.25 + (Math.cos(q) < -0.2 ? 1.2 : 0)]).sort((p, q) => p[1] - q[1])[0][0]; }
function warBattle(x, s) {
  const W = x.war, A = S._g.get(W.A), g = s.g, me = S.hero.id, mine = S._a.get(me).group, c = warField(g, warWay(g, A), W.burnt), u = c.u, P = (a, b, o) => ({ x: c.x + u.x * a - u.y * b, y: c.y + u.y * a + u.x * b, ...o }), east = P(60, 0), west = P(-60, 0);
  s.h = s.light.sunrise + 0.7; warEye(s, c, u); // raiders come at dawn
  // the lines: those who are named stand in the first row, in the middle
  const line = (L, dead, G) => { const all = [...L].sort((p, q) => (x.cast.includes(q) || q === me) - (x.cast.includes(p) || p === me)).slice(0, WAR_MAX - Math.min(3, dead)); for (let i = 0; i < Math.min(3, dead); i++) all.splice(1 + i * 2, 0, warExtra(s, G, { fell: 1 })); return all; };
  const at = (i, n) => { const row = (i / WAR_ROW) | 0, m = Math.min(WAR_ROW, n - row * WAR_ROW), k = i % WAR_ROW; return [row, ((k % 2 ? 1 : -1) * Math.ceil(k / 2) + (m % 2 ? 0 : 0.5)) * 3.5 + row * 1.2]; };
  const def = W.def.length ? W.def.slice() : warAble(g).slice(0, 4).map(o => o.id); if (W.LB && !def.includes(W.LB)) def.unshift(W.LB);
  const LA = line(W.band, W.fellA, A), LB = line(def, W.fellB, g), all = [[LA, 1, west], [LB, -1, east]], put = (id, p) => s.goals.set(id, { arm: true, load: 0, ...p });
  for (const [L, d, look] of all) L.forEach((id, i) => { const [row, b] = at(i, L.length); s.start.set(id, P(d > 0 ? 34 + row * 3.4 + i % 3 : -17 - row * 3, b * 0.8)); put(id, P(d * (7 + row * 3.4), b, { look, pace: d > 0 ? 7.6 : 4 })); });
  // those who do not fight run home; the hero, if he is not in the line, looks on from the houses
  const rest = g.members.filter(id => !s.goals.has(id) && id !== me && S._a.has(id) && !W.led.includes(id)).slice(0, 8); rest.forEach((id, i) => { const d = winDoor(id); if (!d) return; const t = Math.min(1, 15 / (Math.hypot(d.x - c.x, d.y - c.y) || 1)); s.start.set(id, { x: c.x + (d.x - c.x) * t + i % 3 * 2, y: c.y + (d.y - c.y) * t + (i % 4) * 2 }); s.goals.set(id, { ...d, in: true, pace: 9 }); });
  if (!s.goals.has(me) && mine === g.id) s.goals.set(me, P(-15, 8.5, { look: P(0, 0) }));
  W.led.forEach((id, i) => { s.start.set(id, P(-13, -5 - i * 2)); s.goals.set(id, P(-12.6, -5 - i * 2, { look: east })); });
  const us = mine === A.id, nm = G => `«${G.name}»`, box = (a, b) => [P(a, -7), P(a, 7), P(b, -7), P(b, 7)], alive = id => !s.extra || !s.extra.has(id);
  const clash = () => { for (const [L, d, look] of all) L.forEach((id, i) => { const [row, b] = at(i, L.length); put(id, P(d * (1.9 + row * 3.1), b + (d < 0 ? 0.5 : 0), { look, pace: 8, pose: 'fight' })); }); };
  const fall = k => { for (const [L, d] of all) L.filter(id => !alive(id)).forEach((id, i) => { if (i % 2 === k) { const p = s.goals.get(id); s.goals.set(id, { x: p.x, y: p.y, pose: 'fallen', pace: 9 }); } }); };
  const end = () => {
    fall(0); fall(1); const won = W.win ? LA : LB, lost = W.win ? LB : LA, d = W.win ? 1 : -1;
    lost.filter(alive).forEach((id, i) => { const [, b] = at(i, lost.length); if (W.win && (id === W.LB || id === me)) put(id, P(-12.5 - (i % 2) * 2, id === me ? 5 : -1.5, { look: P(4, 0), pace: 7, arm: false })); else if (W.win) s.goals.set(id, { ...(winDoor(id) || P(-40, b)), in: true, away: true, load: 0, pace: W.rout ? 12 : 9.5, arm: true }); else put(id, P(id === W.LA || id === me ? 21 + i : 52 + i * 2, b, { pace: W.rout ? 12 : 9, look: P(90, b), away: true })); });
    won.filter(alive).forEach((id, i) => { const [row, b] = at(i, won.length), haul = W.win && W.food && i > 0 && i < 6 && id !== me; put(id, P(haul ? 9 + i * 2.6 : d * -0.6 - d * row * 2.6 * -1, haul ? b * 0.6 : b, haul ? { load: 'food', pace: 3, look: P(70, b) } : { pose: 'cheer', look: d > 0 ? west : east, pace: 6 })); });
    W.led.forEach((id, i) => s.goals.set(id, P(11 + i * 2.4, -3.4, { look: P(70, 0), pace: 3.4 })));
  };
  const ours = us === W.win; // whose day it was
  s.beats = [
    { t: 0, cap: us ? `Ваши подходят к деревне ${nm(g)}` : `Войско ${nm(A)} идёт к вашим домам`, frame: box(-15, 27), sound: 'march' },
    { t: 4.4, cap: us ? 'Навстречу выходят защитники' : 'Сошлись у крайних домов', frame: box(-9, 9), run: clash, sound: 'clash' },
    { t: 6.4, run: () => fall(0), sound: 'clash' }, { t: 7.9, run: () => fall(1), sound: 'clash' },
    { t: 9, cap: W.win ? (us ? 'Ваши взяли верх' : 'Строй сломан: защитники бегут') : us ? 'Не вышло: ваши отступают' : 'Отбились!', frame: box(-16, 18), run: end, sound: ours ? 'yes' : 'no' },
    { t: 12.2, last: 1 }
  ];
  return s;
}
// they pay and are left in peace: the sacks go from hand to hand by the fire
function warRansom(x, s) {
  const W = x.war, A = S._g.get(W.A), B = S._g.get(W.B), g = s.g, we = g === B, u = warWay(g, we ? A : B), c = warField(g, u), v = c.u, P = (a, b, o) => ({ x: c.x + v.x * a - v.y * b, y: c.y + v.y * a + v.x * b, ...o }), me = S.hero.id, L = x.cast[0]; s.h = 13; warEye(s, c, v);
  const men = [0, 1, 2].map(() => warExtra(s, A)), own = warAble(g, x.cast), carry = own.slice(0, 3).map(o => o.id), rest = own.slice(3, 11).map(o => o.id), side = [0, -3.4, 3.4];
  if (L) s.goals.set(L, P(-4, -1.6, { look: P(8, 0) })); s.goals.set(me, P(-4, L ? 2 : 0, { look: P(8, 0) })); rest.forEach((id, i) => s.goals.set(id, P(-10 - (i % 2) * 2.4, (i - (rest.length - 1) / 2) * 2.6, { look: P(4, 0) })));
  const box = (a, b) => [P(a, -7), P(a, 7), P(b, -7), P(b, 7)];
  if (we) {
    s.tags = [[men[0], `Гонцы «${A.name}»`]];
    men.forEach((id, i) => { s.start.set(id, P(30 + i, side[i])); s.goals.set(id, P(6.4 + (i ? 1.4 : 0), side[i], { arm: true, look: P(-20, 0), pace: 6 })); }); carry.forEach((id, i) => { s.start.set(id, P(-19 - i, side[i])); s.goals.set(id, P(-7.4, side[i] * 1.5, { look: P(8, 0), load: 'food', pace: 3 })); });
    s.beats = [{ t: 0, cap: `Гонцы «${A.name}» ждут ответа`, frame: box(-11, 14), sound: 'march' },
      { t: 4, cap: 'Мешки выносят из общего амбара', run: () => carry.forEach((id, i) => s.goals.set(id, P(3.4, side[i], { look: P(20, 0), load: 'food', pace: 4 }))), sound: 'day' },
      { t: 7.6, cap: 'Уходят. Войны не будет', run: () => { carry.forEach((id, i) => s.goals.set(id, P(1.5, side[i], { look: P(20, 0) }))); men.forEach((id, i) => s.goals.set(id, P(19 + i * 2, side[i] * 0.7, { arm: true, load: 'food', look: P(60, 0), pace: 3.4 }))); }, sound: 'day' }, { t: 10.6, last: 1 }];
  } else {
    carry.forEach((id, i) => { s.start.set(id, P(32 + i * 2, side[i])); s.goals.set(id, P(4 + i, side[i], { arm: true, load: 'food', look: P(-20, 0), pace: 5.4 })); }); men.forEach(id => s.extra.delete(id));
    s.beats = [{ t: 0, cap: 'Ваши идут домой с чужим зерном', frame: box(-11, 16), sound: 'march' }, { t: 5.6, cap: 'Взяли без боя', run: () => { carry.forEach((id, i) => s.goals.set(id, P(4 + i, side[i], { arm: true, pose: 'cheer', look: P(-20, 0) }))); }, sound: 'yes' }, { t: 8.4, last: 1 }];
  }
  return s;
}
// the chief is asked: his own young ones by the fire, or armed messengers in the middle of the village
function warAsk(x, s) {
  const g = s.g, O = S._g.get(x.g2), me = S.hero.id, own = warAble(g, s.cast), look = {};
  if (x.k === 'war') {
    const f = s.fire = winFire(g), men = [...s.cast, ...own.filter(o => o.age < 45).slice(0, 4).map(o => o.id)]; s.h = s.light.sunset - 0.05; s.goals.set(me, { x: f.x + 7.5, y: f.y + 4, look: f }); look.x = f.x + 7.5; look.y = f.y + 4;
    men.forEach((id, i) => s.goals.set(id, { x: f.x - 6 - (i % 3) * 2.2, y: f.y + 5.5 - i * 2.7, look, arm: true })); own.filter(o => !men.includes(o.id)).slice(0, 8).forEach((o, i, L) => { const a = (232 + 96 * (i + 0.5) / L.length) * Math.PI / 180; s.goals.set(o.id, { x: f.x + Math.cos(a) * 19, y: f.y + Math.sin(a) * 14, look: f }); });
    s.after = () => { const w = S.wars.find(w => w.att === g.id && w.def === x.g2); if (!w) { for (const id of men) if (s.goals.has(id)) s.goals.set(id, { ...s.goals.get(id), arm: false }); return; } const u = warWay(g, O), c = { x: f.x + u.x * 34, y: f.y + u.y * 34 }; men.concat(w.fighters.includes(me) ? [me] : []).filter(id => id === me || w.fighters.includes(id)).forEach((id, i) => { const lead = id === me || s.cast.includes(id); s.goals.set(id, { x: f.x + u.x * (lead ? 15 + i * 2 : 40) - u.y * (i % 3 - 1) * 3, y: f.y + u.y * (lead ? 15 + i * 2 : 40) + u.x * (i % 3 - 1) * 3, look: c, arm: true, pace: 5 }); }); };
    return s;
  }
  const c = warField(g, warWay(g, O)), u = c.u, P = (a, b, o) => ({ x: c.x + u.x * a - u.y * b, y: c.y + u.y * a + u.x * b, ...o }); s.h = 11; warEye(s, c, u);
  const men = [0, 1, 2, 3].map(() => warExtra(s, O)); s.goals.set(me, P(-3.4, 0, { look: P(10, 0) })); s.cast.forEach((id, i) => s.goals.set(id, P(-6, i ? 4 : -4, { look: P(10, 0) })));
  men.forEach((id, i) => { s.start.set(id, P(22 + i, (i - 1.5) * 3)); s.goals.set(id, P(i ? 7 : 4.6, [0, -3.4, 3.4, 0.6][i], { look: P(-20, 0), arm: true, pace: 6 })); }); own.slice(0, 8).forEach((o, i, L) => s.goals.set(o.id, P(-10.5 - (i % 2) * 2.2, (i - (L.length - 1) / 2) * 2.7, { look: P(10, 0) }))); s.pts = [P(9, -4), P(9, 4), P(-12, 0)]; s.tags = [[men[0], `Гонцы «${O.name}»`]];
  s.after = () => { const paid = !S.wars.some(w => w.att === x.g2 && w.def === g.id); men.forEach((id, i) => s.goals.set(id, P(17 + i * 2.2, (i - 1.5) * 1.8, { away: true, look: P(70, 0), arm: true, load: paid && i ? 'food' : null, pace: paid ? 3.4 : 6 }))); };
  return s;
}
/* --- the film: the beats follow each other, then the card opens --- */
function stageBeats(now) {
  const s = STG.set; if (!s || !s.beats) return; const F = STG.film || (STG.film = { t: 0, i: 0, at: now }); if (F.done) return;
  F.t += Math.min(window.__winterFast ? 0.6 : 0.12, Math.max(0, (now - F.at) / 1000)); F.at = now; const all = F.skip || reduce || (window.__winterFast && window.__winterFast !== 'film');
  while (F.i < s.beats.length && (all || s.beats[F.i].t <= F.t)) {
    const b = s.beats[F.i++]; if (b.run) b.run(); if (b.frame) s.frame = b.frame; if (b.sound && (!all || F.i === s.beats.length - 1)) winSound(b.sound);
    if (b.cap) { const el = document.querySelector('#stage .sg-cap b'); if (el) { el.textContent = b.cap; el.parentElement.classList.remove('in'); void el.parentElement.offsetWidth; el.parentElement.classList.add('in'); } }
    if (b.last) { F.done = true; document.body.classList.remove('stage-film'); stageDraw(); }
  }
}
document.addEventListener('click', ev => { if (ev.target.closest && ev.target.closest('[data-stage-skip]') && STG.film) STG.film.skip = true; });
