/* ---------- Свои случаи у каждого дела (docs/HERO.md): the season's work brings what belongs to it ---------- */
// Played by hand: a season at the gatherings passed without one evening told, a retainer had no question in every third
// season, and serving always brought the same two. So every work has now something of its own, and it is about people
// who are really there: by whom to sit down at the fire (and what is true of each), a mate asleep on his watch, a lad
// from the next village at the fence, a neighbour who asks what he gets for his support, a host who lets something slip,
// an old oak and the one who loves it. What was already met comes last (seasonCase), and a season with nothing told
// yet does not wait for luck.
const ownG = (now, odds, win, lose, yes, no) => ({ now: now || [], odds: odds || '', win: win || [], lose: lose || [], ...(yes && { yes, no }) });
const ownMore = o => [`${o.name} станет доверять вам больше`, 'good'], ownMuch = o => [`${o.name} станет доверять вам намного больше`, 'good'], ownLess = o => [`${o.name} станет доверять вам меньше`, 'bad'];
const ownRoll = (S, k, p) => dramaRoll(S, `own:${k}:${S.tick}`) < p;

/* --- by whom to sit down: one true thing of each, and never the same for two --- */
function courtTraits(S, a, o) {
  const out = [], push = (k, t, say) => out.push({ k, t, say }), g = S._g.get(o.group), L = g && S._a.get(g.leader), dead = id => id != null && !S._a.has(id);
  if (L && (o.father === L.id || o.mother === L.id)) push('chief', `${fem(o, 'Сын', 'Дочь')} вождя. Кто сидит рядом, про того вождю расскажут к утру.`, `«${fem(L, 'Отец', 'Мать')} спросит, кто это был, — говорит ${o.name}. — Что ${fem(L, 'ему', 'ей')} сказать?»`);
  if (kidsOf(S, o) > 0) push('kid', `${fem(o, 'Один', 'Одна')} растит ребёнка.`, `«У меня дома ребёнок, — говорит ${o.name} сразу. — Это чтобы потом не говорили, что не ${fem(o, 'предупреждал', 'предупреждала')}»`);
  else if (o.widowT != null) push('widow', `${fem(o, 'Вдовец', 'Вдова')}. Смеётся редко, зато по делу.`, `«Можешь не хвастаться, — говорит ${o.name}. — Я уже знаю, чем это кончается»`);
  const z = S.agents.filter(m => m !== a && m.sex === a.sex && !m.spouse && m.age >= WED_AGE && m.age < 46 && m.group === o.group && !kin(m, o) && (o.trust[m.id] || 0) > 0.3).sort((p, q) => (o.trust[q.id] || 0) - (o.trust[p.id] || 0))[0];
  if (z) push('taken:' + z.id, `Рядом обычно сидит ${z.name}. Сегодня ${fem(z, 'он опаздывает', 'она опаздывает')}.`, `${z.name} приходит, видит вас рядом с ${ins(o)} и уходит к другому костру. Громко`);
  if ((o.trust[a.id] || 0) < -0.05) push('cold', 'Вас пока недолюбливает. И не скрывает.', `${o.name} двигается. Непонятно, чтобы освободить вам место или чтобы сесть подальше`);
  if (g && livingHouses(g).some(h => h.owner === o.id)) push('house', `${fem(o, 'У него', 'У неё')} своя изба.`, `«Все сперва про избу спрашивают, — говорит ${o.name}. — Ну, спрашивай»`);
  if (o.master && TITLE[o.master]) push('master', `Лучшие руки на деревне: ${TITLE[o.master]}.`, `${o.name} весь вечер строгает ложку и ни разу не смотрит на нож. На вас смотрит дважды`);
  if (o.group !== a.group && g) push('far', `Из «${g.name}». Идти далеко, зато там о вас ещё ничего не рассказали.`, `«У нас так же сидят, — говорит ${o.name}. — Только поют хуже»`);
  if (dead(o.father) && dead(o.mother)) push('orphan', `Родителей нет. Решает всё ${fem(o, 'сам', 'сама')}.`, `«Меня обычно провожает собака, — говорит ${o.name}. — Сегодня отпущу её пораньше»`);
  if ((o.ambition || 0) > 0.6) push('bold', 'Хочет от жизни большего, чем корова и грядка.', `«А тебе чего надо от жизни? — спрашивает ${o.name}. — Только не говори, что корову»`);
  if (o.wealth >= 8) push('rich', `Хлеба ${fem(o, 'у него', 'у неё')} вдоволь: ${fmtM(o.wealth)}.`, `${o.name} режет хлеб на всех, а вам отрезает толще`);
  if (o.wealth < 0.8) push('poor', `Живёт впроголодь и ${fem(o, 'сам об этом', 'сама об этом')} не скажет.`, `${o.name} отказывается от пирога. Потом, когда никто не смотрит, съедает два куска. Вы смотрели, но промолчали`);
  if (o.age - a.age >= 5) push('older', `Старше вас: ${yrsOld(o)}.`, `«Когда я ${fem(o, 'сидел', 'сидела')} тут в твои годы, — говорит ${o.name}, — костёр был больше»`);
  if (a.age - o.age >= 5) push('younger', `Моложе вас: ${yrsOld(o)}.`, `«А правда, что раньше зимы были холоднее?» — спрашивает ${o.name}. Вам не так много лет, но вы рассказываете`);
  if (a.faith && o.faith && a.faith !== o.faith) push('faith', 'Молится иначе, чем вы.', `«У вас и правда нельзя свистеть в доме? — спрашивает ${o.name}. — А если очень хочется?»`);
  if ((o.trust[a.id] || 0) > 0.15) push('warm', 'С вами уже ладит.', `${o.name} двигается раньше, чем вы успели спросить`);
  const plain = [['quiet', 'Больше слушает, чем говорит.', `Весь вечер говорите вы. ${o.name} кивает и, кажется, всё запоминает`], ['loud', 'Смеётся громче всех.', `${o.name} смеётся над вашей историей. До смешного места вы ещё не дошли`],
    ['pie', 'Сидит ближе всех к пирогу.', `${o.name} отдаёт вам половину своего пирога. На посиделках это почти признание`], ['song', 'Поёт. Не всегда ту песню, что остальные.', `${o.name} поёт вам на ухо. Слова знает не все, но поёт все`], ['smoke', 'Дым от костра всегда идёт в эту сторону.', `Дым ест глаза, и к ночи вы с ${ins(o)} оба в слезах. Со стороны, говорят, выглядело трогательно`]];
  for (let i = 0; i < plain.length; i++) push(...plain[(o.id + i) % plain.length]);
  return out;
}
function courtCircle(S, a, T) {
  const seen = new Set();
  return (T.who || []).map(id => S._a.get(id)).filter(o => o && !o.spouse && o.age >= 18).slice(0, 3).map(o => { const q = courtTraits(S, a, o).find(y => !seen.has(y.k)) || courtTraits(S, a, o).at(-1); seen.add(q.k); return { id: o.id, ...q }; });
}

/* --- what a host lets slip: only what is true in the village now, and only what there is to tell --- */
function slipTalk(S, g, a, o) {
  const L = S._a.get(g.leader), ms = caseAdults(S, g, a).filter(m => m !== o), out = [], low = (id, m) => m.trust[id] || 0;
  const foe = ms.filter(m => m.id !== a.spouse && low(a.id, m) < -0.05).sort((p, q) => low(a.id, p) - low(a.id, q) || p.id - q.id)[0];
  if (foe) { const b = bondOf(foe, a), cause = b && BOND_W[b[0]] < 0 && b[3] ? `Говорит: „${b[3].replace(/[«»„“]/g, '')}“` : `Спроси за что, ${fem(foe, 'сам', 'сама')} не вспомнит`; out.push(['foe', 'Спросить, кто вас не любит', 'Такое лучше узнать от того, кому вы помогаете.', 'узнаете, кто вас не любит', `«${foe.name}, — говорит ${o.name}, не раздумывая. — ${cause}»`, `вас не любит ${foe.name}`]); }
  if (L && L !== a && L !== o) {
    const aim = ms.find(m => m !== L && goalOf(m, 'power')), un = ms.filter(m => m !== L && low(L.id, m) < -0.05).sort((p, q) => low(L.id, p) - low(L.id, q) || p.id - q.id).slice(0, 3).map(m => m.name);
    if (aim) out.push(['seat', 'Спросить, кто хочет в вожди', 'Осторожно, между делом.', `узнаете, кто метит на место ${nameCase(L, 'genitive')}`, `«${aim.name}, — говорит ${o.name}. — Ходит и считает людей. Меня уже ${fem(aim, 'посчитал', 'посчитала')}»`, `на место вождя метит ${aim.name}`]);
    else if (un.length) out.push(['un', 'Спросить, что думают о вожде', 'Осторожно, между делом.', 'узнаете, кто недоволен вождём', `«Не все ${acc(L)} любят, — говорит ${o.name}, глядя в сторону. — ${un.join(', ')}. Я этого не ${fem(o, 'говорил', 'говорила')}»`, `вождём недовольны: ${un.join(', ')}`]);
  }
  const free = ms.filter(m => !m.spouse && m.age >= 18 && m.age < 46); let pair = null, pv = 0.6;
  for (const m of free) if (m.sex === 'm') for (const w of free) if (w.sex === 'f' && !kin(m, w) && Math.abs(m.age - w.age) < 14) { const v = Math.min(low(w.id, m), 0.6) + Math.min(low(m.id, w), 0.6); if (v > pv) { pv = v; pair = [m, w]; } }
  if (pair) out.push(['love', 'Спросить, кто к кому ходит', 'Самый безопасный разговор. Для вас.', 'узнаете, кто кому нравится', `«${pair[0].name} и ${pair[1].name}, — говорит ${o.name}. — Каждый вечер вместе смотрят на луну. Вчера луны не было, а они смотрели»`, `${pair[0].name} и ${pair[1].name} нравятся друг другу`]);
  const poor = ms.filter(m => m.wealth < 0.6 && kidsOf(S, m) > 0 && !homeWord(a, m)).sort((p, q) => p.wealth - q.wealth || p.id - q.id)[0];
  if (poor) { const n = kidsOf(S, poor); out.push(['poor', 'Спросить, кому сейчас хуже всех', 'Не все говорят сами.', 'узнаете, кому нужен хлеб', `«${poor.name}, — говорит ${o.name}. — ${n > 1 ? `Дома ${n} ${pl(n, 'ребёнок', 'ребёнка', 'детей')}` : 'Дома ребёнок'}, а в мешке мышь. И мышь собирается уходить»`, `хлеба нет у ${gnC(poor)}, а ${fem(poor, 'сам он', 'сама она')} молчит`]); }
  return out.slice(0, 2);
}

const OWN_CASES = {
  /* ---- the gatherings ---- */
  firstNight: { on: ['court'], cool: 720, make(S, a, g, T) {
    const C = a.age >= 18 ? courtCircle(S, a, T) : []; if (C.length < 2) return null;
    const who = C.map(c => S._a.get(c.id)), rest = o => [`${who.filter(m => m !== o).map(m => m.name).join(' и ')} это ${who.length > 2 ? 'заметят' : 'заметит'}`, 'bad'];
    return { who: who[0].id, w2: who[1].id, A: who[2] ? who[2].id : undefined, traits: C.map(c => c.k), title: 'Вечер у костра: к кому подсесть?', def: 'stay',
      why: ['все делают вид, что на вас не смотрят', 'сесть можно только с одной стороны костра'],
      opts: [...C.map((c, i) => [['a', 'b', 'c'][i], `Подсесть к ${dat(who[i])}`, c.t, ownG([ownMuch(who[i]), rest(who[i])])]), ['stay', 'Посидеть в стороне и посмотреть', 'Со стороны видно, кто на кого смотрит.', ownG([['узнаете, кому вы уже нравитесь', 'good']])]] };
  }, run(S, a, g, T, x, opt) {
    const who = [x.who, x.w2, x.A].map(id => (id == null ? null : S._a.get(id)));
    if (opt === 'stay') {
      const o = who.filter(Boolean).sort((p, q) => (q.trust[a.id] || 0) - (p.trust[a.id] || 0) || p.id - q.id)[0]; if (!o) return 'костёр прогорел раньше, чем вы решились';
      return (o.trust[a.id] || 0) > 0.05 ? [`Весь вечер вы смотрите, кто на кого смотрит. На вас чаще других — ${o.name}`, `на посиделках на вас смотрит ${o.name}`] : ['Весь вечер вы смотрите, кто на кого смотрит. На вас не смотрит никто. Зато вас угостили', 'на посиделках вы сидели в стороне'];
    }
    const i = ['a', 'b', 'c'].indexOf(opt), o = who[i]; if (!o) return 'костёр прогорел раньше, чем вы решились';
    const q = courtTraits(S, a, o).find(y => y.k === x.traits[i]) || courtTraits(S, a, o).at(-1);
    bump(o, a, 0.14); bump(a, o, 0.08); for (const m of who) if (m && m !== o) bump(m, a, -0.03);
    return [q.say, `на посиделках вы сели рядом с ${ins(o)}`];
  } },
  /* ---- the retinue ---- */
  sleeper: { on: ['guard'], make(S, a, g, T) {
    const L = S._a.get(g.leader); if (!L || L === a) return null;
    const ms = caseAdults(S, g, a).filter(m => m !== L && m.id !== a.spouse && m.age < 60), o = pickOne(S, ms.filter(m => m.patron === L.id)) || pickOne(S, ms.filter(m => m.sex === 'm')); if (!o) return null;
    return { who: o.id, w2: L.id, title: `${o.name} спит на посту`, def: 'a', why: ['ночь тихая, слышно только храп', `${homeWord(a, L) ? homeHead(a, L, 'вождь') : `вождь ${L.name}`} такого не прощает`, trustLine(a, o)],
      opts: [['a', 'Разбудить и никому не говорить', 'Спящий проснётся, а вы ничего не видели.', ownG([ownMore(o)], plainOdds(0.7, ['никто не узнает', 'вождь узнает']), [], [ownLess(L)], 'никто не узнает', 'вождь узнает')],
        ['c', `Отстоять за ${acc(o)} до утра`, 'Кто-то же должен не спать.', ownG([['отнимет силы', 'pay'], [`${o.name} будет вам ${fem(o, 'обязан', 'обязана')}`, 'good']])],
        ['b', 'Сказать вождю', 'Дружина — не место для сна.', ownG([ownMore(L), [`${o.name} затаит обиду`, 'bad']])]] };
  }, run(S, a, g, T, x, opt) {
    const o = S._a.get(x.who), L = S._a.get(x.w2); if (!o || !L) return 'на посту уже никого';
    if (opt === 'b') { bump(L, a, 0.1); bump(o, a, -0.15); bond(S, o, a, 'rival', `${a.name} ${fem(a, 'выдал', 'выдала')} меня вождю`, 0.5); return [`${L.name} будит ${acc(o)} ${fem(L, 'сам', 'сама')}, ведром воды. ${o.name} знает, кто сказал: больше было некому`, `вы сказали вождю, что ${o.name} спит на посту`]; }
    if (opt === 'c') { a.energy = Math.max(0.1, a.energy - 0.08); bond(S, o, a, 'debt', `${a.name} ${fem(a, 'отстоял', 'отстояла')} за меня ночь`, 0.6); bump(o, a, 0.18); return [`Вы стоите до рассвета. ${o.name} просыпается под вашим плащом и до обеда не знает, что сказать`, `вы отстояли ночь за ${acc(o)}`]; }
    bump(o, a, 0.1);
    if (ownRoll(S, 'sleeper', 0.7)) return [`Вы будите ${acc(o)}. ${o.name} говорит, что не ${fem(o, 'спал', 'спала')}, а ${fem(o, 'думал', 'думала')}. И продолжает думать стоя`, `вы прикрыли ${acc(o)}`];
    bump(L, a, -0.08); return [`Вы будите ${acc(o)}, и ${o.name} просыпается с криком. Утром ${L.name} спрашивает, кто из вас двоих спал. Вы оба молчите`, `вы прикрыли ${acc(o)}, и вождь об этом знает`];
  } },
  nightGuest: { on: ['guard'], make(S, a, g, T) {
    const o = neighbourVillage(S, g, 500), L = S._a.get(g.leader); if (!o || !L || L === a) return null;
    const girls = caseAdults(S, g, a).filter(m => m.sex === 'f' && !m.spouse && m.age >= 18 && m.age < 34 && m !== L); let best = null, bv = -9;
    for (const id of o.members) { const z = S._a.get(id); if (!z || z.sex !== 'm' || z.spouse || z.age < 18 || z.age > 36 || z.captive || z.thrall || o.leader === z.id) continue; for (const w of girls) if (Math.abs(w.age - z.age) < 12 && !kin(z, w)) { const v = (w.trust[z.id] || 0) + (z.trust[w.id] || 0); if (v > bv) { bv = v; best = [z, w]; } } }
    if (!best) return null; const [z, w] = best, h = hostOf(S, g, o), own = homeWord(a, w);
    return { who: z.id, w2: w.id, A: L.id, g2: o.id, title: `Ночью у ограды кто-то из «${o.name}»`, def: 'c',
      why: [`это ${z.name}, ${yrsOld(z)}. Без оружия, зато с пирогом`, `говорит, что идёт к ${dat(w)}${own ? `. А это ${own}` : ''}`, h > 0.2 ? 'деревни сейчас не ладят' : 'деревни живут мирно'],
      opts: [['a', 'Отвернуться и дать пройти', 'Ночь тёмная, забор длинный.', ownG([ownMore(z), ownMore(w)], plainOdds(0.65, ['никто не узнает', 'вождь узнает']), [], [ownLess(L)], 'никто не узнает', 'вождь узнает')],
        ['b', 'Отвести к вождю', 'Чужой ночью есть чужой ночью.', ownG([ownMore(L), ownLess(w), ['деревни станут враждебнее', 'bad']])],
        ['c', 'Забрать пирог и отправить домой', 'Стража тоже ест.', ownG([['прибавится сил', 'good'], ownLess(z)])]] };
  }, run(S, a, g, T, x, opt) {
    const z = S._a.get(x.who), w = S._a.get(x.w2), L = S._a.get(x.A), o = S._g.get(x.g2); if (!z || !w || !L || !o) return 'у ограды уже никого';
    if (opt === 'b') { bump(L, a, 0.1); bump(w, a, -0.12); bump(z, a, -0.15); hostAdd(S, g, o, 0.05); return [`${L.name} слушает про пирог, потом про ${acc(w)}, потом снова про пирог. ${z.name} уходит домой без пирога`, `вы привели к вождю ${acc(z)} из «${o.name}»`]; }
    if (opt === 'c') { a.energy = Math.min(1, a.energy + 0.08); bump(z, a, -0.06); return [`Пирог с рыбой. ${z.name} смотрит, как вы едите, и уходит, только когда вы доедаете`, `вы отобрали пирог у ${gnC(z)} из «${o.name}»`]; }
    bump(z, a, 0.12); bump(w, a, 0.12); bump(w, z, 0.08); bump(z, w, 0.08);
    if (ownRoll(S, 'guest', 0.65)) return ['Вы отворачиваетесь и долго рассматриваете забор. Хороший забор', `вы пропустили ночью ${acc(z)} к ${dat(w)}`];
    bump(L, a, -0.09); return [`Утром ${L.name} спрашивает, чей это сапог у ограды. Сапог один, и он не ваш. Но стояли там вы`, `вы пропустили ночью ${acc(z)} к ${dat(w)}, и вождь об этом знает`];
  } },
  /* ---- gathering one's own ---- */
  whatForMe: { on: ['canvass'], make(S, a, g, T) {
    const P = heroPower(S); if (!P || !P.L) return null; const L = S._a.get(P.L);
    const m = caseAdults(S, g, a).filter(o => o !== L && !kin(o, a) && !kin(o, L) && !P.sup.includes(o.id) && o.patron !== L.id && o.wealth < 10 /* who has plenty does not sell himself for two measures */ && Math.abs(o.trust[a.id] || 0) < 0.45).sort((p, q) => (q.trust[a.id] || 0) - (p.trust[a.id] || 0) || p.id - q.id)[0]; if (!m) return null;
    const kids = kidsOf(S, m), roof = hasOwnRoof(S, g, heroFamily(S, g, m)[1]), p = clamp(0.4 + 0.5 * (a.rep || 0) + 0.3 * (m.trust[a.id] || 0), 0.15, 0.8), due = S.tick + 200;
    const opts = [['c', 'Сказать честно: пока ничего', 'Вы пришли за голосом, а не за покупкой.', ownG([], plainOdds(p, ['оценит', 'обидится']), [ownMuch(m), ['люди одобрят', 'good']], [ownLess(m)], 'оценит', 'обидится')]];
    if (!(S.oaths || []).some(o => o.by === a.id && o.st === 'open' && o.k === 'grain')) opts.unshift(['b', `Дать слово: три меры зерна до ${dateTo(due, S.climate)}`, 'Сейчас это ничего не стоит. Стоить будет потом.', ownG([ownMuch(m), ['вы дадите слово при людях', 'word']])]);
    if (a.wealth >= 4) opts.unshift(['a', 'Дать две меры зерна сейчас', 'Честная торговля. Почти.', ownG([['зерно −2 меры', 'pay'], ownMuch(m)], plainOdds(0.6, ['никто не скажет', 'пойдут разговоры']), [], [['люди осудят', 'bad']], 'никто не скажет', 'пойдут разговоры')]);
    return { who: m.id, due, p, title: `${m.name}: «А мне что с этого?»`, def: 'c', why: [`вы просите поддержать вас вместо ${nameCase(L, 'genitive')}`, `у ${gnC(m)} ${m.wealth < 0.5 ? 'пусто в мешке' : `${fmtM(m.wealth)} зерна`}${kids ? `, ${kids} ${pl(kids, 'ребёнок', 'ребёнка', 'детей')}` : ''}${roof ? '' : ' и нет своей избы'}`, trustLine(a, m)], opts };
  }, run(S, a, g, T, x, opt) {
    const m = S._a.get(x.who); if (!m) return 'спрашивать уже некому';
    if (opt === 'a') {
      a.wealth -= 2; m.wealth += 2; bump(m, a, 0.18);
      if (ownRoll(S, 'price', 0.6)) return [`${m.name} взвешивает мешок в руке и говорит, что всегда о вас так и ${fem(m, 'думал', 'думала')}`, `вы дали ${dat(m)} две меры за поддержку`];
      a.rep = Math.max(-1, (a.rep || 0) - 0.04); return [`${m.name} берёт мешок. К вечеру вся деревня знает, почём нынче голос, и двое уже спросили, нет ли ещё`, `вы купили голос ${gnC(m)}, и об этом говорят`];
    }
    if (opt === 'b') { const w = caseAdults(S, g, a).filter(o => o !== m && o.id !== a.spouse).sort((p, q) => (q.trust[m.id] || 0) - (p.trust[m.id] || 0) || p.id - q.id)[0]; oathGive(S, { k: 'grain', by: a.id, to: m.id, what: { v: 3 }, due: x.due, wit: w ? [w.id] : [] }); bump(m, a, 0.15); return [`«Три меры», — повторяет ${m.name}${w ? ` и зовёт ${acc(w)}, чтобы вы сказали это ещё раз` : ' и загибает пальцы'}`, `вы дали слово отдать ${dat(m)} три меры зерна`]; }
    if (ownRoll(S, 'honest', x.p)) { bump(m, a, 0.16); a.rep = Math.min(1, (a.rep || 0) + 0.03); return [`«Ничего? — переспрашивает ${m.name}. — Ну хоть кто-то не врёт»`, `вы честно сказали ${dat(m)}, что дать вам нечего`]; }
    bump(m, a, -0.08); return [`«Ничего — это я и сейчас имею», — говорит ${m.name} и закрывает дверь`, `${m.name} за вас не встанет: дать вам нечего`];
  } },
  /* ---- helping a neighbour ---- */
  letSlip: { on: ['help'], make(S, a, g, T) {
    const o = S._a.get(T.who); if (!o || o.group !== g.id || T.days < 10 || homeWord(a, o)) return null;
    const l = slipTalk(S, g, a, o); if (!l.length) return null;
    return { who: o.id, slips: l.map(q => [q[4], q[5]]), title: `За работой ${o.name} становится ${fem(o, 'разговорчив', 'разговорчива')}`, def: 'c', why: ['полдня вы работали рядом и молчали', 'потом молчать надоело', trustLine(a, o)],
      opts: [...l.map((q, i) => [['a', 'b'][i], q[1], q[2], ownG([[q[3], 'good']])]), ['c', 'Перевести разговор на погоду', 'Погода ни на кого не обидится.', ownG([ownMore(o), ['люди одобрят', 'good']])]] };
  }, run(S, a, g, T, x, opt) {
    const o = S._a.get(x.who), q = x.slips[['a', 'b'].indexOf(opt)]; if (!o) return 'говорить уже не с кем';
    if (!q) { bump(o, a, 0.1); a.rep = Math.min(1, (a.rep || 0) + 0.03); return [`Вы полчаса говорите о дожде. ${o.name} смотрит на вас с уважением: другие спрашивали`, `вы не стали сплетничать с ${ins(o)}`]; }
    bump(o, a, 0.03); return q;
  } },
  /* ---- one's own house ---- */
  oldOak: { on: ['roof'], cool: 1080, make(S, a, g, T) {
    const need = roofCost(g), logs = S.hero.logs || 0; if (logs >= need) return null;
    const e = caseAdults(S, g, a).filter(m => m.age >= 40 && !homeWord(a, m)).sort((p, q) => q.age - p.age || p.id - q.id)[0]; if (!e) return null;
    const p = clamp(0.4 + 0.6 * (e.trust[a.id] || 0) + 0.2 * (a.rep || 0), 0.15, 0.85), get = ['брёвен +2 воза', 'gain'];
    return { who: e.id, p, title: 'Старый дуб у дороги', def: 'b', why: [`из него выйдет два воза брёвен. У вас ${logsW(logs)}, на избу нужно ${need}`, `${e.name}, ${yrsOld(e)}, каждый вечер сидит под ним и говорит, что дуб старше`, trustLine(a, e)],
      opts: [['a', 'Срубить', 'До избы станет ближе на два воза.', ownG([get, [`${e.name} затаит обиду`, 'bad'], ['люди осудят', 'bad']])],
        ['c', `Сперва спросить ${acc(e)}`, 'Дуб ничей. Но сидит под ним один человек.', ownG([], plainOdds(p, ['разрешит', 'не разрешит']), [get], [['вернётесь без брёвен', '']], 'разрешит', 'не разрешит')],
        ['b', 'Оставить дуб в покое', 'Лес большой.', ownG([ownMore(e)])]] };
  }, run(S, a, g, T, x, opt) {
    const e = S._a.get(x.who), take = () => { S.hero.logs = (S.hero.logs || 0) + 2; };
    if (!e) { if (opt !== 'b') take(); return opt === 'b' ? 'старый дуб остался стоять' : 'вы срубили старый дуб: два воза брёвен'; }
    if (opt === 'a') { take(); bump(e, a, -0.2); bond(S, e, a, 'rival', `${a.name} ${fem(a, 'срубил', 'срубила')} старый дуб`, 0.5); a.rep = Math.max(-1, (a.rep || 0) - 0.03); return [`Вечером ${e.name} приходит, садится на пень и смотрит на вас. Утром ${fem(e, 'он', 'она')} всё ещё там`, 'вы срубили старый дуб: два воза брёвен']; }
    if (opt === 'c') { if (ownRoll(S, 'oak', x.p)) { take(); return [`«Руби, — говорит ${e.name}. — Дед всегда говорил, что на нём муравьи». И отворачивается, пока вы рубите`, `${e.name} ${fem(e, 'разрешил', 'разрешила')} срубить дуб: два воза брёвен`]; } return [`${e.name} не говорит ни да, ни нет. Садится под дуб с хлебом и одеялом. Видно, что надолго`, 'старый дуб остался стоять']; }
    bump(e, a, 0.12); return [`Вы проходите мимо дуба с топором на плече. ${e.name} кивает вам. Дуб, кажется, тоже`, 'старый дуб остался стоять'];
  } }
};
Object.assign(CASES, OWN_CASES);

/* ---------- Шаг к цели: what an answer did to what the hero is after ---------- */
// The answer showed who trusts him more and what it cost, and never whether he is closer to his own aim. Two aims are
// counted in the world itself: those who would stand with him, and the logs for his house.
function goalCount(S, a) {
  const H = S.hero, g = a && a.group && S._g.get(a.group), k = H.task && H.task.k; if (!g && a) { const v = aloneView(S); return v ? { k: 'band', n: v.n, need: v.need } : null; } if (!g || !g.home || g.dead) return null;
  if (k === 'canvass') { const P = heroPower(S); return P && P.L ? { k, n: P.n, of: P.of, need: Math.floor(P.need * P.of) + 1 } : null; }
  if (k === 'roof' && !hasOwnRoof(S, g, heroFamily(S, g, a)[1])) return { k, n: Math.round((H.logs || 0) * 10) / 10, need: roofCost(g) };
  return null;
}
function goalStep(was, now) {
  if (!was || !now || was.k !== now.k || Math.abs(was.n - now.n) < 0.05) return null;
  const f = v => String(v).replace('.', ','), up = now.n > was.n;
  if (now.k === 'band') return { up: up ? 1 : 0, txt: now.n >= now.need ? `с вами теперь ${now.n}: этого хватит на свою деревню` : `с вами теперь ${now.n === 1 ? 'один человек' : now.n ? 'двое' : 'нет никого'}, на свою деревню нужно трое` };
  return { up: up ? 1 : 0, txt: now.k === 'canvass' ? `за вас теперь ${now.n} из ${now.of}, было ${was.n}${now.n >= now.need ? '. Хватит, чтобы взять власть' : `; чтобы взять власть, нужно ${now.need}`}`
    : now.n >= now.need ? 'брёвен на избу хватает' : `брёвен теперь ${f(now.n)} из ${now.need}, было ${f(was.n)}` };
}
// for the screen checks: this very case now, whatever the season; null when the village has no one for it
function caseStage(S, c, k) {
  const a = heroDeciding(S), g = a && S._g.get(a.group), C = CASES[c]; if (!g || !C || !C.make) return null;
  const T = S.hero.task = { k, t: S.tick - 20, key: seasonKey(S), s: seasonOf(S.tick, S.climate), w0: a.wealth, days: 20, got: 0, hid: a.id, g: g.id, who: k === 'court' ? courtPicks(S, a) : k === 'help' ? (helpTargets(S, g, a, heroFamily(S, g, a)[1])[0] || {}).head : null }, q = C.make(S, a, g, T); if (!q) return null;
  ask(S, 'case', Object.assign(q, { c })); return askOpen(S, 'case');
}
