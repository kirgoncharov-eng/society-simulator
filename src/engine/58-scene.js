/* ---------- Ш2 «Сцены»: a scene is data checked against the world at every step (docs/ARCHITECTURE_V2.md) ---------- */
// A scene is a short moment of drama around the hero: somebody comes, something must be answered. It is the third
// source of play beside the world living by itself and the hero's own plans, and it is bound to the world:
// - its people are living people cast by rules from the world (roles), its place is a village on the map, its time is
//   the world's day;
// - before it is shown and again before the answer is carried out the scene is checked against the world: a dead or
//   gone person, a word already ended, a store already spent — and the scene quietly falls away;
// - what follows goes only through the engine's doors (trust, bonds, the life line, grain, the register of words, the
//   chronicle): a short list of effects, no free code in the data;
// - it is a question to the hero like any other (58-choice: ask with a default answer), so the page shows it with no new
//   screen; it stops time only if it cannot wait (sceneNow), and an unanswered scene falls to its default.
// The hidden rolls of drama use their own die, dramaRoll: a number from the world's seed and the roll's key. It never
// reads nor moves S.rng, so a scene never shifts a harvest, a sickness or a wedding of the world; and since the roll
// hangs on its key, not on the order, a new scene does not change the rolls of the old ones.
// Not a circus: one scene open at a time, and at least SCENE_GAP days between two.
// S.scenes = { id, last, open: [records], done: [last records], mem: {key: value}, drama }
// a record: { id, key, t, cast: {role: id}, c: {serializable context}, g, st: 'open'|'done'|'gone', ask, opt, roll, ev }
const SCENE_GAP = 12;               // days between two scenes at least
const SCENE_FOLLOW = 2;            // a scene that follows straight from the last (the morning after a feast) waits only this
const SCENE_WAIT = 30;              // days a scene that can wait stays aside (sceneNow)
const SCENE_DONE = 30;              // finished scenes kept for the page and the checks
const SCENE_CALM = 30;              // the village's own requests (ambient scenes) wait this long after a hero takes up his life
const SCENES = {};                  // key -> definition
ASK_OPT.push('d', 'e', 'f', 'g', 'h', 'i', 'j', 'k');
ASK_DAYS.scene = 4;

/* --- the die of drama --- */
function hash32(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h | 0; }
// a number 0..1 from the world's seed, the roll's key and how many times this key was thrown before; S.rng untouched
function dramaRoll(S, key) {
  const D = S.drama || (S.drama = { n: {} });
  const i = D.n[key] = (D.n[key] || 0) + 1;
  return randomAt(hash32(`${S.seed}|${key}|${i}`));
}
// one of a list, by the die of drama
function dramaPick(S, key, list) { return list.length ? list[Math.floor(dramaRoll(S, key) * list.length)] : null; }

/* --- the register of scenes --- */
// def: { key, when(S, a) -> context | null, roles: {name: 'hero' | (S, c) -> id | [ids]}, near: [roles that must live in the
//   scene's village], place(S, c, cast) -> village id, need(S, c, cast, a) -> '' | why the scene falls away,
//   title, why, opts: [{ id, label, then, need?, do?, roll?: { p, win, lose, winSay, loseSay }, say }], def, days, p? }
// text is a template ({role}, {role.dat}, {role?он|она}, {=key}) or a function (S, c, cast) -> text
let SCENE_ORDER = null;
function sceneAdd(def) { SCENES[def.key] = def; SCENE_ORDER = null; return def; }
// the order they are asked in: what follows from the hero's deeds and words, then a step of a tale (Ш8), then the
// village's own requests; within each as they are written
function sceneOrder() {
  if (SCENE_ORDER) return SCENE_ORDER;
  const rank = k => (SCENES[k].tale ? 1 : SCENES[k].ambient ? 2 : 0), K = Object.keys(SCENES);
  return SCENE_ORDER = [0, 1, 2].flatMap(r => K.filter(k => rank(k) === r));
}
// other words for a scene that comes often (58-scenes-voices): key -> [{ if?, title, why, label: {opt}, then: {opt}, say: {opt | 'opt+' | 'opt-'} }]
const SCENE_VOICES = {};
function sceneVoices(key, list) { SCENE_VOICES[key] = (SCENE_VOICES[key] || []).concat(list); }
// the voice heard longest ago of those that fit, one never heard first (0 is the scene's own words); new ones go in an order
// of this world. No die is thrown. Counting how often each was heard is not enough: a neighbour and a wife tell the same
// gossip in different words, and the words they share came back too soon
function sceneVoice(S, sc) {
  const V = SCENE_VOICES[sc.key]; if (!V) return 0;
  const n = (S.scenes.voice || (S.scenes.voice = {}))[sc.key] || (S.scenes.voice[sc.key] = []);
  let best = 0, bw = Infinity;
  for (let i = 0; i <= V.length; i++) {
    if (i && V[i - 1].if && !V[i - 1].if(S, sc.c, sc)) continue;
    const w = (n[i] || 0) + randomAt(hash32(`${S.seed}|voice|${sc.key}|${i}`)) * 0.9;
    if (w < bw) { best = i; bw = w; }
  }
  const now = 1 + Math.max(0, ...n.map(x => x || 0)); for (let i = 0; i <= V.length; i++) n[i] = i === best ? now : n[i] || 0;
  return best;
}
// a text of the scene in its voice: part 'title' | 'why' | 'label' | 'then' | 'say', o the answer's id (or 'a+' / 'a-' for a roll)
function sceneSay(sc, part, base, o) {
  const v = sc.v && (SCENE_VOICES[sc.key] || [])[sc.v - 1], t = v && (o === undefined ? v[part] : v[part] && v[part][o]);
  return t == null ? base : t;
}
// a bond's reason is told by the one who bears it («замирил меня с соседом»): in a scene it stands in quotes
const sceneQuote = t => (t ? `«${t.replace(/«/g, '„').replace(/»/g, '“')}»` : '');
const sceneState = S => S.scenes || (S.scenes = { id: 0, last: -1e9, open: [], done: [], mem: {} });
// whom a role means: the scene's own cast, or one of the tale it belongs to who is not here (Ш8)
const sceneId = (S, sc, role) => role === 'hero' ? S.hero.id : sc.cast[role] ?? (sc.c && sc.c.tale ? ((taleById(S, sc.c.tale) || {}).cast || {})[role] : undefined);
const scenePerson = (S, sc, role) => S._a.get(sceneId(S, sc, role));
const SCENE_CASE = { gen: 'genitive', dat: 'dative', acc: 'accusative', ins: 'instrumental', pre: 'prepositional' };
// One text, two voices: the chronicle writes «Вимир платит», the player hears «Вы платите» (you). In a template of what
// came of an answer: {you?платит|платите} — the word that changes; {hero?взял|взяла|взяли} — the third form is for «вы»;
// {hero}, {hero.dat} turn into «вы», «вам» by themselves; {hero.gen|} — left out for the player: {you?Дитя|Ваше дитя} {hero.gen|}
const SCENE_YOU = { gen: 'вас', dat: 'вам', acc: 'вас', ins: 'вами', pre: 'вас' };
function sceneText(S, sc, t, you) {
  if (typeof t === 'function') t = t(S, sc.c, sc); // a text drawn from the world now, then filled like any template
  if (Array.isArray(t)) return t.map(x => sceneText(S, sc, x, you));
  if (typeof t !== 'string') return '';
  const text = t.replace(/\{([=a-zA-Z0-9_]+)(?:\.([a-z]+))?(?:\|([^{}]*))?(?:\?([^|}]*)\|([^|}]*)(?:\|([^}]*))?)?\}/g, (m, role, cs, alt, he, she, they) => {
    if (role[0] === '=') { const v = sc.c[role.slice(1)]; return v == null ? '' : String(v); }
    if (role === 'you') return you ? she : he;
    if (you && role === 'hero' && (they !== undefined || he === undefined)) return they !== undefined ? they : alt !== undefined ? alt : cs ? SCENE_YOU[cs] || 'вас' : 'вы';
    const p = scenePerson(S, sc, role) || personOf(S, sceneId(S, sc, role));
    if (!p) return '?';
    if (he !== undefined) return p.sex === 'f' ? she : he;
    if (role === 'hero' && !cs) return p.name;
    return cs ? nameCase(p, SCENE_CASE[cs] || cs) : p.name;
  }).replace(/(^|[ «(])([Оо]) (?=«?[АИОУЭ])/g, '$1$2б '); // «об Исзоре», not «о Исзоре»
  return you ? text.replace(/ {2,}/g, ' ').replace(/ ([,.!?:;»])/g, '$1').replace(/^«?[а-яё]/, c => c.toUpperCase()).replace(/([.!?]»? +)в(ы|ас|ам|ами)(?![а-яё])/g, '$1В$2').trim() : text;
}
// is the scene still true to the world: '' if so, else why it falls away
function sceneCheck(S, sc) {
  const def = SCENES[sc.key], H = S.hero, a = H && !H.dead && S._a.get(H.id);
  if (!def) return 'такой сцены больше нет';
  if (!a) return 'героя нет';
  if (sc.privateTo != null && sc.privateTo !== a.id) return 'разговор был с другим человеком';
  for (const role in sc.cast) {
    const p = S._a.get(sc.cast[role]);
    if (!p) { const d = personOf(S, sc.cast[role]); return `${d ? d.name : 'человека'} уже нет`; }
    if ((def.near || []).includes(role) && p.group !== sc.g) return `${p.name} уже не в той деревне`;
  }
  if (sc.g != null) { const g = S._g.get(sc.g); if (!g || g.dead) return 'деревни больше нет'; if (sc.home && a.group !== sc.g) return 'вы больше не живёте в этой деревне'; }
  return def.need ? def.need(S, sc.c, sc, a) || '' : '';
}

/* --- every day of the hero: a scene may begin; an open one that is no longer true falls away --- */
function scenesDay(S) {
  const H = S.hero; if (!H || H.dead || !H.decide) return;
  const a = S._a.get(H.id); if (!a) return;
  stonesDay(S, a); // Ш7: the thread of the stones (58-stones)
  chronDay(S, a); // Ш6: the season's line, a black swan, a heavy turn (58-chronicler)
  talesDay(S, a); // Ш8: the tales walk on, a new one may begin (58-tale)
  const Z = S.scenes;
  if (Z) for (const sc of Z.open.slice()) {
    const why = sceneCheck(S, sc);
    if (why) { sceneDrop(S, sc, why); continue; }
    if (!(H.asks || []).some(x => x.id === sc.ask)) sceneDrop(S, sc, 'вопрос снят'); // answered elsewhere or lost
  }
  // eight questions a year are a life; more are a queue. What follows from his own great deed (def.over: the chief he has put
  // down) waits neither for the year nor for a neighbour's quiet request that lies unanswered on the page's list
  // over: 1 (what villages decide between them, 58-scenes-hand) passes a neighbour's request, but not the year's eighth question
  const still = paceStill(S); // the clock has not stopped for two and a half months: neither a full year nor a pause holds anybody then
  if (still && paceRaise(S, a)) return; // …and first of all what already waits aside is brought up (58-chronicler)
  const full = chronOn(S) && !still && taleYear(S) >= CHRON_TOP, busy = Z && Z.open.length > 0 || full;
  if (busy && Z && Z.open.some(sc => (SCENES[sc.key] || {}).over)) return;
  const pace = chronPace(S, a); // Ш6: the village's requests wait after a heavy turn and come readier after a long silence
  const young = paceYoung(S), onRoad = !(S._g.get(a.group) || {}).home; // people on the road have no well to talk at and no yard: only what a camp has (def.road)
  for (const key of sceneOrder()) {
    if (onRoad && !SCENES[key].road) continue;
    const def = SCENES[key], thirst = def.ambient && pace.thirst;
    if (busy && !def.over || full && def.over === 1) continue;
    if (hgrHard(S) && !key.startsWith('hungry.') && def.over !== true) continue; // in the hungry winter nobody comes about a trifle (58-hungry)
    if (mutOn(S) && !key.startsWith('mut.') && def.over !== true) continue; // his place is at stake: the well, the guests and the old tales can wait a month
    if ((a.visit || elderOn(S)) && !key.startsWith('elder.') && (a.visit || def.ambient)) continue; // he is at another chief's table, or busy with the voices: the well can wait
    if (Z && S.tick - Z.last < (def.same ? 0 : def.follow ? SCENE_FOLLOW : SCENE_GAP)) continue; // same: he has just said where he goes tonight
    if (def.cool && Z && Z.cool && S.tick - (Z.cool[key] ?? -1e9) < (still && def.ambient ? paceRest(S, def.cool) : def.cool * (thirst && def.cool < 720 ? 0.5 : 1))) continue;
    if (def.ambient && (S.tick - (H.since || 0) < SCENE_CALM || pace.hold || !paceSide(S) && !still)) continue;
    if (young && def.ambient && !paceOwnWork(S, key)) continue; // the first months are about the work he has chosen (58-chronicler paceYoung)
    const c = def.when(S, a);
    if (!c) continue;
    if (scenePace(S, def, c) === 'later') continue; // it cannot wait aside, and the month is full: it comes in a quieter week, if it is still true then
    if (def.p !== undefined && !(thirst && !def.pKey)) {
      // a scene that may or may not come: with pKey the die is thrown once for that thing (one vow), not every day
      const pk = def.pKey ? `p:${key}:${def.pKey(c)}` : null, M = sceneState(S).mem;
      if (pk && !(pk in M)) M[pk] = dramaRoll(S, pk) < def.p ? 1 : 0;
      else if (pk && !M[pk] && thirst && !(`${pk}:thirst` in M)) M[pk] = (M[`${pk}:thirst`] = dramaRoll(S, `${pk}:thirst`) < def.p ? 1 : 0); // Ш6: a long silence gives the thing one more chance
      if (pk ? !M[pk] : dramaRoll(S, `${key}:begin:${S.tick}`) >= def.p) continue;
    }
    if (sceneOpen(S, def, c, a)) { if (young && paceOwnWork(S, key)) H.workN = (H.workN || 0) + 1; return; }
  }
}
// «Меньше остановок»: does this scene stop the clock? It would like to if it is over by tomorrow (days: 1 or 2), is marked
// now, or is the next moment of a thing the player himself has just taken up (follow); after a long silence any scene would.
// Whether it may is the budget's to say (58-chronicler paceMay). The rest waits aside: SCENE_WAIT days on the page's list of
// what waits for his word; an evening of a chapter (PACE_STEP_KEY) its own days, for the chapter does not stand still.
function sceneNow(S, def, c) {
  if (paceStill(S)) return true;
  if (typeof def.now === 'function') return !!def.now(S, c); // it stops the clock in a calm year and waits aside in a crowded one
  if (def.now || (def.days || ASK_DAYS.scene) <= 2) return true;
  if ((def.days || ASK_DAYS.scene) > 8) return false; // what can wait for more than a week waits aside, whatever came the day before
  const p = def.follow && S.scenes && S.scenes.done[0];
  if (p && def.tale && (p.c || {}).tale !== c.tale) return false; // a step of an old tale two days after a housewarming is no answer to it
  return !!(p && p.opt && !p.late && S.tick - p.end <= SCENE_GAP && (p.now || S.tick - (S.hero.stopT ?? -1e9) > SCENE_GAP));
}
// 'now' — the clock stops; 'aside' — it waits; 'later' — it could not wait and may not stop: not today
function scenePace(S, def, c) {
  const kind = paceKind(S, def.key, c);
  if (PACE_SEA_KEY.test(def.key)) return 'now'; // whether the boat comes at all is asked once, when it comes (58-sea-sails sailDay)
  if (kind === 'grave' && (def.now || (def.days || ASK_DAYS.scene) <= 2)) return 'now';
  if (!sceneNow(S, def, c)) return 'aside';
  if (paceMay(S, kind)) return 'now';
  return (def.days || ASK_DAYS.scene) <= 2 && !PACE_STEP_KEY.test(def.key) ? 'later' : 'aside';
}
// cast the roles, check the world, ask the hero
// own: the hero has gone there by his own order (58-neighbours, 58-dusk): the card opens and nothing has stopped him
function sceneOpen(S, def, c, a, own) {
  const sc = { id: 0, key: def.key, t: S.tick, cast: {}, c, g: null, st: 'open' };
  if (def.private) sc.privateTo = a.id;
  for (const role in def.roles || {}) {
    const r = def.roles[role];
    if (r === 'hero') continue;
    const v = r(S, c, sc);
    const id = Array.isArray(v) ? dramaPick(S, `${def.key}:${role}:${S.tick}`, v.filter(i => S._a.has(i) && i !== a.id).sort((x, y) => x - y)) : v;
    if (id == null || !S._a.has(id)) return null;
    sc.cast[role] = id;
  }
  sc.g = def.place ? def.place(S, c, sc) : a.group;
  if (sc.g != null && sc.g === a.group && (def.near || []).length) sc.home = 1; // what neighbours ask of a neighbour is over when he has left them (58-alone)
  if (sceneCheck(S, sc)) return null;
  sceneState(S); // prep may write the scenes' memory, and this may be the hero's very first scene
  if (def.prep && def.prep(S, c, sc, a) === false) return null; // what follows from who was cast: amounts, witnesses
  const can = def.opts.filter(o => !o.need || o.need(S, c, sc, a));
  const dflt = typeof def.def === 'function' ? def.def(S, c, sc) : def.def;
  if (!can.some(o => o.id === dflt)) return null;
  const Z = sceneState(S), v = sceneVoice(S, sc);
  if (v) sc.v = v;
  const opts = can.map(o => [o.id, sceneText(S, sc, sceneSay(sc, 'label', o.label, o.id)), sceneText(S, sc, sceneSay(sc, 'then', o.then, o.id)), sceneGives(S, sc, o, a)]);
  sc.id = ++Z.id; Z.last = S.tick;
  if (def.cool) (Z.cool || (Z.cool = {}))[def.key] = S.tick;
  const who = sc.cast[def.who || Object.keys(sc.cast)[0]], now = own || scenePace(S, def, c) !== 'aside', step = !now && PACE_STEP_KEY.test(def.key);
  if (now) sc.now = 1;
  const x = ask(S, 'scene', { title: sceneText(S, sc, sceneSay(sc, 'title', def.title)), why: [].concat(sceneText(S, sc, sceneSay(sc, 'why', def.why)) || []).filter(Boolean), about: scenePlain(S, sc), opts, def: dflt, scene: sc.id, who,
    ...(now ? { until: S.tick + (def.days || ASK_DAYS.scene) } : { until: S.tick + (step ? Math.max(PACE_WAIT, def.days || ASK_DAYS.scene) : SCENE_WAIT), side: 1 }), ...(own && { own: 1 }), ...(now && !own && paceKind(S, def.key, c) === 'grave' && { grave: 1 }), ev: c.ev, ...(def.tale ? { tale: taleTag(S, c.tale) } : c.mark && taleTag(S, c.mark) ? { tale: { ...taleTag(S, c.mark), echo: 1 } } : {}) });
  sc.ask = x.id;
  sceneHide(S, sc, def, x);
  Z.open.push(sc);
  if (def.tale) taleAsked(S, sc);
  const St = S.stats.scenes || (S.stats.scenes = {}); St.open = (St.open || 0) + 1;
  return sc;
}
// A face on the card is a person the card speaks of. One it never names (the one who took the grain and is not suspected
// yet, two hunters where «кроме вас, здесь никого») puzzles the player or gives the secret away: he is not shown until he
// is named. def.faces — the unnamed are there to be seen (strangers in the surf)
const sceneNames = (S, id, text) => { const p = personOf(S, id); return !!p && text.includes(p.name.split(' ')[0].slice(0, -1)); };
function sceneHide(S, sc, def, x) {
  if (def.faces) return;
  const text = [x.title, x.about, ...x.why, ...x.opts.flatMap(o => [o[1], o[2]])].join(' '), hid = Object.keys(sc.cast).filter(r => !sceneNames(S, sc.cast[r], text));
  if (hid.length) sc.hid = hid;
  if (hid.some(r => sc.cast[r] === x.who)) { const r = Object.keys(sc.cast).find(q => !hid.includes(q)); if (r) x.who = sc.cast[r]; else delete x.who; }
}
const sceneSeen = (S, sc, text) => Object.entries(sc.cast).filter(([r, id]) => !(sc.hid || []).includes(r) || text && sceneNames(S, id, text));
function sceneDrop(S, sc, why) {
  const Z = S.scenes, H = S.hero;
  Z.open.splice(Z.open.indexOf(sc), 1);
  if (H && H.asks) { const i = H.asks.findIndex(x => x.id === sc.ask); if (i >= 0) H.asks.splice(i, 1); }
  sc.st = 'gone'; sc.why = why; sc.end = S.tick;
  sceneKeep(S, sc);
  const St = S.stats.scenes || (S.stats.scenes = {}); St.gone = (St.gone || 0) + 1;
}
function sceneKeep(S, sc) { const Z = S.scenes; Z.done.unshift(sc); if (Z.done.length > SCENE_DONE) Z.done.length = SCENE_DONE; }

/* --- the hero answers (58-choice askResolve) --- */
// what the card offered in the evening is still taken in the morning: a night's bread and a month's spoiled grain are not a reason to refuse
function needLastNight(S, sc, a, o) {
  const g = a.group && S._g.get(a.group), w = a.wealth, t = g ? g.treasury : 0;
  a.wealth = w + 0.1; if (g) g.treasury = t + g.members.length * 0.5;
  const ok = !!o.need(S, sc.c, sc, a); a.wealth = w; if (g) g.treasury = t;
  return ok;
}
function sceneResolve(S, a, x, opt, late, said) {
  const Z = S.scenes, sc = Z && Z.open.find(s => s.id === x.scene);
  if (!sc) return said('Поздно: всё уже решилось без вас', false);
  const why = sceneCheck(S, sc);
  if (why) { sceneDrop(S, sc, why); return said(`Поздно: ${why}`, false); }
  const def = SCENES[sc.key], o = def.opts.find(p => p.id === opt);
  if (!o || (o.need && !o.need(S, sc.c, sc, a) && !needLastNight(S, sc, a, o))) return said('Так уже нельзя', false);
  Z.open.splice(Z.open.indexOf(sc), 1);
  sc.st = 'done'; sc.opt = opt; sc.end = S.tick; sc.late = late ? 1 : 0;
  let eff = (typeof o.do === 'function' ? o.do(S, sc.c, sc, a) : o.do) || [], text = sceneSay(sc, 'say', o.say, opt); // a list, or one drawn from the world now
  if (o.roll) {
    const p = clamp(typeof o.roll.p === 'function' ? o.roll.p(S, sc.c, sc, a) : o.roll.p, 0, 1), r = dramaRoll(S, `${sc.key}:${sc.t}:${opt}`);
    sc.roll = { p: Math.round(p * 100) / 100, win: r < p ? 1 : 0 };
    { const e = (r < p ? o.roll.win : o.roll.lose) || []; eff = eff.concat(typeof e === 'function' ? e(S, sc.c, sc, a) : e); } // a fork may depend on what has been said
    text = r < p ? sceneSay(sc, 'say', o.roll.winSay, opt + '+') : sceneSay(sc, 'say', o.roll.loseSay, opt + '-');
  }
  sceneDo(S, sc, eff);
  if (sc.roll && !sc.roll.win) chronHeavy(S, 'не вышло задуманное'); // Ш6: a hard fork, then a quiet season
  const words = sceneText(S, sc, text) || sceneText(S, sc, (def.opts.find(p => p.id === opt) || {}).label);
  const g = S._g.get(sc.g), P = (def.at && def.at(S, sc.c, sc)) || (g && g.home ? g.home : a);
  sc.ev = (def.loud ? log : note)(S, 'arc', words, P.x, P.y, g ? g.hue : 0, { who: [a.id, ...sceneSeen(S, sc, words).map(x => x[1])], gs: g ? [g.id] : [], ...(def.private && { secret: 'confidence', know: [a.id] }), why: [].concat(sceneText(S, sc, sceneSay(sc, 'why', def.why)) || []).filter(Boolean).join('; ') || undefined, causes: [sc.c.ev, sc.c.disclosure, sc.c.silence && oathById(S, sc.c.silence)?.ev].filter(Boolean) }).id;
  sceneKeep(S, sc);
  const you = sceneText(S, sc, text, true) || words; // the same to the player himself
  if (def.tale) taleSaid(S, sc, words, you); // Ш8: the tale walks on from his answer
  const St = S.stats.scenes || (S.stats.scenes = {}); St.done = (St.done || 0) + 1;
  return said(you);
}

/* --- the doors: what a scene may do to the world --- */
// effects: ['trust', A, B, d] A trusts B by d · ['bond', A, B, kind, why, s] · ['grain', A, B, v | '=key' | 'all']
//   · ['rep', A, d] · ['bio', A, kind, text] · ['mem', key, value] · ['oathDue', '=key', days] · ['oathPay', '=key', 'all' | v]
//   · ['trustAll', '=ids', B, d] each of them trusts B by d · ['vow', A, B, {do, v}, days] A vows before c.wit (Ш4)
//   · ['store', A, v] grain to the village's common store · ['oathGrain', A, B, v, days, '=wit'?] A owes B · ['vowPay', '=vow'] (Ш5)
//   · ['oathEnd', '=key', 'freed'|'void'|'broken', why] the word ends by the scene (Ш5, «узы»); an option's do may be (S, c, sc, a) -> list
//   · ['word', kind, A, B, {what}, days|null, '=wit'?] a native word (vote, surety, testament) · ['mend', A, B, why] a feud laid down
//   · ['herd', A, B, n] cattle from A to B · ['spend', A, v] grain eaten at A's table · ['find', A, v] nobody's grain found (Ш5, «мир»)
//   · ['stones', mode, x?] the thread of the stones (Ш7) · ['tale', to, set] and the doors of a tale: 58-tale taleEffect (Ш8)
//   · ['quit', A, B] A's debt of kindness to B is over (Ш5, «двор») · ['swan', mode] a black swan ends by the hero's answer (Ш6)
function sceneVal(sc, v) { return typeof v === 'string' && v[0] === '=' ? sc.c[v.slice(1)] : v; }
function sceneDo(S, sc, eff) {
  const P = r => scenePerson(S, sc, r);
  for (const e of eff) {
    const [k] = e;
    if (k === 'silence') {
      const o = oathGive(S, { k, by: S.hero.id, to: P(e[1]).id, what: { secret: sceneVal(sc, e[2]) }, due: S.tick + e[3] });
      if (o) sc.c.silence = o.id;
    } else if (k === 'reveal') {
      const r = reveal(S, sceneVal(sc, e[3]), P(e[2]).id, { from: P(e[1]).id });
      if (r.ok) sc.c.disclosure = r.ev;
    } else if (k === 'hush') rumorHush(S, P(e[1]).id, sceneVal(sc, e[2]));
    else if (k === 'trust') { const A = P(e[1]), B = P(e[2]); if (A && B) bump(A, B, sceneVal(sc, e[3])); }
    else if (k === 'bond') { const A = P(e[1]), B = P(e[2]); if (A && B) bond(S, A, B, e[3], sceneText(S, sc, e[4]), e[5]); }
    else if (k === 'rep') { const A = P(e[1]); if (A) A.rep = clamp((A.rep || 0) + sceneVal(sc, e[2]), -1, 1); }
    else if (k === 'bio') { const A = P(e[1]); if (A) bio(S, A, e[2], sceneText(S, sc, e[3])); }
    else if (k === 'mem') S.scenes.mem[sceneText(S, sc, e[1])] = sceneVal(sc, e[2]);
    else if (k === 'grain') {
      const A = P(e[1]), B = P(e[2]); if (!A || !B) continue;
      const want = e[3] === 'all' ? A.wealth : sceneVal(sc, e[3]), v = Math.max(0, Math.min(want, A.wealth));
      A.wealth -= v; B.wealth += v; sc.c.given = Math.round(v * 10) / 10;
    } else if (k === 'trustAll') { const B = P(e[2]); if (B) for (const id of sceneVal(sc, e[1]) || []) { const A = S._a.get(id); if (A && A !== B) bump(A, B, sceneVal(sc, e[3])); } }
    else if (k === 'vow') {
      // ['vow', by, to, {do, v?}, days, '=witnesses' (c.wit by default)]: a vow before the scene's witnesses into the register of words
      const A = P(e[1]), B = P(e[2]); if (!A || !B) continue;
      const w = e[3], what = { do: w.do, g: sc.g }; if (w.v !== undefined) what.v = sceneVal(sc, w.v); if (w.at) what.at = w.at; for (const f of ['b', 'nick', 'nickA', 'acc']) if (w[f] !== undefined) what[f] = sceneVal(sc, w[f]); // b…: a beast (58-woods); at: where it was vowed (feast by default)
      const o = oathGive(S, { k: 'vow', by: A.id, to: B.id, what, due: S.tick + sceneVal(sc, e[4]), wit: (sceneVal(sc, e[5] || '=wit') || []).filter(id => id !== A.id && id !== B.id && S._a.has(id)) });
      if (o) { sc.c.vow = o.id; sc.c.vowText = oathText(S, o); }
    } else if (k === 'store') { // ['store', A, v]: A gives v grain to the common store of the scene's village
      const A = P(e[1]), g = S._g.get(sc.g); if (!A || !g || g.dead) continue;
      const v = Math.max(0, Math.min(sceneVal(sc, e[2]), A.wealth)); A.wealth -= v; g.treasury += v; sc.c.given = Math.round(v * 10) / 10;
    } else if (k === 'oathGrain') { // ['oathGrain', A, B, v, days]: A now owes B v grain by a term (a loan's word)
      const A = P(e[1]), B = P(e[2]), v = Math.round(sceneVal(sc, e[3]) * 10) / 10; if (!A || !B || !(v > 0)) continue;
      const o = oathGive(S, { k: 'grain', by: A.id, to: B.id, what: { v }, due: S.tick + sceneVal(sc, e[4]), wit: (e[5] ? sceneVal(sc, e[5]) || [] : []).filter(id => id !== A.id && id !== B.id && S._a.has(id)) });
      if (o) sc.c.loan = o.id;
    } else if (k === 'vowPay') { const o = oathById(S, sceneVal(sc, e[1])); if (o) sc.c.given = oathVowPay(S, o); }
    else if (k === 'oathEnd') { const o = oathById(S, sceneVal(sc, e[1])); if (o && o.st === 'open') oathEnd(S, o, e[2], sceneText(S, sc, e[3])); } // freed, void or broken by the scene
    else if (k === 'word') { // ['word', kind, A, B, {what}, days | null, '=wit'?]: any native word given in a scene (Ш5 «мир»: vote, surety, testament)
      const A = P(e[2]), B = P(e[3]); if (!A || !B) continue;
      const what = { g: sc.g }; for (const f in e[4] || {}) what[f] = sceneVal(sc, e[4][f]);
      const days = sceneVal(sc, e[5]);
      const o = oathGive(S, { k: e[1], by: A.id, to: B.id, what, due: days == null ? null : S.tick + days, wit: (e[6] ? sceneVal(sc, e[6]) || [] : []).filter(id => id !== A.id && id !== B.id && S._a.has(id)) });
      if (o) { sc.c.word2 = o.id; sc.c.word2Text = oathText(S, o); }
    } else if (k === 'mend') { // ['mend', A, B, why]: a feud or a grudge between A and B is laid down, both ways
      const A = P(e[1]), B = P(e[2]); if (!A || !B) continue;
      const why = sceneText(S, sc, e[3]);
      for (const [x, y] of [[A, B], [B, A]]) {
        const b = bondOf(x, y); if (b && BOND_W[b[0]] < 0) { delete x.bonds[y.id]; bio(S, x, 'reconcile', `Мирится с ${nameCase(y, 'instrumental')}: ${why}`); }
        bump(x, y, 0.15); if ((x.trust[y.id] || 0) < 0) x.trust[y.id] = 0;
      }
    } else if (k === 'herd') { const A = P(e[1]), B = P(e[2]); if (A && B) sc.c.moved = herdMove(S, A, B, sceneVal(sc, e[3])); } // ['herd', A, B, n]: head of cattle from A to B
    else if (k === 'find') { const A = P(e[1]); if (A) A.wealth += Math.max(0, sceneVal(sc, e[2])); } // ['find', A, v]: grain that was nobody's comes to A (a dead man's lost store)
    else if (k === 'spend') { const A = P(e[1]); if (A) A.wealth -= Math.max(0, Math.min(sceneVal(sc, e[2]), A.wealth)); } // ['spend', A, v]: grain eaten at A's table
    else if (k === 'quit') { const A = P(e[1]), B = P(e[2]), b = A && B && bondOf(A, B); if (b && b[0] === 'debt') delete A.bonds[B.id]; } // ['quit', A, B]: A no longer owes B a kindness (Ш5, «двор»)
    else if (k === 'tale') taleDoor(S, sc, e[1], e[2]); // ['tale', to, set]: the tale goes on from here (Ш8, 58-tale)
    else if (k === 'stones') stonesDo(S, sc, e[1], e[2]); // ['stones', mode, x?]: the thread of the stones (Ш7, 58-stones)
    else if (k === 'crown') crownDo(S, sc, e[1]); // ['crown', mode]: what becomes of the one who was chief before the hero (58-scenes-crown)
    else if (k === 'hand') handDo(S, sc, e[1], e[2]); // ['hand', mode, x?]: what a village decides about another village (58-scenes-hand)
    else if (k === 'call') callDo(S, sc, e[1], e[2]); // ['call', mode, x?]: those who were called to the full barn (58-scenes-call)
    else if (k === 'secret') secretDo(S, sc, e[1]); // ['secret', mode]: what was found out in winter (58-scenes-secret)
    else if (k === 'lean') { const C = elderOf(S), id = sceneId(S, sc, e[1]); if (C) elderLean(S, C, C.V.find(v => v.id === id), sceneVal(sc, e[2]), e[3]); } // ['lean', role, d, why]: how a chief stands on the choice of the elder (58-scenes-elder)
    else if (k === 'elder') elderDo(S, sc, e[1], e[2]);
    else if (k === 'sway') { const C = mutOf(S), id = sceneId(S, sc, e[1]); if (C) mutLean(S, C, mutV(C, id), sceneVal(sc, e[2]), e[3]); } // ['sway', role, d, why]: whose side one of the village is on (58-scenes-mut)
    else if (k === 'mut') mutDo(S, sc, e[1], e[2]);
    else if (k === 'hungry') hgrDo(S, sc, e[1], e[2], e[3]); // ['hungry', mode, x, y]: the bread and the strength of the village (58-scenes-hungry)
    else if (k === 'farewell') farewellDo(S, sc, e[1]); // ['farewell', mode]: the one who has left (58-scenes-farewell)
    else if (k === 'sea') seaDo(S, sc, e[1], e[2], e[3]); // ['sea', mode, x, y]: the boat, the voyage, another shore (58-sea)
    else if (k === 'dusk') duskDo(S, sc, e[1], e[2]); // ['dusk', mode, x]: the last year of the hero (58-dusk)
    else if (k === 'near') nearDo(S, sc, e[1], e[2], e[3]); // ['near', mode, role, x]: a neighbour's house (58-neighbours)
    else if (k === 'woods') woodsDo(S, sc, e[1], e[2], e[3]); // ['woods', mode, x]: the forest and what it remembers (58-woods)
    else if (k === 'craft') craftDo(S, sc, e[1], e[2], e[3]); // ['craft', mode, x, y]: the hero's shop among people (58-scenes-craft)
    else if (k === 'barn') barnDo(S, sc, e[1]); // ['barn', mode]: the grain of the common store goes where the chief said (58-scenes-store)
    else if (k === 'alone') aloneDo(S, sc, e[1], e[2]); // ['alone', mode, x]: a life without a village (58-alone)
    else if (k === 'swan') swanEnd(S, sc, e[1]); // ['swan', mode]: the black swan ends the way the hero chose (Ш6, 58-chronicler)
    else if (k === 'oathDue') { const o = oathById(S, sceneVal(sc, e[1])); if (o) oathDelay(S, o, sceneVal(sc, e[2])); }
    else if (k === 'oathPay') { const o = oathById(S, sceneVal(sc, e[1])); if (o) sc.c.given = oathPay(S, o, e[2] === 'all' ? Infinity : sceneVal(sc, e[2])); }
    else taleEffect(S, sc, e, P); // Ш8: loss, refund, cull, tire, glory, exile, movein, wed, elope, hostile (58-tale)
  }
}

// for the checks: the open scene told in every voice that fits it, all its texts filled; nothing in the world moves
function sceneVoiceTexts(S) {
  const sc = S.scenes && S.scenes.open[0]; if (!sc) return [];
  const def = SCENES[sc.key], out = [];
  (SCENE_VOICES[sc.key] || []).forEach((V, i) => {
    if (V.if && !V.if(S, sc.c, sc)) return;
    const w = { ...sc, v: i + 1 }, ids = new Set(def.opts.flatMap(o => (o.roll ? [o.id + '+', o.id + '-'] : [o.id])));
    for (const k of Object.keys(V.say || {})) if (!ids.has(k)) throw new Error(`${sc.key}, голос ${i + 1}: нет ответа «${k}»`);
    for (const p of ['label', 'then']) for (const k of Object.keys(V[p] || {})) if (!def.opts.some(o => o.id === k)) throw new Error(`${sc.key}, голос ${i + 1}: нет ответа «${k}»`);
    out.push({ v: i + 1, title: sceneText(S, w, sceneSay(w, 'title', def.title)), why: [].concat(sceneText(S, w, sceneSay(w, 'why', def.why)) || []).filter(Boolean),
      opts: def.opts.flatMap(o => [sceneText(S, w, sceneSay(w, 'label', o.label, o.id)), sceneText(S, w, sceneSay(w, 'then', o.then, o.id))]), say: Object.entries(V.say || {}).map(([k, t]) => [k, sceneText(S, w, t)]) });
  });
  return out;
}

/* --- the view: the scenes of the hero for the page and the checks --- */
function heroScenes(S) {
  const Z = S.scenes; if (!S.hero) return null;
  const row = sc => ({ id: sc.id, key: sc.key, t: sc.t, st: sc.st, g: sc.g, ambient: !!(SCENES[sc.key] || {}).ambient, tale: sc.c.tale ? taleTag(S, sc.c.tale) : sc.c.mark && taleTag(S, sc.c.mark) ? { ...taleTag(S, sc.c.mark), echo: 1 } : null, cast: sceneSeen(S, sc).map(([role, id]) => ({ role, id, ...(((SCENES[sc.key] || {}).far || []).includes(role) && { far: 1 }), name: (personOf(S, id) || {}).name || null })).concat(sc.key === 'dusk.eve' ? duskCircle(S).filter(id => id !== sc.cast.W).map(id => ({ role: '', id, name: S._a.get(id).name })) : []), ...(sc.c.bed && { bed: 1 }), // all who have come sit round him (58-dusk)
   
    opt: sc.opt || null, roll: sc.roll || null, voice: sc.v || 0, why: sc.why || '', ask: sc.ask, ev: sc.ev || null });
  const visible = sc => sc.privateTo == null || sc.privateTo === S.hero.id;
  return { open: Z ? Z.open.filter(visible).map(row) : [], done: Z ? Z.done.filter(visible).map(row) : [], gap: SCENE_GAP, follow: Object.keys(SCENES).filter(k => SCENES[k].follow), next: Z ? Math.max(0, Z.last + SCENE_GAP - S.tick) : 0 };
}

/* ---------- the first scene: a word's term is near and the grain is short (Ш1 + Ш2) ---------- */
// The hero promised grain; the term is a few days off and his store is short. The one he promised it to is a living
// person in a real village; the answer goes through the register of words.
sceneAdd({
  key: 'oath.short', who: 'to', near: [],
  when(S, a) {
    for (const o of S.oaths || []) {
      if (o.st !== 'open' || o.by !== a.id || o.k !== 'grain' || o.due == null) continue;
      const left = o.due - S.tick;
      if (left < 1 || left > 5 || a.wealth >= o.what.v || (S.scenes && S.scenes.mem[`oath.short:${o.id}`])) continue;
      return { oath: o.id, v: fmtM(o.what.v), left: `${left} ${pl(left, 'день', 'дня', 'дней')}`, have: fmtM(Math.max(0, a.wealth)), ev: o.ev };
    }
    return null;
  },
  roles: { hero: 'hero', to: (S, c) => oathById(S, c.oath).to },
  place: (S, c, sc) => S._a.get(sc.cast.to).group,
  need(S, c, sc, a) { const o = oathById(S, c.oath); return !o || o.st !== 'open' ? 'слово уже кончилось' : o.by !== a.id ? 'слово уже не ваше' : ''; },
  title: '{to} ждёт обещанного зерна',
  why: (S, c) => [`вы обещали ${c.v} зерна, до срока ${c.left}`, `у вас ${c.have}`, 'не отдадите к сроку — слово будет нарушено'],
  opts: [
    { id: 'a', label: 'Просить {to.acc} подождать месяц', then: 'Согласится, если верит вам. Откажет — запомнит, что вы просили.',
      do: [['mem', 'oath.short:{=oath}', 1]],
      roll: { p: (S, c, sc, a) => 0.3 + 0.8 * ((S._a.get(sc.cast.to).trust || {})[a.id] || 0),
        win: [['oathDue', '=oath', 30], ['trust', 'to', 'hero', -0.02]], winSay: '{to} {to?соглашается|соглашается} подождать с зерном месяц',
        lose: [['trust', 'to', 'hero', -0.05]], loseSay: '{to} {to?отказывает|отказывает} в отсрочке: уговор есть уговор' } },
    { id: 'b', label: 'Отдать всё, что есть: {=have}', then: 'Долг станет меньше, и {to} увидит, что вы держитесь слова.',
      need: (S, c, sc, a) => a.wealth >= 0.5,
      do: [['mem', 'oath.short:{=oath}', 1], ['oathPay', '=oath', 'all'], ['trust', 'to', 'hero', 0.04]],
      say: (S, c) => `{hero} {you?отдаёт|отдаёте} {to.dat} в счёт слова ${fmtM(c.given || 0)} зерна` },
    { id: 'c', label: 'Ничего не говорить', then: 'Срок выйдет сам. Не найдётся зерна — слово будет нарушено.',
      do: [['mem', 'oath.short:{=oath}', 1]], say: '{hero} {you?молчит|молчите} о слове, данном {to.dat}' }
  ],
  def: 'c', days: 3, now: 1
});
