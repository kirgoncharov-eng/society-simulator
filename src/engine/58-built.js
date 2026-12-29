/* ---------- КМ11.4 Узнать построенное: вблизи постройка говорит, чья она; одно место в разные годы ---------- */
// A building of the hero's world says who it is to him: «ваша изба», «амбар, поставлен по вашему слову в 12-м году»,
// «колодец — поставлен, когда вы были главой». And a village the hero has seen is remembered as he saw it, once a year:
// how many lived there, how many houses, which common works stood; its card lays those years side by side — the same
// shore in different years. All of it is the hero's own memory (S.hero): a hero who only looks leaves the world as it was
// (tools/built-check.mjs).
const SEEN_R = 160;             // a village is seen from this far (as an event is, KNOW_SIGHT)
const SEEN_KEEP = 12;           // years remembered for one village (the first one is always kept)
const BUILT_STATE = { standing: 'стоит', worn: 'обветшал', ruin: 'в развалинах', burned: 'сгорел' };
const yearW = t => `${Math.floor(t / 360)}-м году`;
// the gender of a building's word («ваша изба», «ваш амбар», «ваше святилище») by the ending of its first word; the exceptions are named
const BUILT_G = { 'качели': 'p', 'клеть': 'f', 'пристань': 'f', 'углежоги': 'p', 'вал и ров': 'p' };
const builtGender = word => BUILT_G[word] || (/^[^ ]*[ая]( |$)/.test(word) ? 'f' : /^[^ ]*[ое]( |$)/.test(word) ? 'n' : 'm');

// the end of the hero's day: is he the head of his village today (to know later what was raised «при вас»)
function ruledDay(S, a) {
  const H = S.hero, g = a.group && S._g.get(a.group);
  if (!g || g.leader !== a.id) return;
  const R = H.ruled || (H.ruled = []), last = R[R.length - 1];
  if (last && last.g === g.id && last.to >= S.tick - 1) last.to = S.tick;
  else R.push({ g: g.id, from: S.tick, to: S.tick });
}
// a village as the hero sees it now
function villageSnap(S, g) {
  const fam = (g.houses || []).filter(h => !h.rot && !h.ruin).length + g.builds.filter(b => b.state !== 'ruin' && b.owner && b.owner.type === 'family' && BUILD_KINDS[b.kind] && BUILD_KINDS[b.kind].room).length;
  const works = [...new Set(g.builds.filter(b => b.state !== 'ruin' && !(b.owner && b.owner.type === 'family') && b.kind !== 'palisade' && b.kind !== 'bridge').map(buildWordOf))].sort();
  return { t: S.tick, n: g.members.length, houses: fam, works, wall: (g.fortifications || []).length ? 1 : 0, leader: (S._a.get(g.leader) || {}).name || null };
}
function seeVillage(S, g) {
  if (!g || g.dead || !g.home) return;
  const H = S.hero, V = H.seenG || (H.seenG = {}), L = V[g.id] || (V[g.id] = []);
  const y = Math.floor(S.tick / 360);
  if (L.length && Math.floor(L[L.length - 1].t / 360) === y) return; // once a year
  L.push(villageSnap(S, g));
  if (L.length > SEEN_KEEP) L.splice(1, 1);
}
// villages the hero sees from (x0,y0)–(x1,y1): from findDay, a walk to a man, a road to a place
function seeAt(S, x0, y0, x1 = x0, y1 = y0) {
  for (const g of S.groups) if (!g.dead && g.home && segDist(g.home, { x: x0, y: y0 }, { x: x1, y: y1 }) <= SEEN_R) seeVillage(S, g);
}
function builtDay(S) {
  const H = S.hero, a = H && S._a.get(H.id);
  if (!a) return;
  ruledDay(S, a);
  if (a.x !== undefined) seeAt(S, a.x, a.y);
  const g = a.group && S._g.get(a.group); if (g) seeVillage(S, g);
}

// who a building is to the hero, in words
function builtFor(S, g, b) {
  const H = S.hero, a = H && S._a.get(H.id), word = buildWordOf(b), y = yearW(b.built || 0);
  const gn = builtGender(word);
  const put = { f: 'поставлена', n: 'поставлено', p: 'поставлены', m: 'поставлен' }[gn], yours = { f: 'ваша', n: 'ваше', p: 'ваши', m: 'ваш' }[gn];
  const out = { word, year: Math.floor((b.built || 0) / 360), state: BUILT_STATE[b.state] || b.state, mine: '', line: '' };
  if (!a) { out.line = `${capW(word)} ${put} в ${y}`; return out; }
  const own = typeof b.owner === 'number' ? b.owner : b.owner && b.owner.type === 'family' ? b.owner.id : null; // a house of g.houses keeps its owner's id
  const kinOf = id => id === a.id ? 'self' : id === a.spouse ? 'spouse' : id === a.father || id === a.mother ? 'parent' : S.agents.some(c => c.id === id && (c.father === a.id || c.mother === a.id)) ? 'child' : null;
  const O = (H.orders || []).find(O => O.k === 'build' && O.g === g.id && O.bk === b.kind && O.begun != null && b.built >= O.begun && b.built <= (O.end || S.tick));
  const ruled = (H.ruled || []).some(r => r.g === g.id && b.built >= r.from && b.built <= r.to);
  const k = own != null ? kinOf(own) : null, folk = b.folk === a.id || O && O.folk; // the gathering took it up from him (58-propose)
  if (k === 'self') out.mine = `${yours} ${word}`;
  else if (k === 'spouse' || k === 'parent' || k === 'child') out.mine = `${word} вашей семьи`;
  else if (folk) out.mine = `${word} — по вашему почину`;
  else if (O) out.mine = `${word} — по вашему слову`; // approvedBy is only the head of the day: not «your word»
  else if (ruled) out.mine = `${word} — при вас`;
  const how = `${put} в ${y}${folk ? ' по вашему почину' : O ? ' по вашему слову' : ''}${ruled ? ', когда вы были главой' : ''}`;
  out.line = `${capW(out.mine && !out.mine.startsWith(word) ? out.mine : word)}: ${how}${b.state && b.state !== 'standing' ? `; теперь ${{ f: { worn: 'обветшала', burned: 'сгорела' }, n: { worn: 'обветшало', burned: 'сгорело' }, p: { worn: 'обветшали', burned: 'сгорели' } }[gn]?.[b.state] || out.state}` : ''}${b.mends ? `, чинили ${b.mends} ${pl(b.mends, 'раз', 'раза', 'раз')}` : ''}`;
  return out;
}
const capW = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
// for the building card
function builtView(S, gid, bid) {
  const g = S._g.get(gid), b = g && (g.builds || []).find(x => x.id === bid);
  return b ? builtFor(S, g, b) : null;
}
// for the house card: a house of g.houses
function builtHouseView(S, gid, hid) {
  const g = S._g.get(gid), h = g && (g.houses || []).find(x => x.id === hid);
  return h ? builtFor(S, g, { ...h, kind: h.kind && BUILD_KINDS[h.kind] ? h.kind : 'house', state: h.rot || h.ruin ? 'ruin' : 'standing' }) : null;
}
// for the village card: the village as the hero saw it, year by year, and now; what is new since, what is gone
function seenView(S, gid) {
  const H = S.hero, g = S._g.get(gid), L = H && H.seenG && H.seenG[gid];
  if (!g || !L || !L.length) return null;
  const now = villageSnap(S, g), first = L[0], last = L[L.length - 1];
  const fresh = now.works.filter(w => !first.works.includes(w)), gone = first.works.filter(w => !now.works.includes(w));
  const mine = H.id != null ? g.builds.map(b => builtFor(S, g, b)).filter(x => x.mine && x.state !== 'в развалинах').map(x => x.mine) : [];
  return { first: Math.floor(first.t / 360), years: L.map(s => ({ y: Math.floor(s.t / 360), n: s.n, houses: s.houses, works: s.works, wall: s.wall, leader: s.leader })),
    now: { y: Math.floor(S.tick / 360), n: now.n, houses: now.houses, works: now.works, wall: now.wall, leader: now.leader }, fresh, gone, mine, since: Math.floor((S.tick - last.t) / 360) };
}
