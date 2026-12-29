/* ---------- Ш7 «Сто камней»: the scenes of the thread ---------- */
// СПОЙЛЕР: see 58-stones.js. If you play the campaign, stop reading here.
// A scene of the thread comes by the stage of S.stones, not oftener than its own wait allows, and holds to the chronicler's
// rhythm like any other request of the village (ambient). Each step can be walked past: the story waits, asks again, and in
// the end goes on without the hero or stops. Every number said here is the number that stands (Z.n).
const stonesAt = (st, days) => (S, a) => { const Z = S.stones; return Z && Z.st === st && S.tick - Z.t >= days && a.group && S._g.has(a.group) && !S._g.get(a.group).dead ? Z : null; };
const stonesPos = S => { const Z = S.stones; return Z && placeById(S, Z.p); };
const stonesNb = (S, a, skip) => { const g = S._g.get(a.group); return mirAdults(S, g, a).filter(m => m.id !== a.spouse && !skip.includes(m.id)); };
// what moved last since the number the hero knows, and whose word it was
const stonesNews = Z => (Z.seenT == null ? null : Z.hist.find(h => h.t > Z.seenT) || null);

// Фаза А: the talk of the hill begins with the hero: he has been there himself (or passed by it) — or, much later, somebody
// brings the talk home. It used to come to every life on the same spring evening.
const STONES_WALK = 12, STONES_TALK = 400, STONES_LATE = 700;
function stonesHeard(S, Z) {
  const F = (S.hero.found || {})['p' + Z.p]; if (F != null && S.tick - F >= STONES_WALK) return true;
  return S.tick - Z.t >= STONES_TALK + hash01(hash32(`${S.seed}|холм с камнями|${Z.t}`)) * STONES_LATE;
}

/* 1. The number does not come out */
sceneAdd({
  key: 'stones.first', ambient: true, who: 'nb', near: ['nb'], at: stonesPos,
  when(S, a) {
    const Z = stonesAt(0, 30)(S, a); if (!Z || !stonesHeard(S, Z)) return null;
    const p = placeById(S, Z.p), ids = stonesNb(S, a, [Z.keeper]).sort((x, y) => x.age - y.age || x.id - y.id).slice(0, 4).map(m => m.id);
    return ids.length ? { ids, place: p.name, n: stoneW(Z.n), other: stoneW(Z.n - 1), holes: stoneHoles(Z.n), dir: FIND_DIR[(Math.round(Math.atan2(p.y - lookFrom(S, a).y, p.x - lookFrom(S, a).x) / (Math.PI / 4)) + 8) % 8], km: kmW(Math.hypot(p.x - lookFrom(S, a).x, p.y - lookFrom(S, a).y)) } : null;
  },
  roles: { nb: (S, c) => c.ids },
  prep(S, c, sc) { S.stones.first = sc.cast.nb; },
  title: '{nb} спорит {nb?сам|сама} с собой, сколько на холме камней',
  why: ['место зовут «{=place}», это {=km} км {=dir}; говорят, камней там ровно сто', '{nb} считал{nb?|а} дважды: {=n} и {=other}', 'старики говорят, что двух одинаковых счётов там не бывает, и советуют не считать'],
  opts: [
    { id: 'a', label: 'Сходить и сосчитать {hero?самому|самой}', then: 'День уйдёт на дорогу. Зато будете знать точно. Наверное.',
      do: [['stones', 'go'], ['stones', 'to', 1], ['trust', 'nb', 'hero', 0.04]], say: '{hero} {you?считает|считаете} камни: {=n}. И ещё {=holes} по краю, будто кого-то ждут' },
    { id: 'b', label: 'Спросить {nb.acc}, зачем {nb?ему|ей} это знать', then: 'Иногда хороший вопрос лучше ответа.',
      do: [['stones', 'heard'], ['stones', 'to', 1], ['trust', 'nb', 'hero', 0.02]], say: '«Незачем, — говорит {nb}. — Но их же сто. Должно быть сто»' },
    { id: 'c', label: 'Посоветовать считать мешки', then: 'Мешки, по крайней мере, лежат смирно.',
      do: [['stones', 'heard'], ['stones', 'to', 1]], say: '{hero} {you?советует|советуете} {nb.dat} считать мешки. {nb} уходит, шевеля губами' }
  ],
  def: 'c', days: 4
});

/* 2. The number has changed */
sceneAdd({
  key: 'stones.again', ambient: true, who: 'nb', near: ['nb'], at: stonesPos,
  when(S, a) {
    const Z = stonesAt(1, 180)(S, a); if (!Z) return null;
    const h = stonesNews(Z), changed = h && Z.n !== Z.seen;
    if (!changed && S.tick - Z.t < 600) return null;
    const f = Z.first && S._a.get(Z.first), ids = f && f.group === a.group && !mirBusy(S, f.id) ? [f.id] : stonesNb(S, a, [Z.keeper]).sort((x, y) => x.age - y.age || x.id - y.id).slice(0, 4).map(m => m.id);
    if (!ids.length) return null;
    return { ids, was: stoneW(Z.seen), n: stoneW(Z.n), up: changed ? (Z.n > Z.seen ? 1 : -1) : 0, news: changed ? h.text : '', newsBy: changed ? h.name : '', newsD: changed ? h.d : 0, newsF: changed && (personOf(S, h.by) || {}).sex === 'f' ? 1 : 0, own: changed && h.by === a.id ? 1 : 0, ev: null, tries: Z.tries };
  },
  roles: { nb: (S, c) => c.ids },
  title: (S, c) => (c.up ? '{nb}: «Их опять не столько»' : '{nb}: «Их столько же. Но они другие»'),
  why: (S, c) => [c.up ? `было {=was}, стало {=n}; {nb} считал{nb?|а} при свете и трезв{nb?ый|ая}` : `как было {=was}, так и есть; только один стоит чуть не так, как в прошлый раз`,
    c.up > 0 ? 'трава вокруг одного камня вытоптана, земля тёмная и рыхлая' : c.up < 0 ? 'один камень лежит лицом вниз, и яма под ним ещё не осыпалась' : 'земля вокруг него свежая',
    c.newsBy ? `других новостей мало: ${c.own ? 'вы' : c.newsBy} ${c.own ? (c.newsD > 0 ? 'сдержали' : 'не сдержали') : `${c.newsD > 0 ? '' : 'не '}сдержал${c.newsF ? 'а' : ''}`} слово — ${c.news}` : 'других новостей в деревне мало'],
  opts: [
    { id: 'a', label: 'Пойти и осмотреть тот камень', then: 'Камень не убежит. Хотя кто его знает.',
      do: [['stones', 'go']], roll: { p: 0.7, win: [['stones', 'to', 2]], winSay: '{hero} {you?находит|находите} на камне снизу зарубку, свежую, как на бирке должника. Такие же, старые, есть на каждом',
        lose: [['stones', 'wait']], loseSay: '{hero} {you?находит|находите} у камня след лопаты и больше ничего: ночью прошёл дождь' } },
    { id: 'b', label: 'Спросить стариков, что они об этом думают', then: 'Думают они разное. Но говорят охотно.',
      do: [['stones', 'heard'], ['stones', 'to', 2]], say: (S, c) => { const g = S._g.get(S._a.get(S.hero.id).group), t = g && g.oldTales && g.oldTales[S.stones.p]; return `Старики говорят о Прежних: ${t ? OLD_TALE[t.v] : 'были и ушли'}. А камни, говорят, «сами знают». На вопрос, что именно, начинают говорить о погоде`; } },
    { id: 'c', label: 'Сказать {nb.dat}, что камни не ходят', then: 'Это правда. Это ничего не объясняет.',
      do: [['stones', 'heard'], ['stones', 'wait']], say: '«Не ходят, — соглашается {nb}. — Значит, их носят»' }
  ],
  def: 'c', days: 4
});

/* 3. Somebody goes there by night */
sceneAdd({
  key: 'stones.night', ambient: true, who: 'keeper', near: ['keeper'], at: stonesPos,
  when(S, a) {
    const Z = stonesAt(2, 120)(S, a) || (S.stones && S.stones.st === 1 && S.stones.tries >= 2 ? stonesAt(1, 200)(S, a) : null); if (!Z) return null;
    if (S.tick - Z.moved > 25 && S.tick - Z.t < 540) return null; // the night after a stone was moved, or at last any night
    const k = stonesKeeper(S, a, Z); if (!k || awayOf(S, k)) return null;
    return { k: k.id, fresh: S.tick - Z.moved <= 25 ? 1 : 0, n: stoneW(Z.n) };
  },
  roles: { keeper: (S, c) => c.k },
  title: '{keeper} возвращается в деревню на рассвете, с лопатой',
  why: (S, c) => ['вам не спалось, и вы это видели; больше, кажется, никто', 'руки в земле по локоть, а огород у {keeper.gen} с другой стороны', '{keeper} здоровается так, будто сейчас полдень'],
  opts: [
    { id: 'a', label: 'В следующий раз пойти следом', then: 'Ночью в тех местах темно, и ходят там не двое.',
      do: [['stones', 'go']], roll: { p: 0.65, win: [['stones', 'to', 3], ['mem', 'stones:saw', 1]], winSay: '{hero} {you?лежит|лежите} в вереске и {you?видит|видите}: {keeper} {keeper?один|одна} ворочает камень на холме, ставит его, гладит ладонью и считает вслух: {=toW}',
        lose: [['stones', 'to', 3], ['trust', 'keeper', 'hero', -0.08]], loseSay: 'Под {hero.ins} хрустит ветка. «Выходи, — говорит {keeper} в темноту. — Раз {hero?пришёл|пришла}, подержи»' } },
    { id: 'b', label: 'Спросить {keeper.acc} при людях, где {keeper?он был|она была}', then: 'При людях {keeper?он|она} что-нибудь ответит. Не обязательно правду.',
      do: [['stones', 'to', 3], ['trust', 'keeper', 'hero', -0.15]], say: '«Червей копал{keeper?|а}», — отвечает {keeper} при людях. До рыбной ловли {keeper.dat} никогда не было дела' },
    { id: 'c', label: 'Оставить у двери {keeper.gen} лопату получше', then: 'Ни о чём не спросить — это тоже вопрос.',
      do: [['spend', 'hero', 1], ['stones', 'to', 3], ['trust', 'keeper', 'hero', 0.15]], say: 'Наутро лопаты у двери {keeper.gen} нет. Вечером {keeper} впервые за год садится рядом с {hero.ins} и молчит' },
    { id: 'd', label: 'Поздороваться и лечь спать', then: 'Мало ли кто где копает.', do: [['stones', 'wait']], say: '{hero} {you?здоровается|здороваетесь}. {keeper} проходит мимо, и земля сыплется с {keeper?его|её} рук до самой двери' }
  ],
  prep(S, c) { c.toW = stoneW(S.stones.n); },
  def: 'd', days: 2
});

/* 4. He tells */
sceneAdd({
  key: 'stones.told', ambient: true, who: 'keeper', near: ['keeper'], at: stonesPos,
  when(S, a) {
    const Z = stonesAt(3, 45)(S, a); if (!Z) return null;
    const k = stonesKeeper(S, a, Z); if (!k || awayOf(S, k)) return null;
    const own = stonesOwn(S, Z), low = Z.hist.find(h => h.d < 0 && Z.line.includes(h.by));
    return { k: k.id, n: stoneW(Z.n), holes: stoneHoles(Z.n), own, low: low ? 1 : 0, last: Z.hist[0] ? Z.hist[0].name : '', lastD: Z.hist[0] ? Z.hist[0].d : 0, wit: yardIds(S, a, [k.id]) };
  },
  roles: { keeper: (S, c) => c.k },
  title: '{keeper} ведёт вас на холм и показывает, как считать',
  why: (S, c) => ['«Сдержал человек слово — ставлю камень. Нарушил — кладу его камень лицом в землю. Вот и весь счёт»', `«Так было при Прежних, и до меня так делали». Стоят {=n}, и {=holes}`,
    c.own > 0 ? `«Вот {=ownT}. Ставил{keeper?|а} я, а держите вы»` : c.low ? '«А этот был ваш». Камень лежит, и на нём уже мох' : '«Вашего пока нет. Я бы заметил{keeper?|а}»',
    '«Последнюю яму не трогаю. Она для того, кто сам ставит, — за своё слово»'],
  prep(S, c) { c.ownT = c.own === 1 ? 'этот — ваш' : `эти ${['', '', 'два', 'три', 'четыре', 'пять', 'шесть'][c.own] || c.own} — ваши`; },
  opts: [
    { id: 'a', label: 'Обещать, что от вас никто не узнает', then: 'Знать будете двое. Это уже много.', do: [['stones', 'heard'], ['stones', 'to', 4], ['trust', 'keeper', 'hero', 0.2], ['bond', 'keeper', 'hero', 'friend', '{hero?узнал|узнала|узнали} про камни и {hero?смолчал|смолчала|смолчали}', 0.45]], say: '{hero} и {keeper} {you?возвращаются|возвращаетесь} с холма порознь, как незнакомые' },
    { id: 'b', label: 'Спросить, зачем всё это', then: 'У тех, кто носит камни, на это бывает ответ.', do: [['stones', 'heard'], ['stones', 'to', 4], ['trust', 'keeper', 'hero', 0.08]], say: '«Слово же не видно, — говорит {keeper}. — А камень видно». Больше {keeper?он|она} об этом не думал{keeper?|а}' },
    { id: 'c', label: 'Рассказать всей деревне', then: 'Пусть каждый видит, чего стоит слово соседа. {keeper} вам этого не простит.',
      do: [['stones', 'heard'], ['stones', 'to', 8], ['trust', 'keeper', 'hero', -0.3], ['bond', 'keeper', 'hero', 'enemy', '{hero?рассказал|рассказала|рассказали} всем про камни', 0.6], ['rep', 'hero', 0.04]], say: 'К вечеру про камни знает вся деревня. {keeper} сидит у себя и не выходит' }
  ],
  def: 'b', days: 4
});

/* 5. The spade is handed on */
const stonesYoung = (S, a, skip) => stonesNb(S, a, skip).filter(m => m.age >= 18 && m.age <= 35).sort((x, y) => (y.coop || 0) + (y.norm || 0) - (x.coop || 0) - (x.norm || 0) || x.id - y.id).slice(0, 3).map(m => m.id);
const stonesTake = [
  { id: 'a', label: 'Взять лопату', then: 'Чужие слова станут вашей заботой. Ваши собственные — тем более.', do: [['stones', 'take'], ['bio', 'hero', 'promise', 'Берётся за дело, о котором не рассказывает']], say: '{hero} {you?берёт|берёте} лопату. Черенок стёрт под чужую руку' }
];
sceneAdd({
  key: 'stones.spade', ambient: true, who: 'keeper', near: ['keeper'], at: stonesPos,
  when(S, a) {
    const Z = stonesAt(4, 300)(S, a); if (!Z) return null;
    const k = Z.keeper && S._a.get(Z.keeper); if (!k || k.group !== a.group || awayOf(S, k) || (k.age < 58 && S.tick - Z.t < 900)) return null;
    return { k: k.id, n: stoneW(Z.n), holes: stoneHoles(Z.n), old: k.age >= 58 ? 1 : 0, young: stonesYoung(S, a, [k.id]) };
  },
  roles: { keeper: (S, c) => c.k },
  prep(S, c) { c.y = c.young[0] || null; c.yName = c.y ? S._a.get(c.y).name : ''; if (c.y) c.yAcc = nameCase(S._a.get(c.y), 'accusative'); },
  title: '{keeper} приходит с лопатой и не уносит её обратно',
  why: (S, c) => [c.old ? '«Спина не держит. Камню всё равно, а мне нет»' : '«Одной пары рук мало. А если со мной что?»', `стоят {=n}, и {=holes}`, 'чужие слова теперь придётся слушать внимательнее, чем свои'],
  opts: [
    ...stonesTake,
    { id: 'b', label: 'Назвать другого: {=yAcc}', then: '{=yName} справится. А вы будете знать, кто не спит по ночам.', need: (S, c) => !!c.y && S._a.has(c.y),
      do: (S, c, sc) => { sc.cast.young = c.y; return [['stones', 'give', 'young'], ['trust', 'keeper', 'hero', 0.05], ['trust', 'young', 'hero', 0.1]]; }, say: '{keeper} уходит к {young.dat}. Через месяц {young} начинает зевать днём' },
    { id: 'c', label: 'Отказаться: пусть лежат как лежат', then: 'Тогда считать больше будет некому.', do: [['stones', 'end', 'lost'], ['trust', 'keeper', 'hero', -0.2]], say: '{keeper} забирает лопату и несёт её не домой, а к реке' },
    { id: 'd', label: 'Попросить время подумать', then: '{keeper} подождёт. Спина — как получится.', do: [['stones', 'wait']], say: '«Подумай, — говорит {keeper}. — Они столько стояли, постоят ещё»' }
  ],
  def: 'd', days: 5
});
/* 5b. …or left behind by a dead man */
sceneAdd({
  key: 'stones.orphaned', ambient: true, at: stonesPos,
  when(S, a) {
    const Z = S.stones; if (!Z || Z.mine || (Z.st !== 4 && Z.st !== 5) || !Z.keeper || !a.group || !S._g.has(a.group)) return null;
    const live = S._a.get(Z.keeper); if (live && (live.group === a.group || S.tick - (Z.goneT ?? S.tick) < 360)) return null; // dead, or gone to live elsewhere
    const k = personOf(S, Z.keeper); if (!k) return null;
    return { name: k.name, gen: nameCase(k, 'genitive'), f: k.sex === 'f' ? 1 : 0, n: stoneW(Z.n), holes: stoneHoles(Z.n) };
  },
  roles: {},
  title: 'После {=gen} осталась лопата, и никто не знает, чья она теперь',
  why: (S, c) => [`{=name} ходил${c.f ? 'а' : ''} по ночам к камням; знали об этом в вашем доме`, 'стоят {=n}, и {=holes}', c.f ? 'ставила камень за сдержанное слово и клала за нарушенное' : 'ставил камень за сдержанное слово и клал за нарушенное', 'если не вы, то никто'],
  opts: [
    ...stonesTake,
    { id: 'c', label: 'Оставить лопату у двери', then: 'Кто-нибудь возьмёт. Копать огород.', do: [['stones', 'end', 'lost']], say: 'К осени лопатой копают репу. Камни стоят, как стояли, и больше ничего не значат' }
  ],
  def: 'c', days: 8
});
/* 5c. …or found among a parent's things */
sceneAdd({
  key: 'stones.line', ambient: true, at: stonesPos,
  when(S, a) {
    const Z = S.stones; if (!Z || Z.st !== 5 || !Z.mine || Z.mine === a.id) return null;
    const p = personOf(S, Z.mine); if (!p) return null;
    return { par: p.id, rel: p.id === a.mother ? 'матери' : p.id === a.father ? 'отца' : fem(p, 'прежнего хозяина', 'прежней хозяйки'), name: nameCase(p, 'genitive'), f: p.sex === 'f' ? 1 : 0, n: stoneW(Z.n), holes: stoneHoles(Z.n), own: Z.by[p.id] || 0, lies: Z.lies };
  },
  roles: {},
  title: 'Среди вещей {=rel} — лопата и бирка с зарубками',
  why: (S, c) => ['зарубок на бирке {=n}, сбоку приписано: {=holes}; так считают только одно', `${c.f ? 'она говорила' : 'он говорил'} об этом один раз, ночью, и ${c.f ? 'просила' : 'просил'} не переспрашивать: камень — за слово, что сдержано`,
    c.lies ? 'одна зарубка перечёркнута и вырезана снова' : c.own ? `${c.own} ${pl(c.own, 'зарубка', 'зарубки', 'зарубок')} — ${c.f ? 'её собственные' : 'его собственные'}` : `своей зарубки у ${c.f ? 'неё' : 'него'} нет`],
  opts: [
    { id: 'a', label: 'Взять лопату и бирку', then: 'Теперь ваша очередь не высыпаться.', do: [['stones', 'take'], ['bio', 'hero', 'promise', 'Продолжает родительское дело, о котором не рассказывает']], say: '{hero} {you?вешает|вешаете} бирку на пояс. Соседи думают, что это счёт мешкам' },
    { id: 'b', label: 'Рассказать деревне, чем занимались в вашем доме', then: 'Тайна кончится. Что начнётся вместо неё, неизвестно.', do: [['stones', 'to', 8], ['rep', 'hero', 0.03]], say: '{hero} {you?рассказывает|рассказываете} всё. Сперва не верят, потом идут считать' },
    { id: 'c', label: 'Сжечь бирку, а лопату оставить', then: 'Лопата в хозяйстве нужна.', do: [['stones', 'end', 'lost']], say: 'Бирка горит дольше, чем должна бы. Лопата остаётся лопатой' }
  ],
  def: 'a', days: 8
});

/* 6. The hero holds the spade, and somebody he knows broke a word */
sceneAdd({
  key: 'stones.judge', ambient: true, at: stonesPos,
  when(S, a) {
    const Z = S.stones, w = Z && Z.st === 5 && Z.mine === a.id && Z.judge; if (!w) return null;
    const m = S._a.get(w.by), self = w.by === a.id;
    return { by: w.by, self: self ? 1 : 0, name: w.name, gen: m ? nameCase(m, 'genitive') : w.name, f: w.sex === 'f' ? 1 : 0, text: w.text, n: stoneW(Z.n), near: !self && m ? (m.id === a.spouse ? 'это человек из вашего дома' : kin(m, a) ? 'это ваша родня' : (bondOf(a, m) && BOND_W[bondOf(a, m)[0]] > 0) || trustOf(S, a, m) >= 0.25 ? 'этот человек вам дорог' : trustOf(S, a, m) <= -0.1 ? 'этого человека вы и так не любите' : 'этому человеку вы ничем не обязаны') : '', ev: w.ev };
  },
  roles: {},
  title: (S, c) => (c.self ? 'Этой ночью надо положить ваш собственный камень' : 'Этой ночью надо положить камень {=gen}'),
  why: (S, c) => [c.self ? `вы не сдержали слова: ${c.text}` : `{=name} не сдержал${c.f ? 'а' : ''} слова: ${c.text}`, c.self ? 'кроме вас, этого счёта никто не ведёт' : c.near, 'стоят {=n}; если камень не положить, их станет не меньше, а врать начнёт весь холм'],
  opts: [
    { id: 'a', label: 'Положить камень лицом в землю', then: 'Счёт останется честным.', do: [['stones', 'lay'], ['stones', 'go']], say: (S, c) => (c.self ? '{hero} {you?кладёт|кладёте} свой камень. Он тяжелее чужих, хотя по виду такой же' : '{hero} {you?кладёт|кладёте} камень {=gen}. Наутро {=name} здоровается как ни в чём не бывало') },
    { id: 'b', label: 'Не класть: пусть стоит', then: 'Никто не узнает. Вы — единственный, кто мог бы.', do: [['stones', 'spare'], ['stones', 'go']], say: (S, c) => (c.self ? '{hero} {you?стоит|стоите} над своим камнем до рассвета и {you?уходит|уходите}. Камень стоит' : '{hero} {you?проходит|проходите} мимо камня {=gen} и {you?считает|считаете} его стоящим. Он и стоит') },
    { id: 'c', label: 'Сперва дать исправиться', then: 'До нового сдержанного слова камень полежит. Потом его можно поднять.', need: (S, c) => !c.self && S._a.has(c.by) && S._a.get(c.by).group === S._a.get(S.hero.id).group,
      do: (S, c, sc) => { sc.cast.by = c.by; return [['stones', 'lay'], ['trust', 'by', 'hero', 0.05]]; }, say: '{hero} {you?говорит|говорите} с {by.ins} о слове и ни разу не {you?говорит|говорите} о камне. {by} уходит задумчив{by?ый|ая}' }
  ],
  def: 'a', days: 5
});

/* 7. One hole is left, and the word is the hero's own */
sceneAdd({
  key: 'stones.last', ambient: true, at: stonesPos,
  when(S, a) {
    const Z = S.stones, w = Z && Z.st === 5 && Z.hole; if (!w || w.by !== a.id || Z.n !== STONES_ALL - 1) return null;
    const dead = Z.line.filter(id => id !== a.id && !S._a.has(id)).map(id => personOf(S, id)).filter(Boolean)[0] || (Z.keeper && !S._a.has(Z.keeper) ? personOf(S, Z.keeper) : null);
    return { text: w.text, n: stoneW(Z.n), lies: Z.lies, lie: Z.lieOf || '', mine: Z.mine === a.id ? 1 : 0, dead: dead ? nameCase(dead, 'accusative') : '', deadF: dead && dead.sex === 'f' ? 1 : 0, lives: Z.line.length, ev: w.ev };
  },
  roles: {},
  title: 'Осталась одна яма, и слово на этот раз — ваше',
  why: (S, c) => [`вы сдержали: ${c.text}`, 'стоят {=n}; последнюю яму оставляют тому, кто ставит сам', c.lies ? 'один из стоящих стоит зря, и знаете об этом только вы' : c.lives > 1 ? `до этой ямы ваш род шёл ${c.lives} ${pl(c.lives, 'жизнь', 'жизни', 'жизней')}` : 'за одну жизнь до этой ямы, говорят, не доходил никто', 'что бывает, когда их сто, не знает никто: Прежние не рассказали'],
  opts: [
    { id: 'a', label: 'Поставить свой камень', then: 'Их станет сто.', do: [['stones', 'go'], ['stones', 'last'], ['bio', 'hero', 'promise', 'Доводит до конца то, о чём не рассказывает'], ['rep', 'hero', 0.05]], say: '{hero} {you?ставит|ставите} камень и {you?считает|считаете}. Сто. Ветер, трава, утро. Ничего не происходит, и это длится очень долго' },
    { id: 'b', label: 'Оставить яму пустой', then: 'Пусть следующим будет к чему идти.', do: [['stones', 'go'], ['stones', 'end', 'hole'], ['bio', 'hero', 'promise', 'Останавливается за шаг до конца и не жалеет']], say: '{hero} {you?садится|садитесь} на край ямы, свесив ноги, и {you?сидит|сидите} до света. Потом {you?засыпает|засыпаете} следы, а яму {you?оставляет|оставляете}' },
    { id: 'c', label: 'Поставить камень за {=dead}', then: (S, c) => `${c.deadF ? 'Она до этой ямы не дошла' : 'Он до этой ямы не дошёл'}. Вы — дошли.`, need: (S, c) => !!c.dead, do: [['stones', 'go'], ['stones', 'last'], ['bio', 'hero', 'promise', 'Доводит до конца дело, начатое до {hero?него|неё|вас}']], say: '{hero} {you?ставит|ставите} последний камень и {you?говорит|говорите}, за кого. Сто. Сказано негромко, но слышно, кажется, далеко' }
  ],
  def: 'b', days: 8
});
/* 7b. The morning after */
sceneAdd({
  key: 'stones.after', follow: true, who: 'nb', near: ['nb'], at: stonesPos,
  when(S, a) {
    const Z = S.stones; if (!Z || Z.st !== 10 || Z.after || Z.lies || (Z.end !== 'hundred' && Z.end !== 'hole') || S.tick - Z.t < 2 || !a.group || !S._g.has(a.group)) return null;
    const f = Z.first && S._a.get(Z.first), ids = f && f.group === a.group && f.id !== a.id ? [f.id] : stonesNb(S, a, []).sort((x, y) => x.age - y.age || x.id - y.id).slice(0, 4).map(m => m.id);
    return ids.length ? { ids, full: Z.end === 'hundred' ? 1 : 0, met: f && ids[0] === f.id ? 1 : 0 } : null;
  },
  roles: { nb: (S, c) => c.ids },
  prep(S, c) { S.stones.after = S.tick; },
  title: (S, c) => (c.full ? '{nb} прибегает с холма: «Сто один»' : '{nb} прибегает с холма: «Сто!»'),
  why: (S, c) => [c.met ? '{nb} считает их с тех пор, как впервые сбил{nb?ся|ась}' : '{nb} сосчитал{nb?|а} их трижды, при свете', c.full ? 'на днях вы поставили сотый, и ямы больше не было' : 'на днях вы оставили последнюю яму пустой; {nb} говорит, что ямы нет', c.full ? 'этот стоит посередине, и трава у его подножия не примята' : 'в ней стоит камень, и мох на нём старый'],
  opts: [
    { id: 'a', label: 'Пойти и пересчитать', then: 'Вы-то считать умеете.', do: [['stones', 'go']], say: (S, c) => (c.full ? '{hero} {you?считает|считаете}: сто один. Потом сто. Потом опять сто один. К полудню {hero?он|она|вы} {you?садится|садитесь} в траву и {you?смеётся|смеётесь}' : '{hero} {you?кладёт|кладёте} ладонь на камень. Он тёплый, но день и правда солнечный') },
    { id: 'b', label: 'Спросить, кто это сделал', then: 'Кто-то же должен был.', say: 'Этой ночью в деревне все спали. Так говорят все, и многие при этом зевают' },
    { id: 'c', label: '«Значит, так надо» — и не ходить', then: 'Есть вещи, которые от проверки не становятся вернее.', do: [['trust', 'nb', 'hero', 0.05]], say: '{hero} {you?отвечает|отвечаете}: «Значит, так надо». {nb} обдумывает это несколько лет' }
  ],
  def: 'c', days: 3
});

/* 7c. …and if one of them stood for a word that was not kept */
sceneAdd({
  key: 'stones.fallen', follow: true, who: 'nb', near: ['nb'], at: stonesPos,
  when(S, a) {
    const Z = S.stones; if (!Z || Z.st !== 10 || Z.after || !Z.lies || Z.end !== 'hundred' || S.tick - Z.t < 2 || !a.group || !S._g.has(a.group)) return null;
    const ids = stonesNb(S, a, []).sort((x, y) => x.age - y.age || x.id - y.id).slice(0, 4).map(m => m.id);
    return ids.length ? { ids, lie: Z.lieOf || '', self: Z.lieOf === a.name ? 1 : 0 } : null;
  },
  roles: { nb: (S, c) => c.ids },
  prep(S, c) { S.stones.after = S.tick; },
  title: '{nb} говорит, что ночью на холме упал камень',
  why: (S, c) => ['ветер был, но не такой', c.self ? 'упал ваш — тот, который вы однажды не положили' : 'упал камень того, за кого вы однажды смолчали: {=lie}', 'остальные девяносто девять стоят'],
  opts: [
    { id: 'a', label: 'Оставить его лежать', then: 'Счёт снова честный. И снова неполный.', do: [['stones', 'go'], ['stones', 'undo']], say: '{hero} не {you?трогает|трогаете} камень. Яма пустая, и всё, выходит, ещё впереди' },
    { id: 'b', label: 'Поднять, пока никто не посчитал', then: 'Их снова станет сто. Вы будете знать, каких сто.', do: [['stones', 'go'], ['stones', 'prop']], say: '{hero} {you?поднимает|поднимаете} камень и {you?подпирает|подпираете} его клином. Клин видно, только если знать, куда смотреть' },
    { id: 'c', label: 'Рассказать {nb.dat}, почему он упал', then: 'Завтра это будет знать вся деревня.', do: [['stones', 'open'], ['trust', 'nb', 'hero', 0.06], ['rep', 'hero', -0.02]], say: '{hero} {you?рассказывает|рассказываете} всё, начиная со своей неправды. {nb} слушает и к утру пересказывает только её' }
  ],
  def: 'a', days: 4
});

/* 8. Everyone knows */
sceneAdd({
  key: 'stones.public', ambient: true, who: 'nb', near: ['nb'], at: stonesPos,
  when(S, a) {
    const Z = stonesAt(8, 200)(S, a); if (!Z) return null;
    const ids = stonesNb(S, a, [Z.keeper]).sort((x, y) => (y.ambition || 0) - (x.ambition || 0) || x.id - y.id).slice(0, 3).map(m => m.id);
    return ids.length ? { ids, wit: yardIds(S, a, []) } : null;
  },
  roles: { nb: (S, c) => c.ids },
  prep(S, c) { stonesDo(S, null, 'heap'); c.n = stoneW(S.stones.n); },
  title: '{nb} поставил{nb?|а} себе третий камень',
  why: ['с тех пор как про камни знают все, ставит их кто хочет и за что хочет', 'стоят {=n}: больше, чем было слов', 'один стоит за то, что {nb} «собирал{nb?ся|ась} и почти»'],
  opts: [
    { id: 'a', label: 'Предложить миру: камень — только при свидетелях', then: 'Слова станут дороже. Ваши тоже.', roll: { p: (S, c, sc, a) => clamp(0.5 + (a.rep || 0) * 0.8, 0.2, 0.9),
      win: [['stones', 'end', 'public'], ['rep', 'hero', 0.08], ['trustAll', '=wit', 'hero', 0.04], ['trust', 'nb', 'hero', -0.05]], winSay: 'Мир соглашается: камень ставят при свидетелях и при них же кладут. Лишние убирают три дня. {nb} уносит свои {nb?сам|сама}',
      lose: [['stones', 'end', 'heap'], ['rep', 'hero', -0.02]], loseSay: '«А кто будет судить, ты?» — спрашивает {nb}, и люди смеются. К зиме на холме камней больше, чем травы' } },
    { id: 'b', label: 'Ночью убрать лишние {hero?самому|самой}', then: 'Кто-то же это делал раньше. Без спроса и без благодарности.', do: [['stones', 'go'], ['stones', 'sort'], ['stones', 'take'], ['bio', 'hero', 'promise', 'Берётся за дело, о котором не рассказывает']], say: '{hero} до рассвета {you?таскает|таскаете} камни вниз. Утром деревня считает и расходится притихшая' },
    { id: 'c', label: 'Не вмешиваться', then: 'Камней на острове хватит на всех.', do: [['stones', 'end', 'heap']], say: 'Ставят камни за удачную рыбалку, за помолвку и просто так. Через год на холм ходят сушить сети' }
  ],
  def: 'c', days: 4
});
