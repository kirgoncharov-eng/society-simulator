/* ---------- «Успеть»: the last year of a life, and what is said of it at the fire ---------- */
// Found by living whole lives through with a bot (docs/playtest/review-9.md): from fifty-eight to seventy a hero had two
// stops a year, the same feast and other people's quarrels, and then the page said «умер». Forty years of choices came
// to nothing. Now the last year is a chapter of its own, and it is made of the life that was lived, not of new tales:
// - the world has always known how long a man will live (a.life). A year or less before that day the hero feels it
//   (dusk.sign) and says it at home, to all, or to nobody;
// - what he has not finished is read from his own life (duskThings): one he never made peace with and why, a word he did
//   not keep, one he accused wrongly in the nine days, a friend who left, a grown child, the village he leads, one who
//   helped him once, the shore where the boats came, a young one who can be taught. Five at most;
// - he goes himself. A neighbour is an evening, another village is a real road (a.visit), and after each he has to lie down
//   (C.rest); in winter he cannot go far. So there is time for most of it and never for all;
// - then he does not get up (dusk.bed) and may send for one more; on the last evening those who know come (dusk.eve);
// - at the fire people say what he really did to them (duskFire): it is read from bonds, words, winters, graves. This is
//   for every death of a hero, a sudden one too;
// - what he settled is settled for his children; the one it was settled with comes to the heir (58-scenes-dusk).
// S.hero.dusk = { t, told: 'kin'|'all'|'no'|'', L: [{ id, k, who, st: 'open'|'done'|'left'|'late', how, t, ... }], rest, go, bed, call, eve, held }
// S.hero.fire = { t, why, lines: [{ id, name, sex, k, tone, text }], miss: [...], done, of, eve }
// Everything lives in the hero's own layer, chance is dramaRoll: a world without a hero is byte for byte the same.
const DUSK_AHEAD = [250, 350];  // so many days before the end he feels it: the first number and the last
const DUSK_BED = 38;            // so many days before it he does not get up
const DUSK_COME = 13;           // his children in other villages set out so many days before
const DUSK_EVE = 4;             // the last evening
const DUSK_HOLD = 120;          // the end waits at most so long while something greater is being decided: a hungry winter is that long
const DUSK_LIST = 5;
const DUSK_REST = 26, DUSK_REST2 = 55, DUSK_WEAR = 18; // he lies down after an evening with a neighbour, and after a road; every time for longer
const duskRest = (C, far) => { C.n = (C.n || 0) + 1; return (far ? DUSK_REST2 : DUSK_REST) + DUSK_WEAR * (C.n - 1); };
const DUSK_NEW = 30;            // a hero begun an hour ago does not begin with this
const AGE_OLD = 50;             // the scenes of an ageing man (58-scenes-dusk, age.*)
const duskOf = S => (S.hero && !S.hero.dead && S.hero.dusk) || null;
const duskLeft = a => Math.ceil((a.life - a.age) * 360);
const duskItem = (C, id) => C.L.find(x => x.id === id) || null;
const duskHome = (S, a) => { const g = a && a.group && S._g.get(a.group); return g && !g.dead && g.home ? g : null; };
const duskKids = (S, a) => S.agents.filter(m => (m.mother === a.id || m.father === a.id) && m.age >= 16 && !m.sea).sort((x, y) => y.age - x.age || x.id - y.id);
const duskSp = (S, a) => { const p = a.spouse && S._a.get(a.spouse); return p && p.group === a.group && !unfree(p) ? p : null; };
const duskFree = m => !!m && m.age >= 14 && !unfree(m) && !m.sea && !m.war;
const duskAhead = (S, a) => DUSK_AHEAD[0] + Math.floor(randomAt(hash32(`${S.seed}|dusk|${a.id}`)) * (DUSK_AHEAD[1] - DUSK_AHEAD[0])); // no die is counted: it is asked every day
// something greater is going on: his own last year can wait a little
const duskBusy = S => tableOn(S) || hgrOn(S) || mutOn(S) || elderOn(S);

/* --- the grudge in plain words --- */
// a bond keeps its reason as its bearer tells it: «выиграл у меня спор о меже», «держится за власть в «…»». Said to the
// other's face it is «Ты выиграл у меня спор о меже»; a reason that is nobody's deed («не поладили») is said of both
function duskSpite(why, who) {
  let t = String(why || '').replace(/^враг рода: /, '').replace(/\s+(?:в|из)?\s*«[^»]*»/g, '').replace(/: .*$/, '').trim(); const f = (m, w) => fem(who, m, w);
  if (/^держится за власть/.test(t)) t = f('держался', 'держалась') + ' за место вождя'; else if (/^метит на/.test(t)) t = `${f('метил', 'метила')} на место вождя`;
  else if (/^забирает себе/.test(t)) t = `${f('забирал', 'забирала')} себе слишком много общего`; else if (/^хочет /.test(t)) t = '';
  return /^[а-яё]+(?:л|ла|лся|лась)(?: |$)/.test(t) ? { you: `Ты ${t}`, he: t.replace(/(^|\s)меня(?=\s|$)/g, '$1вас').replace(/(^|\s)мне(?=\s|$)/g, '$1вам').replace(/(^|\s)мной(?=\s|$)/g, '$1вами') } : { you: '', he: '' }; // he: told to the hero, whose own grudge it is
}
// the ill feeling between them, the one that counts: his own grudge against the hero first
function duskFoe(a, m) {
  const x = bondOf(m, a), y = bondOf(a, m), bad = b => !!b && (b[0] === 'enemy' || b[0] === 'rival'), b = bad(x) ? x : bad(y) ? y : null;
  if (!b) return null; const mine = b === x ? 1 : 0; return { mine, k: b[0], s: b[2] || 0, t: b[1], ...duskSpite(b[3], mine ? a : m) };
}
const duskFor = d => { const y = Math.floor(d / 360); return y >= 1 ? `уже ${yrs(y)}` : d >= 60 ? 'с прошлой поры' : 'с недавних пор'; };

/* --- what he has not finished, read from his own life --- */
function duskRoad(S, a, m) {
  const g = duskHome(S, a), q = m.group && elderG(S, m.group); if (!g || !q) return null; if (q === g) return g;
  return Math.hypot(q.home.x - g.home.x, q.home.y - g.home.y) <= ELDER_FAR && reach(S, g.home.x, g.home.y, q.home.x, q.home.y) ? q : null;
}
const duskFirst = m => { const b = m.bio && m.bio[0]; return !!(b && b[0] < 360 && /Приплывает/.test(b[2] || '')); };
function duskThings(S, a) {
  const H = S.hero, g = duskHome(S, a), out = [], put = (w, k, m, x) => { if (m && (!duskFree(m) || m === a || !duskRoad(S, a, m))) return; out.push({ w: w + 0.4 * randomAt(hash32(`${S.seed}|dusk|${a.id}|${k}|${m ? m.id : 0}`)), k, who: m ? m.id : 0, ...x }); };
  for (const m of S.agents) { if (m === a || m.id === a.spouse) continue; const f = duskFoe(a, m); if (f) put(5.4 + f.s + (f.k === 'enemy' ? 0.6 : 0) + (f.he ? 0.5 : 0) + (kin(m, a) ? 1 : 0), 'foe', m, { mine: f.mine, he: f.he, you: f.you, t0: f.t }); }
  for (const o of S.oaths || []) if (o.by === a.id && o.st === 'broken' && S._a.has(o.to)) put(6, 'word', S._a.get(o.to), { what: oathText(S, o).replace(/ до [^ ]+ года \d+$/, ''), v: o.k === 'grain' || o.what.do === 'grain' ? Math.min(12, Math.max(1, Math.round(o.what.v || 0))) : 0, t0: o.end || o.t });
  for (const p of H.promises || []) if (p.st === 'broken' && PROMISES[p.k]) { const m = (p.backers || []).map(id => S._a.get(id)).find(q => duskFree(q)); if (m) put(5.8, 'word', m, { what: PROMISES[p.k].word, v: 0, t0: p.end || p.t }); }
  for (const n of H.nines || []) if (n.right === 'wrong' && n.who && n.who !== n.c && S._a.has(n.who)) put(8, 'blame', S._a.get(n.who), { t0: n.t });
  for (const q of H.bye || []) { const m = S._a.get(q.id); if (m && m.group !== a.group && !duskFoe(a, m)) put(4.6, 'gone', m, { t0: q.t }); }
  for (const k of duskKids(S, a).slice(0, 4)) put(k.group !== a.group ? 5.2 : (k.trust[a.id] || 0) < 0.15 ? 5 : 3.4, 'child', k, { far0: k.group !== a.group ? 1 : 0 });
  if (g && g.leader === a.id && duskAfter(S, a, g)) put(7, 'after', null, {});
  for (const id in a.bonds || {}) if (a.bonds[id][0] === 'debt' && S._a.has(+id)) put(4.2, 'thanks', S._a.get(+id), { he: duskSpite(a.bonds[id][3], S._a.get(+id)).he, t0: a.bonds[id][1] });
  if (duskFirst(a) && g) { const L = g.members.map(id => S._a.get(id)).filter(m => m && m !== a && duskFirst(m) && m.id !== a.spouse).sort((x, y) => y.age - x.age || x.id - y.id); put(3.6, 'shore', L[0] || duskYoung(S, a, g), { first: L.length ? 1 : 0, rest: L.length }); }
  if (g) { const y = duskYoung(S, a, g); if (y) put(3.1, 'teach', y, {}); }
  const L = [], n = {}; for (const x of out.sort((p, q) => q.w - p.w)) { if (L.length >= DUSK_LIST) break; if (x.who && L.some(y => y.who === x.who) || (n[x.k] || 0) >= (x.k === 'foe' ? 2 : 1)) continue; n[x.k] = (n[x.k] || 0) + 1; const { w, ...y } = x; L.push({ id: L.length + 1, st: 'open', ...y }); }
  return L;
}
// the one he could teach: his own blood first, then the youngest
const duskYoung = (S, a, g) => g.members.map(id => S._a.get(id)).filter(m => duskFree(m) && m !== a && m.age < 26 && m.id !== a.spouse && !duskFoe(a, m)).sort((x, y) => (y.mother === a.id || y.father === a.id) - (x.mother === a.id || x.father === a.id) || x.age - y.age || x.id - y.id)[0] || null;
// who could lead after him: his own (or the one he trusts most), and the one who wants it (or the strongest)
function duskAfter(S, a, g) {
  const L = g.members.map(id => S._a.get(id)).filter(m => duskFree(m) && m !== a && m.age >= 18 && m.age < 62 && m.id !== a.spouse && !awayOf(S, m)); if (L.length < 2) return null;
  const A = L.filter(m => m.mother === a.id || m.father === a.id).sort((x, y) => y.age - x.age)[0] || L.slice().sort((x, y) => (a.trust[y.id] || 0) - (a.trust[x.id] || 0) || x.id - y.id)[0];
  const w = m => (m.ambition || 0) + (m.rep || 0) * 0.6 + (m.status || 0) * 0.01 + (duskFoe(a, m) ? 0.4 : 0), B = L.filter(m => m !== A).sort((x, y) => w(y) - w(x) || x.id - y.id)[0];
  return { A: A.id, B: B.id };
}

/* --- he knows --- */
function duskBegin(S, a, told) {
  const H = S.hero; H.dusk = { t: S.tick, told, L: duskThings(S, a), rest: S.tick + 6 };
  const St = S.stats.dusk || (S.stats.dusk = { n: 0, done: 0, left: 0, late: 0 }); St.n++;
  return H.dusk;
}
const duskDone = (S, C, it, st, how) => { if (!it || it.st !== 'open') return; it.st = st; it.how = how || ''; it.t = S.tick; const St = S.stats.dusk; if (St) St[st] = (St[st] || 0) + 1; };
const duskSay = (S, you, why, x = {}) => heroLife(S, 'word', you, { you, why, ...x });
// why he can not set out for it now: '' when he can
function duskWhy(S, a, C, it) {
  const away = awayOf(S, a), m = it.who ? S._a.get(it.who) : null; if (away) return `вы сами ${away}`;
  if (C.bed) return 'вы уже не встаёте'; if (duskBusy(S)) return 'сейчас деревне не до этого';
  if ((S.hero.asks || []).some(x => !x.side)) return 'сначала ответьте тому, кто уже ждёт';
  if (S.tick < C.rest) return `нужно отлежаться: ещё ${elderDays(C.rest - S.tick)}`;
  if (!it.who) return ''; if (!m) return 'этого человека уже нет';
  const w = awayOf(S, m); if (w) return `${m.name} сейчас ${w}`;
  const q = duskRoad(S, a, m); if (!q) return 'туда вам уже не дойти';
  if (q.id !== a.group && seasonOf(S.tick, S.climate) === 0) return 'зимой вам туда не дойти: ждите весны';
  if (q.id !== a.group && S.wars.some(w => [w.att, w.def].includes(q.id) || [w.att, w.def].includes(a.group))) return 'пока идёт война, дорога закрыта';
  return '';
}
function duskCmd(S, o) {
  const a = heroDeciding(S), C = a && duskOf(S), it = C && duskItem(C, o.id); if (!a || a.id !== o.by || !it || it.st !== 'open') return { ok: false, why: 'это уже позади' };
  const no = duskWhy(S, a, C, it); if (no) return { ok: false, why: no };
  const m = it.who ? S._a.get(it.who) : null, q = m ? duskRoad(S, a, m) : duskHome(S, a);
  if (q.id === a.group) { C.rest = S.tick + duskRest(C); return duskOpen(S, a, C, it) ? { ok: true, said: '' } : { ok: false, why: 'сегодня не вышло' }; }
  visitGo(S, a, q, 'dusk'); C.go = it.id; return { ok: true, said: `Утром вы выходите в «${q.name}»: идти ${visitKm(a, q)} км. Раньше это было близко` };
}
// the talk itself: at his own fire, at the other's door, or by the bed
function duskOpen(S, a, C, it, bed) {
  const m = it.who ? S._a.get(it.who) : null, g = duskHome(S, a), at = bed || !m ? g : S._g.get(m.group), def = SCENES[`dusk.${it.k}`]; if (!def || !at) return null;
  const v = Math.min(6, Math.max(1, Math.round(a.wealth * 0.15))), c = { it: it.id, W: it.who, g: at.id, bed: bed ? 1 : 0, far: at.id !== a.group ? 1 : 0, gn: at.name, v, vt: fmtM(v), since: it.t0 !== undefined ? duskFor(S.tick - it.t0) : '', when: it.t0 !== undefined ? woodsAgo(S.tick - it.t0) : '', mine: it.mine ? 1 : 0, you: it.you || '', he: it.he || '', what: it.what || '', first: it.first ? 1 : 0, rest: it.rest || 0, told: C.told, wy: m ? yrsOld(m) : '', yrs: yrsOld(a) };
  if (it.k === 'word' && it.v) { c.v = it.v; c.vt = fmtM(it.v); }
  if (it.k === 'child') { c.half = yardNum(Math.max(0, a.wealth / 2)); c.halfT = fmtM(c.half); c.cold = (m.trust[a.id] || 0) < 0.15 ? 1 : 0; }
  if (it.k === 'gone') { const K = duskKids(S, a).find(k => k !== m); c.K = K ? K.id : 0; c.Ks = duskKids(S, a).filter(k => k !== m).map(k => k.id); c.hg = a.group; }
  if (it.k === 'after') { const x = duskAfter(S, a, g); if (!x) { duskDone(S, C, it, 'late', 'none'); return null; } Object.assign(c, x); c.folk = g.members.filter(id => id !== a.id && id !== x.A && id !== x.B); }
  const sc = sceneOpen(S, def, c, a, 1); if (sc) { sc.work = 1; it.sc = sc.id; } return sc;
}

/* --- the end draws near --- */
function duskDay(S) {
  const a = heroDeciding(S); if (!a) return; const H = S.hero, g = duskHome(S, a); let C = H.dusk; const left = duskLeft(a);
  if (!C) { // it was not the time to be told (a hungry winter, a road): he lies down without having been warned
    if (left > DUSK_BED || S.tick - (H.since || 0) < DUSK_NEW || !g) return;
    if (duskBusy(S) || awayOf(S, a)) { duskWait(S, a, H); return; } C = duskBegin(S, a, '');
  }
  if (!g) return;
  for (const it of C.L) { // some do not wait
    if (it.st !== 'open' || !it.who || S._a.has(it.who)) continue; const p = personOf(S, it.who); duskDone(S, C, it, 'late', 'dead');
    if (p) duskSay(S, `${p.name} ${fem(p, 'умер', 'умерла')} раньше, чем вы собрались прийти`, 'Одним делом в вашем списке меньше. Легче не стало', { gs: [g.id] });
  }
  const open = (S.scenes && S.scenes.open || []).some(sc => sc.key.startsWith('dusk.'));
  // on the road to another village
  if (C.go) {
    const it = duskItem(C, C.go), m = it && it.who && S._a.get(it.who), V = a.visit && a.visit.why === 'dusk' ? a.visit : null;
    if (!V) { if (it && it.st === 'open') duskSay(S, 'До места вы не дошли: ноги повернули домой раньше вас', '', { gs: [g.id] }); C.go = 0; if (S.tick >= C.rest) C.rest = S.tick + duskRest(C, 1); }
    else if (V.at !== undefined && !V.back) { if (it.st !== 'open' || !m || m.group !== V.g) visitBack(S, a); else if (!open && !(H.asks || []).some(x => !x.side)) { if (it.asked || !duskOpen(S, a, C, it)) { if (it.asked) duskDone(S, C, it, 'left', 'silent'); visitBack(S, a); } else it.asked = 1; } }
    if (a.visit && a.visit.back && S.tick >= C.rest) C.rest = S.tick + duskRest(C, 1);
    return;
  }
  if (C.call) { // the one he has sent for
    const it = duskItem(C, C.call.it), m = it && it.who ? S._a.get(it.who) : null;
    if (!it || it.st !== 'open') C.call = null;
    else if (!it.who || m && m.group === g.id && S.tick >= C.call.due || m && visitAt(m, g.id)) {
      if (it.asked) { if (!open) { duskDone(S, C, it, 'left', 'silent'); if (m) visitBack(S, m); C.call = null; } }
      else if (!open && !(H.asks || []).some(x => !x.side) && !duskBusy(S)) { if (C.call.no) { duskDone(S, C, it, 'left', 'no'); duskSay(S, `${m.name} не ${fem(m, 'пришёл', 'пришла')}. ${fem(m, 'Передал', 'Передала')}, что занят${fem(m, '', 'а')}`, 'Вы так и думали, но дверь велели не закрывать', { who: [m.id], gs: [g.id] }); C.call = null; } else if (duskOpen(S, a, C, it, 1)) it.asked = 1; else C.call = null; }
    } else if (m && m.group !== g.id && !m.visit && S.tick >= C.call.due + 14) { duskDone(S, C, it, 'left', 'no'); duskSay(S, `${m.name} не ${fem(m, 'пришёл', 'пришла')}. Дорога длинная, а ответа вам не принесли`, '', { who: [m.id], gs: [g.id] }); C.call = null; }
  }
  if (C.bed && !duskBusy(S)) { const h = houseOf(g, a.house) || g.home; a.rite = { x: h.x, y: h.y, until: S.tick + 2 }; } // he does not go out any more
  if (C.eve) { const end = Math.max(1, C.eveT + 1 - S.tick); a.life = Math.min(a.life, a.age + end / 360); return; }
  if (left > DUSK_BED) return;
  if (duskBusy(S) || awayOf(S, a) || (H.asks || []).some(x => !x.side)) { duskWait(S, a, C); return; }
  if (!C.bed) { if (!open) { C.bed = S.tick; if (left < 9) a.life = a.age + 9 / 360; // whatever held him, there is a week for the one he sends for
      if (!duskScene(S, a, 'dusk.bed', duskBedCtx(S, a, C, g))) C.bed = S.tick; } return; }
  // those who live far and know of it set out
  if (left <= DUSK_COME && !C.came) { C.came = 1; for (const m of duskComers(S, a, C)) visitGo(S, m, g, 'dusk'); }
  if (left <= DUSK_EVE && !open) { if (C.call && left > 1) return; C.call = null; if (!duskScene(S, a, 'dusk.eve', duskEveCtx(S, a, C, g))) { C.eve = 'e'; C.eveT = S.tick; } else C.asked = 1; }
  if (left <= 2) duskWait(S, a, C);
}
// the day waits for him while something greater is being decided
function duskWait(S, a, C) { if ((C.held || 0) >= DUSK_HOLD) return; if (duskLeft(a) <= 2) { a.life += 1 / 360; C.held = (C.held || 0) + 1; } }
const duskScene = (S, a, key, c) => { const sc = c && sceneOpen(S, SCENES[key], c, a); if (sc) sc.work = 1; return sc; };
// who is the nearest to him in this house
function duskClose(S, a, g) {
  const L = [duskSp(S, a), ...duskKids(S, a)].filter(m => m && (m.group === g.id || visitAt(m, g.id))); if (L.length) return L;
  return g.members.map(id => S._a.get(id)).filter(m => duskFree(m) && m !== a && !duskFoe(a, m)).sort((x, y) => (y.trust[a.id] || 0) - (x.trust[a.id] || 0) || x.id - y.id).slice(0, 1);
}
const duskComers = (S, a, C) => [...duskKids(S, a).filter(m => C.told === 'kin' || C.told === 'all' || C.L.some(x => x.who === m.id && x.st === 'done')), ...C.L.filter(x => x.st === 'done' && x.k !== 'child' || C.told === 'all' && x.k === 'gone').map(x => S._a.get(x.who))]
  .filter((m, i, l) => m && l.indexOf(m) === i && m.group !== a.group && duskFree(m) && !m.visit && !awayOf(S, m) && (m.trust[a.id] || 0) > -0.1 && duskRoad(S, a, m) && (S._g.get(m.group) || {}).leader !== m.id).slice(0, 4);
const DUSK_TODO = { foe: m => `помириться с ${nameCase(m, 'instrumental')}`, word: m => `отдать слово ${nameCase(m, 'dative')}`, blame: m => `снять вину с ${nameCase(m, 'genitive')}`, gone: m => `повидать ${nameCase(m, 'accusative')}`, child: m => `поговорить с ${nameCase(m, 'instrumental')}`, after: () => 'назвать, кому вести деревню', thanks: m => `сказать спасибо ${nameCase(m, 'dative')}`, shore: () => 'сходить на первый берег', teach: m => `научить ${nameCase(m, 'accusative')}` };
const duskTodo = (S, it) => { const m = it.who ? S._a.get(it.who) || personOf(S, it.who) : null; return it.who && !m ? '' : DUSK_TODO[it.k](m); };
function duskBedCtx(S, a, C, g) {
  const W = duskClose(S, a, g)[0]; if (!W) return null; const U = C.L.filter(x => x.st === 'open' && x.k !== 'shore' && x.k !== 'teach'), todo = C.L.filter(x => x.st === 'open').map(x => duskTodo(S, x)).filter(Boolean);
  const c = { W: W.id, g: g.id, n: U.length, todo: todo.join('; '), folk: g.members.filter(id => id !== a.id), all: C.L.length && C.L.every(x => x.st === 'done') ? 1 : 0 };
  U.slice(0, 3).forEach((x, i) => { const m = x.who ? S._a.get(x.who) : null; c[`i${i}`] = x.id; c[`l${i}`] = m ? `Послать за ${nameCase(m, 'instrumental')}` : 'Собрать людей: сказать, кому вести деревню'; c[`t${i}`] = m ? `${m.group === g.id ? 'Живёт рядом' : S._g.get(m.group) ? `Живёт в «${S._g.get(m.group).name}», это день пути` : 'Живёт без деревни, найдут по дыму костра'}. ${x.k === 'foe' ? 'Придёт ли, никто не знает.' : `${fem(m, 'Должен', 'Должна')} прийти.`}` : 'Придут все, кто на ногах.'; });
  return c;
}
function duskSend(S, a, C, id) {
  const it = duskItem(C, id), m = it && it.who ? S._a.get(it.who) : null; if (!it) return; const g = duskHome(S, a);
  if (!m) { C.call = { it: id, due: S.tick + 2 }; return; }
  const p = it.k === 'foe' || it.k === 'blame' ? clamp(0.6 + (C.told === 'all' ? 0.2 : 0) + 0.3 * (m.trust[a.id] || 0) + (it.mine ? 0 : 0.1), 0.2, 0.95) : 0.95, ok = dramaRoll(S, `dusk:come:${id}`) < p;
  C.call = { it: id, due: S.tick + (m.group === g.id ? 2 : 1), no: ok ? 0 : 1 };
  if (m.group !== g.id && ok && !awayOf(S, m) && duskRoad(S, a, m)) visitGo(S, m, g, 'dusk');
}
function duskEveCtx(S, a, C, g) {
  const near = duskClose(S, a, g), W = near[0]; if (!W) return null;
  const mended = C.L.filter(x => x.st === 'done').map(x => S._a.get(x.who)).filter(m => m && !near.includes(m) && (m.group === g.id || visitAt(m, g.id)));
  const pals = Object.entries(a.bonds || {}).filter(([, b]) => b[0] === 'friend' || b[0] === 'sworn').sort((p, q) => q[1][2] - p[1][2]).map(([id]) => S._a.get(+id)).filter(m => m && m.group === g.id && m.age >= 16 && !near.includes(m) && !mended.includes(m) && !awayOf(S, m)).slice(0, 2);
  const all = [...near, ...mended, ...pals].slice(0, 6), kids = duskKids(S, a), miss = kids.filter(k => !all.includes(k)).slice(0, 2), F = C.L.find(x => x.k === 'foe' && x.st !== 'done' && S._a.has(x.who)), fm = F && S._a.get(F.who), smalls = (S.kids || []).filter(k => k.mo === a.id || k.fa === a.id).length;
  C.at = all.map(m => m.id);
  return { W: W.id, g: g.id, n: all.length, who: all.map(m => m.name).join(', '), miss: miss.map(m => m.name).join(', '), fam: near.filter(m => m.id === a.spouse || m.mother === a.id || m.father === a.id).map(m => m.id), F: fm ? fm.id : 0, fi: fm ? nameCase(fm, 'instrumental') : '', fd: fm ? nameCase(fm, 'dative') : '', kn: kids.length + smalls, told: C.told, joke: duskJoke(S, a), dn: C.L.filter(x => x.st === 'done').length, of: C.L.length };
}
// a funny thing that did happen to him
function duskJoke(S, a) {
  const H = S.hero, f = (x, y) => fem(a, x, y), b = H.near && Object.entries(H.near.mem || {}).find(([id, x]) => x.did === 'built' && S._a.has(+id)), w = (H.woos || []).find(x => x.how && x.how !== 'wed' && x.how !== 'run' && x.how !== 'cold' && x.how !== 'rule' && personOf(S, x.b));
  if ((S.stats.brink || {}).river) return 'тонули в реке и больше всего жалели тулуп';
  if (S.sea && S.sea.n && S.sea.after) return 'на чужом берегу полдня торговались знаками, а потом вам ответили по-нашему';
  if (b) return `ставили избу с ${nameCase(S._a.get(+b[0]), 'instrumental')} и забыли сделать дверь`;
  if (w) return `сватались к ${nameCase(personOf(S, w.b), 'dative')} и заблудились по дороге домой`;
  return '';
}

/* --- the door: ['dusk', mode, x] --- */
function duskDo(S, sc, mode, x) {
  const a = S._a.get(S.hero.id), C = S.hero.dusk, it = C && sc.c.it ? duskItem(C, sc.c.it) : null, P = r => S._a.get(sc.cast[r]);
  if (mode === 'tell') duskBegin(S, a, x);
  else if (mode === 'end' && C) duskDone(S, C, it, 'done', x); else if (mode === 'left' && C) duskDone(S, C, it, 'left', x);
  else if (mode === 'call' && C) duskSend(S, a, C, sc.c[x]);
  else if (mode === 'eve' && C) { C.eve = x; C.eveT = S.tick; }
  else if (mode === 'after' && C) { if (it) it.who2 = sc.cast[x]; }
  else if (mode === 'teach') { const m = P('W'); if (m) m.skill = clamp((m.skill || 0) + x, 0, 1); }
  else if (mode === 'close') { const L = (sc.c.fam || []).map(id => S._a.get(id)).filter(Boolean); for (const p of L) for (const q of L) if (p !== q) { bump(p, q, 0.2); const b = bondOf(p, q); if (b && BOND_W[b[0]] < 0) delete p.bonds[q.id]; } }
  else if (mode === 'peace' || mode === 'feud') { const F = S._a.get(sc.c.F); if (F) for (const k of duskKids(S, a)) { if (mode === 'peace') { for (const [p, q] of [[k, F], [F, k]]) { const b = bondOf(p, q); if (b && BOND_W[b[0]] < 0) delete p.bonds[q.id]; bump(p, q, 0.12); } } else { bond(S, k, F, 'enemy', `так ${fem(a, 'велел отец', 'велела мать')}`, 0.5); bump(k, F, -0.25); } } }
  else if (mode === 'paid') { if (S.hero.legacy) S.hero.legacy.st = x; }
  if (it && a && a.visit && a.visit.why === 'dusk' && (mode === 'end' || mode === 'left')) visitBack(S, a);
  if (it && it.who && (mode === 'end' || mode === 'left')) { const m = S._a.get(it.who); if (m && m.visit && m.visit.why === 'dusk' && mode === 'left') visitBack(S, m); }
}
function duskGives(S, sc, e, add) {
  if (e[1] === 'tell') { if (e[2] !== 'no' && duskKids(S, S._a.get(S.hero.id)).some(k => k.group !== S._a.get(S.hero.id).group)) add('дети из других деревень приедут проститься', 'good'); }
  else if (e[1] === 'teach') add(`${S._a.get(sc.cast.W).name} будет работать лучше`, 'good');
  else if (e[1] === 'close') add('ваши перестанут ссориться между собой', 'good');
  else if (e[1] === 'peace') add('ваши дети не получат вашу ссору', 'good');
  else if (e[1] === 'feud') add('ссора останется вашим детям', 'bad');
}

/* --- the card «Моё дело»: what is left, and how long --- */
const DUSK_STATE = { done: 'сделано', left: 'не вышло', late: 'поздно' };
const duskTime = n => (n > 300 ? 'около года' : n > 200 ? 'меньше года' : n > 110 ? 'полгода, не больше' : n > DUSK_BED ? 'два-три месяца' : n > 14 ? 'несколько недель' : 'несколько дней');
function duskAim(S, a, g, out, push) {
  const C = duskOf(S), left = duskLeft(a), n = C.L.filter(x => x.st === 'open').length, away = awayOf(S, a);
  out.goal = 'Последний год: доделать то, что кроме вас никто не доделает';
  out.block = `Сейчас: вам ${yrsOld(a)}, осталось ${duskTime(left)}. ${C.bed ? 'Вы уже не встаёте.' : away ? `Вы ${away}.` : S.tick < C.rest ? `Нужно отлежаться: ещё ${elderDays(C.rest - S.tick)}.` : n ? 'После каждого разговора придётся отлёживаться, а после дороги — ещё дольше.' : 'Всё, что было в списке, позади.'}`;
  out.who = C.L.map(x => x.who).filter(id => id && S._a.has(id));
  out.rows = C.L.filter(x => x.who || x.st === 'open').map(x => {
    const m = x.who ? S._a.get(x.who) || personOf(S, x.who) : a, live = x.st === 'open', no = live ? duskWhy(S, a, C, x) : '', q = live && x.who && S._a.has(x.who) ? duskRoad(S, a, S._a.get(x.who)) : null, far = q && q.id !== a.group, t = live ? duskTodo(S, x) : '';
    return { id: m.id, name: m.name, place: far ? q.name : '', word: live ? DUSK_WORD[x.k](S, x, a) : DUSK_STATE[x.st], tone: x.st === 'done' ? 'good' : x.st === 'open' ? '' : 'bad', hint: live ? DUSK_HINT[x.k](S, x, a, m) : '',
      act: live && !no ? { k: 'cmd', cmd: 'dusk', arg: x.id, label: far ? `Идти в «${q.name}»: ${visitKm(a, q)} км` : t[0].toUpperCase() + t.slice(1) } : null, no: live && no && !away && !(S.tick < C.rest) && !C.bed ? no : '' };
  });
  return out;
}
const DUSK_WORD = { foe: () => 'вы не помирились', word: () => 'слово не сдержано', blame: () => 'вы обвинили зря', gone: () => 'давно не виделись', child: (S, x) => (x.far0 ? 'живёт отдельно' : 'не всё сказано'), after: () => 'кому вести деревню', thanks: () => 'вы в долгу', shore: (S, x) => (x.first ? 'вы плыли вместе' : 'спрашивает, как вы приплыли'), teach: () => 'есть чему научить' };
const DUSK_HINT = {
  foe: (S, x, a, m) => (x.he ? (x.mine ? `${fem(m, 'Он', 'Она')} помнит: «${x.you}»` : `Вы помните: ${fem(m, 'он', 'она')} ${x.he}`) : `Не ладите ${duskFor(S.tick - x.t0)}`), word: (S, x) => `Вы обещали ${x.what}`, blame: () => 'Тогда вы при всех показали не на того', gone: (S, x, a, m) => `${fem(m, 'Ушёл', 'Ушла')} из деревни ${woodsAgo(S.tick - x.t0)}`,
  child: (S, x, a, m) => fem(m, 'Ваш сын', 'Ваша дочь'), after: () => 'Пока вы живы, вас послушают', thanks: (S, x, a, m) => (x.he ? `Когда-то ${fem(m, 'он', 'она')} ${x.he}` : `${fem(m, 'Он выручил', 'Она выручила')} вас, а вы так и не отплатили`), shore: (S, x) => (x.first ? `Из первых лодок здесь ${x.rest === 1 ? 'остались вы двое' : `осталось ${x.rest + 1}`}` : 'Из первых лодок остались только вы'), teach: (S, x, a, m) => `${fem(m, 'Ему', 'Ей')} ${yrsOld(m)}`
};
// for the page: those who sit round him on the last evening
const duskCircle = S => { const C = duskOf(S); return C ? (C.at || []).filter(id => S._a.has(id)) : []; };

/* --- at the fire: what people say of what he did to them --- */
// Every line stands on a record: a bond and its reason, a word given, a house raised together, a grave, a winter. The
// living speak to the dead («ты»), one line each. Where nothing is known of a man, he stands silent; nothing is made up
function duskFire(S, a, why) {
  const H = S.hero; if (!H || H.id !== a.id || H.fire && H.fire.of === a.id) return; const g = duskHome(S, a), C = H.dusk, L = [], fa = (x, y) => fem(a, x, y);
  const here = m => m && m !== a && m.age >= 14 && !unfree(m) && !m.war && !m.sea && g && (m.group === g.id && !m.visit || visitAt(m, g.id)), add = (w, m, k, tone, text) => { if (text) L.push({ w, id: m.id, name: m.name, sex: m.sex, k, tone, text }); };
  const all = S.agents.filter(here), sure = why === 'lostAtSea' || why === 'drown' ? 1 : 0, wed = (H.woos || []).filter(x => x.how).map(x => [x.b, x.how]), ruled = (H.ruled || []).reduce((n, r) => n + ((r.to ?? S.tick) - r.from), 0);
  for (const m of all) {
    const fm = (x, y) => fem(m, x, y), v = m.trust[a.id] || 0, it = C && C.L.find(x => x.who === m.id && x.st !== 'open'), foe = duskFoe(a, m), kid = m.mother === a.id || m.father === a.id, dad = fa('Отец', 'Мать'), nm = H.near && H.near.mem && H.near.mem[m.id], roll = k => randomAt(hash32(`${S.seed}|fire|${a.id}|${m.id}|${k}`)), one = (k, l) => l[Math.floor(roll(k) * l.length)]; // of several ways to say it: the next generation hears others
    if (it) { const F = DUSK_FIRE[it.k], r = F && F(it, { S, a, m, fa, fm, dad, kid, one }); if (r) add(9 + (kid ? 1 : 0), m, `dusk.${it.k}`, r[0], r[1]); }
    if (m.id === a.spouse) { const y = Math.max(1, Math.floor((S.tick - (a.marriedT ?? duskWedT(a) ?? S.tick - 360)) / 360)), how = (wed.find(x => x[0] === m.id) || [])[1];
      add(10, m, 'spouse', v < -0.05 ? 'bad' : 'good', v < -0.05 ? `${duskYrs(y, 1)} под одной крышей. Больше я ничего не скажу` : how === 'run' ? `Ты ${fa('увёл', 'увела')} меня ночью, без спроса. Я ни разу не ${fm('пожалел', 'пожалела')}` : y >= 12 ? one('sp', [`${duskYrs(y, 1)} ты ${fa('храпел', 'храпела')} мне в ухо. Как теперь спать`, `Кто мне теперь скажет, что я пересолил${fm('', 'а')}`]) : one('sp2', [`Мало мы пожили`, `Я ещё не всё тебе ${fm('сказал', 'сказала')}`, `Мы только начали привыкать друг к другу`]) + `${y > 1 ? `. ${duskYrs(y, 1)}, и всё` : ''}`); }
    if (kid) { const n = duskKids(S, a).length; add(8.4, m, 'child', v < 0 ? 'bad' : 'good', v < 0 ? `${dad}. Мы так и не договорили` : v > 0.35 ? one('kid', [`${dad}, я ${fm('всё запомнил', 'всё запомнила')}. Даже то, что ты ${fa('говорил', 'говорила')} не мне`, `Я держу топор так же, как ты. Мне все говорят`, `Ты ${fa('учил', 'учила')} меня не хлопать дверью. Я больше не буду`, `Спрашивать теперь не у кого. Придётся ${fm('самому', 'самой')}`]) : n > 1 ? one('kid2', [`Мы справимся, ${dad.toLowerCase()}. Мы же вместе`, `Нас много, ${dad.toLowerCase()}. Не пропадём`]) : `Я ${fm('остался', 'осталась')} за тебя, ${dad.toLowerCase()}. Справлюсь`); }
    if (!it && foe) add(7.4 + foe.s, m, 'foe', 'bad', foe.mine && foe.you ? `${foe.you}. ${one('foe', ['Я это помню. Но хоронить пришли все, и я тоже', `Думал${fm('', 'а')}, обрадуюсь. Не вышло`, 'Теперь и спорить не с кем'])}` : `Мы так и не помирились. ${one('foe2', ['Теперь уже и не с кем', `Я ${fm('репетировал', 'репетировала')} разговор всю зиму. Вот и пригодилось`, `Я всё ${fm('думал', 'думала')}: успеется`, `Кто теперь скажет, кто был прав`, `Меня никто не звал, я ${fm('пришёл сам', 'пришла сама')}`])}`);
    for (const o of S.oaths || []) if (o.by === a.id && o.to === m.id && !it && (o.st === 'kept' || o.st === 'broken') && o.k !== 'silence') { const t = oathText(S, o).replace(/ до [^ ]+ года \d+$/, ''); add(o.st === 'kept' ? 5.4 : 6.6, m, `word.${o.st}`, o.st === 'kept' ? 'good' : 'bad', o.st === 'kept' ? `Ты ${fa('обещал', 'обещала')} ${t}. И ${fa('сделал', 'сделала')}. Я уж и не ${fm('ждал', 'ждала')}` : `Ты ${fa('обещал', 'обещала')} ${t}. Я ${fm('ждал', 'ждала')}`); }
    if (nm && !nm.by) { const t = DUSK_NEAR[nm.did]; if (t) add(5.8 + (nm.did === 'sit' || nm.did === 'dig' ? 1 : 0), m, `near.${nm.did}`, 'good', t(nm.what || 'было горе', fa, fm, one)); }
    { const b = bondOf(m, a); if (b && b[0] === 'debt') { const t = duskSpite(b[3], a); if (t.you) add(6, m, 'debt', 'good', `${t.you}. Я ${fm('не успел', 'не успела')} отплатить`); } else if (b && (b[0] === 'friend' || b[0] === 'sworn') && b[2] > 0.2) add(4.4 + b[2], m, 'friend', 'good', one('fr', ['Мне теперь и поругаться не с кем', `Ты всегда ${fa('приходил', 'приходила')} не вовремя. Приходи`, `Я место на лавке рядом с собой никому не отдам`])); }
    for (const w of H.winters || []) if (w.L === m.id && (w.how === 'win' || w.how === 'loss')) add(6.2, m, 'winter', w.how === 'win' ? '' : 'bad', w.how === 'win' ? `Ты ${fa('сел', 'села')} на моё место. Я ${fm('предупреждал', 'предупреждала')}, что там дует` : `Ты ${fa('хотел', 'хотела')} моё место. ${fa('Хороший был противник', 'Хорошая была противница')}`);
    if (S.sea && S.sea.n && ((S.sea.after || {}).crew || S.sea.crew || []).includes(m.id) && ((S.sea.after || {}).crew || []).length) add(5.2, m, 'sea', 'good', 'Мы с тобой видели чужой берег. Мне до сих пор не верят');
    if (H.hungry && H.hungry.st === 'end' && H.hungry.g === m.group) { const D = (H.hungry.dead || []).find(d => (d.near || []).includes(m.id)); if (D && D.name) add(6.4, m, 'hungry', 'bad', `В голодную зиму мисками ${fa('распоряжался', 'распоряжалась')} ты. ${D.kid ? (D.f ? 'Моя дочь' : 'Мой сын') : D.name} до весны не ${D.f ? 'дожила' : 'дожил'}`); }
  }
  // what stands in the village because he once spoke of it at the gathering (58-propose)
  for (const x of (H.prop && H.prop.stands) || []) if (g && x.g === g.id && !L.some(q => q.k === 'folk') && g.builds.some(b => b.id === x.bid && b.state !== 'ruin')) { const m = all.filter(q => q.age >= 16 && q.id !== a.spouse && q.mother !== a.id && q.father !== a.id).sort((p, q) => (q.trust[a.id] || 0) - (p.trust[a.id] || 0) || p.id - q.id)[0]; if (m) add(6.3, m, 'folk', 'good', DUSK_FOLK[x.k](fa, (p, q) => fem(m, p, q))); }
  if (g) craftFire(S, a, g, all, add); // whom his shop fed and clothed (58-scenes-craft)
  if (ruled >= 360 && g) { const m = all.filter(x => x.age >= 40 && x.id !== a.spouse && x.mother !== a.id && x.father !== a.id).sort((x, y) => y.age - x.age || x.id - y.id)[0], y = Math.floor(ruled / 360); if (m) add(6.8, m, 'ruled', (m.res || 0) > 0.4 ? 'bad' : 'good', (m.res || 0) > 0.4 ? `${duskYrs(y, 1)} ты ${fa('был', 'была')} вождём. Легче не стало, но и хуже видали` : `${duskYrs(y, 1)} ты ${fa('был', 'была')} вождём, ${one('ru', ['и по ночам мы спали', 'и ругали мы тебя каждый день. Значит, было за что держаться', 'а в очереди к колодцу всё равно ' + fa('стоял', 'стояла') + ' как все'])}`); }
  // one line each, the weightiest; no source twice over; good and bad words both, if there were both
  L.sort((p, q) => q.w - p.w || p.id - q.id); const lines = [], src = {}, who = new Set(); const take = x => { lines.push(x); who.add(x.id); src[x.k] = (src[x.k] || 0) + 1; };
  for (const x of L) if (lines.length < 6 && !who.has(x.id) && (src[x.k] || 0) < (x.k === 'child' ? 2 : 1)) take(x);
  if (lines.length === 6 && !lines.some(x => x.tone === 'bad')) { const b = L.find(x => x.tone === 'bad' && !who.has(x.id)); if (b) { lines.pop(); take(b); } }
  const still = all.filter(m => !who.has(m.id) && m.age >= 18).sort((p, q) => Math.abs(p.trust[a.id] || 0) - Math.abs(q.trust[a.id] || 0) || p.id - q.id)[0]; if (still && lines.length < 6) lines.push({ id: still.id, name: still.name, sex: still.sex, k: 'still', tone: '', text: '' });
  const rank = x => (x.k === 'spouse' ? 2.5 : x.k === 'child' || x.k === 'dusk.child' ? 2 : x.tone === 'bad' ? 1 : 0); lines.sort((p, q) => rank(p) - rank(q) || p.w - q.w);
  const miss = S.agents.filter(m => m !== a && !all.includes(m) && (m.mother === a.id || m.father === a.id || m.id === a.spouse || duskFoe(a, m) && (duskFoe(a, m).k === 'enemy'))).slice(0, 2).map(m => ({ id: m.id, name: m.name, sex: m.sex, kid: m.mother === a.id || m.father === a.id ? 1 : 0 }));
  H.fire = { of: a.id, t: S.tick, why, g: g ? g.id : 0, sea: sure, lines: lines.map(({ w, ...x }) => ({ ...x, tag: duskTag(a, S._a.get(x.id), x) })), miss, told: C ? C.told : '', eve: C ? C.eve || '' : '', done: C ? C.L.filter(x => x.st === 'done').length : 0, all: C ? C.L.length : 0, y: Math.floor(a.age) };
  // the one who will come to the heir: with whom it was settled, or with whom it was not
  const pick = C && C.L.find(x => x.st === 'done' && (x.k === 'foe' || x.k === 'word' || x.k === 'blame') && S._a.has(x.who)), bad = !pick && S.agents.filter(m => m !== a && m.id !== a.spouse && m.mother !== a.id && m.father !== a.id && m.group === a.group && duskFoe(a, m)).sort((p, q) => (duskFoe(a, q).he ? 1 : 0) - (duskFoe(a, p).he ? 1 : 0) || duskFoe(a, q).s - duskFoe(a, p).s || p.id - q.id)[0];
  if (pick || bad) { const f = bad ? duskFoe(a, bad) : null; H.leave = { of: a.id, name: a.name, sex: a.sex, who: pick ? pick.who : bad.id, k: pick ? 'gift' : 'grudge', what: pick ? pick.k : '', he: f ? f.he : '', mine: f ? f.mine : 0, eve: C ? C.eve || '' : '' }; }
}
const DUSK_YRS = ['', 'год', 'два года', 'три года', 'четыре года', 'пять лет', 'шесть лет', 'семь лет', 'восемь лет', 'девять лет', 'десять лет', 'одиннадцать лет', 'двенадцать лет'], duskYrs = (n, up) => { const t = DUSK_YRS[n] || (n > 17 && n < 23 ? 'двадцать лет' : n > 27 && n < 33 ? 'тридцать лет' : yrs(n)); return up ? t[0].toUpperCase() + t.slice(1) : t; }; // spoken aloud, not counted
const duskWedT = a => { const l = (a.bio || []).filter(b => b[1] === 'marry'); return l.length ? l[l.length - 1][0] : undefined; };
// who is speaking, in a few words: said to the player («вы»)
function duskTag(a, m, x) {
  const f = (p, q) => fem(m, p, q), k = x.k, good = x.tone === 'good';
  if (m.id === a.spouse) return f('ваш муж', 'ваша жена'); if (m.mother === a.id || m.father === a.id) return f('ваш сын', 'ваша дочь');
  const T = { 'dusk.foe': good ? 'вы помирились в последний год' : 'помириться вы не успели', foe: 'вы были в ссоре', 'dusk.word': good ? 'слово вы всё-таки сдержали' : 'слово вы не сдержали', 'word.kept': 'слово вы сдержали', 'word.broken': 'слово вы не сдержали',
    'near.sit': 'вы были рядом в плохой день', 'near.dig': 'вы были рядом в плохой день', 'near.loaf': 'вы были рядом в плохой день', 'near.built': 'вы вместе ставили избу', 'near.logs': 'вы вместе ставили избу', 'near.feed': 'вы вместе ставили избу', debt: f('был у вас в долгу', 'была у вас в долгу'), friend: f('ваш друг', 'ваша подруга'), winter: 'вы спорили за место вождя',
    ruled: 'вы были вождём', folk: 'строили по вашему почину', 'craft.smokehouse': f('ел из вашей коптильни', 'ела из вашей коптильни'), 'craft.loom': f('носит ваше полотно', 'носит ваше полотно'), 'craft.tavern': f('сидел в вашей корчме', 'сидела в вашей корчме'), hungry: 'помнит голодную зиму', sea: f('плавал с вами', 'плавала с вами'), 'dusk.shore': duskFirst(m) ? 'из первых лодок' : '', 'dusk.gone': f('жил далеко', 'жила далеко'), 'dusk.teach': f('ваш ученик', 'ваша ученица'), 'dusk.thanks': f('когда-то выручил вас', 'когда-то выручила вас') };
  if (k === 'dusk.blame') return `вы обвинили ${f('его', 'её')} зря`; return T[k] || '';
}
const DUSK_FOLK = {
  well: fa => `Про колодец ты ${fa('первый', 'первая')} сказал${fa('', 'а')}. Теперь каждый говорит, что это он придумал`, granary: (fa, fm) => `Амбар ${fa('выпросил', 'выпросила')} ты. Я был${fm('', 'а')} против. Хлеб в нём ем до сих пор`,
  drybarn: fa => `Овин стоит, где ты ${fa('показал', 'показала')}. Дождь, а мы молотим`, smokehouse: fa => `Дым от коптильни мне прямо в окно. Но рыба хорошая, спасибо тебе`, loom: (fa, fm) => `В ткацкой мы всю зиму смеялись. Без тебя сидели бы по углам`,
  workshop: fa => `Мастерскую ${fa('пробил', 'пробила')} ты. Топоры там точат, а спорят больше`, market: fa => `На торг теперь из трёх деревень едут. А ведь ты ${fa('один говорил', 'одна говорила')}, что приедут`, bridge: fa => `По твоему мосту хожу каждый день. Скрипит, но держит`,
  bath: (fa, fm) => `В твоей бане я ${fm('помирился', 'помирилась')} со всеми, с кем ${fm('ссорился', 'ссорилась')}` };
const DUSK_NEAR = {
  sit: (w, fa, fm, one) => one('sit', [`Когда у меня ${w}, ты ${fa('сел', 'села')} рядом и ${fa('молчал', 'молчала')}. Больше никто не догадался`, `Когда у меня ${w}, ты три дня не ${fa('уходил', 'уходила')}. Я и спасибо не ${fm('сказал', 'сказала')}`, `Когда у меня ${w}, ты ${fa('топил', 'топила')} мне печь. Сегодня я ${fm('затопил', 'затопила')} твою`]), dig: (w, fa) => `Когда у меня ${w}, ты ${fa('копал', 'копала')} со мной мёрзлую землю. Теперь моя очередь`,
  loaf: (w, fa) => `Когда у меня ${w}, ты ${fa('принёс', 'принесла')} хлеб. Я его до сих пор помню`, built: (w, fa) => `Мою избу мы ставили с тобой. Стоит`, logs: (w, fa) => `В моей избе три бревна твои. Я знаю какие`, feed: (w, fa) => `Ты ${fa('кормил', 'кормила')} тех, кто ставил мне избу. Каша была так себе, а изба хорошая`
};
const DUSK_FIRE = {
  foe: (it, { S, fa, fm, one }) => (it.st === 'done' ? ['good', `Мы не разговаривали ${S.tick - it.t0 >= 720 ? duskYrs(Math.floor((it.t - it.t0) / 360)) : 'с того самого спора'}. ${one('peace', [`А потом ты ${fa('пришёл', 'пришла')}`, `Ты ${fa('пришёл первый', 'пришла первой')}. Я бы не ${fm('смог', 'смогла')}`, 'И чего мы так долго'])}`] : it.how === 'no' ? ['bad', `Ты меня ${fa('звал', 'звала')}, а я не ${fm('пошёл', 'пошла')}. Вот, ${fm('пришёл', 'пришла')}`] : ['bad', `Ты ${fa('приходил', 'приходила')} мириться, а я ${fm('закрыл', 'закрыла')} дверь. Надо было открыть`]),
  word: (it, { fa, fm }) => (it.st === 'done' ? ['good', `Слово ты ${fa('сдержал', 'сдержала')} под самый конец. Но ${fa('сдержал', 'сдержала')}`] : ['bad', `Ты ${fa('обещал', 'обещала')} ${it.what}. Бог с ним, с обещанием`]),
  blame: (it, { fa, fm }) => (it.how === 'public' ? ['good', `Ты при всех ${fa('сказал', 'сказала')}, что я не ${fm('виноват', 'виновата')}. С того дня я хожу по улице прямо`] : it.st === 'done' ? ['', `Ты ${fa('знал', 'знала')}, что это не я. Жаль, что ${fa('сказал', 'сказала')} только мне`] : ['bad', `Это ${fm('был', 'была')} не я. Ты так и не ${fa('сказал', 'сказала')}`]),
  gone: (it, { fa }) => (it.st === 'done' ? ['good', `Ты ${fa('пришёл', 'пришла')} ко мне пешком, в такую даль. Теперь вот я`] : null),
  child: (it, { fa, fm, dad }) => (it.st !== 'done' ? null : it.how === 'roof' ? ['good', `Крышу я ${fm('переложил', 'переложила')}, ${dad.toLowerCase()}`] : it.how === 'praise' ? ['good', `Ты ${fa('сказал', 'сказала')}, что я всё делаю как надо. Я потом ${fm('ушёл', 'ушла')} за дом и долго не ${fm('выходил', 'выходила')}`] : it.how === 'yard' ? ['good', `Двор в порядке, ${dad.toLowerCase()}. Можешь не проверять`] : ['good', `Ты ${fa('боялся', 'боялась')} того же, что и я. Мне теперь легче`]),
  after: () => null, thanks: (it, { fa, fm }) => (it.st === 'done' ? ['good', `Ты ${fa('пришёл', 'пришла')} сказать спасибо, а я и не ${fm('помнил', 'помнила')} за что`] : null),
  shore: (it, { fa, fm, one }) => (it.st === 'done' && it.first ? ['good', it.rest <= 1 ? `Из первых лодок теперь ${fm('остался я один', 'осталась я одна')}` : one('shore', ['С первых лодок нас всё меньше. Я ещё подержусь', `Мы плыли в одну сторону. Ты и тут ${fa('успел', 'успела')} раньше`, `Кто первым прыгнул в воду, теперь решаю я. Ладно: ты`])] : it.st === 'done' ? ['good', `Я знаю, где стояли лодки. Ты мне ${fa('показал', 'показала')}`] : null),
  teach: (it, { fa }) => (it.st !== 'done' ? null : it.how === 'axe' ? ['good', 'Твой топор у меня. Я его никому не дам'] : ['good', `Ты ${fa('говорил', 'говорила')} „сойдёт“. Это была самая большая похвала`])
};
