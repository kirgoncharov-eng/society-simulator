const MODE_DAY_MS = { chapter: 600000, scene: 600000, days: 150000 / 360, years: 30000 / 360, centuries: 1500 / 360 };
// A day of the campaign at 1× (49-pace: 3× and 12× divide it). The observer's «Дни» stay an overview, a year in 150 s (Ч3).
let campDayMs = 2000;
const CAMP_BATCH = 6; // days: a slow machine lets the pace drop rather than leap over weeks
const modeDayMs = mode => mode === 'days' && typeof heroOn === 'function' && heroOn() ? campDayMs : MODE_DAY_MS[mode];
const dayClock = $('dayClock'), nightShade = $('nightShade');
const campfires = new Map(), markedFlashes = new Set();
const clockNow = () => S.tick * SIM.DAY_MINUTES + S.minute;
let viewMode = 'years', effectiveMode = viewMode, clockCredit = 0;
let routineWorld, routineTick, routineSeed = null, dailyRoutesTick = -1, projection, dailyRoutes = new Map(), dailyKidKeys = [];
let dailyNight = 0, dayWatch = false, directed, ignoredDirection, followVillage = null;
let chronicle, flashFloor = 0;

function hasExactDailyView() { return routineWorld === S && routineTick === S.tick && !!projection; }
function hasDailyView() {
  if (hasExactDailyView()) return true;
  // Double-buffered visual plans: keep yesterday's plans alive across the 1-3 frame worker forecast gap
  // so villagers, kids, and boats NEVER flicker or teleport on day boundaries!
  return dailyRoutes.size > 0 && routineSeed === S?.seed && Math.abs((S?.tick ?? -99) - dailyRoutesTick) <= 2;
}

function clockTime(minute) {
  return String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0');
}

function eventDate(event) {
  const time = SIM.eventTime(event);
  return SIM.date(Math.floor(time / SIM.DAY_MINUTES), S.climate) +
    (Number.isInteger(event.minute) ? ' · ' + clockTime(time % SIM.DAY_MINUTES) : '');
}

function visibleEvents() {
  const time = clockNow();
  const exactProj = hasExactDailyView() ? projection : null;
  const today = exactProj?.events || [];
  const shown = today.filter(e => SIM.eventTime(e) <= time);
  if (chronicle?.world === S && chronicle.tick === S.tick && chronicle.id === S.evId &&
      chronicle.projection === exactProj && chronicle.shown === shown.length) return chronicle.events;
  const events = new Map();
  for (const e of S.events) if (SIM.eventTime(e) <= time) events.set(e.id, e);
  for (const e of shown) events.set(e.id, e);
  let ordered = [...events.values()].sort((a, b) => SIM.eventTime(b) - SIM.eventTime(a) || b.id - a.id);
  if (typeof heroSeen === 'function') ordered = heroSeen(ordered); // КМ1.4: in the campaign, only what the hero knows
  chronicle = { world: S, tick: S.tick, id: S.evId, projection: exactProj, shown: shown.length, events: ordered };
  return ordered;
}

function visibleEvent(id) {
  const exactProj = hasExactDailyView() ? projection : null;
  let event = SIM.eventById(S, id) || exactProj?.events.find(e => e.id === id);
  if (typeof heroEvent === 'function') event = heroEvent(id, event);
  return event && SIM.eventTime(event) <= clockNow() ? event : null;
}

function addFlashes(entries, now) {
  for (const entry of entries) {
    const time = SIM.eventTime(entry);
    if (time <= flashFloor || time > clockNow() || markedFlashes.has(entry.id)) continue;
    markedFlashes.add(entry.id);
    if (entry.x != null) F.push({ ...entry, born: now });
  }
  if (markedFlashes.size > 512) {
    for (const id of markedFlashes) {
      markedFlashes.delete(id);
      if (markedFlashes.size <= 256) break;
    }
  }
  F = F.filter(f => now - f.born < 1400).slice(-40);
}

function resetPlayback() {
  routineWorld = undefined;
  routineSeed = null;
  dailyRoutesTick = -1;
  villageStops.clear();
  projection = chronicle = directed = ignoredDirection = null;
  dailyRoutes = new Map();
  dailyKidKeys = [];
  campfires.clear();
  markedFlashes.clear();
  flashFloor = clockNow();
  clockCredit = 0;
  if (typeof resetActors3D === 'function') resetActors3D();
}

function watchTarget() {
  const time = clockNow(), ignored = ignoredDirection;
  if (typeof heroWatch === 'function') { const h = heroWatch(time, ignored); if (h !== undefined) return h; } // КМ1.4
  if (!follow || !$('director').checked) return null;
  if (followVillage != null && S._g.has(followVillage)) return { village: followVillage, time, ignored };
  return S._a.has(sel) ? { person: sel, time, ignored } : null;
}

function followedPlace() {
  if (V3.on && HV.hand) return null; // the player is moving the view himself
  const yard = typeof heroViewPlace === 'function' && heroViewPlace();
  if (yard) return yard;
  if (!follow) return null;
  if (followVillage != null) return S._g.get(followVillage)?.home || null;
  if (typeof heroOn === 'function' && heroOn() && sel === S.hero.id && !dayWatch && typeof heroYardTarget === 'function') {
    return heroYardTarget(S);
  }
  if (V3.on && V3.actors) {
    const act = V3.actors.get(sel);
    if (act) return { x: act.x, y: act.z };
  }
  return D.get(sel);
}

function considerDirection(event) {
  if (!event || directed || !watchedEvent(event, watchTarget())) return;
  const time = SIM.eventTime(event);
  const dawn = Math.floor(time / SIM.DAY_MINUTES) * SIM.DAY_MINUTES;
  directed = { event, days: Math.max(dawn, time - 120), scene: Math.max(dawn, time - 30),
    end: time + 30, camera: false };
}

function directionTime(target) {
  if (!directed) return target;
  const now = clockNow();
  for (const mark of [directed.days, directed.scene, directed.end]) {
    if (now < mark && mark <= target) return mark;
  }
  return target;
}

function directedCamera() { return !!directed?.camera; }

function syncMode() {
  if (directed && (!watchTarget() || clockNow() >= directed.end)) directed = null;
  let mode = viewMode === 'chapter' && typeof chapterMode === 'function' ? chapterMode() : viewMode; // С3 (66-chapters)
  // СХ.1 «Сезон как ход»: the campaign has one mode of its own, «days» at the pace of the panel (49-pace); only the wait for an heir (centuries)
  // and the live day scene (scene) leave it
  if ((viewMode === 'years' || viewMode === 'chapter') && typeof heroOn === 'function' && heroOn()) mode = 'days';
  if (directed && clockNow() >= directed.days) {
    if (clockNow() >= directed.scene) {
      mode = 'scene';
      if (!directed.camera) {
        directed.camera = true;
        const { x, y } = directed.event;
        if (x != null && y != null) {
          const z = Math.max(2.2, vt.z);
          vt = { x, y, z };
          fly3D(x, y);
        }
      }
    } else if (MODE_DAY_MS[mode] < MODE_DAY_MS.days) mode = 'days';
  }
  if (mode !== effectiveMode) {
    effectiveMode = mode;
    clockCredit = 0;
    if (!reduce) plate.animate([{ opacity: 0.67 }, { opacity: 1 }], { duration: 600, easing: 'ease-out' });
  }
  dayWatch = mode === 'scene';
  plate.dataset.mode = mode;
  const hint = $('directorMode');
  const label = directed && clockNow() >= directed.days ? (dayWatch ? 'Режиссёр · Сцена' : 'Режиссёр · Дни') : '';
  if (hint.textContent !== label) hint.textContent = label;
}

function refreshDailyPlan() {
  routineWorld = null;
  projection = null;
  if (!mainRunner.busy) requestDailyView();
}

function requestDailyView() {
  const opening = S, tick = S.tick;
  routineWorld = opening;
  routineTick = tick;
  projection = null;
  // Clear stale plans only when switching islands or jumping far across days;
  // keep previous day's plans buffered across consecutive day transitions!
  if (routineSeed !== opening.seed || Math.abs(tick - dailyRoutesTick) > 2) {
    dailyRoutes = new Map();
    dailyKidKeys = [];
    campfires.clear();
  }
  mainRunner.forecast(result => {
    if (opening !== S || tick !== S.tick || !result) {
      if (routineWorld === opening && routineTick === tick) routineWorld = null;
      return;
    }
    projection = result;
    routineSeed = opening.seed;
    dailyRoutesTick = tick;
    dailyRoutes = result.plans;
    dailyKidKeys = result.kidKeys || [];
    campfires.clear();
    for (const a of S.agents) {
      const plan = dailyRoutes.get(a.id);
      if (plan && !plan.home && plan.leave !== null && a.group) campfires.set(a.group, plan.origin);
    }
    considerDirection(result.events.find(e => watchedEvent(e, watchTarget())));
    if (typeof DAY_SCENE !== 'undefined' && DAY_SCENE.onForecast) DAY_SCENE.onForecast(result);
    card();
  });
}

function advanceViewClock(dt) {
  syncMode();
  if (!playing) { CAMP_SPEED.k = 1; campGiveBack(); return; } // after any stop the pace is gathered anew
  const time = clockNow(), life = heroOn();
  if (life && effectiveMode !== 'scene') CAMP_SPEED.ran = true;
  let tempo = typeof chapterTempo === 'function' ? chapterTempo() : 1; // С3: daylight slow, night quick
  tempo *= campPace(dt); // 49-pace: the one multiplier of the campaign
  if (effectiveMode === 'scene' && typeof DAY_SCENE !== 'undefined' && DAY_SCENE.clockScale) {
    tempo *= DAY_SCENE.clockScale();
  }
  clockCredit = Math.min((life && effectiveMode === 'days' ? CAMP_BATCH : 30) * SIM.DAY_MINUTES, clockCredit + dt * tempo * SIM.DAY_MINUTES / modeDayMs(effectiveMode));
  if (mainRunner.busy) return;
  let target = directionTime(time + Math.floor(clockCredit));
  if (typeof chapterClamp === 'function') target = chapterClamp(target); // С3: the rewind stops before the next live day
  if (effectiveMode === 'scene' && typeof DAY_SCENE !== 'undefined' && DAY_SCENE.clampTarget) {
    target = DAY_SCENE.clampTarget(target);
  }
  if (target <= time) return;
  const targetDay = Math.floor(target / SIM.DAY_MINUTES);
  if (targetDay === S.tick) {
    if (!hasExactDailyView()) return;
    S.minute = target % SIM.DAY_MINUTES;
    clockCredit = Math.max(0, clockCredit - (target - time));
    syncMode();
    return;
  }

  // a term that has come while something else held the screen (or in a loaded saga): first the question, then the day
  if (life && choiceBurns() && stopForChoice()) return;
  // Keep the stop-frame checkpoints while fast modes calculate in batches.
  let days = Math.min(targetDay - S.tick, 30 - S.tick % 30);
  if (life) days = choiceDeadline(days); // a batch does not run over the last day of a question
  const startDay = S.tick, minute = S.minute;
  mainRunner.advance(days, (completed, result) => {
    if (!completed) return;
    routineWorld = null;
    projection = null;
    if (startDay === S.tick) S.minute = minute;
    clockCredit = Math.max(0, clockCredit - (clockNow() - time));
    considerDirection(result?.event);
    addFlashes(result?.flashes || [], performance.now());
    // Pause in the worker reply, not on the next (slower) panel refresh: the next batch may start before it. At every pace.
    if (!((result?.ask != null || result?.due != null) && stopForChoice(result.ask))) { choiceTick(); winCampCall(); }
    campTrouble();
    if (!playing) clockCredit = 0; // a stop: the days that were owed are not lived in one leap afterwards
    if (S.tick !== startDay) {
      dayAdvanced(true);
      if (typeof DAY_SCENE !== 'undefined' && DAY_SCENE.onDayChanged) DAY_SCENE.onDayChanged(startDay, S.tick);
      if (!mainRunner.busy && (dayWatch || effectiveMode === 'days')) requestDailyView();
    }
  }, { watch: directed ? null : watchTarget(), called: life ? choiceCalled() : null });
}

function routePixels(a) {
  if (V3.on && V3.ready) {
    const eye = V3.cam.position;
    const distance = Math.max(1, Math.hypot(a.x - eye.x, eye.y, a.y - eye.z));
    return plate.clientHeight / (2 * distance * Math.tan(V3.cam.fov * Math.PI / 360));
  }
  return Math.min(plate.clientWidth, plate.clientHeight) * view.z / 1000;
}

function agentLifeState(plan, minute) {
  if (!plan || typeof SIM.routineDoing !== 'function') return { doing: null, pose: 'stand' };
  const doing = SIM.routineDoing(plan, minute);
  const pose = (SIM.LIFE_POSE && SIM.LIFE_POSE[doing]) || (doing === 'walk' ? 'walk' : 'stand');
  return { doing, pose };
}

// Fast daylight is an overview. Do not race from a field to a door and back
// in one frame. Keep one observed stop across dawn, never across a new world.
// Exact positions for inspection and for any timed or player-directed trip.
const villageStops = new Map();
function villageOverview() {
  return playing && effectiveMode === 'days' && !directed;
}
function dailyStop(id, plan, a, now = 0) {
  if (!villageOverview() || !plan || (a && (a.war || a.car || a.relocation || a.escape))) {
    villageStops.delete(id);
    return null;
  }
  const prev = villageStops.get(id);
  const recent = prev && prev.home === plan.home && prev.tick <= S.tick && S.tick - prev.tick <= 1;
  const same = recent && prev.kind === plan.kind;
  // A forecast belongs to exactly one day. Reusing yesterday's minute with
  // today's clock would bring back the whole street at once.
  if (!hasExactDailyView()) {
    if (same) return prev;
    if (plan.sea || plan.workSegments || !a) return null;
    if (plan.kind === 'fish') return { ...plan.origin, doing: 'home', pose: 'stand', overview: true };
    return { x: a.x, y: a.y, doing: null, pose: 'stand', overview: true };
  }
  const stop = SIM.villageMoment(plan, id, S.tick, S.minute);
  if (!stop) { villageStops.delete(id); return null; }
  // A child who spent yesterday on the green should not flash back to
  // the doorstep at midnight. Give the new day time to establish itself.
  const wet = S.weather?.kind === 'rain' || S.weather?.kind === 'storm';
  if (same && !wet && prev.tick < S.tick && prev.doing !== 'work' && prev.pose !== 'inside' &&
      (stop.doing === 'yard' || stop.doing === 'home' || stop.doing === 'work') &&
      S.minute < Math.min(1140, prev.minute + 45)) return prev;
  if (stop.pending) {
    if (same) return prev;
    if (recent) return { ...prev, doing: null, pose: 'stand' };
    // After a voyage a.x still names yesterday's landing. A shore shift
    // starts at the actual doorstep, otherwise the crew visits the pier twice.
    const pos = a && plan.kind !== 'fish' ? a : plan.origin;
    return { x: pos.x, y: pos.y, doing: null, pose: 'stand', overview: true };
  }
  // Keep children under cover in bad weather, unless a real errand takes
  // them outside. Keep a clear distinction between a doorstep and a field.
  if (plan.home && (stop.doing === 'home' || stop.doing === 'yard') &&
      (wet || (SIM.seasonOf(S.tick, S.climate) === 0 && stop.doing === 'yard'))) stop.pose = 'inside';
  // Cut between distant stops under cover of a short dissolve. The only
  // position exposed to picking is the one currently on screen.
  if (recent && now && !reduce) {
    if (Math.hypot(stop.x - prev.x, stop.y - prev.y) > 8) {
      if (prev.outAt == null) {
        prev.outAt = now;
        prev.fromAlpha = prev.alpha ?? 1;
      }
      prev.alpha = prev.fromAlpha * Math.max(0, 1 - (now - prev.outAt) / 105);
      if (prev.alpha > 0) return prev;
      stop.inAt = now;
    } else stop.inAt = prev.inAt;
    if (stop.inAt != null) stop.alpha = Math.min(1, (now - stop.inAt) / 160);
  }
  stop.tick = S.tick; stop.home = plan.home; stop.kind = plan.kind; stop.overview = true;
  villageStops.set(id, stop);
  return stop;
}

function collectDailyKids(W0, now) {
  const out = [];
  if (SEA.on && SEA.set && SEA.set.kids) return SEA.set.kids; // a scene that has children of its own (49-sea-yonder)
  if (!W0 || !hasDailyView() || (!dayWatch && effectiveMode !== 'days')) return out;
  const keys = dailyKidKeys && dailyKidKeys.length ? dailyKidKeys : (typeof SIM.kidPlanKeys === 'function' ? SIM.kidPlanKeys(W0) : []);
  if (!keys.length) return out;
  const pos = { x: 0, y: 0 };
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i], plan = dailyRoutes.get(key);
    if (!plan || !plan.kid || plan.kind === 'carried' || plan.kind === 'riverFish') continue;
    const stop = dailyStop(key, plan, null, now);
    const { doing, pose } = stop || agentLifeState(plan, S.minute);
    if (doing === 'carried' || pose === 'inside') continue;
    if (stop) { pos.x = stop.x; pos.y = stop.y; }
    else SIM.routinePosition(plan, S.minute, pos);
    let x = pos.x, y = pos.y;
    if (plan.kind === 'beside') {
      const ang = ((plan.kid.born * 7 + (plan.kid.mother || 0) * 13 + i) % 12) * (Math.PI / 6);
      x += Math.cos(ang) * 2.4;
      y += Math.sin(ang) * 2.4;
    }
    const adult = (plan.with && W0._a.get(plan.with)) || (plan.kid.mother && W0._a.get(plan.kid.mother)) || (plan.kid.father && W0._a.get(plan.kid.father));
    const g = adult && adult.group ? W0._g.get(adult.group) : null;
    if (g && g.builds && (pose === 'play' || doing === 'water')) {
      // Keep children playing or fetching water outside the 3D stone well curb on the surrounding grass
      for (const b of g.builds) {
        if (b.kind !== 'well' || b.ruined) continue;
        const dx = x - b.x, dy = y - b.y, d = Math.hypot(dx, dy);
        const minR = pose === 'play' ? 6.4 : 4.8;
        if (d < minR) {
          const ang = d > 0.25 ? Math.atan2(dy, dx) : ((plan.kid.born * 0.73 + i * 2.39996) % 6.283);
          const ring = pose === 'play' ? (6.6 + (i % 5) * 1.45) : 5.0;
          x = b.x + Math.cos(ang) * ring;
          y = b.y + Math.sin(ang) * ring;
        }
      }
    }
    out.push({ key, plan, kid: plan.kid, x, y, doing, pose, overview: !!stop, alpha: stop?.alpha, g });
  }
  return out;
}

function drawAgentPosition(a, plan, p) {
  if (!plan) { p.x = a.x; p.y = a.y; return; }
  const hasVisits = !!plan.visits?.length;
  // Camera-independent smooth routing (zero zoom-triggered teleports!)
  const customPlan = !!(plan.workSegments || plan.legs || plan.segments || plan.dayWork || plan.custom);
  if (dayWatch) {
    if (plan.route || plan.sea || hasVisits || customPlan) SIM.routinePosition(plan, S.minute, p);
    else {
      const at = (S.minute < plan.arrive || (plan.leave !== null && S.minute >= plan.finish)) ? plan.origin : plan.destination;
      p.x = at.x; p.y = at.y;
    }
  } else if (effectiveMode === 'days') {
    if (customPlan || hasVisits || plan.route || plan.sea) {
      SIM.routinePosition(plan, S.minute, p);
    } else {
      const at = plan.destination || plan.origin || a;
      p.x = at.x; p.y = at.y;
    }
  } else {
    const at = plan.destination || a;
    p.x = at.x; p.y = at.y;
  }
}

function updateDailyView(now) {
  if (!mainRunner.busy && (routineWorld !== S || routineTick !== S.tick)) requestDailyView();
  const hour = dayWatch ? S.minute / 60 : 12;
  const light = SIM.daylightHours(S.tick);
  dailyNight = Math.max(0, Math.min(1, Math.max(light.sunrise - hour, hour - light.sunset) + 0.5));
  const name = hour < light.sunrise - 0.75 || hour >= light.sunset + 0.75 ? 'Ночь'
    : hour < light.sunrise + 2 ? 'Утро' : hour >= light.sunset - 2 ? 'Вечер' : 'День';
  const label = dayWatch ? `${clockTime(S.minute)} · ${name}` : '';
  if (dayClock.textContent !== label) dayClock.textContent = label;
  dayClock.hidden = !dayWatch;
  nightShade.hidden = (typeof V3 !== 'undefined' && V3.on) || dailyNight <= 0;
  nightShade.style.opacity = dailyNight * 0.48;
  if (!villageOverview()) villageStops.clear();
  for (const id of villageStops.keys()) if (!dailyRoutes.has(id)) villageStops.delete(id);
  for (const id of D.keys()) if (!S._a.has(id)) D.delete(id);
  const useDaily = (dayWatch || effectiveMode === 'days') && hasDailyView();
  for (const a of S.agents) {
    let p = D.get(a.id);
    if (!p) { p = { x: a.x, y: a.y }; D.set(a.id, p); }
    const plan = useDaily && dailyRoutes.get(a.id);
    p.stop = dailyStop(a.id, plan, a, now);
    if (p.stop) {
      p.x = p.stop.x; p.y = p.stop.y;
    } else if (effectiveMode === 'years') {
      const village = S._g.get(a.group), house = a.house && village?.houses.find(h => h.id === a.house && !h.ruined);
      const here = house || village?.home || a;
      p.x = here.x; p.y = here.y;
    } else drawAgentPosition(a, plan, p);
  }
  addFlashes(S.flashes, now);
  if (hasExactDailyView() && projection) addFlashes(projection.flashes, now);
  if (visibleEvents()[0]?.id !== lastEvt) updateChronicle();
}

function drawCampfires(px) {
  if (!dailyNight) return;
  for (const { x, y } of campfires.values()) {
    ctx.fillStyle = `rgba(243,140,48,${0.36 * dailyNight})`;
    ctx.beginPath(); ctx.arc(x, y, px(8), 0, 7); ctx.fill();
    ctx.fillStyle = `rgba(255,207,125,${dailyNight})`;
    ctx.beginPath(); ctx.arc(x, y, px(2), 0, 7); ctx.fill();
  }
}
