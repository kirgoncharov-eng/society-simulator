/* ---------- «За морем»: other islands, a boat of one's own, a visit there and back (docs/ROADMAP.md, этап 3) ----------
   Another island is not a card with a name: it is a world of the same engine, settled by the boats that a storm parted
   from ours. It lives beside this one, day for day, whether the hero sails there or not: people are born there, starve,
   quarrel, choose chiefs. When he lands, he stands in that very world; his own goes on without him and he finds it so
   when he comes back.
   - S.sea exists only after the order «sea open» (the page of the campaign gives it): every other world is as it was.
   - The text of another island is not a part of S: it is kept in ISLE_TEXT by a key that hangs on its content, S keeps the
     key. serialize puts the texts into a save, serializeDay (the daily copy between the page and its worker) leaves them
     out. ISLE_LIVE is the same island counted up to today; lost, it is counted again from the text, to the same day.
   - Guests in another world are people of its S._a, but not of its S.agents: its life does not feed, marry or bury them;
     what they do there goes through the doors of the scenes. Their ids are the ids of home with a minus.
   - Chance here is dramaRoll. */
const SEA_WARM = 90;      // days of the other island counted in one day here until it has caught up
const SEA_OLD = 14;       // years: an island is settled no more than so long ago (it has to be counted from its first day)
const SEA_CALM = 42;      // days a hero lives before he hears of the sea: first he chooses what he does in his first season
const SEA_FROM = 120, SEA_TILL = 690; // Фаза А: and the day of the fire is not the same for every life: somewhere in the first two years…
// …sooner for one who looks at the water: he fishes, his village lives by the sea and has a pier or boats, he has walked along the shore
function seaWait(S, a) {
  const Z = S.sea, H = S.hero, g = a.group && S._g.get(a.group); let d = SEA_FROM + hash01(hash32(`${S.seed}|огонь за морем|${Z.t}`)) * (SEA_TILL - SEA_FROM), by = 1;
  if (a.job === 'fish' || ((a.xp || {}).fish || 0) > 0.35) by *= 0.5;
  if (g && (g.landing || g.shoreAt)) by *= (g.fboats || 0) || (g.builds || []).some(b => b.kind === 'pier' && b.state !== 'ruin') ? 0.65 : 0.85;
  if (Object.keys(H.found || {}).some(k => { const p = k[0] === 'p' && placeById(S, +k.slice(1)); return p && p.kind === 'sea'; })) by *= 0.7;
  return Math.max(SEA_CALM, d * by);
}
const SEA_NEED = 60;      // evenings of one pair of hands in a boat
const SEA_SEATS = 6;      // places in it
const SEA_CREW = 4;       // so many he may take with him: one place stays empty for whoever comes back
const SEA_HOLD = 24;      // measures of grain (or their weight) in the hold
const SEA_WAY = 2;        // days there, days back
const SEA_STAY = 5;       // so many things he can do on the other shore before the weather breaks
const SEA_REST = 40;      // days between two voyages
const SEA_KEEP = 14;      // texts of islands kept in memory
const SEA_GOODS = { tools: ['инструмент', 'инструмента', 3], cloth: ['сукно', 'сукна', 2], iron: ['железо', 'железа', 4], salt: ['соль', 'соли', 3], grain: ['зерно', 'зерна', 1] };
const ISLE_TEXT = new Map(), ISLE_LIVE = new Map();

/* --- the texts of the islands --- */
function isleKeep(texts) {
  for (const k in texts || {}) { ISLE_TEXT.delete(k); ISLE_TEXT.set(k, texts[k]); }
  for (const k of ISLE_TEXT.keys()) { if (ISLE_TEXT.size <= SEA_KEEP) break; ISLE_TEXT.delete(k); }
}
const isleKeys = S => { const Z = S.sea; return Z ? [...(Z.isles || []).map(I => I.key), ...(Z.home ? [Z.home.key, ...Z.home.keys] : [])].filter(Boolean) : []; };
// the texts this world leans on; known: keys the other side has already (they are added to it)
function isleTexts(S, known) {
  const out = {}; let n = 0;
  for (const k of isleKeys(S)) if (ISLE_TEXT.has(k) && !(known && known.has(k))) { out[k] = ISLE_TEXT.get(k); n++; if (known) known.add(k); }
  return n ? out : null;
}
function isleStore(W) { const text = serializeDay(W), k = `${W.seed}:${W.tick}:${(hash32(text) >>> 0).toString(36)}`; isleKeep({ [k]: text }); return k; }

/* --- an island beside ours --- */
const isleOf = (S, id) => (S.sea && S.sea.isles || []).find(I => I.id === id) || null;
const isleWant = (S, I) => Math.min(S.tick - I.t0, (S.tick - I.from) * SEA_WARM);
const isleWarm = (S, I) => isleWant(S, I) >= S.tick - I.t0;
// the boats that a storm parted from ours: the same homeland, the same sound of names, the same sky
function isleNew(S, I) {
  if (I.far) return farWorld(S, I); // the second one is of another blood (58-tongue)
  const h = (S.homelands || []).find(q => q.id === I.hl) || (S.homelands || [])[0], W = newWorld(I.seed, { ...S.startParams }, { climate: S.climate, homelands: 1, settlers: h && h.origin, kinland: h ? { name: h.name, syl: h.syl, origin: h.origin } : undefined });
  return W;
}
function isleAt(S, I) {
  const want = isleWant(S, I), lk = `${S.seed}:${I.seed}`; let L = ISLE_LIVE.get(lk);
  if (!L || L.key !== I.key || L.w.tick > want) L = { key: I.key, w: I.key && ISLE_TEXT.has(I.key) ? restore(ISLE_TEXT.get(I.key)) : isleNew(S, I) };
  while (L.w.tick < want) step(L.w);
  ISLE_LIVE.delete(lk); ISLE_LIVE.set(lk, L); for (const k of ISLE_LIVE.keys()) { if (ISLE_LIVE.size <= 3) break; ISLE_LIVE.delete(k); }
  return L.w;
}
// from now on it is counted from here
function isleBase(S, I) { const W = isleAt(S, I); I.key = isleStore(W); I.baseT = S.tick; ISLE_LIVE.get(`${S.seed}:${I.seed}`).key = I.key; return W; }
// what is known of it from afar: villages, people, bread
function isleDigest(W) {
  const V = W.groups.filter(g => g.home && !g.dead).sort((p, q) => q.members.length - p.members.length || p.id - q.id), n = popOf(W);
  return { t: W.tick, n, v: V.length, name: V[0] ? V[0].name : '', g: V[0] ? V[0].id : 0, hungry: V[0] ? isleHungry(W, V[0]) : 0 };
}
const isleFood = (W, g) => (g.treasury + g.members.reduce((s, id) => s + Math.max(0, (W._a.get(id) || {}).wealth || 0), 0)) / Math.max(1, g.members.length);
const isleHungry = (W, g) => (isleFood(W, g) < 3.5 ? 1 : 0);
function isleDay(S) {
  const Z = S.sea; if (Z.st === 'there') return; // he is on it himself: it goes on in the page
  for (const I of Z.isles) if (I.key && ISLE_TEXT.has(I.key)) isleKeep({ [I.key]: ISLE_TEXT.get(I.key) }); // a page that is needed is not the one to be dropped
  for (const I of Z.isles) {
    if (!isleWarm(S, I)) { isleAt(S, I); continue; } // counted a season a day until it has caught up
    if (!I.key) { isleBase(S, I); I.dig = isleDigest(isleAt(S, I)); }
    else if (S.tick % 30 === 0) { const W = isleAt(S, I); I.dig = isleDigest(W); if (S.tick - I.baseT >= 360) isleBase(S, I); }
    if (I.kin && I.kin.y) { if (S.tick % 30 === 0 && !isleAt(S, I)._a.has(I.kin.y)) I.kin.dead ||= S.tick; }
  }
}

/* --- the one who was in those boats --- */
// rel: what the one beyond the sea is to the one here, read from their years: a brother or sister, a child lost in the
// storm, a father or a mother
const SEA_REL = { sib: ['брат', 'сестра'], child: ['сын', 'дочь'], parent: ['отец', 'мать'] };
const SEA_UNCLE = { sib: ['дядя', 'тётка'], child: ['брат', 'сестра'], parent: ['дед', 'бабка'] };
function seaKin(S, a, W) {
  const landed = m => m && m.homeland !== undefined && m.age >= 16, g = a.group && S._g.get(a.group);
  const own = [a, S._a.get(a.mother), S._a.get(a.father), S._a.get(a.spouse)].filter(landed), near = (g ? g.members.map(id => S._a.get(id)) : []).filter(landed).sort((p, q) => q.age - p.age || p.id - q.id);
  const there = W.agents.filter(landed), here = new Set(S.agents.map(m => m.name));
  for (const x of [...new Set([...own, ...near])]) {
    const y = there.filter(m => m.name !== x.name && !here.has(m.name)).map(m => { const d = m.age - x.age, rel = Math.abs(d) <= 15 ? 'sib' : d > 17 && d < 38 && x.mother == null ? 'parent' : d < -17 && d > -38 && m.mother == null ? 'child' : null; const gm = m.group && W._g.get(m.group); return { m, rel, v: (rel === 'sib' ? 2 : 1) + (gm && gm.leader === m.id ? 1.5 : 0) + (gm && gm.home ? 1 : 0) - Math.abs(d) / 40 }; })
      .filter(q => q.rel && W._g.get(q.m.group)).sort((p, q) => q.v - p.v || p.m.id - q.m.id)[0];
    if (y) return { x: x.id, y: y.m.id, rel: y.rel, name: y.m.name, sex: y.m.sex };
  }
  return null;
}
const seaYou = k => (k ? { name: k.name, sex: k.sex } : null);
// how the one beyond the sea is called: by the one here («мой брат»), and to the hero («ваш дядя», «брат Вимира»)
function seaKinWords(S, I) {
  const K = I.kin, y = seaYou(K), a = S._a.get(S.hero.id), x = K && personOf(S, K.x); if (!K || !x) return {};
  const i = y.sex === 'f' ? 1 : 0, w = SEA_REL[K.rel][i], own = K.x === a.id, par = K.x === a.mother || K.x === a.father, un = SEA_UNCLE[K.rel][i];
  return { yn: y.name, ygen: nameCase(y, 'genitive'), yacc: nameCase(y, 'accusative'), ydat: nameCase(y, 'dative'), yins: nameCase(y, 'instrumental'), ysex: y.sex, rel: w, my: `${i ? 'моя' : 'мой'} ${w}`, own: own ? 1 : 0,
    your: own ? `${i ? 'ваша' : 'ваш'} ${w}` : par ? `${i ? 'ваша' : 'ваш'} ${un}` : `${w} ${nameCase(x, 'genitive')}` };
}

/* --- where a boat may stand: a beach with open water before it, near the village --- */
function seaShore(S, h, far = 460, not = null) { // not: another boat lies there already
  const out = [], nets = S.groups.filter(g => g.home && !g.dead).map(g => launchPoint(S, g)).filter(Boolean); // the fishing boats and the pier have their own water
  for (let c = 0; c < N * N; c++) {
    if (S.ter[c] !== 'b' || S.occ[c]) continue;
    const p = cellCenter(c), d = Math.hypot(p.x - h.x, p.y - h.y); if (d > far || not && Math.hypot(p.x - not.x, p.y - not.y) < 42) continue;
    for (const w of seaNeighbours(c)) {
      if (S.ter[w] !== 's') continue;
      const dx = Math.sign(cellCenter(w).x - p.x), dy = Math.sign(cellCenter(w).y - p.y); let open = 0, x = p.x + dx * CS, y = p.y + dy * CS;
      while (x > 0 && y > 0 && x < 1000 && y < 1000 && S.ter[cellAt(x, y)] === 's') { open++; x += dx * CS; y += dy * CS; }
      const edge = x <= 0 || y <= 0 || x >= 1000 || y >= 1000; // the open sea, not a bay
      out.push({ x: p.x + dx * 4, y: p.y + dy * 4, dx, dy, water: w, v: d + (edge ? 0 : Math.max(60, 300 - open * 20)) + (nets.some(q => Math.hypot(q.x - p.x, q.y - p.y) < 40) ? 240 : 0) });
    }
  }
  out.sort((p, q) => p.v - q.v || p.water - q.water);
  const hit = out.find(p => reach(S, h.x, h.y, p.x, p.y)); if (!hit) return far < 1400 ? seaShore(S, h, 1500, not) : not ? seaShore(S, h, far) : null;
  return { x: hit.x, y: hit.y, dx: hit.dx, dy: hit.dy, water: hit.water };
}

/* --- the order that opens the sea, and its every day --- */
function seaOpen(S) {
  if (S.sea || !S.hero) return;
  const t0 = Math.max(0, Math.floor(S.tick / 360) - SEA_OLD) * 360;
  const a = S._a.get(S.hero.id), g = a && a.group && S._g.get(a.group), hl = [a, ...[a && a.mother, a && a.father].map(id => S._a.get(id))].map(m => m && m.homeland).find(Boolean) || (g && g.homeland) || 1;
  S.sea = { t: S.tick, st: 'calm', isles: [{ id: 1, seed: hash32(`${S.seed}|остров|1`), t0, hl, from: S.tick, key: null, baseT: 0, rel: 0, visits: 0 }], crew: [], boat: null, trip: null, wait: 0, n: 0 };
}
const seaAway = S => !!(S.sea && !S.sea.guest && S.sea.trip && S.sea.trip.hero === S.hero?.id && S.sea.st !== 'ready');
const seaGuest = S => !!(S.sea && S.sea.guest);
// who this person is to the hero when the sea has brought them together: a guest from over it is no neighbour (the page asks)
function seaWord(S, m) {
  const Z = S.sea; if (!Z || !m) return null;
  if (Z.guest) return m.guest ? { label: 'Из вашей лодки', role: 'В гостях, как и вы' } : { label: fem(m, 'Здешний', 'Здешняя'), role: '' };
  if (!m.guest) return null; const V = Z.sail; if (V && V.k === 'drift') return { label: 'Вынесло на берег', role: 'Откуда, пока не понять' };
  const name = V && (V.with && !V.ids.includes(m.id) ? V.with.name : V.name); return { label: `${fem(m, 'Приплыл', 'Приплыла')} из-за моря`, role: name ? `«${name}», за морем` : 'Из-за моря' };
}
const seaAsk = S => (S.scenes ? S.scenes.open.find(sc => /^(voy|isle|sea|sail)\./.test(sc.key)) : null) || null;
function seaDay(S) {
  const Z = S.sea; if (Z.guest) { guestDay(S); return; }
  isleDay(S);
  const H = S.hero, a = H && !H.dead && S._a.get(H.id); if (!a) { if (Z.sail) sailGone(S); return; }
  if (Z.st === 'calm' && !Z.isles[0].looked && Z.isles[0].key) { const I = Z.isles[0]; I.kin = seaKin(S, a, isleAt(S, I)); I.looked = 1; }
  if (Z.boat && !seaAway(S)) Z.crew = Z.crew.filter(id => { const m = S._a.get(id); return m && m.group === a.group && !unfree(m); });
  if (Z.st === 'build') seaBuild(S, a);
  else if (Z.st === 'out' || Z.st === 'back') seaRoad(S, a);
  if (!seaAway(S)) { farDay(S, a); sailDay(S, a); } // the strangers (58-tongue); their boats at our shore (58-sea-sails)
}

/* --- the boat: evenings of those who are going, and trees from the nearest wood --- */
const SEA_STEP = [[0.3, 'валят лес'], [0.75, 'гнут борта'], [1, 'ставят мачту'], [2, 'готова']];
function seaPlan(S, a) {
  const Z = S.sea, g = a.group && S._g.get(a.group), h = g && g.home ? g.home : a; if (Z.boat) { if (Z.st === 'calm' || Z.st === 'heard') Z.st = Z.boat.p >= Z.boat.need ? 'ready' : 'build'; return true; }
  const P = seaShore(S, h); if (!P) return false;
  Z.boat = { ...P, p: 0, need: SEA_NEED, t: S.tick, by: a.id }; Z.st = 'build'; Z.isles[0].known = Z.isles[0].known || S.tick; return true;
}
const seaFree = (S, m) => !!m && !unfree(m) && m.energy > 0.22 && !awayOf(S, m);
const seaHand = m => 0.7 + 0.5 * Math.min(1, ((m.xp || {}).build || 0) + ((m.xp || {}).fish || 0) * 0.5) + (m.skill || 0.5) * 0.3;
function seaBuild(S, a) {
  const Z = S.sea, B = Z.boat, winter = seasonOf(S.tick, S.climate) === 0; let e = 0;
  for (const m of [a, ...Z.crew.map(id => S._a.get(id))]) if (seaFree(S, m)) { e += seaHand(m); m.energy = clamp(m.energy - 0.004, 0.05, 1); if (S.tick % 4 === 0) (m.xp ||= {}).build = Math.min(1.5, (m.xp.build || 0) + 0.006); }
  const g0 = a.group && S._g.get(a.group); if (g0) e += Math.min(1.2, g0.members.length * 0.03); // somebody always comes by with an axe
  const was = B.p; B.p = Math.min(B.need, B.p + e * (winter ? 0.4 : 1));
  if (was < B.need * 0.3) { // the trees are real: the wood by the beach grows thinner
    let best = -1, bd = 260; for (let c = 0; c < N * N; c++) if (S.ter[c] === 'f') { const p = cellCenter(c), d = Math.hypot(p.x - B.x, p.y - B.y); if (d < bd && forestAvailable(S, c, false) > 0.5) { bd = d; best = c; } }
    if (best >= 0) { const g = S._g.get(a.group); if (g) cutWood(S, g, best, e * 0.5, false); }
  }
  if (was < B.need * 0.3 && B.p >= B.need * 0.3) heroLife(S, 'sea', `${a.name} и ${fem(a, 'его', 'её')} люди закладывают на берегу лодку`, { who: [a.id, ...Z.crew], x: B.x, y: B.y, you: 'На берегу лежит киль вашей лодки. Дети уже спорят, как её назвать.' });
  if (B.p >= B.need) { Z.st = 'ready'; B.done = S.tick; log(S, 'arc', `У ${nameCase(a, 'genitive')} готова морская лодка: таких на острове ещё не строили`, B.x, B.y, (S._g.get(a.group) || {}).hue || 0, { who: [a.id, ...Z.crew], gs: a.group ? [a.group] : [] }); }
}

/* --- who would go with him, and why not --- */
const seaFear = (S, m) => (hash32(`море|${S.seed}|${m.id}`) >>> 0) % 7 === 0;
function seaWill(S, a, m) {
  const t = m.trust[a.id] || 0, b = (m.bonds && m.bonds[a.id] || [])[0], K = S.sea.isles[0].kin, g = S._g.get(m.group), small = (S.kids || []).some(k => (k.mo === m.id || k.fa === m.id) && S.tick - k.t < 360 * 3);
  if (b === 'enemy' || b === 'rival') return { ok: false, why: 'с вами в одну лодку не сядет' };
  if (g && g.leader === m.id) return { ok: false, why: 'деревню не оставит' };
  if (m.over && m.over.isle === 2 && seaFree(S, m)) return { ok: true, why: `там ${fem(m, 'его', 'её')} дом`, host: 1 };
  if (m.age > 62 && !(K && K.x === m.id)) return { ok: false, why: 'говорит, что уже наплавался'.replace('наплавался', fem(m, 'наплавался', 'наплавалась')) };
  if (!seaFree(S, m)) return { ok: false, why: awayOf(S, m) || 'еле на ногах' };
  if (K && K.x === m.id) return { ok: true, why: `там ${m.sex === 'f' ? 'её' : 'его'} ${SEA_REL[K.rel][K.sex === 'f' ? 1 : 0]}` };
  if (seaFear(S, m) && b !== 'sworn') return { ok: false, why: 'боится большой воды' };
  if (S.sea.paid && S.sea.paid[m.id]) return { ok: true, why: 'вы заплатили вперёд' };
  if (small && t < 0.5 && m.spouse !== a.id) return !m.spouse || t < -0.1 ? { ok: false, why: 'дома малые дети' } : { ok: true, pay: 3, why: 'пойдёт, если семье останется хлеб' };
  if (m.spouse === a.id) return small ? { ok: false, why: 'останется с детьми' } : { ok: true, why: 'одного вас не отпустит'.replace('одного', fem(a, 'одного', 'одну')) };
  if (b === 'sworn' || b === 'friend') return { ok: true, why: 'друг' };
  if (b === 'debt') return { ok: true, why: 'в долгу перед вами' };
  if (kin(m, a) && t > 0.1) return { ok: true, why: 'родня' };
  if (t > 0.27) return { ok: true, why: 'верит вам' };
  if (m.age < 30 && !m.spouse && m.ambition > 0.45 && t > -0.06) return { ok: true, why: 'хочет увидеть мир' };
  if (((m.xp || {}).fish || 0) > 0.6 && t > 0.05) return { ok: true, why: 'море знает и любит' };
  return t < -0.1 ? { ok: false, why: 'вам не доверяет' } : { ok: true, pay: 2, why: 'пойдёт за плату' };
}
const seaGift = m => { const x = m.xp || {}; return (x.fish || 0) > 0.5 ? 'знает море' : (x.guard || 0) > 0.7 || (x.war || 0) > 0.5 ? 'умеет драться' : (x.build || 0) > 0.85 || (x.craft || 0) > 0.7 ? 'мастер' : (m.coop || 0) > 0.68 ? 'сговорится с любым' : (m.skill || 0) > 0.78 ? 'быстро учится' : ''; };
function seaMates(S, a) {
  const g = a.group && S._g.get(a.group), ids = g ? g.members : S.hero.alone ? S.hero.alone.with : [];
  return ids.map(id => S._a.get(id)).filter(m => m && m !== a && m.age >= 16).map(m => ({ id: m.id, on: S.sea.crew.includes(m.id) ? 1 : 0, gift: seaGift(m), ...seaWill(S, a, m) }))
    .sort((p, q) => q.on - p.on || q.ok - p.ok || !!p.pay - !!q.pay || (S._a.get(q.id).trust[a.id] || 0) - (S._a.get(p.id).trust[a.id] || 0) || p.id - q.id);
}
function seaNo(S, a) {
  const Z = S.sea, B = Z.boat, sick = a.energy < 0.3;
  if (Z.st !== 'ready' || !B) return 'лодка ещё не готова';
  if (seasonOf(S.tick, S.climate) === 0) return 'зимой в море не выходят';
  if (S.tick < Z.wait) return `лодку конопатят после похода, ещё ${Z.wait - S.tick} ${pl(Z.wait - S.tick, 'день', 'дня', 'дней')}`;
  if (S.weather && S.weather.kind === 'storm') return 'сегодня шторм';
  if (sick) return 'вы еле держитесь на ногах'; if (awayOf(S, a)) return `вы ${awayOf(S, a)}`;
  if (Z.sail) return 'на берегу гости: сначала проводите их';
  if (hgrOn(S)) return 'деревня голодает: сейчас вождь нужен дома';
  if (tableOn(S) || mutOn(S)) return 'сначала закончите то, что начали дома';
  if (!Z.crew.length) return 'одному такую лодку не увести: возьмите хоть кого-нибудь'.replace('одному', fem(a, 'одному', 'одной'));
  return '';
}

/* --- the orders of the player --- */
const SEA_OPS = ['open', 'plan', 'crew', 'sail', 'go', 'home'];
function seaCmd(S, o) {
  const H = S.hero, a = H && !H.dead && S._a.get(H.id); if (!a || o.by !== H.id) return { ok: false, why: 'это не ваш приказ' };
  if (o.op === 'open') { seaOpen(S); return { ok: true }; }
  const Z = S.sea; if (!Z) return { ok: false, why: 'за морем пусто' };
  if (Z.guest) return o.op === 'go' ? guestGo(S, a, o.k) : o.op === 'home' ? guestHome(S) : { ok: false, why: 'вы на чужом берегу' };
  if (seaAway(S)) return { ok: false, why: 'вы уже в море' };
  if (o.op === 'plan') return Z.isles[0].known ? seaPlan(S, a) ? { ok: true } : { ok: false, why: 'на этом берегу лодку не спустить' } : { ok: false, why: 'о земле за морем ещё ничего не слышно' };
  if (o.op === 'crew') {
    const i = Z.crew.indexOf(o.id), m = S._a.get(o.id); if (i >= 0) { Z.crew.splice(i, 1); return { ok: true, off: 1 }; }
    if (!m || m.group !== a.group || m === a) return { ok: false, why: 'такого человека рядом нет' };
    if (Z.crew.length >= SEA_CREW) return { ok: false, why: 'в лодке больше нет места' };
    const w = seaWill(S, a, m); if (!w.ok) return { ok: false, why: w.why }; if (w.pay) { if (a.wealth < w.pay + 1) return { ok: false, why: `просит ${fmtM(w.pay)} зерна, а столько у вас нет` }; a.wealth -= w.pay; m.wealth += w.pay; (Z.paid ||= {})[m.id] = S.tick; } Z.crew.push(m.id); bump(m, a, 0.02); return { ok: true };
  }
  if (o.op === 'sail') return seaSail(S, a, o.v || 0, o.to);
  return { ok: false, why: 'так нельзя' };
}
// where he may sail: the shores he knows of
const seaKnown = S => S.sea.isles.filter(I => I.key && (I.known || I.met));
// the one he would sail to if he does not say: where his word waits, then where he has not been, then the nearest
function seaAim(S) { const L = seaKnown(S); return L.find(I => I.need) || L.find(I => I.id === S.sea.to) || L[0] || S.sea.isles[0]; }
function seaSail(S, a, v, to) {
  const no = seaNo(S, a); if (no) return { ok: false, why: no };
  const Z = S.sea, H = S.hero, I = to ? seaKnown(S).find(q => q.id === to) : seaAim(S), g = S._g.get(a.group); if (!I) return { ok: false, why: 'дорогу туда никто не знает' }; Z.to = I.id; v = Math.floor(clamp(v, 0, Math.min(SEA_HOLD, Math.max(0, a.wealth - 1)))); a.wealth -= v;
  isleBase(S, I); // from today it is counted from here: the landing is quick
  if (I.kin) { const y = isleAt(S, I)._a.get(I.kin.y); if (!y) I.kin.dead ||= S.tick; }
  Z.st = 'out'; Z.n++; Z.trip = { hero: a.id, isle: I.id, t: S.tick, d: 0, days: I.way || SEA_WAY, way: I.way || SEA_WAY, crew: Z.crew.slice(), grain: v, goods: {}, folk: [], met: 0, log: [] };
  // the questions of the village wait on the shore
  const open = S.scenes ? S.scenes.open : []; Z.trip.held = { asks: H.asks || [], open: open.slice() }; H.asks = []; if (S.scenes) S.scenes.open = [];
  for (const id of [a.id, ...Z.crew]) { const m = S._a.get(id); m.sea = S.tick; if (m.haul) { m.haul = false; m.load = 0; } }
  log(S, 'arc', `${a.name} уходит в море: с ${fem(a, 'ним', 'ней')} ${Z.crew.map(id => S._a.get(id).name).join(', ')}`, Z.boat.x, Z.boat.y, g ? g.hue : 0, { who: [a.id, ...Z.crew], gs: g ? [g.id] : [] });
  return { ok: true };
}

/* --- at sea: one day may be a story --- */
function seaRoad(S, a) {
  const Z = S.sea, T = Z.trip; if (seaAsk(S)) return; T.d++;
  a.energy = clamp(a.energy - 0.01, 0.06, 1);
  if (!T.met || T.met < 2 && (T.way || 0) > 3 && T.d >= 3 && T.d < T.days) { T.met = (T.met || 0) + 1; const keys = ['voy.storm', 'voy.fog', 'voy.calm', 'voy.over', 'voy.stars'], c = { back: Z.st === 'back' ? 1 : 0 }; const list = keys.filter(k => !(Z.told || []).includes(k) && SCENES[k].fits(S, c, a)), k = dramaPick(S, `sea:road:${Z.n}:${Z.st}${T.met > 1 ? ':2' : ''}`, list.flatMap(q => Array(SCENES[q].w(S)).fill(q)));
    if (k) { Z.told = [k, ...(Z.told || [])].slice(0, 3); if (sceneOpen(S, SCENES[k], SCENES[k].make(S, c, a), a)) return; } }
  if (T.d >= T.days) { if (Z.st === 'out') Z.st = 'landing'; else seaLand(S, a); }
}

/* --- there: the same people, in another world --- */
const guestId = id => -id;
function guestBody(S, m, B, as = guestId) { // as: how one of that world is numbered in this one
  const known = (B.strangers || {})[as(m.id)] || {}, flip = o => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [as(+k), v]));
  return { id: as(m.id), guest: 1, face: m.face ?? m.id, name: m.name, sex: m.sex, age: m.age, life: m.life, skill: m.skill, ambition: m.ambition, coop: m.coop, norm: m.norm, energy: m.energy, wealth: 0, status: m.status, x: 0, y: 0,
    group: null, boss: null, role: null, born: 'guest', joined: B.tick, tnode: null, xp: { ...m.xp }, spouse: null, mother: null, father: null, rep: 0, ref: 3, patron: null, res: 0, eff: 0,
    trust: { ...flip(m.trust), ...(known.trust || {}) }, bonds: { ...flip(m.bonds), ...(known.bonds || {}) }, bio: [...(known.bio || []), [B.tick, 'move', 'Приплывает из-за моря']], wed: m.spouse ? 1 : 0, bornT: B.tick - m.age * 360 };
}
// he goes ashore: the world of the other island with him in it; his own is written down and waits (S goes on when he returns)
function seaCross(S) {
  const Z = S.sea; if (!Z || Z.st !== 'landing') return null;
  const T = Z.trip, I = isleOf(S, T.isle), a = S._a.get(S.hero.id), B = restore(serializeDay(isleAt(S, I)));
  Z.st = 'there'; const crew = T.crew.map(id => S._a.get(id)).filter(Boolean), K = I.kin;
  const y = K && B._a.get(K.y), old = I.g && B._g.get(I.g), g = (old && old.home && !old.dead ? old : null) || (y && y.group && B._g.get(y.group) && B._g.get(y.group).home ? B._g.get(y.group) : null) || B.groups.filter(q => q.home && !q.dead).sort((p, q) => q.members.length - p.members.length || p.id - q.id)[0];
  if (!g) { Z.st = 'back'; T.d = 0; T.empty = 1; return null; } // nobody lives there any more
  const P = seaShore(B, g.home) || { x: g.home.x, y: g.home.y, dx: 0, dy: 1, water: null };
  B.guests = [a, ...crew].map(m => guestBody(S, m, B)); index(B);
  B.guests.forEach((m, i) => { m.x = P.x - P.dx * (8 + (i >> 1) * 5) + (i % 2 ? 5 : -5) * Math.abs(P.dy) * (i ? 1 : 0); m.y = P.y - P.dy * (8 + (i >> 1) * 5) + (i % 2 ? 5 : -5) * Math.abs(P.dx) * (i ? 1 : 0); });
  B.hero = { id: guestId(a.id), since: B.tick, last: B.evId || 0, ev: {}, far: [], decide: 1, guest: 1 };
  B.sea = { guest: 1, st: 'here', isle: I.id, g: g.id, at: P, t: B.tick, act: B.tick, left: I.far ? FAR_STAY : SEA_STAY, stay: I.far ? FAR_STAY : SEA_STAY, ...(I.far && { far: 1, lang: { ...I.lang, words: { ...I.lang.words } }, cast: I.cast ? JSON.parse(JSON.stringify(I.cast)) : null, told: I.told || 0, vow: I.vow || 0, live: I.cast && S._a.has(I.cast.here) ? 1 : 0 }), grain: T.grain, goods: { ...T.goods }, folk: [], rel: I.rel || 0, lit: I.lit || 0, visits: I.visits || 0, pact: I.pact || '', promise: I.promise || null, need: I.need || null, met: I.met || 0, done: {}, log: [], woo: 0, news: I.last ? isleNews(B, g, I.last - I.t0) : [],
    kin: K ? { ...K, xg: crew.some(m => m.id === K.x) || a.id === K.x ? guestId(K.x) : 0, ...seaKinWords(S, I), xn: (personOf(S, K.x) || {}).name || '', xs: (personOf(S, K.x) || {}).sex || 'm', xl: S._a.has(K.x) ? 1 : 0 } : null, free: a.spouse ? 0 : 1, from: (S._g.get(a.group) || {}).name || '',
    home: { key: isleStore(S), seed: S.seed, tick: S.tick, name: (S._g.get(a.group) || {}).name || '', keys: Z.isles.filter(q => q !== I).map(q => q.key).filter(Boolean) } };
  delete B.scenes; const def = SCENES[I.far ? 'isle.sand' : 'isle.shore'], c = def.make(B, {}, B._a.get(B.hero.id)); sceneOpen(B, def, c, B._a.get(B.hero.id));
  return B;
}
// back into the boat: what he leaves there stays there, what he takes home goes home; his own world lives the days he was away
function seaReturn(B) {
  const Z = B.sea; if (!Z || !Z.guest || Z.st !== 'leaving' || !ISLE_TEXT.has(Z.home.key)) return null;
  const S = restore(ISLE_TEXT.get(Z.home.key)), A = S.sea, T = A.trip, I = isleOf(S, T.isle), days = B.tick - Z.t;
  const body = Z.folk.map(id => B._a.get(id)).filter(Boolean).map(p => ({ id: p.id, face: p.face ?? p.id, name: p.name, sex: p.sex, age: p.age, life: p.life, skill: p.skill, ambition: p.ambition, coop: p.coop, norm: p.norm, energy: p.energy, xp: { ...p.xp }, bio: (p.bio || []).map(b => [b[0] + I.t0, b[1], b[2]]), trust: Object.fromEntries(B.guests.map(q => [-q.id, p.trust[q.id] || 0])), kin: Z.kin && Z.kin.y === p.id ? 1 : 0, bride: Z.bride === p.id ? 1 : 0, bornT: p.bornT !== undefined ? p.bornT + I.t0 : undefined }));
  for (const p of body) { const m = B._a.get(p.id), g = m.group && B._g.get(m.group); log(B, 'emigr', `${m.name} уплывает за море${g ? ` из «${g.name}»` : ''} вместе с гостями`, m.x, m.y, g ? g.hue : 0, { who: [m.id], gs: g ? [g.id] : [] }); taleAside(B, `уплыть:${m.id}`, () => removeAgent(B, m, 'emigr')); }
  B.strangers ||= {}; const back = B.guests.map(q => ({ id: -q.id, energy: q.energy, xp: q.xp, trust: q.trust, bonds: q.bonds, bio: q.bio }));
  for (const q of B.guests) B.strangers[q.id] = { id: q.id, name: q.name, sex: q.sex, t: B.tick, trust: Object.fromEntries(Object.entries(q.trust).filter(([k]) => +k > 0)), bonds: Object.fromEntries(Object.entries(q.bonds).filter(([k]) => +k > 0)), bio: q.bio.slice(-12) };
  const map = I.map || Array.from(B.ter, t => (t === 's' ? 0 : t === 'm' || t === 'h' ? 2 : 1)).join(''), at = B.groups.filter(g => g.home && !g.dead).map(g => [Math.round(g.home.x), Math.round(g.home.y), g.members.length]);
  delete B.guests; delete B.hero; delete B.sea; delete B.scenes; delete B.dayIntents; delete B.intentResults; index(B);
  const key = isleStore(B), dig = isleDigest(B), hist = { ...Z, gname: (B._g.get(Z.g) || {}).name }; ISLE_LIVE.delete(`${S.seed}:${I.seed}`);
  for (let d = 0; d < days; d++) advanceDay(S); // at home the days went by without him
  Object.assign(I, { key, baseT: S.tick, dig, rel: hist.rel, visits: (I.visits || 0) + 1, pact: hist.pact, promise: hist.promise, need: hist.need || null, name: hist.gname || dig.name, g: hist.g, last: S.tick, met: 1, map, at }); if (I.far) { Object.assign(I, { lang: hist.lang, cast: hist.cast, told: hist.told || 0, vow: hist.vow || 0 }); if (I.cast && I.cast.st === 'back') I.cast.end = S.tick; } if (I.kin && hist.kin) { I.kin.seen = hist.kin.met ? S.tick : I.kin.seen; I.kin.dead = hist.kin.gone ? S.tick : I.kin.dead; }
  for (const q of back) { const m = S._a.get(q.id); if (!m) continue; m.energy = q.energy; for (const k in q.xp) if ((q.xp[k] || 0) > ((m.xp || {})[k] || 0)) (m.xp ||= {})[k] = q.xp[k];
    for (const o of back) if (o !== q) { if (q.trust[-o.id] !== undefined) m.trust[o.id] = q.trust[-o.id]; if (q.bonds[-o.id]) (m.bonds ||= {})[o.id] = q.bonds[-o.id]; }
    for (const b of q.bio.filter(b => b[1] !== 'move').slice(-3)) if (b[0] >= Z.t) bio(S, m, b[1], b[2]); }
  for (const id of hist.stays || []) { const m = S._a.get(id); T.crew = T.crew.filter(q => q !== id); A.crew = A.crew.filter(q => q !== id); if (m) taleAside(S, `там:${id}`, () => removeAgent(S, m, 'emigr')); } // one of the crew has stayed where he was born
  Object.assign(T, { d: 0, met: 0, days: I.way || SEA_WAY, grain: Math.max(0, hist.grain), goods: hist.goods, folk: body, there: days, log: hist.log, kinMet: hist.kin && hist.kin.met ? 1 : 0, kinGone: hist.kin && hist.kin.gone ? 1 : 0, word: hist.word || '', fire: hist.fire || 0, gone: hist.lostCrew || [] });
  A.st = 'back'; return S;
}

/* --- he is home --- */
function seaPerson(S, p, a, I = isleOf(S, S.sea.trip.isle), o = {}) { // o: another village and place than the hero's, another word of how he came
  const m = taleAside(S, `сюда:${p.id}`, () => spawn(S, 'sea', {})); Object.assign(m, { name: p.name, sex: p.sex, age: p.age, life: p.life, skill: p.skill, ambition: p.ambition, coop: p.coop, norm: p.norm, energy: p.energy, xp: p.xp, bio: [...p.bio.slice(-14), [S.tick, 'move', o.text || `Приплывает из-за моря в лодке ${nameCase(a, 'genitive')}`]], wealth: 1, x: o.x ?? a.x + 4, y: o.y ?? a.y + 3, over: { isle: I.id, id: p.id }, face: p.face }); if (p.bornT !== undefined) m.bornT = p.bornT;
  for (const k in p.trust) if (S._a.has(+k)) { m.trust[k] = Math.max(0.2, p.trust[k]); bump(S._a.get(+k), m, 0.15); }
  const g = o.g || a.group && S._g.get(a.group); if (g) join(S, m, g, g.leader);
  if (p.kin && I.kin && S._a.has(I.kin.x)) { const x = S._a.get(I.kin.x); x.trust[m.id] = 0.8; m.trust[x.id] = 0.8; bond(S, x, m, 'friend', 'нашлись через море', 0.8, true); bond(S, m, x, 'friend', 'нашлись через море', 0.8, true); }
  return m;
}
// what happened while he was away: the first news on the shore
const seaNews = (S, t) => isleNews(S, S._g.get(S._a.get(S.hero.id).group), t);
function isleNews(S, g, t) {
  const W = { birth: 3, death: 4, marriage: 3, coup: 9, battle: 8, war: 7, raid: 6, fire: 6, boat: 5, theft: 3, plague: 9, famine: 7, exile: 6, case: 3, built: 3, house: 2, settle: 4, storm: 3 };
  return S.events.filter(e => e.t > t && !e.secret && !e.minor && W[e.type] && (!g || (e.gs || []).includes(g.id) || W[e.type] >= 6)).sort((p, q) => W[q.type] - W[p.type] || q.t - p.t).slice(0, 4).map(e => ({ id: e.id, t: e.t, text: e.text }));
}
function seaLand(S, a) {
  const Z = S.sea, H = S.hero, T = Z.trip, n = S.tick - T.t, held = T.held || { asks: [], open: [] };
  for (const id of [a.id, ...T.crew]) { const m = S._a.get(id); if (m) { delete m.sea; m.x = Z.boat.x - Z.boat.dx * 10; m.y = Z.boat.y - Z.boat.dy * 10; m._travel = null; } }
  // the questions that waited have as many days left as they had
  for (const x of held.asks) x.until += n; H.asks = [...held.asks, ...(H.asks || [])]; if (held.open.length) sceneState(S).open.push(...held.open); delete T.held;
  a.wealth += T.grain; T.kept = T.grain; Z.st = 'ready'; Z.wait = S.tick + SEA_REST; Z.paid = {}; Z.crew = T.crew.filter(id => S._a.has(id)); T.news = seaNews(S, T.t);
  const came = T.folk.map(p => ({ p, m: seaPerson(S, p, a) })); T.came = came.map(q => q.m.id); T.folk = []; { const C = isleOf(S, T.isle).cast, q = C && C.st === 'back' && came.find(o => o.p.id === C.id); if (q) { C.st = 'here'; C.here = q.m.id; C.t = S.tick; C.sought = S.tick; } } // he has come back to us, and this time in a boat H.since = Math.min(H.since, S.tick);
  const G = S._g.get(a.group), names = came.map(q => q.m.name);
  log(S, 'arc', `${a.name} возвращается из-за моря${names.length ? `, с ${fem(a, 'ним', 'ней')} ${names.join(' и ')}` : ''}`, Z.boat.x, Z.boat.y, G ? G.hue : 0, { who: [a.id, ...T.crew, ...T.came], gs: G ? [G.id] : [] });
  heroLife(S, 'sea', T.empty ? `${a.name} плавает за море и находит там пустые дома` : `${a.name} плавает за море, на остров «${isleOf(S, T.isle).name}», и возвращается`, { who: [a.id, ...T.crew, ...T.came], x: Z.boat.x, y: Z.boat.y, you: T.empty ? 'На том берегу вас встретили пустые дома и холодные очаги.' : `Вы были за морем, в «${isleOf(S, T.isle).name}».${T.kinMet ? ` Вы видели ${isleOf(S, T.isle).kin.name}: ${isleOf(S, T.isle).kin.sex === 'f' ? 'она жива' : 'он жив'}.` : T.kinGone ? ' Вы опоздали: там осталась только могила.' : ''}` });
  const bride = came.find(q => q.p.bride); if (bride && !a.spouse && !bride.m.spouse) { const [f, m] = a.sex === 'f' ? [a, bride.m] : [bride.m, a]; if (f.sex !== m.sex) taleAside(S, `свадьба:${bride.m.id}`, () => marry(S, f, m)); }
  Z.after = { t: S.tick, isle: T.isle, goods: T.goods, came: T.came, kinMet: T.kinMet, kinGone: T.kinGone, word: T.word, fire: T.fire || 0, there: T.there, way: T.way || SEA_WAY, crew: T.crew.slice(), news: T.news, empty: T.empty || 0, grain: T.grain, sent: T.sent }; Z.trip = null; Z.last = { t: S.tick, isle: T.isle };
  const c = SCENES['sea.home'].make(S, {}, a); if (c) sceneOpen(S, SCENES['sea.home'], c, a);
}

/* --- a day on the other shore --- */
function guestDay(S) {
  const Z = S.sea, a = S._a.get(S.hero.id), g = S._g.get(Z.g); if (Z.st !== 'here' || !a) return;
  if (!seaAsk(S) && S.tick - Z.act > 1) { Z.left = Math.max(0, Z.left - 1); Z.act = S.tick; } // a day of waiting is a day
  for (const m of S.guests) { m.age += 1 / 360; m.energy = clamp(m.energy + 0.02, 0.06, 1); }
  if (Z.kin && !S._a.has(Z.kin.y)) Z.kin.gone = 1;
  if (!g || g.dead) Z.left = 0; if (seaAsk(S)) { Z.act = S.tick; return; }
  if (Z.left <= 0 && !(S.dayIntents || []).length) guestHome(S);
}
function guestAt(S, x, y) { S.guests.forEach((m, i) => { const w = i * 2.1 + 0.6; m.x = x + (i ? Math.cos(w) * 7 : 0); m.y = y + 5 + (i ? Math.sin(w) * 5 : 0); }); }
function guestGo(S, a, k) {
  const Z = S.sea, p = guestPlaces(S).find(q => q.k === k); if (!p) return { ok: false, why: 'там вас уже не ждут' }; if (seaAsk(S)) return { ok: false, why: 'сначала закончите начатое' };
  const def = SCENES[p.scene], c = def.make(S, { g: Z.g }, a); if (!c) return { ok: false, why: 'там никого нет' };
  guestAt(S, p.x, p.y); const sc = sceneOpen(S, def, { ...c, k }, a); if (!sc) return { ok: false, why: 'там никого нет' }; Z.done[k] = S.tick; Z.act = S.tick; Z.left = Math.max(0, Z.left - 1); return { ok: true };
}
function guestHome(S) {
  const Z = S.sea, a = S._a.get(S.hero.id), def = SCENES[Z.far ? 'isle.part' : 'isle.bye']; if (Z.st !== 'here') return { ok: false, why: 'вы уже в лодке' }; if (seaAsk(S)) return { ok: false, why: 'сначала закончите начатое' };
  guestAt(S, Z.at.x - Z.at.dx * 8, Z.at.y - Z.at.dy * 8 - 5); const c = def.make(S, { g: Z.g }, a), sc = c && sceneOpen(S, def, c, a); if (!sc) Z.st = 'leaving'; return { ok: true };
}
// where he may go today: each place is a real house of this village and a real reason
function guestPlaces(S) {
  const Z = S.sea; if (Z && Z.guest && Z.far) return farPlaces(S); const g = Z && Z.guest && S._g.get(Z.g), a = g && S._a.get(S.hero.id); if (!g || g.dead || !a || Z.st !== 'here') return []; const out = [], home = m => { const h = m && houseOf(g, m.house); return h ? { x: h.x, y: h.y } : { x: g.home.x + ((m ? m.id : 0) * 7) % 17 - 8, y: g.home.y + ((m ? m.id : 0) * 11) % 15 - 7 }; };
  const add = (k, scene, m, text, at) => { if (!Z.done[k] && m) out.push({ k, scene, id: m.id, text, ...(at || home(m)) }); }, busy = new Set([...Z.folk, ...(Z.kin ? [Z.kin.y] : [])]), L = S._a.get(g.leader), P = guestPick(S, g, busy);
  const K = Z.kin, y = K && S._a.get(K.y); if (y && y.group === g.id && !Z.folk.includes(y.id)) add('kin', K.seen ? 'isle.again' : 'isle.kin', y, `${K.own ? K.your[0].toUpperCase() + K.your.slice(1) : 'Дом'} ${K.own ? '' : K.ygen}`.trim()); else if (K && !y) add('grave', 'isle.grave', L, `Могила ${K.ygen}`, { x: Z.at.x - Z.at.dx * 26 - Z.at.dy * 24, y: Z.at.y - Z.at.dy * 26 - Z.at.dx * 24 });
  const cape = { x: Z.at.x - Z.at.dx * 26 + Z.at.dy * 24, y: Z.at.y - Z.at.dy * 26 + Z.at.dx * 24 }, w = Z.promise && S._a.get(Z.promise.id); if (w && w.group === g.id && !Z.folk.includes(w.id)) add('promise', 'isle.promise', w, w.spouse ? w.name : `${w.name} ждёт`);
  if (Z.need) add('need', 'isle.need', L, 'Обещанный хлеб', { x: g.home.x - 4, y: g.home.y + 7 });
  add('chief', 'isle.chief', L, 'Дом старшего'); if (P.trade) add('trade', 'isle.trade', P.trade.m, 'Торг у колодца', { x: g.home.x + 6, y: g.home.y + 8 });
  if (P.poor) add('bread', 'isle.bread', P.poor, 'Дом, где не топят'); if (P.leave) add('leave', 'isle.leave', P.leave, `${P.leave.name} ищет вас`); if (P.master) add('master', 'isle.master', P.master, 'У мастера'); if (P.judge) add('judge', 'isle.judge', P.judge, 'Спор у колодца', { x: g.home.x - 9, y: g.home.y + 5 });
  if (P.strong) add('strong', 'isle.wrestle', P.strong, 'Круг за домами', { x: g.home.x + 16, y: g.home.y - 9 }); if (P.keeper) add('cape', 'isle.cape', P.keeper, 'Мыс, где жгут огонь', cape);
  if (Z.free && P.love) { if (!Z.woo) add('woo', 'isle.woo', P.love, 'Вечер у воды'); else if (Z.woo === 1) { const w = S._a.get(Z.wooId); if (w && !Z.folk.includes(w.id)) add('woo2', 'isle.woo2', w, `${w.name} ждёт`); } }
  return out;
}
// the people of the day, the same all the visit long: one for one reason
function guestPick(S, g, busy) {
  const Z = S.sea, W = Z.who || (Z.who = {}), L = S._a.get(g.leader), hero = S._a.get(S.hero.id), ms = g.members.map(id => S._a.get(id)).filter(m => m && m !== L && m.age >= 16 && !busy.has(m.id) && !unfree(m)), alive = id => { const m = S._a.get(id); return m && m.group === g.id && !Z.folk.includes(id) ? m : null; };
  const small = m => (S.kids || []).some(k => k.mo === m.id || k.fa === m.id), free = () => { const t = new Set(Object.values(W)); return ms.filter(m => !t.has(m.id)); };
  if (W.t !== undefined) return { trade: alive(W.trade) && Z.deal && { m: alive(W.trade), ...Z.deal }, poor: alive(W.poor), leave: alive(W.leave), master: alive(W.master), love: alive(W.love), judge: alive(W.judge) && alive(W.judge2), strong: alive(W.strong), keeper: alive(W.keeper) };
  W.t = 1; const n = g.members.length, h = hero.age;
  if (Z.free) { const love = free().filter(m => m.sex !== hero.sex && !m.spouse && m.age >= 17 && Math.abs(m.age - h) < 14 && m.age < 46).sort((p, q) => Math.abs(p.age - h) - Math.abs(q.age - h) || p.id - q.id)[0]; if (love) W.love = love.id; }
  const leave = free().filter(m => m.age < 34 && !small(m) && !m.spouse).map(m => ({ m, v: (L ? -(m.trust[L.id] || 0) : 0) + m.ambition * 0.6 + (m.wealth < 1 ? 0.5 : 0) + (S._a.has(m.mother) || S._a.has(m.father) ? 0 : 0.3) })).sort((p, q) => q.v - p.v || p.m.id - q.m.id)[0]; if (leave && leave.v > 0.2) W.leave = leave.m.id;
  const master = free().map(m => { const x = m.xp || {}, k = ['build', 'craft', 'fish', 'farm', 'wood'].sort((p, q) => (x[q] || 0) - (x[p] || 0))[0]; return { m, k, v: (x[k] || 0) + (k === 'build' || k === 'craft' ? 0.3 : 0) - ((hero.xp || {})[k] || 0) }; }).sort((p, q) => q.v - p.v || p.m.id - q.m.id)[0]; if (master && master.v > 0.25) { W.master = master.m.id; Z.craft = master.k; }
  const poor = free().filter(m => m.wealth < 2 && (small(m) || m.age > 50)).sort((p, q) => p.wealth - q.wealth || p.id - q.id)[0] || (isleHungry(S, g) ? free().sort((p, q) => p.wealth - q.wealth || p.id - q.id)[0] : null); if (poor) W.poor = poor.id;
  const rich = Object.keys(SEA_GOODS).filter(k => k !== 'grain').map(k => ({ k, n: k === 'tools' ? g.tools || 0 : g[k] || 0 })).map(q => ({ ...q, spare: q.n - (q.k === 'tools' ? n * 0.4 : q.k === 'cloth' ? n * 0.4 : 1) })).filter(q => q.spare >= 2).sort((p, q) => q.spare * SEA_GOODS[q.k][2] - p.spare * SEA_GOODS[p.k][2])[0], seller = free().sort((p, q) => ((q.xp || {}).trade || 0) + q.coop * 0.2 - ((p.xp || {}).trade || 0) - p.coop * 0.2 || p.id - q.id)[0];
  if (rich && seller) { W.trade = seller.id; const q = Math.max(1, Math.min(6, Math.floor(rich.spare))); Z.deal = { k: rich.k, n: q, v: Math.max(2, Math.round(q * SEA_GOODS[rich.k][2] * (isleHungry(S, g) ? 0.55 : 0.9))) }; }
  for (const m of free()) { const f = Object.entries(m.bonds || {}).find(([id, b]) => (b[0] === 'enemy' || b[0] === 'rival') && free().some(q => q.id === +id)); if (f) { W.judge = m.id; W.judge2 = +f[0]; break; } }
  const strong = free().filter(m => m.age < 46 && m.age >= 18).sort((p, q) => ((q.xp || {}).guard || 0) + q.skill - ((p.xp || {}).guard || 0) - p.skill || p.id - q.id)[0]; if (strong) W.strong = strong.id;
  const keeper = free().sort((p, q) => q.age - p.age || p.id - q.id)[0]; if (keeper) W.keeper = keeper.id;
  return guestPick(S, g, busy);
}
function seaHoldLeft(Z) { return SEA_HOLD - Z.grain - Object.values(Z.goods).reduce((s, n) => s + n, 0); }

/* --- the door of the scenes: ['sea', mode, x, y] --- */
function seaDo(S, sc, mode, x, y) {
  const Z = S.sea, c = sc.c, a = S._a.get(S.hero.id), P = r => scenePerson(S, sc, r), T = Z && Z.trip; if (!Z || !a) return;
  if (mode === 'plan') { Z.isles[0].known = Z.isles[0].known || S.tick; seaPlan(S, a); if (x) Z.isles[0].lit = 1; }
  else if (mode === 'later') { Z.isles[0].known = Z.isles[0].known || S.tick; Z.st = Z.st === 'calm' ? 'heard' : Z.st; }
  else if (mode === 'rel') { const I = Z.sail ? isleOf(S, Z.sail.isle) : Z; I.rel = clamp((I.rel || 0) + x, -1, 1); }
  else if (mode === 'pay') { const v = Math.min(Z.guest ? Z.grain : T.grain, sceneVal(sc, x)); if (Z.guest) Z.grain -= v; else T.grain -= v; if (y) { const m = P(y); if (m) m.wealth += v; } else if (Z.guest) { const g = S._g.get(Z.g); if (g) g.treasury += v; } }
  else if (mode === 'throw') { T.grain = Math.floor(T.grain * (1 - x)); for (const k in T.goods) T.goods[k] = Math.floor(T.goods[k] * (1 - x)); }
  else if (mode === 'slow') T.days += x;
  else if (mode === 'goods') { const n = sceneVal(sc, y), g = S._g.get(Z.g); Z.goods[x] = (Z.goods[x] || 0) + n; if (g && x !== 'grain') g[x] = Math.max(0, (g[x] || 0) - n); }
  else if (mode === 'deal') { const n = Math.min(sceneVal(sc, x), seaHoldLeft(Z) + sceneVal(sc, y)), v = Math.min(Z.grain, sceneVal(sc, y)), g = S._g.get(Z.g); Z.grain -= v; g.treasury += v; Z.goods[c.kind] = (Z.goods[c.kind] || 0) + n; g[c.kind] = Math.max(0, (g[c.kind] || 0) - n); }
  else if (mode === 'folk') { const m = P(x); if (m && !Z.folk.includes(m.id) && Z.folk.length < 2) { Z.folk.push(m.id); if (y === 'bride') Z.bride = m.id; } }
  else if (mode === 'met') { if (Z.kin) Z.kin.met = 1; }
  else if (mode === 'word') Z.word = x;
  else if (mode === 'fire') Z.fire = 1;
  else if (mode === 'pact') (Z.sail ? isleOf(S, Z.sail.isle) : Z).pact = x;
  else if (mode === 'kept') Z.need = null;
  else if (farDo(S, sc, a, mode, x)) return;
  else if (Z.sail && (threeDo(S, sc, a, mode, x, y) || sailDo(S, sc, a, mode, x, y))) return;
  else if (mode === 'promise') Z.promise = !x ? null : { id: P(x).id, name: P(x).name, sex: P(x).sex, t: S.tick };
  else if (mode === 'woo') { Z.woo = x; if (P('w')) Z.wooId = P('w').id; }
  else if (mode === 'left') Z.left = Math.max(0, Z.left - x);
  else if (mode === 'learn') { const k = Z.craft || c.craft; (a.xp ||= {})[k] = Math.min(1.6, (a.xp[k] || 0) + x); bio(S, a, 'met', `Учится за морем: ${SEA_CRAFT[k][1]}`); }
  else if (mode === 'leave') Z.st = 'leaving';
  else if (mode === 'home') { if (Z.guest) return; const g = S._g.get(a.group), G = Z.after.goods || {}; if (x === 'store' && g) for (const k in G) g[k === 'grain' ? 'treasury' : k] = (g[k === 'grain' ? 'treasury' : k] || 0) + G[k]; if (x === 'sell') a.wealth += c.price; if (x === 'crew') { for (const id of Z.after.crew) { const m = S._a.get(id); if (m) m.wealth += c.each; } a.wealth += c.each; } Z.after.goods = {}; }
  else if (mode === 'drown') { const m = P(x); if (m) { T.crew = T.crew.filter(id => id !== m.id); Z.crew = Z.crew.filter(id => id !== m.id); (T.gone ||= []).push(m.id); taleAside(S, `утонул:${m.id}`, () => removeAgent(S, m, 'lostAtSea')); } }
}
const SEA_CRAFT = { build: ['плотник', 'как здесь ставят срубы'], craft: ['ремесленник', 'как здесь правят железо и сукно'], fish: ['рыбак', 'как здесь ходят за большой рыбой'], farm: ['пахарь', 'как здесь держат поле'], wood: ['лесоруб', 'как здесь валят лес'] };
// what the answer will do, for the card (58-scenes-plain)
function seaGives(S, sc, e, add) {
  const Z = S.sea, [, m, x, y] = e, v = q => sceneVal(sc, q), hold = Z && (Z.guest ? Z.grain : Z.trip ? Z.trip.grain : 0);
  if (m === 'pay') { const n = Math.min(hold, v(x)); if (n > 0) add(`−${fmtM(n)} зерна из лодки`, 'pay'); }
  else if (farGives(S, sc, e, add) || threeGives(S, sc, e, add) || sailGives(S, sc, e, add)) return;
  else if (m === 'throw') add(x > 0.6 ? 'груз пропадёт почти весь' : 'часть груза пропадёт', 'pay');
  else if (m === 'slow') add(`в море на ${x} ${pl(x, 'день', 'дня', 'дней')} дольше`, 'pay');
  else if (m === 'rel') add(`${S.sea.guest ? 'здесь' : 'на том берегу'} ${x > 0 ? 'к вам станут теплее' : 'вас запомнят недобро'}`, x > 0 ? 'good' : 'bad');
  else if (m === 'folk') add(`${S._a.get(sc.cast[x]).name} сядет в вашу лодку`, 'good');
  else if (m === 'deal') { add(`−${fmtM(v(y))} зерна из лодки`, 'pay'); add(`+${v(x)} ${SEA_GOODS[sc.c.kind][1]}`, 'gain'); }
  else if (m === 'goods') add(`+${v(y)} ${SEA_GOODS[x][1]}`, 'gain');
  else if (m === 'left') add(x > 1 ? 'времени здесь почти не останется' : 'на другое времени станет меньше', 'pay');
  else if (m === 'learn') add('вы научитесь новому', 'good');
  else if (m === 'plan') add('на берегу начнут строить лодку', 'good');
  else if (m === 'pact') add(x === 'guest' ? 'два берега станут друзьями' : 'два берега станут торговать', 'good');
  else if (m === 'promise') { if (x) add('вы дадите обещание', 'word'); }
  else if (m === 'fire') add('дома узнают, что вы живы', 'good');
  else if (m === 'home') { if (x === 'store') add('всё привезённое уйдёт в общий запас', 'pay'); else if (x === 'sell') add(`+${fmtM(sc.c.price)} зерна`, 'gain'); else if (x === 'crew') add(`каждому по ${fmtM(sc.c.each)} зерна`, 'gain'); }
}

/* --- for the page --- */
// the words he knows, for the page: theirs and ours
const seaWords = L => ({ n: farKnown(L), all: FAR_BOOK.length, list: Object.entries(L.words).filter(([w]) => FAR_BOOK.includes(w)).sort((p, q) => q[1] - p[1]).map(([w]) => [farWord(L, w), w]) });
// what is known at home of one of the islands
function seaIsle(S, I) {
  const C = I.cast, q = C && C.st === 'here' && S._a.get(C.here), host = I.far && farHost(S, I); return { id: I.id, far: I.far || 0, way: I.way || SEA_WAY, name: I.name || '', known: I.known || 0, met: I.met || 0, visits: I.visits || 0, rel: I.rel || 0, pact: I.pact || '', lit: I.lit || 0, last: I.last || 0, n: I.met && I.dig ? I.dig.n : 0, hungry: I.met && I.dig ? I.dig.hungry : 0, map: I.map || '', at: I.at || [],
    need: I.need ? { v: I.need.v, left: I.need.until - S.tick } : null, promise: I.promise ? { name: I.promise.name, sex: I.promise.sex, t: S.tick - I.promise.t } : null, ...(I.far && { words: seaWords(I.lang), vow: I.vow || 0, host: host ? { id: host.id, name: host.name, sex: host.sex } : null, cast: C ? { name: C.name, sex: C.sex, st: C.st, away: q && !host ? 1 : 0, told: I.told || 0 } : null }) };
}
function seaView(S) {
  const Z = S.sea, H = S.hero, a = H && !H.dead && S._a.get(H.id); if (!Z || !a) return null;
  if (Z.guest) return { guest: 1, st: Z.st, left: Z.left, stay: Z.stay || SEA_STAY, far: Z.far || 0, tol: Z.far ? farTol(S) : 0, ...(Z.far && { words: seaWords(Z.lang) }), lead: (S._g.get(Z.g) || {}).leader, g: Z.g, name: (S._g.get(Z.g) || {}).name || '', at: Z.at, grain: Z.grain, goods: Z.goods, hold: SEA_HOLD, folk: Z.folk.slice(), places: seaAsk(S) ? [] : guestPlaces(S), kin: Z.kin, rel: Z.rel, home: Z.home.name, ask: !!seaAsk(S) };
  const I = seaAim(S), K = Z.isles[0], B = Z.boat, away = seaAway(S), p = B ? B.p / B.need : 0, g1 = a.group && S._g.get(a.group), spot = B || K.known || K.key ? B || seaShore(S, g1 && g1.home ? g1.home : a) : null;
  const g0 = a.group && S._g.get(a.group), pace = B && Z.st === 'build' ? ([a, ...Z.crew.map(id => S._a.get(id))].filter(m => seaFree(S, m)).reduce((s, m) => s + seaHand(m), 0) + (g0 ? Math.min(1.2, g0.members.length * 0.03) : 0)) * (seasonOf(S.tick, S.climate) === 0 ? 0.4 : 1) : 0;
  return { st: Z.st, away, known: K.known || 0, kin: K.kin ? { ...seaKinWords(S, K), x: K.kin.x, dead: K.kin.seen || K.kin.dead && K.met ? K.kin.dead || 0 : 0, seen: K.kin.seen || 0 } : null, isle: seaIsle(S, I), isles: Z.isles.filter(q => q === K || q.key && (q.known || q.met)).map(q => seaIsle(S, q)),
    sail: Z.sail ? { k: Z.sail.k, isle: Z.sail.isle, at: Z.sail.at, ids: Z.sail.ids.slice(), stay: Z.sail.stay.slice(), dead: Z.sail.dead.slice(), boats: Z.sail.boats, name: Z.sail.name, won: Z.sail.won || 0, robbed: Z.sail.robbed || 0, fell: Z.sail.fell || [], cap: Z.sail.cap || 0, with: Z.sail.with ? { isle: Z.sail.with.isle, name: Z.sail.with.name, ids: Z.sail.with.ids.slice() } : null } : null, three: threeView(S),
    spot: spot ? { x: spot.x, y: spot.y, dx: spot.dx, dy: spot.dy } : null,
    boat: B ? { x: B.x, y: B.y, dx: B.dx, dy: B.dy, water: B.water, p, step: SEA_STEP.find(q => p < q[0])[1], left: pace > 0 ? Math.ceil((B.need - B.p) / pace) : 0, done: p >= 1 } : null, crew: Z.crew.slice(), seats: SEA_CREW, hold: Math.floor(clamp(a.wealth - 1, 0, SEA_HOLD)), wait: Math.max(0, Z.wait - S.tick), no: B ? seaNo(S, a) : '', trip: Z.trip ? { isle: Z.trip.isle, d: Z.trip.d, days: Z.trip.days, crew: Z.trip.crew.slice(), grain: Z.trip.grain, goods: Z.trip.goods, folk: Z.trip.folk.map(q => q.name) } : null, after: Z.after || null, ask: !!seaAsk(S) };
}
