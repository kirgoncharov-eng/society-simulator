/* ---------- Б5: places of meeting — the bath, the assembly ground, the fair, the games, the winter evenings ---------- */
// The bathhouse (the Slavic «баня», the Norse sauna) keeps the body clean and was part of rites before a wedding and
// after a birth: fewer fall sick. The assembly ground — a ring of stones, an old oak, a mound — is where the village
// meets as one (the thing, the «вече»); where the assembly rules it holds the village together, under a tyrant it is
// overgrown; once a year a people's villages meet there too and settle their quarrels. The fair is held on neutral
// ground between trading villages after the harvest, under a peace of the fair: goods change hands, news travels and
// matches are made between villages (Hodges 1982 on emporia; seasonal fairs). At the harvest feast the young men
// compete; the winner is the talk of the girls. On winter evenings the young women spin together and talk.
Object.assign(BUILD_KINDS, {
  bath: { fp: [6, 5], wood: 3, stone: 0, need: 25, life: 25, word: 'баня', phases: BUILD_KINDS.house.phases, repair: BUILD_KINDS.house.repair, owners: ['community'], place: ['river', 'edge'] },
  inn: { fp: [14, 9], wood: 6, stone: 0, need: 50, life: 30, word: 'постоялый двор', phases: BUILD_KINDS.house.phases, repair: BUILD_KINDS.house.repair, owners: ['family'], place: ['road', 'shore'] },
  thing: { fp: [14, 14], wood: 0, stone: 0, need: 20, life: 200, word: 'место схода', phases: [['clear', 0.4], ['stones', 1]], owners: ['community'], place: ['edge'] }
});
const MEET_WORKS = new Set(['bath', 'thing', 'inn']);
function meetStats(S) { return S.stats.meet || (S.stats.meet = { baths: 0, things: 0, overgrown: 0, peopleThings: 0, fairs: 0, fairsHeld: 0, fairMarriages: 0, games: 0, championWed: 0, inns: 0, innsReopened: 0, innGuests: 0, innPaid: 0 }); }
const buildOf = (g, kind) => g && (g.builds || []).find(b => b.kind === kind && b.state !== 'ruin');
/* ---------- starting the works (from jobs) ---------- */
function meetSite(S, g) {
  const n = g.members.length; if (!g.home || livingHouses(g).length < (g.wantH || 0)) return null;
  if (!buildOf(g, 'bath') && n >= 10 && g.wood >= BUILD_KINDS.bath.wood + 6) {
    const t = placeBy(S, g, 'tower'), site = placeBy(S, g, 'bath') || (t && { ...t, kind: 'bath', need: BUILD_KINDS.bath.need });
    if (site) return site;
  }
  // the assembly ground: where the village is ruled by its assembly or a council, or has a court of custom
  if (!buildOf(g, 'thing') && n >= 12 && (g.gov === 'assembly' || (g.depth || 1) >= 2 || (g.cases || []).length >= 3)) {
    const t = placeBy(S, g, 'tower'), site = placeBy(S, g, 'thing') || (t && { ...t, kind: 'thing', need: BUILD_KINDS.thing.need });
    if (site) return site;
  }
  // the inn: where merchants come and go — on three trade roads or more, or at a landing with boats and two roads — a
  // family that can afford it opens one, a tavern-keeper first; one inn serves the roads for a day's walk around
  if (!innOf(g) && !buildOf(g, 'inn') && n >= 15 && g.wood >= BUILD_KINDS.inn.wood + 6) {
    const roads = Object.values(S.routes || {}).filter(r => (r.a === g.id || r.b === g.id) && r.n >= 2).length;
    const near = S.groups.some(o => o !== g && o.home && !o.dead && innOf(o) && Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y) < 300);
    if (!near && (roads >= 3 || (g.landing && (g.fboats || 0) >= 2 && roads >= 2))) {
      const tv = (g.builds || []).find(b => b.kind === 'tavern' && b.state !== 'ruin'), tk = tv && tv.owner && S._a.get(tv.owner.id);
      const host = tk && tk.group === g.id ? tk : g.members.map(id => S._a.get(id)).filter(m => m && m.age >= 20 && m.id !== g.leader && m.wealth >= 10).sort((a, b) => b.wealth - a.wealth)[0];
      const site = host && (placeBy(S, g, 'inn') || placeBy(S, g, 'tavern'));
      if (site && !(S.hero && willShop(S, g, host, 'inn'))) return { ...site, kind: 'inn', need: BUILD_KINDS.inn.need, owner: { type: 'family', id: host.id } };
    }
  }
  return null;
}
const innOf = g => { const b = buildOf(g, 'inn'); return b && !b.closed ? b : null; };
// a merchant on the road (from caravans): at a village with an inn, once a trip, he stays the night and pays; the keeper
// hears the news from afar and gets to know him
function innStop(S, a, c, A) {
  if (c.inn) return;
  for (const H of S.groups) {
    if (!H.home || H.dead || H === A || (S.hostility[key(H.id, A.id)] || 0) >= 0.6) continue;
    const b = innOf(H); if (!b || !walkedNear(a, H.home, 120)) continue;
    const k = b.owner && S._a.get(b.owner.id); c.inn = H.id;
    const pay = Math.min(0.4, Math.max(0, a.wealth)); a.wealth -= pay; a.energy = Math.min(1, a.energy + 0.1);
    if (k && k.group === H.id) { k.wealth += pay + 0.2; k.status += 0.02; bump(a, k, 0.04); bump(k, a, 0.04); } else H.treasury += pay;
    const M = meetStats(S); M.innGuests++; M.innPaid += pay; return;
  }
}
// merchants prefer to trade where they can stay the night (from tradeMonth)
const innPull = B => innOf(B) ? 0.2 : 0;
function meetFinish(S, g, st) {
  const M = meetStats(S), b = addBuilding(S, g, st);
  if (st.kind === 'bath') { M.baths++; note(S, 'tech', `В «${g.name}» ставят баню`, st.x, st.y, g.hue, { why: sent(['париться — чище и здоровее', 'перед свадьбой невесту ведут в баню, после родов — мать']), gs: [g.id] }); return; }
  if (st.kind === 'inn') {
    M.inns++; if (st.owner) b.owner = st.owner; const k = st.owner && S._a.get(st.owner.id);
    b.ev = note(S, 'market', `${k ? `${k.name} ${fem(k, 'открывает', 'открывает')}` : `В «${g.name}» открывают`} постоялый двор${k ? ` в «${g.name}»` : ''}`, st.x, st.y, g.hue, { why: sent(['через деревню идут купцы и лодки', 'путнику нужен ночлег, стойло и горячая еда', 'хозяин слышит новости со всего острова']), who: k ? [k.id] : [], gs: [g.id] }).id;
    if (k) bio(S, k, 'build', 'Открывает постоялый двор', b.ev);
    return;
  }
  M.things++;
  b.ev = log(S, 'gov', `«${g.name}» ставит камни места схода`, st.x, st.y, g.hue, { why: sent([g.gov === 'assembly' ? 'деревня решает дела сходом' : 'спорные дела теперь судят при всех', 'здесь собираются все взрослые', 'место держит деревню вместе']), gs: [g.id] }).id;
}
/* ---------- the monthly round ---------- */
function meetMonth(S, g) {
  if (!g.home || g.dead) return;
  const M = meetStats(S);
  g.bath = !!buildOf(g, 'bath');
  const inn = innOf(g); if (inn) buildingHeir(S, g, inn); // the inn passes to the keeper's family or shuts
  // a shut inn is taken up by another family that can afford it
  const shut = (g.builds || []).find(b => b.kind === 'inn' && b.state !== 'ruin' && b.closed);
  if (shut && S.tick % 360 < 30) {
    const k = g.members.map(id => S._a.get(id)).filter(m => m && m.age >= 20 && m.id !== g.leader && m.wealth >= 10 && !m.captive && !m.thrall).sort((a, b) => b.wealth - a.wealth)[0];
    if (k) { delete shut.closed; shut.owner = { type: 'family', id: k.id }; k.wealth -= 4; M.innsReopened = (M.innsReopened || 0) + 1; bio(S, k, 'build', 'Берёт пустующий постоялый двор'); note(S, 'market', `${k.name} снова открывает постоялый двор в «${g.name}»`, shut.x, shut.y, g.hue, { why: 'двор стоял без хозяина', who: [k.id], gs: [g.id] }); }
  }
  // the assembly ground overgrows under a tyrant and is cleared again when the assembly meets once more
  const th = buildOf(g, 'thing');
  if (th) {
    const tyr = g.tyr && S.tick - g.tyr.t < 360 * 10 && g.gov !== 'assembly';
    if (tyr && !th.overgrown && S.tick - g.tyr.t > 360 * 3) { th.overgrown = S.tick; M.overgrown++; note(S, 'gov', `Место схода «${g.name}» зарастает травой`, th.x, th.y, g.hue, { why: 'при нынешнем вожде сход не собирают', gs: [g.id], causes: g.tyr.ev ? [g.tyr.ev] : undefined }); }
    else if (!tyr && th.overgrown) { th.overgrown = 0; note(S, 'gov', `Место схода «${g.name}» снова расчищают`, th.x, th.y, g.hue, { why: 'деревня снова решает дела вместе', gs: [g.id] }); }
  }
  g.thingAlive = !!(th && !th.overgrown);
}
// once a year after the harvest: the games at the feast, the people's assembly, the fair
function meetYear(S) {
  const M = meetStats(S);
  // the people's assembly: the villages of one people meet at the ground of the biggest of them
  for (const p of S.peoples || []) {
    const vs = p.villages.map(id => S._g.get(id)).filter(g => g && g.home && !g.dead); if (vs.length < 2) continue;
    const host = vs.slice().sort((a, b) => b.members.length - a.members.length)[0], th = buildOf(host, 'thing'); if (!th || th.overgrown) continue;
    M.peopleThings++;
    for (let i = 0; i < vs.length; i++) for (let j = i + 1; j < vs.length; j++) { const k = key(vs[i].id, vs[j].id); if (S.hostility[k]) S.hostility[k] *= 0.8; const a = S._a.get(vs[i].leader), b = S._a.get(vs[j].leader); if (a && b) { bump(a, b, 0.05); bump(b, a, 0.05); } }
    note(S, 'gov', `Сход народа ${p.self} у камней «${host.name}»: ${vs.length} ${pl(vs.length, 'деревня', 'деревни', 'деревень')}`, th.x, th.y, host.hue, { why: 'раз в год вожди и старейшины своих деревень собираются вместе; старые обиды разбирают при всех', gs: vs.map(g => g.id) });
  }
  // fairs: on neutral ground between two villages that trade a lot; one per pair, held each autumn
  S.fairs ||= [];
  for (const k in S.routes || {}) {
    const r = S.routes[k]; if (r.n < 4) continue;
    const A = S._g.get(r.a), B = S._g.get(r.b); if (!A || !B || A.dead || B.dead || !A.home || !B.home) continue;
    const x = (A.home.x + B.home.x) / 2, y = (A.home.y + B.home.y) / 2, c = cellAt(x, y);
    // one fair serves a whole district: no new one within a day's walk of another
    if (S.fairs.some(f => Math.hypot(f.x - x, f.y - y) < 250)) continue;
    if (!'grfh'.includes(S.ter[c] || '') || (S.own && S.own[c] && S.own[c] !== A.id && S.own[c] !== B.id)) continue;
    S.fairs.push({ id: (S.fairId = (S.fairId || 0) + 1), a: A.id, b: B.id, x, y, born: S.tick, last: 0, name: `Торжище «${A.name}» и «${B.name}»` }); M.fairs++;
  }
  for (const f of S.fairs) {
    const A = S._g.get(f.a), B = S._g.get(f.b); if (!A || !B || A.dead || B.dead) { f.gone = true; continue; }
    // who comes: the two hosts and every village within a walk that trades with either of them
    // each village goes to the nearest fair it can reach
    const nearest = g => S.fairs.filter(o => !o.gone).reduce((b, o) => !b || Math.hypot(o.x - g.home.x, o.y - g.home.y) < Math.hypot(b.x - g.home.x, b.y - g.home.y) ? o : b, null);
    const come = S.groups.filter(g => g.home && !g.dead && nearest(g) === f && (g === A || g === B || ((S.routes[key(g.id, A.id)] || S.routes[key(g.id, B.id)]) && Math.hypot(g.home.x - f.x, g.home.y - f.y) < 350)));
    if (come.length < 2) continue;
    f.last = S.tick; f.came = come.map(g => g.id); M.fairsHeld++;
    if (come.some(g => g.familyWorks)) familyFairTrade(S, f, come);
    for (let i = 0; i < come.length; i++) for (let j = i + 1; j < come.length; j++) { const k = key(come[i].id, come[j].id); S.truce[k] = Math.max(S.truce[k] || 0, S.tick + 60); if (S.routes[k]) S.routes[k].n++; }
    if (f.last && !f.told) { f.told = true; log(S, 'market', `Первое торжище между «${A.name}» и «${B.name}»`, f.x, f.y, A.hue, { why: sent(['деревни часто меняются товаром', 'на ничьей земле, после жатвы', 'на время торга оружие не поднимают']), gs: come.map(g => g.id) }); }
  }
  S.fairs = S.fairs.filter(f => !f.gone);
}
// at the harvest feast (from harvestFeast): the young men compete; the winner is the village's champion for a year
function gamesAt(S, g, mem) {
  if (mem.length < 12) return;
  const young = mem.filter(m => m.sex === 'm' && m.age >= 16 && m.age < 30);
  if (young.length < 3) return;
  const champ = young.slice().sort((a, b) => (b.skill * b.energy + 0.3 * b.ambition) - (a.skill * a.energy + 0.3 * a.ambition))[0];
  champ.status += 1; champ.rep = clamp((champ.rep || 0) + 0.05, -1, 1); g.champion = { id: champ.id, t: S.tick }; meetStats(S).games++;
  bio(S, champ, 'games', 'Побеждает в состязаниях на игрищах праздника урожая');
}
// the match: a girl looks kindly on the champion of the games, and on a lad met at the fair this autumn
function meetPull(S, f, m) {
  let v = 0; const gm = S._g.get(m.group), gf = S._g.get(f.group);
  if (gm && gm.champion && gm.champion.id === m.id && S.tick - gm.champion.t < 360) v += 0.3;
  if (gm && gf && gm !== gf && fairTogether(S, gm, gf)) v += 0.35;
  return v;
}
function fairTogether(S, a, b) { return (S.fairs || []).some(f => f.came && S.tick - f.last < 150 && f.came.includes(a.id) && f.came.includes(b.id)); }
// a wedding (from marry): count the matches made at fairs and the champions married
function meetWedding(S, f, m) {
  const M = meetStats(S), gm = S._g.get(m.group), gf = S._g.get(f.group);
  if (gm && gf && gm !== gf && fairTogether(S, gm, gf)) M.fairMarriages++;
  if (gm && gm.champion && gm.champion.id === m.id && S.tick - gm.champion.t < 360) M.championWed++;
}
// winter evenings: the young women spin together and talk (for the gossip)
function spinningBee(S, g) { if (!g || seasonOf(S.tick, S.climate) !== 0) return false; let n = 0; for (const id of g.members) { const a = S._a.get(id); if (a && a.sex === 'f' && a.age >= 14 && a.age < 30) n++; } return n >= 4; }
// for the observer
function meetView(S, g) {
  if (!g) return null;
  const th = buildOf(g, 'thing'), fairs = (S.fairs || []).filter(f => f.a === g.id || f.b === g.id || (f.came || []).includes(g.id));
  const inn = innOf(g);
  return { inn: inn ? { keeper: ((inn.owner && S._a.get(inn.owner.id)) || {}).name || null } : null, bath: !!buildOf(g, 'bath'), thing: th ? { overgrown: !!th.overgrown } : null, champion: g.champion && S.tick - g.champion.t < 360 ? (S._a.get(g.champion.id) || {}).name || null : null, fairs: fairs.map(f => ({ name: f.name, x: f.x, y: f.y, last: f.last, came: (f.came || []).length })) };
}
