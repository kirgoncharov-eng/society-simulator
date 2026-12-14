/* СХ.2: join the hero on the first morning after the scouts' ordinary choice of a home. */
const SAGA_MORNING = 9 * 60;
const SAGA_SEARCH_DAYS = 45;

function heroRoofGoal(S) {
  const H = S.hero, a = H && S._a.get(H.id), g = a && S._g.get(a.group);
  if (!g?.home) return null;
  const [head, members] = heroFamily(S, g, a);
  const site = g.site?.kind === 'house' && g.site.forH === head ? g.site : null;
  return {
    logs: H.logs || 0,
    need: roofCost(g),
    frame: site ? { done: Math.min(site.prog, site.need), need: site.need } : null,
    built: hasOwnRoof(S, g, members)
  };
}

function sagaWoodSpot(S, a, g) {
  const candidates = [];
  for (let cell = 0; cell < S.wood.length; cell++) {
    if (checkMapWood(S, g, cell)) continue;
    const point = cellCenter(cell);
    const distance = (point.x - a.x) ** 2 + (point.y - a.y) ** 2;
    candidates.push({ ...point, distance });
  }
  candidates.sort((left, right) => left.distance - right.distance);
  for (const { x, y } of candidates.slice(0, 8)) {
    const order = dayWorkOption(S, { kind: 'cutWood', day: S.tick, minute: S.minute, x, y });
    if (order.ok) return order.spot;
  }
  return null;
}

function prepareSagaMorning(S, heroId) {
  const first = S._a.get(heroId);
  if (S.tick !== 0 || S.minute !== 0 || S.hero || !first || first.age < 16 || !first.group)
    return noDayWork('Выберите взрослого переселенца в новой саге.');

  const world = restore(serialize(S));
  setHero(world, heroId);
  for (let day = 0; day <= SAGA_SEARCH_DAYS; day++) {
    const a = world._a.get(heroId), g = a && world._g.get(a.group);
    if (!a) return noDayWork('Ваш герой не дожил до первого утра в деревне.');
    if (g?.home) {
      world.minute = SAGA_MORNING;
      decideCmd(world, { on: true });
      const roof = heroRoofGoal(world);
      const wood = !roof.built && MAP_WOOD_JOBS.has(a.job) ? sagaWoodSpot(world, a, g) : null;
      return { ok: true, world, wood };
    }
    if (day < SAGA_SEARCH_DAYS) advanceDay(world);
  }
  return noDayWork('У общины пока нет места для поселения.');
}
