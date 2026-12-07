// Golden frames for the visual stages A–G: finds a real moment of a real world to compare "before → after".
// Frame 1 is a village by the water seen up close at its busiest hour; frame 2 is the whole island seen from above
// at the same moment. Nothing in the world is staged: the tool only runs islands of the audit set and picks one.
// Usage: node tools/frames.mjs [islands=12] [year=80] [--offset=N] [--save=DIR]; FRAMES_SEED=N for one island
//   --save=DIR  writes the chosen moment as a saved world DIR/frame-<seed>.json for the page (see docs/FRAMES.md)
import { createRequire } from 'node:module';
import { mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runIslands } from './islands.mjs';

const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
// Island workers do not see the command line, so the options travel to them through the environment.
const flag = name => process.argv.find(a => a.startsWith(`--${name}=`))?.split('=')[1];
const nums = process.argv.slice(2).filter(a => /^\d+$/.test(a)).map(Number);
if (nums.length || flag('offset') || flag('save')) Object.assign(process.env, {
  FRAMES_YEAR: String(nums[1] || 80), FRAMES_OFFSET: flag('offset') || '0', FRAMES_SAVE: flag('save') || '' });
const ISLANDS = nums[0] || 12, YEAR = Number(process.env.FRAMES_YEAR || 80), OFF = Number(process.env.FRAMES_OFFSET || 0), SAVE = process.env.FRAMES_SAVE || '';

const NEAR = 40;            // a village close-up covers about 40 units (≈ 480 m) around its home
const KEY = ['well', 'smithy', 'pier'];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clock = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const SEASON = ['зима', 'весна', 'лето', 'осень'];
const ONLY = Number(process.env.FRAMES_SEED || 0);   // FRAMES_SEED=84190 recomputes a single island

// A village qualifies only if the objects of the vertical slice really stand there.
function villageCard(S, g) {
  if (g.dead || !g.home || !g.houses?.length) return null;
  const home = g.home;
  const standing = g.builds.filter(b => b.state !== 'ruin' && dist(b, home) < NEAR * 2);
  const has = Object.fromEntries(KEY.map(k => [k, standing.some(b => b.kind === k)]));
  // How wide the close-up must be to hold the well, the smithy and the pier: a tight village scores higher.
  const spread = Math.round(Math.max(0, ...KEY.map(k => Math.min(1e9, ...standing.filter(b => b.kind === k).map(b => dist(b, home))))));
  const boats = (g.fishingBoats || []).length;
  const fields = g.fields.filter(f => dist(f, home) < NEAR * 2).length;
  const adults = g.members.map(id => S._a.get(id)).filter(a => a && a.age >= 16).length;
  const houses = g.houses.filter(h => !h.ruined).length;
  const ok = KEY.every(k => has[k]) && boats > 0 && fields >= 4 && adults >= 20;
  const kinds = new Set(standing.map(b => b.kind)).size;
  return { g, ok, has, boats, fields, adults, houses, kinds, spread, score: Math.min(adults, 60) + 2 * Math.min(fields, 20) + 3 * kinds + 4 * Math.min(boats, 3) - Math.max(0, spread - NEAR) };
}

// People inside the close-up at a given minute; those on the way count three times, those at the well, at the gate, on a
// visit or playing (Ж3) twice, a smith at the forge adds a bonus.
function nearest(g, kind) {
  let best = null;
  for (const b of g.builds) if (b.kind === kind && b.state !== 'ruin' && (!best || dist(b, g.home) < dist(best, g.home))) best = b;
  return best;
}
function frameOf(g) {
  const pts = [g.home, ...KEY.map(k => nearest(g, k)).filter(Boolean)];
  const c = { x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length };
  return { centre: c, radius: Math.max(NEAR, ...pts.map(p => dist(p, c) + 10)) };
}
function crowd(S, g, plans, minute) {
  const pos = { x: 0, y: 0 }, smithy = nearest(g, 'smithy'), wellB = nearest(g, 'well'), F = frameOf(g), members = new Set(g.members);
  let here = 0, walking = 0, forge = 0, well = 0, kids = 0, life = 0;
  for (const [id, plan] of plans) {
    // grown-ups by their id, children (Ж3) by their parents
    const a = typeof id === 'string' ? null : S._a.get(id);
    if (a ? a.group !== g.id : !plan.kid || !(members.has(plan.kid.mother) || members.has(plan.kid.father))) continue;
    SIM.routinePosition(plan, minute, pos);
    if (dist(pos, F.centre) > F.radius) continue;
    const doing = SIM.routineDoing(plan, minute);
    if (doing === 'carried') continue; // a baby in its mother's arms is not one more person in the frame
    here++;
    if (!a) kids++;
    if (doing === 'walk') walking++;
    else if (!['home', 'work', 'yard', 'beside'].includes(doing)) life++; // at the well, at the gate, playing, visiting
    if (smithy && plan.kind === 'craft' && dist(pos, smithy) < 12) forge++;
    if (wellB && dist(pos, wellB) < 10) well++;
  }
  return { here, walking, kids, life, forge, well, score: here + 3 * walking + 2 * life + 6 * Math.min(forge, 1) + 2 * Math.min(well, 3) };
}

function islandCard(S) {
  const live = S.groups.filter(g => !g.dead && g.home);
  const kinds = new Set(live.flatMap(g => g.builds.filter(b => b.state !== 'ruin').map(b => b.kind)));
  const forts = live.filter(g => { const f = SIM.fortView(S, g); return f && (f.castle || f.hillfort); }).length;
  const forest = S.forest.filter(s => s >= SIM.FOREST_STAGE.young).length;
  const land = [...S.ter].filter(t => t !== 's').length;
  return { villages: live.length, kinds: kinds.size, forts, forest: Math.round(100 * forest / land), bridges: live.reduce((n, g) => n + g.builds.filter(b => b.kind === 'bridge' && b.state !== 'ruin').length, 0) };
}

export function runIsland(i) {
  const seed = ONLY || 5000 + (i + OFF) * 7919, S = SIM.newWorld(seed, {});
  // Late summer and early autumn: ripe fields and long light. The day window is the same for every climate.
  const from = YEAR * 360 + 225, to = YEAR * 360 + 285;
  while (S.tick < from) SIM.step(S);
  const cards = S.groups.map(g => villageCard(S, g)).filter(c => c && c.ok).sort((a, b) => b.score - a.score);
  const island = islandCard(S);
  if (!cards.length) return { seed, model: SIM.MODEL.v, island, village: null };
  const best = cards[0], g = best.g;
  let pick = null;
  while (S.tick < to) {
    if (S.weather?.kind === 'clear' && !S.groups.some(x => x.raided > S.tick - 30 && x.id === g.id)) {
      const { plans } = SIM.prepareDay(S);
      let day = null;
      for (let m = 7 * 60; m <= 18 * 60; m += 15) {
        const c = crowd(S, g, plans, m);
        if ((!pick || c.score > pick.crowd.score) && (!day || c.score > day.crowd.score)) day = { tick: S.tick, minute: m, crowd: c };
      }
      if (day) pick = { ...day, snap: SAVE ? SIM.serialize(S) : null };
    }
    SIM.step(S);
  }
  if (!pick) return { seed, model: SIM.MODEL.v, island, village: null };
  const out = {
    seed, model: SIM.MODEL.v, island,
    village: { id: g.id, name: g.name, home: { x: Math.round(g.home.x), y: Math.round(g.home.y) }, spread: best.spread, adults: best.adults, houses: best.houses, fields: best.fields, boats: best.boats, kinds: best.kinds, score: best.score },
    moment: { tick: pick.tick, year: Math.floor(pick.tick / 360), day: pick.tick % 360, minute: pick.minute, clock: clock(pick.minute), crowd: pick.crowd }
  };
  if (SAVE) {
    const W = SIM.restore(pick.snap);
    SIM.advanceMinutes(W, pick.minute);
    const view = SIM.seaFishingView(W, g.id), wg = W._g.get(g.id);
    out.moment.season = SEASON[SIM.seasonOf(W.tick, W.climate)];
    const F = frameOf(wg);
    out.camera = { centre: { x: Math.round(F.centre.x), y: Math.round(F.centre.y) }, radius: Math.round(F.radius), home: out.village.home, water: view?.launch ? { x: Math.round(view.launch.x), y: Math.round(view.launch.y) } : null,
      well: pos(wg, 'well'), smithy: pos(wg, 'smithy'), pier: pos(wg, 'pier') };
    mkdirSync(SAVE, { recursive: true });
    writeFileSync(join(SAVE, `frame-${seed}.json`), SIM.serialize(W));
  }
  return out;
}
function pos(g, kind) { const b = nearest(g, kind); return b ? { x: Math.round(b.x), y: Math.round(b.y) } : null; }

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const rows = [];
  await runIslands(import.meta.url, runIsland, ONLY ? 1 : ISLANDS, YEAR, r => {
    rows.push(r);
    const v = r.village, m = r.moment;
    console.log(`сид ${r.seed}: ${v ? `«${v.name}» ${v.adults} взр., ${v.houses} дворов, полей ${v.fields}, лодок ${v.boats}, охват ${v.spread}; ${m.year} г., день ${m.day}, ${m.clock}: в кадре ${m.crowd.here} (детей ${m.crowd.kids}), идут ${m.crowd.walking}, заняты своим ${m.crowd.life}, у колодца ${m.crowd.well}, у горна ${m.crowd.forge}` : 'нет деревни у воды с колодцем, кузней и пристанью'}; остров: деревень ${r.island.villages}, замков и городищ ${r.island.forts}, лес ${r.island.forest} %, мостов ${r.island.bridges}`);
  });
  const best = rows.filter(r => r.village).sort((a, b) => (b.village.score + b.moment.crowd.score + 4 * b.island.forts + b.island.kinds + b.island.forest) - (a.village.score + a.moment.crowd.score + 4 * a.island.forts + a.island.kinds + a.island.forest))[0];
  console.log(best ? `\nЛучший кадр: ${JSON.stringify(best)}` : '\nПодходящего кадра нет');
}
