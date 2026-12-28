/* ---------- Дело вождя: что деревня ждёт от главы, и что он может велеть прямо сейчас ---------- */
// Два разбора агентов (docs/playtest/review-1.md, review-2.md): взяв власть, вождь годами только ждал. Свои рычаги у
// него были (стройка, руки на стройку, набег, мир и союз, дружина, доля в общем хлебе — 58-roles, 58-hands), но выбрать
// их можно было лишь на совете сезона, а «Моё дело» вождю говорило «Ваша воля». Здесь:
// - chiefNeeds: чего деревня ждёт от главы, самое нужное первым, с людьми и числами (хлеб в амбаре, ропот, вражда
//   соседей, стройки, которых нет) — только чтение, ни одного броска кубика;
// - приказ «chief»: вождь меняет дело сезона посреди сезона — затеять стройку, готовить набег, мириться, собрать
//   дружину, вернуться к порядку; то же, что ответ на совете, только сейчас (seasonPick, как у смены работы);
// - приказ «give»: вождь отдаёт зерно из своего запаса в общий амбар; деревня это видит.
// Мир без играющего героя не тронут: всё это — приказы героя и чтение.

const CHIEF_GIVE_MIN = 5;        // меньше — отдавать нечего: самому до урожая не хватит
const CHIEF_GIVE_COOL = 30;      // одна раздача в месяц
const CHIEF_UNREST = 0.25;       // доля недовольных, при которой ропот — первое, чего ждут от главы
const CHIEF_FOE = 0.3;           // вражда с соседом, которую пора гасить
// стройки в порядке важности для деревни (не в случайном, как на совете), и чего без них не хватает
const CHIEF_GEN = { field: 'нового поля', granary: 'амбара', palisade: 'частокола', tower: 'вышки', fboat: 'лодки', workshop: 'мастерской', bath: 'бани', shrine: 'святилища' };
const HER_BUILD = new Set(['tower', 'workshop', 'bath', 'fboat']); // «на неё»
const CHIEF_BUILD_ORDER = ['field', 'granary', 'palisade', 'tower', 'fboat', 'workshop', 'bath', 'shrine'];
// the barn is far from its bottom: such a village waits for no more fields or boats, and grain given to it is of no use
const BARN_RICH = 0.6;
const barnRich = g => g.treasury > g.members.length * 5 && g.treasury > BARN_RICH * storeCap(g);
function chiefBuildNeed(S, g, k, slack = 0) {
  if (k !== 'field' && g.site && (g.site.build || g.site.kind) === k) return ''; // it is being built already
  const n = g.members.length + slack, se = seasonOf(S.tick, S.climate), th = g.threat || 0;
  if (k === 'field') return g.fields.length < Math.ceil(n / 2.2) + 1 && se !== 0 ? `полей ${g.fields.length} на ${n} ${eatersW(n)}` : '';
  if (k === 'granary') return !g.granary && n >= 4 ? 'амбара нет, и хлеб портится до весны' : '';
  if (k === 'palisade') return !g.walls && g.houses.length >= 3 && th > 0.2 ? 'деревне грозят, а стен нет' : '';
  if (k === 'tower') return !fortOf(g, 'tower') && th > 0.3 ? 'врасплох застанут: дозорной вышки нет' : '';
  if (k === 'fboat') { const b = g.fboats || 0; return (g.landing || g.shoreAt) && b < Math.ceil(n / 6) ? `лодок ${b} на ${n} ${eatersW(n)}` : ''; }
  if (k === 'workshop') return !g.workshop && g.stoneCell != null && n >= 5 ? 'мастерской нет: орудия старые' : '';
  if (k === 'bath') return !buildOf(g, 'bath') && n >= 8 ? 'бани нет: хворых больше' : '';
  // разбор 4: under a fanatic faith the priest of the new shrine may take the rule (57-faith priestMonth): it is said
  if (k === 'shrine') return !g.shrine && n >= 6 ? `святилища нет: деревня держится вместе слабее${(faithOf(S, g.faith) || {}).zeal === 'fanatic' ? '; но вера здесь фанатичная: у святилища будет жрец, а его слово выше вашего' : ''}` : '';
  return '';
}
const CHIEF_DOING = { hunt: 'вы на промысле', field: 'вы в поле', learn: 'вы учитесь', help: 'вы помогаете двору', roof: 'рубите лес на избу', court: 'ходите на посиделки', canvass: 'ходите по дворам' };
// how the timber stands for a building, in words: «брёвен хватает» / «брёвен 3 из 8»
function chiefWood(g, k) { const need = buildNeed(g, k), st = stoneShort(g, k); return !need ? '' : (g.wood >= need ? 'брёвен хватает' : `брёвен ${Math.floor(g.wood)} из ${need}`) + (st ? `, камня ${st}: сначала наносят` : ''); }

// is there a place for it — as chiefSite, but only a look, which must leave the world as it was. Placing a building is
// not a pure question: the town counts each placing (stats.town), a field or a clearing claims its cell the moment it is
// found, the village plan and street layout are drawn on first need, and a plan may draw a lot. All of it is put back.
const CHIEF_CELL = ['occ', 'own', 'forest', 'forestAge', 'wood', 'forestBranches', 'forestStools'];
const shallow = o => o && typeof o === 'object' ? { ...o } : o;
function putBack(o, was) { for (const k of Object.keys(o)) if (!(k in was)) delete o[k]; Object.assign(o, was); }
function chiefSiteSee(S, g, k) {
  const top = {}; for (const f in S) if (typeof S[f] !== 'object' || S[f] === null) top[f] = S[f];
  const st = S.stats && S.stats.town, keepT = st && { ...st }, fs = S.stats && S.stats.footprint, keepF = fs && { ok: { ...fs.ok }, no: { ...fs.no } }; // the tries of a place are counted: a look is not a try
  const keepG = { ...g }, plan = g.plan, keepP = shallow(plan);
  const was = k === 'field' && CHIEF_CELL.map(f => S[f] && (ArrayBuffer.isView(S[f]) || Array.isArray(S[f]) ? S[f].slice() : { ...S[f] }));
  const r = chiefSite(S, g, k);
  if (was && r && r.c != null) CHIEF_CELL.forEach((f, i) => { const A = S[f], W = was[i]; if (!A || !W) return; if (r.c in W) A[r.c] = W[r.c]; else delete A[r.c]; });
  if (keepT) S.stats.town = keepT; else if (S.stats) delete S.stats.town; if (keepF) S.stats.footprint = keepF; else if (S.stats) delete S.stats.footprint;
  if (plan) putBack(plan, keepP);
  putBack(g, keepG);
  for (const f in S) if (!(f in top) && (typeof S[f] !== 'object' || S[f] === null)) delete S[f];
  Object.assign(S, top);
  return r;
}
// so little in the common store that the village builds nothing of its own and all hands go to food (the works' own rule, 56-works)
const leanStore = (g, season) => ((g.members.length <= 6 && g.treasury < g.members.length * 3) || g.treasury < g.members.length * 1.2) && season !== 0;
// what the village waits for from its chief, the most pressing first: { k, text, act? }
function chiefNeeds(S, a, g) {
  const out = [], n = g.members.length, H = S.hero, T = H && H.task;
  // a low common store is no hunger by itself (it is shared out every month, and people eat at home): said is what it does
  const lean = leanStore(g, seasonOf(S.tick, S.climate)), rich = barnRich(g);
  if (g.treasury < n * 1.5) {
    const bare = g.members.filter(id => { const m = S._a.get(id); return m && m.id !== a.id && m.wealth < 1; }).length;
    if (bare || lean) out.push({ k: 'bread', text: `в общем ${g.granary ? 'амбаре' : 'запасе'} ${measN(g.treasury)} на ${n} ${eatersW(n)}${bare ? `, а дома пусто у ${bare} ${pl(bare, 'человека', 'человек', 'человек')}` : ''}${lean ? `${bare ? '; ' : ': '}пока он так мал, стройки стоят` : ''}` });
  }
  const F = chiefFade(S, a, g); if (F) out.push({ k: 'fade', text: fadeText(S, g, F) });
  const un = unhappy(S, g);
  if (n >= 4 && un / Math.max(1, n - 1) >= CHIEF_UNREST) out.push({ k: 'unrest', text: `недовольных ${un} из ${n - 1}` });
  let foe = null, fh = CHIEF_FOE;
  for (const B of S.groups) {
    if (B === g || !B.home || B.dead || allied(S, g.id, B.id) || !S._a.get(B.leader)) continue;
    const h = S.hostility[key(g.id, B.id)] || 0;
    if (h >= fh && Math.hypot(B.home.x - g.home.x, B.home.y - g.home.y) <= 450) { fh = h; foe = B; }
  }
  if (foe) out.push({ k: 'peace', g: foe.id, text: `с «${foe.name}» ${hostWord(fh)}` });
  const B = H && H.build && H.build.g === g.id ? H.build : null; // what he has already ordered is not waited for
  for (const k of CHIEF_BUILD_ORDER) {
    if (B && B.k === k || rich && (k === 'field' || k === 'fboat')) continue; // a full barn asks for no more fields
    const why = chiefBuildNeed(S, g, k);
    if (why && chiefSiteSee(S, g, k)) out.push({ k, build: true, text: why });
  }
  return out;
}
// can the chief change his season's work today (the same gates as a change of work: 58-work-change)
// applying: the order was given in the morning and is carried out at the day's end — a turn of the old work that came up
// during that day came after it and goes with the old work; and the day it was given was still the season's
function chiefWhyNot(S, a, g, applying = false) {
  const old = x => !applying || x.k !== 'case' || x.t < S.tick;
  const H = S.hero, T = H && H.task;
  if (!a || !deciding(S, a)) return 'приказывает сам герой';
  if (!g || !g.home || g.dead || g.leader !== a.id) return 'приказывать деревне может только глава';
  if (!T || T.key !== seasonKey(S)) return 'сначала выберите дело на сезон';
  if (T.favor) return 'вы обещали помочь двору: сначала исполните обещание';
  if (a.war || a.car || unfree(a)) return 'сейчас вы не вольны распоряжаться';
  if (['case', 'season', 'war', 'hands'].some(k => askOpen(S, k, old))) return 'сначала ответьте на открытый вопрос';
  if (!applying && seasonKey({ tick: S.tick + 1, climate: S.climate }) !== T.key) return 'завтра новый сезон: тогда и решите на совете';
  if (T.k === 'build' && H.build && H.build.begun) return `${BUILD_NOM[H.build.k]} уже строится: сезон отдан стройке`;
  if (T.k === 'raid' && T.war) return 'войско уже в походе';
  return '';
}
// what he could set the village to now, each as the season's council would offer it: { k, label, sub }
function chiefCan(S, a, g, applying = false) {
  if (chiefWhyNot(S, a, g, applying)) return [];
  const T = S.hero.task, out = [], n = g.members.length;
  // one building at a time (58-roles: S.hero.build): a new one in place of one not begun says so
  const HB = S.hero.build && S.hero.build.g === g.id && !S.hero.build.begun ? S.hero.build : null, held = chiefHeld(S, g); // held: laid out on the map by himself
  for (const x of chiefNeeds(S, a, g)) {
    if (x.build && !(T.k === 'build' && T.bk === x.k) && (!held || held === x.k)) out.push({ k: x.k, label: `Затеять ${BUILD_ACC[x.k]}${HB ? ` вместо ${CHIEF_GEN[HB.k]}` : ''}`, sub: [x.text, chiefWood(g, x.k), ...chiefPrice(S, a, g, x.k)].filter(Boolean).join('; ') });
  }
  const P = peaceTarget(S, g);
  if (P && T.k !== 'peace') { const h = S.hostility[key(g.id, P.id)] || 0; out.push({ k: 'peace', label: h > 0.1 ? `Мириться с «${P.name}»` : `Звать «${P.name}» в союз`, sub: [`дары из общего амбара — до ${measG(chiefGift(g))}`, ...chiefPrice(S, a, g, 'peace')].join('; ') }); }
  const R = raidTarget(S, g, applying ? 0.85 : 1);
  if (R && n >= 5 && T.k !== 'raid') out.push({ k: 'raid', label: `Готовить набег на «${R.name}»`, sub: [`у них в амбаре ${measN(Math.round(R.treasury))}; ${oddsWord(raidOdds(S, g, R))}`, ...chiefPrice(S, a, g, 'raid')].join('; ') });
  const rp = retinuePicks(S, g, a);
  if (n >= 5 && rp.length && a.wealth >= RET_GIFT * rp.length && T.k !== 'retinue') out.push({ k: 'retinue', label: 'Собрать дружину', sub: [`${rp.map(m => m.name).join(' и ')}: по ${measN(RET_GIFT)} из вашего запаса`, ...chiefPrice(S, a, g, 'retinue')].join('; ') });
  if (T.k !== 'rule') out.push({ k: 'rule', label: 'Править: держать порядок', sub: `недовольных ${unhappy(S, g)} из ${n - 1}` });
  return out;
}
/* --- цена выбора вождя (разбор 4): the card offered the right deed and it always worked: a choice between two good
   deeds cost nothing. What a deed takes is now said with it, in the world's own numbers: the logs it uses and whose house
   then waits (his ordered building goes first and a village raises one building at a time, 40-jobs), the building the
   rest of the timber no longer covers, the grain gifts leave in the common granary, the men a raid takes, and his own
   season's work that he drops for it. --- */
// the price as a sentence of the council's option: «Цена: …»
const priceSay = P => P.length ? ` Цена: ${P.join('; ')}.` : '';
const OWN_DROP = { hunt: 'промысел', field: 'своё поле', learn: 'учёбу', help: 'помощь двору', roof: 'рубку леса на свою избу', court: 'посиделки', canvass: 'обход дворов' };
// the timber a family's next house takes (as newHouseSite counts it)
function yardNextWood(g) { const nx = g.yardNext; if (!nx) return 0; const hk = HOUSE_KIND[nx.hk] ? nx.hk : 'house'; return HOUSE_KIND[hk].wood - (hk !== 'hut' && g.workshop ? 1 : 0); }
function chiefPrice(S, a, g, k) {
  const H = S.hero, T = H && H.task, out = [], n = g.members.length;
  if (BUILD_NOM[k] && k !== 'field') {
    const need = buildNeed(g, k), wood = Math.floor(g.wood || 0);
    if (need && wood >= need) {
      // it goes first only if it can be begun now: in a thaw, not in the sowing or the harvest, with the days its kind needs
      // before the harvest, and with its stone in store (beginSite); otherwise the family's house may well be raised before it
      const K = BUILD_KINDS[k], now = constructionSeason(S, g) === 'open' && !g.site && !stoneShort(g, k) && !(K && K.window && buildWindow(S, g) < K.window);
      const left = wood - need, fam = heroFamily(S, g, a)[0], nx = g.yardNext && g.yardNext.head !== fam ? S._a.get(g.yardNext.head) : null;
      if (nx && nx.group === g.id) {
        const hw = yardNextWood(g);
        if (now) out.push(left < hw ? `избу семье ${nameCase(nx, 'genitive')} отложат: на неё останется ${left} ${pl(left, 'воз', 'воза', 'возов')}, а нужно ${hw}` : `избу семье ${nameCase(nx, 'genitive')} начнут только после`);
        // not now: which goes first is the season's to say (a family under no roof may begin first), but the timber is one
        else if (left < hw) out.push(`на ${HER_BUILD.has(k) ? 'неё' : 'него'} и на избу семье ${nameCase(nx, 'genitive')} брёвен вместе не хватит: нужно ${need} и ${hw}, в общине ${wood}`);
      }
      if (heroHomeOrdered(S, g) && left < roofCost(g)) out.push(now ? `вашу избу отложат: на неё останется ${left} ${pl(left, 'воз', 'воза', 'возов')}, а нужно ${roofCost(g)}`
        : `на ${HER_BUILD.has(k) ? 'неё' : 'него'} и на вашу избу брёвен вместе не хватит: нужно ${need} и ${roofCost(g)}, в общине ${wood}`);
      const B = H && H.build && H.build.g === g.id ? H.build.k : null;
      const o = CHIEF_BUILD_ORDER.find(x => x !== k && x !== 'field' && x !== B && buildNeed(g, x) && buildNeed(g, x) <= wood && buildNeed(g, x) > left && chiefBuildNeed(S, g, x));
      if (o) out.push(`на ${BUILD_ACC[o]} брёвен уже не хватит`);
    }
  }
  // the shrine takes one of the village for good: the priest stands by it, not at work (40-jobs: pray comes first);
  // a zealous faith's priest condemns a chief who does not keep it (57-faith priestMonth)
  if (k === 'shrine') {
    out.push(`при святилище встанет жрец: один из ${n} уже не выйдет на работу`);
    const f = faithOf(S, g.faith);
    if (f && f.zeal === 'zealous' && ((a.piety || 0) < 0.35 || a.faith !== g.faith)) out.push(`вера здесь ревностная, а вы ${a.faith !== g.faith ? 'чужой веры' : 'богов забыли'}: жрец сможет осудить вас перед людьми`);
  }
  if (k === 'peace') { const left = g.treasury - chiefGift(g); if (left < n * 2.5) out.push(`в общем ${g.granary ? 'амбаре' : 'запасе'} останется ${measN(Math.max(0, left))} на ${n} ${eatersW(n)}${left < n * 1.5 ? ' — это мало' : ''}`); }
  if (k === 'raid') {
    const R = raidTarget(S, g), nb = warband(S, g).length, h = R ? S.hostility[key(g.id, R.id)] || 0 : 0;
    if (R) out.push(`уйдут ${nb} ${pl(nb, 'воин', 'воина', 'воинов')}, кто-то может не вернуться; ${h >= 0.12 ? `вражда с «${R.name}» станет злее` : `«${R.name}» станет врагом надолго`}`);
  }
  if (T && T.key === seasonKey(S) && OWN_DROP[T.k]) out.push(`своё дело сезона — ${OWN_DROP[T.k]} — бросите`);
  return out.filter(Boolean);
}
const chiefGift = g => Math.round(Math.min(4, Math.max(1, g.treasury * 0.08), Math.max(0, g.treasury) * 0.3) * 10) / 10;
// how much he would give to the common granary now, 0 if he cannot
function chiefGive(S, a, g) {
  const H = S.hero;
  if (!a || !g || g.leader !== a.id || a.wealth < CHIEF_GIVE_MIN || barnRich(g) || S.tick - (H.giveT ?? -1e9) < CHIEF_GIVE_COOL) return 0;
  return Math.round(Math.min(a.wealth - 2, Math.max(3, g.members.length * 0.5)) * 10) / 10;
}

/* --- the orders --- */
// change the season's work now: o.k — a building's kind, or rule / raid / peace / retinue
function chiefCmd(S, o) {
  const H = S.hero, a = S._a.get(o.by), g = a && a.group && S._g.get(a.group);
  const no = chiefWhyNot(S, a, g, true); if (no) return { ok: false, why: no };
  // somebody may leave or die in the night after the button was pressed: a village of eight does not lose its bath for that
  const c = chiefCan(S, a, g, true).find(x => x.k === o.k) || (BUILD_NOM[o.k] && chiefBuildNeed(S, g, o.k, 2)); if (!c) return { ok: false, why: 'это сейчас не затеять' };
  H.asks = (H.asks || []).filter(x => !(x.k === 'case' && x.t >= S.tick)); // the turn of the work he leaves goes with it
  const old = H.task, build = !!BUILD_NOM[o.k];
  const x = { s: old.s };
  if (build) x.build = [o.k];
  if (o.k === 'raid') x.raid = raidTarget(S, g, 0.85)?.id;
  if (o.k === 'peace') { const P = peaceTarget(S, g); x.peace = P && P.id; x.gift = chiefGift(g); }
  if (o.k === 'retinue') x.ret = retinuePicks(S, g, a).map(m => m.id);
  const r = seasonPick(S, a, x, build ? 'build' : o.k, (why, ok) => ({ ok: ok !== false, why }));
  if (!r.ok) return r;
  // the old season's order that was not begun is off, and says why (a building is replaced by orderBuild itself)
  if (old.o && old.o !== H.task.o) { const O = orderOpen(S, y => y.n === old.o); if (O) orderSet(S, O, 'off', `вы сменили дело: ${lcFirst(c.label)}`, 'changed'); }
  const T = H.task;
  T.hid = a.id; T.g = g.id; T.changed = true; T.cases = old.cases || 0; T.caseT = old.caseT ?? old.t;
  caseNote(T, `с рассвета новое дело — ${lcFirst(c.label)}`);
  habitDrop(S, 'off');
  return { ok: true };
}
// give grain from one's own store to the common granary
// cheap grain is bought by the neighbours (41-trade): two hundred measures could leave the barn in a day, and the chief
// was never told where they went. S.hero.sold = { g, t, v, to: [villages], got: { good: how much } }
const SOLD_DAYS = 10, SOLD_TELL = 40;
function chiefSold(S, A, B, c, qy) {
  const H = S.hero, a = !H.dead && H.decide && S._a.get(H.id); if (!a || a.group !== B.id || B.leader !== a.id || c.y !== 'food') return;
  const L = H.sold && H.sold.g === B.id && S.tick - H.sold.t <= SOLD_DAYS ? H.sold : (H.sold = { g: B.id, v: 0, to: [], got: {} });
  L.t = S.tick; L.v = Math.round((L.v + qy) * 10) / 10; if (!L.to.includes(A.id)) L.to.push(A.id); L.got[c.x] = (L.got[c.x] || 0) + c.qx;
}
function chiefSoldText(S, g) {
  const L = S.hero.sold; if (!L || L.g !== g.id || S.tick - L.t > SOLD_TELL || L.v < 25 || L.v < 0.2 * (g.treasury + L.v)) return '';
  const to = L.to.map(id => S._g.get(id)).filter(Boolean).slice(0, 2).map(q => `«${q.name}»`).join(' и '), got = Object.entries(L.got).filter(x => x[1] >= 0.5).sort((x, y) => y[1] - x[1]).slice(0, 2).map(([k, q]) => qty(q, k)).join(' и ');
  return got ? ` Соседи${to ? ` из ${to}` : ''} на днях выменяли у вас ${measN(Math.round(L.v))} зерна, взамен привезли: ${got}.` : '';
}
function giveCmd(S, o) {
  const H = S.hero, a = S._a.get(o.by), g = a && a.group && S._g.get(a.group);
  if (!a || !deciding(S, a)) return { ok: false, why: 'раздаёт сам герой' };
  if (!g || !g.home || g.leader !== a.id) return { ok: false, why: 'в общий амбар от себя даёт глава' };
  // as much as the card said, if he still has it: the village may have grown by a mouth since morning
  const can = chiefGive(S, a, g), v = can && o.v > 0 ? Math.min(o.v, Math.round((a.wealth - 2) * 10) / 10) : can;
  if (!(v > 0)) return { ok: false, why: a.wealth < CHIEF_GIVE_MIN ? `у вас меньше ${CHIEF_GIVE_MIN} мер` : barnRich(g) ? 'общий амбар и так полон: лишнее в нём только портится' : 'вы уже давали в этом месяце' };
  a.wealth -= v; g.treasury += v; g.grain = (g.grain || 0) + v; H.giveT = S.tick;
  const n = g.members.length, hungry = g.treasury - v < n * 1.5;
  for (const id of g.members) {
    const m = S._a.get(id); if (!m || m === a || m.age < 14) continue;
    bump(m, a, hungry ? 0.03 : 0.015); m.res = Math.max(0, m.res - (hungry ? 0.04 : 0.02));
  }
  const ev = log(S, 'aid', `${a.name} ${fem(a, 'отдаёт', 'отдаёт')} в общий амбар «${g.name}» ${fmtM(v)} из своего запаса`, g.home.x, g.home.y, g.hue, {
    why: sent([`в амбаре было ${measN(g.treasury - v)} на ${n} ${eatersW(n)}`, hungry ? 'в скудный год щедрость главы помнят долго' : 'щедрость главы деревня видит']), who: [a.id], gs: [g.id] });
  bio(S, a, 'aid', `Отдаёт в общий амбар ${fmtM(v)}`, ev.id);
  return { ok: true, v };
}

/* --- «Дело вождя» in «Моё дело» (58-aim) --- */
function chiefAim(S, a, g, out, push) {
  const H = S.hero, T = H.task, n = g.members.length, need = chiefNeeds(S, a, g), R = heroRival(S);
  out.goal = `Вести «${g.name}»: деревня ждёт от вас дела`;
  const ruling = T && T.key === seasonKey(S) && T.k === 'rule';
  let now = !T || T.key !== seasonKey(S) ? 'дело на сезон ещё не выбрано' : ruling ? `правите, недовольных ${unhappy(S, g)} из ${n - 1}` : roleTail(S, a, g, T).replace(/^([^:]{2,30}): /, '$1 — ') || CHIEF_DOING[T.k] || 'своё дело на сезон';
  // a building he ordered earlier goes on while he does another thing: it is said too
  const B = H.build && H.build.g === g.id && !(T && T.k === 'build' && T.bk === H.build.k) ? H.build : null;
  if (B) now += `; велено ставить ${BUILD_ACC[B.k]} — ${lcFirst(roleTail(S, a, g, { k: 'build', bk: B.k }).replace(/^[^:]*: /, '')) || 'ждёт'}`;
  // his own roof: a chief in a shalash is seen by all (разбор 3)
  const r = heroRoof(S), rb = r && r.build;
  if (r && r.live !== 'own') {
    if (rb && rb.stage === 'ready') now += '; ваша изба готова: к началу месяца переедете';
    else if (rb && rb.stage === 'frame') now += `; ваша изба — сруб поднят на ${rb.pct} из ста`;
    else if (rb && rb.stage === 'ordered') now += `; велено ставить избу вам — ${chiefHomeWait(S, g, rb)}`;
    else now += `; своей избы у вас нет: ${r.live === 'lodge' && r.host ? `живёте на постое у ${nameCase(S._a.get(r.host.id) || { name: r.host.name }, 'genitive')}` : r.live === 'parents' ? 'живёте у родителей' : r.live === 'kin' ? 'живёте у родни' : 'живёте в шалаше'}`;
  }
  const wait = need.filter(x => !(ruling && x.k === 'unrest')), top = need[0];
  const grumble = g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.age >= 16 && m.res > 0.45).sort((p, q) => q.res - p.res || p.id - q.id)[0];
  const gw = grumble && resWhy(S, grumble)[0];
  // when they grumble, why: the first thing they grumble about is said even with a rival on the card (review 3: for 13
  // years a chief feasted 4 of 9 unhappy people, and the card never said that they grumbled at his share)
  const sore = need.some(x => x.k === 'unrest') || (ruling && unhappy(S, g) >= Math.max(2, (n - 1) * CHIEF_UNREST));
  const rp = R && !R.quiet && S._a.get(R.ch) || a, rv = mutOn(S) ? ` ${(personOf(S, S.hero.mut.R) || {}).name} собирает людей против вас: ${mutOf(S).at > S.tick ? `до схода ${mutOf(S).at - S.tick} ${pl(mutOf(S).at - S.tick, 'день', 'дня', 'дней')}` : 'сход сегодня'}.` : R && !R.quiet && R.you && R.n > 0 ? R.cool ? (R.level === 'far' && !R.split ? '' : ` ${R.name} не ${fem(rp, 'смирился', 'смирилась')}: за ${fem(rp, 'ним', 'ней')} ${R.n} из ${R.of}. Деревня недавно выбирала, и ещё ${R.wait} нового вождя искать не станет: время переубедить людей есть.${R.split ? ` Но ${fem(rp, 'он', 'она')} может увести своих.` : ''}`)
    : ` ${R.name} метит на ваше место: за ${fem(rp, 'ним', 'ней')} ${R.n} из ${R.of}.` : '';
  out.block = `Сейчас: ${now}.${wait.length ? ` Деревня ждёт: ${wait.slice(0, 2).map(x => x.text).join('; ')}.` : barnRich(g) ? ` Деревня сыта: в ${g.granary ? 'амбаре' : 'запасе'} ${measN(Math.round(g.treasury))} на ${n} ${eatersW(n)}.` : ' Деревня ничего не просит.'}`
    + `${gw && (sore || !rv) ? ` Ропщет ${grumble.name}: ${gw[0]}.` : ''}`
    + `${sore && H.share === 'low' && g.take > SHARE_LVL.low + 0.03 ? ` Свою долю вы уже убавили: она снижается от месяца к месяцу.` : ''}${rv}`;
  const sold = chiefSoldText(S, g); if (sold) out.block += sold;
  // whose hand the village is under, and who is under his (58-scenes-hand)
  const lord = g.lord && S._g.get(g.lord), mine = S.groups.filter(x => x.lord === g.id && x.home && !x.dead);
  if (lord) out.block += ` Дань «${lord.name}»: ${handPart(Math.min(g.tribRate || 0.02, 0.02))} часть запаса в год.`.replace('ую часть', 'ая часть');
  if (mine.length) out.block += ` Вам платят дань: ${mine.slice(0, 3).map(x => `«${x.name}»`).join(', ')}.`;
  // who is against him (разбор 3): the avenger first, and whether he would take blood money
  const F = chiefFoes(S, a, g), F0 = F[0], vira = F0 && F0.kind === 'blood' ? chiefVira(S, a, F0.o) : null;
  // разбор 4: a priest strong enough deposes the chief (57-faith priestMonth) — pass 11 lost the rule so, with nothing on
  // the card; ответ жрецу: and now he can answer it
  const pc = chiefPriest(S, a, g), pr = pc && pc.threat ? pc.P : null;
  out.block += chiefPriestLine(S, a, g, pc);
  if (F0) out.block += chiefFoeLine(S, F) + (vira && !vira.ok && !vira.cool ? ` Виру ${fem(F0.o, 'он', 'она')} не возьмёт: ${vira.why[0]}.` : '');
  out.who = [R && !R.quiet && R.you && R.n > 0 ? R.ch : null, pr ? pr.id : null, F0 && F0.o.id, grumble && grumble.id].filter(x => x != null);
  if (vira && vira.ok && F0.kill) push({ k: 'cmd', cmd: 'vira', arg: F0.o.id, label: viraLabel(S, F0, vira) });
  if (pr) {
    if (!pc.poor) push({ k: 'cmd', cmd: 'shrine', label: priestGiftLabel(S, pc) });
    if (pc.alien) push({ k: 'sure', cmd: 'convert', label: priestFaithLabel(S, a, pc), tip: 'Вера — навсегда: обратно её так просто не сменить' });
    else if (pc.strong) push({ k: 'sure', cmd: 'unpriest', label: priestOffLabel(S, pc), tip: 'Через год у святилища снова встанет жрец — может быть, тот же' });
  }
  const can = chiefCan(S, a, g), why = chiefWhyNot(S, a, g), give = chiefGive(S, a, g);
  // the deed that answers what the village waits for first
  // a building already ordered and waiting is not undone first thing: another one in its place comes last, if at all
  const swap = x => !!BUILD_NOM[x.k] && !!(H.build && H.build.g === g.id && !H.build.begun);
  const first = top && (top.build ? can.find(x => x.k === top.k && !swap(x)) : top.k === 'peace' ? can.find(x => x.k === 'peace') : null);
  if (top && top.k === 'bread' && give) push({ k: 'cmd', cmd: 'give', arg: give, label: `Отдать в общий амбар ${fmtM(give)} из своего запаса` });
  // what they grumble at first is his own share: he can take less, and that lasts longer than a feast
  if (sore && g.take > 0.18 && (H.share || 'mid') !== 'low' && a.wealth >= AIM_LOW) push({ k: 'share', lvl: 'low', label: `Убавить свою долю урожая (сейчас ${Math.round(g.take * 100)} %): ваш запас будет расти медленнее` });
  if (top && top.k === 'unrest') { const fc = Math.max(0, (H.feastT || -1e9) + FEAST_COOL - S.tick), cost = feastCost(g); if (!fc && a.wealth >= cost) push({ k: 'cmd', cmd: 'feast', label: `Задать пир (${fmtM(cost)})` }); }
  if (first) push({ k: 'cmd', cmd: 'chief', arg: first.k, label: `${first.label}: ${first.sub}` });
  const fold = need.some(x => x.k === 'fade') ? chiefFold(S, a, g) : null;
  if (fold && out.acts.length < 2) push({ k: 'cmd', cmd: 'fold', arg: fold.o.id, label: foldLabel(fold) });
  const home = chiefHome(S, a, g); if (home) push({ k: 'cmd', cmd: 'home', label: chiefHomeLabel(home) });
  const call = callCan(S, a, g); if (call && call.ok) push({ k: 'cmd', cmd: 'call', label: callLabel(g), tip: CALL_TIP }); // the full barn turned into people
  else if (call && call.on) out.block += ` ${ucFirst(call.why)}.`;
  const haul = chiefHaul(S, a, g); if (haul) push({ k: 'cmd', cmd: 'haul', label: haulLabel(haul) });
  if (top && top.k === 'unrest' && T && T.k !== 'rule') { const r = can.find(x => x.k === 'rule'); if (r) push({ k: 'cmd', cmd: 'chief', arg: 'rule', label: r.label }); }
  // what else he could set going now, and the grain he has
  for (const x of can) if (out.acts.length < 2 && x.k !== 'rule' && !swap(x) && !out.acts.some(y => y.arg === x.k)) push({ k: 'cmd', cmd: 'chief', arg: x.k, label: `${x.label}: ${x.sub}` });
  if (give && !out.acts.some(y => y.cmd === 'give') && a.wealth >= 3 * CHIEF_GIVE_MIN) push({ k: 'cmd', cmd: 'give', arg: give, label: `Отдать в общий амбар ${fmtM(give)} из своего запаса` });
  if (vira && vira.ok && !F0.kill && out.acts.length < 3 && !out.acts.some(y => y.cmd === 'vira')) push({ k: 'cmd', cmd: 'vira', arg: F0.o.id, label: viraLabel(S, F0, vira) });
  const sw = top && top.build && can.find(x => x.k === top.k && swap(x));
  if (sw && out.acts.length < 3) push({ k: 'cmd', cmd: 'chief', arg: sw.k, label: `${sw.label}: ${sw.sub}` });
  if (!out.acts.length) out.note = why ? `${ucFirst(why)}.` : 'Затеять сейчас нечего: на совете нового сезона будет из чего выбрать.';
  return out;
}

/* --- гибнущая деревня (разбор 5): in pass 14 the chief's village thinned for three years — families left for the forest,
   the old died — and broke up in the 13th; her card never said so, and there was nothing to choose. The hero's layer
   keeps the village's roll once a month (the world keeps no such history); the card says who left, where to, who is gone
   and who came, and the rule that ends it: under five grown people a village becomes a hamlet and goes over to a
   neighbour (46-hamlets). Then the chief can lead them all there himself — by that same rule, where he is no chief. --- */
const FADE_N = 7;        // a village this small and thinning is near the hamlet's end (under five, 46-hamlets)
const FADE_HOST_D = 380; // as far as a hamlet goes over to a neighbour (46-hamlets)
function chiefFadeDay(S, a, g) {
  const H = S.hero; if (!g || !g.home || S.tick % 30 !== 0) return;
  if (!H.vill || H.vill.g !== g.id) H.vill = { g: g.id, snaps: [] };
  H.vill.snaps.push([S.tick, ...g.members]);
  while (H.vill.snaps.length > 13) H.vill.snaps.shift();
}
// the year's losses of the hero's village, or null when it does not thin: { left: [people], gone, came, n, was }
function chiefFade(S, a, g) {
  const V = S.hero && S.hero.vill; if (!g || !g.home || !V || V.g !== g.id || !V.snaps.length) return null;
  const old = V.snaps[0]; if (S.tick - old[0] < 300) return null;
  const was = old.slice(1), now = new Set(g.members), before = new Set(was), left = [];
  let gone = 0; for (const id of was) if (!now.has(id)) { const m = S._a.get(id); if (!m) gone++; else left.push(m); }
  const came = g.members.filter(id => !before.has(id)).length, n = g.members.length, net = left.length + gone - came;
  if (net < 2 || !(n <= FADE_N + 2 || net >= was.length * 0.2)) return null;
  return { left, gone, came, n, was: was.length, cold: g.coldRun || 0 };
}
function fadeText(S, g, F) {
  const to = [...new Set(F.left.map(m => m.group && S._g.get(m.group)).filter(Boolean).map(o => `«${o.name}»`))].slice(0, 2);
  const parts = [F.left.length ? `ушли ${F.left.length}${to.length ? ` (в ${to.join(', ')})` : ''}` : '', F.gone ? `не стало ${F.gone}` : '', F.came ? `прибыло ${F.came}` : 'не прибыло никого'].filter(Boolean);
  return `деревня редеет: за год ${parts.join(', ')} — взрослых ${F.n} из ${F.was}${F.n < 5 ? '; это уже хутор: в любой месяц его могут увести к соседям' : F.n <= FADE_N ? '; меньше пяти — и деревня станет хутором, её уведут к соседям' : ''}${F.cold >= 4 ? `; дров нет ${F.cold} ${pl(F.cold, 'месяц', 'месяца', 'месяцев')} подряд — семьи уходят туда, где есть лес` : ''}`;
}
// where he can lead them: the village a hamlet would go to (46-hamlets hostFor), not farther
function chiefFold(S, a, g) {
  if (!a || !g || !g.home || g.leader !== a.id || !deciding(S, a) || S.wars.some(w => w.att === g.id || w.def === g.id)) return null;
  const F = chiefFade(S, a, g); if (!F || F.n > FADE_N) return null;
  const h = hostFor(S, g.home.x, g.home.y, g, null, Math.max(5, F.n + 2));
  return h && h.d <= FADE_HOST_D ? { o: h.o, k: h.k, F } : null;
}
function foldLabel(c) { const o = c.o; return `Увести всех в «${o.name}»: там ${o.members.length} ${pl(o.members.length, 'взрослый', 'взрослых', 'взрослых')}${o.woodCell != null ? ', есть лес' : ''}${c.k ? ', там родня' : ''}; вы там будете не глава`; }
function foldCmd(S, o) {
  const a = S._a.get(o.by), g = a && a.group && S._g.get(a.group);
  if (!a || !deciding(S, a)) return { ok: false, why: 'уводит сам герой' };
  if (!g || !g.home || g.leader !== a.id) return { ok: false, why: 'увести деревню может только глава' };
  const c = chiefFold(S, a, g); if (!c) return { ok: false, why: 'деревня не редеет или идти некуда' };
  if (o.to != null && o.to !== c.o.id) return { ok: false, why: `теперь ведут в «${c.o.name}»` };
  const n = g.members.length, nm = g.name;
  const ev = log(S, 'merge', `${a.name} уводит «${nm}» в «${c.o.name}»: ${n} ${pl(n, 'человек', 'человека', 'человек')}`, g.home.x, g.home.y, c.o.hue, {
    why: sent([`«${nm}» редела: ${fadeText(S, g, c.F).replace(/^деревня редеет: /, '')}`, c.k ? `с «${c.o.name}» их связывает родство` : '', `${a.name} ${fem(a, 'решил', 'решила')} не ждать, пока деревня станет хутором`]), who: [a.id, c.o.leader], gs: [g.id, c.o.id] });
  for (const m of g.members.map(id => S._a.get(id))) if (m) bio(S, m, 'move', m === a ? `Уводит «${nm}» в «${c.o.name}»: деревня редела` : `${a.name} уводит «${nm}» в «${c.o.name}»: деревня редела`, ev.id);
  absorb(S, c.o, g, false);
  return { ok: true, g: c.o.id };
}
/* --- изба вождю (разбор 3): a chief lived in a shalash for years — the village raises houses for families in turn, a
   single man gets no turn, and a chief has no season to cut his own logs. Now he can order his own house first: built
   from the common timber by the village, as any house; the family whose turn it was waits, and does not forget it. --- */
const CHIEF_HOME_SLIGHT = 0.1;   // the trust the skipped family loses in him
const CHIEF_HOME_SORE = 0.05;    // and how much more they grumble
// his order stands while he is the chief of that village and has no roof of his own
function heroHomeOrdered(S, g) { const H = S.hero, a = H && S._a.get(H.id); return !!(H && H.decide && H.home && g && H.home.g === g.id && a && a.group === g.id && g.leader === a.id); }
// can he order it now: the timber it takes, what the village has, whose turn it was
function chiefHome(S, a, g) {
  const H = S.hero;
  if (!a || !g || !g.home || g.dead || g.leader !== a.id || !deciding(S, a) || heroHomeOrdered(S, g)) return null;
  const r = heroRoof(S); if (!r || r.live === 'own' || (r.build && r.build.stage !== 'logs')) return null;
  const [k] = heroFamily(S, g, a), nx = g.yardNext && g.yardNext.head !== k ? S._a.get(g.yardNext.head) : null;
  return { wood: roofCost(g), have: Math.floor(g.wood || 0), skip: nx && nx.group === g.id ? nx : null, k };
}
function chiefHomeLabel(c) { return `Велеть ставить избу себе: брёвен в общем запасе ${Math.min(c.have, c.wood)} из ${c.wood}${c.skip ? `; очередь была за ${nameCase(c.skip, 'instrumental')} — обидятся` : ''}`; }
function homeCmd(S, o) {
  const H = S.hero, a = S._a.get(o.by), g = a && a.group && S._g.get(a.group);
  if (!a || !deciding(S, a)) return { ok: false, why: 'велит сам герой' };
  if (!g || !g.home || g.leader !== a.id) return { ok: false, why: 'велеть деревне может только глава' };
  const c = chiefHome(S, a, g); if (!c) return { ok: false, why: heroHomeOrdered(S, g) ? 'уже велено' : 'изба у вас уже есть или ставится' };
  H.home = { g: g.id, t: S.tick, skip: c.skip ? c.skip.id : null };
  const ev = note(S, 'house', `${a.name}, ${fem(a, 'глава', 'глава')} «${g.name}», велит ставить избу прежде себе${c.skip ? `, а не семье ${nameCase(c.skip, 'genitive')}` : ''}`, g.home.x, g.home.y, g.hue,
    { why: sent([`у ${nameCase(a, 'genitive')} нет своей избы`, c.skip ? `${c.skip.name} ждал${fem(c.skip, '', 'а')} своей очереди` : 'очереди на избу нет']), who: [a.id, ...(c.skip ? [c.skip.id] : [])], gs: [g.id] });
  if (c.skip) for (const m of familiesOf(S, g).get(c.skip.id) || [c.skip]) if (m.age >= 14) { bump(m, a, -CHIEF_HOME_SLIGHT); m.res = Math.min(1, (m.res || 0) + CHIEF_HOME_SORE); }
  bio(S, a, 'house', `Велит деревне ставить избу себе${c.skip ? ` прежде семьи ${nameCase(c.skip, 'genitive')}` : ''}`, ev.id);
  heroRoofNext(S, g, familiesOf(S, g)); // the turn changes at once
  return { ok: true };
}
// every day: the order ends when he has his roof, or is no longer the chief there
function chiefHomeDay(S, a, g) {
  const H = S.hero; if (!H || !H.home) return;
  if (!a || !g || g.id !== H.home.g || g.leader !== a.id || hasOwnRoof(S, g, heroFamily(S, g, a)[1])) delete H.home;
}
// what his ordered house waits for, in the words the building card uses (58-orders)
function chiefHomeWait(S, g, b) {
  if (!b.next) { const h = g.yardNext && S._a.get(g.yardNext.head); return `сперва достраивают избу ${h ? nameCase(h, 'genitive') : 'другой семьи'}`; }
  if (b.wood < b.need) { const n = timberHands(S, g); return `ждёт брёвен: в общем запасе ${b.wood} из ${b.need}, ${n ? `возят ${ordNum(n)}` : woodIdle(S, g)}`; }
  const cs = constructionSeason(S, g);
  if (cs === 'frozen') return 'ждёт оттепели: в мороз не строят';
  if (g.site) return `ждёт очереди: сейчас ставят ${siteWord(S, g.site)}`;
  if (cs === 'fieldRush') return inHarvest(S.tick) ? 'ждёт конца жатвы: все руки в поле' : 'ждёт конца сева: все руки в поле';
  return 'брёвна есть: начнут, как старшие назначат день (раз в месяц)';
}

/* --- сваты вождя (разбор 3): a chief does not leave his village, and when it has no free one of his years he stayed
   single for years (in the check, 3 chiefs of 12 for five to ten years; in pass 8 he died single and the line broke).
   Now he sends matchmakers to another village: the bride's kin weigh him by the reckoning a woman uses (matchScore) as
   if he lived at the edge of a courting walk — the matchmakers close the distance — and a chief's house is an honour;
   the gifts the matchmakers carry count too. She comes to live in his village (marry: the wife moves, unless she leads).
   A refusal stands for half a year: the matchmakers do not go to the same village again sooner. --- */
const SVAT_GIFT = 2;        // what the matchmakers carry, from his own store; given whatever the answer
const SVAT_GIFT_W = 0.2;    // what the gifts weigh in the answer
const SVAT_HONOR = 0.3;     // to marry the head of a village is an honour
const SVAT_COOL = 180;      // after a refusal, days before matchmakers go to that village again
const SVAT_N = 3;           // the brides the card weighs
// whom his matchmakers could go to now, best first: { b, g, v, ok, why[], gift }
function chiefSvaty(S, a, g, n = SVAT_N) {
  if (!a || !g || !g.home || a.spouse || a.age < WED_AGE || S.tick - (a.widowT || -1e9) < 360) return [];
  const lead = g.leader === a.id; // разбор 5: anyone may send them; a chief's are an honour
  const H = S.hero, gift = a.wealth >= SVAT_GIFT, out = [];
  for (const b of S.agents) {
    if (b.sex === a.sex || b.spouse || b.age < WED_AGE || b.age >= 52 || b.vow || b.captive || b.unfree || kin(a, b) || Math.abs(a.age - b.age) > 14) continue;
    const bg = b.group && S._g.get(b.group); if (!bg || bg === g || !bg.home || bg.dead || bg.leader === b.id) continue;
    const f = a.sex === 'f' ? a : b, m = a.sex === 'f' ? b : a, gf = S._g.get(f.group), gm = S._g.get(m.group);
    const d = Math.min(320, Math.hypot(g.home.x - bg.home.x, g.home.y - bg.home.y)), hh = S.hostility[key(g.id, bg.id)] || 0;
    const v = matchScore(S, f, m, d, gm, gf) + (lead ? SVAT_HONOR : 0) + (gift ? SVAT_GIFT_W : 0);
    const cool = Math.max(0, ((H.svat || {})[bg.id] || -1e9) + SVAT_COOL - S.tick);
    const why = [];
    if (hh > 0.55) why.push(`между «${g.name}» и «${bg.name}» вражда`);
    if (cool) why.push(`«${bg.name}» недавно отказала вашим сватам: снова идти через ${cool} ${pl(cool, 'день', 'дня', 'дней')}`);
    if (v < COURT_MIN && !why.length) why.push(...courtWhy(S, f, m).filter(w => w !== 'живут слишком далеко'), ...(gift ? [] : ['сватам нечем одарить родню: у вас нет и двух мер']));
    if (v < COURT_MIN && !why.length) why.push(`${b.name} не по сердцу такой ${a.sex === 'f' ? 'жених' : 'брак'}`);
    out.push({ b, g: bg, v, ok: !why.length, why, gift, moves: wedMover(S, f, m) === a });
  }
  return out.sort((x, y) => (y.ok - x.ok) || (y.v - x.v) || (x.b.id - y.b.id)).slice(0, n);
}
function svatyLabel(S, c) {
  const gift = c.gift ? ` (дары — ${SVAT_GIFT} меры из вашего запаса)` : '';
  // who moves is the wedding's rule (52-people wedMover): a wife to her husband, a husband to a wife with a house of her own
  if (c.moves) return `${c.b.sex === 'm' ? `Сосватать вас за ${nameCase(c.b, 'accusative')}` : `Послать сватов к ${nameCase(c.b, 'dative')}`} в «${c.g.name}»${gift}: вы переедете к ${fem(c.b, 'нему', 'ней')}`;
  return `Послать сватов к ${nameCase(c.b, 'dative')} в «${c.g.name}»${gift}: ${fem(c.b, 'он', 'она')} переедет к вам`;
}
function svatyCmd(S, o) {
  const H = S.hero, a = S._a.get(o.by), b = S._a.get(o.to), g = a && a.group && S._g.get(a.group);
  if (!a || !deciding(S, a)) return { ok: false, why: 'сватов шлёт сам герой' };
  if (!g || !g.home) return { ok: false, why: 'сватов шлют из своей деревни' };
  if (!b) return { ok: false, why: 'нет такого человека' };
  const c = chiefSvaty(S, a, g, 1e9).find(x => x.b === b);
  if (!c) return { ok: false, why: `к ${nameCase(b, 'dative')} сватов не пошлёшь` };
  if (c.why.some(w => /вражда|недавно отказала/.test(w))) return { ok: false, why: c.why[0] };
  if (c.gift) { a.wealth -= SVAT_GIFT; const to = S._a.get(b.father) || S._a.get(b.mother) || b; to.wealth += SVAT_GIFT; }
  const St = kinStats(S); St.courted++;
  if (c.ok) { St.wed++; bio(S, a, 'love', `Шлёт сватов к ${nameCase(b, 'dative')} в «${c.g.name}»`); marry(S, a.sex === 'f' ? a : b, a.sex === 'f' ? b : a); return { ok: true, wed: true }; }
  St.refused++; (H.svat = H.svat || {})[c.g.id] = S.tick;
  const ev = note(S, 'marriage', `Сваты ${nameCase(a, 'genitive')} в «${c.g.name}»: ${b.name} — отказ`, c.g.home.x, c.g.home.y, c.g.hue, { who: [a.id, b.id], gs: [g.id, c.g.id], why: sent(c.why) });
  bio(S, a, 'love', `Шлёт сватов к ${nameCase(b, 'dative')} в «${c.g.name}»: отказ`, ev.id);
  return { ok: true, wed: false, why: c.why.join('; ') };
}

/* --- враги вождя (разбор 3): pass 8 ended with the chief killed by a man of his own village avenging his wife; the
   chronicle said why, the card had named only the rival for his place. Now «Сейчас» names who swore blood against him
   (o.feud.L — the one fatesMonth lets an avenger kill, if they live in one village) and a sworn enemy in the village;
   and the chief can offer blood money himself, from his own store. The avenger answers by the reckoning the elders use
   (bloodOrWergild), without its dice: a custom of blood money takes it, a custom of blood for blood does not, otherwise
   the old people, the avenger's trust and his pride decide. A refusal stands for a year. --- */
const VIRA_PRICE = { wergild: 4, none: 7 }; // what it takes, as in bloodOrWergild
const VIRA_MIN = 0.15;   // the reckoning at which he takes it
const VIRA_COOL = 360;   // after a refusal, days before the chief offers it to him again
const FOE_MIN = 0.4;     // an enemy tie this strong is named on the card
// who is against him: { o, kind: 'blood'|'enemy', near (lives in his village), kill (fatesMonth lets him strike), why }
function chiefFoes(S, a, g) {
  const out = [];
  for (const o of S.agents) {
    if (o === a || o.captive) continue;
    const f = o.feud, near = o.group === a.group;
    if (f && !f.done && f.L === a.id) { out.push({ o, kind: 'blood', near, kill: near && o.ambition > 0.4 && o.age > 17, why: `мстит вам за ${feudKin(f)}` }); continue; }
    const b = o.bonds && o.bonds[a.id];
    if (near && b && b[0] === 'enemy' && !b[4] && b[2] >= FOE_MIN && o.age >= 16) out.push({ o, kind: 'enemy', near, kill: false, why: typeof b[3] === 'string' ? b[3] : '' });
  }
  return out.sort((x, y) => (y.kill - x.kill) || ((y.kind === 'blood') - (x.kind === 'blood')) || (y.near - x.near) || (x.o.id - y.o.id));
}
function chiefFoeLine(S, F) {
  const x = F[0]; if (!x) return '';
  const where = x.near ? 'живёт в вашей деревне' : x.o.group && S._g.get(x.o.group) ? `живёт в «${S._g.get(x.o.group).name}»` : 'бродит без деревни';
  const more = F.length > 1 ? ` Врагов у вас ${F.length}.` : '';
  return x.kind === 'blood' ? ` Кровник: ${x.o.name} ${x.why} — ${where}${x.kill ? ' и может убить вас' : ''}.${more}`
    : ` Враг в деревне: ${x.o.name} держит на вас зло${x.why ? `: «${x.why}»` : ''}.${more}`;
}
// can he buy the blood off now: { price, ok, why[] }
function chiefVira(S, a, o) {
  const f = o && o.feud; if (!a || !f || f.done || f.L !== a.id) return null;
  const og = S._g.get(o.group), cu = og && (og.customs || {}).blood, price = VIRA_PRICE[cu === 'wergild' ? 'wergild' : 'none'];
  const H = S.hero, cool = Math.max(0, ((H.vira || {})[o.id] || -1e9) + VIRA_COOL - S.tick), why = [];
  if (cool) why.push(`${o.name} недавно ${fem(o, 'отказался', 'отказалась')} от виры: снова предлагать через ${cool} ${pl(cool, 'день', 'дня', 'дней')}`);
  if (a.wealth < price) why.push(`на виру нужно ${fmtM(price)}, у вас ${fmtM(Math.max(0, a.wealth))}`);
  const pr = og && og.cult && og.cult.pride, tr = o.trust[a.id] || 0;
  const v = cu === 'wergild' ? 1 : cu === 'revenge' ? -1 : 0.2 + 0.4 * (og ? elders(S, og) : 0) + 0.3 * tr - 0.15 * o.ambition + (pr === 'peace' ? 0.15 : pr === 'honor' ? -0.15 : 0);
  const no = [];
  if (cu === 'revenge') no.push(`в «${og.name}» обычай: кровь за кровь, брать за неё серебро позорно`);
  else if (v < VIRA_MIN) { if (o.ambition > 0.6) no.push(`${o.name} горд${fem(o, '', 'а')}: ${fem(o, 'ему', 'ей')} нужна кровь, а не меры`); if (tr < -0.1) no.push(`${o.name} вам не верит`); if (pr === 'honor') no.push(`в «${og.name}» гордятся честью, а не миром`); if (!no.length) no.push(`старших в «${og ? og.name : 'деревне'}» мало, уговорить ${fem(o, 'его', 'её')} некому`); }
  return { price, cool, poor: a.wealth < price, ok: !why.length && !no.length, why: why.concat(no), no };
}
function viraLabel(S, x, c) { return `Предложить виру ${nameCase(x.o, 'dative')}: ${fmtM(c.price)} из вашего запаса — ${fem(x.o, 'он', 'она')} согласится`; }
function viraCmd(S, o) {
  const H = S.hero, a = S._a.get(o.by), b = S._a.get(o.to);
  if (!a || !deciding(S, a)) return { ok: false, why: 'виру предлагает сам герой' };
  const c = chiefVira(S, a, b); if (!c) return { ok: false, why: `${b ? b.name : 'этот человек'} не мстит вам` };
  if (c.cool || c.poor) return { ok: false, why: c.why[0] };
  const f = b.feud, og = S._g.get(b.group);
  if (!c.ok) {
    (H.vira = H.vira || {})[b.id] = S.tick;
    const ev = note(S, 'case', `${a.name} предлагает ${nameCase(b, 'dative')} виру за ${feudKin(f)} — ${b.name} не берёт`, b.x, b.y, og ? og.hue : 0, { who: [a.id, b.id], gs: [a.group, b.group].filter(Boolean), why: sent(c.no) });
    bio(S, a, 'wergild', `Предлагает виру ${nameCase(b, 'dative')}: отказ`, ev.id);
    return { ok: true, took: false, why: c.no.join('; ') };
  }
  a.wealth -= c.price; b.wealth += c.price;
  f.done = S.tick; f.settled = true; f.out = 'settled';
  const ev = log(S, 'case', `${a.name} платит виру за ${feudVictim(f)}: ${b.name} принимает выкуп и не мстит`, b.x, b.y, og ? og.hue : 0,
    { why: sent([`${b.name} ${yrs(Math.max(1, Math.round((S.tick - f.t) / 360)))} ${fem(b, 'ждал', 'ждала')} мести за ${feudKin(f)}`, `${a.name} ${fem(a, 'сам', 'сама')} ${fem(a, 'принёс', 'принесла')} ${fmtM(c.price)}`, 'цепочка мести обрывается, но обида остаётся']), who: [b.id, a.id], gs: [a.group, b.group].filter(Boolean), causes: f.ev ? [f.ev] : undefined });
  f.endEv = cite(S, ev.id);
  bio(S, b, 'wergild', `Принимает виру за ${feudKin(f)} от ${nameCase(a, 'genitive')}`, ev.id);
  bio(S, a, 'wergild', `Платит виру ${nameCase(b, 'dative')}, чтобы оборвать месть`, ev.id);
  bond(S, b, a, 'rival', `${fem(a, 'заплатил', 'заплатила')} виру за ${feudKin(f)}`, 0.4, false, ev.id);
  return { ok: true, took: true };
}

/* --- ответ жрецу (к «можно играть», шаг 2): a zealous faith's priest condemns a godless or cruel chief and a fanatic
   one deposes him (57-faith priestMonth). Разбор 4 put that on the card, but the chief could only watch. Three deeds,
   each with its price on the button and its outcome in the chronicle; the world without a hero never takes them:
   - a gift to the shrine: grain from his own store to the priest, who keeps silent a year — the world's own priestCool,
     which already holds the priest's word after a condemnation;
   - the village's faith: he takes it and is no longer «of a foreign faith»; his kin of the old faith turn from him;
   - the priest set aside: for a year nobody serves at the shrine (40-jobs gives prayer no hand while g.unpriest), the
     faithful resent it and the village trusts the chief less; only a chief who weighs more than the priest can. --- */
const PRIEST_YEAR = 360, PRIEST_OFF_LEGIT = 0.15, PRIEST_OFF_RES = 0.15, PRIEST_KIN_TRUST = 0.2;
function priestGiftPrice(g) { return Math.min(8, Math.max(3, Math.round(2 + g.members.length * 0.25))); }
// the priest against this chief, in the terms of priestMonth: null where there is no zealous priest at all
function chiefPriest(S, a, g) {
  const f = g && faithOf(S, g.faith); if (!a || !f || !f.zeal || f.zeal === 'warm' || !g.home || g.leader !== a.id) return null;
  const P = g.members.map(id => S._a.get(id)).find(m => m && m.job === 'pray' && m !== a) || null, off = Math.max(0, (g.unpriest || 0) - S.tick);
  if (!P && !off) return null;
  const cruel = !!(g.tyr && g.tyr.L === a.id && S.tick - g.tyr.t < 360 * 5), alien = a.faith !== g.faith, godless = alien || (a.piety || 0) < 0.35;
  const quiet = Math.max(0, (g.priestCool || 0) - S.tick);
  const can = f.zeal === 'fanatic' ? !!P && P.status > a.status * 0.4 : cruel || godless;
  const faithful = g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m !== P && m.faith === g.faith);
  const kin = alien ? kinOf(S, a).filter(o => o.faith && o.faith === a.faith) : [];
  return { f, P, off, quiet, cruel, alien, godless, threat: can && !quiet && !off, price: priestGiftPrice(g), poor: a.wealth < priestGiftPrice(g), strong: !!P && a.status > P.status, faithful, kin };
}
// what the card says of him: the threat and its cause, or how long he keeps silent
function chiefPriestLine(S, a, g, c) {
  if (!c) return '';
  if (c.off) return ` У святилища нет жреца ещё ${c.off} ${pl(c.off, 'день', 'дня', 'дней')}: вы отставили жреца.`;
  const P = c.P, he = fem(P, 'он', 'она'), his = fem(P, 'его', 'её');
  if (c.quiet) return ` Жрец ${P.name} молчит ещё ${c.quiet} ${pl(c.quiet, 'день', 'дня', 'дней')}.`;
  if (!c.threat) return '';
  const why = c.cruel ? 'вы брали хлеб у голодных' : c.alien ? 'вы держитесь чужой веры' : c.godless ? 'вы забыли богов' : '';
  return c.f.zeal === 'fanatic'
    ? ` Жрец ${P.name}: вера «${c.f.name}» фанатичная, слово жреца выше слова вождя — ${he} может низложить вас${why ? `, и тем скорее, что, по ${his} слову, ${why}` : ''}.`
    : ` Жрец ${P.name}: вера «${c.f.name}» ревностная — ${he} может осудить вас перед людьми: по ${his} слову, ${why}.`;
}
function priestGiftLabel(S, c) { return `Принести дар святилищу: ${fmtM(c.price)} из вашего запаса — жрец ${c.P.name} год не скажет против вас слова`; }
function priestFaithLabel(S, a, c) {
  const old = faithOf(S, a.faith);
  return `Принять веру «${c.f.name}»${old ? `: от веры «${old.name}» придётся отречься` : ''}${c.kin.length ? ` — родня по ней (${c.kin.length}) отвернётся` : ''}`;
}
function priestOffLabel(S, c) { return `Отставить жреца ${nameCase(c.P, 'accusative')}: год у святилища не будет жреца — ${c.faithful.length} ${pl(c.faithful.length, 'верующий обидится', 'верующих обидятся', 'верующих обидятся')}, вам станут верить меньше`; }
function priestCmd(S, o, kind) {
  const a = S._a.get(o.by), g = a && a.group && S._g.get(a.group);
  if (!a || !deciding(S, a)) return { ok: false, why: 'это решает сам герой' };
  const c = chiefPriest(S, a, g); if (!c || !c.P || c.off) return { ok: false, why: 'жрец не грозит вам' };
  const P = c.P, f = c.f, hue = f.hue, at = [g.home.x, g.home.y];
  if (kind === 'gift') {
    if (c.quiet) return { ok: false, why: `жрец и так молчит ещё ${c.quiet} ${pl(c.quiet, 'день', 'дня', 'дней')}` };
    if (c.poor && a.wealth < c.price - 0.3) return { ok: false, why: `на дар нужно ${fmtM(c.price)}, у вас ${fmtM(Math.max(0, a.wealth))}` };
    { const v = Math.min(c.price, a.wealth); a.wealth -= v; P.wealth += v; } g.priestCool = S.tick + PRIEST_YEAR; P.trust[a.id] = clamp((P.trust[a.id] || 0) + 0.15, -1, 1);
    const ev = log(S, 'faith', `Вождь ${a.name} приносит святилищу «${g.name}» ${fmtM(c.price)}: жрец ${P.name} год не скажет против ${fem(a, 'него', 'неё')} слова`, ...at, hue,
      { why: sent([`${f.name} — вера ${FAITH_CHAR.zeal.words[f.zeal]}: ${f.zeal === 'fanatic' ? 'жрец мог низложить вождя' : 'жрец мог осудить вождя перед людьми'}`, 'дар кормит жреца, а не деревню']), who: [a.id, P.id], gs: [g.id] });
    bio(S, a, 'faith', `Приносит дар святилищу, чтобы жрец ${P.name} молчал`, ev.id);
    return { ok: true };
  }
  if (kind === 'faith') {
    if (!c.alien) return { ok: false, why: `вы и так держитесь веры «${f.name}»` };
    const old = faithOf(S, a.faith);
    const ev = log(S, 'faith', `Вождь ${a.name} принимает веру «${f.name}»${old ? ` и отрекается от веры «${old.name}»` : ''}`, ...at, hue,
      { why: sent([`жрец ${P.name} попрекал вождя чужой верой`, c.kin.length ? `родня по старой вере (${c.kin.map(o => o.name).slice(0, 3).join(', ')}) этого не простит` : '']), who: [a.id, P.id, ...c.kin.map(o => o.id)].slice(0, 6), gs: [g.id] });
    joinFaith(S, a, g.faith, 'chief', ev.id); a.piety = Math.max(a.piety || 0, 0.4);
    for (const o of c.kin) { o.trust[a.id] = clamp((o.trust[a.id] || 0) - PRIEST_KIN_TRUST, -1, 1); bond(S, o, a, 'rival', `${fem(a, 'отрёкся', 'отреклась')} от нашей веры`, 0.2, false, ev.id); }
    return { ok: true };
  }
  if (kind === 'off') {
    if (!c.strong) return { ok: false, why: `жрец ${P.name} весит в деревне не меньше вас: отставить ${fem(P, 'его', 'её')} вы не можете` };
    g.unpriest = S.tick + PRIEST_YEAR; g.legit = Math.max(0.1, g.legit - PRIEST_OFF_LEGIT);
    for (const m of c.faithful) m.res = clamp(m.res + PRIEST_OFF_RES * (m.piety === undefined ? 0.5 : m.piety) * 2, 0, 1);
    const ev = log(S, 'faith', `Вождь ${a.name} отставляет жреца ${nameCase(P, 'accusative')}: год у святилища «${g.name}» никто не служит`, ...at, hue,
      { why: sent([`${f.name} — вера ${FAITH_CHAR.zeal.words[f.zeal]}: ${f.zeal === 'fanatic' ? 'жрец мог низложить вождя' : 'жрец мог осудить вождя перед людьми'}`, `верующие (${c.faithful.length}) обижены, вождю верят меньше`]), who: [a.id, P.id], gs: [g.id] });
    bond(S, P, a, 'rival', `${fem(a, 'отставил', 'отставила')} меня от святилища`, 0.5, false, ev.id);
    bio(S, a, 'faith', `Отставляет жреца ${nameCase(P, 'accusative')} от святилища`, ev.id); bio(S, P, 'faith', `Отставлен${fem(P, '', 'а')} от святилища вождём ${nameCase(a, 'instrumental')}`, ev.id);
    return { ok: true };
  }
  return { ok: false, why: 'нет такого дела' };
}

/* --- брёвна для велённого (разбор 4): a chief's granary and his own house waited for years «ждёт брёвен: 0 из 8, возить
   некому». Timber is the last work the village gives hands to (40-jobs), and none at all in a lean season. The card now
   says why nobody hauls, and the chief can order it: two hands from other work on the timber before the field and the
   fish (not in the harvest), until his ordered building or house has its logs, for three months at most. --- */
const HAUL_N = 2;        // the hands the order takes from other work
const HAUL_DAYS = 90;    // how long the order stands at most
const JOB_AT = { farm: 'в поле', fish: 'на рыбе', herd: 'при стаде', water: 'носят воду', build: 'на стройке', craft: 'в ремесле', guard: 'в дозоре', hay: 'на сенокосе', gather: 'собирают', stone: 'ломают камень', pray: 'при святилище', hunt: 'на охоте' };
// the timber his orders wait for (the ordered building, his house), or 0 when it is there
function chiefWoodWant(S, g) {
  const H = S.hero; if (!H || !g) return 0;
  let need = 0;
  if (H.build && H.build.g === g.id && !H.build.begun && H.build.k !== 'field') need = Math.max(need, buildNeed(g, H.build.k));
  if (heroHomeOrdered(S, g)) need = Math.max(need, roofCost(g));
  return need > (g.wood || 0) ? need : 0;
}
// the chief's order to haul stands: the village gives timber hands first (40-jobs)
function heroHaul(S, g) {
  const H = S.hero, a = H && H.haul && S._a.get(H.id);
  return !!(a && H.decide && H.haul.g === g.id && a.group === g.id && g.leader === a.id && S.tick < H.haul.until && g.woodCell != null && chiefWoodWant(S, g));
}
const timberHands = (S, g) => g.members.reduce((n, id) => { const m = S._a.get(id); return n + (m && m.job === 'wood' && !m.firewood ? 1 : 0); }, 0);
// why nobody hauls timber, in the words of the card
function woodIdle(S, g) {
  if (g.woodCell == null) return 'возить неоткуда: рядом нет леса';
  const n = g.members.length, season = seasonOf(S.tick, S.climate);
  if (g.fields.length && inHarvest(S.tick)) return 'возить некому: жатва, все руки в поле';
  if (leanStore(g, season)) return 'возить некому: деревня впроголодь, все руки на хлебе';
  const J = {}; for (const id of g.members) { const m = S._a.get(id); if (m && m.id !== g.leader && m.age >= 14 && JOB_AT[m.job]) J[m.job] = (J[m.job] || 0) + 1; }
  const top = Object.entries(J).sort((p, q) => q[1] - p[1] || (p[0] < q[0] ? -1 : 1)).slice(0, 2);
  return top.length ? `возить некому: руки на других работах — ${top.map(([k, v]) => `${JOB_AT[k]} ${v}`).join(', ')}` : 'возить некому';
}
// the deed on the card: { want, have } or null
function chiefHaul(S, a, g) {
  if (!a || !g || !g.home || g.leader !== a.id || !deciding(S, a) || g.woodCell == null || heroHaul(S, g) || timberHands(S, g) || (g.fields.length && inHarvest(S.tick))) return null;
  const want = chiefWoodWant(S, g); return want ? { want, have: Math.floor(g.wood || 0) } : null;
}
function haulLabel(c) { return `Велеть возить брёвна: ${ordNum(HAUL_N)} уйдут с других работ на лес, пока в запасе не будет ${c.want} (сейчас ${c.have})`; }
function haulCmd(S, o) {
  const H = S.hero, a = S._a.get(o.by), g = a && a.group && S._g.get(a.group);
  if (!a || !deciding(S, a)) return { ok: false, why: 'велит сам герой' };
  if (!g || g.leader !== a.id) return { ok: false, why: 'велеть деревне может только глава' };
  if (g.woodCell == null) return { ok: false, why: 'рядом нет леса' };
  if (!chiefWoodWant(S, g)) return { ok: false, why: 'брёвен на велённое хватает' };
  H.haul = { g: g.id, t: S.tick, until: S.tick + HAUL_DAYS };
  jobs(S, g, false); // the hands go now, not at the next month's work (as at the harvest, 60-step)
  bio(S, a, 'rule', `Велит возить брёвна в «${g.name}»: велённое ждёт леса`);
  return { ok: true };
}
