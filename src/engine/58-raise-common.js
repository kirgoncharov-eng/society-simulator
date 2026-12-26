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
  granary: { give: 'Хлеб лежит до весны. А в голодный год вы откроете амбар сами.' },
  market: { give: 'Каждый месяц приезжают соседи: зерно, вести и мир на время торга.' },
  workshop: { give: 'Орудия, а с ними и урожай.' },
  thing: { give: 'Камни по кругу. Здесь деревня говорит вождю правду.' },
  tower: { give: 'С вышки видно, кто идёт. Врасплох вас не застанут.' },
  palisade: { give: 'Кольцо из кольев вокруг дворов. Набегу труднее, гостям тоже.' },
  bridge: { give: 'Другой берег станет своим. И никто больше не утонет на броде.' },
  shrine: { give: 'Деревня крепче держится вместе. Один из ваших станет жрецом.' }
};
const COMMON_K = Object.keys(COMMON);
const RAISE_ALL = [...new Set([...RAISE_K, ...COMMON_K])];
const RAISE_ACTS = ['steam', 'listen', 'eve', 'lend', 'open', 'say', 'watch', 'fair'];
const COMMON_FAR = 170;          // as far from the middle of the village as its people will walk
const COMMON_LINE = new Set(['bridge', 'palisade']); // not a spot but a line: the engine lays it, the chief says where
const commonOne = k => k !== 'well' && k !== 'bridge';
const commonStands = (g, k) => (k === 'palisade' ? (g.walls ? g.builds.find(b => b.kind === k) : null) : g.builds.find(b => b.kind === k && b.state !== 'ruin'));

// why it may not be ordered at all
function commonNo(S, a, g, k) {
  if (g.leader !== a.id) return 'велеть деревне может только вождь';
  const away = awayOf(S, a); if (away) return `вы не дома: ${away}`;
  if (S.hero.build && S.hero.build.begun) return `деревня строит ${BUILD_ACC[S.hero.build.k] || 'начатое'}: по одной стройке разом`;
  if (commonOne(k) && commonStands(g, k)) return 'уже стоит';
  if (k === 'well' && g.builds.filter(b => b.kind === 'well' && b.state !== 'ruin' && !b.dry).length >= 1 + Math.floor(g.members.length / 12)) return 'колодцев хватает';
  if (k === 'workshop' && g.stoneCell == null) return 'камня рядом нет: мастерить не из чего';
  if (k === 'bridge' && !S.river) return 'реки рядом нет';
  if (k === 'market' && g.members.length < 6) return 'деревня мала: на торг никто не поедет';
  const vt = g.veto && g.veto['build:' + k]; if (vt && vt.until > S.tick) return `вече против: ${vt.why}`;
  return '';
}
// a look that must leave the world as it was: the wall and the bridge are laid by the village's own rules
const LINE_SEEN = new WeakMap();
function commonLine(S, g, k) {
  let M = LINE_SEEN.get(S); if (!M || M.tick !== S.tick || M.ev !== g.builds.length) LINE_SEEN.set(S, M = { tick: S.tick, ev: g.builds.length });
  const id = `${g.id}:${k}`; if (M[id] === undefined) M[id] = chiefSiteSee(S, g, k) || null; return M[id];
}
function commonVotes(S, g, k) {
  if (!ASSENT_BIG.has(k)) return null;
  const c = assentCount(S, g, 'build', { k }), rule = g.gov === 'assembly';
  return { yes: c.yes.length, no: c.no.length, veche: rule ? 1 : 0, pass: rule ? c.yes.length > c.no.length ? 1 : 0 : 1, why: c.agW[0] ? c.agW[0][0] : '', hard: c.hard.map(m => m.id) };
}
function commonCheck(S, k, x, y, angle = 0) {
  const V = raiseHero(S); if (V.why || !COMMON[k] || ![x, y, angle].every(Number.isFinite)) return { ok: false, why: V.why || 'так не построить' };
  const { a, g } = V, no = commonNo(S, a, g, k); if (no) return { ok: false, why: no };
  const good = [], bad = [], against = [], glad = [], p = { x, y, angle };
  if (COMMON_LINE.has(k)) { const st = commonLine(S, g, k); if (!st) return { ok: false, why: k === 'bridge' ? 'перекинуть негде: берега крутые или мост уже близко' : 'врага, от которого городиться, пока нет' }; good.push(k === 'bridge' ? 'здесь берега ближе всего' : `${st.layout.posts} кольев, ворот ${st.layout.gates.length}`); return { ok: true, line: 1, good, bad, against, glad }; }
  const K = BUILD_KINDS[k], why = raiseGround(S, g, null, K, p, g.home, COMMON_FAR, 'слишком далеко от деревни: туда не наводишься'); if (why) return { ok: false, why };
  const homes = livingHouses(g).filter(o => o.owner && S._a.has(o.owner)), d = dist(p, g.home);
  if (k === 'well') {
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
  return { ok: true, good, bad, against, glad };
}
function commonSpot(S, k) {
  const V = raiseHero(S); if (V.why || !COMMON[k]) return null; const { g } = V;
  if (COMMON_LINE.has(k)) { const st = commonLine(S, g, k); return st ? { x: st.x, y: st.y, angle: st.angle || 0 } : null; }
  const plan = g.plan, ang0 = plan ? Math.atan2(plan.uy, plan.ux) : 0; let best = null, bv = -1e9;
  for (let r = 14; r <= 110; r += 8) for (let i = 0; i < 16; i++) {
    const t = ang0 + i * Math.PI / 8, x = Math.round((g.home.x + Math.cos(t) * r) * 10) / 10, y = Math.round((g.home.y + Math.sin(t) * r) * 10) / 10, c = commonCheck(S, k, x, y, ang0); if (!c.ok) { if (r === 14 && i === 0 && commonNo(S, V.a, g, k)) return null; continue; }
    const v = -r * 0.25 + c.good.length * 9 - c.bad.length * 8 - c.against.length * 7 + c.glad.length; if (v > bv) { bv = v; best = { x, y, angle: ang0 }; }
  }
  return best;
}

/* --- the order --- */
function commonCmd(S, a, g, o) {
  if (g.leader !== a.id) return { ok: false, why: 'велеть деревне может только вождь' };
  if (o.op === 'use') return commonUse(S, a, g, o);
  if (o.op === 'stop') { const B = S.hero.build; if (!B || B.begun) return { ok: false, why: 'начатое не бросают: люди обидятся' }; const O = orderOpen(S, x => x.n === B.o); if (O) orderSet(S, O, 'off', 'вы передумали', 'dropped'); S.hero.build = null; return { ok: true, said: 'Вы передумали. Колышки выдернули.', x: a.x, y: a.y }; }
  if (o.op !== 'start') return { ok: false, why: 'нет такого дела' };
  const k = o.k, c = commonCheck(S, k, o.x, o.y, o.ang || 0); if (!c.ok) return { ok: false, why: c.why };
  const K = BUILD_KINDS[k], line = COMMON_LINE.has(k), at = line ? null : { kind: k, x: o.x, y: o.y, angle: o.ang || 0, prog: 0, need: k === 'well' && wellOk(S, o.x, o.y) < 0.5 ? K.deepNeed : K.need };
  if (at && ['bath', 'granary', 'workshop'].includes(k)) at.entrance = raiseFace(at, K.fp[1] / 2 + 1);
  raiseState(S);
  const V = commonVotes(S, g, k), B = S.hero.build = { k, t: S.tick, g: g.id, ...(at && { at }) }, x = at || commonLine(S, g, k) || g.home;
  orderBuild(S, a, g, B); const O = orderOpen(S, y => y.n === B.o); if (O) O.at = { x: x.x, y: x.y, n: '⌂', word: line ? 'где укажет место' : 'где вы указали' };
  for (const i of c.against) { const m = S._a.get(i); if (m) bump(m, a, -0.05); }
  // what can be begun at once is begun at once: the elders' day is not waited for
  if (!g.site) { heroBuildSite(S, g); if (B.begun) jobs(S, g, false); }
  const vt = g.veto && g.veto['build:' + k], cross = c.against.map(i => S._a.get(i)).filter(Boolean), say = cross.length ? ` ${cross.map(m => m.name).join(' и ')} ${cross.length > 1 ? 'ворчат' : 'ворчит'}: не под моими окнами.` : '';
  if (vt && vt.until > S.tick) { S.hero.build = null; if (O) orderSet(S, O, 'off', `вече не дало: ${vt.why}`, 'veto'); return { ok: true, tone: 0, x: x.x, y: x.y, said: `Вече против: ${vt.why}. Через год спросите снова.` }; }
  const wait = B.begun ? '' : buildWait(S, g, O || { bk: k })[0];
  return { ok: true, tone: 1, x: x.x, y: x.y, said: B.begun ? `${ucFirst(BUILD_NOM[k])}: рубить начали сегодня.${V && V.veche ? ` За — ${V.yes}, против — ${V.no}.` : V && V.hard.length ? ` Согласны не все: ${V.why}.` : ''}${say}` : `Место за вами. ${ucFirst(wait)}.${say}` };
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
  if (b.kind === 'bath') return raiseActs(S, a, g, b);
  if (b.kind === 'well') return raiseActs(S, a, g, b);
  if (b.kind === 'granary') { const P = commonPoor(S, a, g), v = P.length * OPEN_EACH; return [{ act: 'open', label: P.length ? `Открыть амбар тем, у кого пусто: ${P.length} ${pl(P.length, 'двор', 'двора', 'дворов')}` : 'Открыть амбар тем, у кого пусто', sub: P.length ? `${fmtM(v)} из общего хлеба, останется ${measN(Math.max(0, Math.round(g.treasury - v)))} на ${g.members.length}` : '', no: no || (!P.length ? 'пустых ларей в деревне нет' : wait || (g.treasury < v + g.members.length ? 'общего хлеба самим мало' : '')) }]; }
  if (b.kind === 'thing') return [{ act: 'say', label: 'Созвать людей и слушать', sub: 'Не перебивать. Скажут, чего ждут от вас', no: no || wait }];
  if (b.kind === 'tower') return [{ act: 'watch', label: 'Подняться и посмотреть вокруг', sub: 'Кто из соседей точит топоры', no: no || wait }];
  if (b.kind === 'market') { const N = marketGuests(S, g); return [{ act: 'fair', label: 'Объявить большой торг', sub: N.length ? `Позвать ${N.map(o => `«${o.name}»`).join(', ')}. Угощение — ${fmtM(4)} из общего хлеба` : '', no: no || (!N.length ? 'звать некого: мирных соседей рядом нет' : wait || (g.treasury < g.members.length + 4 ? 'на угощение нет хлеба' : '')) }]; }
  return [];
}
function commonLineWord(S, g, b) {
  if (b.kind === 'well' || b.kind === 'bath') return raiseLine(S, null, g, b);
  if (b.kind === 'granary') return `Общего хлеба ${measN(Math.round(g.treasury))} на ${g.members.length} ${eatersW(g.members.length)}.`;
  if (b.kind === 'market') { const N = marketGuests(S, g); return N.length ? `Раз в месяц сюда едут из ${N.map(o => `«${o.name}»`).join(', ')}.` : 'Прилавки пусты: мирных соседей рядом нет.'; }
  if (b.kind === 'tower') return (g.threat || 0) > 0.4 ? 'Дозорный не сходит с вышки: вокруг неспокойно.' : 'Дозорный скучает. Это хорошо.';
  if (b.kind === 'thing') return g.gov === 'assembly' ? 'Здесь решают вместе с вами.' : 'Камни стоят, решаете вы.';
  return '';
}
function commonUse(S, a, g, o) {
  const b = g.builds.find(x => x.id === o.bid && x.state !== 'ruin' && COMMON_REST[x.kind]); if (!b || b.owner?.type === 'family') return { ok: false, why: 'этой постройки больше нет' };
  const x = commonActs(S, a, g, b).find(y => y.act === o.act && (y.to || 0) === (o.to || 0)); if (!x) return { ok: false, why: 'сейчас так не выйдет' }; if (x.no) return { ok: false, why: x.no };
  if (o.act === 'steam' || o.act === 'listen') return raiseDo(S, a, g, b, o);
  const R = raiseState(S), at = { ok: true, tone: 1, x: b.x, y: b.y, bid: b.id }; R.use[b.id] = S.tick;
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
  return { ...at, said: `Три дня не слышно собственных мыслей. ${gain ? ucFirst(gain) + '.' : ''} Оружие сдавали у входа, и никто не подрался.` };
}
const WISH = { bread: 'хлеба бы побольше', roof: 'своей крыши ждём', safe: 'боязно: соседи злые', peace: 'и так хорошо, не трогайте', share: 'доля у вождя великовата', water: 'за водой далеко' };
function wishOf(S, a, g, m) {
  if (m.wealth < 2) return 'bread'; if (!m.house || m.lodger) return 'roof'; if ((g.threat || 0) > 0.5) return 'safe'; if ((g.take || 0) > 0.22 && raiseTrust(m, a) < 0.3) return 'share';
  const h = houseOf(g, m.house); if (m.sex === 'f' && h && !nearestBuild(g, 'well', h, LIFE_REACH) && (g.wNeed || 0) > 0) return 'water'; return 'peace';
}
// the goods change hands: what one has too much of goes for what the other has too much of; nothing is made of nothing
function marketTrade(S, g, b, N, k) {
  const has = { cloth: 'ткань', pots: 'горшки', salt: 'соль', tools: 'орудия', honey: 'мёд' }, got = [];
  for (const B of N) {
    let best = null; for (const q in has) { const v = (B[q] || 0) / Math.max(1, B.members.length) - (g[q] || 0) / Math.max(1, g.members.length); if ((B[q] || 0) > 2 && v > 0.12 && (!best || v > best.v)) best = { q, v }; }
    if (best) { const n = Math.min(B[best.q] * 0.25, 2 * k), pay = Math.min(n * 0.7, Math.max(0, g.treasury - g.members.length * 2)); if (pay > 0.2) { const m = pay / 0.7; if (best.q === 'tools' && B.ironTools) B.ironTools = Math.min(B.ironTools, B.tools - m); B[best.q] -= m; g[best.q] = (g[best.q] || 0) + m; g.treasury -= pay; B.treasury += pay; got.push(`${has[best.q]} из «${B.name}»`); } }
    const K = key(g.id, B.id); S.hostility[K] = Math.max(0, (S.hostility[K] || 0) - 0.015 * k);
  }
  return got.length ? `выменяли ${got.slice(0, 2).join(' и ')}` : '';
}
// every month, on its own day, the carts come (from raiseDay: only where a hero has built it)
function marketMonth(S, a, g) {
  for (const b of g.builds) if (b.kind === 'market' && b.state !== 'ruin') { const N = marketGuests(S, g); if (!N.length) continue; b.show = S.tick + 2; marketTrade(S, g, b, N, 1); b.guests = N.map(o => o.id); }
}
// finishSite: the kinds of this file
const RAISE_WORKS = new Set(['market']);
function commonFinish(S, g, st) { const b = addBuilding(S, g, st); const L = S._a.get(g.leader); b.ev = log(S, 'tech', `«${g.name}» ставит торговый ряд`, st.x, st.y, g.hue, { gs: [g.id], who: L ? [L.id] : [], why: 'Соседям теперь есть куда везти товар. На торгу не воюют.' }).id; }

/* --- for the page --- */
function commonView(S, a, g) {
  if (g.leader !== a.id) return null;
  const B = S.hero.build && S.hero.build.g === g.id ? S.hero.build : null, O = B && orderOpen(S, x => x.n === B.o), st = B && B.begun && g.site && g.site.id === B.site ? g.site : null, kinds = [];
  for (const k of COMMON_K) {
    const no = commonNo(S, a, g, k), stands = no === 'уже стоит'; if (stands) continue;
    const need = buildNeed(g, k), v = no ? null : commonVotes(S, g, k), st0 = stoneShort(g, k);
    kinds.push({ k, word: ucFirst(BUILD_NOM[k]), give: COMMON[k].give, no, wood: need, cost: `${raiseLogs(need)}${BUILD_KINDS[k].stone ? ` и камня ${BUILD_KINDS[k].stone}` : ''}, в общем запасе ${raiseN(Math.floor(g.wood))}${st0 ? `, камня ${st0}` : ''}`,
      votes: v && (v.no || v.veche) ? v.veche ? `${v.pass ? 'Вече за' : 'Вече откажет'}: ${v.yes} против ${v.no}${v.why && !v.pass ? `. ${ucFirst(v.why)}` : ''}` : v.no > v.yes ? `Многие против: ${v.why}` : '' : '', pass: v ? v.pass : 1 });
  }
  return { kinds, order: B ? { k: B.k, word: ucFirst(BUILD_NOM[B.k]), begun: !!B.begun, why: O ? O.why : '', pct: st ? Math.round(100 * st.prog / Math.max(1e-6, st.need)) : 0, x: (st || B.at || {}).x, y: (st || B.at || {}).y } : null,
    stands: g.builds.filter(b => b.state !== 'ruin' && COMMON_REST[b.kind] && b.owner?.type !== 'family').map(b => ({ bid: b.id, k: b.kind, common: 1, word: ucFirst(buildWordOf(b)), x: b.x, y: b.y, line: commonLineWord(S, g, b), acts: commonActs(S, a, g, b) })) };
}
