/* ---------- building kinds, geometry and maintenance (Б0–Б1) ---------- */
// Footprints are width along the street and depth into the yard.
const TIMBER_HOUSE = [['ground', 0.22], ['frame', 0.65], ['roof', 1]];
const TIMBER_SHED = [['ground', 0.25], ['frame', 0.72], ['roof', 1]];
const MEND_PHASES = [['clear', 0.3], ['frame', 0.8], ['roof', 1]];
const HOUSE_MEND = { max: 2, gain: 0.4, before: 5, grace: 3 };
const PUBLIC_MEND = { ...HOUSE_MEND, phases: MEND_PHASES };
const BUILD_KINDS = {
  hut: { fp: [7, 6], wood: 1, need: 30, life: 10, room: 3, word: 'землянка', phases: TIMBER_HOUSE, repair: HOUSE_MEND, owners: ['family'], place: ['road'] },
  house: { fp: [10, 10], wood: 6, need: 50, life: 35, room: 6, word: 'изба', phases: TIMBER_HOUSE, repair: HOUSE_MEND, owners: ['family'], place: ['road'] },
  long: { fp: [9, 18], wood: 9, need: 80, life: 35, room: 10, word: 'длинный дом', phases: TIMBER_HOUSE, repair: HOUSE_MEND, owners: ['family', 'lineage'], place: ['road'] },
  hall: { fp: [12, 24], wood: 14, need: 120, life: 45, room: 14, word: 'зал', phases: TIMBER_HOUSE, repair: HOUSE_MEND, owners: ['chief', 'lineage', 'family'], place: ['center', 'road'] },
  haybarn: { fp: [7, 6], wood: 2, need: 11, window: 18, life: 23, word: 'сенник', phases: TIMBER_SHED, repair: PUBLIC_MEND, owners: ['community'], place: ['road'] },
  shepherdHut: { fp: [5, 5], wood: 2, need: 10, window: 17, life: 16, word: 'пастушья заимка', phases: TIMBER_SHED, repair: PUBLIC_MEND, owners: ['community'], place: ['pasture'] },
  store: { fp: [5, 5], wood: 2, need: 20, word: 'клеть', life: 30, owners: ['family'], place: ['yard'] },
  barn: { fp: [7, 6], wood: 3, need: 25, word: 'хлев', life: 30, owners: ['family'], place: ['yard', 'downwind'] },
  brew: { fp: [7, 6], wood: 3, need: 30, word: 'пивоварня', owners: ['family'], place: ['yard'] },
  fence: { fp: [8, 2], wood: 1, need: 10, word: 'плетень', life: 12, owners: ['family'], place: ['yard', 'edge'] },
  workshop: { fp: [18, 13], wood: 4, stone: 4, need: 23, window: 40, life: 35, word: 'мастерская', phases: TIMBER_SHED, repair: PUBLIC_MEND, owners: ['community'], place: ['road'], auditDays: [14, 45] },
  granary: { fp: [10, 10], wood: 8, need: 16, window: 29, life: 35, word: 'амбар', phases: [['ground', 0.22], ['frame', 0.70], ['roof', 1]], repair: PUBLIC_MEND, owners: ['community'], place: ['center', 'road'], auditDays: [14, 30] },
  shrine: { fp: [10, 10], wood: 8, need: 60, life: 40, word: 'святилище', phases: TIMBER_SHED, repair: PUBLIC_MEND, owners: ['community', 'faith'], place: ['center', 'road'] },
  well: { fp: [9, 9], wood: 4, need: 9, deepNeed: 16, window: 32, life: 30, word: 'колодец', phases: [['dig', 0.68], ['lining', 0.92], ['finish', 1]], repair: PUBLIC_MEND, owners: ['community'], place: ['center', 'road'], auditDays: [7, 30] },
  bridge: { fp: [60, 5], wood: 8, stone: 0, need: 20, window: 35, spanWood: 4, spanWork: 8, life: 26, word: 'мост', phases: [['ground', 0.22], ['supports', 0.68], ['deck', 1]], repair: PUBLIC_MEND, owners: ['community'], place: ['river', 'road'], auditDays: [14, 60] },
  palisade: { fp: [40, 2], wood: 8, stone: 0, postWork: 1, need: 22, postsPerWood: 3, gateWood: 2, life: 28, word: 'частокол', phases: [['dig', 0.32], ['posts', 0.88], ['finish', 1]], repair: PUBLIC_MEND, owners: ['community'], place: ['edge', 'hill'] },
  pier: { fp: [5, 22], wood: 6, need: 28, window: 24, life: 24, word: 'пристань', phases: [['supports', 0.5], ['deck', 1]], repair: PUBLIC_MEND, owners: ['community'], place: ['shore'] },
  fboat: { fp: [12, 5], wood: 8, need: 70, life: 15, word: 'рыбацкая лодка', phases: [['ground', 0.16], ['frame', 0.70], ['finish', 1]], owners: ['community', 'family'], place: ['shore'] },
  kiln: { fp: [7, 6], wood: 0, need: 10, window: 19, life: 43, word: 'гончарная печь', phases: TIMBER_SHED, repair: PUBLIC_MEND, place: ['edge', 'downwind', 'deposit'] },
  charcoal: { fp: [8, 8], wood: 0, need: 8, window: 15, life: 45, word: 'углежоги', phases: TIMBER_SHED, repair: PUBLIC_MEND, place: ['edge', 'downwind', 'woodland'] },
  bloomery: { fp: [8, 7], wood: 0, need: 13, window: 22, life: 45, word: 'сыродутный горн', phases: TIMBER_SHED, repair: PUBLIC_MEND, place: ['edge', 'downwind', 'deposit'] },
  smithy: { fp: [8, 7], wood: 0, need: 12, window: 20, life: 45, word: 'кузня', phases: TIMBER_SHED, repair: PUBLIC_MEND, place: ['road', 'edge'] },
  saltern: { fp: [7, 6], wood: 0, need: 9, window: 18, life: 45, word: 'солеварня', phases: TIMBER_SHED, repair: PUBLIC_MEND, place: ['brine', 'downwind'] },
  cemetery: { fp: [20, 20], wood: 0, need: 0, life: null, word: 'кладбище', owners: ['community', 'faith'], place: ['edge'] }
};
const HOUSE_KIND = { hut: BUILD_KINDS.hut, house: BUILD_KINDS.house, long: BUILD_KINDS.long, hall: BUILD_KINDS.hall };
const YARD_OUT = Object.fromEntries(['store', 'barn', 'fence', 'brew'].map(kind => {
  const { wood, need, word } = BUILD_KINDS[kind];
  return [kind, { wood, need, word }];
}));
const BUILD_WORK = {
  rebuild: TIMBER_HOUSE, mend: MEND_PHASES, extend: TIMBER_HOUSE,
  yardOut: [['ground', 0.25], ['frame', 0.7], ['roof', 1]],
  repair: [['clear', 0.25], ['frame', 0.65], ['roof', 1]],
  upkeep: MEND_PHASES
};
for (const kind of Object.keys(YARD_OUT)) BUILD_KINDS[kind].phases = BUILD_WORK.yardOut;
for (const kind of Object.values(BUILD_KINDS)) kind.stone ??= 0;
const buildingPhases = kind => BUILD_WORK[kind] || BUILD_KINDS[kind]?.phases;
const footprintOf = ({ fp: [width, depth] }) => ({ width, depth });
const SINGLE_BUILDS = ['workshop', 'granary', 'shrine', 'well'];
const pointBuilding = b => b.kind !== 'palisade' && b.kind !== 'bridge';
const buildingById = (g, id) => g.builds.find(b => b.id === id);
const newWind = S => { const angle = hash01(S.seed ^ 0x27d4eb2d) * 2 * Math.PI; return { x: Math.cos(angle), y: Math.sin(angle) }; };

function buildingRecord(g, kind, raw, built) {
  const K = BUILD_KINDS[kind];
  const life = raw.life ?? K.life;
  return {
    ...raw, id: raw.id ?? `building:${g.id}:${kind}:${g.builds.length}`, kind, x: raw.x ?? g.home?.x ?? g.cx, y: raw.y ?? g.home?.y ?? g.cy,
    angle: raw.angle ?? 0, footprint: raw.footprint ?? footprintOf(K),
    owner: raw.owner ?? (CRAFT_WORKS.has(kind) ? null : kind === 'shrine' && g.faith ? { type: 'faith', id: g.faith } : { type: 'community', id: g.id }),
    built, life, due: raw.due ?? built + life * 360, wear: raw.wear ?? 0, state: raw.state ?? 'standing', mends: raw.mends ?? 0
  };
}

// Compatibility views are reattached when loading; the records are stored just once in g.builds.
const BUILD_VIEWS = Object.fromEntries(SINGLE_BUILDS.map(kind => [kind, {
  configurable: true,
  get() { return this._buildingViews[kind][0] ?? null; },
  set(value) {
    const view = this._buildingViews[kind], old = view[0];
    if (old === value) return;
    if (old) this.builds.splice(this.builds.indexOf(old), 1);
    if (value) this.builds.push(buildingRecord(this, kind, value, value.built ?? value.t ?? 0));
    refreshBuildViews(this);
  }
}]));
BUILD_VIEWS.fortifications = { configurable: true, get() { return this._buildingViews.palisade; } };
function refreshBuildViews(g) {
  const views = { workshop: [], granary: [], shrine: [], well: [], palisade: [] };
  for (const b of g.builds) if (b.state !== 'ruin' && views[b.kind]) views[b.kind].push(b);
  g._buildingViews = views;
  g.walls = views.palisade.length > 0;
}
function initBuildings(g) {
  const legacy = [...SINGLE_BUILDS.map(kind => [kind, g[kind]]), ...(g.fortifications || []).map(b => ['palisade', b])];
  g.builds ||= [];
  for (const [kind, value] of legacy) if (value && !g.builds.some(b => b.kind === kind && (kind !== 'palisade' || b.id === value.id))) {
    g.builds.push(buildingRecord(g, kind, value, value.built ?? value.t ?? g.founded));
  }
  Object.defineProperties(g, BUILD_VIEWS);
  // Redefining an old data property inherits its enumerable attribute unless it is set explicitly.
  refreshBuildViews(g);
}
for (const view of Object.values(BUILD_VIEWS)) view.enumerable = false;

function addBuilding(S, g, st, data = {}) {
  const b = buildingRecord(g, st.kind, { ...placedSite(st), ...data }, S.tick);
  if (b.kind === 'well' && g.well) S.stats.secondWells = (S.stats.secondWells || 0) + 1;
  g.builds.push(b);
  S._walkingBuildings = null;
  refreshBuildViews(g);
  return b;
}
function buildingAge(S, b) {
  const policy = BUILD_KINDS[b.kind].repair;
  if (!policy || b.state === 'ruin') return false;
  b.wear = clamp(1 - (b.due - S.tick) / (360 * b.life), 0, 1);
  if (S.tick < b.due - policy.before * 360) return false;
  b.state = 'worn';
  if (S.tick < b.due + policy.grace * 360) return false;
  b.state = 'ruin';
  return true;
}
function dropBridge(S, b) {
  for (const c of b.cells || []) delete S.bridge[c];
  S.navV++;
}
function ageBuildings(S) {
  for (const g of S.groups) {
    let changed = false;
    for (const b of g.builds) {
      if (!buildingAge(S, b)) continue;
      changed = true;
      S.stats.publicRuins = (S.stats.publicRuins || 0) + 1;
      if (b.kind === 'palisade') S.wallV = (S.wallV || 0) + 1;
      if (b.kind === 'bridge') { dropBridge(S, b); g.bridgeAt = null; }
      if (g.site?.bid === b.id) {
        for (const material of ['wood', 'stone']) g[material] += g.site.materials?.[material] || 0;
        g.site = null;
      }
      log(S, 'tech', `В «${g.name}» ${BUILD_KINDS[b.kind].word} приходит в негодность`, b.x, b.y, g.hue, { why: 'Дерево сгнило. Починить постройку вовремя не успели.', gs: [g.id] });
    }
    if (changed) refreshBuildViews(g);
  }
  // A bridge outlives the village that built it; nobody repairs it after the village is gone.
  for (const b of S.bridgePlans || []) {
    if (b.owner?.type === 'community' && S._g.has(b.owner.id)) continue;
    if (b.kind === 'bridge' && buildingAge(S, b)) dropBridge(S, b);
  }
  if (S.bridgePlans?.some(b => b.state === 'ruin')) S.bridgePlans = S.bridgePlans.filter(b => b.state !== 'ruin');
}
function upkeepSite(g) {
  for (const b of g.builds) {
    if (b.state !== 'worn') continue;
    const K = BUILD_KINDS[b.kind];
    if (b.mends >= K.repair.max) continue;
    const wood = Math.max(1, Math.ceil((b.materials?.wood ?? K.wood) * 0.25));
    if (g.wood >= wood) return { kind: 'upkeep', bid: b.id, x: b.x, y: b.y, angle: b.angle, footprint: b.footprint, wood, prog: 0, need: Math.max(7, Math.ceil(K.need * 0.4)) };
  }
  return null;
}
function finishUpkeep(S, g, st) {
  const b = buildingById(g, st.bid);
  if (!b || b.state === 'ruin') return;
  b.mends++;
  S.stats.publicRepairs = (S.stats.publicRepairs || 0) + 1;
  b.due += Math.round(b.life * BUILD_KINDS[b.kind].repair.gain * 360);
  b.wear = clamp(1 - (b.due - S.tick) / (360 * b.life), 0, 1);
  b.state = S.tick < b.due - BUILD_KINDS[b.kind].repair.before * 360 ? 'standing' : 'worn';
  note(S, 'tech', `В «${g.name}» чинят старую постройку: ${BUILD_KINDS[b.kind].word}`, b.x, b.y, g.hue, { gs: [g.id] });
}

function restoreBridgeBuildings(S) {
  if (!S.bridgePlans) return;
  S.bridgePlans = S.bridgePlans.map(plan => {
    const id = plan.owner?.id ?? S.bridge[plan.cells?.[0]];
    const g = S._g.get(id);
    const existing = g && buildingById(g, plan.id);
    if (existing) return existing;
    if (plan.kind === 'bridge' && !g) return plan;
    const owner = g || { id: id ?? null, builds: [] };
    const b = buildingRecord(owner, 'bridge', plan, plan.built ?? S.tick);
    if (g) g.builds.push(b);
    return b;
  });
}
