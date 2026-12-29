// Ф7 acceptance check: a palisade is a closed ring round the dwellings, entered only through its gates.
// On a seed where a threatened village rings its yards (default: 12919, «Орден Туар»), for the ring while it is being
// built and once it stands:
// 1. while it is building, the way in round its unfinished side is open and the wall does not count in defence;
// 2. once it stands, a walk from outside to every yard inside, from all sides, crosses the ring only at a gate;
// 3. every road that crosses the ring crosses it at a gate;
// 4. the yards, fields and buildings of the village, and the homes of the neighbours, are reached on dry ground.
// Usage: node tools/f7-check.mjs [seed=12919] [--village=NAME] [--save=PATH-PREFIX] (save writes the worlds at both stages)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const flag = n => process.argv.find(a => a.startsWith(`--${n}=`))?.split('=').slice(1).join('=');
const SEED = +(process.argv.slice(2).find(a => /^\d+$/.test(a)) || 12919), NAME = flag('village'), SAVE = flag('save');
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function segDist(p, a, b) { const dx = b.x - a.x, dy = b.y - a.y, u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p.x - a.x - dx * u, p.y - a.y - dy * u); }
function cross(a, b, c, d) {
  const x = b.x - a.x, y = b.y - a.y, u = d.x - c.x, v = d.y - c.y, den = x * v - y * u;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c.x - a.x) * v - (c.y - a.y) * u) / den, q = ((c.x - a.x) * y - (c.y - a.y) * x) / den;
  return t >= 0 && t <= 1 && q >= 0 && q <= 1 ? { x: a.x + x * t, y: a.y + y * t } : null;
}
function inside(poly, p) {
  let r = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) r = !r; }
  return r;
}
// where a walk crosses the outline of the ring
const crossings = (poly, pts) => pts.slice(1).flatMap((p, i) => poly.map((a, k) => cross(pts[i], p, a, poly[(k + 1) % poly.length])).filter(Boolean));
// points outside the ring, all round it
function around(S, poly, home) {
  const out = [];
  for (let k = 0; k < 12; k++) {
    const ang = k * Math.PI / 6;
    for (let r = 20; r < 260; r += 8) {
      const p = { x: home.x + Math.cos(ang) * r, y: home.y + Math.sin(ang) * r };
      if (p.x < 10 || p.y < 10 || p.x > 990 || p.y > 990) break;
      const t = S.ter[Math.floor(p.y / 20) * 50 + Math.floor(p.x / 20)];
      if (!inside(poly, p) && poly.every((a, i) => segDist(p, a, poly[(i + 1) % poly.length]) > 14) && t && t !== 's' && t !== 'w') { out.push(p); break; }
    }
  }
  return out;
}

const S = SIM.newWorld(SEED, {});
let g = null, site = null;
for (let d = 0; d < 360 * 80 && !site; d++) {
  SIM.step(S);
  g = S.groups.find(o => o.site?.kind === 'palisade' && o.site.layout?.ring && (!NAME || o.name === NAME));
  if (g) site = g.site;
}
assert.ok(site, `seed ${SEED}: no village rings its yards in 80 years`);
const year = Math.floor(S.tick / 360);
console.log(`seed ${SEED}, year ${year}: «${g.name}» (${g.members.length} people, ${g.houses.length} yards) begins a ring against «${site.layout.threatName}»: ${site.layout.segments.length} stretches, ${site.layout.gates.length} gates, ${site.layout.posts} posts, ${site.wood} timber, ${site.need} days of work`);
const poly = site.layout.outline, gates = site.layout.gates;
const tracksThen = S.trails.map(t => ({ ...t }));
const roadsThen = S.trails.filter(t => !t.trace && t.level === 'road').flatMap(t => crossings(poly, t.pts));
assert.ok(poly && poly.length >= 3 && gates.length >= 1, 'the ring has an outline and a gate');
const yards = g.houses.filter(h => !h.ruined && inside(poly, h.entrance || h));
assert.ok(yards.length >= 1, 'the ring has yards inside');
assert.ok(g.houses.filter(h => !h.ruined).every(h => inside(poly, h) || dist(h, g.home) > 30), 'the dwellings by the middle of the village are inside');

// 1. while building: open round the unfinished side, no defence from it
SIM.step(S); SIM.step(S);
const outside = around(S, poly, g.home);
assert.ok(outside.length >= 6, 'there is ground all round the ring');
let open = 0;
for (const p of outside) for (const h of yards.slice(0, 3)) {
  const pts = SIM.walkPoints(S, p, h.entrance || h); if (!pts) continue;
  if (crossings(poly, pts).some(c => !gates.some(q => dist(q, c) < q.width / 2 + 3))) open++;
}
assert.ok(open > 0, 'while the ring is building, people walk in past its unfinished posts');
assert.ok(!(g.fortifications || []).some(w => w.ring), 'the ring is not standing yet');
console.log(`building: ${open} walks from outside go in where there are no posts yet; the ring does not count in defence`);
if (SAVE) writeFileSync(`${SAVE}-building.json`, SIM.serialize(S));

// 2. standing: in only through the gates
let k = 0;
while (!(g.fortifications || []).some(w => w.ring) && k++ < 400) SIM.step(S);
const wall = (g.fortifications || []).find(w => w.ring);
assert.ok(wall, `the ring stands within 400 days (${g.site ? g.site.kind + ' ' + Math.round(g.site.prog) + '/' + g.site.need : 'no site'})`);
const evWall = S.events.find(e => e.t === S.tick && /обносит дворы частоколом/.test(e.text)) || S.events.find(e => /обносит дворы частоколом/.test(e.text));
console.log(`day ${S.tick}: ${evWall ? evWall.text + ' — ' + evWall.why : '(no event)'}`);
let walks = 0, through = 0;
for (const p of around(S, poly, g.home)) for (const h of g.houses.filter(h => !h.ruined && inside(poly, h.entrance || h))) {
  const pts = SIM.walkPoints(S, p, h.entrance || h);
  assert.ok(pts, `a yard inside is reached from (${Math.round(p.x)}, ${Math.round(p.y)})`);
  const cs = crossings(poly, pts);
  for (const c of cs) assert.ok(wall.gates.some(q => dist(q, c) < q.width / 2 + 3), `a walk from (${Math.round(p.x)}, ${Math.round(p.y)}) crosses the ring at (${Math.round(c.x)}, ${Math.round(c.y)}), not at a gate`);
  walks++; if (cs.length) through++;
}
assert.ok(walks >= 6 && through >= 1, 'walks from all round reach the yards through the gates');
console.log(`standing: ${walks} walks from all round reach the yards; every one that crosses the ring goes through a gate`);
// 3. roads cross at the gates: the roads as they were when the ring was laid out, and as they run now it stands
const roadCrossings = trails => trails.filter(t => !t.trace && t.level === 'road').flatMap(t => crossings(poly, t.pts));
for (const [when, list] of [['laid out', roadsThen], ['standing', roadCrossings(S.trails)]]) {
  // a trail is drawn on a grid of four steps, so where it runs along the fence to its gate the line may touch the posts one step early
  for (const c of list) assert.ok(wall.gates.some(q => dist(q, c) < q.width / 2 + 4), `a road crosses the ring at (${Math.round(c.x)}, ${Math.round(c.y)}) with no gate (${when})`);
  console.log(`roads (${when}): ${list.length} crossings of the ring, all at gates`);
  const tracks = (when === 'standing' ? S.trails : tracksThen).filter(t => !t.trace && t.level === 'track').flatMap(t => crossings(poly, t.pts));
  console.log(`  tracks (${when}): ${tracks.filter(c => wall.gates.some(q => dist(q, c) < q.width / 2 + 3)).length} of ${tracks.length} crossings at gates`);
}
// 4. dry ways
const dry = SIM.dryApproaches(S);
for (const h of g.houses.filter(h => !h.ruined)) assert.ok(dry(g.home, h.entrance || h), `the yard ${h.id} is reached on dry ground`);
for (const f of g.fields) assert.ok(dry(g.home, f), 'a field is reached on dry ground');
for (const o of S.groups.filter(o => o !== g && o.home && !o.dead && dist(o.home, g.home) < 300)) assert.ok(dry(g.home, o.home) || !dry(o.home, o.home), `the way to «${o.name}» is open`);
console.log(`dry: ${g.houses.filter(h => !h.ruined).length} yards, ${g.fields.length} fields and the neighbours are reached on dry ground`);
// the people who live there go in and out: a day later the village works as before
const before = g.members.length;
for (let i = 0; i < 30; i++) SIM.step(S);
assert.ok(g.members.length >= before - 3, 'the village lives on behind its ring');
if (SAVE) writeFileSync(`${SAVE}-standing.json`, SIM.serialize(S));
console.log('f7: ok');
