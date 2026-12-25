/* ---------- Ш8, вторая партия: «Подкидыш» ---------- */
// A basket at the hero's door. The child is a real one: a baby of a hungry house in the next village (poor), the hidden
// child of an unmarried woman of this one (girl), or a child of nobody the island knows (sea). It lives on in S.kids with
// its keeper as a parent and its true mother in mo0, grows, takes the name it was given, and at fifteen becomes a person
// who may ask whose he is (58-tales-echo). k.tale is the id of the tale that brought it.
const cradleKid = (S, T) => (S.kids || []).find(k => k.tale === T.id) || null;
const cradleHome = c => c.home === 'hero';
// the words a baby is spoken of with: {=he}, {=him}, {=hm}, {=his}, {=nm} and its cases once there is a name
function cradleWords(c, f) { Object.assign(c, { f, he: f ? 'она' : 'он', He: f ? 'Она' : 'Он', him: f ? 'её' : 'его', hm: f ? 'ей' : 'ему', own: f ? 'ваша' : 'ваш', kid: f ? 'девочка' : 'мальчик' }); }
function cradleName(S, c, name) {
  const x = { name, sex: c.f ? 'f' : 'm' }; c.nm = name;
  for (const [k, p] of [['nmG', 'genitive'], ['nmD', 'dative'], ['nmA', 'accusative'], ['nmI', 'instrumental']]) c[k] = nameCase(x, p);
}
// the door ['cradle', A]: the baby is in A's house from today (in its mother's: everything is as it was)
function cradleTo(S, T, A) {
  let k = cradleKid(S, T); const c = T.c;
  if (!k && T.v === 'poor') { k = (S.kids || []).find(x => x.mo === T.cast.m && x.t === c.kt && !x.tale); if (k) { k.tale = T.id; k.mo0 = k.mo; k.fa0 = k.fa ?? null; } }
  if (!k && T.v !== 'poor') { k = { t: S.tick - 20, mo: A.id, fa: null, lin: linOf(S, A), g: A.group, sex: c.f ? 'f' : 'm', x: A.x, y: A.y, tale: T.id, mo0: T.cast.m || null, fa0: T.cast.d || null }; S.kids.push(k); }
  if (!k) return;
  if (k.mo0 === A.id) { k.mo = k.mo0; k.fa = k.fa0; delete k.mo0; delete k.fa0; } else { k.mo = A.id; k.fa = A.spouse || null; k.lin = linOf(S, A); }
  k.g = A.group; k.x = A.x; k.y = A.y;
}
// a child with a name grows up under it (52-people growUp)
function cradleGrown(S, k, a) {
  if (k.name) a.name = k.name;
  const M = S.tales && S.tales.marks.find(m => m.k === 'cradle' && m.tid === k.tale); if (M) { M.kid = a.id; M.grown = S.tick; }
}
const cradleMark = how => (S, T) => ({ k: 'cradle', tid: T.id, who: T.cast.m || 0, g: T.g, how, home: T.c.home, name: T.c.nm, f: T.c.f, v: T.v, fish: T.c.fish || 0, basket: T.c.basket || 0, dad: T.cast.d || 0 });
const cradleNext = (S, c) => (taleById(S, c.tale).v === 'sea' ? 'boat' : 'visit');
// the world goes on beside the tale: one of the two may marry in the meantime, or they each other
const cradleWed = (S, c, r) => { const p = S._a.get(taleById(S, c.tale).cast[r]); return !!(p && p.spouse && S._a.has(p.spouse)); };
const cradleGone = (S, T) => {
  if (T.st !== 'porch' && !cradleKid(S, T)) return { to: 'died' };
  const m = T.v === 'girl' && ['visit', 'truth', 'father'].includes(T.st) && taleP(S, T, 'm');
  return m && m.spouse && m.spouse === T.cast.d ? { to: 'family', do: [['cradle', 'm']], say: '{m} и {d} играют свадьбу. На второй день приходят за {=nmI} вдвоём' } : null;
};
taleAdd({
  key: 'cradle', name: 'Подкидыш', must: ['n'], w: 1.8,
  find(S, g, a) {
    if (!g.home || a.age < 18) return null;
    const F = taleFolk(S, g, a), kin0 = m => kin(m, a) || m.id === a.spouse;
    const babies = id => (S.kids || []).some(k => k.mo === id && S.tick - k.t < 900);
    const N = F.filter(m => m.sex === 'f' && m.age >= 19 && m.age < 48 && !kin0(m)).sort((x, y) => babies(y.id) - babies(x.id) || (y.coop - x.coop) || x.id - y.id), n = N[0]; if (!n) return null;
    const girl = F.filter(m => m.sex === 'f' && m !== n && m.age >= WED_AGE + 1 && m.age < 34 && !m.spouse && !m.vow && !m.preg && !kin0(m)).sort((x, y) => hash01(x.id * 7 + S.tick) - hash01(y.id * 7 + S.tick))[0];
    const M = girl ? F.filter(m => m.sex === 'm' && m.age >= WED_AGE + 1 && m.age < 46 && !kin(m, girl) && !kin0(m)).sort((x, y) => hash01(x.id * 11 + S.tick) - hash01(y.id * 11 + S.tick)) : [];
    const D = (hash01(S.tick * 3 + g.id) < 0.5 && M.find(m => !m.spouse && !m.vow)) || M[0]; // in half of the cases one who could marry her, if there is such
    const near = o => o && o.home && !o.dead && o.id !== g.id && Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y) < 520;
    const P = (S.kids || []).filter(k => S.tick - k.t < 240 && k.mo0 === undefined && !k.tale).map(k => ({ k, m: S._a.get(k.mo) }))
      .filter(x => x.m && near(S._g.get(x.m.group)) && x.m.wealth < 12 && x.m.id !== S._g.get(x.m.group).leader && !kin0(x.m) && !unfree(x.m) && !taleBusy(S, x.m.id) && x.m.name !== n.name && !taleTwins(S, [n.id, x.m.id])).sort((x, y) => x.m.wealth - y.m.wealth || x.m.id - y.m.id)[0];
    const e = F.filter(m => m !== n && m !== girl && m !== D).sort((x, y) => y.age - x.age || x.id - y.id)[0]; if (!e) return null;
    return { cast: { n: n.id, e: e.id }, s: 1,
      c: { girl: girl && D ? girl.id : 0, dad: girl && D ? D.id : 0, poor: P ? P.m.id : 0, kt: P ? P.k.t : 0, pf: P && P.k.sex === 'f' ? 1 : 0, milk: babies(n.id) ? 1 : 0, home: '', soft: 0, seen: 0 } };
  },
  truths: ['sea', 'poor', 'girl'],
  turns: (S, f) => ['sea'].concat(f.c.poor ? ['poor'] : [], f.c.girl ? ['girl'] : []),
  start(S, T) {
    const c = T.c, H = S._a.get(S.hero.id);
    if (T.v === 'poor') { T.cast.m = c.poor; const m = S._a.get(c.poor); c.mg = S._g.get(m.group).name; c.mgi = m.group; if (m.spouse) T.cast.mh = m.spouse; }
    if (T.v === 'girl') { T.cast.m = c.girl; T.cast.d = c.dad; }
    cradleWords(c, T.v === 'poor' ? c.pf : dramaRoll(S, `tale:${T.id}:sex`) < 0.5 ? 1 : 0);
    const age = T.v === 'poor' ? S.tick - c.kt : 20; c.ageT = age < 45 ? 'недели три от роду' : age < 100 ? 'месяца два от роду' : 'полгода от роду или чуть меньше';
    const taken = new Set(Object.values(T.cast).map(id => (personOf(S, id) || {}).name).concat(H.name)), syl = (S._g.get(T.g).cult || {}).syl, L = [];
    taleAside(S, `cradle:${T.id}`, () => { for (let i = 0; i < 40 && L.length < 2; i++) { const s = mkNameIn(S, syl); if (!taken.has(s) && s.length > 3) { taken.add(s); L.push(s); } } });
    [c.n1, c.n2] = L;
    const old = [H.father, H.mother].map(id => id && personOf(S, id)).find(p => p && (p.sex === 'f') === !!c.f && !taken.has(p.name)); c.n3 = old ? old.name : ''; c.n3w = c.f ? 'вашу мать' : 'вашего отца';
    if (H.spouse && S._a.has(H.spouse)) T.cast.sp = H.spouse;
  },
  lost: () => ({ to: 'away' }),
  first: 'porch',
  stages: {
    porch: {
      wait: [2, 14], hot: 1,
      scene: {
        cast: ['n'], near: [], days: 2,
        title: 'У вашего крыльца стоит корзина. Корзина плачет',
        why: (S, c) => [`{=kid}, {=ageT}. {=He} ${c.f ? 'недовольна' : 'недоволен'}, и {=hm} есть чем`, { poor: 'одеяло старое, в семь заплат, и каждая пришита накрепко', girl: 'пелёнка новая, из здешнего полотна: такое ткут за две избы от вас', sea: 'корзина сплетена не по-нашему, и пахнет от неё солью' }[taleById(S, c.tale).v], 'на улице никого. Даже слишком никого'],
        opts: [
          { id: 'a', label: 'Взять в дом', then: 'Рот маленький. Это ненадолго.', do: [['cradle', 'hero']], to: 'name', set: { home: 'hero' }, say: '{hero} {you?заносит|заносите} корзину. Корзина замолкает и смотрит' },
          { id: 'b', label: 'Отнести к {n.dat} и дать 2 меры', then: (S, c) => (c.milk ? 'У неё свой на руках, и молоко есть.' : 'Её руки знают, что делать. Ваши — нет.'), need: (S, c, sc, a) => a.wealth >= 3, do: [['cradle', 'n'], ['grain', 'hero', 'n', 2], ['trust', 'n', 'hero', 0.08]], to: 'nurse', set: { home: 'n' }, say: '{n} берёт корзину и не спрашивает, откуда. Спрашивает, надолго ли' },
          { id: 'c', label: 'Сначала пройти по следу', then: 'Кто-то ушёл отсюда только что. Корзину придётся взять с собой.', do: [['cradle', 'hero']], roll: { p: 0.6, winTo: 'name', winSet: { home: 'hero', seen: 1 }, loseTo: 'name', loseSet: { home: 'hero' },
            winSay: (S, c) => ({ poor: 'След идёт к дороге на «{=mg}». У поворота стоит {m} и смотрит на ваш дом. Увидев вас, начинает смотреть на облака', girl: 'След огибает три двора и кончается у {m.gen}. Там темно, но не спят', sea: 'След ведёт к воде и там кончается. Лодки нет' }[taleById(S, c.tale).v]), loseSay: 'След теряется у колодца: там с утра топтались все. {hero} {you?возвращается|возвращаетесь} с корзиной' } },
          { id: 'd', label: 'Поднять шум: пусть решает деревня', then: 'Решит. У деревни на такое есть {n}.', do: [['cradle', 'n']], to: 'nurse', set: { home: 'n' }, say: 'Корзина идёт по кругу из рук в руки и на третьем круге останавливается у {n.gen}' },
          { id: 'e', label: 'Не открывать', then: 'Кто-нибудь откроет. Обычно открывают.', do: [['cradle', 'n'], ['trustAll', '=wit', 'hero', -0.05]], to: 'nurse', set: { home: 'n', shy: 1 }, say: '{hero} {you?лежит|лежите} и {you?слушает|слушаете}. Под утро плач уходит к двору {n.gen}' }
        ],
        def: 'd'
      },
      alone: () => ({ to: 'nurse', do: [['cradle', 'n']], set: { home: 'n' }, say: 'В деревне находят корзину с младенцем. Берёт её {n}' })
    },
    nurse: { // the baby is at the neighbour's: she names it, the hero looks on
      wait: [2, 5], check: cradleGone,
      alone: (S, T) => { cradleName(S, T.c, T.c.n1); return { to: T.v === 'sea' ? 'boat' : 'visit', do: [['kidname', '=n1']], say: `{n} даёт ${T.c.f ? 'найдёнке' : 'найдёнышу'} имя: {=nm}. «Не „эй“ же», — говорит {n}` }; }
    },
    name: {
      wait: [2, 5], hot: 1, check: cradleGone,
      scene: {
        cast: ['n'], near: [], follow: true, days: 4,
        title: 'Третий день в вашем доме живёт кто-то без имени',
        why: ['{=he} ест, спит и требует, а на «эй» не отзывается', '{n} приходит показать, с какой стороны держать', 'соседи спрашивают, как зовут. Спрашивают {=him}, смотрят на вас'],
        opts: [
          { id: 'a', label: '{=n1}', then: 'Имя как имя. Вырастет — привыкнет.', do: [['kidname', '=n1']], to: 'talk', say: '«{=n1}», — {you?говорит|говорите} {hero}. {=He} морщится, но не спорит' },
          { id: 'b', label: '{=n2}', then: 'Так звали кого-то хорошего. Или не звали.', do: [['kidname', '=n2']], to: 'talk', say: '«{=n2}», — {you?говорит|говорите} {hero}. {=He} хватает {hero?его|её|вас} за палец. Договорились' },
          { id: 'c', label: '{=n3}, как {=n3w}', then: 'Имя не должно лежать без дела.', need: (S, c) => !!c.n3, do: [['kidname', '=n3']], to: 'talk', set: { heirloom: 1 }, say: '«{=n3}», — {you?говорит|говорите} {hero} и {you?замолкает|замолкаете}. Давно в этом доме никого так не звали' },
          { id: 'd', label: 'Подождать: имя само найдётся', then: 'Соседские дети придумают. Они всегда придумывают.', do: [['kidname', '=n2']], to: 'talk', say: 'Соседские дети зовут {=him} {=n2}, непонятно почему. {=He} оборачивается. Значит, {=n2}' }
        ],
        def: 'd'
      },
      alone: () => ({ to: 'talk', do: [['kidname', '=n2']] })
    },
    talk: { // the village has decided whose it is
      wait: [15, 35], check: cradleGone,
      scene: {
        cast: ['n'], near: ['n'], days: 4,
        title: (S, c) => `Деревня решила, чей ребёнок {=nm}. ${c.f ? 'Ваша' : 'Ваш'}`,
        why: (S, c, sc) => ['нос, говорят, ваш. И уши', taleById(S, c.tale).cast.sp && S._a.has(taleById(S, c.tale).cast.sp) ? '{sp?ваш муж|ваша жена} {sp} об этом молчит второй день' : 'вам об этом сообщает {n}. Последней узнаёте вы', 'говорят не со зла. Говорят, потому что вечера длинные'],
        opts: [
          { id: 'a', label: 'Смеяться вместе со всеми', then: 'Слух не любит, когда ему подпевают.', do: [['trustAll', '=wit', 'hero', 0.03]], to: (S, c) => cradleNext(S, c), say: '«И нос мой, и характер мой», — {you?соглашается|соглашаетесь} {hero}. Через неделю говорить об этом скучно' },
          { id: 'b', label: 'Поговорить с {sp.ins}', then: 'До ночи. Возможно, до утра.', need: (S, c) => (id => id && S._a.has(id))(taleById(S, c.tale).cast.sp), do: [['trust', 'sp', 'hero', 0.12]], to: (S, c) => cradleNext(S, c), say: '{hero} и {sp} {you?говорят|говорите} до ночи. Утром {sp} берёт {=nmA} на руки {sp?первым|первой}' },
          { id: 'c', label: 'Пройти по слуху до того, кто его пустил', then: 'Найдёте. И что вы с этим сделаете?', to: (S, c) => cradleNext(S, c), set: (S, c) => (taleById(S, c.tale).v === 'girl' ? { seen: 1 } : {}),
            say: (S, c) => (taleById(S, c.tale).v === 'girl' ? '{hero} {you?идёт|идёте} по слуху от двора к двору и {you?приходит|приходите} к {m.dat}. {m} рассказывала это всем и громче всех. Дальше {hero} не {you?идёт|идёте}' : '{hero} {you?идёт|идёте} по слуху от двора к двору и {you?приходит|приходите} к себе: {hero?сам пошутил|сама пошутила|сами пошутили} на той неделе у колодца') },
          { id: 'd', label: 'Молчать', then: 'Молчание, говорят соседи, — тоже ответ.', do: [['trustAll', '=wit', 'hero', -0.02]], to: (S, c) => cradleNext(S, c), say: '{hero} {you?молчит|молчите}. {=nm} за двоих не молчит' }
        ],
        def: 'd'
      },
      alone: (S, T) => ({ to: T.v === 'sea' ? 'boat' : 'visit' })
    },
    visit: { // the mother comes to look
      wait: [20, 50], must: ['n', 'm'], apart: ['m'], check: cradleGone, lost: (S, T, role) => (role === 'm' ? { to: 'ours', set: { nom: 1 } } : { to: 'away' }),
      scene: {
        cast: ['m', 'n'], near: [], days: 4,
        title: (S, c) => (taleById(S, c.tale).v === 'poor' ? `{m} из «{=mg}» третий раз спрашивает дорогу у ${cradleHome(c) ? 'вашего плетня' : 'плетня {n.gen}'}` : `{m} третий раз за неделю приносит ${cradleHome(c) ? 'вам' : '{n.dat}'} молоко`),
        why: (S, c) => (taleById(S, c.tale).v === 'poor' ? ['дорога тут одна, и {m} на ней стоит', c.seen ? 'вы видели её у поворота в то самое утро' : 'смотрит {m} при этом не на дорогу', 'в руках у неё вязаная шапка. Очень маленькая'] : ['молока у неё немного, и несёт она его через всю деревню', c.seen ? 'про то утро вы уже кое-что понимаете' : '{=nm} у неё на руках перестаёт плакать сразу', 'уходя, {m} каждый раз что-нибудь забывает и возвращается']),
        opts: [
          { id: 'a', label: 'Спросить прямо', then: 'Ответит. Ей давно хочется, чтобы спросили.', to: 'truth', say: (S, c) => `«${c.f ? 'Твоя' : 'Твой'}?» — {you?спрашивает|спрашиваете} {hero}. {m} садится там, где стояла` },
          { id: 'b', label: 'Оставить дверь открытой и уйти за водой', then: 'За водой можно ходить долго.', do: [['trust', 'm', 'hero', 0.2]], to: 'truth', set: { soft: 1 }, say: 'Когда {hero} {you?возвращается|возвращаетесь}, в доме подметено, а {=nm} спит. Утром {m} приходит уже без молока и без вопросов про дорогу' },
          { id: 'c', label: 'Сказать, чтобы больше не приходила', then: 'Кивнёт и не придёт. Это хуже, чем если бы спорила.', do: [['trust', 'm', 'hero', -0.25]], to: 'shut', say: '{m} кивает. Уходя, оставляет на плетне шапку' },
          { id: 'd', label: 'Рассказать деревне, что вы поняли', then: 'К вечеру будут знать все. В том числе {=nm}, лет через десять.', do: [['rep', 'm', -0.15], ['bond', 'm', 'hero', 'enemy', '{hero?ославил|ославила} меня на всю округу', 0.7]], to: 'exposed', say: '{hero} {you?рассказывает|рассказываете} у колодца. {m} в этот день за водой не выходит' }
        ],
        def: 'b'
      },
      alone: (S, T) => (dramaRoll(S, `tale:${T.id}:visit`) < 0.5 ? { to: 'shared', say: `{m} приходит к {=nmD} всё чаще. Никто ни о чём не спрашивает` } : { to: 'shut', say: '{m} перестаёт приходить' })
    },
    truth: {
      wait: [1, 3], hot: 1, must: ['n', 'm'], apart: ['m'], check: cradleGone, lost: (S, T, role) => (role === 'm' ? { to: 'ours', set: { nom: 1 } } : { to: 'away' }),
      scene: {
        cast: ['m', 'n'], near: [], follow: true, days: 5,
        title: (S, c) => (taleById(S, c.tale).v === 'poor' ? '«Я три дня выбирала, у кого дым гуще», — говорит {m}' : '«Узнают — житья не будет, — говорит {m}. — А не видеть {=him} я не могу»'),
        why: (S, c) => (taleById(S, c.tale).v === 'poor' ? ['«Я не бросила, — говорит {m}. — Я положила»', `дома у неё ${fmtN(Math.max(0, Math.round(S._a.get(taleById(S, c.tale).cast.m).wealth)))} зерна на всех`, '{=nm} держит её за палец и не отпускает'] : ['отца она не называет', cradleWed(S, c, 'm') ? '«Муж думает, что я болела, — говорит {m}. — Он добрый. Поэтому и страшно»' : '«Замуж не возьмут, — говорит {m}. — Да бог с ним, с замужем»', '{=nm} держит её за палец и не отпускает']),
        opts: [
          { id: 'a', label: 'Вернуть {=nmA} и дать 8 мер зерна', then: 'Им хватит до новой жатвы. Вам — смотря какой.', need: (S, c, sc, a) => taleById(S, c.tale).v === 'poor' && a.wealth >= 10, do: [['cradle', 'm'], ['grain', 'hero', 'm', 8], ['bond', 'm', 'hero', 'debt', '{hero?вернул|вернула} мне дитя и {hero?дал|дала} хлеба', 1]], to: 'returned', set: { fed: 1 }, say: '{m} несёт {=nmA}, {hero} {you?несёт|несёте} мешок. У поворота мешок приходится отдать: дальше она хочет сама' },
          { id: 'b', label: 'Вернуть {=nmA}: мать есть мать', then: 'Правильно. А хлеба у неё от этого не прибавится.', need: (S, c) => taleById(S, c.tale).v === 'poor', do: [['cradle', 'm'], ['trust', 'm', 'hero', 0.1]], to: 'returned', say: '{m} прижимает {=nmA} и уходит быстро, пока не передумали. Кто именно, она не уточняет' },
          { id: 'c', label: 'Позвать всю семью жить сюда', then: 'Два лишних рта с руками. Деревня поворчит.', need: (S, c) => { const T = taleById(S, c.tale), m = S._a.get(T.cast.m); return T.v === 'poor' && m && m.group !== T.g; }, do: (S, c) => [['cradle', 'm'], ['movein', 'm', '=vg'], ...(taleById(S, c.tale).cast.mh ? [['movein', 'mh', '=vg']] : []), ['bond', 'm', 'hero', 'debt', '{hero?позвал|позвала|позвали} нас жить рядом', 1], ['trustAll', '=wit', 'hero', -0.02]], to: 'moved', say: 'Через неделю в деревню входит {m} с узлом. Узел один. {=nm} сидит сверху' },
          { id: 'd', label: 'Пусть {=nm} живёт тут, а она приходит', then: 'На два дома. Бывает и хуже — бывает ни одного.', do: [['trust', 'm', 'hero', 0.25], ['bond', 'm', 'hero', 'debt', '{hero?растит|растит} моё дитя и меня не {hero?прогнал|прогнала}', 0.8]], to: 'shared', say: (S, c) => (taleById(S, c.tale).v === 'poor' ? '{m} приходит по праздникам и в дождь. В дождь чаще' : 'Соседям говорят: нянька. Соседи кивают. Соседи всё давно поняли') },
          { id: 'e', label: 'Спросить, кто отец', then: 'Скажет, если вам верит. Легче от этого не станет.', need: (S, c) => taleById(S, c.tale).v === 'girl', roll: { p: (S, c, sc, a) => clamp(0.35 + (c.soft ? 0.25 : 0) + trustOf(S, S._a.get(sc.cast.m), a) * 0.5, 0.15, 0.9), winTo: 'father', lose: [['trust', 'm', 'hero', -0.05]], loseTo: 'shared', winSay: '«{d}», — говорит {m} и сразу просит забыть', loseSay: '{m} качает головой. «Моё», — говорит она. Больше {hero} не {you?спрашивает|спрашиваете}. {=nm} остаётся жить у вас, а {m} приходит каждый день: соседям говорят, что нянька' } },
          { id: 'f', label: 'Сказать: поздно, {=nm} уже {=own}', then: 'Она уйдёт. {=nm} вырастет и спросит.', do: [['bond', 'm', 'hero', 'enemy', '{hero?отнял|отняла} у меня дитя', 0.8]], to: 'shut', set: { took: 1 }, say: '{m} долго разжимает маленькие пальцы. По одному' }
        ],
        prep(S, c) { c.vg = taleById(S, c.tale).g; },
        def: 'd'
      },
      alone: (S, T) => ({ to: 'shared' })
    },
    father: {
      wait: [2, 6], must: ['n', 'm', 'd'], check: cradleGone, lost: () => ({ to: 'shared' }),
      scene: {
        cast: ['d', 'm'], near: ['d'], follow: true, days: 4,
        title: '{d} чинит изгородь и не сразу понимает, о чём вы',
        why: (S, c) => [cradleWed(S, c, 'd') ? 'в окне у него жена. Она машет вам рукой' : 'живёт {d} один и ест стоя', '«А похож{=fa}?» — спрашивает {d} наконец', 'молоток он при этом держит за железо'],
        prep(S, c) { c.fa = c.f ? 'а' : ''; },
        opts: [
          { id: 'a', label: 'Сказать, что надо жениться', then: 'Он это и сам знает. Он ждал, пока скажут.', need: (S, c, sc) => !S._a.get(sc.cast.d).spouse && !S._a.get(sc.cast.m).spouse, roll: { p: (S, c, sc) => clamp(0.45 + trustOf(S, S._a.get(sc.cast.m), S._a.get(sc.cast.d)) * 0.5, 0.3, 0.85), win: [['wed', 'm', 'd'], ['cradle', 'm'], ['trust', 'm', 'hero', 0.2], ['trust', 'd', 'hero', 0.1]], winTo: 'family', lose: [['trust', 'd', 'hero', -0.1]], loseTo: 'shared', winSay: '{d} кладёт молоток, умывается и идёт к {m.dat}. С полдороги возвращается за шапкой', loseSay: '«Не моё», — говорит {d} и бьёт себя по пальцу' } },
          { id: 'b', label: 'Потребовать зерна на ребёнка: 6 мер', then: 'Тихо, без людей. За тишину он и заплатит.', roll: { p: 0.65, win: [['grain', 'd', 'hero', 6]], winTo: 'shared', winSet: { paid: 1 }, lose: [['bond', 'd', 'hero', 'rival', '{hero?требовал|требовала} с меня зерна за чужие слова', 0.5]], loseTo: 'shared', winSay: 'Мешок {d} приносит ночью и ставит у задней двери. На мешке завязан бантик. {d} просит не спрашивать', loseSay: '«Пусть докажет», — говорит {d}. Доказательство в это время спит' } },
          { id: 'c', label: 'Назвать его при всех', then: 'Справедливо. {m} вас об этом не просила.', do: [['rep', 'd', -0.2], ['rep', 'm', -0.1], ['trust', 'm', 'hero', -0.3], ['bond', 'd', 'hero', 'enemy', '{hero?назвал|назвала} меня отцом при всех', 0.7]], to: 'exposed', say: (S, c) => (cradleWed(S, c, 'd') ? 'Жена {d.gen} слушает до конца. Потом уходит в дом и закрывает ставни. {d} остаётся снаружи' : '{d} стоит красный, {m} — белая. {=nm} спит') },
          { id: 'd', label: 'Дать ему подержать {=nmA} и ничего не требовать', then: 'Если не поможет это, не поможет ничего.', do: [['trust', 'd', 'hero', 0.12], ['trust', 'm', 'hero', 0.1]], to: 'shared', set: { dad2: 1 }, say: '{d} держит {=nmA} на вытянутых руках, как горячий горшок. Вечером он приходит спросить, тёплая ли у вас изба' }
        ],
        def: 'd'
      },
      alone: () => ({ to: 'shared' })
    },
    boat: { // nobody will come
      wait: [60, 120], must: ['n', 'e'], check: cradleGone, lost: (S, T, role) => (role === 'e' ? { to: 'ours' } : { to: 'away' }),
      scene: {
        cast: ['e', 'n'], near: ['e'], days: 4,
        title: '{e} трогает корзину и говорит: «Заморская»',
        why: ['так на острове не плетут', '«В ту ночь был шторм, — говорит {e}. — Я огонь на воде {e?видел|видела}. {e?Думал|Думала}, показалось»', 'за {=nmI} никто не пришёл. И, видно, не придёт'],
        opts: [
          { id: 'a', label: 'Сходить на берег и поискать', then: 'Прошло много приливов. Но море иногда отдаёт.', do: [['tire', 'hero', 0.05]], to: 'ours', set: { fish: 1 }, say: 'На отмели {hero} {you?находит|находите} доску, весло и деревянную рыбку с дыркой для шнурка. Рыбку {you?уносит|уносите} с собой' },
          { id: 'b', label: 'Сжечь корзину: пусть {=nm} будет здешн{=ij}', then: 'Одной тайной меньше. Одним вопросом больше.', to: 'ours', set: { burnt: 1 }, say: 'Корзина горит синим: соль. {=nm} смотрит на огонь и смеётся' },
          { id: 'c', label: 'Спрятать корзину на чердак', then: 'Когда-нибудь придётся доставать.', to: 'ours', set: { basket: 1 }, say: '{hero} {you?уносит|уносите} корзину на чердак и {you?ставит|ставите} так, чтобы не видеть, когда не надо' },
          { id: 'd', label: 'Попросить {e.acc} молчать', then: '{e?Старик промолчит|Старуха промолчит}. Недели две.', do: [['trust', 'e', 'hero', 0.05]], to: 'ours', set: { hush: 1 }, say: '{e} обещает молчать и рассказывает об этом обещании всей деревне' }
        ],
        prep(S, c) { c.ij = c.f ? 'ей' : 'им'; },
        def: 'c'
      },
      alone: () => ({ to: 'ours' })
    }
  },
  ends: {
    returned: { word: 'дитя вернули матери', do: (S, T) => (T.c.home === 'hero' ? [['bio', 'hero', 'child', `Возвращает матери подкидыша по имени ${T.c.nm}`]] : []), say: (S, c) => (c.fed ? 'Осенью {m} присылает шапку. На этот раз — вашего размера' : 'Осенью на дороге видят {m.acc} с {=nmI} на руках. Оба целы, и это уже немало'), mark: cradleMark('returned') },
    moved: { word: 'семья переехала к вам', say: '{m} здоровается с вами первой, а {=nm} — громче всех', mark: cradleMark('moved') },
    shared: { word: 'ребёнок растёт на два дома', do: (S, T) => (T.c.home === 'hero' ? [['bio', 'hero', 'child', `Растит подкидыша: ${T.c.nm}`]] : []), mark: cradleMark('shared') },
    family: { word: 'у подкидыша нашлись и мать, и отец', say: 'Свадьба тихая. {=nm} на ней громче всех', mark: cradleMark('family') },
    shut: { word: 'мать больше не приходит', do: (S, T) => (T.c.home === 'hero' ? [['bio', 'hero', 'child', `Растит подкидыша: ${T.c.nm}`]] : []), mark: cradleMark('shut') },
    exposed: { word: 'всё сказано при всех', mark: cradleMark('exposed') },
    ours: { word: 'чужой ребёнок стал своим', do: (S, T) => (T.c.home === 'hero' ? [['bio', 'hero', 'child', `Растит подкидыша: ${T.c.nm}`]] : [['trust', 'n', 'hero', 0.05]]), say: (S, c) => (cradleHome(c) ? 'К зиме {=nm} отзывается на имя, а вы — на крик' : 'К зиме {=nm} знает двор {n.gen} лучше, чем сама {n}'), mark: cradleMark('ours') },
    died: { word: 'не выжил', heavy: 1, rare: 1, say: 'Корзина стоит пустая. Никто не решается её убрать' },
    away: { word: 'история ушла вместе с людьми', rare: 1 }
  }
});
