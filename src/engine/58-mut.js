/* ---------- «Против вас»: somebody at home gathers people against the hero who is chief ---------- */
// Played by hand (2026-12-25): a hero who has become chief has a full barn, neighbours who are his friends, and nothing to
// fear. The world has its coups (61-monthly), but in a village that trusts its chief they hardly ever come, and when one
// came, it came as one card out of a clear sky. Now the most forceful man of the village (the world's own pretender,
// pretenderOf) goes from house to house before he speaks at the gathering, and the hero hears of it in time:
// - the village has a few people others look to (V); behind each stand those who will do as he does. Whose side each of
//   them is on is not known until the hero has sat at his table, and it is not known again after the rival has been there;
// - each of them wants one thing, and the world gives the cause: an empty chest, the chief's share, an old wrong, a
//   quarrel, a place beside him, fear, or only that nobody ever asked him;
// - the rival goes round as well, and now and then he knows where the hero was the night before: one of those who smile at
//   the hero carries his words (C.ear). He can be found out;
// - then all of them stand up, and each says why. Half of the voices is enough for the one who sits in the place.
// S.hero.mut = { t, at, st: 'road'|'meet'|'end', g, R, W, why, V: [{id, f, lvl, fake, know, want, foe, by, up, dn, seen, firm, ..}],
//   mine, his, ear, next, home, talk, ... , how: 'won'|'lost'|'peace'|'cast'|'ceded'|'off' }
// Everything here lives in the hero's own layer: no die of the world is thrown (dramaRoll), and a world without a hero, or
// with one who is no chief, is as before. The scenes are in 58-scenes-mut.js.
const MUT_DAYS = 32;            // from the first word of it to the gathering
const MUT_REST = 3, MUT_TURN = 6; // days at home after a talk; from one free evening to the next
const MUT_FIRST = 3, MUT_PACE = 6, MUT_PACE2 = 2; // the rival's first evening, and the days between two
const MUT_MAX = 5, MUT_MIN = 3; // people others look to
const MUT_RULED = 360;          // nobody rises against one who has only just begun
const MUT_CALM = 600;           // the first two years of a life in the game are quiet ones (stops-check): a village that rises then does it in one card, as before (58-will)
const MUT_AGAIN = 1260, MUT_SOON = 420; // and not again for some years; sooner, if he was let be and has not laid it down
const mutReady = S => S.tick - (S.hero.since || 0) >= MUT_CALM;
const mutOf = S => (S.hero && !S.hero.dead && S.hero.mut) || null;
const mutOn = S => { const C = mutOf(S); return !!C && C.st !== 'end'; };
const mutRoll = (S, C, k) => dramaRoll(S, `mut:${C.t}:${k}`);
const mutV = (C, id) => C.V.find(v => v.id === id) || null;
const mutN = v => 1 + v.f.length;
const mutVotes = n => `${n} ${pl(n, 'голос', 'голоса', 'голосов')}`;
// where he stands, in words; null — the hero does not know
function mutLvl(S, C, v, l) {
  const R = personOf(S, C.R) || { name: '?' }, m = personOf(S, v.id) || {};
  return l == null ? 'неизвестно, за кого' : l === 2 ? 'твёрдо за вас' : l === 1 ? 'за вас, но может передумать' : l === 0 ? `ещё не ${fem(m, 'решил', 'решила')}` : l === -1 ? `склоняется к ${nameCase(R, 'dative')}` : `твёрдо за ${nameCase(R, 'accusative')}`;
}
const mutKnow = v => (v.know ? v.know.l : null);
const mutSee = (S, v) => { v.know = { l: v.fake ?? v.lvl, t: S.tick }; }; // what the hero is told: the one who carries his words lies
// others who go where he goes: «и ещё Ист, Мира»
const mutTail = (S, v) => { const L = v.f.map(id => personOf(S, id)).filter(Boolean).map(p => p.name); return !L.length ? '' : L.length > 2 ? `и ещё ${L.length} ${pl(L.length, 'человек', 'человека', 'человек')}` : `и ещё ${L.join(' и ')}`; };

/* --- whether it can begin: who would rise, and who would be asked --- */
function mutFolk(S, g, a, R) {
  const all = g.members.map(id => S._a.get(id)).filter(m => m && m.age >= 16 && !unfree(m)), mine = all.filter(m => m === a || kin(m, a) && m !== R), his = all.filter(m => !mine.includes(m) && (m === R || kin(m, R)));
  const rest = all.filter(m => !mine.includes(m) && !his.includes(m)).sort((x, y) => (y.status || 0) - (x.status || 0) || x.id - y.id), top = rest.slice(0, MUT_MAX), V = top.map(m => ({ m, f: [] }));
  for (const m of rest.slice(MUT_MAX)) { const w = v => (m.trust[v.m.id] || 0) + (kin(m, v.m) ? 1 : 0) + bondW(m, v.m) - v.f.length * 0.25; V.slice().sort((x, y) => w(y) - w(x) || x.m.id - y.m.id)[0].f.push(m); }
  return { all, mine, his, V };
}
function mutCan(S, ch) {
  const a = heroDeciding(S), g = a && a.group && S._g.get(a.group), H = S.hero;
  if (!g || g.dead || !g.home || g.leader !== a.id || mutOn(S) || hgrOn(S) || elderOn(S) || tableOn(S) || a.visit || awayOf(S, a)) return null;
  if (S.tick < (g.coupCool || 0) || H.mut && S.tick - H.mut.end < (H.mut.heart === 0 ? MUT_SOON : MUT_AGAIN) || S.wars.some(w => w.att === g.id || w.def === g.id) || (g.sick || 0) > 0) return null;
  const R = ch || pretenderOf(S, g.members.map(id => S._a.get(id)).filter(m => m && m !== a && !kin(m, a) && m.age >= 18));
  if (!R || R.ambition <= 0.4 || kin(R, a) || awayOf(S, R)) return null;
  const F = mutFolk(S, g, a, R); if (F.V.length < MUT_MIN || F.mine.length * 2 >= F.all.length || F.his.length * 2 >= F.all.length) return null;
  return { a, g, R, ...F };
}
// how much there is against him: nothing of it is made up for the story
function mutHeat(S, k) {
  const { a, g, R } = k, cur = g.members.map(id => S._a.get(id)).filter(m => m && m !== a), sup = supportOf(S, a, R, cur), need = Math.min(1, coupNeed(S, g, a, R, cur).need), B = bondOf(R, a);
  return 0.25 * R.ambition + 0.5 * Math.min(1, sup.length / Math.max(1, cur.length - 1) / need) + 0.8 * Math.max(0, g.take - 0.12) + 0.3 * avg(cur, m => m.res) + (B && BOND_W[B[0]] < 0 ? 0.12 : 0) + (barnRich(g) ? 0.08 : 0) - 0.35 * (avg(cur, m => m.trust[a.id] || 0) - 0.5);
}
// why he does it, in his own words and in numbers
function mutMotive(S, k) {
  const { a, g, R } = k, B = bondOf(R, a), n = g.members.length, C = S.hero.crown;
  if (C && C.L === R.id || (R.bio || []).some(b => b[1] === 'deposed')) return 'ex';
  if (B && BOND_W[B[0]] < 0 && B[3] && B[0] === 'enemy') return 'feud';
  if (g.treasury < n) return 'hunger';
  if (g.take > 0.22) return 'take';
  return barnRich(g) ? 'full' : 'young';
}
// what each of them wants, by the world: two of them seldom want the same
function mutWants(S, C, k, V) {
  const { a, g, R } = k, used = {}, n = g.members.length, D = C.V;
  const cand = v => {
    const m = S._a.get(v.id), B = bondOf(m, a), t = m.trust[a.id] || 0, foe = D.filter(w => w !== v).map(w => [w, bondOf(m, S._a.get(w.id))]).filter(([, b]) => b && BOND_W[b[0]] < 0)[0];
    return [
      m.wealth < 3.5 && g.treasury > n * 1.5 ? ['bread', 3.2 - m.wealth * 0.3] : null,
      B && BOND_W[B[0]] < 0 && B[3] ? ['grudge', 4] : null,
      foe ? ['quarrel', 2.9, foe[0].id] : null,
      g.take > 0.14 && (S.hero.share || 'mid') !== 'low' ? ['share', 1.7 + g.take * 2] : null,
      ['seat', 0.7 + m.ambition * 1.9], ['fear', 1.1 + (1 - m.ambition) * 0.9 + (R.coop < 0.4 ? 0.3 : 0)], ['far', 1.9 + (0.4 - t) * 1.5 - (B ? 1 : 0)], ['why', 1.5]
    ].filter(Boolean);
  };
  for (const v of V) { const c = cand(v).map(x => [x[0], x[1] - (used[x[0]] || 0) * 3 + mutRoll(S, C, `want:${v.id}:${x[0]}`) * 0.9, x[2]]).sort((x, y) => y[1] - x[1])[0]; used[c[0]] = (used[c[0]] || 0) + 1; v.want = c[0]; if (c[2]) v.foe = c[2]; else delete v.foe; }
}
const mutCount = C => { const s = f => C.V.filter(f).reduce((n, v) => n + mutN(v), 0), me = C.mine.length, R = C.his.length; return { me: me + s(v => mutKnow(v) > 0), R: R + s(v => mutKnow(v) != null && mutKnow(v) < 0), und: s(v => mutKnow(v) === 0), no: s(v => mutKnow(v) == null), of: me + R + s(() => true), tme: me + s(v => v.lvl > 0), tR: R + s(v => v.lvl < 0) }; };
function mutBegin(S, k, how) {
  const { a, g, R } = k, H = S.hero, was = H.mut;
  const C = H.mut = { t: S.tick, at: S.tick + MUT_DAYS, st: 'road', g: g.id, R: R.id, V: [], mine: k.mine.map(m => m.id), his: k.his.map(m => m.id), n: 0, m: 0, seats: [], sorry: [], nth: was ? (was.nth || 1) + 1 : 1, how0: how || '' };
  C.why = mutMotive(S, k);
  const lean = m => leanOf(S, a, R, m);
  C.V = k.V.map(v => ({ id: v.m.id, f: v.f.map(m => m.id), lvl: 0, s: Math.round(lean(v.m) * 100) / 100, by: [] }));
  // he has been at it for some weeks: those who lean to him most have heard him already. A chief the village trusts begins
  // no worse than even, one it is tired of begins behind; nobody has won before the first word is said
  const L = C.V.slice().sort((x, y) => y.s - x.s || x.id - y.id), ms = avg(L, v => v.s), up = ms < -0.9 ? 0 : -1;
  for (const v of L) v.lvl = v.s > 0.35 ? -2 : v.s > -0.1 ? -1 : v.s < -0.75 ? 1 : 0;
  const half = () => mutCount(C).of / 2; let i = 0;
  while (mutCount(C).tme - mutCount(C).tR > up && i < L.length) { const v = L[i++]; if (v.lvl >= 0) v.lvl = v.lvl > 0 && mutCount(C).tme - mutCount(C).tR - mutN(v) <= up ? 0 : -1; }
  for (const v of L.slice().reverse()) if (mutCount(C).tR > half() - 1 && v.lvl < 0) v.lvl = 0;
  if (!C.V.some(v => v.lvl < 0) && L[0]) L[0].lvl = C.his.length + mutN(L[0]) < half() ? -1 : 0;
  mutWants(S, C, k, C.V);
  for (const v of C.V) if (v.lvl < 0) v.by.push({ t: S.tick - 9, ...mutWay(S, C, v, R) });
  // one of them smiles at the hero and carries his words to the rival
  const E = C.V.filter(v => v.lvl < 0 && v.want !== 'grudge').sort((x, y) => (S._a.get(y.id).trust[a.id] || 0) - (S._a.get(x.id).trust[a.id] || 0) || x.id - y.id)[0];
  if (E && C.V.length >= 4 && mutRoll(S, C, 'ear') < 0.75) { C.ear = E.id; E.fake = 1; }
  // the first days two of them come by themselves and say that they are for him; the one who lies is one of the two
  for (const v of C.V) if (v.id === C.ear || v === L[L.length - 1] && v.lvl >= 0) { if (v.id !== C.ear) v.lvl = 1; v.came = 1; mutSee(S, v); }
  // who tells the hero: the one who trusts him most and is no kinsman of the rival
  const W = g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.age >= 14 && !C.his.includes(m.id) && m.id !== C.ear && (mutV(C, m.id) || { lvl: 1 }).lvl > -1).sort((x, y) => (y.id === a.spouse) - (x.id === a.spouse) || (y.trust[a.id] || 0) - (x.trust[a.id] || 0) || x.id - y.id)[0];
  C.W = W ? W.id : null; C.home = S.tick + 1; C.step = 'sign'; mutPlan(S, C, MUT_FIRST);
  const ev = note(S, 'plan', `${R.name} собирает в «${g.name}» людей против ${nameCase(a, 'genitive')}`, g.home.x, g.home.y, g.hue, { who: [R.id, a.id], gs: [g.id], why: MUT_WHY[C.why](S, k) }); C.ev = ev && ev.id;
  bio(S, R, 'plan', `Собирает людей против вождя «${g.name}» ${nameCase(a, 'genitive')}`, C.ev);
  if (!bondOf(R, a)) bond(S, R, a, 'rival', `${fem(a, 'сидит', 'сидит')} на месте, на котором хочу сидеть я`, 0.4, false, C.ev);
  return C;
}
const mutTake = g => `${Math.round(g.take * 100)} %`;
const MUT_WHY = {
  ex: (S, k) => `${fem(k.R, 'был', 'была')} вождём раньше и хочет вернуть место`, feud: (S, k) => `давняя вражда: «${(bondOf(k.R, k.a) || [])[3] || 'счёты'}»`,
  hunger: (S, k) => `в общем запасе ${measN(yardNum(k.g.treasury))} на ${crownEat(k.g)}`, take: (S, k) => `вождь берёт себе ${mutTake(k.g)} урожая`,
  full: (S, k) => `в общем запасе ${measN(yardNum(k.g.treasury))}, а решает один человек`, young: (S, k) => `${fem(k.R, 'сам', 'сама')} хочет быть вождём` };

/* --- the rival's evenings --- */
const MUT_HIT = { bread: 'grain', share: 'low', seat: 'seat', fear: 'threat' };
function mutPlan(S, C, days) {
  const w = v => (v.lvl === 0 ? 3 : v.lvl === 1 ? 2.8 : v.lvl === 2 ? 1.3 : v.lvl === -1 ? 1.3 : 0) + (mutN(v) - 1) * 0.5 - v.by.length * 0.6 + mutRoll(S, C, `go:${v.id}:${C.m}`) * 1.6 - (v.id === C.last || v.id === C.ear ? 3 : 0);
  const v = C.V.filter(x => S._a.has(x.id) && !x.mask).sort((x, y) => w(y) - w(x) || x.id - y.id)[0]; if (!v) { C.next = null; return; } // (he who is thought to be won is not visited)
  const at = S.tick + (days ?? MUT_PACE + Math.round(mutRoll(S, C, `pace:${C.m}`) * MUT_PACE2)); C.next = at < C.at - 1 ? { id: v.id, at } : null;
}
// the one who carries the hero's words has told him where the hero was: he goes there the next evening
function mutTrail(S, C, v) { if (C.ear == null || C.mute || v.id === C.ear || v.mask || S.tick + 2 >= C.at || mutRoll(S, C, `trail:${C.n}`) > 0.7) return; C.after = v.id; C.next = { id: v.id, at: S.tick + 2 }; }
// what he says there: bread, a smaller share, the place beside him, a threat — or what is true and unpleasant about the hero
function mutWay(S, C, v, R) {
  const had = k => v.by.some(b => b.w === k), h = MUT_HIT[v.want], a = S._a.get(S.hero.id), g = S._g.get(C.g);
  const can = { grain: R.wealth > 9, low: g.take > 0.12, seat: true, threat: R.coop < 0.75 }, r = mutRoll(S, C, `way:${v.id}:${v.by.length}`);
  if (h && can[h] && !had(h) && r < 0.55) return h === 'grain' ? { w: 'grain', v: Math.round(clamp(R.wealth * 0.25, 2, 6)) } : { w: h, n: h === 'threat' ? (C.thr = (C.thr ?? -1) + 1) : undefined };
  const T = [['seat', had('seat') ? 0 : 0.5], ['low', had('low') || !can.low ? 0 : 0.5], ['threat', had('threat') || !can.threat ? 0 : 0.15 + 0.35 * (1 - R.coop)], ['talk', 0.5]], sum = T.reduce((s, x) => s + x[1], 0); let q = mutRoll(S, C, `way2:${v.id}:${v.by.length}`) * sum;
  for (const x of T) { q -= x[1]; if (q <= 0 && x[1]) return x[0] === 'threat' ? { w: 'threat', n: C.thr = (C.thr ?? -1) + 1 } : { w: x[0] }; }
  return { w: 'talk' };
}
const MUT_THREAT = ['Я запоминаю, кто где стоял', 'Вождь сменится, а жить тебе здесь', 'Крыша у тебя сухая. Жалко будет'];
const mutTalkOf = (S, C) => { const g = S._g.get(C.g), a = S._a.get(S.hero.id); return (a.oathsBroken || 0) > 0 ? 'Слово вождя у нас теперь ничего не весит' : barnRich(g) ? 'Амбар полный, а ключ у одного' : g.treasury < g.members.length ? 'При хорошем вожде запас к весне не кончается' : 'Один человек решает за всех. Кто его просил?'; };
function mutHeard(S, C, v, b) {
  const R = personOf(S, C.R), m = personOf(S, v.id), said = fem(R, 'сказал', 'сказала'), prom = fem(R, 'обещал', 'обещала');
  return b.w === 'grain' ? `${R.name} ${fem(R, 'принёс', 'принесла')} сюда ${fmtM(b.v)} зерна` : b.w === 'low' ? `${R.name} ${prom}: при ${fem(R, 'нём', 'ней')} вождь будет брать вдвое меньше` : b.w === 'seat' ? `${R.name} ${prom} ${nameCase(m, 'dative')} место рядом с собой`
    : b.w === 'threat' ? `${R.name} ${said} здесь: «${MUT_THREAT[(b.n || 0) % MUT_THREAT.length]}»` : `${R.name} ${said} здесь: «${mutTalkOf(S, C)}»`;
}
const mutLine = (S, text, why, o) => heroLife(S, 'word', text, { you: text, why, ...o }); // a line on the screen, never a stop
function mutCame(S, C, v) {
  const R = S._a.get(C.R), m = S._a.get(v.id), g = S._g.get(C.g), b = { t: S.tick, ...mutWay(S, C, v, R) }, was = v.lvl; if (!m || !R) return;
  v.by.push(b); C.last = v.id; C.m++;
  if (C.after === v.id) { C.trail = (C.trail || 0) + 1; delete C.after; }
  if (b.w === 'grain') { const x = Math.min(b.v, R.wealth); R.wealth -= x; m.wealth += x; }
  const hold = v.firm || v.shield && b.w === 'threat' || was === 2 && mutRoll(S, C, `hold:${v.id}:${v.by.length}`) < 0.5, hit = MUT_HIT[v.want] === b.w && was < 2 && !v.done;
  if (!hold && !v.mask) { v.lvl = Math.max(-2, was - (hit ? 2 : 1)); if (v.lvl < 0) v.dn = `R.${b.w}`; }
  const at = `${R.name} вечером ${fem(R, 'заходил', 'заходила')} к ${nameCase(m, 'dative')}`, sure = was >= 1 && v.fake === undefined && v.know && v.know.l > 0;
  // a friend comes and tells; of the others the hero only sees the light in the window
  if (sure) { b.known = 1; mutSee(S, v); mutLine(S, v.lvl >= 1 ? `${at}, но ${m.name} ${fem(m, 'остался', 'осталась')} за вас` : `${at}. Теперь ${m.name} ${mutLvl(S, C, v, v.lvl)}`, `${m.name} ${fem(m, 'сам пришёл', 'сама пришла')} и ${fem(m, 'рассказал', 'рассказала')}. ${mutHeard(S, C, v, b)}`, { who: [R.id, m.id], gs: [g.id], x: g.home.x, y: g.home.y }); }
  else if (v.fake !== undefined) mutLine(S, `${at}`, `${m.name} говорит, что ${nameCase(R, 'accusative')} ${fem(m, 'выставил', 'выставила')} за дверь`, { who: [R.id, m.id], gs: [g.id], x: g.home.x, y: g.home.y });
  else { v.know = null; mutLine(S, `${at}. О чём говорили, неизвестно`, `Теперь снова непонятно, за кого ${m.name}. Узнать можно, если зайти ${fem(m, 'к нему', 'к ней')} самому`, { who: [R.id, m.id], gs: [g.id], x: g.home.x, y: g.home.y }); }
}
// what is said of a person before the hero has been there: it tells whom to visit first
function mutRumor(S, C, v) {
  const m = S._a.get(v.id), f = v.foe && personOf(S, v.foe), he = fem(m, 'он', 'она');
  return { bread: 'Говорят, в доме почти не осталось хлеба', share: 'Говорят, считает, сколько мешков берёт себе вождь', grudge: 'Помнит на вас обиду', quarrel: f ? `В ссоре с ${nameCase(f, 'instrumental')}` : 'С кем-то в ссоре', seat: `Говорят, ${fem(m, 'ему', 'ей')} мало быть просто соседом`, fear: 'Последние дни закрывает ставни засветло', far: `Вы с ${fem(m, 'ним', 'ней')} почти не говорили`, why: `${ucFirst(he)} спрашивает всех, чем один вождь лучше другого` }[v.want] || '';
}
function mutHint(S, C, v) {
  const R = personOf(S, C.R), last = v.by[v.by.length - 1];
  if (v.out) return `Говорил${fem(personOf(S, v.id) || {}, '', 'а')}, что за вас, а ${fem(personOf(S, v.id) || {}, 'был', 'была')} за ${nameCase(R, 'accusative')}`;
  if (v.came && v.seen === undefined && !(last && last.known)) { const m = personOf(S, v.id); return `${fem(m, 'Сам пришёл и сказал', 'Сама пришла и сказала')}, что ${fem(m, 'он', 'она')} за вас`; }
  if (v.mask) return `${ucFirst(nameCase(R, 'dative'))} говорит, что за ${fem(R, 'него', 'неё')}`;
  return last && last.known ? mutHeard(S, C, v, last) : v.seen === undefined ? mutRumor(S, C, v) : last && last.t > v.seen ? `После вас сюда ${fem(R, 'заходил', 'заходила')} ${R.name}` : 'После вас сюда никто не заходил';
}

/* --- he was let be, and lives three doors away: what he has in mind shows in half a year --- */
// Whether he has laid it down hangs on what he is like and on what is between them by then (thrown once); the player sees a
// line, not a card, and if he has not, the next time comes sooner
function mutLater(S, C, a, g) {
  if (C.how !== 'won' && C.how !== 'peace' || C.heart !== undefined || S.tick - C.end < 170) return;
  const R = S._a.get(C.R); if (!R || R.group !== g.id || C.fate === 'fine') { C.heart = 1; return; }
  C.heart = mutRoll(S, C, 'heart') < clamp(0.25 + 0.4 * R.coop + 0.5 * (R.trust[a.id] || 0) - 0.2 * R.ambition + (R.patron === a.id ? 0.15 : 0), 0.1, 0.9) ? 1 : 0;
  if (C.heart) { bump(R, a, 0.2); if (!bondOf(R, a)) bond(S, R, a, 'friend', `${fem(a, 'мог', 'могла')} выгнать меня и не ${fem(a, 'стал', 'стала')}`, 0.5); mutLine(S, `У колодца опять заговорили о новом вожде. ${R.name} ${fem(R, 'сказал', 'сказала')}: «Я это уже проходил${fem(R, '', 'а')}. Хватит»`, `После схода вы оставили ${nameCase(R, 'accusative')} в деревне, и ${fem(R, 'он', 'она')} этого не ${fem(R, 'забыл', 'забыла')}`, { who: [R.id], gs: [g.id], x: g.home.x, y: g.home.y }); }
  else mutLine(S, `У ${nameCase(R, 'genitive')} опять до ночи горит огонь, и говорят там тихо`, `После схода вы оставили ${nameCase(R, 'accusative')} в деревне. Похоже, ${fem(R, 'он', 'она')} не ${fem(R, 'успокоился', 'успокоилась')}`, { who: [R.id], gs: [g.id], x: g.home.x, y: g.home.y });
}

/* --- every day --- */
const mutLeft = (S, C) => { const d = C.at - Math.max(S.tick, C.home); return d < 2 ? 0 : 1 + Math.floor((d - 2) / MUT_TURN); }; // the evening before the gathering is too late to go anywhere
function mutStop(S, C, how, text, why) { C.st = 'end'; C.end = S.tick; C.how = how; if (text) heroLife(S, 'word', text, { you: text, why, who: [C.R], gs: [C.g] }); }
function mutDay(S) {
  const H = S.hero, a = heroDeciding(S); if (!a) return;
  const g = a.group && S._g.get(a.group), chief = !!g && !g.dead && g.leader === a.id, C = H.mut;
  if (!C || C.st === 'end') {
    if (C && chief && g.id === C.g) mutLater(S, C, a, g);
    if (chief && S.tick % 30 === 17 && mutReady(S) && S.tick - (H.ledT ?? S.tick) >= MUT_RULED) { const k = mutCan(S); if (k && dramaRoll(S, `mut:begin:${S.tick}`) < clamp(0.03 + 0.16 * (mutHeat(S, k) - 0.35), 0.012, 0.12)) mutBegin(S, k); }
    return;
  }
  const R = S._a.get(C.R);
  if (!chief || g.id !== C.g) { mutStop(S, C, 'off'); return; }
  if (!R || R.group !== g.id) { const p = personOf(S, C.R) || { name: 'Соперник' }; mutStop(S, C, 'off', R ? `${p.name} больше не живёт в деревне: место вождя у вас никто не оспаривает` : `${fem(p, 'Умер', 'Умерла')} ${p.name}: место вождя у вас больше никто не оспаривает`, 'Люди, которых звали против вас, расходятся по своим делам'); return; }
  const here = id => { const m = S._a.get(id); return m && m.group === g.id && !unfree(m); };
  C.mine = C.mine.filter(here); C.his = C.his.filter(here);
  for (const v of C.V.slice()) { v.f = v.f.filter(here); if (!here(v.id)) { C.V.splice(C.V.indexOf(v), 1); if (C.ear === v.id) C.ear = null; if (C.talk === v.id) C.talk = null; for (const id of v.f) { const w = C.V.slice().sort((x, y) => (S._a.get(id).trust[y.id] || 0) - (S._a.get(id).trust[x.id] || 0) || x.id - y.id)[0]; if (w) w.f.push(id); } } }
  if (!C.V.length) { mutStop(S, C, 'off', 'Сход не соберётся: спрашивать больше некого', ''); return; }
  if (C.st !== 'road' || C.step === 'sign' && S.tick - C.t < 12) return;
  if (C.next && S.tick >= C.next.at) { const v = mutV(C, C.next.id); if (v && !v.mask && !awayOf(S, R)) { if (C.talk !== v.id) { mutCame(S, C, v); mutPlan(S, C); } else C.next.at = S.tick + 2; } else mutPlan(S, C); }
  if (S.tick >= C.at && !C.talk) { C.st = 'meet'; C.step = 'meet'; }
}

/* --- the hero's evenings: orders from «Моё дело», the same as on the card --- */
function mutWhyNot(S, C, v) {
  const a = S._a.get(S.hero.id), away = awayOf(S, a);
  if (C.st !== 'road') return 'сход уже собрался'; if (C.step === 'sign') return 'сначала дослушайте того, кто пришёл'; if (away) return `вы сами ${away}`; if (C.talk) return 'вы уже идёте в гости';
  if (C.at - S.tick < 2) return 'сход уже завтра'; if (S.tick < C.home) return `следующий свободный вечер через ${elderDays(C.home - S.tick)}`;
  if (v && awayOf(S, S._a.get(v.id))) return `${personOf(S, v.id).name} сейчас ${awayOf(S, S._a.get(v.id))}`;
  if (v && v.id === C.lastMe) return `вы только что оттуда, дайте ${nameCase(personOf(S, v.id), 'dative')} подумать`;
  return '';
}
function mutCmd(S, o) {
  const a = S._a.get(o.by), C = mutOf(S); if (!a || !deciding(S, a)) return { ok: false, why: 'по дворам ходит сам герой' };
  if (!C || C.st !== 'road') return { ok: false, why: 'сейчас это ни к чему' };
  if (o.to === C.R) { if (C.faced) return { ok: false, why: 'этот разговор уже был' }; const no = mutWhyNot(S, C); if (no) return { ok: false, why: no }; C.talk = C.R; return { ok: true, said: `Вечером вы идёте к ${nameCase(S._a.get(C.R), 'dative')}` }; }
  const v = mutV(C, o.to); if (!v) return { ok: false, why: 'сейчас туда идти незачем' };
  const no = mutWhyNot(S, C, v); if (no) return { ok: false, why: no };
  C.talk = v.id; C.n++; return { ok: true, said: `Вечером вы идёте к ${nameCase(S._a.get(v.id), 'dative')}` };
}

/* --- they stand up --- */
function mutVote(S, C) {
  const a = S._a.get(S.hero.id), R = S._a.get(C.R), T = { me: C.mine.length, R: C.his.length };
  for (const v of C.V) {
    const m = S._a.get(v.id); let s;
    if (v.mask) { s = mutRoll(S, C, `mask:${v.id}`) < 0.75 ? 1 : -1; v.up = 'mask'; if (s < 0) v.dn = 'maskNo'; }
    else if (v.lvl) s = v.lvl > 0 ? 1 : -1; else { s = mutRoll(S, C, `vote:${v.id}`) < clamp(0.33 + 0.35 * ((m.trust[a.id] || 0) - (m.trust[R.id] || 0)) + 0.03 * Math.min(5, C.n), 0.15, 0.7) ? 1 : -1; v.late = 1; if (s > 0) v.up = 'late'; else v.dn = 'R.late'; }
    v.side = s; if (s > 0) T.me += mutN(v); else T.R += mutN(v);
  }
  C.res = [T.me, T.R]; return T.me >= T.R;
}
const MUT_SAY = {
  bread: 'Дома есть хлеб. Больше мне сказать нечего', breadOwn: 'Мне отдали своё, а не общее', breadWord: 'Мне обещали хлеба. Подожду', breadNo: 'Меня попросили потерпеть. Я долго терпел{?|а}',
  share: 'Долю убавили. Я считал{?|а}', shareWord: 'Мне объяснили, куда уходит зерно. Сошлось', shareNo: 'Я считаю мешки. Их слишком много', shareAll: 'Долю убавили всем, не только мне',
  sorry: 'Мы своё обговорили', sorryAll: 'Передо мной извинились при всех. Этого хватит', sorryPaid: 'За старое мне заплатили', grudge: 'Я ничего не забыл{?|а}',
  quarrel: 'Когда меня обидели, вождь был на моей стороне', quarrelNo: 'Когда меня обидели, вождь был не на моей стороне', peace: 'Нас помирили. До этого никто не пробовал', peaceNo: 'Лучше бы нас не мирили',
  seat: 'Вдвоём решать легче', seatJob: 'Мне дали дело, и я его делаю', seatNo: 'Мне сказали, что места за это не дают. Вот я и не даю', seat2: 'Мне обещали место. А потом я узнал{?|а}, что не только мне',
  shield: 'У моего дома ночевали не его люди. А ваши', wit: 'Меня пугали. Теперь я это сказал{?|а}, и мне легче', fear: 'Мне здесь жить', mask: 'Я говорил{?|а} одно, а думал{?|а} другое', maskNo: 'Я уже сам{?|а} не знаю, кому врал{?|а}',
  far: 'Ко мне зашли и спросили. В первый раз', farHelp: 'Мне никто никогда не помогал с дровами. А вождь помог{h?|ла}', farNo: 'Обо мне вспомнили, когда понадобился голос', why: 'Мне ответили честно', whyNo: 'На простой вопрос мне ответили длинно',
  again: 'Мы ещё раз поговорили', gift: 'Мне помогли, когда можно было не помогать', ear: 'Я и так всегда был{?|а} на этой стороне', earOut: 'Меня поймали. Что теперь скрывать', late: 'Пусть остаётся как есть. К этому хотя бы привыкли', barn: 'Я видел{?|а} амбар. Всё на месте', first: 'Если уж {S} за, то и я', count: 'Обещали одно, а вышло другое', turn: 'Я сначала думал{?|а} иначе',
  'R.grain': 'Когда у меня было пусто, хлеб принёс{R?|ла} {R}', 'R.low': 'Пусть вождь берёт меньше', 'R.seat': 'Мне предложили место, а не слова', 'R.threat': 'Мне здесь жить', 'R.talk': 'Пора попробовать другого', 'R.late': 'Не знаю. Пусть будет что-то новое', 'R.start': 'Я говорил{?|а} это и раньше', start: 'Мне нечего менять', start1: 'Пока всё идёт как надо', start2: 'Нового вождя ещё учить надо. А этот уже есть', start3: 'Плохого мне здесь не делали'
};
function mutSaid(S, C, v) {
  const m = personOf(S, v.id), R = personOf(S, C.R), a = personOf(S, S.hero.id), w = v.id === C.ear && v.side < 0 ? 'ear' : v.side > 0 ? v.up || ['start', 'start1', 'start2', 'start3'][C.V.filter(q => !q.up).indexOf(v) % 4] : v.dn || 'R.start', t = MUT_SAY[w] || MUT_SAY[v.side > 0 ? 'start' : 'R.start'];
  const sexed = (x, who, p, q) => fem(who === 'R' ? R : who === 'h' ? a : m, p, q);
  return t.replace(/\{(R|h)?\?([^|}]*)\|([^}]*)\}/g, sexed).replace('{R}', R.name).replace('{S}', (personOf(S, C.S) || {}).name || fem(a, 'он', 'она'));
}
// who stood where, for the page: the people rise one by one, and the count comes last (49-mut)
function mutSides(S) {
  const C = S.hero && S.hero.mut; if (!C || !C.res || S.tick - (C.voted ?? -99) > 12) return null;
  const a = personOf(S, S.hero.id), R = personOf(S, C.R), row = v => ({ id: v.id, name: (personOf(S, v.id) || {}).name || '?', n: mutN(v), side: v.side, say: mutSaid(S, C, v), ...((v.id === C.ear || v.fake !== undefined) && v.side < 0 && { lied: `Вам ${fem(personOf(S, v.id) || {}, 'говорил', 'говорила')}, что за вас` }) });
  // first those whose choice was known, then the doubtful ones: the count hangs till the last of them
  const V = C.V.slice().sort((x, y) => (x.late ? 1 : 0) - (y.late ? 1 : 0) || Math.abs(y.lvl) - Math.abs(x.lvl) || x.id - y.id).map(row);
  return { t: C.voted, fresh: S.tick - C.voted <= 1 && (C.st !== 'end' || C.how === 'lost'), me: C.res[0], R: C.res[1], win: C.res[0] >= C.res[1], base: [C.mine.length, C.his.length], hero: a.name, him: R.name, himId: C.R, himAcc: nameCase(R, 'accusative'), rows: V };
}
function mutWon(S, C) {
  const a = S._a.get(S.hero.id), R = S._a.get(C.R), g = S._g.get(C.g); g.coupCool = Math.max(g.coupCool || 0, S.tick + 900); a.status = (a.status || 0) + 1.5; a.rep = clamp((a.rep || 0) + 0.05, -1, 1);
  const ev = log(S, 'state', `Сход в «${g.name}» оставляет вождём ${nameCase(a, 'accusative')}`, g.home.x, g.home.y, g.hue, { who: [a.id, R.id, ...C.V.map(v => v.id)], gs: [g.id], why: `${R.name} ${fem(R, 'просил', 'просила')} выбрать другого; голосов ${C.res[0]} против ${C.res[1]}`, causes: [C.ev].filter(Boolean) });
  C.evEnd = ev && ev.id; bio(S, a, 'arc', `Удерживает место вождя «${g.name}»: ${C.res[0]} против ${C.res[1]}`, C.evEnd); C.step = 'won';
}
function mutLost(S, C) {
  const a = S._a.get(S.hero.id), R = S._a.get(C.R), g = S._g.get(C.g), cur = g.members.map(id => S._a.get(id)).filter(m => m && m !== a), ids = new Set([...C.his, ...C.V.filter(v => v.side < 0).flatMap(v => [v.id, ...v.f])]);
  C.st = 'end'; C.end = S.tick; C.how = 'lost'; C.step = 'lost';
  coup(S, g, a, R, cur.filter(m => ids.has(m.id) && m !== R), cur, `На сходе за ${nameCase(R, 'accusative')} встали ${C.res[1]}, за ${nameCase(a, 'accusative')} ${C.res[0]}.`);
}
// those who stood for him at the gathering he lost, while it is fresh (58-fall); null — there was none
function mutFor(S, g) { const C = S.hero && S.hero.mut; return C && C.how === 'lost' && C.res && C.g === g.id && S.tick - C.end <= 40 ? new Set([...C.mine, ...C.V.filter(v => v.side > 0).flatMap(v => [v.id, ...v.f])]) : null; }
// a word under a face on the stage while it goes on
function mutWord(S, id) {
  const C = mutOf(S); if (!C || C.st === 'end' && !(C.voted !== undefined && S.tick - C.voted < 12)) return null; if (id === C.R) return { label: 'ваш соперник', tone: 'bad' };
  const v = C.V.find(x => x.id === id); if (!v) return C.his.includes(id) ? { label: `родня ${nameCase(personOf(S, C.R), 'genitive')}`, tone: 'bad' } : null;
  const R = personOf(S, C.R), l = v.side !== undefined ? v.side * 2 : mutKnow(v);
  return { label: l == null ? 'неизвестно, за кого' : l > 1 ? 'за вас' : l > 0 ? 'скорее за вас' : l < -1 ? `за ${nameCase(R, 'accusative')}` : l < 0 ? `скорее за ${nameCase(R, 'accusative')}` : 'думает, за кого встать', tone: l == null || !l ? 'neutral' : l > 0 ? 'good' : 'bad', ...(l != null && { rank: l }) };
}
// the choice of the evening is a choice of people: whose face stands beside the answer (49-mut)
function mutGoFace(S, id, k) { const sc = S.scenes && S.scenes.open.find(x => x.id === id && x.key === 'mut.go'), C = mutOf(S); if (!sc || !C) return null; if (k === 'g') return { id: C.R, tone: '' }; const t = sc.c.to['abcde'.indexOf(k)], v = t && mutV(C, t.id), l = v ? mutKnow(v) : null; return v ? { id: v.id, tone: l == null || !l ? '' : l > 0 ? 'good' : 'bad' } : null; }
const mutCircle = S => { const C = mutOf(S); return C ? [C.R, ...C.V.map(v => v.id)] : []; };

/* --- «Моё дело» --- */
function mutAim(S, a, g, out, push) {
  const C = mutOf(S), R = S._a.get(C.R), n = mutCount(C), left = Math.max(0, C.at - S.tick), lf = mutLeft(S, C), no = mutWhyNot(S, C);
  out.goal = `Остаться вождём: ${R.name} собирает людей против вас`;
  out.block = `Сейчас: ${C.st === 'meet' ? 'сход собрался' : `до схода ${elderDays(left)}`}. За вас точно ${n.me} из ${n.of}, за ${nameCase(R, 'accusative')} точно ${n.R}${n.und ? `, не ${pl(n.und, 'решил', 'решили', 'решили')} ${n.und}` : ''}${n.no ? `, про ${n.no === 1 ? 'одного' : n.no} неизвестно` : ''}. Если голосов будет поровну, вы останетесь.${C.st === 'road' && C.step !== 'sign' ? lf ? ` ${no && C.home > S.tick ? `Свободный вечер через ${elderDays(C.home - S.tick)}. Потом успеете` : 'Успеете'} зайти к людям ещё ${lf} ${pl(lf, 'раз', 'раза', 'раз')}.` : ' Ходить к людям больше некогда.' : ''}`;
  out.who = [C.R];
  if (C.step === 'won' && C.res) { out.goal = `Вы остались вождём: за вас ${C.res[0]}, за ${nameCase(R, 'accusative')} ${C.res[1]}`; out.block = `Сейчас: ${R.name} стоит у огня и ждёт. Решите, что с ${fem(R, 'ним', 'ней')} делать.`; return out; }
  out.rows = C.V.map(v => { const m = S._a.get(v.id), w = mutWhyNot(S, C, v), l = mutKnow(v), away = C.home > S.tick || C.st !== 'road' || C.step === 'sign' || !!C.talk; return { id: v.id, name: m.name, tail: mutTail(S, v), word: mutLvl(S, C, v, l), tone: l == null ? '' : l > 0 ? 'good' : l < 0 ? 'bad' : '', firm: Math.abs(l || 0) === 2, hint: mutHint(S, C, v), act: w ? null : { k: 'cmd', cmd: 'mut', arg: v.id, label: `Зайти вечером к ${nameCase(m, 'dative')}` }, no: w && !away ? w : '' }; });
  if (!no && !C.faced) push({ k: 'cmd', cmd: 'mut', arg: C.R, label: `Поговорить с ${nameCase(R, 'instrumental')} прямо`, tip: 'Займёт вечер. Второго такого разговора не будет' });
  return out;
}
