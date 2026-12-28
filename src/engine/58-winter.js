/* ---------- «Одна зима»: a scheme against the chief in eight weeks (docs/ONE_WINTER.md) ---------- */
// A short game of its own inside the world: the hero means to take the chief's place at the spring gathering. Each week
// he sees what the chief is about to do, makes one move by day (it is seen) and one by night (it had better not be).
// - The people, their kin and trust, the grain and the chief are the world's own. Their secrets, wants and the chief's
//   informer are dealt by the die of drama (dramaRoll): the harvest and the weather do not feel it.
// - S.hero.winter exists only after winterStart, so every other world stays byte for byte as it was.
// - A person's side is a whole number from -3 (the chief's to the end) to 3 (yours to the end). Above zero he stands
//   with you; zero is a silent «as before». The game shows what a move will give before it is made.
// - winterView never tells what the player has not found out (the informer, unseen secrets, the chief's sin).
// - The end is real: a win is the world's own coup, a loss is a feud and perhaps an exile, and the life goes on.
const WN_WEEKS = 8, WN_GRAIN = 12, WN_FEAST = 5, WN_GIFT = 3, WN_OPEN = 4, WN_SUS = 10, WN_WARY = 5, WN_HASTE = 8, WN_TRUST = 2, WN_LEND = 3;
const wnW = S => (S.hero && S.hero.winter) || null;
const wnOn = S => { const W = wnW(S); return !!(W && W.ph !== 'end'); };
const wnRoll = (S, k) => dramaRoll(S, 'winter:' + k), wnPick = (S, k, list) => dramaPick(S, 'winter:' + k, list);
const wnA = (S, id) => S._a.get(id);
// the endings of a line: {speaker}, [hero], <chief>
function wnT(S, s, m, W = wnW(S)) {
  const a = wnA(S, W.me) || { sex: W.sex }, L = wnA(S, W.L) || { sex: W.Lsex };
  return s.replace(/\{([^|{}]*)\|([^{}]*)\}/g, (_, x, y) => m && m.sex === 'f' ? y : x).replace(/\[([^|\[\]]*)\|([^\[\]]*)\]/g, (_, x, y) => a.sex === 'f' ? y : x).replace(/<([^|<>]*)\|([^<>]*)>/g, (_, x, y) => L.sex === 'f' ? y : x);
}
// a line in several wordings goes round, so the same thing is not said twice in the same words
function wnVar(W, k, l) { if (!Array.isArray(l)) return l; const n = W.said || (W.said = {}), i = n[k] = (n[k] ?? (l.length < 4 ? W.deal : W.deal * (l.length >> 1) + (W.deal >> 1)) - 1) + 1; return l[i % l.length]; }
// the wording of this game: the next game in the same village takes the next one
const wnAt = (W, l, n = 0) => Array.isArray(l) ? l[(W.deal + n) % l.length] : l;
const wnSay = (S, f, m, x) => wnT(S, typeof f === 'function' ? f(m, x) : f, m);

/* --- where it may be played, and by whom --- */
const WN_EDGE = {
  shade: { w: 'Тихий шаг', tip: 'Ночью попадается реже' }, purse: { w: 'Полный амбар', tip: 'На девять мер зерна больше' }, kin: { w: 'Свои люди', tip: 'Трое соседей заранее на вашей стороне' }
};
const wnGrown = m => m && m.age >= 16;
function winterHeroes(S, g) {
  const L = wnA(S, g.leader), ms = g.members.map(id => wnA(S, id)).filter(m => m !== L && wnGrown(m));
  const can = ms.filter(m => m.patron !== L.id && !kin(m, L) && m.age >= 18 && m.age < 55);
  const out = [], take = (edge, list) => { const m = list.find(x => !out.some(o => o.id === x.id)); if (m) out.push({ id: m.id, name: m.name, sex: m.sex, age: Math.floor(m.age), edge, ...WN_EDGE[edge] }); };
  const warm = m => ms.reduce((s, o) => s + (o === m ? 0 : (o.trust[m.id] || 0)), 0);
  take('kin', can.slice().sort((p, q) => warm(q) - warm(p) || p.id - q.id));
  take('purse', can.slice().sort((p, q) => q.wealth - p.wealth || p.id - q.id));
  // the three are not all men or all women when the village lets it be so
  const other = m => out.length > 1 && out.every(o => o.sex === out[0].sex) && m.sex !== out[0].sex ? 1 : 0;
  take('shade', can.slice().sort((p, q) => other(q) - other(p) || q.energy - p.energy || p.id - q.id));
  return out;
}
function winterWhere(S) {
  return S.groups.filter(g => g.home && !g.dead && wnA(S, g.leader)).map(g => ({ g: g.id, name: g.name, n: g.members.length, voters: g.members.map(id => wnA(S, id)).filter(m => wnGrown(m) && m.id !== g.leader).length - 1, heroes: winterHeroes(S, g) }))
    .filter(x => x.voters >= 7 && x.voters <= 11 && x.heroes.length);
}

/* --- the deal --- */
// keep: the campaign shows him to the player, so from now on he is the same man at every table, whoever else sits there
function wnTempers(S, ms, keep) {
  // the temper is the person's own (it does not change from one deal to the next): the one most marked takes each first
  const score = { coward: m => 1.1 - m.energy - 0.3 * m.ambition, proud: m => m.ambition, greedy: m => 1 - m.coop, loyal: m => m.norm, talker: m => ((hash32(`talk|${m.id}`) >>> 0) % 1000) / 1000, fair: m => m.coop * 0.7 + m.norm * 0.3 };
  const left = ms.filter(m => !score[m.nrav]).sort((p, q) => p.id - q.id), out = {}, n = {}, keys = ['proud', 'coward', 'greedy', 'fair', 'loyal', 'talker'];
  for (const m of ms) if (score[m.nrav]) { out[m.id] = m.nrav; n[m.nrav] = (n[m.nrav] || 0) + 1; }
  while (left.length) {
    const k = keys.reduce((b, q) => (n[q] || 0) < (n[b] || 0) ? q : b); n[k] = (n[k] || 0) + 1; // the rarest one next: with nobody known they go round in turn
    left.sort((p, q) => score[k](q) - score[k](p) || p.id - q.id); out[left.shift().id] = k;
  }
  if (keep) for (const m of ms) m.nrav = out[m.id];
  return out;
}
// the winters go round, so the next one asks for something else
const winterKind = deal => { const key = WN_KINDS[(deal | 0) % WN_KINDS.length]; return { key, ...WN_KIND[key] }; };
function winterStart(S, o) {
  const g = S._g.get(o.g), me = wnA(S, o.hero), L = g && wnA(S, g.leader);
  if (!g || !me || !L || me === L || me.group !== g.id) return { ok: false, why: 'в этой деревне такую зиму не сыграть' };
  if (!o.camp) { setHero(S, me.id); S.hero.decide = true; } // the short game makes its hero; in the campaign (58-winter-camp) he has lived here for years
  const deal = o.deal | 0, kind = WN_KIND[o.kind] ? o.kind : winterKind(deal).key, edge = o.camp ? '' : WN_EDGE[o.edge] ? o.edge : 'kin', key = `d${deal}`;
  const ms = wnVoices(S, g, me, L);
  const W = S.hero.winter = { v: 1, g: g.id, gname: g.name, L: L.id, Lname: L.name, Lsex: L.sex, me: me.id, name: me.name, sex: me.sex, deal, kind, edge, t0: S.tick, week: 0, last: WN_WEEKS, ph: 'intro',
    grain: o.camp ? o.grain : WN_GRAIN - (kind === 'hungry' ? 3 : 0) + (edge === 'purse' ? 9 : 0), sus: (o.camp && o.sus) || 0, clue: 0, seen: 0, P: {}, chief: [], log: [], acts: [], used: {}, leaks: [], st: {}, prom: [] };
  // the purse is grain put by for this winter: what the store lacks he has saved with his neighbours' help
  if (o.camp) W.camp = 1; else me.wealth = Math.max(me.wealth, W.grain + 4);
  const T = wnTempers(S, ms, o.camp), D = (k, list) => wnPick(S, `${key}:${k}`, list), R = k => wnRoll(S, `${key}:${k}`);
  for (const m of ms) {
    const lock = kin(m, me) && m.spouse === me.id ? 1 : m.spouse === L.id || kin(m, L) ? -1 : 0, lean = leanOf(S, L, me, m);
    W.P[m.id] = { t: T[m.id], nm: m.name, sex: m.sex, lock, v: lock ? 3 * lock : m.patron === L.id ? -3 : clamp(Math.round(lean * 2.2 - 0.6), -2, 1), tags: [] };
    if (m.patron === L.id) W.P[m.id].guard = 1;
    // whom he sees every day: kin first, then those he trusts most
    W.P[m.id].near = ms.filter(x => x !== m).sort((p, q) => (kin(m, q) - kin(m, p)) || (m.trust[q.id] || 0) + (q.trust[m.id] || 0) - (m.trust[p.id] || 0) - (p.trust[m.id] || 0) || p.id - q.id).slice(0, 2).map(x => x.id);
  }
  const free = ms.filter(m => !W.P[m.id].lock), P = W.P;
  // an even start whatever the village: two lean to the hero (three if he has many friends), three waver, the rest are the chief's
  const byV = free.filter(m => !P[m.id].guard).sort((p, q) => leanOf(S, L, me, q) - leanOf(S, L, me, p) || p.id - q.id), warm = o.camp ? o.warm : edge === 'kin' ? 3 : 2;
  byV.forEach((m, i) => { P[m.id].v = i < warm ? 1 : i < warm + 3 ? 0 : i < warm + 5 ? -1 : -2; });
  // wants
  const wants = ['bread', 'debt', 'seat', 'land', 'peace', 'raid', 'just', 'bread', 'seat', 'land', 'debt'];
  const bag = []; for (const w of wants) bag.splice(Math.floor(R('bag') * (bag.length + 1)), 0, w);
  for (const m of free) {
    P[m.id].w = bag.shift() || 'bread';
    if (P[m.id].w === 'just') { const x = D('just', free.filter(q => q !== m && !kin(q, m) && !P[m.id].near.includes(q.id)).map(q => q.id)) || D('just', free.filter(q => q !== m).map(q => q.id)); P[m.id].wx = x; }
  }
  if (kind === 'hungry') free.forEach((m, i) => { P[m.id].w = i % 3 === 2 ? 'debt' : 'bread'; P[m.id].kW = 1; delete P[m.id].wx; });
  if (kind === 'snow') W.open = byV.slice(0, 2).map(m => m.id);
  // the informer: one who looks a friend or a waverer; never the first to come to mind (the warmest of all)
  const ear = D('ear', byV.slice(1, warm + 4).map(m => m.id)); W.ear = ear; P[ear].sec = { k: 'ear' };
  if (P[ear].v < 0) P[ear].v = 0;
  // secrets for about half of the rest
  const kinds = ['theft', 'affair', 'leave', 'hoard', 'fire'];
  for (const m of free.slice().sort((p, q) => hash32(`${S.seed}|${deal}|s|${p.id}`) - hash32(`${S.seed}|${deal}|s|${q.id}`))) {
    if (P[m.id].sec || !kinds.length || (m === byV[0] && R('warm') < 0.6)) continue;
    const k = D('sec', o.camp && !wncFull(m) ? kinds.filter(q => q !== 'hoard') : kinds); if (!k) continue; // nobody hides six sacks he has not got
    if (k === 'affair') {
      const x = D('aff', free.filter(q => q !== m && grownPair(q, m) && !P[q.id].sec && q.sex !== m.sex && q.spouse !== m.id && !kin(q, m)).map(q => q.id));
      kinds.splice(kinds.indexOf(k), 1); if (!x) continue;
      P[m.id].sec = { k, x }; P[x].sec = { k, x: m.id }; continue;
    }
    kinds.splice(kinds.indexOf(k), 1); P[m.id].sec = { k };
  }
  if (o.camp) wncWants(S, W, free);
  W.sin = D('sin', Object.keys(WN_SIN)); W.why = wnWhy(o.why) ? o.why : D('why', Object.keys(WN_WHY)); if (o.told) W.told = o.told; // in the campaign the cause is what was so that day
  const rets = free.filter(m => P[m.id].guard); W.rival = rets.length ? rets[0].id : 0;
  g.coupCool = Math.max(g.coupCool || 0, S.tick + WN_WEEKS * 7 + 30); // the village waits for its gathering: nobody else rises meanwhile
  wnPlan(S, W);
  return { ok: true };
}

/* --- sides --- */
// who has made up his mind to move to another village packs, but stays for the gathering: a friend won by the player's
// own work must not vanish by a roll of the world's die. The dead, the captives and the exiled are gone
const wnHere = (S, W, id) => { const m = wnA(S, id); return !!m && (m.group === W.g || !!m.group && !m.captive && !m.thrall && S._g.has(m.group)); };
const wnVoters = (S, W) => Object.keys(W.P).map(Number).filter(id => wnHere(S, W, id));
const wnNeed = (S, W) => Math.floor(wnVoters(S, W).length / 2) + 1;
// the informer looks the friend he plays until he is found out; then he is the chief's man (wnUnmask) — unless he is turned
const wnSide = (W, id) => W.P[id].v;
const wnTurned = W => { const p = W.P[W.ear]; return !!p.kS && p.v > 0; };
function wnUnmask(S, W, fx) { const p = W.P[W.ear]; p.kS = 1; if (p.v > -2) { fx.push({ id: W.ear, from: p.v, to: -2, tag: 'ear' }); p.v = -2; } }
const wnFor = (S, W) => wnVoters(S, W).filter(id => wnSide(W, id) > 0).length;
// d is a change of side; res gathers what the card shows
function wnMove(S, W, id, d, tag, fx, pull = true) {
  const p = W.P[id]; if (!p || p.lock || !d || !wnA(S, id)) return 0;
  const from = p.v; p.v = clamp(p.v + d, -3, d > 0 ? Math.max(from, wnTop(W, p)) : 3); const real = p.v - from;
  if (real) p.tags.push([tag, real, W.week]);
  if (real) fx.push({ id, from, to: p.v, tag });
  // one who stands firmly draws after him the one he sees every day
  if (pull && real > 0 && p.v >= 2 && !p.led && tag !== 'press') {
    p.led = 1; const q = p.near.find(x => W.P[x] && !W.P[x].lock && W.P[x].v < 2 && W.P[x].v > -3 && wnA(S, x));
    if (q !== undefined) wnMove(S, W, q, 1, 'kin', fx, false);
  }
  return real;
}
const wnSus = (W, d, fx) => { const s = W.sus; W.sus = clamp(W.sus + d, 0, WN_SUS); if (W.sus !== s) fx.push({ sus: W.sus - s, to: W.sus }); };
const wnGrain = (S, W, v, to, fx) => { W.grain -= v; const a = wnA(S, W.me), m = to && wnA(S, to); if (a) a.wealth = Math.max(0, a.wealth - v); if (m) m.wealth += v; if (v) fx.push({ grain: -v, to: W.grain }); if (v > 0) W.st.grain = (W.st.grain || 0) + v; };

/* --- what each move gives: one table for the button, the forecast and the move itself --- */
const wnBy = (t, map, def) => map[t] !== undefined ? map[t] : def;
// a beloved chief: before the gathering only those stand firmly against him who have been shown the truth
const wnTop = (W, p) => W.kind === 'loved' && !p.clue && W.ph !== 'gather' ? 1 : 3;
function wnGain(W, op, id) {
  const p = W.P[id], d = wnGain0(W, op, p, p.t);
  return d > 0 ? Math.min(d, Math.max(0, (op === 'clue' ? 3 : wnTop(W, p)) - p.v)) : d;
}
function wnGain0(W, op, p, t) {
  if (op === 'lend') return -1;
  if (op === 'talk') return wnBy(t, { talker: 1, fair: 1 }, 0);
  if (op === 'gift') return wnBy(t, { greedy: 2, proud: -1, loyal: 0 }, 1);
  if (op === 'give') return t === 'greedy' ? 3 : 2;
  if (op === 'promise') return W.prom.length >= WN_TRUST ? 1 : 2;
  if (op === 'just') return 3;
  if (op === 'clue') return wnBy(t, { loyal: 2, fair: 2, coward: 0 }, 1) + (W.kind === 'loved' && t !== 'coward' ? 1 : 0);
  if (op === 'press') return wnBy(t, { coward: 4, greedy: 3, talker: 2, loyal: 1, proud: -3, fair: -2 }, 1);
  if (op === 'keep') return wnBy(t, { proud: 3, fair: 3, loyal: 2, talker: 2, coward: 1, greedy: 1 }, 1);
  if (op === 'rumor') return p.guard && !W.clue ? 0 : W.clue ? 1 : wnBy(t, { loyal: 0, fair: -1 }, 1);
  return 0;
}
// what holds a person at your side when the chief pulls: a thing done for him, a secret kept, the truth shown to him
// before the others, a friend who stands to the end. Fear holds nobody: who was pressed is taken back as easily
function wnTies(S, W, id) {
  const p = W.P[id], out = []; if (p.fear) return out;
  if (p.done) out.push('слово'); if (p.wall) out.push('защита'); if (p.sUsed === 'keep') out.push('тайна'); if (p.clue && wnGain0(W, 'clue', p, p.t) > 0) out.push('правда');
  if (p.near.some(q => W.P[q] && W.P[q].v === 3 && !W.P[q].fear && wnA(S, q))) out.push('друг');
  return out;
}
// how far one word of the chief at the gathering moves him: three steps, less a step for every tie
const wnPull = (S, W, id) => { const p = W.P[id], d = Math.min(0, wnTies(S, W, id).length + (W.saved ? 1 : 0) - 3); return p.lock ? 0 : p.t === 'proud' ? Math.max(d, -1) : d; };
const wnFirm = (S, W) => wnVoters(S, W).filter(id => W.P[id].v >= 2).length;
// a thief named aloud by one who has seen the theft: the whole village hears it
const wnProof = (W, id) => { const p = W.P[id]; return !!(p && p.kS && p.sec && ['theft', 'hoard', 'fire'].includes(p.sec.k)); };
const wnPlanNow = (W, k) => W.chief.some(c => c.k === k);
function wnRisk(W, op) {
  let r = op === 'trail' ? 1 : op === 'watch' ? 2 : op === 'rumor' ? (W.clue ? 1 : 2) : 0;
  if (!r || W.kind === 'snow') return 0; // the snow covers every track
  if (op === 'watch' && (wnPlanNow(W, 'away') || wnPlanNow(W, 'fooled'))) return 0;
  if (wnPlanNow(W, 'guard')) r += 2;
  if (W.sus >= WN_WARY) r += 1;
  if (W.edge === 'shade') r -= 2;
  if (W.kind === 'loved') r -= 1; // a beloved man does not look behind his back
  return clamp(r, 0, 5);
}
const wnWant = (S, p) => p.w === 'just' ? WN_JUST.short(wnA(S, p.wx) || { name: 'обидчик', sex: 'm' }) : wnDef(p).short;
// a man with full bins asks for the same grain, but not out of hunger
const wnDef = p => p.full && WN_WANT[p.w].full || WN_WANT[p.w];
const wnWanted = w => w.startsWith('чтобы') ? `, ${w}` : ` ${w}`;
// one wish may have been promised to somebody else already
function wnClash(W, w, id) { const d = WN_WANT[w]; return W.prom.filter(x => !x.out && x.id !== id && (d.once ? x.w === w : x.w === d.side)).map(x => x.id); }
// through the snow one goes from door to door: to those who are with you and to those who live by them
// the chief may leave a path under the snow: then neither to that one nor through that one
const wnShut = (W, id) => Math.max(0, (W.P[id].shut || 0) - W.week + 1);
const wnReach = (W, id) => W.kind !== 'snow' || !wnShut(W, id) && (W.open.includes(id) || W.P[id].v > 0 || Object.keys(W.P).map(Number).some(q => W.P[q].v > 0 && !W.P[q].out && !wnShut(W, q) && W.P[q].near.includes(id)));
// every move to a person open this hour, with its price, gain and risk
function wnActs(S, W, id) {
  const p = W.P[id], m = wnA(S, id), L = wnA(S, W.L), out = [], add = (op, label, o = {}) => out.push({ op, to: id, label, gain: wnGain(W, op, id), ...o });
  if (!m || p.lock || !wnReach(W, id)) return out;
  if (W.ph === 'day') {
    const him = W.chief.some(c => c.to === id);
    if (!p.talk && !(p.kW && !wnGain(W, 'talk', id))) add('talk', p.kW ? 'Поговорить по душам' : 'Поговорить: чего хочет?', { note: p.kW ? '' : 'узнаете, чего хочет' });
    if (p.kW && !p.done) {
      const x = p.w === 'just' ? wnA(S, p.wx) : null, d = p.w === 'just' ? null : wnDef(p);
      if (p.w === 'just') { if (x) add('just', WN_JUST.do(x), { note: wnProof(W, p.wx) ? `вы знаете тайну: ${x.name} не отопрётся, и вам поверят все` : `${x.name} обидится` }); }
      else if (d.cost) add('give', d.do, { cost: d.cost, off: W.grain < d.cost ? 'не хватает зерна' : '' });
      else { const c = wnClash(W, p.w, id).map(q => wnA(S, q)).filter(Boolean); add('promise', d.do, { note: c.length ? `${d.once ? 'то же обещано' : 'обратное обещано'}: ${c.map(q => q.name).join(', ')}. Узнают — отвернутся оба` : W.prom.length >= WN_TRUST ? 'вы уже много кому обещали: верят хуже' : 'исполнять весной', bad: !!c.length }); }
    }
    if (!p.gift && !(p.kW && WN_WANT[p.w] && WN_WANT[p.w].cost && !p.done)) add('gift', 'Принести мешок зерна', { cost: WN_GIFT, off: W.grain < WN_GIFT ? 'не хватает зерна' : '' });
    if (W.clue && !p.clue) add('clue', 'Показать, что знаете о вожде', { note: p.t === 'coward' ? 'испугается и слушать не станет' : p.t === 'talker' ? 'разнесёт по дворам, дойдёт и до вождя' : '' });
    if (W.kind === 'hungry' && p.w !== 'bread' && p.v >= 1 && !p.lent) add('lend', 'Занять зерна', { note: `+${WN_LEND} меры вам. ${m.name} даст, но без радости${W.camp ? '. Вернуть до урожая' : ''}` });
    if (him) add('sit', 'Побыть рядом весь день', { gain: 0, note: `вождь к ${fem(m, 'нему', 'ней')} не подступится` });
    if (W.leaks.length && !W.P[W.ear].kS && !p.kS && !p.clean && p.v >= 0) add('test', 'Проверить: рассказать выдумку', { gain: 0, note: 'если вождь поверит, доносит этот человек' });
    if (id === W.ear && p.kS && p.v <= 0 && (W.used.fool || 0) < 2) add('fool', 'Скормить вождю выдумку', { gain: 0, note: `через ${wnAcc(m)}: вождь потеряет неделю` });
  } else if (W.ph === 'night') {
    if (!p.kS && !p.empty) add('trail', 'Проследить: что скрывает?', { gain: 0, risk: wnRisk(W, 'trail'), note: 'узнаете тайну или что её нет' });
    if (p.kS && !p.sUsed) {
      const ear = p.sec.k === 'ear';
      add('press', ear ? 'Прижать: теперь доноси мне' : 'Прижать тайной', { note: wnGain(W, 'press', id) < 0 ? 'не стерпит и пойдёт к вождю' : 'встанет за вас из страха', bad: wnGain(W, 'press', id) < 0 });
      add('keep', 'Сказать, что знаете и промолчите', { note: 'без угроз и условий' });
    }
    if (!p.rum && W.kind !== 'loved') { const hear = wnHears(S, W, id); add('rumor', 'Шепнуть о вожде', { risk: wnRisk(W, 'rumor'), note: `услышат: ${hear.map(q => wnA(S, q).name).join(', ')}`, hears: hear.map(q => [q, wnGain(W, 'rumor', q)]) }); }
  }
  return out;
}
const wnHears = (S, W, id) => [id, ...(W.kind === 'snow' ? [] : W.P[id].near)].filter((q, i, l) => l.indexOf(q) === i && W.P[q] && !W.P[q].lock && !W.P[q].rum && wnHere(S, W, q));
function wnFree(S, W) {
  const L = wnA(S, W.L);
  // an empty barn and nobody to go to must not stop the winter: there is always wood to be cut
  const idle = W.ph === 'day' && !wnVoters(S, W).some(id => wnActs(S, W, id).some(a => !a.off));
  if (W.ph === 'day') return [
    ...(idle ? [{ op: 'home', label: 'Рубить дрова у всех на виду', note: 'сегодня вам некуда идти. Вождь немного успокоится' }] : []),
    ...(W.week < 2 ? [] : [{ op: 'feast', label: 'Задать пир', cost: WN_FEAST, off: W.kind === 'snow' ? 'замело: гости не дойдут' : W.used.feast ? 'пир уже был' : W.grain < WN_FEAST ? 'не хватает зерна' : '', note: 'каждый, кто колеблется, станет к вам на шаг ближе' }]),
    ...(W.week >= 5 && !W.used.face ? [{ op: 'face', label: `Выйти к ${wnDat(L)} один на один`, risk: clamp(4 - W.clue, 1, 4), miss: 'проиграть спор', note: `при всех у колодца. Выстоите — все, кто не решил твёрдо, шагнут к вам, а вождь пропустит неделю. Нет — шагнут к нему${W.clue ? '. Улики помогут' : ''}` }] : []),
    ...(W.week >= 3 && W.kind !== 'snow' ? [{ op: 'call', label: 'Созвать сход сейчас', note: `встанут только те, кто твёрдо за вас: сейчас ${wnFirm(S, W)}, нужно ${wnNeed(S, W)}. Остальные скажут: «Так сразу?»`, bad: wnFirm(S, W) < wnNeed(S, W) }] : [])];
  if (W.ph === 'night') return [
    ...(W.clue < 3 ? [{ op: 'watch', label: `Следить за ${L ? wnIns(L) : 'вождём'}`, risk: wnRisk(W, 'watch'), note: ['за ним точно что-то есть', 'уже есть за что зацепиться', 'ещё немного, и будет доказательство'][W.clue].replace('ним', L && L.sex === 'f' ? 'ней' : 'ним') }] : []),
    { op: 'sleep', label: 'Лечь спать', note: 'вождь немного успокоится' }];
  return [];
}

/* --- the chief: what he is about to do is told at the start of the week --- */
const WN_KIND_NO = { snow: 'feast guard away', fist: 'gift feast away', sick: 'away feast' }; // what the chief does not do in such a winter
function wnPlan(S, W) {
  W.week++; W.ph = 'day'; W.chief = []; W.now = {};
  const vs = wnVoters(S, W).filter(id => !W.P[id].lock), P = W.P, k = `d${W.deal}:chief`;
  if (W.fool) { W.chief.push({ k: W.fool === 'grief' ? 'grief' : 'fooled' }); W.fool = 0; return; }
  // a beloved chief fears nothing until there is something to be found out
  // he works as hard as he is afraid: one move while you are weak, more when the seat is slipping from him
  const lead = wnFor(S, W) - wnNeed(S, W), n = clamp(1 + (W.week > 2 && lead >= -2 ? 1 : 0) + (W.week > 3 && lead >= 0 ? 1 : 0) + (W.sus >= WN_WARY ? 1 : 0) + (W.week >= W.last - 1 ? 1 : 0) - (W.kind === 'loved' && !Object.values(P).some(p => p.clue) && wnVoters(S, W).length < 9 ? 1 : 0), W.kind === 'fist' ? (W.week > 2 ? 3 : 2) : 1, 3), can = x => !((WN_KIND_NO[W.kind] || '').includes(x));
  let rest = vs.length > 5 && W.kind !== 'fist' ? W.hitLast || [] : [];
  for (let i = 0; i < n; i++) {
    const has = x => W.chief.some(c => c.k === x), taken = [...W.chief.map(c => c.to), ...rest];
    const mine = vs.filter(id => P[id].v >= 1 && id !== W.ear && !taken.includes(id)), soft = vs.filter(id => P[id].v >= 0 && P[id].v <= 1 && id !== W.ear && !taken.includes(id));
    const opt = [];
    // a proud one is bought by nobody: the chief knows it too
    const target = (W.sus >= WN_WARY && mine.length ? mine : soft.length ? soft : mine).filter(id => P[id].t !== 'proud');
    const prey = W.kind === 'fist' ? vs.filter(id => P[id].v >= 0 && P[id].t !== 'proud' && !taken.includes(id) && (id !== W.ear || i)) : mine.filter(id => !P[id].bold);
    const paths = W.kind === 'snow' && W.week > 1 && !has('block') ? vs.filter(id => P[id].v > 0 && !taken.includes(id) && wnReach(W, id)) : [];
    if (target.length && can('gift')) opt.push(['gift', 4]);
    if (prey.length && (W.week > 1 || W.kind === 'fist')) opt.push(['threat', W.kind === 'fist' ? 9 : 3]);
    if (W.week > 1 && !has('rumor') && (W.used.crumor || 0) < 2) opt.push(['rumor', 2]);
    if (W.week > 2 && !W.used.cfeast && can('feast')) opt.push(['feast', 2]);
    if (can('guard') && !has('guard') && !has('away') && W.week > (W.used.guard || -9) + 2 && (W.seen || W.sus >= 3)) opt.push(['guard', 2]);
    if (can('away') && !i && !has('guard') && W.week > 1 && (W.used.away || 0) < 2) opt.push(['away', W.week === 3 && !W.used.away ? 30 : 1.5]);
    if (paths.length > 1) opt.push(['block', 5]);
    // nobody left to go to but those he saw last week: he goes again rather than sit at home
    if (!opt.length) { if (!rest.length) break; rest = []; i--; continue; }
    let r = wnRoll(S, k) * opt.reduce((s, x) => s + x[1], 0), c = opt[0][0];
    for (const [q, w] of opt) { r -= w; if (r <= 0) { c = q; break; } }
    const to = c === 'gift' ? wnPick(S, k, target) : c === 'threat' ? wnPick(S, k, prey) : c === 'block' ? wnPick(S, k, paths) : 0;
    if (c === 'rumor') W.used.crumor = (W.used.crumor || 0) + 1;
    if (c === 'feast') W.used.cfeast = 1;
    if (c === 'guard') W.used.guard = W.week;
    if (c === 'away') W.used.away = (W.used.away || 0) + 1;
    W.chief.push(to ? { k: c, to } : { k: c });
  }
  W.hitLast = W.chief.map(c => c.to).filter(Boolean);
}
const wnHit = (p, k, W) => { if (W.kind === 'fist' && k === 'threat' && p.t !== 'proud') return p.wall ? -1 : wnHit0(p, k) - 1; return wnHit0(p, k); };
const wnHit0 = (p, k) => { const d = k === 'gift' ? (p.t === 'greedy' ? -2 : p.t === 'loyal' && p.v >= 2 ? 0 : -1) : k === 'threat' ? wnBy(p.t, { coward: -3, proud: 1 }, -2) : 0; return d < 0 && !p.fear && (p.done || p.sUsed === 'keep') ? d + 1 : d; };
// his move is made at dusk, after the player's day
function wnChiefMoves(S, W, act) {
  const L = wnA(S, W.L), out = [];
  for (const c of W.chief) {
    const d = WN_CHIEF[c.k], m = c.to && wnA(S, c.to), fx = [], p = c.to && W.P[c.to];
    if (c.to && !wnHere(S, W, c.to)) continue;
    let beat = false;
    if (c.to && act && act.to === c.to && act.good) beat = true;
    if (c.k === 'feast' && act && act.op === 'feast') beat = true;
    if (beat) { c.beat = 1; if (W.kind === 'fist' && c.k === 'threat') { p.wall = 1; p.tags.push(['wall', 1, W.week]); } else wnSus(W, 1, fx); W.st.beat = (W.st.beat || 0) + 1; }
    else if (c.k === 'gift') wnMove(S, W, c.to, wnHit(p, 'gift', W), 'gift', fx);
    else if (c.k === 'threat') { wnMove(S, W, c.to, wnHit(p, 'threat', W), 'threat', fx, false); if (p.t === 'proud') p.bold = 1; } // he will not try that one again
    else if (c.k === 'block') p.shut = W.week + 2;
    else if (c.k === 'rumor') { const list = wnVoters(S, W).filter(id => !W.P[id].lock && !W.P[id].talk && !W.P[id].done && Math.abs(W.P[id].v) <= 1 && !['loyal'].includes(W.P[id].t)).slice(0, 4); for (const id of list) wnMove(S, W, id, -1, 'rumor', fx, false); }
    else if (c.k === 'feast') for (const id of wnVoters(S, W)) if (!W.P[id].lock && W.P[id].v === 0) wnMove(S, W, id, -1, 'gift', fx, false);
    out.push({ k: c.k, beat, text: wnT(S, (!beat && c.k === 'threat' && p.t === 'proud' ? d.proud : wnVar(W, c.k + (beat ? '+' : ''), beat ? d.beat : d.did))(L, m), m), fx });
  }
  return out;
}

/* --- a move of the player --- */
function winterAct(S, o) {
  const W = wnW(S); if (!W) return { ok: false, why: 'зима не начата' };
  const L = wnA(S, W.L), fx = [];
  if (W.ph === 'event') return wnEventDo(S, W, o);
  if (W.ph === 'gather') return wnReply(S, W, o);
  if (W.ph !== 'day' && W.ph !== 'night') return { ok: false, why: 'сейчас не ваш ход' };
  const day = W.ph === 'day', list = o.to ? wnActs(S, W, o.to) : wnFree(S, W), A = list.find(x => x.op === o.op);
  if (!A) return { ok: false, why: 'сейчас так не сделать' };
  if (A.off) return { ok: false, why: A.off };
  const m = o.to && wnA(S, o.to), p = o.to && W.P[o.to], act = { op: o.op, to: o.to || 0, good: false };
  let text = '', title = '';
  W.acts.push([W.week, day ? 'd' : 'n', o.op, o.to || 0]);
  if (o.op === 'call') { W.quick = W.week; W.ph = 'gather'; W.morning = ['Вы созвали сход раньше весны. Те, кто ещё сомневался, просят не торопить: «Так сразу? Дай подумать».']; for (const id of Object.keys(W.P)) if (W.P[id].v === 1 && !W.P[id].lock) W.P[id].v = 0; wnGather(S, W); return { ok: true, gather: true }; }
  if (A.cost) wnGrain(S, W, A.cost, o.op === 'feast' ? 0 : o.to, fx);
  // did anyone see? the die is thrown once for a move of the night
  const caught = A.risk ? wnRoll(S, `d${W.deal}:risk`) * 6 < A.risk : false;
  if (o.op === 'talk') {
    title = `Разговор: ${m.name}`; p.talk = 1; const known = p.kW; p.kW = 1; act.good = true;
    text = known ? wnVar(W, 'sit', [`Вы сидите у ${wnGen(m)} до темноты и говорите не о деле. Иногда это и есть дело.`, `${m.name} рассказывает про своего деда. Долго. Вы слушаете. Кажется, до вас его никто не дослушивал.`, `Вы чините у ${wnGen(m)} лавку и болтаете. Лавка выходит кривая, разговор хороший.`]) : wnSay(S, p.w === 'just' ? q => wnAt(W, WN_JUST.say, o.to)(q, wnA(S, p.wx) || L) : q => wnAt(W, WN_WANT[p.w].say, o.to)(q, L), m);
    wnMove(S, W, o.to, A.gain, 'talk', fx);
    if (p.t === 'talker') { const q = wnVoters(S, W).filter(id => id !== o.to && !W.P[id].lock && !W.P[id].kW).slice(0, 2); if (q.length) text += ` Заодно ${fem(m, 'выболтал', 'выболтала')}: ${q.map(id => { W.P[id].kW = 1; return `${wnA(S, id).name} хочет${wnWanted(wnWant(S, W.P[id]))}`; }).join('; ')}.`; }
  } else if (o.op === 'sit') {
    title = `Весь день у ${wnGen(m)}`; act.good = true; text = `Вы колете дрова, носите воду и никуда не торопитесь. ${m.name} понимает зачем и ничего не спрашивает.`;
  } else if (o.op === 'give' || o.op === 'promise' || o.op === 'just') {
    title = p.w === 'just' ? 'Сказано при всех' : o.op === 'give' ? 'Дело вместо слов' : 'Слово дано'; p.done = 1; act.good = true;
    const x = p.w === 'just' && wnA(S, p.wx);
    text = wnSay(S, x ? q => wnAt(W, WN_JUST.done, o.to)(q, x) : q => wnAt(W, wnDef(p).done, o.to)(q, L), m);
    if (o.op === 'promise') { const c = wnClash(W, p.w, o.to); W.prom.push({ id: o.to, w: p.w }); if (c.length) W.st.two = 1; }
    wnMove(S, W, o.to, A.gain, o.op === 'give' ? 'give' : 'promise', fx);
    if (x) { wnMove(S, W, x.id, -2, 'just', fx); W.P[x.id].hurt = 'just'; W.st.just = 1; if (wnProof(W, x.id)) { W.P[x.id].sUsed = 'told'; text += ` «И не только это, — говорите вы. — ${x.name} ${wnT(S, WN_SECRET[W.P[x.id].sec.k].short(x, L), x)}». Становится так тихо, что слышно реку.`; for (const id of wnVoters(S, W)) if (id !== x.id && id !== o.to && ['fair', 'loyal'].includes(W.P[id].t)) wnMove(S, W, id, 1, 'truth', fx, false); } }
  } else if (o.op === 'gift') {
    title = 'Мешок у порога'; p.gift = 1; act.good = A.gain > 0;
    text = p.t === 'proud' ? `${m.name} смотрит на мешок, потом на вас. «Я ${fem(m, 'просил', 'просила')}?» Мешок остаётся на снегу.` : p.t === 'greedy' ? wnVar(W, 'gift$', [`${m.name} взвешивает мешок на руке и улыбается так, будто вы знакомы сто лет.`, `${m.name} развязывает мешок, пробует зерно на зуб и кивает. «Вот это разговор».`]) : p.t === 'loyal' ? `«Спасибо», — говорит ${m.name}. И только. ${fem(m, 'Его', 'Её')} зерном не возьмёшь.` : wnVar(W, 'gift+', [`${m.name} не ${fem(m, 'ждал', 'ждала')}. Мнётся, благодарит, зовёт к огню.`, `«Это за что?» — спрашивает ${m.name}. «Ни за что». ${m.name} несёт мешок в дом и оглядывается, не передумали ли вы.`, `${m.name} долго отказывается. Вы долго настаиваете. Оба знаете, чем кончится: зерно остаётся.`]);
    wnMove(S, W, o.to, A.gain, A.gain < 0 ? 'offer' : 'give', fx);
  } else if (o.op === 'clue') {
    title = 'Только между нами'; p.clue = 1; act.good = A.gain > 0;
    text = p.t === 'coward' ? `${m.name} зажимает уши. «Не говорите мне. Я этого не ${fem(m, 'слышал', 'слышала')}».` : W.clue >= 3 ? `Вы показываете всё, что нашли. ${m.name} долго молчит. «И давно вы это знаете?»` : `Вы рассказываете, что видели. ${m.name} не перебивает. Потом закрывает дверь на засов.`;
    wnMove(S, W, o.to, A.gain, 'clue', fx); if (o.to === W.ear && !wnTurned(W)) W.now.sold = 1;
    if (p.t === 'talker') { for (const id of p.near) if (W.P[id] && !W.P[id].lock) wnMove(S, W, id, 1, 'rumor', fx, false); wnSus(W, 2, fx); text += ` К вечеру это знает половина деревни. И вождь.`; }
  } else if (o.op === 'home') {
    title = 'Обычный день'; text = 'Вы рубите дрова с утра до темноты. Мимо ходят люди, здороваются. Со стороны посмотреть: человек занят делом и ни о чём таком не думает.'; wnSus(W, -1, fx);
  } else if (o.op === 'lend') {
    title = 'Взаймы'; p.lent = 1; W.grain += WN_LEND; { const a = wnA(S, W.me), k = Math.min(WN_LEND, m.wealth); m.wealth -= k; if (a) a.wealth += WN_LEND; } fx.push({ grain: WN_LEND, to: W.grain });
    text = wnVar(W, 'lend', [`${m.name} долго гремит замком. Выносит мешок и держит его на секунду дольше, чем нужно. «До урожая».`, `«Вам или для кого-то?» — спрашивает ${m.name}. Вы отвечаете честно: для кого-то. ${m.name} качает головой, но зерно отсыпает.`, `${m.name} отмеряет зерно кружкой и считает вслух. Вслух, чтобы слышали все в доме. Вы тоже считаете.`]);
    wnMove(S, W, o.to, A.gain, 'offer', fx);
  } else if (o.op === 'test') {
    title = 'Небылица'; W.used.test = 1;
    if (o.to === W.ear) { wnUnmask(S, W, fx); text = `Вы шепчете ${wnDat(m)}: «Ночью встречаюсь с чужими у старого брода». Ночью у брода стоят люди ${wnGen(L)}. Больше вы этого никому не говорили.`; fx.push({ know: o.to, what: 'доносит вождю' }); }
    else { p.clean = 1; text = `Вы шепчете ${wnDat(m)}: «Ночью встречаюсь с чужими у старого брода». Ночью у брода пусто, только следы лисы. ${m.name} вас не ${fem(m, 'выдал', 'выдала')}.`; fx.push({ clean: o.to }); }
  } else if (o.op === 'fool') {
    title = 'Вождь поверит'; W.used.fool = (W.used.fool || 0) + 1; W.fool = 1; W.st.fool = 1; wnSus(W, -2, fx);
    text = `«Только вам, — говорите вы ${wnDat(m)}. — На той неделе приведу чужих людей». ${m.name} кивает слишком быстро. Через час у ${wnGen(L)} горит свет.`;
  } else if (o.op === 'feast') {
    title = 'Пир у вас'; W.used.feast = 1; act.good = true;
    text = `Вы открываете дверь и ставите на стол всё, что есть. Сначала приходят двое, потом пятеро, потом кто-то поёт. Под утро вас обнимают люди, которые осенью не здоровались.`;
    for (const id of wnVoters(S, W)) if (!W.P[id].lock && Math.abs(W.P[id].v) <= 1) wnMove(S, W, id, 1, 'feast', fx, false);
    wnSus(W, 1, fx);
  } else if (o.op === 'face') {
    W.used.face = 1; title = caught ? 'Вас перекричали' : 'Вождь отвёл глаза'; W.st.face = caught ? -1 : 1;
    text = caught ? `Вы говорите вслух то, что все шепчут. ${L.name} слушает, склонив голову, и вдруг смеётся. Легко, как над ребёнком. Через миг смеются и остальные. Не потому, что смешно.`
      : `Вы стоите посреди площади и говорите ${W.clue ? 'про то, что видели сами' : 'вслух то, что все шепчут'}. ${L.name} отвечает раз, другой, а потом ищет глазами своих. Свои смотрят под ноги. Первым уходит вождь.`;
    for (const id of wnVoters(S, W)) if (!W.P[id].lock && Math.abs(W.P[id].v) <= 1) wnMove(S, W, id, caught ? -1 : 1, 'speech', fx, false);
    wnSus(W, caught ? 2 : 1, fx); if (!caught) W.chief = [{ k: 'shame' }];
  } else if (o.op === 'trail') {
    title = `По следу: ${m.name}`; const s = p.sec;
    if (s) { if (s.k === 'ear') wnUnmask(S, W, fx); p.kS = 1; const x = s.x && wnA(S, s.x); if (s.x && W.P[s.x]) W.P[s.x].kS = 1; text = wnT(S, wnAt(W, WN_SECRET[s.k].see)(m, s.k === 'ear' ? null : x || L, L), m); fx.push({ know: o.to, what: wnT(S, WN_SECRET[s.k].short(m, x || L), m) }); }
    else { p.empty = p.clean = 1; text = wnPick(S, 'clean', WN_CLEAN)(m); fx.push({ clean: o.to }); }
    if (caught) { W.seen++; text += ` На обратном пути под ногой хрустит лёд. В окне ${wnGen(m)} шевелится занавеска.`; wnMove(S, W, o.to, -1, 'seen', fx, false); wnSus(W, 1, fx); }
  } else if (o.op === 'press' || o.op === 'keep') {
    p.sUsed = o.op; const ear = p.sec.k === 'ear', x = p.sec.x && wnA(S, p.sec.x), what = wnT(S, WN_SECRET[p.sec.k].short(m, x || L), m);
    if (o.op === 'press') {
      title = 'Прижали'; W.st.press = (W.st.press || 0) + 1;
      text = A.gain < 0 ? `Вы говорите ${wnDat(m)}, что знаете. И чего хотите взамен. ${m.name} слушает до конца, встаёт и идёт к вождю. Сразу. Не одевшись.` : wnVar(W, 'press', [`Вы говорите ${wnDat(m)}: «Я знаю. И если на сходе вы встанете не там, узнают все». ${m.name} садится, где ${fem(m, 'стоял', 'стояла')}. Кивает. На вас больше не смотрит.`, `Вы пересказываете ${wnDat(m)} то, что видели. Спокойно, как погоду. «Чего вы хотите?» — «Чтобы весной вы встали за меня». Ответа вы не ждёте. Он и так понятен.`, `«Красивая ночь была, — говорите вы ${wnDat(m)}. — Всё видно». ${m.name} бледнеет. Объяснять ничего не приходится. Домой вы идёте быстро и не оборачиваетесь.`, `«Вы же никому не скажете?» — спрашивает ${m.name}. «Это зависит от вас». Вам не нравится, как прозвучал ваш голос. Но сработало.`]);
      p.fear = A.gain > 0 ? 1 : 0; p.hurt = 'press'; if (A.gain < 0) wnSus(W, 2, fx);
    } else {
      title = 'Знаете и молчите'; W.st.keep = (W.st.keep || 0) + 1;
      text = wnVar(W, 'keep', [`Вы говорите: «Я ${W.sex === 'f' ? 'видела' : 'видел'}. Никто не узнает. Ничего за это не хочу». ${m.name} долго ищет подвох. Не находит.`, `«Я про ту ночь, — говорите вы ${wnDat(m)}. — Забудьте, что я знаю. Я уже ${W.sex === 'f' ? 'забыла' : 'забыл'}». ${m.name} садится на лавку: ноги не держат.`, `Вы рассказываете ${wnDat(m)}, что видели, и встаёте уходить. «И всё?» — «И всё». Вас догоняют уже на улице и молча жмут руку.`]);
    }
    wnMove(S, W, o.to, A.gain, o.op, fx);
    if (ear && p.v > 0) { W.st.turned = 1; text += ` Теперь ${wnHe(m)} носит ${wnDat(L)} то, что скажете вы.`; }
  } else if (o.op === 'rumor') {
    title = 'Шёпот'; const hear = A.hears; W.st.rumor = (W.st.rumor || 0) + 1;
    text = wnVar(W, 'wh' + !!W.clue, W.clue ? WN_WHISPER2 : WN_WHISPER)(m, L);
    for (const [id, g] of hear) { W.P[id].rum = 1; wnMove(S, W, id, g, g < 0 ? 'slander' : 'rumor', fx, false); }
    if (caught) { text += ` Но кто-то спрашивает: «А кто первый сказал?» И все вспоминают вас.`; W.seen++; wnSus(W, 2, fx); wnMove(S, W, o.to, -1, 'slander', fx, false); }
  } else if (o.op === 'watch') {
    title = 'У двора вождя'; { const z = WN_SIN[W.sin], empty = wnPlanNow(W, 'away') || wnPlanNow(W, 'fooled'); text = wnT(S, (empty && z.empty && z.empty[W.clue] || z.clue[W.clue])(L), L); } W.clue++; fx.push({ clue: W.clue });
    if (caught) { W.seen++; text += ` Скрипит дверь. ${L.name} стоит на крыльце и смотрит прямо туда, где вы. Долго.`; wnSus(W, 2, fx); }
  } else if (o.op === 'sleep') { title = 'Ночь дома'; text = 'Вы засыпаете до полуночи, впервые за много дней. Те, кто следил за вашим двором, замёрзли и ушли.'; wnSus(W, -2, fx); }
  const res = { ok: true, op: o.op, to: o.to || 0, title, text, fx, chief: [], ph: W.ph };
  if (day) { res.chief = wnChiefMoves(S, W, act); wnLeak(W, act); W.ph = 'night'; }
  else { wnFound(S, W, res); W.ph = 'over'; }
  W.log.push({ w: W.week, n: day ? 0 : 1, title, text });
  W.res = res;
  return res;
}
// the informer tells what he heard himself or at the doors he sits by; the player learns of it next morning
function wnLeak(W, act) {
  const e = W.P[W.ear]; if (!act.to || wnTurned(W) || act.op === 'fool' || act.op === 'test') return;
  const heard = act.to === W.ear || e.near.includes(act.to);
  W.now.leak = heard ? act.to : 0;
  // those who could have told: the one he was with and the two who sit at his door
  const could = [act.to, ...Object.keys(W.P).map(Number).filter(id => W.P[id].near.includes(act.to) && !W.P[id].lock)];
  if (heard) W.now.could = could; else for (const id of could) W.P[id].cold = (W.P[id].cold || 0) + 1;
}
// a word given twice comes out sooner or later
function wnFound(S, W, res) {
  for (const x of W.prom) {
    if (x.out) continue;
    const y = W.prom.find(q => q !== x && !q.out && (WN_WANT[x.w].once ? q.w === x.w : q.w === WN_WANT[x.w].side));
    if (!y) continue;
    const a = wnA(S, x.id), b = wnA(S, y.id); if (!a || !b) continue;
    const close = W.P[x.id].near.includes(y.id) || W.P[y.id].near.includes(x.id) || W.P[x.id].t === 'talker' || W.P[y.id].t === 'talker';
    if (wnRoll(S, `d${W.deal}:two`) >= (close ? 0.5 : 0.25)) return;
    x.out = y.out = 1; W.st.caught = 1; const fx = [];
    wnMove(S, W, x.id, -4, 'lie', fx, false); wnMove(S, W, y.id, -4, 'lie', fx, false);
    for (const id of wnVoters(S, W)) if (W.P[id].t === 'fair' && id !== x.id && id !== y.id) wnMove(S, W, id, -1, 'lie', fx, false);
    res.chief.push({ k: 'lie', text: `${a.name} и ${b.name} встретились у проруби и разговорились. Оказалось, вы ${WN_WANT[x.w].once ? 'обещали им одно и то же' : 'обещали им прямо противоположное'}. Домой они идут молча, но в одну сторону.`, fx });
    return;
  }
}

// a sick chief: from the fourth week the gathering may come at any week's end, each week likelier: so many times out of six
const wnSudden = W => W.kind === 'sick' && W.week >= 4 && W.week < W.last ? W.week - 3 : 0;

/* --- a new week --- */
function winterWeek(S) {
  const W = wnW(S); if (!W || W.ph !== 'over') return { ok: false, why: 'неделя ещё не кончилась' };
  const me = wnA(S, W.me), L = wnA(S, W.L), g = S._g.get(W.g), morning = [];
  if (!me || me.group !== W.g) return wnEnd(S, W, { how: 'dead' });
  if (!L || !g || g.dead || g.leader !== W.L) return wnEnd(S, W, { how: 'gone' });
  for (const id of Object.keys(W.P).map(Number)) { const m = wnA(S, id), q = W.P[id]; if (m && m.group !== W.g && wnHere(S, W, id) && !q.moves) { q.moves = 1; morning.push(`${q.nm} укладывает скарб: весной ${q.sex === 'f' ? 'она' : 'он'} перебирается в «${S._g.get(m.group).name}». Но до схода ${q.sex === 'f' ? 'осталась' : 'остался'} и слово своё скажет.`); } }
  for (const id of Object.keys(W.P).map(Number)) { const m = wnA(S, id); if (!wnHere(S, W, id) && !W.P[id].out) { W.P[id].out = 1; const q = W.P[id], f = q.sex === 'f'; morning.push(m ? `${q.nm} ${f ? 'ушла' : 'ушёл'} из деревни, не дождавшись схода. Дверь подпёрта поленом, следы ведут к чужому берегу.` : `${q.nm} не ${f ? 'дожила' : 'дожил'} до весны. ${q.hurt ? 'Вы так и не помирились.' : q.done || q.talk || q.gift ? 'Ещё недавно вы сидели у одного огня.' : 'На похороны пришли все: и вождь, и вы.'} На сходе будет одним голосом меньше.`); } }
  if (W.now.leak) { W.leaks.push({ w: W.week, could: W.now.could }); { const e = W.P[W.ear], m = e.kS && wnA(S, W.ear); morning.push(m ? wnT(S, wnAt(W, WN_LEAK_KNOWN, W.leaks.length)(L, m), m) : wnT(S, wnAt(W, WN_LEAK, W.leaks.length)(L), L)); } const fx = []; wnSus(W, 1, fx); for (const id of W.now.could) W.P[id].hot = (W.P[id].hot || 0) + 1; }
  if (W.now.sold) { if (W.kind === 'loved') W.clue = 0; else if (W.clue > 1) W.clue--; wnSus(W, 1, []); morning.push(`Ночью у ${wnGen(L)} что-то жгли и перепрятывали. Кому вы вчера показывали, что знаете?${W.kind === 'loved' ? ' Доказательств больше нет, ищите новые.' : ''}`); W.P[W.ear].hot = (W.P[W.ear].hot || 0) + 1; }
  if (W.sus >= WN_HASTE && !W.haste && W.kind !== 'snow' && W.week + 1 < W.last) { W.haste = 1; W.last = W.week + 1; morning.push(`${L.name} не хочет ждать весны. Сход уже в конце этой недели. У вас остались один день и одна ночь.`); }
  if (wnSudden(W) && wnRoll(S, `d${W.deal}:sick`) * 6 < wnSudden(W)) { W.last = W.week; W.quick = 0; morning.push(`${L.name} ночью упал${fem(L, '', 'а')} у порога и до утра не ${fem(L, 'мог', 'могла')} встать. Старики больше ждать не хотят: сход сегодня.`); }
  if (W.week >= W.last) { W.ph = 'gather'; W.morning = morning; wnGather(S, W); return { ok: true, gather: true }; }
  wnPlan(S, W); W.morning = morning;
  const ev = wnEvent(S, W); if (ev) { W.ev = ev; W.ph = 'event'; }
  return { ok: true };
}

/* --- three nights when life itself knocks at the door --- */
function wnEvent(S, W) {
  if (![3, 5, 7].includes(W.week)) return null;
  const vs = wnVoters(S, W).filter(id => !W.P[id].lock), L = wnA(S, W.L), P = W.P, opt = [], bare = id => !P[id].full || P[id].sec && P[id].sec.k === 'hoard', done = W.used.ev || (W.used.ev = []);
  const kid = (S.kids || []).find(c => (c.mo === L.id || c.fa === L.id) && S.tick - c.t > 360 * 4);
  if (!done.includes('offer') && W.week >= 5) opt.push(['offer', 3]);
  if (!done.includes('ice') && kid) opt.push(['ice', 2]);
  const cold = vs.filter(id => P[id].v <= 0 && P[id].v >= -2 && bare(id)), sore = vs.filter(id => P[id].hurt && id !== W.ear && bare(id)), poor = sore.length ? sore : cold; if (!done.includes('knock') && poor.length) opt.push(['knock', sore.length ? 6 : 2]);
  const eyes = vs.filter(id => P[id].v <= 0 && id !== W.ear); if (!done.includes('black') && W.seen && eyes.length) opt.push(['black', 4]);
  const own = vs.filter(id => P[id].sUsed === 'keep' && P[id].v >= 1 && id !== W.ear), pal = own.length ? own : vs.filter(id => P[id].v >= 1 && id !== W.ear); if (!done.includes('hint') && W.leaks.length && !P[W.ear].kS && pal.length && vs.length > 3) opt.push(['hint', 3]);
  if (!opt.length) return null;
  let r = wnRoll(S, `d${W.deal}:ev`) * opt.reduce((s, x) => s + x[1], 0), k = opt[0][0];
  for (const [q, w] of opt) { r -= w; if (r <= 0) { k = q; break; } }
  done.push(k);
  const who = k === 'knock' ? wnPick(S, 'ev', poor) : k === 'black' ? wnPick(S, 'ev', eyes) : k === 'hint' ? wnPick(S, 'ev', pal) : 0;
  const ev = { k, who }; if (k === 'ice') ev.sex = kid.sex;
  if (k === 'hint') { const o = wnPick(S, 'ev', vs.filter(id => id !== W.ear && id !== who && !P[id].clean)) || who; ev.two = [W.ear, o].sort((p, q) => p - q); }
  return ev;
}
// the blackmailer may be shown what the walks were for; a coward will not hear it, the greedy one came for the grain
const wnShown = (W, p) => !!(W.clue && !p.clue && p.t !== 'coward' && p.t !== 'greedy');
// a secret known and not yet used may be spoken of at the door, instead of the grain
const wnDoor = p => !!(p.kS && !p.sUsed && p.sec && p.sec.k !== 'ear');
function wnEventView(S, W) {
  const e = W.ev, L = wnA(S, W.L), m = e.who && wnA(S, e.who), P = W.P, g = (id, d) => ({ id, d }), give = WN_AMENDS[W.why] || WN_AMENDS.land; // he offers what the quarrel was about
  if (e.k === 'offer') return { k: e.k, face: L.id, title: 'Вождь зовёт вас к себе', text: wnAt(W, [`${L.name} сам${fem(L, '', 'а')} наливает вам пива. «Я не слеп${fem(L, 'ой', 'ая')}. Давайте без схода. ${give}, пять мешков сверху. А весной вы скажете, что пошутили».`, `У ${wnGen(L)} тепло и пахнет мясом. «Вы мне нравитесь, — говорит ${wnHe(L)}. — Поэтому скажу прямо: сколько? ${give}. И пять мешков. И никакого схода».`, `${L.name} говорит с вами не как вождь, а как ${fem(L, 'уставший человек', 'уставшая женщина')}. «Зачем вам это? Вставать ночью, мирить, хоронить. ${give}, и пять мешков в придачу. Живите спокойно».`]),
    opts: [{ op: 'no', label: 'Встать и уйти', note: 'об этом узнают: гордые и совестливые оценят' }, { op: 'cheat', label: 'Взять зерно и продолжать своё', note: '+5 мер зерна, вождь успокоится. На сходе он об этом напомнит' }, { op: 'sell', label: 'Согласиться', note: 'зима кончится здесь', bad: true }] };
  if (e.k === 'ice') return { k: e.k, face: L.id, title: 'Треск на реке', text: wnAt(W, [`Утро, лёд. ${e.sex === 'f' ? 'Дочь' : 'Сын'} ${wnGen(L)} ${e.sex === 'f' ? 'ушла' : 'ушёл'} под воду по плечи и уже не кричит. Рядом никого. До проруби двадцать шагов.`, `На льду лежит детская шапка. Дальше, в чёрной воде, ${e.sex === 'f' ? 'дочь' : 'сын'} ${wnGen(L)} держится за край и смотрит на вас. Не зовёт. Просто смотрит.`, `Вы слышите треск раньше, чем понимаете. ${e.sex === 'f' ? 'Дочь' : 'Сын'} ${wnGen(L)} по грудь в воде, лёд ломается под локтями. На берегу только вы.`]),
    opts: [{ op: 'save', label: 'Ползти по льду и тащить', note: `сляжете с жаром: на этой неделе дневного дела не будет. ${L.name} неделю не отойдёт от ребёнка, а на сходе ${fem(L, 'его', 'её')} слова ударят слабее` }, { op: 'call', label: 'Бежать за людьми', note: `${L.name} неделю просидит у постели: ходов не будет` }, { op: 'pass', label: 'Никого не звать', risk: 3, note: `${L.name} две недели не сможет думать о деревне. Но если вас видели, этого не простят`, bad: true }] };
  if (e.k === 'knock') return { k: e.k, face: m.id, title: `Стучится ${m.name}`, text: `Ночь, метель. На пороге ${m.name}. ${!P[m.id].hurt && P[m.id].kS && P[m.id].sec.k === 'hoard' ? `«Дома пусто. Совсем. Две меры, до весны». Пустой мешок в руках. Вы своими глазами видели, что у ${m.sex === 'f' ? 'неё' : 'него'} под полом. А ${m.sex === 'f' ? 'она' : 'он'} не знает, что вы видели.` : !P[m.id].hurt && P[m.id].kS && P[m.id].sec.k === 'theft' ? `«К общему амбару поставили сторожа, — говорит ${wnHe(m)} и осекается. — Дома пусто. Две меры, до весны». Вы знаете, почему ${wnHe(m)} ${fem(m, 'осёкся', 'осеклась')}. Вы видели тот мешок под полой.` : P[m.id].hurt === 'just' ? `«Вы меня при всех опозорили. Я помню. Но дома пусто, а ${L.name} и дверь не ${fem(L, 'открыл', 'открыла')}. Две меры, до весны».` : P[m.id].hurt === 'press' ? wnAt(W, ['«Вы меня в кулаке держите. Так держите и живым человеком: дома есть нечего. Две меры, до весны».', `«Думали, не приду? Я и ${fem(m, 'сам так думал', 'сама так думала')}, до самой двери. Но дома пусто. Две меры. А потом можете дальше меня пугать».`]) : wnAt(W, ['«Я знаю, что мы не друзья. Мне больше не к кому. Две меры, до весны».', '«Вы, наверное, не ждали». Снег на плечах, пустой мешок в руках. «Две меры. Весной верну. Если доживём».', '«У вас свет горел. У остальных не горит. Две меры, до весны. Больше просить не буду».'])}`,
    opts: [{ op: 'give', label: 'Дать и никому не говорить', cost: 2, off: W.grain < 2 ? 'не хватает зерна' : '', note: `знать будете только вы и ${wnHe(m)}` }, ...(W.grain >= 2 ? [{ op: 'show', label: 'Дать утром, при людях', cost: 2, off: '', note: `увидит вся деревня. ${m.name} — тоже` }] : [{ op: 'warm', label: 'Пустить к огню и накормить', note: 'мешка у вас нет, а миска каши найдётся. Следы у вашей двери увидят: вождь насторожится' }]),
      ...(wnDoor(P[m.id]) ? [{ op: 'know', label: 'Сказать, что знаете и промолчите', note: `${m.name} ${wnT(S, WN_SECRET[P[m.id].sec.k].short(m, wnA(S, P[m.id].sec.x) || L), m)}. Мешок останется у вас` }] : []), { op: 'no', label: 'Не открывать', note: 'самим бы дотянуть' }] };
  if (e.k === 'black') return { k: e.k, face: m.id, title: `${m.name} вас ${fem(m, 'видел', 'видела')}`, text: `«Интересные у вас прогулки, — говорит ${m.name}. — Ночью, у чужих дворов. Вождю было бы интересно. Но я могу и забыть. За три меры».`,
    opts: [{ op: 'pay', label: 'Заплатить', cost: 3, off: W.grain < 3 ? 'не хватает зерна' : '', note: 'будет молчать' }, ...(W.grain < 3 ? [{ op: 'work', label: 'Отработать молчание', note: 'день уйдёт на чужой двор: на этой неделе днём никуда не успеете' }] : []), ...(wnShown(W, P[m.id]) ? [{ op: 'truth', label: 'Показать, что вы нашли у вождя', note: `пусть ${m.name} сам${fem(m, '', 'а')} решит, чью сторону держать` }] : []), { op: 'dare', label: '«Идите. Рассказывайте»', note: 'вождь насторожится' }, ...(P[m.id].kS && !P[m.id].sUsed ? [{ op: 'back', label: 'Напомнить о своей тайне', note: 'вы ведь тоже кое-что знаете' }] : [])] };
  const [x, y] = e.two.map(id => wnA(S, id));
  return { k: e.k, face: m.id, title: `${m.name} предупреждает`, text: `${P[m.id].sUsed === 'keep' ? `«Вы тогда про меня промолчали. Теперь моя очередь говорить, — шепчет ${m.name}. — Я не знаю точно.` : `«Я не знаю точно, — шепчет ${m.name}.`} — Но к вождю ночью ходит кто-то из ваших. Или ${x ? x.name : 'кто-то'}, или ${y ? y.name : 'кто-то'}. Больше не скажу, и вы меня не спрашивали».`, opts: [{ op: 'ok', label: 'Запомнить', note: 'проверить можно днём выдумкой или ночью по следу' }] };
}
function wnEventDo(S, W, o) {
  const e = W.ev, v = wnEventView(S, W), A = v.opts.find(x => x.op === o.op), L = wnA(S, W.L), m = e.who && wnA(S, e.who), fx = [];
  if (!A) return { ok: false, why: 'сейчас так не сделать' }; if (A.off) return { ok: false, why: A.off };
  const all = f => wnVoters(S, W).filter(id => !W.P[id].lock && f(W.P[id], id));
  let text = '', chief = []; W.acts.push([W.week, 'e', e.k, o.op]); W.ph = 'day';
  if (e.k === 'offer') {
    if (o.op === 'sell') return wnEnd(S, W, { how: 'sold' });
    if (o.op === 'no') { text = `Вы ставите кружку на стол. Полную. К вечеру это обсуждают в каждом дворе: «Не ${W.sex === 'f' ? 'взяла' : 'взял'}».`; for (const id of all(p => p.t === 'proud' || p.t === 'fair')) wnMove(S, W, id, 1, 'speech', fx, false); wnSus(W, 1, fx); }
    else { text = wnAt(W, [`Вы жмёте руку и улыбаетесь. Мешки привозят ночью. ${L.name} спит спокойно. Пока.`, `«По рукам», — говорите вы и сами себе почти верите. Зерно приходит до света. ${L.name} в эту неделю первый раз не спрашивает, где вы были.`]); W.grain += 5; const a = wnA(S, W.me); a.wealth += 5; fx.push({ grain: 5, to: W.grain }); W.bought = 1; wnSus(W, -4, fx); }
  } else if (e.k === 'ice') {
    if (o.op === 'save') { text = `Вы не помните, как доползли. Помните пальцы, которые не разжать. ${L.name} стоит на берегу на коленях и первый раз в жизни не знает, что сказать. Потом три дня жара.`; W.saved = 1; W.ph = 'night'; W.chief = [{ k: 'grief' }]; wnSus(W, -2, fx); }
    else if (o.op === 'call') { text = 'Вы бежите и кричите. Люди с жердями успевают в последний миг. Кто поднял тревогу, никто потом не спросил.'; W.chief = [{ k: 'grief' }]; }
    else if (wnRoll(S, `d${W.deal}:risk`) * 6 >= 3) { text = `Вы стоите за ивами и слушаете, как трещит лёд. ${e.sex === 'f' ? 'Её' : 'Его'} вытащил рыбак с того берега. Живой ребёнок, пустая река. Вас не видел никто. Кроме вас.`; W.st.cold = 1; W.chief = [{ k: 'grief' }]; W.fool = 'grief'; }
    else { W.chief = [{ k: 'grief' }]; W.fool = 'grief'; text = `${e.sex === 'f' ? 'Её' : 'Его'} вытащил рыбак с того берега. Он видел, что вы стояли и смотрели. Скоро об этом узнают.`; for (const id of all(p => p.t === 'fair' || p.t === 'loyal' || p.t === 'talker')) wnMove(S, W, id, -2, 'seen', fx, false); W.st.cold = 1; }
  } else if (e.k === 'knock') {
    if (A.cost) wnGrain(S, W, A.cost, e.who, fx);
    if (o.op === 'give') { text = `${m.name} уходит в метель, прижимая мешок к груди. Никто ничего не узнает. Кроме ${fem(m, 'него', 'неё')}.`; wnMove(S, W, e.who, W.P[e.who].hurt ? 3 : 2, 'give', fx); if (W.P[e.who].hurt) { W.P[e.who].hurt = ''; W.P[e.who].fear = 0; W.P[e.who].done = 1; } }
    else if (o.op === 'show') { text = wnAt(W, [`Утром вы несёте мешок через всю деревню. Люди выходят смотреть. ${m.name} берёт и не поднимает глаз.`, `Вы ставите мешок у двери, когда мимо идут к колодцу. Громко здороваетесь. ${m.name} благодарит тихо, но слышали все.`]); wnMove(S, W, e.who, W.P[e.who].t === 'proud' ? -1 : 1, W.P[e.who].t === 'proud' ? 'offer' : 'give', fx, false); for (const id of all((p, id) => p.v === 0 && id !== e.who).slice(0, 2)) wnMove(S, W, id, 1, 'speech', fx, false); }
    else if (o.op === 'warm') { text = wnAt(W, [`${m.name} ест медленно, чтобы не было видно, как хочется. Потом спит у вашего огня, сидя. Утром на снегу одна цепочка следов, и ведёт она от вашей двери.`, `Каши на двоих мало, вы делите на троих. Говорить не о чем, и вы молчите. Уходя, ${m.name} останавливается на пороге: «Я запомню».`]); wnMove(S, W, e.who, 1, 'warm', fx, false); wnSus(W, 1, fx); }
    else if (o.op === 'know') { const p = W.P[e.who]; text = wnAt(W, [`«Зерна не дам, — говорите вы. — Но скажу другое. Я знаю. И никто от меня не узнает». Вы говорите, что видели. ${m.name} стоит с пустым мешком и не понимает, легче стало или хуже. Потом кивает.`, `Вы называете вслух то, что видели той ночью. ${m.name} отступает в метель. «Кому вы сказали?» — «Никому. И не скажу». Мешок так и остаётся пустым, но уходит ${wnHe(m)} не с пустыми руками.`]); p.sUsed = 'keep'; W.st.keep = (W.st.keep || 0) + 1; wnMove(S, W, e.who, Math.max(1, wnGain(W, 'keep', e.who) - 1), 'keep', fx); }
    else { text = 'Вы сидите тихо и слушаете, как стучат. Потом перестают.'; wnMove(S, W, e.who, -1, 'offer', fx, false); }
  } else if (e.k === 'black') {
    if (o.op === 'pay') { wnGrain(S, W, 3, e.who, fx); text = `${m.name} пересчитывает зерно прямо при вас. «Приятно иметь дело».`; if (W.P[e.who].t === 'greedy') wnMove(S, W, e.who, 1, 'give', fx, false); W.seen = 0; }
    else if (o.op === 'work') { text = wnAt(W, [`Вы колете дрова у ${wnGen(m)} до темноты. ${m.name} стоит на крыльце и считает поленья. «Хорошо пошло. Приходите ещё».`, `Весь день вы таскаете воду на чужой двор. Соседи смотрят и гадают, что вы проиграли. ${m.name} не объясняет.`]); W.seen = 0; W.ph = 'night'; chief = wnChiefMoves(S, W, null); }
    else if (o.op === 'truth') { text = `«Хотите знать, что я там ${W.sex === 'f' ? 'делала' : 'делал'}?» — спрашиваете вы и рассказываете. ${m.name} слушает, забыв про свои три меры. Потом говорит: «Значит, не вы тут по ночам чужое носите. А ${L.name}».`; const p = W.P[e.who]; p.clue = 1; W.seen = 0; wnMove(S, W, e.who, Math.max(1, wnGain(W, 'clue', e.who)), 'clue', fx); }
    else if (o.op === 'dare') { text = `${m.name} пожимает плечами и идёт. Вечером у вашего двора появляется человек вождя и делает вид, что чинит забор.`; wnSus(W, 2, fx); for (const id of all(p => p.t === 'proud').slice(0, 1)) wnMove(S, W, id, 1, 'speech', fx, false); }
    else { text = `«А я вот тоже гуляю и смотрю, — отвечаете вы. — Рассказать, что ${W.sex === 'f' ? 'видела' : 'видел'} у вас?» ${m.name} больше ничего не хочет.`; W.P[e.who].sUsed = 'press'; W.st.press = (W.st.press || 0) + 1; wnMove(S, W, e.who, 1, 'press', fx, false); W.seen = 0; }
  } else { text = wnAt(W, ['Теперь за двоими стоит присмотреть.', 'Два имени. Одно из них лишнее. Осталось понять какое.', 'Вы вспоминаете, что говорили при каждом из двоих. Получается много.']); for (const id of e.two) W.P[id].hint = 1; }
  W.ev = null;
  const res = { ok: true, op: o.op, title: v.title, text, fx, chief, ph: 'event' };
  W.log.push({ w: W.week, n: 2, title: v.title, text }); W.res = res;
  return res;
}

/* --- the gathering: three words of the chief, three of yours, then everyone stands up --- */
const WN_ARG_FX = { double: { fair: -1 }, bought: { fair: -2, proud: -1 }, night: { fair: -1, loyal: -1 }, fear: { coward: -1, proud: 1 }, bread: { greedy: -1 }, order: { loyal: -1, talker: -1 } };
const WN_MEET = { fear: 'dare', bread: 'grain', order: 'truth', night: 'truth' }; // an answer that also takes the sting out
function wnGather(S, W) {
  const two = W.prom.some(x => !x.out && wnClash(W, x.w, x.id).length), list = [];
  if (two) list.push('double');
  if (W.bought) list.push('bought');
  if (W.seen >= 2 || W.sus >= 6) list.push('night');
  W.gat = { round: 0, args: [], pool: [...list, 'fear', 'bread', 'order'], used: [], log: [], pulled: [], who: 0 };
  wnArgNext(S, W);
}
// the chief says each time what hurts the player most just now
function wnArgNext(S, W) {
  const G = W.gat, hurt = k => wnArgFx(S, W, k).reduce((s, [id, d]) => { const v = W.P[id].v, to = clamp(v + d, -3, 3); return s + (v > 0 ? 3 : 1) * (v - to) + (v > 0 && to <= 0 ? 6 : 0); }, 0);
  const k = G.pool.slice().sort((p, q) => hurt(q) - hurt(p) || G.pool.indexOf(p) - G.pool.indexOf(q))[0];
  G.pool.splice(G.pool.indexOf(k), 1); G.args.push(k);
  // and calls one of yours by name: the one whom least holds
  const can = wnVoters(S, W).filter(id => W.P[id].v > 0 && !W.P[id].lock && !G.pulled.includes(id) && !(id === W.ear && !wnTurned(W)) && wnPull(S, W, id) < 0);
  const bite = id => (W.P[id].v + wnPull(S, W, id) <= 0 ? 10 : 0) - wnPull(S, W, id) + (W.P[id].fear ? 1 : 0);
  G.who = can.sort((p, q) => bite(q) - bite(p) || p - q)[0] || 0; if (G.who) G.pulled.push(G.who);
}
function wnArgFx(S, W, k) {
  const out = [], T = WN_ARG_FX[k];
  for (const id of wnVoters(S, W)) {
    const p = W.P[id]; if (p.lock) continue;
    let d = T[p.t] || 0;
    if (k === 'double' && W.prom.some(x => x.id === id && !x.out && wnClash(W, x.w, id).length)) d = -3;
    if (k === 'bread' && p.w === 'bread' && !p.done) d = -1;
    // one who leans to you by a hair and is tied by nothing sways at any word
    if (p.v === 1 && d <= 0 && !wnTies(S, W, id).length) d -= 1;
    if (d) out.push([id, d]);
  }
  return out;
}
// what the chief's word does to people if nobody answers it: to the crowd and to the one he has called by name
function wnBlows(S, W, block) {
  const G = W.gat, all = new Map(block === 'all' || block === 'crowd' ? [] : wnArgFx(S, W, G.args[G.round]).map(([id, d]) => [id, W.saved && d < 0 ? Math.min(0, d + 1) : d]));
  if (G.who && block !== 'all') all.set(G.who, Math.min(all.get(G.who) || 0, wnPull(S, W, G.who)));
  return [...all].filter(x => x[1]);
}
function wnReplies(S, W) {
  const G = W.gat, L = wnA(S, W.L), out = [], vs = wnVoters(S, W).filter(id => !W.P[id].lock), P = W.P, used = k => G.used.includes(k), k = G.args[G.round];
  const add = (op, label, fx, o = {}) => out.push({ op, label, fx: fx.filter(x => x[1]), block: op === 'answer' || WN_MEET[k] === op, hits: wnBlows(S, W, op === 'answer' ? 'all' : WN_MEET[k] === op ? 'crowd' : ''), ...o });
  { const w = G.who && wnA(S, G.who); add('answer', w ? `Заступиться за ${wnAcc(w)}` : WN_REPLY.answer.label, [], { note: w ? `${w.name} останется с вами, и слова вождя никого не заденут` : WN_REPLY.answer.tip }); }
  if (W.clue && !used('truth')) add('truth', WN_REPLY.truth.label, vs.map(id => [id, (P[id].guard ? -1 : 0) + wnBy(P[id].t, W.clue === 3 ? { fair: 3, loyal: 3, proud: 2, talker: 2 } : W.clue === 2 ? { fair: 2, loyal: 2 } : {}, 1)]), W.clue === 1 ? { risk: 3, note: 'доказательств мало: могут не поверить, и выйдет клевета' } : { note: W.clue === 3 ? 'у вас есть доказательство' : 'доказательство неполное, но поверят многие' });
  const wit = vs.filter(id => wnSide(W, id) === 3 && !P[id].fear && id !== W.ear).sort((p, q) => P[q].near.filter(x => P[x] && P[x].v <= 0).length - P[p].near.filter(x => P[x] && P[x].v <= 0).length || p - q)[0];
  if (wit && !used('witness')) { const m = wnA(S, wit), hear = new Set([...P[wit].near, ...vs.filter(id => P[id].t === 'loyal'), ...vs.filter(id => P[id].near.includes(wit))]); add('witness', WN_REPLY.witness.label(m), vs.filter(id => id !== wit && hear.has(id)).map(id => [id, P[wit].near.includes(id) ? 2 : 1]), { who: wit, note: `${fem(m, 'его', 'её')} послушают близкие` }); }
  // grain kept till spring feeds as many yards as there are sacks; who asked for it in winter and got nothing remembers that
  if (W.grain >= WN_OPEN && !used('grain')) {
    const need = id => { const p = P[id]; return p.v >= 3 ? 0 : p.w === 'bread' && !p.done ? (p.kW ? 1 : 3) : p.t === 'greedy' ? 3 : p.t === 'coward' || p.v === 0 && p.t !== 'proud' ? 1 : 0; };
    const n = Math.floor(W.grain / 3), l = vs.map(id => [id, need(id)]).filter(x => x[1]).sort((p, q) => q[1] - p[1] || Math.abs(P[p[0]].v) - Math.abs(P[q[0]].v) || p[0] - q[0]).slice(0, n);
    add('grain', WN_REPLY.grain.label, l, { cost: W.grain, note: `отдадите всё, хватит на ${n} ${n === 1 ? 'двор' : n < 5 ? 'двора' : 'дворов'}`, late: (l.find(([id]) => P[id].kW && P[id].w === 'bread' && !P[id].done) || [0])[0] });
  }
  if (P[W.ear].kS && !wnTurned(W) && !used('ear') && wnA(S, W.ear)) add('ear', `${WN_REPLY.ear.label}: ${wnA(S, W.ear).name}`, vs.filter(id => id !== W.ear).map(id => [id, wnBy(P[id].t, { proud: 1, fair: 2, loyal: 1 }, P[id].v === 0 ? 1 : 0)]), { note: 'никто не любит, когда за ним следят' });
  if (!used('dare')) add('dare', WN_REPLY.dare.label, vs.map(id => [id, wnBy(P[id].t, { proud: 1, talker: 1, coward: -1 }, 0)]), {});
  if (!used('word')) add('word', WN_REPLY.word.label, vs.filter(id => P[id].v === 0).sort((p, q) => p - q).slice(0, 3).map(id => [id, 1]), { note: 'дойдёт до тех, кто ещё решает' });
  return out.filter(x => x.op === 'answer' || x.fx.length || x.hits.length < wnBlows(S, W, '').length);
}
function wnReply(S, W, o) {
  const G = W.gat, A = wnReplies(S, W).find(x => x.op === o.op), L = wnA(S, W.L), k = G.args[G.round], fx = [], cfx = [];
  if (!A) return { ok: false, why: 'этого слова у вас нет' };
  G.used.push(o.op); W.acts.push([W.week, 'g', o.op, 0]);
  const called = G.who && wnA(S, G.who);
  for (const [id, d] of A.hits) wnMove(S, W, id, d, id === G.who ? 'called' : k === 'double' ? 'lie' : k === 'night' ? 'seen' : k === 'fear' ? 'threat' : 'speech', cfx, false);
  if (A.block && k === 'double') W.prom.forEach(x => { x.said = 1; });
  let text = '';
  if (o.op === 'answer') text = wnAt(W, WN_REPLY.answer.say[k], G.round) + (called ? ` ${called.name} выдыхает и остаётся рядом с вами.` : '');
  else if (o.op === 'truth') {
    if (A.risk && wnRoll(S, `d${W.deal}:risk`) * 6 < A.risk) { text = `Вы говорите, что видели. «И чем докажешь?» — спрашивает ${L.name}. Доказать нечем. В избе становится холодно.`; for (const id of wnVoters(S, W)) if (['fair', 'proud', 'loyal'].includes(W.P[id].t)) wnMove(S, W, id, -1, 'slander', fx, false); }
    else { text = W.clue === 3 ? wnT(S, WN_SIN[W.sin].proof(L), L) : `Вы говорите то, что видели сами: ${WN_SIN[W.sin].name}. ${L.name} смеётся. <Один|Одна>. Больше никто не смеётся.`; for (const [id, d] of A.fx) wnMove(S, W, id, d, 'truth', fx, false); W.st.truth = W.clue; }
  } else {
    if (o.op === 'grain') { wnGrain(S, W, W.grain, 0, fx); }
    const x = o.op === 'witness' ? wnA(S, A.who) : o.op === 'ear' ? wnA(S, W.ear) : L;
    text = wnAt(W, WN_REPLY[o.op].say)(x); if (A.late) { const m = wnA(S, A.late); if (m) text += ` «А зимой, когда ${fem(m, 'я просил', 'я просила')}, где был этот мешок?» — спрашивает ${m.name}. Но берёт.`; }
    for (const [id, d] of A.fx) wnMove(S, W, id, d, 'speech', fx, false);
  }
  const res = { ok: true, op: o.op, title: A.label, text: wnT(S, text, null), fx, arg: k, blocked: !!A.block, chief: called && o.op !== 'answer' ? [{ k: 'word', text: `${called.name} ${W.P[G.who].v > 0 ? `долго молчит. Но остаётся, где ${fem(called, 'стоял', 'стояла')}` : fem(called, 'ждал, что вы заступитесь. Не дождался', 'ждала, что вы заступитесь. Не дождалась')}.`, fx: cfx }] : cfx.length ? [{ k: 'word', text: 'Слова вождя задели тех, кому вы не ответили.', fx: cfx }] : [], ph: 'gather' };
  G.log.push({ k, op: o.op }); G.round++;
  if (G.round >= 3) { W.ph = 'vote'; wnVote(S, W); } else wnArgNext(S, W);
  W.res = res;
  return res;
}
function wnVoteLine(S, W, id, yes) {
  const p = W.P[id], m = wnA(S, id);
  let tag = 'base';
  if (p.lock) tag = 'kin'; else if (id === W.ear && !yes) tag = p.kS ? 'known' : 'ear';
  else if (!yes && p.v === 0) tag = 'zero';
  else { const own = p.tags.filter(x => yes ? x[1] > 0 : x[1] < 0).map(x => [x[0], Math.abs(x[1]) + 0.01 * x[2]]); const sum = {}; for (const [k, w] of own) sum[k] = (sum[k] || 0) + w; const own1 = Object.keys(sum).filter(x => !['kin', 'speech', 'feast'].includes(x)); tag = (own1.length ? own1 : Object.keys(sum)).sort((a, b) => sum[b] - sum[a])[0] || 'base'; if (yes && p.fear) tag = 'press'; }
  const V = WN_VOTE[yes ? 'for' : 'against']; if (yes && tag === 'give' && (p.w === 'debt' && p.done || p.full)) tag = p.w === 'debt' && p.done ? 'debt' : 'full';
  return { tag, text: wnT(S, wnVar(W, tag + yes, V[tag] || V.base), m) };
}
function wnVote(S, W) {
  const vs = wnVoters(S, W), rows = vs.map(id => { const p = W.P[id], yes = p.v > 0 && !(id === W.ear && !p.kS); return { id, yes, sure: Math.abs(p.v) }; });
  const yes = rows.filter(r => r.yes), no = rows.filter(r => !r.yes), need = wnNeed(S, W), won = yes.length >= need;
  // the order in which they stand up keeps the end open as long as it can be: the result is not touched by it
  const ear = r => r.id === W.ear && !wnTurned(W) && !W.P[W.ear].kS, side = (a, b) => ear(a) - ear(b) || b.sure - a.sure || a.id - b.id;
  yes.sort(side); no.sort(side);
  const out = [], [win, lose] = won ? [yes, no] : [no, yes], last = win.pop();
  while (win.length || lose.length) { const a = win.length ? lose.length / win.length : 9; out.push(a > 0.95 || !win.length ? (lose.length ? lose.shift() : win.shift()) : win.shift()); }
  if (last) out.push(last);
  W.votes = out.map(r => ({ id: r.id, name: wnA(S, r.id).name, yes: r.yes, ...wnVoteLine(S, W, r.id, r.yes) }));
  W.tally = { yes: rows.filter(r => r.yes).length, no: rows.filter(r => !r.yes).length, need, won };
}

/* --- the end: real in the world --- */
function winterName(W) {
  const s = W.st, T = W.tally, won = T && T.won;
  if (W.how === 'sold' || W.how === 'gone' || W.how === 'quit') return { sold: 'sold', gone: 'empty', quit: 'quit' }[W.how];
  if (won) return s.turned ? 'ear' : W.quick && W.quick <= 5 ? 'quick' : s.two && !s.caught ? 'two' : (s.press || 0) >= 2 ? 'fear' : !s.press && !s.rumor && !s.two && !W.bought ? 'mercy' : (s.rumor || 0) >= 2 ? 'tongues' : (s.grain || 0) >= 10 ? 'sacks' : s.truth === 3 ? 'truth' : T.yes === T.need ? 'one' : 'plain';
  return s.caught ? 'lies' : T && T.yes === T.need - 1 ? 'lone' : W.betrayed ? 'trust' : W.sus >= WN_HASTE ? 'noise' : W.sus <= 2 ? 'still' : 'lost';
}
function winterFinish(S) {
  const W = wnW(S); if (!W || W.ph !== 'vote') return { ok: false, why: 'сход ещё идёт' };
  return wnEnd(S, W, { how: W.tally.won ? 'win' : 'loss' });
}
function wnEnd(S, W, o) {
  W.how = o.how; W.ph = 'end';
  const g = S._g.get(W.g), a = wnA(S, W.me), L = wnA(S, W.L), vs = wnVoters(S, W), P = W.P, after = []; let lev = 0;
  W.betrayed = !wnTurned(W) && !P[W.ear].kS;
  const yes = (W.votes || []).filter(v => v.yes).map(v => wnA(S, v.id)).filter(Boolean);
  // what the winter leaves between people
  if (a) for (const id of vs) {
    const m = wnA(S, id), p = P[id]; if (p.lock) continue;
    bump(m, a, 0.08 * p.v);
    if (p.done && p.tags.some(x => x[0] === 'give')) bond(S, m, a, 'debt', `${fem(a, 'помог', 'помогла')} мне той зимой`, 0.5);
    if (p.sUsed === 'keep') bond(S, m, a, 'friend', `${fem(a, 'знал', 'знала')} мою тайну и ${fem(a, 'промолчал', 'промолчала')}`, 0.6);
    if (p.sUsed === 'press') bond(S, m, a, 'enemy', `${fem(a, 'держал', 'держала')} мою тайну в кулаке`, 0.5);
    if (p.tags.some(x => x[0] === 'lie')) bond(S, m, a, 'enemy', `${fem(a, 'обещал', 'обещала')} мне и другому одно и то же`, 0.4);
  }
  if (o.how === 'win' && a && L && g) {
    const cur = g.members.map(id => wnA(S, id)).filter(m => m && m !== L), n0 = g.members.length;
    // the village has chosen: those who stood up trust the new chief more than the old one — before the coup, whose rule
    // lets a fallen chief lead away all who trust him more: the winner's own voters must not leave with the loser
    for (const m of yes) { bump(m, a, 0.3); bump(m, L, -0.3); const d = (m.trust[L.id] || 0) - (m.trust[a.id] || 0); if (d >= 0) bump(m, L, -d - 0.05); }
    coup(S, g, L, a, yes, cur, `${a.name} ${fem(a, 'выходит', 'выходит')} против вождя на ${W.camp ? 'большом' : 'весеннем'} сходе: за ${fem(a, 'него', 'неё')} ${W.tally.yes} из ${W.tally.yes + W.tally.no}`);
    if (S.hero.crown && W.camp) { if (W.clue >= 3) S.hero.crown.sin = W.sin; if (W.saved) S.hero.crown.saved = 1; } // what is known of him decides what may be done with him
    after.push(wnT(S, `${L.name} снимает с шеи знак вождя и кладёт на стол. Не вам в руки, а на стол. «Посмотрим, как вы запоёте к осени».`, L));
    const gone = n0 - g.members.length;
    if (L.group !== g.id && gone > 1) after.push(`Наутро ${wnHe(L)} уходит из деревни и уводит тех, кто остался ${fem(L, 'ему', 'ей')} верен. Без них у огня ${pl(gone, 'пустует', 'пустуют', 'пустуют')} ${gone} ${pl(gone, 'место', 'места', 'мест')}.`);
    else if (W.saved) after.push(`У двери ${wnHe(L)} оборачивается: «Ребёнка моего вы вытащили. Мстить не буду».`);
    const e = wnA(S, W.ear), scared = vs.find(id => P[id].fear); if (e && W.betrayed) after.push(`Первым вас поздравляет ${e.name}. Улыбается так же, как улыбал${fem(e, 'ся', 'ась')} всю зиму.`.replace('Первым', fem(e, 'Первым', 'Первой')));
    if (scared !== undefined) after.push(`${wnA(S, scared).name} проходит мимо, не поднимая глаз. Почему, знаете только вы двое.`);
  } else if (o.how === 'loss' && a && L && g) {
    const ev = log(S, 'coup', `${a.name} ${fem(a, 'выходит', 'выходит')} против вождя ${wnGen(L)} на ${W.camp ? 'большом' : 'весеннем'} сходе — и проигрывает`, a.x, a.y, g.hue, { who: [a.id, L.id, ...yes.map(m => m.id)], gs: [g.id], why: sent([`за ${fem(a, 'него', 'неё')} встали ${W.tally.yes} из ${W.tally.yes + W.tally.no}`]) }).id; lev = ev;
    bond(S, L, a, W.saved ? 'rival' : 'enemy', `${fem(a, 'вышел', 'вышла')} против меня на сходе`, 0.7, false, ev); bump(L, a, -0.4); a.rep = clamp((a.rep || 0) - 0.08, -1, 1);
    bio(S, a, 'lawLost', `Выходит против вождя ${wnGen(L)} и проигрывает`, ev);
    after.push(W.saved ? `${L.name} ждёт, пока все выйдут. «За ребёнка — спасибо. За это — уходите с моих глаз до лета».` : `${L.name} не кричит. Обходит стол, наклоняется к вам: «Теперь моя очередь».`);
    if (yes.length) after.push(`${yes.slice(0, 3).map(m => m.name).join(', ')} ${yes.length === 1 ? 'идёт' : 'идут'} домой рядом с вами. Это ${yes.length === 1 ? 'тоже чего-то стоит' : 'уже немало'}.`);
  } else if (o.how === 'sold') { if (a && L) { a.wealth += 5; bump(L, a, 0.2); bump(a, L, 0.1); if (W.camp && W.told) wncAmends(S, W, a, L); } after.push('Весной вы сидите у самого огня. Тепло. Никто не просит вас встать. Никто с вами и не разговаривает.'); }
  else if (o.how === 'gone') after.push(`${W.Lname} больше не вождь этой деревни, и ваши руки тут ни при чём. Сход собирают, но спор уже о другом.`);
  else if (o.how !== 'quit') after.push('Ваша зима оборвалась раньше весны.');
  const camp = W.camp ? wncEnd(S, W, o.how, yes, after, lev) : null;
  const promised = W.prom.filter(x => !x.out).map(x => { const m = wnA(S, x.id); return m ? `${m.name}: ${WN_WANT[x.w].due}` : ''; }).filter(Boolean);
  // what the player never found out: only now it may be told (one who thought better of it learns nothing: the winter goes on without him)
  const hid = [], e = wnA(S, W.ear);
  if (e && !P[W.ear].kS) hid.push({ id: e.id, text: `${e.name} всю зиму ${fem(e, 'доносил', 'доносила')} вождю.` });
  if (W.clue < 3) hid.push({ id: L ? L.id : 0, text: `Чего вы не доказали: ${WN_SIN[W.sin].name}.` });
  const seen = new Set([W.ear]);
  for (const id of vs) { const p = P[id], m = wnA(S, id); if (p.lock || !p.sec || p.kS || seen.has(id)) continue; const x = p.sec.x && wnA(S, p.sec.x); seen.add(id); if (p.sec.x) seen.add(p.sec.x); hid.push({ id, text: `${m.name} ${wnT(S, WN_SECRET[p.sec.k].short(m, x || m), m)}.` }); }
  if (o.how === 'quit') hid.length = 0;
  W.name = winterName(W);
  const nm = WN_NAME[W.name];
  W.end = { how: o.how, key: W.name, all: Object.keys(WN_NAME).length - 1, name: nm[0], line: nm[1], after, promised: [...(o.how === 'win' ? promised : []), ...((camp && camp.loans) || [])], hid, week: W.week, ...(camp && { camp: 1, ...camp }) };
  if (camp && a) bio(S, a, 'arc', `${nm[0]}. ${nm[1]}`.replace(/[.]$/, ''), lev || undefined);
  S.hero.asks = []; if (W.camp) wncBack(S, o.how); if (g && o.how !== 'win') g.coupCool = 0;
  return { ok: true, end: true };
}

/* --- what the page may see --- */
function winterView(S) {
  const W = wnW(S); if (!W) return null;
  const L = wnA(S, W.L), me = wnA(S, W.me), vs = wnVoters(S, W), roads = W.kind === 'snow' && ['day', 'night', 'over', 'event'].includes(W.ph); // at the gathering everyone is there
  const people = vs.map(id => {
    const p = W.P[id], m = wnA(S, id), T = WN_TEMPER[p.t], x = p.sec && p.sec.x && wnA(S, p.sec.x);
    return { id, name: m.name, sex: m.sex, age: Math.floor(m.age), side: wnSide(W, id), stand: WN_STAND[wnSide(W, id)], lock: p.lock, tie: p.lock > 0 ? 'ваша семья' : p.lock < 0 ? 'семья вождя' : p.guard ? 'дружинник вождя' : '',
      temper: fem(m, ...T.w), tkey: p.t, tip: T.tip, want: p.kW && !p.lock ? wnWant(S, p) : '', wantDone: !!p.done, secret: p.kS ? wnT(S, WN_SECRET[p.sec.k].short(m, x || m), m) : '', skey: p.kS ? p.sec.k : '', sUsed: p.sUsed || '', far: roads && !p.lock && !wnReach(W, id), shut: roads ? wnShut(W, id) : 0, unshown: W.kind === 'loved' && !p.lock && !p.clue && p.v >= 1, wall: !!p.wall, clean: !!(p.clean || p.empty), empty: !!p.empty, fear: !!p.fear, turned: id === W.ear && wnTurned(W),
      hot: p.kS || p.clean || W.P[W.ear].kS ? 0 : (p.hot || 0) + (p.hint ? 1 : 0), cold: !!p.cold && !p.hot, ties: wnTies(S, W, id), pull: wnPull(S, W, id), near: p.near.map(q => wnA(S, q)).filter(Boolean).map(q => q.name), nearIds: p.near, acts: W.ph === 'day' || W.ph === 'night' ? wnActs(S, W, id) : [] };
  });
  const v = { camp: !!W.camp, ph: W.ph, week: W.week, last: W.last, left: Math.max(0, W.last - W.week), g: W.g, gname: W.gname, L: W.L, Lname: W.Lname, Lsex: W.Lsex, me: W.me, name: W.name && W.ph === 'end' ? W.name : '', hero: me ? me.name : '', edge: W.edge, grain: W.grain, sus: W.sus, wary: W.sus >= WN_WARY, clue: W.clue, seen: W.seen, haste: !!W.haste, leaks: W.leaks.length,
    people, for: wnFor(S, W), firm: wnFirm(S, W), need: wnNeed(S, W), of: vs.length, morning: W.morning || [], log: W.log.slice(-6), free: wnFree(S, W), deal: W.deal, kind: { key: W.kind || 'plain', ...WN_KIND[W.kind || 'plain'] }, sudden: wnSudden(W),
    why: W.told || (L ? wnT(S, wnWhy(W.why)(L, W.rival && wnA(S, W.rival), {}), L) : ''),
    chief: L ? W.chief.filter(c => !c.to || wnHere(S, W, c.to)).map(c => { const d = WN_CHIEF[c.k], m = c.to && wnA(S, c.to); return { k: c.k, to: c.to || 0, beat: !!c.beat, icon: d.icon, text: `${L.name} ${wnT(S, d.plan(L, m), m)}`, hint: c.k === 'threat' && W.P[c.to].t === 'proud' ? d.bold : c.k === 'grief' && L.sex === 'f' ? d.hint.replace('ему', 'ей') : d.hint, hit: m ? wnHit(W.P[c.to], c.k, W) : 0 }; }) : [] };
  if (W.ph === 'event') v.event = wnEventView(S, W);
  if (W.ph === 'gather') { const k = W.gat.args[W.gat.round]; v.gather = { round: W.gat.round, k, name: WN_ARG_NAME[k], text: wnT(S, wnAt(W, WN_ARG[k], W.gat.round)(L), null), who: W.gat.who, call: W.gat.who ? wnT(S, wnAt(W, WN_CALLED[W.P[W.gat.who].fear ? 'fear' : W.P[W.gat.who].t], W.gat.round)(wnA(S, W.gat.who)), wnA(S, W.gat.who)) : '', hits: wnBlows(S, W, ''), replies: wnReplies(S, W) }; }
  if (W.ph === 'vote' || W.ph === 'end') { v.votes = W.votes || []; v.tally = W.tally || null; }
  if (W.ph === 'end') v.end = W.end;
  return v;
}
