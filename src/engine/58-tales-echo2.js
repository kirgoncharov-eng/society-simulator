/* ---------- Ш8, третья партия: the tales come back, the second ten ---------- */
// The same rules as in 58-tales-echo: a mark of a tale, a person who has lived on in the world, one question.
const markYrs = n => `${n} ${pl(n, 'год', 'года', 'лет')}`;
const markFree = (x, y) => grownPair(x, y) && !x.spouse && !y.spouse && !x.vow && !y.vow && x.sex !== y.sex && !kin(x, y);
// the small children of these parents, the eldest first
const markSmall = (S, x, y) => (S.kids || []).filter(k => (k.mo === x.id || k.fa === x.id) && (!y || k.mo === y.id || k.fa === y.id)).sort((p, q) => p.t - q.t);
const markPar = (S, x, a) => [x.father, x.mother].map(id => id && S._a.get(id)).find(p => p && p.id !== a.id) || null;
// who s is to the dead one: a word for the page, or '' if they are no close kin
function markKinWord(s, d) {
  if (s.mother === d.id || s.father === d.id) return fem(s, 'сын', 'дочь');
  if (d.mother === s.id || d.father === s.id) return fem(s, 'отец', 'мать');
  return (s.mother && s.mother === d.mother) || (s.father && s.father === d.father) ? fem(s, 'брат', 'сестра') : '';
}

/* 12. The two who ran away stand at the fence of the village */
markAdd({
  key: 'fled', k: 'fled', from: 2, cast: ['x', 'y'], near: [],
  fit(S, M, a) {
    const x = S._a.get(M.who), y = S._a.get(M.b), g = x && x.group && S._g.get(x.group), g0 = S._g.get(a.group);
    if (!x || !y || x.spouse !== y.id || y.group !== x.group || !g || !g.home || g.id === g0.id || g.leader === x.id || g.leader === y.id) return null;
    const k = markSmall(S, x, y)[0], old = k ? Math.floor((S.tick - k.t) / 360) : 0, F = g0.members.map(id => S._a.get(id)).filter(m => m && m.id !== a.id && [x.father, x.mother, y.father, y.mother].includes(m.id)).sort((p, q) => p.id - q.id)[0];
    return { x: x.id, y: y.id, where: g.name, g0: g0.id, help: M.help ? 1 : 0, kid: k ? 1 : 0, kf: k && k.sex === 'f' ? 1 : 0, old, pp: F ? F.id : 0,
      rel: x.mother === a.id || x.father === a.id ? fem(x, 'ваш сын', 'ваша дочь') : (x.mother && x.mother === a.mother) || (x.father && x.father === a.father) ? fem(x, 'ваш брат', 'ваша сестра') : '' };
  },
  prep(S, c) { const p = c.pp && S._a.get(c.pp); if (p) { c.ppN = p.name; c.ppA = nameCase(p, 'accusative'); c.ppG = nameCase(p, 'genitive'); } c.oldT = markYrs(c.old); },
  title: (S, c) => (c.kid ? 'У околицы стоят {x} и {y}. Между ними — третий' : 'У околицы стоят {x} и {y} с тем же узлом'),
  why: (S, c) => ['{=ago} они ушли отсюда ночью, вдвоём' + (c.help ? (c.H0 ? '. Не без помощи: помогали в вашем доме' : ', и вы им помогли') : ''),
    c.kid ? (c.old < 1 ? 'третьему ещё нет года, и он спит' : c.old < 4 ? `третьему {=oldT}. ${c.kf ? 'Она' : 'Он'} уже говорит «здравствуйте» и говорит его всем подряд` : `третьему {=oldT}. ${c.kf ? 'Она разглядывает' : 'Он разглядывает'} плетень и прикидывает, где через него лазили`) : 'живут в «{=where}», а сюда дошли пешком и без повода',
    c.rel ? '{x} — {=rel}. Дальше околицы они не идут: ждут, кто подойдёт первым' : 'дальше околицы они не идут: ждут, кто подойдёт первым'],
  opts: [
    { id: 'a', label: 'Взять у них узел и позвать домой', then: 'Через всю деревню. Для того околицы и ставят.', roll: { p: (S, c, sc, a) => clamp(0.55 + (a.rep || 0) * 0.5 + (c.pp ? 0.1 : 0), 0.25, 0.9), win: [['spend', 'hero', 1], ['movein', 'x', '=g0'], ['movein', 'y', '=g0'], ['bond', 'x', 'hero', 'debt', '{hero?взял|взяла} мой узел и {hero?повёл|повела} нас домой', 0.8], ['trust', 'y', 'hero', 0.25]], lose: [['spend', 'hero', 1], ['trust', 'x', 'hero', 0.2], ['trust', 'y', 'hero', 0.1], ['trustAll', '=wit', 'hero', -0.03]],
      winSay: '{hero} {you?несёт|несёте} узел через всю деревню, не торопясь. К вечеру у ворот стоят три горшка каши. Чьи — никто не признаётся', loseSay: '{hero} {you?несёт|несёте} узел через всю деревню. Калитки закрываются одна за другой, негромко. Ночуют у вас, а утром уходят. Узел несут по очереди' } },
    { id: 'b', label: 'Вынести хлеба и расспросить', then: '2 меры. Без приглашения. Но и без упрёка.', need: (S, c, sc, a) => a.wealth >= 3, do: [['grain', 'hero', 'x', 2], ['trust', 'x', 'hero', 0.15], ['trust', 'y', 'hero', 0.12]], say: (S, c) => 'Живут в «{=where}», крыша своя, течёт в одном месте. {y} хвалит хлеб и режет его ' + (c.kid ? 'на троих. Третьему — горбушку' : 'на две части. Одну заворачивает обратно') },
    { id: 'c', label: (S, c) => 'Позвать {=ppA}', then: 'Кто-то заплачет. Кто-то возьмётся за палку. Может быть, один и тот же человек.', need: (S, c) => !!c.pp, roll: { p: 0.6, win: [['trust', '=pp', 'x', 0.35], ['trust', '=pp', 'y', 0.3], ['trust', 'x', '=pp', 0.3], ['trust', '=pp', 'hero', 0.15]], lose: [['trust', '=pp', 'hero', -0.15], ['trust', 'x', 'hero', -0.08]],
      winSay: (S, c) => `{=ppN} идёт к околице быстро, а последние десять шагов — очень медленно. ${c.kid ? 'Первым здоровается с третьим' : 'Берёт узел и ругает их за то, как он завязан'}`, loseSay: (S, c) => `{=ppN} доходит до середины улицы, смотрит из-под руки и поворачивает обратно. «Никого не вижу», — говорит. Глаза у {=ppG} хорошие` } },
    { id: 'd', label: 'Помахать издали', then: 'Они пришли посмотреть. Вы тоже посмотрели.', do: [['trust', 'x', 'hero', -0.08]], say: (S, c) => '{x} машет в ответ. Утром у околицы никого. На плетне ' + (c.kid ? 'висит детская варежка, одна' : 'висит связка сушёной рыбы. Записки нет: писать тут никто не умеет') }
  ],
  def: 'd', days: 4
});

/* 13. The one who made a joke of another's heart has a word to send */
markAdd({
  key: 'jilted', k: 'jilted', from: 2, cast: ['b', 'x'], near: ['x'],
  fit(S, M, a) {
    const x = markHere(S, M.who, a), b = S._a.get(M.b), g = b && b.group && S._g.get(b.group); if (!x || !g || !g.home || x.spouse === b.id) return null;
    return { b: b.id, x: x.id, away: g.id !== a.group ? 1 : 0, where: g.name, free: markFree(x, b) && g.leader !== b.id ? 1 : 0, wed: b.spouse ? 1 : 0 };
  },
  title: '{b} просит вас извиниться. За {b?него|неё}',
  why: (S, c) => ['{=ago} {b} при всех {b?посмеялся|посмеялась} над {x.ins}', c.away ? '{b} {b?пришёл|пришла} из «{=where}» пешком и уже дважды {b?прошёл|прошла} мимо ворот {x.gen}' : '{b} уже дважды {b?прошёл|прошла} мимо ворот {x.gen}. Живёт {b?он|она} в другой стороне',
    c.free ? 'с собой у {b.gen} дорожный узел. «Теперь моя очередь ждать», — говорит {b?он|она}' : c.wed ? '«У меня дом и семья, я не за тем, — говорит {b}. — Просто оно не проходит»' : '«Я не за тем, — говорит {b}. — Просто оно не проходит»'],
  opts: [
    { id: 'a', label: 'Передать слово в слово', then: 'Слов там три. Одно из них — {b?«дурак»|«дура»}.', roll: { p: (S, c, sc, a) => clamp(0.5 + trustOf(S, S._a.get(sc.cast.x), a) * 0.3, 0.25, 0.8), win: [['mend', 'x', 'b', 'извинение, переданное через третьих'], ['trust', 'x', 'hero', 0.05], ['trust', 'b', 'hero', 0.12]], lose: [['trust', 'x', 'hero', -0.06], ['trust', 'b', 'hero', 0.05]],
      winSay: '{x} слушает, кивает и просит повторить третье слово. Потом ещё раз', loseSay: '«Передай, что меня нет дома», — говорит {x}. Говорит громко и в открытое окно' } },
    { id: 'b', label: '«Встань у брода и жди до утра»', then: 'Справедливо. И холодно.', roll: { p: 0.5, win: [['tire', 'b', 0.08], ['mend', 'x', 'b', 'ночь у брода'], ['wed', 'x', 'b']], lose: [['tire', 'b', 0.18], ['rep', 'b', 0.03]],
      winSay: (S, c) => (c.free ? 'К полуночи {x} приносит к броду одеяло. Одно. Узел обратно несут вдвоём' : 'К полуночи {x} приносит к броду одеяло. «Иди домой, — говорит. — Простынешь». И {b} идёт'), loseSay: '{b} {b?простоял|простояла} до света. {x} узнаёт об этом от троих и всем троим говорит, что не спрашивает' } },
    { id: 'c', label: 'Позвать обоих на кашу и выйти за дровами', then: '2 меры. Дров у вас много. Ходить будете долго.', need: (S, c, sc, a) => a.wealth >= 3, do: [['spend', 'hero', 2]], roll: { p: 0.55, win: [['mend', 'x', 'b', 'каша на двоих'], ['trust', 'x', 'hero', 0.1], ['trust', 'b', 'hero', 0.12]], lose: [['trust', 'x', 'hero', -0.05], ['spend', 'hero', 1]],
      winSay: 'Когда {hero} {you?возвращается|возвращаетесь}, каша съедена и миски вымыты. Оба молчат, но на одной лавке', loseSay: 'Каша цела, горшок разбит. {x} платит за горшок. {b} — за всё остальное' } },
    { id: 'd', label: '«Поздно»', then: 'Это тоже ответ. {x} его, может быть, и ждёт.', do: [['trust', 'b', 'hero', -0.12], ['trust', 'x', 'hero', 0.06]], say: '{b} кивает и уходит. Вечером {x} спрашивает, кто это был. Спрашивает так, будто не {x?видел|видела}' }
  ],
  def: 'd', days: 4
});

/* 14. They were held back by force once. Now one of them goes out by day */
markAdd({
  key: 'locked', k: 'locked', from: 1, cast: ['x', 'y'], near: ['x'],
  fit(S, M, a) {
    const x = markHere(S, M.who, a), y = S._a.get(M.b), g = y && y.group && S._g.get(y.group), G = S._g.get(a.group);
    return x && y && g && g.home && g.id !== a.group && markFree(x, y) && g.leader !== y.id && G.leader !== x.id ? { x: x.id, y: y.id, where: g.name, g0: a.group } : null;
  },
  title: '{x} идёт к воротам с узлом. Среди бела дня',
  why: ['{=ago} {x.acc} не выпустили ночью к {y.dat} и заперли', 'узел тот же, только собран аккуратнее', 'на улице полдеревни, и все вдруг чем-то очень заняты'],
  opts: [
    { id: 'a', label: 'Пойти рядом до «{=where}»', then: 'Полдня пути. Говорить будете о погоде.', do: [['tire', 'hero', 0.05], ['wed', 'x', 'y'], ['bond', 'x', 'hero', 'debt', '{hero?шёл|шла} со мной через всю деревню', 0.8], ['trust', 'y', 'hero', 0.2]], say: 'Никто не выходит навстречу. У плетня «{=where}» {y} держит калитку открытой и говорит: «А я думаю — ты или ветер»' },
    { id: 'b', label: 'Открыть ворота и отойти', then: 'Они и так открыты. Дело не в воротах.', do: [['wed', 'x', 'y'], ['trust', 'x', 'hero', 0.2]], say: '{x} идёт, не оглядываясь. У поворота всё-таки оглядывается. Полдеревни разом находит себе дела' },
    { id: 'c', label: '«Подожди до осени»', then: 'Осенью найдётся другая причина. {x} это знает.', do: [['trust', 'x', 'hero', -0.25]], say: 'Узел возвращается в дом. Развязывать его {x} не {x?стал|стала}. Узел стоит у двери, все об него спотыкаются' },
    { id: 'd', label: 'Послать за {y.ins}: пусть приходит сюда', then: 'Если {y} придёт, запирать придётся всю деревню.', roll: { p: 0.55, win: [['movein', 'y', '=g0'], ['wed', 'x', 'y'], ['trust', 'x', 'hero', 0.2], ['trust', 'y', 'hero', 0.2]], lose: [['trust', 'x', 'hero', -0.05]],
      winSay: '{y} приходит к вечеру, тоже с узлом. Два узла ставят рядом. Кто кого не пускал, уже никто не помнит', loseSay: 'Посланный возвращается один: «{y?Сказал|Сказала}, пусть {x} {x?сам|сама} выберет, с какой стороны запирать». {x} сидит на узле и смеётся' } }
  ],
  def: 'b', days: 3
});

/* 15. One grandchild for two houses that made peace over it */
markAdd({
  key: 'grandkid', k: 'feudwed', from: 2.5, cast: ['x', 'y', 'q'], near: [],
  fit(S, M, a) {
    const x = S._a.get(M.who), y = S._a.get(M.b); if (!x || !y || x.spouse !== y.id || x.group !== a.group && y.group !== a.group) return null;
    const k = markSmall(S, x, y)[0], old = k ? Math.floor((S.tick - k.t) / 360) : 0; if (!k || old < 2) return null;
    const own = x.mother === a.id || x.father === a.id ? 1 : 0, q = markPar(S, y, a), p = own ? null : markPar(S, x, a); if (!q || !own && (!p || p === q)) return null;
    return { x: x.id, y: y.id, q: q.id, p: p ? p.id : 0, own, kf: k.sex === 'f' ? 1 : 0, old };
  },
  prep(S, c) { const f = c.kf, p = c.p && S._a.get(c.p); Object.assign(c, { kw: f ? 'внучка' : 'внук', Kw: f ? 'Внучка' : 'Внук', kwA: f ? 'внучку' : 'внука', one: f ? 'одну' : 'одного', him: f ? 'её' : 'его', oldT: markYrs(c.old) }); if (p) c.pN = p.name; },
  title: (S, c) => (c.own ? '{q} говорит, что {=kw} — {q?его|её} порода' : 'Два двора не могут поделить {=one} {=kwA}'),
  why: (S, c) => ['{=ago} поженились {x} и {y}. Дворы тогда мирились сквозь зубы', `${c.kf ? 'внучке' : 'внуку'} {=oldT}. Слушается только козу`, c.own ? '{q} хочет забрать {=him} к себе на всю зиму: «Вы и так каждый день видите»' : '{=pN} и {q} зовут {=him} к себе на зиму. Оба на всю'],
  opts: [
    { id: 'a', label: 'Поделить зиму пополам', then: 'Честно. Спорить будут о том, где у зимы середина.', do: [['trust', 'q', 'hero', 0.08], ['trust', 'x', 'hero', 0.06], ['trust', 'y', 'hero', 0.06]], say: 'Договариваются. Середину зимы в этом году празднуют дважды' },
    { id: 'b', label: 'Позвать {q.acc} пожить к вам', then: '2 меры. На лавке места хватит. Терпения — посмотрим.', need: (S, c, sc, a) => a.wealth >= 3, do: [['spend', 'hero', 2], ['trust', 'q', 'hero', 0.25], ['trust', 'y', 'hero', 0.1], ['tire', 'hero', 0.03]], say: '{q} приходит на неделю и остаётся до посева. К весне вы спорите уже о своём, и {=kw} вас мирит' },
    { id: 'c', label: (S, c) => 'Спросить {=kwA}', then: 'Единственный человек, которого пока не спросили.', roll: { p: 0.5, win: [['trust', 'q', 'hero', 0.12], ['trust', 'x', 'hero', 0.12], ['trust', 'y', 'hero', 0.12]], lose: [['trust', 'q', 'hero', 0.2], ['trust', 'x', 'hero', -0.1]],
      winSay: '«К козе», — говорит {=kw}. С этого дня козу водят на оба двора', loseSay: '{=Kw} показывает на {q.acc}. {q} выходит во двор и там долго сморкается. Второй двор вас неделю не замечает' } },
    { id: 'd', label: '«Разбирайтесь без меня»', then: 'Разберутся. Лет через десять.', do: [['trust', 'q', 'hero', -0.06], ['rest', 'hero', 0.04]], say: 'Разбираются без вас. {=Kw} в тот же вечер приходит к вам: у вас тихо' }
  ],
  def: 'a', days: 5
});

/* 16. The creditor of the dead man stands at the same gate, on the other side */
markAdd({
  key: 'widow', k: 'widow', from: 1.5, cast: ['c', 'w'],
  fit(S, M, a) { const w = markHere(S, M.who, a), c = markHere(S, M.cred, a); return w && c && w.spouse !== c.id && w.wealth >= 7 && c.wealth < w.wealth ? { c: c.id, w: w.id, how: M.how, v: clamp(Math.round(w.wealth * 0.35), 3, 8) } : null; },
  prep(S, c) { c.vT = fmtM(c.v); c.vN = fmtN(c.v); c.hf = c.v / 2; },
  title: '{c} {c?пришёл|пришла} к {w.dat} просить в долг',
  why: (S, c) => ['{=ago} {c?он стоял|она стояла} у этих же ворот и {c?требовал|требовала} долг покойного', c.how === 'bad' ? 'тогда {c?он|она} {c?забрал|забрала} своё, и никто {c?его|её} не остановил' : c.H0 ? 'тогда за {w.acc} {=H0stood} {=H0n}' : 'тогда за {w.acc} вступились вы', 'просит {=vN} до урожая. {w} молчит и смотрит на вас'],
  opts: [
    { id: 'a', label: '«Дай. И не считай»', then: '{w} считать умеет. {w?Его|Её} научили.', do: [['grain', 'w', 'c', '=v'], ['trust', 'c', 'w', 0.3], ['rep', 'w', 0.1], ['trust', 'w', 'hero', 0.05]], say: '{w} отсыпает {=vN} и не завязывает мешок: пусть {c} видит, что полный' },
    { id: 'b', label: '«Дай. При трёх свидетелях»', then: 'Как тогда. Только наоборот.', do: [['grain', 'w', 'c', '=v'], ['oathGrain', 'c', 'w', '=v', 150, '=wit'], ['trust', 'w', 'hero', 0.1], ['trust', 'c', 'hero', -0.05]], say: 'Свидетели смотрят в разные стороны. {c} повторяет слова, которые когда-то {c?диктовал|диктовала}' },
    { id: 'c', label: '«Не давай»', then: 'Вы скажете это вслух. При {c.pre}.', do: [['trust', 'c', 'hero', -0.2], ['grain', 'w', 'c', '=hf'], ['trust', 'c', 'w', 0.2]], say: '{w} закрывает ворота. Потом открывает и выносит полмешка. Вас об этом не спрашивает' },
    { id: 'd', label: 'Дать {c.dat} {hero?самому|самой}', then: '{=vT}. Чтобы {w.dat} не пришлось решать.', need: (S, c, sc, a) => a.wealth >= c.v + 2, do: [['grain', 'hero', 'c', '=v'], ['bond', 'c', 'hero', 'debt', '{hero?накормил|накормила} меня, когда я {c?стоял|стояла} у чужих ворот', 0.6]], say: '{c} благодарит вас и старается не смотреть на {w.acc}. {w} на {c.acc} — смотрит' }
  ],
  def: 'a', days: 4
});

/* 17. The Old Ones are fed by turns */
markAdd({
  key: 'bowl', k: 'lamp', from: 1, cast: ['e'],
  fit(S, M, a) { const e = markHere(S, M.who, a); return e && M.how !== 'true' && a.wealth >= 2 ? { e: e.id, how: M.how } : null; },
  title: 'Сегодня ваша очередь кормить Прежних',
  why: ['{=ago} решили, что Прежним надо носить кашу. С тех пор ни один не пожаловался', 'миску передают от двора к двору. Возвращается она всегда пустая', '{e} {e?принёс|принесла} её {e?сам|сама} и ждёт, пока вы нальёте'],
  opts: [
    { id: 'a', label: 'Отнести, как положено', then: 'Мера каши. Дорога недлинная. Ночью — длиннее.', do: [['spend', 'hero', 1], ['trust', 'e', 'hero', 0.1], ['trustAll', '=wit', 'hero', 0.03]], say: 'Утром миска пустая. {hero} внимательно {you?смотрит|смотрите} на ворон. Вороны — на {hero.acc}' },
    { id: 'b', label: 'Съесть по дороге', then: 'Каша хорошая. Свидетелей нет. Почти.', roll: { p: 0.6, win: [['rest', 'hero', 0.06]], lose: [['rest', 'hero', 0.06], ['trust', 'e', 'hero', -0.25], ['trustAll', '=wit', 'hero', -0.04]],
      winSay: 'Миска возвращается пустой, как у всех. {hero} впервые {you?думает|думаете} обо всех', loseSay: 'За кустом стоит {e}. Оказывается, {e?он|она} стоит там каждую ночь и про каждого знает' } },
    { id: 'c', label: '«Хватит кормить пустое место»', then: 'Вы, скорее всего, правы. Это вас не спасёт.', roll: { p: (S, c, sc, a) => clamp(0.4 + (a.rep || 0) * 0.6, 0.15, 0.8), win: [['trustAll', '=wit', 'hero', 0.04], ['trust', 'e', 'hero', -0.12]], lose: [['trustAll', '=wit', 'hero', -0.06], ['trust', 'e', 'hero', -0.15]],
      winSay: 'Ещё двое говорят то же самое. К зиме миску ставят на полку. На всякий случай — чистую', loseSay: 'Через неделю у {hero.gen} прокисают щи. Вся деревня знает почему' } },
    { id: 'd', label: 'Пойти с {e.ins} и просидеть там до утра', then: '{e} всё равно не спит. {e?Ему|Ей} будет с кем не спать.', do: [['spend', 'hero', 1], ['tire', 'hero', 0.06], ['trust', 'e', 'hero', 0.25]], say: 'Никто не приходит. {e} рассказывает, кто из них кто, по именам. К утру {hero} {you?знает|знаете} всех' }
  ],
  def: 'a', days: 3
});

/* 18. The place where nobody is */
markAdd({
  key: 'nobody', k: 'lamp', from: 1, cast: ['e'],
  fit(S, M, a) { const e = markHere(S, M.who, a), n = (S.kids || []).filter(k => k.g === a.group && S.tick - k.t > 360 * 5).length; return e && M.how === 'true' && n >= 3 ? { e: e.id, n } : null; },
  title: 'Дети просят сводить их туда, где никого нет',
  why: ['{=ago} деревня сходила и посмотрела: никого', '«А если он тогда отошёл?» — спрашивает самый маленький', '{e} больше не водит: {e?он|она} уже {e?водил|водила} всех, кто теперь вырос'],
  opts: [
    { id: 'a', label: 'Сводить днём', then: 'Днём там ещё больше никого.', do: [['tire', 'hero', 0.03], ['trustAll', '=wit', 'hero', 0.03], ['trust', 'e', 'hero', 0.06]], say: 'Дети считают вслух, кого там нет. Насчитывают одиннадцать' },
    { id: 'b', label: 'Сводить ночью', then: 'Об этом они и просят.', roll: { p: 0.65, win: [['tire', 'hero', 0.05], ['trustAll', '=wit', 'hero', 0.06], ['rep', 'hero', 0.02]], lose: [['tire', 'hero', 0.14], ['trustAll', '=wit', 'hero', -0.04]],
      winSay: 'Сидят тихо до самой луны. Уходя, самый маленький говорит: «До свидания». Никто не смеётся', loseSay: 'Ухает сова. Домой все прибегают раньше {hero.gen}: {hero} {you?несёт|несёте} троих' } },
    { id: 'c', label: 'Рассказать, как всё было', then: (S, c) => (c.H0 ? 'Вы знаете это с чужих слов. Дети попросят ещё.' : 'Правда короткая. Дети попросят ещё.'), do: [['rest', 'hero', 0.05], ['trust', 'e', 'hero', 0.03]], say: '«И всё?» — спрашивают дети. На следующий вечер они рассказывают это друг другу уже с огнями' },
    { id: 'd', label: 'Отправить к {e.dat}', then: '{e} скажет «нет». Потом возьмёт палку и поведёт.', do: [['tire', 'e', 0.05], ['trust', 'e', 'hero', -0.06]], say: '{e} ведёт. На обратном пути детей на одного больше. Потом пересчитывают: нет, показалось' }
  ],
  def: 'c', days: 4
});

/* 19. The small one from across the river has grown */
markAdd({
  key: 'bear', k: 'spared-bear', from: 2, cast: ['h'],
  fit(S, M, a) { const h = markHere(S, M.who, a); return h ? { h: h.id } : null; },
  title: '«Это тот, маленький», — говорит {h} и показывает за реку',
  why: ['{=ago} медведицу с медвежонком отпустили. Потом следы остались только маленькие', 'теперь он встаёт, и видно, что вырос. Встаёт он часто', 'сидит на том берегу и смотрит, как {h} чинит плетень'],
  opts: [
    { id: 'a', label: 'Оставить ему рыбы на камне', then: 'Одна мера. С этого начинается всё хорошее и всё плохое.', need: (S, c, sc, a) => a.wealth >= 3, do: [['spend', 'hero', 1]], roll: { p: 0.7, win: [['trust', 'h', 'hero', 0.12], ['trustAll', '=wit', 'hero', 0.03]], lose: [['spend', 'hero', 2], ['trustAll', '=wit', 'hero', -0.03]],
      winSay: 'Рыбу он берёт. Назавтра на камне лежит заяц. {h} говорит, что это сдача', loseSay: 'Рыбу он берёт. Назавтра приходит туда, где её держат, и берёт ещё' } },
    { id: 'b', label: 'Собрать людей с рогатинами', then: 'Он один, вас много. В прошлый раз было так же.', roll: { p: 0.6, win: [['refund', 6], ['rep', 'hero', 0.03], ['trust', 'h', 'hero', -0.3]], lose: [['tire', 'hero', 0.12], ['trust', 'h', 'hero', -0.1]],
      winSay: 'Берут его у брода. {h} несёт рогатину {h?последним|последней} и ни разу не поднимает её', loseSay: 'Он уходит раньше, чем вы пришли. Все стоят на берегу и ждут, кто первый скажет «показалось»' } },
    { id: 'c', label: 'Кричать и бить в горшки', then: 'Звери этого не любят. Соседи тоже.', do: [['trust', 'h', 'hero', 0.05], ['trustAll', '=wit', 'hero', -0.02], ['tire', 'hero', 0.03]], say: 'Он слушает до конца, встаёт и уходит. {h} уверяет, что {h?видел|видела} поклон' },
    { id: 'd', label: 'Ничего не делать: он на своём берегу', then: 'Река мелкая. Но это всё-таки граница.', do: [['trust', 'h', 'hero', 0.14]], say: 'Он сидит до первого снега. {h} ещё долго, проходя мимо, кивает на тот берег' }
  ],
  def: 'd', days: 4
});

/* 20. The foundling is still small, and somebody has said a word */
markAdd({
  key: 'basket', k: 'cradle', each: 1, from: 5, flag: 'y5', cast: ['n'],
  fit(S, M, a) {
    const k = M.home === 'hero' && !M.kid && (S.kids || []).find(x => x.tale === M.tid), yr = k ? Math.floor((S.tick - k.t) / 360) : 0; if (!k || !k.name || yr < 5 || yr > 11 || k.g !== a.group) return null;
    const L = S._g.get(a.group).members.map(id => S._a.get(id)).filter(m => m && m.id !== a.id && m.id !== a.spouse && m.id !== M.who && m.id !== M.dad).map(m => [m, (S.kids || []).find(x => !x.tale && (x.mo === m.id || x.fa === m.id) && Math.abs(x.t - k.t) < 360 * 3)]).filter(x => x[1]).sort((p, q) => p[0].id - q[0].id)[0];
    return L ? { n: L[0].id, nf: L[1].sex === 'f' ? 1 : 0, f: k.sex === 'f' ? 1 : 0, nm: k.name, yr, up: M.basket ? 1 : 0 } : null;
  },
  prep(S, c) { cradleWords(c, c.f); cradleName(S, c, c.nm); c.yrT = markYrs(c.yr); },
  title: '{n} приводит {=nmA} за ухо',
  why: (S, c) => [`{=nmD} {=yrT}. ${c.f ? 'Она побила' : 'Он побил'} ${c.nf ? 'дочь' : 'сына'} {n.gen}`, `«${c.nf ? 'Она первая сказала' : 'Он первый сказал'}, что я из корзины», — говорит {=nm}`, '{n} краснеет: такое дети слышат дома, за столом'],
  opts: [
    { id: 'a', label: '«Драться нельзя»', then: 'Правильно. И совсем не про то.', do: [['trust', 'n', 'hero', 0.08]], say: '{=nm} кивает. Вечером спрашивает, из чего плетут корзины' },
    { id: 'b', label: (S, c) => `«В следующий раз бей ${c.f ? 'первой' : 'первым'}»`, then: '{n} это услышит. {=nm} — тоже.', do: [['trust', 'n', 'hero', -0.2], ['rest', 'hero', 0.05]], say: (S, c) => `{=nm} улыбается. {n} — нет. При ${c.f ? 'ней' : 'нём'} про корзины больше не говорят` },
    { id: 'c', label: (S, c) => (c.up ? 'Показать {=nmD} корзину' : 'Рассказать {=nmD} сказку про корзину'), then: (S, c) => (c.up ? 'Она на чердаке. Пылится лицом вниз.' : 'В ней всё правда, кроме конца. Конца вы сами не знаете.'), do: (S, c) => [['tire', 'hero', 0.02], ['trust', 'n', 'hero', 0.03], ...(c.up ? [['markset', 'basket', 0]] : [])],
      say: (S, c) => (c.up ? '{=nm} залезает в неё целиком, торчат только ноги. «Маленькая», — говорит {=he}. С тех пор в ней спит кот' : '«А дальше?» — спрашивает {=nm}. «А дальше ты ' + (c.f ? 'подралась' : 'подрался') + '», — {you?говорит|говорите} {hero}. Конец {=nmD} нравится') },
    { id: 'd', label: 'Спросить {n.acc}, кто это сказал первым', then: 'Не из детей. Из взрослых.', roll: { p: (S, c, sc, a) => clamp(0.5 + trustOf(S, S._a.get(sc.cast.n), a) * 0.4, 0.2, 0.85), win: [['trust', 'n', 'hero', 0.12], ['rep', 'hero', 0.02]], lose: [['trust', 'n', 'hero', -0.12]],
      winSay: (S, c) => `«Я, — говорит {n}. — Не {n?подумал|подумала}». Назавтра ${c.nf ? '{n?его|её} дочь приносит' : '{n?его|её} сын приносит'} {=nmD} яблоко. Надкушенное`, loseSay: '«У нас за столом едят», — говорит {n} и уходит. Ухо у {=nmG} красное до вечера' } }
  ],
  def: 'a', days: 3
});

/* 21. The one whose shed was opened before the whole village asks for the key */
markAdd({
  key: 'shamed', k: 'shamed', from: 2, cast: ['k'],
  fit(S, M, a) { const k = markHere(S, M.who, a), g = S._g.get(a.group); return k && g.leader !== k.id && g.treasury > 15 ? { k: k.id } : null; },
  prep(S, c, sc, a) { c.g0 = a.group; },
  title: '{k} просит ключ от амбара',
  why: ['{=ago} сарай {k.gen} открыли при всей деревне и нашли там общее зерно', 'ключ с тех пор висит на гвозде у колодца. Считают все, и у всех выходит разное', '«Я хотя бы умею», — говорит {k}. Это правда'],
  opts: [
    { id: 'a', label: 'Отдать ключ', then: 'Считает {k?он|она} лучше всех. В этом тогда и была беда.', roll: { p: (S, c, sc) => clamp(0.4 + S._a.get(sc.cast.k).coop * 0.4, 0.3, 0.85), win: [['refund', 4], ['rep', 'k', 0.15], ['bond', 'k', 'hero', 'debt', '{hero?поверил|поверила} мне второй раз', 0.8], ['rep', 'hero', 0.03]], lose: [['loss', 5], ['rep', 'k', -0.1], ['trustAll', '=wit', 'hero', -0.06]],
      winSay: 'К весне всё сходится, и находятся ещё 4 меры, которых никто не терял. {k} каждый вечер приносит ключ вам и просит пересчитать', loseSay: 'К весне не хватает 5 мер. {k} говорит: усохло. Говорит, глядя прямо в глаза, и это хуже всего' } },
    { id: 'b', label: 'Повесить два замка', then: 'Один ключ — {k.dat}, второй — вам. Вставать придётся рано.', do: [['tire', 'hero', 0.05], ['rep', 'k', 0.08], ['trust', 'k', 'hero', 0.12], ['refund', 2]], say: 'Амбар открывают вдвоём. Через месяц {hero} {you?знает|знаете} о {k.pre} всё, кроме того, зачем {k?он|она} это тогда {k?делал|делала}' },
    { id: 'c', label: 'Отказать', then: 'Деревня вздохнёт с облегчением. {k} — просто вздохнёт.', do: [['trustAll', '=wit', 'hero', 0.03], ['trust', 'k', 'hero', -0.15]], say: 'Ключ остаётся на гвозде. Вечером {k} стоит у колодца и считает вёдра. Сходится' },
    { id: 'd', label: '«Проси не у меня. У всех»', then: '{k?Он|Она} этого и боится.', roll: { p: (S, c, sc) => clamp(0.5 + (S._a.get(sc.cast.k).rep || 0) * 0.5, 0.2, 0.8), win: [['rep', 'k', 0.18], ['trustAll', '=wit', 'k', 0.12], ['trust', 'k', 'hero', 0.08]], lose: [['rep', 'k', -0.04], ['trust', 'k', 'hero', -0.08]],
      winSay: '{k} говорит недолго. Ключа не дают, но руку подают. Человек пять', loseSay: '{k} выходит, стоит и уходит. Потом решают, что это и была речь' } }
  ],
  def: 'c', days: 4
});

/* 22. The spear of the one the forest did not give back */
markAdd({
  key: 'spear', k: 'beastdead', from: 1, cast: ['s'],
  fit(S, M, a) {
    const d = personOf(S, M.who); if (!d || S._a.has(M.who)) return null;
    const s = S._g.get(a.group).members.map(id => S._a.get(id)).filter(m => m && m.id !== a.id && m.age >= 14 && m.age < 60 && markKinWord(m, d)).sort((p, q) => Math.abs(p.age - 17) - Math.abs(q.age - 17) || p.id - q.id)[0];
    return s && d.name !== s.name ? { s: s.id, rel: markKinWord(s, d), old: s.age > 34 ? 1 : 0, dN: d.name, dG: nameCase(d, 'genitive'), dA: nameCase(d, 'accusative'), df: d.sex === 'f' ? 1 : 0 } : null;
  },
  title: '{s} просит рогатину {=dG}',
  why: (S, c) => [`{=ago} {=dN} не ${c.df ? 'вернулась' : 'вернулся'} с медведя`, 'рогатина с тех пор стоит у вас в сенях. Её обходят', '{s} — {=rel} {=dG}. За полем опять видели следы'],
  opts: [
    { id: 'a', label: 'Отдать и пойти вместе', then: 'Вдвоём. В этот раз — вдвоём.', roll: { p: 0.75, win: [['trust', 's', 'hero', 0.25], ['bio', 's', 'hunt', 'Находит в лесу место, где не стало {=dG}'], ['tire', 'hero', 0.05]], lose: [['tire', 'hero', 0.28], ['tire', 's', 0.2], ['trust', 's', 'hero', 0.15], ['refund', 5]],
      winSay: 'Медведя не находят. Находят то место. {s} втыкает рогатину в землю, и домой идут налегке', loseSay: 'Медведя находят сразу. Назад идут медленно, вдвоём, с мясом, и рогатину несёт тот, кто целее' } },
    { id: 'b', label: 'Отдать', then: (S, c) => (c.old ? 'Не вам решать, кому она нужнее. И всё-таки.' : '{s?Взрослый|Взрослая}. И всё-таки.'), do: [['trust', 's', 'hero', 0.1], ['glory', 's', 0.5]], say: 'Рогатина теперь стоит за другой дверью. Спать от этого лучше никто не стал' },
    { id: 'c', label: 'Не давать', then: 'Следы за полем {s} тоже {s?видел|видела}.', do: [['trust', 's', 'hero', -0.12], ['tire', 'hero', 0.02]], say: 'Через неделю {s} строгает свою. Выходит криво. {hero} молча {you?показывает|показываете}, как надо' },
    { id: 'd', label: (S, c) => `Рассказать, как это было${c.H0 ? ', со слов ' + c.H0G : ''}`, then: 'До этого дня {s} не {s?спрашивал|спрашивала}.', do: [['trust', 's', 'hero', 0.2], ['rest', 's', 0.05]], say: '{hero} {you?рассказывает|рассказываете} до конца. {s} слушает стоя. Рогатину {s?он|она} в тот вечер не берёт' }
  ],
  def: 'd', days: 4
});
