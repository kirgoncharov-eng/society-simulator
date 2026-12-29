/* ---------- «Строю сам»: the hero chooses what to raise and where (docs/HERO.md, «Строю сам») ---------- */
// The village builds by its own needs (34-, 54-, jobs), and the player only watched it. Here the hero raises things of
// his own: he picks the kind and the very spot on the map, brings the logs, works at it in the evenings with his
// household, may hire a pair of hands or call the neighbours to a «толока». What stands is a real building of
// g.builds (owner — his family): people walk round it, others may not build there, it ages like the rest. And where it
// stands matters, because people really walk there: the women go to the nearest well, the children to the swing.
// Nothing here happens without the hero: every hook asks S.hero first, dice are dramaRoll, never S.rng.
// The life of what is built is in 58-raise-life.js, the screen — src/ui/49-raise.js, the forms — 18-raise-forms.js.
Object.assign(BUILD_KINDS, {
  swing: { fp: [8, 4], wood: 2, stone: 0, need: 4, life: 14, word: 'качели', phases: BUILD_WORK.yardOut, repair: PUBLIC_MEND, owners: ['family'], place: ['yard'] },
  larder: { fp: [6, 6], wood: 6, stone: 0, need: 16, life: 32, word: 'свой амбар', phases: BUILD_WORK.yardOut, repair: PUBLIC_MEND, owners: ['family'], place: ['yard'] }
});
// work: the evenings of one man; near: how far from the site a neighbour minds it
const RAISE = {
  swing: { nom: 'качели', acc: 'качели', gen: 'качелей', work: 4, near: 17, mind: 'визг под окнами до ночи', give: 'Сюда сбегутся дети со всей деревни, а вечером придут молодые.' },
  well: { nom: 'колодец', acc: 'колодец', gen: 'колодца', work: 13, give: 'За водой будут ходить к вам. А у колодца говорят обо всём.' },
  bath: { nom: 'баня', acc: 'баню', gen: 'бани', work: 14, near: 19, mind: 'дым в окна и искры на крышу', give: 'Дома меньше болеют. А позвать в баню врага — лучший способ помириться.' },
  larder: { nom: 'свой амбар', acc: 'амбар', gen: 'амбара', work: 16, give: 'Мыши не достанут. В голодную весну просить придут к вам, а не к вождю.' }
};
const RAISE_K = Object.keys(RAISE);
const RAISE_FAR = 72;            // farther than this from his own door he does not build
const RAISE_YARD = 27;           // his own yard; beyond it the land is common, and the chief has a word
const RAISE_LOG = 1.5;           // logs brought in a day
const RAISE_HIRE = 3;            // grain for a hired neighbour, till the work is done
const TOLOKA_DAYS = 3;           // the street works for three days running
const TOLOKA_FOOD = 0.5;         // grain a guest of the toloka eats
const raiseOn = S => !!(S.hero && S.hero.raise);
const raiseN = v => String(Math.round(v * 10) / 10).replace('.', ',');
const raiseLogs = v => { const r = Math.round(v * 10) / 10, n = Math.round(r); return `${raiseN(r)} ${r === n ? pl(n, 'бревно', 'бревна', 'брёвен') : 'бревна'}`; };
const raisedIn = (g, k) => ((g && g.builds) || []).filter(b => b.raised && b.state !== 'ruin' && (!k || b.kind === k));
const raiseFace = (p, d) => ({ x: p.x - Math.sin(p.angle) * d, y: p.y + Math.cos(p.angle) * d }); // the open side: the door

function raiseHero(S) {
  const a = heroDeciding(S), g = a && a.group && S._g.get(a.group);
  if (!a) return { why: 'строит сам герой' };
  if (!g || !g.home || g.dead) return { a, why: 'сперва нужна деревня: на дороге не строят' };
  if (a.age < 14) return { a, g, why: 'рано: топор ещё тяжёл' };
  if (unfree(a)) return { a, g, why: 'вы не вольны строить' };
  const h = houseOf(g, a.house), own = h && !h.ruined ? h : null;
  return { a, g, h: own, at: own || g.home, away: awayOf(S, a) };
}

/* --- may it stand here: the reason in words --- */
const raiseWho = (S, h) => { const o = h.owner && S._a.get(h.owner); return o ? `двор ${nameCase(o, 'genitive')}` : 'чужой двор'; };
// the first thing that already takes this ground
function raiseHit(S, r, own) {
  const taken = fpTakenCached(S);
  for (const c of fpCells(r)) for (const o of taken.get(c) || []) if (!(o.yard && o.owner === own) && fpOverlap(r, o.r)) return o;
  return null;
}
function raiseCheck(S, k, x, y, angle = 0, common = false) {
  if (common === 'business') {
    const V = raiseHero(S);
    if (!FOUND_SHOPS.includes(k)) return { ok: false, why: 'Такого дела нет.' };
    const t = foundTerms(S, V, k);
    return t.no ? { ok: false, why: t.no } : foundSpot(S, V, k, x, y, angle);
  }
  if (common) return commonCheck(S, k, x, y, angle); // the village's own, by its chief (58-town-raise)
  const V = raiseHero(S), R = RAISE[k], K = BUILD_KINDS[k];
  if (V.why || !R || ![x, y, angle].every(Number.isFinite)) return { ok: false, why: V.why || 'так не построить' };
  const { a, g, h } = V, p = { x, y, angle }, no = raiseGround(S, g, h, K, p, V.at, RAISE_FAR, h ? 'слишком далеко от вашего двора: не уследите' : 'слишком далеко от деревни');
  if (no) return { ok: false, why: no };
  const L = S._a.get(g.leader), far = !h || dist(p, h) > RAISE_YARD;
  if (far && L && L !== a && !kin(L, a) && (L.trust[a.id] || 0) < -0.12) return { ok: false, why: `${L.name} не даёт вам общей земли: ставьте у своего двора` };
  return { ok: true, far: far ? 1 : 0, ...raiseNotes(S, a, g, h, k, p) };
}
// the ground itself, the same for a man's own building and for the village's: why it will not do, or nothing;
// fell: { n } — the village will fell the trees that stand there, and here is how many patches of them
function raiseGround(S, g, h, K, p, at, reachFar, farWhy, fell) {
  const { x, y, angle } = p, [w, d] = K.fp, r = fpRect(x, y, w, d, angle, FP_GAP), no = why => why;
  if (r.minX < 14 || r.minY < 14 || r.maxX > N * CS - 14 || r.maxY > N * CS - 14) return no('здесь кончается остров');
  const cells = fpCells(r), door = raiseFace(p, d / 2 + 1.5);
  if (cells.some(c => S.ter[c] === 's' || S.ter[c] === 'w') || riverDist(S, x, y) < 15) return no('здесь вода: берег размоет');
  if (cells.some(c => S.ter[c] === 'h')) return no('здесь камень: не вкопаться');
  if (dist(p, at) > reachFar) return no(farWhy);
  const hit = raiseHit(S, r, h);
  if (hit) {
    const o = hit.owner;
    if (o === h) return no('слишком тесно к вашей избе');
    if (g.fields.includes(o) || o.strip) return no('здесь поле: хлеб важнее');
    if (g.houses.includes(o)) return no(`здесь ${raiseWho(S, o)}`);
    if (o.kind && BUILD_KINDS[o.kind]) return no(o.built === undefined ? 'здесь уже начали строить' : `здесь уже есть ${buildWordOf(o)}`);
    return no('место занято');
  }
  const ow = cells.find(c => S.own && S.own[c] && S.own[c] !== g.id);
  if (ow !== undefined) { const o = S._g.get(S.own[ow]); return no(`это земля «${o ? o.name : 'соседей'}»`); }
  if (cells.some(c => S.occ[c] && S.occ[c] !== g.id)) return no('здесь чужое поле');
  const wood = cells.filter(c => S.forest[c] >= FOREST.young && fpOverlap(r, fpRect((c % N + 0.5) * CS, (Math.floor(c / N) + 0.5) * CS, CS * 0.7, CS * 0.7)));
  if (wood.length && !fell) return no('здесь лес: сперва его рубить');
  if (wood.some(c => settlementForestBlocked(S, g, c))) return no('этот лес рубить нельзя: он заповедный');
  if (fell) fell.n = wood.length; // a whole village can fell what one man cannot
  if (!streetClear(g, p, Math.min(w, d) / 2 - 0.5)) return no('здесь ходят: улицу не перегородить');
  if (g.cemetery && dist(g.cemetery, p) < 17) return no('здесь лежат умершие');
  if (onMonument(S, x, y)) return no('здесь старые камни: их не трогают');
  if (g.fortifications?.some(f => (f.segments || []).some(s => distanceToSegment(p, s.a, s.b) < Math.max(w, d) / 2 + 1.5))) return no('здесь частокол');
  if (!siteLand(S, door.x, door.y) || !reach(S, at.x, at.y, door.x, door.y)) return no('сюда не подойти');
  return '';
}
// Same sources as the water carriers, including springs open to this village.
function waterDist(S, g, x, y) {
  let d = riverDist(S, x, y);
  for (const w of g._buildingViews.well) if (!w.dry) d = Math.min(d, dist(w, { x, y }));
  for (const sp of S.springs || []) if (!sp.dry && springOpen(sp, g) && reach(S, x, y, sp.x, sp.y))
    d = Math.min(d, dist(sp, { x, y }));
  return d;
}
function raiseNotes(S, a, g, h, k, p) {
  const good = [], bad = [], against = [], glad = [], R = RAISE[k];
  const homes = livingHouses(g).filter(o => o !== h && o.owner && S._a.has(o.owner));
  if (R.near) for (const o of homes) {
    const m = S._a.get(o.owner), t = m.trust[a.id] || 0;
    if (dist(o, p) < R.near && !kin(m, a) && t < 0.4) against.push(m.id);
  }
  if (k === 'well') {
    const q = wellOk(S, p.x, p.y), old = (g._buildingViews.well || []).filter(b => !b.dry);
    (q >= 0.9 ? good : bad).push(q >= 0.9 ? 'вода здесь близко' : q >= 0.5 ? 'до воды могут не докопаться' : 'вода здесь вряд ли есть');
    let n = 0; for (const o of homes) if (!old.some(b => dist(b, o) <= dist(p, o)) && dist(p, o) < LIFE_REACH) { n++; glad.push(o.owner); }
    if (n) good.push(`сюда ближе ${n} ${pl(n, 'двору', 'дворам', 'дворам')}`); else if (old.length) bad.push('соседям ближе старый колодец: придут немногие');
  }
  if (k === 'swing') {
    const kids = (S.kids || []).filter(c => c.g === g.id && S.tick - c.t > 6 * 360).length, d = dist(p, g.geometry?.center || g.home);
    if (d > LIFE_REACH) bad.push('далеко: дети сюда не добегут'); else good.push(kids ? `ребят в деревне ${kids}, прибегут сюда` : 'детей пока мало: придут молодые');
  }
  if (k === 'bath') {
    const w = waterDist(S, g, p.x, p.y);
    (w <= 55 ? good : bad).push(w <= 55 ? 'вода рядом' : 'воду носить издалека');
    if (!buildOf(g, 'bath')) good.push('бани в деревне нет: париться придут все');
  }
  if (k === 'larder') { if (h && dist(p, h) < 20) good.push('под боком: чужого услышите'); else bad.push('на отшибе: ночью не услышите'); }
  return { good, bad, against, glad };
}
// a spot he may start from: close behind his own house, then wider
function raiseSpot(S, k, common) {
  const business = common === 'business';
  if (common && !business) return commonSpot(S, k);
  const V = raiseHero(S);
  if (V.why || (business ? !FOUND_SHOPS.includes(k) || foundTerms(S, V, k).no : !RAISE[k])) return null;
  const base = V.at, ang0 = V.h && V.h.angle !== undefined ? V.h.angle : 0;
  let best = null, bv = -1e9;
  // a wide look first; in a crowded village a closer one, with the door turned aside too: «no room» is said only when there is none
  for (const [step, n, turns] of [[4, 16, 1], [2, 40, 3]]) if (!best) for (let r = 11; r <= RAISE_FAR - (n > 16 ? 1 : 4); r += step) {
    for (let i = 0; i < n * turns; i++) {
      const t = ang0 + (i % n) * Math.PI * 2 / n, x = Math.round((base.x + Math.cos(t) * r) * 10) / 10, y = Math.round((base.y + Math.sin(t) * r) * 10) / 10;
      // the door looks at the hero's house
      const want = Math.atan2(-(base.x - x), base.y - y), angle = (Math.round((want - ang0) / (Math.PI / 4)) + Math.floor(i / n)) * Math.PI / 4 + ang0;
      const c = business ? foundSpot(S, V, k, x, y, angle) : raiseCheck(S, k, x, y, angle); if (!c.ok) continue;
      const v = -r * 0.6 + c.good.length * 6 - c.bad.length * 5 - c.against.length * 9; if (v > bv) { bv = v; best = { x, y, angle }; }
    }
    if (best && r > 26) break;
  }
  return best;
}

/* --- the orders --- */
const raiseState = S => S.hero.raise || (S.hero.raise = { n: 0, site: null, use: {}, heard: {}, loans: [] });
function raiseCmd(S, o) {
  const V = raiseHero(S); if (V.why || V.a.id !== o.by) return { ok: false, why: V.why || 'строит сам герой' };
  const { a, g } = V;
  if (o.common) return commonCmd(S, a, g, o); // the chief's
  if (o.op === 'start') {
    if (raiseOn(S) && S.hero.raise.site) return { ok: false, why: `сперва достройте: ${RAISE[S.hero.raise.site.kind].nom}` };
    if (V.away) return { ok: false, why: `вы не дома: ${V.away}` };
    if (raisedIn(g, o.k).some(b => b.owner?.id === a.id)) return { ok: false, why: `у вас уже есть ${RAISE[o.k].nom}` };
    const c = raiseCheck(S, o.k, o.x, o.y, o.ang || 0); if (!c.ok) return { ok: false, why: c.why };
    const R = raiseState(S), K = BUILD_KINDS[o.k], id = `raise:${g.id}:${S.tick}:${++R.n}`;
    R.site = { id, kind: o.k, g: g.id, x: o.x, y: o.y, angle: o.ang || 0, footprint: footprintOf(K), need: RAISE[o.k].work, prog: 0, wood: K.wood, got: 0, bought: 0, started: S.tick, why: 'начнёте сегодня вечером' };
    R.site.entrance = raiseFace(R.site, K.fp[1] / 2 + 1);
    S._fpTaken = null;
    // those under whose windows it goes up say so at once
    const cross = c.against.map(i => S._a.get(i)).filter(Boolean);
    for (const m of cross) { bump(m, a, -0.08); R.site.cross = c.against; }
    return { ok: true, said: `Вбиты колышки: здесь ${o.k === 'swing' ? 'будут' : 'будет'} ${RAISE[o.k].nom}.${cross.length ? ` ${cross.map(m => m.name).join(' и ')} ${cross.length > 1 ? 'недовольны' : fem(cross[0], 'недоволен', 'недовольна')}: ${RAISE[o.k].mind}.` : ''}`, x: o.x, y: o.y };
  }
  if (o.op === 'use') return raiseUse(S, a, g, o);
  const R = S.hero.raise, st = R && R.site; if (!st) return { ok: false, why: 'сейчас вы ничего не строите' };
  if (o.op === 'stop') {
    S.hero.logs = (S.hero.logs || 0) + st.got; R.site = null; S._fpTaken = null;
    return { ok: true, said: `Стройку бросили. ${st.got >= 0.1 ? `${raiseLogs(st.got)} сложены у вас во дворе.` : ''}`.trim(), x: st.x, y: st.y };
  }
  if (o.op === 'hire') {
    const H = raiseHands(S, a, g, st), m = H.hire && S._a.get(H.hire.id); if (!m) return { ok: false, why: H.noHire };
    a.wealth -= RAISE_HIRE; m.wealth += RAISE_HIRE; st.hand = m.id; bump(m, a, 0.05);
    return { ok: true, said: `${m.name} берёт ${fmtM(RAISE_HIRE)} зерна и приходит с топором.`, x: st.x, y: st.y };
  }
  if (o.op === 'call') return tolokaCall(S, a, g, st);
  return { ok: false, why: 'нет такого дела' };
}

/* --- the hands --- */
function raiseHands(S, a, g, st) {
  const out = {}, free = m => m && m !== a && m.group === g.id && m.age >= 16 && !unfree(m) && !awayOf(S, m);
  if (st.hand) out.noHire = 'помощник уже нанят';
  else if (a.wealth < RAISE_HIRE + 2) out.noHire = `на помощника нужно ${fmtM(RAISE_HIRE)} зерна и ещё запас себе`;
  else {
    const m = g.members.map(id => S._a.get(id)).filter(m => free(m) && m.house !== a.house && m.id !== g.leader && m.age < 60 && (m.trust[a.id] || 0) > -0.1 && m.wealth < 25)
      .sort((p, q) => p.wealth - q.wealth || p.id - q.id)[0];
    if (m) out.hire = { id: m.id, name: m.name, cost: RAISE_HIRE }; else out.noHire = 'наняться некому';
  }
  const come = [], stay = [];
  for (const id of g.members) {
    const m = S._a.get(id); if (!free(m) || m.house && m.house === a.house) continue;
    const t = m.trust[a.id] || 0, B = m.bonds && m.bonds[a.id], foe = B && BOND_W[B[0]] < 0 && B[2] > 0.3;
    (!foe && (kin(m, a) || t >= 0.06 || B && B[0] === 'debt') ? come : stay).push(m);
  }
  Object.assign(out, { come, stay, food: Math.max(1, Math.round(come.length * TOLOKA_FOOD * 2) / 2) });
  if (st.called) out.noCall = 'на эту стройку уже звали';
  else if (come.length < 2) out.noCall = 'звать почти некого: к вам пока не придут';
  else if (constructionSeason(S, g) === 'frozen') out.noCall = 'в мороз на толоку не зовут';
  else if (a.wealth < out.food + 3) out.noCall = `угощение — ${fmtM(out.food)} зерна, и запас себе`;
  return out;
}
// «толока»: the whole street comes for three days, brings timber and hands, eats and goes home
function tolokaCall(S, a, g, st) {
  const H = raiseHands(S, a, g, st); if (H.noCall) return { ok: false, why: H.noCall };
  a.wealth -= H.food; st.called = S.tick + 1; st.come = H.come.map(m => m.id);
  for (const m of H.come) m.rite = { x: st.x, y: st.y, until: S.tick + TOLOKA_DAYS + 1 };
  a.rite = { x: st.x, y: st.y, until: S.tick + TOLOKA_DAYS + 1 };
  const n = H.come.length, away = H.stay.filter(m => m.age < 65);
  return { ok: true, x: st.x, y: st.y, come: n, said: `${n === 2 ? 'Приходят двое' : n < 5 ? `Приходят ${ordNum(n)}` : `Приходит полдеревни: ${n} ${pl(n, 'человек', 'человека', 'человек')}`} — с топорами и своим лесом.${away.length ? ` ${away.length < 4 ? away.map(m => m.name).join(', ') : `Ещё ${away.length}`} не ${away.length === 1 ? fem(away[0], 'пришёл', 'пришла') : 'пришли'}.` : ''}` };
}

/* --- every evening (from step) --- */
function raiseDay(S) {
  const R = S.hero.raise; if (!R) return;
  raiseLifeDay(S, R);
  const st = R.site; if (!st) return;
  const a = heroDeciding(S), g = S._g.get(st.g);
  if (!a || !g || g.dead || !g.home || a.group !== g.id) { if (a) S.hero.logs = (S.hero.logs || 0) + st.got; if (!S.hero.dead) R.site = null; return; } // the heir may finish it
  const home = !a.war && !a.car && !awayOf(S, a), fam = home ? g.members.map(id => S._a.get(id)).filter(m => m && m !== a && a.house && m.house === a.house && !m.lodger && m.age >= 14 && m.age < 65 && !unfree(m) && !awayOf(S, m)).slice(0, 2) : [];
  const hand = st.hand && S._a.get(st.hand), hired = hand && hand.group === g.id && !awayOf(S, hand) ? hand : null;
  st.team = home ? [a.id, ...fam.map(m => m.id), ...(hired ? [hired.id] : [])] : hired ? [hired.id] : [];
  // the toloka: three days' work of many, and their own timber with them
  if (st.called !== undefined && S.tick >= st.called && S.tick < st.called + TOLOKA_DAYS) {
    const come = (st.come || []).map(id => S._a.get(id)).filter(m => m && m.group === g.id);
    st.got = Math.min(st.wood, st.got + come.length * 0.8 / TOLOKA_DAYS + 0.5); st.team = [a.id, ...come.map(m => m.id)];
    if (S.tick === st.called) for (const m of come) { bump(m, a, 0.05); bump(a, m, 0.05); }
    raiseWork(S, st, 1 + come.length * 0.5); st.why = 'толока: стучат все сразу';
    if (st.prog >= st.need) raiseDone(S, a, g, st, come.length);
    return;
  }
  if (!st.team.length) { st.why = 'стоит: вас нет дома'; return; }
  // timber: his own first, then the village's for grain, else he fells it himself after the day's work
  if (st.got < st.wood) {
    let want = Math.min(RAISE_LOG, st.wood - st.got), had = 0;
    const own = Math.min(want, S.hero.logs || 0); if (own > 0) { S.hero.logs -= own; st.got += own; want -= own; had += own; }
    const buy = Math.min(want, Math.max(0, g.wood - 1), Math.max(0, a.wealth - 2));
    if (buy > 0.05) { g.wood -= buy; a.wealth -= buy; g.treasury += buy; st.got += buy; st.bought += buy; want -= buy; had += buy; }
    if (had < 0.3 && want > 0 && g.woodCell != null) { const v = cutWood(S, g, g.woodCell, Math.min(want, 0.35 * st.team.length), false); st.got += v; had += v; st.cut = 1; }
    if (st.wood - st.got < 1e-6) st.got = st.wood;
    if (st.got < Math.min(st.wood, st.wood * 0.3 + st.prog / st.need * st.wood)) { st.why = had > 0 ? `${own > 0 || buy > 0.05 ? 'возите' : 'рубите'} лес: ${raiseN(st.got)} из ${raiseLogs(st.wood)}` : 'ждёт леса: рубить негде, а в запасе пусто'; return; }
  }
  const cs = constructionSeason(S, g);
  if (cs === 'frozen' && st.prog < st.need * 0.2) { st.why = 'ждёт оттепели: мёрзлую землю не копают'; return; }
  const pace = ((home ? 1 : 0) + fam.length * 0.5 + (hired ? 1.5 : 0)) * (cs === 'open' ? 1 : 0.6);
  raiseWork(S, st, pace);
  st.why = st.prog < st.need * 0.2 ? (st.kind === 'well' ? 'копаете' : 'размечаете и копаете') : st.prog < st.need * 0.7 ? (st.kind === 'well' ? 'уходите под землю' : st.kind === 'swing' ? 'вкапываете столбы' : 'кладёте венцы') : 'дело к концу';
  if (st.prog >= st.need) raiseDone(S, a, g, st, 0);
}
function raiseWork(S, st, v) { if (!st.begun) st.begun = S.tick; const cap = st.need * Math.min(1, st.got / st.wood + 0.15); st.prog = Math.min(st.need, cap, st.prog + v); if (st.got >= st.wood && st.prog > st.need - 1e-6) st.prog = st.need; }

function raiseDone(S, a, g, st, guests) {
  const R = S.hero.raise, k = st.kind, W = RAISE[k], K = BUILD_KINDS[k];
  R.site = null; S._fpTaken = null;
  const days = S.tick - st.started, first = !raisedIn(g).length;
  if (k === 'well') {
    const q = wellOk(S, st.x, st.y);
    if (dramaRoll(S, `raise:well:${st.id}`) >= q) {
      const ev = note(S, 'well', `${a.name} копает колодец в «${g.name}», но до воды не докапывается`, st.x, st.y, g.hue, { who: [a.id], gs: [g.id], why: 'место выбирали на глаз' });
      S.hero.logs = (S.hero.logs || 0) + st.got * 0.5; bio(S, a, 'house', 'Копает колодец, но воды в нём нет', ev.id);
      heroLife(S, 'built', `Колодец в «${g.name}» остался сухим`, { who: [a.id], gs: [g.id], x: st.x, y: st.y, you: 'Докопали до камня, а воды нет', youWhy: 'Яму засыпали, половину брёвен спасли. В низине и у реки вода ближе.' });
      return;
    }
  }
  const b = addBuilding(S, g, st, { owner: { type: 'family', id: a.id }, raised: S.tick, by: a.id, ...(k === 'well' && { t: S.tick, depth: wellOk(S, st.x, st.y) > 0.9 ? 1 : 0.5, dry: false }) });
  delete b.approvedBy; b.materials = { wood: st.wood, stone: 0 };
  const c = raiseNotes(S, a, g, houseOf(g, a.house), k, st);
  for (const id of c.glad) { const m = S._a.get(id); if (m) bump(m, a, 0.06); }
  a.status = (a.status || 0) + 0.3;
  const how = [`${fem(a, 'сам выбрал', 'сама выбрала')} место`, guests ? `помогали ${guests} ${pl(guests, 'сосед', 'соседа', 'соседей')}` : '', st.bought >= 0.5 ? 'часть леса взяли из общего запаса за зерно' : ''];
  const ev = log(S, k === 'well' ? 'well' : 'house', `${a.name} ставит ${W.acc} в «${g.name}»`, st.x, st.y, g.hue, { who: [a.id], gs: [g.id], why: sent(how) });
  b.ev = ev.id; bio(S, a, 'house', `Ставит ${W.acc} своими руками`, ev.id);
  heroLife(S, 'built', `${ucFirst(W.nom)} в «${g.name}»`, { who: [a.id], gs: [g.id], x: st.x, y: st.y, you: `${RAISE_DONE[k]}`, youWhy: `${days} ${pl(days, 'день', 'дня', 'дней')} от колышков до последнего удара топора${guests ? `, и ${guests} ${pl(guests, 'сосед', 'соседа', 'соседей')} на толоке` : ''}. ${first ? 'Первое, что вы поставили сами. ' : ''}${W.give}` });
}
const RAISE_DONE = { swing: 'Качели готовы, и на них уже кто-то сидит', well: 'В вашем колодце вода', bath: 'Первый дым над вашей баней', larder: 'Ваш амбар стоит на сваях, дверь скрипит' };

/* --- for the page --- */
function heroRaise(S) {
  if (!S.hero || S.hero.dead) return null;
  const V = raiseHero(S), a = V.a; if (!a) return null;
  const R = S.hero.raise, st = R && R.site, g = V.g, out = { can: !V.why && !st && !V.away, why: V.why || (V.away ? `вы не дома: ${V.away}` : st ? `сперва достройте ${RAISE[st.kind].acc}` : ''), kinds: [], site: null, mine: [] };
  if (!g || !g.home) return out;
  const have = S.hero.logs || 0, store = Math.max(0, (g.wood || 0) - 1);
  for (const k of RAISE_K) {
    const K = BUILD_KINDS[k], own = raisedIn(g, k).find(b => b.owner?.id === a.id), lack = Math.max(0, K.wood - have), buy = Math.min(lack, store, Math.max(0, a.wealth - 2));
    out.kinds.push({ k, word: ucFirst(RAISE[k].nom), give: RAISE[k].give, wood: K.wood, days: RAISE[k].work, own: own ? own.id : null,
      cost: `${raiseLogs(K.wood)}: ${[have >= 0.1 ? `${raiseN(Math.min(have, K.wood))} ваших` : '', buy >= 0.1 ? `${raiseN(buy)} из общего запаса за ${measN(buy)} зерна` : '', lack - buy >= 0.1 ? `${raiseN(lack - buy)} срубите сами` : ''].filter(Boolean).join(', ')}` });
  }
  if (st && g.id === st.g) {
    const H = raiseHands(S, a, g, st);
    out.site = { id: st.id, k: st.kind, word: ucFirst(RAISE[st.kind].nom), x: st.x, y: st.y, angle: st.angle, footprint: st.footprint, prog: st.prog, need: st.need, pct: Math.round(100 * st.prog / st.need), got: st.got, wood: st.wood, why: st.why || '', team: st.team || [],
      days: S.tick - st.started, hire: H.hire || null, noHire: H.noHire || '', hand: st.hand ? (S._a.get(st.hand) || {}).name || null : null,
      call: H.noCall ? null : { n: H.come.length, food: H.food, stay: H.stay.filter(m => m.age < 65).map(m => m.name) }, noCall: H.noCall || '' };
  }
  out.common = commonView(S, a, g);
  out.mine = raisedIn(g).filter(b => b.owner?.id === a.id).map(b => raiseCard(S, a, g, b));
  return out;
}
