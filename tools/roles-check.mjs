// m84 «Положение героя»: node tools/roles-check.mjs [путь-к-sim.cjs] [сколько-сидов]
// The hero's place opens its own works and decisions. A chief is offered order, a building, a raid, peace and a retinue;
// what he orders is built first, his raid becomes a war or a ransom, his peace may become an alliance, his share of the
// common grain moves the village's take. A retainer serves, a master works to order and teaches, an old man judges.
// The world asks a chief where its rule chose for him. All of it survives save/load.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mapOrder } from './by-map.mjs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const SIM = require(process.argv[2] && process.argv[2].endsWith('.cjs') ? resolve(process.argv[2]) : '../dist/sim.cjs');
const SEEDS = +(process.argv.find(x => /^\d+$/.test(x)) || 3);
let n = 0;
const order = (S, kind, args) => { const id = `r${++n}`; assert.ok(SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }), `${kind} did not queue`); return id; };
const hash = S => createHash('md5').update(JSON.stringify(SIM.serialize(S))).digest('hex');
const ANS = { war: 'b', exile: 'a', hered: 'a', band: 'a' };

// Try a raid whenever offered. Rotate the other season choices to exercise the rest of the chief's role.
function answer(S, seen, pick, log) {
  for (const x of SIM.heroAsks(S).asks) {
    if (seen.has(x.id)) continue;
    seen.add(x.id);
    log.asks[x.k] = (log.asks[x.k] || 0) + 1;
    let opt = x.def;
    if (x.k === 'season') {
      for (const o of x.opts) log.offered[o[0]] = (log.offered[o[0]] || 0) + 1;
      const rot = pick.slice(log.turn % pick.length).concat(pick.slice(0, log.turn % pick.length)); log.turn++;
      opt = x.opts.some(o => o[0] === 'raid') ? 'raid' : rot.find(k => x.opts.some(o => o[0] === k)) || x.def;
      log.picks[opt] = (log.picks[opt] || 0) + 1;
    } else if (x.k === 'case') log.cases[x.c] = (log.cases[x.c] || 0) + 1;
    else if (x.k === 'wed') opt = 'yes';
    else if (ANS[x.k]) opt = ANS[x.k];
    order(S, 'answer', { ask: x.id, opt });
    if (x.k === 'season' && opt === 'build') { const m = mapOrder(SIM, S); if (m) { order(S, 'raise', m); log.map = (log.map || 0) + 1; } } // the council names it, the map takes it
  }
}
const newLog = () => ({ asks: {}, offered: {}, picks: {}, cases: {}, turn: 0 });

// 1. a chief: the biggest village's leader after the first year
const T = { builds: 0, wars: 0, ransoms: 0, vetoes: 0, raids: 0, allies: 0, takeUp: 0, offered: {}, asks: {}, cases: {}, lines: [] };
for (let seed = 5000; seed < 5000 + SEEDS; seed++) {
  const S = SIM.newWorld(seed, {});
  for (let d = 0; d < 360; d++) SIM.step(S);
  const g = S.groups.filter(x => x.home && !x.dead).sort((p, q) => q.members.length - p.members.length)[0];
  assert.ok(g, `seed ${seed}: no village after a year`);
  S.noTales = true; // six islands are few: a tale (Ш8) turns them another way. On 14 islands with tales 11 raids gave 6 wars and a ransom
  const L = S._a.get(g.leader); SIM.setHero(S, L.id); order(S, 'decide', { on: true });
  order(S, 'share', { by: L.id, lvl: 'low' });
  const take0 = g.take, ev0 = S.evId, log = newLog(), seen = new Set();
  const pick = ['raid', 'build', 'peace', 'retinue', 'rule'];
  T.end = T.end || [];
  let built = 0, saved = false;
  for (let d = 0; d < 360 * 3; d++) {
    answer(S, seen, pick, log);
    // since Фаза А a chief builds from the map on any day, and the council is called seldom: once a year he looks there himself
    if (d % 360 === 45) { const m = mapOrder(SIM, S); if (m) { order(S, 'raise', m); log.map = (log.map || 0) + 1; } }
    SIM.step(S);
    const a = S._a.get(L.id); if (!a || a.group !== g.id || g.leader !== a.id || g.dead) break;
    if (S.hero.build && S.hero.build.begun && S.hero.build.counted !== S.hero.build.begun) { S.hero.build.counted = S.hero.build.begun; built++; }
    if (d === 100 && !saved) { T.takeUp += g.take < take0 - 0.03 || take0 < 0.1 ? 1 : 0; saved = true; }
    // save/load in the middle of a season of a role: the same world
    if (d === 400) {
      const R = SIM.restore(SIM.serialize(S));
      for (let k = 0; k < 20; k++) { SIM.step(S); SIM.step(R); }
      assert.equal(hash(R), hash(S), `seed ${seed}: save/load during a chief's season changed the world`);
    }
  }
  const evs = (S.events || []).filter(e => e.id > ev0 && e.gs && e.gs.includes(g.id));
  const wars = evs.filter(e => e.type === 'war' && e.gs[0] === g.id).length, rans = evs.filter(e => e.type === 'ransom' && e.gs[0] === g.id).length;
  const allies = evs.filter(e => e.type === 'alliance').length;
  T.vetoes += evs.filter(e => e.type === 'gov' && e.gs[0] === g.id && /не пускает/.test(e.text)).length; T.raids += log.picks.raid || 0;
  T.builds += built; T.wars += wars; T.ransoms += rans; T.allies += allies;
  for (const [k, v] of Object.entries(log.offered)) T.offered[k] = (T.offered[k] || 0) + v;
  for (const [k, v] of Object.entries(log.asks)) T.asks[k] = (T.asks[k] || 0) + v;
  for (const [k, v] of Object.entries(log.cases)) T.cases[k] = (T.cases[k] || 0) + v;
  const past = (SIM.heroSeason(S) || { past: [] }).past.slice(-4).map(r => `${r.k}: ${r.lines.join('; ')}`);
  T.lines.push(`  ${seed} «${g.name}» (${g.members.length}): выбрано ${JSON.stringify(log.picks)}, стройки ${built}, войны ${wars}, откуп ${rans}, союзы ${allies}\n    ${past.join('\n    ')}`);
}
console.log(`roles: глава — предложено ${JSON.stringify(T.offered)}`);
console.log(`roles: вопросы ${JSON.stringify(T.asks)}; случаи ${JSON.stringify(T.cases)}`);
console.log(`roles: стройки по слову главы ${T.builds}, походы ${T.wars}, откупы ${T.ransoms}, набег выбран ${T.raids}, вече не пустило ${T.vetoes}, союзы ${T.allies}, доля убавилась ${T.takeUp}/${SEEDS}`);
console.log(T.lines.join('\n'));
for (const k of ['rule', 'build', 'peace']) assert.ok(T.offered[k] >= SEEDS, `a chief was not offered «${k}» every year`);
assert.ok(!T.offered.serve, 'a chief was offered «work for the village»');
assert.ok(T.builds >= SEEDS, `the chief's buildings were rarely begun: ${T.builds}`);
assert.ok(T.takeUp >= Math.ceil(SEEDS / 2), 'the chief\'s share order did not move the take');
assert.ok(!T.raids || T.wars + T.ransoms + T.vetoes >= 1, 'a raid made ready never became a war, a ransom or a refusal of the veche');

// 2. the other places: a retainer, a master, an old man are offered their own works
const found = { guard: 0, trade: 0, teach: 0, elder: 0 };
for (let seed = 5000; seed < 5000 + SEEDS; seed++) {
  const S0 = SIM.newWorld(seed, {});
  for (let d = 0; d < 360 * 16; d++) SIM.step(S0);
  const snap = SIM.serialize(S0);
  const kinds = [
    ['guard', a => { const g = S0._g.get(a.group); return g && g.home && a.patron && a.patron === g.leader && a.age >= 17; }],
    ['trade', a => a.master && ['farm', 'wood', 'build', 'stone', 'craft', 'gather', 'hay'].includes(a.master) && a.age < 50],
    ['elder', a => a.age >= 52 && a.age < 65]
  ];
  for (const [k, f] of kinds) {
    const h = S0.agents.filter(a => a.group && f(a) && S0._g.get(a.group).leader !== a.id && S0._g.get(a.group).home).sort((p, q) => p.id - q.id)[0];
    if (!h) continue;
    const S = SIM.restore(snap); SIM.setHero(S, h.id); order(S, 'decide', { on: true });
    let q = null; for (let d = 0; d < 120 && !q; d++) { SIM.step(S); q = SIM.heroAsks(S).asks.find(x => x.k === 'season'); }
    if (!q) continue;
    for (const o of q.opts) if (found[o[0]] !== undefined) found[o[0]]++;
    const R = SIM.heroRoles(S); assert.ok(R && R.roles.length, `seed ${seed}: ${k} has no place named`);
  }
}
console.log(`roles: другие места — ${JSON.stringify(found)}`);
assert.ok(found.guard >= 1, 'no retainer was offered to serve');
assert.ok(found.trade >= 1, 'no master was offered work to order');
assert.ok(found.elder >= 1, 'no old man was offered to sit with the elders');
console.log('roles-check: ok');
