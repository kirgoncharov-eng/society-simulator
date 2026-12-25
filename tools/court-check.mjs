// КМ9.5 «Приговор становится обычаем»: node tools/court-check.mjs [островов] [лет]
// 1. Islands 5000 + 7919·i without a hero, twice: as the world is, and with S.noCourtCustom (rulings never turn into
//    customs of these four kinds). The same islands show what the custom changes: how many disputes reach the judge,
//    how many losers blame the judge, how many coups follow. Every ruling stands in the chronicle with its reasons.
//    On 12+ islands over 40+ years at least one judge must fall under his own custom.
// 2. The hero as chief: disputes in his village come to him as a question, with the custom named; his answer rules.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const nums = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number);
const ISL = nums[0] || 3, YEARS = nums[1] || 30;
const KEYS = ['n', 'skipped', 'feared', 'byCustom', 'blame', 'party', 'judgeSelf', 'judgeUnder', 'judgeUnderOwn', 'judgeBroke', 'forgotten', 'mezha', 'potrava', 'dolg', 'ochered'];

function run(noCustom) {
  const T = { coups: 0, customs: 0 }, stories = [], chron = { n: 0, why: 0 };
  for (const k of KEYS) T[k] = 0;
  for (let i = 0; i < ISL; i++) {
    const S = SIM.newWorld(5000 + 7919 * i, {});
    if (noCustom) S.noCourtCustom = true;
    let last = 0;
    for (let t = 0; t < 360 * YEARS; t++) {
      SIM.step(S);
      // the chronicle keeps only its last events: the rulings are read the day they are written
      for (const e of S.events) {
        if (e.id <= last) break;
        if (!e.court) continue;
        chron.n++; if (e.why && e.why.length > 10) chron.why++;
        if (e.under && e.own && stories.length < 3 && !stories.some(s => s.startsWith(e.text))) stories.push(`${e.text}. ${e.why}`);
      }
      last = S.events.length ? S.events[0].id : last;
    }
    const C = S.stats.court || {};
    for (const k of KEYS) T[k] += C[k] || 0;
    T.coups += S.stats.coups || 0;
    for (const g of S.groups) if (!g.dead) for (const k in g.customs || {}) if (SIM.COURT_KINDS[k]) T.customs++;
  }
  return { T, stories, chron };
}
const W = run(false), O = run(true);
const pc = (a, b) => (b ? Math.round(100 * a / b) : 0) + '%';
console.log(`court: ${ISL} островов × ${YEARS} лет`);
for (const [name, R] of [['с обычаем', W], ['без обычая', O]]) {
  const T = R.T;
  console.log(`  ${name}: споров дошло до суда ${T.n} (межа ${T.mezha}, потрава ${T.potrava}, долг ${T.dolg}, очередь ${T.ochered}); не стали судиться: знали обычай ${T.skipped}, побоялись вождя ${T.feared}`);
  console.log(`    по обычаю решено ${T.byCustom} (${pc(T.byCustom, T.n)}); проигравший винит судью ${T.blame} (${pc(T.blame, T.n)}); вождь — сторона ${T.party}, судил сам себя без обычая ${T.judgeSelf}`);
  console.log(`    вождь под обычаем ${T.judgeUnder} (под своим же ${T.judgeUnderOwn}), сломал обычай ${T.judgeBroke}, обычаев забыто ${T.forgotten}; обычаев этих споров в конце ${T.customs}; переворотов ${T.coups}`);
}
for (const s of W.stories) console.log(`  · ${s}`);
assert.equal(O.T.customs, 0, 'without customs a custom of these disputes appeared');
assert.ok(W.T.n > 0, 'no dispute reached a judge');
assert.equal(W.chron.why, W.chron.n, 'a ruling without its reasons in the chronicle');
if (ISL >= 6 && YEARS >= 30) assert.ok(W.T.customs > 0 && W.T.byCustom > 0, 'no ruling became a custom');
if (ISL >= 12 && YEARS >= 40) assert.ok(W.T.judgeUnderOwn >= 1, 'no judge fell under his own custom');

// 2. the hero as chief
let n = 0;
const order = (S, kind, args) => { const id = `c${++n}`; assert.ok(SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }), `${kind} did not queue`); return id; };
const H = { asks: 0, ruled: 0, lines: [] };
for (let seed = 5000; seed < 5003 && H.asks < 2; seed++) {
  const S = SIM.newWorld(seed, {});
  for (let d = 0; d < 360; d++) SIM.step(S);
  const g = S.groups.filter(x => x.home && !x.dead && x.gov !== 'assembly').sort((p, q) => q.members.length - p.members.length)[0];
  if (!g) continue;
  const L = S._a.get(g.leader); SIM.setHero(S, L.id); order(S, 'decide', { on: true });
  const seen = new Set();
  for (let d = 0; d < 360 * 8 && H.asks < 2; d++) {
    for (const x of SIM.heroAsks(S).asks) {
      if (seen.has(x.id)) continue; seen.add(x.id);
      let opt = x.def;
      if (x.k === 'court') { H.asks++; opt = x.def === 'a' ? 'b' : 'a'; H.lines.push(`${x.title} — ${x.why.join('; ')}; выбрано: ${x.opts.find(o => o[0] === opt)[1]}`); }
      else if (x.k === 'season') opt = x.opts.some(o => o[0] === 'rule') ? 'rule' : x.def;
      order(S, 'answer', { ask: x.id, opt });
    }
    const ev0 = S.evId;
    SIM.step(S);
    for (const e of S.events) { if (e.id <= ev0) break; if (e.court && / (решаете) /.test(e.text)) { H.ruled++; H.lines.push(`  → ${e.text}. ${e.why}`); } }
    if (g.dead || g.leader !== L.id) break;
  }
}
console.log(`court: глава-герой — вопросов о суде ${H.asks}, решено словом героя ${H.ruled}`);
for (const l of H.lines.slice(0, 6)) console.log(`  ${l}`);
assert.ok(H.asks >= 1, 'the hero as chief was never asked to judge');
assert.ok(H.ruled >= 1, 'the hero\'s answer did not rule');
// 3. the same two again: it is said who won then, there is a way to end it, and ended it does not come back. What the
//    hero's own custom settles is settled without him, unless one of the two is dear or hostile to him
{ const S = SIM.newWorld(5000, {}); for (let d = 0; d < 760; d++) SIM.step(S);
  const g = S.groups.filter(x => x.home && !x.dead && x.gov !== 'assembly' && x.members.length > 6).sort((p, q) => q.members.length - p.members.length)[0], L = S._a.get(g.leader); SIM.setHero(S, L.id); S.hero.decide = true;
  const free = g.members.map(i => S._a.get(i)).filter(m => m && m !== L && m.age >= 18 && m.id !== L.spouse && !(m.mother && m.mother === L.mother) && m.mother !== L.id && m.father !== L.id && L.mother !== m.id && L.father !== m.id && m.patron !== L.id), A = free[0], B = free.find(m => m !== A && m.id !== A.spouse);
  for (const m of [A, B]) { delete (m.bonds || {})[L.id]; delete (L.bonds || {})[m.id]; m.wealth = Math.max(m.wealth, 6); } L.wealth = Math.max(L.wealth, 9); g.customs = {}; g.cases = []; g.customBy = {};
  const get = () => SIM.heroAsks(S).asks.find(x => x.k === 'court'), clear = () => { for (const x of SIM.heroAsks(S).asks) order(S, 'answer', { ask: x.id, opt: x.def }); SIM.step(S); };
  const base = SIM.serialize(S);
  for (const kind of ['mezha', 'potrava', 'dolg']) {
    let T = SIM.restore(base); const go = (T, q, opt) => { const id = `d${++n}`; SIM.queueDayIntent(T, { id, day: T.tick, revision: 1, kind: 'answer', args: { ask: q.id, opt } }); SIM.step(T); const r = T.intentResults[id].result; assert.ok(r.ok !== false, r.why); return T.hero.last1 && T.hero.last1.txt; }, q = T => SIM.heroAsks(T).asks.find(x => x.k === 'court');
    SIM.courtStage(T, kind, A.id, B.id); const x1 = q(T); assert.ok(x1 && x1.opts.length === 2 && !/Опять/.test(x1.title), `${kind}: первый раз`); go(T, x1, 'a');
    SIM.courtStage(T, kind, A.id, B.id); const x2 = q(T); assert.ok(x2 && /^Опять/.test(x2.title) && x2.opts.length === 3 && new RegExp('не помогло').test(x2.why[0]), `${kind}: второй раз — ${JSON.stringify(x2 && [x2.title, x2.why, x2.opts.length])}`);
    for (const t of [x2.title, ...x2.why, ...x2.opts.flat()]) assert.ok(!/undefined|\{|\}|NaN/.test(t), t);
    const w0 = T._a.get(L.id).wealth, said = go(T, x2, 'c'); assert.ok(said && !/undefined|\{|\}/.test(said), said); if (kind === 'dolg') assert.ok(T._a.get(L.id).wealth < w0 - 1.5, 'долг за другого не уплачен');
    SIM.courtStage(T, kind, A.id, B.id); assert.ok(!q(T), `${kind}: замирённые пришли снова`);
    console.log(`  ${x2.title}; ${x2.why[0]} → ${said}`);
    // the custom he has made
    T = SIM.restore(base); const G = T._g.get(g.id), key = { mezha: 'old', potrava: 'herder', dolg: 'repay' }[kind]; G.customs = { [kind]: key }; G.customBy = { [kind]: L.id }; const e0 = T.evId;
    const ev = SIM.courtStage(T, kind, A.id, B.id); assert.ok(!q(T) && ev && /обычаю/.test(ev.text) && T.evId > e0, `${kind}: обычай героя не решил сам`);
    const M = SIM.restore(base), GM = M._g.get(g.id); GM.customs = { [kind]: key }; GM.customBy = { [kind]: L.id }; (M._a.get(B.id).bonds ||= {})[L.id] = ['friend', M.tick, 0.6, 'проверка']; SIM.courtStage(M, kind, A.id, B.id); assert.ok(q(M), `${kind}: судят друга героя, а его не спросили`);
  }
}
console.log('court-check: ok');
