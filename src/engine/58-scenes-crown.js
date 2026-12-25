/* ---------- «Прежний вождь»: what the hero who has taken the place does with the one who had it ---------- */
// Played by hand (2026-12-25): after a winter of nerves the hero won, the deposed chief went on living three doors away
// with the fullest store and half of the village behind him — and all the game offered was «задать пир». A victory now
// opens the next story. What the new chief decides in the first days (a seat at his side, a judgement, a way out,
// silence) comes back in a season as another choice, each of them different:
//   crown.what — the first days: what to do with him · crown.count — he keeps the common bread, and the bread does not tally
//   crown.strike — his people come for what was taken by the judgement · crown.yards — he goes round the yards
//   crown.far — hunger in the village he founded
// S.hero.crown = { L, g, t, st: 'new'|'count'|'strike'|'yards'|'far'|'end', due, sin?, saved?, bad?, talk? }. It is written
// only where the hero himself takes the place (61-monthly coup, 58-winter). Everything goes through the world: the grain
// is the store's, the people who follow him are those who lean to him by the world's own measure (supportOf).
// Whether he steals is thrown once, when he gets the key, and hangs on what he is like and on what was between them; the
// signs the player sees are true to it most of the time, so it can be guessed, but not read off.
const CROWN_FIRST = 3, CROWN_LAST = 120; // days to the next step at least; how long it waits for its hour
const crownOf = S => (S.hero && !S.hero.dead && S.hero.crown) || null;
function crownTaken(S, g, L, ch) {
  const H = S.hero; if (!H || H.id !== ch.id || !H.decide) return;
  if (L.group !== g.id || L.age < 16) { delete H.crown; return; }
  H.crown = { L: L.id, g: g.id, t: S.tick, st: 'new', due: S.tick + CROWN_FIRST };
}
// the village of the story as it is today: null when the story has no ground left under it
function crownNow(S, a, st) {
  const C = crownOf(S); if (!C || C.st !== st || S.tick < C.due) return null;
  const g = S._g.get(C.g), L = S._a.get(C.L);
  if (!g || g.dead || !g.home || g.leader !== a.id || !L || S.tick > C.due + (st === 'far' ? 540 : CROWN_LAST)) { C.st = 'end'; return null; }
  return st !== 'far' && L.group !== g.id ? null : { C, g, L };
}
const crownGrown = (S, g, a, L) => g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m !== L && m.age >= 16 && m.id !== a.spouse && !kin(m, a)).sort((x, y) => x.id - y.id);
// those who would rather follow the old one: the world's own measure of who stands with whom
const crownFolk = (S, g, a, L) => { const F = new Set(supportOf(S, a, L, g.members.map(id => S._a.get(id)).filter(m => m && m !== a)).map(m => m.id)); return crownGrown(S, g, a, L).filter(m => F.has(m.id)); };
const crownOwn = (m, a, L) => m.name !== a.name && m.name !== L.name; // a story is told by names: no namesakes in it
const crownN = n => `${n} ${pl(n, 'человек', 'человека', 'человек')}`, crownEat = g => `${g.members.length} ${fewOf(g.members.length) ? 'человека' : 'человек'}`;
const crownBase = (S, a, N) => { const F = crownFolk(S, N.g, a, N.L); return { L: N.L.id, folk: F.map(m => m.id), n: F.length, nt: crownN(F.length), of: N.g.members.length, wt: measN(yardNum(Math.max(0, N.L.wealth))), tt: measN(yardNum(N.g.treasury)), eat: crownEat(N.g), store: N.g.granary ? 'общем амбаре' : 'общем запасе' }; };
const crownNeed = (S, c, sc) => { const a = S._a.get(S.hero.id), g = a && a.group && S._g.get(a.group); return !g || g.leader !== a.id ? 'вы больше не глава' : ''; };
// what the winter proved about him (58-winter-words WN_SIN), told of him by name
const CROWN_SIN = { barn: '{L} торговал{L?|а} общим зерном', wreck: '{L} бросил{L?|а} людей на тонущем корабле', deal: '{L} обещал{L?|а} соседям вашу землю' };
const crownNames = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} и ${l[l.length - 1]}`;

/* 1. The first days */
sceneAdd({
  key: 'crown.what', over: true, follow: true, now: true, days: 10, who: 'L',
  when(S, a) {
    const N = crownNow(S, a, 'new'); if (!N) return null;
    const { C, L } = N, fine = C.sin ? Math.floor(Math.min(20, L.wealth * 0.6)) : 0;
    const c = { ...crownBase(S, a, N), sin: C.sin && CROWN_SIN[C.sin] || '', saved: C.saved ? 1 : 0, talk: C.talk ? 1 : 0, fine, finet: fmtM(fine) };
    c.foes = crownGrown(S, N.g, a, L).filter(m => !c.folk.includes(m.id) && ((m.trust[L.id] || 0) < -0.1 || bondW(m, L) < 0)).slice(0, 8).map(m => m.id);
    c.rest = crownGrown(S, N.g, a, L).filter(m => !c.folk.includes(m.id)).map(m => m.id);
    const near = c.folk.map(id => S._a.get(id)).sort((x, y) => (y.trust[L.id] || 0) - (x.trust[L.id] || 0) || x.id - y.id)[0];
    c.to = near ? `не домой, а к ${nameCase(near, 'dative')}` : 'к себе и долго не зажигает огня';
    c.goes = c.n >= CROWN_BAND ? 'пусть уводит своих' : 'пусть ищет себе другую деревню';
    c.goesT = c.n >= CROWN_BAND ? `С ${fem(L, 'ним', 'ней')} ${pl(c.n, 'уйдёт', 'уйдут', 'уйдут')} ${c.nt} и доля запаса. Врага за спиной не останется, но рук будет меньше, а рядом встанет чужая деревня.` : `${L.name} уйдёт ${fem(L, 'один', 'одна')}. Врага за спиной не останется, а ${fem(L, 'его', 'её')} хлеб уйдёт вместе с ${fem(L, 'ним', 'ней')}.`;
    return c;
  },
  roles: { hero: 'hero', L: (S, c) => c.L }, near: ['L'], need: crownNeed,
  title: (S, c) => c.talk ? '{L} говорит прямо: «Или место рядом с вами, или дорога»' : '{L} стоит у вашей двери и ждёт, что вы скажете',
  why: ['ещё недавно вождём был{L?|а} {L}',
    (S, c) => c.n ? `за {L.ins} {=nt} из ${c.of}` : 'за {L.ins} в деревне больше никого',
    'в запасе у {L.gen} {=wt}, в {=store} {=tt} на {=eat}',
    (S, c) => c.sin ? `на сходе вы доказали: ${c.sin}` : '', (S, c) => c.saved ? 'зимой вы вытащили {L?его|её} ребёнка из воды' : ''],
  opts: [
    { id: 'a', label: 'Посадить рядом: пусть считает общий хлеб', then: 'Люди увидят, что вы не мстите. Но весь хлеб деревни будет в {L?его|её} руках.',
      do: [['mend', 'L', 'hero', '{hero?не стал мстить|не стала мстить|не стали мстить}'], ['trustAll', '=folk', 'hero', 0.3], ['trustAll', '=foes', 'hero', -0.12], ['crown', 'key']],
      say: '{hero} {you?отдаёт|отдаёте} {L.dat} ключ от общего хлеба. {L} долго смотрит на ключ: «Я бы так не сделал{L?|а}»' },
    { id: 'b', label: 'Судить при всех: пусть вернёт деревне {=finet}', then: 'Хлеба в {=store} прибавится. {L} и {L?его|её} люди этого не забудут.', need: (S, c) => !!c.sin && c.fine >= 2,
      do: [['store', 'L', '=fine'], ['trustAll', '=folk', 'hero', -0.2], ['trustAll', '=rest', 'hero', 0.1], ['bond', 'L', 'hero', 'enemy', 'при всех {hero?забрал|забрала|забрали} мой хлеб', 0.9], ['crown', 'fine']],
      say: '{L} {L?сам|сама} носит мешки, а деревня считает вслух. На последнем {L} улыбается {hero.dat}: «Сочтёмся»' },
    { id: 'c', label: 'Проводить с миром: {=goes}', then: '{=goesT}', do: [['crown', 'leave']],
      say: (S, c) => `{L} уходит на рассвете${c.n >= CROWN_BAND ? ', и за {L.ins} {=nt}' : ''}. У последнего дома {L?он|она} оборачивается, но обратно не просится` },
    { id: 'd', label: 'Ничего не говорить', then: 'Ссоры сегодня не будет. Но {L} останется со своей обидой и со своими людьми.', do: [['trust', 'L', 'hero', -0.05], ['crown', 'wait']],
      say: '{hero} {you?проходит|проходите} мимо. {L} стоит у двери дотемна, потом идёт {=to}' }
  ],
  def: 'd'
});
const CROWN_BAND = 3; // fewer do not found a village

/* 2. He keeps the common bread, and one morning there is less of it than there should be */
sceneAdd({
  key: 'crown.count', over: true, follow: true, days: 10, who: 'L',
  when(S, a) {
    const N = crownNow(S, a, 'count'); if (!N || N.g.treasury < 8) return null;
    const { C, g, L } = N, c = crownBase(S, a, N), bad = !!C.bad, sign = (k, p) => dramaRoll(S, `crown:${k}:${C.t}`) < p;
    const th = crownGrown(S, g, a, L).filter(m => !c.folk.includes(m.id) && !unfree(m) && crownOwn(m, a, L)).sort((x, y) => x.wealth - y.wealth || x.id - y.id)[0]; if (!th) return null;
    c.th = th.id; c.bad = bad ? 1 : 0; c.miss = yardNum(clamp(g.treasury * 0.15, 2, 6)); c.misst = fmtM(c.miss); c.half = yardNum(c.miss / 2);
    c.self = sign('self', bad ? 0.2 : 0.8) ? 1 : 0; c.dusk = sign('dusk', bad ? 0.8 : 0.25) ? 1 : 0;
    const t = L.trust[a.id] || 0; c.mood = t > 0.3 ? 'говорит с вами тепло' : t > 0.05 ? 'говорит с вами ровно, без обиды' : 'говорит с вами коротко и смотрит мимо';
    return c;
  },
  roles: { hero: 'hero', L: (S, c) => c.L, th: (S, c) => c.th }, near: ['L', 'th'], need: crownNeed,
  prep(S, c, sc) { const g = S._g.get(sc.g), p = S._a.get(c.bad ? c.L : c.th); g.treasury -= c.miss; p.wealth += c.miss; }, // it is gone from the store for real, and it is in somebody's house
  title: (S, c) => c.self ? '{L} приходит {L?сам|сама}: «Хлеба меньше, чем должно быть»' : 'Утром вы пересчитали общий хлеб. Он не сходится',
  why: ['не хватает: {=misst}', (S, c) => c.self ? '{L} {L?сам сказал|сама сказала} об этом, хотя {L?его|её} никто не спрашивал' : '{L} держит ключ, но о недостаче не сказал{L?|а} ни слова',
    (S, c) => c.dusk ? 'соседи видели {L.acc} у запаса после темноты' : 'замок цел, а доска в задней стене ходит под рукой', '{L} {=mood}'],
  opts: [
    { id: 'a', label: 'Спросить {L.acc} при всех', then: 'Если взял{L?|а} {L?он|она}, люди от {L?него|неё} отвернутся. Если нет, вы опозорите {L?его|её} зря.',
      do: (S, c) => c.bad ? [['store', 'L', '=miss'], ['trustAll', '=folk', 'L', -0.4], ['trustAll', '=folk', 'hero', 0.15], ['rep', 'hero', 0.06], ['bond', 'L', 'hero', 'enemy', 'при всех {hero?назвал|назвала|назвали} меня вором', 0.8], ['crown', 'end']]
        : [['bond', 'L', 'hero', 'enemy', 'зря {hero?назвал|назвала|назвали} меня вором при всей деревне', 0.9], ['trust', 'L', 'hero', -0.4], ['trustAll', '=folk', 'hero', -0.3], ['rep', 'hero', -0.05], ['crown', 'yards']],
      say: (S, c) => c.bad ? '{L} молчит слишком долго. Мешок находят у {L?него|неё} под лавкой, и свои же отходят от {L.gen} на шаг' : '{L} выворачивает на стол всё, что есть в доме. Пропажи там нет. «Ищите дальше», — говорит {L?он|она} и кладёт ключ рядом' },
    { id: 'b', label: 'Спросить {L.acc} с глазу на глаз', then: 'Без позора. Если взял{L?|а} {L?он|она}, вернёт только половину. Если нет — скажет, на кого думает.',
      do: (S, c) => c.bad ? [['store', 'L', '=half'], ['trust', 'L', 'hero', 0.05], ['crown', 'end']] : [['store', 'th', '=miss'], ['bond', 'L', 'hero', 'friend', '{hero?поверил|поверила|поверили} мне, а не слухам', 0.7], ['trust', 'L', 'hero', 0.3], ['trustAll', '=folk', 'hero', 0.15], ['crown', 'end']],
      say: (S, c) => c.bad ? '{L} смотрит в пол. Утром у запаса стоит мешок, вдвое меньше пропавшего. Больше об этом не говорят' : '«Не я. Но я знаю кто», — говорит {L}. К вечеру {th} приносит всё обратно и просит не рассказывать детям' },
    { id: 'c', label: 'Ночью проследить {hero?самому|самой}', then: 'Правду узнаете точно и хлеб вернёте. Но {L} поймёт, что вы {L?ему|ей} не верите.',
      do: (S, c) => [['store', c.bad ? 'L' : 'th', '=miss'], ['tire', 'hero', 0.12], ...(c.bad ? [['bond', 'L', 'hero', 'rival', '{hero?ходил|ходила|ходили} за мной по ночам', 0.5]] : [['trust', 'L', 'hero', -0.2]]), ['crown', 'end']],
      say: (S, c) => c.bad ? 'На третью ночь {L} выходит с мешком и видит {hero.acc}. Мешок возвращается, ключ тоже. Никто не кричит' : 'На третью ночь у запаса {hero} {you?видит|видите} {th.acc}. Утром {L} говорит: «Следы у стены ваши. Могли бы просто спросить»' },
    { id: 'd', label: 'Промолчать', then: 'Ссоры не будет. Хлеб не вернётся, и кто взял, тот поймёт, что можно.', do: [['crown', 'end']],
      say: '{hero} {you?переставляет|переставляете} мешки так, чтобы пустое место не бросалось в глаза. Но кто-то его уже заметил' }
  ],
  def: 'd'
});

/* 3. His people come for what the judgement took */
sceneAdd({
  key: 'crown.strike', over: true, follow: true, days: 10, who: 'x',
  when(S, a) {
    const N = crownNow(S, a, 'strike'); if (!N) return null;
    const { C, L } = N, c = crownBase(S, a, N); if (c.n < CROWN_BAND) return null;
    const x = c.folk.map(id => S._a.get(id)).filter(m => crownOwn(m, a, L)).sort((p, q) => leanOf(S, a, L, q) - leanOf(S, a, L, p) || p.id - q.id)[0], w = avg(c.folk.map(id => S._a.get(id)), m => m.trust[a.id] || 0);
    if (!x) return null;
    c.x = x.id; c.half = yardNum((C.fine || 4) / 2); c.halft = fmtM(c.half); c.p = clamp(0.45 + 0.4 * (a.rep || 0) + 0.4 * w, 0.15, 0.85);
    c.rest = crownGrown(S, N.g, a, L).filter(m => !c.folk.includes(m.id)).map(m => m.id);
    return c;
  },
  roles: { hero: 'hero', x: (S, c) => c.x, L: (S, c) => c.L }, near: ['L', 'x'], need: crownNeed,
  title: '{x} {x?пришёл не один|пришла не одна}: «С {L.ins} обошлись не по совести»',
  why: ['за {L.acc} {=nt} из {=of}', 'просят вернуть {L.dat} половину: {=halft}', 'в {=store} {=tt} на {=eat}', 'не договоритесь — могут уйти и увести {L.acc} с собой'],
  opts: [
    { id: 'a', label: 'Вернуть {L.dat} половину', then: 'Они останутся и успокоятся. Те, кто голосовал за вас, спросят, зачем был суд.', need: (S, c, sc) => S._g.get(sc.g).treasury >= c.half,
      do: [['crown', 'half'], ['trustAll', '=folk', 'hero', 0.25], ['trustAll', '=rest', 'hero', -0.07], ['bond', 'L', 'hero', 'rival', '{hero?взял|взяла|взяли} и {hero?вернул|вернула|вернули}, а осадок остался', 0.4], ['crown', 'end']],
      say: '{x} сам{x?|а} относит мешки к {L.dat}. Назад {x?он|она} идёт уже без спешки и здоровается' },
    { id: 'b', label: 'Не держать: кто хочет, пусть уходит с {L.ins}', then: 'Уйдут {=nt} и {L}, а с ними доля запаса. Спорить станет не с кем, но и работать будет меньше людей.', do: [['crown', 'leave']],
      say: '«Дорога там», — {you?говорит|говорите} {hero}. Собираются молча. К полудню в деревне слышно, как мало в ней осталось людей' },
    { id: 'c', label: 'Напомнить им, за что судили', then: 'Согласятся — останутся и станут верить вам больше. Нет — соберут вещи.',
      roll: { or: ['согласятся', 'не согласятся'], p: (S, c) => c.p, win: [['trustAll', '=folk', 'hero', 0.2], ['trustAll', '=folk', 'L', -0.2], ['crown', 'end']], lose: [['crown', 'leave']],
        winSay: '{hero} {you?говорит|говорите} коротко и ничего не {you?прибавляет|прибавляете}. {x} долго молчит. «Это правда», — говорит {x?он|она} наконец и садится', loseSay: '«Мы всё это уже слышали», — отвечает {x}. К полудню {=nt} уходят вместе с {L.ins}' } },
    { id: 'd', label: 'Сказать, что подумаете', then: 'Сегодня никто не уйдёт. Но они поймут, что ответа нет.', do: [['trustAll', '=folk', 'hero', -0.1], ['crown', 'yards']],
      say: '«Думайте», — говорит {x}. На улице {x?его|её} уже ждут, и никто не спрашивает, что вы сказали' }
  ],
  def: 'd'
});

/* 4. Left alone, he goes round the yards */
sceneAdd({
  key: 'crown.yards', over: true, follow: true, days: 10, who: 'L',
  when(S, a) {
    const N = crownNow(S, a, 'yards'); if (!N) return null;
    const { C, g, L } = N, c = crownBase(S, a, N), T = crownGrown(S, g, a, L).filter(m => !unfree(m) && !awayOf(S, m)).map(m => [m, leanOf(S, a, L, m)]).filter(([, v]) => Math.abs(v) < 0.45).sort((p, q) => Math.abs(p[1]) - Math.abs(q[1]) || p[0].id - q[0].id).slice(0, 3).map(([m]) => m);
    if (!T.length) return null;
    c.thin = T.map(m => m.id); c.names = crownNames(T.map(m => nameCase(m, 'genitive'))); c.v = 2; c.sum = 2 * T.length; c.sumt = fmtM(c.sum); c.vt = fmtM(2); c.again = C.again ? 1 : 0;
    c.p = clamp(0.5 + 0.35 * (a.rep || 0) + 0.35 * avg(T, m => m.trust[a.id] || 0), 0.15, 0.85);
    c.talk = g.treasury < g.members.length ? 'при мне хлеба было больше' : g.take > 0.18 ? `новая власть берёт себе ${P0(g.take)} урожая` : 'посмотрим, что от этой власти останется к весне';
    return c;
  },
  roles: { hero: 'hero', L: (S, c) => c.L }, near: ['L'], need: crownNeed,
  title: '{L} третий вечер ходит по дворам',
  why: ['был{L?|а} у {=names}', 'говорит: «{=talk}»', 'за {L.ins} уже {=nt} из {=of}'],
  opts: [
    { id: 'a', label: 'Прийти туда же и сесть за тот же стол', then: 'Спор будет при хозяевах. Кто убедит, тому они и поверят.',
      roll: { p: (S, c) => c.p, win: [['trustAll', '=thin', 'hero', 0.3], ['trustAll', '=thin', 'L', -0.12], ['crown', 'end']], lose: [['trustAll', '=thin', 'hero', -0.12], ['trustAll', '=thin', 'L', 0.1], ['crown', 'end']],
        winSay: '{hero} {you?садится|садитесь} напротив. {L} говорит о прошлом, {hero} — о том, кто завтра чинит крышу. Хозяева решают быстро', loseSay: '{L} уступает {hero.dat} место у огня и молчит. От этого {hero?его|её|ваши} слова звучат как оправдание' } },
    { id: 'b', label: 'Позвать {L.acc} и спросить, чего {L?он|она} хочет', then: 'Скажет прямо, и решать придётся сразу.', need: (S, c) => !c.again, do: [['crown', 'talk']],
      say: '{L} садится, не снимая шапки: «Спросили бы сразу, не пришлось бы ходить по дворам»' },
    { id: 'c', label: 'Отнести этим дворам по {=vt} зерна', then: 'Хлеб убедит лучше слов. Но придут и за вторым.', need: (S, c, sc, a) => a.wealth >= c.sum + 1,
      do: [['spend', 'hero', '=sum'], ['crown', 'dole'], ['trustAll', '=thin', 'hero', 0.25], ['crown', 'end']],
      say: 'Когда {L} приходит в четвёртый раз, на столе уже стоит {hero?его|её|ваш} мешок. Разговор выходит короткий' },
    { id: 'd', label: 'Пусть ходит', then: 'Ссоры не будет. Но слушать {L?его|её} станут внимательнее.', do: [['trustAll', '=thin', 'L', 0.15], ['crown', 'end']],
      say: '{L} ходит ещё неделю. Потом перестаёт: теперь ходят уже к {L?нему|ней}' }
  ],
  def: 'd'
});

/* 5. He left with his people, and there is hunger where they settled */
sceneAdd({
  key: 'crown.far', over: true, follow: true, days: 20, who: 'L',
  when(S, a) {
    const N = crownNow(S, a, 'far'); if (!N) return null;
    const { C, g, L } = N, q = L.group !== g.id && S._g.get(L.group); if (!q || q.dead || !q.home || q.leader !== L.id) return null;
    const M = q.members.map(id => S._a.get(id)).filter(Boolean), own = M.reduce((s, m) => s + Math.max(0, m.wealth), 0) + q.treasury; if (own / M.length > 3.5 || g.treasury < g.members.length * 1.2) return null;
    const v = Math.max(3, Math.floor(Math.min(g.treasury * 0.25, M.length * 1.5))), back = M.filter(m => m !== L && m.age >= 16 && !kin(m, L) && m.id !== L.spouse && !unfree(m) && (m.trust[a.id] || 0) > -0.4).sort((x, y) => (y.trust[a.id] || 0) - (x.trust[a.id] || 0) || x.id - y.id).slice(0, 6);
    return { L: L.id, q: q.id, g1: g.id, where: q.name, v, vt: fmtM(v), back: back.map(m => m.id), bn: back.length, bt: crownN(back.length), have: measN(yardNum(own)), mouths: crownEat(q), tt: measN(yardNum(g.treasury)), eat: crownEat(g), store: g.granary ? 'общем амбаре' : 'общем запасе', p: clamp(0.35 + 0.5 * avg(back, m => m.trust[a.id] || 0) + (own < M.length ? 0.2 : 0), 0.15, 0.85), rest: crownGrown(S, g, a, L).map(m => m.id) };
  },
  roles: { hero: 'hero', L: (S, c) => c.L }, near: [], need: crownNeed,
  title: 'Из деревни {L.gen} пришли пешком: хлеб у них кончился',
  why: ['в «{=where}» {=have} зерна на {=mouths}', '{L} {L?сам не пришёл|сама не пришла}, только {L?велел|велела} не просить лишнего', 'в {=store} у вас {=tt} на {=eat}'],
  opts: [
    { id: 'a', label: 'Послать им {=vt} из общего запаса', then: 'Они переживут зиму, и вражде конец. Свои спросят, почему чужим.', do: [['crown', 'aid'], ['hostile', '=g1', '=q', -1], ['bond', 'L', 'hero', 'debt', '{hero?прислал|прислала|прислали} хлеба, когда мы голодали', 0.8], ['trust', 'L', 'hero', 0.4], ['trustAll', '=rest', 'hero', -0.04], ['crown', 'end']],
      say: 'Мешки уносят на плечах. Через неделю у {hero?его|её|вашей} двери стоит пустая корзина, вымытая, и в ней ключ от общего хлеба, старый' },
    { id: 'b', label: 'Позвать назад людей, но без {L.gen}', then: 'Поверят — вернутся {=bt}. Не поверят — {L} узнает, что вы переманивали.', need: (S, c) => c.bn > 0,
      roll: { or: ['поверят', 'не поверят'], p: (S, c) => c.p, win: [['crown', 'back'], ['trust', 'L', 'hero', -0.3], ['crown', 'end']], lose: [['hostile', '=g1', '=q', 0.3], ['trust', 'L', 'hero', -0.3], ['crown', 'end']],
        winSay: 'Они возвращаются по одному, с узлами, и каждый сначала идёт к своему старому дому', loseSay: '«Мы не для того уходили», — говорят они. Дома {L} слушает их рассказ молча' } },
    { id: 'c', label: 'Отказать: самим мало', then: 'Ваш хлеб цел. Они запомнят, кто не дал.', do: [['hostile', '=g1', '=q', 0.2], ['trust', 'L', 'hero', -0.2], ['crown', 'end']],
      say: 'Они кивают, как будто этого и ждали, и уходят до темноты' }
  ],
  def: 'c'
});

/* --- the doors of this story --- */
function crownDo(S, sc, mode) {
  const C = crownOf(S), a = S._a.get(S.hero.id), g = S._g.get(sc.g), L = S._a.get(sc.cast.L), c = sc.c; if (!C || !a || !g || !L) return;
  const go = (st, days) => { C.st = st; C.due = S.tick + days; };
  if (mode === 'key') { // whether he steals: a warm, cooperative man whose child you saved hardly will; a proud one who was judged by you may
    const p = clamp(0.62 - 0.55 * L.coop + 0.2 * L.ambition - (C.saved ? 0.3 : 0) - 0.25 * (L.trust[a.id] || 0), 0.08, 0.85);
    C.bad = dramaRoll(S, `crown:bad:${C.t}`) < p ? 1 : 0; go('count', 50);
  } else if (mode === 'fine') { C.fine = c.given; go('strike', 20); }
  else if (mode === 'wait') go('yards', 40);
  else if (mode === 'yards') go('yards', 40);
  else if (mode === 'talk') { C.talk = 1; C.again = 1; go('new', 0); }
  else if (mode === 'half') { const v = Math.max(0, Math.min(c.half, g.treasury)); g.treasury -= v; L.wealth += v; }
  else if (mode === 'dole') { for (const id of c.thin) { const m = S._a.get(id); if (m) m.wealth += c.v; } }
  else if (mode === 'aid') { const q = S._g.get(c.q), v = Math.max(0, Math.min(c.v, g.treasury)); if (q) { g.treasury -= v; q.treasury += v; } }
  else if (mode === 'back') { const q = S._g.get(c.q); taleAside(S, `crown:back:${C.t}`, () => { for (const id of c.back) { const m = S._a.get(id); if (m && q && m.group === q.id) { join(S, m, g, a.id); bump(m, a, 0.2); } } }); }
  else if (mode === 'leave') { crownLeave(S, g, a, L, c.folk); if (L.group && L.group !== g.id && c.n >= CROWN_BAND) go('far', 200); else C.st = 'end'; }
  else C.st = 'end';
}
// he goes in peace with those who would rather follow him; alone, if they are too few to found a village
function crownLeave(S, g, a, L, folk) {
  const F = folk.map(id => S._a.get(id)).filter(m => m && m.group === g.id && m !== a), gs = [g.id];
  taleAside(S, `crown:leave:${L.id}`, () => {
    if (F.length < CROWN_BAND) { leave(S, L, 'move'); L.x += 40; return; }
    const ng = createGroup(S, L, F, g.id); ng.led = 1; gs.push(ng.id); S.hostility[key(g.id, ng.id)] = 0.25; S.stats.schisms++;
  });
  const ng = L.group && S._g.get(L.group), ev = log(S, ng ? 'schism' : 'quit', ng ? `${L.name} уходит из «${g.name}» с миром, за ${fem(L, 'ним', 'ней')} ${pl(F.length, 'идёт', 'идут', 'идут')} ${crownN(F.length)}: ${fem(L, 'он', 'она')} основывает «${ng.name}»` : `${L.name} уходит из «${g.name}» искать себе другую деревню`, a.x, a.y, ng ? ng.hue : g.hue,
    { who: [L.id, a.id, ...F.map(m => m.id)], gs, sides: 1, why: sent([`${fem(L, 'он был вождём', 'она была вождём')}, пока место не ${fem(a, 'занял', 'заняла')} ${a.name}`, `${a.name} ${fem(a, 'не стал', 'не стала')} ${fem(L, 'его', 'её')} держать`]) });
  if (ng) { if (!ng.powerEv) powerEvent(S, ng, ev.id); memFounding(S, ng, L, ev, 'schism'); }
  const b = bondOf(L, a); if (b && b[0] === 'enemy') { delete L.bonds[a.id]; bond(S, L, a, 'rival', `${fem(a, 'занял', 'заняла')} моё место, но ${fem(a, 'отпустил', 'отпустила')} с миром`, 0.4, false, ev.id); }
}
