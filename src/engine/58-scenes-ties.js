/* ---------- Ш5, вторая партия: «узы» — words that pass through a wedding, a death and the village's need ---------- */
// The feast is one place where a word is given; these scenes are the others, each grown from what the world holds:
// - a wedding of the hero's own kin: the table waits for his gift — grain now, or his word of grain by the harvest;
// - the village's store is thin after the harvest: the head calls the yards, and a vow made at the gathering is a vow
//   into the register like a vow at a feast (what.at = 'gather');
// - a villager owes the hero grain by a word and his term is near with his store empty: he comes to ask;
// - a debtor dies: his word passed to his heir (58-oaths, oathsOnDeath), who comes after the wake;
// - the hero dies: his heir took up his words (oathsHeroHeir), and the one they were given to comes to the heir.
// So a word outlives the one who gave it (the author's demand: words that pass by inheritance), and each scene only
// reads the register and the world: who is alive, who is in the village, what is in the store.
const TIES_NEAR = 30;   // a word passed at a death is brought up within this many days

// the wedding at which the hero is a guest is of his own kin: his child, sibling or grandchild — not his own
function tiesWedKin(S, a, F) {
  if (!F || F.kind !== 'wedding' || !F.pair || F.pair.includes(a.id)) return null;
  for (const id of F.pair) {
    const m = S._a.get(id); if (!m) continue;
    // a grandchild, or a child of a brother or sister
    const up = [m.mother, m.father].map(p => p && S._a.get(p)).filter(Boolean);
    if (kin(a, m) || up.some(p => p.mother === a.id || p.father === a.id || kin(a, p) && p.id !== a.spouse)) return m.id;
  }
  return null;
}
const tiesOther = (S, F, young) => F.pair.find(id => id !== young && S._a.has(id)) || null;
// the other side's elder at the table: a parent of the other spouse, else the other spouse himself
function tiesInLaw(S, F, other) {
  const o = S._a.get(other); if (!o) return null;
  const p = [o.father, o.mother].map(id => id && S._a.get(id)).find(m => m && F.guests.includes(m.id));
  return p ? p.id : o.id;
}
// the next harvest's end from now, at least half a year off
function tiesHarvest(S) { const y = Math.floor(S.tick / 360) * 360 + HARVEST_END; let t = y > S.tick ? y : y + 360; if (t - S.tick < 180) t += 360; return t - S.tick; }
// the mouths a grown man or woman feeds: self, the spouse, the small children
const tiesMouths = (S, m) => 1 + (m.spouse && S._a.has(m.spouse) ? 1 : 0) + kidsOf(S, m);
const grainTo = (S, id) => (S.oaths || []).filter(o => o.k === 'grain' && o.to === id && o.st === 'open');
const lastPass = (o, side) => { const w = (o.was || []).filter(x => x[0] === side); return w.length ? w[w.length - 1] : null; };
const wordCtx = (S, o) => ({ word: o.id, wordText: oathText(S, o), wv: o.what.v || 0, v: fmtM(o.what.v || 0), due: dateTo(o.due, S.climate), ev: o.endEv || o.ev,
  wits: o.wit.filter(id => S._a.has(id)), witNames: o.wit.map(id => S._a.get(id)).filter(Boolean).map(m => m.name).slice(0, 3).join(', ') });
const wordOpen = (S, c) => { const o = oathById(S, c.word); return !o ? 'слова нет' : o.st !== 'open' ? `слово уже ${OATH_ST[o.st]}` : ''; };

/* 1. A wedding of his kin: what will he give the young? */
sceneAdd({
  key: 'ties.wedding', who: 'inlaw', near: ['young'],
  when(S, a) {
    const F = S.hero.feast;
    if (!F || S.tick - F.t > 1 || a.group !== F.g || a.wealth < 3 || echoMem(S, `wed:${F.g}:${F.t}`)) return null;
    const y = tiesWedKin(S, a, F), other = y && tiesOther(S, F, y);
    if (!y || !other) return null;
    const g = S._g.get(F.g);
    return { g: F.g, t: F.t, young: y, other, inlaw: tiesInLaw(S, F, other), guests: F.guests.filter(id => S._a.has(id) && id !== a.id), gname: g ? g.name : '', ev: F.ev };
  },
  roles: { young: (S, c) => c.young, other: (S, c) => c.other, inlaw: (S, c) => c.inlaw },
  place: (S, c) => c.g,
  prep(S, c, sc, a) {
    S.scenes.mem[`wed:${c.g}:${c.t}`] = 1;
    c.gn = clamp(Math.round(a.wealth * 0.2), 1, 8); c.wn = clamp(Math.round(a.wealth * 0.4) + 1, 2, 16);
    c.gnT = fmtM(c.gn); c.wnT = fmtM(c.wn); c.have = fmtM(a.wealth); c.harvest = tiesHarvest(S); c.at = dateTo(S.tick + c.harvest, S.climate);
    c.wit = c.guests.map(id => S._a.get(id)).filter(m => m && m.age >= 25).sort((x, y) => (y.status || 0) - (x.status || 0) || x.id - y.id).slice(0, 4).map(m => m.id);
    c.rich = a.wealth >= 12 ? 1 : 0;
  },
  title: 'Свадьба {young.gen} и {other.gen}: гости ждут, чем вы одарите молодых',
  why: (S, c) => [`у вас ${c.have}`, '{inlaw} сидит напротив и смотрит, чего стоит родня {other.gen}', 'дар на свадьбе помнят долго: и щедрый, и скупой'],
  opts: [
    { id: 'a', label: 'Отдать молодым {=gnT} зерна сразу', then: 'Молодым легче начать. Родня {other.gen} увидит, что вы не скупы.',
      do: [['grain', 'hero', 'young', '=gn'], ['trust', 'young', 'hero', 0.06], ['trust', 'inlaw', 'hero', 0.05], ['trustAll', '=wit', 'hero', 0.01]],
      say: '{hero} {you?дарит|дарите} молодым {=gnT} зерна на свадьбе {young.gen} и {other.gen}' },
    { id: 'b', label: 'Дать при гостях слово: {=wnT} зерна к жатве', then: 'Вдвое щедрее, но слово при свидетелях. Не отдадите к сроку — запомнят все.',
      do: [['oathGrain', 'hero', 'young', '=wn', '=harvest', '=wit'], ['trust', 'young', 'hero', 0.08], ['trust', 'inlaw', 'hero', 0.07]],
      say: '{hero} при гостях {you?обещает|обещаете} молодым {=wnT} зерна к жатве, до {=at}' },
    { id: 'c', label: 'Подарить по обычаю: рушник да ложки', then: (S, c) => c.rich ? 'Закрома у вас полные, и гости это знают.' : 'Скромно, но по обычаю. Никто не осудит.',
      do: (S, c) => c.rich ? [['trust', 'inlaw', 'hero', -0.04], ['rep', 'hero', -0.01]] : [],
      say: (S, c) => c.rich ? '{hero} {you?дарит|дарите} молодым рушник да ложки, и {inlaw} переглядывается с соседями: у такого-то хозяина' : '{hero} {you?дарит|дарите} молодым рушник да ложки, как велит обычай' }
  ],
  def: 'c', days: 2
});

/* 2. The village's store is thin before the winter: the head calls the yards */
sceneAdd({
  key: 'ties.store', who: 'head', near: ['head'], p: 0.7, pKey: c => `${c.g}:${c.y}`,
  when(S, a) {
    const d = S.tick % 360, g = a.group && S._g.get(a.group);
    if (d < HARVEST_END + 10 || d > HARVEST_END + 25 || !g || g.dead || !g.home || g.leader === a.id || !S._a.get(g.leader)) return null;
    const y = Math.floor(S.tick / 360), n = g.members.length, M = sceneState(S).mem, k = `storeY:${g.id}`, last = M[k];
    if (d === HARVEST_END + 10) M[k] = [y, Math.round(g.treasury * 10) / 10]; // the store after this harvest, for the next year's gathering
    const fell = last && last[0] === y - 1 && g.treasury < last[1] * 0.67;
    if (a.wealth < 4 || !(fell || g.treasury < n * 4) || echoMem(S, `store:${g.id}:${y}`)) return null;
    return { g: g.id, y, n, store: fmtM(Math.max(0, g.treasury)), gname: g.name, was: fell ? fmtM(last[1]) : '' };
  },
  roles: { head: (S, c) => S._g.get(c.g).leader },
  prep(S, c, sc, a) {
    S.scenes.mem[`store:${c.g}:${c.y}`] = 1;
    const g = S._g.get(c.g);
    c.vn = clamp(Math.round(a.wealth * 0.3), 2, 12); c.gn = clamp(Math.round(a.wealth * 0.12), 1, 5); c.vnT = fmtM(c.vn); c.gnT = fmtM(c.gn); c.have = fmtM(a.wealth);
    c.wit = g.members.map(id => S._a.get(id)).filter(m => m && m.age >= 20 && m.id !== a.id && m.id !== g.leader).sort((x, y) => (y.status || 0) - (x.status || 0) || x.id - y.id).slice(0, 6).map(m => m.id);
    c.rich = a.wealth >= 10 ? 1 : 0; // enough till the next harvest (the vow is a rounded share of the same store: measured by it, 11.2 was rich and 11.9 poor)
  },
  title: 'Сход в «{=gname}»: общий амбар тощ, а зима впереди',
  why: (S, c) => [`в общем амбаре ${c.store} на ${c.n} едоков${c.was ? `, а год назад было ${c.was}` : ''}`, '{head} просит каждый двор дать, что может, до весны', `у вас ${c.have}`],
  opts: [
    { id: 'a', label: 'Дать обет при всех: {=vnT} зерна в амбар до весны', then: 'Сход запомнит. Внесёте — спасибо от всех, не внесёте — позор при всех.',
      do: [['vow', 'hero', 'head', { do: 'grain', v: '=vn', at: 'gather' }, 150], ['trust', 'head', 'hero', 0.05]],
      say: '{hero} на сходе {you?обещает|обещаете} внести в общий амбар {=vnT} зерна до весны' },
    { id: 'b', label: 'Отсыпать {=gnT} сразу', then: 'Меньше, зато без слова и сразу в амбар.',
      do: [['store', 'hero', '=gn'], ['trust', 'head', 'hero', 0.04], ['trustAll', '=wit', 'hero', 0.02], ['rep', 'hero', 0.01]],
      say: '{hero} сразу {you?отсыпает|отсыпаете} в общий амбар {=gnT} зерна' },
    { id: 'c', label: 'Сказать, что своим детям нужнее', then: (S, c) => c.rich ? 'Люди знают ваши закрома: так говорить — нажить пересуды.' : 'Правда: до новой жатвы вам самим едва хватит.',
      do: (S, c) => c.rich ? [['trust', 'head', 'hero', -0.05], ['trustAll', '=wit', 'hero', -0.02], ['rep', 'hero', -0.02]] : [],
      say: (S, c) => c.rich ? '{hero} на сходе не {you?даёт|даёте} ничего, и по деревне идут пересуды о полных закромах' : '{hero} на сходе {you?говорит|говорите}, что своим детям хлеба едва хватает' }
  ],
  def: 'c', days: 3
});

/* 3. A villager who owes him grain by a word: the term is near, and what he has is not enough (he who has it pays on the day) */
sceneAdd({
  key: 'ties.late', who: 'debtor', near: ['debtor'],
  when(S, a) {
    for (const o of grainTo(S, a.id)) {
      const d = S._a.get(o.by), left = o.due - S.tick;
      if (!d || d.group !== a.group || left < 5 || left > 30 || S.tick - o.t < 20 || d.wealth >= o.what.v + 0.5 || echoMem(S, `late:${o.id}:${o.late || 0}`)) continue;
      return Object.assign(wordCtx(S, o), { debtor: d.id, dh: fmtM(Math.max(0, d.wealth)), left: `${left} ${pl(left, 'день', 'дня', 'дней')}`, take: Math.round(Math.max(0, Math.min(o.what.v, d.wealth - 0.5)) * 10) / 10 });
    }
    return null;
  },
  roles: { debtor: (S, c) => c.debtor },
  need: (S, c) => wordOpen(S, c),
  prep(S, c) { const o = oathById(S, c.word); S.scenes.mem[`late:${o.id}:${o.late || 0}`] = 1; c.takeT = fmtM(c.take); },
  title: '{debtor} просит подождать с долгом',
  why: (S, c) => [`слово {debtor.gen}: ${c.wordText}`, `до срока ${c.left}, у {debtor.gen} ${c.dh}`, c.wits.length ? `свидетели: ${c.witNames}` : 'дано с глазу на глаз'],
  opts: [
    { id: 'a', label: 'Подождать до следующей жатвы', then: '{debtor} будет {debtor?должен|должна} по-прежнему, но выдохнет.',
      do: [['oathDue', '=word', 180], ['trust', 'debtor', 'hero', 0.06]], say: '{hero} {you?даёт|даёте} {debtor.dat} отсрочку по долгу' },
    { id: 'b', label: 'Простить долг', then: 'Зерна не вернёте. {debtor} этого не забудет, и деревня тоже.',
      do: [['oathEnd', '=word', 'freed', '{hero} {hero?простил|простила|простили} долг'], ['trust', 'debtor', 'hero', 0.15], ['bond', 'debtor', 'hero', 'debt', '{hero?простил|простила|простили} долг, когда нечем было отдать', 0.5], ['rep', 'hero', 0.02]],
      say: '{hero} {you?прощает|прощаете} {debtor.dat} долг: {=v} зерна' },
    { id: 'c', label: 'Взять, что есть ({=takeT}), остальное — до жатвы', then: 'Своё вернёте частью сейчас. {debtor} останется почти ни с чем.',
      need: (S, c) => c.take >= 0.5,
      do: [['oathPay', '=word', '=take'], ['oathDue', '=word', 180], ['trust', 'debtor', 'hero', -0.03]], say: '{hero} {you?забирает|забираете} у {debtor.gen} в счёт долга {=takeT} зерна, остальное {you?ждёт|ждёте} до жатвы' },
    { id: 'd', label: 'Ждать срока, как уговорились', then: 'Слово есть слово. Не отдаст — нарушит его сам.',
      do: [], say: '{hero} {you?отвечает|отвечаете} {debtor.dat}: слово есть слово' }
  ],
  def: 'd', days: 3
});

/* 4. A debtor died: his heir comes after the wake */
sceneAdd({
  key: 'ties.wake', who: 'heir', near: ['heir'],
  when(S, a) {
    for (const o of grainTo(S, a.id)) {
      const p = lastPass(o, 'by'), h = S._a.get(o.by);
      if (!p || S.tick - p[2] > TIES_NEAR || !h || h.group !== a.group || echoMem(S, `wake:${o.id}`)) continue;
      const dead = personOf(S, p[1]);
      return Object.assign(wordCtx(S, o), { heir: h.id, deadName: dead ? dead.name : 'покойный', deadGen: dead ? nameCase(dead, 'genitive') : 'покойного',
        deadWas: dead && dead.sex === 'f' ? 'была должна' : 'был должен', hh: fmtM(Math.max(0, h.wealth)), half: Math.round(o.what.v / 2 * 10) / 10 });
    }
    return null;
  },
  roles: { heir: (S, c) => c.heir },
  need: (S, c) => wordOpen(S, c),
  prep(S, c) { S.scenes.mem[`wake:${c.word}`] = 1; c.halfT = fmtM(c.half); },
  title: '{heir} после тризны: «{=deadName} {=deadWas} вам»',
  why: (S, c) => [`слово ${c.deadGen} перешло к {heir.dat}: ${c.wordText}`, `у {heir.gen} ${c.hh}`, c.wits.length ? `свидетели: ${c.witNames}` : 'свидетелей не было'],
  opts: [
    { id: 'a', label: 'Простить долг в память о покойном', then: 'Зерна не будет. {heir} запомнит, как вы обошлись с семьёй.',
      do: [['oathEnd', '=word', 'freed', 'долг прощён в память о покойном'], ['trust', 'heir', 'hero', 0.2], ['bond', 'heir', 'hero', 'debt', '{hero?простил|простила|простили} долг покойного', 0.5], ['rep', 'hero', 0.02]],
      say: '{hero} {you?прощает|прощаете} {heir.dat} долг {=deadGen}' },
    { id: 'b', label: 'Взять половину ({=halfT}), остальное простить', then: 'Честно для обоих. Если у {heir.gen} есть зерно.',
      need: (S, c, sc) => S._a.get(sc.cast.heir).wealth >= c.half + 1,
      do: [['oathPay', '=word', '=half'], ['oathEnd', '=word', 'freed', 'половину отдали, половину простили'], ['trust', 'heir', 'hero', 0.06]],
      say: '{hero} {you?берёт|берёте} у {heir.gen} половину долга {=deadGen}, а остальное {you?прощает|прощаете}' },
    { id: 'c', label: 'Ждать срока: долг перешёл к наследнику', then: 'Так по обычаю. {heir} будет {heir?должен|должна} вместо покойного.',
      do: [['trust', 'heir', 'hero', -0.02]], say: '{hero} {you?напоминает|напоминаете} {heir.dat}: долг {=deadGen} теперь на {heir?нём|ней}' },
    { id: 'd', label: 'Потребовать всё сейчас, при родне', then: 'Своё вернёте. Но требовать долг на тризне — это запомнят.',
      need: (S, c, sc) => S._a.get(sc.cast.heir).wealth >= 1,
      do: [['oathPay', '=word', 'all'], ['trust', 'heir', 'hero', -0.12], ['bond', 'heir', 'hero', 'rival', '{hero?требовал|требовала|требовали} долг на тризне', 0.4], ['rep', 'hero', -0.02]],
      say: '{hero} {you?требует|требуете} с {heir.gen} долг {=deadGen} прямо после тризны' }
  ],
  def: 'c', days: 3
});

/* 5. The hero died: the one his word was given to comes to his heir */
sceneAdd({
  key: 'ties.heir', who: 'creditor', near: ['creditor'],
  when(S, a) {
    for (const o of (S.oaths || []).filter(x => x.k === 'grain' && x.by === a.id && x.st === 'open')) {
      const p = lastPass(o, 'by'), cr = S._a.get(o.to);
      if (!p || S.tick - p[2] > TIES_NEAR || !cr || cr.group !== a.group || echoMem(S, `heir:${o.id}`)) continue;
      const dead = personOf(S, p[1]);
      return Object.assign(wordCtx(S, o), { creditor: cr.id, deadName: dead ? dead.name : 'покойный', deadA: dead && dead.sex === 'f' ? 'а' : '', have: fmtM(Math.max(0, a.wealth)) });
    }
    return null;
  },
  roles: { creditor: (S, c) => c.creditor },
  need: (S, c) => wordOpen(S, c),
  prep(S, c) { S.scenes.mem[`heir:${c.word}`] = 1; },
  title: '{creditor} приходит: «{=deadName} обещал{=deadA} мне зерна»',
  why: (S, c) => [`слово перешло к вам: ${c.wordText}`, c.wits.length ? `свидетели живы: ${c.witNames}` : 'свидетелей нет: слово против слова', `у вас ${c.have}`],
  opts: [
    { id: 'a', label: 'Отдать сейчас всё обещанное', then: 'Слово покойного сдержано. О вашем роде скажут доброе.',
      need: (S, c, sc, a) => a.wealth >= c.wv,
      do: [['oathPay', '=word', 'all'], ['trust', 'creditor', 'hero', 0.05], ['rep', 'hero', 0.02]], say: '{hero} {you?отдаёт|отдаёте} {creditor.dat} всё, что обещал{=deadA} {=deadName}' },
    { id: 'b', label: 'Признать слово и отдать в срок', then: 'Слово остаётся за вами, срок прежний.',
      do: [['trust', 'creditor', 'hero', 0.04]], say: '{hero} {you?признаёт|признаёте} слово {=deadName} и {you?обещает|обещаете} отдать в срок' },
    { id: 'c', label: 'Сказать, что ничего об этом не знаете', then: (S, c) => c.wits.length ? 'Свидетели живы. Отпираться при них — нарушить слово рода.' : 'Свидетелей нет. Может, и сойдёт, но {creditor} не простит.',
      do: (S, c) => c.wits.length ? [['oathEnd', '=word', 'broken', 'наследник отпёрся от слова при живых свидетелях']] : [],
      roll: { p: (S, c) => c.wits.length ? 0 : 0.6,
        win: [['oathEnd', '=word', 'void', 'наследник не признал слова, а свидетелей не было'], ['bond', 'creditor', 'hero', 'rival', '{hero?отпёрся|отпёрлась|отпёрлись} от отцова слова', 0.4], ['trust', 'creditor', 'hero', -0.15]],
        winSay: '{hero} не {you?признаёт|признаёте} слова {=deadName}; свидетелей нет, и {creditor} уходит ни с чем, но с обидой',
        lose: [['oathEnd', '=word', 'broken', 'наследник отпёрся от слова, но ему не поверили']], loseSay: '{hero} {you?отпирается|отпираетесь} от слова {=deadName}, но ему не верят: люди помнят, что было обещано' } }
  ],
  def: 'b', days: 3
});

/* 6. In spring a neighbour who trusts him asks for grain till the harvest, on his word (no pledge: that is a ряд) */
sceneAdd({
  key: 'ties.borrow', who: 'borrower', near: ['borrower'], cool: 540, p: 0.5, pKey: c => `${c.borrower}:${c.y}`,
  when(S, a) {
    const d = S.tick % 360, y = Math.floor(S.tick / 360), g = a.group && S._g.get(a.group);
    if (d < 120 || d > 240 || !g || a.wealth < 8) return null;
    const B = g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.age >= 20 && m.age < 65 && m.wealth < tiesMouths(S, m) * 1.5 && m.wealth > -4 && a.wealth >= m.wealth * 2 + 6 && bondW(m, a) >= 0
      && (kin(m, a) || trustOf(S, m, a) >= 0.25) && !grainTo(S, a.id).some(o => o.by === m.id) && !echoMem(S, `borrow:${m.id}:${y}`) && !echoMem(S, `borrow:${m.id}:${y - 1}`))
      .sort((x, z) => trustOf(S, z, a) - trustOf(S, x, a) || x.id - z.id)[0];
    const fed = g.treasury > g.members.length * 3; // nobody starves while the common store feeds those who have nothing
    return B ? { borrower: B.id, y, bh: fmtM(Math.max(0, B.wealth)), mouths: tiesMouths(S, B), fed: fed ? 1 : 0, barnG: g.granary ? 'амбара' : 'запаса', barnP: g.granary ? 'амбаре' : 'запасе', bt: fmtM(Math.round(g.treasury)), chief: g.leader === a.id ? 1 : 0, all: g.members.filter(id => id !== a.id && id !== B.id && (S._a.get(id) || {}).age >= 16) } : null;
  },
  roles: { borrower: (S, c) => c.borrower },
  prep(S, c, sc, a) {
    S.scenes.mem[`borrow:${c.borrower}:${c.y}`] = 1;
    c.bn = clamp(Math.round(a.wealth * 0.2), 2, 8); c.bnT = fmtM(c.bn); c.half = Math.round(c.bn / 2 * 10) / 10; c.halfT = fmtM(c.half);
    c.due = tiesHarvest(S) - 150 > 30 ? tiesHarvest(S) - 150 : tiesHarvest(S); c.at = dateTo(S.tick + c.due, S.climate); c.have = fmtM(a.wealth); c.poor = a.wealth < tiesMouths(S, a) * 5 ? 1 : 0;
  },
  title: '{borrower} просит у вас зерна до жатвы',
  why: (S, c) => [`у {borrower.gen} ${c.bh} на ${c.mouths} ${pl(c.mouths, 'рот', 'рта', 'ртов')}, до нового хлеба далеко`, c.fed && c.chief ? `в общем ${c.barnP} ${c.bt}, ключ у вас` : '', `просит ${c.bnT} на слово, без заклада: вернуть до ${c.at}`, `у вас ${c.have}`],
  opts: [
    { id: 'a', label: 'Дать {=bnT} на слово до жатвы', then: 'Вернёт, если будет урожай. Не вернёт — слово нарушит {borrower?он|она}.',
      do: [['grain', 'hero', 'borrower', '=bn'], ['oathGrain', 'borrower', 'hero', '=bn', '=due'], ['trust', 'borrower', 'hero', 0.05]],
      say: '{hero} {you?даёт|даёте} {borrower.dat} {=bnT} зерна до жатвы на слово' },
    { id: 'b', label: 'Дать {=halfT} даром', then: 'Меньше, но без долга. Такое помнят.',
      do: [['grain', 'hero', 'borrower', '=half'], ['trust', 'borrower', 'hero', 0.1], ['bond', 'borrower', 'hero', 'debt', '{hero?дал|дала|дали} зерна даром в трудную весну', 0.4]],
      say: '{hero} {you?даёт|даёте} {borrower.dat} {=halfT} зерна даром' },
    { id: 'd', label: 'Дать {=bnT} из общего {=barnG}', then: 'Ваш запас цел, и возвращать нечего. Но зерно это общее, и соседи всё видят.', need: (S, c) => c.fed && c.chief,
      do: [['barn', 'gift'], ['trust', 'borrower', 'hero', 0.08], ['trustAll', '=all', 'hero', -0.03]],
      say: '{hero} {you?отсыпает|отсыпаете} {borrower.dat} {=bnT} из общего {=barnG}. К вечеру об этом знают все' },
    { id: 'c', label: (S, c) => c.poor ? 'Отказать: самим едва хватает' : 'Отказать', then: '{borrower} запомнит отказ.',
      do: [['trust', 'borrower', 'hero', -0.05]], say: '{hero} {you?отказывает|отказываете} {borrower.dat}' }
  ],
  def: 'c', days: 3
});
