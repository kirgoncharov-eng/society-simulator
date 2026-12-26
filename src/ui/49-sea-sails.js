/* ---------- «За морем»: чужие паруса у нашего берега (правила — 58-sea-sails, экран моря — 49-sea) ---------- */
// They come to us: the way in, the talk on the sand, a raid in the fog, the way back. Their boats are drawn by 28-sea-boat;
// the guests are S.guests, bodies of another island, so they stand here as any villager does.
const SAIL_HOUR = { first: 15.2, trade: 11, hungry: 17.6, comb: 18.2, call: 12.4, gift: 13.6, guest: 14.4, peace: 10.6, seek: 13.2, three: 12.8, fair: 10.4, mid: 10.8, feud: 17.2 };
const SAIL_CAP = {
  first: 'К вашему берегу идёт чужой парус', trade: 'Лодка пришла в срок. Это уже само по себе новость', hungry: 'Лодка идёт медленно. На вёслах сидят те, кто смог', comb: 'В лодке кто-то стоит во весь рост', call: 'Знакомый парус. Но в лодке слишком тихо',
  gift: 'Лодка сидит в воде по самые борта', guest: 'Вам машут ещё с воды', peace: 'На весле белая тряпка. Гребут медленно и у всех на виду', raid: 'Туман. Вёсла. Огней не жгут', seek: 'Чужая лодка идёт вдоль берега, и с неё кого-то зовут',
  three: 'Слева парус. И справа парус', fair: 'Два паруса с двух сторон. Дети у воды раньше всех', mid: 'Обе лодки пришли. Гребут так, будто друг друга не видят', feud: 'Лодка идёт тяжело. Один борт у неё чёрный'
};
const sailMist = (a, b, k) => (innerHeight > innerWidth ? [a * 2.6, b * 2.3, k] : [a, b, k]); // a tall screen is seen from farther off
const sailNow = () => (S && S.sea && !S.sea.guest && S.sea.sail) || null;
// their boats: n of them side by side, `far` from the berth
function sailPoses(V, far, o = {}) {
  if (V.k === 'feud') o = { burnt: 1, ...o }; const u = seaDirOf(V.at), b = seaBerth(V.at), out = o.home ? 1 : -1;
  if (V.with) return seaTwo(V.at).map((P, i) => { const q = seaBerth(P), sd = i ? 1 : -1, wide = far * 0.3, w = { x: u.x - u.y * sd * 0.3, y: u.y + u.x * sd * 0.3 }; return { x: q.x + u.x * far - u.y * sd * wide, y: q.y + u.y * far + u.x * sd * wide, ang: far > 1 ? Math.atan2(w.y * out, w.x * out) : q.ang + sd * 0.1, p: 1, ...o }; }); // from two sides of the sea
  return Array.from({ length: V.boats }, (_, i) => ({ x: b.x + u.x * (far + i * 7) - u.y * i * 15, y: b.y + u.y * (far + i * 7) + u.x * i * 15, ang: far > 1 ? Math.atan2(u.y * out, u.x * out) : b.ang, p: 1, ...o }));
}
// those in them, while they are on the water
function sailAboard(s, now) {
  const G = SEA.sails.map((P, i) => { const g = seaBoatTwin(i); seaBoatPlace(P, now, g); return g; }), n = SEA.sails.length;
  (s.crew || []).forEach((id, i) => { if (!s.extra.has(id)) return; const P = SEA.sails[i % n], q = seaBoatSeat(P, i / n | 0, G[i % n]); s.goals.set(id, q); WTN.fig.set(id, { x: q.x, y: q.y }); const act = V3.actors && V3.actors.get(id); if (act) { act.x = q.x; act.z = q.y; act.walkMix = 0; act.yaw = Math.PI / 2 - P.ang; } });
}
// the way in: everybody comes down to the water; in a raid nobody knows yet
async function sailIn() {
  const V = sailNow(), raid = V.k === 'raid', u = seaDirOf(V.at), b = seaBerth(V.at), set = seaBase('sailin', raid ? 5.6 : SAIL_HOUR[V.k] - 0.4), B = seaBrink(V.at), me = S.hero.id; set.afar = 1; set.crew = S.guests.map(m => m.id);
  if (raid) set.h = Math.max(4.4, set.light.sunrise - 0.4); else {
    set.goals.set(me, { ...B.at(-5, 0), look: B.at(60, 0), pace: 7 }); set.start.set(me, B.at(-24, 4));
    seaFolk(set, [me]).slice(0, 10).forEach((id, i) => { const side = (i % 2 ? 1 : -1) * (6 + (i >> 1) * 3.2), row = -5 - (i * 7 % 3) * 1.7; set.goals.set(id, { ...B.at(row, side), look: B.at(60, side * 0.4), arm: /first|peace|three/.test(V.k) && i % 3 === 0, pose: /gift|guest|trade|fair/.test(V.k) && i % 3 === 1 ? 'cheer' : '', pace: 6 }); set.start.set(id, B.at(row - 22 - i * 2.4, side * 1.3)); });
  }
  await seaDark(true, 260); SEA.pose = null; SEA.mist = raid ? sailMist(30, 300, 0.5) : null; SEA.sails = sailPoses(V, 170, { sail: raid ? 0 : 1, row: raid ? 1 : 0, go: 1 }); seaCut(set); winSound(raid ? 'gather' : 'day');
  await seaPlay(raid ? 6200 : 7000, SAIL_CAP[V.k], t => {
    const e = 1 - (1 - t) * (1 - t), far = raid ? 150 - 118 * t : (1 - e) * 170, slow = V.k === 'hungry' || V.k === 'raid'; SEA.sails = sailPoses(V, far, { sail: raid || t > 0.82 ? 0 : 1, slack: slow ? 1 : 0, row: slow || t > 0.7 ? 1 : 0, go: t < 0.94, load: /trade|gift|peace|three|fair|mid/.test(V.k) ? 1 : 0 });
    const x = b.x + u.x * far, z = b.y + u.y * far; SEA.cam = raid ? { x, z, d: 58 - 8 * t, yaw: Math.atan2(u.x, u.y) + 0.55 - 0.3 * t, low: { x: 0, y: 0.26, z: 0.96 } } : V.with ? { x: b.x + u.x * (far * 0.35 - 6), z: b.y + u.y * (far * 0.35 - 6), d: 66 + far * 0.8, yaw: Math.atan2(u.x, u.y) + 0.2 - 0.3 * t, low: { x: 0, y: 0.3, z: 0.95 } } : { x: x - u.x * (12 + far * 0.1), z: z - u.y * (12 + far * 0.1), d: 74 - 16 * t, yaw: Math.atan2(-u.x, -u.y) + 0.6 - 0.35 * t, low: { x: 0, y: 0.32, z: 0.95 } };
  });
}
// and the way back
async function sailOut() {
  const V0 = sailNow(), V = { ...V0, boats: V0.with || V0.k === 'raid' && !V0.won ? 2 : 1 }, left = S.guests.map(m => m.id), run = SEA.run; if (!left.length || !seaIs3D()) { await seaDark(true, 260); return; }
  const I = S.sea.isles.find(q => q.id === V.isle) || {}, raid = V.k === 'raid', u = seaDirOf(V.at), b = seaBerth(V.at), set = seaBase('sailout', raid ? 6.6 : 8.4), P = V.at, load = V.give > 0 || V.robbed ? 1 : 0; set.afar = 1; set.crew = left;
  await seaDark(true, 260); SEA.pose = null; SEA.mist = raid ? sailMist(90, 620, 0.4) : null; if (!raid) { const B = seaBrink(P), me = S.hero.id; set.goals.set(me, { ...B.at(-3, 0), look: B.at(60, 0), pose: I.rel > 0 ? 'cheer' : '' }); seaFolk(set, [me]).slice(0, 8).forEach((id, i) => set.goals.set(id, { ...B.at(-5 - (i % 3) * 1.8, (i % 2 ? 1 : -1) * (5 + (i >> 1) * 3)), look: B.at(60, 0), pose: I.rel > 0.15 && i % 3 === 0 ? 'cheer' : '' })); }
  SEA.sails = sailPoses(V, 0, { load }); seaCut(set);
  await seaPlay(5200, raid ? 'Лодки уходят. Сидят они ниже, чем пришли' : V.with ? threeBye() : I.rel > 0.3 ? 'Парус видно долго. Руки видно ещё дольше' : I.rel < -0.05 ? 'Никто не машет. Парус уходит быстро' : 'Они уходят с утренним ветром', t => {
    const far = t * t * (1.6 - 0.6 * t) * 150; SEA.sails = sailPoses(V, far + 0.1, { home: 1, sail: t > 0.22 ? 1 : 0, row: t < 0.32 ? 1 : 0, go: t > 0.12, load }); SEA.cam = { x: b.x + u.x * far * 0.8, z: b.y + u.y * far * 0.8, d: (V.with ? 66 + far * 0.3 : 48) + 40 * seaEase(t), yaw: Math.atan2(-u.x, -u.y) - (V.with ? 0.1 : 0.6 - 0.3 * t), low: { x: 0, y: 0.31, z: 0.95 } };
  });
  if (SEA.run !== run) return; await seaDark(true, 320); SEA.sails = null;
}
/* --- the talk --- */
function sailSet(key, x, s) {
  const V = sailNow(), k = key.slice(5), g = S._g.get(s.g), me = S.hero.id, cast = seaCastOf(x), B = seaBrink(V.at), ours = id => id > 0, guests = S.guests.map(m => m.id), lead = cast[0]; s.cast = cast.slice(0, 3); s.lead = lead; s.h = SAIL_HOUR[k] || 12; SEA.sails = sailPoses(V, 0, { load: /trade|gift|peace/.test(k) ? 1 : 0 });
  if (k === 'captive') SEA.sails = []; // they left without him
  if (V.with) { SEA.sails = sailPoses(V, 0, { load: k === 'three' || k === 'word' ? 1 : 0 }); return threeSet(k, x, s, V, B); }
  if (k === 'table') { // before the hero's own door, at dusk
    s.h = s.light.sunset - 0.5; const a = S._a.get(me); if (V3.houseById.has(`${g.id}:${a.house}`)) {
      const T = wooStep(me, g), put = (id, out, side, look, o) => { const [px, py] = T.at(out, side); s.goals.set(id, { x: px, y: py, look, ...o }); return { x: px, y: py }; }, H = { x: T.at(2, 0)[0], y: T.at(2, 0)[1] }, W = put(lead, 5.4, 0, H); put(me, 2, 0, W);
      guests.filter(id => id !== lead).slice(0, 4).forEach((id, i) => put(id, 7.6 + (i >> 1) * 2.2, i % 2 ? -3.2 : 3.2, H)); cast.slice(1).filter(ours).forEach((id, i) => put(id, 4.4, i ? 4.6 : -4.4, W)); seaFolk(s, [me, ...cast]).slice(0, 5).forEach((id, i) => put(id, 3 + i * 1.3, (i % 2 ? 1 : -1) * (6.4 + i * 0.7), W)); s.yaw = T.yaw; s.near = 30; s.low = STG_LOW; return s;
    }
  }
  s.low = seaPhone() ? { x: 0, y: 0.6, z: 0.8 } : { x: 0, y: 0.4, z: 0.92 }; s.near = 34; s.yaw = [0.7, -0.7, 1.1, -1.1].map((q, i) => { const y = seaUp({ x: -B.u.x, y: -B.u.y }) + q; return [y, stageBlock(g, B.at(-7, 0), y, s.low) + i * 0.2]; }).sort((p, q) => p[1] - q[1])[0][0];
  if (k === 'raid') return sailRaidSet(s, V, B, x); if (k === 'drift') return seaDriftSet(s, x, V, B); const hero = B.at(-13.8, 0), cap = k === 'captive', soft = /gift|guest|trade/.test(k);
  s.goals.set(me, { ...hero, look: B.at(0, 0) }); s.goals.set(lead, { ...B.at(-9.2, 0), look: hero, pose: cap ? 'sit' : '' }); if (!cap) s.start.set(lead, B.at(0.6, 1));
  guests.filter(id => id !== lead).forEach((id, i) => s.goals.set(id, { ...B.at(-6.6 - (i % 2) * 1.5, (i % 2 ? 1 : -1) * (3.2 + (i >> 1) * 2.8)), look: hero, pose: (k === 'hungry' || k === 'feud') && i % 2 === 0 ? 'sit' : '' }));
  cast.filter(id => ours(id) && id !== lead).slice(0, 2).forEach((id, i) => { s.goals.set(id, { ...B.at(-12.8, i ? -3.8 : 3.8), look: B.at(-9.2, 0) }); s.start.set(id, B.at(-22, i ? -5 : 5)); });
  seaFolk(s, [me, ...cast]).slice(0, cap ? 9 : 12).forEach((id, i, L) => { const a = (i + 0.5) / L.length * 2 - 1; s.goals.set(id, { ...B.at(cap ? -12.5 - (1 - Math.abs(a)) * 4.4 : -12.6 - (i % 3) * 2.2 - (1 - Math.abs(a)) * 3.4, (a < 0 ? -1 : 1) * (cap ? 3 : 5.6) + a * (cap ? 6 : 8)), look: B.at(-9.2, 0), arm: (k === 'first' || k === 'peace' || cap) && i % 2 === 0, pose: soft && i % 4 === 1 ? 'cheer' : '' }); });
  s.pts = [B.at(3, -4), B.at(3, 4), B.at(-15, 0)]; if (k === 'first' && s.h < 17) s.h = 15.6; const sought = k === 'seek' && cast.find(ours); if (sought) { s.goals.delete(sought); s.start.delete(sought); s.cast = s.cast.filter(id => id !== sought); } // he is in the field and does not hear yet
  s.after = opt => {
    if (sought && opt !== 'c' && S._a.has(sought)) { s.goals.set(sought, { ...B.at(-10.6, 1.5), look: B.at(-9, 0), pose: 'cheer' }); s.start.set(sought, B.at(-26, 4)); WTN.fig.set(sought, B.at(-26, 4)); s.goals.set(lead, { ...B.at(-9, 0), look: B.at(-10.6, 1.5) }); s.cast = [lead, sought, ...s.cast.filter(id => id !== lead)].filter(id => s.goals.has(id)).slice(0, 3); }
    const stay = V.stay.length; if (k === 'first' && opt === 'a') s.goals.set(me, { ...B.at(-9.2, 2), look: B.at(-9.2, 0), pose: 'cheer' }); if (k === 'comb' && opt === 'a') { s.goals.set(me, { ...B.at(-6.4, 1.1), look: B.at(-20, 0), pose: 'cheer' }); s.goals.set(lead, { ...B.at(-6.4, -1.1), look: B.at(-20, 0) }); for (const [id, q] of s.goals) if (id !== me && id !== lead) q.pose = 'cheer'; }
    if (k === 'hungry' && opt === 'a' || stay > 1) guests.forEach((id, i) => s.goals.set(id, { ...B.at(-11 - i * 1.4, 2.6 + i * 2), look: B.at(-24, 0) })); if (k === 'first' || k === 'peace') for (const [, q] of s.goals) if (opt !== 'c' && opt !== 'd') q.arm = false;
  }; return s;
}
// before dawn: two boats in the fog, our people on the sand
function sailRaidSet(s, V, B, x) {
  const me = S.hero.id, lead = s.lead, men = seaFolk(s, [me, lead]).map(id => S._a.get(id)).filter(m => m.age >= 17 && m.age < 58).sort((p, q) => q.energy - p.energy).slice(0, 11), hero = B.at(-9, 0), foe = S.guests.slice(), body = new Map([...men, S._a.get(lead)].filter(Boolean).map(m => [m.id, m]));
  s.h = Math.max(4.6, s.light.sunrise - 0.1); SEA.mist = sailMist(34, 190, 0.55); SEA.sails = sailPoses(V, 40, { row: 1, go: 0 }); s.crew = foe.map(m => m.id); s.goals.set(me, { ...hero, look: B.at(60, 0), arm: true }); s.goals.set(lead, { ...B.at(-9.6, 3), look: hero }); s.start.set(lead, B.at(-28, 9));
  men.forEach((m, i) => { const side = (i % 2 ? 1 : -1) * (5.4 + (i >> 1) * 2.7); s.goals.set(m.id, { ...B.at(-10.5 - (i % 3) * 1.6, side), look: B.at(60, side * 0.5), arm: true }); s.start.set(m.id, B.at(-24 - i, side * 1.3)); }); s.pts = [B.at(-10, -6), B.at(-10, 6), B.at(16, 0)]; s.near = 40;
  s.yaw = [0.3, -0.3, 0.55, -0.55].map((q, i) => { const y = seaUp({ x: -B.u.x, y: -B.u.y }) + q; return [y, stageBlock(S._g.get(s.g), B.at(-10, 0), y, s.low) + i * 0.2]; }).sort((p, q) => p[1] - q[1])[0][0]; s.low = seaPhone() ? { x: 0, y: 0.58, z: 0.81 } : { x: 0, y: 0.34, z: 0.94 };
  s.after = opt => { // what the sand looks like when it is over
    s.crew = null; SEA.sails = sailPoses({ ...V, boats: 2 }, 0.1, { load: V.robbed ? 1 : 0 }); SEA.mist = sailMist(60, 520, 0.4); s.h = s.light.sunrise + 0.9; const won = V.won, fell = new Set((V.fell || []).map(q => q.id)); for (const id of fell) if (body.has(id)) s.extra.set(id, body.get(id));
    foe.forEach((m, i) => { const side = (i % 2 ? 1 : -1) * (2.4 + (i >> 1) * 3); if (won) s.goals.set(m.id, m.id === V.cap ? { ...B.at(-5.4, 0.8), look: B.at(-12, 0), pose: 'sit' } : V.dead.includes(m.id) ? { ...B.at(-6.6, -4.6), look: B.at(-20, 0), pose: 'fallen' } : { ...B.at(1 + (i % 2), side), look: B.at(40, side), pace: 9 }); else s.goals.set(m.id, { ...B.at(opt === 'd' && !V.robbed ? -5 - (i % 2) * 1.4 : -4 - (i % 3) * 2.2, side), look: B.at(-22, side), arm: V.robbed ? i % 2 === 0 : false, load: V.robbed && i % 2 ? 'food' : '' }); });
    let k = 0; for (const [id, q] of s.goals) { if (id < 0) continue; if (fell.has(id)) s.goals.set(id, { ...B.at(-8 - k * 1.8, k++ ? 5.6 : -5.2), look: B.at(-20, 0), pose: 'fallen' }); else if (opt === 'c') s.goals.delete(id); else if (won) q.pose = k++ % 2 ? 'cheer' : ''; else if (V.robbed) { const [ox, oy] = [q.x - B.w.x, q.y - B.w.y]; s.goals.set(id, { ...q, x: B.w.x + ox * 1.35, y: B.w.y + oy * 1.35, look: B.at(-6, 0), arm: false }); } else q.arm = false; }
    if (opt === 'c') { s.goals.set(me, { ...B.at(-26, 5), look: B.at(-5, 0) }); s.pts = [B.at(-8, -6), B.at(-8, 6), B.at(4, 0)]; } s.cast = s.cast.filter(id => s.goals.has(id)); WTN.fit = '';
  }; return s;
}
