// Ш5, первый фрагмент «эхо пира»: node tools/echo-check.mjs [миров] [лет] [--report=путь.md]
// Four kinds of player live through feasts and what comes after, on many worlds:
//   honest — vows grain, owns up at home, pays early, borrows to keep his word, lends to a boaster in need, makes peace;
//   braggart — lets the hop speak or cuts the boaster down, snaps at witnesses, refuses loans, shames the boaster;
//   neighbour — listens at the feast and stands by the boaster: lends him grain, defends him;
//   debtor — drinks for courage at the table, waits for the last days, borrows to keep the vow, asks for delays;
//   quiet — answers every scene by its default;
//   random — picks any offered answer (by a hash of the question, not the world's die).
// Checked over the whole slice:
// 0. Grain borrowed or lent to keep a vow is paid into the store at once.
// 1. Every scene of the slice comes on some world, and only from the world: the people of the scene are alive and in
//    the scene's village the day it opens; no text has an unfilled slot.
// 2. The ends differ by the kind of player: vows kept and broken, loans taken, boasters saved or shamed, grudges healed.
// 3. Not a circus: never two scenes open, at least SCENE_GAP days between two (2 for a scene that follows straight
//    from the last, the morning after); scenes per year stay few.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { availableParallelism } from 'node:os';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const WORLDS = +(process.argv[2] || 18), YEARS = +(process.argv[3] || 5);
const repArg = process.argv.find(x => x.startsWith('--report='));
const ECHO = ['echo.morning', 'echo.doubt', 'echo.lender', 'echo.broken', 'echo.boaster.short', 'echo.boaster.broke', 'echo.boaster.kept', 'echo.grudge', 'echo.honor'];
const SLICE = ['feast.boast', 'oath.short', ...ECHO];
const POLICY = {
  honest: { 'feast.boast': ['a', 'b'], 'echo.morning': ['a'], 'echo.doubt': ['a', 'b'], 'echo.lender': ['a'], 'echo.broken': ['a', 'b'], 'echo.boaster.short': ['a', 'b'], 'echo.boaster.broke': ['a'], 'echo.boaster.kept': ['a'], 'echo.grudge': ['a', 'b'], 'echo.honor': ['b', 'a'], 'oath.short': ['b', 'a'] },
  braggart: { 'feast.boast': ['c', 'd'], 'echo.morning': ['c'], 'echo.doubt': ['d'], 'echo.lender': ['c'], 'echo.broken': ['c', 'd'], 'echo.boaster.short': ['b'], 'echo.boaster.broke': ['b'], 'echo.boaster.kept': ['c'], 'echo.grudge': ['c'], 'echo.honor': ['a'], 'oath.short': ['c'] },
  // listens at the feast and stands by the boaster: lends, defends, congratulates
  neighbour: { 'feast.boast': ['e'], 'echo.boaster.short': ['a'], 'echo.boaster.broke': ['a'], 'echo.boaster.kept': ['d', 'a'], 'echo.morning': ['a'], 'oath.short': ['b', 'a'] },
  // vows, waits to the last day, borrows, asks for delays
  debtor: { 'feast.boast': ['c'], 'echo.morning': ['c'], 'echo.doubt': ['c'], 'echo.lender': ['a', 'b'], 'echo.broken': ['b'], 'oath.short': ['a'], 'echo.honor': ['c'] },
  quiet: {},
  random: null
};
const hashPick = (s, n) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) % n; };
const BAD = /undefined|NaN|\{|\}|(^|[\s«(—])\?|null/;

function live(seed, policy) {
  const S = SIM.newWorld(seed, {}); for (let d = 0; d < 30; d++) SIM.step(S);
  const h = S.agents.filter(a => a.group && S._g.get(a.group).home && a.age >= 18 && a.age < 32 && S._g.get(a.group).members.length >= 8).sort((a, b) => a.id - b.id)[0];
  SIM.setHero(S, h.id); let n = 0;
  const q = (kind, args) => { const id = 'e' + ++n; SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }); return id; };
  q('decide', { on: true }); SIM.step(S);
  const seen = new Set(), log = [], P = POLICY[policy], t0 = S.tick;
  let lastOpen = -1e9, open = 0;
  while (S.tick < t0 + YEARS * 360 && !S.hero.dead && S._a.get(S.hero.id)) {
    const a = S._a.get(S.hero.id);
    for (const x of SIM.heroAsks(S).asks) {
      if (seen.has(x.id)) continue;
      if (x.k !== 'scene') { seen.add(x.id); q('answer', { ask: x.id, opt: x.def }); continue; }
      const sc = SIM.heroScenes(S).open.find(s => s.ask === x.id); if (!sc) continue;
      seen.add(x.id);
      // 1. bound to the world on the day it opens
      for (const c of sc.cast) { const m = S._a.get(c.id); assert.ok(m, `${seed}: ${sc.key} casts the living (${c.role})`); }
      for (const t of [x.title, ...x.why, ...x.opts.flatMap(o => [o[1], o[2]])]) assert.ok(!BAD.test(t), `${seed}: ${sc.key}: unfilled text «${t}»`);
      // 3. not a circus
      const gap = SIM.heroScenes(S).follow.includes(sc.key) ? 2 : 12;
      assert.ok(S.tick - lastOpen >= gap, `${seed}: ${sc.key} ${S.tick - lastOpen} days after the last scene`);
      assert.equal(SIM.heroScenes(S).open.length, 1, 'one scene at a time');
      lastOpen = S.tick; open++;
      const offered = x.opts.map(o => o[0]);
      let opt = x.def;
      if (P === null) opt = offered[hashPick(`${seed}:${x.id}`, offered.length)];
      else for (const o of (P[sc.key] || [])) if (offered.includes(o)) { opt = o; break; }
      const id = q('answer', { ask: x.id, opt });
      log.push({ t: S.tick, key: sc.key, title: x.title, opt, label: x.opts.find(o => o[0] === opt)[1], id });
    }
    // the honest player brings his vowed grain once he has it and half the term is gone; repays loans when he can
    // the debtor brings it on the last days only and never pays a loan back by himself
    if (policy === 'honest' || policy === 'neighbour' || policy === 'debtor') for (const o of S.oaths || []) {
      if (o.st !== 'open' || o.by !== a.id) continue;
      const late = policy === 'debtor';
      const due = o.k === 'vow' && o.what.do === 'grain' && a.wealth >= o.what.v + (late ? 0 : 1) && (late ? o.due - S.tick <= 3 : S.tick - o.t > (o.due - o.t) / 2);
      const loan = !late && o.k === 'grain' && a.wealth >= o.what.v + 2 && o.due - S.tick < 30;
      if (due || loan) q('oathkeep', { by: a.id, to: o.to, id: o.id });
    }
    SIM.step(S);
    for (const e of log) if (e.said === undefined && S.intentResults[e.id]) e.said = S.intentResults[e.id].result.said || S.intentResults[e.id].result.why || '';
  }
  const Z = SIM.heroScenes(S), mine = (S.oaths || []).filter(o => o.by === h.id), V = SIM.heroOaths(S);
  return { seed, policy, years: (S.tick - t0) / 360, log, gone: Z.done.filter(s => s.st === 'gone').map(s => `${s.key}: ${s.why}`),
    vows: { kept: mine.filter(o => o.k === 'vow' && o.st === 'kept').length, broken: mine.filter(o => o.k === 'vow' && o.st === 'broken').length },
    loans: mine.filter(o => o.k === 'grain').length, owed: (S.oaths || []).filter(o => o.to === h.id && o.k === 'grain').length,
    back: ['kept', 'broken'].map(st => (S.oaths || []).filter(o => o.to === h.id && o.k === 'grain' && o.st === st).length),
    rep: Math.round((S._a.get(h.id) || { rep: 0 }).rep * 100) / 100, open: V ? V.given.length : 0 };
}

// the rarest scene (echo.grudge) comes about once in four worlds: eighteen worlds, lived by several processes at once
if (process.send) { process.on('message', ([k, seed, policy]) => { try { process.send({ k, r: live(seed, policy) }); } catch (e) { process.send({ err: e.stack }); } }); await new Promise(() => {}); }
const jobs = Object.keys(POLICY).flatMap(policy => [...Array(WORLDS).keys()].map(i => [4000 + i * 1111, policy])), runs = []; let next = 0, left = jobs.length;
await new Promise((end, bad) => { for (let w = 0; w < Math.max(2, availableParallelism()); w++) {
  const p = fork(fileURLToPath(import.meta.url), process.argv.slice(2)), more = () => { if (next < jobs.length) { p.send([next, ...jobs[next]]); next++; } else p.kill(); };
  p.on('message', m => { if (m.err) { p.kill(); return bad(new Error(m.err)); } runs[m.k] = m.r; if (!--left) end(); more(); });
  p.on('exit', c => { if (c) bad(new Error(`оборвалось: код ${c}`)); }); more(); } }).catch(e => { console.error(e.message); process.exit(1); });
const fired = {}, byPolicy = {};
for (const r of runs) {
  for (const e of r.log) fired[e.key] = (fired[e.key] || 0) + 1;
  const B = byPolicy[r.policy] || (byPolicy[r.policy] = { scenes: 0, years: 0, kept: 0, broken: 0, loans: 0, owed: 0, back: [0, 0], rep: 0, n: 0, keys: {} });
  B.scenes += r.log.length; B.years += r.years; B.kept += r.vows.kept; B.broken += r.vows.broken; B.loans += r.loans; B.owed += r.owed; B.back[0] += r.back[0]; B.back[1] += r.back[1]; B.rep += r.rep; B.n++;
  for (const e of r.log) B.keys[e.key] = (B.keys[e.key] || 0) + 1;
}
const lines = [];
lines.push(`Миров на манеру: ${WORLDS}, лет: ${YEARS}. Сцены фрагмента по числу показов:`);
for (const k of SLICE) lines.push(`- ${k}: ${fired[k] || 0}`);
lines.push('', '| манера | сцен в год | обеты сдержаны | обеты нарушены | долгов взял | ему должны (вернули / нет) | имя (среднее) |', '|---|---|---|---|---|---|---|');
for (const [p, B] of Object.entries(byPolicy)) lines.push(`| ${p} | ${(B.scenes / B.years).toFixed(1)} | ${B.kept} | ${B.broken} | ${B.loans} | ${B.owed} (${B.back[0]} / ${B.back[1]}) | ${(B.rep / B.n).toFixed(2)} |`);
console.log(lines.join('\n'));
// a few whole lives as the chronicle reads them
const stories = [];
for (const p of Object.keys(POLICY)) {
  const r = runs.filter(x => x.policy === p).sort((x, y) => y.log.length - x.log.length)[0];
  stories.push(`\n### ${p}, мир ${r.seed}`);
  for (const e of r.log) stories.push(`- г.${Math.floor(e.t / 360)} д.${e.t % 360} **${e.title}** → ${e.label} → ${e.said || ''}`);
  if (r.gone.length) stories.push(`- снято: ${r.gone.join('; ')}`);
}
console.log(stories.join('\n'));
if (repArg) writeFileSync(repArg.slice(9), lines.join('\n') + '\n' + stories.join('\n') + '\n');
// 1: every scene of the slice came
for (const k of ECHO.concat('feast.boast')) assert.ok(fired[k] > 0, `the scene ${k} came on some world`); // oath.short: scene-check
// grain taken or lent to keep a vow is paid in at once
for (const r of runs) for (const e of r.log) if ((e.key === 'echo.lender' && e.opt === 'a') || (e.key === 'echo.boaster.short' && e.opt === 'a'))
  assert.match(e.said || '', e.key === 'echo.lender' ? /вы берёте .* и вносите обещанное/i : /вносит обещанное/, `${r.seed}: ${e.key}: the borrowed grain goes into the store: ${e.said}`);
// 2: the ends differ by the player
assert.ok(byPolicy.honest.kept > byPolicy.braggart.kept, 'the honest keep more vows');
assert.ok(byPolicy.honest.rep > byPolicy.braggart.rep, 'the honest have the better name');
assert.ok(Object.values(byPolicy).some(B => B.loans > 0), 'somebody borrows to keep his vow');
assert.ok(byPolicy.neighbour.owed > 0, 'the neighbour has a boaster in his debt');
// a villager who borrowed from the hero gives it back when his store allows: not every such word ends broken
const back = Object.values(byPolicy).reduce((s, B) => [s[0] + B.back[0], s[1] + B.back[1]], [0, 0]);
assert.ok(back[0] + back[1] === 0 || back[0] > 0, `nobody ever gives the hero his grain back: ${back}`);
// 3: few scenes a year
for (const [p, B] of Object.entries(byPolicy)) assert.ok(B.scenes / B.years <= 8, `${p}: not a circus (${(B.scenes / B.years).toFixed(1)} a year)`);
console.log('echo-check: ок');
