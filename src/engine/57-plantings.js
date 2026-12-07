/* ---------- Л4: plantings — coppice, orchards, hedges and memorial trees ---------- */
// When the old forest is gone (Л1), a careful village does what woodland people did for centuries (Rackham 1976): it
// takes scrub and young wood near home as coppice, fences it from the goats and cuts it in turn; the stools sprout again
// and give firewood and poles for ever, without felling a forest. A wealthy yard in a quiet village plants an orchard that
// bears after some eight years and grows old in fifty; in war the enemy may cut it down, which is not forgotten. Where land
// is private, fields get hedges that shelter the crop and give brushwood. A tree is planted on a ruler's mound, by a
// burial ground, by a shrine. A managed cell is taken by its village (S.occ), so the forest's own growth (Л1) and other
// woodcutters leave it alone.
const COPPICE_GROW = 0.45, COPPICE_CUT = 30, COPPICE_MAX = 40, ORCHARD_BEARS = 8, ORCHARD_LIFE = 50, HEDGE_GROWN = 7;
function plantStats(S) { return S.stats.plant || (S.stats.plant = { coppiceCells: 0, coppiceCuts: 0, coppiceFuel: 0, orchards: 0, orchardHarvest: 0, orchardsCut: 0, orchardsOld: 0, hedges: 0, hedgeFuel: 0, trees: 0 }); }
const plotXY = c => ({ x: (c % N) * CS + 10, y: Math.floor(c / N) * CS + 10 });
function freePlantCell(S, g, c) { return !S.occ[c] && !(S.own && S.own[c] && S.own[c] !== g.id) && !(S.groves && S.groves[c]) && !townKeepsOut(S, cellCenter(c)); } // Ж4
// once a year: what each village plants
function plantingsYear(S, g) {
  if (!g.home || g.dead) return;
  const P = plantStats(S), mem = g.members.map(id => S._a.get(id)).filter(Boolean), n = mem.length;
  // coppice: where mature wood near home has run low; a village with a strong community (assembly, elders, a common
  // ban) starts while some old wood still stands, others only after a hard winter without firewood
  const mature = matureNear(S, g, 170), strong = g.gov === 'assembly' || elders(S, g) > 0.4 || (g.forestBan && g.forestBan.kind === 'common');
  const want = Math.ceil((g.hearths || 0) * 2.5), have = (g.coppice || []).length;
  if (have < want && ((strong && mature <= 12) || (g.coldRun || 0) >= 6)) {
    const cand = [];
    for (let c = 0; c < S.forest.length; c++) {
      const st = S.forest[c]; if (st < FOREST.stumps || st === FOREST.mature || !freePlantCell(S, g, c)) continue;
      const { x, y } = plotXY(c), d = Math.hypot(x - g.home.x, y - g.home.y); if (d < 40 || d > 170 || !reach(S, g.home.x, g.home.y, x, y)) continue;
      cand.push([c, d]);
    }
    cand.sort((a, b) => a[1] - b[1]);
    const take = cand.slice(0, Math.min(want - have, 6));
    if (take.length) {
      g.coppice ||= [];
      for (const [c] of take) { S.occ[c] = g.id; if (S.own) S.own[c] = g.id; g.coppice.push({ c, t: S.tick, cut: S.tick }); if (S.forest[c] < FOREST.scrub) { S.forest[c] = FOREST.scrub; S.wood[c] = Math.max(S.wood[c], 1); } }
      P.coppiceCells += take.length;
      if (!have) note(S, 'forest', `«${g.name}» огораживает порослевую рощу: ${take.length} ${pl(take.length, 'участок', 'участка', 'участков')} у деревни`, g.home.x, g.home.y, g.hue, { why: sent([`старого леса рядом осталось ${mature} ${pl(mature, 'участок', 'участка', 'участков')}`, (g.coldRun || 0) >= 6 ? 'зиму сидели без дров' : 'старики решили беречь то, что растёт', 'пни дают побеги; их будут срезать по очереди, раз в несколько лет']), gs: [g.id], causes: g.forestBan && g.forestBan.ev ? [g.forestBan.ev] : undefined });
    }
  }
  // orchards: a wealthy household of a quiet village with fields plants one near the yard
  if ((g.threat || 0) < 0.3 && g.fields.length >= 3 && n >= 8) {
    const fam = familiesOf(S, g), mid = midWealth(fam), orch = g.orchards || (g.orchards = []);
    for (const [k, ms] of fam) {
      const H = S._a.get(k); if (!H || orch.some(o => o.owner === H.id) || hhWealth(ms) < mid * 1.2 || rnd(S) > 0.15) continue;
      const h = livingHouses(g).find(x => x.owner === H.id); if (!h) continue;
      let best = null, bd = 1e9; const hc = cellAt(h.x, h.y), hi = hc % N, hj = Math.floor(hc / N);
      for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) { const i = hi + di, j = hj + dj; if (i < 0 || j < 0 || i >= N || j >= N) continue; const c = j * N + i; if (!'gr'.includes(S.ter[c]) || !freePlantCell(S, g, c) || S.forest[c] !== FOREST.open) continue; const q = plotXY(c), d = Math.hypot(q.x - h.x, q.y - h.y); if (d < 18 || g.houses.some(o => dist(o, q) < 14)) continue; if (d < bd) { bd = d; best = c; } }
      if (best === null) continue;
      S.occ[best] = g.id; if (S.own) S.own[best] = g.id;
      const q = plotXY(best); orch.push({ c: best, x: q.x, y: q.y, owner: H.id, ownerName: H.name, planted: S.tick }); P.orchards++;
      bio(S, H, 'build', 'Сажает у двора сад: яблони и груши дадут плоды лет через восемь');
    }
    // the harvest, and orchards grown old
    for (let i = orch.length - 1; i >= 0; i--) {
      const o = orch[i], age = (S.tick - o.planted) / 360;
      if (age > ORCHARD_LIFE) { P.orchardsOld++; S.occ[o.c] = 0; orch.splice(i, 1); continue; }
      if (age < ORCHARD_BEARS) continue;
      let ow = S._a.get(o.owner);
      if (!ow || ow.group !== g.id) { const heir = mem.filter(m => m.father === o.owner || m.mother === o.owner || m.spouse === o.owner).sort((a, b) => b.age - a.age)[0]; if (heir) { o.owner = heir.id; o.ownerName = heir.name; ow = heir; } }
      if (ow && ow.group === g.id) ow.wealth += 2.5; g.treasury += 1; P.orchardHarvest++;
    }
  }
}
// once a month: coppice grows; when firewood runs low, a ready coppice is cut; mature hedges give brushwood
function plantingsMonth(S, g) {
  if (!g.coppice) return;
  const P = plantStats(S);
  if (g.dead || !g.home) { for (const k of g.coppice) S.occ[k.c] = 0; g.coppice = null; return; }
  const low = (g.fuel || 0) < (g.hearths || 0) * 20;
  for (const k of g.coppice) {
    const c = k.c; S.wood[c] = Math.min(COPPICE_MAX, (S.wood[c] || 0) + COPPICE_GROW);
    S.forest[c] = S.wood[c] >= 12 ? FOREST.young : FOREST.scrub;
    if (low && S.wood[c] >= COPPICE_CUT) {
      const take = S.wood[c] * 0.9; S.wood[c] -= take; S.forest[c] = FOREST.scrub; k.cut = S.tick;
      g.fuel = (g.fuel || 0) + take * 0.8; g.wood = (g.wood || 0) + take * 0.2;
      P.coppiceCuts++; P.coppiceFuel += take * 0.8;
    }
  }
}
// once a year after the harvest: hedges are planted along private fields and, grown, sheltering and lopped for brushwood
function hedgesYear(S, g) {
  if (!g.home || g.dead) return;
  const P = plantStats(S);
  for (const f of g.fields) {
    if (!f.hedge && f.owner && (g.land === 'private' || f.assart) && rnd(S) < 0.08) { f.hedge = S.tick; P.hedges++; }
    if (f.hedge && S.tick - f.hedge > HEDGE_GROWN * 360) { g.fuel = (g.fuel || 0) + 1.5; P.hedgeFuel += 1.5; }
  }
}
// a hedge grown shelters the crop (from the farm work)
const hedgeShelter = (S, f) => f && f.hedge && S.tick - f.hedge > HEDGE_GROWN * 360 ? 1.05 : 1;
// war: the winners may cut down an orchard of the beaten village (from battle)
function orchardsCut(S, A, B, ev) {
  const orch = B.orchards || []; if (!orch.length || rnd(S) > 0.35) return;
  const o = orch.splice(Math.floor(rnd(S) * orch.length), 1)[0]; S.occ[o.c] = 0; plantStats(S).orchardsCut++;
  const k = key(A.id, B.id); S.hostility[k] = clamp((S.hostility[k] || 0) + 0.2, 0, 1.5);
  const ow = S._a.get(o.owner);
  const cev = note(S, 'battle', `Воины «${A.name}» вырубают сад ${ow ? nameCase(ow, 'genitive') : o.ownerName ? `${o.ownerName}` : ''} в «${B.name}»`, o.x, o.y, A.hue, { why: sent(['сад растили годами', 'такого не прощают']), gs: [A.id, B.id], causes: ev ? [ev] : undefined }).id;
  if (ow) { bio(S, ow, 'battle', `Враги из «${A.name}» вырубают ${fem(ow, 'его', 'её')} сад`, cev); const L = S._a.get(A.leader); if (L) bond(S, ow, L, 'enemy', 'вырубил мой сад', 0.6, false, cev); }
}
// a tree on a ruler's mound, by a burial ground, by a shrine (data for the map)
function plantTree(S, where, x, y) { (S.trees || (S.trees = [])).push({ x, y, t: S.tick, where }); plantStats(S).trees++; if (S.trees.length > 400) S.trees.shift(); }
// for the observer
function plantingsView(S, g) {
  if (!g) return null;
  return { coppice: (g.coppice || []).map(k => ({ ...plotXY(k.c), stock: Math.round(S.wood[k.c] || 0), cut: k.cut, since: k.t })), orchards: (g.orchards || []).map(o => ({ x: o.x, y: o.y, owner: o.ownerName, planted: o.planted, bears: S.tick - o.planted >= ORCHARD_BEARS * 360 })), hedges: g.fields.filter(f => f.hedge).length };
}
