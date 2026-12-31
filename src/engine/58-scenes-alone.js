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
  key: 'alone.cow', cool: 1440, days: 6,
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
  key: 'alone.teen', who: 'm', cool: 1800, days: 6,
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
// On one island in fifty-six such evenings the same three people came «again» with the same bag (docs/playtest/midgame-diag.md).
// Now everyone has a reason of his own, and it is true of him: he is hungry, driven out, has buried his wife, hides from a
// debt. The same reason is not heard for years; whoever was sent away does not come again, whoever was fed comes once more
// and not empty-handed. And where nobody is asked to sit down, people come seldom.
const MEET_SAY = 360 * 5, MEET_PLAIN = 360 * 3, MEET_GAP = 150; // the rest of one reason; of a guest with none; days between two guests, while he is not looking for people himself
const meetBook = S => S.hero.meets || (S.hero.meets = {});
const meetOwes = (S, m) => (S.oaths || []).some(o => o.by === m.id && o.st === 'open' && (o.k === 'grain' || o.k === 'vow' && o.what.do === 'grain'));
const meetOut = m => { const l = (m.bio || []).slice().reverse().find(x => ['quit', 'exiled', 'found'].includes(x[1])); return !!l && l[1] === 'exiled'; };
const MEET = {
  fed: { on: (S, a, m, g, A) => A.fed && A.fed[m.id] && m.wealth >= 1.5, w: 'прошлую миску каши {m} не {m?забыл|забыла}', d: 'в мешке рыба, и пахнет она уже давно', title: '{m} возвращается к вашему огню, и не с пустыми руками',
    W: '{m} высыпает рыбу в ваш котёл и остаётся. Котёл теперь общий', L: 'Рыбу {m} отдаёт, а {m?сам|сама} уходит: дома тоже кто-то ждёт каши', B: '{m} отдаёт рыбу и уходит лёгким шагом. Вы в расчёте, и обоим немного жаль', C: '{m} кладёт рыбу на пень и уходит. Рыба остаётся. Неловкость тоже' },
  think: { on: (S, a, m, g, A) => A.think && A.think[m.id], add: 0.25, w: 'в прошлый раз {m} {m?обещал|обещала} подумать', d: 'мешок собран давно: верёвка успела истрепаться', title: '{m?Подумал|Подумала} и {m?пришёл|пришла}: {m} стоит у огня с мешком',
    W: 'Мешок ставят у огня. В нём одна рубаха и очень много соли', L: 'Мешок {m} всё-таки уносит. Думать, оказывается, можно ещё', B: '{m} ест молча и мешка с колен не снимает', C: '«Надо было не думать», — говорит {m} и вскидывает мешок на плечо' },
  robber: { on: (S, a, m) => !!m.robber, w: 'о {m.pre} говорят, что {m?он грабил|она грабила} на дорогах', d: 'дубина чистая. Это {m} показывает первым делом', title: '{m} выходит к огню с дубиной и садится. Дубину кладёт рядом',
    W: 'Дубину {m} отдаёт на растопку. Горит она долго: хорошее было дерево', L: '«Тихо у вас, — говорит {m}. — Не привыкну». И уходит, дубину на плечо', B: '{m} ест, благодарит и советует, по какой дороге завтра лучше не ходить', C: '{m} кивает и берёт дубину. Потом, к счастью, просто уходит' },
  exiled: { on: (S, a, m) => meetOut(m) && !m.robber, w: 'за что {m?выгнали его|выгнали её}, {m} рассказывает каждый раз по-разному', d: 'сапоги надеты второпях, и оба левые', title: '{m} просит места у огня: из деревни {m?его|её} выгнали',
    W: '{m} до утра рассказывает, кто там на самом деле виноват. Завтра расскажет ещё раз', L: '«Выгонят и отсюда», — решает {m} и уходит {m?сам|сама}, пока не попросили', B: 'Поев, {m} добреет и признаётся: выгнали за дело. За какое, не говорит', C: '«И тут то же самое», — говорит {m}. Видно, не впервой' },
  quarrel: { on: (S, a, m, g) => !!g && (m.trust[g.leader] || 0) < -0.05, title: '{m?Ушёл|Ушла} от вождя посреди ужина: {m} у вашего огня', d: 'ложку {m} так и {m?унёс|унесла} с собой',
    W: '{m} втыкает ложку в ваш котёл. Теперь это и {m?его|её} котёл тоже', L: 'К утру злость проходит. «Ладно, — говорит {m}, — вождь тоже человек». И идёт мириться', B: '{m} ест и ругает вождя, ест и ругает. Сытому ругаться труднее, и {m} идёт домой', C: '{m} уходит ругаться дальше. В лесу хорошее эхо' },
  widow: { on: (S, a, m) => m.widowT != null && S.tick - m.widowT < 1080 && !m.spouse, w: '{m} недавно {m?овдовел|овдовела}', d: 'за поясом две ложки, и достаёт {m?он|она} всегда обе', title: '{m} не может сидеть дома: там теперь слишком тихо',
    W: 'Вторую ложку {m} кладёт вам. Больше об этом не говорят', L: 'Под утро {m} встаёт: дома собака, и ждёт она двоих', B: '{m} ест медленно и просит рассказать что-нибудь. Всё равно что', C: '{m} кивает. В лесу тоже тихо, но хотя бы иначе' },
  debt: { on: (S, a, m) => meetOwes(S, m), w: '{m} {m?обещал|обещала} людям больше зерна, чем {m?собрал|собрала}', d: 'садится спиной к огню, лицом к дороге', title: '{m} прячется от долга и {m?выбрал|выбрала} ваш костёр',
    W: '«Если спросят, меня тут нет», — говорит {m} и остаётся. Никто не спрашивает', L: '{m} слышит шаги на дороге и исчезает. Это была белка', B: '{m} ест быстро. «За мной не пропадёт», — говорит. Именно поэтому {m} здесь', C: '{m} уходит прятаться дальше. Прятаться {m?он|она} не умеет: видно ещё долго' },
  mate: { on: (S, a, m) => !a.spouse && !m.spouse && a.sex !== m.sex && a.age >= 18 && m.age >= 18 && Math.abs(a.age - m.age) < 12 && !kin(a, m) && (m.trust[a.id] || 0) >= 0, w: '{m} {m?не женат|не замужем} и, кажется, никуда не спешит', d: 'в волосах листья, зато рубаха праздничная', title: '{m} идёт мимо второй вечер подряд. Мимо чего, непонятно: тут только вы',
    W: '{m} помогает чистить рыбу. Потом помогает дальше', L: '«Мне пора», — говорит {m} и ещё час не уходит. Потом всё-таки уходит', B: '{m} ест и смотрит поверх миски. Каша кончается раньше, чем взгляды', C: '{m} уходит. Третьего вечера не будет' },
  young: { on: (S, a, m) => m.age < 23, w: (S, m) => `{m}, ${yrsOld(m)}, дальше своей реки ещё не {m?ходил|ходила}`, d: 'в мешке пирог из дома, уже откушенный', title: '{m} {m?ушёл|ушла} посмотреть мир. Мир пока начинается с вашего костра',
    W: '{m} спрашивает обо всём подряд, даже у котла. И остаётся: вопросы ещё не кончились', L: '«Спасибо, — говорит {m}. — А дальше что?» И идёт смотреть, что дальше', B: '{m} доедает кашу, отдаёт вам полпирога и идёт дальше. Мир большой, пирог маленький', C: '{m} идёт дальше. Первое впечатление о мире у {m.gen} теперь есть' },
  old: { on: (S, a, m) => m.age >= 50, w: (S, m) => `{m}, ${yrsOld(m)}, и домой {m?его|её} никто не торопит`, d: 'палка в руках отполирована до блеска', title: '{m} садится у огня без спроса: ноги дальше не идут',
    W: '{m} остаётся и первым делом перекладывает ваш костёр. Так он и правда лучше горит', L: 'Отдохнув, {m} встаёт: у чужого огня хорошо, пока не пошлют за дровами', B: 'За кашу {m} платит историей. История длиннее каши', C: '{m} встаёт не сразу. Приходится ещё немного помолчать вместе' },
  master: { on: (S, a, m) => !!m.master && !!TITLE[m.master], w: (S, m) => `на острове {m?его|её} знают: ${TITLE[m.master]}`, d: 'с котлом {m} разговаривает, с вами пока нет', title: '{m} чинит ваш котёл, ещё не поздоровавшись',
    W: '{m} остаётся и за неделю переделывает всё, чем вы гордились', L: 'Котёл цел. {m} уходит туда, где дыр больше', B: '{m} берёт кашу как плату и заодно пробует, не течёт ли', C: '{m} вешает ваш котёл обратно, дырой к вам, и уходит' },
  hungry: { on: (S, a, m) => m.wealth < 0.6, w: 'у {m.gen} третий день ни крошки', d: 'здоровается {m} почему-то с котлом', title: '{m} идёт на запах каши и приходит к вам',
    W: '{m} ест и остаётся. Котёл теперь пустеет вдвое быстрее', L: '«Вас и без меня много», — говорит {m}, глядя в котёл. То есть каши мало', B: '{m} съедает всё и вылизывает ложку. «Я запомню», — говорит, и похоже, что правда', C: '{m} отступает в темноту и ещё долго стоит там, где пахнет' },
  faith: { on: (S, a, m) => !!m.faith && !!a.faith && m.faith !== a.faith, w: '{m} молится иначе, чем вы', d: 'обещает молиться негромко', title: '{m} просит погреться и помолиться. По-своему',
    W: '{m} остаётся. Утром вы молитесь в разные стороны, а кашу варите в одном котле', L: '{m} благодарит вас и кого-то ещё, кого вы не видите, и уходит', B: '{m} благодарит за кашу сначала небо, потом вас', C: '«И за тебя помолюсь», — говорит {m} без всякой обиды. Это и неприятно' },
  free: { on: (S, a, m, g, A) => S.tick - A.t > 360, w: '{m} {m?слышал|слышала} о вас и не {m?поверил|поверила}', d: 'первый вопрос: кто тут решает, когда ужинать', title: '{m} хочет посмотреть, как живут без вождя',
    W: '«И никто не велит?» — переспрашивает {m} до ночи. Никто. {m} остаётся', L: '«А если дождь?» — спрашивает {m}. Вы пожимаете плечами. {m} уходит туда, где на дождь есть амбар', B: '{m} ест и загибает пальцы: ни сборов, ни схода, ни ночной сторожи. Уходит {m?задумчивый|задумчивая}', C: '{m} уходит. Выходит, и без вождя могут не пустить' },
  plain: { on: () => true, w: 'своей деревни у {m.gen} нет', d: (S, m) => ['{m?худой и злой|худая и злая}, но сапоги начищены', 'смеётся не к месту, зато часто', 'молчит и смотрит на котёл', 'под мышкой живая курица, и {m} не объясняет'][m.id % 4], title: 'К вашему огню выходит {m}',
    W: '{m} садится к огню и спрашивает, что на ужин. Так и остаётся', L: '«Подумаю», — говорит {m} и уходит думать. Следы ведут обратно, откуда {m?пришёл|пришла}', B: '{m} ест молча, потом говорит, где {m?видел|видела} хорошую воду. Утром {m?его|её} уже нет', C: '{m} пожимает плечами и уходит. {hero} ещё долго {you?слышит|слышите} шаги: дорога-то тут одна' }
};
const MEET_ASK = { fed: '«Оставайся совсем»', think: '«Долго же ты думал{m?|а}. Садись»', robber: '«Дубину в огонь, и оставайся»', exiled: '«Отсюда не выгонят: некому»', quarrel: '«Здесь вождя нет. Садись»', widow: '«Садись. Тут шумно: огонь трещит»', debt: '«От долга не спрячу, от дождя могу»', mate: '«Хватит ходить мимо»', young: '«Мир подождёт. Оставайся»', old: '«Садись насовсем»', master: '«Котёл твой. И место у огня»', hungry: '«Ешь. И завтра приходи, и послезавтра»', faith: '«Молись как знаешь. Дрова общие»', free: '«Смотри. А лучше оставайся»', plain: 'Позвать с собой' };
// why this one has come: the first true reason that has not been heard for years; null — tonight he does not come out to the fire
function meetWhy(S, a, m) {
  const A = S.hero.alone, g = m.group && S._g.get(m.group), B = meetBook(S), look = S.tick - (A.look ?? -1e9) < 150;
  const L = Object.keys(MEET).filter(k => S.tick - (B[k] ?? -1e9) >= (k === 'plain' ? look ? 0 : MEET_PLAIN : MEET_SAY) && MEET[k].on(S, a, m, g, A)); if (!L.length) return null;
  return L.includes('fed') ? 'fed' : L.includes('think') ? 'think' : L.length > 1 && L[L.length - 1] === 'plain' ? L[Math.floor(randomAt(hash32(`${S.seed}|meet|${m.id}|${S.hero.alone.n}`)) * (L.length - 1))] : L[0];
}
aloneScene({
  key: 'alone.meet', who: 'm', cool: 60, days: 8,
  when(S, a) { const A0 = S.hero.alone, look = !!A0 && S.tick - (A0.look ?? -1e9) < 150, A = aloneOn(S, a, look ? 20 : ALONE_GAP); if (!A || !look && S.tick - (A.guestT ?? -1e9) < MEET_GAP * (1 + Math.min(3, A.shut || 0))) return null; const G = aloneGuest(S, a, m => !!meetWhy(S, a, m)); if (!G) return null; const m = G.m, g = m.group && S._g.get(m.group), k = meetWhy(S, a, m), M = MEET[k], n = aloneBand(S).filter(q => q.age >= 15).length + 1;
    const w = typeof M.w === 'function' ? M.w(S, m) : M.w, home = !g ? '' : k === 'quarrel' || k === 'plain' ? `{m} из «${g.name}» и не ладит с вождём, это ${S._a.get(g.leader).name}` : `${w}. Дом {m?его|её} пока в «${g.name}»`, gift = k === 'fed' ? 1 : 0;
    return { m: m.id, k, again: k === 'fed' || k === 'think' ? 1 : 0, w: home || w, d: typeof M.d === 'function' ? M.d(S, m) : M.d, left: ALONE_BAND - n, gift, p: G.solo ? 0.95 : clamp(0.5 + (M.add || (gift ? 0.15 : 0)) + 0.5 * (m.trust[a.id] || 0) + 0.3 * (a.rep || 0) + 0.3 * m.res, 0.25, 0.9) }; },
  roles: { hero: 'hero', m: (S, c) => c.m },
  prep(S, c) { const A = S.hero.alone; A.met[c.m] = S.tick; A.guestT = S.tick; meetBook(S)[c.k] = S.tick; for (const q of ['fed', 'think']) if (A[q]) delete A[q][c.m]; return true; },
  title: (S, c) => MEET[c.k].title,
  why: (S, c) => [c.w, c.d, aloneFood(S, S._a.get(S.hero.id))],
  opts: [
    { id: 'a', label: (S, c) => MEET_ASK[c.k], then: (S, c) => (c.left > 0 ? `Ещё один рот и ещё одни руки. Для своей деревни останется найти ${c.left === 1 ? 'одного' : 'двоих'}.` : 'Ещё один рот и ещё одни руки. Этого хватит на свою деревню.'),
      roll: { or: ['{m} согласится', '{m} откажется'], p: (S, c) => c.p, win: [['alone', 'take', 'm'], ['alone', 'open']], winSay: (S, c) => MEET[c.k].W, lose: [['trust', 'm', 'hero', 0.05], ['alone', 'think', 'm']], loseSay: (S, c) => MEET[c.k].L } },
    { id: 'b', label: (S, c) => (c.gift ? 'Взять рыбу и проводить до дороги' : 'Накормить и отпустить: 1 мера'), then: (S, c) => (c.gift ? 'Рыба стоит меру зерна. Долгов не останется.' : 'Сытый человек помнит, кто его накормил.'), need: (S, c, sc, a) => !!c.gift || a.wealth >= 1.2,
      do: (S, c) => (c.gift ? [['grain', 'm', 'hero', 1], ['trust', 'm', 'hero', 0.1]] : [['grain', 'hero', 'm', 1], ['trust', 'm', 'hero', 0.2], ['bond', 'm', 'hero', 'debt', 'накормили меня у костра, когда было нечего есть', 0.45], ['rep', 'hero', 0.02], ['alone', 'fed', 'm']]), say: (S, c) => MEET[c.k].B },
    { id: 'c', label: (S, c) => (c.gift ? '«Рыбу оставь себе. И дорогу забудь»' : c.k === 'think' ? '«Место уже занято»' : '«Иди своей дорогой»'), then: (S, c) => (c.gift ? 'Больше {m} не придёт.' : 'Зато котёл весь ваш. Второй раз {m} не придёт.'), do: [['trust', 'm', 'hero', -0.1], ['alone', 'sent', 'm']], say: (S, c) => MEET[c.k].C }
  ],
  def: 'c'
});

/* 11a. What long years by one's own fire bring: a dog, a path, a judge who belongs to nobody, the one who hides, the winters counted */
aloneScene({
  key: 'alone.dog', faces: 1, days: 6,
  when(S, a) { const A = aloneOn(S, a); return A && !A.dog && S.tick - A.t > 140 ? {} : null; },
  roles: { hero: 'hero' },
  title: 'За вашим огнём третий вечер лежит собака',
  why: S => ['ничья: ни верёвки, ни хозяина', 'смотрит она на котёл, но делает вид, что на огонь', aloneFood(S, S._a.get(S.hero.id))],
  opts: [
    { id: 'a', label: 'Позвать и накормить', then: 'Ещё один рот. Зато уши.', need: (S, c, sc, a) => a.wealth >= 0.5, do: [['spend', 'hero', 0.5], ['alone', 'dog', 1]], say: 'Собака ест, вздыхает и ложится спиной к огню, мордой к лесу. Теперь она на службе' },
    { id: 'b', label: 'Не звать и не гнать', then: 'Пусть решает сама.', do: [['alone', 'dog', 2]], say: 'Собака лежит, где лежала. Кости у костра почему-то кончаются быстрее' },
    { id: 'c', label: 'Прогнать', then: 'Еды и так немного.', do: [['alone', 'dog', 3]], say: 'Собака отходит на десять шагов и ложится. Потом ещё на десять. К утру её нет' }
  ],
  def: 'b'
});
aloneScene({
  key: 'alone.goose', who: 'o', days: 6,
  when(S, a) { const A = aloneOn(S, a); if (!A || !(A.dog === 1 || A.dog === 2) || A.goose || S.tick - A.dogT < 300) return null; const g = aloneNear(S, a)[0], o = g && aloneFar(a, g) < 520 && aloneBy(aloneFolk(S, g, a, m => m.wealth >= 2 && m.id !== a.spouse), m => m.wealth); return o ? { o: o.id, g: g.id, gn: g.name } : null; },
  roles: { hero: 'hero', o: (S, c) => c.o },
  prep(S) { S.hero.alone.goose = 1; return true; },
  title: 'Собака принесла гуся и очень собой довольна',
  why: ['на лапе у гуся красная нитка: так метит своих {o} из «{=gn}»', 'гусь жив и возмущён', '{o} за рекой уже зовёт его по имени'],
  opts: [
    { id: 'a', label: 'Отнести гуся хозяину', then: 'Полдня пути с гусем под мышкой.', do: [['tire', 'hero', 0.04], ['trust', 'o', 'hero', 0.2], ['rep', 'hero', 0.03]], say: '{o} пересчитывает гусей, потом перья на гусе. Всё на месте. {hero.acc} угощают, гусь шипит на прощание' },
    { id: 'b', label: 'Гуся в котёл', then: 'Мера зерна, если считать по-хозяйски.', do: [['grain', 'o', 'hero', 1], ['rep', 'hero', -0.03], ['trust', 'o', 'hero', -0.12]], say: 'Гусь жёсткий, собака получает половину. {o} ищет до темноты и находит красную нитку' },
    { id: 'c', label: 'Отправить собаку извиняться', then: 'Она принесла, ей и нести.', do: [['trust', 'o', 'hero', 0.08], ['rest', 'hero', 0.03]], say: 'Собака уходит с гусем и возвращается с куском пирога. {hero} не {you?спрашивает|спрашиваете}, как они договорились' }
  ],
  def: 'a'
});
aloneScene({
  key: 'alone.path', faces: 1, days: 8,
  when(S, a) { const A = aloneOn(S, a); return A && !A.path && A.n >= 9 && S.tick - A.t > 700 ? { nm: nameCase(a, 'genitive'), d: S.tick - A.t } : null; },
  roles: { hero: 'hero' },
  prep(S) { S.hero.alone.path = 1; return true; },
  title: 'К вашему огню протоптали тропинку',
  why: (S, c) => [`за ${aloneSpan(c.d)} здесь прошло больше людей, чем казалось`, `место уже зовут по вам: «у ${c.nm}»`, 'вы сюда уходили, чтобы было тихо'],
  opts: [
    { id: 'a', label: 'Поставить у тропинки скамью', then: 'Тихо больше не будет.', do: [['tire', 'hero', 0.05], ['rep', 'hero', 0.05]], say: 'Через неделю на скамье сидят двое. {hero.acc} они не замечают: заняты' },
    { id: 'b', label: 'Завалить тропинку ветками', then: 'Кому надо, перелезет.', do: [['rest', 'hero', 0.04], ['rep', 'hero', -0.03]], say: 'Теперь ходят в обход. Вторая тропинка шире первой' },
    { id: 'c', label: 'Ничего не делать', then: 'Тропинка как тропинка.', do: [['rest', 'hero', 0.02]], say: 'К весне тропинка доходит до самого котла. Дальше ей идти некуда' }
  ],
  def: 'c'
});
aloneScene({
  key: 'alone.judge', who: 'p', cool: 2200, days: 6,
  when(S, a) { const A = aloneOn(S, a); if (!A || S.tick - A.t < 320) return null; const [g, h] = aloneNear(S, a); if (!g || !h || aloneFar(a, h) > 640) return null; const f = q => aloneBy(aloneFolk(S, q, a, m => m.id !== q.leader && m.id !== a.spouse && (m.trust[a.id] || 0) > -0.2), m => (m.trust[a.id] || 0)), p = f(g), q = f(h); if (!p || !q || kin(p, q)) return null;
    return { p: p.id, q: q.id, g1: g.id, g2: h.id, n1: g.name, n2: h.name, w: Math.floor(dramaRoll(S, 'alone:judge') * 3), pr: clamp(0.5 + 0.4 * (a.rep || 0), 0.25, 0.85) }; },
  roles: { hero: 'hero', p: (S, c) => c.p, q: (S, c) => c.q },
  title: '{p} и {q} просят вас рассудить: {hero?вы ничей|вы ничья|вы ничей}',
  why: (S, c) => [`{p} из «${c.n1}», {q} из «${c.n2}», и к чужому вождю никто из них не пойдёт`, ['спорят о реке: чья на ней сеть стоит первой', 'спорят о собаке, которая живёт на обоих берегах', 'спорят о лодке: один нашёл, другой потерял'][c.w], 'оба принесли по пирогу, и пироги уже остыли'],
  opts: [
    { id: 'a', label: 'Решить в пользу {p.gen}', then: '{q} уйдёт без пирога и без правды.', do: [['trust', 'p', 'hero', 0.2], ['trust', 'q', 'hero', -0.2]], say: '{p} кивает: так и думал{p?|а}. {q} забирает пирог обратно' },
    { id: 'b', label: 'Решить в пользу {q.gen}', then: '{p} уйдёт без пирога и без правды.', do: [['trust', 'q', 'hero', 0.2], ['trust', 'p', 'hero', -0.2]], say: '{q} оставляет вам оба пирога. {p} на пироги даже не смотрит' },
    { id: 'c', label: 'Съесть оба пирога и сказать, что оба правы', then: 'Сытый судья — добрый судья.', roll: { or: ['разойдутся миром', 'обидятся оба'], p: (S, c) => c.pr, win: [['trust', 'p', 'hero', 0.12], ['trust', 'q', 'hero', 0.12], ['hostile', '=g1', '=g2', -0.12], ['rep', 'hero', 0.04]], winSay: 'Пока {hero} {you?ест|едите}, {p} и {q} успевают договориться сами. Видно, за этим и шли', lose: [['trust', 'p', 'hero', -0.08], ['trust', 'q', 'hero', -0.08], ['rep', 'hero', -0.02]], loseSay: '«А пирог-то был мой», — говорит {p}. «Второй мой», — говорит {q}. В этом они согласны' } }
  ],
  def: 'c'
});
aloneScene({
  key: 'alone.hide', who: 'm', cool: 2600, days: 3,
  when(S, a) { const A = aloneOn(S, a); if (!A || S.tick - A.t < 240) return null; for (const g of aloneNear(S, a).slice(0, 3)) { if (aloneFar(a, g) > 560) break; const L = S._a.get(g.leader), m = aloneBy(aloneFolk(S, g, a, q => q !== L && !kin(q, L) && q.spouse !== L.id && q.id !== a.spouse && (q.trust[L.id] || 0) < -0.08), q => -(q.trust[L.id] || 0)); if (m) return { m: m.id, L: L.id, g: g.id, gn: g.name, p: clamp(0.45 + 0.35 * a.skill, 0.35, 0.8) }; } return null; },
  roles: { hero: 'hero', m: (S, c) => c.m, L: (S, c) => c.L },
  title: '{m} просит спрятать {m?его|её} до утра',
  why: ['{m} из «{=gn}», и {m?ему|ей} там давно не верят', 'вождь {L} послал{L?|а} за {m?ним|ней} двоих, и они уже у реки', '{m} уверяет, что ничего не {m?крал|крала}. О краже {hero} не {you?спрашивал|спрашивали}'],
  opts: [
    { id: 'a', label: 'Спрятать под шкурами', then: 'Лежать тихо умеют не все.', roll: { or: ['не найдут', 'найдут'], p: (S, c) => c.p, win: [['trust', 'm', 'hero', 0.35], ['bond', 'm', 'hero', 'debt', 'спрятали меня от вождя', 0.6]], winSay: 'Двое смотрят на шкуры, на {hero.acc}, на котёл. Просят каши и уходят. Шкуры выдыхают', lose: [['trust', 'L', 'hero', -0.25], ['trust', 'm', 'hero', 0.1], ['rep', 'hero', -0.02]], loseSay: 'Шкуры чихают. {m?Его|Её} уводят, и один из двоих оборачивается запомнить дорогу' } },
    { id: 'b', label: 'Выдать', then: '{L} скажет спасибо. {m} нет.', do: [['trust', 'L', 'hero', 0.2], ['trust', 'm', 'hero', -0.4], ['rep', 'hero', -0.04]], say: '{m} не спорит и не смотрит на {hero.acc}. Каша в этот вечер пригорает' },
    { id: 'c', label: 'Показать брод и никого не видеть', then: 'Ноги у {m.gen} свои.', do: [['trust', 'm', 'hero', 0.12], ['trust', 'L', 'hero', -0.05]], say: '«Никто не проходил», — {you?говорит|говорите} {hero}. На песке у брода свежие следы. Двое вежливо их не замечают' }
  ],
  def: 'c'
});
const ALONE_YEARS = [2, 5, 9, 13, 17];
aloneScene({
  key: 'alone.years', faces: 1, days: 10,
  when(S, a) { const A = aloneOn(S, a), y = A ? Math.floor((S.tick - A.t) / 360) : 0, k = ALONE_YEARS.filter(n => n <= y).pop(); if (!k || (A.yr || 0) >= k) return null; const g = S._g.get(A.from), l = aloneBand(S); return { y: k, tree: A.tree ? 1 : 0, w: g && A.L && g.leader !== A.L && S._a.has(g.leader) ? `в «${g.name}», откуда вы пришли, теперь другой вождь: ${S._a.get(g.leader).name}` : g ? `в «${g.name}», откуда вы пришли, о вас ещё спрашивают` : 'деревни, откуда вы пришли, больше нет', with: l.length ? `у огня с вами ${l.slice(0, 3).map(m => m.name).join(', ')}` : 'огонь у вас на одного человека' }; },
  roles: { hero: 'hero' },
  prep(S, c) { S.hero.alone.yr = c.y; return true; },
  title: (S, c) => ({ 2: 'Второй год без деревни. Дни вы больше не считаете', 5: 'Пять лет у своего огня', 9: 'Девять лет сами по себе. Дети, что бегали на вас смотреть, выросли'.replace('сами', fem(S._a.get(S.hero.id), 'сам', 'сама')), 13: 'Тринадцать лет. Есть взрослые люди, которые всегда знали вас лесным человеком', 17: 'Семнадцать лет. Огонь за это время гас дважды, и оба раза от дождя' })[c.y],
  why: (S, c) => [c.w, c.with, c.tree ? 'ваша яблоня прижилась' : 'вокруг костра земля утоптана, как двор'],
  opts: [
    { id: 'a', label: 'Сделать зарубку и жить дальше', then: 'Ничего не меняется. За этим вы сюда и шли.', do: [['rest', 'hero', 0.05]], say: (S, c) => (c.y < 6 ? 'Зарубка выходит кривой. {hero} {you?решает|решаете}, что год был такой же' : 'Зарубок уже столько, что новую приходится делать на соседнем дереве') },
    { id: 'b', label: 'Подняться на холм и посмотреть на дымы', then: 'Где дым, там люди. Может, кто-то смотрит на ваш.', do: [['alone', 'soon', 25], ['tire', 'hero', 0.03]], say: 'Дымов стало больше. {hero} {you?стоит|стоите} до темноты и {you?возвращается|возвращаетесь} другой дорогой, поближе к людям' },
    { id: 'c', label: (S, c) => (c.tree ? 'Раздать яблоки тем, кто идёт мимо' : 'Посадить у огня яблоню'), then: (S, c) => (c.tree ? 'Кислые. Зато свои.' : 'Яблоки будут через несколько лет. Торопиться некуда.'), do: (S, c) => [['alone', 'tree'], ...(c.tree ? [['rep', 'hero', 0.05]] : [['tire', 'hero', 0.03], ['rep', 'hero', 0.02]])], say: (S, c) => (c.tree ? 'Люди морщатся, благодарят и берут по второму. О лесном саде говорят теперь по обе стороны реки' : '{hero} {you?втыкает|втыкаете} прутик и {you?садится|садитесь} рядом. Прутик выглядит неуверенно') }
  ],
  def: 'a'
});

/* 12. A cart on the road */
aloneScene({
  key: 'alone.cart', who: 't', cool: 400, days: 5,
  when(S, a) { const A0 = aloneOn(S, a); if (!A0 || S.tick - (A0.cartT || -1e9) < 400 + 250 * (A0.carts || 0)) return null; // the road is known: a cart is news less and less
    let best = null, bd = 420;
    for (const w of S.ways || []) { if (w.kind !== 'trade') continue; const p = S._g.get(w.a), q = S._g.get(w.b); if (!p || !q || !p.home || !q.home || p.dead || q.dead) continue; const pts = wayPts(w), m = pts[Math.floor(pts.length / 2)], d = m ? Math.hypot(m.x - a.x, m.y - a.y) : 1e9; if (d < bd && reach(S, a.x, a.y, m.x, m.y)) { bd = d; best = [p, q]; } } if (!best) return null;
    const A = S.hero.alone, [p, q] = best, t = aloneBy(aloneFolk(S, p, a, m => m.id !== p.leader && m.id !== a.spouse && m.wealth > 2), m => m.wealth - 100 * (A.came[m.id] || 0)); if (!t) return null; const J = asylumJudge(S, a, q, true);
    return { t: t.id, from: p.name, g: q.id, gn: q.name, p1: clamp(0.5 + 0.35 * a.skill, 0.4, 0.9), p2: clamp((J.ok ? 0.75 : 0.35) + 0.4 * (a.rep || 0) - (exiledBy(S, a, q.id) ? 0.25 : 0), 0.08, 0.92), p3: clamp(0.2 + 0.3 * a.energy + 0.08 * aloneBand(S).length, 0.15, 0.7) }; },
  roles: { hero: 'hero', t: (S, c) => c.t },
  prep(S, c) { const A = S.hero.alone; A.came[c.t] = (A.came[c.t] || 0) + 1; A.carts = (A.carts || 0) + 1; A.cartT = S.tick; return true; },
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
  key: 'alone.wolf', faces: 1, cool: 640, now: 1, days: 2,
  when(S, a) { if (!aloneOn(S, a) || ![0, 3].includes(seasonOf(S.tick, S.climate))) return null; const n = aloneBand(S).length; return { n, again: S.hero.alone.wolves || 0, p: clamp(0.25 + 0.35 * a.energy + 0.12 * n + (S.hero.alone.dog === 1 ? 0.12 : 0), 0.2, 0.85) }; }, // a dog of his own stands beside him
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
  key: 'alone.storm', cool: 900, days: 5,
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
  key: 'alone.tale', cool: 1600, days: 8,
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
  key: 'alone.quiet', faces: 1, cool: 150, days: 10,
  when(S, a) { const A = aloneOn(S, a, 60); if (!A || S.tick - A.t < 110 || S.tick - (A.stillT || -1e9) < Math.min(1500, 180 * 2 ** (A.still || 0))) return null; const D = aloneDoor(S, a); // he has thought it over: the next time is twice as far
    if (!D) return null; const n = aloneBand(S).filter(m => m.age >= 15).length; return { g: D.g.id, gn: D.g.name, then: aloneThen(D.J), d: S.tick - A.t, stan: A.stan ? 1 : 0, left: Math.max(1, ALONE_BAND - n), n: A.still || 0, s: seasonOf(S.tick, S.climate) }; },
  roles: { hero: 'hero' },
  prep(S) { const A = S.hero.alone; A.still = (A.still || 0) + 1; A.stillT = S.tick; return true; },
  title: (S, c) => (!c.n ? 'Тихий вечер. Куда дальше?' : ['Снег скрипит, и больше ни звука. Так и жить?', 'Капает с веток. Куда теперь?', 'Комары спят, вы нет. Куда дальше?', 'Гуси уходят на юг. А вы?'][c.s]),
  why: (S, c) => [`вы живёте без деревни ${aloneSpan(c.d)}`, c.stan ? 'от шалаша к воде уже есть тропинка, и протоптали её вы' : 'за это время вы нигде не спали дважды', 'слышно, как в «{=gn}» лают собаки'],
  opts: [
    { id: 'a', label: 'Пойти к «{=gn}» и проситься', then: '{=then}', do: [['alone', 'ask']], say: (S, c) => (c.in ? '«{=gn}» принимает {hero.acc}. Первые дни {hero} {you?просыпается|просыпаетесь} от того, что слишком тепло' : `В «{=gn}» качают головой: ${c.no || 'не до вас'}. Обратно идти почему-то легче`) },
    { id: 'b', label: 'Идти искать людей', then: (S, c) => `Для своей деревни вам нужно ещё ${c.left === 1 ? 'одного человека' : c.left === 2 ? 'двоих' : 'троих'}.`, do: [['alone', 'soon', 35], ['tire', 'hero', 0.05]], say: (S, c) => (c.near ? '{hero} {you?идёт|идёте} туда, где вечером был чужой дым' : '{hero} {you?идёт|идёте} три дня и {you?возвращается|возвращаетесь}. Людей тут мало, и все заняты') },
    { id: 'c', label: 'Остаться: здесь хорошо', then: 'Никто не зовёт, никто не гонит.', do: [['rest', 'hero', 0.15]], say: '{hero} {you?слушает|слушаете} воду. Никто ничего не хочет, и это редкость' }
  ],
  def: 'c'
});
sceneVoices('alone.quiet', [
  { title: 'Уха готова, есть её не с кем', why: (S, c) => [`без деревни вы уже ${aloneSpan(c.d)}`, 'котёл на троих, ложка одна', 'из «{=gn}» тянет дымом и хлебом'],
    say: { a: (S, c) => (c.in ? 'В «{=gn}» {hero.acc} сажают за стол раньше, чем спрашивают имя' : `В «{=gn}» наливают миску, а про житьё отвечают: ${c.no || 'не до вас'}`), b: (S, c) => (c.near ? '{hero} {you?берёт|берёте} котёл с собой: где котёл, там и люди' : 'Котёл тяжёлый, дорога пустая. {hero} {you?возвращается|возвращаетесь} и {you?доедает|доедаете} холодное'), c: '{hero} {you?ест|едите} за троих. Тоже выход' } },
  { title: 'Третий день дождь. Есть время подумать', why: (S, c) => [`без деревни вы уже ${aloneSpan(c.d)}`, 'все дела переделаны, кроме одного: решить, чего вы хотите', 'ближе всех «{=gn}», до неё полдня'],
    say: { a: (S, c) => (c.in ? '{hero} {you?стучит|стучите} в ворота «{=gn}» мокрым кулаком. Открывают: в дождь отказывать неловко' : `В «{=gn}» выслушивают и отвечают: ${c.no || 'не до вас'}. Зато дождь кончился`), b: (S, c) => (c.near ? 'Дождь кончается на середине пути. {hero} {you?разводит|разводите} огонь там, где ходят люди' : 'Дождь идёт вместе с {hero.ins}. Людей не видно: умные сидят дома'), c: '{hero} {you?чинит|чините} сапоги, {you?варит|варите} уху и {you?понимает|понимаете}, что день был хороший' } }
]);
