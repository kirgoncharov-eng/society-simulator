/* ---------- «Старший на острове»: a chief who has everything wants the last thing, and he is not the only one ---------- */
// Measured (2026-12-25): on most islands a hero-chief's barn is full almost all the time and the neighbours are his allies.
// He has nothing to lose and nothing to want. Now the chiefs of the island gather and choose one of them the elder: he
// judges between villages and says who gives what. Another chief wants it too, and he does not wait:
// - a village has one voice, its chief's. Where a voice stands is one of five steps (ELDER_LVL) and is always shown;
// - the hero walks to the chiefs himself (a.visit: a real walk over the real island), and each of them wants one thing the
//   world gives him cause to want: bread, a side in his quarrel, respect, safety, a reason, an evening of talk;
// - the rival walks too. Where he goes next is known beforehand, so he can be outrun, met there, or let go;
// - what he promised to one chief can be told to another; what the hero promised to two will be told of him as well;
// - then all of them gather in the hero's village, and what was done on the way is said aloud.
// S.hero.elder = { t, at, st: 'road'|'meet'|'end', g, R, rg, V: [{g, id, lvl, want, seen, by: [..], why, own}], next, seats, notes, end, how }
// S.hero.head = { t, who: 'me'|'both'|'R', R, rg, for: [village ids], mode, ... } — who the elder is once they have chosen.
// Everything here lives in the hero's own layer: a world without a hero, or with one who never calls the circle, is as
// before. No die of the world is thrown: chance goes through dramaRoll. The scenes are in 58-scenes-elder.js.
const ELDER_DAYS = 60;          // from the call to the gathering: a road across the island is a day, so these are eight or so talks
const ELDER_AGAIN = 1080;       // the chiefs will not gather again sooner
const ELDER_FAR = 720;          // who is farther will not come
const ELDER_MIN = 3, ELDER_MAX = 5; // other villages at least; voters at most (the rival is not one)
const ELDER_FIRST = 7, ELDER_PACE = 8, ELDER_PACE2 = 4; // the rival's first walk, and the days between two
const ELDER_REST = 8;           // so many days a village keeps its chief at home between two roads
const ELDER_CAME = 45;          // so near to the village's heart one has come
const ELDER_GUEST = 3;          // the chiefs set out so many days before the gathering
const elderOf = S => (S.hero && !S.hero.dead && S.hero.elder) || null;
const elderOn = S => { const C = elderOf(S); return !!C && (C.st === 'road' || C.st === 'meet'); };
const elderG = (S, id) => { const g = S._g.get(id); return g && !g.dead && g.home ? g : null; };
const elderV = (C, gid) => C.V.find(v => v.g === gid) || null;
const elderRoll = (S, C, k) => dramaRoll(S, `elder:${C.t}:${k}`);
// the five steps, in words about the chief who votes; {R} is the rival
const ELDER_LVL = { '2': 'твёрдо за вас', '1': 'за вас, но может передумать', '0': 'ещё не решил{?|а}', '-1': 'склоняется к {dat}', '-2': 'твёрдо за {acc}' };
const elderLvl = (S, C, v, l = v.lvl) => { const R = personOf(S, C.R) || { name: '?' }, L = personOf(S, v.id) || {}; return ELDER_LVL[l].replace('{?|а}', fem(L, '', 'а')).replace('{dat}', nameCase(R, 'dative')).replace('{acc}', nameCase(R, 'accusative')); };
const elderDays = n => `${n} ${pl(n, 'день', 'дня', 'дней')}`;
const elderVoices = n => `${n} ${pl(n, 'голос', 'голоса', 'голосов')}`;

/* --- who can come, and who would stand against him --- */
function elderNear(S, g) {
  return S.groups.filter(q => q !== g && q.home && !q.dead && !q.monastery && S._a.has(q.leader) && Math.hypot(q.home.x - g.home.x, q.home.y - g.home.y) <= ELDER_FAR && reach(S, g.home.x, g.home.y, q.home.x, q.home.y))
    .sort((x, y) => Math.hypot(x.home.x - g.home.x, x.home.y - g.home.y) - Math.hypot(y.home.x - g.home.x, y.home.y - g.home.y) || x.id - y.id);
}
// the one who wants it himself: strong, ambitious, and no friend's friend of the hero
function elderRival(S, g, a, near) {
  const w = q => { const L = S._a.get(q.leader); return (L.ambition || 0) * 1.6 + q.members.length / 25 + (L.rep || 0) * 0.5 - (L.trust[a.id] || 0) * 0.6 - (kin(L, a) || a.spouse === L.id ? 9 : 0) - (L.age > 68 ? 1 : 0) - (L.name === a.name ? 9 : 0); };
  return near.slice(0, ELDER_MAX + 1).sort((x, y) => w(y) - w(x) || x.id - y.id)[0] || null;
}
function elderCan(S) {
  const a = heroDeciding(S), g = a && a.group && elderG(S, a.group), H = S.hero;
  if (!g || g.leader !== a.id || elderOn(S) || mutOn(S) || hgrOn(S)) return null;
  const near = elderNear(S, g); if (near.length < ELDER_MIN) return null;
  const R = elderRival(S, g, a, near), C = H.elder, D = H.head; let why = '';
  if (D && !D.end && D.who !== 'R') return null; // he is the elder already
  if (C && S.tick - C.end < ELDER_AGAIN) { const m = Math.ceil((ELDER_AGAIN - (S.tick - C.end)) / 30); why = `вожди собирались недавно: снова поедут не раньше, чем через ${m > 11 ? yrs(Math.round(m / 12)) : `${m} ${pl(m, 'месяц', 'месяца', 'месяцев')}`}`; }
  else if (g.members.length < 8) why = 'в деревне меньше восьми взрослых: слушать такого вождя не станут';
  else if (tableOn(S)) why = 'сначала закончите начатое';
  else if (S.wars.some(w => w.att === g.id || w.def === g.id)) why = 'пока идёт война, никто не приедет';
  else if ((g.sick || 0) > 0) why = 'пока в деревне мор, никто не приедет';
  else if (awayOf(S, a)) why = `вы сами ${awayOf(S, a)}`;
  return { ok: !why, why, g, near, R, n: Math.min(near.length - 1, ELDER_MAX) };
}

/* --- the call --- */
// what each chief will ask for. Every cause is read from the world, and two neighbours seldom ask the same
function elderWants(S, C, g, a, rg) {
  const used = {}, out = {};
  const M = C.V.map(v => ({ v, q: S._g.get(v.g), L: S._a.get(v.id) }));
  const foeOf = q => S.groups.filter(m => m !== q && m !== g && m.home && !m.dead && S._a.has(m.leader)).map(m => [m, S.hostility[key(q.id, m.id)] || 0]).filter(x => x[1] > 0.2).sort((x, y) => y[1] - x[1] || x[0].id - y[0].id)[0];
  const cand = ({ v, q, L }) => {
    const n = Math.max(1, q.members.length), per = q.treasury / n, f = foeOf(q), near = Math.hypot(q.home.x - rg.home.x, q.home.y - rg.home.y);
    return [
      per < 4 || q.famY !== undefined && q.famY >= Math.floor(S.tick / 360) - 1 ? ['bread', 5 - per * 0.5] : null,
      f && f[0] !== rg ? ['feud', 2 + f[1] * 2, f[0].id] : null,
      (near < 260 || (S.hostility[key(q.id, rg.id)] || 0) > 0.2) && n <= rg.members.length ? ['fear', 2.2 - near / 400] : null,
      ['pride', L.age > a.age + 7 || n > g.members.length ? 1.6 + (L.age - a.age) / 60 : 0.5 + (L.ambition || 0) * 0.8],
      ['doubt', 1 + (1 - (L.ambition || 0)) * 0.8], ['drink', 0.9 + (L.coop || 0) * 0.8], ['roof', 1.1 + (n < 9 ? 0.4 : 0)]
    ].filter(Boolean);
  };
  for (const m of M) { const c = cand(m).map(x => [x[0], x[1] - (used[x[0]] || 0) * 9 + elderRoll(S, C, `want:${m.v.g}:${x[0]}`) * 0.8, x[2]]).sort((x, y) => y[1] - x[1])[0]; used[c[0]] = (used[c[0]] || 0) + 1; out[m.v.g] = c; }
  for (const v of C.V) { v.want = out[v.g][0]; if (out[v.g][2]) v.foe = out[v.g][2]; }
}
// where he stands before anybody has said a word: whom he trusts, who is his ally, whom he is at odds with
function elderStart(S, C, v, g, a, rg, R) {
  const L = S._a.get(v.id), s = (L.trust[a.id] || 0) - (L.trust[R.id] || 0) + 0.3 * ((allied(S, v.g, g.id) ? 1 : 0) - (allied(S, v.g, rg.id) ? 1 : 0)) - 0.8 * ((S.hostility[key(v.g, g.id)] || 0) - (S.hostility[key(v.g, rg.id)] || 0)) + (kin(L, a) ? 0.8 : 0) - (kin(L, R) ? 0.8 : 0);
  v.s = Math.round(s * 100) / 100; v.lvl = s > 0.4 ? 1 : s < -0.3 ? -1 : 0;
}
// all of them together; the card shows the same before he calls them
function elderFirst(S, V, g, a, rg, R, head) {
  for (const v of V) elderStart(S, null, v, g, a, rg, R);
  // the hero's word goes first to his friends, the rival's to his: nobody begins with more than one voice ahead
  const up = V.filter(v => v.lvl > 0).sort((x, y) => x.s - y.s), down = V.filter(v => v.lvl < 0).sort((x, y) => y.s - x.s);
  while (up.length > down.length + (head ? 0 : 1) || up.length > 2) up.shift().lvl = 0;
  while (down.length > up.length + 1 || down.length > 2) down.shift().lvl = 0;
  if (V.length > 2 && !V.some(v => v.lvl < 0)) V.slice().sort((x, y) => x.s - y.s)[0].lvl = -1; // he has a friend of his own
  return V;
}
function elderBegin(S, a, g, head) { // head: the rival has called them himself, and has been to one chief already
  const near = elderNear(S, g), rg = elderRival(S, g, a, near), R = S._a.get(rg.leader), H = S.hero;
  const C = H.elder = { t: S.tick, at: S.tick + ELDER_DAYS, st: 'road', g: g.id, R: R.id, rg: rg.id, V: near.filter(q => q !== rg).slice(0, ELDER_MAX).map(q => ({ g: q.id, id: q.leader, lvl: 0, by: [] })), n: 0, notes: [], debts: [], seats: [] };
  elderFirst(S, C.V, g, a, rg, R, head);
  elderWants(S, C, g, a, rg); C.by = head ? 1 : 0;
  elderPlan(S, C, ELDER_FIRST - (head ? 4 : 0));
  const ev = log(S, 'plan', `Вожди острова соберутся в «${g.name}» выбирать старшего`, g.home.x, g.home.y, g.hue, { who: [a.id, R.id], gs: [g.id, rg.id], why: sent([`${head ? R.name : a.name} ${fem(head ? R : a, 'разослал', 'разослала')} гонцов в ${C.V.length + 1} ${pl(C.V.length + 1, 'деревню', 'деревни', 'деревень')}`, `старшим хотят быть двое: ${a.name} и ${R.name} из «${rg.name}»`]) });
  C.ev = ev && ev.id;
  bio(S, a, 'plan', `Зовёт вождей острова выбирать старшего`, C.ev);
  return C;
}
function elderCmd(S, o) {
  const a = S._a.get(o.by); if (!a || !deciding(S, a)) return { ok: false, why: 'вождей зовёт сам герой' };
  const c = elderCan(S); if (!c || !c.ok) return { ok: false, why: (c && c.why) || 'сейчас вождей не собрать' };
  const C = elderBegin(S, a, c.g), R = S._a.get(C.R), rg = S._g.get(C.rg);
  // the one thing the player must learn at once: there is another who wants it, and how it is decided
  heroLife(S, 'elder', `${R.name} из «${rg.name}» тоже хочет быть старшим на острове`, { who: [R.id], gs: [rg.id, c.g.id], x: rg.home.x, y: rg.home.y,
    you: `Гонцы вернулись. Приедут все, но старшим хочет быть и ${R.name} из «${rg.name}»`,
    why: `Голосуют вожди, у каждой деревни один голос. До схода ${elderDays(ELDER_DAYS)}: ходите к вождям сами и узнавайте, что им нужно. ${R.name} делает то же самое, и куда ${fem(R, 'он', 'она')} собирается, вы узнаете заранее.` });
  return { ok: true, said: `Гонцы ушли. Вожди соберутся у вас через ${elderDays(ELDER_DAYS)}` };
}

/* --- the walk to another village and back: the hero's, the rival's, and all of them to the gathering --- */
function visitGo(S, a, q, why) { a.visit = { g: q.id, x: q.home.x, y: q.home.y, t0: S.tick, why }; (S.visits || (S.visits = [])).push(a.id); }
const visitAt = (a, gid) => !!(a && a.visit && !a.visit.back && a.visit.at !== undefined && (gid === undefined || a.visit.g === gid));
const visitBack = (S, a) => { if (a && a.visit) { a.visit.back = true; a.visit.tb = S.tick; } };
// how many more roads he has time for: one there and back is two or three days, and the village wants its chief at home
const visitLeft = (S, C) => { const from = Math.max(S.tick, C.home ?? -1e9), d = C.at - ELDER_GUEST - from; return d < 1 ? 0 : 1 + Math.floor((d - 1) / (ELDER_REST + 3)); };
const visitKm = (a, q) => String(Math.max(0.1, Math.round(Math.hypot(q.home.x - a.x, q.home.y - a.y) * METRES_PER_UNIT / 100) / 10)).replace('.', ',');
function visitDay(S) {
  if (!S.visits) return;
  for (const id of S.visits.slice()) {
    const a = S._a.get(id), P = a && a.visit, off = () => { if (a) delete a.visit; S.visits = S.visits.filter(x => x !== id); };
    if (!P) { off(); continue; }
    const q = elderG(S, P.g), g = a.group && S._g.get(a.group);
    if (!g || !g.home || a.war || a.relocation || a.escape) { off(); continue; }
    if (!P.back) {
      if (!q) { visitBack(S, a); continue; }
      if (P.at === undefined && Math.hypot(a.x - q.home.x, a.y - q.home.y) < ELDER_CAME) P.at = S.tick;
      if (P.at === undefined && S.tick - P.t0 > 12) { P.lost = 1; visitBack(S, a); }
    } else if (Math.hypot(a.x - g.home.x, a.y - g.home.y) < ELDER_CAME || S.tick - P.tb > 20) off();
  }
  if (!S.visits.length) delete S.visits;
}
function visitCmd(S, o) {
  const a = S._a.get(o.by), C = elderOf(S), q = elderG(S, o.to), v = C && elderV(C, o.to);
  if (!a || !deciding(S, a)) return { ok: false, why: 'в гости ходит сам герой' };
  if (!C || C.st !== 'road' || !q || !v) return { ok: false, why: 'сейчас туда идти незачем' };
  const no = visitWhyNot(S, a, C, q, v); if (no) return { ok: false, why: no };
  visitGo(S, a, q, 'elder'); C.n++;
  return { ok: true, said: `Утром вы выходите в «${q.name}»: идти ${visitKm(a, q)} км` };
}
function visitWhyNot(S, a, C, q, v) {
  const away = awayOf(S, a); if (away) return `вы сами ${away}`;
  if (a.war || a.car || unfree(a)) return 'сейчас вы не вольны уйти';
  const L = S._a.get(v.id), la = awayOf(S, L); if (la && !(L.visit && L.visit.why === 'guest')) return `${L.name} сейчас ${la}`;
  if (!visitLeft(S, C)) return 'вожди уже собираются в дорогу';
  if (S.tick < (C.home ?? -1e9)) return `деревня просит вас побыть дома ещё ${elderDays(C.home - S.tick)}`;
  if (v.g === C.lastMe) return `вы только что оттуда, дайте ${nameCase(L, 'dative')} подумать`;
  return '';
}

/* --- the rival: where he goes next is known; what he does there is known only to those who ask --- */
// he goes where a visit moves most: to one who has not decided, to one he may win over, to one the hero has just left
function elderPlan(S, C, days) {
  const rg = elderG(S, C.rg); if (!rg) return;
  const w = v => (v.lvl === 0 ? 3 : v.lvl === 1 ? 2.6 : v.lvl === 2 ? 1.2 : v.lvl === -1 ? 1.4 : 0) - v.by.length * 0.9 + elderRoll(S, C, `go:${v.g}:${C.m || 0}`) * 1.6 - (v.g === C.last ? 2 : 0);
  const v = C.V.filter(x => elderG(S, x.g) && S._a.has(x.id)).sort((x, y) => w(y) - w(x) || x.g - y.g)[0]; if (!v) { C.next = null; return; }
  const at = S.tick + (days ?? ELDER_PACE + Math.round(elderRoll(S, C, `pace:${C.m || 0}`) * ELDER_PACE2));
  C.next = at < C.at - ELDER_GUEST - 3 ? { g: v.g, at } : null;
}
// what he brings with him: grain where they are hungry and his barn allows, fear where they are weak, else a promise —
// the seat beside him, or a neighbour's meadow. He is not careful: he may promise one thing to two
function elderWay(S, C, v, R, rg, q) {
  if (v.want === 'bread' && rg.treasury > rg.members.length * 2 && !v.by.some(b => b.w === 'grain')) return { w: 'grain', v: Math.round(clamp(q.members.length * 0.5, 4, 12)) };
  const m = C.V.filter(x => x !== v && elderG(S, x.g)).map(x => [x, Math.hypot(S._g.get(x.g).home.x - q.home.x, S._g.get(x.g).home.y - q.home.y)]).filter(x => x[1] < 420).sort((x, y) => x[1] - y[1] || x[0].g - y[0].g)[0];
  const had = k => v.by.some(b => b.w === k), r = elderRoll(S, C, `way:${v.g}:${v.by.length}`), T = [
    ['threat', had('threat') ? 0 : (q.members.length < rg.members.length ? 0.35 : 0.1) + 0.35 * (1 - (R.coop || 0)) + (v.want === 'fear' ? 0.5 : 0)],
    ['land', had('land') || !m ? 0 : 0.35], ['seat', had('seat') ? 0 : v.want === 'pride' ? 1.2 : 0.6]];
  const sum = T.reduce((s, x) => s + x[1], 0); if (!sum) return { w: 'talk' };
  let k = r * sum; for (const x of T) { k -= x[1]; if (k <= 0 && x[1]) return x[0] === 'land' ? { w: 'land', m: m[0].g } : { w: x[0] }; }
  return { w: 'seat' };
}
// what people say of a chief before the hero has been there: it tells whom to visit first
const elderRumor = (S, C, v) => { const L = S._a.get(v.id), q = S._g.get(v.g), f = v.want === 'feud' && S._g.get(v.foe);
  return v.want === 'bread' ? 'Говорят, у них плохо с хлебом' : v.want === 'fear' ? `Говорят, ${L.name} боится ${nameCase(personOf(S, C.R), 'genitive')}` : v.want === 'pride' ? `Говорят, ${L.name} старшим видит себя` : v.want === 'feud' && f ? `Говорят, у них ссора с «${f.name}»` : v.want === 'drink' ? `Говорят, ${L.name} любит гостей` : v.want === 'roof' ? 'Говорят, у них ставят дом и не хватает рук' : `Говорят, ${L.name} не понимает, зачем острову старший`; };
const ELDER_HIT = { bread: 'grain', fear: 'threat', pride: 'seat' };
const elderLine = (S, text, why, o) => heroLife(S, 'word', text, { you: text, why, ...o }); // a line on the screen, never a stop
function elderCame(S, C, v, R) { // the rival has talked with this chief
  const q = S._g.get(v.g), rg = S._g.get(C.rg), L = S._a.get(v.id), b = { t: S.tick, ...elderWay(S, C, v, R, rg, q) };
  if (b.w === 'threat') b.n = C.thr = (C.thr ?? -1) + 1;
  v.by.push(b); C.last = v.g; C.m = (C.m || 0) + 1;
  if (b.w === 'grain') { const x = Math.min(b.v, rg.treasury); rg.treasury -= x; q.treasury += x; }
  // what he brings may be the very thing this chief was waiting for: then it weighs double, unless the hero has been first
  const was = v.lvl, firm = was === 2 && elderRoll(S, C, `firm:${v.g}:${v.by.length}`) < 0.55 || b.w === 'threat' && v.shield, hit = was < 2 && !v.done && ELDER_HIT[v.want] === b.w;
  if (hit) b.hit = b.known = 1;
  if (!firm) { v.lvl = Math.max(-2, was - (hit ? 2 : 1)); if (v.lvl < 0) v.why = `R.${b.w}`; }
  // a friend tells the hero at once what was promised; the others only if he asks
  if (was >= 1) b.known = 1;
  const at = `${R.name} ${fem(R, 'был', 'была')} в «${q.name}»`;
  elderLine(S, firm ? `${at}. ${L.name} ${fem(L, 'выслушал', 'выслушала')}, но ${fem(L, 'остался', 'осталась')} за вас` : was === v.lvl ? `${at}: ${L.name} и так за ${fem(R, 'него', 'неё')}` : `${at}. Теперь ${L.name} ${v.lvl === 0 ? 'сомневается' : elderLvl(S, C, v)}`,
    b.hit ? `${fem(R, 'Угадал', 'Угадала')}: ${nameCase(L, 'dative')} нужно было именно это. ${elderHeard(S, C, v, b)}` : b.known ? elderHeard(S, C, v, b) : 'О чём говорили, знают только двое. Спросить можно, если сходить туда самому.', { who: [R.id, L.id], gs: [q.id], x: q.home.x, y: q.home.y });
}
const ELDER_THREAT = ['Кто не со мной, пусть весной сторожит свои поля', 'Друзей я помню поимённо. Остальных тоже', 'Дорога от вас к берегу идёт мимо моей деревни. Не забывайте'];
// what he promised there, told plainly
function elderHeard(S, C, v, b) {
  const R = personOf(S, C.R), L = personOf(S, v.id), m = b.m && S._g.get(b.m);
  return b.w === 'grain' ? `${R.name} ${fem(R, 'привёз', 'привезла')} сюда ${fmtM(b.v)} зерна и ${fem(R, 'обещал', 'обещала')} ещё`
    : b.w === 'threat' ? `${R.name} ${fem(R, 'сказал', 'сказала')} здесь: «${ELDER_THREAT[(b.n || 0) % ELDER_THREAT.length]}»`
      : b.w === 'land' ? `${R.name} ${fem(R, 'обещал', 'обещала')} ${nameCase(L, 'dative')} луг соседей из «${m ? m.name : '…'}»`
        : b.w === 'seat' ? `${R.name} ${fem(R, 'обещал', 'обещала')} ${nameCase(L, 'dative')} место рядом с собой` : `${R.name} ${fem(R, 'говорил', 'говорила')} много, но ничего не ${fem(R, 'обещал', 'обещала')}`;
}
// promised one thing to two, and both promises are known to the hero
const elderSeats = C => C.V.filter(v => v.by.some(b => b.w === 'seat' && b.known));
const elderScared = C => C.V.filter(v => v.by.some(b => b.w === 'threat' && b.known));

// one line about a chief: what the rival has said there, or what people say of him
function elderHint(S, C, v) {
  const R = personOf(S, C.R), last = v.by[v.by.length - 1];
  return last && last.known ? elderHeard(S, C, v, last) : last ? `${R.name} здесь уже ${fem(R, 'был', 'была')}, а о чём говорили, неизвестно${v.seen === undefined ? `. ${elderRumor(S, C, v)}` : ''}` : v.seen === undefined ? elderRumor(S, C, v) : 'После вас сюда никто не приходил';
}
/* --- every day while the circle is on --- */
function elderStop(S, C, text, why) { C.st = 'end'; C.end = S.tick; C.how = 'off'; if (text) heroLife(S, 'elder', text, { you: text, why }); for (const id of S.visits || []) visitBack(S, S._a.get(id)); }
function elderDay(S) {
  visitDay(S);
  const H = S.hero, a = heroDeciding(S); if (!a) return;
  const g = a.group && elderG(S, a.group), chief = !!g && g.leader === a.id;
  if (chief) { if (H.ledG !== g.id) { H.ledG = g.id; H.ledT = S.tick; } } else if (H.ledG !== undefined) { delete H.ledG; delete H.ledT; }
  elderAfter(S, H, a, g, chief);
  const C = H.elder; if (!C || C.st === 'end') return;
  if (!chief || g.id !== C.g) { elderStop(S, C, 'Большой круг не состоится', 'Вождей звал глава деревни, а вы больше не глава'); return; }
  const rg = elderG(S, C.rg);
  if (rg && rg.leader !== C.R && S._a.has(rg.leader)) { // his village has a new chief: he takes the matter up as it stands
    const N = S._a.get(rg.leader), was = personOf(S, C.R); C.R = N.id;
    elderLine(S, `В «${rg.name}» новый вождь: ${N.name}. ${fem(N, 'Он', 'Она')} тоже хочет быть старшим`, `${was ? `${was.name} больше не глава` : 'Прежнего главы нет'}, а обещания остались`, { who: [N.id], gs: [rg.id] });
  } else if (!rg || !S._a.has(C.R)) { elderStop(S, C, 'Большой круг не состоится: спорить больше не с кем', 'Деревни соперника больше нет, и вожди решили не собираться'); return; }
  for (const v of C.V.slice()) {
    const q = elderG(S, v.g);
    if (!q || !S._a.has(q.leader)) { C.V.splice(C.V.indexOf(v), 1); elderLine(S, 'Одной деревней на острове меньше: на круг оттуда никто не приедет', '', {}); continue; }
    if (q.leader !== v.id) { const N = S._a.get(q.leader); v.id = N.id; v.lvl = clamp(v.lvl, -1, 1); if (v.lvl > 0) v.lvl = 0; v.seen = undefined; v.why = undefined; v.shield = 0; elderWants1(S, C, v, g, a, rg);
      elderLine(S, `В «${q.name}» новый вождь, ${N.name}: договариваться придётся заново`, 'Слово прежнего вождя нового не держит', { who: [N.id], gs: [q.id] }); }
  }
  if (C.V.length < 1) { elderStop(S, C, 'Большой круг не состоится: выбирать некому', ''); return; }
  const R = S._a.get(C.R);
  if (C.st === 'road') {
    // the rival sets out, comes, talks for two days (there he can be met), and goes home
    const n = C.next && elderV(C, C.next.g);
    if (C.next && !n) elderPlan(S, C, 6);
    else if (C.next && S.tick >= C.next.at && !R.visit) {
      if (S.wars.some(w => w.att === rg.id || w.def === rg.id) || awayOf(S, R)) C.next.at = S.tick + 8;
      else { const q = S._g.get(n.g); visitGo(S, R, q, 'rival'); C.next.go = 1; elderLine(S, `${R.name} ${fem(R, 'вышел', 'вышла')} в «${q.name}»`, 'Вы знали об этом заранее. Можно успеть туда раньше или пойти в другую деревню', { who: [R.id], gs: [rg.id, q.id] }); }
    } else if (C.next && C.next.go && R.visit) {
      const here = visitAt(R, C.next.g), hero = visitAt(a, C.next.g);
      if (here && !(hero && !C.met) && S.tick - R.visit.at >= (hero ? 3 : 2)) { elderCame(S, C, n, R); visitBack(S, R); elderPlan(S, C); }
      else if (R.visit.back) { elderLine(S, `${R.name} не ${fem(R, 'дошёл', 'дошла')} до «${S._g.get(n.g).name}» и ${fem(R, 'вернулся', 'вернулась')}`, 'Дорога оказалась длиннее, чем казалась', { who: [R.id] }); C.m = (C.m || 0) + 1; elderPlan(S, C); }
    } else if (C.next && C.next.go && !R.visit) { delete C.next.go; elderPlan(S, C); }
    // the hero's own walk: he waits for the talk, and turns home when it is over (58-scenes-elder)
    if (a.visit && a.visit.why === 'elder') {
      const v = elderV(C, a.visit.g), talk = (S.scenes && S.scenes.open || []).some(sc => sc.key.startsWith('elder.') && sc.g === a.visit.g);
      if (!v || a.visit.at !== undefined && !a.visit.back && !talk && S.tick >= (a.visit.stay ?? a.visit.at + 10)) visitBack(S, a);
      if (a.visit.lost && !a.visit.told) { a.visit.told = 1; elderLine(S, 'До места вы не дошли: пришлось повернуть домой', 'Дорога оказалась хуже, чем казалась', {}); }
    }
    // the chiefs set out
    if (S.tick >= C.at - ELDER_GUEST) {
      C.next = null; if (R.visit && R.visit.why === 'rival') visitBack(S, R);
      for (const m of [R, ...C.V.map(v => S._a.get(v.id))]) if (m && !m.visit && !awayOf(S, m) && !(C.sent || []).includes(m.id)) { visitGo(S, m, g, 'guest'); (C.sent || (C.sent = [])).push(m.id); }
      if (!C.told) { C.told = 1; elderLine(S, 'Вожди выходят в дорогу: скоро все будут у вас', 'Ходить к ним больше некогда. Теперь решать будут при всех', { gs: [g.id] }); }
      const all = [C.R, ...C.V.map(v => v.id)].map(id => S._a.get(id)).filter(m => m && m.visit && m.visit.why === 'guest');
      if (S.tick >= C.at && !a.visit && (all.every(m => m.visit.at !== undefined || m.visit.back) || S.tick >= C.at + 6)) { C.st = 'meet'; C.step = 'meet'; }
    }
  }
}
function elderWants1(S, C, v, g, a, rg) { const keep = C.V; C.V = [v]; elderWants(S, C, g, a, rg); C.V = keep; }

/* --- the count, and what comes of it --- */
const elderCount = C => ({ me: 1 + C.V.filter(v => v.lvl > 0).length, R: 1 + C.V.filter(v => v.lvl < 0).length, und: C.V.filter(v => v.lvl === 0).length });
// those who have not decided decide now: whom they trust more, and a good deal of chance
function elderVote(S, C) {
  const a = S._a.get(S.hero.id);
  for (const v of C.V) if (v.lvl === 0) { const L = S._a.get(v.id), p = clamp(0.5 + 0.35 * ((L.trust[a.id] || 0) - (L.trust[C.R] || 0)), 0.2, 0.8); v.last = 1; v.lvl = elderRoll(S, C, `vote:${v.g}`) < p ? 1 : -1; v.why = v.lvl > 0 ? 'late' : 'R.late'; }
  const n = elderCount(C); C.res = [n.me, n.R]; C.step = n.me > n.R ? 'won' : n.me < n.R ? 'lost' : 'tie';
}
function elderEnd(S, C, who) {
  const H = S.hero, a = S._a.get(H.id), g = S._g.get(C.g), R = S._a.get(C.R), rg = S._g.get(C.rg);
  C.st = 'end'; C.end = S.tick; C.how = who;
  H.head = { t: S.tick, who, R: C.R, rg: C.rg, g: C.g, for: C.V.filter(v => (who === 'R' ? v.lvl < 0 : v.lvl > 0)).map(v => v.g) };
  const me = who !== 'R', P = me ? a : R, txt = who === 'none' ? 'Вожди острова разъезжаются, так и не выбрав старшего' : who === 'both' ? `Вожди острова выбирают двоих старших: это ${a.name} и ${R.name}` : `Вожди острова выбирают старшим ${nameCase(P, 'accusative')} из «${(me ? g : rg).name}»`;
  if (who === 'none') delete H.head;
  const ev = log(S, 'state', txt, g.home.x, g.home.y, (me ? g : rg).hue, { who: [a.id, R.id, ...C.V.map(v => v.id)], gs: [g.id, rg.id, ...C.V.map(v => v.g)], why: C.res ? `голосов ${C.res[0]} против ${C.res[1]}` : '' });
  if (who !== 'none') { bio(S, P, 'elder', who === 'both' ? `Вожди выбирают старшими двоих: ${a.name} и ${R.name}` : 'Вожди острова выбирают старшим', ev && ev.id); P.rep = clamp((P.rep || 0) + 0.12, -1, 1); P.status = (P.status || 0) + 0.5; if (who === 'both') { bio(S, R, 'elder', `Вожди выбирают старшими двоих: ${a.name} и ${R.name}`, ev && ev.id); } }
  for (const id of S.visits || []) { const m = S._a.get(id); if (m && m.visit && m.visit.why === 'guest') visitBack(S, m); }
  // what was promised «after the circle» has now a term: it stands in the register of words
  for (const d of C.debts) { const L = S._a.get(d.to); if (!L || !elderG(S, d.g)) { d.off = 1; continue; } const o = oathGive(S, { k: 'barn', by: a.id, to: L.id, what: { v: d.v, g: d.g, gn: S._g.get(d.g).name }, due: S.tick + 75, wit: C.V.map(v => v.id).filter(id => id !== L.id).slice(0, 4) }); if (o) d.o = o.id; d.at = S.tick + 25; }
}

/* --- the years after: the elder's share, his duties, the rival's demands --- */
function elderAfter(S, H, a, g, chief) {
  const D = H.head; if (!D || D.end) {
    // nobody has called the circle, and he has been a chief for a while: the other one may call it himself
    if (chief && !elderOn(S) && !H.elderAsk && S.tick % 30 === 11 && S.tick - (H.ledT ?? S.tick) > 540 && (!H.elder || S.tick - H.elder.end > 1800)) {
      const c = elderCan(S); if (c && c.ok && (S._a.get(c.R.leader).ambition || 0) > 0.45 && dramaRoll(S, `elder:call:${S.tick}`) < 0.08) H.elderAsk = { t: S.tick, R: c.R.leader, rg: c.R.id };
    } else if (H.elderAsk && (S.tick - H.elderAsk.t > 60 || !chief)) delete H.elderAsk;
    return;
  }
  const R = S._a.get(D.R), rg = elderG(S, D.rg);
  if (D.who === 'R') { if (!R || !rg || rg.leader !== D.R) { D.end = S.tick; if (chief) elderLine(S, 'Старшего на острове больше нет', R ? `${R.name} больше не глава в своей деревне` : 'Он умер, а другого вожди не выбирали', {}); } return; }
  if (!chief || g.id !== D.g) { D.end = S.tick; elderLine(S, 'Вы больше не старший на острове', 'Старшим может быть только глава деревни', {}); return; }
  D.for = D.for.filter(id => elderG(S, id));
  // the share every autumn: each village that chose him gives of its barn, if he has asked for it
  if (D.mode === 'share' && S.tick % 360 === 300 && D.took !== S.tick && !hgrOn(S)) { // in the year of hunger it is asked of him, not done (58-scenes-hungry, levy)
    D.took = S.tick; let sum = 0, n = 0; for (const id of D.for) { const q = S._g.get(id), v = r1(Math.max(0, q.treasury - q.members.length * 1.5) * 0.06); if (v < 0.5) continue; q.treasury -= v; g.treasury += v; sum += v; n++; const L = S._a.get(q.leader); if (L) bump(L, a, -0.06); }
    if (n) elderLine(S, `Старшему привезли долю: ${fmtM(r1(sum))} в ваш амбар`, `Дали ${n} ${pl(n, 'деревня', 'деревни', 'деревень')}. Вожди при этом не улыбались`, { gs: [g.id] });
  }
}

// a word under the face of a chief: where his voice stands now
function elderWord(S, id) {
  const C = elderOf(S); if (!C || C.st === 'end') return null; if (id === C.R) return { label: 'ваш соперник', tone: 'bad' };
  const v = C.V.find(x => x.id === id); const said = C.step === 'won' || C.step === 'lost' || C.step === 'tie'; // the names are named: nobody wavers any more
  return v ? { label: said ? `за ${v.lvl > 0 ? 'вас' : nameCase(personOf(S, C.R), 'accusative')}` : v.lvl === 1 ? 'пока за вас' : v.lvl === -1 ? `пока за ${nameCase(personOf(S, C.R), 'accusative')}` : elderLvl(S, C, v), tone: v.lvl > 0 ? 'good' : v.lvl < 0 ? 'bad' : 'neutral' } : null;
}
const elderCircle = S => { const C = elderOf(S); return C ? [C.R, ...C.V.map(v => v.id)] : []; }; // all who sit at the gathering

/* --- «Моё дело»: what stands in the way, who stands where, and whom to visit --- */
function elderAim(S, a, g, out, push) {
  const C = elderOf(S), D = S.hero.head;
  out.goal = 'Стать главным среди вождей: судить споры деревень и решать, кто сколько даёт';
  if (elderOn(S)) {
    const R = S._a.get(C.R), n = elderCount(C), left = Math.max(0, C.at - S.tick), nx = C.next && elderG(S, C.next.g), away = awayOf(S, a), lf = visitLeft(S, C);
    const go = R && R.visit && !R.visit.back && R.visit.why === 'rival' && elderG(S, R.visit.g);
    out.block = `Сейчас: ${C.st === 'meet' ? 'вожди собрались у вас' : `до схода вождей ${elderDays(left)}`}. За вас ${elderVoices(n.me)} вместе с вашим, за ${nameCase(R, 'accusative')} ${elderVoices(n.R)}${n.und ? `, не ${pl(n.und, 'решил', 'решили', 'решили')} ${n.und}` : ''}.${away ? ` Вы ${away}.` : C.st === 'road' && lf ? ` ${C.home > S.tick ? `Дома нужно побыть ещё ${elderDays(C.home - S.tick)}, потом успеете` : 'Успеете'} сходить к вождям ещё ${lf} ${pl(lf, 'раз', 'раза', 'раз')}.` : ''}`
      + (go ? ` ${R.name} сейчас ${R.visit.at !== undefined ? `в «${go.name}»` : `идёт в «${go.name}»`}.` : nx ? ` ${R.name} через ${elderDays(Math.max(1, C.next.at - S.tick))} пойдёт в «${nx.name}».` : left > ELDER_GUEST ? ` ${R.name} больше никуда не собирается.` : '');
    out.who = [C.R];
    out.rows = C.V.map(v => {
      const q = S._g.get(v.g), L = S._a.get(v.id), no = C.st === 'road' ? visitWhyNot(S, a, C, q, v) : 'сход';
      return { id: v.id, name: L.name, place: q.name, word: elderLvl(S, C, v), tone: v.lvl > 0 ? 'good' : v.lvl < 0 ? 'bad' : '', firm: Math.abs(v.lvl) === 2, hint: elderHint(S, C, v), act: no ? null : { k: 'cmd', cmd: 'visit', arg: q.id, label: `Сходить к ${nameCase(L, 'dative')}: ${visitKm(a, q)} км` }, no: no && no !== 'сход' && !away && !(C.home > S.tick) ? no : '' };
    });
    return out;
  }
  if (D && !D.end) {
    const R = personOf(S, D.R), n = (D.for || []).length;
    out.block = D.who === 'R' ? `Сейчас: старший на острове ${R.name}.${D.due ? ' Каждую осень за долей приходят и к вам.' : ' С вашей деревни дани не берут.'}`
      : `Сейчас: ${D.who === 'both' ? `старших на острове двое: вы и ${R.name}` : 'вы старший на острове'}. Вас ${pl(n, 'слушает', 'слушают', 'слушают')} ${n} ${pl(n, 'деревня', 'деревни', 'деревень')}.${D.mode === 'share' ? ' Каждую осень они привозят вам долю.' : D.mode === 'pot' ? ' Голодных кормит общий запас острова.' : ''} Спорить деревни приходят к вам.`;
    out.who = [D.R]; if (D.who !== 'R') return out;
  }
  const c = elderCan(S); if (!c) return out;
  if (!(D && !D.end)) out.block = `Сейчас: старшего на острове нет, каждая деревня сама по себе.`;
  out.block += ` Если собрать вождей, спорить с вами, скорее всего, будет ${S._a.get(c.R.leader).name} из «${c.R.name}».`; out.who.push(c.R.leader);
  if (c.ok) push({ k: 'cmd', cmd: 'elder', label: `Позвать вождей выбирать старшего: сход через ${elderDays(ELDER_DAYS)}`, tip: `Приедут из ${c.n + 1} ${pl(c.n + 1, 'деревни', 'деревень', 'деревень')}. До схода нужно обойти их и договориться` });
  else out.note = ucFirst(c.why) + '.';
  if (g.members.length < CALL_N) { // what is missing is said in numbers, and where people come from
    const k = callCan(S, a, g); out.note = `Вождя маленькой деревни не слушают: нужно ${CALL_N} взрослых, у вас ${g.members.length}. ${k && k.ok ? 'Хлеба у вас хватит и на новых людей.' : k ? ucFirst(k.why) + '.' : 'Дети вырастут, а когда амбар будет полон, можно позвать людей со стороны.'}`;
    if (k && k.ok) push({ k: 'cmd', cmd: 'call', label: callLabel(g), tip: CALL_TIP });
  }
  // how each of them would begin: it tells whether to call now or to make friends first
  if (c.ok) { const rg = c.R, R = S._a.get(rg.leader); out.rows = elderFirst(S, c.near.filter(q => q !== rg).slice(0, ELDER_MAX).map(q => ({ g: q.id, id: q.leader })), g, a, rg, R).map(v => { const q = S._g.get(v.g); return { id: v.id, name: S._a.get(v.id).name, place: q.name, word: v.lvl > 0 ? 'скорее за вас' : v.lvl < 0 ? `скорее за ${nameCase(R, 'accusative')}` : 'пока ни за кого', tone: v.lvl > 0 ? 'good' : v.lvl < 0 ? 'bad' : '', hint: '', act: null, no: '' }; }); }
  return out;
}
