/* Village hearths share firewood. Straw from harvest and dry dung can only partly replace it. */
function hearthDemand(S, g, winter = seasonOf(S.tick, S.climate) === 0) {
  const hearths = g.hearths || 0;
  if (!hearths) return 0;
  const cold = S.climate === 'north' ? 0.12 : S.climate === 'south' ? 0.057 : 0.085;
  return hearths * (0.045 + (winter ? cold : 0)) + Math.min(g.members.length, hearths * 5) * 0.01;
}
function hearthDay(S, g, season) {
  if (!g.hearths) return;
  const winter = season === 0, use = hearthDemand(S, g, winter);
  const reserved = g.wattleNeed ? 1 : 0;
  const wood = Math.min(Math.max(0, (g.fuel || 0) - reserved), use);
  g.fuel = (g.fuel || 0) - wood;
  if (!winter && g.goats) {
    const stock = g.dung || 0;
    g.dung = stock + Math.max(0, Math.min(g.goats * 0.9 - stock, g.goats * 0.0025));
  }
  const straw = Math.min(g.straw || 0, (use - wood) / 0.55);
  const dung = Math.min(g.dung || 0, Math.max(0, (use - wood - straw * 0.55) / 0.60));
  if (straw) g.straw -= straw;
  if (dung) g.dung -= dung;
  g.heat = clamp((wood + straw * 0.55 + dung * 0.60) / use, 0, 1);
  g.hearthSmoke = (straw * 0.55 + dung * 0.60) / use;
  if (wood < use * 0.85) g.fuelDays = (g.fuelDays || 0) + 1;
}
function hearthMonth(S) {
  for (const g of S.groups) {
    if (!g.home) continue;
    const used = new Set();
    for (const id of g.members) {
      const person = S._agentsById[id];
      if (person?.house) used.add(person.house);
    }
    g.hearths = g.houses.reduce((n, h) => n + (!h.ruined && (used.has(h.id) || S._a.get(h.owner)?.group === g.id) ? 1 : 0), 0);
    if (g.straw) g.straw *= 0.97;
    if ((g.fuelDays || 0) >= 15) {
      S.stats.fuelShortMonths = (S.stats.fuelShortMonths || 0) + 1;
      if (S.tick >= (g.fuelNews || 0)) {
        g.fuelNews = S.tick + 720;
        log(S, 'forest', `В «${g.name}» не хватает дров`, g.home.x, g.home.y, g.hue, {
          why: sent([g.fuelCell == null ? 'поблизости негде заготавливать дрова' : 'лесорубы не успевают пополнять запас', g.hearthSmoke > 0 ? 'жгут солому и сухой помёт, в домах дымно' : '', seasonOf(S.tick, S.climate) === 0 ? 'очаги остывают, жильцы мёрзнут' : 'дров не хватает даже для готовки']), gs: [g.id], causes: g.forestCut ? [g.forestCut] : undefined
        });
      }
    }
    g.coldRun = (g.fuelDays || 0) >= 15 ? (g.coldRun || 0) + 1 : 0; // Л3: months in a row with too little firewood
    g.fuelDays = 0;
  }
}
function beginEarthHouse(S, g) {
  const wood = g.wood >= 1 ? 1 : 0, wattles = wood ? 0 : 1;
  if (wattles && (!g.wattleNeed || (g.fuel || 0) < wattles)) return false;
  const site = plotChoice(S, g, g.yardNext?.q) || houseSpot(S, g); // Б8: the family's quarter
  return !!site && beginSite(S, g, { ...site, need: 90, earth: true, wattles, forH: g.yardNext?.head }, wood);
}
function timberShortage(S, g, needsTimber) {
  if (!needsTimber || g.woodCell != null || g.wood >= 5 || S.tick < (g.timberNews || 0)) return;
  // The nearest cut is a cause even if it was another village that felled it.
  let cell = -1, distance = 420;
  for (const c in S.forestCuts) {
    const d = dist(cellCenter(+c), g.home);
    if (d < distance) { cell = +c; distance = d; }
  }
  const cause = g.forestCut || S.forestCuts[cell];
  if (!cause) return;
  const cut = eventById(S, cause);
  g.timberNews = S.tick + 1080;
  log(S, 'forest', `В «${g.name}» строить не из чего`, g.home.x, g.home.y, g.hue, {
    why: sent([cut ? `ближний лес вырубили в ${Math.floor(cut.t / 360)}-м году` : 'ближний лес сведён', 'запас брёвен иссяк, а молодые деревья ещё тонки', 'для новых срубов и починки нужны брёвна']),
    gs: [g.id], causes: [cause]
  });
}
