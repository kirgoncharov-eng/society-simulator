/* ---------- «За морем», part two: their sails at our shore (58-sea, scenes — 58-scenes-visit) ----------
   The other island does not wait to be found. It builds boats too: its people come to trade, to look for those the storm
   parted from them, to ask for bread, to bring bread, and, where the hero has made them enemies, to take it.
   - S.sea.sail is the boat that stands at our shore now; those who came in it are S.guests, as the hero's own crew is on
     the other side: this world does not feed, marry or bury them. Their ids are the ids of their island with a minus.
   - On their own island they are away for these days (m.sea). What happens to them here is written there when they sail:
     who stayed is gone from it, who died is dead there, what they were given is in their store.
   - A sail comes for a reason that is true on that island and in the hero's words with it; never in winter, never while he
     is away or while something great is going on at home. Chance is dramaRoll. */
const SAIL_GAP = 100;     // days between two boats
const SAIL_FIRST = 560;   // the fire has been seen, and he has not sailed: they come themselves, in his second year
const SAIL_FULL = 5;      // so many times has the clock stopped for him within a year: only those who come to rob do not wait for a better day
const SAIL_HELP = 100;    // days he has to bring what he promised
const sailOf = S => (S.sea && !S.sea.guest && S.sea.sail) || null;
const sailId = (I, id) => (id < 0 ? -id - (I.id - 1) * 100000 : -(id + (I.id - 1) * 100000)); // a person of that island here, and one of ours there
const sailTold = (S, k) => (S.sea.told2 || {})[k] ?? -1e9;
const sailFood = (S, g) => Math.round(isleFood(S, g) * 10) / 10;

// what they have more than they need: for the market here and there
function isleSpare(W, g) {
  const n = g.members.length; return Object.keys(SEA_GOODS).filter(k => k !== 'grain').map(k => ({ k, n: g[k] || 0 })).map(q => ({ ...q, spare: q.n - (q.k === 'tools' || q.k === 'cloth' ? n * 0.4 : 1) })).filter(q => q.spare >= 2).sort((p, q) => q.spare * SEA_GOODS[q.k][2] - p.spare * SEA_GOODS[p.k][2]);
}
const isleHome = (W, I) => { const g = I.g && W._g.get(I.g), y = I.kin && W._a.get(I.kin.y); return (g && g.home && !g.dead ? g : null) || (y && y.group && W._g.get(y.group) && W._g.get(y.group).home ? W._g.get(y.group) : null) || W.groups.filter(q => q.home && !q.dead).sort((p, q) => q.members.length - p.members.length || p.id - q.id)[0] || null; };
// the island as it is today, changed by hand: from now on it is counted from here
function isleTouch(S, I, fn) { const W = isleAt(S, I), out = fn(W); I.key = isleStore(W); I.baseT = S.tick; ISLE_LIVE.get(`${S.seed}:${I.seed}`).key = I.key; I.dig = isleDigest(W); return out; }
const sailSmall = (W, m) => (W.kids || []).some(k => k.mo === m.id || k.fa === m.id);
const sailMen = (W, g, not = []) => g.members.map(id => W._a.get(id)).filter(m => m && m.id !== g.leader && !not.includes(m.id) && !unfree(m) && !awayOf(W, m) && m.age >= 17 && m.age < 60);

/* --- why a boat would come today: each reason says who sails --- */
const SAILS = {
  // he has seen their fire and has not come: they come
  first: { w: 9, can(S, a, g, I, W, G) { if (I.met || I.far || !I.known || S.tick - I.known < SAIL_FIRST || S.sea.st === 'build') return null; const y = I.kin && W._a.get(I.kin.y), lead = y && !unfree(y) && y.group ? y : sailMen(W, G).sort((p, q) => q.ambition - p.ambition || p.id - q.id)[0]; if (!lead) return null; return { ids: [lead, ...sailMen(W, G, [lead.id]).filter(m => !sailSmall(W, m)).sort((p, q) => q.energy - p.energy || p.id - q.id).slice(0, 3)] }; } },
  // «огонь на мысу — значит, есть что менять»
  trade: { w: 5, can(S, a, g, I, W, G) { if (!I.pact || S.tick - Math.max(sailTold(S, 'trade'), I.last || -1e9) < 330 + 140 * Math.min(4, (S.sea.came || {}).trade || 0)) return null; const D = isleSpare(W, G)[0]; if (!D) return null; const m = sailMen(W, G).sort((p, q) => ((q.xp || {}).trade || 0) + q.coop * 0.2 - ((p.xp || {}).trade || 0) - p.coop * 0.2 || p.id - q.id); if (!m.length) return null; const n = Math.max(2, Math.min(8, Math.floor(D.spare))); return { ids: m.slice(0, 3), deal: { k: D.k, n, v: Math.max(3, Math.round(n * SEA_GOODS[D.k][2] * (I.pact === 'guest' ? 0.8 : 1))) } }; } },
  // strangers: they look for the one whom the sea took from them (58-tongue)
  seek: { w: 12, far: 1, can(S, a, g, I, W, G) { const C = I.cast, q = farHost(S, I); if (!q || C.sought || awayOf(S, q) || S.tick - C.t < (I.told ? 260 : 620)) return null; const y = farNear(W, C, G); if (!y || y.m.age > 66) return null; return { ids: [y.m, ...sailMen(W, G, [y.id]).filter(m => !sailSmall(W, m)).slice(0, 2)] }; } },
  // hunger there: a family asks to be let in
  hungry: { w: 7, can(S, a, g, I, W, G) { if (!I.met || I.rel < -0.3 || !isleHungry(W, G) || S.tick - sailTold(S, 'hungry') < 700) return null; const ms = sailMen(W, G).filter(m => !sailSmall(W, m) && m.wealth < 3), p = ms.find(m => m.spouse && ms.some(q => q.id === m.spouse)) || ms[0]; if (!p) return null; const q = p.spouse && ms.find(m => m.id === p.spouse), k = ms.find(m => m !== p && m !== q && m.age < 30); const ids = [p, q, k].filter(Boolean); return ids.length > 1 ? { ids } : null; } },
  // he gave a word there and did not come
  comb: { w: 8, can(S, a, g, I, W, G) { const P = I.promise, w = P && W._a.get(P.id); if (!w || w.spouse || S.tick - P.t < 420) return null; const o = sailMen(W, G, [w.id]).filter(m => !sailSmall(W, m))[0]; return { ids: [w, o].filter(Boolean) }; } },
  // brothers in need: they ask, and he may give his word
  call: { w: 6, can(S, a, g, I, W, G) { if (I.pact !== 'guest' || I.need || !isleHungry(W, G) || S.tick - sailTold(S, 'call') < 700) return null; const m = sailMen(W, G).sort((p, q) => p.age - q.age || p.id - q.id); return m.length ? { ids: m.slice(0, 2), v: 12 } : null; } },
  // hunger here: brothers bring bread without being asked
  gift: { w: 12, hungry: 1, can(S, a, g, I, W, G) { if (I.pact !== 'guest' || I.rel < 0.2 || isleHungry(W, G) || !isleHungry(S, g) || S.tick - sailTold(S, 'gift') < 700) return null; const v = Math.min(24, Math.floor(G.treasury * 0.3)), m = sailMen(W, G); return v >= 6 && m.length ? { ids: m.slice(0, 3), v } : null; } },
  // a guest: the one from the other side comes to see how one lives here
  guest: { w: 4, can(S, a, g, I, W, G) { const K = I.kin, y = K && W._a.get(K.y); if (!I.met || I.rel < 0.05 || !y || !K.seen || unfree(y) || awayOf(W, y) || S.tick - Math.max(sailTold(S, 'guest'), sailTold(S, 'first') - 700, I.last || -1e9) < 1150) return null; return { ids: [y, ...sailMen(W, G, [y.id]).filter(m => !sailSmall(W, m)).slice(0, 2)] }; } },
  // it is dear to live with an enemy over the water: after years of it they come with a white cloth on the oar
  peace: { w: 8, can(S, a, g, I, W, G) { if (!I.met || I.rel > -0.12 || S.tick - Math.max(sailTold(S, 'raid'), S.sea.sailT ?? -1e9, I.last || -1e9) < 500 || S.tick - sailTold(S, 'peace') < 1400) return null; const m = sailMen(W, G).sort((p, q) => q.age - p.age || p.id - q.id); return m.length > 1 ? { ids: m.slice(0, 3), v: Math.max(4, Math.min(10, Math.floor(G.treasury * 0.2))) } : null; } },
  // «вас запомнят недобро»
  raid: { w: 8, can(S, a, g, I, W, G) { if (!I.met || I.rel > -0.24 || S.tick - sailTold(S, 'raid') < 1000 || S.tick - sailTold(S, 'peace') < 700 || S.tick - Math.max(S.sea.sailT ?? -1e9, I.last || -1e9) < 200 || I.beat && S.tick - I.beat < 1440) return null; const m = sailMen(W, G).filter(q => q.age < 50).sort((p, q) => ((q.xp || {}).guard || 0) + q.skill - ((p.xp || {}).guard || 0) - p.skill || p.id - q.id).slice(0, 7); return m.length >= 3 ? { ids: m } : null; } }
};

/* --- the days --- */
function sailDay(S, a) {
  const Z = S.sea, V = Z.sail; if (V) { if (seaAsk(S)) { V.busy = S.tick; return; } if (S.tick - V.busy < 2) return; if (V.next) { const def = SCENES[V.next], C = def.make(S, {}, a); V.next = ''; V.busy = S.tick; if (C && sceneOpen(S, def, C, a)) return; } sailGone(S); return; }
  for (const I of Z.isles) if (I.need && S.tick > I.need.until) { I.need = null; I.rel = clamp((I.rel || 0) - 0.3, -1, 1); I.broke = S.tick; } // his word was not kept: they waited
  if (S.tick % 4 || seaAsk(S) || S.tick - (Z.sailT ?? -1e9) < SAIL_GAP || seasonOf(S.tick, S.climate) === 0 || S.weather && /storm|fog/.test(S.weather.kind)) return;
  const g = a.group && S._g.get(a.group); if (!g || !g.home || g.dead || a.visit || awayOf(S, a) || tableOn(S) || mutOn(S) || elderOn(S) || S.tick - (S.hero.stopT ?? -1e9) < 5) return; const hard = hgrOn(S), full = heroHalts(S) >= SAIL_FULL && !paceStill(S) || !paceMay(S, 'turn') || paceCount(S, PACE_DAYS) > PACE_MONTH - 2 /* they talk twice at the least */, list = [];
  for (const I of Z.isles) { if (!I.key || !isleWarm(S, I)) continue; const W = isleAt(S, I), G = isleHome(W, I); if (!G) continue; for (const k in SAILS) { if (I.far ? k !== 'seek' && k !== 'raid' && k !== 'feud' && !farTalks(S, I) : SAILS[k].far === 1) continue; if (hard && !SAILS[k].hungry || full && k !== 'raid') continue; const c = SAILS[k].can(S, a, g, I, W, G); if (c) for (let i = 0; i < SAILS[k].w; i++) list.push([k, I, c]); } }
  if (!list.length || dramaRoll(S, `sail:when:${S.tick >> 2}`) > 0.16) return;
  const [k, I, c] = dramaPick(S, `sail:who:${S.tick}`, list); sailIn(S, a, k, I, c);
}
// a boat has come: its people step ashore, and the first of them speaks
function sailIn(S, a, k, I, c) {
  const Z = S.sea, g = S._g.get(a.group), P = seaShore(S, g.home, 460, Z.boat); if (!P) return null;
  const ids = c.ids.map(m => m.id), hurt = c.pre && c.pre(), two = c.with, more = two ? two.ids.map(m => m.id) : [], G = isleHome(isleAt(S, I), I), name = G.name, bodies = isleTouch(S, I, W => ids.map(id => { const m = W._a.get(id); m.sea = W.tick; return guestBody(W, m, S, q => sailId(I, q)); })); if (k === 'drift') bodies[0].name = fem(bodies[0], 'Чужак', 'Чужачка'); // nobody knows his name yet
  const side = bodies.length; if (two) bodies.push(...isleTouch(S, two.I, W => more.map(id => { const m = W._a.get(id); m.sea = W.tick; return guestBody(W, m, S, q => sailId(two.I, q)); })));
  S.guests = bodies; bodies.forEach((m, i) => { m.x = P.x - P.dx * (7 + (i >> 1) * 4) + (i % 2 ? 4 : -4) * Math.abs(P.dy) * (i ? 1 : 0); m.y = P.y - P.dy * (7 + (i >> 1) * 4) + (i % 2 ? 4 : -4) * Math.abs(P.dx) * (i ? 1 : 0); }); index(S);
  const lost = k === 'drift'; if (!lost) { I.name = I.name || name; I.met = 1; I.known = I.known || S.tick; } else I.cast = c.cast; if (!I.g) I.g = G.id; if (k === 'seek') I.cast.sought = S.tick; if (I.kin && c.ids.some(m => m.id === I.kin.y)) I.kin.seen = S.tick; Z.sail = { k, isle: I.id, t: S.tick, at: P, ids: bodies.slice(0, side).map(m => m.id), name, boats: k === 'raid' || two ? 2 : k === 'drift' ? 0 : 1, give: 0, busy: S.tick, stay: [], dead: [], ...(c.deal && { deal: c.deal }), ...(c.v && { v: c.v }), ...(two && { with: { isle: two.I.id, name: two.name, ids: bodies.slice(side).map(m => m.id), give: 0, ...(two.deal && { deal: two.deal }) } }), ...(hurt && { harm: hurt, foe: c.foe }) }; if (two) two.I.name = two.I.name || two.name; if (two || c.foe) threeStart(S, k, c); Z.sailT = S.tick; (Z.told2 ||= {})[k] = S.tick; (Z.came ||= {})[k] = ((Z.came || {})[k] || 0) + 1;
  const def = SCENES[`sail.${k}`], C = def.make(S, {}, a), sc = C && sceneOpen(S, def, C, a); if (!sc) { sailGone(S); return null; }
  log(S, 'arc', lost ? `Море выносит на берег человека: ни слова на здешнем языке` : k === 'raid' ? `На рассвете к берегу идут чужие лодки` : two ? `К берегу с двух сторон пристают лодки: «${name}» и «${two.name}»` : `К берегу пристаёт лодка из-за моря: «${name}»`, P.x, P.y, g.hue, { who: [a.id], gs: [g.id] }); return sc;
}
// they sail: what was done to them here is done on their island
function sailGone(S) {
  const Z = S.sea, V = Z.sail; if (!V) return; const I = isleOf(S, V.isle), here = S.guests || [];
  for (const [B, I] of [[V, isleOf(S, V.isle)], ...(V.with ? [[V.with, isleOf(S, V.with.isle)]] : [])]) if (I) isleTouch(S, I, W => {
    const G = isleHome(W, I); if (G && B.give) G.treasury = Math.max(0, G.treasury + B.give); if (G) for (const [k, n] of B.moves || []) G[k] = Math.max(0, (G[k] || 0) + n); if (G && B === V && V.took) G[V.took[0]] = Math.max(0, (G[V.took[0]] || 0) - V.took[1]);
    for (const id of B.ids) {
      const m = W._a.get(sailId(I, id)), q = here.find(p => p.id === id); if (!m) continue; delete m.sea;
      if (V.k === 'drift') { taleAside(W, `море:${m.id}`, () => removeAgent(W, m, 'lostAtSea')); continue; } // there he is mourned
      if (V.stay.includes(id)) { taleAside(W, `уплыть:${m.id}`, () => removeAgent(W, m, 'emigr')); continue; } if (V.dead.includes(id)) { taleAside(W, `погиб:${m.id}`, () => removeAgent(W, m, 'lostAtSea')); continue; }
      if (q) { m.energy = clamp(q.energy, 0.1, 1); for (const k in q.trust) if (+k > 0 && S._a.has(+k)) m.trust[sailId(I, +k)] = q.trust[k]; for (const k in q.bonds) if (+k > 0) (m.bonds ||= {})[sailId(I, +k)] = q.bonds[k]; bio(W, m, 'met', V.k === 'raid' ? 'Ходит за море в набег' : 'Плавает за море и возвращается'); }
    }
  });
  if (I && V.qback) { isleTouch(S, I, W => farBack(W, I, V.qback)); I.cast.end = S.tick; }
  Z.sail = null; Z.sailT = S.tick; delete S.guests; index(S);
}
// one of them stays to live here
function sailStay(S, a, id, bride, sc) {
  const Z = S.sea, V = Z.sail, I = threeSide(S, id), q = (S.guests || []).find(m => m.id === id); if (!q || V.stay.includes(id)) return null; V.stay.push(id);
  const p = { ...q, id: sailId(I, id), trust: Object.fromEntries(Object.entries(q.trust).filter(([k]) => +k > 0)), kin: I.kin && I.kin.y === sailId(I, id) ? 1 : 0, bio: q.bio.map(b => b.slice()) }; delete p.guest;
  if (V.k === 'drift') p.name = I.cast.name; const m = seaPerson(S, p, a, I, V.k === 'drift' ? { text: 'Море выносит на берег на доске. Ни слова на здешнем языке' } : {}); if (V.k === 'drift') I.cast.here = m.id; S.guests = S.guests.filter(o => o !== q); index(S); if (sc) for (const r in sc.cast) if (sc.cast[r] === id) sc.cast[r] = m.id; if (p.kin && I.kin) I.kin.came = S.tick;
  if (bride && !a.spouse && !m.spouse && a.sex !== m.sex) { const [f, h] = a.sex === 'f' ? [a, m] : [m, a]; taleAside(S, `свадьба:${m.id}`, () => marry(S, f, h)); } return m;
}

/* --- a fight on the sand --- */
const sailArm = m => (0.55 + Math.min(1, (m.xp || {}).guard || 0) * 0.6 + (m.skill || 0.5) * 0.35) * (0.5 + m.energy * 0.5);
const sailOurs = (S, a) => { const g = S._g.get(a.group); return g.members.map(id => S._a.get(id)).filter(m => m && m.age >= 17 && m.age < 58 && !unfree(m) && !awayOf(S, m) && m.energy > 0.25).sort((p, q) => sailArm(q) - sailArm(p) || p.id - q.id).slice(0, 12); };
function sailOdds(S, a, bonus = 0) { const sum = L => L.reduce((s, m) => s + sailArm(m), 0), x = sum(sailOurs(S, a)), y = sum(S.guests || []) * 1.15; return clamp(0.5 + (x - y) / (x + y + 0.1) * 1.15 + bonus, 0.1, 0.92); }
// k: what they carry away of the common store; x: how many of ours fall
function sailRob(S, a, k, x) {
  const V = S.sea.sail, g = S._g.get(a.group), v = Math.floor(Math.max(0, g.treasury) * k); g.treasury -= v; V.give += v; V.robbed = v; const L = sailOurs(S, a).filter(m => m !== a && m.id !== a.spouse); V.fell = [];
  for (let i = 0; i < x && L.length > 3; i++) { const m = dramaPick(S, `sail:fell:${i}`, L.slice(0, 6)); if (!m) break; L.splice(L.indexOf(m), 1); V.fell.push({ id: m.id, name: m.name, sex: m.sex }); bio(S, m, 'war', 'Гибнет на берегу, встречая чужие лодки'); taleAside(S, `пал:${m.id}`, () => removeAgent(S, m, 'war')); }
}

/* --- the door of these scenes: ['sea', mode, x, y] while a sail stands here --- */
function sailDo(S, sc, a, mode, x, y) {
  const Z = S.sea, V = Z.sail, I = isleOf(S, V.isle), g = S._g.get(a.group), c = sc.c, P = r => scenePerson(S, sc, r), v = sceneVal(sc, x);
  if (mode === 'spay') { if (SAIL_V(S, { chief: g && g.leader === a.id, store: g ? g.treasury : 0, own: a.wealth }, v) === 1) g.treasury -= v; else a.wealth -= Math.min(v, Math.max(0, a.wealth)); if (!y) V.give += v; } // y: eaten here, together
  else if (mode === 'lpay') { const n = Math.min(v, Math.max(0, g.treasury)); g.treasury -= n; V.give += n; } // the chief pays, asked by the hero
  else if (mode === 'sbuy') { const D = V.deal; g[D.k] = (g[D.k] || 0) + D.n; V.took = [D.k, D.n]; }
  else if (mode === 'sown') { const D = V.deal; g[D.k] = (g[D.k] || 0) + D.n; V.took = [D.k, D.n]; V.give += v; a.wealth += y === '=gain' ? c.gain : -Math.round(c.gain * 0.6); }
  else if (mode === 'gift') { const n = Math.round(v * (y || 1)); g.treasury += n; V.give -= n; }
  else if (mode === 'need') I.need = { v, t: S.tick, until: S.tick + (c.till || SAIL_HELP) };
  else if (mode === 'next') V.next = x;
  else if (mode === 'stay' || mode === 'bride') { for (const id of x === 'all' ? V.ids.slice() : [P(x) && P(x).id]) if (id) sailStay(S, a, id, mode === 'bride', sc); if (mode === 'bride') I.promise = null; }
  else if (mode === 'promise') I.promise = null;
  else if (mode === 'repel') { V.won = 1; I.beat = S.tick; const L = S.guests.slice(1); const d = dramaPick(S, 'sail:dead', L), rest = L.filter(m => m !== d), q = dramaPick(S, 'sail:cap', rest.length ? rest : L); if (d && d !== q) { V.dead.push(d.id); } if (q) { V.cap = q.id; V.next = 'sail.captive'; } S.guests = S.guests.filter(m => m === q); index(S); const hurt = !x && dramaPick(S, 'sail:hurt', sailOurs(S, a).filter(m => m !== a)); if (hurt) { hurt.energy = clamp(hurt.energy - 0.35, 0.08, 1); bio(S, hurt, 'war', 'Ранен{f} на берегу, когда встречали чужие лодки'.replace('{f}', hurt.sex === 'f' ? 'а' : '')); } }
  else if (mode === 'rob') { sailRob(S, a, x, y || 0); I.rel = clamp((I.rel || 0) + 0.08, -1, 1); }
  else if (mode === 'ransom') { g.treasury += v; V.give -= v; }
  else return false;
  return true;
}
function sailGives(S, sc, e, add) {
  const Z = S.sea, V = Z && Z.sail, [, m, x, y] = e, c = sc.c; if (!V) return false; const v = sceneVal(sc, x), who = r => S._a.get(sc.cast[r]);
  if (m === 'spay') add(`−${fmtM(v)} зерна${SAIL_V(S, c, v) === 1 ? ' из общего запаса' : ''}`, 'pay');
  else if (m === 'lpay') add(`−${fmtM(v)} зерна из общего запаса`, 'pay');
  else if (m === 'sbuy') add(`+${V.deal.n} ${SEA_GOODS[V.deal.k][1]} деревне`, 'gain');
  else if (m === 'sown') y === '=gain' ? add(`+${fmtM(c.gain)} зерна вам`, 'gain') : add(`−${fmtM(Math.round(c.gain * 0.6))} зерна`, 'pay');
  else if (m === 'gift') add(`+${fmtM(Math.round(v * (y || 1)))} зерна в общий запас`, 'gain');
  else if (m === 'need') add('вы дадите слово', 'word');
  else if (m === 'stay') add(x === 'all' ? `в деревне прибавится людей: ${V.ids.length}` : `${who(x).name} будет жить у вас`, 'good');
  else if (m === 'bride') add('сегодня же будет свадьба', 'good');
  else if (m === 'repel') add('чужие лодки уйдут, один останется в плену', 'good');
  else if (m === 'rob') { add(x > 0.32 ? 'унесут треть общего запаса' : 'часть общего запаса унесут', 'pay'); if (y) add(y > 1 ? 'двое ваших погибнут' : 'один из ваших погибнет', 'bad'); }
  else if (m === 'ransom') add(`+${fmtM(v)} зерна в общий запас`, 'gain');
  else if (m === 'next' || m === 'promise') ; else return false;
  return true;
}
// for the checks: a boat of this kind, today
function sailStage(S, k, I = k === 'seek' ? farOf(S) : S.sea.isles[0]) {
  if (k === 'seek') { if (!I || !I.cast) return null; I.told = 1; I.cast.sought = 0; I.cast.t = Math.min(I.cast.t, S.tick - 261); }
  const a = S._a.get(S.hero.id), g = S._g.get(a.group), W = isleAt(S, I), G = isleHome(W, I); if (S.sea.sail) sailGone(S); S.sea.told2 = {}; S.sea.sailT = -1e9; I.last = I.last || 0;
  if (k !== 'first') I.met = 1; if (k === 'trade') { I.pact = I.pact || 'trade'; I.last = 0; if (!isleSpare(W, G).length) isleTouch(S, I, w => { isleHome(w, I).cloth = 12 + isleHome(w, I).members.length; }); } if (k === 'comb') { const w = W.agents.find(m => m.sex !== a.sex && m.age >= 18 && m.age < 40 && !m.spouse && m.group && !unfree(m) && !awayOf(W, m)); if (!w) return null; I.promise = { id: w.id, name: w.name, sex: w.sex, t: S.tick - 500 }; }
  if (k === 'hungry' || k === 'call') isleTouch(S, I, w => { const h = isleHome(w, I); h.treasury = 0; for (const id of h.members) { const m = w._a.get(id); if (m) m.wealth = Math.min(m.wealth, 1.2); } }); if (k === 'call' || k === 'gift') { I.pact = 'guest'; I.need = null; I.rel = Math.max(I.rel, 0.4); } if (k === 'hungry') I.rel = Math.max(I.rel, 0);
  if (k === 'gift') { isleTouch(S, I, w => { const h = isleHome(w, I); h.treasury = 60 + h.members.length * 5; }); g.treasury = Math.min(g.treasury, 4); for (const id of g.members) { const m = S._a.get(id); if (m) m.wealth = Math.min(m.wealth, 2); } }
  if (k === 'guest') { if (!I.kin) return null; I.kin.seen = 1; I.rel = Math.max(I.rel, 0.2); I.last = 0; } if (k === 'raid' || k === 'peace') { I.rel = -0.5; I.last = 0; I.beat = 0; } if (k === 'first') { I.met = 0; I.known = S.tick - SAIL_FIRST - 1; if (S.sea.st === 'build') S.sea.st = 'calm'; }
  const c = SAILS[k].can(S, a, g, I, isleAt(S, I), isleHome(isleAt(S, I), I)); return c && sailIn(S, a, k, I, c);
}
