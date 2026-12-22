/* ---------- Ш7 «Сто камней»: the thread that runs through all lives of a line (docs/CAMPAIGN_V2.md, «Изюминки» 4) ---------- */
// СПОЙЛЕР: what the stones are is told in this file and in 58-scenes-stones.js and nowhere else: not in docs, not in hints,
// not in the changelog. If you play the campaign, stop reading here.
//
// The ring of the Former (57-lore, S.places with old: 'ring') is on every island. People say there are a hundred stones and
// no two counts agree. They do not agree because the stones move: somebody sets one up when a word given on the island is
// kept and lays that man's stone down when he breaks one. The ring is the register of words (58-oaths) in stone, and it was
// that for the Former too. The one who does it goes there by night; it is a living person of the hero's village, chosen once
// (stonesKeeper), and when he dies unknown he has taught another. The hero may see the number change, find out who, be told,
// take the spade after him, leave it to his child. The last hole is for the keeper's own word: a hundred is reached only
// through a word the hero himself keeps.
// Two things are never explained and must stay so: who set the first stone, and the hundred and first.
//
// Nothing here touches the world: S.stones lives only beside a hero, the number moves by words that ended in S.oaths, every
// choice of chance is dramaRoll or a hash of the seed; S.rng is not read.
// S.stones = { p: the ring's place, n: standing now, st: stage, t: day of the last step of the story, keeper: id | null,
//   mine: hero's id who holds the spade | 0, by: {person: his stones}, hist: [{ t, d, id: word, by, name, text }], q: words waiting,
//   line: [heroes of this line], seen, seenT: the number the line knows and when, tries, judge, hole, lies, goneT, after, first: who counted, end }
// stages: 0 nobody asked · 1 the count is odd · 2 a stone was looked at · 3 the one who goes there is known · 4 told ·
//   5 the spade is handed on · 8 everyone knows · 9 nobody tends them · 10 ended (end: 'hundred' | 'hole' | 'public' | 'heap' | 'lost')
const STONES_FROM = 95;            // standing when the hero comes: five holes
const STONES_ALL = 100;
const STONES_STEP = 30;            // a stone at most once in so many days: it is heavy and the nights are short
const STONES_HIST = 24;
const stonesRing = S => (S.places || []).find(p => p.old === 'ring') || null;
const STONE_TENS = { 80: 'восемьдесят', 90: 'девяносто', 100: 'сто' }, STONE_ONES = ['', ' один', ' два', ' три', ' четыре', ' пять', ' шесть', ' семь', ' восемь', ' девять'];
const stoneW = n => (n >= 80 && n < 110 ? STONE_TENS[Math.floor(n / 10) * 10] + STONE_ONES[n % 10] : String(n));
const stoneHoles = n => { const k = STONES_ALL - n, w = ['ни одной пустой ямы', 'одна пустая яма', 'две пустые ямы', 'три пустые ямы', 'четыре пустые ямы', 'пять пустых ям', 'шесть пустых ям', 'семь пустых ям'][k]; return w || `${k} ${pl(k, 'пустая яма', 'пустые ямы', 'пустых ям')}`; };

// the one who goes to the stones: a grown neighbour of some years, not the head, not of the hero's house; the same till he dies or leaves
function stonesKeeper(S, a, Z) {
  const k = Z.keeper && S._a.get(Z.keeper), g = a.group && S._g.get(a.group);
  if (k && g && k.group === g.id && !unfree(k)) return k;
  if (Z.st >= 4 || !g || g.dead) return null; // once he is known by name nobody replaces him unseen
  const L = g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.age >= 25 && m.id !== g.leader && m.id !== a.spouse && !kin(m, a) && !unfree(m) && !awayOf(S, m));
  const old = L.filter(m => m.age >= 45), P = (old.length ? old : L).sort((x, y) => hash01(x.id * 31 + (S.seed | 0)) - hash01(y.id * 31 + (S.seed | 0)) || x.id - y.id);
  Z.keeper = P.length ? P[0].id : null;
  return P[0] || null;
}
const stonesOwn = (S, Z) => Z.line.reduce((s, id) => s + (Z.by[id] || 0), 0);
function stonesMove(S, Z, d, w) {
  Z.n += d; Z.by[w.by] = (Z.by[w.by] || 0) + d; Z.moved = S.tick;
  Z.hist.unshift({ t: S.tick, d, id: w.id, by: w.by, name: w.name, text: w.text });
  if (Z.hist.length > STONES_HIST) Z.hist.length = STONES_HIST;
}
// every day of the hero (from scenesDay): the words that ended are heard of, and one night in a month a stone moves
function stonesDay(S, a) {
  const ring = stonesRing(S); if (!ring) return;
  const Z = S.stones || (S.stones = { p: ring.id, n: STONES_FROM, st: 0, t: S.tick, keeper: null, mine: 0, by: {}, hist: [], q: [], line: [], scan: S.tick, moved: -1e9, seen: null, seenT: null, tries: 0, lies: 0, end: null });
  if (!Z.line.includes(a.id)) Z.line.push(a.id);
  for (const o of S.oaths || []) if ((o.st === 'kept' || o.st === 'broken') && o.end >= Z.scan - 1 && !(Z.heard || (Z.heard = {}))[o.id]) {
    Z.heard[o.id] = o.end;
    const m = personOf(S, o.by);
    Z.q.push({ id: o.id, by: o.by, d: o.st === 'kept' ? 1 : -1, name: m ? m.name : '', sex: m ? m.sex : 'm', text: oathText(S, o), ev: o.endEv || null });
  }
  Z.scan = S.tick;
  for (const id in Z.heard || {}) if (S.tick - Z.heard[id] > 720) delete Z.heard[id];
  if (Z.st >= 8) { Z.q.length = 0; return; }
  if (!Z.mine) stonesKeeper(S, a, Z);
  const kp = !Z.mine && Z.keeper && S._a.get(Z.keeper); if (kp && kp.group !== a.group) Z.goneT = Z.goneT ?? S.tick; else if (kp) Z.goneT = null;
  if (Z.judge && S.tick - Z.judge.t > 90) { const w = Z.judge; Z.judge = null; if (Z.by[w.by] > 0) stonesMove(S, Z, -1, w); } // nobody decided: the rule is the rule
  if (S.tick - Z.moved < STONES_STEP || !Z.q.length || Z.judge || (!Z.mine && !(Z.keeper && S._a.has(Z.keeper)))) return;
  const w = Z.q.shift(), own = Z.line.includes(w.by);
  if (w.d < 0) {
    if (!(Z.by[w.by] > 0)) return;                                                 // he has no stone here to lay down
    if (Z.mine) { w.t = S.tick; Z.judge = w; return; }                             // the hero holds the spade: he decides
    stonesMove(S, Z, -1, w);
  } else if (Z.n < STONES_ALL - 1) stonesMove(S, Z, 1, w);
  else if (own && w.by === a.id && Z.st >= 5) Z.hole = { ...w, t: S.tick };         // the last hole and a word of his own
}
// ['stones', mode, x?]: the door of the story for its scenes (58-scene sceneDo)
function stonesDo(S, sc, mode, x) {
  const Z = S.stones, a = S._a.get(S.hero.id); if (!Z || !a) return;
  const go = () => { const p = placeById(S, Z.p); if (!p) return; const O = lookFrom(S, a), d = Math.hypot(p.x - O.x, p.y - O.y); findAt(S, a, O.x, O.y, p.x, p.y, 'way'); a.energy = Math.max(0.05, a.energy - MEET_TIRE * 2 * Math.min(1, d / 1000) - 0.02); };
  const see = () => { Z.seen = Z.n; Z.seenT = S.tick; };
  const to = st => { Z.st = st; Z.t = S.tick; Z.tries = 0; };
  if (mode === 'go') { go(); see(); }
  else if (mode === 'heard') see();
  else if (mode === 'to') to(x);
  else if (mode === 'wait') { Z.t = S.tick; Z.tries++; }
  else if (mode === 'take') { Z.mine = a.id; Z.lineT = S.tick; to(5); }
  else if (mode === 'give') { Z.keeper = sc.cast[x]; Z.mine = 0; to(5); }
  else if (mode === 'lay' || mode === 'spare') { const w = Z.judge; Z.judge = null; if (w && mode === 'lay' && Z.by[w.by] > 0) stonesMove(S, Z, -1, w); else if (w) { Z.lies++; Z.lieOf = w.name; } }
  else if (mode === 'last') { const w = Z.hole; Z.hole = null; if (w) stonesMove(S, Z, 1, w); see(); Z.end = 'hundred'; to(10); }
  else if (mode === 'end') { Z.hole = null; see(); Z.end = x; to(10); }
  else if (mode === 'undo') { Z.n--; Z.lies = 0; Z.lieOf = null; Z.end = null; Z.endT = null; Z.after = null; see(); to(5); } // the false one fell: a hole again, and the way on is open
  else if (mode === 'prop') Z.lies = 0;                                            // a hundred, and one of them on a wedge
  else if (mode === 'open') { Z.n--; Z.lies = 0; Z.mine = 0; Z.end = null; Z.endT = null; to(8); }
  else if (mode === 'sort') Z.n = Math.min(STONES_ALL - 1, Z.n - 9);                // the hero took the idle ones away
  else if (mode === 'heap') Z.n += 9;                                              // anyone may set a stone now, for any word or none
  if (Z.st === 10 && Z.end && !Z.endT) Z.endT = S.tick;
}
// the view for the page: only what this line knows. The nature of the stones is never said here
function heroStones(S) {
  const Z = S.stones, H = S.hero; if (!Z || !H) return null;
  const p = placeById(S, Z.p), known = Z.seen != null || !!(H.found && H.found['p' + Z.p] != null);
  return { place: p ? { id: p.id, name: p.name, x: p.x, y: p.y } : null, known, count: Z.seen, countT: Z.seenT, spade: !!Z.mine, begun: Z.st >= 1, ended: Z.st >= 10, end: Z.end, endT: Z.endT || null };
}
