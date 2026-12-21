// Ш6. Only the hero can opt in. Each policy covers a specific kind of request, never its default.
const DAY_DUTY = { yard: 'двор', work: 'промысел', build: 'стройка' };
const DAY_RULE = {
  repeat: 'Продолжать прежнее дело на сезон',
  noLoan: 'Не давать зерно под заклад',
  noPawn: 'Не закладывать свой двор и поле',
  aid: 'Помогать соседям хлебом в пределах запаса на сезон',
  lodge: 'Проситься на постой в пределах годовой платы',
  guests: 'Пускать на постой', share: 'Отдавать поле исполу',
  orders: 'Брать заказы и носить вести',
  foreman: 'Браться за надзор на стройке',
  timber: 'Беречь брёвна для своей избы',
  sell: 'Продавать общине три лишних воза за меру зерна'
};
const DAY_REPEAT = ['serve', 'roof', 'field', 'hunt', 'guard', 'trade', 'teach'];
const DAY_CASE = { hungry: 'yard', order: 'work', errand: 'work', foreman: 'build', giveLogs: 'build', leaderLogs: 'build' };
const dayLimit = k => k === 'aid' || k === 'lodge';
const dayRound = v => Math.round(v * 100) / 100;
function dayAvailable(S, a, m) {
  return !!(a && m && a !== m && a.group && a.group === m.group && m.age >= 16 &&
    !m.captive && !m.thrall && !awayOf(S, m));
}
function daylifeBusy(S, id) {
  const H = S.hero, D = H?.daylife;
  return shopBusy(S, id) || !!(D && !H.dead && Object.values(D.stewards).some(x => x.id === id) &&
    dayAvailable(S, S._a.get(H.id), S._a.get(id)));
}
function daySnapshot(S, a) {
  // Include both directions, even if the other side only starts to trust us this season.
  const trust = {};
  for (const m of S.agents) if (m !== a && (m.trust[a.id] || a.trust[m.id])) trust[m.id] = [m.trust[a.id] || 0, a.trust[m.id] || 0];
  return { key: seasonKey(S), s: seasonOf(S.tick, S.climate), from: S.tick, grain: a.wealth,
    logs: S.hero.logs || 0, trust, given: 0, lines: [] };
}
function daylifeStart(S, a) {
  return S.hero.daylife ||= { rules: {}, stewards: {}, current: daySnapshot(S, a), season: null, pending: [] };
}
function daylifeCmd(S, o) {
  const a = heroDeciding(S), H = S.hero;
  if (!a || a.id !== o.by) return { ok: false, why: 'уклад задаёт сам хозяин двора' };
  const rule = o.rule, duty = o.duty, off = o.off === true;
  if (!!rule === !!duty || (rule && o.who != null) || (off && (o.who != null || o.limit != null)) ||
      (o.limit != null && !dayLimit(rule))) return { ok: false, why: 'выберите одно правило или одно поручение' };
  if (off && !(rule ? H.daylife?.rules[rule] : H.daylife?.stewards[duty])) return { ok: false, why: 'такого распоряжения нет' };
  if (!off && dayLimit(rule) && !(o.limit > 0 && o.limit <= 100 && Number.isInteger(o.limit * 10)))
    return { ok: false, why: 'укажите от десятой доли до ста мер с точностью до десятой' };
  const m = S._a.get(o.who);
  if (!off && duty) {
    if (!dayAvailable(S, a, m) || !meetOf(S, a, m).ok) return { ok: false, why: 'нужен свободный взрослый из вашей деревни, с которым можно встретиться' };
    if (daylifeBusy(S, m.id)) return { ok: false, why: 'у этого человека уже есть поручение' };
    if (H.daylife?.stewards[duty]) return { ok: false, why: 'сначала отзовите прежнее поручение' };
  }
  const D = daylifeStart(S, a);
  if (off) delete (rule ? D.rules : D.stewards)[rule || duty];
  else if (rule) D.rules[rule] = o.limit ?? true;
  else D.stewards[duty] = { id: m.id, name: m.name, since: S.tick };
  return { ok: true };
}
function dayReport(S, a, C, until) {
  const changes = [];
  for (const m of S.agents) {
    if (m === a) continue;
    const [old, self] = C.trust[m.id] || [0, 0];
    const d = dayRound((m.trust[a.id] || 0) - old), mine = dayRound((a.trust[m.id] || 0) - self);
    if (d || mine) changes.push({ id: m.id, name: m.name, towardHero: Math.sign(d), towardThem: Math.sign(mine),
      text: [d && (m.name + (d > 0 ? ' доверяет вам больше' : ' доверяет вам меньше')),
        mine && ('вы ' + (mine > 0 ? 'больше' : 'меньше') + ' доверяете ' + dat(m))].filter(Boolean).join(', ') });
  }
  const grain = dayRound(a.wealth - C.grain), logs = dayRound((S.hero.logs || 0) - C.logs);
  return { key: C.key, title: 'Итог сезона · ' + SEASON_NOM[C.s], from: C.from, until, grain, logs,
    given: dayRound(C.given), lines: C.books ? C.lines.concat(C.books.map(shopSummary)) : C.lines, changes };
}
function heroDaylife(S) {
  const H = S.hero, D = H?.daylife, a = H && !H.dead && S._a.get(H.id);
  const rules = Object.entries(DAY_RULE).map(([rule, text]) => ({ rule, text, on: !!D?.rules[rule],
    ...(dayLimit(rule) && { limit: D?.rules[rule] ?? null }) }));
  const stewards = Object.entries(DAY_DUTY).map(([duty, text]) => ({ duty, text,
    ...(D?.stewards[duty] && daylifeBusy(S, D.stewards[duty].id) ? D.stewards[duty] : { id: null }) }));
  const season = D?.season || null;
  return { rules, stewards, season: season && { ...season, lines: season.lines.map(l => ({ ...l })), changes: season.changes.map(c => ({ ...c })) },
    current: D && a ? D.current.lines.map(l => ({ ...l })) : [] };
}
// The chief can buy real timber for the village only when the hero offers a surplus.
function dayCanSell(S, a, g, L) {
  return !!(g && L && g.leader === L.id && L !== a && L.wealth >= 1 && (S.hero.logs || 0) >= roofCost(g) + 3);
}
function dayRequest(S, a, x) {
  if (x.k === 'scene') return null;
  const H = S.hero, g = S._g.get(a.group);
  if (!g?.home || g.dead || (x.who != null && !S._a.has(x.who))) return null;
  if (x.k === 'season') {
    const last = H.seasons?.at(-1);
    if (x.reconsider || g.leader === a.id || H.task || !last || last.key !== seasonKey(S) - 1 || !DAY_REPEAT.includes(last.k) ||
        g.thirst || g.sick || S.events.some(e => e.type === 'famine' && S.tick - e.t < 90 && e.gs?.includes(g.id)) || x.s !== seasonOf(S.tick, S.climate)) return null;
    return { k: 'repeat', opt: last.k };
  }
  if (x.k === 'pledge') return { k: 'noPawn', opt: 'no' };
  if (x.k === 'lodge' && !a.house) return { k: 'lodge', duty: 'yard', cost: x.rent };
  if (x.k === 'ryadIn') {
    const d = dealById(S, x.deal);
    if (!d || d.state !== 'offer' || d.heroSay || !S._a.has(d.from)) return null;
    if (d.kind === 'pledge') return { k: 'noLoan', duty: 'yard', gift: Math.round(d.grain * 5) / 10 };
    if (d.kind === 'lodge' || d.kind === 'share') return { k: d.kind === 'lodge' ? 'guests' : 'share', duty: 'yard', opt: 'yes' };
  }
  if (x.k !== 'case' || !Object.hasOwn(DAY_CASE, x.c) || !H.task || H.task.t > x.t || H.task.key !== seasonKey(S)) return null;
  const duty = DAY_CASE[x.c];
  if (x.c === 'hungry') return { k: 'aid', duty, gift: 1 };
  if (x.c === 'leaderLogs' && x.opts.some(p => p[0] === 'c') && dayCanSell(S, a, g, S._a.get(x.who)))
    return { k: 'sell', duty, opt: 'c' };
  if (x.c === 'giveLogs' || x.c === 'leaderLogs') return { k: 'timber', duty, opt: 'b' };
  return { k: x.c === 'foreman' ? 'foreman' : 'orders', duty, opt: 'a' };
}
function dayPolicy(S, a, x, req) {
  const D = S.hero.daylife, R = D.rules;
  let { k, opt, gift } = req;
  const steward = D.stewards[req.duty];
  if (steward) {
    const m = S._a.get(steward.id);
    if (!dayAvailable(S, a, m) || m.id === x.who) return null;
    return { m, duty: req.duty };
  }
  if (gift && R.aid && (k === 'aid' || x.opts.some(p => p[0] === 'gift'))) {
    const room = dayRound(D.current.given + gift) <= R.aid && a.wealth >= gift;
    if (room) return { opt: k === 'aid' ? 'a' : 'gift', why: 'помощь соседям до ' + lessM(R.aid) + ' за сезон', given: gift };
    if (k === 'aid') return { opt: 'b', why: a.wealth < gift ? 'не хватает своего хлеба' : 'исчерпана помощь на сезон' };
  }
  if (k === 'sell' && !R.sell) { k = 'timber'; opt = 'b'; }
  if (!R[k]) return null;
  if (k === 'noLoan') opt = 'no';
  if (k === 'lodge') opt = req.cost <= R.lodge ? 'yes' : 'no';
  return opt && x.opts.some(p => p[0] === opt) ? { opt, why: DAY_RULE[k] + (k === 'lodge' ? ' до ' + lessM(R.lodge) : '') } : null;
}
// Managers have discretion only over a small list of everyday matters. They cannot pledge the hero's land.
function daySteward(S, a, x, req, m) {
  const trust = m.trust[a.id] || 0, ambition = m.ambition;
  const honest = clamp((m.norm + m.coop) / 2 - Math.min(0.4, (m.oathsBroken || 0) * 0.15), 0, 1);
  const kind = honest + trust * 0.4 > 0.45 + ambition * 0.25;
  const key = 'daylife:' + m.id + ':' + req.duty;
  const err = dramaRoll(S, key + ':mistake') < clamp((1 - m.skill) * 0.16 - trust * 0.08, 0, 0.25);
  let opt, why;
  if (req.gift) {
    const can = a.wealth >= req.gift + 3 && (req.k === 'aid' || x.opts.some(p => p[0] === 'gift'));
    const give = can && (err ? !kind : kind);
    opt = req.k === 'aid' ? (give ? 'a' : 'b') : (give ? 'gift' : 'no');
    why = !can ? 'берегли хлеб для двора' : give ? 'у соседа беда' : 'не захотели отдавать хлеб даром';
  } else if (req.k === 'timber') {
    const need = x.c === 'leaderLogs' ? 3 : 2;
    opt = (S.hero.logs || 0) >= need && (err ? !kind : kind) ? 'a' : 'b';
    why = opt === 'a' ? 'доброе имя дороже леса' : 'свой сруб прежде всего';
  } else if (req.k === 'sell') {
    opt = err ? 'b' : 'c';
    why = err ? 'упустили выгодную сделку' : 'своей избе леса хватает';
  } else if (req.duty === 'yard') {
    const take = req.k === 'lodge' ? a.wealth >= req.cost : kind || ambition > 0.65;
    opt = (err ? !take : take) ? 'yes' : 'no';
    why = opt === 'yes' ? 'стоит сойтись с соседями' : 'не хотят связываться с этим двором';
  } else {
    const take = ambition + trust * 0.5 + honest * 0.3 >= 0.5 && a.energy > 0.35;
    opt = (err ? !take : take) ? 'a' : 'b';
    why = opt === 'a' ? 'хотят прославить двор' : 'берегут силы для своего дела';
  }
  return { opt, why: err ? 'просчёт при выборе — ' + why : why, error: err,
    skim: clamp((ambition - honest - trust * 0.5) * 0.8, 0, 1) };
}
function dayAnswer(S, a, x, req, plan) {
  const H = S.hero, C = H.daylife.current, m = plan.m;
  const choice = m ? daySteward(S, a, x, req, m) : plan;
  const option = x.opts.find(p => p[0] === choice.opt);
  if (!option) return;
  const last = H.last1, before = a.wealth;
  const result = answerCmd(S, { ask: x.id, opt: choice.opt });
  if (last) H.last1 = last; else delete H.last1; // an automatic line must not replace the player's own answer
  if (result.ok && choice.given) C.given = dayRound(C.given + choice.given);
  let taken = 0;
  if (m && result.ok && a.wealth > before && dramaRoll(S, 'daylife:skim:' + m.id) < choice.skim) {
    taken = Math.min(0.5, a.wealth - before);
    a.wealth -= taken; m.wealth += taken;
    bump(a, m, -0.2);
  }
  const said = result.said || result.why || option[1];
  const subject = x.k === 'ryadIn' ? x.title + '. ' : '';
  C.lines.push({ t: S.tick, ask: x.id, k: x.k, kind: x.c || x.k, opt: choice.opt, ok: result.ok,
    by: m?.id ?? null, duty: req.duty || null, who: x.who ?? null, grain: dayRound(a.wealth - before),
    taken: dayRound(taken), error: !!choice.error || !result.ok, why: choice.why,
    text: (m ? m.name : 'По укладу') + ' — ' + subject + said + ' (' + choice.why + ')' +
      (taken ? '. В свой карман — ' + fmtM(taken) : '') });
}
// A question born today is answered at tomorrow's command boundary, just like a click.
// Keep it out of the UI and fast-forward runner but put it back before the world checks open requests.
function daylifeMorning(S) {
  const H = S.hero, D = H.daylife, a = S._a.get(H.id);
  if (!a || H.dead) return;
  if (D.current.key !== seasonKey(S)) {
    D.season = dayReport(S, a, D.current, S.tick - 1);
    if (D.current.books) shopCarry(D);
    D.current = daySnapshot(S, a);
  }
  if (D.pending.length) {
    H.asks.push(...D.pending);
    H.asks.sort((x, y) => x.id - y.id);
    D.pending = [];
  }
}
// Run after player commands, including a changed or cancelled order on a prepared day.
function daylifeClose(S) {
  const H = S.hero, D = H.daylife, a = S._a.get(H.id);
  if (!a || H.dead) return;
  const lost = new Set();
  for (const [duty, m] of Object.entries(D.stewards)) if (!daylifeBusy(S, m.id)) {
    delete D.stewards[duty]; lost.add(duty);
    const why = S._a.has(m.id) ? 'больше нет в деревне' : 'уже нет в живых';
    D.current.lines.push({ t: S.tick, by: m.id, duty, why, text: m.name + ' — ' + why + '. Поручение снято.' });
  }
  if (!H.decide) return;
  for (const x of (H.asks || []).slice()) {
    const req = dayRequest(S, a, x);
    if (!req || lost.has(req.duty)) continue;
    const plan = dayPolicy(S, a, x, req);
    if (!plan) continue;
    if (x.t === S.tick) {
      H.asks.splice(H.asks.indexOf(x), 1);
      D.pending.push(x);
    } else dayAnswer(S, a, x, req, plan);
  }
}
