/* Forest stock is shared by timber and fuel. Only mature trees supply construction timber and seeds. */
const FOREST_STAGE = Object.freeze({ open: 0, meadow: 1, stumps: 2, scrub: 3, young: 4, mature: 5 });
const FOREST = FOREST_STAGE;
const FOREST_STOCK = [0, 0, 0, 7, 26, 60];
const FOREST_MONTHS = [0, 60, 60, 240, 456, 0];
const forestWord = ['открытая земля', 'луг', 'пни', 'кустарник', 'молодой лес', 'зрелый лес'];

function forestInit(S) {
  S.forest = Array.from(S.ter, (t, c) => t !== 'f' ? FOREST.open : S.wood[c] > 0 ? FOREST.mature : FOREST.stumps);
  S.forestAge = new Array(S.forest.length).fill(0);
  S.forestCuts = {};
}
function forestPlot(S, c) {
  if (!Number.isInteger(c) || c < 0 || c >= N * N) return null;
  return { stage: S.forest[c], stock: S.wood[c], months: S.forestAge[c], cut: S.forestCuts[c] };
}
function clearanceOf(S, c) {
  if (!Number.isInteger(c) || c < 0 || c >= N * N || S.occ[c] || !'gfmr'.includes(S.ter[c])) return null;
  const stage = S.forest[c];
  const stumps = stage === FOREST.stumps || stage >= FOREST.young;
  return { work: [40, 40, 55, 55, 80, 125][stage], stumps, days: [14, 14, 28, 25, 45, 70][stage] };
}
function forestLand(S, c, stage, stock = 0) {
  S.forest[c] = stage; S.forestAge[c] = 0; S.wood[c] = stock;
}
function abandonForestPlot(S, c) {
  if (c === null || c === undefined || S.occ[c] || !'gr'.includes(S.ter[c]) || S.forest[c] !== FOREST.open) return;
  forestLand(S, c, FOREST.meadow);
}
function cutWood(S, g, c, amount, fuel, reason) {
  const take = Math.min(S.wood[c], amount);
  S.wood[c] = Math.max(0, S.wood[c] - take);
  const stage = S.forest[c];
  if (take <= 0 || S.wood[c] > 0.25) return take;
  if (stage < FOREST.young) {
    forestLand(S, c, FOREST.scrub);
    return take;
  }
  forestLand(S, c, FOREST.stumps);
  S.ter = S.ter.slice(0, c) + 'g' + S.ter.slice(c + 1);
  S.navV++;
  const { x, y } = cellCenter(c);
  const ev = log(S, 'forest', `«${g.name}» вырубает участок леса`, x, y, g.hue, {
    why: sent([stage === FOREST.mature ? 'здесь стоял зрелый лес' : 'лес ещё был молод', reason || (fuel ? 'вырубили на дрова для очагов' : 'дерево пошло на стройку и ремесло'), 'на участке остались пни']), gs: [g.id]
  });
  S.forestCuts[c] = cite(S, ev.id);
  if (S.groves && S.groves[c]) groveCut(S, g, c, ev.id); // Л3: a grove felled
  S.lastForestCut = ev.id;
  g.forestCut = ev.id;
  g.forestCutTick = S.tick;
  S.stats.forestFelled = (S.stats.forestFelled || 0) + 1;
  return take;
}
function seedTreesNear(stage, c) {
  const x = c % N, y = Math.floor(c / N);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy || x + dx < 0 || x + dx >= N || y + dy < 0 || y + dy >= N) continue;
    if (stage[c + dx + dy * N] === FOREST.mature) return true;
  }
  return false;
}
function grazedForestCells(S) {
  const grazed = new Uint8Array(N * N);
  for (const g of S.groups) {
    if (!g.pasture || !grazingNeed(g)) continue;
    const c = cellAt(g.pasture.x, g.pasture.y), x = c % N, y = Math.floor(c / N), radius = Math.min(4, 1 + Math.floor(grazingNeed(g) / 3));
    for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
      if (dx * dx + dy * dy > radius * radius || x + dx < 0 || x + dx >= N || y + dy < 0 || y + dy >= N) continue;
      grazed[c + dx + dy * N] = 1;
    }
  }
  return grazed;
}
function forestMonth(S) {
  const prior = S.forest.slice(), grazed = grazedForestCells(S);
  let ter = null, mature = 0;
  for (let c = 0; c < prior.length; c++) {
    const stage = prior[c];
    if (stage === FOREST.open || S.occ[c]) continue;
    if (stage >= FOREST.scrub) {
      const growth = stage === FOREST.mature ? 0.035 : stage === FOREST.young ? 0.08 : grazed[c] ? 0.012 : 0.07;
      S.wood[c] = Math.min(FOREST_STOCK[stage], S.wood[c] + growth);
    }
    if (stage === FOREST.mature) { mature++; continue; }
    if (grazed[c] && (stage < FOREST.young || S.forestAge[c] < 120)) continue;
    if (stage === FOREST.scrub && !seedTreesNear(prior, c)) { S.forestAge[c] = 0; continue; }
    if (++S.forestAge[c] < FOREST_MONTHS[stage]) continue;
    const next = stage === FOREST.young ? FOREST.mature : stage === FOREST.scrub ? FOREST.young : FOREST.scrub;
    const stock = next === FOREST.mature ? Math.max(32, S.wood[c]) : next === FOREST.young ? Math.max(8, S.wood[c]) : 1;
    forestLand(S, c, next, stock);
    if (next === FOREST.young) (ter ||= S.ter.split(''))[c] = 'f';
    if (next === FOREST.mature) mature++;
  }
  if (ter) { S.ter = ter.join(''); S.navV++; }
  if (!mature && S.stats.forestFelled && S.stats.timberGone === undefined) {
    S.stats.timberGone = S.tick;
    const cause = S.lastForestCut;
    log(S, 'forest', 'На острове кончился строевой лес', S.isle.x, S.isle.y, 40, {
      why: 'Зрелые деревья вырублены. Кустарник даёт дрова, но стволов для домов, лодок и мостов больше нет. Молодого леса придётся ждать десятилетиями.',
      causes: cause ? [cause] : undefined
    });
  }
}
function forestTarget(S, g, fuel = false) {
  const key = fuel ? 'fuelCell' : 'woodCell', c = g[key];
  if (c == null) return null;
  if (!S.occ[c] && usable(S, c, g) && !forestClosed(S, c, g) && S.wood[c] > 0.25 && (fuel ? S.forest[c] >= FOREST.scrub : S.forest[c] === FOREST.mature)) return c; // Л3: bans and groves
  return g[key] = nearestForest(S, g.home, g, fuel);
}
