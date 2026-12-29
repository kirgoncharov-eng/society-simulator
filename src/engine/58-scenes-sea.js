/* ---------- «За морем»: what is asked at sea and on the other shore (58-sea) ---------- */
// Every scene here is opened by hand (seaRoad, guestGo, guestHome, seaLand) except the fire that begins it all and the
// talk with the one who waited at home. make(S, c, a) draws the context from the world; the people are of the world the
// hero stands in: his own at sea, the other island's on its shore.
const seaNever = () => null, seaCap = s => (s ? s[0].toUpperCase() + s.slice(1) : s), seaCrewOf = S => (S.sea.trip ? S.sea.trip.crew : []).filter(id => S._a.has(id));
const seaAdd = def => sceneAdd({ when: seaNever, near: [], days: 4, now: 1, road: true, ...def });
const seaYears = t => { const n = Math.max(1, Math.round(t / 360)); return `${n} ${pl(n, 'год', 'года', 'лет')}`; };
const seaDays = n => `${n} ${pl(n, 'день', 'дня', 'дней')}`;

/* --- the fire --- */
function seaFire(S, a) {
  const Z = S.sea, I = Z.isles[0], g = a.group && S._g.get(a.group), W = seaKinWords(S, I), x = I.kin && !W.own && S._a.get(I.kin.x), ok = m => m && m !== a && m.age >= 16 && !awayOf(S, m) && !unfree(m);
  const w = x && ok(x) && x.group === a.group ? x : (g ? g.members : []).map(id => S._a.get(id)).filter(ok).sort((p, q) => ((q.xp || {}).fish || 0) - ((p.xp || {}).fish || 0) || q.age - p.age || p.id - q.id)[0]; if (!w) return null;
  return { x: w.id, ...W, kin: W.yn ? 1 : 0, him: x && w === x ? 1 : 0, was: W.ysex === 'f' ? 'была' : 'был', late: I.t0 > 0 ? 1 : 0, ago: seaYears(S.tick - I.t0), winter: seasonOf(S.tick, S.climate) === 0 ? 1 : 0 };
}
seaAdd({
  key: 'sea.fire', who: 'x', days: 5, now: S => heroHalts(S) < 3 && S.tick - (S.hero.since || 0) > 240, // the first months are full as they are: the fire burns over the shore of the map and waits till he looks; later, in a calm year, it wakes him
  when(S, a) { const Z = S.sea; return Z && Z.st === 'calm' && Z.isles[0].key && Z.isles[0].looked && S.tick - (S.hero.since || 0) >= SEA_CALM && S.tick - Z.t >= seaWait(S, a) && !(S.hero.asks || []).some(q => q.k === 'season') && (S.tick - (S.hero.stopT ?? -1e9) >= 20 || S.tick - S.hero.since > 240) && !(S.weather && /storm|rain|snow|fog/.test(S.weather.kind)) && a.group && (S._g.get(a.group) || {}).home ? seaFire(S, a) : null; },
  roles: { x: (S, c) => c.x },
  title: (S, c) => (c.own ? 'За морем горит огонь' : '{x} будит вас среди ночи: за морем горит огонь'),
  why: (S, c) => ['огонь стоит на месте и не гаснет. Это не корабль, это берег', c.late ? `${c.ago} назад с вашей родины вышли ещё лодки. Сюда они не дошли` : 'когда ваши плыли сюда, шторм увёл в темноту половину лодок', c.kin ? (c.own ? `в одной из них ${c.was} ${c.your}, {=yn}` : c.him ? `«Там ${c.was} ${c.my}, {=yn}, — говорит {x}. — Я уже всех похоронил{x?|а}»` : `в одной из них ${c.was} {=yn}, ${c.your}`) : 'их оплакали и больше о них не говорили'],
  opts: [
    { id: 'a', label: 'Сложить на берегу свой костёр', then: 'Если там люди, они ответят.', do: [['tire', 'hero', 0.05], ['sea', 'plan', 1], ['trust', 'x', 'hero', 0.08]], say: 'К полуночи ваш костёр выше крыши. Огонь за морем гаснет. Потом загорается снова. Там ответили' },
    { id: 'b', label: 'Строить лодку', then: 'Огонь — это люди. До людей можно доплыть.', do: [['sea', 'plan'], ['trust', 'x', 'hero', 0.06]], say: 'Утром {hero} {you?идёт|идёте} на берег с топором. Сначала спрашивают зачем. Потом приносят свои' },
    { id: 'c', label: 'Не наше дело. Спать', then: 'Огонь никуда не денется. {x} тоже.', do: [['sea', 'later'], ['trust', 'x', 'hero', -0.06]], say: '{hero} {you?уходит|уходите} домой. {x} остаётся на берегу до рассвета' }
  ],
  def: 'c'
});

/* --- the road: one story there, one back --- */
const seaMate = (S, k) => { const ms = seaCrewOf(S).map(id => S._a.get(id)); return (dramaPick(S, `sea:mate:${k}:${S.sea.n}:${S.sea.st}`, ms) || ms[0]); };
const seaRoadMake = k => (S, c) => { const m = seaMate(S, k); if (!m) return null; const T = S.sea.trip, rest = seaCrewOf(S).filter(id => id !== m.id); return { ...c, m: m.id, crew: seaCrewOf(S), rest, fish: seaCrewOf(S).some(id => ((S._a.get(id).xp || {}).fish || 0) > 0.5) ? 1 : 0, load: Math.round(T.grain + Object.values(T.goods).reduce((s, n) => s + n, 0)), n: rest.length }; };
const seaRoadAdd = def => seaAdd({ who: 'm', days: 3, fits: () => true, w: () => 2, make: seaRoadMake(def.key), roles: { m: (S, c) => c.m }, ...def });
seaRoadAdd({
  key: 'voy.storm', w: S => (seasonOf(S.tick, S.climate) === 2 ? 1 : 4),
  title: 'Волна встаёт выше мачты',
  why: (S, c) => ['ветер зашёл с севера и за час стал стеной', 'лодка берёт воду быстрее, чем {m} вычерпывает', c.load ? `в трюме ${c.load} ${pl(c.load, 'мера', 'меры', 'мер')} груза, и ${pl(c.load, 'она тянет', 'они тянут', 'они тянут')} вниз` : ''],
  opts: [
    { id: 'a', label: 'Груз за борт', then: 'Жалко. Но лодка всплывёт.', need: (S, c) => c.load >= 2, do: [['sea', 'throw', 0.7], ['trustAll', '=crew', 'hero', 0.05]], say: 'Мешки уходят в воду один за другим. Лодка поднимается, будто вздохнула' },
    { id: 'b', label: 'Держать носом к волне', then: 'До рассвета. Если хватит рук.', do: [['tire', 'hero', 0.1]], roll: { or: ['выстоите', 'зачерпнёте бортом'], p: (S, c) => clamp(0.45 + 0.2 * c.fish + 0.07 * c.n, 0.3, 0.85), win: [['trustAll', '=crew', 'hero', 0.12]], winSay: 'К рассвету волна устаёт раньше вас. {m} смеётся и никак не может перестать',
      lose: [['tire', 'hero', 0.1], ['sea', 'throw', 0.4], ['sea', 'slow', 1]], loseSay: 'Лодку кладёт на борт. Вы выправляете её всем весом, но часть груза уже у моря' } },
    { id: 'c', label: 'Рубить мачту', then: 'Без паруса — на вёслах. Зато на плаву.', do: [['sea', 'slow', 2], ['tire', 'hero', 0.08]], say: 'Мачта уходит за борт вместе с парусом. Лодка сразу слушается. Дальше грести' }
  ],
  def: 'b'
});
seaRoadAdd({
  key: 'voy.fog',
  title: 'Туман такой, что {m} не видит своих рук',
  why: ['солнца нет второй час', '{m} слышит прибой слева. Все остальные слышат справа'],
  opts: [
    { id: 'a', label: 'Верить {m.dat}', then: 'Один слышит или все — неизвестно.', roll: { or: ['{m} не ошибётся', 'уйдёте в сторону'], p: (S, c) => ((S._a.get(c.m).xp || {}).fish > 0.5 ? 0.82 : 0.5), win: [['trust', 'm', 'hero', 0.14], ['trust', 'hero', 'm', 0.1]], winSay: 'Через час туман рвётся, и берег стоит ровно там, где обещал{m?|а} {m}. Больше {m.acc} не перебивают',
      lose: [['sea', 'slow', 1], ['trust', 'm', 'hero', 0.03]], loseSay: 'Прибой оказался косяком рыбы. {m} молчит до вечера. Вы тоже' } },
    { id: 'b', label: 'Убрать парус и ждать', then: 'День пропадёт. Лодка — нет.', do: [['sea', 'slow', 1]], say: 'Вы сидите в белом молоке и говорите шёпотом, хотя слушать некому' },
    { id: 'c', label: 'Кричать и слушать, откуда вернётся', then: 'От скал голос приходит обратно. От моря — нет.', do: [['tire', 'hero', 0.04]], roll: { or: ['найдёте берег по голосу', 'охрипнете зря'], p: () => 0.6, win: [['trustAll', '=crew', 'hero', 0.06]], winSay: '{hero} {you?кричит|кричите} своё имя, и его возвращает берег', lose: [['sea', 'slow', 1]], loseSay: 'Голос уходит и не возвращается. К вечеру вы говорите знаками' } }
  ],
  def: 'b'
});
seaRoadAdd({
  key: 'voy.calm',
  title: 'Ветер кончился',
  why: ['парус висит, как бельё', 'воды в бочке на двое суток', '{m} предлагает грести по очереди и смотрит на вас'],
  opts: [
    { id: 'a', label: 'Сесть за весло первым', then: 'Ладони заживут.', do: [['tire', 'hero', 0.14], ['trustAll', '=crew', 'hero', 0.09]], say: '{hero} {you?гребёт|гребёте} до темноты. Потом никто не спорит, чья очередь' },
    { id: 'b', label: 'Ждать ветра', then: 'Он всегда приходит. Вопрос когда.', do: [['sea', 'slow', 1]], say: 'Весь день лодка стоит на собственном отражении' },
    { id: 'c', label: 'Свистеть ветру', then: 'Старики не велят. Но их здесь нет.', roll: { or: ['ветер придёт', '{m} обидится'], p: () => 0.45, win: [['trust', 'm', 'hero', 0.06]], winSay: 'Ветер приходит сразу, с таким видом, будто его звали. {m} плюёт через плечо и молчит', lose: [['sea', 'slow', 1], ['trust', 'm', 'hero', -0.06]], loseSay: 'Ветра нет. {m} отсаживается на другой конец лодки. Это три шага' } }
  ],
  def: 'b'
});
seaRoadAdd({
  key: 'voy.over', w: () => 1, fits: S => seaCrewOf(S).length >= 2,
  title: 'Волна смывает {m.acc} за борт',
  why: ['это быстро: был человек — и пустая скамья', 'голова ещё видна. Лодку сносит'],
  opts: [
    { id: 'a', label: 'Прыгать следом', then: 'Вода ледяная. Думать будете потом.', do: [['tire', 'hero', 0.16]], roll: { or: ['{m} будет жить', 'море {m.acc} не отдаст'], p: () => 0.82, win: [['trust', 'm', 'hero', 0.35], ['bond', 'm', 'hero', 'debt', '{hero?прыгнул|прыгнула} за мной в море', 0.9], ['trustAll', '=rest', 'hero', 0.12], ['rep', 'hero', 0.06]], winSay: 'Вас втаскивают вдвоём, одним узлом. {m} дышит. Рука у {m.gen} не разжимается до вечера',
      lose: [['sea', 'drown', 'm'], ['trustAll', '=rest', 'hero', 0.05]], loseSay: '{hero} {you?успевает|успеваете} схватить рукав. Рукав остаётся в руке' } },
    { id: 'b', label: 'Бросить верёвку и разворачивать лодку', then: 'Верёвка короткая. Лодка тяжёлая.', roll: { or: ['{m} поймает конец', 'не успеете'], p: (S, c) => 0.6 + 0.16 * c.fish, win: [['trust', 'm', 'hero', 0.2], ['bond', 'm', 'hero', 'debt', '{hero?вытащил|вытащила} меня из моря', 0.6]], winSay: 'С третьего раза {m} ловит верёвку. На четвёртый её бы не хватило', lose: [['sea', 'drown', 'm']], loseSay: 'Лодка разворачивается быстро. Недостаточно быстро' } },
    { id: 'c', label: 'Держать руль, иначе лягут все', then: 'Верно. И никто этого не забудет.', do: [['trustAll', '=rest', 'hero', -0.12]], roll: { or: ['{m} доплывёт', '{m} не доплывёт'], p: () => 0.35, win: [['trust', 'm', 'hero', -0.3]], winSay: '{m} догоняет лодку вплавь. В глаза вам не смотрит', lose: [['sea', 'drown', 'm']], loseSay: 'Вы держите руль. {m} больше не кричит' } }
  ],
  def: 'b'
});
seaRoadAdd({
  key: 'voy.stars',
  title: (S, c) => (c.back ? '{m} сидит на корме и смотрит назад' : 'Ночью так тихо, что слышно, как думает {m}'),
  why: (S, c) => (c.back ? ['за кормой ещё виден чужой берег', '«Мы ведь туда вернёмся?» — спрашивает {m}'] : ['до берега ещё день', '«А чего вы на самом деле хотите?» — спрашивает {m}']),
  opts: [
    { id: 'a', label: (S, c) => (c.back ? '«Вернёмся»' : '«Узнать, кто там жжёт огонь»'), then: 'Хотя бы это правда.', do: [['trust', 'm', 'hero', 0.08], ['trustAll', '=rest', 'hero', 0.05]], say: (S, c) => (c.back ? '{m} кивает и поворачивается лицом к дому' : '{m} кивает. На вёслах перестают притворяться, что спят') },
    { id: 'b', label: (S, c) => (c.back ? '«Нам бы сначала до дома»' : '«Чтобы об этом рассказывали»'), then: 'Смешно только первую минуту.', do: [['trust', 'm', 'hero', 0.05], ['rest', 'hero', 0.04]], say: (S, c) => (c.back ? '{m} смеётся. Над домом стоит ваша звезда' : 'Смеются все. Потом {m} говорит: «Ну, значит, надо доплыть»') },
    { id: 'c', label: 'Спросить, чего хочет {m}', then: 'Впереди вся ночь.', do: [['trust', 'm', 'hero', 0.16], ['trust', 'hero', 'm', 0.12], ['bond', 'm', 'hero', 'friend', 'проговорили ночь в открытом море', 0.45]], say: 'К утру {hero} {you?знает|знаете} о {m.pre} больше, чем за все годы у одного колодца' }
  ],
  def: 'a'
});

/* --- the other shore --- */
const isleG = S => S._g.get(S.sea.g), isleBase0 = S => { const g = isleG(S), K = S.sea.kin || {}; return { g: g.id, l: g.leader, name: g.name, n: g.members.length, hungry: isleHungry(S, g), rel: S.sea.rel, grain: S.sea.grain, vil: g.members.filter(id => id !== g.leader).slice(0, 30), yn: K.yn || '', ygen: K.ygen, yacc: K.yacc, ydat: K.ydat, yins: K.yins, live: K.yn && S._a.has(K.y) ? 1 : 0, zhiv: K.ysex === 'f' ? 'жива' : 'жив', kin: K.yn ? 1 : 0, ago: seaYears(S.tick) }; };
const isleAdd = def => seaAdd({ place: (S, c) => c.g, days: 6, make: (S, c) => ({ ...isleBase0(S), ...c }), ...def });
isleAdd({
  key: 'isle.shore', who: 'l', faces: 1,
  roles: { l: (S, c) => c.l },
  make(S) { const c = isleBase0(S), K = S.sea.kin; return { ...c, lit: S.sea.lit, visits: S.sea.visits, own: K ? K.own : 0, face: K && K.y === c.l && !S.sea.visits ? 1 : 0 }; }, // face: he leads them himself, and is not known yet
  title: (S, c) => (c.visits ? (c.rel < -0.1 ? '{l} узнаёт вашу лодку и не улыбается' : '{l} узнаёт вашу лодку раньше, чем вас') : c.face ? `На чужом берегу люди с топорами, и у ${c.own ? 'первого ваше лицо' : 'первого знакомое лицо'}` : c.lit ? 'На чужом берегу горит костёр. Вас ждали' : 'На чужом берегу стоят люди с топорами'),
  why: (S, c) => [c.visits ? 'на берег сбегается вся деревня' : c.lit ? `${c.face ? 'тот, кто впереди, держит' : '{l} стоит впереди и держит'} в одной руке хлеб, в другой топор` : 'их больше, чем вас, и они дома', c.visits ? '' : 'вы здороваетесь, и они переглядываются: слова-то свои', c.hungry ? 'дети смотрят не на вас, а на мешки' : ''],
  opts: [
    { id: 'a', label: (S, c) => (c.face ? 'Крикнуть: «{=yn}!»' : `Спросить, ${c.zhiv} ли {=yn}`), then: (S, c) => (c.face ? 'Если ошиблись — неловко. Если нет…' : 'Имя — это тоже пропуск.'), need: (S, c) => c.kin && !c.visits, do: (S, c) => [['sea', 'rel', c.live ? 0.3 : 0.18], ['trust', 'l', 'hero', c.face ? 0.3 : 0.1]], say: (S, c) => (c.face ? 'Топор падает в песок. {l} идёт к вам прямо по воде, в сапогах, и ничего не говорит' : c.live ? 'Имя идёт по толпе, как ветер по ячменю. Топоры опускаются. Кто-то уже бежит к домам' : 'Становится тихо. Топоры опускаются, но никто никуда не бежит') },
    { id: 'b', label: 'Выложить на песок хлеб: 3 меры', then: 'Это понимают на всех берегах.', need: (S, c) => c.grain >= 3, do: (S, c) => [['sea', 'pay', 3], ['sea', 'rel', c.hungry ? 0.4 : 0.25], ['trust', 'l', 'hero', 0.12]], say: '{l} отламывает {l?первым|первой}, жуёт и кивает. Остальные подходят ближе' },
    { id: 'c', label: 'Выйти к ним с пустыми руками', then: 'Пусть видят, что руки пустые.', roll: { or: ['{l} подаст руку', 'встретят грубо'], p: (S, c, sc, a) => clamp(0.5 + 0.5 * c.rel + 0.2 * c.lit + 0.2 * (a.coop - 0.5), 0.15, 0.92), win: [['sea', 'rel', 0.2], ['trust', 'l', 'hero', 0.12]], winSay: 'Вы стоите по колено в воде. {l} долго смотрит на ваши руки, потом подаёт свою', lose: [['sea', 'rel', -0.05], ['tire', 'hero', 0.06]], loseSay: 'Вас сталкивают обратно в воду, а потом сами же вытаскивают. Это, оказывается, шутка' } },
    { id: 'd', label: 'Сойти на берег с топорами', then: 'Пусть сначала подумают.', need: (S, c) => !c.visits, do: [['sea', 'rel', -0.25], ['trust', 'l', 'hero', -0.12]], say: 'Они расступаются. Дорогу показывают, спиной не поворачиваются' },
    { id: 'e', label: 'Обнять {l.acc}', then: 'Вы же почти родня.', need: (S, c) => c.visits && c.rel >= 0, do: [['sea', 'rel', 0.08], ['trust', 'l', 'hero', 0.06]], say: '{l} хлопает вас по спине так, что выходит вся морская вода' }
  ],
  def: 'c'
});
isleAdd({
  key: 'isle.kin', who: 'y',
  roles: { y: S => S.sea.kin.y, x: S => (S.sea.kin.xg && S.sea.kin.xg !== S.hero.id ? S.sea.kin.xg : S.sea.kin.y) },
  make(S, c) { const K = S.sea.kin, y = S._a.get(K.y), g = isleG(S), kids = (S.kids || []).some(k => k.mo === y.id || k.fa === y.id); return { ...isleBase0(S), ...c, own: K.own, two: K.xg && K.xg !== S.hero.id ? 1 : 0, xn: K.xn, xz: K.xs === 'f' ? 'жива' : 'жив', xl: K.xl, head: g.leader === y.id ? 1 : 0, kids: kids ? 1 : 0, poor: y.wealth < 2 ? 1 : 0 }; },
  title: (S, c) => (c.own ? '{y} смотрит на вас и не может сказать ни слова' : c.two ? '{y} и {x} стоят друг против друга и молчат' : `«{=xn} ${c.xz}?» — спрашивает {y} вместо «здравствуйте»`),
  why: (S, c) => [`шторм развёл лодки ${c.ago} назад`, 'это {y?он жёг|она жгла} огонь на мысу. Каждую осень', c.head ? '{y} здесь теперь {y?старший|старшая}. Все вышли из дома, чтобы вас оставить' : c.poor ? 'на столе только то, что поставили для вас' : ''],
  opts: [
    { id: 'a', label: 'Рассказать всё с самого начала', then: 'До утра хватит.', do: (S, c) => [['sea', 'met'], ['sea', 'rel', 0.12], ['trust', 'y', 'hero', 0.3], ['bond', 'y', 'hero', 'friend', '{hero?приплыл|приплыла} из-за моря и всё {hero?рассказал|рассказала}', 0.7]].concat(c.two ? [['trust', 'x', 'hero', 0.15]] : []), say: 'Вы выходите от {y.gen}, когда петухи уже охрипли. Вас трижды накормили и один раз ударили по плечу, чтобы проверить, что вы настоящие' },
    { id: 'b', label: 'Позвать {y.acc} домой, за море', then: 'Дом — это где свои. Или где корова.', do: [['sea', 'met']], roll: { or: ['{y} сядет в лодку', '{y} останется'], p: (S, c) => clamp(0.55 - 0.45 * c.head - 0.4 * c.kids + 0.2 * c.poor, 0.06, 0.85), win: [['sea', 'folk', 'y'], ['trust', 'y', 'hero', 0.25]], winSay: '{y} обводит глазами дом. «Лодка-то крепкая?» — и начинает складывать вещи', lose: [['trust', 'y', 'hero', 0.12], ['sea', 'rel', 0.05]], loseSay: '«Там ваш берег, — говорит {y}. — А здесь мой». И наливает вам ещё' } },
    { id: 'c', label: 'Спросить, почему за вами никто не приплыл', then: 'Спросить можно один раз.', do: [['sea', 'met']], roll: { or: ['вам расскажут правду', 'спросят о том же'], p: (S, c) => 0.5 + 0.3 * c.rel, win: [['trust', 'y', 'hero', 0.2], ['sea', 'rel', 0.12]], winSay: 'Оказывается, они три года видели ваш дым и спорили, свои это или чужие. {y} проспорил{y?|а} корову', lose: [['trust', 'y', 'hero', -0.05]], loseSay: 'Вопрос висит над столом. «А вы почему?» — спрашивает {y}' } }
  ],
  def: 'a'
});
isleAdd({
  key: 'isle.grave', who: 'l',
  roles: { l: (S, c) => c.l, k: (S, c) => c.k || c.l },
  make(S, c) { const K = S.sea.kin, kid = S.agents.find(m => (m.mother === K.y || m.father === K.y) && m.group === S.sea.g && m.age >= 12); return { ...isleBase0(S), ...c, k: kid ? kid.id : 0, kid: kid ? 1 : 0 }; },
  title: 'Могила на мысу: {=yn}. Лицом к вашему острову',
  why: (S, c) => ['{l} привёл{l?|а} вас сюда и отош{l?ёл|ла} в сторону', 'на камне вырезана лодка', c.kid && c.k !== c.l ? '{k} живёт у ручья. Это {k?сын|дочь} {=ygen}' : ''],
  opts: [
    { id: 'a', label: 'Посидеть здесь до темноты', then: 'Огонь на мысу сегодня зажжёте вы.', do: [['sea', 'met'], ['rest', 'hero', 0.06], ['sea', 'rel', 0.14], ['trust', 'l', 'hero', 0.08]], say: 'В сумерках приходят люди и молча садятся рядом. Огонь на мысу сегодня {you?зажигает|зажигаете} {hero}' },
    { id: 'b', label: 'Взять домой горсть земли', then: 'Там есть кому её отдать.', do: [['sea', 'met'], ['sea', 'word', 'earth'], ['sea', 'rel', 0.06]], say: 'Земля лёгкая и сухая. Вы завязываете её в платок' },
    { id: 'c', label: 'Пойти к {k.dat}', then: 'Родня — это и есть то, что осталось.', need: (S, c) => c.kid && c.k !== c.l, do: [['sea', 'met'], ['sea', 'word', 'child'], ['trust', 'k', 'hero', 0.25], ['bond', 'k', 'hero', 'friend', 'родня из-за моря', 0.6], ['sea', 'rel', 0.08]], say: '{k} открывает дверь, и вы видите знакомый подбородок. Дальше объяснять почти не пришлось' }
  ],
  def: 'a'
});
isleAdd({
  key: 'isle.chief', who: 'l',
  roles: { l: (S, c) => c.l, q: (S, c) => c.q || c.l },
  make(S, c) { const g = isleG(S), L = S._a.get(g.leader), q = g.members.map(id => S._a.get(id)).filter(m => m && m !== L && m.age >= 16 && m.age < 27 && !m.spouse && !S.sea.folk.includes(m.id)).sort((p, r) => (p.trust[L.id] || 0) - (r.trust[L.id] || 0) || p.id - r.id)[0]; return { ...isleBase0(S), ...c, q: q ? q.id : 0, hard: L.ambition > 0.6 ? 1 : 0, coop: L.coop, amb: L.ambition, tr: Math.min(10, Math.max(3, Math.floor(g.treasury * 0.15))), pact: S.sea.pact || '', room: S.sea.folk.length < 2 ? 1 : 0 }; },
  title: (S, c) => (c.rel < -0.15 ? '{l} говорит с вами стоя' : '{l} сажает вас рядом с собой'),
  why: (S, c) => [`в «${c.name}» ${c.n} ${pl(c.n, 'душа', 'души', 'душ')}, и хлеба ${c.hungry ? 'не хватит до весны' : 'хватает'}`, c.hard ? '{l} расспрашивает, сколько у вас людей и сколько топоров' : '{l} расспрашивает, чем у вас болеют и чем лечат', c.pact === 'guest' ? 'на поясе у {l.gen} нож, которым вы резали ладони' : ''],
  opts: [
    { id: 'a', label: 'Побрататься: гость одного берега — гость и другого', then: 'Так не говорят дважды.', need: (S, c) => c.pact !== 'guest', roll: { or: ['{l} согласится', '{l} откажет'], p: (S, c) => clamp(0.35 + 0.6 * c.rel + 0.25 * c.coop, 0.05, 0.95), win: [['sea', 'pact', 'guest'], ['sea', 'rel', 0.25], ['bond', 'l', 'hero', 'friend', 'побратались на два берега', 0.7], ['trust', 'l', 'hero', 0.2]], winSay: 'Вы режете ладони одним ножом. Теперь у вас два берега', lose: [['sea', 'rel', -0.03]], loseSay: '«Рано», — говорит {l}. Не «нет». «Рано»' } },
    { id: 'b', label: 'Сговориться о торге: раз в год, лодка за лодкой', then: 'Зерно ходит и туда, где не любят.', need: (S, c) => !c.pact, roll: { or: ['ударите по рукам', '{l} не поверит'], p: (S, c) => clamp(0.6 + 0.4 * c.rel, 0.1, 0.95), win: [['sea', 'pact', 'trade'], ['sea', 'rel', 0.08], ['trust', 'l', 'hero', 0.08]], winSay: 'Уговор простой: огонь на мысу — значит, есть что менять', lose: [['sea', 'rel', -0.03]], loseSay: '{l} просит показать, что вы привезли. Потом просит показать всё' } },
    { id: 'c', label: 'Попросить людей: тех, кому здесь тесно', then: 'Чужих рук не бывает лишних.', need: (S, c) => c.q && c.room, roll: { or: ['{q} поедет с вами', '{l} обидится'], p: (S, c) => clamp(0.3 + 0.5 * c.rel + 0.2 * c.hungry, 0.05, 0.9), win: [['sea', 'folk', 'q'], ['trust', 'q', 'hero', 0.2]], winSay: '«Берите {q.acc}, — говорит {l}. — {q?Он|Она} всё равно смотрит только на море»', lose: [['sea', 'rel', -0.1], ['trust', 'l', 'hero', -0.05]], loseSay: '{l} считает вслух, сколько у {l.gen} людей. Не сбивается' } },
    { id: 'd', label: 'Намекнуть, что за вами придут ещё десять лодок', then: 'Лодка у вас одна. Но кто считал.', roll: { or: ['{l} откупится', '{l} засмеётся'], p: (S, c) => clamp(0.55 - 0.45 * c.amb + 0.1 * c.hungry, 0.08, 0.6), win: [['sea', 'goods', 'grain', '=tr'], ['sea', 'rel', -0.35], ['trust', 'l', 'hero', -0.25]], winSay: '{l} велит вынести мешки. Все молчат и смотрят, как вы их берёте', lose: [['sea', 'rel', -0.4], ['sea', 'left', 2], ['trust', 'l', 'hero', -0.3]], loseSay: '{l} смеётся {l?первым|первой}. Потом перестаёт. Вам советуют не дожидаться плохой погоды' } },
    { id: 'e', label: 'Есть, пить и слушать', then: 'Иногда этого довольно.', do: [['rest', 'hero', 0.08], ['sea', 'rel', 0.06], ['trust', 'l', 'hero', 0.05]], say: '{l} рассказывает про первую зиму. Вы узнаёте свою' }
  ],
  def: 'e'
});
isleAdd({
  key: 'isle.trade', who: 'm',
  roles: { m: S => S.sea.who.trade },
  make(S, c) { const D = S.sea.deal, W = SEA_GOODS[D.k]; return { ...isleBase0(S), ...c, kind: D.k, cn: D.n, v: D.v, v2: Math.max(1, Math.round(D.v * 0.7)), half: Math.max(1, Math.floor(D.n / 2)), acc: W[0], gen: W[1], fit: seaHoldLeft(S.sea) + D.v >= D.n ? 1 : 0 }; },
  title: '{m} раскладывает на холстине {=acc}',
  why: (S, c) => [`за всё просит ${fmtM(c.v)} зерна`, c.hungry ? 'про ваши мешки у колодца уже знают' : 'это цена для чужих. {m} этого не скрывает', c.grain < c.v ? `у вас в лодке ${fmtM(c.grain)}` : ''],
  opts: [
    { id: 'a', label: (S, c) => `Отдать ${fmtM(c.v)} зерна`, then: 'Обе стороны будут думать, что выгадали.', need: (S, c) => c.grain >= c.v && c.fit, do: [['sea', 'deal', '=cn', '=v'], ['sea', 'rel', 0.06], ['trust', 'm', 'hero', 0.08]], say: '{m} пересчитывает меры дважды и дважды выходит одинаково' },
    { id: 'b', label: 'Торговаться', then: 'Это тоже способ познакомиться.', need: (S, c) => c.grain >= c.v2 && c.fit, roll: { or: ['сбросите треть', '{m} свернёт холстину'], p: (S, c, sc, a) => clamp(0.45 + 0.25 * c.rel + 0.2 * (a.skill - 0.5) + 0.15 * c.hungry, 0.15, 0.85), win: [['sea', 'deal', '=cn', '=v2'], ['trust', 'm', 'hero', 0.05]], winSay: 'Вы трижды уходите и трижды возвращаетесь. На четвёртый {m} машет рукой', lose: [['trust', 'm', 'hero', -0.03]], loseSay: '{m} сворачивает холстину. «Приходите, когда не жалко будет»' } },
    { id: 'c', label: 'Отработать половину: чинить крыши', then: 'Руки у вас есть. День тоже.', do: (S, c) => [['tire', 'hero', 0.1], ['sea', 'left', 1], ['sea', 'goods', c.kind, '=half'], ['sea', 'rel', 0.1], ['trust', 'm', 'hero', 0.08]], say: 'К вечеру на трёх крышах ваша солома. {m} отсчитывает свою половину не глядя' },
    { id: 'd', label: 'Посмотреть и уйти', then: 'Запомнить цену тоже полезно.', do: [], say: 'Вы трогаете край холстины и идёте дальше' }
  ],
  def: 'd'
});
isleAdd({
  key: 'isle.bread', who: 'p',
  roles: { p: S => S.sea.who.poor },
  make(S, c) { const p = S._a.get(S.sea.who.poor); return { ...isleBase0(S), ...c, kids: (S.kids || []).some(k => k.mo === p.id || k.fa === p.id) ? 1 : 0 }; },
  title: 'В доме {p.gen} не топят',
  why: (S, c) => [c.kids ? 'дети сидят под одним одеялом и молчат. Это хуже, чем если бы плакали' : '{p} говорит, что {p?ему|ей} не холодно. Изо рта идёт пар', c.hungry ? 'голодно здесь у многих. Здесь — больше всех' : 'соседи знают и отводят глаза'],
  opts: [
    { id: 'a', label: 'Принести из лодки 3 меры зерна', then: 'Менять будет меньше. Спать будет легче.', need: (S, c) => c.grain >= 3, do: [['sea', 'pay', 3, 'p'], ['trust', 'p', 'hero', 0.4], ['bond', 'p', 'hero', 'debt', '{hero?накормил|накормила} нас в чужом доме', 0.7], ['sea', 'rel', 0.18]], say: '{p} не благодарит. {p?Он|Она} ставит воду на огонь, которого час назад не было' },
    { id: 'b', label: 'Нарубить дров и заткнуть щели', then: 'Топор у вас с собой.', do: [['tire', 'hero', 0.12], ['trust', 'p', 'hero', 0.22], ['sea', 'rel', 0.1]], say: 'К вечеру из трубы идёт дым. На него оглядывается вся деревня' },
    { id: 'c', label: 'Пройти мимо', then: 'Это чужая деревня.', do: [['sea', 'rel', -0.04]], say: 'Дым из этой трубы так и не пошёл. Вы это заметили. Вас тоже' }
  ],
  def: 'c'
});
isleAdd({
  key: 'isle.leave', who: 'q',
  roles: { q: S => S.sea.who.leave, l: (S, c) => c.l },
  make(S, c) { const q = S._a.get(S.sea.who.leave), g = isleG(S), t = q.trust[g.leader] || 0; return { ...isleBase0(S), ...c, r: t < -0.05 ? 'row' : !S._a.has(q.mother) && !S._a.has(q.father) && q.born === 'child' ? 'alone' : q.wealth < 1.5 ? 'poor' : 'far', room: S.sea.folk.length < 2 ? 1 : 0 }; },
  title: '{q} просится в вашу лодку',
  why: (S, c) => [{ row: 'с {l.ins} {q} не {q?сошёлся|сошлась}, и это уже навсегда', alone: 'родных у {q.gen} здесь не осталось', poor: 'своего у {q.gen} — нож и рубаха', far: '{q} каждый вечер смотрит с мыса на ваш огонь' }[c.r], '{q} говорит тихо и оглядывается на дом {l.gen}'],
  opts: [
    { id: 'a', label: '«Приходи к лодке на рассвете»', then: '{l} узнает, когда считать будет поздно.', need: (S, c) => c.room, do: [['sea', 'folk', 'q'], ['trust', 'q', 'hero', 0.3], ['trust', 'l', 'hero', -0.12], ['sea', 'rel', -0.08]], say: '{q} уходит не попрощавшись. Через час на корме уже лежит узелок' },
    { id: 'b', label: '«Поедешь, если {l} отпустит»', then: 'Честно. Для всех, кроме {q.gen}.', need: (S, c) => c.room, roll: { or: ['{l} отпустит', '{l} не отпустит'], p: (S, c) => clamp(0.45 + 0.5 * c.rel + 0.15 * c.hungry, 0.08, 0.92), win: [['sea', 'folk', 'q'], ['trust', 'q', 'hero', 0.2], ['trust', 'l', 'hero', 0.06]], winSay: '{l} долго молчит. «Пусть едет. Одним ртом меньше», — и отворачивается к стене', lose: [['trust', 'q', 'hero', -0.12], ['trust', 'l', 'hero', 0.04]], loseSay: '{l} говорит «нет» и смотрит при этом на вас. {q} вам больше не верит' } },
    { id: 'c', label: '«Твой дом здесь»', then: 'Иногда это правда.', do: [['trust', 'q', 'hero', -0.15], ['trust', 'l', 'hero', 0.05]], say: '{q} кивает. Вечером видно, что {q?он|она} опять сидит на мысу' }
  ],
  def: 'c'
});
isleAdd({
  key: 'isle.master', who: 'm',
  roles: { m: S => S.sea.who.master },
  make(S, c) { const m = S._a.get(S.sea.who.master); return { ...isleBase0(S), ...c, craft: S.sea.craft, how: SEA_CRAFT[S.sea.craft][1], who: SEA_CRAFT[S.sea.craft][0], free: m.spouse ? 0 : 1, poor: m.wealth < 2 ? 1 : 0, room: S.sea.folk.length < 2 ? 1 : 0 }; },
  title: 'У {m.gen} всё делают не так, как у вас',
  why: ['вы стоите у ограды и смотрите, {=how}', '«Что, криво?» — спрашивает {m} и не ждёт ответа'],
  opts: [
    { id: 'a', label: 'Закатать рукава и учиться', then: 'День за днём не гонится.', do: [['sea', 'left', 1], ['sea', 'learn', 0.45], ['trust', 'm', 'hero', 0.15], ['sea', 'rel', 0.05]], say: 'До обеда над вами смеются. После обеда {m} показывает второй раз, медленно' },
    { id: 'b', label: 'Позвать {m.acc} к себе, за море', then: 'Там за такое дадут дом.', need: (S, c) => c.room, roll: { or: ['{m} согласится', '{m} засмеётся'], p: (S, c) => 0.12 + 0.25 * c.free + 0.25 * c.poor + 0.2 * c.hungry, win: [['sea', 'folk', 'm'], ['trust', 'm', 'hero', 0.2], ['sea', 'rel', -0.08]], winSay: '{m} молча снимает со стены инструмент. Стена сразу становится чужой', lose: [['trust', 'm', 'hero', 0.03]], loseSay: '«А здесь кто будет?» — смеётся {m} и даёт вам подержать топор. Топор хороший' } },
    { id: 'c', label: 'Запомнить и уйти', then: 'Половину поймёте дома.', do: [['sea', 'learn', 0.15]], say: 'Вы рисуете на песке, чтобы не забыть. Прилив читает первым' }
  ],
  def: 'c'
});
isleAdd({
  key: 'isle.woo', who: 'w',
  roles: { w: S => S.sea.who.love },
  title: '{w} спрашивает, далеко ли видно с вашего берега',
  why: ['вечер, вода стоит', '{w} {w?пришёл|пришла} за водой. Ведро стоит пустое'],
  opts: [
    { id: 'a', label: 'Остаться до первых звёзд', then: 'Ведро подождёт.', do: [['sea', 'woo', 1], ['trust', 'w', 'hero', 0.25], ['trust', 'hero', 'w', 0.25], ['rest', 'hero', 0.04]], say: 'Говорите вы о чепухе. Ведро так и осталось пустым, и {w} {w?пошёл|пошла} домой с ним, как с полным' },
    { id: 'b', label: 'Рассказать про свой дом честно: крыша течёт', then: 'Лучше узнать об этом сейчас.', do: [['sea', 'woo', 1], ['trust', 'hero', 'w', 0.2]], roll: { or: ['{w} рассмеётся', '{w} задумается'], p: () => 0.65, win: [['trust', 'w', 'hero', 0.38]], winSay: '{w} смеётся так, что оглядываются на другом конце деревни. «Наша тоже»', lose: [['trust', 'w', 'hero', 0.1]], loseSay: '{w} долго думает. «А стены?» Стены, говорите вы, целы' } },
    { id: 'c', label: 'Пожелать доброй ночи', then: 'Вам через день в море.', do: [['trust', 'w', 'hero', -0.02]], say: 'Ведро наполняется быстро. Слишком быстро' }
  ],
  def: 'c'
});
isleAdd({
  key: 'isle.woo2', who: 'w',
  roles: { w: S => S.sea.wooId },
  make(S, c) { const w = S._a.get(S.sea.wooId); return { ...isleBase0(S), ...c, t: w.trust[S.hero.id] || 0, own: S._a.has(w.mother) || S._a.has(w.father) ? 1 : 0, room: S.sea.folk.length < 2 ? 1 : 0 }; },
  title: '{w} {w?пришёл|пришла} раньше вас',
  why: (S, c) => ['ведра сегодня нет', c.own ? 'родные уже спрашивали, где {w?он был|она была} вчера' : 'дома {w.acc} никто не ждёт'],
  opts: [
    { id: 'a', label: 'Позвать с собой, за море', then: 'Другого раза может не быть.', need: (S, c) => c.room, roll: { or: ['{w} согласится', '{w} не решится'], p: (S, c) => clamp(0.2 + 0.95 * c.t - 0.12 * c.own, 0.08, 0.92), win: [['sea', 'folk', 'w', 'bride'], ['trust', 'w', 'hero', 0.3], ['trust', 'hero', 'w', 0.3], ['bond', 'w', 'hero', 'love', '{hero?приплыл|приплыла} за мной из-за моря', 0.8]], winSay: '«Я ещё вчера {w?собрался|собралась}», — говорит {w}. Узелок и правда стоит за камнем', lose: [['sea', 'woo', 2], ['trust', 'w', 'hero', 0.05]], loseSay: '«Не в этот раз», — говорит {w} и долго не убирает руку' } },
    { id: 'b', label: 'Обещать вернуться через год', then: 'Здесь умеют ждать огня.', do: [['sea', 'promise', 'w'], ['sea', 'woo', 2], ['trust', 'w', 'hero', 0.2], ['bond', 'w', 'hero', 'love', '{hero?обещал|обещала} вернуться', 0.5]], say: '{w} отламывает половину гребня. Вторую половину отдаёт вам' },
    { id: 'c', label: 'Ничего не обещать', then: 'Это честно и ничего не стоит.', do: [['sea', 'woo', 2], ['trust', 'w', 'hero', -0.08]], say: 'Вы сидите рядом, пока не гаснет огонь на мысу' }
  ],
  def: 'c'
});
isleAdd({
  key: 'isle.again', who: 'y',
  roles: { y: S => S.sea.kin.y, l: (S, c) => c.l },
  make(S, c) { const K = S.sea.kin, y = S._a.get(K.y), g = isleG(S); return { ...isleBase0(S), ...c, own: K.own, xn: K.xn, xz: K.xs, xl: K.xl && !K.xg && !K.own ? 1 : 0, head: g.leader === y.id ? 1 : 0, kids: (S.kids || []).some(k => k.mo === y.id || k.fa === y.id) ? 1 : 0, poor: y.wealth < 2 ? 1 : 0, news: S.sea.news.slice(0, 2).map(e => e.text), room: S.sea.folk.length < 2 ? 1 : 0 }; },
  title: '{y} {y?увидел|увидела} парус и уже {y?накрыл|накрыла} стол',
  why: (S, c) => (c.news.length ? c.news.map((t, i) => (i ? t : `пока вас не было: ${t}`)) : ['«Ничего у нас не было, — говорит {y}. — И слава богам»']),
  opts: [
    { id: 'a', label: 'Есть и слушать новости до ночи', then: 'Чужие новости здесь уже свои.', do: [['trust', 'y', 'hero', 0.12], ['sea', 'rel', 0.06], ['rest', 'hero', 0.08]], say: 'К полуночи {hero} {you?знает|знаете}, кто с кем не разговаривает и из-за какой козы' },
    { id: 'b', label: 'Позвать {y.acc} домой ещё раз', then: 'Вода камень точит.', need: (S, c) => c.room, roll: { or: ['{y} сядет в лодку', '{y} останется'], p: (S, c) => clamp(0.6 - 0.45 * c.head - 0.35 * c.kids + 0.2 * c.poor + 0.1 * c.hungry, 0.08, 0.88), win: [['sea', 'folk', 'y'], ['trust', 'y', 'hero', 0.2]], winSay: '«Я думал{y?|а} об этом всю зиму», — говорит {y} и гасит очаг', lose: [['trust', 'y', 'hero', 0.04]], loseSay: '«Спроси ещё через год», — смеётся {y}' } },
    { id: 'c', label: 'Попросить {y.acc} замолвить слово перед {l.ins}', then: 'Своему здесь поверят быстрее.', need: (S, c) => !c.head, do: [['sea', 'rel', 0.22], ['trust', 'l', 'hero', 0.12]], say: 'Утром {l} здоровается с вами {l?первым|первой}. Спрашивать, что {l?ему|ей} сказали, вы не стали' },
    { id: 'd', label: 'Передать слова: {=xn} ждёт', then: 'Ради этого можно было и доплыть.', need: (S, c) => c.xl, do: [['trust', 'y', 'hero', 0.2], ['bond', 'y', 'hero', 'friend', '{hero?возит|возит} вести через море', 0.4]], say: '{y} просит повторить. Потом просит показать, как именно это было сказано' }
  ],
  def: 'a'
});
isleAdd({
  key: 'isle.promise', who: 'w',
  roles: { w: S => S.sea.promise.id },
  make(S, c) { const w = S._a.get(S.sea.promise.id); return { ...isleBase0(S), ...c, wed: w.spouse ? 1 : 0, own: S.sea.free ? 0 : 1, late: S.tick - S.sea.promise.t > 500 ? 1 : 0, room: S.sea.folk.length < 2 ? 1 : 0, y: seaYears(S.tick - S.sea.promise.t) }; },
  title: (S, c) => (c.wed ? '{w} здоровается с вами, как со всеми' : '{w} стоит на мысу с половиной гребня в руке'),
  why: (S, c) => (c.wed ? [`с вашего обещания прошло ${c.y}`, '{w} {w?женат|замужем}. Дом у них крепкий, у воды'] : [c.late ? `вы обещали через год. Прошло ${c.y}` : 'вы обещали через год и приплыли', '{w} не говорит, сколько раз {w?приходил|приходила} сюда']),
  opts: [
    { id: 'a', label: 'Достать свою половину', then: 'Они сойдутся. Гребни не врут.', need: (S, c) => !c.wed && !c.own && c.room, do: [['sea', 'folk', 'w', 'bride'], ['sea', 'promise', ''], ['trust', 'w', 'hero', 0.4], ['trust', 'hero', 'w', 0.3], ['sea', 'rel', 0.12]], say: 'Половины сходятся. {w} кладёт гребень в узелок, и узелок оказывается уже собран' },
    { id: 'b', label: 'Сказать, что дома вас ждёт семья', then: 'Поздно. Но хуже было бы молчать.', need: (S, c) => !c.wed && c.own, do: [['sea', 'promise', ''], ['trust', 'w', 'hero', -0.45], ['sea', 'rel', -0.08]], say: '{w} кивает и бросает гребень в воду. Он не тонет. Это почему-то хуже всего' },
    { id: 'c', label: 'Вернуть свою половину гребня', then: 'Пусть будет целый. Хотя бы гребень.', need: (S, c) => c.wed, do: [['sea', 'promise', ''], ['trust', 'w', 'hero', 0.15], ['sea', 'rel', 0.05]], say: '{w} берёт её и прячет в рукав. Больше об этом не говорят' },
    { id: 'd', label: 'Попросить ещё год', then: 'Обещания от этого тоньше.', need: (S, c) => !c.wed, do: [['sea', 'promise', 'w'], ['trust', 'w', 'hero', -0.12]], say: '«Год», — повторяет {w}. Не спрашивает который' },
    { id: 'e', label: 'Пройти мимо', then: 'Так тоже отвечают.', do: [['sea', 'promise', ''], ['trust', 'w', 'hero', -0.2]], say: '{w} смотрит вам вслед ровно столько, сколько прилично' }
  ],
  def: 'e'
});
isleAdd({
  key: 'isle.cape', who: 'k',
  roles: { k: S => S.sea.who.keeper },
  title: 'С мыса виден ваш остров',
  why: ['он меньше, чем вы думали', '{k} следит здесь за огнём и ни о чём не спрашивает'],
  opts: [
    { id: 'a', label: 'Зажечь огонь: пусть дома знают, что вы живы', then: 'Кто-нибудь там не спит.', do: [['sea', 'fire'], ['trust', 'k', 'hero', 0.06]], say: 'Через полчаса на том берегу загорается точка. Кто-то дома и правда не спит' },
    { id: 'b', label: 'Спросить {k.acc}, что отсюда видно по ночам', then: 'Со стороны виднее.', do: [['trust', 'k', 'hero', 0.12], ['sea', 'rel', 0.07]], say: 'Оказывается, вы каждую осень жжёте листву. Здесь по вашему дыму считают годы' },
    { id: 'c', label: 'Сидеть и смотреть', then: 'Из дома этого не увидеть.', do: [['rest', 'hero', 0.12]], say: 'Там сейчас доят коров. Отсюда это просто тишина' }
  ],
  def: 'c'
});
isleAdd({
  key: 'isle.wrestle', who: 'b',
  roles: { b: S => S.sea.who.strong, m: S => (S.guests.find(m => m.id !== S.hero.id) || {}).id },
  title: '{b} ждёт в кругу и разминает плечи',
  why: ['здесь так знакомятся', 'на вас поставили две меры. Против вас двадцать'],
  opts: [
    { id: 'a', label: 'Выйти в круг', then: 'Главное — встать потом самому.', do: [['tire', 'hero', 0.12]], roll: { or: ['положите {b.acc}', '{b} положит вас'], p: (S, c, sc, a) => clamp(0.12 + 0.5 * a.skill * a.energy + 0.15 * Math.min(1, (a.xp || {}).guard || 0) - (a.age > 42 ? 0.15 : 0) + (a.sex === S._a.get(sc.cast.b).sex ? 0.06 : 0), 0.08, 0.8), win: [['sea', 'rel', 0.18], ['trust', 'b', 'hero', 0.2], ['trustAll', '=vil', 'hero', 0.05]], winSay: '{b} лежит и смеётся. Потом вам показывают, где у них самое холодное пиво', lose: [['sea', 'rel', 0.06], ['trust', 'b', 'hero', 0.12]], loseSay: 'Небо здесь такое же, как дома. Вы успеваете его рассмотреть' } },
    { id: 'b', label: 'Выставить за себя {m.acc}', then: '{m} давно косится на этот круг.', roll: { or: ['{m} устоит', '{b} устоит'], p: (S, c, sc) => { const m = S._a.get(sc.cast.m), b = S._a.get(sc.cast.b); return clamp(0.45 + 0.4 * (m.skill * m.energy - b.skill * 0.75), 0.12, 0.85); }, win: [['sea', 'rel', 0.12], ['trust', 'm', 'hero', 0.1]], winSay: '{m} держится, пока не надоедает всем. Засчитывают победу', lose: [['trust', 'm', 'hero', -0.04], ['sea', 'rel', 0.03]], loseSay: '{m} встаёт, отряхивается и просит больше так не делать' } },
    { id: 'c', label: 'Сослаться на морскую болезнь', then: 'Почти правда.', do: [['sea', 'rel', -0.04]], say: 'Вам верят. Это хуже, чем если бы не поверили' }
  ],
  def: 'c'
});
isleAdd({
  key: 'isle.judge', who: 'p', faces: 1,
  roles: { p: S => S.sea.who.judge, q: S => S.sea.who.judge2 },
  make(S, c) { const p = S._a.get(S.sea.who.judge), b = p.bonds[S.sea.who.judge2] || []; return { ...isleBase0(S), ...c, say: sceneQuote(b[3] || '') }; },
  title: '{p} и {q} просят вас рассудить: вы здесь чужой',
  why: (S, c) => [c.say ? `{p} помнит одно: ${c.say}` : 'с чего началось, оба помнят по-разному', 'свои уже все на чьей-то стороне'],
  opts: [
    { id: 'a', label: 'Правда у {p.gen}', then: 'Кто-то один сегодня уснёт спокойно.', do: [['trust', 'p', 'hero', 0.25], ['trust', 'q', 'hero', -0.25]], say: '{p} жмёт вам руку при всех. {q} уходит через огороды' },
    { id: 'b', label: 'Правда у {q.gen}', then: 'Кто-то один сегодня уснёт спокойно.', do: [['trust', 'q', 'hero', 0.25], ['trust', 'p', 'hero', -0.25]], say: '{q} жмёт вам руку при всех. {p} уходит через огороды' },
    { id: 'c', label: 'Помирить: я уплыву, а вам тут жить', then: 'Чужому такое иногда прощают.', roll: { or: ['помирятся', 'обидятся оба'], p: (S, c, sc, a) => clamp(0.42 + 0.35 * c.rel + 0.25 * (a.coop - 0.4), 0.12, 0.85), win: [['mend', 'p', 'q', '{hero?рассудил|рассудила} гость из-за моря'], ['trust', 'p', 'hero', 0.12], ['trust', 'q', 'hero', 0.12], ['sea', 'rel', 0.18]], winSay: 'Они долго молчат. Потом {p} двигается на скамье, и {q} садится', lose: [['trust', 'p', 'hero', -0.06], ['trust', 'q', 'hero', -0.06]], loseSay: 'Впервые за год они согласны друг с другом: вы ничего не поняли' } },
    { id: 'd', label: 'Не лезть в чужое', then: 'Мудро. И скучно.', do: [], say: 'Вы разводите руками. Они спорят дальше, уже без вас' }
  ],
  def: 'd'
});
isleAdd({
  key: 'isle.bye', who: 'l', faces: 1,
  roles: { l: (S, c) => c.l },
  make: (S, c) => ({ ...isleBase0(S), ...c, left: S.sea.left, folk: S.sea.folk.map(id => (S._a.get(id) || {}).name).filter(Boolean).join(' и '), two: S.sea.folk.length > 1 ? 1 : 0 }),
  title: (S, c) => (c.rel < -0.15 ? '{l} смотрит, как вы грузитесь, и не помогает' : '{l} выходит проводить вас к лодке'),
  why: (S, c) => [c.left > 0 ? 'ветер ровный. Можно выйти, можно и остаться' : 'погода ломается. Завтра волна уже не выпустит', c.folk ? `${c.folk} уже ${c.two ? 'сидят в лодке и держатся' : 'в лодке, держится'} за борт двумя руками` : '', c.rel > 0.4 ? 'детям разрешили зайти в воду, и они толкают борт' : ''],
  opts: [
    { id: 'a', label: 'Позвать их к себе: два огня — значит, ждём', then: 'Теперь на море смотрят с обеих сторон.', need: (S, c) => c.rel >= 0, do: [['sea', 'rel', 0.1], ['trust', 'l', 'hero', 0.08], ['sea', 'leave']], say: '{l} повторяет вслух: два огня. Дети тоже повторяют' },
    { id: 'b', label: 'Оставить на берегу 2 меры зерна', then: 'Чтобы было о чём вспоминать.', need: (S, c) => c.grain >= 2, do: [['sea', 'pay', 2], ['sea', 'rel', 0.16], ['trust', 'l', 'hero', 0.08], ['sea', 'leave']], say: 'Мешок остаётся на песке. Его никто не трогает, пока вас видно' },
    { id: 'c', label: 'Оттолкнуться и не оглядываться', then: 'Говорят, так плыть легче.', do: [['sea', 'leave']], say: 'Берег за спиной становится полоской, потом дымом' },
    { id: 'd', label: 'Остаться до завтра', then: 'Не всё ещё сказано.', need: (S, c) => c.left > 0, do: [['rest', 'hero', 0.04]], say: '{l} пожимает плечами и велит топить баню' }
  ],
  def: 'c'
});

/* --- home --- */
seaAdd({
  key: 'sea.home', who: 'w', days: 4,
  roles: { w: (S, c) => c.w },
  make(S, c, a) {
    const A = S.sea.after, g = a.group && S._g.get(a.group), K = S.sea.isles[0].kin, own = [a.spouse, K && K.x !== a.id && !A.crew.includes(K.x) ? K.x : 0, a.mother, a.father, g && g.leader].map(id => S._a.get(id)).find(m => m && m !== a && !A.crew.includes(m.id) && !A.came.includes(m.id) && m.group === a.group) || (g ? g.members : []).map(id => S._a.get(id)).find(m => m && m !== a && m.age >= 14 && !A.crew.includes(m.id)); if (!own) return null;
    const G = Object.entries(A.goods || {}).filter(([, n]) => n >= 1), price = Math.round(G.reduce((s, [k, n]) => s + n * SEA_GOODS[k][2], 0) * 1.1), dead = S.stats.lostAtSea ? A.crew.filter(id => !S._a.has(id)) : [], names = A.came.map(id => S._a.get(id)).filter(Boolean).map(m => m.name);
    return { w: own.id, days: S.tick - A.t + 0, been: seaDays(A.there + 2 * (A.way || SEA_WAY)), goods: G.length ? G.map(([k, n]) => `${SEA_GOODS[k][0]} (${Math.round(n)})`).join(', ') : '', price, each: Math.max(1, Math.round(price / (A.crew.length + 1))), crew: A.crew.filter(id => S._a.has(id)), vil: g ? g.members.filter(id => id !== a.id).slice(0, 40) : [], came: names.join(' и '), many: names.length > 1 ? 1 : 0, wife: own.id === a.spouse ? 1 : 0, empty: A.empty, dead: dead.length, fire: A.fire || 0 };
  },
  title: (S, c) => (c.wife ? '{w} заходит в воду по пояс, не дожидаясь, пока вы пристанете' : 'На берегу вся деревня. {w} машет обеими руками'),
  why: (S, c) => [c.fire ? `вас не было ${c.been}` : `вас не было ${c.been}. Здесь уже делали вид, что не считают`, c.fire ? 'три ночи назад здесь видели ваш огонь. С тех пор на берегу кто-то дежурит' : '', c.came ? `на ${c.many ? 'новых' : 'чужое лицо'} смотрят во все глаза: ${c.came}` : '', c.goods ? `в лодке ${c.goods}` : c.empty ? 'на том берегу вас встретили пустые дома' : ''],
  opts: [
    { id: 'a', label: 'Отдать привезённое в общий запас', then: 'Плыли вы. А радоваться будут все.', need: (S, c, sc, a) => c.goods && a.group, do: [['sea', 'home', 'store'], ['trustAll', '=vil', 'hero', 0.07], ['rep', 'hero', 0.12]], say: 'Мешки и свёртки уходят по рукам. О {you?нём|вас} будут говорить до следующей лодки' },
    { id: 'b', label: 'Разделить с теми, кто грёб', then: 'Поровну. Они это заслужили спинами.', need: (S, c) => c.goods && c.crew.length, do: [['sea', 'home', 'crew'], ['trustAll', '=crew', 'hero', 0.16]], say: 'Делите прямо на песке. Спорят только из вежливости' },
    { id: 'c', label: 'Сменять по дворам на зерно', then: 'Заморское стоит дороже. Особенно в первый день.', need: (S, c) => c.goods, do: [['sea', 'home', 'sell'], ['rep', 'hero', -0.02]], say: 'К вечеру у {you?его|вашего} порога очередь. Каждый говорит, что дорого, и никто не уходит' },
    { id: 'd', label: 'Рассказывать, пока не сядет голос', then: 'Половину придётся повторить.', need: (S, c) => !c.goods, do: [['rep', 'hero', 0.06], ['trustAll', '=vil', 'hero', 0.03]], say: 'К третьему разу волна становится выше мачты, даже если её не было' },
    { id: 'e', label: 'Молча дойти до дома и лечь', then: 'Земля ещё качается.', need: (S, c) => !c.goods, do: [['rest', 'hero', 0.2], ['trust', 'w', 'hero', 0.04]], say: '{hero} {you?спит|спите} сутки. {w} всё это время никого не подпускает к двери' }
  ],
  def: (S, c) => (c.goods ? 'c' : 'd')
});
seaAdd({
  key: 'sea.word', who: 'x', days: 5, follow: true,
  when(S, a) { const Z = S.sea, A = Z && Z.after, K = Z && Z.isles[0].kin, x = K && S._a.get(K.x); if (!A || A.told || !(A.kinMet || A.kinGone) || !x || x === a || x.group !== a.group || A.crew.includes(x.id) || S.tick - A.t > 40) return null; const y = A.came.some(id => { const m = S._a.get(id); return m && m.over && m.over.id === K.y; }); if (y) { A.told = 1; return null; } return { x: x.id, ...seaKinWords(S, Z.isles[0]), gone: A.kinGone ? 1 : 0, earth: A.word === 'earth' ? 1 : 0, child: A.word === 'child' ? 1 : 0 }; },
  roles: { x: (S, c) => c.x }, near: ['x'],
  prep(S) { S.sea.after.told = 1; },
  title: (S, c) => (c.gone ? '{x} приходит узнать про {=yacc}' : '{x} ходит вокруг вашего дома второй день'),
  why: (S, c) => (c.gone ? ['{x} уже всё {x?понял|поняла}: вы не заговорили {x?с ним|с ней} первым на берегу', 'и всё равно {x?пришёл|пришла}'] : ['{x} пересчитал{x?|а} тех, кто вышел из лодки, дважды', 'спросить {x} не решается']),
  opts: [
    { id: 'a', label: (S, c) => (c.gone ? 'Сказать прямо' : 'Рассказать всё, до последней ложки на столе'), then: (S, c) => (c.gone ? 'Легче не будет ни от каких слов.' : '{x} запомнит каждое слово.'), do: [['trust', 'x', 'hero', 0.15], ['bond', 'x', 'hero', 'friend', '{hero?привёз|привезла} мне весть из-за моря', 0.5]], say: (S, c) => (c.gone ? '{x} долго смотрит в стол. Потом спрашивает, видно ли оттуда наш берег. Видно, говорите вы' : '{x} просит повторить про дом. Потом про огонь на мысу. Потом про дом') },
    { id: 'b', label: (S, c) => (c.gone ? (c.earth ? 'Отдать платок с землёй' : 'Рассказать, кто остался') : '«Готовься. В следующий раз плывём вместе»'), then: (S, c) => (c.gone ? 'Это можно держать в руках.' : 'Слово не лодка, но тоже держит.'), need: (S, c) => !c.gone || c.earth || c.child, do: [['trust', 'x', 'hero', 0.22], ['bond', 'x', 'hero', 'friend', '{hero?привёз|привезла} мне весть из-за моря', 0.7], ['rep', 'hero', 0.03]], say: (S, c) => (c.gone ? (c.earth ? '{x} развязывает платок, нюхает землю и завязывает обратно. Уходит, держа его двумя руками' : '«Значит, родня есть», — говорит {x} и впервые за вечер садится') : '{x} кивает. Наутро у порога стоит сундук, с которым {x?он|она} приплыл{x?|а} сюда') },
    { id: 'c', label: (S, c) => (c.gone ? 'Сказать, что {=yacc} не нашли' : 'Сказать, что там всё как у всех'), then: (S, c) => (c.gone ? 'Надежда — тоже еда. Но не хлеб.' : 'Коротко. Может, слишком.'), do: [['trust', 'x', 'hero', -0.05]], say: (S, c) => (c.gone ? '{x} благодарит. Вечером на вашем мысу опять горит костёр' : '{x} кивает и уходит. На пороге всё-таки оборачивается') }
  ],
  def: 'a'
});

/* --- what is happening, in plain words (58-scenes-plain) --- */
Object.assign(SCENE_PLAIN, {
  'sea.fire': 'За морем есть ещё один остров, и там живут люди: такие же, как вы, со своими домами и своей жизнью. Туда можно доплыть. Для этого нужна лодка, и строят её на берегу у вашей деревни. Сейчас решается только одно: начинать или нет.',
  'voy.storm': 'Лодка попала в шторм. Груз тянет вниз, силы кончаются. Можно облегчить лодку, можно выстоять и рискнуть, можно лишиться паруса и плыть дольше.',
  'voy.fog': 'В тумане не видно, куда плыть. Ошибётесь — потеряете день. {m} уверяет, что слышит берег. Знает ли {m?он|она} море, видно по {m?его|её} ремеслу.',
  'voy.calm': 'Ветра нет, лодка стоит. Можно грести, можно ждать. Те, кто с вами в лодке, смотрят, как вы поступите.',
  'voy.over': '{m} за бортом и может утонуть. Это решает случай, но от вашего выбора зависит, насколько он велик. Остальные в лодке запомнят, что вы сделали.',
  'voy.stars': 'Спокойная ночь в море. Ничего не случится, но {m} хочет поговорить. От этого разговора вы можете стать ближе.',
  'isle.shore': 'Вы приплыли на другой остров. Он живёт своей жизнью уже много лет, и от первой встречи зависит, как к вам отнесутся в эти дни: пустят ли в дома, станут ли торговать и договариваться.',
  'isle.kin': 'Это {y}: лодку {y.gen} унёс шторм, и дома {y?его|её} давно оплакали. Можно просто поговорить, можно позвать {y?его|её} с собой: тогда {y} поселится в вашей деревне.',
  'isle.grave': 'Человека, ради которого вы плыли, больше нет: {=yn} лежит здесь, на мысу. Можно побыть рядом, взять что-то на память или найти тех, кто остался.',
  'isle.chief': 'Перед вами {l}, {l?старший|старшая} в этой деревне. С {l?ним|ней} можно заключить дружбу между двумя берегами, договориться о торговле, попросить людей или припугнуть. Согласие зависит от того, как к вам здесь относятся.',
  'isle.trade': 'Здесь есть то, чего мало у вас дома: {=acc}. Менять можно на зерно, которое вы привезли в лодке. Дома вы решите, отдать это деревне, разделить или продать.',
  'isle.bread': 'В этом доме голодно и холодно. Вас никто не просит. Если поможете, об этом узнает вся деревня, и {p} не забудет вас и через год.',
  'isle.leave': '{q} хочет уплыть с вами и жить в вашей деревне. Место в лодке есть. Но {l} теряет человека, и увезти {q?его|её} без спроса значит испортить с {l?ним|ней} отношения.',
  'isle.master': '{m} — {=who}, и умеет больше, чем умеете вы. Можно задержаться и научиться: это останется с вами. Можно позвать {m?его|её} к себе.',
  'isle.woo': '{w?Он свободен|Она свободна}, вы тоже. Если проведёте вечер вместе, завтра сможете позвать {w?его|её} с собой за море.',
  'isle.woo2': 'Вы можете позвать {w.acc} с собой. Согласится — дома сразу будет свадьба. Можно вместо этого обещать вернуться или уплыть без обещаний.',
  'isle.again': 'Вы снова у {y.gen}. Можно просто побыть вместе, ещё раз позвать {y?его|её} к себе или попросить о помощи: слово своего человека здесь весит больше вашего.',
  'isle.promise': (S, c) => (c.wed ? 'Вы обещали вернуться к {w.dat}, но прошло время, и у {w?него|неё} теперь своя семья. Осталось решить, как с этим попрощаться.' : 'В прошлый раз вы обещали {w.dat} вернуться, и {w} вас ждёт. Сдержите слово — дома будет свадьба. Можно отказаться или попросить подождать.'),
  'isle.cape': 'Отсюда жгли тот самый огонь, который вы видели из дома. Можно подать знак своим: дома поймут, что вы живы, и будут ждать спокойнее.',
  'isle.wrestle': 'Местный обычай: гостя испытывают в борьбе. Это не драка, никто не пострадает. Выйдете сами — вас станут уважать, даже если проиграете.',
  'isle.judge': 'Два человека в этой деревне давно в ссоре и хотят, чтобы рассудил посторонний. Можно взять чью-то сторону или попробовать помирить. Помирите — вас запомнит вся деревня.',
  'isle.bye': 'Пора домой. Всё, что вы здесь сделали, останется: на острове запомнят вас и ваши поступки. Как только отчалите, вернуться можно будет только в следующее плавание.',
  'sea.home': 'Вы вернулись. Пока вас не было, дома шла своя жизнь. То, что вы привезли, теперь ваше, и вам решать, кому оно достанется.',
  'sea.word': (S, c) => (c.gone ? '{x} ждал{x?|а} вестей о родном человеке за морем. Вы знаете, что его больше нет. Как сказать об этом, решать вам.' : '{x} ждёт рассказа о родном человеке за морем. Вы видели {=yacc} и говорили с {=yins}. Для {x.gen} это важнее всего, что вы привезли.')
});
for (const k of ['isle.shore', 'isle.kin']) PLAIN_READ.add(k); PLAIN_READ.add('isle.trade');

/* --- for the checks: the fire, a ready boat, the other shore, at once --- */
function seaStage(S, k) {
  seaOpen(S); const Z = S.sea, I = Z.isles[0], a = S._a.get(S.hero.id); while (!isleWarm(S, I)) I.from -= 30; if (!I.key) { isleBase(S, I); I.dig = isleDigest(isleAt(S, I)); } if (!I.looked) { I.kin = seaKin(S, a, isleAt(S, I)); I.looked = 1; }
  if (k === 'fire') { const c = seaFire(S, a); return c && sceneOpen(S, SCENES['sea.fire'], c, a); }
  I.known = I.known || S.tick; seaPlan(S, a); if (k === 'build') return Z.boat; Z.boat.p = Z.boat.need; Z.st = 'ready'; return Z.boat;
}
