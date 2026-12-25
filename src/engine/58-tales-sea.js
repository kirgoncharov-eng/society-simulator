/* ---------- Ш8, вторая партия: «Люди с моря» ---------- */
// A broken boat, two people and a chest on the beach of the hero's village. The two are real: they come into the world the
// night the tale begins, live in the village, may marry and die there. Turns: they look for kin who sailed before them
// (kin); the chest is not theirs, and its owner is alive (chest); they are somebody's bound people and will be looked
// for (bound). A year later there is a sail, and who is on it depends on the turn alone.
const SEA_NEAR = 190;
const seaBeach = (S, g) => g && g.home && (g.landing && Math.hypot(g.landing.x - g.home.x, g.landing.y - g.home.y) < SEA_NEAR + 60 ? g.landing : beachNear(S, g.home.x, g.home.y, SEA_NEAR));
// two people out of the sea: an elder one who speaks and a younger one who looks
function seaFolk(S, T, P) {
  return taleAside(S, `sea:${T.id}`, () => {
    const g = S._g.get(T.g), used = new Set(g.members.map(id => (S._a.get(id) || {}).name)), sx = dramaRoll(S, `tale:${T.id}:sex`), out = [];
    for (const [i, age] of [[0, 31 + Math.round(sx * 12)], [1, 18 + Math.round(sx * 6)]]) {
      const p = spawn(S, 'sea', {}); let n = 0; while (used.has(p.name) && n++ < 30) p.name = mkName(S); used.add(p.name);
      p.sex = (i ? sx < 0.5 : sx >= 0.5) ? 'f' : 'm'; p.age = age; p.x = P.x; p.y = P.y; p.wealth = 0; p.energy = 0.4; p.bornT = S.tick - age * 360;
      p.bio = [[S.tick, 'child', 'Море выносит на берег с разбитой лодкой. Откуда, говорит разное']]; out.push(p);
    }
    out[0].trust[out[1].id] = 0.6; out[1].trust[out[0].id] = 0.5;
    return out;
  });
}
const seaV = (S, c) => taleById(S, c.tale).v;
taleAdd({
  key: 'sea', name: 'Люди с моря', must: ['s', 't'], w: 1.5,
  find(S, g, a) {
    const P = seaBeach(S, g); if (!P || g.members.length < 6 || g.members.length > 60) return null;
    const e = taleFolk(S, g, a).sort((x, y) => y.age - x.age || x.id - y.id)[0]; if (!e) return null;
    return { cast: { e: e.id }, s: 1, c: { bx: P.x, by: P.y, ch: 12, home: '', know: 0, chest: '', guard: 0 } };
  },
  turns: ['kin', 'chest', 'bound'],
  start(S, T) { const [s, t] = seaFolk(S, T, { x: T.c.bx, y: T.c.by }); T.cast.s = s.id; T.cast.t = t.id; T.c.price = 14; T.c.vg = T.g; },
  lost: (S, T, role) => { const two = ['s', 't'].map(r => taleP(S, T, r)).filter(p => p && p.group === T.g); return T.st === 'shore' ? { to: 'tide' } : two.length ? { to: 'half' } : { to: 'gone' }; },
  first: 'shore',
  stages: {
    shore: {
      wait: [1, 3], hot: 1, patience: 6, apart: ['s', 't'],
      scene: {
        cast: ['s', 't'], faces: 1, near: [], days: 2, at: (S, c) => ({ x: c.bx, y: c.by }),
        title: 'На берегу разбитая лодка, двое и сундук',
        why: (S, c) => ['один человек дышит, другой держит сундук', { kin: '{s} говорит слова, которые вы почти понимаете', chest: 'знак на сундуке сбит камнем, и сбит недавно', bound: 'на запястьях у обоих одинаковые светлые полосы' }[seaV(S, c)], 'вода прибывает. На всё сразу рук не хватит'],
        opts: [
          { id: 'a', label: 'Сначала людей', then: 'Сундук подождёт. Море — вряд ли.', do: [['tire', 'hero', 0.08], ['trust', 's', 'hero', 0.25], ['trust', 't', 'hero', 0.3]], roll: { p: 0.5, winTo: 'table', winSet: { chest: 'us' }, loseTo: 'table', loseSet: { chest: 'sea' }, winSay: '{hero} {you?вытаскивает|вытаскиваете} обоих и {you?возвращается|возвращаетесь}. Сундук ещё на месте и стал вдвое тяжелее', loseSay: '{hero} {you?вытаскивает|вытаскиваете} обоих. Сундук уходит сам, спокойно, как лодка' } },
          { id: 'b', label: 'Сначала сундук', then: 'Люди держатся. Сундук тонет быстрее.', do: [['tire', 'hero', 0.08], ['trust', 's', 'hero', 0.05], ['trust', 't', 'hero', -0.2]], to: 'table', set: { chest: 'us', cold: 1 }, say: '{hero} {you?тащит|тащите} сундук. {t} смотрит из воды и, кажется, учит первое слово на здешнем языке' },
          { id: 'c', label: 'Бежать за народом', then: 'Спасут всех и всё. И считать будут тоже все.', do: [['refund', 6], ['trustAll', '=wit', 'hero', 0.03], ['trust', 's', 'hero', 0.12], ['trust', 't', 'hero', 0.12]], to: 'table', set: { chest: 'store' }, say: 'Прибегает вся деревня. Людей несут на руках, сундук — на плечах, и сундук приходит первым' },
          { id: 'd', label: 'Связать обоих, потом вытаскивать', then: 'Мало ли кто. Зато сами не уйдут.', do: [['tire', 'hero', 0.05], ['trust', 's', 'hero', -0.2], ['trust', 't', 'hero', -0.25]], to: 'table', set: { chest: 'us', tied: 1 }, say: '{hero} {you?связывает|связываете} обоих по рукам. {t} сам{t?|а} протягивает руки, не дожидаясь. Это {hero} {you?вспомнит|вспомните} позже' }
        ],
        def: 'c'
      },
      alone: () => ({ to: 'table', do: [['refund', 6]], set: { chest: 'store' }, say: 'Море выносит на берег двоих и сундук. Деревня вытаскивает всех' })
    },
    table: {
      wait: [1, 3], hot: 1, apart: ['s', 't'],
      scene: {
        cast: ['s', 't', 'e'], near: ['e'], follow: true, days: 3,
        title: 'Двое сидят у колодца, и деревня решает, что с ними делать',
        why: (S, c) => ['{s} и {t} пьют воду и не перебивают', '«Кормить надо, — говорит {e}. — Или не надо. Но решать сегодня»', c.tied ? 'верёвку с них {hero?снял|сняла|сняли} вы. Все это видели' : c.cold ? 'про то, что тащили первым, {t} пока молчит' : '{t} кивает вам, как знакомому'],
        opts: [
          { id: 'a', label: 'Пусть живут у меня. 4 меры', then: 'Тесно станет сразу. Весело — позже.', need: (S, c, sc, a) => a.wealth >= 5, do: [['movein', 's', '=vg'], ['movein', 't', '=vg'], ['grain', 'hero', 's', 4], ['trust', 's', 'hero', 0.2], ['trust', 't', 'hero', 0.25], ['bond', 's', 'hero', 'debt', '{hero?пустил|пустила|пустили} нас под крышу с моря', 0.8]], to: 'secret', set: { home: 'hero' }, say: '{hero} {you?ведёт|ведёте} обоих к себе. {t} по дороге трогает каждый плетень, как будто считает' },
          { id: 'b', label: 'По дворам: неделя у каждого', then: 'По-честному. Через месяц они будут знать о вас всё.', do: [['movein', 's', '=vg'], ['movein', 't', '=vg'], ['trustAll', '=wit', 'hero', 0.03], ['trust', 's', 'hero', 0.08]], to: 'secret', set: { home: 'round' }, say: 'Через месяц {s} знает, у кого пекут, а у кого ругаются, и к ругани приходит с ложкой' },
          { id: 'c', label: 'Пусть отработают: сети, крыша, поле', then: 'Хлеб не даром. 4 меры вам — за то, что придумали.', do: [['movein', 's', '=vg'], ['movein', 't', '=vg'], ['find', 'hero', 4], ['trust', 's', 'hero', -0.03], ['trust', 't', 'hero', -0.05]], to: 'secret', set: { home: 'work' }, say: '{s} чинит сети так быстро, что {e} приходит посмотреть и уходит, ничего не сказав' },
          { id: 'd', label: 'Дать хлеба и показать дорогу', then: 'Остров большой. Где-нибудь пригодятся.', need: (S, c, sc, a) => a.wealth >= 3, do: [['grain', 'hero', 's', 2]], to: 'sent', say: '{hero} {you?показывает|показываете} дорогу. {s} и {t} уходят по ней и дважды оглядываются. Один раз — на сундук' }
        ],
        def: 'b'
      },
      alone: () => ({ to: 'secret', do: [['movein', 's', '=vg'], ['movein', 't', '=vg']], set: { home: 'round' }, say: '{s} и {t} остаются в деревне и живут по дворам' })
    },
    secret: { // the younger one learned enough words to say it
      wait: [25, 50],
      scene: {
        cast: ['t', 's'], near: ['t'], days: 5,
        title: (S, c) => ({ kin: '{t} показывает вам дощечку с зарубками: точно такая висит у {e.gen}', chest: '«Сундук не наш», — говорит {t}', bound: '«Мы не воры, — говорит {t}. — Мы — вещи»' }[seaV(S, c)]),
        why: (S, c) => ({ kin: ['таким счётом метили лодки, которые ушли сюда первыми', '«Брат отца, — говорит {t}. — Обещал прислать весть, если доплывёт»', 'вести не было. А род {e.gen} — вот он, за две избы'],
          chest: ['«Хозяин утонул, — говорит {t}. — Или думает, что утонули мы»', c.chest === 'sea' ? 'сундук на дне, но хозяин-то об этом не знает' : 'внутри железо и соль: на {=ch} мер зерна потянет', '{s} об этом говорить не {s?велел|велела}'],
          bound: ['полосы на запястьях — от ремня. Ремень снимали на ночь, чтобы не портился', '«За нами придут, — говорит {t}. — Когда откроется море»', '{s} стоит в дверях и ждёт, что вы скажете'] }[seaV(S, c)]),
        opts: [
          { id: 'a', label: 'Отвести обоих к {e.dat}', then: 'Родня — это лишние рты и лишние руки. {e} решит, чего больше.', need: (S, c) => seaV(S, c) === 'kin', do: [['trust', 'e', 's', 0.3], ['trust', 's', 'e', 0.3], ['trust', 't', 'e', 0.4], ['trust', 't', 'hero', 0.15]], to: 'sail', set: { know: 1, kin: 1 }, say: '{e} прикладывает дощечку к своей. Зарубки сходятся. {e} долго ищет, на что бы сердито прикрикнуть' },
          { id: 'b', label: 'Сказать, что тех людей давно нет', then: 'Лодка у них одна, и та разбита. Останутся тут, у вас.', need: (S, c) => seaV(S, c) === 'kin', do: [['trust', 't', 'hero', -0.05]], to: 'sail', set: { know: 1, lie: 1 }, say: '{t} убирает дощечку за пазуху. Через неделю она висит у {t.gen} над лавкой. {e} к {t.dat} в гости не ходит, и никто не знает почему' },
          { id: 'c', label: 'Спрятать сундук и ждать хозяина', then: 'Скучно и правильно.', need: (S, c) => seaV(S, c) === 'chest' && c.chest === 'us', do: [['trust', 't', 'hero', 0.15]], to: 'sail', set: { know: 1, chest: 'kept' }, say: '{hero} {you?закапывает|закапываете} сундук под яблоней. Про яблоню теперь знают трое, и яблоня это чувствует' },
          { id: 'd', label: 'Поделить на троих', then: '4 меры ваши. Хозяин, может, и правда утонул.', need: (S, c) => seaV(S, c) === 'chest' && c.chest === 'us', do: [['find', 'hero', 4], ['find', 's', 4], ['find', 't', 4], ['trust', 's', 'hero', 0.1]], to: 'sail', set: { know: 1, chest: 'split' }, say: 'Соль делят чашкой, железо — на вес. {t} свою долю держит в руках и не знает, куда с ней идти' },
          { id: 'e', label: 'Рассказать деревне, чей это сундук', then: 'Чтобы потом не удивлялись.', need: (S, c) => seaV(S, c) === 'chest', do: [['trustAll', '=wit', 'hero', 0.04], ['trust', 's', 'hero', -0.15], ['trust', 't', 'hero', 0.05]], to: 'sail', set: { know: 1, told: 1 }, say: 'Деревня слушает и смотрит на {s.acc}. {s} смотрит на {t.acc}. {t} смотрит в пол' },
          { id: 'f', label: '«Пусть приходят. За вещами — ко мне»', then: 'Сказать легко. Приходить будут не к словам.', need: (S, c) => seaV(S, c) === 'bound', do: [['trust', 't', 'hero', 0.3], ['trust', 's', 'hero', 0.3], ['bond', 't', 'hero', 'debt', '{hero?назвал|назвала|назвали} нас людьми', 1]], to: 'sail', set: { know: 1, guard: 1 }, say: '{t} не понимает и просит повторить. {hero} {you?повторяет|повторяете}. {s} выходит во двор и долго колет чужие дрова' },
          { id: 'g', label: 'Отправить их вглубь острова, пока море закрыто', then: 'Там не найдут. Здесь — спросят с вас.', need: (S, c) => seaV(S, c) === 'bound', do: [['movein', 's', '=far'], ['movein', 't', '=far'], ['trust', 't', 'hero', 0.1]], to: 'inland', say: '{hero} {you?доводит|доводите} их до развилки. Дальше {s} и {t} идут быстро и не прощаются: разучились' },
          { id: 'h', label: 'Кивнуть и никому не говорить', then: 'Год — это долго. Мало ли что.', to: 'sail', set: { know: 1, mum: 1 }, say: '{hero} {you?кивает|киваете}. {t} кивает в ответ и уходит, не понимая, хорошо это или плохо' }
        ],
        prep(S, c) { const T = taleById(S, c.tale), G = S.groups.filter(o => o.home && !o.dead && o.id !== T.g).sort((x, y) => Math.hypot(y.home.x - c.bx, y.home.y - c.by) - Math.hypot(x.home.x - c.bx, x.home.y - c.by) || x.id - y.id)[0]; c.far = G ? G.id : T.g; },
        def: 'h'
      },
      alone: () => ({ to: 'sail' })
    },
    sail: { // a year later
      wait: [240, 320], hot: 1, patience: 25,
      scene: {
        cast: ['s', 't'], near: [], days: 2, at: (S, c) => ({ x: c.bx, y: c.by }),
        title: (S, c) => ({ kin: 'Парус. Приплыли за {s.ins} и {t.ins}', chest: 'Парус. Хозяин сундука жив и очень спокоен', bound: 'Парус. С лодки сходят шестеро и просят своё' }[seaV(S, c)]),
        why: (S, c) => ({ kin: ['на берегу обнимаются, плачут и говорят все сразу', 'вам суют в руки соль и зовут {hero?братом|сестрой}', '{t} смотрит то на лодку, то на деревню'],
          chest: ['«Лодку я прощу, — говорит хозяин. — Людей прощу. А сундук?»', { sea: 'сундук на дне, и доказать это нечем', kept: 'яблоня стоит на месте', split: 'от соли осталась чашка', store: 'содержимое давно в амбаре, вперемешку с общим', us: 'сундук стоит у вас в сенях, накрытый половиком' }[c.chest], 'с ним пятеро, и они тоже спокойны'],
          bound: ['своё — это {s} и {t}', 'платят честно: {=price} мер за хлопоты', c.guard ? 'год назад вы сказали: приходить к вам. Пришли' : 'деревня смотрит на вас. Больше не на кого'] }[seaV(S, c)]),
        opts: [
          // kin
          { id: 'a', label: 'Отпустить с миром', then: 'Соль — ваша. {=ch} мер за неё дают на любом торгу.', need: (S, c) => seaV(S, c) === 'kin', do: [['find', 'hero', '=ch'], ['sailaway', 's'], ['sailaway', 't']], to: 'homeward', say: '{s} кланяется до земли. {t} машет, пока видно, а видно в тот день далеко' },
          { id: 'b', label: 'Сказать {t.dat}: «Оставайся»', then: 'Просить можно. Решать будет {t?он|она}.', need: (S, c) => seaV(S, c) === 'kin', do: [['find', 'hero', '=ch'], ['sailaway', 's']], roll: { p: (S, c, sc, a) => clamp(0.3 + trustOf(S, S._a.get(sc.cast.t), a) * 0.6, 0.15, 0.9), win: [['trust', 't', 'hero', 0.2]], winTo: 'stayed', lose: [['sailaway', 't']], loseTo: 'homeward', winSay: '{t} выпрыгивает из лодки в воду, по пояс. {s} кидает вслед узел и смеётся', loseSay: '{t} качает головой, но узел в лодку кладёт {t?последним|последней}' } },
          // chest
          { id: 'c', label: 'Вернуть сундук', then: 'Целый и закрытый. Он ждал другого.', need: (S, c) => seaV(S, c) === 'chest' && (c.chest === 'kept' || c.chest === 'us'), do: [['rep', 'hero', 0.06], ['find', 'hero', 3]], to: 'squared', say: 'Хозяин открывает, смотрит, закрывает. Потом открывает снова и отсыпает {hero.dat} соли. «За яблоню», — говорит он, хотя про яблоню ему никто не говорил' },
          { id: 'd', label: 'Отдать зерном: {=ch} мер', then: 'Дорого. Зато уплывут сегодня.', need: (S, c, sc, a) => seaV(S, c) === 'chest' && c.chest !== 'kept' && c.chest !== 'us' && a.wealth >= c.ch, do: [['spend', 'hero', '=ch'], ['trustAll', '=wit', 'hero', 0.1], ['bond', 's', 'hero', 'debt', '{hero?заплатил|заплатила|заплатили} за наш сундук', 0.9]], to: 'squared', set: { paid: 1 }, say: '{hero} {you?отмеряет|отмеряете} зерно при всех. Хозяин считает губами и на последней мере говорит: «Хватит»' },
          { id: 'e', label: '«Море взяло»', then: 'Скажете, глядя в глаза. Он тоже умеет глядеть.', need: (S, c) => seaV(S, c) === 'chest', roll: { or: ['поверят', 'не поверят'], p: (S, c) => (c.chest === 'sea' ? 0.7 : c.told ? 0.2 : 0.5), winTo: 'believed', lose: [['spend', 'hero', 8], ['loss', 8], ['tire', 'hero', 0.2]], loseTo: 'raided', winSay: '«Бывает», — говорит хозяин и долго смотрит на море, как на знакомого вора', loseSay: '«Бывает», — говорит хозяин. Ночью его люди обходят дворы и берут сами. Берут больше' } },
          { id: 'f', label: 'Показать на {s.acc}: вот с {s?него|неё} и спрашивайте', then: 'Это правда. {s} год жил{s?|а} у вас на виду.', need: (S, c) => seaV(S, c) === 'chest', do: [['sailaway', 's'], ['trust', 't', 'hero', -0.5], ['bond', 't', 'hero', 'enemy', '{hero?отдал|отдала|отдали} {s.acc} за сундук', 0.9]], to: 'given', say: '{s} не спорит и садится в лодку. {t} стоит на берегу, пока лодку видно, и потом тоже' },
          // bound
          { id: 'g', label: 'Отдать обоих', then: '{=price} мер. Считать будете долго.', need: (S, c) => seaV(S, c) === 'bound', do: [['find', 'hero', '=price'], ['rep', 'hero', -0.12], ['trustAll', '=wit', 'hero', -0.08], ['sailaway', 's'], ['sailaway', 't']], to: 'sold', say: '{t} сам{t?|а} протягивает руки. Ремень на них ложится, как на место' },
          { id: 'h', label: 'Выкупить: {=price} мер', then: 'Тем, кто считает людей вещами, цену называть просто.', need: (S, c, sc, a) => seaV(S, c) === 'bound' && a.wealth >= c.price, do: [['spend', 'hero', '=price'], ['bond', 's', 'hero', 'debt', '{hero?выкупил|выкупила|выкупили} нас', 1], ['bond', 't', 'hero', 'debt', '{hero?выкупил|выкупила|выкупили} нас', 1], ['trustAll', '=wit', 'hero', 0.05]], to: 'bought', say: 'Шестеро пересыпают зерно в свои мешки и уходят. {t} спрашивает, чьи они теперь. «Ничьи», — {you?говорит|говорите} {hero}. {t} просит объяснить' },
          { id: 'i', label: 'Выйти к ним всей деревней', then: 'Их шестеро. Сколько выйдет ваших, узнаете сейчас.', need: (S, c) => seaV(S, c) === 'bound', roll: { p: (S, c, sc, a) => clamp(0.4 + taleMean(S, c.wit, a) + (c.guard ? 0.1 : 0) + (S._g.get(c.vg).members.length - 10) * 0.01, 0.2, 0.9), win: [['trustAll', '=wit', 'hero', 0.06], ['glory', 'hero', 2], ['bond', 't', 'hero', 'debt', 'деревня вышла за нас на берег', 1]], winTo: 'stood', lose: [['tire', 'hero', 0.35], ['tire', 's', 0.3], ['sailaway', 't']], loseTo: 'bled', winSay: 'Выходят все, даже те, кто ворчал. Шестеро смотрят на вилы, на {e.acc} с ухватом и решают, что ошиблись берегом', loseSay: 'Выходят четверо. Остальные смотрят из-за ставен. {hero} {you?держится|держитесь} дольше, чем {hero?думал|думала|думали}, но {t.acc} уводят' } },
          { id: 'j', label: 'Спрятать обоих в яме для репы', then: 'И пожать плечами. Плечи должны быть честные.', need: (S, c) => seaV(S, c) === 'bound', roll: { or: ['не найдут', 'найдут'], p: (S, c) => (c.guard ? 0.45 : 0.6), win: [['trust', 's', 'hero', 0.2], ['trust', 't', 'hero', 0.2]], winTo: 'hidden', lose: [['spend', 'hero', 6], ['tire', 'hero', 0.2], ['sailaway', 's'], ['sailaway', 't']], loseTo: 'found', winSay: 'Шестеро ищут до вечера. Один стоит на крышке погреба и жалуется {hero.dat} на жизнь', loseSay: '{t} чихает. В тишине это очень громко' } },
          { id: 'k', label: 'Отойти в сторону: не ваши люди, не ваш сундук', then: 'Разберутся сами. Вы потом услышите как.', need: (S, c) => seaV(S, c) !== 'kin', do: (S, c) => (seaV(S, c) === 'bound' ? [['sailaway', 's'], ['sailaway', 't'], ['trustAll', '=wit', 'hero', -0.04]] : [['loss', 8], ['trustAll', '=wit', 'hero', -0.04]]), to: (S, c) => (seaV(S, c) === 'bound' ? 'sold' : 'raided'), set: { aside: 1 }, say: '{hero} {you?отходит|отходите} в сторону. Сторона оказывается довольно близко' }
        ],
        def: (S, c) => (seaV(S, c) === 'kin' ? 'a' : 'k')
      },
      alone: (S, T) => (T.v === 'kin' ? { to: 'homeward', do: [['sailaway', 's'], ['sailaway', 't']], say: 'К берегу пристаёт лодка: приплыли за {s.ins} и {t.ins}. Обратно уходят вместе' }
        : T.v === 'chest' ? { to: 'raided', do: [['loss', 8]], set: { aside: 1 }, say: 'К берегу пристаёт лодка: хозяин сундука. Своё его люди берут из амбара' }
          : { to: 'sold', do: [['sailaway', 's'], ['sailaway', 't']], set: { aside: 1 }, say: 'К берегу пристаёт лодка. {s.acc} и {t.acc} увозят, и никто не спрашивает, по какому праву' })
    }
  },
  ends: {
    homeward: { word: 'их дождались свои', say: 'Дощечку с зарубками {t} забывает на лавке. Или оставляет' },
    stayed: { word: 'уплыли все, кроме одного', do: [['bio', 't', 'move', 'Остаётся на острове, хотя свои приплыли']], say: 'Осенью {t} ругается на погоду теми же словами, что и все. Это и значит — остаться', mark: (S, T) => ({ k: 'seaman', who: T.cast.t, g: T.g, how: 'stayed' }) },
    squared: { word: 'сундук вернулся к хозяину', do: [['trust', 's', 'hero', 0.15], ['trust', 't', 'hero', 0.15]], say: '{s} и {t} остаются. Хозяин сказал, что лодку прощает, и это, кажется, его и мучает', mark: (S, T) => ({ k: 'seaman', who: T.cast.t, g: T.g, how: 'squared' }) },
    believed: { word: 'поверили, что взяло море', say: 'Парус уходит. {s} и {t} выдыхают первый раз за год', mark: (S, T) => ({ k: 'seaman', who: T.cast.t, g: T.g, how: 'lied' }) },
    raided: { word: 'хозяин взял своё сам', do: (S, T) => (T.c.aside ? [] : [['trustAll', '=wit', 'hero', -0.05]]), say: 'Лодка уходит тяжёлая. {s} и {t} неделю не выходят за ворота, хотя их никто не гонит', mark: (S, T) => ({ k: 'seaman', who: T.cast.t, g: T.g, how: 'raided' }) },
    given: { word: 'за сундук отдали человека', mark: (S, T) => ({ k: 'seaman', who: T.cast.t, s: T.cast.s, g: T.g, how: 'given' }) },
    sold: { word: 'их увезли', heavy: 1, say: (S, c) => (c.aside ? 'На берегу остаётся ложка. {e} носит её в кармане и никому не объясняет' : 'Зерно хорошее, сухое. {you?Ест|едите} {hero} его до весны и ни разу не {you?хвалит|хвалите}') },
    bought: { word: 'их выкупили', do: [['bio', 's', 'move', 'Больше не принадлежит никому'], ['bio', 't', 'move', 'Больше не принадлежит никому']], mark: (S, T) => ({ k: 'seaman', who: T.cast.t, g: T.g, how: 'bought' }) },
    stood: { word: 'деревня вышла на берег', loud: 1, mark: (S, T) => ({ k: 'seaman', who: T.cast.t, g: T.g, how: 'stood' }) },
    bled: { word: 'вышли не все', heavy: 1, say: '{s} остаётся {s?один|одна}. Из-за ставен потом приносят хлеб и стараются не смотреть в глаза', mark: (S, T) => ({ k: 'seaman', who: T.cast.s, g: T.g, how: 'bled' }) },
    hidden: { word: 'их не нашли', say: 'Ночью {hero} {you?открывает|открываете} яму. {t} сидит на репе и грызёт репу. {s} спит', mark: (S, T) => ({ k: 'seaman', who: T.cast.t, g: T.g, how: 'hidden' }) },
    found: { word: 'их нашли', heavy: 1, say: 'В яме остаётся надкусанная репа' },
    inland: { word: 'ушли туда, где не ищут', say: 'Весной приходят шестеро и спрашивают двоих. Вся деревня честно отвечает, что таких здесь нет' },
    sent: { word: 'пошли дальше', say: 'Говорят, их видели на другом берегу. Говорят, они спрашивали, как называется это место' },
    half: { word: 'остался один', rare: 1 }, gone: { word: 'море забрало их обратно', rare: 1 }, tide: { word: 'утром берег был пуст', rare: 1 }
  }
});
