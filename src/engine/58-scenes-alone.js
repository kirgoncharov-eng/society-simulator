/* ---------- Сам по себе: что спрашивает жизнь вне деревни (58-alone) ---------- */
// Every scene is about someone who is really there: the one without a village, the neighbour from the old one, the man with
// the cart, the chief on whose land the fire burns. An answer either feeds him, brings someone to his fire or opens a door;
// none of them is the right one for everybody.
// (a full year behind him slows them down, so that the year's eight questions do not all come in its first half)
const aloneOn = (S, a, gap = ALONE_GAP) => { const A = S.hero.alone; if (gap >= 20) gap += Math.max(0, taleYear(S) - 4) * 14; return A && A.hid === a.id && !a.group && A.first && !A.host && S.tick - A.last >= gap ? A : null; };
const aloneMark = S => { const A = S.hero.alone; A.last = S.tick; A.n++; };
const aloneMouths = S => 1 + aloneBand(S).length;
const aloneFood = (S, a) => { const n = aloneMouths(S), v = Math.max(0, a.wealth), m = Math.round(v / n), y = Math.round(m / 12); return v < 0.5 ? 'зерна у вас не осталось' : `у вас ${fmtM(v)} зерна: ${n > 1 ? `на ${n} ${pl(n, 'рот', 'рта', 'ртов')} ` : ''}хватит ${m < 1 ? 'меньше чем на месяц' : m < 18 ? `на ${m} ${pl(m, 'месяц', 'месяца', 'месяцев')}` : y < 5 ? `на ${y} ${pl(y, 'год', 'года', 'лет')}` : 'на годы'}`; };
const aloneSpan = d => (d < 60 ? `${d} ${pl(d, 'день', 'дня', 'дней')}` : d < 360 ? `${Math.floor(d / 30)} ${pl(Math.floor(d / 30), 'месяц', 'месяца', 'месяцев')}` : d < 720 ? 'больше года' : `${Math.floor(d / 360)} ${pl(Math.floor(d / 360), 'год', 'года', 'лет')}`);
const aloneThen = J => (J.ok ? `Примут: ${J.plus[0]}.` : `Откажут: ${J.why[0]}.`);
const aloneFar = (a, g) => Math.hypot(g.home.x - a.x, g.home.y - a.y);
const aloneFolk = (S, g, a, ok) => g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.age >= 18 && !unfree(m) && !awayOf(S, m) && (!ok || ok(m)));
const aloneBy = (l, f) => l.sort((x, y) => f(y) - f(x) || x.id - y.id)[0] || null;
const aloneScene = def => sceneAdd({ road: true, place: () => null, ...def, prep(S, c, sc, a) { if (def.prep && def.prep(S, c, sc, a) === false) return false; aloneMark(S); return true; } });

/* 1. The first night */
sceneAdd({
  key: 'alone.first', road: true, now: 1, follow: 1, days: 3, faces: 1, place: () => null,
  when(S, a) { const A = S.hero.alone; if (!A || A.hid !== a.id || A.first || S.tick - A.t < 1 || a.group) return null;
    const D = aloneDoor(S, a); return { g: D ? D.g.id : 0, gn: D ? D.g.name : '', then: D ? aloneThen(D.J) : '', how: A.how, from: A.name, s: seasonOf(S.tick, S.climate), two: aloneBand(S).length }; },
  roles: { hero: 'hero' },
  prep(S) { S.hero.alone.first = 1; aloneMark(S); return true; },
  title: (S, c) => (c.two ? 'Первая ночь без крыши, на двоих' : 'Первая ночь без крыши'),
  why: (S, c) => [c.how === 'exile' ? `«${c.from}» вас выгнала` : c.how === 'quit' ? `вы ушли из «${c.from}», и просто так назад не возьмут` : 'вашей деревни больше нет', aloneFood(S, S._a.get(S.hero.id)), ['зима: у воды уже лёд', 'весна: ночью ещё холодно', 'лето: ночи тёплые, но они кончатся', 'осень: до снега недалеко'][c.s]],
  opts: [
    { id: 'a', label: 'Поставить шалаш у воды', then: 'Будет где спать, сушить рыбу и зимовать.', do: [['alone', 'stan'], ['tire', 'hero', 0.05]], say: '{hero} {you?ставит|ставите} шалаш, {you?роет|роете} яму под огонь и {you?сидит|сидите} рядом до утра. Никто не говорит, что делать. Тихо' },
    { id: 'b', label: 'Идти в «{=gn}» и проситься', then: '{=then}', need: (S, c) => !!c.g, do: [['alone', 'ask']], say: (S, c) => (c.in ? '«{=gn}» открывает ворота. {hero} {you?ночует|ночуете} под крышей и {you?слушает|слушаете}, как за стеной храпят новые соседи' : `Из «{=gn}» отвечают через забор: ${c.no || 'не до вас'}. {hero} {you?возвращается|возвращаетесь} в лес`) },
    { id: 'c', label: 'Идти, куда ведёт дорога', then: 'Спать придётся под ёлкой, зато на дороге люди.', do: [['alone', 'soon', 30], ['tire', 'hero', 0.06]], say: '{hero} {you?идёт|идёте}, пока не темнеет. Впереди чей-то дым' }
  ],
  def: 'a'
});

/* 2. Enough of them for a village */
aloneScene({
  key: 'alone.found', now: 1, days: 6, cool: 150,
  when(S, a) { const A = aloneOn(S, a, 6), l = A && aloneBand(S).filter(m => m.age >= 15); if (!l || l.length < ALONE_BAND) return null; const D = aloneDoor(S, a);
    return { m: (l.find(m => m.id !== a.spouse) || l[0]).id, n: l.length + 1, names: l.map(m => m.name).join(', '), g: D && D.J.ok ? D.g.id : 0, gn: D ? D.g.name : '', then: D ? D.J.plus[0] || '' : '' }; },
  roles: { hero: 'hero', m: (S, c) => c.m },
  title: 'Вас уже {=n}. Может, хватит бродить?',
  why: (S, c) => [`у вашего огня ${c.names}`, '{m} уже чертит палкой, где чей дом', 'пахать и строить можно и вчетвером, просто долго'],
  opts: [
    { id: 'a', label: 'Поставить свою деревню', then: 'Первый год будет трудным: ни домов, ни поля. Зато всё своё.', do: [['alone', 'found'], ['trust', 'm', 'hero', 0.15], ['rep', 'hero', 0.08]], say: (S, c) => `До ночи спорят, как её назвать. Утром она уже есть: «${c.name || 'новая деревня'}». Пока это несколько человек и котёл` },
    { id: 'b', label: 'Проситься всем вместе в «{=gn}»', then: 'Примут: {=then}.', need: (S, c) => !!c.g, do: [['alone', 'join']], say: '«{=gn}» принимает всех. {m} долго не может уснуть под крышей' },
    { id: 'c', label: 'Пожить так ещё', then: 'Ни вождя, ни сборов. Кому-то это может надоесть.', do: [['trust', 'm', 'hero', -0.05]], say: '{m} кивает и подкладывает дров. О деревне больше не говорят. Пока' }
  ],
  def: 'c'
});

/* 3. Hunger */
aloneScene({
  key: 'alone.hunger', cool: 110, now: 1, days: 3,
  when(S, a) { if (!aloneOn(S, a, 15) || a.wealth >= 0.9) return null; const g = aloneNear(S, a).find(q => q.treasury > 25 && q.treasury > q.members.length * 1.5 && aloneFar(a, q) < 650); if (!g) return null;
    return { g: g.id, gn: g.name, L: g.leader, p: clamp(0.35 + 0.35 * a.skill, 0.25, 0.75), n: aloneMouths(S) }; },
  roles: { hero: 'hero', L: (S, c) => c.L },
  title: 'Есть больше нечего',
  why: (S, c) => [c.n > 1 ? `вас ${c.n}, и все смотрят на вас` : 'второй день на грибах и коре', `в «${c.gn}» амбар полон`, 'вождь там {L}, и работники {L.dat} всегда нужны'],
  opts: [
    { id: 'a', label: 'Наняться к {L.dat} на месяц', then: 'Мешки таскать придётся чужие. Один будет ваш.', do: [['alone', 'store', 5], ['tire', 'hero', 0.1], ['trust', 'L', 'hero', 0.12]], say: '{hero} месяц {you?таскает|таскаете} чужие мешки и {you?уходит|уходите} со своим. {L} говорит: «Приходи ещё»' },
    { id: 'b', label: 'Взять мешок из их амбара ночью', then: 'Собаки спят. Кажется.', roll: { or: ['не поймают', 'поймают'], p: (S, c) => c.p, win: [['alone', 'store', 6]], winSay: 'Собака узнаёт {hero.acc} и молчит. Мешок тяжёлый, и это самое приятное в нём', lose: [['rep', 'hero', -0.12], ['trust', 'L', 'hero', -0.35], ['tire', 'hero', 0.12]], loseSay: '{hero.acc|Вас} хватают у самой двери. Мешок остаётся в «{=gn}», имя тоже' } },
    { id: 'c', label: 'Ставить силки и терпеть', then: 'Стыда никакого. Еды, может быть, тоже.', roll: { or: ['что-то попадётся', 'силки останутся пустыми'], p: (S, c, sc, a) => clamp(0.3 + 0.4 * a.skill, 0.2, 0.75), win: [['find', 'hero', 2.2]], winSay: 'На третий день в силке заяц. На пятый — ещё два', lose: [['tire', 'hero', 0.15]], loseSay: 'Зайцы ходят другой дорогой. {hero} {you?ложится|ложитесь} спать, чтобы не думать о еде' } }
  ],
  def: 'c'
});

/* 4. Winter without a roof */
aloneScene({
  key: 'alone.winter', cool: 300, now: 1, days: 4,
  when(S, a) { const A = aloneOn(S, a, 12), s = seasonOf(S.tick, S.climate); if (!A || A.stan || !(s === 0 && seasonTurn(S, S.tick) - S.tick > 25 || s === 3 && seasonTurn(S, S.tick) - S.tick < 25)) return null;
    let h = null, g = null; for (const q of aloneNear(S, a).slice(0, 4)) { h = aloneBy(aloneFolk(S, q, a, m => m.house && m.id !== a.spouse && (m.trust[a.id] || 0) > -0.1), m => (m.trust[a.id] || 0) + (kin(m, a) ? 0.5 : 0)); if (h) { g = q; break; } } if (!h) return null;
    const v = 1 + aloneMouths(S); return { g: g.id, gn: g.name, h: h.id, v, vt: fmtM(v), p: clamp(0.3 + 0.4 * a.energy, 0.2, 0.7) }; },
  roles: { hero: 'hero', h: (S, c) => c.h },
  title: 'Снег ложится, а крыши нет',
  why: (S, c) => ['под ёлкой до весны доживают не все', `{h} из «${c.gn}» {h?пустил|пустила} бы на зиму, если заплатить`, aloneFood(S, S._a.get(S.hero.id))],
  opts: [
    { id: 'a', label: 'Рыть землянку', then: 'Две недели мёрзлой земли. Тёплый угол останется и на следующие зимы.', do: [['alone', 'stan'], ['tire', 'hero', 0.12]], say: 'Земля звенит, как железо. К концу второй недели {hero} {you?спускается|спускаетесь} вниз, {you?закрывает|закрываете} вход шкурой и впервые {you?снимает|снимаете} шапку' },
    { id: 'b', label: 'Зимовать у {h.gen}', then: 'Тепло, люди, разговоры. И все увидят, что вы не чужой человек.', need: (S, c, sc, a) => a.wealth >= c.v, do: [['grain', 'hero', 'h', '=v'], ['trust', 'h', 'hero', 0.2], ['rest', 'hero', 0.15], ['alone', 'host', 'h']], say: '{h} {h?стелет|стелет} у печи. До весны {hero} {you?слушает|слушаете} все сплетни «{=gn}» и {you?начинает|начинаете} в них разбираться' },
    { id: 'c', label: 'Зимовать под ёлкой', then: 'Не стоит ни зёрнышка.', roll: { or: ['зима пройдёт легко', 'мороз доберётся до вас'], p: (S, c) => c.p, win: [['rep', 'hero', 0.03]], winSay: 'Зима выходит мягкой. Весной про {hero.acc} в деревнях говорят: «{hero?Этот|Эта} и в реке не замёрзнет»', lose: [['alone', 'cold', 0.25]], loseSay: 'В самую длинную ночь огонь гаснет. {hero} {hero?доживает|доживает|доживаете} до утра, но пальцы долго не слушаются' } }
  ],
  def: 'a'
});
// spring in the house where he wintered: stay?
aloneScene({
  key: 'alone.host', follow: 1, days: 6,
  when(S, a) { const A = S.hero.alone; if (!A || !A.host || A.host.done || a.group || seasonOf(S.tick, S.climate) === 0 || S.tick - A.host.t < 20) return null; const h = S._a.get(A.host.id), g = h && h.group && S._g.get(h.group); if (!g || !g.home || g.dead) return null;
    const J = asylumJudge(S, a, g, true); return { h: h.id, g: g.id, gn: g.name, p: clamp(0.35 + (J.ok ? 0.35 : 0) + 0.3 * (h.trust[a.id] || 0) + 0.3 * (a.rep || 0), 0.15, 0.93) }; },
  roles: { hero: 'hero', h: (S, c) => c.h },
  prep(S) { S.hero.alone.host.done = 1; return true; },
  title: 'Снег сошёл. {h} спрашивает, куда вы теперь',
  why: (S, c) => ['за зиму вы выучили, у кого в «{=gn}» какая походка', '{h} {h?привык|привыкла} к вам, но ещё одну зиму не {h?обещал|обещала}'],
  opts: [
    { id: 'a', label: 'Просить {h.acc} сказать за вас слово в деревне', then: 'Согласятся — останетесь здесь насовсем.', roll: { or: ['вас оставят', 'вам откажут'], p: (S, c) => c.p, win: [['alone', 'join'], ['trust', 'h', 'hero', 0.1]], winSay: '{h} говорит на сходе одно предложение: «{hero?Он|Она} не храпит». Этого хватает', lose: [], loseSay: '{h} возвращается со схода и молча собирает {hero.dat} хлеб в дорогу' } },
    { id: 'b', label: 'Помочь с пахотой и уйти с зерном', then: 'Расстанетесь друзьями.', do: [['alone', 'store', 3], ['tire', 'hero', 0.08], ['bond', 'h', 'hero', 'friend', 'зимовали под одной крышей', 0.5]], say: 'Последняя борозда выходит ровной. {h} провожает {hero.acc} до леса и ещё стоит там, пока видно' },
    { id: 'c', label: 'Поблагодарить и вернуться к своему огню', then: 'Весна, дорога, никто не зовёт с утра на работу.', do: [['trust', 'h', 'hero', 0.05], ['rest', 'hero', 0.05]], say: '{hero} {you?уходит|уходите} по последнему снегу. Снаружи пахнет землёй и свободой, в основном землёй' }
  ],
  def: 'c'
});

/* 5. The one he left behind */
aloneScene({
  key: 'alone.spouse', cool: 200, days: 12,
  when(S, a) { const A = aloneOn(S, a), sp = A && a.spouse && S._a.get(a.spouse), g = sp && sp.group && S._g.get(sp.group); if (!g || A.free || !g.home || g.dead || unfree(sp) || awayOf(S, sp)) return null;
    const L = S._a.get(g.leader), head = L === sp ? 1 : 0, k = (S.kids || []).filter(q => (q.mo === a.id || q.fa === a.id) && (q.mo === sp.id || q.fa === sp.id)), t = sp.trust[a.id] || 0; if (!L) return null;
    return { sp: sp.id, g: g.id, gn: g.name, head, k: k.length, kn: k[0] ? k[0].name || '' : '', again: (A.came[sp.id] = A.came[sp.id] || 0), p: head ? 0.95 : clamp(0.4 + 0.35 * (L.trust[a.id] || 0) + 0.3 * (a.rep || 0) + 0.25 * t, 0.15, 0.9), q: clamp(0.3 + 0.6 * t - 0.1 * k.length - 0.12 * A.came[sp.id], 0.06, 0.85), L: L.name, Lw: fem(L, 'него', 'неё') }; },
  roles: { hero: 'hero', sp: (S, c) => c.sp },
  prep(S, c) { S.hero.alone.came[c.sp]++; return true; },
  title: (S, c) => (c.again ? '{sp} снова у вашего огня' : '{sp} находит вас по дыму'),
  why: (S, c) => [c.again ? '{sp?муж|жена} садится на то же место и молчит дольше, чем в прошлый раз' : '{sp?муж|жена} не ругается, и от этого тревожнее', c.k ? `дома ${c.k === 1 ? 'ребёнок' : 'дети'}${c.kn ? `, ${c.kn} спрашивает, где вы` : ''}` : 'дом в «{=gn}» всё ещё ваш, просто в нём пусто', c.head ? '{sp?он|она} теперь вождь, так что решать {sp?ему|ей}' : `решать, пустят ли вас назад, будет ${c.L}`],
  opts: [
    { id: 'a', label: 'Вернуться вместе', then: 'Придётся просить {sp?его|её} деревню. И кое-что объяснить дома.', roll: { or: ['вас пустят назад', 'вас не пустят'], p: (S, c) => c.p, win: [['alone', 'join'], ['trust', 'sp', 'hero', 0.15]], winSay: '{hero} {you?идёт|идёте} следом за {sp.ins} до самых ворот. Ворота открывают. Про лес дома больше не говорят', lose: [['trust', 'sp', 'hero', 0.05]], loseSay: 'У ворот {sp.acc} пропускают, а {hero.acc} нет. {sp} долго стоит с той стороны' } },
    { id: 'b', label: 'Позвать {sp.acc} к себе', then: 'Из дома с печью — к костру. Просите многого.', need: (S, c) => !c.head, roll: { or: ['{sp} останется', '{sp} откажется'], p: (S, c) => c.q, win: [['alone', 'take', 'sp']], winSay: '{sp} оглядывает котелок, ёлку и {hero.acc}. «Котелок надо чистить», — говорит {sp?он|она} и остаётся', lose: [['trust', 'sp', 'hero', -0.05]], loseSay: '«{sp?Я женился не на лесе|Я выходила не за лес}», — говорит {sp}' } },
    { id: 'c', label: 'Честно сказать, что назад не собираетесь', then: '{sp} перестанет гадать. И приходить.', do: [['trust', 'sp', 'hero', -0.2], ['alone', 'free']], say: '{sp} кивает, будто это и {sp?пришёл|пришла} услышать. Хлеб, который {sp?принёс|принесла}, оставляет' }
  ],
  def: 'c'
});
sceneVoices('alone.spouse', [{ title: '{sp} приносит чистую рубаху', why: (S, c) => ['рубаха ваша, {sp} её зашил{sp?|а}', c.k ? `про ${c.k === 1 ? 'ребёнка' : 'детей'} рассказывает долго, про себя — два слова` : 'про дом рассказывает долго, про себя — два слова', c.head ? '{sp} там вождь, и вас возьмут, если {sp?он|она} скажет' : `вождь там ${c.L}, просить придётся у {=Lw}`],
  label: { b: '«Оставайся на ночь. И дальше»', c: '«Не носи больше. Я не вернусь»' }, say: { 'a+': 'До дома идут молча, у ворот {sp} берёт {hero.acc} за руку. Так пускают быстрее', 'b+': '{sp} вешает рубаху на ветку, будто это гвоздь у двери. Теперь это дом', 'b-': '«Холодно тут у тебя», — говорит {sp} и уходит, пока светло', c: 'Рубаху {sp} всё-таки оставляет' } }]);

/* 6. Word from the village he left: what is told is what has happened there */
aloneScene({
  key: 'alone.news', who: 'm', cool: 190, days: 12,
  when(S, a) { const A = aloneOn(S, a); if (!A || !A.from || S.tick - A.t < 40) return null; const g = S._g.get(A.from), L = g && !g.dead && g.home && S._a.get(g.leader); if (!L) return null;
    const m = aloneBy(aloneFolk(S, g, a, q => q !== L && q.id !== a.spouse && ((q.trust[a.id] || 0) >= 0.12 || kin(q, a))), q => (q.trust[a.id] || 0) + (kin(q, a) ? 0.4 : 0) - 0.35 * (A.came[q.id] || 0)); if (!m) return null;
    const neu = L.id !== A.L ? 1 : 0, t = m.trust[a.id] || 0, nw = aloneNews(S, a, A, g, m), w = homeWord(a, m), sp = m.spouse && S._a.get(m.spouse);
    return { g: g.id, gn: g.name, L: L.id, m: m.id, neu, n0: nw[0] || 'новостей мало: все живы и спорят о том же', n1: nw[1] || '', again: A.came[m.id] ? 1 : 0, tie: w ? `{m} — ${w}` : kin(m, a) ? '{m} — ваша родня' : '{m} {m?помнит|помнит} вас добром', p: clamp(0.25 + (neu ? 0.35 : 0) + 0.35 * (L.trust[a.id] || 0) + 0.3 * (a.rep || 0) + 0.15 * t, 0.1, 0.85), q: clamp(0.15 + 0.5 * t - 0.4 * (m.trust[L.id] || 0) - (sp && sp.group === g.id ? 0.3 : 0), 0.05, 0.75) }; },
  roles: { hero: 'hero', m: (S, c) => c.m, L: (S, c) => c.L },
  prep(S, c) { const A = S.hero.alone; A.came[c.m] = (A.came[c.m] || 0) + 1; A.seen = aloneSeen(S, A); return true; },
  title: (S, c) => (c.again ? '{m} опять приходит из «{=gn}»' : '{m} из «{=gn}» {m?нашёл|нашла} ваш дым'),
  why: (S, c) => [c.n0, c.n1, c.neu ? 'вождём там теперь {L}' : '{L} всё ещё вождь и делает вид, что вас не было', c.tie].filter(Boolean),
  opts: [
    { id: 'a', label: 'Просить {m.acc} уговорить {L.acc}: вы хотите домой', then: 'Не выйдет — в деревне узнают, что вы просились.', roll: { or: ['вас пустят назад', '{L} откажет'], p: (S, c) => c.p, win: [['alone', 'join'], ['trust', 'm', 'hero', 0.1]], winSay: 'Через пять дней {m} приходит снова: «{L} сказал{L?|а}: пусть идёт». Дома всё на своих местах, только скамья стоит иначе', lose: [['trust', 'L', 'hero', -0.05]], loseSay: '{m} приходит через пять дней и долго говорит о погоде. Значит, нет' } },
    { id: 'b', label: 'Позвать {m.acc} к себе', then: 'Бросить дом ради чужого костра решится не каждый.', roll: { or: ['{m} останется с вами', '{m} не решится'], p: (S, c) => c.q, win: [['alone', 'take', 'm']], winSay: '{m} молчит, потом снимает мешок с плеча: «Я и не разбирал{m?|а}»', lose: [['trust', 'm', 'hero', 0.03]], loseSay: '«У меня там всё, — говорит {m}. — Даже то, чего я не люблю»' } },
    { id: 'c', label: 'Расспросить, накормить и проводить', then: 'О вас не забудут. И будут знать, где вы.', do: [['trust', 'm', 'hero', 0.1]], say: '{m} рассказывает до темноты. На краю леса {m?он оборачивается|она оборачивается} и машет' }
  ],
  def: 'c'
});
sceneVoices('alone.news', [
  { if: (S, c) => !!c.again, title: '«Дым видно с нашего холма», — говорит {m}', why: (S, c) => [c.n0, c.n1, c.neu ? 'правит теперь {L}, и всё по-новому' : 'правит {L}, и всё по-старому', '{m} {m?принёс|принесла} хлеб и делает вид, что просто мимо {m?шёл|шла}'].filter(Boolean),
    label: { a: 'Спросить, нельзя ли вернуться', b: '«Оставайся. Тут хотя бы никто не командует»' }, say: { 'a+': '{m} уходит и возвращается с тремя словами от {L.gen}: «Дверь не заперта»', 'a-': '{L} велел{L?|а} передать, что {L?занят|занята}. Весь год', 'b+': '«Я думал{m?|а}, ты не спросишь», — говорит {m} и ставит свой котелок рядом с {hero?его|её|вашим}', 'b-': '{m} смеётся, потом перестаёт. «Нет, — говорит. — Но спасибо»', c: '{hero} {you?ест|едите} домашний хлеб и {you?слушает|слушаете}. Чужие ссоры издалека почти милые' } },
  { title: '{m} приносит вести из «{=gn}» и просит воды', why: (S, c) => [c.n0, c.n1, 'о вас там говорят, но {m} не сразу признаётся что', c.neu ? 'на месте вождя сидит {L}, и сидит неуверенно' : '{L} о вас не спрашивал{L?|а}, и все это заметили'].filter(Boolean),
    say: { 'a+': '{L} думает неделю и машет рукой: «Пусть. Только без речей». {hero} {you?приходит|приходите} без речей', 'a-': 'Ответ {L.gen} {m} пересказывает своими словами, помягче. Но смысл тот же: нет', c: '{hero} {you?провожает|провожаете} {m.acc} до брода. Обратно идти почему-то дольше' } }
]);

/* 7. One who robs on the roads */
aloneScene({
  key: 'alone.robber', cool: 500, days: 6,
  when(S, a) { if (!aloneOn(S, a) || a.robber) return null; const A = S.hero.alone, m = aloneBy(S.agents.filter(q => q.robber && !q.group && q !== a && q.age >= 18 && !A.with.includes(q.id) && reach(S, a.x, a.y, q.x, q.y)), q => -Math.hypot(q.x - a.x, q.y - a.y)), g = aloneNear(S, a)[0]; if (!m || !g) return null;
    return { m: m.id, g: g.id, gn: g.name, L: g.leader, p: clamp(0.35 + 0.35 * a.energy, 0.25, 0.7), q: clamp(0.25 + 0.5 * (m.trust[a.id] || 0) + 0.3 * (m.coop || 0), 0.12, 0.7) }; },
  roles: { hero: 'hero', m: (S, c) => c.m, L: (S, c) => c.L },
  title: '{m} зовёт вас на большую дорогу',
  why: (S, c) => ['{m} грабит путников и не стесняется', '«Пополам, — говорит. — Делать почти ничего не надо, только стоять»', `{L}, вождь «${c.gn}», много дал{L?|а} бы, чтобы узнать, где {m?он|она} живёт`],
  opts: [
    { id: 'a', label: 'Постоять один раз', then: 'Зерно настоящее. Лица путников тоже.', roll: { or: ['обойдётся', 'кто-то даст сдачи'], p: (S, c) => c.p, win: [['find', 'hero', 5], ['rep', 'hero', -0.15]], winSay: '{hero} {you?стоит|стоите}, {m} говорит, путник отдаёт. Доля честная, если это слово сюда подходит', lose: [['tire', 'hero', 0.25], ['rep', 'hero', -0.12]], loseSay: 'Путник оказывается кузнецом. {m} бежит быстрее, чем {hero}' } },
    { id: 'b', label: 'Рассказать в «{=gn}», где {m?он|она} прячется', then: '{L} будет вам обязан{L?|а}. {m} тоже запомнит.', do: [['trust', 'L', 'hero', 0.3], ['rep', 'hero', 0.06], ['bond', 'm', 'hero', 'enemy', 'выдали меня деревне', 0.6]], say: '{L} слушает и наливает {hero.dat} второй раз. Шалаш находят пустым, но с тёплым котлом' },
    { id: 'c', label: '«Бросай это. Живи с нами»', then: 'Лишние руки. Умелые, хоть и не в том.', roll: { or: ['{m} согласится', '{m} посмеётся'], p: (S, c) => c.q, win: [['alone', 'take', 'm'], ['rep', 'hero', 0.05]], winSay: '{m} кладёт дубину в огонь. Горит она долго и хорошо', lose: [], loseSay: '«И есть твои грибы?» — спрашивает {m} и уходит, насвистывая' } }
  ],
  def: 'c'
});

/* 8. The fire burns on somebody's land */
aloneScene({
  key: 'alone.land', cool: 540, days: 6,
  when(S, a) { if (!aloneOn(S, a) || !S.own) return null; const g = S._g.get(S.own[cellAt(a.x, a.y)]), L = g && g.home && !g.dead && S._a.get(g.leader); if (!L || awayOf(S, L)) return null; const J = asylumJudge(S, a, g, true), n = aloneBand(S).length;
    return { g: g.id, gn: g.name, L: L.id, n, mine: S.hero.alone.from === g.id ? 1 : 0, then: aloneThen(J), p: clamp(0.25 + 0.15 * n + 0.3 * a.energy + 0.3 * (a.rep || 0), 0.15, 0.8) }; },
  roles: { hero: 'hero', L: (S, c) => c.L },
  title: (S, c) => (c.mine ? '«Далеко же вы ушли», — говорит {L}' : '«Это наш лес», — говорит {L}'),
  why: (S, c) => [c.mine ? '{L} — вождь «{=gn}», откуда вы ушли, и с {L?ним|ней} двое с топорами' : '{L} — вождь «{=gn}», и с {L?ним|ней} двое с топорами', 'лес действительно их: зарубки на деревьях старше вас', c.n ? 'ваши люди смотрят на вас' : 'вы тут без своих, и это видно'],
  opts: [
    { id: 'a', label: 'Заплатить за дрова и воду: 2 меры', then: 'Дадут жить спокойно.', need: (S, c, sc, a) => a.wealth >= 2, do: [['grain', 'hero', 'L', 2], ['trust', 'L', 'hero', 0.15]], say: '{L} взвешивает мешок в руке и показывает, где вода чище' },
    { id: 'b', label: '«Лес растёт сам»', then: 'Спорить с вождём у костра удобнее, чем на сходе.', roll: { or: ['{L} отступит', 'вас прогонят'], p: (S, c) => c.p, win: [['rep', 'hero', 0.06], ['trust', 'L', 'hero', -0.08]], winSay: '{L} долго ищет ответ и не находит. Двое с топорами рассматривают ёлку', lose: [['alone', 'unstan'], ['tire', 'hero', 0.1], ['trust', 'L', 'hero', -0.15]], loseSay: 'Огонь заливают. {hero} {you?собирает|собираете} мокрое добро и {you?идёт|идёте} туда, где зарубок нет' } },
    { id: 'c', label: '«Тогда возьмите меня в деревню»', then: '{=then}', do: [['alone', 'ask']], say: (S, c) => (c.in ? '{L} смеётся первый раз за вечер: «Ну, пошли». Так {hero} {you?переезжает|переезжаете} в «{=gn}»' : `{L} качает головой: ${c.no || 'не выйдет'}. Но огонь не гасит`) }
  ],
  def: 'c'
});

/* 9. A cow that is not his */
aloneScene({
  key: 'alone.cow', cool: 620, days: 6,
  when(S, a) { if (!aloneOn(S, a)) return null; for (const g of aloneNear(S, a).slice(0, 3)) { if (aloneFar(a, g) > 420) break; const o = aloneBy(aloneFolk(S, g, a, m => herdOf(m) >= 1 && m.id !== a.spouse), m => herdOf(m)); if (o) return { o: o.id, g: g.id, gn: g.name, p: 0.55 }; } return null; },
  roles: { hero: 'hero', o: (S, c) => c.o },
  title: 'Из тумана выходит корова',
  why: (S, c) => ['на рогах верёвка, на боку метка: корова {o.gen} из «{=gn}»', '{o} ходит по лесу и зовёт её по имени', aloneFood(S, S._a.get(S.hero.id))],
  opts: [
    { id: 'a', label: 'Отвести её к {o.dat}', then: 'Полдня пути с коровой, которая никуда не спешит.', do: [['trust', 'o', 'hero', 0.3], ['rep', 'hero', 0.05], ['tire', 'hero', 0.05]], say: '{o} обнимает корову, потом, подумав, {hero.acc}' },
    { id: 'b', label: 'Съесть', then: '{o} покричит и подумает на волков. Наверное.', roll: { or: ['подумают на волков', 'узнают про вас'], p: (S, c) => c.p, win: [['find', 'hero', 6], ['cull', 'o', 1]], winSay: 'Мяса хватает надолго. Верёвку {hero} {you?сжигает|сжигаете} отдельно', lose: [['find', 'hero', 6], ['cull', 'o', 1], ['rep', 'hero', -0.12], ['bond', 'o', 'hero', 'enemy', 'съели мою корову', 0.6], ['trust', 'o', 'hero', -0.4]], loseSay: '{o} находит в золе колокольчик. Говорить тут не о чем, и {o?он|она} не говорит' } },
    { id: 'c', label: 'Доить, пока хозяин ищет', then: 'Молоко ваше, совесть почти чиста.', do: [['find', 'hero', 1], ['trust', 'o', 'hero', 0.05]], say: '{o} приходит через неделю. Корова сыта, {hero} тоже. Молоко никто не обсуждает' }
  ],
  def: 'c'
});

/* 10. One who has run away from home */
aloneScene({
  key: 'alone.teen', who: 'm', cool: 900, days: 6,
  when(S, a) { if (!aloneOn(S, a)) return null; const A = S.hero.alone; for (const g of aloneNear(S, a).slice(0, 4)) { if (aloneFar(a, g) > 460) break;
      const m = aloneBy(g.members.map(id => S._a.get(id)).filter(q => q && q.age >= 15 && q.age < 18 && !q.spouse && !unfree(q) && !kin(q, a) && !A.met[q.id] && [q.mother, q.father].some(id => { const p = S._a.get(id); return p && p.group === g.id && p.id !== a.id; })), q => q.id); if (!m) continue;
      const p = [m.mother, m.father].map(id => S._a.get(id)).find(q => q && q.group === g.id); return { m: m.id, p: p.id, g: g.id, gn: g.name }; } return null; },
  roles: { hero: 'hero', m: (S, c) => c.m, p: (S, c) => c.p },
  prep(S, c) { S.hero.alone.met[c.m] = S.tick; return true; },
  title: '{m} {m?сбежал|сбежала} из дома и просится жить к вам',
  why: (S, c) => ['{m} из «{=gn}», и лет {m.dat} совсем мало', 'с собой нож, две репы и обида', '{p?отец|мать}, {p}, уже ходит по лесу и зовёт'],
  opts: [
    { id: 'a', label: 'Отвести домой', then: 'Там накричат, потом накормят. {m} на вас обидится.', do: [['trust', 'p', 'hero', 0.3], ['trust', 'm', 'hero', -0.15], ['rep', 'hero', 0.04]], say: '{p} сначала кричит, потом плачет, потом зовёт {hero.acc} к столу. {m} на {hero.acc} не смотрит' },
    { id: 'b', label: 'Оставить у себя', then: 'Ещё одни руки у огня. {p} вам этого не простит.', do: [['alone', 'take', 'm'], ['trust', 'p', 'hero', -0.35], ['rep', 'hero', -0.05]], say: 'К вечеру {m} умеет разводить огонь под дождём. {p} приходит, смотрит издали и молча уходит' },
    { id: 'c', label: '«Днём приходи учиться, ночуй дома»', then: 'Поворчат все трое. И все трое переживут.', do: [['trust', 'm', 'hero', 0.12], ['trust', 'p', 'hero', 0.08], ['tire', 'hero', 0.06]], say: '{m} ходит к {hero.dat} всё лето и носит домой рыбу. {p} берёт рыбу и ничего не говорит' }
  ],
  def: 'c'
});

/* 11. Someone comes to the fire */
aloneScene({
  key: 'alone.meet', who: 'm', cool: 60, days: 8,
  when(S, a) { const A = aloneOn(S, a, S.hero.alone && S.tick - (S.hero.alone.look ?? -1e9) < 150 ? 20 : ALONE_GAP); if (!A) return null; const G = aloneGuest(S, a); if (!G) return null; const m = G.m, g = m.group && S._g.get(m.group), last = (m.bio || []).slice().reverse().find(x => ['quit', 'exiled', 'found'].includes(x[1])), n = aloneBand(S).filter(q => q.age >= 15).length + 1, left = ALONE_BAND - n;
    const w = !G.solo ? `{m} из «${g.name}» и не ладит с вождём, это ${S._a.get(g.leader).name}` : m.robber ? 'о {m.pre} говорят, что {m?он грабил|она грабила} на дорогах' : last && last[1] === 'exiled' ? '{m?его выгнали|её выгнали} из деревни, за что — {m?говорит|говорит} неохотно' : last && last[1] === 'quit' ? '{m?ушёл|ушла} из своей деревни, а дальше ничего не {m?придумал|придумала}' : 'своей деревни у {m.gen} нет';
    const again = S.hero.alone.came[m.id] || S.hero.alone.met[m.id] ? 1 : 0;
    return { m: m.id, again, w: again ? `{m} уже {m?сидел|сидела} у вашего огня. Теперь {m?пришёл|пришла}${!G.solo ? ` из «${g.name}»` : ''} с мешком` : w, left, p: G.solo ? 0.95 : clamp((again ? 0.65 : 0.5) + 0.5 * (m.trust[a.id] || 0) + 0.3 * (a.rep || 0) + 0.3 * m.res, 0.25, 0.88) }; },
  roles: { hero: 'hero', m: (S, c) => c.m },
  prep(S, c) { S.hero.alone.met[c.m] = S.tick; return true; },
  title: (S, c) => (c.again ? '{m} возвращается к вашему огню' : 'К вашему огню выходит {m}'),
  why: (S, c) => [c.w, ['{m?худой и злой|худая и злая}, но сапоги начищены', 'смеётся не к месту, зато часто', 'молчит и смотрит на котёл', 'под мышкой живая курица, и {m} не объясняет'][c.m % 4], aloneFood(S, S._a.get(S.hero.id))],
  opts: [
    { id: 'a', label: 'Позвать с собой', then: (S, c) => (c.left > 0 ? `Ещё один рот и ещё одни руки. Для своей деревни останется найти ${c.left === 1 ? 'одного' : 'двоих'}.` : 'Ещё один рот и ещё одни руки. Этого хватит на свою деревню.'),
      roll: { or: ['{m} согласится', '{m} откажется'], p: (S, c) => c.p, win: [['alone', 'take', 'm']], winSay: '{m} садится к огню и спрашивает, что на ужин. Так и остаётся', lose: [['trust', 'm', 'hero', 0.05]], loseSay: '«Подумаю», — говорит {m} и уходит думать. Следы ведут обратно, откуда {m?пришёл|пришла}' } },
    { id: 'b', label: 'Накормить и отпустить: 1 мера', then: 'Сытый человек помнит, кто его накормил.', need: (S, c, sc, a) => a.wealth >= 1.2, do: [['grain', 'hero', 'm', 1], ['trust', 'm', 'hero', 0.2], ['bond', 'm', 'hero', 'debt', 'накормили меня у костра, когда было нечего есть', 0.45], ['rep', 'hero', 0.02]], say: '{m} ест молча, потом говорит, где видел{m?|а} хорошую воду. Утром {m?его|её} уже нет' },
    { id: 'c', label: '«Иди своей дорогой»', then: 'Зато котёл весь ваш.', do: [['trust', 'm', 'hero', -0.1]], say: '{m} пожимает плечами и уходит. {hero} ещё долго {you?слышит|слышите} шаги: дорога-то тут одна' }
  ],
  def: 'c'
});
sceneVoices('alone.meet', [
  { title: (S, c) => (c.again ? '{m} снова здесь и садится без приглашения' : '{m} стоит там, куда не достаёт свет костра'), why: (S, c) => [c.w, ['на щеке свежая царапина', 'в руках шапка, и {m} её мнёт', 'пахнет от {m.gen} дождём и луком', 'здоровается почему-то с котлом'][(c.m >> 2) % 4], aloneFood(S, S._a.get(S.hero.id))],
    label: { a: '«Садись, места хватит всем»', c: '«Здесь занято»' }, say: { 'a+': '{m} подходит и садится с той стороны, где дым. К утру за огнём уже спорят, кто храпел', 'a-': '{m} греет руки, благодарит и уходит. Не все, кто замёрз, ищут дом', b: '{m} съедает всё и вылизывает ложку. «Я запомню», — говорит, и похоже, что правда', c: '{m} отступает в темноту. Темнота {m?его|её} принимает, как всех' } },
  { title: (S, c) => (c.again ? 'Через кусты ломится {m}: дорогу {m?он|она} уже знает' : 'Через кусты кто-то ломится. Это {m}'), why: (S, c) => [c.w, ['говорит, что {m?шёл|шла} на запах каши', 'говорит, что просто гуляет, ночью, в лесу', 'первым делом спрашивает, есть ли соль', 'умеет петь, о чём сразу предупреждает'][(c.m >> 1) % 4], aloneFood(S, S._a.get(S.hero.id))],
    label: { b: 'Дать каши на дорогу: 1 мера' }, say: { 'a+': '{m} приносит из темноты мешок, который там {m?спрятал|спрятала}. Значит, знал{m?|а}, что позовут', 'a-': '«У вас весело, — говорит {m}, — но меня репа ждёт»', b: '{m} уходит сытым шагом. Каша кончилась, зато есть кому о ней рассказать', c: '{m} ломится через кусты обратно. Обижается {m?он|она} тоже громко' } }
]);

/* 12. A cart on the road */
aloneScene({
  key: 'alone.cart', who: 't', cool: 260, days: 5,
  when(S, a) { if (!aloneOn(S, a)) return null; let best = null, bd = 420;
    for (const w of S.ways || []) { if (w.kind !== 'trade') continue; const p = S._g.get(w.a), q = S._g.get(w.b); if (!p || !q || !p.home || !q.home || p.dead || q.dead) continue; const pts = wayPts(w), m = pts[Math.floor(pts.length / 2)], d = m ? Math.hypot(m.x - a.x, m.y - a.y) : 1e9; if (d < bd && reach(S, a.x, a.y, m.x, m.y)) { bd = d; best = [p, q]; } } if (!best) return null;
    const A = S.hero.alone, [p, q] = best, t = aloneBy(aloneFolk(S, p, a, m => m.id !== p.leader && m.id !== a.spouse && m.wealth > 2), m => m.wealth - 100 * (A.came[m.id] || 0)); if (!t) return null; const J = asylumJudge(S, a, q, true);
    return { t: t.id, from: p.name, g: q.id, gn: q.name, p1: clamp(0.5 + 0.35 * a.skill, 0.4, 0.9), p2: clamp((J.ok ? 0.75 : 0.35) + 0.4 * (a.rep || 0) - (exiledBy(S, a, q.id) ? 0.25 : 0), 0.08, 0.92), p3: clamp(0.2 + 0.3 * a.energy + 0.08 * aloneBand(S).length, 0.15, 0.7) }; },
  roles: { hero: 'hero', t: (S, c) => c.t },
  prep(S, c) { const A = S.hero.alone; A.came[c.t] = (A.came[c.t] || 0) + 1; return true; },
  title: '{t} везёт зерно в «{=gn}» и боится леса',
  why: (S, c) => [`{t?сам|сама} из «${c.from}», дороги не {t?знает|знает}`, 'на возу мешки и горшки', '{t?заметил вас первым|заметила вас первой} и на всякий случай улыбается'],
  opts: [
    { id: 'a', label: 'Провести обоз за две меры зерна', then: 'Лес вы знаете. Броды — не очень.', roll: { or: ['обоз дойдёт целым', 'воз застрянет'], p: (S, c) => c.p1, win: [['find', 'hero', 2], ['trust', 't', 'hero', 0.2], ['rep', 'hero', 0.03]], winSay: 'Обоз доходит целым. {t} отсыпает две меры и рассказывает про {hero.acc} на каждом дворе', lose: [['tire', 'hero', 0.12], ['trust', 't', 'hero', -0.05]], loseSay: 'Воз садится в брод по самую ось. {hero} {you?стоит|стоите} по пояс в воде и {you?слушает|слушаете}, что {t} думает о проводниках' } },
    { id: 'b', label: 'Ехать с {t.ins} в «{=gn}» насовсем', then: '{t} скажет там за вас слово.', roll: { or: ['вас там примут', 'вас не пустят'], p: (S, c) => c.p2, win: [['alone', 'join'], ['trust', 't', 'hero', 0.1]], winSay: '{t} говорит у ворот: «Со мной». Этого в «{=gn}» хватает', lose: [], loseSay: 'У ворот «{=gn}» обоз пропускают, а {hero.acc} нет. {t} разводит руками' } },
    { id: 'c', label: 'Выйти из кустов с топором', then: 'Пять мер разом. И слава, от которой не отмыться.', roll: { or: ['{t} отдаст всё', '{t} отобьётся'], p: (S, c) => c.p3, win: [['grain', 't', 'hero', 5], ['rep', 'hero', -0.18], ['bond', 't', 'hero', 'enemy', 'ограбили меня на лесной дороге', 0.7], ['trust', 't', 'hero', -0.6]], winSay: '{t} отдаёт всё, не дожидаясь слов. У {hero.gen} руки трясутся дольше, чем у {t?него|неё}', lose: [['tire', 'hero', 0.3], ['rep', 'hero', -0.15], ['trust', 't', 'hero', -0.5]], loseSay: '{t} бьёт вожжами раньше, чем {hero} {you?успевает|успеваете} открыть рот. Оглобля тяжёлая' } }
  ],
  def: 'a'
});
sceneVoices('alone.cart', [
  { title: 'На дороге скрипит воз: {t} едет в «{=gn}»', why: (S, c) => [`за спиной у {t.gen} «${c.from}», впереди незнакомый лес`, 'одно колесо вот-вот отвалится', '{t} спрашивает, не видели ли вы здесь разбойников, и смотрит на ваш топор'],
    label: { a: 'Починить колесо и проводить: две меры', c: '«Видел. Один стоит перед тобой»' }, say: { 'a+': 'Колесо держится до самых ворот и отваливается уже там. {t} платит сверху улыбкой', 'a-': 'Колесо отваливается на середине брода. {t} смотрит, как мешки пьют воду', 'b+': '{hero} {you?въезжает|въезжаете} в «{=gn}» на возу, как важный гость. Слезать не хочется', 'c-': '{t} не верит. И зря берётся за кнут: точнее, зря для {hero.gen}' } }
]);
sceneVoices('alone.cart', [
  { title: '{t} останавливает воз и кричит: «Эй, живой кто есть?»', why: (S, c) => [`везёт зерно из «${c.from}» в «${c.gn}»`, 'кричать в лесу страшно, не кричать ещё страшнее', 'лошадь уже видит вас и не против'],
    label: { a: '«Есть. Две меры, и дойдёшь живым»', c: 'Ответить свистом и выйти с топором' }, say: { 'a+': '{t} всю дорогу рассказывает о своей тёще. {hero} честно {hero?заработал|заработала|заработали} эти две меры', 'a-': '{hero} {you?ведёт|ведёте} короткой дорогой. Короткая дорога кончается болотом', 'b-': '{t} сдаёт мешки, а про {hero.acc} забывает. Или делает вид' } }
]);

/* 13. Two at one fire */
aloneScene({
  key: 'alone.spat', who: 'p', cool: 240, days: 4,
  when(S, a) { if (!aloneOn(S, a, 25)) return null; const l = aloneBand(S).filter(m => m.age >= 16 && m.id !== a.spouse).sort((x, y) => x.id - y.id); if (l.length < 2) return null; return { p: l[0].id, q: l[1].id, w: dramaPick(S, 'alone:spat', ['кому спать у входа', 'кто съел последнюю рыбу', 'чья очередь идти за водой', 'кто из них храпит']) }; },
  roles: { hero: 'hero', p: (S, c) => c.p, q: (S, c) => c.q },
  title: '{p} и {q} спорят, {=w}',
  why: () => ['спорят третий вечер', 'оба ждут, что скажете вы'],
  opts: [
    { id: 'a', label: 'Встать за {p.acc}', then: '{p} запомнит. {q} тоже.', do: [['trust', 'p', 'hero', 0.15], ['trust', 'q', 'hero', -0.12]], say: '{q} перетаскивает шкуру на другой край стана. Ненадолго' },
    { id: 'b', label: 'Сделать самому и закрыть спор', then: 'Спать у входа, идти за водой, есть меньше. Зато тихо.', do: [['trust', 'p', 'hero', 0.08], ['trust', 'q', 'hero', 0.08], ['tire', 'hero', 0.06]], say: 'Спор кончается: спорить с тем, кто уже встал, не о чем' },
    { id: 'c', label: 'Не вмешиваться', then: 'Сами разберутся. Как-нибудь.', roll: { or: ['помирятся', 'кто-то уйдёт'], p: 0.6, win: [['trust', 'p', 'q', 0.1], ['trust', 'q', 'p', 0.1]], winSay: 'К утру {p} и {q} смеются над чем-то своим', lose: [['alone', 'lose', 'q']], loseSay: 'Утром место {q.gen} пустое. Рыба цела' } }
  ],
  def: 'b'
});

/* 14. Wolves by the fire */
aloneScene({
  key: 'alone.wolf', faces: 1, cool: 430, now: 1, days: 2,
  when(S, a) { if (!aloneOn(S, a) || ![0, 3].includes(seasonOf(S.tick, S.climate))) return null; const n = aloneBand(S).length; return { n, again: S.hero.alone.wolves || 0, p: clamp(0.25 + 0.35 * a.energy + 0.12 * n, 0.2, 0.85) }; },
  prep(S) { S.hero.alone.wolves = 1; return true; },
  roles: { hero: 'hero' },
  title: 'За огнём стоят волки',
  why: (S, c) => ['сначала были глаза, теперь слышно дыхание', c.n ? `вас ${c.n + 1}, и дров до утра не хватит` : 'дров до утра не хватит', aloneFood(S, S._a.get(S.hero.id))],
  opts: [
    { id: 'a', label: 'Бросить им еду: 1 мера', then: 'Уйдут сытыми. Могут вернуться за добавкой.', need: (S, c, sc, a) => a.wealth >= 1, do: [['spend', 'hero', 1]], say: 'Волки едят быстро и уходят, не попрощавшись' },
    { id: 'b', label: 'Стоять с головнёй до рассвета', then: 'Никто не пострадает. Спать будете днём.', do: [['tire', 'hero', 0.1]], say: 'К рассвету головня короче ладони. Волков нет, и {hero} не {you?помнит|помните}, когда они ушли' },
    { id: 'c', label: 'Пойти прямо на них', then: 'Шкура стоит две меры зерна. Рука дороже.', roll: { or: ['добудете шкуру', 'волк порвёт руку'], p: (S, c) => c.p, win: [['find', 'hero', 2], ['rep', 'hero', 0.05]], winSay: 'Вожак не ждал такого. Шкура у {hero.gen}, а рассказ пойдёт по деревням сам', lose: [['tire', 'hero', 0.28]], loseSay: 'Волк быстрее. {hero} {you?отбивается|отбиваетесь}, но рука заживать будет до весны' } }
  ],
  def: 'b'
});
sceneVoices('alone.wolf', [{ if: (S, c) => !!c.again, title: 'Волки пришли. Кажется, те же самые', why: (S, c) => ['стоят там же, где в прошлый раз, и ведут себя как соседи', c.n ? `вас ${c.n + 1}, их больше` : 'вы без своих, а их много', aloneFood(S, S._a.get(S.hero.id))],
  say: { a: 'Старый волк берёт еду последним. {hero} {you?ловит|ловите} себя на том, что {you?дал|дали} ему имя', b: 'Ночь длинная. Под утро {hero} и волки зевают по очереди', 'c+': 'Стая уходит без вожака. Шкура тёплая, и радости в ней меньше, чем {you?думалось|думалось}', 'c-': 'Стая помнит {hero.acc} с прошлого раза и на этот раз не ждёт. Рука цела, но надолго не годится' } }]);

/* 15. The weather takes the roof */
aloneScene({
  key: 'alone.storm', cool: 560, days: 5,
  when(S, a) { const A = aloneOn(S, a); if (!A || !A.stan || a.guide || S.tick - A.t < 100) return null; let h = null, g = null; for (const q of aloneNear(S, a).slice(0, 3)) { h = aloneBy(aloneFolk(S, q, a, m => (m.trust[a.id] || 0) > 0.05), m => (m.trust[a.id] || 0)); if (h) { g = q; break; } } if (!h) return null;
    return { h: h.id, gn: g.name, s: seasonOf(S.tick, S.climate), p: clamp(0.35 + 0.6 * (h.trust[a.id] || 0) + 0.2 * (a.rep || 0), 0.2, 0.9) }; },
  roles: { hero: 'hero', h: (S, c) => c.h },
  title: (S, c) => ['Крыша провалилась под снегом', 'Река вышла и зашла к вам', 'Гроза разобрала вашу крышу', 'Ветер унёс вашу крышу'][c.s],
  why: (S, c) => ['сухого места осталось на одну ногу', `ближе всех к вам {h} из «${c.gn}», и руки у {h?него|неё} есть`],
  opts: [
    { id: 'a', label: 'Чинить без чужой помощи', then: 'Неделя работы под открытым небом.', do: [['tire', 'hero', 0.14]], say: 'Новая крыша выходит кривой, зато {hero} {you?знает|знаете} в ней каждую ветку' },
    { id: 'b', label: 'Позвать на помощь {h.acc}', then: 'Просить труднее, чем строить. Но быстрее.', roll: { or: ['{h} придёт', '{h} не придёт'], p: (S, c) => c.p, win: [['trust', 'h', 'hero', 0.12]], winSay: '{h} приходит с топором и пирогом. К вечеру крыша лучше прежней', lose: [['alone', 'unstan'], ['trust', 'h', 'hero', -0.03]], loseSay: '{h} обещает зайти завтра. Дождь заходит сегодня' } },
    { id: 'c', label: 'Значит, пора дальше', then: 'Здесь вас больше ничего не держит.', do: [['alone', 'unstan'], ['alone', 'soon', 35]], say: '{hero} {you?уходит|уходите} налегке. Шалаш ещё немного стоит без крыши, потом ложится' }
  ],
  def: 'a'
});
sceneVoices('alone.storm', [{ title: (S, c) => 'Крыши больше нет. Стены думают', why: (S, c) => [['снег лёг на неё за одну ночь', 'весенняя вода подмыла столбы', 'гроза прошла прямо по вам', 'осенний ветер забрал всё, что плохо привязано'][c.s], `в «${c.gn}» живёт {h}, и топор у {h?него|неё} острый`],
  say: { a: 'К пятому дню {hero} {you?строит|строите} уже не хуже плотника, просто медленнее', 'b+': '{h} молча чинит, молча ест и уходит. «Лесу привет», — говорит уже издалека', 'b-': '{h} занят{h?|а}: свою крышу тоже чинит', c: '{hero} {you?забирает|забираете} котёл и топор. Остальное пусть достраивает лес' } }]);

/* 16. A village where nobody lives any more */
aloneScene({
  key: 'alone.ruin', faces: 1, cool: 420, days: 8,
  when(S, a) { const A = aloneOn(S, a); if (!A) return null; const r = (S.ruins || []).filter(q => q.houses && q.houses.length > 1 && !A.ruins[`${q.t}:${q.name}`] && Math.hypot(q.x - a.x, q.y - a.y) < 460 && reach(S, a.x, a.y, q.x, q.y)).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y))[0]; if (!r) return null;
    return { k: `${r.t}:${r.name}`, rx: r.x, ry: r.y, nm: r.name, ago: aloneSpan(S.tick - r.t), hs: r.houses.length, mine: A.name === r.name ? 1 : 0, stan: A.stan, p: clamp(0.3 + 0.25 * a.skill + 0.2 * Math.max(0, 1 - (S.tick - r.t) / 3600), 0.2, 0.75) }; },
  roles: { hero: 'hero' },
  prep(S, c) { S.hero.alone.ruins[c.k] = 1; return true; },
  title: 'Пустая деревня: это была «{=nm}»',
  why: (S, c) => [c.mine ? 'когда-то вы жили здесь, и ноги сами идут к вашему дому' : `людей здесь нет уже ${c.ago}`, `домов ${c.hs}, двери открыты, на одной ещё висит чей-то пояс`, 'трава на улице выше колена'],
  opts: [
    { id: 'a', label: 'Поискать, что оставили', then: 'Уходя, люди всегда что-нибудь забывают.', roll: { or: ['что-нибудь найдёте', 'здесь уже искали'], p: (S, c) => c.p, win: [['find', 'hero', 4]], winSay: 'Под полом третьего дома стоит горшок с зерном, накрытый детской миской. {hero} {you?берёт|берёте} зерно и {you?ставит|ставите} миску обратно', lose: [['tire', 'hero', 0.05]], loseSay: 'Все горшки пусты. Здесь искали и до {hero.gen}, и искали аккуратнее' } },
    { id: 'b', label: 'Поселиться в целом доме', then: 'Крыша есть. Соседей нет, и это слышно.', need: (S, c) => !c.stan, do: [['alone', 'stan'], ['tire', 'hero', 0.03]], say: '{hero} {you?выбирает|выбираете} дом, где печь цела. Ночью скрипит соседняя дверь. Утром {hero} её {you?подпирает|подпираете}' },
    { id: 'c', label: 'Посидеть на крыльце и уйти', then: 'Брать отсюда ничего не хочется.', do: [['rest', 'hero', 0.08]], say: '{hero} {you?сидит|сидите}, пока не садится солнце, и {you?закрывает|закрываете} за собой калитку. Забора вокруг неё уже нет' }
  ],
  def: 'c'
});

/* 17. What is told of him */
aloneScene({
  key: 'alone.tale', cool: 800, days: 8,
  when(S, a) { const A = aloneOn(S, a); if (!A || S.tick - A.t < 200) return null; for (const g of aloneNear(S, a).slice(0, 3)) { if (aloneFar(a, g) > 520) break; const m = aloneBy(aloneFolk(S, g, a, q => q.id !== a.spouse && !A.came[q.id]), q => -Math.abs(q.trust[a.id] || 0)); if (m) return { m: m.id, g: g.id, gn: g.name, w: ['едите сырую рыбу и видите в темноте', 'понимаете медведей, а они вас', 'закопали клад и сторожите его', 'прокляты и потому не мёрзнете'][Math.floor(dramaRoll(S, 'alone:tale') * 4)], p: clamp(0.45 + 0.4 * (a.rep || 0) + 0.2 * a.energy, 0.2, 0.85) }; } return null; },
  roles: { hero: 'hero', m: (S, c) => c.m },
  title: '{m} {m?пришёл|пришла} посмотреть, правда ли это вы',
  why: (S, c) => [`в «${c.gn}» рассказывают, что вы ${c.w}`, '{m} {m?поспорил|поспорила} на миску каши, что подойдёт к вам близко', 'за кустом хихикают ещё двое'],
  opts: [
    { id: 'a', label: 'Подтвердить всё', then: 'Страшно интересно. И просто страшно.', roll: { or: ['поверят и полюбят', 'поверят и испугаются'], p: (S, c) => c.p, win: [['rep', 'hero', 0.08], ['trust', 'm', 'hero', 0.12]], winSay: '{m} выигрывает миску каши. Через неделю под {hero?его|её|вашей} ёлкой кто-то оставляет пирог', lose: [['rep', 'hero', -0.08]], loseSay: '{m} бледнеет и пятится. Теперь дорогу к {hero.dat} обходят, а детей {hero.ins} пугают' } },
    { id: 'b', label: 'Позвать к огню всех троих и показать, что вы человек', then: 'Уйдёт еда. Зато будет кому поздороваться.', need: (S, c, sc, a) => a.wealth >= 1, do: [['spend', 'hero', 1], ['trust', 'm', 'hero', 0.2], ['rep', 'hero', 0.04]], say: 'К полуночи {m} уже спорит с {hero.ins} о грибах. Остальные двое спят. Легенда кончилась, началось знакомство' },
    { id: 'c', label: 'Зарычать', then: 'Дёшево и весело.', do: [['trust', 'm', 'hero', -0.08], ['rest', 'hero', 0.04]], say: 'Трое бегут до самой «{=gn}», {hero} {you?смеётся|смеётесь} до утра. Давно так не {hero?смеялся|смеялась|смеялись}' }
  ],
  def: 'c'
});

/* 18. A quiet evening: what is all this for */
aloneScene({
  key: 'alone.quiet', faces: 1, cool: 240, days: 10,
  when(S, a) { const A = aloneOn(S, a, 60); if (!A || S.tick - A.t < 110) return null; const D = aloneDoor(S, a); if (!D) return null; const n = aloneBand(S).filter(m => m.age >= 15).length; return { g: D.g.id, gn: D.g.name, then: aloneThen(D.J), d: S.tick - A.t, stan: A.stan ? 1 : 0, left: Math.max(1, ALONE_BAND - n) }; },
  roles: { hero: 'hero' },
  title: 'Тихий вечер. Куда дальше?',
  why: (S, c) => [`вы живёте без деревни ${aloneSpan(c.d)}`, c.stan ? 'от шалаша к воде уже есть тропинка, и протоптали её вы' : 'за это время вы нигде не спали дважды', 'слышно, как в «{=gn}» лают собаки'],
  opts: [
    { id: 'a', label: 'Пойти к «{=gn}» и проситься', then: '{=then}', do: [['alone', 'ask']], say: (S, c) => (c.in ? '«{=gn}» принимает {hero.acc}. Первые дни {hero} {you?просыпается|просыпаетесь} от того, что слишком тепло' : `В «{=gn}» качают головой: ${c.no || 'не до вас'}. Обратно идти почему-то легче`) },
    { id: 'b', label: 'Идти искать людей', then: (S, c) => `Для своей деревни вам нужно ещё ${c.left === 1 ? 'одного человека' : c.left === 2 ? 'двоих' : 'троих'}.`, do: [['alone', 'soon', 35], ['tire', 'hero', 0.05]], say: (S, c) => (c.near ? '{hero} {you?идёт|идёте} туда, где вечером был чужой дым' : '{hero} {you?идёт|идёте} три дня и {you?возвращается|возвращаетесь}. Людей тут мало, и все заняты') },
    { id: 'c', label: 'Остаться: здесь хорошо', then: 'Никто не зовёт, никто не гонит.', do: [['rest', 'hero', 0.15]], say: '{hero} {you?слушает|слушаете} воду. Никто ничего не хочет, и это редкость' }
  ],
  def: 'c'
});
sceneVoices('alone.quiet', [
  { title: 'Третий день дождь. Есть время подумать', why: (S, c) => [`без деревни вы уже ${aloneSpan(c.d)}`, 'все дела переделаны, кроме одного: решить, чего вы хотите', 'ближе всех «{=gn}», до неё полдня'],
    say: { a: (S, c) => (c.in ? '{hero} {you?стучит|стучите} в ворота «{=gn}» мокрым кулаком. Открывают: в дождь отказывать неловко' : `В «{=gn}» выслушивают и отвечают: ${c.no || 'не до вас'}. Зато дождь кончился`), b: (S, c) => (c.near ? 'Дождь кончается на середине пути. {hero} {you?разводит|разводите} огонь там, где ходят люди' : 'Дождь идёт вместе с {hero.ins}. Людей не видно: умные сидят дома'), c: '{hero} {you?чинит|чините} сапоги, {you?варит|варите} уху и {you?понимает|понимаете}, что день был хороший' } }
]);
