/* ---------- «Соседи»: the scenes (58-neighbours holds the occasions and the memory) ---------- */
// The three he goes to himself: near.grief, near.build, near.court (`when` never begins them, nearCmd does); and those that
// come back to him over the years: near.sit, near.bread, near.hands, near.judge — and near.reproach, when he did not come.
const nearNever = () => null;
// what a card is filled with: who, what has happened, how they stand
function nearCtx(S, a, o) {
  const m = S._a.get(o.w), g = S._g.get(a.group), d = S.tick - o.t, st = g.site, c = { w: o.w, k: o.k, what: o.what, tie: nearTie(a, m), foe: nearFoe(a, m) ? 1 : 0, busyT: S.hero.task ? 1 : 0 };
  if (o.k === 'grief') Object.assign(c, { full: `${o.what}${o.name ? ` ${o.name}` : ''}`, fresh: d <= NEAR_FRESH ? 1 : 0, frost: d <= NEAR_FRESH && !o.lost && seasonOf(S.tick, S.climate) === 0 ? 1 : 0, kid: o.kid || 0,
    aged: o.kid && o.age < 1 ? `${o.f ? 'ей' : 'ему'} не было и года` : `${o.dat || (o.f ? 'ей' : 'ему')} ${o.age % 10 === 1 && o.age % 100 !== 11 ? 'был' : 'было'} ${yrs(o.age)}`,
    when: d <= 1 ? 'это случилось только что' : d <= NEAR_FRESH ? 'похороны ещё не кончились' : `прошло ${nearDays(d)}`, bread: NEAR_BREAD, breadT: fmtM(NEAR_BREAD) });
  if (o.k === 'build') {
    const crew = g.members.filter(id => id !== a.id && id !== o.w && (S._a.get(id) || {}).job === 'build'), f = st.prog / st.need;
    Object.assign(c, { site: o.site, home: nearHouse(st)[1], how: f < 0.1 ? 'пока там только колышки в земле' : f < 0.45 ? 'первые венцы уже лежат' : f < 0.8 ? 'сруб поднялся выше человека' : 'осталась крыша', crew: crew.slice(0, 6), hands: crew.length,
      feed: NEAR_TABLE, feedT: fmtM(NEAR_TABLE), logs: Math.floor(S.hero.logs || 0) });
  }
  if (o.k === 'court') Object.assign(c, { v: o.v, about: o.about, how: o.how, kind: o.kind, J: o.J && S._a.has(o.J) && o.J !== a.id ? o.J : null, judge: o.J && S._a.has(o.J) ? nameOf(S, o.J) : '', ev: o.ev, back: 2, backT: fmtM(2), table: NEAR_TABLE, tableT: fmtM(NEAR_TABLE) });
  return c;
}
const nearHero = (c, m) => (c.foe ? 'между вами старая обида' : c.tie);
const nearTrust = (S, id) => ((S._a.get(id) || {}).trust || {})[S.hero.id] || 0;
// how likely he is to bring two together: whom both believe, and whose name is good
const nearPeaceP = (S, a, p, q) => clamp(0.3 + 0.35 * (nearTrust(S, p) + nearTrust(S, q)) + 0.25 * (a.rep || 0) + Math.min(0.15, 0.05 * ((S.hero.near && S.hero.near.peace || {}).n || 0)) - (bondW(S._a.get(p), S._a.get(q)) < -0.3 ? 0.12 : 0), 0.12, 0.85);

// what the good leaves between them: gratitude, or — with a friend and one of sworn kin — the same tie made firmer
function nearBond(S, c, role, kind, why, s) {
  const id = role === 'l' ? c.w : role === 'w' && c.v != null ? c.v : c.w, now = (bondOf(S._a.get(id), S._a.get(S.hero.id)) || [])[0], keep = now === 'sworn' || now === 'love' || (now === 'friend' && kind === 'debt');
  return ['bond', role, 'hero', keep ? now : kind, why, s];
}

sceneAdd({
  key: 'near.grief', who: 'w', near: ['w'], days: 4, now: 1, when: nearNever, roles: { w: (S, c) => c.w },
  title: 'У {w.gen} {=full}',
  why: (S, c) => [c.aged, c.when, nearHero(c)],
  opts: [
    { id: 'a', label: (S, c) => (c.frost ? 'Копать могилу в мёрзлой земле' : 'Остаться с {w.ins} на три дня'), then: (S, c) => (c.frost ? 'Земля сейчас как камень. Одному такое не под силу.' : 'Говорить не обязательно. Обязательно не уходить.'), need: (S, c) => !c.foe,
      do: (S, c) => [['near', 'stay'], ['tire', 'hero', c.frost ? 0.15 : 0.06], ['trust', 'w', 'hero', 0.12], nearBond(S, c, 'w', 'friend', c.frost ? `{hero?копал|копала} со мной мёрзлую землю, когда ${c.full}` : `{hero?сидел|сидела} со мной, когда ${c.full}`, 0.45), ['near', 'keep', 'w', c.frost ? 'dig' : 'sit']],
      say: (S, c) => (c.frost ? 'Земля звенит под заступом, как железо. {w} копает рядом и за весь день говорит одно слово: «Спасибо»' : 'Два дня {w} молчит. На третий ставит на стол две миски и спрашивает: «Есть будешь?» С этого всё понемногу и начинается') },
    { id: 'b', label: 'Принести хлеба на поминки', then: 'Помянуть придут все. Накормить их {w.dat} нечем.', need: (S, c, sc, a) => a.wealth >= c.bread + 0.5,
      do: (S, c) => [['grain', 'hero', 'w', '=bread'], ['trust', 'w', 'hero', 0.09], ['rep', 'hero', 0.02]].concat(c.foe ? [] : [nearBond(S, c, 'w', 'debt', `{hero?принёс|принесла} хлеб, когда ${c.full}`, 0.35)], [['near', 'keep', 'w', 'loaf']]),
      say: '{w} берёт мешок и не знает, куда его поставить. Так и стоит с ним, пока соседи рассаживаются. Хлеба хватает всем' },
    { id: 'd', label: 'Молча встать рядом', then: 'После вашей ссоры вас здесь не ждут. Тем заметнее, что вы пришли.', need: (S, c) => !!c.foe,
      roll: { or: ['{w} протянет руку', '{w} отвернётся'], p: (S, c) => clamp(0.5 + 0.4 * nearTrust(S, c.w), 0.2, 0.7), win: [['mend', 'w', 'hero', 'горе оказалось больше ссоры'], ['near', 'keep', 'w', 'sit']], lose: [['trust', 'w', 'hero', -0.02]],
        winSay: '{w} долго смотрит, потом сдвигается на лавке. Место как раз на одного. О старой обиде больше никто не вспоминает', loseSay: '{w} смотрит сквозь {hero.acc|вас}. Но соседи видели, кто приходил' } },
    { id: 'c', label: 'Сказать доброе слово и уйти', then: 'Слов сегодня скажут много.', do: [['trust', 'w', 'hero', 0.03]], say: '{w} кивает. К вечеру {w?он|она} уже не вспомнит, кто что говорил' }
  ],
  def: 'c'
});

// a village buries often: the same three answers must not sound the same (docs/playtest/review-9.md)
sceneVoices('near.grief', [
  { then: { b: 'Поминки {w} готовить не начинал{w?|а}. Не до того.', c: 'Постоять у двери тоже дело.' },
    say: { a: (S, c) => (c.frost ? 'К полудню сломан один заступ, к вечеру второй. {w} приносит третий. Копаете до звёзд и ни разу не присели' : 'Вы топите печь, носите воду и молчите. На третий день {w} ругает вас: дрова сложены не так. Значит, понемногу отпускает'),
      b: 'Хлеб режет старшая соседка, потому что у {w.gen} трясутся руки. Съедают всё. {w} долго держит пустой мешок и потом возвращает его выстиранным', c: '«Спасибо, что {hero?зашёл|зашла}», — говорит {w} и смотрит мимо вас на дорогу' } },
  { then: { a: (S, c) => (c.frost ? 'До глины сегодня не докопает никто. Но начать надо сегодня.' : 'Дома у {w.gen} теперь слишком тихо.'), b: 'Люди придут голодные: до еды сегодня никому дела не было.' },
    say: { a: (S, c) => (c.frost ? 'Сначала жжёте на земле костёр, потом копаете, потом снова жжёте. {w} подбрасывает дрова. Так греются все трое' : 'Ночью {w} начинает рассказывать, с самого начала и подряд. К утру доходит до смешного и сам{w?|а} пугается, что смеётся'),
      b: '«У меня же есть», — говорит {w} и открывает ларь. В ларе пусто. Вы ставите мешок рядом, и больше об этом не говорите', c: '{w} благодарит всех одинаково, одним и тем же словом. До вас очередь дошла девятой' } },
  { then: { a: (S, c) => (c.frost ? 'Топор возьмите тоже: сверху будет лёд.' : 'Дела подождут три дня. Они всегда ждут.'), c: 'Дома вас тоже ждут.' },
    say: { a: (S, c) => (c.frost ? 'Лёд рубите вы, землю выбирает {w}. Когда всё кончено, {w} кладёт сверху свою шапку и идёт домой без неё' : 'Вы чините {w.dat} забор. Чинить там нечего, но {w} выходит подержать доску. Потом вторую. К вечеру забор стоит как новый'),
      b: 'За столом сначала молчат, потом кто-то вспоминает историю, потом ещё одну. {w} слушает и ест. Впервые за два дня', c: 'Слово вы подбирали всю дорогу. У двери вышло другое, короче. {w} кивает' } },
  { say: { a: (S, c) => (c.frost ? 'Молодые предлагают подождать до оттепели. {w} качает головой, и вы копаете вдвоём. К ночи к вам молча спускаются ещё двое с заступами' : 'На второй день приходят соседские дети и спрашивают, можно ли поиграть во дворе. {w} разрешает. Вы оба сидите и слушаете, как они орут'),
      b: 'Вы хотите уйти незаметно, но {w} догоняет у ворот и суёт вам кусок вашего же хлеба: «На дорогу»', c: '{w} обещает зайти как-нибудь. Вы оба знаете, что не скоро' } }
]);

sceneAdd({
  key: 'near.build', who: 'w', near: ['w'], days: 4, now: 1, when: nearNever, roles: { w: (S, c) => c.w },
  need: (S, c, sc) => { const g = S._g.get(sc.g); return g.site && g.site.id === c.site ? '' : 'дом уже подняли'; },
  title: '{w} ставит {=home}',
  why: (S, c) => [c.how, c.hands ? `на срубе ${c.hands} ${pl(c.hands, 'человек', 'человека', 'человек')}` : 'на срубе никого: рук не хватает', nearHero(c)],
  opts: [
    { id: 'a', label: 'Взять топор и остаться на десять дней', then: 'Встанет быстрее. Спина напомнит вам об этом к вечеру.', need: (S, c, sc, a) => { const g = S._g.get(sc.g); return !!g.site && buildAllowed(S, g, g.site, constructionSeason(S, g)) && (!nearDuty(a) || !!dutySub(S, g, a)); },
      do: (S, c) => [['near', 'work'], ['tire', 'hero', 0.08], ['trust', 'w', 'hero', 0.11], nearBond(S, c, 'w', 'debt', '{hero?ставил|ставила} со мной {=home}', 0.5), ['near', 'keep', 'w', 'built']],
      say: '«Держи тот конец», — говорит {w}, и это надолго. К третьему дню уже никто не помнит, кто тут хозяин, а кто пришёл помочь' },
    { id: 'b', label: 'Отдать три воза своих брёвен', then: 'Вы рубили их себе. {w} это знает.', need: S => (S.hero.logs || 0) >= 3,
      do: (S, c) => [['near', 'logs'], ['trust', 'w', 'hero', 0.13], nearBond(S, c, 'w', 'debt', '{hero?отдал|отдала} мне свои брёвна на {=home}', 0.55), ['near', 'keep', 'w', 'logs']],
      say: '{w} обходит возы дважды: считает и не верит. Потом молча снимает шапку' },
    { id: 'c', label: 'Накормить тех, кто строит', then: 'Сытый топор тюкает веселее.', need: (S, c, sc, a) => a.wealth >= c.feed + 0.5,
      do: [['spend', 'hero', '=feed'], ['trust', 'w', 'hero', 0.05], ['trustAll', '=crew', 'hero', 0.04], ['near', 'keep', 'w', 'feed']],
      say: 'Котёл пустеет быстрее, чем растёт стена. Зато после обеда стена навёрстывает' },
    { id: 'd', label: 'Показать, где сруб кривой', then: 'Кривой он или нет, сейчас решат все вместе.', need: (S, c, sc, a) => ((a.xp || {}).build || 0) >= 0.25 || hasOwnRoof(S, S._g.get(sc.g), [a]),
      roll: { or: ['послушают', 'поднимут на смех'], p: (S, c, sc, a) => clamp(0.35 + 0.5 * ((a.xp || {}).build || 0) + 0.2 * nearTrust(S, c.w), 0.15, 0.85), win: [['trust', 'w', 'hero', 0.06], ['rep', 'hero', 0.02]], lose: [['trust', 'w', 'hero', -0.04]],
        winSay: 'Вешают отвес. Все долго смотрят на верёвку, потом на {hero.acc|вас}. Два венца перекладывают заново', loseSay: 'Вешают отвес. Стена прямая. «Это у тебя шея кривая», — говорит {w}, и смеётся весь сруб' } },
    { id: 'e', label: 'Пожелать дому тепла и пойти дальше', then: 'Тепло пригодится. Руки пригодились бы больше.', do: [['trust', 'w', 'hero', 0.015]], say: '«И тебе не хворать», — отвечает {w} с крыши' }
  ],
  def: 'e'
});

sceneAdd({
  key: 'near.court', who: 'l', near: ['l', 'w'], days: 4, now: 1, when: nearNever, roles: { l: (S, c) => c.w, w: (S, c) => c.v },
  title: '{l} и {w} судились {=about}',
  why: (S, c) => [`решили: ${c.how}. ${nameOf(S, c.w)} уходит ни с чем`, c.judge ? `судил ${c.judge}` : 'судили всем миром', 'с тех пор они ходят разными тропами'],
  opts: [
    { id: 'a', label: 'Позвать обоих за свой стол', then: 'За одним столом трудно не разговаривать. Но некоторые справляются.', need: (S, c, sc, a) => a.wealth >= c.table + 0.5, do: [['spend', 'hero', '=table']],
      roll: { or: ['помирятся', 'разойдутся врагами'], p: (S, c, sc, a) => nearPeaceP(S, a, c.w, c.v), win: [['mend', 'l', 'w', '{hero?помирил|помирила} нас за своим столом'], ['trust', 'l', 'hero', 0.08], ['trust', 'w', 'hero', 0.06], ['rep', 'hero', 0.02], ['near', 'peace', 'l'], ['near', 'keep', 'l', 'peace'], ['near', 'keep', 'w', 'peace']],
        lose: [['trust', 'l', 'hero', -0.03], ['trust', 'w', 'hero', -0.03]],
        winSay: 'К третьей миске спорят уже не {=about}, а о том, чья коза умнее. Домой {l} и {w} идут вместе: по дороге им, оказывается, всегда было', loseSay: '{l} ест молча. {w} ест молча. Потом оба одновременно тянутся за одним куском — и всё начинается сначала' } },
    { id: 'b', label: 'Вернуть {l.dat} проигранное из своего', then: 'Спор это не решит. Зато {l} перестанет считать убытки вслух.', need: (S, c, sc, a) => c.kind !== 'ochered' && a.wealth >= c.back + 0.5,
      do: (S, c) => [['grain', 'hero', 'l', '=back'], ['trust', 'l', 'hero', 0.1], nearBond(S, c, 'l', 'debt', '{hero?вернул|вернула} мне проигранное в суде', 0.45), ['near', 'keep', 'l', 'paid']],
      say: '«А тебе-то это зачем?» — спрашивает {l}. Хороший вопрос. Ответа {l} так и не дождётся, а зерно возьмёт' },
    { id: 'c', label: 'Сказать при всех: рассудили неправо', then: (S, c) => `{l} будет стоять за вас. {w}${c.judge ? ` и ${c.judge}` : ''} — нет.`,
      do: (S, c) => [['trust', 'l', 'hero', 0.09], nearBond(S, c, 'l', 'debt', '{hero?вступился|вступилась} за меня после суда', 0.4), ['bond', 'w', 'hero', 'rival', '{hero?оспорил|оспорила} при всех мою правоту', 0.3]].concat(c.J ? [['trustAll', [c.J], 'hero', -0.06]] : [], [['near', 'keep', 'l', 'stood']]),
      say: 'Становится тихо. {l} поднимает голову. {w} тоже — и запоминает, кто это сказал' },
    { id: 'd', label: 'Сказать: рассудили верно', then: '{w} кивнёт. {l} пойдёт домой ещё дольше.', do: (S, c) => [['trust', 'w', 'hero', 0.06], ['trust', 'l', 'hero', -0.06], ['rep', 'hero', 0.01]].concat(c.J ? [['trustAll', [c.J], 'hero', 0.03]] : []),
      say: '{l} слушает и смотрит в сторону. {w} хлопает {hero.acc|вас} по плечу чуть сильнее, чем нужно' },
    { id: 'e', label: 'Выслушать обоих и промолчать', then: 'Каждый решит, что вы за него. На неделю хватит.', do: [['trust', 'l', 'hero', 0.01], ['trust', 'w', 'hero', 0.01]], say: '{l} рассказывает, как было. {w} рассказывает, как было. Было, выходит, два раза' }
  ],
  def: 'e'
});

/* --- what comes back --- */
sceneAdd({
  key: 'near.sit', who: 'w', near: ['w'], days: 4, now: 1,
  when(S, a) {
    const N = S.hero.near, L = N && N.loss; if (!L || L.met || S.tick - L.t < 2) return null;
    const q = nearOwed(S, a, null, (m, x) => NEAR_DID[x.did][0] > 1); if (!q) return null;
    return { w: q.m.id, did: q.x.did, said: nearSaid(S, q.m, q.x), ago: nearAgo(S.tick - q.x.t), loss: L.what };
  },
  roles: { w: (S, c) => c.w },
  title: '{w} садится рядом с вами и молчит',
  why: (S, c) => [c.loss, `${c.ago} ${c.said}`],
  opts: [
    { id: 'a', label: 'Молчать вместе', then: 'Вы оба знаете, как это делается.', do: (S, c) => [['rest', 'hero', 0.12], ['trust', 'w', 'hero', 0.05], nearBond(S, c, 'w', 'friend', 'в горе мы сидели друг у друга', 0.3), ['near', 'paid', 'w']],
      say: 'К вечеру {w} встаёт, подбрасывает в очаг полено и уходит. Полено горит долго' },
    { id: 'b', label: 'Попросить {w.acc} взять на себя ваши дела', then: '{w} и сам{w?|а} хотел{w?|а} предложить.', do: [['rest', 'hero', 0.25], ['tire', 'w', 0.1], ['near', 'paid', 'w']],
      say: 'Неделю у {hero.gen|вас} во дворе всё делается само. Миски потом стоят не на тех полках, и это почему-то помогает' },
    { id: 'c', label: 'Сказать, что вам нужно побыть без людей', then: 'Обиды не будет. Но и второго раза тоже.', do: [['trust', 'w', 'hero', -0.03], ['near', 'paid', 'w']], say: '{w} кивает и уходит. На пороге остаётся тёплый хлеб' }
  ],
  def: 'a'
});

sceneAdd({
  key: 'near.bread', who: 'w', near: ['w'], days: 6, cool: 200,
  when(S, a) {
    const g = nearHome(S, a); if (!g || a.wealth >= 2) return null;
    const q = nearOwed(S, a, null, m => m.wealth >= 6); if (!q) return null;
    const v = clamp(Math.round(q.m.wealth * 0.5) / 2, 1.5, 4);
    return { w: q.m.id, did: q.x.did, said: nearSaid(S, q.m, q.x), ago: nearAgo(S.tick - q.x.t), v, vT: fmtM(v), due: 300 - S.tick % 360 + 40 + (S.tick % 360 > 250 ? 360 : 0), have: fmtM(Math.max(0, a.wealth)), wh: fmtM(q.m.wealth) };
  },
  roles: { w: (S, c) => c.w },
  need: (S, c) => (S._a.get(c.w).wealth >= c.v ? '' : 'у соседа самого пусто'),
  title: '{w} ставит у вашей двери мешок',
  why: (S, c) => [`у вас осталось ${c.have}, и это заметно`, `${c.ago} ${c.said}`, `у {w.gen} ${c.wh}`],
  opts: [
    { id: 'a', label: 'Взять мешок', then: 'Вы в расчёте. Так добро и ходит по кругу.', do: [['grain', 'w', 'hero', '=v'], ['quit', 'w', 'hero'], ['near', 'paid', 'w']], say: '«Да чего там», — говорит {w} и уходит, не дожидаясь благодарности' },
    { id: 'b', label: 'Взять, но в долг до урожая', then: 'Мешок тот же. А помощь остаётся за {w.ins}.', do: [['grain', 'w', 'hero', '=v'], ['oathGrain', 'hero', 'w', '=v', '=due'], ['trust', 'w', 'hero', 0.04]], say: '«Гордость — тоже еда, — говорит {w}, — но на ней зиму не протянешь». Мешок всё-таки остаётся' },
    { id: 'c', label: 'Отказаться: сами справитесь', then: 'Красиво. Есть от этого меньше не захочется.', do: [['trust', 'w', 'hero', 0.03], ['glory', 'hero', 0.2]], say: '{w} уносит мешок обратно. Медленно: вдруг {hero} {you?передумает|передумаете}' }
  ],
  def: 'a'
});

// soon after: the house is up, and whoever helped is called first
sceneAdd({
  key: 'near.hearth', who: 'w', near: ['w'], days: 10,
  when(S, a) {
    const N = S.hero.near, g = N && nearHome(S, a); if (!g) return null;
    for (const id in N.mem) { const x = N.mem[id], m = S._a.get(+id); if (x.fest || x.by || !['built', 'logs', 'feed'].includes(x.did) || !m || m.group !== g.id || awayOf(S, m) || unfree(m) || S.tick - x.t > 150 || (g.site && g.site.forH === m.id)) continue;
      if (livingHouses(g).some(h => h.owner === m.id || h.owner && h.owner === m.spouse)) return { w: m.id, did: x.did, said: nearSaid(S, m, x) }; }
    return null;
  },
  roles: { w: (S, c) => c.w },
  prep(S, c) { S.hero.near.mem[c.w].fest = S.tick; },
  title: '{w} зовёт вас на новоселье',
  why: (S, c) => ['дом готов, в печи впервые горит огонь', c.said],
  opts: [
    { id: 'a', label: 'Сесть на почётное место', then: 'У самой печи. Все увидят, кого туда посадили.', do: [['trust', 'w', 'hero', 0.04], ['glory', 'hero', 0.4], ['rep', 'hero', 0.02]], say: 'Место у печи почётное и очень жаркое. {hero} {you?терпит|терпите} до третьей чаши' },
    { id: 'b', label: 'Принести огонь из своего очага', then: 'Говорят, так в новом доме приживается тепло.', do: (S, c) => [['trust', 'w', 'hero', 0.06], nearBond(S, c, 'w', 'friend', '{hero?принёс|принесла} огонь в мой новый дом', 0.35), ['tire', 'hero', 0.05]], say: 'Горшок с углями несут через всю деревню, и вся деревня советует, как его держать. {w} принимает его двумя руками' },
    { id: 'c', label: 'Рассказать, как этот дом строили', then: 'Главное — вовремя остановиться.', roll: { or: ['смеются все', 'не смеётся только {w}'], p: (S, c, sc, a) => clamp(0.55 + 0.3 * nearTrust(S, c.w) + 0.2 * (a.rep || 0), 0.3, 0.9), win: [['rep', 'hero', 0.03], ['trust', 'w', 'hero', 0.03]], lose: [['trust', 'w', 'hero', -0.03]],
      winSay: 'Историю про бревно, которое несли не в ту сторону, просят повторить. Дважды', loseSay: 'Выясняется, что бревно не в ту сторону нёс{w?|ла} {w}' } }
  ],
  def: 'a'
});

// a year after: he is called to remember
sceneAdd({
  key: 'near.year', who: 'w', near: ['w'], days: 10,
  when(S, a) {
    const N = S.hero.near, g = N && nearHome(S, a); if (!g) return null;
    for (const id in N.mem) { const x = N.mem[id], m = S._a.get(+id), d = S.tick - x.t; if (x.fest || x.by || !['sit', 'dig', 'loaf'].includes(x.did) || !x.what || d < 335 || d > 420 || !m || m.group !== g.id || awayOf(S, m) || unfree(m) || nearFoe(a, m)) continue;
      return { w: m.id, did: x.did, what: x.what, said: nearSaid(S, m, x), wed: /муж|жена/.test(x.what) && m.spouse ? 1 : 0, cup: 1, cupT: fmtM(1) }; }
    return null;
  },
  roles: { w: (S, c) => c.w },
  prep(S, c) { S.hero.near.mem[c.w].fest = S.tick; },
  title: 'Год, как у {w.gen} {=what}',
  why: (S, c) => [c.said, c.wed ? 'в доме снова двое, но этот день здесь помнят' : '{w} зовёт только своих. Вас позвали'],
  opts: [
    { id: 'a', label: 'Прийти и принести хлеба', then: 'Теперь это уже не беда. Это память.', need: (S, c, sc, a) => a.wealth >= c.cup + 0.5, do: (S, c) => [['grain', 'hero', 'w', '=cup'], ['trust', 'w', 'hero', 0.06], nearBond(S, c, 'w', 'friend', 'через год {hero?пришёл|пришла} помянуть вместе со мной', 0.4)], say: 'Сначала вспоминают молча. Потом кто-то говорит: «А помните, как…» — и до ночи уже никто не молчит' },
    { id: 'b', label: 'Зайти вечером и помочь по дому', then: 'Крыльцо, дрова, петля на двери. Слова не понадобятся.', do: (S, c) => [['tire', 'hero', 0.06], ['trust', 'w', 'hero', 0.05], ['rest', 'w', 0.05]], say: 'Петля на двери больше не скрипит. {w} открывает и закрывает её ещё раз, просто так' },
    { id: 'c', label: 'Не ходить: год прошёл', then: 'У вас свои дела. {w} поймёт. Наверное.', do: [['trust', 'w', 'hero', -0.03]], say: 'Вечером {w} убирает со стола лишнюю миску' }
  ],
  def: 'c'
});

sceneAdd({
  key: 'near.hands', who: 'w', near: ['w'], days: 6, cool: 120,
  when(S, a) {
    const g = nearHome(S, a), st = g && g.site; if (!st || st.kind !== 'house' || st.forH !== heroFamily(S, g, a)[0] || st.prog > st.need * 0.7 || S.hero.near && S.hero.near.hand || !buildAllowed(S, g, st, constructionSeason(S, g))) return null;
    const q = nearOwed(S, a, null, m => m.age < 60 && m.energy > 0.45 && m.job !== 'build' && g.leader !== m.id); if (!q) return null;
    return { w: q.m.id, did: q.x.did, said: nearSaid(S, q.m, q.x), ago: nearAgo(S.tick - q.x.t), site: st.id, home: nearHouse(st)[0] };
  },
  roles: { w: (S, c) => c.w },
  need: (S, c, sc) => { const g = S._g.get(sc.g); return g.site && g.site.id === c.site ? '' : 'дом уже стоит'; },
  title: '{w} приходит к вашему срубу со своим топором',
  why: (S, c) => ['ваш дом ещё строится', `${c.ago} ${c.said}`],
  opts: [
    { id: 'a', label: 'Показать, с какого конца начинать', then: 'Десять дней рядом с вами будет ещё один топор.', do: [['near', 'hand', 'w'], ['quit', 'w', 'hero'], ['near', 'paid', 'w']], say: '{w} и сам{w?|а} знает, с какого. Но выслушивает до конца' },
    { id: 'b', label: 'Отпустить: у {w.gen} и своих дел хватает', then: 'Добро останется за {w.ins}. Дом подождёт.', do: [['trust', 'w', 'hero', 0.04]], say: '«Смотри, второй раз не приду», — говорит {w}. Топор всё-таки забывает у {hero.gen|вас}. До осени' }
  ],
  def: 'a'
});

sceneAdd({
  key: 'near.judge', who: 'p', near: ['p', 'q'], ambient: true, days: 12, cool: 540,
  when(S, a) {
    const N = S.hero.near, P = N && N.peace, g = P && nearHome(S, a); if (!g || S.tick - P.t < 100) return null;
    for (const m of mirAdults(S, g, a)) if (m.id !== g.leader && m.name !== P.w) for (const id in m.bonds || {}) { // a fight for the chief's place is not mended by a supper
      const b = m.bonds[id], o = S._a.get(+id); if (BOND_W[b[0]] >= 0 || b[2] < 0.3 || !o || o.group !== g.id || o === a || o.id === g.leader || o.age < 18 || unfree(o) || nearOwn(a, m) || nearOwn(a, o) || awayOf(S, o) || awayOf(S, m) || kin(m, a) || kin(o, a) || echoMem(S, `judge:${Math.min(m.id, o.id)}:${Math.max(m.id, o.id)}`)) continue;
      return { p: m.id, q: o.id, fame: P.w, why0: sceneQuote(b[3] || 'старая ссора'), table: NEAR_TABLE, tableT: fmtM(NEAR_TABLE) };
    }
    return null;
  },
  roles: { p: (S, c) => c.p, q: (S, c) => c.q },
  prep(S, c) { S.scenes.mem[`judge:${Math.min(c.p, c.q)}:${Math.max(c.p, c.q)}`] = 1; },
  title: '{p} и {q} пришли мириться. Или ссориться при вас',
  why: (S, c) => [`{p} говорит: ${c.why0}`, `за вашим столом однажды уже помирились: ${c.fame} всем рассказывает`],
  opts: [
    { id: 'a', label: 'Усадить обоих за стол', then: 'Один раз это уже вышло.', need: (S, c, sc, a) => a.wealth >= c.table + 0.5, do: [['spend', 'hero', '=table']],
      roll: { or: ['помирятся', 'не помирятся'], p: (S, c, sc, a) => nearPeaceP(S, a, c.p, c.q), win: [['mend', 'p', 'q', '{hero?помирил|помирила} нас за своим столом'], ['trust', 'p', 'hero', 0.07], ['trust', 'q', 'hero', 0.07], ['rep', 'hero', 0.03], ['near', 'peace', 'p']], lose: [['trust', 'p', 'hero', -0.02], ['trust', 'q', 'hero', -0.02]],
        winSay: '{p} и {q} жмут друг другу руки так, будто меряются силой. Но жмут. Теперь за этим будут ходить и другие', loseSay: '{p} и {q} доедают всё, что было на столе, и уходят такими же врагами. Только сытыми' } },
    { id: 'b', label: 'Сказать обоим, что они оба хороши', then: 'Общий враг иногда мирит лучше общего стола.',
      roll: { or: ['помирятся против вас', 'обидятся порознь'], p: 0.45, win: [['mend', 'p', 'q', 'вместе обиделись на соседа'], ['trust', 'p', 'hero', -0.04], ['trust', 'q', 'hero', -0.04], ['rep', 'hero', 0.02]], lose: [['trust', 'p', 'hero', -0.05], ['trust', 'q', 'hero', -0.05]],
        winSay: '{p} и {q} переглядываются. Уходят они вдвоём и всю дорогу обсуждают {hero.acc|вас}. Мир, как ни крути', loseSay: '{p} хлопает дверью. Потом хлопает {q}. Дверь жалко' } },
    { id: 'c', label: 'Сказать, что вы им не суд', then: 'Чужая ссора останется чужой.', do: [['trust', 'p', 'hero', -0.02], ['trust', 'q', 'hero', -0.02]], say: 'Они стоят у ворот ещё немного: вдруг {hero} {you?передумает|передумаете}. Потом расходятся в разные стороны' }
  ],
  def: 'c'
});

sceneAdd({
  key: 'near.reproach', who: 'w', near: ['w'], ambient: true, days: 12, cool: 360, p: 0.7, pKey: c => c.sk,
  when(S, a) {
    const N = S.hero.near, g = N && nearHome(S, a); if (!g) return null;
    for (const q of N.miss) { const m = S._a.get(q.w), d = S.tick - q.t; if (d < 6 || d > 90 || !m || m.group !== g.id || awayOf(S, m) || unfree(m)) continue;
      return { w: q.w, sk: `${q.w}:${q.t}`, k: q.k, what: q.what, tie: q.tie, ago: nearAgo(d), bread: NEAR_TABLE, breadT: fmtM(NEAR_TABLE) }; }
    return null;
  },
  roles: { w: (S, c) => c.w },
  prep(S, c, sc) { nearDo(S, sc, 'said', 'w'); },
  title: '{w} проходит мимо и не здоровается',
  why: (S, c) => [c.k === 'grief' ? `${c.ago} у {w.gen} ${c.what}, а вы не пришли` : `{w} {w?ставил|ставила} ${c.what.replace('ставит ', '')}, а вы не пришли помочь`, `${c.tie}, потому и ждали именно вас`],
  opts: [
    { id: 'a', label: 'Прийти сейчас, с хлебом', then: 'Поздно. Но «поздно» всё-таки лучше, чем «никогда».', need: (S, c, sc, a) => a.wealth >= c.bread + 0.5, do: [['grain', 'hero', 'w', '=bread'], ['trust', 'w', 'hero', 0.08]], say: '{w} берёт хлеб, ломает пополам и половину отдаёт обратно. «Садись уж»' },
    { id: 'b', label: 'Объяснить, что были дела', then: 'Дела были у всех.', roll: { or: ['поймёт', 'не поймёт'], p: (S, c) => clamp(0.3 + 0.6 * nearTrust(S, c.w), 0.15, 0.85), win: [['trust', 'w', 'hero', 0.05]], lose: [['trust', 'w', 'hero', -0.04]],
      winSay: '«Ладно, — говорит {w}. — Я сам{w?|а} хорош{w?|а}: мог{w?|ла} и позвать»', loseSay: '«Дела», — повторяет {w}, как будто пробует слово на вкус. Вкус не нравится' } },
    { id: 'c', label: 'Не заметить, что вас не заметили', then: 'Так можно жить годами. Многие и живут.', do: [['trust', 'w', 'hero', -0.03]], say: '{hero} {you?смотрит|смотрите} на облака. {w} смотрит на забор. Все остаются при своём' }
  ],
  def: 'c'
});
