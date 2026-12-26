/* ---------- «Голодная зима»: the rain, the store, the bowl, and what comes to the chief's door till the ice goes (58-hungry) ---------- */
// ['hungry', mode, x] — the doors below (hgrDo); what each does with the bread and with people's strength is on its button
// (hgrGives): so many measures, so many days. Nothing here is a lesson: every answer costs somebody something.
const HGR_DECK = {};
const hgrNeed = (S, c) => { const C = hgrOf(S), a = S._a.get(S.hero.id), g = C && S._g.get(C.g); return !C || C.st === 'end' ? 'зима уже позади' : !g || g.dead || g.leader !== a.id ? 'вы больше не глава' : c.q != null && !(S._g.get(c.q) || {}).home ? 'той деревни больше нет' : ''; };
const hgrUnit = (S, C) => hgrEaters(S, S._g.get(C.g)).reduce((s, e) => s + e.need, 0); // what the village eats a day, full bowls
const hgrSafe = (S, C) => { const A = hgrAhead(S, C); return A.ok && !A.die && A.lie < 2; };
const hgrIce = (w, o) => (S, c) => (c.ice ? w : o); // the snow lies from the turn of the year; the first weeks of hunger are still autumn, and the river runs
const hgrV = v => Math.max(1, Math.round(v));
const hgrFolk = (S, g, a) => g.members.map(id => S._a.get(id)).filter(m => m && m !== a);
const HGR_ORPH = { genitive: ['мальчика-сироты', 'девочки-сироты'], dative: ['мальчику-сироте', 'девочке-сироте'], accusative: ['мальчика-сироту', 'девочку-сироту'], instrumental: ['мальчиком-сиротой', 'девочкой-сиротой'] };
const HGR_KID = { genitive: ['сына', 'дочери'], dative: ['сыну', 'дочери'], accusative: ['сына', 'дочь'], instrumental: ['сыном', 'дочерью'] };
const hgrCase = (S, e, cs) => { if (e.p) return cs ? nameCase(e.p, cs) : e.p.name; const w = hgrWho(S, e), k = e.q; if (!cs) return w.name; if (k.name) return nameCase({ name: k.name, sex: k.sex }, cs); const p = S._a.get(k.mo) || S._a.get(k.fa); return p ? `${HGR_KID[cs][w.f ? 1 : 0]} ${nameCase(p, 'genitive')}` : HGR_ORPH[cs][w.f ? 1 : 0]; };
function hgrBase(S, a, C) {
  const g = S._g.get(C.g), E = hgrEaters(S, g), A = C.st === 'on' ? hgrAhead(S, C) : null, food = yardNum(hgrFood(S, C)), left = Math.max(0, C.warm - S.tick);
  return { ice: seasonOf(S.tick, S.climate) === 0 ? 1 : 0, sam: a.sex === 'f' ? 'самой' : 'самому', odn: a.sex === 'f' ? 'одной' : 'одному', g1: g.id, n: E.length + (C.guests || 0), eat: hgrHeads(E.length + (C.guests || 0)), food: measN(food), left: hgrDays(left), lf: left, folk: hgrFolk(S, g, a).map(m => m.id), store: g.granary ? 'амбар' : 'кладовую', storeP: g.granary ? 'амбаре' : 'общей кладовой', storeG: g.granary ? 'амбара' : 'кладовой',
    line: A ? A.ok ? A.die ? `хлеба ${measN(food)}, до тепла хватит, но от такой миски ${hgrFall(A.die, 0)}` : `хлеба ${measN(food)}, до тепла должно хватить` : `хлеба ${measN(food)}: это на ${hgrDays(A.days)}, а тепло через ${hgrDays(left)}` : '' };
}
// every scene of the winter is his own great trouble, one after another; a turn is over with its answer
function hgrScene(key, def) {
  const end = o => ({ ...o, ...(typeof o.do === 'function' ? { do: (S, c, sc, a) => o.do(S, c, sc, a).concat([['hungry', 'next']]) } : o.roll ? { do: o.do, roll: { ...o.roll, win: (o.roll.win || []).concat([['hungry', 'next']]), lose: (o.roll.lose || []).concat([['hungry', 'next']]) } } : { do: (o.do || []).concat([['hungry', 'next']]) }) });
  if (def.deck) HGR_DECK[key] = def.deck;
  sceneAdd({ key: `hungry.${key}`, over: true, follow: true, now: true, days: 8, need: hgrNeed, ...def, ...(def.deck && { opts: def.opts.map(end),
    when(S, a) { const C = hgrOf(S), g = C && S._g.get(C.g); if (!C || C.st !== 'on' || C.turn !== key || !g || g.leader !== a.id) return null; const c = def.deck.can(S, C, a, g); if (!c) { C.turn = null; C.at = S.tick + 1; C.done[key] = (C.done[key] || 0) + 1; return null; } return { ...hgrBase(S, a, C), ...c }; } }) });
}

/* 1. The rain */
const HGR_GOODS = [['cloth', 'полотно', 3, ['кусок полотна', 'куска полотна', 'кусков полотна']], ['tools', 'орудия', 3, ['каменный топор', 'каменных топора', 'каменных топоров']], ['wood', 'брёвна', 12, ['бревно', 'бревна', 'брёвен']], ['salt', 'соль', 3, ['мера соли', 'меры соли', 'мер соли']]];
const hgrGoods = g => HGR_GOODS.filter(([k, , n]) => (k === 'tools' ? stoneToolsOf(g) : g[k] || 0) >= n * 1.3).map(([k, w, n, f]) => ({ k, w, n, t: `${n} ${pl(n, ...f)}` }))[0] || null;
// a neighbour one can go to in winter: near, no enemy, and with bread to spare
const hgrTo = (S, C, g, per) => S.groups.filter(q => q !== g && q.home && !q.dead && !q.monastery && S._a.has(q.leader) && Math.hypot(q.home.x - g.home.x, q.home.y - g.home.y) <= 520 && reach(S, g.home.x, g.home.y, q.home.x, q.home.y) && (S.hostility[key(g.id, q.id)] || 0) < 0.6 && q.treasury / q.members.length > per).sort((x, y) => y.treasury / y.members.length - x.treasury / x.members.length || x.id - y.id)[0] || null;
hgrScene('rain', {
  who: 'W',
  when(S, a) {
    const C = hgrOf(S), g = C && S._g.get(C.g); if (!C || C.st !== 'rain' || C.step !== 'rain') return null;
    const M = hgrFolk(S, g, a).filter(m => m.age >= 16).sort((x, y) => y.age - x.age || x.id - y.id), W = M[0]; if (!W) return null; const G = hgrGoods(g), q = G && hgrTo(S, C, g, 6), n = C.need;
    return { ...hgrBase(S, a, C), W: W.id, old: W.age >= 50 ? 1 : 0, barn: measN(yardNum(C.was)), va: hgrV(n * 0.11), vb: hgrV(n * 0.24), vc: hgrV(n * (0.05 + 0.24 * C.rich)), vd: hgrV(Math.min(n * 0.12, q ? q.treasury * 0.25 : 0)), wd: Math.min(10, Math.floor(g.wood || 0)), q: q ? q.id : null, qn: q ? q.name : '', G, pay: G ? G.t : '', p: 0.42, again: C.nth > 1 ? 1 : 0 };
  },
  roles: { hero: 'hero', W: (S, c) => c.W }, near: ['W'],
  title: '{W} входит мокр{W?ый|ая} до нитки: «Хлеб лёг и прорастает»',
  why: ['дождь идёт третью неделю, в зерновых ямах стоит вода', (S, c) => c.again ? 'так уже было, и вы помните ту зиму' : c.old ? '{W} уже {W?видел|видела} такое лето: «К весне мы ели кору»' : 'о таком лете рассказывали только старики', 'по домам и в общем запасе {=barn} на {=eat}, но доживёт до зимы немногое'],
  opts: [
    { id: 'a', label: 'Жать сейчас, под дождём', then: 'Хлеб недозрелый, зато это наверняка. Люди вымотаются перед самой зимой.', do: [['hungry', 'save', '=va'], ['hungry', 'tired', 0.35], ['hungry', 'wait']],
      say: 'Жнут по колено в воде. Снопы тяжёлые, как утопленники, и сохнут потом у каждой печи. В домах неделю пахнет мокрым хлебом' },
    { id: 'b', label: 'Подождать солнца ещё неделю', then: 'Выглянет — соберёте вдвое больше. Не выглянет — на поле останется грязь.', roll: { or: ['выглянет', 'не выглянет'], p: (S, c) => c.p, win: [['hungry', 'save', '=vb'], ['hungry', 'wait']], lose: [['hungry', 'wait']],
      winSay: 'На пятый день облака расходятся. Жнут все, даже те, кто не умеет. К вечеру снова льёт, но хлеб уже под крышей', loseSay: 'Солнца нет. На седьмой день {W} приносит с поля горсть зелёных ростков. «Взошло, — говорит {W?он|она}. — Прямо в колосьях»' } },
    { id: 'c', label: 'Бросить поле и сушить то, что лежит в запасе', then: 'Чем больше было запасено, тем больше спасёте. Уйдёт {=wd} брёвен на костры и настил.', need: (S, c) => c.wd >= 6, do: [['hungry', 'save', '=vc'], ['hungry', 'wood', '=wd'], ['hungry', 'wait']],
      say: 'Зерно носят вёдрами из ям на холм, под навес, и греют кострами с четырёх сторон. Ночью деревню видно с моря' },
    { id: 'd', label: 'Скорее купить зерна в «{=qn}», пока они не поняли', then: 'Отдадите {=pay}. Сейчас продадут дёшево, а зимой вспомнят, что вы всё знали.', need: (S, c) => c.q != null && c.vd >= 3, do: [['hungry', 'buy', '=vd'], ['hungry', 'wait']],
      say: '{hero} {you?торгуется|торгуетесь} под навесом и {you?говорит|говорите} о погоде: «Кончится, куда денется». В «{=qn}» кивают и помогают грузить' }
  ],
  def: 'a'
});

/* 2. The store is opened */
hgrScene('open', {
  who: 'W',
  when(S, a) {
    const C = hgrOf(S), g = C && S._g.get(C.g); if (!C || C.st !== 'open' || C.step !== 'open') return null;
    const M = hgrFolk(S, g, a).filter(m => m.age >= 16), W = M.slice().sort((x, y) => (y.trust[a.id] || 0) - (x.trust[a.id] || 0) || x.id - y.id)[0]; if (!W) return null; const own = Math.max(0, Math.floor(Math.min(12, a.wealth - 2))), day = hgrUnit(S, C), left = C.warm - S.tick;
    const poor = M.filter(m => m.wealth < left * HGR_EAT * 0.5).length, mid = avg(M, m => m.wealth), richs = M.filter(m => m.wealth > Math.max(2.5, mid * 1.35)).map(m => m.id), rich = richs.length;
    return { ...hgrBase(S, a, C), W: W.id, was: measN(C.was), now: measN(yardNum(C.now - C.seed)), dfull: hgrDays(Math.round((C.now - C.seed) / day)), own, ownt: fmtM(own), poor, rich, richs, seedt: measN(C.seed), poort: `${poor} ${pl(poor, 'человека', 'человек', 'человек')}` };
  },
  roles: { hero: 'hero', W: (S, c) => c.W }, near: ['W'],
  title: '{W} открывает {=store}: сверху зерно, а под ним чёрная каша',
  why: ['было {=was}, с тем, что лежит по домам, осталось {=now}', 'это {=dfull} досыта на {=eat}, а тепло придёт через {=left}', 'семена, {=seedt}, лежат отдельно'],
  opts: [
    { id: 'a', label: 'Всё зерно в один амбар, ваше тоже', then: (S, c) => `Делить будете вы, и голодать будут поровну. ${c.rich ? 'Но кто больше запас, тот больше и отдаст.' : 'Возразить будет некому: у всех одинаково мало.'}`, do: [['hungry', 'pool'], ['hungry', 'mood']],
      say: '{hero} сначала {you?высыпает|высыпаете} на общий холст свой мешок. Потом несут остальные. Последние несут медленно' },
    { id: 'b', label: 'Всё в один амбар, но {=ownt} спрятать у себя', then: 'Будет чем спасти своих или любого другого. Но если это найдут, верить вам перестанут.', need: (S, c) => c.own >= 3, do: [['hungry', 'stash', '=own'], ['hungry', 'mood']],
      say: '{hero} {you?высыпает|высыпаете} свой мешок на общий холст при всех. Второй мешок лежит под полом и тяжелеет с каждым словом' },
    { id: 'c', label: 'Каждый ест своё, из амбара берут те, у кого пусто', then: (S, c) => c.poor ? `Никто не обижен. Но у ${c.poort} своего хлеба не хватит и на половину зимы.` : 'Никто не обижен. Кто богаче, тот сытее, и к весне это увидят все.', do: [['hungry', 'each']],
      say: 'Люди расходятся по домам и закрывают двери. Вечером по деревне слышно, как в одних домах мелют, а в других нет' }
  ],
  def: 'a'
});

/* 3. The bowl */
const hgrBowlOpt = (id, k, label, then) => ({ id, label, then: (S, c) => `${c.f[k]} ${then}`, do: [['hungry', 'bowl', k]] });
hgrScene('bowl', {
  same: true, who: 'W',
  when(S, a) {
    const C = hgrOf(S), g = C && S._g.get(C.g); if (!C || C.st !== 'open' || C.step !== 'bowl') return null; const W = hgrFolk(S, g, a).filter(m => m.age >= 16).sort((x, y) => (y.trust[a.id] || 0) - (x.trust[a.id] || 0) || x.id - y.id)[0]; if (!W) return null;
    const f = {}; for (const k in HGR_MODE) { const A = hgrAhead(S, C, k); f[k] = A.ok ? 'Хлеба хватит до тепла.' : `Хлеба хватит на ${hgrDays(A.days)}.`; } return { ...hgrBase(S, a, C), W: W.id, f, kids: hgrEaters(S, g).filter(e => e.kid).length };
  },
  roles: { hero: 'hero', W: (S, c) => c.W }, near: ['W'],
  title: '{W} держит миску и черпак: «Сколько класть?»',
  why: ['в общем запасе {=food} на {=eat}', 'тепло придёт через {=left}, до него новой еды почти не будет', 'миску можно менять когда угодно: в «Моём деле»'],
  opts: [
    { ...hgrBowlOpt('a', 'full', 'Досыта', 'Пока он есть, никто не ослабнет.'), say: '{W} наливает до края. «Хорошо живём», — говорит кто-то, и никто не смеётся' },
    { ...hgrBowlOpt('b', 'kids', 'Детям досыта, взрослым половину', 'Детей сбережёте, а взрослые начнут слабеть.'), need: (S, c) => c.kids > 0, say: 'Взрослые едят быстро и отходят, чтобы не смотреть детям в миски' },
    { ...hgrBowlOpt('c', 'half', 'Половину всем', 'Старые и маленькие слабеют быстрее других.'), say: '{W} проводит ногтем черту посередине черпака. К весне эту черту будет знать каждый' },
    { ...hgrBowlOpt('d', 'third', 'Треть всем', 'Слабеть начнут все и сразу.'), say: '{W} долго смотрит на дно черпака. «Это не еда, — говорит {W?он|она}. — Это запах еды»' }
  ],
  def: 'c'
});

/* 3b. The ladle scrapes the bottom long before the warmth: the last time to think again */
hgrScene('scrape', {
  who: 'W', deck: { w: () => 9, can(S, C, a, g) {
    if (!C.pool) return null; const A = hgrAhead(S, C); if (A.ok || A.days > 42 || A.days < 12 || A.left - A.days < 34) return null; const W = hgrFolk(S, g, a).filter(m => m.age >= 16 && hgrB(C, m.id) < 2.2).sort((x, y) => (y.trust[a.id] || 0) - (x.trust[a.id] || 0) || x.id - y.id)[0]; if (!W) return null;
    const f = {}; for (const k in HGR_MODE) { const B = hgrAhead(S, C, k); f[k] = B.ok ? 'Хлеба хватит до тепла.' : `Хлеба хватит на ${hgrDays(B.days)}.`; } return { W: W.id, f, mode: C.mode, mt: HGR_MODE[C.mode].t, kids: hgrEaters(S, g).filter(e => e.kid).length };
  } },
  roles: { hero: 'hero', W: (S, c) => c.W }, near: ['W'],
  title: '{W} скребёт черпаком по дну: «Если так класть, нам не дотянуть»',
  why: [(S, c) => `сейчас едят так: ${c.mt}`, (S, c) => c.line],
  opts: [
    { ...hgrBowlOpt('b', 'kids', 'Детям досыта, взрослым половину', 'Взрослые будут слабеть.'), need: (S, c) => c.kids > 0 && c.mode !== 'kids', say: 'Взрослые едят быстро и отходят, чтобы не смотреть детям в миски' },
    { ...hgrBowlOpt('c', 'half', 'Половину всем', 'Старые и маленькие слабеют быстрее других.'), need: (S, c) => c.mode !== 'half', say: '{W} проводит ногтем черту посередине черпака. Теперь эту черту будет знать каждый' },
    { ...hgrBowlOpt('d', 'third', 'Треть всем', 'Слабеть начнут все и сразу.'), need: (S, c) => c.mode !== 'third', say: '{W} долго смотрит на дно черпака. «Это не еда, — говорит {W?он|она}. — Это запах еды»' },
    { id: 'e', label: 'Пусть едят как ели: еду ещё найдём', then: hgrIce('Никто не ослабнет раньше времени. Но искать её придётся в снегу.', 'Никто не ослабнет раньше времени. Но искать её будут уже зимой.'), do: [], say: '{W} пожимает плечами и кладёт как клал{W?|а}. Скрип черпака слышно до самых дверей' }
  ],
  def: 'c'
});

/* 4. Whom to send for food */
const HGR_WAY = { ok: 'дойдёт легко', weak: 'сил мало, может и не дойти' };
hgrScene('go', {
  who: 'A', deck: { max: 3, gap: 1, w: (S, C) => (C.done.go ? 1.3 : 3) + (hgrAhead(S, C).ok ? -0.6 : 1.4), can(S, C, a, g) {
    if (hgrSafe(S, C)) return null; // they will live to the warmth as it is: nobody is sent out on the ice for nothing
    const M = hgrFolk(S, g, a).filter(m => m.age >= 16 && m.age < 60 && !m.preg && !awayOf(S, m) && hgrB(C, m.id) < 1.9), str = m => (m.skill || 1) + (m.energy || 0.5) + (/hunt|fish|gather/.test(m.job || '') ? 0.4 : 0) - hgrB(C, m.id) * 0.7 - (m.id === C.sent ? 0.8 : 0), L = M.sort((x, y) => str(y) - str(x) || x.id - y.id); if (L.length < 2) return null;
    const [A, B] = L, D = L[2] || L[0], u = hgrUnit(S, C), G = hgrGoods(g), q = G && hgrTo(S, C, g, 3.5), t = q ? S._a.get(q.leader).trust[a.id] || 0 : 0, tired = m => hgrB(C, m.id) > 1 ? 0.12 : 0;
    return { A: A.id, B: B.id, D: D.id, va: hgrV(Math.min(u * 10.5, 14)), vb: hgrV(Math.min(u * 24, 32)), vh: hgrV(Math.min(u * 15, 17)), vd: q ? hgrV(Math.min(u * 17, 30, q.treasury * 0.35)) : 0, pa: clamp(0.74 - tired(A), 0.3, 0.9), pb: clamp(0.44 - tired(B), 0.2, 0.7), pd: clamp(0.72 + 0.4 * t - (S.hostility[key(g.id, q ? q.id : 0)] || 0), 0.25, 0.92), ph: clamp(0.5 - 0.12 * hgrB(C, a.id), 0.15, 0.6), q: q ? q.id : null, qn: q ? q.name : '', pay: G ? G.t : '', G, nth: C.done.go || 0, hw: hgrB(C, a.id) < 1.9 ? 1 : 0 };
  } },
  roles: { hero: 'hero', A: (S, c) => c.A, B: (S, c) => c.B, D: (S, c) => c.D }, near: ['A', 'B'], need: (S, c) => hgrNeed(S, c),
  title: (S, c) => ['Если сидеть по домам, хлеба не прибавится. Кого послать за едой?', c.ice ? 'Метель улеглась, и день-другой можно ходить. Кого послать за едой?' : 'Дождь перестал, и день-другой можно ходить. Кого послать за едой?', 'Сил у людей всё меньше. Послать ли кого-нибудь ещё раз?'][Math.min(2, c.nth)],
  why: [(S, c) => c.line, 'сильнее всех сейчас {A} и {B}'],
  opts: [
    { id: 'a', label: hgrIce('Послать {A.acc} на лёд за рыбой', 'Послать {A.acc} на реку за рыбой'), then: hgrIce('Рыба почти наверняка есть. Лёд тонкий: провалится — вытащат, но сляжет.', 'Рыба почти наверняка есть. Вода ледяная: кто упадёт, того вытащат, но он сляжет.'), roll: { or: ['вернётся с рыбой', 'окажется в воде'], p: (S, c) => c.pa, win: [['hungry', 'food', '=va', 'рыбы'], ['hungry', 'sent', 'A']], lose: [['hungry', 'body', 'A', 1.1], ['hungry', 'sent', 'A']],
      winSay: hgrIce('{A} возвращается затемно и бросает на снег связку рыбы. Рыба стучит, как дрова', '{A} возвращается затемно и бросает на порог мокрую связку рыбы. Считают её вслух, всей улицей'), loseSay: hgrIce('Лёд трещит у самого берега. {A.acc} вытаскивают за ворот, рыба уходит. Ночь {A?он|она} лежит у чужой печи и стучит зубами', 'Камень уходит из-под ноги. {A.acc} вытаскивают за ворот, сеть уносит. Ночь {A?он|она} лежит у чужой печи и стучит зубами') } },
    { id: 'b', label: 'Послать {B.acc} в дальний лес за лосем', then: 'Повезёт — мяса хватит надолго. Чаще возвращаются ни с чем и без сил.', roll: { or: ['повезёт', 'вернётся ни с чем'], p: (S, c) => c.pb, win: [['hungry', 'food', '=vb', 'мяса'], ['hungry', 'body', 'B', 0.2], ['hungry', 'sent', 'B']], lose: [['hungry', 'body', 'B', 0.55], ['hungry', 'sent', 'B']],
      winSay: '{B} приходит один{B?|а} и говорит: «Берите верёвки и ножи». Следом идёт вся деревня. Лось лежит за третьим ручьём, и волки уже ждут', loseSay: '{B} возвращается на пятый день. «Видел{B?|а}, — говорит {B?он|она}. — Далеко». И больше ничего не рассказывает' } },
    { id: 'c', label: 'Послать {D.acc} в «{=qn}» менять {=pay} на зерно', then: 'У них зерно есть. Продадут или нет, зависит от того, как к вам там относятся.', need: (S, c) => c.q != null && c.vd >= 3, roll: { or: ['продадут', 'откажут'], p: (S, c) => c.pd, win: [['hungry', 'buy', '=vd'], ['hungry', 'body', 'D', 0.15]], lose: [['hungry', 'body', 'D', 0.25]],
      winSay: 'В «{=qn}» торгуются долго: летом за это дали бы втрое больше. {D} возвращается с мешками и не говорит, сколько просили', loseSay: 'В «{=qn}» {D.acc} греют, кормят и отправляют домой. «Самим мало», — говорят там. А {D} {D?видел|видела} их амбар. Им не мало' } },
    { id: 'd', label: 'Пойти за зверем {=sam}', then: 'Увидят, что вы не сидите у печи. Но вернуться можете с пустыми руками и больным.', need: (S, c) => c.hw, roll: { or: ['добудете зверя', 'вернётесь ни с чем'], p: (S, c) => c.ph, win: [['hungry', 'food', '=vh', 'мяса'], ['hungry', 'body', 'hero', 0.3], ['trustAll', '=folk', 'hero', 0.09]], lose: [['hungry', 'body', 'hero', 0.8], ['trustAll', '=folk', 'hero', 0.04]],
      winSay: '{hero} {you?волочит|волочите} домой косулю и дважды {you?садится|садитесь} отдохнуть. Из крайнего дома навстречу выбегают дети', loseSay: '{hero} {you?возвращается|возвращаетесь} через четыре дня пуст{hero?ой|ая|ыми}. Никто ни о чём не спрашивает. Кто-то приносит {hero.dat} горячей воды' } },
    { id: 'e', label: 'Никого: пусть берегут силы', then: 'Никто не заболеет и не пропадёт. И хлеба не прибавится.', do: [], say: 'Деревня сидит по домам. Дым идёт ровно, на улице ни души' }
  ],
  def: 'e'
});

/* 5. The one who did not bring everything */
hgrScene('hid', {
  who: 'T', deck: { w: (S, C) => (C.n ? 2.2 : 0.4), can(S, C, a, g) {
    const D = C.hid, X = D && !D.out && S._a.get(D.id); if (!X || X.group !== g.id || !C.pool) return null; const T = hgrFolk(S, g, a).filter(m => m !== X && m.age >= 14 && !kin(m, X) && m.id !== X.spouse).sort((x, y) => (y.trust[a.id] || 0) - (x.trust[a.id] || 0) || x.id - y.id)[0]; if (!T) return null; const kids = S.kids.filter(k => k.g === g.id && (k.mo === X.id || k.fa === X.id)).length;
    return { X: X.id, T: T.id, v: D.v, half: yardNum(D.v / 2), kids, kt: kids ? `у {X.gen} ${kids} ${pl(kids, 'ребёнок', 'ребёнка', 'детей')}` : '', p: clamp(0.35 + 0.4 * X.norm + 0.4 * (X.trust[a.id] || 0), 0.15, 0.85), all: hgrFolk(S, g, a).filter(m => m !== X && !kin(m, X)).map(m => m.id), mine: C.stash ? 1 : 0 };
  } },
  roles: { hero: 'hero', T: (S, c) => c.T, X: (S, c) => c.X }, near: ['T', 'X'],
  title: '{T} говорит, глядя в сторону: «У {X.gen} по ночам мелют»',
  why: ['{X} {X?клялся|клялась}, что {X?принёс|принесла} в амбар всё', (S, c) => c.kt, (S, c) => c.mine ? 'у вас под полом лежит то же самое' : '', (S, c) => c.line],
  opts: [
    { id: 'a', label: 'Прийти днём, при всех, и забрать', then: 'Заберёте всё до зерна. {X} этого не простит.', do: [['hungry', 'hid', 1], ['bond', 'X', 'hero', 'enemy', '{hero?забрал|забрала} мой хлеб при всех', 0.6], ['trustAll', '=all', 'hero', 0.06]],
      say: 'Мешок выносят из-под детской лавки. {X} стоит у стены и смотрит, кто смотрит' },
    { id: 'b', label: 'Прийти ночью {=odn} и забрать половину', then: 'Никто не узнает, и {X} будет вам {X?обязан|обязана}. Но {T} ждёт, что вы что-то сделаете.', do: [['hungry', 'hid', 0.5], ['bond', 'X', 'hero', 'debt', '{hero?не выдал|не выдала} меня в голодную зиму', 0.5], ['trust', 'T', 'hero', -0.1]],
      say: '{X} отсыпает половину сам{X?|а}, на ощупь, не зажигая света. «Почему не всё?» — спрашивает {X?он|она}. {hero} {you?не отвечает|не отвечаете}' },
    { id: 'c', label: 'Сказать всем: кто спрятал, несите до утра, имён не спросят', then: 'Послушают — у амбара утром будет стоять мешок. Не послушают — перепрячут.', roll: { or: ['принесут', 'перепрячут'], p: (S, c) => c.p, win: [['hungry', 'hid', 1], ['trustAll', '=folk', 'hero', 0.05]], lose: [['hungry', 'hid', 0], ['trustAll', '=folk', 'hero', -0.03]],
      winSay: 'Утром у двери стоят два мешка. Про один вы знали', loseSay: 'Утром у двери пусто. {X} первым делом выходит посмотреть и уходит, не поздоровавшись' } },
    { id: 'd', label: 'Оставить как есть', then: '{X} доест своё. Но {T} знает, что вы знали.', do: [['hungry', 'hid', 0], ['trust', 'T', 'hero', -0.14], ['trust', 'X', 'hero', 0.04]],
      say: '«Показалось тебе», — {you?говорит|говорите} {hero}. {T} кивает. По ночам теперь мелют тише' }
  ],
  def: 'd'
});

/* 5b. Each his own: some have eaten theirs, some have not */
hgrScene('own', {
  who: 'P', deck: { w: () => 4, can(S, C, a, g) {
    if (!C.own) return null; const left = C.warm - S.tick, M = hgrFolk(S, g, a).filter(m => m.age >= 16), poor = M.filter(m => m.wealth < 0.6).sort((x, y) => hgrB(C, y.id) - hgrB(C, x.id) || x.id - y.id), rich = M.filter(m => m.wealth > Math.min(3, left * HGR_EAT * 0.7) && !poor.includes(m)).sort((x, y) => y.wealth - x.wealth || x.id - y.id), P = poor[0], R = rich.find(m => m.id !== P?.spouse); if (!P || !R || poor.length < 2) return null;
    const kids = S.kids.filter(k => k.g === g.id && (k.mo === P.id || k.fa === P.id)).length; return { P: P.id, R: R.id, poor: poor.map(m => m.id), rich: rich.map(m => m.id), np: `${poor.length} ${pl(poor.length, 'человека', 'человек', 'человек')}`, nr: rich.length, rv: measN(yardNum(R.wealth)), kids: kids ? `у {P.gen} ${kids} ${pl(kids, 'ребёнок', 'ребёнка', 'детей')}` : '', p: clamp(0.35 + 0.5 * avg(rich, m => m.trust[a.id] || 0) + 0.2 * avg(rich, m => m.norm), 0.15, 0.85) };
  } },
  roles: { hero: 'hero', P: (S, c) => c.P, R: (S, c) => c.R }, near: ['P', 'R'],
  title: '{P} доел{P?|а} своё и стоит под окном у {R.gen}. Там пахнет хлебом',
  why: ['своего хлеба больше нет у {=np}', 'у {R.gen} дома ещё {=rv}', (S, c) => c.kids, (S, c) => c.line],
  opts: [
    { id: 'a', label: 'Теперь несите всё в один амбар', then: 'Миски станут одинаковыми. Кто берёг, тот решит, что его наказали за бережливость.', do: [['hungry', 'pool2'], ['trustAll', '=rich', 'hero', -0.14], ['trustAll', '=poor', 'hero', 0.12]], say: '{R} сам{R?|а} выносит мешки и ставит их так, чтобы было слышно. «Берёг{R?|ла}, — говорит {R?он|она}. — Дура{R?к|}»' },
    { id: 'b', label: 'Просить каждого, у кого есть, взять к столу одного голодного', then: 'Согласятся — накормят своих соседей сами. Откажутся — больше их так не попросишь.', roll: { or: ['согласятся', 'откажутся'], p: (S, c) => c.p, win: [['hungry', 'fed'], ['trustAll', '=poor', 'hero', 0.08]], lose: [['trustAll', '=poor', 'hero', -0.06]],
      winSay: '{R} долго молчит, потом открывает дверь шире. {P} входит и не знает, куда сесть', loseSay: '«У меня свои есть», — говорит {R} через дверь. Дверь {R?он|она} не открывает' } },
    { id: 'c', label: 'Не вмешиваться: каждый запасал для себя', then: 'Кто берёг, скажет, что вы правы. Кому нечего есть, скажут другое.', do: [['trustAll', '=poor', 'hero', -0.14], ['trustAll', '=rich', 'hero', 0.05]], say: '{P} стоит ещё немного и уходит. {R} закрывает ставни, хотя на улице светло' }
  ],
  def: 'a'
});

/* 6. The thief */
hgrScene('thief', {
  who: 'X', deck: { w: (S, C, c) => 1.6 + c.b * 0.5, can(S, C, a, g) {
    if (g.treasury < 4) return null; const K = hgrEaters(S, g).filter(e => e.kid && e.pay != null && e.pay !== a.id && e.pay !== a.spouse && hgrB(C, e.k) >= 0.6).sort((x, y) => hgrB(C, y.k) - hgrB(C, x.k) || String(x.k).localeCompare(String(y.k)))[0], X = K && S._a.get(K.pay); if (!X || X.group !== g.id || hgrB(C, X.id) >= 2.2) return null;
    const v = hgrV(hgrUnit(S, C) * 4), w = hgrWho(S, K); return { X: X.id, v, vt: fmtM(v), days: hgrDays(Math.max(2, hgrSpan(S, C, v))), kid: K.k, kd: w.y < 2 ? 'младенец' : `${w.f ? 'дочь' : 'сын'}, ${yrs(w.y)}`, kf: w.f ? 1 : 0, kw: hgrWord(hgrB(C, K.k), w.f), b: hgrB(C, K.k), p: clamp(0.45 + 0.4 * X.norm + 0.2 * (X.trust[a.id] || 0), 0.3, 0.9), fam: 1 + S.kids.filter(k => k.g === g.id && (k.mo === X.id || k.fa === X.id)).length + (X.spouse && (S._a.get(X.spouse) || {}).group === g.id ? 1 : 0), all: hgrFolk(S, g, a).filter(m => m !== X && m.id !== X.spouse).map(m => m.id) };
  } },
  roles: { hero: 'hero', X: (S, c) => c.X }, near: ['X'],
  title: 'Ночью у амбара поймали {X.acc} с мешком за пазухой',
  why: ['{X?унёс|унесла} {=vt}: столько вся деревня съедает за {=days}', (S, c) => `дома ${c.kd}: ${c.kw}`, (S, c) => c.line],
  opts: [
    { id: 'a', label: 'Отпустить и отдать то, что {X?взял|взяла}', then: 'Ребёнок поест. Остальные поймут, что так можно.', do: [['hungry', 'food', '=-v'], ['hungry', 'kid', '=kid', -0.8], ['bond', 'X', 'hero', 'debt', '{hero?накормил|накормила} моего ребёнка в голод', 0.7], ['trustAll', '=all', 'hero', -0.04]],
      say: '«Иди», — {you?говорит|говорите} {hero}. {X} стоит и не верит. Потом идёт, потом бежит' },
    { id: 'b', label: 'Давать {X.dat} до тепла вдвое меньше других', then: 'Так справедливо. {X} ослабнет, и ребёнок останется голодным.', do: [['hungry', 'cut', 'X'], ['trust', 'X', 'hero', -0.2], ['trustAll', '=all', 'hero', 0.04]],
      say: '{X} слушает и кивает. За едой {X?он|она} теперь садится спиной к остальным' },
    { id: 'c', label: 'Поставить {X.acc} сторожить амбар', then: 'Кто сам крал, знает, как крадут. Устоит — больше не украдёт никто. Не устоит — недосчитаетесь ещё.', roll: { or: ['устоит', 'не устоит'], p: (S, c) => c.p, win: [['hungry', 'kid', '=kid', -0.3], ['trust', 'X', 'hero', 0.25], ['trustAll', '=all', 'hero', 0.03]], lose: [['hungry', 'food', '=-v'], ['hungry', 'kid', '=kid', -0.6], ['trustAll', '=all', 'hero', -0.06]],
      winSay: '{X} сидит у двери с топором и не спит. Через неделю люди сами приносят {X.dat} для ребёнка что-то из своих мисок', loseSay: 'Утром сторожа у двери нет, и мешка нет. {X} сидит дома и кормит ребёнка. Дверь {X?он|она} не запирает' } },
    { id: 'd', label: 'Выгнать из деревни вместе с семьёй', then: (S, c) => `Едоков станет меньше на ${c.fam}. На дворе зима, и все понимают, куда их отправили.`, do: [['hungry', 'out', 'X'], ['trustAll', '=all', 'hero', -0.12]],
      say: 'Дверь за ними закрывают не сразу. Следы ещё видны утром: сначала большие и маленькие, потом только большие' }
  ],
  def: 'b'
});

/* 7. The seed */
hgrScene('seed', {
  who: 'W', deck: { w: (S, C, c) => (hgrAhead(S, C).ok ? 0.2 : 2.6), can(S, C, a, g) {
    const A = hgrAhead(S, C); if (!C.seed || C.warm - S.tick > 105 || A.ok && A.die + A.lie < 2) return null; const W = hgrFolk(S, g, a).filter(m => m.age >= 16 && hgrB(C, m.id) < 2.2).sort((x, y) => (y.job === 'farm') - (x.job === 'farm') || y.age - x.age || x.id - y.id)[0]; if (!W) return null; const E = hgrEaters(S, g), weak = E.filter(e => hgrB(C, e.k) >= 1.2).length;
    return { W: W.id, ok: A.ok ? 1 : 0, v: C.seed, vt: fmtM(C.seed), half: yardNum(C.seed / 2), ht: fmtM(yardNum(C.seed / 2)), p: clamp(0.2 + weak / E.length, 0.15, 0.85), weak };
  } },
  roles: { hero: 'hero', W: (S, c) => c.W }, near: ['W'],
  title: (S, c) => c.ok ? '{W} стоит у мешков с семенами: «Люди слабеют, а это лежит»' : '{W} стоит у мешков с семенами: «Скоро останется только это»',
  why: [(S, c) => c.line, 'семян {=vt}, и весной их надо бросить в землю', (S, c) => c.weak ? `уже ${c.weak} ${pl(c.weak, 'человек слабеет', 'человека слабеют', 'человек слабеют')}` : ''],
  opts: [
    { id: 'a', label: 'Съесть всё', then: 'Весной сеять будет нечем: осенью соберёте втрое меньше обычного.', do: [['hungry', 'seed', 1]], say: 'Семена варят в большом котле. {W} не ест. «Я подожду, — говорит {W?он|она}. — Вдруг передумаете»' },
    { id: 'b', label: 'Съесть половину', then: 'И людям легче, и поле будет. Но и то и другое наполовину.', do: [['hungry', 'seed', 0.5]], say: '{W} делит мешок ладонью: горсть сюда, горсть туда. Так {W?он|она} делит до темноты' },
    { id: 'c', label: 'Не трогать и поставить у двери сторожа', then: 'Осенью будет хлеб. Кто до осени доживёт.', do: [['hungry', 'seed', 0], ['trustAll', '=folk', 'hero', -0.03]], say: '{W} ложится спать поперёк двери. Ночью к ней подходят трижды и трижды уходят' },
    { id: 'd', label: 'Спросить всех: есть или беречь', then: 'Решат сами, и винить будут себя.', roll: { or: ['съедят', 'сберегут'], p: (S, c) => c.p, win: [['hungry', 'seed', 1], ['trustAll', '=folk', 'hero', 0.05]], lose: [['hungry', 'seed', 0], ['trustAll', '=folk', 'hero', 0.05]],
      winSay: 'Руки поднимают почти все. Кто не поднял, тот первым подставляет миску', loseSay: '«Не трогать», — говорит {W}, и его слово повторяют один за другим, глядя в пол' } }
  ],
  def: 'c'
});

/* 8. The hungry from another village */
hgrScene('gate', {
  who: 'L', far: ['L'], deck: { w: () => 1.7, can(S, C, a, g) {
    const q = S.groups.filter(o => o !== g && o.home && !o.dead && S._a.has(o.leader) && Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y) <= 520 && o.treasury / o.members.length < 3 && (S.hostility[key(g.id, o.id)] || 0) < 0.9 && !awayOf(S, S._a.get(o.leader))).sort((x, y) => x.treasury / x.members.length - y.treasury / y.members.length || x.id - y.id)[0]; if (!q || g.treasury < 5) return null; const u = hgrUnit(S, C), v = hgrV(u * 3), big = hgrV(Math.min(g.treasury * 0.3, u * 13)), al = allied(S, g.id, q.id);
    return { q: q.id, qn: q.name, L: q.leader, v, vt: fmtM(v), big, bt: fmtM(big), back: hgrV(big * 1.6), backt: fmtM(hgrV(big * 1.6)), al: al ? 1 : 0, gk: clamp(S.kids.filter(k => k.g === q.id).length, 3, 5), kn: `${clamp(S.kids.filter(k => k.g === q.id).length, 3, 5)} ${clamp(S.kids.filter(k => k.g === q.id).length, 3, 5) === 5 ? 'человек' : 'человека'}`, qf: measN(yardNum(q.treasury)), qe: crownEat(q), p: clamp(0.55 - 0.3 * (S.hostility[key(g.id, q.id)] || 0), 0.3, 0.7), loss: hgrV(Math.min(g.treasury * 0.35, u * 12)) };
  } },
  roles: { hero: 'hero', L: (S, c) => c.L }, near: [],
  title: 'У ворот стоит {L} из «{=qn}», а за {L?ним|ней} люди с пустыми мешками',
  why: ['у них {=qf} на {=qe}', (S, c) => c.al ? 'вы союзники, и в хороший год они бы вам не отказали' : 'детей они поставили вперёд, чтобы вы их видели', (S, c) => c.line],
  opts: [
    { id: 'a', label: 'Накормить один раз и отправить домой', then: 'Уйдёт {=vt}. Врагами вы не станете, друзьями тоже.', do: [['hungry', 'send', '=v'], ['hostile', '=g1', '=q', -0.1]], say: 'Их кормят во дворе, стоя. {L} ест последн{L?им|ей} и вытирает миску рукавом. «Спасибо, — говорит {L?он|она}. — До завтра хватит»' },
    { id: 'b', label: 'Дать {=bt} в долг до новой осени', then: 'Обещают вернуть {=backt}. Если будет кому.', do: [['hungry', 'send', '=big'], ['oathGrain', 'L', 'hero', '=back', 300], ['hostile', '=g1', '=q', -0.4], ['trust', 'L', 'hero', 0.3], ['trustAll', '=folk', 'hero', -0.06]], say: 'Мешки отмеряют под взглядами всей деревни. {L} повторяет срок трижды, чтобы запомнили и ваши, и {L?его|её}' },
    { id: 'c', label: 'Взять до тепла их детей, {=kn}, взрослых отправить', then: 'Кормить придётся досыта: они уже еле держатся. Такого в «{=qn}» не забудут.', do: [['hungry', 'guests', '=gk'], ['trustAll', '=folk', 'hero', -0.05], ['hostile', '=g1', '=q', -0.7], ['trust', 'L', 'hero', 0.4], ['bond', 'L', 'hero', 'debt', '{hero?взял|взяла} к себе наших детей в голодную зиму', 0.8]], say: 'Детей заводят за ворота. Они не плачут и сразу смотрят, где печь. {L} уходит быстро, чтобы никто не успел передумать' },
    { id: 'd', label: 'Не открывать', then: 'Своим хватит на дольше. Уйдут или вернутся ночью — узнаете утром.', roll: { or: ['уйдут', 'вернутся ночью'], p: (S, c) => c.p, win: [['hostile', '=g1', '=q', 0.35], ['trust', 'L', 'hero', -0.35]], lose: [['hungry', 'food', '=-loss'], ['hostile', '=g1', '=q', 0.6], ['trust', 'L', 'hero', -0.35]],
      winSay: 'Они стоят до темноты. Потом уходят, не сказав ни слова. Утром у ворот находят детскую рукавицу и не знают, что с ней делать', loseSay: 'Ночью в задней стене амбара прорубают дыру. Берут аккуратно, лишнего не рассыпают. Следы ведут туда, куда вы и думали' } }
  ],
  def: 'a'
});

/* 8b. He is the elder of the island, and in the year of hunger the villages have brought him his share */
hgrScene('levy', {
  who: 'L', far: ['L'], deck: { w: () => 5, can(S, C, a, g) {
    const D = S.hero.head; if (!D || D.end || D.who === 'R' || D.mode !== 'share') return null; const L = D.for.map(id => S._g.get(id)).filter(q => q && !q.dead && q !== g && S._a.has(q.leader)).map(q => ({ q, v: yardNum(Math.max(0, q.treasury) * 0.09) })).filter(x => x.v >= 1), sum = yardNum(L.reduce((s, x) => s + x.v, 0)); if (!L.length || sum < 3) return null;
    const P = L.slice().sort((x, y) => x.q.treasury / x.q.members.length - y.q.treasury / y.q.members.length)[0].q; return { L: P.leader, qn: P.name, pf: measN(yardNum(P.treasury)), pe: crownEat(P), pay: L.map(x => [x.q.id, x.v]), ch: L.map(x => x.q.leader), v: sum, vt: fmtM(sum), half: yardNum(sum / 2), ht: fmtM(yardNum(sum / 2)), n: L.length, nt: `${L.length} ${pl(L.length, 'деревни', 'деревень', 'деревень')}` };
  } },
  roles: { hero: 'hero', L: (S, c) => c.L }, near: [],
  title: 'Старшему привезли долю: {=vt} зерна. {L} привёз{L?|ла} свою {=samL}',
  prep(S, c) { c.samL = (S._a.get(c.L) || {}).sex === 'f' ? 'сама' : 'сам'; },
  why: ['зерно принесли из {=nt}, и там тоже голодают', 'в «{=qn}» {=pf} на {=pe}', 'осенью вожди обещали вам долю, и слово держат', (S, c) => c.line],
  opts: [
    { id: 'a', label: 'Взять всё: уговор есть уговор', then: 'Ваши поедят. Те, кто привёз, запомнят, какой был год.', do: [['hungry', 'levy', 1], ['trustAll', '=ch', 'hero', -0.3]], say: 'Мешки снимают молча. {L} просит вернуть хотя бы пустые, они ещё пригодятся' },
    { id: 'b', label: 'Взять половину', then: 'И вам легче, и им не так обидно. Но благодарить не станут.', do: [['hungry', 'levy', 0.5], ['trustAll', '=ch', 'hero', -0.08]], say: '«Половину назад», — {you?говорит|говорите} {hero}. {L} сам{L?|а} перекладывает мешки и дважды пересчитывает' },
    { id: 'c', label: 'Отправить всё обратно', then: 'Ваши этого не поймут. На острове поймут все.', do: [['trustAll', '=ch', 'hero', 0.3], ['rep', 'hero', 0.12], ['trustAll', '=folk', 'hero', -0.06]], say: '{L} не сразу понимает. Потом снимает шапку и так, без шапки, идёт за мешками до самой околицы' }
  ],
  def: 'b'
});

/* 9. The one who gives his bowl away */
hgrScene('old', {
  who: 'O', deck: { w: () => 1.6, can(S, C, a, g) {
    const O = hgrFolk(S, g, a).filter(m => m.age >= 54 && hgrB(C, m.id) < HGR_LIE && !awayOf(S, m)).sort((x, y) => y.age - x.age || x.id - y.id)[0], K = hgrEaters(S, g).filter(e => e.kid && (S.tick - e.q.t) / 360 >= 2).sort((x, y) => hgrB(C, y.k) - hgrB(C, x.k) || String(x.k).localeCompare(String(y.k)))[0]; if (!O || !K) return null; const w = hgrWho(S, K);
    return { O: O.id, kid: K.k, kd: hgrCase(S, K, 'dative'), kn: w.name, ka: yrs(Math.max(1, w.y)), oy: yrs(Math.floor(O.age)), p: clamp(0.6 + 0.4 * (O.trust[a.id] || 0), 0.4, 0.9), kids: hgrEaters(S, g).filter(e => e.kid).map(e => e.k), mine: kin(O, a) ? 1 : 0 };
  } },
  roles: { hero: 'hero', O: (S, c) => c.O }, near: ['O'],
  title: '{O} третий день отдаёт свою миску детям',
  why: ['{O.dat} {=oy}, {O?он говорит|она говорит}, что старикам еда ни к чему', 'сегодня миску доедал{=kend} {=kn}, {=ka}', (S, c) => c.line],
  prep(S, c) { const K = hgrEaters(S, S._g.get(c.g1)).find(e => e.k === c.kid); c.kend = K && hgrWho(S, K).f ? 'а' : ''; },
  opts: [
    { id: 'a', label: 'Сесть рядом и не уйти, пока {O} не съест', then: 'Упрямиться при вожде {O?он|она} не станет. Детям достанется их обычная миска.', do: [['hungry', 'body', 'O', -0.35], ['trust', 'O', 'hero', 0.12]],
      say: '{hero} и {O} молча {you?сидят|сидите} над миской, пока каша не остывает. Потом {O} берёт ложку. «Хуже матери», — говорит {O?он|она}' },
    { id: 'b', label: 'Дать {O.dat} дело: каждый вечер рассказывать детям', then: 'Согласится — будет есть вместе с ними, и вечера станут короче. Нет — всё останется как было.', roll: { or: ['согласится', 'откажется'], p: (S, c) => c.p, win: [['hungry', 'body', 'O', -0.25], ['hungry', 'kidsUp', 0.18], ['trust', 'O', 'hero', 0.15]], lose: [['hungry', 'body', 'O', 0.35], ['hungry', 'kid', '=kid', -0.4]],
      winSay: 'Вечером у {O.gen} битком. {O?Он|Она} рассказывает про зайца, который всех обманул. Едят все вместе, и {O} тоже: рассказчику нельзя говорить на пустой живот', loseSay: '«Я уже всё рассказал{O?|а}», — отвечает {O}. Вечером {O?его|её} миска опять стоит перед ребёнком' } },
    { id: 'c', label: 'Не вмешиваться', then: 'Ребёнок окрепнет. {O} — нет.', do: [['hungry', 'body', 'O', 0.7], ['hungry', 'kid', '=kid', -0.9]],
      say: '{hero} {you?делает|делаете} вид, что {hero?не заметил|не заметила|не заметили}. {O} это видит и кивает: спасибо' },
    { id: 'd', label: 'Отливать {O.dat} из своей миски', then: 'Ослабнете вы. Увидят это все.', do: [['hungry', 'body', 'hero', 0.45], ['hungry', 'body', 'O', -0.45], ['trustAll', '=folk', 'hero', 0.06]],
      say: '{hero} {you?переливает|переливаете} половину своей миски в чужую. {O} смотрит на это долго и переливает обратно ложку' }
  ],
  def: 'a'
});

/* 10. The one who can not stand up */
hgrScene('bed', {
  who: 'P', deck: { max: 2, w: () => 6, can(S, C, a, g) {
    const e = hgrEaters(S, g).filter(x => x.k !== a.id && hgrB(C, x.k) >= 2 && !(C.plus || {})[x.k] && !(C.bedded || []).includes(x.k)).sort((x, y) => hgrB(C, y.k) - hgrB(C, x.k) || String(x.k).localeCompare(String(y.k)))[0], P = e && S._a.get(e.p ? e.k : e.pay); if (!P) return null; const w = hgrWho(S, e), v = hgrV(Math.max(1, hgrUnit(S, C) * 2.5));
    return { P: P.id, x: e.k, xn: hgrCase(S, e), xd: hgrCase(S, e, 'dative'), xg: hgrCase(S, e, 'genitive'), xa: hgrCase(S, e, 'accusative'), xf: w.f ? 1 : 0, xy: yrs(Math.max(1, w.y)), kid: e.kid, mine: e.pay === a.id || e.pay === a.spouse ? 1 : 0, doom: (A => A.ok && A.dieK.includes(e.k))(hgrAhead(S, C)) ? 1 : 0, stash: C.stash || 0, sv: Math.min(C.stash || 0, 3), svt: fmtM(Math.min(C.stash || 0, 3)), v, vt: fmtM(v) };
  } },
  roles: { hero: 'hero', P: (S, c) => c.P }, near: ['P'],
  title: (S, c) => c.kid ? `${ucFirst(c.xn)} больше не просит есть` : '{P} сегодня не {P?встал|встала}',
  why: [(S, c) => `${c.xf ? 'ей' : 'ему'} ${c.xy}`, (S, c) => c.doom ? `если ничего не менять, до тепла ${c.xf ? 'она' : 'он'} не доживёт` : 'может, и вытянет, но помощи ждать больше неоткуда', (S, c) => c.line],
  opts: [
    { id: 'a', label: (S, c) => `Давать ${c.xd} полторы миски до самого тепла`, then: 'Встанет на ноги. Каждая такая миска убавляет чью-то ещё.', do: [['hungry', 'plus', '=x'], ['trustAll', '=folk', 'hero', -0.03]],
      say: (S, c) => `Первый день ${c.xn} ест с ложки, на третий держит миску ${c.xf ? 'сама' : 'сам'}. Остальные смотрят не на ${c.xf ? 'неё' : 'него'}, а в миску` },
    { id: 'b', label: 'Отдавать свою миску', then: 'Кормить будете из своего. Слечь можете сами.', do: [['hungry', 'key', '=x', -0.9], ['hungry', 'body', 'hero', 0.8], ['trustAll', '=folk', 'hero', 0.07]],
      say: (S, c) => `{hero} {you?говорит|говорите}, что уже {hero?ел|ела|ели}. ${ucFirst(c.xn)} не верит, но ест` },
    { id: 'c', label: 'Достать {=svt} из-под пола, ночью', then: (S, c) => `Хватит, чтобы поднять ${c.xa}. Могут спросить, откуда хлеб.`, need: (S, c) => c.sv >= 1, do: [['hungry', 'dip', '=sv'], ['hungry', 'key', '=x', -1.3]],
      say: (S, c) => `Доска скрипит так, что слышно, кажется, до леса. ${ucFirst(c.xn)} ест и не спрашивает. Спросят другие` },
    { id: 'd', label: 'Ничего не менять: голодны все', then: (S, c) => c.doom ? 'Хлеба не убавится. Едоков, скорее всего, тоже скоро станет меньше.' : 'Хлеба не убавится. Остаётся ждать.', do: [['hungry', 'bedded', '=x'], ['hungry', 'deny', '=x'], ['trust', 'P', 'hero', -0.1]],
      say: (S, c) => `{hero} {you?поправляет|поправляете} одеяло и {you?уходит|уходите}. Больше у ${c.xg} поправлять нечего` }
  ],
  def: 'a'
});

/* 10b. Two of them, and one pot of honey */
// who the one lying there is to him: his own, a friend, a foe
function hgrTie(S, a, e) { const p = e.p || S._a.get(e.pay); if (!p) return ''; if (e.kid && (p === a || p.id === a.spouse)) return hgrWho(S, e).f ? 'ваша дочь' : 'ваш сын'; const w = e.p && (homeWord(a, p) || (kin(p, a) ? 'ваша родня' : '')), b = e.p && bondOf(a, p); return w || (b && !b[4] ? { love: 'вы любите друг друга', friend: fem(p, 'ваш друг', 'ваша подруга'), enemy: fem(p, 'ваш враг', 'ваша врагиня'), rival: 'с вами в ссоре' }[b[0]] || '' : ''); }
hgrScene('two', {
  who: 'P', deck: { w: () => 8, can(S, C, a, g) {
    const E = hgrEaters(S, g).filter(e => e.k !== a.id && hgrB(C, e.k) >= 1.9 && !(C.plus || {})[e.k]).sort((x, y) => hgrB(C, y.k) - hgrB(C, x.k) || String(x.k).localeCompare(String(y.k))), own = e => { const p = S._a.get(e.p ? e.k : e.pay); return p && (e.pay === a.id || e.pay === a.spouse || e.p && (e.k === a.spouse || kin(e.p, a))) ? 1 : 0; };
    const A = E.find(e => e.kid && S._a.has(e.pay)) || E.find(own) || E[0], B = A && (E.find(e => e !== A && !e.kid && e.pay !== A.pay && own(e) !== own(A)) || E.find(e => e !== A && !e.kid && e.pay !== A.pay)); if (!A || !B) return null; const wa = hgrWho(S, A), wb = hgrWho(S, B), dK = (F => F.dieK)(hgrAhead(S, C)), P = S._a.get(A.p ? A.k : A.pay), Q = B.p; if (!P || !Q || P === Q || P === a) return null;
    return { P: P.id, Q: Q.id, x: A.k, y: B.k, xn: hgrCase(S, A), yn: hgrCase(S, B), xd: hgrCase(S, A, 'dative'), yd: hgrCase(S, B, 'dative'), xf: wa.f ? 1 : 0, yf: wb.f ? 1 : 0, xy: yrs(Math.max(1, wa.y)), yy: yrs(Math.max(1, wb.y)), kid: A.kid, xt: hgrTie(S, a, A), yt: hgrTie(S, a, B), xz: dK.includes(A.k) ? 1 : 0, yz: dK.includes(B.k) ? 1 : 0, p: 0.4, warm: hgrDays(C.warm - S.tick), other: hgrFolk(S, g, a).filter(m => m !== P && m !== Q && !kin(m, P) && !kin(m, Q)).map(m => m.id), qk: S.kids.filter(k => k.g === g.id && (k.mo === Q.id || k.fa === Q.id)).length };
  } },
  roles: { hero: 'hero', P: (S, c) => c.P, Q: (S, c) => c.Q }, near: ['P', 'Q'],
  title: (S, c) => `Слегли двое: ${c.xn} и ${c.yn}. А горшок мёда в деревне один`,
  why: [(S, c) => `${ucFirst(c.xn)}: ${[c.xy, c.xt, c.xz ? 'без помощи до тепла не доживёт' : 'может, вытянет и без мёда'].filter(Boolean).join(', ')}`, (S, c) => `${ucFirst(c.yn)}: ${[c.yy, c.yt, c.qk ? `дома ${c.qk} ${pl(c.qk, 'ребёнок', 'ребёнка', 'детей')}` : '', c.yz ? 'без помощи до тепла не доживёт' : 'может, вытянет и без мёда'].filter(Boolean).join(', ')}`, 'до тепла {=warm}'],
  opts: [
    { id: 'a', label: (S, c) => `Отдать мёд ${c.xd}`, then: (S, c) => `${ucFirst(c.xn)} встанет. ${ucFirst(c.yn)} узнает, кого вы выбрали.`, do: [['hungry', 'key', '=x', -1.5], ['hungry', 'deny', '=y', '=xd'], ['trust', 'P', 'hero', 0.3], ['trust', 'Q', 'hero', -0.25]],
      say: (S, c) => `Мёд дают по ложке, утром и вечером. ${ucFirst(c.yn)} лежит через стену и слышит, как скребут по горшку` },
    { id: 'b', label: (S, c) => `Отдать мёд ${c.yd}`, then: (S, c) => `${ucFirst(c.yn)} встанет. ${c.kid ? 'В доме {P.gen} узнают' : `${ucFirst(c.xn)} узнает`}, кого вы выбрали.`, do: [['hungry', 'key', '=y', -1.5], ['hungry', 'deny', '=x', '=yd'], ['trust', 'Q', 'hero', 0.3], ['trust', 'P', 'hero', -0.3]],
      say: (S, c) => `${ucFirst(c.yn)} берёт ложку и спрашивает: «А ${c.xf ? 'она' : 'он'}?» {hero} {you?отвечает|отвечаете}: «Ешь»` },
    { id: 'c', label: 'Разделить пополам', then: 'Хватит обоим или не хватит никому.', roll: { or: ['хватит обоим', 'не хватит никому'], p: (S, c) => c.p, win: [['hungry', 'key', '=x', -0.9], ['hungry', 'key', '=y', -0.9], ['trust', 'P', 'hero', 0.12], ['trust', 'Q', 'hero', 0.12]], lose: [['hungry', 'key', '=x', -0.15], ['hungry', 'key', '=y', -0.15], ['hungry', 'vain']],
      winSay: 'Горшок делят ножом, до крошки. На десятый день встают оба, держась друг за друга', loseSay: 'Горшок делят ножом, до крошки. Через неделю он пуст, а лежат по-прежнему двое' } },
    { id: 'd', label: 'Пусть решит вся деревня', then: 'Выберут без вас. И слово вождя станет чуть легче.', roll: { or: [(S, c) => `выберут ${c.kid ? 'ребёнка' : 'первого'}`, (S, c) => `выберут ${c.kid ? 'взрослого' : 'второго'}`], p: (S, c) => (c.kid ? 0.7 : 0.5), win: [['hungry', 'key', '=x', -1.5], ['trustAll', '=other', 'hero', -0.05]], lose: [['hungry', 'key', '=y', -1.5], ['trustAll', '=other', 'hero', -0.05]],
      winSay: (S, c) => `Спорят недолго и расходятся, не глядя друг на друга. Мёд несут туда, где лежит ${c.xn}`, loseSay: (S, c) => `Спорят недолго и расходятся, не глядя друг на друга. Мёд несут туда, где лежит ${c.yn}` } }
  ],
  def: 'c'
});

/* 10c. The first one is dead, and those who loved him remember what the chief decided */
hgrScene('grave', {
  who: 'M', deck: { w: () => 12, can(S, C, a, g) {
    const ok = id => { const m = S._a.get(id); return m && m !== a && m.group === g.id && m.age >= 15 && hgrB(C, id) < HGR_LIE; }, L = C.dead.filter(d => S.tick - d.t <= 24 && d.near && d.near.some(ok)), d = L.find(x => x.why) || L[L.length - 1]; if (!d) return null; const M = S._a.get(d.near.find(ok)), f = d.f, n = C.dead.length, t = M.trust[a.id] || 0;
    return { M: M.id, mk: M.id, dn: ucFirst(d.name), da: d.acc || (f ? 'свою дочь' : 'своего сына'), dm: d.acc || (f ? 'мою дочь' : 'моего сына'), dy: yrs(Math.max(1, d.y)), df: f, dl: hgrDays(Math.max(1, C.warm - d.t)), honey: d.why && d.why.to || '', seen: d.why && !d.why.to ? 1 : 0, ate: hgrAte(C, g), nd: n, ndt: hgrHeads(n), sol: a.sex === 'f' ? 'решила' : 'решил', p: clamp(0.5 + 0.5 * t - (d.why ? 0.2 : 0), 0.12, 0.85), mp: (C.plus || {})[M.id] || hgrB(C, M.id) < 0.7 ? 0 : 1 };
  } },
  roles: { hero: 'hero', M: (S, c) => c.M }, near: ['M'],
  title: '{M} не даёт унести {=da}',
  why: [(S, c) => `${c.dn}: ${c.dy}, до тепла оставалось ${c.dl}`, (S, c) => c.honey ? `горшок мёда вы отдали ${c.honey}` : c.seen ? `вы видели, что ${c.df ? 'она слегла' : 'он слёг'}, и миску не прибавили` : c.ate, (S, c) => c.nd > 1 ? `за зиму умерли уже ${c.ndt}` : 'это первая смерть за зиму'],
  opts: [
    { id: 'a', label: 'Сесть рядом и молчать', then: 'Просидите ночь в нетопленом доме. {M} этого не забудет.', do: [['trust', 'M', 'hero', 0.2], ['hungry', 'body', 'hero', 0.3], ['trustAll', '=folk', 'hero', 0.04], ['hungry', 'met', '=mk']], say: '{M} до утра не смотрит на {hero.acc}. Утром сам{M?|а} говорит: «Помоги поднять»' },
    { id: 'b', label: 'Сказать: «Так {=sol} я»', then: 'Правда никого не вернёт, но её запомнят. {M} либо простит, либо нет.', roll: { or: ['простит', 'не простит'], p: (S, c) => c.p, win: [['trust', 'M', 'hero', 0.3], ['trustAll', '=folk', 'hero', 0.06]], lose: [['bond', 'M', 'hero', 'enemy', '{hero?не спас|не спасла} {=dm} в голодную зиму', 0.6], ['trustAll', '=folk', 'hero', 0.06]],
      winSay: '{M} долго молчит. Потом отодвигается, чтобы {hero.dat} было где сесть', loseSay: '«Вот и живи с этим», — говорит {M}. Люди у двери молча расступаются' } },
    { id: 'c', label: 'Сказать, что хлеба нет ни у кого', then: 'Это тоже правда. Но {M} ждёт не её.', do: [['trust', 'M', 'hero', -0.2]], say: '{M} кивает, как кивают чужим. К вечеру уносят, {hero.acc} не зовут' },
    { id: 'd', label: (S, c) => `Отдать {M.dat} миску ${c.df ? 'умершей' : 'умершего'}, до самого тепла`, then: 'Хлеба от этой смерти не прибавится. Остальные промолчат, но сочтут.', need: (S, c) => c.mp, do: [['hungry', 'plus', '=mk'], ['trust', 'M', 'hero', 0.12], ['trustAll', '=folk', 'hero', -0.04]], say: '{M} ставит вторую миску рядом со своей и долго из неё не ест' }
  ],
  def: 'a'
});

/* 11. Grain with black horns */
hgrScene('ergot', {
  who: 'W', deck: { w: () => 1.4, can(S, C, a, g) {
    if (C.n < 1) return null; const W = hgrFolk(S, g, a).filter(m => m.age >= 15 && hgrB(C, m.id) < 2).sort((x, y) => hgrRoll(S, C, `ergot:${x.id}`) - hgrRoll(S, C, `ergot:${y.id}`))[0]; if (!W) return null; const u = hgrUnit(S, C), v = hgrV(Math.min(u * 20, 22)), E = hgrEaters(S, g).filter(e => e.k !== a.id).sort((x, y) => y.w - x.w || String(x.k).localeCompare(String(y.k))).slice(0, 3);
    return { W: W.id, v, vt: fmtM(v), half: hgrV(v * 0.45), ht: fmtM(hgrV(v * 0.45)), sick: E.map(e => e.k), p: 0.5, ...(o => ({ q: o ? o.id : null, qn: o ? o.name : '' }))(hgrTo(S, C, g, 2)), hw: hgrB(C, a.id) < 1.7 ? 1 : 0 };
  } },
  roles: { hero: 'hero', W: (S, c) => c.W }, near: ['W'],
  title: '{W} откопал{W?|а} в углу забытый мешок. Зерно в чёрных рожках',
  why: ['в мешке {=vt}', 'от чёрных рожков людей крутит, а бывает, и умирают', (S, c) => c.line],
  opts: [
    { id: 'a', label: 'Перебрать руками по зёрнышку', then: 'Чистого выйдет меньше половины. Зато никто не заболеет.', do: [['hungry', 'food', '=half']], say: 'Перебирают все, у кого хорошие глаза. Чёрное в одну сторону, белое в другую. Чёрного больше' },
    { id: 'b', label: 'Варить как есть', then: 'Весь мешок пойдёт в дело. Рожки либо выварятся, либо нет.', roll: { or: ['обойдётся', 'отравятся'], p: (S, c) => c.p, win: [['hungry', 'food', '=v']], lose: [['hungry', 'food', '=half'], ['hungry', 'poison', 0.7]],
      winSay: 'Каша серая и горчит. Все живы, и никто не благодарит', loseSay: 'К ночи троих скручивает так, что их держат вчетвером. Утром остаток мешка закапывают за околицей, держа подальше от лица' } },
    { id: 'c', label: 'Сначала съесть {=sam} и подождать', then: 'Обойдётся — все поверят и будут есть. Не обойдётся — сляжете вы один.', need: (S, c) => c.hw, roll: { or: ['обойдётся', 'отравитесь'], p: (S, c) => c.p, win: [['hungry', 'food', '=v'], ['trustAll', '=folk', 'hero', 0.08]], lose: [['hungry', 'body', 'hero', 0.9], ['trustAll', '=folk', 'hero', 0.06]],
      winSay: '{hero} {you?съедает|съедаете} полную миску при всех и {you?сидит|сидите} на лавке, а деревня смотрит. К утру {hero} всё ещё {you?сидит|сидите}. Тогда варят на всех', loseSay: '{hero} {you?приходит|приходите} в себя на третий день. Мешка уже нет. {W} говорит, что {hero} {hero?спорил|спорила|спорили} с покойниками и всех {hero?переспорил|переспорила|переспорили}' } },
    { id: 'd', label: 'Выменять в «{=qn}» на хорошее зерно и промолчать', then: 'Получите столько же чистого. Есть это будут чужие дети.', need: (S, c) => c.q != null, roll: { or: ['не догадаются', 'догадаются'], p: 0.5, win: [['hungry', 'swap', '=v'], ['hostile', '=g1', '=q', 0.1]], lose: [['hungry', 'swap', '=v'], ['hostile', '=g1', '=q', 0.8], ['rep', 'hero', -0.15]],
      winSay: 'В «{=qn}» говорят спасибо и насыпают полные мешки. {W} всю дорогу назад молчит', loseSay: 'Через неделю из «{=qn}» приходит человек. Он ставит у ваших ворот пустой мешок с чёрной пылью на дне и уходит, не постучав' } },
    { id: 'e', label: hgrIce('Утопить в проруби', 'Утопить в реке'), then: 'Никто не отравится: ни ваши, ни чужие. {W} будет смотреть, как тонет еда.', do: [['trust', 'W', 'hero', -0.05]], say: 'Мешок уходит под воду. {W} ещё долго стоит и смотрит туда, будто он может передумать' }
  ],
  def: 'a'
});

/* 12. The cattle */
const HGR_BEAST = { goat: ['коза', 'козу', 'коз', 'козы', 4], sheep: ['овца', 'овцу', 'овец', 'овцы', 4], pig: ['свинья', 'свинью', 'свиней', 'свиньи', 6], cow: ['корова', 'корову', 'коров', 'коровы', 13] };
const hgrHead = g => Object.keys(HGR_BEAST).map(k => ({ k, n: Math.floor(animalCount(g, k)) })).filter(x => x.n >= 1);
hgrScene('herd', {
  who: 'W', deck: { w: (S, C) => (hgrAhead(S, C).ok ? 0.5 : 2), can(S, C, a, g) {
    if (hgrSafe(S, C)) return null;
    const H = hgrHead(g), all = H.reduce((s, x) => s + x.n * HGR_BEAST[x.k][4], 0); if (!H.length || all < hgrUnit(S, C) * 8) return null; const W = hgrFolk(S, g, a).filter(m => m.age >= 16 && hgrB(C, m.id) < 2.2).sort((x, y) => (y.herd || 0) - (x.herd || 0) || x.id - y.id)[0]; if (!W) return null;
    const heads = H.reduce((s, x) => s + x.n, 0), some = Math.max(1, Math.round(heads / 3)), take = n => { let left = n, v = 0; const o = {}; for (const x of H.slice().sort((p, q) => HGR_BEAST[p.k][4] - HGR_BEAST[q.k][4])) { const t = Math.min(left, x.n); if (t) { o[x.k] = t; v += t * HGR_BEAST[x.k][4]; left -= t; } } return { o, v: hgrV(v * 0.8) }; };
    const s = take(some), f = take(heads); return { W: W.id, own: (W.herd || 0) >= 1 ? 1 : 0, heads, ht: `${heads} ${pl(heads, 'голова', 'головы', 'голов')}`, some, st: `${some} ${pl(some, 'голову', 'головы', 'голов')}`, so: s.o, sv: s.v, svt: fmtM(s.v), fo: f.o, fv: f.v, fvt: fmtM(f.v), hay: hgrV(hgrUnit(S, C) * 1.5) };
  } },
  roles: { hero: 'hero', W: (S, c) => c.W }, near: ['W'],
  title: 'В хлеву {=ht} скота, и {W} не спускает с {=them} глаз',
  prep(S, c) { c.them = c.heads === 1 ? 'неё' : 'них'; },
  why: [(S, c) => c.line, 'весной скот даст молоко и приплод, если до весны доживёт', (S, c) => c.own ? 'часть этого скота — {W.gen}' : ''],
  opts: [
    { id: 'a', label: 'Забить {=st}', then: 'Еда будет сразу. Стадо поредеет, но останется.', do: [['hungry', 'kill', '=so'], ['hungry', 'food', '=sv', 'мяса'], ['trust', 'W', 'hero', -0.05]], say: 'Выбирают, кого не жалко, и не могут выбрать. В конце концов берут тех, кто ближе к двери' },
    { id: 'b', label: 'Забить всех', then: 'Мяса хватит надолго. Весной не будет ни молока, ни стада.', need: (S, c) => c.heads > c.some, do: [['hungry', 'kill', '=fo'], ['hungry', 'food', '=fv', 'мяса'], ['trust', 'W', 'hero', -0.2]], say: 'К вечеру в хлеву тихо. {W} закрывает дверь на засов, хотя закрывать там больше некого' },
    { id: 'c', label: 'Не трогать', then: 'Весной будет с чего начать. Сейчас легче не станет.', do: [['trust', 'W', 'hero', 0.12]], say: '{W} уходит спать в хлев. Говорит, там теплее. Топор {W?он|она} берёт с собой' }
  ],
  def: 'c'
});

/* 13. What was found under the hero's own floor */
hgrScene('face', {
  who: 'T', deck: { w: (S, C) => 1 + C.n * 0.5, can(S, C, a, g) {
    if (!C.stash || C.stash < 1 || C.n < 2) return null; const T = hgrFolk(S, g, a).filter(m => m.age >= 14 && m.id !== a.spouse && !kin(m, a)).sort((x, y) => (x.trust[a.id] || 0) - (y.trust[a.id] || 0) || x.id - y.id)[0]; if (!T) return null; const v = yardNum(C.stash);
    return { T: T.id, v, vt: fmtM(v), half: yardNum(v / 2), ht: fmtM(yardNum(v / 2)), dead: C.dead.length, dn: C.dead.length ? C.dead[C.dead.length - 1].name : '', p: clamp(0.3 + 0.5 * avg(hgrFolk(S, g, a), m => m.trust[a.id] || 0) + 0.3 * (a.rep || 0) - 0.15 * C.dead.length, 0.1, 0.8), q2: clamp(0.35 + 0.3 * (1 - T.norm), 0.2, 0.7) };
  } },
  roles: { hero: 'hero', T: (S, c) => c.T }, near: ['T'],
  title: '{T} стоит на пороге: «У вас доска под столом новая»',
  why: ['под этой доской {=vt} зерна', '{T} {T?пришёл один|пришла одна} и пока никому не {T?сказал|сказала}', (S, c) => c.dead ? `этой зимой в деревне уже умерли: ${c.dn}${c.dead > 1 ? ' и не только' : ''}` : (c.line)],
  opts: [
    { id: 'a', label: 'Отнести всё в амбар и сказать как есть', then: 'Хлеба прибавится. Простят не все.', do: [['hungry', 'bare', 1], ['trustAll', '=folk', 'hero', -0.1], ['rep', 'hero', -0.05]], say: '{hero} {you?несёт|несёте} мешок через всю деревню днём, чтобы видели. Никто не помогает и никто не ругается. Это хуже' },
    { id: 'b', label: 'Сказать, что берегли это для детей на самый крайний день', then: 'Поверят — выйдет, что вы были правы. Не поверят — потеряете больше, чем мешок.', roll: { or: ['поверят', 'не поверят'], p: (S, c) => c.p, win: [['hungry', 'bare', 1], ['trustAll', '=folk', 'hero', 0.03]], lose: [['hungry', 'bare', 1], ['trustAll', '=folk', 'hero', -0.2], ['rep', 'hero', -0.1]],
      winSay: '«Значит, был запас, — говорят у амбара. — Умный у нас вождь». {T} молчит', loseSay: '«Для детей, — повторяет {T}. — А какой сегодня день?» В доме становится очень тихо' } },
    { id: 'c', label: 'Поделиться с {T.ins} пополам', then: 'Возьмёт — будете молчать вдвоём. Не возьмёт — узнают все.', roll: { or: ['возьмёт', 'не возьмёт'], p: (S, c) => c.q2, win: [['hungry', 'share', 0.5], ['bond', 'T', 'hero', 'debt', 'мы вместе промолчали в голодную зиму', 0.4]], lose: [['hungry', 'bare', 1], ['trustAll', '=folk', 'hero', -0.24], ['rep', 'hero', -0.1]],
      winSay: '{T} взвешивает мешочек в руке. «Доску замените, — говорит {T?он|она} с порога. — Новая очень»', loseSay: '{T} смотрит на мешочек, потом на {hero.acc}. Выходит {T?он|она} молча и дверь не закрывает. К обеду знает вся деревня' } }
  ],
  def: 'a'
});

/* 14. The last weeks: there is nothing left */
hgrScene('last', {
  who: 'W', deck: { w: () => 7, can(S, C, a, g) {
    const A = hgrAhead(S, C), left = C.warm - S.tick; if (left > 62 || left < 8 || A.ok || A.days > left - 6) return null; const W = hgrFolk(S, g, a).filter(m => m.age >= 16).sort((x, y) => hgrB(C, x.id) - hgrB(C, y.id) || x.id - y.id)[0], q = hgrTo(S, C, g, 2.6); if (!W) return null; const u = hgrUnit(S, C), v = q ? hgrV(Math.min(u * left * 0.55, q.treasury * 0.4)) : 0, sea = S._coast ? 1 : 1;
    return { W: W.id, d: A.days, q: q && v >= 3 ? q.id : null, qn: q ? q.name : '', L2: q ? q.leader : null, v, vt: fmtM(v), back: hgrV(v * 2.5), backt: fmtM(hgrV(v * 2.5)), vs: hgrV(u * left * 0.5), seed: C.seed || 0, sd: C.seed ? fmtM(C.seed) : '', stash: C.stash ? yardNum(C.stash) : 0, stt: C.stash ? fmtM(yardNum(C.stash)) : '', p: 0.6, sea };
  } },
  roles: { hero: 'hero', W: (S, c) => c.W }, near: ['W'],
  title: (S, c) => c.d > 0 ? `${ucFirst(hgrDays(c.d))}, и амбар пуст` : 'Амбар пуст',
  why: ['до тепла ещё {=left}, едоков {=n}', 'лёд уже темнеет, но держится'],
  opts: [
    { id: 'a', label: 'Увести всех на берег, к полыньям', then: 'Там ракушки и рыба подо льдом. Дойдут не все одинаково: слабых понесут.', roll: { or: ['прокормитесь', 'придётся вернуться'], p: (S, c) => c.p, win: [['hungry', 'food', '=vs', 'рыбы и ракушек'], ['hungry', 'tired', 0.15]], lose: [['hungry', 'food', 3, 'ракушек'], ['hungry', 'tired', 0.4]],
      winSay: 'Живут под перевёрнутыми лодками и едят то, что раньше выбрасывали. Дети говорят, что это лучшая зима в их жизни', loseSay: 'На берегу ветер такой, что костёр ложится. Через три дня идут назад. Несут уже больше людей, чем несли туда' } },
    { id: 'b', label: 'Просить {=vt} в «{=qn}» под любую отдачу', then: 'Дадут сейчас. Осенью отдадите {=backt} из своего запаса или нарушите слово.', need: (S, c) => c.q != null, do: [['hungry', 'beg', '=v'], ['hungry', 'food', '=v']], say: 'В «{=qn}» слушают, не перебивая. Потом называют цену. {hero} {you?соглашается|соглашаетесь} раньше, чем там договаривают' },
    { id: 'c', label: 'Съесть семена, {=sd}', then: 'Осенью соберёте втрое меньше обычного. Но до осени доживут.', need: (S, c) => c.seed > 0, do: [['hungry', 'seed', 1]], say: '{W} сам{W?|а} развязывает мешок. Никто никого не уговаривает' },
    { id: 'd', label: 'Вынести из-под пола свои {=stt}', then: 'Хлеб будет. И все поймут, что он был.', need: (S, c) => c.stash > 0, do: [['hungry', 'bare', 1], ['trustAll', '=folk', 'hero', -0.06]], say: '{hero} {you?ставит|ставите} мешок посреди двора и {you?отходит|отходите}. «Ешьте, — {you?говорит|говорите} {hero}. — Потом спросите»' },
    { id: 'e', label: 'Делить крошки и ждать', then: 'Кто сильнее, дотянет.', do: [['hungry', 'mode', 'third']], say: 'Последнее зерно считают по одному. {W} сбивается, и начинают сначала' }
  ],
  def: 'e'
});

/* 15. The ice goes */
hgrScene('spring', {
  who: 'W',
  when(S, a) {
    const C = hgrOf(S), g = C && S._g.get(C.g); if (!C || C.st !== 'spring') return null; const M = hgrFolk(S, g, a).filter(m => m.age >= 16), W = M.slice().sort((x, y) => (hgrB(C, x.id) >= HGR_LIE) - (hgrB(C, y.id) >= HGR_LIE) || (y.trust[a.id] || 0) - (x.trust[a.id] || 0) || x.id - y.id)[0]; if (!W) return null; const n = C.dead.length, X = C.hid0 && S._a.get(C.hid0), names = C.dead.map(d => d.name);
    return { g1: g.id, W: W.id, X: X && X.group === g.id && X !== W ? X.id : null, xn: X ? X.name : '', n, lived: hgrHeads(C.lived), all: M.map(m => m.id), fish: measN(C.fish), names: names.length > 3 ? `${names.slice(0, 3).join(', ')} и ещё ${names.length - 3}` : crownNames(names), rest: C.rest >= 1 ? measN(C.rest) : '', home: C.home || 0, v: hgrV(Math.min(g.treasury * 0.5, C.lived * 0.8)), vt: fmtM(hgrV(Math.min(g.treasury * 0.5, C.lived * 0.8))) };
  },
  roles: { hero: 'hero', W: (S, c) => c.W, X: (S, c) => c.X ?? c.W }, near: ['W'],
  title: (S, c) => c.n ? '{W} прибегает с реки: «Лёд пошёл! Рыба сама в руки идёт»' : '{W} прибегает с реки: «Лёд пошёл! Все живы, а лёд пошёл!»',
  why: [(S, c) => c.n ? `до тепла дожили ${c.lived}, не дожили: ${c.names}` : 'до тепла дожили все, {=lived}', (S, c) => c.rest ? `в амбаре осталось ${c.rest}` : 'амбар выметен до пола', (S, c) => c.home ? c.n > 1 ? 'соседские дети дожили все. Их забирают домой, и на них стараются не смотреть' : 'чужих детей забирают домой, и они плачут, что надо уходить' : 'первой рыбы взяли {=fish}'],
  opts: [
    { id: 'a', label: 'Сварить всю первую рыбу и сесть за один стол', then: 'Уйдёт {=vt}. Эту зиму запомнят по последнему дню.', do: [['hungry', 'feast', '=v'], ['trustAll', '=all', 'hero', 0.1]], say: 'Едят до ночи, и никто не смотрит в чужую миску. Кто-то засыпает прямо за столом, с ложкой в руке' },
    { id: 'b', label: 'Сначала похоронить тех, кто не дожил', then: 'Всю зиму земля была мёрзлая. Их родные запомнят, что вы не начали с рыбы.', need: (S, c) => c.n > 0, do: [['trustAll', '=all', 'hero', 0.07], ['rep', 'hero', 0.04], ['hungry', 'done']], say: 'Копают все, по очереди. {hero} {you?называет|называете} каждого по имени: {=names}. Потом идут к реке' },
    { id: 'c', label: 'Сказать при всех, кто прятал хлеб', then: (S, c) => `${c.xn} больше не поднимет глаз. Остальным будет легче: виноват кто-то другой.`, need: (S, c) => c.X != null, do: [['bond', 'X', 'hero', 'enemy', '{hero?назвал|назвала} меня вором при всех', 0.7], ['trustAll', '=all', 'hero', 0.09], ['hungry', 'done']], say: '{X} стоит посреди двора, и вокруг {X?него|неё} сразу становится много места' },
    { id: 'd', label: 'Попросить у людей прощения за эту зиму', then: 'Кто-то простит, кто-то поймёт, что было за что.', need: (S, c) => c.n > 0, do: [['trustAll', '=all', 'hero', 0.05], ['rep', 'hero', 0.05], ['hungry', 'done']], say: '{hero} {you?говорит|говорите} коротко. Долго никто не отвечает. Потом {W} протягивает {hero.dat} рыбу: «Держи. Горячая»' },
    { id: 'e', label: 'Отправить всех чинить сети: зима ещё будет', then: 'Без праздника. Зато рыбы возьмёте больше.', do: [['hungry', 'nets', '=v'], ['trustAll', '=all', 'hero', -0.03]], say: '«Даже во сне считает», — говорят про {hero.acc} на берегу. Но сети чинят' }
  ],
  def: 'a'
});

/* --- what an answer does --- */
function hgrDo(S, sc, mode, x, y) {
  const c = sc.c, a = S._a.get(S.hero.id), C = hgrOf(S), g = C && S._g.get(C.g); if (!C || !g) return;
  const val = v => typeof v === 'string' && v[0] === '=' ? (v[1] === '-' ? -c[v.slice(2)] : c[v.slice(1)]) : v, body = (k, d) => { C.body[k] = clamp(hgrB(C, k) + d, 0, k === a.id ? 2.9 : 2.95); }, P = r => (r === 'hero' ? a : S._a.get(sc.cast[r]));
  const food = v => { if (v < 0) v = -Math.min(-v, Math.max(0, g.treasury)); g.treasury += v; g.grain = clamp((g.grain || 0) + v, 0, Math.max(0, g.treasury)); return v; };
  const pay = () => { const G = c.G; if (!G) return; if (G.k === 'tools') g.tools = Math.max(0, (g.tools || 0) - G.n); else g[G.k] = Math.max(0, (g[G.k] || 0) - G.n); const q = S._g.get(c.q); if (q) q[G.k] = (q[G.k] || 0) + G.n; };
  switch (mode) {
    case 'next': hgrNext(S, C); break;
    // the rain
    case 'save': C.add = Math.round((C.add + val(x)) * 10) / 10; break;
    case 'tired': for (const e of hgrEaters(S, g)) if (!e.kid && e.k !== a.id || C.st === 'on') body(e.k, x); break;
    case 'wood': g.wood = Math.max(0, (g.wood || 0) - val(x)); break;
    case 'buy': { const q = S._g.get(c.q), v = q ? Math.min(val(x), Math.max(0, q.treasury)) : 0; if (!v) break; q.treasury -= v; pay(); if (C.st === 'rain') { C.add = Math.round((C.add + v) * 10) / 10; C.sold = q.id; } else food(v); break; }
    case 'wait': C.step = 'wait'; break;
    // the store
    case 'pool': hgrPool(S, C, a, g, 0); C.step = 'bowl'; C.hid0 = C.hid ? C.hid.id : null; break;
    case 'stash': hgrPool(S, C, a, g, val(x)); C.step = 'bowl'; C.hid0 = C.hid ? C.hid.id : null; break;
    case 'pool2': hgrPool(S, C, a, g, 0); C.mode = 'half'; C.hid0 = C.hid ? C.hid.id : null; break;
    case 'fed': { const poor = (c.poor || []).map(id => S._a.get(id)).filter(Boolean), rich = (c.rich || []).map(id => S._a.get(id)).filter(Boolean); rich.forEach((r, i) => { const q = poor[i % poor.length], v = r.wealth * 0.4; r.wealth -= v; q.wealth += v; bump(q, r, 0.15); }); break; }
    case 'mood': for (const m of hgrFolk(S, g, a)) bump(m, a, (c.richs || []).includes(m.id) ? -0.12 : 0.05); break;
    case 'each': C.own = 1; C.mode = 'half'; hgrStart(S, C); break;
    case 'bowl': C.mode = x; C.bowlT = S.tick; if (C.st !== 'on') hgrStart(S, C); break;
    case 'mode': C.mode = x; C.bowlT = S.tick; break;
    // the winter
    case 'food': sc.c.got = food(val(x)); break;
    case 'body': { const p = P(x); if (p) body(p.id, y); break; }
    case 'kid': case 'key': body(val(x), y); break;
    case 'kidsUp': for (const k of c.kids || []) body(k, -x); break;
    case 'poison': for (const k of c.sick || []) body(k, x); break;
    case 'sent': C.sent = sc.cast[x]; break;
    case 'cut': { const p = P(x); if (p) { C.cut[p.id] = 1; } break; }
    case 'plus': C.plus[val(x)] = 1; (C.bedded || (C.bedded = [])).push(val(x)); break;
    case 'bedded': (C.bedded || (C.bedded = [])).push(val(x)); break;
    case 'deny': (C.deny || (C.deny = {}))[val(x)] = { to: y ? val(y) : '' }; break;
    case 'met': { const N = S.hero.near, id = val(x); if (N && N.open) N.open = N.open.filter(o => o.w !== id || o.k !== 'grief'); break; } // he has been in this house already
    case 'dip': C.stash = Math.max(0, C.stash - val(x)); C.dipped = 1; break;
    case 'hid': { const D = C.hid, X = D && S._a.get(D.id); if (!D) break; const v = Math.round(D.v * x * 10) / 10; food(v); if (X) X.wealth += 0; D.v = Math.round((D.v - v) * 10) / 10; if (x) C.told = 1; if (D.v < 0.1) { D.out = 1; C.hid = null; } break; }
    case 'bare': food(C.stash || 0); C.stash = 0; break;
    case 'share': { const v = (C.stash || 0) * x, T = P('T'); C.stash = Math.round((C.stash - v) * 10) / 10; if (T) T.wealth += v; break; }
    case 'out': { const X = P(x); if (!X) break; const kids = S.kids.filter(k => k.g === g.id && (k.mo === X.id || k.fa === X.id)), sp = X.spouse && S._a.get(X.spouse); for (const k of kids) delete C.body[hgrKidKey(k)]; delete C.body[X.id]; if (sp && sp.group === g.id && sp !== a) { delete C.body[sp.id]; leave(S, sp, 'move'); } powerExile(S, X, g, a, C.ev); C.outs = (C.outs || 0) + 1; break; }
    case 'seed': { const v = Math.round((C.seed || 0) * x * 10) / 10, full = C.seed0 || (C.seed0 = C.seed); food(v); C.seed = Math.round((C.seed - v) * 10) / 10; if (v) g.sow = { k: Math.round((0.35 + 0.65 * (C.seed / full)) * 100) / 100, till: C.warm + 260 }; break; }
    case 'send': { const q = S._g.get(c.q), v = -food(-val(x)); if (q) { q.treasury += v; q.grain = (q.grain || 0) + v; } break; }
    case 'guests': C.guests = val(x); break;
    case 'beg': { const q = S._g.get(c.q), v = val(x), L = q && S._a.get(q.leader); if (!q) break; q.treasury = Math.max(0, q.treasury - v); if (L) oathGive(S, { k: 'grain', by: a.id, to: L.id, what: { v: c.back }, due: C.warm + 260, wit: [] }); break; }
    case 'kill': { const o = val(x) || {}; for (const k in o) { if (k === 'goat') g.goats = Math.max(0, (g.goats || 0) - o[k]); else if (g.livestock) g.livestock[k] = Math.max(0, (g.livestock[k] || 0) - o[k]); } break; }
    case 'levy': for (const [id, v] of c.pay || []) { const o = S._g.get(id), w = o ? Math.min(v * x, Math.max(0, o.treasury)) : 0; if (o) o.treasury -= w; food(w); } break;
    case 'swap': { const o = S._g.get(c.q), v = val(x); if (o) o.treasury = Math.max(0, o.treasury - v); food(v); break; }
    // the spring
    case 'feast': food(-val(x)); for (const m of hgrFolk(S, g, a)) { m.res = Math.max(0, (m.res || 0) - 0.15); m.energy = Math.min(1, m.energy + 0.15); } hgrStop2(S, C); break;
    case 'nets': food(val(x)); hgrStop2(S, C); break;
    case 'done': hgrStop2(S, C); break;
  }
}
const hgrStop2 = (S, C) => { C.st = 'end'; C.end = S.tick; C.how = C.dead.length ? 'some' : 'all'; };
function hgrStart(S, C) { C.st = 'on'; C.step = 'on'; C.at = S.tick + 9; C.turn = null; const g = S._g.get(C.g); for (const id of g.members) { const m = S._a.get(id); if (m) m.thin = 1; } }

/* --- what an answer promises, on the button --- */
function hgrGives(S, sc, e, add) {
  const c = sc.c, m = e[1], C = hgrOf(S), a = S._a.get(S.hero.id), g = C && S._g.get(C.g); if (!C || !g) return;
  const val = v => typeof v === 'string' && v[0] === '=' ? (v[1] === '-' ? -c[v.slice(2)] : c[v.slice(1)]) : v, keyWho = k => { const x = hgrEaters(S, g).find(q => q.k === k); return x ? { n: ucFirst(hgrCase(S, x)), f: hgrWho(S, x).f } : null; };
  const food = (v, w) => { v = v < 0 ? -Math.min(-v, Math.max(0, g.treasury)) : v; if (Math.abs(v) < 0.05) return; const d = C.st === 'on' ? hgrSpan(S, C, v) : 0; add(`${v < 0 ? '−' : '+'}${fmtM(yardNum(Math.abs(v)))} ${w || 'зерна'}${d ? `: ${v < 0 ? `на ${hgrDays(d)} меньше` : `ещё на ${hgrDays(d)}`}` : ''}`, v < 0 ? 'pay' : 'gain'); };
  const force = (w, d) => w && Math.abs(d) >= 0.25 && add(`${w.n} ${d > 0 ? `${w.f ? 'ослабнет' : 'ослабнет'}` : 'окрепнет'}`, d > 0 ? 'bad' : 'good');
  if (m === 'save') add(`уцелеет ещё ${fmtM(val(e[2]))}`, 'gain'); else if (m === 'tired') add('все потеряют силы', 'bad'); else if (m === 'wood') add(`−${val(e[2])} брёвен`, 'pay');
  else if (m === 'buy') { if (C.st === 'rain') add(`+${fmtM(val(e[2]))} зерна`, 'gain'); else food(val(e[2])); if (c.G) add(`отдадите ${c.pay}`, 'pay'); }
  else if (m === 'pool' || m === 'stash') { add('миски у всех одинаковые', ''); if (m === 'stash') add(`у вас под полом ${fmtM(val(e[2]))}`, 'word'); } else if (m === 'mood') { if (c.rich) add(`${c.rich} ${pl(c.rich, 'запасливый обидится', 'запасливых обидятся', 'запасливых обидятся')}`, 'bad'); } else if (m === 'each') add('миска у каждого своя', ''); else if (m === 'pool2') add('миски станут одинаковыми', ''); else if (m === 'fed') add('голодных накормят соседи', 'good');
  else if (m === 'bowl') { const A = hgrAhead(S, C, e[2]); add(hgrFate(A), !A.ok || A.die ? 'bad' : A.lie ? '' : 'good'); if (!A.ok && A.die0 + A.lie0) add(`ещё раньше ${hgrFall(A.die0, A.lie0)}`, 'bad'); }
  else if (m === 'food') food(val(e[2]), e[3]); else if (m === 'swap') food(val(e[2])); else if (m === 'levy') food(c.v * e[2]); else if (m === 'body') { const p = e[2] === 'hero' ? null : S._a.get(sc.cast[e[2]]); if (e[2] === 'hero') add(e[3] > 0 ? 'вы ослабнете' : 'вы окрепнете', e[3] > 0 ? 'bad' : 'good'); else if (p && e[3] > 0.3 || p && e[3] < 0) force({ n: p.name, f: p.sex === 'f' }, e[3]); }
  else if (m === 'kid' || m === 'key') force(keyWho(val(e[2])), e[3]); else if (m === 'vain') add('не встанет никто', 'bad'); else if (m === 'kidsUp') add('дети окрепнут', 'good'); else if (m === 'poison') add('трое слягут или ослабнут', 'bad');
  else if (m === 'cut') { const p = S._a.get(sc.cast[e[2]]); if (p) add(`${p.name} будет слабеть быстрее`, 'bad'); } else if (m === 'plus') { const x = hgrEaters(S, g).find(z => z.k === val(e[2])), D = HGR_MODE[C.mode]; force(keyWho(val(e[2])), -1); if (x) add(`до тепла съест лишних ${fmtM(yardNum((1.5 - (x.kid ? D.k : D.r)) * x.need * (C.warm - S.tick)))}`, 'pay'); }
  else if (m === 'dip') add(`из-под пола −${fmtM(val(e[2]))}`, 'pay'); else if (m === 'hid') { if (e[2] && C.hid) food(C.hid.v * e[2]); } else if (m === 'bare') food(C.stash || 0); else if (m === 'share') add(`у вас останется ${fmtM(yardNum((C.stash || 0) * (1 - e[2])))}`, 'pay');
  else if (m === 'out') add(`едоков на ${c.fam} меньше`, ''); else if (m === 'seed') { if (e[2]) { food((C.seed || 0) * e[2]); add(e[2] === 1 ? 'осенью урожай втрое меньше' : 'осенью урожай меньше на треть', 'bad'); } else add('семена останутся', 'good'); }
  else if (m === 'send') food(-val(e[2])); else if (m === 'guests') { const day = val(e[2]) * HGR_EAT_KID * (C.warm - S.tick); add(`за зиму съедят ${fmtM(yardNum(day))}`, 'pay'); } else if (m === 'beg') add(`осенью отдать ${fmtM(c.back)}`, 'word');
  else if (m === 'kill') { const n = Object.values(val(e[2]) || {}).reduce((s, v) => s + v, 0); add(`−${n} ${pl(n, 'голова', 'головы', 'голов')} скота`, 'pay'); } else if (m === 'feast') add(`из общего запаса −${fmtM(val(e[2]))}`, 'pay'); else if (m === 'nets') add(`в общий запас +${fmtM(val(e[2]))}`, 'gain');
}
