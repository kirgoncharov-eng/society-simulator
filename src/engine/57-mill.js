/* ---------- Б3б: the mill, the tavern, bee-trees and hives ---------- */
// The water mill spreads through early medieval Europe (some six thousand in Domesday, 1086). It saves the hours women
// spent at the hand quern, and it is someone's: the lord's, the community's or a rich family's. The miller takes his
// toll (multure, about a sixteenth; more at a lord's mill), and in folklore he is a cheat. A lord may forbid grinding at
// home (suit of mill) and break the querns, as the abbots of St Albans did, and that is long remembered (Holt 1988).
// The alehouse grows out of the brewing yard where roads meet (Bennett 1996): drink is sold, news and secrets travel,
// fights start, young men gather for a raid, a man drinks away his harvest; a strict faith does not suffer it.
// Honey comes from bee-trees in the old forest (Slavic «бортничество») and from log hives by the yard; mead keeps and is
// the drink of a great feast, wax goes to the shrine. When the forest is felled, the bee-trees go with it.
Object.assign(BUILD_KINDS, {
  mill: { fp: [9, 9], wood: 10, stone: 2, need: 60, life: 30, word: 'мельница', phases: BUILD_KINDS.workshop.phases, repair: BUILD_KINDS.workshop.repair, owners: ['chief', 'family', 'community'], place: ['river', 'road'] },
  tavern: { fp: [12, 10], wood: 7, need: 45, life: 30, word: 'корчма', phases: BUILD_KINDS.house.phases, repair: BUILD_KINDS.house.repair, owners: ['family'], place: ['road', 'edge'] },
  hives: { fp: [5, 3], wood: 1, need: 12, life: 15, word: 'пасека', phases: BUILD_WORK.yardOut, owners: ['family'], place: ['yard'] }
});
BUILD_KINDS.mill.stone ??= 2; BUILD_KINDS.tavern.stone ??= 0; BUILD_KINDS.hives.stone ??= 0;
YARD_OUT.hives = { wood: 1, need: 12, word: 'пасека' };
const MILL_TOLL = { community: 1 / 20, family: 1 / 16, chief: 1 / 10 };
const MILL_OWNER = { community: 'общинная', family: 'частная', chief: 'господская' };
const MILL_OWNER_ACC = { community: 'общинную', family: 'частную', chief: 'господскую' };
const MILL_WORKS = new Set(['mill', 'tavern']);
function millStats(S) { return S.stats.mill || (S.stats.mill = { mills: 0, millChief: 0, millFamily: 0, millCommunity: 0, toll: 0, served: 0, querns: 0, suspect: 0, taverns: 0, tavernSales: 0, drunk: 0, sober: 0, tavernBrawls: 0, tavernClosed: 0, honeyTrees: 0, honeyHives: 0, beeEmpty: 0, mead: 0, wax: 0 }); }
const millOf = g => g && (g.builds || []).find(b => b.kind === 'mill' && b.state !== 'ruin');
const tavernOf = g => g && (g.builds || []).find(b => b.kind === 'tavern' && b.state !== 'ruin' && !b.closed);
const ownerOf = (S, b) => b && b.owner && b.owner.type !== 'community' ? S._a.get(b.owner.id) : null;
// the mill a village grinds at: its own, else a friendly neighbour's within a short cart ride
function millFor(S, g) {
  const own = millOf(g); if (own) return [g, own];
  // КМ1.6: a village with a right to grind at a neighbour's mill grinds there, feud or no feud
  if (g.millRight) { const o = S._g.get(g.millRight), m = o && !o.dead && millOf(o); if (m) return [o, m]; }
  let best = null, bd = 220;
  for (const o of S.groups) { if (o === g || o.dead || !o.home) continue; const m = millOf(o); if (!m) continue; const d = Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y); if (d < bd && (S.hostility[key(g.id, o.id)] || 0) < 0.3) { bd = d; best = [o, m]; } }
  return best;
}
// a field's grain this month, for the toll (from grainIn)
function grainMonthIn(g, v) { g.grainM = (g.grainM || 0) + v; }
/* ---------- starting the works (from jobs) ---------- */
function millSite(S, g) {
  const n = g.members.length;
  // homes first: no mill while families wait for a roof
  if (millOf(g) || !S.river || g.fields.length < (g.monastery ? 4 : 6) || (g.grain || 0) < n * 2 || livingHouses(g).length < (g.wantH || 0) || millFor(S, g)) return null;
  const L = S._a.get(g.leader);
  // who pays and owns: a greedy, ambitious ruler; else a rich family where land is private; else the community
  const rich = g.members.map(id => S._a.get(id)).filter(m => m && m !== L).sort((a, b) => b.wealth - a.wealth)[0];
  let owner = { type: 'community', id: g.id };
  // Б7: a monastery's mill is the brethren's
  if (g.monastery) {}
  else if (L && L.wealth >= 20 && L.ambition > 0.65 && ((g.take || 0) > 0.22 || (g.dynasty && (g.take || 0) > 0.15))) owner = { type: 'chief', id: L.id };
  else if (g.land === 'private' && rich && rich.wealth >= 18) owner = { type: 'family', id: rich.id };
  const site = placeBy(S, g, 'mill'); if (!site) return null;
  if (S.hero && owner.type !== 'community' && willShop(S, g, S._a.get(owner.id), 'mill')) return null; // 58-will
  return { ...site, owner };
}
function tavernSite(S, g) {
  const n = g.members.length; if (tavernOf(g) || n < 20 || livingHouses(g).length < (g.wantH || 0)) return null;
  const brewer = brewersOf(S, g).sort((a, b) => b.wealth - a.wealth)[0]; if (!brewer || brewer.wealth < 8) return null;
  const onRoad = Object.values(S.routes || {}).some(r => r.a === g.id || r.b === g.id) || (S.road && S.road[cellAt(g.home.x, g.home.y)] > 0) || (g.landing && (g.fboats || 0) >= 2);
  if (!onRoad) return null;
  const f = S.faiths && g.faith && S.faiths[g.faith]; if (f && f.zeal === 'fanatic') return null;
  const site = placeBy(S, g, 'tavern'); if (!site) return null;
  if (S.hero && willShop(S, g, brewer, 'tavern')) return null; // 58-will
  return { ...site, owner: { type: 'family', id: brewer.id } };
}
/* ---------- a work is done (from finishSite) ---------- */
function millFinish(S, g, st) {
  const M = millStats(S), b = addBuilding(S, g, st, { owner: st.owner });
  const ow = ownerOf(S, b);
  if (st.kind === 'mill') {
    const t = b.owner.type; M.mills++; M['mill' + t[0].toUpperCase() + t.slice(1)]++;
    if (ow) { ow.wealth -= 8; g.treasury += 8; }
    const first = !S.firstMill; S.firstMill = true;
    const ev = log(S, 'tech', `${first ? 'Первая водяная мельница в мире' : 'Водяная мельница'}: «${g.name}» ставит ${MILL_OWNER_ACC[t]} мельницу на реке`, st.x, st.y, g.hue, { first, why: sent([`зерна с ${g.fields.length} полей больше, чем успевают смолоть ручными жерновами`, ow ? `${ow.name} ${fem(ow, 'платит', 'платит')} за жернова и колесо и будет брать долю муки — ${Math.round(MILL_TOLL[t] * 100)} %` : `мельница общая: доля мельника идёт на её починку`, 'женщины больше не мелют дома часами']), who: ow ? [ow.id] : [], gs: [g.id] }).id;
    b.ev = ev;
    if (ow) bio(S, ow, 'build', `Ставит на реке мельницу и становится ${fem(ow, 'мельником', 'мельничихой')}`, ev);
    if (g.millDeal) dealsMillBuilt(S, g, b, ev); // КМ1.1
    // a lord's mill: grinding at home is forbidden
    // (the ruler who ordered it may have died while it was built: then it is no lord's mill any more)
    if (t === 'chief' && !ow) { b.owner = { type: 'community', id: g.id }; }
    else if (t === 'chief') { b.querns = true; note(S, 'law', `${ow.name} запрещает в «${g.name}» молоть дома: всё зерно — на господскую мельницу`, st.x, st.y, g.hue, { why: 'ручные жернова велено сдать', who: [ow.id], gs: [g.id], causes: [ev] }); for (const id of g.members) { const m = S._a.get(id); if (m && m !== ow) m.res = clamp((m.res || 0) + 0.05, 0, 1); } }
  } else {
    M.taverns++;
    const ev = log(S, 'tech', `В «${g.name}» открывается корчма${ow ? ` ${nameCase(ow, 'genitive')}` : ''}`, st.x, st.y, g.hue, { why: sent([ow ? `${ow.name} варит пиво на всю деревню` : '', 'через деревню ходят люди: здесь сходятся дороги', 'здесь пьют, торгуются, узнают новости и ссорятся']), who: ow ? [ow.id] : [], gs: [g.id] }).id;
    b.ev = ev;
    if (ow) bio(S, ow, 'build', `Открывает корчму`, ev);
  }
}
/* ---------- the monthly round ---------- */
// a mill or a tavern whose owner is gone: to the spouse or the eldest child in the village; else a mill goes to the
// community and a tavern shuts
function buildingHeir(S, g, b) {
  if (!b || b.owner.type === 'community') return;
  const ow = S._a.get(b.owner.id); if (ow && ow.group === g.id) return;
  const prev = S.legends && S.legends.find(p => p.id === b.owner.id) || ow;
  const heir = g.members.map(id => S._a.get(id)).filter(m => m && m.age >= 16 && (m.spouse === b.owner.id || m.father === b.owner.id || m.mother === b.owner.id)).sort((x, y) => (y.spouse === b.owner.id) - (x.spouse === b.owner.id) || y.age - x.age)[0];
  if (heir) { b.owner = { type: b.owner.type === 'chief' && heir.id !== g.leader ? 'family' : b.owner.type, id: heir.id }; bio(S, heir, 'inherit', `Наследует ${BUILD_KINDS[b.kind].word}${prev ? ` от ${nameCase(prev, 'genitive')}` : ''}`); return; }
  if (b.kind === 'mill') { b.owner = { type: 'community', id: g.id }; b.querns = false; }
  else b.closed = S.tick;
}
function millMonth(S, g) {
  if (!g.home || g.dead) return;
  const M = millStats(S), mem = g.members.map(id => S._a.get(id)).filter(Boolean);
  for (const b of g.builds || []) if (MILL_WORKS.has(b.kind) && b.state !== 'ruin' && !b.closed && !familyAwaitHeir(S, b)) buildingHeir(S, g, b);
  // the mill: the toll on this month's grain, to the owner or (a community mill) kept for its upkeep
  const use = millFor(S, g); g.milled = !!use;
  // A season without a harvest still deserves a zero in the owner's books.
  if (S.hero && use?.[0] === g && shopOpen(use[1]) && deciding(S, ownerOf(S, use[1])))
    shopBook(S, S._a.get(S.hero.id), g, use[1]);
  if (use && g.grainM) {
    // the toll is taken on what is ground for eating: at most the month's shares of the village
    const [mg, mb] = use, rate = MILL_TOLL[mb.owner.type], toll = Math.min(g.treasury * 0.2, Math.min(g.grainM, mem.length * 1.6) * rate), ow = ownerOf(S, mb);
    if (toll > 0 && mb.owner.type !== 'community') { g.treasury -= toll; if (ow) ow.wealth += toll; M.toll += toll; }
    if (S.hero && toll > 0 && ow) shopReceipt(S, mg, mb, toll, mg === g ? g.members : []);
    if (mg !== g) { M.served++; g.millAt = mg.id; }
    // the miller is trusted less; now and then the village says he takes more than his share
    const miller = ow || (mb.miller && S._a.get(mb.miller));
    if (miller && mg === g) for (const m of mem) if (m !== miller && rnd(S) < 0.05) bump(m, miller, -0.02);
    if (miller && rnd(S) < 0.012) {
      const farmer = mem.filter(m => m !== miller && m.age >= 20 && m.job === 'farm').sort((a, b) => b.ambition - a.ambition)[0];
      if (farmer) { M.suspect++; const ev = note(S, 'rumor', `В «${g.name}» говорят, что ${fem(miller, 'мельник', 'мельничиха')} ${miller.name} недосыпает муки`, mb.x, mb.y, g.hue, { why: sent([`так считает ${farmer.name}`, `${fem(miller, 'мельник', 'мельничиха')} берёт ${Math.round(rate * 100)} % зерна`, 'мельнику никогда не верят до конца']), who: [farmer.id, miller.id], gs: [g.id], causes: mb.ev ? [mb.ev] : undefined }).id; bond(S, farmer, miller, 'rival', 'обвешивает на мельнице', 0.35, false, ev); }
    }
    // under a lord's mill some still grind at home, and are caught
    if (mb.querns && mg === g && rnd(S) < 0.03) {
      const p = mem.filter(m => m !== ow && m.wealth < 8 && m.sex === 'f' && m.age >= 18)[0];
      if (p && ow) { M.querns++; const fine = Math.min(2, Math.max(0, p.wealth)); p.wealth -= fine; ow.wealth += fine; const ev = note(S, 'law', `У ${nameCase(p, 'genitive')} в «${g.name}» разбивают ручные жернова`, p.x, p.y, g.hue, { why: sent(['молоть дома запрещено', `${ow.name} велит молоть на своей мельнице и брать долю`]), who: [p.id, ow.id], gs: [g.id], causes: mb.ev ? [mb.ev] : undefined }).id; bio(S, p, 'law', 'Ручные жернова разбиты: молоть дома запрещено', ev); bond(S, p, ow, 'enemy', 'разбил мои жернова', 0.45, false, ev); p.res = clamp((p.res || 0) + 0.1, 0, 1); }
    }
  }
  g.grainM = 0;
  // a community mill needs a miller: the most skilled man not already busy ruling
  const own = millOf(g); if (own && own.owner.type === 'community' && !(own.miller && S._a.get(own.miller) && S._a.get(own.miller).group === g.id)) { const m = mem.filter(x => x.sex === 'm' && x.age >= 20 && x.id !== g.leader).sort((a, b) => b.skill - a.skill)[0]; own.miller = m ? m.id : null; }
  tavernMonth(S, g, mem);
  if (seasonOf(S.tick, S.climate) === 3 && S.tick % 90 < 30) beesYear(S, g, mem);
}
function tavernMonth(S, g, mem) {
  const t = tavernOf(g); if (!t || t.state === 'building') return;
  const M = millStats(S), keeper = ownerOf(S, t);
  // a faith that will not suffer drink: a fanatic priest who rules shuts the tavern
  const f = S.faiths && g.faith && S.faiths[g.faith];
  if (f && f.zeal === 'fanatic' && g.priestRule) { t.closed = S.tick; M.tavernClosed++; log(S, 'faith', `Жрец закрывает корчму в «${g.name}»`, t.x, t.y, f.hue, { why: sent([`${faithCase(f, 'nom')} не терпит пьянства`, keeper ? `${keeper.name} теряет своё дело` : '']), who: keeper ? [keeper.id] : [], gs: [g.id], causes: t.ev ? [t.ev] : undefined }); if (keeper) keeper.res = clamp((keeper.res || 0) + 0.2, 0, 1); return; }
  const op = t.familyWork ? familyOperator(S, g, t) : null;
  if (t.familyWork) {
    familyBookAdd(S, t, {});
    t.idleWhy = familyIdle(S, g, t, op);
    if (deciding(S, keeper)) shopBook(S, keeper, g, t);
    if (t.idleWhy) return;
  }
  if (!keeper || keeper.group !== g.id) return;
  // drink is sold; passing traders spend their coin
  let drinkers = mem.filter(m => m !== keeper && m.age >= 16 && m.sex === 'm' && m.wealth > 4 && rnd(S) < 0.35);
  if (t.familyWork) {
    // A cup costs 0.15. The village sells 0.07 of barley to the brewer, who keeps 0.08.
    drinkers = drinkers.filter(m => m !== op.manager && !awayOf(S, m));
    drinkers = drinkers.slice(0, Math.max(0, Math.floor(Math.min(g.grain || 0, g.treasury) / 0.07)));
    const barley = drinkers.length * 0.07;
    // Barley is consumed; the grain part of the actual customer's payment
    // replenishes the village (0.07 of 0.15 per cup). No phantom food.
    g.grain -= barley; g.treasury -= barley;
    g.grain += barley; g.treasury += barley;
    if (!drinkers.length) t.idleWhy = 'Нет посетителей в этот месяц.';
  }
  for (const m of drinkers) { m.wealth -= 0.15; keeper.wealth += 0.08; M.tavernSales++; }
  const passing = t.familyWork ? 0 : 0.3 * Object.values(S.routes || {}).filter(r => r.a === g.id || r.b === g.id).length;
  keeper.wealth += passing;
  let sales = passing + drinkers.length * 0.08;
  // a man with a grievance and no restraint may take to drink; some come back from it
  for (const m of drinkers) if (!m.drunk && (m.res || 0) > 0.5 && (m.coop === undefined || m.coop < 0.4) && rnd(S) < 0.02) { m.drunk = S.tick; M.drunk++; bio(S, m, 'drink', 'Пропадает в корчме и спивается'); const sp = m.spouse && S._a.get(m.spouse); if (sp) bump(sp, m, -0.2); }
  for (const m of mem) if (m.drunk && (!t.familyWork || drinkers.includes(m))) {
    const pay = Math.min(0.5, Math.max(0, m.wealth)); m.wealth -= pay; keeper.wealth += pay * 0.6; m.energy = Math.max(0.1, m.energy - 0.03); m.status = Math.max(0, m.status - 0.05);
    if (m !== keeper) sales += pay * 0.6; // what the keeper drinks isn't a sale
    if (rnd(S) < 0.02 + 0.04 * (m.piety || 0)) { m.drunk = null; M.sober++; bio(S, m, 'drink', 'Бросает пить'); }
  }
  if (t.familyWork) {
    const processed = drinkers.length * 0.07;
    const B = familyBookAdd(S, t, { processed, earned: sales });
    t.processed += processed; t.earned += sales;
    if (processed) { B.reputation++; t.lastBatch = { t: S.tick, worker: op.worker.id, processed, earned: sales, traded: 0 }; }
  }
  if (deciding(S, keeper)) shopReceipt(S, g, t, sales, drinkers.map(m => m.id));
  // a fight over the cups
  if (drinkers.length >= 2 && rnd(S) < 0.05) {
    const hot = drinkers.filter(m => m.ambition > 0.55); const a = (hot.length ? hot : drinkers)[Math.floor(rnd(S) * (hot.length || drinkers.length))];
    const b = drinkers.filter(m => m !== a)[Math.floor(rnd(S) * (drinkers.length - 1))];
    if (a && b) { M.tavernBrawls++; const x = a.bonds && a.bonds[b.id] && (a.bonds[b.id][0] === 'rival' || a.bonds[b.id][0] === 'enemy') ? a.bonds[b.id] : null; brawl(S, g, a, b, x, 'tavern', t.ev); }
  }
}
// once a year, after the harvest: honey from bee-trees in the old forest and from the hives in the yards
function beesYear(S, g, mem) {
  const M = millStats(S), trees = Math.min(6, matureNear(S, g, 150)), had = g.honeyTrees || 0;
  g.honeyTrees = trees;
  if (had >= 2 && trees === 0) { M.beeEmpty++; note(S, 'forest', `Борти «${g.name}» опустели: старый лес вокруг сведён`, g.home.x, g.home.y, g.hue, { why: 'пчёлы жили в дуплах старых деревьев; деревьев не стало — не стало и мёда', gs: [g.id], causes: g.forestCut ? [g.forestCut] : undefined }); }
  let honey = 0;
  if (trees) {
    // the bee-tree keepers: the two families with the most hands in the forest
    const keepers = mem.filter(m => m.sex === 'm' && m.age >= 18 && m.age < 60).sort((a, b) => ((b.xp && b.xp.gather) || 0) - ((a.xp && a.xp.gather) || 0)).slice(0, 2);
    for (const k of keepers) { const h = trees * 0.35; k.wealth += h; honey += h; M.honeyTrees += h; }
  }
  for (const h of livingHouses(g)) if (h.out && h.out.hives) { const ow = h.owner && S._a.get(h.owner); if (ow && ow.group === g.id) { ow.wealth += 1.2; honey += 1.2; M.honeyHives += 1.2; } }
  g.honey = Math.min(g.members.length, (g.honey || 0) + honey * 0.5);
  // wax for the shrine: the faithful are the more devout for the candles
  if (g.shrine && g.honey >= 1) { g.honey -= 0.5; M.wax++; for (const m of mem) if (g.faith && m.faith === g.faith) m.piety = Math.min(1, (m.piety || 0.5) + 0.01); }
}
// mead at the harvest feast, where there is honey: the host's renown grows the more
function meadAt(S, g, guests, host) {
  const need = guests.length * 0.05; if ((g.honey || 0) < need || guests.length < 4) return false;
  g.honey -= need; millStats(S).mead++;
  for (let i = 0; i < guests.length; i++) { const a = guests[i], b = guests[(i + 1) % guests.length]; if (a !== b) { bump(a, b, 0.01); bump(b, a, 0.01); } }
  if (host) host.status += 0.5;
  return true;
}
// for the observer
function millView(S, g) {
  if (!g) return null;
  const m = millOf(g), t = tavernOf(g), use = millFor(S, g);
  return {
    mill: m ? { owner: m.owner.type, word: MILL_OWNER[m.owner.type], miller: ((ownerOf(S, m) || (m.miller && S._a.get(m.miller))) || {}).name || null, toll: Math.round(MILL_TOLL[m.owner.type] * 100), querns: !!m.querns } : null,
    grindsAt: use && use[0] !== g ? use[0].name : null,
    tavern: t ? { keeper: (ownerOf(S, t) || {}).name || null, drunk: g.members.filter(id => (S._a.get(id) || {}).drunk).length } : null,
    honey: Math.round((g.honey || 0) * 10) / 10, beeTrees: g.honeyTrees || 0
  };
}
