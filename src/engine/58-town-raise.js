/* ---------- «Строю сам», the chief: what the village raises, and where (docs/HERO.md, «Строю сам») ---------- */
// A chief could order a building (58-roles, 58-chief), but the village chose its place, or he picked one of three
// numbers. Now he sets it down on the ground himself, as he does his own (58-raise): the same ghost, the same reasons.
// The order is the old one (S.hero.build with its place, the journal of 58-orders, the gathering of 58-assent, the
// village's timber and hands, one site at a time). What is new: the well, the bridge, the ground of the gathering and
// the market may be ordered too; who is for and who is against is said before the order; and the chief has a deed of
// his own at what stands. The market is a new thing in the world: neighbours who are not enemies come to it every month.
Object.assign(BUILD_KINDS, {
  market: { fp: [16, 10], wood: 6, stone: 0, need: 26, life: 26, word: 'торговый ряд', phases: BUILD_WORK.yardOut, repair: PUBLIC_MEND, owners: ['community'], place: ['road'] }
});
Object.assign(BUILD_ACC, { well: 'колодец', bridge: 'мост', thing: 'место схода', market: 'торговый ряд' });
Object.assign(BUILD_NOM, { well: 'колодец', bridge: 'мост', thing: 'место схода', market: 'торговый ряд' });
Object.assign(CHIEF_GEN, { well: 'колодца', bridge: 'моста', thing: 'места схода', market: 'торгового ряда' });
Object.assign(BUILD_DONE, { well: 'колодец готов', bridge: 'мост стоит', thing: 'место схода готово', market: 'торговый ряд готов' });
Object.assign(BUILD_GOOD, { well: 'Воду больше не носят издалека', bridge: 'Реку теперь переходят посуху', thing: 'Теперь есть где сказать всё в лицо', market: 'Соседи повезут сюда товар и вести' });
ASSENT_BIG.add('market');
const COMMON = {
  well: { give: 'Воду носить ближе. Где поставите, туда и будут ходить женщины со всей улицы.' },
  bath: { give: 'Раз в неделю парится вся деревня. Хворых меньше.' },
  granary: { give: 'Хлеб лежит до весны. А в голодный год вы откроете амбар сами.', folk: 'Хлеб лежит до весны и не сыреет. В голодный год общего запаса хватит дольше.' },
  market: { give: 'Каждый месяц приезжают соседи: зерно, вести и мир на время торга.' },
  workshop: { give: 'Орудия, а с ними и урожай.' },
  thing: { give: 'Камни по кругу. Здесь деревня говорит вождю правду.' },
  tower: { give: 'С вышки видно, кто идёт. Врасплох вас не застанут.' },
  palisade: { give: 'Кольцо из кольев вокруг дворов. Набегу труднее, гостям тоже.' },
  bridge: { give: 'Другой берег станет своим. И никто больше не утонет на броде.' },
  shrine: { give: 'Деревня крепче держится вместе. Один из ваших станет жрецом.' },
  field: { give: 'Хлеба на зиму будет больше. Поднимают поле все свободные руки.' },
  fboat: { give: 'Рыбаки кормят деревню и тогда, когда на поле пусто.' }
};
const COMMON_K = Object.keys(COMMON);
const RAISE_ALL = [...new Set([...RAISE_K, ...COMMON_K])];
const RAISE_ACTS = ['steam', 'listen', 'eve', 'lend', 'open', 'say', 'watch', 'fair'];
// Who asks for it and why (the heaviest first), and under which heading it stands in the sheet.
const COMMON_SECT = { bread: 'Хлеб и ремесло', folk: 'Люди', faith: 'Вера и память', guard: 'Защита и дорога' };
const COMMON_IN = { well: 'folk', bath: 'folk', granary: 'bread', market: 'bread', workshop: 'bread', thing: 'folk', tower: 'guard', palisade: 'guard', bridge: 'guard', shrine: 'faith', field: 'bread', fboat: 'bread' };
const COMMON_ASK = {
  well: (S, a, g) => (g.wNeed || 0) > 0 && !(g._buildingViews.well || []).some(b => !b.dry) ? [0.7, 'за водой далеко'] : null,
  granary: (S, a, g) => !g.granary && g.treasury > g.members.length * 4 ? [0.6, 'хлеб сыреет в ямах'] : null,
  workshop: (S, a, g) => !g.workshop && g.tools < g.members.length * 0.4 ? [0.45, 'топоров на всех не хватает'] : null,
  tower: (S, a, g) => (g.threat || 0) > 0.45 ? [0.5 + g.threat * 0.3, 'боятся соседей'] : null,
  palisade: (S, a, g) => (g.threat || 0) > 0.7 ? [0.5 + g.threat * 0.35, 'боятся набега'] : null,
  shrine: (S, a, g) => g.trauma > 0 && !g.shrine ? [0.6, 'после беды хочется помолиться'] : null,
  bath: (S, a, g) => g.members.length >= 10 ? [0.2, 'помыться негде'] : null
};
// what the village waits for from its chief by «Моё дело» and the council (58-chief chiefBuildNeed) is asked for here too
for (const k of CHIEF_BUILD_ORDER) { const own = COMMON_ASK[k]; COMMON_ASK[k] = (S, a, g) => { const x = own && own(S, a, g); if (x) return x; const why = (k === 'field' || k === 'fboat') && barnRich(g) ? '' : chiefBuildNeed(S, g, k); return why ? [k === 'field' ? 0.55 : 0.15, why.split(/[;:] /)[0]] : null; }; }
// The later files (58-town-works, 58-town-spirit) bring kinds of their own, each with all it needs in one place:
// give, sect, K (the BUILD_KINDS record), acc/nom/gen/done/good, big (a matter for the gathering), rest,
// hide(S,a,g) — not of this faith or custom, so not shown; no(S,a,g) — why not at all; look(S,a,g,p,C) — what is good and bad about a place, or a string: why not here;
// vote(S,g,m,add); ask(S,a,g); acts(S,a,g,b); use(S,a,g,b,o,at); line(S,g,b); month(S,a,g,b); born(S,a,g,b); log(S,a,g,b).
const COMMON_X = {};
function commonAdd(k, X) {
  COMMON_X[k] = X; BUILD_KINDS[k] = { stone: 0, life: 26, phases: BUILD_WORK.yardOut, repair: PUBLIC_MEND, owners: ['community'], place: ['road'], ...X.K };
  BUILD_ACC[k] = X.acc; BUILD_NOM[k] = X.nom; CHIEF_GEN[k] = X.gen; BUILD_DONE[k] = X.done; BUILD_GOOD[k] = X.good; COMMON[k] = { give: X.give }; COMMON_IN[k] = X.sect;
  if (X.big) ASSENT_BIG.add(k); if (X.ask) COMMON_ASK[k] = X.ask; if (X.rest) COMMON_REST[k] = X.rest;
  COMMON_K.push(k); RAISE_ALL.push(k); RAISE_WORKS.add(k); for (const x of X.deeds || []) RAISE_ACTS.push(x);
}
const commonVote = (S, g, m, k, add) => { const X = COMMON_X[k]; if (X && X.vote) X.vote(S, g, m, add); else add(0.25, 'деревне польза'); };
// what the village itself asks for: two things at most, each with its reason
function commonAsks(S, a, g, bar = commonNo) {
  const out = []; for (const k of COMMON_K) { const f = COMMON_ASK[k]; if (!f || bar(S, a, g, k)) continue; const x = f(S, a, g); if (x) out.push({ k, v: x[0], why: x[1] }); }
  return out.sort((p, q) => q.v - p.v || (p.k < q.k ? -1 : 1)).slice(0, 2);
}
const COMMON_FAR = 170;          // as far from the middle of the village as its people will walk
const COMMON_LINE = new Set(['bridge', 'palisade']); // not a spot but a line: the engine lays it, the chief says where
const commonOne = k => k !== 'well' && k !== 'bridge';
const commonStands = (g, k) => (k === 'palisade' ? (g.walls ? g.builds.find(b => b.kind === k) : null) : g.builds.find(b => b.kind === k && b.state !== 'ruin'));

const commonHid = (S, a, g, k) => { const X = COMMON_X[k]; return !!(X && X.hide && X.hide(S, a, g)); };
// why it may not be ordered at all
function commonNo(S, a, g, k) {
  return g.leader !== a.id ? 'велеть деревне может только вождь' : commonBar(S, a, g, k);
}
COMMON_LINE.add('fboat'); // a boat is let down where the others lie
const commonMay = (S, a, g, k) => (g.leader === a.id ? commonNo : proposeNo)(S, a, g, k); // his order, or his word at the gathering (58-propose)
// …whoever asks for it: the same for the chief's order and for a villager's word at the gathering (58-propose)
function commonBar(S, a, g, k) {
  if (commonHid(S, a, g, k)) return 'в вашей деревне такого не ставят';
  const away = awayOf(S, a); if (away) return `вы не дома: ${away}`;
  if (S.hero.build && S.hero.build.begun) return `деревня строит ${BUILD_ACC[S.hero.build.k] || 'начатое'}: по одной стройке разом`;
  if (commonOne(k) && k !== 'field' && commonStands(g, k)) return 'уже стоит';
  if (k === 'well' && g.builds.filter(b => b.kind === 'well' && b.state !== 'ruin' && !b.dry).length >= 1 + Math.floor(g.members.length / 12)) return 'колодцев хватает';
  if (k === 'workshop' && g.stoneCell == null) return 'камня рядом нет: мастерить не из чего';
  if (k === 'bridge' && !S.river) return 'реки рядом нет';
  if (k === 'field') { if (seasonOf(S.tick, S.climate) === 0) return 'земля мёрзлая: поле поднимают с весны'; if (g.fields.length >= Math.ceil(g.members.length / 2.2) + 1) return 'полей хватает: пахать больше некому'; }
  if (k === 'fboat') { if (!g.landing && !g.shoreAt) return 'берега рядом нет'; if ((g.fboats || 0) >= Math.ceil(g.members.length / 6)) return 'лодок хватает'; }
  if (k === 'market' && g.members.length < 6) return 'деревня мала: на торг никто не поедет';
  const X = COMMON_X[k], no = X && X.no && X.no(S, a, g); if (no) return no;
  const vt = g.veto && g.veto['build:' + k]; if (vt && vt.until > S.tick) return `вече против: ${vt.why}`;
  return '';
}
// a look that must leave the world as it was: the wall and the bridge are laid by the village's own rules
const LINE_SEEN = new WeakMap();
function commonLine(S, g, k) {
  let M = LINE_SEEN.get(S); if (!M || M.tick !== S.tick || M.ev !== g.builds.length) LINE_SEEN.set(S, M = { tick: S.tick, ev: g.builds.length });
  const id = `${g.id}:${k}`; if (M[id] === undefined) M[id] = chiefSiteSee(S, g, k) || null; return M[id];
}
// the open land near the village that would make a field, read once a day
const FIELD_SEEN = new WeakMap(), FIELD_NEAR = 24;
function fieldLand(S, g) { let M = FIELD_SEEN.get(S); const id = `${S.tick}:${g.id}:${g.fields.length}:${g.builds.length}`; if (!M || M.id !== id) FIELD_SEEN.set(S, M = { id, L: fieldSpots(S, g, 40, 18) }); return M.L; }
function fieldLook(S, g, p) {
  const L = fieldLand(S, g); if (!L.length) { const st = commonLine(S, g, 'field'); return st ? { ok: true, line: 1, good: [], bad: ['чистой земли рядом нет: сперва здесь срубят лес'], against: [], glad: [] } : { ok: false, why: 'негде: рядом нет ни чистой земли, ни леса под росчисть' }; }
  const q = L.reduce((b, x) => (!b || dist(x, p) < dist(b, p) ? x : b), null); if (dist(q, p) > FIELD_NEAR) return { ok: false, why: dist(p, g.home) > COMMON_FAR + 20 ? 'слишком далеко от деревни: туда не находишься' : 'здесь поля не поднять: ищите чистую землю' };
  const f = g.fields.reduce((b, x) => (!b || dist(x, q) < dist(b, q) ? x : b), null), d = dist(q, g.home), good = [], bad = [];
  (q.fert >= 1 ? good : bad).push(q.fert >= 1 ? 'земля жирная, пойменная' : 'земля средняя, луговая'); if (f && dist(f, q) < 30) good.push('рядом старое поле: пахать сподручно'); (d < 110 ? good : bad).push(d < 110 ? 'недалеко от изб' : 'ходить далеко'); if (q.ford) bad.push('пахарям ходить вброд');
  return { ok: true, snap: { x: q.x, y: q.y, angle: q.strip ? q.strip.angle || 0 : 0 }, site: q, good, bad, against: [], glad: [] };
}
function commonVotes(S, g, k) {
  if (!ASSENT_BIG.has(k)) return null;
  const c = assentCount(S, g, 'build', { k }), rule = g.gov === 'assembly';
  return { yes: c.yes.length, no: c.no.length, veche: rule ? 1 : 0, pass: rule ? c.yes.length > c.no.length ? 1 : 0 : 1, why: c.agW[0] ? c.agW[0][0] : '', hard: c.hard.map(m => m.id) };
}
function commonCheck(S, k, x, y, angle = 0) {
  const V = raiseHero(S); if (V.why || !COMMON[k] || ![x, y, angle].every(Number.isFinite)) return { ok: false, why: V.why || 'так не построить' };
  const { a, g } = V, no = commonMay(S, a, g, k); if (no) return { ok: false, why: no };
  const good = [], bad = [], against = [], glad = [], p = { x, y, angle };
  if (k === 'field') return fieldLook(S, g, p);
  if (COMMON_LINE.has(k)) { const st = commonLine(S, g, k); if (!st) return { ok: false, why: k === 'fboat' ? 'спустить негде: удобного берега нет' : k === 'bridge' ? 'перекинуть негде: берега крутые или мост уже близко' : 'врага, от которого городиться, пока нет' }; good.push(k === 'fboat' ? 'у самой воды, где и другие лодки' : k === 'bridge' ? 'здесь берега ближе всего' : `${st.layout.posts} кольев, ворот ${st.layout.gates.length}`); return { ok: true, line: 1, good, bad, against, glad }; }
  const K = BUILD_KINDS[k], F = {}, why = raiseGround(S, g, null, K, p, g.home, COMMON_FAR, 'слишком далеко от деревни: туда не находишься', F); if (why) return { ok: false, why };
  const homes = livingHouses(g).filter(o => o.owner && S._a.has(o.owner)), d = dist(p, g.home), X = COMMON_X[k];
  if (X) {
    const C = { good, bad, against, glad, homes, d, say: (t, y, n) => (t ? good : bad).push(t ? y : n), near: r => { for (const o of homes) { const m = S._a.get(o.owner); if (m !== a && dist(o, p) < r && !kin(m, a) && (m.trust[a.id] || 0) < 0.4) against.push(m.id); } } };
    const no = X.look && X.look(S, a, g, p, C); if (no) return { ok: false, why: no };
  } else if (k === 'well') {
    const q = wellOk(S, x, y), old = (g._buildingViews.well || []).filter(b => !b.dry);
    (q >= 0.9 ? good : bad).push(q >= 0.9 ? 'вода здесь близко' : q >= 0.5 ? 'до воды могут не докопаться' : 'вода здесь вряд ли есть');
    let n = 0; for (const o of homes) if (!old.some(b => dist(b, o) <= dist(p, o)) && dist(p, o) < LIFE_REACH) { n++; glad.push(o.owner); } if (n) good.push(`сюда ближе ${n} ${pl(n, 'двору', 'дворам', 'дворам')}`);
  } else if (k === 'bath' || k === 'market') {
    const near = k === 'bath' ? 19 : 22; for (const o of homes) { const m = S._a.get(o.owner); if (m !== a && dist(o, p) < near && !kin(m, a) && (m.trust[a.id] || 0) < 0.4) against.push(m.id); }
    if (k === 'bath') { const w = Math.min(riverDist(S, x, y), ...(g._buildingViews.well || []).filter(b => !b.dry).map(b => dist(b, p))); (w < 45 ? good : bad).push(w < 45 ? 'вода рядом' : 'воду носить издалека'); }
    else { const s = g.plan?.street, q = s ? distanceToSegment(p, s.a, s.b) : d; (q < 26 ? good : bad).push(q < 26 ? 'у самой дороги: возы подъедут' : 'в стороне от дороги: не каждый завернёт'); const N = marketGuests(S, g); good.push(N.length ? `приедут из ${N.length === 1 ? `«${N[0].name}»` : `${N.length} деревень`}` : 'пока ездить некому: мирных соседей рядом нет'); if (!N.length) bad.push(good.pop()); }
  } else if (k === 'tower') { (d > 34 ? good : bad).push(d > 34 ? 'с края видно дальше' : 'из-за крыш видно плохо'); }
  else if (k === 'granary' || k === 'thing') { (d < 60 ? good : bad).push(d < 60 ? 'у всех на виду' : k === 'granary' ? 'на отшибе: сторожить некому' : 'далеко: старики не дойдут'); }
  else if (k === 'workshop') { const s = g.stoneCell != null ? dist(p, cellCenter(g.stoneCell)) : 1e9; (s < 120 ? good : bad).push(s < 120 ? 'камень близко' : 'камень носить издалека'); }
  if (F.n) bad.push('сперва здесь срубят лес: дольше, зато брёвна свои');
  return { ok: true, good, bad, against, glad, ...(F.n && { fell: 1 }) };
}
function commonSpot(S, k) {
  const V = raiseHero(S); if (V.why || !COMMON[k]) return null; const { g } = V;
  if (k === 'field') { if (commonMay(S, V.a, g, k)) return null; const q = fieldLand(S, g)[0], st = q || commonLine(S, g, k); return st ? { x: st.x, y: st.y, angle: q && q.strip && q.strip.angle || 0 } : null; }
  if (COMMON_LINE.has(k)) { const st = commonLine(S, g, k); return st ? { x: st.x, y: st.y, angle: st.angle || 0 } : null; }
  const plan = g.plan, ang0 = plan ? Math.atan2(plan.uy, plan.ux) : 0; let best = null, bv = -1e9;
  for (let r = 14; r <= 134; r += 8) for (let i = 0; i < 16; i++) {
    const t = ang0 + i * Math.PI / 8, x = Math.round((g.home.x + Math.cos(t) * r) * 10) / 10, y = Math.round((g.home.y + Math.sin(t) * r) * 10) / 10, c = commonCheck(S, k, x, y, ang0); if (!c.ok) { if (r === 14 && i === 0 && commonMay(S, V.a, g, k)) return null; continue; }
    const by = Math.min(99, ...g.builds.filter(b => b.state !== 'ruin' && b.footprint).map(b => Math.hypot(b.x - x, b.y - y) - b.footprint.width / 2)) - BUILD_KINDS[k].fp[0] / 2, v = -r * 0.25 - (by < 7 ? 7 - by : 0) - (c.fell ? 12 : 0) + c.good.length * 9 - c.bad.length * 8 - c.against.length * 7 + c.glad.length; if (v > bv) { bv = v; best = { x, y, angle: ang0 }; }
  }
  // its door looks at the village, not at the wood
  if (best) { const q = { ...best, angle: ang0 + Math.PI }, D = BUILD_KINDS[k].fp[1] / 2 + 1.5; if (dist(raiseFace(q, D), g.home) < dist(raiseFace(best, D), g.home) && commonCheck(S, k, q.x, q.y, q.angle).ok) best = q; }
  return best;
}

/* --- the order --- */
// the place as the village's builders will take it (58-place placeTake)
function commonSite(S, k, o, c) {
  if (c.site) return JSON.parse(JSON.stringify(c.site));
  const K = BUILD_KINDS[k], at = { kind: k, x: o.x, y: o.y, angle: o.ang || 0, prog: 0, need: k === 'well' && wellOk(S, o.x, o.y) < 0.5 ? K.deepNeed : K.need };
  if (c.fell) at.fell = 1;
  if (['bath', 'granary', 'workshop'].includes(k)) at.entrance = raiseFace(at, K.fp[1] / 2 + 1);
  return at;
}
function commonCmd(S, a, g, o) {
  if (g.leader !== a.id) return proposeCmd(S, a, g, o);
  if (o.op === 'use') return commonUse(S, a, g, o);
  if (o.op === 'stop') { const B = S.hero.build; if (!B || B.begun) return { ok: false, why: 'начатое не бросают: люди обидятся' }; const O = orderOpen(S, x => x.n === B.o); if (O) orderSet(S, O, 'off', 'вы передумали', 'dropped'); S.hero.build = null; return { ok: true, said: 'Вы передумали. Колышки выдернули.', x: a.x, y: a.y }; }
  if (o.op !== 'start') return { ok: false, why: 'нет такого дела' };
  const k = o.k, c = commonCheck(S, k, o.x, o.y, o.ang || 0); if (!c.ok) return { ok: false, why: c.why };
  const line = !!c.line, at = line ? null : commonSite(S, k, o, c);
  const R = raiseState(S), ask = commonAsks(S, a, g).find(x => x.k === k);
  const V = commonVotes(S, g, k), B = S.hero.build = { k, t: S.tick, g: g.id, hand: 1, ...(at && { at }) }, x = at || commonLine(S, g, k) || g.home;
  orderBuild(S, a, g, B); const O = orderOpen(S, y => y.n === B.o); if (O) O.at = { x: x.x, y: x.y, n: '⌂', word: line ? 'где укажет место' : placeLabel(S, g, x) };
  for (const i of c.against) { const m = S._a.get(i); if (m) bump(m, a, -0.05); }
  // what can be begun at once is begun at once: the elders' day is not waited for
  if (!g.site) { heroBuildSite(S, g); if (B.begun) jobs(S, g, false); }
  const vt = g.veto && g.veto['build:' + k], cross = c.against.map(i => S._a.get(i)).filter(Boolean), say = cross.length ? ` ${cross.map(m => m.name).join(' и ')} ${cross.length > 1 ? 'ворчат' : 'ворчит'}: не под моими окнами.` : '';
  if (vt && vt.until > S.tick) { S.hero.build = null; if (O) orderSet(S, O, 'off', `вече не дало: ${vt.why}`, 'veto'); return { ok: true, tone: 0, x: x.x, y: x.y, said: `Вече против: ${vt.why}. Через год спросите снова.` }; }
  if (ask) { R.asked = { k, t: S.tick }; for (const id of g.members) { const m = S._a.get(id); if (m && m !== a) bump(m, a, 0.02); } }
  const thanks = ask ? ` Просили — и вот: ${ask.why}.` : '';
  const wait = B.begun ? '' : buildWait(S, g, O || { bk: k })[0];
  return { ok: true, tone: 1, x: x.x, y: x.y, said: B.begun ? `${ucFirst(BUILD_NOM[k])}: рубить начали сегодня.${V && V.veche ? ` За — ${V.yes}, против — ${V.no}.` : V && V.hard.length ? ` Согласны не все: ${V.why}.` : ''}${thanks}${say}` : `Место за вами. ${ucFirst(wait)}.${thanks}${say}` };
}

/* --- what the chief may do there --- */
const COMMON_REST = { bath: 7, well: 15, granary: 60, thing: 90, tower: 20, market: 120 };
const OPEN_EACH = 2;
const commonRest = (S, b) => { const t = S.hero.raise && S.hero.raise.use[b.id]; return t === undefined ? 0 : Math.max(0, t + COMMON_REST[b.kind] - S.tick); };
// the villages that would send a cart: near, not at war, not bitter
function marketGuests(S, g) { return S.groups.filter(o => o !== g && o.home && !o.dead && !o.monastery && o.members.length >= 3 && dist(o.home, g.home) < 420 && (S.hostility[key(g.id, o.id)] || 0) < 0.45 && !S.wars.some(w => (w.att === o.id && w.def === g.id) || (w.att === g.id && w.def === o.id)) && reach(S, g.home.x, g.home.y, o.home.x, o.home.y)).sort((p, q) => dist(p.home, g.home) - dist(q.home, g.home) || p.id - q.id).slice(0, 4); }
const commonPoor = (S, a, g) => { const seen = new Set(); return g.members.map(id => S._a.get(id)).filter(m => raiseFree(S, a, m) && m.wealth < 2.5).sort((p, q) => p.wealth - q.wealth || p.id - q.id).filter(m => { const h = m.house || `p${m.id}`; if (seen.has(h)) return false; seen.add(h); return true; }).slice(0, 6); };
function commonActs(S, a, g, b) {
  const rest = commonRest(S, b), away = awayOf(S, a), no = away ? `вы не дома: ${away}` : '', wait = rest ? `не так часто: через ${raiseDays(rest)}` : '';
  if (b.kind === 'bath' || b.kind === 'well') return raiseActs(S, a, g, b);
  const X = COMMON_X[b.kind]; if (X) return X.acts ? X.acts(S, a, g, b, no, wait) : [];
  if (b.kind === 'granary') { const P = commonPoor(S, a, g), v = P.length * OPEN_EACH; return [{ act: 'open', label: P.length ? `Открыть амбар тем, у кого пусто: ${P.length} ${pl(P.length, 'двор', 'двора', 'дворов')}` : 'Открыть амбар тем, у кого пусто', sub: P.length ? `${fmtM(v)} из общего хлеба, останется ${measN(Math.max(0, Math.round(g.treasury - v)))} на ${g.members.length}` : '', no: no || (!P.length ? 'пустых ларей в деревне нет' : wait || (g.treasury < v + g.members.length ? 'общего хлеба самим мало' : '')) }]; }
  if (b.kind === 'thing') return [{ act: 'say', label: 'Созвать людей и слушать', sub: 'Не перебивать. Скажут, чего ждут от вас', no: no || wait }];
  if (b.kind === 'tower') return [{ act: 'watch', label: 'Подняться и посмотреть вокруг', sub: 'Кто из соседей точит топоры', no: no || wait }];
  if (b.kind === 'market') { const N = marketGuests(S, g); return [{ act: 'fair', label: 'Объявить большой торг', sub: N.length ? `Позвать ${N.map(o => `«${o.name}»`).join(', ')}. Угощение — ${fmtM(4)} из общего хлеба` : '', no: no || (!N.length ? 'звать некого: мирных соседей рядом нет' : wait || (g.treasury < g.members.length + 4 ? 'на угощение нет хлеба' : '')) }]; }
  return [];
}
function commonLineWord(S, g, b) {
  if (b.kind === 'well' || b.kind === 'bath') return raiseLine(S, null, g, b);
  if (COMMON_X[b.kind]) return COMMON_X[b.kind].line(S, g, b);
  if (b.kind === 'granary') return `Общего хлеба ${measN(Math.round(g.treasury))} на ${g.members.length} ${eatersW(g.members.length)}.`;
  if (b.kind === 'market') { const N = marketGuests(S, g); return N.length ? `Раз в месяц сюда едут из ${N.map(o => `«${o.name}»`).join(', ')}.${b.sold >= 1 ? ` Наторговали ${fmtM(Math.round(b.sold))} зерна.` : ''}` : 'Прилавки пусты: мирных соседей рядом нет.'; }
  if (b.kind === 'tower') return (g.threat || 0) > 0.4 ? 'Дозорный не сходит с вышки: вокруг неспокойно.' : 'Дозорный скучает. Это хорошо.';
  if (b.kind === 'thing') return g.gov === 'assembly' ? 'Здесь решают вместе с вами.' : 'Камни стоят, решаете вы.';
  return '';
}
function commonUse(S, a, g, o) {
  const b = g.builds.find(x => x.id === o.bid && x.state !== 'ruin' && COMMON_IN[x.kind]); if (!b || b.owner?.type === 'family') return { ok: false, why: 'этой постройки больше нет' };
  const A = commonActs(S, a, g, b), who = o.to && (S._a.get(o.to) || S._g.get(o.to)), x = A.find(y => y.act === o.act && (y.to || 0) === (o.to || 0)) || (who && !who.dead && (who.members || raiseFree(S, a, who)) ? A.find(y => y.act === o.act) : null); // chosen in the evening, he may be second at dawn: he is called all the same
  if (!x) return { ok: false, why: raiseGone(S, g, o) }; if (x.no) return { ok: false, why: x.no };
  if (o.act === 'steam' || o.act === 'listen') return raiseDo(S, a, g, b, o);
  const R = raiseState(S), at = { ok: true, tone: 1, x: b.x, y: b.y, bid: b.id }; R.use[b.id] = S.tick;
  if (COMMON_X[b.kind]) return { ...at, ...COMMON_X[b.kind].use(S, a, g, b, o) };
  if (o.act === 'open' || o.act === 'say') b.show = S.tick + 2;
  if (o.act === 'open') {
    const P = commonPoor(S, a, g); for (const m of P) { g.treasury -= OPEN_EACH; m.wealth += OPEN_EACH; bump(m, a, 0.14); m.res = Math.max(0, (m.res || 0) - 0.08); }
    a.rep = clamp((a.rep || 0) + 0.03, -1, 1);
    const ev = log(S, 'case', `${a.name} открывает общий амбар «${g.name}» тем, у кого пусто`, b.x, b.y, g.hue, { who: [a.id, ...P.slice(0, 4).map(m => m.id)], gs: [g.id], why: sent([`хлеб получили ${P.length} ${pl(P.length, 'двор', 'двора', 'дворов')}`, 'ключ у вождя']) }); bio(S, a, 'gift', 'Открывает общий амбар голодным', ev.id);
    return { ...at, said: `${P.map(m => m.name).join(', ')} — каждому по два мешка. Дверь закрыли, а разговоров на месяц.` };
  }
  if (o.act === 'say') {
    const W = {}; let cross = null; for (const id of g.members) { const m = S._a.get(id); if (!m || m === a || m.age < 16) continue; const v = wishOf(S, a, g, m); W[v] = (W[v] || 0) + 1; bump(m, a, 0.03); m.res = Math.max(0, (m.res || 0) - 0.05); if (!cross || raiseTrust(m, a) < raiseTrust(cross, a)) cross = m; }
    const T = Object.entries(W).sort((p, q) => q[1] - p[1] || (p[0] < q[0] ? -1 : 1)).slice(0, 2);
    return { ...at, who: cross && cross.id, said: `${T.map(([w, n]) => `${ucFirst(WISH[w])} (${n})`).join('. ')}.${cross && raiseTrust(cross, a) < -0.1 ? ` ${cross.name} ${fem(cross, 'стоял', 'стояла')} спиной и ${fem(cross, 'молчал', 'молчала')}.` : ' Расходились не злые.'}` };
  }
  if (o.act === 'watch') {
    const F = S.groups.filter(B => B !== g && B.home && !B.dead && dist(B.home, g.home) < 460).map(B => ({ B, h: S.hostility[key(g.id, B.id)] || 0, w: S.wars.find(w => w.att === B.id && w.def === g.id) })).sort((p, q) => !!q.w - !!p.w || q.h - p.h || p.B.id - q.B.id)[0];
    if (!F) return { ...at, tone: 0, said: 'Лес, вода, дым своих изб. Больше никого.' };
    const men = warband(S, F.B).length;
    return { ...at, said: F.w ? `От «${F.B.name}» идут люди с топорами: ${men}. К бою!` : F.h > 0.45 ? `За лесом дымы «${F.B.name}». Взять топоры там могут ${men}, и смотрят они сюда.` : F.h > 0.15 ? `В «${F.B.name}» живут своей жизнью, но дозорный оттуда вам не помахал.` : `Дымы «${F.B.name}», чья-то лодка, стадо у воды. Никто не идёт.` };
  }
  const N = marketGuests(S, g); g.treasury -= 4; b.show = S.tick + 4; b.guests = N.map(o => o.id);
  for (const B of N) { const K = key(g.id, B.id); S.hostility[K] = Math.max(0, (S.hostility[K] || 0) - 0.12); }
  const gain = marketTrade(S, g, b, N, 2.2);
  const ev = log(S, 'rite', `В «${g.name}» большой торг: приехали из ${N.map(o => `«${o.name}»`).join(', ')}`, b.x, b.y, g.hue, { who: [a.id], gs: [g.id, ...N.map(o => o.id)], why: sent([`${a.name} ${fem(a, 'объявил', 'объявила')} мир на время торга`, gain]) }); bio(S, a, 'deal', 'Созывает соседей на большой торг', ev.id);
  return { ...at, said: `Три дня не слышно собственных мыслей. ${gain ? `${ucFirst(gain)}.` : 'Торговали мало, зато наговорились.'} Оружие сдавали у входа, и никто не подрался.` };
}
const WISH = { bread: 'хлеба бы побольше', roof: 'своей крыши ждём', safe: 'боязно: соседи злые', peace: 'и так хорошо, не трогайте', share: 'доля у вождя великовата', water: 'за водой далеко' };
function wishOf(S, a, g, m) {
  if (m.wealth < 2) return 'bread'; if (!m.house || m.lodger) return 'roof'; if ((g.threat || 0) > 0.5) return 'safe'; if ((g.take || 0) > 0.22 && raiseTrust(m, a) < 0.3) return 'share';
  const h = houseOf(g, m.house); if (m.sex === 'f' && h && !nearestBuild(g, 'well', h, LIFE_REACH) && (g.wNeed || 0) > 0) return 'water'; return 'peace';
}
// the goods change hands: what one has too much of goes for what the other has too much of; nothing is made of nothing
const MARKET_GOODS = { cloth: 'ткань', pots: 'горшки', salt: 'соль', tools: 'орудия', honey: 'мёд' }, MARKET_KEEP = { cloth: 0.6, pots: 0.5, salt: 0.3, tools: 0.8, honey: 0.3 };
function marketMove(S, from, to, k) { // the grain goes the other way; returns the good that went over
  let best = null; for (const q in MARKET_GOODS) { const v = (from[q] || 0) / Math.max(1, from.members.length) - (to[q] || 0) / Math.max(1, to.members.length); if ((from[q] || 0) > 2 && v > 0.12 && (!best || v > best.v)) best = { q, v }; }
  if (!best || from.thin || to.thin) return null; const q = best.q, spare = Math.max(0, from[q] - from.members.length * MARKET_KEEP[q] * 0.5), pay = Math.min(Math.min(from[q] * 0.25, spare, 2 * k) * 0.7, Math.max(0, to.treasury - to.members.length * 2)); if (pay <= 0.2) return null;
  const m = pay / 0.7; if (q === 'tools' && from.ironTools) from.ironTools = Math.min(from.ironTools, from.tools - m); from[q] -= m; to[q] = (to[q] || 0) + m; to.treasury -= pay; from.treasury += pay; return { q, pay };
}
function marketTrade(S, g, b, N, k) {
  const got = [], sold = []; let gain = 0;
  for (const B of N) {
    const y = marketMove(S, B, g, k), x = marketMove(S, g, B, k); if (y) got.push(`${MARKET_GOODS[y.q]} из «${B.name}»`); if (x) { sold.push(MARKET_GOODS[x.q]); gain += x.pay; }
    const K = key(g.id, B.id); S.hostility[K] = Math.max(0, (S.hostility[K] || 0) - 0.015 * k);
  }
  b.sold = (b.sold || 0) + gain;
  return [got.length ? `выменяли ${got.filter((x, i) => got.findIndex(y => y.split(' ')[0] === x.split(' ')[0]) === i).slice(0, 2).join(' и ')}` : '', gain >= 0.5 ? `за ${[...new Set(sold)].join(' и ')} взяли ${fmtM(gain)} зерна` : ''].filter(Boolean).join(', ');
}
// every month, on its own day, the carts come (from raiseDay: only where a hero has built it)
function marketMonth(S, a, g) {
  for (const b of g.builds) if (b.kind === 'market' && b.state !== 'ruin') { const N = marketGuests(S, g); if (!N.length) continue; b.show = S.tick + 2; marketTrade(S, g, b, N, 1); b.guests = N.map(o => o.id); }
  for (const b of g.builds) if (COMMON_X[b.kind] && COMMON_X[b.kind].month && b.state !== 'ruin') COMMON_X[b.kind].month(S, a, g, b);
}
// finishSite: the kinds of this file
const RAISE_WORKS = new Set(['market']);
function commonFinish(S, g, st) {
  const b = addBuilding(S, g, st), L = S._a.get(g.leader), X = COMMON_X[b.kind], R = S.hero && S.hero.raise;
  if (R && R.asked && R.asked.k === b.kind) { if (L) for (const id of g.members) { const m = S._a.get(id); if (m && m !== L) bump(m, L, 0.03); } delete R.asked; }
  if (X) { if (X.born) X.born(S, L, g, b); const [t, why] = X.log(S, L, g, b); b.ev = log(S, 'tech', t, st.x, st.y, g.hue, { gs: [g.id], who: L ? [L.id] : [], why }).id; return; }
  b.ev = log(S, 'tech', `«${g.name}» ставит торговый ряд`, st.x, st.y, g.hue, { gs: [g.id], who: L ? [L.id] : [], why: 'Соседям теперь есть куда везти товар. На торгу не воюют.' }).id;
}

/* --- for the page --- */
function commonOrder(S, g) {
  const B = S.hero.build && S.hero.build.g === g.id ? S.hero.build : null; if (!B) return null;
  const O = orderOpen(S, x => x.n === B.o), st = B.begun && g.site && g.site.id === B.site ? g.site : null;
  return { k: B.k, word: ucFirst(BUILD_NOM[B.k]), folk: B.folk || 0, begun: !!B.begun, why: O ? O.why : '', pct: st ? Math.round(100 * st.prog / Math.max(1e-6, st.need)) : 0, x: (st || B.at || {}).x, y: (st || B.at || {}).y };
}
function commonView(S, a, g) {
  if (g.leader !== a.id) return proposeView(S, a, g);
  const kinds = [], asks = commonAsks(S, a, g);
  for (const k of COMMON_K) {
    if (commonHid(S, a, g, k)) continue; const no = commonNo(S, a, g, k), stands = no === 'уже стоит'; if (stands) continue;
    const need = buildNeed(g, k), v = no ? null : commonVotes(S, g, k), st0 = stoneShort(g, k), K = BUILD_KINDS[k] || {}; // a field is ground, not a building
    const give = COMMON[k].give, q = asks.find(x => x.k === k);
    kinds.push({ k, word: ucFirst(typeof BUILD_NOM[k] === 'function' ? BUILD_NOM[k](S, g) : BUILD_NOM[k]), give: typeof give === 'function' ? give(S, g) : give, sect: COMMON_SECT[COMMON_IN[k]], ask: q ? q.why : '', no, wood: need, cost: need ? `${raiseLogs(need)}${K.stone ? ` и камня ${K.stone}` : ''}, в общем запасе ${raiseN(Math.floor(g.wood))}${st0 ? `, камня ${st0}` : ''}` : K.stone ? `Камня ${K.stone}, в общем запасе ${Math.floor(g.stone || 0)}. Брёвен не нужно` : 'Ни брёвен, ни камня: только руки',
      votes: v && (v.no || v.veche) ? v.veche ? `${v.pass ? 'Вече за' : 'Вече откажет'}: ${v.yes} против ${v.no}${v.why && !v.pass ? `. ${ucFirst(v.why)}` : ''}` : v.no > v.yes ? `Многие против: ${v.why}` : '' : '', pass: v ? v.pass : 1 });
  }
  // one and the same objection to everything is said once, above the list
  const M = {}; for (const x of kinds) if (x.votes && !x.no && /^Многие против/.test(x.votes)) M[x.votes] = (M[x.votes] || 0) + 1; const mood = Object.keys(M).find(w => M[w] >= 3) || ''; if (mood) for (const x of kinds) if (x.votes === mood) x.votes = '';
  return { kinds, mood: mood && mood.replace('Многие против:', 'Любой большой стройке многие против:'), order: commonOrder(S, g),
    stands: g.builds.filter(b => b.state !== 'ruin' && (COMMON_REST[b.kind] || COMMON_X[b.kind]) && b.owner?.type !== 'family').map(b => ({ bid: b.id, k: b.kind, common: 1, word: ucFirst(buildWordOf(b)), x: b.x, y: b.y, line: commonLineWord(S, g, b), acts: commonActs(S, a, g, b) })) };
}
