// Семейное дело. Единственный титул — b.owner у настоящей постройки.
// Заключённый наём принадлежит нынешнему хозяину, пристройка — самому зданию.
const SHOP_NAME = { mill: 'Мельница', tavern: 'Корчма', loom: 'Ткацкая мастерская', smokehouse: 'Коптильня' };
const SHOP_ACC = { mill: 'мельницу', tavern: 'корчму', loom: 'ткацкую мастерскую', smokehouse: 'коптильню' };
function shopGrain(v) {
  const n = dayRound(v);
  return String(n).replace('.', ',') + ' ' + (Number.isInteger(n) ? pl(Math.abs(n), 'мера', 'меры', 'мер') : 'меры');
}
const SHOP_PAY = { wage: 'четверть меры вперёд каждые 30 дней', share: 'пятая часть выручки' };
const shopOpen = b => b && (MILL_WORKS.has(b.kind) || b.familyWork) && b.owner?.type === 'family' && !['ruin', 'burned'].includes(b.state) && !b.closed;
const shopHere = (S, a, m) => dayAvailable(S, a, m) && m.age >= 18;
function shopHolding(S, a, h) {
  const g = S._g.get(h.g), b = g && !g.dead && g.builds?.find(x => x.id === h.bid);
  return a && shopOpen(b) && b.owner.id === a.id && (a.group === h.g || b.familyWork) ? b : null;
}
function shopBusy(S, id) {
  const H = S.hero, a = H?.shops?.length && !H.dead && S._a.get(H.id);
  return !!(a && H.shops.some(h => h.who === id && shopHolding(S, a, h) && (shopHere(S, a, S._a.get(id)) || familyManagerHere(S, S._g.get(h.g), a, S._a.get(id)))));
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
  if (!a || a.age < 18 || unfree(a)) return { owned, offers };
  const here = !awayOf(S, a);
  for (const b of g?.home && !g.dead ? g.builds || [] : []) {
    if (!shopOpen(b)) continue;
    const owner = ownerOf(S, b);
    if (!owner || owner.group !== g.id || owner.age < 18 || unfree(owner)) continue;
    const pledged = b.keepShop?.by === owner.id && b.keepShop.until > S.tick ? b.keepShop.until : null;
    const item = { pledged, bid: b.id, kind: b.kind, title: SHOP_NAME[b.kind], owner: owner.id, name: owner.name,
      where: { g: g.id, x: b.x, y: b.y }, worn: b.state === 'worn', expanded: !!b.service };
    if (b.familyWork) {
      Object.assign(item, { state: b.state, progress: b.prog / b.need, processed: b.processed, earned: b.earned, ...familySeasonView(S, g, b) });
      if (b.state === 'building') {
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
      if (b.familyWork && b.kind !== 'tavern' || pledged || !here || !willing || !shopHere(S, a, owner) || daylifeBusy(S, owner.id)) continue;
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
      if (!shopHere(S, a, p) || daylifeBusy(S, id) || familySupplierReserved(S,null,id) || b.familyWork && p.role === 'leader' || p.bond || (p.trust[a.id] || 0) < -0.25) continue;
      hands.push({ id, name: p.name, skill: p.skill, terms: { ...SHOP_PAY }, wage: a.wealth >= 0.25 ? cmd('hire', { who: id, pay: 'wage' }) : null, share: cmd('hire', { who: id, pay: 'share' }) });
    }
    const service = b.kind === 'mill' ? 'Развозить муку' : b.kind === 'tavern' ? 'Подавать горячую еду' : null;
    const expansion = b.kind === 'mill' ? 'Купить вторую телегу' : b.kind === 'tavern' ? 'Расширить кухню' : null;
    owned.push({ ...item, service, expansion, balance: dayRound(previous + (book ? shopBalance(book) : 0)), current: book ? shopTotals(book) : null, hands,
      manager: m && shopHere(S, a, m) ? { id: m.id, name: m.name, pay: h.pay, terms: SHOP_PAY[h.pay], nextPay: h.pay === 'wage' ? h.nextPay : null } : null,
      release: here && h ? cmd('release', { who: h.who }) : null,
      expand: expansion && here && shopHere(S, a, m) && !b.service && !item.worn && a.wealth >= 4 ? cmd('expand', { who: m.id, price: 4 }) : null,
      sell: here && !pledged && !b.supply?.trip && buyer ? { id: buyer.id, name: buyer.name, price: bid, cmd: cmd('sell', { who: buyer.id, price: bid }) } : null,
      exit: here && !pledged && !b.supply?.trip ? { title: b.kind === 'mill' ? 'Отдать мельницу общине без платы' : 'Закрыть дело навсегда', cmd: cmd('exit') } : null, ...(b.familyWork ? familyActions(S, g, b, a, cmd) : {}) });
  }
  for (const o of S.groups) if (o !== g && o.home && !o.dead) for (const b of o.builds || []) {
    if (!b.familyWork || !shopOpen(b) || b.owner.id !== a.id) continue;
    const r = H.daylife?.current.books?.find(x => x.g === o.id && x.bid === b.id);
    const net = H.daylife?.balances?.find(x => x.g === o.id && x.bid === b.id)?.net || 0;
    const cmd = (op, args = {}) => ({ kind: 'business', args: { by: a.id, g: o.id, bid: b.id, op, owner: a.id, rev: b.saleRev || 0, ...args } });
    const h = H.shops?.find(x => x.g === o.id && x.bid === b.id), m = h && S._a.get(h.who);
    const manager = familyManagerHere(S, o, a, m) ? { id: m.id, name: m.name, pay: h.pay, terms: SHOP_PAY[h.pay], nextPay: h.nextPay } : null;
    const buyer = manager && familyRemoteBuyer(S, o, b, a);
    owned.push({ bid: b.id, kind: b.kind, title: SHOP_NAME[b.kind], owner: a.id, name: a.name, remote: true, village: o.name,
      where: { g: o.id, x: b.x, y: b.y }, state: b.state, progress: b.prog / b.need,
      processed: b.processed, earned: b.earned, ...familySeasonView(S, o, b),
      balance: dayRound(net + (r ? shopBalance(r) : 0)), current: r ? shopTotals(r) : null,
      hands: [], manager, release: !awayOf(S, a) && manager ? cmd('release', { who: manager.id }) : null, expand: null,
      sell: !awayOf(S, a) && !b.supply?.trip && buyer ? { id: buyer.m.id, name: buyer.m.name, price: buyer.price, cmd: cmd('sell', { who: buyer.m.id, price: buyer.price }) } : null,
      exit: !awayOf(S, a) && !b.supply?.trip && manager ? { title: 'Поручить управляющему закрыть дело', cmd: cmd('exit') } : null,
      ...familyActions(S, o, b, a, cmd) });
  }
  return { owned, offers, lost: (H.familyLost || []).map(x => structuredClone(x)) };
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
  const view = heroBusiness(S), rows = view.owned.find(x => x.bid === o.bid && x.where.g === o.g);
  const choices = rows ? [rows.release, rows.expand, rows.sell?.cmd, rows.exit?.cmd,
    ...rows.hands.flatMap(p => [p.wage, p.share]), ...(rows.actions || []).map(x => x.cmd)] : view.offers.flatMap(x => [x.cmd, x.contest?.cmd]);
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
  if (b.familyWork && ['return', 'batch', 'procure', 'buyFuel', 'supply', 'market', 'delegate', 'serve', 'upkeep', 'collect'].includes(o.op)) return familyAction(S, a, g, b, o);
  const r = shopBook(S, a, g, b);
  let text;
  if (o.op === 'hire') {
    (H.shops ||= []).push({ bid: b.id, g: g.id, kind: b.kind, who: m.id, pay: o.pay, since: S.tick, nextPay: S.tick + 30 });
    if (o.pay === 'wage') { a.wealth -= 0.25; m.wealth += 0.25; r.paid += 0.25; if (b.familyWork) familyBookAdd(S, b, { paid: 0.25 }); }
    if (b.familyWork) m.job = 'craft';
    text = `${m.name} берётся вести ${acc}. Условие — ${SHOP_PAY[o.pay]}.`;
  } else if (o.op === 'expand') {
    a.wealth -= o.price; m.wealth += o.price; r.cost += o.price; b.service = true;
    text = `${m.name} получает ${fmtM(o.price)}, чтобы ${rows.expansion.toLowerCase()}. Теперь можно обслужить вдвое больше людей.`;
  } else {
    if (H.shops) { if (b.familyWork) for (const h of H.shops.filter(h => h.bid === b.id && h.g === g.id)) { const w = S._a.get(h.who); if (w?.job === 'craft') w.job = 'gather'; } H.shops = H.shops.filter(x => x.bid !== b.id || x.g !== g.id); }
    if (o.op === 'release') { if (b.familyWork) familyCancelSupply(S,b); if (b.familyWork && m?.job === 'craft') m.job = 'gather'; text = `${m.name} больше не ведёт ${acc}.`; }
    if (o.op === 'buy' || o.op === 'sell') {
      const buy = o.op === 'buy', seller = buy ? m : a, buyer = buy ? a : m;
      shopTransfer(b, buyer, seller, o.price);
      if (buy) r.cost += o.price; else r.sold += o.price;
      if (b.familyWork) { if (!buy && b.cash) { a.wealth+=b.cash; familyBookAdd(S,b,{withdrawn:b.cash}); b.cash=0; } delete b.supply; delete b.marketOrder; delete b.remoteMandate; familyBookAdd(S, b, buy ? { cost: o.price } : { assetSold: o.price }); }
      text = `${buyer.name} покупает ${acc} у ${nameCase(seller, 'genitive')} за ${fmtM(o.price)} зерна.`;
    }
    if (o.op === 'exit') {
      if (b.kind === 'mill') b.owner = { type: 'community', id: g.id };
      else b.closed = S.tick;
      if (b.familyWork) { if (b.cash) { a.wealth+=b.cash; familyBookAdd(S,b,{withdrawn:b.cash}); b.cash=0; } delete b.supply; delete b.marketOrder; delete b.remoteMandate; familyBookAdd(S, b, {}); }
      text = `${a.name} ${b.kind === 'mill' ? 'передаёт мельницу общине' : 'закрывает ' + acc}.`;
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
  if (!a || !shopOpen(b) || b.owner.id !== a.id || a.group !== g.id && !b.familyWork) return;
  const H = S.hero;
  if (!H.daylife) daylifeStart(S, a).current.grain -= amount;
  const r = shopBook(S, a, g, b);
  r.receipts += amount;
  const h = H.shops?.find(x => x.bid === b.id && x.g === g.id), m = h && S._a.get(h.who);
  if (b.familyWork ? familyOperator(S, g, b).manager !== m || !m : !shopHere(S, a, m)) return;
  if (b.familyWork && b.kind !== 'tavern') {
    const paid = h.pay === 'share' ? amount / 5 : 0;
    a.wealth -= paid; m.wealth += paid; r.paid += paid;
    familyBookAdd(S, b, { paid });
    return;
  }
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
  if (b.familyWork) { b.earned += extra; familyBookAdd(S, b, { earned: extra, paid: paid + taken }); }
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
    if (!b || (b.familyWork ? !familyManagerHere(S, S._g.get(h.g), a, m) : !shopHere(S, a, m))) {
      if (b?.familyWork) familyCancelSupply(S,b);
      if (m?.job === 'craft' && FOUND_SHOPS.includes(h.kind)) m.job = 'gather';
      const why = !b ? 'дело закрылось или сменило хозяина' : !m ? 'управляющий умер' : 'управляющий больше не на месте';
      shopLine(S, { id: h.bid, kind: h.kind }, `${SHOP_NAME[h.kind]}. Поручение снято — ${why}.`, h.who);
      return false;
    }
    if (h.pay !== 'wage') return true;
    if (!H.decide) { h.nextPay++; return true; } // the same pause as other delegated decisions
    if (S.tick < h.nextPay) return true;
    if (a.wealth < 0.25) {
      bump(m, a, -0.2);
      if (b.familyWork) familyCancelSupply(S,b);
      if (b.familyWork && m.job === 'craft') m.job = 'gather';
      shopLine(S, b, `${m.name} уходит. На новый месяц платы не хватило.`, m.id);
      return false;
    }
    h.nextPay += 30;
    a.wealth -= 0.25; m.wealth += 0.25;
    shopBook(S, a, S._g.get(h.g), b).paid += 0.25;
    if (b.familyWork) familyBookAdd(S, b, { paid: 0.25 });
    return true;
  });
  // The contract books real stock throughout the month, not a fictitious monthly haul.
  if (H.decide) for (const h of H.shops) {
    const g = S._g.get(h.g), b = g && shopHolding(S, a, h);
    if (b?.familyWork) { familyLegacy(S,b); familySupplyDay(S, a, g, b); }
  }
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
    buy > g.wood ? `Нужно ${raiseLogs(wood)}; у вас ${raiseLogs(own)}, в деревне ${raiseLogs(g.wood || 0)}. Не хватает ${raiseLogs(buy - (g.wood || 0))}.` :
    a.wealth < price ? `Нужно ${shopGrain(price)} зерна; у вас ${shopGrain(a.wealth)}. Не хватает ${shopGrain(price - a.wealth)}.` : '');
  return { kind, title: SHOP_NAME[kind], wood, own, buy, grain, price, no,
    needWood: wood, haveWood: own, villageWood: g?.wood || 0, needGrain: price, haveGrain: dayRound(a?.wealth || 0) };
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
  familyBookAdd(S, b, { cost: t.price });
  S.hero.logs = (S.hero.logs || 0) - t.own;
  a.wealth -= t.price;
  g.wood -= t.buy;
  g.treasury += t.price; g.grain = (g.grain || 0) + t.price;
  const said = 'Вы закладываете ' + SHOP_ACC[b.kind] + '. За лес и работу — ' + shopGrain(t.price) + '.';
  shopLine(S, b, said);
  b.ev = note(S, 'build', a.name + ' закладывает ' + SHOP_ACC[b.kind], b.x, b.y, g.hue, { who: [a.id], gs: [g.id] }).id;
  return { ok: true, bid: b.id, said, x: b.x, y: b.y };
}
function familyBuildDay(S, g) {
  const b = buildingById(g, g.familySite);
  if (!b || b.state !== 'building') { delete g.familySite; return; }
  if (!familyAwaitHeir(S, b)) buildingHeir(S, g, b);
  if (familyAwaitHeir(S, b) && ownerOf(S,b)?.group !== g.id) return;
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
  g.familyWorks = true;
  const text = a.name + ' открывает ' + SHOP_ACC[b.kind] + '.';
  const ev = note(S, 'built', text, b.x, b.y, g.hue, { who: [a.id], gs: [g.id], causes: [b.ev] });
  bio(S, a, 'build', text, ev.id);
  familyBookAdd(S, b, {});
  if (deciding(S, a)) { shopBook(S, a, g, b); shopLine(S, b, text); }
}

// The building, rather than the currently played character, owns the ledger.
const familyBlank = key => ({ key, processed: 0, earned: 0, paid: 0, cost: 0, traded: 0 });
function familyBookAdd(S, b, amounts) {
  const key = seasonKey(S), B = b.familyBook ||= { current: familyBlank(key), previous: null, total: familyBlank(null), reputation: 0 };
  if (B.current.key !== key) {
    B.previous = B.current.key === key - 1 ? B.current : familyBlank(key - 1);
    B.current = familyBlank(key);
  }
  for (const k of Object.keys(amounts)) {
    B.current[k] = (B.current[k] || 0) + amounts[k];
    B.total[k] = (B.total[k] || 0) + amounts[k];
  }
  return B;
}
function familyManagerHere(S, g, owner, m) {
  return !!(g && owner && m && owner.id !== m.id && m.group === g.id && m.age >= 18 &&
    !unfree(m) && !m.bond && !awayOf(S, m) && m.role !== 'leader');
}
function familyOperator(S, g, b) {
  const owner = ownerOf(S, b);
  if (b.closed || b.state === 'ruin' || b.state === 'burned') return { owner, worker: null, why: 'Дело закрыто.' };
  if (b.state === 'building') return { owner, worker: null, why: 'Стройка ещё не закончена.' };
  const h = owner && S.hero?.id === owner.id && S.hero.shops?.find(x => x.bid === b.id && x.g === g.id);
  const m = h && S._a.get(h.who), manager = familyManagerHere(S, g, owner, m) && !(m.rite?.until > S.tick) ? m : null;
  if (manager) return { owner, worker: manager, manager, why: '' };
  if (!owner) return { owner, worker: null, why: 'Нет хозяина.' };
  if (owner.group !== g.id) return { owner, worker: null, why: 'Хозяин живёт в другой деревне.' };
  if (awayOf(S, owner) || unfree(owner)) return { owner, worker: null, why: 'Хозяин в отъезде или неволе.' };
  if (owner.rite && owner.rite.until > S.tick || owner.role === 'leader' && owner.job === 'lead' ||
      deciding(S, owner) && ['help', 'rule', 'trade', 'guard', 'learn'].includes(S.hero.task?.k))
    return { owner, worker: null, why: 'Хозяин занят другим делом.' };
  return { owner, worker: owner, why: '' };
}
function familyIdle(S, g, b, op = familyOperator(S, g, b)) {
  if (op.why) return op.why;
  if (g.thin) return 'Деревня голодает.';
  if (b.kind === 'smokehouse') {
    if ((g.freshFood || 0) < 0.1) return 'Нет свежего улова.';
    if ((g.wood || 0) < 2 && (b.fuelStock || 0) < 0.4) return 'Нет дров для копчения.';
  } else if (b.kind === 'loom') {
    if ((g.wool || 0) < 0.1) return 'Нет шерсти.';
    if (Math.min((g.treasury - g.members.length) * 2, (g.grain || 0) * 2) < 0.1) return 'Нет зерна для платы.';
  } else if (b.kind === 'tavern') {
    if ((g.grain || 0) < 0.07 || g.treasury < 0.07) return 'Нет зерна для пива.';
    if (!g.members.some(id => { const m = S._a.get(id); return m && m !== op.owner && m.age >= 16 && m.sex === 'm' && m.wealth > 4 && !awayOf(S, m); })) return 'Нет посетителей.';
  }
  return '';
}
function familySeasonView(S, g, b) {
  const key = seasonKey(S), B = b.familyBook;
  const now = B?.current.key === key ? B.current : familyBlank(key);
  const prev = B?.current.key === key - 1 ? B.current : B?.previous?.key === key - 1 ? B.previous : familyBlank(key - 1);
  const op = familyOperator(S, g, b), idleWhy = familyIdle(S, g, b, op) || (b.idleWhy === 'Нет посетителей в этот месяц.' ? b.idleWhy : '');
  return { processedSeason: dayRound(now.processed), earnedSeason: dayRound(now.earned), paidSeason: dayRound(now.paid),
    processedLastSeason: dayRound(prev.processed), earnedLastSeason: dayRound(prev.earned), paidLastSeason: dayRound(prev.paid),
    idleWhy, managerName: op.manager?.name || null, reputation: B?.reputation || 0,
    lifetime: B ? { ...B.total } : familyBlank(null) };
}
function familyReceipt(S, g, b, op, processed, earned, traded = 0) {
  const B = familyBookAdd(S, b, { processed, earned, traded });
  if (processed || traded) B.reputation++;
  b.processed += processed;
  b.earned += earned;
  if (processed) b.lastBatch = { t: S.tick, worker: op.worker.id, processed, earned, traded };
  if (deciding(S, op.owner)) {
    shopBook(S, op.owner, g, b);
    if (earned) {
      const before = op.owner.wealth;
      shopReceipt(S, g, b, earned, []);
      if (b.remoteMandate && op.manager?.id === b.remoteMandate.who) {
        const net = Math.max(0, earned + op.owner.wealth - before);
        op.owner.wealth -= net; b.cash = (b.cash || 0) + net;
      }
    }
  }
}
// Before salt and spoilage. The processed fish and cloth are subsets of the village
// stock, not separate piles of food. The owner's tenth is taken only once.
function familyProcess(S, g, fresh, grain) {
  let smoked = 0, share = 0, wages = 0;
  for (const b of g.builds) {
    if (!b.familyWork || b.kind === 'tavern' || b.closed || !['standing', 'worn'].includes(b.state)) continue;
    if (!familyAwaitHeir(S, b)) buildingHeir(S, g, b);
    familyBookAdd(S, b, {});
    const op = familyOperator(S, g, b);
    b.idleWhy = familyIdle(S, g, b, op);
    if (deciding(S, op.owner)) shopBook(S, op.owner, g, b);
    if (b.idleWhy) continue;
    let fee, x;
    if (b.kind === 'smokehouse') {
      x = Math.min(fresh - smoked - share, 3 + g.members.length * 0.6);
      if (x < 0.1) { b.idleWhy = 'Нет свежего улова.'; continue; }
      if ((b.fuelStock || 0) >= 0.4) b.fuelStock -= 0.4; else g.wood -= 0.4;
      fee = x / 10;
      smoked += x - fee;
      b.kept = (b.kept || 0) + x - fee;
      b.inventory = (b.inventory || 0) + x - fee;
      share += fee;
    } else {
      x = Math.min(g.wool || 0, 1.5, Math.max(0, g.treasury - g.members.length) * 2, Math.max(0, grain - wages) * 2);
      if (x < 0.1) { b.idleWhy = 'Нет шерсти или зерна для платы.'; continue; }
      g.wool -= x;
      g.cloth = (g.cloth || 0) + x * 2;
      b.made = (b.made || 0) + x * 2;
      b.inventory = (b.inventory || 0) + x * 2;
      fee = x / 2;
      wages += fee;
    }
    g.treasury -= fee;
    op.owner.wealth += fee;
    familyReceipt(S, g, b, op, x, fee);
  }
  return { smoked, share, wages };
}

function familyAwaitHeir(S, b) {
  return b.familyWork && (S.hero?.id === b.owner.id || b.absentee && S._a.has(b.owner.id));
}
function familyShopInherit(S, H0, H) {
  const a = S._a.get(H.id);
  if (!a || S._a.has(H0.id)) return;
  if (H0.familyLost) H.familyLost = H0.familyLost.map(x => ({ ...structuredClone(x), owner: a.id }));
  const inherited = new Set();
  for (const g of S.groups) for (const b of g.builds || []) {
    if (!b.familyWork || !shopOpen(b) || b.owner.id !== H0.id) continue;
    if (g.dead) continue;
    if (a.group !== g.id) b.absentee = true; else delete b.absentee;
    b.owner = { type: 'family', id: a.id };
    b.saleRev = (b.saleRev || 0) + 1;
    delete b.keepShop;
    familyCancelSupply(S,b); delete b.marketOrder; delete b.remoteMandate;
    b.inheritedFrom = { id: H0.id, t: S.tick };
    if (H0.craft) {
      const dead = personOf(S, H0.id);
      if (dead) (H.familyLegacy ||= []).push({ of:H0.id,name:dead.name,sex:dead.sex,bid:b.id,k:b.kind,buyer:H0.craft.buyer||0,folk:(H0.craft.folk||[]).slice() });
    }
    inherited.add(g.id + ':' + b.id);
    bio(S, a, 'inherit', `Наследует ${SHOP_ACC[b.kind]} вместе с книгой дела.`);
    const h = H0.shops?.find(x => x.g === g.id && x.bid === b.id);
    if (h && familyManagerHere(S, g, a, S._a.get(h.who))) (H.shops ||= []).push({ ...h, nextPay: Math.max(h.nextPay, S.tick) });
  }
  if (!inherited.size || !H0.daylife) return;
  const D = daylifeStart(S, a), old = H0.daylife;
  D.balances = (old.balances || []).filter(r => inherited.has(r.g + ':' + r.bid)).map(r => ({ ...r }));
  for (const r of old.current.books || []) if (inherited.has(r.g + ':' + r.bid)) {
    if (old.current.key === D.current.key) (D.current.books ||= []).push({ ...r });
    else {
      let t = D.balances.find(x => x.g === r.g && x.bid === r.bid);
      if (!t) D.balances.push(t = { bid: r.bid, g: r.g, net: 0 });
      t.net += shopBalance(r);
    }
  }
}
function familyWorkerAt(S, g, m) {
  const H = S.hero;
  const h = H?.shops?.find(x => x.g === g.id && x.who === m.id);
  if (!h) return null;
  const b = buildingById(g, h.bid);
  return b?.familyWork && familyOperator(S, g, b).manager === m ? b : null;
}
// Trade a surplus at a real fair (both villages are present). Grain is the means
// of payment: buyer's grain goes to the village and to the family as commission.
function familyFairTrade(S, fair, villages) {
  for (const g of villages) {
    if (!g.familyWorks || g.thin) continue;
    for (const b of g.builds.slice().sort((a,b)=>Number(b.marketOrder?.until>S.tick)-Number(a.marketOrder?.until>S.tick))) {
      if (!b.familyWork || !['smokehouse', 'loom'].includes(b.kind) || !shopOpen(b) || b.state === 'building') continue;
      const op = familyOperator(S, g, b);
      if (!op.worker) continue;
      const cloth = b.kind === 'loom', k = cloth ? 'cloth' : 'curedFood';
      const stock = Math.max(0, g[k] || 0), n = g.members.length;
      // Leave winter clothing and two months of food at home. Never sell more
      // than the still existing part of this family's output.
      const reserve = cloth ? n * 0.65 : n * 0.25;
      const surplus = Math.min(b.inventory || 0, stock - reserve, cloth ? Infinity : g.treasury - n * 3);
      if (surplus < 0.25) continue;
      for (const to of villages) {
        if (to === g || to.thin || to.dead || (S.hostility[key(g.id, to.id)] || 0) > 0.5) continue;
        const price = cloth ? 2 : 1.25, tn = to.members.length;
        const need = cloth ? tn * 0.6 - (to.cloth || 0) : tn * 0.6 - (to.curedFood || 0);
        const amount = Math.min(surplus, need, b.marketOrder?.until>S.tick ? 5 : 3, Math.max(0, to.treasury - tn * 3) / price, Math.max(0, to.grain || 0) / price);
        if (amount < 0.25) continue;
        const payment = amount * price, commission = payment * 0.2;
        to.grain -= payment; to.treasury -= payment;
        g.grain = (g.grain || 0) + payment - commission; g.treasury += payment - commission;
        g[k] -= amount; to[k] = (to[k] || 0) + amount;
        if (!cloth) { g.treasury -= amount; to.treasury += amount; }
        b.inventory = Math.min(stock, b.inventory || 0) - amount;
        op.owner.wealth += commission;
        familyReceipt(S, g, b, op, 0, commission, amount);
        familyMarketFilled(S, b, amount);
        b.lastTrade = { t: S.tick, fair: fair.id, to: to.id, amount, kind: cloth ? 'cloth' : 'fish', worker: op.worker.id };
        note(S, 'trade', `${SHOP_NAME[b.kind]} в «${g.name}» продаёт ${shopGrain(amount)} ${cloth ? 'ткани' : 'копчёного'} на торжище. Покупатель — «${to.name}».`,
          fair.x, fair.y, g.hue, { who: [op.owner.id, op.worker.id], gs: [g.id, to.id] });
        break;
      }
    }
  }
}

// A visiting merchant can buy the same surplus on the spot. The buyer
// actually carries it in the caravan until arriving home (or losing it).
function familyNeighborSale(S, g, visitor) {
  const c = visitor.car, buyer = c && S._g.get(c.from);
  if (!g.familyWorks || !buyer?.home || buyer.dead || g.thin || visitor.wealth <= 4 || c.familyCargo || (S.hostility[key(g.id, buyer.id)] || 0) > 0.5) return;
  for (const b of g.builds || []) {
    if (!b.familyWork || !['smokehouse', 'loom'].includes(b.kind) || !shopOpen(b) || b.state === 'building') continue;
    const op = familyOperator(S, g, b);
    if (!op.worker) continue;
    const cloth = b.kind === 'loom', k = cloth ? 'cloth' : 'curedFood', price = cloth ? 2 : 1.25;
    const stock = Math.max(0, g[k] || 0), n = g.members.length;
    const reserve = cloth ? n * 0.65 : n * 0.25;
    const need = buyer.members.length * 0.6 - (buyer[k] || 0);
    const amount = Math.min(b.inventory || 0, stock - reserve, cloth ? Infinity : g.treasury - n * 3,
      need, (visitor.wealth - 4) / price, b.marketOrder?.until>S.tick ? 3 : 2);
    if (amount < 0.25) continue;
    const payment = price * amount, commission = payment * 0.2;
    visitor.wealth -= payment;
    g.grain = (g.grain || 0) + payment - commission; g.treasury += payment - commission;
    g[k] -= amount;
    if (!cloth) g.treasury -= amount;
    b.inventory = Math.min(stock, b.inventory || 0) - amount;
    op.owner.wealth += commission;
    c.familyCargo = { kind: k, amount, bid: b.id, from: g.id };
    familyReceipt(S, g, b, op, 0, commission, amount);
    familyMarketFilled(S, b, amount);
    b.lastTrade = { t: S.tick, to: buyer.id, amount, kind: cloth ? 'cloth' : 'fish', worker: op.worker.id };
    note(S, 'trade', `${visitor.name} покупает ${shopGrain(amount)} ${cloth ? 'ткани' : 'копчёного'} в «${g.name}» и везёт домой.`,
      b.x, b.y, g.hue, { who: [op.owner.id, visitor.id], gs: [g.id, buyer.id] });
    break;
  }
}
function familyCargoDeliver(g, c) {
  const cargo = c.familyCargo;
  if (!cargo) return;
  g[cargo.kind] = (g[cargo.kind] || 0) + cargo.amount;
  if (cargo.kind === 'curedFood') g.treasury += cargo.amount;
  delete c.familyCargo;
}

// Q4: actual public stock, not a second copy of the same catch. A paid batch
// buys raw material and sells the preserved product back to the store in
// the same transaction. A toll batch simply processes the community's goods.
const FAMILY_RAW = { smokehouse: 'freshFood', loom: 'wool' };
const FAMILY_RAW_WORD = { freshFood: 'свежего улова', wool: 'шерсти', wood: 'дров' };
function familyRemoteBuyer(S, g, b, a) {
  const price = Math.max(1, Math.floor(8 * (1 - 0.6 * (b.wear || 0))));
  const m = g.members.map(id => S._a.get(id)).find(m => familyManagerHere(S, g, a, m) &&
    !daylifeBusy(S, m.id) && m.wealth >= price + 4 && (m.trust[a.id] || 0) >= -0.25);
  return m && { m, price };
}
function familyReturnWhy(S, a, g) {
  if (a.group === g.id || awayOf(S, a) || unfree(a) || a.guide || a.robber) return 'Сейчас нельзя отправиться в дорогу.';
  if (!reach(S, a.x, a.y, g.home.x, g.home.y)) return 'Нет сухого пути к деревне.';
  if (S._g.get(a.group)?.leader === a.id) return 'Глава не уходит от своих.';
  const J = asylumJudge(S, a, g, true);
  return J.ok && g.treasury >= (g.members.length + 1) * 2 ? '' : J.why[0] || 'В деревне мало хлеба.';
}
function familyStock(g, k) {
  if (k === 'freshFood') return Math.max(0, Math.min(g.freshFood || 0, g.treasury - (g.grain || 0) - (g.curedFood || 0)));
  return Math.max(0, g[k] || 0);
}
const familyQty = x => Math.floor(Math.max(0, x) * 100 + 1e-9) / 100;
function familyBatchTerms(S, g, b, a, paid, supplier) {
  const k = FAMILY_RAW[b.kind], op = familyOperator(S, g, b);
  if (!k || !op.worker || g.thin || (b.lastOrderBatch ?? -Infinity) + 7 > S.tick) return null;
  const smoke = k === 'freshFood', wood = smoke ? (b.fuelStock || 0) + Math.max(0, (g.wood || 0) - 2) : Infinity;
  const rawPrice = smoke ? 0.6 : 0.2, salePrice = smoke ? 1 : 0.5;
  const wage = supplier ? 0.04 : 0;
  const amount = familyQty(Math.min(familyStock(g, k), smoke ? 3 : 1.5, smoke ? wood / 0.1 : Infinity,
    paid ? Math.max(0, a.wealth - 2) / (rawPrice + wage) : Infinity,
    paid ? Math.max(0, Math.min(g.grain || 0, g.treasury - g.members.length * 2)) / (salePrice - rawPrice) :
      smoke ? Infinity : Math.max(0, Math.min(g.grain || 0, g.treasury - g.members.length)) * 2));
  if (amount < 0.25) return null;
  return { k, amount, price: paid ? amount * rawPrice : 0, earned: paid ? amount * salePrice : amount * (smoke ? 0.1 : 0.5), wage: amount * wage, op };
}
// The contract belongs to a person, not to today's village job assignment.
// A field worker can carry a load on an agreed day, but must not be promised
// to two family businesses or taken away from another delegated duty.
function familySupplierReserved(S,b,id) {
  return (S.hero?.shops || []).some(h => {
    const g=S._g.get(h.g), other=g && buildingById(g,h.bid), c=other?.supply;
    return other!==b && c?.who===id && (c.trip || c.until>S.tick);
  });
}
function familySupplierAvailable(S,g,b,a,m) {
  return familyManagerHere(S,g,a,m) && !daylifeBusy(S,m.id) && !familySupplierReserved(S,b,m.id) &&
    !(m.rite?.until>S.tick) && (m.trust[a.id]||0)>=-0.25;
}
function familySuppliers(S, g, b, a) {
  const jobs = b.kind === 'loom' ? ['herd', 'gather', 'farm'] : ['fish', 'gather', 'wood', 'farm'];
  return g.members.map(id => S._a.get(id)).filter(m => familySupplierAvailable(S,g,b,a,m) && jobs.includes(m.job))
    .sort((p,q)=>jobs.indexOf(p.job)-jobs.indexOf(q.job)||p.id-q.id);
}
// A household's heating reserve is not a shop's stock. Logs and actual
// firewood can both be bought, but only above the village's protected reserve.
function familyFuelOffer(S,g,a,limit=3) {
  const logs=familyQty(Math.min(limit,Math.max(0,(g.wood||0)-2),Math.max(0,a.wealth-2)));
  if(logs>=0.5) return {field:'wood',amount:logs,price:logs};
  const cold=seasonOf(S.tick,S.climate)===0 || seasonOf(S.tick+14,S.climate)===0;
  const excess=Math.max(0,(g.fuel||0)-hearthDemand(S,g,cold)*(cold?14:7)-(g.wattleNeed?1:0));
  const fuel=familyQty(Math.min(limit,excess,Math.max(0,a.wealth-2)/0.5));
  return fuel>=0.5?{field:'fuel',amount:fuel,price:fuel*0.5}:null;
}
function familyActions(S, g, b, a, cmd) {
  const remote = a.group !== g.id, op = familyOperator(S, g, b), actions = [];
  const add = (title, kind, args = {}) => actions.push({ title, cmd: cmd(kind, args) });
  const returnWhy = remote ? familyReturnWhy(S, a, g) : '';
  if (!awayOf(S,a) && (b.cash||0)>0 && (!remote || dist(a,b)<30)) add('Забрать из кассы '+shopGrain(b.cash)+' зерна', 'collect', {amount:b.cash});
  if (remote && !returnWhy) add('Вернуться в «' + g.name + '» пешком', 'return');
  if (remote && op.manager && !awayOf(S, a) && b.remoteMandate?.who !== op.manager.id)
    add('Оставить дело управляющему за прежнюю плату', 'delegate', { who: op.manager.id });
  if (awayOf(S, a) || !op.worker || remote && !op.manager) return { actions, remote, village: g.name, returnWhy, cash:b.cash||0, fuelStock:b.fuelStock||0, supply:b.supply?structuredClone(b.supply):null, marketOrder:b.marketOrder?{...b.marketOrder}:null };
  if (FAMILY_RAW[b.kind]) {
    const k = FAMILY_RAW[b.kind], terms = familyBatchTerms(S, g, b, a, false), purchase = familyBatchTerms(S, g, b, a, true);
    if (terms) add('Переработать ' + shopGrain(terms.amount) + ' ' + FAMILY_RAW_WORD[k] + ' за долю', 'batch', { amount: terms.amount });
    if (purchase) add('Купить и переработать ' + shopGrain(purchase.amount) + ' ' + FAMILY_RAW_WORD[k] + ' за ' + shopGrain(purchase.price), 'procure', { amount: purchase.amount, price: purchase.price });
    if (b.kind === 'smokehouse' && (b.fuelStock || 0) < 0.4 && a.wealth >= 3) {
      const fuel = familyFuelOffer(S,g,a);
      if (fuel) add('Купить '+shopGrain(fuel.amount)+' дров для следующих партий за '+shopGrain(fuel.price)+' зерна', 'buyFuel', { amount: fuel.amount, price: fuel.price });
    }
    // Only the local working manager can execute a recurring supply order.
    const supply = b.supply;
    if (op.manager && !supply?.trip && !(supply?.until > S.tick && S._a.get(supply.who)?.group===g.id && !unfree(S._a.get(supply.who))) && a.wealth >= 3)
      for (const m of familySuppliers(S, g, b, a).slice(0, 4))
        add('Договориться с ' + nameCase(m, 'instrumental') + ' о поставках на 90 дней (сырьё и, для коптильни, дрова; плата за доставленное)', 'supply', { who: m.id });
    const field = b.kind === 'loom' ? 'cloth' : 'curedFood';
    const reserve = g.members.length * (field === 'cloth' ? 0.65 : 0.25);
    if (!(b.marketOrder?.until > S.tick) && Math.min(b.inventory || 0, (g[field] || 0) - reserve) >= 0.25 &&
      S.groups.some(o => o !== g && o.home && !o.dead && !o.thin && (S.hostility[key(g.id,o.id)] || 0) <= 0.5 && (o[field] || 0) < o.members.length * 0.6))
      add('Отдать партию на ближайший торг или приезжему купцу', 'market');
  } else if (b.kind === 'tavern' && !remote && familyServing(S,g,b,a).length)
    add('Заказать варку и подать пиво гостям', 'serve');
  if (!remote && b.state === 'worn' && op.manager && a.wealth >= 3 && g.wood >= 2)
    add('Починить изношенное дело: два бревна и две меры зерна', 'upkeep', { who: op.manager.id, price: 2 });
  return { actions, remote, village: g.name, returnWhy, supply: b.supply ? structuredClone(b.supply) : null,
    marketOrder: b.marketOrder ? { ...b.marketOrder } : null, cash: b.cash || 0, fuelStock: b.fuelStock || 0 };
}
function familyServing(S,g,b,a) {
  if (g.thin || (b.lastServe ?? -Infinity) + 14 > S.tick || !familyOperator(S,g,b).worker) return [];
  const n = Math.min(4, Math.floor(Math.min(g.grain || 0, g.treasury) / 0.07));
  return g.members.map(id=>S._a.get(id)).filter(m=>m && m!==a && m.age>=16 && m.wealth>=4.15 && !awayOf(S,m) && !unfree(m)).slice(0,n);
}
function familyActionLine(S, a, g, b, said, who) {
  shopBook(S, a, g, b);
  shopLine(S, b, said, who);
  const ev = note(S, 'deal', said, b.x, b.y, g.hue, { who: who ? [a.id,who] : [a.id], gs:[g.id], causes:b.ev?[b.ev]:[] });
  bio(S, a, 'deal', said, ev.id);
  return { ok:true, said, bid:b.id };
}
function familyOrderBatch(S,g,b,a,terms,paid,supplier) {
  const {k,amount,price,earned,wage,op}=terms, smoke=k==='freshFood', field=smoke?'curedFood':'cloth';
  // All amounts in the offer were checked against the live stock immediately
  // before this call. The same fresh food is debited once; cured is added once.
  const r=shopBook(S,a,g,b);
  if (paid) {
    a.wealth -= price+wage;
    g.grain = (g.grain || 0) + price - earned;
    g.treasury += price - earned;
    if (supplier) supplier.wealth += wage;
    r.cost += price; r.paid += wage;
    familyBookAdd(S,b,{cost:price,paid:wage,purchased:amount});
  } else {
    g.treasury -= earned;
    if (!smoke) g.grain -= earned;
  }
  g[k] -= amount;
  const output=smoke ? amount-(paid?0:earned) : amount*2;
  g[field]=(g[field]||0)+output;
  if (smoke) {
    const fuel=amount*0.1, own=Math.min(b.fuelStock||0,fuel);
    if (own) b.fuelStock-=own;
    g.wood-=fuel-own;
    // A paid batch returns the whole purchased food; a toll batch pays
    // the owner in the tenth already subtracted from the cured output.
    // In both cases treasury represents the same physical stock.
    b.kept=(b.kept||0)+output;
  } else b.made=(b.made||0)+output;
  b.inventory=(b.inventory||0)+output;
  a.wealth+=earned;
  familyReceipt(S,g,b,op,amount,earned);
  b.lastOrderBatch=S.tick;
  b.lastSupply={t:S.tick,kind:k,amount,price,who:supplier?.id||null,worker:op.worker.id};
  return familyActionLine(S,a,g,b,(supplier?supplier.name+' доставляет ':paid?'Куплено ':'Переработано ')+shopGrain(amount)+' '+FAMILY_RAW_WORD[k]+'. Выпуск — '+shopGrain(output)+', поступило '+shopGrain(earned)+' зерна.',supplier?.id);
}
// A hired supplier is an actual traveller. On the road the cargo is held
// only in the order, not in either village; it is bought at the destination
// and credited exactly once when the supplier is physically back.
function familyCancelSupply(S,b) {
  const c=b.supply;
  if (!c) return;
  const m=S._a.get(c.who);
  if (c.trip) familySupplyLost(S,b,c.trip);
  if (m?.visit?.why==='familySupply' && !m.visit.back) visitBack(S,m);
  delete b.supply;
}
// The worker's promised wage is held in the travelling order, never paid
// until delivery. If the load is lost the wage returns to the business purse.
function familySupplyLost(S,b,trip) {
  if(trip.amount) familyBookAdd(S,b,{lostCargo:trip.amount});
  if(trip.pay) { b.cash=(b.cash||0)+trip.pay; trip.pay=0; }
}
function familyFuelDelivered(S,a,g,b,m,trip) {
  b.fuelStock=(b.fuelStock||0)+trip.amount;
  m.wealth+=trip.pay||0;
  shopBook(S,a,g,b).paid+=trip.pay||0;
  familyBookAdd(S,b,{paid:trip.pay||0,fuelDelivered:trip.amount,[trip.cell!=null?'fuelGathered':'fuelBought']:trip.amount});
  b.lastSupply={t:S.tick,kind:'wood',amount:trip.amount,price:trip.price||0,who:m.id,from:trip.to,cell:trip.cell};
  familyActionLine(S,a,g,b,m.name+' приносит '+shopGrain(trip.amount)+' дров к коптильне. Плата — '+shopGrain(trip.pay||0)+' зерна.',m.id);
}
function familySupplyDay(S,a,g,b) {
  const c=b.supply;
  if (!c) return;
  const m=S._a.get(c.who), k=FAMILY_RAW[b.kind];
  if (c.trip) {
    const trip=c.trip, dest=S._g.get(trip.to), wood=trip.kind==='wood';
    if (!m || m.group!==g.id || unfree(m) || m.war || m.car || m.escape || m.relocation) {
      familySupplyLost(S,b,trip); if(m?.visit?.why==='familySupply'&&!m.visit.back) visitBack(S,m); delete c.trip; c.kind=k; c.until=S.tick; return;
    }
    if (trip.back && dist(m,g.home)<24) {
      if (trip.amount>0 && wood) familyFuelDelivered(S,a,g,b,m,trip);
      else if (trip.amount>0) {
        const amount=trip.amount, smoke=k==='freshFood', gross=amount*(smoke?1:0.5), wage=amount*0.04;
        // The buyer's grain must exist when the cargo arrives. If it
        // cannot pay the full price, the owner bears the loss.
        const earned=Math.max(0,Math.min(gross,g.grain||0,g.treasury)), w=trip.node!=null?(trip.pay||0):Math.min(wage,Math.max(0,a.wealth-2));
        const op=familyOperator(S,g,b), fuel=(b.fuelStock||0)+Math.max(0,g.wood-2);
        const processed=op.worker&&!g.thin&&(!smoke||fuel>=amount*0.1);
        const field=processed?(smoke?'curedFood':'cloth'):k, output=processed&&!smoke?amount*2:amount;
        g[field]=(g[field]||0)+output;
        if (smoke) g.treasury+=amount;
        g.grain-=earned; g.treasury-=earned; a.wealth+=earned-(trip.node!=null?0:w); m.wealth+=w;
        const r=shopBook(S,a,g,b);r.paid+=w;familyBookAdd(S,b,{paid:w,[trip.node!=null?'caught':'purchased']:amount});
        if(processed) {
          if(smoke){const fuel=amount*0.1, own=Math.min(b.fuelStock||0,fuel);if(own)b.fuelStock-=own;g.wood-=fuel-own;b.kept=(b.kept||0)+output;}
          else b.made=(b.made||0)+output;
          b.inventory=(b.inventory||0)+output;familyReceipt(S,g,b,op,amount,earned);b.lastOrderBatch=S.tick;
        } else { familyBookAdd(S,b,{earned});b.earned+=earned;r.receipts+=earned; }
        b.lastSupply={t:S.tick,kind:k,amount,price:trip.price,who:m.id,from:trip.to,node:trip.node,worker:op.worker?.id||null};
        familyActionLine(S,a,g,b,m.name+' возвращается с '+shopGrain(amount)+' '+FAMILY_RAW_WORD[k]+'. '+(processed?'Партия переработана.':'Сырьё сдано в общий запас.'),m.id);
      }
      delete c.trip;c.kind=k;c.next=S.tick+(wood?1:7);return;
    }
    if (!m.visit || m.visit.why!=='familySupply') { familySupplyLost(S,b,trip);delete c.trip;c.kind=k;c.next=S.tick+7;return; }
    if(trip.cell!=null && !trip.back) {
      // Same movement as a visit, but the real destination is the legal
      // forest cell. One day's gathering, no yield until physically there.
      const point=cellCenter(trip.cell);
      if(!m.visit.back && dist(m,point)<24 && !g.thin && !S.occ[trip.cell] && usable(S,trip.cell,g) && !forestClosed(S,trip.cell,g)) {
        const cap=familyQty(Math.min(1.5,forestAvailable(S,trip.cell,true),0.29*HAUL*(0.5+m.skill)*m.energy,Math.max(0,a.wealth-2)/0.2));
        if(cap>=0.25) {
          trip.amount=cutWood(S,g,trip.cell,cap,true);trip.pay=trip.amount*0.2;
          a.wealth-=trip.pay;m.energy=Math.max(0,m.energy-0.005);
          S.stats.fuelCut=(S.stats.fuelCut||0)+trip.amount;
        }
        trip.back=true;visitBack(S,m);
      } else if(m.visit.back || S.tick-trip.t>12) {trip.back=true;visitBack(S,m);}
      return;
    }
    if(trip.node!=null && !trip.back) {
      // Coastal fishing grounds already carry a finite regenerating food
      // stock in the base world. A paid shore collector works up to five
      // days at that node, without also doing ordinary village work.
      const node=nodeOf(S,trip.node);
      const permitted=node?.kind==='fish' && usable(S,cellAt(node.x,node.y),g);
      if(trip.workedAt===S.tick) return;
      if(!m.visit.back && permitted && dist(m,node)<24 && !g.thin && S.weather?.kind!=='storm') {
        trip.workedAt=S.tick;
        // Same village work rate as the ordinary gatherer, with a single
        // person's carry capacity and actual time away from other work.
        const amount=familyQty(Math.min(node.amt,0.105*HAUL*jobSkill(m,'gather')*m.energy*(1+S.params.synergy*4*(1-Math.exp(-(g.members.length-1)/6)))/(1+g.entropy),CAP.food-trip.amount,Math.max(0,a.wealth-2)/0.6));
        if(amount>0) {
          node.amt-=amount;trip.amount+=amount;trip.pay=(trip.pay||0)+amount*0.6;
          a.wealth-=amount*0.6;m.energy=Math.max(0,m.energy-0.003);
          trip.workDays=(trip.workDays||0)+1;
        }
        if(amount<=0 || trip.workDays>=5 || trip.amount>=CAP.food-0.01 || node.amt<0.25) {trip.back=true;visitBack(S,m);}
      } else if(!permitted || m.visit.back || S.tick-trip.t>12 || g.thin) {trip.back=true;visitBack(S,m);}
      return;
    }
    if (!trip.back && (!dest?.home || m.visit.back || dist(m,dest.home)<24)) {
      if(dest?.home&&!dest.dead&&!dest.thin&&!m.visit.back&&dist(m,dest.home)<24&&(S.hostility[key(g.id,dest.id)]||0)<0.45) {
        if(wood) {
          // Requote on arrival, leaving wood for building and heat for homes.
          const offer=familyFuelOffer(S,dest,{wealth:2+Math.max(0,a.wealth-2)/1.2},2);
          if(offer && a.wealth>=2+offer.price+offer.amount*0.1) {
            dest[offer.field]-=offer.amount;dest.grain=(dest.grain||0)+offer.price;dest.treasury+=offer.price;
            trip.amount=offer.amount;trip.price=offer.price;trip.pay=offer.amount*0.1;trip.source=offer.field;
            a.wealth-=trip.price+trip.pay;shopBook(S,a,g,b).cost+=trip.price;familyBookAdd(S,b,{cost:trip.price});
          }
        } else {
          const rate=k==='freshFood'?0.6:0.2, amount=familyQty(Math.min(3,familyStock(dest,k),Math.max(0,a.wealth-2)/rate,
            k==='freshFood'?Math.max(0,dest.treasury-dest.members.length*2):Infinity));
          if(amount>=0.25) {
            const price=amount*rate;
            dest[k]-=amount; if(k==='freshFood')dest.treasury-=amount;
            dest.grain=(dest.grain||0)+price;dest.treasury+=price;a.wealth-=price;
            trip.amount=amount;trip.price=price;shopBook(S,a,g,b).cost+=price;familyBookAdd(S,b,{cost:price});
          }
        }
      }
      trip.back=true;visitBack(S,m);
    }
    return;
  }
  if (c.until<=S.tick || c.next>S.tick || !familySupplierAvailable(S,g,b,a,m)) return;
  const t=familyBatchTerms(S,g,b,a,true,m);
  if (t) { familyOrderBatch(S,g,b,a,t,true,m);c.next=S.tick+7;return; }
  if (m.load>0 || m.energy<0.35 || a.wealth<3 || g.thin || !familyOperator(S,g,b).worker) return;
  const smoke=k==='freshFood', fuelShort=smoke&&(b.fuelStock||0)<0.4&&(g.wood||0)<2.3;
  if(fuelShort) {
    const local=familyFuelOffer(S,g,{wealth:2+Math.max(0,a.wealth-2)/1.08});
    if(local && a.wealth>=2+local.price+local.amount*0.04) {
      const wage=local.amount*0.04;g[local.field]-=local.amount;
      g.grain=(g.grain||0)+local.price;g.treasury+=local.price;a.wealth-=local.price+wage;
      shopBook(S,a,g,b).cost+=local.price;familyBookAdd(S,b,{cost:local.price});
      familyFuelDelivered(S,a,g,b,m,{to:g.id,amount:local.amount,price:local.price,pay:wage});c.next=S.tick+1;return;
    }
  }
  const other=(kind)=>S.groups.filter(o=>o!==g&&o.home&&!o.dead&&!o.thin&&dist(g.home,o.home)<=380&&
    (S.hostility[key(g.id,o.id)]||0)<0.45&&(kind==='wood'?familyFuelOffer(S,o,a):familyStock(o,kind)>=0.5&&(kind!=='freshFood'||o.treasury-o.members.length*2>=0.5))&&reach(S,g.home.x,g.home.y,o.home.x,o.home.y))
    .sort((p,q)=>dist(g.home,p.home)-dist(g.home,q.home)||p.id-q.id)[0];
  if(fuelShort) {
    const source=other('wood');
    if(source){c.trip={kind:'wood',to:source.id,t:S.tick,back:false,amount:0};c.kind='wood';visitGo(S,m,source,'familySupply');return;}
    const cell=nearestForest(S,g.home,g,true);
    if(cell!=null){const point=cellCenter(cell);if(reach(S,m.x,m.y,point.x,point.y)){
      c.trip={kind:'wood',to:g.id,cell,t:S.tick,back:false,amount:0};c.kind='wood';visitGo(S,m,g,'familySupply');Object.assign(m.visit,point);return;
    }}
  }
  // Even if the village has no fuel, a load of fresh food can still be sold
  // to the common store. Do not call this a processed batch without fuel.
  const source=other(k);
  const shore=smoke && !S.frozen && S.weather?.kind!=='storm' && S.nodes.filter(n=>n.kind==='fish'&&n.amt>=0.5&&dist(g.home,n)<=240&&
    usable(S,cellAt(n.x,n.y),g)&&reach(S,g.home.x,g.home.y,n.x,n.y))
    .sort((p,q)=>dist(g.home,p)-dist(g.home,q)||p.id-q.id)[0];
  // A neighbouring stock is preferred unless the working shore is nearer.
  if(shore && (!source || dist(g.home,shore)+40<dist(g.home,source.home)) && reach(S,m.x,m.y,shore.x,shore.y)) {
    c.trip={to:g.id,node:shore.id,t:S.tick,back:false,amount:0};c.kind=k;visitGo(S,m,g,'familySupply');m.visit.x=shore.x;m.visit.y=shore.y;
  } else if(source){c.trip={to:source.id,t:S.tick,back:false,amount:0};c.kind=k;visitGo(S,m,source,'familySupply');}
  else c.next=S.tick+3;
}
function familyMarketFilled(S,b,amount) {
  if (b.marketOrder?.until>S.tick) {
    b.marketOrder.filled=(b.marketOrder.filled||0)+amount;
    b.marketOrder.until=S.tick;
    familyBookAdd(S,b,{orderedTrade:amount});
  }
}
function familyAction(S,a,g,b,o) {
  let said, who=o.who;
  if (o.op==='return') {
    familyLegacy(S,b);
    const r=a.group ? moveCmd(S,{by:a.id,to:g.id}) : asylumCmd(S,{by:a.id,to:g.id});
    if (!r.ok || r.moved===false || a.group!==g.id) return {ok:false,why:r.why||'В деревню не приняли.'};
    // join() sets relocation; no coordinates are assigned by this command.
    return familyActionLine(S,a,g,b,'Вы направляетесь в «'+g.name+'» к своему делу.');
  }
  if (o.op==='collect') {
    a.wealth+=o.amount; b.cash-=o.amount; familyBookAdd(S,b,{withdrawn:o.amount});
    said='Из кассы дела взято '+shopGrain(o.amount)+' зерна.';
  } else if (o.op==='delegate') {
    b.remoteMandate={who:o.who,t:S.tick};
    said='Управляющий ведёт дело за прежнюю плату, чистая выручка хранится в кассе при деле до вашего возвращения.';
  } else if (o.op==='batch'||o.op==='procure') {
    const t=familyBatchTerms(S,g,b,a,o.op==='procure');
    return familyOrderBatch(S,g,b,a,t,o.op==='procure',null);
  } else if (o.op==='buyFuel') {
    const fuel=familyFuelOffer(S,g,a);
    a.wealth-=o.price; g.grain=(g.grain||0)+o.price; g.treasury+=o.price; g[fuel.field]-=o.amount;
    b.fuelStock=(b.fuelStock||0)+o.amount;
    shopBook(S,a,g,b).cost+=o.price; familyBookAdd(S,b,{cost:o.price,fuelBought:o.amount});
    b.lastSupply={t:S.tick,kind:'wood',amount:o.amount,price:o.price,who:null};
    said='Куплено '+shopGrain(o.amount)+' дров, отложено у коптильни.';
  } else if (o.op==='supply') {
    b.supply={who:o.who,until:S.tick+90,next:S.tick,kind:FAMILY_RAW[b.kind]};
    said=S._a.get(o.who).name+' обязуется доставлять сырьё из общего запаса или ходить за ним к соседям до 90 дней. Для коптильни также ходит за дровами и на рыбное место; плата только за доставленное.';
  } else if (o.op==='market') {
    b.marketOrder={t:S.tick,until:S.tick+90,filled:0};
    said='Партия ждёт ближайшего торжища или купца: только если у соседей есть спрос и зерно.';
  } else if (o.op==='serve') {
    const guests=familyServing(S,g,b,a), gross=guests.length*0.08, grain=guests.length*0.07;
    for (const m of guests) m.wealth-=0.15;
    // The grain used in brewing is replaced by the customers' payment.
    g.grain-=grain; g.treasury-=grain; g.grain+=grain; g.treasury+=grain;
    a.wealth+=gross;
    familyReceipt(S,g,b,familyOperator(S,g,b),grain,gross);
    b.lastServe=S.tick;
    said='Пиво подано '+guests.length+' гостям. Выручка — '+shopGrain(gross)+' зерна.';
  } else if (o.op==='upkeep') {
    const m=S._a.get(who); a.wealth-=o.price; m.wealth+=o.price; g.wood-=2;
    b.due=Math.max(S.tick,b.due)+Math.floor(360*b.life*0.25); b.state='standing'; b.mends=(b.mends||0)+1;
    shopBook(S,a,g,b).cost+=o.price; familyBookAdd(S,b,{cost:o.price});
    said=m.name+' чинит дело за две меры зерна и два бревна.';
  }
  b.saleRev=(b.saleRev||0)+1;
  return familyActionLine(S,a,g,b,said,who);
}
function familyLegacy(S,b) {
  const H=S.hero, L=H.familyLegacy?.find(x=>x.bid===b.id);
  if (L && H.craft && !H.craft.legacy) H.craft.legacy={...L,folk:L.folk.slice()};
}
// When two communities merge the site itself does not move. Keep the title on
// the original coordinates if the successor can actually work the site, just
// like its nearby fields. If the village genuinely vanishes, retain the final
// book as a loss, never manufacture a working building or a sale.
function familyVillageGone(S,g) {
  const H=S.hero;
  if (!H) return;
  for (const b of g.builds||[]) {
    if (!b.familyWork || b.owner?.id!==H.id || !shopOpen(b)) continue;
    const next=S._g.get(S.arch?.[g.id]?.into), good=next?.home && !next.dead && dist(b,next.home)<=280 &&
      reach(S,b.x,b.y,next.home.x,next.home.y) && (b.state!=='building'||!next.familySite);
    const a=S._a.get(H.id);
    if (good) {
      next.builds.push(b);
      next.familyWorks=true;
      if (b.state==='building') next.familySite=b.id;
      b.absentee=a?.group!==next.id;
      b.saleRev=(b.saleRev||0)+1;
      for (const h of H.shops||[]) if(h.g===g.id&&h.bid===b.id) h.g=next.id;
      for (const r of [...(H.daylife?.balances||[]),...(H.daylife?.current.books||[])]) if(r.g===g.id&&r.bid===b.id) r.g=next.id;
      familyCancelSupply(S,b); delete b.marketOrder;
      refreshBuildViews(next); S._walkingBuildings=null; S._fpTaken=null;
      if(a) familyActionLine(S,a,next,b,'«'+g.name+'» вошла в «'+next.name+'». '+SHOP_NAME[b.kind]+' осталась на прежнем месте; право и книга сохранены.');
    } else {
      familyCancelSupply(S,b);
      const loss={bid:b.id,kind:b.kind,owner:H.id,village:g.name,where:{g:g.id,x:b.x,y:b.y},t:S.tick,state:'lost',
        why:next?'Старая постройка слишком далеко от новой деревни.':'Деревня распалась, дело осталось без общины.',familyBook:b.familyBook?structuredClone(b.familyBook):null,processed:b.processed,earned:b.earned,cash:b.cash||0,fuelStock:b.fuelStock||0};
      (H.familyLost ||= []).push(loss);
      if(a) familyActionLine(S,a,g,b,SHOP_NAME[b.kind]+'. '+loss.why+' Книга сохранена.');
    }
  }
}
