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
  fair: () => 'вклад стоит такой платы'
};
const BOND_RU = { friend: 'друг', sworn: 'побратим', love: 'любимый', rival: 'соперник', enemy: 'враг', debt: 'тот, кому он обязан', mentor: 'наставник', pupil: 'ученик' };
const dealWhy = (S, g, keys) => keys.map(([k, x]) => DEAL_WHY[k](g, x));
const dealById = (S, id) => (S.deals || []).find(d => d.id === id) || null;
const openMillDeals = (S, g) => (S.deals || []).filter(d => d.to === g.id && d.state === 'open');
// what the village weighs against a contribution: all the grain it will pay, a greedy head weighs it heavier
const rentWeight = (d, L) => d.years * (1 + 0.5 * L.ambition);

// A command: a person offers. Returns { ok, id } or { ok: false, why } for an offer that cannot even be made.
function propose(S, o) {
  const a = S._a.get(o.from), g = S._g.get(o.to);
  if (!a || !g || g.dead || !g.home) return { ok: false, why: 'нет такого человека или общины' };
  if (a.id === g.leader) return { ok: false, why: 'глава не предлагает сам себе' };
  if (o.kind !== 'mill') return { ok: false, why: 'пока бывает только вклад в мельницу' };
  const grain = Math.max(0, +o.grain || 0), days = Math.max(0, Math.round(+o.days || 0)), rent = +o.rent || 0, years = Math.round(+o.years || 0);
  if (!grain && !days) return { ok: false, why: 'вклад пуст: нужно зерно или дни работы' };
  if (!(rent > 0)) return { ok: false, why: 'плата — сколько мер зерна в год, больше нуля' };
  if (!(years >= 1 && years <= DEAL_MAX_YEARS)) return { ok: false, why: `платить можно от 1 до ${DEAL_MAX_YEARS} лет` };
  const until = Math.round(+o.until || S.tick + 360);
  const D = S.deals || (S.deals = []);
  if (D.some(d => d.from === a.id && d.to === g.id && (d.state === 'offer' || d.state === 'open' || d.state === 'paying'))) return { ok: false, why: 'с этой общиной договор уже есть' };
  S.dealId = (S.dealId || 0) + 1;
  const d = { id: S.dealId, kind: 'mill', t: S.tick, from: a.id, to: g.id, grain, days, rent, years, until, state: 'offer' };
  D.push(d);
  return { ok: true, id: d.id };
}

// The rule a head answers by. Pure: it reads the world and changes nothing.
function judgeDeal(S, d) {
  const a = S._a.get(d.from), g = S._g.get(d.to), L = g && S._a.get(g.leader);
  const hard = [], soft = [], plus = [];
  if (!a || !g || g.dead || !L) return { ok: false, gone: true, hard: [], soft: [], plus: [] };
  if (millOf(g)) hard.push(['hasMill']);
  else { const nb = millFor(S, g); if (nb) hard.push(['neighbourMill', nb[0].name]); }
  if (!S.river) hard.push(['noRiver']);
  else if (!hard.length && !placeBy(S, g, 'mill')) hard.push(['noPlace']);
  if (g.members.length < 5 || g.fields.length < 3) hard.push(['small']);
  if (a.wealth < d.grain) hard.push(['cantPay']);
  if (d.days && a.group !== g.id) hard.push(['outsider']);
  if (d.until - S.tick < DEAL_MIN_DAYS) hard.push(['tooLate']);
  // value: what the village gets, more where the mill is wanted; cost: the grain it will pay back; both in grain
  const want = (g.grain || 0) > g.members.length * 2;
  const value = (d.grain + d.days * DEAL_DAY) * (want ? 1.5 : 1.2);
  const cost = d.rent * rentWeight(d, L);
  const trust = (L.trust && L.trust[a.id]) || 0, bw = bondW(L, a), bk = bondOf(L, a);
  const record = (a.dealsKept || 0) * 0.1 - (a.dealsBroken || 0) * 0.35;
  const lean = 1 + 1.2 * trust + bw + 0.4 * (L.coop - 0.5) + record;
  const got = value * Math.max(0.05, lean);
  if (trust > 0.15) plus.push(['trusts']);
  if (bk && BOND_W[bk[0]] > 0) plus.push(['friend', BOND_RU[bk[0]] || bk[0]]);
  if (want) plus.push(['wantMill']);
  if (got < cost) {
    if (bk && BOND_W[bk[0]] < 0) soft.push(['enemy', BOND_RU[bk[0]] || bk[0]]);
    if (trust < -0.1) soft.push(['distrust']);
    if (a.dealsBroken) soft.push(['unreliable']);
    if (L.ambition > 0.65) soft.push(['greed']);
    soft.push(['little']);
  } else plus.push(['fair']);
  const ok = !hard.length && got >= cost;
  // the counter-condition: the most grain a year the head would pay for this contribution, as long
  const counter = !ok && !hard.length ? Math.floor(got / rentWeight(d, L) * 10) / 10 : 0;
  return { ok, hard, soft, plus, value, cost, got, counter: counter >= 0.5 && counter < d.rent ? counter : 0 };
}

// the day boundary: answers to yesterday's offers
function dealsMorning(S) {
  for (const d of S.deals) if (d.state === 'offer') answerDeal(S, d);
}
function answerDeal(S, d) {
  const a = S._a.get(d.from), g = S._g.get(d.to), L = g && S._a.get(g.leader), j = judgeDeal(S, d);
  d.answered = S.tick;
  if (j.gone) { d.state = 'void'; return; }
  d.by = L.id;
  const pay = dealPay(d), what = dealWhat(d);
  if (!j.ok) {
    d.state = 'refused'; d.why = [...j.hard, ...j.soft].map(x => x[0]);
    if (j.counter) d.counter = j.counter;
    const reasons = dealWhy(S, g, [...j.hard, ...j.soft]); d.reasons = reasons;
    const ev = log(S, 'deal', `${L.name} отказывает ${nameCase(a, 'dative')}: ${what} в будущую мельницу «${g.name}» за ${pay}`, g.home.x, g.home.y, g.hue, {
      why: sent([...reasons, j.counter ? `за ${fmtM(j.counter)} в год согласился бы` : '']), who: [L.id, a.id], gs: [g.id], deal: d.id });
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
    why: sent([...dealWhy(S, g, j.plus), `срок — ${date(d.until, S.climate)}`]), who: [L.id, a.id], gs: [g.id], deal: d.id });
  d.ev = ev.id;
  bio(S, a, 'deal', `Договаривается с ${nameCase(L, 'instrumental')} о мельнице: ${what} за ${pay}`, ev.id);
  bio(S, L, 'deal', `Берёт вклад ${nameCase(a, 'genitive')} в мельницу «${g.name}»`, ev.id);
  // the contributor goes to the mill works at once, not at the next monthly plan
  if (d.days && a.group === g.id) dealJob(S, g, a, constructionSeason(S, g), inHarvest(S.tick));
}
const fmtM = v => { const r = Math.round(v * 10) / 10, n = Math.round(r); return `${String(r).replace('.', ',')} ${r === n ? pl(n, 'меру', 'меры', 'мер') : 'меры'}`; };
const dealPay = d => `${fmtM(d.rent)} зерна в год ${d.years} ${pl(d.years, 'год', 'года', 'лет')} после жатвы`;
const dealWhat = d => [d.grain ? `${Math.round(d.grain)} мер зерна` : '', d.days ? `${d.days} ${pl(d.days, 'день', 'дня', 'дней')} работы` : ''].filter(Boolean).join(' и ');

// the end of the day: a day of work counted, deaths and departures, deadlines
function dealsEvening(S) {
  const harvestEnd = S.tick % 360 === HARVEST_END;
  for (const d of S.deals) {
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
    d.rentGot = Math.round(d.rent * Math.min(1, given / promised) * 10) / 10;
    d.state = 'paying'; d.built = S.tick; d.paidYears = 0; d.paid = 0; d.unpaid = 0; d.holder = d.from;
    if (a && a.dealWork === d.id) a.dealWork = null;
    g.millDeal = Math.max(0, (g.millDeal || 0) - 1); if (!g.millDeal) delete g.millDeal;
    if (a && L && L !== a) bond(S, L, a, 'debt', `вложил${fem(a, 'ся', 'ась')} в мельницу «${g.name}»`, 0.5, false, millEv);
    const ev = log(S, 'deal', `Мельница «${g.name}» стоит: ${a ? a.name : 'вкладчик'} будет получать ${fmtM(d.rentGot)} зерна в год ${d.years} ${pl(d.years, 'год', 'года', 'лет')}`, g.home.x, g.home.y, g.hue, {
      why: sent([d.rentGot < d.rent ? `отработано ${d.worked} из ${d.days} ${pl(d.days, 'дня', 'дней', 'дней')}: плата меньше обещанной ${fmtM(d.rent)}` : 'вклад отдан сполна', L && a && L !== a ? `${L.name} теперь ${fem(L, 'обязан', 'обязана')} ${nameCase(a, 'dative')}` : '']),
      who: [a && a.id, L && L.id].filter(Boolean), gs: [g.id], deal: d.id, causes: [d.ev, millEv].filter(Boolean) });
    d.builtEv = ev.id;
    d.right = grantRight(S, d.from, 'rent', g.id, ev.id, { deal: d.id, amount: d.rentGot, years: d.years }).id; // КМ1.3
    if (a) bio(S, a, 'deal', `Мельница «${g.name}» поставлена с его вкладом`, ev.id);
  }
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
  if (a) { if (state === 'kept') a.dealsKept = (a.dealsKept || 0) + 1; else if (fault === 'from') a.dealsBroken = (a.dealsBroken || 0) + 1; }
  if (state === 'broken' && a && L) {
    if (fault === 'from') bump(L, a, -0.15); else bump(a, L, -0.15);
  }
  const name = g ? `«${g.name}»` : 'общины', x = g && g.home ? g.home.x : undefined, y = g && g.home ? g.home.y : undefined;
  const text = state === 'kept' ? `Договор о мельнице ${name} выполнен: плата отдана сполна`
    : state === 'void' ? `Договор о мельнице ${name} кончается сам собой`
    : `Договор о мельнице ${name} сорван${fault === 'from' ? ` по вине ${a ? nameCase(a, 'genitive') : 'вкладчика'}` : fault === 'village' ? ' по вине общины' : ''}`;
  const ev = log(S, 'deal', text, x, y, g ? g.hue : 0, {
    why: sent([why, back ? `${a.name} ${fem(a, 'получает', 'получает')} назад ${fmtM(back)} зерна` : building && state === 'broken' && d.grain ? 'зерно назад не вернуть: его уже съели' : '']),
    who: [a && a.id, L && L.id].filter(Boolean), gs: g ? [g.id] : undefined, deal: d.id, causes: [d.ev, d.builtEv, cause].filter(Boolean) });
  d.endEv = ev.id;
  if (d.right) endRight(S, rightById(S, d.right), ev.id);
  if (a) bio(S, a, 'deal', state === 'kept' ? `Договор о мельнице ${name} выполнен` : state === 'void' ? `Договор о мельнице ${name} кончается` : `Договор о мельнице ${name} сорван: ${why}`, ev.id);
}
// for the page and the tools: a deal in words
function dealView(S, id) {
  const d = dealById(S, id); if (!d) return null;
  const a = S._a.get(d.from), g = S._g.get(d.to);
  return { ...d, fromName: a ? a.name : null, toName: g ? g.name : null, what: dealWhat(d), reasons: d.reasons || [] };
}
