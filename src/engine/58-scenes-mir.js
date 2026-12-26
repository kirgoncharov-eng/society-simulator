/* ---------- Ш5, третья партия: «мир» — the village around the hero, not the feast and not his need ---------- */
// The feast and the thin years give words of grain; these scenes come from what the village is: who rules it and who
// will after the old head, who came to it a stranger, who wronged whom, whose cattle strays, who feuds, and what
// a father leaves his children. Each is read from the world (the head's age, a newcomer's day of coming, a broken ряд,
// a feud's bond, the herds, the grown children), and most leave a word in the register that the world itself carries out:
// - a vote at the gathering (vote): the succession (20-world) counts the giver's yard for his candidate;
// - a surety for a newcomer (surety): the newcomer shows within a year what he is; the hero answers for him;
// - a testament (testament): the split of the store at the hero's death (60-step) follows it.
// They are the village's own requests (ambient): none in the first month of a hero's life (SCENE_CALM), so his own words
// and their scenes come first. A person busy with an errand of the hero's steward (Ш6, Codex: daylifeBusy) is not called into a scene.
const mirBusy = (S, id) => typeof daylifeBusy === 'function' && !!daylifeBusy(S, id);
const mirPw = m => (m.status || 0) * (0.5 + m.ambition);
const mirAdults = (S, g, a) => (g ? g.members : []).map(id => S._a.get(id)).filter(m => m && m !== a && m.age >= 18 && !unfree(m) && !mirBusy(S, m.id));
const mirWit = (S, g, a, skip) => mirAdults(S, g, a).filter(m => !skip.includes(m.id)).sort((x, y) => (y.status || 0) - (x.status || 0) || x.id - y.id).slice(0, 5).map(m => m.id);
const mirDays = n => `${n} ${pl(n, 'день', 'дня', 'дней')}`;
const grownKids = (S, a) => S.agents.filter(m => (m.mother === a.id || m.father === a.id) && m.age >= 16);

/* 1. The head is old: a man who wants to rule after him asks the hero's voice at the gathering */
sceneAdd({
  key: 'power.vote', ambient: true, who: 'cand', near: ['cand'], p: 0.6, pKey: c => `${c.g}:${c.old}`,
  when(S, a) {
    const g = a.group && S._g.get(a.group);
    if (!g || g.dead || !g.home || g.dynasty || g.leader === a.id || g.members.length < 6 || a.age < 18) return null;
    const L = S._a.get(g.leader);
    if (!L || L.age < 55 || echoMem(S, `vote:${g.id}:${L.id}`) || (S.oaths || []).some(o => o.k === 'vote' && o.st === 'open' && o.by === a.id)) return null;
    const C = mirAdults(S, g, a).filter(m => m !== L && m.age >= 25 && m.age < 62 && m.ambition > 0.45 && m.spouse !== a.id).sort((x, y) => mirPw(y) - mirPw(x) || x.id - y.id);
    if (!C.length) return null;
    return { g: g.id, old: L.id, cand: C[0].id, rivalName: C[1] ? C[1].name : '', gname: g.name, oldAge: Math.floor(L.age) };
  },
  roles: { cand: (S, c) => c.cand, old: (S, c) => c.old },
  need(S, c, sc, a) { const g = S._g.get(c.g); return !g || g.leader !== c.old ? 'старый глава уже не правит' : a.group !== c.g ? 'вы уже не в той деревне' : ''; },
  prep(S, c, sc, a) {
    S.scenes.mem[`vote:${c.g}:${c.old}`] = 1;
    const C = S._a.get(c.cand), g = S._g.get(c.g);
    c.price = clamp(Math.round(C.wealth * 0.15), 1, 8); c.priceT = fmtM(c.price); c.canPay = C.wealth >= c.price + 2 ? 1 : 0;
    c.wit = mirWit(S, g, a, [c.cand, c.old]);
    c.yard = 1 + (a.spouse && S._a.has(a.spouse) ? 1 : 0) + grownKids(S, a).filter(m => m.group === a.group).length;
  },
  title: '{cand} просит ваш голос: «{old} стар, скоро сход будет выбирать»',
  why: (S, c) => [`главе «${c.gname}» ${c.oldAge} лет`, '{cand} хочет править после {old.gen}', c.rivalName ? `прочат и других: ${c.rivalName}` : '',
    c.yard > 1 ? `ваш двор — ${c.yard} ${pl(c.yard, 'голос', 'голоса', 'голосов')}: за кого вы, за того и ваши` : 'ваш голос один, но на сходе считают каждый'],
  opts: [
    { id: 'a', label: 'Дать слово: на сходе стоять за {cand.acc}', then: 'Слово до выборов. Победит — {cand} будет вам {cand?обязан|обязана}. Проиграет — новый глава это запомнит.',
      do: [['word', 'vote', 'hero', 'cand', {}, 720], ['trust', 'cand', 'hero', 0.06]], say: '{hero} {you?обещает|обещаете} {cand.dat} свой голос на сходе' },
    { id: 'b', label: 'Спросить, чем {cand} отблагодарит', then: 'Голос за зерно. Узнают — назовут продажным.',
      need: (S, c) => c.canPay,
      do: [['grain', 'cand', 'hero', '=price'], ['word', 'vote', 'hero', 'cand', { paid: '=price' }, 720]],
      roll: { or: ['никто не узнает', 'узнают'], p: 0.6, win: [], winSay: '{cand} отсыпает вам {=priceT} зерна за голос, и никто этого не видит',
        lose: [['rep', 'hero', -0.04], ['trustAll', '=wit', 'hero', -0.04]], loseSay: '{cand} отсыпает вам {=priceT} зерна за голос, и к вечеру деревня шепчется, что ваш голос продаётся' } },
    { id: 'c', label: 'Ответить, что голос отдадите тому, кто лучше', then: 'Ничего не обещаете. {cand} уйдёт ни с чем.',
      do: [['trust', 'cand', 'hero', -0.02]], say: '{hero} не {you?обещает|обещаете} {cand.dat} своего голоса' }
  ],
  def: 'c', days: 3
});

/* 2. Another who wants to rule offers grain for the voice already promised */
sceneAdd({
  key: 'power.bribe', ambient: true, who: 'rival', near: ['rival', 'cand'], p: 0.5, pKey: c => c.word,
  when(S, a) {
    for (const o of S.oaths || []) {
      if (o.k !== 'vote' || o.st !== 'open' || o.by !== a.id || S.tick - o.t < 30 || echoMem(S, `bribe:${o.id}`)) continue;
      const g = S._g.get(o.what.g); if (!g || g.dead || a.group !== g.id) continue;
      const R = mirAdults(S, g, a).filter(m => m.id !== o.to && m.id !== g.leader && m.age >= 25 && m.age < 62 && m.ambition > 0.5 && m.wealth >= 6 && !kin(m, a)).sort((x, y) => mirPw(y) - mirPw(x) || x.id - y.id)[0];
      if (R && S._a.has(o.to)) return { word: o.id, rival: R.id, cand: o.to, g: g.id };
    }
    return null;
  },
  roles: { rival: (S, c) => c.rival, cand: (S, c) => c.cand },
  need: (S, c) => wordOpen(S, c),
  prep(S, c, sc, a) { S.scenes.mem[`bribe:${c.word}`] = 1; c.price = clamp(Math.round(S._a.get(c.rival).wealth * 0.2), 2, 10); c.priceT = fmtM(c.price); },
  title: '{rival} отводит вас в сторону: «Отдай голос мне, не прогадаешь»',
  why: ['вы дали слово стоять на сходе за {cand.acc}', '{rival} даёт {=priceT} зерна, если на сходе вы будете за {rival?него|неё}', 'переметнуться — нарушить слово, и {cand} об этом узнает'],
  opts: [
    { id: 'a', label: 'Взять зерно и обещать голос {rival.dat}', then: 'Слово {cand.dat} будет нарушено. Зерно ваше, и {rival} у вас в долгу.',
      do: [['grain', 'rival', 'hero', '=price'], ['oathEnd', '=word', 'broken', '{hero} {hero?переметнулся|переметнулась|переметнулись} к другому за зерно'], ['word', 'vote', 'hero', 'rival', {}, 720], ['trust', 'rival', 'hero', 0.05]],
      say: '{hero} {you?берёт|берёте} у {rival.gen} {=priceT} зерна и {you?обещает|обещаете} голос {rival?ему|ей}, а не {cand.dat}' },
    { id: 'b', label: 'Отказать: слово уже дано', then: '{rival} уйдёт недовольным. Слово останется в силе.',
      do: [['trust', 'rival', 'hero', -0.04]], say: '{hero} {you?отказывает|отказываете} {rival.dat}: голос уже обещан' },
    { id: 'c', label: 'Рассказать {cand.dat} о подкупе', then: '{cand} будет крепче вам верить. {rival} станет вам врагом.',
      do: [['trust', 'cand', 'hero', 0.08], ['bond', 'rival', 'hero', 'rival', '{hero?выдал|выдала} мой уговор сопернику', 0.4], ['trust', 'rival', 'hero', -0.06]],
      say: '{hero} {you?рассказывает|рассказываете} {cand.dat}, что {rival} покупает голоса' }
  ],
  def: 'b', days: 3
});

/* 3. A newcomer asks the hero to answer for him before the village */
sceneAdd({
  key: 'vouch.ask', ambient: true, who: 'nc', near: ['nc'], cool: 540,
  when(S, a) {
    const g = a.group && S._g.get(a.group);
    if (!g || g.dead || !g.home || a.age < 25 || S.tick - (a.joined || 0) < 360 || !S._a.get(g.leader)) return null;
    if ((S.oaths || []).some(o => o.k === 'surety' && o.st === 'open' && o.by === a.id)) return null;
    const N = mirAdults(S, g, a).filter(m => m.age < 56 && S.tick - (m.joined || 0) >= 7 && S.tick - (m.joined || 0) <= 90 && m.id !== g.leader && !kin(m, a) && !echoMem(S, `vouch:${m.id}`)
      && !(m.spouse && S._a.get(m.spouse) && S._a.get(m.spouse).group === g.id && S.tick - (S._a.get(m.spouse).joined || 0) > 90)) // not one who married in
      .sort((x, y) => x.joined - y.joined || x.id - y.id)[0];
    return N ? { nc: N.id, g: g.id, gname: g.name, days: mirDays(S.tick - N.joined) } : null;
  },
  roles: { nc: (S, c) => c.nc, head: (S, c) => S._g.get(c.g).leader },
  prep(S, c, sc, a) { S.scenes.mem[`vouch:${c.nc}`] = 1; c.wit = [c.head = sc.cast.head, ...mirWit(S, S._g.get(c.g), a, [c.nc, sc.cast.head]).slice(0, 3)]; },
  title: '{nc}, {nc?пришлый|пришлая}, просит вас поручиться за {nc?него|неё}',
  why: ['{nc} в «{=gname}» всего {=days}, своих здесь нет', 'поручитель отвечает за пришлого перед {head.ins} и всей деревней: что тот натворит, спросят с вас', 'без поручителя пришлому не верят ни в долг, ни в работу'],
  opts: [
    { id: 'a', label: 'Поручиться за {nc.acc} перед {head.ins}', then: 'Год вы отвечаете за {nc?него|неё}. Каков человек — станет видно.',
      do: [['word', 'surety', 'hero', 'nc', {}, 360, '=wit'], ['trust', 'nc', 'hero', 0.12], ['bond', 'nc', 'hero', 'debt', '{hero?поручился|поручилась} за меня, чужого', 0.4]],
      say: '{hero} {you?ручается|ручаетесь} за {nc.acc} перед {head.ins}' },
    { id: 'b', label: 'Отказать: чужого не знаете', then: '{nc} поищет поручителя в другом дворе.',
      do: [['trust', 'nc', 'hero', -0.03]], say: '{hero} не {you?ручается|ручаетесь} за {nc.acc}: чужой человек' }
  ],
  def: 'b', days: 3
});
// what the newcomer turns out to be: thrown once per surety, from his nature
function vouchTurn(S, o) {
  const M = sceneState(S).mem, k = `vouchTurn:${o.id}`;
  if (!(k in M)) { const m = S._a.get(o.to); M[k] = m && dramaRoll(S, k) < clamp(0.25 + 0.5 * m.coop + 0.3 * (m.norm || 0.5) - 0.4 * Math.max(0, m.ambition - 0.6), 0.15, 0.9) ? 1 : 0; }
  return M[k];
}
function vouchWhen(S, a, good) {
  for (const o of S.oaths || []) {
    if (o.k !== 'surety' || o.st !== 'open' || o.by !== a.id || S.tick - o.t < 150 || o.due - S.tick < 10 || echoMem(S, `vouchEnd:${o.id}`)) continue;
    const m = S._a.get(o.to), g = S._g.get(o.what.g);
    if (!m || !g || g.dead || m.group !== g.id || a.group !== g.id || mirBusy(S, m.id) || vouchTurn(S, o) !== good) continue;
    return { word: o.id, nc: m.id, g: g.id, gname: g.name, ev: o.ev };
  }
  return null;
}
/* 4. ...and he stayed and proved himself: he comes with a gift */
sceneAdd({
  key: 'vouch.good', ambient: true, who: 'nc', near: ['nc'],
  when: (S, a) => vouchWhen(S, a, 1),
  roles: { nc: (S, c) => c.nc },
  need: (S, c) => wordOpen(S, c),
  prep(S, c, sc) { S.scenes.mem[`vouchEnd:${c.word}`] = 1; const m = S._a.get(c.nc); c.gift = clamp(Math.round(m.wealth * 0.15), 0, 4); c.giftT = fmtM(c.gift); },
  title: '{nc} {nc?прижился|прижилась} в «{=gname}» и {nc?пришёл|пришла} к вам с поклоном',
  why: (S, c) => ['вы ручались за {nc.acc}, и за полгода к {nc?нему|ней} ни у кого нет худого слова', c.gift >= 1 ? '{nc} {nc?принёс|принесла} {=giftT} зерна в благодарность' : '{nc} {nc?пришёл|пришла} с пустыми руками, но с поклоном'],
  opts: [
    { id: 'a', label: 'Принять дар', then: 'Поручительство исполнено, зерно ваше.', need: (S, c) => c.gift >= 1,
      do: [['grain', 'nc', 'hero', '=gift'], ['oathEnd', '=word', 'kept', 'пришлый прижился и отблагодарил поручителя']], say: '{hero} {you?принимает|принимаете} от {nc.gen} {=giftT} зерна' },
    { id: 'b', label: 'Отказаться от дара: «Ты своё {nc?доказал|доказала}»', then: '{nc} запомнит это крепче любого дара.',
      do: [['oathEnd', '=word', 'kept', 'пришлый прижился'], ['trust', 'nc', 'hero', 0.1], ['bond', 'nc', 'hero', 'debt', '{hero?поручился|поручилась} за меня и не {hero?взял|взяла} даров', 0.5], ['rep', 'hero', 0.02]],
      say: '{hero} не {you?берёт|берёте} даров: «Ты своё {nc?доказал|доказала}»' },
    { id: 'c', label: 'Принять поклон', then: 'Поручительство исполнено.',
      do: [['oathEnd', '=word', 'kept', 'пришлый прижился']], say: '{hero} {you?принимает|принимаете} поклон {nc.gen}' }
  ],
  def: 'c', days: 3
});
/* 5. ...or he took from the common store, and the head asks the one who answered for him */
sceneAdd({
  key: 'vouch.bad', ambient: true, who: 'head', near: ['nc', 'head'],
  when: (S, a) => vouchWhen(S, a, 0),
  roles: { nc: (S, c) => c.nc, head: (S, c) => S._g.get(c.g).leader },
  need: (S, c) => wordOpen(S, c),
  prep(S, c, sc, a) {
    S.scenes.mem[`vouchEnd:${c.word}`] = 1;
    const g = S._g.get(c.g), m = S._a.get(c.nc), L = S._a.get(sc.cast.head);
    if (L.id === m.id || L.id === a.id) return false;
    // the deed itself: grain gone from the common store (or the head's own bin when the store is empty)
    const fromStore = g.treasury >= 1.5, v = Math.round(clamp(fromStore ? g.treasury * 0.1 : L.wealth * 0.15, 1, 5) * 10) / 10;
    if (!fromStore && L.wealth < v) return false;
    if (fromStore) g.treasury -= v; else L.wealth -= v;
    m.wealth += v; c.v = v; c.vT = fmtM(v); c.where = fromStore ? 'из общего амбара' : `из закромов ${nameCase(L, 'genitive')}`;
    m.rep = clamp((m.rep || 0) - 0.05, -1, 1);
    c.ev = note(S, 'crime', `${m.name} тайком ${fem(m, 'берёт', 'берёт')} ${c.where} ${c.vT} зерна`, m.x, m.y, g.hue, { who: [m.id, L.id], gs: [g.id], causes: [c.ev].filter(Boolean) }).id;
  },
  title: '{head} у вашего порога: «{nc?Твой пришлый взял|Твоя пришлая взяла} чужое»',
  why: ['{nc} тайком {nc?взял|взяла} {=where} {=vT} зерна', 'вы ручались за {nc?него|неё} перед {head.ins}: с поручителя и спрос', 'отречься можно, но тогда ваше слово ничего не стоит'],
  opts: [
    { id: 'a', label: 'Вернуть {=vT} из своего: вы ручались', then: 'Ваше слово чего-то стоит. Только зерно своё.', need: (S, c, sc, a) => a.wealth >= c.v,
      do: [['grain', 'hero', 'head', '=v'], ['oathEnd', '=word', 'kept', 'поручитель заплатил за пришлого'], ['trust', 'head', 'hero', 0.06], ['rep', 'hero', 0.02]],
      say: '{hero} {you?возвращает|возвращаете} {=vT} зерна за {nc.acc}: «Я {hero?ручался|ручалась}»' },
    { id: 'b', label: 'Заставить {nc.acc} вернуть украденное', then: (S, c, sc) => 'Если {nc} вас послушает — дело уладится. Если нет — отвечать вам.',
      roll: { p: (S, c, sc, a) => clamp(0.3 + 0.6 * trustOf(S, S._a.get(sc.cast.nc), a), 0.1, 0.85),
        win: [['grain', 'nc', 'head', '=v'], ['oathEnd', '=word', 'kept', 'поручитель заставил пришлого вернуть взятое'], ['trust', 'nc', 'hero', -0.05], ['trust', 'head', 'hero', 0.03]],
        winSay: '{nc} под вашим взглядом возвращает {=vT} зерна', lose: [['oathEnd', '=word', 'broken', 'пришлый не вернул взятого, а поручитель не заплатил'], ['bond', 'nc', 'hero', 'rival', '{hero?выставил|выставила} меня вором', 0.4]],
        loseSay: '{nc} отпирается, и зерна никто не возвращает. {you?Поручительство|Ваше поручительство} {hero.gen|} ничего не стоило' } },
    { id: 'c', label: 'Отречься: «Не знал, кого привёл»', then: 'Слово поручителя будет нарушено при всех, кто его слышал.',
      do: [['oathEnd', '=word', 'broken', 'поручитель отрёкся от пришлого'], ['trust', 'nc', 'hero', -0.1]], say: '{hero} {you?отрекается|отрекаетесь} от {nc.gen}' },
    { id: 'd', label: 'Промолчать: пусть {head} {head?сам|сама} разбирается', then: 'Молчание поручителя — тоже ответ, и не лучший.',
      do: [['oathEnd', '=word', 'broken', 'поручитель промолчал, когда с него спросили']], say: '{hero} {you?молчит|молчите}, когда {head} спрашивает за {nc.acc}' }
  ],
  def: 'd', days: 3
});

/* 6. A ряд was broken in the village and the wronged one lost: he asks the hero to stand by him */
sceneAdd({
  key: 'ryad.wronged', ambient: true, who: 'victim', near: ['victim', 'breaker'],
  when(S, a) {
    for (const d of S.deals || []) {
      const B = d.breach; if (!B || S.tick - B.t > 60 || d.g !== a.group || echoMem(S, `wronged:${d.id}`)) continue;
      if (B.suit === 'restore' || B.by === a.id || B.victim === a.id) continue;
      const v = S._a.get(B.victim), by = S._a.get(B.by);
      if (!v || !by || v.group !== a.group || by.group !== a.group || mirBusy(S, v.id)) continue;
      const wit = (d.mir || []).includes(a.id);
      const head = (S._g.get(a.group) || {}).leader === v.id ? 1 : 0; // the head is wronged most often, and in his own cause he is no judge: any voice from the side will do
      if (!wit && !kin(v, a) && trustOf(S, v, a) < (head ? 0 : 0.3)) continue;
      return { deal: d.id, victim: v.id, breaker: by.id, what: ryadWhat(S, d), wit: wit ? 1 : 0, head, kinV: kin(v, a) ? 1 : 0, kinB: kin(by, a) ? 1 : 0, suit: B.suit === 'strong' ? 1 : 0, ev: B.suitEv || B.respEv || B.ev };
    }
    return null;
  },
  roles: { victim: (S, c) => c.victim, breaker: (S, c) => c.breaker },
  prep(S, c, sc, a) {
    S.scenes.mem[`wronged:${c.deal}`] = 1;
    const by = S._a.get(c.breaker); c.fine = Math.round(clamp(by.wealth * 0.2, 0, 4) * 10) / 10; c.fineT = fmtM(c.fine);
    c.help = clamp(Math.round(a.wealth * 0.1), 1, 4); c.helpT = fmtM(c.help);
  },
  title: '{victim} просит вас заступиться: {breaker} нарушил{breaker?|а} ряд',
  why: (S, c) => [`ряд: ${c.what}`, c.suit ? 'суд оставил правду за {breaker.ins}' : 'до суда дело не дошло', c.wit ? 'вы были свидетелем, когда рядились' : c.kinV ? 'вы родня {victim.dat}' : c.head ? '{victim} здесь глава, а в своём деле глава не судья: нужен голос со стороны' : '{victim} вам верит',
    c.kinB ? 'но и {breaker} — ваша родня' : ''],
  opts: [
    { id: 'a', label: 'Сказать при всех, как было', then: (S, c) => c.kinB ? 'Встанете против своей родни. Зато правду скажете.' : '{breaker} станет вам врагом. Но слово свидетеля весит.',
      do: [['trust', 'victim', 'hero', 0.1], ['bond', 'victim', 'hero', 'debt', '{hero?заступился|заступилась} за меня на миру', 0.4], ['trust', 'breaker', 'hero', -0.1], ['bond', 'breaker', 'hero', 'rival', '{hero?встал|встала} против меня на миру', 0.4]],
      roll: { p: (S, c) => (c.wit ? 0.6 : 0.3) + (c.fine >= 0.5 ? 0 : -1),
        win: [['grain', 'breaker', 'victim', '=fine'], ['rep', 'hero', 0.03]], winSay: '{hero} {you?говорит|говорите} при всех, как рядились, и {breaker} под взглядами соседей отдаёт {victim.dat} {=fineT}',
        lose: [['rep', 'hero', 0.01]], loseSay: '{hero} {you?говорит|говорите} при всех, как было. {breaker} отмахивается, но деревня слышала, кто прав' } },
    { id: 'b', label: 'Помочь {victim.dat} зерном: {=helpT}', then: 'Ни с кем не ссоритесь. {victim} не забудет.', need: (S, c, sc, a) => a.wealth >= c.help + 1 && !(c.head && S._a.get(c.victim).wealth > a.wealth),
      do: [['grain', 'hero', 'victim', '=help'], ['trust', 'victim', 'hero', 0.08]], say: '{hero} {you?помогает|помогаете} {victim.dat} зерном: {=helpT}' },
    { id: 'c', label: 'Не встревать', then: (S, c) => c.wit ? 'Свидетель, который молчит, — тоже ответ. {victim} это запомнит.' : '{victim} уйдёт без заступника.',
      do: (S, c) => [['trust', 'victim', 'hero', c.wit ? -0.08 : -0.03]], say: '{hero} не {you?встревает|встреваете} в дело {victim.gen} и {breaker.gen}' }
  ],
  def: 'c', days: 3
});

/* 7. Someone's beast strays into the hero's yard: nobody saw it come */
sceneAdd({
  key: 'stray.beast', ambient: true, who: 'owner', near: ['owner'], p: 0.3, pKey: c => `${c.y}`, cool: 720,
  when(S, a) {
    const d = S.tick % 360, y = Math.floor(S.tick / 360), g = a.group && S._g.get(a.group);
    if (d < 200 || d > 300 || !g || g.dead || !g.home || echoMem(S, `stray:${y}`)) return null;
    const O = mirAdults(S, g, a).filter(m => herdOf(m) >= 1.5 && !kin(m, a)).map(m => m.id);
    return O.length ? { y, owners: O } : null;
  },
  roles: { owner: (S, c) => c.owners },
  prep(S, c, sc) { S.scenes.mem[`stray:${c.y}`] = 1; c.herd = Math.round(herdOf(S._a.get(sc.cast.owner))); },
  title: 'Скотина {owner.gen} забрела к вам во двор',
  why: (S, c) => [`у {owner.gen} ${c.herd} ${pl(c.herd, 'голова', 'головы', 'голов')} скота, одной недосчитаются к вечеру`, 'никто не видел, как она к вам пришла', 'пастух уже ищет её по лугам'],
  opts: [
    { id: 'a', label: 'Отвести хозяину', then: '{owner} будет благодарен.', do: [['trust', 'owner', 'hero', 0.06]], say: '{hero} {you?отводит|отводите} скотину {owner.dat}' },
    { id: 'b', label: 'Отвести и попросить меру зерна за постой', then: 'По обычаю можно. {owner} заплатит, но поморщится.', need: (S, c, sc) => S._a.get(sc.cast.owner).wealth >= 2,
      do: [['grain', 'owner', 'hero', 1], ['trust', 'owner', 'hero', -0.01]], say: '{hero} {you?возвращает|возвращаете} скотину {owner.dat} и {you?берёт|берёте} меру зерна за постой' },
    { id: 'c', label: 'Загнать в свой хлев и молчать', then: 'Будет ваша, если никто не узнает. Узнают — назовут вором.',
      do: [['herd', 'owner', 'hero', 1]],
      roll: { or: ['не заметят', 'заметят'], p: 0.5, win: [], winSay: 'Скотина {owner.gen} стоит теперь в {you?хлеву|вашем хлеву} {hero.gen|}. Никто не видел',
        lose: [['herd', 'hero', 'owner', 1], ['rep', 'hero', -0.05], ['trust', 'owner', 'hero', -0.15], ['bond', 'owner', 'hero', 'rival', '{hero?загнал|загнала|загнали} мою скотину в свой хлев', 0.5]],
        loseSay: 'Пастух находит скотину {owner.gen} в {you?хлеву|вашем хлеву} {hero.gen|}. К вечеру об этом знает вся деревня' } },
    { id: 'd', label: 'Не трогать: сама уйдёт', then: 'Скотина сама найдёт дорогу.', do: [], say: 'Скотина {owner.gen} уходит {you?со двора|с вашего двора} {hero.gen|} так же, как пришла' }
  ],
  def: 'd', days: 2
});

/* 8. Two neighbours feud, and one asks the hero to make peace between them */
sceneAdd({
  key: 'feud.mend', ambient: true, who: 'x', near: ['x', 'y'], cool: 720,
  when(S, a) {
    const g = a.group && S._g.get(a.group);
    if (!g || g.dead || !g.home || a.age < 25) return null;
    const ms = mirAdults(S, g, a);
    for (const x of ms.sort((p, q) => trustOf(S, q, a) - trustOf(S, p, a) || p.id - q.id)) {
      if (trustOf(S, x, a) < 0.15 && !kin(x, a)) continue;
      for (const id in x.bonds || {}) {
        const b = x.bonds[id], y = S._a.get(+id);
        if (!y || y === a || y.group !== g.id || mirBusy(S, y.id) || !(b[0] === 'enemy' || (b[0] === 'rival' && b[2] >= 0.35)) || trustOf(S, y, a) < -0.1) continue;
        if (homeWord(a, x) || homeWord(a, y) || String(b[3] || '').includes(a.name)) continue; // their quarrel is about the hero or his own house: nobody asks him to be the judge between
        const k = `mend:${Math.min(x.id, y.id)}:${Math.max(x.id, y.id)}`;
        if (echoMem(S, k)) continue;
        return { x: x.id, y: y.id, k, enemy: b[0] === 'enemy' ? 1 : 0, cause: b[3] || '', ev: b[5] || null };
      }
    }
    return null;
  },
  roles: { x: (S, c) => c.x, y: (S, c) => c.y },
  prep(S, c, sc, a) {
    S.scenes.mem[c.k] = 1; // one pair is brought to the hero once
    const x = S._a.get(c.x), y = S._a.get(c.y);
    c.cost = 2; c.costT = fmtM(c.cost);
    c.p = clamp(0.2 + 0.5 * (trustOf(S, x, a) + trustOf(S, y, a)) / 2 + 0.3 * (a.rep || 0) + (c.enemy ? 0 : 0.15) + (kin(x, a) || kin(y, a) ? 0.05 : 0), 0.1, 0.85);
  },
  title: '{x} и {y} в ссоре, и {x} просит вас их замирить',
  why: (S, c) => [c.cause ? `{x} говорит про {y.acc}: ${sceneQuote(c.cause)}` : 'старая обида', c.enemy ? 'вражда давняя, до крови недалеко' : 'пока только обида, но она растёт', 'замирять — значит самому встать между ними'],
  opts: [
    { id: 'a', label: 'Позвать обоих к своему столу ({=costT} зерна на угощение)', then: 'Удастся — оба будут вам обязаны. Нет — {y} обидится, что вы позвали.',
      need: (S, c, sc, a) => a.wealth >= c.cost + 1,
      do: [['spend', 'hero', '=cost']],
      roll: { p: (S, c) => c.p,
        win: [['mend', 'x', 'y', 'замирил {hero}'], ['bond', 'x', 'hero', 'debt', '{hero?замирил|замирила} меня с соседом', 0.35], ['bond', 'y', 'hero', 'debt', '{hero?замирил|замирила} меня с соседом', 0.35], ['rep', 'hero', 0.03]],
        winSay: '{x} и {y} пьют из одной чаши за {you?столом|вашим столом} {hero.gen|}: вражде конец', lose: [['trust', 'y', 'hero', -0.05]], loseSay: '{y} встаёт из-за {you?стола|вашего стола} {hero.gen|} посреди разговора. Мира не вышло' } },
    { id: 'b', label: 'Встать на сторону {x.gen}', then: '{x} будет за вас. {y} — против.',
      do: [['trust', 'x', 'hero', 0.08], ['trust', 'y', 'hero', -0.08], ['bond', 'y', 'hero', 'rival', '{hero?встал|встала} на сторону моего врага', 0.35]], say: '{hero} {you?встаёт|встаёте} на сторону {x.gen} в ссоре с {y.ins}' },
    { id: 'c', label: 'Не встревать: не ваше дело', then: 'Ссора пойдёт своим ходом.', do: [['trust', 'x', 'hero', -0.02]], say: '{hero} не {you?встревает|встреваете} в ссору {x.gen} и {y.gen}' }
  ],
  def: 'c', days: 3
});

/* 9. The hero is getting old: the children ask how he will divide what he has */
sceneAdd({
  key: 'kin.share', ambient: true, who: 'elder', near: ['elder'], p: 0.5, pKey: c => `${c.age5}`,
  when(S, a) {
    if (a.age < 50 || a.wealth < 8 || (S.oaths || []).some(o => o.k === 'testament' && o.st === 'open' && o.by === a.id)) return null;
    const age5 = `${a.id}:${Math.floor(a.age / 5)}`;
    if (echoMem(S, `share:${age5}`)) return null;
    const K = grownKids(S, a).filter(m => !mirBusy(S, m.id)).sort((x, y) => y.age - x.age || x.id - y.id), here = K.filter(m => m.group === a.group);
    if (K.length < 2 || !here.length) return null;
    // the eldest who lives near asks; the other is the one under the hero's roof, else a younger one near, else the eldest away
    const elder = here[0], rest = K.filter(m => m !== elder);
    const carer = rest.find(m => m.group === a.group && m.house && m.house === a.house) || rest.filter(m => m.group === a.group).pop() || rest[0];
    return { age5, elder: elder.id, carer: carer.id, n: K.length, kids: K.map(m => m.id) };
  },
  roles: { elder: (S, c) => c.elder, carer: (S, c) => c.carer },
  prep(S, c, sc, a) { S.scenes.mem[`share:${c.age5}`] = 1; c.have = fmtM(a.wealth); c.wit = c.kids.filter(id => S._a.has(id)).concat(a.spouse && S._a.has(a.spouse) ? [a.spouse] : []); c.lives = S._a.get(c.carer).house === a.house ? 1 : 0; },
  title: 'Дети спрашивают, как вы поделите своё добро',
  why: (S, c) => [`у вас ${c.have} запаса и ${c.n} ${pl(c.n, 'взрослый ребёнок', 'взрослых детей', 'взрослых детей')}`, 'по обычаю после смерти всё делят поровну', c.lives ? '{carer} живёт с вами и ходит за хозяйством' : S._a.get(c.carer).age < S._a.get(c.elder).age ? '{carer} — младше' : '{carer} — старше, но живёт своим домом'],
  opts: [
    { id: 'a', label: 'Объявить: большая часть — {elder.dat}', then: 'Слово при всей семье. {carer} может затаить обиду и на {elder.acc}, и на вас.',
      do: [['word', 'testament', 'hero', 'elder', { share: 0.6 }, null, '=wit'], ['trust', 'elder', 'hero', 0.06], ['trust', 'carer', 'hero', -0.06], ['bond', 'carer', 'elder', 'rival', '{hero?отец отдал|мать отдала} {elder.dat} моё', 0.3]],
      say: '{hero} при всей семье {you?завещает|завещаете} большую часть добра {elder.dat}' },
    { id: 'b', label: 'Объявить: большая часть — {carer.dat}', then: 'Слово при всей семье. {elder} сочтёт это обидой.',
      do: [['word', 'testament', 'hero', 'carer', { share: 0.6 }, null, '=wit'], ['trust', 'carer', 'hero', 0.08], ['trust', 'elder', 'hero', -0.06], ['bond', 'elder', 'carer', 'rival', '{hero?отец обошёл|мать обошла} меня ради {carer.gen}', 0.3]],
      say: '{hero} при всей семье {you?завещает|завещаете} большую часть добра {carer.dat}' },
    { id: 'c', label: 'Поровну, как велит обычай', then: 'Никого не обидите. Завещания не будет.',
      do: [['trust', 'elder', 'hero', 0.01], ['trust', 'carer', 'hero', 0.01]], say: '{hero} {you?говорит|говорите} детям: всё поровну, как велит обычай' }
  ],
  def: 'c', days: 3
});

/* 10. A dispute was judged in the village, and the one who lost asks the hero to stand by him */
sceneAdd({
  key: 'court.loser', ambient: true, who: 'loser', near: ['loser', 'winner'], cool: 180,
  when(S, a) {
    if (!a.group) return null;
    for (const e of S.events) {
      if (S.tick - e.t > 15) break;
      if (!e.court || !e.lose || (e.gs || [])[0] !== a.group || echoMem(S, `court:${e.id}`)) continue;
      const l = S._a.get(e.lose), w = S._a.get(e.who.find(id => id !== e.lose));
      if (!l || !w || l === a || w === a || l.group !== a.group || w.group !== a.group || mirBusy(S, l.id) || (trustOf(S, l, a) < 0.1 && !kin(l, a))) continue;
      const g = S._g.get(a.group), J = S._a.get(g.leader);
      return { ev: e.id, loser: l.id, winner: w.id, what: (COURT_KINDS[e.court] || {}).word || '', how: (COURT_KINDS[e.court] || { win: {} }).win[e.out] || '', judge: J && J !== l && J !== w && J !== a ? J.id : null, kinL: kin(l, a) ? 1 : 0, kinW: kin(w, a) ? 1 : 0 };
    }
    return null;
  },
  roles: { loser: (S, c) => c.loser, winner: (S, c) => c.winner },
  prep(S, c, sc, a) { S.scenes.mem[`court:${c.ev}`] = 1; c.help = clamp(Math.round(a.wealth * 0.1), 1, 3); c.helpT = fmtM(c.help); c.wit = mirWit(S, S._g.get(sc.g), a, [c.loser, c.winner]); c.judgeName = c.judge ? nameOf(S, c.judge) : ''; },
  title: '{loser} {loser?проиграл|проиграла} спор {=what} и просит вас заступиться',
  why: (S, c) => [`спорили {loser} и {winner}; решили: ${c.how}`, c.judgeName ? `судил ${c.judgeName}` : 'судили всем миром', c.kinL ? '{loser} — ваша родня' : '{loser} вам верит', c.kinW ? 'но и {winner} — ваша родня' : ''],
  opts: [
    { id: 'a', label: 'Сказать при всех, что рассудили неправо', then: (S, c) => `{loser} будет за вас горой. {winner}${c.judgeName ? ` и ${c.judgeName} это запомнят` : ' это запомнит'}.`,
      do: (S, c) => [['trust', 'loser', 'hero', 0.1], ['bond', 'loser', 'hero', 'debt', '{hero?встал|встала} за меня, когда я {loser?проиграл|проиграла} спор', 0.35], ['bond', 'winner', 'hero', 'rival', '{hero?оспорил|оспорила|оспорили} при всех мою правоту', 0.35], ['trustAll', '=wit', 'hero', c.kinL ? -0.01 : 0.01]]
        .concat(c.judge ? [['trustAll', [c.judge], 'hero', -0.06]] : []),
      say: '{hero} при всех {you?говорит|говорите}, что спор {loser.gen} и {winner.gen} рассудили неправо' },
    { id: 'b', label: 'Помочь {loser.dat} зерном: {=helpT}', then: 'Тихо и без ссоры. Спор этим не перерешить.', need: (S, c, sc, a) => a.wealth >= c.help + 1,
      do: [['grain', 'hero', 'loser', '=help'], ['trust', 'loser', 'hero', 0.06]], say: '{hero} {you?помогает|помогаете} {loser.dat} зерном после проигранного спора' },
    { id: 'c', label: 'Сказать {loser.dat}, что рассудили верно', then: '{loser} обидится. Соседи сочтут вас справедливым.',
      do: (S, c) => [['trust', 'loser', 'hero', -0.06], ['trust', 'winner', 'hero', 0.04], ['rep', 'hero', 0.01]].concat(c.judge ? [['trustAll', [c.judge], 'hero', 0.03]] : []),
      say: '{hero} {you?говорит|говорите} {loser.dat}: рассудили верно' },
    { id: 'd', label: 'Не встревать', then: '{loser} уйдёт без заступника.', do: [['trust', 'loser', 'hero', -0.02]], say: '{hero} не {you?встревает|встреваете} в спор {loser.gen} и {winner.gen}' }
  ],
  def: 'd', days: 3
});

/* 11. A villager died with nobody to inherit: the hero finds his hidden store, and nobody knows of it */
// what nobody inherits half goes to the common store and half is lost (60-step): that lost half is what is found here
sceneAdd({
  key: 'tempt.hoard', ambient: true, who: 'head', near: ['head'],
  when(S, a) {
    const D = S.scenes && S.scenes.mem.hoard;
    if (!D || S.tick - D.t > 20 || D.g !== a.group || echoMem(S, `hoard:${D.id}`)) return null;
    const g = S._g.get(D.g); if (!g || g.dead || !g.home || g.leader === a.id || !S._a.get(g.leader)) return null;
    const poor = mirAdults(S, g, a).filter(m => m.id !== g.leader && m.wealth < 2).sort((x, y) => x.wealth - y.wealth || x.id - y.id)[0];
    return { dead: D.id, deadName: D.name, deadGen: D.gen, deadWho: D.f ? 'покойной' : 'покойного', v: D.v, vT: fmtM(D.v), g: g.id, gname: g.name, poor: poor ? poor.id : null, ev: D.ev };
  },
  roles: { head: (S, c) => S._g.get(c.g).leader, poor: (S, c) => c.poor || S._g.get(c.g).leader },
  prep(S, c, sc, a) { S.scenes.mem[`hoard:${c.dead}`] = 1; c.hasPoor = c.poor && c.poor !== sc.cast.head ? 1 : 0; },
  title: 'В избе {=deadWho} {=deadGen} вы нашли закром, о котором никто не знал',
  why: (S, c) => [`наследников у ${c.deadGen} не осталось: что было на виду, отдали в общий амбар`, `под полом — ещё ${c.vT} зерна`, 'никто не видел, как вы его нашли'],
  opts: [
    { id: 'a', label: 'Отнести в общий амбар', then: '{head} узнает, что вы честны и в том, чего никто не видел.',
      do: [['find', 'hero', '=v'], ['store', 'hero', '=v'], ['trust', 'head', 'hero', 0.06], ['rep', 'hero', 0.02]], say: '{hero} {you?отдаёт|отдаёте} в общий амбар найденный закром {=deadWho} {=deadGen}: {=vT} зерна' },
    { id: 'b', label: 'Отдать {poor.dat}: у {poor?него|неё} пусто', then: 'Зерно пойдёт тому, кому нужнее. В амбар не попадёт.', need: (S, c) => c.hasPoor,
      do: [['find', 'hero', '=v'], ['grain', 'hero', 'poor', '=v'], ['trust', 'poor', 'hero', 0.12], ['bond', 'poor', 'hero', 'debt', '{hero?отдал|отдала} мне закром покойного', 0.4]], say: '{hero} {you?отдаёт|отдаёте} найденное зерно {poor.dat}' },
    { id: 'c', label: 'Забрать себе и молчать', then: 'Своё станет больше. Узнают — скажут, что вы обобрали мёртвого.',
      do: [['find', 'hero', '=v']],
      roll: { or: ['не заметят', 'заметят'], p: 0.65, win: [], winSay: 'Закром {=deadWho} {=deadGen} тихо перекочевал в {you?закрома|ваши закрома} {hero.gen|}',
        lose: [['store', 'hero', '=v'], ['rep', 'hero', -0.06], ['trust', 'head', 'hero', -0.12], ['bond', 'head', 'hero', 'rival', '{hero?обобрал|обобрала|обобрали} покойного', 0.4]],
        loseSay: 'Соседи видели, как {hero} носил{hero?|а|и} мешки из избы {=deadWho}. {head} велит вернуть всё в общий амбар' } },
    { id: 'd', label: 'Сказать {head.dat} и пусть решает', then: '{head} решит {head?сам|сама}. Зерно уйдёт в общий амбар.', do: [['find', 'hero', '=v'], ['store', 'hero', '=v'], ['trust', 'head', 'hero', 0.03]],
      say: '{hero} {you?рассказывает|рассказываете} {head.dat} о закроме {=deadWho}, и зерно уходит в общий амбар' }
  ],
  def: 'd', days: 3
});
