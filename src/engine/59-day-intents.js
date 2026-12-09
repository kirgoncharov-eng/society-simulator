/* ---------- КМ1.2: player intentions at the day boundary ---------- */
const preparedDayEnds = new WeakMap();

function savedIntent(S, id) {
  const results = S.intentResults;
  return results && Object.hasOwn(results, id) ? results[id] : null;
}

function dayIntentView(S, id) {
  const result = savedIntent(S, id);
  if (result) return { ...result, result: { ...result.result } };
  const draft = S.dayIntents?.find(intent => intent.id === id);
  return draft ? { ...draft, ...(draft.offer && { offer: { ...draft.offer, ...(draft.offer.partner && { partner: { ...draft.offer.partner } }) } }) } : null;
}

function stageDayIntent(S, command, cancelled) {
  const { id, day, revision } = command ?? {};
  if (typeof id !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,79}$/.test(id)) return null;
  if (savedIntent(S, id)) return dayIntentView(S, id);
  if (day !== S.tick || !Number.isSafeInteger(revision) || revision < 1) return null;
  const index = S.dayIntents?.findIndex(intent => intent.id === id) ?? -1;
  if (index >= 0 && S.dayIntents[index].revision >= revision) return dayIntentView(S, id);

  const draft = { id, day, revision, status: cancelled ? 'cancelled' : 'draft' };
  if (!cancelled) {
    if (command.kind !== 'mill' || !command.offer) return null;
    const { from, to, grain = 0, days = 0, rent, years, until, partner } = command.offer;
    if (![from, to].every(value => Number.isSafeInteger(value) && value > 0) ||
        ![grain, days, rent, years].every(Number.isFinite) ||
        (until !== undefined && !Number.isSafeInteger(until))) return null;
    // КМ1.6: a neighbouring village's share in the mill
    let share;
    if (partner !== undefined) {
      const { group, wood = 0, grain: pg = 0 } = partner || {};
      if (!Number.isSafeInteger(group) || group <= 0 || ![wood, pg].every(Number.isFinite)) return null;
      share = { group, wood, grain: pg };
    }
    draft.offer = { kind: 'mill', from, to, grain, days, rent, years, ...(until !== undefined && { until }), ...(share && { partner: share }) };
  }
  if (index >= 0) S.dayIntents[index] = draft;
  else (S.dayIntents ||= []).push(draft);
  return dayIntentView(S, id);
}

function queueDayIntent(S, command) { return stageDayIntent(S, command, false); }
function cancelDayIntent(S, command) { return stageDayIntent(S, command, true); }

function applyDayIntents(S) {
  const drafts = S.dayIntents.slice().sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  for (const { id, day, revision, status, offer } of drafts) {
    if (status !== 'draft' || day !== S.tick - 1 || savedIntent(S, id)) continue;
    const result = propose(S, offer);
    (S.intentResults ||= Object.create(null))[id] = {
      id, day, revision, status: result.ok ? 'submitted' : 'rejected', result
    };
  }
  delete S.dayIntents;
}

function advanceDay(S, plans) {
  step(S, plans);
  if (S.dayIntents) applyDayIntents(S);
}

function commitPreparedDay(S, end) {
  const prepared = preparedDayEnds.get(S);
  if (!prepared || prepared.end !== end || end.tick !== S.tick + 1 ||
      prepared.params !== JSON.stringify(S.params)) return null;
  preparedDayEnds.delete(S);
  // A draft may have arrived or changed since the copy was made in prepareDay.
  if (S.dayIntents) {
    end.dayIntents = S.dayIntents;
    applyDayIntents(end);
  } else if (end.dayIntents) delete end.dayIntents;
  return end;
}
