/* Б4б: masters and trade. Who owns the forge, the bloomery, the saltern and the kiln; what the smith is paid;
   who comes to depend on whose iron; ships from over the sea where the island has no iron; salt roads. */
const IRON_GOODS = new Set(['iron', 'ironTools']);
const OWNED_WORKS = { smithy: 'forgeIron', kiln: 'firePots', bloomery: 'smeltIron', saltern: 'boilSalt' };
const MASTER_WORD = { forgeIron: ['кузнец', 'кузнечиха'], firePots: ['гончар', 'гончариха'], smeltIron: ['плавильщик', 'плавильщица'], boilSalt: ['солевар', 'солеварка'] };
const ironStats = S => S.stats.iron ||= { smithOwn: 0, potterOwn: 0, chiefBloom: 0, saltOwn: 0, saltCommon: 0, smithPay: 0, masterTools: 0, chiefIron: 0, ownerSales: 0, deps: 0, overseas: 0, overseasTools: 0, smithRich: 0, apprentices: 0, inherit: 0, toCommon: 0, ironTrades: 0, saltTrades: 0, potTrades: 0, saltRoads: 0, ironRoads: 0, smithTaken: 0, tribIron: 0, tribSalt: 0 };
const craftOwner = (S, g, b) => b && b.owner && b.owner.type !== 'community' ? S._a.get(b.owner.id) : null;

// a finished workshop: a saltern under private land goes to a rich family, a bloomery to an ambitious chief;
// the rest start as the village's and pass to the master who works them
function ironOwnerAtBuild(S, g, b) {
  if (!OWNED_WORKS[b.kind]) return;
  const I = ironStats(S), L = S._a.get(g.leader);
  const mem = g.members.map(id => S._a.get(id)).filter(m => m && m.age >= 20 && !unfree(m));
  const rich = mem.filter(m => m !== L).sort((x, y) => y.wealth - x.wealth)[0];
  b.owner = { type: 'community', id: g.id };
  if (b.kind === 'bloomery' && L && L.ambition > 0.6 && L.wealth >= 12) { b.owner = { type: 'chief', id: L.id }; I.chiefBloom++; }
  else if (b.kind === 'saltern' && g.land === 'private' && rich && rich.wealth >= 12) { b.owner = { type: 'family', id: rich.id }; I.saltOwn++; }
  else if (b.kind === 'saltern') I.saltCommon++;
  const ow = craftOwner(S, g, b);
  if (ow) {
    const ev = log(S, 'tech', `${BUILD_KINDS[b.kind].word[0].toUpperCase()}${BUILD_KINDS[b.kind].word.slice(1)} в «${g.name}» становится собственностью ${nameCase(ow, 'genitive')}`, b.x, b.y, g.hue,
      { why: b.owner.type === 'chief' ? sent([`вождь ${ow.name} властолюбив и богат`, 'он дал дерево и людей на горн', 'теперь четверть криц идёт ему: он продаёт железо и богатеет']) : sent(['земля в деревне поделена по семьям', `${ow.name} богаче всех и взял${fem(ow, '', 'а')} солеварню себе`, 'с каждой проданной меры соли хозяину идёт доля']), who: [ow.id], gs: [g.id], causes: b.craftEvent ? [b.craftEvent] : undefined });
    b.ownEv = cite(S, ev.id);
    bio(S, ow, 'inherit', `Владеет: ${BUILD_KINDS[b.kind].word}`, ev.id);
  }
}

// after each batch (35-crafts craftWork): the master takes the workshop, the smith is paid, a master makes more,
// the chief takes his share of the blooms
function craftMade(S, g, worker, job, b, amount) {
  if (!b || !b.kind || !OWNED_WORKS[b.kind]) return;
  const I = ironStats(S), L = S._a.get(g.leader);
  if (!b.owner) b.owner = { type: 'community', id: g.id };
  worker.batches = (worker.batches || 0) + 1;
  // a master potter or smith takes the village's workshop into the family
  if ((b.kind === 'smithy' || b.kind === 'kiln') && b.owner.type === 'community' && worker.group === g.id && !unfree(worker) && (worker.master === job || worker.batches >= 14)) {
    b.owner = { type: 'family', id: worker.id }; worker.craftOf = job;
    if (b.kind === 'smithy') I.smithOwn++; else I.potterOwn++;
    const w = MASTER_WORD[job][worker.sex === 'f' ? 1 : 0];
    const ev = log(S, 'tech', `${w[0].toUpperCase()}${w.slice(1)} ${worker.name} становится хозя${fem(worker, 'ином', 'йкой')} ${b.kind === 'smithy' ? 'кузни' : 'гончарной печи'} в «${g.name}»`, b.x, b.y, g.hue,
      { why: sent([`${worker.batches} ${pl(worker.batches, 'раз', 'раза', 'раз')} у огня`, 'никто в деревне не умеет того же', b.kind === 'smithy' ? 'деревня платит кузнецу за каждую ковку, а дети учатся у него' : 'с каждого проданного горшка гончару идёт доля']), who: [worker.id], gs: [g.id], causes: b.craftEvent ? [b.craftEvent] : undefined });
    b.ownEv = cite(S, ev.id);
    bio(S, worker, 'master', `Хозя${fem(worker, 'ин', 'йка')} ${b.kind === 'smithy' ? 'кузни' : 'гончарной печи'}`, ev.id);
  }
  const ow = craftOwner(S, g, b);
  if (job === 'forgeIron') {
    // the smith is paid from the village store for every forging; a master forges a third more
    const smith = ow && ow.group === g.id ? ow : worker, pay = Math.min(Math.max(0, g.treasury - g.members.length * 2), smith.master === 'forgeIron' ? 1.8 : 1.2);
    if (pay > 0) { g.treasury -= pay; smith.wealth += pay; I.smithPay += pay; }
    if (worker.master === 'forgeIron' || worker.craftOf === 'forgeIron') { const extra = amount / 3; g.ironTools = ironToolsOf(g) + extra; g.tools = (g.tools || 0) + extra; I.masterTools += extra; }
    if (L && smith !== L && smith.wealth > L.wealth && smith.wealth > 20 && !smith.smithRich) {
      smith.smithRich = true; I.smithRich++;
      const ev = log(S, 'trade', `${fem(smith, 'Кузнец', 'Кузнечиха')} ${smith.name} становится богаче вождя ${nameCase(L, 'genitive')}`, b.x, b.y, g.hue,
        { why: sent([`у ${fem(smith, 'кузнеца', 'кузнечихи')} ${smith.wealth.toFixed(0)}, у вождя ${L.wealth.toFixed(0)}`, 'железо нужно каждому: на плуг, топор и копьё', 'рядом с вождём появляется вторая сила']), who: [smith.id, L.id], gs: [g.id], causes: b.ownEv && eventById(S, b.ownEv) ? [b.ownEv] : undefined });
      bio(S, smith, 'trade', 'Богаче вождя', ev.id);
      bump(L, smith, -0.05);
    }
  } else if (job === 'smeltIron' && ow && b.owner.type === 'chief') {
    // the chief keeps a quarter of the blooms and sells them
    const share = Math.min(g.iron || 0, amount * 0.25);
    if (share > 0) { g.iron -= share; ow.wealth += share * (S.price.iron ?? BASE.iron) * 0.6; ow.status += 0.1; I.chiefIron += share; }
  }
}

// a building whose owner died: to the heir, else back to the village (a workshop is not shut)
function craftHeirs(S, g) {
  const I = ironStats(S);
  for (const b of g.builds || []) {
    if (!OWNED_WORKS[b.kind] || b.state === 'ruin' || !b.owner || b.owner.type === 'community') continue;
    const before = b.owner.id;
    buildingHeir(S, g, b);
    if (b.closed) { delete b.closed; b.owner = { type: 'community', id: g.id }; I.toCommon++; }
    else if (b.owner.id !== before) I.inherit++;
  }
}
// a master's child learns the craft at the parent's side
function craftApprentices(S, g) {
  const I = ironStats(S);
  for (const id of g.members) {
    const a = S._a.get(id); if (!a || a.age < 12 || a.age > 22 || a.master || a.teacher || unfree(a)) continue;
    const craft = m => MASTER_WORD[m.master] ? m.master : m.craftOf;
    const p = [a.father, a.mother].map(x => S._a.get(x)).find(m => m && m.group === g.id && craft(m));
    if (!p || rnd(S) > 0.5) continue;
    const job = craft(p);
    a.teacher = p.id; a.teacherName = p.name; a.xp[job] = (a.xp[job] || 0) + 0.3; a.craftOf = job; I.apprentices++;
    bump(a, p, 0.15); bio(S, a, 'apprentice', `Учится у ${p.sex === 'f' ? 'матери' : 'отца'}: ${TITLE[job]}`);
  }
}

// after a caravan's deal (41-trade): the owners' share of the sale, and who comes to depend on whose iron
function ironTrade(S, A, B, c, merchant) {
  const I = ironStats(S), V = c.qx * c.px;
  if (IRON_GOODS.has(c.x) || IRON_GOODS.has(c.y)) I.ironTrades++;
  if (c.x === 'salt' || c.y === 'salt') I.saltTrades++;
  if (c.x === 'pots' || c.y === 'pots') I.potTrades++;
  const r = S.routes[key(A.id, B.id)];
  if (r) { r.goods ||= {}; for (const k of [c.x, c.y]) r.goods[k] = (r.goods[k] || 0) + 1; }
  // the seller's workshop owner takes a share of what was sold
  for (const [seller, k, val] of [[A, c.x, V], [B, c.y, c.qy * c.py]]) {
    const kind = k === 'salt' ? 'saltern' : k === 'pots' ? 'kiln' : k === 'ironTools' ? 'smithy' : k === 'iron' ? 'bloomery' : null;
    const b = kind && craftBuilding(seller, kind), ow = craftOwner(S, seller, b);
    if (ow && ow.group === seller.id) { ow.wealth += val * 0.15; I.ownerSales += val * 0.15; }
  }
  // the buyer of iron
  const buyer = IRON_GOODS.has(c.x) ? B : IRON_GOODS.has(c.y) ? A : null; if (!buyer) return;
  const seller = buyer === A ? B : A;
  if (craftBuilding(buyer, 'smithy') && craftBuilding(buyer, 'bloomery')) return;
  const from = buyer.ironFrom ||= {}; from[seller.id] = (from[seller.id] || 0) + 1;
  const LB = S._a.get(buyer.leader), LS = S._a.get(seller.leader);
  if (buyer.ironDep === seller.id) {
    if (LB && LS) bump(LB, LS, 0.04);
    const k = key(A.id, B.id); if (S.hostility[k]) S.hostility[k] = Math.max(0, S.hostility[k] - 0.02);
    return;
  }
  if (from[seller.id] < 3 || from[seller.id] < 2 * Math.max(0, ...Object.entries(from).filter(([id]) => +id !== seller.id).map(([, n]) => n))) return;
  buyer.ironDep = seller.id; I.deps++;
  const ev = log(S, 'trade', `«${buyer.name}» зависит от железа «${seller.name}»`, buyer.home.x, buyer.home.y, seller.hue,
    { why: sent([`своего ${craftBuilding(buyer, 'smithy') ? 'горна' : 'кузнеца'} у «${buyer.name}» нет`, `${from[seller.id]} ${pl(from[seller.id], 'раз', 'раза', 'раз')} железо везли из «${seller.name}»`, 'без него не будет ни сошника, ни топора, ни наконечника', 'с тем, кто продаёт железо, не ссорятся']), who: [LB && LB.id, LS && LS.id, merchant && merchant.id].filter(Boolean), gs: [buyer.id, seller.id] });
  buyer.ironDepEv = cite(S, ev.id);
}

// a village that no longer buys from its smith-neighbour, or that has its own smith now, is free of the debt
function ironDepYear(S, g) {
  if (g.ironDep === undefined || g.ironDep === null) return;
  const s = S._g.get(g.ironDep);
  if (!s || s.dead || (craftBuilding(g, 'smithy') && (g.iron || 0) >= 1)) { g.ironDep = null; g.ironFrom = {}; }
  else if (g.ironFrom) for (const k in g.ironFrom) g.ironFrom[k] *= 0.7;
}

// ships from over the sea: an island with no bloomery of its own buys iron tools at a high price on its shore
function overseasYear(S) {
  if (S.groups.some(g => g.home && !g.dead && craftBuilding(g, 'bloomery'))) return;
  const I = ironStats(S);
  const shore = S.groups.filter(g => g.home && !g.dead && g.landing && g.members.length >= 8 && ironToolsOf(g) < g.members.length * 0.4 && g.treasury > g.members.length * 6 + 25);
  for (const g of shore) {
    if (rnd(S) > 0.2) continue;
    const price = BASE.ironTools * 2 * circleIronPrice(S), q = Math.min(4, Math.floor((g.treasury - g.members.length * 6) / price));
    if (q < 1) continue;
    g.treasury -= q * price; g.ironTools = ironToolsOf(g) + q; g.tools = (g.tools || 0) + q;
    I.overseas++; I.overseasTools += q;
    const L = S._a.get(g.leader);
    const ev = log(S, 'trade', `К берегу «${g.name}» пристаёт заморский корабль: ${q} ${pl(q, 'железное орудие', 'железных орудия', 'железных орудий')} за ${Math.round(q * price)} мер еды`, g.landing.x, g.landing.y, g.hue,
      { why: sent(['на острове нет ни руды в деле, ни горна', 'чужие купцы знают это и берут вдвое', 'железо всё равно дешевле, чем жить с каменными топорами']), who: L ? [L.id] : undefined, gs: [g.id] });
    if (!S.firstShip) { S.firstShip = true; ev.first = true; }
    break;
  }
}

// iron and salt go with the tribute too
function tributeGoods(S, g, lord, rate) {
  const I = ironStats(S);
  const fe = (g.iron || 0) * rate * 1.5, sa = (g.salt || 0) * rate * 1.5;
  if (fe > 0) { g.iron -= fe; lord.iron = (lord.iron || 0) + fe; I.tribIron += fe; }
  if (sa > 0) { g.salt -= sa; lord.salt = (lord.salt || 0) + sa; I.tribSalt += sa; }
}

// the goods a trade road mainly carries give it a name
function wayWare(r) {
  if (!r || !r.goods) return null;
  const t = Object.values(r.goods).reduce((s, n) => s + n, 0), salt = r.goods.salt || 0, iron = (r.goods.iron || 0) + (r.goods.ironTools || 0);
  if (t < 4) return null;
  return salt >= t * 0.4 && salt >= iron ? 'salt' : iron >= t * 0.4 ? 'iron' : null;
}
function ironWay(S, w, r) {
  const ware = wayWare(r); if (ware === (w.ware || null)) return;
  w.ware = ware; w.name = wayName(S, w);
  if (ware) { const I = ironStats(S); if (ware === 'salt') I.saltRoads++; else I.ironRoads++; }
}

function ironYear(S) {
  for (const g of S.groups) {
    if (!g.home || g.dead) continue;
    craftHeirs(S, g); craftApprentices(S, g); ironDepYear(S, g);
  }
  overseasYear(S);
}

// war: iron arms; a raider takes the smith first
const ironCov = g => Math.min(1, ironToolsOf(g) / Math.max(1, g.members.length * 0.6));
function smithFirst(S, pool) {
  const i = pool.findIndex(m => m.master === 'forgeIron' || m.master === 'smeltIron' || m.craftOf === 'forgeIron');
  if (i < 0 || rnd(S) > 0.6) return null;
  ironStats(S).smithTaken++;
  return pool.splice(i, 1)[0];
}

function ironView(S, g) {
  const own = kind => { const b = craftBuilding(g, kind); if (!b || !b.owner) return null; const ow = craftOwner(S, g, b); return { type: b.owner.type, name: ow ? ow.name : null }; };
  const dep = g.ironDep != null && S._g.get(g.ironDep);
  return { owners: { smithy: own('smithy'), kiln: own('kiln'), bloomery: own('bloomery'), saltern: own('saltern') }, ironDep: dep ? { id: dep.id, name: dep.name } : null };
}
