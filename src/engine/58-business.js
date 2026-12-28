// Семейное дело. Единственный титул — b.owner у настоящей постройки.
// Заключённый наём принадлежит нынешнему хозяину, пристройка — самому зданию.
const SHOP_NAME = { mill: 'Мельница', tavern: 'Корчма', loom: 'Ткацкая мастерская', smokehouse: 'Коптильня' };
const SHOP_ACC = { mill: 'мельницу', tavern: 'корчму', loom: 'ткацкую мастерскую', smokehouse: 'коптильню' };
function shopGrain(v) {
  const n = dayRound(v);
  return String(n).replace('.', ',') + ' ' + (Number.isInteger(n) ? pl(Math.abs(n), 'мера', 'меры', 'мер') : 'меры');
}
const SHOP_PAY = { wage: 'четверть меры вперёд каждые 30 дней', share: 'пятая часть выручки' };
const shopOpen = b => b && (MILL_WORKS.has(b.kind) || b.familyWork) && b.owner?.type === 'family' && b.state !== 'ruin' && !b.closed;
const shopHere = (S, a, m) => dayAvailable(S, a, m) && m.age >= 18;
function shopHolding(S, a, h) {
  const g = S._g.get(h.g), b = g && !g.dead && g.builds?.find(x => x.id === h.bid);
  return a && a.group === h.g && shopOpen(b) && b.owner.id === a.id ? b : null;
}
function shopBusy(S, id) {
  const H = S.hero, a = H?.shops?.length && !H.dead && S._a.get(H.id);
  return !!(a && H.shops.some(h => h.who === id && shopHolding(S, a, h) && shopHere(S, a, S._a.get(id))));
}
// A real competing bid raises the asking price. It requires an actual neighbour with enough
// grain left for the household. The buyer pays the seller, never the village.
function shopMarket(S, g, b, a, owner) {
  const base = (b.kind === 'mill' ? 16 : 10) + (b.service ? 3 : 0);
  const worth = Math.max(1, Math.round(base * (1 - 0.6 * clamp(b.wear || 0, 0, 1))));
  let buyer = null, bid = 0;
  for (const id of g.members) {
    const m = S._a.get(id);
    if (!shopHere(S, a, m) || m === owner || m.bond || daylifeBusy(S, id) || (m.trust[owner.id] || 0) < -0.25) continue;
    const v = Math.min(Math.floor(m.wealth - 4), Math.floor(worth * (0.6 + 0.35 * m.ambition)));
    if (v >= worth / 2 && v > bid) { buyer = m; bid = v; }
  }
  // A prosperous owner holds out for a premium. Enemies don't sell to one another.
  const trust = owner.trust[a.id] || 0;
  const why = owner.age >= 55 ? 'хочет отойти от дел' : owner.wealth < 5 ? 'нуждается в зерне' :
    trust >= 0.15 ? 'доверяет вам' : 'согласится только за хорошую цену';
  const premium = owner.age >= 55 || owner.wealth < 5 ? 0 : trust >= 0.15 ? 0.2 : 0.5;
  const price = Math.ceil(worth * (1 + premium)) + (buyer ? Math.floor(bid / 4) : 0);
  return { buyer, bid, price, why, matchable: buyer && bid >= 0.75 * worth, willing: trust >= -0.25 && !owner.bond };
}
function shopTotals(r) {
  const { receipts, extra, paid, taken, cost, sold, customers } = r;
  const profit = receipts + extra - paid - taken;
  return { receipts: dayRound(receipts), extra: dayRound(extra), paid: dayRound(paid), taken: dayRound(taken),
    customers, cost, sold, profit: dayRound(profit), net: dayRound(profit + sold - cost) };
}
function shopBook(S, a, g, b) {
  const D = daylifeStart(S, a), books = D.current.books ||= [];
  let r = books.find(x => x.bid === b.id && x.g === g.id);
  if (!r) {
    r = { bid: b.id, g: g.id, kind: b.kind, receipts: 0, extra: 0, customers: 0, paid: 0, taken: 0, sold: 0, cost: 0 };
    books.push(r);
  }
  return r;
}
// Carry the exact balance through quiet seasons, even when nothing was milled.
// A new hero gets their own books. A sale and a later repurchase both count.
const shopBalance = r => r.receipts + r.extra + r.sold - r.cost - r.paid - r.taken;
function shopCarry(D) {
  for (const r of D.current.books || []) {
    const totals = D.balances ||= [];
    let t = totals.find(x => x.bid === r.bid && x.g === r.g);
    if (!t) { t = { bid: r.bid, g: r.g, net: 0 }; totals.push(t); }
    t.net += shopBalance(r);
  }
}
function shopSummary(r) {
  const t = shopTotals(r);
  return { k: 'business', bid: r.bid, kind: r.kind, g: r.g, ...t,
    text: `${SHOP_NAME[r.kind]} — поступило ${shopGrain(t.receipts + t.extra)}, за работу ${shopGrain(t.paid)}` +
      (t.taken ? `, присвоено ${shopGrain(t.taken)}` : '') + (t.cost ? `, вложено ${shopGrain(t.cost)}` : '') +
      (t.sold ? `, от продажи ${shopGrain(t.sold)}` : '') + `. Для двора ${t.net > 0 ? '+' : ''}${shopGrain(t.net)} зерна.` };
}
function shopLine(S, b, text, who) {
  S.hero.daylife.current.lines.push({ k: 'business', t: S.tick, bid: b.id, kind: b.kind, who: who ?? null, text });
}
function heroBusiness(S) {
  const a = heroDeciding(S), g = a && S._g.get(a.group), H = S.hero, owned = [], offers = [];
  if (!g?.home || g.dead || a.age < 18 || unfree(a)) return { owned, offers };
  const here = !awayOf(S, a);
  for (const b of g.builds || []) {
    if (!shopOpen(b)) continue;
    const owner = ownerOf(S, b);
    if (!owner || owner.group !== g.id || owner.age < 18 || unfree(owner)) continue;
    const pledged = b.keepShop?.by === owner.id && b.keepShop.until > S.tick ? b.keepShop.until : null;
    const item = { pledged, bid: b.id, kind: b.kind, title: SHOP_NAME[b.kind], owner: owner.id, name: owner.name,
      where: { g: g.id, x: b.x, y: b.y }, worn: b.state === 'worn', expanded: !!b.service };
    if (b.familyWork) {
      Object.assign(item, { state: b.state, progress: b.prog / b.need, processed: b.processed, earned: b.earned });
      if (b.state === 'building' || b.kind !== 'tavern') {
        if (owner === a) {
          const r = H.daylife?.current.books?.find(x => x.g === g.id && x.bid === b.id);
          const net = H.daylife?.balances?.find(x => x.g === g.id && x.bid === b.id)?.net || 0;
          owned.push({ ...item, balance: dayRound(net + (r ? shopBalance(r) : 0)), current: r ? shopTotals(r) : null,
            hands: [], manager: null, release: null, expand: null, sell: null, exit: null });
        }
        continue;
      }
    }
    const cmd = (op, args = {}) => ({ kind: 'business', args: { by: a.id, g: g.id, bid: b.id, op, owner: owner.id, rev: b.saleRev || 0, ...args } });
    const { buyer, bid, price, why, matchable, willing } = shopMarket(S, g, b, a, owner);
    if (a !== owner) {
      if (pledged || !here || !willing || !shopHere(S, a, owner) || daylifeBusy(S, owner.id)) continue;
      const contest = matchable && a.wealth >= bid ? {
        price: bid, title: `Дать столько же, сколько ${buyer.name} — ${fmtM(bid)} зерна`,
        risk: `${owner.name} выберет одного из двоих. Кому больше доверяет, у того больше шансов. Победитель обязуется год не продавать и не закрывать дело. Проигравший ничего не платит.`,
        cmd: cmd('match', { who: buyer.id, price: bid }) } : null;
      offers.push({ ...item, price, contest, rival: buyer?.id ?? null, rivalPrice: bid,
        why: `${owner.name} ${why}.` + (buyer ? ` ${buyer.name} даёт ${fmtM(bid)} зерна.` : ''),
        risk: item.worn ? 'Здание изношено. Без починки можно потерять вложение.' :
          b.kind === 'mill' ? 'Без урожая не будет и платы за помол.' : 'Если жрец запретит пить, корчма закроется.',
        cmd: a.wealth >= price ? cmd('buy', { price }) : null });
      continue;
    }
    const h = H.shops?.find(x => x.g === g.id && x.bid === b.id), m = h && S._a.get(h.who);
    const book = H.daylife?.current.books?.find(x => x.g === g.id && x.bid === b.id);
    const previous = H.daylife?.balances?.find(x => x.g === g.id && x.bid === b.id)?.net || 0;
    const hands = [];
    if (here && !h) for (const id of g.members) {
      const p = S._a.get(id);
      if (!shopHere(S, a, p) || daylifeBusy(S, id) || p.bond || (p.trust[a.id] || 0) < -0.25) continue;
      hands.push({ id, name: p.name, skill: p.skill, terms: { ...SHOP_PAY }, wage: a.wealth >= 0.25 ? cmd('hire', { who: id, pay: 'wage' }) : null, share: cmd('hire', { who: id, pay: 'share' }) });
    }
    const service = b.kind === 'mill' ? 'Развозить муку' : 'Подавать горячую еду';
    const expansion = b.kind === 'mill' ? 'Купить вторую телегу' : 'Расширить кухню';
    owned.push({ ...item, service, expansion, balance: dayRound(previous + (book ? shopBalance(book) : 0)), current: book ? shopTotals(book) : null, hands,
      manager: m && shopHere(S, a, m) ? { id: m.id, name: m.name, pay: h.pay, terms: SHOP_PAY[h.pay], nextPay: h.pay === 'wage' ? h.nextPay : null } : null,
      release: here && h ? cmd('release', { who: h.who }) : null,
      expand: here && shopHere(S, a, m) && !b.service && !item.worn && a.wealth >= 4 ? cmd('expand', { who: m.id, price: 4 }) : null,
      sell: here && !pledged && buyer ? { id: buyer.id, name: buyer.name, price: bid, cmd: cmd('sell', { who: buyer.id, price: bid }) } : null,
      exit: here && !pledged ? { title: b.kind === 'mill' ? 'Отдать мельницу общине без платы' : 'Закрыть корчму навсегда', cmd: cmd('exit') } : null });
  }
  return { owned, offers };
}
function shopTransfer(b, buyer, seller, price) {
  buyer.wealth -= price;
  seller.wealth += price;
  b.owner = { type: 'family', id: buyer.id };
  delete b.keepShop;
}
// Reconstruct the legal actions, including the quoted price and the previous owner.
// Never turn a stale offer into a different transfer, even with two intents on one day.
function businessCmd(S, o) {
  if (o.op === 'found') return foundBusiness(S, o);
  const view = heroBusiness(S), rows = view.owned.find(x => x.bid === o.bid);
  const choices = rows ? [rows.release, rows.expand, rows.sell?.cmd, rows.exit?.cmd,
    ...rows.hands.flatMap(p => [p.wage, p.share])] : view.offers.flatMap(x => [x.cmd, x.contest?.cmd]);
  const match = choices.find(c => c && Object.keys(c.args).length === Object.keys(o).length &&
    Object.entries(c.args).every(([k, v]) => o[k] === v));
  if (!match) return { ok: false, why: 'Условия изменились. Проверьте хозяина, цену, запас и свободные руки.' };
  const H = S.hero, a = S._a.get(o.by), g = S._g.get(o.g), b = buildingById(g, o.bid);
  const m = S._a.get(o.op === 'buy' ? o.owner : o.who), acc = SHOP_ACC[b.kind];
  if (o.op === 'match') {
    const seller = S._a.get(o.owner);
    const odds = clamp(0.5 + ((seller.trust[a.id] || 0) - (seller.trust[m.id] || 0)) * 0.4, 0.1, 0.9);
    const won = dramaRoll(S, 'shop:match:' + b.id) < odds;
    const buyer = won ? a : m;
    const text = `За ${acc} дали поровну. ${seller.name} выбирает ${nameCase(buyer, 'accusative')}. Цена — ${shopGrain(o.price)} зерна, год без перепродажи.`;
    daylifeStart(S, a);
    if (won) shopBook(S, a, g, b).cost += o.price;
    shopTransfer(b, buyer, seller, o.price);
    b.keepShop = { by: buyer.id, until: S.tick + 360 };
    b.saleRev = (b.saleRev || 0) + 1;
    shopLine(S, b, text, m.id);
    const ev = note(S, 'deal', text, b.x, b.y, g.hue, { who: [a.id, m.id, seller.id], gs: [g.id], causes: b.ev ? [b.ev] : [] });
    for (const p of [a, m, seller]) bio(S, p, 'deal', text, ev.id);
    return { ok: true, won, said: text, bid: b.id };
  }
  const r = shopBook(S, a, g, b);
  let text;
  if (o.op === 'hire') {
    (H.shops ||= []).push({ bid: b.id, g: g.id, kind: b.kind, who: m.id, pay: o.pay, since: S.tick, nextPay: S.tick + 30 });
    if (o.pay === 'wage') { a.wealth -= 0.25; m.wealth += 0.25; r.paid += 0.25; }
    text = `${m.name} берётся вести ${acc}. Условие — ${SHOP_PAY[o.pay]}.`;
  } else if (o.op === 'expand') {
    a.wealth -= o.price; m.wealth += o.price; r.cost += o.price; b.service = true;
    text = `${m.name} получает ${fmtM(o.price)}, чтобы ${rows.expansion.toLowerCase()}. Теперь можно обслужить вдвое больше людей.`;
  } else {
    if (H.shops) H.shops = H.shops.filter(x => x.bid !== b.id || x.g !== g.id);
    if (o.op === 'release') text = `${m.name} больше не ведёт ${acc}.`;
    if (o.op === 'buy' || o.op === 'sell') {
      const buy = o.op === 'buy', seller = buy ? m : a, buyer = buy ? a : m;
      shopTransfer(b, buyer, seller, o.price);
      if (buy) r.cost += o.price; else r.sold += o.price;
      text = `${buyer.name} покупает ${acc} у ${nameCase(seller, 'genitive')} за ${fmtM(o.price)} зерна.`;
    }
    if (o.op === 'exit') {
      if (b.kind === 'mill') b.owner = { type: 'community', id: g.id };
      else b.closed = S.tick;
      text = `${a.name} ${b.kind === 'mill' ? 'передаёт мельницу общине' : 'закрывает корчму'}.`;
    }
  }
  b.saleRev = (b.saleRev || 0) + 1;
  shopLine(S, b, text, m?.id);
  const ev = note(S, 'deal', text, b.x, b.y, g.hue, { who: m ? [a.id, m.id] : [a.id], gs: [g.id], causes: b.ev ? [b.ev] : [] });
  bio(S, a, 'deal', text, ev.id);
  if (m) bio(S, m, 'deal', text, ev.id);
  return { ok: true, said: text, bid: b.id };
}

// Villages settle on different days. Split each real payment on its own date,
// including tolls from neighbouring villages. Never credit the base income twice.
function shopReceipt(S, g, b, amount, clients) {
  const a = heroDeciding(S);
  if (!a || !shopOpen(b) || b.owner.id !== a.id || a.group !== g.id) return;
  const H = S.hero;
  if (!H.daylife) daylifeStart(S, a).current.grain -= amount;
  const r = shopBook(S, a, g, b);
  r.receipts += amount;
  const h = H.shops?.find(x => x.bid === b.id && x.g === g.id), m = h && S._a.get(h.who);
  if (!shopHere(S, a, m)) return;
  // A miller carries flour to households. An innkeeper serves the drinkers
  // already at the tables. A new cart or kitchen doubles the number served.
  const mill = b.kind === 'mill', fee = mill ? 0.2 : 0.15;
  const capacity = (b.service ? 2 : 1) * (1 + Math.floor(4 * m.skill));
  let extra = 0, n = 0;
  // Rotate the first household at each market instead of charging the same neighbours first.
  for (let i = 0; i < clients.length; i++) {
    const id = clients[(i + Math.floor(S.tick / 30)) % clients.length];
    const p = S._a.get(id);
    if (!p || p === m || p === a || p.group !== g.id || p.age < 16 || p.wealth < 4 + fee ||
        unfree(p) || awayOf(S, p) || (p.trust[a.id] || 0) < -0.25) continue;
    p.wealth -= fee; a.wealth += fee; extra += fee;
    if (++n >= capacity) break;
  }
  const gross = amount + extra, paid = h.pay === 'share' ? gross / 5 : 0;
  const honest = (m.norm + m.coop) / 2 - Math.min(0.4, (m.oathsBroken || 0) * 0.15);
  const risk = clamp(0.24 * (1 - honest) + 0.15 * m.ambition - 0.3 * (m.trust[a.id] || 0) -
    (h.pay === 'share' ? 0.12 : 0), 0, 0.65);
  const room = Math.floor(100 * Math.min(0.5, gross - paid, a.wealth - paid)) / 100;
  const taken = room > 0 && dramaRoll(S, 'shop:' + b.id + ':' + m.id) < risk ? room : 0;
  a.wealth -= paid + taken; m.wealth += paid + taken;
  r.extra += extra; r.customers += n; r.paid += paid; r.taken += taken;
  if (taken) {
    bump(a, m, -0.15);
    shopLine(S, b, `${m.name} берёт сверх договора. Пропало ${shopGrain(taken)}.`, m.id);
  }
}
function shopsDay(S) {
  const H = S.hero, a = !H.dead && S._a.get(H.id);
  if (!a) return;
  H.shops = H.shops.filter(h => {
    const m = S._a.get(h.who), b = shopHolding(S, a, h);
    if (!b || !shopHere(S, a, m)) {
      const why = !b ? 'дело закрылось или сменило хозяина' : !m ? 'управляющий умер' : 'управляющий больше не на месте';
      shopLine(S, { id: h.bid, kind: h.kind }, `${SHOP_NAME[h.kind]}. Поручение снято — ${why}.`, h.who);
      return false;
    }
    if (h.pay !== 'wage') return true;
    if (!H.decide) { h.nextPay++; return true; } // the same pause as other delegated decisions
    if (S.tick < h.nextPay) return true;
    if (a.wealth < 0.25) {
      bump(m, a, -0.2);
      shopLine(S, b, `${m.name} уходит. На новый месяц платы не хватило.`, m.id);
      return false;
    }
    h.nextPay += 30;
    a.wealth -= 0.25; m.wealth += 0.25;
    shopBook(S, a, S._g.get(h.g), b).paid += 0.25;
    return true;
  });
}

// A family can start with its own logs or buy the missing loads at the yard price.
// A quoted spot is a suggestion. On the day of the order, check the actual footprint again.
const FOUND_SHOPS = ['smokehouse', 'loom', 'tavern'];
function foundTerms(S, V, kind) {
  const { a, g } = V, K = BUILD_KINDS[kind], wood = K.wood;
  const own = Math.min(wood, Math.max(0, S.hero?.logs || 0)), buy = wood - own;
  const grain = kind === 'tavern' ? 2 : 1, price = grain + buy;
  const no = V.why || (a.age < 18 ? 'Дождитесь совершеннолетия.' :
    V.away || a.car || a.war ? 'Сперва вернитесь домой.' :
    a.bond ? 'Сперва рассчитайтесь с хозяином.' :
    g.thin ? 'Пока деревня голодает, лес не продают.' :
    g.familySite || S.hero.raise?.site ? 'Сначала закончите начатую стройку.' :
    worksAt(g, kind) || g.site?.kind === kind || S.hero.build?.k === kind ? 'В деревне уже есть такое дело или стройка.' :
    kind === 'tavern' && g.priestRule && S.faiths?.[g.faith]?.zeal === 'fanatic' ? 'Жрец не дозволит открыть корчму.' :
    buy > g.wood ? 'Не хватает брёвен. Нарубите леса.' :
    a.wealth < price ? 'Зерна на постройку и покупку леса пока мало.' : '');
  return { kind, title: SHOP_NAME[kind], wood, own, buy, grain, price, no };
}
function foundSpot(S, V, k, x, y, angle) {
  if (![x, y, angle].every(Number.isFinite)) return { ok: false, why: 'Укажите место на карте.' };
  const p = { x, y, angle }, { g } = V;
  const why = raiseGround(S, g, null, BUILD_KINDS[k], p, g.home, COMMON_FAR, 'Слишком далеко от деревни.');
  if (why) return { ok: false, why };
  const good = [], bad = [], against = [], glad = [];
  if (k === 'smokehouse') {
    if (g.houses.some(h => !h.ruined && dist(p, h) < 18)) bad.push('Дым пойдёт в окна.');
    else good.push('Дым не заденет соседей.');
  }
  return { ok: true, good, bad, against, glad };
}
function businessCanFound(S) {
  const V = raiseHero(S), g = V.g;
  return FOUND_SHOPS.map(k => {
    const row = foundTerms(S, V, k), spot = !row.no && raiseSpot(S, k, 'business') || null;
    if (!row.no && !spot) row.no = 'У деревни нет свободного места.';
    const smoke = k === 'smokehouse', weave = k === 'loom';
    const why = smoke ? (g?.freshFood > 0 ? 'Улов можно сберечь до зимы без соли.' : 'Для первой закладки нужны рыба или мясо.') :
      weave ? (g?.wool > 0 ? 'Из шерсти выйдет тёплая одежда.' : 'Нужна шерсть от стрижки или с торга.') :
      g?.grain > 0 ? 'Есть зерно, чтобы сварить пиво для соседей.' : 'Варить пиво пока не из чего.';
    const forecast = smoke ? 'Десятая часть каждой закладки.' : weave ? 'Четверть меры зерна за меру ткани.' :
      'Восемь сотых меры с кружки.';
    const income = !g ? 0 : smoke ? (g.wood - row.buy >= 2 ? Math.min(g.freshFood || 0, 3 + g.members.length * 0.6) / 10 : 0) :
      weave ? Math.max(0, Math.min((g.wool || 0) / 2, 0.75, g.treasury - g.members.length, g.grain || 0)) :
      Math.min(Math.floor((g.grain || 0) / 0.07), g.members.filter(id => {
        const m = S._a.get(id);
        return m && m !== V.a && m.age >= 16 && m.sex === 'm' && m.wealth > 4;
      }).length * 0.35) * 0.08;
    const cmd = spot && { kind: 'business', args: { op: 'found', by: V.a.id, kind: k, price: row.price, x: spot.x, y: spot.y, ang: spot.angle } };
    return { ...row, why, forecast, income: dayRound(income), spot, cmd };
  });
}
function foundBusiness(S, o) {
  const V = raiseHero(S), { a, g } = V;
  if (!a || a.id !== o.by || !FOUND_SHOPS.includes(o.kind)) return { ok: false, why: 'Дело закладывает сам хозяин.' };
  const t = foundTerms(S, V, o.kind);
  if (o.price != null && o.price !== t.price) return { ok: false, why: 'Цена леса изменилась. Проверьте запас.' };
  if (t.no) return { ok: false, why: t.no };
  const angle = o.ang ?? 0, check = foundSpot(S, V, o.kind, o.x, o.y, angle);
  if (!check.ok) return check;
  const K = BUILD_KINDS[o.kind], site = { kind: o.kind, x: o.x, y: o.y, angle, started: S.tick };
  site.entrance = raiseFace(site, K.fp[1] / 2 + 1);
  const b = addBuilding(S, g, site, { owner: { type: 'family', id: a.id }, familyWork: true,
    state: 'building', wood: K.wood, got: K.wood, prog: 0, need: K.need, processed: 0, earned: 0 });
  g.familySite = b.id;
  S._fpTaken = null;
  shopBook(S, a, g, b).cost += t.price;
  S.hero.logs = (S.hero.logs || 0) - t.own;
  a.wealth -= t.price;
  g.wood -= t.buy;
  g.treasury += t.price;
  const said = 'Вы закладываете ' + SHOP_ACC[b.kind] + '. За лес и работу — ' + shopGrain(t.price) + '.';
  shopLine(S, b, said);
  b.ev = note(S, 'build', a.name + ' закладывает ' + SHOP_ACC[b.kind], b.x, b.y, g.hue, { who: [a.id], gs: [g.id] }).id;
  return { ok: true, bid: b.id, said, x: b.x, y: b.y };
}
function familyBuildDay(S, g) {
  const b = buildingById(g, g.familySite);
  if (!b || b.state !== 'building') { delete g.familySite; return; }
  buildingHeir(S, g, b);
  const a = ownerOf(S, b);
  if (b.closed || !a) { b.state = 'ruin'; delete g.familySite; S._fpTaken = null; return; }
  if (a.car || a.war || awayOf(S, a) || unfree(a) || g.thin) return;
  const cs = constructionSeason(S, g);
  if (cs === 'frozen' && b.prog < b.need * 0.2) return;
  raiseWork(S, b, cs === 'open' ? 1 : 0.6);
  if (b.prog < b.need) return;
  b.state = 'standing'; b.built = S.tick; b.due = S.tick + 360 * b.life;
  delete g.familySite;
  if (b.kind === 'tavern') millStats(S).taverns++;
  else g.familyWorks = true;
  const text = a.name + ' открывает ' + SHOP_ACC[b.kind] + '.';
  const ev = note(S, 'built', text, b.x, b.y, g.hue, { who: [a.id], gs: [g.id], causes: [b.ev] });
  bio(S, a, 'build', text, ev.id);
  if (deciding(S, a)) { shopBook(S, a, g, b); shopLine(S, b, text); }
}

// Before salt and spoilage. Cured food stays a subset of the common store.
// Payment comes out of the same store and is booked exactly once.
function familyProcess(S, g, fresh) {
  let smoked = 0, share = 0, wages = 0;
  for (const b of g.builds) {
    if (!b.familyWork || b.kind === 'tavern' || b.closed || !['standing', 'worn'].includes(b.state)) continue;
    buildingHeir(S, g, b);
    const a = ownerOf(S, b);
    if (b.closed || !a || awayOf(S, a) || unfree(a)) continue;
    if (deciding(S, a)) shopBook(S, a, g, b);
    let fee;
    if (b.kind === 'smokehouse') {
      if (g.wood < 2) continue;
      const x = Math.min(fresh - smoked, 3 + g.members.length * 0.6);
      if (x < 0.1) continue;
      g.wood -= 0.4;
      fee = x / 10;
      smoked += x - fee;
      b.kept = (b.kept || 0) + x - fee;
      b.processed += x;
      share += fee;
    } else {
      const wool = Math.min(g.wool || 0, 1.5, Math.max(0, g.treasury - g.members.length) * 2, (g.grain || 0) * 2);
      if (wool < 0.1) continue;
      g.wool -= wool;
      g.cloth = (g.cloth || 0) + wool * 2;
      b.made = (b.made || 0) + wool * 2;
      b.processed += wool;
      fee = wool / 2;
      wages += fee;
    }
    g.treasury -= fee;
    a.wealth += fee;
    b.earned += fee;
    if (deciding(S, a)) shopReceipt(S, g, b, fee, []);
  }
  return { smoked, share, wages };
}
