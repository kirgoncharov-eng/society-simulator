/* Б4а: deposits belong to the land. Work orders drive village production. */
const CRAFT_STOCKS = ['clay', 'pots', 'charcoal', 'ore', 'iron', 'salt', 'charWood'];
const CRAFT_TRANSFER = [...CRAFT_STOCKS, 'freshFood', 'curedFood'];
const CRAFT_WORKS = new Set(['kiln', 'charcoal', 'bloomery', 'smithy', 'saltern']);
const CRAFT_RECIPES = {
  firePots: { work: 6, input: { clay: 2, fuel: 1 }, output: 'pots', amount: 4 },
  burnCharcoal: { work: 5, input: { charWood: 4 }, output: 'charcoal', amount: 1 },
  smeltIron: { work: 8, input: { ore: 2, charcoal: 2 }, output: 'iron', amount: 2 },
  forgeIron: { work: 6, input: { iron: 1, charcoal: 0.25 }, output: 'ironTools', amount: 2 },
  boilSalt: { work: 5, input: { fuel: 2 }, output: 'salt', amount: 2 }
};
const CRAFT_JOBS = ['forgeIron', 'smeltIron', 'burnCharcoal', 'digOre', 'boilSalt', 'firePots', 'digClay'];
const DEPOSIT_RANGE = { clay: 245, ore: 330, salt: 190 };
const DEPOSIT_WORD = { clay: 'глина', ore: 'болотная руда', sea: 'морская вода', spring: 'соляной ключ' };
const ironOf = (S, g) => g?.iron || 0;
const saltOf = (S, g) => g?.salt || 0;
const ironToolsOf = g => g.ironTools || 0;
const stoneToolsOf = g => Math.max(0, (g.tools || 0) - ironToolsOf(g));

function geology(S) {
  // A separate seeded stream keeps geology from reshuffling the first boats.
  const geo = { rng: (S.seed ^ 0x294df63b) | 0 };
  const clay = [], ore = [], coast = [], springs = [];
  for (let cell = 0; cell < S.ter.length; cell++) {
    const tile = S.ter[cell], { x, y } = cellCenter(cell);
    if (tile === 'b') { coast.push({ cell, x, y, score: rnd(geo) }); continue; }
    if (!'grmf'.includes(tile)) continue;
    const low = S.relief[cell] / 1000, river = riverDist(S, x, y);
    const marsh = tile === 'm', wet = marsh || low < 0.55 && (river < 115 || tile === 'r');
    const edge = tile === 'f' || [cell - 1, cell + 1, cell - N, cell + N].some(c => S.ter[c] === 'f');
    if (river < 88 || low < 0.53 || marsh) {
      clay.push({ cell, x, y, score: rnd(geo) + (river < 65 ? 0.24 : 0) + (marsh ? 0.12 : 0) });
    }
    if (wet || edge && low < 0.61) ore.push({ cell, x, y, score: rnd(geo) + (wet ? 0.24 : 0) + (edge ? 0.24 : 0) });
    if (tile === 'r' && low < 0.5 && river > 65) springs.push({ cell, x, y, score: rnd(geo) });
  }
  const deposits = [];
  const scatter = (list, kind, source, count, spacing, base, extra) => {
    const selected = [];
    for (const { cell, x, y } of list.sort((a, b) => b.score - a.score)) {
      if (selected.length >= count) break;
      const point = { x, y };
      if (selected.some(p => dist(point, p) < spacing)) continue;
      const capacity = base === null ? null : base + Math.floor(rnd(geo) * extra);
      selected.push(point);
      deposits.push({ id: deposits.length, kind, source, cell, x, y, capacity, remaining: capacity });
    }
  };
  scatter(clay, 'clay', 'clay', 20, 100, 95, 110);
  if (rnd(geo) < (S.islandType === 'marsh' ? 0.92 : 0.77)) scatter(ore, 'ore', 'ore', 12, 125, 100, 140);
  if (rnd(geo) < 0.98) scatter(coast, 'salt', 'sea', 32, 56, null, 0);
  if (rnd(geo) < 0.15) scatter(springs, 'salt', 'spring', 1, 0, 45, 45);
  return deposits;
}

function depositsNear(S, g) {
  if (!g?.home) return [];
  return (S.deposits || []).filter(d =>
    d.remaining !== 0 && dist(d, g.home) <= DEPOSIT_RANGE[d.kind]
    && reach(S, g.home.x, g.home.y, d.x, d.y)
  ).sort((a, b) => dist(a, g.home) - dist(b, g.home));
}
const depositView = S => (S.deposits || []).map(d => ({ ...d, word: DEPOSIT_WORD[d.source] }));

function initCrafts(g) {
  for (const stock of CRAFT_STOCKS) g[stock] ??= 0;
  g.ironTools ??= 0; // Tools recorded by earlier models were stone.
}
function transferTools(from, to, amount) {
  if (!amount) return;
  const iron = ironToolsOf(from) * (amount / from.tools);
  from.tools -= amount;
  to.tools = (to.tools || 0) + amount;
  if (iron) { from.ironTools -= iron; to.ironTools = ironToolsOf(to) + iron; }
}
function transferCraftStocks(from, to, share) {
  for (const stock of CRAFT_TRANSFER) {
    const amount = (from[stock] || 0) * share;
    if (amount) { from[stock] -= amount; to[stock] = (to[stock] || 0) + amount; }
  }
}

const craftBuilding = (g, kind) => g.builds.find(b => b.kind === kind && b.state !== 'ruin');
const craftStats = S => S.stats.crafts ||= { built: {}, made: {} };
const saltSourceUsable = d => d && (d.remaining === null || d.remaining >= 1);
function craftPlan(S, g) {
  const near = depositsNear(S, g);
  const sites = {};
  for (const kind of CRAFT_WORKS) sites[kind] = craftBuilding(g, kind) || null;
  const clay = near.find(d => d.kind === 'clay' && !S.occ[d.cell]);
  const ore = near.find(d => d.kind === 'ore' && !S.occ[d.cell]);
  const salt = near.find(d => d.kind === 'salt' && saltSourceUsable(d));
  const brine = sites.saltern && near.find(d => d.kind === 'salt' && saltSourceUsable(d) && dist(d, sites.saltern) <= 48);
  const firewood = g.fuelCell == null ? null : cellCenter(g.fuelCell);
  return { sites, clay, ore, salt, brine, firewood };
}
function craftSite(S, g, plan, n, window) {
  if (!plan || !window || g.houses.length < 2 || g.treasury < n * 2) return null;
  const { sites, clay, ore, salt, firewood } = plan;
  const wantsIron = n >= 8 && firewood && (ore || g.ore >= 2 || g.iron >= 1);
  const next = [
    [n >= 6 && salt && (g.landing || salt.source === 'spring'), 'saltern', salt],
    [wantsIron, 'charcoal', firewood],
    [wantsIron && sites.charcoal, 'bloomery', ore || sites.charcoal],
    [sites.bloomery && (ore || g.iron >= 1), 'smithy', sites.bloomery],
    [n >= 6 && clay, 'kiln', clay]
  ];
  for (const [want, kind, focus] of next) {
    const k = BUILD_KINDS[kind];
    if (!want || sites[kind] || g.stone < k.stone || window < k.window) continue;
    const site = placeBy(S, g, kind, focus);
    if (site) return site;
  }
  return null;
}

function finishCraftSite(S, g, site) {
  const b = addBuilding(S, g, site), stats = craftStats(S).built;
  stats[b.kind] = (stats[b.kind] || 0) + 1;
  b.craftEvent = cite(S, note(S, 'tech', '«' + g.name + '» заканчивает постройку: ' + BUILD_KINDS[b.kind].word, b.x, b.y, g.hue, { gs: [g.id] }).id);
  ironOwnerAtBuild(S, g, b); // Б4б
}

function craftOrders(S, g, plan, lean) {
  const orders = {};
  if (!plan || lean || g.members.length < 6) return orders;
  const { sites, clay, ore, brine } = plan, n = g.members.length;
  const ironDemand = ironToolsOf(g) < n * 0.65;
  if (sites.smithy && ironDemand && g.iron >= 1 && g.charcoal >= 0.25) orders.forgeIron = { building: sites.smithy.id };
  if (sites.bloomery && g.iron < Math.max(3, n * 0.3) && g.ore >= 2 && g.charcoal >= 2) orders.smeltIron = { building: sites.bloomery.id };
  if (sites.charcoal && g.charcoal < 4 && (ore || g.ore >= 2 || g.iron >= 1)) {
    orders.burnCharcoal = { building: sites.charcoal.id };
    if (g.charWood < 4 && g.charCell == null) g.charCell = nearestForest(S, sites.charcoal, g, true);
  }
  if (sites.bloomery && ore && g.ore < 6) orders.digOre = { deposit: ore.id };
  if (sites.saltern && brine && g.salt < Math.max(4, n * 0.75)) orders.boilSalt = { building: sites.saltern.id, deposit: brine.id };
  if (sites.kiln && g.pots < n * 0.65) {
    if (g.clay >= 2) orders.firePots = { building: sites.kiln.id };
    if (clay && g.clay < 5) orders.digClay = { deposit: clay.id };
  }
  return orders;
}

function craftFirewood(S, g, building) {
  const c = g.charCell;
  if (c == null) return null;
  if (!S.occ[c] && forestAvailable(S, c, true) > 0.25 && usable(S, c, g) && !forestClosed(S, c, g)) return c;
  return g.charCell = nearestForest(S, building, g, true);
}
function craftTarget(S, g, job) {
  const order = g.craftOrders?.[job];
  if (!order) return null;
  if (order.building === undefined) {
    const d = S.deposits[order.deposit];
    return d?.remaining > 0 && !S.occ[d.cell] ? d : null;
  }
  const building = buildingById(g, order.building);
  if (!building || building.state === 'ruin') return null;
  if (job !== 'burnCharcoal' || g.charWood >= 4) return building;
  const c = craftFirewood(S, g, building);
  return c == null ? null : cellCenter(c);
}

function craftWork(S, g, worker, effort) {
  const job = worker.job, order = g.craftOrders[job], target = craftTarget(S, g, job);
  if (!target || !within(worker.x - target.x, worker.y - target.y, 24)) return false;
  const d = S.deposits[order.deposit];
  if (order.building === undefined) {
    if (worker.load && worker.lk !== d.kind) return false;
    const take = Math.min(d.remaining, effort * 0.75);
    if (take <= 0) return false;
    d.remaining -= take;
    load(worker, d.kind, take);
    if (!d.remaining) worker.haul = true;
    return true;
  }
  if (job === 'burnCharcoal' && g.charWood < 4) {
    if (worker.load && worker.lk !== 'charWood') return false;
    const cut = cutWood(S, g, g.charCell, effort * 0.85, true);
    if (!cut) return false;
    load(worker, 'charWood', cut);
    const stats = craftStats(S);
    stats.charWoodCut = (stats.charWoodCut || 0) + cut;
    return true;
  }
  const recipe = CRAFT_RECIPES[job];
  if (job === 'boilSalt' && !saltSourceUsable(d)) return false;
  const reserve = recipe.input.fuel ? hearthDemand(S, g, seasonOf(S.tick, S.climate) === 0) * 1.5 : 0;
  const inputs = Object.entries(recipe.input);
  if (inputs.some(([stock, amount]) => (g[stock] || 0) < amount + (stock === 'fuel' ? reserve : 0))) return false;
  const progress = g.craftProgress ||= {};
  const work = (progress[job] || 0) + effort;
  progress[job] = work;
  if (work < recipe.work) return effort > 0;
  progress[job] -= recipe.work;
  for (const [stock, amount] of inputs) g[stock] -= amount;
  if (job === 'boilSalt' && d.remaining !== null) d.remaining -= 1;
  g[recipe.output] += recipe.amount;
  if (recipe.output === 'ironTools') g.tools += recipe.amount;
  const made = craftStats(S).made;
  made[recipe.output] = (made[recipe.output] || 0) + recipe.amount;
  if (recipe.output === 'iron' || recipe.output === 'salt') firstCraft(S, g, target, recipe.output, d, worker);
  craftMade(S, g, worker, job, target, recipe.amount); // Б4б: the owner, the smith's pay, the chief's share
  return true;
}

function firstCraft(S, g, building, product, source, worker) {
  const firsts = g.craftFirst ||= {};
  if (firsts[product]) return;
  const world = S.craftFirst ||= {};
  const first = !world[product], iron = product === 'iron';
  const why = iron ? 'Болотную руду нагрели в горне на древесном угле.'
    : source.source === 'sea' ? 'Выпарили морскую воду на дровах.' : 'Выпарили воду соляного ключа на дровах.';
  const event = log(S, 'tech', (iron ? 'Первое железо' : 'Первая соль') + ' в «' + g.name + '»', building.x, building.y, g.hue,
    { craft: product, first, why, gs: [g.id], who: [worker.id], causes: [building.craftEvent].filter(Boolean) });
  firsts[product] = cite(S, event.id);
  if (first) world[product] = event.id;
}

function craftView(S, g) {
  const buildings = g.builds.filter(b => CRAFT_WORKS.has(b.kind)).map(b => ({
    id: b.id, kind: b.kind, x: b.x, y: b.y, built: b.built, angle: b.angle, footprint: { ...b.footprint }, state: b.state
  }));
  return {
    stocks: Object.fromEntries(CRAFT_STOCKS.map(k => [k, g[k] || 0])),
    tools: { stone: stoneToolsOf(g), iron: ironToolsOf(g) },
    buildings, deposits: depositsNear(S, g).map(d => d.id),
    site: CRAFT_WORKS.has(g.site?.kind) ? { ...placedSite(g.site), kind: g.site.kind, phase: g.site.phase,
      footprint: { ...g.site.footprint }, materials: { ...g.site.materials }, progress: g.site.prog / g.site.need } : null,
    jobs: g.members.flatMap(id => {
      const job = S._agentsById[id]?.job, order = g.craftOrders?.[job];
      return order ? [{ id, job, ...order }] : [];
    }),
    first: { ...g.craftFirst }
  };
}

// The two animal-food subsets share the treasury but have their own spoilage rates.
function animalFoodIn(g, amount) {
  if (!amount) return;
  g.treasury += amount;
  g.freshFood = (g.freshFood || 0) + amount;
}
function animalFoodKeep(g, before) {
  if (!g.freshFood && !g.curedFood) return;
  const fraction = before > 0 ? Math.max(0, g.treasury) / before : 0;
  g.freshFood *= fraction;
  g.curedFood *= fraction;
  if (g.familyWorks) for (const b of g.builds) if (b.familyWork && b.kind === 'smokehouse' && b.inventory)
    b.inventory = Math.min(b.inventory * fraction, g.curedFood);
}
function foodSpoilage(S, g, adults) {
  const rate = g.granary ? 0.012 : 0.05, total = Math.max(0, g.treasury);
  const grain = Math.min(g.grain || 0, total);
  const tracked = Math.min(1, (total - grain) / ((g.freshFood || 0) + (g.curedFood || 0) || 1));
  const fresh = (g.freshFood || 0) * tracked, cured = (g.curedFood || 0) * tracked;
  if (g.familyWorks) for (const b of g.builds) if (b.familyWork && b.kind === 'smokehouse' && b.inventory)
    b.inventory = Math.min(b.inventory, cured);
  const batch = g.familyWorks && familyProcess(S, g, fresh, grain);
  const smoked = batch ? batch.smoked : 0, share = batch ? batch.share : 0;
  // The owner's tenth went home before salting. Only the remainder can spoil here.
  const preserve = smoked + Math.min(Math.max(0, fresh - smoked - share), saltOf(S, g) * 6);
  g.salt -= (preserve - smoked) / 6;
  const cold = seasonOf(S.tick, S.climate) === 0;
  const freshRate = cold ? 0.16 : 0.48, curedRate = cold ? 0.006 : 0.012;
  const potShield = Math.min(1, g.pots / Math.max(1, adults * 0.5)) * 0.72;
  const damp = worksAt(g, 'drybarn') ? 0 : S.weather?.kind === 'rain' || S.weather?.kind === 'storm' ? 0.045 : 0.018;
  const storedGrain = grain - (batch ? batch.wages : 0);
  const grainLoss = storedGrain * (rate + damp) * (1 - potShield);
  g.grain = storedGrain - grainLoss;
  g.freshFood = Math.max(0, fresh - share - preserve) * (1 - freshRate);
  g.curedFood = (cured + preserve) * (1 - curedRate);
  if (g.familyWorks) for (const b of g.builds) if (b.familyWork && b.kind === 'smokehouse' && b.inventory)
    b.inventory = Math.min(b.inventory * (1 - curedRate), g.curedFood);
  g.treasury -= grainLoss + (total - grain - fresh - cured) * rate + fresh - share + cured - g.freshFood - g.curedFood;
  if (cold && cured + preserve > 0) {
    const saved = (cured + preserve) * (freshRate - curedRate);
    const stats = craftStats(S);
    stats.winterFoodSaved = (stats.winterFoodSaved || 0) + saved;
  }
}
