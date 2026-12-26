/* ---------- Б3а: grain and beer — beer is brewed from the grain for a feast, it does not keep ---------- */
// Grain is the part of the village's stock that came from the fields; fish, milk, goat meat and what was gathered are not
// grain. Unhopped ale keeps a few days, so it is not stored: it is brewed for an occasion — the harvest feast, a wedding,
// a wake, the house-raising — out of grain that is left over. Brewing was the women's work of the household; a wealthy
// yard with a brewhouse brews for others and sells (the alewife, Bennett 1996). Beer makes a feast warmer: people grow
// closer, old quarrels are sometimes forgiven — and sometimes a drunk quarrel becomes a fight, rarely a killing.
const BEER_PER = 0.25; // grain for one guest's share of beer
const BEER_KIND = { feast: 'праздник урожая', wedding: 'свадьба', wake: 'тризна', raising: 'помочи' };
const BEER_FOR = { feast: 'к празднику урожая', wedding: 'к свадьбе', wake: 'к тризне', raising: 'к помочам' };
function beerStats(S) { return S.stats.beer || (S.stats.beer = { feast: 0, wedding: 0, wake: 0, raising: 0, dry: 0, bought: 0, sales: 0, brawls: 0, kills: 0, reconcile: 0 }); }
// a farmer's harvest that goes to the village's store is grain
function grainIn(g, v) { g.grain = (g.grain || 0) + v; grainMonthIn(g, v); }
// after the month's spoilage and shares, grain keeps its part of what is left, never more than the stock itself
function grainKeep(g, before) { if (!g.grain) return; g.grain = Math.min(g.treasury, g.grain * (before > 0 ? Math.max(0, g.treasury) / before : 0)); }
// the village's brewers: the women of yards with a brewhouse
function brewersOf(S, g) {
  const out = [];
  for (const h of livingHouses(g)) if (h.out && h.out.brew && h.owner) {
    const inside = g.members.map(id => S._a.get(id)).filter(m => m && m.house === h.id && m.age >= 16);
    const w = inside.find(m => m.sex === 'f' && (m.id === h.owner || m.spouse === h.owner)) || inside.find(m => m.sex === 'f') || inside.find(m => m.id === h.owner);
    if (w) out.push(w);
  }
  // Б7: a monastery brews in its own brewhouse; the cellarer keeps it
  if (g.monastery && holyOf(g, 'cloister')) { const c = g.members.map(id => S._a.get(id)).filter(m => m && m.age >= 16).sort((a, b) => b.skill - a.skill)[0]; if (c && !out.includes(c)) out.push(c); }
  return out;
}
// who brews and who pays: a brewer of the village sells the beer, else the household (or the village) brews its own
function brew(S, g, guests, kind, payer) {
  const B = beerStats(S), n = guests.length, cost = BEER_PER * n;
  if (n < 3 || g.thin) return false;
  const brewer = brewersOf(S, g).sort((a, b) => b.wealth - a.wealth)[0];
  const purse = payer ? Math.max(0, payer.wealth - 3) : Math.max(0, g.treasury - g.members.length * 2.5);
  // a household's grain is what its own fields gave, plus its share of the common store's grain
  const share = g.treasury > 0 ? Math.min(1, (g.grain || 0) / g.treasury) : 0;
  const grain = brewer ? (brewer.grainW || 0) + Math.max(0, brewer.wealth - 3) * share : payer ? (payer.grainW || 0) + Math.max(0, payer.wealth) * share : g.grain || 0;
  if (purse < cost * (brewer ? 1.3 : 1) || grain < cost) { B.dry++; return false; }
  if (brewer) {
    // the brewer brews from her own grain and takes a third over the grain's worth
    const price = cost * 1.3;
    if (payer) payer.wealth -= price; else g.treasury -= price;
    brewer.wealth += price - cost; brewer.grainW = Math.max(0, (brewer.grainW || 0) - cost); brewer.status += 0.1; B.bought++;
    if (!brewer.brewed) { brewer.brewed = S.tick; bio(S, brewer, 'brew', `Варит пиво ${BEER_FOR[kind]} — теперь пиво в «${g.name}» берут у ${fem(brewer, 'него', 'неё')}`); }
  } else if (payer) { payer.wealth -= cost; payer.grainW = Math.max(0, (payer.grainW || 0) - cost); }
  else { g.treasury -= cost; g.grain = Math.max(0, g.grain - cost); }
  B[kind]++;
  return brewer || true;
}
// what beer does at a gathering: warmth, sometimes peace, sometimes a fight
// keep: people a fight must not touch (the bride and groom at their own wedding)
function beerAt(S, g, guests, kind, payer, ev, keep) {
  guests = guests.filter(a => a && !a._removing && S._a.has(a.id) && !S._beerDeaths?.has(a));
  const ok = brew(S, g, guests, kind, payer); if (!ok) return null;
  if (S.hero) feastSeen(S, g, guests, kind, ev, keep); // Ш4: the hero at the table (58-scenes-feast); no die thrown
  const B = beerStats(S), gs = guests.filter(a => a && a.age >= 16);
  for (let i = 0; i < gs.length; i++) { const a = gs[i], b = gs[(i + 1) % gs.length]; if (a !== b) { bump(a, b, 0.02); bump(b, a, 0.02); } }
  // old quarrels among the guests
  const ids = new Set(gs.map(a => a.id)), quarrels = [];
  for (const a of gs) for (const id in a.bonds || {}) { const x = a.bonds[id]; if ((x[0] === 'rival' || x[0] === 'enemy') && ids.has(+id)) quarrels.push([a, S._a.get(+id), x]); }
  // fists are for men: a drunk quarrel between men turns into a fight
  const fights = quarrels.filter(([a, b]) => a.sex === 'm' && b && b.sex === 'm' && !(keep && (keep.includes(a) || keep.includes(b))));
  // over the cups one quarrel may be forgiven
  if (quarrels.length && rnd(S) < 0.12) {
    const [a, b, x] = quarrels[Math.floor(rnd(S) * quarrels.length)];
    if (x[2] < 0.5 && !(S.hero && willPeace(S, g, a, b, kind, ev))) { // 58-will: his own peace he makes himself
      x[2] *= 0.5; bump(a, b, 0.1); bump(b, a, 0.1); B.reconcile++; bio(S, a, 'reconcile', `На пиру (${BEER_KIND[kind]}) мирится с ${nameCase(b, 'instrumental')} за чаркой`, ev); }
  }
  // a drunk fight: the more old quarrels and hot heads at the table, the likelier
  const hot = gs.filter(a => !(keep && keep.includes(a)) && a.sex === 'm' && a.age < 45 && a.ambition > 0.6 && (a.coop === undefined || a.coop < 0.45));
  const p = 0.02 + 0.06 * Math.min(2, fights.length) + 0.01 * Math.min(3, hot.length);
  if (rnd(S) < p) {
    let a, b, x = null;
    if (fights.length) [a, b, x] = fights[Math.floor(rnd(S) * fights.length)];
    else if (hot.length && gs.length > 1) { a = hot[Math.floor(rnd(S) * hot.length)]; const rest = gs.filter(o => o !== a && o.sex === 'm' && !(keep && keep.includes(o))); b = rest.length ? rest[Math.floor(rnd(S) * rest.length)] : null; }
    if (a && b) brawl(S, g, a, b, x, kind, ev);
  }
  return ok;
}
function brawl(S, g, a, b, x, kind, ev) {
  if (S.hero && willBrawl(S, g, a, b, x, kind, ev)) return; // «Без вас — не вы» (58-will): the hero is asked before the fists
  const kill = a.ambition > 0.6 && rnd(S) < 0.07;
  brawlDone(S, g, a, b, x && x[3] ? `старая ссора: ${b.name} ${x[3]}` : 'слово за слово', x && x[5] && eventById(S, x[5]) ? [x[5]] : ev ? [ev] : undefined, kind, kill);
}
function brawlDone(S, g, a, b, old, cause, kind, kill) {
  const B = beerStats(S); B.brawls++;
  const what = kill ? `в хмельной драке убивает ${nameCase(b, 'accusative')}` : `затевает хмельную драку с ${nameCase(b, 'instrumental')}`;
  // a fight is a quiet record in the lives of the two; a killing goes to the chronicle
  const e = (kill ? log : note)(S, 'brawl', `${kind === 'tavern' ? `В корчме «${g.name}»` : `На пиру в «${g.name}» (${BEER_KIND[kind]})`} ${a.name} ${what}`, a.x, a.y, g.hue, {
    why: sent([old, 'пиво развязало языки', kill ? 'удар оказался смертельным' : `${b.name} ${fem(b, 'избит', 'избита')}, но жив${fem(b, '', 'а')}`]),
    who: [a.id, b.id], gs: [g.id], causes: cause });
  bio(S, a, 'brawl', `На пиру ${what}`, e.id);
  if (kill) {
    for (const o of kinOf(S, b)) if (!o.feud || o.feud.done) { o.feud = { g: a.group || 0, gname: g.name, L: a.id, Lname: a.name, t: S.tick, v: b.name, rel: o.mother === b.id || o.father === b.id ? (b.sex === 'f' ? 'мать' : 'отца') : 'родича', personal: a.id, ev: cite(S, e.id) }; bio(S, o, 'feud', `${a.name} убивает ${nameCase(b, 'accusative')} в пьяной драке. ${o.name} клянётся отомстить`, e.id); }
    bio(S, a, 'murder', `В хмельной драке убивает ${nameCase(b, 'accusative')}`, e.id);
    S.stats.murders = (S.stats.murders || 0) + 1; B.kills++;
    // Feasts run inside construction, marriage and funerals. Commit casualties after the day's work.
    (S._beerDeaths ||= new Set()).add(b);
  } else {
    b.energy = Math.max(0.1, b.energy - 0.3);
    bio(S, b, 'brawl', `${a.name} избивает ${fem(b, 'его', 'её')} в хмельной драке на пиру`, e.id);
    bond(S, b, a, 'enemy', 'избил на пиру', 0.5, false, e.id);
  }
}
function resolveBeerDeaths(S) {
  const casualties = S._beerDeaths;
  if (!casualties) return;
  // A funeral can add another casualty to the same set.
  for (const a of casualties) removeAgent(S, a, 'killed');
  delete S._beerDeaths;
}
// once a month: brewers sell beer to whoever has food to spare
function beerMonth(S, g, mem) {
  // a household's own grain is eaten and sold with the rest of its stock
  for (const m of mem) if (m && m.grainW) m.grainW = Math.min(m.grainW * 0.97, Math.max(0, m.wealth));
  const bw = brewersOf(S, g); if (!bw.length || !g.home) return;
  const B = beerStats(S);
  for (const m of mem) {
    if (!m || m.age < 16 || m.wealth < 4 || bw.includes(m) || rnd(S) > 0.2) continue;
    const w = bw[Math.floor(rnd(S) * bw.length)]; if (w.wealth < 3) continue;
    m.wealth -= 0.12; w.wealth += 0.06; w.status += 0.01; B.sales++;
  }
}
