/* ---------- С1.2: Интерфейс живого дня — сцена на карте, цена пути и ровные часы ---------- */
// UI layer for the first live morning (PR #199) over the engine dayWork contract (PR #200, Codex):
//   SIM.dayWorkOption(S, { day, minute, kind: 'helpField' | 'resumeWood', who }) -> { ok, why, arrive, until, ... }
//   SIM.orderDayWork(S,  { day, minute, kind: 'helpField' | 'resumeWood', who }) -> { ok, why, arrive, until, ... }
//   S.dayWork holds orders for the current day; SIM.prepareDay / SIM.routinePosition drive actual movement.
// Never mutates wood/field progress or moves the hero figure outside the engine plan.

const DAY_SCENE = (() => {
  const ROHA_SCENE = { seed: 5000, setupDay: 210, day: 220, heroId: 64, miroId: 66, minute: 9 * 60 };

  const st = {
    sceneSeed: null,
    sceneDay: -1,
    focusScene: false,
    leadDismissed: false,
    pace: 1,          // 1 = steady living pace (1h ≈ 25s in scene), 3 = brisk day pace (1h ≈ 8s)
    skipUntil: null,  // absolute minute (S.tick * 1440 + min) for smooth "skip walk" at 6x, auto-resets to 1x
    hoverId: null,    // hovered neighbor id on 3D/2D map or pin
    hoverBack: false, // hovering the "turn back to woods" control
    inspectId: null,  // clicked neighbor id (inspection on map; never moves hero)
    forestPick: null, // clicked world point { x, y } on trees/forest for cutWood preview
    fishPick: null,   // clicked river fishing spot { id, x, y, kind, label } for Л7а fishRiver preview
    sitePick: null,   // clicked active construction site { gid, siteId } for С1.1 helpBuild preview
    mysteryPick: null,// clicked unexplored mystery key for КМ11.3 look preview
    busy: false,
    feedback: '',
    feedbackAt: 0,
    lastHoverMs: 0,
    lastScanMs: 0,
    lastBarKey: '',
    lastPopKey: '',
    lastLeadKey: '',
    candidates: [],   // [{ a, opt, isSiteWorker }]
    optCache: new Map(),
    lastOrderRes: null, // cached { day, kind, who, spot, arrive, until, back, lost, minutes, logs, segments } while forecast recalculates
    dayBase: null,      // { seed, day, logs, field, need, hadHelp, hadTurnBack, hadCutWood }
    summary: null,      // { fromDay, toDay, logsBefore, logsAfter, fieldBefore, fieldAfter, fieldNeed, hadHelp, hadTurnBack, woodWork, hb }
    // 3D visuals (created lazily; 0 draw calls when hidden, <= 6 draw calls when previewing cutWood)
    pathMesh: null,
    pathMat: null,
    delivMesh: null,
    delivMat: null,
    woodGhost: null,
    woodRing: null,
    heroRing: null,
    siteRing: null,
    forestRing: null,
    lastSceneRef: null,
    pendingCam: null,
    shownPinIds: new Set(),
    villagePinCache: null,
    villagePinAt: 0,
    forestEverPicked: false,
    lastSeenLogs: null,
    logPulse: null,
    pileCache: null
  };

  /* ----- 1. Contract helpers (tolerant to engine PR #200 field shapes) ----- */
  function hasContract() {
    return typeof SIM !== 'undefined'
      && typeof SIM.dayWorkOption === 'function'
      && typeof SIM.orderDayWork === 'function';
  }

  function mapActionsActive() {
    return !!(S && heroOn() && (dayWatch || effectiveMode === 'days')
      && !document.body.classList.contains('full-ui')
      && !document.body.classList.contains('title-screen'));
  }

  function workQueryMinute() {
    if (!S) return 9 * 60;
    const raw = Math.floor(S.minute || 0);
    if (dayWatch) return raw;
    const rise = typeof SIM !== 'undefined' && typeof SIM.daylightHours === 'function'
      ? Math.round(SIM.daylightHours(S.tick).sunrise * 60)
      : 360;
    const morning = Math.min(9 * 60, Math.max(420, rise + 90));
    const h = heroA();
    const plan = h && typeof dailyRoutes !== 'undefined' ? dailyRoutes.get(h.id) : null;
    let min = raw < morning ? morning : raw;
    if (plan && Number.isFinite(plan.arrive) && min < plan.arrive) min = Math.ceil(plan.arrive);
    // In `days` pace (1 day/sec) skip past a brief mid-day errand visit if the click landed inside one
    if (plan && Array.isArray(plan.visits)) {
      for (const v of plan.visits) {
        if (v && Number.isFinite(v.go) && Number.isFinite(v.end) && v.go < min && min < v.end) {
          min = Math.ceil(v.end) + 1;
        }
      }
    }
    return Math.min(SIM.DAY_MINUTES - 1, Math.max(raw, min));
  }

  function ownsMapWalk() {
    if (!S || !heroOn()) return false;
    if (!dayWatch && effectiveMode !== 'days') return false;
    return hasContract() || (st.sceneSeed === S.seed && st.sceneDay === S.tick);
  }

  function readDayWorkOrders(world) {
    const w = world || S;
    if (!w || !w.dayWork) return [];
    const dw = w.dayWork;
    if (dw.day != null && dw.day !== w.tick) return [];
    const raw = Array.isArray(dw) ? dw : Array.isArray(dw.orders) ? dw.orders : (dw && typeof dw === 'object' && dw.kind ? [dw] : []);
    return raw.filter(o => o && (o.day == null || o.day === w.tick));
  }

  function activeOrder(world) {
    const list = readDayWorkOrders(world);
    return list.length ? list[list.length - 1] : null;
  }

  function orderSig(world) {
    const list = readDayWorkOrders(world);
    return list.map(o => `${o.kind}:${o.who ?? ''}:${o.cell ?? ''}:${o.minute ?? ''}`).join(',');
  }

  function clearOptCache() {
    st.optCache.clear();
  }

  function activeTiming() {
    if (!S || !heroOn()) return null;
    const h = heroA();
    const list = readDayWorkOrders(S);
    if (!h || !list.length) return null;
    const ord = list[list.length - 1];
    const helpOrd = list.find(o => o.kind === 'helpField') || null;
    const plan = typeof dailyRoutes !== 'undefined' && dailyRoutes.get(h.id);
    const segs = plan && Array.isArray(plan.workSegments) && plan.workSegments.length ? plan.workSegments : null;
    const nowMin = Math.floor(S.minute || 0);
    const cached = st.lastOrderRes && st.lastOrderRes.day === S.tick ? st.lastOrderRes : null;
    const effSegs = segs || (cached && Array.isArray(cached.segments) ? cached.segments : null);

    let arrive = cached?.arrive, until = cached?.until, back = cached?.back, homeAt = null;
    let routeOut = null, routeBack = null, routeDelivery = null, routeHome = null, activeSeg = null, spot = cached?.spot || null;
    if (effSegs) {
      activeSeg = effSegs.find(s => s.start <= nowMin && nowMin < s.end) || null;
      const walkTo = effSegs[0] && effSegs[0].kind === 'walk' ? effSegs[0] : null;
      const buildSeg = effSegs.find(s => s.kind === 'build') || null;
      const woodSeg = effSegs.find(s => s.kind === 'wood') || null;
      const delivSeg = effSegs.find(s => s.kind === 'delivery') || null;
      const fishSeg = effSegs.find(s => s.kind === 'riverFish') || null;
      const carryFishSeg = effSegs.find(s => s.kind === 'carryFish') || null;
      const walkBack = effSegs.length > 1 && effSegs[effSegs.length - 1].kind === 'walk' ? effSegs[effSegs.length - 1] : null;
      if (ord.kind === 'cutWood') {
        if (walkTo) { arrive = walkTo.arrive ?? walkTo.end; routeOut = walkTo.route || null; }
        if (woodSeg) { arrive = woodSeg.start; until = woodSeg.end; if (woodSeg.place) spot = { ...woodSeg.place, cell: ord.cell ?? spot?.cell }; }
        if (delivSeg) { back = delivSeg.end ?? delivSeg.arrive; routeDelivery = delivSeg.route || null; }
        if (walkBack && walkBack !== walkTo) { homeAt = walkBack.end ?? walkBack.arrive; routeHome = walkBack.route || null; }
      } else if (ord.kind === 'fishRiver') {
        const outWalks = effSegs.filter(s => s.kind === 'walk');
        const lastWalk = outWalks.length ? outWalks[outWalks.length - 1] : null;
        if (lastWalk) { arrive = lastWalk.arrive ?? lastWalk.end; routeOut = lastWalk.route || null; }
        if (fishSeg) { arrive = fishSeg.start; until = fishSeg.end; if (fishSeg.place) spot = { ...fishSeg.place, id: ord.spot ?? spot?.id }; }
        if (carryFishSeg) { back = carryFishSeg.end ?? carryFishSeg.arrive; routeDelivery = carryFishSeg.route || null; }
      } else if (ord.kind === 'resumeWood') {
        if (walkBack) { arrive = walkBack.arrive; back = walkBack.arrive; routeBack = walkBack.route || null; }
      } else {
        if (walkTo) { arrive = walkTo.arrive; routeOut = walkTo.route || null; }
        if (buildSeg) until = buildSeg.end;
        if (walkBack) { back = walkBack.arrive; routeBack = walkBack.route || null; }
      }
    }
    return {
      ord,
      kind: ord.kind,
      who: helpOrd ? helpOrd.who : ord.who,
      cell: ord.cell ?? spot?.cell ?? null,
      spot,
      arrive: Number.isFinite(arrive) ? arrive : (Number.isFinite(ord.arrive) ? ord.arrive : null),
      until: Number.isFinite(until) ? until : (Number.isFinite(ord.until) ? ord.until : null),
      back: Number.isFinite(back) ? back : (Number.isFinite(ord.back) ? ord.back : null),
      homeAt: Number.isFinite(homeAt) ? homeAt : null,
      activeSeg,
      worked: effSegs?.filter(seg => seg.kind === 'build').reduce((n, seg) => n + seg.end - seg.start, 0) ?? cached?.minutes ?? 0,
      woodMinutes: effSegs?.filter(seg => seg.kind === 'wood').reduce((n, seg) => n + seg.end - seg.start, 0) ?? (ord.kind === 'cutWood' ? cached?.minutes ?? 0 : 0),
      fishMinutes: effSegs?.filter(seg => seg.kind === 'riverFish').reduce((n, seg) => n + seg.end - seg.start, 0) ?? (ord.kind === 'fishRiver' ? cached?.minutes ?? 0 : 0),
      routeOut,
      routeBack,
      routeDelivery,
      routeHome,
      segs: effSegs
    };
  }

  function heroActivityLabel() {
    if (!S || !heroOn() || !dayWatch) return '';
    const tm = activeTiming();
    if (!tm) return '';
    const nowMin = Math.floor(S.minute || 0);
    if (tm.kind === 'cutWood') {
      if (tm.activeSeg) {
        if (tm.activeSeg.kind === 'wood') return 'Рубит лес топором';
        if (tm.activeSeg.kind === 'delivery') return 'Несёт брёвна';
        if (tm.back != null && nowMin >= tm.back) return 'Идёт домой';
        return 'Идёт к лесу';
      }
      if (tm.arrive != null && nowMin < tm.arrive) return 'Идёт к лесу';
      if (tm.until != null && nowMin < tm.until) return 'Рубит лес топором';
      if (tm.back != null && nowMin < tm.back) return 'Несёт брёвна';
      if (tm.homeAt != null && nowMin < tm.homeAt) return 'Идёт домой';
      return '';
    }
    if (tm.kind === 'fishRiver') {
      if (tm.activeSeg) {
        if (tm.activeSeg.kind === 'craftRod') return 'Ладит удочку';
        if (tm.activeSeg.kind === 'riverFish') return 'Рыбачит у реки';
        if (tm.activeSeg.kind === 'carryFish') return 'Несёт улов домой';
        return 'Идёт к реке';
      }
      if (tm.arrive != null && nowMin < tm.arrive) return 'Идёт к реке';
      if (tm.until != null && nowMin < tm.until) return 'Рыбачит у реки';
      if (tm.back != null && nowMin < tm.back) return 'Несёт улов домой';
      return '';
    }
    if (tm.kind === 'helpBuild') {
      if (tm.activeSeg) {
        if (tm.activeSeg.kind === 'build') return 'Помогает на стройке';
        if (tm.segs && tm.activeSeg === tm.segs[tm.segs.length - 1] && tm.segs.length > 1) return 'Возвращается к делу';
        return 'Идёт на стройку';
      }
      if (tm.arrive != null && nowMin < tm.arrive) return 'Идёт на стройку';
      if (tm.until != null && nowMin < tm.until) return 'Помогает на стройке';
      if (tm.back != null && nowMin < tm.back) return 'Возвращается к делу';
      return '';
    }
    if (tm.activeSeg) {
      if (tm.activeSeg.kind === 'build') return 'Помогает на поле';
      if (tm.kind === 'resumeWood' || (tm.segs && tm.activeSeg === tm.segs[tm.segs.length - 1] && tm.segs.length > 1)) {
        return 'Возвращается в лес';
      }
      return 'Идёт на поле';
    }
    if (tm.kind === 'helpField') {
      if (tm.arrive != null && nowMin < tm.arrive) return 'Идёт на поле';
      if (tm.until != null && nowMin < tm.until) return 'Помогает на поле';
      if (tm.back != null && nowMin < tm.back) return 'Возвращается в лес';
    } else if (tm.kind === 'resumeWood' && tm.back != null && nowMin < tm.back) {
      return 'Возвращается в лес';
    }
    return '';
  }

  function cellOfWorld(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x >= 1000 || y < 0 || y >= 1000) return -1;
    const ci = Math.min(49, Math.max(0, Math.floor(x / 20)));
    const cj = Math.min(49, Math.max(0, Math.floor(y / 20)));
    return cj * 50 + ci;
  }

  function isForestWorldPoint(x, y) {
    if (!S) return false;
    const c = cellOfWorld(x, y);
    if (c < 0) return false;
    if (S.ter && S.ter[c] === 'f') return true;
    if (Array.isArray(S.forest) && S.forest[c] >= 2) return true;
    if (Array.isArray(S.wood) && S.wood[c] > 0.25) return true;
    return false;
  }

  function queryWoodOption(x, y, minute) {
    if (!S || !heroOn() || !hasContract()) return null;
    const min = Math.floor(minute != null ? minute : (S.minute || 0));
    const cell = cellOfWorld(x, y);
    if (cell < 0) return { ok: false, why: 'Выберите лес на острове.' };
    const key = `${S.seed}:${S.tick}:${min}:${orderSig(S)}:cutWood:${cell}`;
    if (st.optCache.has(key)) return st.optCache.get(key);
    const req = { day: S.tick, minute: min, kind: 'cutWood', x, y };
    let out = null;
    try {
      const res = SIM.dayWorkOption(S, req);
      out = res ? { ...res, req } : null;
    } catch (e) {
      out = { ok: false, why: 'Сейчас здесь рубить нельзя.', req };
    }
    if (st.optCache.size > 32) st.optCache.clear();
    st.optCache.set(key, out);
    return out;
  }

  function queryFishOption(spotId, minute) {
    if (!S || !heroOn() || !hasContract()) return null;
    const min = Math.floor(minute != null ? minute : (S.minute || 0));
    const key = `${S.seed}:${S.tick}:${min}:${orderSig(S)}:fishRiver:${spotId}`;
    if (st.optCache.has(key)) return st.optCache.get(key);
    const req = { day: S.tick, minute: min, kind: 'fishRiver', spot: spotId };
    let out = null;
    try {
      const res = SIM.dayWorkOption(S, req);
      out = res ? { ...res, req } : null;
    } catch (e) {
      out = { ok: false, why: 'Сейчас здесь рыбачить нельзя.', req };
    }
    if (st.optCache.size > 32) st.optCache.clear();
    st.optCache.set(key, out);
    return out;
  }

  function findSiteBuilder(g, min) {
    if (!S || !g || !g.site) return { builder: null, opt: null };
    const h = heroA();
    let best = null, bestOpt = null;
    for (const id of g.members || []) {
      if (h && id === h.id) continue;
      const m = S._a.get(id);
      if (!m || m.dead) continue;
      const plan = typeof dailyRoutes !== 'undefined' && dailyRoutes.get(m.id);
      const isB = (plan && plan.kind === 'build') || m.job === 'build';
      if (!isB) continue;
      const opt = hasContract() ? queryOption('helpBuild', m.id, min, g.site.id) : null;
      if (opt && opt.ok) return { builder: m, opt };
      if (!best) { best = m; bestOpt = opt; }
    }
    return { builder: best, opt: bestOpt };
  }

  function clearMapPicks() {
    st.inspectId = null;
    st.forestPick = null;
    st.fishPick = null;
    st.sitePick = null;
    st.mysteryPick = null;
  }

  function queryOption(kind, who, minute, site) {
    if (!S || !heroOn() || !hasContract()) return null;
    const min = Math.floor(minute != null ? minute : (S.minute || 0));
    const key = `${S.seed}:${S.tick}:${min}:${orderSig(S)}:${kind}:${who ?? ''}:${site ?? ''}`;
    if (st.optCache.has(key)) return st.optCache.get(key);
    const req = { day: S.tick, minute: min, kind };
    if (who != null) req.who = who;
    if (site != null) req.site = site;
    let out = null;
    try {
      const res = SIM.dayWorkOption(S, req);
      out = res ? { ...res, req } : null;
    } catch (e) {
      out = { ok: false, why: 'Сейчас это дело недоступно.', req };
    }
    if (st.optCache.size > 32) st.optCache.clear();
    st.optCache.set(key, out);
    return out;
  }

  function queryFishOption(spotId, minute) {
    if (!S || !heroOn() || !hasContract()) return null;
    const min = Math.floor(minute != null ? minute : (S.minute || 0));
    const key = `${S.seed}:${S.tick}:${min}:${orderSig(S)}:fishRiver:${spotId}`;
    if (st.optCache.has(key)) return st.optCache.get(key);
    const req = { day: S.tick, minute: min, kind: 'fishRiver', spot: spotId };
    let out = null;
    try {
      const res = SIM.dayWorkOption(S, req);
      out = res ? { ...res, req } : null;
    } catch (e) {
      out = { ok: false, why: 'Сейчас здесь рыбачить нельзя.', req };
    }
    if (st.optCache.size > 32) st.optCache.clear();
    st.optCache.set(key, out);
    return out;
  }

  function findSiteBuilder(g, min) {
    if (!S || !g || !g.site) return { builder: null, opt: null };
    const h = heroA();
    let best = null, bestOpt = null;
    for (const id of g.members || []) {
      if (h && id === h.id) continue;
      const m = S._a.get(id);
      if (!m || m.dead) continue;
      const plan = typeof dailyRoutes !== 'undefined' && dailyRoutes.get(m.id);
      const isB = (plan && plan.kind === 'build') || m.job === 'build';
      if (!isB) continue;
      const opt = hasContract() ? queryOption('helpBuild', m.id, min, g.site.id) : null;
      if (opt && opt.ok) return { builder: m, opt };
      if (!best) { best = m; bestOpt = opt; }
    }
    return { builder: best, opt: bestOpt };
  }

  function clearMapPicks() {
    st.inspectId = null;
    st.forestPick = null;
    st.fishPick = null;
    st.sitePick = null;
    st.mysteryPick = null;
  }

  function fmtMin(m) {
    if (!Number.isFinite(m)) return '';
    const clamped = Math.max(0, Math.min(SIM.DAY_MINUTES - 1, Math.round(m)));
    return typeof clockTime === 'function'
      ? clockTime(clamped)
      : String(Math.floor(clamped / 60)).padStart(2, '0') + ':' + String(clamped % 60).padStart(2, '0');
  }

  function fmtDur(mins) {
    const m = Math.max(1, Math.round(mins || 0));
    if (m < 60) return `${m} мин`;
    const h = Math.floor(m / 60), r = m % 60;
    return r ? `${h} ч ${r} мин` : `${h} ч`;
  }

  function fmtNum(v, digits = 2) {
    if (!Number.isFinite(v)) return '0';
    return v.toFixed(digits).replace('.', ',');
  }

  function heroRoofStats() {
    if (!S || !heroOn()) return { logs: 0, need: null, field: null, fieldNeed: null };
    const h = heroA(), g = h && h.group != null && S._g.get(h.group);
    const logs = Number.isFinite(S.hero?.logs) ? S.hero.logs : 0;
    let need = null;
    try {
      const hs = typeof SIM.heroSeason === 'function' ? SIM.heroSeason(S) : null;
      if (hs && Number.isFinite(hs.need)) need = hs.need;
      else if (hs && hs.task && Number.isFinite(hs.task.need)) need = hs.task.need;
    } catch (e) {}
    const site = g && g.site && g.site.kind === 'field' && !g.site.owner ? g.site : null;
    return {
      logs,
      need,
      field: site && Number.isFinite(site.prog) ? site.prog : null,
      fieldNeed: site && Number.isFinite(site.need) ? site.need : null,
      site
    };
  }

  function snapshotDayBase() {
    if (!S || !heroOn()) return;
    const rs = heroRoofStats();
    st.dayBase = {
      seed: S.seed,
      day: S.tick,
      logs: rs.logs,
      need: rs.need,
      field: rs.field,
      fieldNeed: rs.fieldNeed,
      hadHelp: false,
      hadTurnBack: false,
      hadCutWood: false
    };
  }

  function personPos(id) {
    if (V3 && V3.on && V3.actors) {
      const act = V3.actors.get(id);
      if (act && !act.hidden && Number.isFinite(act.x) && Number.isFinite(act.z)) return { x: act.x, y: act.z };
    }
    const d = typeof D !== 'undefined' && D.get(id);
    if (d && Number.isFinite(d.x) && Number.isFinite(d.y)) return { x: d.x, y: d.y };
    const a = S && S._a && S._a.get(id);
    return a ? { x: a.x, y: a.y } : null;
  }

  function heroWoodSpot() {
    const h = heroA();
    if (!h) return null;
    const plan = typeof dailyRoutes !== 'undefined' && dailyRoutes.get(h.id);
    if (plan && plan.woodPos && Number.isFinite(plan.woodPos.x)) return plan.woodPos;
    if (plan && plan.kind === 'wood' && plan.destination && Number.isFinite(plan.destination.x)) return plan.destination;
    // If hero already switched plan today, prefer first wood destination or group's nearest forest work spot
    if (plan && plan.origin && Number.isFinite(plan.origin.x)) return plan.destination || plan.origin;
    return personPos(h.id);
  }

  function isSiteNeighbor(a, g) {
    if (!a || !g || !g.site) return false;
    if (a.job === 'build') return true;
    const p = personPos(a.id);
    return !!(p && Math.hypot(p.x - g.site.x, p.y - g.site.y) < 38);
  }

  function neighbourReturnWork(id) {
    const ret = S?.hero?.helpBack?.ret;
    if (ret?.who !== id || ret.day !== S.tick + 1 || ret.done) return '';
    const plan = hasDailyView() ? dailyRoutes.get(id) : null;
    const parts = plan?.workSegments;
    const wood = parts?.find(seg => seg.kind === 'wood');
    if (!wood) return '';
    const minute = S.minute;
    if (minute >= wood.start && minute < wood.end) return 'рубит лес для вас';
    if (minute >= parts[0].start && minute < wood.start) return 'идёт в лес';
    if (minute >= wood.end && minute < parts.at(-1).end) return 'возвращается на поле';
    return '';
  }

  function neighborWorkLine(a, g) {
    if (!a) return '';
    const returning = neighbourReturnWork(a.id);
    if (returning) return returning;
    if (g && g.site && isSiteNeighbor(a, g)) {
      const what = g.site.kind === 'field' ? 'готовит общее поле' : 'трудится на общей стройке';
      return what;
    }
    const j = typeof JOB !== 'undefined' && JOB[a.job] ? JOB[a.job] : '';
    return j || 'занят по двору';
  }

  function capFirst(s) {
    return s ? s[0].toUpperCase() + s.slice(1) : '';
  }

  /* ----- 2. Scan eligible neighbors on the map (only real field site workers to avoid copying the world unnecessarily) ----- */
  function scanCandidates(force) {
    const now = performance.now();
    if (!force && now - st.lastScanMs < 400) return st.candidates;
    st.lastScanMs = now;
    if (!S || !heroOn() || !dayWatch) { st.candidates = []; return st.candidates; }
    const h = heroA();
    const g = h && h.group != null && S._g.get(h.group);
    if (!h || !g || !g.site || g.site.kind !== 'field' || g.site.owner) { st.candidates = []; return st.candidates; }

    const out = [];
    const contract = hasContract();
    for (const id of g.members || []) {
      if (id === h.id) continue;
      const a = S._a.get(id);
      if (!a || !isSiteNeighbor(a, g)) continue;
      if (contract) {
        const opt = queryOption('helpField', a.id);
        out.push({ a, opt, isSiteWorker: true });
      } else {
        out.push({ a, opt: null, isSiteWorker: true });
      }
    }
    out.sort((x, y) => (!!y.opt?.ok - !!x.opt?.ok) || (x.a.id - y.a.id));
    st.candidates = out;
    return out;
  }

  function findCandidate(id) {
    if (id == null) return null;
    const hit = st.candidates.find(c => c.a.id === id);
    if (hit) return hit;
    const a = S && S._a && S._a.get(id);
    if (!a) return null;
    const h = heroA();
    if (!h || a.id === h.id || a.group !== h.group) return null;
    const g = S._g.get(h.group);
    const siteW = isSiteNeighbor(a, g);
    const opt = hasContract() && siteW ? queryOption('helpField', a.id) : null;
    return { a, opt, isSiteWorker: siteW };
  }

  /* ----- 3. Steady player-owned clock controls ----- */
  function clockScale() {
    if (!S || !heroOn() || effectiveMode !== 'scene') return 1;
    const nowAbs = S.tick * SIM.DAY_MINUTES + (S.minute || 0);
    if (st.skipUntil != null) {
      if (nowAbs >= st.skipUntil) {
        st.skipUntil = null;
        return st.pace;
      }
      return 6;
    }
    return st.pace;
  }

  function clampTarget(target) {
    if (st.skipUntil == null) return target;
    if (target >= st.skipUntil) {
      const stop = st.skipUntil;
      st.skipUntil = null;
      return stop;
    }
    return target;
  }

  function setPace(p) {
    st.pace = p === 3 ? 3 : 1;
    st.skipUntil = null;
    updateDayBar(true);
  }

  function skipToMinute(targetMinute) {
    if (!S || !Number.isFinite(targetMinute)) return;
    const cur = S.minute || 0;
    if (targetMinute <= cur) return;
    st.skipUntil = S.tick * SIM.DAY_MINUTES + Math.min(SIM.DAY_MINUTES - 1, Math.round(targetMinute));
    if (typeof speedTo === 'function' && effectiveMode !== 'scene') speedTo('scene');
    if (!playing) { playing = true; if (typeof syncPlay === 'function') syncPlay(); }
    updateDayBar(true);
  }

  function resetSkip() {
    st.skipUntil = null;
  }

  /* ----- 4. Issuing dayWork orders via worker adapter ----- */
  async function issueOrder(kind, who, building) {
    if (!S || !heroOn() || st.busy) return null;
    if (!hasContract()) {
      st.feedback = 'Ждёт подключения С1.1 (PR #200) в движке';
      st.feedbackAt = performance.now();
      updateInspectPop(true);
      updateDayBar(true);
      return null;
    }
    const min = building ? workQueryMinute() : Math.floor(S.minute || 0);
    const cmd = { day: building?.day ?? S.tick, minute: min, kind };
    if (who != null) cmd.who = who;
    if (building) cmd.site = building.id;

    st.busy = true;
    st.feedback = '';
    updateInspectPop(true);
    updateDayBar(true);

    let res = null;
    try {
      res = await mainRunner.orderDayWork(cmd, min);
    } catch (e) {
      res = { ok: false, why: 'Не удалось передать приказ в симуляцию.' };
    }
    st.busy = false;

    if (res && res.ok) {
      clearOptCache();
      st.lastOrderRes = { day: S.tick, kind, who, ...res };
      if (st.dayBase && st.dayBase.day === S.tick) {
        if (kind === 'helpField') st.dayBase.hadHelp = true;
        if (kind === 'resumeWood') st.dayBase.hadTurnBack = true;
      }
      st.hoverBack = false;
      st.skipUntil = null;
      if (kind === 'helpField') {
        const target = S._a.get(who);
        const untilTxt = Number.isFinite(res.until) ? ` до ${fmtMin(res.until)}` : '';
        st.feedback = target ? `Идёте подсобить ${target.name}${untilTxt}` : `Идёте на общее поле${untilTxt}`;
        st.inspectId = null;
      } else if (kind === 'helpBuild') {
        st.feedback = `На стройке к ${fmtMin(res.arrive)} · обратно к своему делу в ${fmtMin(res.back)}`;
        clearMapPicks();
      } else if (kind === 'resumeWood') {
        const arrTxt = Number.isFinite(res.back ?? res.arrive) ? ` (в лесу к ${fmtMin(res.back ?? res.arrive)})` : '';
        st.feedback = `Сворачиваете обратно в лес${arrTxt}`;
      }
      st.feedbackAt = performance.now();
      if (typeof GUIDE !== 'undefined') {
        GUIDE.toast = st.feedback;
        GUIDE.toastAt = S.tick;
      }
      // Reset forecast and rebuild plans from engine SIM.prepareDay; preserve current pause & pace (СХ.1/СХ.2)!
      if (typeof refreshDailyPlan === 'function') refreshDailyPlan();
      if (typeof CAMP_HUD !== 'undefined' && CAMP_HUD.update) CAMP_HUD.update(true);
    } else {
      st.feedback = (res && res.why) || 'Сейчас так сделать нельзя.';
      st.feedbackAt = performance.now();
    }

    scanCandidates(true);
    updateInspectPop(true);
    updateDayBar(true);
    if (typeof card === 'function' && sel != null) card();
    return res;
  }

  async function issueWoodOrder(x, y) {
    if (!S || !heroOn() || st.busy) return null;
    if (!hasContract()) {
      st.feedback = 'Ждёт подключения С1.5 (PR #205) в движке';
      st.feedbackAt = performance.now();
      updateInspectPop(true);
      updateDayBar(true);
      return null;
    }
    const min = workQueryMinute();
    if (!dayWatch && S.minute < min) S.minute = min;
    const cmd = { day: S.tick, minute: min, kind: 'cutWood', x, y };

    st.busy = true;
    st.feedback = '';
    updateInspectPop(true);
    updateDayBar(true);

    let res = null;
    try {
      res = await mainRunner.orderDayWork(cmd, min);
    } catch (e) {
      res = { ok: false, why: 'Не удалось передать приказ в симуляцию.' };
    }
    st.busy = false;

    if (res && res.ok) {
      clearOptCache();
      st.lastOrderRes = { day: S.tick, kind: 'cutWood', x, y, ...res };
      if (st.dayBase && st.dayBase.day === S.tick) st.dayBase.hadCutWood = true;
      st.forestPick = null;
      st.inspectId = null;
      st.hoverBack = false;
      st.skipUntil = null;
      const arrTxt = Number.isFinite(res.arrive) ? ` · начало в ${fmtMin(res.arrive)}` : '';
      const backTxt = Number.isFinite(res.back) ? ` · доставка к ${fmtMin(res.back)}` : '';
      st.feedback = `Рубите выбранный лес${arrTxt}${backTxt}`;
      st.feedbackAt = performance.now();
      if (typeof GUIDE !== 'undefined') {
        GUIDE.toast = st.feedback;
        GUIDE.toastAt = S.tick;
      }
      // Reset forecast and rebuild plans from engine SIM.prepareDay; preserve current pause & pace (СХ.1/СХ.2)!
      if (typeof refreshDailyPlan === 'function') refreshDailyPlan();
      if (typeof CAMP_HUD !== 'undefined' && CAMP_HUD.update) CAMP_HUD.update(true);
    } else {
      st.feedback = (res && res.why) || 'Сейчас здесь рубить нельзя.';
      st.feedbackAt = performance.now();
    }

    scanCandidates(true);
    updateInspectPop(true);
    updateLead(true);
    updateDayBar(true);
    if (typeof card === 'function' && sel != null) card();
    return res;
  }

  async function issueFishOrder(spotId) {
    if (!S || !heroOn() || st.busy || !hasContract()) return null;
    const min = workQueryMinute();
    if (!dayWatch && S.minute < min) S.minute = min;
    const cmd = { day: S.tick, minute: min, kind: 'fishRiver', spot: spotId };
    st.busy = true;
    st.feedback = '';
    updateInspectPop(true);
    updateDayBar(true);

    let res = null;
    try {
      res = await mainRunner.orderDayWork(cmd, min);
    } catch (e) {
      res = { ok: false, why: 'Не удалось передать приказ в симуляцию.' };
    }
    st.busy = false;

    if (res && res.ok) {
      clearOptCache();
      st.lastOrderRes = { day: S.tick, kind: 'fishRiver', spot: res.spot || { id: spotId }, ...res };
      if (st.dayBase && st.dayBase.day === S.tick) st.dayBase.hadFish = true;
      clearMapPicks();
      st.hoverBack = false;
      st.skipUntil = null;
      const arrTxt = Number.isFinite(res.arrive) ? ` · у воды в ${fmtMin(res.arrive)}` : '';
      const backTxt = Number.isFinite(res.back) ? ` · дома к ${fmtMin(res.back)}` : '';
      st.feedback = `Идёте на реку${res.craft ? ' (сперва сладите удочку)' : ''}${arrTxt}${backTxt}`;
      st.feedbackAt = performance.now();
      if (typeof GUIDE !== 'undefined') {
        GUIDE.toast = st.feedback;
        GUIDE.toastAt = S.tick;
      }
      if (typeof refreshDailyPlan === 'function') refreshDailyPlan();
      if (typeof CAMP_HUD !== 'undefined' && CAMP_HUD.update) CAMP_HUD.update(true);
    } else {
      st.feedback = (res && res.why) || 'Сейчас здесь рыбачить нельзя.';
      st.feedbackAt = performance.now();
    }

    scanCandidates(true);
    updateInspectPop(true);
    updateLead(true);
    updateDayBar(true);
    if (typeof card === 'function' && sel != null) card();
    return res;
  }

  /* ----- 5. Active preview state (hover or inspect on map, forest pick, or hover turn-back) ----- */
  function currentPreview() {
    if (!mapActionsActive()) return null;
    const h = heroA();
    if (!h) return null;
    const from = personPos(h.id);
    if (!from) return null;
    const nowMin = workQueryMinute();

    // 0. Selected forest spot for cutWood preview (shows real walk + delivery segments)
    if (st.forestPick) {
      const opt = queryWoodOption(st.forestPick.x, st.forestPick.y, nowMin);
      const spot = (opt && opt.spot) || st.forestPick;
      const segs = opt && Array.isArray(opt.segments) ? opt.segments : null;
      const walkSeg = segs && segs.find(s => s.kind === 'walk');
      const delivSeg = segs && segs.find(s => s.kind === 'delivery');
      return {
        kind: 'cutWood',
        from,
        to: spot,
        spot,
        opt: { ...(opt || {}), route: walkSeg?.route || null },
        deliveryRoute: delivSeg?.route || null,
        woodPos: null,
        color: opt && !opt.ok ? 0x8a7d6a : 0xd49434,
        cssColor: opt && !opt.ok ? '#8a7d6a' : '#c98628',
        nowMin
      };
    }

    // 0b. Л7а: Selected river fishing spot preview (real walk/craftRod + carryFish segments)
    if (st.fishPick) {
      const opt = queryFishOption(st.fishPick.id, nowMin);
      const spot = (opt && opt.spot) || st.fishPick;
      const segs = opt && Array.isArray(opt.segments) ? opt.segments : null;
      const outPts = [];
      if (segs) {
        for (const sg of segs) {
          if (sg.kind === 'walk' && sg.route?.points?.length) {
            for (const pt of sg.route.points) outPts.push(pt);
          }
        }
      }
      const retSeg = segs && segs.find(s => s.kind === 'carryFish');
      return {
        kind: 'fishRiver',
        from,
        to: spot,
        spot,
        opt: { ...(opt || {}), route: outPts.length >= 2 ? { points: outPts } : null },
        deliveryRoute: retSeg?.route || null,
        woodPos: null,
        color: opt && !opt.ok ? 0x8a7d6a : 0x3b8ba6,
        cssColor: opt && !opt.ok ? '#8a7d6a' : '#327d96',
        nowMin
      };
    }

    // 0c. С1.1: Selected active construction site preview (real helpBuild route)
    if (st.sitePick) {
      const g = S._g && S._g.get(st.sitePick.gid);
      const site = g && g.site && g.site.id === st.sitePick.siteId ? g.site : null;
      if (site) {
        const { opt } = findSiteBuilder(g, nowMin);
        const segs = opt && Array.isArray(opt.segments) ? opt.segments : null;
        const walkSeg = segs && segs.find(s => s.kind === 'walk');
        const backSeg = segs && segs.length > 1 && segs[segs.length - 1].kind === 'walk' ? segs[segs.length - 1] : null;
        const spot = { x: site.x, y: site.y };
        return {
          kind: 'helpBuild',
          from,
          to: spot,
          spot,
          opt: { ...(opt || {}), route: walkSeg?.route || null },
          deliveryRoute: backSeg && backSeg !== walkSeg ? backSeg.route : null,
          woodPos: null,
          color: opt && !opt.ok ? 0x8a7d6a : 0xc88d2c,
          cssColor: opt && !opt.ok ? '#8a7d6a' : '#b67c22',
          nowMin
        };
      }
    }

    // 0d. КМ11.3: Selected unexplored mystery preview (dashed expedition line)
    if (st.mysteryPick && typeof SIM.findNear === 'function') {
      const mx = SIM.findNear(S, 999).find(z => z.key === st.mysteryPick);
      if (mx) {
        const spot = { x: mx.x, y: mx.y };
        return {
          kind: 'mystery',
          from,
          to: spot,
          spot,
          opt: { ok: !!mx.can },
          deliveryRoute: null,
          woodPos: null,
          color: mx.can ? 0xb88432 : 0x8a7d6a,
          cssColor: mx.can ? '#9a6a1e' : '#8a7d6a',
          nowMin
        };
      }
    }

    // 1. Hovering "turn back to woods"
    if (st.hoverBack) {
      const opt = queryOption('resumeWood', null, nowMin);
      const woodPos = (opt && opt.woodPos) || heroWoodSpot();
      if (woodPos) {
        return {
          kind: 'resumeWood',
          from,
          to: woodPos,
          opt,
          woodPos,
          color: 0xb8523d,
          cssColor: '#b8523d',
          nowMin
        };
      }
    }

    // 2. Hovering or inspecting a neighbor on the map
    const targetId = st.hoverId != null ? st.hoverId : st.inspectId;
    if (targetId != null) {
      const cand = findCandidate(targetId);
      if (cand && (cand.opt || cand.isSiteWorker)) {
        const opt = hasContract() ? queryOption('helpField', targetId, nowMin) : null;
        const to = (opt && opt.targetPos) || personPos(targetId);
        if (to) {
          return {
            kind: 'helpField',
            who: cand.a,
            from,
            to,
            opt,
            woodPos: (opt && opt.woodPos) || heroWoodSpot(),
            color: opt && !opt.ok ? 0x8a7d6a : 0xd49434,
            cssColor: opt && !opt.ok ? '#8a7d6a' : '#c98628',
            nowMin
          };
        }
      }
    }

    // 3. Active order already running today: draw the actual engine workSegments route
    const tm = activeTiming();
    if (tm && tm.kind === 'helpField' && tm.who != null) {
      const endLim = tm.back ?? tm.until ?? Infinity;
      if (nowMin <= endLim) {
        const goingBack = tm.until != null && nowMin >= tm.until;
        const to = goingBack ? heroWoodSpot() : personPos(tm.who);
        const route = goingBack ? tm.routeBack : tm.routeOut;
        if (to && Math.hypot(to.x - from.x, to.y - from.y) > 4) {
          return {
            kind: 'activeHelp',
            who: S._a.get(tm.who),
            from,
            to,
            opt: { ...tm, route },
            woodPos: null,
            color: goingBack ? 0xb87638 : 0x6f8b52,
            cssColor: goingBack ? '#b87638' : '#6f8b52',
            nowMin
          };
        }
      }
    } else if (tm && tm.kind === 'resumeWood' && tm.back != null && nowMin <= tm.back) {
      const to = heroWoodSpot();
      if (to && Math.hypot(to.x - from.x, to.y - from.y) > 4) {
        return {
          kind: 'activeHelp',
          who: null,
          from,
          to,
          opt: { ...tm, route: tm.routeBack },
          woodPos: null,
          color: 0xb8523d,
          cssColor: '#b8523d',
          nowMin
        };
      }
    } else if (tm && tm.kind === 'cutWood') {
      const endLim = tm.homeAt ?? tm.back ?? tm.until ?? Infinity;
      if (nowMin <= endLim) {
        const walkingOut = tm.arrive != null && nowMin < tm.arrive;
        const delivering = tm.until != null && tm.back != null && nowMin >= tm.until && nowMin < tm.back;
        const goingHome = tm.back != null && nowMin >= tm.back;
        const mainRoute = walkingOut ? tm.routeOut : (delivering ? tm.routeDelivery : (goingHome ? tm.routeHome : null));
        const mainTo = mainRoute && mainRoute.points && mainRoute.points.length
          ? mainRoute.points[mainRoute.points.length - 1]
          : (tm.spot || from);
        return {
          kind: 'activeCutWood',
          from,
          to: mainTo,
          spot: tm.spot,
          opt: { ...tm, route: mainRoute },
          deliveryRoute: walkingOut || (tm.until != null && nowMin < tm.until) ? tm.routeDelivery : null,
          woodPos: null,
          color: delivering ? 0xa8652c : (walkingOut ? 0x5d8446 : 0x7a6850),
          cssColor: delivering ? '#a8652c' : (walkingOut ? '#5d8446' : '#7a6850'),
          nowMin
        };
      }
    } else if (tm && tm.kind === 'fishRiver') {
      const endLim = tm.back ?? tm.until ?? Infinity;
      if (nowMin <= endLim) {
        const walkingOut = tm.arrive != null && nowMin < tm.arrive;
        const carrying = tm.until != null && tm.back != null && nowMin >= tm.until && nowMin <= tm.back;
        const mainRoute = walkingOut ? tm.routeOut : (carrying ? tm.routeDelivery : null);
        const mainTo = mainRoute && mainRoute.points && mainRoute.points.length
          ? mainRoute.points[mainRoute.points.length - 1]
          : (tm.spot || from);
        return {
          kind: 'activeFishRiver',
          from,
          to: mainTo,
          spot: tm.spot,
          opt: { ...tm, route: mainRoute },
          deliveryRoute: walkingOut || (tm.until != null && nowMin < tm.until) ? tm.routeDelivery : null,
          woodPos: null,
          color: carrying ? 0x5b95aa : 0x3b8ba6,
          cssColor: carrying ? '#4e889d' : '#327d96',
          nowMin
        };
      }
    } else if (tm && tm.kind === 'helpBuild') {
      const endLim = tm.back ?? tm.until ?? Infinity;
      if (nowMin <= endLim) {
        const goingBack = tm.until != null && nowMin >= tm.until;
        const mainRoute = goingBack ? tm.routeBack : tm.routeOut;
        const mainTo = mainRoute && mainRoute.points && mainRoute.points.length
          ? mainRoute.points[mainRoute.points.length - 1]
          : from;
        return {
          kind: 'activeHelp',
          from,
          to: mainTo,
          opt: { ...tm, route: mainRoute },
          woodPos: null,
          color: goingBack ? 0xb87638 : 0xc88d2c,
          cssColor: goingBack ? '#b87638' : '#b67c22',
          nowMin
        };
      }
    }
    return null;
  }

  /* ----- 6. 3D path preview (InstancedMesh dashes, 1 draw call) & translucent woodpile loss ----- */
  const PATH_DASHES = 22;

  function ensure3DObjects() {
    if (!V3 || !V3.scene || typeof THREE === 'undefined') return false;
    if (st.lastSceneRef !== V3.scene) {
      st.pathMesh = null;
      st.pathMat = null;
      st.delivMesh = null;
      st.delivMat = null;
      st.woodGhost = null;
      st.woodRing = null;
      st.heroRing = null;
      st.siteRing = null;
      st.forestRing = null;
      st.lastSceneRef = V3.scene;
    }
    if (!st.pathMesh) {
      const geo = new THREE.PlaneGeometry(1.75, 3.4);
      geo.rotateX(-Math.PI / 2);
      st.pathMat = new THREE.MeshBasicMaterial({
        color: 0xe6a83c,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      st.pathMesh = new THREE.InstancedMesh(geo, st.pathMat, PATH_DASHES);
      st.pathMesh.renderOrder = 8;
      st.pathMesh.visible = false;
      st.pathMesh.frustumCulled = false;
      V3.scene.add(st.pathMesh);
    }
    if (!st.delivMesh) {
      const geo = new THREE.PlaneGeometry(1.55, 3.0);
      geo.rotateX(-Math.PI / 2);
      st.delivMat = new THREE.MeshBasicMaterial({
        color: 0xa8652c,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      st.delivMesh = new THREE.InstancedMesh(geo, st.delivMat, PATH_DASHES);
      st.delivMesh.renderOrder = 8;
      st.delivMesh.visible = false;
      st.delivMesh.frustumCulled = false;
      V3.scene.add(st.delivMesh);
    }
    if (!st.woodGhost) {
      // Translucent "un-chopped woodpile slice" + subtle ground ring at hero's chopping spot
      const grp = new THREE.Group();
      const logGeo = new THREE.BoxGeometry(3.6, 1.45, 2.3);
      const logMat = new THREE.MeshBasicMaterial({
        color: 0xc85838,
        transparent: true,
        opacity: 0.48,
        depthWrite: false
      });
      const block = new THREE.Mesh(logGeo, logMat);
      block.position.y = 1.65;
      grp.add(block);
      const ringGeo = new THREE.RingGeometry(2.7, 3.5, 28);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xe6a83c,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      st.woodRing = new THREE.Mesh(ringGeo, ringMat);
      st.woodRing.position.y = 0.28;
      grp.add(st.woodRing);
      grp.visible = false;
      grp.renderOrder = 7;
      V3.scene.add(grp);
      st.woodGhost = grp;
    }
    if (!st.heroRing) {
      const geo = new THREE.RingGeometry(2.1, 2.85, 28);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe6ad3e,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      st.heroRing = new THREE.Mesh(geo, mat);
      st.heroRing.renderOrder = 6;
      st.heroRing.visible = false;
      V3.scene.add(st.heroRing);
    }
    if (!st.siteRing) {
      const geo = new THREE.RingGeometry(5.4, 6.4, 36);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        color: 0x769a4e,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      st.siteRing = new THREE.Mesh(geo, mat);
      st.siteRing.renderOrder = 6;
      st.siteRing.visible = false;
      V3.scene.add(st.siteRing);
    }
    if (!st.forestRing) {
      const geo = new THREE.RingGeometry(4.0, 5.1, 32);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        color: 0x4e863e,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      st.forestRing = new THREE.Mesh(geo, mat);
      st.forestRing.renderOrder = 7;
      st.forestRing.visible = false;
      V3.scene.add(st.forestRing);
    }
    return true;
  }

  function fillDashMesh(mesh, mat, pts, hexColor, opacity) {
    if (!mesh || !pts || pts.length < 2) {
      if (mesh) mesh.visible = false;
      return;
    }
    const totalLen = pts.reduce((acc, p, i) => i ? acc + Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) : 0, 0);
    if (totalLen < 2.5) { mesh.visible = false; return; }
    const dashCount = Math.max(2, Math.min(PATH_DASHES, Math.floor(totalLen / 5.5)));
    const dummy = V3.dummy || new THREE.Object3D();
    let placed = 0;
    for (let i = 0; i < dashCount; i++) {
      const f = (i + 0.5) / dashCount;
      const targetD = f * totalLen;
      let acc = 0, px = pts[0].x, py = pts[0].y, yaw = 0;
      for (let j = 1; j < pts.length; j++) {
        const seg = Math.hypot(pts[j].x - pts[j - 1].x, pts[j].y - pts[j - 1].y);
        if (acc + seg >= targetD || j === pts.length - 1) {
          const u = seg > 1e-4 ? Math.max(0, Math.min(1, (targetD - acc) / seg)) : 0;
          px = pts[j - 1].x + (pts[j].x - pts[j - 1].x) * u;
          py = pts[j - 1].y + (pts[j].y - pts[j - 1].y) * u;
          yaw = Math.atan2(pts[j].x - pts[j - 1].x, pts[j].y - pts[j - 1].y);
          break;
        }
        acc += seg;
      }
      dummy.position.set(px, gh(px, py) + 0.55, py);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(placed++, dummy.matrix);
    }
    mesh.count = placed;
    mesh.instanceMatrix.needsUpdate = true;
    mat.color.setHex(hexColor);
    mat.opacity = opacity;
    mesh.visible = placed > 0;
  }

  function sampleRoutePoints(pv) {
    const raw = pv.opt && pv.opt.route && Array.isArray(pv.opt.route.points) && pv.opt.route.points.length >= 2
      ? pv.opt.route.points
      : null;
    if (raw) return raw;
    const steps = PATH_DASHES + 2;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      pts.push({
        x: pv.from.x + (pv.to.x - pv.from.x) * t,
        y: pv.from.y + (pv.to.y - pv.from.y) * t
      });
    }
    return pts;
  }

  function render3D(W0, now) {
    if (!ensure3DObjects()) return;
    if (st.pendingCam && V3.on && V3.ready && V3.ctl && typeof fly3D === 'function') {
      const c = st.pendingCam;
      st.pendingCam = null;
      if (typeof stopVillageOrbit === 'function') stopVillageOrbit();
      fly3D(c.x, c.y, true, c.dist);
    }
    const activeLive = !!(mapActionsActive() && V3.on && V3.ready);
    const h = activeLive && dayWatch ? heroA() : null;
    const hPos = h ? personPos(h.id) : null;
    if (st.heroRing) {
      st.heroRing.visible = !!hPos;
      if (hPos) st.heroRing.position.set(hPos.x, gh(hPos.x, hPos.y) + 0.34, hPos.y);
    }
    if (st.siteRing) {
      const site = activeLive && dayWatch ? heroRoofStats().site : null;
      st.siteRing.visible = !!site;
      if (site) st.siteRing.position.set(site.x, gh(site.x, site.y) + 0.32, site.y);
    }

    const pv = currentPreview();
    if (!pv || !V3.on || !V3.ready) {
      st.pathMesh.visible = false;
      if (st.delivMesh) st.delivMesh.visible = false;
      if (st.forestRing) st.forestRing.visible = false;
      st.woodGhost.visible = false;
      updatePins(null);
      return;
    }

    const showMainPts = pv.kind === 'activeCutWood' && !(pv.opt && pv.opt.route && pv.opt.route.points?.length >= 2)
      ? null
      : sampleRoutePoints(pv);
    fillDashMesh(st.pathMesh, st.pathMat, showMainPts, pv.color, pv.kind === 'activeHelp' || pv.kind === 'activeCutWood' ? 0.72 : 0.92);

    const delivPts = pv.deliveryRoute && Array.isArray(pv.deliveryRoute.points) && pv.deliveryRoute.points.length >= 2
      ? pv.deliveryRoute.points : null;
    const delivCol = (pv.kind === 'fishRiver' || pv.kind === 'activeFishRiver') ? 0x5b95aa : 0xa8652c;
    fillDashMesh(st.delivMesh, st.delivMat, delivPts, delivCol, pv.kind === 'cutWood' || pv.kind === 'fishRiver' ? 0.82 : 0.56);

    if (st.forestRing) {
      const ringKinds = pv.kind === 'cutWood' || pv.kind === 'activeCutWood' || pv.kind === 'fishRiver' || pv.kind === 'activeFishRiver' || pv.kind === 'helpBuild' || pv.kind === 'mystery';
      const fSpot = ringKinds && pv.spot ? pv.spot : null;
      st.forestRing.visible = !!fSpot;
      if (fSpot) {
        st.forestRing.position.set(fSpot.x, Math.max(WATER_Y + 0.15, gh(fSpot.x, fSpot.y)) + 0.36, fSpot.y);
        const rHex = (pv.opt && pv.opt.ok === false) ? 0x8a7d6a
          : (pv.kind === 'fishRiver' || pv.kind === 'activeFishRiver') ? 0x3b8ba6
          : (pv.kind === 'helpBuild' || pv.kind === 'mystery') ? 0xc88d2c
          : 0x4e863e;
        st.forestRing.material.color.setHex(rHex);
      }
    }

    // Show translucent woodpile slice at hero's wood spot when previewing leaving the woods
    const showWoodLoss = pv.kind === 'helpField' && (!pv.opt || pv.opt.ok) && pv.woodPos;
    if (showWoodLoss) {
      const wy = gh(pv.woodPos.x, pv.woodPos.y);
      const pulse = reduce ? 1 : 0.92 + 0.08 * Math.sin(now * 0.005);
      st.woodGhost.position.set(pv.woodPos.x, wy, pv.woodPos.y);
      st.woodGhost.scale.set(1, pulse, 1);
      st.woodGhost.visible = true;
    } else {
      st.woodGhost.visible = false;
    }

    updatePins(pv);
  }

  /* ----- 6b. СХ.2-3D: Growing 3D/2D timber stack beside the hero's shelter/yard (+0 draw calls) ----- */
  function heroLogPilePos(W0) {
    const w = W0 || S;
    if (!w || !w.hero || w.hero.dead) return null;
    const h = w._a && w._a.get(w.hero.id);
    if (!h || h.house) return null;
    const logs = w.hero.logs || 0;
    const isRoof = h.htask === 'roof' || w.hero.task === 'roof' || w.hero.task?.k === 'roof';
    if (logs < 0.01 && !isRoof) return null;
    const g = h.group != null && w._g && w._g.get(h.group);
    if (!g || !g.home) return null;

    const ck = `${w.seed}:${h.id}:${g.id}:${h.shelter ?? h.shel ?? ''}`;
    if (st.pileCache && st.pileCache.key === ck) return st.pileCache.pos;

    let ax = g.home.x, ay = g.home.y, ang = 0.4;
    const shId = h.shelter ?? h.shel;
    const sh = (g.shelters || []).find(s => s && (s.id === shId || s.head === h.id || (s.people || []).includes(h.id)));
    if (sh && Number.isFinite(sh.x) && Number.isFinite(sh.y)) {
      ang = Number.isFinite(sh.angle) ? sh.angle : 0;
      ax = sh.x + Math.cos(ang + Math.PI * 0.5) * 7.4;
      ay = sh.y + Math.sin(ang + Math.PI * 0.5) * 7.4;
    } else {
      ax = g.home.x + 8.5;
      ay = g.home.y + 6.5;
    }
    // Keep pile on dry land
    if (typeof gh === 'function' && typeof WATER_Y !== 'undefined' && gh(ax, ay) < WATER_Y + 0.5) {
      ax = g.home.x - 7.5;
      ay = g.home.y - 5.5;
    }
    const pos = { x: ax, y: ay, angle: ang };
    st.pileCache = { key: ck, pos };
    return pos;
  }

  function appendHeroLogStack3D(W0, cw) {
    if (!V3 || !V3.cargoW || !W0 || !W0.hero || W0.hero.dead) return cw;
    const logs = W0.hero.logs || 0;
    if (logs < 0.01) return cw;
    const pos = heroLogPilePos(W0);
    if (!pos) return cw;
    const rs = heroRoofStats();
    const frac = Math.max(0.08, Math.min(1, logs / Math.max(1, rs.need || 6)));
    // Pyramid of 1..9 timber bundles (4 base + 3 mid + 2 top) reusing V3.cargoW (+0 draw calls!)
    const nBundles = Math.max(1, Math.min(9, Math.ceil(frac * 9)));
    const slots = [
      [-1.55, 0.0, 0.0], [0.0, 0.0, 0.0], [1.55, 0.0, 0.0], [-0.8, 0.0, 1.45],
      [-0.78, 0.95, 0.15], [0.78, 0.95, 0.15], [0.0, 0.95, 1.2],
      [-0.38, 1.85, 0.35], [0.42, 1.85, 0.35]
    ];
    const ca = Math.cos(pos.angle), sa = Math.sin(pos.angle);
    const baseY = typeof gh === 'function' ? gh(pos.x, pos.y) : 0;
    const sc = 1.55;
    const maxCap = V3.cargoW.instanceMatrix ? V3.cargoW.instanceMatrix.count : 600;
    for (let i = 0; i < nBundles && cw < maxCap; i++) {
      const [lx, ly, lz] = slots[i];
      const wx = pos.x + lx * ca - lz * sa;
      const wz = pos.y + lx * sa + lz * ca;
      const wy = Math.max(baseY, typeof gh === 'function' ? gh(wx, wz) : baseY) + 0.55 + ly;
      setInst3(V3.cargoW, cw++, wx, wy, wz, sc, sc, sc, pos.angle + (i % 2 ? 0.04 : -0.04), 0, 0);
    }
    return cw;
  }

  function trackHeroLogDelivery() {
    if (!S || !heroOn()) { st.lastSeenLogs = null; return; }
    const h = heroA();
    const cur = S.hero.logs || 0;
    if (!st.lastSeenLogs || st.lastSeenLogs.seed !== S.seed || st.lastSeenLogs.id !== h.id) {
      st.lastSeenLogs = { seed: S.seed, id: h.id, logs: cur };
      return;
    }
    const diff = cur - st.lastSeenLogs.logs;
    if (diff >= 0.01) {
      const rs = heroRoofStats();
      st.logPulse = { delta: diff, total: cur, need: rs.need || 6, at: performance.now() };
      st.lastSeenLogs.logs = cur;
    } else if (cur < st.lastSeenLogs.logs - 0.1) {
      st.lastSeenLogs.logs = cur;
    }
  }

  function pickNearestForest() {
    if (!S || !heroOn() || !hasContract()) return false;
    const h = heroA();
    const g = h && h.group != null && S._g.get(h.group);
    if (!h || !g || !g.home) return false;
    const min = workQueryMinute();
    const cx = g.home.x, cy = g.home.y;
    let best = null, bestD = Infinity;
    for (let ci = 0; ci < 50; ci++) {
      for (let cj = 0; cj < 50; cj++) {
        const c = cj * 50 + ci;
        if (!(S.ter && S.ter[c] === 'f') && !(Array.isArray(S.forest) && S.forest[c] >= 2)) continue;
        const wx = ci * 20 + 10, wy = cj * 20 + 10;
        const d = Math.hypot(wx - cx, wy - cy);
        if (d > 220 || d >= bestD) continue;
        const opt = queryWoodOption(wx, wy, min);
        if (opt && opt.ok) { best = { x: opt.spot?.x ?? wx, y: opt.spot?.y ?? wy }; bestD = d; }
      }
    }
    if (!best) return false;
    st.forestEverPicked = true;
    const mx = (cx + best.x) * 0.5, my = (cy + best.y) * 0.5;
    if (V3 && V3.on && V3.ready && typeof fly3D === 'function') {
      fly3D(mx, my, false, Math.max(210, Math.min(340, bestD * 2.1)));
    } else if (typeof vt !== 'undefined') {
      vt = { x: mx, y: my, z: 2.4 };
    }
    return onForestClick(best.x, best.y, true);
  }

  function draw2D(ctx2, px) {
    // 2D hero timber stack beside shelter/yard
    const pilePos = heroLogPilePos(S);
    if (pilePos && (S.hero?.logs || 0) >= 0.01) {
      const rs = heroRoofStats();
      const cnt = Math.max(1, Math.min(6, Math.ceil(((S.hero.logs || 0) / Math.max(1, rs.need || 6)) * 6)));
      ctx2.save();
      ctx2.translate(pilePos.x, pilePos.y);
      ctx2.rotate(pilePos.angle);
      ctx2.fillStyle = '#8b5a2b';
      ctx2.strokeStyle = '#3c2510';
      ctx2.lineWidth = px(0.9);
      for (let i = 0; i < cnt; i++) {
        const bx = (i % 3 - 1) * px(3.2), by = -Math.floor(i / 3) * px(2.4);
        ctx2.fillRect(bx - px(1.4), by - px(1.0), px(2.8), px(2.0));
        ctx2.strokeRect(bx - px(1.4), by - px(1.0), px(2.8), px(2.0));
      }
      ctx2.restore();
    }
    const pv = currentPreview();
    if (!pv) { updatePins(null); return; }
    ctx2.save();
    const drawPts = (pts, col, wMul, dash) => {
      if (!pts || pts.length < 2) return;
      ctx2.strokeStyle = col;
      ctx2.lineWidth = px(wMul);
      ctx2.setLineDash(dash);
      ctx2.beginPath();
      pts.forEach((p, i) => { if (i === 0) ctx2.moveTo(p.x, p.y); else ctx2.lineTo(p.x, p.y); });
      ctx2.stroke();
      ctx2.setLineDash([]);
    };
    const showMainPts = pv.kind === 'activeCutWood' && !(pv.opt && pv.opt.route && pv.opt.route.points?.length >= 2)
      ? null
      : sampleRoutePoints(pv);
    if (showMainPts) {
      drawPts(showMainPts, pv.cssColor, 2.2, [px(5), px(4)]);
      ctx2.fillStyle = pv.cssColor;
      ctx2.beginPath();
      ctx2.arc(pv.to.x, pv.to.y, px(3.8), 0, Math.PI * 2);
      ctx2.fill();
    }
    if (pv.deliveryRoute && Array.isArray(pv.deliveryRoute.points) && pv.deliveryRoute.points.length >= 2) {
      drawPts(pv.deliveryRoute.points, (pv.kind === 'fishRiver' || pv.kind === 'activeFishRiver') ? '#4e889d' : '#a8652c', 2.0, [px(4), px(4)]);
    }
    if ((pv.kind === 'cutWood' || pv.kind === 'activeCutWood' || pv.kind === 'fishRiver' || pv.kind === 'activeFishRiver' || pv.kind === 'helpBuild' || pv.kind === 'mystery') && pv.spot) {
      ctx2.strokeStyle = (pv.opt && pv.opt.ok === false) ? '#8a7d6a'
        : (pv.kind === 'fishRiver' || pv.kind === 'activeFishRiver') ? '#327d96'
        : (pv.kind === 'helpBuild' || pv.kind === 'mystery') ? '#b67c22'
        : '#4a7a3e';
      ctx2.lineWidth = px(1.8);
      ctx2.beginPath();
      ctx2.arc(pv.spot.x, pv.spot.y, px(6.5), 0, Math.PI * 2);
      ctx2.stroke();
    }
    if (pv.kind === 'helpField' && (!pv.opt || pv.opt.ok) && pv.woodPos) {
      ctx2.fillStyle = 'rgba(200,88,56,0.34)';
      ctx2.strokeStyle = '#c85838';
      ctx2.lineWidth = px(1.4);
      ctx2.beginPath();
      ctx2.arc(pv.woodPos.x, pv.woodPos.y, px(6), 0, Math.PI * 2);
      ctx2.fill();
      ctx2.stroke();
    }
    ctx2.restore();
    updatePins(pv);
  }

  /* ----- 7. Screen-space projection for pins & trail action pop ----- */
  function projectWorld(x, y, zLift) {
    const w = plate.clientWidth, h = plate.clientHeight;
    if (V3 && V3.on && V3.ready && V3.cam) {
      const v = new THREE.Vector3(x, gh(x, y) + (zLift || 6), y).project(V3.cam);
      if (v.z > 1 || Math.abs(v.x) > 1.06 || Math.abs(v.y) > 1.06) return null;
      return { x: (v.x + 1) * 0.5 * w, y: (1 - v.y) * 0.5 * h };
    }
    if (typeof T !== 'undefined' && typeof cv !== 'undefined') {
      const r = cv.getBoundingClientRect();
      const sc = r.width / Math.max(1, cv.width);
      return { x: (x * T.k + T.ox) * sc, y: (y * T.k + T.oy) * sc };
    }
    return null;
  }

  const LIVING_DOING = {
    work: 'На деле',
    wood: 'Рубит лес',
    delivery: 'Несёт брёвна',
    build: 'На стройке',
    water: 'У воды',
    bench: 'Отдыхает',
    inn: 'В корчме',
    meal: 'Обедает',
    lunch: 'На обеде',
    bath: 'У бани',
    kin: 'У родни',
    play: 'Играет',
    yard: 'Во дворе',
    walk: 'В пути'
  };
  const LIVING_NEED = {
    boat: 'нужен лес на лодку',
    roof: 'нужна крыша',
    bread: 'мало хлеба',
    debt: 'в долгах',
    hands: 'не хватает рук',
    grief: 'в трауре',
    feud: 'в ссоре',
    grudge: 'копит обиду'
  };

  function shortVillagerActivity(m, g) {
    if (!m) return '';
    if (typeof neighbourReturnWork === 'function') {
      const ret = neighbourReturnWork(m.id);
      if (ret) return capFirst(ret);
    }
    if (g && g.site && g.site.by === m.id) {
      return g.site.kind === 'field' ? 'Готовит общее поле' : 'На общей стройке';
    }
    if (typeof dailyRoutes !== 'undefined' && dailyRoutes.has(m.id) && typeof SIM.routineDoing === 'function') {
      const plan = dailyRoutes.get(m.id);
      const min = workQueryMinute();
      const doing = SIM.routineDoing(plan, min);
      if (doing && doing !== 'home' && doing !== 'inside' && doing !== 'walk' && doing !== 'work') {
        if (LIVING_DOING[doing]) return LIVING_DOING[doing];
      }
    }
    const jobMap = typeof JOB !== 'undefined' ? JOB : {};
    const j = jobMap[m.job];
    if (j && j !== 'без дела') return capFirst(j);
    if (m.role === 'leader') return 'Правит общиной';
    return 'В деревне';
  }

  function heroLivingSub(h, g, rs) {
    const liveAct = heroActivityLabel();
    if (liveAct) return liveAct;
    const near = nearHere(); if (near) return near.text; // «Соседи»: these days he is with a neighbour
    const isRoof = h.htask === 'roof' || S.hero?.task === 'roof' || S.hero?.task?.k === 'roof';
    if (isRoof) {
      const b = typeof heroRoofWords === 'function' ? heroRoofWords().r?.build : null; // ИВ0: the same stages as the HUD
      return b ? `Ставит избу · ${heroBuildLine(b).replace(/^Своя изба: |^Сруб вашей избы · /, '').replace(/\. Можно сменить дело$/, '')}` : 'Ставит избу';
    }
    if (typeof seasonParts === 'function') {
      const w = seasonParts(h);
      if (w && w.label) {
        return w.label
          .replace(/^Править:\s*/i, 'Правит: ')
          .replace(/^Учитесь у мастера/i, 'Учится у мастера')
          .replace(/^Работаете на общину/i, 'На общину')
          .replace(/^Ставите свою избу/i, 'Ставит избу')
          .replace(/^Пашете своё поле/i, 'Пашет поле')
          .replace(/^Промысел:.*/i, 'На промысле')
          .replace(/^Ходите на посиделки/i, 'На посиделках')
          .replace(/^Помогаете соседям/i, 'Помогает соседям')
          .replace(/^Ходите по дворам.*/i, 'Собирает своих');
      }
    }
    return g && g.home ? '' : g ? (g.led ? 'Ищет место' : 'Ищут берег') : h && h.guide ? 'Водит путников' : 'Без деревни';
  }

  // СХ.4: gather up to 3 notable neighbors around the hero with what they do, KМ10 favor needs, and gathering stance
  function collectLivingNeighbors(h, g, excludeIds) {
    if (!S || !h || !g || !g.home) return [];
    const now = performance.now();
    if (st.villagePinCache && st.villagePinCache.seed === S.seed && st.villagePinCache.tick === S.tick && now - st.villagePinAt < 450) {
      return st.villagePinCache.items.filter(x => !excludeIds.has(x.a.id));
    }
    const favors = typeof SIM.heroFavors === 'function' ? SIM.heroFavors(S) : null;
    const needById = new Map();
    if (favors && Array.isArray(favors.list)) {
      for (const x of favors.list) if (x && x.need) needById.set(x.id, x.need);
    }
    const gath = typeof SIM.heroGathering === 'function' ? SIM.heroGathering(S) : null;
    const sideById = new Map();
    if (gath && Array.isArray(gath.list)) {
      for (const x of gath.list) if (x) sideById.set(x.id, x.side);
    }
    const rival = typeof SIM.heroRival === 'function' ? SIM.heroRival(S) : null;
    const rivalId = rival && !rival.quiet && rival.ch != null ? rival.ch : null;
    const rivalYardById = new Map();
    if (rival && !rival.quiet && rival.you && rival.meet == null && Array.isArray(rival.yards)) {
      for (const y of rival.yards) if (y) rivalYardById.set(y.id, y);
    }
    const pastCueOf = entry => {
      if (!entry) return '';
      if (entry.k === 'promise') return entry.tone === 'bad' ? 'Помнит нарушенное слово' : 'Помнит обещание';
      if (entry.k === 'ryad') return 'С вами в ряду';
      if (entry.k === 'debt') return 'Держит должок';
      if (entry.k === 'favor') return 'Помнит помощь';
      if (entry.k === 'met') return entry.tone === 'bad' ? 'Помнит отказ' : 'Помнит визит';
      return '';
    };
    // ИВ6: the people of the hero's aim and recent deeds stand out on the map; the rest are shown calmer
    const deeds = typeof SIM.deedPeople === 'function' ? SIM.deedPeople(S) : null;
    const linkOf = id => (deeds && deeds.ids && deeds.ids[id]) || null;
    const hp = personPos(h.id) || h;
    const scored = [];
    for (const id of g.members || []) {
      if (id === h.id) continue;
      const m = S._a.get(id);
      if (!m || m.dead || m.age < 15) continue;
      const mp = personPos(m.id);
      if (!mp) continue;
      const dist = Math.hypot(mp.x - hp.x, mp.y - hp.y);
      const need = needById.get(m.id) || null;
      const side = sideById.get(m.id) || null;
      const isAlly = side === 'for' || side === 'follow';
      const isWaver = side === 'waver';
      const isRival = rivalId === m.id;
      const rYard = rivalYardById.get(m.id) || null;
      const visit = typeof SIM.visitView === 'function' ? SIM.visitView(S, m.id) : null;
      const past = typeof SIM.pastView === 'function' ? SIM.pastView(S, m.id) : null;
      const pastCue = past && past.list && past.list.length ? pastCueOf(past.list[0]) : '';
      const prio = (isRival ? (rival.you ? 380 : 210) : 0)
        + (need ? 300 : 0)
        + (rYard && rival.level !== 'far' ? (rYard.thin ? 175 : 115) : 0)
        + (isAlly ? 140 : isWaver ? 90 : 0)
        + (pastCue ? 65 : 0)
        + (m.id === g.leader ? 50 : 0)
        + (linkOf(m.id) === 'aim' ? 260 : linkOf(m.id) ? 160 : 0)
        - dist * 0.5;
      const act = shortVillagerActivity(m, g);
      // Q2: only 2 clear 3D map signals — golden pin (is-wait = «Ждут ответа») vs quiet tag (is-quiet = «Можно сходить») + plain Russian tooltips
      let isWait = false, cls = 'is-villager', sub = act, tip = '';
      if (isRival) {
        isWait = !!(rival.you && (rival.level === 'ready' || rival.level === 'near' || rival.meet != null));
        cls = isWait ? 'is-villager is-wait' : 'is-villager is-quiet';
        sub = rival.you
          ? (rival.meet != null ? 'Собирает людей против вас' : rival.level === 'ready' ? `Готов к перевороту (${rival.n}/${rival.needN})` : rival.level === 'near' ? `Претендент · близко (${rival.n}/${rival.needN})` : `Копает под вас (${rival.n}/${rival.needN})`)
          : 'Претендент на власть';
        tip = `${isWait ? 'Ждут ответа' : 'Можно сходить'}: ${m.name} — ${sub.toLowerCase()}. Нажмите, чтобы открыть карточку`;
      } else if (visit && visit.away) {
        cls = 'is-villager is-quiet';
        sub = capFirst(visit.away);
        tip = `Можно сходить: ${m.name} — ${visit.away}. Нажмите, чтобы открыть карточку`;
      } else if (need) {
        isWait = true;
        cls = 'is-villager is-wait';
        const needTxt = LIVING_NEED[need.k] || (need.text && need.text.length <= 28 ? need.text.toLowerCase() : 'нужна помощь');
        sub = act && act !== 'В деревне' ? `${act} · ${needTxt}` : capFirst(needTxt);
        tip = `Ждут ответа: ${m.name} просит помощи (${needTxt}). Нажмите, чтобы открыть карточку`;
      } else if (rYard && rival.level !== 'far') {
        cls = 'is-villager is-quiet';
        sub = rYard.thin ? `Едва уходит к ${rival.name}` : `За ${rival.name}`;
        tip = `Можно сходить: ${m.name} склоняется к ${rival.name} — можно поговорить или помочь. Нажмите, чтобы открыть карточку`;
      } else if (isAlly) {
        cls = 'is-villager is-quiet';
        sub = act && act !== 'В деревне' ? `За вас · ${act.toLowerCase()}` : 'За вас на сходе';
        tip = `Можно сходить: ${m.name} поддерживает вас на сходе. Нажмите, чтобы открыть карточку`;
      } else if (isWaver) {
        cls = 'is-villager is-quiet';
        sub = act && act !== 'В деревне' ? `Колеблется · ${act.toLowerCase()}` : 'Колеблется';
        tip = `Можно сходить: ${m.name} ещё не определился на сходе — можно поговорить или помочь`;
      } else if (pastCue) {
        cls = 'is-villager is-quiet';
        sub = act && act !== 'В деревне' ? `${pastCue} · ${act.toLowerCase()}` : pastCue;
        tip = `Можно сходить: ${m.name} (${pastCue.toLowerCase()}). Нажмите, чтобы открыть карточку`;
      }
      const link = linkOf(m.id);
      if (link === 'aim') {
        isWait = true;
        cls = 'is-villager is-wait';
        if (!sub || sub === act) sub = act && act !== 'В деревне' ? `По вашей цели · ${act.toLowerCase()}` : 'По вашей цели';
        if (!tip) tip = `Ждут ответа: ${m.name} связан с вашей целью. Нажмите, чтобы открыть карточку`;
      } else if (link) {
        cls = 'is-villager is-quiet';
      } else if (!isWait) {
        cls = 'is-villager is-quiet';
      }
      if (!tip) tip = `Можно сходить: ${m.name}${act ? ` (${act.toLowerCase()})` : ''}. Нажмите, чтобы открыть карточку`;
      scored.push({ a: m, prio, isWait, cls, sub, tip });
    }
    scored.sort((x, y) => y.prio - x.prio || x.a.id - y.a.id);
    const items = scored.slice(0, 8);
    st.villagePinCache = { seed: S.seed, tick: S.tick, items };
    st.villagePinAt = now;
    return items.filter(x => !excludeIds.has(x.a.id));
  }

  let lastPinMs = 0;
  function updatePins(pv) {
    const wrap = $('dayScenePins');
    if (!wrap) return;
    if (!mapActionsActive()) {
      st.shownPinIds.clear();
      if (!wrap.hidden) wrap.hidden = true;
      return;
    }
    const now = performance.now();
    if (now - lastPinMs < 85) return;
    lastPinMs = now;

    // At wide island overview in normal `days` pace, keep the sky clean (no crowded village labels)
    const camDist3d = V3 && V3.on && V3.ready && V3.cam && V3.ctl ? V3.cam.position.distanceTo(V3.ctl.target) : 0;
    const tooFarForLiving = !dayWatch && !st.forestPick && !activeTiming()
      && ((V3 && V3.on && camDist3d > 580) || (!(V3 && V3.on) && typeof view !== 'undefined' && view.z < 1.55));
    if (tooFarForLiving) {
      st.shownPinIds.clear();
      if (!wrap.hidden) wrap.hidden = true;
      return;
    }

    const cands = dayWatch ? scanCandidates(false) : [];
    const tm = activeTiming();
    const h = heroA();
    const g = h && h.group != null && S._g.get(h.group);
    const rs = heroRoofStats();
    const parts = [];
    const shownIds = new Set();
    const placedPins = typeof PIN_LAYOUT !== 'undefined' && PIN_LAYOUT.hudRects ? PIN_LAYOUT.hudRects(6).slice() : [];

    const wPin = plate.clientWidth || window.innerWidth || 1000;
    const hPin = plate.clientHeight || window.innerHeight || 700;
    const isNarrow = wPin <= 760;
    const topSafe = isNarrow ? 144 : 108;
    const botSafe = isNarrow ? 210 : 112;
    const clampX = (x, bw) => {
      const half = Math.min((bw || 180) * 0.5 + 10, wPin * 0.5 - 12);
      return Math.max(half, Math.min(wPin - half, x));
    };
    const tryPlace = (rawX, rawY, labelLen, isHero) => {
      const minY = isHero ? (isNarrow ? 104 : 58) : topSafe;
      const maxY = hPin - (isHero ? (isNarrow ? 168 : 96) : botSafe);
      if (rawY < minY - 24 || rawY > maxY + 24) return null;
      const bw = Math.min(isNarrow ? Math.min(250, wPin - 24) : 260, Math.max(108, labelLen * 6.8 + 32)), bh = 28;
      const cx = clampX(rawX, bw);
      const offsets = isHero ? [0, -32, 32] : [0, -32, 32, -62, 62];
      for (const dy of offsets) {
        const cy = rawY + dy;
        if (cy < minY || cy > maxY) continue;
        const x1 = cx - bw * 0.5, y1 = cy - bh - 4, x2 = cx + bw * 0.5, y2 = cy + 4;
        if (!placedPins.some(r => x1 < r.x2 + 6 && x2 > r.x1 - 6 && y1 < r.y2 + 6 && y2 > r.y1 - 6)) {
          placedPins.push({ x1, y1, x2, y2 });
          return { x: cx, y: cy };
        }
      }
      return null;
    };

    // 0. Clear hero pin ("Вы · Роха") so the player ALWAYS sees where they stand and what they're doing
    if (h) {
      const hp = personPos(h.id);
      const hsp = hp && projectWorld(hp.x, hp.y, headLift3D(9.2));
      if (hsp) {
        const heroSub = heroLivingSub(h, g, rs);
        const hPos = tryPlace(hsp.x, hsp.y, h.name.length + heroSub.length + 5, true);
        if (hPos) {
          shownIds.add(h.id);
          parts.push(`<button type="button" class="ds-pin is-hero" data-ds-hero-pin style="left:${hPos.x.toFixed(0)}px;top:${hPos.y.toFixed(0)}px" title="Вы — ваш герой${heroSub ? ` (${esc(heroSub)})` : ''}. Нажмите, чтобы вернуть камеру к себе">
            <i class="ds-pin-dot"></i><b>Вы · ${esc(h.name)}</b>${heroSub ? `<span>${esc(heroSub)}</span>` : ''}
          </button>`);
        }
      }
    }

    // 1. Pins above eligible field-help neighbors in dayWatch (e.g., Miro on the communal field)
    let neighborShown = 0;
    for (const c of cands.slice(0, 3)) {
      const p = personPos(c.a.id);
      const sp = p && projectWorld(p.x, p.y, headLift3D(8.2));
      if (!sp) continue;
      const isActive = tm && tm.kind === 'helpField' && tm.who === c.a.id;
      const isHot = st.hoverId === c.a.id || st.inspectId === c.a.id;
      const sub = capFirst(neighbourReturnWork(c.a.id)) || (isActive
        ? (tm.until != null ? `До ${fmtMin(tm.until)}` : 'Помогаете')
        : (c.opt && c.opt.ok ? 'Один на поле · подсобить' : 'Один на общем поле'));
      const pos = tryPlace(sp.x, sp.y, c.a.name.length + sub.length + 3, false);
      if (!pos) continue;
      shownIds.add(c.a.id);
      neighborShown++;
      parts.push(`<button type="button" class="ds-pin is-quiet${isActive ? ' is-active' : ''}${isHot ? ' is-hot' : ''}" data-ds-pin="${c.a.id}" style="left:${pos.x.toFixed(0)}px;top:${pos.y.toFixed(0)}px" title="Можно сходить: ${esc(c.a.name)} трудится на общем поле. Нажмите, чтобы подсобить">
        <i class="ds-pin-dot"></i><b>${esc(c.a.name)}</b><span>${esc(sub)}</span>
      </button>`);
    }

    // 2. СХ.4: Up to 3 nearby neighbors showing what they do, KМ10 favor needs (!), and supporters (★)
    if (h && g && g.home && neighborShown < 3 && !st.focusScene) {
      const living = collectLivingNeighbors(h, g, shownIds);
      for (const item of living) {
        if (neighborShown >= 3) break;
        const p = personPos(item.a.id);
        const sp = p && projectWorld(p.x, p.y, headLift3D(7.6));
        if (!sp) continue;
        const pos = tryPlace(sp.x, sp.y, item.a.name.length + item.sub.length + 3, false);
        if (!pos) continue;
        shownIds.add(item.a.id);
        neighborShown++;
        const markHtml = item.isWait
          ? '<i class="ds-pin-badge is-gold" aria-hidden="true">✦</i>'
          : '<i class="ds-pin-dot" aria-hidden="true"></i>';
        parts.push(`<button type="button" class="ds-pin ${item.cls}" data-ds-villager="${item.a.id}" style="left:${pos.x.toFixed(0)}px;top:${pos.y.toFixed(0)}px" title="${esc(item.tip)}">
          ${markHtml}<b>${esc(item.a.name)}</b><span>${esc(item.sub)}</span>
        </button>`);
      }
    }

    // 3. Translucent woodpile caption, active woodcut badge, or growing hero log stack badge (СХ.2-3D)
    trackHeroLogDelivery();
    if (pv && pv.kind === 'helpField' && (!pv.opt || pv.opt.ok) && pv.woodPos) {
      const sp = projectWorld(pv.woodPos.x, pv.woodPos.y, 4.5);
      if (sp) {
        const lossTxt = pv.opt && Number.isFinite(pv.opt.lost) && pv.opt.lost > 0
          ? `Без рубки ${fmtDur(pv.opt.lost)}`
          : 'Меньше леса за сегодня';
        parts.push(`<div class="ds-wood-tag" style="left:${sp.x.toFixed(0)}px;top:${sp.y.toFixed(0)}px">${esc(lossTxt)}</div>`);
      }
    } else if (pv && pv.kind === 'activeCutWood' && pv.spot && !st.forestPick && (pv.opt?.until == null || workQueryMinute() < pv.opt.until)) {
      const sp = projectWorld(pv.spot.x, pv.spot.y, 4.6);
      if (sp) {
        const tagTxt = pv.opt && Number.isFinite(pv.opt.until) ? `Выбранный лес · до ${fmtMin(pv.opt.until)}` : 'Выбранный лес';
        parts.push(`<div class="ds-wood-tag is-forest" style="left:${clampX(sp.x).toFixed(0)}px;top:${sp.y.toFixed(0)}px" title="Выбранная вами лесосека на сегодня">${esc(tagTxt)}</div>`);
      }
    }
    // Floating timber stack label / fresh delivery pulse beside hero's shelter
    const pilePos = heroLogPilePos(S);
    if (pilePos && (S.hero?.logs || 0) >= 0.01 && !st.focusScene) {
      const psp = projectWorld(pilePos.x, pilePos.y, 4.4);
      if (psp && psp.y >= topSafe && psp.y <= hPin - botSafe) {
        const fresh = st.logPulse && (performance.now() - st.logPulse.at < 4500);
        const needN = rs.need || 6;
        const totStr = fmtNum(S.hero.logs, S.hero.logs < 0.1 ? 2 : 1);
        const delStr = fresh ? fmtNum(st.logPulse.delta, st.logPulse.delta < 0.1 ? 2 : 1) : '';
        const lbl = fresh
          ? `+${delStr} воза · Изба ${totStr}/${needN}`
          : `Брёвна на избу · ${S.hero.logs >= needN ? 'хватает' : `${totStr}/${needN}`}`;
        const px = clampX(psp.x, lbl.length * 6.5 + 24);
        let py = psp.y;
        const hit = y => placedPins.some(r => px + 76 > r.x1 && px - 76 < r.x2 && y - 24 < r.y2 + 4 && y > r.y1 - 4);
        if (hit(py)) {
          if (!hit(py + 28) && py + 28 <= hPin - botSafe) py += 28;
          else if (!hit(py - 28) && py - 28 >= topSafe) py -= 28;
        }
        parts.push(`<div class="ds-wood-tag is-pile${fresh ? ' is-pulse' : ''}" style="left:${px.toFixed(0)}px;top:${py.toFixed(0)}px" title="Ваш запас брёвен на собственную избу: ${esc(totStr)} из ${needN} возов">${esc(lbl)}</div>`);
      }
    }

    // Р5: Parchment «Ваш двор» ribbon with brass key above the hero's own house (concept-v2/01-explore-clean.jpg)
    if (h && h.house && !h.lodger && g && !st.focusScene && camDist3d < 440) {
      const hh = (g.houses || []).find(x => x && x.id === h.house && !x.ruined);
      if (hh) {
        const ysp = projectWorld(hh.x, hh.y, 13.8);
        const me = shownIds.has(h.id) && placedPins[0]; // the hero is at home: his own pin says it
        const home = me && Math.abs(ysp?.x - (me.x1 + me.x2) / 2) < 95 && ysp.y > me.y1 - 24 && ysp.y < me.y2 + 40;
        if (ysp && !home && ysp.y >= topSafe && ysp.y <= hPin - botSafe) {
          const yx = clampX(ysp.x, 118);
          let yy = ysp.y;
          const hitY = y => placedPins.some(r => yx + 62 > r.x1 && yx - 62 < r.x2 && y - 28 < r.y2 + 4 && y > r.y1 - 4);
          if (hitY(yy)) {
            if (!hitY(yy - 30) && yy - 30 >= topSafe) yy -= 30;
            else if (!hitY(yy + 30) && yy + 30 <= hPin - botSafe) yy += 30;
          }
          parts.push(`<button type="button" class="ds-yard-tag" data-ds-hero-house="${g.id}:${hh.id}" style="left:${yx.toFixed(0)}px;top:${yy.toFixed(0)}px" title="Ваш двор — открыть карточку избы">
            <i class="ds-yard-key"><svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true"><circle cx="5.5" cy="6.5" r="3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8 8.6L13.5 14M11 11.5l1.6-1.6M12.2 12.7l1.5-1.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></i><span>Ваш двор</span>
          </button>`);
        }
      }
    }

    st.shownPinIds = shownIds;
    wrap.hidden = parts.length === 0;
    wrap.innerHTML = parts.join('');
    if (typeof PIN_LAYOUT !== 'undefined' && PIN_LAYOUT.resolve) PIN_LAYOUT.resolve(true);

    // Keep the inspect pop anchored nicely near the inspected neighbor or forest spot
    positionInspectPop();
  }

  function positionInspectPop() {
    const pop = $('dayScenePop');
    if (!pop || pop.hidden || (st.inspectId == null && !st.forestPick && !st.fishPick && !st.sitePick && !st.mysteryPick)) return;
    if (typeof hideHoverTip3D === 'function') hideHoverTip3D();
    if (window.innerWidth <= 760) {
      pop.style.left = '';
      pop.style.top = '';
      return;
    }
    let p = null;
    if (st.forestPick) {
      const opt = queryWoodOption(st.forestPick.x, st.forestPick.y);
      p = (opt && opt.spot) || st.forestPick;
    } else if (st.fishPick) {
      p = st.fishPick;
    } else if (st.sitePick) {
      const g = S._g && S._g.get(st.sitePick.gid);
      p = g && g.site ? { x: g.site.x, y: g.site.y } : null;
    } else if (st.mysteryPick && typeof SIM.findNear === 'function') {
      const mx = SIM.findNear(S, 999).find(z => z.key === st.mysteryPick);
      p = mx ? { x: mx.x, y: mx.y } : null;
    } else {
      p = personPos(st.inspectId);
    }
    const sp = p && projectWorld(p.x, p.y, headLift3D(7));
    if (!sp) return;
    const pw = plate.clientWidth, ph = plate.clientHeight;
    const boxW = pop.offsetWidth || 286, boxH = pop.offsetHeight || 180;
    let left = sp.x + 28;
    if (left + boxW > pw - 16) left = sp.x - boxW - 28;
    left = Math.max(14, Math.min(pw - boxW - 14, left));
    let top = sp.y + 14;
    if (top + boxH > ph - 134) top = sp.y - boxH - 36;
    top = Math.max(66, Math.min(ph - boxH - 134, top));
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
  }

  /* ----- 8. Trail-side inspection popover (no blocking modal!) ----- */
  function buildCostSummary(opt, nowMin) {
    if (!opt) {
      return {
        walk: 'Осмотр не сдвигает героя с места.',
        loss: 'Приказ подключится вместе с С1.1 (PR #200).'
      };
    }
    const walkMin = Number.isFinite(opt.arrive) ? Math.max(1, Math.round(opt.arrive - nowMin)) : null;
    const backMin = Number.isFinite(opt.back) ? opt.back : (Number.isFinite(opt.returnAt) ? opt.returnAt : (Number.isFinite(opt.until) ? opt.until : null));
    const walk = [
      walkMin != null ? `Дорога ~${fmtDur(walkMin)}` : '',
      Number.isFinite(opt.minutes) && opt.minutes > 0 ? `помощь ${fmtDur(opt.minutes)}` : '',
      backMin != null ? `в лес к ${fmtMin(backMin)}` : ''
    ].filter(Boolean).join(' · ') || 'Путь по тропе займёт часть утра';

    let loss = 'Деревьев сегодня срубите меньше.';
    if (Number.isFinite(opt.lost) && opt.lost > 0) {
      loss = `Без рубки ${fmtDur(opt.lost)} — деревьев за сегодня срубите меньше.`;
    }
    return { walk, loss };
  }

  function forestIconSvg() {
    return `<svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
      <polygon points="18,4 9,17 14,17 8,26 28,26 22,17 27,17" fill="#4f7c3c"/>
      <polygon points="18,6 12,16 16,16 11,24 18,24" fill="#63964a"/>
      <rect x="16" y="25" width="4" height="7" rx="1" fill="#6e4b2a"/>
    </svg>`;
  }

  function fishIconSvg() {
    return `<svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
      <path d="M5 24c4-3 8-3 12 0s8 3 14 0" fill="none" stroke="#3b8ba6" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M9 17c4-6 12-6 18 0-6 6-14 6-18 0Z" fill="#4f97b0" stroke="#28586b" stroke-width="1.4"/>
      <polygon points="26,17 32,12 31,22" fill="#3b8ba6"/>
      <circle cx="14" cy="16" r="1.4" fill="#fbf5e6"/>
    </svg>`;
  }

  function siteIconSvg() {
    return `<svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
      <path d="M7 27h22M10 27V16l8-7 8 7v11" fill="none" stroke="#8a5a22" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M10 21h16M13 15l10 10" stroke="#b67c22" stroke-width="1.8" stroke-linecap="round"/>
    </svg>`;
  }

  function mysteryIconSvg() {
    return `<svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true">
      <circle cx="18" cy="18" r="13" fill="rgba(162,120,48,.16)" stroke="#9a6a22" stroke-width="1.8" stroke-dasharray="3 2"/>
      <text x="18" y="24" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="18" fill="#6e4710">?</text>
    </svg>`;
  }

  function updateInspectPop(force) {
    const pop = $('dayScenePop');
    if (!pop) return;
    if (!mapActionsActive() || (st.inspectId == null && !st.forestPick && !st.fishPick && !st.sitePick && !st.mysteryPick)) {
      if (!pop.hidden) pop.hidden = true;
      st.lastPopKey = '';
      return;
    }

    const nowMin = workQueryMinute();
    const contract = hasContract();

    // Branch F: Л7а clicked river fishing spot -> offer "Рыбачить здесь"
    if (st.fishPick) {
      const liveSp = (typeof SIM.riverFishingView === 'function' ? (SIM.riverFishingView(S) || []).find(x => x.id === st.fishPick.id) : null) || st.fishPick;
      const opt = contract ? queryFishOption(liveSp.id, nowMin) : null;
      const tm = activeTiming();
      const sameActive = !!(tm && tm.kind === 'fishRiver' && tm.ord?.spot === liveSp.id);
      const key = [
        'fish', liveSp.id, S.tick, Math.floor(nowMin / 2), st.busy, st.feedback, sameActive ? 'same' : '',
        opt ? `${opt.ok}:${opt.why || ''}:${opt.arrive}:${opt.until}:${opt.back}:${opt.minutes}:${opt.craft ? 1 : 0}` : 'noopt'
      ].join('|');
      if (!force && key === st.lastPopKey && !pop.hidden) { positionInspectPop(); return; }
      st.lastPopKey = key;

      const title = (typeof RIVER_SPOT_CAP !== 'undefined' && RIVER_SPOT_CAP[liveSp.kind]) || liveSp.label || 'Рыбное место';
      const rich = typeof riverSpotRichnessWord === 'function' ? riverSpotRichnessWord(liveSp) : 'рыбное место у реки';
      let actHtml = '';
      if (opt && opt.ok) {
        const walkMin = Number.isFinite(opt.arrive) ? Math.max(0, Math.round(opt.arrive - nowMin)) : null;
        const sched = [
          walkMin != null && walkMin > 0 ? `Путь ~${fmtDur(walkMin)} (у воды в ${fmtMin(opt.arrive)})` : (Number.isFinite(opt.arrive) ? `У воды в ${fmtMin(opt.arrive)}` : ''),
          Number.isFinite(opt.until) ? `ловля до ${fmtMin(opt.until)}` : '',
          Number.isFinite(opt.back) ? `дома к ${fmtMin(opt.back)}` : ''
        ].filter(Boolean).join(' · ');
        const craftLine = opt.craft
          ? `<p class="dsp-cost"><b>Снасть:</b> сперва зайдёте за деревом и сладите удочку (30 мин, 0,2 дерева).</p>`
          : '';
        const catchLine = Number.isFinite(opt.minutes) && opt.minutes > 0
          ? `<p class="dsp-cost is-gain"><b>Ловля:</b> ${fmtDur(opt.minutes)} у берега — свежая рыба пойдёт в общий запас деревни.</p>`
          : '';
        actHtml = `
          <button type="button" class="dsp-btn primary" data-ds-fish-spot="${liveSp.id}" ${st.busy ? 'disabled' : ''}>
            <b>Рыбачить здесь</b>
            <small>${esc(sched || 'Сходить на реку с удочкой')}</small>
          </button>
          ${craftLine}
          ${catchLine}`;
      } else {
        const why = (opt && opt.why) || 'Сейчас здесь рыбачить нельзя.';
        actHtml = `
          <button type="button" class="dsp-btn locked" disabled>
            <b>Рыбачить здесь</b>
            <small>${esc(why)}</small>
          </button>`;
      }
      const fb = st.feedback && (performance.now() - st.feedbackAt < 5000) ? `<div class="dsp-fb">${esc(st.feedback)}</div>` : '';
      pop.innerHTML = `
        <div class="dsp-head">
          <div class="dsp-port is-fish">${fishIconSvg()}</div>
          <div class="dsp-meta">
            <strong>${esc(title)}</strong>
            <span>${esc(sameActive ? 'Идёте сюда на рыбалку' : capFirst(rich))}</span>
          </div>
          <button type="button" class="dsp-x" data-ds-close aria-label="Закрыть">×</button>
        </div>
        <div class="dsp-body">${actHtml}${fb}</div>
        <div class="dsp-foot"><span class="dsp-hint">Осмотр не двигает героя · пауза сохранится</span></div>`;
      pop.hidden = false;
      positionInspectPop();
      return;
    }

    // Branch S: С1.1 clicked active construction site -> offer "Подсобить на стройке"
    if (st.sitePick) {
      const g = S._g && S._g.get(st.sitePick.gid);
      const site = g && g.site && g.site.id === st.sitePick.siteId ? g.site : null;
      if (!site) { st.sitePick = null; pop.hidden = true; st.lastPopKey = ''; return; }
      const { builder, opt } = findSiteBuilder(g, nowMin);
      const pct = Math.min(100, Math.round(100 * (site.prog || 0) / Math.max(1, site.need || 1)));
      const word = typeof thingWord === 'function' ? thingWord(site.hk || site.kind) : site.kind;
      const key = [
        'site', g.id, site.id, pct, builder?.id ?? '', S.tick, Math.floor(nowMin / 2), st.busy, st.feedback,
        opt ? `${opt.ok}:${opt.why || ''}:${opt.arrive}:${opt.until}:${opt.lost}` : 'noopt'
      ].join('|');
      if (!force && key === st.lastPopKey && !pop.hidden) { positionInspectPop(); return; }
      st.lastPopKey = key;

      let actHtml = '';
      if (builder && opt && opt.ok) {
        const sched = [
          Number.isFinite(opt.arrive) ? `Придёте в ${fmtMin(opt.arrive)}` : '',
          Number.isFinite(opt.minutes) ? `помощь ${fmtDur(opt.minutes)}` : '',
          Number.isFinite(opt.back) ? `обратно к ${fmtMin(opt.back)}` : ''
        ].filter(Boolean).join(' · ');
        const costLine = Number.isFinite(opt.lost) && opt.lost > 0
          ? `<p class="dsp-cost"><b>Цена времени:</b> со своего дела снимется ~${fmtDur(opt.lost)}. ${esc(builder.name)} запомнит помощь и может ответить трудом.</p>`
          : '';
        actHtml = `
          <button type="button" class="dsp-btn primary" data-ds-act="helpBuild" data-ds-who="${builder.id}" data-ds-site="${esc(site.id)}" data-ds-day="${S.tick}" ${st.busy ? 'disabled' : ''}>
            <b>Подсобить ${esc(builder.name)} на стройке</b>
            <small>${esc(sched)}</small>
          </button>
          ${costLine}`;
      } else {
        const why = (opt && opt.why) || (!builder ? 'Сейчас на стройке никого нет — можно подсобить, когда выйдет строитель.' : 'Сейчас помочь на этой стройке нельзя.');
        actHtml = `
          <button type="button" class="dsp-btn locked" disabled>
            <b>Подсобить на стройке</b>
            <small>${esc(why)}</small>
          </button>`;
      }
      const fb = st.feedback && (performance.now() - st.feedbackAt < 5000) ? `<div class="dsp-fb">${esc(st.feedback)}</div>` : '';
      pop.innerHTML = `
        <div class="dsp-head">
          <div class="dsp-port is-site">${siteIconSvg()}</div>
          <div class="dsp-meta">
            <strong>Строят ${esc(word)}</strong>
            <span>«${esc(g.name)}» · готово ${pct} из 100${builder ? ` · ${esc(builder.name)}` : ''}</span>
          </div>
          <button type="button" class="dsp-x" data-ds-close aria-label="Закрыть">×</button>
        </div>
        <div class="dsp-body">
          <div class="dsp-prog"><i style="width:${pct}%"></i></div>
          ${actHtml}
          ${fb}
        </div>
        <div class="dsp-foot">
          ${builder ? `<button type="button" class="dsp-link" data-ds-card="${builder.id}">Карточка ${esc(builder.name)}</button>` : '<span class="dsp-hint">Стройка видна на карте по ходу работ</span>'}
        </div>`;
      pop.hidden = false;
      positionInspectPop();
      return;
    }

    // Branch M: КМ11.3 clicked unexplored mystery marker on 3D map
    if (st.mysteryPick && typeof SIM.findNear === 'function') {
      const mx = SIM.findNear(S, 999).find(z => z.key === st.mysteryPick);
      const V = typeof SIM.findView === 'function' ? SIM.findView(S, 0) : null;
      if (!mx) { st.mysteryPick = null; pop.hidden = true; st.lastPopKey = ''; return; }
      const key = ['mys', mx.key, mx.can ? 1 : 0, mx.km, V?.away || '', S.tick].join('|');
      if (!force && key === st.lastPopKey && !pop.hidden) { positionInspectPop(); return; }
      st.lastPopKey = key;

      const kmStr = `${String(mx.km).replace('.', ',')} км ${mx.dir || ''}`.trim();
      const desc = mx.heard
        ? `Вы слышали о «${mx.heard}», но своими глазами здесь не бывали.`
        : mx.ruin
          ? 'Говорят, прежде здесь стояло селище. Что уцелело — узнаешь, только придя.'
          : 'Неведомое место в округе. Что здесь — узнаешь, только придя.';
      let actHtml = '';
      if (V && V.away) {
        actHtml = `<button type="button" class="dsp-btn locked" disabled><b>Сходить посмотреть</b><small>Вы сами ${esc(V.away)} — сходить можно по возвращении</small></button>`;
      } else if (mx.can) {
        actHtml = `
          <button type="button" class="dsp-btn primary" data-hero-look="${Math.round(mx.x)},${Math.round(mx.y)}" data-ds-close-after>
            <b>Сходить посмотреть</b>
            <small>День пути туда и обратно (${esc(kmStr)}) · вернётесь усталым</small>
          </button>`;
      } else {
        actHtml = `<button type="button" class="dsp-btn locked" disabled><b>Сходить посмотреть</b><small>За один день туда и обратно не обернуться (${esc(kmStr)})</small></button>`;
      }
      pop.innerHTML = `
        <div class="dsp-head">
          <div class="dsp-port is-mystery">${mysteryIconSvg()}</div>
          <div class="dsp-meta">
            <strong>Место, где вы не бывали</strong>
            <span>${esc(kmStr)} от деревни</span>
          </div>
          <button type="button" class="dsp-x" data-ds-close aria-label="Закрыть">×</button>
        </div>
        <div class="dsp-body">
          <p class="dsp-cost">${esc(desc)}</p>
          ${actHtml}
        </div>
        <div class="dsp-foot"><span class="dsp-hint">Тайна откроется, когда побываете здесь</span></div>`;
      pop.hidden = false;
      positionInspectPop();
      return;
    }

    // Branch A: clicked trees / forest spot -> offer "Рубить здесь"
    if (st.forestPick) {
      const fx = st.forestPick.x, fy = st.forestPick.y;
      const cell = cellOfWorld(fx, fy);
      const opt = contract ? queryWoodOption(fx, fy, nowMin) : null;
      const tm = activeTiming();
      const sameActive = !!(tm && tm.kind === 'cutWood' && tm.cell != null && tm.cell === cell);
      const key = [
        'forest', cell, S.tick, Math.floor(nowMin / 2), st.busy, st.feedback,
        sameActive ? 'same' : '',
        opt ? `${opt.ok}:${opt.why || ''}:${opt.arrive}:${opt.until}:${opt.back}:${opt.minutes}:${opt.logs}` : 'noopt'
      ].join('|');
      if (!force && key === st.lastPopKey && !pop.hidden) {
        positionInspectPop();
        return;
      }
      st.lastPopKey = key;

      const subHead = sameActive
        ? 'Текущий приказ рубки'
        : (opt && opt.ok ? 'Разрешённый лес деревни' : 'Участок леса');
      let actHtml = '';
      if (!contract) {
        actHtml = `
          <button type="button" class="dsp-btn locked" disabled>
            <b>Рубить здесь</b>
            <small>Ожидает подключение С1.5 (PR #205) в движке</small>
          </button>`;
      } else if (opt && opt.ok) {
        const walkMin = Number.isFinite(opt.arrive) ? Math.max(0, Math.round(opt.arrive - nowMin)) : null;
        const sched = [
          walkMin != null && walkMin > 0 ? `Путь ~${fmtDur(walkMin)} (с ${fmtMin(opt.arrive)})` : (Number.isFinite(opt.arrive) ? `С ${fmtMin(opt.arrive)}` : ''),
          Number.isFinite(opt.until) ? `рубка до ${fmtMin(opt.until)}` : '',
          Number.isFinite(opt.back) ? `доставка к ${fmtMin(opt.back)}` : ''
        ].filter(Boolean).join(' · ');
        const yieldLine = Number.isFinite(opt.logs) && opt.logs > 0
          ? `<p class="dsp-cost is-gain"><b>Оценка за смену:</b> ~${fmtNum(opt.logs, 2)} воза${Number.isFinite(opt.minutes) ? ` за ${fmtDur(opt.minutes)}` : ''} · пойдёт на склад и в зачёт избы.</p>`
          : (Number.isFinite(opt.minutes) && opt.minutes > 0
            ? `<p class="dsp-cost is-gain"><b>Работа топором:</b> ${fmtDur(opt.minutes)}, затем доставка брёвен в деревню.</p>`
            : '');
        actHtml = `
          <button type="button" class="dsp-btn primary" data-ds-cut-wood data-ds-x="${fx.toFixed(1)}" data-ds-y="${fy.toFixed(1)}" ${st.busy ? 'disabled' : ''}>
            <b>Рубить здесь</b>
            <small>${esc(sched || 'Отправиться на эту лесосеку')}</small>
          </button>
          ${yieldLine}`;
      } else {
        const rawWhy = (opt && opt.why) || 'Сейчас здесь рубить нельзя.';
        const why = rawWhy === 'Выберите, кому помочь на поле.'
          ? 'Выбор лесосеки подключится вместе с С1.5 (PR #205) в движке.'
          : rawWhy;
        const hw = typeof SIM.heroWork === 'function' ? SIM.heroWork(S) : null;
        const canSwitchRoof = !!(hw && Array.isArray(hw.opts) && hw.opts.some(o => o.opt === 'roof') && !(typeof pendingWork === 'function' && pendingWork()));
        const roofSwitchBtn = canSwitchRoof
          ? `<button type="button" class="dsp-btn primary" data-ds-pick-roof ${st.busy ? 'disabled' : ''}>
              <b>Ставить свою избу (с рассвета)</b>
              <small>Переключиться на рубку леса для своей избы, затем выбирать лесосеку на карте</small>
            </button>`
          : '';
        actHtml = `
          <button type="button" class="dsp-btn locked" disabled>
            <b>Рубить здесь</b>
            <small>${esc(why)}</small>
          </button>
          ${roofSwitchBtn}`;
      }
      const fb = st.feedback && (performance.now() - st.feedbackAt < 5000)
        ? `<div class="dsp-fb">${esc(st.feedback)}</div>` : '';

      pop.innerHTML = `
        <div class="dsp-head">
          <div class="dsp-port is-forest">${forestIconSvg()}</div>
          <div class="dsp-meta">
            <strong>Лесосека</strong>
            <span>${esc(subHead)}</span>
          </div>
          <button type="button" class="dsp-x" data-ds-close aria-label="Закрыть">×</button>
        </div>
        <div class="dsp-body">
          ${actHtml}
          ${fb}
        </div>
        <div class="dsp-foot">
          <span class="dsp-hint">Осмотр не двигает героя · пауза сохранится</span>
        </div>`;
      pop.hidden = false;
      positionInspectPop();
      return;
    }

    // Branch B: inspected neighbor (Miro on communal field)
    const cand = findCandidate(st.inspectId);
    if (!cand) { pop.hidden = true; st.inspectId = null; st.lastPopKey = ''; return; }
    const a = cand.a;
    const h = heroA();
    const g = h && h.group != null && S._g.get(h.group);
    const opt = contract ? queryOption('helpField', a.id, nowMin) : null;
    const tm = activeTiming();
    const alreadyHelping = tm && tm.kind === 'helpField' && tm.who === a.id && (tm.until == null || nowMin < tm.until);
    const backOpt = alreadyHelping && contract ? queryOption('resumeWood', null, nowMin) : null;

    const key = [
      a.id, S.tick, Math.floor(nowMin / 2), st.busy, st.feedback,
      opt ? `${opt.ok}:${opt.why || ''}:${opt.arrive}:${opt.until}:${opt.back}:${opt.lost}` : 'noopt',
      alreadyHelping ? `h:${tm.arrive}:${tm.until}:${tm.back}` : '',
      backOpt ? `${backOpt.ok}:${backOpt.arrive}:${backOpt.back}` : ''
    ].join('|');

    if (!force && key === st.lastPopKey && !pop.hidden) {
      positionInspectPop();
      return;
    }
    st.lastPopKey = key;

    const portHtml = typeof CAMP_HUD !== 'undefined' && CAMP_HUD.portraitSvg ? CAMP_HUD.portraitSvg(a, { tag: 'dsp' }) : '';
    const roleLine = capFirst(neighborWorkLine(a, g));
    const cost = buildCostSummary(opt, nowMin);

    let actHtml = '';
    if (alreadyHelping) {
      const arrTxt = tm.arrive != null && nowMin < tm.arrive ? `Придёте в ${fmtMin(tm.arrive)}` : `Помогаете до ${fmtMin(tm.until)}`;
      const canBack = backOpt ? !!backOpt.ok : false;
      const backAt = backOpt && Number.isFinite(backOpt.back ?? backOpt.arrive) ? (backOpt.back ?? backOpt.arrive) : null;
      const backSub = backOpt && backOpt.ok && backAt != null
        ? `Обратно ~${fmtDur(backAt - nowMin)} (в лес к ${fmtMin(backAt)}) · ${backOpt.minutes > 0 ? 'сделанное на поле сохранится' : 'до поля не дошли'}`
        : (backOpt && backOpt.why) || 'Потраченное на дорогу время не вернётся';
      actHtml = `
        <div class="dsp-state">${esc(arrTxt)}</div>
        ${canBack ? `<button type="button" class="dsp-btn secondary" data-ds-act="resumeWood" ${st.busy ? 'disabled' : ''}>
          <b>Свернуть обратно в лес</b>
          <small>${esc(backSub)}</small>
        </button>` : ''}`;
    } else if (!contract) {
      actHtml = `
        <button type="button" class="dsp-btn locked" disabled>
          <b>Подсобить на поле</b>
          <small>Ожидает контракт С1.1 (PR #200) в движке</small>
        </button>
        <p class="dsp-cost"><b>Цена пути:</b> дорога отнимет время от рубки; осмотр героя не двигает.</p>`;
    } else if (opt && opt.ok) {
      const btnTitle = Number.isFinite(opt.until) ? `Подсобить до ${fmtMin(opt.until)}` : 'Подсобить на поле';
      actHtml = `
        <button type="button" class="dsp-btn primary" data-ds-act="helpField" data-ds-who="${a.id}" ${st.busy ? 'disabled' : ''}>
          <b>${esc(btnTitle)}</b>
          <small>${esc(cost.walk)}</small>
        </button>
        <p class="dsp-cost"><b>Цена ухода:</b> ${esc(cost.loss)}</p>`;
    } else {
      const why = (opt && opt.why) || 'Сейчас помочь на поле не выйдет.';
      actHtml = `
        <button type="button" class="dsp-btn locked" disabled>
          <b>Подсобить на поле</b>
          <small>${esc(why)}</small>
        </button>`;
    }

    const fb = st.feedback && (performance.now() - st.feedbackAt < 5000)
      ? `<div class="dsp-fb">${esc(st.feedback)}</div>` : '';

    pop.innerHTML = `
      <div class="dsp-head">
        <div class="dsp-port">${portHtml}</div>
        <div class="dsp-meta">
          <strong>${esc(a.name)}</strong>
          <span>${esc(roleLine)}</span>
        </div>
        <button type="button" class="dsp-x" data-ds-close aria-label="Закрыть">×</button>
      </div>
      <div class="dsp-body">
        ${actHtml}
        ${fb}
      </div>
      <div class="dsp-foot">
        <button type="button" class="dsp-link" data-ds-card="${a.id}">О жителе</button>
        <span class="dsp-hint">Осмотр не двигает героя</span>
      </div>`;
    pop.hidden = false;
    positionInspectPop();
  }

  /* ----- 8b. Top orientation strip (#daySceneLead — no blocking modal!) ----- */
  function updateLead(force) {
    const el = $('daySceneLead');
    if (!el) return;
    const show = !!(S && heroOn() && dayWatch && !st.leadDismissed && !st.summary
      && !document.body.classList.contains('full-ui') && !document.body.classList.contains('title-screen')
      && (st.focusScene || st.candidates.length > 0 || activeTiming() || (typeof SIM.helpBackView === 'function' && SIM.helpBackView(S))));
    if (!show) {
      if (!el.hidden) el.hidden = true;
      st.lastLeadKey = '';
      return;
    }

    const h = heroA();
    const rs = heroRoofStats();
    const tm = activeTiming();
    const nowMin = Math.floor(S.minute || 0);
    const hb = typeof SIM.helpBackView === 'function' ? SIM.helpBackView(S) : null;
    const primary = st.candidates[0] || null;
    const inspecting = st.inspectId != null ? findCandidate(st.inspectId) : null;
    const inspOpt = inspecting && hasContract() ? queryOption('helpField', inspecting.a.id, nowMin) : null;
    const forestOpt = st.forestPick && hasContract() ? queryWoodOption(st.forestPick.x, st.forestPick.y, nowMin) : null;

    let textHtml = '';
    let actHtml = '';
    if (st.forestPick && forestOpt && forestOpt.ok) {
      textHtml = `<b>Выбор лесосеки:</b> придёте в ${fmtMin(forestOpt.arrive)}, рубка до ${fmtMin(forestOpt.until)}, доставка в деревню к ${fmtMin(forestOpt.back)}${Number.isFinite(forestOpt.logs) ? ` (~${fmtNum(forestOpt.logs, 2)} воза)` : ''}.`;
    } else if (tm && tm.kind === 'cutWood') {
      if (tm.arrive != null && nowMin < tm.arrive) {
        textHtml = `<b>Вы идёте к выбранной лесосеке</b> — начнёте рубить в ${fmtMin(tm.arrive)}${tm.until != null ? `, до ${fmtMin(tm.until)}` : ''}.`;
      } else if (tm.until != null && nowMin < tm.until) {
        textHtml = `<b>Рубите лес топором на выбранном участке</b> до ${fmtMin(tm.until)}${tm.back != null ? `, потом понесёте брёвна в деревню к ${fmtMin(tm.back)}` : ''}.`;
      } else if (tm.back != null && nowMin < tm.back) {
        textHtml = `<b>Несёте нарубленный лес в деревню</b> — на складе к ${fmtMin(tm.back)}.`;
      } else {
        textHtml = `<b>Лес доставлен в деревню</b> — возвращаетесь к себе на ночлег.`;
      }
    } else if (tm && tm.kind === 'helpField') {
      const partner = tm.who != null ? S._a.get(tm.who) : null;
      const pname = partner ? partner.name : 'соседу';
      if (tm.arrive != null && nowMin < tm.arrive) {
        textHtml = `<b>Вы идёте к ${esc(pname)}</b> — придёте в ${fmtMin(tm.arrive)}. Можно дойти или свернуть обратно в лес.`;
      } else if (tm.until != null && nowMin < tm.until) {
        textHtml = `<b>Работаете с ${esc(pname)} на общем поле</b> до ${fmtMin(tm.until)}. Потом вернётесь к своей рубке.`;
      } else {
        textHtml = `<b>Помощь на поле закончена</b> — возвращаетесь в лес${tm.back != null ? ` (к ${fmtMin(tm.back)})` : ''}. Вечером узнаете ответ ${esc(pname)}.`;
      }
    } else if (tm && tm.kind === 'resumeWood') {
      textHtml = `<b>Вы свернули обратно в лес</b>${tm.back != null ? ` (придёте к ${fmtMin(tm.back)})` : ''}. ${tm.worked ? `Помощь на поле — ${fmtDur(tm.worked)}.` : 'Время ушло на дорогу. На поле вы не успели поработать.'}`;
    } else if (inspecting && inspOpt && inspOpt.ok) {
      textHtml = `<b>Выбор:</b> уйдёте к ${esc(inspecting.a.name)} сейчас — вернётесь в лес к ${fmtMin(inspOpt.back ?? inspOpt.until)} (без рубки ${fmtDur(inspOpt.lost)}), но сдвинете общее поле.`;
    } else if (hb && hb.state === 'pledged' && hb.why) {
      textHtml = `<b>Новый день · Обещание соседа:</b> ${esc(hb.why)}. Проживите этот день до утра, чтобы увидеть итог.`;
    } else if (hb && hb.state === 'paid' && hb.why) {
      textHtml = `<b>Ответная помощь состоялась:</b> ${esc(hb.why)}.`;
    } else if (primary) {
      textHtml = `<b>Вы — ${esc(h.name)}.</b> Рубите лес на свою избу. Нажмите на деревья, чтобы выбрать другую лесосеку, или на <b>${esc(primary.a.name)}</b> на поле.`;
      actHtml = `<button type="button" class="dsl-btn" data-ds-focus-miro="${primary.a.id}">Показать ${esc(primary.a.name)}</button>`;
    } else {
      textHtml = `<b>Вы — ${esc(h.name)}.</b> Нажмите на лес на карте, чтобы задать место рубки, или наблюдайте живой день.`;
    }

    const logsTxt = rs.need ? `${fmtNum(rs.logs, 2)} из ${rs.need} возов` : `${fmtNum(rs.logs, 2)} воза`;
    const fieldTxt = rs.field != null ? `${fmtNum(rs.field, 2)} из ${rs.fieldNeed}` : '';
    const key = [S.tick, Math.floor(nowMin / 3), textHtml, logsTxt, fieldTxt, actHtml].join('|');
    if (!force && key === st.lastLeadKey && !el.hidden) return;
    st.lastLeadKey = key;

    el.innerHTML = `
      <div class="dsl-main">
        <div class="dsl-text">${textHtml}</div>
        <div class="dsl-metrics">
          <span><i></i>Ваш лес на избу: <b>${esc(logsTxt)}</b></span>
          ${fieldTxt ? `<span><i class="is-field"></i>Общее поле: <b>${esc(fieldTxt)}</b></span>` : ''}
        </div>
      </div>
      <div class="dsl-acts">
        ${actHtml}
        <button type="button" class="dsp-x" data-ds-lead-hide title="Свернуть подсказку" aria-label="Свернуть">×</button>
      </div>`;
    el.hidden = false;
  }

  /* ----- 9. Live Day Unified Clock Bar (replaces duplicate #campTimeDock during dayWatch) ----- */
  function updateDayBar(force) {
    const bar = $('daySceneBar');
    if (!bar) return;
    const show = !!(S && heroOn() && dayWatch && !document.body.classList.contains('full-ui') && !document.body.classList.contains('title-screen'));
    document.body.classList.toggle('day-scene-clock', show);
    document.body.classList.toggle('day-scene-paused', show && !playing);
    if (!show) {
      if (!bar.hidden) bar.hidden = true;
      st.lastBarKey = '';
      return;
    }

    const nowMin = Math.floor(S.minute || 0);
    const light = SIM.daylightHours(S.tick);
    const rise = Math.round(light.sunrise * 60);
    const set = Math.round(light.sunset * 60);
    const span = Math.max(60, set - rise);
    const pct = m => Math.max(0, Math.min(100, ((m - rise) / span) * 100));

    const tm = activeTiming();
    const contract = hasContract();
    const isHelping = !!(tm && tm.kind === 'helpField' && (tm.back == null ? (tm.until == null || nowMin < tm.until) : nowMin < tm.back));
    const isCutting = !!(tm && tm.kind === 'cutWood' && (tm.homeAt != null ? nowMin < tm.homeAt : (tm.back != null ? nowMin < tm.back : (tm.until == null || nowMin < tm.until))));
    const canTurnBackNow = !!(tm && tm.kind === 'helpField' && (tm.until == null || nowMin < tm.until));
    const backOpt = canTurnBackNow && contract ? queryOption('resumeWood', null, nowMin) : null;
    const pv = currentPreview();
    const hb = typeof SIM.helpBackView === 'function' ? SIM.helpBackView(S) : null;

    // Preview / active highlight segments on the sun bar
    let segWalk = null, segWork = null, segBack = null, segWood = null, segDeliv = null;
    if (pv && pv.kind === 'cutWood' && pv.opt && pv.opt.ok) {
      const arr = Number.isFinite(pv.opt.arrive) ? pv.opt.arrive : nowMin;
      const unt = Number.isFinite(pv.opt.until) ? pv.opt.until : set;
      const bk = Number.isFinite(pv.opt.back) ? pv.opt.back : null;
      if (arr > nowMin) segWalk = [nowMin, arr];
      if (unt > arr) segWood = [arr, unt];
      if (bk != null && bk > unt) segDeliv = [unt, bk];
    } else if (pv && pv.kind === 'helpField' && pv.opt && pv.opt.ok) {
      const arr = Number.isFinite(pv.opt.arrive) ? pv.opt.arrive : nowMin + 25;
      const unt = Number.isFinite(pv.opt.until) ? pv.opt.until : arr + 90;
      segWalk = [nowMin, arr];
      segWork = [arr, unt];
      if (Number.isFinite(pv.opt.back) && pv.opt.back > unt) segBack = [unt, pv.opt.back];
    } else if (isCutting) {
      const arr = tm.arrive != null ? tm.arrive : nowMin;
      const unt = tm.until != null ? tm.until : set;
      if (nowMin < arr) segWalk = [nowMin, arr];
      if (unt > Math.max(nowMin, arr)) segWood = [Math.max(nowMin, arr), unt];
      if (tm.back != null && tm.back > Math.max(nowMin, unt)) segDeliv = [Math.max(nowMin, unt), tm.back];
    } else if (isHelping) {
      const arr = tm.arrive != null ? tm.arrive : nowMin;
      const unt = tm.until != null ? tm.until : set;
      if (nowMin < arr) segWalk = [nowMin, arr];
      if (unt > Math.max(nowMin, arr)) segWork = [Math.max(nowMin, arr), unt];
      if (tm.back != null && tm.back > Math.max(nowMin, unt)) segBack = [Math.max(nowMin, unt), tm.back];
    } else if (tm && tm.kind === 'resumeWood' && tm.back != null && nowMin < tm.back) {
      segBack = [nowMin, tm.back];
    }

    // Can skip walk while hero is walking to Miro/forest, helping/chopping, delivering, or returning
    let skipTarget = null, skipLabel = '';
    if (isCutting && tm.arrive != null && nowMin < tm.arrive - 1) {
      skipTarget = tm.arrive;
      skipLabel = `К ${fmtMin(tm.arrive)}`;
    } else if (isCutting && tm.until != null && nowMin < tm.until - 1) {
      skipTarget = tm.until;
      skipLabel = `До ${fmtMin(tm.until)}`;
    } else if (isCutting && tm.back != null && nowMin < tm.back - 1) {
      skipTarget = tm.back;
      skipLabel = `Доставка · ${fmtMin(tm.back)}`;
    } else if (isHelping && tm.arrive != null && nowMin < tm.arrive - 1) {
      skipTarget = tm.arrive;
      skipLabel = `К ${fmtMin(tm.arrive)}`;
    } else if (isHelping && tm.until != null && nowMin < tm.until - 1) {
      skipTarget = tm.until;
      skipLabel = `До ${fmtMin(tm.until)}`;
    } else if (isHelping && tm.until != null && tm.back != null && nowMin >= tm.until && nowMin < tm.back - 1) {
      skipTarget = tm.back;
      skipLabel = `В лес · ${fmtMin(tm.back)}`;
    } else if (tm && tm.kind === 'resumeWood' && tm.back != null && nowMin < tm.back - 1) {
      skipTarget = tm.back;
      skipLabel = `В лес · ${fmtMin(tm.back)}`;
    }
    const skipping = st.skipUntil != null;

    const hour = nowMin / 60;
    const part = hour < light.sunrise - 0.5 || hour >= light.sunset + 0.5 ? 'Ночь'
      : hour < light.sunrise + 2.5 ? 'Утро' : hour >= light.sunset - 2 ? 'Вечер' : 'День';

    const key = [
      S.tick, nowMin, part, st.pace, skipping, skipTarget, playing, st.busy,
      tm ? `${tm.kind}:${tm.who}:${tm.cell}:${tm.arrive}:${tm.until}:${tm.back}` : '',
      backOpt ? `${backOpt.ok}:${backOpt.back ?? backOpt.arrive}` : '',
      segWalk ? segWalk.join('-') : '',
      segWork ? segWork.join('-') : '',
      segWood ? segWood.join('-') : '',
      segDeliv ? segDeliv.join('-') : '',
      segBack ? segBack.join('-') : '',
      pv?.kind === 'helpField' ? `help:${pv.who?.id || ''}` : (pv?.kind === 'cutWood' ? `cut:${pv.spot?.cell ?? ''}:${pv.opt?.ok}` : ''),
      hb ? `${hb.state}:${hb.why || ''}` : ''
    ].join('|');

    if (!force && key === st.lastBarKey && !bar.hidden) return;
    st.lastBarKey = key;

    const spanHtml = (seg, cls, title) => {
      if (!seg) return '';
      const a = pct(seg[0]), b = pct(seg[1]);
      if (b <= a + 0.2) return '';
      return `<span class="dsb-seg ${cls}" style="left:${a.toFixed(1)}%;width:${Math.max(1.2, b - a).toFixed(1)}%" title="${esc(title)}"></span>`;
    };

    const nowP = pct(nowMin);
    const partner = isHelping && tm.who != null ? S._a.get(tm.who) : null;
    const statusLine = isCutting
      ? (tm.arrive != null && nowMin < tm.arrive
        ? `Идёте к выбранной лесосеке · начало в ${fmtMin(tm.arrive)}`
        : (tm.until != null && nowMin < tm.until
          ? `Рубите лес топором · до ${fmtMin(tm.until)}`
          : (tm.back != null && nowMin < tm.back
            ? `Несёте брёвна в деревню · к ${fmtMin(tm.back)}`
            : 'Идёте домой')))
      : isHelping
        ? (tm.arrive != null && nowMin < tm.arrive
          ? `Идёте к ${partner ? partner.name : 'соседу'} · придёте в ${fmtMin(tm.arrive)}`
          : (tm.until != null && nowMin < tm.until
            ? `Помогаете ${partner ? partner.name : 'на поле'} до ${fmtMin(tm.until)}`
            : `Возвращаетесь в лес · к ${fmtMin(tm.back)}`))
        : (tm && tm.kind === 'resumeWood' && tm.back != null && nowMin < tm.back
          ? `Возвращаетесь в лес · к ${fmtMin(tm.back)}`
          : '');

    const backBtn = canTurnBackNow && backOpt && backOpt.ok
      ? `<button type="button" class="dsb-back" data-ds-act="resumeWood" data-ds-hover-back ${st.busy ? 'disabled' : ''} title="Развернуться обратно к рубке (время дороги потеряется)">Свернуть в лес</button>`
      : '';

    const backAt = backOpt && Number.isFinite(backOpt.back ?? backOpt.arrive) ? (backOpt.back ?? backOpt.arrive) : null;
    const backHint = backOpt && backOpt.ok && backAt != null
      ? `<div class="dsb-note warn">Обратно ~${fmtDur(backAt - nowMin)} (в лесу к ${fmtMin(backAt)}) · ${backOpt.minutes > 0 ? 'сделанное на поле сохранится' : 'до поля не дошли'}</div>`
      : (pv && pv.kind === 'cutWood' && pv.opt && pv.opt.ok
        ? `<div class="dsb-note">Начало в ${fmtMin(pv.opt.arrive)} · рубка до ${fmtMin(pv.opt.until)}${Number.isFinite(pv.opt.back) ? ` · доставка к ${fmtMin(pv.opt.back)}` : ''}${Number.isFinite(pv.opt.logs) ? ` (~${fmtNum(pv.opt.logs, 2)} воза)` : ''}</div>`
        : (pv && pv.kind === 'helpField' && pv.opt && pv.opt.ok
          ? `<div class="dsb-note">Приход в ${fmtMin(pv.opt.arrive)} · помощь до ${fmtMin(pv.opt.until)}${Number.isFinite(pv.opt.back) ? ` · в лес к ${fmtMin(pv.opt.back)}` : ''}${Number.isFinite(pv.opt.lost) ? ` (без рубки ${fmtDur(pv.opt.lost)})` : ''}</div>`
          : (hb && hb.why && (hb.state === 'pledged' || hb.state === 'paid' || hb.state === 'owed')
            ? `<div class="dsb-note">${esc(hb.why)}</div>`
            : '')));

    bar.innerHTML = `
      <div class="dsb-top">
        <span class="dsb-time"><b>${fmtMin(nowMin)}</b> · ${part}${playing ? '' : ' <small>(пауза)</small>'}</span>
        <div class="dsb-pace" role="group" aria-label="Управление живым днём">
          <button type="button" class="dsb-play${playing ? ' live' : ''}" data-ds-play title="${playing ? 'Поставить на паузу (Пробел)' : 'Запустить время (Пробел)'}">${playing ? 'Пауза' : 'Пуск'}</button>
          <button type="button" class="dsb-p${st.pace === 1 && !skipping ? ' on' : ''}" data-ds-pace="1" title="Ровный живой шаг (1 игровой час ≈ 25 сек)">1×</button>
          <button type="button" class="dsb-p${st.pace === 3 && !skipping ? ' on' : ''}" data-ds-pace="3" title="Бодрый шаг внутри дня (1 игровой час ≈ 8 сек)">3×</button>
          ${skipTarget != null ? `<button type="button" class="dsb-p dsb-skip${skipping ? ' on' : ''}" data-ds-skip="${skipTarget}" title="Плавно ускорить дорогу и вернуться к 1× на месте">${skipping ? 'В пути…' : esc(skipLabel)}</button>` : ''}
        </div>
      </div>
      <div class="dsb-track" title="Светлое время суток: ${fmtMin(rise)} — ${fmtMin(set)}">
        <span class="dsb-fill" style="width:${nowP.toFixed(1)}%"></span>
        ${spanHtml(segWalk, 'is-walk', 'Дорога')}
        ${spanHtml(segWork, 'is-work', 'Помощь на поле')}
        ${spanHtml(segWood, 'is-wood', 'Рубка леса')}
        ${spanHtml(segDeliv, 'is-delivery', 'Доставка брёвен')}
        ${spanHtml(segBack, 'is-back', 'Обратная дорога в лес')}
        <i class="dsb-dot" style="left:${nowP.toFixed(1)}%"></i>
      </div>
      <div class="dsb-marks"><span>${fmtMin(rise)}</span><span>12:00</span><span>${fmtMin(set)}</span></div>
      ${statusLine || backBtn ? `<div class="dsb-foot"><span class="dsb-st">${esc(statusLine)}</span>${backBtn}</div>` : ''}
      ${backHint}
      <div class="dsb-actions">
        <button type="button" class="dsb-next" data-ds-next-day ${st.busy ? 'disabled' : ''} title="Дожить этот день до рассвета и увидеть его итог">До утра дня ${S.tick + 1} →</button>
        <button type="button" class="dsb-mode-link" data-ds-exit-day title="Переключиться к обычному ходу дней и сезонов">К сезонам</button>
      </div>`;
    bar.hidden = false;
  }

  /* ----- 9b. End-of-day / next-morning summary card (day 220 -> 221 -> 222) ----- */
  function showDaySummary(fromDay, toDay) {
    if (!S || !heroOn() || !st.dayBase || st.dayBase.seed !== S.seed || st.dayBase.day !== fromDay) return;
    const rs = heroRoofStats();
    const hb = typeof SIM.helpBackView === 'function' ? SIM.helpBackView(S) : null;
    st.summary = {
      fromDay,
      toDay,
      logsBefore: st.dayBase.logs,
      logsAfter: rs.logs,
      logsNeed: rs.need,
      fieldBefore: st.dayBase.field,
      fieldAfter: rs.field,
      fieldNeed: rs.fieldNeed,
      hadHelp: st.dayBase.hadHelp,
      hadTurnBack: st.dayBase.hadTurnBack,
      hadCutWood: st.dayBase.hadCutWood,
      worked: S.hero.fieldHelp?.day === fromDay ? S.hero.fieldHelp.minutes : 0,
      woodWork: S.hero.woodWork?.day === fromDay ? { ...S.hero.woodWork } : null,
      fishWork: S.hero.fishWork?.day === fromDay ? { ...S.hero.fishWork } : null,
      buildHelp: S.hero.fieldHelp?.day === fromDay && S.hero.fieldHelp.building ? { ...S.hero.fieldHelp } : null,
      hb
    };
    playing = false;
    clockCredit = 0;
    S.minute = 8 * 60; // clean morning 08:00
    if (typeof syncPlay === 'function') syncPlay();
    clearMapPicks();
    updateInspectPop(true);
    updateLead(true);
    updateSummary();
    updateDayBar(true);
  }

  function onDayChanged(fromTick, toTick) {
    if (!S || !heroOn()) return;
    if (st.focusScene && st.dayBase && st.dayBase.seed === S.seed && st.dayBase.day === fromTick && toTick === fromTick + 1) {
      showDaySummary(fromTick, toTick);
    } else {
      snapshotDayBase();
    }
  }

  function advanceToNextMorning() {
    if (!S || !heroOn() || st.busy || mainRunner.busy) return;
    const fromDay = S.tick;
    if (!st.dayBase || st.dayBase.day !== fromDay || st.dayBase.seed !== S.seed) snapshotDayBase();
    const ords = readDayWorkOrders(S);
    if (ords.some(o => o.kind === 'helpField')) st.dayBase.hadHelp = true;
    if (ords.some(o => o.kind === 'resumeWood')) st.dayBase.hadTurnBack = true;
    if (ords.some(o => o.kind === 'cutWood')) st.dayBase.hadCutWood = true;

    st.busy = true;
    st.skipUntil = null;
    playing = false;
    clockCredit = 0;
    if (typeof syncPlay === 'function') syncPlay();
    updateDayBar(true);

    mainRunner.advance(1, (completed) => {
      st.busy = false;
      if (!completed) { updateDayBar(true); return; }
      clearOptCache();
      st.lastOrderRes = null;
      if (typeof dayAdvanced === 'function') dayAdvanced(true);
      if (S.tick === fromDay + 1) {
        showDaySummary(fromDay, S.tick);
      }
      if (typeof refreshDailyPlan === 'function') refreshDailyPlan();
      if (typeof ui === 'function') ui(true);
      if (typeof CAMP_HUD !== 'undefined' && CAMP_HUD.update) CAMP_HUD.update(true);
    }, { watch: null });
  }

  function updateSummary() {
    const box = $('daySceneSummary');
    if (!box) return;
    if (!st.summary || !S || !heroOn()) {
      box.hidden = true;
      return;
    }
    const sm = st.summary;
    const dLogs = Math.max(0, sm.logsAfter - sm.logsBefore);
    const dField = sm.fieldAfter != null && sm.fieldBefore != null ? Math.max(0, sm.fieldAfter - sm.fieldBefore) : null;

    // ИВ0: the summary tells only what this hero really did today. The demo morning of Roha and Miro keeps its
    // «try another choice»; any other campaign never borrows its words, its portrait or its world.
    const demo = st.focusScene && S.seed === ROHA_SCENE.seed && S.hero && S.hero.id === ROHA_SCENE.heroId;
    const hb = sm.hb && sm.hb.why && S._a.get(sm.hb.who) ? sm.hb : null;
    const isPaid = !!(hb && hb.state === 'paid' && hb.ret && hb.ret.day === sm.toDay);
    const isPledged = !!(hb && hb.state === 'pledged');
    const helper = hb ? S._a.get(hb.who) : null;
    const hf = (m, f) => (helper && helper.sex === 'f' ? f : m);
    const wood = sm.woodWork && (sm.woodWork.minutes > 0 || sm.woodWork.logs > 0) ? sm.woodWork : null;
    const nowK = (() => { try { return SIM.heroSeason(S)?.now?.k || null; } catch (e) { return null; } })();

    let logsNote = '';
    if (isPaid) logsNote = `Из них +${fmtNum(hb.logs || 0, 2)} воза срубил${hf('', 'а')} в ваш зачёт ${hb.name}.`;
    else if (wood) logsNote = `С выбранного леса: +${fmtNum(wood.logs || 0, 2)} воза за ${fmtDur(wood.minutes)} рубки (доставлено на склад).`;
    else if (sm.hadTurnBack) logsNote = sm.worked ? 'Часть утра ушла на дорогу и работу в поле.' : 'Часть утра ушла на дорогу туда и обратно.';
    else if (sm.hadHelp && dLogs > 0) logsNote = 'Меньше полного дня — часть утра ушла на общее поле.';
    else if (dLogs > 0) logsNote = 'Брёвна на вашу избу.';
    else logsNote = 'Сегодня лес на избу не прибавился.';
    const showLogs = dLogs > 0 || !!wood || sm.hadCutWood || nowK === 'roof';

    let fieldNote = '';
    if (isPaid) fieldNote = `${hb.name} отдал${hf('', 'а')} часть утра вашему лесу — на поле сделано чуть меньше.`;
    else if (sm.worked > 0 && !sm.buildHelp) fieldNote = `Вклад вашей работы за ${fmtDur(sm.worked)} вошёл в итог поля.`;
    const showField = dField != null && (dField > 0 || sm.worked > 0 || sm.hadHelp);

    const portHtml = helper && typeof CAMP_HUD !== 'undefined' && CAMP_HUD.portraitSvg
      ? CAMP_HUD.portraitSvg(helper, { tag: 'dss' }) : '';
    const quoteName = helper ? helper.name : '';
    const quotePlain = !hb || hb.state === 'thanks' || hb.state === 'refused';
    const work = typeof SEASON_WORK !== 'undefined' && nowK && SEASON_WORK[nowK];
    const dayStat = !showLogs && !showField && !sm.fishWork && !sm.buildHelp
      ? `<div class="dss-stat">
            <label>Ваш день</label>
            <strong>${esc(work || 'Без дела на сезон')}</strong>
            <small>Итог дела придёт в конце сезона.</small>
          </div>` : '';

    const primaryAct = isPledged
      ? `<button type="button" class="dss-btn primary" data-ds-sum-stay data-ds-follow-answer="${helper.id}">Посмотреть, как ${esc(quoteName)} поможет</button>`
      : (isPaid
        ? `<button type="button" class="dss-btn primary" data-ds-sum-exit>Продолжить кампанию</button>`
        : `<button type="button" class="dss-btn primary" data-ds-sum-stay>Встретить утро дня ${sm.toDay}</button>`);

    box.innerHTML = `
      <div class="dss-card">
        <div class="dss-kicker">Итог дня ${sm.fromDay} · Утро дня ${sm.toDay}</div>
        <h3 class="dss-title">${isPaid ? `${esc(quoteName)} сдержал${hf('', 'а')} слово` : isPledged ? `${hf('Сосед', 'Соседка')} помнит вашу помощь` : 'День позади'}</h3>
        <div class="dss-grid">
          ${dayStat}
          ${showLogs ? `<div class="dss-stat">
            <label>Ваш лес на избу</label>
            <strong>${fmtNum(sm.logsBefore, 2)} → ${fmtNum(sm.logsAfter, 2)}</strong>
            <small>+${fmtNum(dLogs, 2)} воза · ${esc(logsNote)}</small>
          </div>` : ''}
          ${showField ? `<div class="dss-stat">
            <label>Общее поле</label>
            <strong>${fmtNum(sm.fieldBefore, 2)} → ${fmtNum(sm.fieldAfter, 2)}</strong>
            <small>+${fmtNum(dField, 2)} из ${sm.fieldNeed}${fieldNote ? ` · ${esc(fieldNote)}` : ''}</small>
          </div>` : ''}
          ${sm.fishWork ? `<div class="dss-stat">
            <label>Речная рыбалка</label>
            <strong>+${fmtNum(sm.fishWork.catch || 0, 2)} мер</strong>
            <small>${fmtDur(sm.fishWork.minutes)} у реки · свежая рыба в общем запасе</small>
          </div>` : ''}
          ${sm.buildHelp ? `<div class="dss-stat">
            <label>Помощь на стройке</label>
            <strong>${esc(capFirst(sm.buildHelp.building?.label || 'стройка'))}</strong>
            <small>${fmtDur(sm.buildHelp.minutes)} работы · вклад +${fmtNum(sm.buildHelp.effort || 0, 2)}</small>
          </div>` : ''}
        </div>
        ${hb ? `<div class="dss-quote${quotePlain ? ' is-plain' : ''}">
          ${portHtml ? `<div class="dss-qport">${portHtml}</div>` : ''}
          <div class="dss-qbody">
            <b>${esc(quoteName)}</b>
            <p>${esc(hb.why)}</p>
          </div>
        </div>` : ''}
        <div class="dss-acts">
          ${demo ? '<button type="button" class="dss-btn" data-ds-restart>Попробовать другой выбор</button>' : ''}
          ${isPledged ? `<button type="button" class="dss-btn" data-ds-sum-next>Перейти к итогу дня ${sm.toDay}</button>` : ''}
          ${primaryAct}
        </div>
      </div>`;
    box.hidden = false;
  }

  /* ----- 10. Card integration (Character card "Ваши дела с ...") ----- */
  function cardActionHtml(a) {
    if (!mapActionsActive() || !a) return '';
    const h = heroA();
    if (!h || a.id === h.id || a.group !== h.group) return '';
    const g = S._g.get(h.group);
    const site = g?.site;
    const credit = S.hero.fieldHelp;
    const helpBack = credit?.who === a.id && credit.building && SIM.helpBackView(S);
    const remembered = helpBack?.who === a.id
      ? `<div class="ci-act"><b>Вы помогли на стройке</b><small>${esc(helpBack.why)}</small></div>` : '';
    const order = activeOrder(S);
    if (order?.kind === 'helpBuild' && order.who === a.id) {
      const time = activeTiming();
      const line = time?.back != null ? `Вернётесь к своему делу в ${fmtMin(time.back)}` : '';
      return `<div class="ci-act"><b>Помощь на стройке</b><small>${esc(line)}</small></div>`;
    }
    if (site?.id && site.kind !== 'field' && site.kind !== 'clear' && a.job === 'build') {
      const min = workQueryMinute();
      const opt = queryOption('helpBuild', a.id, min, site.id);
      if (!opt) return remembered;
      const label = opt.ok ? `Подсобить на стройке · ${opt.building.label}` : 'Подсобить на стройке';
      const detail = opt.ok ? `${fmtDur(opt.minutes)} работы · на своё дело на ${fmtDur(opt.lost)} меньше` : opt.why;
      return `${remembered}<button type="button" class="ci-act ${opt.ok ? 'primary' : 'locked'}"
        data-ds-act="helpBuild" data-ds-who="${a.id}" data-ds-site="${esc(site.id)}" data-ds-day="${S.tick}"
        ${!opt.ok || st.busy ? 'disabled' : ''}><b>${esc(label)}</b><small>${esc(detail)}</small></button>`;
    }
    if (!dayWatch) return remembered;
    const nowMin = Math.floor(S.minute || 0);
    const contract = hasContract();
    const tm = activeTiming();
    if (tm && tm.kind === 'helpField' && tm.who === a.id && (tm.until == null || nowMin < tm.until)) {
      const backOpt = contract ? queryOption('resumeWood', null, nowMin) : null;
      if (backOpt && backOpt.ok) {
        const backAt = backOpt.back ?? backOpt.arrive;
        const sub = Number.isFinite(backAt) ? `Вернётесь в лес к ${fmtMin(backAt)} · ${backOpt.minutes > 0 ? 'сделанное на поле сохранится' : 'до поля не дошли'}` : 'Время дороги не вернётся';
        return `<button type="button" class="ci-act" data-ds-act="resumeWood" data-ds-hover-back><b>Свернуть обратно в лес</b><small>${esc(sub)}</small></button>`;
      }
      return '';
    }
    if (!isSiteNeighbor(a, g) || site.kind !== 'field') return remembered;
    if (!contract) {
      return `<button type="button" class="ci-act locked" disabled><b>Подсобить на общем поле</b><small>Ожидает контракт С1.1 (PR #200) в движке</small></button>`;
    }
    const opt = queryOption('helpField', a.id, nowMin);
    if (!opt) return '';
    if (opt.ok) {
      const cost = buildCostSummary(opt, nowMin);
      const lbl = Number.isFinite(opt.until) ? `Подсобить на поле до ${fmtMin(opt.until)}` : 'Подсобить на поле';
      return `<button type="button" class="ci-act primary" data-ds-act="helpField" data-ds-who="${a.id}" data-ds-hover="${a.id}">
        <b>${esc(lbl)}</b><small>${esc(cost.walk)} · ${esc(cost.loss)}</small>
      </button>`;
    }
    if (opt.why && isSiteNeighbor(a, g)) {
      return `<button type="button" class="ci-act locked" disabled><b>Подсобить на поле</b><small>${esc(opt.why)}</small></button>`;
    }
    return '';
  }

  /* ----- 11. Hover & click handlers on 3D & 2D maps ----- */
  function setHover(id) {
    if (st.hoverId === id) return;
    st.hoverId = id;
    updateDayBar(true);
  }

  function onHover3D(e) {
    if (!S || !heroOn() || !dayWatch || !V3 || !V3.on || !V3.ready || V3.dragging) return;
    const now = performance.now();
    if (now - st.lastHoverMs < 55) return;
    st.lastHoverMs = now;
    const r = V3.ren.domElement.getBoundingClientRect();
    V3.ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    V3.ray.setFromCamera(V3.ptr, V3.cam);
    const hit = V3.ray.intersectObjects([V3.bodies, V3.heads])[0];
    let person = hit && V3.ids && V3.ids[hit.instanceId] != null ? S._a.get(V3.ids[hit.instanceId]) : null;
    if (!person && V3.ground) {
      const hitG = V3.ray.intersectObject(V3.ground)[0];
      if (hitG && typeof pickPersonNear === 'function') {
        const camDist = V3.cam.position.distanceTo(hitG.point);
        person = pickPersonNear(hitG.point.x, hitG.point.z, Math.max(4, Math.min(14, camDist * 0.012)));
      }
    }
    if (person) {
      const cand = findCandidate(person.id);
      if (cand && (cand.opt?.ok || cand.isSiteWorker)) {
        setHover(person.id);
        return;
      }
    }
    setHover(null);
  }

  function onHover2D(e) {
    if (!S || !heroOn() || !dayWatch || (V3 && V3.on)) return;
    const now = performance.now();
    if (now - st.lastHoverMs < 55) return;
    st.lastHoverMs = now;
    const r = cv.getBoundingClientRect(), dx = cv.width / Math.max(1, r.width);
    const x = ((e.clientX - r.left) * dx - T.ox) / T.k, y = ((e.clientY - r.top) * dx - T.oy) / T.k;
    let best = null, bd = 26 / Math.max(0.5, view.z);
    for (const c of scanCandidates(false)) {
      const p = personPos(c.a.id);
      if (!p) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bd) { bd = d; best = c.a.id; }
    }
    setHover(best);
  }

  function onLeave() {
    setHover(null);
  }

  // Intercept direct click on an eligible dayWork neighbor on the 3D/2D map to open trail inspection (no modal, no off-plan move)
  function onPersonClick(person) {
    if (!S || !heroOn() || !dayWatch || !person || document.body.classList.contains('full-ui')) return false;
    const site = S._g.get(person.group)?.site;
    if (site?.kind !== 'field') return false;
    const cand = findCandidate(person.id);
    if (!cand || (!cand.opt?.ok && !cand.isSiteWorker)) return false;
    st.forestPick = null;
    st.inspectId = person.id;
    st.hoverId = null;
    updateInspectPop(true);
    updateLead(true);
    updateDayBar(true);
    return true;
  }

  // Click on trees or forest terrain in 3D/2D to preview and order "Рубить здесь" (cutWood) in BOTH days & scene!
  function onForestClick(x, y, hitTree) {
    if (!mapActionsActive()) return false;
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x >= 1000 || y < 0 || y >= 1000) return false;
    if (!hitTree && !isForestWorldPoint(x, y)) {
      if (st.forestPick || st.fishPick || st.sitePick || st.mysteryPick) {
        clearMapPicks();
        updateInspectPop(true);
        updateLead(true);
        updateDayBar(true);
      }
      return false;
    }
    clearMapPicks();
    st.hoverId = null;
    st.forestEverPicked = true;
    st.forestPick = { x, y };
    updateInspectPop(true);
    updateLead(true);
    updateDayBar(true);
    return true;
  }

  // Л7а: Click on a river fishing spot (dock, ripples, or .l3fish plaque) to preview & order fishRiver
  function onRiverSpotClick(spot) {
    if (!mapActionsActive() || !spot) return false;
    clearMapPicks();
    st.hoverId = null;
    st.fishPick = { id: spot.id, x: spot.x, y: spot.y, kind: spot.kind, label: spot.label };
    updateInspectPop(true);
    updateLead(true);
    updateDayBar(true);
    return true;
  }

  // С1.1: Direct click on an active non-field construction site in hero's village to preview & order helpBuild
  function onSiteClickAt(x, y) {
    if (!mapActionsActive() || !S || !Number.isFinite(x) || !Number.isFinite(y)) return false;
    const h = heroA();
    const g = h && h.group != null && S._g && S._g.get(h.group);
    if (!g || !g.site || g.site.kind === 'field' || g.site.kind === 'clear') return false;
    if (Math.hypot(g.site.x - x, g.site.y - y) > 13.5) return false;
    clearMapPicks();
    st.hoverId = null;
    st.sitePick = { gid: g.id, siteId: g.site.id };
    updateInspectPop(true);
    updateLead(true);
    updateDayBar(true);
    return true;
  }

  // КМ11.3: Click on an unexplored mystery "?" badge in 3D to preview expedition route & "Сходить посмотреть"
  function onMysteryClick(key) {
    if (!mapActionsActive() || !key) return false;
    clearMapPicks();
    st.hoverId = null;
    st.mysteryPick = key;
    updateInspectPop(true);
    updateLead(true);
    updateDayBar(true);
    return true;
  }

  function onForecast() {
    clearOptCache();
    scanCandidates(true);
    updateLead(true);
    updateInspectPop(true);
    updateDayBar(true);
  }

  /* ----- 12. Quick launcher for the reference Roha & Miro scene (seed 5000, day 220, 09:00) ----- */
  function openRohaScene(opts = {}) {
    if (typeof world !== 'function' || typeof SIM === 'undefined') return null;
    playing = false;
    clockCredit = 0;
    introOpen = false;
    if (mainRunner.busy) mainRunner.reset();

    // Deterministic build matching docs/one-day-review/CHECK.md
    const w = SIM.newWorld(ROHA_SCENE.seed);
    while (w.tick < ROHA_SCENE.setupDay) SIM.step(w);
    SIM.setHero(w, ROHA_SCENE.heroId);
    const send = (kind, args) => SIM.queueDayIntent(w, { id: kind + w.tick, day: w.tick, revision: 1, kind, args });
    send('decide', { on: true });
    while (w.tick < ROHA_SCENE.day) {
      const q = SIM.heroAsks(w).asks[0];
      if (q) send('answer', { ask: q.id, opt: q.k === 'season' ? 'roof' : q.def, keep: true });
      SIM.step(w);
    }
    const targetMin = Number.isFinite(opts.minute) ? Math.floor(opts.minute) : ROHA_SCENE.minute;
    w.minute = 0;

    S = w;
    st.sceneSeed = w.seed;
    st.sceneDay = w.tick;
    st.focusScene = true;
    st.leadDismissed = false;
    st.summary = null;
    st.lastOrderRes = null;
    clearOptCache();
    st.pace = 1;
    st.skipUntil = null;
    st.inspectId = null;
    st.forestPick = null;
    st.hoverId = null;
    st.hoverBack = false;
    st.feedback = '';

    if (typeof resetView === 'function') resetView();
    S.minute = targetMin;
    if (typeof NB !== 'undefined') NB.until = 0;
    if (typeof resetChoiceUi === 'function') resetChoiceUi();
    if (typeof CAMP_HUD !== 'undefined' && CAMP_HUD.closeTitleScreen) CAMP_HUD.closeTitleScreen(false);
    document.body.classList.remove('camp-setup');
    document.body.classList.add('drawer-closed', 'day-scene-focus');
    if ($('focus')) $('focus').hidden = true;
    if (typeof heroWalkReset === 'function') heroWalkReset();

    // Lock steady live-day clock
    viewMode = 'scene';
    const spR = document.querySelector('input[name=sp][value="scene"]');
    if (spR) spR.checked = true;
    if (typeof syncMode === 'function') syncMode();
    if (typeof refreshDailyPlan === 'function') refreshDailyPlan();

    // Frame camera using the actual daytime spots: Miro at g.site (430, 210) and Roha at the forest edge (~381, 311)
    const roha = S._a.get(ROHA_SCENE.heroId);
    const miro = S._a.get(ROHA_SCENE.miroId);
    const gRoha = roha && S._g.get(roha.group);
    const rx = roha ? roha.x : 381, ry = roha ? roha.y : 311;
    const mx = gRoha && gRoha.site ? gRoha.site.x : (miro ? miro.x : 430);
    const my = gRoha && gRoha.site ? gRoha.site.y : (miro ? miro.y : 210);
    const fx = rx * 0.42 + mx * 0.58;
    const fy = ry * 0.28 + my * 0.72;
    const camDist = window.innerWidth <= 760 ? 370 : 265;
    if (typeof HW !== 'undefined') HW.framed = `${S.seed}:${ROHA_SCENE.heroId}`;
    follow = false;
    sel = null;
    st.pendingCam = { x: fx, y: fy, dist: camDist };
    if (V3 && V3.on && V3.ready && typeof fly3D === 'function') {
      fly3D(fx, fy, true, camDist);
      st.pendingCam = null;
    }
    vt = { x: fx, y: fy, z: 3.2 };
    view = { ...vt };

    snapshotDayBase();
    playing = !opts.paused;
    if (typeof syncPlay === 'function') syncPlay();
    if (typeof ui === 'function') ui(true);
    if (typeof CAMP_HUD !== 'undefined' && CAMP_HUD.update) CAMP_HUD.update(true);
    scanCandidates(true);
    updateSummary();
    updateLead(true);
    updateDayBar(true);
    return { seed: S.seed, tick: S.tick, minute: S.minute, hero: ROHA_SCENE.heroId, miro: ROHA_SCENE.miroId };
  }

  /* ----- 13. DOM event delegation ----- */
  function bindEvents() {
    document.addEventListener('click', ev => {
      if (ev.target.closest && ev.target.closest('[data-ds-hero-pin]')) {
        ev.preventDefault();
        ev.stopPropagation();
        const h = heroA(), p = h && personPos(h.id);
        if (p && V3 && V3.on && typeof fly3D === 'function') fly3D(p.x, p.y, false, 155);
        return;
      }
      const heroYard = ev.target.closest && ev.target.closest('[data-ds-hero-house]');
      if (heroYard) {
        ev.preventDefault();
        ev.stopPropagation();
        const [gid, hid] = String(heroYard.dataset.dsHeroHouse || '').split(':').map(Number);
        if (Number.isFinite(gid) && Number.isFinite(hid) && typeof selectHouseCard === 'function') {
          selectHouseCard(gid, hid);
        }
        return;
      }
      const focusMiro = ev.target.closest && ev.target.closest('[data-ds-focus-miro]');
      if (focusMiro) {
        ev.preventDefault();
        const id = +focusMiro.dataset.dsFocusMiro;
        st.forestPick = null;
        st.inspectId = id;
        st.hoverId = null;
        updateInspectPop(true);
        updateLead(true);
        updateDayBar(true);
        return;
      }
      if (ev.target.closest && ev.target.closest('[data-ds-lead-hide]')) {
        st.leadDismissed = true;
        updateLead(true);
        return;
      }
      if (ev.target.closest && ev.target.closest('[data-ds-play]')) {
        $('play')?.click();
        updateDayBar(true);
        return;
      }
      if (ev.target.closest && ev.target.closest('[data-ds-next-day]')) {
        advanceToNextMorning();
        return;
      }
      if (ev.target.closest && ev.target.closest('[data-ds-exit-day]')) {
        st.focusScene = false;
        st.summary = null;
        st.pendingCam = null;
        document.body.classList.remove('day-scene-focus', 'day-scene-clock');
        updateSummary();
        updateLead(true);
        if (typeof speedTo === 'function') speedTo('days');
        if (typeof focusHeroYard === 'function') focusHeroYard({ force: true });
        updateDayBar(true);
        if (typeof CAMP_HUD !== 'undefined' && CAMP_HUD.update) CAMP_HUD.update(true);
        return;
      }
      if (ev.target.closest && ev.target.closest('[data-ds-restart]')) {
        openRohaScene({ paused: true });
        return;
      }
      const stay = ev.target.closest?.('[data-ds-sum-stay]');
      if (stay) {
        if (stay.dataset.dsFollowAnswer && typeof startPersonFollow === 'function')
          startPersonFollow(+stay.dataset.dsFollowAnswer);
        st.summary = null;
        snapshotDayBase();
        updateSummary();
        updateLead(true);
        updateDayBar(true);
        return;
      }
      if (ev.target.closest && ev.target.closest('[data-ds-sum-next]')) {
        st.summary = null;
        snapshotDayBase();
        updateSummary();
        advanceToNextMorning();
        return;
      }
      if (ev.target.closest && ev.target.closest('[data-ds-sum-exit]')) {
        st.focusScene = false;
        st.summary = null;
        st.pendingCam = null;
        document.body.classList.remove('day-scene-focus', 'day-scene-clock');
        updateSummary();
        updateLead(true);
        if (typeof speedTo === 'function') speedTo('days');
        if (typeof focusHeroYard === 'function') focusHeroYard({ force: true });
        updateDayBar(true);
        if (typeof CAMP_HUD !== 'undefined' && CAMP_HUD.update) CAMP_HUD.update(true);
        return;
      }
      const pin = ev.target.closest && ev.target.closest('[data-ds-pin]');
      if (pin) {
        ev.preventDefault();
        ev.stopPropagation();
        const id = +pin.dataset.dsPin;
        st.forestPick = null;
        st.inspectId = st.inspectId === id ? null : id;
        st.hoverId = null;
        updateInspectPop(true);
        updateLead(true);
        updateDayBar(true);
        return;
      }
      const vilPin = ev.target.closest && ev.target.closest('[data-ds-villager]');
      if (vilPin) {
        ev.preventDefault();
        ev.stopPropagation();
        const id = +vilPin.dataset.dsVillager;
        st.shownPinIds.add(id);
        st.inspectId = null;
        st.forestPick = null;
        updateInspectPop(true);
        if (typeof selHouse !== 'undefined') selHouse = null;
        if (typeof selThing !== 'undefined') selThing = null;
        sel = id;
        followVillage = directed = null;
        if (typeof card === 'function') card(true);
        return;
      }
      const roofPickBtn = ev.target.closest && ev.target.closest('[data-ds-pick-roof]');
      if (roofPickBtn && S && heroOn() && typeof SIM.heroWork === 'function' && typeof heroOrder === 'function') {
        ev.preventDefault();
        ev.stopPropagation();
        const h = heroA(), hw = SIM.heroWork(S);
        const optRoof = hw && Array.isArray(hw.opts) ? hw.opts.find(o => o.opt === 'roof') : null;
        if (h && optRoof) {
          heroOrder('work', { by: h.id, since: hw.since, opt: 'roof', who: optRoof.who }, optRoof.label || 'Ставить свою избу').then(ok => {
            if (ok) {
              st.forestPick = null;
              st.feedback = 'С рассвета вы ставите свою избу — сможете выбирать лесосеку на карте.';
              st.feedbackAt = performance.now();
              if (typeof GUIDE !== 'undefined') { GUIDE.toast = 'С рассвета — ставите свою избу'; GUIDE.toastAt = S.tick; }
              updateInspectPop(true);
              if (typeof CAMP_HUD !== 'undefined' && CAMP_HUD.update) CAMP_HUD.update(true);
            }
          });
        }
        return;
      }
      const woodBtn = ev.target.closest && ev.target.closest('[data-ds-cut-wood]');
      if (woodBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        const wx = +woodBtn.dataset.dsX, wy = +woodBtn.dataset.dsY;
        if (Number.isFinite(wx) && Number.isFinite(wy)) issueWoodOrder(wx, wy);
        return;
      }
      const fishBtn = ev.target.closest && ev.target.closest('[data-ds-fish-spot]');
      if (fishBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        const sid = +fishBtn.dataset.dsFishSpot;
        if (Number.isFinite(sid)) issueFishOrder(sid);
        return;
      }
      const closeAfter = ev.target.closest && ev.target.closest('[data-ds-close-after]');
      if (closeAfter) {
        setTimeout(() => { clearMapPicks(); updateInspectPop(true); updateLead(true); updateDayBar(true); }, 60);
      }
      const actBtn = ev.target.closest && ev.target.closest('[data-ds-act]');
      if (actBtn) {
        ev.preventDefault();
        ev.stopPropagation();
        const kind = actBtn.dataset.dsAct;
        const who = actBtn.dataset.dsWho != null ? +actBtn.dataset.dsWho : undefined;
        const building = kind === 'helpBuild' ? { id: actBtn.dataset.dsSite, day: +actBtn.dataset.dsDay } : null;
        issueOrder(kind, who, building);
        return;
      }
      const closeBtn = ev.target.closest && ev.target.closest('[data-ds-close]');
      if (closeBtn) {
        clearMapPicks();
        updateInspectPop(true);
        updateLead(true);
        updateDayBar(true);
        return;
      }
      const cardBtn = ev.target.closest && ev.target.closest('[data-ds-card]');
      if (cardBtn) {
        const id = +cardBtn.dataset.dsCard;
        st.inspectId = null;
        updateInspectPop(true);
        if (typeof selHouse !== 'undefined') selHouse = null;
        if (typeof selThing !== 'undefined') selThing = null;
        sel = id;
        followVillage = directed = null;
        if (typeof card === 'function') card();
        return;
      }
      const paceBtn = ev.target.closest && ev.target.closest('[data-ds-pace]');
      if (paceBtn) {
        setPace(+paceBtn.dataset.dsPace);
        return;
      }
      const skipBtn = ev.target.closest && ev.target.closest('[data-ds-skip]');
      if (skipBtn) {
        if (st.skipUntil != null) { st.skipUntil = null; updateDayBar(true); }
        else skipToMinute(+skipBtn.dataset.dsSkip);
        return;
      }
      // Close trail pop when clicking empty UI outside pop/pin
      if ((st.inspectId != null || st.forestPick != null || st.fishPick != null || st.sitePick != null || st.mysteryPick != null) && !ev.target.closest?.('#dayScenePop') && !ev.target.closest?.('[data-ds-pin]')) {
        if (ev.target.closest?.('#campHud') || ev.target.closest?.('.drawer')) {
          clearMapPicks();
          updateInspectPop(true);
          updateLead(true);
          updateDayBar(true);
        }
      }
    });

    document.addEventListener('pointerover', ev => {
      const pin = ev.target.closest && ev.target.closest('[data-ds-pin]');
      if (pin) { setHover(+pin.dataset.dsPin); return; }
      const hov = ev.target.closest && ev.target.closest('[data-ds-hover]');
      if (hov) { setHover(+hov.dataset.dsHover); return; }
      if (ev.target.closest && ev.target.closest('[data-ds-hover-back]')) {
        st.hoverBack = true;
      }
    });

    document.addEventListener('pointerout', ev => {
      if (ev.target.closest && (ev.target.closest('[data-ds-pin]') || ev.target.closest('[data-ds-hover]'))) {
        setHover(null);
      }
      if (ev.target.closest && ev.target.closest('[data-ds-hover-back]')) {
        st.hoverBack = false;
      }
    });

    setInterval(() => {
      if (!mapActionsActive()) {
        updateLead(false);
        updateDayBar(false);
        updateInspectPop(false);
        return;
      }
      if (dayWatch) scanCandidates(false);
      updateLead(false);
      updateDayBar(false);
      updateInspectPop(false);
    }, 220);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindEvents, { once: true });
  else bindEvents();

  function pinnedPersonIds() {
    if (!mapActionsActive() || !st.shownPinIds || !st.shownPinIds.size) return null;
    return st.shownPinIds;
  }

  return {
    ownsMapWalk,
    pinnedPersonIds,
    appendHeroLogStack3D,
    heroLogPilePos,
    pickNearestForest,
    forestHintAvailable: () => !st.forestEverPicked && !st.focusScene && !activeTiming(),
    clockScale,
    clampTarget,
    resetSkip,
    render3D,
    draw2D,
    onHover3D,
    onHover2D,
    onLeave,
    onPersonClick,
    onForestClick,
    onRiverSpotClick,
    onSiteClickAt,
    onMysteryClick,
    onForecast,
    onDayChanged,
    heroActivityLabel,
    cardActionHtml,
    openRohaScene,
    issueOrder,
    issueWoodOrder,
    issueFishOrder,
    advanceToNextMorning,
    inspect: id => { clearMapPicks(); st.inspectId = id; scanCandidates(true); updateInspectPop(true); updateLead(true); updateDayBar(true); },
    pickForest: (x, y) => onForestClick(x, y, true),
    pickRiverSpot: sp => onRiverSpotClick(sp),
    state: () => ({
      pace: st.pace,
      skipUntil: st.skipUntil,
      inspectId: st.inspectId,
      forestPick: st.forestPick,
      fishPick: st.fishPick,
      sitePick: st.sitePick,
      mysteryPick: st.mysteryPick,
      hoverId: st.hoverId,
      hoverBack: st.hoverBack,
      hasContract: hasContract(),
      activeOrder: activeOrder(),
      candidates: st.candidates.map(c => ({ id: c.a.id, name: c.a.name, ok: !!c.opt?.ok, why: c.opt?.why || null, arrive: c.opt?.arrive ?? null, until: c.opt?.until ?? null }))
    })
  };
})();
