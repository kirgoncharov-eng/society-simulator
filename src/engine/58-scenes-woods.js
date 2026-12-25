/* ---------- «Лес помнит»: the scenes (58-woods holds the memory and the doors) ---------- */
// from (S, a, g) -> the context: the scene is opened by the season's work (58-season-cases, woodsWork); when — by itself.
const woodsUp = s => s[0].toUpperCase() + s.slice(1);
function woodsBeastCtx(S, a, g, b, k) {
  const B = WOODS_BEAST[k], m = b && woodsMark(b), M = woodsMate(S, g, a, b && b.scar); if (!M) return null;
  const vow = woodsVowed(S, a, b);
  return { k, nom: B.nom, Nom: woodsUp(B.plain), plain: B.plain, acc: B.acc, mate: M.id, power: energyWord(a), beast: b && b.seen ? 1 : 0, bid: b ? b.id : 0, meet: b ? b.n : 0, ...(b ? { last: woodsLast(S, a, b), hurt: b.hurt ? 1 : 0, by: b.by, scar: b.scar && b.scar.id === M.id ? 1 : 0, scarMe: b.scar && b.scar.id === a.id ? 1 : 0 } : {}),
    ...(m ? { mark: m[0], nick: m[1], nickA: m[2], nickD: m[3], nickI: m[4] } : {}), ...(vow ? { vow: vow.id, vowLeft: mirDays(Math.max(1, vow.due - S.tick)) } : {}), bonus: b ? 0.08 * Math.min(3, b.n) + (b.hurt ? 0.15 : 0) : 0 };
}
const woodsMateP = (S, sc) => 0.18 + 0.15 * S._a.get(sc.cast.mate).skill;
// what was seen of it when it got away: said once, when the name is given
const woodsNamed = (S, c) => (c.nickI ? ` Теперь его узнают: ${c.mark}. В деревне его прозвали ${c.nickI}` : '');

/* 1. A fresh track: the first meeting */
sceneAdd({
  key: 'woods.track', who: 'mate', near: ['mate'], days: 2,
  when: () => null,
  from(S, a, g) { // one he has passed by without a look is still there: the same track, if the season is still its own
    const b = woodsBeast(S, g), k = seasonOf(S.tick, S.climate); if (b && (b.seen || S.tick - b.t < WOODS_BACK)) return null;
    return woodsBeastCtx(S, a, g, b && b.k === k ? b : null, k);
  },
  roles: { mate: (S, c) => c.mate },
  title: 'Свежий след: {=nom}',
  why: (S, c) => [c.bid ? c.last : '', c.k === 0 ? 'медведь проснулся среди зимы, голодный и злой' : c.k === 3 ? 'лось крупный и никуда не спешит' : 'земля в следу ещё сырая: прошёл на рассвете', c.power, '{mate} сегодня в деревне и в лес пойдёт с вами охотно'],
  opts: [
    { id: 'a', label: 'Идти по следу {hero?одному|одной}', then: 'Всё мясо охотника ваше. Если не повезёт, звать будет некого.',
      roll: { p: (S, c, sc, a) => woodsP(a, c.k), win: [['woods', 'kill', 1]], lose: [['woods', 'miss', 'hero']],
        winSay: '{hero} {you?берёт|берёте} {=acc} {hero?один|одна|в одиночку}. За мясом {you?возвращается|возвращаетесь} дважды: за раз столько не унести',
        loseSay: (S, c) => `{=Nom} уходит, а {hero} {you?хромает|хромаете} домой.${woodsNamed(S, c)}` } },
    { id: 'b', label: 'Позвать {mate.acc}', then: 'Вдвоём надёжнее. Мясо пополам, но и достаться может {mate.dat}.',
      roll: { p: (S, c, sc, a) => woodsP(a, c.k, woodsMateP(S, sc)), win: [['woods', 'kill', 0.5], ['trust', 'mate', 'hero', 0.12]], lose: [['woods', 'miss', 'mate'], ['trust', 'mate', 'hero', -0.08]],
        winSay: '{hero} и {mate} {you?берут|берёте} {=acc} вдвоём. Потом каждый рассказывает, что главный удар был его',
        loseSay: (S, c) => `{=Nom} бросается на {mate.acc} и уходит. {hero} {you?ведёт|ведёте} {mate?его|её} домой под руку.${woodsNamed(S, c)}` } },
    { id: 'c', label: 'Вырыть яму на тропе', then: 'Три дня с лопатой, зато без драки. Часть мяса пропадёт.', need: (S, c) => c.k !== 0,
      do: [['tire', 'hero', 0.12]],
      roll: { or: ['попадётся', 'не попадётся'], p: 0.45, win: [['woods', 'kill', 1, 0.7]], lose: [['woods', 'pass'], ['trust', 'mate', 'hero', -0.06]],
        winSay: 'На третье утро из ямы кто-то тяжело дышит. {hero} {you?берёт|берёте} {=acc} без единой царапины',
        loseSay: 'На третье утро из ямы доносится ругань. Это {mate}: {mate?ходил|ходила} за хворостом. {=Nom} прошёл в двух шагах от края' } },
    { id: 'd', label: 'Пройти мимо', then: 'Останетесь целы. Но зверь тоже никуда не денется.', do: [['woods', 'pass']],
      say: '{hero} {you?обходит|обходите} след стороной. {=Nom} остаётся в лесу и об этом не знает' }
  ],
  def: 'd'
});

/* 2. The same beast again: on the hero's path, or because he has vowed it at a feast */
sceneAdd({
  key: 'woods.again', who: 'mate', near: ['mate'], days: 2, cool: 60, p: 0.12,
  when(S, a) { // only for a vow: the word does not wait for the season of the hunt
    const g = a.group && S._g.get(a.group), b = g && woodsBeast(S, g); if (!b || !b.seen || a.energy < 0.35) return null;
    const o = woodsVowed(S, a, b); return o && S.tick - o.t >= 20 && S.tick - b.t >= 30 ? woodsBeastCtx(S, a, g, b, b.k) : null;
  },
  from(S, a, g) { const b = woodsBeast(S, g); return b && b.seen && S.tick - b.t >= WOODS_BACK ? woodsBeastCtx(S, a, g, b, b.k) : null; },
  roles: { mate: (S, c) => c.mate },
  need: (S, c) => { const b = (woodsPeek(S) || {}).b; return b && b.id === c.bid ? '' : 'зверя здесь больше нет'; },
  title: (S, c) => (c.vow ? 'У ручья видели {=nickA}' : c.meet > 1 ? '{=nick} опять на вашей тропе' : 'Это снова он: {=nick}'),
  why: (S, c) => [c.last, c.hurt ? 'с тех пор он хромает: ваш удар не пропал' : `это ${c.plain}, и его ни с кем не спутаешь: ${c.mark}`, c.vow ? `вы при всех обещали его взять; срок — через ${c.vowLeft}` : 'его повадки вы теперь знаете', c.power],
  opts: [
    { id: 'a', label: 'Идти на {=nickA} {hero?одному|одной}', then: (S, c) => (c.scarMe ? 'Старый счёт. Мясо, слава или новая рана — всё ваше.' : 'Мясо, слава или рана — всё ваше.'),
      roll: { p: (S, c, sc, a) => woodsP(a, c.k, c.bonus), win: [['woods', 'kill', 1]], lose: [['woods', 'miss', 'hero']],
        winSay: '{hero} {you?берёт|берёте} {=nickA}. В деревне сначала не верят, потом идут смотреть, потом просят рассказать ещё раз',
        loseSay: (S, c) => (c.left ? '{=nick} сбивает {hero.acc} с ног и уходит за реку. Больше его здесь никто не видел' : '{=nick} снова уходит, а {hero} снова {you?хромает|хромаете} домой. Похоже, он тоже {you?его|вас} запомнил') } },
    { id: 'b', label: (S, c) => (c.scar ? 'Взять {mate.acc}: у {mate?него|неё} с ним свой счёт' : 'Взять с собой {mate.acc}'), then: 'Мясо пополам. Рисковать тоже будете вдвоём.',
      roll: { p: (S, c, sc, a) => woodsP(a, c.k, c.bonus + woodsMateP(S, sc)), win: [['woods', 'kill', 0.5], ['trust', 'mate', 'hero', 0.15]], lose: [['woods', 'miss', 'mate'], ['trust', 'mate', 'hero', -0.08]],
        winSay: (S, c) => (c.scar ? '{=nickA} {you?берут|берёте} вдвоём. {mate} долго стоит над ним и говорит только: «Ну вот»' : '{hero} и {mate} {you?берут|берёте} {=nickA} вдвоём. До дома доходят затемно, а рассказывать начинают ещё в лесу'),
        loseSay: (S, c) => (c.left ? '{=nick} достаёт {mate.acc} и уходит за реку. Больше его здесь никто не видел' : '{=nick} достаёт {mate.acc} и уходит в ельник. Обратно {you?идут|идёте} молча') } },
    { id: 'c', label: 'Найти, где он спит, и прийти до рассвета', then: 'Ночь без сна в мокрой траве. Зато ударите первым, и раны не будет.', do: [['tire', 'hero', 0.15]],
      roll: { or: ['застанете', 'не застанете'], p: (S, c, sc, a) => woodsP(a, c.k, c.bonus + 0.1), win: [['woods', 'kill', 1]], lose: [['woods', 'miss', '']],
        winSay: '{=nick} просыпается на мгновение позже, чем нужно. {hero} {you?возвращается|возвращаетесь} к завтраку',
        loseSay: (S, c) => `Лёжка ещё тёплая, а {=nickA} нет. Он ушёл {you?у него|у вас} за спиной, и след это показывает${c.left ? '. След ведёт за реку и обратно не возвращается' : ''}` } },
    { id: 'd', label: 'Оставить его в покое', then: 'Он больше не ваш, а вы — не его.', need: (S, c) => !c.vow, do: [['woods', 'end', 'peace']],
      say: '{hero} {you?опускает|опускаете} рогатину. {=nick} смотрит, потом уходит, не торопясь. С тех пор {you?они обходят|вы с ним обходите} друг друга стороной' },
    { id: 'e', label: 'Не сегодня', then: 'Он ещё придёт. Срок обещания тоже.', need: (S, c) => !!c.vow, do: [['woods', 'pass']], say: '{hero} {you?отпускает|отпускаете} {=nickA} до другого раза. Обещание остаётся' }
  ],
  def: (S, c) => (c.vow ? 'e' : 'd')
});

/* 3. The beast he let go comes to the yards */
sceneAdd({
  key: 'woods.yard', ambient: true, who: 'own', near: ['own', 'mate'], days: 10, p: 0.5, pKey: c => c.sk,
  when(S, a) {
    const g = a.group && S._g.get(a.group), b = g && woodsBeast(S, g), d = b ? S.tick - b.t : 0; if (!b || b.yard || d < WOODS_YARD[0] || d > WOODS_YARD[1] || !g.home) return null;
    if (S.tales && S.tales.open.some(T => T.k === 'beast')) return null; // one beast at the fence is enough
    const c = woodsBeastCtx(S, a, g, b, b.k); if (!c) return null;
    const own = mirAdults(S, g, a).filter(m => m.id !== c.mate && m.id !== a.spouse && !kin(m, a) && !awayOf(S, m)).sort((x, y) => herdOf(y) - herdOf(x) || x.id - y.id)[0]; if (!own) return null;
    return { ...c, sk: `woods:${b.id}`, own: own.id, goat: WOODS_BEAST[b.k].mark === 0 && herdOf(own) >= 1 ? 1 : 0, kind: WOODS_BEAST[b.k].mark, v: 2, wit: woodsWit(S, g, a, [own.id]) };
  },
  roles: { own: (S, c) => c.own, mate: (S, c) => c.mate },
  need: (S, c) => { const b = (woodsPeek(S) || {}).b; return b && b.id === c.bid ? '' : 'зверя здесь больше нет'; },
  prep(S, c) { const b = woodsMem(S).b; b.yard = 1; c.seenWas = b.seen ? 1 : 0; b.seen = 1; c.beast = 1; },
  title: (S, c) => (c.kind === 0 ? (c.goat ? '{=nick} ночью задрал козу у {own.gen}' : '{=nick} ночью ломился в клеть к {own.dat}') : c.kind === 1 ? '{=nick} за ночь перерыл огород {own.gen}' : '{=nick} ночью съел у {own.gen} весь стог'),
  why: (S, c) => [`${c.plain} приметный: ${c.mark}${c.seenWas ? '' : `, за это его уже и прозвали`}`, c.last, '{own} спрашивает у колодца, кто теперь за это заплатит, и смотрит на вас'],
  opts: [
    { id: 'a', label: 'Пойти за ним сегодня же', then: 'След свежий, и он сытый: далеко не ушёл.', roll: { p: (S, c, sc, a) => woodsP(a, c.k, c.bonus + 0.12), win: [['woods', 'kill', 1], ['trustAll', '=wit', 'hero', 0.04], ['trust', 'own', 'hero', 0.12]], lose: [['woods', 'miss', 'hero']],
      winSay: '{hero} {you?догоняет|догоняете} {=nickA} у первого же ручья. {own} приходит на шкуру посмотреть и уходит с самым большим куском',
      loseSay: '{=nick} ждал. {hero} {you?возвращается|возвращаетесь} к вечеру без мяса и с порванным плечом' } },
    { id: 'b', label: 'Собрать людей и гнать его за реку', then: 'Шум, огонь и колотушки. Мяса не будет, зато и зверя тоже.', do: [['tire', 'hero', 0.06]],
      roll: { p: (S, c, sc, a) => clamp(0.55 + 0.25 * (a.rep || 0), 0.35, 0.85), win: [['woods', 'end', 'gone'], ['trustAll', '=wit', 'hero', 0.05]], lose: [['woods', 'miss', 'mate'], ['trustAll', '=wit', 'hero', -0.03]],
        winSay: 'Полдеревни орёт и стучит в котлы. {=nick} уходит за реку и ни разу не оборачивается',
        loseSay: '{=nick} бежит не туда, куда гонят, а туда, где стоит {mate}. {mate.acc} приносят на плаще' } },
    { id: 'c', label: 'Отдать {own.dat} 2 меры зерна', then: 'Это не ваш зверь. Но вы о нём знали.', need: (S, c, sc, a) => a.wealth >= 2.5, do: [['grain', 'hero', 'own', '=v'], ['trust', 'own', 'hero', 0.14], ['woods', 'yard']],
      say: '{hero} {you?отдаёт|отдаёте} {own.dat} две меры зерна. {own} берёт и больше про {=nickA} не говорит. Во всяком случае, {hero.dat}' },
    { id: 'd', label: 'Сказать, что зверь ничей', then: 'Это правда. Но спрашивали не об этом.', do: [['trust', 'own', 'hero', -0.12], ['woods', 'yard']], say: '«Зверь ничей», — {you?говорит|говорите} {hero}. {own} кивает: «И убыток ничей»' }
  ],
  def: 'd'
});

/* 4. Hunters from the next village on the hero's ground: the first time */
const woodsMenG = (S, c) => S._g.get(c.o);
const woodsMenHere = (S, c, sc) => { const o = woodsMenG(S, c), z = S._a.get(sc.cast.z); return !o || o.dead ? 'той деревни больше нет' : !z || z.group !== o.id ? 'этот охотник уже не там' : ''; };
function woodsMenCtx(S, a, g, o, z) {
  const M = woodsMate(S, g, a), L = S._a.get(g.leader), lo = S._a.get(o.leader), h = hostOf(S, g, o), sp = a.spouse && S._a.get(a.spouse), rel = sp && kin(sp, z) ? kinWord(sp, z) : kin(a, z) ? kinWord(a, z) : '';
  const spKin = sp && !rel && o.members.some(id => { const m = S._a.get(id); return m && kin(m, sp); }), n = 2 + Math.floor(dramaRoll(S, `woods:men:${o.id}`) * 2);
  return M && { o: o.id, on: o.name, g1: g.id, z: z.id, mate: M.id, lead: L && L !== a ? L.id : null, leadD: L ? nameCase(L, 'dative') : '', lo: lo && lo !== z ? lo.id : null, loI: lo ? nameCase(lo, 'instrumental') : '', many: n === 2 ? 'двое' : 'трое', foe: h > 0.2 ? 1 : 0,
    tie: rel ? `${z.name} — ${rel} ${kin(a, z) ? '' : `${sp.sex === 'f' ? 'вашей жены' : 'вашего мужа'} `}${kin(a, z) ? 'ваш' + (z.sex === 'f' ? 'а' : '') : nameCase(sp, 'genitive')}` : spKin ? `это родная деревня ${sp.sex === 'f' ? 'вашей жены' : 'вашего мужа'} ${nameCase(sp, 'genitive')}` : '',
    peace: h > 0.2 ? `между деревнями ${hostWord(h)}` : 'между деревнями мир', wit: woodsWit(S, g, a, [M.id]), their: o.members.filter(id => id !== z.id && S._a.get(id)?.age >= 16).slice(0, 6), lose: rel || spKin ? 1 : 0 };
}
sceneAdd({
  key: 'woods.guests', who: 'z', near: [], days: 12, far: ['z'],
  when: () => null,
  from(S, a, g) {
    const W = woodsPeek(S); if (W && (W.men || S.tick - (W.menT ?? -1e9) < WOODS_MENS)) return null;
    const o = woodsNear(S, g); if (!o) return null;
    const sp = a.spouse && S._a.get(a.spouse), F = o.members.map(id => S._a.get(id)).filter(m => m && m.age >= 17 && m.age < 55 && m.sex === 'm' && !unfree(m) && !awayOf(S, m)); if (!F.length) return null;
    const P = W && W.past, z = F.find(m => sp && kin(sp, m) && !(P && P.z === m.id)) || F.sort((x, y) => (P && P.z === x.id) - (P && P.z === y.id) || y.skill - x.skill || x.id - y.id)[0], c = woodsMenCtx(S, a, g, o, z);
    return c && { ...c, past: P && P.o === o.id ? (P.z === z.id ? 1 : 2) : 0, pastSay: P && P.o === o.id ? `${woodsAgo(S.tick - P.t)} ${P.z === z.id ? 'вы с {z.ins}' : 'вы с людьми из этой деревни'} ${P.did === 'share' || P.did === 'pay' ? 'уже договорились о лесе' : 'из-за этого уже ссорились'}` : '' };
  },
  roles: { z: (S, c) => c.z }, need: woodsMenHere,
  title: (S, c) => (c.past === 1 ? '{z} снова ставит силки на ваших угодьях' : 'На ваших угодьях охотники из «{=on}»'),
  why: (S, c) => [`${c.many === 'двое' ? 'их двое' : 'их трое'}, старший — {z}; ставят силки там, где ходите вы`, c.pastSay, c.tie, c.peace],
  opts: [
    { id: 'a', label: 'Поделить лес: их сторона — за ручьём', then: 'Зверя вам достанется меньше. Зато будет кому помочь, если что.',
      do: [['woods', 'men', 'share'], ['woods', 'luck', 0.85], ['bond', 'z', 'hero', 'friend', '{hero?поделил|поделила|поделили} со мной угодья', 0.5], ['hostile', '=g1', '=o', -0.05]],
      say: '{hero} и {z} {you?делят|делите} лес по ручью. Ручей соглашается последним: весной он течёт в другом месте' },
    { id: 'b', label: 'Прогнать', then: (S, c) => `Их ${c.many}, вы {hero?один|одна}. Зато лес ваш.`,
      roll: { or: ['уйдут', 'не уйдут'], p: (S, c, sc, a) => clamp(0.5 + 0.2 * a.skill + 0.2 * (a.rep || 0) - (c.many === 'трое' ? 0.08 : 0), 0.25, 0.85),
        win: [['woods', 'men', 'drive'], ['trustAll', '=wit', 'hero', 0.03], ['bond', 'z', 'hero', 'rival', '{hero?прогнал|прогнала|прогнали} меня с угодий', 0.5], ['hostile', '=g1', '=o', 0.06]],
        lose: [['woods', 'men', 'hut'], ['woods', 'luck', 0.8], ['tire', 'hero', 0.12], ['rep', 'hero', -0.02], ['bond', 'z', 'hero', 'rival', '{hero?пытался|пыталась|пытались} прогнать меня с угодий', 0.3]],
        winSay: '{hero} {you?стоит|стоите} на тропе и {you?молчит|молчите}. {z} сматывает силки и {z?обещает|обещает} это запомнить',
        loseSay: '{z} смеётся и спрашивает, много ли здесь ещё таких смелых. Уходить приходится {hero.dat}, и быстрым шагом' } },
    { id: 'c', label: 'Взять плату: каждый третий зверь ваш', then: 'Согласятся, если решат, что так спокойнее.',
      roll: { or: ['согласятся', 'не согласятся'], p: (S, c, sc, a) => clamp(0.45 + 0.25 * (a.rep || 0) + (c.tie ? 0.1 : 0) - (c.foe ? 0.2 : 0), 0.15, 0.8),
        win: [['woods', 'men', 'pay'], ['woods', 'toll', 1.5]], lose: [['woods', 'men', 'drive'], ['bond', 'z', 'hero', 'rival', '{hero?требовал|требовала|требовали} с меня плату за лес', 0.4]],
        winSay: '{z} отсчитывает третьего зайца и кладёт на пень. Видно, что считать до трёх {z?ему|ей} неприятно',
        loseSay: '«Лес платы не просит», — говорит {z}. Уходят они сами, но по дороге ломают {you?его|вашу} загородку' } },
    { id: 'd', label: 'Сделать вид, что не заметили', then: 'Ссоры не будет. Зверя в этом сезоне — тоже.', do: [['woods', 'men', 'hut'], ['woods', 'luck', 0.75]],
      say: '{hero} {you?обходит|обходите} чужие силки и {you?думает|думаете}, что с той стороны это {you?видели|вас видели}. С той стороны и правда видели' }
  ],
  def: 'd'
});

/* 5–7. The same hunters again: by what they were told the first time */
function woodsMenAgain(S, a, did) {
  const W = woodsPeek(S), m = W && W.men, g = a.group && S._g.get(a.group); if (!m || !did.includes(m.did) || S.tick - m.t < WOODS_MEN || !g || !g.home) return null;
  const o = S._g.get(m.o), z = S._a.get(m.z); if (!o || o.dead || o.id === g.id || !z || z.group !== o.id || unfree(z) || awayOf(S, z)) { W.men = null; return null; }
  const c = woodsMenCtx(S, a, g, o, z); return c && { ...c, sk: `woodsmen:${m.o}:${m.t}`, did: m.did, ago: woodsAgo(S.tick - m.t) };
}
const woodsMenScene = (key, did, def) => sceneAdd({ key, ambient: true, near: [], far: ['z', 'lo'], days: 10, p: 0.75, pKey: c => c.sk, when: (S, a) => woodsMenAgain(S, a, did), need: woodsMenHere, ...def });
woodsMenScene('woods.invite', ['share', 'pay'], {
  who: 'z', roles: { z: (S, c) => c.z },
  title: '{z} зовёт вас на большую охоту к себе',
  why: (S, c) => [c.did === 'pay' ? `${c.ago} вы пустили {z?его|её} в свой лес за плату, и {z?он|она} платил{z?|а}` : `${c.ago} вы поделили с {z.ins} лес по ручью`, 'у них загонная охота: десять человек, собаки и котёл на всех', c.peace],
  opts: [
    { id: 'a', label: 'Пойти', then: 'Три дня в чужом лесу. Мясо, люди и песни, которые не поют при детях.', do: [['tire', 'hero', 0.1], ['woods', 'toll', 2.5], ['trust', 'z', 'hero', 0.12], ['trustAll', '=their', 'hero', 0.08], ['hostile', '=g1', '=o', -0.12], ['woods', 'men', 0]],
      say: '{hero} {you?возвращается|возвращаетесь} на третий день с мясом, с синяком и с новой песней. Песню дома просят не петь' },
    { id: 'b', label: 'Попросить о другом: пусть {z} похвалит вас перед {=loI}', then: 'Мяса не будет. Но вождь соседей узнает ваше имя с хорошей стороны.', need: (S, c) => c.lo != null && S._a.has(c.lo),
      do: [['woods', 'men', 0], ['hostile', '=g1', '=o', -0.2], ['woods', 'word']], say: '{z} чешет затылок: на охоту позвать проще. Но слово сказано, и во главе «{=on}» теперь знают, как {hero.acc} зовут' },
    { id: 'c', label: 'Отказаться: дома дел хватает', then: '{z} поймёт. И больше не позовёт.', do: [['trust', 'z', 'hero', -0.08], ['woods', 'men', 0]], say: '{hero} {you?отказывается|отказываетесь}. {z} говорит «ну, как знаешь» и идёт обратно один' }
  ],
  def: 'c'
});
woodsMenScene('woods.snares', ['drive'], {
  who: 'z', roles: { z: (S, c) => c.z },
  title: 'Ваши силки порезаны. Все до одного',
  why: (S, c) => [`на последнем завязан чужой узел: так вяжут в «${c.on}»`, `${c.ago} вы повздорили в лесу с {z.ins}`, c.peace],
  opts: [
    { id: 'a', label: 'Пойти к {z.dat} и поговорить прямо', then: '{hero?Один|Одна}, в чужой деревне. Может кончиться миром. Может и не миром.',
      roll: { or: ['помиритесь', 'подерётесь'], p: (S, c, sc, a) => clamp(0.45 + 0.25 * (a.rep || 0) + (c.tie ? 0.2 : 0) - (c.foe ? 0.12 : 0), 0.2, 0.85), win: [['mend', 'z', 'hero', 'поговорили о лесе и поделили его'], ['woods', 'toll', 1], ['hostile', '=g1', '=o', -0.08], ['woods', 'men', 0]],
        lose: [['tire', 'hero', 0.2], ['bond', 'z', 'hero', 'rival', '{hero?приходил|приходила|приходили} ко мне драться из-за силков', 0.6], ['hostile', '=g1', '=o', 0.08], ['woods', 'men', 0]],
        winSay: '{z} отпирается ровно до второй кружки. Потом отдаёт зайца и показывает, как вяжется этот узел',
        loseSay: 'Разговор выходит коротким. {hero} {you?идёт|идёте} домой с разбитой губой, {z} остаётся с такой же' } },
    { id: 'b', label: 'Порезать {z?его|её} силки в ответ', then: 'Мера за меру. Добычу из них заберёте себе.', do: [['woods', 'toll', 1.2], ['bond', 'z', 'hero', 'rival', 'порезал{hero?|а|и} мои силки', 0.6], ['hostile', '=g1', '=o', 0.12], ['woods', 'men', 'drive']],
      say: '{hero} {you?режет|режете} чужие силки и {you?завязывает|завязываете} на последнем свой узел. Война узлов объявлена' },
    { id: 'c', label: 'Рассказать {=leadD}: пусть вожди договариваются', then: 'Больше это не ваша забота. Но скажут, что сами вы не справились.', need: (S, c) => c.lead != null && S._a.has(c.lead), do: [['rep', 'hero', -0.02], ['hostile', '=g1', '=o', 0.03], ['woods', 'men', 0]],
      say: '{hero} {you?рассказывает|рассказываете} про силки {=leadD}. Вожди говорят об узлах целый вечер, и больше силки никто не трогает' },
    { id: 'd', label: 'Сплести новые и уйти глубже в лес', then: 'Неделя работы. И никому ничего не доказывать.', do: [['tire', 'hero', 0.12], ['woods', 'men', 0]], say: '{hero} {you?плетёт|плетёте} новые силки. Старые узлы {you?бросает|бросаете} в огонь: горят как все' }
  ],
  def: 'd'
});
woodsMenScene('woods.hut', ['hut'], {
  who: 'z', roles: { z: (S, c) => c.z, mate: (S, c) => c.mate }, near: ['mate'],
  title: 'Чужие охотники поставили в вашем лесу избушку',
  why: (S, c) => [`${c.ago} здесь ставил силки {z}, и никто его не остановил`, 'дверь закрыта на ваш же капкан', c.tie || c.peace],
  opts: [
    { id: 'a', label: 'Прийти с {mate.ins} и велеть уходить', then: 'Вдвоём вас послушают скорее. Или вдвоём и получите.',
      roll: { or: ['уйдут', 'не уйдут'], p: (S, c, sc, a) => clamp(0.5 + 0.2 * a.skill + 0.15 * S._a.get(sc.cast.mate).skill, 0.35, 0.85), win: [['trustAll', '=wit', 'hero', 0.05], ['trust', 'mate', 'hero', 0.08], ['bond', 'z', 'hero', 'rival', '{hero?выгнал|выгнала|выгнали} меня из избушки', 0.4], ['hostile', '=g1', '=o', 0.08], ['woods', 'men', 0]],
        lose: [['tire', 'hero', 0.18], ['tire', 'mate', 0.18], ['trust', 'mate', 'hero', -0.08], ['hostile', '=g1', '=o', 0.08], ['woods', 'luck', 0.8]],
        winSay: '{z} собирается молча. Капкан {you?просит|просите} оставить: он свой',
        loseSay: 'Их оказалось больше, чем помещается в избушке. {hero} и {mate} {you?возвращаются|возвращаетесь} поздно, а в деревне все делают вид, что не смотрят' } },
    { id: 'b', label: 'Разобрать избушку, пока никого нет', then: 'Брёвна сухие, пригодятся. Хозяева не обрадуются.', do: [['woods', 'logs', 2], ['bond', 'z', 'hero', 'rival', 'разобрал{hero?|а|и} мою избушку на дрова', 0.6], ['hostile', '=g1', '=o', 0.15], ['woods', 'men', 'drive']],
      say: '{hero} {you?увозит|увозите} избушку домой по брёвнышку. На месте остаётся дверной косяк: в него {z} потом и войдёт' },
    { id: 'c', label: 'Пусть живут, но каждый третий зверь ваш', then: 'Лес не ваш, если вы это терпите даром.',
      roll: { or: ['согласятся', 'не согласятся'], p: (S, c, sc, a) => clamp(0.4 + 0.3 * (a.rep || 0) + (c.tie ? 0.15 : 0), 0.2, 0.8), win: [['woods', 'toll', 2], ['trust', 'z', 'hero', 0.05], ['woods', 'men', 'pay']], lose: [['rep', 'hero', -0.02], ['trust', 'z', 'hero', -0.08], ['woods', 'men', 0]],
        winSay: 'Каждый третий зверь ложится на пень у тропы. {z} кладёт туда самых маленьких, но честно', loseSay: '{z} обещает подумать. Думать {z?он|она} будет до весны, и всю весну тоже' } },
    { id: 'd', label: 'Охотиться в другом месте', then: 'Лес большой. Был.', do: [['woods', 'luck', 0.75], ['trustAll', '=wit', 'hero', -0.03], ['woods', 'men', 0]], say: '{hero} {you?уходит|уходите} охотиться за болото. В деревне спрашивают, чей теперь ближний лес, и сами же отвечают' }
  ],
  def: 'd'
});

/* 8. Somebody calls in the blizzard */
sceneAdd({
  key: 'woods.storm', who: 'lost', near: ['lost'], days: 1, now: 1, cool: 1080,
  when: () => null,
  from(S, a, g) {
    if (S.tick - (S.hero.since || 0) < 360 || (seasonOf(S.tick, S.climate) !== 0 && S.weather?.kind !== 'storm')) return null; // the first year is a quiet one (58-chronicler)
    const F = mirAdults(S, g, a).filter(m => m.id !== a.spouse && !kin(m, a) && !awayOf(S, m) && m.id !== g.leader && m.age < 65); if (F.length < 3) return null;
    const foe = F.filter(m => bondW(m, a) < 0 || (m.trust[a.id] || 0) < -0.2), L = foe.length && dramaRoll(S, 'woods:storm:foe') < 0.5 ? foe : F; // an enemy calls more often than chance would have it
    return { lost: dramaPick(S, 'woods:storm:who', L.map(m => m.id)), snow: seasonOf(S.tick, S.climate) === 0 ? 1 : 0, power: energyWord(a), g1: g.id, wit: woodsWit(S, g, a), hurt: a.energy < 0.35 ? 1 : 0 };
  },
  roles: { lost: (S, c) => c.lost },
  title: (S, c) => (c.snow ? 'Метель в лесу, и кто-то кричит' : 'Буря в лесу, и кто-то кричит'),
  why: (S, c) => ['голоса не узнать, слышно только, что недалеко', 'до деревни полдня пути, следов уже не видно', c.power],
  opts: [
    { id: 'a', label: 'Идти на голос', then: 'Можно найти человека. А можно ходить кругами до утра.',
      roll: { or: ['найдёте', 'заблудитесь'], p: (S, c) => (c.hurt ? 0.5 : 0.68), win: [['tire', 'hero', 0.12], ['woods', 'saved', 'lost'], ['trustAll', '=wit', 'hero', 0.05]], lose: [['tire', 'hero', 0.3], ['woods', 'lost', 0.1]],
        winSay: (S, c) => (c.mended ? 'Под сосной сидит {lost}. Узнают друг друга не сразу. До деревни {hero} и {lost} {you?доходят|доходите}, держась за одну верёвку, и о старой ссоре больше не говорят' : 'Под сосной сидит {lost} и уже почти не кричит. Домой {you?идут|идёте} долго, зато вдвоём'),
        loseSay: '{hero} {you?ходит|ходите} на голос до утра. Кричал{lost?|а}, оказывается, {lost}: {lost?он|она} давно дома, у печи, и рассказывает, как спас{lost?ся|лась}' } },
    { id: 'b', label: 'Развести большой огонь и кричать в ответ', then: 'Если дойдёт до огня — спасётся. Если нет, вы хотя бы целы.', do: [['tire', 'hero', 0.06]],
      roll: { or: ['дойдёт', 'не дойдёт'], p: 0.55, win: [['woods', 'lost', 0.25], ['rep', 'hero', 0.02]], lose: [['tire', 'lost', 0.35], ['woods', 'lost', -0.05]],
        winSay: 'Из снега к огню выходит {lost}, {lost?весь белый|вся белая}. Садится, протягивает руки и до рассвета не говорит ни слова',
        loseSay: 'Голос смолкает. Утром {lost.acc} находят у крайней избы, {lost?обмороженного|обмороженную}. Огонь {lost?он видел|она видела}, но с другой стороны оврага' } },
    { id: 'c', label: 'Идти домой, пока сами целы', then: 'Дойдёт ли тот, кто кричит, вы узнаете утром.',
      roll: { or: ['дойдёт', 'не дойдёт'], p: 0.7, win: [], lose: [['woods', 'heard'], ['die', 'lost', 'frost']],
        winSay: 'Утром у колодца {lost} рассказывает, как всю ночь {lost?шёл|шла} на собачий лай. Что крик кто-то слышал, {lost?он|она} не знает. {hero} {you?знает|знаете}',
        loseSay: 'Утром не досчитались {lost.gen}. Никто не спрашивает, слышал ли кто-нибудь крик' } }
  ],
  def: 'b'
});

/* 9. The village comes back to the faith he alone has kept (58-will, faith: stay) */
sceneAdd({
  key: 'faith.back', who: 'nb', near: ['nb'], days: 12,
  when(S, a) {
    const F = S.scenes && S.scenes.mem.faithAlone, g = a.group && S._g.get(a.group);
    if (!F || F.by !== a.id || !g || g.id !== F.g || !a.faith || a.faith !== F.f) return null; if (g.faith !== F.f) return null;
    const M = mirAdults(S, g, a).filter(m => m.id !== a.spouse); if (M.length < 3) return null;
    const nb = (S._a.has(g.leader) && g.leader !== a.id && M.find(m => m.id === g.leader)) || M.sort((x, y) => (y.status || 0) - (x.status || 0) || x.id - y.id)[0], f = faithOf(S, F.f);
    return { nb: nb.id, ago: woodsAgo(S.tick - F.t), f: f ? faithCase(f, 'acc') : 'старую веру', all: M.map(m => m.id), v: 3, n: M.length };
  },
  roles: { nb: (S, c) => c.nb },
  prep(S) { delete S.scenes.mem.faithAlone; },
  title: 'Деревня вернулась к вашей вере',
  why: (S, c) => [`${c.ago} все приняли новую веру, а вы один остались при своей`.replace('один остались', fem(S._a.get(S.hero.id), 'один остались', 'одна остались')), `теперь все снова приняли ${c.f}, и {nb} не знает, как смотреть вам в глаза`],
  opts: [
    { id: 'a', label: 'Напомнить всем, кто был прав', then: 'Правы были вы. Это запомнят, но вряд ли полюбят.', do: [['woods', 'fame', 1.5], ['trustAll', '=all', 'hero', -0.04]], say: '{hero} {you?говорит|говорите}: «А я {hero?предупреждал|предупреждала}». Все кивают и смотрят в сторону' },
    { id: 'b', label: 'Подвинуться на скамье и ничего не сказать', then: 'Все и так всё поняли.', do: [['trustAll', '=all', 'hero', 0.06], ['trust', 'nb', 'hero', 0.06]], say: '{hero} {you?подвигается|подвигаетесь} на скамье, и {nb} садится рядом. За весь вечер об этом никто не говорит, и все это замечают' },
    { id: 'c', label: 'Накрыть стол для всех: 3 меры зерна', then: 'Пусть вспоминают не ссору, а пироги.', need: (S, c, sc, a) => a.wealth >= 4, do: [['spend', 'hero', '=v'], ['trustAll', '=all', 'hero', 0.1]], say: '{hero} {you?накрывает|накрываете} стол, и приходят даже те, кто громче всех ругался. Пироги, как выяснилось, у всех вер одинаковые' }
  ],
  def: 'b'
});

/* --- in other words: a hunter meets a track more than once in his life (58-scene, sceneVoices) --- */
const woodsMateLine = ['{mate} сегодня в деревне и в лес пойдёт с вами охотно', '{mate} давно спрашивает, когда вы пойдёте на большого', '{mate} видит вас с рогатиной и молча берёт свою'];
sceneVoices('woods.track', [
  { title: (S, c) => (c.k === 0 ? 'У берлоги снег разбросан: медведь встал' : c.k === 3 ? 'На сосне свежие метки от рогов' : 'Дубовая роща перепахана за одну ночь'),
    why: (S, c) => [c.bid ? c.last : '', c.k === 0 ? 'медведь, который не спит зимой, ест всё, что найдёт' : c.k === 3 ? 'метки выше вашей головы: лось большой' : 'кабан рылся здесь и вернётся', c.power, woodsMateLine[1]],
    then: { a: 'Рогатина одна, мясо тоже одному.', d: 'Дома вас ждёт ужин. Зверя тоже ждёт ужин, и неизвестно чей.' },
    say: { 'a+': '{hero} {you?стоит|стоите} над добычей и {you?слышит|слышите}, как стучит в ушах. Потом до темноты {you?носит|носите} мясо', 'a-': (S, c) => `{=Nom} оказывается быстрее. {hero} {you?идёт|идёте} домой медленно, держась за бок.${woodsNamed(S, c)}`,
      'b+': '{mate} бьёт первым, {hero} — сразу следом. Мясо несут на одной жерди и дважды роняют', 'b-': (S, c) => `{mate} стоит на полшага ближе, чем нужно. {=Nom} это замечает.${woodsNamed(S, c)}`,
      d: '{hero} {you?ставит|ставите} на краю рощи вешку, чтобы знать место, и {you?идёт|идёте} домой. {=Nom} вешку роняет в ту же ночь' } },
  { title: (S, c) => (c.k === 0 ? 'Собака не идёт дальше: впереди медведь' : c.k === 3 ? 'В осиннике кто-то ломает ветки, и это не ветер' : 'В орешнике кто-то хрюкает и никого не боится'),
    why: (S, c) => [c.bid ? c.last : '', c.k === 0 ? 'голодный шатун и вас может принять за ужин' : c.k === 3 ? 'лось стоит к вам боком и жуёт' : 'кабан один и занят едой', c.power, woodsMateLine[2]],
    then: { a: 'Сейчас или никогда. Скорее всего, сейчас.', b: 'Двое шумят больше, зато и рогатин две.', c: 'Лопата тяжелее рогатины, зато не промахивается.' },
    say: { 'a+': '{hero} {you?попадает|попадаете} с первого раза и сам{hero?|а|и} этому {you?удивляется|удивляетесь}. Рассказывать {you?будет|будете}, что так и целил{hero?ся|ась|ись}', 'a-': (S, c) => `Ветка трещит не под тем, под кем надо. {=Nom} уходит, {hero} {you?остаётся|остаётесь} с дырой в боку и в кафтане.${woodsNamed(S, c)}`,
      'c+': 'Яма делает всё сама. {hero} только {you?приходит|приходите} и {you?говорит|говорите} ей спасибо', 'c-': 'Яма стоит пустая три дня. На четвёртый в неё падает {mate}, и об этом узнаёт вся деревня' } }
]);
sceneVoices('woods.again', [
  { title: '{=nick} стоит на тропе и не уходит', if: (S, c) => !c.vow,
    why: (S, c) => [c.last, c.hurt ? 'на боку у него старый рубец: это ваш' : `${c.mark}: ошибиться нельзя`, 'он смотрит так, будто тоже вас узнал', c.power],
    then: { d: 'Старым знакомым иногда уступают дорогу.' },
    say: { 'a+': '{hero} {you?идёт|идёте} навстречу, и на этот раз первым ошибается {=nick}. В деревне шкуру приходят трогать даже старики', d: '{hero} {you?отходит|отходите} с тропы. {=nick} проходит мимо, как сосед, с которым не здороваются, но и не ссорятся' } },
  { title: '{mate} знает, где ночует {=nick}', if: (S, c) => !!c.vow,
    why: (S, c) => [c.last, `в деревне помнят, что вы обещали: до срока ${c.vowLeft}`, c.hurt ? 'он до сих пор хромает от вашего удара' : `${c.mark}: ошибиться нельзя`, c.power],
    then: { a: 'Обещали вы, вам и идти.', e: 'Обещание не уйдёт. Зверь может.' },
    say: { 'a+': '{hero} {you?приводит|приводите} полдеревни смотреть. Обещание было при всех, и шкура тоже при всех', e: '{hero} {you?говорит|говорите}, что сегодня ветер не тот. {mate} нюхает воздух и не спорит' } }
]);
sceneVoices('woods.yard', [
  { title: (S, c) => (c.kind === 0 ? '{=nick} ночью сломал плетень у {own.gen}' : c.kind === 1 ? '{=nick} ночью гостил на полосе у {own.gen}' : '{=nick} ночью обглодал у {own.gen} все яблони'),
    why: (S, c) => [`это ${c.plain}: ${c.mark}${c.seenWas ? '' : ', так его и назвали'}`, c.last, 'у {own.gen} стоят люди, смотрят на следы, а потом на вас'],
    label: { d: 'Сказать, что в лесу хозяев нет' }, then: { a: 'Охотник вы, след свежий, люди ждут.', d: 'Люди согласятся. И запомнят.' },
    say: { 'a+': '{hero} {you?приносит|приносите} {=nickA} во двор к {own.dat}. Плетень чинят всей улицей, мясо едят тоже', 'b+': 'До реки {=nickA} провожает вся деревня, с факелами и бубном. Дети просят повторить', c: '{hero} {you?отсыпает|отсыпаете} {own.dat} две меры. {own} говорит, что не стоило, и завязывает мешок', d: '«В лесу хозяев нет», — {you?говорит|говорите} {hero}. {own} отвечает, что двор-то не лес' } }
]);
sceneVoices('woods.guests', [
  { title: (S, c) => (c.past === 1 ? '{z} опять в вашем лесу, и не один' : 'В вашем лесу горит чужой костёр'),
    why: (S, c) => [`у костра ${c.many}, старший — {z}; это люди из «${c.on}»`, 'на верёвке сушатся зайцы, которых не поймали вы', c.pastSay, c.tie, c.peace],
    then: { a: 'Половина леса — тоже лес.', b: (S, c) => `Их ${c.many}, вы {hero?один|одна}. Но костёр горит на вашей земле.`, d: 'Костёр погаснет сам. Охотники — нет.' },
    say: { a: '{hero} {you?садится|садитесь} к костру, и к утру лес поделён. Границу {you?проводят|проводите} угольком на бересте', d: '{hero} {you?обходит|обходите} костёр далеко кругом. Смех слышно и там' } }
]);
