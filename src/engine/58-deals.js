/* ---------- КМ1.1: a deal, from the offer to the end ---------- */
// One action through the whole world: a person offers the head of their community a contribution to a common water mill
// (grain now and days of work) for grain back every year after the harvest, for so many years. The head answers by the
// same rule for anyone; a deal that is taken is kept or broken by what really happens in the world, and the rest is
// returned. A community mill takes no toll from its own families (see millMonth), so a share of the toll or free
// grinding would give the contributor nothing: he is paid in grain, and the head owes him gratitude.
// In this first version only commands make offers (SIM.propose): people of the world answer, they do not propose.
// A world without commands has no S.deals and runs exactly as before; every hook below is behind S.deals or g.millDeal.
// Offers are answered at the next day boundary (dealsMorning), work is counted at the end of the day (dealsEvening).
const DEAL_DAY = 0.6;            // what a day of work on the mill is worth to the village, in grain
const DEAL_MAX_YEARS = 20;       // the longest a village binds itself to pay
const DEAL_MIN_DAYS = 45;        // less time than this to the deadline: the mill cannot be put up
// КМ1.6: a neighbouring village in the deal. It gives timber or grain now and in return grinds at the new mill for the
// years of the deal, even in a feud. What grinding is worth to it: a mill adds some 4 % to the harvest (60-step.js),
// a field gives some 80 measures a year, and what is far off is weighed at half.
const DEAL_REACH = 220;          // as far as a village carts its grain to a neighbour's mill (millFor)
const DEAL_FIELD_YIELD = 80;
const DEAL_MILL_GAIN = 0.04;
const DEAL_WHY = {
  // a refusal: the reasons the head gives
  hasMill: g => `в «${g.name}» мельница уже стоит`,
  neighbourMill: (g, x) => `«${g.name}» мелет у соседей в «${x}»`,
  noRiver: () => 'реки рядом нет: ставить мельницу негде',
  noPlace: g => `у «${g.name}» нет места у реки под мельницу`,
  small: g => `в «${g.name}» зерна мало: мельнице нечего молоть`,
  cantPay: () => 'обещанного зерна у предлагающего нет',
  outsider: g => `работать на мельницу «${g.name}» могут только свои`,
  tooLate: () => 'до срока мельницу не поставить',
  little: () => 'мало за такую плату',
  distrust: () => 'не верит предлагающему',
  enemy: (g, x) => `для главы он ${x}`,
  greed: () => 'глава хочет держать мельницу в своих руках',
  unreliable: () => 'прошлый договор он не выполнил',
  // an acceptance: what the head counts on
  wantMill: g => `зерна в «${g.name}» больше, чем успевают смолоть руками`,
  trusts: () => 'глава ему доверяет',
  friend: (g, x) => `для главы он ${x}`,
  fair: () => 'вклад стоит такой платы',
  // КМ1.6: the host's head about the neighbours in the deal
  feud: (g, x) => `с «${x}» вражда: давать ей право молоть глава не хочет`,
  partnerGives: (g, x) => `«${x}» тоже вкладывается`,
  // КМ1.6: the neighbours' head
  pHasMill: g => `в «${g.name}» своя мельница`,
  pGrinds: (g, x) => `«${g.name}» и так мелет в «${x}»`,
  pFar: (g, x) => `от «${g.name}» до «${x}» далеко возить зерно`,
  pCantGive: g => `у «${g.name}» нет столько леса и зерна`,
  pFeud: (g, x) => `«${g.name}» во вражде с «${x}»`,
  pDistrust: g => `глава «${g.name}» не верит предлагающему`,
  pUnreliable: g => `глава «${g.name}» помнит, что прошлый договор он не выполнил`,
  pLittle: g => `«${g.name}» мало проку за такой вклад`,
  pNeed: g => `«${g.name}» мелет руками, а мельница будет рядом`,
  pTrusts: g => `глава «${g.name}» ему доверяет`,
  pOwn: g => `он сам глава «${g.name}»`
};
const BOND_RU = { friend: 'друг', sworn: 'побратим', love: 'любимый', rival: 'соперник', enemy: 'враг', debt: 'тот, кому он обязан', mentor: 'наставник', pupil: 'ученик' };
const dealWhy = (S, g, keys) => keys.map(([k, x]) => DEAL_WHY[k](g, x));
const dealById = (S, id) => (S.deals && dealIndex(S).get(id)) || null;
const openMillDeals = (S, g) => (S.deals || []).filter(d => d.kind === 'mill' && d.to === g.id && d.state === 'open');
const homeDist = (g, o) => Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y);
const hostilityOf = (S, g, o) => S.hostility[key(g.id, o.id)] || 0;
// what the village weighs against a contribution: all the grain it will pay, a greedy head weighs it heavier
const rentWeight = (d, L) => d.years * (1 + 0.5 * L.ambition);

// A command: a person offers. Returns { ok, id } or { ok: false, why } for an offer that cannot even be made.
function propose(S, o) {
  if (o.kind !== 'mill') return ryadPropose(S, o); // КМ2: the other kinds of ряд
  const a = S._a.get(o.from), g = S._g.get(o.to);
  if (!a || !g || g.dead || !g.home) return { ok: false, why: 'нет такого человека или общины' };
  if (a.id === g.leader) return { ok: false, why: 'глава не предлагает сам себе' };
  const grain = Math.max(0, +o.grain || 0), days = Math.max(0, Math.round(+o.days || 0)), rent = +o.rent || 0, years = Math.round(+o.years || 0);
  // КМ1.6: a neighbouring village gives its share too
  let partner = null;
  if (o.partner) {
    const b = S._g.get(o.partner.group), wood = Math.max(0, Math.round(+o.partner.wood || 0)), pg = Math.max(0, +o.partner.grain || 0);
    if (!b || b.dead || !b.home) return { ok: false, why: 'нет такой соседней общины' };
    if (b === g) return { ok: false, why: 'соседняя община — не та, что ставит мельницу' };
    if (!wood && !pg) return { ok: false, why: 'доля соседей пуста: нужен лес или зерно' };
    partner = { group: b.id, wood, grain: pg };
  }
  if (!grain && !days && !partner) return { ok: false, why: 'вклад пуст: нужно зерно или дни работы' };
  if (partner && !grain && !days) { if (rent) return { ok: false, why: 'сам ничего не вкладываешь — платы не будет' }; }
  else if (!(rent > 0)) return { ok: false, why: 'плата — сколько мер зерна в год, больше нуля' };
  if (!(years >= 1 && years <= DEAL_MAX_YEARS)) return { ok: false, why: `платить можно от 1 до ${DEAL_MAX_YEARS} лет` };
  const until = Math.round(+o.until || S.tick + 360);
  const D = S.deals || (S.deals = []);
  if (D.some(d => d.kind === 'mill' && d.from === a.id && d.to === g.id && (d.state === 'offer' || d.state === 'open' || d.state === 'paying'))) return { ok: false, why: 'с этой общиной договор уже есть' };
  S.dealId = (S.dealId || 0) + 1;
  const d = { id: S.dealId, kind: 'mill', t: S.tick, from: a.id, to: g.id, grain, days, rent, years, until, state: 'offer' };
  if (partner) d.partner = partner;
  D.push(d);
  (S.dealQ || (S.dealQ = [])).push(['offer', d.id]); // answered at the next day boundary
  return { ok: true, id: d.id };
}

// The rule a head answers by. Pure: it reads the world and changes nothing.
function judgeDeal(S, d) {
  if (d.kind && d.kind !== 'mill') return judgeRyad(S, d); // КМ2
  const a = S._a.get(d.from), g = S._g.get(d.to), L = g && S._a.get(g.leader);
  const hard = [], soft = [], plus = [];
  if (!a || !g || g.dead || !L) return { ok: false, gone: true, hard: [], soft: [], plus: [] };
  if (millOf(g)) hard.push(['hasMill']);
  else { const nb = millFor(S, g); if (nb) hard.push(['neighbourMill', nb[0].name]); }
  if (!S.river) hard.push(['noRiver']);
  else if (!hard.length && !placeBy(S, g, 'mill')) hard.push(['noPlace']);
  const pb = d.partner && S._g.get(d.partner.group), pAlive = pb && !pb.dead && pb.home;
  // with neighbours in the deal the mill has their grain to grind too
  if (g.members.length + (pAlive ? pb.members.length : 0) < 5 || g.fields.length + (pAlive ? pb.fields.length : 0) < 3) hard.push(['small']);
  if (a.wealth < d.grain) hard.push(['cantPay']);
  if (d.days && a.group !== g.id) hard.push(['outsider']);
  if (d.until - S.tick < DEAL_MIN_DAYS) hard.push(['tooLate']);
  // value: what the village gets, more where the mill is wanted; cost: the grain it will pay back; both in grain
  const want = (g.grain || 0) > g.members.length * 2;
  const pGive = d.partner ? (d.partner.grain || 0) + (d.partner.wood || 0) * woodPrice(S) : 0;
  const value = ((d.grain || 0) + (d.days || 0) * DEAL_DAY + pGive) * (want ? 1.5 : 1.2); // a draft may leave out what it does not give
  // a right to grind given to the neighbours binds the village: more so to a greedy head, much more in a feud
  const feud = pAlive ? hostilityOf(S, g, pb) : 0;
  const cost = d.rent * rentWeight(d, L) + (d.partner ? d.years * (0.5 * (1 + L.ambition) + 6 * feud) : 0);
  const trust = (L.trust && L.trust[a.id]) || 0, bw = bondW(L, a), bk = bondOf(L, a);
  const record = (a.dealsKept || 0) * 0.1 - (a.dealsBroken || 0) * 0.35;
  const lean = 1 + 1.2 * trust + bw + 0.4 * (L.coop - 0.5) + record;
  const got = value * Math.max(0.05, lean);
  if (trust > 0.15) plus.push(['trusts']);
  if (bk && BOND_W[bk[0]] > 0) plus.push(['friend', BOND_RU[bk[0]] || bk[0]]);
  if (want) plus.push(['wantMill']);
  if (pAlive) plus.push(['partnerGives', pb.name]);
  if (got < cost) {
    if (feud >= 0.3) soft.push(['feud', pb.name]);
    if (bk && BOND_W[bk[0]] < 0) soft.push(['enemy', BOND_RU[bk[0]] || bk[0]]);
    if (trust < -0.1) soft.push(['distrust']);
    if (a.dealsBroken) soft.push(['unreliable']);
    if (L.ambition > 0.65) soft.push(['greed']);
    soft.push(['little']);
  } else plus.push(['fair']);
  const ok = !hard.length && got >= cost;
  // the counter-condition: the most grain a year the head would pay for this contribution, as long
  const counter = !ok && !hard.length && d.rent ? Math.floor((got - (cost - d.rent * rentWeight(d, L))) / rentWeight(d, L) * 10) / 10 : 0;
  const j = { ok, hard, soft, plus, value, cost, got, counter: counter >= 0.5 && counter < d.rent ? counter : 0 };
  if (d.partner) { j.host = { ok }; j.p = judgePartner(S, d); j.ok = ok && j.p.ok; }
  return j;
}
const woodPrice = S => (S.price && S.price.wood) || 1.5;
// КМ1.6: the neighbours' head answers by the same kind of rule: what grinding at the new mill is worth to the village
// for the years of the deal, weighed by how he stands to the one who offers and to the village that builds,
// against the timber and grain it gives now
function judgePartner(S, d) {
  const a = S._a.get(d.from), g = S._g.get(d.to), b = S._g.get(d.partner.group), Lb = b && S._a.get(b.leader);
  const P = { wood: d.partner.wood || 0, grain: d.partner.grain || 0 };
  const hard = [], soft = [], plus = [];
  if (!a || !g || !b || b.dead || !b.home || !Lb) return { ok: false, gone: true, hard, soft, plus };
  if (millOf(b)) hard.push(['pHasMill']);
  else { const nb = millFor(S, b); if (nb) hard.push(['pGrinds', nb[0].name]); }
  if (homeDist(g, b) >= DEAL_REACH) hard.push(['pFar', g.name]);
  if ((b.wood || 0) < P.wood || (b.treasury || 0) < P.grain) hard.push(['pCantGive']);
  const cost = P.wood * woodPrice(S) + P.grain;
  const value = DEAL_MILL_GAIN * b.fields.length * DEAL_FIELD_YIELD * d.years * 0.5;
  if (Lb === a) { plus.push(['pOwn']); return { ok: !hard.length, hard, soft, plus, value, cost, got: value, by: Lb.id }; }
  const L = S._a.get(g.leader), feud = hostilityOf(S, g, b);
  const trust = (Lb.trust && Lb.trust[a.id]) || 0, toL = L && Lb.trust ? (Lb.trust[L.id] || 0) : 0, bk = bondOf(Lb, a);
  const record = (a.dealsKept || 0) * 0.1 - (a.dealsBroken || 0) * 0.35;
  const lean = 1 + 1.2 * trust + bondW(Lb, a) + 0.6 * toL + 0.4 * (Lb.coop - 0.5) + record - 1.5 * feud;
  const got = value * Math.max(0.05, lean);
  if (trust > 0.15) plus.push(['pTrusts']);
  if (bk && BOND_W[bk[0]] > 0) plus.push(['friend', BOND_RU[bk[0]] || bk[0]]);
  plus.push(['pNeed']);
  if (got < cost) {
    if (bk && BOND_W[bk[0]] < 0) soft.push(['enemy', BOND_RU[bk[0]] || bk[0]]);
    if (feud >= 0.3) soft.push(['pFeud', g.name]);
    if (trust < -0.1) soft.push(['pDistrust']);
    if (a.dealsBroken) soft.push(['pUnreliable']);
    soft.push(['pLittle']);
  }
  const ok = !hard.length && got >= cost;
  // the counter-condition: the most timber the village would give for this, with the same grain
  const wc = !ok && !hard.length && P.wood ? Math.floor((got - P.grain) / woodPrice(S)) : 0;
  return { ok, hard, soft, plus, value, cost, got, by: Lb.id, counter: wc >= 1 && wc < P.wood ? wc : 0 };
}

// the day boundary: answers to yesterday's offers; КМ2: the hero's breaches and answers to wrongs (ryadMorning)
function dealsMorning(S) {
  const Q = S.dealQ; if (!Q || !Q.length) return;
  S.dealQ = [];
  for (const q of Q) if (!ryadMorning(S, q)) S.dealQ.push(q);
}
function answerDeal(S, d) {
  const a = S._a.get(d.from), g = S._g.get(d.to), L = g && S._a.get(g.leader), j = judgeDeal(S, d);
  d.answered = S.tick;
  if (j.gone || (j.p && j.p.gone)) { d.state = 'void'; return; }
  if (d.partner) { answerThree(S, d, a, g, L, j); return; }
  d.by = L.id;
  const pay = dealPay(d), what = dealWhat(d);
  if (!j.ok) {
    d.state = 'refused'; d.why = [...j.hard, ...j.soft].map(x => x[0]);
    if (j.counter) d.counter = j.counter;
    const reasons = dealWhy(S, g, [...j.hard, ...j.soft]); d.reasons = reasons;
    const ev = log(S, 'deal', `${L.name} отказывает ${nameCase(a, 'dative')}: ${what} в будущую мельницу «${g.name}» за ${pay}`, g.home.x, g.home.y, g.hue, {
      why: sent([...reasons, j.counter ? `за ${fmtM(j.counter)} в год согласился бы` : '', saidBy(L, g, 'refuse')]), who: [L.id, a.id], gs: [g.id], deal: d.id });
    d.ev = ev.id;
    bio(S, a, 'deal', `${L.name} отказывает в договоре о мельнице: ${reasons[0]}`, ev.id);
    return;
  }
  d.state = 'open'; d.why = j.plus.map(x => x[0]); d.reasons = dealWhy(S, g, j.plus); d.worked = 0;
  if (d.grain) { a.wealth -= d.grain; g.treasury += d.grain; g.grain = (g.grain || 0) + d.grain; }
  if (d.days) a.dealWork = d.id;
  g.millDeal = (g.millDeal || 0) + 1;
  bump(L, a, 0.05); bump(a, L, 0.05);
  const ev = log(S, 'deal', `${L.name} принимает вклад ${nameCase(a, 'genitive')} в мельницу «${g.name}»: ${what} за ${pay}`, g.home.x, g.home.y, g.hue, {
    why: sent([...dealWhy(S, g, j.plus), `срок — ${plainW(S) ? 'до ' : ''}${termW(S, d.until)}`, saidBy(L, g, 'accept')]), who: [L.id, a.id], gs: [g.id], deal: d.id });
  d.ev = ev.id;
  bio(S, a, 'deal', `Договаривается с ${nameCase(L, 'instrumental')} о мельнице: ${what} за ${pay}`, ev.id);
  bio(S, L, 'deal', `Берёт вклад ${nameCase(a, 'genitive')} в мельницу «${g.name}»`, ev.id);
  // the contributor goes to the mill works at once, not at the next monthly plan
  if (d.days && a.group === g.id) dealJob(S, g, a, constructionSeason(S, g), inHarvest(S.tick));
}
// КМ1.6: the mill for three: both heads answer; either may refuse, each with his reasons
function answerThree(S, d, a, g, L, j) {
  const b = S._g.get(d.partner.group), Lb = S._a.get(b.leader), P = d.partner;
  d.by = L.id; P.by = Lb.id;
  const pay = dealPay(d), what = dealWhatAll(S, d), place = `мельница «${g.name}» вместе с «${b.name}»`;
  if (!j.ok) {
    const hostNo = !j.host.ok, partNo = !j.p.ok;
    d.state = 'refused'; d.refused = hostNo && partNo ? 'both' : hostNo ? 'to' : 'partner';
    d.why = hostNo ? [...j.hard, ...j.soft].map(x => x[0]) : []; P.why = partNo ? [...j.p.hard, ...j.p.soft].map(x => x[0]) : [];
    if (hostNo && j.counter) d.counter = j.counter;
    if (partNo && j.p.counter) P.counter = j.p.counter;
    const rh = hostNo ? dealWhy(S, g, [...j.hard, ...j.soft]) : [], rp = partNo ? dealWhy(S, b, [...j.p.hard, ...j.p.soft]) : [];
    d.reasons = rh; P.reasons = rp;
    const no = [hostNo && L, partNo && Lb !== a && Lb].filter(Boolean);
    const ev = log(S, 'deal', `${no.length ? `${no.map(x => x.name).join(' и ')} ${no.length > 1 ? 'отказывают' : 'отказывает'} ${nameCase(a, 'dative')}` : 'Не выходит'}: ${place} — ${what}`, g.home.x, g.home.y, g.hue, {
      why: sent([...rh.map(r => `${L.name}: ${r}`), ...rp.map(r => `${Lb.name}: ${r}`), d.counter ? `за ${fmtM(d.counter)} в год ${L.name} согласился бы` : '', P.counter ? `${Lb.name} дал бы ${P.counter} ${pl(P.counter, 'бревно', 'бревна', 'брёвен')}` : '', hostNo ? saidBy(L, g, 'refuse') : partNo ? saidBy(Lb, b, 'refuse') : null]),
      who: [L.id, Lb.id, a.id].filter((x, i, A) => A.indexOf(x) === i), gs: [g.id, b.id], deal: d.id });
    d.ev = ev.id;
    bio(S, a, 'deal', `Мельницы на троих не будет: ${[...rh, ...rp][0]}`, ev.id);
    return;
  }
  d.state = 'open'; d.why = j.plus.map(x => x[0]); P.why = j.p.plus.map(x => x[0]); d.worked = 0;
  d.reasons = dealWhy(S, g, j.plus); P.reasons = dealWhy(S, b, j.p.plus);
  const said = [...d.reasons.map(r => `${L.name}: ${r}`), ...P.reasons.map(r => `${Lb.name}: ${r}`)];
  if (d.grain) { a.wealth -= d.grain; g.treasury += d.grain; g.grain = (g.grain || 0) + d.grain; }
  if (P.wood) { b.wood -= P.wood; g.wood += P.wood; }
  if (P.grain) { b.treasury -= P.grain; b.grain = Math.max(0, (b.grain || 0) - P.grain); g.treasury += P.grain; g.grain = (g.grain || 0) + P.grain; }
  if (d.days) a.dealWork = d.id;
  g.millDeal = (g.millDeal || 0) + 1;
  if (L !== a) { bump(L, a, 0.05); bump(a, L, 0.05); }
  if (Lb !== a) { bump(Lb, a, 0.05); bump(a, Lb, 0.05); }
  if (Lb !== L) { bump(L, Lb, 0.05); bump(Lb, L, 0.05); }
  const ev = log(S, 'deal', `${L.name} и ${Lb.name} сговариваются ставить мельницу «${g.name}» на троих с ${nameCase(a, 'instrumental')}: ${what}`, g.home.x, g.home.y, g.hue, {
    why: sent([...said, d.rent ? `${a.name} будет получать ${pay}` : '', `«${b.name}» будет молоть на ней ${d.years} ${pl(d.years, 'год', 'года', 'лет')}`, `срок — ${plainW(S) ? 'до ' : ''}${termW(S, d.until)}`]),
    who: [L.id, Lb.id, a.id].filter((x, i, A) => A.indexOf(x) === i), gs: [g.id, b.id], deal: d.id });
  d.ev = ev.id;
  bio(S, a, 'deal', `Сводит «${g.name}» и «${b.name}» ставить мельницу на троих`, ev.id);
  if (L !== a) bio(S, L, 'deal', `Сговаривается с «${b.name}» ставить мельницу «${g.name}»`, ev.id);
  if (Lb !== a) bio(S, Lb, 'deal', `Даёт долю «${b.name}» на мельницу «${g.name}»`, ev.id);
  if (d.days && a.group === g.id) dealJob(S, g, a, constructionSeason(S, g), inHarvest(S.tick));
}
const fmtM = v => { const r = Math.round(v * 10) / 10, n = Math.round(r); return `${String(r).replace('.', ',')} ${r === n ? pl(n, 'меру', 'меры', 'мер') : 'меры'}`; };
const dealPay = d => `${fmtM(d.rent)} зерна в год ${d.years} ${pl(d.years, 'год', 'года', 'лет')} после жатвы`;
const dealWhat = d => [d.grain ? `${Math.round(d.grain)} мер зерна` : '', d.days ? `${d.days} ${pl(d.days, 'день', 'дня', 'дней')} работы` : ''].filter(Boolean).join(' и ');
const partWhat = P => [P.wood ? `${P.wood} ${pl(P.wood, 'бревно', 'бревна', 'брёвен')}` : '', P.grain ? `${Math.round(P.grain)} мер зерна` : ''].filter(Boolean).join(' и ');
// the whole three-way deal in words: who gives what
function dealWhatAll(S, d) {
  const a = S._a.get(d.from), b = S._g.get(d.partner.group), mine = dealWhat(d);
  return [mine ? `${a ? a.name : 'вкладчик'} даёт ${mine}` : `${a ? a.name : 'вкладчик'} сводит стороны`, `«${b ? b.name : '?'}» даёт ${partWhat(d.partner)}`].join('; ');
}

// the end of the day: a day of work counted, deaths and departures, deadlines
function dealsEvening(S) {
  const harvestEnd = S.tick % 360 === HARVEST_END;
  if (harvestEnd) ryadHarvest(S); // КМ2: what is owed after the harvest, pledges bought back or lost
  for (const d of S.deals) {
    if (d.kind !== 'mill') continue;
    if (harvestEnd && d.partner && d.partner.right && d.partner.over === undefined) grindYear(S, d);
    if (d.state === 'paying' && harvestEnd) { payRent(S, d); continue; }
    if (d.state !== 'open') continue;
    const a = S._a.get(d.from), g = S._g.get(d.to);
    if (!g || g.dead) { endDeal(S, d, 'broken', 'village', 'общины больше нет'); continue; }
    if (a && a.dealWork === d.id) {
      if (a.group !== g.id) { a.dealWork = null; d.left = 1; }
      else if (!dealWorkAvailable(S, g)) d.idle = (d.idle || 0) + 1;       // nothing of the mill's to do today: not his fault
      else if (dealWorkedToday(S, g, a)) { d.worked++; if (d.worked >= d.days) a.dealWork = null; }
      else d.missed = (d.missed || 0) + 1;                                  // there was work and he did not come
    }
    if (S.tick >= d.until) {
      // his fault only if he left, or had days enough to give what he promised and did not
      const short = d.days - d.worked, his = short > 0 && (d.left || (d.missed || 0) >= short);
      const site = g.site?.kind === 'mill';
      endDeal(S, d, 'broken', his ? 'from' : 'village', his ? (d.left ? `${a ? a.name : 'вкладчик'} ${a ? fem(a, 'ушёл', 'ушла') : 'ушёл'} из «${g.name}», не отработав обещанного` : `${a ? a.name : 'вкладчик'} ${a ? fem(a, 'отработал', 'отработала') : 'отработал'} ${d.worked} из ${d.days} ${pl(d.days, 'дня', 'дней', 'дней')}, хотя работа была`)
        : site ? `мельницу в «${g.name}» начали, но к сроку не достроили` : `мельницу в «${g.name}» к сроку так и не начали`);
    }
  }
}
// is there any of the mill's work today: the works themselves, or the timber and stone they wait for
function dealWorkAvailable(S, g) {
  if (g.site?.kind === 'mill') return buildAllowed(S, g, g.site, constructionSeason(S, g));
  if (millOf(g)) return false;
  return (g.wood < BUILD_KINDS.mill.wood + 2 && g.woodCell != null) || ((g.stone || 0) < BUILD_KINDS.mill.stone && g.stoneCell !== null);
}
// the contributor did the mill's work today: at the works, not blocked, on a job of the mill
function dealWorkedToday(S, g, a) {
  if (a._workBlocked || a._travel || a.haul || (a.rite && S.tick < a.rite.until)) return false;
  if (a.job === 'build') return g.site?.kind === 'mill' && buildAllowed(S, g, g.site, constructionSeason(S, g));
  if (a.job === 'wood') return !a.firewood && g.woodCell != null && g.wood < BUILD_KINDS.mill.wood + 2;
  if (a.job === 'stone') return g.stoneCell !== null && (g.stone || 0) < BUILD_KINDS.mill.stone;
  return false;
}
// from jobs: the contributor works for the mill; a farmer still goes to the field at harvest
function dealJobs(S, g, mem, season, harvesting) {
  for (const m of mem) if (m && m.dealWork) dealJob(S, g, m, season, harvesting);
}
function dealJob(S, g, m, season, harvesting) {
  if (harvesting && m.job === 'farm') return;
  if (g.site?.kind === 'mill') { if (buildAllowed(S, g, g.site, season)) m.job = 'build'; return; }
  if (g.wood < BUILD_KINDS.mill.wood + 2 && g.woodCell != null) { m.job = 'wood'; m.firewood = false; return; }
  if ((g.stone || 0) < BUILD_KINDS.mill.stone && g.stoneCell !== null) m.job = 'stone';
}
// from jobs: a village that took a contribution starts its mill once the timber and stone are there
function pledgedMillSite(S, g) {
  if (millOf(g) || millFor(S, g)) return null;
  const site = placeBy(S, g, 'mill'); if (!site) return null;
  return { ...site, owner: { type: 'community', id: g.id } };
}
// from millFinish: the mill stands; every open contribution now waits for its pay, scaled by what was really given,
// and the head owes the contributor gratitude
function dealsMillBuilt(S, g, b, millEv) {
  const L = S._a.get(g.leader);
  for (const d of openMillDeals(S, g)) {
    const a = S._a.get(d.from), promised = d.grain + d.days * DEAL_DAY, given = d.grain + Math.min(d.worked, d.days) * DEAL_DAY;
    if (d.partner && !d.rent) { threeBuilt(S, d, g, L, a, millEv); continue; } // КМ1.6: he only brought the sides together
    d.rentGot = Math.round(d.rent * Math.min(1, given / promised) * 10) / 10;
    d.state = 'paying'; d.built = S.tick; d.paidYears = 0; d.paid = 0; d.unpaid = 0; d.holder = d.from;
    if (a && a.dealWork === d.id) a.dealWork = null;
    g.millDeal = Math.max(0, (g.millDeal || 0) - 1); if (!g.millDeal) delete g.millDeal;
    if (a && L && L !== a) bond(S, L, a, 'debt', `вложил${fem(a, 'ся', 'ась')} в мельницу «${g.name}»`, 0.5, false, millEv);
    const ev = log(S, 'deal', `Мельница «${g.name}» стоит: ${a ? a.name : 'вкладчик'} будет получать ${fmtM(d.rentGot)} зерна в год ${d.years} ${pl(d.years, 'год', 'года', 'лет')}`, g.home.x, g.home.y, g.hue, {
      why: sent([d.rentGot < d.rent ? `отработано ${d.worked} из ${d.days} ${pl(d.days, 'дня', 'дней', 'дней')}: плата меньше обещанной ${fmtM(d.rent)}` : 'вклад отдан сполна', L && a && L !== a ? `${L.name} теперь ${fem(L, 'обязан', 'обязана')} ${nameCase(a, 'dative')}` : '', d.partner && S._g.get(d.partner.group) ? `«${S._g.get(d.partner.group).name}» будет молоть на ней ${d.years} ${pl(d.years, 'год', 'года', 'лет')}` : '']),
      who: [a && a.id, L && L.id].filter(Boolean), gs: [g.id], deal: d.id, causes: [d.ev, millEv].filter(Boolean) });
    d.builtEv = ev.id;
    d.right = grantRight(S, d.from, 'rent', g.id, ev.id, { deal: d.id, amount: d.rentGot, years: d.years }).id; // КМ1.3
    if (a) bio(S, a, 'deal', `Мельница «${g.name}» поставлена с его вкладом`, ev.id);
    if (d.partner) grindRight(S, d, g, ev.id);
  }
}
// КМ1.6: the neighbours' right to grind at the mill, for the years of the deal, whatever comes between the villages
function grindRight(S, d, g, basis) {
  const b = S._g.get(d.partner.group); if (!b || b.dead) return;
  b.millRight = g.id;
  d.partner.right = grantRight(S, null, 'grind', g.id, basis, { group: b.id, deal: d.id, years: d.years }).id;
  d.partner.years = 0;
}
// a deal where he gave nothing himself: the mill stands and the deal is done; the neighbours' right runs on
function threeBuilt(S, d, g, L, a, millEv) {
  const b = S._g.get(d.partner.group);
  d.state = 'kept'; d.built = S.tick; d.end = S.tick; d.rentGot = 0;
  g.millDeal = Math.max(0, (g.millDeal || 0) - 1); if (!g.millDeal) delete g.millDeal;
  if (a) a.dealsKept = (a.dealsKept || 0) + 1;
  if (a && L && L !== a) bump(L, a, 0.1);
  const ev = log(S, 'deal', `Мельница «${g.name}» стоит: «${b ? b.name : 'соседи'}» будет молоть на ней ${d.years} ${pl(d.years, 'год', 'года', 'лет')}`, g.home.x, g.home.y, g.hue, {
    why: sent([a ? `стороны свёл ${a.name}` : '', b ? `«${b.name}» дала ${partWhat(d.partner)}` : '']), who: [a && a.id, L && L.id].filter(Boolean), gs: [g.id, b && b.id].filter(Boolean), deal: d.id, causes: [d.ev, millEv].filter(Boolean) });
  d.builtEv = ev.id; d.endEv = ev.id;
  if (a) bio(S, a, 'deal', `Мельница «${g.name}» поставлена: свёл стороны`, ev.id);
  grindRight(S, d, g, ev.id);
}
// after each harvest: a year of grinding used up; the right ends with its years, or when there is no mill or no village
function grindYear(S, d) {
  const P = d.partner, g = S._g.get(d.to), b = S._g.get(P.group);
  let why = null;
  if (!b || b.dead) why = 'общины больше нет';
  else if (!g || g.dead || !millOf(g)) why = `мельницы в «${g ? g.name : '?'}» больше нет`;
  else if (++P.years >= d.years) why = `${d.years} ${pl(d.years, 'год', 'года', 'лет')} прошли`;
  if (!why) return;
  P.over = S.tick;
  if (b && b.millRight === d.to) delete b.millRight;
  const x = g && g.home ? g.home.x : undefined, y = g && g.home ? g.home.y : undefined;
  const ev = note(S, 'deal', `Право «${b ? b.name : 'соседей'}» молоть на мельнице «${g ? g.name : '?'}» кончилось`, x, y, g ? g.hue : 0, { why: sent([why]), gs: [g && g.id, b && b.id].filter(Boolean), deal: d.id, causes: d.builtEv ? [d.builtEv] : undefined });
  P.endEv = ev.id;
  endRight(S, rightById(S, P.right), ev.id);
}
// after the harvest: the village pays what it owes, out of what it can spare above the people's bread
function payRent(S, d) {
  const g = S._g.get(d.to);
  if (!g || g.dead) { endDeal(S, d, 'broken', 'village', 'общины больше нет'); return; }
  let who = S._a.get(d.holder);
  if (!who) { // the pay goes to the spouse or the eldest child in the village, as a mill does (buildingHeir)
    const id = d.holder, heir = g.members.map(i => S._a.get(i)).filter(m => m && m.age >= 16 && (m.spouse === id || m.father === id || m.mother === id)).sort((x, y) => (y.spouse === id) - (x.spouse === id) || y.age - x.age)[0];
    if (!heir) { endDeal(S, d, 'void', null, 'получать плату больше некому'); return; }
    d.holder = heir.id; who = heir; bio(S, heir, 'inherit', `Наследует плату за вклад в мельницу «${g.name}»`);
    passRight(S, rightById(S, d.right), heir.id);
  }
  if (!millOf(g)) { endDeal(S, d, 'broken', 'village', `мельницы в «${g.name}» больше нет`); return; }
  const spare = Math.max(0, g.treasury - g.members.length * 2), pay = Math.min(d.rentGot, spare);
  if (pay >= d.rentGot * 0.5) {
    g.treasury -= pay; g.grain = Math.max(0, (g.grain || 0) - pay); who.wealth += pay;
    d.paid = Math.round((d.paid + pay) * 10) / 10; d.paidYears++; d.unpaid = 0;
    const ev = note(S, 'deal', `«${g.name}» отдаёт ${nameCase(who, 'dative')} ${fmtM(pay)} зерна за мельницу`, g.home.x, g.home.y, g.hue, { why: sent([`год ${d.paidYears} из ${d.years}`, pay < d.rentGot ? 'в скудный год — сколько смогли' : '']), who: [who.id], gs: [g.id], deal: d.id });
    bio(S, who, 'deal', `Получает ${fmtM(pay)} зерна за мельницу «${g.name}»`, ev.id);
    if (d.paidYears >= d.years) endDeal(S, d, 'kept', null, `за ${d.years} ${pl(d.years, 'год', 'года', 'лет')} отдано ${fmtM(d.paid)} зерна`);
    return;
  }
  d.unpaid++;
  const L = S._a.get(g.leader);
  if (L && L !== who) bump(who, L, -0.08);
  if (d.unpaid >= 2) { endDeal(S, d, 'broken', 'village', `второй год подряд «${g.name}» не платит за мельницу`); return; }
  const ev = log(S, 'deal', `«${g.name}» не платит ${nameCase(who, 'dative')} за мельницу`, g.home.x, g.home.y, g.hue, { why: sent(['зерна едва хватает на своих', 'ещё год без платы — и договор сорван']), who: [who.id, L && L.id].filter(Boolean), gs: [g.id], deal: d.id, causes: d.builtEv ? [d.builtEv] : undefined });
  bio(S, who, 'deal', `«${g.name}» не платит за мельницу: зерна нет`, ev.id);
}
// kept or broken; the rest is returned
function endDeal(S, d, state, fault, why, cause) {
  const g = S._g.get(d.to), L = g && S._a.get(g.leader), building = d.state === 'open';
  const a = S._a.get(building ? d.from : d.holder || d.from);
  d.state = state; d.end = S.tick; if (fault) d.fault = fault;
  if (a && a.dealWork === d.id) a.dealWork = null;
  if (building && g) { g.millDeal = Math.max(0, (g.millDeal || 0) - 1); if (!g.millDeal) delete g.millDeal; }
  let back = 0;
  if (building && state === 'broken' && d.grain && a && g && !g.dead) {
    // the grain not yet eaten goes back; the village pays out of what it has
    back = Math.min(d.grain, Math.max(0, g.treasury) * 0.5);
    g.treasury -= back; g.grain = Math.max(0, (g.grain || 0) - back); a.wealth += back; d.back = Math.round(back * 10) / 10;
  }
  const pb = d.partner && S._g.get(d.partner.group), Lb = pb && S._a.get(pb.leader);
  let pBack = '';
  if (building && state === 'broken' && pb && !pb.dead && g && !g.dead) {
    // КМ1.6: the neighbours get back what is left of their share
    const P = d.partner, w = Math.min(P.wood, Math.floor(Math.max(0, g.wood) * 0.5)), gr = Math.min(P.grain, Math.max(0, g.treasury) * 0.5);
    g.wood -= w; pb.wood += w; g.treasury -= gr; g.grain = Math.max(0, (g.grain || 0) - gr); pb.treasury += gr; pb.grain = (pb.grain || 0) + gr;
    P.back = { wood: w, grain: Math.round(gr * 10) / 10 };
    pBack = w || gr ? `«${pb.name}» получает назад ${partWhat({ wood: w, grain: gr })}` : `«${pb.name}» назад ничего не получает: всё ушло в дело`;
    if (Lb) { if (fault === 'from' && a && Lb !== a) bump(Lb, a, -0.15); else if (fault === 'village' && L && Lb !== L) bump(Lb, L, -0.15); }
  }
  if (a) { if (state === 'kept') a.dealsKept = (a.dealsKept || 0) + 1; else if (fault === 'from') a.dealsBroken = (a.dealsBroken || 0) + 1; }
  if (state === 'broken' && a && L) {
    if (fault === 'from') bump(L, a, -0.15); else bump(a, L, -0.15);
  }
  const name = g ? `«${g.name}»` : 'общины', x = g && g.home ? g.home.x : undefined, y = g && g.home ? g.home.y : undefined;
  const text = state === 'kept' ? `Договор о мельнице ${name} выполнен: плата отдана сполна`
    : state === 'void' ? `Договор о мельнице ${name} кончается сам собой`
    : `Договор о мельнице ${name} сорван${fault === 'from' ? ` по вине ${a ? nameCase(a, 'genitive') : 'вкладчика'}` : fault === 'village' ? ' по вине общины' : ''}`;
  const ev = log(S, 'deal', text, x, y, g ? g.hue : 0, {
    why: sent([why, back ? `${a.name} ${fem(a, 'получает', 'получает')} назад ${fmtM(back)} зерна` : building && state === 'broken' && d.grain ? 'зерно назад не вернуть: его уже съели' : '', pBack]),
    who: [a && a.id, L && L.id].filter(Boolean), gs: g ? (pb ? [g.id, pb.id] : [g.id]) : undefined, deal: d.id, causes: [d.ev, d.builtEv, cause].filter(Boolean) });
  d.endEv = ev.id;
  if (d.right) endRight(S, rightById(S, d.right), ev.id);
  if (a) bio(S, a, 'deal', state === 'kept' ? `Договор о мельнице ${name} выполнен` : state === 'void' ? `Договор о мельнице ${name} кончается` : `Договор о мельнице ${name} сорван: ${why}`, ev.id);
}
// for the page and the tools: a deal in words
function dealView(S, id) {
  const d = dealById(S, id); if (!d) return null;
  if (isRyad(d)) return ryadView(S, d); // КМ2
  const a = S._a.get(d.from), g = S._g.get(d.to);
  const v = { ...d, fromName: a ? a.name : null, toName: g ? g.name : null, what: dealWhat(d), reasons: d.reasons || [] };
  if (d.partner) { const b = S._g.get(d.partner.group); v.partner = { ...d.partner, name: b ? b.name : null, what: partWhat(d.partner), reasons: d.partner.reasons || [] }; v.whatAll = dealWhatAll(S, d); }
  return v;
}
