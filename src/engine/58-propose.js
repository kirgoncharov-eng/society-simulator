/* ---------- «Предложить деревне»: a villager asks the gathering for a common building (docs/HERO.md, Фаза А) ---------- */
// The chief builds by his word (58-town-raise). Everybody else could only watch where the well went. Here one who is not
// the chief comes to the gathering with a building the village lacks and with the very spot for it. The same ghost, the
// same ground rules; the same voters with the same reasons as for a chief's big building (58-assent), but it is his own
// word that they weigh: do they trust him, do they need it, whose windows does it smoke into, does he bring timber or
// feed the builders. Where there is a veche the majority decides, elsewhere the chief does, looking at the people and at
// his own quarrel with the hero. No dice: whoever is for and against is named before he speaks, so he may bring more
// timber first. What he puts in is taken only when they agree, and comes back whole if the work never begins.
// An agreed building is S.hero.build with folk: 1: the same timber, queue, journal and hands as a chief's order.
const PROPOSE_K = ['well', 'granary', 'drybarn', 'smokehouse', 'loom', 'workshop', 'market', 'bridge', 'bath'];
const PROPOSE_REST = 30;         // after a refusal the same thing is not brought up again so soon
const PROPOSE_AGE = 16;
const PROPOSE_MIND = { bath: 'дым в окна', market: 'шум и возы под окнами', smokehouse: 'дым в окна', drybarn: 'огонь под боком' };
// grain that feeds those who build it, to the end
const proposeFeed = k => clamp(Math.round((BUILD_KINDS[k].need || 40) / 10), 3, 8);
const proposeState = S => S.hero.prop || (S.hero.prop = { n: 0, rest: {}, list: [] });

// why he may not bring it up at all
function proposeNo(S, a, g, k) {
  if (!PROPOSE_K.includes(k)) return 'об этом решает вождь';
  if (a.age < PROPOSE_AGE) return 'на сходе говорят с шестнадцати лет';
  const B = S.hero.build; if (B && B.g === g.id && !B.begun) return `деревня уже взялась за ваш почин: ${BUILD_NOM[B.k]}`;
  if (g.site && g.site.kind === k && commonOne(k)) return 'уже строят';
  const no = commonBar(S, a, g, k); if (no) return no;
  const r = S.hero.prop && S.hero.prop.rest[k], left = r === undefined ? 0 : r + PROPOSE_REST - S.tick;
  return left > 0 ? `об этом уже говорили: вернитесь через ${raiseDays(left)}` : '';
}
// what he can put in, and what he does: no more than he has, and a little grain stays at home
function proposePut(S, a, o) {
  const n = v => (Number.isFinite(v) ? Math.max(0, v) : 0);
  return { logs: Math.round(Math.min(n(o.logs), S.hero.logs || 0) * 10) / 10, grain: Math.round(Math.min(n(o.grain), Math.max(0, a.wealth - 2)) * 10) / 10 };
}
// the gathering, voice by voice. c: what the ground says (commonCheck), P: what he puts in
function proposeCount(S, a, g, k, c, P) {
  const need = Math.max(1, buildNeed(g, k)), ask = COMMON_ASK[k] && COMMON_ASK[k](S, a, g), L = S._a.get(g.leader), logs = Math.min(1, P.logs / need), fed = Math.min(1, P.grain / proposeFeed(k));
  const own = (m, add) => {
    if (ask) add(0.05 + 0.3 * ask[0], ask[1]); else add(-0.3, 'жили и без этого');
    if (g.wood < need && logs < 1) add(-0.2 * (1 - logs), 'лес нужен на избы');
    if (logs > 0) add(0.45 * logs, logs > 0.95 ? 'лес весь ваш' : 'часть леса ваша');
    if (fed > 0) add(0.45 * fed, 'строителей кормите вы');
    if (kin(m, a)) add(0.25, 'вы родня');
    if (c.glad.includes(m.id)) add(0.35, 'им туда ближе');
    if (c.against.includes(m.id)) add(-0.8, PROPOSE_MIND[k] || 'под самыми окнами');
  };
  const C = assentCount(S, g, 'build', { k, by: a, more: own }), veche = g.gov === 'assembly' || !L;
  const out = { yes: C.yes, no: C.no, said: C.said, ask, veche, L: L && L !== a ? L : null, chief: null, pass: C.yes.length > C.no.length };
  if (out.L) {
    const T = S.hero.task, rest = C.yes.length + C.no.length - 2, pop = rest > 0 ? (C.yes.filter(m => m !== L && m !== a).length - C.no.filter(m => m !== L).length) / rest : 0;
    const V = assentVote(S, g, L, 'build', { k, by: a, more(m, add) {
      own(m, add);
      if (!veche && Math.abs(pop) > 0.15) add(0.4 * pop, pop > 0 ? 'люди просят' : 'люди против');
      if (T && T.k === 'canvass' || mutOn(S)) add(-0.6, 'вы собираете людей против него');
      if (!veche) add(-0.12, 'рук и так не хватает');
    } });
    out.chief = { id: L.id, ok: V.s > 0, why: V.why };
    if (!veche) out.pass = V.s > 0;
  }
  return out;
}
// the voices by what they say, the most said first, each with names
function proposeSides(S, C, a) {
  const side = l => { const W = new Map(); for (const m of l) { if (m === a) continue; const w = C.said[m.id] || 'просто так'; if (!W.has(w)) W.set(w, []); W.get(w).push(m); }
    return [...W].sort((p, q) => q[1].length - p[1].length || (p[0] < q[0] ? -1 : 1)).map(([why, ms]) => ({ why, n: ms.length, ids: ms.map(m => m.id), names: ms.slice(0, 3).map(m => m.name) })); };
  return { yes: C.yes.filter(m => m !== a).length, no: C.no.length, for: side(C.yes), against: side(C.no) };
}
const PROPOSE_YES = { trust: ['верят вам', 'Раз ты говоришь, значит, надо'], logs: ['лес весь ваш', 'Лес твой, руки наши. Ставьте'], half: ['часть леса ваша', 'С лесом поможешь, а руки найдём'], fed: ['строителей кормите вы', 'Кто кормит, тому и строят'], folk: ['люди просят', 'Все хотят, а мне поперёк идти?'], kin: ['вы родня', 'Своим не отказываю'] };
// what the chief says to him, or the people where they decide themselves
function proposeWord(S, a, g, C) {
  const L = C.L, c = C.chief, w = c && c.why[0] || '';
  if (C.veche || !L) { const top = proposeSides(S, C, a)[C.pass ? 'for' : 'against'][0]; return `${C.pass ? 'Сход согласен' : 'Сход против'}: ${C.yes.length} за, ${C.no.length} против.${top ? ` ${ucFirst(top.why)}.` : ''}`; }
  const f = Object.values(PROPOSE_YES).find(x => x[0] === w), ask = c.ok && C.ask && w === 'верят вам' ? C.ask[1] : '';
  return c.ok ? `${L.name} кивает: «${ask ? `Правда твоя: ${ask}. Ставьте` : f ? f[1] : 'Дело нужное. Ставьте'}».` : `${L.name} качает головой: «${PROPOSE_NO[w] || `Нет. ${ucFirst(w || 'не время')}`}».`;
}
const PROPOSE_NO = { 'амбар пуст — не до стройки': 'Амбар пуст. Сперва хлеб, потом стройка', 'сперва избы: живут по чужим углам': 'Люди живут по чужим углам. Сперва избы', 'не верят вам': 'Тебе я не верю. Сперва покажи себя', 'люди против': 'Люди не хотят. Через них не пойду',
  'вы собираете людей против него': 'Сперва перестань водить людей против меня', 'лес нужен на избы': 'Лес нужен на избы. Привезёшь брёвна, тогда поговорим', 'стройка — тяжкий труд': 'Рук и так не хватает. Не сейчас', 'рук и так не хватает': 'Рук и так не хватает. Не сейчас', 'жили и без этого': 'Деды без этого жили, и мы проживём', 'врага не видно — зачем стены': 'Врага не видно. Зачем' };

// for the page: how it would go with this spot and this much put in; a look, the world stays as it was
function proposeVoice(S, k, x, y, angle = 0, put = {}) {
  const V = raiseHero(S); if (V.why || V.g.leader === V.a.id) return null;
  const { a, g } = V, c = commonCheck(S, k, x, y, angle); if (!c.ok) return null;
  const P = proposePut(S, a, put), C = proposeCount(S, a, g, k, c, P), s = proposeSides(S, C, a);
  return { ...s, pass: C.pass, veche: C.veche ? 1 : 0, chief: C.chief && { ...C.chief, name: C.L.name, why: C.chief.why.slice(0, 2) }, word: proposeWord(S, a, g, C), put: P };
}
/* --- the word at the gathering --- */
function proposeCmd(S, a, g, o) {
  if (o.op === 'stop') {
    const B = S.hero.build; if (!B || !B.folk) return { ok: false, why: 'деревня ничего не строит по вашему почину' };
    if (B.begun) return { ok: false, why: 'начатое не бросают: люди обидятся' };
    const O = orderOpen(S, x => x.n === B.o), back = proposeBack(S, a, g, O); if (O) orderSet(S, O, 'off', 'вы взяли своё слово назад', 'dropped'); S.hero.build = null;
    return { ok: true, said: `Вы взяли слово назад. Колышки выдернули.${back}`, x: a.x, y: a.y };
  }
  if (o.op !== 'start') return { ok: false, why: 'велеть деревне может только вождь' };
  const k = o.k, c = commonCheck(S, k, o.x, o.y, o.ang || 0); if (!c.ok) return { ok: false, why: c.why };
  const R = proposeState(S), P = proposePut(S, a, o), C = proposeCount(S, a, g, k, c, P), word = proposeWord(S, a, g, C), what = BUILD_ACC[k], at = c.line ? commonLine(S, g, k) || g.home : { x: o.x, y: o.y }, tops = l => proposeSides(S, C, a)[l].slice(0, 3).map(w => [w.why, w.n]);
  R.n++; (g.votes || (g.votes = [])).push({ t: S.tick, kind: 'build', what: BUILD_NOM[k], yes: C.yes.length, no: C.no.length, gov: C.veche ? 'veche' : 'chief', forW: tops('for'), agW: tops('against'), pass: C.pass ? 1 : 0, by: a.id }); if (g.votes.length > ASSENT_KEEP) g.votes.shift();
  for (const i of c.against) { const m = S._a.get(i); if (m) bump(m, a, -0.04); }
  const why = sent([C.chief && !C.veche ? `${C.L.name}: ${C.chief.why[0] || (C.pass ? 'дело нужное' : 'не время')}` : '', C.yes.length > 1 ? `за: ${assentWhy(tops('for')) || 'немногие'}` : '', C.no.length ? `против: ${assentWhy(tops('against'))}` : ''].filter(Boolean));
  R.list.push({ k, t: S.tick, ok: C.pass ? 1 : 0, g: g.id }); if (R.list.length > 24) R.list.shift();
  if (!C.pass) {
    R.rest[k] = S.tick;
    log(S, 'gov', `В «${g.name}» отказались ставить ${what}: ${fem(a, 'предлагал', 'предлагала')} ${a.name}`, at.x, at.y, g.hue, { why, who: [a.id, C.L && C.L.id].filter(Boolean), gs: [g.id] });
    return { ok: true, tone: 0, pass: 0, x: at.x, y: at.y, said: `${word}${P.logs || P.grain ? ' Ваше осталось у вас.' : ''}` };
  }
  if (P.logs) { S.hero.logs -= P.logs; g.wood += P.logs; } if (P.grain) { a.wealth -= P.grain; g.treasury += P.grain; }
  const B = S.hero.build = { k, t: S.tick, g: g.id, hand: 1, folk: 1, ...(!c.line && { at: commonSite(S, k, o, c) }) };
  orderBuild(S, a, g, B); const O = orderOpen(S, y => y.n === B.o);
  if (O) Object.assign(O, { at: { x: at.x, y: at.y, n: '⌂', word: c.line ? 'где укажет место' : placeLabel(S, g, at) }, ...((P.logs || P.grain) && { put: P }) });
  log(S, 'gov', `В «${g.name}» решили ставить ${what}: ${fem(a, 'предложил', 'предложила')} ${a.name}`, at.x, at.y, g.hue, { why, who: [a.id, C.L && C.L.id].filter(Boolean), gs: [g.id] });
  a.status = (a.status || 0) + 0.2; a.rep = clamp((a.rep || 0) + 0.02, -1, 1);
  if (!g.site) { heroBuildSite(S, g); if (B.begun) jobs(S, g, false); }
  return { ok: true, tone: 1, pass: 1, x: at.x, y: at.y, said: `${word} ${B.begun ? 'Рубить начали сегодня.' : `${ucFirst(buildWait(S, g, O || { bk: k })[0])}.`}` };
}
// the work never began: what he put in comes back, as much of it as the village still has
function proposeBack(S, a, g, O) {
  const P = O && O.put; if (!P || !a || !g || g.dead) return ''; delete O.put;
  const logs = Math.min(P.logs, g.wood || 0), grain = Math.min(P.grain, Math.max(0, g.treasury)); g.wood -= logs; g.treasury -= grain; S.hero.logs = (S.hero.logs || 0) + logs; a.wealth += grain;
  const l = [logs >= 0.1 ? raiseLogs(logs) : '', grain >= 0.1 ? `${fmtM(grain)} зерна` : ''].filter(Boolean); return l.length ? ` Вам вернули ${l.join(' и ')}.` : '';
}
// it stands: the village knows whose thought it was (orderBuilt, 58-orders)
function proposeDone(S, a, g, O) {
  const b = g.builds.filter(x => x.kind === O.bk && x.built >= O.begun).pop(); if (b) b.folk = a.id;
  a.status = (a.status || 0) + 0.8; a.rep = clamp((a.rep || 0) + 0.06, -1, 1);
  for (const id of g.members) { const m = S._a.get(id); if (m && m !== a) bump(m, a, 0.05); }
  const at = b || O.at || g.home, ev = log(S, 'tech', `${ucFirst(BUILD_DONE[O.bk])} в «${g.name}» — по почину ${nameCase(a, 'genitive')}`, at.x, at.y, g.hue, { who: [a.id], gs: [g.id], why: sent([`${fem(a, 'предложил', 'предложила')} на сходе и ${fem(a, 'сам выбрал', 'сама выбрала')} место`, O.put ? `${fem(a, 'вложил', 'вложила')} ${[O.put.logs ? raiseLogs(O.put.logs) : '', O.put.grain ? `${fmtM(O.put.grain)} зерна` : ''].filter(Boolean).join(' и ')}` : '']) });
  bio(S, a, 'house', `По ${fem(a, 'его', 'её')} почину в «${g.name}» поставили ${BUILD_ACC[O.bk]}`, ev.id); if (b) b.ev = ev.id;
  const R = proposeState(S); R.stands = (R.stands || []).concat({ k: O.bk, g: g.id, t: S.tick, bid: b ? b.id : null }).slice(-12);
}
// the sheet of one who is not the chief: what the village lacks, and what he has to put in (folk: what it gives, where the chief's words promise what only a chief may do)
function proposeView(S, a, g) {
  const asks = commonAsks(S, a, g, proposeNo), kinds = [];
  for (const k of PROPOSE_K) {
    const no = proposeNo(S, a, g, k); if (commonHid(S, a, g, k) || /^(уже стоит|уже строят|колодцев хватает|об этом решает)/.test(no)) continue;
    const need = buildNeed(g, k), K = BUILD_KINDS[k], give = COMMON[k].folk || COMMON[k].give, q = asks.find(x => x.k === k);
    kinds.push({ k, word: ucFirst(BUILD_NOM[k]), give: typeof give === 'function' ? give(S, g) : give, sect: COMMON_SECT[COMMON_IN[k]], ask: q ? q.why : '', no, wood: need, feed: proposeFeed(k), votes: '', pass: 1,
      cost: `${need ? raiseLogs(need) : 'Брёвен не нужно'}${K.stone ? ` и камня ${K.stone}` : ''}, в общем запасе ${raiseN(Math.floor(g.wood))}` });
  }
  const L = S._a.get(g.leader), stands = ((S.hero.prop || {}).stands || []).filter(x => x.g === g.id).map(x => g.builds.find(b => b.id === x.bid && b.state !== 'ruin')).filter(Boolean);
  return { folk: 1, kinds, mood: '', who: g.gov === 'assembly' || !L ? 'Решает сход: большинство голосов.' : `Решает ${L.name}, но людей ${fem(L, 'он', 'она')} слышит.`, have: { logs: Math.floor((S.hero.logs || 0) * 10) / 10, grain: Math.floor(Math.max(0, a.wealth - 2)) }, order: commonOrder(S, g),
    stands: stands.map(b => ({ bid: b.id, k: b.kind, common: 1, word: ucFirst(buildWordOf(b)), x: b.x, y: b.y, line: `${ucFirst(builtGender(buildWordOf(b)) === 'f' ? 'поставлена' : builtGender(buildWordOf(b)) === 'n' ? 'поставлено' : 'поставлен')} по вашему почину в ${yearW(b.built || 0)}.`, acts: [] })) };
}
