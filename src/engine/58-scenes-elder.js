/* ---------- «Старший на острове»: the talks on the way, the gathering, and the years after (58-elder) ---------- */
// Each chief wants one thing, and gives his voice for reasons the world gives him. An answer moves him by steps the
// button names (['lean', role, d, why]); why is what he will say aloud at the gathering (ELDER_SAY). All scenes are over
// (they follow from the hero's own great deed) and stop the clock: he has walked there for this very talk.
const elderFit = (S, a) => { // the chief the hero has come to, or null
  const C = elderOf(S); if (!C || C.st !== 'road' || !visitAt(a) || a.visit.why !== 'elder' || a.visit.done) return null;
  const v = elderV(C, a.visit.g), q = v && elderG(S, v.g), L = v && S._a.get(v.id), R = S._a.get(C.R);
  return q && L && R ? { C, v, q, L, R, g: S._g.get(C.g), rg: S._g.get(C.rg), met: !visitAt(R, v.g) || !!C.met } : null;
};
function elderBase(S, a, N) {
  const { C, v, q, L, R, g, rg } = N, F = g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.age >= 16);
  const lw = C.V.find(w => w !== v && w.by.some(b => b.w === 'land' && b.known && b.m === v.g)), s2 = v.by.some(b => b.w === 'seat') && C.V.find(w => w !== v && w.by.some(b => b.w === 'seat' && b.known));
  const mine = C.seats.filter(id => id !== v.g).map(id => elderV(C, id)).filter(Boolean)[0];
  return { L: L.id, R: R.id, q: q.id, g1: g.id, g3: rg.id, where: q.name, gname: g.name, rgn: rg.name, qn: q.members.length, rn: rg.members.length, lvl: v.lvl, ll: elderLvl(S, C, v), folk: F.map(m => m.id),
    have: measN(yardNum(q.treasury)), eat: crownEat(q), barn: measN(yardNum(g.treasury)), eat1: crownEat(g), store: g.granary ? 'общем амбаре' : 'общем запасе', left: elderDays(Math.max(0, C.at - S.tick)),
    heard: v.by.slice(-2).map(b => elderHeard(S, C, v, b)), land: lw ? nameCase(S._a.get(lw.id), 'dative') : '', seat2: s2 ? nameCase(S._a.get(s2.id), 'dative') : '', mine: mine ? nameCase(S._a.get(mine.id), 'dative') : '', t: L.trust[a.id] || 0 };
}
const elderNeed = (S, c) => { const C = elderOf(S), a = S._a.get(S.hero.id), g = a && a.group && S._g.get(a.group); return !C || C.st === 'end' ? 'круга уже не будет' : !g || g.leader !== a.id ? 'вы больше не глава' : ''; };
const elderWhy = list => list.concat([(S, c) => (c.heard[0] || ''), (S, c) => (c.heard[1] || ''), (S, c) => callTook(S, c.q), 'до схода {=left}']);
// what the hero has learned about the rival can be told in any house (a promise of another's meadow, of one seat to two)
const ELDER_TELL = [
  { id: 'j', label: 'Рассказать, что {R} уже обещал{R?|а} {=land} их луг', then: 'Это правда, и проверить её легко. После такого {R.acc} здесь слушать перестанут.', need: (S, c) => !!c.land, do: [['lean', 'L', 2, 'land'], ['trust', 'L', 'R', -0.4]],
    say: '{L} переспрашивает дважды. «Мой луг? — говорит {L?он|она}. — Мой?» Больше о {R.pre} в этом доме хорошего не скажут' },
  { id: 'k', label: 'Сказать, что то же место {R} обещал{R?|а} и {=seat2}', then: 'Место рядом одно, а обещано двоим. {L} сам{L?|а} сделает выводы.', need: (S, c) => !!c.seat2, do: [['lean', 'L', 2, 'seat2'], ['trust', 'L', 'R', -0.3]],
    say: '{L} считает на пальцах: место одно, обещано двоим. «Значит, один из нас дурак, — говорит {L?он|она}. — Я не буду»' }];
// every answer ends the talk: the hero turns home
const elderHome = o => ({ ...o, ...(typeof o.do === 'function' ? { do: (S, c, sc, a) => o.do(S, c, sc, a).concat([['elder', 'home']]) } : o.roll ? { roll: { ...o.roll, win: (o.roll.win || []).concat([['elder', 'home']]), lose: (o.roll.lose || []).concat([['elder', 'home']]) } } : { do: (o.do || []).concat([['elder', 'home']]) }) });
function elderTalk(want, def) {
  sceneAdd({ key: `elder.${want}`, over: true, follow: true, now: true, days: 10, who: 'L', far: ['R', 'M'],
    when(S, a) { const N = elderFit(S, a); if (!N || !N.met || (want === 'again' ? N.v.seen === undefined : N.v.seen !== undefined || N.v.want !== want)) return null; const c = elderBase(S, a, N); return def.ctx ? def.ctx(S, a, N, c) : c; },
    roles: { hero: 'hero', L: (S, c) => c.L, R: (S, c) => c.R, ...def.roles }, near: ['L'], place: (S, c) => c.q, need: elderNeed,
    prep(S, c) { const v = elderV(elderOf(S), c.q); for (const b of v.by) b.known = 1; },
    title: def.title, why: elderWhy(def.why), opts: def.opts.concat(ELDER_TELL).map(elderHome), def: def.def });
}

/* 00. Where to go: the board of the whole matter in one question. He chooses the road, and with it whom he leaves to the rival */
// the same road is walked ten times in a life: it is told by the time of the year, and every other time by the bread taken along
const ELDER_ROAD = [
  ['{hero} {you?выходит|выходите} затемно: зимний день короткий, а до «N» K км', 'До «N» K км. {hero} {you?обматывает|обматываете} ноги потеплее и {you?выходит|выходите}'],
  ['{hero} {you?выходит|выходите} на рассвете в «N». Идти K км туда и столько же обратно', 'До «N» K км. {hero} {you?берёт|берёте} хлеба на дорогу и сухую рубаху'],
  ['{hero} {you?выходит|выходите} до жары. До «N» K км', 'До «N» K км. {hero} {you?заворачивает|заворачиваете} хлеб в тряпицу и {you?выходит|выходите}'],
  ['{hero} {you?выходит|выходите} на рассвете в «N». Идти K км', 'До «N» K км. {hero} {you?берёт|берёте} хлеб и {you?обещает|обещаете} не задерживаться'],
];
const elderRoad = (S, t) => { const l = ELDER_ROAD[seasonOf(S.tick, S.climate)] || ELDER_ROAD[1]; return l[(hash32(`${S.seed}|road|${S.tick}`) >>> 0) % l.length].replace('«N»', `«${t.n}»`).replace('K км', `${t.km}\u00a0км`); };
const elderGoOpt = i => ({ id: 'abcde'[i], label: (S, c) => c.to[i] ? c.to[i].l : '', then: (S, c) => c.to[i] ? c.to[i].h : '', need: (S, c) => !!c.to[i], do: [['elder', 'go', i]], say: (S, c) => elderRoad(S, c.to[i]) });
sceneAdd({
  key: 'elder.go', over: true, far: ['R'], follow: true, now: true, days: 10, who: 'R',
  when(S, a) {
    const C = elderOf(S); if (!C || C.st !== 'road' || a.visit || S.tick < (C.home ?? 0) || S.tick < (C.ask ?? 0) || !visitLeft(S, C)) return null;
    const R = S._a.get(C.R), to = [], no = [], n = elderCount(C), nx = C.next && elderG(S, C.next.g), at = R && R.visit && !R.visit.back && R.visit.why === 'rival' ? R.visit : null; if (!R) return null;
    for (const v of C.V) { const q = S._g.get(v.g), L = S._a.get(v.id), w = visitWhyNot(S, a, C, q, v); if (w) { no.push(`${L.name}, «${q.name}»: ${elderLvl(S, C, v)}. Идти туда рано: ${w}`); continue; }
      to.push({ g: v.g, n: q.name, km: visitKm(a, q), l: `К ${nameCase(L, 'dative')}, «${q.name}»: ${elderLvl(S, C, v)}`, h: `${elderHint(S, C, v)}${at && at.g === v.g ? `. ${R.name} ${at.at === undefined ? 'уже идёт туда' : 'сейчас там'}` : ''}. Идти ${visitKm(a, q)}\u00a0км` }); }
    if (!to.length) return null; const lf = visitLeft(S, C);
    return { R: R.id, to, no: no.slice(0, 2), wait: C.idle ? '10 дней' : '5 дней', first: C.n ? 0 : 1, left: elderDays(Math.max(0, C.at - S.tick)), me: elderVoices(n.me), rn: elderVoices(n.R), und: n.und, lf: lf === 1 ? 'больше ни к кому вы уже не успеете: это последняя дорога' : `успеете сходить ещё ${lf} ${pl(lf, 'раз', 'раза', 'раз')}, считая этот`,
      nx: at ? (at.at === undefined ? `{R} сейчас в дороге: идёт в «${S._g.get(at.g).name}»` : `{R} сейчас в «${S._g.get(at.g).name}»`) : nx ? `{R} через ${elderDays(Math.max(1, C.next.at - S.tick))} пойдёт в «${nx.name}»` : '{R} больше никуда не собирается' };
  },
  roles: { hero: 'hero', R: (S, c) => c.R }, need: (S, c, sc) => { const C = elderOf(S), a = S._a.get(S.hero.id); return !C || C.st !== 'road' ? 'ходить к вождям больше не нужно' : a && a.visit ? 'вы уже в дороге' : crownNeed(S, c, sc); },
  title: (S, c) => c.first ? 'К кому из вождей вы пойдёте сначала?' : 'К кому из вождей вы пойдёте теперь?',
  why: ['до схода {=left}: за вас {=me} вместе с вашим, за {R.acc} {=rn}', (S, c) => c.nx, (S, c) => c.lf, (S, c) => c.no[0] || '', (S, c) => c.no[1] || ''],
  opts: [0, 1, 2, 3, 4].map(elderGoOpt).concat([{ id: 'h', label: 'Пока остаться дома', then: 'Спросят снова через {=wait}. А пойти можно в любой день: кнопки есть в «Моём деле».', do: [['elder', 'stay']], say: '{hero} {you?остаётся|остаётесь} дома. {R} дома не сидит' }]),
  def: 'h'
});

/* 0. The rival is already at the table */
sceneAdd({
  key: 'elder.both', over: true, follow: true, now: true, days: 10, who: 'R',
  when(S, a) { const N = elderFit(S, a); if (!N || N.met) return null; const c = elderBase(S, a, N); c.p = clamp(0.5 + 0.3 * ((a.rep || 0) - (N.R.rep || 0)) + 0.3 * ((N.L.trust[a.id] || 0) - (N.L.trust[N.R.id] || 0)) + 0.06 * N.v.lvl, 0.2, 0.8); return c; },
  roles: { hero: 'hero', L: (S, c) => c.L, R: (S, c) => c.R }, near: ['L'], place: (S, c) => c.q, need: elderNeed,
  title: 'За столом у {L.gen} уже сидит {R}',
  why: ['сейчас {L} {=ll}', '{R} {R?пришёл|пришла} с тем же, с чем и вы: просить голос', 'до схода {=left}'],
  opts: [
    { id: 'a', label: 'Сесть напротив и спорить при хозя{L?ине|йке}', then: 'Кто окажется убедительнее, того {L} и запомнит. {R} после этого уйдёт ни с чем, если проиграет.',
      roll: { or: ['поверят вам', 'поверят {R.dat}'], p: (S, c) => c.p, win: [['lean', 'L', 1, 'duel'], ['elder', 'spoil']], lose: [['lean', 'L', -1, 'R.duel'], ['elder', 'spoil']],
        winSay: '{R} уходит, не доев. {L} смотрит {R?ему|ей} вслед: «А вот про это {R?он|она} мне не говорил{R?|а}»', loseSay: '{R} отвечает тихо и коротко, а {hero} {you?говорит|говорите} всё громче. {L} это замечает' } },
    { id: 'b', label: 'Спросить {R.acc} при хозя{L?ине|йке}, что {R?он|она} здесь обещает', then: 'Обещать что-нибудь при вас {R?он|она} не станет. Но и вы вперёд не продвинетесь.', do: [['elder', 'spoil'], ['trust', 'R', 'hero', -0.1]],
      say: '«Да просто в гости {R?зашёл|зашла}», — улыбается {R}. Обещать что-нибудь после этого уже неловко' },
    { id: 'c', label: 'Подождать на улице, пока {R?он|она} уйдёт', then: 'Последнее слово останется за вами. Но и {R} договорит до конца.', do: [['elder', 'wait']],
      say: '{hero} {you?сидит|сидите} на чужой лавке у чужого дома. За стеной смеются' }
  ],
  def: 'c'
});

/* 1. The six wants */
elderTalk('bread', {
  ctx(S, a, N, c) { const g = N.g; c.v = Math.round(clamp(N.q.members.length * 1.1, 6, Math.max(6, Math.min(40, g.treasury * 0.4)))); c.vt = fmtM(c.v); c.v2 = Math.round(c.v * 1.5); c.v2t = fmtM(c.v2); c.own = Math.round(clamp(c.v * 0.4, 3, 10)); c.ownt = fmtM(c.own); return c; },
  title: '{L} ставит перед вами пустую миску: «Сначала про хлеб, потом про старшего»',
  why: ['в «{=where}» {=have} зерна на {=eat}', 'в вашем {=store} {=barn} на {=eat1}'],
  opts: [
    { id: 'a', label: 'Послать им {=vt} из вашего общего запаса', then: 'Сытая зима запоминается лучше слов. Свои спросят, почему чужим.', need: (S, c) => S._g.get(c.g1).treasury >= c.v + S._g.get(c.g1).members.length * 1.5, do: [['elder', 'give'], ['lean', 'L', 2, 'bread'], ['trustAll', '=folk', 'hero', -0.03]],
      say: 'Мешки носят до вечера. {L} считает их {L?сам|сама} и на последнем говорит: «Ладно. Про старшего я всё {L?понял|поняла}»' },
    { id: 'b', label: 'Пообещать {=v2t} после схода', then: 'Сейчас это ничего не стоит. Но за обещанным придут, выберут вас или нет.', do: [['lean', 'L', 1, 'breadWord'], ['elder', 'debt']],
      say: '«После схода», — повторяет {L} и делает зарубку на косяке. Зарубка выходит глубокая' },
    { id: 'c', label: 'Отдать {=ownt} из своего запаса', then: 'Меньше, зато ваше, а не общее. {L} разницу видит.', need: (S, c, sc, a) => a.wealth >= c.own + 3, do: [['spend', 'hero', '=own'], ['elder', 'own'], ['lean', 'L', 1, 'breadOwn'], ['trust', 'L', 'hero', 0.25]],
      say: '«Это ваше? — спрашивает {L}. — Не деревни?» И убирает мешок не в амбар, а в дом, где дети' },
    { id: 'd', label: 'Сказать, что голос за хлеб не покупают', then: 'Красиво. Но есть {L.dat} от этого нечего.', do: [['lean', 'L', -1, 'breadNo'], ['rep', 'hero', 0.02]],
      say: '{L} убирает миску. «Красиво сказано, — говорит {L?он|она}. — Детям передам»' }
  ], def: 'd'
});
elderTalk('feud', {
  ctx(S, a, N, c) {
    const f = elderG(S, N.v.foe), M = f && S._a.get(f.leader); if (!M || M.id === N.L.id || M.id === a.id) { N.v.want = 'doubt'; return null; }
    const w = elderV(N.C, f.id); c.f = f.id; c.M = M.id; c.fn = f.name; c.hw = hostWord(S.hostility[key(N.q.id, f.id)] || 0.2); c.mv = w ? 1 : 0; c.ml = w ? elderLvl(S, N.C, w) : ''; c.p = clamp(0.42 + 0.3 * c.t + 0.3 * (M.trust[a.id] || 0) + 0.2 * (a.rep || 0) - 0.15 * (S.hostility[key(N.q.id, f.id)] || 0), 0.2, 0.8); return c;
  },
  roles: { M: (S, c) => c.M },
  title: '{L} спрашивает с порога: «Вы со мной или с {M.ins}?»',
  why: ['между «{=where}» и «{=fn}» {=hw}', (S, c) => c.mv ? '{M} из «{=fn}» тоже голосует, и сейчас {M?он|она} {=ml}' : c.M === c.R ? '{M} — тот самый человек, который хочет быть старшим вместо вас' : '{M} из «{=fn}» голосовать не приедет, но узнает обо всём'],
  opts: [
    { id: 'a', label: 'Встать на сторону {L.gen}', then: '{L} будет за вас. {M} услышит об этом раньше, чем вы вернётесь домой.', do: (S, c) => [['lean', 'L', 2, 'feud'], ...(c.mv ? [['lean', 'M', -2, 'feudNo']] : [['hostile', '=g1', '=f', 0.3]]), ['trust', 'M', 'hero', -0.3]],
      say: '«Вот и хорошо», — говорит {L} и впервые за вечер предлагает сесть' },
    { id: 'b', label: 'Позвать {M.acc} сюда и помирить их', then: (S, c) => c.mv ? 'Выйдет — получите два голоса. Не выйдет — потеряете оба.' : 'Выйдет — {L} будет вам обязан{L?|а}. Не выйдет — виноваты будете вы.',
      roll: { or: ['помирятся', 'разругаются'], p: (S, c) => c.p, win: [['elder', 'peace'], ['lean', 'L', 1, 'peace'], ['lean', 'M', 1, 'peace']], lose: [['lean', 'L', -1, 'feudLost'], ['lean', 'M', -1, 'feudLost']],
        winSay: '{M} приходит к вечеру. Первый час молчат, второй кричат, потом {L} достаёт кувшин. Расходятся уже спокойно', loseSay: '{M} приходит, и через полчаса они уже вспоминают дедов. И {L}, и {M} решают, что свели их нарочно' } },
    { id: 'c', label: 'Пообещать, что их спор рассудит сход', then: 'Никого не обидите. Но и за вас {L} от этого не станет.', do: [['trust', 'L', 'hero', 0.05]],
      say: '«Сход, — говорит {L}. — Это значит никто и никогда». Но провожает до последнего дома' }
  ], def: 'c'
});
elderTalk('fear', {
  ctx(S, a, N, c) { c.thr = N.v.by.some(b => b.w === 'threat') ? 1 : 0; c.p = clamp(0.4 + 0.35 * c.t + 0.1 * N.v.lvl + 0.15 * (a.rep || 0), 0.15, 0.8); c.hq = (S.hostility[key(N.q.id, N.rg.id)] || 0) > 0.2 ? 1 : 0; return c; },
  title: '{L} сначала закрывает дверь, потом говорит',
  why: ['в «{=where}» {=qn} взрослых, у {R.gen} в «{=rgn}» {=rn}', (S, c) => c.hq ? 'с деревней {R.gen} они не в ладах' : 'деревня {R.gen} от них близко, ваша дальше'],
  opts: [
    { id: 'a', label: 'Пообещать: тронут их — придёт вся ваша деревня', then: 'Бояться {L?ему|ей} станет нечего, и пугать {L?его|её} дальше бесполезно. С {R.ins} вы после этого не друзья.', do: [['lean', 'L', 2, 'shield'], ['elder', 'shield'], ['hostile', '=g1', '=g3', 0.2]],
      say: '{L} долго смотрит на {hero.acc}, потом открывает дверь обратно. «Пусть слышат», — говорит {L?он|она}' },
    { id: 'b', label: 'Уговорить {L.acc} рассказать об угрозах на сходе', then: 'Скажет при всех — и {R.dat} придётся отвечать. Но может и испугаться прямо сейчас.', need: (S, c) => !!c.thr,
      roll: { or: ['согласится', 'испугается'], p: (S, c) => c.p, win: [['lean', 'L', 1, 'fearWit'], ['elder', 'witness']], lose: [['lean', 'L', -1, 'R.threat']],
        winSay: '«Скажу, — отвечает {L} не сразу. — Только сядьте ко мне поближе»', loseSay: '«Вы уйдёте, а нам тут жить», — говорит {L} и открывает дверь: разговор окончен' } },
    { id: 'c', label: 'Сказать, что {R} сам{R?|а} боится, потому и бегает по деревням', then: 'Ничего не стоит. Иногда этого хватает.',
      roll: { or: ['подействует', 'не подействует'], p: 0.42, win: [['lean', 'L', 1, 'fearTalk']], lose: [],
        winSay: '{L} усмехается: «И правда, {R?зачастил|зачастила}». И засов задвигает уже не до конца', loseSay: '«Боится, — соглашается {L}. — Только у {R?него|неё} {=rn} человек, а у меня {=qn}»' } },
    { id: 'd', label: 'Не давить: выслушать и уйти', then: 'Голоса не прибавится. Но выговориться {L.dat} было больше некому.', do: [['trust', 'L', 'hero', 0.12]],
      say: '{L} говорит долго, {hero} {you?кивает|киваете}. На улице слышно, как за спиной задвигают засов' }
  ], def: 'd'
});
elderTalk('pride', {
  ctx(S, a, N, c) { const y = Math.floor(N.L.age - a.age); c.old = y > 7 ? yrs(y) : ''; c.big = N.q.members.length > N.g.members.length ? 1 : 0; c.gn = N.g.members.length; c.p = clamp(0.38 + 0.3 * c.t + 0.25 * (a.rep || 0) + 0.15 * (N.L.coop || 0), 0.15, 0.75); return c; },
  title: '{L} не встаёт вам навстречу',
  why: [(S, c) => c.old ? '{L} старше вас на {=old}' : c.big ? 'в «{=where}» {=qn} взрослых, в вашей деревне {=gn}' : 'о {L.pre} тоже говорили, что из {L?него|неё} вышел бы старший',
    (S, c) => c.old ? '{L?он|она} говорит: «Старшим зовут того, кто больше прожил, а не того, кто первым позвал»' : c.big ? '{L?он|она} говорит: «Старшим зовут того, за кем больше людей, а не того, кто первым позвал»' : '{L?он|она} говорит: «Кто первым позвал, тот ещё не старший»'],
  opts: [
    { id: 'a', label: 'Поклониться первым, при {L?его|её} людях', then: '{L} это оценит. Но дома об этом тоже узнают.', do: [['lean', 'L', 1, 'bow'], ['trust', 'L', 'hero', 0.2], ['trustAll', '=folk', 'hero', -0.05]],
      say: '{hero} {you?кланяется|кланяетесь} перв{hero?ым|ой}. {L} держит паузу, потом встаёт и кланяется в ответ, чуть ниже, чем собирал{L?ся|ась}' },
    { id: 'b', label: 'Пообещать {L.dat} место рядом с собой', then: (S, c) => c.mine ? 'Но это место вы уже обещали {=mine}. На сходе они сядут рядом и сравнят.' : 'Место по правую руку от старшего. Оно одно: второй раз его лучше не обещать.', do: [['lean', 'L', 2, 'seat'], ['elder', 'seat']],
      say: '«По правую?» — уточняет {L} и только после этого предлагает {hero.dat} сесть' },
    { id: 'c', label: (S, c) => c.old ? 'Ответить: старшим нужен не самый старый, а самый упрямый' : 'Ответить: старшим нужен не самый важный, а самый упрямый', then: 'Либо рассмеётся, либо выставит за дверь.',
      roll: { or: ['рассмеётся', 'обидится'], p: (S, c) => c.p, win: [['lean', 'L', 2, 'bold']], lose: [['lean', 'L', -1, 'boldNo']],
        winSay: '{L} хохочет так, что в сенях просыпается собака: «Вот теперь похоже на разговор»', loseSay: '«Упрямых я видел{L?|а} много, — говорит {L}. — Они все вон там», — и кивает в сторону могил' } },
    { id: 'd', label: 'Сесть рядом и помолчать', then: 'Голоса не прибавится, но и лишнего никто не скажет.', do: [['trust', 'L', 'hero', 0.08]],
      say: '{hero} и {L} сидят рядом и смотрят на огонь. Молчать с {L.ins}, оказывается, легко' }
  ], def: 'd'
});
elderTalk('doubt', {
  ctx(S, a, N, c) { c.said = N.C.noTax ? 1 : 0; c.p = clamp(0.42 + 0.25 * (N.L.coop || 0) + 0.2 * c.t + (N.q.treasury / Math.max(1, N.q.members.length) < 6 ? 0.12 : 0), 0.2, 0.8); c.p2 = clamp(0.2 + 0.45 * (N.L.ambition || 0) + 0.15 * c.t, 0.15, 0.7); return c; },
  title: '{L} спрашивает: «А зачем нам вообще старший?»',
  why: ['до сих пор каждая деревня жила своим умом', '{L} боится одного: сначала старший судит споры, а потом собирает дань'],
  opts: [
    { id: 'a', label: (S, c) => c.said ? 'Повторить и здесь: дани при вас не будет' : 'Дать слово: дани при вас не будет', then: '{L} на это и рассчитывал{L?|а}. Но если станете старшим, брать долю себе будет уже нельзя.', do: [['lean', 'L', 1, 'noTax'], ['elder', 'noTax']],
      say: '{L} зовёт соседей и просит повторить при них. {hero} {you?повторяет|повторяете}. {L} загибает палец: «Раз. Я запомнил{L?|а}»' },
    { id: 'b', label: 'Сказать: чтобы в голодный год никто не остался один', then: 'Поверит, если голодный год {L?сам помнит|сама помнит}.',
      roll: { or: ['поверит', 'не поверит'], p: (S, c) => c.p, win: [['lean', 'L', 1, 'hungry']], lose: [],
        winSay: '{L} смотрит на детей у двери. «Такой год у нас был», — говорит {L?он|она} наконец', loseSay: '«В голодный год, — отвечает {L}, — каждый считает свои мешки. И вы будете»' } },
    { id: 'c', label: 'Признаться: просто потому, что вам этого хочется', then: 'Честность тут редкость. Её или оценят, или нет.',
      roll: { or: ['оценит', 'не оценит'], p: (S, c) => c.p2, win: [['lean', 'L', 2, 'honest']], lose: [['lean', 'L', -1, 'honestNo']],
        winSay: '«Хоть кто-то не врёт», — говорит {L} и протягивает {hero.dat} руку', loseSay: '«Спасибо, что сказали, — кивает {L}. — Теперь я точно против»' } },
    { id: 'd', label: 'Согласиться, что старший не нужен', then: 'Понравитесь. Но зачем тогда приходили?', do: [['trust', 'L', 'hero', 0.12]],
      say: '{hero} и {L} смеются вместе. Потом {L} весь вечер думает, зачем {hero} {you?приходил|приходили}{hero?|а|}' }
  ], def: 'd'
});
elderTalk('drink', {
  ctx(S, a, N, c) { c.unk = N.C.V.some(w => w !== N.v && w.by.some(b => !b.known)) ? 1 : 0; c.p = clamp(0.4 + 0.25 * (a.energy || 0.5) + 0.2 * c.t, 0.25, 0.75); return c; },
  title: '{L} ставит на стол кувшин: «О деле потом. Сначала посидим»',
  why: ['гостей {L} любит, а просьбы с порога нет', 'вы с дороги и устали'],
  opts: [
    { id: 'a', label: 'Пить наравне и рассказывать истории', then: 'Либо к утру вы друзья, либо наговорите лишнего.',
      roll: { or: ['подружитесь', 'наговорите лишнего'], p: (S, c) => c.p, win: [['lean', 'L', 2, 'drink'], ['tire', 'hero', 0.08]], lose: [['lean', 'L', -1, 'drinkBad'], ['tire', 'hero', 0.12]],
        winSay: 'Под утро {L} знает о {hero.pre} всё, и {L?ему|ей} это нравится. О деле так и не поговорили, да уже и не надо', loseSay: 'К полуночи {hero} {you?проговаривается|проговариваетесь}, что голоса уже посчитаны. «И мой?» — спрашивает {L} совсем трезвым голосом' } },
    { id: 'b', label: 'Пить мало, а слушать много', then: 'Голоса не прибавится. Зато узнаете, что {R} обещал{R?|а} в других деревнях.', need: (S, c) => !!c.unk, do: [['elder', 'ears'], ['trust', 'L', 'hero', 0.05]],
      say: '{L} говорит о погоде, о зяте и между делом о том, кому и что наобещал{R?|а} {R}' },
    { id: 'c', label: 'Сразу сказать, зачем пришли', then: 'Быстро и честно. Но хозя{L?ин|йка} просил{L?|а} не так.',
      roll: { or: ['оценит', 'обидится'], p: 0.45, win: [['lean', 'L', 1, 'direct']], lose: [['lean', 'L', -1, 'directNo']],
        winSay: '«Ну раз так», — говорит {L}, отодвигает кувшин и слушает до конца', loseSay: '{L} молча затыкает кувшин и убирает его под лавку. Разговор выходит сухой во всех смыслах' } },
    { id: 'd', label: 'Отказаться: завтра дальняя дорога', then: 'Уйдёте с ясной головой и ни с чем.', do: [['trust', 'L', 'hero', -0.04]],
      say: '«Как знаете», — говорит {L} и наливает себе' }
  ], def: 'd'
});

// hands are short: here time is the price
elderTalk('roof', {
  ctx(S, a, N, c) { const F = N.g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.sex === 'm' && m.age >= 16 && m.age < 55 && m.name !== S._a.get(c.R).name && m.name !== N.L.name).sort((x, y) => (y.energy || 0) - (x.energy || 0) || x.id - y.id).slice(0, 2); c.men = F.map(m => m.id); c.mn = F.map(m => m.name).join(' и '); c.p = clamp(0.3 + 0.3 * c.t + 0.2 * (N.L.coop || 0), 0.15, 0.7); return c; },
  title: '{L} кричит вам с недостроенной крыши: «Слезу к темноте. Или лезьте сюда!»',
  why: ['в «{=where}» {=qn} взрослых, и рук не хватает', S => seasonOf(S.tick, S.climate) === 0 ? 'метели ждут со дня на день' : 'дождя ждут со дня на день'],
  opts: [
    { id: 'a', label: 'Залезть и работать, пока не накроют', then: 'Это ещё несколько дней, и дома вас заждутся. Зато такое помнят дольше слов.', do: [['lean', 'L', 2, 'roof'], ['elder', 'roof'], ['tire', 'hero', 0.12]],
      say: '{L} подаёт {hero.dat} руку и топор. Дом накрывают три дня, и на второй {L} сам{L?|а} говорит с другого конца крыши: «Да понял{L?|а} я про сход. Приеду»' },
    { id: 'b', label: (S, c) => `Прислать на помощь своих: это ${c.mn}`, then: 'Вы успеете и в другие деревни. Но помните: помогут они, а не вы.', need: (S, c) => (c.men || []).length === 2, do: [['lean', 'L', 1, 'roofMen'], ['elder', 'men']],
      say: (S, c) => `${c.mn} приходят через день и работают молча. {L} кормит их хорошо и просит передать вам поклон` },
    { id: 'c', label: 'Крикнуть снизу, зачем пришли', then: 'Быстро. Но {L} занят{L?|а}, и слышит вас вся улица.',
      roll: { or: ['ответит «да»', 'обидится'], p: (S, c) => c.p, win: [['lean', 'L', 1, 'direct']], lose: [['lean', 'L', -1, 'roofNo']],
        winSay: '«За вас, за вас! — кричит {L} сверху. — Жердь подайте!»', loseSay: '«Старший, значит? — переспрашивает {L} на всю улицу. — А жердь подать старший может?»' } },
    { id: 'd', label: 'Подождать до темноты и поговорить о погоде', then: 'Голоса не прибавится. Но и мешать вы не станете.', do: [['trust', 'L', 'hero', 0.08]],
      say: '{L} спускается, когда уже ничего не видно, и засыпает за столом посреди слова «сход»' }
  ], def: 'd'
});

/* 2. Come again: something is agreed already, or somebody has been here since */
const ELDER_AFTER = { // how he is met when the rival has been here since
  threat: '{L} встречает вас у крайнего дома и оглядывается на дорогу', seat: '{L} спрашивает с порога: «А у вас рядом со старшим место есть?»', land: '{L} ведёт вас краем чужого луга и ничего не объясняет',
  grain: 'У {L.gen} под навесом новые мешки, и завязаны они не по-здешнему', talk: '{L} отводит глаза: после вас здесь был{R?|а} {R}' };
elderTalk('again', {
  ctx(S, a, N, c) { const v = N.v; c.gift = v.gift ? 0 : Math.round(clamp(Math.max(N.q.members.length * 0.5, N.g.treasury * 0.03), 4, 40)); c.vt = fmtM(c.gift); c.cart = N.C.cart || N.g.treasury < N.g.members.length * 8 || N.g.treasury < 150 ? 0 : Math.round(clamp(N.g.treasury * 0.12, 20, 120) / 5) * 5; c.cvt = fmtM(c.cart); c.rich = N.g.treasury > N.g.members.length * 8 && N.g.treasury > 150 ? 1 : 0; c.thr = v.by.some(b => b.w === 'threat') && !v.shield ? 1 : 0; c.seat = N.C.seats.includes(v.g) ? 0 : 1; c.p = clamp(0.5 + 0.35 * c.t + 0.05 * v.lvl, 0.2, 0.85); c.after = v.by.some(b => b.t > v.seen) ? 1 : 0; c.aw = (v.by[v.by.length - 1] || {}).w || ''; return c; },
  title: (S, c) => c.lvl === 2 ? '{L} встречает вас ещё у крайнего дома' : c.after ? ELDER_AFTER[c.aw] || ELDER_AFTER.talk : c.lvl > 0 ? '{L} рад{L?|а} вам, но о главном молчит' : '{L} ещё думает и охотно говорит о погоде',
  why: ['сейчас {L} {=ll}', (S, c) => c.rich && c.lvl < 2 ? 'в вашем {=store} {=barn} на {=eat1}, и здесь об этом знают' : ''],
  opts: [
    { id: 'a', label: 'Напомнить, о чём говорили в прошлый раз', then: 'Ничего не стоит. Но напоминать любят не все.', need: (S, c) => !c.land && !c.seat2,
      roll: { or: ['подействует', 'не подействует'], p: (S, c) => c.p, win: [['lean', 'L', 1, 'again']], lose: [],
        winSay: '«Помню я, помню», — говорит {L}, и видно, что теперь уже не забудет', loseSay: '«Я всё помню, — говорит {L}. — Но ко мне и другие ходят»' } },
    { id: 'b', label: 'Оставить подарок: {=vt} зерна из общего запаса', then: 'Подарок примут. Второй такой уже не удивит.', need: (S, c) => c.gift > 0 && S._g.get(c.g1).treasury >= c.gift + S._g.get(c.g1).members.length, do: [['elder', 'gift'], ['lean', 'L', 1, 'gift']],
      say: '«Это ещё зачем?» — говорит {L}, а мешок уже стоит у {L?него|неё} за дверью' },
    { id: 'f', label: 'Пригнать сюда воз: {=cvt} из общего запаса', then: 'Такое видит вся деревня, и {L} уже не передумает так просто. Но второй воз ваши люди из амбара не отпустят.', need: (S, c) => c.cart > 0 && c.lvl < 2, do: [['elder', 'cart'], ['lean', 'L', 2, 'cart'], ['trustAll', '=folk', 'hero', -0.06]],
      say: 'Воз разгружают до темноты, и помогать выходят даже те, кого не звали. {L} стоит в стороне и считает губами' },
    { id: 'c', label: 'Пообещать: тронут их — придёт вся ваша деревня', then: 'Пугать {L?его|её} дальше будет бесполезно. С {R.ins} вы после этого не друзья.', need: (S, c) => !!c.thr, do: [['lean', 'L', 2, 'shield'], ['elder', 'shield'], ['hostile', '=g1', '=g3', 0.2]],
      say: '{L} выдыхает так, будто не дышал{L?|а} с прошлого раза' },
    { id: 'd', label: 'Пообещать {L.dat} место рядом с собой', then: (S, c) => c.mine ? 'Но это место вы уже обещали {=mine}. На сходе они сядут рядом и сравнят.' : 'Место по правую руку от старшего. Оно одно: второй раз его лучше не обещать.', need: (S, c) => !!c.seat && c.lvl < 2, do: [['lean', 'L', 2, 'seat'], ['elder', 'seat']],
      say: '«Рядом — это хорошо, — говорит {L}. — Рядом я согла{L?сен|сна}»' },
    { id: 'e', label: 'Посидеть, послушать новости и уйти', then: 'Голоса не прибавится, но и давить вы не станете.', do: [['trust', 'L', 'hero', 0.06]],
      say: '{L} рассказывает, кто женился и у кого утонула лодка. О сходе не говорят, и всем от этого легче' }
  ], def: 'e'
});

/* 3. The gathering */
const elderAt = (S, step) => { const C = elderOf(S); if (!C || C.st !== 'meet' || C.step !== step) return null; const a = S._a.get(S.hero.id), R = S._a.get(C.R), g = elderG(S, C.g), rg = elderG(S, C.rg); return a && R && g && rg ? { C, a, R, g, rg } : null; };
const elderSees = (S, C) => C.V.map(v => `${S._a.get(v.id).name} из «${S._g.get(v.g).name}» ${elderLvl(S, C, v)}`);
const elderTally = (S, N) => { const n = elderCount(N.C); return { R: N.R.id, g1: N.g.id, g3: N.rg.id, me: n.me, rn: n.R, und: n.und, met: elderVoices(n.me), rnt: elderVoices(n.R), sees: elderSees(S, N.C), rgn: N.rg.name, lead: n.me - n.R }; };
const elderSum = (S, c) => c.und ? `сейчас за вас ${c.met}, за {R.acc} ${c.rnt}, не ${pl(c.und, 'решил', 'решили', 'решили')} ${c.und}` : `сейчас за вас ${c.met}, за {R.acc} ${c.rnt}`;
sceneAdd({
  key: 'elder.meet', over: true, follow: true, now: true, days: 12, who: 'R',
  when(S) {
    const N = elderAt(S, 'meet'); if (!N) return null; const { C, a, R } = N, c = elderTally(S, N), by = (x, y) => y.lvl - x.lvl || x.g - y.g;
    const T = elderSeats(C).sort(by).slice(0, 2), W = C.V.filter(v => v.wit).concat(elderScared(C)).sort((x, y) => (y.wit || 0) - (x.wit || 0) || by(x, y))[0];
    if (T.length > 1) { c.s1 = T[0].id; c.s2 = T[1].id; c.p1 = clamp(0.5 + 0.1 * (T[0].lvl + T[1].lvl) + 0.2 * (a.rep || 0), 0.2, 0.88); }
    if (W) { const L = S._a.get(W.id); c.w = W.id; c.p2 = W.wit ? 0.85 : clamp(0.32 + 0.14 * W.lvl + 0.3 * (L.trust[a.id] || 0), 0.1, 0.8); }
    c.p3 = clamp((c.lead > 0 ? 0.6 : c.lead === 0 ? 0.4 : 0.15) + 0.25 * (R.coop || 0) - 0.2 * (R.ambition || 0), 0.05, 0.8); return c;
  },
  roles: { hero: 'hero', R: (S, c) => c.R }, need: elderNeed,
  title: 'Сход вождей: все сидят у вашего огня и ждут, кто заговорит первым',
  why: [(S, c) => c.sees[0] || '', (S, c) => c.sees[1] || '', (S, c) => c.sees[2] || '', (S, c) => c.sees[3] || '', (S, c) => c.sees[4] || '', elderSum],
  opts: [
    { id: 'a', label: 'Сказать просто: пусть каждый назовёт имя', then: (S, c) => c.und ? 'Кто ещё не решил, решит сейчас. И {R} молчать не станет.' : 'Все уже решили. Но {R} ещё может вставить слово.', do: [['elder', 'turn']],
      say: S => { const C = S.hero.elder; return `«Говорить будем по очереди», — {you?начинает|начинаете} {hero}. ${C && C.step === 'turn' ? '{R} поднимает руку: {R?ему|ей} есть что сказать раньше' : C && C.quiet && S._a.has(C.quiet) ? `{R} смотрит на ${nameCase(S._a.get(C.quiet), 'accusative')} и молчит: пугать там больше некого` : '{R} открывает рот и закрывает: сказать нечего'}`; } },
    { id: 'b', label: (S, c) => `Спросить {R.acc} при всех, кому обещано место рядом`, then: (S, c) => `Его обещали двоим: ${nameCase(S._a.get(c.s1), 'dative')} и ${nameCase(S._a.get(c.s2), 'dative')}. Если они это скажут вслух, {R} потеряет обоих.`, need: (S, c) => c.s1 != null && S._a.has(c.s1) && S._a.has(c.s2),
      roll: { or: ['подтвердят', 'промолчат'], p: (S, c) => c.p1, win: [['elder', 'seatWin'], ['elder', 'turn']], lose: [['elder', 'slander'], ['elder', 'turn']],
        winSay: (S, c) => `${S._a.get(c.s1).name} и ${S._a.get(c.s2).name} смотрят друг на друга, потом на {R.acc}. «Так место одно или два?» — спрашивает ${S._a.get(c.s1).name}`, loseSay: (S, c) => `${S._a.get(c.s1).name} разглядывает огонь, ${S._a.get(c.s2).name} — свои руки. «Чего только не придумают», — вздыхает {R}` } },
    { id: 'c', label: (S, c) => `Попросить ${nameCase(S._a.get(c.w) || { name: '?' }, 'accusative')} повторить, чем ${fem(S._a.get(c.w) || {}, 'ему', 'ей')} грозили`, then: 'Повторит — и все увидят, какой старший их ждёт. Испугается — выйдет, что вы наговариваете.', need: (S, c) => c.w != null && S._a.has(c.w),
      roll: { or: ['повторит', 'испугается'], p: (S, c) => c.p2, win: [['elder', 'threatWin'], ['elder', 'turn']], lose: [['elder', 'threatLose'], ['elder', 'turn']],
        winSay: (S, c) => `${S._a.get(c.w).name} встаёт и повторяет слово в слово, тем же голосом. У огня становится тихо`, loseSay: (S, c) => `«Не помню такого», — говорит ${S._a.get(c.w).name}, не поднимая глаз. {R} кивает, как хорошему соседу` } },
    { id: 'd', label: 'Предложить {R.dat}: пусть старших будет двое', then: (S, c) => c.lead > 0 ? 'Сейчас впереди вы, и {R} это видит. Но придётся делиться.' : 'Согласится — всё решится миром. Откажется — вожди поймут, что вы сомневаетесь.',
      roll: { or: ['согласится', 'откажется'], p: (S, c) => c.p3, win: [['elder', 'both']], lose: [['elder', 'slip'], ['elder', 'turn']],
        winSay: '«Двое, — повторяет {R}. — Значит, и виноваты будем вдвоём». Вожди выдыхают: никому не пришлось выбирать', loseSay: '«Двух старших не бывает», — говорит {R}. Вожди переглядываются: теперь они знают, что {hero} {you?сомневался|сомневались}{hero?|а|}' } },
    { id: 'e', label: 'Уступить с условием: дани с вашей деревни не будет', then: 'Спора не будет. Старшим станет {R}, а ваша деревня останется сама по себе.', need: (S, c) => c.lead < 0, do: [['elder', 'yield']],
      say: '{hero} {you?говорит|говорите}, что спорить не {you?станет|станете}, и {you?называет|называете} условие. {R} соглашается быстро: такого {R?он|она} не ждал{R?|а}' }
  ],
  def: 'a'
});
// the rival's own blow: what he has against the hero, or a sack, or a threat
sceneAdd({
  key: 'elder.turn', over: true, follow: true, now: true, days: 12, who: 'R',
  when(S) {
    const N = elderAt(S, 'turn'); if (!N) return null; const { C, a, g } = N, X = C.turn, c = { ...elderTally(S, N), k: X.k, ...X };
    const T = X.T != null && S._a.get(X.T); if (T) { const v = C.V.find(w => w.id === T.id); if (!v) return null; c.tl = elderLvl(S, C, v); c.tn = S._g.get(v.g).name; c.tm = S._g.get(v.g).members.length; }
    c.rm = N.rg.members.length; c.bt = X.v ? fmtM(X.v) : ''; c.cv = X.v ? Math.round(X.v * 1.5) : 0; c.ct = fmtM(c.cv); c.broke = a.oathsBroken || 0; c.p = clamp(0.48 + 0.3 * (a.rep || 0) + (T ? 0.3 * (T.trust[a.id] || 0) : 0), 0.2, 0.8); c.barn = measN(yardNum(g.treasury)); return c;
  },
  roles: { hero: 'hero', R: (S, c) => c.R }, need: elderNeed,
  title: (S, c) => c.k === 'seat' ? `{R} встаёт и спрашивает: «${S._a.get(c.s1).name}, ${S._a.get(c.s2).name}, кому из вас обещано место рядом со старшим?»` : c.k === 'oath' ? '{R} спрашивает у всех: «А слово здесь держать умеют?» — и смотрит на вас'
    : c.k === 'buy' ? `{R} велит внести мешки: «Это ${nameCase(S._a.get(c.T), 'dative')}. Просто так»` : `{R} говорит тихо, но слышно всем: «${S._a.get(c.T).name}, а поля у вас, кажется, без стен?»`,
  why: [(S, c) => c.k === 'seat' ? `вы обещали это место двоим: ${nameCase(S._a.get(c.s1), 'dative')} и ${nameCase(S._a.get(c.s2), 'dative')}` : c.k === 'oath' ? 'однажды вы дали слово и не сдержали, и {R} об этом {R?узнал|узнала}' : c.k === 'buy' ? `в мешках {=bt} зерна` : `в «${c.tn}» ${c.tm} взрослых, у {R.gen} ${c.rm}`,
    (S, c) => c.T != null ? `${S._a.get(c.T).name} пока ${c.tl}` : '', elderSum],
  opts: [
    { id: 'a', label: (S, c) => `Отдать место ${nameCase(S._a.get(c.s1) || { name: '?' }, 'dative')}`, then: (S, c) => `${S._a.get(c.s2).name} встанет и пересядет к {R.dat}.`, need: (S, c) => c.k === 'seat', do: [['elder', 'seat1'], ['elder', 'vote']], say: (S, c) => `${S._a.get(c.s1).name} садится справа. ${S._a.get(c.s2).name} молча берёт шапку и переходит на другую сторону огня` },
    { id: 'b', label: (S, c) => `Отдать место ${nameCase(S._a.get(c.s2) || { name: '?' }, 'dative')}`, then: (S, c) => `${S._a.get(c.s1).name} встанет и пересядет к {R.dat}.`, need: (S, c) => c.k === 'seat', do: [['elder', 'seat2'], ['elder', 'vote']], say: (S, c) => `${S._a.get(c.s2).name} садится справа. ${S._a.get(c.s1).name} молча берёт шапку и переходит на другую сторону огня` },
    { id: 'c', label: 'Сказать, что рядом хватит места обоим', then: 'Поверят — останутся оба. Не поверят — уйдут оба.', need: (S, c) => c.k === 'seat',
      roll: { or: ['поверят', 'не поверят'], p: (S, c) => c.p - 0.05, win: [['elder', 'vote']], lose: [['elder', 'seat0'], ['elder', 'vote']],
        winSay: 'Лавку двигают. Теперь справа помещаются двое, и {R} садится: вопрос больше не смешной', loseSay: '«Обоим?» — переспрашивают они в один голос. Это первое, в чём они за сегодня согласны' } },
    { id: 'd', label: 'Признать: было такое. И рассказать, как вышло', then: 'Правда при всех или спасёт, или добьёт.', need: (S, c) => c.k === 'oath',
      roll: { or: ['поймут', 'не поймут'], p: (S, c) => c.p, win: [['rep', 'hero', 0.03], ['elder', 'vote']], lose: [['elder', 'hit'], ['elder', 'vote']],
        winSay: '{hero} {you?рассказывает|рассказываете} всё как было. «У кого не бывало», — говорит кто-то, и {R} садится', loseSay: '{hero} {you?рассказывает|рассказываете}, и с каждым словом выходит хуже. {R} даже не перебивает' } },
    { id: 'f', label: 'Поставить рядом {=ct} из вашего общего запаса', then: 'Мешков станет больше у вас, и цена {R.gen} потеряется. Но у вас дома это тоже увидят.', need: (S, c) => c.k === 'buy' && S._g.get(c.g1).treasury >= c.cv + S._g.get(c.g1).members.length, do: [['elder', 'outbid'], ['elder', 'vote']],
      say: (S, c) => `Ваши мешки ставят рядом, и их больше. ${S._a.get(c.T).name} смотрит на две кучи и впервые за вечер улыбается`.replace('Ваши', '{you?Свои|Ваши}') },
    { id: 'g', label: 'Спросить: «А весной эти мешки попросят назад?»', then: 'Если засмеются, подарок станет обузой. Если нет, подарок останется подарком.', need: (S, c) => c.k === 'buy',
      roll: { or: ['засмеются', 'не засмеются'], p: (S, c) => c.p, win: [['elder', 'miss'], ['elder', 'vote']], lose: [['elder', 'hit'], ['elder', 'vote']],
        winSay: 'Смеются все, кроме {R.gen}. Мешки так и стоят посреди круга, и брать их теперь неловко', loseSay: (S, c) => `Никто не смеётся. ${S._a.get(c.T).name} придвигает мешки к себе` } },
    { id: 'h', label: (S, c) => `Сказать: тронут ${nameCase(S._a.get(c.T) || { name: '?' }, 'accusative')} — придём все`, then: 'Угроза перестанет работать. Но слово дано при всех, и держать его придётся.', need: (S, c) => c.k === 'fear', do: [['elder', 'stand'], ['hostile', '=g1', '=g3', 0.25], ['elder', 'vote']],
      say: (S, c) => `«Придём», — повторяют за {hero.ins} ещё двое. ${S._a.get(c.T).name} выпрямляется` },
    { id: 'i', label: 'Спросить, кому ещё {R} так говорил{R?|а}', then: 'Если кто-то отзовётся, {R} пожалеет. Если нет, пожалеете вы.', need: (S, c) => c.k === 'fear',
      roll: { or: ['отзовутся', 'промолчат'], p: (S, c) => c.p, win: [['elder', 'miss'], ['elder', 'vote']], lose: [['elder', 'hit'], ['elder', 'vote']],
        winSay: '«Мне», — говорит один. «И мне», — говорит другой. {R} впервые за вечер смотрит в пол', loseSay: 'Все молчат. Каждый думает о своих полях' } },
    { id: 'e', label: 'Промолчать', then: (S, c) => c.T != null ? `Скандала не будет. Но ${S._a.get(c.T).name} ваше молчание услышит.` : 'Скандала не будет. Но ваше молчание услышат все.', do: [['elder', 'hit'], ['elder', 'vote']],
      say: '{hero} {you?молчит|молчите}. {R} садится с таким видом, будто получил{R?|а} ответ' }
  ],
  def: 'e'
});
// what each of them says when he names the one he is for: g(L) — the speaker, R — the rival
const ELDER_SAY = {
  start: 'Я вас давно знаю. Я за вас', too: 'Лучше, чем уже сказали, не скажу. Я тоже за вас', too2: 'Коротко: за вас', too3: 'Если уж выбирать, то вас', too4: 'Считайте и мой голос. За вас', 'R.too': 'Мне добавить нечего. Я тоже за {R.acc}', 'R.too2': 'Я как соседи. За {R.acc}', 'R.too3': 'Коротко: за {R.acc}', 'R.too4': 'Считайте и мой голос. За {R.acc}', bread: 'Когда у нас было пусто, хлеб пришёл от вас. Я за вас', breadWord: 'Мне обещали зерно. Обещание я помню и голосую за вас', breadOwn: 'Своё отдать труднее, чем общее. Я за вас',
  feud: 'В моём споре вы встали рядом. Теперь я встаю рядом', peace: 'Мы с соседом не разговаривали годами, а вы нас помирили. Я за вас', shield: 'Мне сказали: «Придём». Я за вас', fearWit: 'Ехать сюда было страшно. Теперь нет. Я за вас', fearTalk: 'Кто сам боится, того бояться поздно. Я за вас',
  bow: 'Мне поклонились первым. Такое не забывают. Я за вас', seat: 'Мне обещали место рядом. Я сажусь', bold: 'Упрямые доводят дело до конца. Я за вас', noTax: 'Дани не будет: {сказано|сказано} при моих соседях. Я за вас', hungry: 'Голодный год придёт ко всем. Я за вас', honest: 'Здесь хотя бы не врали, чего хотят. Я за вас',
  drink: 'С кем я {сидел|сидела} до утра, за того и голос', direct: 'Пришли, сказали, ушли. Мне так нравится. Я за вас', again: 'Ко мне приходили дважды и сами. Я за вас', gift: 'Подарки я люблю, чего скрывать. Я за вас', cart: 'Целый воз к нам пришёл впервые. Мои мне не простят, если я против', roof: 'Под этой крышей теперь спят наши дети, а клали её вместе с вами. Я за вас', roofMen: 'Людей обещали и прислали. Я за вас', duel: 'Я {слышал|слышала} вас обоих за одним столом. Я за вас',
  land: 'Мой луг обещали соседям, и сказали мне об этом вы. Я за вас', seat2: 'Место рядом обещали двоим. Я за вас', wit: 'Я {сказал|сказала} это вслух и живу дальше. Я за вас', late: 'До сегодняшнего дня {не знал|не знала}. Пусть это будете вы', stand: 'За меня встали при всех. Я за вас',
  'R.start': 'С {R.ins} мы соседи. Я за {R.acc}', 'R.grain': 'Хлеб привёз не тот, кто много говорил. Я за {R.acc}', 'R.threat': 'У меня поля без стен. Я за {R.acc}', 'R.land': 'Мне обещали луг. Я за {R.acc}', 'R.seat': 'Мне обещали место рядом. Я за {R.acc}', 'R.talk': 'Говорит {R} складно. Я за {R.acc}', 'R.late': 'Я {думал|думала} до последнего. Пусть будет {R}', 'R.duel': 'Я {слышал|слышала} вас обоих. {R} не кричит. Я за {R.acc}', 'R.buy': 'Мешки стоят здесь, а не обещаны. Я за {R.acc}',
  breadNo: 'Мне объяснили, что голос за хлеб не продают. Хорошо, отдаю даром: за {R.acc}', feudNo: 'Вы уже выбрали моего соседа. А я выбираю {R.acc}', feudLost: 'Мирить вы не умеете. Я за {R.acc}', boldNo: 'Упрямых у нас полное кладбище. Я за {R.acc}', honestNo: 'Вам хочется, а мне нет. Я за {R.acc}', drinkBad: 'Меня посчитали, не спросив. Считайте заново: я за {R.acc}', roofNo: 'Нам было не до разговоров, а вам не до нас. Я за {R.acc}', directNo: 'С порога просят только соль. Я за {R.acc}', seatLost: 'Место рядом с вами, как я вижу, занято. Я за {R.acc}', slander: 'Не люблю, когда наговаривают. Я за {R.acc}'
};
function elderSpeech(S, C, v, used = new Set()) {
  const L = S._a.get(v.id), R = S._a.get(C.R), w0 = v.lvl > 0 ? v.up || 'start' : v.dn || 'R.start', side = v.lvl > 0 ? 'too' : 'R.too', w = [w0, side, `${side}2`, `${side}3`, `${side}4`].find(k => !used.has(k)); used.add(w); // two do not give one reason in the same words
  return `${L.name}: «${(ELDER_SAY[w] || ELDER_SAY[v.lvl > 0 ? 'start' : 'R.start']).replace(/\{R\.(\w+)\}/g, (m, cs) => nameCase(R, SCENE_CASE[cs])).replace(/\{R\}/g, R.name).replace(/\{([^|{}]*)\|([^{}]*)\}/g, (m, he, she) => fem(L, he, she))}»`;
}
const elderEndCtx = (S, step) => { const N = elderAt(S, step); if (!N) return null; const { C, a, g, R } = N, c = elderTally(S, N), up = C.V.filter(v => v.lvl > 0), F = g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.age >= 16);
  { const used = new Set(); c.said = C.V.slice().sort((x, y) => y.lvl - x.lvl || x.g - y.g).map(v => elderSpeech(S, C, v, used)); } c.mine = up.map(v => v.id); c.all = C.V.map(v => v.id); c.folk = F.map(m => m.id); c.barn = measN(yardNum(g.treasury)); c.tax = C.noTax ? 1 : 0; c.lot = C.lot || 0; const s = C.seats[0] != null && elderV(C, C.seats[0]); c.s1 = s && s.lvl > 0 ? s.id : null; c.trustR = R.trust[a.id] || 0; return c; };
const elderSaid = [0, 1, 2, 3, 4].map(i => (S, c) => c.said[i] || '');
sceneAdd({
  key: 'elder.tie', over: true, follow: true, now: true, days: 12, who: 'R',
  when(S) { const N = elderAt(S, 'tie'); if (!N) return null; const c = elderEndCtx(S, 'tie'); c.v = Math.round(clamp(N.rg.treasury * 0.25, 4, 25)); c.vt = fmtM(c.v); c.p = clamp(0.55 + 0.25 * (N.R.coop || 0) - 0.15 * (N.R.ambition || 0), 0.25, 0.85); return c; },
  roles: { hero: 'hero', R: (S, c) => c.R }, need: elderNeed,
  title: 'Голоса легли поровну: {=me} на {=rn}', why: elderSaid,
  opts: [
    { id: 'a', label: 'Предложить: старших будет двое', then: 'Споры будете судить вместе. Если {R} откажется, вожди разъедутся ни с чем.', roll: { or: ['согласится', 'откажется'], p: (S, c) => c.p, win: [['elder', 'both']], lose: [['elder', 'none']],
      winSay: '{R} долго смотрит в огонь. «Двое так двое, — говорит {R?он|она}. — По одному мы бы до зимы не дожили»', loseSay: '«Или я, или никто», — говорит {R}. Вожди выбирают второе и начинают собираться' } },
    { id: 'b', label: 'Бросить жребий: длинная соломинка — старший', then: 'Поровну и честно. Проиграете — придётся признать.', roll: { or: ['вытянете длинную', 'вытянете короткую'], p: 0.5, win: [['elder', 'lotWon']], lose: [['elder', 'lotLost']],
      winSay: '{hero} {you?разжимает|разжимаете} кулак последн{hero?им|ей}. Соломинка длинная', loseSay: '{hero} {you?разжимает|разжимаете} кулак. Соломинка короткая, и видно это всем' } },
    { id: 'c', label: 'Уступить за {=vt} зерна: и дани с вас не будет', then: 'Старшим станет {R}. Ваш амбар пополнится, и ваша деревня никому не платит.', do: [['elder', 'sell'], ['elder', 'yield']],
      say: '«Дорого», — говорит {R} и соглашается. Вожди делают вид, что ничего не слышали' },
    { id: 'd', label: 'Сказать: значит, старший острову пока не нужен', then: 'Все разъедутся как приехали. Через несколько лет можно собрать их снова.', do: [['elder', 'none'], ['rep', 'hero', 0.02]],
      say: 'Вожди расходятся с облегчением. {R} уходит последн{R?им|ей} и на {hero.acc} не смотрит' }
  ],
  def: 'd'
});
sceneAdd({
  key: 'elder.won', over: true, follow: true, now: true, days: 15, who: 'R',
  when: S => elderEndCtx(S, 'won'),
  roles: { hero: 'hero', R: (S, c) => c.R }, need: elderNeed,
  title: (S, c) => c.lot ? 'Соломинка решила: старший на острове теперь вы' : 'Вас выбрали старшим на острове: {=me} против {=rn}', why: elderSaid,
  opts: [
    { id: 'a', label: 'Сказать: дани не будет, старший нужен судить споры', then: 'Вожди поверят вам больше. Зерна от этого не прибавится.', do: [['elder', 'me'], ['elder', 'free'], ['trustAll', '=all', 'hero', 0.2], ['rep', 'hero', 0.05]],
      say: 'Вожди ждут, что будет дальше. Дальше ничего нет. «И всё?» — спрашивает кто-то. Уезжают довольные и немного растерянные' },
    { id: 'b', label: 'Предложить общий запас острова: каждый сезон все кладут понемногу', then: 'Голодную деревню будет кормить этот запас. Ваша деревня кладёт наравне со всеми.', do: [['elder', 'me'], ['elder', 'pot'], ['trustAll', '=mine', 'hero', 0.08]],
      say: 'Долго спорят, чей мешок считать мешком. К утру договариваются мерить одной корзиной, и корзину оставляют у {hero.gen}' },
    { id: 'c', label: 'Взять себе долю: каждую осень часть их запаса', then: (S, c) => c.tax ? 'Зерна станет больше. Но вы дали слово, что дани не будет, и здесь сидят те, кто это слышал.' : 'Зерна станет больше. Любить вас станут меньше.', do: (S, c) => [['elder', 'me'], ['elder', 'share'], ['trustAll', '=mine', 'hero', c.tax ? -0.45 : -0.15], ...(c.tax ? [['rep', 'hero', -0.12]] : [])],
      say: (S, c) => c.tax ? '«Ты же говорил{hero?|а|}», — начинает кто-то. Остальные считают в уме и молчат'.replace('Ты же говорил{hero?|а|}', 'А как же слово') : 'Вожди кивают и считают в уме. Уезжают молча, но к осени пришлют' },
    { id: 'd', label: 'Посадить рядом {R.acc}: судить будете вместе', then: (S, c) => c.s1 != null && S._a.has(c.s1) ? `Соперник станет помощником. Но это место вы обещали ${nameCase(S._a.get(c.s1), 'dative')}.` : 'Соперник станет помощником, и обиде конец.', do: (S, c) => [['elder', 'me'], ['elder', 'beside'], ['mend', 'R', 'hero', '{hero?посадил|посадила|посадили} меня рядом, хотя {hero?мог|могла|могли} и не сажать'], ['trust', 'R', 'hero', 0.35], ...(c.s1 != null ? [['elder', 'seatBroke']] : [])],
      say: '{R} ищет, в чём тут подвох, и не находит. Садится осторожно, на самый край' }
  ],
  def: 'a'
});
sceneAdd({
  key: 'elder.lost', over: true, follow: true, now: true, days: 15, who: 'R',
  when: S => elderEndCtx(S, 'lost'),
  roles: { hero: 'hero', R: (S, c) => c.R }, need: elderNeed,
  title: (S, c) => c.lot ? 'Соломинка решила: старшим будет {R}' : 'Старшим выбрали {R.acc}: {=rn} против {=me}', why: elderSaid.concat(['{R} хочет каждую осень десятую часть вашего запаса']),
  opts: [
    { id: 'a', label: 'Признать {R.acc} при всех', then: 'Будет мир. Каждую осень придут за долей старшего, но это можно будет обсудить.', do: [['elder', 'him'], ['elder', 'due'], ['trust', 'R', 'hero', 0.2], ['rep', 'hero', 0.03]],
      say: '{hero} {you?встаёт|встаёте} и {you?называет|называете} {R.acc} старш{R?им|ей} перв{hero?ым|ой}. {R} отвечает поклоном и смотрит с уважением. Или с жалостью, у огня не разберёшь' },
    { id: 'b', label: 'Сказать: ваша деревня сама по себе и платить не будет', then: 'Зерно останется вашим. Но {R} такого не прощает, а за {R?ним|ней} теперь весь остров.', do: [['elder', 'him'], ['hostile', '=g1', '=g3', 0.45], ['trust', 'R', 'hero', -0.35]],
      say: '«Как хотите», — говорит {R} слишком спокойно. Вожди собираются быстро, будто пошёл дождь' },
    { id: 'c', label: 'Увести своих: кто был за вас, с {R.ins} не останется', then: 'Те, кто за вас, станут вашими союзниками. На острове будет две стороны.', need: (S, c) => c.mine.length > 0, do: [['elder', 'him'], ['elder', 'split'], ['hostile', '=g1', '=g3', 0.3], ['trustAll', '=mine', 'hero', 0.15]],
      say: '{hero} {you?встаёт|встаёте}, и за {hero.ins} встают ещё. По ту сторону огня считают, сколько их, и не смеются' }
  ],
  def: 'a'
});

/* 4. The years after */
// he promised grain «after the circle»
sceneAdd({
  key: 'elder.debt', over: true, follow: true, now: true, days: 20, who: 'L',
  when(S, a) {
    const C = S.hero.elder; if (!C || C.st !== 'end' || !C.debts) return null; const g = a.group && elderG(S, a.group); if (!g || g.leader !== a.id) return null;
    for (const d of C.debts) { if (d.off || !d.o || S.tick < d.at) continue; const o = oathById(S, d.o), q = elderG(S, d.g); if (!o || o.st !== 'open' || !q || !S._a.has(d.to)) { d.off = 1; continue; }
      const v = d.v; return { L: d.to, q: q.id, g1: g.id, where: q.name, word: o.id, v, vt: fmtM(v), half: Math.round(v / 2), ht: fmtM(Math.round(v / 2)), barn: measN(yardNum(g.treasury)), eat: crownEat(g), store: g.granary ? 'общем амбаре' : 'общем запасе', won: C.how === 'me' || C.how === 'both' ? 1 : 0 }; }
    return null;
  },
  roles: { hero: 'hero', L: (S, c) => c.L }, need: crownNeed,
  title: 'Из «{=where}» приехали за обещанным зерном',
  why: ['перед сходом вы обещали {L.dat} {=vt}', 'в вашем {=store} {=barn} на {=eat}', (S, c) => c.won ? '' : 'старшим вас не выбрали, но обещали вы не «если выберут»'],
  opts: [
    { id: 'a', label: 'Отдать всё: {=vt}', then: 'Слово сдержано, и об этом узнают остальные вожди.', need: (S, c) => S._g.get(c.g1).treasury >= c.v, do: [['elder', 'pay'], ['oathEnd', '=word', 'kept', 'зерно отдано сполна'], ['trust', 'L', 'hero', 0.15]],
      say: 'Возчики пересчитывают мешки и удивляются: сошлось. «{L} говорил{L?|а}, что так и будет», — врут они' },
    { id: 'b', label: 'Отдать половину и попросить подождать', then: 'Половина зерна останется дома. Половина уважения тоже.', need: (S, c) => S._g.get(c.g1).treasury >= c.half, do: [['elder', 'half'], ['oathEnd', '=word', 'freed', 'отдана половина, на том и сошлись'], ['trust', 'L', 'hero', -0.12]],
      say: '«Половина слова — тоже слово, — передаёт {L}. — Только короткое»' },
    { id: 'c', label: 'Отказать: самим мало', then: 'Зерно цело. Но слово слышали все вожди.', do: [['oathEnd', '=word', 'broken', 'зерна не {hero?дал|дала|дали}'], ['hostile', '=g1', '=q', 0.25]],
      say: 'Возчики разворачивают пустые телеги. Обратно они едут медленно, через все деревни' }
  ],
  def: 'c'
});
// he promised to come if they are touched: they are touched
sceneAdd({
  key: 'elder.raid', over: true, far: ['R'], follow: true, now: true, days: 8, who: 'L',
  when(S, a) {
    const C = S.hero.elder; if (!C || C.st !== 'end' || C.raid || a.visit || S.tick - C.end < 45 || S.tick - C.end > 500) return null; const g = a.group && elderG(S, a.group), rg = elderG(S, C.rg), R = S._a.get(C.R); if (!g || g.leader !== a.id || !rg || !R || rg.leader !== R.id || S.hero.head && S.hero.head.calm) return null;
    const v = C.V.find(w => w.shield && elderG(S, w.g) && S._a.has(w.id) && S._g.get(w.g).leader === w.id && S._g.get(w.g).treasury > 6); if (!v || elderRoll(S, C, `raid:${S.tick}`) > 0.03) return null;
    const q = S._g.get(v.g), L = S._a.get(v.id), t = Math.round(clamp(q.treasury * 0.25, 3, 12)), F = g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.age >= 16);
    return { L: L.id, R: R.id, q: q.id, g1: g.id, g3: rg.id, where: q.name, rgn: rg.name, v: t, vt: fmtM(t), n: g.members.length, rn: rg.members.length, folk: F.map(m => m.id), all: C.V.map(w => w.id).filter(id => id !== L.id), p: clamp(0.5 + 0.4 * (g.members.length - rg.members.length) / Math.max(1, g.members.length + rg.members.length) + 0.2 * (a.rep || 0), 0.2, 0.85) };
  },
  roles: { hero: 'hero', L: (S, c) => c.L, R: (S, c) => c.R }, need: crownNeed,
  prep(S, c) { S.hero.elder.raid = S.tick; const q = S._g.get(c.q), rg = S._g.get(c.g3); q.treasury -= c.v; rg.treasury += c.v; }, // the grain is gone for real
  title: 'От {L.gen} прибежал мальчишка: «Вы обещали прийти»',
  why: ['люди {R.gen} ночью вывезли у них {=vt} зерна', 'в вашей деревне {=n} взрослых, у {R.gen} {=rn}', 'остальные вожди знают, что вы дали слово'],
  opts: [
    { id: 'a', label: 'Поднять всех и идти к «{=rgn}»', then: 'Увидят, что вас много, — вернут. Упрутся — будет драка.',
      roll: { or: ['вернут', 'упрутся'], p: (S, c) => c.p, win: [['elder', 'raidBack'], ['trust', 'L', 'hero', 0.4], ['trustAll', '=all', 'hero', 0.12], ['rep', 'hero', 0.06]], lose: [['elder', 'raidFight'], ['trust', 'L', 'hero', 0.35], ['trustAll', '=all', 'hero', 0.05], ['hostile', '=g1', '=g3', 0.35]],
        winSay: 'К «{=rgn}» подходят на рассвете и просто стоят. Через час мешки выносят сами. Никто не сказал ни слова', loseSay: 'У «{=rgn}» дерутся до полудня, палками и молча. Мешков не вернули, но про слово {hero.gen} теперь знают все' } },
    { id: 'b', label: 'Послать {L.dat} столько же из своего запаса', then: 'Голодать они не будут. Но обещали вы не это.', need: (S, c) => S._g.get(c.g1).treasury >= c.v + S._g.get(c.g1).members.length, do: [['elder', 'raidGive'], ['trust', 'L', 'hero', 0.05]],
      say: '{L} принимает мешки и смотрит возчикам за спину: больше никто не идёт' },
    { id: 'c', label: 'Ответить, что сейчас не время', then: 'Ваши останутся дома. Слово нарушено, и об этом узнают остальные вожди.', do: [['bond', 'L', 'hero', 'rival', '{hero?обещал|обещала|обещали} прийти и не {hero?пришёл|пришла|пришли}', 0.7], ['trust', 'L', 'hero', -0.5], ['trustAll', '=all', 'hero', -0.15], ['rep', 'hero', -0.06], ['elder', 'raidNo']],
      say: 'Мальчишка стоит ещё немного, будто не расслышал. Потом бежит обратно' }
  ],
  def: 'c'
});
// two villages at odds come to the elder
const ELDER_CASE = [
  ['boat', 'лодку из «{=an}» нашли у берега «{=bn}», и там её уже считают своей'], ['goats', 'козы из «{=an}» второе лето едят посевы «{=bn}»'],
  ['bride', 'парень из «{=an}» увёл девушку из «{=bn}» и ни у кого не спросил'], ['wood', 'люди из «{=bn}» рубят лес, который в «{=an}» берегли десять лет'], ['well', 'в «{=an}» вырыли колодец, и у «{=bn}» ушла вода из родника'], ['dog', 'собаку из «{=an}» дважды видели в «{=bn}» с чужой курицей, но курицу никто не видел']];
sceneAdd({
  key: 'elder.judge', over: true, days: 20, who: 'A',
  when(S, a) {
    const D = S.hero.head; if (!D || D.end || D.who === 'R' || S.tick - D.t < 60 || S.tick - (D.judged ?? D.t - 200) < 260) return null; const g = elderG(S, D.g); if (!g || a.group !== g.id || g.leader !== a.id || a.visit) return null;
    const N = elderNear(S, g).slice(0, ELDER_MAX + 1), P = []; for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) { const h = S.hostility[key(N[i].id, N[j].id)] || 0; if (h > 0.15) P.push([N[i], N[j], h]); }
    const p = P.sort((x, y) => y[2] - x[2] || x[0].id - y[0].id)[0]; if (!p) return null; const A = S._a.get(p[0].leader), B = S._a.get(p[1].leader); if (A.name === B.name || A.id === a.spouse || B.id === a.spouse) return null;
    const used = D.cases || [], k = ELDER_CASE.filter(x => !used.includes(x[0])), z = dramaPick(S, `elder:case:${S.tick}`, k.length ? k : ELDER_CASE), side = x => D.for.includes(x.id) ? 'за вас' : 'против вас';
    return { A: A.id, B: B.id, a1: p[0].id, b1: p[1].id, an: p[0].name, bn: p[1].name, cs: z[0], ct: z[1], hw: hostWord(p[2]), sa: side(p[0]), sb: side(p[1]), p: clamp(0.5 + 0.35 * (a.rep || 0) + 0.2 * ((A.trust[a.id] || 0) + (B.trust[a.id] || 0)) / 2, 0.2, 0.85) };
  },
  roles: { hero: 'hero', A: (S, c) => c.A, B: (S, c) => c.B }, need: (S, c, sc) => { const D = S.hero.head; return !D || D.end ? 'вы больше не старший на острове' : crownNeed(S, c, sc); },
  prep(S, c) { const D = S.hero.head; D.judged = S.tick; (D.cases || (D.cases = [])).push(c.cs); if (D.cases.length >= ELDER_CASE.length) D.cases = [c.cs]; },
  title: '{A} и {B} пришли к вам судиться и друг на друга не смотрят',
  why: [(S, c) => c.ct, 'между деревнями {=hw}', 'на сходе голос «{=an}» был {=sa}, голос «{=bn}» {=sb}'],
  opts: [
    { id: 'a', label: 'Решить в пользу {A.gen}', then: 'Спор закончится сегодня. {B} это запомнит.', do: [['hostile', '=a1', '=b1', -0.3], ['trust', 'A', 'hero', 0.3], ['trust', 'B', 'hero', -0.3], ['elder', 'case', 'A']], say: '{A} благодарит вслух. {B} благодарит тоже, но так, что лучше бы молчал{B?|а}' },
    { id: 'b', label: 'Решить в пользу {B.gen}', then: 'Спор закончится сегодня. {A} это запомнит.', do: [['hostile', '=a1', '=b1', -0.3], ['trust', 'B', 'hero', 0.3], ['trust', 'A', 'hero', -0.3], ['elder', 'case', 'B']], say: '{B} кивает: другого и не ждал{B?|а}. {A} уходит, не дослушав' },
    { id: 'c', label: 'Разделить вину поровну и заставить пожать руки', then: 'Примут — вражде конец, и о вашем суде заговорят. Не примут — недовольны будут обе деревни.',
      roll: { or: ['примут', 'не примут'], p: (S, c) => c.p, win: [['hostile', '=a1', '=b1', -1], ['trust', 'A', 'hero', 0.15], ['trust', 'B', 'hero', 0.15], ['rep', 'hero', 0.05]], lose: [['trust', 'A', 'hero', -0.15], ['trust', 'B', 'hero', -0.15], ['rep', 'hero', -0.02]],
        winSay: 'Руки они жмут долго: каждый ждёт, что другой отпустит первым. Потом {A} не выдерживает и смеётся', loseSay: '«Поровну? — говорит {A}. — За что поровну?» {B} впервые за год с {A.ins} согла{B?сен|сна}' } },
    { id: 'd', label: 'Отправить их домой: пусть решают сами', then: 'Никого не обидите. Но зачем тогда старший?', do: [['hostile', '=a1', '=b1', 0.12], ['rep', 'hero', -0.04]], say: '{A} и {B} уходят разными дорогами, хотя идти им в одну сторону' }
  ],
  def: 'd'
});
// the rival does not accept it
sceneAdd({
  key: 'elder.defy', over: true, far: ['R'], days: 20, who: 'R',
  when(S, a) {
    const D = S.hero.head; if (!D || D.end || D.who !== 'me' || D.calm || S.tick - (D.defied ?? D.t) < 130) return null; const g = elderG(S, D.g), rg = elderG(S, D.rg), R = S._a.get(D.R);
    if (!g || g.leader !== a.id || !rg || !R || rg.leader !== R.id || D.for.includes(rg.id) || a.visit) { if (!rg || !R || rg && R && rg.leader !== R.id) D.calm = 1; return null; }
    const v = Math.round(clamp(g.treasury * 0.12, 5, 25)), n = D.for.length;
    return { R: R.id, g1: g.id, g3: rg.id, rgn: rg.name, again: D.defied === undefined ? 0 : 1, n, nt: `${n} ${pl(n, 'деревня', 'деревни', 'деревень')}`, v, vt: fmtM(v), p: clamp(0.35 + 0.3 * (a.rep || 0) + 0.25 * (R.coop || 0) + 0.25 * (R.trust[a.id] || 0), 0.15, 0.8), p2: clamp(0.4 + 0.12 * n - 0.1 * (R.ambition || 0), 0.2, 0.88) };
  },
  roles: { hero: 'hero', R: (S, c) => c.R }, need: crownNeed, prep(S) { const D = S.hero.head; if (D.defied !== undefined) D.calm = 1; D.defied = S.tick; }, // twice at most
  title: (S, c) => c.again ? '{R} сам{R?|а} рассудил{R?|а} чужой спор и вас не позвал{R?|а}' : '{R} не признаёт вас старшим и велел{R?|а} передать: «У нас свой»',
  why: [(S, c) => c.again ? 'две деревни спорили о покосе и пошли к {R.dat}, а не к вам' : 'голоса на сходе посчитали при всех, но {R} говорит, что это были не голоса, а мешки', 'за вас {=nt}', (S, c) => c.again ? 'в прошлый раз вы так и не договорились' : 'остальные ждут, что вы сделаете'],
  opts: [
    { id: 'a', label: 'Прийти к {R.dat} без людей и поговорить', then: 'Договоритесь — спору конец. Нет — смеяться будут долго.',
      roll: { or: ['договоритесь', 'не договоритесь'], p: (S, c) => c.p, win: [['elder', 'calm'], ['mend', 'R', 'hero', '{hero?пришёл|пришла|пришли} ко мне без людей'], ['trust', 'R', 'hero', 0.3], ['rep', 'hero', 0.04]], lose: [['elder', 'slipFor'], ['rep', 'hero', -0.04]],
        winSay: '{R} выходит за ворота {R?сам|сама}. Говорят до темноты. «Ладно, — решает {R}. — Старший так старший. Но в гости ходить будете вы»', loseSay: '{R} принимает {hero.acc} на пороге и дальше не зовёт. К вечеру об этом знает весь остров' } },
    { id: 'b', label: 'Приехать к {R.dat} вместе со всеми, кто выбирал вас', then: 'Против всех {R} вряд ли устоит. Но такое не прощают.', need: (S, c) => c.n >= 2,
      roll: { or: ['уступит', 'не уступит'], p: (S, c) => c.p2, win: [['elder', 'calm'], ['trust', 'R', 'hero', -0.2], ['rep', 'hero', 0.03]], lose: [['hostile', '=g1', '=g3', 0.5], ['trust', 'R', 'hero', -0.3], ['elder', 'calm']],
        winSay: '{R} выходит, считает гостей и молча снимает шапку', loseSay: '{R} закрывает ворота. Стоять перед чужими воротами всем островом глупо, и через час вожди начинают расходиться' } },
    { id: 'c', label: 'Послать {R.dat} {=vt} зерна и ни о чём не спрашивать', then: 'Стыдно будет не вам. Хлеб уйдёт из общего запаса.', need: (S, c) => S._g.get(c.g1).treasury >= c.v + S._g.get(c.g1).members.length, do: [['elder', 'soothe'], ['elder', 'calm'], ['trust', 'R', 'hero', 0.3], ['hostile', '=g1', '=g3', -0.4]],
      say: 'Мешки стоят у ворот {R.gen} до вечера. Ночью их всё-таки заносят. Больше про «своего старшего» не слышно' },
    { id: 'd', label: 'Сделать вид, что не слышали', then: 'Ссоры не будет. Но кто-нибудь ещё решит, что так можно.', do: [['elder', 'slipFor'], ['elder', 'calm']],
      say: '{hero} {you?спрашивает|спрашиваете} гонца о погоде. Гонец отвечает и уносит эту новость дальше' }
  ],
  def: 'd'
});
// the rival is the elder: his people come for his share
sceneAdd({
  key: 'elder.due', over: true, far: ['R'], now: true, days: 12, who: 'R',
  when(S, a) {
    const D = S.hero.head; if (!D || D.end || D.who !== 'R' || !D.due) return null; const g = a.group && elderG(S, a.group), rg = elderG(S, D.rg), R = S._a.get(D.R), y = Math.floor(S.tick / 360), doy = S.tick % 360;
    if (!g || g.leader !== a.id || !rg || !R || a.visit || doy < 285 || doy > 350 || D.dueY === y || S.tick - D.t < 40) return null; const v = Math.round(g.treasury * 0.1); if (v < 3) return null;
    return { R: R.id, g1: g.id, g3: rg.id, y, v, vt: fmtM(v), half: Math.round(v / 2), ht: fmtM(Math.round(v / 2)), barn: measN(yardNum(g.treasury)), eat: crownEat(g), store: g.granary ? 'общем амбаре' : 'общем запасе', again: D.dueN ? 1 : 0, p: clamp(0.45 + 0.3 * (R.trust[a.id] || 0) - (D.lied ? 0.2 : 0), 0.15, 0.75) };
  },
  roles: { hero: 'hero', R: (S, c) => c.R }, need: crownNeed, prep(S, c) { const D = S.hero.head; D.dueY = c.y; D.dueN = (D.dueN || 0) + 1; },
  title: (S, c) => c.again ? 'Осень, и люди {R.gen} снова у ваших ворот с пустыми мешками' : 'Люди {R.gen} пришли за долей старшего',
  why: ['просят {=vt}: десятую часть', 'в вашем {=store} {=barn} на {=eat}'],
  opts: [
    { id: 'a', label: 'Отдать {=vt}', then: 'Мир стоит столько. Ваши люди это видят.', do: [['elder', 'dueAll'], ['trust', 'R', 'hero', 0.08]], say: 'Мешки уносят. {hero} {you?смотрит|смотрите} им вслед и {you?считает|считаете} годы' },
    { id: 'b', label: 'Отдать половину и сказать, что год был плохой', then: 'Поверят — сбережёте {=ht}. Не поверят — запомнят.', roll: { or: ['поверят', 'не поверят'], p: (S, c) => c.p, win: [['elder', 'dueHalf']], lose: [['elder', 'dueHalf'], ['elder', 'lied'], ['hostile', '=g1', '=g3', 0.2]],
      winSay: '«Плохой, — соглашается старший из гостей. — У всех плохой», — и подмигивает', loseSay: 'Гость молча открывает дверь амбара, смотрит внутрь и закрывает обратно. Половину всё-таки берёт' } },
    { id: 'c', label: 'Не дать ничего', then: 'Больше просить не станут. {R} теперь будет разговаривать иначе.', do: [['elder', 'noDue'], ['hostile', '=g1', '=g3', 0.45], ['trust', 'R', 'hero', -0.3]], say: '«Так и передать?» — спрашивает старший из гостей. «Так и передайте», — {you?говорит|говорите} {hero}' },
    { id: 'd', label: 'Отдать и узнать у соседей, довольны ли они', then: 'Заплатите сполна. Зато поймёте, приедут ли вожди на новый сход.', do: [['elder', 'dueAll'], ['elder', 'ask']], say: 'Платят все, и все злятся. «Позовёте на сход — приеду», — говорят {hero.dat} в двух деревнях из трёх' }
  ],
  def: 'a'
});
// a chief who has everything is noticed: the other one calls the circle himself
sceneAdd({
  key: 'elder.call', over: true, far: ['R'], now: true, days: 12, who: 'R',
  when(S, a) {
    const Q = S.hero.elderAsk; if (!Q || elderOn(S)) return null; const k = elderCan(S), R = S._a.get(Q.R), rg = elderG(S, Q.rg); if (!k || !k.ok || !R || !rg || k.R.id !== rg.id || rg.leader !== R.id) return null;
    const v = Math.round(clamp(rg.treasury * 0.2, 5, 25)); return { R: R.id, g1: k.g.id, g3: rg.id, rgn: rg.name, n: k.n + 1, nt: `${k.n + 1} ${pl(k.n + 1, 'деревню', 'деревни', 'деревень')}`, v, vt: fmtM(v), rm: rg.members.length, barn: measN(yardNum(k.g.treasury)), eat: crownEat(k.g) };
  },
  roles: { hero: 'hero', R: (S, c) => c.R }, need: crownNeed,
  title: '{R} из «{=rgn}» хочет быть старшим на острове и просит ваш голос',
  why: ['гонцы пошли в {=nt}', 'старший судит споры деревень и каждую осень берёт с каждой долю', 'у вас {=barn} зерна на {=eat}: брать есть что'],
  opts: [
    { id: 'a', label: 'Ответить: старшим хотите быть вы', then: 'Вожди соберутся у вас и выберут. До схода каждый из вас будет ходить по деревням за голосами.', do: [['elder', 'begin']],
      say: 'Гонец просит повторить. {hero} {you?повторяет|повторяете}. Обратно он бежит быстрее, чем сюда' },
    { id: 'b', label: 'Отдать голос за {=vt} зерна и слово, что дани с вас не будет', then: 'Старшим станет {R}. Ваш амбар пополнится, и ваша деревня никому не платит.', do: [['elder', 'sell'], ['elder', 'bow'], ['trust', 'R', 'hero', 0.15]],
      say: 'Зерно привозят через неделю, раньше, чем {hero} {you?ждал|ждали}{hero?|а|}. Старшим выбирают {R.acc}' },
    { id: 'c', label: 'Ответить, что вам всё равно', then: 'Без вас старшим выберут {R.acc}, и осенью за долей придут и к вам.', do: [['elder', 'bow'], ['elder', 'due']],
      say: 'Старшим выбирают {R.acc}. Про деревню {hero.gen} на сходе тоже вспомнили: амбар там большой' }
  ],
  def: 'c'
});

/* --- the doors --- */
// ['lean', role, d, why]: the chief moves d steps to the hero (or away); why is what he will say of it at the gathering
function elderLean(S, C, v, d, why) { if (!v) return; v.lvl = clamp(v.lvl + d, -2, 2); if (d > 0) { if (why !== 'again' || !v.up) v.up = why; v.done = 1; } else if (d < 0) v.dn = why; }
function elderDo(S, sc, mode, x) {
  const H = S.hero, a = S._a.get(H.id), C = H.elder, c = sc.c, g = S._g.get(c.g1 ?? a.group), D = () => H.head || {};
  const V = id => C.V.find(v => v.id === id), here = () => elderV(C, c.q), send = (from, to, v) => { const n = Math.max(0, Math.min(v, from.treasury)); from.treasury -= n; from.grain = Math.max(0, (from.grain || 0) - n); to.treasury += n; to.grain = (to.grain || 0) + n; return n; };
  const quit = who => elderEnd(S, C, who);
  switch (mode) {
    case 'home': { const v = here(); v.seen = S.tick; C.lastMe = v.g; C.home = Math.max(C.home ?? 0, S.tick + ELDER_REST); delete C.met; a.visit.done = 1; if (!a.visit.stay) visitBack(S, a); break; } // one talk in one visit
    case 'go': { const t = c.to[x], q = t && elderG(S, t.g), v = q && elderV(C, t.g); if (v && !visitWhyNot(S, a, C, q, v)) { visitGo(S, a, q, 'elder'); C.n++; C.idle = 0; } break; }
    case 'stay': C.idle = (C.idle || 0) + 1; C.ask = S.tick + (C.idle > 1 ? 10 : 5); break; // who stays at home is not asked every few days
    case 'spoil': { C.met = 1; const R = S._a.get(C.R), v = here(); C.last = v.g; C.m = (C.m || 0) + 1; visitBack(S, R); elderPlan(S, C); break; }
    case 'wait': C.met = 1; elderCame(S, C, here(), S._a.get(C.R)); visitBack(S, S._a.get(C.R)); elderPlan(S, C); break;
    case 'give': send(g, S._g.get(c.q), c.v); break;
    case 'gift': send(g, S._g.get(c.q), c.gift); here().gift = 1; break;
    case 'cart': send(g, S._g.get(c.q), c.cart); C.cart = 1; break;
    case 'roof': C.home = S.tick + ELDER_REST + 5; a.visit.stay = S.tick + 3; break; // he stays till the roof is on
    case 'men': for (const id of c.men || []) { const m = S._a.get(id); if (m) m.energy = Math.max(0.1, (m.energy || 0.5) - 0.2); } break;
    case 'own': S._g.get(c.q).treasury += c.own; break;
    case 'debt': C.debts.push({ to: c.L, g: c.q, v: c.v2 }); break;
    case 'seat': if (!C.seats.includes(c.q)) C.seats.push(c.q); break;
    case 'noTax': C.noTax = 1; here().tax = 1; break;
    case 'shield': here().shield = 1; if (!allied(S, c.g1, c.q)) S.alliances.push({ a: c.g1, b: c.q, since: S.tick }); break;
    case 'witness': here().wit = 1; break;
    case 'peace': { const k = key(c.q, c.f); S.hostility[k] = Math.max(0, (S.hostility[k] || 0) - 0.8); const A = S._a.get(c.L), B = S._a.get(c.M); if (A && B) { bump(A, B, 0.3); bump(B, A, 0.3); } break; }
    case 'ears': for (const v of C.V) for (const b of v.by) b.known = 1; break;
    case 'begin': delete H.elderAsk; elderBegin(S, a, g, true); break;
    // the gathering
    case 'seatWin': for (const id of [c.s1, c.s2]) { const v = V(id); if (v) elderLean(S, C, v, 3, 'seat2'); } for (const v of C.V) if (v.lvl === 0) elderLean(S, C, v, 1, 'late'); break;
    case 'slander': for (const v of C.V) if (v.lvl === 0 || v.id === c.s1 || v.id === c.s2) elderLean(S, C, v, -1, 'slander'); break;
    case 'threatWin': { const v = V(c.w); if (v) { v.lvl = 2; v.up = 'wit'; } for (const w of C.V) if (w !== v && w.lvl <= 0 && w.lvl > -2) elderLean(S, C, w, 1, 'late'); break; }
    case 'threatLose': { const v = V(c.w); if (v) { v.lvl = -1; v.dn = 'R.threat'; } break; }
    case 'slip': for (const v of C.V) if (v.lvl === 0) elderLean(S, C, v, -1, 'R.start'); break;
    case 'turn': elderTurn(S, C, a); break;
    case 'seat1': { const v = V(c.s2); if (v) { v.lvl = -2; v.dn = 'seatLost'; } C.seats = [V(c.s1)].filter(Boolean).map(w => w.g); break; }
    case 'seat2': { const v = V(c.s1); if (v) { v.lvl = -2; v.dn = 'seatLost'; } C.seats = [V(c.s2)].filter(Boolean).map(w => w.g); break; }
    case 'seat0': for (const id of [c.s1, c.s2]) { const v = V(id); if (v) { v.lvl = -1; v.dn = 'seatLost'; } } C.seats = []; break;
    case 'hit': { const L = c.T != null ? [V(c.T)] : C.V.filter(v => v.lvl >= 0).sort((p, q) => p.lvl - q.lvl || p.g - q.g).slice(0, 2); for (const v of L) if (v) elderLean(S, C, v, -2, c.k === 'buy' ? 'R.buy' : c.k === 'fear' ? 'R.threat' : c.k === 'seat' ? 'seatLost' : 'slander'); if (c.k === 'buy') send(S._g.get(C.rg), S._g.get(V(c.T).g), c.v); break; }
    case 'miss': { const v = V(c.T); if (v) elderLean(S, C, v, 1, 'late'); break; }
    case 'outbid': { const v = V(c.T); if (v) { send(g, S._g.get(v.g), c.cv); send(S._g.get(C.rg), S._g.get(v.g), c.v); elderLean(S, C, v, 1, 'gift'); } break; }
    case 'stand': { const v = V(c.T); if (v) { elderLean(S, C, v, 2, 'stand'); v.shield = 1; if (!allied(S, c.g1, v.g)) S.alliances.push({ a: c.g1, b: v.g, since: S.tick }); } break; }
    case 'vote': elderVote(S, C); break;
    case 'me': quit('me'); break;
    case 'him': quit('R'); break;
    case 'lotWon': C.step = 'won'; C.lot = 1; break;
    case 'lotLost': C.step = 'lost'; C.lot = 1; break;
    case 'both': C.step = 'end'; quit('both'); D().mode = 'free'; break;
    case 'none': quit('none'); break;
    case 'yield': quit('R'); break;
    case 'sell': { const v = send(S._g.get(c.g3), g, c.v); c.given = v; a.rep = clamp((a.rep || 0) - 0.02, -1, 1); break; }
    case 'free': D().mode = 'free'; break;
    case 'share': D().mode = 'share'; break;
    case 'beside': D().mode = 'free'; D().calm = 1; break;
    case 'pot': D().mode = 'pot'; elderPot(S, a, g, D()); break;
    case 'seatBroke': { const L = S._a.get(c.s1); if (L) { bump(L, a, -0.4); bond(S, L, a, 'rival', `${fem(a, 'обещал', 'обещала')} мне место рядом, а ${fem(a, 'посадил', 'посадила')} другого`, 0.5); } break; }
    case 'due': D().due = 1; break;
    case 'split': for (const v of C.V) if (v.lvl > 0) { if (!allied(S, g.id, v.g)) S.alliances.push({ a: g.id, b: v.g, since: S.tick }); const k = key(v.g, C.rg); S.hostility[k] = clamp((S.hostility[k] || 0) + 0.15, 0, 2); } D().split = 1; break;
    case 'bow': { const Q = H.elderAsk; delete H.elderAsk; const R = S._a.get(c.R), rg = S._g.get(c.g3); H.head = { t: S.tick, who: 'R', R: R.id, rg: rg.id, g: g.id, for: [] }; const ev = log(S, 'state', `Вожди острова выбирают старшим ${nameCase(R, 'accusative')} из «${rg.name}»`, rg.home.x, rg.home.y, rg.hue, { who: [R.id], gs: [rg.id, g.id], why: `${a.name} старшим быть не ${fem(a, 'захотел', 'захотела')}` }); bio(S, R, 'elder', 'Вожди острова выбирают старшим', ev && ev.id); break; }
    // the years after
    case 'pay': send(g, S._g.get(c.q), c.v); elderPaid(C, c); break;
    case 'half': send(g, S._g.get(c.q), c.half); elderPaid(C, c); break;
    case 'case': break;
    case 'raidBack': send(S._g.get(c.g3), S._g.get(c.q), c.v); break;
    case 'raidFight': for (const id of [a.id, ...c.folk]) { const m = S._a.get(id); if (m) m.energy = Math.max(0.05, (m.energy || 0.5) - 0.1); } break;
    case 'raidGive': send(g, S._g.get(c.q), c.v); break;
    case 'raidNo': if (D().for) D().for = D().for.filter(id => id !== c.q); break;
    case 'calm': D().calm = 1; break;
    case 'slipFor': { const F = D().for; if (F && F.length) { const w = F.map(id => S._g.get(id)).filter(q => q && S._a.has(q.leader)).sort((p, q) => (S._a.get(p.leader).trust[a.id] || 0) - (S._a.get(q.leader).trust[a.id] || 0))[0]; if (w) D().for = F.filter(id => id !== w.id); } break; }
    case 'soothe': send(g, S._g.get(c.g3), c.v); break;
    case 'dueAll': send(g, S._g.get(c.g3), c.v); break;
    case 'dueHalf': send(g, S._g.get(c.g3), c.half); break;
    case 'lied': D().lied = 1; break;
    case 'noDue': D().due = 0; break;
    case 'ask': if (C) C.end -= 540; D().asked = 1; break;
  }
}
function elderPaid(C, c) { for (const d of C.debts) if (d.o === c.word) d.off = 1; }
// the rival is not silent: what he has at hand against the hero, if it can still change anything
function elderTurn(S, C, a) {
  const n = elderCount(C), rg = S._g.get(C.rg), seat = C.seats.map(id => elderV(C, id)).filter(v => v && v.lvl > -2);
  C.turn = null; delete C.quiet;
  if (n.R > n.me + n.und) { elderVote(S, C); return; } // he is winning anyway
  const T = C.V.filter(v => v.lvl === 0 || v.lvl === 1).sort((x, y) => (S._a.get(x.id).trust[a.id] || 0) - (S._a.get(y.id).trust[a.id] || 0) || x.g - y.g)[0] || C.V.filter(v => v.lvl === 2 && !v.shield && !v.tax).sort((x, y) => x.g - y.g)[0];
  if (seat.length > 1) C.turn = { k: 'seat', s1: seat[0].id, s2: seat[1].id };
  else if ((a.oathsBroken || 0) > 0 && elderRoll(S, C, 'turn') < 0.6) C.turn = { k: 'oath' };
  else if (T && rg.treasury > rg.members.length + 12 && elderRoll(S, C, 'turnbuy') < 0.6) C.turn = { k: 'buy', T: T.id, v: Math.round(clamp(rg.treasury * 0.15, 6, 18)) };
  else if (T && !T.shield) C.turn = { k: 'fear', T: T.id };
  if (!C.turn && T && T.shield) C.quiet = T.id; // the hero's promise has done its work: there is nobody left to frighten
  if (C.turn) C.step = 'turn'; else elderVote(S, C);
}
// the common store of the island: the treaty of 58-union, with every village that chose him
function elderPot(S, a, g, D) {
  for (const id of D.for) if (elderG(S, id) && !allied(S, g.id, id)) S.alliances.push({ a: g.id, b: id, since: S.tick });
  const H = S.hero, U0 = H.union && H.union.ended === undefined && H.union.home === g.id ? H.union : null, U = U0 || { home: g.id, share: 'low', since: S.tick, gs: [g.id], pot: 0, paid: {}, got: {}, back: {}, join: { [g.id]: S.tick }, lead: {}, notes: [], by: a.id };
  for (const id of D.for) { const q = elderG(S, id); if (q && !U.gs.includes(id)) { U.gs.push(id); U.join[id] = S.tick; U.lead[id] = q.leader; } }
  if (U.gs.length > 1) { H.union = U; unionNote(S, U, 'Общий запас острова: так решил сход вождей', 'join'); }
}

/* --- what an answer promises, on the button (58-scenes-plain) --- */
function elderGives(S, sc, e, add) {
  const C = S.hero.elder, c = sc.c, R = personOf(S, c.R), nm = id => (personOf(S, id) || { name: '?' }).name, m = e[1];
  const lvl = (v, l, d) => v && add(l === v.lvl ? `${nm(v.id)} и так ${elderLvl(S, C, v)}` : `${nm(v.id)}: ${elderLvl(S, C, v, l)}`, l === v.lvl ? '' : d > 0 ? 'good' : 'bad');
  const step = (v, d) => v && lvl(v, clamp(v.lvl + d, -2, 2), d), V = id => C && C.V.find(v => v.id === id), some = (t, up) => add(t, up ? 'good' : 'bad');
  if (e[0] === 'lean') { step(V(sceneId(S, sc, e[1])), e[2]); return; }
  const dat = R ? nameCase(R, 'dative') : '';
  // what he has promised the chiefs «after the circle» falls due the day it ends, whoever has won (elderEnd)
  const due = C && ['me', 'him', 'both', 'none', 'yield'].includes(m) ? C.debts.filter(d => !d.off && S._a.has(d.to) && elderG(S, d.g)).reduce((n, d) => n + d.v, 0) : 0; if (due) add(`вы дадите обещание отдать вождям обещанное: ${fmtM(due)}`, 'word');
  if (m === 'give') add(`из общего запаса −${fmtM(c.v)}`, 'pay'); else if (m === 'gift') add(`из общего запаса −${fmtM(c.gift)}`, 'pay'); else if (m === 'cart') add(`из общего запаса −${fmtM(c.cart)}`, 'pay'); else if (m === 'roof') add('вы задержитесь, и в следующую дорогу выйдете на 5 дней позже', 'pay'); else if (m === 'men') add(`двое ваших людей устанут`, 'pay');
  else if (m === 'pay' || m === 'soothe' || m === 'dueAll') add(`из общего запаса −${fmtM(c.v)}`, 'pay'); else if (m === 'half' || m === 'dueHalf') add(`из общего запаса −${fmtM(c.half)}`, 'pay');
  else if (m === 'debt') add(`вы пообещаете ${fmtM(c.v2)}`, 'word'); else if (m === 'noTax') add('вы пообещаете не брать дани', 'word');
  else if (m === 'seat') add('место рядом с вами будет занято', 'word');
  else if (m === 'shield') add(`вы пообещаете защищать «${c.where}»`, 'word');
  else if (m === 'witness') add(`${nm(c.L)} расскажет об угрозах на сходе`, 'good');
  else if (m === 'peace') add('вражда между деревнями утихнет', 'good');
  else if (m === 'ears') add(`узнаете все обещания ${nameCase(R, 'genitive')}`, 'good');
  else if (m === 'spoil') add(`${R.name} уйдёт ни с чем`, 'good'); else if (m === 'wait') add(`${R.name} успеет договориться`, 'bad');
  else if (m === 'seatWin') { for (const v of [V(c.s1), V(c.s2)]) if (v && v.lvl < 2) step(v, 3); some('кто не решил, склонится к вам', 1); } else if (m === 'slander') some(`вожди решат, что вы наговариваете`, 0);
  else if (m === 'threatWin') { lvl(V(c.w), 2, 1); some('остальные тоже задумаются', 1); } else if (m === 'threatLose') lvl(V(c.w), -1, -1);
  else if (m === 'slip') some(`кто не решил, склонится к ${dat}`, 0);
  else if (m === 'seat1') lvl(V(c.s2), -2, -1); else if (m === 'seat2') lvl(V(c.s1), -2, -1); else if (m === 'seat0') { lvl(V(c.s1), -1, -1); lvl(V(c.s2), -1, -1); }
  else if (m === 'hit') { if (c.T != null) step(V(c.T), -2); else some('вас станут поддерживать меньше', 0); }
  else if (m === 'miss') step(V(c.T), 1); else if (m === 'outbid') { add(`из общего запаса −${fmtM(c.cv)}`, 'pay'); step(V(c.T), 1); }
  else if (m === 'stand') { step(V(c.T), 2); add('вы пообещаете защиту при всех', 'word'); }
  else if (sc.key === 'elder.won' && m === 'me' || sc.key === 'elder.lost' && m === 'him') return; // the title has said it
  else if (m === 'me' || m === 'lotWon') add('старшим станете вы', 'good'); else if (m === 'him' || m === 'bow' || m === 'lotLost') add(`старшим станет ${R.name}`, 'bad'); else if (m === 'both') add('старших будет двое', 'good');
  else if (m === 'none') add('старшего на острове не будет', ''); else if (m === 'yield') { add(`старшим станет ${R.name}`, 'bad'); add('дани с вас не возьмут', 'good'); }
  else if (m === 'sell') add(`в общий запас +${fmtM(c.v)}`, 'gain'); else if (m === 'share') add('в общий запас прибавка каждую осень', 'gain');
  else if (m === 'pot') add('голодным деревням поможет общий запас', 'good'); else if (m === 'beside') add(`${R.name} больше не будет спорить с вами`, 'good');
  else if (m === 'seatBroke') add(`${nm(c.s1)} затаит обиду`, 'bad'); else if (m === 'due') add('каждую осень будут просить десятую часть запаса', 'pay');
  else if (m === 'split') add(`${pl(c.mine.length, 'союзником станет', 'союзниками станут', 'союзниками станут')} ${c.mine.length} ${pl(c.mine.length, 'деревня', 'деревни', 'деревень')}`, 'good');
  else if (m === 'slipFor') add('одна деревня перестанет вас слушать', 'bad'); else if (m === 'calm') add(`спор с ${nameCase(R, 'instrumental')} закончится`, 'good');
  else if (m === 'noDue') add('платить больше не будете', 'good'); else if (m === 'ask') add('новый сход можно будет собрать раньше', 'good');
  else if (m === 'raidBack') add(`«${c.where}» вернут ${fmtM(c.v)}`, 'good'); else if (m === 'raidFight') add('ваши люди будут побиты и устанут', 'bad'); else if (m === 'raidGive') add(`из общего запаса −${fmtM(c.v)}`, 'pay');
  else if (m === 'raidNo') add('ваше слово нарушено', 'bad');
  else if (m === 'begin') add('начнётся борьба за голоса', '');
}
