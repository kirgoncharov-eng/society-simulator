// КМ1.0: a scenario for the throwaway «Mill for three» prototype, taken from a real world.
// Usage: node tools/mill-scenario.mjs [seed] [year]   → proto/mill/scenario.js
// Without arguments it searches the audit seeds (5000 + i·7919) and years 10–30 for three settled villages
// near each other and near the river, none with a mill yet. The world is only read: names, households,
// stores, trust between people, terrain, relief and the river come from it; the deal rules live in the page.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const N = 50, CS = 20, DAY = 360;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function villages(S) {
  return [...S._g.values()].filter(g => g.home && !g.mill && g.members.length >= 5)
    .map(g => ({ g, x: g.cx, y: g.cy }));
}
function riverCells(S) {
  const out = [];
  for (let c = 0; c < N * N; c++) if (S.ter[c] === 'w') out.push({ c, x: (c % N) * CS + CS / 2, y: Math.floor(c / N) * CS + CS / 2 });
  return out;
}
function bestTriple(S) {
  const V = villages(S), R = riverCells(S);
  if (V.length < 3 || !R.length) return null;
  let best = null;
  for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) for (let k = j + 1; k < V.length; k++) {
    const t = [V[i], V[j], V[k]];
    const span = Math.max(dist(t[0], t[1]), dist(t[0], t[2]), dist(t[1], t[2]));
    if (span > 380) continue;
    const c = { x: (t[0].x + t[1].x + t[2].x) / 3, y: (t[0].y + t[1].y + t[2].y) / 3 };
    const dr = Math.min(...R.map(r => dist(r, c)));
    if (dr > 220) continue;
    const pop = t.reduce((s, v) => s + v.g.members.length, 0);
    const score = pop - span / 20 - dr / 20;
    if (!best || score > best.score) best = { t, score, c };
  }
  return best;
}

function search() {
  for (let i = 0; i < 12; i++) {
    const seed = 5000 + i * 7919, S = SIM.newWorld(seed, {});
    for (let y = 1; y <= 30; y++) {
      for (let d = 0; d < DAY; d++) SIM.step(S);
      if (y < 10 || y % 2) continue;
      const b = bestTriple(S);
      if (b && b.t.every(v => v.g.members.length >= 6)) return { seed, year: y, S, b };
    }
  }
  throw new Error('no world with three villages by a river');
}

function households(S, g) {
  const mem = g.members.map(id => S._a.get(id)).filter(Boolean), seen = new Set(), out = [];
  const byAge = mem.slice().sort((a, b) => b.age - a.age);
  for (const a of byAge) {
    if (seen.has(a.id)) continue;
    const sp = a.spouse && S._a.get(a.spouse);
    const head = sp && sp.group === g.id && sp.sex === 'm' && a.sex === 'f' ? sp : a;
    const core = [head, head.spouse && S._a.get(head.spouse)].filter(x => x && x.group === g.id);
    const grown = mem.filter(m => !m.spouse && !core.includes(m) && core.some(p => m.mother === p.id || m.father === p.id));
    const all = [...core, ...grown];
    if (core.length === 1 && !grown.length && mem.some(m => !seen.has(m.id) && m !== head && (head.mother === m.id || head.father === m.id))) continue; // lives with parents
    for (const m of all) seen.add(m.id);
    const kids = (S.kids || []).filter(k => core.some(p => p.id === k.mo || p.id === k.fa)).length;
    out.push({ head, all, kids });
  }
  return out;
}
const BOND_RU = { friend: 'друг', sworn: 'побратим', love: 'любовь', rival: 'соперник', enemy: 'враг', debt: 'обязан', mentor: 'наставник', pupil: 'ученик' };
const bondOf = (a, b) => { const x = (a.bonds || {})[b.id]; return x ? { kind: x[0], ru: BOND_RU[x[0]] || x[0], why: x[3] || '' } : null; };
const JOB = { fish: 'рыбак', gather: 'собиратель', wood: 'лесоруб', water: 'водонос', farm: 'пахарь', herd: 'пастух', trade: 'торговец', lead: 'глава', build: 'плотник', smeltIron: 'кузнец', firePots: 'гончар', boilSalt: 'солевар' };

function extract({ seed, year, S, b }) {
  const trio = b.t.map(v => v.g);
  const R = riverCells(S);
  // the hero: a married adult 20–35 from the village nearest the river, not its leader
  const near = trio.slice().sort((p, q) => Math.min(...R.map(r => Math.hypot(r.x - p.cx, r.y - p.cy))) - Math.min(...R.map(r => Math.hypot(r.x - q.cx, r.y - q.cy))))[0];
  const cands = near.members.map(id => S._a.get(id)).filter(a => a && a.id !== near.leader && a.age >= 20 && a.age < 36);
  const hero = cands.find(a => a.spouse && a.sex === 'm') || cands.find(a => a.spouse) || cands[0];
  if (!hero) throw new Error('no hero');
  const person = a => ({ id: a.id, name: a.name, sex: a.sex, age: Math.floor(a.age), job: JOB[a.job] || 'работник', wealth: +(a.wealth || 0).toFixed(1),
    ambition: +(a.ambition || 0).toFixed(2), coop: +(a.coop || 0).toFixed(2), norm: +(a.norm || 0).toFixed(2),
    trustHero: +((a.trust || {})[hero.id] || 0).toFixed(2), heroTrust: +((hero.trust || {})[a.id] || 0).toFixed(2),
    kin: a.id === hero.id ? 'self' : a.id === hero.spouse ? 'spouse' : a.id === hero.mother || a.id === hero.father ? 'parent' : (hero.mother && a.mother === hero.mother) || (hero.father && a.father === hero.father) ? 'sibling' : a.mother === hero.id || a.father === hero.id ? 'child' : null,
    bond: bondOf(hero, a), bondBack: bondOf(a, hero) });
  const vill = trio.map(g => {
    const hs = households(S, g).map(h => ({ ...person(h.head), adults: h.all.length, kids: h.kids, members: h.all.map(m => m.name), heroHome: h.all.includes(hero) }));
    const L = S._a.get(g.leader);
    let forest = 0, shore = 0;
    for (let c = 0; c < N * N; c++) { const x = (c % N) * CS + 10, y = Math.floor(c / N) * CS + 10; if (Math.hypot(x - g.cx, y - g.cy) < 160) { if (S.ter[c] === 'f') forest++; if (S.ter[c] === 'b') shore++; } }
    return { id: g.id, name: g.name, gov: g.gov, hue: g.hue, x: Math.round(g.cx), y: Math.round(g.cy), people: g.members.length,
      leader: L ? L.name : null, leaderId: g.leader, wood: Math.round(g.wood || 0), grain: Math.round(g.grain || 0), fields: (g.fields || []).length,
      forest, shore, households: hs };
  });
  // three sites by the river between the villages: low by the water, middle, high
  const c0 = b.c, land = [];
  for (let c = 0; c < N * N; c++) {
    const t = S.ter[c]; if (t === 's' || t === 'w' || t === 'b' || t === 'm') continue;
    const x = (c % N) * CS + 10, y = Math.floor(c / N) * CS + 10;
    const dw = Math.min(...R.map(r => Math.hypot(r.x - x, r.y - y)));
    if (dw > 70 || Math.hypot(x - c0.x, y - c0.y) > 260) continue;
    land.push({ c, x, y, relief: S.relief[c], dw: Math.round(dw), ter: t });
  }
  land.sort((p, q) => p.relief - q.relief);
  if (land.length < 3) throw new Error('no sites');
  const pickApart = (arr, used) => arr.find(s => used.every(u => Math.hypot(u.x - s.x, u.y - s.y) > 80)) || arr[0];
  const low = land[0], high = pickApart(land.slice().reverse(), [low]);
  const mid = pickApart(land.slice(Math.floor(land.length / 2)), [low, high]);
  const floodMark = Math.round((low.relief + mid.relief) / 2);
  const owner = s => vill.slice().sort((p, q) => Math.hypot(p.x - s.x, p.y - s.y) - Math.hypot(q.x - s.x, q.y - s.y))[0].id;
  const sites = [['low', 'У воды', low], ['mid', 'На уступе', mid], ['high', 'На взгорке', high]].map(([key, label, s]) => ({ key, label, x: s.x, y: s.y, relief: s.relief, dw: s.dw, ter: s.ter, owner: owner(s) }));
  return { seed, year, model: SIM.MODEL.v, island: { ter: S.ter, relief: S.relief, N, CS }, hero: { ...person(hero), village: hero.group }, villages: vill, sites, floodMark };
}

const [argSeed, argYear] = process.argv.slice(2).map(Number);
let found;
if (argSeed) {
  const S = SIM.newWorld(argSeed, {}); for (let d = 0; d < DAY * (argYear || 16); d++) SIM.step(S);
  const b = bestTriple(S); if (!b) throw new Error('no three villages by a river in this world');
  found = { seed: argSeed, year: argYear || 16, S, b };
} else found = search();
const sc = extract(found);
writeFileSync(new URL('../proto/mill/scenario.js', import.meta.url), `// Generated by tools/mill-scenario.mjs from world ${sc.seed}, year ${sc.year}, model ${sc.model}. Do not edit by hand.\nwindow.SCENARIO = ${JSON.stringify(sc)};\n`);
console.log(`world ${sc.seed}, year ${sc.year}: ${sc.villages.map(v => `${v.name} (${v.people}, дворов ${v.households.length})`).join(', ')}; hero ${sc.hero.name}, ${sc.hero.age}; sites ${sc.sites.map(s => `${s.label} ${s.relief}`).join(', ')}; flood mark ${sc.floodMark}`);
