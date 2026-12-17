// КМ1.5. Two one-season bargains, available to any playing settler in the same situation.
ASK_OPT.push('hostWork', 'pairRoof');
const HOST_DAYS = 30;
const PAIR_LOADS = 2;

function currentLodging(S, a, g) {
  if (!a.lodger || !a.house) return null;
  const d = S.deals?.find(d => d.kind === 'lodge' && d.from === a.id && d.g === g.id &&
    d.house === a.house && d.state === 'open' && !d.breach);
  const host = d && ryadHolder(S, d);
  if (!host || host.group !== g.id || host.house !== d.house || host.id === a.id) return null;
  return { d, host };
}

function canHireCutter(a, m) {
  return canPairCutter(a, m) && m.job === 'wood' && !m.firewood;
}
// the deal itself holds while he is of the village and not against you; what he cuts comes on the days he is in the wood
function canPairCutter(a, m) {
  return m && m !== a && m.group === a.group && m.age >= 16 && !unfree(m) && !m.war && !m.car && (m.trust[a.id] || 0) >= 0;
}

function roofChoices(S, a, g, opts, why, data) {
  const lodging = currentLodging(S, a, g);
  if (lodging) {
    const { d, host } = lodging;
    why.unshift(`вы живёте у ${gnC(host)}. После жатвы надо отдать ${fmtM(d.rent)} зерна`);
    if (d.until !== harvestAfter(S, 1) || d.until <= S.tick + HOST_DAYS ||
        seasonKey({ tick: S.tick + HOST_DAYS + ASK_DAYS.season + ASK_DAYS.case + 1, climate: S.climate }) !== seasonKey(S)) return;
    data.stayDeal = d.id;
    data.stayHost = host.id;
    opts.unshift(['hostWork', `Помочь ${dat(host)} и договориться о зимовке`,
      `Месяц помогайте двору. Если хватит места и ${host.name} вам доверится, можно будет продлить постой ещё на год. Плата за этот год остаётся.`]);
    return;
  }
  if (a.house || !a.shelter || !opts.some(p => p[0] === 'roof')) return;
  why.unshift('вы ночуете в шалаше. За постой платить не нужно');
  if (a.wealth < 1 || (S.hero.logs || 0) >= roofCost(g)) return;
  const m = g.members.map(id => S._a.get(id)).find(o => canHireCutter(a, o));
  if (!m) return;
  data.cutter = m.id;
  opts.unshift(['pairRoof', `Рубить лес на свою избу вместе с ${ins(m)}`,
    `Вы рубите сами. До конца сезона ${m.name} уступит вам до двух возов из своей рубки. За каждый воз отдадите меру зерна. Можно рубить и в одиночку.`]);
}

function timberAccount(S, T) {
  const m = S._a.get(T.cutter);
  const amount = String(Math.round(T.bought * 10) / 10).replace('.', ',');
  return `от ${m ? gnC(m) : 'лесоруба'} получено возов — ${amount}, отдано зерна — ${fmtM(T.bought)}`;
}

// Logs are a family's credit towards the building queue. The wood itself still goes to the village store.
function hiredTimber(S, m, v) {
  const H = S.hero, T = H.task, a = heroDeciding(S);
  const g = S._g.get(T.g);
  if (!g || T.bought >= PAIR_LOADS || !a || T.hid !== a.id || T.g !== a.group || T.key !== seasonKey(S) || !canHireCutter(a, m) ||
      a.house || !a.shelter || hasOwnRoof(S, g, heroFamily(S, g, a)[1])) return;
  const amount = Math.min(v, PAIR_LOADS - T.bought, a.wealth, roofCost(g) - (H.logs || 0));
  if (amount <= 0) return;
  a.wealth -= amount;
  m.wealth += amount;
  T.bought += amount;
  H.logs = (H.logs || 0) + amount;
}

function canExtendStay(S, g, lodging, task) {
  if (!lodging || lodging.d.id !== task.stayDeal || lodging.host.id !== task.who) return false;
  const { d, host } = lodging;
  const house = houseOfDeal(S, d);
  return !!house && d.until > S.tick && d.until === harvestAfter(S, 1) && (host.trust[d.from] || 0) > 0.3 &&
    houseFolk(S, g, house).length <= houseRoom(house);
}

function offerWinter(S, a, g, T) {
  if (T.offered || T.helpDays < HOST_DAYS || askOpen(S, 'case')) return;
  T.offered = true;
  const lodging = currentLodging(S, a, g);
  if (!canExtendStay(S, g, lodging, T)) {
    caseNote(T, 'продлить постой не удалось. Нужны место в избе и доверие хозяина');
    return;
  }
  const { d, host } = lodging;
  ask(S, 'case', { c: 'winterStay', who: host.id, deal: d.id, ev: d.ev, def: 'b',
    title: `${host.name} зовёт вас остаться на зиму`,
    why: [`вы месяц помогали семье ${gnC(host)}`, `после этой жатвы с вас ${fmtM(d.rent)} зерна при любом решении`],
    opts: [['a', 'Остаться ещё на год', `Место за вами до следующей осени. После следующей жатвы отдадите ещё ${fmtM(d.rent)}.`],
      ['b', 'Уйти в прежний срок', 'После расчёта придётся искать другую крышу.']] });
}

function answerWinter(S, a, x, opt, said) {
  const g = S._g.get(a.group), T = S.hero.task;
  const lodging = g && currentLodging(S, a, g);
  if (!T || T.stayDeal !== x.deal || T.who !== x.who || !canExtendStay(S, g, lodging, T))
    return said('Условия изменились. Продлить постой уже нельзя.', false);
  const { d, host } = lodging;
  if (opt === 'b') {
    caseNote(T, 'вы отказались продлевать постой');
    return said('Срок постоя остался прежним.');
  }
  d.until += 360;
  d.years++;
  for (const id of d.rights || []) {
    const right = rightById(S, id);
    if (right?.what === 'lodge' && right.end === undefined) right.years = d.years;
  }
  const line = `постой у ${gnC(host)} продлён ещё на год`;
  caseNote(T, line);
  log(S, 'deal', `${a.name} остаётся у ${gnC(host)} ещё на год`, host.x, host.y, g.hue, {
    who: [a.id, host.id], gs: [g.id], deal: d.id, causes: [d.ev],
    why: `${a.name} месяц помогал${fem(a, '', 'а')} двору. За каждый год — ${fmtM(d.rent)} зерна.`
  });
  return said(`Договорились. Ваш ${line}.`);
}
