/* ---------- Ш5, первый фрагмент: «эхо пира» — what was said at the table comes back (кампания v2) ---------- */
// The slice of 8–12 scenes the author asked to see whole before the rest. Every scene grows out of what the world now
// holds after a feast (58-scenes-feast): a vow in the register of words, its witnesses, the boaster's own vow, a grudge
// from a mocking at the table, the hero's store against what he promised. Nothing here is scripted in a line: which
// scene comes, and when, follows from the world — whether the grain is there, who is alive, who is in the village, whether
// the term ran out. The ends differ: a vow kept and honoured, kept on borrowed grain (and then the hero owes a word of
// his own), broken and answered for; the boaster saved by the hero's loan, shamed by his word or defended by it; a grudge
// healed over a cup or left to fester.
// One scene a vow at each point of its life (scenes.mem), SCENE_GAP between any two (58-scene), the die of drama only.
const ECHO_NEAR = 20;           // a scene about an ended vow comes within this many days of its end
const vowsBy = (S, id) => (S.oaths || []).filter(o => o.k === 'vow' && o.by === id && !o.what.at); // vows said at a feast
const echoMem = (S, k) => !!(S.scenes && S.scenes.mem[k]);
const echoShort = (a, o) => Math.max(0, Math.round((o.what.v - Math.max(0, a.wealth)) * 10) / 10);
// the house ate since the question was asked: the lender gives what is short today, and the debt grows by as much
function echoTop(S, c, a) {
  const o = oathById(S, c.vow), now = o ? Math.ceil((o.what.v - a.wealth + 0.05) * 10) / 10 : 0;
  if (now > c.shortN) { c.shortN = now; c.backN = Math.round(now * 1.3 * 10) / 10; c.back = fmtM(c.backN); }
  return [];
}
// the one at home who will ask the hero what he did: the spouse, else a parent, else a grown sibling — in his village
function echoKin(S, a) {
  const live = id => { const m = id && S._a.get(id); return m && m.group === a.group && m.age >= 16 ? m : null; };
  const sp = live(a.spouse); if (sp) return sp.id;
  const pa = live(a.mother) || live(a.father); if (pa) return pa.id;
  const sib = S.agents.filter(m => m !== a && m.group === a.group && m.age >= 16 && ((a.mother && m.mother === a.mother) || (a.father && m.father === a.father))).sort((x, y) => y.age - x.age || x.id - y.id)[0];
  return sib ? sib.id : null;
}
// the context every vow scene shares
function echoVow(S, a, o) {
  const g = S._g.get(o.what.g);
  return { vow: o.id, vowText: oathText(S, o), grain: o.what.do === 'grain' ? 1 : 0, lack: vowLack(o), vn: o.what.v || 0, v: o.what.v ? fmtM(o.what.v) : '',
    have: fmtM(Math.max(0, a.wealth)), shortN: o.what.do === 'grain' ? echoShort(a, o) : 0, gname: g ? g.name : '', due: dateTo(o.due, S.climate), ev: o.ev,
    witNames: o.wit.map(id => S._a.get(id)).filter(Boolean).map(m => m.name).slice(0, 4).join(', ') };
}
const echoOpen = (S, c, sc, a) => { const o = oathById(S, c.vow); return !o ? 'обета нет' : o.st !== 'open' ? `обет уже ${OATH_ST[o.st]}` : ''; };
const trustOf = (S, a, b) => (a && a.trust ? a.trust[b.id] || 0 : 0);

/* 1. The morning after: the one at home asks why he vowed */
sceneAdd({
  key: 'echo.morning', who: 'kin', near: ['kin'], follow: true, p: 0.5, pKey: c => c.vow,
  when(S, a) {
    for (const o of vowsBy(S, a.id)) if (o.st === 'open' && S.tick - o.t <= 3 && !echoMem(S, `morning:${o.id}`)) { const k = echoKin(S, a); if (k) return echoVow(S, a, o); }
    return null;
  },
  roles: { kin: (S, c) => echoKin(S, S._a.get(S.hero.id)) },
  need: echoOpen,
  prep(S, c) { S.scenes.mem[`morning:${c.vow}`] = 1; },
  title: '{kin} не {kin?спал|спала}: ждал{kin?|а} вас с пира',
  why: (S, c) => [`вчера при всех вы обещали ${c.vowText}`, c.grain ? `у вас ${c.have}${c.shortN ? `, до обещанного не хватает ${fmtM(c.shortN)}` : ', зерна хватает'}` : c.lack,
    'обет слышали свидетели: забрать его назад — опозориться'],
  opts: [
    { id: 'a', label: 'Признаться: {hero?обещал|обещала|обещали} сгоряча', then: 'Честность дома ценят. Обет остаётся обетом.',
      do: [['trust', 'kin', 'hero', 0.04]], say: '{hero} {you?признаётся|признаётесь} {kin.dat}, что обет на пиру дан сгоряча' },
    { id: 'b', label: 'Просить {kin.acc} помочь зерном', then: 'Родня выручит, но запомнит, что пришлось выручать.',
      need: (S, c, sc) => c.grain && c.shortN > 0 && S._a.get(sc.cast.kin).wealth >= 1,
      do: [['grain', 'kin', 'hero', '=shortN'], ['trust', 'kin', 'hero', -0.04]],
      say: (S, c) => `{kin} отдаёт {hero.dat} ${fmtM(c.given || 0)} зерна на обет` },
    { id: 'c', label: 'Сказать, что всё продумано', then: 'Если зерна и правда хватает — так и есть. Если нет, {kin} это видит.',
      do: [['mem', 'echo.calm:{=vow}', 1]],
      roll: { p: (S, c) => c.grain && c.shortN > 0 ? 0.2 : 0.85, win: [], winSay: '{kin} {kin?верит|верит}, что обет {you?по силам|вам по силам} {hero.dat|}',
        lose: [['trust', 'kin', 'hero', -0.03]], loseSay: '{kin} не {kin?верит|верит} {hero.dat}: закрома-то видны' } }
  ],
  def: 'c', days: 3
});

/* 2. A witness asks before people whether the vow holds */
sceneAdd({
  key: 'echo.doubt', who: 'wit', near: ['wit'], p: 0.6, pKey: c => c.vow,
  when(S, a) {
    for (const o of vowsBy(S, a.id)) {
      if (o.st !== 'open' || echoMem(S, `doubt:${o.id}`)) continue;
      const f = (S.tick - o.t) / Math.max(1, o.due - o.t);
      if (f < 0.4 || f > 0.8) continue;
      const W = o.wit.filter(id => { const m = S._a.get(id); return m && m.group === a.group; });
      if (W.length) return Object.assign(echoVow(S, a, o), { wits: W });
    }
    return null;
  },
  roles: { wit: (S, c) => c.wits },
  need: echoOpen,
  prep(S, c) { S.scenes.mem[`doubt:${c.vow}`] = 1; },
  title: '{wit} при людях спрашивает, помните ли вы свой обет',
  why: (S, c) => [`на пиру вы обещали ${c.vowText}`, c.grain ? `у вас ${c.have}` : c.lack, 'на пиру {wit} сидел{wit?|а} за тем же столом'],
  opts: [
    { id: 'a', label: 'Внести обещанное сейчас, при всех', then: 'Обет будет сдержан раньше срока.',
      need: (S, c, sc, a) => c.grain && a.wealth >= c.vn,
      do: [['vowPay', '=vow'], ['trust', 'wit', 'hero', 0.05]], say: '{hero} при людях {you?вносит|вносите} в общий амбар обещанное на пиру зерно' },
    { id: 'b', label: 'Позвать {wit.acc} взглянуть на закрома', then: 'Пусть видит: зерно есть. Внести можно и в срок.',
      need: (S, c, sc, a) => c.grain && a.wealth >= c.vn,
      do: [['trust', 'wit', 'hero', 0.03]], say: '{hero} {you?показывает|показываете} {wit.dat} полные закрома: обещанное будет' },
    { id: 'c', label: 'Ответить, что своё слово помните', then: 'Поверят, если вам вообще верят.',
      roll: { p: (S, c, sc, a) => clamp(0.45 + trustOf(S, S._a.get(sc.cast.wit), a) * 0.6, 0.1, 0.9),
        win: [['trust', 'wit', 'hero', 0.01]], winSay: '{wit} {wit?кивает|кивает}: {hero} слово {you?помнит|помните}',
        lose: [['trust', 'wit', 'hero', -0.04], ['rep', 'hero', -0.01]], loseSay: '{wit} качает головой при людях: обещать — не делать' } },
    { id: 'd', label: 'Огрызнуться: не твоё дело', then: 'Свидетель запомнит обиду, люди — грубость.',
      do: [['bond', 'wit', 'hero', 'rival', '{hero?огрызнулся|огрызнулась|огрызнулись}, когда спросили про обет', 0.3], ['trust', 'wit', 'hero', -0.08], ['rep', 'hero', -0.01]],
      say: '{hero} {you?огрызается|огрызаетесь} на {wit.acc}, когда {wit?тот|та} спрашивает про обет' }
  ],
  def: 'c', days: 3
});

/* 3. The term is near, the grain short: a rich neighbour offers a loan */
sceneAdd({
  key: 'echo.lender', who: 'lender', near: ['lender'],
  when(S, a) {
    for (const o of vowsBy(S, a.id)) {
      if (o.st !== 'open' || o.what.do !== 'grain' || echoMem(S, `lender:${o.id}`)) continue;
      const left = o.due - S.tick, short = echoShort(a, o);
      if (left < 8 || left > 30 || short <= 0) continue;
      const L = S.agents.filter(m => m.group === a.group && m.age >= 25 && m.id !== a.id && !kin(m, a) && m.id !== a.spouse && m.wealth >= short + 6).sort((x, y) => y.wealth - x.wealth || x.id - y.id)[0];
      if (L) return Object.assign(echoVow(S, a, o), { lenderId: L.id, left: `${left} ${pl(left, 'день', 'дня', 'дней')}` });
    }
    return null;
  },
  roles: { lender: (S, c) => c.lenderId },
  need(S, c, sc, a) { return echoOpen(S, c, sc, a) || (a.wealth >= c.vn ? 'зерна уже хватает' : ''); },
  prep(S, c, sc, a) {
    S.scenes.mem[`lender:${c.vow}`] = 1;
    c.shortN = Math.ceil((oathById(S, c.vow).what.v - a.wealth + 0.3) * 10) / 10; c.short = fmtM(c.shortN); // from the real store, debts too
    c.backN = Math.round(c.shortN * 1.3 * 10) / 10; c.back = fmtM(c.backN); c.backDue = dateTo(S.tick + 180, S.climate);
  },
  title: '{lender} {lender?слышал|слышала}, что вам не хватает зерна до обета',
  why: (S, c) => [`обещано ${c.v} до срока, срок — через ${c.left}`, `у вас ${c.have}`, `{lender} даст ${c.short}, а вернуть — ${c.back} до ${c.backDue}`],
  opts: [
    { id: 'a', label: 'Взять в долг: {=short}, вернуть {=back}', then: 'Обет будет сдержан сразу, но вы дадите новое слово — вернуть долг с лихвой.',
      do: (S, c, sc, a) => echoTop(S, c, a).concat([['grain', 'lender', 'hero', '=shortN'], ['vowPay', '=vow'], ['oathGrain', 'hero', 'lender', '=backN', 180], ['trust', 'lender', 'hero', 0.02]]),
      say: (S, c) => c.given ? `{hero} {you?берёт|берёте} у {lender.gen} зерна в долг и {you?вносит|вносите} обещанное на пиру: вернуть ${c.back} до ${c.backDue}` : `{hero} {you?берёт|берёте} у {lender.gen} зерна в долг, но обещанного всё равно не хватает: вернуть ${c.back} до ${c.backDue}` },
    { id: 'b', label: 'Просить без лихвы, по-соседски', then: 'Даст, если доверяет. Не даст — посмеётся.', do: (S, c, sc, a) => echoTop(S, c, a),
      roll: { p: (S, c, sc, a) => clamp(0.25 + trustOf(S, S._a.get(sc.cast.lender), a) * 0.7, 0.1, 0.8),
        win: [['grain', 'lender', 'hero', '=shortN'], ['vowPay', '=vow'], ['oathGrain', 'hero', 'lender', '=shortN', 180]], winSay: '{lender} даёт {hero.dat} зерна без лихвы, по-соседски: обет внесён',
        lose: [['trust', 'lender', 'hero', -0.03]], loseSay: '{lender} смеётся: без лихвы дают только родне' } },
    { id: 'c', label: 'Отказаться: в долги не полезу', then: 'Не найдёте зерна к сроку — обет будет нарушен.',
      say: '{hero} {you?отказывается|отказываетесь} от зерна {lender.gen}' }
  ],
  def: 'c', days: 3
});

/* 4. The vow is broken: the one it was given to asks before everyone */
sceneAdd({
  key: 'echo.broken', who: 'host', near: ['host'],
  when(S, a) {
    for (const o of vowsBy(S, a.id)) if (o.st === 'broken' && S.tick - o.end <= ECHO_NEAR && !echoMem(S, `broken:${o.id}`) && S._a.has(o.to)) return Object.assign(echoVow(S, a, o), { hostId: o.to, ev: o.endEv });
    return null;
  },
  roles: { host: (S, c) => c.hostId },
  prep(S, c, sc, a) { S.scenes.mem[`broken:${c.vow}`] = 1; c.halfN = Math.round(c.vn / 2 * 10) / 10; c.half = fmtM(c.halfN); },
  title: '{host} при всех напоминает о вашем обете',
  why: (S, c) => [`на пиру вы обещали ${c.vowText}`, 'срок вышел, обещанного нет', c.witNames ? `свидетели: ${c.witNames}` : ''].filter(Boolean),
  opts: [
    { id: 'a', label: 'Внести хоть половину сейчас: {=half}', then: 'Обет нарушен, но люди увидят, что вы не прячетесь.',
      need: (S, c, sc, a) => c.grain && a.wealth >= c.halfN,
      do: [['store', 'hero', '=halfN'], ['rep', 'hero', 0.03], ['trust', 'host', 'hero', 0.05]], say: '{hero} {you?вносит|вносите} в общий амбар половину обещанного на пиру — поздно, но при всех' },
    { id: 'b', label: 'Повиниться при всех', then: 'Повинную голову меч не сечёт — но и зерна не прибавится.',
      do: [['rep', 'hero', 0.01], ['trust', 'host', 'hero', 0.02]], say: '{hero} {you?винится|винитесь} при всех: обет на пиру не сдержан' },
    { id: 'c', label: 'Сказать, что год не задался', then: 'Поверят, если {host} вам доверяет.',
      roll: { p: (S, c, sc, a) => clamp(0.35 + trustOf(S, S._a.get(sc.cast.host), a) * 0.5, 0.1, 0.8),
        win: [['trust', 'host', 'hero', 0.03]], winSay: '{host} {host?кивает|кивает}: год и правда был худой',
        lose: [['rep', 'hero', -0.02]], loseSay: '{host} не {host?верит|верит} отговоркам: у других год как год' } },
    { id: 'd', label: 'Промолчать', then: 'Молчание примут за ответ.',
      do: [['rep', 'hero', -0.01]], say: '{hero} {you?молчит|молчите}, когда {host} спрашивает про нарушенный обет' }
  ],
  def: 'd', days: 3
});

/* 5. The boaster will not have the grain by his term: the hero may lend, warn, or watch */
const boasterVows = (S, a) => (S.oaths || []).filter(o => o.k === 'vow' && !o.what.at && o.by !== a.id && o.wit.includes(a.id));
sceneAdd({
  key: 'echo.boaster.short', who: 'boaster', near: ['boaster'],
  when(S, a) {
    for (const o of boasterVows(S, a)) {
      const B = S._a.get(o.by), left = o.due - S.tick;
      if (o.st !== 'open' || !B || B.group !== a.group || left < 2 || left > 25 || echoMem(S, `bshort:${o.id}`)) continue;
      const need = Math.ceil((o.what.v + 2 - B.wealth) * 10) / 10; // from his real store, debts too; two measures are his own bread: short by less, he has enough for the word
      if (need >= 2) return { vow: o.id, vowText: oathText(S, o), needN: need, need: fmtM(need), bId: B.id, hostId: o.to, left: `${left} ${pl(left, 'день', 'дня', 'дней')}`, ev: o.ev };
    }
    return null;
  },
  roles: { boaster: (S, c) => c.bId, host: (S, c) => c.hostId },
  need: echoOpen,
  prep(S, c) { S.scenes.mem[`bshort:${c.vow}`] = 1; c.backDue = dateTo(S.tick + 180, S.climate); },
  title: '{boaster} не {boaster?наберёт|наберёт} зерна к сроку обета',
  why: (S, c) => [`на пиру {boaster} при вас обещал{boaster?|а} ${c.vowText}`, `до срока ${c.left}, не хватает ${c.need}`, 'вы были свидетелем этого обета'],
  opts: [
    { id: 'a', label: 'Одолжить {boaster.dat} {=need}', then: '{boaster} сразу внесёт обещанное, а вам будет долж{boaster?ен|на} — до {=backDue}.',
      need: (S, c, sc, a) => a.wealth >= c.needN + 1,
      do: [['grain', 'hero', 'boaster', '=needN'], ['vowPay', '=vow'], ['oathGrain', 'boaster', 'hero', '=needN', 180], ['trust', 'boaster', 'hero', 0.1], ['bond', 'boaster', 'hero', 'debt', '{hero?выручил|выручила|выручили} зерном перед сроком обета', 0.4]],
      say: (S, c) => c.given ? '{hero} {you?одалживает|одалживаете} {boaster.dat} зерна, и {boaster?тот|та} тут же вносит обещанное на пиру' : '{hero} {you?одалживает|одалживаете} {boaster.dat} зерна, но обещанного всё равно не набирается' },
    { id: 'b', label: 'Предупредить {host.acc} заранее', then: 'Хозяин пира будет знать, кому верить. {boaster} узнает, кто сказал.',
      do: [['trust', 'host', 'hero', 0.03], ['trust', 'boaster', 'hero', -0.06]], say: '{hero} {you?предупреждает|предупреждаете} {host.acc}: {boaster} не {boaster?наберёт|наберёт} обещанного' },
    { id: 'c', label: 'Ничего не делать', then: 'Сдержит или нет — его дело.', say: '{hero} {you?молчит|молчите}: обет не {hero?его|её|ваш}' }
  ],
  def: 'c', days: 3
});

/* 6. The boaster broke his vow: the hero heard it given, the village waits for the witnesses */
sceneAdd({
  key: 'echo.boaster.broke', who: 'boaster', near: ['boaster'],
  when(S, a) {
    for (const o of boasterVows(S, a)) { const B = S._a.get(o.by);
      if (o.st === 'broken' && B && B.group === a.group && S.tick - o.end <= ECHO_NEAR && !echoMem(S, `bbroke:${o.id}`)) return { vow: o.id, vowText: oathText(S, o), bId: B.id, hostId: S._a.has(o.to) ? o.to : null, ev: o.endEv }; }
    return null;
  },
  roles: { boaster: (S, c) => c.bId },
  prep(S, c) { S.scenes.mem[`bbroke:${c.vow}`] = 1; },
  title: '{boaster} не {boaster?внёс|внесла} того, что {boaster?обещал|обещала} на пиру',
  why: (S, c) => [`обет был: ${c.vowText}`, 'вы сидели за тем столом и слышали его', 'деревня ждёт, что скажут свидетели'],
  opts: [
    { id: 'a', label: 'Заступиться: год был тяжёлый', then: '{boaster} запомнит, кто {boaster?его|её} защитил. Кое-кто решит, что вы покрываете.',
      do: [['trust', 'boaster', 'hero', 0.15], ['bond', 'boaster', 'hero', 'friend', '{hero?заступился|заступилась|заступились}, когда обет был нарушен', 0.4], ['rep', 'hero', -0.01]],
      say: '{hero} {you?заступается|заступаетесь} за {boaster.acc}: год был тяжёлый' },
    { id: 'b', label: 'Подтвердить при всех: {boaster?обещал|обещала} и не {boaster?сделал|сделала}', then: 'Правда при людях. {boaster} её не простит.',
      do: [['rep', 'boaster', -0.03], ['bond', 'boaster', 'hero', 'rival', '{hero?подтвердил|подтвердила|подтвердили} при всех нарушенный обет', 0.35], ['rep', 'hero', 0.01]],
      say: '{hero} {you?подтверждает|подтверждаете} при всех: {boaster} обещал{boaster?|а} и не сделал{boaster?|а}' },
    { id: 'c', label: 'Промолчать', then: 'Свидетель, который молчит, — тоже ответ.', say: '{hero} {you?молчит|молчите} о нарушенном обете {boaster.gen}' }
  ],
  def: 'c', days: 3
});

/* 7. The boaster kept his vow and now asks after the hero's */
sceneAdd({
  key: 'echo.boaster.kept', who: 'boaster', near: ['boaster'], p: 0.6, pKey: c => c.vow,
  when(S, a) {
    const mine = vowsBy(S, a.id).find(o => o.st === 'open' || (o.st === 'broken' && S.tick - o.end < 120));
    for (const o of boasterVows(S, a)) { const B = S._a.get(o.by);
      if (o.st === 'kept' && B && B.group === a.group && S.tick - o.end <= ECHO_NEAR && !echoMem(S, `bkept:${o.id}`)) return { vow: o.id, vowText: oathText(S, o), bId: B.id, mineText: mine ? oathText(S, mine) : '', mineSt: mine ? mine.st : '', ev: o.endEv }; }
    return null;
  },
  roles: { boaster: (S, c) => c.bId },
  prep(S, c) { S.scenes.mem[`bkept:${c.vow}`] = 1; },
  title: (S, c) => c.mineSt ? '{boaster} {boaster?сдержал|сдержала} обет и теперь спрашивает про ваш' : '{boaster} {boaster?сдержал|сдержала} обет и ходит гоголем',
  why: (S, c) => [`{boaster} внёс{boaster?|ла} обещанное: ${c.vowText}`, c.mineSt === 'broken' ? `ваш обет нарушен: ${c.mineText}` : c.mineSt === 'open' ? `ваш обет ещё в силе: ${c.mineText}` : 'вы на том пиру ничего не обещали'],
  opts: [
    { id: 'a', label: 'Поздравить при всех', then: 'Честь отдать не стыдно.', do: [['trust', 'boaster', 'hero', 0.06]], say: '{hero} при всех {you?поздравляет|поздравляете} {boaster.acc} с исполненным обетом' },
    { id: 'b', label: 'Ответить: и своё внесу', then: 'Теперь это слышали ещё раз.', need: (S, c) => c.mineSt === 'open',
      do: [['trust', 'boaster', 'hero', 0.01]], say: '{hero} {you?отвечает|отвечаете} {boaster.dat}: своё тоже внесу' },
    { id: 'd', label: 'Попросить совета: как {boaster?он|она} всё собрал{boaster?|а}', then: 'Кто учится у удачливого, тот сам удачливее.', need: (S, c) => !c.mineSt,
      do: [['trust', 'boaster', 'hero', 0.05], ['bond', 'boaster', 'hero', 'friend', 'спросил совета после исполненного обета', 0.2]], say: '{hero} {you?просит|просите} у {boaster.gen} совета: как собрать обещанное' },
    { id: 'c', label: 'Огрызнуться: не хвались', then: 'Зависть видна всем.',
      do: [['bond', 'boaster', 'hero', 'rival', '{hero?огрызнулся|огрызнулась|огрызнулись}, когда обет был исполнен', 0.3], ['rep', 'hero', -0.01]], say: '{hero} {you?огрызается|огрызаетесь} на {boaster.acc}: не хвались' }
  ],
  def: 'a', days: 3
});

/* 8. The boaster cut down at the feast holds a grudge */
sceneAdd({
  key: 'echo.grudge', who: 'boaster', near: ['boaster'],
  when(S, a) {
    for (const sc of (S.scenes && S.scenes.done) || []) {
      if (sc.key !== 'feast.boast' || sc.opt !== 'd' || !sc.roll || !sc.roll.win) continue;
      const B = S._a.get(sc.cast.boaster), d = S.tick - sc.end;
      if (!B || B.group !== a.group || d < 20 || d > 120 || echoMem(S, `grudge:${sc.id}`)) continue;
      const x = B.bonds && B.bonds[a.id];
      if (x && x[0] === 'rival') return { sid: sc.id, bId: B.id, ev: sc.ev };
    }
    return null;
  },
  roles: { boaster: (S, c) => c.bId },
  need(S, c, sc, a) { const B = S._a.get(c.bId), x = B && B.bonds && B.bonds[a.id]; return x && x[0] === 'rival' ? '' : 'обида уже прошла'; },
  prep(S, c) { S.scenes.mem[`grudge:${c.sid}`] = 1; },
  title: '{boaster} не простил{boaster?|а} вам насмешки на пиру',
  why: () => ['на пиру вы осадили {boaster.acc} при всех, и стол смеялся', 'теперь {boaster} говорит о вас за спиной'],
  opts: [
    { id: 'a', label: 'Позвать {boaster.acc} мириться за чаркой', then: 'Помириться можно. А можно и подраться снова.',
      roll: { p: (S, c, sc, a) => clamp(0.35 + (S._a.get(sc.cast.boaster).coop || 0.5) * 0.4, 0.2, 0.8),
        win: [['bond', 'boaster', 'hero', 'friend', 'помирились за чаркой после пира', 0.35], ['trust', 'boaster', 'hero', 0.1]], winSay: '{hero} и {boaster} {you?мирятся|миритесь} за чаркой: насмешка забыта',
        lose: [['bond', 'boaster', 'hero', 'rival', 'не принял мировой чарки', 0.4]], loseSay: '{boaster} выплёскивает мировую чарку под ноги {hero.dat}' } },
    { id: 'b', label: 'Подарить {boaster.dat} меру зерна', then: 'Подарок смягчает обиду, но кто-то решит, что вы откупаетесь.',
      need: (S, c, sc, a) => a.wealth >= 2,
      do: [['grain', 'hero', 'boaster', 1], ['trust', 'boaster', 'hero', 0.12], ['rep', 'hero', -0.005]], say: '{hero} {you?дарит|дарите} {boaster.dat} меру зерна в знак мира' },
    { id: 'c', label: 'Пусть говорит', then: 'Слова за спиной расходятся по деревне.', do: [['rep', 'hero', -0.01]], say: '{hero} не {you?отвечает|отвечаете} на пересуды {boaster.gen}' }
  ],
  def: 'c', days: 4
});

/* 9. The vow kept: the one it was given to honours the hero */
sceneAdd({
  key: 'echo.honor', who: 'host', near: ['host'], follow: true, p: 0.7, pKey: c => c.vow,
  when(S, a) {
    for (const o of vowsBy(S, a.id)) if (o.st === 'kept' && S.tick - o.end <= ECHO_NEAR && S._a.has(o.to) && !echoMem(S, `honor:${o.id}`)) return Object.assign(echoVow(S, a, o), { hostId: o.to, ev: o.endEv });
    return null;
  },
  roles: { host: (S, c) => c.hostId },
  prep(S, c, sc, a) {
    S.scenes.mem[`honor:${c.vow}`] = 1;
    // the hero's house for «share the honour»: the living spouse, parents, grown children in his village
    c.homeIds = S.agents.filter(m => m !== a && m.group === a.group && (m.id === a.spouse || m.id === a.mother || m.id === a.father || m.mother === a.id || m.father === a.id)).map(m => m.id);
  },
  title: '{host} при всех благодарит вас за сдержанный обет',
  why: (S, c) => [`вы обещали на пиру ${c.vowText} — и сделали`, c.witNames ? `свидетели: ${c.witNames}` : ''].filter(Boolean),
  opts: [
    { id: 'a', label: 'Принять честь', then: 'Имя растёт, когда его заслужили.', do: [['rep', 'hero', 0.03], ['trust', 'host', 'hero', 0.03]], say: '{host} при всех благодарит {hero.acc}: обет сдержан' },
    { id: 'b', label: 'Сказать, что без родни не справиться бы', then: 'Честь поделите с домом.', do: [['rep', 'hero', 0.015], ['trust', 'host', 'hero', 0.03], ['trustAll', '=homeIds', 'hero', 0.04]],
      say: '{hero} {you?делит|делите} честь за обет со своим домом' },
    { id: 'c', label: 'Отмахнуться: {hero?сделал|сделала|сделали}, что {hero?обещал|обещала|обещали}', then: 'Скромность тоже запомнят.', do: [['rep', 'hero', 0.02], ['trust', 'host', 'hero', 0.02]], say: '{hero} {you?отмахивается|отмахиваетесь} от похвалы: {hero?сделал|сделала|сделали}, что {hero?обещал|обещала|обещали}' }
  ],
  def: 'c', days: 3
});
