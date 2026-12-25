/* ---------- «Тайны зимы»: what the player found out at night comes back in the year after the gathering ---------- */
// Played by hand (2026-12-25): the winter against the chief was the best of three lives. The player had tracked the informer
// through the snow, fed him lies and turned him, and his voice decided the gathering. Then the year after was empty: nobody
// in the village seemed to have any secret at all. Now a secret, once known, is a thing the player has to do something with:
//   secret.leave — the one who packed in winter goes tonight · secret.ear — the informer comes to the new chief to serve him
//   too (or sits down by the loser and asks questions) · secret.word — he denounces a neighbour, and it may be a lie
//   secret.theft — grain is missing again, and the village thinks of another · secret.fire — an innocent man is to pay
//   secret.hoard — a neighbour begs from door to door, the full house keeps silent · secret.affair — the wife asks him straight
// S.hero.known = [{ k, m, x, own, used, L, g, due, st }] is written only at the end of a winter in the campaign
// (58-winter-camp wncEnd), so every other world stays byte for byte as it was. Everything goes through the world: grain is
// moved, never made; who leaves really lives in another village; a betrayed wife does what the world's own rule for it does.
// What the player can not know (does the informer lie?) is thrown once and hinted at by true signs.
const SEC_FIRST = { leave: 20, ear: 45 }, SEC_STEP = 65, SEC_LATE = 300, SEC_MORE = 2, SEC_FULL = 8;
function secretKeep(S, W, a) {
  const H = S.hero, l = [], seen = new Set(), P = W.P; if (!H || H.id !== a.id) return;
  for (const id of wnVoters(S, W)) {
    const p = P[id]; if (p.lock || !p.sec || seen.has(id) || p.sUsed === 'told') continue; // told at the well: it is a secret no more
    if (!p.kS && W.how === 'quit') continue; // he who thought better of it was told nothing
    seen.add(id); if (p.sec.x) seen.add(p.sec.x);
    l.push({ k: p.sec.k, m: id, x: p.sec.x || 0, own: p.kS ? 1 : 0, used: p.sUsed || '', L: W.L, g: W.g, turned: p.sec.k === 'ear' && wnTurned(W) ? 1 : 0, yes: (W.votes || []).some(v => v.id === id && v.yes) ? 1 : 0, st: '' });
  }
  const more = l.filter(q => !SEC_FIRST[q.k]).map(q => [q, q.own - dramaRoll(S, `secret:order:${q.m}`)]).sort((p, q) => q[1] - p[1]).slice(0, SEC_MORE).map(q => q[0]); // what he saw himself comes first
  more.forEach((q, i) => { q.due = S.tick + SEC_FIRST.ear + SEC_STEP * (i + 1); });
  for (const q of l) if (SEC_FIRST[q.k]) q.due = S.tick + SEC_FIRST[q.k];
  H.known = l.filter(q => q.due);
}
// the secret of this kind whose hour has come, with the village it belongs to
function secretNow(S, a, k) {
  const l = S.hero.known; if (!l) return null;
  const K = l.find(q => q.k === k && !q.st); if (!K || S.tick < K.due) return null;
  const g = S._g.get(a.group), m = S._a.get(K.m), x = K.x ? S._a.get(K.x) : null;
  if (S.tick > K.due + SEC_LATE || !m || !g || g.dead || !g.home || m.group !== g.id || unfree(m) || m.id === a.spouse || m.name === a.name || x && x.name === a.name) { if (S.tick > K.due + SEC_LATE || !m) K.st = 'gone'; return null; } // a namesake: «лучину оставил Лейол» would read as the hero himself
  return { K, g, m, x, L: S._a.get(g.leader), lead: g.leader === a.id ? 1 : 0 };
}
const secretAsked = (S, k) => { const K = (S.hero.known || []).find(q => q.k === k && !q.st); if (K) { K.st = 'asked'; K.t = S.tick; } };
const secretFolk = (S, g, a, ...not) => g.members.map(id => S._a.get(id)).filter(m => m && m !== a && !not.includes(m) && m.age >= 16 && m.id !== a.spouse && !unfree(m) && !not.some(q => q && q.name === m.name) && m.name !== a.name).sort((p, q) => p.id - q.id);
const secretStore = g => (g.granary ? 'общем амбаре' : 'общем запасе');
const secretHow = (K, own, told) => (K.own ? own : told);
const secretMouths = (S, g, m) => { const n = 1 + (m.spouse && g.members.includes(m.spouse) ? 1 : 0) + (S.kids || []).filter(c => c.mo === m.id || c.fa === m.id).length; return n === 1 ? `на ${fem(m, 'одного', 'одну')}` : `на ${n} ${fewOf(n) ? 'едока' : 'едоков'}`; };
const secretWhy = (S, a, L, m) => { const b = bondOf(m, a), g = S._g.get(m.group); return b && BOND_W[b[0]] < 0 && b[3] ? sceneQuote(b[3]) : L && L !== a && leanOf(S, a, L, m) > 0 ? `до сих пор за ${nameCase(L, 'accusative')}` : g && g.leader === a.id && g.take > 0.18 ? `вы берёте себе ${P0(g.take)} урожая` : 'просто вам не верит'; };
// who in the village would rather have another chief: the world's own trust
const secretCold = (S, g, a, ...not) => secretFolk(S, g, a, ...not).filter(m => (m.trust[a.id] || 0) < -0.02).sort((p, q) => (p.trust[a.id] || 0) - (q.trust[a.id] || 0) || p.id - q.id);

/* 1. Tonight he goes */
sceneAdd({
  key: 'secret.leave', follow: true, now: true, days: 2, who: 'm',
  when(S, a) {
    const N = secretNow(S, a, 'leave'); if (!N) return null; const { K, g, m, L } = N;
    const sp = m.spouse && g.members.includes(m.spouse) ? S._a.get(m.spouse) : null; if (g.leader === m.id || m.patron === a.id || sp && (sp.id === g.leader || unfree(sp))) { K.st = 'gone'; return null; } // a household goes together
    const q = S.groups.filter(q => q.home && !q.dead && q.id !== g.id && willTakes(S, m, q)).sort((p, r) => (S.hostility[key(g.id, p.id)] || 0) - (S.hostility[key(g.id, r.id)] || 0) || p.id - r.id)[0]; if (!q) return null;
    const he = fem(m, 'он', 'она'), alone = !m.spouse && !secretFolk(S, g, a, m).some(o => kin(o, m));
    const foe = L && L !== a && (m.trust[L.id] || 0) < 0 ? `вождю ${nameCase(L, 'dative')} ${he} не верит` : L === a && (m.trust[a.id] || 0) < 0 ? `вам как вождю ${he} не верит` : alone ? `ни семьи, ни родни у ${fem(m, 'него', 'неё')} здесь нет` : `почему уходит, ${he} никому не ${fem(m, 'говорил', 'говорила')}`;
    return { q: q.id, qn: q.name, own: K.own, foe, sp: sp ? sp.id : 0, two: sp ? `${m.name} ${fem(m, 'с женой', 'с мужем')}` : m.name, go: sp ? 'уходят' : 'уходит', will: sp ? 'уйдут' : 'уйдёт', wt: measN(yardNum(Math.max(0, m.wealth))), n: g.members.length, p: clamp(0.2 + 0.55 * (m.trust[a.id] || 0) + (K.used === 'keep' ? 0.2 : 0) - (K.used === 'press' ? 0.2 : 0), 0.08, 0.85), rest: secretFolk(S, g, a, m).filter(o => o !== sp).map(o => o.id), lead: N.lead };
  },
  roles: { hero: 'hero', m: S => S.hero.known.find(q => q.k === 'leave' && !q.st).m }, near: ['m'],
  prep(S) { secretAsked(S, 'leave'); },
  title: '{=two} {=go} из деревни. Сегодня ночью, тайком',
  why: [(S, c) => (c.own ? 'зимой вы видели, как {m} прятал{m?|а} за баней сани и скарб' : 'о санях за баней вам рассказали после схода'), 'сегодня саней за баней уже нет, а собаку {m} держит на верёвке', '{=foe}', 'с собой {m?он|она} везёт {=wt}; {m?его|её} хватятся только утром'],
  opts: [
    { id: 'a', label: 'Выйти на дорогу и попросить остаться', then: 'Послушает — останется и будет знать, что {m?его|её} здесь ждут. Нет — {=will} всё равно.',
      roll: { or: ['останется', 'уйдёт'], p: (S, c) => c.p, win: [['bond', 'm', 'hero', 'friend', '{hero?вышел|вышла|вышли} ночью на дорогу, чтобы я {m?остался|осталась}', 0.6], ['trust', 'm', 'hero', 0.2], ['secret', 'stay']], lose: [['secret', 'go']],
        winSay: '{m} долго молчит, потом отвязывает собаку. Собака сама бежит назад к дому. «Ну вот, — говорит {m}, — она уже решила»', loseSay: (S, c) => `«Не держите, — говорит {m}. — Я и так еле {m?решился|решилась}». Полозья скрипят ещё долго. Через неделю ${c.sp ? 'они уже живут' : '{m?он|она} уже живёт'} в «{=qn}»` } },
    { id: 'b', label: 'Дать в дорогу 2 меры зерна', then: '{=two} {=will} в «{=qn}». {m} будет помнить, кто {m?его|её} проводил. Там у вас появится свой человек.', need: (S, c, sc, a) => a.wealth >= 4,
      do: [['grain', 'hero', 'm', 2], ['bond', 'm', 'hero', 'debt', '{hero?дал|дала|дали} мне хлеба в дорогу и никому не {hero?сказал|сказала|сказали}', 0.8], ['secret', 'go']],
      say: '{m} взвешивает мешок в руках. «Больше я ни с кем не прощаюсь», — говорит {m?он|она}. Сани уходят в сторону «{=qn}», и никто не оглядывается' },
    { id: 'c', label: 'Разбудить деревню', then: 'Уйти не дадут. Рабочие руки останутся, но {m} вам этого не простит.',
      do: [['bond', 'm', 'hero', 'enemy', '{hero?поднял|подняла|подняли} деревню, когда я {m?уходил|уходила}', 0.8], ['trustAll', '=rest', 'hero', 0.04], ['secret', 'stay']],
      say: 'Выходят с огнём, окружают сани. «Куда это ты с нашим зерном?» — «С моим», — говорит {m} и смотрит только на {hero.acc}' },
    { id: 'd', label: 'Не мешать', then: '{=two} {=will}. Утром все будут удивляться, а вы нет.', do: [['secret', 'go']],
      say: 'Утром дверь у {m.gen} подпёрта палкой, снаружи. На палке сидит ворона. Все удивляются, {hero} {you?молчит|молчите}' }
  ],
  def: 'd'
});

/* 2. The informer without a master */
sceneAdd({
  key: 'secret.ear', follow: true, days: 10, who: 'm',
  when(S, a) {
    const N = secretNow(S, a, 'ear'); if (!N) return null; const { K, g, m } = N, L = S._a.get(K.L); if (!L || !N.lead && g.leader !== L.id) { K.st = 'gone'; return null; }
    const near = L.group === g.id, there = near ? null : L.group && S._g.get(L.group), F = near || there && !there.dead ? 1 : 0;
    const n = g.members.length - 1, lf = secretFolk(S, g, a, m, L).filter(o => leanOf(S, a, L, o) > 0), sour = N.lead ? secretFolk(S, g, a, m, L).filter(o => o.res > 0.45).sort((p, q) => q.res - p.res || p.id - q.id) : [], un = N.lead ? unhappy(S, g) : 0, q = there && !there.dead && there.home ? there : null, food = q ? q.members.reduce((s, id) => s + Math.max(0, (S._a.get(id) || {}).wealth || 0), 0) + q.treasury : 0, h = q ? S.hostility[key(g.id, q.id)] || 0 : 0, cold = N.lead ? [...sour, ...lf.filter(o => !sour.includes(o))] : [], says = o => (sour.includes(o) && (resWhy(S, o)[0] || [])[0] || secretWhy(S, a, L, o)).replace(/«/g, '„').replace(/»/g, '“');
    return { lead: N.lead, L: L.id, turned: K.turned, own: K.own, yes: K.yes, F, near: near ? 1 : 0, at: near ? `во дворе у ${nameCase(L, 'genitive')}` : there ? `в «${there.name}», у ${nameCase(L, 'genitive')}` : '', cold: cold.slice(0, 2).map(o => o.id), un, of: n, names: cold.slice(0, 2).map(o => `${o.name}: ${says(o)}`).join('. '), g1: g.id, q: q ? q.id : 0, far: q ? `В „${q.name}“ ${measN(yardNum(food))} ${q.members.length === 1 ? 'на одного' : `на ${crownEat(q)}`}, ${h > 0.4 ? 'и о вас там говорят зло' : h > 0.1 ? 'и вас там побаиваются' : 'и о вас там почти не говорят'}` : '', all: secretFolk(S, g, a, m).map(o => o.id), lf: lf.map(o => o.id), ln: lf.length ? `В деревне за ${nameCase(L, 'accusative')} всё ещё ${crownN(lf.length)}: ${lf.length > 3 ? `${lf.slice(0, 3).map(o => o.name).join(', ')} и другие` : crownNames(lf.map(o => o.name))}` : `В деревне за ${nameCase(L, 'accusative')} больше никто не держится`,
      p: clamp(0.5 + 0.5 * ((m.trust[a.id] || 0) - (m.trust[L.id] || 0)) + (K.used === 'press' ? -0.15 : 0), 0.12, 0.88), p2: clamp(0.45 + 0.5 * (m.trust[a.id] || 0) + (K.turned ? 0.2 : 0), 0.12, 0.85) };
  },
  roles: { hero: 'hero', m: S => S.hero.known.find(q => q.k === 'ear' && !q.st).m, L: (S, c) => c.L }, near: ['m'],
  prep(S) { secretAsked(S, 'ear'); },
  need: (S, c, sc) => { const g = S._g.get(sc.g), lead = g && g.leader === S.hero.id ? 1 : 0; return lead !== c.lead ? 'вождь в деревне теперь другой' : ''; },
  title: (S, c) => (c.lead ? '{m} приходит после темноты: «Раньше я {m?носил|носила} новости {L.dat}. Могу носить вам»' : '{m} опять садится рядом и расспрашивает, как у вас дела'),
  why: [(S, c) => (c.own ? 'зимой вы сами видели, как {m} ходил{m?|а} к {L.dat} с доносом' : 'после схода вам рассказали: всю зиму {m} доносил{m?|а} {L.dat} на вас'),
    (S, c) => (c.turned ? 'под конец {m?он носил|она носила} {L.dat} то, что говорили {m?ему|ей} вы' : c.lead ? (c.yes ? 'на сходе {m} всё же {m?встал|встала} за вас' : 'на сходе {m} за вас не {m?встал|встала}') : '{L} по-прежнему вождь, и всё сказанное сегодня вечером будет у {L?него|неё} к ночи'),
    (S, c) => (c.lead ? (c.un ? `сейчас в деревне недовольных ${c.un} из ${c.of}` : 'сейчас недовольных в деревне нет') : '')],
  opts: [
    { id: 'a', label: 'Согласиться: пусть приносит новости', then: 'Узнаете, кто вами недоволен и чем. Но {m} служит тому, кто сильнее, и слова {m?его|её} придётся проверять.', need: (S, c) => c.lead,
      do: [['trust', 'm', 'hero', 0.15], ['secret', 'hire']],
      say: (S, c) => (c.names ? '{m} загибает пальцы: «{=names}». И добавляет: «Я ещё послушаю»' : '«Пока все довольны, — говорит {m} и как будто извиняется. — Но я ещё послушаю»') },
    { id: 'b', label: 'Послать {m.acc} слушать у {L.gen}', then: (S, c) => (c.far ? 'Узнаете, чего там боятся, и сможете помириться первым.' : 'Узнаете, за кого там держатся.') + ' Но кто служил двоим, может всё рассказать и третьему.', need: (S, c) => c.lead && c.F,
      roll: { or: ['не выдаст', 'выдаст вас'], p: (S, c) => c.p, win: [['trustAll', '=lf', 'hero', 0.15], ['hostile', '=g1', '=q', -0.3]], lose: [['trust', 'L', 'hero', -0.25], ['trustAll', '=lf', 'hero', -0.12]],
        winSay: (S, c) => (c.far ? '{m} возвращается через неделю. «{=far}», — рассказывает {m?он|она}. {hero} {you?посылает|посылаете} туда поклон, не дожидаясь, пока соберутся они' : c.lf.length ? '{m} возвращается через неделю. {=ln}. Вечерами {hero} {you?заходит|заходите} к ним сам{hero?|а|и}, без упрёков, просто поговорить' : '{m} возвращается через неделю. {=ln}. Впервые с зимы {hero} {you?спит|спите} до рассвета'), loseSay: '{m} {m?рассказал|рассказала} {L.dat} всё ещё в первый вечер. {L} передаёт {hero.dat} привет. Через {m.acc}' } },
    { id: 'c', label: 'Рассказать {L.dat} через {m.acc}, что вы смирились', then: 'Поверит — вождь перестанет ждать от вас беды. Не поверит — решит, что вы опять что-то задумали.', need: (S, c) => !c.lead,
      roll: { or: ['поверит', 'не поверит'], p: (S, c) => c.p2, win: [['trust', 'L', 'hero', 0.3]], lose: [['trust', 'L', 'hero', -0.15], ['trust', 'm', 'hero', -0.1]],
        winSay: '{hero} {you?жалуется|жалуетесь} {m.dat} на спину, на снег и на глупость молодости. Утром {L} первый раз за год кивает {hero.dat} у колодца', loseSay: '{hero} {you?рассказывает|рассказываете}, как {you?устал|устали} бороться. {m} слушает и вдруг спрашивает: «А это мне так и передать?»' } },
    { id: 'e', label: 'Назвать {m.acc} при всех', then: 'Деревня узнает, кто на кого доносил. Вам станут верить больше, а {m?ему|ей} никто. {m} станет врагом.',
      do: (S, c) => [['bond', 'm', 'hero', 'enemy', 'при всех {hero?назвал|назвала|назвали} меня доносчи{m?ком|цей}', 0.8], ['trustAll', '=all', 'm', -0.35], ['trustAll', '=all', 'hero', 0.08], ...(c.lead ? [] : [['trust', 'L', 'hero', -0.15]])],
      say: '{hero} {you?говорит|говорите} это у колодца, без крика. Люди вспоминают, что и когда при {m.pre} говорили. Рядом с {m.ins} становится очень просторно' },
    { id: 'd', label: (S, c) => (c.lead ? 'Отказать: при вас доносить некому' : 'Говорить о погоде'), then: (S, c) => (c.lead ? '{m} уйдёт ни с чем. Вы не узнаете, о чём шепчутся, зато и бояться этого не придётся.' : 'Доносить будет не о чем. Но {m} придёт и завтра.'),
      do: (S, c) => (c.lead ? [['trust', 'm', 'hero', -0.05]] : []),
      say: (S, c) => (c.lead ? '«Как скажете», — говорит {m} и ещё минуту стоит на пороге. Без чужих тайн {m?ему|ей} некуда идти' : 'За вечер {hero} {you?рассказывает|рассказываете} всё, что {you?знает|знаете} о дожде. Набирается немало. {m} уходит с таким лицом, будто {m?промок|промокла}') }
  ],
  def: 'd'
});

/* 3. He denounces a neighbour. Is it true? */
sceneAdd({
  key: 'secret.word', follow: true, days: 10, who: 'm',
  when(S, a) {
    const K = (S.hero.known || []).find(q => q.k === 'word' && !q.st); if (!K || S.tick < K.due) return null;
    const N = secretNow(S, a, 'word'); if (!N || !N.lead) return null; const { g, m } = N, L = S._a.get(K.L);
    const grudge = secretFolk(S, g, a, m, L).filter(o => (m.trust[o.id] || 0) < 0 || bondW(m, o) < 0).sort((p, q) => (m.trust[p.id] || 0) - (m.trust[q.id] || 0) || p.id - q.id), cold = secretCold(S, g, a, m, L).filter(o => !grudge.slice(0, 1).includes(o)), warm = o => (o.trust[a.id] || 0) >= 0.05;
    const lie = grudge.find(warm) || secretFolk(S, g, a, m, L).filter(o => warm(o) && !kin(o, a)).sort((p, q) => q.wealth - p.wealth || p.id - q.id)[0], honest = cold.length && (!lie || dramaRoll(S, `secret:word:${K.m}:${K.t0}`) < clamp(0.45 + 0.5 * (m.trust[a.id] || 0), 0.2, 0.8)), y = honest ? cold[0] : lie; if (!y) return null;
    const b = bondOf(m, y), t = y.trust[a.id] || 0, bad = b && BOND_W[b[0]] < 0 && b[3];
    return { y: y.id, true: honest ? 1 : 0, v: 2, vt: fmtM(2), joke: bad || (m.trust[y.id] || 0) < 0 ? `Мы с ${fem(m, 'ним', 'ней')} козу поделить не можем` : `И зерна ${fem(m, 'попросил', 'попросила')}? Ну вот вам и ответ`, tie: bad ? `у {m.gen} с {y.ins} старый счёт: ${sceneQuote(b[3])}` : (m.trust[y.id] || 0) < 0 ? '{m} и {y} давно не ладят' : '{m} и {y} друг другу ничего не должны', mood: t < -0.2 ? '{y} уже месяц не здоровается с вами' : t < 0 ? '{y} здоровается коротко и смотрит мимо' : t < 0.3 ? '{y} здоровается с вами как всегда' : '{y} здоровается с вами тепло и спрашивает о делах',
      says: bondOf(y, a) && BOND_W[bondOf(y, a)[0]] < 0 ? 'Есть за что, и вы знаете за что' : L && L.id !== y.id && leanOf(S, a, L, y) > 0 ? `С ${nameCase(L, 'instrumental')} мне было спокойнее` : g.take > 0.18 ? `Вы берёте себе ${P0(g.take)} урожая` : 'Не верю я вам', rest: secretFolk(S, g, a, m, y).map(o => o.id) };
  },
  roles: { hero: 'hero', m: S => S.hero.known.find(q => q.k === 'word' && !q.st).m, y: (S, c) => c.y }, near: ['m', 'y'], need: crownNeed,
  prep(S) { secretAsked(S, 'word'); },
  title: '{m} шепчет: «{y} настраивает людей против вас»',
  why: ['доказательств нет, только слово {m.gen}', (S, c) => c.tie, (S, c) => c.mood, 'за новость {m} просит {=vt} зерна'],
  opts: [
    { id: 'a', label: 'Спросить {y.acc} при всех', then: 'Если правда, люди от {y.gen} отвернутся. Если нет, вы обидите человека, который был за вас.',
      do: (S, c) => (c.true ? [['trustAll', '=rest', 'y', -0.25], ['trustAll', '=rest', 'hero', 0.08], ['trust', 'y', 'hero', -0.1]] : [['bond', 'y', 'hero', 'rival', '{hero?поверил|поверила|поверили} доносу и {hero?позорил|позорила|позорили} меня при всех', 0.7], ['trust', 'y', 'hero', -0.35], ['trustAll', '=rest', 'hero', -0.08]]),
      say: (S, c) => (c.true ? '{y} не отпирается: «Говорил{y?|а}. И ещё скажу». Но сказать это вождю в лицо оказывается труднее, чем за спиной, и слушают {y?его|её} уже без охоты' : '{y} не сразу понимает, о чём речь. Потом понимает. «Кто вам это сказал?» — спрашивает {y?он|она} и обводит глазами людей. {m} в это время завязывает обувь') },
    { id: 'b', label: 'Зайти к {y.dat} {hero?одному|одной} и поговорить', then: 'Узнаете, правду ли вам донесли. Если {y?он недоволен|она недовольна}, сможете услышать чем.',
      do: (S, c) => (c.true ? [['trust', 'y', 'hero', 0.3], ['tire', 'hero', 0.05]] : [['trust', 'y', 'hero', 0.1], ['trust', 'm', 'hero', -0.2], ['secret', 'liar'], ['tire', 'hero', 0.05]]),
      say: (S, c) => (c.true ? '«Правда, — говорит {y}. — {=says}. Но вы первый вождь, кто пришёл спросить». Расходятся за полночь, и дверь {y} закрывает уже без стука' : '{y} смеётся, потом перестаёт: «Это {m} вам {m?сказал|сказала}? {=joke}». Теперь {hero} {you?знает|знаете} цену таким новостям') },
    { id: 'c', label: 'Прогнать {m.acc}: хватит доносов', then: 'Новостей больше не будет. {m} обидится, но люди вздохнут свободнее.', do: [['bond', 'm', 'hero', 'rival', 'сначала {hero?слушал|слушала|слушали} меня, а потом {hero?выгнал|выгнала|выгнали}', 0.4], ['trustAll', '=rest', 'hero', 0.04]],
      say: '«Без меня вы всё будете узнавать слишком поздно», — говорит {m} с порога. Дверь {hero} {you?закрывает|закрываете} сам{hero?|а|и}' },
    { id: 'd', label: 'Заплатить и ничего не делать', then: 'Правда это или нет, вы не узнаете. {m} придёт ещё.', need: (S, c, sc, a) => a.wealth >= c.v + 1, do: [['grain', 'hero', 'm', '=v'], ['trust', 'm', 'hero', 0.05]],
      say: '{m} уходит с мешком. Назавтра {hero} {you?здоровается|здороваетесь} с {y.ins} и {you?ловит|ловите} себя на том, что {you?слушает|слушаете} не слова, а голос' },
    { id: 'e', label: 'Не слушать', then: 'Новость останется слухом, а {m} уйдёт ни с чем.', do: [['trust', 'm', 'hero', -0.05]], say: '«Я {m?предупредил|предупредила}», — говорит {m}. {hero} {you?ложится|ложитесь} спать, но {you?засыпает|засыпаете} не сразу' }
  ],
  def: 'e'
});

/* 4. The thief of the winter, and the one they think of */
sceneAdd({
  key: 'secret.theft', follow: true, days: 10, who: 'm',
  when(S, a) {
    const N = secretNow(S, a, 'theft'); if (!N || N.g.treasury < 10) return null; const { K, g, m, L } = N; if (!N.lead && (!L || L === m || kin(m, L))) return null;
    const y = secretFolk(S, g, a, m, L).filter(o => !kin(o, m) && !kin(o, a)).sort((p, q) => (p.rep || 0) - (q.rep || 0) || p.wealth - q.wealth || p.id - q.id)[0]; if (!y) return null;
    const v = yardNum(clamp(g.treasury * 0.1, 2, 4)); return { lead: N.lead, L: L.id, y: y.id, own: K.own, used: K.used, v, vt: fmtM(v), half: yardNum(v / 2), wt: measN(yardNum(Math.max(0, m.wealth))), eat: secretMouths(S, g, m), store: secretStore(g), rest: secretFolk(S, g, a, m, y).map(o => o.id), p: clamp(0.35 + 0.3 * m.coop + 0.4 * (m.trust[a.id] || 0) + (m.wealth < 5 ? 0.1 : 0), 0.15, 0.88) };
  },
  roles: { hero: 'hero', m: S => S.hero.known.find(q => q.k === 'theft' && !q.st).m, y: (S, c) => c.y, L: (S, c) => c.L }, near: ['m', 'y'],
  prep(S, c, sc) { const g = S._g.get(sc.g), m = S._a.get(sc.cast.m); g.treasury -= c.v; m.wealth += c.v; secretAsked(S, 'theft'); }, // it is really gone, and it is really in his house
  title: 'В {=store} опять не хватает зерна. Думают на {y.acc}',
  why: ['пропало {=vt}', (S, c) => (c.own ? 'зимой вы видели, как {m} ночью {m?нёс|несла} мешок из-под отходящей доски' : 'после схода вам рассказали: зерно оттуда берёт {m}'), 'у {m.gen} дома {=wt} {=eat}', '{y} клянётся, что не брал{y?|а}, и {y?ему|ей} не верят'],
  opts: [
    { id: 'a', label: 'Прийти к {m.dat} и забрать мешок без свидетелей', then: 'Зерно вернётся, {m} будет вам обязан{m?|а}. Но с {y.gen} подозрение никто не снимет.',
      do: [['store', 'm', '=v'], ['bond', 'm', 'hero', 'debt', '{hero?знал|знала|знали}, что я {m?брал|брала} общий хлеб, и не {hero?опозорил|опозорила|опозорили}', 0.7], ['trust', 'y', 'hero', -0.08]],
      say: '{m} сам{m?|а} выносит мешок и ставит у ног. «Дальше что?» — «Доску прибьёшь», — {you?говорит|говорите} {hero}. Утром доска прибита, четырьмя гвоздями' },
    { id: 'b', label: 'Назвать вора при всех', then: 'Зерно вернётся, {y} будет {y?чист|чиста}. {m} останется в деревне, где {m?ему|ей} никто не верит.',
      do: [['store', 'm', '=v'], ['trustAll', '=rest', 'm', -0.35], ['trustAll', '=rest', 'hero', 0.07], ['bond', 'm', 'hero', 'enemy', 'при всех {hero?назвал|назвала|назвали} меня вором', 0.8], ['bond', 'y', 'hero', 'debt', '{hero?снял|сняла|сняли} с меня чужую вину', 0.7]],
      say: '{hero} {you?отодвигает|отодвигаете} доску, и все видят дорожку зёрен. Она ведёт к дому {m.gen}. {y} садится прямо на землю и плачет' },
    { id: 'c', label: 'Поставить {m.acc} сторожить общий хлеб', then: 'Не подведёт — вор кончится вместе с кражами. Подведёт — возьмёт ещё столько же, и спросят с вас.', need: (S, c) => c.lead,
      roll: { or: ['не подведёт', 'подведёт'], p: (S, c) => c.p, win: [['store', 'm', '=v'], ['bond', 'm', 'hero', 'debt', '{hero?доверил|доверила|доверили} мне общий хлеб, хотя всё {hero?знал|знала|знали}', 0.9], ['trust', 'm', 'hero', 0.3]], lose: [['secret', 'again'], ['trustAll', '=rest', 'hero', -0.08]],
        winSay: '{m} бледнеет и берёт ключ двумя руками. В первую же ночь мешок возвращается на место. Больше не пропадает ни зёрнышка: кому, как не {m.dat}, знать все щели', loseSay: 'Неделю всё сходится. На восьмую ночь пропадает ещё {=vt}. «Нашли кого поставить», — говорят люди и смотрят не на {m.acc}' } },
    { id: 'f', label: 'Рассказать {L.dat}', then: 'Вождь вернёт зерно и запомнит, что вы на {L?его|её} стороне. {m} запомнит тоже.', need: (S, c) => !c.lead,
      do: [['store', 'm', '=v'], ['trust', 'L', 'hero', 0.2], ['trust', 'L', 'm', -0.4], ['bond', 'm', 'hero', 'enemy', '{hero?выдал|выдала|выдали} меня вождю', 0.7], ['trust', 'y', 'hero', 0.1]],
      say: '{L} выслушивает, не перебивая. «Долго вы думали», — говорит {L?он|она}. Вечером зерно возвращают, а {m} проходит мимо {hero.gen} так, будто здесь пусто' },
    { id: 'e', label: 'Забрать себе половину за молчание', then: 'Зерно будет у вас. Но теперь и у вас есть тайна, и {m} о ней знает.', need: (S, c) => !c.lead,
      do: [['grain', 'm', 'hero', '=half'], ['bond', 'm', 'hero', 'rival', '{hero?взял|взяла|взяли} половину и {hero?смотрел|смотрела|смотрели} так, будто это я {m?вор|воровка}', 0.5]],
      say: 'Делят в темноте, на ощупь, поровну. «Теперь нас двое», — говорит {m}. Звучит это слишком точно' },
    { id: 'd', label: 'Промолчать', then: 'Зерно не вернётся, и виноватым останется {y}.', do: [['trustAll', '=rest', 'y', -0.15], ['trust', 'm', 'hero', 0.03]],
      say: '{y} ходит по деревне и всем объясняет одно и то же. Чем подробнее, тем меньше верят. {m} слушает и кивает' }
  ],
  def: 'd'
});

/* 5. The old fire, and the wrong man */
sceneAdd({
  key: 'secret.fire', follow: true, days: 10, who: 'z',
  when(S, a) {
    const N = secretNow(S, a, 'fire'); if (!N) return null; const { K, g, m, lead } = N, F = secretFolk(S, g, a, m).filter(o => !kin(o, m));
    const z = F.filter(o => o.wealth >= 3).sort((p, q) => q.wealth - p.wealth || p.id - q.id)[0]; if (!z) return null;
    const v = 3, y = F.filter(o => o !== z && o.name !== z.name && !kin(o, z) && o.wealth >= v + 0.5 && o.id !== z.spouse).sort((p, q) => (z.trust[p.id] || 0) - (z.trust[q.id] || 0) || p.id - q.id)[0]; if (!y) return null;
    return { y: y.id, z: z.id, own: K.own, lead, v, vt: fmtM(v), half: v / 2, ht: fmtM(v / 2), wt: measN(yardNum(y.wealth)), tie: (z.trust[y.id] || 0) < 0 ? '{z} и {y} и раньше не ладили' : 'до этого {z} и {y} жили мирно', rest: secretFolk(S, g, a, m, y, z).map(o => o.id), p: clamp(0.3 + 0.35 * m.coop + 0.4 * (m.trust[a.id] || 0) + (K.used === 'keep' ? 0.12 : 0) - (K.used === 'press' ? 0.15 : 0), 0.12, 0.88) };
  },
  roles: { hero: 'hero', z: (S, c) => c.z, y: (S, c) => c.y, m: S => S.hero.known.find(q => q.k === 'fire' && !q.st).m }, near: ['m', 'y', 'z'],
  prep(S) { secretAsked(S, 'fire'); },
  title: '{z} {z?нашёл|нашла} виноватого в старом пожаре: {y}',
  why: ['две зимы назад у {z.gen} сгорел сарай, и все думали на молнию', (S, c) => (c.own ? 'сарай {m?поджёг|подожгла} нечаянно {m}: зимой вы слышали это от {m?него|неё}, хотя {m?он думал|она думала}, что говорит {m?один|одна}' : 'после схода вам рассказали: лучину в сарае {m?оставил|оставила} {m}'), '{z} требует с {y.gen} {=vt} зерна, а у {y?него|неё} {=wt}', (S, c) => c.tie],
  opts: [
    { id: 'a', label: 'Сказать всем, что это {m}', then: '{y} не заплатит, заплатит {m}. И будет знать, кто {m?его|её} выдал.',
      do: [['grain', 'm', 'z', '=v'], ['bond', 'z', 'm', 'enemy', '{m?сжёг|сожгла} мой сарай и {m?молчал|молчала} два года', 0.7], ['bond', 'm', 'hero', 'enemy', '{hero?выдал|выдала|выдали} меня за старый пожар', 0.7], ['bond', 'y', 'hero', 'debt', '{hero?спас|спасла|спасли} меня от чужой вины', 0.7]],
      say: '{m} не спорит. «Я каждый день {m?хотел|хотела} сказать, — говорит {m?он|она}. — Каждый день». Мешки к {z.dat} {m?он|она} носит {m?сам|сама}, и никто не помогает' },
    { id: 'b', label: 'Уговорить {m.acc} признаться {m?самому|самой}', then: 'Признается — простят половину, и вы не будете доносчиком. Не решится — заплатит {y}.',
      roll: { or: ['признается', 'не решится'], p: (S, c) => c.p, win: [['grain', 'm', 'z', '=half'], ['bond', 'm', 'hero', 'friend', '{hero?помог|помогла|помогли} мне сказать правду', 0.7], ['trustAll', '=rest', 'm', 0.06], ['trust', 'y', 'hero', 0.15]], lose: [['grain', 'y', 'z', '=v'], ['bond', 'y', 'z', 'enemy', 'взял{z?|а} с меня за чужой пожар', 0.6], ['trust', 'm', 'hero', -0.15]],
        winSay: '{m} выходит на середину и говорит всё одним духом. {z} открывает рот, закрывает и машет рукой: «Половину. И крышу мне починишь»', loseSay: '«Завтра», — говорит {m}. Завтра {y} уже грузит мешки. {m} смотрит из-за забора и уходит в дом' } },
    { id: 'c', label: 'Сказать, что лучину оставили вы', then: 'Платить будете вы, и {z} вам этого не забудет. Но двое людей узнают, на что вы способны.', need: (S, c, sc, a) => a.wealth >= c.v + 1,
      do: [['grain', 'hero', 'z', '=v'], ['bond', 'm', 'hero', 'sworn', '{hero?взял|взяла|взяли} на себя мою вину', 0.9], ['bond', 'y', 'hero', 'debt', '{hero?заплатил|заплатила|заплатили}, чтобы не платить мне', 0.7], ['trust', 'z', 'hero', -0.2], ['rep', 'hero', -0.02]],
      say: 'Становится тихо. {z} считает мешки вслух, а {m} стоит у стены белее муки. Ночью к {hero.dat} стучат. На пороге {m}: ни слова сказать не может, просто стоит' },
    { id: 'd', label: 'Промолчать', then: 'Заплатит {y}, хотя не {y?виноват|виновата}. {m} поймёт, что вы знаете и молчите.', do: [['grain', 'y', 'z', '=v'], ['bond', 'y', 'z', 'enemy', 'взял{z?|а} с меня за чужой пожар', 0.6], ['trust', 'm', 'hero', 0.05]],
      say: '{y} отдаёт зерно и говорит: «Подавись». {m} в тот вечер ни с кем не разговаривает. {hero} тоже' }
  ],
  def: 'd'
});

/* 6. Six sacks under the floor, and a neighbour at the door */
sceneAdd({
  key: 'secret.hoard', follow: true, days: 10, who: 'p',
  when(S, a) {
    const N = secretNow(S, a, 'hoard'); if (!N || N.m.wealth < SEC_FULL) return null; const { K, g, m, lead } = N;
    const p = secretFolk(S, g, a, m).filter(o => !kin(o, m) && o.id !== m.spouse && o.wealth < 3).sort((x, y) => x.wealth - y.wealth || x.id - y.id)[0]; if (!p) return null;
    return { p: p.id, own: K.own, lead, v: 3, vt: fmtM(3), two: 2, half: 1.5, pt: p.wealth < 0.5 ? 'дома пусто' : `дома ${measN(yardNum(Math.max(0, p.wealth)))} ${secretMouths(S, g, p)}`, mt: measN(yardNum(m.wealth)), rest: secretFolk(S, g, a, m, p).map(o => o.id), poor: a.wealth < 7 ? 1 : 0 };
  },
  roles: { hero: 'hero', p: (S, c) => c.p, m: S => S.hero.known.find(q => q.k === 'hoard' && !q.st).m }, near: ['m', 'p'],
  prep(S) { secretAsked(S, 'hoard'); },
  title: '{p} просит в долг по дворам. {m} говорит, что у {m?него самого|неё самой} пусто',
  why: ['у {p.gen} {=pt}', (S, c) => (c.own ? 'у {m.gen} под полом {=mt}: зимой вы видели эти мешки сами' : 'у {m.gen} под полом {=mt}: вам рассказали об этом после схода'), '{m} громче всех жалеет {p.acc}'],
  opts: [
    { id: 'a', label: 'Сказать {m.dat} наедине: поделитесь, или узнают все', then: '{p} получит {=vt} и не узнает почему. {m} станет щедрее, но вас запомнит.',
      do: [['grain', 'm', 'p', '=v'], ['bond', 'p', 'm', 'debt', '{m?дал|дала} мне хлеба, когда было пусто', 0.6], ['trust', 'm', 'hero', -0.15]],
      say: 'Утром {m} сам{m?|а} несёт {p.dat} мешок и говорит на всю улицу: «Последнее отдаю!» {p} целует {m?ему|ей} руки. {hero} {you?смотрит|смотрите} на крышу' },
    { id: 'b', label: 'Поднять при всех половицу', then: 'Хлеб получит и {p}, и общий запас. {m} станет врагом: {m?его|её} опозорят перед всей деревней.',
      do: [['grain', 'm', 'p', '=v'], ['store', 'm', '=two'], ['trustAll', '=rest', 'm', -0.3], ['trustAll', '=rest', 'hero', 0.06], ['bond', 'm', 'hero', 'enemy', '{hero?поднял|подняла|подняли} при всех мою половицу', 0.8], ['bond', 'p', 'hero', 'debt', '{hero?добыл|добыла|добыли} мне хлеба', 0.6]],
      say: 'Мешки достают по одному и считают вслух. На третьем {m} говорит: «Это на чёрный день». — «Так вот же он», — отвечает {p}' },
    { id: 'c', label: 'Дать {p.dat} 2 меры {hero?самому|самой}', then: '{p} будет у вас в долгу. А мешки {m.gen} так и останутся под полом.', need: (S, c, sc, a) => !c.poor && a.wealth >= 4, do: [['grain', 'hero', 'p', '=two'], ['bond', 'p', 'hero', 'debt', '{hero?дал|дала|дали} мне хлеба, когда было пусто', 0.7]],
      say: '{p} прячет мешок под полу и всё равно плачет. Рядом стоит {m} и говорит, что хорошие люди ещё не перевелись' },
    { id: 'e', label: 'Попросить у {m.gen} мешок для себя', then: 'Откажет — узнают все, и {m} это понимает. {p} уйдёт ни с чем.', need: (S, c) => !!c.poor, do: [['grain', 'm', 'hero', '=half'], ['bond', 'm', 'hero', 'rival', '{hero?выпросил|выпросила|выпросили} у меня мешок за молчание', 0.5]],
      say: '{m} выносит зерно и смотрит в сторону. «До осени?» — спрашивает {m?он|она}. {hero} {you?молчит|молчите}, и {m} понимает, что не до осени' },
    { id: 'd', label: 'Промолчать', then: '{p} пойдёт дальше по дворам. {m} так и будет жаловаться.', do: [], say: '{p} стучится в следующий двор. {m} провожает {p?его|её} взглядом и вздыхает так, что почти веришь' }
  ],
  def: 'd'
});

/* 7. «You do know, don't you?» — or two who are free and hide for no reason */
sceneAdd({
  key: 'secret.affair', follow: true, days: 10, who: 's',
  when(S, a) {
    const N = secretNow(S, a, 'affair'); if (!N) return null; const { K, g, m, x } = N; if (!grownPair(m, x) || x.group !== g.id || unfree(x) || x.id === a.spouse || m.spouse === x.id || kin(m, x)) { K.st = 'gone'; return null; }
    const wed = o => { const s = o.spouse && S._a.get(o.spouse); return s && s !== a && s.group === g.id && !unfree(s) ? s : null; }, s = wed(m) || wed(x), M = s && s === wed(x) && !wed(m) ? x : m, X = M === m ? x : m;
    if (!s && (m.spouse || x.spouse)) { K.st = 'gone'; return null; }
    const poor = [m, x].slice().sort((p, q) => p.wealth - q.wealth || p.id - q.id)[0], t = s ? s.trust[a.id] || 0 : 0;
    return { M: M.id, X: X.id, s: s ? s.id : 0, own: K.own, p: s ? clamp(0.35 + 0.4 * t + 0.1 * (1 - s.ambition), 0.15, 0.8) : clamp(0.35 + 0.25 * ((m.trust[x.id] || 0) + (x.trust[m.id] || 0)) + 0.2 * (m.trust[a.id] || 0), 0.15, 0.8), v: 3, vt: fmtM(3), roof: hasOwnRoof(S, g, [m, x]) ? 1 : 0, pw: poor.wealth < 4 ? `у ${nameCase(poor, 'genitive')} ${measN(yardNum(Math.max(0, poor.wealth)))}` : 'хлеба у обоих хватает', know: t > 0.2 ? '{s} верит вам и поверит тому, что вы скажете' : '{s} смотрит на вас так, будто ответ уже знает' };
  },
  roles: { hero: 'hero', s: (S, c) => c.s || c.M, m: (S, c) => c.M, x: (S, c) => c.X }, near: ['m', 'x', 's'],
  prep(S) { secretAsked(S, 'affair'); },
  need: (S, c) => { const m = S._a.get(c.M), x = S._a.get(c.X); return m && x && (c.s ? m.spouse === c.s : !m.spouse && !x.spouse) ? '' : 'там уже всё решилось без вас'; },
  title: (S, c) => (c.s ? '{s} спрашивает вас прямо: «{m} ходит к {x.dat}? Вы ведь знаете»' : '{m} и {x} всё ещё прячутся, хотя оба свободны'),
  why: [(S, c) => (c.own ? 'зимой вы видели {m.acc} и {x.acc} вместе, ночью' : 'о {m.pre} и {x.pre} вам рассказали после схода'), (S, c) => (c.s ? '{m} и {s} женаты' : '{=pw}'), (S, c) => (c.s ? c.know : c.roof ? 'жить им есть где' : 'своей избы нет ни у кого из двоих')],
  opts: [
    { id: 'a', label: 'Сказать правду', then: '{s} узнает всё. Простит, уйдёт или полезет в драку — решит {s?он сам|она сама}. {m} поймёт, от кого это вышло.', need: (S, c) => !!c.s,
      do: [['bond', 'm', 'hero', 'rival', '{hero?рассказал|рассказала|рассказали} про меня и {x.acc}', 0.6], ['trust', 's', 'hero', 0.15], ['secret', 'told']],
      say: (S, c) => ({ forgive: '{s} слушает до конца. «Спасибо», — говорит {s?он|она} и идёт домой. Утром {m} и {s} вместе чинят крышу и не разговаривают', leave: '{s} слушает до конца и собирает вещи ещё до темноты. {m} стоит на пороге и не знает, куда деть руки', fight: '{s} не дослушивает. Крик у дома {x.gen} слышит вся деревня, а {x} неделю не выходит на улицу' }[c.act] || '{s} молча уходит') },
    { id: 'b', label: 'Сказать, что ничего не видели', then: 'Поверит — в семье останется тихо, и {m} будет вам обязан{m?|а}. Не поверит — для {s.gen} вы станете тем, кто знал и соврал.', need: (S, c) => !!c.s,
      roll: { or: ['поверит', 'не поверит'], p: (S, c) => c.p, win: [['bond', 'm', 'hero', 'debt', '{hero?соврал|соврала|соврали} за меня', 0.6]], lose: [['bond', 's', 'hero', 'rival', '{hero?знал|знала|знали} и {hero?соврал|соврала|соврали} мне в глаза', 0.6], ['trust', 's', 'hero', -0.3]],
        winSay: '«Значит, показалось», — говорит {s} и впервые за неделю садится. {m} в тот же вечер приносит {hero.dat} рыбу и ничего не объясняет', loseSay: '«Ясно», — говорит {s}. По тому, как {hero} {hero?отвёл|отвела|отвели} глаза, {s?он понял|она поняла} больше, чем из любого ответа' } },
    { id: 'c', label: 'Велеть {m.dat} выбрать: дом или {x}', then: 'Если выберет дом, никто ничего не узнает. Если {x.acc}, в деревне станет одной семьёй меньше.', need: (S, c) => !!c.s,
      roll: { or: ['выберет дом', 'уйдёт к другому человеку'], p: (S, c) => clamp(1.05 - c.p, 0.25, 0.8), win: [['secret', 'over'], ['trust', 'm', 'hero', 0.05]], lose: [['secret', 'choose'], ['trust', 's', 'hero', -0.1]],
        winSay: '{m} долго сидит у реки, потом встаёт и идёт домой. {x} с того дня носит воду с другого берега', loseSay: '«Я уже {m?выбрал|выбрала}», — говорит {m}. К вечеру {m?его|её} вещи лежат у {x.gen}, а {s} сидит в пустом доме и не зажигает огня' } },
    { id: 'e', label: 'Дать 3 меры на свадьбу и объявить при всех', then: 'Они поженятся. Деревня погуляет, и оба будут помнить, кто им помог.', need: (S, c, sc, a) => !c.s && a.wealth >= 5,
      do: [['spend', 'hero', '=v'], ['wed', 'm', 'x'], ['bond', 'm', 'hero', 'debt', '{hero?устроил|устроила|устроили} нам свадьбу', 0.8], ['bond', 'x', 'hero', 'debt', '{hero?устроил|устроила|устроили} нам свадьбу', 0.8]],
      say: '{hero} {you?говорит|говорите} это вслух, и сначала становится тихо. Потом кто-то кричит: «Наконец-то!» Оказывается, знали все' },
    { id: 'f', label: 'Поговорить с обоими: чего вы ждёте?', then: 'Решатся — сыграют свадьбу. Не решатся — будут обходить вас стороной.', need: (S, c) => !c.s,
      roll: { or: ['решатся', 'не решатся'], p: (S, c) => c.p, win: [['wed', 'm', 'x'], ['trust', 'm', 'hero', 0.12], ['trust', 'x', 'hero', 0.12]], lose: [['trust', 'm', 'hero', -0.06], ['trust', 'x', 'hero', -0.06]],
        winSay: '{m} и {x} переглядываются и вдруг смеются. Свадьбу играют через неделю, без барабанов, зато с пирогом', loseSay: '«Вам-то что?» — говорит {x}, а {m} краснеет. С тех пор встречаются они где-то ещё' } },
    { id: 'd', label: (S, c) => (c.s ? '«Спросите {m.acc} сами»' : 'Не лезть'), then: (S, c) => (c.s ? 'Это не ответ, и {s} это поймёт. Зато вы никого не выдали.' : 'Их дело. Прятаться будут и дальше.'), do: (S, c) => (c.s ? [['trust', 's', 'hero', -0.05]] : []),
      say: (S, c) => (c.s ? '«Я спрашивал{s?|а}», — говорит {s} и уходит. {hero} {you?слышит|слышите}, как у них дома закрывается дверь. Тихо, это хуже всего' : 'Вечером из старой бани опять слышен смех. {hero} {you?проходит|проходите} мимо и {you?кашляет|кашляете} погромче, чтобы не напугать') }
  ],
  def: 'd'
});

/* --- the doors of these stories --- */
function secretDo(S, sc, mode) {
  const a = S._a.get(S.hero.id), g = S._g.get(sc.g), m = S._a.get(sc.cast.m), c = sc.c, l = S.hero.known || (S.hero.known = []); if (!a || !g || !m) return;
  if (mode === 'stay') { const y = S.hero.byeK || (S.hero.byeK = {}); for (const id of [m.id, c.sp]) if (id) y[id] = S.tick + BYE_STAY; } // he gave up the road: for the better part of a year he does not think of it again
  else if (mode === 'go') { const q = S._g.get(c.q); if (q && !q.dead) taleAside(S, `secret:go:${m.id}`, () => { for (const o of [m, S._a.get(c.sp)]) if (o && o.group === g.id) { (o.quit = o.quit || {})[g.id] = S.tick; join(S, o, q, q.leader); } }); }
  else if (mode === 'hire') l.push({ k: 'word', m: m.id, x: 0, own: 1, used: '', L: c.L, g: g.id, t0: S.tick, due: S.tick + SEC_STEP, st: '' });
  else if (mode === 'liar') c.liar = 1;
  else if (mode === 'again') { const v = Math.min(c.v, g.treasury); g.treasury -= v; m.wealth += v; }
  else { // the betrayed one learns, or never will
    const x = S._a.get(sc.cast.x), s = S._a.get(c.s); if (!x || !s || mode === 'over') return;
    const ev = openSecret(S, 'affair', `${m.name} и ${x.name} тайком видятся`, m.x, m.y, g.hue, [m, x], [a], { betrayed: [s.id] }); S.secrets = S.secrets.filter(id => id !== ev.id);
    const r = dramaRoll(S, `secret:affair:${s.id}`), pf = clamp(0.25 + 0.35 * s.coop + Math.max(0, bondW(s, m)) - 0.2 * s.ambition, 0.05, 0.8);
    c.act = mode === 'choose' ? 'leave' : r < pf ? 'forgive' : r < pf + 0.5 * (1 - pf) ? 'leave' : 'fight';
    taleAside(S, `secret:affair:${s.id}`, () => affairOut(S, ev, s, mode === 'choose' ? m : a, m, x, c.act));
  }
}
