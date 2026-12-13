/* ---------- Б6: power and fortifications — from the watchtower to the wooden castle ---------- */
// The ladder grows with danger and with power. A watchtower where raiders come: the village is not caught asleep. A bank
// and ditch thrown up behind the palisade where raids come again and again. A hillfort on a height that several friendly
// villages share as a refuge: in a raid the people and their stores go up there (the Slavic «городище», the ringforts of
// the north; Brather 2001). And the motte-and-bailey castle of a lord with tributaries, raised in weeks by their forced
// labour (the corvée, Higham & Barker 1992): it doubles his defence and lets him take more, and it is the first thing
// that rebels storm and burn. The data goes to the map (Gemini); the rules are here.
Object.assign(BUILD_KINDS, {
  tower: { fp: [5, 5], wood: 4, stone: 0, need: 25, life: 25, word: 'дозорная вышка', phases: BUILD_KINDS.workshop.phases, repair: BUILD_KINDS.workshop.repair, owners: ['community'], place: ['edge'] },
  rampart: { fp: [40, 4], wood: 0, stone: 0, need: 140, life: 80, word: 'вал и ров', phases: [['dig', 0.6], ['bank', 0.95], ['finish', 1]], owners: ['community'], place: ['edge'] },
  hillfort: { fp: [40, 40], wood: 12, stone: 0, need: 220, life: 60, word: 'городище', phases: [['dig', 0.45], ['bank', 0.8], ['posts', 1]], repair: BUILD_KINDS.workshop.repair, owners: ['chief', 'community'], place: ['hill'] },
  castle: { fp: [24, 24], wood: 12, stone: 0, need: 420, life: 50, word: 'деревянный замок на насыпи', phases: [['motte', 0.5], ['bailey', 0.8], ['tower', 1]], repair: BUILD_KINDS.workshop.repair, owners: ['chief'], place: ['center'] }
});
const FORT_WORKS = new Set(['tower', 'rampart', 'hillfort', 'castle']);
function fortStats(S) { return S.stats.forts || (S.stats.forts = { tower: 0, rampart: 0, hillfort: 0, castle: 0, corveeMonths: 0, refuge: 0, stormed: 0, castleDefence: 0, hoarded: 0, gifts: 0, giftsGiven: 0, stingy: 0, hoardLooted: 0, hoardSeized: 0 }); }
const fortOf = (g, kind) => g && (g.builds || []).find(b => b.kind === kind && b.state !== 'ruin');
// the hillfort that shelters a village: its own, or one of an ally, of its state or of its people within reach
function refugeFor(S, g) {
  let best = null, bd = 320;
  for (const o of S.groups) {
    if (!o.home || o.dead) continue; const h = fortOf(o, 'hillfort'); if (!h) continue;
    if (o !== g && !allied(S, o.id, g.id) && !(g.state && g.state === o.state) && !(g.people && g.people === o.people)) continue;
    const d = Math.hypot(h.x - g.home.x, h.y - g.home.y); if (d < bd) { bd = d; best = h; }
  }
  return best;
}
// the defence a village's works add (from defence): a tower forewarns, a rampart makes the palisade count for more, a
// castle doubles the lord's defence
function fortDefence(S, g, covered) {
  let k = 1;
  if (fortOf(g, 'tower')) k *= 1.15;
  if (covered && fortOf(g, 'rampart')) k *= 1.6 / 1.35;
  if (fortOf(g, 'castle')) { k *= 2; fortStats(S).castleDefence++; }
  return k;
}
/* ---------- starting the works (from jobs) ---------- */
function fortSite(S, g, threat) {
  const n = g.members.length, L = S._a.get(g.leader); if (!L || !g.home) return null;
  // homes first, as for the mill (Б3б)
  if (livingHouses(g).length < (g.wantH || 0)) return null;
  const vassals = S.groups.filter(o => !o.dead && o.home && o.lord === g.id);
  // a castle: a lord with two tributaries or more, of a ruling line or ambitious, with the timber
  if (!fortOf(g, 'castle') && vassals.length >= 2 && (g.dynasty || L.ambition > 0.6) && g.wood >= BUILD_KINDS.castle.wood + 4) {
    const site = placeBy(S, g, 'castle') || null;
    if (site) return { ...site, owner: { type: 'chief', id: L.id }, corvee: vassals.map(v => v.id) };
  }
  // a hillfort: a village under threat, strong enough and with friends to share it, where none shelters it yet
  if (!refugeFor(S, g) && threat > 0.5 && n >= 20 && g.wood >= BUILD_KINDS.hillfort.wood + 6 && S.groups.some(o => o !== g && o.home && !o.dead && (allied(S, o.id, g.id) || (g.people && o.people === g.people)))) {
    // on a hill if there is one near, else a ring of bank and ditch on open ground
    const t = placeBy(S, g, 'tower'), site = placeBy(S, g, 'hillfort') || (t && { ...t, kind: 'hillfort', need: BUILD_KINDS.hillfort.need }); if (site) return { ...site, owner: { type: 'chief', id: L.id } };
  }
  // a bank and ditch behind the palisade where raids keep coming
  if (!fortOf(g, 'rampart') && g.fortifications && g.fortifications.length && n >= 18 && (S.tick - (g.raided || -1e9) < 360 * 5 || threat > 0.9)) {
    const w = g.fortifications[0], mid = w.segments && w.segments[0] ? { x: (w.segments[0].a.x + w.segments[0].b.x) / 2, y: (w.segments[0].a.y + w.segments[0].b.y) / 2 } : g.home;
    return { kind: 'rampart', x: mid.x, y: mid.y, angle: 0, prog: 0, need: BUILD_KINDS.rampart.need };
  }
  // a watchtower where danger is near
  if (!fortOf(g, 'tower') && threat > 0.4 && n >= 10 && g.wood >= BUILD_KINDS.tower.wood + 4) {
    const site = placeBy(S, g, 'tower'); if (site) return site;
  }
  return null;
}
/* ---------- the tribute treasury and the gifts to the retinue ---------- */
// Part of the tribute is not eaten: it is kept as the lord's treasure — fine tools, cloth, silver (here counted in grain).
// A lord is a ring-giver: once a year he gives from it to his warriors and binds them to him (Beowulf's «hringa
// bryttan»; Mauss 1925 on the gift). A stingy lord hoards, and his retinue grumbles. In a coup the treasure is seized; a
// victor carries it off.
function fortHoard(S, lord, f) { const h = f * 0.3; lord.treasury -= h; lord.hoard = (lord.hoard || 0) + h; fortStats(S).hoarded += h; }
function retinueOf(S, g, L) { return g.members.map(id => S._a.get(id)).filter(m => m && m !== L && m.age >= 16 && m.age < 55 && !m.captive && !m.thrall && (m.job === 'guard' || (m.xp && m.xp.guard >= 0.5))).sort((a, b) => ((b.xp && b.xp.guard) || 0) - ((a.xp && a.xp.guard) || 0)).slice(0, 8); }
function hoardYear(S, g) {
  const L = S._a.get(g.leader); if (!L || (g.hoard || 0) < 3) return;
  const F = fortStats(S), ret = retinueOf(S, g, L); if (!ret.length) return;
  const share = clamp(0.25 + 0.5 * L.coop - 0.3 * Math.max(0, L.ambition - 0.5), 0.1, 0.8), give = g.hoard * share;
  g.hoard -= give; F.gifts++; F.giftsGiven += give;
  for (const m of ret) { m.wealth += give / ret.length; bump(m, L, 0.03 + 0.1 * share); m.res = clamp((m.res || 0) - 0.05 * share, 0, 1); }
  if (share < 0.3) {
    F.stingy++; for (const m of ret) m.res = clamp((m.res || 0) + 0.05, 0, 1);
    if (g.hoard > 20 && !g.stingyT) { g.stingyT = S.tick; note(S, 'gov', `${L.name} копит казну дани, дружина в «${g.name}» ропщет`, g.home.x, g.home.y, g.hue, { why: sent([`в казне ${Math.round(g.hoard)} ${pl(Math.round(g.hoard), 'мера', 'меры', 'мер')} добра`, 'вождь дарит воинам мало', 'щедрого вождя любят, скупого терпят']), who: [L.id], gs: [g.id] }); }
  } else if (give >= 4) note(S, 'gov', `${L.name} ${fem(L, 'одаривает', 'одаривает')} дружину из казны дани`, g.home.x, g.home.y, g.hue, { why: sent([`${ret.length} ${pl(ret.length, 'воин получает', 'воина получают', 'воинов получают')} дары`, 'щедрый вождь крепко держит своих людей']), who: [L.id].concat(ret.map(m => m.id)), gs: [g.id] });
}
// a victor carries off the beaten lord's treasure (from battle)
function hoardLoot(S, A, B) { if (!(B.hoard > 0)) return; const t = B.hoard * 0.6; B.hoard -= t; A.hoard = (A.hoard || 0) + t; fortStats(S).hoardLooted += t; }
/* ---------- the corvée: tributaries build the lord's castle (monthly) ---------- */
function fortMonth(S, g) {
  if (S.tick % 360 < 30 && g.home && !g.dead) hoardYear(S, g);
  const st = g.site; if (!st || st.kind !== 'castle' || !st.corvee) return;
  const F = fortStats(S); let hands = 0;
  for (const vid of st.corvee) {
    const V = S._g.get(vid); if (!V || V.dead || V.lord !== g.id) continue;
    const adults = V.members.map(id => S._a.get(id)).filter(m => m && m.age >= 16 && m.age < 55);
    hands += adults.length;
    for (const m of adults) { m.energy = Math.max(0.1, m.energy - 0.03); m.res = clamp((m.res || 0) + 0.04, 0, 1); }
    const VL = S._a.get(V.leader), GL = S._a.get(g.leader); if (VL && GL) bump(VL, GL, -0.03);
  }
  if (hands) { st.prog = Math.min(st.need, st.prog + hands * 0.5); F.corveeMonths++; if (st.prog >= st.need) finishSite(S, g); }
}
/* ---------- a work is done (from finishSite) ---------- */
function fortFinish(S, g, st) {
  const F = fortStats(S); F[st.kind]++;
  const b = addBuilding(S, g, st, st.owner ? { owner: st.owner } : {});
  const L = S._a.get(g.leader);
  if (st.kind === 'tower') { note(S, 'tech', `«${g.name}» ставит дозорную вышку`, st.x, st.y, g.hue, { why: 'соседи опасны: теперь врага увидят издалека', gs: [g.id] }); return; }
  if (st.kind === 'rampart') { log(S, 'tech', `«${g.name}» насыпает вал и копает ров за частоколом`, st.x, st.y, g.hue, { why: sent(['набеги повторяются', 'частокол за валом держит вдвое дольше']), gs: [g.id] }); return; }
  if (st.kind === 'hillfort') { b.ev = log(S, 'tech', `«${g.name}» ставит городище на холме`, st.x, st.y, g.hue, { why: sent(['вал и частокол на высоте', 'в набег туда уходят люди с запасами — свои и союзники']), who: L ? [L.id] : [], gs: [g.id] }).id; return; }
  // the castle
  const vs = (st.corvee || []).map(id => S._g.get(id)).filter(Boolean);
  b.corvee = vs.map(v => v.id);
  b.ev = log(S, 'tech', `${L ? L.name : `«${g.name}»`} ${L ? fem(L, 'достраивает', 'достраивает') : 'достраивает'} замок на насыпи в «${g.name}»`, st.x, st.y, g.hue, { why: sent([`строили руками данников: ${vs.map(v => `«${v.name}»`).join(', ')}`, 'насыпь, двор за частоколом и башня', 'теперь господин берёт больше и не боится соседей']), who: L ? [L.id] : [], gs: [g.id].concat(vs.map(v => v.id)) }).id;
  if (L) { L.status += 2; bio(S, L, 'build', 'Достраивает замок на насыпи', b.ev); }
  for (const v of vs) v.tribRate = Math.max(v.tribRate || 0.02, 0.026);
}
// a tributary throws off the yoke (from tribute): those who raised the castle may storm it
function fortRevolt(S, g, lord, ev) {
  const c = fortOf(lord, 'castle'); if (!c || !(c.corvee || []).includes(g.id) || rnd(S) > 0.3) return;
  c.state = 'ruin'; S._walkingBuildings = null; fortStats(S).stormed++; refreshBuildViews(lord);
  log(S, 'revolt', `Восставшие из «${g.name}» штурмуют и жгут замок «${lord.name}»`, c.x, c.y, g.hue, { why: sent(['этот замок они сами насыпали на барщине', 'первым горит то, что строили из-под палки']), gs: [g.id, lord.id], causes: ev ? [ev] : undefined });
}
// a coup in a castle's village: the castle may burn with the old ruler's power
function fortCoup(S, g, ev) {
  // the treasure: half is scattered among the rebels, the rest the new ruler keeps
  if ((g.hoard || 0) > 2) { const L = S._a.get(g.leader), half = g.hoard * 0.5, mem = g.members.map(id => S._a.get(id)).filter(m => m && m !== L && m.age >= 16); for (const m of mem) m.wealth += half / Math.max(1, mem.length); g.hoard -= half; fortStats(S).hoardSeized += half; }
  const c = fortOf(g, 'castle'); if (!c || rnd(S) > 0.25) return;
  c.state = 'ruin'; S._walkingBuildings = null; fortStats(S).stormed++; refreshBuildViews(g);
  log(S, 'revolt', `При перевороте в «${g.name}» горит замок`, c.x, c.y, g.hue, { why: 'замок был опорой свергнутой власти', gs: [g.id], causes: ev ? [ev] : undefined });
}
// for the observer
function fortView(S, g) {
  if (!g) return null;
  const r = refugeFor(S, g);
  return { hoard: Math.round(g.hoard || 0), tower: !!fortOf(g, 'tower'), rampart: !!fortOf(g, 'rampart'), hillfort: !!fortOf(g, 'hillfort'), castle: (() => { const c = fortOf(g, 'castle'); return c ? { corvee: (c.corvee || []).map(id => (S._g.get(id) || {}).name).filter(Boolean) } : null; })(), refuge: r ? { x: r.x, y: r.y } : null, building: g.site && FORT_WORKS.has(g.site.kind) ? g.site.kind : null };
}
