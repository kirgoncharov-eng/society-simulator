/* ---------- Ш8, первая партия: «Двое у брода» ---------- */
// Two young people whose fathers do not speak, or whose villages are at feud, or of whom one is from a rich yard and the
// other from a poor one (the bonds of 57, S.hostility and the stores are real).
// One of them may be the hero's own child: then he is the father who is asked. Turns: they mean it (love); one of them
// plays with the other to shame the enemy's house (spite); the other father has known for long and is silent (father).
const feudBond = (p, q) => { const b = bondOf(p, q); return b && BOND_W[b[0]] < 0 ? b : null; };
function feudPair(S, g, a, far) {
  const out = [], free = m => m && m.group && m.age >= WED_AGE && m.age < 31 && !m.spouse && !unfree(m) && !m.vow && m.role !== 'leader' && m.id !== S.hero.id && !taleBusy(S, m.id) && !awayOf(S, m) && !mirBusy(S, m.id);
  const parents = m => [m.father, m.mother].map(i => S._a.get(i)).filter(p => p && p.group === m.group && !unfree(p) && !taleBusy(S, p.id));
  const A = g.members.map(id => S._a.get(id)).filter(free), B = S.agents.filter(m => free(m) && S._g.get(m.group).home && !S._g.get(m.group).dead);
  for (const x of A) for (const y of B) {
    if (x === y || x.sex === y.sex || kin(x, y) || Math.abs(x.age - y.age) > 10 || (far && y.group !== g.id)) continue;
    const gy = S._g.get(y.group), hot = gy !== g && (S.hostility[key(g.id, gy.id)] || 0) >= 0.35;
    if (gy !== g && Math.hypot(gy.home.x - g.home.x, gy.home.y - g.home.y) > 480) continue;
    for (const p of parents(x)) for (const r of parents(y)) {
      const own = p.id === S.hero.id ? 1 : 0, b = feudBond(p, r) || feudBond(r, p); const gap = !b && !hot && gy === g && r.wealth > 24 && r.wealth > 2.2 * p.wealth + 6; if ((!b && !hot && !gap) || taleTwins(S, own ? [x.id, y.id, r.id] : [x.id, y.id, p.id, r.id]) || r.id === S.hero.id || p.spouse === r.id) continue;
      if (!own && p.id === a.spouse) continue;
      out.push({ x, y, p, r, own, b, hot, gap, s: (own ? 4 : 0) + (b ? (b[0] === 'enemy' ? 1.6 : 1.2) : hot ? 0.8 : 0.5) + (gy === g ? 0.3 : 0) });
    }
  }
  return out.sort((u, v) => v.s - u.s || u.x.id - v.x.id || u.y.id - v.y.id || u.p.id - v.p.id || u.r.id - v.r.id)[0] || null;
}
const feudLine = (S, c) => (c.gap ? `{pb} {pb?богат|богата}, а ${c.own ? 'у вас в закроме' : 'у {pa.gen} в закроме'} видно дно. {pb} метит выше` : c.b ? (c.own ? 'с {pb.ins} вы не разговариваете: ссора старая' : '{pa} и {pb} не разговаривают: ссора старая') : 'между «{=gname}» и «{=gname2}» вражда, и {pb} из тех, кто её помнит');
const feudKid = (S, c) => (c.own ? '{ka} — {ka?ваш сын|ваша дочь}, {kb} — {kb?сын|дочь} {pb.gen}' : '{ka} — {ka?сын|дочь} {pa.gen}, {kb} — {kb?сын|дочь} {pb.gen}');
const feudSpite = (S, c) => taleById(S, c.tale).v === 'spite';
taleAdd({
  key: 'feud', name: 'Двое у брода', far: 1, must: ['ka', 'kb', 'pb'], w: 2.5,
  find(S, g, a, far) {
    if (!g.home) return null;
    const f = feudPair(S, g, a, far); if (!f) return null;
    const gy = S._g.get(f.y.group), price = Math.round(clamp(a.wealth * 0.35, 5, 25));
    return { cast: { ka: f.x.id, kb: f.y.id, pb: f.r.id, ...(f.own ? {} : { pa: f.p.id }) }, s: f.s,
      c: { own: f.own, b: f.b ? 1 : 0, gap: f.gap ? 1 : 0, gname: g.name, gname2: gy.name, g1: g.id, g2: gy.id, price, priceT: fmtM(price), how: '', clue: '', met: 0 } };
  },
  turns: ['love', 'spite', 'father'],
  first: 'seen',
  stages: {
    seen: {
      wait: [3, 15], apart: ['kb', 'pb'], check: (S, T) => feudOver(S, T),
      scene: {
        cast: ['ka', 'kb'], near: ['ka'], days: 4,
        title: 'У брода стоят двое: {ka} и {kb}',
        why: (S, c) => [feudKid(S, c), feudLine(S, c), 'вас они пока не заметили. Они вообще никого не замечают'],
        opts: [
          { id: 'a', label: 'Спросить {ka.acc} прямо', then: 'Услышите правду. Или то, что {ka} за неё принимает.', to: 'heart', set: { how: 'ask' }, say: 'Вечером {hero} {you?спрашивает|спрашиваете} {ka.acc} прямо. {ka} краснеет так, что можно не отвечать' },
          { id: 'b', label: 'Присмотреться к {kb.dat}', then: 'Неделя на то, чтобы понять, чего {kb?он|она} хочет.', to: 'heart', set: { how: 'watch' }, say: '{hero} {you?начинает|начинаете} ходить к броду за водой. Воды в доме теперь много' },
          { id: 'c', label: (S, c) => (c.own ? 'Запретить видеться' : 'Рассказать {pa.dat}'), then: (S, c) => (c.own ? '{ka} послушается. На словах.' : '{pa} будет вам {pa?благодарен|благодарна}, {ka} — нет.'),
            do: (S, c) => (c.own ? [['trust', 'ka', 'hero', -0.15]] : [['trust', 'pa', 'hero', 0.08], ['trust', 'ka', 'hero', -0.25]]), to: 'night', set: { ban: 1 }, say: (S, c) => (c.own ? '{hero} {you?запрещает|запрещаете} {ka.dat} ходить к броду. {ka} кивает и смотрит в окно, выходящее к броду' : '{hero} {you?рассказывает|рассказываете} {pa.dat}, что {hero?видел|видела|видели}. {pa} молча снимает с гвоздя замок') },
          { id: 'd', label: 'Кашлянуть и пройти мимо', then: 'Они поймут, что вы видели. И что промолчали.', do: [['trust', 'ka', 'hero', 0.08]], to: 'heart', say: '{hero} {you?кашляет|кашляете} и {you?проходит|проходите} мимо. За спиной становится очень тихо' }
        ],
        def: 'd'
      },
      alone: () => ({ to: 'night' })
    },
    heart: {
      wait: [8, 25], apart: ['kb', 'pb'], check: (S, T) => feudOver(S, T),
      scene: {
        cast: ['ka', 'kb', 'pb'], near: ['ka'], days: 5,
        prep(S, c) {
          const v = taleById(S, c.tale).v;
          c.clue = c.how === 'ask' ? (v === 'love' ? '«Второй год уже, — говорит {ka}. — Не ждать же, пока все помрут»' : v === 'father' ? '«{pb} знает, — говорит {ka}. — {pb?Видел|Видела} нас и {pb?отвернулся|отвернулась}»' : '{ka} говорит о {kb.pre} целый час. Что говорил{kb?|а} {kb?сам|сама} {kb}, {ka} вспомнить не может')
            : c.how === 'watch' ? (v === 'love' ? '{kb} ждёт у брода по часу и ни разу не {kb?ушёл первым|ушла первой}' : v === 'father' ? 'за ними присматриваете не {hero?вы один|вы одна}: у ивы стоит {pb} и делает вид, что ищет козу' : '{kb} показывает приятелям подарок {ka.gen}, и все смеются') : '';
        },
        title: (S, c) => (c.own ? '«Отпусти меня к {kb.dat}», — говорит {ka}' : '«Поговори с ними, тебя послушают», — просит {ka}'),
        why: (S, c) => [c.clue, feudLine(S, c), c.gap ? '{pb} о таком и слышать не хочет' : 'пока дворы не помирились, свадьбы не будет'],
        opts: [
          { id: 'a', label: (S, c) => (c.gap ? 'Идти к {pb.dat} сватом' : 'Идти к {pb.dat} говорить о мире'), then: 'Дверь откроют не сразу. Но откроют.', to: 'parley', say: '{hero} {you?надевает|надеваете} чистую рубаху и {you?идёт|идёте} к {pb.dat}' },
          { id: 'b', label: 'Сказать {ka.dat}, что {hero?видел|видела|видели}: над {ka?ним|ней} смеются', then: 'Поверит — будет больно. Не поверит — будет больно позже.', need: (S, c) => c.how === 'watch' && feudSpite(S, c),
            roll: { p: (S, c, sc, a) => clamp(0.35 + trustOf(S, S._a.get(sc.cast.ka), a) * 0.6, 0.15, 0.9), win: [['trust', 'ka', 'hero', 0.15], ['bond', 'ka', 'kb', 'enemy', '{kb?смеялся|смеялась} надо мной с приятелями', 0.7]], winTo: 'parted', lose: [['trust', 'ka', 'hero', -0.2]], loseTo: 'night',
              winSay: '{ka} слушает и не плачет. Утром подарок лежит на пороге: {ka?сам сходил|сама сходила} и {ka?забрал|забрала}', loseSay: '«Тебе просто завидно», — говорит {ka}. Чему именно, {hero} {you?решает|решаете} не уточнять' } },
          { id: 'c', label: 'Собрать им узел: пусть бегут', then: '5 мер зерна на дорогу. Утром {pb} придёт к вам. И не {pb?один|одна}.', need: (S, c, sc, a) => a.wealth >= 7, do: [['grain', 'hero', 'ka', 5], ['bond', 'ka', 'hero', 'debt', '{hero?собрал|собрала|собрали} нам узел в дорогу', 0.7]],
            to: (S, c) => (feudSpite(S, c) ? 'ford' : 'fled'), set: { help: 1 }, say: '{hero} {you?отдаёт|отдаёте} {ka.dat} узел и {you?показывает|показываете}, где в плетне шатается доска' },
          { id: 'd', label: 'Велеть выкинуть это из головы', then: 'Из головы — может быть.', do: [['trust', 'ka', 'hero', -0.15]], to: 'night', set: { ban: 1 }, say: '{hero} {you?говорит|говорите} всё, что положено говорить. {ka} слушает всё, что положено слушать' },
          { id: 'e', label: 'Развести руками', then: 'Решать будут они. Ночью, как водится.', to: 'night', say: '«Не мне решать», — {you?говорит|говорите} {hero}. {ka} кивает: примерно этого и ждали' }
        ],
        def: 'e'
      },
      alone: () => ({ to: 'night' })
    },
    parley: {
      wait: [3, 10], hot: 1, apart: ['kb', 'pb'], check: (S, T) => feudOver(S, T), begin: () => ({ set: { met: 1 } }),
      scene: {
        cast: ['pb', 'ka', 'kb'], near: ['ka'], who: 'pb', days: 4,
        title: '{pb} слушает вас стоя и сесть не предлагает',
        why: (S, c) => { const v = taleById(S, c.tale).v; return [feudLine(S, c), v === 'father' ? 'на столе почему-то уже стоят три чашки' : v === 'spite' ? '{kb} стоит у стены и разглядывает потолок' : '{kb} стоит за дверью, и дверь дышит', '«Говори, — кивает {pb}. — Недолго»']; },
        opts: [
          { id: 'a', label: (S, c) => (c.gap ? 'Прибавить от себя: {=priceT}' : 'Предложить откуп за старое: {=priceT}'), then: (S, c) => (c.gap ? 'Чтобы двор {ka.gen} не казался бедным. {pb} считать умеет.' : 'Обиду взвесят. Зерно — тоже.'), need: (S, c, sc, a) => a.wealth >= c.price + 2, do: [['grain', 'hero', 'pb', '=price']], roll: { p: (S, c) => (taleById(S, c.tale).v === 'love' ? 0.8 : 1), win: [['trust', 'pb', 'hero', 0.1]], winTo: (S, c) => (feudSpite(S, c) ? 'empty' : 'wedding'), lose: [], loseTo: 'night',
            winSay: '{pb} долго смотрит на мешки, потом отодвигает лавку. «Садись уже»', loseSay: (S, c) => (c.gap ? '{pb} берёт зерно — «за беспокойство» — и открывает дверь. С той стороны' : '{pb} берёт зерно — «за старое» — и открывает дверь. С той стороны') } },
          { id: 'b', label: (S, c) => (c.gap ? '«Закром полный, а в доме тихо»' : '«Мы враждуем, а они уже нет»'), then: 'Слова. Зато честные.', roll: { p: (S, c, sc, a) => clamp(0.3 + trustOf(S, S._a.get(sc.cast.pb), a) * 0.4 + taleRep(a) + (taleById(S, c.tale).v === 'love' ? 0 : 0.35), 0.12, 0.92), winTo: (S, c) => (feudSpite(S, c) ? 'empty' : 'wedding'), lose: [['bond', 'pb', 'hero', 'rival', '{hero?приходил|приходила} учить меня жить', 0.4]], loseTo: 'night',
            winSay: '{pb} молчит. Потом говорит в сторону двери: «Заходи, там дует»', loseSay: '{pb} соглашается с каждым словом и выставляет {hero.acc} за порог' } },
          { id: 'c', label: (S, c) => (c.own ? 'Повиниться первым' : 'Запереть {pa.acc} и {pb.acc} в одной избе'), then: (S, c) => (c.own ? 'Кто прав, вы оба забыли. Кто гордый, помните оба.' : 'Либо выйдут друзьями, либо выйдет один.'), need: (S, c) => c.b, roll: { p: (S, c) => (c.own ? 0.85 : 0.55), win: [], winTo: (S, c) => (feudSpite(S, c) ? 'empty' : 'wedding'), winSet: { mend: 1 }, lose: [['trust', 'pb', 'hero', -0.15]], loseTo: 'night',
            winSay: (S, c) => (c.own ? '{hero} {you?говорит|говорите}: «Я {hero?был неправ|была неправа}». {pb} так удивлён{pb?|а}, что забывает обидеться' : 'К полуночи из избы слышна песня. Поют оба, и оба мимо'), loseSay: (S, c) => (c.own ? '«Двадцать лет ждал{pb?|а}, — говорит {pb}. — Подождёшь и ты»' : 'Утром дверь выносят вместе с косяком. {pa} и {pb} уходят в разные стороны, и на лавке остаётся чей-то зуб') } },
          { id: 'd', label: 'Уйти ни с чем', then: 'Вы пробовали. Это не считается.', to: 'night', say: '{hero} {you?благодарит|благодарите} за разговор, которого не было' }
        ],
        def: 'd'
      },
      alone: () => ({ to: 'night' })
    },
    wedding: {
      wait: [20, 50], apart: ['kb', 'pb'], check: (S, T) => feudOver(S, T),
      scene: {
        cast: ['ka', 'kb', 'pb'], near: ['ka'], days: 4,
        prep(S, c, sc, a) { c.gift = Math.round(clamp(a.wealth * 0.15, 3, 10)); c.giftT = fmtM(c.gift); },
        title: '{ka} и {kb}: свадьба, на которую пришли оба двора',
        why: (S, c) => ['столы сдвинули, а лавки — нет: каждый двор сидит на своей', c.gap ? '{pb} в третий раз рассказывает, сколько стоила эта рубаха' : c.mend ? 'за упокой старой ссоры уже выпили' : 'старую ссору пока обходят, как лужу', taleById(S, c.tale).v === 'father' ? '{pb} {pb?подмигивает|подмигивает} вам: «Я это ещё весной {pb?видел|видела}»' : '{kb} держит {ka.acc} за рукав, будто кто-то отнимет'],
        opts: [
          { id: 'a', label: 'Сесть на чужую лавку', then: 'Рядом с {pb.ins}. Все увидят, и так и надо.', do: [['trust', 'pb', 'hero', 0.12]], to: 'peace', say: '{hero} {you?берёт|берёте} свою чашку и {you?пересаживается|пересаживаетесь} к {pb.dat}. Через минуту лавки сдвигают' },
          { id: 'b', label: 'Подарить молодым {=giftT}', then: 'С этого начинается двор. Запомнят, с чьего зерна.', need: (S, c, sc, a) => a.wealth >= c.gift + 2, do: [['grain', 'hero', 'ka', '=gift'], ['bond', 'ka', 'hero', 'debt', 'наш двор {hero?начал|начала|начали} со своего зерна', 0.6]], to: 'peace', say: '{hero} {you?ставит|ставите} мешок посреди стола. {ka} впервые за вечер не знает, что сказать' },
          { id: 'c', label: 'Сказать {pb.dat}, что старое не забыто', then: 'Свадьба свадьбой. Зато честно.', need: (S, c) => !c.gap, do: [['bond', 'pb', 'hero', 'rival', '{hero?вспомнил|вспомнила|вспомнили} старое прямо на свадьбе', 0.5]], to: 'truce', say: '{hero} {you?поднимает|поднимаете} чашку и {you?вспоминает|вспоминаете} всё. Молодые танцуют громче, чтобы не слышать' }
        ],
        def: 'a'
      },
      alone: () => ({ to: 'peace' })
    },
    empty: { // the wedding table without one of the two
      wait: [20, 50], apart: ['kb', 'pb'], check: (S, T) => feudOver(S, T),
      scene: {
        cast: ['ka', 'kb', 'pb'], near: ['ka'], days: 3,
        title: 'Столы накрыты, гости сидят, а {kb.gen} нет',
        why: ['{pb} разводит руками: «{kb?Ушёл|Ушла} на рассвете. {kb?Смеялся|Смеялась}»', 'приятели {kb.gen} говорят, что это была шутка, и ждут, когда станет смешно', '{ka} стоит в праздничном'],
        opts: [
          { id: 'a', label: 'Сказать гостям, что {ka} {ka?сам передумал|сама передумала}', then: 'Соврёте при всех. {ka} сохранит лицо.', do: [['trust', 'ka', 'hero', 0.3], ['bond', 'ka', 'hero', 'debt', 'на моей свадьбе {hero?взял|взяла|взяли} стыд на себя', 0.8]], to: 'jilted', say: '«{ka} {ka?передумал|передумала}, — {you?говорит|говорите} {hero}. — Имеет право». {ka} поднимает голову. Гости начинают есть' },
          { id: 'b', label: 'Спросить ответа с {pb.gen}', then: 'За позор платят. Или дерутся.', roll: { p: (S, c, sc, a) => clamp(0.55 + taleRep(a), 0.2, 0.9), win: [['grain', 'pb', 'hero', '=price'], ['rep', 'kb', -0.15]], winTo: 'jilted', lose: [['tire', 'hero', 0.2], ['bond', 'pb', 'hero', 'enemy', 'подрались за свадебным столом', 0.6]], loseTo: 'jilted',
            winSay: '{pb} выносит зерно и не поднимает глаз. {kb.dat} домой теперь лучше не спешить', loseSay: 'Начинают с {kb.gen}, вспоминают дедов, заканчивают лавками. Посуды жалко' } },
          { id: 'c', label: 'Сесть и есть: не пропадать же', then: 'Стыд — это когда гости уходят голодными.', do: [['trustAll', '=wit', 'hero', 0.03], ['trust', 'ka', 'hero', 0.1]], to: 'jilted', say: '{hero} {you?садится|садитесь} и {you?тянет|тянете} к себе блюдо. За {hero?ним|ней|вами} садятся остальные. К вечеру {ka} тоже что-то ест' }
        ],
        def: 'c'
      },
      alone: () => ({ to: 'jilted' })
    },
    night: {
      wait: [15, 40], hot: 1, apart: ['kb', 'pb'], check: (S, T) => feudOver(S, T) || (T.v === 'spite' && S.tick >= T.due ? { to: 'ford' } : null),
      scene: {
        cast: ['ka', 'kb'], near: ['ka'], days: 2,
        title: 'Ночью в окно скребутся: {ka} с узлом, а у плетня — {kb}',
        why: (S, c) => [c.ban ? 'запрет продержался дольше, чем вы думали' : c.gap ? '{pb} так и не {pb?согласился|согласилась}' : 'дворы так и не помирились', '«Мы уходим. Совсем, — шепчет {ka}. — {=ask}»', 'до света часа три'],
        prep(S, c) { c.ask = c.own ? 'Не поминай лихом' : 'Не говори никому хоть до утра'; c.canPar = c.met ? 0 : 1; },
        opts: [
          { id: 'a', label: 'Отдать им свой тулуп и 4 меры зерна', then: 'Уйдут. Но хотя бы не замёрзнут.', need: (S, c, sc, a) => a.wealth >= 6, do: [['grain', 'hero', 'ka', 4], ['bond', 'ka', 'hero', 'debt', '{hero?отдал|отдала|отдали} нам в дорогу свой тулуп', 0.8]], to: 'fled', set: { help: 1 }, say: '{hero} {you?отдаёт|отдаёте} тулуп. {ka} хочет что-то сказать, но {kb} тянет {ka?его|её} за рукав' },
          { id: 'b', label: '«До утра ждите. Утром пойду к {pb.dat}»', then: 'Поверят, если вам есть за что верить.', need: (S, c) => c.canPar, roll: { p: (S, c, sc, a) => clamp(0.45 + trustOf(S, S._a.get(sc.cast.ka), a) * 0.6, 0.15, 0.92), winTo: 'parley', loseTo: 'fled', winSay: 'Они садятся на лавку у печи, не выпуская узла. К утру узел спит между ними, как третий', loseSay: '{ka} качает головой. Когда {hero} {you?выходит|выходите} на крыльцо, следы уже заносит' } },
          { id: 'c', label: (S, c) => (c.own ? 'Поднять весь дом' : 'Крикнуть {pa.acc}'), then: 'Не уйдут. И не простят.', do: [['trust', 'ka', 'hero', -0.4], ['bond', 'ka', 'hero', 'enemy', '{hero?выдал|выдала|выдали} нас в ту ночь', 0.7]], to: 'locked', say: 'Свет, крик, собаки. {kb} уходит через плетень. {ka} остаётся по эту сторону' },
          { id: 'd', label: 'Сделать вид, что спите', then: 'Утром удивитесь вместе со всеми.', to: 'fled', say: '{hero} {you?лежит|лежите} и {you?слушает|слушаете}, как шаги становятся тише. Утром {hero} очень {you?удивляется|удивляетесь}' }
        ],
        def: 'd'
      },
      alone: (S, T) => ({ to: T.v === 'spite' ? 'ford' : 'fled' })
    },
    ford: { // only one of the two came
      wait: [1, 3], hot: 1, apart: ['kb', 'pb'], check: (S, T) => feudOver(S, T),
      scene: {
        cast: ['ka', 'kb'], near: ['ka'], days: 3,
        title: 'На рассвете {ka} сидит у брода с узлом. {ka?Один|Одна}',
        why: ['{kb} не {kb?пришёл|пришла}', 'за рекой смеются приятели {kb.gen}: спорили, досидит ли {ka} до утра', '{ka} {ka?досидел|досидела}'],
        opts: [
          { id: 'a', label: 'Сесть рядом и молчать', then: 'Больше тут ничего не сделать. Но это много.', do: [['trust', 'ka', 'hero', 0.25]], to: 'jilted', say: '{hero} {you?садится|садитесь} рядом. Река шумит. Через час {ka} говорит: «Пойдём, что ли»' },
          { id: 'b', label: 'Перейти брод и поговорить с приятелями', then: 'Их трое, вы {hero?один|одна|одни}. Зато вы злее.', do: [['bond', 'ka', 'hero', 'debt', 'за меня {hero?перешёл|перешла|перешли} брод', 0.7]], roll: { p: (S, c, sc, a) => clamp(0.3 + a.energy * 0.4, 0.2, 0.75), win: [['rep', 'kb', -0.12], ['rep', 'hero', 0.03]], winTo: 'jilted', lose: [['tire', 'hero', 0.25]], loseTo: 'jilted',
            winSay: 'Приятели {kb.gen} возвращаются в деревню мокрые и тихие', loseSay: '{hero} {you?возвращается|возвращаетесь} без шапки и с разбитой губой. {ka} впервые за утро улыбается' } },
          { id: 'c', label: '«Я же {hero?говорил|говорила}»', then: 'Это правда. Легче от неё не станет никому.', need: (S, c) => c.ban, do: [['trust', 'ka', 'hero', -0.2]], to: 'jilted', say: '{hero} {you?напоминает|напоминаете}, что {hero?говорил|говорила|говорили}. {ka} встаёт и идёт домой впереди, не оборачиваясь' }
        ],
        def: 'a'
      },
      alone: () => ({ to: 'jilted', say: '{ka} до утра ждёт у брода с узлом. {kb} не приходит' })
    }
  },
  ends: {
    peace: { word: 'сыграли свадьбу на два двора', do: (S, T) => [['wed', 'ka', 'kb'], ...(T.c.b ? (T.c.own ? [['mend', 'hero', 'pb', 'поженили детей']] : [['mend', 'pa', 'pb', 'поженили детей']]) : []), ['hostile', '=g1', '=g2', -0.4]], mark: (S, T) => ({ k: 'feudwed', who: T.cast.ka, b: T.cast.kb, g: T.g, own: T.c.own }) },
    truce: { word: 'свадьба без мира', do: [['wed', 'ka', 'kb']], mark: (S, T) => ({ k: 'feudwed', who: T.cast.ka, b: T.cast.kb, g: T.g, own: T.c.own }) },
    fled: { word: 'ушли ночью вдвоём', do: (S, T) => [['elope', 'ka', 'kb'], ...(T.c.help ? [['bond', 'pb', 'hero', 'rival', '{hero?помог|помогла|помогли} им бежать', 0.4]] : []), ...(T.c.own ? [] : [['bond', 'pa', 'pb', 'enemy', 'дети бежали, и виноват {pb}', 0.6]])],
      say: (S, c) => (c.own ? 'Утром {pb} стоит у ваших ворот. Молчите оба: искать надо одних и тех же' : 'Утром {pa} и {pb} впервые за годы говорят друг с другом. Лучше бы молчали'), mark: (S, T) => ({ k: 'fled', who: T.cast.ka, b: T.cast.kb, g: T.g, own: T.c.own, help: T.c.help || 0 }) },
    locked: { word: 'их удержали силой', mark: (S, T) => ({ k: 'locked', who: T.cast.ka, b: T.cast.kb, g: T.g, own: T.c.own }) },
    parted: { word: 'сердце отговорили' },
    jilted: { word: 'это была злая шутка', do: [['bond', 'ka', 'kb', 'enemy', '{kb?посмеялся|посмеялась} надо мной при всех', 0.8], ['rep', 'kb', -0.06]], mark: (S, T) => ({ k: 'jilted', who: T.cast.ka, b: T.cast.kb, g: T.g, own: T.c.own }) },
    other: { word: 'жизнь решила по-своему', rare: 1 }
  }
});
// the world may marry them, or one of them to another, before the tale does
function feudOver(S, T) {
  const x = taleP(S, T, 'ka'), y = taleP(S, T, 'kb'); if (!x || !y) return { to: 'lost' };
  if (!x.spouse && !y.spouse) return null;
  const z = x.spouse ? x : y, w = personOf(S, z.spouse);
  return x.spouse === y.id ? { to: 'other', say: '{ka} и {kb} играют свадьбу, никого не спросив. Оказывается, так тоже можно' }
    : { to: 'other', say: `Свадьба: ${z === x ? '{ka}' : '{kb}'} и ${w ? w.name : 'кто-то'}. О броде никто не вспоминает, и ${z === x ? '{kb}' : '{ka}'} тоже` };
}
