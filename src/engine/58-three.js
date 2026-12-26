/* ---------- «За морем», part four: two foreign shores meet at ours (58-sea-sails, 58-tongue; scenes — 58-three-scenes) ----------
   Each of the two islands knows of the other only from the hero. One summer both boats come to his beach at once, and he is
   the only man there who understands both. What he says for them is what they hear: that is his power here and his risk.
   - S.sea.three = {st, t, rel, lies, fairs, w, m}: what stands between the two islands; rel is theirs, not the hero's.
     st: 'met' — they have seen each other and settled nothing; 'fair' — every summer both boats come to our beach;
     'mid' — they trade only through the hero, because he told them so; 'apart' — each keeps to its own water.
   - Z.sail.with is the second boat: {isle, name, ids, give, moves}. Those who came in both are S.guests; when they sail,
     what was done to them here is written on each island (sailGone), what they changed between them too.
   - A lie of the interpreter is kept with its day and comes out in a year or so: tongues are learned.
   - Two islands that parted badly fight without us: people die there and bread moves there, and then somebody comes to ask. */
const THREE_YEAR = 300;   // days between two fairs, at the least: they come in the warm half of a year
const THREE_LIE = 300;    // so long nobody notices what the interpreter has said
const THREE_PICK = 3;     // things he can do at one fair before the wind turns
const threeOf = S => (S.sea && S.sea.three) || null;
const threeSide = (S, id) => { const V = S.sea.sail, q = V && V.with; return isleOf(S, q && q.ids.includes(id) ? q.isle : V.isle); }; // whose man he is
const threeWarm = S => seasonOf(S.tick, S.climate) === 2 || seasonOf(S.tick, S.climate) === 3;
// he who spoke for his island last time speaks for it again; else its elder; else anybody who can row
function threeLead(W, G, id) { const ok = m => m && m.group === G.id && !unfree(m) && !awayOf(W, m) && m.age >= 17 && m.age < 68, p = id && W._a.get(id), L = W._a.get(G.leader); return ok(p) ? p : ok(L) ? L : sailMen(W, G)[0] || null; }
// four in a boat: the elder, the one the hero knows there, and the unwed: a fair is a fair
function threeCrew(W, G, I, id, not = []) {
  const l = threeLead(W, G, id); if (!l) return null; const C = I.cast, own = W._a.get(I.kin ? I.kin.y : C && C.st === 'back' ? C.id : 0), L = [l]; if (own && own !== l && own.group === G.id && !unfree(own) && !awayOf(W, own) && own.age < 66 && !not.includes(own.id)) L.push(own);
  for (const m of sailMen(W, G, [...L.map(q => q.id), ...not]).filter(q => q.spouse || !sailSmall(W, q)).sort((p, q) => sailSmall(W, p) - sailSmall(W, q) || (p.spouse ? 1 : 0) - (q.spouse ? 1 : 0) || p.age - q.age || p.id - q.id)) if (L.length < (sailSmall(W, m) ? 2 : 4)) L.push(m); return L.length > 1 ? L : null;
}
// what they bring: what they can spare, else what they have made for it over the winter (made: it is not taken from their store)
function threeGoods(W, G, I, not = '') {
  const D = isleSpare(W, G).filter(q => q.k !== not && q.spare >= 4)[0]; if (D) return { k: D.k, n: Math.min(8, Math.floor(D.spare * 0.7)) };
  const L = ['cloth', 'salt', 'tools', 'iron'].filter(k => k !== not); return { k: L[Math.floor(randomAt(hash32(`${I.seed}|товар`)) * L.length)], n: clamp(Math.round(G.members.length / 8), 4, 6), made: 1 };
}
const threeDeals = (W, G, I, F, W2, G2, B) => { const deal = threeGoods(W, G, I); return { deal, with: { I: F, ids: B, name: G2.name, deal: threeGoods(W2, G2, F, deal.k) } }; };
// both boats together; null while one of them cannot come
function threeBoth(S, I, W, G) {
  const F = farOf(S), T = threeOf(S) || {}; if (I.far || !I.met || !F || !F.met || !F.key || !isleWarm(S, F) || !threeWarm(S) || I.rel < -0.2 || F.rel < -0.2) return null; const C = F.cast; if (C && C.st === 'here' && !C.sought && !F.told) return null; // they think him drowned: that is another story
  const W2 = isleAt(S, F), G2 = isleHome(W2, F), A = G2 && threeCrew(W, G, I, T.w), B = A && threeCrew(W2, G2, F, T.m); return B ? { ids: A, ...threeDeals(W, G, I, F, W2, G2, B) } : null;
}
const threeEar = (S, F) => farHost(S, F) || farKnown(F.lang) >= 6; // else he cannot stand between them
Object.assign(SAILS, {
  // both at once, for the first time (or again, when the first time has settled nothing)
  three: { w: 16, can(S, a, g, I, W, G) { const T = threeOf(S), F = farOf(S); if (I.far || !F || T && (T.st !== 'met' || T.rel < -0.15 || S.tick - T.t < 500) || S.tick - Math.max(I.last || -1e9, F.last || -1e9) < 110 || !threeEar(S, F)) return null; return threeBoth(S, I, W, G); } },
  fair: { w: 40, can(S, a, g, I, W, G) { const T = threeOf(S); return T && T.st === 'fair' && S.tick - T.t >= THREE_YEAR ? threeBoth(S, I, W, G) : null; } },
  mid: { w: 24, can(S, a, g, I, W, G) { const T = threeOf(S); return T && T.st === 'mid' && S.tick - T.t >= THREE_YEAR ? threeBoth(S, I, W, G) : null; } },
  // they have fought: the one who was robbed comes to ask for help
  feud: { w: 10, far: 2, can(S, a, g, I, W, G) {
    const T = threeOf(S), F = farOf(S); if (!T || !F || T.st === 'fair' || T.rel > -0.15 || S.tick - T.t < 240 || S.tick - sailTold(S, 'feud') < 900 || I.rel < -0.25) return null; const J = I.far ? S.sea.isles[0] : F; if (!J.key || !isleWarm(S, J)) return null; const W2 = isleAt(S, J), G2 = isleHome(W2, J); if (!G2 || sailMen(W, G).length < 6 || isleHungry(W, G) && !isleHungry(W2, G2)) return null; // the hungry one robs
    if (!isleHungry(W2, G2) && dramaRoll(S, `three:who:${T.t}`) < 0.5 !== !!I.far) return null; const l = threeLead(W, G, I.far ? T.m : T.w), L = l && [l, ...sailMen(W, G, [l.id]).filter(m => !sailSmall(W, m)).slice(0, 2)]; if (!L || L.length < 2) return null;
    return { ids: L, foe: J.id, pre: () => threeRob(S, I, J, L.map(m => m.id)) };
  } }
});
// a night on another shore: who fell, what was carried off
function threeRob(S, I, J, not) {
  const pick = (W, G, n, k) => { const L = sailMen(W, G, [...not, I.kin ? I.kin.y : 0, J.kin ? J.kin.y : 0, (I.cast || J.cast || {}).id || 0]).filter(m => m.age < 58), out = []; for (let i = 0; i < n && L.length > 3; i++) { const m = dramaPick(S, `three:${k}:${i}`, L); L.splice(L.indexOf(m), 1); out.push({ name: m.name, sex: m.sex }); taleAside(W, `набег:${m.id}`, () => removeAgent(W, m, 'war')); } return out; };
  let v = 0; const dead = isleTouch(S, I, W => { const G = isleHome(W, I), n = 1 + (dramaRoll(S, 'three:hard') < 0.4 ? 1 : 0), D = pick(W, G, n, 'here'); v = Math.floor(Math.max(0, G.treasury) * 0.3); G.treasury -= v; log(W, 'war', `Ночью в «${G.name}» приходят лодки с другого острова`, G.home.x, G.home.y, G.hue, { gs: [G.id] }); return D; });
  isleTouch(S, J, W => { const G = isleHome(W, J); if (G) { G.treasury += v; pick(W, G, dramaRoll(S, 'three:foe') < 0.5 ? 1 : 0, 'there'); } }); return { n: dead.length, who: dead[0] || null, v };
}
// the boats are here: what is remembered of it
function threeStart(S, k, c) {
  const Z = S.sea, V = Z.sail, T = Z.three ||= { st: 'met', t: S.tick, rel: 0, lies: [], fairs: 0 }; if (c.with) { T.w = sailId(isleOf(S, V.isle), V.ids[0]); T.m = sailId(isleOf(S, V.with.isle), V.with.ids[0]); if (k === 'three') T.rel = Math.max(0, T.rel * 0.5); }
  T.t = S.tick; V.n = 0; V.done = {}; if (k === 'fair') { T.fairs++; const p = V.deal, q = V.with.deal; const put = (d, A, B) => { const n = Math.ceil(d.n / 2); if (!d.made) (A.moves ||= []).push([d.k, -n]); (B.moves ||= []).push([d.k, n]); }; put(p, V, V.with); put(q, V.with, V); } // they change with each other whatever he does
}
// two of the unwed: one of ours, one of those who came
function threePair(S, a, g) {
  const free = m => !m.spouse && !unfree(m) && m.age >= 18 && m.age < 38, L = g.members.map(id => S._a.get(id)).filter(m => m && m !== a && free(m) && !awayOf(S, m) && m.mother !== a.id && m.father !== a.id), V = S.sea.sail, named = new Set([a, ...[V.ids[0], V.with.ids[0]].map(id => S._a.get(id)), S._a.get(g.leader)].filter(Boolean).map(m => m.name)); let best = null;
  for (const z of S.guests || []) if (free(z) && !named.has(z.name) && z.id !== V.ids[0] && z.id !== V.with.ids[0]) for (const y of L) if (y.sex !== z.sex && y.name !== z.name && !named.has(y.name)) { const d = Math.abs(y.age - z.age) + (y.age > 30 ? 2 : 0); if (!best || d < best.d) best = { y, z, d }; } return best && best.d < 12 ? best : null;
}
const threeDue = (S, T) => T.lies.filter(q => S.tick - q.t > THREE_LIE)[0] || null;

/* --- the door of these scenes; true: it was theirs --- */
function threeDo(S, sc, a, mode, x, y) {
  const Z = S.sea, V = Z.sail, T = Z.three, P = r => scenePerson(S, sc, r); if (!V || !T) return false; const I = isleOf(S, V.isle), F = V.with && isleOf(S, V.with.isle), g = S._g.get(a.group);
  if (mode === 'calm') T.rel = clamp(T.rel + x, -1, 1);
  else if (mode === 'rel2') { if (F) F.rel = clamp((F.rel || 0) + x, -1, 1); }
  else if (mode === 'lie') T.lies.push({ k: x, t: S.tick });
  else if (mode === 'clear') T.lies = [];
  else if (mode === 'hand') { V.give -= x; V.with.give += x; } // bread from one boat to the other
  else if (mode === 'three') { T.st = x === 'oath' ? 'fair' : x; if (x === 'oath') { T.oath = 1; I.pact = F.pact = 'guest'; } else if (x === 'fair') { I.pact ||= 'trade'; F.pact ||= 'trade'; } else if (x === 'apart') T.rel = Math.max(T.rel, 0.02); }
  else if (mode === 'again') { T.st = 'met'; T.rel = 0; T.t = S.tick - 420; }
  else if (mode === 'fairbuy') { const v = sceneVal(sc, x); if (SAIL_V(S, { chief: g.leader === a.id, store: g.treasury, own: a.wealth }, v) === 1) g.treasury -= v; else a.wealth -= v; for (const [q, s] of [[V, V.deal], [V.with, V.with.deal]]) if (s) { const n = Math.floor(s.n / 2); g[s.k] = (g[s.k] || 0) + n; if (!s.made) (q.moves ||= []).push([s.k, -n]); q.give += v / 2; } }
  else if (mode === 'cut') a.wealth = Math.max(0, a.wealth + sceneVal(sc, x));
  else if (mode === 'match') { const y0 = P('y'), m = sailStay(S, a, sc.cast.z, 0, sc); if (m && y0 && !y0.spouse && !m.spouse && y0.sex !== m.sex) { const [f, h] = y0.sex === 'f' ? [y0, m] : [m, y0]; taleAside(S, `свадьба:${m.id}`, () => marry(S, f, h)); V.wed = [y0.id, m.id]; } }
  else if (mode === 'pick') { V.n++; V.done[x] = 1; const due = threeDue(S, T); V.next = due && !V.lied ? 'sail.lie' : `sail.${V.k}`; if (V.k === 'mid' && !(due && !V.lied)) V.next = ''; }
  else if (mode === 'after') V.next = V.k === 'fair' ? 'sail.fair' : '';
  else if (mode === 'teach') T.teach = (T.teach || 0) + 1;
  else if (mode === 'side') { const J = isleOf(S, V.foe); J.rel = clamp((J.rel || 0) - 0.5, -1, 1); T.rel = clamp(T.rel - 0.2, -1, 1); isleTouch(S, J, W => { const G = isleHome(W, J), L = G ? sailMen(W, G, [J.kin ? J.kin.y : 0, (J.cast || {}).id || 0]) : [], m = L.length > 3 && dramaPick(S, 'three:side', L); if (m) taleAside(W, `ответ:${m.id}`, () => removeAgent(W, m, 'war')); }); if (x) { const L = sailOurs(S, a).filter(m => m !== a && m.id !== a.spouse), m = dramaPick(S, 'three:fell', L.slice(0, 6)); if (m) { V.lost = { id: m.id, name: m.name, sex: m.sex }; bio(S, m, 'war', 'Гибнет за морем в чужой ссоре'); taleAside(S, `пал:${m.id}`, () => removeAgent(S, m, 'war')); } } }
  else return false;
  return true;
}
function threeGives(S, sc, e, add) {
  const V = S.sea && S.sea.sail, T = threeOf(S), [, m, x] = e, c = sc.c, nm = r => (S._a.get(sc.cast[r]) || {}).name; if (!V || !T) return false;
  if (m === 'calm') { if (Math.abs(x) >= 0.05) add(x > 0 ? 'два берега станут ближе' : 'два берега станут злее друг к другу', x > 0 ? 'good' : 'bad'); }
  else if (m === 'rel2') add(`«${c.bname}» ${x > 0 ? 'станет к вам теплее' : 'запомнит вас недобро'}`, x > 0 ? 'good' : 'bad');
  else if (m === 'lie') add('однажды это может всплыть', 'word');
  else if (m === 'hand') add(x > 0 ? `«${c.aname}» поделится хлебом` : `«${c.bname}» поделится хлебом`, 'good');
  else if (m === 'three') add({ fair: 'каждое лето у вас будет торг трёх берегов', oath: 'три берега станут друзьями и будут съезжаться к вам', mid: 'торговать будут только через вас', apart: 'каждый останется при своём, войны не будет', met: 'ничего не решится' }[x], x === 'met' ? 'pay' : 'good');
  else if (m === 'again') add('обе лодки снова приплывут к вам', 'good');
  else if (m === 'fairbuy') { const v = sceneVal(sc, x); add(`−${fmtM(v)} зерна${SAIL_V(S, c, v) === 1 ? ' из общего запаса' : ''}`, 'pay'); for (const s of [V.deal, V.with.deal]) if (s && s.n > 1) add(`+${Math.floor(s.n / 2)} ${SEA_GOODS[s.k][1]} деревне`, 'gain'); }
  else if (m === 'cut') { const v = sceneVal(sc, x); add(v > 0 ? `+${fmtM(v)} зерна вам` : `−${fmtM(-v)} зерна`, v > 0 ? 'gain' : 'pay'); }
  else if (m === 'match') add(`${nm('z')} останется у вас, и будет свадьба`, 'good');
  else if (m === 'side') { add(`«${c.foe}» запомнит вас недобро`, 'bad'); if (x) add('один из ваших не вернётся', 'bad'); }
  else return ['clear', 'pick', 'after', 'teach'].includes(m);
  return true;
}
// for the page: what stands between the two
const threeView = S => { const T = threeOf(S); return T ? { st: T.st, rel: T.rel, fairs: T.fairs, oath: T.oath || 0, t: T.t } : null; };
// for the checks and the pictures: both boats today
function threeStage(S, k = 'three', o = {}) {
  farStage(S, 'words'); const Z = S.sea, a = S._a.get(S.hero.id), I = Z.isles[0], F = farOf(S); F.met = 1; for (const J of [I, F]) if (J.key || isleWarm(S, J)) { if (!J.key) isleBase(S, J); J.name ||= isleHome(isleAt(S, J), J).name; } if (F.cast) F.cast.sought = S.tick; if (o.words !== undefined) { F.lang.words = {}; farLearn(F.lang, o.words, S.tick); } while (!isleWarm(S, I)) I.from -= 30; if (!I.key) { isleBase(S, I); I.dig = isleDigest(isleAt(S, I)); }
  if (k !== 'three') { Z.three = { st: k === 'fair' ? 'fair' : k === 'mid' ? 'mid' : 'met', t: S.tick - 400, rel: k === 'feud' ? -0.4 : 0.5, lies: o.lie ? [{ k: o.lie, t: S.tick - 400 }] : [], fairs: 0 }; } const J = o.far ? F : I, W = isleAt(S, J), G = isleHome(W, J);
  const c = k === 'feud' ? (() => { const l = threeLead(W, G), L = l && [l, ...sailMen(W, G, [l.id]).slice(0, 2)], X = J === I ? F : I; return L && { ids: L, foe: X.id, pre: () => threeRob(S, J, X, L.map(m => m.id)) }; })() : (() => { const W2 = isleAt(S, F), G2 = isleHome(W2, F), A = threeCrew(W, G, I), B = G2 && threeCrew(W2, G2, F); return A && B && { ids: A, ...threeDeals(W, G, I, F, W2, G2, B) }; })();
  return c ? sailIn(S, a, k, J, c) : null;
}
