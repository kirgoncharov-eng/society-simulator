/* ---------- Ш8, первая партия сказов: «Тать в амбаре» и «Вдовий долг» ---------- */
// Each tale keeps its truth from the first day (T.v and what start() writes into T.c); the signs point to it. Texts are
// templates of 58-scene. {=key} is taken from T.c.
// the first letter of a template goes up after it is filled: a name's own capital, or a word's
// measures of grain in the other cases: «43 меры» (what there is), «не хватает 1 меры» (what is lacking); fmtM is «отдать 1 меру»
const fmtN = v => `${v} ${pl(v, 'мера', 'меры', 'мер')}`, fmtG = v => `${v} ${v % 10 === 1 && v % 100 !== 11 ? 'меры' : 'мер'}`;
const sceneCap = t => (t[0] === '{' ? t : t[0].toUpperCase() + t.slice(1));
const TALE_AGE = p => (p.age >= 48 ? 2 : p.age < 27 ? 0 : 1);
const taleRep = a => (a.rep || 0) * 0.5;
const taleMean = (S, ids, a) => { const L = (ids || []).map(id => S._a.get(id)).filter(Boolean); return L.length ? L.reduce((s, m) => s + (m.trust[a.id] || 0), 0) / L.length : 0; };
const taleWit = (S, T, a) => { const g = S._g.get(T.g); return g ? mirWit(S, g, a || {}, Object.values(T.cast)) : []; };
const taleNum = n => ['ни одного', 'один', 'двое', 'трое', 'четверо', 'пятеро', 'шестеро', 'семеро', 'восьмеро'][n] || String(n);

/* 1. Grain goes missing from the common store. Turns: who takes it, or that nobody does */
// what the village has against a man: from the world where it can be, else a neighbour's guess
function thiefWhy(S, g, m, K) {
  const hungry = S.agents.find(o => o.group && o.group !== g.id && kin(o, m) && (h => h && h.home && !h.dead && h.treasury < h.members.length * 6)(S._g.get(o.group)));
  const L = [], b = bondOf(m, K);
  if (hungry) L.push([3, `у {@.gen} родня в «${S._g.get(hungry.group).name}», а там голодно`, 'kin', hungry.id]);
  if (m.wealth < 4) L.push([3, 'у {@.gen} в закроме пусто, а на голод {@} не жалуется', 'poor']);
  if (b && BOND_W[b[0]] < 0) L.push([2.5, '{@} с {keeper.ins} в ссоре', 'spite']);
  if ((m.rep || 0) < -0.08) L.push([2.2, 'о {@.pre} и раньше говорили нехорошее', 'rep']);
  if (m.coop < 0.42 && m.wealth > 20) L.push([2, 'закром у {@.gen} полнее, чем поле', 'greed']);
  if (S.tick - m.joined < 720 && m.age > 18 && m.joined > 360) L.push([1.5, '{@} в деревне недавно', 'new']);
  if (!L.length) L.push([0.6 + hash01(m.id * 17 + S.tick) * 0.3, ['{@} встаёт раньше всех и не говорит зачем', 'по ночам у {@.gen} горит лучина', 'когда речь зашла об амбаре, {@} {@?промолчал|промолчала}'][(m.id + S.tick) % 3], '']);
  return L.sort((x, y) => y[0] - x[0])[0];
}
const thiefTruth = (S, T) => ({
  hole: 'под полом амбара находят нору в локоть шириной, а в ней зерна на всю зиму и барсука, который никого не боится',
  keeper: 'за сараем {keeper.gen} находят пустые мешки с общей меткой',
  greed: `${T.c.cul ? `{${T.c.cul}} {${T.c.cul}?проговаривается|проговаривается}` : 'кто-то проговаривается'} на торгу, почём брали общее зерно`,
  kin: `приходит человек из «${T.c.kinG}» и благодарит {${T.c.cul || 's1'}.acc} за хлеб — при всех`,
  spite: `ниже по реке дети находят на отмели размокшее зерно: его не крали, его высыпали, чтобы осрамить {keeper.acc}`
}[T.v]);
// the sign that a way of looking gives. Three ways see different things: the store itself, the one who walks, the one who talks
function thiefClue(S, c, sc, how) {
  const T = taleById(S, c.tale), cul = c.cul && S._a.get(T.cast[c.cul]), oth = c.cul === 's1' ? taleP(S, T, 's2') : taleP(S, T, 's1');
  if (how === 'look') return T.v === 'hole' ? 'засов цел, стены целы, а доска под дальним мешком прогрызена, и в дыру уходит дорожка зерна'
    : T.v === 'keeper' ? 'засов цел, доски целы, пол цел. Кто бы ни входил, он ничего не ломал'
    : T.v === 'spite' ? 'задняя доска отходит, если нажать. От неё к реке тянется след зерна, и никто его не подбирал' : 'задняя доска отходит, если нажать. Дыра на человека, и лазили в неё не раз';
  if (how === 'night') {
    if (dramaRoll(S, `tale:${T.id}:sleep`) > 0.8) return 'под утро {hero} {hero?уснул|уснула|уснули}. Кто-то накрыл {hero?его|её|вас} мешковиной, и вряд ли с добром';
    if (T.v === 'hole') return 'за всю ночь к амбару никто не подошёл. А внутри шуршало и пересыпалось';
    if (T.v === 'keeper') return 'дверь открыли без стука: своим ключом. Лица не видно, но в темноте этот человек ни обо что не запнулся';
    const sex = cul.sex !== oth.sex, old = TALE_AGE(cul) - TALE_AGE(oth);
    return `к задней стене ${sex ? (cul.sex === 'f' ? 'подошла женщина' : 'подошёл мужчина') : 'кто-то подошёл'}${old > 0 ? '; дышит тяжело, ходит как немолодой человек' : old < 0 ? '; через плетень — одним прыжком, старому так не суметь' : ''}. Окликнули — и нет никого`;
  }
  // the talk: only the guilty one knows what was not told
  if (dramaRoll(S, `tale:${T.id}:talk`) > 0.65 + 0.4 * taleMean(S, [T.cast.s1, T.cast.s2], S._a.get(S.hero.id))) return '{s1} говорит о погоде. {s2} говорит о погоде. Погода и правда стоит хорошая';
  if (T.v === 'hole') return 'оба удивились, и оба, похоже, не врут. {s1} между делом {s1?вспомнил|вспомнила}, что летом у амбара видели барсука';
  if (T.v === 'keeper') return 'оба сказали одно: ключ у {keeper.gen}. А {keeper} {keeper?спросил|спросила}, что они ответили, раньше, чем вы вернулись';
  return `{${c.cul}} {${c.cul}?махнул|махнула} рукой: «Из-за {=vG} столько шуму». Сколько пропало, вы не говорили`;
}
const thiefOut = role => (S, c) => c.out !== role;
const thiefBlame = role => ({
  need: thiefOut(role), then: `Если это {${role}?он|она}, дело кончено. Если нет, вы ославите {${role}?невиновного|невиновную}.`,
  do: (S, c, sc) => (c.cul === role ? [['trustAll', '=wit', 'hero', 0.05]]
    : [['store', role, '=pen'], ['trustAll', '=wit', role, -0.12], ['rep', role, -0.15], ['bond', role, 'hero', 'enemy', 'при всех {hero?назвал|назвала|назвали} меня вором', 0.7]]),
  to: (S, c, sc) => { if (c.cul !== role) return 'again'; taleById(S, c.tale).cast.thief = sc.cast[role]; return 'mercy'; }, set: (S, c) => (c.cul === role ? {} : { wrong: role }),
  say: (S, c) => (c.cul === role ? `«{${role}}», — {you?говорит|говорите} {hero}. {${role}} долго смотрит в пол, потом кивает` : `«{${role}}», — {you?говорит|говорите} {hero}. {${role}} клянётся, что {${role}?не брал|не брала}. Верят не {${role}?ему|ей}: берут пеню и расходятся`)
});
taleAdd({
  key: 'thief', name: 'Тать в амбаре', far: 1, must: ['keeper', 's1', 's2'],
  find(S, g, a) {
    if (!g.home || g.treasury < 40 || g.members.length < 7) return null;
    const F = taleFolk(S, g, a), L = F.find(m => m.id === g.leader), K = L && L.id !== a.spouse ? L : F.filter(m => m.age >= 30 && m.id !== a.spouse).sort((x, y) => (y.status || 0) - (x.status || 0) || x.id - y.id)[0];
    if (!K) return null;
    const P = F.filter(m => m !== K && m.id !== a.spouse && m.id !== K.spouse).map(m => [m, thiefWhy(S, g, m, K)]).sort((x, y) => y[1][0] - x[1][0] || x[0].id - y[0].id);
    const p = P[0], q = p && P.find(x => x[0].sex !== p[0].sex || TALE_AGE(x[0]) !== TALE_AGE(p[0])); if (!q || q === p) return null;
    const v = Math.round(clamp(g.treasury * 0.08, 5, 36)), say = (x, r) => x[1][1].replace(/@/g, r);
    const kinM = p[1][2] === 'kin' ? ['s1', p] : q[1][2] === 'kin' ? ['s2', q] : null, sp = p[1][2] === 'spite' ? 's1' : q[1][2] === 'spite' ? 's2' : '';
    return { cast: { keeper: K.id, s1: p[0].id, s2: q[0].id }, c: { v, vG: fmtG(v), vN: fmtN(v), tot: v, totT: fmtM(v), totN: fmtN(v), pen: Math.round(v / 2), why1: say(p, 's1'), why2: say(q, 's2'), how: '', tried: [], notes: [], out: '', wrong: '',
      kinR: kinM ? kinM[0] : '', kinG: kinM ? S._g.get(S._a.get(kinM[1][1][3]).group).name : '', sp, gname: g.name }, s: 1 };
  },
  turns(S, f) { const K = S._a.get(f.cast.keeper); return ['hole', 'greed'].concat(K.coop < 0.7 ? ['keeper'] : [], f.c.kinR ? ['kin'] : [], f.c.sp ? ['spite'] : []); },
  start(S, T) {
    const c = T.c, p = taleP(S, T, 's1'), q = taleP(S, T, 's2');
    c.cul = T.v === 'hole' ? '' : T.v === 'keeper' ? 'keeper' : T.v === 'kin' ? c.kinR : T.v === 'spite' ? c.sp : p.coop - p.ambition * 0.5 <= q.coop - q.ambition * 0.5 ? 's1' : 's2';
    taleAct(S, T, { do: [['loss', '=v']] });
  },
  first: 'count',
  stages: {
    count: {
      wait: [3, 12],
      scene: {
        cast: ['keeper', 's1', 's2'], who: 'keeper', days: 4,
        title: '{keeper} второй раз пересчитывает общий амбар',
        why: (S, c) => ['не хватает {=vG}. {keeper} говорит об этом вам и просит пока больше никому', 'думает {keeper?он|она} на двоих. ' + sceneCap(c.why1), sceneCap(c.why2)],
        opts: [
          { id: 'a', label: 'Сторожить у амбара ночью', then: 'Ночь без сна. Увидите, кто ходит. Если не уснёте.', do: [['tire', 'hero', 0.08]], to: 'clue', set: { how: 'night' }, say: '{hero} {you?берёт|берёте} тулуп и {you?идёт|идёте} к амбару, когда гаснут окна' },
          { id: 'b', label: 'Поговорить с {s1.ins} и {s2.ins}', then: 'О пропаже они ещё не слышали. Послушайте, кто знает лишнее.', to: 'clue', set: { how: 'talk' }, say: '{hero} {you?заходит|заходите} к {s1.dat}, потом к {s2.dat}. О деле — ни слова' },
          { id: 'c', label: 'Осмотреть амбар при свете', then: 'Засов, доски, пол. Амбар врать не умеет.', to: 'clue', set: { how: 'look' }, say: '{hero} {you?обходит|обходите} амбар и {you?трогает|трогаете} каждую доску' },
          { id: 'd', label: 'Сказать людям всё как есть', then: 'Тихо искать уже не выйдет: назовут того, на кого и так думают.', do: [['trust', 'keeper', 'hero', -0.06]], to: 'crowd', say: '{hero} {you?говорит|говорите} о пропаже у колодца. К вечеру вора знают все, только каждый своего' },
          { id: 'e', label: 'Пусть {keeper} разбирается', then: 'Амбар общий. Значит, и ваш тоже. Но не только ваш.', to: 'crowd', set: { aside: 1 }, say: '{hero} {you?советует|советуете} {keeper.dat} пересчитать в третий раз' }
        ],
        def: 'e'
      },
      alone: () => ({ to: 'crowd', set: { aside: 1 }, say: '{keeper} объявляет: в общем амбаре не хватает {=vG}' })
    },
    clue: {
      wait: [2, 6], hot: 1,
      begin(S, T) { if (!T.c.tried.length) return null; const n = Math.max(2, Math.round(T.c.v * 0.2)); return { do: [['loss', n]], set: { tot: T.c.tot + n, totT: fmtM(T.c.tot + n), totN: fmtN(T.c.tot + n) } }; },
      scene: {
        cast: ['keeper', 's1', 's2'], faces: 1, who: 'keeper', follow: true, days: 4,
        prep(S, c, sc) { c.clue = thiefClue(S, c, sc, c.how); c.tried = c.tried.concat(c.how); c.notes = c.notes.filter(x => x !== c.clue).concat(c.clue).slice(-3); },
        title: (S, c) => ({ night: 'Ночь у амбара кончилась', talk: 'Два разговора позади', look: 'Амбар осмотрен до последней доски' }[c.how]),
        why: (S, c) => [c.clue, c.tried.length > 1 ? 'недостача за это время выросла: уже {=totN}' : '', c.tried.length < 2 ? 'у вас есть время ещё на одну попытку, потом {keeper} созовёт сход' : 'завтра сход, и {keeper} ждёт имени'],
        opts: [
          { id: 'a', label: 'Теперь сторожить ночью', then: 'Ночь без сна. Зато видно, кто ходит.', need: (S, c) => c.tried.length < 2 && !c.tried.includes('night'), do: [['tire', 'hero', 0.08]], to: 'clue', set: { how: 'night' }, say: '{hero} {you?садится|садитесь} за поленницу напротив амбара и {you?ждёт|ждёте}' },
          { id: 'b', label: 'Теперь поговорить с обоими', then: 'Кто-нибудь да скажет больше, чем хотел.', need: (S, c) => c.tried.length < 2 && !c.tried.includes('talk'), to: 'clue', set: { how: 'talk' }, say: '{hero} весь день {you?ходит|ходите} в гости без повода' },
          { id: 'c', label: 'Теперь осмотреть амбар', then: 'Что бы ни говорили люди, доски скажут своё.', need: (S, c) => c.tried.length < 2 && !c.tried.includes('look'), to: 'clue', set: { how: 'look' }, say: '{hero} с лучиной {you?лезет|лезете} туда, куда не лазят' },
          { id: 'd', label: 'Идти на сход и сказать, что думаете', then: 'Назовёте имя — его запомнят. И того, кто назвал, тоже.', to: 'judge', say: '{hero} {you?говорит|говорите} {keeper.dat}: «Созывай»' },
          { id: 'e', label: 'Бросить это дело', then: 'Сход решит без вас. Как умеет.', to: 'crowd', set: { aside: 1 }, say: '{hero} {you?пожимает|пожимаете} плечами: видно, не {hero?его|её|ваше} это ремесло' }
        ],
        def: 'e'
      },
      alone: () => ({ to: 'crowd', set: { aside: 1 } })
    },
    judge: {
      wait: [2, 5], hot: 1,
      scene: {
        cast: ['keeper', 's1', 's2'], faces: 1, who: 'keeper', follow: true, days: 4,
        title: 'Сход ждёт: вы искали, вам и говорить',
        why: (S, c) => [...c.notes, c.out === 'floor' ? 'пол уже вскрывали: под ним сухо' : c.out ? `{${c.out}} уже ни при чём, это теперь знают все` : 'назовёте не того — виноваты будете оба'],
        opts: [
          { id: 'a', label: 'Назвать {s1.acc}', ...thiefBlame('s1') },
          { id: 'b', label: 'Назвать {s2.acc}', ...thiefBlame('s2') },
          { id: 'c', label: 'Назвать {keeper.acc}: ключ у {keeper?него|неё}', need: thiefOut('keeper'), then: 'Обвинить того, кто сам поднял шум. Смело. Или глупо.',
            do: (S, c) => (c.cul === 'keeper' ? [] : [['bond', 'keeper', 'hero', 'enemy', 'при всех {hero?назвал|назвала|назвали} меня вором', 0.7], ['rep', 'hero', -0.06], ['trustAll', '=wit', 'hero', -0.06]]),
            to: (S, c) => (c.cul === 'keeper' ? 'key' : 'again'), set: (S, c) => (c.cul === 'keeper' ? {} : { wrong: 'keeper' }),
            say: (S, c) => (c.cul === 'keeper' ? '«Ключ один», — {you?говорит|говорите} {hero} и {you?смотрит|смотрите} на {keeper.acc}. {keeper} смеётся, {keeper?один|одна} на весь сход' : '«Ключ один», — {you?говорит|говорите} {hero}. {keeper} молча кладёт ключ на землю и уходит. Поднимать его никто не спешит') },
          { id: 'd', label: 'Сказать, что люди ни при чём: ломайте пол', then: 'Либо под полом что-то есть, либо смеяться будут над вами.', need: (S, c) => c.out !== 'floor',
            do: (S, c) => (c.cul ? [['trustAll', '=wit', 'hero', -0.03]] : [['trustAll', '=wit', 'hero', 0.06], ['trust', 's1', 'hero', 0.15], ['trust', 's2', 'hero', 0.15], ['refund', '=back']]),
            to: (S, c) => (c.cul ? 'again' : 'hole'), set: (S, c) => (c.cul ? { wrong: 'floor' } : {}),
            say: (S, c) => (c.cul ? 'Пол вскрывают. Под полом сухо, чисто и ни одной мыши. Доски кладут обратно и на {hero.acc} не смотрят' : 'Пол вскрывают. Из норы на сход смотрит барсук, и видно, что зиму он встретит спокойно') },
          { id: 'e', label: 'Сказать, что не знаете', then: 'Честно. Только сходу нужно имя, и он его найдёт.', to: 'crowd', set: { aside: 1 }, say: '«Не знаю», — {you?говорит|говорите} {hero}. Сход вздыхает и берётся за дело сам' }
        ],
        prep(S, c) { c.back = Math.round(c.tot * 0.6); },
        def: 'e'
      },
      alone: () => ({ to: 'crowd', set: { aside: 1 } })
    },
    key: { // the one who keeps the key is the one who takes
      wait: [2, 4], hot: 1,
      scene: {
        cast: ['keeper'], follow: true, days: 3,
        title: '{keeper} предлагает вам взять слова назад',
        why: (S, c) => ['«Скажи, что {hero?погорячился|погорячилась}, и забудем»', 'ключ один, но слово {keeper.gen} в деревне весит много', c.tried.includes('look') || c.tried.includes('night') ? 'у вас есть что показать людям' : 'показать людям вам нечего'],
        opts: [
          { id: 'a', label: 'Пусть при всех откроет свой сарай', then: 'Если мешки там, {keeper} пропал{keeper?|а}. Если {keeper?он|она} успел{keeper?|а} их убрать — вы.',
            roll: { p: (S, c, sc, a) => clamp(0.35 + 0.17 * c.tried.filter(x => x !== 'talk').length + taleRep(a) + taleMean(S, c.wit, a) * 0.4, 0.15, 0.92), winTo: 'keeper', loseTo: 'unbelieved',
              winSay: 'Сарай открывают. На мешках общая метка. {keeper} говорит, что взял{keeper?|а} на хранение, и сам{keeper?|а} себя не слышит', loseSay: 'Сарай открывают. В сарае метла и телёнок. На {hero.acc} смотрят так, что хочется уйти к телёнку' } },
          { id: 'b', label: '«Верни ночью, и я молчу»', then: 'Зерно вернётся. А {keeper} будет знать, что вы знаете.', do: [['refund', '=tot'], ['bond', 'keeper', 'hero', 'debt', '{hero?смолчал|смолчала|смолчали} про ключ', 0.5], ['trust', 'keeper', 'hero', -0.1]], to: 'quiet', say: 'Утром зерна в амбаре ровно столько, сколько было. {keeper} говорит, что обсчитал{keeper?ся|ась}' },
          { id: 'c', label: 'Взять слова назад', then: 'Мир с {keeper.ins}. Кто взял зерно, вы теперь знаете оба.', do: [['rep', 'hero', -0.04]], to: 'unbelieved', say: '{hero} {you?говорит|говорите}, что {hero?ошибся|ошиблась|ошиблись}. {keeper} великодушно кивает' }
        ],
        def: 'c'
      },
      alone: () => ({ to: 'unbelieved' })
    },
    mercy: {
      wait: [2, 3], hot: 1, must: ['thief', 'keeper'],
      scene: {
        cast: ['thief', 'keeper'], follow: true, days: 4,
        prep(S, c, sc) { const t = S._a.get(sc.cast.thief); c.dbl = Math.round(Math.min(c.tot * 2, Math.max(0, t.wealth - 2))); c.dblT = fmtN(c.dbl); },
        title: '{thief} сидит на пороге амбара и ни от чего не отпирается',
        why: (S, c) => { const v = taleById(S, c.tale).v; return [v === 'kin' ? 'зерно ушло в «{=kinG}», к родне: там варят воду. «А вы бы не понесли?»' : v === 'spite' ? 'зерно в реке: {thief} {thief?высыпал|высыпала} его, чтобы осрамить {keeper.acc}. {keeper} бледнеет от злости' : 'зерно продано на сторону. «Все берут, — говорит {thief}. — {thief?Попался|Попалась} я {thief?один|одна}»',
          'всего пропало зерна: {=totN}', 'сход оставил решать вам: вы нашли, вам и судить']; },
        opts: [
          { id: 'a', label: 'Простить, недостачу внести самим', then: '{=totN} из вашего закрома. {thief} этого не забудет. {keeper} тоже.', need: (S, c, sc, a) => a.wealth >= c.tot + 2,
            do: [['store', 'hero', '=tot'], ['bond', 'thief', 'hero', 'debt', '{hero?заплатил|заплатила} за моё воровство', 0.8], ['trust', 'keeper', 'hero', -0.05], ['rep', 'hero', 0.05]], to: 'forgiven', say: '{hero} {you?высыпает|высыпаете} в общий амбар своё зерно. {thief} держит мешок и не может поднять глаз' },
          { id: 'b', label: 'Пусть вернёт вдвое', then: 'Таков обычай. В закроме у {thief.gen} на это найдётся {=dblT}.', do: [['store', 'thief', '=dbl'], ['rep', 'thief', -0.15], ['trust', 'thief', 'hero', -0.15], ['trustAll', '=wit', 'hero', 0.03]], to: 'paid', say: '{thief} носит зерно от себя к амбару до темноты. Помогать {thief?ему|ей} не запрещали, но никто и не помог' },
          { id: 'c', label: 'Изгнать', then: '{thief} уйдёт сегодня. Обиду {thief?он|она} унесёт с собой, места она не занимает.', need: (S, c, sc) => { const g = S._g.get(sc.g); return g && g.leader !== sc.cast.thief && g.members.length > 6; },
            do: [['bond', 'thief', 'hero', 'enemy', 'из-за {hero?него|неё|вас} меня выгнали', 0.8], ['exile', 'thief', 'за кражу из общего амбара'], ['trustAll', '=wit', 'hero', 0.02]], to: 'exiled', say: '{thief} уходит с одним узлом. У последней избы {thief?он|она} оборачивается и находит взглядом {hero.acc}' },
          { id: 'd', label: 'Сказать людям, что зерно нашлось', then: 'Соврёте за {thief?него|неё} всей деревне. {keeper} будет знать.', do: [['bond', 'thief', 'hero', 'debt', '{hero?солгал|солгала} за меня всей деревне', 0.9], ['trust', 'keeper', 'hero', -0.12]],
            roll: { p: 0.65, win: [], winTo: 'covered', lose: [['rep', 'hero', -0.08], ['trustAll', '=wit', 'hero', -0.08]], loseTo: 'exposed', winSay: '{hero} {you?говорит|говорите}, что мешки нашлись под соломой. Верят, потому что так спокойнее', loseSay: '{hero} {you?говорит|говорите}, что мешки нашлись. Просят показать' } }
        ],
        def: 'b'
      },
      lost: () => ({ to: 'ran', say: 'Наутро порог амбара пуст: {thief} не стал{thief?|а} ждать решения' }),
      alone: () => ({ to: 'paid', do: [['store', 'thief', '=pen'], ['rep', 'thief', -0.15]], say: 'Сход решает сам: {thief} вернёт, сколько найдёт, и год не подаст голоса' })
    },
    again: {
      wait: [45, 100], must: ['keeper'],
      begin: (S, T) => ({ do: [['loss', '=pen']] }),
      scene: {
        cast: ['keeper'], days: 5, can: (S, T) => T.c.wrong === 'floor' || T.c.wrong === 'keeper' || S._a.has(T.cast[T.c.wrong]),
        title: 'Из амбара снова ушло зерно',
        why: (S, c) => [c.wrong === 'floor' ? 'под полом всё забито наглухо, а зерна не хватает опять' : c.wrong === 'keeper' ? 'ключ с того схода у вас самих, а зерна не хватает опять' : `{${c.wrong}} с того схода из дома почти не выходит, и это видели все`,
          c.wrong === 'floor' ? 'значит, люди всё-таки при чём' : 'значит, назвали вы не того', 'пока это знаете вы и {keeper}'],
        opts: [
          { id: 'a', label: 'Выйти к людям и сказать, что ошиблись', then: 'Стыд пройдёт. {=wrongN} это запомнит, и деревня тоже.', need: (S, c) => c.wrong !== 'floor',
            do: (S, c) => [['rep', 'hero', -0.02], ['mend', c.wrong, 'hero', 'вина признана при всех'], ['rep', c.wrong, 0.12], ['trust', c.wrong, 'hero', 0.2], ['trustAll', '=wit', 'hero', 0.03]], to: 'owned', say: (S, c) => `{hero} {you?говорит|говорите} при всех: «{${c.wrong}} {${c.wrong}?не виноват|не виновата}. Это я». Тишина. Потом {${c.wrong}} кивает` },
          { id: 'b', label: 'Искать дальше', then: 'Второй раз ошибаться нельзя.', need: (S, c) => !c.again && S._a.has(taleById(S, c.tale).cast.s1) && S._a.has(taleById(S, c.tale).cast.s2),
            to: 'clue', set: (S, c) => ({ out: c.wrong, again: 1, tried: c.tried.slice(0, 1).filter(x => x !== 'night'), how: 'night' }), do: [['tire', 'hero', 0.08]], say: '{hero} снова {you?берёт|берёте} тулуп' },
          { id: 'c', label: 'Уговорить {keeper.acc} молчать', then: 'Счёт поправят. Обида останется неправленой.', do: [['trust', 'keeper', 'hero', -0.05]], to: 'hushed', say: '{keeper} переписывает зарубки на бирке. Теперь сходится' }
        ],
        prep(S, c) { const T = taleById(S, c.tale); c.wrongN = c.wrong === 'floor' ? '' : (personOf(S, T.cast[c.wrong]) || {}).name; },
        def: 'c'
      },
      alone: () => ({ to: 'hushed' })
    },
    crowd: {
      wait: [4, 12], must: ['s1', 'keeper'],
      scene: {
        cast: ['s1', 'keeper'], days: 3, can: (S, T) => !T.c.aside,
        title: 'Люди стоят у ворот {s1.gen}',
        why: (S, c) => ['про пропажу знают все', c.why1, 'вора никто не видел, но смотрят все в одну сторону'],
        opts: [
          { id: 'a', label: 'Встать в воротах: «Сперва докажите»', then: 'Послушают, если вас уважают. Не послушают — подозревать будут и вас.',
            do: [['bond', 's1', 'hero', 'debt', '{hero?заслонил|заслонила} меня от толпы', 0.6]],
            roll: { p: (S, c, sc, a) => clamp(0.4 + taleRep(a) + taleMean(S, c.wit, a) * 0.6, 0.15, 0.9), win: [['rep', 'hero', 0.03]], winTo: 'stood', lose: [['tire', 'hero', 0.12], ['trustAll', '=wit', 'hero', -0.04]], loseTo: 'mob',
              winSay: '{hero} {you?стоит|стоите} в воротах {s1.gen}, пока людям не становится холодно', loseSay: '{hero.acc} отодвигают плечом — вежливо, но вместе с воротами' } },
          { id: 'b', label: 'Стоять со всеми', then: 'Вместе не страшно. И не стыдно, пока не разойдутся.', do: [['bond', 's1', 'hero', 'rival', '{hero?стоял|стояла|стояли} у моих ворот со всеми', 0.5]], to: 'mob', set: { me: 1 }, say: '{hero} {you?стоит|стоите} со всеми и громче всех {you?молчит|молчите}' },
          { id: 'c', label: 'Закрыть свою дверь', then: 'Утром расскажут, чем кончилось.', to: 'mob', say: '{hero} {you?закрывает|закрываете} дверь. Слышно всё равно всё' }
        ],
        def: 'c'
      },
      lost: () => ({ to: 'unknown' }),
      alone: () => ({ to: 'mob' })
    }
  },
  ends: {
    mob: { word: 'вора назначила толпа', do: (S, T) => [['store', 's1', '=pen'], ['rep', 's1', -0.12], ['trustAll', '=wit', 's1', -0.08]],
      say: (S, c, sc) => { const T = S.tales.done[0]; return T.c.cul === 's1' ? 'С {s1.gen} берут пеню за общий амбар. Зерно больше не пропадает: на этот раз толпа угадала' : `С {s1.gen} берут пеню за общий амбар. А через месяц ${thiefTruth(S, T)}. Пеню {s1.dat} забывают вернуть`; },
      mark: (S, T) => (T.c.cul === 's1' ? null : { k: 'wronged', who: T.cast.s1, g: T.g, mine: T.c.me ? 1 : 0 }) },
    stood: { word: 'толпу остановили', say: (S, c, sc) => { const T = S.tales.done[0]; return T.c.cul === 's1' ? 'Месяц спустя {s1} {s1?сам|сама} приносит в амбар {=totT}. Почему, не объясняет. Смотрит при этом на {hero.acc}' : `Проходит месяц, и ${thiefTruth(S, T)}. У ворот {s1.gen} больше никто не стоит`; } },
    hole: { word: 'виноват был барсук', say: 'Нору забивают камнем, барсука — выселяют. {s1} и {s2} впервые за месяц здороваются друг с другом' },
    keeper: { word: 'попался тот, кто считал', do: [['refund', '=tot'], ['rep', 'keeper', -0.25], ['trustAll', '=wit', 'keeper', -0.3], ['trustAll', '=wit', 'hero', 0.1], ['bond', 'keeper', 'hero', 'enemy', '{hero?открыл|открыла} мой сарай перед всей деревней', 0.8]], say: 'Ключ от амбара теперь висит на гвозде у колодца. Так, решили, надёжнее', mark: (S, T) => ({ k: 'shamed', who: T.cast.keeper, g: T.g }) },
    unbelieved: { word: 'правду не доказали', do: [['bond', 'keeper', 'hero', 'enemy', '{hero?знает|знает|знаете} про ключ', 0.6]], say: '{keeper} по-прежнему считает общее зерно. Считает хорошо: недостачи больше нет ни разу' },
    quiet: { word: 'вернули ночью и промолчали' },
    forgiven: { word: 'вора простили', mark: (S, T) => ({ k: 'spared', who: T.cast.thief, g: T.g }) },
    paid: { word: 'вор вернул вдвое' },
    exiled: { word: 'вора изгнали', mark: (S, T) => ({ k: 'exiled', who: T.cast.thief, g: T.g }) },
    covered: { word: 'вора прикрыли', mark: (S, T) => ({ k: 'spared', who: T.cast.thief, g: T.g }) },
    exposed: { word: 'ложь раскрылась', do: [['store', 'thief', '=pen'], ['rep', 'thief', -0.15]], say: 'Показать нечего. Теперь в деревне двое, кому не доверят ключ: {thief} и {hero}' },
    ran: { word: 'вор ушёл сам', rare: 1 },
    owned: { word: 'ошибку признали', say: (S, c, sc) => `Вора больше не ищут. ${(t => t[0].toUpperCase() + t.slice(1))(thiefTruth(S, S.tales.done[0]))} — но это уже летом` },
    hushed: { word: 'счёт поправили, обиду нет', mark: (S, T) => (T.c.wrong && T.c.wrong !== 'floor' ? { k: 'wronged', who: T.cast[T.c.wrong], g: T.g, mine: 1 } : null) },
    unknown: { word: 'вора так и не нашли', rare: 1, say: 'Вора так и не нашли. На амбар вешают второй засов и на том успокаиваются' }
  }
});

/* 2. A widow and the debt of a dead man. Turns: the debt was real, was paid back already, was half of what is asked */
const widowMate = (S, p, q) => p && q && !p.spouse && !q.spouse && p.sex !== q.sex && !kin(p, q) && Math.abs(p.age - q.age) <= 18 && q.age < 60 && p.age < 60;
// who is to be her second husband: the creditor himself, one of his own, or another single man, of this village or the next, whom he brings
function widowGroom(S, T) {
  const w = taleP(S, T, 'wid'), r = taleP(S, T, 'cred'), g = S._g.get(T.g); if (!w || !r || !g) return null;
  const at = m => { const o = m.group && S._g.get(m.group); return o && o.home && !o.dead ? Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y) : 1e9; };
  const L = S.agents.filter(m => m.group && m.id !== S.hero.id && m.age >= 18 && !m.spouse && m.role !== 'leader' && widowMate(S, w, m) && !unfree(m) && !m.vow && at(m) < 480 && !taleTwins(S, [w.id, r.id, T.cast.wit, m.id].filter((x, i, L) => L.indexOf(x) === i)) && (m === r || !taleBusy(S, m.id)));
  const near = m => (m === r ? 4 : (m.mother === r.id || m.father === r.id ? 2 : kin(m, r) ? 1 : 0) + (m.group === g.id ? 1.5 : 0));
  return L.sort((x, y) => near(y) - near(x) || Math.abs(x.age - w.age) - Math.abs(y.age - w.age) || x.id - y.id)[0] || null;
}
const widowNext = (S, c) => { const T = taleById(S, c.tale) || c; return widowGroom(S, T) ? 'own' : 'taken'; };
// the days to the middle of the coming autumn: when a debt till the harvest falls due
function harvestIn(S) { for (let d = 60; d < 430; d += 5) if (seasonOf(S.tick + d, S.climate) === 3) return d + 30; return 240; }
taleAdd({
  key: 'widow', name: 'Долг покойного', far: 1, must: ['wid', 'cred'], w: 1.6,
  find(S, g, a) {
    if (!g.home || g.members.length < 6) return null;
    const F = taleFolk(S, g, a);
    for (const w of F.filter(m => m.widowT && S.tick - m.widowT > 12 && S.tick - m.widowT < 300 && !m.spouse).sort((x, y) => x.id - y.id)) {
      const d = Object.values(S.shades || {}).find(x => x.spouse === w.id && S.tick - x.died < 330); if (!d) continue;
      const cred = F.filter(m => m !== w && m.id !== a.spouse && m.wealth >= 12 && !kin(m, w)).sort((x, y) => y.wealth * (1.3 - y.coop) - x.wealth * (1.3 - x.coop) || x.id - y.id)[0]; if (!cred) continue;
      const wit = F.filter(m => m !== w && m !== cred && m.id !== a.spouse && m.age >= 22 && m.id !== cred.spouse && !kin(m, cred)).sort((x, y) => trustOf(S, y, w) - trustOf(S, x, w) || x.id - y.id)[0]; if (!wit) continue;
      const v = Math.round(clamp(Math.min(cred.wealth * 0.5, w.wealth * 0.8 + 2), 6, 40)), hv = harvestIn(S), kids = (S.kids || []).filter(k => k.mo === w.id || k.fa === w.id).length;
      return { cast: { wid: w.id, cred: cred.id, wit: wit.id }, c: { v, vT: fmtM(v), h: Math.round(v / 2), hT: fmtM(Math.round(v / 2)), hN: fmtN(Math.round(v / 2)), dead: d.name, dGen: nameCase(d, 'genitive'), df: d.sex === 'f' ? 1 : 0, kids, kidsT: kids ? `на руках ${taleNum(kids)} ${kids === 1 ? 'ребёнок' : 'детей'}` : 'детей нет', proof: 0, lie: 0, hvT: S.tick + hv, kn: kids, gname: g.name },
        s: kin(d, a) || kin(w, a) ? 2 : 1 };
    }
    return null;
  },
  turns: ['true', 'paid', 'half'],
  first: 'claim',
  stages: {
    claim: {
      wait: [2, 10],
      scene: {
        cast: ['wid', 'cred'], who: 'cred', days: 4,
        title: '{cred} {cred?пришёл|пришла} к {wid.dat} за долгом покойн{=dEnd}',
        prep(S, c) { c.dEnd = c.df ? 'ой' : 'ого'; c.term = c.hvT - S.tick + 50; },
        why: (S, c) => [`${c.dead} будто бы ${c.df ? 'брала' : 'брал'} {=vT} и не ${c.df ? 'вернула' : 'вернул'}`, `${c.df ? 'сама она' : 'сам он'} об этом никому не ${c.df ? 'говорила' : 'говорил'}, а теперь не спросишь`, `{wid?он остался один|она осталась одна}, ${c.kidsT}`, '{cred} {cred?согласен|согласна} и на поле вместо зерна'],
        opts: [
          { id: 'a', label: 'Заплатить за {wid.acc}: {=vT}', then: 'Долга не станет сегодня же. Был ли он, вы не узнаете. Может быть.', need: (S, c, sc, a) => a.wealth >= c.v + 2,
            do: [['grain', 'hero', 'cred', '=v'], ['bond', 'wid', 'hero', 'debt', '{hero?заплатил|заплатила} за меня чужой долг', 0.7], ['trust', 'cred', 'hero', 0.04]], to: 'after', set: { paid: 1 }, say: '{hero} {you?отсыпает|отсыпаете} {cred.dat} {=vT}. {wid} считает вместе с {cred?ним|ней}, вслух' },
          { id: 'b', label: 'Спросить, кто видел, как давали', then: 'Долг без свидетеля — просто рассказ. Может быть, рассказ и есть.', do: [['trust', 'cred', 'hero', -0.05]], to: 'wit', say: '«Кто видел?» — {you?спрашивает|спрашиваете} {hero}. {cred} называет покойн{=dEnd}' },
          { id: 'c', label: 'Поручиться: отдаст после жатвы', then: 'До жатвы {cred} отстанет. Не наберёт {wid} — спросят с вас.', do: [['oathGrain', 'wid', 'cred', '=v', '=term', '=wit'], ['trust', 'wid', 'hero', 0.12]], to: 'harvest', say: '{hero} {you?ручается|ручаетесь} за {wid.acc} при людях. {cred} {cred?доволен|довольна}: теперь должников двое' },
          { id: 'd', label: 'Не вмешиваться', then: 'Чужой двор, чужой покойник. Разберутся.', to: 'taking', say: '{hero} {you?говорит|говорите}, что в чужие счёты не {you?лезет|лезете}' }
        ],
        def: 'd'
      },
      alone: () => ({ to: 'taking' })
    },
    taking: { // no one stood up
      wait: [2, 8],
      alone: (S, T) => ({ to: widowNext(S, T), do: [['grain', 'wid', 'cred', '=v'], ['bond', 'wid', 'cred', 'enemy', '{cred?обобрал|обобрала} меня сразу после похорон', 0.6]], say: '{cred} уносит у {wid.gen} {=givenT}. Соседи смотрят из окон, чтобы не выходить', set: { givenT: fmtM(Math.round(Math.min(T.c.v, Math.max(0, taleP(S, T, 'wid').wealth)) * 10) / 10) } })
    },
    wit: {
      wait: [3, 9], must: ['wid', 'cred', 'wit'],
      lost: (S, T, role) => (role === 'wit' ? { to: 'court', say: 'Свидетеля больше нет: придётся говорить без него' } : null),
      scene: {
        cast: ['wit', 'cred', 'wid'], who: 'wit', near: ['wit', 'cred', 'wid'], days: 4,
        title: '{wit} отводит вас за угол и сперва оглядывается',
        why: (S, c) => { const v = taleById(S, c.tale).v, he = c.df ? 'она' : 'он'; return v === 'paid' ? [`«${c.df ? 'Вернула' : 'Вернул'} ${he}. Ещё до снега, я телегу {wit?держал|держала}»`, '«Только при {cred.pre} я этого не скажу»', '{cred} из тех, у кого полдеревни в долгу']
          : v === 'half' ? [`«${c.df ? 'Брала' : 'Брал'}, да не столько. {=hT}, не больше»`, '«{cred} всегда так считает: одна в закром, одна в память»', '«На сход? Нет, на сход я не хочу»']
          : [`«${c.df ? 'Брала' : 'Брал'}. При мне отсыпали, всё честно»`, `«${c.df ? 'Она' : 'Он'} ещё ${c.df ? 'просила' : 'просил'} {wid.dat} не говорить»`, 'значит, {cred} не врёт, а жалко всё равно {wid.acc}']; },
        opts: [
          { id: 'a', label: 'Уговорить сказать это на сходе', then: 'Согласится, если верит вам больше, чем боится {cred.gen}.', need: (S, c) => taleById(S, c.tale).v !== 'true',
            roll: { p: (S, c, sc, a) => clamp(0.4 + trustOf(S, S._a.get(sc.cast.wit), a) * 0.7 + taleRep(a), 0.15, 0.9), winTo: 'court', winSet: { proof: 1 }, loseTo: 'court', loseSet: { proof: 0 }, winSay: '{wit} долго трёт шею и говорит: «Ладно. Но стоять буду сзади»', loseSay: '{wit} вспоминает, что {wit?ему|ей} пора. Куда, {wit?он|она} придумывает на ходу' } },
          { id: 'b', label: 'Дать {wit.dat} 2 меры зерна за смелость', then: 'Смелости прибавится. Только купленный свидетель хуже никакого, если узнают.', need: (S, c, sc, a) => taleById(S, c.tale).v !== 'true' && a.wealth >= 4, do: [['grain', 'hero', 'wit', 2]], to: 'court', set: { proof: 1, bought: 1 }, say: '{wit} берёт мешок и сразу вспоминает ещё две подробности' },
          { id: 'c', label: 'Уговорить {cred.acc} ждать до жатвы', then: 'Долг честный. Но и ждать можно по-честному.', need: (S, c) => taleById(S, c.tale).v === 'true', do: [['oathGrain', 'wid', 'cred', '=v', '=term', '=wit'], ['trust', 'cred', 'hero', 0.05]], to: 'harvest', say: '{cred} соглашается ждать, раз вы за {wid.acc} отвечаете. Когда это вы успели сказать, вы не помните' },
          { id: 'd', label: 'На сходе сказать, что свидетелей нет', then: '{wit} промолчит, если вы попросите. Врать будете вы.', need: (S, c) => taleById(S, c.tale).v === 'true', to: 'court', set: { lie: 1 }, say: '{hero} {you?просит|просите} {wit.acc} забыть этот разговор. {wit} кивает и, похоже, запоминает его навсегда' },
          { id: 'e', label: 'Дальше не лезть', then: 'Вы узнали правду. Что с ней делать, решат другие.', to: 'taking', say: '{hero} {you?благодарит|благодарите} {wit.acc} за разговор. На том и кончается' }
        ],
        def: 'e'
      },
      alone: () => ({ to: 'taking' })
    },
    court: {
      wait: [4, 10],
      scene: {
        cast: ['cred', 'wid'], who: 'cred', days: 4,
        title: 'Сход слушает {cred.acc} и {wid.acc}',
        why: (S, c) => ['{cred} повторяет своё: {=vT}, и ни зерном меньше', c.lie ? 'свидетель у {cred.gen} был, но об этом знаете только вы двое' : c.proof ? (c.bought ? 'ваш свидетель здесь и говорит даже больше, чем вы платили' : 'ваш свидетель здесь и держится за чужие спины') : 'свидетеля у вас нет, есть только ваше слово', '{wid} смотрит в землю'],
        opts: [
          { id: 'a', label: 'Говорить за {wid.acc} до конца', then: 'Либо долга нет вовсе, либо платить {wid?ему|ей} всё.',
            roll: { p: (S, c, sc, a) => clamp((c.lie ? 0.5 : c.proof ? 0.8 : 0.35) + taleRep(a) + taleMean(S, c.wit, a) * 0.3, 0.1, 0.95), win: [['trust', 'wid', 'hero', 0.25], ['bond', 'wid', 'hero', 'debt', '{hero?отстоял|отстояла} меня на сходе', 0.7], ['bond', 'cred', 'hero', 'rival', '{hero?отнял|отняла} у меня мой долг на сходе', 0.5]],
              winTo: (S, c) => (taleById(S, c.tale).v === 'half' ? 'halved' : 'cleared'), lose: [['bond', 'cred', 'hero', 'rival', 'на сходе {hero?назвал|назвала|назвали} меня лжецом', 0.5]], loseTo: (S, c) => (c.lie ? 'liar' : c.bought ? 'bought' : 'taking'),
              winSay: (S, c) => (c.lie ? 'Свидетелей нет, и сход решает: нет и долга. {cred} смотрит на вас и всё понимает' : 'Сход шумит, потом стихает, потом решает: {wid} столько не {wid?должен|должна}'), loseSay: (S, c) => (c.lie ? 'Из задних рядов вдруг говорят: «А я видел». Это не ваш свидетель. Это другой' : c.bought ? '«А что у тебя в мешке?» — спрашивает {cred} у свидетеля. Сход смеётся, но недолго' : 'Сход слушает, вздыхает и решает: слово {cred.gen} старше') } },
          { id: 'b', label: 'Предложить пополам', then: '{=hN}, и больше об этом не говорят. Правда останется при вас.', do: [['grain', 'wid', 'cred', '=h'], ['trust', 'wid', 'hero', 0.08], ['trust', 'cred', 'hero', -0.02], ['trustAll', '=wit', 'hero', 0.03]], to: 'halved', say: '«Пополам», — {you?говорит|говорите} {hero}. Все согласны, и все немного недовольны. Сход любит такие решения' },
          { id: 'c', label: 'Промолчать', then: 'Пусть решают старшие.', to: 'taking', say: '{hero} {you?молчит|молчите}. {wid} один раз оглядывается' }
        ],
        def: 'c'
      },
      alone: (S, T) => (T.c.proof ? { to: 'cleared', say: 'Свидетель говорит на сходе сам, и сход верит' } : { to: 'taking' })
    },
    harvest: {
      wait: (S, T) => { const d = Math.max(20, T.c.hvT - S.tick); return [d, d + 12]; },
      lost: () => ({ to: 'void' }),
      scene: {
        cast: ['cred', 'wid'], who: 'cred', days: 5,
        prep(S, c, sc) { const w = S._a.get(sc.cast.wid), o = (S.oaths || []).find(x => x.k === 'grain' && x.by === w.id && x.to === sc.cast.cred && x.st === 'open'); if (!o) return false; c.word = o.id; c.have = Math.floor(clamp(w.wealth * 0.7 - 2 * c.kn - 3, 0, c.v)); c.lack = c.v - c.have; c.haveT = fmtM(c.have); c.lackT = fmtM(c.lack); c.lackG = fmtG(c.lack); },
        title: 'Жатва прошла, и {cred} {cred?пришёл|пришла} за своим',
        why: (S, c) => [c.lack > 0 ? '{wid} может отдать {=haveT} и не остаться {wid?голодным|голодной}; не хватает {=lackG}' : 'у {wid.gen} набралось всё, до последней меры', 'за {wid.acc} ручались вы, при людях', '{cred} уже {cred?посмотрел|посмотрела} на ваш закром'],
        opts: [
          { id: 'a', label: 'Добавить недостающее: {=lackT}', then: 'Поручились — значит, поручились.', need: (S, c, sc, a) => c.lack > 0 && a.wealth >= c.lack + 1, do: [['grain', 'hero', 'wid', '=lack'], ['oathPay', '=word', 'all'], ['bond', 'wid', 'hero', 'debt', '{hero?доплатил|доплатила} за меня, как {hero?обещал|обещала}', 0.8], ['rep', 'hero', 0.05]], to: (S, c) => widowPaid(S, c), say: '{hero} {you?досыпает|досыпаете} {=lackT}. {cred} пересчитывает и впервые не находит, что сказать' },
          { id: 'b', label: '{wid} отдаст {wid?сам|сама}', then: 'Сколько есть. Остальное — между {wid?ним|ней} и {cred.ins}.', do: [['oathPay', '=word', 'all'], ['trust', 'wid', 'hero', -0.05]], to: (S, c) => widowPaid(S, c), say: '{wid} выносит мешки {wid?сам|сама}. Помощи не просит, и это слышно' },
          { id: 'c', label: 'Сказать, что ручались не так', then: 'Каждый слышал, как. {cred} начнёт с {wid.gen}, а деревня — с вас.', do: [['oathEnd', '=word', 'broken', 'поручитель отступился'], ['rep', 'hero', -0.1], ['bond', 'wid', 'hero', 'rival', '{hero?отступился|отступилась|отступились} от своего поручительства', 0.6], ['bond', 'cred', 'hero', 'rival', '{hero?отступился|отступилась|отступились} от своего поручительства', 0.4]], to: 'broken', say: '{hero} {you?объясняет|объясняете}, что имел{hero?|а|и} в виду другое. Другого никто не помнит' }
        ],
        def: 'b'
      },
      alone: (S, T) => ({ to: 'void' })
    },
    after: { // the hero paid
      wait: [70, 150], must: ['wid'],
      scene: {
        cast: ['wit', 'cred', 'wid'], who: 'wit', near: ['wit', 'cred'], days: 5, can: (S, T) => T.v !== 'true' && S._a.has(T.cast.wit) && taleP(S, T, 'wit').group === T.g && S._a.has(T.cast.cred) && taleP(S, T, 'cred').group === T.g,
        title: '{wit} не может больше молчать и выбирает для этого вас',
        why: (S, c) => [taleById(S, c.tale).v === 'paid' ? `«Тот долг ${c.df ? 'она вернула сама' : 'он вернул сам'}, ещё до снега. Ты {hero?заплатил|заплатила} второй раз»` : '«Там и долга-то было {=hN}. Остальное {cred} {cred?придумал|придумала} у гроба»', '«Я {wit?видел|видела}. Я {wit?боялся|боялась}»', '{cred} всю зиму здоровается с вами особенно тепло'],
        prep(S, c) { c.ret = taleById(S, c.tale).v === 'paid' ? c.v : c.v - c.h; c.retT = fmtM(c.ret); },
        opts: [
          { id: 'a', label: 'Требовать своё при людях', then: 'Вернёт {=retT}, если {wit} повторит это вслух.', roll: { p: (S, c, sc, a) => clamp(0.5 + trustOf(S, S._a.get(sc.cast.wit), a) * 0.5 + taleRep(a), 0.2, 0.9), win: [['grain', 'cred', 'hero', '=ret'], ['rep', 'cred', -0.2], ['rep', 'hero', 0.04], ['bond', 'cred', 'hero', 'enemy', '{hero?ославил|ославила} меня перед всей деревней', 0.6]], winTo: 'unmasked', lose: [['bond', 'cred', 'hero', 'enemy', 'без свидетеля {hero?назвал|назвала|назвали} меня вором', 0.6], ['rep', 'hero', -0.03]], loseTo: 'shrug',
            winSay: '{wit} говорит тихо, но в тишине. {cred} возвращает {=retT} и до весны ходит задами', loseSay: '{wit} открывает рот, смотрит на {cred.acc} и закрывает. Дальше говорите вы, и всё хуже' } },
          { id: 'b', label: 'Сказать {cred.dat} наедине, что знаете', then: 'Зерно не вернётся. Зато {cred} будет с вами очень {cred?вежлив|вежлива}.', do: [['bond', 'cred', 'hero', 'debt', '{hero?знает|знает|знаете} про долг покойного и молчит', 0.6], ['trust', 'cred', 'hero', -0.1]], to: 'held', say: '{hero} {you?рассказывает|рассказываете} {cred.dat} всю историю, не меняя голоса. {cred} предлагает сесть' },
          { id: 'c', label: 'Оставить как есть', then: 'Заплачено за {wid.acc}, а не за правду.', to: 'letgo', say: '{hero} {you?просит|просите} {wit.acc} больше об этом не говорить. {wit} уходит легче, чем {wit?пришёл|пришла}' }
        ],
        def: 'c'
      },
      alone: (S, T) => ({ to: T.v === 'true' ? 'grateful' : 'letgo' })
    },
    own: { // a year of mourning is over; the widow decides for herself
      wait: (S, T) => { const d = Math.max(80, (taleP(S, T, 'wid').widowT || 0) + 366 - S.tick); return [d, d + 50]; }, // a year of mourning
      begin(S, T) { const m = widowGroom(S, T); if (m) T.cast.groom = m.id; },
      check(S, T) { if (widowMate(S, taleP(S, T, 'wid'), taleP(S, T, 'groom'))) return null; const m = widowGroom(S, T); if (m) { T.cast.groom = m.id; return null; } return { to: 'taken' }; },
      scene: {
        cast: ['wid', 'groom', 'cred'], near: ['wid', 'cred'], days: 5,
        title: '{wid} {wid?решил|решила} за всех: свадьба с {groom.ins}',
        why: (S, c) => ['год вдовства прошёл', '«Долг станет приданым, — говорит {wid}. — А так до старости платить»', (T => (T.cast.groom === T.cast.cred ? '' : kin(taleP(S, T, 'groom'), taleP(S, T, 'cred')) ? '{groom} — родня {cred.gen}: двор останется у них' : taleP(S, T, 'groom').group !== T.g ? `{groom}${taleP(S, T, 'groom').group ? ` из «${groupName(S, taleP(S, T, 'groom').group)}»` : ''}, тоже {groom?должник|должница} {cred.gen}` : '{groom} — тоже {groom?должник|должница} {cred.gen}, {cred} и {cred?сосватал|сосватала}'))(taleById(S, c.tale)), c.kids ? 'дети уже знают и на {groom.acc} не смотрят' : 'сундук уже перевезли'],
        opts: [
          { id: 'a', label: 'Пожелать им добра', then: 'Это {wid?его|её} жизнь и {wid?его|её} счёт.', do: [['wed', 'wid', 'groom'], ['trust', 'wid', 'hero', 0.05]], to: 'wedded', say: '{hero} {you?желает|желаете} добра. Получается почти искренне' },
          { id: 'b', label: 'Отговорить', then: 'Послушает, если верит вам. Не послушает — вы испортите свадьбу и больше ничего.', roll: { p: (S, c, sc, a) => clamp(0.3 + trustOf(S, S._a.get(sc.cast.wid), a) * 0.8, 0.1, 0.8), win: [['grain', 'hero', 'wid', 3], ['trust', 'wid', 'hero', 0.1], ['bond', 'groom', 'hero', 'rival', '{hero?расстроил|расстроила|расстроили} мою свадьбу', 0.6]], winTo: 'free', lose: [['wed', 'wid', 'groom'], ['trust', 'wid', 'hero', -0.15]], loseTo: 'wedded',
            winSay: '«И правда, — говорит {wid}. — Сундук-то мой». Сундук везут обратно', loseSay: '{wid} слушает до конца, благодарит и идёт готовить свадьбу. «А ты где {hero?был|была}, когда мешки выносили?»' } },
          { id: 'c', label: 'Позвать {wid.acc} к себе в дом', then: 'Ответит по сердцу, если оно у вас с {wid?ним|ней} было.', need: (S, c, sc, a) => widowMate(S, S._a.get(sc.cast.wid), a),
            roll: { p: (S, c, sc, a) => clamp(0.3 + trustOf(S, S._a.get(sc.cast.wid), a) * 0.9 + taleRep(a), 0.1, 0.9), win: [['wed', 'wid', 'hero'], ['bond', 'groom', 'hero', 'rival', '{hero?увёл|увела} свадьбу у меня из-под носа', 0.7]], winTo: 'mine', lose: [['wed', 'wid', 'groom'], ['trust', 'wid', 'hero', 0.03]], loseTo: 'wedded',
              winSay: '{wid} молчит так долго, что {hero} {you?успевает|успеваете} пожалеть. Потом говорит: «Сундук тяжёлый. Бери за тот край»', loseSay: '«Поздно, — говорит {wid} мягко. — И жалеешь ты меня, а не зовёшь»' } }
        ],
        def: 'a'
      },
      alone: () => ({ to: 'wedded', do: [['wed', 'wid', 'groom']], say: '{wid} выходит из долга через свадьбу с {groom.ins}: {cred} прощает мешки, раз двор теперь свой' })
    }
  },
  ends: {
    taken: { word: 'долг взяли, не спросив', mark: (S, T) => ({ k: 'widow', who: T.cast.wid, g: T.g, how: 'bad', cred: T.cast.cred }) },
    cleared: { word: 'долга не признали', mark: (S, T) => ({ k: 'widow', who: T.cast.wid, g: T.g, how: 'good', cred: T.cast.cred }) },
    halved: { word: 'сошлись на половине' },
    liar: { word: 'ложь раскрылась на сходе', do: [['rep', 'hero', -0.1], ['trustAll', '=wit', 'hero', -0.1], ['grain', 'wid', 'cred', '=v']], say: 'Долг взыскивают весь, а {hero.acc} в свидетели больше не зовут' },
    bought: { word: 'свидетель оказался купленным', do: [['rep', 'hero', -0.08], ['trustAll', '=wit', 'hero', -0.07], ['grain', 'wid', 'cred', '=v']], say: 'Правда была на вашей стороне. Мешок оказался тяжелее' },
    kept: { word: 'поручительство сдержано', mark: (S, T) => ({ k: 'widow', who: T.cast.wid, g: T.g, how: 'good', cred: T.cast.cred }) },
    twice: { word: 'заплатили дважды', say: 'Зимой {wit} проговаривается: тот долг был отдан ещё при жизни. {cred} говорит, что {cred?запамятовал|запамятовала}' },
    broken: { word: 'поручитель отступился', mark: (S, T) => ({ k: 'widow', who: T.cast.wid, g: T.g, how: 'bad', cred: T.cast.cred }) },
    void: { word: 'долг решился сам', rare: 1 },
    unmasked: { word: 'обман раскрыли' }, shrug: { word: 'обман не доказали' }, held: { word: 'обман придержали при себе' },
    letgo: { word: 'заплатили и забыли', mark: (S, T) => ({ k: 'widow', who: T.cast.wid, g: T.g, how: 'good', cred: T.cast.cred }) },
    grateful: { word: 'долг был честный, и его закрыли', mark: (S, T) => ({ k: 'widow', who: T.cast.wid, g: T.g, how: 'good', cred: T.cast.cred }), say: '{wid} приносит к вашим воротам первый хлеб нового зерна и уходит, не постучав' },
    wedded: { word: 'долг стал приданым' }, free: { word: 'свадьбы не будет', mark: (S, T) => ({ k: 'widow', who: T.cast.wid, g: T.g, how: 'good', cred: T.cast.cred }) }, mine: { word: 'сундук переехал к вам' }
  }
});
const widowPaid = (S, c) => { const T = taleById(S, c.tale); return T.v === 'paid' && S._a.has(T.cast.wit) ? 'twice' : 'kept'; };
