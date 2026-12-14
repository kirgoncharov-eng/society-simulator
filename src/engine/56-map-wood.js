/* С1.5. A player may choose where to spend the rest of this day felling timber. */
const MAP_WOOD_JOBS = new Set(['wood', 'gather', 'home']);
const MAP_WOOD_MIN = 30;

function checkMapWood(S, g, cell) {
  if (S.occ[cell] || forestAvailable(S, cell, false) <= 0.25) return 'Здесь нет зрелого леса на брёвна.';
  if (!usable(S, cell, g)) return 'Этот лес чужой. Сначала договоритесь о рубке.';
  if (forestClosed(S, cell, g)) return 'В этой роще рубить нельзя.';
  return '';
}

function mapWoodPlan(S, plans, draft) {
  const order = draft.orders[0], a = heroDeciding(S), p = plans.get(draft.by);
  const g = a && S._g.get(a.group), cell = order.cell;
  const no = why => ({ result: noDayWork(why) });
  if (!a || a.id !== draft.by || !p || !g?.home || !MAP_WOOD_JOBS.has(a.job) || p.kind !== a.job ||
      a.haul || a._travel || p.blocked || p.sea || a.energy < 0.3 || unfree(a))
    return no('Сейчас вы заняты или слишком устали, чтобы рубить лес.');
  if (hasOwnRoof(S, g, heroFamily(S, g, a)[1]) || (S.hero.logs || 0) >= roofCost(g))
    return no('Для вашей избы уже достаточно брёвен.');
  if (a.load > 0 && a.lk !== 'wood') return no('Сначала отнесите свой груз в деревню.');
  const warning = checkMapWood(S, g, cell);
  if (warning) return no(warning);

  const start = order.minute;
  const light = daylightHours(S.tick);
  const earliest = Math.ceil(light.sunrise * 60);
  const finish = Math.min(p.finish, Math.floor(light.sunset * 60));
  if (start < earliest || start >= finish) return no('Для рубки нужен светлый день.');
  if (p.leave != null && start >= p.leave) return no('Сегодня вы уже возвращаетесь домой.');

  const ordinary = { ...p };
  dayLife(S, new Map([[a.id, ordinary]]));
  if (ordinary.visits?.some(v => v.go < start && start < v.end))
    return no('Закончите то, чем сейчас заняты, прежде чем идти в лес.');
  const from = {};
  routinePosition(ordinary, start, from);
  const wood = cellCenter(cell);
  const out = dayWorkLeg(S, a, from, wood, start, a.load > 0);
  if (!out) return no('К этому лесу нет сухого пути.');
  const place = out.route.points.at(-1);
  if (cellAt(place.x, place.y) !== cell) return no('К стволам здесь не подойти.');
  const bring = dayWorkLeg(S, a, place, storeOf(g, 'wood'), 0, true);
  const homeFrom = bring?.route.points.at(-1);
  const goHome = homeFrom && dayWorkLeg(S, a, homeFrom, p.origin, 0, false);
  if (!bring || !goHome) return no('Из этого леса не получится принести брёвна в деревню.');
  const until = finish - bring.arrive - goHome.arrive;
  const minutes = until - out.arrive;
  if (minutes < MAP_WOOD_MIN) return no('Сегодня не хватит света, чтобы нарубить и донести брёвна.');
  bring.start += until; bring.arrive += until; bring.end += until;
  bring.kind = 'delivery';
  goHome.start += bring.end; goHome.arrive += bring.end; goHome.end += bring.end;
  const segments = [out, { start: out.arrive, end: until, place, kind: 'wood' }, bring, goHome];
  p.workSegments = segments;
  const shift = Math.max(1, (p.leave ?? finish) - p.arrive);
  const prior = a.job === 'home' ? 0 : clamp((start - p.arrive) / shift, 0, 1);
  return { a, g, cell, minutes, woodFraction: prior, newFraction: Math.min(1 - prior, minutes / shift),
    result: { ok: true, spot: { ...place, cell }, arrive: out.arrive, until, back: bring.end, minutes, segments } };
}

function finishMapWood(S, g, a, work, effort, syn, ironBonus) {
  if (work?.a !== a || work.g !== g || work.cell === undefined || effort <= 0) return 0;
  const cell = work.cell;
  if (checkMapWood(S, g, cell)) return 0;
  const v = cutWood(S, g, cell, 0.1 * effort * syn * HAUL * ironBonus, false);
  if (v <= 0) return 0;
  // The plan includes the laden route to the store. This wood never also enters the carry queue.
  addStock(g, 'wood', v);
  S.stats.timberCut = (S.stats.timberCut || 0) + v;
  const harvest = S.stats.forestTrips ||= [0, 0];
  harvest[0]++; harvest[1] += dist(g.home, work.result.spot);
  const H = S.hero;
  H.logs = (H.logs || 0) + v;
  if (H.task?.k === 'roof') H.task.got += v;
  H.woodWork = { day: S.tick - 1, cell, minutes: work.minutes, logs: v };
  work.result.logs = v;
  return effort;
}
