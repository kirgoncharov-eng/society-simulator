/* ---------- Ш6 «Летописец»: ритм сцен, голос хроники, чёрные лебеди (docs/CAMPAIGN_V2.md, «Изюминки» 6 и 9) ---------- */
// The chronicler is the hand that keeps the drama of a hero's life in measure. It writes nothing for a world without a
// hero (мир без героя не меняется), and everything it keeps lives in S.chron, made on the hero's first day.
// 0. The one budget of stops (Фаза А, paceMay below): whoever wants to stop the clock — a question, a scene, a tale, a boat
//    at the shore, the season's work and its council, a chapter's evening, a page of the family — asks here first. Any
//    thirty days hold three stops, any year nine; only trouble (death, illness, war, fire, hunger) comes unasked. What may
//    not stop the clock waits aside. And the other way round: after two and a half months without a stop the next thing
//    that has to do with the hero's own work, house, debts and people is asked aloud (paceStill).
// 1. The rhythm (chronPace, read by scenesDay): the village's own requests (ambient scenes) are held
//    - for CHRON_QUIET days after a heavy turn: a word of the hero broken, a hidden roll lost, a death in his family —
//      after a hard fork a quiet season;
//    - while two scenes came within CHRON_DENSE days — no more than two stops in a short while;
//    - while the last 360 days had CHRON_YEAR scenes already (Ш5, «двор»: now there is always something to ask);
//    - while a black swan waits for the hero's answer;
//    and after CHRON_THIRST days with no scene at all the village asks more readily: a scene that may come (p) comes,
//    and a scene's own pause is halved. Words, feasts and swans are never held: they come from what the hero did.
// 2. The voice (chronSeason): at every turn of the season one dry, a little mocking line about the hero's season — the
//    words given, kept and broken, the scenes, a death, the grain. The chronicler knows more than the hero and does not
//    say all: a grudge someone took against him this season, a debt of gratitude he does not know of, are hinted, never
//    named. A quiet note in the chronicle ('chron') with its causes; the page reads them by heroChronicle.
// 3. Black swans (chronSwanTry): rare large events — a house burned in winter, a whale on the shore, a murrain in the
//    herds, a buried hoard in the roots of a fallen tree — not in the first year of a life and not oftener than once in
//    SWAN_GAP days (three years), and mostly after a long empty stretch. Each is a real change of the world (a house burns, grain or
//    cattle come and go) and a scene for the hero (58-scenes-swans); his answer decides how it ends, and if he never
//    answers, it ends by itself (SWAN_WAIT). Every choice goes through the die of drama: S.rng is untouched.
// S.noChronicler turns all three off (for the checks: the same world as before Ш6).
const CHRON_QUIET = 45;             // days of quiet after a heavy turn
const CHRON_DENSE = 60;             // two scenes within this many days hold the village's requests
const CHRON_YEAR = 5;               // with this many scenes in the last 360 days the village's requests wait: a year is not a queue
const CHRON_TOP = 8;                // and with this many nobody at all asks him, not even a tale at its height: any 360 days hold eight questions at most
const CHRON_THIRST = 150;           // this many days with no scene: the village asks more readily
const CHRON_LINES = 40;             // season lines kept for the page
const SWAN_GAP = 360 * 3;           // a black swan not oftener than once in three years
const SWAN_WAIT = 20;               // a swan's scene that never came: the swan ends by itself
const SEASON_INS = ['Зимой', 'Весной', 'Летом', 'Осенью'];

const chronOn = S => !!(S.hero && !S.noChronicler);

/* --- 0. the one budget of stops --- */
const PACE_DAYS = 30, PACE_MONTH = 3;  // any thirty days: three stops at most
const PACE_YEAR = 9, PACE_ROOM = 6, PACE_ROOM1 = 4;    // any 360 days: nine; the last three places are kept for the turns of great chapters. Trouble is not counted here: a hungry winter must not leave the rest of the year dumb. ROOM1: in the first year of a life, when every season asks too
const PACE_APART = 12;                 // days between a stop and one that could have waited
const PACE_STILL = 75;                 // so long without a stop: what comes now is asked aloud, and what waits aside is brought up
const PACE_LONE = 45;                  // …for one who lives without a village
const PACE_FULL = 115;                 // …for one whose year has had its nine already
const PACE_SOON = 8;                   // …when it has waited aside a week already: he has seen it and let it be
const PACE_WAIT = 10;                  // days at least that a thing put aside by the budget waits there
const PACE_SIDE = 3, PACE_SIDE_YEAR = 14; // and what waits aside is not a heap either: requests that nobody has to make
// trouble asks nobody: it stops the clock whatever the month was
const PACE_GRAVE = new Set(['brink', 'kid', 'war', 'threat', 'fall']);
const PACE_GRAVE_KEY = /^(swan\.(fire|murrain)|woods\.storm|alone\.(first|hunger|winter|wolf)|sail\.raid|elder\.raid|hungry\.(?!go$)|dusk\.|isle\.|voy\.)/;
// the beginning, the crossroads and the end of a great chapter. Everything between them is an evening of it: it waits aside, and
// the same roads and doors stand in «Моё дело»
const PACE_TURN_KEY = /^(elder\.(meet|won|lost|tie|call)|mut\.(sign|meet|won)|crown\.what|call\.come|sail\.(first|drift|guest)|sea\.|swan\.|alone\.|feast\.boast|ties\.wedding)/; // (a feast is once a year, and the cup does not wait till next week; the wedding of his own kin waits even less)
const PACE_STEP_KEY = /^(elder|mut|hungry|hand|call|sail)\./;
// a voyage and a visit over the sea are one evening after another: once begun they go on to their end, and nobody comes home to an
// empty shore because the month has been full (it was full of the voyage itself)
const PACE_SEA_KEY = /^(sail\.|sea\.home$)/;
const PACE_MUST = new Set(['oath', 'exile', 'hered', 'wed', 'will', 'band', 'season', 'pledge', 'feud']); // a turn of his own life
const paceCount = (S, days) => ((S.hero && S.hero.halts) || []).filter(t => S.tick - t < days).length;
const paceYear = S => { const H = S.hero, G = new Set(H.graves || []); return (H.halts || []).filter(t => S.tick - t < 360 && !G.has(t)).length; };
// a great chapter is under way: two of the month's three places are kept for its turns
const paceChapter = S => elderOn(S) || mutOn(S) || hgrOn(S);
const paceLast = S => { const H = S.hero, L = H.halts || []; return L.length ? L[L.length - 1] : H.since || 0; };
const paceKind = (S, key, c) => (PACE_GRAVE_KEY.test(key) ? 'grave' : PACE_TURN_KEY.test(key) || key === 'elder.go' && c && c.first ? 'turn' : 'plain');
// may the clock be stopped today for a thing of this kind: 'grave' | 'turn' | 'plain'
function paceMay(S, kind) {
  if (!chronOn(S) || kind === 'grave' || S.sea && (seaAway(S) || seaGuest(S))) return true; // on a voyage every hour is his own
  const m = paceCount(S, PACE_DAYS), y = paceYear(S);
  const gap = S.tick - paceLast(S); if (gap >= paceLong(S)) return true; // a silence like that comes four times a year at most: no other ceiling is needed
  if (kind === 'turn') return m < PACE_MONTH && y < PACE_YEAR;
  return m < (paceChapter(S) ? 1 : PACE_MONTH - 1) && gap >= PACE_APART && y < (S.tick - (S.hero.since || 0) < 360 ? PACE_ROOM1 : PACE_ROOM);
}
// the house is in mourning: silence is right then
const paceMourns = S => !!(S.chron && S.chron.grief.length && S.tick - S.chron.grief[S.chron.grief.length - 1].t < CHRON_QUIET);
// a long silence: the clock has not stopped for two and a half months, and nothing great is going on
// (by one's own fire or in a camp on the road there are few voices, and what they say is not put aside for so long)
const paceLong = S => { const a = S._a.get(S.hero.id), g = a && a.group && S._g.get(a.group); return paceYear(S) >= PACE_YEAR ? PACE_FULL : g && g.home ? PACE_STILL : PACE_LONE; };
const paceStill = S => chronOn(S) && !!S.hero.decide && !S.hero.dead && !paceMourns(S) && !tableOn(S) && S.tick - paceLast(S) >= paceLong(S);
// …and the longer it lasts, the sooner a thing that has been before may come again (a share of its usual rest)
const paceEase = S => (!paceStill(S) ? 1 : S.tick - paceLast(S) < PACE_STILL + 20 ? 0.5 : 0.12);
// what rests for years stays rare: half a rest is the least (a full granary, a chief's great matter)
const paceRest = (S, cool) => Math.max(cool * paceEase(S), Math.min(cool, cool >= 720 ? cool / 2 : 0));
// The first months of a life speak of the work he has chosen (Фаза А). They used to be the same evenings for a hunter, a
// builder and a ploughman; now until his own work has spoken twice — or four months have passed — what the village asks
// anybody about waits, and the season's own case comes soon and aloud
const PACE_YOUNG = 120, PACE_YOUNG_N = 2;
const WORK_SCENE = {
  roof: /^(near\.(build|hands)|yard\.threshold|woods\.storm)/, hunt: /^(woods\.|tempt\.hoard)/, field: /^(stray\.|ties\.(store|borrow)|ryad\.)/, serve: /^(store\.|ties\.store|vouch\.)/,
  canvass: /^(power\.|crown\.|well\.talk|mut\.sign)/, court: /^(heart\.|yard\.parent|near\.court)/, help: /^(near\.|debt\.|ties\.)/, rule: /^(store\.|court\.|power\.|crown\.)/, learn: /^near\./
};
const paceYoung = S => { const H = S.hero; return chronOn(S) && !H.dead && !!H.task && !!WORK_SCENE[H.task.k] && S.tick - (H.since || 0) < PACE_YOUNG && (H.workN || 0) < PACE_YOUNG_N; };
const paceOwnWork = (S, key) => key.startsWith('craft.') || !!(S.hero.task && WORK_SCENE[S.hero.task.k] && WORK_SCENE[S.hero.task.k].test(key));
// is there room aside for one more request that nobody has to make
const paceSide = S => { if (!chronOn(S)) return true; const L = (S.hero.sides || []).filter(t => S.tick - t < 360); return L.length < PACE_SIDE_YEAR && L.filter(t => S.tick - t < PACE_DAYS).length < PACE_SIDE; };
// the clock stops (halt) or something is put aside (side): counted in one place
function paceNote(S, side, grave) {
  const H = S.hero; if (grave) H.graves = (H.graves || []).filter(t => S.tick - t < 360 && t !== S.tick).concat(S.tick);
  const k = side ? 'sides' : 'halts'; H[k] = (H[k] || []).filter(t => S.tick - t < 360 && (side || t !== S.tick)).concat(S.tick);
  if (!side) H.stopT = S.tick;
}
// an event of the world the page stops for (49-life lifeClaims: the family's weddings and quarrels, his stand against the chief,
// his village's war, a secret he was told): it takes its place in the budget too
const PACE_WARD = /опекун|взять .*детей|к себе осиротевш/;
function paceClaims(S, a, ev) {
  const H = S.hero, ids = [...(ev.who || []), ...(ev.author ? [ev.author] : []), ...(ev.against || [])], me = ids.includes(a.id), L = H.last1;
  if (ev.type === 'case' && ev.court && /(^|\. )Вы решаете /.test(ev.text || '')) return false;
  if (ev.type === 'marriage' && me) return false; // he has said yes himself: the wedding is what came of it
  const N = H.nine; if (N && (ev.type === 'case' || ev.type === 'exile') && ev.t >= N.t0 && ev.t <= N.at) return false;
  if (ev.type === 'marriage' || ev.type === 'case') return ids.some(id => { const m = S._a.get(id); return m && (m === a || m.id === a.spouse || m.mother === a.id || m.father === a.id); });
  const W = H.winter; if (W && W.camp && ev.t >= W.t0 && ev.t <= W.t0 + 90 && (ev.type === 'coup' || ev.type === 'exile')) return false;
  if (ev.type === 'coup') return (ev.who || [])[0] === a.id;
  if (ev.type === 'exile') return me;
  if (ev.type === 'ransom' && L && /^(war|threat)$/.test(L.k) && !L.late && ev.t - L.t < 3) return false;
  if (ev.type === 'battle' || ev.type === 'ransom') return me || !!a.group && (ev.gs || []).slice(0, 2).includes(a.group) && !ev.causes;
  return ev.type === 'rite' && me && PACE_WARD.test(ev.text || '');
}
// …and if there is no place left, it comes as a letter (the page asks H.soft before it stops, 49-choice): a wedding of a grown
// daughter in a month that has had its three is good news to read, not a fourth halt. Death and war stop the clock always
function paceTell(S, id, grave) {
  if (grave || paceMay(S, 'turn')) { paceNote(S, 0, grave); return true; }
  const H = S.hero; H.soft = [...(H.soft || []), id].slice(-24); return false;
}
/* --- what came of an answer: a word in passing, or a turn of life --- */
// An answer has its price and its thanks, and they are told while the days go on (the page: 49-came). The clock stands still
// for the outcome only where life has turned: somebody has died, somebody is driven out or has gone, the village has another
// chief, a great chapter begins or ends, or a gamble has cost him a good part of what he had. Told in one word (H.last1.turn).
const TURN_KEY = /^(elder\.(won|lost|tie)|mut\.(meet|won)|hungry\.(rain|open|spring)|dusk\.(bed|eve)|sea\.home)$/, TURN_ASK = new Set(['brink', 'war', 'threat', 'exile', 'fall', 'hered']);
const TURN_LOSS = 6, TURN_SHARE = 0.35; // a heavy loss: so many measures and such a share of his grain
function turnLook(S, a, x) {
  const sc = x.k === 'scene' && S.scenes && S.scenes.open.find(q => q.id === x.scene), g = a.group && S._g.get(a.group);
  return { key: sc ? sc.key : '', sc, w: a.wealth, g: a.group, L: g ? g.leader : 0, ids: [...new Set([a.spouse, x.who, x.w2, x.f, x.m, ...(sc ? Object.values(sc.cast) : []), ...S.agents.filter(m => m.mother === a.id || m.father === a.id).map(m => m.id)])].filter(id => id != null && S._a.has(id)), free: !a.captive };
}
function turnWord(S, a, x, T) {
  if (!S._a.has(a.id) || S.hero.dead || T.ids.some(id => !S._a.has(id))) return 'death';
  const g = a.group && S._g.get(a.group);
  if (T.g !== a.group || T.free && a.captive) return 'exile';
  if (g && T.L && g.leader !== T.L) return 'power';
  if (TURN_ASK.has(x.k)) return x.k === 'exile' ? 'exile' : x.k === 'brink' ? 'death' : 'power';
  if (TURN_KEY.test(T.key)) return 'chapter';
  const lost = T.w - a.wealth; if (T.sc && T.sc.roll && !T.sc.roll.win && lost >= TURN_LOSS && lost >= T.w * TURN_SHARE) return 'loss';
  return '';
}
// how near a waiting question is to what the hero lives by now: his work, what is being built, his debts, his own people
function paceNear(S, a, x) {
  if (x.k === 'hands' || x.k === 'boss') return 4;                                   // his building
  if (x.k === 'case') return 4;                                                      // the work of his season
  if (x.k === 'ryadIn' || x.k === 'pledge') return 3;                                // grain and debts
  const sc = x.k === 'scene' && S.scenes && S.scenes.open.find(q => q.ask === x.id), who = sc ? Object.values(sc.cast) : [x.who];
  const own = who.map(id => S._a.get(id)).filter(Boolean).reduce((n, m) => Math.max(n, m.id === a.spouse || kin(m, a) ? 3 : bondOf(a, m) || bondOf(m, a) ? 2 : 0), 0);
  return own + (sc && (sc.work || sc.key.startsWith('craft.')) ? 2 : 0) + (sc && (SCENES[sc.key] || {}).tale ? 1 : 0);
}
// the silence has lasted: the nearest of what waits aside is brought up, and the clock stops for it
function paceRaise(S, a) {
  if (!paceStill(S) || !paceMay(S, 'plain')) return false;
  const L = (S.hero.asks || []).filter(x => x.side && S.tick - x.t >= PACE_SOON && x.until - S.tick >= 1).map(x => [x, paceNear(S, a, x)]).sort((p, q) => q[1] - p[1] || p[0].until - q[0].until || p[0].id - q[0].id);
  if (!L.length) return false;
  const x = L[0][0]; delete x.side; delete x.council; x.raised = [S.tick, S.hero.stopT ?? null, S.hero.stopW ?? null]; x.until = Math.max(x.until, S.tick + 4); S.hero.stopW = S.tick; paceNote(S); return true;
}
// …and if his answer to it was on its way already (given in the evening, it comes into force after this very day), nothing
// has been stopped: the place in the budget is given back, or the silence would begin anew over a card he never saw
function paceUnraise(S, x) {
  if (!x.raised || x.raised[0] !== S.tick) return; const H = S.hero; H.halts = (H.halts || []).filter(t => t !== S.tick);
  for (const [k, v] of [['stopT', x.raised[1]], ['stopW', x.raised[2]]]) if (v === null) delete H[k]; else H[k] = v;
}
// for the page and the checks: how the year stands
function heroPace(S) {
  if (!S.hero) return null; const on = chronOn(S);
  return { on, soft: (S.hero.soft || []).slice(), month: paceCount(S, PACE_DAYS), year: paceYear(S), quiet: S.tick - paceLast(S), room: on ? paceMay(S, 'turn') : true, still: on && paceStill(S), top: [PACE_MONTH, PACE_YEAR, PACE_STILL] };
}
function chronState(S, a) {
  return S.chron || (S.chron = { sk: seasonKey(S), lines: [], swans: [], heavy: -1e9, last: -1e9, swan: null, grief: [], snap: chronSnap(S, a) });
}
const chronSnap = (S, a) => ({ t: S.tick, rep: a.rep || 0, w: a.wealth || 0 });

/* --- 1. the rhythm --- */
// { hold: '' | 'quiet' | 'dense' | 'full' | 'swan', thirst } for the scenes of this day
function chronPace(S, a) {
  if (!chronOn(S) || !a || !S.chron) return { hold: '', thirst: false };
  const C = S.chron, Z = S.scenes, t = S.tick;
  if (C.swan) return { hold: 'swan', thirst: false };
  if (t - C.heavy < CHRON_QUIET) return { hold: 'quiet', thirst: false };
  if (paceStill(S)) return { hold: '', thirst: true }; // a silence that has lasted too long is broken by whoever has something to say
  if (Z && Z.done.filter(sc => t - sc.t < CHRON_DENSE).length + Z.open.length >= 2) return { hold: 'dense', thirst: false };
  // a tale around the hero needs room for its steps (Ш8): the village asks less while it goes
  if (Z && Z.done.filter(sc => t - sc.t < 360 && !sc.work).length + Z.open.length >= CHRON_YEAR - taleRoom(S)) return { hold: 'full', thirst: false };
  const last = Z && Z.last > -1e8 ? Z.last : S.hero.since || 0;
  return { hold: '', thirst: t - last >= CHRON_THIRST };
}
// a heavy turn: the quiet begins
function chronHeavy(S, why) { if (S.chron && !S.noChronicler) { S.chron.heavy = S.tick; S.chron.heavyWhy = why; } }
// a death in the hero's family (60-step removeAgent)
function chronGrief(S, a) {
  if (!chronOn(S) || !S.chron) return;
  const H = S._a.get(S.hero.id); if (!H || H === a || !kin(H, a)) return;
  S.chron.grief.push({ id: a.id, name: a.name, acc: nameCase(a, 'accusative'), gen: nameCase(a, 'genitive'), t: S.tick });
  if (S.chron.grief.length > 12) S.chron.grief.shift();
  chronHeavy(S, `умер${a.sex === 'f' ? 'ла' : ''} ${a.name}`);
}

/* --- every day of the hero (from scenesDay, before the scenes) --- */
function chronDay(S, a) {
  if (!chronOn(S)) return;
  const C = chronState(S, a);
  // a word of the hero broken since yesterday (by a scene, by the register at its term, by a lapse)
  for (const o of S.oaths || []) if (o.by === a.id && o.st === 'broken' && o.end >= S.tick - 1 && o.end > C.heavy) chronHeavy(S, 'нарушено слово');
  const lb = a.bio && a.bio[a.bio.length - 1];
  if (lb && CHRON_GRIEF[lb[1]] && lb[0] >= S.tick - 1 && lb[0] > C.heavy) chronHeavy(S, lb[2]);
  const sk = seasonKey(S);
  if (sk !== C.sk) { chronSeason(S, a, C); C.sk = sk; C.snap = chronSnap(S, a); chronSwanTry(S, a, C); }
  if (C.swan && S.tick - C.swan.t > SWAN_WAIT && !(S.scenes && S.scenes.open.some(sc => sc.key === `swan.${C.swan.k}`))) swanEnd(S, null, SWAN[C.swan.k].def);
}

/* --- 2. the voice --- */
// the season just ended, as the chronicler sees it
function chronSeasonData(S, a, C) {
  const t0 = C.snap.t, Z = S.scenes, mine = o => o.by === a.id;
  const scenes = Z ? Z.done.filter(sc => sc.t >= t0 && sc.st === 'done' && !sc.key.startsWith('swan.')) : [];
  const oaths = S.oaths || [];
  const given = oaths.filter(o => mine(o) && o.t >= t0), kept = oaths.filter(o => mine(o) && o.st === 'kept' && o.end >= t0),
    broken = oaths.filter(o => mine(o) && o.st === 'broken' && o.end >= t0), wronged = oaths.filter(o => o.to === a.id && o.st === 'broken' && o.end >= t0);
  const bioNow = (a.bio || []).filter(b => b[0] >= t0);
  const grief = C.grief.filter(x => x.t >= t0).map(x => ({ what: `хоронил${a.sex === 'f' ? 'а' : ''} ${x.acc}`, gone: x.gen }))
    .concat(bioNow.filter(b => CHRON_GRIEF[b[1]]).map(b => ({ what: `хоронил${a.sex === 'f' ? 'а' : ''} ${b[1] === 'childDied' ? (/дочь/.test(b[2]) ? 'дочь' : 'сына') : /жена/.test(b[2]) ? 'жену' : 'мужа'}`, gone: '' })));
  const life = bioNow.filter(b => CHRON_LIFE.includes(b[1]));
  const swans = C.swans.filter(x => x.t >= t0 && x.end != null);
  // the village's own news the hero only watched
  const g = a.group && S._g.get(a.group);
  let town = null, tw = 0;
  if (g) for (const e of S.events) if (e.t >= t0 && !e.quiet && (e.gs || []).includes(g.id) && !(e.who || []).includes(a.id) && (CHRON_TOWN[e.type] || 0) >= tw) { town = e; tw = CHRON_TOWN[e.type] || 0; }
  // what the hero does not know: a grudge or a debt of gratitude taken this season by someone he has no bond to
  // (a bond of some strength, each person hinted once, and not more than once a year: the chronicler does not gossip)
  let foe = null, owe = null;
  const hinted = C.hinted || (C.hinted = {});
  if (S.tick - (C.hintT ?? -1e9) >= 360) for (const m of S.agents) {
    const b = m !== a && m.bonds && m.bonds[a.id]; if (!b || b[1] < t0 || (b[2] || 0) < 0.4 || hinted[m.id] || (a.bonds && a.bonds[m.id])) continue;
    if (BOND_W[b[0]] < 0) foe = foe || m.id; else if (b[0] === 'debt' || b[0] === 'friend') owe = owe || m.id;
  }
  return { scenes, given, kept, broken, wronged, grief, life, swans, town: tw >= 2 ? town : null, foe, owe, dw: (a.wealth || 0) - C.snap.w, drep: (a.rep || 0) - C.snap.rep };
}
const CHRON_GRIEF = { childDied: 1, spouseDied: 1 };     // deaths in the family that are not agents' deaths (children) or come as the spouse's line
const CHRON_LIFE = ['child', 'house', 'marry', 'wed', 'retainer', 'master', 'craft', 'chief', 'leader', 'move'];
const CHRON_TOWN = { war: 5, battle: 5, raid: 5, coup: 5, succession: 5, plague: 5, drought: 5, regime: 4, fire: 4, crime: 4, case: 3, law: 3, alliance: 3, marriage: 3, culture: 3, myth: 3,
  merge: 3, settle: 3, tech: 2, trade: 2, rite: 2, route: 2, well: 2, market: 2, milestone: 2, money: 2, land: 2, herd: 1, forest: 1 };
const CHRON_SAY = {
  swan: [(n, s, d) => `${s} случилось то, что бывает раз в несколько лет: ${d.swans[0].say}. Что сделал${n.a} ${n.name}, хроника помнит.`,
    (n, s, d) => `${s} — ${d.swans[0].say}. Такое пишут крупно; что ответил${n.a} ${n.name}, впишем мелко рядом.`],
  grief: [(n, s, d) => `${s} ${n.name} ${d.grief[0].what}. Летописец на этот раз промолчит.`,
    (n, s, d) => d.grief[0].gone ? `${s} не стало ${d.grief[0].gone}. О прочем в этом сезоне — потом.` : `${s} ${n.name} ${d.grief[0].what}. О прочем в этом сезоне — потом.`],
  broken: [(n, s, d) => `${s} ${n.name} нарушил${n.a} слово. Оправдания у ${n.gen2} были; летописец оправданий не записывает.`,
    (n, s, d) => `Слово ${n.gen} ${s.toLowerCase()} не выдержало. Деревня запомнит это дольше, чем ${n.name} думает.`,
    (n, s, d) => `${s} ${n.name} узнал${n.a}, что слово весит больше зерна. Узнал${n.a} поздно.`],
  wronged: [(n, s, d) => `${s} слово, данное ${n.dat}, нарушили. Обиженным быть удобно, только зерна от этого не прибавится.`,
    (n, s, d) => `${s} ${n.dat} не сдержали слова. ${n.He} запомнит; летописец тоже.`],
  kept: [(n, s, d) => `${s} ${n.name} сдержал${n.a} ${d.kept.length > 1 ? `${d.kept.length} ${pl(d.kept.length, 'слово', 'слова', 'слов')}` : 'слово'}. В деревне это заметили, хотя вслух никто не сказал.`,
    (n, s, d) => `Слово ${n.gen} ${s.toLowerCase()} оказалось крепче, чем думали соседи. Соседи, впрочем, думали не очень много.`],
  given: [(n, s, d) => `${s} ${n.name} дал${n.a} ${d.given.length > 1 ? `${d.given.length} ${pl(d.given.length, 'слово', 'слова', 'слов')}` : 'слово'}. Слова дёшевы, пока не пришёл срок.`,
    (n, s, d) => `${s} ${n.name} снова обещал${n.a}. Летописец записал: у летописца хорошая память.`],
  life: [(n, s, d) => d.kid ? `${s} у ${n.gen} ${d.kid === 'сын' ? 'родился сын' : 'родилась дочь'}. Летописец записывает: ещё один человек, кому однажды отвечать за слова ${n.gen}.` : `${s} в жизни ${n.gen} перемена: ${d.lifeText}. Летописец отмечает и это.`,
    (n, s, d) => d.kid ? `${s} в доме ${n.gen} одним ртом больше: ${d.kid === 'сын' ? 'сын' : 'дочь'}. Летописец считает детей; ${n.name} пусть считает зерно.` : `${s} — ${d.lifeText}. Для ${n.gen} это событие; для хроники — строчка.`],
  town: [(n, s, d) => `${s} ${n.name} смотрел${n.a} со стороны. ${d.town.text}. Хроника пишет и про тех, кто смотрел.`,
    (n, s, d) => `${s} главное в деревне случилось без ${n.gen}. ${d.town.text}.`,
    (n, s, d) => `${s} в деревне говорили не ${n.ob} ${n.pre}. ${d.town.text}.`],
  busy: [(n, s, d) => `${s} к ${n.dat} приходили ${d.scenes.length} ${pl(d.scenes.length, 'раз', 'раза', 'раз')}. Похоже, в деревне решили, что ${n.he} знает, как надо.`,
    (n, s, d) => `Хлопотный сезон: ${d.scenes.length} ${pl(d.scenes.length, 'разговор', 'разговора', 'разговоров')}, и в каждом от ${n.gen} чего-то хотели.`],
  one: [(n, s, d) => `${s} у ${n.gen} был один разговор, о котором стоит помнить. ${d.one}.`,
    (n, s, d) => `${s} записать почти нечего, кроме одного. ${d.one}.`],
  rich: [(n, s, d) => `${s} в закромах ${n.gen} прибавилось. Соседи считают чужое зерно точнее своего.`,
    (n, s, d) => `${s} ${n.name} богател${n.a} тихо, как и положено богатеть.`],
  poor: [(n, s, d) => `${s} закрома ${n.gen} похудели. ${n.Self} ${n.name} этого пока не признаёт.`,
    (n, s, d) => `${s} зерно уходило от ${n.gen} быстрее, чем приходило. Бывает.`],
  empty: [(n, s, d) => `${s} ${n.name} ничего не обещал${n.a} и ничего не нарушил${n.a}. Летописцу записать нечего — запишем это.`,
    (n, s, d) => `${s} с ${n.ins} не случилось ничего, о чём стоило бы рассказывать внукам. Внуки, впрочем, и не спросят.`,
    (n, s, d) => `Тихий сезон. ${n.name} не дал${n.a} летописцу ни строчки, и летописец за это не в обиде.`,
    (n, s, d) => `${s} ${n.name} жил${n.a} как все: работал${n.a}, ел${n.a}, спал${n.a}. Хроника терпеливо ждёт.`]
};
const CHRON_HINT = {
  foe: n => `А кое-кто в деревне затаил на ${n.acc} обиду. ${n.He} об этом пока не знает.`,
  owe: n => `Кое-кто считает себя должником ${n.gen}. ${n.He} об этом не подозревает.`
};
function chronSeason(S, a, C) {
  const d = chronSeasonData(S, a, C), f = a.sex === 'f';
  const n = { name: a.name, a: f ? 'а' : '', gen: nameCase(a, 'genitive'), dat: nameCase(a, 'dative'), acc: nameCase(a, 'accusative'), ins: nameCase(a, 'instrumental'), pre: nameCase(a, 'prepositional'), ob: /^[АИОУЭаиоуэ]/.test(nameCase(a, 'prepositional')) ? 'об' : 'о',
    he: f ? 'она' : 'он', He: f ? 'Она' : 'Он', gen2: f ? 'неё' : 'него', Self: f ? 'Сама' : 'Сам' };
  const one = d.scenes.length === 1 && d.scenes[0].ev && eventById(S, d.scenes[0].ev);
  if (one) d.one = one.text.replace(/[.!]+$/, '');
  if (d.town) d.town = { text: d.town.text.replace(/[.!]+$/, '') };
  if (d.life.length) { const b = d.life[d.life.length - 1]; d.kid = b[1] === 'child' ? (/сын/.test(b[2]) ? 'сын' : 'дочь') : ''; d.lifeText = b[2][0].toLowerCase() + b[2].slice(1); }
  const kind = d.swans.length ? 'swan' : d.grief.length ? 'grief' : d.broken.length ? 'broken' : d.wronged.length ? 'wronged' : d.kept.length ? 'kept'
    : d.given.length ? 'given' : d.life.length ? 'life' : d.scenes.length >= 2 ? 'busy' : one ? 'one' : d.dw >= 4 ? 'rich' : d.dw <= -4 ? 'poor' : d.town ? 'town' : 'empty';
  const s = SEASON_INS[seasonOf(Math.max(0, S.tick - 1), S.climate)];
  // not the same words twice running: the last wording of this kind is left out
  const say = CHRON_SAY[kind], prev = (C.said || (C.said = {}))[kind], idx = say.map((f, i) => i).filter(i => say.length < 2 || i !== prev);
  const pick = dramaPick(S, `chron:${C.sk}:${kind}`, idx); C.said[kind] = pick;
  const text = say[pick](n, s, d);
  const hk = kind !== 'grief' && (d.foe ? 'foe' : d.owe ? 'owe' : null), hint = hk ? CHRON_HINT[hk](n) : '';
  if (hk) { C.hinted[d[hk]] = S.tick; C.hintT = S.tick; }
  const causes = [...d.broken, ...d.kept, ...d.wronged].map(o => o.endEv || o.ev).concat(d.scenes.map(sc => sc.ev), d.swans.map(w => w.ev)).filter(Boolean).slice(0, 6);
  const g = a.group && S._g.get(a.group), P = g && g.home ? g.home : a;
  const why = [d.given.length && `слов дано: ${d.given.length}`, d.kept.length && `сдержано: ${d.kept.length}`, d.broken.length && `нарушено: ${d.broken.length}`,
    d.scenes.length && `разговоров: ${d.scenes.length}`, Math.abs(d.dw) >= 1 && `зерна ${d.dw > 0 ? '+' : '−'}${fmtM(Math.abs(d.dw))}`].filter(Boolean).join('; ');
  const ev = note(S, 'chron', hint ? `${text} ${hint}` : text, P.x, P.y, g ? g.hue : 0, { who: [a.id], gs: g ? [g.id] : [], why: why || 'тихий сезон', causes });
  C.lines.unshift({ t: S.tick, sk: C.sk, season: seasonOf(Math.max(0, S.tick - 1), S.climate), kind, text, hint, ev: ev.id, hero: a.id });
  if (C.lines.length > CHRON_LINES) C.lines.length = CHRON_LINES;
  const St = S.stats.chron || (S.stats.chron = {}); St[kind] = (St[kind] || 0) + 1; if (hk) St.hint = (St.hint || 0) + 1;
}

/* --- 3. black swans --- */
// SWAN[k] = { can(S, a, g, C) -> context | null, start(S, a, g, w) the world changes, end: {mode: (S, w, sc) => text}, def }
const SWAN = {};
function chronSwanTry(S, a, C) {
  const H = S.hero, g = a.group && S._g.get(a.group);
  if (!g || g.dead || !g.home || C.swan || S.tick - (H.since || 0) < 360 || S.tick - C.last < SWAN_GAP || taleRoom(S)) return; // not across a tale (Ш8)
  const Z = S.scenes, quiet = S.tick - (Z && Z.last > -1e8 ? Z.last : H.since || 0);
  if (quiet < 90 || taleYear(S) >= CHRON_TOP) return;
  // a long empty stretch calls a swan: half a year of silence — one season in six; and with the tales of Ш8 the silences are
  // fewer, so a life that has not seen one for long is readier for it (six years — three silent seasons in five; it was one in four
  // after ten years, and a player met a great event once in twelve to fifteen years: most never saw one)
  const due = quiet < 120 ? 0 : Math.min(0.6, Math.max(0, S.tick - Math.max(C.last, H.since || 0) - SWAN_GAP) / 1080 * 0.6);
  const p = 0.03 + Math.min(0.5, Math.max(0, quiet - 120) / 360 * 0.5) + due;
  if (dramaRoll(S, `swan:${C.sk}`) >= p) return;
  const can = Object.keys(SWAN).filter(k => k !== C.lastK).map(k => [k, SWAN[k].can(S, a, g, C)]).filter(x => x[1]);
  const pick = dramaPick(S, `swan:k:${C.sk}`, can); if (!pick) return;
  pick[1].quiet = quiet;
  swanBegin(S, a, g, C, pick[0], pick[1]);
}
function swanBegin(S, a, g, C, k, w) {
  Object.assign(w, { k, t: S.tick, g: g.id });
  C.swan = w; C.last = S.tick; C.lastK = k;
  SWAN[k].start(S, a, g, w);
  C.swans.unshift({ k, t: S.tick, g: g.id, ev: w.ev || null, say: w.say, end: null, mode: null, quiet: w.quiet ?? null });
  if (C.swans.length > 12) C.swans.length = 12;
  const St = S.stats.chron || (S.stats.chron = {}); St.swans = (St.swans || 0) + 1; St[`swan.${k}`] = (St[`swan.${k}`] || 0) + 1;
}
// for the checks: a swan of this kind now, if the world allows it (tools/chron-check)
function swanStage(S, k) {
  const a = S.hero && S._a.get(S.hero.id); if (!a || !SWAN[k] || S.noChronicler) return null;
  const C = chronState(S, a), g = a.group && S._g.get(a.group); if (!g || g.dead || !g.home || C.swan) return null;
  const w = SWAN[k].can(S, a, g, C); if (!w) return null;
  swanBegin(S, a, g, C, k, w); return C.swan;
}
// the swan ends: by the hero's answer (the scene's door ['swan', mode]) or by itself
function swanEnd(S, sc, mode) {
  const C = S.chron, w = C && C.swan; if (!w) return;
  C.swan = null;
  const g = S._g.get(w.g), r = g && !g.dead ? SWAN[w.k].end[mode](S, w, g, sc) : null;
  const rec = C.swans.find(x => x.t === w.t && x.k === w.k);
  if (rec) { rec.end = S.tick; rec.mode = mode; if (r && r.ev) rec.ev = rec.ev || r.ev; if (r && r.say) rec.say = r.say; }
}
const swanNear = (S, g, a) => g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.age >= 18 && !unfree(m));
const swanFam = (S, a) => new Set([a.id, a.spouse, a.mother, a.father, ...S.agents.filter(m => m.mother === a.id || m.father === a.id).map(m => m.id)].filter(Boolean));

// a house burns in winter — in a hungry winter it is worse
SWAN.fire = {
  def: 'none',
  can(S, a, g) {
    if (seasonOf(S.tick, S.climate) !== 0) return null;
    const fam = swanFam(S, a);
    const hs = livingHouses(g).filter(h => h.owner && !fam.has(h.owner) && S._a.has(h.owner) && S._a.get(h.owner).group === g.id).map(h => h.owner).sort((x, y) => x - y);
    const ow = dramaPick(S, `swan:fire:${S.tick}`, hs); if (ow == null) return null;
    return { ow, hungry: g.famY >= Math.floor(S.tick / 360) - 1 || g.treasury < g.members.length * 2 ? 1 : 0 };
  },
  start(S, a, g, w) {
    const ow = S._a.get(w.ow), h = livingHouses(g).find(x => x.owner === ow.id);
    if (h) { h.ruined = true; h.ruinT = S.tick; h.ruin = 'burnt'; S._walkingBuildings = null; }
    const lost = Math.round(Math.max(0, ow.wealth) * 0.4 * 10) / 10; ow.wealth -= lost; w.lost = lost;
    w.say = `зимней ночью сгорел дом ${nameCase(ow, 'genitive')}${w.hungry ? ', и это в голодную зиму' : ''}`;
    w.ev = log(S, 'fire', `Зимней ночью в «${g.name}» сгорает дом ${nameCase(ow, 'genitive')}${lost >= 0.5 ? `, с ним ${fmtM(lost)} зерна` : ''}`, h ? h.x : ow.x, h ? h.y : ow.y, g.hue,
      { why: sent(['искра из очага на сухую солому', w.hungry ? 'зима голодная' : '']), who: [ow.id], gs: [g.id] }).id;
    bio(S, ow, 'fire', 'Дом сгорает зимней ночью');
  },
  end: {
    help: (S, w, g) => ({ say: `сгорел дом ${nameCase(S._a.get(w.ow) || personOf(S, w.ow), 'genitive')}, и ${S._a.get(S.hero.id).name} не оставил${S._a.get(S.hero.id).sex === 'f' ? 'а' : ''} погорельцев` }),
    rebuild(S, w, g) {
      const ow = S._a.get(w.ow), v = Math.min(3, Math.max(0, g.treasury) * 0.2); if (ow) { g.treasury -= v; ow.wealth += v; }
      return { say: `сгорел дом ${ow ? nameCase(ow, 'genitive') : 'соседа'}, и деревня собралась на помочь` };
    },
    alone: (S, w) => ({ say: `сгорел дом ${nameCase(S._a.get(w.ow) || personOf(S, w.ow), 'genitive')}; на помочь звали, да никто не пришёл` }),
    none: (S, w) => ({ say: `сгорел дом ${nameCase(S._a.get(w.ow) || personOf(S, w.ow), 'genitive')}; погорельцы зимовали как могли` })
  }
};
// a whale thrown on the shore by a storm: food for a whole village, and the hero is the first on the beach
SWAN.whale = {
  def: 'other',
  can(S, a, g) {
    if (!(g.shoreAt || g.landing)) return null;
    const ms = swanNear(S, g, a).map(m => m.id).sort((x, y) => x - y), nb = dramaPick(S, `swan:whale:${S.tick}`, ms);
    return nb == null ? null : { nb, v: Math.round(Math.min(16, 8 + g.members.length * 0.3)) };
  },
  start(S, a, g, w) { w.say = 'штормом на отмель выбросило кита'; },
  end: {
    shared: (S, w, g) => ({ say: 'штормом на отмель выбросило кита, и его поделили на всю деревню', ev: log(S, 'aid', `Кита на отмели у «${g.name}» делят на всю деревню`, g.home.x, g.home.y, g.hue, { who: [S.hero.id], gs: [g.id], why: 'кто первым нашёл, позвал всех' }).id }),
    took: (S, w, g) => ({ say: 'штормом на отмель выбросило кита; лучшие куски ушли не в общий котёл' }),
    caught: (S, w, g) => ({ say: 'штормом на отмель выбросило кита, и кое-кого поймали за дележом до дележа', ev: log(S, 'crime', `${S._a.get(S.hero.id).name} режет кита на отмели себе до того, как позвали деревню`, g.home.x, g.home.y, g.hue, { who: [S.hero.id], gs: [g.id], why: 'видели' }).id }),
    other(S, w, g) {
      const nb = S._a.get(w.nb), v = w.v * 0.3; if (nb) nb.wealth += v; g.treasury += w.v * 0.4;
      return { say: `штормом на отмель выбросило кита; ${nb && nb.sex === 'f' ? 'нашла' : 'нашёл'} его ${nb ? nb.name : 'сосед'}` };
    }
  }
};
// a murrain in the herds: one yard's cattle fall first; how far it goes depends on what is done now
SWAN.murrain = {
  def: 'hide',
  can(S, a, g) {
    const ms = swanNear(S, g, a), tot = ms.reduce((s, m) => s + herdOf(m), 0) + herdOf(a);
    const ows = ms.filter(m => herdOf(m) >= 1.5).map(m => m.id).sort((x, y) => x - y);
    if (tot < 4 || !ows.length) return null;
    return { ow: dramaPick(S, `swan:murrain:${S.tick}`, ows), herds: Math.round(tot) };
  },
  start(S, a, g, w) {
    const ow = S._a.get(w.ow);
    w.say = 'в стадах начался падёж';
    w.ev = note(S, 'swan', `У ${nameCase(ow, 'genitive')} в «${g.name}» падает скот`, ow.x, ow.y, g.hue, { who: [ow.id], gs: [g.id], why: 'коровы не встают, у одной пена изо рта' }).id;
  },
  end: {
    cull: (S, w, g) => swanMurrain(S, w, g, 1, 0.08, 0.08, 'больных забили и сожгли — мор дальше не пошёл'),
    cured: (S, w, g) => swanMurrain(S, w, g, 0.3, 0.12, 0.12, 'скот выходили, мор едва тронул деревню'),
    spread: (S, w, g) => swanMurrain(S, w, g, 0.7, 0.45, 0.45, 'лечили, да не вылечили — мор пошёл по деревне'),
    hide: (S, w, g) => swanMurrain(S, w, g, 0.7, 0.45, 0.2, 'мор пошёл по деревне; свой скот кое-кто успел отогнать')
  }
};
const swanHeads = n => { const k = Math.max(1, Math.round(n)); return `${one(k) ? 'пала' : 'пало'} ${k} ${pl(k, 'голова', 'головы', 'голов')}`; };
function swanMurrain(S, w, g, fOw, fAll, fHero, how) {
  const H = S._a.get(S.hero.id); let lost = 0;
  for (const id of g.members) {
    const m = S._a.get(id); if (!m || !herdOf(m)) continue;
    const f = m.id === w.ow ? fOw : m === H ? fHero : fAll, n = herdOf(m) * f;
    m.herd -= n; lost += n; g.goats = Math.max(0, (g.goats || 0) - n);
    if (n >= 1) bio(S, m, 'herdLoss', `Мор в стаде: ${swanHeads(n)}`);
  }
  const ev = log(S, 'swan', `Падёж скота в «${g.name}»: ${swanHeads(lost)}`, g.home.x, g.home.y, g.hue, { who: [w.ow, S.hero.id], gs: [g.id], why: how, causes: [w.ev].filter(Boolean) }).id;
  return { say: `в стадах начался падёж: ${how}`, ev };
}
// a buried hoard in the roots of a tree the storm threw down: old copper and silver, nobody's — or the village's
SWAN.hoard = {
  def: 'bury',
  can(S, a, g) {
    const poor = swanNear(S, g, a).filter(m => !swanFam(S, a).has(m.id)).sort((x, y) => x.wealth - y.wealth || x.id - y.id)[0];
    const head = g.leader && g.leader !== a.id && S._a.has(g.leader) ? g.leader : null;
    return poor ? { poor: poor.id, head, v: 6 + Math.round(dramaRoll(S, `swan:hoard:${S.tick}`) * 5) } : null;
  },
  start(S, a, g, w) { w.say = 'в корнях поваленного бурей дерева нашёлся старый клад'; },
  end: {
    village: (S, w, g) => ({ say: 'в корнях поваленного бурей дерева нашёлся клад, и он ушёл в общий амбар' }),
    kept: (S, w, g) => ({ say: 'в корнях поваленного бурей дерева нашёлся клад; где он теперь, знает один человек' }),
    caught: (S, w, g) => ({ say: 'в корнях поваленного бурей дерева нашёлся клад, и утаить его не вышло', ev: log(S, 'crime', `${S._a.get(S.hero.id).name} пытается утаить клад, найденный в корнях упавшего дерева`, g.home.x, g.home.y, g.hue, { who: [S.hero.id], gs: [g.id], why: 'видели, как копал' }).id }),
    poor: (S, w, g) => ({ say: `в корнях поваленного бурей дерева нашёлся клад, и он достался ${nameCase(S._a.get(w.poor) || personOf(S, w.poor), 'dative')}` }),
    bury: () => ({ say: 'в корнях поваленного бурей дерева нашёлся клад — и снова ушёл в землю' })
  }
};

/* --- the view for the page: the chronicler's lines, the swans, the rhythm now --- */
function heroChronicle(S) {
  if (!S.hero) return null;
  const C = S.chron, a = S._a.get(S.hero.id), pace = a ? chronPace(S, a) : { hold: '', thirst: false };
  if (!C) return { on: !S.noChronicler, lines: [], swans: [], pace, swan: null };
  return { on: !S.noChronicler, lines: C.lines.map(l => ({ ...l })), swans: C.swans.map(x => ({ ...x })), pace,
    quietUntil: C.heavy + CHRON_QUIET > S.tick ? C.heavy + CHRON_QUIET : null, quietWhy: C.heavy + CHRON_QUIET > S.tick ? C.heavyWhy || '' : '',
    swan: C.swan ? { k: C.swan.k, t: C.swan.t, say: C.swan.say } : null, nextSwan: Math.max(0, C.last + SWAN_GAP - S.tick) };
}
