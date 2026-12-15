/* С1.1 — one detour from the hero's timber shift to an existing common field. */
const FIELD_HELP_MINUTES = 90;
const FIELD_HELP_END = 12 * 60;
const noDayWork = why => ({ ok: false, why });

function dayWorkLeg(S, a, from, to, start, loaded) {
  const route = walkingRoute(S, a, from.x, from.y, to.x, to.y);
  if (!route || route.crossings.length || route.backCrossings.length) return null;
  const minutes = Math.ceil(route.length / (loaded ? LOAD_SPEED : WALK_SPEED));
  return { route, start, arrive: start + minutes, end: start + minutes, kind: 'walk' };
}

function dayWorkPosition(leg, minute, point) {
  if (leg.route) {
    const duration = leg.arrive - leg.start;
    positionOnRoute(leg.route, leg.route.length * (duration ? clamp((minute - leg.start) / duration, 0, 1) : 1), point);
  } else {
    point.x = leg.place.x;
    point.y = leg.place.y;
  }
}

function dayWorkPlan(S, plans, draft) {
  const a = heroDeciding(S), p = plans?.get(draft.by);
  const g = a && S._g.get(a.group), site = g?.site;
  const out = draft.orders[0];
  const result = why => ({ result: noDayWork(why) });
  if (a?.id !== draft.by || a.htask !== 'roof' || a.job !== 'wood' || a.firewood || p?.kind !== 'wood' ||
      !p.route || p.leave == null || p.blocked || !g?.home || unfree(a))
    return result('Сейчас вы не рубите лес на свою избу.');
  if (out.minute < p.arrive || out.minute >= p.leave)
    return result('Сначала дойдите до леса, пока рабочий день ещё не закончился.');

  const neighbour = S._agentsById[out.who], other = plans.get(out.who);
  if (site?.kind !== 'field' || site.owner || !buildAllowed(S, g, site, constructionSeason(S, g)) ||
      !neighbour || neighbour === a || neighbour.group !== g.id || other?.kind !== 'build' ||
      other.blocked || other.leave == null || !nearSite(other.destination, site))
    return result('На общем поле сейчас некому помочь.');

  // Consult the two actors' ordinary errands. An unstarted decorative errand of the
  // player can be dropped, but an absence already under way or the field worker's
  // own errands must not turn into work.
  const visits = new Map([[a.id, { ...p }], [neighbour.id, { ...other }]]);
  dayLife(S, visits);
  if (visits.get(a.id).visits?.some(v => v.go < out.minute && out.minute < v.end))
    return result('Завершите текущее дело, прежде чем идти на поле.');
  // Keep the return conservative while the hero is carrying any timber worked before the detour.
  const loaded = (a.load || 0) > 0 || out.minute > p.arrive;
  const toField = dayWorkLeg(S, a, p.destination, other.destination, out.minute, loaded);
  if (!toField) return result('До поля нет сухого пути.');
  const arrive = toField.arrive;
  let until = Math.min(arrive + FIELD_HELP_MINUTES, other.leave, FIELD_HELP_END);
  for (const segment of other.workSegments || []) {
    if (segment.end > arrive) until = Math.min(until, segment.start);
  }
  for (const visit of visits.get(neighbour.id).visits || []) {
    if (visit.end > arrive) until = Math.min(until, visit.go);
  }
  if (arrive < other.arrive || until <= arrive) return result('Вместе поработать до обеда уже не выйдет.');
  const helping = { start: arrive, end: until, place: other.destination, kind: 'build' };
  let back = dayWorkLeg(S, a, other.destination, p.destination, until, loaded);
  if (!back || back.arrive > p.leave) return result('Не успеете вернуться в лес засветло.');

  const segments = [toField, helping, back];
  let helpMinutes = until - arrive;
  if (draft.orders.length > 1) {
    const minute = draft.orders[1].minute;
    const i = segments.findIndex(s => s.start <= minute && minute < s.end);
    if (i < 0 || i === 2) return result('Вы уже возвращаетесь к рубке.');
    const leg = segments[i], at = {};
    dayWorkPosition(leg, minute, at);
    back = dayWorkLeg(S, a, at, p.destination, minute, loaded);
    if (!back || back.arrive > p.leave) return result('Отсюда не успеете вернуться в лес засветло.');
    segments.splice(i + 1, segments.length - i - 1, back);
    leg.end = minute;
    helpMinutes = Math.max(0, minute - arrive);
  }

  const lost = back.arrive - out.minute;
  const shift = p.leave - p.arrive;
  p.workSegments = segments;
  return {
    a, g, site, who: out.who, helpMinutes,
    woodFraction: clamp(1 - lost / shift, 0, 1), fieldFraction: helpMinutes / shift,
    fieldPlace: other.destination,
    result: { ok: true, arrive: draft.orders.length > 1 ? back.arrive : arrive,
      until: draft.orders.length > 1 ? back.arrive : until, back: back.arrive, lost, minutes: helpMinutes }
  };
}

function dayWorkCandidate(S, o) {
  if (!o || o.day !== S.tick || !Number.isSafeInteger(o.minute) || o.minute < S.minute || o.minute >= DAY_MINUTES)
    return noDayWork('Момент для этого действия уже прошёл.');
  const a = heroDeciding(S);
  if (!a) return noDayWork('Сначала войдите в жизнь героя.');
  const before = S.dayWork;
  if (before && (before.day !== S.tick || before.by !== a.id)) return noDayWork('Герой или день уже сменился.');
  const orders = before?.orders || [];
  if (o.kind === 'cutWood') {
    if (orders.length) return noDayWork('У вас уже есть приказ на этот день.');
    const g = S._g.get(a.group), { x, y } = o;
    if (!g?.home || !MAP_WOOD_JOBS.has(a.job)) return noDayWork('Сейчас вы не можете отлучиться на рубку.');
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x >= N * CS || y >= N * CS)
      return noDayWork('Выберите лес на карте острова.');
    const cell = cellAt(x, y), warning = checkMapWood(S, g, cell);
    if (warning) return noDayWork(warning);
    return { ok: true, draft: { day: S.tick, by: a.id, orders: [{ kind: 'cutWood', cell, minute: o.minute }] } };
  }
  if (o.kind === 'helpBuild') {
    if (orders.length) return noDayWork('У вас уже есть приказ на этот день.');
    const g = S._g.get(a.group), site = g?.site;
    if (!site || site.kind === 'field' || site.kind === 'clear')
      return noDayWork('Сейчас в деревне нет подходящей стройки.');
    if (!Number.isSafeInteger(o.who) || o.site == null || o.site !== site.id)
      return noDayWork('Выберите соседа на действующей стройке.');
    return { ok: true, draft: { day: S.tick, by: a.id,
      orders: [{ kind: 'helpBuild', who: o.who, site: o.site, minute: o.minute }] } };
  }
  if (o.kind === 'fishRiver') {
    if (orders.length) return noDayWork('У вас уже есть приказ на этот день.');
    if (!Number.isSafeInteger(o.spot) || !S.riverFish?.some(p => p.id === o.spot))
      return noDayWork('Выберите рыбное место на реке.');
    return { ok: true, draft: { day: S.tick, by: a.id, orders: [{ kind: 'fishRiver', spot: o.spot, minute: o.minute }] } };
  }
  if (orders[0]?.kind === 'helpBuild') return noDayWork('На сегодня вы уже договорились помочь на стройке.');
  if (orders[0]?.kind === 'fishRiver') return noDayWork('На сегодня вы уже выбрали место для рыбалки.');
  if (orders[0]?.kind === 'cutWood') return noDayWork('На сегодня вы уже выбрали лес для рубки.');
  if (a.htask !== 'roof') return noDayWork('Сначала выберите рубку на свою избу.');
  if (!orders.length) {
    if (o.kind !== 'helpField' || !Number.isSafeInteger(o.who)) return noDayWork('Выберите, кому помочь на поле.');
    return { ok: true, draft: { day: S.tick, by: a.id, orders: [{ kind: 'helpField', who: o.who, minute: o.minute }] } };
  }
  if (orders.length !== 1 || o.kind !== 'resumeWood' || o.minute <= orders[0].minute)
    return noDayWork('Сегодня вы уже меняли этот путь.');
  return { ok: true, draft: { ...before, orders: [...orders, { kind: 'resumeWood', minute: o.minute }] } };
}

function previewDayWork(S, o) {
  const proposed = dayWorkCandidate(S, o);
  if (!proposed.ok) return { result: proposed };
  const world = restore(serialize(S));
  world.dayWork = proposed.draft;
  const work = step(world);
  const result = work?.result || noDayWork('Это дело сейчас недоступно.');
  if (o.kind === 'cutWood' && result.ok && !result.logs)
    return { result: noDayWork('Сегодня с этой лесосеки не получится доставить дерево.') };
  if (o.kind === 'fishRiver' && result.ok && result.catch === undefined)
    return { result: noDayWork('Сегодня не получится вернуться с рыбалки.') };
  if (o.kind === 'helpBuild' && result.ok && !result.effort)
    return { result: noDayWork('К вашему приходу стройка уже закончится или встанет.') };
  return { draft: proposed.draft, result };
}

function dayWorkOption(S, o) { return previewDayWork(S, o).result; }

function orderDayWork(S, o) {
  const { draft, result } = previewDayWork(S, o);
  if (result.ok) S.dayWork = draft;
  return result;
}

function workCommonField(S, g, m, work, effort, season) {
  if (work?.a !== m || work.g !== g || work.site !== g.site || !work.helpMinutes || effort <= 0)
    return false;
  // Only path-qualified labour at this field. Reuse workSite and its completion rules.
  const before = g.site.prog;
  if (!workSite(S, g, { ...m, ...work.fieldPlace }, effort, season)) return false;
  const added = Math.min(work.site.need, work.site.prog) - before;
  if (added > 0) S.hero.fieldHelp = { day: S.tick - 1, who: work.who, minutes: work.helpMinutes, effort: added };
  return added > 0;
}
