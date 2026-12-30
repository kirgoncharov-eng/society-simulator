// A whole life of a curious player, from the first day to old age, without a browser: every great thing of the campaign is
// taken up as it comes. Not a check of rules (each has its own), but a look at how they live together: where a year is
// empty, where all comes at once, what repeats, what is never met.
//   node tools/whole-life.mjs [жизней=6] [лет=45] [--seed=5000] [--read]   (≈10 с на жизнь)
//   --read  печатает дневник первой жизни: каждая остановка, что выбрано и чем кончилось.
//   --life=N  герою сразу 47 лет и жить ему N лет: посмотреть на старость, не дожидаясь её сорок лет
//   --sim=путь  другая сборка движка (dist/sim.cjs старой ветки): одна мерка для «до» и «после».
//   WHO=young|family|chief|old — кем начать; WAY=warm|bold|any — как отвечать.
// Что считается остановкой (Фаза А): вопрос, который сам остановил часы; страница семьи; событие мира, на котором страница
// останавливается (49-life). «Девять дней» приходят сами и считаются. Не остановка: вопрос сбоку и
// то, что игрок начал сам («Пять вечеров», зима, море, соседи).
// «Беды» — смерть и болезнь близких, война, пожар, голод: у них нет потолка, их число печатается отдельно.
// «Вы решили → Дальше»: сколько ответов показали итог карточкой, которая сама держит часы: всего и из них на обычных ответах
// (не повороты: H.last1.turn). В сборке без heroPace такая карточка шла за каждым ответом, кроме сбоку, сезона, рук и места.
// Стройка деревни: вождь ставит на карте; житель раз в сезон зовёт сход, если деревне чего-то не хватает.
// The player: answers with a die of his own (warm: kind effects first; bold: risk first), courts by «Пять вечеров», looks for
// the thief nine days, spends a winter against the chief, builds and sails, goes to neighbours, walks out twice a month,
// raises houses, and follows «Моё дело». After death the grown child goes on, till the years are over.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { winterPlayers, move, die } from './winter-players.mjs';
import { nineMove } from './nine-players.mjs';
import { courtingPlayers } from './courting-players.mjs';
import { mapOrder } from './by-map.mjs';
const A = process.argv.slice(2), SIM = createRequire(import.meta.url)(resolve(((A.find(x => x.startsWith('--sim=')) || '').slice(6)) || fileURLToPath(new URL('../dist/sim.cjs', import.meta.url)))), [N = 6, YEARS = 45] = A.filter(x => /^\d+$/.test(x)).map(Number), READ = A.includes('--read'), SHORT = +((A.find(x => x.startsWith('--life=')) || '').slice(7) || 0), SEED = +((A.find(x => x.startsWith('--seed=')) || '').slice(7) || 5000), WHO = process.env.WHO || 'young', WAY = process.env.WAY || 'warm';
const { choose } = courtingPlayers(SIM), pick = (R, l) => l[Math.floor(R() * l.length)], year = t => Math.floor(t / 360), SEAS = ['зима', 'весна', 'лето', 'осень'], at = S => `${year(S.tick)} г., ${SEAS[SIM.seasonOf(S.tick, S.climate)]}`;
const LINE = new Set(['sea', 'grown', 'built', 'word', 'farewell', 'near', 'call', 'elder']); // told by a line over the map (49-life)
// the world's events the page stops for (49-life lifeClaims), one measure for any build; what a build tells by a letter instead
// (S.hero.soft) is not a stop
function claims(S, a, e) {
  const H = S.hero, ids = [...(e.who || []), ...(e.author ? [e.author] : []), ...(e.against || [])], me = ids.includes(a.id), N = H.nine, W = H.winter, L = H.last1;
  if (e.secret) return !!(H.ev[e.id] && H.ev[e.id][1] === 'told'); if (e.type === 'case' && e.court && /(^|\. )Вы решаете /.test(e.text || '') || e.type === 'marriage' && me) return false;
  if (N && (e.type === 'case' || e.type === 'exile') && e.t >= N.t0 && e.t <= N.at) return false; if (e.type === 'marriage' || e.type === 'case') return ids.some(id => { const m = S._a.get(id); return m && (m === a || m.id === a.spouse || m.mother === a.id || m.father === a.id); });
  if (W && W.camp && e.t >= W.t0 && e.t <= W.t0 + 90 && (e.type === 'coup' || e.type === 'exile')) return false; if (e.type === 'coup') return (e.who || [])[0] === a.id; if (e.type === 'exile') return me; if (e.type === 'ransom' && L && /^(war|threat)$/.test(L.k) && !L.late && e.t - L.t < 3) return false;
  if (e.type === 'battle' || e.type === 'ransom') return me || !!a.group && (e.gs || []).slice(0, 2).includes(a.group) && !e.causes; return e.type === 'rite' && me && /опекун|взять .*детей|к себе осиротевш/.test(e.text || '');
}
// trouble has no ceiling: death and illness of kin, war, fire, hunger
const GRAVE = d => /^(brink|kid|war|threat|fall)$/.test(d.k) || d.k === 'семья' && d.did === 'death' || d.k === 'событие' && /^(battle|ransom|exile)$/.test(d.did) || /^(hungry\.|swan\.(fire|murrain)|woods\.storm|alone\.(first|hunger|winter|wolf)|sail\.raid|elder\.raid)/.test(d.key || '');
// what he has begun himself is a table of his own, not a stop
const OWN = new Set(['стройка', 'пять вечеров', 'девять дней', 'зима', 'море', 'прогулка', 'моё дело', 'соседи', 'успеть', 'у костра', 'починка']);
const first = { young: a => a.age >= 18 && a.age < 27 && !a.spouse, family: a => a.age >= 20 && a.age < 36 && a.spouse, chief: a => a.role === 'leader', old: a => a.age >= 44 && a.age < 58 };

export function wholeLife(seed, years = YEARS, way = WAY, who = WHO) {
  let S = SIM.newWorld(seed, {}); for (let d = 0; d < 6; d++) SIM.step(S); // they have landed
  const pool = S.agents.filter(a => a.group && first[who](a)).sort((p, q) => p.id - q.id); let h = pool[seed % Math.max(1, pool.length)] || S.agents.filter(a => a.age >= 18 && a.age < 30)[0]; if (!h) return null;
  if (SHORT) { h.age = Math.max(h.age, 47); h.life = h.age + SHORT; } // a shorter road to the last year: for looking at old age
  SIM.setHero(S, h.id); const R = die(seed * 31 + 7), L = { seed, days: [], years: {}, heirs: 0, end: 0, err: [], wealth: [], roles: {}, misses: {}, next: { all: 0, plain: 0, turns: {} }, idea: { months: 0, could: 0, sent: 0, yes: 0, stands: 0, chief: 0 } }; let n = 0, t0 = S.tick;
  const send = (kind, args) => { const id = `w${++n}`; return SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }) ? id : null; };
  const own = new Set(), met = new Set(); // the scenes he has opened himself: he went there; a question put off and asked again next day is one stop
  const note = (k, title, did = '', out = '', stop = 1) => L.days.push({ t: S.tick, at: at(S), age: S.hero && S._a.get(S.hero.id) ? Math.floor(S._a.get(S.hero.id).age) : 0, k, title, did, out: String(out || '').slice(0, 260), stop, n: ((S._g.get((S._a.get((S.hero || {}).id) || {}).group) || {}).members || []).length });
  const step = () => { SIM.step(S); };
  const order = (kind, args) => { const id = send(kind, { by: S.hero.id, ...args }); if (!id) return { ok: false, why: 'не принято' }; const was = new Set(((S.scenes || {}).open || []).map(q => q.ask)); step(); for (const q of (S.scenes || {}).open || []) if (!was.has(q.ask)) own.add(q.ask); return (S.intentResults[id] || {}).result || { ok: false, why: '?' }; };
  const tone = x => { const E = Array.isArray(x[3]) ? x[3] : []; return E.reduce((s, e) => s + ({ good: 1, gain: 1, bad: -1.4, pay: -0.3, risk: way === 'bold' ? 0.8 : -0.2 }[e.tone || e[1]] || 0), 0); };
  // what waits for an answer
  function asks() {
    let did = 0; for (const x of SIM.heroAsks(S).asks) {
      if (x.sent) continue; const O = x.opts; let o;
      if (x.k === 'season') o = O.find(q => q[0] === 'roof') || (R() < 0.6 ? O.find(q => q[0] === x.def) : pick(R, O)) || O[0];
      else o = way === 'any' ? pick(R, O) : O.map(q => [q, tone(q) + R() * 1.6]).sort((p, q) => q[1] - p[1])[0][0];
      if (x.k === 'scene' && x.side && x.left > 12 && R() < 0.8) continue; // what waits aside waits a little
      const id = send('answer', { ask: x.id, opt: o[0], keep: x.k === 'season' }); if (!id) continue; did++; const T = { t: S.tick, k: x.k, title: x.title, did: o[1], side: x.side ? 1 : 0, id }; asked.push(T); note(x.k === 'scene' ? 'сцена' : x.k, x.title, o[1], '', own.has(x.id) && (x.k !== 'scene' || /^(near\.(grief|build|court|sit)$|(dusk|isle|voy)\.)/.test(((S.scenes || {}).open || []).find(q => q.ask === x.id)?.key || '')) ? 2 : x.side || met.has(x.id) ? 0 : 1); met.add(x.id); T.row = L.days[L.days.length - 1]; const sc = S.scenes && S.scenes.open.find(q => q.ask === x.id); if (sc) { T.row.key = sc.key; T.row.why = x.why; }
    } return did;
  }
  const asked = [];
  function told() { while (asked.length) { const T = asked.shift(), r = (S.intentResults || {})[T.id]; if (r && r.result) { const last = S.hero && S.hero.last1, turn = SIM.heroPace ? last && last.turn : !T.side && !/^(season|hands|place)$/.test(T.k); if (turn && !T.side) { L.next.all++; if (SIM.heroPace) L.next.turns[last.turn] = (L.next.turns[last.turn] || 0) + 1; else L.next.plain++; } T.row.out = String(r.result.said || r.result.why || '').slice(0, 260); if (!r.result.ok) { const reason = `${T.k}: ${r.result.why || r.result.said || 'нет объяснения'}`; L.misses[reason] = (L.misses[reason] || 0) + 1; } } } }
  function winter() {
    const c = SIM.winterCan(S); if (!c || !c.ok || R() < 0.5) return; const w = SIM.winterBegin(S); if (!w.ok) return; note('зима', `Зима против вождя: ${c.Lname}`); const row = L.days[L.days.length - 1], name = pick(R, ['clever', 'honest', 'fear', 'tongue']);
    for (let i = 0; i < 90; i++) { const v = SIM.winterView(S); if (!v || v.ph === 'end') { row.out = v && v.end ? `${v.end.how || ''} ${v.end.title || ''}` : ''; break; } let q; if (v.ph === 'over') { for (let d = 0; d < 7; d++) step(); q = SIM.winterWeek(S); } else if (v.ph === 'vote') q = SIM.winterFinish(S); else q = SIM.winterAct(S, move(v, R, name)); if (!q || !q.ok) { L.err.push(`зима: ${q && q.why}`); SIM.winterQuit(S); break; } }
  }
  function nine() {
    const v0 = SIM.nineView(S); if (!v0 || v0.ph === 'end') return; note('девять дней', v0.title || 'Ночью беда'); const row = L.days[L.days.length - 1]; if (v0.ph === 'new') { const q = SIM.nineAct(S, { op: (v0.new && v0.new.opts ? v0.new.opts[0].op : 'go'), to: 0 }); if (!q.ok) { SIM.nineBegin(S, {}); } }
    for (let i = 0; i < 70; i++) { const v = SIM.nineView(S); if (!v || v.ph === 'end') { row.out = v && v.end ? `${v.end.how || ''} ${v.end.title || ''}` : ''; break; } if (v.ph === 'over') { step(); SIM.nineNext(S); continue; } if (v.ph === 'new') { SIM.nineQuit(S); break; } const q = SIM.nineAct(S, nineMove(v, 'careful', R)); if (!q || !q.ok) { L.err.push(`девять дней (${v.ph}): ${q && q.why}`); SIM.nineQuit(S); break; } }
  }
  function woo() {
    const a = S._a.get(S.hero.id); if (a.spouse || a.age < 18) return; const c = SIM.courtChoices(S, a.id, 6).map(x => SIM.wooCan(S, x.id)).find(q => q && q.ok); if (!c) return; if (!SIM.wooBegin(S, c.id).ok) return; note('пять вечеров', `Сватовство: ${c.name}`); const row = L.days[L.days.length - 1];
    for (let i = 0; i < 90; i++) { const v = SIM.wooView(S); if (!v || v.ph === 'end') { row.out = v && v.end ? `${v.end.how || ''} ${v.end.title || ''}` : ''; break; } if (v.ph === 'over') { for (let d = 0; d < (v.step || 5); d++) step(); const q = SIM.wooNext(S); if (!q || !q.ok) { SIM.wooQuit(S); break; } continue; } const m = choose(v, 'kind', R); if (!m) { const q = SIM.wooFinish(S); if (!q || !q.ok) { SIM.wooQuit(S); break; } continue; } const q = SIM.wooAct(S, { op: m.op, to: m.to || 0 }); if (!q || !q.ok) { L.err.push(`сватовство (${v.ph}): ${q && q.why}`); SIM.wooQuit(S); break; } }
  }
  function sail() { // over the sea and home again
    const V = SIM.seaView(S), a = S._a.get(S.hero.id); if (!V || V.st !== 'ready' || V.no || V.wait || a.wealth < 14 || S.tick - (L.sailed || -1e9) < 500) return; const mates = SIM.seaMates(S, a).filter(m => m.ok); if (mates.length < 2) return; for (const m of mates.slice(0, 3)) order('sea', { op: 'crew', id: m.id }); if (!S.hero || S.hero.dead || S.sea.st !== 'ready') return;
    const to = V.isles.length > 1 && (L.trips || 0) % 2 ? 2 : 1, r = order('sea', { op: 'sail', v: Math.min(12, Math.floor(a.wealth / 2)), to }); if (!r.ok) return; L.sailed = S.tick; L.trips = (L.trips || 0) + 1; note('море', `Плавание ${L.trips}${to > 1 ? ' к чужому острову' : ''}`); let d = 0;
    while (S.hero && !S.hero.dead && S.sea && ['way', 'out', 'sea', 'landing'].includes(S.sea.st) && d++ < 40) { if (S.sea.st === 'landing') { S = SIM.seaCross(S); break; } asks(); step(); told(); }
    let k = 0; while (S.sea && S.sea.guest && S.sea.st !== 'leaving' && k++ < 60) { if (SIM.heroAsks(S).asks.length) { asks(); step(); told(); continue; } const q = SIM.seaView(S), p = q.left > 0 && pick(R, q.places); const z = order('sea', p ? { op: 'go', k: p.k } : { op: 'home' }); if (!z.ok) break; }
    if (S.sea && S.sea.guest) S = SIM.seaReturn(S); d = 0; while (S.hero && !S.hero.dead && S.sea && S.sea.st === 'back' && d++ < 40) { asks(); step(); told(); }
  }
  function aim() {
    const M0 = SIM.heroAim(S); if (!M0 || !M0.acts) return; const keys = (M0.open || []).map(o => o.key), M = keys.length > 1 ? SIM.heroAim(S, pick(R, keys)) : M0, X = (M.acts || []).filter(x => x.k === 'cmd' || x.k === 'sure' || x.k === 'work'), x = X[0]; L.roles[M0.key] = (L.roles[M0.key] || 0) + 1; if (!x) return;
    if (x.k === 'work') { const T = S.hero.task, id = send('work', { by: S.hero.id, since: T ? T.t || T.since || 0 : 0, opt: x.opt }); if (id) step(); return; } if (x.cmd === 'court') return woo(); if (x.cmd === 'move' || x.cmd === 'asylum') return; if (x.cmd === 'place' && SIM.heroPace) return build(); // on the map
    const arg = x.arg; let args = arg == null ? {} : x.cmd === 'promise' ? { k: arg } : x.cmd === 'chief' ? { k: arg } : { to: +arg }; if (x.cmd === 'favor') { const f = ((SIM.heroFavors(S) || {}).list || []).find(q => q.id === +arg); if (!f || !f.need) return; args = { to: f.id, need: f.need.k }; } const r = order(x.cmd, args); note('моё дело', x.label, M.title, r.ok ? r.said || 'сделано' : `нет: ${r.why}`, 0);
  }
  // the village's works: a chief orders on the map, a villager speaks at the gathering once a season with a log or two of his own
  function build() {
    const V = SIM.heroRaise && SIM.heroRaise(S), c = V && V.common; if (!c) return; if (!c.folk) { if (c.order || R() < 0.4) return; const o = c.kinds.some(x => x.ask && !x.no) && mapOrder(SIM, S); if (o) { const r = order('raise', o); if (r.ok) { L.idea.chief++; note('стройка', o.k, 'вождь', r.said || '', 0); } } return; }
    L.idea.months++; if (c.order || !SIM.proposeVoice) return; const X = c.kinds.filter(x => !x.no).sort((p, q) => !!q.ask - !!p.ask)[0], o = X && mapOrder(SIM, S, X.k); if (!o) return; L.idea.could++;
    if (S.tick - (L.idea.t ?? -1e9) < 90 || !X.ask && R() < 0.7) return; if (S._a.get(S.hero.id).wealth > 8) o.grain = 1; const v = SIM.proposeVoice(S, o.k, o.x, o.y, o.ang, { grain: o.grain || 0 }); if (!v || !v.pass && R() < 0.6) return;
    L.idea.t = S.tick; const r = order('raise', o); if (!r.ok) return; L.idea.sent++; if (r.pass) L.idea.yes++; note('стройка', o.k, 'на сходе', r.said || '', 0);
  }
  const fam = () => { const p = Object.keys((S.hero && S.hero.mem) || {}).filter(k => +k < 0).map(k => S.hero.mem[k]); return p; };
  const softPage = p => (S.hero.soft || []).some(id => (S.hero.mem || {})[id] === p);
  let mem = 0, evAt = null, evWho = 0; const toldS = new Set();
  while (S.tick - t0 < years * 360) {
    if (!S.hero || S.hero.dead) { // the grown child goes on
      const dead = S.hero && S.hero.dead, was = S.hero && S.hero.id, k = SIM.kidsOf ? S.agents.filter(q => (q.mother === was || q.father === was) && q.age >= 16).sort((p, q) => q.age - p.age)[0] : null; { const F = S.hero && S.hero.fire, D = S.hero && S.hero.dusk; note('смерть', 'Герой умирает', k ? `дальше живёт ${k.name}` : 'род прервался', D ? D.L.map(x => `${x.k}:${x.st}${x.how ? `/${x.how}` : ''}`).join(', ') : ''); if (F) for (const x of F.lines) note('у костра', `${x.name}: «${x.text || '…молчит'}»`, x.k, '', 0); } if (!k) { L.end = S.tick; break; } SIM.setHero(S, k.id, true); send('decide', { on: true }); L.heirs++; mem = 0; step(); continue;
    }
    if (S.tick === t0) { send('decide', { on: true }); send('sea', { by: S.hero.id, op: 'open' }); }
    const a = S._a.get(S.hero.id), quiet = !SIM.tableOn(S); if (S.tick % 90 === 0) L.wealth.push([year(S.tick), Math.round(a.wealth)]);
    if (SIM.nineView(S) && SIM.nineView(S).ph === 'new') nine(); // the thief's nights come by themselves and take the table at once: till Фаза А this player never saw them
    if (!S.hero || S.hero.dead) continue;
    if (quiet) { if (!S.sea && S.tick % 60 === 0) send('sea', { by: S.hero.id, op: 'open' }); if (S.hero && !S.hero.dead) winter(); if (S.hero && !S.hero.dead && S.tick % 40 === 7) woo(); if (S.hero && !S.hero.dead && S.sea && !S.sea.guest && S.tick % 9 === 0) sail(); }
    if (!S.hero || S.hero.dead) continue;
    if (quiet && S.hero.dusk && S.tick % 4 === 0) { const M = SIM.heroAim(S, 'dusk'), l = M && (M.rows || []).filter(x => x.act && x.act.cmd === 'dusk'); if (l && l.length) { const x = pick(R, l), r = order('dusk', { id: x.act.arg }); note('успеть', `${x.name}: ${x.word}`, x.act.label, r.ok ? r.said || '' : r.why, 0); if (!S.hero || S.hero.dead) continue; } }
    if (quiet && S.tick % 30 === 12) { build(); if (S.hero && S.hero.prop) L.idea.stands = (S.hero.prop.stands || []).length; if (!S.hero || S.hero.dead) continue; }
    if (quiet && S.tick % 11 === 0) aim(); if (!S.hero || S.hero.dead) continue;
    if (quiet && S.tick % 5 === 0) { const V = SIM.heroNear(S), o = V && V.open.find(q => !q.no); if (o && R() < 0.6) { const r = order('near', { id: o.id }); note('соседи', o.text, 'пойти', r.ok ? '' : r.why, 0); } }
    if (quiet && S.tick % 15 === 3 && SIM.strollCan(S).ok) { const c = SIM.strollCalls(S)[0]; if (c) { const V = SIM.strollView(S, c.id), op = V && pick(R, ['talk', 'help', 'talk']); const r = V && SIM.strollCmd(S, { by: S.hero.id, to: c.id, op, minute: 700 }); if (r) note('прогулка', c.why || c.topic, op, r.said || r.why || '', 0); } }
    asks(); step(); told(); if (!S.hero) continue;
    { const m = S._a.get(S.hero.id), soft = S.hero.soft || []; if (evAt == null || evWho !== S.hero.id) { evAt = S.evId || 0; evWho = S.hero.id; toldS.clear(); for (const id of S.secrets || []) if (S.hero.ev[id]) toldS.add(id); } for (const id of S.secrets || []) if (id <= evAt && !toldS.has(id) && S.hero.ev[id] && S.hero.ev[id][1] === 'told') { toldS.add(id); note('событие', (SIM.eventById(S, id) || {}).text || 'тайна', 'secret', '', soft.includes(id) ? 0 : 1); } if (m) for (let id = evAt + 1; id <= (S.evId || 0); id++) { if ((S.secrets || []).includes(id) && S.hero.ev[id]) toldS.add(id); const e = SIM.eventById(S, id); if (e && claims(S, m, e)) note('событие', e.text, e.type, '', soft.includes(id) ? 0 : 1); } evAt = S.evId || 0; }
    const P = fam(); if (P.length > mem) { for (const p of P.slice(mem)) note('семья', p.you || p.text || p.type, p.type || '', '', LINE.has(p.type) && !p.back || softPage(p) ? 0 : 1); mem = P.length; }
  }
  L.end ||= S.tick; L.S = S; L.t0 = t0; return L;
}

// the rhythm of a life, in the words of the task: real stops (one a day), the troubles apart, silence, the tightest month
export function rhythm(L) {
  const D = L.days.filter(d => d.stop === 1 && (!OWN.has(d.k) || d.k === 'девять дней') && d.k !== 'смерть'), day = new Map(); for (const d of D) { const x = day.get(d.t) || { t: d.t, grave: true, l: [] }; x.grave = x.grave && GRAVE(d); x.l.push(d); day.set(d.t, x); }
  const T = [...day.values()].sort((p, q) => p.t - q.t), Y = Math.max(1, Math.round((L.end - L.t0) / 360)), years = Array(Y).fill(0), calm = Array(Y).fill(0), side = Array(Y).fill(0); for (const x of T) { const y = Math.min(Y - 1, Math.floor((x.t - L.t0) / 360)); years[y]++; if (!x.grave) calm[y]++; }
  for (const d of L.days) if (d.stop === 0 && !OWN.has(d.k) && !/^(семья|событие)$/.test(d.k)) side[Math.min(Y - 1, Math.floor((d.t - L.t0) / 360))]++;
  const month = l => l.reduce((m, x, i) => Math.max(m, l.slice(i).filter(y => y.t - x.t < 30).length), 0), own = L.days.filter(d => OWN.has(d.k) && /^(пять вечеров|девять дней|зима|море)$/.test(d.k)), at = [L.t0, ...T.map(x => x.t), L.end].sort((p, q) => p - q), all = [L.t0, ...T.map(x => x.t), ...own.map(d => d.t), L.end].sort((p, q) => p - q), gap = l => l.reduce((m, t, i) => i ? Math.max(m, t - l[i - 1]) : 0, 0);
  return { stops: T.map(x => [x.t - L.t0, x.grave ? 1 : 0, x.l[0].n]), years, calm, side, gap: gap(at), gapOwn: gap(all), month: month(T), monthCalm: month(T.filter(x => !x.grave)), graves: T.filter(x => x.grave).length, first: L.days.filter(d => d.t - L.t0 < 360 && d.k === 'сцена').map(d => [d.t - L.t0, d.key, d.title, d.stop]) };
}
const med = l => { const q = l.slice().sort((x, y) => x - y); return q.length % 2 ? q[q.length >> 1] : (q[q.length / 2 - 1] + q[q.length / 2]) / 2; };

if (process.argv[1] && process.argv[1].endsWith('whole-life.mjs')) {
  const lives = [], OUT = (A.find(x => x.startsWith('--json=')) || '').slice(7); for (let i = 0; i < N; i++) { const s = SEED + 7919 * i, c = performance.now(); let L; try { L = wholeLife(s); } catch (e) { console.log(`остров ${s}: ОШИБКА ${e.stack.split('\n').slice(0, 4).join(' | ')}`); continue; } if (!L) continue; L.ms = performance.now() - c; lives.push(L); }
  if (READ && lives[0]) for (const d of lives[0].days) console.log(`${d.at}, ${d.age} лет [${d.k}${d.key ? ` ${d.key}` : ''}${d.stop === 1 ? '' : d.stop === 2 ? ' сам' : ' ·'}] ${d.title}\n      → ${d.did}${d.out ? `\n      = ${d.out}` : ''}`);
  if (OUT) writeFileSync(OUT, JSON.stringify(lives.map(({ S, ...L }) => L)));
  const all = {}, add = (o, k, v = 1) => { o[k] = (o[k] || 0) + v; };
  for (const L of lives) {
    const Y = Math.ceil((L.end - L.t0) / 360), stops = Array(Y).fill(0), side = Array(Y).fill(0), T = L.days.filter(d => d.stop === 1).map(d => d.t); for (const d of L.days) { const y = Math.floor((d.t - L.t0) / 360); if (y < Y) (d.stop === 1 ? stops : side)[y]++; add(all, d.key || d.k); } let gap = 0, gapAt = 0; for (let i = 1; i < T.length; i++) if (T[i] - T[i - 1] > gap) { gap = T[i] - T[i - 1]; gapAt = T[i - 1]; } let burst = 0, burstAt = 0; for (let i = 0; i < T.length; i++) { let j = i; while (j < T.length && T[j] - T[i] < 30) j++; if (j - i > burst) { burst = j - i; burstAt = T[i]; } }
    const titles = {}; for (const d of L.days) if (d.k === 'сцена') add(titles, d.key); const rep = Object.entries(titles).sort((p, q) => q[1] - p[1]).slice(0, 4).map(([k, v]) => `${k}×${v}`);
    console.log(`\nостров ${L.seed}: ${Y} лет, наследников ${L.heirs}, ${(L.ms / 1000).toFixed(0)} с\n  остановок по годам: ${stops.join(' ')}\n  сбоку по годам:     ${side.join(' ')}\n  самая долгая тишина ${gap} дн. с года ${year(gapAt)}; самый тесный месяц: ${burst} остановок в году ${year(burstAt)}\n  зерно по годам: ${L.wealth.filter((_, i) => i % 8 === 0).map(w => w[1]).join(' ')}\n  чаще всего: ${rep.join(', ')}${L.err.length ? `\n  сбои бота: ${[...new Set(L.err)].slice(0, 5).join('; ')}` : ''}${Object.keys(L.misses).length ? `\n  не вышло: ${Object.entries(L.misses).slice(0, 6).map(([k, v]) => `${k} ×${v}`).join('; ')}` : ''}`);
  }
  const Q = lives.map(rhythm); Q.forEach((q, i) => console.log(`\nритм ${lives[i].seed}: остановок по годам ${q.years.join(' ')} (без бед ${q.calm.join(' ')}), бед ${q.graves}; тишина ${q.gap} дн. (с тем, что начал сам, ${q.gapOwn}); тесный месяц ${q.month} (без бед ${q.monthCalm}); вопросов сбоку ${q.side.join(' ')}\n  первый год: ${q.first.map(f => `${f[0]} ${f[1]}${f[3] ? '' : '·'}`).join(', ')}`));
  const Y = Q.flatMap(q => q.years), C = Q.flatMap(q => q.calm), B = Q.flatMap(q => q.side); console.log(`\nИТОГ: остановок в год мин/медиана/макс ${Math.min(...Y)}/${med(Y)}/${Math.max(...Y)}, без бед ${Math.min(...C)}/${med(C)}/${Math.max(...C)}; тишина макс ${Math.max(...Q.map(q => q.gap))} дн. (${Q.map(q => q.gap).join(' ')}); тесный месяц ${Math.max(...Q.map(q => q.month))}, без бед ${Math.max(...Q.map(q => q.monthCalm))}; сбоку в год ${Math.min(...B)}/${med(B)}/${Math.max(...B)}`);
  console.log(`\nвсего встреч по видам: ${Object.entries(all).sort((p, q) => q[1] - p[1]).map(([k, v]) => `${k} ${(v / lives.length).toFixed(1)}`).join(', ')}`);
}
