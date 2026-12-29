/* ---------- Ш8 «Сказы»: a story of several steps that goes on with the hero or without him (docs/ARCHITECTURE_V2.md) ---------- */
// A scene is a moment; a tale is what a season is remembered by. It grows from a pattern in the world (a store that does not
// add up, a widow and a creditor, two children of a feud), casts living people who already mean something to each other,
// and walks from stage to stage. A stage is a scene for the hero, if he is there to answer, and otherwise the village
// settles it by itself: the story never waits for him longer than a village would.
// - What is true in the tale (the turn: who took the grain, whether the debt was real) is settled the day it begins and
//   never changes to spite the player: the signs he finds point to it.
// - It touches the world only through the scenes' doors (58-scene sceneDo) and the world's own functions; where such a
//   function throws the world's dice it runs aside (taleAside), so the harvests and weddings of others do not shift.
// - Tales live only beside a deciding hero (S.tales); a world without him is the world as it was. Some of them run in
//   other villages (T.far): nobody asks the hero, he hears how it ended, or never does.
// - An end leaves a mark (S.tales.marks): people and their children come back to it years later.
// - S.noTales: no tale begins by itself (for the checks of other modules: the same life as before Ш8).
// S.tales = { id, open: [T], done: [T], marks: [M], used: {key: {t, n}}, turns: {key: [used]}, last, farT }
// T = { id, k, v: turn, g, hid: whose life it began in, st, t0, t, due, n: stages entered, asked, cast: {role: id}, c: {data},
//   log: [{ t, text, you?, ev, me }] (you: the same words to the player), ev, end, endT, far }
const TALES = {};                   // key -> definition
const TALE_FIRST = 60;              // days of a hero's life before the first tale may begin (an heir: half of it)
const TALE_SPREAD = 150;            // …and up to so many more, by the life: the first tale does not begin on the same evening on every island (Фаза А)
const TALE_GAP = 330;               // days between the beginnings of two tales around the hero
const TALE_OPEN = 2;                // tales around the hero at once
const TALE_AGAIN = 360 * 9;         // years before the same tale comes to the same line again
const TALE_FAR = 540;               // days between two tales that go without him, and the same one is not told of twice in six years
const TALE_ROOM = 2;                // scenes of the year kept free for it while it goes
const TALE_WAIT = 45;               // days a stage waits for the hero to be asked; then the village settles it
const TALE_HELD = 120;              // days a turn is put off when the hero's year is full already
const TALE_DONE = 24, TALE_MARKS = 40;

// def: { key, name, w?: weight, far?: may go without the hero, find(S, g, a) -> null | { cast, c, s?: strength },
//   turns: [..] | (S, f) -> [..], start(S, T)?: what follows from the turn, first: stage, must: [roles], lost(S, T, role, a)?,
//   (stage hot: it goes on at once, even in a full year of the hero, while there are fewer than CHRON_TOP questions in it; skip: it is bound to a date, so in a full year it
//   goes without him; any other is put off then, up to TALE_HELD days)
//   stages: { name: { wait: [from, to] | (S, T) -> [..], begin(S, T, a)?, check(S, T, a)? -> step, scene?, alone(S, T, a) -> step } },
//   ends: { name: { word, say?, do?, mark? } } }
// step: { to: stage | end, do?: effects, say?: what the village sees, loud?, set?: {…} into T.c }
// scene: as in 58-scene without key/when/roles/place; cast: [roles]; can(S, T, a)?; an option has to: stage | end (or a
//   function), set?; a roll has winTo / loseTo, winSet / loseSet. What prep puts into c stays with the tale.
function taleAdd(def) {
  TALES[def.key] = def;
  for (const st in def.stages) {
    const s = def.stages[st], sc = s.scene; if (!sc) continue;
    const door = (to, set) => (to === undefined ? [] : [['tale', to, set]]);
    const opts = sc.opts.map(o => {
      const p = { ...o }, base = o.do; delete p.to; delete p.set;
      if (o.to !== undefined) p.do = typeof base === 'function' ? (S, c, x, a) => (base(S, c, x, a) || []).concat(door(o.to, o.set)) : (base || []).concat(door(o.to, o.set));
      if (o.roll) { p.roll = { ...o.roll, win: (o.roll.win || []).concat(door(o.roll.winTo, o.roll.winSet)), lose: (o.roll.lose || []).concat(door(o.roll.loseTo, o.roll.loseSet)) }; }
      return p;
    });
    const roles = {}; for (const r of sc.cast || []) roles[r] = (S, c) => (taleById(S, c.tale) || { cast: {} }).cast[r];
    sceneAdd({ ...sc, key: `tale.${def.key}.${st}`, tale: def.key, stage: st, roles, opts, who: sc.who || (sc.cast || [])[0], near: sc.near || sc.cast || [],
      when(S, a) {
        const Z = S.tales; if (!Z) return null;
        for (const T of Z.open) {
          if (T.k !== def.key || T.st !== st || T.far || T.asked || S.tick < T.due || a.group !== T.g) continue;
          const h = chronPace(S, a).hold; if (h === 'swan' || (h === 'quiet' && !s.hot && S.tick < T.due + 30)) continue; // after a heavy turn the story takes breath too
          if (sc.can && !sc.can(S, T, a)) continue;
          return Object.assign({}, T.c, { tale: T.id, ev: T.ev || undefined });
        }
        return null;
      },
      place: (S, c) => taleById(S, c.tale).g,
      why: (S, c, x) => {
        const T = taleById(S, c.tale), w = typeof sc.why === 'function' ? sc.why(S, c, x) : sc.why, H0 = T.hid !== S.hero.id && T.log.length ? personOf(S, T.hid) : null;
        const L = T.log[T.log.length - 1], ago = L && S.tick - L.t >= 25 ? `раньше: ${taleLine(S, T, L)}` : ''; // weeks have passed: what it was about
        return (H0 ? [`началось это ещё при ${nameCase(H0, 'prepositional')}`] : []).concat(ago, w);
      } });
  }
  return def;
}
const taleState = S => S.tales || (S.tales = { id: 0, open: [], done: [], marks: [], used: {}, turns: {}, last: -1e9, farT: S.tick });
const taleById = (S, id) => (S.tales && (S.tales.open.find(T => T.id === id) || S.tales.done.find(T => T.id === id))) || null;
const taleP = (S, T, role) => S._a.get(T.cast[role]);
// what the world's own functions throw in a tale is thrown aside: the world's stream of chance does not move
function taleAside(S, key, fn) { const r = S.rng; S.rng = hash32(`${S.seed}|aside|${key}|${S.tick}`); try { return fn(); } finally { S.rng = r; } }
// grown free people of a village who are in no open tale and in nobody's errand
const taleBusy = (S, id) => !!(S.tales && S.tales.open.some(T => Object.values(T.cast).includes(id)));
// (and never two of one name, nor a namesake of the hero: a story is told by names)
const taleFolk = (S, g, a) => { const H = S._a.get(S.hero.id), names = new Set(H ? [H.name] : []); return mirAdults(S, g, a).filter(m => !taleBusy(S, m.id) && !awayOf(S, m) && !names.has(m.name) && names.add(m.name)); };
const taleTwins = (S, ids) => { const L = [...ids, S.hero.id].map(id => (personOf(S, id) || {}).name); return new Set(L).size < L.length; };
// the steps a tale may still ask of the year: kept free by the chronicler (58-chronicler chronPace)
const taleRoom = S => (S.tales && S.tales.open.some(T => !T.far && T.due - S.tick < 60) ? TALE_ROOM : 0);
const taleDead = (S, id) => { const p = personOf(S, id); return p && !S._a.has(id) ? p : null; };

/* --- the walk of a tale --- */
function taleStart(S, def, f, g, far) {
  const Z = taleState(S), list = typeof def.turns === 'function' ? def.turns(S, f) : def.turns || [''];
  const used = Z.turns[def.key] || (Z.turns[def.key] = []), fresh = list.filter(v => !used.includes(v)), id = ++Z.id;
  const v = dramaPick(S, `tale:${def.key}:turn`, fresh.length ? fresh : list);
  used.push(v); if (used.length > 6) used.shift();
  const T = { id, k: def.key, v, g: g.id, hid: S.hero.id, st: null, t0: S.tick, t: S.tick, due: S.tick, n: 0, asked: 0, cast: { ...f.cast }, c: { ...f.c }, log: [], ev: f.ev || null, end: null };
  if (far) T.far = 1;
  T.c.tale = id; // the texts of the ends ask which tale they are in
  T.c.wit = taleWit(S, T, far ? null : S._a.get(S.hero.id)); // before whom it all happens
  if (def.start) def.start(S, T);
  Z.open.push(T);
  if (far) { Z.farT = S.tick; Z.used[`far:${def.key}`] = { t: S.tick }; } else { Z.last = S.tick; const u = Z.used[def.key] || (Z.used[def.key] = { n: 0 }); u.t = S.tick; u.n++; }
  const St = S.stats.tales || (S.stats.tales = {}); St[far ? 'far' : 'near'] = (St[far ? 'far' : 'near'] || 0) + 1;
  taleGo(S, T, def.first);
  return T;
}
function taleGo(S, T, to) {
  const def = TALES[T.k], s = def.stages[to];
  if (!s) return taleEnd(S, T, to);
  T.st = to; T.t = S.tick; T.n++; T.asked = 0; delete T.held;
  const [p, q] = (typeof s.wait === 'function' ? s.wait(S, T) : s.wait) || [15, 40];
  T.due = S.tick + Math.round(p + (q - p) * dramaRoll(S, `tale:${T.id}:${to}:wait`));
  if (s.begin) taleAct(S, T, s.begin(S, T, S._a.get(S.hero.id)));
}
// what the village sees and what it does: effects through the scenes' doors, a line in the chronicle
// whom the hero knows to be in it: a name is given to the page and to the chronicle only once it has been spoken
function taleMeet(S, T, text, roles) {
  const M = T.met || (T.met = []);
  for (const r of roles || []) if (!M.includes(r)) M.push(r);
  if (text) for (const r in T.cast) if (!M.includes(r)) { const p = personOf(S, T.cast[r]); if (p && NAME_CASES.concat('nominative').some(k => text.includes(nameCase(p, k)))) M.push(r); }
  return M;
}
const talePseudo = T => ({ key: `tale.${T.k}`, t: T.t, cast: T.cast, c: T.c, g: T.g });
function taleAct(S, T, r) {
  if (!r) return;
  const sc = talePseudo(T), g = S._g.get(T.g), P = g && g.home ? g.home : S._a.get(S.hero.id) || { x: 0, y: 0 };
  if (r.set) Object.assign(T.c, r.set);
  sceneDo(S, sc, (typeof r.do === 'function' ? r.do(S, T) : r.do) || []);
  const text = r.say ? sceneText(S, sc, r.say) : '';
  if (!text) return;
  const who = [...new Set(taleMeet(S, T, text).map(r => T.cast[r]))].filter(id => personOf(S, id));
  const ev = (r.loud ? log : note)(S, 'arc', text, P.x, P.y, g ? g.hue : 0, { who, gs: g ? [g.id] : [], causes: [T.ev].filter(x => x && eventById(S, x)) });
  T.ev = cite(S, ev.id);
  T.log.push({ t: S.tick, text, ev: T.ev, me: 0 });
}
function taleRun(S, T, r) { if (!r) r = { to: 'lost' }; taleAct(S, T, r); taleGo(S, T, r.to); }
function taleEnd(S, T, end) {
  const Z = S.tales, def = TALES[T.k], E = def.ends[end] || TALE_LOST;
  T.end = end; T.endT = S.tick; T.st = null;
  Z.open.splice(Z.open.indexOf(T), 1);
  Z.done.unshift(T); if (Z.done.length > TALE_DONE) Z.done.length = TALE_DONE;
  if (E.do || E.say) taleAct(S, T, { do: E.do, say: E.say, loud: E.loud ?? !!T.far });
  if (E.heavy && !T.far) chronHeavy(S, E.word); // Ш6: after a grave end the village is quiet for a season
  const m = !T.far && E.mark && E.mark(S, T); // only what he lived through himself comes back to him
  if (m) { Z.marks.unshift({ t: S.tick, hid: S.hero.id, from: T.id, ...m }); if (Z.marks.length > TALE_MARKS) Z.marks.length = TALE_MARKS; }
  const St = S.stats.tales || (S.stats.tales = {}); St[`${T.k}:${end}`] = (St[`${T.k}:${end}`] || 0) + 1;
}
const TALE_FULL = 3; // stops within a year
const TALE_LOST = { word: 'оборвалось само' };
// the door ['tale', to, set]: the hero's answer leads the tale on; it is walked once his own words are written (taleSaid)
function taleDoor(S, sc, to, set) {
  const T = taleById(S, sc.c.tale); if (!T || T.end) return;
  T.next = { to: typeof to === 'function' ? to(S, sc.c, sc) : to, set: typeof set === 'function' ? set(S, sc.c, sc) : set };
}
function taleAsked(S, sc) { const T = taleById(S, sc.c.tale); if (T) { T.asked = 1; taleKeepC(T, sc); taleMeet(S, T, '', Object.keys(sc.cast)); } }
function taleKeepC(T, sc) { for (const k in sc.c) if (k !== 'tale' && k !== 'ev') T.c[k] = sc.c[k]; for (const r in sc.cast) T.cast[r] = sc.cast[r]; }
const taleLine = (S, T, l) => (l.you && S.hero && T.hid === S.hero.id ? l.you : l.text); // an heir reads of his parent by name
function taleSaid(S, sc, words, you) {
  const T = taleById(S, sc.c.tale); if (!T || T.end) return;
  const n = T.next; delete T.next; if (!sc.late) T.up = S.tick; // he has taken it up himself
  taleKeepC(T, sc); taleMeet(S, T, words);
  T.ev = cite(S, sc.ev); T.log.push({ t: S.tick, text: words, ev: T.ev, me: 1, st: T.st, opt: sc.opt, ...(you && you !== words && { you }) });
  if (n && n.set) Object.assign(T.c, n.set);
  if (n) taleGo(S, T, n.to); else taleRun(S, T, TALES[T.k].stages[T.st].alone(S, T, S._a.get(S.hero.id)));
}

/* --- every day of the hero (from scenesDay, before the scenes) --- */
function talesDay(S, a) {
  const Z = S.tales;
  if (Z) for (const T of Z.open.slice()) taleTick(S, T, a);
  if ((S.tick + 11) % 15 === 0 && !S.noTales) taleSeek(S, a);
}
function taleTick(S, T, a) {
  const def = TALES[T.k], s = def && def.stages[T.st]; if (!s) { if (def) taleEnd(S, T, 'lost'); else S.tales.open.splice(S.tales.open.indexOf(T), 1); return; }
  if (S.scenes && S.scenes.open.some(sc => sc.c.tale === T.id)) return;
  const g = S._g.get(T.g); if (!g || g.dead) return taleEnd(S, T, 'lost');
  for (const role of s.must || def.must || []) {
    const p = taleP(S, T, role); if (p && (p.group === T.g || (s.apart || []).includes(role))) continue;
    const r = (s.lost || def.lost || (() => null))(S, T, role, a);
    if (r === 'wait') return;
    return taleRun(S, T, r || { to: 'lost' });
  }
  if (s.check) { const r = s.check(S, T, a); if (r) return taleRun(S, T, r); }
  if (S.tick < T.due) return;
  const ask = s.scene && !T.far && !T.asked && a.group === T.g;
  if (ask && !T.up && (s.scene.now || s.scene.days <= 2) && (T.log.some(l => l.me) || heroHalts(S) >= TALE_FULL && !paceStill(S) || !paceMay(S, 'plain'))) return taleRun(S, T, s.alone(S, T, a)); // he was asked and let it go its own way (or the year is full): it does not stop the clock, he hears how it ended
  const year = ask ? taleYear(S) : 0;
  if (ask && (year >= CHRON_TOP || year > CHRON_YEAR && !s.scene.follow && !s.hot)) { // a full year is not a queue
    if (s.skip) return taleRun(S, T, s.alone(S, T, a));
    if ((T.held || 0) < TALE_HELD) { T.held = (T.held || 0) + 1; T.due = S.tick + 1; return; }
  }
  if (ask && S.tick < T.due + (s.patience || TALE_WAIT)) return; // the scene is on its way (58-scene)
  taleRun(S, T, s.alone(S, T, a));
}
const taleYear = S => (S.scenes ? S.scenes.done.filter(sc => S.tick - sc.t < 360).length + S.scenes.open.length : 0);
const taleFind = (S, def, g, a, far) => { const f = def.find(S, g, a, far); return f && !taleTwins(S, Object.values(f.cast)) ? f : null; };
// Фаза А: in the first year of a line only some of the tales are about, and not the same ones for every life
const taleDie = (S, k) => hash01(hash32(`${S.seed}|сказ|${k}`)), taleEarly = (S, k) => S.tick - (S.hero.since || 0) >= 360 || (S.hero.line || []).length > 0 || taleDie(S, k) < 0.55;
// a pattern in the world that asks to be told: around the hero, and now and then in another village
function taleSeek(S, a) {
  const Z = taleState(S), H = S.hero, near = Z.open.filter(T => !T.far), heir = (H.line || []).length > 0;
  const fit = (g, far) => {
    const L = [];
    for (const k in TALES) {
      const def = TALES[k], u = Z.used[k];
      if (far ? !def.far || S.tick - ((Z.used[`far:${k}`] || {}).t ?? -1e9) < 2160 : u && S.tick - u.t < (def.again || TALE_AGAIN)) continue;
      if (Z.open.some(T => T.k === k && !T.far === !far) || !far && !taleEarly(S, k)) continue;
      const f = taleFind(S, def, g, a, far); if (!f) continue;
      L.push([def, f, (def.w || 1) * (f.s || 1) / (1 + (far || !u ? 0 : u.n))]);
    }
    return L;
  };
  const pick = (L, key) => { let r = dramaRoll(S, key) * L.reduce((s, x) => s + x[2], 0); for (const x of L) { r -= x[2]; if (r <= 0) return x; } return L[L.length - 1]; };
  const g = a.group && S._g.get(a.group), hold = chronPace(S, a).hold;
  if (g && !g.dead && near.length < TALE_OPEN && S.tick - (H.since || 0) >= (heir ? TALE_FIRST / 2 : TALE_FIRST + taleDie(S, 'начало') * TALE_SPREAD) && S.tick - Z.last >= TALE_GAP * (1 + near.length) && hold !== 'quiet' && hold !== 'swan' && taleYear(S) < CHRON_YEAR - 1) {
    const L = fit(g, 0);
    if (L.length && dramaRoll(S, `tale:begin:${S.tick}`) < 0.5) { const x = pick(L, `tale:pick:${S.tick}`); taleStart(S, x[0], x[1], g, 0); }
  }
  if (S.tick - Z.farT >= TALE_FAR && !Z.open.some(T => T.far)) {
    const V = S.groups.filter(o => o.home && !o.dead && o.id !== a.group && o.members.length >= 8), o = dramaPick(S, `tale:far:${S.tick}`, V);
    if (o) { const L = fit(o, 1); if (L.length) { const x = pick(L, `tale:farpick:${S.tick}`); taleStart(S, x[0], x[1], o, 1); } }
  }
}

/* --- the doors a tale adds to the world (called from sceneDo) --- */
function taleEffect(S, sc, e, P) {
  const k = e[0], A = e[1] && P(e[1]), g = S._g.get(sc.g);
  if (k === 'loss') { if (g) { const v = Math.max(0, Math.min(sceneVal(sc, e[1]), g.treasury)); g.treasury -= v; } }                             // ['loss', v]: grain gone from the common store
  else if (k === 'refund') { if (g) g.treasury += Math.max(0, sceneVal(sc, e[1])); }                                                            // ['refund', v]: it came back
  else if (k === 'cull') { if (A && herdOf(A) > 0) { const n = Math.min(e[2], herdOf(A)), h = S._g.get(A.group); A.herd -= n; if (h) h.goats = Math.max(0, (h.goats || 0) - Math.round(n)); } } // ['cull', A, n]: his goats die
  else if (k === 'tire') { if (A) A.energy = clamp(A.energy - e[2], 0.06, 1); }                                                                  // ['tire', A, d]: a wound, a sleepless night
  else if (k === 'die') { if (A && !(S.hero && S.hero.id === A.id)) taleAside(S, `die:${A.id}`, () => removeAgent(S, A, e[2])); }                             // ['die', A, how]: a real death (never the hero's)
  else if (k === 'glory') { if (A) A.status += e[2]; }
  else if (k === 'exile') { const L = g && S._a.get(g.leader); if (A && L && L !== A && A.group === g.id) taleAside(S, `exile:${A.id}`, () => exileBad(S, g, L, A, sceneText(S, sc, e[2]))); } // ['exile', A, why]
  else if (k === 'movein') { const o = S._g.get(sceneVal(sc, e[2])); if (A && o && !o.dead && A.group !== o.id && !(g && g.leader === A.id)) taleAside(S, `move:${A.id}`, () => join(S, A, o, o.leader)); } // ['movein', A, '=village']
  else if (k === 'wed' || k === 'elope') {                                                                                                        // ['wed', A, B]: a real wedding · ['elope', A, B]: they run
    const B = P(e[2]); if (!grownPair(A, B) || A.spouse || B.spouse || A.sex === B.sex || kin(A, B)) return;
    const f = A.sex === 'f' ? A : B, m = f === A ? B : A;
    taleAside(S, `wed:${f.id}:${m.id}`, () => (k === 'wed' ? marry(S, f, m) : elope(S, f, m)));
  } else if (k === 'rest') { if (A) A.energy = clamp(A.energy + e[2], 0.06, 1); }                                                                 // ['rest', A, d]
  else if (k === 'cradle') { const T = taleById(S, sc.c.tale); if (T && A) cradleTo(S, T, A); }                                                    // ['cradle', A]: the foundling is in A's house now (58-tales-cradle)
  else if (k === 'kidname') { const T = taleById(S, sc.c.tale), x = T && cradleKid(S, T); if (x) { x.name = sceneVal(sc, e[1]); cradleName(S, sc.c, x.name); cradleName(S, T.c, x.name); } } // ['kidname', '=name']
  else if (k === 'sailaway') { if (A && !(S.hero && S.hero.id === A.id)) taleAside(S, `sail:${A.id}`, () => removeAgent(S, A, 'emigr')); }        // ['sailaway', A]: he leaves the island
  else if (k === 'unveil') {                                                                                                                      // ['unveil', '=secret']: an affair is told at the well: the betrayed act on it (56-secrets)
    const ev = S.evArch && S.evArch[sceneVal(sc, e[1])], H = S._a.get(S.hero.id); if (!ev || ev.closed) return;
    for (const id of (g ? g.members : []).slice()) learn(S, ev, S._a.get(id), H);
    for (const id of (ev.betrayed || []).slice()) { const m = S._a.get(id); if (m && !ev.closed) taleAside(S, `unveil:${id}`, () => { learn(S, ev, m, H); react(S, ev, m, H); }); }
    ev.closed = true;
  } else if (k === 'hushed') { const ev = S.evArch && S.evArch[sceneVal(sc, e[1])]; if (ev) ev.closed = true; }                                      // ['hushed', '=secret']: it is over, and nobody was told
  else if (k === 'hostile') { const p = sceneVal(sc, e[1]), q = sceneVal(sc, e[2]); if (p && q && p !== q) { const h = key(p, q); S.hostility[h] = clamp((S.hostility[h] || 0) + e[3], 0, 2); } } // ['hostile', '=g1', '=g2', d]
  else markEffect(S, sc, e, P); // the echoes: castaway, kinknow, settle (58-tales-echo)
}

/* --- the view: the tales of the hero for the page and the checks --- */
// The turn is never told: only what was seen, who is in it and how it ended. Tales of other villages are shown by their end,
// once the news of it has reached the hero
function heroTales(S) {
  const Z = S.tales; if (!S.hero) return null; if (!Z) return { open: [], done: [], past: [] };
  const row = T => { const g = S._g.get(T.g), def = TALES[T.k] || {}, shown = new Set(T.met || []);
    return { id: T.id, k: T.k, name: def.name, part: T.n, t0: T.t0, g: T.g, gname: g ? g.name : '', x: g && g.home ? g.home.x : null, y: g && g.home ? g.home.y : null,
      people: Object.entries(T.cast).filter(([r, id]) => shown.has(r) && personOf(S, id)).map(([role, id]) => ({ role, id, name: personOf(S, id).name, alive: S._a.has(id) })),
      log: T.log.map(l => ({ t: l.t, text: taleLine(S, T, l), ev: l.ev, me: !!l.me })), end: T.end, endT: T.endT || null, word: T.end ? (def.ends[T.end] || TALE_LOST).word : null, heir: T.hid !== S.hero.id }; };
  return { open: Z.open.filter(T => !T.far && T.log.length).map(row), done: Z.done.filter(T => !T.far).map(row), past: Z.done.filter(T => T.far && T.ev && knowsEv(S, T.ev)).map(row) };
}
const taleTag = (S, id) => { const T = taleById(S, id); return T ? { id: T.id, k: T.k, name: TALES[T.k].name, part: T.n } : null; };
// for the checks: a tale of this kind begins now if the world gives it a cause (turn: which truth); null otherwise
function taleStage(S, k, turn) {
  const a = S.hero && S._a.get(S.hero.id), g = a && a.group && S._g.get(a.group), def = TALES[k]; if (!g || !def) return null;
  const f = taleFind(S, def, g, a, 0); if (!f) return null;
  const list = typeof def.turns === 'function' ? def.turns(S, f) : def.turns || ['']; if (turn !== undefined && !list.includes(turn)) return null;
  return taleStart(S, turn === undefined ? def : { ...def, turns: [turn] }, f, g, 0);
}
// which truths this tale could have here and now, and from what it would grow: null when the world gives it no cause
function taleCan(S, k) {
  const a = S.hero && S._a.get(S.hero.id), g = a && a.group && S._g.get(a.group), def = TALES[k]; if (!g || !g.home || !def) return null;
  const f = taleFind(S, def, g, a, 0); return f ? { turns: typeof def.turns === 'function' ? def.turns(S, f) : def.turns || [''], c: f.c } : null;
}
const taleDefs = () => Object.fromEntries(Object.entries(TALES).map(([k, d]) => { const Q = Object.entries(d.stages).filter(([, s]) => s.scene);
  return [k, { name: d.name, truths: d.truths || (Array.isArray(d.turns) ? d.turns : null), ends: Object.keys(d.ends).filter(e => !d.ends[e].rare), stages: Object.keys(d.stages), asks: Q.map(([n]) => n), opts: Q.flatMap(([n, s]) => s.scene.opts.flatMap(o => (o.roll ? [`${n}.${o.id}.1`, `${n}.${o.id}.0`] : [`${n}.${o.id}.x`]))) }]; }));
