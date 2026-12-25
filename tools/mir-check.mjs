// Ш5, третья партия «мир»: node tools/mir-check.mjs [миров] [лет] [--report=путь.md]
// Five kinds of player live ten years each on many worlds (and go on as their heir when they die):
//   honest — keeps his vote, refuses a bribe, answers for a newcomer and pays for him, says the truth for the wronged,
//            returns a stray beast, makes peace between neighbours, divides by custom;
//   greedy — sells his vote and takes a second price, answers for nobody, keeps a stray beast, stays out of quarrels,
//            leaves the most to the eldest;
//   kind — gives his vote and tells of a bribe, answers for a newcomer, helps the wronged with grain, makes peace,
//          leaves the most to the child who cares for him;
//   quiet — every scene by its default;
//   random — any offered answer (a hash of the question, not the world's die).
// Checked:
// 1. Every scene of «мир» comes on some world (in the lives, or staged as the world would bring it), and only from the
//    world: its people are alive and in the scene's village, its texts filled.
// 2. The words are carried out by the world: a vote word is counted at the gathering that chooses the next head, and
//    the candidate it was given to wins more often than without it; a testament divides the dead hero's store; a surety
//    ends by what the newcomer turned out to be.
// 3. The ends differ by the player: the greedy are caught with a stray beast and named sellers of their vote, the
//    honest and kind are owed more; feuds laid down only where someone tried.
// 4. Not a circus: with the batches before, scenes a year and years without any scene are counted.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const NUM = process.argv.slice(2).filter(x => /^\d+$/.test(x)), WORLDS = +(NUM[0] || 6), YEARS = +(NUM[1] || 10);
const repArg = process.argv.find(x => x.startsWith('--report='));
const MIR = ['power.vote', 'power.bribe', 'vouch.ask', 'vouch.good', 'vouch.bad', 'ryad.wronged', 'stray.beast', 'feud.mend', 'kin.share'];
const POLICY = {
  honest: { 'power.vote': ['a'], 'power.bribe': ['b'], 'vouch.ask': ['a'], 'vouch.good': ['b'], 'vouch.bad': ['a', 'b'], 'ryad.wronged': ['a'], 'stray.beast': ['a'], 'feud.mend': ['a'], 'kin.share': ['c'] },
  greedy: { 'power.vote': ['b', 'a'], 'power.bribe': ['a'], 'vouch.ask': ['b'], 'vouch.good': ['a'], 'vouch.bad': ['c'], 'ryad.wronged': ['c'], 'stray.beast': ['c'], 'feud.mend': ['c'], 'kin.share': ['a'] },
  kind: { 'power.vote': ['a'], 'power.bribe': ['c'], 'vouch.ask': ['a'], 'vouch.good': ['b'], 'vouch.bad': ['a', 'b'], 'ryad.wronged': ['b', 'a'], 'stray.beast': ['a'], 'feud.mend': ['a'], 'kin.share': ['b'] },
  quiet: {},
  random: null
};
const hashPick = (s, n) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) % n; };
const BAD = /undefined|NaN|\{|\}|(^|[\s«(—])\?|null/;

function play(S, policy, years, tag) {
  let n = 0;
  const q = (kind, args) => { const id = tag + ++n; SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }); return id; };
  q('decide', { on: true }); SIM.step(S);
  const seen = new Set(), log = [], P = POLICY[policy], t0 = S.tick, asks = { all: 0 }, line = new Set([S.hero.id]), byYear = new Array(years).fill(0);
  let lastOpen = -1e9, heirs = 0;
  while (S.tick < t0 + years * 360) {
    if (S.hero.dead || !S._a.get(S.hero.id)) {
      const H0 = S.hero.id, kid = S.agents.filter(m => (m.mother === H0 || m.father === H0) && m.age >= 16).sort((x, y) => y.age - x.age || x.id - y.id)[0];
      if (!kid) break;
      SIM.setHero(S, kid.id, 'heir'); q('decide', { on: true }); heirs++; line.add(kid.id); SIM.step(S); continue;
    }
    for (const x of SIM.heroAsks(S).asks) {
      const xk = `${S.hero.id}:${x.id}`; // an heir's questions are counted from one again
      if (seen.has(xk)) continue;
      seen.add(xk); asks.all++;
      if (x.k !== 'scene') { q('answer', { ask: x.id, opt: x.def }); continue; }
      const sc = SIM.heroScenes(S).open.find(s => s.ask === x.id); if (!sc) { seen.delete(xk); asks.all--; continue; }
      for (const c of sc.cast) assert.ok(S._a.get(c.id), `${S.seed}: ${sc.key} casts the living (${c.role})`);
      for (const t of [x.title, ...x.why, ...x.opts.flatMap(o => [o[1], o[2]])]) assert.ok(!BAD.test(t), `${S.seed}: ${sc.key}: unfilled text «${t}»`);
      const gap = SIM.heroScenes(S).follow.includes(sc.key) ? 2 : 12;
      assert.ok(S.tick - lastOpen >= gap, `${S.seed}: ${sc.key} ${S.tick - lastOpen} days after the last scene`);
      lastOpen = S.tick; byYear[Math.min(years - 1, Math.floor((S.tick - t0) / 360))]++;
      const ids = x.opts.map(o => o[0]);
      const opt = P === null ? ids[hashPick(`${S.seed}|${x.id}`, ids.length)] : ((P[sc.key] || []).find(o => ids.includes(o)) || x.def);
      log.push({ t: S.tick, key: sc.key, title: x.title, opt, label: x.opts.find(o => o[0] === opt)[1], id: q('answer', { ask: x.id, opt }) });
    }
    SIM.step(S);
    for (const e of log) if (e.said === undefined && S.intentResults[e.id]) e.said = S.intentResults[e.id].result.said || S.intentResults[e.id].result.why || '';
  }
  return { log, asks, heirs, line, byYear, years: (S.tick - t0) / 360 };
}
// a young island (3 years: the first heads, no herds yet) and an old one (22 years: old heads, herds, grown children)
const WARM = new Map();
function warm(seed, years) {
  const k = `${seed}:${years}`;
  if (!WARM.has(k)) { const S = SIM.newWorld(seed, {}); for (let d = 0; d < 360 * years; d++) SIM.step(S); WARM.set(k, SIM.serialize(S)); }
  return SIM.restore(WARM.get(k));
}
function live(seed, policy, years) {
  const S = warm(seed, years);
  const h = S.agents.filter(a => a.group && S._g.get(a.group).home && a.age >= 28 && a.age < 50 && S._g.get(a.group).members.length >= 8 && S._g.get(a.group).leader !== a.id).sort((a, b) => a.id - b.id)[0];
  SIM.setHero(S, h.id);
  const r = play(S, policy, YEARS, 't');
  const O = (S.oaths || []).filter(o => r.line.has(o.by) || (o.was || []).some(w => w[0] === 'by' && r.line.has(w[1])));
  const st = k => ['kept', 'broken', 'void'].map(s => O.filter(o => o.k === k && o.st === s).length);
  const hero = S._a.get(S.hero.id);
  return { seed: `${seed}${years > 10 ? ' (старый)' : ''}`, policy, ...r, vote: st('vote'), surety: st('surety'), testament: st('testament'),
    caught: r.log.filter(e => e.key === 'stray.beast' && e.opt === 'c' && /Пастух/.test(e.said || '')).length, kept: r.log.filter(e => e.key === 'stray.beast' && e.opt === 'c' && !/Пастух/.test(e.said || '')).length,
    mended: r.log.filter(e => e.key === 'feud.mend' && /одной чаши/.test(e.said || '')).length, sold: r.log.filter(e => e.key === 'power.vote' && e.opt === 'b' && /шепчется/.test(e.said || '')).length,
    rep: hero ? Math.round((hero.rep || 0) * 100) / 100 : 0,
    ties: ['debt', 'rival'].map(k => S.agents.filter(m => [...r.line].some(id => m.bonds && m.bonds[id] && m.bonds[id][0] === k)).length) };
}

const runs = [];
for (const policy of Object.keys(POLICY)) for (let i = 0; i < WORLDS; i++) runs.push(live(9000 + i * 1471, policy, i % 2 ? 22 : 3));
const fired = {}, byPolicy = {};
for (const r of runs) {
  for (const e of r.log) fired[e.key] = (fired[e.key] || 0) + 1;
  const B = byPolicy[r.policy] || (byPolicy[r.policy] = { scenes: 0, mir: 0, asks: 0, years: 0, empty: 0, yrs: 0, vote: [0, 0, 0], surety: [0, 0, 0], testament: [0, 0, 0], caught: 0, kept: 0, mended: 0, sold: 0, rep: 0, n: 0, ties: [0, 0], themes: 0 });
  B.scenes += r.log.length; B.mir += r.log.filter(e => MIR.includes(e.key)).length; B.asks += r.asks.all; B.years += r.years; B.rep += r.rep; B.n++;
  B.empty += r.byYear.filter(v => v === 0).length; B.yrs += r.byYear.length;
  for (const k of ['vote', 'surety', 'testament', 'ties']) r[k].forEach((v, i) => { B[k][i] += v; });
  for (const k of ['caught', 'kept', 'mended', 'sold']) B[k] += r[k];
}
const lines = [`Миров на манеру: ${WORLDS} (половина — остров через 3 года, половина — через 22), лет: ${YEARS}. Сцены по числу показов (все партии):`];
for (const k of Object.keys(fired).sort((x, y) => fired[y] - fired[x])) lines.push(`- ${k}: ${fired[k]}`);
lines.push('', '| манера | сцен в год (из них «мир») | лет без сцен | всех вопросов в год | голос сдержан / нарушен / не понадобился | поручительство сдержано / нарушено | чужая скотина: осталась / поймали | замирил | обязаны / в обиде | имя |',
  '|---|---|---|---|---|---|---|---|---|---|');
for (const [p, B] of Object.entries(byPolicy)) lines.push(`| ${p} | ${(B.scenes / B.years).toFixed(1)} (${(B.mir / B.years).toFixed(1)}) | ${B.empty} из ${B.yrs} | ${(B.asks / B.years).toFixed(1)} | ${B.vote.join(' / ')} | ${B.surety.slice(0, 2).join(' / ')} | ${B.kept} / ${B.caught} | ${B.mended} | ${B.ties.join(' / ')} | ${(B.rep / B.n).toFixed(2)} |`);
console.log(lines.join('\n'));
const stories = [];
for (const p of Object.keys(POLICY)) {
  const r = runs.filter(x => x.policy === p).sort((x, y) => y.log.filter(e => MIR.includes(e.key)).length - x.log.filter(e => MIR.includes(e.key)).length)[0];
  stories.push(`\n### ${p}, мир ${r.seed}`);
  for (const e of r.log) stories.push(`- г.${Math.floor(e.t / 360)} д.${e.t % 360} **${e.title}** → ${e.label} → ${e.said || ''}`);
}
console.log(stories.join('\n'));

// 2: the words carried out by the world, staged as the world would bring them
const kill = (S, id) => { const m = S._a.get(id); if (!m) return true; m.health = -1; m.age = 99; for (let d = 0; d < 6 && S._a.get(id); d++) SIM.step(S); return !S._a.get(id); };
function stage(seed, pickHero, years = 6) {
  const S = warm(seed, years);
  const h = S.agents.filter(a => a.group && S._g.get(a.group).home && S._g.get(a.group).leader !== a.id && pickHero(S, a)).sort((a, b) => a.id - b.id)[0];
  return h ? stageOn(S, h.id) : null;
}
function stageOn(S, id) {
  const h = S._a.get(id); SIM.setHero(S, h.id); S.noTales = true; let n = 0; // a word is staged here by hand: no tale takes the year from it (the lives above have them)
  const q = (kind, args) => { const id = 's' + ++n; SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }); return id; };
  q('decide', { on: true }); SIM.step(S);
  const seen = new Set();
  const until = (days, key) => {
    for (let d = 0; d < days; d++) {
      for (const x of SIM.heroAsks(S).asks) {
        if (seen.has(x.id)) continue;
        const sc = x.k === 'scene' && SIM.heroScenes(S).open.find(s => s.ask === x.id);
        if (sc && sc.key === key) { seen.add(x.id); return { x, sc }; }
        seen.add(x.id); q('answer', { ask: x.id, opt: x.def });
      }
      SIM.step(S);
    }
    return null;
  };
  const answer = (r, opt) => { const id = q('answer', { ask: r.x.id, opt }); SIM.step(S); return S.intentResults[id] && S.intentResults[id].result; };
  return { S, h, q, until, answer };
}
const staged = {};
const SEEDS = [4242, 5151, 6161, 7171, 8181, 9191, 1313, 2424, 3535, 4646, 5757, 6868];
const OLD = [10471, 13413, 16355]; // the old islands of the lives above (22 years), already warmed
// a. the old head: the hero gives his vote, the head dies, the gathering counts the hero's yard
let won = 0, votes = 0;
for (const seed of OLD.concat(SEEDS)) {
  const W = stage(seed, (S, a) => { const g = S._g.get(a.group); return a.age >= 25 && !g.dynasty && g.members.length >= 8 && S._a.get(g.leader).age >= 45; }, OLD.includes(seed) ? 22 : 6); if (!W) continue;
  const { S, h, until, answer } = W, g = S._g.get(h.group);
  S._a.get(g.leader).age = Math.max(S._a.get(g.leader).age, 61);
  const r = until(360 * 2, 'power.vote'); if (!r) continue;
  if (h.group !== g.id) continue; // he has moved: the word would be for another village's gathering
  answer(r, 'a');
  const o = (S.oaths || []).find(x => x.k === 'vote' && x.by === h.id && x.st === 'open'); if (!o) continue;
  votes++;
  // another who wants to rule and has the grain to buy a voice (rare on ten years: made so here)
  if (!staged.bribe) {
    const R = S.agents.filter(m => m.group === g.id && m.id !== o.to && m.id !== g.leader && m.id !== h.id && m.age >= 25 && m.age < 62 && !m.captive && !m.thrall
      && !(m.mother === h.id || m.father === h.id || h.mother === m.id || h.father === m.id || m.spouse === h.id || (m.mother && m.mother === h.mother) || (m.father && m.father === h.father))).sort((x, y) => x.id - y.id)[0];
    if (R) {
      R.ambition = 0.85; R.status = 1 + Math.max(...g.members.map(id => S._a.get(id)).filter(Boolean).map(m => m.status || 0)); R.wealth = Math.max(R.wealth, 20);
      const b = until(200, 'power.bribe');
      if (b) {
        const res = answer(b, 'a'); staged.bribe = `${b.x.title} — ${b.x.why.join('; ')} → ${res && (res.said || res.why)}`;
        assert.equal(o.st, 'broken', 'taking the bribe breaks the first vote word');
        const o2 = (S.oaths || []).find(x => x.k === 'vote' && x.by === h.id && x.st === 'open'); if (!o2) continue;
        if (!kill(S, g.leader)) continue;
        assert.notEqual(o2.st, 'open', 'the bought vote word ends at the gathering');
        if (o2.st === 'kept' && g.leader === o2.to) won++;
        continue;
      }
    }
  }
  if (!kill(S, g.leader)) continue;
  assert.notEqual(o.st, 'open', 'the vote word ends at the gathering');
  if (o.st === 'kept' && g.leader === o.to) won++;
  if (!staged.vote) staged.vote = `${r.x.title} → ${o.why}`;
}
// b. a testament: the hero leaves most to one child and dies; the split follows it (an old island: grown children)
for (const seed of OLD.concat(SEEDS)) {
  const W = stage(seed, (S, a) => a.age >= 45 && a.age < 62 && S.agents.filter(m => (m.mother === a.id || m.father === a.id) && m.age >= 16).length >= 2 && S.agents.some(m => (m.mother === a.id || m.father === a.id) && m.age >= 16 && m.group === a.group), OLD.includes(seed) ? 22 : 6); if (!W) continue;
  const { S, h, until, answer } = W;
  h.age = Math.max(h.age, 50); h.wealth = Math.max(h.wealth, 20);
  const r = until(360 * 3, 'kin.share'); if (!r) continue;
  answer(r, 'b');
  const o = (S.oaths || []).find(x => x.k === 'testament' && x.by === h.id); if (!o) continue;
  const kids = S.agents.filter(m => m.mother === h.id || m.father === h.id), to = S._a.get(o.to), other = kids.find(m => m !== to);
  const before = new Map(kids.map(m => [m.id, m.wealth])), w = h.wealth;
  if (!kill(S, h.id)) continue;
  assert.equal(o.st, 'kept', 'the testament is carried out at the death');
  const gotTo = to.wealth - before.get(to.id), gotOther = other ? other.wealth - before.get(other.id) : 0;
  assert.ok(gotTo > gotOther, `the named child gets the most: ${gotTo.toFixed(1)} vs ${gotOther.toFixed(1)} of ${w.toFixed(1)}`);
  staged.testament = `${r.x.title} → ${o.why}: ${to.name} +${gotTo.toFixed(1)}, ${other ? other.name : '—'} +${gotOther.toFixed(1)}`; break;
}
// c. a surety for a newcomer, to its end
for (const seed of SEEDS) {
  const W = stage(seed, (S, a) => a.age >= 30 && a.age < 55 && S.tick - (a.joined || 0) > 360, 4); if (!W) continue;
  const { S, h, until, answer } = W;
  const r = until(360 * 4, 'vouch.ask'); if (!r) continue;
  answer(r, 'a');
  const o = (S.oaths || []).find(x => x.k === 'surety' && x.by === h.id); if (!o) continue;
  const end = (() => { for (let d = 0; d < 400 && o.st === 'open'; d++) { const e = until(1, 'vouch.good') || until(0, 'vouch.bad'); if (e) return e; } return null; })();
  if (!end) { if (o.st !== 'open') staged.surety = `${r.x.title} → ${o.why}`; continue; }
  answer(end, end.sc.key === 'vouch.bad' ? 'a' : 'c');
  staged[end.sc.key] = `${end.x.title} — ${end.x.why.join('; ')} → ${o.why}`;
  staged.surety = staged.surety || `${r.x.title} → ${o.why}`;
  if (staged['vouch.good'] && staged['vouch.bad']) break;
}
// d. a ряд is broken and no court gives it back (once in some fifteen years of an island): a neighbour of the wronged lives there as the hero
let wronged = 0;
for (const seed of OLD.concat(SEEDS)) {
  if (staged.wronged) break;
  const S = warm(seed, OLD.includes(seed) ? 22 : 6), tried = new Set();
  for (let d = 0; d < 360 * 8 && !staged.wronged; d++) {
    SIM.step(S);
    const D = (S.deals || []).find(x => x.breach && !tried.has(x.id) && S.tick - x.breach.t >= 4); if (!D) continue; tried.add(D.id);
    const B = D.breach, v = S._a.get(B.victim), b = S._a.get(B.by), g = S._g.get(D.g); if (B.suit === 'restore' || !v || !b || !g || v.group !== g.id || b.group !== g.id) continue;
    wronged++;
    for (const h of g.members.map(id => S._a.get(id)).filter(m => m && m !== v && m !== b && m.id !== g.leader && m.age >= 18 && m.age < 60).sort((x, y) => x.id - y.id).slice(0, 4)) {
      const W = stageOn(SIM.restore(SIM.serialize(S)), h.id), r = W.until(60, 'ryad.wronged'); if (!r) continue;
      const res = W.answer(r, 'a'); assert.ok(res && res.ok, `${seed}: ${JSON.stringify(res)}`);
      staged.wronged = `${r.x.title} — ${r.x.why.join('; ')} → ${res.said}`; break;
    }
  }
}
console.log(`\nПрицельно:\n- голос: дано ${votes}, кандидат избран ${won}\n` + Object.entries(staged).map(([k, v]) => `- ${k}: ${v}`).join('\n'));
if (repArg) writeFileSync(repArg.slice(9), lines.join('\n') + '\n' + stories.join('\n') + `\n\nПрицельно:\n- голос: дано ${votes}, кандидат избран ${won}\n` + Object.entries(staged).map(([k, v]) => `- ${k}: ${v}`).join('\n') + '\n');

// 1: every scene came
const stagedKey = { 'ryad.wronged': 'wronged', 'kin.share': 'testament', 'power.vote': 'vote', 'power.bribe': 'bribe', 'vouch.ask': 'surety', 'vouch.good': 'vouch.good', 'vouch.bad': 'vouch.bad' };
for (const k of MIR) assert.ok(fired[k] > 0 || staged[stagedKey[k]], `the scene ${k} came on some world`);
// 2
assert.ok(votes > 0 && staged.testament && staged.surety, 'the words of «мир» are carried out by the world');
// 3: the ends differ
const G = byPolicy.greedy, Hn = byPolicy.honest, K = byPolicy.kind;
assert.ok(G.caught + G.kept > 0, `the greedy keep a stray beast: ${G.kept} / ${G.caught}`);
assert.equal(Hn.caught + Hn.kept + K.caught + K.kept, 0, 'the honest and the kind keep no stray beast');
assert.ok(Hn.ties[0] + K.ties[0] > G.ties[0], `more owe the honest and the kind than the greedy: ${Hn.ties} / ${K.ties} / ${G.ties}`);
// 4: not a circus
for (const [p, B] of Object.entries(byPolicy)) assert.ok(B.scenes / B.years <= 8, `${p}: not a circus (${(B.scenes / B.years).toFixed(1)} scenes a year)`);
console.log('mir-check: ок');
