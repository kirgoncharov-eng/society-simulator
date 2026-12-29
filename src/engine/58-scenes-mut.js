/* ---------- «Против вас»: the evenings, the gathering, and what is done with the one who lost (58-mut) ---------- */
// ['sway', role, d, why] moves a person by the steps the button names; ['mut', mode, x] — the doors below (mutDo). All of it
// is the hero's own great trouble (over), the talks follow from his own choice and come the same evening (same).
const mutNeed = (S, c) => { const C = mutOf(S), a = S._a.get(S.hero.id), g = C && S._g.get(C.g); return !C || C.st === 'end' ? 'это уже позади' : !g || g.leader !== a.id ? 'вы больше не глава' : !S._a.has(C.R) ? 'спорить больше не с кем' : ''; };
const mutLive = S => { const C = mutOf(S), R = C && C.st !== 'end' && S._a.get(C.R), g = R && S._g.get(C.g); return g && !g.dead && R.group === g.id && g.leader === S.hero.id ? C : null; }; // both of them still here today
const mutNames = (S, ids, cs) => crownNames(ids.map(id => personOf(S, id)).filter(Boolean).map(p => cs ? nameCase(p, cs) : p.name));
function mutBase(S, a, C) {
  const g = S._g.get(C.g), R = S._a.get(C.R), n = mutCount(C), B = bondOf(R, a);
  const w = C.why, why = w === 'ex' ? '{R} {R?был здесь вождём|была здесь вождём} до вас и хочет вернуть место' : w === 'feud' ? `у {R.gen} с вами старые счёты: ${sceneQuote((B && B[3]) || 'чужое место')}` : w === 'hunger' ? `{R} говорит всем: «При таком вожде мы голодаем». В общем запасе ${measN(yardNum(g.treasury))} на ${crownEat(g)}`
    : w === 'take' ? `{R} говорит всем: «Вождь берёт себе слишком много». Ваша доля — ${mutTake(g)} урожая` : w === 'full' ? `{R} говорит всем: «Амбар полный, а решает один человек». Там ${measN(yardNum(g.treasury))} на ${crownEat(g)}` : '{R} говорит всем: «Чем я хуже?»';
  return { R: R.id, g1: g.id, why, left: elderDays(Math.max(0, C.at - S.tick)), me: n.me, rn: n.R, of: n.of, no: n.no, und: n.und, store: g.granary ? 'общем амбаре' : 'общем запасе', barn: measN(yardNum(g.treasury)), eat: crownEat(g), take: mutTake(g), folk: C.V.flatMap(v => [v.id, ...v.f]) };
}
const mutAsk = { ex: 'seat', young: 'seat', full: 'low', take: 'low', hunger: 'low', feud: 'sorry' };

/* 1. The first word of it */
// two people and whose side they are on; the same side is said once
function mutTold(S, C, k) {
  const [v, w] = k, n = v && personOf(S, v.id).name, R = personOf(S, C.R) || { name: '?' };
  if (!w || v.lvl !== w.lvl) return k.map(q => `${personOf(S, q.id).name} ${mutLvl(S, C, q, q.lvl)}`).join(', а ');
  const m = personOf(S, w.id).name; return v.lvl === 0 ? `Ни ${n}, ни ${m} ещё не решили` : `И ${n}, и ${m} ${v.lvl === 2 ? 'твёрдо за вас' : v.lvl === 1 ? 'за вас, но могут передумать' : v.lvl === -1 ? `склоняются к ${nameCase(R, 'dative')}` : `твёрдо за ${nameCase(R, 'accusative')}`}`;
}
sceneAdd({
  key: 'mut.sign', over: true, follow: true, now: true, days: 8, who: 'W',
  when(S, a) {
    const C = mutLive(S); if (!C || C.st !== 'road' || C.step !== 'sign' || C.W == null || !S._a.has(C.W)) { if (C && C.step === 'sign') C.step = 'go'; return null; }
    const been = C.V.filter(v => v.by.length && v.id !== C.ear).map(v => v.id), k = C.V.filter(v => v.id !== C.W && v.id !== C.ear).sort((x, y) => Math.abs(y.lvl) - Math.abs(x.lvl) || x.id - y.id).slice(0, 2);
    return { ...mutBase(S, a, C), W: C.W, been: been.length ? mutNames(S, been, 'genitive') : '', nb: been.length, two: k.map(v => v.id), told: mutTold(S, C, k), again: C.nth > 1 ? 1 : 0 };
  },
  roles: { hero: 'hero', W: (S, c) => c.W, R: (S, c) => c.R }, near: ['W'], far: ['R'], need: mutNeed,
  title: (S, c) => c.again ? '{W} говорит тихо: «Опять. Теперь {R} собирает людей против вас»' : '{W} говорит тихо: «{R} собирает людей. Против вас»',
  why: [(S, c) => c.why, 'через {=left} {R} созовёт сход и попросит выбрать другого вождя', (S, c) => c.nb ? `{R} уже {R?был|была} у ${c.been}` : ''],
  opts: [
    { id: 'a', label: 'Расспросить {W.acc}, кто с {R.ins}', then: 'Про двоих узнаете сразу. Про остальных придётся узнавать самим.', need: (S, c) => c.two.length > 0, do: [['mut', 'told']],
      say: '«Я только про двоих знаю точно, — говорит {W}. — {=told}. Остальные при мне замолкают»' },
    { id: 'b', label: 'Пойти к {R.dat} прямо сейчас', then: 'Поговорить с {R.ins} можно один раз. Сейчас {R?он|она} вас не ждёт, и договориться будет легче.', do: [['mut', 'burst']],
      say: '{hero} {you?идёт|идёте} через всю деревню, не надев шапки. У {R.gen} за дверью сразу перестают разговаривать' },
    { id: 'c', label: 'Собрать сход завтра, пока {R} не готов{R?|а}', then: (S, c) => `Сейчас за вас точно ${c.me} из ${c.of}, про остальных вы не знаете. Кто не решил, решит за одну ночь.`, do: [['mut', 'rush']],
      say: 'Утром по дворам идут мальчишки: сход сегодня. {R} узнаёт об этом последн{R?им|ей}' },
    { id: 'd', label: 'Сделать вид, что ничего не знаете', then: '{R} не станет торопиться и начнёт обходить людей позже. Вы успеете первым.', do: [['mut', 'quiet']],
      say: '{hero} {you?здоровается|здороваетесь} с {R.ins} как всегда. {R} отвечает как всегда. Оба это замечают' }
  ],
  def: 'd'
});

/* 2. Where to go tonight */
const mutGoOpt = i => ({ id: 'abcde'[i], label: (S, c) => c.to[i] ? c.to[i].l : '', then: (S, c) => c.to[i] ? c.to[i].h : '', need: (S, c) => !!c.to[i], do: [['mut', 'go', i]], say: (S, c) => `Вечером {hero} {you?идёт|идёте} к ${c.to[i].d}` });
sceneAdd({
  key: 'mut.go', over: true, follow: true, now: true, days: 8, who: 'R',
  when(S, a) {
    const C = mutLive(S); if (!C || C.st !== 'road' || C.step === 'sign' || C.talk || C.at - S.tick < 2 || S.tick < C.home || S.tick < (C.ask ?? 0) || awayOf(S, a)) return null;
    const c = mutBase(S, a, C), lf = mutLeft(S, C), to = C.V.filter(v => !mutWhyNot(S, C, v) && mutKnow(v) !== 2).map(v => { const m = S._a.get(v.id), t = mutTail(S, v); return { id: v.id, d: nameCase(m, 'dative'), l: `К ${nameCase(m, 'dative')}${t ? ` (${t})` : ''}: ${mutLvl(S, C, v, mutKnow(v))}`, h: `${mutHint(S, C, v)}` }; });
    if (!to.length && C.faced) return null;
    const last = C.V.find(v => v.id === C.lastMe);
    return { ...c, to, first: C.n ? 0 : 1, faced: C.faced ? 1 : 0, idle: C.idle ? 1 : 0, lf: lf > 1 ? `до схода {=left}, свободных вечеров осталось ${lf}` : 'до схода {=left}, это последний свободный вечер', justnow: last ? mutLvl(S, C, last, mutKnow(last)) : '' };
  },
  roles: { hero: 'hero', R: (S, c) => c.R }, near: ['R'], need: (S, c) => mutNeed(S, c) || (mutOf(S).st !== 'road' ? 'ходить к людям больше некогда' : mutOf(S).talk ? 'вы уже выбрали, к кому пойти' : ''),
  title: (S, c) => c.first ? 'К кому вы зайдёте вечером, чтобы остаться вождём?' : 'К кому вы зайдёте этим вечером?',
  why: [(S, c) => `за вас точно ${c.me} из ${c.of}, за {R.acc} точно ${c.rn}${c.no ? `, про остальных неизвестно` : c.und ? `, не ${pl(c.und, 'решил', 'решили', 'решили')} ${c.und}` : ''}`, (S, c) => c.lf, 'если голосов будет поровну, вождём останетесь вы'],
  opts: [0, 1, 2, 3, 4].map(mutGoOpt).concat([
    { id: 'g', label: 'К {R.dat}: поговорить прямо', then: 'Такой разговор будет только один. Можно договориться, а можно всё испортить.', need: (S, c) => !c.faced, do: [['mut', 'face']], say: 'Вечером {hero} {you?идёт|идёте} к {R.dat}. Без гостинцев' },
    { id: 'h', label: 'Собрать сход завтра, не дожидаясь срока', then: 'Кто не решил, решит сразу. {R} больше никого не успеет уговорить, но и вы тоже.', need: (S, c) => !c.first, do: [['mut', 'rush']], say: 'Утром по дворам идут мальчишки: сход сегодня' },
    { id: 'i', label: 'Остаться дома', then: 'Спросят снова через 3 дня. {R} дома сидеть не станет.', do: [['mut', 'stay']], say: '{hero} {you?остаётся|остаётесь} дома. У кого-то в деревне допоздна горит огонь' }]),
  def: 'i'
});

/* 3. The talks */
const mutFit = (S, want) => { const C = mutLive(S); if (!C || C.st !== 'road' || C.talk == null) return null; const v = mutV(C, C.talk), m = v && S._a.get(v.id); if (!v || !m) return null; return (want === 'again' ? v.seen !== undefined : v.seen === undefined && v.want === want) ? { C, v, m } : null; };
const mutSeat2 = (S, C, v) => v.by.some(b => b.w === 'seat') ? C.V.find(w => w !== v && w.by.some(b => b.w === 'seat' && b.known)) : null;
const MUT_TELL = [
  { id: 'j', label: 'Сказать, что то же место {R} обещал{R?|а} и {=seat2}', then: 'Это правда, и проверить её легко: живут через двор.', need: (S, c) => !!c.seat2, do: [['sway', 'V', 2, 'seat2'], ['trust', 'V', 'R', -0.3]],
    say: '{V} долго считает на пальцах, хотя считать тут до двух. «Значит, один из нас дурак, — говорит {V?он|она}. — Я не буду»' }];
const mutHome = o => ({ ...o, ...(typeof o.do === 'function' ? { do: (S, c, sc, a) => o.do(S, c, sc, a).concat([['mut', 'home']]) } : o.roll ? { roll: { ...o.roll, win: (o.roll.win || []).concat([['mut', 'home']]), lose: (o.roll.lose || []).concat([['mut', 'home']]) } } : { do: (o.do || []).concat([['mut', 'home']]) }) });
function mutTalk(want, def) {
  sceneAdd({ key: `mut.${want}`, over: true, follow: true, same: true, now: true, days: 8, who: 'V',
    when(S, a) {
      const N = mutFit(S, want); if (!N) return null; const { C, v, m } = N, s2 = mutSeat2(S, C, v), last = v.by[v.by.length - 1], shown = v.fake ?? v.lvl;
      const c = { ...mutBase(S, a, C), V: v.id, lvl: shown, ll: mutLvl(S, C, v, shown), f: v.f.slice(), ft: v.f.length ? mutNames(S, v.f) : '', heard: last && v.fake === undefined ? mutHeard(S, C, v, last) : '', seat2: s2 ? nameCase(S._a.get(s2.id), 'dative') : '', t: m.trust[a.id] || 0, coop: m.coop, amb: m.ambition };
      return def.ctx ? def.ctx(S, a, N, c) : c;
    },
    roles: { hero: 'hero', V: (S, c) => c.V, R: (S, c) => c.R, ...def.roles }, near: ['V'], need: mutNeed,
    prep(S, c) { const v = mutV(mutOf(S), c.V); if (v.fake === undefined) for (const b of v.by) b.known = 1; mutSee(S, v); },
    title: def.title, why: def.why.concat([(S, c) => want !== 'again' ? c.heard : '', (S, c) => `{V} сейчас ${c.ll}${c.f.length ? `. За {V.ins} ${c.f.length > 1 ? 'пойдут' : 'пойдёт'} и ${c.ft}` : ''}`]), opts: def.opts.concat(MUT_TELL).map(mutHome), def: def.def });
}
mutTalk('bread', {
  ctx(S, a, N, c) { const g = S._g.get(N.C.g); c.v = Math.round(clamp(4 + N.v.f.length, 4, Math.max(4, g.treasury * 0.25))); c.vt = fmtM(c.v); c.v2 = c.v + 2; c.v2t = fmtM(c.v2); c.own = 3; c.ownt = fmtM(3); c.have = measN(yardNum(Math.max(0, N.m.wealth))); c.kids = kidsOf(S, N.m); return c; },
  title: '{V} открывает перед вами ларь, почти пустой, и ничего не говорит',
  why: [(S, c) => `дома {=have} зерна${c.kids ? `, а детей ${c.kids}` : ''}`, 'в {=store} {=barn} на {=eat}, и решаете там вы'],
  opts: [
    { id: 'a', label: 'Дать {V.dat} {=vt} из общего запаса', then: 'До нового хлеба хватит. Соседи спросят, почему только {V.dat}.', need: (S, c) => S._g.get(c.g1).treasury >= c.v + 2, do: [['mut', 'give'], ['sway', 'V', 2, 'bread'], ['trust', 'V', 'hero', 0.1], ['trustAll', '=folk', 'hero', -0.03]],
      say: 'Мешки несут через всю деревню. {V} идёт рядом и каждому встречному говорит, откуда они' },
    { id: 'b', label: 'Отдать {=ownt} из своего запаса', then: 'Меньше, зато ваше. Такое {R} обещаниями уже не перебьёт.', need: (S, c, sc, a) => a.wealth >= c.own + 3, do: [['grain', 'hero', 'V', '=own'], ['sway', 'V', 1, 'breadOwn'], ['mut', 'firm'], ['trust', 'V', 'hero', 0.2]],
      say: '«Это ваше? — спрашивает {V}. — Не общее?» И ставит мешок не в угол, а на стол' },
    { id: 'c', label: 'Пообещать {=v2t} с нового урожая', then: 'Сейчас вы ничего не отдаёте. Осенью за обещанным придут.', do: [['oathGrain', 'hero', 'V', '=v2', 200], ['sway', 'V', 1, 'breadWord']],
      say: '{V} повторяет ваши слова вслух, чтобы в доме тоже слышали' },
    { id: 'd', label: 'Сказать, что сейчас всем трудно', then: 'Но сколько зерна в {=store}, видели все.', do: [['sway', 'V', -1, 'breadNo']],
      say: '«Всем, — соглашается {V} и закрывает ларь. — Я так и передам»' }
  ], def: 'd'
});
mutTalk('share', {
  ctx(S, a, N, c) { c.like = N.C.V.filter(w => w !== N.v && w.want === 'share' && !w.done).map(w => w.id); c.low = (S.hero.share || 'mid') === 'low' ? 1 : 0; c.p = clamp(0.42 + 0.3 * c.t + 0.2 * (N.m.coop || 0), 0.2, 0.8); c.p2 = clamp(0.35 + 0.35 * c.t, 0.2, 0.7); return c; },
  title: '{V} выкладывает на стол камешки: по одному за каждый ваш мешок',
  why: ['себе вы берёте {=take} урожая', 'в {=store} {=barn} на {=eat}'],
  opts: [
    { id: 'a', label: 'Пообещать брать вдвое меньше, начиная с этого дня', then: 'К утру это узнают все, кто считает так же. Ваш запас будет расти медленнее.', need: (S, c) => !c.low, do: [['mut', 'low'], ['sway', 'V', 2, 'share']],
      say: '{V} сгребает половину камешков обратно в ладонь. «Вот это, — говорит {V?он|она}, — разговор»' },
    { id: 'b', label: 'Показать, куда уходит ваша доля', then: 'Гости, пиры, стройки. Поймёт — хорошо. Не поймёт — решит, что вы оправдываетесь.',
      roll: { or: ['поймёт', 'не поймёт'], p: (S, c) => c.p, win: [['sway', 'V', 1, 'shareWord']], lose: [['sway', 'V', -1, 'shareNo']],
        winSay: '{V} слушает и один за другим убирает камешки: гости, крыша, поминки. На столе остаётся три', loseSay: '«Это всё правильно, — говорит {V}. — Только камешков столько же»' } },
    { id: 'c', label: 'Спросить, из чего {R} будет кормить гостей, если возьмёт вдвое меньше', then: 'Ничего не стоит. Хуже тоже не станет.',
      roll: { or: ['задумается', 'отмахнётся'], p: (S, c) => c.p2, win: [['sway', 'V', 1, 'count']], lose: [],
        winSay: '{V} считает и пересчитывает. «Не сходится, — говорит {V?он|она} наконец. — Либо гости, либо половина»', loseSay: '«Придёт {R}, я и {R?его|её} спрошу», — отвечает {V} и камешков не убирает' } },
    { id: 'd', label: 'Сказать, что доля останется прежней', then: 'Честно. Голоса это не прибавит.', do: [['sway', 'V', -1, 'shareNo'], ['trust', 'V', 'hero', 0.04]],
      say: 'Камешки остаются лежать. Закрыв за {hero.ins} дверь, {V} считает их ещё раз' }
  ], def: 'd'
});
mutTalk('grudge', {
  ctx(S, a, N, c) { const b = bondOf(N.m, a); if (!b || !(BOND_W[b[0]] < 0)) { N.v.want = 'far'; return null; } c.bw = sceneQuote(b[3] || 'обиду'); c.v = 4; c.vt = fmtM(4); c.p = clamp(0.35 + 0.35 * (N.m.coop || 0) + 0.3 * c.t + (b[0] === 'enemy' ? -0.15 : 0), 0.15, 0.8); return c; },
  title: '{V} впускает вас, но сесть не предлагает',
  why: ['у {V.gen} на вас обида: {=bw}'],
  opts: [
    { id: 'a', label: 'Попросить прощения здесь, без людей', then: 'Простит — обида кончится. Не простит — скажет, что без людей это ничего не стоит.',
      roll: { or: ['простит', 'не простит'], p: (S, c) => c.p, win: [['mend', 'V', 'hero', '{hero?пришёл|пришла|пришли} и попросил{hero?|а|и} прощения'], ['sway', 'V', 1, 'sorry']], lose: [],
        winSay: '{V} молчит так долго, что лучина догорает. Потом пододвигает лавку ногой', loseSay: '«Тут легко, — говорит {V}. — Тут никто не слышит»' } },
    { id: 'b', label: 'Пообещать попросить прощения на сходе, при всех', then: '{V} встанет за вас. Но говорить придётся перед всей деревней, и {R} это услышит.', do: [['mut', 'sorry'], ['sway', 'V', 2, 'sorryAll']],
      say: '«При всех, — повторяет {V}. — Вот тогда и поговорим». И впервые за вечер смотрит {hero.dat} в глаза' },
    { id: 'c', label: 'Отдать {=vt} зерна за обиду', then: 'Обида закроется. Но любви за зерно не купишь.', need: (S, c, sc, a) => a.wealth >= c.v + 2, do: [['grain', 'hero', 'V', '=v'], ['mend', 'V', 'hero', 'за старое заплачено'], ['sway', 'V', 1, 'sorryPaid']],
      say: 'Мешок {V} берёт. «Это за старое, — говорит {V?он|она}. — А за новое посмотрим»' },
    { id: 'd', label: 'Сказать, что вы были правы', then: 'Вы не извинитесь ни перед кем. И голоса здесь не получите.', do: [['sway', 'V', -1, 'grudge'], ['rep', 'hero', 0.02]],
      say: '«Ну вот и поговорили», — отвечает {V} и открывает дверь' }
  ], def: 'd'
});
mutTalk('quarrel', {
  ctx(S, a, N, c) {
    const w = mutV(N.C, N.v.foe), M = w && S._a.get(w.id), b = M && bondOf(N.m, M); if (!M || !b) { N.v.want = 'far'; return null; }
    c.M = M.id; c.bw = sceneQuote(b[3] || 'старая ссора'); c.ml = mutLvl(S, N.C, w, mutKnow(w)); c.p = clamp(0.4 + 0.25 * c.t + 0.25 * (M.trust[a.id] || 0) + 0.2 * (a.rep || 0) - (b[0] === 'enemy' ? 0.15 : 0), 0.2, 0.8); return c;
  },
  roles: { M: (S, c) => c.M },
  title: '{V} спрашивает с порога: «Вы со мной или с {M.ins}?»',
  why: ['{V} не может простить {M.dat}: {=bw}', 'у {M.gen} на сходе тоже есть голос, сейчас: {=ml}'],
  opts: [
    { id: 'a', label: 'Встать на сторону {V.gen}', then: '{V} будет за вас. {M} узнает об этом ещё до утра.', do: [['sway', 'V', 2, 'quarrel'], ['sway', 'M', -2, 'quarrelNo'], ['trust', 'M', 'hero', -0.25], ['trust', 'V', 'hero', 0.15]],
      say: '«Вот и хорошо», — говорит {V} и впервые за вечер предлагает сесть' },
    { id: 'b', label: 'Позвать {M.acc} сюда и помирить их', then: 'Выйдет — оба станут ближе к вам. Не выйдет — оба отвернутся.',
      roll: { or: ['помирятся', 'разругаются'], p: (S, c) => c.p, win: [['mend', 'V', 'M', 'нас {hero?помирил|помирила|помирили} {hero}'], ['sway', 'V', 1, 'peace'], ['sway', 'M', 1, 'peace']], lose: [['sway', 'V', -1, 'peaceNo'], ['sway', 'M', -1, 'peaceNo']],
        winSay: 'Первый час молчат, второй кричат. Потом {V} достаёт кувшин, и {M} двигает к {V?нему|ней} свою кружку', loseSay: 'Через полчаса они вспоминают дедов. {M} уходит, хлопнув дверью, {V} сидит спиной к {hero.dat}' } },
    { id: 'c', label: 'Сказать, что рассудите их после схода', then: 'Никого не обидите и никого не получите.', do: [['trust', 'V', 'hero', 0.04]],
      say: '«После схода, — кивает {V}. — Если будете вождём». И смотрит, как {hero} это {you?слышит|слышите}' }
  ], def: 'c'
});
mutTalk('seat', {
  ctx(S, a, N, c) { const g = S._g.get(N.C.g), o = N.C.seats.map(id => personOf(S, id)).filter(p => p && p.id !== N.v.id)[0]; c.mine = o ? nameCase(o, 'dative') : ''; c.job = [g.fields.length > 3 ? 'делить поля весной' : 'мерить межи', 'считать общий лес', 'встречать гостей и купцов'][Math.floor(mutRoll(S, N.C, `job:${N.v.id}`) * 3)]; c.p = clamp(0.62 - 0.35 * N.m.ambition + 0.3 * c.t, 0.2, 0.8); return c; },
  title: '{V} садится не напротив вас, а рядом: «Мне отсюда лучше видно»',
  why: ['{V} хочет решать вместе с вождём, а не узнавать последн{V?им|ей}', (S, c) => c.mine ? 'место рядом с собой вы уже обещали {=mine}' : ''],
  opts: [
    { id: 'a', label: 'Пообещать место рядом с собой', then: (S, c) => c.mine ? 'Оно уже обещано {=mine}. Если {R} об этом узнает, на сходе узнают все.' : '{V} станет вашей правой рукой. Место одно, и второму его уже не отдать.', do: [['mut', 'seat'], ['sway', 'V', 2, 'seat']],
      say: '«Рядом, — повторяет {V}. — Не через год и не «посмотрим». Рядом». {hero} {you?кивает|киваете}' },
    { id: 'b', label: 'Дать {V.dat} своё дело: {=job}', then: 'Меньше, чем {V} хочет. Зато это можно отдать уже завтра.',
      roll: { or: ['согласится', 'обидится'], p: (S, c) => c.p, win: [['sway', 'V', 1, 'seatJob']], lose: [['sway', 'V', -1, 'seatNo']],
        winSay: '{V} сначала молчит, потом спрашивает, с кем, когда и какой верёвкой. Дальше говорят уже о деле', loseSay: '«Верёвку держать я и без вас умею», — отвечает {V} и встаёт' } },
    { id: 'c', label: 'Сказать, что за голос мест не раздаёте', then: 'Остальные это оценят. {V} — нет.', do: [['sway', 'V', -1, 'seatNo'], ['rep', 'hero', 0.03]],
      say: '«Понятно, — говорит {V} и пересаживается напротив. — Отсюда тоже видно»' }
  ], def: 'c'
});
mutTalk('fear', {
  ctx(S, a, N, c) { const g = S._g.get(N.C.g), men = g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.age >= 16 && m.id !== a.spouse && m !== N.m && !N.C.his.includes(m.id) && !(mutV(N.C, m.id) && mutV(N.C, m.id).lvl < 1) && (m.trust[a.id] || 0) > 0.35).sort((x, y) => (y.trust[a.id] || 0) - (x.trust[a.id] || 0) || x.id - y.id).slice(0, 2);
    c.men = men.map(m => m.id); c.mt = mutNames(S, c.men, 'accusative'); c.thr = N.v.by.some(b => b.w === 'threat') ? 1 : 0; c.p = clamp(0.4 + 0.35 * c.t + 0.12 * N.v.lvl, 0.15, 0.8); return c; },
  title: '{V} сначала закрывает ставни, потом здоровается',
  why: [(S, c) => c.thr ? '{R} уже {R?грозил|грозила} {V.dat}, и {V} это помнит' : '{V} боится: {R} сильнее многих и обид не забывает'],
  opts: [
    { id: 'a', label: 'Попросить {=mt} ночевать у {V.gen} до схода', then: 'Бояться станет нечего, и пугать {V.acc} дальше бесполезно. Но ваши люди не выспятся.', need: (S, c) => c.men.length > 1, do: [['mut', 'men'], ['sway', 'V', 2, 'shield']],
      say: 'Двое приходят с топорами и своим хлебом. Ночью {R} проходит мимо, видит огонь и дальше идёт быстрее' },
    { id: 'b', label: 'Уговорить {V.acc} рассказать об угрозах на сходе', then: 'Скажет при всех — {R.dat} придётся отвечать. Но может испугаться прямо сейчас.', need: (S, c) => !!c.thr,
      roll: { or: ['согласится', 'испугается'], p: (S, c) => c.p, win: [['mut', 'wit'], ['sway', 'V', 1, 'wit']], lose: [['sway', 'V', -1, 'fear']],
        winSay: '«Скажу, — отвечает {V} не сразу. — Только вы встаньте поближе»', loseSay: '«Вы вождь, вас не тронут, — говорит {V} и открывает дверь. — А мне здесь жить»' } },
    { id: 'c', label: 'Предложить: пусть {R} думает, что {V} за {R?него|неё}', then: '{R} сюда больше не придёт. На сходе {V} {V?должен|должна} встать за вас, но может и испугаться.', do: [['mut', 'mask']],
      say: '«Соврать {R.dat}? — {V} думает. — В лицо?» И впервые за вечер улыбается' },
    { id: 'd', label: 'Не уговаривать, просто посидеть', then: 'Голоса это не прибавит. Но вам станут верить больше.', do: [['trust', 'V', 'hero', 0.12]],
      say: 'Говорят о погоде. Уходя, {hero} {you?слышит|слышите}, как за спиной задвигают засов' }
  ], def: 'd'
});
mutTalk('far', {
  ctx(S, a, N, c) { c.p = clamp(0.55 + 0.4 * c.t, 0.3, 0.85); c.p2 = clamp(0.25 + 0.5 * c.t, 0.1, 0.7); c.know = N.C.V.filter(w => w !== N.v && w.id !== N.C.ear && mutKnow(w) == null).sort((x, y) => x.id - y.id).slice(0, 2).map(w => w.id); c.told = c.know.map(id => { const w = mutV(N.C, id); return `${personOf(S, id).name} ${mutLvl(S, N.C, w, w.lvl)}`; }).join(', а '); return c; },
  title: '{V} открывает дверь и удивляется: «Вы ко мне?»',
  why: ['о делах деревни {V.acc} никто не спрашивает', (S, c) => c.t > 0.45 ? '{V} верит вам, но никогда об этом не говорил{V?|а}' : '{V} верит вам не больше, чем любому другому'],
  opts: [
    { id: 'a', label: 'Остаться на весь вечер и слушать', then: 'Ничего не просить. Может быть, этого хватит.',
      roll: { or: ['хватит', 'не хватит'], p: (S, c) => c.p, win: [['sway', 'V', 1, 'far'], ['trust', 'V', 'hero', 0.2]], lose: [['trust', 'V', 'hero', 0.12]],
        winSay: '{V} рассказывает про крышу, про колодец, про брата. О сходе — ни слова. Прощаясь, говорит: «Приду. Встану где надо»', loseSay: '{V} рассказывает долго, а под конец спрашивает: «Так вы зачем приходили?»' } },
    { id: 'b', label: 'Спросить, что {V?он|она} видит: кто теперь с {R.ins}', then: (S, c) => `Тихие люди замечают больше других. ${c.know.length > 1 ? 'О двоих' : 'Об одном человеке'} узнаете точно.`, need: (S, c) => c.know.length > 0, do: [['mut', 'eyes'], ['trust', 'V', 'hero', 0.06]],
      say: '«Я у окна сижу, мне видно, — говорит {V}. — {=told}»' },
    { id: 'c', label: 'Прийти утром и помочь с дровами', then: 'Полдня работы, и следующий свободный вечер будет на 2 дня позже. Зато {R} такого не перебьёт.', do: [['sway', 'V', 1, 'farHelp'], ['mut', 'firm'], ['mut', 'late'], ['tire', 'hero', 0.1], ['trust', 'V', 'hero', 0.15]],
      say: '{hero} {you?колет|колете}, {V} складывает. К полудню поленница выше забора, а поговорить так и не успели' },
    { id: 'd', label: 'Попросить встать за вас', then: 'Прямо и быстро. {V} может решить, что вспомнили о {V?нём|ней} только сейчас.',
      roll: { or: ['согласится', 'обидится'], p: (S, c) => c.p2, win: [['sway', 'V', 1, 'far']], lose: [['sway', 'V', -1, 'farNo']],
        winSay: '«Хорошо, что спросили, — говорит {V}. — {R} не спросил{R?|а}, {R?он|она} сразу сказал{R?|а}»', loseSay: '«А, вот зачем», — говорит {V} и больше ничего не говорит' } }
  ], def: 'a'
});
// he asks why the hero wants the place: the answer he is waiting for can be guessed from what is said of him
const MUT_WHO = [['a', m => m.coop, '{V} последним куском делится с соседями и других меряет тем же'], ['b', m => m.energy, '{V} терпеть не может пустых разговоров и начатого, но брошенного'], ['c', m => 1.05 - m.ambition, '{V} больше всего боится перемен: хуже плохого вождя только новый']];
mutTalk('why', {
  ctx(S, a, N, c) { const w = MUT_WHO.slice().sort((x, y) => y[1](N.m) - x[1](N.m))[0]; c.fit = w[0]; c.of1 = w[2]; return c; },
  title: '{V} спрашивает: «А вам-то зачем быть вождём?»',
  why: [(S, c) => c.of1, 'спрашивает {V} без злости и ждёт ответа'],
  opts: [['a', 'Ответить: «Чтобы никто здесь не голодал»', 'Подойдёт тому, кто думает о других.', '«Никто? — переспрашивает {V}. — И {R}?»'], ['b', 'Ответить: «Потому что я довожу дела до конца»', 'Подойдёт тому, кто ценит дело.', '{V} смотрит в сторону амбара, потом на свои руки'], ['c', 'Ответить: «Потому что менять вождя сейчас опаснее»', 'Подойдёт тому, кто боится перемен.', '{V} молчит и слушает, как на улице кто-то проходит мимо']].map(([id, label, then, say]) => ({ id, label, then, do: (S, c) => c.fit === id ? [['sway', 'V', 2, 'why']] : [['sway', 'V', 0, 'whyNo'], ['trust', 'V', 'hero', 0.02]],
    say: (S, c) => `${say}${/[?»]$/.test(say) ? '' : '.'} ${c.fit === id ? 'Потом кивает: такой ответ {V.acc} устраивает' : '«Ну, может быть», — говорит {V} наконец'}` })).concat([
    { id: 'd', label: 'Ответить: «Не знаю. Кто-то должен»', then: 'Честно. Одним этого хватает, другим нет.', roll: { or: ['хватит', 'не хватит'], p: 0.45, win: [['sway', 'V', 1, 'why']], lose: [['sway', 'V', -1, 'whyNo']],
      winSay: '{V} смеётся впервые за вечер. «Вот это я понимаю», — говорит {V?он|она}', loseSay: '«Кто-то, — повторяет {V}. — {R} хотя бы знает, чего хочет»' } }]),
  def: 'd'
});
mutTalk('again', {
  ctx(S, a, N, c) { const R = S._a.get(c.R), last = N.v.by[N.v.by.length - 1]; c.after = last && last.t >= N.v.seen && N.v.fake === undefined ? mutHeard(S, N.C, N.v, last) : ''; c.p = clamp(0.38 + 0.4 * c.t + (c.after ? 0 : -0.1), 0.15, 0.8); c.gift = 3; c.gt = fmtM(3); c.gave = N.v.gift ? 1 : 0; return c; },
  title: '{V} уже знает, зачем вы пришли',
  why: [(S, c) => c.after || 'после вас сюда никто не приходил'],
  opts: [
    { id: 'a', label: 'Уговаривать ещё раз', then: 'Дважды одно и то же слушают хуже.', roll: { or: ['подействует', 'надоест'], p: (S, c) => c.p, win: [['sway', 'V', 1, 'again']], lose: [['sway', 'V', -1, 'R.talk']],
      winSay: '«Ладно, — говорит {V}. — Во второй раз вы хотя бы говорите короче»', loseSay: '«Я слышал{V?|а} это в прошлый раз», — отвечает {V} и начинает мести пол' } },
    { id: 'b', label: 'Принести {=gt} зерна из своего запаса', then: 'Подарок поможет один раз.', need: (S, c, sc, a) => !c.gave && a.wealth >= c.gift + 3, do: [['grain', 'hero', 'V', '=gift'], ['mut', 'gift'], ['sway', 'V', 1, 'gift']],
      say: '{V} взвешивает мешок на руке. «Не много и не мало», — говорит {V?он|она}. Похоже, это похвала' },
    { id: 'c', label: 'Просто узнать, как дела', then: 'Голоса это не прибавит, но верить вам станут больше.', do: [['trust', 'V', 'hero', 0.08]],
      say: 'Сидят, пока не догорит лучина. О сходе не говорят оба' }
  ], def: 'c'
});

/* 4. The rival himself */
sceneAdd({
  key: 'mut.face', over: true, follow: true, same: true, now: true, days: 8, who: 'R',
  when(S, a) {
    const C = mutLive(S); if (!C || C.st !== 'road' || C.talk !== C.R || C.faced) return null; const R = S._a.get(C.R), c = mutBase(S, a, C), ask = mutAsk[C.why], t = R.trust[a.id] || 0, g = S._g.get(C.g), lead = (c.rn - c.me) / c.of, o = C.seats.map(id => personOf(S, id)).filter(Boolean)[0];
    c.ask = ask; c.sudden = C.burst ? 1 : 0; c.mine = o ? nameCase(o, 'dative') : ''; c.wantT = { seat: 'сидеть рядом с вами и решать вместе', low: 'чтобы вождь брал себе вдвое меньше и делил хлеб при всех', sorry: 'чтобы вы при всех признали, что были неправы' }[ask];
    c.yes = { seat: 'Дать место рядом с собой', low: 'Согласиться брать вдвое меньше', sorry: 'Согласиться и попросить прощения при всех' }[ask]; if (ask === 'low' && S.hero.share === 'low') { c.ask = 'seat'; c.wantT = 'сидеть рядом с вами и решать вместе'; c.yes = 'Дать место рядом с собой'; }
    c.yesT = { seat: c.mine ? `Если согласится, спор кончится сегодня. Но это место вы обещали ${c.mine}.` : 'Если согласится, спор кончится сегодня. Но рядом с вами будет тот, кто метил на ваше место.', low: 'Если согласится, спор кончится сегодня. Ваш запас будет расти медленнее.', sorry: 'Если согласится, спор кончится сегодня. Но начнут говорить, что вы были неправы.' }[c.ask];
    /* he bargains with the stronger: the more people are known to be for the hero, the sooner he agrees */ c.p = clamp(0.12 + 0.25 * (R.coop || 0) + 0.25 * t + (c.sudden ? 0.14 : 0) - 0.9 * lead - 0.1 * (R.ambition || 0) + (c.ask === 'seat' ? 0.08 : 0), 0.08, 0.85); c.p2 = clamp(0.38 + 0.3 * (a.rep || 0) + (c.sudden ? 0.1 : 0) - 0.3 * lead, 0.15, 0.75); c.p3 = clamp(0.12 + 0.9 * (c.me - c.rn) / c.of + 0.25 * (a.rep || 0) + 0.1 * g.members.filter(id => S._a.get(id).patron === a.id).length, 0.08, 0.82);
    return c;
  },
  roles: { hero: 'hero', R: (S, c) => c.R }, near: ['R'], need: mutNeed,
  title: (S, c) => c.sudden ? '{R} открывает дверь и понимает, что вы всё знаете' : '{R} не отпирается: «Да, хожу по дворам. И буду ходить»',
  why: ['если говорить прямо, {R} хочет {=wantT}', (S, c) => c.me > c.rn ? 'за вами сейчас больше людей, и {R} это знает: так договариваться легче' : c.me < c.rn ? 'за вами сейчас меньше людей, и {R} это знает: так договариваться труднее' : 'людей за вами поровну, и {R} это знает', (S, c) => `за вас точно ${c.me} из ${c.of}, за {R.acc} точно ${c.rn}`],
  opts: [
    { id: 'a', label: '{=yes}', then: (S, c) => c.yesT, roll: { or: ['согласится', 'не согласится'], p: (S, c) => c.p, win: [['mut', 'peace']], lose: [['mut', 'no']],
      winSay: '{R} долго ищет, в чём здесь подвох. Потом протягивает руку. Рука холодная', loseSay: '«Поздно, — говорит {R}. — Мне уже обещали больше, чем вы можете дать»' } },
    { id: 'b', label: 'Сказать, что вы знаете всех, кто с {R.ins}', then: 'Поверит — перестанет доверять своим и на неделю затихнет. Не поверит — станет осторожнее и быстрее.', roll: { or: ['поверит', 'не поверит'], p: (S, c) => c.p2, win: [['mut', 'shake']], lose: [['mut', 'fast']],
      winSay: '«Кого это всех?» — спрашивает {R} слишком быстро. {hero} {you?улыбается|улыбаетесь} и {you?уходит|уходите}', loseSay: '«Назовите хоть одного», — говорит {R}. Молчание выходит длинное' } },
    { id: 'c', label: 'Велеть {R.dat} сегодня же уйти из деревни', then: 'Подчинятся — всё кончится сейчас, но бояться вас станут и свои. Не подчинятся — сход будет завтра, и злой.', roll: { or: ['подчинятся', 'не подчинятся'], p: (S, c) => c.p3, win: [['mut', 'cast'], ['trustAll', '=folk', 'hero', -0.15], ['rep', 'hero', -0.05]], lose: [['mut', 'revolt'], ['trustAll', '=folk', 'hero', -0.08]],
      winSay: '{R} собирается до полудня. Провожать никто не выходит, но занавески шевелятся во всех домах', loseSay: '{R} не двигается с места. За {R.ins} молча встают двое, потом ещё один. «Завтра, — говорит {R}. — При всех»' } },
    { id: 'd', label: 'Посидеть молча и уйти', then: 'Ничего не изменится. Но {R} будет гадать, зачем вы приходили.', do: [['mut', 'no']],
      say: '{hero} {you?допивает|допиваете} воду, {you?благодарит|благодарите} и {you?уходит|уходите}. {R} ещё долго стоит в дверях' }
  ],
  def: 'd'
});

/* 5. One of those who smile at you carries your words */
sceneAdd({
  key: 'mut.ear', over: true, follow: true, now: true, days: 8, who: 'R',
  when(S, a) {
    const C = mutLive(S); if (!C || C.st !== 'road' || C.ear == null || C.earAsked || (C.trail || 0) < 2 || C.talk || C.at - S.tick < 5) return null; const e = mutV(C, C.ear); if (!e || !e.know) return null;
    const sure = C.V.filter(v => v !== e && mutKnow(v) > 0 && !v.mask).sort((x, y) => mutRoll(S, C, `sus:${x.id}`) - mutRoll(S, C, `sus:${y.id}`) || x.id - y.id).slice(0, 2); if (!sure.length) return null;
    const L = [e, ...sure].sort((x, y) => x.id - y.id), K = ['видели вечером за домом {R.gen}', '{спрашивал|спрашивала}, к кому вы пойдёте дальше', 'теперь {сам|сама} здоровается с {R.ins} перв{ым|ой}'], good = ['весь вечер {был|была} дома, у {него|неё} были гости', 'с {R.ins} не разговаривает с лета', 'никого ни о чём не {спрашивал|спрашивала}'];
    // one clue about each: the one about him points at him most of the time, the ones about the others seldom do
    const clue = (v, i) => { const m = personOf(S, v.id), bad = mutRoll(S, C, `clue:${v.id}`) < (v === e ? 0.85 : 0.3); return `${bad && /^видели/.test(K[(i + C.t) % 3]) ? nameCase(m, 'accusative') : m.name} ${(bad ? K : good)[(i + C.t) % 3].replace(/\{([^|}]*)\|([^}]*)\}/g, (x, p, q) => fem(m, p, q))}`; };
    const c = mutBase(S, a, C); return { ...c, A: L[0].id, B: L[1].id, D: L[2] ? L[2].id : null, c1: clue(L[0], 0), c2: clue(L[1], 1), c3: L[2] ? clue(L[2], 2) : '', names: mutNames(S, L.map(v => v.id)), ear: C.ear };
  },
  roles: { hero: 'hero', R: (S, c) => c.R, A: (S, c) => c.A, B: (S, c) => c.B }, near: ['A', 'B'], far: ['R'], prep: (S, c, sc) => { mutOf(S).earAsked = 1; if (c.D != null) sc.cast.D = c.D; }, need: mutNeed,
  title: '{R} знает то, что вы говорили только своим',
  why: ['дважды подряд {R} приходил{R?|а} туда, где накануне были вы', 'знали об этом {=names}', (S, c) => c.c1, (S, c) => c.c2, (S, c) => c.c3],
  opts: [
    { id: 'a', label: 'Сказать одно{A?му|й} {A.dat}, что завтра пойдёте на дальний конец', then: 'Если {R} придёт туда, значит, рассказал{A?|а} {A}. Если нет, вы обидите {A.acc} зря.', do: (S, c) => c.A === c.ear ? [['mut', 'caught', 'A']] : [['mut', 'wrong', 'A'], ['sway', 'A', -1, 'R.talk'], ['trust', 'A', 'hero', -0.15]], say: (S, c) => mutTrap(c, 'A') },
    { id: 'b', label: 'Сказать одно{B?му|й} {B.dat}, что завтра пойдёте на дальний конец', then: 'Если {R} придёт туда, значит, рассказал{B?|а} {B}. Если нет, вы обидите {B.acc} зря.', do: (S, c) => c.B === c.ear ? [['mut', 'caught', 'B']] : [['mut', 'wrong', 'B'], ['sway', 'B', -1, 'R.talk'], ['trust', 'B', 'hero', -0.15]], say: (S, c) => mutTrap(c, 'B') },
    { id: 'c', label: 'Сказать одно{D?му|й} {D.dat}, что завтра пойдёте на дальний конец', then: 'Если {R} придёт туда, значит, рассказал{D?|а} {D}. Если нет, вы обидите {D.acc} зря.', need: (S, c) => c.D != null && S._a.has(c.D), do: (S, c) => c.D === c.ear ? [['mut', 'caught', 'D']] : [['mut', 'wrong', 'D'], ['sway', 'D', -1, 'R.talk'], ['trust', 'D', 'hero', -0.15]], say: (S, c) => mutTrap(c, 'D') },
    { id: 'd', label: 'Никому больше не говорить, куда вы идёте', then: '{R} перестанет ходить за вами. Но кто рассказывал, вы не узнаете.', do: [['mut', 'hush']],
      say: '«Куда вы вечером?» — спрашивают {hero.acc} трижды за день. {hero} {you?отвечает|отвечаете}: «По делам»' }
  ],
  def: 'd'
});
const mutTrap = (c, r) => c[r] === c.ear ? `{R} приходит на дальний конец и стоит там до темноты. Теперь ясно, от кого {R?он|она} это услышал{R?|а}` : `На дальний конец никто не приходит. А {${r}} к вечеру узнаёт, что {${r}?его|её} проверяли`;

/* 6. The gathering: one word before they stand up */
sceneAdd({
  key: 'mut.meet', over: true, follow: true, now: true, days: 8, who: 'R',
  when(S, a) {
    const C = mutLive(S); if (!C || C.st !== 'meet' || C.step !== 'meet') return null; const g = S._g.get(C.g), R0 = S._a.get(C.R), c = mutBase(S, a, C), by = f => C.V.filter(f).sort((x, y) => mutN(y) - mutN(x) || x.id - y.id);
    const F = by(v => mutKnow(v) === 2 && v.id !== C.ear && !v.mask)[0], T = by(v => v.by.some(b => b.w === 'seat' && b.known)), W = by(v => v.wit)[0], E = C.caught != null ? mutV(C, C.caught) : null, D = C.seats.filter(id => mutV(C, id));
    c.rich = g.treasury >= g.members.length * 3 ? 1 : 0; c.p1 = clamp((S.hero.share === 'low' ? 0.68 : g.take < 0.2 ? 0.5 : 0.36) + 0.2 * (a.rep || 0), 0.2, 0.85);
    c.lean = C.V.some(v => { const l = mutKnow(v); return !v.mask && (l == null || l === -1); }) ? 1 : 0; c.p4 = clamp(0.42 + 0.25 * (a.rep || 0) + 0.2 * (0.5 - (R0.skill ?? 0.5)) - (C.why === 'hunger' || C.why === 'take' ? 0.08 : 0), 0.25, 0.65);
    if (F) { c.F = F.id; c.p2 = clamp(0.45 + 0.35 * (S._a.get(F.id).rep || 0) + 0.06 * (S._a.get(F.id).status || 0), 0.35, 0.8); }
    if (T.length > 1) { c.A = T[0].id; c.B = T[1].id; c.p3 = 0.7; } if (W) c.W = W.id; if (E) c.E = E.id;
    c.sorry = C.sorry.filter(id => S._a.has(id)); c.st = c.sorry.length ? mutNames(S, c.sorry, 'instrumental') : ''; c.two = D.length > 1 ? 1 : 0;
    c.sees = C.V.map(v => `${personOf(S, v.id).name}${v.f.length ? ` ${mutTail(S, v)}` : ''}: ${mutLvl(S, C, v, mutKnow(v))}`); c.may = C.V.some(v => !v.off && !v.mask && (mutKnow(v) == null || mutKnow(v) === 0)) ? 1 : 0; // somebody has not decided, as far as he knows
    return c;
  },
  roles: { hero: 'hero', R: (S, c) => c.R }, near: ['R'], prep: (S, c, sc) => { for (const r of ['F', 'A', 'B', 'W', 'E']) if (c[r] != null && S._a.has(c[r])) sc.cast[r] = c[r]; }, need: mutNeed,
  title: 'Сход. {R} уже сказал{R?|а} своё, теперь ждут вас',
  why: [(S, c) => c.sees[0] || '', (S, c) => c.sees[1] || '', (S, c) => c.sees[2] || '', (S, c) => c.sees[3] || '', (S, c) => c.sees[4] || '', (S, c) => c.sorry.length ? `вы обещали попросить прощения при всех: сделаете это сразу` : '', (S, c) => `голосов всего ${c.of}, вам нужна половина`],
  opts: [
    { id: 'a', label: 'Открыть амбар и дать всем пересчитать хлеб', then: (S, c) => S.hero.share === 'low' ? 'Берёте вы теперь меньше, и это видно. Кто не решил, может поверить.' : 'Там полно. Но и сколько берёте вы, тоже посчитают.', need: (S, c) => !!c.rich && !!c.may, roll: { or: ['поверят', 'не поверят'], p: (S, c) => c.p1, win: [['mut', 'zero', 'barn'], ['mut', 'vote']], lose: [['mut', 'unzero', 'shareNo'], ['mut', 'vote']],
      winSay: 'Считают вслух, всей деревней, и сбиваются дважды. Мешков больше, чем думали. Возвращаются к огню другими', loseSay: 'Считают вслух. Мешков много. «И всё это — у одного», — говорит кто-то сзади, и дальше считают молча' } },
    { id: 'b', label: 'Попросить {F.acc} встать {F?первым|первой}', then: 'Если {F.acc} уважают, за {F?ним|ней} пойдут те, кто ещё не решил. Если нет, спросят, почему вождь прячется за чужой спиной.', need: (S, c) => c.F != null && S._a.has(c.F) && !!c.may, roll: { or: ['пойдут', 'не пойдут'], p: (S, c) => c.p2, win: [['mut', 'first'], ['mut', 'zero', 'first'], ['mut', 'vote']], lose: [['mut', 'unzero', 'R.late'], ['mut', 'vote']],
      winSay: '{F} встаёт и просто переходит на вашу сторону огня. Ничего не говорит. Этого хватает', loseSay: '{F} встаёт. «А {hero?сам|сама|сами} вы что скажете?» — спрашивают {hero.acc} из темноты' } },
    { id: 'c', label: 'Спросить {A.acc} и {B.acc}, что им обещал{R?|а} {R}', then: 'Обещано им одно и то же место. Если скажут вслух, {R.dat} придётся объяснять.', need: (S, c) => c.A != null && c.B != null && S._a.has(c.A) && S._a.has(c.B), roll: { or: ['скажут', 'промолчат'], p: (S, c) => c.p3, win: [['mut', 'seats'], ['mut', 'vote']], lose: [['mut', 'unzero', 'R.late'], ['mut', 'vote']],
      winSay: '«Место рядом», — говорит {A}. «Мне тоже», — говорит {B}. Становится так тихо, что слышно огонь', loseSay: '{A} и {B} смотрят друг на друга и молчат. {R} разводит руками' } },
    { id: 'd', label: 'Дать слово {W.dat}: пусть расскажет, чем {W?его|её} пугали', then: 'Угрозы при всех звучат иначе, чем в тёмном доме.', need: (S, c) => c.W != null && S._a.has(c.W), do: [['mut', 'zero', 'turn'], ['mut', 'scold'], ['mut', 'vote']],
      say: '{W} говорит тихо и только два слова. {R} смеётся, но смеётся {R?один|одна}' },
    { id: 'e', label: 'Рассказать, как {R} подсылал{R?|а} к вам {E.acc}', then: 'Подслушивать соседей не любит никто. {E} вам этого не простит.', need: (S, c) => c.E != null && S._a.has(c.E), do: [['mut', 'zero', 'turn'], ['trust', 'E', 'hero', -0.3], ['mut', 'vote']],
      say: '{E} смотрит в землю, и этого достаточно. Те, кто стоял рядом с {E.ins}, отходят на шаг' },
    { id: 'h', label: 'Спросить {R.acc} при всех, что {R?он|она} сделает лучше', then: 'Не найдёт ответа — кто-то из тех, кто за {R?него|неё}, передумает. Найдёт — передумает кто-то из ваших.', need: (S, c) => !!c.lean, roll: { or: ['не найдёт ответа', 'найдёт ответ'], p: (S, c) => c.p4, win: [['mut', 'pull'], ['mut', 'vote']], lose: [['mut', 'slip'], ['mut', 'vote']],
      winSay: '«Лучше», — говорит {R}. Все ждут. «Всё лучше», — добавляет {R?он|она}, и кто-то у огня громко вздыхает', loseSay: '{R} загибает пальцы: крыша, колодец, хлеб к весне. Пальцев хватает, и слушают {R?его|её} хорошо' } },
    { id: 'f', label: 'Сказать, что сделано за это время, и сесть', then: 'Коротко и без игры. Кто не решил, решит сам.', do: [['mut', 'vote']],
      say: '{hero} {you?говорит|говорите} коротко: сколько хлеба, сколько крыш, кто родился. И {you?садится|садитесь}. Встают по одному' },
    { id: 'g', label: 'Уступить место {R.dat} без голосования', then: 'Вождём станет {R}. Никто никого не прогонит, и вражды не будет.', do: [['mut', 'cede']],
      say: '{hero} {you?снимает|снимаете} пояс вождя и {you?кладёт|кладёте} его перед {R.ins}. {R} не сразу решается взять' }
  ],
  def: 'f'
});

/* 7. The place is kept: what is done with him */
sceneAdd({
  key: 'mut.won', over: true, follow: true, same: true, now: true, days: 8, who: 'R',
  when(S, a) {
    const C = mutLive(S); if (!C || C.step !== 'won') return null; const g = S._g.get(C.g), R = S._a.get(C.R), c = mutBase(S, a, C), o = C.seats.map(id => personOf(S, id)).filter(Boolean)[0];
    c.r0 = C.res[0]; c.r1 = C.res[1]; c.fine = Math.floor(Math.min(12, Math.max(0, R.wealth * 0.4))); c.finet = fmtM(c.fine); c.mine = o ? nameCase(o, 'dative') : ''; c.yes = C.V.filter(v => v.side > 0).flatMap(v => [v.id, ...v.f]); c.his = C.his.filter(id => id !== C.R).concat(C.V.filter(v => v.side < 0).flatMap(v => [v.id, ...v.f])); c.kin = C.his.length - 1; return c;
  },
  roles: { hero: 'hero', R: (S, c) => c.R }, near: ['R'], need: mutNeed,
  title: (S, c) => c.r0 === c.r1 ? `Голосов поровну, ${c.r0} и ${c.r1}: вождём остаётесь вы` : `Вы остаётесь вождём: за вас ${c.r0}, за {R.acc} ${c.r1}`,
  why: ['{R} стоит у огня и ждёт, что вы скажете', (S, c) => c.his.length ? `за {R.acc} встали: ${mutNames(S, c.his.slice(0, 5))}${c.his.length > 5 ? ' и другие' : ''}` : 'за {R.acc} не встал никто'],
  opts: [
    { id: 'a', label: 'Простить при всех', then: 'Те, кто был за {R.acc}, выдохнут. А {R} останется жить рядом, и что у {R?него|неё} на уме, вы не узнаете.', do: [['mut', 'spare'], ['trustAll', '=his', 'hero', 0.15], ['rep', 'hero', 0.04]],
      say: '«Иди домой», — {you?говорит|говорите} {hero}. {R} стоит ещё немного, будто не расслышал{R?|а}, потом идёт' },
    { id: 'b', label: 'Взять с {R.gen} {=finet} зерна в общий запас', then: 'Наказание справедливое, и все его видели. {R} останется вашим врагом.', need: (S, c) => c.fine >= 2, do: [['store', 'R', '=fine'], ['mut', 'fine'], ['trustAll', '=yes', 'hero', 0.06], ['bond', 'R', 'hero', 'enemy', 'при всех {hero?забрал|забрала|забрали} мой хлеб', 0.8]],
      say: '{R} носит мешки {R?сам|сама}. Никто не помогает и никто не смеётся' },
    { id: 'c', label: 'Посадить {R.acc} рядом с собой', then: (S, c) => c.mine ? 'Соперник станет помощником. Но это место вы обещали {=mine}.' : 'Соперник станет помощником. Те, кто стоял за вас, спросят, зачем они стояли.', do: (S, c) => [['mut', 'beside'], ['mend', 'R', 'hero', '{hero?посадил|посадила|посадили} меня рядом'], ['trustAll', '=his', 'hero', 0.2], ['trustAll', '=yes', 'hero', -0.1], ...(c.mine ? [['mut', 'seatBroke']] : [])],
      say: '{R} ищет, в чём здесь подвох, не находит и садится осторожно, на самый край' },
    { id: 'd', label: 'Велеть {R.dat} уйти из деревни', then: (S, c) => c.kin ? 'Спорить станет не с кем. Но здесь остаётся {R?его|её} родня, и она запомнит.' : 'Спорить станет не с кем. А работать в деревне станет на одного человека меньше.', do: [['mut', 'exile'], ['trustAll', '=his', 'hero', -0.25]],
      say: '{R} вяжет вещи в узел при всех, не торопясь. У последнего дома оборачивается и смотрит не на {hero.acc}, а на тех, кто остался' }
  ],
  def: 'a'
});

/* --- the doors --- */
function mutLean(S, C, v, d, why) {
  if (!v) return; const R = v.fake !== undefined, was = v.lvl;
  if (R && d > 0) { v.fake = clamp(v.fake + d, 1, 2); if (d >= 2 && mutRoll(S, C, `turn:${v.id}`) < 0.4) { delete v.fake; C.ear = null; v.lvl = 1; v.up = why; mutLine(S, `${personOf(S, v.id).name} ${fem(personOf(S, v.id), 'признаётся', 'признаётся')}: ${fem(personOf(S, v.id), 'пересказывал', 'пересказывала')} ваши разговоры ${nameCase(personOf(S, C.R), 'dative')}`, 'Больше этого не будет', { who: [v.id] }); } v.done = 1; mutSee(S, v); return; }
  if (R) mutOut(S, C, v); // he has been on the other side all along, and now it is seen
  v.lvl = clamp(v.lvl + d, -2, 2); if (d > 0) { v.up = why; v.done = 1; } else if (d < 0) v.dn = why; else if (why) v.dn = why; if (was < 0 && v.lvl >= 0 && !v.up) v.up = 'turn';
  if (v.know) mutSee(S, v);
}
const mutOut = (S, C, v) => { delete v.fake; v.out = 1; if (C.ear === v.id) C.ear = null; const m = personOf(S, v.id), R = personOf(S, C.R); mutLine(S, `${m.name} всё это время ${fem(m, 'был', 'была')} за ${nameCase(R, 'accusative')}`, `Вам ${fem(m, 'он говорил', 'она говорила')} другое, а ваши разговоры ${fem(m, 'пересказывал', 'пересказывала')} ${nameCase(R, 'dative')}`, { who: [m.id, R.id] }); };
function mutDo(S, sc, mode, x) {
  const H = S.hero, a = S._a.get(H.id), C = H.mut, c = sc.c, g = C && S._g.get(C.g); if (!C || !g) return;
  const R = S._a.get(C.R), here = () => mutV(C, c.V), role = r => mutV(C, sc.cast[r]), rest = d => { C.home = S.tick + d; }, seatWord = id => { if (!(S.oaths || []).some(o => o.k === 'spring' && o.st === 'open' && o.to === id && o.what.w === 'seat')) oathGive(S, { k: 'spring', by: a.id, to: id, what: { w: 'seat', g: g.id }, due: C.at + 90 }); };
  const low = () => { shareCmd(S, { by: a.id, lvl: 'low' }); for (const v of C.V) if (v.want === 'share' && !v.done && v.id !== c.V) mutLean(S, C, v, 1, 'shareAll'); };
  const gather = d => { C.at = S.tick + d; C.next = null; C.st = 'meet'; C.step = 'meet'; };
  const over = (how) => { C.st = 'end'; C.end = S.tick; C.how = how; C.step = how; };
  switch (mode) {
    case 'told': C.step = 'go'; for (const id of c.two) { const v = mutV(C, id); if (v) mutSee(S, v); } break;
    case 'burst': C.step = 'go'; C.burst = 1; C.talk = C.R; break;
    case 'quiet': C.step = 'go'; if (C.next) C.next.at += 4; break;
    case 'rush': gather(1); break;
    case 'go': { const t = c.to[x], v = t && mutV(C, t.id); if (v && !mutWhyNot(S, C, v)) { C.talk = v.id; C.n++; } break; }
    case 'face': C.talk = C.R; break;
    case 'stay': C.idle = 1; C.ask = S.tick + 3; break;
    // a talk is over
    case 'home': { const v = here(); if (v) { v.seen = S.tick; C.lastMe = v.id; mutTrail(S, C, v); } C.talk = null; C.idle = 0; rest(MUT_REST + (C.lateBy || 0)); delete C.lateBy; break; }
    case 'give': { const m = S._a.get(c.V), v = Math.min(c.v, g.treasury); g.treasury -= v; g.grain = Math.max(0, (g.grain || 0) - v); m.wealth += v; break; }
    case 'firm': here().firm = 1; break;
    case 'gift': here().gift = 1; break;
    case 'low': low(); break;
    case 'sorry': if (!C.sorry.includes(c.V)) C.sorry.push(c.V); break;
    case 'seat': if (!C.seats.includes(c.V)) C.seats.push(c.V); seatWord(c.V); break;
    case 'men': here().shield = 1; for (const id of c.men) { const m = S._a.get(id); if (m) m.energy = Math.max(0.1, (m.energy || 0.5) - 0.12); } break;
    case 'wit': here().wit = 1; break;
    case 'mask': { const v = here(); if (v.fake === undefined) { v.mask = 1; v.lvl = Math.max(v.lvl, 1); } mutSee(S, v); break; }
    case 'eyes': for (const id of c.know) { const v = mutV(C, id); if (v) mutSee(S, v); } break;
    case 'late': C.lateBy = 2; break;
    // the rival
    case 'peace': if (c.ask === 'low') low(); else if (c.ask === 'sorry') { a.rep = clamp((a.rep || 0) - 0.04, -1, 1); } else { mutSeatGive(S, a, R, g); mutSeatBroke(S, C, a, R.id); }
      { const b = bondOf(R, a); if (b && BOND_W[b[0]] < 0) delete R.bonds[a.id]; } bump(R, a, 0.3); C.faced = 1; C.talk = null; g.coupCool = Math.max(g.coupCool || 0, S.tick + 540); over('peace');
      mutLine(S, `${R.name} больше не собирает людей против вас`, `Вы договорились: ${c.ask === 'seat' ? `${fem(R, 'он', 'она')} теперь решает рядом с вами` : c.ask === 'low' ? 'вождь будет брать себе вдвое меньше' : 'вы признали, что были неправы'}`, { who: [R.id], gs: [g.id] }); break;
    case 'no': C.faced = 1; C.talk = null; rest(MUT_REST); break;
    case 'shake': { C.faced = 1; C.talk = null; rest(MUT_REST); if (C.next) C.next.at += 6; const v = C.V.filter(w => w.lvl === -1 && w.id !== C.ear).sort((p, q) => (S._a.get(q.id).trust[a.id] || 0) - (S._a.get(p.id).trust[a.id] || 0) || p.id - q.id)[0]; if (v) { v.lvl = 0; if (v.know) mutSee(S, v); } break; }
    case 'fast': C.faced = 1; C.talk = null; rest(MUT_REST); if (C.next) C.next.at = Math.max(S.tick + 1, C.next.at - 3); break;
    case 'cast': C.faced = 1; C.talk = null; powerExile(S, R, g, a, C.ev); g.coupCool = Math.max(g.coupCool || 0, S.tick + 540); over('cast'); break;
    case 'revolt': C.faced = 1; C.talk = null; for (const v of C.V) if (!v.lvl) mutLean(S, C, v, -1, 'R.talk'); bump(R, a, -0.3); gather(1); break;
    // the one who carried his words
    case 'caught': { const v = role(x); C.caught = v.id; mutOut(S, C, v); v.dn = 'earOut'; mutSee(S, v); C.trail = 0; rest(MUT_REST - 1); const z = C.V.filter(w => w.lvl === 0).sort((p, q) => p.id - q.id)[0]; if (z) mutLean(S, C, z, 1, 'turn'); break; }
    case 'wrong': C.trail = 0; rest(MUT_REST - 1); break;
    case 'hush': C.mute = 1; break;
    // the gathering
    case 'first': C.S = c.F; break;
    case 'zero': for (const v of C.V) if (!v.lvl && !v.mask) { v.lvl = 1; v.up = x; } break;
    case 'unzero': for (const v of C.V) if (!v.lvl && !v.mask) { v.lvl = -1; v.dn = x; } break;
    case 'seats': for (const r of ['A', 'B']) { const v = role(r); if (v) { v.lvl = 1; v.up = 'seat2'; if (C.ear === v.id) { C.ear = null; delete v.fake; } } } for (const v of C.V) if (!v.lvl) { v.lvl = 1; v.up = 'count'; } break;
    // of those who only lean to one side the least sure changes his mind
    case 'pull': { const v = C.V.filter(w => w.lvl === -1).sort((p, q) => (S._a.get(q.id).trust[a.id] || 0) - (S._a.get(p.id).trust[a.id] || 0) || p.id - q.id)[0] || C.V.filter(w => !w.lvl && !w.mask).sort((p, q) => p.id - q.id)[0]; if (v) { v.lvl = 1; v.up = 'count'; if (C.ear === v.id) { C.ear = null; delete v.fake; } } break; }
    case 'slip': { const v = C.V.filter(w => w.lvl === 1 && !w.mask && !w.firm).sort((p, q) => (S._a.get(p.id).trust[a.id] || 0) - (S._a.get(q.id).trust[a.id] || 0) || p.id - q.id)[0]; if (v) { v.lvl = -1; v.dn = 'R.late'; } break; }
    case 'scold': { const v = C.V.filter(w => w.lvl === -1 && w.id !== C.ear).sort((p, q) => p.id - q.id)[0]; if (v) { v.lvl = 1; v.up = 'turn'; } break; }
    case 'vote': mutSpoil(S, C, a, R); C.voted = S.tick; if (mutVote(S, C)) mutWon(S, C); else mutLost(S, C); break;
    case 'cede': C.voted = undefined; mutCede(S, C, a, R, g); break;
    // what is done with him
    case 'spare': bump(R, a, 0.25); C.fate = 'spare'; over('won'); break;
    case 'fine': bump(R, a, -0.3); C.fate = 'fine'; over('won'); break;
    case 'beside': mutSeatGive(S, a, R, g); C.fate = 'beside'; over('won'); break;
    case 'seatBroke': mutSeatBroke(S, C, a, R.id); break;
    case 'exile': powerExile(S, R, g, a, C.evEnd); C.fate = 'exile'; over('won'); break;
  }
}
function mutSeatGive(S, a, m, g) { m.patron = a.id; m.lastPatron = a.id; m.retG = g.id; m.status = (m.status || 0) + 1; bio(S, m, 'retainer', `Садится по правую руку ${nameCase(a, 'genitive')}, вождя «${g.name}»`); }
// the place beside him goes to another than the one it was promised to
function mutSeatBroke(S, C, a, not) { for (const id of C.seats) if (id !== not) { const o = (S.oaths || []).find(q => q.k === 'spring' && q.st === 'open' && q.to === id && q.what.w === 'seat'), m = S._a.get(id); if (o) oathEnd(S, o, 'broken', 'место рядом с вождём отдано другому'); if (m) bump(m, a, -0.25); } C.seats = []; }
// before they stand up: the word of apology is said, and a place promised to two is found out
function mutSpoil(S, C, a, R) {
  if (C.sorry.length) { a.rep = clamp((a.rep || 0) - 0.03, -1, 1); for (const id of C.sorry) { const m = S._a.get(id), b = m && bondOf(m, a); if (b && BOND_W[b[0]] < 0) { delete m.bonds[a.id]; bio(S, m, 'reconcile', `${a.name} ${fem(a, 'попросил', 'попросила')} прощения при всей деревне`); } if (m) bump(m, a, 0.15); } }
  const D = C.seats.map(id => mutV(C, id)).filter(Boolean); if (D.length > 1 && mutRoll(S, C, 'two') < 0.7) for (const v of D) { v.lvl = -1; v.dn = 'seat2'; delete v.mask; }
}
// he gives the place himself: no feud, and the new chief owes him
function mutCede(S, C, a, R, g) {
  C.st = 'end'; C.end = S.tick; C.how = 'ceded';
  willCede(S, g, a, R, a, true);
}

/* --- what an answer promises, on the button (58-scenes-plain) --- */
function mutGives(S, sc, e, add) {
  const C = S.hero.mut, c = sc.c, m = e[1], nm = id => (personOf(S, id) || { name: '?' }).name, R = personOf(S, c.R); if (!C || !R) return;
  if (e[0] === 'sway') { const v = mutV(C, sceneId(S, sc, e[1])); if (!v) return; const l0 = mutKnow(v), base = l0 ?? null; if (!e[2]) return; if (base == null) { add(`${nm(v.id)} станет ${e[2] > 0 ? 'ближе к вам' : `ближе к ${nameCase(R, 'dative')}`}`, e[2] > 0 ? 'good' : 'bad'); return; } const l = clamp(base + e[2], -2, 2); add(l === base ? `${nm(v.id)} и так ${mutLvl(S, C, v, l)}` : `${nm(v.id)}: ${mutLvl(S, C, v, l)}`, l === base ? '' : e[2] > 0 ? 'good' : 'bad'); return; }
  if (m === 'give') add(`из общего запаса −${fmtM(c.v)}`, 'pay'); else if (m === 'firm') add(`${R.name} уже не переубедит`, 'good'); else if (m === 'low') { add('ваша доля урожая станет вдвое меньше', 'pay'); if (c.like && c.like.length) add(`${mutNames(S, c.like)} тоже ${c.like.length > 1 ? 'станут' : 'станет'} ближе к вам`, 'good'); }
  else if (m === 'told' || m === 'eyes') add(`узнаете про ${mutNames(S, m === 'told' ? c.two : c.know, 'accusative')}`, 'good'); else if (m === 'burst') add('разговор будет сейчас', ''); else if (m === 'rush') add('сход будет завтра', ''); else if (m === 'quiet') add(`${R.name} задержится на 4 дня`, 'good');
  else if (m === 'sorry') add('придётся извиниться перед всеми', 'pay'); else if (m === 'seat') add('вы дадите обещание', 'word'); else if (m === 'men') add(`${mutNames(S, c.men)} устанут`, 'pay'); else if (m === 'wit') add(`${nm(c.V)} расскажет об угрозах на сходе`, 'good'); else if (m === 'mask') add(`${nm(c.V)}: за вас, но тайно`, 'good');
  else if (m === 'peace') { add('людей против вас больше не собирают', 'good'); add(c.ask === 'seat' ? `${R.name} будет решать вместе с вами` : c.ask === 'low' ? 'ваша доля урожая станет вдвое меньше' : 'вы признаете, что были неправы', 'pay'); }
  else if (m === 'no') { if (sc.roll !== undefined || true) add('всё останется как есть', ''); } else if (m === 'shake') { add(`${R.name} на неделю затихнет`, 'good'); } else if (m === 'fast') add(`${R.name} поторопится`, 'bad'); else if (m === 'cast' || m === 'exile') add(`${R.name} уйдёт из деревни`, m === 'cast' ? 'good' : 'pay'); else if (m === 'revolt') { add('сход будет завтра', 'bad'); add(`кто не решил, встанет за ${nameCase(R, 'accusative')}`, 'bad'); }
  else if (m === 'hush') add(`${R.name} перестанет узнавать, где вы были`, 'good');
  else if (m === 'zero') add('кто не решил, встанет за вас', 'good'); else if (m === 'unzero') add(`кто не решил, встанет за ${nameCase(R, 'accusative')}`, 'bad'); else if (m === 'seats') add(`${nm(c.A)} и ${nm(c.B)} встанут за вас`, 'good'); else if (m === 'pull') add(`кто-то отойдёт от ${nameCase(R, 'genitive')} к вам`, 'good'); else if (m === 'slip') add(`кто-то из ваших отойдёт к ${nameCase(R, 'dative')}`, 'bad'); else if (m === 'scold') add(`кто-то отойдёт от ${nameCase(R, 'genitive')}`, 'good');
  else if (m === 'cede') { add(`вождём станет ${R.name}`, 'bad'); add('вражды не будет', 'good'); } else if (m === 'spare') add(`${R.name} останется в деревне`, ''); else if (m === 'fine') add(`в общий запас +${fmtM(c.fine)}`, 'gain'); else if (m === 'beside') add(`${R.name} будет решать вместе с вами`, 'good'); else if (m === 'seatBroke') add(`${ucFirst(c.mine)} вы слова не сдержите`, 'bad');
}
