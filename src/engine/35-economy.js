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
  const winter = seasonOf(S.tick, S.climate) === 0, need = hearthDemand(S, g) * 30;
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
    if (i < worst && (k !== 'salt' || fresh > 0 && !smoke)) { worst = i; view.bottleneck = { k, text: why, buildHint }; }
  }
  const grain = clamp(g.grain || 0, 0, stock.food), fresh = clamp(g.freshFood || 0, 0, stock.food - grain);
  const smoked = clamp(g.curedFood || 0, 0, stock.food - grain - fresh);
  const logs = g.wood || 0, fuel = g.fuel || 0, wool = g.wool || 0;
  row('food', months, months < 1 ? 'На месяц еды уже не хватит.' : months < 3 ? 'Запаса меньше чем на сезон.' :
    stock.food > storeCap(g) ? 'Хлеб лежит под открытым небом.' : g.granary ? 'Зерно под крышей.' : 'В ямах хлеб отсыревает.',
    months < 3 ? 'Отправьте людей за рыбой и на охоту.' : 'Сложите хлеб в амбар.', { months, grain, fresh });
  const heat = need ? fuel / need : 3;
  row('wood', Math.min(heat, logs / 3), heat < 1 ? 'Дров на месяц не хватит.' : logs < 3 ? 'Мало брёвен для стройки.' : 'Есть чем топить и из чего строить.',
    heat < 1 ? 'Заготовьте хворост для очагов.' : 'Пошлите лесорубов за брёвнами.', { logs, fuel });
  row('cloth', stock.cloth / n, stock.cloth >= n * 0.5 ? 'Тёплой одежды хватает.' : wool ? 'Шерсть есть, а одеты ещё не все.' : 'Без тёплой одежды зимой чаще болеют.',
    wool ? 'Поставьте ткацкую избу.' : 'Выменяйте шерсть или заведите овец.', { wool });
  const iron = ironOf(S, g), stone = g.stone || 0;
  row('tools', stock.tools / n, stock.tools < n * 0.6 ? 'Без топоров и серпов работа идёт медленнее.' : 'Орудий хватает на всю артель.',
    !g.workshop ? 'Постройте мастерскую.' : stone < 1 ? 'Принесите камень в мастерскую.' : 'Поручите мастеру сделать орудия.',
    { iron, stone, ironTools: ironToolsOf(g), pots: g.pots || 0 });
  const smoke = worksAt(g, 'smokehouse') && logs >= 2;
  row('salt', fresh ? stock.salt * 6 / fresh : stock.salt / n,
    fresh > stock.salt * 6 ? smoke ? 'Улов можно закоптить без соли.' : 'Соли на весь улов не хватит.' : fresh ? 'Улов можно засолить.' : 'Свежего улова пока нет.',
    smoke ? 'Коптите улов на дровах.' : 'Выменяйте соль или поставьте коптильню.', { smoked });
  return view;
}
