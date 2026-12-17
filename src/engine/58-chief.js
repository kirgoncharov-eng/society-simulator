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
const CHIEF_BUILD_ORDER = ['field', 'granary', 'palisade', 'tower', 'fboat', 'workshop', 'bath', 'shrine'];
function chiefBuildNeed(S, g, k) {
  const n = g.members.length, se = seasonOf(S.tick, S.climate), th = g.threat || 0;
  if (k === 'field') return g.fields.length < Math.ceil(n / 2.2) + 1 && se !== 0 ? `полей ${g.fields.length} на ${n} ${pl(n, 'едока', 'едоков', 'едоков')}` : '';
  if (k === 'granary') return !g.granary && n >= 4 ? 'амбара нет: хлеб до весны не долёживает' : '';
  if (k === 'palisade') return !g.walls && g.houses.length >= 3 && th > 0.2 ? 'деревне грозят, а стен нет' : '';
  if (k === 'tower') return !fortOf(g, 'tower') && th > 0.3 ? 'врасплох застанут: дозорной вышки нет' : '';
  if (k === 'fboat') { const b = g.fboats || 0; return (g.landing || g.shoreAt) && b < Math.ceil(n / 6) ? `лодок ${b} на ${n} ${pl(n, 'едока', 'едоков', 'едоков')}` : ''; }
  if (k === 'workshop') return !g.workshop && g.stoneCell != null && n >= 5 ? 'мастерской нет: орудия старые' : '';
  if (k === 'bath') return !buildOf(g, 'bath') && n >= 8 ? 'бани нет: хворых больше' : '';
  if (k === 'shrine') return !g.shrine && n >= 6 ? 'святилища нет: деревня держится вместе слабее' : '';
  return '';
}
const CHIEF_DOING = { hunt: 'вы на промысле', field: 'вы в поле', learn: 'вы учитесь', help: 'вы помогаете двору', roof: 'рубите лес на избу', court: 'ходите на посиделки', canvass: 'ходите по дворам' };
// how the timber stands for a building, in words: «брёвен хватает» / «брёвен 3 из 8»
function chiefWood(g, k) { const need = buildNeed(g, k); return !need ? '' : g.wood >= need ? 'брёвен хватает' : `брёвен ${Math.floor(g.wood)} из ${need}`; }

// is there a place for it — as chiefSite, but only a look, which must leave the world as it was. Placing a building is
// not a pure question: the town counts each placing (stats.town), a field or a clearing claims its cell the moment it is
// found, the village plan and street layout are drawn on first need, and a plan may draw a lot. All of it is put back.
const CHIEF_CELL = ['occ', 'own', 'forest', 'forestAge', 'wood', 'forestBranches', 'forestStools'];
const shallow = o => o && typeof o === 'object' ? { ...o } : o;
function putBack(o, was) { for (const k of Object.keys(o)) if (!(k in was)) delete o[k]; Object.assign(o, was); }
function chiefSiteSee(S, g, k) {
  const top = {}; for (const f in S) if (typeof S[f] !== 'object' || S[f] === null) top[f] = S[f];
  const st = S.stats && S.stats.town, keepT = st && { ...st };
  const keepG = { ...g }, plan = g.plan, keepP = shallow(plan);
  const was = k === 'field' && CHIEF_CELL.map(f => S[f] && (ArrayBuffer.isView(S[f]) || Array.isArray(S[f]) ? S[f].slice() : { ...S[f] }));
  const r = chiefSite(S, g, k);
  if (was && r && r.c != null) CHIEF_CELL.forEach((f, i) => { const A = S[f], W = was[i]; if (!A || !W) return; if (r.c in W) A[r.c] = W[r.c]; else delete A[r.c]; });
  if (keepT) S.stats.town = keepT; else if (S.stats) delete S.stats.town;
  if (plan) putBack(plan, keepP);
  putBack(g, keepG);
  for (const f in S) if (!(f in top) && (typeof S[f] !== 'object' || S[f] === null)) delete S[f];
  Object.assign(S, top);
  return r;
}
// what the village waits for from its chief, the most pressing first: { k, text, act? }
function chiefNeeds(S, a, g) {
  const out = [], n = g.members.length, H = S.hero, T = H && H.task;
  if (g.treasury < n * 1.5) out.push({ k: 'bread', text: `в общем амбаре ${measN(g.treasury)} на ${n} ${pl(n, 'едока', 'едоков', 'едоков')}` });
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
    if (B && B.k === k) continue;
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
  const HB = S.hero.build && S.hero.build.g === g.id && !S.hero.build.begun ? S.hero.build : null;
  for (const x of chiefNeeds(S, a, g)) {
    if (x.build && !(T.k === 'build' && T.bk === x.k)) out.push({ k: x.k, label: `Затеять ${BUILD_ACC[x.k]}${HB ? ` вместо ${CHIEF_GEN[HB.k]}` : ''}`, sub: [x.text, chiefWood(g, x.k)].filter(Boolean).join('; ') });
  }
  const P = peaceTarget(S, g);
  if (P && T.k !== 'peace') { const h = S.hostility[key(g.id, P.id)] || 0; out.push({ k: 'peace', label: h > 0.1 ? `Мириться с «${P.name}»` : `Звать «${P.name}» в союз`, sub: `дары из общего амбара — до ${measN(chiefGift(g))}` }); }
  const R = raidTarget(S, g);
  if (R && n >= 5 && T.k !== 'raid') out.push({ k: 'raid', label: `Готовить набег на «${R.name}»`, sub: `у них в амбаре ${measN(R.treasury)}; ${oddsWord(raidOdds(S, g, R))}` });
  const rp = retinuePicks(S, g, a);
  if (n >= 5 && rp.length && a.wealth >= RET_GIFT * rp.length && T.k !== 'retinue') out.push({ k: 'retinue', label: 'Собрать дружину', sub: `${rp.map(m => m.name).join(' и ')}: по ${measN(RET_GIFT)} из вашего запаса` });
  if (T.k !== 'rule') out.push({ k: 'rule', label: 'Править: держать порядок', sub: `недовольных ${unhappy(S, g)} из ${n - 1}` });
  return out;
}
const chiefGift = g => Math.round(Math.min(4, Math.max(1, g.treasury * 0.08)) * 10) / 10;
// how much he would give to the common granary now, 0 if he cannot
function chiefGive(S, a, g) {
  const H = S.hero;
  if (!a || !g || g.leader !== a.id || a.wealth < CHIEF_GIVE_MIN || S.tick - (H.giveT ?? -1e9) < CHIEF_GIVE_COOL) return 0;
  return Math.round(Math.min(a.wealth - 2, Math.max(3, g.members.length * 0.5)) * 10) / 10;
}

/* --- the orders --- */
// change the season's work now: o.k — a building's kind, or rule / raid / peace / retinue
function chiefCmd(S, o) {
  const H = S.hero, a = S._a.get(o.by), g = a && a.group && S._g.get(a.group);
  const no = chiefWhyNot(S, a, g, true); if (no) return { ok: false, why: no };
  const c = chiefCan(S, a, g, true).find(x => x.k === o.k); if (!c) return { ok: false, why: 'это сейчас не затеять' };
  H.asks = (H.asks || []).filter(x => !(x.k === 'case' && x.t >= S.tick)); // the turn of the work he leaves goes with it
  const old = H.task, build = !!BUILD_NOM[o.k];
  const x = { s: old.s };
  if (build) x.build = [o.k];
  if (o.k === 'raid') x.raid = raidTarget(S, g)?.id;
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
function giveCmd(S, o) {
  const H = S.hero, a = S._a.get(o.by), g = a && a.group && S._g.get(a.group);
  if (!a || !deciding(S, a)) return { ok: false, why: 'раздаёт сам герой' };
  if (!g || !g.home || g.leader !== a.id) return { ok: false, why: 'в общий амбар от себя даёт глава' };
  // as much as the card said, if he still has it: the village may have grown by a mouth since morning
  const can = chiefGive(S, a, g), v = can && o.v > 0 ? Math.min(o.v, Math.round((a.wealth - 2) * 10) / 10) : can;
  if (!(v > 0)) return { ok: false, why: a.wealth < CHIEF_GIVE_MIN ? `у вас меньше ${CHIEF_GIVE_MIN} мер` : 'вы уже давали в этом месяце' };
  a.wealth -= v; g.treasury += v; g.grain = (g.grain || 0) + v; H.giveT = S.tick;
  const n = g.members.length, hungry = g.treasury - v < n * 1.5;
  for (const id of g.members) {
    const m = S._a.get(id); if (!m || m === a || m.age < 14) continue;
    bump(m, a, hungry ? 0.03 : 0.015); m.res = Math.max(0, m.res - (hungry ? 0.04 : 0.02));
  }
  const ev = log(S, 'aid', `${a.name} ${fem(a, 'отдаёт', 'отдаёт')} в общий амбар «${g.name}» ${fmtM(v)} из своего запаса`, g.home.x, g.home.y, g.hue, {
    why: sent([`в амбаре было ${measN(g.treasury - v)} на ${n} ${pl(n, 'едока', 'едоков', 'едоков')}`, hungry ? 'в скудный год щедрость главы помнят долго' : 'щедрость главы деревня видит']), who: [a.id], gs: [g.id] });
  bio(S, a, 'aid', `Отдаёт в общий амбар ${fmtM(v)}`, ev.id);
  return { ok: true, v };
}

/* --- «Дело вождя» in «Моё дело» (58-aim) --- */
function chiefAim(S, a, g, out, push) {
  const H = S.hero, T = H.task, n = g.members.length, need = chiefNeeds(S, a, g), R = heroRival(S);
  out.goal = `Вести «${g.name}»: деревня ждёт от вас дела`;
  const ruling = T && T.key === seasonKey(S) && T.k === 'rule';
  let now = !T || T.key !== seasonKey(S) ? 'дело на сезон ещё не выбрано' : ruling ? `правите, недовольных ${unhappy(S, g)} из ${n - 1}` : roleTail(S, a, g, T) || CHIEF_DOING[T.k] || 'своё дело на сезон';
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
  const rv = R && !R.quiet && R.you ? ` ${R.name} метит на ваше место: за ${fem(S._a.get(R.ch) || a, 'ним', 'ней')} ${R.n} из ${R.of}.` : '';
  out.block = `Сейчас: ${now}.${wait.length ? ` Деревня ждёт: ${wait.slice(0, 2).map(x => x.text).join('; ')}.` : ' Деревня ничего не просит.'}`
    + `${gw && (sore || !rv) ? ` Ропщет ${grumble.name}: ${gw[0]}.` : ''}`
    + `${sore && H.share === 'low' && g.take > SHARE_LVL.low + 0.03 ? ` Свою долю вы уже убавили: она снижается от месяца к месяцу.` : ''}${rv}`;
  out.who = [R && !R.quiet && R.you ? R.ch : null, grumble && grumble.id].filter(x => x != null);
  const can = chiefCan(S, a, g), why = chiefWhyNot(S, a, g), give = chiefGive(S, a, g);
  // the deed that answers what the village waits for first
  // a building already ordered and waiting is not undone first thing: another one in its place comes last, if at all
  const swap = x => !!BUILD_NOM[x.k] && !!(H.build && H.build.g === g.id && !H.build.begun);
  const first = top && (top.build ? can.find(x => x.k === top.k && !swap(x)) : top.k === 'peace' ? can.find(x => x.k === 'peace') : null);
  if (top && top.k === 'bread' && give) push({ k: 'cmd', cmd: 'give', arg: give, label: `Отдать в общий амбар ${fmtM(give)} из своего запаса` });
  // what they grumble at first is his own share: he can take less, and that lasts longer than a feast
  if (sore && g.take > 0.18 && (H.share || 'mid') !== 'low' && a.wealth >= AIM_LOW) push({ k: 'share', lvl: 'low', label: `Убавить свою долю урожая (сейчас ${Math.round(g.take * 100)} %): ваш запас будет расти медленнее` });
  if (top && top.k === 'unrest') { const fc = Math.max(0, (H.feastT || -1e9) + FEAST_COOL - S.tick), cost = feastCost(g); if (!fc && a.wealth >= cost) push({ k: 'cmd', cmd: 'feast', label: `Задать пир (${String(cost).replace('.', ',')} мер)` }); }
  if (first) push({ k: 'cmd', cmd: 'chief', arg: first.k, label: `${first.label}: ${first.sub}` });
  const home = chiefHome(S, a, g); if (home) push({ k: 'cmd', cmd: 'home', label: chiefHomeLabel(home) });
  if (top && top.k === 'unrest' && T && T.k !== 'rule') { const r = can.find(x => x.k === 'rule'); if (r) push({ k: 'cmd', cmd: 'chief', arg: 'rule', label: r.label }); }
  // what else he could set going now, and the grain he has
  for (const x of can) if (out.acts.length < 2 && x.k !== 'rule' && !swap(x) && !out.acts.some(y => y.arg === x.k)) push({ k: 'cmd', cmd: 'chief', arg: x.k, label: `${x.label}: ${x.sub}` });
  if (give && !out.acts.some(y => y.cmd === 'give') && a.wealth >= 3 * CHIEF_GIVE_MIN) push({ k: 'cmd', cmd: 'give', arg: give, label: `Отдать в общий амбар ${fmtM(give)} из своего запаса` });
  const sw = top && top.build && can.find(x => x.k === top.k && swap(x));
  if (sw && out.acts.length < 3) push({ k: 'cmd', cmd: 'chief', arg: sw.k, label: `${sw.label}: ${sw.sub}` });
  if (!out.acts.length) out.note = why ? `${ucFirst(why)}.` : 'Затеять сейчас нечего: на совете нового сезона будет из чего выбрать.';
  return out;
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
  if (b.wood < b.need) return `ждёт брёвен: в общем запасе ${b.wood} из ${b.need}`;
  const cs = constructionSeason(S, g);
  if (cs === 'frozen') return 'ждёт оттепели: в мороз не строят';
  if (g.site) return `ждёт очереди: сейчас ставят ${siteWord(S, g.site)}`;
  if (cs === 'fieldRush') return inHarvest(S.tick) ? 'ждёт конца жатвы: все руки в поле' : 'ждёт конца сева: все руки в поле';
  return 'брёвна есть: начнут, как старшие назначат день (раз в месяц)';
}
