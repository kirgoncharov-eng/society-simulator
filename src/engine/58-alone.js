/* ---------- Сам по себе ----------
   Found by a check that counted years without a scene: a hero who had left his village (the game itself offers him «Уйти и
   жить самим по себе») lived on for a year and a half, or for all the nine years he had left, and was asked nothing. The
   most romantic button of the game led to its emptiest part.
   Now a life without a village is a life. The hero has a camp (S.hero.alone): he meets the people of this island who have
   nowhere to go either, hears from the village he left, winters, goes hungry, sees carts go by; he may be taken in, go home,
   or gather three others and raise a village of his own (58-scenes-alone has what is asked).
   The people are the world's own: those without a village, or at odds with their chief. Who has joined him walks and
   feeds where he does and is not drawn away by the first neighbour (60-step, interact); hunger may still drive him to
   another's bread (61-monthly). Every hook stands behind S.hero; what is chance is dramaRoll. */
const ALONE_GAP = 45;     // days between two turns of such a life: as many in a year as in a village
const ALONE_BAND = 3;     // so many beside him, and they can raise a village
const ALONE_FAR = 130;    // paces to the nearest village: his fire is out of its sight
const ALONE_ROAD = 40;    // days he is away from his camp when he looks for people
const ALONE_VILLAGE = new Set(['case', 'season', 'boss', 'hands', 'place', 'lodge']);
const aloneIs = S => { const H = S.hero, a = H && !H.dead && H.decide && S._a.get(H.id); return a && !a.group && !unfree(a) ? a : null; };
const aloneBand = S => ((S.hero && S.hero.alone) ? S.hero.alone.with : []).map(id => S._a.get(id)).filter(m => m && !m.group);
// two without a village who trust each other found one by themselves (60-step): not the hero, and not those who are with him
const aloneHeld = (S, ...ms) => { const a = aloneIs(S), A = a && S.hero.alone; return !!a && ms.some(m => m === a || (A && A.with.includes(m.id))); };
// where a camp may stand: by food, by water if there is any, out of sight of the villages, as near to (x, y) as can be
function aloneSite(S, a, x, y) {
  const homes = S.groups.filter(g => g.home && !g.dead).map(g => g.home);
  const wet = (px, py) => { if (riverDist(S, px, py) < 60) return 1; for (const dx of [-CS, 0, CS]) for (const dy of [-CS, 0, CS]) if ('sw'.includes(S.ter[cellAt(px + dx, py + dy)])) return 1; return 0; };
  let best = null, bv = -1e9;
  for (const n of S.nodes) {
    if (n.amt < 6) continue;
    const far = homes.reduce((m, h) => Math.min(m, Math.hypot(h.x - n.x, h.y - n.y)), 1e9), v = -Math.hypot(n.x - x, n.y - y) / 100 - Math.max(0, ALONE_FAR - far) / 25;
    if (v <= bv) continue;
    let p = null, w = -1;
    for (const r of [24, 40]) for (let k = 0; k < 12; k++) { const px = n.x + Math.cos(k * Math.PI / 6) * r, py = n.y + Math.sin(k * Math.PI / 6) * r; if (px < 12 || py < 12 || px > 988 || py > 988 || !reach(S, a.x, a.y, px, py)) continue; const q = wet(px, py); if (q > w) { w = q; p = { x: px, y: py, n: n.id }; } }
    if (p) { best = p; bv = v; }
  }
  return best;
}
// where he and those with him are these days: at their host's in winter, on the road to people, at the camp, or where the food is while the camp has none
function alonePlace(S, a, A) {
  const h = A.host && S._a.get(A.host.id), hg = h && h.group && S._g.get(h.group), house = hg && houseOf(hg, h.house);
  if (house) return { x: house.x, y: house.y + 6 };
  if (A.trip && S.tick >= A.trip.until) A.trip = null;
  const P = A.trip || A.at; if (!P) return null;
  const n = S.nodes.find(q => q.id === P.n), near = n && Math.hypot(n.x - P.x, n.y - P.y) < 70;
  if (!near || n.amt < 4) P.dry = 1; else if (n.amt > 14) P.dry = 0;
  if (!P.dry) { A.food = null; return P; }
  const f = A.food && S.nodes.find(q => q.id === A.food.n); if (!f || f.amt < 4) A.food = aloneSite(S, a, P.x, P.y);
  return A.food || P;
}
// where the day leads him (60-step): round the fire
function aloneSpot(S, m) {
  const A = S.hero.alone, P = A && A.now; if (!P || m.group || m.id !== A.hid && !A.with.includes(m.id)) return null;
  const w = m.id * 2.4 + S.tick / 43; return { x: P.x + Math.cos(w) * 9, y: P.y + Math.sin(w) * 9 };
}
// every day of his: the camp begins, ends, and those beside him keep to the same place
function aloneDay(S) {
  const H = S.hero, a = aloneIs(S), A = H.alone;
  if (!a) { if (A && !H.dead) { const g = S._g.get((S._a.get(A.hid) || {}).group); H.alone = null; if (g) H.aloneEnd = { t: S.tick, days: S.tick - A.t, g: g.id }; } return; }
  if (!A || A.hid !== a.id) { aloneBegin(S, a); return; }
  const sp = a.spouse && S._a.get(a.spouse); if (sp && !sp.group && !A.with.includes(sp.id)) A.with.push(sp.id);
  if (!A.at && !a.guide) A.at = aloneSite(S, a, a.x, a.y);
  A.now = a.guide ? null : alonePlace(S, a, A); if (A.now && A.now.n) a.tnode = A.now.n;
  if (A.now && !A.now.n && S._a.has(A.host.id)) { const h = S._a.get(A.host.id); for (const m of [a, ...aloneBand(S)]) { const v = Math.min(Math.max(0, h.wealth), 0.035); h.wealth -= v; m.wealth += v; } } // one table for the winter
  for (const id of A.with.slice()) { const m = S._a.get(id); if (m && !m.group) { m.tnode = a.tnode; continue; }
    A.with.splice(A.with.indexOf(id), 1); const g = m && S._g.get(m.group), d = personOf(S, id); if (d) bio(S, a, 'quit', g ? `${d.name} больше не с вами: ${fem(d, 'ушёл', 'ушла')} в «${g.name}»`.replace('не с вами', `не с ${nameCase(a, 'instrumental')}`) : `${d.name} больше не вернётся к огню`); }
  if (A.host && (seasonOf(S.tick, S.climate) !== 0 && S.tick - A.host.t > 20 && A.host.done || !S._a.has(A.host.id))) A.host = null;
  if ((A.stan || A.host) && seasonOf(S.tick, S.climate) === 0) for (const m of [a, ...aloneBand(S)]) m.energy = clamp(m.energy + 0.0006, 0, 1); // a dug-out and a fire keep the frost off
}
function aloneBegin(S, a) {
  const q = a.quit || {}, ex = a.exiled || {}, last = o => Object.keys(o).sort((x, y) => o[y] - o[x])[0], ql = last(q), el = last(ex), out = a.exiledFrom || el && (!ql || ex[el] >= q[ql]), from = +(a.exiledFrom || (out ? el : ql)) || 0, g = S._g.get(from), nm = (S.arch && S.arch[from] || {}).name || '';
  const near = from && (out ? S.tick - (ex[from] ?? S.tick) : S.tick - (q[from] ?? -1e9)) < 30;
  S.hero.alone = { hid: a.id, t: S.tick, from: near ? from : 0, name: near ? g ? g.name : nm : '', L: near && g ? g.leader : 0, how: near ? out ? 'exile' : 'quit' : 'lost', with: [], last: S.tick, stan: a.guide ? 1 : 0, n: 0, came: {}, met: {}, ruins: {} };
  S.hero.alone.seen = aloneSeen(S, S.hero.alone);
  if (S.hero.asks) S.hero.asks = S.hero.asks.filter(x => !ALONE_VILLAGE.has(x.k) || void askMoot(S, x)); // what the village asked of him is not his any more
}
// the villages he could walk to, the nearest first
function aloneNear(S, a) { return S.groups.filter(g => g.home && !g.dead && S._a.get(g.leader) && reach(S, a.x, a.y, g.home.x, g.home.y)).sort((p, q) => Math.hypot(p.home.x - a.x, p.home.y - a.y) - Math.hypot(q.home.x - a.x, q.home.y - a.y) || p.id - q.id); }
// a village that takes him, before one that does not
function aloneDoor(S, a) { const l = aloneNear(S, a).slice(0, 5).map(g => ({ g, J: asylumJudge(S, a, g, true) })); return l.find(x => x.J.ok) || l[0] || null; }
// who may come to his fire: one without a village; else one of a village near by who has had enough of his chief
function aloneGuest(S, a, fit) { // fit: has this one a reason to come (58-scenes-alone, meetWhy)
  const A = S.hero.alone, look = S.tick - (A.look ?? -1e9) < 150, no = new Set([a.id, a.spouse, ...A.with, ...Object.keys(A.met).filter(id => S.tick - A.met[id] < 540).map(Number), ...Object.keys(A.sent || {}).map(Number)]), ok = m => m.age >= 18 && m.age < 62 && !no.has(m.id) && !unfree(m) && !m.guide && !m.away && reach(S, a.x, a.y, m.x, m.y) && (!fit || fit(m)), far = m => Math.hypot(m.x - a.x, m.y - a.y);
  const pick = l => l.sort((p, q) => far(p) - far(q) || p.id - q.id)[0];
  const solo = pick(S.agents.filter(m => !m.group && ok(m))); if (solo) return { m: solo, solo: 1 };
  const sour = pick(S.agents.filter(m => { const g = m.group && S._g.get(m.group), sp = m.spouse && S._a.get(m.spouse); if (sp && sp.group === m.group) return false; const L = g && g.home && S._a.get(g.leader); return L && L !== m && g.members.length >= 6 && ok(m) && m.patron !== L.id && !kin(m, L) && m.spouse !== L.id && (m.trust[L.id] || 0) < (look ? 0.12 : 0) && m.res > (look ? 0.12 : 0.2) && (m.trust[a.id] || 0) > -0.2 && (look || far(m) < 520); }));
  if (sour || !look) return sour ? { m: sour, solo: 0 } : null;
  // he has gone to look: then the one who holds to his chief least of all the island
  const least = S.agents.filter(m => { const g = m.group && S._g.get(m.group), sp = m.spouse && S._a.get(m.spouse), L = g && g.home && S._a.get(g.leader); return L && L !== m && g.members.length >= 5 && !(sp && sp.group === g.id) && ok(m) && !kin(m, L) && (m.trust[a.id] || 0) > -0.2; }).sort((p, q) => { const f = m => (m.trust[S._g.get(m.group).leader] || 0) - (m.trust[a.id] || 0) - m.res; return f(p) - f(q) || p.id - q.id; })[0];
  return least ? { m: least, solo: 0 } : null;
}
function aloneTake(S, a, m) {
  const g = m.group && S._g.get(m.group), A = S.hero.alone;
  if (g) { (m.quit = m.quit || {})[g.id] = S.tick; bio(S, m, 'quit', `Уходит из «${g.name}» к огню, где живёт ${a.name}`); leave(S, m, 'move'); const L = S._a.get(g.leader); if (L) bump(L, a, -0.1); }
  if (!A.with.includes(m.id)) A.with.push(m.id); m.tnode = a.tnode; m.x = a.x + (m.id % 9) - 4; m.y = a.y + (m.id % 7) - 3; bump(m, a, 0.2); bump(a, m, 0.15); bio(S, a, 'met', `${m.name} теперь идёт с ${fem(a, 'ним', 'ней')}`);
}
// he goes to live in g, and those beside him with him; false: he may not
function aloneJoin(S, a, g) {
  const L = g && !g.dead && S._a.get(g.leader); if (!L) return false;
  const all = [a, ...aloneBand(S)]; for (const m of all) { if (m.quit) delete m.quit[g.id]; if (m.exiled) delete m.exiled[g.id]; if (m.exiledFrom === g.id) delete m.exiledFrom; delete m.guide; delete m.robber; join(S, m, g, g.leader); bio(S, m, 'returned', `Приходит жить в «${g.name}»`); }
  return true;
}
// he goes where there are people without a village, or tired of their chief: nearer to one of them. One with a hut of his own comes back to it
function aloneSeek(S, a, A, x) {
  A.last -= x; A.look = S.tick; const G = aloneGuest(S, a), P = G && aloneSite(S, a, G.m.x, G.m.y);
  if (P && A.stan) A.trip = { ...P, until: S.tick + ALONE_ROAD }; else if (P) A.at = P;
  A.near = G ? 1 : 0; return G;
}
/* --- his own orders, «Моё дело» (58-aim): to look for people, to raise a village --- */
function seekCmd(S, o) {
  const a = aloneIs(S), A = a && S.hero.alone; if (!A || o.by !== a.id || a.guide || a.robber) return { ok: false, why: 'сейчас вы живёте не сами по себе' };
  if (aloneBand(S).filter(m => m.age >= 15).length >= ALONE_BAND) return { ok: false, why: 'людей уже хватает на свою деревню' };
  if (S.tick - (A.look ?? -1e9) < ALONE_ROAD) return { ok: false, why: 'вы и так ищете людей' };
  a.energy = clamp(a.energy - 0.05, 0.05, 1); const G = aloneSeek(S, a, A, 35); bio(S, a, 'met', G ? 'Идёт искать тех, кому тоже некуда вернуться' : 'Ищет людей и никого не находит');
  return { ok: true, near: G ? 1 : 0 };
}
function settleCmd(S, o) {
  const a = aloneIs(S), A = a && S.hero.alone; if (!A || o.by !== a.id) return { ok: false, why: 'сейчас вы живёте не сами по себе' };
  if (aloneBand(S).filter(m => m.age >= 15).length < ALONE_BAND) return { ok: false, why: 'для деревни мало людей: с вами должно быть трое' };
  const c = {}; aloneFound(S, a, c); a.rep = clamp((a.rep || 0) + 0.08, -1, 1); return { ok: !!a.group, name: c.name };
}
/* --- the door of its scenes: ['alone', mode, x] (58-scene) --- */
function aloneDo(S, sc, mode, x) {
  const a = S._a.get(S.hero.id), A = S.hero.alone, c = sc.c, P = r => scenePerson(S, sc, r); if (!a || !A) return;
  if (mode === 'stan') { A.stan = c.rx ? 2 : 1; if (c.rx) A.at = { x: c.rx, y: c.ry, n: 0 }; bio(S, a, 'built', c.rx ? `Поселяется в пустой деревне: это была «${c.nm}»` : 'Ставит шалаш вдали от деревень'); }
  else if (mode === 'unstan') { A.stan = 0; A.at = null; }
  else if (mode === 'host') A.host = { id: P(x).id, t: S.tick };
  else if (mode === 'soon') c.near = aloneSeek(S, a, A, x) ? 1 : 0;
  else if (mode === 'take') { const m = P(x); if (m) aloneTake(S, a, m); }
  else if (mode === 'fed' || mode === 'think' || mode === 'sent') { const m = P(x); if (m) (A[mode] || (A[mode] = {}))[m.id] = S.tick; A.shut = mode === 'sent' ? (A.shut || 0) + 1 : 0; } // how the guest went away: he remembers it, and so do those he tells
  else if (mode === 'open') A.shut = 0;
  else if (mode === 'dog') { A.dog = x; A.dogT = S.tick; }
  else if (mode === 'tree') A.tree = A.tree || S.tick;
  else if (mode === 'free') A.free = 1; // the one left behind has been told not to wait
  else if (mode === 'ask') { const g = S._g.get(c.g), J = g && !g.dead && asylumJudge(S, a, g, true); c.in = J && J.ok && aloneJoin(S, a, g) ? 1 : 0; c.no = J && !J.ok ? J.why[0] : ''; if (!c.in && g) (a.asked || (a.asked = {}))[g.id] = S.tick; }
  else if (mode === 'join') { const g = S._g.get(c.g); c.in = aloneJoin(S, a, g) ? 1 : 0; }
  else if (mode === 'store') { const g = S._g.get(c.g); if (g) { const v = Math.max(0, Math.min(x, g.treasury)); g.treasury -= v; a.wealth += v; c.got = fmtM(v); } } // grain from that village's barn: wages, or a sack by night
  else if (mode === 'cold') { for (const m of [a, ...aloneBand(S)]) m.energy = clamp(m.energy - x, 0.12, 1); }
  else if (mode === 'lose') { const m = P(x); if (m) { const i = A.with.indexOf(m.id); if (i >= 0 && m.id !== a.spouse) A.with.splice(i, 1); A.met[m.id] = S.tick; } }
  else if (mode === 'found') aloneFound(S, a, c);
}
// those by his fire become a village: they look for a place and settle as any band does (61-monthly)
function aloneFound(S, a, c) {
  const l = aloneBand(S).filter(m => m.age >= 15); if (l.length < 2) return; delete a.guide; delete a.robber;
  const g = createGroup(S, a, l, null); g.led = 1; for (const m of [a, ...l]) { const v = Math.max(0, m.wealth) * 0.3; m.wealth -= v; g.treasury += v; }
  const ev = log(S, 'found', `${a.name} и ещё ${l.length} без своей деревни основывают «${g.name}»`, a.x, a.y, g.hue, { why: `Они встретились на дороге: у каждого за спиной деревня, куда нельзя вернуться. ${l.map(m => m.name).join(', ')} идут за ${nameCase(a, 'instrumental')}.`, who: [a.id, ...l.map(m => m.id)], gs: [g.id] });
  memFounding(S, g, a, ev); c.name = g.name; S.hero.aloneEnd = { t: S.tick, days: S.tick - S.hero.alone.t, g: g.id, own: 1 };
}
// what the village he left has lived through since he last heard of it: true, by the people themselves
const aloneSeen = (S, A) => { const g = S._g.get(A.from); return g ? { t: S.tick, L: g.leader, m: g.members.map(id => [id, (S._a.get(id) || {}).spouse || 0]) } : null; };
function aloneNews(S, a, A, g, by) {
  const Z = A.seen, out = []; if (!Z) return out; const old = new Map(Z.m), nm = l => l.slice(0, 2).join(' и ') + (l.length > 2 ? ` и ещё ${l.length - 2}` : ''), own = id => id === a.id || id === by.id || A.with.includes(id);
  const dead = Z.m.filter(([id]) => !own(id) && !S._a.has(id)).map(([id]) => personOf(S, id)).filter(Boolean), wed = [], gone = [];
  for (const [id, sp] of Z.m) { const m = S._a.get(id); if (!m || own(id)) continue; if (m.group !== g.id) { gone.push(m); continue; } const s = !sp && m.spouse && S._a.get(m.spouse); if (s && s.group === g.id && !own(s.id) && !wed.some(w => w.includes(m))) wed.push([m, s]); }
  const born = (S.kids || []).filter(k => k.t > Z.t && old.has(k.mo) && !own(k.mo) && (S._a.get(k.mo) || {}).group === g.id).map(k => S._a.get(k.mo));
  if (dead.length) out.push(`${dead.length > 1 ? 'умерли' : fem(dead[0], 'умер', 'умерла')} ${nm(dead.map(m => m.name))}`);
  if (wed.length) out.push(`${wed[0][0].name} и ${wed[0][1].name} поженились${wed.length > 1 ? ', и не они одни' : ''}`);
  if (born.length) out.push(`у ${nm(born.map(m => nameCase(m, 'genitive')))} пополнение`);
  if (gone.length) out.push(`${gone.length > 1 ? 'ушли' : fem(gone[0], 'ушёл', 'ушла')} ${nm(gone.map(m => m.name))}: вы ${fem(a, 'не первый', 'не первая')} и не ${fem(a, 'последний', 'последняя')}`);
  if (g.treasury < g.members.length * 1.5) out.push('в амбаре видно дно');
  return out;
}
// what an answer gives, for the button (58-scenes-plain)
function aloneGives(S, sc, e, add) {
  const [, m, x] = e, P = r => { const p = scenePerson(S, sc, r); return p ? p.name : ''; }, g = S._g.get(sc.c.g), v = g ? `«${g.name}»` : 'деревню';
  if (m === 'stan') add('будет свой угол на зиму', 'good'); else if (m === 'soon') add('скорее встретите людей', 'good'); else if (m === 'take') add(`${P(x)} пойдёт с вами`, 'good'); else if (m === 'join') add(`будете жить в ${v}`, 'good');
  else if (m === 'cold') add('отнимет много сил', 'pay'); else if (m === 'lose') add(`${P(x)} уйдёт от вас`, 'bad'); else if (m === 'found') add('вы станете вождём новой деревни', 'good'); else if (m === 'unstan') add('своего угла не будет', 'bad'); else if (m === 'host') add('крыша до весны', 'good'); else if (m === 'dog' && x === 1) add('у вас будет собака', 'good');
}
// for «Моё дело» (58-aim) and for the step to the goal (58-season-own)
function aloneView(S) {
  const a = aloneIs(S), A = a && S.hero.alone; if (!A) return null; const l = aloneBand(S).filter(m => m.age >= 15);
  return { n: l.length, need: ALONE_BAND, names: l.map(m => m.name), stan: A.stan, roof: A.host && S._a.has(A.host.id) ? `У ${nameCase(S._a.get(A.host.id), 'genitive')}` : A.stan === 2 ? 'Пустой дом' : A.stan ? 'Свой шалаш' : '', days: S.tick - A.t, from: A.name, how: A.how, look: S.tick - (A.look ?? -1e9) < ALONE_ROAD, near: !!A.near };
}
