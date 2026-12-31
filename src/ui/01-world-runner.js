// A single-file page can use the same engine in its workers, including when opened from disk.
function engineSource() { return $('sim-source').textContent; }
function stepWorlds(worlds, days, deadline = Infinity) {
  for (let day = 0; day < days; day++) {
    for (const world of worlds) SIM.step(world);
    if (performance.now() >= deadline) break;
  }
}

function timedDuringDay(entries, tick) {
  const start = tick * SIM.DAY_MINUTES;
  return entries.filter(e => e.t === tick + 1 && SIM.eventTime(e) < start + SIM.DAY_MINUTES)
    .sort((a, b) => SIM.eventTime(a) - SIM.eventTime(b) || a.id - b.id);
}

function watchedEvent(event, watch) {
  if (!watch || event.id === watch.ignored || SIM.eventTime(event) < watch.time) return false;
  const kind = event.kind || event.type;
  const gathering = ['assembly', 'council', 'wedding', 'funeral', 'battle'].includes(kind) ||
    ((kind === 'rite' || kind === 'gov') && /свадьб|похорон|провожа|сход|вече/u.test(event.text.toLowerCase()));
  return gathering && (event.who?.includes(watch.person) || event.gs?.includes(watch.village));
}

// a question whose last day has come and which the player has not been called to yet (called: the ids he has, 49-choice)
function burningAsk(world, called) {
  return called && world.hero && world.hero.asks ? SIM.heroAsks(world).asks.find(x => x.left <= 1 && !called.includes(x.id)) : undefined;
}

function stepPlayback(world, days, watch, committed, deadline = Infinity, called = null) {
  const opening = watch ? SIM.serializeDay(world) : null;
  const flashes = [];
  for (let day = 0; day < days; day++) {
    const tick = world.tick, askId = world.hero?.askId || 0, evId = world.evId || 0, lifeId = world.hero?.lifeId || 0;
    if (day === 0 && committed) world = committed;
    else SIM.step(world);
    if (watch) {
      const event = timedDuringDay(world.events, tick).find(e => watchedEvent(e, watch));
      if (event) {
        // A rare match needs one replay to stop at its day's opening snapshot (keeping open-day drafts intact!).
        world = SIM.restore(opening);
        for (let passed = 0; passed < day; passed++) SIM.step(world);
        return { world, event, flashes };
      }
    }
    const start = tick * SIM.DAY_MINUTES, end = world.tick * SIM.DAY_MINUTES;
    for (const f of world.flashes) {
      const time = SIM.eventTime(f);
      if ((time > start && time <= end) || (f.t === world.tick && time === start)) flashes.push(f);
    }
    // A proposal may appear and expire in the same fast batch. Return its opening
    // dawn before advancing again; previously seen/postponed questions do not stop time.
    const ask = world.hero?.asks?.find(x => x.id > askId);
    // The hero's own wedding, trial or stand against the chief, a birth or a death in his house: the same, its card
    // belongs to its day, not to the end of the batch (49-life).
    let life = !!world.hero && (world.hero.lifeId || 0) !== lifeId;
    for (let i = evId + 1; !life && world.hero && i <= (world.evId || 0); i++) { const e = SIM.eventById(world, i); life = !!e && !e.secret && (['marriage', 'case', 'coup', 'exile', 'battle', 'ransom'].includes(e.type) && !!e.who?.includes(world.hero.id) || ['battle', 'ransom'].includes(e.type) && !!e.gs?.includes(world._a.get(world.hero.id)?.group)); }
    const due = burningAsk(world, called); // after EVERY step: no batch, whatever the pace, passes the last day of a question
    if (ask || life || due) return { world, flashes, ask: ask?.id, life, due: due?.id };
    if (world.sea && (world.sea.st === 'landing' || world.sea.st === 'leaving')) return { world, flashes, sea: world.sea.st }; // a boat touches a shore: the page changes worlds here (49-sea)
    if (performance.now() >= deadline) break;
  }
  flashes.sort((a, b) => SIM.eventTime(a) - SIM.eventTime(b) || a.id - b.id);
  return { world, flashes };
}

function backgroundWorlds(read, display) {
  let worker, pending, afterStep = [], localPrepared = null, revision = 0, forecastGen = 0, nextReqId = 1;
  let forecastWaiters = [];
  const cmdPending = new Map(), known = new Set();

  function flushForecast(val) {
    const list = forecastWaiters;
    forecastWaiters = [];
    for (const fn of list) fn?.(val);
  }
  function clearCmds() {
    for (const { resolve } of cmdPending.values()) resolve(null);
    cmdPending.clear();
  }
  function reset() {
    pending?.finish(false);
    pending = null;
    forecastGen++;
    flushForecast(null);
    localPrepared = null;
    // Разбор 6: an order the worker has not answered yet, in the same world: it is sent again to the world as it now is
    const again = [];
    for (const [id, c] of cmdPending) if (c.command && c.w === read()[0]) { again.push(c); cmdPending.delete(id); }
    clearCmds();
    revision++;
    // «За морем»: the texts of other islands go only when the other side has not got them (58-sea)
    if (worker) { known.clear(); worker.postMessage({ revision, snapshots: read().map(w => SIM.serializeDay(w)), isles: SIM.isleTexts(read()[0], known) }); }
    for (const c of again) c.resolve(runner.queueIntent({ ...c.command, day: read()[0].tick }));
    for (const f of afterStep.splice(0)) f(true); // another world drops the order; the same world takes it again
  }
  function fallback() {
    worker?.terminate();
    worker = null;
    pending?.finish(false);
    pending = null;
    forecastGen++;
    flushForecast(null);
    localPrepared = null;
    clearCmds();
    for (const f of afterStep.splice(0)) f();
  }
  function mirrorIntents(dayIntents, intentResults) {
    const w = read()[0];
    if (!w) return;
    if (dayIntents && dayIntents.length) w.dayIntents = dayIntents;
    else delete w.dayIntents;
    if (intentResults) w.intentResults = intentResults;
  }
  function mirrorDayWork(dayWork) {
    const w = read()[0];
    if (!w) return;
    if (dayWork != null && (!Array.isArray(dayWork) || dayWork.length)) w.dayWork = dayWork;
    else delete w.dayWork;
  }

  if (typeof Worker !== 'undefined') {
    const code = `
      let worlds, prepared; const known = new Set();
      ${stepWorlds.toString()}
      ${timedDuringDay.toString()}
      ${watchedEvent.toString()}
      ${burningAsk.toString()}
      ${stepPlayback.toString()}
      onmessage = ({ data }) => {
        if (data.snapshots) {
          SIM.isleKeep(data.isles); known.clear(); for (const k in data.isles || {}) known.add(k);
          worlds = data.snapshots.map(SIM.restore);
          prepared = null;
          return;
        }
        if (data.cmd) {
          const w0 = worlds && worlds[0];
          if (!w0) { postMessage({ revision: data.revision, reqId: data.reqId, view: null }); return; }
          if (data.cmd === 'queueIntent') {
            const view = SIM.queueDayIntent(w0, data.command);
            postMessage({ revision: data.revision, reqId: data.reqId, view,
              dayIntents: w0.dayIntents || null, intentResults: w0.intentResults || null });
            return;
          }
          if (data.cmd === 'cancelIntent') {
            const view = SIM.cancelDayIntent(w0, data.command);
            postMessage({ revision: data.revision, reqId: data.reqId, view,
              dayIntents: w0.dayIntents || null, intentResults: w0.intentResults || null });
            return;
          }
          if (data.cmd === 'setHero') {
            const hero = SIM.setHero(w0, data.heroId, data.inherit);
            prepared = null;
            postMessage({ revision: data.revision, reqId: data.reqId, hero });
            return;
          }
          if (data.cmd === 'orderDayWork') {
            if (typeof SIM.orderDayWork !== 'function') {
              postMessage({ revision: data.revision, reqId: data.reqId,
                result: { ok: false, why: 'Действия в течение дня пока не подключены в движке.' },
                dayWork: w0.dayWork ?? null });
              return;
            }
            const cmd = data.command && typeof data.command === 'object' ? { ...data.command } : {};
            if (!Number.isFinite(cmd.day)) cmd.day = w0.tick;
            if (Number.isFinite(data.minute)) cmd.minute = Math.floor(data.minute);
            const prevMin = w0.minute;
            if (Number.isFinite(cmd.minute)) w0.minute = cmd.minute;
            const result = SIM.orderDayWork(w0, cmd);
            w0.minute = prevMin;
            if (result && result.ok) prepared = null;
            postMessage({ revision: data.revision, reqId: data.reqId, result, dayWork: w0.dayWork ?? null });
            return;
          }
          if (data.cmd === 'stroll') { // «Выйти в деревню»: a deed done on the open day, at once (58-stroll)
            const result = SIM.strollCmd(w0, data.command);
            if (result.ok) prepared = null;
            postMessage({ revision: data.revision, reqId: data.reqId, result, snapshot: result.ok ? SIM.serialize(w0) : null });
            return;
          }
          if (data.cmd === 'snapshot') {
            const prevMin = w0.minute;
            if (Number.isFinite(data.minute)) w0.minute = data.minute;
            const snapshot = SIM.serialize(w0);
            w0.minute = prevMin;
            postMessage({ revision: data.revision, reqId: data.reqId, snapshot });
            return;
          }
          return;
        }
        worlds.forEach((world, i) => { world.params = data.params[i]; });
        if (data.forecast) {
          const { end, plans } = SIM.prepareDay(worlds[0]);
          prepared = { end, params: JSON.stringify(worlds[0].params) };
          const events = timedDuringDay(end.events, worlds[0].tick);
          const flashes = timedDuringDay(end.flashes, worlds[0].tick);
          const kidKeys = typeof SIM.kidPlanKeys === 'function' ? SIM.kidPlanKeys(end) : [];
          postMessage({ revision: data.revision, forecastGen: data.forecastGen, plans, kidKeys, events, flashes });
          return;
        }
        let days = data.days;
        // КМ1.2: Commit prepared forecast through SIM.commitPreparedDay so latest dayIntents & cancels apply atomically!
        const committed = days > 0 && prepared && prepared.params === JSON.stringify(worlds[0].params)
          ? SIM.commitPreparedDay(worlds[0], prepared.end)
          : null;
        let playback;
        if (data.playback) {
          playback = stepPlayback(worlds[0], days, data.playback.watch, committed, Infinity, data.playback.called);
          worlds[0] = playback.world;
        } else {
          if (days > 0 && committed) { worlds[0] = committed; days--; }
          stepWorlds(worlds, days);
        }
        prepared = null;
        postMessage({ revision: data.revision, snapshots: worlds.map(w => SIM.serializeDay(w)), isles: SIM.isleTexts(worlds[0], known),
          event: playback?.event, flashes: playback?.flashes, ask: playback?.ask, life: playback?.life, due: playback?.due });
      };
    `;
    const url = URL.createObjectURL(new Blob([engineSource(), code], { type: 'text/javascript' }));
    try {
      worker = new Worker(url);
      worker.onerror = fallback;
      worker.onmessageerror = fallback;
      worker.onmessage = ({ data }) => {
        if (data.revision !== revision) return;
        if (data.reqId) {
          const slot = cmdPending.get(data.reqId);
          if (!slot) return;
          cmdPending.delete(data.reqId);
          if (slot.kind === 'intent') {
            mirrorIntents(data.dayIntents, data.intentResults);
            slot.resolve(data.view);
          } else if (slot.kind === 'dayWork') {
            mirrorDayWork(data.dayWork);
            if (data.result && data.result.ok) localPrepared = null;
            slot.resolve(data.result);
          } else if (slot.kind === 'hero') {
            const w0 = read()[0];
            if (w0 && typeof SIM.setHero === 'function') SIM.setHero(w0, slot.heroId, slot.inherit);
            slot.resolve(data.hero);
          } else if (slot.kind === 'stroll') {
            if (data.snapshot && read()[0] === slot.w) strollWorld(SIM.restore(data.snapshot));
            slot.resolve(data.result);
          } else if (slot.kind === 'snapshot') {
            slot.resolve(data.snapshot);
          }
          return;
        }
        if (data.plans) {
          if (data.forecastGen != null && data.forecastGen !== forecastGen) return;
          flushForecast({ plans: data.plans, kidKeys: data.kidKeys || [], events: data.events, flashes: data.flashes });
          return;
        }
        if (!pending) return;
        const old = read(); SIM.isleKeep(data.isles); for (const k in data.isles || {}) known.add(k);
        const worlds = data.snapshots.map((snapshot, i) => {
          const world = SIM.restore(snapshot);
          world.params = old[i].params;
          return world;
        });
        const request = pending;
        pending = null;
        display(worlds);
        request.finish(true, data);
        for (const f of afterStep.splice(0)) f();
      };
    } catch (error) { fallback(); }
    finally { URL.revokeObjectURL(url); }
  }

  // the world after a deed of the walk: the same day, the same minute, the page's own switches
  function strollWorld(world) {
    const old = read()[0]; world.params = old.params; world.minute = old.minute; if (old.heroOrders) world.heroOrders = old.heroOrders;
    localPrepared = null; display([world]);
  }
  const runner = {
    reset,
    stroll(command) {
      const w = read()[0]; if (!w || pending) return Promise.resolve(null);
      forecastGen++; flushForecast(null);
      if (worker) return new Promise(resolve => {
        const reqId = nextReqId++; cmdPending.set(reqId, { kind: 'stroll', resolve, w });
        worker.postMessage({ revision, cmd: 'stroll', command, reqId });
      });
      const result = SIM.strollCmd(w, command); localPrepared = null; return Promise.resolve(result);
    },
    get busy() { return !!pending; },
    get hasWorker() { return !!worker; },
    queueIntent(command) {
      // the worker may already be a day ahead while it steps: the order waits for the step and goes to the new day
      // Разбор 6: a pause in the same world (reset, the page's world object unchanged) is no reason to drop the order the
      // player has just given — it goes to the world as it now stands; only another world (a load) drops it
      const w = read()[0];
      if (worker && pending) return new Promise(resolve => afterStep.push(drop => {
        if (drop && read()[0] !== w) { resolve(null); return; }
        if (drop) { const t = read()[0] ? read()[0].tick : command.day; resolve(runner.queueIntent({ ...command, day: t })); return; }
        const t = read()[0] ? read()[0].tick : command.day;
        resolve(runner.queueIntent(Number.isSafeInteger(command.day) && command.day < t ? { ...command, day: t } : command));
      }));
      if (worker) {
        return new Promise(resolve => {
          const reqId = nextReqId++;
          cmdPending.set(reqId, { kind: 'intent', resolve, command, w });
          worker.postMessage({ revision, cmd: 'queueIntent', command, reqId });
        });
      }
      const w0 = read()[0];
      return Promise.resolve(w0 ? SIM.queueDayIntent(w0, command) : null);
    },
    cancelIntent(command) {
      if (worker) {
        return new Promise(resolve => {
          const reqId = nextReqId++;
          cmdPending.set(reqId, { kind: 'intent', resolve });
          worker.postMessage({ revision, cmd: 'cancelIntent', command, reqId });
        });
      }
      const w0 = read()[0];
      return Promise.resolve(w0 ? SIM.cancelDayIntent(w0, command) : null);
    },
    setHero(heroId, inherit) {
      if (worker) {
        return new Promise(resolve => {
          const reqId = nextReqId++;
          cmdPending.set(reqId, { kind: 'hero', heroId, inherit, resolve });
          worker.postMessage({ revision, cmd: 'setHero', heroId, inherit, reqId });
        });
      }
      const w0 = read()[0];
      localPrepared = null;
      return Promise.resolve(w0 ? SIM.setHero(w0, heroId, inherit) : null);
    },
    snapshot(minute) {
      if (worker) {
        return new Promise(resolve => {
          const reqId = nextReqId++;
          cmdPending.set(reqId, { kind: 'snapshot', resolve });
          worker.postMessage({ revision, cmd: 'snapshot', minute, reqId });
        });
      }
      const w0 = read()[0];
      if (!w0) return Promise.resolve(null);
      const prevMin = w0.minute;
      if (Number.isFinite(minute)) w0.minute = minute;
      const snap = SIM.serialize(w0);
      w0.minute = prevMin;
      return Promise.resolve(snap);
    },
    orderDayWork(command, minute) {
      const cmd = command && typeof command === 'object' ? { ...command } : {};
      if (Number.isFinite(minute)) cmd.minute = Math.floor(minute);
      forecastGen++;
      flushForecast(null);
      if (worker) {
        return new Promise(resolve => {
          const reqId = nextReqId++;
          cmdPending.set(reqId, { kind: 'dayWork', resolve });
          worker.postMessage({ revision, cmd: 'orderDayWork', command: cmd, minute: cmd.minute, reqId });
        });
      }
      const w0 = read()[0];
      if (!w0 || typeof SIM.orderDayWork !== 'function') {
        return Promise.resolve({ ok: false, why: 'Действия в течение дня пока не подключены в движке.' });
      }
      if (!Number.isFinite(cmd.day)) cmd.day = w0.tick;
      const prevMin = w0.minute;
      if (Number.isFinite(cmd.minute)) w0.minute = cmd.minute;
      const result = SIM.orderDayWork(w0, cmd);
      w0.minute = prevMin;
      if (result && result.ok) localPrepared = null;
      return Promise.resolve(result);
    },
    viewIntent(id) {
      const w0 = read()[0];
      return w0 ? SIM.dayIntentView(w0, id) : null;
    },
    forecast(finish) {
      if (worker) {
        forecastWaiters.push(finish);
        if (forecastWaiters.length === 1) {
          worker.postMessage({ revision, forecast: true, forecastGen, params: read().map(world => world.params) });
        }
      } else {
        const world = read()[0], { end, plans } = SIM.prepareDay(world);
        localPrepared = { world, end, params: JSON.stringify(world.params) };
        const kidKeys = typeof SIM.kidPlanKeys === 'function' ? SIM.kidPlanKeys(end) : [];
        finish({ plans, kidKeys, events: timedDuringDay(end.events, world.tick), flashes: timedDuringDay(end.flashes, world.tick) });
      }
    },
    advance(days, finish, playback) {
      if (worker) {
        pending = { finish };
        worker.postMessage({ revision, days, playback, params: read().map(world => world.params) });
      } else {
        const worlds = read(), w0 = worlds[0];
        const committed = localPrepared && localPrepared.world === w0 && localPrepared.params === JSON.stringify(w0.params)
          ? SIM.commitPreparedDay(w0, localPrepared.end)
          : null;
        localPrepared = null;
        if (playback) {
          const result = stepPlayback(w0, days, playback.watch, committed, performance.now() + 8, playback.called);
          display([result.world]);
          finish(true, result);
        } else {
          let rem = days;
          if (rem > 0 && committed) { worlds[0] = committed; display(worlds); rem--; }
          stepWorlds(read(), rem, performance.now() + 8);
          finish(true);
        }
      }
    },
  };
  return runner;
}

const mainRunner = backgroundWorlds(() => [S], ([world]) => { S = world; if (typeof aimKeep === 'function') aimKeep(S); });
// tools/worker-check.mjs: is the worker counting the next day, and an order from the hero given at that moment
window.__labWorker = { busy: () => mainRunner.busy, reset: () => mainRunner.reset(), hasWorker: () => mainRunner.hasWorker,
  look: () => { const a = heroOn() && heroA(); return a ? heroOrder('look', { by: a.id, x: Math.round(a.x), y: Math.round(a.y) }, 'посмотреть двор') : null; },
  // Разбор 6: an order, and at once a pause in the same world (a card opens while the worker counts): is it kept?
  lookPaused: () => { const a = heroOn() && heroA(); if (!a) return null; const r = heroOrder('look', { by: a.id, x: Math.round(a.x), y: Math.round(a.y) }, 'посмотреть двор'); mainRunner.reset(); return r; } };
