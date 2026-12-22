/* ---------- Ш8, вторая партия: «Огни» ---------- */
// Lights at night on an old place near the village. The village has its own explanation, and it is not the one that is
// true. Turns: a neighbour digs there for what the old ones left (dig); two people meet where nobody goes (meet: a real
// secret of the world, when there is one); the ground burns by itself, and there is nobody (bog). What the hero tells in
// the morning matters more than what he saw: the village will live by his words.
const LIGHT_PLACE = { mound: ['на кургане', 'к кургану'], ring: ['у каменного круга', 'к каменному кругу'], ford: ['у старого брода', 'к старому броду'], spring: ['у запертого родника', 'к запертому роднику'], grove: ['в заповедной роще', 'к заповедной роще'], origin: ['у памятного камня', 'к памятному камню'], battle: ['на поле сечи', 'к полю сечи'] };
const lightV = (S, c) => taleById(S, c.tale).v;
// the open secret of two of this village, if the world has one the hero does not know
function lightPair(S, g, F) {
  const has = id => F.find(m => m.id === id);
  for (const id of S.secrets || []) { const e = S.evArch && S.evArch[id]; if (!e || e.closed || e.secret !== 'affair' || e.know.includes(S.hero.id)) continue; const [x, y] = e.guilty.map(has); if (x && y) return { x, y, aff: id }; }
  const free = F.filter(m => m.age >= 17 && m.age < 40 && !m.spouse && !m.vow).sort((p, q) => hash01(p.id * 5 + S.tick) - hash01(q.id * 5 + S.tick));
  for (const x of free) for (const y of free) if (x.sex === 'f' && y.sex === 'm' && Math.abs(x.age - y.age) < 9 && !kin(x, y)) return { x, y, aff: 0 };
  return null;
}
taleAdd({
  key: 'lights', name: 'Огни', far: 0, must: ['e'], w: 1.4,
  find(S, g, a) {
    if (!g.home || g.members.length < 7) return null;
    const p = (S.places || []).filter(x => LIGHT_PLACE[x.old || x.kind] && Math.hypot(x.x - g.home.x, x.y - g.home.y) < 330 && Math.hypot(x.x - g.home.x, x.y - g.home.y) > 25).sort((x, y) => Math.hypot(x.x - g.home.x, x.y - g.home.y) - Math.hypot(y.x - g.home.x, y.y - g.home.y) || x.id - y.id)[0]; if (!p) return null;
    const F = taleFolk(S, g, a).filter(m => m.id !== a.spouse), e = F.slice().sort((x, y) => y.age - x.age || x.id - y.id)[0]; if (!e || e.age < 35) return null;
    const R = F.filter(m => m !== e), d = R.filter(m => m.age >= 18 && m.age < 56 && m.energy > 0.3).sort((x, y) => (x.coop - x.ambition * 0.5) - (y.coop - y.ambition * 0.5) || x.id - y.id)[0], P = lightPair(S, g, R.filter(m => m !== d));
    const w = LIGHT_PLACE[p.old || p.kind];
    return { cast: { e: e.id }, s: 1, c: { px: p.x, py: p.y, pl: p.name, at: w[0], to: w[1], did: d ? d.id : 0, xid: P ? P.x.id : 0, yid: P ? P.y.id : 0, aff: P ? P.aff : 0, co: '', saw: '', bowls: 0, v: 5 + Math.round(hash01(p.id * 13 + S.tick) * 7) } };
  },
  truths: ['bog', 'dig', 'meet'],
  turns: (S, f) => ['bog'].concat(f.c.did ? ['dig'] : [], f.c.xid ? ['meet'] : []),
  start(S, T) { const c = T.c; if (T.v === 'dig') T.cast.d = c.did; if (T.v === 'meet') { T.cast.x = c.xid; T.cast.y = c.yid; } c.vT = fmtM(c.v); c.half = Math.max(2, Math.round(c.v / 2)); },
  lost: () => ({ to: 'dark' }),
  first: 'fear',
  stages: {
    fear: {
      wait: [1, 8],
      scene: {
        cast: ['e'], near: ['e'], days: 4,
        title: 'Третью ночь {=at} горят огни',
        why: (S, c) => ['«Прежние считают своих, — говорит {e}. — Досчитают до нас — придут»', 'коз туда больше не гоняют, а козы не понимают почему', 'собаки смотрят в ту сторону и не лают'],
        opts: [
          { id: 'a', label: 'Пойти туда ночью {hero?одному|одной}', then: 'Или страшно, или стыдно. Третьего не бывает.', do: [['tire', 'hero', 0.05]], to: 'place', set: { co: 'one' }, say: '{hero} ждёт темноты и идёт {=to}. Дорога днём была короче' },
          { id: 'b', label: 'Позвать с собой {e.acc}', then: '{e} знает, что там. {e?Он|Она} и расскажет — по дороге, подробно.', do: [['trust', 'e', 'hero', 0.08], ['tire', 'hero', 0.04]], to: 'place', set: { co: 'e' }, say: '{e} соглашается сразу, а у ворот вспоминает про колено. Потом про второе. Потом всё-таки идёт' },
          { id: 'c', label: 'Сходить днём и осмотреться', then: 'Днём там просто место.', do: [['tire', 'hero', 0.03]], to: 'day', set: (S, c) => ({ day: 1 }),
            say: (S, c) => ({ dig: 'Днём там тихо. Дёрн в одном месте лежит слишком ровно, будто его положили обратно', meet: 'Днём там тихо. Трава примята, и примята ровно на двоих', bog: 'Днём там тихо и мокро. Из-под ног идут пузыри и пахнет тухлым яйцом' }[lightV(S, c)]) },
          { id: 'd', label: 'Поставить туда миску каши, как просит {e}', then: 'Мера крупы. Прежние, говорят, любят с маслом.', need: (S, c, sc, a) => a.wealth >= 2, do: [['spend', 'hero', 1], ['trust', 'e', 'hero', 0.12]], to: 'bowl', set: { bowls: 1 }, say: '{hero} ставит миску на плоский камень и уходит, не оборачиваясь: так положено' },
          { id: 'e', label: 'Закрыть ставни и спать', then: 'Не видно — не горит.', to: 'dark', say: '{hero} закрывает ставни. Через щель всё равно видно' }
        ],
        def: 'e'
      },
      alone: () => ({ to: 'dark' })
    },
    day: {
      wait: [1, 4],
      scene: {
        cast: ['e'], near: [], follow: true, days: 3,
        title: 'Вечером огни загораются снова',
        why: (S, c) => [{ dig: 'дёрн, который кладут обратно, вы помните', meet: 'траву на двоих вы помните', bog: 'пузыри и запах вы помните' }[lightV(S, c)], '{e} стоит у ворот и считает вслух: пять, шесть, опять пять', 'днём вы говорили всем, что ничего там нет'],
        opts: [
          { id: 'a', label: 'Идти сейчас', then: 'Теперь вы хотя бы знаете, где падать.', to: 'place', set: { co: 'one', ready: 1 }, say: '{hero} идёт по своим же дневным следам. Ночью они чужие' },
          { id: 'b', label: 'Оставить как есть', then: 'Кому надо, тот и горит.', to: 'dark', say: '{hero} машет рукой и идёт спать. {e} остаётся считать' }
        ],
        def: 'b'
      },
      alone: () => ({ to: 'dark' })
    },
    bowl: {
      wait: [1, 2], hot: 1,
      scene: {
        cast: ['e'], near: ['e'], follow: true, days: 3,
        title: (S, c) => (lightV(S, c) === 'bog' ? 'Миска стоит, каша цела, сверху сидит ворона' : lightV(S, c) === 'dig' ? 'Миска пуста и вылизана. Рядом воткнута ложка' : 'Миска пуста, вымыта, и в ней лежат два яблока'),
        why: (S, c) => [lightV(S, c) === 'bog' ? '«Брезгуют», — огорчается {e}' : '«Приняли!» — говорит {e} и смотрит на деревню так, будто {e?сам|сама} ел{e?|а}', lightV(S, c) === 'dig' ? 'ложка здешняя, липовая' : lightV(S, c) === 'meet' ? 'яблоки с дерева, которое вы знаете' : 'ворона смотрит на {hero.acc} без интереса', 'огни ночью горели, как всегда'],
        opts: [
          { id: 'a', label: 'Идти ночью и посмотреть, кто ест', then: 'Кашу жалко. Знать хочется.', to: 'place', set: { co: 'one', ready: 1 }, say: '{hero} ложится в траву и ждёт. Ждать приходится недолго' },
          { id: 'b', label: 'Поставить ещё, побольше', then: '2 меры. Если уж кормить, то как следует.', need: (S, c, sc, a) => a.wealth >= 3, do: [['spend', 'hero', 2], ['trustAll', '=wit', 'hero', 0.03]], to: 'fed', say: 'К миске {hero.gen} прибавляется миска {e.gen}, потом ещё четыре. Кому когда варить, расписывают по дворам' },
          { id: 'c', label: 'Забрать миску и больше не кормить', then: 'Миска хорошая. Одна такая и была.', to: 'dark', say: '{hero} забирает миску. {e} говорит, что зря, и на всякий случай извиняется перед камнем' }
        ],
        def: 'c'
      },
      alone: () => ({ to: 'dark' })
    },
    // what is there: each truth has its own night
    place: { wait: [0, 0], alone: (S, T) => ({ to: T.v }) },
    dig: {
      wait: [0, 1], hot: 1, must: ['d'], lost: () => ({ to: 'dark' }),
      scene: {
        cast: ['d'], near: [], follow: true, days: 2,
        title: '{d} стоит по пояс в яме и ругается шёпотом',
        why: (S, c) => ['лучина воткнута в край ямы, вторая — за ухом', c.co === 'e' ? '{e} за вашей спиной шепчет: «Прежний!» — и крестится лопатой' : 'вас {d} не видит: вы стоите в темноте, а {d?он|она} — на свету', 'на краю лежит черепок, две кости и что-то жёлтое'],
        opts: [
          { id: 'a', label: 'Спуститься и копать вместе', then: 'Пополам. Кости — тоже пополам.', do: [['tire', 'hero', 0.05]], roll: { p: (S, c) => (c.ready ? 0.7 : 0.55), win: [['find', 'hero', '=half'], ['find', 'd', '=half'], ['trust', 'd', 'hero', 0.15]], winTo: 'tell', winSet: { saw: 'dig', got: 1 }, lose: [['tire', 'hero', 0.25], ['tire', 'd', 0.3], ['bond', 'd', 'hero', 'debt', '{hero?откопал|откопала} меня голыми руками', 0.9]], loseTo: 'tell', loseSet: { saw: 'dig', fell: 1 },
            winSay: 'К рассвету на дерюге лежит горсть бусин, пряжка и нож без ручки. {d} и {hero} делят молча и честно', loseSay: 'Стенка вздыхает и ложится на обоих. {hero} выбирается {hero?первым|первой} и ещё долго копает — уже не за золотом' } },
          { id: 'b', label: 'Завыть', then: 'Прежние, говорят, воют. Проверить некому.', roll: { p: (S, c) => (c.co === 'e' ? 0.75 : 0.6), win: [['tire', 'd', 0.1]], winTo: 'haunted', lose: [['tire', 'hero', 0.1], ['trust', 'd', 'hero', -0.05]], loseTo: 'tell', loseSet: { saw: 'dig' },
            winSay: (S, c) => (c.co === 'e' ? '{hero} воет. {e} за спиной воет тоже — от страха, и гораздо лучше. {d} вылетает из ямы, не касаясь краёв' : '{hero} воет. {d} вылетает из ямы, не касаясь краёв, и бежит до самой деревни. Лопата остаётся'), loseSay: '{hero} воет. «Простудишься», — говорит {d}, не оборачиваясь' } },
          { id: 'c', label: 'Велеть закопать и идти домой', then: 'Спорить не станет. Закопает и придёт завтра.', do: [['trust', 'd', 'hero', -0.12]], to: 'tell', set: { saw: 'dig' }, say: '{d} вылезает, отряхивается и спрашивает, давно ли {hero} тут {hero?стоял|стояла}. «Давно», — говорит {hero}' },
          { id: 'd', label: 'Уйти, пока не {hero?заметил|заметила} никто', then: 'Не ваша яма.', to: 'tell', set: { saw: 'dig' }, say: '{hero} пятится. Наступает на сухую ветку. Из ямы говорят: «Козёл, что ли?» {hero} не спорит' }
        ],
        def: 'd'
      },
      alone: () => ({ to: 'dark' })
    },
    meet: {
      wait: [0, 1], hot: 1, must: ['x', 'y'], lost: () => ({ to: 'dark' }),
      scene: {
        cast: ['x', 'y'], near: [], follow: true, days: 2,
        title: 'У огня сидят {x} и {y}',
        why: (S, c) => [c.aff ? 'дома их ждут. Не друг у друга' : 'днём они друг с другом не здороваются. Теперь понятно почему', c.co === 'e' ? '{e} за вашей спиной говорит: «О». Это самое короткое, что вы от {e?него|неё} слышали' : 'они не целуются. Они спорят, как солить грибы', 'второй огонёк — фонарь, чтобы боялись и не ходили'],
        opts: [
          { id: 'a', label: 'Уйти тихо', then: 'Вы ничего не видели. Но видели.', to: 'tell', set: { saw: 'meet' }, say: '{hero} уходит тихо. За спиной продолжают про грибы' },
          { id: 'b', label: 'Кашлянуть', then: 'Пусть знают, что вы знаете. И что вы кашлянули.', do: [['bond', 'x', 'hero', 'debt', '{hero?кашлянул|кашлянула}, а {hero?мог|могла} крикнуть', 0.6]], to: 'tell', set: { saw: 'meet', cough: 1 }, say: 'Огонь гаснет. В темноте кто-то очень вежливо здоровается' },
          { id: 'c', label: 'Подсесть к огню', then: 'Раз уж пришли. Про грибы вам тоже есть что сказать.', do: [['trust', 'x', 'hero', 0.12], ['trust', 'y', 'hero', 0.12]], to: 'tell', set: { saw: 'meet', cough: 1 }, say: '{hero} садится. Минуту молчат все трое. Потом {hero} говорит, что груздь солят холодным, и дальше уже легче' },
          { id: 'd', label: 'Сказать, что так нельзя', then: 'Они и сами знают. Скажете — будут знать и вы.', need: (S, c) => !!c.aff, roll: { p: 0.4, win: [['trust', 'x', 'hero', -0.05]], winTo: 'over', lose: [['trust', 'x', 'hero', -0.15], ['trust', 'y', 'hero', -0.15]], loseTo: 'tell', loseSet: { saw: 'meet', cough: 1 }, winSay: '{x} долго молчит. Потом заливает огонь водой, хотя можно было и не заливать', loseSay: '«Нельзя», — соглашается {x}. И никто не встаёт' } }
        ],
        def: 'a'
      },
      alone: () => ({ to: 'dark' })
    },
    bog: {
      wait: [0, 1], hot: 1,
      scene: {
        cast: ['e'], near: [], follow: true, days: 2,
        title: 'Огни горят прямо из земли, и никого',
        why: (S, c) => ['голубые, с ладонь, и не греют', c.co === 'e' ? '{e} здоровается с каждым по имени. Имена вы слышали на кладбище' : 'ни следов, ни золы, ни людей', c.day ? 'пузыри там же, где были днём' : 'под ногами мягко. Слишком мягко'],
        opts: [
          { id: 'a', label: 'Подойти вплотную', then: 'Шагов десять. Земля под ними не обещана.', roll: { p: (S, c) => (c.ready || c.day ? 0.8 : 0.55), win: [['bio', 'hero', 'find', 'Видит, как горит земля']], winTo: 'tell', winSet: { saw: 'bog', close: 1 }, lose: [['tire', 'hero', 0.3]], loseTo: 'tell', loseSet: { saw: 'bog', sunk: 1 },
            winSay: 'Огонь гаснет, когда до него остаётся шаг. И загорается там, где {hero} {hero?стоял|стояла}', loseSay: (S, c) => (c.co === 'e' ? 'Земля расступается вежливо, до пояса. {e} ложится на живот и тянет {hero.acc} за ворот, не переставая здороваться с огнями' : 'Земля расступается вежливо, до пояса. {hero} выбирается к утру без сапог и с новым уважением к кочкам') } },
          { id: 'b', label: 'Сесть и смотреть', then: 'Такое показывают не каждый год.', do: [['rest', 'hero', 0.08]], to: 'tell', set: { saw: 'bog', close: 1 }, say: '{hero} сидит до света. Огни ходят кругами, как люди, которым некуда спешить' },
          { id: 'c', label: 'Бросить камень', then: 'Попадёте — узнаете, что им больно. Или нет.', to: 'tell', set: { saw: 'bog' }, say: 'Камень уходит в землю без звука. Огонь подпрыгивает и возвращается на место' },
          { id: 'd', label: 'Спросить у огней про своих', then: 'Глупо. Никто же не слышит.', do: [['rest', 'hero', 0.05]], to: 'tell', set: { saw: 'bog', asked: 1 }, say: '{hero} спрашивает. Огни не отвечают, но один, самый маленький, горит рядом до утра' }
        ],
        def: 'b'
      },
      alone: () => ({ to: 'dark' })
    },
    tell: { // the village lives by what he says
      wait: [1, 1], hot: 1,
      scene: {
        cast: ['e'], near: [], follow: true, days: 3,
        title: 'Утром у колодца спрашивают: «Ну, что там?»',
        why: (S, c) => ['спрашивают все сразу и не дышат', { dig: c.got ? 'половина бусин лежит у вас за пазухой' : c.fell ? '{d} сидит дома, перевязан{d?|а}, и всем говорит, что упал{d?|а} с крыши' : '{d} стоит в толпе и спрашивает громче всех', meet: '{x} набирает воду и не поднимает глаз. {y} чинит что-то целое', bog: c.sunk ? 'сапог на вас нет, и это уже заметили' : 'как это сказать, вы не знаете сами' }[lightV(S, c)], c.co === 'e' ? '{e} уже рассказывает. У {e.gen} там было девять мертвецов и конь' : '{e} всё знает и ждёт, когда вы подтвердите'],
        opts: [
          { id: 'a', label: 'Рассказать, как есть', then: (S, c) => ({ dig: '{d} вам этого не забудет. Яму закопают, найденное унесут в амбар.', meet: 'После этого в деревне станет на два человека теснее.', bog: 'Поверят не все. Вы и сами не поверили бы.' }[lightV(S, c)]),
            do: (S, c) => (lightV(S, c) === 'dig' ? [['rep', 'd', -0.12], ['bond', 'd', 'hero', 'enemy', '{hero?выдал|выдала} меня у колодца', 0.6], ['trustAll', '=wit', 'hero', 0.04], ...(c.got ? [['spend', 'hero', '=half'], ['spend', 'd', '=half'], ['refund', '=v']] : [['refund', '=half']])]
              : lightV(S, c) === 'meet' ? [['bond', 'x', 'hero', 'enemy', '{hero?ославил|ославила} нас у колодца', 0.7], ['trust', 'y', 'hero', -0.3], ...(c.aff ? [['unveil', '=aff']] : [['trustAll', '=wit', 'hero', -0.02]])] : []),
            to: (S, c) => ({ dig: 'opened', meet: 'shame', bog: 'nobody' }[lightV(S, c)]), say: (S, c) => ({ dig: '{hero} рассказывает. Все идут смотреть на яму и по дороге берут лопаты', meet: '{hero} рассказывает. {x} ставит ведро на землю, и вода ещё долго качается', bog: '«Там никого нет, — говорит {hero}. — Земля горит сама». «Вот и я говорю, — кивает {e}, — никого не видно»' }[lightV(S, c)]) },
          { id: 'b', label: '«Прежние. Считают своих»', then: 'Туда никто больше не пойдёт. Кроме тех, кому надо.', do: (S, c) => [['trust', 'e', 'hero', 0.15], ...(lightV(S, c) === 'dig' ? [['grain', 'd', 'hero', 2], ['bond', 'd', 'hero', 'debt', '{hero?соврал|соврала} про Прежних и меня не {hero?выдал|выдала}', 0.6]] : lightV(S, c) === 'meet' ? [['bond', 'x', 'hero', 'debt', '{hero?соврал|соврала} за нас всей деревне', 0.8], ['trust', 'y', 'hero', 0.2]] : [])], to: 'shrine', say: '«Считают своих, — говорит {hero}. — До нас ещё далеко». {e} плачет от счастья' },
          { id: 'c', label: 'Сказать, что не {hero?дошёл|дошла}: {hero?уснул|уснула}', then: 'Посмеются и забудут. Сначала над огнями, потом над вами.', do: (S, c) => [['rep', 'hero', -0.02], ...(lightV(S, c) === 'meet' ? [['trust', 'x', 'hero', 0.12], ['trust', 'y', 'hero', 0.12]] : lightV(S, c) === 'dig' ? [['trust', 'd', 'hero', 0.12]] : [])], to: 'slept', say: 'Смеются все. {e} говорит, что усыпить могут тоже только Прежние' },
          { id: 'd', label: 'Промолчать и налить себе воды', then: 'Худшее, что можно сделать с любопытством.', to: 'smile', say: '{hero} пьёт воду, вытирает рот и уходит. К обеду у молчания {hero.gen} уже четыре объяснения' }
        ],
        def: 'd'
      },
      alone: () => ({ to: 'smile' })
    }
  },
  ends: {
    opened: { word: 'яму нашли и закопали', say: '{d} месяц ходит к колодцу {d?последним|последней}. Дети играют в Прежних и дерутся за лопату', mark: (S, T) => ({ k: 'digger', who: T.cast.d, g: T.g, how: 'told' }) },
    shame: { word: 'всё узнали', heavy: 1, say: (S, c) => (c.aff ? 'Дома у обоих в тот вечер горит свет. Долго' : 'Их дразнят до самых морозов. {x} и {y} перестают здороваться уже всерьёз'), mark: (S, T) => ({ k: 'lovers', who: T.cast.x, b: T.cast.y, aff: T.c.aff, g: T.g, how: 'told' }) },
    nobody: { word: 'там никого нет', say: 'Туда начинают водить детей. Дети спрашивают, где никого. Им показывают', mark: (S, T) => ({ k: 'lamp', who: T.cast.e, g: T.g, how: 'true' }) },
    shrine: { word: 'Прежних оставили в покое', do: [['trustAll', '=wit', 'e', 0.05]], say: (S, c) => ({ dig: 'Ямы {=at} к осени становится две. {d} покупает козу и говорит, что {d?нашёл|нашла} её', meet: 'Огни {=at} горят до морозов. Каждый раз — два', bog: 'Старики носят туда блины. Огни блинов не едят, но горят, говорят, теплее' }[lightV(S, c)]), mark: (S, T) => (T.v === 'dig' ? { k: 'digger', who: T.cast.d, g: T.g, how: 'hid' } : T.v === 'meet' ? { k: 'lovers', who: T.cast.x, b: T.cast.y, aff: T.c.aff, g: T.g, how: 'hid' } : { k: 'lamp', who: T.cast.e, g: T.g, how: 'lie' }) },
    slept: { word: 'смотреть ходили, но уснули', say: 'С тех пор, если кто проспал, в деревне говорят: «Прежних считает»' },
    smile: { word: 'никто так и не сказал', say: 'К зиме огней не видно. Объяснений остаётся семь, и два из них — про {hero.acc}' },
    haunted: { word: 'Прежние завыли', do: [['trust', 'd', 'hero', 0.02]], say: '{d} больше не выходит из дома после заката и первым делом учит этому детей. Лопата стоит у вас за дверью', mark: (S, T) => ({ k: 'digger', who: T.cast.d, g: T.g, how: 'howl' }) },
    over: { word: 'огонь залили', do: (S, T) => (T.c.aff ? [['hushed', '=aff']] : []), say: 'Огней больше нет. {x} и {y} здороваются теперь, как все: через раз', mark: (S, T) => ({ k: 'lovers', who: T.cast.x, b: T.cast.y, aff: T.c.aff, g: T.g, how: 'over' }) },
    fed: { word: 'Прежних поставили на довольствие', say: (S, c) => ({ dig: '{d} за осень заметно поправляется. На еду в этом году не жалуется никто из Прежних', meet: 'Миски возвращаются мытыми. Иногда в них яблоки, однажды — солёные грузди', bog: 'Кашу едят вороны. Вороны с тех пор здороваются со всей деревней' }[lightV(S, c)]), mark: (S, T) => ({ k: 'lamp', who: T.cast.e, g: T.g, how: 'fed' }) },
    dark: { word: 'огни погасли сами', say: (S, c) => ({ dig: 'Огни гаснут. {d} той же осенью покупает козу и ни с кем это не обсуждает', meet: 'Огни гаснут с первым холодом. Кто-то двое, говорят, простыли', bog: 'Огни гаснут с первым морозом. {e} считает, что досчитали' }[lightV(S, c)]) }
  }
});
