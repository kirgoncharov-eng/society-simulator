/* ---------- Ш8, третья партия: the tales come back ---------- */
// An end of a tale leaves a mark (S.tales.marks, 58-tale taleEnd). A year or fifteen later the one who bears it comes to
// the hero, or to his heir: he has lived on in the world all this time, so what he is now is what the world made of him.
// One question for one mark, and then it is spent (the foundling has two: at five and at fifteen, def.flag). The marks are old accounts, so they are asked before new requests,
// but never in a full year, in a quiet after a grave turn or across another tale.
const MARK_GAP = 270;                // days between two of them
const MARK_YEAR = CHRON_TOP - 1;     // his own past may come in a full year too, but not as its last question
const MARK_TERM = 360 * 16;          // an older one is forgotten
const MARK_SAME = 360 * 12;          // the same echo does not come again in the same words (but every foundling asks: def.each)
// def: { key, k: the kind of mark, from: years, fit(S, M, a) -> c | null (c holds the ids of the cast), cast: [roles],
//   near?: [roles of the hero's village], and the rest as in 58-scene }
function markAdd(def) {
  const roles = {}; for (const r of def.cast) roles[r] = (S, c) => c[r];
  sceneAdd({ ...def, key: `mark.${def.key}`, roles, who: def.cast[0], near: def.near || def.cast,
    when(S, a) {
      const Z = S.tales; if (!Z || !Z.marks.length || (S.tick + 5) % 15 !== 0 || S.tick - (Z.markT ?? -1e9) < MARK_GAP || taleRoom(S) || taleYear(S) >= MARK_YEAR) return null;
      if (!def.each && S.tick - ((Z.markK || {})[def.key] ?? -1e9) < MARK_SAME) return null;
      const hold = chronPace(S, a).hold; if (hold === 'quiet' || hold === 'swan') return null;
      for (let i = Z.marks.length - 1; i >= 0; i--) { const M = Z.marks[i], c = markFit(S, def, M, a); if (c && dramaRoll(S, `mark:${M.from}`) < 0.25) return c; }
      return null;
    },
    prep(S, c, sc, a) {
      if (def.prep && def.prep(S, c, sc, a) === false) return false;
      const M = S.tales.marks.find(m => m.from === c.mark && m.k === c.mk); if (M) M[def.flag || 'used'] = S.tick;
      S.tales.markT = S.tick; (S.tales.markK ||= {})[def.key] = S.tick;
    },
    why: (S, c, sc) => (c.H0 ? [`это было ещё при ${c.H0}`] : []).concat(typeof def.why === 'function' ? def.why(S, c, sc) : def.why) });
  MARKS[def.key] = def;
}
const MARKS = {};
const markOurs = (S, M) => M.hid === S.hero.id || (S.hero.line || []).some(x => x.id === M.hid);
const markAgo = d => { const n = Math.round(d / 360); return n < 1 ? 'недавно' : n === 1 ? 'год назад' : `${n} ${pl(n, 'год', 'года', 'лет')} назад`; };
// does this mark fit the definition today: the context of the scene, or null
function markFit(S, def, M, a) {
  const d = S.tick - (M.grown || M.t);
  if (M[def.flag || 'used'] || ![].concat(def.k).includes(M.k) || d < (def.from ?? 1) * 360 || d > MARK_TERM || !markOurs(S, M)) return null;
  if (!S._g.has(a.group)) return null; // no village — nobody to remember it (review 8: the day fell here)
  const c = def.fit(S, M, a); if (!c) return null;
  const ids = def.cast.map(r => c[r]); if (ids.some(id => !id || id === a.id || !S._a.has(id)) || taleTwins(S, ids) || ids.some(id => taleBusy(S, id))) return null;
  const H0 = M.hid !== S.hero.id && personOf(S, M.hid), T = taleById(S, M.from);
  return Object.assign(c, { mark: M.from, mk: M.k, ago: markAgo(S.tick - M.t), Ago: ucFirst(markAgo(S.tick - M.t)), H0: H0 ? nameCase(H0, 'prepositional') : '', H0n: H0 ? H0.name : '', H0f: H0 ? fem(H0, '', 'а') : '', H0found: H0 ? fem(H0, 'нашёл', 'нашла') : '', H0say: H0 ? fem(H0, 'сказал', 'сказала') : '', H0G: H0 ? nameCase(H0, 'genitive') : '', H0stood: H0 ? fem(H0, 'вступился', 'вступилась') : '', ev: (T && T.ev) || undefined, wit: mirWit(S, S._g.get(a.group), a, ids) });
}
// for the checks: a mark laid by hand and its scene asked today
function markStage(S, key, M) {
  const a = S._a.get(S.hero.id), def = MARKS[key]; if (!a || !def) return null;
  taleState(S).marks.unshift(M); const c = markFit(S, def, M, a); return c && sceneOpen(S, SCENES[`mark.${key}`], c, a);
}
const markDefs = () => Object.fromEntries(Object.entries(MARKS).map(([k, d]) => [k, { opts: d.opts.map(o => o.id), cast: d.cast }]));
/* --- the doors of the echoes (from taleEffect) --- */
function markEffect(S, sc, e, P) {
  const k = e[0];
  if (k === 'markset') { const M = S.tales.marks.find(m => m.from === sc.c.mark && m.k === sc.c.mk); if (M) M[e[1]] = e[2]; return; } // ['markset', key, value]: the mark remembers it for the next question
  const A = e[1] && P(e[1]); if (!A) return;
  if (k === 'castaway') { // ['castaway', A]: one more out of the sea; he lives in A's village and remembers who pulled him out
    const g = S._g.get(A.group); if (!g || g.dead) return;
    taleAside(S, `castaway:${sc.id}`, () => {
      const B = seaBeach(S, g) || A, p = spawn(S, 'sea', {}), used = new Set(g.members.map(id => (S._a.get(id) || {}).name)); let n = 0;
      while (used.has(p.name) && n++ < 30) p.name = mkName(S);
      const h = hash01(sc.id * 41 + S.tick); p.sex = h < 0.5 ? 'f' : 'm'; p.age = 19 + Math.round(h * 14); p.bornT = S.tick - p.age * 360; p.x = B.x; p.y = B.y; p.wealth = 0; p.energy = 0.4;
      p.bio = [[S.tick, 'child', 'Море приносит в лодке без вёсел']];
      join(S, p, g, g.leader); bond(S, p, A, 'debt', fem(A, 'вытащил меня из лодки', 'вытащила меня из лодки'), 0.8);
    });
  } else if (k === 'kinknow') { // ['kinknow', A, '=id']: A knows now whose child he is
    const B = S._a.get(sceneVal(sc, e[2])); if (B && B !== A) { bump(A, B, 0.35); bump(B, A, 0.45); }
  } else if (k === 'settle') { // ['settle', A, B]: two who hid marry, or part, if one of them is not free
    const B = P(e[2]); if (!B) return;
    if (grownPair(A, B) && !A.spouse && !B.spouse && A.sex !== B.sex && !kin(A, B)) { const f = A.sex === 'f' ? A : B; taleAside(S, `settle:${A.id}`, () => marry(S, f, f === A ? B : A)); return; }
    bump(A, B, -0.3); bump(B, A, -0.3);
    const M = S.tales.marks.find(m => m.from === sc.c.mark && m.k === 'lovers'), ev = M && M.aff && S.evArch && S.evArch[M.aff]; if (ev) ev.closed = true;
  }
}
const markHere = (S, id, a) => { const p = id && S._a.get(id); return p && p.group === a.group && p.age >= 14 ? p : null; };

/* 1. The one who was taken for a thief, and the store is short again */
markAdd({
  key: 'wronged', k: 'wronged', from: 2, cast: ['w'],
  fit(S, M, a) { const g = S._g.get(a.group), w = markHere(S, M.who, a); return w && g.leader !== a.id && g.treasury > 20 ? { w: w.id, mine: M.mine ? 1 : 0, v: 4 + Math.round(hash01(M.from * 17) * 3) } : null; },
  prep(S, c) { c.vT = fmtM(c.v); },
  title: 'В амбаре опять недостача, и на этот раз смотрят на вас',
  why: (S, c) => ['{=Ago} так же смотрели на {w.acc}. {w?Он|Она} не {w?брал|брала}', c.mine ? (c.H0 ? `показал${c.H0f} на {w.acc} тогда ${c.H0n}` : 'показали на {w.acc} тогда вы') : 'никто тогда не извинился. Даже не заметили, что надо', '{w} стоит в первом ряду и пока молчит'],
  opts: [
    { id: 'a', label: '«Это не я»', then: 'Правда. {w} в тот раз {w?говорил|говорила} то же самое.', roll: { p: (S, c, sc, a) => clamp(0.4 + (a.rep || 0) * 0.6 + trustOf(S, S._a.get(sc.cast.w), a) * 0.2, 0.15, 0.85), win: [['rep', 'hero', 0.02]], lose: [['rep', 'hero', -0.08], ['trustAll', '=wit', 'hero', -0.05]],
      winSay: 'Мешки пересчитывают при всех. Недостача стоит за дверью: её туда поставили, чтобы не споткнуться', loseSay: 'Верят наполовину. Вторая половина верит, что {hero} ловчее, чем казалось' } },
    { id: 'b', label: (S, c) => (c.H0 ? 'Сказать {w.dat} при всех: тогда было зря' : 'Повиниться перед {w.ins} за тот раз'), then: 'Вас спрашивают про зерно. Вы ответите про другое.', need: (S, c) => !!c.mine, do: [['mend', 'w', 'hero', 'слово, сказанное при всех у амбара'], ['trust', 'w', 'hero', 0.25], ['rep', 'w', 0.12]],
      say: '«{w} тогда не {w?брал|брала}, — {you?говорит|говорите} {hero}. — Надо было сказать это в тот же день». Про сегодняшний мешок после этого никто не спрашивает' },
    { id: 'c', label: 'Посмотреть на {w.acc} и ждать', then: '{w?Он|Она} знает, каково это. Поэтому может и промолчать.', roll: { p: (S, c, sc, a) => clamp(0.45 + trustOf(S, S._a.get(sc.cast.w), a) * 0.5 - (c.mine ? 0.1 : 0), 0.1, 0.9), win: [['bond', 'hero', 'w', 'debt', '{w?заступился|заступилась} за меня у амбара', 0.7], ['rep', 'hero', 0.04], ['rep', 'w', 0.05]], lose: [['trustAll', '=wit', 'hero', -0.04]],
      winSay: '«Не {hero?он|она}, — говорит {w}. — Я такое лицо помню. Оно было моё». Расходятся быстро и молча', loseSay: '{w} думает долго. «Не знаю, — говорит. — За меня тогда тоже никто не знал»' } },
    { id: 'd', label: 'Отсыпать недостачу из своего: {=vT}', then: 'Тихо, быстро и очень похоже на признание.', need: (S, c, sc, a) => a.wealth >= c.v + 1, do: [['store', 'hero', '=v'], ['rep', 'hero', -0.05]], say: '{hero} {you?отсыпает|отсыпаете} {=vT}. Берут с благодарностью, а запоминают не её' }
  ],
  def: 'a', days: 3
});

/* 2. A thief who was let stay has counted every spring */
markAdd({
  key: 'spared', k: 'spared', from: 1.5, cast: ['t'],
  fit(S, M, a) { const t = markHere(S, M.who, a); return t && t.wealth >= 7 ? { t: t.id, v: Math.min(6, Math.floor(t.wealth * 0.4)) } : null; },
  prep(S, c) { c.vT = fmtN(c.v); },
  title: 'У ваших ворот стоит {t} с мешком и не стучит',
  why: ['{=Ago} {t} {t?брал|брала} из общего амбара, и {t?его|её} не выгнали', 'в мешке {=vT}. «Каждую весну {t?считал|считала}, — говорит {t}. — Теперь сходится»', '«В амбар бы, — говорит {t}. — Но я туда {t?один|одна} не хожу»'],
  opts: [
    { id: 'a', label: 'Отнести в амбар вдвоём, днём', then: 'При всех. {t?Он|Она} этого боится и за этим {t?пришёл|пришла}.', do: [['store', 't', '=v'], ['rep', 't', 0.12], ['trust', 't', 'hero', 0.12], ['bio', 't', 'aid', 'Возвращает в общий амбар то, что когда-то взято']], say: '{hero} и {t} {you?несут|несёте} мешок через всю деревню. Никто не спрашивает, что в нём. Двое снимают шапки' },
    { id: 'b', label: 'Отнести {hero?самому|самой}, ночью', then: 'Счёт сойдётся лишним. Лишнего кладовщики боятся больше, чем пропаж.', do: [['store', 't', '=v'], ['trust', 't', 'hero', 0.18]], say: 'Утром в амбаре на {=vT} больше, чем должно быть. Пересчитывают до вечера и никому не говорят' },
    { id: 'c', label: 'Взять мешок себе', then: 'Амбар не хватится. {t} поймёт.', do: [['grain', 't', 'hero', '=v'], ['trust', 't', 'hero', -0.25]], say: '«И так можно», — говорит {t}, подумав. Мимо ваших ворот {t?он|она} теперь ходит другой улицей' },
    { id: 'd', label: '«Давно забыто. Неси домой»', then: 'Забыто всеми, кроме одного человека.', do: [['trust', 't', 'hero', 0.08]], say: '{t} уносит мешок обратно и до темноты ходит с ним по двору, не зная, куда поставить' }
  ],
  def: 'd', days: 4
});

/* 3. A thief who was driven out sends a sack */
markAdd({
  key: 'exiled', k: 'exiled', from: 2, cast: ['t'], near: [],
  fit(S, M, a) { const t = S._a.get(M.who), g = t && t.group && S._g.get(t.group); return t && g && g.home && t.group !== a.group && t.wealth >= 6 ? { t: t.id, v: Math.min(6, Math.floor(t.wealth * 0.4)), where: g.name } : null; },
  prep(S, c, sc) { c.vT = fmtN(c.v); c.vg = sc.g; },
  title: 'От {t.gen} передали мешок и ни слова',
  why: ['принёс прохожий из «{=where}». «Велено в руки», — говорит он и садится ждать', '{=ago} {t.acc} выгнали за общий амбар. Мешок такой же, как тот', 'в мешке {=vT} и камень. Про камень прохожий ничего не знает'],
  opts: [
    { id: 'a', label: 'Положить в мешок хлеб и отослать обратно', then: '2 меры. Дорога туда — неделя, а ответа может не быть.', need: (S, c, sc, a) => a.wealth >= 3, do: [['grain', 't', 'hero', '=v'], ['grain', 'hero', 't', 2], ['trust', 't', 'hero', 0.3], ['trust', 'hero', 't', 0.1]], say: '{hero} {you?кладёт|кладёте} в тот же мешок свой хлеб. Камень {you?оставляет|оставляете} себе' },
    { id: 'b', label: 'Отнести в амбар и сказать, от кого', then: 'Пусть взвесят. Заодно и себя.', do: [['grain', 't', 'hero', '=v'], ['store', 'hero', '=v'], ['rep', 't', 0.15], ['rep', 'hero', 0.02]], say: '{hero} {you?ставит|ставите} мешок на весы. «От кого?» — спрашивают. {hero} {you?говорит|говорите}. Весы долго не успокаиваются' },
    { id: 'c', label: 'Позвать {t.acc} домой', then: 'Деревня вспомнит и мешок, и того, кто просил.', roll: { p: (S, c, sc, a) => clamp(0.5 + (a.rep || 0) * 0.5, 0.2, 0.85), win: [['grain', 't', 'hero', '=v'], ['store', 'hero', '=v'], ['movein', 't', '=vg'], ['bond', 't', 'hero', 'debt', '{hero?вернул|вернула} меня домой', 0.8]], lose: [['grain', 't', 'hero', '=v'], ['trustAll', '=wit', 'hero', -0.04]],
      winSay: 'Через месяц {t} стоит у ворот с узлом. Пускают. Замок на амбаре меняют, но при {t.pre} об этом не говорят', loseSay: 'Сход говорит «нет», не повышая голоса. Прохожему дают хлеба на обратную дорогу и просят передать, что пересчитали' } },
    { id: 'd', label: 'Оставить себе и не спрашивать', then: '{=vT}. Камень — в придачу.', do: [['grain', 't', 'hero', '=v']], say: 'Зерно хорошее. Камень {hero} {you?выбрасывает|выбрасываете}, потом {you?идёт|идёте} искать и {you?приносит|приносите} обратно' }
  ],
  def: 'd', days: 4
});

/* 4. The foundling has grown up */
markAdd({
  key: 'cradle', k: 'cradle', each: 1, from: 0.1, cast: ['kid'],
  fit(S, M, a) {
    const k = M.kid && markHere(S, M.kid, a); if (!k || M.home !== 'hero' && M.v === 'sea' && !M.basket) return null;
    const m = M.who && S._a.get(M.who);
    return { kid: k.id, mo: m && m.id !== a.id && m.id !== k.id ? m.id : 0, home: M.home, v: M.v, fish: M.fish, basket: M.basket, y5: M.y5 ? 1 : 0, how: M.how, moN: M.who && personOf(S, M.who) ? personOf(S, M.who).name : '', here: m && m.group === a.group ? 1 : 0 };
  },
  prep(S, c) { c.sib = c.home === 'hero' && c.H0 ? 1 : 0; const m = c.mo && S._a.get(c.mo); if (m) for (const [k, p] of [['moD', 'dative'], ['moG', 'genitive'], ['moI', 'instrumental']]) c[k] = nameCase(m, p); c.moF = c.moN && personOf(S, S.tales.marks.find(x => x.from === c.mark && x.k === 'cradle').who); c.moF = c.moF ? fem(c.moF, 'он', 'она') : ''; },
  title: (S, c) => (c.basket ? '{kid} приносит с чердака корзину: «Чья?»' : c.sib ? '«Мы ведь с тобой не родные», — говорит {kid}, не поднимая глаз' : '«Я ведь не {kid?ваш|ваша}», — говорит {kid}, не поднимая глаз'),
  why: (S, c) => ['{kid.dat} пятнадцать. До сих пор {kid?он спрашивал|она спрашивала} только, что на ужин', c.home === 'hero' ? (c.y5 ? 'из-за слова «корзина» {kid?он|она} когда-то {kid?дрался|дралась} с соседскими' : 'соседские дети знали это лет с пяти') : c.H0 ? '{kid?вырос|выросла} {kid?он|она} не у вас, но корзину когда-то {=H0found} {=H0n}' : '{kid?вырос|выросла} {kid?он|она} не у вас, но корзину нашли вы. Это тоже помнят', c.v === 'sea' ? '{kid?он|она} весь день {kid?простоял|простояла} на берегу и {kid?вернулся|вернулась} молча' : c.mo ? (c.here ? 'через три двора живёт {=moN}. На праздниках {=moF} всегда садится напротив' : '{=moN} до сих пор передаёт с каждым прохожим поклон. Отдельно — {kid.dat}') : 'спросить больше не у кого'],
  opts: [
    { id: 'a', label: 'Рассказать всё, как было', then: (S, c) => (c.H0 ? 'Вы знаете это только с чужих слов. {kid.dat} хватит и таких.' : 'Долго. И начать придётся с того, что была ночь.'), do: (S, c) => [['trust', 'kid', 'hero', 0.2], ['bio', 'kid', 'find', c.v === 'sea' ? 'Узнаёт, что море принесло его семье корзину' : 'Узнаёт, от кого {kid?родился|родилась}'], ...(c.mo ? [['kinknow', 'kid', '=mo']] : [])],
      say: (S, c) => (c.v === 'sea' ? (c.fish ? '{hero} {you?рассказывает|рассказываете} про шторм и {you?достаёт|достаёте} деревянную рыбку. {kid} надевает её на шею и до вечера трогает, на месте ли' : '{hero} {you?рассказывает|рассказываете} про шторм и про огонь на воде. {kid} слушает до конца и спрашивает, что на ужин') : c.moN ? '{hero} {you?называет|называете} имя. «А, — говорит {kid}. — {=moN}». И по тому, как это сказано, видно, что {kid?он|она} {kid?знал|знала} давно' : '{hero} {you?рассказывает|рассказываете}. {kid} кивает в тех местах, которые уже {kid?слышал|слышала} от других') },
    { id: 'b', label: (S, c) => (c.sib ? '«{kid?Брат|Сестра}. И больше тут говорить не о чем»' : c.home === 'hero' ? '«{kid?Мой|Моя}. И больше тут говорить не о чем»' : '«{kid?Здешний|Здешняя} ты. Чьих ещё надо?»'), then: 'Правда. Только не вся.', roll: { p: (S, c, sc, a) => clamp(0.4 + trustOf(S, S._a.get(sc.cast.kid), a) * 0.4, 0.2, 0.8), win: [['trust', 'kid', 'hero', 0.12]], lose: [['trust', 'kid', 'hero', -0.15]], winSay: '{kid} кивает и идёт за дровами. Дров приносит вдвое больше, чем надо', loseSay: '«Я не об этом {kid?спрашивал|спрашивала}», — говорит {kid}. С этого дня {kid?он|она} спрашивает у других' } },
    { id: 'c', label: 'Отвести {kid.acc} к {=moD}', then: 'Идти недалеко. Идти будете долго.', need: (S, c) => !!c.mo && !!c.here, do: [['trust', 'kid', 'hero', 0.12], ['kinknow', 'kid', '=mo'], ['tire', 'hero', 0.03]], say: '{you?Идут|Идёте} молча. {=moN} открывает раньше, чем стучат. {hero} {you?остаётся|остаётесь} на улице и {you?разглядывает|разглядываете} плетень' },
    { id: 'd', label: '«А {kid?сам|сама} как думаешь?»', then: 'Ответ у {kid.gen} есть. Давно.', roll: { p: 0.6, win: [['trust', 'kid', 'hero', 0.18]], lose: [['trust', 'kid', 'hero', -0.05]], winSay: '«Думаю, что корзину могли поставить и к другим воротам», — говорит {kid}. И добавляет: «Повезло»', loseSay: '«Думаю, что вам страшно отвечать», — говорит {kid}. {kid?Угадал|Угадала}' } }
  ],
  def: 'b', days: 4
});

/* 5. A person was given for a chest; the one who stayed asks one thing */
markAdd({
  key: 'given', k: 'seaman', from: 2, cast: ['t'],
  fit(S, M, a) {
    const t = M.how === 'given' && markHere(S, M.who, a), s = t && M.s && personOf(S, M.s); if (!s) return null;
    const L = S.agents.filter(m => m.sex === s.sex && m.id !== s.id && m.id !== t.id && m.id !== a.id && m.group !== a.group && m.name !== s.name).sort((x, y) => hash01(x.id * 3 + M.from) - hash01(y.id * 3 + M.from)), o = [...new Set(L.map(m => m.name))].slice(0, 2); if (o.length < 2) return null;
    const r = Math.floor(hash01(M.from * 29 + s.id) * 3), n = o.slice(); n.splice(r, 0, s.name);
    return { t: t.id, sn: s.name, sf: fem(s, 'его', 'её'), right: 'abc'[r], na: n[0], nb: n[1], nc: n[2] };
  },
  title: '«Как {=sf} звали?» — спрашивает {t}',
  why: ['{=Ago} за чужой сундук отдали человека. {t} с тех пор об этом не {t?говорил|говорила}', '{t} {t?пришёл|пришла} без дела, {t?сел|села} и смотрит на ваши руки', 'в избе хорошо слышно, как остывает печь'],
  opts: ['a', 'b', 'c'].map(id => ({ id, label: `«{=n${id}}»`, then: 'Имя как имя. {t} ждёт.', do: (S, c) => (c.right === id ? [['trust', 't', 'hero', 0.3], ['rep', 'hero', 0.02]] : [['trust', 't', 'hero', -0.3]]), say: (S, c) => (c.right === id ? '«Да», — говорит {t}. И в первый раз за эти годы остаётся у вас ужинать' : `«Нет, — говорит {t}. — Но имя красивое». И уходит, прикрыв дверь очень аккуратно`) }))
    .concat([{ id: 'd', label: '«Не помню»', then: 'Честно. Хуже этого только соврать.', do: [['trust', 't', 'hero', -0.05]], say: '«Хорошо, что не {hero?соврал|соврала}, — говорит {t}. — {=sn}». {hero} {you?повторяет|повторяете} вслух. Потом ещё раз' }]),
  def: 'd', days: 3
});

/* 6. Those who were not given up see another sail */
markAdd({
  key: 'sail', k: 'seaman', from: 2, cast: ['t'],
  fit(S, M, a) { const t = ['bought', 'stood', 'hidden', 'stayed', 'squared'].includes(M.how) && markHere(S, M.who, a), g = S._g.get(a.group); return t && seaBeach(S, g) && g.members.length < 60 ? { t: t.id, how: M.how, g0: a.group } : null; },
  title: '{t} {t?пришёл|пришла} с берега: «Там ещё одна лодка»',
  why: ['в лодке один человек, вёсел нет, и грести ему, видно, было нечем уже давно', '{=Ago} так же вытащили {t.acc}', '«Скажут — чужой рот, — говорит {t}. — Я эти слова знаю. Первые {t?выучил|выучила}»'],
  opts: [
    { id: 'a', label: 'Вытащить и взять в деревню', then: 'Ещё один рот. Ещё одни руки. В таком порядке.', do: [['spend', 'hero', 2], ['castaway', 'hero'], ['trust', 't', 'hero', 0.25]], say: '{hero} и {t} {you?вытаскивают|вытаскиваете} лодку. Человек в ней спит и держит во сне верёвку. {t} разжимает ему пальцы и говорит что-то на своём' },
    { id: 'b', label: 'Пусть решает {t}', then: '{t?Ему|Ей} и жить с этим. Впрочем, вам тоже.', do: [['castaway', 't'], ['rep', 't', 0.06], ['trust', 't', 'hero', 0.15]], say: '{t} долго стоит у воды. «Ко мне, — говорит. — У меня с того раза лавка пустая»' },
    { id: 'c', label: 'Дать хлеба, вёсла и оттолкнуть', then: '3 меры и два весла. Дальше — море.', need: (S, c, sc, a) => a.wealth >= 4, do: [['spend', 'hero', 3], ['trust', 't', 'hero', -0.25]], say: 'Лодка отходит. {t} стоит в воде по колено и не выходит, пока её видно' },
    { id: 'd', label: 'Сказать, что вы ничего не видели', then: 'Вы и не видели. Вам сказали.', do: [['trust', 't', 'hero', -0.3]], say: '«Не видели», — повторяет {t}. Ночью на берегу горит огонь. Утром лодки нет, а {t} спит днём' }
  ],
  def: 'b', days: 2
});

/* 7. The seer stops the hero at the gate */
markAdd({
  key: 'seer', k: 'seer', from: 1, cast: ['p'],
  fit(S, M, a) { const p = markHere(S, M.who, a); return p && a.energy > 0.45 ? { p: p.id, how: M.how, hit: M.how === 'true' ? 0.5 : 0.15 } : null; },
  title: '{p} останавливает вас у ворот: «Сегодня не ходи»',
  why: (S, c) => [c.how === 'false' ? '{=ago} {p} уже {p?предсказал|предсказала} одному, что не доживёт. Дожил' : c.how === 'cured' ? '{=ago} {p} {p?сказал|сказала} одному, что не доживёт. Вылечили. {p} до сих пор не знает, считается ли' : '{=ago} {p} {p?сказал|сказала} одному, что не доживёт. Сбылось', '«Куда не ходить?» — «Никуда»', 'дел у вас на сегодня три, и все за воротами'],
  opts: [
    { id: 'a', label: 'Остаться дома', then: 'Если ничего не случится, вы так и не узнаете почему.', do: [['rest', 'hero', 0.08], ['trust', 'p', 'hero', 0.15]], say: '{hero} {you?сидит|сидите} дома. Ничего не случается. {p} проходит мимо окна и кивает: вот видишь' },
    { id: 'b', label: 'Идти', then: 'Дело есть дело. {p} останется стоять у ворот.', roll: { p: (S, c) => 1 - c.hit, win: [], lose: [['tire', 'hero', 0.35], ['trust', 'p', 'hero', 0.1], ['bio', 'hero', 'hurt', 'Не слушает предупреждения и возвращается с перевязанной рукой']], winSay: 'Ничего не случается. Вечером {p} всё ещё стоит у ворот. Видно, что {p?он|она} весь день об этом {p?просил|просила}', loseSay: 'Сук падает туда, где {hero} {hero?стоял|стояла|стояли}. Почти туда. Вечером {hero} {you?идёт|идёте} не домой, а к {p.dat} — показать' } },
    { id: 'c', label: 'Позвать {p.acc} с собой', then: 'Пусть покажет, куда именно не ходить.', do: [['tire', 'p', 0.05], ['tire', 'hero', 0.03], ['trust', 'p', 'hero', 0.2]], say: '{p} весь день идёт рядом и смотрит вверх. К вечеру оба знают про облака больше, чем хотели' },
    { id: 'd', label: '«Кому ты ещё сегодня это {p?сказал|сказала}?»', then: 'Нехороший вопрос. Ответ может быть хуже.', do: (S, c) => (c.how === 'false' ? [['rep', 'p', -0.03]] : [['trust', 'p', 'hero', 0.08]]), say: (S, c) => (c.how === 'false' ? '«Всем, — говорит {p}. — Я теперь всем говорю. На всякий случай»' : '«Только тебе», — говорит {p}. Лучше бы всем') }
  ],
  def: 'b', days: 2
});

/* 8. The bear cub of the village has grown */
markAdd({
  key: 'pet', k: 'pet', from: 1.5, cast: ['y'],
  fit(S, M, a) { const y = markHere(S, M.who, a); return y ? { y: y.id, goats: herdOf(y) >= 2 ? 1 : 0 } : null; },
  title: 'Во двор к {y.dat} пришёл медведь и лёг',
  why: ['{=ago} он помещался в корыто', 'лежит поперёк крыльца. {y} стоит в избе и говорит с ним через окно', 'соседи уже взяли вилы и не знают, что с ними делать'],
  opts: [
    { id: 'a', label: 'Накормить: 3 меры', then: 'Сытый уйдёт. Или решит, что дома.', need: (S, c, sc, a) => a.wealth >= 4, do: [['spend', 'hero', 3]], roll: { p: 0.6, win: [['trust', 'y', 'hero', 0.15], ['trustAll', '=wit', 'hero', 0.03]], lose: [['cull', 'y', 2], ['trustAll', '=wit', 'hero', -0.03]], winSay: 'Медведь ест, зевает и уходит в лес, не оглянувшись. {y} машет ему тряпкой', loseSay: (S, c) => (c.goats ? 'Медведь ест, спит и живёт до осени. Коз у {y.gen} к осени меньше. Гуси его по-прежнему бьют' : 'Медведь ест, спит и живёт до осени. Гуси его по-прежнему бьют') } },
    { id: 'b', label: 'Идти с вилами', then: (S, c) => (c.H0 ? 'Вилы он помнит. Вас — нет.' : 'Он вас помнит. Вилы — нет.'), roll: { p: 0.6, win: [['trust', 'y', 'hero', -0.35], ['refund', 5]], lose: [['tire', 'hero', 0.35], ['trust', 'y', 'hero', -0.15]], winSay: 'Его берут во дворе, где он вырос. {y} не выходит на улицу до следующей луны', loseSay: 'Медведь встаёт, и все вспоминают про дела. Уходит он через забор и вместе с забором. {hero} {you?отделывается|отделываетесь} рукой' } },
    { id: 'c', label: 'Выйти к нему {hero?самому|самой} и почесать за ухом', then: 'Раньше помогало. Ухо тогда было меньше.', roll: { p: 0.7, win: [['trust', 'y', 'hero', 0.2], ['rep', 'hero', 0.05], ['bio', 'hero', 'find', 'Уводит со двора медведя, взяв его за ухо']], lose: [['tire', 'hero', 0.4]], winSay: '{hero} {you?чешет|чешете}. Медведь вздыхает, встаёт и идёт к лесу. Гуся по дороге обходит', loseSay: 'Помогает не сразу. Сначала медведь обнимает {hero.acc}, как родню. Рёбра потом болят до жатвы' } },
    { id: 'd', label: 'Вывести {y.acc} через окно и оставить ему двор', then: 'До утра. Кладовую он найдёт сам.', do: [['spend', 'y', 3], ['trust', 'y', 'hero', 0.08]], say: 'Утром медведя нет, кладовая пуста, а калитка закрыта. {y} клянётся, что закрывал не {y?он|она}' }
  ],
  def: 'd', days: 2
});

/* 9. The two of the lights ask for one more lie */
markAdd({
  key: 'lovers', k: 'lovers', from: 0.6, cast: ['x', 'y'],
  fit(S, M, a) { const x = M.how === 'hid' && markHere(S, M.who, a), y = x && markHere(S, M.b, a); if (!y || y.spouse === x.id) return null; const m = x.spouse && S._a.get(x.spouse); return { x: x.id, y: y.id, wed: x.spouse || y.spouse ? 1 : 0, sp: m && m.id !== a.id ? m.name : '' }; },
  title: (S, c) => (c.H0 ? '{x} просит вас соврать, как когда-то {=H0n}' : '{x} просит вас соврать ещё раз'),
  why: (S, c) => [c.H0 ? '{=Ago} {=H0n} {=H0say} всей деревне, что огни жгут Прежние' : '{=Ago} вы сказали всей деревне, что огни жгут Прежние', c.sp ? '«{=sp} спрашивает, где я {x?был|была} вчера, — говорит {x}. — Скажи, что у тебя»' : '«Дома спрашивают, где я {x?был|была} вчера, — говорит {x}. — Скажи, что у тебя»', 'под мышкой у {x.gen} кадушка груздей. Это вам'],
  opts: [
    { id: 'a', label: '«{x?Был|Была} у меня. Солили грибы»', then: 'Грибы хотя бы настоящие.', roll: { p: 0.65, win: [['bond', 'x', 'hero', 'debt', '{hero?соврал|соврала|соврали} за нас, и не в первый раз', 0.7], ['trust', 'y', 'hero', 0.15]], lose: [['rep', 'hero', -0.06], ['trust', 'x', 'hero', 0.1]], winSay: 'Верят. Грузди и правда хороши. {hero} {you?ест|едите} их всю зиму и каждый раз {you?вспоминает|вспоминаете}, за что', loseSay: '«А {hero?он|она} где {hero?был|была}?» — спрашивают соседи и начинают загибать пальцы. Теперь врать надо про троих' } },
    { id: 'b', label: '«В этот раз — без меня»', then: 'Кадушку, наверное, унесут.', do: [['trust', 'x', 'hero', -0.12]], say: '{x} кивает и уходит. Кадушку оставляет: нести её обратно — ещё одно объяснение' },
    { id: 'c', label: (S, c) => (c.wed ? 'Сказать, что пора выбирать' : 'Сказать, что пора сыграть свадьбу'), then: 'Об этом они и спорят. А не про грибы.', roll: { p: (S, c) => (c.wed ? 0.35 : 0.6), win: [['settle', 'x', 'y']], lose: [['trust', 'x', 'hero', -0.05]], winSay: (S, c) => (c.wed ? '{x} молчит до самых ворот. С этой осени огней никто больше не видит, и у колодца {x} и {y} не здороваются совсем' : 'На свадьбе {x} и {y} ставят на стол грибы двух засолов. Гости просят не спрашивать, чьи лучше'), loseSay: '«Пора», — соглашается {x}. И спрашивает, можно ли всё-таки сказать, что {x?был|была} у вас' } },
    { id: 'd', label: 'Спросить, чем кончилось про соль', then: 'Вам правда интересно.', need: (S, c) => !c.H0, do: [['trust', 'x', 'hero', 0.08], ['rest', 'hero', 0.04]], say: '«Холодным, — вздыхает {x}. — {y?Он|Она} {y?был прав|была права}. Я этого ещё не {x?говорил|говорила}»' }
  ],
  def: 'b', days: 3
});

/* 10. The one who dug found what he was looking for */
markAdd({
  key: 'digger', k: 'digger', from: 0.6, cast: ['d'],
  fit(S, M, a) { const d = markHere(S, M.who, a); return d ? { d: d.id, how: M.how, v: 9 + Math.round(hash01(M.from * 31) * 6) } : null; },
  prep(S, c) { c.vT = fmtN(c.v); },
  title: '{d} приносит вам что-то в тряпке и просит забрать',
  why: (S, c) => ['бляха с ладонь, жёлтая, на ней лицо. Лицо смотрит, куда ни встань', { hid: (c.H0 ? '{=ago} {=H0n} {=H0say} всем, что там Прежние.' : '{=ago} вы сказали всем, что там Прежние.') + ' «Ну так вот, — говорит {d}. — Они»', howl: '{=ago} {d} {d?бежал|бежала} оттуда без лопаты. «Я {d?вернулся|вернулась}, — говорит {d?он|она}. — Днём»', told: '{=ago} яму закопали всей деревней. «Не до конца», — говорит {d}' }[c.how], '{d} с тех пор, как {d?нашёл|нашла}, не спит'],
  opts: [
    { id: 'a', label: 'Закопать обратно, вдвоём', then: 'Полночи работы. Зато обе половины ночи — ваши.', do: [['tire', 'hero', 0.08], ['rest', 'd', 0.15], ['trust', 'd', 'hero', 0.25]], say: 'Закапывают лицом вниз. {d} засыпает прямо там, на траве, и {hero} {you?сторожит|сторожите} до света' },
    { id: 'b', label: 'Взять себе', then: 'На торгу дадут {=vT}. Спать теперь будете вы.', do: [['find', 'hero', '=v'], ['tire', 'hero', 0.12], ['rest', 'd', 0.15]], say: '{d} отдаёт и уходит почти бегом. Бляху {hero} {you?кладёт|кладёте} в сундук лицом вниз. Утром она лежит лицом вверх. Сундук, говорят, трясло, когда двигали лавку' },
    { id: 'c', label: 'Сменять на торгу и отдать в общий амбар', then: '{=vT} на всех. На всех и посмотрит.', do: [['refund', '=v'], ['trustAll', '=wit', 'hero', 0.05], ['rep', 'd', 0.05], ['rep', 'hero', 0.03]], say: 'Купец берёт, не торгуясь, и уезжает, не переночевав. В амбаре прибавляется {=vT}' },
    { id: 'd', label: 'Прибить над воротами деревни', then: 'Пусть смотрит наружу.', do: [['trustAll', '=wit', 'hero', 0.03], ['rest', 'd', 0.1], ['tire', 'hero', 0.03]], say: 'Прибивают. Чужие, входя, теперь снимают шапки, а свои говорят «доброе утро» и потом смеются. Не сразу' }
  ],
  def: 'a', days: 4
});

/* 11. The man of the bear's skin */
markAdd({
  key: 'skin', k: 'skinman', from: 1, cast: ['m'],
  fit(S, M, a) { const m = M.how !== 'fed' && markHere(S, M.who, a); return m ? { m: m.id, how: M.how } : null; },
  title: '{m} просит шкуру. На одну ночь',
  why: (S, c) => [c.how === 'skin' ? 'шкура лежит у вас в сундуке с того самого дня' : 'шкура висит в общем амбаре с того самого дня', '{=ago} {m?он|она} {m?ходил|ходила} в ней медведем. Теперь здоровается, чинит плетни и поёт', '«Дети просили, — говорит {m}. — Я и слова помню»'],
  opts: [
    { id: 'a', label: 'Дать', then: 'К утру вернёт. Наверное.', roll: { p: 0.75, win: [['trust', 'm', 'hero', 0.2], ['trustAll', '=wit', 'hero', 0.03], ['trustAll', '=wit', 'm', 0.05]], lose: [['trust', 'm', 'hero', 0.05], ['cull', 'hero', 1], ['trustAll', '=wit', 'm', -0.05]], winSay: 'Вечером у костра ревёт медведь, и дети визжат от счастья. Утром шкура лежит у двери, вычищенная', loseSay: 'Дети визжат. Собаки шуток не понимают. До утра {m} сидит на вашей крыше, а во дворе всё, что было привязано, отвязалось' } },
    { id: 'b', label: 'Дать и пойти посмотреть', then: (S, c) => (c.H0 ? 'Говорят, вблизи это выглядело убедительно.' : 'Вы один раз уже видели это близко.'), do: [['trust', 'm', 'hero', 0.15], ['rest', 'hero', 0.06], ['rep', 'm', 0.04]], say: 'Ревёт {m} хорошо. {hero} {you?ловит|ловите} себя на том, что {you?держит|держите} в руке камень, и {you?кладёт|кладёте} его обратно' },
    { id: 'c', label: 'Не дать', then: '{m?Он|Она} не обидится. Дети — да.', do: [['trust', 'm', 'hero', -0.1]], say: '«И правильно», — говорит {m}, подумав. И в этот вечер ревёт без шкуры. Выходит даже страшнее' },
    { id: 'd', label: 'Надеть {hero?самому|самой}', then: 'Слов вы не знаете. Зато знаете, как от этого бегут.', do: [['trust', 'm', 'hero', 0.1], ['trustAll', '=wit', 'hero', 0.04], ['tire', 'hero', 0.04]], say: '{hero} {you?ревёт|ревёте}. Дети смотрят вежливо. «Плохо, — говорит {m} из темноты. — Надо голоднее»' }
  ],
  def: 'c', days: 3
});
