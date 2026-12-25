// «Одна зима» (docs/ONE_WINTER.md): many winters played by players of different kinds.
// Checks: every game ends; nothing hidden leaks into the view; a forecast is what happens; the world without the game is
// untouched by the module; no way of playing wins always, each has a chance, and playing at random mostly loses.
// Usage: node tools/winter-check.mjs [deals per village and player] [--verbose]
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { winterPlayers, die, PLAYERS } from './winter-players.mjs';
const SIM = createRequire(import.meta.url)(fileURLToPath(new URL('../dist/sim.cjs', import.meta.url)));
const N = +(process.argv[2] || 40), VERB = process.argv.includes('--verbose'), DAY0 = 1110;
// the four villages of the title's «Одна зима» are taken from the page itself: when the model moves and one of them is gone, the player would press on nothing
const PLACES = [...readFileSync(new URL('../src/ui/49-winter.js', import.meta.url), 'utf8').match(/const WINTER_PLACES = \[(.*?)\];/)[1].matchAll(/seed: (\d+), g: (\d+), x: (\d+), y: (\d+), name: '([^']+)', hard: '([^']+)'/g)].map(m => ({ seed: +m[1], g: +m[2], x: +m[3], y: +m[4], name: m[5], hard: m[6] })), WORLDS = PLACES.map(p => [p.seed, p.g]);
let bad = 0; const fail = s => { if (bad++ < 12) console.log('  ОШИБКА', s); };
const { play, rival } = winterPlayers(SIM, fail);
const worlds = WORLDS.map(([seed, g]) => { const S = SIM.newWorld(seed, {}); while (S.tick < DAY0) SIM.step(S); return { seed, g, str: SIM.serialize(S), where: SIM.winterWhere(S).find(x => x.g === g) }; });
for (const [i, w] of worlds.entries()) {
  const P = PLACES[i], g = SIM.restore(w.str)._g.get(w.g);
  if (!w.where) { console.log(`  ОШИБКА в мире ${w.seed} нет деревни ${w.g} «${P.name}» для игры`); process.exit(1); }
  if (g.name !== P.name || Math.hypot(g.home.x - P.x, g.home.y - P.y) > 12) fail(`«${P.name}» на титуле — в мире это «${g.name}», ${Math.round(g.home.x)}:${Math.round(g.home.y)}`);
}
if (PLACES.length < 4) fail('деревень на титуле меньше четырёх');
const KINDS = [0, 1, 2, 3, 4, 5].map(i => SIM.winterKind(i).key), kinds = {};
const rate = {}, names = {}, off = { early: 0, n: 0 }, gap = {};
for (const w of worlds) for (const name of Object.keys(PLAYERS)) for (let d = 0; d < N; d++) {
  const S = SIM.restore(w.str), h = w.where.heroes[d % w.where.heroes.length], v = play(S, { g: w.g, hero: h.id, edge: h.edge, deal: d, kind: KINDS[(d + Math.floor(d / 6)) % 6] }, name, die(w.seed * 1000 + d * 7 + name.length), d % 10 === 0);
  if (!v) continue;
  const R = rate[name] || (rate[name] = { n: 0, win: 0, by: {}, edge: {}, yes: 0, sus: 0, ears: 0 }); R.n++; R.win += v.end.how === 'win'; R.by[w.seed] = (R.by[w.seed] || 0) + (v.end.how === 'win'); R.sus += v.sus; R.yes += v.tally ? v.tally.yes - v.tally.need : 0;
  const Q = kinds[v.kind.key] || (kinds[v.kind.key] = {}), q = Q[name] || (Q[name] = [0, 0]); q[0]++; q[1] += v.end.how === 'win';
  const E = R.edge[h.edge] || (R.edge[h.edge] = [0, 0]); E[0]++; E[1] += v.end.how === 'win';
  names[v.end.name] = (names[v.end.name] || 0) + 1; off.n++; off.early += v.haste; if (v.tally && Math.abs(v.tally.yes - v.tally.need + 0.5) < 1) gap.near = (gap.near || 0) + 1;
}
console.log('кто играл      побед   в среднем голосов сверх нужного   по деревням / по умениям');
for (const [k, R] of Object.entries(rate)) console.log(`${k.padEnd(12)} ${(100 * R.win / R.n).toFixed(0).padStart(4)}%   ${(R.yes / R.n).toFixed(1).padStart(5)}   сторож ${(R.sus / R.n).toFixed(1)}   ${Object.entries(R.by).map(([s, n]) => `${s}:${Math.round(100 * n * worlds.length / R.n)}%`).join(' ')}   ${Object.entries(R.edge).map(([e, [n, x]]) => `${e}:${Math.round(100 * x / n)}%`).join(' ')}`);
for (const [k, Q] of Object.entries(kinds)) console.log(`${k.padEnd(8)} ${Object.entries(Q).map(([p, [n, x]]) => `${p} ${Math.round(100 * x / n)}%`).join(', ')}`);
console.log(`сход раньше срока ${(100 * off.early / off.n).toFixed(0)}%, решил один голос ${(100 * (gap.near || 0) / off.n).toFixed(0)}%`);
console.log('имена зим: ' + Object.entries(names).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join('; '));
const pc = k => rate[k].win / rate[k].n;
if (pc('random') > 0.2) fail('наугад выигрывают слишком часто');
for (const k of ['honest', 'clever', 'fear', 'tongue', 'liar']) { if (pc(k) < 0.2) fail(`${k}: шансов почти нет`); if (pc(k) > 0.85) fail(`${k}: выигрывает почти всегда`); }
console.log(`вождь без дела с шестой недели: ${Object.entries(rival).map(([k, [n, x]]) => `${k} ${Math.round(100 * x / n)}%`).join(', ')}`);
for (const [k, [n, x]] of Object.entries(rival)) if (n > 60 && x / n > 0.15) fail(`${k}: вождь сидит без дела ${Math.round(100 * x / n)}% поздних недель, нужно до 15`);
// the winter must be decided in winter: grain kept for the last evening may not be a better way than playing, least of all in a hungry year
{ const won = q => q[1] / q[0], H = rate.hoard, C = rate.clever; console.log(`скряга ${Math.round(100 * H.win / H.n)}% против ${Math.round(100 * C.win / C.n)}% у внимательного, в голодную зиму ${Math.round(100 * won(kinds.hungry.hoard))}% против ${Math.round(100 * won(kinds.hungry.clever))}%`); if (H.n >= 90 && H.win / H.n > C.win / C.n + 0.1) fail('копить зерно до схода выгоднее, чем играть'); if (kinds.hungry.hoard[0] >= 24 && won(kinds.hungry.hoard) > won(kinds.hungry.clever)) fail('в голодную зиму выгодно никому не давать зерна'); }
// every kind of winter can be won and can be lost by those who think
for (const [k, Q] of Object.entries(kinds)) { const l = ['honest', 'clever', 'fear', 'tongue', 'liar'].map(n => Q[n] || [0, 0]), n = l.reduce((s, q) => s + q[0], 0), w = l.reduce((s, q) => s + q[1], 0) / Math.max(1, n); if (n >= 60 && (w < 0.25 || w > 0.85)) fail(`${k}: побед ${Math.round(100 * w)}%, нужно от 25 до 85`); }
if (Object.keys(names).length < 10) fail('имён зим меньше десяти');
if (bad) { console.log(`winter-check: ошибок ${bad}`); process.exit(1); }
console.log('winter-check: ok');
