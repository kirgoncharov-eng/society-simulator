/* ---------- «Чужая рука»: what a village decides about other villages, decided by the hero who heads it ---------- */
// Played by hand (2026-12-25): the hero had won the place of the chief, and at the turn of the year the chronicle said that
// his village «просит покровительства» of a neighbour and pays it a tribute. Nobody had asked him. In 113 years of such
// chiefs the world had also made his alliances for him and thrown off his lord. The world still chooses the hour
// (62-politics: protection, alliances, union; 42-war: the revolt of a tributary, the yoke after a victory); where the hero
// is the chief it stops there and asks:
//   hand.under — go under a stronger neighbour's hand · hand.more — the lord wants more than was agreed
//   hand.free — stop paying · hand.ally — a union · hand.join — two villages become one · hand.yoke — the beaten
//   hand.over — a small neighbour asks to come under the hero's own hand
// S.hero.hand = { ask: {k,o,g,t}|null, no: {'k:o': tick}, pact: {o,t,due,quiet?,free?}, ward: {village: until} }. Only a hero who decides has it.
const HAND_AGAIN = { under: 720, over: 720, more: 360, free: 540, ally: 1080, join: 1080, yoke: 360 }, HAND_WAIT = 60, HAND_GUARD = 0.35;
const handYear = r => 1 - Math.pow(1 - r, 12), handPart = r => { const p = handYear(r); return p > 0.19 ? 'пятую' : p > 0.155 ? 'шестую' : p > 0.13 ? 'седьмую' : p > 0.11 ? 'восьмую' : 'десятую'; };
// the world has come to a decision of the hero's village: true — it is his, and the world goes on without it
function handAsk(S, k, g, o) {
  const L = S._a.get(g.leader); if (!L || !deciding(S, L)) return false;
  const H = S.hero.hand || (S.hero.hand = {}), no = H.no || (H.no = {}), q = `${k}:${o.id}`;
  if (H.ask || (no[q] || 0) > S.tick || !S._a.get(o.leader)) return true;
  H.ask = { k, o: o.id, g: g.id, t: S.tick }; no[q] = S.tick + HAND_AGAIN[k]; return true;
}
// those whose word he has bought or won come to his gate (42-war): only a pact the hero has made himself
function handGuard(S, B) {
  const W = S.hero && S.hero.hand && S.hero.hand.ward, h = W && (W[B.id] || 0) > S.tick && S.hero.decide && S._a.get(S.hero.id), G = h && h.group && S._g.get(h.group);
  if (G && G !== B && G.home && !G.dead && G.leader === h.id) return defence(S, G) * HAND_GUARD; // he has promised them, and his people come
  const P = S.hero && S.hero.hand && S.hero.hand.pact, g = P && S.hero.decide && S._a.get(S.hero.id); if (!g || g.group !== B.id || P.g !== B.id || (P.until || 0) < S.tick) return 0;
  const o = S._g.get(P.o); return o && o.home && !o.dead && o !== B ? defence(S, o) * HAND_GUARD : 0;
}
function handNow(S, a, k) {
  const H = S.hero.hand, A = H && H.ask; if (!A || A.k !== k) return null;
  const g = S._g.get(A.g), o = S._g.get(A.o), L = o && S._a.get(o.leader);
  if (S.tick - A.t > HAND_WAIT || !g || g.dead || !g.home || g.leader !== a.id || a.group !== g.id || !o || o.dead || !o.home || !L || L.name === a.name) { H.ask = null; return null; }
  return { H, g, o, L, h: S.hostility[key(g.id, o.id)] || 0, t: L.trust[a.id] || 0 };
}
const handFolk = (S, g, a) => g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.age >= 16).map(m => m.id);
const handBase = (S, a, N) => ({ g1: N.g.id, o: N.o.id, on: N.o.name, L: N.L.id, n: N.g.members.length, on2: `${N.o.members.length}`, eat: crownEat(N.g), tt: measN(yardNum(N.g.treasury)), ot: measN(yardNum(N.o.treasury)), oe: crownEat(N.o), folk: handFolk(S, N.g, a), al: allied(S, N.g.id, N.o.id) ? 1 : 0 });
// who is hostile to the village: the worst of the neighbours
const handFoe = (S, g, o) => S.groups.filter(x => x !== g && x !== o && x.home && !x.dead && (S.hostility[key(g.id, x.id)] || 0) > 0.25).sort((x, y) => S.hostility[key(g.id, y.id)] - S.hostility[key(g.id, x.id)] || x.id - y.id)[0];
const handNeed = (S, c) => { const a = S._a.get(S.hero.id), g = S._g.get(c.g1), o = S._g.get(c.o); return !g || g.dead || g.leader !== a.id ? 'вы больше не глава' : !o || o.dead || !o.home ? `«${c.on}» больше нет` : ''; };
const handPrep = S => { if (S.hero.hand) S.hero.hand.ask = null; };
const handDraw = t => (t > 0.3 ? 'верит вам' : t > 0.05 ? 'относится к вам неплохо' : t > -0.1 ? 'знает вас мало' : 'не любит вас');

/* 1. Under a stronger neighbour's hand */
sceneAdd({
  key: 'hand.under', over: true, follow: true, now: true, days: 8, who: 'L',
  when(S, a) {
    const N = handNow(S, a, 'under'); if (!N) return null; const { g, o, L } = N, foe = handFoe(S, g, o), r1 = 0.012, r2 = 0.016, adv = Math.floor(Math.min(12, o.treasury * 0.15));
    const raid = S.tick - (g.raided || -1e9) < 360 * 3, hungry = g.famY >= Math.floor(S.tick / 360) - 2;
    return { ...handBase(S, a, N), why1: raid ? `${yrs(Math.max(1, Math.round((S.tick - g.raided) / 360)))} назад вас уже грабили` : foe ? `«${foe.name}» смотрят на вас зло, а вас всего ${g.members.length}` : hungry ? 'недавно у вас голодали, и соседи это видели' : `вас всего ${g.members.length}, и соседи это знают`,
      part1: handPart(r1), part2: handPart(r2), v1: fmtM(yardNum(g.treasury * handYear(r1))), adv, advt: fmtM(adv), p: clamp(0.3 + 0.6 * N.t + (allied(S, g.id, o.id) ? 0.2 : 0) + (a.rep || 0) * 0.5, 0.1, 0.85), draw: handDraw(N.t) };
  },
  roles: { hero: 'hero', L: (S, c) => c.L }, near: [], need: handNeed, prep: handPrep,
  title: '{L} из «{=on}» приезжает с предложением: «Вы мне дань, я вам защиту»',
  why: [(S, c) => c.why1, 'в «{=on}» {=oe}, у вас {=n}', (S, c) => (c.al ? 'вы и так союзники, но {L} говорит, что времена стали другие' : 'раньше «{=on}» ничего от вас не просили'), '{L} {=draw}'],
  opts: [
    { id: 'a', label: 'Согласиться платить', then: 'Каждый год придётся отдавать {=part1} часть общего запаса, сейчас это {=v1}. Зато нападут на вас — придут и люди {L.gen}.',
      do: [['trust', 'L', 'hero', 0.15], ['hand', 'under', 0.012]],
      say: '{hero} и {L} {you?ломают|ломаете} один хлеб на двоих. {L?Ему|Ей} достаётся больше. «Привыкайте», — говорит {L}' },
    { id: 'b', label: 'Согласиться, но взять {=advt} сейчас', then: 'Зерно привезут сразу. Но отдавать придётся больше: {=part2} часть запаса в год.', need: (S, c) => c.adv >= 3 && c.adv > S._g.get(c.g1).treasury * 0.06,
      do: [['hand', 'adv'], ['hand', 'under', 0.016]],
      say: '{L} долго считает на пальцах и соглашается. Возы приходят к вечеру. Старики щупают чужое зерно и говорят, что своё было суше' },
    { id: 'c', label: (S, c) => (c.al ? 'Напомнить: союзники дани не платят' : 'Предложить союз на равных'), then: 'Согласится — три года будет приходить на помощь даром. Обидится — уедет ни с чем и запомнит.',
      roll: { or: ['согласится', 'обидится'], p: (S, c) => c.p, win: [['hand', 'equal'], ['trust', 'L', 'hero', 0.1]], lose: [['trust', 'L', 'hero', -0.15], ['hostile', '=g1', '=o', 0.2]],
        winSay: '«Наглость, — говорит {L} и вдруг смеётся. — Ладно. Но хлеб к столу везёте вы»', loseSay: '«На равных? — {L} оглядывает ваши дворы и считает их вслух. Считать недолго. — Ну, зовите, когда придут»' } },
    { id: 'd', label: 'Отказать: справимся сами', then: 'Дани не будет, помощи тоже. Людям понравится, {L.dat} нет.', do: [['trust', 'L', 'hero', -0.05], ['trustAll', '=folk', 'hero', 0.04]],
      say: '{L} пожимает плечами и садится в сани. Мальчишки бегут следом до самого леса и кричат то, чего {hero} {you?не слышал|не слышали}' }
  ],
  def: 'd'
});

/* 2. The lord wants more than was agreed */
sceneAdd({
  key: 'hand.more', follow: true, days: 10, who: 'L',
  when(S, a) {
    const H = S.hero.hand, P = H && H.pact; if (!P || P.quiet || !P.rate || S.tick < P.due) return null;
    const g = S._g.get(P.g), o = S._g.get(P.o), L = o && S._a.get(o.leader);
    if (!g || g.dead || g.leader !== a.id || g.lord !== P.o || !o || o.dead || !o.home || !L || L.name === a.name) { if (g && g.lord !== P.o) P.rate = 0; return null; }
    if (g.treasury < 8) return null;
    const v = Math.round(clamp(g.treasury * 0.12, 3, 12)), w = S.wars.find(x => x.att === o.id || x.def === o.id), poor = o.treasury < o.members.length * 3, N = { g, o, L, t: L.trust[a.id] || 0 };
    return { ...handBase(S, a, N), v, vt: fmtM(v), need1: w ? 'у них война, и воинов надо кормить' : poor ? 'у них самих в амбаре пусто' : 'своего зерна у них хватает', fair: w || poor ? 1 : 0, p: clamp(0.35 + 0.5 * (L.trust[a.id] || 0) + (w || poor ? -0.1 : 0.15) + (a.rep || 0) * 0.5, 0.1, 0.85), draw: handDraw(N.t) };
  },
  roles: { hero: 'hero', L: (S, c) => c.L }, near: [], need: handNeed, prep(S) { S.hero.hand.pact.due = S.tick + 540; },
  title: '{L} присылает за данью и просит сверху ещё {=vt}',
  why: ['о таком вы не договаривались', (S, c) => c.need1, 'у вас в общем запасе {=tt} на {=eat}', '{L} {=draw}'],
  opts: [
    { id: 'a', label: 'Отдать {=vt} из общего запаса', then: 'Ссоры не будет. Люди увидят, что вы отдаёте чужим их хлеб.', do: [['hand', 'pay'], ['trust', 'L', 'hero', 0.12], ['trustAll', '=folk', 'hero', -0.05]],
      say: 'Мешки грузят молча. Посланный {L.gen} просит расписаться: две чёрточки, как всегда. Чёрточек теперь три' },
    { id: 'b', label: 'Отдать {=vt} из своего зерна', then: 'Общий хлеб останется деревне, и люди это запомнят.', need: (S, c, sc, a) => a.wealth >= c.v + 2, do: [['grain', 'hero', 'L', '=v'], ['trust', 'L', 'hero', 0.12], ['trustAll', '=folk', 'hero', 0.1]],
      say: '{hero} {you?выносит|выносите} мешки из своего дома. Соседи делают вид, что чинят забор. Забора там нет' },
    { id: 'c', label: 'Напомнить, о чём был уговор', then: 'Послушает — больше просить не станет. Нет — запомнит вам этот разговор.',
      roll: { or: ['послушает', 'обидится'], p: (S, c) => c.p, win: [['hand', 'quiet'], ['trustAll', '=folk', 'hero', 0.08]], lose: [['trust', 'L', 'hero', -0.2], ['hostile', '=g1', '=o', 0.25]],
        winSay: 'Посланный возвращается без зерна, а через неделю приезжает снова: {L} велит передать, что уговор есть уговор. На всякий случай он пересчитывает ваших мужчин ещё раз', loseSay: '«Уговор, — повторяет {L}, когда {L?ему|ей} передают ваши слова. — А кто его стережёт, уговор-то?»' } },
    { id: 'd', label: 'Не дать и дань больше не платить', then: 'Весь хлеб останется у вас. {L} станет врагом и может прийти с войском.', do: [['bond', 'L', 'hero', 'enemy', '{hero?отказался|отказалась|отказались} платить дань', 0.7], ['hand', 'free'], ['trustAll', '=folk', 'hero', 0.1]],
      say: 'Посланный уезжает с пустыми санями. На повороте он останавливается и долго смотрит, где у вас ворота' }
  ],
  def: 'a'
});

/* 3. Stop paying */
sceneAdd({
  key: 'hand.free', over: true, follow: true, days: 10, who: 'L',
  when(S, a) {
    const N = handNow(S, a, 'free'); if (!N) return null; const { g, o, L } = N; if (g.lord !== o.id) { N.H.ask = null; return null; }
    const mine = defence(S, g), theirs = defence(S, o), busy = S.wars.some(w => w.att === o.id || w.def === o.id), r = Math.min(g.tribRate || 0.02, 0.02);
    return { ...handBase(S, a, N), part: handPart(r), v: fmtM(yardNum(g.treasury * handYear(r))), hour: busy ? 'в «{=on}» сейчас война, и им не до вас' : S.tick - (o.since || 0) < 720 ? 'в «{=on}» недавно сменился вождь' : S.tick - (o.lostT || -1e9) < 720 ? '«{=on}» недавно проиграли войну' : o.legit < 0.35 ? 'в «{=on}» своего вождя слушают плохо' : mine > theirs * 1.1 ? 'за последние годы вы окрепли' : 'люди всё чаще спрашивают, за что вы платите',
      force: mine > theirs * 1.1 ? 'сил у вас теперь больше, чем у них' : mine > theirs * 0.75 ? 'силы почти равны' : 'в открытом бою они сильнее вас', p: clamp(0.25 + 0.6 * N.t + (mine > theirs ? 0.2 : 0) + (a.rep || 0) * 0.5, 0.08, 0.85), draw: handDraw(N.t) };
  },
  roles: { hero: 'hero', L: (S, c) => c.L }, near: [], need: (S, c, sc) => handNeed(S, c, sc) || (S._g.get(c.g1).lord !== c.o ? 'дани уже нет' : ''), prep: handPrep,
  title: 'Удобный час перестать платить дань «{=on}»',
  why: [(S, c) => c.hour, (S, c) => c.force, 'в год вы отдаёте {=part} часть общего запаса, сейчас это {=v}', '{L} {=draw}'],
  opts: [
    { id: 'a', label: 'Перестать платить', then: 'Весь хлеб останется у вас. {L} станет врагом и может прийти с войском.', do: [['bond', 'L', 'hero', 'enemy', '{hero?отказался|отказалась|отказались} платить дань', 0.7], ['hand', 'free'], ['trustAll', '=folk', 'hero', 0.12]],
      say: 'Посланный из «{=on}» стоит у пустых саней до полудня. Потом кто-то выносит ему одно зёрнышко на блюде. Это была не ваша мысль, но смеются все' },
    { id: 'b', label: 'Попросить {L.acc} отпустить вас миром', then: 'Согласится — дань кончится, и вы станете союзниками. Нет — будете платить и дальше, а {L} насторожится.',
      roll: { or: ['отпустит', 'не отпустит'], p: (S, c) => c.p, win: [['hand', 'part'], ['trust', 'L', 'hero', 0.1], ['trustAll', '=folk', 'hero', 0.12]], lose: [['trust', 'L', 'hero', -0.12]],
        winSay: '«Я ждал{L?|а}, когда вы спросите, — говорит {L}. — Другие сразу хватались за топор». Последний воз дани съедают вместе', loseSay: '{L} слушает до конца и спрашивает, хорош ли у вас нынче урожай. На следующий день об урожае спрашивает и посланный' } },
    { id: 'c', label: 'Платить дальше', then: 'Всё останется как есть. Люди поворчат.', do: [['trustAll', '=folk', 'hero', -0.03]],
      say: 'Сани уходят полными. {hero} {you?стоит|стоите} на дороге, пока они не скроются, и {you?говорит|говорите} всем, что это в последний раз. В прошлый раз было так же' }
  ],
  def: 'c'
});

/* 4. A union */
sceneAdd({
  key: 'hand.ally', over: true, follow: true, days: 10, who: 'L',
  when(S, a) {
    const N = handNow(S, a, 'ally'); if (!N) return null; const { g, o } = N; if (allied(S, g.id, o.id)) { N.H.ask = null; return null; }
    const foe = S.groups.filter(x => x !== g && x !== o && x.home && !x.dead && !allied(S, x.id, o.id) && (S.hostility[key(o.id, x.id)] || 0) > 0.35).sort((x, y) => S.hostility[key(o.id, y.id)] - S.hostility[key(o.id, x.id)] || x.id - y.id)[0], v = Math.round(clamp(g.members.length * 0.6, 3, 10));
    return { ...handBase(S, a, N), foe: foe ? foe.id : 0, fn: foe ? foe.name : '', v, vt: fmtM(v), draw: handDraw(N.t) };
  },
  roles: { hero: 'hero', L: (S, c) => c.L }, near: [], need: (S, c, sc) => handNeed(S, c, sc) || (allied(S, c.g1, c.o) ? 'вы уже союзники' : ''), prep: handPrep,
  title: '{L} из «{=on}» предлагает союз',
  why: ['в «{=on}» {=oe}, у вас {=n}', '{L} {=draw}', (S, c) => (c.foe ? '«{=on}» в ссоре с «{=fn}»' : 'врагов у «{=on}» сейчас нет')],
  opts: [
    { id: 'a', label: 'Согласиться', then: (S, c) => 'Друг на друга вы больше не нападёте, торговать станет проще.' + (c.foe ? ' Но «{=fn}» решат, что вы теперь против них.' : ''),
      do: [['hand', 'ally'], ['trust', 'L', 'hero', 0.08]], say: 'Жмут руки, меняются ножами. Нож {L.gen} оказывается тупым, ваш, если честно, тоже' },
    { id: 'b', label: 'Согласиться и накрыть общий стол: {=vt} из общего запаса', then: (S, c) => 'Союз будет крепче: три года «{=on}» будут приходить вам на помощь.' + (c.foe ? ' Но «{=fn}» решат, что вы теперь против них.' : ''), need: (S, c) => S._g.get(c.g1).treasury >= c.v + 4,
      do: [['hand', 'table'], ['hand', 'ally'], ['trust', 'L', 'hero', 0.25], ['trustAll', '=folk', 'hero', 0.05]], say: 'Сидят до утра. К рассвету две деревни знают друг о друге всё, что стоило бы скрывать, и потому союз получается прочный' },
    { id: 'c', label: 'Отказать', then: 'Вы никому ничего не будете должны. {L} обидится.', do: [['trust', 'L', 'hero', -0.15]], say: '«Как знаете, — говорит {L}. — Мимо нас всё равно ездить будете». Ездить и правда больше негде' }
  ],
  def: 'c'
});

/* 5. Two villages become one */
sceneAdd({
  key: 'hand.join', over: true, follow: true, days: 10, who: 'L',
  when(S, a) {
    const N = handNow(S, a, 'join'); if (!N) return null; const { g, o } = N, up = g.members.length > o.members.length ? 1 : 0;
    const grown = o.members.filter(id => S._a.get(id) && S._a.get(id).age >= 16).length, beds = g.houses.length * 5;
    return { ...handBase(S, a, N), up, grown, richer: o.treasury / o.members.length > g.treasury / g.members.length ? 1 : 0, sum: g.members.length + o.members.length, roofs: up ? `домов у вас ${g.houses.length}, а людей станет ${g.members.length + o.members.length}` : '', tight: g.members.length + o.members.length > beds ? 1 : 0, both: measN(yardNum(o.treasury)), draw: handDraw(N.t), theirs: o.members.slice() };
  },
  roles: { hero: 'hero', L: (S, c) => c.L }, near: [], need: handNeed, prep: handPrep,
  title: (S, c) => (c.up ? 'Вся деревня «{=on}» просится к вам жить' : '{L} зовёт вашу деревню перебраться в «{=on}», всех сразу'),
  why: [(S, c) => (c.up ? 'их {=on2}, взрослых {=grown}; {L} готов{L?|а} больше не быть вождём' : 'вас {=n}, их {=on2}'), (S, c) => (c.up ? 'с собой они привезут {=both}' : 'общий запас у них {=ot}, у вас {=tt}'), (S, c) => c.roofs, '{L} {=draw}'],
  opts: [
    { id: 'a', label: (S, c) => (c.up ? 'Принять всех' : 'Перебраться к ним'), then: (S, c) => (c.up ? 'Рук и зерна станет больше, едоков тоже. Первую зиму кому-то придётся тесниться.' : (c.richer ? 'Там сытнее, и людей больше.' : 'Там больше людей, и чужие туда не сунутся.') + ' Но вашей деревни больше не будет, и вождём вы не будете.'),
      do: (S, c) => (c.up ? [['trust', 'L', 'hero', 0.2], ['trustAll', '=theirs', 'hero', 0.12], ['hand', 'join']] : [['trust', 'L', 'hero', 0.2], ['hand', 'join']]),
      say: (S, c) => (c.up ? 'Они приходят длинной цепочкой, с курами, с дверями, снятыми с петель, и с одной кошкой на всех. Кошка первой выбирает себе дом' : 'Уходят утром. {hero} {you?идёт|идёте} последн{hero?им|ей|ими} и {you?закрывает|закрываете} калитку, хотя закрывать её больше не от кого') },
    { id: 'c', label: 'Отказать', then: (S, c) => (c.up ? 'Останетесь, как были, без лишних ртов. {L} обидится.' : 'Деревня останется вашей. {L} обидится, но поймёт.'), do: (S, c) => (c.up ? [['trust', 'L', 'hero', -0.15]] : [['trust', 'L', 'hero', -0.06], ['trustAll', '=folk', 'hero', 0.03]]),
      say: (S, c) => (c.up ? '«Мы бы спали и в сарае», — говорит {L}. Сарай у вас как раз есть, и оба об этом знаете' : '«Маленькие деревни так и пропадают, — говорит {L}, — от гордости». Дома {hero} {you?считает|считаете} дымы над крышами: все на месте') }
  ],
  def: 'c'
});

/* 6. A small neighbour asks to come under his hand */
sceneAdd({
  key: 'hand.over', over: true, follow: true, days: 10, who: 'L',
  when(S, a) {
    const N = handNow(S, a, 'over'); if (!N) return null; const { g, o } = N; if (o.lord) { N.H.ask = null; return null; }
    const foe = handFoe(S, o, g), raid = S.tick - (o.raided || -1e9) < 360 * 3, hungry = o.treasury < o.members.length * 2, v = Math.round(clamp(Math.min(g.treasury * 0.1, o.members.length * 1.5), 2, 12));
    return { ...handBase(S, a, N), v, vt: fmtM(v), yr: fmtM(yardNum(o.treasury * handYear(0.012))), foe: foe ? foe.id : 0, fn: foe ? foe.name : '', few: g.treasury >= v + g.members.length * 2 && o.treasury < o.members.length * 5 ? 1 : 0, // a full barn needs no gift
     
      why1: raid ? 'недавно их ограбили' : hungry ? `в их амбаре ${measN(yardNum(o.treasury))} на ${crownEat(o)}` : foe ? `«${foe.name}» давно смотрят на них зло` : 'соседи им грозят, а своих сил мало' };
  },
  roles: { hero: 'hero', L: (S, c) => c.L }, near: [], need: (S, c, sc) => handNeed(S, c, sc) || (S._g.get(c.o).lord ? 'они уже пошли под чужую руку' : ''), prep: handPrep,
  title: '{L} из «{=on}» просит: «Возьмите нас под свою руку»',
  why: [(S, c) => c.why1, 'в «{=on}» {=oe}, у вас {=n}', (S, c) => (c.al ? 'вы и так союзники' : 'раньше они жили сами по себе')],
  opts: [
    { id: 'a', label: 'Взять под руку за дань', then: (S, c) => `Каждый год они будут отдавать вам седьмую часть запаса, сейчас это ${c.yr}. Нападут на них — ваши люди пойдут защищать.${c.foe ? ` «${c.fn}» это не понравится.` : ''}`,
      do: [['hand', 'over', 0.012], ['trust', 'L', 'hero', 0.1], ['trustAll', '=folk', 'hero', 0.03]],
      say: '{L} снимает шапку. {hero} {you?просит|просите} надеть обратно. Так и стоят: один не знает, можно ли, другой не знает, зачем' },
    { id: 'b', label: 'Защищать без дани, как союзников', then: (S, c) => `Зерна вы не получите, зато получите друга.${c.foe ? ` «${c.fn}» это не понравится.` : ''}`,
      do: [['hand', 'shield'], ['trust', 'L', 'hero', 0.3], ['trustAll', '=folk', 'hero', -0.03]],
      say: '«Даром?» — переспрашивает {L} и смотрит по сторонам: кто смеётся. Никто не смеётся. Дома {hero.dat} скажут, что даром бывает только снег' },
    { id: 'c', label: 'Дать {=vt} зерна и отпустить', then: 'Зиму они проживут. Дальше пусть справляются сами.', need: (S, c) => c.few, do: [['hand', 'alms'], ['trust', 'L', 'hero', 0.15]],
      say: '{L} грузит мешки и ни разу не говорит «спасибо». Говорит уже от ворот, громко, чтобы слышали все' },
    { id: 'd', label: 'Отказать', then: 'Чужие беды останутся чужими. {L} пойдёт просить у других.', do: [['trust', 'L', 'hero', -0.1]],
      say: '«Понятно», — говорит {L}. Уходит {L?он|она} не в ту сторону, откуда {L?пришёл|пришла}: там тоже живут соседи' }
  ],
  def: 'd'
});

/* 7. The beaten */
sceneAdd({
  key: 'hand.yoke', over: true, follow: true, now: true, days: 8, who: 'L',
  when(S, a) {
    const N = handNow(S, a, 'yoke'); if (!N) return null; const { g, o } = N; if (o.lord) { N.H.ask = null; return null; }
    const v = Math.round(clamp(o.treasury * 0.3, 2, 20)), back = Math.round(clamp(g.treasury * 0.15, 2, 12));
    return { ...handBase(S, a, N), v, vt: fmtM(v), back, bt: fmtM(back), yr: fmtM(yardNum(o.treasury * handYear(0.02))), all: o.members.slice(), few: o.treasury >= 6 ? 1 : 0, thin: (o.treasury - v) / o.members.length < 5 ? 1 : 0 };
  },
  roles: { hero: 'hero', L: (S, c) => c.L }, near: [], need: (S, c, sc) => handNeed(S, c, sc) || (S._g.get(c.o).lord ? 'они уже платят дань другим' : ''), prep: handPrep,
  title: '«{=on}» разбиты. Что с ними делать дальше?',
  why: ['в «{=on}» осталось {=ot} на {=oe}', '{L} стоит у ворот и ждёт', 'три года между вами перемирие'],
  opts: [
    { id: 'a', label: 'Обложить данью', then: 'Пятая часть их запаса каждый год ваша, сейчас это {=yr}. Они будут ждать дня, когда вы ослабеете.', do: [['hand', 'yoke'], ['bond', 'L', 'hero', 'enemy', '{hero?обложил|обложила|обложили} нас данью', 0.8], ['trustAll', '=folk', 'hero', 0.05]],
      say: '{L} выслушивает и спрашивает только, привозить самим или вы пришлёте. «Привозить», — {you?говорит|говорите} {hero}, и это оказывается обиднее всего' },
    { id: 'b', label: 'Забрать ещё {=vt} и уйти', then: (S, c) => 'Зерно будет сразу. ' + (c.thin ? 'Зимой у них станет голодно, и вас будут помнить.' : 'Такого не забывают: вражда станет злее.'), need: (S, c) => c.few, do: [['hand', 'loot'], ['trustAll', '=all', 'hero', -0.15], ['trustAll', '=folk', 'hero', 0.03]],
      say: 'Выносят всё, что нашли, и то, что нашли потом. Старуха отдаёт мешок сама и говорит спасибо. От этого «спасибо» обратно идут молча' },
    { id: 'c', label: 'Вернуть {=bt} и помириться', then: 'Враг станет соседом. Ваши воины не поймут, за что дрались.', need: (S, c) => S._g.get(c.g1).treasury >= c.back + 4, do: [['hand', 'peace'], ['mend', 'L', 'hero', '{hero?вернул|вернула|вернули} хлеб после битвы'], ['trust', 'L', 'hero', 0.2], ['trustAll', '=folk', 'hero', -0.05]],
      say: '{L} пересчитывает мешки дважды: ищет подвох. Подвоха нет. «Тогда заходите», — говорит {L?он|она} и сам{L?|а} удивляется' },
    { id: 'd', label: 'Уйти с тем, что взяли', then: 'Дани не будет, новой обиды тоже.', do: [], say: 'Воины уходят тем же путём. {L} смотрит вслед и считает, сколько вас. {L?Ему|Ей} это пригодится' }
  ],
  def: 'd'
});

function handDo(S, sc, mode, x) {
  const c = sc.c, a = S._a.get(S.hero.id), g = S._g.get(c.g1), o = S._g.get(c.o), H = S.hero.hand || (S.hero.hand = {}); if (!a || !g || !o) return;
  const L = S._a.get(o.leader), k = key(g.id, o.id), pact = p => { H.pact = { o: o.id, g: g.id, t: S.tick, ...p }; };
  const say = (type, text, why, by) => { const e = log(S, type, text, g.home.x, g.home.y, (by || o).hue, { why, who: [a.id, L && L.id].filter(Boolean), gs: [g.id, o.id] }); instMark(S, g, e.id); instMark(S, o, e.id); return e; };
  if (mode === 'under') { g.lord = o.id; g.tribRate = x; pact({ rate: x, until: S.tick + 360 * 10, due: S.tick + 240 }); say('state', `«${g.name}» идёт под руку «${o.name}» и будет платить дань`, `Так решает ${a.name}: деревня маленькая, а «${o.name}» обещают прийти, если на неё нападут.`); for (const h of lineHeads(S, g)) bio(S, h, 'tribute', `«${g.name}» уходит под руку «${o.name}» и платит ей дань за защиту`); }
  else if (mode === 'adv') { const v = Math.min(c.adv, o.treasury); o.treasury -= v; g.treasury += v; }
  else if (mode === 'equal') { if (!allied(S, g.id, o.id)) handUnion(S, g, o, a, L, say); pact({ until: S.tick + 1080 }); }
  else if (mode === 'pay') { const v = Math.min(c.v, g.treasury); g.treasury -= v; o.treasury += v; }
  else if (mode === 'quiet') { if (H.pact) H.pact.quiet = 1; }
  else if (mode === 'free') { g.lord = null; S.stats.revolts++; S.hostility[k] = 1.2; S.alliances = S.alliances.filter(q => !(q.a === g.id && q.b === o.id || q.a === o.id && q.b === g.id)); delete H.pact; const e = say('revolt', `«${g.name}» перестаёт платить дань «${o.name}»`, `Так решает ${a.name}. ${L ? L.name : 'Вождь'} обещает это запомнить.`, g); taleAside(S, `hand:free:${S.tick}`, () => fortRevolt(S, g, o, e.id)); }
  else if (mode === 'part') { g.lord = null; S.hostility[k] = 0; if (!allied(S, g.id, o.id)) handUnion(S, g, o, a, L, say); delete H.pact; }
  else if (mode === 'ally') { handUnion(S, g, o, a, L, say); if (c.foe) S.hostility[key(g.id, c.foe)] = Math.min(1.5, (S.hostility[key(g.id, c.foe)] || 0) + 0.25); }
  else if (mode === 'table') { const v = Math.min(c.v, g.treasury); g.treasury -= v; pact({ until: S.tick + 1080 }); }
  else if (mode === 'join') taleAside(S, `hand:join:${S.tick}`, () => { const [big, sm] = c.up ? [g, o] : [o, g]; if (!allied(S, g.id, o.id)) S.alliances.push({ a: g.id, b: o.id, since: S.tick }); merge(S, big, sm); });
  else if (mode === 'over' || mode === 'shield') {
    (H.ward || (H.ward = {}))[o.id] = S.tick + 360 * 10; if (c.foe) S.hostility[key(g.id, c.foe)] = Math.min(1.5, (S.hostility[key(g.id, c.foe)] || 0) + 0.2);
    if (mode === 'over') { o.lord = g.id; o.tribRate = x; say('state', `«${o.name}» идёт под руку «${g.name}» и будет платить дань`, `Так просит ${L ? L.name : 'их вождь'}, и ${a.name} соглашается: «${g.name}» обещают прийти на помощь, если на «${o.name}» нападут.`); }
    else if (!allied(S, g.id, o.id)) handUnion(S, g, o, a, L, say);
  }
  else if (mode === 'alms') { const v = Math.min(c.v, g.treasury); g.treasury -= v; o.treasury += v; }
  else if (mode === 'yoke') { o.lord = g.id; o.tribRate = 0.02; S.stats.conquests++; say('conquest', `«${o.name}» становится данником «${g.name}»`, `Так решает ${a.name} после победы. Теперь «${o.name}» каждый год отдаёт пятую часть общего запаса.`, g); if (L) for (const h of lineHeads(S, o)) bio(S, h, 'tribute', `«${o.name}» платит дань «${g.name}»: часть урожая семьи уходит победителям`); }
  else if (mode === 'loot') { const v = Math.min(c.v, o.treasury); o.treasury -= v; g.treasury += v; S.hostility[k] = Math.min(1.5, (S.hostility[k] || 0) + 0.4); }
  else if (mode === 'peace') { const v = Math.min(c.back, g.treasury); g.treasury -= v; o.treasury += v; S.hostility[k] = 0.1; }
}
function handUnion(S, g, o, a, L, say) {
  S.alliances.push({ a: g.id, b: o.id, since: S.tick }); S.hostility[key(g.id, o.id)] = Math.min(0.1, S.hostility[key(g.id, o.id)] || 0);
  say('alliance', `«${g.name}» и «${o.name}» заключают союз`, `Договорились ${a.name} и ${L ? L.name : 'вождь соседей'}. Союзники не воюют и помогают друг другу в стычках.`, g);
}
function handGives(S, sc, e, add) {
  const c = sc.c, m = e[1];
  if (m === 'under') add('дань каждый месяц', 'pay'); else if (m === 'adv') add(`в общий запас +${c.advt}`, 'gain'); else if (m === 'equal') add('три года помощи даром', 'good');
  else if (m === 'pay' || m === 'table') add(`из общего запаса −${c.vt}`, 'pay'); else if (m === 'quiet') add('сверх дани просить перестанут', 'good'); else if (m === 'free') { add('дани больше не будет', 'gain'); add('могут прийти войной', 'bad'); }
  else if (m === 'part') { add('дани больше не будет', 'gain'); add('вы станете союзниками', 'good'); } else if (m === 'ally') { add('вы станете союзниками', 'good'); if (c.foe) add(`«${c.fn}» разозлятся`, 'bad'); }
  else if (m === 'join') { if (c.up) add(`+${c.on2} ${pl(+c.on2, 'человек', 'человека', 'человек')} в деревне`, 'gain'); else { add('вашей деревни не станет', 'pay'); add('вы больше не будете вождём', 'pay'); } }
  else if (m === 'over') { add('дань с соседей каждый год', 'gain'); add('вы обязаны их защищать', 'pay'); if (c.foe) add(`«${c.fn}» разозлятся`, 'bad'); } else if (m === 'shield') { if (!c.al) add('вы станете союзниками', 'good'); add('вы обязаны их защищать', 'pay'); if (c.foe) add(`«${c.fn}» разозлятся`, 'bad'); } else if (m === 'alms') add(`из общего запаса −${c.vt}`, 'pay');
  else if (m === 'yoke') add('дань с соседей каждый год', 'gain'); else if (m === 'loot') { add(`в общий запас +${c.vt}`, 'gain'); add('деревни станут враждебнее', 'bad'); } else if (m === 'peace') { add(`из общего запаса −${c.bt}`, 'pay'); add('вражда между деревнями утихнет', 'good'); }
}
// for the checks: the hour of a scene, set by hand
function handStage(S, k, oid) { const a = S._a.get(S.hero.id), g = S._g.get(a.group), o = S._g.get(oid); S.hero.hand = {}; if (k === 'more') { g.lord = o.id; g.tribRate = 0.012; S.hero.hand.pact = { o: o.id, g: g.id, t: S.tick, rate: 0.012, until: S.tick + 3600, due: S.tick }; return true; } if (k === 'free') { g.lord = o.id; g.tribRate = 0.012; } return handAsk(S, k, g, o); }
