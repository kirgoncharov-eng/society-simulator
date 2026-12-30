function step(S, plans) {
  const draft = S.dayWork?.day === S.tick ? S.dayWork : null;
  delete S.dayWork;
  const ret = S.hero?.helpBack?.ret;
  const returnToday = ret && !ret.done && ret.day === S.tick + 1;
  if ((draft || returnToday) && !plans) plans = new Map();
  S.tick++;
  if (S.hero?.daylife) daylifeMorning(S);
  S.minute = 0;
  advanceWeather(S);
  if (!S.wear) navInit(S);
  if (!S.springs) springsInit(S);
  const day = S.tick % 360, season = seasonOf(S.tick, S.climate);
  const frozen = S.climate === 'north' ? day >= 352 || day < 106 : day >= 12 && day < 78;
  const passage = riverPassage(S.tick, S.climate, frozen);
  if (S.riverPassage !== passage) { S.riverPassage = passage; S.navV++; }
  S.frozen = frozen;
  if (S.deals) dealsMorning(S); // КМ1.1: offers made yesterday are answered at the day boundary
  if (day === HARVEST_START || day === HARVEST_END)
    for (const g of S.groups) if (g.home && !g.dead && g.fields.length) jobs(S, g, false);
  const P = S.params;
  const reg = 0.38 * (1.25 - P.scarcity) * (S.tick < S.drought ? 0.3 : 1) * (season === 0 ? 0.45 : 1.15);
  const regF = 0.38 * (1.25 - P.scarcity) * 1.9;
  const regLand = reg * 1.25;
  for (const n of S.nodes) n.amt = Math.min(n.cap, n.amt + (n.kind === 'fish' ? regF : regLand));
  for (const g of S.groups) {
    if (g.home) { g.cx = g.home.x; g.cy = g.home.y; continue; }
    let sx = 0, sy = 0;
    for (const id of g.members) { const m = S._agentsById[id]; sx += m.x; sy += m.y; }
    g.cx = sx / g.members.length; g.cy = sy / g.members.length;
  }
  const light = daylightHours(S.tick);
  const traders = S._movingTraders || (S._movingTraders = []);
  traders.length = 0;
  const order = draft?.orders[0];
  const directedFisher = order?.kind === 'fishRiver' ? draft.by : undefined;
  const fishing = move(S, plans, light, season, traders, directedFisher);
  const helpBack = returnToday ? planHelpBack(S, plans, ret) : null;
  const work = draft && (directedFisher !== undefined ? mapFishingPlan(S, plans, draft, light)
    : order.kind === 'cutWood' ? mapWoodPlan(S, plans, draft)
    : order.kind === 'helpBuild' ? mapBuildHelpPlan(S, plans, draft) : dayWorkPlan(S, plans, draft));
  deliver(S);
  caravans(S, traders);
  wars(S);
  if (S.tick % 6 === 0) patrol(S);
  produce(S, fishing, light, season, work, helpBack);
  lifecycle(S, season);
  births(S);
  if (S.tick % 30 === 0) { trailsMonth(S); monthly(S); }
  if (S.hero?.shops?.length) shopsDay(S);
  monthDays(S);
  campDay(S);
  pilgrimDay(S);
  if (day >= 200 && day < 260) pilgrimages(S);
  inflow(S);
  resolveBeerDeaths(S);
  if (S.deals) dealsEvening(S); // КМ1.1: a day of the mill's work, deadlines
  if (S.rumors && S.tick % 30 === 0) rumorMonth(S);
  const here = S.hero && !(S.sea && (seaAway(S) || seaGuest(S))); // «За морем» (58-sea): while he is away nobody at home asks him anything
  if (here) { heroDay(S); seasonDay(S); kidNamesDay(S); askDay(S); kidIllDay(S); ordersDay(S); bossDay(S); helpBackEvening(S); }
  if (here) aloneDay(S); // 58-alone: a life without a village
  if (here) byeDay(S); // 58-farewell: who has come back, who is no longer here
  if (here && S.hero.raise) raiseDay(S); // «Строю сам» (58-raise): an evening at what he raises, the life of what stands
  if (here) nickDay(S); // no two of one name at the hero's well (58-nick), before anybody speaks
  if (here) nearDay(S); // «Соседи» (58-neighbours): where the hero may come, whom he helps now
  if (here) craftDay(S); // «Общество отвечает на ваше дело» (58-scenes-craft): the levy, the pupil, the wool owed
  if (here) duskDay(S); // «Успеть» (58-dusk): the last year of the hero
  if (S.sea) seaDay(S); // the islands beside ours, the boat, the voyage, the days on another shore
  if (here && !tableOn(S)) scenesDay(S); // (no scene comes while the winter against the chief goes on) Ш2: a scene may begin; an open one no longer true to the world falls away
  if (S.oaths) oathsDay(S); // Ш1: the terms of given words (the register exists only once a word is given) // КМ1.3: what the hero came to know today
  return work;
}

function nodeOf(S, id) {
  if (!S._nodesById) S._nodesById = new Map(S.nodes.map(node => [node.id, node]));
  return S._nodesById.get(id) || null;
}

function moveDistance(dx, dy) {
  const x = Math.abs(dx), y = Math.abs(dy);
  if (!x && !y) return 0;
  // Use the same normalized two-term sum as hypot, without its generic argument loop.
  const max = x >= y ? x : y, ratio = (x >= y ? y : x) / max;
  return Math.sqrt(1 + ratio * ratio) * max;
}

function move(S, plans, light, season, traders, directedFisher) {
  const A = S.agents, tick = S.tick;
  const fordRisk = S.riverPassage === 'ice' ? 0.0004 : 0.00025;
  const guardPost = Math.floor(tick / 160), guardWall = Math.floor(tick / 120);
  const winter = season === 0;
  const costs = navigationCosts(S), homes = S._groupsById;
  const fishing = planRiverFishing(S, light, directedFisher), sea = planSeaFishing(S, light, plans);
  for (let i = 0; i < A.length; i++) {
    const a = A[i], car = a.car, voyage = sea?.byPerson.get(a.id);
    if (a.sea) { a._travel = null; a._workBlocked = true; continue; } // 58-sea: beyond the sea with the hero
    if (car) traders.push(a);
    if (voyage) {
      const { route } = voyage;
      a.x = voyage.voyage.launch.x; a.y = voyage.voyage.launch.y;
      a._travel = null; a._workBlocked = true;
      a.commute = Math.ceil(route.length / WALK_SPEED) + Math.ceil(route.length / LOAD_SPEED);
      if (route.length && (S.tick + a.id) % 3 === 0) leaveTracks(S, a, route, route.length, false, 3, 5, 2);
      continue;
    }
    let tx, ty, restAtHome = false, assignedHouse;
    const gH = a.group && homes[a.group];
    const wp = a.war ? warTarget(S, a) : null;
    const cp = !wp && car ? carTarget(S, a) : null;
    const escape = a.escape && nodeOf(S, gH?.target);
    const outing = fishing?.get(a.id);
    if (outing) { tx = outing.spot.x; ty = outing.spot.y; }
    else if (wp) { tx = wp.x + ((a.id * 7) % 15 - 7); ty = wp.y + ((a.id * 11) % 15 - 7); }
    else if (cp) { tx = cp.x + ((a.id * 7) % 9 - 4); ty = cp.y + ((a.id * 11) % 9 - 4); }
    else if (a.dig && seasonOf(tick, S.climate) !== 3) { tx = a.dig.x + ((a.id * 7) % 9 - 4); ty = a.dig.y + ((a.id * 11) % 9 - 4); } // КМ3: the hero at the Former's stones
    else if (a.relocation && gH?.home) { tx = gH.home.x; ty = gH.home.y; }
    else if (escape) { tx = escape.x; ty = escape.y; }
    else if (a.visit && gH?.home) { tx = a.visit.back ? gH.home.x : a.visit.x; ty = a.visit.back ? gH.home.y : a.visit.y; } // «Старший на острове» (58-elder): to another chief and back
    else if (a.pilgrim && gH?.home) { tx = a.pilgrim.back ? gH.home.x : a.pilgrim.x; ty = a.pilgrim.back ? gH.home.y : a.pilgrim.y; } // В2: the walk to a holy place and back
    else if (gH && gH.home) {
      const g = gH, j = ((a.id * 37) % 13) - 6, j2 = ((a.id * 53) % 11) - 5;
      let p = null;
      if (a.haul && a.load) p = storeOf(g, a.lk);
      else if (a.job === 'farm' && g.fields.length) {
        if (winter && a.role !== 'leader' && !(a.rite && tick < a.rite.until)) restAtHome = true;
        p = g.fields[(a.slot || 0) % g.fields.length];
      }
      else if (a.job === 'wood') {
        const cell = forestTarget(S, g, a.firewood);
        if (cell != null) p = cellCenter(cell);
      }
      else if (a.job === 'build' && g.site) {
        if (!buildAllowed(S, g, g.site, constructionSeason(S, g))) restAtHome = true;
        p = siteTarget(g, a);
      }
      else if (a.job === 'stone' && g.stoneCell !== null) p = { x: (g.stoneCell % 50) * 20 + 10, y: Math.floor(g.stoneCell / 50) * 20 + 10 };
      else if (a.job === 'craft') p = (S.hero?.shops?.length && familyWorkerAt(S, g, a)) || g.workshop || g.home;
      else if (a.job === 'pray' && g.shrine) p = g.shrine;
      else if (a.job === 'fish') { assignedHouse = houseOf(g, a.house); p = assignedHouse || g.home; }
      else if (a.job === 'herd') p = herdTarget(S, g, a);
      else if (a.job === 'hay') {
        p = hayTarget(S, g, a);
        if (!p) { a.job = 'gather'; p = nodeOf(S, g.target); }
      }
      else if (a.job === 'water' && g.wsrc) {
        const source = wellForCarrier(S, g, a), target = a.wc ? g.home : source;
        if (within(a.x - target.x, a.y - target.y, 14)) a.wc = !a.wc;
        p = a.wc ? g.home : source;
      }
      else if (a.job === 'guard') {
        const bc = g.bcells || [];
        if (bc.length && a.id % 3 !== 0) { const c = bc[(a.id * 7 + guardPost) % bc.length]; p = { x: (c % 50) * 20 + 10, y: Math.floor(c / 50) * 20 + 10 }; }
        else if (g.fortifications?.length) {
          const wall = g.fortifications[(a.id + guardWall) % g.fortifications.length];
          const { a: from, b: to } = wall.segments[a.id % wall.segments.length];
          const mx = (from.x + to.x) / 2, my = (from.y + to.y) / 2;
          // Ф7: a guard of the ring stands a few steps inside it, toward the middle of the village
          if (wall.ring) { const d = Math.hypot(g.home.x - mx, g.home.y - my) || 1; p = { x: mx + (g.home.x - mx) / d * 5, y: my + (g.home.y - my) / d * 5 }; }
          else p = { x: mx - (wall.facing?.x || 0) * 5, y: my - (wall.facing?.y || 0) * 5 };
        } else { const ang = a.id * 1.7 + tick / 140; p = { x: g.home.x + Math.cos(ang) * 34, y: g.home.y + Math.sin(ang) * 34 }; }
      }
      else if (a.job === 'gather') p = nodeOf(S, g.target);
      else if (a.job === 'home') p = assignedHouse = houseOf(g, a.house);
      else if (g.craftOrders?.[a.job]) p = craftTarget(S, g, a.job);
      if (!p || a.role === 'leader' || a.job === 'lead') { const ang = a.id * 2.39996, r = a.role === 'leader' ? 4 : 10 + (a.id % 4) * 6; p = { x: g.home.x + Math.cos(ang) * r, y: g.home.y + Math.sin(ang) * r }; }
      if (a.rite && tick < a.rite.until) { p = a.rite; restAtHome = false; }
      // Scatter foragers in the hunting grounds. A delivery must stop within 16 steps of the store.
      const spread = a.job === 'gather' && !a.haul ? 3 : a.job === 'build' ? 0.45 : 1.2;
      tx = p.x + j * spread; ty = p.y + j2 * spread;
      if (a.job === 'home' || !costs[cellAt(tx, ty)]) { tx = p.x; ty = p.y; }
    } else if (a.group && a.scout && homes[a.group].camp) {
      // С3: a scout walks to the place he is to look at, looks around, and walks back to the camp
      const C = homes[a.group].camp; tx = a.scout.back ? C.x : a.scout.x; ty = a.scout.back ? C.y : a.scout.y;
    } else if (a.group) {
      const g = homes[a.group];
      if (a.role === 'leader' && g.camp) { tx = g.camp.x + Math.sin(tick / 47 + a.id) * 8; ty = g.camp.y + Math.cos(tick / 53 + a.id) * 8; }
      else if (a.role === 'leader') {
        const n = nodeOf(S, g.target);
        const ga = g.id * 2.39996;
        tx = n ? n.x + Math.cos(ga) * 40 : g.cx; ty = n ? n.y + Math.sin(ga) * 40 : g.cy;
        tx += Math.sin(tick / 47 + a.id) * 12; ty += Math.cos(tick / 53 + a.id) * 12;
      } else {
        const b = S._agentsById[a.boss] || S._agentsById[g.leader];
        const ang = (a.id * 2.39996) % (Math.PI * 2) + Math.sin(tick / 90 + a.id) * 0.4;
        const r = 26 + (a.id % 3) * 9;
        tx = b.x + Math.cos(ang) * r; ty = b.y + Math.sin(ang) * r;
      }
    } else if (a.robAt) {
      tx = a.robAt.x + Math.cos(tick / 29 + a.id) * 30; ty = a.robAt.y + Math.sin(tick / 31 + a.id) * 30; // КМ3: by the way, waiting
    } else if (a.guide) {
      // КМ3: a guide keeps to his stan by the spring or the ford
      tx = a.guide.x + Math.cos(tick / 37 + a.id) * 16; ty = a.guide.y + Math.sin(tick / 41 + a.id) * 16;
    } else if (S.hero && S.hero.alone && aloneSpot(S, a)) {
      const q = aloneSpot(S, a); tx = q.x; ty = q.y; // 58-alone: round his fire
    } else {
      let n = nodeOf(S, a.tnode);
      if (!n || n.amt < 4 || (tick + a.id) % 90 === 0) {
        let bv = -1;
        for (const q of S.nodes) { const v = (q.amt + 2) / (1 + Math.hypot(q.x - a.x, q.y - a.y) / 110) * (0.7 + rnd(S) * 0.6) * (S.own && S.own[cellAt(q.x, q.y)] ? 0.4 : 1); if (v > bv) { bv = v; n = q; } }
        a.tnode = n ? n.id : null;
      }
      tx = n ? n.x + Math.cos(a.id) * 22 : a.x; ty = n ? n.y + Math.sin(a.id) * 22 : a.y;
    }
    if (!costs[cellAt(a.x, a.y)]) toLand(S, a);
    tx = clamp(tx, 6, 994);
    ty = clamp(ty, 6, 994);
    if (!costs[cellAt(tx, ty)] && (wp || cp)) { tx = (wp || cp).x; ty = (wp || cp).y; }
    const trip = wp ? 'war' : cp ? 'caravan' : a.scout ? 'scout' : (a.pilgrim || a.visit) && gH?.home ? 'pilgrim' : a.relocation && gH?.home ? 'relocation' : escape ? 'escape' : null;
    const home = !trip && gH?.home ? (a.job === 'herd' && shepherdCamp(S, gH)) || (assignedHouse === undefined ? houseOf(gH, a.house) : assignedHouse) : null;
    const shelter = !trip && gH?.home && roofOf(gH, a, home);
    // Seasonal pauses apply to travel as well as work at the destination.
    const resting = restAtHome && !!shelter;
    planMovement(S, a, tx, ty, trip, shelter, home, light, fordRisk, plans, outing, resting);
  }
  if (S._drown?.length) {
    for (const death of S._drown) drown(S, death);
    S._drown.length = 0;
  }
  settleSeaFishing(S, sea);
  meet(S, S.agents);
  return fishing;
}

function meet(S, agents) {
  const order = S._meetingOrder || (S._meetingOrder = []);
  if (S._meetingAgents !== agents || order.length !== agents.length) {
    S._meetingAgents = agents;
    order.length = agents.length;
    for (let i = 0; i < agents.length; i++) {
      const person = agents[i];
      order[i] = { person, id: person.id, x: person.x, y: person.y };
    }
  } else for (const record of order) {
    record.x = record.person.x;
    record.y = record.person.y;
  }
  order.sort((a, b) => a.x - b.x || a.id - b.id);

  let positions = S._meetingPositions;
  if (!positions || positions.x.length < order.length) {
    const capacity = Math.max(64, order.length * 2);
    positions = S._meetingPositions = { x: new Float64Array(capacity), y: new Float64Array(capacity) };
  }
  const { x, y } = positions, count = order.length;
  for (let i = 0; i < count; i++) {
    x[i] = order[i].x;
    y[i] = order[i].y;
  }
  // Keep the original x/id traversal and hand the random state back to
  // interact(), which can itself draw random numbers.
  let state = S.rng;
  for (let i = 0; i < count; i++) {
    const ax = x[i], ay = y[i];
    for (let j = i + 1; j < count; j++) {
      const dx = x[j] - ax;
      if (dx > 55) break;
      const dy = y[j] - ay;
      if (!(dx * dx + dy * dy < 3025)) continue;
      state = (state + RNG_STEP) | 0;
      if (randomAt(state) >= 0.02) continue;
      S.rng = state;
      interact(S, order[i].person, order[j].person);
      state = S.rng;
    }
  }
  S.rng = state;
}

function bump(a, b, d) { a.trust[b.id] = clamp((a.trust[b.id] || 0) + d, -1, 1); }
function allied(S, x, y) { return S.alliances.some(al => (al.a === x && al.b === y) || (al.a === y && al.b === x)); }

function interact(S, a, b) {
  if (!S._a.has(a.id) || !S._a.has(b.id)) return;
  const ga = a.group, gb = b.group;
  if (a.trust[b.id] === undefined) a.trust[b.id] = 0.25 * (b.rep || 0);
  if (b.trust[a.id] === undefined) b.trust[a.id] = 0.25 * (a.rep || 0);
  if (ga && ga === gb) { const Lid = S._groupsById[ga].leader; if (Lid !== a.id && Lid !== b.id) { const ta = a.trust[Lid] || 0, tb = b.trust[Lid] || 0, w = 0.05; if ((a.trust[b.id] || 0) > 0.1) a.trust[Lid] = ta + (tb - ta) * w; if ((b.trust[a.id] || 0) > 0.1) b.trust[Lid] = tb + (ta - tb) * w; } }
  if (ga && ga === gb) {
    const d = 0.025 * (a.coop + b.coop) / 2 - 0.012 * (a.res + b.res) / 2;
    bump(a, b, d); bump(b, a, d);
    const g = S._groupsById[ga];
    for (const [x, y] of [[a, b], [b, a]]) {
      if (x.id !== g.leader && y.id !== g.leader && x.ambition > 0.6 && y.res > 0.15) {
        y.trust[g.leader] = clamp((y.trust[g.leader] || 0) - 0.035 * x.ambition * (0.3 + y.res), -1, 1);
        x.intr = (x.intr || 0) + 1;
        bump(y, x, 0.03 * x.ambition);
      }
      if (y.id === g.leader && x.res < 0.2) bump(x, y, 0.01);
    }
  } else if (!ga && !gb) {
    const d = 0.08 * (a.coop + b.coop) / 2 - 0.012; bump(a, b, d); bump(b, a, d);
    if (!a.guide && !b.guide && (a.trust[b.id] || 0) > 0.22 && (b.trust[a.id] || 0) > 0.22 && rnd(S) < 0.05 && !(S.hero && aloneHeld(S, a, b))) {
      const sc = m => m.ambition * 0.7 + m.skill * 0.3 + m.status * 0.05;
      const L = sc(a) >= sc(b) ? a : b, o = L === a ? b : a;
      const g = createGroup(S, L, [o]);
      const fev = log(S, 'found', `${L.name} и ${o.name} основывают «${g.name}»`, L.x, L.y, g.hue, { why: `Доверие между ними выросло выше порога, а вместе они добывают больше, чем поодиночке. Вождём становится ${L.name}: ${fem(L, 'он', 'она')} больше рвётся к власти.`, who: [L.id, o.id], gs: [g.id] }); if (!g.powerEv) powerEvent(S, g, S.events[0].id);
      memFounding(S, g, L, fev);
    }
  } else if (!ga || !gb) {
    const s = ga ? b : a, m = ga ? a : b, g = S._groupsById[m.group], L = S._agentsById[g.leader];
    bump(s, m, 0.035 * s.coop + 0.008); bump(m, s, 0.02 * m.coop);
    const open = 0.18 + 0.5 * L.coop - 0.004 * g.members.length;
    if (!s.guide && (s.trust[m.id] || 0) > (s.wealth < 1 ? 0.12 : 0.22) && rnd(S) < open * (s.wealth < 1 ? 0.9 : 0.5) && !(S.hero && (byeAway(S, s, g) || S.hero.id !== s.id && aloneHeld(S, s) || willCall(S, s, g, m, 'lone')))) { join(S, s, g, m.id); s.trust[g.leader] = Math.max(s.trust[g.leader] || 0, 0.1); }
  } else {
    const h = S.hostility[key(ga, gb)] || 0, al = allied(S, ga, gb);
    const d = al ? 0.02 : h > 0.4 ? -0.03 * h : 0.012 * (a.coop + b.coop) / 2 - 0.004;
    bump(a, b, d); bump(b, a, d);
    const gA = S._groupsById[ga], gB = S._groupsById[gb];
    for (const [x, y, gx, gy] of [[a, b, gA, gB], [b, a, gB, gA]]) {
      if (x.res > 0.45 && x.id !== gx.leader && (x.trust[y.id] || 0) > 0.25 && gy.pay > gx.pay * 1.2 && rnd(S) < 0.1 && !(S.hero && willCall(S, x, gy, y, 'pay'))) { join(S, x, gy, y.id); gy.poached = (gy.poached || 0) + 1; break; }
    }
  }
}

function produce(S, fishing, light, season, work, helpBack) {
  const P = S.params, claims = new Map(), agentsById = S._agentsById;
  const cropDrought = S.tick < S.drought ? 0.4 : 1;
  const cropScarcity = 1.2 - 0.5 * P.scarcity;
  const add = (n, c) => { if (!claims.has(n.id)) claims.set(n.id, { n, list: [] }); claims.get(n.id).list.push(c); };
  let childrenByVillage;
  const hw = S.hero && S.hero.hungry, wet = hw && hw.st !== 'end' ? 0.45 : 1; // 58-hungry: the wet year is a wet year for every field
  for (const g of S.groups) {
    const sown = wet * (g.sow && S.tick < g.sow.till ? g.sow.k : 1); // and who has eaten the seed reaps less
    const k = g.members.length, syn = (1 + P.synergy * 4 * (1 - Math.exp(-(k - 1) / 6))) / (1 + g.entropy);
    const n = nodeOf(S, g.target);
    const effortCost = 0.0012 * (1 + g.entropy * 0.7);
    if (!g.home) {
      const L = agentsById[g.leader];
      if (!n || !L || Math.hypot(L.x - n.x, L.y - n.y) > 90) continue;
      let E = 0;
      for (const id of g.members) { const m = agentsById[id], e = m.skill * m.energy; m.eff += e; E += e; m.energy -= effortCost; }
      add(n, { g, pot: 0.14 * E * syn });
      continue;
    }
    if (g.familySite) familyBuildDay(S, g);
    hearthDay(S, g, season);
    const buildingSeason = g.site ? constructionSeason(S, g, season) : null;
    const harvest = S.workAudit && g.fields.length && inHarvest(S.tick) ? S.workAudit.harvest : null;
    if (harvest) harvest.villagerDays += g.members.length;
    let gpot = 0, workers = 0;
    (g._gath ||= []).length = 0;
    const tm = 1 + 0.5 * Math.min(1, g.tools / Math.max(1, k * 0.6));
    // When there is nowhere dry to stack another load, fewer sheaves make it off the fields.
    const room = storeCap(g, k), glean = 1 / (1 + Math.max(0, g.treasury - room) / Math.max(1, k));
    const ironBonus = 1 + 0.32 * Math.min(1, ironToolsOf(g) / Math.max(1, k * 0.6));
    childrenByVillage ||= villageChildren(S);
    const homes = householdLoad(S, g, childrenByVillage.get(g.id));
    const members = g.members;
    for (let i = 0; i < members.length; i++) {
      const id = members[i], m = agentsById[id];
      if (m.haul || m._travel || m._workBlocked || (m.rite && S.tick < m.rite.until)) continue;
      const b = dayBudget(m, light, homes);
      const outing = fishing?.get(id);
      if (outing && outing.g === g) {
        if (b.work > 0) finishRiverFishing(S, m, outing, b);
        m.eff += Math.min(3, b.work) / WORK_REF;
        m.energy -= effortCost * Math.min(3, b.work) / WORK_REF;
        continue;
      }
      const split = work?.a === m ? work : null;
      const job = split?.riverTrip && !split.ordinaryHours ? null : m.job;
      const fieldEffort = split?.helpMinutes ? jobSkill(m, 'build') * m.energy * tm * b.f * split.fieldFraction : 0;
      const ordinaryFraction = split?.riverTrip ? split.ordinaryHours / WORK_REF : (split ? b.f * split.woodFraction : b.f);
      const effort = jobSkill(m, m.job) * m.energy * tm;
      let e = split?.riverTrip ? effort * ordinaryFraction : effort * b.f * (split ? split.woodFraction : 1);
      if (helpBack !== null && id === helpBack.who) e *= 1 - helpBackWork(S, g, m, b, tm, syn, ironBonus, helpBack);
      let worked = false;
      if (job === 'gather') { if (n && within(m.x - n.x, m.y - n.y, 70)) { const pt = 0.105 * e * syn * HAUL; gpot += pt; g._gath.push([m, pt]); worked = true; } else if (m.htask === 'hunt') { heroCatch(S, m, 0.105 * e * syn * HAUL * 0.6); worked = true; } } // the village's hunting ground is a day away: the hero sets snares near home, and it is less
      else if (job === 'farm') {
        const f = g.fields[(m.slot || 0) % Math.max(1, g.fields.length)];
        if (f && season !== 0 && m.thin !== 1 && within(m.x - f.x, m.y - f.y, 30)) {
          // Б3б: a village that grinds at a water mill has the hours of the hand quern for the field
          const food = 0.29 * glean * e * syn * f.fert * cropDrought * cropScarcity * HAUL * (g.milled ? 1.04 : 1) * hedgeShelter(S, f) * ironBonus * sown; // Л4: a grown hedge shelters the crop
          const v = farmYield(S, f, season, food, e);
          if (season === 3) g.straw = Math.min(g.members.length * 2, (g.straw || 0) + v * 0.12);
          const ow = f.owner && agentsById[f.owner];
          // Л2: an assart is the clearer's even on common land
          if ((g.land === 'private' || f.assart) && ow && ow.group === g.id) { if (f.share && shareCrop(S, g, f, m, v)) {} /* КМ2: worked исполу */ else if (ow === m) { m.wealth += v * 0.5; m.grainW = (m.grainW || 0) + v * 0.5; load(m, 'food', v * 0.5); } else { ow.wealth += v * 0.35; ow.grainW = (ow.grainW || 0) + v * 0.35; m.wealth += v * 0.15; load(m, 'food', v * 0.5); m.hired = S.tick; } grainIn(g, v * 0.5); }
          else { load(m, 'food', v); grainIn(g, v); } // Б3а: what the fields give is grain
          worked = true;
        }
      } else if (job === 'wood') {
        const c = forestTarget(S, g, m.firewood), kind = m.firewood ? 'fuel' : 'wood';
        if (c != null && (!m.load || m.lk === kind)) {
          const point = cellCenter(c);
          if (within(m.x - point.x, m.y - point.y, 30)) {
            const v = cutWood(S, g, c, (m.firewood ? 0.29 : 0.1) * e * syn * HAUL * ironBonus, m.firewood);
            if (v > 0) {
              load(m, kind, v); worked = true;
              if (m.htask && !m.firewood) heroLogs(S, m, v); // m82: the hero's own timber
              if (!m.firewood && S.hero?.task?.cutter === m.id) hiredTimber(S, m, v);
              const harvest = S.stats.forestTrips ||= [0, 0];
              harvest[0]++; harvest[1] += dist(g.home, point);
              const stock = m.firewood ? 'fuelCut' : 'timberCut';
              S.stats[stock] = (S.stats[stock] || 0) + v;
            }
          }
        }
      } else if (job === 'build') {
        const site = g.site;
        const countBuild = harvest && site && site.kind !== 'field' && site.kind !== 'clear';
        const ordinary = countBuild && !urgentBuild(S, g, site);
        worked = !!site && workSite(S, g, m, e * syn * (site.bossF || 1), buildingSeason); // КМ9.3: the foreman's pace
        if (worked && countBuild) {
          harvest.buildDays++;
          if (ordinary) harvest.ordinaryBuildDays++;
        }
      } else if (job === 'stone') {
        const c = g.stoneCell;
        if (c !== null && within(m.x - ((c % 50) * 20 + 10), m.y - (Math.floor(c / 50) * 20 + 10), 30)) { load(m, 'stone', 0.07 * e * syn * HAUL); worked = true; }
      } else if (job === 'hay') {
        worked = hayWork(S, g, m, e * syn);
      } else if (job === 'craft') {
        const shop = S.hero?.shops?.length && familyWorkerAt(S, g, m);
        const w = shop || g.workshop || g.home;
        if (shop) worked = within(m.x - shop.x, m.y - shop.y, 26);
        else if (w && within(m.x - w.x, m.y - w.y, 26)) {
          const n0 = g.members.length, wantsCloth = (g.cloth || 0) < n0 * 0.6;
          const canTool = g.workshop && g.wood >= 1 && g.stone >= 1;
          const want = canTool && g.tools < n0 * 0.6 ? 'tools' : wantsCloth && g.wool >= 1 ? 'wool'
            : wantsCloth && (g.goats || 0) >= 4 ? 'cloth' : canTool && g.tools < n0 * 1.2 ? 'tools' : null;
          if (want) {
            g.craftProg = (g.craftProg || 0) + e * syn; worked = true; m.craftKind = want;
            if (g.craftProg >= 25) {
              g.craftProg -= 25; m.made = (m.made || 0) + 2;
              if (want === 'tools') { g.wood -= 1; g.stone -= 1; g.tools += 2; }
              else {
                if (want === 'wool') g.wool -= 1;
                g.cloth = (g.cloth || 0) + 2;
              }
            }
          }
        }
      }
      else if (g.craftOrders?.[job]) worked = craftWork(S, g, m, e * syn);
      const helped = split && (split.buildHelp
        ? workBuildingHelp(S, g, m, split, fieldEffort * syn, buildingSeason)
        : workCommonField(S, g, m, split, fieldEffort * syn, buildingSeason));
      const newWood = split?.newFraction ? finishMapWood(S, g, m, split, jobSkill(m, 'wood') * m.energy * tm * b.f * split.newFraction, syn, ironBonus) : 0;
      if (split?.riverTrip) {
        const fishingHours = finishMapFishing(S, m, split);
        m.eff += fishingHours / WORK_REF;
        m.energy -= effortCost * fishingHours / WORK_REF;
      }
      if (worked || helped || newWood) {
        if (harvest && job === 'farm') harvest.farmDays++;
        const woodTime = worked ? (split ? split.woodFraction : 1) : 0;
        m.eff += (worked ? e : 0) + (helped ? fieldEffort : 0) + newWood;
        m.energy -= split?.riverTrip ? effortCost * ordinaryFraction
          : effortCost * b.f * (woodTime + (helped ? split.fieldFraction : 0) + (newWood ? split.newFraction : 0));
        workers++;
        if (!worked) continue;
        const before = m.xp[m.job] || 0; m.xp[m.job] = before + 0.0009 * woodTime;
        if (before < 1 && m.xp[m.job] >= 1) { m.master = m.job; bio(S, m, 'master', `Становится мастером: ${TITLE[m.job]}${m.teacherName ? `, как ${m.sex === 'f' ? 'её' : 'его'} учитель ${m.teacherName}` : ''}`); if (!S.masters) S.masters = {}; if (!S.masters[m.job]) { S.masters[m.job] = 1; log(S, 'tech', `${m.name} становится первым в мире: ${TITLE[m.job]}`, m.x, m.y, g.hue, { why: `Три года одной и той же работы. Опыт поднимает выработку на 60%, поэтому вождь ставит мастера на его дело в первую очередь. Так рождается специализация.`, who: [m.id], gs: [g.id] }); } }
      }
    }
    if (g.tools > 0) {
      const wear = workers * 0.0014, iron = ironToolsOf(g), stone = g.tools - iron;
      g.ironTools = iron ? Math.max(0, iron - wear * (iron / g.tools) * 0.45) : 0;
      g.tools = Math.max(0, stone - wear * (stone / g.tools)) + g.ironTools;
    }
    if (gpot > 0 && n) add(n, { g, pot: gpot });
  }
  for (const a of S.agents) {
    if (a.group) continue;
    const n = nodeOf(S, a.tnode); if (!n || Math.hypot(a.x - n.x, a.y - n.y) > 75) continue;
    const e = a.skill * a.energy; a.eff += e; a.energy -= 0.0012;
    add(n, { a, pot: 0.13 * e });
  }
  for (const { n, list } of claims.values()) {
    const tot = list.reduce((s, c) => s + c.pot, 0), f = tot > n.amt ? n.amt / tot : 1;
    n.amt -= tot * f;
    const gs = list.filter(c => c.g);
    for (const c of list) {
      const v = c.pot * f;
      if (c.g) {
        if (c.g.home && c.g._gath && c.g._gath.length) { const tot2 = c.g._gath.reduce((s2, x) => s2 + x[1], 0) || 1; for (const [m, pt] of c.g._gath) { const x = m.htask ? heroCatch(S, m, v * pt / tot2) : v * pt / tot2; if (x > 0 || !m.htask) load(m, 'food', x); } }
        else c.g.treasury += v;
        if (gs.length > 1) { c.g.rivals = c.g.rivals || {}; for (const o of gs) if (o !== c) c.g.rivals[o.g.id] = (c.g.rivals[o.g.id] || 0) + (1.2 - f); }
      }
      else c.a.wealth += v;
    }
  }
}

function lifecycle(S, season) {
  const dead = [], winter = season === 0, agents = S.agents, groupsById = S._groupsById, brink = brinkHero(S);
  let state = S.rng;
  for (let i = 0; i < agents.length; i++) {
    const a = agents[i];
    a.age += 1 / 360;
    a.wealth -= (a.age < 18 ? 0.025 : 0.033) * (winter ? 1.12 : 1);
    // light hunger wears one down slowly, deep hunger fast; the deficit is not a debt that grows without end
    if (a.wealth < -1.5) a.wealth = -1.5;
    if (a.wealth < 0) a.energy -= 0.0004 + 0.0004 * Math.min(1, -a.wealth / 1.5); else a.energy += 0.003 * (1.05 - a.energy);
    const group = a.group, gq = group && groupsById[group]; if (gq && gq.home) { if (gq.thirst) a.energy -= 0.0016; else if (gq.wShort > 1) a.energy -= 0.0012; }
    const heat = a.shel && gq ? gq.heat || 0 : 0;
    if (winter) a.energy += a.shel ? -0.0004 + heat * (a.hut ? 0.0006 : 0.0008) : -0.0008;
    a.energy = clamp(a.energy, 0, 1);
    if (a.sea) continue; // 58-sea: what becomes of him is told there
    if (a.age > a.life) dead.push([a, 'death']);
    else if (a.energy < 0.03) dead.push([a, 'burnout']);
    else {
      state = (state + RNG_STEP) | 0;
      const roll = a.id === brink ? randomAt(state) / BRINK_X : randomAt(state), dirty = gq?.dirty || 0; // the hero falls ill oftener and is asked (58-danger)
      // At age 80 or less and dirt at most 1.5, the maximum daily risk is below 0.004.
      if ((roll < 0.004 || a.age > 80 || dirty > 1.5) &&
          roll < (0.004 + 0.0013 * Math.exp((a.age - 25) / 11)) / 360 *
            (a.energy < 0.3 ? 1.5 : 1) *
            (winter ? (a.group && (gq?.cloth || 0) >= (gq?.members.length || 0) * 0.5 ? 1.05 : 1.55) : 0.9) *
            (1 + 1.6 * dirty) * (1 + (a.shel ? 0.6 * (gq?.hearthSmoke || 0) : 0) + (winter ? 0.38 * (1 - heat) : 0)) *
            (gq?.bath ? 0.92 : 1) * (a.steam ? 0.85 : 1)) dead.push([a, 'sick']); // Б5: the bathhouse
    }
  }
  S.rng = state;
  for (const [a, why] of dead) if (a.id !== brink || !brinkSick(S, a, why)) removeAgent(S, a, why);
}

function removeAgent(S, a, why, departure) {
  if (!S._a.has(a.id)) return;
  if (S._beerDeaths?.has(a)) why = 'killed';
  if (why !== 'move' && why !== 'emigr') houseOwnerDies(S, a);
  if (S.ageAudit) noteAgeExit(S, a, why);
  S.stats[why] = (S.stats[why] || 0) + 1;
  if (why === 'emigr' || why === 'move') goalsOnDeath(S, a, why, departure);
  if (why === 'emigr') { legend(S, a, 'emigr'); shade(S, a, 'emigr'); }
  if (why !== 'move' && why !== 'emigr') {
    const DW = { sick: 'Умирает от болезни', death: 'Умирает от старости', burnout: 'Умирает от истощения и голода', war: 'Гибнет в бою', plague: 'Умирает от мора', drown: 'Тонет при переправе', lostAtSea: 'Уходит в море на лодке и не возвращается', beast: 'Гибнет на охоте', frost: 'Замерзает в метель', killed: a.sex === 'f' ? 'Убита' : 'Убит' };
    if (why !== 'killed') bio(S, a, why === 'drown' || why === 'lostAtSea' ? 'drowned' : 'death', `${DW[why] || 'Умирает'}${a.age ? `, ${Math.floor(a.age)} ${pl(Math.floor(a.age), 'год', 'года', 'лет')}` : ''}`);
    if (S.hero) { heroLifeDeath(S, a, why); wordDeath(S, a, why); chronGrief(S, a); nineGrief(S, a, why); nearDeath(S, a, why); } // ИВ1; «Слово героя» (58-word); Ш6 летописец
    const sp0 = a.spouse && S._a.get(a.spouse); if (sp0) bio(S, sp0, 'spouseDied', `${a.sex === 'f' ? 'Умирает жена' : 'Умирает муж'} ${a.name}${why === 'war' ? ', в бою' : why === 'lostAtSea' ? ', в море' : why === 'plague' ? ', от мора' : why === 'killed' ? ', убит' : why === 'beast' ? ', на охоте' : ''}`);
    if (sp0) sp0.widowT = S.tick;
    { const fev = funeral(S, a, why); if (fev && sp0) refLast(S, sp0, 'spouseDied', fev); goalsOnDeath(S, a, why, fev); if (S.hero && S.hero.id === a.id) { heroWill(S, a, why, fev); duskFire(S, a, why); } if (S.oaths) oathsOnDeath(S, a); } // ИВ7: the hero layer only
    legend(S, a, why); shade(S, a, why);
    const kids = S.agents.filter(o => o !== a && (o.mother === a.id || o.father === a.id)), sp = a.spouse && S._a.get(a.spouse);
    const w = Math.max(0, a.wealth), g = S._g.get(a.group);
    const will = kids.length && S.oaths ? testamentShares(S, a, kids) : null; // Ш5: a testament said before the family
    if (kids.length) { for (const k of kids) { k.wealth += will ? w * (sp ? 0.7 : 1) * will(k) : w * (sp ? 0.7 : 1) / kids.length; if (w / kids.length > 12) bio(S, k, 'inherit', `Наследует от ${a.sex === 'f' ? 'матери' : 'отца'} ${nameCase(a, 'genitive')} запас ${Math.round(w * (sp ? 0.7 : 1) / kids.length)}`); } if (sp) sp.wealth += w * 0.3; }
    else if (sp) sp.wealth += w; else if (g) { g.treasury += w * 0.5; if (S.scenes && S.hero && g.id === (S._a.get(S.hero.id) || {}).group && w >= 4 && a.id !== S.hero.id) S.scenes.mem.hoard = { id: a.id, name: a.name, gen: nameCase(a, 'genitive'), f: a.sex === 'f' ? 1 : 0, g: g.id, v: Math.round(w * 0.5 * 10) / 10, t: S.tick }; } // Ш5: the half that is lost — for the hero to find
    herdInherit(S, a, kids, sp); // Б2: the cattle stays with the heirs
    if (sp) sp.spouse = null;
    const heir = kids.filter(k => k.group === a.group).sort((x, y) => y.age - x.age)[0];
    for (const o of S.agents) if (o.patron === a.id) o.patron = heir && rnd(S) < 0.6 ? heir.id : null;
  }
  if (a.group) leave(S, a, why);
  S.agents = S.agents.filter(x => x !== a); S._a.delete(a.id); S._agentsById[a.id] = undefined;
}

function inflow(S) {
  if (S.isle) return; // on the island newcomers arrive only by boat
  const P = S.params, pop = S.agents.length;
  const p = P.inflow * 2.5 / 360 * (popOf(S) > 450 ? 0.2 : 1);
  if (rnd(S) >= p) return;
  if (false) {
    let tot = 0; const w = S.groups.map(g => { const v = Math.max(0.1, g.pay) * g.members.length * (1 + Math.min(2, g.treasury / (g.members.length * 12 + 1))) * (g.home ? 1.3 : 1); tot += v; return v; });
    let r = rnd(S) * tot, g = S.groups[0];
    for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) { g = S.groups[i]; break; } }
    const parent = S._a.get(g.members[Math.floor(rnd(S) * g.members.length)]);
    if (parent) spawn(S, 'child', { parent });
  } else spawn(S, 'out');
}

