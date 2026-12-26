/* ---------- «Позвать людей»: the full barn of a small village turned into hands, voices and other people's troubles ---------- */
// Played by hand (2026-12-25): the chief of seven sat on 224 measures of grain. Nothing in the game wanted that grain, and
// the great aim (58-elder: the chiefs listen to a village of eight) was not even shown. Now the grain buys people: the
// chief lets it be known that he feeds those who come, and in some days learns who is ready to come from the villages
// around — real families with a real reason to leave. Each brings something and each brings a trouble with him:
//   call.come — who is ready, whom to take · call.back — their old chief comes for them
//   call.feud — the newcomer meets his old enemy · call.proud — he wants to be the chief himself
//   call.creed — he prays in his own way · call.tight — he is never there when all work together
// S.hero.call = { last, due?, g, list: [{ m, fam, from, t, tr, x?, v, back?, sour? }] }. The reasons, the enemies, the faith
// and the temper are the world's own; what they get for a start is taken from the common store.
const CALL_AGAIN = 540, CALL_N = 8, CALL_FAR = 520, CALL_HEAD = 10, CALL_KID = 5, CALL_KEEP = 6, CALL_LATE = 120;
const callOf = S => (S.hero && !S.hero.dead && S.hero.call) || null;
const callKids = (S, F) => (S.kids || []).filter(k => F.some(m => m.id === k.mo || m.id === k.fa)).length;
const callWords = (n, k) => `${countN(n)}${k ? ` и ${k} ${pl(k, 'ребёнок', 'ребёнка', 'детей')}` : ''}`;
const countN = n => `${n} ${pl(n, 'взрослый', 'взрослых', 'взрослых')}`;
// why he would leave his village: the heaviest reason first
function callWhy(S, q, H, g) {
  const L = S._a.get(q.leader), sib = g.members.map(id => S._a.get(id)).find(o => o && kin(o, H)), out = [];
  if (L && H.res > 0.4) out.push([H.res * 0.8, `не ладит с вождём ${nameCase(L, 'instrumental')}`, 'chief']);
  if (q.treasury < q.members.length * 2) out.push([0.9, 'дома почти нечего есть', 'bread']);
  if ((q.coldRun || 0) >= 2) out.push([0.5, 'дома нечем топить', 'cold']);
  if (sib) out.push([0.7, `у вас живёт ${fem(H, 'его', 'её')} родня, ${sib.name}`, 'kin']);
  return out.sort((x, y) => y[0] - x[0])[0] || null;
}
// the trouble he brings: an enemy in the hero's village, a will to rule, another faith, no hand for the common work
function callTrouble(S, F, H, g, a) {
  for (const id of g.members) { const o = S._a.get(id); if (!o || o === a || o.age < 16) continue; if (bondW(o, H) < 0 || bondW(H, o) < 0) return { tr: 'feud', x: o.id, t: `${fem(H, 'он', 'она')} в ссоре с ${nameCase(o, 'instrumental')}` }; }
  if (H.ambition > 0.62) return { tr: 'proud', t: `${fem(H, 'он', 'она')} и ${fem(H, 'сам', 'сама')} не прочь быть вождём` };
  if (H.faith && g.faith && H.faith !== g.faith) return { tr: 'creed', t: `${fem(H, 'он', 'она')} молится не так, как у вас` };
  if (H.coop < 0.42) return { tr: 'tight', t: `на общую работу ${fem(H, 'его', 'её')} не дозовёшься` };
  return { tr: '', t: '' };
}
function callGood(S, F, H, k) {
  const M = [H, ...F].find(m => m.master && CRAFT_WORD[m.master]), w = Math.round(F.reduce((s, m) => s + m.wealth, 0));
  return M ? `${M === H ? fem(H, 'он', 'она') : M.name} умеет ${CRAFT_WORD[M.master]} лучше многих` : w >= 12 ? `${F.length > 1 ? 'везут' : 'везёт'} с собой свой хлеб, ${measN(w)}` : F.length >= 3 ? 'рабочих рук сразу много' : k ? 'за столом прибавится детей' : 'рабочие руки лишними не бывают';
}
// the families around who would come now, the readiest first
function callFolk(S, g, a) {
  const out = [];
  for (const q of S.groups) {
    if (q === g || q.dead || !q.home || q.monastery || (S.hostility[key(g.id, q.id)] || 0) > 0.6 || Math.hypot(q.home.x - g.home.x, q.home.y - g.home.y) > CALL_FAR || !reach(S, q.home.x, q.home.y, g.home.x, g.home.y)) continue;
    const L = S._a.get(q.leader); if (!L || L.name === a.name) continue;
    for (const [hid, F] of familiesOf(S, q)) {
      const H = S._a.get(hid); if (!H || H.age < 18 || H.age > 55 || F.length > 4 || q.members.length - F.length < 5 || F.some(m => m.id === q.leader || unfree(m) || m.visit || m.war) || H.name === a.name || H.name === L.name) continue;
      if (g.members.some(id => { const o = S._a.get(id); return o && o.name === H.name; })) continue; // two of one name at one well are a riddle on a card
      const w = callWhy(S, q, H, g); if (!w) continue; const T = callTrouble(S, F, H, g, a), k = callKids(S, F);
      const v = Math.round((F.length * CALL_HEAD + k * CALL_KID));
      out.push({ m: H.id, fam: F.map(m => m.id), k, from: q.id, L: L.id, v, why: w[1], wk: w[2], tr: T.tr, x: T.x, tt: T.t, good: callGood(S, F, H, k), s: w[0] + 0.4 * (H.trust[a.id] || 0) + (F.some(m => m.master) ? 0.2 : 0) + Math.min(3, F.length) * 0.15 + (k ? 0.1 : 0) });
    }
  }
  out.sort((x, y) => y.s - x.s || x.m - y.m);
  return out;
}
// two to choose from: of different villages or at least with different troubles
function callPair(L) { const A = L[0]; if (!A) return []; const B = L.find(x => x !== A && x.tr !== A.tr && x.from !== A.from) || L.find(x => x !== A && x.tr !== A.tr) || L.find(x => x !== A && x.from !== A.from) || L[1]; return B ? [A, B] : [A]; }
function callCan(S, a, g) {
  if (!a || !g || !g.home || g.dead || g.leader !== a.id || !deciding(S, a)) return null;
  const C = callOf(S), n = g.members.length; if (g.treasury < n * 9 + 20 || n > 20) return null;
  if (C && C.due) return { ok: false, on: 1, why: 'слово уже пошло по деревням: на днях узнаете, кто готов прийти' };
  if (C && S.tick - C.last < CALL_AGAIN) return null;
  if (S.wars.some(w => w.att === g.id || w.def === g.id)) return { ok: false, why: 'пока идёт война, к вам никто не пойдёт' };
  if ((g.sick || 0) > 0) return { ok: false, why: 'пока в деревне болеют, к вам никто не пойдёт' };
  if (seasonOf(S.tick, S.climate) === 0) return { ok: false, why: 'зимой с детьми в дорогу не выходят: звать людей нужно, когда сойдёт снег' };
  if (tableOn(S) || elderOn(S) || mutOn(S) || hgrOn(S)) return null;
  return callFolk(S, g, a).length ? { ok: true, why: '' } : null;
}
const callLabel = g => `Позвать людей: хлеба в ${g.granary ? 'амбаре' : 'запасе'} много, а вас ${g.members.length}`;
const CALL_TIP = 'Слово разойдётся по соседним деревням. Через несколько дней узнаете, кто готов прийти и чем это обернётся';
function callCmd(S, o) {
  const a = S._a.get(o.by), g = a && a.group && S._g.get(a.group), c = callCan(S, a, g);
  if (!c || !c.ok) return { ok: false, why: (c && c.why) || 'звать сейчас некого' };
  const C = S.hero.call || (S.hero.call = { list: [] }); C.last = S.tick; C.g = g.id; C.due = S.tick + 5 + Math.floor(dramaRoll(S, `call:${S.tick}`) * 5);
  heroLife(S, 'call', `${a.name} зовёт в «${g.name}» людей из других деревень`, { who: [a.id], gs: [g.id], x: g.home.x, y: g.home.y, you: 'Вы сказали прохожим: кто придёт, того накормят', why: 'Хлеба больше, чем едоков. К большой деревне и прислушиваются иначе' });
  return { ok: true, said: 'К вечеру об этом знает вся округа. На днях узнаете, кто готов прийти' };
}
const callNeed = (S, c) => { const a = S._a.get(S.hero.id), g = S._g.get(c.g1); return !g || g.dead || g.leader !== a.id ? 'вы больше не глава' : ''; };
const callOne = (S, r) => { const m = S._a.get(r.m), q = S._g.get(r.from), F = r.fam.map(id => S._a.get(id)).filter(x => x && x.group === r.from); return m && q && !q.dead && m.group === r.from && q.leader !== m.id && !F.some(x => x.id === q.leader) ? { m, q, F } : null; };

const callThen = (S, r) => { const m = S._a.get(r.m); return `${ucFirst(r.good)}. ${r.tt ? `Но ${r.tt}.` : `Плохого о ${fem(m, 'нём', 'ней')} не говорят.`} В «${S._g.get(r.from).name}» обидятся, что вы сманиваете людей.`; };
const callLuggage = r => (r.k ? 'узлы, дети, горшок в сетке' : r.fam.length > 1 ? 'узлы, топор, горшок в сетке' : 'один узел и горшок в сетке');

/* 1. Who is ready to come */
sceneAdd({
  key: 'call.come', over: true, follow: true, now: true, days: 8, who: 'A', far: ['A', 'B'],
  when(S, a) {
    const C = callOf(S); if (!C || !C.due || S.tick < C.due) return null; const g = S._g.get(C.g);
    if (!g || g.dead || g.leader !== a.id || a.group !== g.id || S.tick > C.due + 60) { C.due = 0; return null; }
    const [A, B] = callPair(callFolk(S, g, a)); if (!A) { C.due = 0; heroLife(S, 'call', `В «${g.name}» никто не пришёл`, { who: [a.id], gs: [g.id], x: g.home.x, y: g.home.y, you: 'К вам никто не собрался', why: 'У соседей всё наладилось' }); return null; }
    const one = r => { const m = S._a.get(r.m), q = S._g.get(r.from); return `${m.name} из «${q.name}»: ${callWords(r.fam.length, r.k)}. ${ucFirst(r.why)}`; };
    const keep = g.treasury - g.members.length * CALL_KEEP, both = B && A.v + B.v <= keep, grown = r => (r ? r.fam.length : 0);
    return { g1: g.id, A: A.m, B: B ? B.m : null, ra: A, rb: B || null, both: both ? 1 : 0, l1: one(A), l2: B ? one(B) : '', va: A.v, vb: B ? B.v : 0, vab: A.v + (B ? B.v : 0), n: g.members.length, na: grown(A), nb: grown(B),
      store: g.granary ? 'амбаре' : 'запасе', tt: measN(yardNum(g.treasury)), folk: handFolk(S, g, a), ga: callThen(S, A), gb: B ? callThen(S, B) : '', sa: callLuggage(A), sb: B ? callLuggage(B) : '' };
  },
  roles: { hero: 'hero', A: (S, c) => c.A }, near: [], prep: (S, c, sc) => { if (c.B != null && S._a.has(c.B)) sc.cast.B = c.B; S.hero.call.due = 0; },
  need: (S, c) => callNeed(S, c) || (!callOne(S, c.ra) ? 'там уже передумали' : ''),
  title: (S, c) => c.B != null ? '{A} и {B} готовы перебраться к вам' : '{A} {A?готов|готова} перебраться к вам',
  why: ['{=l1}', (S, c) => c.l2, 'в общем {=store} {=tt}, вас {=n}'],
  opts: [
    { id: 'a', label: 'Позвать {A.acc}', then: (S, c) => c.ga, do: [['call', 'take', 'ra']],
      say: '{A} приходит к вечеру: {=sa}. Соседи выходят посмотреть и считают, сколько ртов' },
    { id: 'b', label: 'Позвать {B.acc}', then: (S, c) => c.gb, need: (S, c) => c.B != null && !!callOne(S, c.rb),
      do: [['call', 'take', 'rb']],
      say: '{B} приходит к вечеру: {=sb}. Соседи выходят посмотреть и считают, сколько ртов' },
    { id: 'c', label: 'Позвать и {A.acc}, и {B.acc}', then: 'Рук прибудет больше. Забот тоже: придётся отвечать и за одних, и за других. Свои спросят, почему чужим такой почёт.', need: (S, c) => !!c.both && !!callOne(S, c.rb),
      do: [['call', 'both'], ['trustAll', '=folk', 'hero', -0.05]],
      say: '{A} и {B} приходят в один вечер. Ворота в этот день не закрывают: незачем. Свои молчат и пересчитывают мешки' },
    { id: 'd', label: 'Поблагодарить и никого не звать', then: 'Хлеб останется в {=store}. Ссориться ни с кем не придётся, а вас будет столько же, сколько сейчас.', do: [],
      say: 'Прохожий уносит ваш ответ. В деревне тихо, и за столом свободно' }
  ],
  def: 'd'
});

sceneVoices('call.come', [
  { say: { a: '{A} появляется на дороге до полудня: {=sa}. Собаки лают, потом устают. Дети идут следом до самого двора и спрашивают, надолго ли', b: '{B} появляется на дороге до полудня: {=sb}. Собаки лают, потом устают. Дети идут следом до самого двора и спрашивают, надолго ли',
      c: '{A} и {B} встречаются уже у ваших ворот и спорят, кто первый. Пока спорят, ваши разбирают их узлы и ведут всех в тепло', d: 'Ответ уходит с тем же прохожим. Он пожимает плечами: ему всё равно было по дороге' } },
  { say: { a: 'Первую ночь {A} не спит: место новое. К утру {A?он колет|она колет} дрова у чужого дома, и хозяин выходит знакомиться', b: 'Первую ночь {B} не спит: место новое. К утру {B?он колет|она колет} дрова у чужого дома, и хозяин выходит знакомиться',
      c: 'На общий стол ставят две лишние скамьи, потом ещё одну. {A} и {B} едят и нахваливают. Ваши отмечают, что едят они хорошо', d: '«Не сейчас так не сейчас», — передают вам обратно. Обидеться никто не успел' } }
]);

/* 2. Their old chief comes for them */
sceneAdd({
  key: 'call.back', follow: true, days: 8, who: 'L', far: ['L'],
  when(S, a) {
    const C = callOf(S); if (!C) return null;
    for (const r of C.list) {
      if (!r.back || S.tick < r.back) continue; const g = S._g.get(C.g), m = S._a.get(r.m), q = S._g.get(r.from), L = q && S._a.get(q.leader);
      if (S.tick > r.back + CALL_LATE || !g || g.dead || g.leader !== a.id || !m || m.group !== g.id || !q || q.dead || !q.home || !L || L.name === a.name || L.name === m.name) { r.back = 0; continue; }
      const F = r.fam.map(id => S._a.get(id)).filter(x => x && x.group === g.id), v = Math.round(6 + F.length * 5), t = L.trust[a.id] || 0;
      return { m: r.m, L: L.id, o: q.id, on: q.name, g1: g.id, v: Math.min(v, Math.floor(g.treasury * 0.4)), vt: fmtM(Math.min(v, Math.floor(g.treasury * 0.4))), n: F.length, nt: countN(F.length), qn: q.members.length, store: g.granary ? 'амбара' : 'запаса', folk: handFolk(S, g, a).filter(id => !r.fam.includes(id)), wk: r.wk,
        p: clamp(0.45 + 0.4 * (m.trust[a.id] || 0) + (r.wk === 'chief' ? 0.2 : r.wk === 'kin' ? 0.15 : 0) - (r.tr === 'feud' ? 0.1 : 0), 0.15, 0.9), draw: handDraw(t) };
    }
    return null;
  },
  roles: { hero: 'hero', L: (S, c) => c.L, m: (S, c) => c.m }, near: ['m'],
  need: (S, c) => callNeed(S, c) || (!S._g.get(c.o) || S._g.get(c.o).dead ? 'требовать их назад больше некому' : ''),
  prep: (S, c) => { const r = callOf(S).list.find(x => x.m === c.m); if (r) r.back = 0; },
  title: '{L} из «{=on}»: «Вы сманили моих людей. Верните»',
  why: ['{m} {m?пришёл|пришла} к вам оттуда, {=nt}', 'в «{=on}» теперь {=qn}, и каждая пара рук на счету', '{L} {=draw}'],
  opts: [
    { id: 'a', label: 'Заплатить за них {=vt} зерна', then: '{L} уедет с возом и без обиды. А {m} узнает, сколько {m?он|она} стоит.',
      do: [['call', 'pay'], ['trust', 'L', 'hero', 0.12], ['hostile', '=g1', '=o', -0.1]], need: (S, c) => c.v >= 4,
      say: '{L} сам{L?|а} проверяет каждый мешок. {m} стоит рядом и делает вид, что считает ворон' },
    { id: 'b', label: 'Отказать: люди не скот', then: 'Своим понравится, {m} этого не забудет. А «{=on}» вам этого не простят.',
      do: [['hostile', '=g1', '=o', 0.3], ['trust', 'L', 'hero', -0.2], ['trustAll', '=folk', 'hero', 0.03], ['bond', 'm', 'hero', 'debt', '{hero?не выдал|не выдала|не выдали} нас прежнему вождю', 0.7]],
      say: '«Не скот, — соглашается {L}. — Скот так просто не уходит». И долго смотрит на чужие амбары' },
    { id: 'c', label: 'Пусть {m} решает {m?сам|сама}, при всех', then: 'Захочет остаться — спорить {L.dat} будет не с кем. Захочет вернуться — уйдут все.',
      roll: { or: ['останутся', 'уйдут'], p: (S, c) => c.p, win: [['trust', 'm', 'hero', 0.1], ['trustAll', '=folk', 'hero', 0.03]], lose: [['call', 'home'], ['trust', 'L', 'hero', 0.05]],
        winSay: '«Здесь мне наливают столько же, сколько себе», — говорит {m}. {L} смотрит в чью-то миску и уезжает молча',
        loseSay: '{m} глядит на {L.acc}, потом на {hero.acc}, потом под ноги. Узлы они почти не развязывали' } },
    { id: 'd', label: 'Вернуть', then: 'С «{=on}» останетесь в мире. Но те, кто пришёл к вам поверив, уйдут обратно, и об этом узнают.',
      do: [['call', 'home'], ['bond', 'm', 'hero', 'enemy', '{hero?позвал и выдал|позвала и выдала|позвали и выдали} меня', 0.7], ['trustAll', '=folk', 'hero', -0.05], ['rep', 'hero', -0.03], ['trust', 'L', 'hero', 0.15]],
      say: '{m} завязывает тот же узел, что {m?привёз|привезла}. «Хлеб у вас хороший», — говорит {m} и не добавляет больше ничего' }
  ],
  def: 'b'
});

/* 3–6. The trouble he was called with */
// the newcomer whose hour has come, or null
function callSour(S, a, tr) {
  const C = callOf(S); if (!C) return null;
  for (const r of C.list) {
    if (r.tr !== tr || !r.sour || S.tick < r.sour || r.back) continue; const g = S._g.get(C.g), m = S._a.get(r.m), x = r.x && S._a.get(r.x);
    if (S.tick > r.sour + CALL_LATE || !g || g.dead || g.leader !== a.id || !m || m.group !== g.id || (tr === 'feud' && (!x || x.group !== g.id || x.name === m.name || x.name === a.name))) { r.sour = 0; continue; }
    const q = S._g.get(r.from), folk = handFolk(S, g, a).filter(id => !r.fam.includes(id) && id !== r.x), home = q && !q.dead && q.home ? q : null, ago = byeMonths(S.tick - r.t);
    return { r, m: m.id, x: x ? x.id : null, g1: g.id, folk, ago, n: g.members.length, nf: r.fam.filter(id => (S._a.get(id) || {}).group === g.id).length, hn: home ? home.name : '', t: m.trust[a.id] || 0, gname: g.name };
  }
  return null;
}
const callDone = (S, c) => { const r = callOf(S).list.find(x => x.m === c.m); if (r) r.sour = 0; };
const callHomeT = '{m} соберёт семью и уйдёт, откуда {m?пришёл|пришла}. Рук станет меньше, зато и спорить будет не о чем.';
sceneAdd({
  key: 'call.feud', follow: true, days: 8, who: 'm', near: ['m', 'x'], need: callNeed, prep: callDone,
  when(S, a) { const c = callSour(S, a, 'feud'); if (!c) return null; const x = S._a.get(c.x), m = S._a.get(c.m); return bondW(m, x) < 0 || bondW(x, m) < 0 ? { ...c, p: clamp(0.35 + 0.3 * (c.t + (x.trust[a.id] || 0)), 0.1, 0.8), w: m.sex === x.sex ? fem(m, 'подрались', 'вцепились друг другу в волосы') : 'сцепились' } : (callDone(S, c), null); },
  roles: { hero: 'hero', m: (S, c) => c.m, x: (S, c) => c.x },
  title: '{m} и {x} {=w} у колодца',
  why: ['они были в ссоре ещё до того, как вы позвали {m.acc}', '{m} живёт у вас {=ago}', 'разняли их соседи, и теперь все смотрят на вас'],
  opts: [
    { id: 'a', label: 'Сказать, что прав{m?|а} {m}', then: '{m} пойдёт за вас и в огонь. {x} здесь {x?вырос|выросла}, и {x?ему|ей} это покажется предательством.',
      do: [['trust', 'm', 'hero', 0.2], ['trust', 'x', 'hero', -0.3], ['bond', 'x', 'hero', 'rival', '{hero?встал|встала|встали} за {m?пришлого|пришлую} против меня', 0.5]],
      say: '{x} вытирает лицо рукавом. «Понятно, — говорит. — Я тут всего лишь {x?родился|родилась}»' },
    { id: 'b', label: 'Сказать, что прав{x?|а} {x}', then: 'Свои одобрят. {m} поймёт, что здесь {m?он|она} гость, и может уйти.',
      do: [['trust', 'x', 'hero', 0.15], ['trustAll', '=folk', 'hero', 0.03], ['trust', 'm', 'hero', -0.3], ['call', 'sulk']],
      say: '{m} молча поднимает ведро. Воды в нём нет, но {m?он|она} несёт его так, будто полное' },
    { id: 'c', label: 'Усадить обоих за свой стол', then: 'Еда ваша. Либо помирятся, либо подерутся у вас в доме, и об этом будут рассказывать.',
      roll: { or: ['помирятся', 'подерутся'], p: (S, c) => c.p, win: [['spend', 'hero', 3], ['mend', 'm', 'x', '{hero?усадил|усадила|усадили} за один стол'], ['trustAll', '=folk', 'hero', 0.03]], lose: [['spend', 'hero', 3], ['trustAll', '=folk', 'hero', -0.03], ['trust', 'm', 'hero', -0.05], ['trust', 'x', 'hero', -0.05]],
        winSay: 'До ночи они спорят, кто начал первым. К утру выясняется, что оба забыли, из-за чего',
        loseSay: 'Мирятся до второй миски. Потом летит миска. Новую лепят всей деревней и с большим удовольствием' }, need: (S, c, sc, a) => a.wealth >= 3 },
    { id: 'd', label: 'Отправить {m.acc} обратно', then: callHomeT, need: (S, c) => !!c.hn, do: [['call', 'home'], ['trust', 'm', 'hero', -0.4], ['trust', 'x', 'hero', 0.1]],
      say: '{m} уходит на рассвете. {x} стоит у колодца {x?один|одна} и, кажется, не знает, с кем теперь ругаться' }
  ],
  def: 'b'
});
sceneAdd({
  key: 'call.proud', follow: true, days: 8, who: 'm', near: ['m'], need: callNeed, prep: callDone,
  when(S, a) { const c = callSour(S, a, 'proud'); if (!c) return null; const m = S._a.get(c.m); return { ...c, p: clamp(0.5 + 0.4 * ((a.rep || 0) - (m.rep || 0)) + 0.25 * c.t, 0.2, 0.85) }; },
  roles: { hero: 'hero', m: (S, c) => c.m },
  title: '{m} рассказывает у колодца, как {m?правил бы он|правила бы она}',
  why: ['{m} живёт у вас {=ago}, а {m?его|её} уже слушают', 'вы знали, кого зовёте: быть вождём {m?он хотел|она хотела} и дома', 'говорит {m} складно, и часть того, что {m?он|она} говорит, верно'],
  opts: [
    { id: 'a', label: 'Дать {m.dat} дело: пусть ведёт полевые работы', then: '{m} будет занят{m?|а} и доволен{m?|ьна}. Но люди привыкнут слушаться и {m?его|её} тоже.',
      do: [['trust', 'm', 'hero', 0.25], ['call', 'ears', 0.06], ['bond', 'm', 'hero', 'debt', '{hero?доверил|доверила|доверили} мне людей', 0.5]],
      say: '{m} встаёт раньше всех и будит остальных. Остальные вспоминают время, когда {m} только разговаривал{m?|а}' },
    { id: 'b', label: 'Подойти и спросить при всех: «Повтори, я не {hero?расслышал|расслышала|расслышал}»', then: 'Смутится — {m?его|её} перестанут слушать. Не смутится — услышат ещё лучше.',
      roll: { or: ['смутится', 'повторит'], p: (S, c) => c.p, win: [['call', 'ears', -0.08], ['trustAll', '=folk', 'hero', 0.03], ['trust', 'm', 'hero', -0.1]], lose: [['call', 'ears', 0.1], ['trust', 'm', 'hero', -0.15], ['bond', 'm', 'hero', 'rival', 'спорили при всех', 0.5]],
        winSay: '«Я говорю, вода нынче хорошая», — говорит {m}. Все пробуют воду. Вода обычная',
        loseSay: '{m} повторяет. Слово в слово, громче и с примерами. Кто-то сзади говорит: «А ведь и правда»' } },
    { id: 'c', label: 'Пройти мимо', then: 'Ссоры не будет. Слушать {m?его|её} будут и дальше.', do: [['call', 'ears', 0.06]],
      say: '{hero} {you?набирает|набираете} воду и {you?уходит|уходите}. За спиной замолкают, а потом начинают снова, уже тише' },
    { id: 'd', label: 'Отправить обратно', then: callHomeT, need: (S, c) => !!c.hn, do: [['call', 'home'], ['trust', 'm', 'hero', -0.4], ['trustAll', '=folk', 'hero', -0.03]],
      say: '{m} уходит с прямой спиной. «Дома меня тоже не слушали, — говорит. — Я {m?привык|привыкла}»' }
  ],
  def: 'c'
});
sceneAdd({
  key: 'call.creed', follow: true, days: 8, who: 'm', near: ['m'], need: callNeed, prep: callDone,
  when(S, a) { const c = callSour(S, a, 'creed'); if (!c) return null; const m = S._a.get(c.m), g = S._g.get(c.g1); if (!m.faith || !g.faith || m.faith === g.faith) { callDone(S, c); return null; } return { ...c, pious: c.folk.filter(id => S._a.get(id).faith === g.faith), mine: a.faith === m.faith ? 1 : 0, p: clamp(0.4 + 0.4 * c.t, 0.15, 0.8), f: faithOf(S, g.faith).name, mf: faithOf(S, m.faith).name, fid: g.faith }; },
  roles: { hero: 'hero', m: (S, c) => c.m },
  title: 'К вам пришли жаловаться: {m} молится не так',
  why: ['вера деревни: {=f}', '{m} верит иначе: {=mf}', '{m} живёт у вас {=ago} и ничего не прячет', 'говорят, что из-за этого скиснет молоко'],
  opts: [
    { id: 'a', label: 'Пусть каждый молится, как умеет', then: '{m} вздохнёт свободно. Тем, кто жаловался, это не понравится.',
      do: [['trust', 'm', 'hero', 0.2], ['trustAll', '=pious', 'hero', -0.05]], say: 'Жалобщики расходятся. Молоко не скисает. Это никого не убеждает' },
    { id: 'b', label: 'Потребовать молиться, как все', then: 'Согласится — в деревне станет тише. Не согласится — уйдёт всей семьёй.',
      roll: { or: ['согласится', 'уйдёт'], p: (S, c) => c.p, win: [['call', 'creed'], ['trust', 'm', 'hero', -0.15], ['trustAll', '=pious', 'hero', 0.05]], lose: [['call', 'home'], ['trust', 'm', 'hero', -0.4]],
        winSay: '{m} приходит к святилищу со всеми и шевелит губами. Слова {m?его|её}, губы ваши',
        loseSay: '«Хлеб я верну, — говорит {m}, — а это не могу». К вечеру дом пуст и подметён' }, need: (S, c) => !!c.hn },
    { id: 'c', label: 'Попросить {m.acc} молиться дома, за закрытой дверью', then: 'Все останутся чуть-чуть недовольны, и никто не уйдёт.',
      do: [['trust', 'm', 'hero', -0.05], ['trustAll', '=pious', 'hero', -0.01]], say: 'Дверь закрывают. Теперь мимо этого дома ходят медленнее, чем раньше' }
  ],
  def: 'c'
});
sceneAdd({
  key: 'call.tight', follow: true, days: 8, who: 'm', near: ['m'], need: callNeed, prep: callDone,
  when(S, a) { const c = callSour(S, a, 'tight'); return c ? { ...c, v: 4, vt: fmtM(4), p: clamp(0.4 + 0.45 * c.t, 0.15, 0.8) } : null; },
  roles: { hero: 'hero', m: (S, c) => c.m },
  title: 'Общую крышу чинили все. {m} не {m?пришёл|пришла}',
  why: ['это уже не первый раз', '{m} живёт у вас {=ago}', 'о том, что {m?его|её} на общую работу не дозовёшься, вам говорили сразу'],
  opts: [
    { id: 'a', label: 'Сказать об этом при всех', then: 'Людям полегчает. {m.dat} — нет.', do: [['trustAll', '=folk', 'hero', 0.04], ['trustAll', '=folk', 'm', -0.08], ['trust', 'm', 'hero', -0.2]],
      say: '{m} слушает до конца и спрашивает: «А крышу-то починили?» Починили. «Ну вот», — говорит {m}' },
    { id: 'b', label: 'Прийти к {m.dat} и позвать на свою работу', then: 'Наедине люди отвечают иначе. А если откажет, вы просто потеряете день.',
      roll: { or: ['придёт', 'откажет'], p: (S, c) => c.p, win: [['tire', 'hero', 0.1], ['trust', 'm', 'hero', 0.15], ['trustAll', '=folk', 'm', 0.05], ['call', 'help']], lose: [['tire', 'hero', 0.15], ['trust', 'm', 'hero', -0.05]],
        winSay: 'Оказывается, дома {m.acc} три года звали на работу криком. {hero} {you?не кричит|не кричите}. {m} берёт топор',
        loseSay: '«Спина», — говорит {m}. {hero} {you?работает|работаете} {hero?один|одна|одни}. Спина сидит на завалинке и даёт советы' } },
    { id: 'c', label: 'Не заметить', then: 'Ссоры не будет. Но в следующий раз на общую работу не выйдет ещё кто-нибудь.', do: [['trustAll', '=folk', 'hero', -0.05]],
      say: 'Никто ничего не говорит. Просто теперь считают не брёвна, а кто сколько их принёс' },
    { id: 'd', label: 'Отправить обратно', then: callHomeT, need: (S, c) => !!c.hn, do: [['call', 'home'], ['trust', 'm', 'hero', -0.4], ['trustAll', '=folk', 'hero', 0.02]],
      say: '{m} собирается быстро и ловко. Оказывается, {m?он|она} умеет и так' }
  ],
  def: 'c'
});

// a chief remembers whose hands he has lost (58-scenes-elder tells it at his table)
function callTook(S, gid) { const C = callOf(S), a = C && S._a.get(S.hero.id), r = a && C.list.find(k => k.from === gid && S.tick - k.t < 720 && (S._a.get(k.m) || {}).group === a.group); return r ? `недавно вы сманили отсюда ${nameCase(S._a.get(r.m), 'accusative')}` : ''; }

/* --- the doors --- */
function callMove(S, r, from, to, words) {
  const F = r.fam.map(id => S._a.get(id)).filter(x => x && x.group === from), H = S._a.get(r.m); if (!H) return 0;
  for (const m of [H, ...F.filter(x => x !== H)]) { if (m.group !== from) continue; if (m.quit) delete m.quit[to.id]; if (m.exiled) delete m.exiled[to.id]; join(S, m, to, m === H ? to.leader : H.id); bio(S, m, 'move', words); }
  return F.length;
}
// ['call', 'take', '=who'] a family comes and is given grain to begin with · 'pay' the old chief is paid · 'home' they go back
//   · 'both' two families at once · 'ears', v: the village listens to him more or less
//   · 'sulk' the one put to shame may leave later (his own discontent) · 'creed' he takes the village's faith · 'help' he works
function callDo(S, sc, mode, x) {
  const c = sc.c, a = S._a.get(S.hero.id), g = S._g.get(sc.g), C = S.hero.call; if (!a || !g || !C) return;
  if (mode === 'both') { callDo(S, sc, 'take', 'ra'); return callDo(S, sc, 'take', 'rb'); }
  if (mode === 'ears') { const m = S._a.get(sc.cast.m); for (const id of c.folk) { const p = S._a.get(id); if (p && m && p !== m) bump(p, m, x); } return; }
  if (mode === 'take') {
    const r = c[x], o = callOne(S, r); if (!o) return;
    const { m, q, F } = o, L = S._a.get(q.leader), v = Math.min(r.v, Math.max(0, g.treasury - g.members.length)), n0 = g.members.length;
    callMove(S, r, q.id, g, `Перебирается из «${q.name}» в «${g.name}»: ${fem(a, 'позвал', 'позвала')} ${a.name}`);
    g.treasury -= v; g.grain = Math.max(0, (g.grain || 0) - v); for (const p of F) p.wealth += v / F.length;
    bump(m, a, 0.2); bond(S, m, a, 'debt', `${fem(a, 'позвал', 'позвала')} к себе и ${fem(a, 'накормил', 'накормила')}`, 0.5);
    S.hostility[key(g.id, q.id)] = clamp((S.hostility[key(g.id, q.id)] || 0) + 0.08, 0, 1.2); if (L) bump(L, a, -0.08);
    // the chief left without hands comes for them: the more surely the fewer he has and the less he likes the hero; one he was glad to be rid of he lets go
    const p = clamp(0.5 + 0.12 * F.length - 0.5 * ((L && L.trust[a.id]) || 0) - (r.wk === 'chief' ? 0.15 : 0) + (q.members.length < 9 ? 0.15 : 0), 0.15, 0.95), y = dramaRoll(S, `call.back:${m.id}:${S.tick}`), z = dramaRoll(S, `call.sour:${m.id}:${S.tick}`);
    C.list = C.list.filter(k => k.m !== m.id && S.tick - k.t < 720); C.list.push({ m: m.id, fam: F.map(p2 => p2.id), from: q.id, t: S.tick, tr: r.tr, x: r.x, wk: r.wk, v: Math.round(v), back: L && y < p ? S.tick + 8 + Math.floor(y * 14) : 0, sour: r.tr ? S.tick + 70 + Math.floor(z * 90) : 0 });
    if (n0 < CALL_N && g.members.length >= CALL_N && elderNear(S, g).length >= ELDER_MIN) heroLife(S, 'call', `В «${g.name}» теперь ${countN(g.members.length)}`, { who: [a.id], gs: [g.id], x: g.home.x, y: g.home.y, you: `Вас теперь ${g.members.length}. С такой деревней вожди считаются`, why: 'Вы можете позвать вождей и стать старшим на острове: это в «Моём деле»' });
    return;
  }
  const r = C.list.find(k => k.m === c.m), m = r && S._a.get(r.m), q = r && S._g.get(r.from); if (!r || !m) return;
  if (mode === 'pay') { const v = Math.min(c.v, g.treasury); g.treasury -= v; g.grain = Math.max(0, (g.grain || 0) - v); if (q && !q.dead) { q.treasury += v; q.grain = (q.grain || 0) + v; } }
  else if (mode === 'home') { if (q && !q.dead && q.home) callMove(S, r, g.id, q, `Возвращается из «${g.name}» в «${q.name}»`); r.sour = 0; }
  else if (mode === 'sulk') m.res = clamp(m.res + 0.3, 0, 1);
  else if (mode === 'creed') { for (const id of r.fam) { const p = S._a.get(id); if (p && p.group === g.id) p.faith = c.fid; } }
  else if (mode === 'help') m.coop = clamp(m.coop + 0.12, 0, 1);
}
function callGives(S, sc, e, add) {
  const c = sc.c, m = e[1];
  if (m === 'take' || m === 'both') { const R = m === 'both' ? [c.ra, c.rb] : [c[e[2]]], g = S._g.get(c.g1), n = R.reduce((t, r) => t + r.fam.length, 0), k = R.reduce((t, r) => t + r.k, 0); add(`+${callWords(n, k)} в деревне`, 'gain'); add(`из общего запаса −${fmtM(R.reduce((t, r) => t + r.v, 0))}`, 'pay'); for (const r of R) add(`«${S._g.get(r.from).name}» обидятся`, 'bad'); if (g && g.members.length < CALL_N && g.members.length + n >= CALL_N && elderNear(S, g).length >= ELDER_MIN) add('с вами станут считаться вожди', 'good'); }
  else if (m === 'ears') add(`${S._a.get(sc.cast.m).name} ${e[2] > 0 ? 'наберёт' : 'потеряет'} сторонников`, e[2] > 0 ? 'bad' : 'good');
  else if (m === 'pay') add(`из общего запаса −${c.vt}`, 'pay'); else if (m === 'home') add(`−${countN(Math.max(1, c.nf || c.n))} в деревне`, 'pay');
  else if (m === 'sulk') add(`${S._a.get(sc.cast.m).name} затаит обиду`, 'bad'); else if (m === 'help') add(`${S._a.get(sc.cast.m).name} станет приходить на общую работу`, 'good'); else if (m === 'creed') add('в деревне останется одна вера', 'good');
}
