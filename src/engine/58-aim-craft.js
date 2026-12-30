/* ---------- Мирные «Замыслы»: «Своё дело» and «Поднять деревню» (docs/HERO.md, Фаза Б) ---------- */
// «Моё дело» (58-aim) led a man with a roof and a family to one more thing only: the chief's place. Here are two lives as good
// as that one. Neither is pressed on him: they are tabs that stand beside «Вырастить детей», and the chief's place stays last.
// - «Своё дело»: logs and grain → a smokehouse, a loom or a tavern → a season with an income → goods for another village.
//   The step he is at and what holds it back are read from the business itself (58-business businessCanFound, the shop's books).
// - «Поднять деревню»: for one who has once spoken at the gathering for a common building: what the village lacks now
//   (commonAsks, economyView), what stands by his thought, and what stood by his father's.
// Read-only, no random numbers, like the whole of heroAim.
const CRAFT_SEE = new WeakMap(); // the spots for a shop are looked for once a day, not at every glance of the page
function craftFound(S) {
  const H = S.hero, a = S._a.get(H.id), k = `${S.tick}|${H.id}|${Math.round(a.wealth * 10)}|${Math.round((H.logs || 0) * 10)}|${H.build ? H.build.k : ''}`;
  let M = CRAFT_SEE.get(S); if (!M || M.k !== k) CRAFT_SEE.set(S, M = { k, rows: businessCanFound(S) }); return M.rows;
}
const craftFrame = (S, a, g) => (g.familySite && g.builds.find(b => b.id === g.familySite && b.state === 'building' && b.owner && b.owner.id === a.id)) || null;
function craftAimOn(S, a, g) {
  if (g.leader === a.id || a.age < 18 || unfree(a) || a.bond) return false;
  return craftOwn(a, g).length > 0 || !!craftFrame(S, a, g) || heroRoof(S).live === 'own';
}
// what the shop lacks today, in plain words; '' — it works
function craftHalt(S, a, g, b) {
  if (g.thin) return 'Деревня голодает: сейчас не до торговли.';
  if (b.kind === 'smokehouse') return (g.wood || 0) < 2 ? 'Для коптильни нет дров: в общем запасе меньше двух брёвен.' : (g.freshFood || 0) < 0.1 && craftIdle(S, b) > 20 ? 'Коптить нечего: в общем запасе нет свежей рыбы и мяса.' : '';
  if (b.kind === 'loom') return (g.wool || 0) >= 0.1 ? (g.treasury <= g.members.length || (g.grain || 0) < 0.1 ? 'Шерсть есть, но деревне нечем платить за работу: хлеба в обрез.' : '') : animalCount(g, 'sheep') >= 1 ? 'Ткать не из чего: шерсть кончилась, овец стригут летом.' : 'Ткать не из чего: овец в деревне нет.';
  return (g.grain || 0) < 1 ? 'Варить пиво не из чего: зерна в общем запасе нет.' : '';
}
const CRAFT_STEP = n => `Шаг ${n} из 4: `;
function craftAim(S, a, g, out, push) {
  const C = S.hero.craft, own = craftOwn(a, g), site = craftFrame(S, a, g);
  if (!own.length && site) {
    out.goal = `${CRAFT_STEP(2)}поставить ${SHOP_ACC[site.kind]}`;
    out.block = `Сейчас: ${site.prog / site.need < 0.01 ? 'место выбрано, стены ещё не начали' : `готово ${Math.min(99, Math.floor(100 * site.prog / site.need))} из 100`}. ${constructionSeason(S, g) === 'open' ? 'Строят каждый день, пока вы дома.' : 'Зимой строят медленнее.'}`;
    push(aimWork(S, a, 'hunt')); push(aimWork(S, a, 'field')); return out;
  }
  if (own.length) {
    const b = own.slice().sort((p, q) => q.earned - p.earned)[0], days = S.tick - (b.built ?? S.tick), rich = b.earned >= 1 && days >= 90, sold = (C && C.sales) || 0, halt = craftHalt(S, a, g, b), goods = b.kind !== 'tavern';
    out.goal = !rich ? `${CRAFT_STEP(3)}прожить сезон с доходом` : goods && !sold ? `${CRAFT_STEP(4)}продать товар в другую деревню` : `${ucFirst(CRAFT_SHOPS[b.kind])} кормит ваш двор`;
    const got = b.earned >= 0.1 ? `${ucFirst(CRAFT_SHOPS[b.kind])} принесла вам ${fmtM(b.earned)}` : `${ucFirst(CRAFT_SHOPS[b.kind])} пока ничего не принесла`, gave = b.kept >= 1 ? `, а деревне сберегла ${fmtM(b.kept)} еды` : b.made >= 1 ? `, а деревню одела: полотна ${measN(b.made)}` : '';
    const next = !rich ? days < 90 ? ` Первый сезон кончится через ${90 - days} ${pl(90 - days, 'день', 'дня', 'дней')}.` : '' : goods && !sold ? (() => { const x = craftBuyers(S, a, g)[0]; return x ? ` В «${x.q.name}» ${b.kind === 'loom' ? 'не хватает одежды' : 'туго с едой'}: оттуда могут приехать.` : ' Соседям ваш товар пока не нужен, или его мало.'; })() : '';
    out.block = halt || `Сейчас: ${got[0].toLowerCase() + got.slice(1)}${gave}.${next}`;
    const Y = C && C.levy, P = C && C.pupil && S._a.get(C.pupil.id), L = Y && S._a.get(Y.L), n = [halt ? `${got}${gave}.` : '', Y ? `Вы платите долю в общий амбар${L && L.id === g.leader ? `, и ${L.name} на вашей стороне` : ''}.` : '', P ? `У вас в подмастерьях ${P.name}.` : ''].filter(Boolean).join(' ');
    if (n) out.note = n; if (P) out.who = [P.id];
    if (halt && b.kind === 'smokehouse') push(aimWork(S, a, 'hunt'));
    push({ k: 'open', label: 'Мой герой' }); return out;
  }
  const rows = craftFound(S), ready = r => !!r.cmd && a.wealth >= r.price + 0.4 && (r.buy < 0.05 || g.wood >= r.buy + 1), rank = r => (ready(r) ? 0 : r.cmd || /брёвен|Зерна/.test(r.no) ? 1 : 2), L = rows.slice().sort((p, q) => rank(p) - rank(q) || q.income - p.income || p.price - q.price), x = L[0];
  if (!x) { out.block = 'Для своего дела пока нет места.'; return out; }
  if (ready(x)) { // (what is just enough tonight is short at dawn: supper is eaten, the village takes a log)
    out.goal = `${CRAFT_STEP(2)}поставить ${SHOP_ACC[x.kind]}`; out.block = `Сейчас: всё для начала есть. ${x.why} Постройка обойдётся в ${fmtM(x.price)} зерна${x.own >= 0.1 ? ` и ваши брёвна: ${String(Math.round(x.own * 10) / 10).replace('.', ',')}` : ''}.`;
    for (const r of L.filter(ready).slice(0, 3)) push({ k: 'cmd', cmd: 'shop', arg: r.kind, label: `Заложить ${SHOP_ACC[r.kind]}` });
    return out;
  }
  out.goal = `${CRAFT_STEP(1)}накопить брёвна и зерно`;
  out.block = rank(x) === 1 ? x.cmd || /Зерна/.test(x.no) ? `На ${SHOP_ACC[x.kind]} нужно зерна: ${measN(x.price)}${x.buy > 0 ? ' вместе с платой за лес' : ''}, у вас ${measN(a.wealth)}${x.cmd ? ': в обрез' : ''}.` : `На ${SHOP_ACC[x.kind]} нужно брёвен: ${x.wood}. В общем запасе только ${Math.floor(g.wood)}.` : x.no;
  push(aimWork(S, a, 'hunt')); push(aimWork(S, a, 'field')); push(aimWork(S, a, 'serve', 'Работать на общину'));
  return out;
}

/* --- «Поднять деревню» --- */
const builderStands = (S, g, l) => (l || []).filter(x => x.g === g.id && g.builds.some(b => b.id === x.bid && b.state !== 'ruin'));
function builderAimOn(S, a, g) {
  if (g.leader === a.id || a.age < PROPOSE_AGE || unfree(a)) return false;
  const P = S.hero.prop; return !!P && ((P.n || 0) > 0 || (P.stands || []).length > 0 || builderStands(S, g, P.dad).length > 0) || g.builds.some(b => b.by === a.id && b.raised && b.kind === 'well' && b.state !== 'ruin'); // a well he dug himself is drunk from by all
}
const BUILDER_LACK = { food: 'еды', wood: 'дров и брёвен', cloth: 'одежды', tools: 'орудий', salt: 'соли' };
const BUILDER_SEE = new WeakMap();
function builderSpot(S, k) { let M = BUILDER_SEE.get(S); if (!M || M.t !== S.tick || M.id !== S.hero.id) BUILDER_SEE.set(S, M = { t: S.tick, id: S.hero.id }); return M[k] === undefined ? M[k] = !!raiseSpot(S, k, true) : M[k]; }
function builderAim(S, a, g, out, push) {
  const P = S.hero.prop || {}, mine = builderStands(S, g, P.stands), dad = builderStands(S, g, P.dad), O = commonOrder(S, g), names = l => aimList([...new Set(l.map(x => BUILD_NOM[x.k]))]);
  const N = [mine.length ? `По вашему почину ${mine.length > 1 ? 'стоят' : 'стоит'} ${names(mine)}.` : '', dad.length ? `От родителей осталось: ${names(dad)}.` : ''].filter(Boolean);
  out.goal = mine.length ? 'Деревня стала лучше, и это заметно' : 'Построить то, чего деревне не хватает';
  if (O) { out.block = `Сейчас: ${O.begun ? `строят ${BUILD_ACC[O.k]}, готово ${O.pct} из 100` : `скоро возьмутся за ${BUILD_ACC[O.k]}`}.`; if (N.length) out.note = N.join(' '); push({ k: 'open', label: 'Мой герой' }); return out; }
  const L = commonAsks(S, a, g, proposeNo).filter(x => builderSpot(S, x.k)), E = economyView(S, g).bottleneck, rest = Object.entries(P.rest || {}).filter(([k, t]) => S.tick - t < PROPOSE_REST && PROPOSE_K.includes(k)).sort((p, q) => q[1] - p[1])[0];
  if (L.length) out.block = `Деревне пригодится ${BUILD_NOM[L[0].k]}: ${L[0].why}.`;
  else if (rest) out.block = `Про ${BUILD_ACC[rest[0]]} сход уже отказал. Снова предложить можно через ${raiseDays(rest[1] + PROPOSE_REST - S.tick)}.`;
  else out.block = 'Сейчас: просить деревню не о чем, всё нужное стоит.';
  if (E && BUILDER_LACK[E.k]) N.unshift(`Хуже всего в деревне с запасом ${BUILDER_LACK[E.k]}.`);
  if (N.length) out.note = N.join(' ');
  for (const x of L) push({ k: 'cmd', cmd: 'place', arg: x.k, label: `Предложить ${BUILD_ACC[x.k]}`, tip: x.why });
  if (!L.length) push({ k: 'open', label: 'Мой герой' });
  return out;
}
