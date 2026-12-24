// The work the player chose for the season is really done (58-season): two months of felling bring logs, of hunting bring
// grain, of a field are spent on a field, of learning teach. Found by hand on 2026-12-24: a hero who had once carried
// water carried it every month of his life whatever he chose, and a village with no forest offered a season of felling.
// node tools/season-true-check.mjs [lives=24]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs'), N = +process.argv[2] || 24, tot = {}, bad = [];
const WISH = [['roof', 'hunt'], ['learn', 'roof', 'hunt'], ['field', 'roof', 'hunt'], ['hunt']];
let duty = 0, days = 0;
for (let n = 0; n < N; n++) {
  const S = SIM.newWorld(5000 + n * 7919, {}); for (let i = 0; i < 60; i++) SIM.step(S);
  const c = S.agents.filter(x => x.age >= 18 && x.age < 30 && x.role !== 'leader' && x.group && S._g.get(x.group).home && S._g.get(x.group).members.length > 5); if (!c.length) continue;
  const a = c[n % c.length], wish = WISH[n % WISH.length]; SIM.setHero(S, a.id); S.hero.decide = 1; let told = '', xp0 = 0;
  for (let d = 0; d < 720 && S._a.get(a.id); d++) {
    for (const x of SIM.heroAsks(S).asks) SIM.queueDayIntent(S, { id: `s${d}:${x.id}`, day: S.tick, revision: 1, kind: 'answer', args: { ask: x.id, opt: x.k === 'season' ? wish.find(k => x.opts.some(p => p[0] === k)) || x.def : x.def } });
    SIM.step(S); const h = S._a.get(a.id), T = S.hero && S.hero.task, g = h && S._g.get(h.group); if (!T || !g || !g.home || h.war || h.car) continue;
    if (!wish.includes(T.k)) continue;
    days++; if (h.job === 'water' || h.job === 'guard') duty++;
    const key = `${T.key}:${T.k}`; if (T.days === 1 && T.k === 'learn') xp0 = (h.xp && h.xp[T.job]) || 0;
    if (T.days < 60 || told === key || T.changed) continue; told = key;
    const ok = T.k === 'roof' ? T.got > 0.3 || (S.hero.logs || 0) >= 1 || !!h.house || (g.site && g.site.kind === 'house') : T.k === 'hunt' ? T.got > 0.2 : T.k === 'learn' ? ((h.xp && h.xp[T.job]) || 0) > xp0 : true;
    (tot[T.k] ||= [0, 0])[0]++; if (!ok) { tot[T.k][1]++; bad.push(`мир ${n}, день ${S.tick}: ${T.k}, работа ${h.job}, добыто ${(T.got || 0).toFixed(2)}`); }
  }
}
console.log(`season-true: сезонов ${JSON.stringify(tot)} [всего, впустую]; дней на воде и страже вместо своего дела ${duty} из ${days}`);
for (const b of bad.slice(0, 12)) console.log('  ' + b);
assert.ok((tot.roof || [0])[0] >= 8 && (tot.hunt || [0])[0] >= 20, 'too few seasons to judge');
assert.equal(bad.length, 0, `${bad.length} seasons of the chosen work brought nothing`);
assert.ok(duty <= days * 0.03, `the duty took ${duty} days of ${days}`);
console.log('season-true-check: ok');
