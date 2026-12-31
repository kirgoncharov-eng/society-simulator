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
  return draft ? { ...draft, ...(draft.args && { args: { ...draft.args } }), ...(draft.offer && { offer: { ...draft.offer, ...(draft.offer.partner && { partner: { ...draft.offer.partner } }) } }) } : null;
}

function stageDayIntent(S, command, cancelled) {
  const { id, day, revision } = command ?? {};
  if (typeof id !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,79}$/.test(id)) return null;
  if (savedIntent(S, id)) return dayIntentView(S, id);
  if (day !== S.tick || !Number.isSafeInteger(revision) || revision < 1) return null;
  const index = S.dayIntents?.findIndex(intent => intent.id === id) ?? -1;
  if (index >= 0 && S.dayIntents[index].revision >= revision) return dayIntentView(S, id);

  const draft = { id, day, revision, status: cancelled ? 'cancelled' : 'draft' };
  if (!cancelled && command.kind !== 'mill') {
    // КМ1.4: the hero's other commands go through the same queue: a ряд, a breach, how to answer a wrong, and the rest
    const spec = HERO_CMD[command.kind], args = command.args;
    if (!spec || !args || typeof args !== 'object') return null;
    const clean = {};
    for (const [k, type] of Object.entries(spec.args)) {
      const v = args[k];
      if (v === undefined || v === null) continue;
      if (type === 'id' ? !(Number.isSafeInteger(v) && v >= 0) : type === 'num' ? !Number.isFinite(v) :
          type === 'bool' ? typeof v !== 'boolean' : type === 'text' ? !(typeof v === 'string' && v.length >= 1 && v.length <= 200 && !/[\u0000-\u001f\u007f]/.test(v)) : type === 'key' ? !(typeof v === 'string' && /^[0-9:]{1,40}$/.test(v)) : !(Array.isArray(type) && type.includes(v))) return null;
      clean[k] = v;
    }
    draft.kind = command.kind; draft.args = clean;
  } else if (!cancelled) {
    if (!command.offer) return null;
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

// What the hero may order, and the argument types the queue accepts (anything else is refused before it is stored).
// Every command is applied at the day boundary by the same engine call a tool would use, so one seed with one record of
// intentions gives one world.
const HERO_CMD = {
  business: { args: { by: 'id', g: 'id', bid: 'text', kind: FOUND_SHOPS, x: 'num', y: 'num', ang: 'num', op: ['found', 'buy', 'match', 'sell', 'hire', 'release', 'expand', 'exit', 'return', 'batch', 'procure', 'buyFuel', 'supply', 'market', 'delegate', 'serve', 'upkeep', 'collect'],
    amount: 'num', owner: 'id', rev: 'id', who: 'id', price: 'num', pay: ['wage', 'share'] }, run: businessCmd },
  // Ш6: an explicit instruction for one matter, or appointment to one duty.
  daylife: { args: { by: 'id', rule: Object.keys(DAY_RULE), limit: 'num', duty: Object.keys(DAY_DUTY), who: 'id', off: 'bool' }, run: daylifeCmd },
  ryad: { args: { kind: ['pledge', 'share', 'shore', 'lodge'], from: 'id', to: 'id', field: 'id', house: 'key', grain: 'num', years: 'num', rent: 'num' },
    run: (S, o) => propose(S, o) },
  breach: { args: { deal: 'id', by: 'id' }, run: (S, o) => breachCmd(S, o) },
  grieve: { args: { deal: 'id', how: ['sue', 'feud', 'bear'] }, run: (S, o) => grieveCmd(S, o) },
  // КМ3: one's own trade — leave the community, keep a guide's stan, dig the sealed spring, take to the road, ask shelter, confess
  leave: { args: { by: 'id' }, run: (S, o) => leaveCmd(S, o) },
  guide: { args: { by: 'id' }, run: (S, o) => guideCmd(S, o) },
  seek: { args: { by: 'id' }, run: (S, o) => seekCmd(S, o) }, // 58-alone: without a village — to look for people, to raise one of his own
  settle: { args: { by: 'id' }, run: (S, o) => settleCmd(S, o) },
  dig: { args: { by: 'id', stop: 'bool' }, run: (S, o) => digCmd(S, o) },
  rob: { args: { by: 'id', stop: 'bool' }, run: (S, o) => robCmd(S, o) },
  asylum: { args: { by: 'id', to: 'id' }, run: (S, o) => asylumCmd(S, o) },
  confess: { args: { by: 'id', to: 'id' }, run: (S, o) => confessCmd(S, o) },
  // КМ4: the family — court, name a guardian, feed the children first, take the family elsewhere, name a minor heir
  court: { args: { by: 'id', to: 'id' }, run: (S, o) => courtCmd(S, o) },
  guardian: { args: { by: 'id', to: 'id' }, run: (S, o) => guardianCmd(S, o) },
  feed: { args: { by: 'id', stop: 'bool' }, run: (S, o) => feedCmd(S, o) },
  name: { args: { by: 'id', t: 'num', mo: 'id', nm: 'text' }, run: (S, o) => kidNameCmd(S, o) }, // 58-kidname: what to call the newborn
  move: { args: { by: 'id', to: 'id' }, run: (S, o) => moveCmd(S, o) },
  heir: { args: { t: 'num', sex: ['m', 'f'] }, run: (S, o) => heirCmd(S, o) },
  // ИВ8: the saga ends by the player's word (or the line is broken) — kept in the world, not in the page's copy of it
  end: { args: { how: ['stop', 'none'] }, run: (S, o) => endCmd(S, o) },
  // m81: the hero chooses where the world would have chosen for him
  decide: { args: { on: 'bool' }, run: (S, o) => decideCmd(S, o) },
  answer: { args: { ask: 'id', opt: ASK_OPT, keep: 'bool' }, run: (S, o) => answerCmd(S, o) },
  // КМ8: keep to the season's work without being asked every season — or give it up, or say when to be called
  work: { args: { by: 'id', since: 'id', opt: CHANGE_WORK, who: 'id' }, run: changeWork },
  habit: { args: { by: 'id', off: 'bool', low: 'num', till: 'num' }, run: (S, o) => habitCmd(S, o) },
  // m81: the road to power — win people over with a feast, stand against the leader at the gathering, lead your own away
  feast: { args: { by: 'id' }, run: (S, o) => feastCmd(S, o) },
  challenge: { args: { by: 'id' }, run: (S, o) => challengeCmd(S, o) },
  split: { args: { by: 'id' }, run: (S, o) => splitCmd(S, o) },
  // КМ10.1: help one who is close to standing with you — bread, a debt, a roof, a boat, hands, an old grudge
  favor: { args: { by: 'id', to: 'id', need: 'text' }, run: (S, o) => favorCmd(S, o) },
  look: { args: { by: 'id', x: 'num', y: 'num' }, run: (S, o) => lookCmd(S, o) }, // КМ11.3: go and see a spot
  // КМ12.1: a treaty with allies — make it or ask one more in (join), send one out or take your village out (leave)
  pact: { args: { by: 'id', op: ['join', 'leave'], g: 'id', share: ['low', 'high'] }, run: (S, o) => pactCmd(S, o) },
  // КМ10.2: ask one of weight to vouch for you before the gathering
  vouch: { args: { by: 'id', to: 'id' }, run: (S, o) => vouchCmd(S, o) },
  // КМ10.3: promise the village something before the gathering; as chief the word is the terms of your rule
  promise: { args: { by: 'id', k: ['share', 'raid', 'custom', 'houses'] }, run: (S, o) => promiseCmd(S, o) },
  // Ш3: taking someone into one's confidence, or just passing a story on
  reveal: { args: { by: 'id', to: 'id', id: 'id' }, run: (S, o) => confidenceCmd(S, o, false) },
  tell: { args: { by: 'id', to: 'id', id: 'id' }, run: (S, o) => confidenceCmd(S, o, true) },
  // Ш1 «Слова»: give a word to a person (at a meeting, before witnesses or eye to eye), keep it, take it back
  oath: { args: { by: 'id', to: 'id', k: ['grain', 'vow', 'vote', 'testament', 'ban', 'silence'], secret: 'id', v: 'num', days: 'num', open: 'bool' }, run: (S, o) => oathCmd(S, o) },
  oathkeep: { args: { by: 'id', to: 'id', id: 'id' }, run: (S, o) => oathKeepCmd(S, o) },
  oathoff: { args: { by: 'id', id: 'id' }, run: (S, o) => oathOffCmd(S, o) },
  // m84: a chief sets his own share of the common grain
  share: { args: { by: 'id', lvl: ['low', 'mid', 'high'] }, run: (S, o) => shareCmd(S, o) },
  // Дело вождя: the chief sets the village to a new work now, or gives grain from his own store to the common granary
  chief: { args: { by: 'id', k: ['rule', 'raid', 'peace', 'retinue', 'field', 'granary', 'palisade', 'tower', 'fboat', 'workshop', 'bath', 'shrine'] }, run: (S, o) => chiefCmd(S, o) },
  give: { args: { by: 'id', v: 'num' }, run: (S, o) => giveCmd(S, o) },
  home: { args: { by: 'id' }, run: (S, o) => homeCmd(S, o) },
  svaty: { args: { by: 'id', to: 'id' }, run: (S, o) => svatyCmd(S, o) },
  vira: { args: { by: 'id', to: 'id' }, run: (S, o) => viraCmd(S, o) },
  shrine: { args: { by: 'id' }, run: (S, o) => priestCmd(S, o, 'gift') },
  convert: { args: { by: 'id' }, run: (S, o) => priestCmd(S, o, 'faith') },
  unpriest: { args: { by: 'id' }, run: (S, o) => priestCmd(S, o, 'off') },
  kinbread: { args: { by: 'id', to: 'id' }, run: (S, o) => spendCmd(S, o, 'kinbread') },
  wed: { args: { by: 'id', to: 'id' }, run: (S, o) => spendCmd(S, o, 'wed') },
  dole: { args: { by: 'id', v: 'num' }, run: (S, o) => spendCmd(S, o, 'dole') },
  sea: { args: { by: 'num', op: SEA_OPS, id: 'id', v: 'num', k: 'text', to: 'num' }, run: (S, o) => seaCmd(S, o) }, // «За морем» (58-sea); by: a guest's id has a minus
  near: { args: { by: 'id', id: 'id' }, run: (S, o) => nearCmd(S, o) }, // «Соседи»: he goes where something has happened (58-neighbours)
  dusk: { args: { by: 'id', id: 'num' }, run: (S, o) => duskCmd(S, o) }, // «Успеть»: he goes to one with whom something is not finished (58-dusk)
  elder: { args: { by: 'id' }, run: (S, o) => elderCmd(S, o) }, // «Старший на острове» (58-elder)
  visit: { args: { by: 'id', to: 'id' }, run: (S, o) => visitCmd(S, o) },
  mut: { args: { by: 'id', to: 'id' }, run: (S, o) => mutCmd(S, o) }, // «Против вас» (58-mut): an evening at one of them, or at the rival's
  bowl: { args: { by: 'id', to: ['full', 'kids', 'half', 'third'] }, run: (S, o) => bowlCmd(S, o) }, // «Голодная зима» (58-hungry): how much goes into a bowl
  haul: { args: { by: 'id' }, run: (S, o) => haulCmd(S, o) },
  raise: { args: { by: 'id', op: ['start', 'stop', 'hire', 'call', 'use'], k: RAISE_ALL, common: 'bool', x: 'num', y: 'num', ang: 'num', logs: 'num', grain: 'num', bid: 'text', act: RAISE_ACTS, to: 'id' }, run: (S, o) => raiseCmd(S, o) }, // «Строю сам» (58-raise)
  call: { args: { by: 'id' }, run: (S, o) => callCmd(S, o) }, // «Позвать людей» (58-scenes-call)
  fold: { args: { by: 'id', to: 'id' }, run: (S, o) => foldCmd(S, o) },
  word: { args: { by: 'id', text: 'text' }, run: (S, o) => wordCmd(S, o) } // «Слово героя» К1 (58-word)
};
function queueDayIntent(S, command) { return stageDayIntent(S, command, false); }
function cancelDayIntent(S, command) { return stageDayIntent(S, command, true); }

function applyDayIntents(S) {
  const drafts = S.dayIntents.slice().sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  for (const { id, day, revision, status, offer, kind, args } of drafts) {
    if (status !== 'draft' || day !== S.tick - 1 || savedIntent(S, id)) continue;
    const result = args ? meetRun(S, kind, args) : propose(S, offer); // КМ11.1: a request to a person is a visit
    (S.intentResults ||= Object.create(null))[id] = {
      id, day, revision, status: result.ok ? 'submitted' : 'rejected', result
    };
  }
  delete S.dayIntents;
}

function advanceDay(S, plans) {
  step(S, plans);
  if (S.dayIntents) applyDayIntents(S);
  if (S.hero) { wooLapse(S); nineLapse(S); if (tableOn(S)) S.hero.asks = []; askExpire(S); } // «Одна зима»: while the scheme runs, no other question comes
  if (S.hero?.daylife) daylifeClose(S);
}

function commitPreparedDay(S, end) {
  const prepared = preparedDayEnds.get(S);
  if (!prepared || prepared.end !== end || end.tick !== S.tick + 1 ||
      prepared.params !== JSON.stringify(S.params) || prepared.dayWork !== S.dayWork) return null;
  preparedDayEnds.delete(S);
  // A draft may have arrived or changed since the copy was made in prepareDay.
  if (S.dayIntents) {
    end.dayIntents = S.dayIntents;
    applyDayIntents(end);
  } else if (end.dayIntents) delete end.dayIntents;
  if (end.hero) { if (tableOn(end)) end.hero.asks = []; askExpire(end); }
  if (end.hero?.daylife) daylifeClose(end);
  return end;
}
