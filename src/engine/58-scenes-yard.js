/* ---------- Ш5, четвёртая партия: «двор и родня» — what happens to a hero with no feast and no big village ---------- */
// The measure after Ш6 (24 islands, 221 years of heroes): a year in ten had no scene at all, half of those in a camp of a
// few people with no village around, and every fifth scene was the same boast at a feast. These scenes come from what every
// hero has — a spouse, small children, an old parent, a hungry kinsman far away, those who owe him and those who bear him
// a grudge, and the few people of a camp. Each reads the world (who is married, whose store is empty, whose bond is old).
// They are the village's own requests (ambient): the chronicler's rhythm holds them (58-chronicler). To keep them from
// coming all at once or in the same order in every life, each has its own twenty days in every sixty (yardDay), and the
// die of drama says once a season whether it comes (yardSk). After a long silence the die is thrown once more (thirst).
// In a list of scenes they come last (the file's name): a word's own scenes, the feast and the swans go before them.
const yardDay = (S, key) => (S.tick + (hash32(`${S.seed}|${key}`) >>> 0) % 60) % 60 < 20; // (by the island: with the key alone every life of every island had the same calendar)
const yardSk = (S, x) => `${seasonKey(S)}:${x}`;
const yardGroup = (S, a) => { const g = a.group && S._g.get(a.group); return g && !g.dead ? g : null; };
const yardSpouse = (S, a) => { const p = a.spouse && S._a.get(a.spouse); return p && p.group === a.group && !unfree(p) ? p : null; };
const yardIds = (S, a, skip) => { const g = yardGroup(S, a); return g ? g.members.filter(id => id !== a.id && !(skip || []).includes(id) && S._a.has(id) && S._a.get(id).age >= 18).sort((x, y) => x - y) : []; };
const yardNum = v => Math.round(v * 10) / 10;
// what it costs to keep one more person for a year: an eighth of the store, from three to ten measures
const yardCost = a => { const cost = Math.round(clamp(a.wealth * 0.12, 3, 10)); return { cost, costT: fmtM(cost) }; };

/* 1. A kinsman in another village has far less and sends word */
sceneAdd({
  key: 'yard.kinword', ambient: true, who: 'kin', near: [], cool: 720, p: 0.6, pKey: c => c.sk,
  when(S, a) {
    if (!yardDay(S, 'yard.kinword') || a.wealth < 6) return null;
    const k = S.agents.filter(m => m !== a && m.age >= 18 && m.group && m.group !== a.group && m.id !== a.spouse && !unfree(m) && m.wealth < a.wealth / 2.5 && kin(m, a) && !echoMem(S, `kinword:${m.id}`) && S._g.has(m.group))
      .sort((x, y) => x.wealth - y.wealth || x.id - y.id)[0];
    if (!k) return null;
    const v = yardNum(Math.min(8, a.wealth * 0.2));
    return { kin: k.id, poor: k.wealth < 10 ? 1 : 0, mine: fmtM(yardNum(a.wealth)), sk: yardSk(S, k.id), v, // on an old island hardly anybody is hungry: then he writes because he has heard of your full bins
      vt: fmtM(v), have: fmtM(Math.max(0, k.wealth)), where: S._g.get(k.group).name, rel: k.id === a.mother ? 'мать' : k.id === a.father ? 'отец' : k.mother === a.id || k.father === a.id ? fem(k, 'сын', 'дочь') : fem(k, 'брат', 'сестра') };
  },
  roles: { hero: 'hero', kin: (S, c) => c.kin },
  need: (S, c, sc) => ((S._a.get(sc.cast.kin) || {}).group === S._a.get(S.hero.id).group ? 'родня уже рядом' : ''),
  prep(S, c) { S.scenes.mem[`kinword:${c.kin}`] = 1; },
  title: (S, c) => (c.poor ? '{kin} из «{=where}» присылает весть: год тяжёлый' : '{kin} из «{=where}» присылает весть: слышно, у вас полные лари'),
  why: [(S, c) => (c.poor ? '{kin} — {=rel} {hero.dat}; запаса там {=have}' : '{kin} — {=rel} {hero.dat}; у {kin?него|неё} {=have}, у вас {=mine}'), 'просит не прямо: «как вы там, у нас-то по-всякому»', (S, c) => (c.poor ? 'в своей деревне {kin.dat} просить стыдно' : 'не голод: {kin?ему|ей} обидно, что родня живёт богаче')],
  opts: [
    { id: 'a', label: 'Отправить {=vt} зерна и ничего не просить', then: (S, c) => (c.poor ? 'Родня накормлена и помнит. Ваш запас меньше.' : 'Родня запомнит, что вы не зажались. Ваш запас меньше.'),
      need: (S, c, sc, a) => a.wealth >= c.v, do: [['grain', 'hero', 'kin', '=v'], ['trust', 'kin', 'hero', 0.15], ['bond', 'kin', 'hero', 'debt', '{hero?прислал|прислала|прислали} зерна, не дожидаясь просьбы', 0.5]],
      say: '{hero} {you?отправляет|отправляете} {kin.dat} в «{=where}» зерна и ничего не {you?просит|просите} взамен' },
    { id: 'b', label: 'Отправить {=vt} в долг, при слове', then: 'Вернёт до следующего года — или будет должен родне, а это хуже чужого долга.',
      need: (S, c, sc, a) => a.wealth >= c.v, do: [['grain', 'hero', 'kin', '=v'], ['oathGrain', 'kin', 'hero', '=v', 360], ['trust', 'kin', 'hero', 0.03]],
      say: '{hero} {you?отправляет|отправляете} {kin.dat} зерна в долг на год' },
    { id: 'c', label: 'Ответить вестью на весть: «и у нас по-всякому»', then: '{kin} поймёт. Родня вообще понятливая.',
      do: [['trust', 'kin', 'hero', -0.12]], say: '{hero} {you?отвечает|отвечаете} {kin.dat}, что и здесь по-всякому' }
  ],
  def: 'c', days: 4
});

/* 2. The hero's child has done mischief at a neighbour's */
sceneAdd({
  key: 'yard.mischief', ambient: true, who: 'nb', near: ['nb'], cool: 720, p: 0.5, pKey: c => c.sk,
  when(S, a) {
    if (!yardDay(S, 'yard.mischief')) return null;
    const g = yardGroup(S, a); if (!g) return null;
    const k = (S.kids || []).filter(k => (k.mo === a.id || k.fa === a.id) && S.tick - k.t >= 360 * 5 && S.tick - k.t < 360 * 14).sort((x, y) => x.t - y.t)[0]; if (!k) return null;
    const ids = mirAdults(S, g, a).filter(m => m.id !== a.spouse && !kin(m, a) && m.wealth >= 3).map(m => m.id); if (!ids.length) return null;
    return { ids, sk: yardSk(S, 'm'), f: k.sex === 'f' ? 1 : 0, kid: `${k.sex === 'f' ? 'дочь' : 'сын'}${kidNm(k)}`, years: Math.floor((S.tick - k.t) / 360) };
  },
  roles: { hero: 'hero', nb: (S, c) => c.ids },
  prep(S, c, sc) {
    const m = S._a.get(sc.cast.nb), i = Math.floor(dramaRoll(S, `yard.mischief:what:${S.tick}`) * 3);
    c.v = yardNum(Math.min(2, m.wealth * 0.2)); c.vt = fmtM(c.v); m.wealth -= c.v; // the harm is done before the neighbour comes
    c.what = [`${c.f ? 'выпустила' : 'выпустил'} кур в чужой закром — «посмотреть, что будет»`, `${c.f ? 'утопила' : 'утопил'} в ручье соседский мешок: «он был корабль»`, `${c.f ? 'накормила' : 'накормил'} соседским зерном всех окрестных собак`][i];
    c.yT = `${c.years} ${pl(c.years, 'год', 'года', 'лет')}`;
  },
  title: '{nb} ведёт за ухо вашего ребёнка',
  why: (S, c) => [`${c.kid}, ${c.yT}: ${c.what}`, `пропало ${c.vt} зерна`, 'дитя молчит и смотрит в землю — но, кажется, гордится'],
  opts: [
    { id: 'a', label: 'Заплатить за всё и извиниться', then: '{nb} останется доволен{nb?|а}. Дитя запомнит, что за него платят.',
      need: (S, c, sc, a) => a.wealth >= c.v, do: [['grain', 'hero', 'nb', '=v'], ['trust', 'nb', 'hero', 0.06]], say: '{hero} {you?платит|платите} {nb.dat} за проказу ребёнка' },
    { id: 'b', label: 'Пусть отработает: месяц носит {nb.dat} воду', then: 'Честно, долго и на виду у всей деревни.',
      do: [['trust', 'nb', 'hero', 0.1], ['rep', 'hero', 0.02]], say: '{you?Дитя|Ваше дитя} {hero.gen|} месяц носит {nb.dat} воду и к концу знает все новости деревни' },
    { id: 'c', label: '«Мои дети такого не делают»', then: (S, c) => (/ кур /.test(c.what) ? 'Поверят вам — или курам, которые всё ещё там.' : 'Поверят вам — или тому, кто всё видел.'),
      roll: { p: (S, c, sc, a) => clamp(0.3 + (a.rep || 0) * 0.8, 0.1, 0.7), win: [['trust', 'nb', 'hero', -0.03]], winSay: '{nb} уходит, бормоча. Доказать {nb?он|она} ничего не может',
        lose: [['trust', 'nb', 'hero', -0.12], ['rep', 'hero', -0.03], ['bond', 'nb', 'hero', 'rival', 'назвал{hero?|а|и} меня лжецом из-за проказы ребёнка', 0.35]], loseSay: 'Дитя тут же, при всех, рассказывает, как всё было. {nb} молча смотрит на {hero.acc}' } },
    { id: 'd', label: 'Отругать дитя и на этом разойтись', then: 'Зерно не вернётся, но слова сказаны.', do: [['trust', 'nb', 'hero', -0.03]], say: '{hero} долго {you?ругает|ругаете} дитя. {nb} ждал{nb?|а} не этого' }
  ],
  def: 'd', days: 3
});

/* 3. An old parent alone */
sceneAdd({
  key: 'yard.parent', ambient: true, who: 'old', near: ['old'], cool: 720, p: 0.6, pKey: c => c.sk,
  when(S, a) {
    if (!yardDay(S, 'yard.parent')) return null;
    const o = [a.mother, a.father].map(id => id && S._a.get(id)).filter(m => m && m.age >= 55 && m.group === a.group && (m.age >= 60 || !(m.spouse && S._a.has(m.spouse))) && !unfree(m) && !echoMem(S, `parent:${m.id}`)).sort((x, y) => y.age - x.age || x.id - y.id)[0];
    if (!o) return null;
    const g = yardGroup(S, a); if (!g || g.leader === o.id) return null;
    return { old: o.id, sk: yardSk(S, o.id), years: `${Math.floor(o.age)} ${pl(Math.floor(o.age), 'год', 'года', 'лет')}`, w: o.wealth >= 1 ? fmtM(o.wealth) : '', rel: fem(o, 'отец', 'мать'), lone: o.spouse && S._a.has(o.spouse) ? 0 : 1, adults: yardIds(S, a, [o.id]), ...yardCost(a) };
  },
  roles: { hero: 'hero', old: (S, c) => c.old },
  prep(S, c) { S.scenes.mem[`parent:${c.old}`] = 1; },
  title: 'Ваш{old?|а} {=rel} {old} больше не справляется по хозяйству',
  why: (S, c) => [c.lone ? `${c.years}, живёт ${fem(S._a.get(c.old), 'один', 'одна')}` : c.years, c.w ? `своего запаса ${c.w}` : 'своего запаса почти нет', 'вслух не жалуется, но дрова у двери кончились неделю назад'],
  opts: [
    { id: 'a', label: 'Кормить и греть как положено ({=costT} зерна)', then: 'Дорого, зато спать будете спокойно. Деревня такое видит.',
      need: (S, c, sc, a) => a.wealth >= c.cost, do: [['spend', 'hero', '=cost'], ['trust', 'old', 'hero', 0.2], ['rep', 'hero', 0.03], ['bio', 'hero', 'aid', 'Берёт на себя заботу о старике в своей семье']],
      say: '{hero} {you?берёт|берёте} на себя заботу: у {old.gen} снова горит очаг' },
    { id: 'b', label: 'Взять к себе вместе с запасом', then: 'Кормить будете вы, запас тоже будет ваш. Соседи умеют считать.',
      need: (S, c) => (S._a.get(c.old) || {}).wealth >= 1,
      do: [['grain', 'old', 'hero', 'all']],
      roll: { p: (S, c, sc, a) => clamp(0.55 + (a.rep || 0) * 0.6, 0.2, 0.85), win: [['trust', 'old', 'hero', 0.08]], winSay: '{old} переносит к {hero.dat} мешки и садится у огня: так и надо в семье',
        lose: [['rep', 'hero', -0.03], ['trustAll', '=adults', 'hero', -0.02], ['trust', 'old', 'hero', -0.03]], loseSay: 'В деревне говорят, что {hero} {hero?взял|взяла|взяли} к себе сперва мешки, а потом уже {old.acc}' } },
    { id: 'c', label: '«Ты же {old?сам всегда справлялся|сама всегда справлялась}»', then: 'И на этот раз справится. Наверное.',
      do: [['trust', 'old', 'hero', -0.15], ['rep', 'hero', -0.02]], say: '{old} кивает {hero.dat} и идёт за дровами {old?сам|сама}' }
  ],
  def: 'c', days: 4
});

/* 4. Somebody looks at a married hero too long */
sceneAdd({
  key: 'heart.look', ambient: true, who: 'dear', near: ['dear'], cool: 1080, p: 0.4, pKey: c => c.sk,
  when(S, a) {
    if (!yardDay(S, 'heart.look') || a.age < 20 || a.age > 50) return null;
    const g = yardGroup(S, a), sp = yardSpouse(S, a); if (!g || !sp) return null;
    const d = mirAdults(S, g, a).filter(m => m.sex !== a.sex && m.age >= 19 && m.age <= 45 && !m.spouse && !m.vow && !kin(m, a) && !kin(m, sp) && trustOf(S, m, a) >= 0.1 && !echoMem(S, `heart:${m.id}`))
      .sort((x, y) => trustOf(S, y, a) - trustOf(S, x, a) || x.id - y.id)[0];
    return d ? { dear: d.id, sp: sp.id, sk: yardSk(S, d.id), heart: { id: d.id, by: a.id, t: S.tick } } : null;
  },
  roles: { hero: 'hero', dear: (S, c) => c.dear, sp: (S, c) => c.sp },
  prep(S, c) { S.scenes.mem[`heart:${c.dear}`] = 1; },
  title: '{dear} третий вечер приносит вам пирог',
  why: ['{dear} {dear?не женат|не замужем} и смотрит дольше, чем нужно, чтобы отдать пирог', '{sp} пока говорит только, что пирог пересолен', 'в деревне всё видно, просто не всё говорят'],
  opts: [
    { id: 'a', label: 'Сказать прямо и по-доброму: не надо', then: 'Неловко сегодня, спокойно потом.', do: [['trust', 'dear', 'hero', -0.03], ['trust', 'sp', 'hero', 0.05]], say: '{hero} {you?возвращает|возвращаете} {dear.dat} пустое блюдо и {you?говорит|говорите} всё как есть' },
    { id: 'b', label: 'Пойти вечером к реке, где ждёт {dear}', then: 'Никто не узнает. Все так думают.',
      roll: { or: ['никто не узнает', 'узнают'], p: 0.55, win: [['mem', 'heart', '=heart'], ['bond', 'dear', 'hero', 'love', 'вечера у реки', 0.6]], winSay: 'Вечер у реки прошёл тихо. {dear} уверен{dear?|а}, что это только начало',
        lose: [['trust', 'sp', 'hero', -0.3], ['bond', 'sp', 'dear', 'rival', 'вечера у реки', 0.5], ['rep', 'hero', -0.04]], loseSay: 'У реки в тот вечер полоскали бельё. {sp} узнаёт обо всём раньше, чем {hero} {you?доходит|доходите} до дома' } },
    { id: 'c', label: 'Поставить пирог на стол и позвать {dear.acc} ужинать со всеми', then: 'Втроём за столом. Кому-то станет стыдно.',
      do: [['trust', 'sp', 'hero', 0.03], ['trust', 'sp', 'dear', 0.05], ['trust', 'dear', 'hero', -0.05]], say: '{dear} ужинает с {hero.ins} и {sp.ins}. Больше пирогов нет' },
    { id: 'd', label: 'Съесть пирог и ничего не понять', then: 'Пирог всё-таки хороший.', do: [['trust', 'dear', 'hero', -0.02]], say: '{hero} {you?ест|едите} пирог и ничего не {you?понимает|понимаете}. Или {you?делает|делаете} вид' }
  ],
  def: 'd', days: 3
});
/* 5. …and what comes of the evenings by the river */
sceneAdd({
  key: 'heart.choose', ambient: true, who: 'dear', near: ['dear', 'sp'],
  when(S, a) {
    const h = S.scenes && S.scenes.mem.heart; if (!h || h.by !== a.id || h.done || S.tick - h.t < 45) return null;
    const d = S._a.get(h.id), sp = yardSpouse(S, a);
    if (!d || !sp || d.spouse || d.group !== a.group) return null;
    return { dear: d.id, sp: sp.id, gift: 3, giftT: fmtM(3) };
  },
  roles: { hero: 'hero', dear: (S, c) => c.dear, sp: (S, c) => c.sp },
  prep(S) { S.scenes.mem.heart.done = 1; },
  title: '{dear} больше не хочет прятаться у реки',
  why: ['{dear} спрашивает, что дальше, и ждёт ответа сегодня', '{sp} в последнее время спрашивает, где вы были, и не слушает ответ'],
  opts: [
    { id: 'a', label: 'Рассказать {sp.dat} {hero?самому|самой}', then: 'Дом будет холодным надолго. Но узнают не от чужих.', do: [['trust', 'sp', 'hero', -0.15], ['trust', 'dear', 'hero', -0.1]], say: '{hero} {you?рассказывает|рассказываете} {sp.dat} всё. {sp} долго молчит, потом просит принести дров' },
    { id: 'b', label: 'Откупиться: {=giftT} зерна — и ничего не было', then: '{dear} возьмёт зерно. Простит ли — другое дело.',
      need: (S, c, sc, a) => a.wealth >= c.gift, do: [['grain', 'hero', 'dear', '=gift'], ['bond', 'dear', 'hero', 'rival', 'откупил{hero?ся|ась} от меня зерном', 0.35]], say: '{dear} берёт у {hero.gen} зерно, пересчитывает и уходит, не попрощавшись' },
    { id: 'c', label: 'Просить подождать ещё', then: 'Ещё немного. И ещё немного. Пока кто-нибудь не увидит.',
      roll: { or: ['никто не узнает', 'узнают'], p: 0.35, win: [['trust', 'dear', 'hero', -0.05]], winSay: '{dear} ждёт до осени, потом перестаёт. Не узнал никто',
        lose: [['trust', 'sp', 'hero', -0.35], ['rep', 'hero', -0.05], ['bond', 'sp', 'dear', 'rival', 'вечера у реки', 0.6]], loseSay: '{sp} приходит к реке {sp?сам|сама}. Разговор слышит полдеревни' } },
    { id: 'd', label: 'Промолчать', then: '{dear} решит за вас.', do: [['trust', 'sp', 'hero', -0.25], ['bond', 'dear', 'hero', 'rival', 'промолчал{hero?|а|и}, когда надо было выбрать', 0.5], ['rep', 'hero', -0.03]], say: '{hero} {you?молчит|молчите}, и {dear} рассказывает всё {sp.dat} {dear?сам|сама}' }
  ],
  def: 'd', days: 3
});

/* 6. Somebody speaks ill of the hero at the well */
sceneAdd({
  key: 'well.talk', ambient: true, who: 'friend', near: ['friend', 'foe'], cool: 900, p: 0.6, pKey: c => c.sk,
  when(S, a) {
    if (!yardDay(S, 'well.talk')) return null;
    const g = yardGroup(S, a); if (!g) return null;
    const ms = mirAdults(S, g, a), bad = m => { const b = bondOf(m, a); return (b && BOND_W[b[0]] < 0 ? b[2] : 0) + Math.max(0, -trustOf(S, m, a)); };
    const foe = ms.filter(m => m.id !== a.spouse && bad(m) >= 0.2 && !echoMem(S, `well:${m.id}`)).sort((x, y) => bad(y) - bad(x) || x.id - y.id)[0]; if (!foe) return null;
    const fr = ms.filter(m => m !== foe && trustOf(S, m, a) >= 0.05 && !kin(m, foe)).sort((x, y) => trustOf(S, y, a) - trustOf(S, x, a) || x.id - y.id)[0]; if (!fr) return null;
    const b = bondOf(foe, a);
    return { foe: foe.id, friend: fr.id, home: fr.id === a.spouse ? 1 : 0, sk: yardSk(S, foe.id), cause: b && BOND_W[b[0]] < 0 && b[3] ? b[3] : '', seat: S.hero.task && S.hero.task.k === 'canvass' && g.leader === foe.id ? 1 : 0, adults: yardIds(S, a, [foe.id, fr.id]) };
  },
  roles: { hero: 'hero', friend: (S, c) => c.friend, foe: (S, c) => c.foe },
  prep(S, c) { S.scenes.mem[`well:${c.foe}`] = 1; },
  title: '{friend} шёпотом: {foe} говорит о вас у колодца',
  why: (S, c) => ['что вы берёте больше, чем даёте, и что имя у вас громче дел', c.seat ? 'вы ходите по дворам и собираете людей против {foe?него|неё}: этого {foe?он|она} вам не простит' : c.cause ? `старая обида: ${sceneQuote(c.cause)}` : 'за что {foe?он|она} вас невзлюбил{foe?|а}, никто толком не знает', 'слушали человек пять, двое кивали'],
  opts: [
    { id: 'a', label: 'Подойти к колодцу и попросить повторить при вас', then: 'Повторит — будет ссора. Не повторит — будет тишина, и все её услышат.',
      roll: { p: (S, c, sc, a) => clamp(0.5 + ((a.rep || 0) - (S._a.get(sc.cast.foe).rep || 0)) * 0.7, 0.2, 0.85), win: [['rep', 'hero', 0.03], ['rep', 'foe', -0.04]], winSay: '{foe} вдруг вспоминает, что {foe?его|её} ждут дома. У колодца ещё долго улыбаются',
        lose: [['trustAll', '=adults', 'hero', -0.02], ['bond', 'foe', 'hero', 'rival', 'сцепились у колодца при всех', 0.5]], loseSay: '{foe} повторяет слово в слово, громче и с подробностями' } },
    { id: 'b', label: 'Прийти к {foe.dat} вечером с кувшином и поговорить', then: 'Стоит меры зерна и немного гордости.',
      need: (S, c, sc, a) => a.wealth >= 2, do: [['spend', 'hero', 1]],
      roll: { p: 0.6, win: [['mend', 'foe', 'hero', 'поговорили вечером за кувшином']], winSay: '{hero} и {foe} {you?сидят|сидите} до полуночи. Выясняется, что обижались на разное', lose: [['trust', 'foe', 'hero', -0.03]], loseSay: '{foe} выпивает кувшин и остаётся при своём' } },
    { id: 'c', label: 'Рассказать у колодца кое-что о {foe.pre}', then: 'Вода там чистая, а разговоры — как получится.',
      do: [['rep', 'foe', -0.04], ['rep', 'hero', -0.02], ['bond', 'foe', 'hero', 'rival', 'ославил{hero?|а|и} меня у колодца', 0.45]], say: '{hero} {you?рассказывает|рассказываете} у колодца о {foe.pre}. Слушали человек семь, трое кивали' },
    { id: 'd', label: 'Махнуть рукой', then: 'Поговорят и перестанут. Или не перестанут.', do: [['rep', 'hero', -0.01]], say: '{hero} {you?машет|машете} рукой: пусть говорят' }
  ],
  def: 'd', days: 3
});

/* 7. One who owes the hero a kindness comes to return it */
sceneAdd({
  key: 'debt.come', ambient: true, who: 'ower', near: ['ower'], cool: 720, p: 0.6, pKey: c => c.sk,
  when(S, a) {
    if (!yardDay(S, 'debt.come')) return null;
    const g = yardGroup(S, a); if (!g) return null;
    const o = mirAdults(S, g, a).filter(m => { const b = bondOf(m, a); return b && b[0] === 'debt' && b[2] >= 0.25 && S.tick - b[1] >= 100 && m.id !== a.spouse && m.wealth >= 4 && !echoMem(S, `debt:${m.id}:${b[1]}`); }).sort((x, y) => y.wealth - x.wealth || x.id - y.id)[0];
    if (!o) return null;
    const b = bondOf(o, a), v = yardNum(Math.min(4, o.wealth * 0.25));
    return { ower: o.id, bt: b[1], cause: b[3] || 'старое добро', sk: yardSk(S, o.id), v, vt: fmtM(v), adults: yardIds(S, a, [o.id]) };
  },
  roles: { hero: 'hero', ower: (S, c) => c.ower },
  prep(S, c) { S.scenes.mem[`debt:${c.ower}:${c.bt}`] = 1; },
  title: '{ower} {ower?пришёл|пришла} вернуть вам добро',
  why: (S, c) => [`за что: ${sceneQuote(c.cause)}`, `{ower?принёс|принесла} ${c.vt} зерна и держит мешок так, чтобы его было видно`, 'долг {ower?его|её} тяготит, и это заметно'],
  opts: [
    { id: 'a', label: 'Взять зерно: квиты', then: 'Честный расчёт. Больше {ower} вам ничего не {ower?должен|должна}.', do: [['grain', 'ower', 'hero', '=v'], ['quit', 'ower', 'hero'], ['trust', 'ower', 'hero', 0.02]], say: '{hero} {you?берёт|берёте} у {ower.gen} зерно, и {you?они|вы} квиты' },
    { id: 'b', label: '«Лучше скажи людям, как было»', then: 'Зерно съедят, а слово останется.', do: [['quit', 'ower', 'hero'], ['rep', 'hero', 0.05], ['trustAll', '=adults', 'hero', 0.02]], say: '{ower} рассказывает у колодца, что {hero?сделал|сделала|сделали} для {ower?него|неё} {hero}. К вечеру история вырастает вдвое' },
    { id: 'c', label: '«Мы соседи, какие счёты»', then: 'Долга нет, а дружба, может, и будет.', do: [['quit', 'ower', 'hero'], ['bond', 'ower', 'hero', 'friend', 'не {hero?взял|взяла|взяли} с меня долга', 0.5]], say: '{hero} {you?отсылает|отсылаете} {ower.acc} домой вместе с мешком' },
    { id: 'd', label: 'Сказать, что время ещё не пришло', then: 'Долг останется. {ower} будет гадать, чего вы попросите.', do: [['trust', 'ower', 'hero', -0.04]], say: '{hero} {you?говорит|говорите} {ower.dat}, что ещё {you?попросит|попросите}. {ower} уносит мешок и думает всю ночь' }
  ],
  def: 'c', days: 4
});

/* 8. Somebody has spoiled the hero's grain, and he thinks he knows who */
sceneAdd({
  key: 'rival.harm', ambient: true, who: 'foe', near: ['foe'], cool: 900, p: 0.45, pKey: c => c.sk,
  when(S, a) {
    if (!yardDay(S, 'rival.harm') || a.wealth < 6) return null;
    const g = yardGroup(S, a); if (!g) return null;
    const f = mirAdults(S, g, a).filter(m => { const b = bondOf(m, a); return m.id !== a.spouse && b && (b[0] === 'enemy' || b[0] === 'rival') && b[2] >= 0.25; }).sort((x, y) => bondOf(y, a)[2] - bondOf(x, a)[2] || x.id - y.id)[0];
    return f ? { foe: f.id, sk: yardSk(S, f.id), cause: bondOf(f, a)[3] || 'старая обида', adults: yardIds(S, a, [f.id]) } : null;
  },
  roles: { hero: 'hero', foe: (S, c) => c.foe },
  prep(S, c, sc, a) {
    c.v = yardNum(Math.min(4, a.wealth * 0.15)); c.vt = fmtM(c.v); a.wealth -= c.v; // the harm is done in the night
    c.guilty = dramaRoll(S, `rival.harm:who:${S.tick}`) < 0.65 ? 1 : 0; // who did it is thrown once and never told: only the accusation will show
  },
  title: 'Ночью кто-то залил водой ваше зерно',
  why: (S, c) => [`испорчено ${c.vt} зерна, крышка закрома отодвинута`, `у {foe.gen} на вас обида: ${sceneQuote(c.cause)}`, 'следов нет, но думать вам никто не запретит'],
  opts: [
    { id: 'a', label: 'Обвинить {foe.acc} при всех', then: 'Если это {foe?он|она} — вернёт. Если нет — вы оговорили человека.',
      roll: { or: ['вы угадали', 'вы ошиблись'], p: (S, c) => (c.guilty ? 0.85 : 0.1), win: [['grain', 'foe', 'hero', '=v'], ['rep', 'foe', -0.06], ['bond', 'foe', 'hero', 'rival', 'обвинил{hero?|а|и} меня при всех', 0.4]], winSay: '{foe} сперва смеётся, потом перестаёт. Зерно {foe?он|она} возвращает мерой в меру',
        lose: [['rep', 'hero', -0.05], ['trustAll', '=adults', 'hero', -0.02], ['bond', 'foe', 'hero', 'enemy', 'оговорил{hero?|а|и} меня при всех', 0.5]], loseSay: '{foe} клянётся, что ночью спал{foe?|а}, и люди верят {foe.dat}, а не {hero.dat}' } },
    { id: 'b', label: 'Ночью залить закром {foe.dat}', then: 'Мера за меру. Если вы угадали, чей закром.',
      roll: { or: ['не поймают', 'поймают'], p: 0.6, win: [['spend', 'foe', '=v'], ['trust', 'foe', 'hero', -0.05]], winSay: 'Наутро у {foe.gen} мокрое зерно и много вопросов', lose: [['spend', 'foe', '=v'], ['rep', 'hero', -0.08], ['bond', 'foe', 'hero', 'enemy', '{hero?испортил|испортила} ночью моё зерно и {hero?попался|попалась}', 0.6]], loseSay: '{hero.acc} застают у закрома {foe.gen} с ведром. Объяснить ведро не выходит' } },
    { id: 'c', label: 'Высушить, что можно, и поставить засов', then: 'Кто это был, вы не узнаете. Зато и не ошибётесь.', do: [['mem', 'harm:quiet', 1]], say: '{hero} {you?сушит|сушите} зерно на полотне и {you?ставит|ставите} на закром засов' }
  ],
  def: 'c', days: 3
});

/* 9. A small camp or a poor village: one pot for all? */
sceneAdd({
  key: 'camp.pot', road: true, ambient: true, who: 'cook', near: ['cook'], cool: 900, p: 0.7, pKey: c => c.sk,
  when(S, a) {
    if (!yardDay(S, 'camp.pot') || a.wealth < 3) return null;
    const g = yardGroup(S, a); if (!g || g.members.length < 2 || (g.home && g.members.length > 9)) return null;
    const ids = mirAdults(S, g, a).filter(m => m.id !== a.spouse && !kin(m, a)).sort((x, y) => x.wealth - y.wealth || x.id - y.id); if (!ids.length) return null;
    const v = yardNum(Math.min(5, a.wealth * 0.3));
    return { cook: ids[0].id, sk: yardSk(S, g.id), n: g.members.length, home: g.home ? 1 : 0, v, vt: fmtM(v), adults: yardIds(S, a), y: Math.floor(S.tick / 360) };
  },
  roles: { hero: 'hero', cook: (S, c) => c.cook },
  title: '{cook} предлагает варить из одного котла',
  why: (S, c) => [`вас ${c.n} ${pl(c.n, 'человек', 'человека', 'человек')} ${c.home ? 'в деревне' : 'у костра'}, и каждый прячет своё от каждого`, '{cook?у него|у неё} самый тощий мешок, и все это знают', 'ваш мешок тоже все видели'],
  opts: [
    { id: 'a', label: '{hero?Первым|Первой} высыпать в общий запас {=vt}', then: 'Остальным придётся высыпать следом. Или хотя бы покраснеть.', need: (S, c, sc, a) => a.wealth >= c.v,
      do: [['store', 'hero', '=v'], ['trustAll', '=adults', 'hero', 0.06], ['rep', 'hero', 0.03]], say: '{hero} {hero?первым|первой} {you?высыпает|высыпаете} зерно в общий запас. Становится тихо, потом шуршат остальные мешки' },
    { id: 'b', label: 'Согласиться, если порции раздавать будете вы', then: 'Кто держит черпак, того и слушают. И того же ругают.', need: (S, c, sc, a) => a.wealth >= c.v,
      do: [['store', 'hero', '=v']], roll: { p: (S, c, sc, a) => clamp(0.5 + (a.rep || 0), 0.2, 0.85), win: [['rep', 'hero', 0.06], ['trustAll', '=adults', 'hero', 0.02]], winSay: 'Черпак у {hero.gen}. Все сыты и все слушают',
        lose: [['trustAll', '=adults', 'hero', -0.04]], loseSay: '{cook} считает, сколько раз {hero} {hero?зачерпнул|зачерпнула|зачерпнули} себе. Насчитывает лишний' } },
    { id: 'c', label: 'Каждый ест своё', then: 'Ваш мешок останется вашим. Вечера станут тише.', do: [['trustAll', '=adults', 'hero', -0.03], ['trust', 'cook', 'hero', -0.05]], say: '{hero} {you?говорит|говорите}, что каждый ест своё. {cook} завязывает свой тощий мешок' }
  ],
  def: 'c', days: 3
});

/* 10. A friend offers to swear brotherhood */
sceneAdd({
  key: 'yard.sworn', ambient: true, who: 'bro', near: ['bro'], cool: 1080, p: 0.5, pKey: c => c.sk,
  when(S, a) {
    if (!yardDay(S, 'yard.sworn')) return null;
    const g = yardGroup(S, a); if (!g || Object.values(a.bonds || {}).filter(b => b[0] === 'sworn').length >= 2) return null;
    const b = mirAdults(S, g, a).filter(m => m.sex === a.sex && !kin(m, a) && Math.abs(m.age - a.age) <= 15 && trustOf(S, m, a) >= (S.tick - (S.hero.since || 0) < 360 ? 0.45 : 0.25) && (bondOf(m, a) || [])[0] !== 'sworn' && !echoMem(S, `sworn:${m.id}`)).sort((x, y) => trustOf(S, y, a) - trustOf(S, x, a) || x.id - y.id)[0];
    if (!b) return null;
    // his enemies come with him: that is the price of a brother
    const foe = Object.entries(b.bonds || {}).filter(([id, x]) => +id !== a.id && (x[0] === 'enemy' || x[0] === 'rival') && S._a.has(+id) && S._a.get(+id).group === g.id).sort((x, y) => y[1][2] - x[1][2] || x[0] - y[0])[0];
    return { bro: b.id, sk: yardSk(S, b.id), foes: foe ? [+foe[0]] : [], foeName: foe ? S._a.get(+foe[0]).name : '', foeF: foe && S._a.get(+foe[0]).sex === 'f' ? 1 : 0 };
  },
  roles: { hero: 'hero', bro: (S, c) => c.bro },
  prep(S, c) { S.scenes.mem[`sworn:${c.bro}`] = 1; },
  title: '{bro} предлагает вам {hero?побрататься|посестриться}',
  why: (S, c) => ['{bro?пришёл|пришла} с ножом и кувшином; нож, как выясняется, для хлеба и для клятвы', c.foeName ? `у {bro.gen} есть недруг — ${c.foeName}; после клятвы ${c.foeF ? 'она' : 'он'} не будет и вашим другом` : 'врагов у {bro.gen} в деревне нет — пока', 'клятву эту назад не берут'],
  opts: [
    { id: 'a', label: 'Поклясться', then: 'Теперь {bro?его|её} беды — ваши. И ваши — {bro?его|её}.', do: [['bond', 'hero', 'bro', 'sworn', 'клятва над хлебом', 0.7], ['bond', 'bro', 'hero', 'sworn', 'клятва над хлебом', 0.7], ['trustAll', '=foes', 'hero', -0.12]], say: '{hero} и {bro} {you?режут|режете} один хлеб и {you?клянутся|клянётесь} стоять друг за друга' },
    { id: 'b', label: '«Дружить можно и без ножа»', then: 'Дружба останется. Клятвы не будет.', do: [['bond', 'bro', 'hero', 'friend', 'выпили и поговорили по душам', 0.35]], say: '{hero} и {bro} {you?съедают|съедаете} хлеб просто так' },
    { id: 'c', label: 'Отказаться', then: '{bro} унесёт кувшин домой.', do: [['trust', 'bro', 'hero', -0.12]], say: '{bro} убирает нож. Хлеб {bro?он|она} оставляет на столе' }
  ],
  def: 'b', days: 4
});

/* 11. A young person with no parents asks for a place by the hero's fire */
sceneAdd({
  key: 'yard.orphan', ambient: true, who: 'young', near: ['young'], cool: 720, p: 0.6, pKey: c => c.sk,
  when(S, a) {
    if (!yardDay(S, 'yard.orphan') || a.age < 24 || !a.house || a.lodger) return null; // a place by the fire is asked of one who has a fire
    const g = yardGroup(S, a); if (!g) return null;
    const y = g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.age >= 14 && m.age <= 21 && !m.spouse && !unfree(m) && !mirBusy(S, m.id) && !kin(m, a) && m.wealth < 8 && !(m.mother && S._a.has(m.mother)) && !(m.father && S._a.has(m.father)) && !echoMem(S, `orphan:${m.id}`)).sort((p, q) => p.wealth - q.wealth || p.id - q.id)[0];
    return y ? { young: y.id, sk: yardSk(S, y.id), years: `${Math.floor(y.age)} ${pl(Math.floor(y.age), 'год', 'года', 'лет')}`, ...yardCost(a), lone: y.mother || y.father ? 1 : 0 } : null;
  },
  roles: { hero: 'hero', young: (S, c) => c.young },
  prep(S, c) { S.scenes.mem[`orphan:${c.young}`] = 1; },
  title: '{young} просит места у вашего очага',
  why: (S, c) => [`${c.years}, ${c.lone ? 'родителей уже нет' : 'родителей на острове нет'}`, 'просит не хлеба, а работы — но смотрит на хлеб', 'в деревне уже {young?спрашивал|спрашивала}, и везде {young?ему|ей} сказали, что подумают'],
  opts: [
    { id: 'a', label: 'Взять на год: кормить и учить ({=costT} зерна)', then: 'Лишний рот сегодня, верный человек завтра.', need: (S, c, sc, a) => a.wealth >= c.cost,
      do: [['spend', 'hero', '=cost'], ['bond', 'young', 'hero', 'mentor', '{hero?взял|взяла|взяли} к своему очагу и {hero?учил|учила|учили}', 0.6], ['bond', 'hero', 'young', 'pupil', 'рос{young?|ла} у моего очага', 0.5], ['trust', 'young', 'hero', 0.2], ['rep', 'hero', 0.02]], say: '{young} садится у {you?очага|вашего очага} {hero.gen|}, у самой двери, и впервые за месяц наедается' },
    { id: 'b', label: 'Накормить раз и отправить к главе', then: 'Доброе дело на один вечер.', need: (S, c, sc, a) => a.wealth >= 1, do: [['spend', 'hero', 0.5], ['trust', 'young', 'hero', 0.04]], say: '{hero} {you?кормит|кормите} {young.acc} и {you?показывает|показываете} дорогу к главе' },
    { id: 'c', label: 'Сказать, что подумаете', then: '{young} это уже {young?слышал|слышала}.', do: [['trust', 'young', 'hero', -0.06]], say: '{hero} {you?говорит|говорите} {young.dat}, что {you?подумает|подумаете}. {young} кивает: {young?он|она} знает, что это значит' }
  ],
  def: 'c', days: 4
});

/* 12. The spouse counts the hero's words */
sceneAdd({
  key: 'yard.spouse', ambient: true, who: 'sp', near: ['sp'], cool: 720, p: 0.6, pKey: c => c.sk,
  when(S, a) {
    if (!yardDay(S, 'yard.spouse')) return null;
    const sp = yardSpouse(S, a); if (!sp) return null;
    const o = (S.oaths || []).filter(o => o.by === a.id && o.to !== sp.id && o.st === 'open' && o.due != null && o.due - S.tick > 10 && S.tick - o.t >= 15 && (o.k === 'grain' || (o.k === 'vow' && o.what.v)) && !echoMem(S, `spouse:${o.id}`)).sort((x, y) => (y.what.v || 0) - (x.what.v || 0) || x.id - y.id)[0];
    return o ? { sp: sp.id, oath: o.id, sk: yardSk(S, o.id), text: oathText(S, o), left: mirDays(o.due - S.tick), have: fmtM(Math.max(0, a.wealth)), short: (o.what.v || 0) > a.wealth * 0.6 ? 1 : 0, kids: kidsOf(S, a), ev: o.ev } : null;
  },
  roles: { hero: 'hero', sp: (S, c) => c.sp },
  need: (S, c) => ((oathById(S, c.oath) || {}).st === 'open' ? '' : 'слово уже кончилось'),
  prep(S, c) { S.scenes.mem[`spouse:${c.oath}`] = 1; },
  title: '{sp} считает ваши обещания',
  why: (S, c) => [`вы обещали: ${c.text}; срок — через ${c.left}`, `в доме ${c.have} зерна${c.kids ? `, и ${c.kids} ${pl(c.kids, 'ребёнок', 'ребёнка', 'детей')} за столом` : ''}`, c.short ? 'отдадите обещанное — в закроме станет видно дно' : 'зерна хватает; {sp?он|она} спрашивает, почему первыми о нём узнают чужие'],
  opts: [
    { id: 'a', label: 'Сесть и посчитать вместе', then: 'Вечер скучный, зато дальше считаете вдвоём.', do: [['trust', 'sp', 'hero', 0.1]], say: '{hero} и {sp} до ночи {you?раскладывают|раскладываете} зёрнышки по столу: это нам, это им' },
    { id: 'b', label: '«Слово дано при людях, и оно будет сдержано»', then: 'Красиво. Осталось, чтобы {sp} в это {sp?поверил|поверила}.',
      roll: { p: (S, c, sc, a) => clamp(0.5 + trustOf(S, S._a.get(sc.cast.sp), a) * 0.4, 0.2, 0.85), win: [['trust', 'sp', 'hero', 0.12], ['rep', 'hero', 0.01]], winSay: '{sp} вздыхает и пересыпает зерно в отдельный мешок: этот — не трогать', lose: [['trust', 'sp', 'hero', -0.1]], loseSay: '{sp} спрашивает, можно ли сварить слово. {hero} не {you?находит|находите}, что ответить' } },
    { id: 'c', label: '«Не твоя забота»', then: 'Разговор закончится быстро. Ужин тоже.', do: [['trust', 'sp', 'hero', -0.12]], say: '{sp} молча убирает со стола всё, кроме {you?ложки|вашей ложки} {hero.gen|}' }
  ],
  def: 'a', days: 3
});

/* 13. The hero's own first house: who goes in first */
// Found by hand play: the first aim of a life came true during a fast run and nobody said a word. Not a request of the
// village (not ambient): it comes within the month he moves in, stops the clock, and happens once in a life. By custom a
// guest, not the master, steps over a new threshold first, and the whole village sees whom he has chosen.
sceneAdd({
  key: 'yard.threshold', now: 1, who: 'fr', near: ['fr', 'far'],
  when(S, a) {
    if (!a.house || a.lodger || echoMem(S, `threshold:${a.id}`)) return null;
    const g = yardGroup(S, a), h = g && houseOf(g, a.house); if (!h || h.ruined || (h.owner !== a.id && h.owner !== a.spouse)) return null;
    const got = (a.bio || []).filter(b => b[1] === 'house' && / свой дом /.test(b[2]));
    if (got.length !== 1 || got[0][0] <= (S.hero.since || 0) || S.tick - got[0][0] > 30) return null;
    const M = mirAdults(S, g, a).filter(m => m.id !== a.spouse && m.id !== g.leader && m.house !== a.house).sort((x, y) => (y.trust[a.id] || 0) - (x.trust[a.id] || 0) || x.id - y.id);
    if (M.length < 3) return null;
    const foe = m => [bondOf(m, a), bondOf(a, m)].some(b => b && (b[0] === 'rival' || b[0] === 'enemy')), fr = M.find(m => !foe(m)); if (!fr) return null;
    // a wife or a husband who rules the village lives in this very house: no guest
    const far = M.slice().reverse().find(m => m !== fr && foe(m)) || M.slice().reverse().find(m => m !== fr), head = g.leader !== a.id && g.leader !== a.spouse && S._a.has(g.leader) && (S._a.get(g.leader).trust[a.id] || 0) > -0.6 ? g.leader : null;
    const v = yardNum(Math.min(2, 0.5 + M.length * 0.1)), sp = yardSpouse(S, a);
    return { fr: fr.id, far: far.id, head, house: h.id, x: h.x, y: h.y, v, vt: fmtM(v), cold: foe(far) ? 2 : (far.trust[a.id] || 0) < 0 ? 1 : 0, sp: sp ? 1 : 0, all: M.map(m => m.id) };
  },
  roles: { hero: 'hero', fr: (S, c) => c.fr, far: (S, c) => c.far },
  at: (S, c) => ({ x: c.x, y: c.y }),
  need: (S, c) => (S._a.get(S.hero.id).house === c.house ? '' : 'дом уже не ваш'),
  prep(S, c, sc, a) { S.scenes.mem[`threshold:${a.id}`] = 1; if (!c.head) return;
    sc.cast.head = c.head; // and the two who like the chief least: they will not forgive the hero such a guest
    c.all.filter(id => id !== c.fr && id !== c.far && (S._a.get(id).trust[c.head] || 0) < -0.05).sort((x, y) => S._a.get(x).trust[c.head] - S._a.get(y).trust[c.head] || x - y).slice(0, 2).forEach((id, i) => { sc.cast['s' + (i + 1)] = id; });
  },
  title: 'Ваша изба готова. Кто войдёт первым?',
  why: (S, c) => ['дверь ещё скрипит, в углу стружка, крыша не течёт — проверяли ведром', 'по обычаю первым порог переступает не хозяин, а гость, которого он позовёт', c.head ? 'у крыльца уже стоят люди, и {head} среди них — смотрит на небо, будто {head?зашёл|зашла} случайно' : 'у крыльца уже стоят люди и делают вид, что просто проходили мимо'],
  opts: [
    { id: 'a', label: 'Позвать {fr.acc}: {fr?он|она} вам ближе всех', then: 'Друг станет ещё ближе. Остальные увидят, на кого вы опираетесь.',
      do: [['trust', 'fr', 'hero', 0.15], ['bond', 'fr', 'hero', 'friend', '{hero?позвал|позвала} меня первым гостем в новый дом', 0.5]],
      say: '{fr} снимает обувь ещё на крыльце, входит и говорит: «Тепло». Больше ничего и не нужно' },
    { id: 'b', label: 'Позвать главу: пусть {head} войдёт {head?первым|первой}', then: '{head} это оценит. Кто главу не любит, оценит тоже, по-своему.',
      need: (S, c) => !!c.head && S._a.has(c.head) && S._a.get(c.head).group === S._a.get(S.hero.id).group,
      do: (S, c, sc) => [['trust', 'head', 'hero', 0.15], ...['s1', 's2'].filter(r => sc.cast[r]).map(r => ['trust', r, 'hero', -0.08])],
      say: '{head} входит, стучит по стене кулаком и объявляет: «Стоит». В деревне это считается похвалой' },
    { id: 'c', label: (S, c) => (c.cold ? `Позвать {far.acc}, с кем вы ${c.cold > 1 ? 'в ссоре' : 'не ладите'}` : 'Позвать {far.acc}, с кем вы почти не говорили'), then: 'Войдёт — считайте, что поладили. Откажется — это увидят все.',
      roll: { p: (S, c, sc, a) => clamp(0.55 + trustOf(S, S._a.get(sc.cast.far), a) * 0.5 + (a.rep || 0) * 0.4, 0.2, 0.85),
        win: [['trust', 'far', 'hero', 0.25], ['rep', 'hero', 0.02]], winSay: '{far} долго вытирает ноги о порог, которого вчера ещё не было. Потом входит и сидит до темноты',
        lose: [['trust', 'far', 'hero', -0.05], ['rep', 'hero', -0.02]], loseSay: '{far} хвалит дверь, хвалит крышу и уходит домой. Порога {far?он|она} так и не {far?переступил|переступила}, и это видели все' } },
    { id: 'd', label: 'Позвать всех сразу и накрыть стол ({=vt} зерна)', then: 'Дорого для одного вечера. Зато в гостях у вас побывает каждый двор.', need: (S, c, sc, a) => a.wealth >= c.v + 1,
      do: [['spend', 'hero', '=v'], ['trustAll', '=all', 'hero', 0.05], ['rep', 'hero', 0.03]], say: 'В избу набивается вся деревня. Одну лавку ломают, вместо неё приносят две' },
    { id: 'e', label: (S, c) => (c.sp ? 'Никого не ждать: войти самим, всей семьёй' : 'Никого не звать: войти {hero?самому|самой}'), then: 'Тихо и даром. Люди у крыльца пожмут плечами и разойдутся.',
      do: [['trust', 'fr', 'hero', -0.03]], say: (S, c) => (c.sp ? '{hero} с семьёй {you?входит|входите} в дом, {you?закрывает|закрываете} дверь, и впервые никто не дышит {you?им|вам} в спину' : '{hero} {you?входит|входите}, {you?закрывает|закрываете} дверь и долго {you?слушает|слушаете}, как тихо бывает под своей крышей') }
  ],
  def: 'e', days: 4
});
