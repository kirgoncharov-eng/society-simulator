// КМ4: can a line go on when the player makes the family decisions? The same question as tools/lineage.mjs (КМ0.2), but
// the heroes act: they court when single, name a guardian for their children, feed them first, take the family away from
// thirst, plague and hunger, and at death the line passes to a grown child or, if there is none, to a minor one who
// takes over when grown. Every order goes through the day-boundary queue, by the rules everyone lives by.
// Usage: node tools/lineage-play.mjs [islands=24] [years=100] [heroes per island=4] [--offset=N] [--json=path]
//   Seeds as in the audit: 5000 + (i + N)·7919. Several heroes share one island (different families), so the cost is one
//   world per island; they may court the same person, as real neighbours do.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { isMainThread } from 'node:worker_threads';
import { runIslands } from './islands.mjs';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const ARGS = process.argv.slice(2), NUMS = ARGS.filter(x => /^\d+$/.test(x));
const W = +(NUMS[0] || 24), Y = +(NUMS[1] || 100), K = +(NUMS[2] || process.env.LINEAGE_HEROES || 4);
const offArg = ARGS.find(x => x.startsWith('--offset='));
if (offArg) process.env.SOCIETY_ISLAND_OFFSET = offArg.split('=')[1];
const OFF = +(process.env.SOCIETY_ISLAND_OFFSET || 0);
const JSON_OUT = (ARGS.find(x => x.startsWith('--json=')) || '').slice(7);
const DAY = 360, HERO_DAY = 30, GOAL = 3;

export function runIsland(i, years) {
  const seed = 5000 + (i + OFF) * 7919, S = SIM.newWorld(seed, {});
  const t0 = performance.now();
  let n = 0;
  const order = (kind, args) => SIM.queueDayIntent(S, { id: `p${++n}`, day: S.tick, revision: 1, kind, args });
  const heroes = [];
  const kidsOf = id => S.agents.filter(a => a.mother === id || a.father === id || (a.parents && a.parents.includes(id)));
  const smallOf = id => (S.kids || []).filter(k => k.mo === id || k.fa === id || k.mo0 === id || k.fa0 === id);
  for (let d = 0; d < DAY * years; d++) {
    SIM.step(S);
    if (S.tick === HERO_DAY) {
      const taken = new Set();
      for (const a of S.agents) {
        if (heroes.length >= (K || 4) || a.age < 18 || a.age >= 30 || taken.has(a.id)) continue;
        const g = a.group && S._g.get(a.group); if (!g || !g.home) continue;
        heroes.push({ id: a.id, first: null, hand: 0, end: null, line: [a.id], heir: null, last: {} });
        for (const o of S.agents) if (o.id === a.id || o.id === a.spouse || o.mother === a.mother && a.mother || o.father === a.father && a.father) taken.add(o.id);
      }
    }
    if (S.tick % 30 !== 7) continue;
    for (const h of heroes) {
      if (h.end) continue;
      // a minor heir grows up: the line goes on in him or her
      if (h.heir) {
        const k = h.heir;
        if (S.kids.includes(k)) continue;
        const a = S.agents.find(x => x.bornT === k.t && x.sex === k.sex && (x.mother === h.id || x.father === h.id || (x.parents && x.parents.includes(h.id))));
        if (!a) { h.end = 'broken'; h.reason = 'heirDiedYoung'; continue; }
        h.id = a.id; h.line.push(a.id); h.hand++; h.heir = null; h.last = {};
        if (h.hand >= GOAL) { h.end = 'done'; continue; }
      }
      const a = S._a.get(h.id);
      if (!a) {
        const why = S.shades?.[h.id]?.why || 'gone';
        if (why === 'emigr') { h.end = 'emigr'; if (!h.first) h.first = 'emigr'; continue; }
        const grown = kidsOf(h.id), small = smallOf(h.id);
        if (!h.first) h.first = grown.length ? 'adult' : small.length ? 'minor' : 'none';
        if (grown.length) {
          const pick = grown.slice().sort((x, y) => kidsOf(y.id).length + smallOf(y.id).length - kidsOf(x.id).length - smallOf(x.id).length || (y.spouse ? 1 : 0) - (x.spouse ? 1 : 0) || y.age - x.age)[0];
          h.id = pick.id; h.line.push(pick.id); h.hand++; h.last = {};
          if (h.hand >= GOAL) h.end = 'done';
        } else if (small.length) {
          h.heir = small.slice().sort((x, y) => x.t - y.t)[0];
        } else { h.end = 'broken'; h.reason = h.line.length > 1 && (S.tick - (S.shades?.[h.id]?.born ?? 0)) / DAY < 15 ? 'heirDiedYoung' : 'childless'; h.why = why; h.wed = !!S.shades?.[h.id]?.spouse || h.everWed; }
        continue;
      }
      if (a.spouse) h.everWed = true;
      const g = a.group && S._g.get(a.group);
      // single: court the best match who is likely to say yes, every two months
      if (!a.spouse && a.age >= 17 && a.age < 50 && S.tick - (h.last.court || -1e9) >= 60) {
        const c = SIM.courtChoices(S, a.id, 3).find(x => x.likely) || SIM.courtChoices(S, a.id, 1)[0];
        if (c) { order('court', { by: a.id, to: c.id }); h.last.court = S.tick; h.courts = (h.courts || 0) + 1; }
      }
      const kids = smallOf(a.id);
      if (kids.length && !h.fed) { order('feed', { by: a.id }); h.fed = true; }
      // a guardian for the children: kin first, then the one who trusts him most
      if (kids.length && !(S.rights || []).some(r => r.what === 'ward' && r.of === a.id && r.end === undefined && S._a.has(r.who)) && S.tick - (h.last.ward || -1e9) >= 360) {
        const cand = S.agents.filter(o => o.id !== a.id && o.id !== a.spouse && o.age >= 20 && o.age < 50 && o.group === a.group)
          .sort((x, y) => ((y.mother === a.mother && a.mother) || (y.father === a.father && a.father) ? 1 : 0) - ((x.mother === a.mother && a.mother) || (x.father === a.father && a.father) ? 1 : 0) || (y.trust[a.id] || 0) - (x.trust[a.id] || 0))[0];
        if (cand) order('guardian', { by: a.id, to: cand.id });
        h.last.ward = S.tick;
      }
      // away from thirst, plague and hunger, if a village with bread will have them
      if (g && g.home && g.leader !== a.id && (g.thirst || g.sick || g.treasury < g.members.length) && S.tick - (h.last.move || -1e9) >= 720) {
        const to = S.groups.filter(o => o !== g && o.home && !o.dead && !o.thirst && !o.sick && o.treasury > (o.members.length + 4) * 2 && Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y) < 450)
          .sort((x, y) => y.treasury / y.members.length - x.treasury / x.members.length)[0];
        if (to) { order('move', { by: a.id, to: to.id }); h.last.move = S.tick; h.moves = (h.moves || 0) + 1; }
      }
    }
  }
  return { seed, model: SIM.MODEL.v, years, ms: performance.now() - t0, stats: S.stats.kin,
    lines: heroes.map(h => ({ first: h.first || (S._a.has(h.id) ? 'alive' : 'none'), hand: h.hand, end: h.end || (h.heir ? 'waiting' : 'alive'), reason: h.reason, why: h.why, wed: h.wed, courts: h.courts || 0, moves: h.moves || 0 })) };
}

const pct = (a, b) => (b ? `${Math.round((a / b) * 100)} %` : '—');
async function main() {
  const results = [], t0 = performance.now();
  await runIslands(import.meta.url, runIsland, W, Y, r => { results.push(r); console.error(`  seed ${r.seed}: ${r.lines.length} heroes, ${(r.ms / 1000).toFixed(0)} s`); });
  const all = results.flatMap(r => r.lines), firstOne = results.map(r => r.lines[0]).filter(Boolean);
  console.log(`\nmodel ${results[0]?.model}, ${W} islands × ${Y} years, up to ${K} playing heroes each (seeds 5000 + (i + ${OFF})·7919), Node ${process.version}, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
  for (const [title, set] of [['all starts', all], ['first hero per island', firstOne]]) {
    const died = set.filter(l => l.first && l.first !== 'alive' && l.first !== 'emigr');
    const withChild = died.filter(l => l.first === 'adult' || l.first === 'minor').length;
    const done = set.filter(l => l.end === 'done').length, broken = set.filter(l => l.end === 'broken').length, going = set.filter(l => l.end === 'alive' || l.end === 'waiting').length, emigr = set.filter(l => l.end === 'emigr').length;
    console.log(`### ${title} (${set.length})`);
    console.log(`first death of the hero: ${died.length}; with a living child ${pct(withChild, died.length)} (grown ${pct(died.filter(l => l.first === 'adult').length, died.length)}, only minors ${pct(died.filter(l => l.first === 'minor').length, died.length)})`);
    console.log(`reached the 4th generation ${done} (${pct(done, set.length)}), still going ${going}, broken ${broken}, left the island ${emigr}; of the finished: reached ${pct(done, done + broken)}`);
    const br = set.filter(l => l.end === 'broken'), tally = k => Object.entries(br.reduce((m, x) => ((m[x[k]] = (m[x[k]] || 0) + 1), m), {})).map(([a, b]) => `${a} ${b}`).join(', ');
    console.log(`why broken: ${tally('reason')}; at hand-over: ${tally('hand')}; childless never wed: ${br.filter(x => x.reason === 'childless' && !x.wed).length}\n`);
  }
  const st = results.reduce((m, r) => { for (const [k, v] of Object.entries(r.stats || {})) m[k] = (m[k] || 0) + v; return m; }, {});
  console.log(`family rules in the world: ${JSON.stringify(st)}`);
  if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify({ W, Y, K, OFF, node: process.version, results }, null, 1));
}
if (isMainThread && import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
