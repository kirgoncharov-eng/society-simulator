/* Ф6: occupied ground has a different future from a woodland harvest. */
function settlementForestBlocked(S, g, c) {
  return S.forest[c] >= FOREST.stumps &&
    (!!S.groves?.[c] || forestClosed(S, c, g) || !!(S.own?.[c] && S.own[c] !== g.id));
}

// the cells the street or the yards really take: two-fifths of the cell and more (sampled 5 × 5). A street six steps
// wide only passes through a forest cell as a woodland way; a yard clears its ground. Clearing every cell a contour
// touched took a sixth of the land of seed 5000 by year 60 and undid the regrowth of Ф5 (m73).
const SETTLE_COVER = 0.4;
function settlementForestCells(rects) {
  const out = new Set();
  for (const c of new Set(rects.flatMap(fpCells))) {
    const x0 = (c % N) * CS, y0 = Math.floor(c / N) * CS;
    let n = 0;
    for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) {
      const px = x0 + (i + 0.5) * CS / 5, py = y0 + (j + 0.5) * CS / 5;
      if (rects.some(R => { const dx = px - R.x, dy = py - R.y; return Math.abs(dx * R.u0 + dy * R.u1) <= R.w && Math.abs(-dx * R.u1 + dy * R.u0) <= R.d; })) n++;
    }
    if (n >= SETTLE_COVER * 25) out.add(c);
  }
  return out;
}

function settlementSiteClearing(S, g, site) {
  if (!site.fell && !['house', 'repair', 'rebuild', 'extend', 'yardOut'].includes(site.kind)) return [];
  const rects = siteContours(S, g, site) || [];
  if (site.kind === 'house') rects.push(houseYard({ ...site, kind: site.hk || 'house' }));
  return [...settlementForestCells(rects)].filter(c => S.forest[c] >= FOREST.stumps && !S.occ[c]);
}

function houseForestBlocked(S, g, p, hk) {
  return settlementSiteClearing(S, g, { ...p, kind: 'house', hk }).some(c => settlementForestBlocked(S, g, c));
}

function clearSettlementForest(S, g, cells, why, point, cause) {
  const cleared = [];
  let wood = 0, fuel = 0, felled = 0, terrain;
  for (const c of cells) {
    const stage = S.forest[c];
    if (stage < FOREST.stumps || S.occ[c] || settlementForestBlocked(S, g, c) || !'gfmr'.includes(S.ter[c])) continue;
    const stock = S.wood[c], branches = S.forestBranches[c];
    if (stage === FOREST.mature) wood += stock * 0.6;
    if (stage >= FOREST.young) felled++;
    fuel += branches + (stage === FOREST.scrub || stage === FOREST.young ? stock * 0.6 : 0);
    forestLand(S, c, FOREST.open);
    if (S.ter[c] === 'f') (terrain ||= S.ter.split(''))[c] = 'g';
    cleared.push(c);
  }
  if (!cleared.length) return;
  if (terrain) { S.ter = terrain.join(''); S.navV++; }
  g.wood = (g.wood || 0) + wood;
  g.fuel = (g.fuel || 0) + fuel;
  S.stats.settlementCleared = (S.stats.settlementCleared || 0) + cleared.length;
  const ev = log(S, 'forest', `«${g.name}» расчищает место под ${why}`, point.x, point.y, g.hue, {
    why: sent([wood > 0 ? 'годные стволы оставили на стройку' : '', fuel > 0 ? 'ветки и тонкое дерево собрали на дрова' : '', 'на расчищенной земле убрали пни и корни']),
    gs: [g.id], causes: cause ? [cause] : undefined
  });
  const id = cite(S, ev.id);
  for (const c of cleared) S.forestCuts[c] = id;
  if (felled) {
    S.stats.forestFelled = (S.stats.forestFelled || 0) + felled;
    S.lastForestCut = g.forestCut = id;
    g.forestCutTick = S.tick;
  }
}
