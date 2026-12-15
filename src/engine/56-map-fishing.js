/* Л7а: the hero can spend part of a working day at a real fishing spot. */
const MAP_FISH_MIN = 30;
const MAP_FISH_MAX = 180;
const MAP_ROD_MINUTES = 30;

function mapFishingPlan(S, plans, draft, light) {
  const order = draft.orders[0], a = heroDeciding(S), p = plans.get(draft.by);
  const g = a && S._g.get(a.group);
  const no = why => ({ result: noDayWork(why) });
  if (p?.kind === 'riverFish') return no('Сегодня вы уже вышли на рыбалку.');
  if (a?.id !== draft.by || !g?.home || !p || p.kind !== a.job || p.blocked || p.sea ||
      a.haul || a.load > 0 || a._travel || a.energy < 0.35 || unfree(a))
    return no('Сейчас вы заняты или слишком устали, чтобы идти на реку.');
  if (!riverFishingOpen(S)) return no('Сейчас на реке не рыбачат: лёд, половодье или буря.');

  const spot = S.riverFish.find(s => s.id === order.spot);
  if (!spot || dist(p.origin, spot) > RIVER_FISH_DISTANCE) return no('Это рыбное место слишком далеко от дома.');
  const { minute: start } = order;
  if (start < Math.ceil(light.sunrise * 60) || start >= p.finish)
    return no('Для рыбалки нужен светлый день.');
  if (p.leave != null && start >= p.leave) return no('Сегодня вы уже возвращаетесь домой.');

  const ordinary = { ...p };
  dayLife(S, new Map([[a.id, ordinary]]));
  if (ordinary.visits?.some(v => v.go < start && start < v.end))
    return no('Закончите то, чем сейчас заняты, прежде чем идти к реке.');

  const from = {};
  routinePosition(ordinary, start, from);
  const segments = [];
  const craft = !(a.rod > 0);
  let departure = start, outboundFrom = from;
  if (craft) {
    if (g.wood < RIVER_ROD_WOOD) return no('Нет удочки, а в деревне не хватает дерева на новую.');
    const supplies = dayWorkLeg(S, a, from, storeOf(g, 'wood'), start, false);
    if (!supplies) return no('Не добраться до дерева, чтобы сделать удочку.');
    outboundFrom = supplies.route.points.at(-1);
    departure = supplies.end + MAP_ROD_MINUTES;
    segments.push(supplies, { start: supplies.end, end: departure, place: outboundFrom, kind: 'craftRod' });
  }

  const out = dayWorkLeg(S, a, outboundFrom, spot, departure, false);
  const bank = out?.route.points.at(-1);
  const home = bank && dayWorkLeg(S, a, bank, p.origin, 0, true);
  if (!home || dist(bank, spot) > 1 || home.route.length > RIVER_FISH_DISTANCE * 1.4 ||
      out.route.length > RIVER_FISH_DISTANCE * 1.4)
    return no('К этому рыбному месту нет сухого пути туда и обратно.');

  const earlierWalk = Math.max(0, Math.min(start, p.arrive) - p.depart);
  const rodMinutes = craft ? MAP_ROD_MINUTES : 0;
  const road = earlierWalk + (out.arrive - start - rodMinutes) + home.arrive;
  const households = householdLoad(S, g, villageChildren(S).get(g.id));
  const budget = dayBudget({ ...a, _day: null, commute: road }, light, households);
  const ordinaryHours = Math.min(budget.work, a.job === 'home' ? 0 : Math.max(0, start - p.arrive) / 60);
  const available = Math.floor((budget.work - ordinaryHours) * 60) - rodMinutes;
  const minutes = Math.min(MAP_FISH_MAX, available, p.finish - out.arrive - home.arrive);
  if (minutes < MAP_FISH_MIN) return no('Сегодня уже не хватает времени порыбачить и вернуться засветло.');

  const until = out.arrive + minutes;
  home.start = until;
  home.arrive += until;
  home.end = home.arrive;
  home.kind = 'carryFish';
  segments.push(out, { start: out.arrive, end: until, place: bank, kind: 'riverFish' }, home);
  p.workSegments = segments;
  p.mapFishing = { spot: spot.id, start, arrive: out.arrive, until, back: home.end };
  const shift = Math.max(1, (p.leave ?? p.finish) - p.arrive) / 60;
  return {
    a, riverTrip: { spot, g }, craft, ordinaryHours, woodFraction: ordinaryHours / shift,
    result: { ok: true, spot: { id: spot.id, x: spot.x, y: spot.y }, arrive: out.arrive,
      until, back: home.end, minutes, craft, segments }
  };
}

function finishMapFishing(S, a, work) {
  const { riverTrip, craft, result } = work;
  if (craft && !makeRiverRod(S, riverTrip.g, a)) return 0;
  const hours = result.minutes / 60;
  const amount = finishRiverFishing(S, a, riverTrip, { work: hours });
  result.catch = amount;
  S.hero.fishWork = { day: S.tick - 1, spot: riverTrip.spot.id, minutes: result.minutes, catch: amount };
  return hours;
}
