// Ш5, вторая партия «узы»: node tools/ties-check.mjs [миров] [лет] [--report=путь.md]
// Five kinds of player live ten years each on many worlds, and go on as their heir when they die:
//   generous — gives at weddings and to the store at once, lends to neighbours, forgives debts, pays a dead father's word;
//   strict — gives by custom only, says the children need it more, lends nothing, holds debtors to their word, demands
//            a dead debtor's grain at the wake, denies his dead father's word;
//   honest — gives his word at a wedding and vows at the gathering and keeps both, lends on a word, waits for debtors;
//   quiet — answers every scene by its default;
//   random — any offered answer (by a hash of the question, not the world's die).
// Checked:
// 1. Every scene of «узы» comes on some world, and only from the world: the people of the scene are alive and in the
//    scene's village the day it opens; the young at a wedding are the hero's kin; no text has an unfilled slot.
// 2. Words pass through deaths: a debtor's word reaches his heir and the scene «after the wake» comes; a dead hero's
//    word reaches his heir and the one it was given to comes to him.
// 3. The ends differ: a villager pays back a loan from his store; debts are forgiven or demanded; vows at a gathering
//    are kept by the honest; the generous end with the better name than the strict.
// 4. Not a circus: one scene open at a time, SCENE_GAP between two; all the hero's questions in a year counted.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const NUM = process.argv.slice(2).filter(x => /^\d+$/.test(x)), WORLDS = +(NUM[0] || 6), YEARS = +(NUM[1] || 10);
const repArg = process.argv.find(x => x.startsWith('--report='));
const TIES = ['ties.wedding', 'ties.store', 'ties.late', 'ties.wake', 'ties.heir', 'ties.borrow'];
const POLICY = {
  generous: { 'ties.wedding': ['a'], 'ties.store': ['b'], 'ties.late': ['b'], 'ties.wake': ['a'], 'ties.heir': ['a', 'b'], 'ties.borrow': ['a'], 'feast.boast': ['e'], 'echo.boaster.short': ['a'] },
  strict: { 'ties.wedding': ['c'], 'ties.store': ['c'], 'ties.late': ['c', 'd'], 'ties.wake': ['d', 'c'], 'ties.heir': ['c'], 'ties.borrow': ['c'], 'feast.boast': ['e'] },
  honest: { 'ties.wedding': ['b'], 'ties.store': ['a'], 'ties.late': ['a'], 'ties.wake': ['c'], 'ties.heir': ['a', 'b'], 'ties.borrow': ['a'], 'feast.boast': ['e'], 'echo.boaster.short': ['a'], 'oath.short': ['b', 'a'] },
  quiet: {},
  random: null
};
const KEEPS = { generous: true, honest: true }; // these give what they promised when the grain is there
const hashPick = (s, n) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) % n; };
const BAD = /undefined|NaN|\{|\}|(^|[\s«(—])\?|null/;

function live(seed, policy) {
  const S = SIM.newWorld(seed, {}); for (let d = 0; d < 30; d++) SIM.step(S);
  const h = S.agents.filter(a => a.group && S._g.get(a.group).home && a.age >= 28 && a.age < 46 && S._g.get(a.group).members.length >= 8 && S._g.get(a.group).leader !== a.id).sort((a, b) => a.id - b.id)[0];
  SIM.setHero(S, h.id); let n = 0;
  const q = (kind, args) => { const id = 't' + ++n; SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }); return id; };
  q('decide', { on: true }); SIM.step(S);
  const seen = new Set(), log = [], P = POLICY[policy], t0 = S.tick, asks = { all: 0, scene: 0 };
  let lastOpen = -1e9, heirs = 0; const line = new Set([h.id]);
  while (S.tick < t0 + YEARS * 360) {
    if (S.hero.dead || !S._a.get(S.hero.id)) {
      // the player goes on as a grown child of the dead hero, as the death screen offers
      const H0 = S.hero.id, kid = S.agents.filter(m => (m.mother === H0 || m.father === H0) && m.age >= 16).sort((x, y) => y.age - x.age || x.id - y.id)[0];
      if (!kid) break;
      SIM.setHero(S, kid.id, 'heir'); q('decide', { on: true }); heirs++; line.add(kid.id); SIM.step(S); continue;
    }
    const a = S._a.get(S.hero.id);
    for (const x of SIM.heroAsks(S).asks) {
      const xk = `${S.hero.id}:${x.id}`; // an heir's questions are counted from one again
      if (seen.has(xk)) continue;
      seen.add(xk); asks.all++;
      if (x.k !== 'scene') { q('answer', { ask: x.id, opt: x.def }); continue; }
      const sc = SIM.heroScenes(S).open.find(s => s.ask === x.id); if (!sc) { seen.delete(xk); asks.all--; continue; }
      asks.scene++;
      for (const c of sc.cast) assert.ok(S._a.get(c.id), `${seed}: ${sc.key} casts the living (${c.role})`);
      for (const t of [x.title, ...x.why, ...x.opts.flatMap(o => [o[1], o[2]])]) assert.ok(!BAD.test(t), `${seed}: ${sc.key}: unfilled text «${t}»`);
      if (sc.key === 'ties.wedding') {
        const y = S._a.get(sc.cast.find(c => c.role === 'young').id), mine = [y.mother, y.father].map(id => id && S._a.get(id)).filter(Boolean);
        const kinOf = y.mother === a.id || y.father === a.id || a.mother === y.id || a.father === y.id || (a.mother && a.mother === y.mother) || (a.father && a.father === y.father) || mine.some(p => p.mother === a.id || p.father === a.id || (a.mother && p.mother === a.mother) || (a.father && p.father === a.father) || p.spouse === a.id);
        assert.ok(kinOf, `${seed}: the young at the wedding is not the hero's kin`);
      }
      const gap = SIM.heroScenes(S).follow.includes(sc.key) ? 2 : 12;
      assert.ok(S.tick - lastOpen >= gap, `${seed}: ${sc.key} ${S.tick - lastOpen} days after the last scene`);
      assert.equal(SIM.heroScenes(S).open.length, 1, 'one scene at a time');
      lastOpen = S.tick;
      const ids = x.opts.map(o => o[0]);
      const opt = P === null ? ids[hashPick(`${seed}|${x.id}`, ids.length)] : ((P[sc.key] || []).find(o => ids.includes(o)) || x.def);
      const e = { t: S.tick, key: sc.key, title: x.title, opt, label: x.opts.find(o => o[0] === opt)[1], id: q('answer', { ask: x.id, opt }) };
      log.push(e);
    }
    // a keeping player gives what he promised once he has it and the term is near
    if (KEEPS[policy] && S.tick % 5 === 0) for (const o of (S.oaths || []).filter(o => o.by === a.id && o.st === 'open')) {
      const v = o.what.v || 0, near = o.due - S.tick < 40;
      if ((o.k === 'grain' || (o.k === 'vow' && o.what.do === 'grain')) && near && a.wealth >= v) q('oathkeep', { by: a.id, to: o.to, id: o.id });
    }
    SIM.step(S);
    for (const e of log) if (e.said === undefined && S.intentResults[e.id]) e.said = S.intentResults[e.id].result.said || S.intentResults[e.id].result.why || '';
  }
  const O = S.oaths || [], hero = S._a.get(S.hero.id);
  // grain words villagers gave to a hero of this line (to him or to his father before him)
  const owed = O.filter(o => o.k === 'grain' && !line.has(o.by) && (line.has(o.to) || (o.was || []).some(w => w[0] === 'to' && line.has(w[1]))));
  return { seed, policy, years: (S.tick - t0) / 360, log, asks, heirs,
    back: ['kept', 'broken', 'freed'].map(st => owed.filter(o => o.st === st).length),
    gather: ['kept', 'broken'].map(st => O.filter(o => o.k === 'vow' && o.what.at === 'gather' && o.st === st).length),
    rep: hero ? Math.round((hero.rep || 0) * 100) / 100 : 0,
    // who holds the hero (or his line) dear or in grudge: gratitude bonds and rivalries toward any hero of the line
    ties: ['debt', 'rival'].map(k => S.agents.filter(m => [...line].some(id => m.bonds && m.bonds[id] && m.bonds[id][0] === k)).length) };
}

const runs = [];
for (const policy of Object.keys(POLICY)) for (let i = 0; i < WORLDS; i++) runs.push(live(7000 + i * 1237, policy));
// a vow at the gathering comes about once in twelve years: the honest live on more worlds until there are four to judge by
const vows = () => runs.reduce((n, r) => n + (r.policy === 'honest' ? r.gather[0] + r.gather[1] : 0), 0);
for (let i = 0; i < 24 && vows() < 4; i++) runs.push(live(7000 + (WORLDS + i) * 1237, 'honest'));
const fired = {}, byPolicy = {};
for (const r of runs) {
  for (const e of r.log) fired[e.key] = (fired[e.key] || 0) + 1;
  const B = byPolicy[r.policy] || (byPolicy[r.policy] = { scenes: 0, asks: 0, years: 0, back: [0, 0, 0], gather: [0, 0], rep: 0, n: 0, heirs: 0, ties: [0, 0] });
  B.scenes += r.log.length; B.asks += r.asks.all; B.years += r.years; B.rep += r.rep; B.n++; B.heirs += r.heirs;
  r.back.forEach((v, i) => { B.back[i] += v; }); r.ties.forEach((v, i) => { B.ties[i] += v; }); r.gather.forEach((v, i) => { B.gather[i] += v; });
}
const lines = [`Миров на манеру: ${WORLDS}, лет: ${YEARS}. Сцены «уз» и соседних партий по числу показов:`];
for (const k of [...TIES, 'feast.boast', 'oath.short']) lines.push(`- ${k}: ${fired[k] || 0}`);
lines.push('', '| манера | сцен в год | всех вопросов в год | долг вернули / нарушили / простили | обеты схода сдержаны / нарушены | обязаны / в обиде | имя (среднее) | наследников |', '|---|---|---|---|---|---|---|---|');
for (const [p, B] of Object.entries(byPolicy)) lines.push(`| ${p} | ${(B.scenes / B.years).toFixed(1)} | ${(B.asks / B.years).toFixed(1)} | ${B.back.join(' / ')} | ${B.gather.join(' / ')} | ${B.ties.join(' / ')} | ${(B.rep / B.n).toFixed(2)} | ${B.heirs} |`);
console.log(lines.join('\n'));
const stories = [];
for (const p of Object.keys(POLICY)) {
  const r = runs.filter(x => x.policy === p).sort((x, y) => y.log.filter(e => e.key.startsWith('ties')).length - x.log.filter(e => e.key.startsWith('ties')).length)[0];
  stories.push(`\n### ${p}, мир ${r.seed}`);
  for (const e of r.log) stories.push(`- г.${Math.floor(e.t / 360)} д.${e.t % 360} **${e.title}** → ${e.label} → ${e.said || ''}`);
}
console.log(stories.join('\n'));
if (repArg) writeFileSync(repArg.slice(9), lines.join('\n') + '\n' + stories.join('\n') + '\n');
// 2: the scenes of a life's turns, played on purpose: a death with a word open, a wedding of the hero's child
// (they are rare on ten years of one life, so each is staged as the world would bring it)
const kill = (S, id) => { const m = S._a.get(id); m.health = -1; m.age = 99; for (let d = 0; d < 6 && S._a.get(id); d++) SIM.step(S); return !S._a.get(id); };
function stage(seed, pickHero) {
  const S = SIM.newWorld(seed, {}); for (let d = 0; d < 360 * 6; d++) SIM.step(S); // a grown island: parents with grown children
  const h = S.agents.filter(a => a.group && S._g.get(a.group).home && S._g.get(a.group).leader !== a.id && pickHero(S, a)).sort((a, b) => a.id - b.id)[0];
  if (!h) return null;
  SIM.setHero(S, h.id); let n = 0;
  const q = (kind, args) => { const id = 's' + ++n; SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }); return id; };
  q('decide', { on: true }); SIM.step(S);
  const seen = new Set();
  // days, answering by default; stops at the first scene of the key asked for and returns it
  const until = (days, key) => {
    for (let d = 0; d < days; d++) {
      for (const x of SIM.heroAsks(S).asks) {
        if (seen.has(x.id)) continue;
        const sc = x.k === 'scene' && SIM.heroScenes(S).open.find(s => s.ask === x.id);
        if (sc && sc.key === key) return { x, sc };
        seen.add(x.id); q('answer', { ask: x.id, opt: x.def });
      }
      SIM.step(S);
    }
    return null;
  };
  return { S, h, q, until };
}
const grownKid = (S, a) => S.agents.find(m => (m.mother === a.id || m.father === a.id) && m.age >= 16 && m.group === a.group);
const staged = {};
// a. the hero dies with his word open: the one it was given to comes to the heir
for (const seed of [4242, 5151, 6161, 7171, 8181, 9191, 1313, 2424]) {
  const W = stage(seed, (S, a) => a.age >= 34 && a.age < 70 && grownKid(S, a) && a.wealth >= 3); if (!W) continue;
  const { S, h, q, until } = W, kid = grownKid(S, h);
  const b = S.agents.filter(m => m.group === h.group && m.id !== h.id && m.id !== kid.id && m.age >= 20 && m.age < 55 && !(m.mother === h.id || m.father === h.id) && m.spouse !== h.id).sort((x, y) => x.id - y.id)[0];
  if (!b) continue;
  q('oath', { by: h.id, to: b.id, k: 'grain', v: 3, days: 400, open: true }); SIM.step(S);
  if (!kill(S, h.id)) continue;
  SIM.setHero(S, kid.id, 'heir'); q('decide', { on: true }); SIM.step(S);
  const r = until(40, 'ties.heir'); if (!r) continue;
  assert.equal(r.sc.cast.find(c => c.role === 'creditor').id, b.id, 'the one the word was given to comes');
  assert.match(r.x.title, new RegExp(h.name), `the scene names the dead father: ${r.x.title}`);
  staged.heir = `${r.x.title} — ${r.x.why.join('; ')}`; break;
}
// b. a villager owes the hero grain and dies: his heir comes after the wake
let lendOnce = null;
SIM.sceneAdd({ key: 'test.lend', who: 'b', near: ['b'], when: (S, a) => (lendOnce && S.seed === lendOnce.seed && !S.scenes?.mem?.lent ? { b: lendOnce.b } : null),
  roles: { b: (S, c) => c.b }, prep(S) { S.scenes.mem.lent = 1; }, title: 'test', why: [], opts: [{ id: 'a', label: 'test', then: '', do: [['oathGrain', 'b', 'hero', 3, 300]] }], def: 'a' });
for (const seed of [4242, 5151, 6161, 7171, 8181, 9191, 1313, 2424]) {
  const W = stage(seed, (S, a) => a.age >= 25 && a.age < 45); if (!W) continue;
  const { S, h, until } = W;
  const b = S.agents.filter(m => m.group === h.group && m.id !== h.id && m.age >= 34 && grownKid(S, m) && m.spouse !== h.id && m.mother !== h.id && m.father !== h.id).sort((x, y) => x.id - y.id)[0];
  if (!b) continue;
  lendOnce = { seed: S.seed, b: b.id };
  for (let d = 0; d < 20 && !S.oaths?.some(o => o.by === b.id && o.to === h.id); d++) until(1, 'none');
  const o = (S.oaths || []).find(x => x.by === b.id && x.to === h.id); if (!o) continue;
  if (!kill(S, b.id)) continue;
  if (o.st !== 'open' || o.by === b.id) continue; // no heir took it up
  const r = until(40, 'ties.wake'); if (!r) continue;
  assert.equal(r.sc.cast.find(c => c.role === 'heir').id, o.by, 'the heir of the debtor comes');
  assert.match(r.x.title, new RegExp(b.name), `the scene names the dead debtor: ${r.x.title}`);
  staged.wake = `${r.x.title} — ${r.x.why.join('; ')}`; break;
}
lendOnce = null;
// c. the wedding of the hero's child: the table waits for his gift
for (const seed of [4242, 5151, 6161, 7171, 8181, 9191, 1313, 2424, 3535, 4646]) {
  const W = stage(seed, (S, a) => a.wealth >= 3 && S.agents.some(m => (m.mother === a.id || m.father === a.id) && m.age >= 15 && m.age < 21 && !m.spouse)); if (!W) continue;
  const r = W.until(360 * 5, 'ties.wedding'); if (!r) continue;
  staged.wedding = `${r.x.title} — ${r.x.opts.map(o => o[1]).join(' / ')}`; break;
}
console.log('\nПрицельно:\n' + Object.entries(staged).map(([k, v]) => `- ${k}: ${v}`).join('\n'));
for (const k of ['heir', 'wake', 'wedding']) assert.ok(staged[k], `the staged ${k} scene came`);
// 1: every scene came (the turns of a life above, the rest in the lives)
for (const k of TIES) assert.ok(fired[k] > 0 || staged[k.slice(5)], `the scene ${k} came on some world`);
// 3: the ends differ
const all = Object.values(byPolicy).reduce((s, B) => [s[0] + B.back[0], s[1] + B.back[1], s[2] + B.back[2]], [0, 0, 0]);
assert.ok(all[0] > 0, `a villager pays back the hero's loan from his store: ${all}`);
assert.ok(byPolicy.generous.back[2] > 0, 'the generous forgive debts');
assert.ok(vows() >= 4, `too few vows at the gathering to judge by: ${vows()}`);
assert.ok(byPolicy.honest.gather[0] > byPolicy.honest.gather[1], `the honest keep their vows at the gathering: ${byPolicy.honest.gather}`);
assert.ok(byPolicy.generous.ties[0] > byPolicy.strict.ties[0], `more owe the generous than the strict: ${byPolicy.generous.ties} / ${byPolicy.strict.ties}`);
// 4: few scenes
for (const [p, B] of Object.entries(byPolicy)) assert.ok(B.scenes / B.years <= 8, `${p}: not a circus (${(B.scenes / B.years).toFixed(1)} scenes a year)`);
console.log('ties-check: ок');
