/* ---------- Ш8, вторая партия: «Вещий» ---------- */
// Someone says to an old man before the whole village that he will not live to the next turn of the year. The world keeps
// the count: if the old one dies by the term of his own life, it came true, and no answer of the hero's can undo it.
// Turns: a dream the seer himself is afraid of (voice); he has seen the old one cough blood and does not know how else to
// make him lie down (sick: here care helps); a grudge that was said aloud and cannot be taken back (grudge).
const OMEN_TILL = ['снега', 'первой травы', 'сенокоса', 'жатвы'];
const OMEN_COME = ['Снег лёг ночью', 'Трава взошла', 'Косы уже точат', 'Рожь стоит золотая'];
// the next turn of the year far enough to be believed in and near enough to be afraid of
function omenTerm(S) {
  let p = seasonOf(S.tick, S.climate);
  for (let d = 1; d < 260; d++) { const s = seasonOf(S.tick + d, S.climate); if (s !== p && d >= 75) return { d, s }; p = s; }
  return { d: 120, s: 0 };
}
// what he tells the hero about himself: nothing but what anyone could see who looked
function omenSay(S, c, sc) {
  const a = S._a.get(S.hero.id), sp = a.spouse && S._a.get(a.spouse), foe = S.agents.find(m => m.group === a.group && m !== a && (b => b && b[0] === 'enemy')(bondOf(m, a)));
  if (a.preg || (sp && sp.preg)) return '«За столом у тебя скоро станет теснее», — говорит {p}. Это правда, но {p} и не знать об этом не {p?мог|могла}: через плетень живёте';
  if (foe) return `«Обернись раз, — говорит {p}. — ${foe.name} давно за спиной стоит». Про это знала вся деревня. Кроме, выходит, вас`;
  if (a.wealth < 8) return '«Закром у тебя звенит, — говорит {p}. — Это я и без снов слышу». Две меры, впрочем, берёт';
  return '«Проживёшь долго, — говорит {p}, — и всё время будешь чем-то {hero?недоволен|недовольна}». {hero} {hero?недоволен|недовольна} ответом';
}
const omenDies = T => (T.v === 'sick' ? (T.c.cure >= 2 ? 0.2 : T.c.cure || T.c.kept ? 0.45 : 0.75) : T.v === 'voice' ? (T.c.kept || T.c.busy ? 0.12 : 0.25) : (T.c.kept || T.c.busy ? 0.02 : 0.08));
taleAdd({
  key: 'omen', name: 'Вещий', far: 1, must: ['o', 'p'], w: 1.6,
  find(S, g, a, far) {
    if (!g.home || g.members.length < 7) return null;
    const F = taleFolk(S, g, a), O = F.filter(m => m.age >= 48 && m.id !== a.spouse).sort((x, y) => y.age - x.age || x.id - y.id).slice(0, 3); if (!O.length) return null;
    let best = null;
    for (const o of O) for (const p of F) {
      if (p === o || p.id === g.leader || p.id === a.spouse || p.age < 20 || kin(p, o)) continue;
      const b = bondOf(p, o), bad = b && BOND_W[b[0]] < 0 ? 1 : 0, s = (p.piety || 0.4) + bad * 0.6 + (o.age - 48) * 0.02;
      if (!best || s > best.s) best = { o, p, s, bad };
    }
    if (!best) return null;
    const { o, p, bad } = best, t = omenTerm(S), goat = herdOf(o) >= 1 ? 1 : 0;
    return { cast: { o: o.id, p: p.id }, s: 1,
      c: { term: S.tick + t.d, till: OMEN_TILL[t.s], comes: OMEN_COME[t.s], bad, kin: !far && kin(o, a) ? 1 : 0, goat, gift: goat ? 'козу' : 'корыто и 3 меры зерна', took: 0, kept: 0, busy: 0, cure: 0, bet: 0, clue: '' } };
  },
  turns: ['voice', 'sick', 'grudge'],
  lost(S, T, role) {
    const dead = !!taleDead(S, T.cast[role]);
    if (role === 'o') return dead ? { to: 'came', set: { early: 1 } } : { to: 'away', say: '{o} уходит из деревни. «Там, — говорит, — меня ещё не отпевали»' };
    return dead ? { to: 'outlived' } : { to: 'away', say: '{p} уходит из деревни, никому ничего не предсказав' };
  },
  first: 'said',
  stages: {
    said: {
      wait: [1, 8],
      scene: {
        cast: ['p', 'o'], days: 3,
        title: '«До {=till} не доживёшь», — говорит {p} {o.dat} у колодца',
        why: (S, c) => [c.kin ? '{o} — ваша родня. На вас теперь тоже смотрят' : 'утро, полдеревни с вёдрами, и слышали все', '{o} смеётся {o?первым|первой}. Потом смеётся один раз ещё, тише', '{p} бледнеет и уходит, не набрав воды'],
        opts: [
          { id: 'a', label: 'Рассмеяться вместе с {o.ins}', then: 'Смех — тоже лекарство. На один день.', do: [['trust', 'o', 'hero', 0.08]], to: 'gifts', say: '{hero} хохочет так, что вода выплёскивается. {o} хохочет тоже, но ведро ставит осторожно' },
          { id: 'b', label: 'Пойти за {p.ins} и спросить, что {p?он видел|она видела}', then: 'Ответит. Может быть, даже правду.', to: 'gifts',
            set: (S, c) => ({ ask: 1, clue: { voice: '{p} {p?говорил|говорила} про сон: третий раз один и тот же', sick: '{p} {p?велел|велела} смотреть {o.dat} на ногти', grudge: '{p} всё {p?смотрел|смотрела} на новый забор {o.gen}' }[taleById(S, c.tale).v] }),
            say: (S, c) => ({ voice: '«Сон, — говорит {p}. — Третий раз. Два прежних сбылись, и я им не {p?рад|рада}»', sick: '«Ты на {o?его|её} ногти посмотри, — говорит {p}. — Синие. Где тут сон?»', grudge: '«Что {p?видел, то видел|видела, то видела}», — говорит {p} и смотрит мимо {hero.gen}, на новый забор {o.gen}' }[taleById(S, c.tale).v]) },
          { id: 'c', label: 'Поспорить при всех на 5 мер, что доживёт', then: 'Проиграете — отдадите в амбар. И спорить будет уже не с кем.', need: (S, c, sc, a) => a.wealth >= 7, do: [['trust', 'o', 'hero', 0.12], ['trust', 'p', 'hero', -0.05]], to: 'gifts', set: { bet: 1 }, say: '«Пять мер, что переживёт», — говорит {hero}. {o} просит не подвести и сам{o?|а} не понимает, кого' },
          { id: 'd', label: 'Потребовать, чтобы {p} {p?взял|взяла} слова назад', then: 'При всех. {p} не из тех, кто берёт назад.', do: [['trust', 'p', 'hero', -0.1], ['trust', 'o', 'hero', 0.06]], to: 'gifts', say: '«Я бы и {p?рад|рада}», — отвечает {p}. Это хуже, чем если бы {p?он спорил|она спорила}' },
          { id: 'e', label: 'Набрать воды и идти домой', then: 'Мало ли что говорят у колодца.', to: 'gifts', say: '{hero} набирает воды. У колодца так тихо, что слышно, как капает с ведра' }
        ],
        def: 'e'
      },
      alone: () => ({ to: 'gifts', say: '{p} при всех говорит {o.dat}, что до {=till} {o?он|она} не доживёт' })
    },
    gifts: { // the condemned one gives away what he has
      wait: [12, 25], skip: 1,
      scene: {
        cast: ['o'], near: ['o'], days: 4,
        title: '{o} раздаёт своё добро и сегодня {o?дошёл|дошла} до вас',
        why: (S, c) => [c.clue, c.goat ? 'в руке у {o.gen} верёвка, на верёвке коза. «Бери. Мне-то куда»' : 'в руках у {o.gen} корыто, в корыте зерно. «Бери. Мне-то куда»', 'крышу {o} чинить {o?перестал|перестала}: «Мне дотянет»', '{o} {o?повеселел|повеселела}, и это пугает больше всего'],
        opts: [
          { id: 'a', label: 'Взять {=gift}', then: 'Отказать — обидеть. Взять — запомнить.', do: (S, c) => [c.goat ? ['herd', 'o', 'hero', 1] : ['grain', 'o', 'hero', 3], ['trust', 'o', 'hero', 0.05]], to: 'queue', set: { took: 1 }, say: '{hero} берёт. {o} хлопает {hero.acc} по плечу: «Вспоминай, когда пользоваться будешь»' },
          { id: 'b', label: '«{o?Самому|Самой} пригодится»', then: 'Вернёте {o.dat} то, от чего {o?он избавлялся|она избавлялась}.', do: [['trust', 'o', 'hero', 0.1]], to: 'queue', set: { kept: 1 }, say: '«Кому пригодится — мне?» — удивляется {o}. Но уносит обратно, и по дороге что-то в этом находит' },
          { id: 'c', label: 'Позвать {o.acc} перекрывать вашу крышу', then: 'Некогда умирать, когда держишь лестницу.', do: [['tire', 'hero', 0.05], ['trust', 'o', 'hero', 0.12]], to: 'queue', set: { busy: 1 }, say: '{o} ворчит три дня подряд и за три дня ни разу не вспоминает, до чего {o?он|она} не доживёт' },
          { id: 'd', label: 'Спросить, болит ли что', then: 'Вопрос простой. Его почему-то никто не задал.', to: 'queue', set: (S, c) => (taleById(S, c.tale).v === 'sick' ? { cure: 1, clue: '{o} кашляет в тряпку и тряпку прячет' } : { kept: 1, clue: 'у {o.gen} ничего не болит' }),
            say: (S, c) => (taleById(S, c.tale).v === 'sick' ? '«Ничего не болит», — говорит {o} и кашляет в тряпку. Тряпку прячет, но {hero} {hero?успел|успела} увидеть' : '«Да ничего, — говорит {o} и сам{o?|а} удивляется. — Ничего не болит. Вот ведь»') },
          { id: 'e', label: 'Сказать спасибо и ничего не брать', then: 'Пойдёт дальше по дворам.', to: 'queue', say: '{o} кивает и идёт к соседям. Соседи берут' }
        ],
        def: 'e'
      },
      alone: () => ({ to: 'queue', say: '{o} раздаёт соседям своё добро. Соседи берут и благодарят, глядя в землю' })
    },
    queue: { // and people have come to believe
      wait: [10, 22], skip: 1,
      scene: {
        cast: ['p'], near: ['p'], days: 4,
        title: 'К {p.dat} очередь: все хотят знать своё',
        why: (S, c) => ['за слово платят зерном, мешки стоят прямо на крыльце', { voice: '{p} мешков не берёт, не спит и просит всех уйти. От этого верят сильнее', sick: '{p} всем говорит одно: «Мойте руки». Очередь уходит недовольная и приходит снова', grudge: '{p} мешки берёт, а смотрит поверх голов, на двор {o.gen}' }[taleById(S, c.tale).v], 'в поле {p} не {p?выходил|выходила} вторую неделю'],
        opts: [
          { id: 'a', label: 'Отстоять очередь и спросить о себе', then: '2 меры. Будет что рассказать дома.', need: (S, c, sc, a) => a.wealth >= 3, do: [['grain', 'hero', 'p', 2]], to: 'eve', say: omenSay },
          { id: 'b', label: 'Прийти ночью, когда все уйдут', then: 'Днём {p?пророк|пророчица}. Ночью — человек.', to: 'night', say: '{hero} ждёт, пока погаснут чужие лучины, и стучит в окно, а не в дверь' },
          { id: 'c', label: 'Сказать очереди, чтобы шла работать', then: 'Послушают, если вам верят. Поле ждать не любит.', roll: { p: (S, c, sc, a) => clamp(0.4 + taleMean(S, c.wit, a), 0.15, 0.85), win: [['refund', 5], ['trustAll', '=wit', 'hero', 0.03]], winTo: 'eve', winSet: { calm: 1 }, lose: [['trustAll', '=wit', 'hero', -0.03]], loseTo: 'eve',
            winSay: '«И правда», — говорит кто-то сзади, и очередь редеет. К вечеру в поле людей больше, чем было с весны', loseSay: 'Очередь оборачивается и смотрит. {hero} понимает, что стоит в ней {hero?последним|последней}' } },
          { id: 'd', label: 'Пройти мимо', then: 'Вам про себя и так всё известно.', to: 'eve', say: '{hero} проходит мимо. Очередь провожает {hero?его|её} взглядом: видно, {hero?ему|ей} уже сказали' }
        ],
        def: 'd'
      },
      alone: () => ({ to: 'eve', say: 'К {p.dat} ходят узнать своё. Платят зерном' })
    },
    night: {
      wait: [1, 2], hot: 1,
      scene: {
        cast: ['p'], near: ['p'], follow: true, days: 3,
        title: (S, c) => ({ voice: '«Я не хочу, чтобы сбылось», — говорит {p}', sick: '{p} толчёт травы и ругается шёпотом', grudge: '{p} разговаривает со стеной. За стеной — двор {o.gen}' }[taleById(S, c.tale).v]),
        why: (S, c) => ({ voice: ['сидит в темноте, еда на столе нетронутая', '«Не сбудется — засмеют, — говорит {p}. — Сбудется — я с этим жить не смогу»', '«Лучше бы засмеяли»'],
          sick: ['«{o?Он|Она} кровью кашляет с прошлой осени, — говорит {p}. — Я {p?просил|просила} лечь. {o?Смеётся|Смеётся}»', '«Вот и {p?сказал|сказала} при всех. Думаю: испугается — ляжет»', '«А {o?он|она} добро раздаёт. {o?Дурень|Дурёха}»'],
          grudge: [c.bad ? 'ссора у них старая, её вся деревня помнит' : '«Двадцать лет, — говорит {p}. — Двадцать лет {o?он ходит|она ходит} мимо и не здоровается»', '«Я {p?хотел|хотела}, чтоб {o?он|она} хоть раз {o?испугался|испугалась}»', '«А теперь как назад?» — спрашивает {p}. Не у вас. У стены'] }[taleById(S, c.tale).v]),
        opts: [
          { id: 'a', label: 'Признаться завтра при всех — вместе', then: 'Встанете рядом. Смеяться будут над обоими.', need: (S, c) => taleById(S, c.tale).v === 'grudge', roll: { p: (S, c, sc, a) => clamp(0.35 + trustOf(S, S._a.get(sc.cast.p), a) * 0.8, 0.15, 0.85), winTo: 'confessed', lose: [['trust', 'p', 'hero', -0.05]], loseTo: 'eve',
            winSay: '«Соврал{p?|а} я», — говорит {p} у того же колодца. {hero} стоит рядом и смотрит на людей по очереди', loseSay: '{p} кивает, а утром выходит к людям и говорит о погоде. {hero} стоит рядом, {hero?дурак дураком|дура дурой}' } },
          { id: 'b', label: 'Усадить {p.acc} и {o.acc} за один стол', then: 'Без людей. С пивом. 3 меры на угощение.', need: (S, c, sc, a) => taleById(S, c.tale).v === 'grudge' && a.wealth >= 5, do: [['spend', 'hero', 3]], roll: { p: 0.6, winTo: 'peace', lose: [['tire', 'hero', 0.05]], loseTo: 'eve',
            winSay: 'До полуночи молчат. Потом {o} спрашивает: «А чего ты сам{p?|а} не {p?здоровался|здоровалась}?» К утру не остаётся ни пива, ни пророчества', loseSay: 'До полуночи молчат. Потом вспоминают, кто первый начал, и лавку приходится чинить' } },
          { id: 'c', label: 'Вместе уложить {o.acc} и лечить', then: '4 меры на мёд и сало и три недели ругани.', need: (S, c, sc, a) => taleById(S, c.tale).v === 'sick' && a.wealth >= 5, do: [['spend', 'hero', 4], ['tire', 'hero', 0.08], ['trust', 'p', 'hero', 0.2], ['trust', 'o', 'hero', 0.05]], to: 'eve', set: { cure: 2 }, say: '{o} кричит, что {o?здоров|здорова}, и засыпает на полуслове. {p} и {hero} дежурят по очереди' },
          { id: 'd', label: 'Посидеть до света', then: 'Помочь нельзя. Но так короче.', do: [['tire', 'hero', 0.04], ['trust', 'p', 'hero', 0.25]], to: 'eve', set: { sat: 1 }, say: '{hero} сидит у {p.gen} до света. Говорят о рыбе. Под утро {p} съедает то, что стояло на столе' },
          { id: 'e', label: 'Предложить брать зерно и делиться', then: 'Очередь всё равно стоит. 5 мер ваши.', do: [['grain', 'p', 'hero', 5], ['trust', 'p', 'hero', -0.1]], to: 'eve', set: { share: 1 }, say: '{p} долго смотрит на {hero.acc}, потом на мешки. «Бери, — говорит. — Мне от них хуже»' },
          { id: 'f', label: 'Уйти, не прощаясь', then: 'Вы ничего не видели. Но видели.', to: 'eve', say: '{hero} уходит огородами' }
        ],
        def: 'd'
      },
      alone: () => ({ to: 'eve' })
    },
    eve: {
      wait: (S, T) => { const d = Math.max(1, T.c.term - S.tick - 1); return [d, d]; }, hot: 1, patience: 8,
      scene: {
        cast: ['o', 'p'], near: ['o'], days: 2,
        title: 'Завтра срок. У {o.gen} полная изба народу',
        why: (S, c) => { const T = taleById(S, c.tale); return ['{o} в чистой рубахе лежит на лавке и сердится, что душно', T.v !== 'sick' ? 'дышит {o} ровно, громко и с удовольствием' : c.cure >= 2 ? 'дышит {o} хрипло, но ровнее, чем месяц назад' : 'дышит {o} с присвистом, и на каждый вдох изба замолкает', c.calm ? 'половина пришла попрощаться, половина — погреться' : 'принесли свечи, пироги и скамью. {p} в избу не заходит']; },
        opts: [
          { id: 'a', label: 'Сесть рядом до света', then: 'Больше ничего не нужно. Меньше — нельзя.', do: [['tire', 'hero', 0.05], ['trust', 'o', 'hero', 0.12]], to: 'dawn', set: { by: 'sit' }, say: '{hero} садится у изголовья. {o} держит {hero?его|её} за рукав и делает вид, что просто так' },
          { id: 'b', label: 'Выгнать всех и налить {o.dat} пива', then: 'Умирать — дело тихое. Не умирать — тоже.', do: [['trust', 'o', 'hero', 0.1], ['trustAll', '=wit', 'hero', -0.02]], to: 'dawn', set: { by: 'beer' }, say: 'Изба пустеет, пироги остаются. {o} пьёт, утирается и говорит, что в прошлом году пиво было лучше' },
          { id: 'c', label: 'Привести {p.acc} и посадить напротив', then: 'Пусть смотрит. {p?Сам сказал|Сама сказала}.', do: [['trust', 'p', 'hero', -0.05]], to: 'dawn', set: { by: 'face' }, say: '{p} садится напротив. {o} и {p} смотрят друг на друга. Свечи уже можно не зажигать' },
          { id: 'd', label: 'Остаться дома', then: 'Утром скажут.', to: 'dawn', say: '{hero} остаётся дома и дважды за ночь выходит посмотреть, горит ли у {o.gen} свет' }
        ],
        def: 'd'
      },
      alone: () => ({ to: 'dawn' })
    },
    dawn: { // the count is made: by the world, and where the illness was real, by how he was looked after
      wait: [1, 1],
      alone: (S, T) => {
        if (dramaRoll(S, `tale:${T.id}:dawn`) < omenDies(T)) return { to: 'came', do: [['die', 'o', T.v === 'sick' ? 'sick' : 'death']] };
        if (T.v === 'sick' && T.c.cure >= 2) return { to: 'cured' };
        return { to: 'goods', set: { alive: 1 }, say: '{=comes}. {o} садится на лавке, оглядывает полную избу и спрашивает, дадут ли поесть' };
      }
    },
    goods: { // he is alive, and he would like his things back
      wait: [2, 6],
      scene: {
        cast: ['o'], near: ['o'], days: 3,
        title: '{o} ходит по дворам и просит своё обратно',
        why: (S, c) => ['«Я же не {o?умер|умерла}», — объясняет {o} на каждом крыльце', 'топор отдали, шапку отдали, гуся — съели', c.took ? 'у вас {o} смотрит на {=gift2} и вздыхает' : 'вас {o} зовёт с собой: вы ничего не брали, вам не стыдно'],
        prep(S, c) { c.gift2 = c.goat ? 'свою козу' : 'своё корыто'; },
        opts: [
          { id: 'a', label: 'Отдать и добавить пирог', then: 'Коза привыкла к вам. К {o.dat} она привыкла раньше.', need: (S, c) => c.took, do: (S, c) => [c.goat ? ['herd', 'hero', 'o', 1] : ['grain', 'hero', 'o', 3], ['trust', 'o', 'hero', 0.15]], to: 'lived', say: '{hero} отдаёт. {o} ест пирог прямо на крыльце и говорит, что на поминках был хуже' },
          { id: 'b', label: '«Подарки назад не берут»', then: 'Закон на вашей стороне. Только закон.', need: (S, c) => c.took, do: [['trust', 'o', 'hero', -0.25], ['trustAll', '=wit', 'hero', -0.03]], to: 'gifted', say: '«Так я же помирал{o?|а}!» — говорит {o}. «А подарил{o?|а} живой», — отвечает {hero}. Возразить нечего' },
          { id: 'c', label: 'Обойти с {o?ним|ней} дворы', then: 'При вас отдадут быстрее. И гуся возместят.', need: (S, c) => !c.took, do: [['tire', 'hero', 0.03], ['trust', 'o', 'hero', 0.15], ['find', 'o', 4]], to: 'lived', say: 'К вечеру {o} и {hero} возвращаются с полной тележкой. Гуся возместили двумя утками' },
          { id: 'd', label: 'Послать {o.acc} к {p.dat}', then: 'Кто сказал, тот пусть и рассчитывается.', do: [['bond', 'o', 'p', 'enemy', '{p?похоронил|похоронила} меня при жизни', 0.6]], to: 'quarrel', say: '{o} идёт к {p.dat}. Слышно их от колодца, а колодец на другом краю' },
          { id: 'e', label: 'Посмеяться и не вмешиваться', then: 'Разберутся. {o?Он теперь никуда не торопится|Она теперь никуда не торопится}.', need: (S, c) => !c.took, to: 'lived', say: '{hero} смотрит из окна, как {o} выходит от соседей с чужим гусем' }
        ],
        def: (S, c) => (c.took ? 'a' : 'e')
      },
      alone: () => ({ to: 'lived', say: '{o} ходит по дворам и забирает обратно то, что {o?раздал|раздала}. Гуся не вернули: съели' })
    }
  },
  ends: {
    came: { word: 'сбылось', heavy: 1, do: (S, T) => [['glory', 'p', 2], ['trustAll', '=wit', 'p', 0.08]].concat(T.c.bet ? [['store', 'hero', 5]] : []),
      say: (S, c) => { const v = taleById(S, c.tale).v; return `${c.early ? '{o} {o?умер|умерла} раньше срока. ' : 'К утру {o} {o?умер|умерла}. '}${v === 'voice' ? 'После похорон {p} перестаёт говорить о будущем. Потом — и о прошлом' : v === 'sick' ? '«Я же {p?просил|просила} лечь», — говорит {p} над могилой. Больше никто не говорит ничего' : 'У могилы {p} стоит дольше всех. Люди думают, что от мудрости'}${c.bet ? '. Пять мер {hero} относит в амбар сам{hero?|а}' : ''}`; },
      mark: (S, T) => ({ k: 'seer', who: T.cast.p, o: T.cast.o, g: T.g, how: 'true', v: T.v }) },
    cured: { word: 'не сбылось, потому что лечили', do: (S, T) => [['bond', 'o', 'hero', 'debt', '{hero?поднял|подняла} меня, когда меня уже отпели', 0.9], ['trust', 'o', 'p', 0.3], ['trustAll', '=wit', 'hero', 0.05]].concat(T.c.bet ? [['find', 'hero', 5]] : []), say: '{=comes}. {o} выходит на крыльцо {o?сам|сама}, худ{o?ой|ая} и {o?злой|злая}. «Ну и где твоё пророчество?» — спрашивает {o} у {p.gen}. {p} плачет и смеётся', mark: (S, T) => ({ k: 'seer', who: T.cast.p, o: T.cast.o, g: T.g, how: 'cured' }) },
    lived: { word: 'не сбылось', do: (S, T) => [['glory', 'p', -1]].concat(T.c.bet ? [['loss', 5], ['find', 'hero', 5]] : []), say: (S, c) => (c.bet ? 'Спор выигран. Платят всей деревней и считают вслух' : 'К {p.dat} больше не ходят. {p}, говорят, стал{p?|а} лучше спать'), mark: (S, T) => ({ k: 'seer', who: T.cast.p, o: T.cast.o, g: T.g, how: 'false' }) },
    gifted: { word: 'не сбылось, а подарки остались', do: (S, T) => (T.c.bet ? [['loss', 5], ['find', 'hero', 5]] : []), mark: (S, T) => ({ k: 'seer', who: T.cast.p, o: T.cast.o, g: T.g, how: 'false' }) },
    quarrel: { word: 'не сбылось, и это не простили', do: (S, T) => (T.c.bet ? [['loss', 5], ['find', 'hero', 5]] : []), mark: (S, T) => ({ k: 'seer', who: T.cast.p, o: T.cast.o, g: T.g, how: 'false' }) },
    confessed: { word: 'пророчество взяли назад', do: [['rep', 'p', -0.12], ['trust', 'o', 'hero', 0.15], ['trust', 'p', 'hero', 0.1]], say: 'Смеются долго. Дольше всех — {o}. Потом {o} садится на край колодца, и видно, что ноги не держат', mark: (S, T) => ({ k: 'seer', who: T.cast.p, o: T.cast.o, g: T.g, how: 'false' }) },
    peace: { word: 'помирились за одним столом', do: [['mend', 'p', 'o', 'выпили и договорились здороваться'], ['trust', 'o', 'hero', 0.15], ['trust', 'p', 'hero', 0.15]], say: 'Утром {o} и {p} здороваются через забор так громко, что просыпаются все остальные' },
    outlived: { word: 'предсказатель не дожил', rare: 1, say: '{p} {p?умер|умерла}. {o} приходит на похороны {o?первым|первой} и уходит {o?последним|последней}. «А про себя-то не {p?увидел|увидела}», — говорит {o}' },
    away: { word: 'разошлись раньше срока', rare: 1 }
  }
});
