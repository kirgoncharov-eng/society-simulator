/* ---------- КМ10.1 Заслужить делом: whose voice the hero could win, what each one needs, and the deed that wins it ---------- */
// In a village, support comes from deeds, not speeches. People stand with the one who stood by them: who fed their
// children in a lean spring, paid their debt, helped raise their house (gift and obligation: Mauss 1925; the big man
// builds a following by deeds for particular people: Sahlins 1963; patron and client: Scott 1972).
// For those who are close to standing with the hero (leanOf, the same measure the world's coups use), the hero sees what
// each one needs now. The need is read from the world: bread, a debt, a roof, wood for a boat, hands for the field, an
// old grudge. Helping is a real transfer: grain, a debt paid to the creditor, wood to the village, a season's work.
// It leaves a bond of obligation that the rule of support already counts. Only the hero's own orders do this, so the
// world without the hero is unchanged.
const FAVOR_GAP = 30, FAVOR_DAYS = 45, FAVOR_SWING = 0.55, FAVOR_COOL = 360 * 2, FAVOR_N = 5;
const FAVOR_FAM = { bread: 1, roof: 1, hands: 1 };
const FAVOR_WORD = { grief: 'горе', feud: 'вражда', grudge: 'обида', debt: 'долг', bread: 'хлеб', roof: 'изба', boat: 'лодка', hands: 'руки' };
const favR = v => Math.round(v * 10) / 10;

// the hero's village, its leader, and the one he would stand against
function favorScene(S) {
  const a = heroDeciding(S); if (!a) return null;
  const g = a.group && S._g.get(a.group);
  if (!g || !g.home || g.dead) return null;
  const L = S._a.get(g.leader);
  if (!L || L === a) return null;
  return { a, g, L };
}
function favorDone(S, m) { const F = S.hero && S.hero.favors; return !!F && F[m.id] != null && S.tick - F[m.id] < FAVOR_COOL; }
function favorWait(S) { const t = S.hero && S.hero.favorT; return t == null ? 0 : Math.max(0, t + FAVOR_GAP - S.tick); }
function famOf(fam, m) { for (const [k, ms] of fam) if (ms.includes(m)) return [k, ms]; return [m.id, [m]]; }

// what m needs now, read from the world; null when he needs nothing the hero can give
function* favorNeeds(S, g, a, L, m, fam) {
  const H = S.hero, [k, ms] = famOf(fam, m), head = S._a.get(k) || m;
  const grudge = bondOf(m, a);
  if (grudge && BOND_W[grudge[0]] < 0 && grudge[2] > 0.2) {
    const cost = grudge[0] === 'enemy' ? 4 : 2.5;
    yield { k: 'grudge', text: `${m.name} помнит обиду на вас: ${grudge[3] || 'старая ссора'}`, act: `Прийти с дарами и помириться (${fmtM(cost)} зерна)`, cost, give: 'grain' };
  }
  if ((m.debt || 0) >= 1 && m.cred !== a.id) {
    const cr = S._a.get(m.cred), pay = favR(Math.min(m.debt, 8));
    if (cr) yield { k: 'debt', text: `${m.name} ${fem(m, 'должен', 'должна')} ${fmtM(m.debt)} ${nameCase(cr, 'dative')}${m.bond ? ' и уже в кабале' : ''}`, act: `Заплатить за ${fem(m, 'него', 'неё')} ${fmtM(pay)}${pay < m.debt - 0.4 ? ' — часть долга' : ''}`, cost: pay, give: 'grain' };
  }
  const ids = new Set(ms.map(x => x.id)), kids = (S.kids || []).filter(c => ids.has(c.mo) || ids.has(c.fa)).length; // the little ones are not members
  const mouths = ms.length + kids, stock = ms.reduce((s, x) => s + Math.max(0, x.wealth), 0);
  if (stock / mouths < 1.2 && mouths >= 2) {
    const cost = favR(Math.min(6, 1 + 0.6 * mouths));
    yield { k: 'bread', text: `${head === m ? `Семье ${nameCase(m, 'genitive')}` : `Семье ${nameCase(head, 'genitive')}, где живёт ${m.name},`} не хватит хлеба до жатвы: ${mouths} ${pl(mouths, 'рот', 'рта', 'ртов')}, запас ${fmtM(stock)}`, act: `Отдать им ${fmtM(cost)} зерна`, cost, give: 'grain' };
  }
  if (m.job === 'fish' && (g.landing || g.shoreAt) && (g.fboats || 0) < Math.ceil(g.members.length / 8) && (g.wood || 0) < BUILD_KINDS.fboat.wood) {
    const logs = Math.min(3, Math.floor(H.logs || 0)), cost = logs >= 3 ? 3 : 4;
    yield { k: 'boat', text: `${m.name} нужен лес на лодку: у деревни ${g.fboats || 0} ${pl(g.fboats || 0, 'лодка', 'лодки', 'лодок')}, леса на новую нет (${Math.floor(g.wood || 0)} из ${BUILD_KINDS.fboat.wood})`,
      act: logs >= 3 ? 'Отдать на лодку 3 воза своих брёвен' : `Купить лес на лодку (${fmtM(cost)} зерна)`, cost, give: logs >= 3 ? 'logs' : 'grain' };
  }
  // a fresh loss: a husband, a wife or a child buried this year — the one who comes to help is remembered
  const lostKid = (m.bio || []).find(b => b[1] === 'childDied' && S.tick - b[0] < 240);
  if ((m.widowT != null && S.tick - m.widowT < 240 && !m.spouse) || lostKid) {
    const cost = 2.5;
    yield { k: 'grief', text: lostKid ? `${m.name} недавно ${fem(m, 'похоронил', 'похоронила')} ребёнка` : `${m.name} недавно ${fem(m, 'овдовел', 'овдовела')}: в доме горе`, act: `Прийти с помощью: поминки и хлеб в дом (${fmtM(cost)} зерна)`, cost, give: 'grain' };
  }
  if (head === m || m.age >= 20) {
    const queued = g.queueFirst != null && g.queueFirst !== k && S.tick - (g.queueT || 0) < 720; // the village raises one house first, not two
    if (!queued && !hasOwnRoof(S, g, ms) && !ms.includes(a) && !(g.site && g.site.kind === 'house' && g.site.forH === k)) {
      const cost = 3;
      yield { k: 'roof', text: `${head === m ? `Семья ${nameCase(m, 'genitive')}` : `Семья ${nameCase(head, 'genitive')}`} живёт без своей избы`, act: `Помочь им с избой: накормить строителей (${fmtM(cost)} зерна) — их дом поставят первым`, cost, give: 'grain', head: k };
    }
  }
  // a feud inside the village: the one who makes peace between two men is owed by both (the peacemaker: Boehm 1987)
  for (const id in m.bonds || {}) {
    const x = m.bonds[id], o = S._a.get(+id);
    if (!o || o === a || o === L || o.group !== g.id || BOND_W[x[0]] >= 0 || x[2] < 0.3) continue;
    const cost = 3;
    yield { k: 'feud', text: `${m.name} ${fem(m, 'враждует', 'враждует')} с ${nameCase(o, 'instrumental')}: ${x[3] || 'старая ссора'}`, act: `Помирить их: угощение обоим (${fmtM(cost)} зерна)`, cost, give: 'grain', o: o.id };
  }
  const hands = ms.filter(x => x.age >= 16 && x.age < 56).length;
  // the hard years of a family's cycle: many mouths on few hands (Chayanov 1925)
  if ((kids && hands >= 1 && mouths / hands >= 2.5 && m.age >= 16) || (m.age >= 58 && hands === 0)) {
    const busy = H.task && H.task.k === 'help' && H.task.who === k;
    yield { k: 'hands', text: m.age >= 58 ? `${m.name} ${fem(m, 'стар', 'стара')}, а рук в семье нет: некому пахать` : !m.spouse ? `${m.name} ${fem(m, 'один', 'одна')} с детьми: некому пахать` : `В семье ${nameCase(S._a.get(k) || m, 'genitive')} ${hands === 1 ? 'один работник' : `${hands} ${pl(hands, 'работник', 'работника', 'работников')}`} на ${mouths} ${pl(mouths, 'рот', 'рта', 'ртов')}: ${seasonOf(S.tick, S.climate) === 0 ? 'к пахоте рук не хватит' : 'в поле не хватает рук'}`,
      act: busy ? 'Вы уже работаете на них' : 'Работать на них полтора месяца, а там и до конца сезона', give: 'work', head: k, busy };
  }
}
// the first of them; or the very one the hero was shown: the night between his word and the deed may bring the man another
// trouble, and he must not be charged for bread when he came to work
function favorNeed(S, g, a, L, m, fam, shown) {
  let first = null; for (const n of favorNeeds(S, g, a, L, m, fam)) { if (!shown || n.k === shown) return n; first = first || n; }
  return shown ? null : first;
}
// why someone close to the hero still does not stand with him, when nothing he needs can be given
function favorWhyNot(S, a, L, m) {
  if (kin(m, L)) return `родня ${nameCase(L, 'dative')}`;
  const bl = bondOf(m, L); if (bl && BOND_W[bl[0]] > 0.2) return `держится ${nameCase(L, 'genitive')}: ${bl[3] || 'старая дружба'}`;
  if ((m.trust[L.id] || 0) > (m.trust[a.id] || 0)) return `верит ${nameCase(L, 'dative')} больше, чем вам`;
  return 'ещё не решил, за кого встать';
}

// for the hero's page: those close to standing with him, and what each one needs
function heroFavors(S) {
  const sc = favorScene(S); if (!sc) return null;
  const { a, g, L } = sc, fam = familiesOf(S, g), out = [], famSeen = new Set();
  for (const id of g.members) {
    const m = S._a.get(id);
    if (!m || m === a || m === L || m.age < 16 || m.patron === L.id || m.captive || m.thrall) continue;
    const lean = leanOf(S, L, a, m);
    if (lean > 0 || lean < -FAVOR_SWING) continue;
    const done = favorDone(S, m), need = done ? null : favorNeed(S, g, a, L, m, fam);
    out.push({ id: m.id, name: m.name, lean: Math.round(lean * 100) / 100, near: lean > -0.2, done, need, fk: famOf(fam, m)[0], why: '' });
  }
  // a family's need is shown once, at the one closest to standing with the hero
  out.sort((p, q) => q.lean - p.lean || p.id - q.id);
  for (const x of out) {
    if (x.need && FAVOR_FAM[x.need.k]) { const fk = x.fk + ':' + x.need.k; if (famSeen.has(fk)) x.need = null; else famSeen.add(fk); }
    if (!x.need) x.why = x.done ? `вы уже помогли — дальше ${fem(S._a.get(x.id), 'решает сам', 'решает сама')}` : famSeen.has(x.fk + ':roof') || famSeen.has(x.fk + ':bread') || famSeen.has(x.fk + ':hands') ? 'поможете семье — склоните и его' : favorWhyNot(S, a, S._a.get(g.leader), S._a.get(x.id));
    delete x.fk;
  }
  out.sort((p, q) => (!!q.need - !!p.need) || q.lean - p.lean || p.id - q.id);
  return { L: L.id, Lname: L.name, Lgen: nameCase(L, 'genitive'), list: out.slice(0, FAVOR_N), more: Math.max(0, out.length - FAVOR_N), wealth: favR(a.wealth), logs: favR(S.hero.logs || 0), wait: favorWait(S) };
}

// the deed itself
function favorCmd(S, o) {
  const sc = favorScene(S);
  if (!sc || sc.a.id !== o.by) return { ok: false, why: 'помогать так может только сам герой, не будучи главой' };
  const { a, g, L } = sc, m = S._a.get(o.to);
  if (!m || m.group !== g.id || m === a || m === L) return { ok: false, why: 'этого человека нет в вашей деревне' };
  const wait = favorWait(S); if (wait) return { ok: false, why: `за один раз помогают одному: следующая помощь через ${wait} ${pl(wait, 'день', 'дня', 'дней')}` };
  if (favorDone(S, m)) return { ok: false, why: `${m.name} вам уже ${fem(m, 'обязан', 'обязана')}` };
  const H = S.hero, n = favorNeed(S, g, a, L, m, familiesOf(S, g), o.need);
  if (!n) return { ok: false, why: o.need ? `пока вы собирались, помощь ${nameCase(m, 'dative')} стала не нужна` : `${m.name} сейчас ни в чём не ${fem(m, 'нуждается', 'нуждается')}` };
  if (n.give === 'grain' && a.wealth < n.cost) return { ok: false, why: `нужно ${fmtM(n.cost)} зерна, у вас ${fmtM(a.wealth)}` };
  if (n.give === 'logs' && (H.logs || 0) < 3) return { ok: false, why: 'своих брёвен не хватает' };
  if (n.give === 'work') {
    if (n.busy) return { ok: false, why: 'вы и так работаете на них' };
    if (H.task) seasonEnd(S, a, g, H.task);
    const q = askOpen(S, 'season'); if (q) { H.asks = H.asks.filter(x => x !== q); H.seasonAsked = seasonKey(S); } // he has chosen what to do this season
    const T = { k: 'help', s: seasonOf(S.tick, S.climate), key: seasonKey(S), t: S.tick, w0: a.wealth, got: 0, days: 0, logs0: H.logs || 0, st0: a.status, who: n.head, favor: { m: m.id, k: n.k } };
    T.L = L.id; T.lt0 = L.trust[a.id] || 0;
    H.task = T; a.htask = 'help'; heroTaskJob(S, g);
    favorLog(S, a, g, L, m, n, `берётся пахать на семью ${nameCase(m, 'genitive')} до конца сезона`);
    return { ok: true, k: n.k, work: true };
  }
  // the gift
  let said = '';
  if (n.give === 'logs') { H.logs -= 3; g.wood = (g.wood || 0) + 3; said = `отдаёт три воза своих брёвен на лодку для ${nameCase(m, 'genitive')}`; }
  else a.wealth -= n.cost;
  if (n.k === 'debt') {
    const cr = S._a.get(m.cred);
    if (cr) cr.wealth += n.cost;
    m.debt = Math.max(0, m.debt - n.cost);
    if (m.debt < 0.5) { if (m.bond) bio(S, m, 'freed', `${a.name} выкупает ${fem(m, 'его', 'её')} из кабалы`); m.debt = 0; m.cred = null; m.bond = false; }
    said = `платит долг ${nameCase(m, 'genitive')}: ${fmtM(n.cost)}${cr ? ` ${nameCase(cr, 'dative')}` : ''}`;
  } else if (n.k === 'bread') { const [k] = famOf(familiesOf(S, g), m), hd = S._a.get(k) || m; hd.wealth += n.cost; said = `отдаёт семье ${nameCase(hd, 'genitive')} ${fmtM(n.cost)} зерна до жатвы`; }
  else if (n.k === 'boat' && n.give === 'grain') { g.wood = (g.wood || 0) + 4; said = `покупает лес на лодку для ${nameCase(m, 'genitive')} за ${fmtM(n.cost)} зерна`; }
  else if (n.k === 'roof') { g.queueFirst = n.head; g.queueT = S.tick; said = `зовёт помочь на избу семьи ${nameCase(S._a.get(n.head) || m, 'genitive')} и кормит помочан`; }
  else if (n.k === 'grief') { m.wealth += n.cost; said = `приходит в дом ${nameCase(m, 'genitive')} с хлебом и помогает с поминками`; }
  else if (n.k === 'feud') {
    const o = S._a.get(n.o);
    if (o) { const x = m.bonds[o.id], y = o.bonds && o.bonds[m.id]; if (x) x[2] *= 0.3; if (y && BOND_W[y[0]] < 0) y[2] *= 0.3; bump(m, o, 0.1); bump(o, m, 0.1); bump(o, a, 0.06); }
    said = `мирит ${nameCase(m, 'accusative')} с ${o ? nameCase(o, 'instrumental') : 'недругом'} за общим столом`;
  }
  else if (n.k === 'grudge') { m.wealth += n.cost; said = `приходит с дарами и мирится с ${nameCase(m, 'instrumental')}`; }
  favorLog(S, a, g, L, m, n, said);
  return { ok: true, k: n.k };
}
// the record of a deed: trust, a bond of obligation, the kin who saw it, the chronicle
function favorLog(S, a, g, L, m, n, said) {
  const H = S.hero, before = leanOf(S, L, a, m), work = n.give === 'work';
  const ev = note(S, 'arc', `${a.name} ${said}`, a.x, a.y, g.hue,
    { who: [a.id, m.id], gs: [g.id], why: sent([n.text, work ? 'обязан будет тот, кому помогли весь сезон' : `${m.name} не ${fem(m, 'забудет', 'забудет')}, кто ${fem(a, 'пришёл', 'пришла')} на помощь`]) }).id;
  (H.favors || (H.favors = {}))[m.id] = S.tick; H.favorT = S.tick;
  const St = S.stats.asks || (S.stats.asks = {}); St.favor = (St.favor || 0) + 1; St['favor_' + n.k] = (St['favor_' + n.k] || 0) + 1;
  if (work) return; // the bond comes with the season's end (seasonEnd), as for any help
  // the bigger the help, the deeper the obligation (a gift of three measures is not a paid debt of eight)
  bond(S, m, a, 'debt', n.k === 'grudge' ? `${a.name} ${fem(a, 'пришёл', 'пришла')} мириться с дарами` : `${a.name} ${fem(a, 'выручил', 'выручила')}: ${FAVOR_WORD[n.k]}`, clamp(0.3 + 0.05 * (n.cost || 4), 0.3, 0.7), false, ev);
  bump(m, a, 0.08);
  for (const id of g.members) { const o = S._a.get(id); if (o && o !== m && o !== a && kin(o, m) && o.age >= 14) bump(o, a, 0.04); }
  a.rep = clamp((a.rep || 0) + 0.02, -1, 1);
  bio(S, a, 'favor', `Помогает ${nameCase(m, 'dative')}: ${FAVOR_WORD[n.k]}`, ev);
  const after = leanOf(S, L, a, m);
  if (before <= 0 && after > 0) St.favorWon = (St.favorWon || 0) + 1;
}
// a season on their field: the one who needed hands, and his family, are obliged
function favorSeasonEnd(S, a, g, T, o, lines) {
  const m = S._a.get(T.favor.m) || o, L = g && S._a.get(g.leader), before = L && L !== a ? leanOf(S, L, a, m) : 0;
  bond(S, m, a, 'debt', `${a.name} ${fem(a, 'пахал', 'пахала')} на нас целый сезон`, 0.7);
  bump(m, a, 0.1);
  if (g) for (const id of g.members) { const x = S._a.get(id); if (x && x !== m && x !== a && kin(x, m) && x.age >= 14) bump(x, a, 0.04); }
  a.rep = clamp((a.rep || 0) + 0.04, -1, 1);
  bio(S, a, 'favor', `Сезон работает на поле ${nameCase(m, 'genitive')}`);
  lines.push(`${m.name} вам ${fem(m, 'обязан', 'обязана')}: вы работали на ${fem(m, 'него', 'неё')} ${T.days} ${pl(T.days, 'день', 'дня', 'дней')}`);
  if (L && L !== a && before <= 0 && leanOf(S, L, a, m) > 0) { lines.push(`теперь ${m.name} встанет за вас`); const St = S.stats.asks || (S.stats.asks = {}); St.favorWon = (St.favorWon || 0) + 1; }
}
