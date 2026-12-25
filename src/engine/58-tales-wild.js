/* ---------- Ш8, первая партия: «Зверь у околицы» ---------- */
// Something comes at night. Turns: a bear that did not lie down for the winter (bear), a she-bear with a cub (cub), a
// hungry man in a bear's skin (man: a real wanderer of the island, or a poor man of the next village). The first signs
// already tell which, to one who reads them. Whom the hero takes with him matters: a bad end in the forest is a real death.
const beastBring = c => (c.men === 'hy' ? 0.18 : c.men === 'h' ? 0.2 : c.men === 'all' ? 0.12 : 0) + (c.dawn ? 0.12 : 0) - (c.split ? 0.15 : 0) - (c.dark && !c.amb ? 0.06 : 0);
const beastY = c => c.men === 'hy' || c.men === 'all';
const beastBad = (S, c) => (beastY(c) && (c.dark || c.split) ? 'buried' : 'maimed');
const beastSign = (S, c, near) => ({ bear: near ? 'на коре содрано выше вашей головы, и мох на соснах примят боком' : 'собаки забились под крыльцо и до утра не вылезли',
  cub: near ? 'у ручья большие следы стоят на месте, а маленькие — кругом, кругом, кругом' : 'рядом с большими следами есть маленькие, их почти затоптали',
  man: near ? 'у ручья след обрывается, а дальше по песку идут босые ноги' : 'собаки всю ночь молчали: ни одна не подала голоса' }[taleById(S, c.tale).v]);
taleAdd({
  key: 'beast', name: 'Зверь у околицы', far: 1, must: ['h', 'y'], w: 1.2,
  find(S, g, a, far) {
    if (!g.home || g.members.length < 7) return null;
    const F = taleFolk(S, g, a), h = F.filter(m => m.age >= 22 && m.age < 58 && m.energy > 0.35 && m.id !== a.spouse).sort((x, y) => y.skill - x.skill || x.id - y.id)[0]; if (!h) return null;
    const y = F.filter(m => m !== h && m.age < 32 && m.energy > 0.35 && m.id !== h.spouse && m.id !== a.spouse).sort((p, q) => p.age - q.age || p.id - q.id)[0]; if (!y) return null;
    const own = F.filter(m => herdOf(m) >= 1 && m !== h).sort((p, q) => herdOf(q) - herdOf(p) || p.id - q.id)[0];
    const D = m => Math.hypot(m.x - g.home.x, m.y - g.home.y), lone = S.agents.filter(m => !m.group && m.age >= 17 && m.age < 60 && D(m) < 420 && !unfree(m) && !taleBusy(S, m.id)).sort((p, q) => D(p) - D(q) || p.id - q.id)[0];
    const poor = lone ? null : S.agents.filter(m => m.group && m.group !== g.id && S._g.get(m.group).home && m.age >= 18 && m.age < 55 && m.wealth < 8 && D(m) < 420 && !unfree(m) && !awayOf(S, m) && !taleBusy(S, m.id)).sort((p, q) => p.wealth - q.wealth || p.id - q.id)[0];
    const man = [lone || poor].filter(m => m && !taleTwins(S, [h.id, y.id, m.id]))[0];
    return { cast: { h: h.id, y: y.id, ...(own ? { own: own.id } : {}) }, c: { goat: own ? 1 : 0, manId: man ? man.id : 0, lone: man && !man.group ? 1 : 0, manG: man && man.group ? S._g.get(poor.group).name : '', men: '', scout: 0 }, s: 1 };
  },
  truths: ['bear', 'cub', 'man'],
  turns: (S, f) => ['bear', 'cub'].concat(f.c.manId ? ['man'] : []),
  start(S, T) { if (T.v === 'man') T.cast.man = T.c.manId; taleAct(S, T, { do: T.c.goat ? [['cull', 'own', 1]] : [['loss', 4]] }); },
  first: 'tracks',
  stages: {
    tracks: {
      wait: [1, 6],
      scene: {
        cast: ['h'], days: 3,
        title: (S, c) => (c.goat ? 'Ночью у {own.gen} задрали козу' : 'Ночью кто-то разломал клеть с припасом'),
        why: (S, c) => ['следы у плетня — с миску, когти длинные', '{h} присел{h?|а} над следом и долго не встаёт', beastSign(S, c, 0)],
        opts: [
          { id: 'a', label: 'Собирать охоту', then: 'Завтра в лес. Сначала решите, с кем.', to: 'party', say: '{hero} {you?говорит|говорите}, что {you?пойдёт|пойдёте}. Желающих пойти следом сразу становится меньше' },
          { id: 'b', label: 'Сперва пройти по следу {hero?одному|одной}', then: 'Ноги устанут, глаза увидят.', do: [['tire', 'hero', 0.07]], to: 'party', set: { scout: 1 }, say: '{hero} {you?идёт|идёте} по следу до ручья и {you?возвращается|возвращаетесь} затемно' },
          { id: 'c', label: 'Сесть ночью в засаду у загона', then: '{hero?Один|Одна}, в темноте, рядом с приманкой. Приманка — тоже вы.', do: [['tire', 'hero', 0.07]], to: (S, c) => taleById(S, c.tale).v, set: { men: 'one', amb: 1, dark: 1 }, say: '{hero} {you?садится|садитесь} за поленницу. К полуночи становится ясно, как громко {hero} {you?дышит|дышите}' },
          { id: 'd', label: 'Поставить тын и в лес не ходить', then: 'Неделя работы. Зверь останется, но не ваш.', do: [['tire', 'hero', 0.12], ['trustAll', '=wit', 'hero', 0.02]], to: 'quiet', say: '{hero} {you?берёт|берёте} топор и {you?начинает|начинаете} с того угла, где следы' },
          { id: 'e', label: 'Это дело охотников', then: '{h} сходит. {h?Он|Она} всегда ходит.', to: 'others', say: '{hero} {you?желает|желаете} {h.dat} удачи. {h} проверяет рогатину и не отвечает' }
        ],
        def: 'e'
      },
      alone: () => ({ to: 'others' })
    },
    others: { // the village hunts without the hero
      wait: [3, 8],
      alone: (S, T) => { const r = dramaRoll(S, `tale:${T.id}:hunt`); return T.v === 'man' ? { to: 'gone', say: '{h} три дня ходит по лесу и говорит, что зверь ушёл. Смотрит при этом в сторону' } : r < 0.5 ? { to: 'slain', set: { by: 1 }, do: [['glory', 'h', 1.5]], say: '{h} приносит из леса шкуру. Рассказывает коротко: «Был. Нету»' } : r < 0.8 ? { to: 'maimed', set: { hurt: 'h' }, say: '{h} возвращается без рогатины и три дня молчит' } : { to: 'young', say: '{h} ходит по следу и каждый раз опаздывает на день' }; }
    },
    quiet: { // a fence stands; but not everyone in the village is content with a fence
      wait: [8, 20],
      alone: (S, T) => ({ to: dramaRoll(S, `tale:${T.id}:quiet`) < 0.55 ? 'young' : 'fence' })
    },
    young: { // nobody went, so the youngest went alone
      wait: [2, 8], hot: 1,
      scene: {
        cast: ['y', 'h'], near: ['h'], days: 2,
        title: '{y} не {y?ночевал|ночевала} дома, и рогатины над дверью нет',
        why: ['«Раз никто не идёт», — {y?сказал|сказала} вчера {y}. Все засмеялись', 'след ведёт в лес, шаг широкий, гордый', 'обратного следа нет'],
        opts: [
          { id: 'a', label: 'Идти следом сейчас', then: 'Стемнеет через час. {y} там уже с ночи.', do: [['trust', 'y', 'hero', 0.2]], to: (S, c) => taleById(S, c.tale).v, set: { men: 'hy', dark: 1 }, say: '{hero} и {h} {you?уходят|уходите} почти бегом. {y.acc} находят у ручья: сидит и делает вид, что так и {y?задумал|задумала}' },
          { id: 'b', label: 'Поднять всех и идти с огнём', then: 'Выйдете к утру. Зато лес будет светлый.', to: (S, c) => taleById(S, c.tale).v, set: { men: 'all', dawn: 1 }, say: 'К утру в лесу людей больше, чем в деревне. {y} находится раньше зверя и просит не говорить дома' },
          { id: 'c', label: 'Ждать: сходит и вернётся', then: 'Все так делали в эти годы. Вернулись почти все.', roll: { p: 0.62, win: [['trust', 'y', 'hero', 0.05]], winTo: 'hare', lose: [], loseTo: 'lostY', winSay: 'К вечеру {y} выходит из леса с зайцем и таким лицом, что про медведя никто не спрашивает', loseSay: 'К вечеру {y} не выходит из леса. И к утру тоже' } }
        ],
        def: 'c'
      },
      alone: (S, T) => (dramaRoll(S, `tale:${T.id}:young`) < 0.7 ? { to: 'hare', say: '{y} уходит в лес за медведем и возвращается с зайцем' } : { to: 'lostY' })
    },
    party: {
      wait: [1, 2], hot: 1,
      scene: {
        cast: ['h', 'y'], follow: true, days: 3,
        title: 'Кого берёте в лес?',
        why: (S, c) => [c.scout ? beastSign(S, c, 1) : '', '{h} {h?ходил|ходила} на такого дважды. Об одном разе {h} не рассказывает', '{y} уже стоит у ворот с рогатиной и очень старается не улыбаться'],
        opts: [
          { id: 'a', label: 'Только {h.acc}', then: 'Тихо и надёжно. {y} обидится.', do: [['trust', 'y', 'hero', -0.05]], to: 'wood', set: { men: 'h' }, say: '«Вдвоём», — {you?говорит|говорите} {hero}. {y} уходит за угол, чтобы никто не видел лица' },
          { id: 'b', label: '{h.acc} и {y.acc}', then: '{y?Ему|Ей} надо когда-то начинать. Лес для этого место плохое, но другого нет.', do: [['trust', 'y', 'hero', 0.12]], to: 'wood', set: { men: 'hy' }, say: '{y} кивает так, будто {y?его|её} каждый день зовут на медведя' },
          { id: 'c', label: 'Всех, кто удержит кол', then: 'Много шума, много глаз. И много спин.', to: 'wood', set: { men: 'all' }, say: 'В лес уходят девятеро, считая двоих, которые просто не успели отказаться' },
          { id: 'd', label: 'Никого', then: 'Либо слава, либо искать вас будут долго.', to: 'wood', set: { men: 'one' }, say: '{hero} {you?уходит|уходите} до света, чтобы не отговаривали' }
        ],
        def: 'a'
      },
      alone: () => ({ to: 'others' })
    },
    wood: {
      wait: [1, 1], hot: 1,
      scene: {
        cast: ['h', 'y'], follow: true, days: 2,
        title: 'К вечеру след раздваивается',
        why: (S, c) => [c.men === 'one' ? 'спросить не у кого' : '{h} показывает налево, потом направо и пожимает плечами', c.men === 'all' ? 'половина охоты уже спрашивает, не пора ли назад' : beastY(c) ? '{y} шёпотом спрашивает, далеко ли ещё. Шёпот слышно на весь лес' : 'в лесу тихо, как в избе, где только что говорили о вас', 'темнеет'],
        opts: [
          { id: 'a', label: 'Идти, пока видно', then: 'Зверь тоже устал. Наверное.', to: (S, c) => taleById(S, c.tale).v, set: { dark: 1 }, say: '{hero} {you?идёт|идёте} дальше. Деревья становятся одинаковыми' },
          { id: 'b', label: 'Развести огонь и ждать утра', then: 'Холодно, зато всё видно. Вас — тоже.', do: [['tire', 'hero', 0.05]], to: (S, c) => taleById(S, c.tale).v, set: { dawn: 1 }, say: 'Огонь горит всю ночь. Дважды за ним что-то вздыхает' },
          { id: 'c', label: 'Разделиться', then: 'Кто-нибудь да найдёт. Вопрос, кто кого.', need: (S, c) => c.men !== 'one', to: (S, c) => taleById(S, c.tale).v, set: { split: 1 }, say: '«Кто увидит — свистнет», — {you?говорит|говорите} {hero}. Свистеть, как выяснится, умеют не все' }
        ],
        def: 'b'
      },
      alone: () => ({ to: 'others' })
    },
    bear: {
      wait: [1, 1], hot: 1,
      scene: {
        cast: ['h', 'y'], follow: true, days: 2,
        title: (S, c) => (c.amb ? 'Медведь пришёл и смотрит не на загон, а на вас' : 'Медведь стоит в десяти шагах и никуда не торопится'),
        why: (S, c) => [c.men === 'one' ? 'кроме вас, здесь никого' : c.split ? 'свистнуть вы успели. Сколько до остальных, не знаете' : c.men === 'all' ? 'за спиной слышно, как охоты становится меньше' : c.men === 'hy' ? '{h} справа, {y} слева, вы посередине' : '{h} справа и уже не дышит', 'он больше, чем говорили следы', c.dawn ? 'светло, и под ногами твёрдо' : 'видно плохо: он темнее, чем всё остальное'],
        opts: [
          { id: 'a', label: 'Бить {hero?самому|самой}', then: 'Один удар. Второго он не даст.', roll: { p: (S, c, sc, a) => clamp(0.22 + a.skill * 0.25 + a.energy * 0.15 + beastBring(c), 0.1, 0.85), win: [['glory', 'hero', 2.5], ['rep', 'hero', 0.08], ['find', 'hero', 6], ['bio', 'hero', 'hunt', 'Берёт медведя, который ходил к деревне'], ['trustAll', '=wit', 'hero', 0.05]], winTo: 'slain', lose: [['tire', 'hero', 0.4], ['bio', 'hero', 'hurt', '{hero?Ранен|Ранена|Ранены} медведем']], loseTo: beastBad,
            winSay: 'Рогатина входит, древко трещит, и становится очень тихо. {hero} {you?стоит|стоите} и не сразу {you?вспоминает|вспоминаете}, что можно дышать', loseSay: 'Древко ломается. Дальше {hero} {you?помнит|помните} только запах' } },
          { id: 'b', label: 'Оставить удар {h.dat}', then: '{h?Он|Она} это умеет. Ваше дело — стоять и не бежать.', need: (S, c) => c.men !== 'one' && !c.split, roll: { p: (S, c, sc) => clamp(0.4 + S._a.get(sc.cast.h).skill * 0.3 + beastBring(c), 0.2, 0.92), win: [['glory', 'h', 2], ['trust', 'h', 'hero', 0.12], ['find', 'hero', 3], ['find', 'h', 3]], winTo: 'slain', winSet: { by: 1 }, lose: [['bond', 'h', 'hero', 'debt', '{hero?вытащил|вытащила} меня из-под медведя', 0.7]], loseTo: beastBad, loseSet: (S, c) => (beastBad(S, c) === 'buried' ? {} : { hurt: 'h' }),
            winSay: '{h} делает шаг, один. Медведь садится, как человек, который вдруг устал', loseSay: '{h} делает шаг, и под ногой едет камень. Дальше все кричат сразу' } },
          { id: 'c', label: 'Отходить, не поворачиваясь', then: 'Живыми вернётесь почти наверняка. Он — тоже.', roll: { p: (S, c) => (c.dark || c.split ? 0.75 : 0.9), winTo: 'left', lose: [['tire', 'hero', 0.2]], loseTo: 'maimed', loseSet: (S, c) => ({ hurt: c.men === 'one' ? 'hero' : 'h' }), winSay: (S, c) => (c.men === 'one' ? '{hero} {you?отходит|отходите} шаг за шагом. Медведь провожает до опушки, как хозяин' : 'Они отходят шаг за шагом. Медведь провожает их до опушки, как хозяин'), loseSay: (S, c) => (c.men === 'one' ? '{hero} {you?отходит|отходите} шаг за шагом, а потом всё-таки {you?бежит|бежите}' : 'Кто-то всё-таки побежал') } }
        ],
        def: 'c'
      },
      alone: () => ({ to: 'left' })
    },
    cub: {
      wait: [1, 1], hot: 1,
      scene: {
        cast: ['h', 'y'], follow: true, days: 2,
        title: 'Медведица встаёт на дыбы, а за ней — медвежонок',
        why: (S, c) => ['у неё перебита лапа: зверя в лесу ей уже не догнать, козу — ещё можно', c.men === 'one' ? 'она рычит, но с места не идёт' : '{h} опускает рогатину на ладонь: «Решай»', 'медвежонок смотрит на вас с большим интересом'],
        opts: [
          { id: 'a', label: 'Бить обоих', then: 'Мяса до весны. И тихо будет.', roll: { p: (S, c, sc, a) => clamp(0.4 + a.skill * 0.2 + beastBring(c), 0.2, 0.9), win: [['find', 'hero', 8], ['glory', 'hero', 1]], winTo: 'cubs', lose: [['tire', 'hero', 0.35]], loseTo: 'maimed', loseSet: { hurt: 'hero' }, winSay: 'Всё кончается быстро. Мясо несут молча', loseSay: 'Перебитая лапа у неё левая. {hero} {you?узнаёт|узнаёте} это слишком поздно' } },
          { id: 'b', label: 'Отойти и дать уйти', then: 'Скажут, что {hero?струсил|струсила|струсили}. Она уйдёт за реку.', do: [['trustAll', '=wit', 'hero', -0.02]], to: 'spared', say: '{hero} {you?отступает|отступаете} на шаг, потом ещё на один. Медведица опускается и уходит, подталкивая медвежонка носом' },
          { id: 'c', label: 'Отогнать огнём, медвежонка забрать', then: 'Зачем — придумаете дома.', need: (S, c) => c.men !== 'one', roll: { p: (S, c) => clamp(0.5 + beastBring(c), 0.25, 0.8), winTo: 'pet', lose: [['tire', 'hero', 0.2]], loseTo: 'maimed', loseSet: { hurt: 'h' }, winSay: '{h} машет головнёй, медведица отступает, а медвежонок сам залезает в мешок. Там рыба', loseSay: 'Огонь гаснет раньше, чем медвежонок оказывается в мешке' } }
        ],
        def: 'b'
      },
      alone: () => ({ to: 'spared' })
    },
    man: {
      wait: [1, 1], hot: 1, must: ['h', 'y', 'man'], apart: ['man'], lost: (S, T, role) => (role === 'man' && taleP(S, T, 'man') ? null : { to: 'gone', say: 'След кончается у реки. Зверь больше не приходит' }),
      scene: {
        cast: ['man'], near: [], follow: true, days: 3,
        title: 'Под шкурой — человек',
        why: (S, c) => [c.amb ? '{man?он дошёл|она дошла} до загона, {man?увидел|увидела} вас и {man?сел|села} на землю' : c.dawn ? '{man?вышел|вышла} к вашему огню под утро: замёрз{man?|ла}' : 'медведь оступился и выругался', c.lone ? '{man} живёт в лесу {man?один|одна} и давно ни с кем не {man?говорил|говорила}' : '{man} из «{=manG}», дома пусто', '«Козу жалко, — говорит {man}. — Себя жальче»'],
        opts: [
          { id: 'a', label: 'Вести в деревню на суд', then: 'Пусть люди посмотрят, какой у нас медведь.', do: [['rep', 'man', -0.2], ['rep', 'hero', 0.04], ['trustAll', '=wit', 'hero', 0.05], ['bond', 'man', 'hero', 'enemy', '{hero?привёл|привела} меня на суд в шкуре', 0.6]], to: 'judged', say: '{hero} {you?ведёт|ведёте} медведя через всю деревню. Собаки узнают {man?его|её} и виляют хвостами' },
          { id: 'b', label: 'Дать 4 меры зерна и отпустить', then: 'Больше не придёт. Скорее всего.', need: (S, c, sc, a) => a.wealth >= 6, do: [['grain', 'hero', 'man', 4], ['bond', 'man', 'hero', 'debt', '{hero?накормил|накормила} меня, а {hero?мог|могла} убить', 0.8]], to: 'letgo', say: '{man} берёт мешок и кланяется вместе со шкурой. Со стороны это выглядит странно' },
          { id: 'c', label: 'Позвать жить в деревню', then: 'Лишние руки. И все будут знать, чьи.', need: (S, c) => c.lone, do: [['movein', 'man', '=vg'], ['bond', 'man', 'hero', 'debt', '{hero?привёл|привела} меня из леса к людям', 0.9], ['trustAll', '=wit', 'hero', -0.02]], to: 'taken', say: '{man} снимает шкуру, и оказывается, что под ней совсем немного человека' },
          { id: 'd', label: 'Забрать шкуру и никому не говорить', then: 'Зверя больше не будет. Вопросов тоже.', do: [['bond', 'man', 'hero', 'debt', '{hero?взял|взяла} шкуру, а не меня', 0.5], ['glory', 'hero', 1]], to: 'skin', say: '{hero} {you?приносит|приносите} в деревню шкуру. На вопрос, где туша, {you?отвечает|отвечаете}: «Далеко»' }
        ],
        prep(S, c) { c.vg = taleById(S, c.tale).g; },
        def: 'b'
      },
      alone: () => ({ to: 'gone' })
    }
  },
  ends: {
    slain: { word: 'зверя взяли', say: (S, c) => (c.by ? 'Шкуру вешают на ворота {h.gen}. Дети ходят трогать когти' : 'Шкуру вешают на ваши ворота. Дети ходят трогать когти') },
    maimed: { word: 'зверь ушёл, раны остались', do: (S, T) => (T.c.hurt && T.c.hurt !== 'hero' ? [['tire', T.c.hurt, 0.35]] : []), say: (S, c) => (c.hurt && c.hurt !== 'hero' ? `До весны {${c.hurt}} ходит с палкой. Зверь не ходит вовсе: видно, и ему хватило` : 'До деревни {hero.acc} ведут под руки. Зверь больше не приходит: видно, и ему хватило') },
    buried: { word: 'зверя взяли, но не все вернулись', do: [['bio', 'y', 'hunt', 'Закрывает собой товарищей от медведя'], ['die', 'y', 'beast'], ['trustAll', '=wit', 'hero', -0.06]], say: '{y} {y?встал|встала} между ними и медведем раньше, чем кто-нибудь успел крикнуть. Медведя добили. Домой несли обоих', loud: 1, heavy: 1, mark: (S, T) => ({ k: 'beastdead', who: T.cast.y, g: T.g }) },
    left: { word: 'зверь остался в лесу', do: (S, T) => (T.c.goat ? [['cull', 'own', 1]] : [['loss', 4]]), say: 'До первого снега зверь приходит ещё дважды. Потом перестаёт, и об этом говорят так, будто сами прогнали' },
    cubs: { word: 'взяли медведицу и медвежонка', do: [['trust', 'y', 'hero', -0.1]], say: 'Мяса хватает до весны. {y} его не ест' },
    spared: { word: 'медведицу отпустили', say: 'За рекой ещё месяц видят следы, большие и маленькие. Потом только маленькие' , mark: (S, T) => ({ k: 'spared-bear', who: T.cast.h, g: T.g }) },
    pet: { word: 'медвежонок живёт в деревне', do: [['trustAll', '=wit', 'hero', 0.03]], say: 'Медвежонок спит у колодца, ест всё и боится гусей. Деревня делает вид, что это временно', loud: 1, mark: (S, T) => ({ k: 'pet', who: T.cast.y, g: T.g }) },
    judged: { word: 'медведя судили', do: [['store', 'man', 4]], say: '{man.dat} велят вернуть за козу и уйти. Шкуру оставляют в амбаре: вдруг ещё кому понадобится' },
    letgo: { word: 'медведя накормили', mark: (S, T) => ({ k: 'skinman', who: T.cast.man, g: T.g, how: 'fed' }) },
    taken: { word: 'медведь стал соседом', say: 'Первую неделю {man} спит на полу. Собаки ходят за {man?ним|ней} следом', mark: (S, T) => ({ k: 'skinman', who: T.cast.man, g: T.g, how: 'in' }) },
    skin: { word: 'шкура лежит в вашем сундуке', mark: (S, T) => ({ k: 'skinman', who: T.cast.man, g: T.g, how: 'skin' }) },
    gone: { word: 'зверь ушёл сам' },
    hare: { word: 'за медведем пошли, вернулись с зайцем', say: 'Зверь с тех пор не приходит. {y} считает, что это {y?он|она} его {y?напугал|напугала}. Спорить никто не берётся' },
    lostY: { word: 'из леса вернулись не все', heavy: 1, loud: 1, do: [['die', 'y', 'beast'], ['trustAll', '=wit', 'hero', -0.04]], say: '{y.acc} находят через три дня. Рогатина цела: {y} так и не {y?успел|успела} ею ударить', mark: (S, T) => ({ k: 'beastdead', who: T.cast.y, g: T.g }) },
    fence: { word: 'отгородились', say: 'Тын стоит. Зверь дважды обходит его кругом и уходит к соседям. Соседи, говорят, тоже ставят тын' }
  }
});
