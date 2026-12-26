/* ---------- «За морем», part three: an island of another blood and another tongue (58-sea; scenes — 58-scenes-yonder) ----------
   The first island is settled by those whom a storm parted from ours: one language, one homeland. The second one is not.
   Its people came from another shore for another reason, their names sound otherwise, and nothing they say is understood.
   - It is a world of the engine like the first one. It begins to be counted when the first shore has been met: nobody in
     the village thinks of a second one before that. I.far marks it.
   - One of its people is thrown out by the sea on the hero's beach (sail.drift). There he is mourned; here he is a mouth, a
     pair of hands and the only one who can teach a word. What becomes of him is the thread of everything after.
   - The tongue is a book of words: I.lang = {seed, syl, words}. A line of theirs is written in our words, each marked
     [the word of the book|as it stands here]; one hears it with the words he knows in our tongue and the rest in theirs
     (farHear). So what they want of him can be read, half read or guessed, and the answers depend on that, not on a die.
   - With one of their own beside him who speaks for both, he hears everything. Chance is dramaRoll, as everywhere here. */
const FAR_WAY = 4;        // days there, days back
const FAR_AFTER = 60;     // days between the first shore met and the day the second one begins to be counted
const FAR_STAY = 6;       // things he can do there before the weather breaks
const FAR_LESSON = 12;    // days for a word, while one of them lives in the hero's village
const FAR_HOME = 16;      // so many words one can teach at a hearth; the rest are learned there
const FAR_TALK = 16;      // with so many words one can already speak
const FAR_BOOK = ['вода', 'хлеб', 'имя', 'огонь', 'дом', 'дай', 'море', 'садись', 'лодка', 'друг', 'рука', 'возьми', 'мать', 'живой', 'нож', 'дети', 'уходи', 'чужой', 'менять', 'голод', 'мёртвый', 'земля', 'брат', 'зима', 'завтра', 'спасибо'];
const farOf = S => (S.sea && !S.sea.guest && S.sea.isles || []).find(I => I.far) || null;
const farRoll = (I, k) => randomAt(hash32(`${I.seed}|${k}`));

/* --- the island: another homeland, another sky, another shape of land --- */
function farNew(S) {
  const seed = hash32(`${S.seed}|остров|2`), r = k => randomAt(hash32(`${seed}|${k}`)), from = (k, list) => list[Math.floor(r(k) * list.length)], H = S.homelands || [], own = new Set(H.flatMap(q => q.syl || [])), all = SYL.map((_, i) => i);
  let syl = all.filter(i => !own.has(i) || r(`слог${i}`) < 0.25); if (syl.length < 12) syl = [...new Set([...syl, ...all.slice().sort((p, q) => r(`слог${p}`) - r(`слог${q}`) || p - q)])].slice(0, 12).sort((p, q) => p - q); // their names do not sound like ours
  const origin = from('почему', ORIGIN_KEYS.filter(k => !H.some(q => q.origin === k))), a = from('имя1', syl), b = from('имя2', syl.filter(i => i !== a)), nm = SYL[a] + SYL[b];
  return { id: 2, far: 1, seed, t0: Math.max(0, Math.floor(S.tick / 360) - SEA_OLD) * 360, from: S.tick, key: null, baseT: 0, rel: 0, visits: 0, way: FAR_WAY, land: { name: nm[0].toUpperCase() + nm.slice(1), syl, origin }, climate: S.climate === 'south' ? 'temperate' : 'south', shape: from('земля', ['rocky', 'wooded', 'springs', 'large'].filter(k => k !== S.islandType)), lang: { seed, syl, words: {} } };
}
const farWorld = (S, I) => newWorld(I.seed, { ...S.startParams }, { climate: I.climate, island: I.shape, homelands: 1, settlers: I.land.origin, kinland: { name: I.land.name, syl: I.land.syl, origin: I.land.origin } });

/* --- the tongue --- */
const FAR_LEX = new Map();
// all their words at once: no two alike, none of them long, none that could be a name
function farLex(L) {
  const k = `${L.seed}:${L.syl.length}`; let D = FAR_LEX.get(k); if (D) return D; D = {}; const used = new Set(FAR_BOOK), r = q => randomAt(hash32(`${L.seed}|слово|${q}`)), soft = ['к', 'ш', 'т', 'х', 'м', 'к', 'ш'], hard = ['у', 'э', 'о'];
  for (const w of FAR_BOOK) for (let n = 0; ; n++) { const at = q => L.syl[Math.floor(r(`${w}|${n}|${q}`) * L.syl.length)], a = at(1), b = at(2), s = SYL[a] + SYL[b]; if (n < 60 && (a === b || s[SYL[a].length - 1] === s[SYL[a].length])) continue; const end = /[аеиоуыэюя]$/.test(s) ? soft : hard, v = s + end[Math.floor(r(`${w}|${n}|3`) * end.length)];
    if (used.has(v) && n < 90) continue; used.add(v); D[w] = v; break; }
  if (FAR_LEX.size > 12) FAR_LEX.clear(); FAR_LEX.set(k, D); return D;
}
const farWord = (L, w) => farLex(L)[w] || w, farKnown = L => FAR_BOOK.filter(w => L.words[w]).length, farUp = s => s[0].toUpperCase() + s.slice(1);
// a line of theirs in the ears of one who knows these words
const farHear = (L, raw) => raw.replace(/\[([^|\]]+)\|([^\]]+)\]/g, (m, w, t) => (L.words[w] ? t : /^[А-ЯЁ]/.test(t) ? farUp(farWord(L, w)) : farWord(L, w)));
const farClear = (L, raw) => [...raw.matchAll(/\[([^|\]]+)\|/g)].every(m => L.words[m[1]]);
// words: a list «хлеб дети», or how many of the next ones; what has been learned is given back
function farNext(L, n) { return FAR_BOOK.filter(w => !L.words[w]).slice(0, n); }
function farLearn(L, words, t = 1) { const got = (typeof words === 'number' ? farNext(L, words) : words.split(' ')).filter(w => FAR_BOOK.includes(w) && !L.words[w]); for (const w of got) L.words[w] = t || 1; return got; }
const farPairs = (L, list) => list.map(w => `${farWord(L, w)} — это ${w}`).join(', ');
// the tongue of the place he stands in, or of the island they came from
const farLang = S => { const Z = S.sea; if (Z.guest) return Z.lang || null; const I = Z.sail && !Z.sail.with ? isleOf(S, Z.sail.isle) : farOf(S); return (I && I.lang) || null; };
// every word of that tongue as it sounds, with ours where he knows it: for the page
const farBook = S => { const L = S.sea && (farLang(S) || (farOf(S) || {}).lang); return L ? FAR_BOOK.map(w => [farWord(L, w), L.words[w] ? w : '']) : []; };
// can one talk with that island: enough words, or one of theirs who lives beside him
const farTalks = (S, I) => !I.lang || farKnown(I.lang) >= FAR_TALK || !!farHost(S, I);
const farHost = (S, I) => { const C = I.cast, q = C && C.st === 'here' && S._a.get(C.here), a = S._a.get(S.hero.id); return q && a && q.group === a.group ? q : null; };

/* --- the one whom the sea gave us --- */
const FAR_KIN = { spouse: ['муж', 'жена', 'мужа', 'жены'], mother: ['', 'мать', '', 'матери'], father: ['отец', '', 'отца', ''], sib: ['брат', 'сестра', 'брата', 'сестры'], child: ['сын', 'дочь', 'сына', 'дочери'] };
function farFamily(W, m) {
  const out = [], put = (id, k) => { const p = id && W._a.get(id); if (p && p !== m && !out.some(q => q.id === p.id)) out.push({ id: p.id, k, sex: p.sex, name: p.name }); };
  put(m.spouse, 'spouse'); put(m.mother, 'mother'); put(m.father, 'father'); for (const o of W.agents) if (o !== m && (m.mother && o.mother === m.mother || m.father && o.father === m.father)) put(o.id, 'sib'); for (const o of W.agents) if (o.mother === m.id || o.father === m.id) put(o.id, 'child');
  return out.slice(0, 6);
}
// who of them still lives in that village
const farNear = (W, C, g) => (C.fam || []).map(q => ({ ...q, m: W._a.get(q.id) })).filter(q => q.m && q.m.group === g.id && !unfree(q.m) && !awayOf(W, q.m) && q.m.age >= 14)[0] || null;
const farKinWord = (q, gen) => FAR_KIN[q.k][(q.sex === 'f' ? 1 : 0) + (gen ? 2 : 0)];
function farPickCast(S, W, G) { // a name that nobody else bears, there or here: the story is told by names
  const n = {}; for (const m of [...G.members.map(id => W._a.get(id)), ...S.agents]) if (m) n[m.name] = (n[m.name] || 0) + 1;
  return sailMen(W, G).filter(m => m.age < 44 && n[m.name] < 2).map(m => { const F = farFamily(W, m), k = new Set(F.map(q => q.k)); return { m, F, v: (k.has('spouse') ? 1.2 : 0) + (k.has('mother') || k.has('father') ? 1.5 : 0) + (k.has('sib') ? 1 : 0) + ((m.xp || {}).fish || 0) - Math.abs(m.age - 25) / 30 }; }).filter(q => q.F.length).sort((p, q) => q.v - p.v || p.m.id - q.m.id)[0] || null;
}
// a quiet day at home, when nothing greater is going on
const farQuiet = (S, a) => { const g = a.group && S._g.get(a.group); return !!g && !!g.home && !g.dead && !seaAsk(S) && !S.sea.sail && !a.visit && !awayOf(S, a) && !tableOn(S) && !mutOn(S) && !elderOn(S) && !hgrOn(S) && seasonOf(S.tick, S.climate) !== 0 && S.tick - (S.hero.stopT ?? -1e9) >= 5 && !(S.weather && /storm|fog/.test(S.weather.kind)); };
function farDay(S, a) {
  const Z = S.sea, I = farOf(S); if (!I) { if (!Z.isles[0].met) return; Z.farT ||= S.tick; if (S.tick - Z.farT >= FAR_AFTER) Z.isles.push(farNew(S)); return; }
  const C = I.cast; if (!C) { if (S.tick % 3 === 0 && I.key && isleWarm(S, I) && farQuiet(S, a) && heroHalts(S) < 4 && S.tick - ((Z.last || {}).t ?? -1e9) > 25 && dramaRoll(S, `far:wash:${S.tick}`) < 0.2) farWash(S, a, I); return; }
  if (!C.here && C.st === 'here') return; // he lies on the sand, and nobody has decided yet
  const q = C.st === 'here' ? S._a.get(C.here) : null, near = q && q.group === a.group;
  if (C.st === 'here' && !q) { C.st = 'dead'; C.end = S.tick; }
  if (near && (S.tick - C.t) % FAR_LESSON === 0 && farKnown(I.lang) < FAR_HOME) farLearn(I.lang, 1, S.tick);
  if (!I.known && S.tick - C.t > 90 && !near) { I.known = S.tick; const g = S._g.get(a.group); log(S, 'arc', `На берегу находят весло с чужим узором и четырьмя зарубками: кто-то считал дни пути`, g && g.home ? g.home.x : a.x, g && g.home ? g.home.y : a.y, g ? g.hue : 0, { who: [a.id], gs: g ? [g.id] : [] }); }
  if (I.vow && near && S.tick - I.vow > 900) { I.vow = 0; I.vowBad = S.tick; bump(q, a, -0.3); note(S, 'arc', `${q.name} больше не ${fem(q, 'ходил', 'ходила')} на берег смотреть, готова ли лодка: домой ${fem(q, 'его', 'её')} так и не отвезли`, q.x, q.y, (S._g.get(q.group) || {}).hue || 0, { who: [q.id, a.id], gs: [q.group] }); }
}
// a man on a plank: on his island he is drowned, on ours he opens his eyes
function farWash(S, a, I) {
  const W = isleAt(S, I), G = isleHome(W, I), c = G && farPickCast(S, W, G); if (!c) return null;
  I.g = I.g || G.id; const sc = sailIn(S, a, 'drift', I, { ids: [c.m], cast: { id: c.m.id, name: c.m.name, sex: c.m.sex, face: c.m.face ?? c.m.id, t: S.tick, st: 'here', here: 0, fam: c.F.map(({ id, k, sex, name }) => ({ id, k, sex, name })) } }); return sc;
}
// he goes home: the one they had mourned lives there again, under a new number and the old name
function farBack(W, I, p, x, y) {
  const g = isleHome(W, I), C = I.cast, m = taleAside(W, `вернулся:${C.id}`, () => spawn(W, 'sea', {})); Object.assign(m, { name: C.name, sex: C.sex, age: p.age, life: p.life, skill: p.skill, ambition: p.ambition, coop: p.coop, norm: p.norm, energy: clamp(p.energy, 0.3, 1), xp: { ...p.xp }, wealth: 1, x: x ?? g.home.x, y: y ?? g.home.y, face: C.face, bornT: W.tick - p.age * 360, bio: [...(p.bio || []).slice(-10), [W.tick, 'move', 'Возвращается из-за моря. Дома уже оплакали']] });
  if (g) join(W, m, g, g.leader); for (const q of C.fam) { const o = W._a.get(q.id); if (!o) continue; if (q.k === 'mother') m.mother = o.id; if (q.k === 'father') m.father = o.id; if (q.k === 'child') { if (o.mother === C.id) o.mother = m.id; if (o.father === C.id) o.father = m.id; } o.trust[m.id] = m.trust[o.id] = 0.8; }
  for (const k of W.kids || []) { if (k.mo === C.id) k.mo = m.id; if (k.fa === C.id) k.fa = m.id; }
  const sp = C.fam.find(q => q.k === 'spouse'), o = sp && W._a.get(sp.id); if (o && !o.spouse && o.sex !== m.sex && o.group === m.group) taleAside(W, `снова:${m.id}`, () => marry(W, ...(m.sex === 'f' ? [m, o] : [o, m])));
  C.back = C.id; C.id = m.id; C.st = 'back'; C.end = W.tick; if (g) log(W, 'arc', `${m.name} возвращается из-за моря. В «${g.name}» ${fem(m, 'его', 'её')} давно похоронили`, m.x, m.y, g.hue, { who: [m.id], gs: [g.id] }); return m;
}
// how much he wants home: those who wait there, those he has here, what the hero is to him
function farPull(S, q, a, y, wed) { const t = q.trust[a.id] || 0, sp = q.spouse && S._a.get(q.spouse) || q.wed && !q.spouse; return clamp(0.62 + (y && y.k === 'spouse' && !wed ? 0.25 : 0) + (y && (y.k === 'mother' || y.k === 'father') ? 0.08 : 0) - (wed ? 0.2 : 0) - (sp ? 0.5 : 0) - 0.35 * clamp(t, 0, 1), 0.06, 0.94); }

/* --- on their shore --- */
// who speaks for both: he came in the boat, or he lives there again
const farTol = S => { const C = S.sea.cast; if (!C) return 0; const g = S.guests && S.guests.find(m => m.id === -C.here), m = C.st === 'back' && S._a.get(C.id); return g ? g.id : m && m.group === S.sea.g && !awayOf(S, m) ? m.id : 0; };
function farPlaces(S) {
  const Z = S.sea, g = S._g.get(Z.g), a = S._a.get(S.hero.id), out = []; if (!g || g.dead || !a || Z.st !== 'here') return out; const L = S._a.get(g.leader), C = Z.cast, tol = farTol(S), talk = tol || farKnown(Z.lang) >= FAR_TALK, y = C && !Z.told && C.st !== 'back' ? farNear(S, C, g) : null;
  const home = m => { const h = m && houseOf(g, m.house); return h ? { x: h.x, y: h.y } : { x: g.home.x + (m.id * 7) % 17 - 8, y: g.home.y + (m.id * 11) % 15 - 7 }; }, sand = (o, s) => ({ x: Z.at.x - Z.at.dx * o + Z.at.dy * s, y: Z.at.y - Z.at.dy * o + Z.at.dx * s }), add = (k, scene, m, text, at) => { if (!Z.done[k] && m && !awayOf(S, m)) out.push({ k, scene, id: m.id, text, ...(at || home(m)) }); };
  const P = guestPick(S, g, new Set([...Z.folk, ...(C ? C.fam.map(q => q.id) : []), ...(C && C.st === 'back' ? [C.id] : [])]));
  if (y) add('hearth', 'isle.hearth', y.m, tol && tol < 0 ? `Дом ${nameCase({ name: C.name, sex: C.sex }, 'genitive')}` : 'Дом с поясом на стене');
  if (C && C.st === 'back' && tol) add('old', 'isle.old', S._a.get(C.id), `У ${nameCase({ name: C.name, sex: C.sex }, 'genitive')}`);
  if (Z.need) add('need', 'isle.need', L, 'Обещанный хлеб', { x: g.home.x - 4, y: g.home.y + 7 });
  add('hall', 'isle.hall', L, 'Дом старшего'); if (P.trade) add('mute', 'isle.mute', P.trade.m, 'Товар на песке', sand(18, 20)); const kid = farKid(S, g, Z.who); if (kid && farKnown(Z.lang) < FAR_BOOK.length - 2) add('kids', 'isle.kids', kid, farKids(S, g).length > 1 ? 'Дети у вашей лодки' : 'Ребёнок у вашей лодки', sand(14, -16));
  add('rite', 'isle.rite', L, 'Большой огонь', { x: g.home.x + 9, y: g.home.y - 6 }); if (P.strong) add('strong', 'isle.wrestle', P.strong, 'Круг за домами', { x: g.home.x + 16, y: g.home.y - 9 });
  if (talk) { if (P.poor) add('bread', 'isle.bread', P.poor, 'Дом, где не топят'); if (P.leave) add('leave', 'isle.leave', P.leave, `${P.leave.name} ищет вас`); if (P.master) add('master', 'isle.master', P.master, 'У мастера'); }
  if (Z.free && P.love) { if (!Z.woo) add('woo', 'isle.shy', P.love, 'Кто-то у воды'); else if (Z.woo === 1) { const w = S._a.get(Z.wooId); if (w && !Z.folk.includes(w.id)) add('woo2', talk ? 'isle.woo2' : 'isle.shy2', w, `${w.name} ждёт`); } }
  const w = Z.promise && S._a.get(Z.promise.id); if (w && w.group === g.id && !Z.folk.includes(w.id)) add('promise', 'isle.promise', w, w.spouse ? w.name : `${w.name} ждёт`);
  return out;
}
// the small ones of that village who can already teach a stranger, and the grown one who minds them
const farKids = (S, g) => S.kids.filter(k => k.g === g.id && S.tick - k.t > 3 * 360).sort((p, q) => p.t - q.t);
function farKid(S, g, W) {
  if (W.kid !== undefined) { const m = S._a.get(W.kid); return m && m.group === g.id ? m : null; }
  const m = farKids(S, g).flatMap(k => [k.mo, k.fa]).map(id => S._a.get(id)).filter(q => q && q.group === g.id && q.id !== g.leader && !unfree(q))[0]; W.kid = m ? m.id : 0; return m || null;
}

/* --- the door of these scenes; true: it was theirs --- */
function farDo(S, sc, a, mode, x) {
  const Z = S.sea, P = r => scenePerson(S, sc, r), I = Z.guest ? null : Z.sail ? isleOf(S, Z.sail.isle) : farOf(S), swap = (id, m) => { for (const r in sc.cast) if (sc.cast[r] === id) sc.cast[r] = m.id; };
  if (mode === 'words') { const L = farLang(S); if (L) farLearn(L, x, S.tick); }
  else if (mode === 'known') I.known = I.known || S.tick;
  else if (mode === 'vow') I.vow = S.tick;
  else if (mode === 'told') Z.told = 1;
  else if (mode === 'castfar' || mode === 'castgone') { const V = Z.sail, q = S.guests[0], C = I.cast; S.guests = []; index(S); if (mode === 'castgone') { C.st = 'lost'; C.end = S.tick; } else { const o = S._g.get(sc.c.far), m = seaPerson(S, { ...q, name: C.name, id: C.id, trust: { [a.id]: 0.15 }, bio: [] }, a, I, { g: o, x: o.home.x, y: o.home.y, text: 'Море выносит на чужой берег. Люди показывают дорогу в деревню' }); C.here = m.id; V.stay.push(q.id); swap(q.id, m); } }
  else if (mode === 'castback') { const C = Z.cast, q = S.guests.find(m => m.id === -C.here); if (!q) return true; S.guests = S.guests.filter(m => m !== q); index(S); const m = farBack(S, Z, q, q.x, q.y); (Z.stays ||= []).push(C.here); for (const o of S.guests) { if (q.trust[o.id]) m.trust[o.id] = q.trust[o.id]; if (o.trust[q.id]) o.trust[m.id] = o.trust[q.id]; } swap(q.id, m); Z.told = 1; Z.vow = 0; bump(m, a, 0.2); }
  else if (mode === 'home2') { const C = I.cast, m = S._a.get(C.here); if (!m) return true; Z.sail.qback = { age: m.age, life: m.life, skill: m.skill, ambition: m.ambition, coop: m.coop, norm: m.norm, energy: m.energy, xp: { ...m.xp }, bio: (m.bio || []).slice(-10).map(b => [b[0] - I.t0, b[1], b[2]]) }; I.vow = 0; taleAside(S, `домой:${m.id}`, () => removeAgent(S, m, 'emigr')); }
  else return false;
  return true;
}
function farGives(S, sc, e, add) {
  const [, m, x] = e, who = r => (S._a.get(sc.cast[r]) || {}).name;
  if (m === 'words') { const L = farLang(S), n = L ? (typeof x === 'number' ? farNext(L, x) : x.split(' ').filter(w => !L.words[w])).length : 0; if (n) add(n === 1 ? 'вы узнаете новое слово' : `вы узнаете ${n} ${pl(n, 'новое слово', 'новых слова', 'новых слов')}`, 'good'); }
  else if (m === 'vow') add('вы дадите обещание', 'word');
  else if (m === 'castback') add(`${who('q')} останется дома`, 'good');
  else if (m === 'home2') add(`${who('q')} уплывёт с ними`, 'pay');
  else if (m === 'castfar') add('человек уйдёт к соседям', 'pay');
  else if (m === 'castgone') add('человека больше никто не увидит', 'bad');
  else return ['known', 'told'].includes(m);
  return true;
}
// for the checks and the pictures: k — 'cast' (the sea gives him today), 'known' (he lives here, the way is known), 'words'
function farStage(S, k) {
  seaOpen(S); const Z = S.sea, a = S._a.get(S.hero.id); { const K = Z.isles[0]; K.met = 1; if (K.key && !K.name) K.name = isleHome(isleAt(S, K), K).name; } let I = farOf(S); if (!I) { I = farNew(S); Z.isles.push(I); } while (!isleWarm(S, I)) I.from -= 30; if (!I.key) { isleBase(S, I); I.dig = isleDigest(isleAt(S, I)); } if (Z.sail) sailGone(S);
  if (!I.cast) { const sc = farWash(S, a, I); if (k === 'cast' || !sc) return sc; const x = (S.hero.asks || []).find(q => q.id === sc.ask); if (x) askResolve(S, a, x, 'a', false); sailGone(S); }
  I.known = I.known || S.tick; if (k === 'words') farLearn(I.lang, FAR_BOOK.length, S.tick); return I;
}
