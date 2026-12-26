function settle(S, g) {
  const L = S._a.get(g.leader), o = { x: g.cx, y: g.cy };
  let best = null, bv = -1e9, info = null;
  for (const r of S.ruins || []) {
    if (S.tick - r.t > 360 * 40 || !r.houses.length || Math.hypot(r.x - o.x, r.y - o.y) > 380) continue;
    if (S.groups.some(h => h !== g && h.home && Math.hypot(h.home.x - r.x, h.home.y - r.y) < 130)) continue;
    if (!reach(S, o.x, o.y, r.x, r.y)) continue;
    if (dreadAt(S, r.x, r.y, 120)) { S.stats.dreadAvoided = (S.stats.dreadAvoided || 0) + 1; continue; }
    const v = 18 + r.houses.length * 5 + r.fields.length * 2 - Math.hypot(r.x - o.x, r.y - o.y) / 40;
    if (v > bv) { bv = v; best = r; }
  }
  if (best && rnd(S) < 0.85) {
    const r = best; S.ruins = S.ruins.filter(x => x !== r);
    g.home = { x: r.x, y: r.y }; g.cx = r.x; g.cy = r.y;
    g.houses = r.houses.slice(0, 16).map(h => ({ ...h, ruined: true }));
    for (const f of r.fields) {
      const c = cellAt(f.x, f.y);
      if (S.occ[c] || (S.own && S.own[c])) continue;
      const strip = f.strip || fieldStrip(S, c, f, planAngle(g.home, f));
      if (!fieldFits(S, g, f, strip)) continue;
      S.occ[c] = g.id;
      g.fields.push({ x: f.x, y: f.y, c, fert: S.ter[c] === 'r' ? 0.9 : 0.55, angle: strip.angle, strip });
    }
    if (r.plan) g.plan = Object.assign({}, r.plan);
    if (r.town && r.town.o.x === r.x && r.town.o.y === r.y) { g.town = r.town; S.townV = (S.townV || 0) + 1; townElder(S, g, true); } // the cached town cells must see the old streets again (townAtPoint) // Ж4: the old streets and lots
    if (r.fortifications?.length) {
      for (const wall of r.fortifications) g.builds.push(buildingRecord(g, 'palisade', { ...wall, owner: { type: 'community', id: g.id } }, wall.built));
      refreshBuildViews(g);
      S.wallV = (S.wallV || 0) + 1;
    }
    claim(S, g, 20, 20); pickTarget(S, g);
    S.settledOnce = true;
    log(S, 'settle', `«${g.name}» занимает заброшенную деревню «${r.name}» и чинит дома`, r.x, r.y, g.hue, { why: sent([`деревня пустует ${yrs(Math.max(1, Math.round((S.tick - r.t) / 360)))}`, `там стоят ${g.houses.length} ${pl(g.houses.length, 'дом', 'дома', 'домов')} без крыш${g.fields.length ? ` и ${g.fields.length} ${pl(g.fields.length, 'заросшее поле', 'заросших поля', 'заросших полей')}` : ''}`, 'починить старый дом вдвое быстрее, чем построить новый', 'место уже проверено: здесь когда-то жили']), gs: [g.id] }); if (!g.powerEv) powerEvent(S, g, S.events[0].id);
    return;
  }
  best = null; bv = -1e9;
  // С3: a band that scouted settles where it chose; otherwise it looks around itself, by its own wishes
  if (g.chosen) { const w = siteWorth(S, g, g.chosen.x, g.chosen.y, o); if (w) { best = { x: g.chosen.x, y: g.chosen.y }; info = w; } }
  if (!best) for (let t = 0; t < 140; t++) {
    const x = clamp(o.x + gauss(S) * 260, 40, 960), y = clamp(o.y + gauss(S) * 260, 40, 960);
    const w = siteWorth(S, g, x, y, o); if (!w) continue;
    if (w.v > bv) { bv = w.v; best = { x, y }; info = w; }
  }
  if (!best || !reach(S, o.x, o.y, best.x, best.y)) return;
  g.home = best; g.cx = best.x; g.cy = best.y; planOf(S, g); g.camp = null;
  if (g.origin && info) { const ss = S.stats.siteBy || (S.stats.siteBy = {}), x = ss[g.origin] || (ss[g.origin] = [0, 0, 0]); x[0]++; x[1] += info.coast ? 1 : 0; x[2] += info.fert || 0; } // С3: where each kind of settlers settled
  originStone(S, g);
  claim(S, g, 20, 20);
  pickTarget(S, g);
  const first = !S.settledOnce; S.settledOnce = true;
  const founded = log(S, 'settle', first ? `Первое поселение в мире: «${g.name}» перестаёт кочевать${info.water ? ' и оседает у реки' : ''}` : `«${g.name}» основывает поселение${info.water ? ' у реки' : ''}`, best.x, best.y, g.hue, { first, why: sent([g.chosenWhy || '', info.fert ? `рядом ${info.fert} клеток плодородной земли под поля` : 'плодородной земли мало, придётся жить собирательством', info.forest ? `лес в шаге: ${info.forest} клеток на брёвна` : 'леса рядом нет, брёвна носить издалека', info.water ? 'вода под боком' : '', g.plan.toward ? `первая улица идёт к ${g.plan.toward}` : '', info.near < 1e8 ? `ближайшие соседи в ${cells(info.near)}` : 'соседей поблизости нет']), who: [L.id], gs: [g.id] });
  if (!g.powerEv) powerEvent(S, g, founded.id);
  clearSettlementForest(S, g, [cellAt(best.x, best.y)], 'деревню', best, founded.id);
}
function houseSpot(S, g) {
  // plotChoice has already considered the plots of the current layout; when none of them is free (Ф4: a plot that would
  // run into a standing house is not free), the family builds on the nearest free ground around the village
  if (g.planType || g.town) return placeBy(S, g, 'house');
  const plan = planOf(S, g);
  for (let t = 0; t < 32; t++) {
    const p = plotPos(g, plan.k);
    plan.k = (plan.k + 1) % 32;
    if (p && plotOk(S, g, p) && lineOnLand(S, p.entrance, p.frontage) && fpClear(S, [fpRect(p.x, p.y, 10, 10, p.angle ?? 0, FP_GAP)])
      && !houseForestBlocked(S, g, p)
      && !g.fortifications?.some(w => w.segments.some(({ a, b }) => lineCrossing(p.entrance, p.frontage, a, b) !== null))) {
      return { kind: 'house', ...p, prog: 0, need: BUILD_KINDS.house.need };
    }
  }
  return placeBy(S, g, 'house');
}
// The furrows follow the contour across the fall line. On flat land they follow the village plan.
function fieldStrip(S, c, p, direction, yard, plan) {
  const i = c % N, j = Math.floor(c / N), h = S.relief;
  const dx = h[j * N + Math.min(N - 1, i + 1)] - h[j * N + Math.max(0, i - 1)];
  const dy = h[Math.min(N - 1, j + 1) * N + i] - h[Math.max(0, j - 1) * N + i];
  const contour = Math.atan2(dy, dx) + Math.PI / 2;
  const slope = clamp((Math.hypot(dx, dy) - 5) / 24, 0, 1);
  // A furrow has an axis, so opposite compass directions are equivalent.
  const turn = Math.atan2(Math.sin(2 * (contour - direction)), Math.cos(2 * (contour - direction))) / 2;
  const angle = direction + turn * slope, ux = Math.cos(angle), uy = Math.sin(angle);
  const seed = (S.seed + c * 131) | 0;
  const width = 7 + 3 * hash01(seed), length = 19 + 4 * hash01(seed + 17);
  const scale = Math.min(1, (CS - 2) / Math.max(length * Math.abs(ux) + width * Math.abs(uy),
    length * Math.abs(uy) + width * Math.abs(ux)));
  const taper = 0.44 + 0.46 * hash01(seed + 51), skew = hash01(seed + 83) - 0.5;
  const sides = [[-0.5, -0.46], [0.04, -0.5], [0.5, skew * 0.3 - taper * 0.34],
    [0.44 + skew * 0.1, skew * 0.3 + taper * 0.48], [-0.13, 0.48], [-0.48, 0.42]];
  const points = sides.map(([a, b]) => ({ x: p.x + scale * (a * length * ux - b * width * uy),
    y: p.y + scale * (a * length * uy + b * width * ux) }));
  return { angle, width: width * scale, length: length * scale, points,
    ...(yard === undefined ? {} : { yard }), ...(plan ? { plan } : {}) };
}

function fieldFits(S, g, p, strip) {
  return fpClear(S, [fieldContour(p, strip, FP_GAP)], { taken: fpTakenCached(S) })
    && siteApproach(S)(g.home, p);
}

function fieldSpot(S, g) {
  const layout = villageLayout(S, g);
  const hc = cellAt(g.home.x, g.home.y), ci = hc % N, cj = Math.floor(hc / N);
  let best = null, bv = -1e9;
  for (let dj = -8; dj <= 8; dj++) for (let di = -8; di <= 8; di++) {
    const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= N || j >= N) continue;
    const c = j * N + i, t = S.ter[c]; if ((t !== 'r' && t !== 'g') || S.forest[c] >= FOREST.stumps || S.occ[c] || (S.own && S.own[c] && S.own[c] !== g.id)) continue;
    const x = i * CS + 10, y = j * CS + 10, d = Math.hypot(x - g.home.x, y - g.home.y);
    if (riverDist(S, x, y) < 28 || onMonument(S, x, y) || dreadAt(S, x, y, 40)) continue;
    const p = { x, y };
    if (d > 186 || !streetClear(g, p, 10) || townKeepsOut(S, p)) continue; // Ж4
    const strip = fieldPlan(g, layout, p);
    if (!strip) continue;
    const sx = Math.cos(strip.angle), sy = Math.sin(strip.angle);
    let adj = 0;
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (i + ox < 0 || i + ox >= N || j + oy < 0 || j + oy >= N || S.occ[c + ox + oy * N] !== g.id) continue;
      adj += 0.12 + 0.45 * Math.abs(ox * sx + oy * sy);
    }
    const fert = t === 'r' ? 1 : 0.6;
    let v = fert * 2 - d / 110 + adj + strip.fit - (S.road[c] ? 1 : 0);
    if (v <= bv) continue;
    if (fordOnWay(S, g.home, p) && (v -= 1.5) <= bv) continue; // Ж4: the ploughmen would wade the river each day
    const shape = fieldStrip(S, c, p, strip.angle, strip.yard, layout.type);
    if (fieldFits(S, g, p, shape)) { bv = v; best = { kind: 'field', x, y, c, fert, prog: 0, need: 40, strip: shape }; }
  }
  if (best) { forestLand(S, best.c, FOREST.open); S.occ[best.c] = g.id; if (S.own) S.own[best.c] = g.id; best.owner = g.land === 'private' ? g.leader : null; }
  return best;
}
function finishSite(S, g) {
  const st = g.site; g.site = null;
  if (st.kind === 'house' || st.kind === 'repair' || YARD_WORKS.has(st.kind)) S._walkingBuildings = null;
  if (st.started !== undefined) durNote(S, 'build_' + st.kind, S.tick - st.started);
  if (st.kind === 'upkeep') { finishUpkeep(S, g, st); return; }
  if (YARD_WORKS.has(st.kind)) { yardFinish(S, g, st); return; }
  if (st.kind === 'clear') { clearFinish(S, g, st); return; } // Л2
  if (RAISE_WORKS.has(st.kind)) { commonFinish(S, g, st); return; } // «Строю сам» (58-raise-common)
  if (MILL_WORKS.has(st.kind)) { millFinish(S, g, st); return; } // Б3б
  if (FORT_WORKS.has(st.kind)) { fortFinish(S, g, st); return; } // Б6
  if (MEET_WORKS.has(st.kind)) { meetFinish(S, g, st); return; } // Б5
  if (CRAFT_WORKS.has(st.kind)) { finishCraftSite(S, g, st); return; } // Б4а
  if (HERD_WORKS.has(st.kind)) { finishHerdSite(S, g, st); return; } // Б2б
  if (HOLY_WORKS.has(st.kind)) { holyFinish(S, g, st); return; } // Б7
  if (st.kind === 'house') {
    g.houses.push({ ...placedSite(st), built: S.tick, ...(st.plotPlan ? { plotPlan: st.plotPlan } : {}), ...(st.earth ? { earth: true } : {}), ...(st.lot ? { lot: st.lot } : {}) });
    if (st.lot) townHold(S, g, g.houses[g.houses.length - 1]); // Ж4
    yardFinish(S, g, st);
    if (st.wattles) {
      g.wattleHomes = (g.wattleHomes || 0) + 1;
      S.stats.wattleHomes = (S.stats.wattleHomes || 0) + 1;
      if (g.wattleHomes === 1) note(S, 'house', `В «${g.name}» ставят мазанку из хвороста и земли`, st.x, st.y, g.hue, {
        why: 'Брёвен для сруба не хватило. Часть хвороста оставили на плетёный каркас, стены обмазали землёй.',
        gs: [g.id], who: st.forH ? [st.forH] : undefined, causes: g.forestCut ? [g.forestCut] : undefined
      });
    }
    const k = g.houses.length;
    if (k === 5 || k === 10 || k === 15) log(S, 'milestone', `Поселение «${g.name}» разрастается до ${k} домов`, g.home.x, g.home.y, g.hue, { why: `В деревне ${g.members.length} человек, под крышей могут зимовать ${k * 4}. ${st.wattles ? 'Последний дом сплели из хвороста и обмазали землёй.' : `Для последнего дома строители принесли ${st.materials?.wood ?? 6} заготовок дерева и отработали на площадке.`}`, gs: [g.id] });
  } else if (st.kind === 'workshop') {
    addBuilding(S, g, st);
    const first = !S.firstWorkshop; S.firstWorkshop = true;
    log(S, 'tech', first ? `Первая мастерская в мире: «${g.name}» начинает делать орудия` : `«${g.name}» строит мастерскую`, st.x, st.y, g.hue, { first, why: `Камень с холмов и брёвна из леса превращаются в орудия. С орудием любая работа идёт на половину быстрее, но орудия изнашиваются, и камень с деревом нужны постоянно. Холмы у «${g.name}» в ${cells(g.stoneDist)} от поселения.`, gs: [g.id] });
  } else if (st.kind === 'palisade') {
    addBuilding(S, g, st, st.layout);
    S.wallV = (S.wallV || 0) + 1;
    const ring = st.layout.ring, gn = st.layout.gates.length;
    log(S, 'tech', ring ? `«${g.name}» обносит дворы частоколом` : `«${g.name}» заканчивает участок частокола`, st.x, st.y, g.hue, {
      why: sent(ring ? [`боятся «${st.layout.threatName}»`, `${st.layout.posts} кольев из ${st.wood} заготовок дерева`, `ворота в ${gn} ${pl(gn, 'месте', 'местах', 'местах')}: там, где улица и дороги выходят в поле`, 'теперь в деревню входят только через ворота']
        : [`ограда прикрывает жилые дворы со стороны «${st.layout.threatName}»`, `${st.layout.posts} кольев из ${st.wood} заготовок дерева`, st.layout.gates.length ? 'на улице оставили проезд' : 'тропы остались открыты']),
      gs: [g.id],
    });
  } else if (st.kind === 'shrine') {
    const shrine = addBuilding(S, g, st);
    S.faiths = S.faiths || {};
    const partner = S.groups.find(o => o !== g && o.faith && o.home && (S.routes[key(o.id, g.id)] || (S.hostility[key(o.id, g.id)] || 0) < 0.2 && Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y) < 300));
    const why0 = sent([g.famY !== undefined ? 'голодные зимы' : '', g.warsLost ? 'проигранные битвы' : '', 'люди ищут смысл в бедах', 'святилище утешает: обиды копятся на треть медленнее, а власть вождя кажется законнее', 'жрец кормится подношениями']);
    if (!g.faith && partner && rnd(S) < 0.6) {
      villageConvert(S, g, partner.faith); const fn = S.faiths[g.faith];
      log(S, 'faith', `«${g.name}» ставит святилище и принимает ${faithCase(fn, 'acc')} от соседей из «${partner.name}»`, st.x, st.y, fn.hue, { why: why0, gs: [g.id, partner.id] });
    } else if (!g.faith) {
      const nearRiver = riverDist(S, g.home.x, g.home.y) < 120, h = nearestHill(S, g.home), fc = nearestForest(S, g.home);
      const kind = nearRiver ? 'культ Реки' : h.d < 150 ? 'культ Горы' : fc !== null && Math.hypot((fc % N) * CS - g.home.x, Math.floor(fc / N) * CS - g.home.y) < 80 ? 'культ Леса' : (g.warsWon > g.warsLost ? 'культ Огня' : 'культ Предков');
      const same = Object.values(S.faiths).filter(f => f.base === kind).length;
      const id = 'f' + (Object.keys(S.faiths).length + 1);
      S.faiths[id] = { name: same ? `${kind} (${['северный', 'новый', 'южный', 'истинный', 'старый'][same % 5]})` : kind, base: kind, hue: (g.hue + 180) % 360, founded: S.tick, by: g.id, usury: rnd(S) < 0.4 ? 'ban' : 'ok' };
      giveCharacter(S, S.faiths[id], g); villageConvert(S, g, id);
      const first = !S.firstFaith; S.firstFaith = true;
      log(S, 'faith', first ? `Первая вера в мире: в «${g.name}» рождается ${S.faiths[id].name}` : `В «${g.name}» рождается ${S.faiths[id].name}`, st.x, st.y, S.faiths[id].hue, { first, why: why0 + ` Чему поклоняться, подсказывает место: ${nearRiver ? 'река рядом кормит и топит' : h.d < 150 ? 'над деревней нависают холмы' : 'деревню окружает лес'}.`, gs: [g.id] });
    }
    else { const f = S.faiths[g.faith]; holyStats(S).shrines++; note(S, 'faith', `«${g.name}» ставит своё святилище`, st.x, st.y, f ? f.hue : g.hue, { why: f ? `деревня держится ${faithCase(f, 'gen')} и выросла: молиться ходить больше некуда` : 'деревне нужно своё святое место', gs: [g.id] }); } // Б7
    if (g.faith) shrine.owner = { type: 'faith', id: g.faith };
  } else if (st.kind === 'bridge') {
    for (const c of st.cells) S.bridge[c] = g.id; S.navV++; g.bridgeAt = S.tick;
    (S.bridgePlans ||= []).push(addBuilding(S, g, st, { cells: st.cells, approaches: st.approaches }));
    const first = !S.firstBridge; S.firstBridge = true;
    const crossings = Math.max(g.cross || 0, g.cross12 || 0);
    log(S, 'bridge', first ? `Первый мост в мире: «${g.name}» перекидывает мост через реку` : `«${g.name}» строит мост через реку`, st.x, st.y, g.hue, { first, why: sent([`за год жители ${crossings} ${pl(crossings, 'раз', 'раза', 'раз')} переходили реку вброд или по льду`, g.drowned ? `${g.drowned} ${pl(g.drowned, 'человек утонул', 'человека утонули', 'человек утонули')}` : 'брод опасен, особенно в половодье', 'мост — это брёвна и недели работы, зато по нему ходят без риска и вдвое быстрее', 'теперь по мосту пойдут и чужие: торговцы и войска']), gs: [g.id] });
  } else if (st.kind === 'pier') {
    addBuilding(S, g, st, { water: st.water });
    S.stats.seaPiers = (S.stats.seaPiers || 0) + 1;
    log(S, 'tech', `«${g.name}» ставит пристань`, st.x, st.y, g.hue,
      { why: 'Лодки больше не нужно каждый раз стаскивать с песка. Здесь садятся в лодки и выгружают рыбу.', gs: [g.id] });
  } else if (st.kind === 'fboat') {
    const boats = realFishingBoats(g);
    g.fboats = (g.fboats || 0) + 1;
    realFishingBoats(g);
    boats.at(-1).built = S.tick;
    S.stats.seaBoatsBuilt = (S.stats.seaBoatsBuilt || 0) + 1;
    if (!S.firstFboat) { S.firstFboat = true; log(S, 'tech', `Первая рыбацкая лодка: «${g.name}» выходит в море`, st.x, st.y, g.hue, { first: true, why: 'Рыба у берега быстро кончается, а в море её больше. На лодке двое рыбаков ловят за день столько, сколько с берега за неделю. Но море опасно: в шторм лодки не возвращаются.', gs: [g.id] }); }
  } else if (st.kind === 'well') {
    const ok = rnd(S) < wellOk(S, st.x, st.y);
    if (ok) addBuilding(S, g, st, { t: S.tick, depth: wellOk(S, st.x, st.y) > 0.9 ? 1 : 0.5, dry: false });
    const first = ok && !S.firstWell; if (ok) S.firstWell = true;
    log(S, 'well', ok ? (first ? `Первый колодец в мире: «${g.name}» копает свой колодец` : `«${g.name}» копает колодец`) : `«${g.name}» копает колодец, но до воды не докапывается`, st.x, st.y, g.hue, { first, why: sent([`до воды ${Math.round(g.wd || 0)} шагов: каждый день ${g.wNeed || 0} ${pl(g.wNeed || 0, 'человек', 'человека', 'человек')} только носят воду`, ok ? 'теперь вода прямо в деревне, и руки освобождаются для полей' : 'здесь глубоко до воды: в низине у реки копать легче', ok && wellOk(S, st.x, st.y) < 0.9 ? 'колодец неглубокий и в засуху может пересохнуть' : '']), gs: [g.id] });
  } else if (st.kind === 'repair') {
    const hh = g.houses[st.idx]; if (hh) { hh.ruined = false; yardRepaired(S, hh, g); }
  } else if (st.kind === 'granary') {
    addBuilding(S, g, st);
    const first = !S.firstGranary; S.firstGranary = true;
    log(S, 'tech', first ? `Первый амбар в мире: «${g.name}» учится хранить урожай` : `«${g.name}» строит амбар`, st.x, st.y, g.hue, { why: `Без амбара запасы гниют: полтора процента в месяц. В амбаре — в пять раз медленнее, и урожай доживает до весны. В «${g.name}» скопилось ${Math.round(g.treasury)} еды.`, gs: [g.id] });
  } else g.fields.push({ x: st.x, y: st.y, c: st.c, fert: st.fert, ...(st.strip ? { angle: st.strip.angle, strip: st.strip } : {}) });
}
function nearestHill(S, p, g) {
  let best = null, bd = 1e9;
  for (let c = 0; c < S.ter.length; c++) { if (S.ter[c] !== 'h' || !usable(S, c, g)) continue; const d = Math.hypot((c % N) * CS + 10 - p.x, Math.floor(c / N) * CS + 10 - p.y); if (d < bd) { bd = d; best = c; } }
  return bd < 360 ? { c: best, d: bd } : { c: null, d: bd };
}
function placedSite({ x, y, angle, footprint, entrance, frontage, id, started, materials, approvedBy }) {
  return { x, y, angle, footprint, entrance, frontage, id, started, materials, approvedBy };
}
const CARGO_JOB = { food: 'farm', wood: 'wood', fuel: 'wood', stone: 'stone', clay: 'digClay', ore: 'digOre', charWood: 'burnCharcoal', hay: 'hay' };
const HAUL = 2.5, CAP = { food: 4, wood: 3, fuel: 4, stone: 2, clay: 2, ore: 3, charWood: 4, hay: 4 };
function load(m, k, v) { if (k === 'food' && m.thin) { if (m.thin === 1) return; v *= m.thin; } /* 58-hungry: the woods are empty and the river is under ice; and after it people are weak */ if (m.lk && m.lk !== k && m.load > 0) return; m.lk = k; m.load = (m.load || 0) + v; if (m.load >= CAP[k]) m.haul = true; }
function storeOf(g, k) { return k === 'food' && g.granary ? g.granary : k === 'stone' && g.workshop ? g.workshop : k === 'charWood' ? craftBuilding(g, 'charcoal') || g.home : k === 'hay' ? hayStore(g) : g.home; }
function deliver(S) {
  const winter = seasonOf(S.tick, S.climate) === 0;
  for (const a of S.agents) {
    if (!a.load) continue;
    const g = a.group && S._groupsById[a.group];
    if (!g || !g.home) { a.load = 0; a.haul = false; a.lk = null; continue; }
    const st = a.haul && storeOf(g, a.lk);
    if (st && within(a.x - st.x, a.y - st.y, 16)) {
      if (a.lk !== 'food' || !g.thin) addStock(g, a.lk, a.load);
      if (a.lk === 'hay') hayDelivered(S, g, a, a.load);
      a.load = 0; a.haul = false; a.lk = null;
    }
    else if (!a.haul && winter && a.lk === 'food' && a.job !== 'gather') a.haul = true;
    else if (!a.haul && a.job === 'wood' && (a.lk === 'wood' || a.lk === 'fuel') &&
      (a.lk !== (a.firewood ? 'fuel' : 'wood') || (a.lk === 'fuel' ? g.fuelCell : g.woodCell) == null)) a.haul = true;
    else if (!a.haul && (a.lk === 'clay' || a.lk === 'ore' || a.lk === 'charWood') && !craftTarget(S, g, CARGO_JOB[a.lk])) a.haul = true;
    else if (!a.haul && a.lk === 'hay' && !hayTarget(S, g, a)) a.haul = true;
    else if (!a.haul && a.job !== (a.lk === 'food' && a.job === 'gather' ? 'gather' : CARGO_JOB[a.lk])) a.haul = true;
  }
}
