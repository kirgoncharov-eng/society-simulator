// Only the village reckoning writes history. The HUD compares two closed months,
// including deliveries, consumption, transfers and spoilage, on the village's own date.
function economyStocks(g) {
  return { food: Math.max(0, g.treasury), wood: (g.wood || 0) + (g.fuel || 0),
    cloth: g.cloth || 0, tools: g.tools || 0, salt: g.salt || 0 };
}
function economyMonth(S, g) {
  const stock = economyStocks(g), prev = g.economy, delta = {};
  for (const k in stock) delta[k] = prev?.t === S.tick - 30 ? stock[k] - prev.stock[k] : 0;
  g.economy = { t: S.tick, stock, delta };
}
function economyView(S, g) {
  const adults = g.members.length, kids = (S.kids || []).filter(c => c.g === g.id).length;
  const pop = adults + kids, n = Math.max(1, adults), stock = economyStocks(g);
  const season = seasonOf(S.tick, S.climate), winter = season === 0;
  const coldSoon = winter || seasonOf(S.tick + 14, S.climate) === 0;
  const mouths = g.members.reduce((sum, id) => sum + (S._a.get(id)?.age < 18 ? 0.75 : 0.99), 0);
  const months = stock.food / Math.max(0.33, mouths * (winter ? 1.12 : 1) + kids * 0.33);
  const businesses = (g.builds || []).filter(b => b.familyWork && b.state !== 'ruin' && !b.closed)
    .map(b => ({ bid: b.id, kind: b.kind, state: b.state, processed: b.processed, earned: b.earned }));
  const view = { pop, kids, adults, businesses, bottleneck: null };
  let worst = 2;
  function row(k, level, why, buildHint, extra) {
    const i = lvlIdx(VILLAGE[k], level), delta = g.economy?.delta[k] || 0;
    const status = ['short', 'tight', 'ok', 'full'][i];
    view[k] = { stock: stock[k], perCap: stock[k] / Math.max(1, pop), delta, deltaMonth: delta,
      status, word: word(k, level, null, true), why, bottleneck: i < 2 ? buildHint : null, ...extra };
    if (i < worst && (k !== 'salt' || saltRisk)) { worst = i; view.bottleneck = { k, text: why, buildHint }; }
  }
  const grain = clamp(g.grain || 0, 0, stock.food), fresh = clamp(g.freshFood || 0, 0, stock.food - grain);
  const smoked = clamp(g.curedFood || 0, 0, stock.food - grain - fresh);
  const logs = g.wood || 0, fuel = g.fuel || 0, wool = g.wool || 0;
  row('food', months, months < 1 ? 'На месяц еды уже не хватит.' : months < 3 ? 'Запаса меньше чем на сезон.' :
    stock.food > storeCap(g) ? 'Хлеб лежит под открытым небом.' : g.granary ? 'Зерно под крышей.' : 'В ямах хлеб отсыревает.',
    months < 3 ? 'Отправьте людей за рыбой и на охоту.' : 'Сложите хлеб в амбар.', { months, grain, fresh });
  // Only cry crisis when heat is actually threatened (including straw/dung substitutes)
  // or a current timber requirement cannot be met. Summer reserves are not winter reserves.
  const needsLogs = livingHouses(g).length < (g.wantH || Math.ceil(n / 4)) && g.site?.kind !== 'house' ||
    (g.workshop && logs < 1 && stock.tools < n * 0.6);
  const heatNeed = hearthDemand(S, g, coldSoon) * (coldSoon ? 14 : 7);
  const heatStock = fuel + 0.55 * (g.straw || 0) + 0.6 * (g.dung || 0);
  const heat = heatNeed ? heatStock / heatNeed : 3;
  const logLevel = needsLogs ? logs / 3 : Math.max(1, logs / 3);
  const heatLevel = coldSoon ? heat : Math.max(0.25, heat);
  const shortage = Math.min(logLevel, heatLevel);
  const lackHeat = heatLevel < 1, lackLogs = logLevel < 1;
  row('wood', shortage,
    lackHeat && lackLogs ? 'Не хватает и дров для очагов, и брёвен для стройки.' :
    lackHeat ? (coldSoon ? 'Дров и заменителей меньше чем на две недели холода.' : 'Дров на неделю очагов не хватит.') :
    lackLogs ? 'Мало брёвен для начатой или нужной стройки.' : 'Есть чем топить и из чего строить.',
    lackHeat ? 'Заготовить хворост для очагов.' : 'Пополнить запас брёвен.', { logs, fuel, heatDays: heatNeed ? heatStock / hearthDemand(S, g, coldSoon) : null, lackHeat, lackLogs });
  row('cloth', stock.cloth / n, stock.cloth >= n * 0.5 ? 'Тёплой одежды хватает.' : wool ? 'Шерсть есть, а одеты ещё не все.' : 'Без тёплой одежды зимой чаще болеют.',
    wool ? 'Поставьте ткацкую избу.' : 'Выменяйте шерсть или заведите овец.', { wool });
  const iron = ironOf(S, g), stone = g.stone || 0;
  row('tools', stock.tools / n, stock.tools < n * 0.6 ? 'Без топоров и серпов работа идёт медленнее.' : 'Орудий хватает на всю артель.',
    !g.workshop ? 'Постройте мастерскую.' : stone < 1 ? 'Принесите камень в мастерскую.' : 'Поручите мастеру сделать орудия.',
    { iron, stone, ironTools: ironToolsOf(g), pots: g.pots || 0 });
  const smoke = worksAt(g, 'smokehouse');
  const smokeReady = smoke && logs >= 2 && (!smoke.familyWork || familyOperator(S, g, smoke).worker);
  const exposed = Math.max(0, fresh - (smokeReady ? Math.min(fresh, 3 + n * 0.6) : 0));
  // Same spoilage rates as foodSpoilage. A red warning means loss of about
  // a tenth of a monthly ration per resident, not just an empty salt jar.
  const lossIfUnsalted = Math.max(0, exposed - stock.salt * 6) * (winter ? 0.16 : 0.48);
  const saltRisk = !smokeReady && exposed >= Math.max(0.5, pop * 0.12) && lossIfUnsalted >= Math.max(0.2, pop * 0.1);
  row('salt', saltRisk ? stock.salt * 6 / exposed : exposed > stock.salt * 6 && exposed >= 0.1 ? 0.5 : Math.max(1, stock.salt / n),
    saltRisk ? 'Без соли заметная часть свежего улова испортится за месяц.' :
    exposed > stock.salt * 6 && exposed >= 0.1 ? 'Соли на весь свежий улов не хватит.' :
    fresh >= 0.1 ? smokeReady ? 'Улов можно закоптить без соли.' : 'Улов можно засолить.' : 'Свежего улова пока нет.',
    smokeReady ? 'Коптить улов на дровах.' : 'Выменять соль или поставить коптильню.', { smoked, exposed, lossIfUnsalted });
  return view;
}

// Physical endpoints are copied into the view. Do not call pathfinding,
// forestTarget, prepareDay or any of the setters from this read-only API.
function logisticsView(S, g) {
  const flows = [], shops = [], result = { flows, shops, bottleneck: null };
  if (!g?.home || g.dead) return result;
  const byFlow = new Map();
  const point = (p, label) => p && Number.isFinite(p.x) && Number.isFinite(p.y) &&
    p.x >= 0 && p.y >= 0 && p.x <= N * CS && p.y <= N * CS ? { x: p.x, y: p.y, label } : null;
  const home = point(g.home, g.name), foodStore = g.granary ? point(g.granary, 'Амбар') : home;
  const building = k => worksAt(g, k);
  const place = b => point(b, BUILD_KINDS[b?.kind]?.word || 'Стройка');
  const add = (kind, from, to, workers, note) => {
    if (!from || !to || !workers || (from.x === to.x && from.y === to.y)) return;
    const id = `${kind}:${from.x}:${from.y}:${to.x}:${to.y}:${note}`;
    const prior = byFlow.get(id);
    if (prior) { prior.workers += workers; return; }
    const flow = { kind, from, to, workers, active: true, note };
    flows.push(flow); byFlow.set(id, flow);
  };
  const season = seasonOf(S.tick, S.climate), smoke = building('smokehouse'), loom = building('loom');
  const wood = fuel => {
    const c = fuel ? g.fuelCell : g.woodCell;
    return c != null && c >= 0 && c < S.ter.length && forestAvailable(S, c, fuel) > 0.25
      ? point(cellCenter(c), fuel ? 'Дровяник в лесу' : 'Лесосека') : null;
  };
  for (const id of g.members) {
    const a = S._a.get(id);
    if (!a || unfree(a) || a.energy <= 0.1 || a.rite?.until > S.tick) continue;
    if (a.car) {
      const c = a.car, other = S._g.get(c.to);
      if (other?.home && !other.dead) {
        const there = point(other.home, other.name);
        add('trade', c.phase === 'go' ? home : there, c.phase === 'go' ? there : home, 1,
          `Караван несёт ${GACC[c.phase === 'go' ? c.x : c.y] || 'товар'}`);
        if (c.familyCargo && c.phase === 'back') add(c.familyCargo.kind === 'cloth' ? 'cloth' : 'fish', there, home, 1, 'Купленный товар семейного дела');
      }
      continue;
    }
    if (awayOf(S, a)) continue;
    if (a.haul && a.load > 0) {
      if (a.lk === 'wood' || a.lk === 'fuel') add('wood', point(a, a.name + ' несёт лес'), home, 1, 'Груз на пути к складу');
      if (a.lk === 'food') add('food', point(a, a.name + ' несёт еду'), foodStore, 1, 'Груз на пути к запасам');
      continue;
    }
    if (a.job === 'build' && g.site && a.siteTrip && a.siteTrip.id === g.site.id && ['wood', 'fuel'].includes(a.siteTrip.kind))
      add('wood', home, point(siteSpot(g, g.site), BUILD_KINDS[g.site.kind]?.word || 'Стройка'), 1, 'Подвоз выделенного леса на стройку');
    if (a.job === 'forgeIron') {
      const order = g.craftOrders?.forgeIron, smithy = order && buildingById(g, order.building);
      if (smithy && smithy.state !== 'ruin' && g.iron >= 1 && g.charcoal >= 0.25 && dist(a, smithy) <= 24)
        add('tools', place(smithy), home, 1, 'Кузнец кует орудия в общий запас');
    }
    if (a.job === 'craft' && g.workshop && a.craftKind === 'tools' && g.wood >= 1 && g.stone >= 1 &&
      !(S.hero?.shops?.length && familyWorkerAt(S, g, a)) && dist(a, g.workshop) <= 26)
      add('tools', point(g.workshop, 'Мастерская'), home, 1, 'Мастер делает орудия в общий запас');
    if (a.job === 'wood') add('wood', wood(a.firewood), home, 1, a.firewood ? 'Заготовка хвороста' : 'Заготовка брёвен');
    if (a.job === 'farm' && season !== 0 && g.fields.length && !g.thin) {
      const f = g.fields[(a.slot || 0) % g.fields.length];
      add('food', point(f, 'Поле'), foodStore, 1, 'Зерно с поля');
    }
    if (a.job === 'gather' || a.job === 'home' || a.job === 'fish') {
      const p = (S.riverFish || []).find(p => p.id === a.riverFishSeen?.at(-1)?.id);
      // The adult's committed work location is the actual fishing spot, not a guessed nearest river.
      if (!g.thin && p && dist(a, p) < 5 && riverFishingOpen(S))
        add('fish', point(p, 'Рыбное место'), foodStore, 1, 'Речной улов');
    }
  }
  for (const a of S.agents) if (a.car?.to === g.id && a.car.from !== g.id) {
    const other = S._g.get(a.car.from), c = a.car;
    if (!other?.home || other.dead) continue;
    const there = point(other.home, other.name);
    add('trade', c.phase === 'go' ? there : home, c.phase === 'go' ? home : there, 1, 'Караван соседей');
    if (c.familyCargo && c.phase === 'back') add(c.familyCargo.kind === 'cloth' ? 'cloth' : 'fish', home, there, 1, 'Товар семейного дела в пути');
  }
  const herders = g.members.map(id => S._a.get(id)).filter(a => a?.job === 'herd' && !awayOf(S, a) && !unfree(a)).length;
  if (season === 2 && g.shearYear === Math.floor(S.tick / 360) && g.wool > 0 && animalCount(g, 'sheep') > 0)
    add('wool', point(g.pasture, 'Выпас'), home, herders, 'Шерсть летней стрижки в запас');
  const barn = building('drybarn');
  if (season === 3 && barn?.seen > 0 && barn.saved > 0 && g.grainM > 0) {
    const farmers = g.members.map(id => S._a.get(id)).filter(a => a?.job === 'farm' && !awayOf(S, a) && !unfree(a)).length;
    add('food', place(barn), foodStore, farmers, 'Высушенное в овине зерно в запас');
  }
  for (const b of g.fishingBoats || []) {
    const last = b.last;
    if (!g.thin && last && S.tick - last.tick <= 1 && last.catch > 0)
      add('fish', point(last.water.at(-1), 'Место лова'), point(last.launch, 'Причал'), last.crew.length, 'Улов лодки');
    if (!g.thin && last && S.tick - last.tick <= 1 && last.catch > 0)
      add('fish', point(last.launch, 'Причал'), foodStore, last.crew.length, 'Рыба с берега в запас');
  }
  for (const b of g.builds || []) {
    if (!shopOpen(b)) continue;
    const v = b.familyWork ? familySeasonView(S, g, b) : null;
    const manager = v ? v.managerName : S.hero?.shops?.find(x => x.g === g.id && x.bid === b.id);
    shops.push({ bid: b.id, kind: b.kind, name: SHOP_NAME[b.kind], x: b.x, y: b.y,
      ownerId: b.owner.id, isHero: S.hero?.id === b.owner.id, state: b.state,
      processedSeason: v?.processedSeason || 0, earnedSeason: v?.earnedSeason || 0,
      managerName: v ? manager : manager ? S._a.get(manager.who)?.name || null : null, idleWhy: v?.idleWhy || '',
      ...(b.familyWork ? { supply: b.supply ? structuredClone(b.supply) : null, marketOrder: b.marketOrder ? {...b.marketOrder} : null,
        lastSupply: b.lastSupply ? {...b.lastSupply} : null, fuelStock: b.fuelStock || 0, cash: b.cash || 0, lifetime: v.lifetime } : {}) });
    const batch = b.lastBatch, op = v && familyOperator(S, g, b);
    const trip=b.supply?.trip, supplier=b.supply && S._a.get(b.supply.who), neighbor=trip && S._g.get(trip.to);
    if(trip && supplier?.visit?.why==='familySupply' && neighbor?.home) {
      const there=point(neighbor.home,neighbor.name);
      add(trip.back && trip.amount>0 ? b.supply.kind==='wool'?'wool':'fish' : 'trade',
        trip.back?there:home,trip.back?home:there,1,trip.back?'Сырьё в пути к делу':'Поставщик идёт за сырьём');
    }
    const supply = b.lastSupply;
    if (supply && S.tick-supply.t<7 && supply.amount>0) {
      const worker = supply.who && S._a.get(supply.who);
      const source = supply.kind==='freshFood' ? foodStore : home;
      add(supply.kind==='freshFood'?'fish':supply.kind==='wool'?'wool':'wood', source, place(b), 1,
        'Поставка сырья в дело' + (worker ? ' — '+worker.name : ''));
    }
    if (batch?.processed > 0 && S.tick - batch.t < 30 && op?.worker && !g.thin) {
      const at = place(b);
      if (b.kind === 'smokehouse') {
        add('fish', foodStore, at, 1, 'Свежая еда в коптильню — последняя партия');
        add('fish', at, foodStore, 1, 'Копчёное в запас — последняя партия');
      } else if (b.kind === 'loom') {
        add('wool', home, at, 1, 'Шерсть из запаса — последняя партия');
        add('cloth', at, home, 1, 'Ткань в запас — последняя партия');
      } else if (b.kind === 'tavern') add('food', foodStore, at, 1, 'Зерно на пиво — последняя варка');
    }
    const t = b.lastTrade, fair = t && (S.fairs || []).find(f => f.id === t.fair && !f.gone), to = t && S._g.get(t.to);
    if (t && t.t === S.tick && fair && to?.home && !to.dead) {
      const market = point(fair, fair.name || 'Торжище');
      add(t.kind, place(b), market, 1, 'Товар продан на торжище');
      add('trade', market, point(to.home, to.name), 1, 'Купленный товар к соседям');
    }
  }
  const v = economyView(S, g), bn = v.bottleneck;
  if (bn) {
    const at = bn.k === 'food' ? foodStore : bn.k === 'wood' ? (v.wood.lackHeat ? wood(true) : wood(false)) :
      bn.k === 'salt' ? place(smoke) : bn.k === 'cloth' ? place(loom) || point(g.pasture, 'Выпас') :
      place(building('smithy')) || point(g.workshop, 'Мастерская');
    result.bottleneck = { k: bn.k, x: (at || home).x, y: (at || home).y, text: bn.text };
  }
  return result;
}
