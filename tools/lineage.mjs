// КМ0.2: can a line go on under the author's rule «the heir is one of your own living children»?
// Usage: node tools/lineage.mjs [islands=24] [years=100] [--offset=N] [--json=path]
//   Seeds as in the audit: 5000 + (i + N)·7919.
// The tool only watches the world: it never changes S, so the world is the same as without it.
// It writes down the true family tree as it happens. The engine itself cannot be asked afterwards:
// kids have no id until they grow up, and an orphan's mo/fa are overwritten by the sibling who takes them in
// (src/engine/52-people.js:49), so parents are noted on the day a child is first seen.
// Every adult aged 18–29 on day 30 is a hero, one start each. While a hero is alive the world plays them by
// its own rules (the heroes are not steered); at a hero's death the «player» picks one living child by a
// strategy, and the line goes on with that child. Within today's rules this pick is the only family decision
// a player has, so the strategies differ only in it; «best» is the ceiling: the best pick with hindsight.
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { isMainThread } from 'node:worker_threads';
import { runIslands } from './islands.mjs';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const ARGS = process.argv.slice(2), NUMS = ARGS.filter(x => /^\d+$/.test(x));
const W = +(NUMS[0] || 24), Y = +(NUMS[1] || 100);
const offArg = ARGS.find(x => x.startsWith('--offset='));
if (offArg) process.env.SOCIETY_ISLAND_OFFSET = offArg.split('=')[1]; // workers inherit it
const OFF = +(process.env.SOCIETY_ISLAND_OFFSET || 0);
const JSON_OUT = (ARGS.find(x => x.startsWith('--json=')) || '').slice(7);
const DAY = 360, HERO_DAY = 30, GOAL = 3, ADULT = 15; // three hand-overs = the fourth generation
const POLICIES = ['eldest', 'family', 'youngest', 'best'];

// ---------- one island: the family tree as it happens ----------
export function runIsland(i, years, check = false) {
  const seed = 5000 + (i + OFF) * 7919, S = SIM.newWorld(seed, {});
  const people = [], byAgent = new Map(), byKid = new Map();
  const person = (born, sex, mo, fa) => { const r = { n: people.length, born, sex, mo, fa, died: null, why: null, wed: null }; people.push(r); return r; };
  const parentOf = id => (id != null && byAgent.has(id) ? byAgent.get(id).n : null);
  const addAgent = a => byAgent.set(a.id, person(a.bornT ?? Math.round(S.tick - a.age * DAY), a.sex, parentOf(a.mother), parentOf(a.father)));
  const addKid = k => byKid.set(k, person(k.t, k.sex, parentOf(k.mo), parentOf(k.fa)));
  for (const a of S.agents) addAgent(a);
  for (const k of S.kids || []) addKid(k);
  let heroes = null;
  const t0 = performance.now();
  for (let d = 0; d < DAY * years; d++) {
    const before = new Map(S.agents.map(a => [a.id, a])), kidsBefore = S.kids.slice();
    SIM.step(S);
    const t = S.tick, live = new Set(S.agents.map(a => a.id)), kidsNow = new Set(S.kids);
    const gone = new Map();
    for (const [id] of before) if (!live.has(id)) {
      const why = S.shades?.[id]?.why || 'unknown', r = byAgent.get(id);
      gone.set(id, why);
      if (r && r.died == null) { r.died = t; r.why = why; }
    }
    const fresh = S.agents.filter(a => !before.has(a.id)), taken = new Set();
    for (const k of kidsBefore) if (!kidsNow.has(k)) {
      const r = byKid.get(k); byKid.delete(k);
      const a = fresh.find(x => !taken.has(x.id) && x.bornT === k.t && x.sex === k.sex);
      if (a) { taken.add(a.id); if (r) byAgent.set(a.id, r); continue; } // grew up: the same person
      if (r && r.died == null) { r.died = t; r.why = gone.get(k.mo) === 'emigr' || gone.get(k.fa) === 'emigr' ? 'emigr' : 'child'; }
    }
    for (const a of fresh) if (!taken.has(a.id)) addAgent(a);
    for (const k of S.kids) if (!byKid.has(k)) addKid(k);
    for (const a of S.agents) if (a.spouse) { const r = byAgent.get(a.id); if (r && r.wed == null) r.wed = t; }
    if (t === HERO_DAY) {
      heroes = [];
      for (const a of S.agents) if (a.age >= 18 && a.age < 30) {
        const g = a.group && S._g.get(a.group);
        heroes.push({ n: byAgent.get(a.id).n, settled: !!(g && g.home) });
      }
    }
  }
  const ms = performance.now() - t0, end = S.tick;
  const lines = (heroes || []).map(h => ({ settled: h.settled, ...Object.fromEntries(POLICIES.map(p => [p, follow(people, h.n, end, p)])) }));
  let agree = 0, asked = 0; // check: grown children whose mother the engine still names agree with the tree
  if (check) for (const a of S.agents) { const r = byAgent.get(a.id); if (r && r.mo != null && a.mother != null && byAgent.has(a.mother)) { asked++; if (byAgent.get(a.mother).n === r.mo) agree++; } }
  const world = check ? createHash('sha1').update(JSON.stringify(SIM.serialize(S))).digest('hex') : undefined; // to prove the world is untouched
  return { seed, model: SIM.MODEL.v, years, ms, people: people.length, heroes: lines.length, lines, world, agree: check ? `${agree}/${asked}` : undefined };
}

// ---------- following a line through the tree ----------
const aliveAt = (r, T) => r.born <= T && (r.died == null || r.died > T);
function kidsIndex(people) {
  if (people._kids) return people._kids;
  const k = people.map(() => []);
  for (const r of people) { if (r.mo != null) k[r.mo].push(r.n); if (r.fa != null && r.fa !== r.mo) k[r.fa].push(r.n); }
  return (people._kids = k);
}
const pick = {
  eldest: (L) => L.slice().sort((a, b) => a.born - b.born)[0],
  youngest: (L) => L.slice().sort((a, b) => b.born - a.born)[0],
  // a thoughtful player: the child who already has children of their own, then a grown child, then the eldest
  family: (L, T, P, K) => L.slice().sort((a, b) => {
    const ka = K[a.n].filter(n => aliveAt(P[n], T)).length, kb = K[b.n].filter(n => aliveAt(P[n], T)).length;
    const ad = x => (T - x.born) / DAY >= ADULT;
    return (kb - ka) || (ad(b) - ad(a)) || (a.born - b.born);
  })[0],
};
// how far a line can get from person n with the best pick at every death: [hand-overs, still going at the horizon]
function best(people, n, end, depth, memo) {
  const key = n * 8 + depth; if (memo.has(key)) return memo.get(key);
  const r = people[n];
  let out;
  if (depth >= GOAL) out = [depth, 1];
  else if (r.died == null) out = [depth, 1];
  else if (r.why === 'emigr') out = [depth, 0];
  else {
    out = [depth, 0];
    for (const c of kidsIndex(people)[n]) if (aliveAt(people[c], r.died)) {
      const x = best(people, c, end, depth + 1, memo);
      if (x[0] > out[0] || (x[0] === out[0] && x[1] > out[1])) out = x;
    }
  }
  memo.set(key, out); return out;
}
function follow(people, n0, end, policy) {
  const K = kidsIndex(people), memo = new Map();
  let n = n0, depth = 0, first = null;
  for (;;) {
    const r = people[n];
    if (depth >= GOAL) return { hand: depth, end: 'done', first };
    if (r.died == null) return { hand: depth, end: 'alive', first: first || 'alive' };
    if (r.why === 'emigr') return { hand: depth, end: 'emigr', first: first || 'emigr', age: (r.died - r.born) / DAY };
    const T = r.died, all = K[n].map(c => people[c]), L = all.filter(c => aliveAt(c, T));
    const adults = L.filter(c => (T - c.born) / DAY >= ADULT);
    if (!first) first = adults.length ? 'adult' : L.length ? 'minor' : 'none';
    if (!L.length) {
      const age = (T - r.born) / DAY;
      const reason = age < ADULT ? 'heirDiedYoung' : !all.length ? 'childless' : all.every(c => c.born > T) ? 'childless' : all.some(c => c.why === 'emigr' && c.died <= T) ? 'kidsLeft' : 'kidsDied';
      return { hand: depth, end: 'broken', first, reason, why: r.why, age, sex: r.sex, wed: r.wed != null };
    }
    let next;
    if (policy === 'best') {
      next = L.map(c => [c, best(people, c.n, end, depth + 1, memo)]).sort((a, b) => (b[1][0] - a[1][0]) || (b[1][1] - a[1][1]) || (a[0].born - b[0].born))[0][0];
    } else next = pick[policy](L, T, people, K);
    n = next.n; depth++;
  }
}

// ---------- report ----------
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)} %` : '—');
async function main() {
  const results = [];
  const t0 = performance.now();
  await runIslands(import.meta.url, runIsland, W, Y, r => {
    results.push(r);
    console.error(`  seed ${r.seed}: ${r.people} people in the tree, ${r.heroes} heroes, ${(r.ms / 1000).toFixed(0)} s`);
  });
  const all = results.flatMap(r => r.lines), firstHero = results.map(r => r.lines.find(l => l.settled) || r.lines[0]).filter(Boolean);
  console.log(`\nmodel ${results[0]?.model}, ${W} islands × ${Y} years (seeds 5000 + (i + ${OFF})·7919), Node ${process.version}, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
  console.log(`heroes: every adult aged 18–29 on day ${HERO_DAY}: ${all.length} starts; one per island (first from a settled village): ${firstHero.length}\n`);
  for (const [title, set] of [['all starts', all], ['one hero per island', firstHero]]) {
    const f = set.map(l => l.eldest.first);
    const died = f.filter(x => x !== 'alive' && x !== 'emigr').length;
    console.log(`### ${title} (${set.length})`);
    console.log(`first death of the hero: ${died} died on the island; with a living child ${pct(f.filter(x => x === 'adult' || x === 'minor').length, died)} (a grown child ${pct(f.filter(x => x === 'adult').length, died)}, only minors ${pct(f.filter(x => x === 'minor').length, died)}), none ${pct(f.filter(x => x === 'none').length, died)}; still alive at the horizon ${f.filter(x => x === 'alive').length}, left the island ${f.filter(x => x === 'emigr').length}`);
    console.log('| strategy | reached the 4th generation | still going at the horizon | broken | left the island | of the finished: reached |');
    console.log('|---|---|---|---|---|---|');
    for (const p of POLICIES) {
      const o = set.map(l => l[p]), done = o.filter(x => x.end === 'done').length, alive = o.filter(x => x.end === 'alive').length;
      const broken = o.filter(x => x.end === 'broken').length, emigr = o.filter(x => x.end === 'emigr').length;
      console.log(`| ${p} | ${done} (${pct(done, o.length)}) | ${alive} (${pct(alive, o.length)}) | ${broken} (${pct(broken, o.length)}) | ${emigr} | ${pct(done, done + broken)} |`);
    }
    const br = set.map(l => l.eldest).filter(x => x.end === 'broken');
    const tally = k => Object.entries(br.reduce((m, x) => ((m[x[k]] = (m[x[k]] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]).map(([k2, v]) => `${k2} ${v}`).join(', ');
    console.log(`eldest, why the line broke: ${tally('reason')}; at which hand-over: ${tally('hand')}; how the last one died: ${tally('why')}`);
    const cl = br.filter(x => x.reason === 'childless'), old = cl.filter(x => x.age >= 40);
    console.log(`childless: ${cl.length}; never married ${cl.filter(x => !x.wed).length} (women ${cl.filter(x => !x.wed && x.sex === 'f').length}), married without children ${cl.filter(x => x.wed).length}; lived to 40+: ${old.length}, of them never married ${old.filter(x => !x.wed).length}\n`);
  }
  if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify({ W, Y, OFF, node: process.version, results: results.map(({ lines, ...r }) => ({ ...r, lines })) }, null, 1));
}
if (isMainThread && import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
