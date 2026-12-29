// m82 «Дело на сезон»: node tools/season-check.mjs [путь-к-sim.cjs] [сколько-сидов]
// When a season turns, a hero who decides is asked what he will do all season. Each strategy must show in the hero's
// life: his own timber brings his own house, the gatherings bring a wedding question, a hunt adds to his own store, help
// makes a family owe him. Unanswered, the question falls to «work for the village». It all survives save/load.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const require = createRequire(import.meta.url);
const SIM = require(process.argv[2] && process.argv[2].endsWith('.cjs') ? resolve(process.argv[2]) : '../dist/sim.cjs');
const SEEDS = +(process.argv.find(x => /^\d+$/.test(x)) || 4);
let n = 0;
const order = (S, kind, args) => { const id = `s${++n}`; assert.ok(SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }), `${kind} did not queue`); return id; };
const heroOf = (S, f) => S.agents.filter(a => a.age >= 17 && a.age < 26 && a.group && a.role !== 'leader' && !a.spouse && f(a)).sort((x, y) => x.id - y.id)[0];

// plays one life by a strategy: which option to pick when it is offered (first match wins), and yes to every wedding
function play(seed, pick, years = 3, sex = 'm') {
  const S = SIM.newWorld(seed, {});
  const h = heroOf(S, a => a.sex === sex); SIM.setHero(S, h.id); order(S, 'decide', { on: true });
  const log = { asks: 0, picks: {}, roofT: null, wedT: null, wedAsk: null, seasons: [] };
  const answered = new Set();
  for (let d = 0; d < 360 * years; d++) {
    for (const x of SIM.heroAsks(S).asks) {
      if (answered.has(x.id)) continue;
      answered.add(x.id);
      if (x.k === 'season') {
        log.asks++;
        const opt = pick.find(k => x.opts.some(o => o[0] === k)) || 'serve';
        log.picks[opt] = (log.picks[opt] || 0) + 1;
        order(S, 'answer', { ask: x.id, opt });
      } else if (x.k === 'wed') { log.wedAsk ??= S.tick; order(S, 'answer', { ask: x.id, opt: 'yes' }); }
      else { if (x.k === 'case') CASES[x.c] = (CASES[x.c] || 0) + 1; order(S, 'answer', { ask: x.id, opt: x.def }); }
    }
    SIM.step(S);
    const a = S._a.get(h.id); if (!a) break;
    log.owedLive = S.agents.filter(o => o.bonds && o.bonds[a.id] && o.bonds[a.id][0] === 'debt').length; // the last day he lived
    const g = a.group && S._g.get(a.group);
    if (log.roofT == null && g && g.houses.some(x => !x.ruined && x.owner === (a.spouse && a.sex === 'f' ? a.spouse : a.id))) log.roofT = S.tick;
    if (log.wedT == null && a.spouse) log.wedT = S.tick;
  }
  const a = S._a.get(h.id);
  log.seasons = (SIM.heroSeason(S) || { past: [] }).past.map(r => `${r.k}: ${r.lines.join('; ')}`);
  log.wealth = a ? Math.round(a.wealth * 10) / 10 : null;
  log.bonds = a ? Object.values(a.bonds || {}).length : 0;
  log.owed = a ? S.agents.filter(o => o.bonds && o.bonds[a.id] && o.bonds[a.id][0] === 'debt').length : (log.owedLive || 0); // a hero killed late still had his debtors
  return { S, h, log };
}
const CASES = {};
const yr = t => (t == null ? '—' : (t / 360).toFixed(1));

// 1. the question comes every season, with the village's work as the default
{
  const S = SIM.newWorld(5000, {});
  const h = heroOf(S, () => true); SIM.setHero(S, h.id); order(S, 'decide', { on: true });
  let q = null;
  for (let d = 0; d < 200 && !q; d++) { SIM.step(S); q = SIM.heroAsks(S).asks.find(x => x.k === 'season'); }
  assert.ok(q, 'no season question in 200 days');
  assert.equal(q.def, 'serve'); assert.ok(q.opts.length >= 3, `too few options: ${q.opts.map(o => o[0])}`);
  const T = SIM.restore(SIM.serialize(S));
  assert.equal(SIM.heroAsks(T).asks.length, SIM.heroAsks(S).asks.length, 'question lost on save/load');
  for (let d = 0; d < 8; d++) SIM.step(S);
  assert.equal(S.hero.task && S.hero.task.k, 'serve', 'an unanswered season did not fall to the village\'s work');
  const U = SIM.restore(SIM.serialize(S));
  for (let d = 0; d < 30; d++) { SIM.step(S); SIM.step(U); }
  assert.equal(SIM.serialize(S), SIM.serialize(U), 'save/load during a season changes the world');
  console.log(`season: «${q.title}» — ${q.opts.map(o => o[1]).join(' / ')}`);
}

// 2. a hero who does not decide is not asked: the world stays as it was
{
  const A = SIM.newWorld(12919, {}), B = SIM.newWorld(12919, {});
  const h = heroOf(B, () => true); SIM.setHero(B, h.id);
  for (let d = 0; d < 360; d++) { SIM.step(A); SIM.step(B); }
  const strip = S => { const o = JSON.parse(SIM.serialize(S)); delete o.hero; return JSON.stringify(o); };
  assert.equal(strip(A), strip(B), 'a hero who only looks changed the world');
  console.log('season: a hero who does not decide changes nothing');
}

// 3. strategies: each leaves its mark
const rows = [];
for (let i = 0; i < SEEDS; i++) {
  const seed = 5000 + i * 7919;
  const roof = play(seed, ['roof']).log, serve = play(seed, ['serve']).log;
  const court = play(seed, ['court', 'roof']).log, hunt = play(seed, ['hunt']).log, help = play(seed, ['help', 'help2']).log;
  rows.push({ seed, roof, serve, court, hunt, help });
  console.log(`seed ${seed}: изба на год ${yr(roof.roofT)} (служба: ${yr(serve.roofT)}); свадьба ${yr(court.wedT)} (служба: ${yr(serve.wedT)}), сватовство ${yr(court.wedAsk)}; запас промысел ${hunt.wealth} / служба ${serve.wealth}; обязаны ${help.owed} / ${serve.owed}`);
  if (i === 0) for (const [k, l] of Object.entries({ roof, court, hunt, help })) console.log(`  ${k}: ${l.seasons.slice(0, 4).join(' | ')}`);
}
const share = f => rows.filter(f).length;
console.log(`season: своя изба за 3 года — ${share(r => r.roof.roofT != null)}/${rows.length} (служба ${share(r => r.serve.roofT != null)}); свадьба с посиделками — ${share(r => r.court.wedT != null)} (служба ${share(r => r.serve.wedT != null)}); промысел богаче службы — ${share(r => r.hunt.wealth > r.serve.wealth)}; помощь даёт обязанных — ${share(r => r.help.owed > r.serve.owed)}`);
assert.ok(share(r => r.roof.roofT != null) >= Math.ceil(rows.length / 2), 'own timber rarely brings an own house');
assert.ok(share(r => r.court.wedT != null) >= share(r => r.serve.wedT != null), 'the gatherings do not help to marry');
// (a small village where everybody is fed and housed offers no help at all: such a life says nothing of what help brings)
const helped = rows.filter(r => (r.help.picks.help || 0) + (r.help.picks.help2 || 0) > 0);
assert.ok(helped.length >= Math.ceil(rows.length * 0.75), `help was on offer only in ${helped.length} lives of ${rows.length}`);
// one draw is allowed: in the life of service somebody may come to owe him by chance
assert.ok(helped.filter(r => r.help.owed > r.serve.owed).length >= helped.length - 1 && helped.every(r => r.help.owed >= Math.min(1, r.serve.owed)), 'help does not make anyone owe the hero');
console.log(`season: случаи — ${Object.entries(CASES).sort((p, q) => q[1] - p[1]).map(([c, n]) => `${c} ${n}`).join(', ')}`);
assert.ok(Object.keys(CASES).length >= 8, `too few kinds of cases: ${Object.keys(CASES)}`);
console.log('season-check: ok');
