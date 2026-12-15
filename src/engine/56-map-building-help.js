/* С1.1: a neighbour's real building shift can take a hand from the hero. */
const BUILD_HELP_JOBS = new Set(['farm', 'wood', 'gather', 'home', 'stone', 'hay', 'craft', 'herd']);
const BUILD_HELP_MIN = 30;

function mapBuildHelpPlan(S, plans, draft) {
  const { who, minute: start, site: siteId } = draft.orders[0];
  const a = heroDeciding(S), p = plans.get(draft.by);
  const g = a && S._g.get(a.group), site = g?.site;
  const no = why => ({ result: noDayWork(why) });
  if (a?.id !== draft.by || !g?.home || !p || !BUILD_HELP_JOBS.has(a.job) || p.kind !== a.job ||
      p.blocked || a.haul || a._travel || unfree(a) || a.energy < 0.35)
    return no('Сейчас вы заняты или слишком устали, чтобы помочь на стройке.');
  if (!site || site.id !== siteId || site.kind === 'field' || site.kind === 'clear')
    return no('Этой стройки уже нет.');
  if (site.forH != null && site.forH === heroFamily(S, g, a)[0])
    return no('Это стройка вашего двора.');
  if (!buildAllowed(S, g, site, constructionSeason(S, g)))
    return no('Сегодня стройка стоит.');
  if (siteMaterial(site)) return no('Стройка ждёт припасов. Пока рабочие носят их со склада.');
  const shiftEnd = p.leave ?? p.finish, shift = shiftEnd - p.arrive;
  if (start < p.arrive || start >= shiftEnd)
    return no('Сходить на стройку можно в рабочее время.');

  const neighbour = S._agentsById[who], other = plans.get(who);
  if (!neighbour || neighbour === a || neighbour.group !== g.id || unfree(neighbour) ||
      other?.kind !== 'build' || other.blocked || !nearSite(other.destination, siteTarget(g, neighbour)))
    return no('Сейчас этого соседа на стройке нет.');

  const visits = new Map([[a.id, { ...p }], [who, { ...other }]]);
  dayLife(S, visits);
  if (visits.get(a.id).visits?.some(v => v.go < start && start < v.end))
    return no('Закончите то, чем сейчас заняты, прежде чем идти на стройку.');

  const from = p.route ? p.destination : p.origin;
  const loaded = a.load > 0 || (a.job === 'wood' && start > p.arrive);
  const walk = dayWorkLeg(S, a, from, other.destination, start, loaded);
  const place = walk?.route.points.at(-1);
  const back = place && dayWorkLeg(S, a, place, from, 0, loaded);
  if (!back || !nearSite(place, siteTarget(g, neighbour)))
    return no('До стройки нет сухого пути туда и обратно.');
  const arrive = walk.arrive, backMinutes = back.arrive;
  if (arrive < other.arrive) return no('Сосед ещё не дошёл до стройки.');
  let until = Math.min(arrive + FIELD_HELP_MINUTES, other.leave ?? other.finish, shiftEnd - backMinutes);
  for (const segment of other.workSegments || []) {
    if (segment.end > arrive) until = Math.min(until, segment.start);
  }
  for (const visit of visits.get(who).visits || []) {
    if (visit.end > arrive) until = Math.min(until, visit.go);
  }
  const minutes = until - arrive;
  if (minutes < BUILD_HELP_MIN) return no('Сегодня уже не хватит времени вместе поработать и вернуться.');
  back.start = until;
  back.arrive += until;
  back.end = back.arrive;
  const lost = back.end - start;
  const building = { id: site.id, kind: site.kind, x: place.x, y: place.y,
    label: BUILD_KINDS[site.hk || site.kind]?.word || 'деревенская стройка' };
  const segments = [walk, { start: arrive, end: until, place, kind: 'build' }, back];
  p.workSegments = segments;
  return { a, g, site, who, helpMinutes: minutes, fieldPlace: place, buildHelp: building,
    woodFraction: 1 - lost / shift, fieldFraction: minutes / shift,
    result: { ok: true, building, arrive, until, back: back.end, lost, minutes, segments } };
}

function workBuildingHelp(S, g, a, work, effort, season) {
  const { site } = work;
  const neighbour = S._agentsById[work.who];
  if (work.a !== a || work.g !== g || site !== g.site || effort <= 0 || siteMaterial(site) ||
      !neighbour || neighbour.group !== g.id || neighbour.job !== 'build') return false;
  const before = site.clearing?.work ?? 0, progress = site.prog;
  if (!workSite(S, g, { ...a, ...work.fieldPlace }, effort * (site.bossF || 1), season)) return false;
  const added = before - (site.clearing?.work ?? 0) + Math.min(site.need, site.prog) - progress;
  if (!(added > 0)) return false;
  work.result.effort = added;
  S.hero.fieldHelp = { day: S.tick - 1, who: work.who, minutes: work.helpMinutes, effort: added, building: work.buildHelp };
  return true;
}
