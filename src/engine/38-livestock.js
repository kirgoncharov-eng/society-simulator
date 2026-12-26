/* Б2б: summer work on the land supplies winter forage. */
const LIVESTOCK = {
  goat: { word: 'козы', feed: 0.38, milk: 0.12, meat: 4, young: 0.34 },
  sheep: { word: 'овцы', feed: 0.48, milk: 0.05, meat: 5, young: 0.32 },
  cow: { word: 'коровы', feed: 1.7, milk: 0.6, meat: 20, young: 0.22 },
  pig: { word: 'свиньи', feed: 0.54, milk: 0, meat: 8, young: 0.85 }
};
const STOCK_KINDS = ['sheep', 'cow', 'pig'];
const GRAZERS = ['goat', 'sheep', 'cow'];
const HERD_WORKS = new Set(['haybarn', 'shepherdHut']);
const animalCount = (g, kind) => kind === 'goat' ? g.goats || 0 : g.livestock?.[kind] || 0;
const grazingNeed = g => (g.goats || 0) * LIVESTOCK.goat.feed + (g.livestock?.sheep || 0) * LIVESTOCK.sheep.feed + (g.livestock?.cow || 0) * LIVESTOCK.cow.feed;
const livestockHeads = g => (g.goats || 0) + (g.livestock?.sheep || 0) + (g.livestock?.cow || 0) + (g.livestock?.pig || 0);
const feedDays = S => S.climate === 'north' ? 126 : 90;
const housedHerd = g => (g.barns || 0) + g.houses.filter(h => !h.ruined && (h.kind === 'long' || h.kind === 'hall')).length;
const herdBuilding = (g, kind) => g.builds.find(b => b.kind === kind && b.state !== 'ruin');
const hayBarn = g => herdBuilding(g, 'haybarn');
const hayStore = g => hayBarn(g) || g.hayStack || g.home;
function countLivestock(S, key, n = 1) {
  const stats = S.stats.livestock ||= {};
  stats[key] = (stats[key] || 0) + n;
}

// Preserve the goat payments in Б2а. New livestock travels and passes to heirs with its owner.
function takeAnimalsWith(g, person, sign) {
  if (!g || !person.livestock) return;
  const stock = g.livestock ||= {};
  for (const kind of STOCK_KINDS) if (person.livestock[kind]) {
    stock[kind] = Math.max(0, (stock[kind] || 0) + sign * person.livestock[kind]);
  }
}
function combineAnimalStores(to, from) {
  if (from.livestock) {
    const stock = to.livestock ||= {};
    for (const kind of STOCK_KINDS) stock[kind] = (stock[kind] || 0) + (from.livestock[kind] || 0);
    from.livestock = {};
  }
  for (const kind of ['hay', 'wool']) if (from[kind]) {
    to[kind] = (to[kind] || 0) + from[kind];
    from[kind] = 0;
  }
}
function passLivestock(person, heirs) {
  if (!person.livestock) return;
  for (const heir of heirs) {
    const stock = heir.livestock ||= {};
    for (const kind of STOCK_KINDS) if (person.livestock[kind]) {
      stock[kind] = (stock[kind] || 0) + person.livestock[kind] / heirs.length;
    }
  }
  person.livestock = undefined;
}
function changeAnimals(S, g, kind, next) {
  if (kind === 'goat') { g.goats = next; return; }
  const previous = animalCount(g, kind);
  const stock = g.livestock ||= {};
  if (previous > 0) for (const id of g.members) {
    const person = S._agentsById[id];
    if (person?.livestock?.[kind]) person.livestock[kind] *= next / previous;
  }
  stock[kind] = next;
}
function landedLivestock(S, g, band, animals, boat) {
  if (!animals) return;
  const owner = band.reduce((a, b) => a.wealth >= b.wealth ? a : b);
  owner.livestock = { ...animals };
  takeAnimalsWith(g, owner, 1);
  const cargo = Object.keys(animals).map(k => LIVESTOCK[k].word).join(', ');
  note(S, 'herd', `На остров привозят скот: ${cargo}`, boat.x, boat.y, g.hue,
    { who: [owner.id], gs: [g.id], causes: [cite(S, boat.id)] });
  for (const kind of Object.keys(animals)) countLivestock(S, `landed_${kind}`, animals[kind]);
}

function rangeLand(S, g, cell) {
  const tile = S.ter[cell], owner = S.own?.[cell];
  return !S.occ[cell] && (!owner || owner === g.id) && 'grfh'.includes(tile);
}
function meadowLand(S, g, cell) {
  return rangeLand(S, g, cell) && 'gr'.includes(S.ter[cell]) &&
    (S.forest[cell] === FOREST.open || S.forest[cell] === FOREST.meadow);
}
function livestockLand(S, g) {
  const home = g.home, origin = cellAt(home.x, home.y), ix = origin % N, iy = origin / N | 0;
  const meadows = [], pastures = [];
  const wantsHay = grazingNeed(g) > 0, claimed = new Set();
  if (wantsHay) for (const other of S.groups) if (other !== g && !other.dead) {
    for (const plot of other.meadows || []) if (meadowLand(S, other, plot.cell)) claimed.add(plot.cell);
  }
  for (let y = Math.max(0, iy - 9); y <= Math.min(N - 1, iy + 9); y++) {
    for (let x = Math.max(0, ix - 9); x <= Math.min(N - 1, ix + 9); x++) {
      const cell = y * N + x;
      if (!rangeLand(S, g, cell) || claimed.has(cell)) continue;
      const p = cellCenter(cell), d = dist(p, home), river = riverDist(S, p.x, p.y);
      if (d < 36 || d > 184 || river < 25) continue;
      const tile = S.ter[cell], low = 1 - S.relief[cell] / 1000, wet = river < 110 ? 1 : 0;
      if (wantsHay && d <= 138 && meadowLand(S, g, cell)) {
        meadows.push({ cell, ...p, score: low * 55 + wet * 22 - d * 0.28, yield: 8 + low * 7 + wet * 3 });
      }
      const near = [cell - N, cell - 1, cell + 1, cell + N].filter(c => Math.abs(c % N - x) <= 1 && rangeLand(S, g, c));
      const grass = near.filter(c => 'gr'.includes(S.ter[c])).length + Number('gr'.includes(tile));
      const mast = near.filter(c => S.forest[c] === FOREST.mature).length + Number(S.forest[cell] === FOREST.mature);
      pastures.push({ cell, ...p, grass, mast, d });
    }
  }
  const wanted = Math.min(7, Math.max(1, Math.ceil(grazingNeed(g) * (feedDays(S) / 30) / 8)));
  meadows.sort((a, b) => b.score - a.score || a.cell - b.cell);
  g.meadows = [];
  for (const plot of meadows) {
    if (g.meadows.length >= wanted) break;
    if (!reach(S, home.x, home.y, plot.x, plot.y)) continue;
    const { cell, x, y, yield: crop } = plot;
    g.meadows.push({ cell, x, y, crop, grass: crop, swath: 0, dryAt: null });
    claimed.add(cell);
  }
  const wantsFar = grazingNeed(g) >= 3.5, pigs = animalCount(g, 'pig');
  const score = p => 24 * p.grass + (pigs ? 9 : 2) * p.mast - p.d * 0.28;
  pastures.sort((a, b) => score(b) - score(a) || a.cell - b.cell);
  const accessible = p => !claimed.has(p.cell) && reach(S, home.x, home.y, p.x, p.y);
  g.nearPasture = pastures.find(p => p.d < 98 && accessible(p)) || pastures.find(accessible) || null;
  const hut = herdBuilding(g, 'shepherdHut');
  g.summerRange = wantsFar ? pastures.find(p => p.d >= 98 && p.grass >= 2 && (!hut || dist(hut, p) <= 24) && accessible(p)) || null : null;
  g.pigRange = pigs ? pastures.find(p => p.mast >= 2 && accessible(p)) || null : null;
}
function openHayPlot(S, g, plot) {
  return plot && (plot.grass > 0 || plot.swath > 0) && meadowLand(S, g, plot.cell);
}
function hayTarget(S, g, worker) {
  const plots = g.meadows;
  if (!plots?.length || seasonOf(S.tick, S.climate) !== 2) return null;
  let waiting = null;
  for (let i = 0; i < plots.length; i++) {
    const plot = plots[((worker.haySlot || 0) + i) % plots.length];
    if (!openHayPlot(S, g, plot)) continue;
    if (plot.grass > 0 || S.weather.hayDry >= plot.dryAt) return plot;
    waiting ||= plot;
  }
  return waiting;
}
function hayWork(S, g, worker, effort) {
  if (worker.load && worker.lk !== 'hay') return false;
  const plot = hayTarget(S, g, worker);
  if (!plot || !within(worker.x - plot.x, worker.y - plot.y, 13)) return false;
  if (S.weather.kind === 'rain' || S.weather.kind === 'storm') return false;
  if (plot.grass > 0) {
    const cut = Math.min(plot.grass, effort * 1.45);
    if (cut <= 0) return false;
    plot.grass -= cut;
    plot.swath += cut * (S.weather.kind === 'drought' ? 0.53 : 0.82);
    if (!plot.grass) plot.dryAt = S.weather.hayDry + 3;
    countLivestock(S, 'mown', cut);
    const events = g.hayEvents ||= {};
    if (!events.mow) {
      const ev = note(S, 'herd', `В «${g.name}» выходят косить луг`, plot.x, plot.y, g.hue,
        { why: 'Траву сушат на солнце, чтобы скоту было чем кормиться зимой.', who: [worker.id], gs: [g.id] });
      events.mow = cite(S, ev.id);
    }
    return true;
  }
  if (S.weather.hayDry < plot.dryAt) return false;
  const amount = Math.min(plot.swath, effort * 1.9, CAP.hay - (worker.load || 0));
  if (amount <= 0) return false;
  plot.swath -= amount;
  load(worker, 'hay', amount);
  if (!plot.swath) worker.haul = true;
  return true;
}
function hayDelivered(S, g, carrier, amount) {
  countLivestock(S, 'hay', amount);
  const events = g.hayEvents ||= {};
  if (events.hay) return;
  const at = hayStore(g);
  const ev = note(S, 'herd', `В «${g.name}» свозят сено на зиму`, at.x, at.y, g.hue,
    { why: hayBarn(g) ? 'Сухое сено складывают под крышей.' : 'Сухое сено складывают в стог у деревни.',
      causes: events.mow ? [events.mow] : undefined, who: [carrier.id], gs: [g.id] });
  events.hay = cite(S, ev.id);
}

const coldShelter = (S, g) => housedHerd(g) * (S.climate === 'north' ? 0.16 : 0.12);
const coldBrowse = g => g.nearPasture ? 0.45 + g.nearPasture.grass * 0.25 : 0.3;
const pigGrain = (g, n) => Math.max(0, Math.min((g.grain || 0) * 0.16, g.treasury - n * 3));
function ruinHay(S, g, season) {
  if (!g.hay) return;
  const wet = S.weather.kind === 'rain' || S.weather.kind === 'storm';
  const covered = Math.min(g.hay, hayBarn(g) ? 38 : 0);
  const spoiled = covered * 0.016 + (g.hay - covered) * (season === 3 ? wet ? 0.19 : 0.09 : 0.035);
  g.hay -= spoiled;
  countLivestock(S, 'spoiled', spoiled);
  const events = g.hayEvents ||= {};
  if (spoiled < 2.5 || !wet || season !== 3 || events.spoil) return;
  const p = hayStore(g);
  const ev = note(S, 'herd', `В «${g.name}» отсырело сено`, p.x, p.y, g.hue,
    { why: 'Осенние дожди промочили стог под открытым небом.', causes: events.hay ? [events.hay] : undefined, gs: [g.id] });
  events.spoil = cite(S, ev.id);
}
function livestockLoss(S, g, mem, losses, kind) {
  const changes = Object.entries(losses).filter(([, amount]) => amount > 0.05);
  if (!changes.length) return;
  let meat = 0;
  for (const [animal, amount] of changes) {
    changeAnimals(S, g, animal, Math.max(0, animalCount(g, animal) - amount));
    if (kind !== 'winter') meat += amount * LIVESTOCK[animal].meat;
    countLivestock(S, `${kind}_${animal}`, amount);
  }
  if (meat && !g.thin) { animalFoodIn(g, meat); countLivestock(S, 'meat', meat); }
  const sum = changes.reduce((n, [, v]) => n + v, 0);
  if (kind === 'hunger') return;
  countLivestock(S, kind, sum);
  if (sum < 0.8) return;
  const info = g.hayEvents ||= {};
  if (kind === 'winter' && info.winter) return;
  countLivestock(S, `${kind}Events`);
  const reasons = [info.cull, info.spoil, info.hay || info.mow].filter(Boolean);
  const affected = changes.map(([animal, n]) => `${LIVESTOCK[animal].word} — ${Math.max(1, Math.round(n))}`).join(', ');
  const winter = kind === 'winter';
  const ev = log(S, 'herd', winter ? `В «${g.name}» зимой пал скот` : `В «${g.name}» перед зимой режут часть стада`, g.home.x, g.home.y, g.hue,
    { why: `${winter ? 'Не хватило корма в стойлах.' : 'Столько скота не прокормить до весны. Мясо оставили на зиму.'} Убыль стада: ${affected}.`,
      causes: reasons.length ? reasons : undefined, gs: [g.id] });
  info[kind] = cite(S, ev.id);
}
function planWinterFeed(S, g, mem) {
  let months = 0;
  for (let t = S.tick + 30; seasonOf(t, S.climate) === 0; t += 30) months++;
  if (!months) return;
  const need = grazingNeed(g), browse = coldBrowse(g), shelter = coldShelter(S, g);
  const available = (g.hay || 0) + Math.min((g.straw || 0) * 0.6, need * 0.22) + (browse + shelter) * months;
  const lack = Math.max(0, 1 - available / Math.max(0.01, need * months));
  const losses = {};
  for (const kind of GRAZERS) {
    const n = animalCount(g, kind), keep = kind === 'cow' ? 2 : 3;
    const allowed = kind !== 'goat' || g.cult?.taboo !== 'goat';
    if (allowed && n > keep && lack >= 0.10) losses[kind] = Math.min(n - keep, Math.floor(n * lack + 0.4));
  }
  const pigs = animalCount(g, 'pig'), pigKeep = Math.max(2, Math.floor(pigGrain(g, mem.length) / (months * LIVESTOCK.pig.feed)));
  if (pigs > pigKeep) losses.pig = Math.floor(pigs - pigKeep);
  livestockLoss(S, g, mem, losses, 'cull');
}
function winterLivestock(S, g, mem) {
  const need = Math.max(0, grazingNeed(g) - coldShelter(S, g) - coldBrowse(g));
  const hay = Math.min(need, g.hay || 0);
  if (hay) { g.hay -= hay; countLivestock(S, 'fed', hay); }
  const straw = Math.min((g.straw || 0) * 0.6, (need - hay) * 0.52);
  if (straw) g.straw -= straw / 0.6;
  const hunger = need ? clamp((need - hay - straw) / need, 0, 1) : 0, losses = {};
  for (const kind of GRAZERS) {
    const n = animalCount(g, kind);
    if (n) losses[kind] = n * hunger * (kind === 'cow' ? 0.20 : kind === 'sheep' ? 0.16 : 0.12);
  }
  const pigs = animalCount(g, 'pig');
  if (pigs) {
    const pigNeed = pigs * LIVESTOCK.pig.feed, feed = Math.min(pigNeed, pigGrain(g, mem.length));
    if (feed) { g.treasury -= feed; g.grain -= feed; }
    losses.pig = pigs * (1 - feed / pigNeed) * 0.18;
  }
  livestockLoss(S, g, mem, losses, 'winter');
}
function warmLivestock(S, g, mem, season) {
  const range = g.pasture, dry = S.weather.kind === 'drought';
  const forage = (range ? 2 + range.grass * 1.85 : 2) * (dry ? 0.53 : 1);
  const grazing = Math.min(1, forage / Math.max(0.01, grazingNeed(g)));
  const pigs = animalCount(g, 'pig'), mast = g.pigRange && S.forest[g.pigRange.cell] >= FOREST.young ? g.pigRange.mast : 0;
  const pigFeed = Math.max(0, pigs * 0.43 - (season === 3 ? mast * 0.95 : 0));
  const grain = g.thin ? 0 : Math.min(pigFeed, pigGrain(g, mem.length)); // 58-hungry: nobody pours grain to pigs while people count it
  if (grain) { g.treasury -= grain; g.grain -= grain; }
  const pigCondition = pigFeed ? (grain / pigFeed + 0.5) / 1.5 : 1;
  if (g.breedingYear !== Math.floor(S.tick / 360) && season === 1) {
    g.breedingYear = Math.floor(S.tick / 360);
    for (const kind of ['goat', ...STOCK_KINDS]) {
      const n = animalCount(g, kind), condition = kind === 'pig' ? pigCondition : grazing;
      const young = n > 0.7 ? n * LIVESTOCK[kind].young * condition : 0;
      if (young) { changeAnimals(S, g, kind, n + young); countLivestock(S, `young_${kind}`, young); }
    }
  }
  const milk = g.thin ? 0 : (animalCount(g, 'goat') * LIVESTOCK.goat.milk + animalCount(g, 'sheep') * LIVESTOCK.sheep.milk + animalCount(g, 'cow') * LIVESTOCK.cow.milk) * grazing;
  g.treasury += milk;
  if (milk) countLivestock(S, 'milk', milk);
  if (season === 2 && g.shearYear !== Math.floor(S.tick / 360)) {
    g.shearYear = Math.floor(S.tick / 360);
    const wool = animalCount(g, 'sheep') * grazing * 0.75;
    if (wool > 0) { g.wool = (g.wool || 0) + wool; countLivestock(S, 'wool', wool); }
  }
  if (grazing < 0.55) for (const kind of GRAZERS) {
    const n = animalCount(g, kind);
    if (n) changeAnimals(S, g, kind, n * (0.94 + grazing * 0.08));
  }
}
function livestockMonth(S, g, mem, season) {
  ruinHay(S, g, season);
  if (!livestockHeads(g)) { g.pasture = null; return; }
  const year = Math.floor(S.tick / 360);
  if (season !== 0 && g.meadowYear !== year) {
    g.meadowYear = year;
    g.hayEvents = {};
    livestockLand(S, g);
    if (g.meadows.length && !g.hayStack) {
      const stack = placeBy(S, g, 'haybarn');
      if (stack) g.hayStack = { x: stack.x, y: stack.y, angle: stack.angle };
    }
  }
  if (season === 2 && S.weather.kind === 'drought') for (const plot of g.meadows || []) {
    if (plot.dryAt === null) plot.grass = Math.min(plot.grass, plot.crop * 0.65);
  }
  const far = g.summerRange && rangeLand(S, g, g.summerRange.cell) ? g.summerRange : null;
  const near = g.nearPasture && rangeLand(S, g, g.nearPasture.cell) ? g.nearPasture : null;
  g.pasture = season === 0 ? null : season === 2 ? far || near : near || g.pigRange;
  if (season === 0) winterLivestock(S, g, mem);
  else {
    warmLivestock(S, g, mem, season);
    if (season === 3 && seasonOf(S.tick + 30, S.climate) === 0) planWinterFeed(S, g, mem);
  }
  if (g.treasury >= mem.length * 1.2) return;
  const goats = animalCount(g, 'goat'), taboo = g.cult?.taboo === 'goat';
  if (goats > 3 && (!taboo || g.treasury < mem.length * 0.5)) {
    if (taboo && (!g.tabooBroke || S.tick - g.tabooBroke > 360 * 5)) {
      g.tabooBroke = S.tick;
      S.stats.tabooBroken = (S.stats.tabooBroken || 0) + 1;
      note(S, 'culture', `В «${g.name}» от голода режут коз, хотя козлятину здесь не едят`, g.home.x, g.home.y, g.hue,
        { gs: [g.id], why: 'запрет держится, пока есть что есть' });
    }
    livestockLoss(S, g, mem, { goat: Math.min(goats - 3, Math.ceil(mem.length / 5)) }, 'hunger');
  } else {
    const kind = STOCK_KINDS.find(k => animalCount(g, k) >= 3);
    if (kind) livestockLoss(S, g, mem, { [kind]: 1 }, 'hunger');
  }
}
function herdSite(S, g, season) {
  if (!livestockHeads(g) || season === 0 || g.houses.length < 2) return null;
  if (!hayBarn(g) && g.hayStack && g.wood >= BUILD_KINDS.haybarn.wood && (g.hay || 0) >= 7 && grazingNeed(g) >= 1.8) {
    return placeBy(S, g, 'haybarn', g.hayStack);
  }
  const pasture = g.summerRange;
  if (pasture && !herdBuilding(g, 'shepherdHut') && g.wood >= BUILD_KINDS.shepherdHut.wood) {
    for (const [dx, dy] of [[0, 0], [10, 0], [0, 10], [-10, 0], [0, -10]]) {
      const p = { x: pasture.x + dx, y: pasture.y + dy };
      if (plotOk(S, g, p, 4) && !g.meadows.some(m => m.cell === cellAt(p.x, p.y))) {
        return { ...p, kind: 'shepherdHut', angle: Math.atan2(p.y - g.home.y, p.x - g.home.x), prog: 0, need: BUILD_KINDS.shepherdHut.need };
      }
    }
  }
  return null;
}
function finishHerdSite(S, g, site) {
  const b = addBuilding(S, g, site);
  countLivestock(S, b.kind);
  const why = b.kind === 'haybarn' ? 'Сено под крышей меньше отсыревает.' : 'Летом пастухи ночуют у стада, когда выпас далеко от деревни.';
  note(S, 'herd', `В «${g.name}» строят ${b.kind === 'haybarn' ? 'сенник' : 'пастушью заимку'}`, b.x, b.y, g.hue,
    { gs: [g.id], why, causes: b.kind === 'haybarn' && g.hayEvents?.hay ? [g.hayEvents.hay] : undefined });
}
function herdTarget(S, g, worker) {
  const pigs = g.pigRange && rangeLand(S, g, g.pigRange.cell) && animalCount(g, 'pig') > 0 && seasonOf(S.tick, S.climate) === 3;
  if (pigs && (!grazingNeed(g) || worker.herdSlot === 1)) return g.pigRange;
  return g.pasture;
}
function shepherdCamp(S, g) {
  return g.summerRange && g.pasture?.cell === g.summerRange.cell && seasonOf(S.tick, S.climate) === 2 ? herdBuilding(g, 'shepherdHut') : null;
}
function livestockView(S, g) {
  if (!g) return null;
  return {
    animals: Object.fromEntries(['goat', ...STOCK_KINDS].map(kind => [kind, animalCount(g, kind)])),
    hay: g.hay || 0, winterHay: Math.max(0, grazingNeed(g) - coldBrowse(g) - coldShelter(S, g)) * feedDays(S) / 30,
    wool: g.wool || 0, pasture: g.pasture ? { ...g.pasture } : null, pigRange: g.pigRange ? { ...g.pigRange } : null,
    meadows: (g.meadows || []).filter(p => meadowLand(S, g, p.cell)).map(p => ({ ...p, dry: p.dryAt !== null && (S.weather?.hayDry || 0) >= p.dryAt })),
    stack: g.hayStack && g.hay ? { ...g.hayStack, amount: Math.max(0, g.hay - (hayBarn(g) ? 38 : 0)) } : null,
    buildings: g.builds.filter(b => HERD_WORKS.has(b.kind)).map(b => ({ ...b })),
    site: g.site && HERD_WORKS.has(g.site.kind) ? { ...g.site } : null,
    owners: g.members.map(id => S._a.get(id)).filter(a => a?.livestock).map(a => ({ id: a.id, name: a.name, animals: { ...a.livestock } })),
    events: { ...g.hayEvents }
  };
}
