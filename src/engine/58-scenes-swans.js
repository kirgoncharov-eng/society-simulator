/* ---------- Ш6 «Летописец»: сцены чёрных лебедей (58-chronicler: SWAN, chronSwanTry, swanEnd) ---------- */
// A black swan has already changed the world when its scene comes (the house is ash, the whale lies on the beach, the
// cattle of one yard are down, the hoard is in the roots); the scene asks the hero what he does with it, and its door
// ['swan', mode] ends the swan the way he chose. They follow at once (follow) and are not the village's own requests:
// the rhythm does not hold them. If the hero never sees the scene, the swan ends by itself (SWAN_WAIT).
const swanOf = (S, k) => { const w = S.chron && S.chron.swan; return w && w.k === k ? w : null; };
const swanStill = (S, c) => (S.chron && S.chron.swan && S.chron.swan.t === c.t0 ? '' : 'беда уже прошла');
const swanHere = (S, a, w) => w && a.group === w.g;
const swanAdults = (S, a) => { const g = S._g.get(a.group); return g ? g.members.filter(id => id !== a.id && S._a.has(id) && S._a.get(id).age >= 18).sort((x, y) => x - y) : []; };

/* 1. A house burned in winter: the family stands on the ash */
sceneAdd({
  key: 'swan.fire', who: 'ow', near: ['ow'], follow: true,
  when(S, a) {
    const w = swanOf(S, 'fire'); if (!swanHere(S, a, w) || !S._a.has(w.ow)) return null;
    const ow = S._a.get(w.ow), fam = ([...familiesOf(S, S._g.get(a.group))].find(([, ms]) => ms.includes(ow)) || [0, [ow]])[1].length;
    return { t0: w.t, ow: w.ow, lost: fmtM(w.lost || 0), hungry: w.hungry, have: fmtM(Math.max(0, a.wealth)), give: Math.round(Math.min(3, Math.max(0, a.wealth) * 0.3) * 10) / 10,
      feed: Math.round(Math.min(4, 1 + 0.4 * fam) * 10) / 10, ev: w.ev };
  },
  roles: { hero: 'hero', ow: (S, c) => c.ow },
  need: swanStill,
  title: '{ow} с детьми стоит на пепелище',
  why: (S, c) => [`дом сгорел дотла${+c.lost ? `, с ним ${c.lost} зерна` : ''}`, c.hungry ? 'зима голодная: в деревне каждый считает своё зерно' : 'до весны далеко, а ночи холодные', `у вас ${c.have} зерна`],
  opts: [
    { id: 'a', label: 'Взять семью {ow.gen} к себе до весны', then: 'Кормить лишние рты до весны придётся вам: около {=feed} зерна. Такое не забывают.',
      need: (S, c, sc, a) => a.wealth >= c.feed,
      do: [['spend', 'hero', '=feed'], ['bond', 'ow', 'hero', 'debt', '{hero} {hero?приютил|приютила|приютили} нас зимой после пожара', 0.8], ['trust', 'ow', 'hero', 0.2], ['rep', 'hero', 0.04],
        ['bio', 'hero', 'aid', 'Берёт под свой кров погорельцев'], ['swan', 'help']],
      say: '{hero} {hero?берёт|берёт|берёте} семью {ow.gen} под свой кров до весны' },
    { id: 'b', label: 'Дать {ow.dat} зерна: {=give}', then: 'На первое время им хватит. Дальше — сами.',
      need: (S, c, sc, a) => c.give >= 0.5,
      do: [['grain', 'hero', 'ow', '=give'], ['trust', 'ow', 'hero', 0.1], ['swan', 'help']],
      say: (S, c) => `{hero} {you?даёт|даёте} погорельцам ${fmtM(c.given || 0)} зерна` },
    { id: 'c', label: 'Созвать деревню на помочь', then: 'Если вас послушают — поднимут всем миром. Если нет — все запомнят, что звали вы.',
      roll: { p: (S, c, sc, a) => clamp(0.45 + (a.rep || 0) * 0.8 - (c.hungry ? 0.15 : 0), 0.15, 0.85),
        win: [['trust', 'ow', 'hero', 0.1], ['rep', 'hero', 0.03], ['swan', 'rebuild']], winSay: 'На помочь к {ow.dat} приходит полдеревни: кто с зерном, кто с топором',
        lose: [['rep', 'hero', -0.01], ['trust', 'ow', 'hero', 0.03], ['swan', 'alone']], loseSay: (S, c) => `{hero} {you?зовёт|зовёте} деревню на помочь, но ${c.hungry ? 'в голодную зиму каждый держится за своё' : 'никто не приходит: у каждого своя зима'}` } },
    { id: 'd', label: 'Это не ваша беда', then: '{ow} справится как-нибудь. Или не справится.',
      do: [['trust', 'ow', 'hero', -0.08], ['swan', 'none']], say: '{hero} не {hero?идёт|идёт|идёте} к пепелищу {ow.gen}' }
  ],
  def: 'd', days: 4, now: 1
});

/* 2. A whale on the shore: the hero is the first on the beach */
sceneAdd({
  key: 'swan.whale', faces: 1, who: 'nb', near: ['nb'], follow: true,
  when(S, a) {
    const w = swanOf(S, 'whale'); if (!swanHere(S, a, w) || !S._a.has(w.nb)) return null;
    const g = S._g.get(a.group), v = w.v;
    return { t0: w.t, nb: w.nb, gname: g.name, v, vm: fmtM(v), va: Math.round(v * 0.7 * 10) / 10, vs: Math.round(v * 0.6 * 10) / 10, vk: Math.round(v * 0.95 * 10) / 10, adults: swanAdults(S, a) };
  },
  roles: { hero: 'hero', nb: (S, c) => c.nb },
  need: swanStill,
  title: 'На отмели лежит кит',
  why: ['ночной шторм выбросил его у «{=gname}»; на берегу пока никого', 'если делить на всех, это как {=vm} зерна', 'кто первым пришёл — тот и решает'],
  opts: [
    { id: 'a', label: 'Бежать в деревню: делить на всех', then: 'Достанется каждому понемногу, и вам — как всем. Зато все узнают, кто позвал.',
      do: [['find', 'hero', '=va'], ['store', 'hero', '=vs'], ['rep', 'hero', 0.05], ['trustAll', '=adults', 'hero', 0.03], ['swan', 'shared']],
      say: '{hero} {hero?поднимает|поднимает|поднимаете} деревню: кита делят на всех' },
    { id: 'b', label: 'Сперва нарезать себе лучшего, потом позвать', then: 'Если никто не увидит — лучшие куски ваши. Если увидят…',
      roll: { or: ['не заметят', 'заметят'], p: 0.6,
        win: [['find', 'hero', '=v'], ['store', 'hero', '=vs'], ['swan', 'took']], winSay: '{hero} {hero?зовёт|зовёт|зовёте} деревню к киту, когда лучшее уже у {hero?него|неё|вас} в погребе',
        lose: [['find', 'hero', '=v'], ['store', 'hero', '=vk'], ['rep', 'hero', -0.06], ['trustAll', '=adults', 'hero', -0.04], ['bond', 'nb', 'hero', 'rival', '{hero?резал|резала|резали} кита себе до дележа', 0.4], ['swan', 'caught']],
        loseSay: '{nb} {nb?застаёт|застаёт} {hero.acc} с ножом у кита раньше всех: кита делят, а {hero.dat} это припомнят' } },
    { id: 'c', label: 'Не спешить: найдёт кто-нибудь ещё', then: 'Кит никуда не денется. Только найдёт его уже не тот, кто пришёл первым.',
      do: [['swan', 'other']], say: 'Кита на отмели находит {nb}' }
  ],
  def: 'c', days: 3, now: 1
});

/* 3. A murrain: one yard's cattle fall first */
sceneAdd({
  key: 'swan.murrain', who: 'ow', near: ['ow'], follow: true,
  when(S, a) {
    const w = swanOf(S, 'murrain'); if (!swanHere(S, a, w) || !S._a.has(w.ow) || !herdOf(S._a.get(w.ow))) return null;
    return { t0: w.t, ow: w.ow, herds: w.herds, mine: Math.round(herdOf(a)), chief: S._g.get(a.group).leader === a.id ? 1 : 0, adults: swanAdults(S, a), ev: w.ev };
  },
  roles: { hero: 'hero', ow: (S, c) => c.ow },
  need: swanStill,
  title: 'У {ow.gen} падает скот',
  why: (S, c) => ['коровы не встают, у одной пена изо рта', `в деревне ${c.herds} ${pl(c.herds, 'голова', 'головы', 'голов')} скота${c.mine ? `, ваших — ${c.mine}` : ''}`, 'мор по стаду идёт быстро, если его не остановить'],
  opts: [
    { id: 'a', label: (S, c) => c.chief ? 'Велеть забить и сжечь больных' : 'Идти к старосте: забить и сжечь больных', then: '{ow} лишится стада, зато мор дальше не пойдёт. Спасибо {ow?он|она} вам не скажет.',
      do: [['trust', 'ow', 'hero', -0.12], ['bond', 'ow', 'hero', 'rival', 'из-за {hero.gen} забили мой скот', 0.4], ['trustAll', '=adults', 'hero', 0.03], ['rep', 'hero', 0.04], ['swan', 'cull']],
      say: (S, c) => c.chief ? '{hero} {hero?велит|велит|велите} не ждать: больной скот {ow.gen} забивают и жгут' : '{hero} {hero?идёт|идёт|идёте} к старосте: больной скот {ow.gen} забивают и жгут' },
    { id: 'b', label: 'Лечить скот вместе с {ow.ins}', then: 'Травы, дым и бессонные ночи. Может, выходите. Может, нет.',
      roll: { p: 0.35,
        win: [['trust', 'ow', 'hero', 0.15], ['bond', 'ow', 'hero', 'friend', '{hero?выхаживал|выхаживала} со мной стадо', 0.5], ['swan', 'cured']], winSay: '{hero} и {ow} неделю не {you?спят|спите} у стада — и скот встаёт',
        lose: [['trust', 'ow', 'hero', 0.05], ['swan', 'spread']], loseSay: '{hero} и {ow} {you?лечат|лечите} стадо, но мор уходит от них к соседям' } },
    { id: 'c', label: 'Отогнать своё стадо подальше и молчать', then: 'Своё, может, и убережёте. Чужое — как повезёт.',
      do: [['swan', 'hide']], say: '{hero} {hero?отгоняет|отгоняет|отгоняете} своё стадо на дальний луг и {you?молчит|молчите}' }
  ],
  def: 'c', days: 3, now: 1
});

/* 4. A hoard in the roots of a fallen tree */
sceneAdd({
  key: 'swan.hoard', who: 'poor', near: ['poor'], follow: true,
  when(S, a) {
    const w = swanOf(S, 'hoard'); if (!swanHere(S, a, w) || !S._a.has(w.poor)) return null;
    return { t0: w.t, poor: w.poor, v: w.v, vm: fmtM(w.v), adults: swanAdults(S, a) };
  },
  roles: { hero: 'hero', poor: (S, c) => c.poor },
  need: swanStill,
  title: 'В корнях упавшего дерева — клад',
  why: ['буря повалила старое дерево; под корнями — медный котёл с серебром и бусами', 'если обменять, это около {=vm} зерна', 'видел ли кто — неизвестно'],
  opts: [
    { id: 'a', label: 'Отнести в общий амбар', then: 'Ваша доля — как у всех. Зато никто не скажет, что вы взяли чужое.',
      do: [['find', 'hero', '=v'], ['store', 'hero', '=v'], ['rep', 'hero', 0.05], ['trustAll', '=adults', 'hero', 0.02], ['swan', 'village']],
      say: '{hero} {hero?приносит|приносит|приносите} найденный клад в общий амбар' },
    { id: 'b', label: 'Оставить себе', then: 'Клад ничей — пока никто не знает, что он был.',
      roll: { or: ['не заметят', 'заметят'], p: 0.7,
        win: [['find', 'hero', '=v'], ['swan', 'kept']], winSay: '{hero} {hero?уносит|уносит|уносите} клад домой ночью',
        lose: [['find', 'hero', '=v'], ['store', 'hero', '=v'], ['rep', 'hero', -0.06], ['trustAll', '=adults', 'hero', -0.03], ['swan', 'caught']],
        loseSay: 'Кто-то видел, как {hero} {hero?копал|копала|копали} под деревом: клад уходит в общий амбар, а слава — к {hero.dat}' } },
    { id: 'c', label: 'Отдать {poor.dat}: беднее в деревне нет', then: '{poor} не забудет. Остальные, может, и не узнают.',
      do: [['find', 'poor', '=v'], ['bond', 'poor', 'hero', 'debt', '{hero?отдал|отдала} мне найденный клад', 0.7], ['rep', 'hero', 0.03], ['swan', 'poor']],
      say: '{hero} {hero?отдаёт|отдаёт|отдаёте} найденный клад {poor.dat}' },
    { id: 'd', label: 'Закопать обратно', then: 'Чужое лежало в земле — пусть и лежит.',
      do: [['swan', 'bury']], say: '{hero} {hero?закапывает|закапывает|закапываете} клад обратно под корни' }
  ],
  def: 'd', days: 4, now: 1
});
