/* ---------- «Своё дело живёт»: what grows out of a shop that has worked for years (docs/HERO.md, Фаза Б) ---------- */
// In a hundred years of play a shop was answered seventy-two times, and fifty-one of those were the same two people: the chief
// about his share and a neighbour about a loan (docs/playtest/midgame-diag.md). Nothing here is invented to fill the gap; each
// scene is read from the shop's own books:
// - noise:  the tavern had a full table this month, and somebody else's bed is close to it;
// - order:  a village has really bought from him (b.lastTrade) and wants more; due: the day it comes for the order;
// - hand:   the one who has run the shop for a year (H.shops) speaks of his terms, later of whose shop it is;
// - grown:  the pupil's year is over;
// - learn, feast: the shop has earned a sum the whole village has counted;
// - far:    his shop stands idle in a village where he does not live.
// The state is in S.hero.craft (order, hand, grown, mile), it is saved with the hero and passes to the heir (craftInherit).
const CRAFT_ORDER_DAYS = 120, CRAFT_ORDER_REST = 1080, CRAFT_PRICE = { smokehouse: 1.25, loom: 2 }; // the prices of a fair (58-business familyFairTrade)
const CRAFT_MILE = [8, 30];              // measures earned: a pupil's mother comes; the village waits for a table
const craftBatch = b => (b.lastBatch && b.lastBatch.t) ?? -1e9;
const craftFit = (S, q) => q && q.age >= 18 && !unfree(q) && !awayOf(S, q) && !q.car && !q.war && !q.sea;
const craftHand = (S, a, g, b) => { const h = (S.hero.shops || []).find(x => x.bid === b.id && x.g === g.id), m = h && S._a.get(h.who); return m && familyManagerHere(S, g, a, m) ? { h, m } : null; };
const craftLine = (S, a, b, t, who) => { if (S.hero.daylife || deciding(S, a)) { daylifeStart(S, a); shopLine(S, b, t, who); } }; // a line of the business book
const craftGoods = (g, b) => Math.floor(Math.min(b.inventory || 0, (b.kind === 'loom' ? g.cloth : g.curedFood) || 0) * 10 + 1e-6) / 10; // what is really on his shelf
const craftLot = (n, cloth) => (cloth ? `${fmtM(n)} полотна` : `${fmtM(n)} копчёного`);
// his shops where he does not live: a village he has left, or one his father worked in
function craftAway(S, a) {
  const out = []; for (const g of S.groups) if (g.id !== a.group && !g.dead && g.home) for (const b of g.builds || []) if (b.familyWork && b.owner && b.owner.type === 'family' && b.owner.id === a.id && CRAFT_SHOPS[b.kind] && !b.closed && (b.state === 'standing' || b.state === 'worn')) out.push({ g, b });
  return out;
}
function craftHire(S, a, g, b, m) { // the fifth of the income, as in the business book
  const H = S.hero; if (!familyManagerHere(S, g, a, m) || craftHand(S, a, g, b)) return false;
  if (a.group !== g.id) b.absentee = true; // the owner lives elsewhere (58-business shopHolding)
  H.shops = (H.shops || []).filter(x => x.bid !== b.id || x.g !== g.id); H.shops.push({ bid: b.id, g: g.id, kind: b.kind, who: m.id, pay: 'share', since: S.tick, nextPay: S.tick + 30 }); m.job = 'craft'; return true;
}
// the door of these scenes: ['craft', mode, x] (58-scenes-craft craftDo sends here what it does not know)
function craftLifeDo(S, sc, mode, x) {
  const C = craftState(S), a = S._a.get(S.hero.id), c = sc.c, g = S._g.get(c.g), b = g && (g.builds || []).find(q => q.id === c.bid); if (!g || !b) return;
  const h = (S.hero.shops || []).find(q => q.bid === b.id && q.g === g.id);
  if (mode === 'noorder') craftAsked(C, c.q, S.tick, 1);
  else if (mode === 'order') C.order = { q: c.q, g: g.id, bid: b.id, n: c.n, dep: x === 0 ? 0 : c.dep, B: c.B, cloth: c.cloth, due: S.tick + CRAFT_ORDER_DAYS };
  else if (mode === 'later') { if (C.order) { C.order.due = S.tick + 75; C.order.late = 1; } }
  else if (mode === 'drop') delete C.order;
  else if (mode === 'deliver') {
    const q = S._g.get(c.q), O = C.order; delete C.order; if (!q || q.dead || !O) return;
    const n = Math.min(sceneVal(sc, x), craftGoods(g, b)), pay = Math.min(Math.min(n, c.n) * CRAFT_PRICE[b.kind], Math.max(0, q.treasury), Math.max(0, q.grain || 0)), fee = pay * 0.2; if (!(n > 0)) return;
    q.grain -= pay; q.treasury -= pay; g.grain = (g.grain || 0) + pay - fee; g.treasury += pay - fee; a.wealth += fee;
    if (c.cloth) { g.cloth -= n; q.cloth = (q.cloth || 0) + n; } else { g.curedFood -= n; g.treasury -= n; q.curedFood = (q.curedFood || 0) + n; q.treasury += n; }
    b.inventory = Math.max(0, (b.inventory || 0) - n); b.earned = (b.earned || 0) + fee; familyBookAdd(S, b, { earned: fee, traded: n }); b.lastTrade = { t: S.tick, to: q.id, amount: n, kind: c.cloth ? 'cloth' : 'fish', worker: h ? h.who : a.id }; C.sales = (C.sales || 0) + 1; C.buyer = c.B; c.fee = fmtM(yardNum(fee));
    log(S, 'trade', `«${q.name}» забирает заказ: ${craftLot(yardNum(n), c.cloth)}`, g.home.x, g.home.y, g.hue, { who: [a.id, c.B], gs: [g.id, q.id], why: sent(['заказывали заранее и дождались', `в «${g.name}» уходит ${fmtM(yardNum(pay))} зерна`]) });
  } else if (mode === 'terms') { if (h) { h.pay = 'share'; h.since = S.tick; } }
  else if (mode === 'leave') { if (h) { const m = S._a.get(h.who); S.hero.shops = S.hero.shops.filter(q => q !== h); if (m && m.job === 'craft') m.job = 'gather'; craftLine(S, a, b, `${m ? m.name : 'Помощник'} уходит из дела.`, h.who); } }
  else if (mode === 'hire') { const m = scenePerson(S, sc, x); if (m && craftHire(S, a, g, b, m)) craftLine(S, a, b, `${m.name} берётся вести ${SHOP_ACC[b.kind]}. Условие — ${SHOP_PAY.share}.`, m.id); }
  else if (mode === 'teach') { const m = scenePerson(S, sc, x); if (m) { (m.xp || (m.xp = {})).craft = Math.min(1, (m.xp.craft || 0) + 0.12); m.skill = clamp(m.skill + 0.03, 0, 1); } }
  else if (mode === 'sell_shop') {
    const m = scenePerson(S, sc, x); if (!m || m.group !== g.id) return;
    if (S.hero.shops) S.hero.shops = S.hero.shops.filter(q => q !== h); b.owner = { type: 'family', id: m.id }; delete b.absentee; delete b.keepShop; b.saleRev = (b.saleRev || 0) + 1;
    const t = `${m.name} покупает ${SHOP_ACC[b.kind]} у ${nameCase(a, 'genitive')}`, ev = note(S, 'deal', t, b.x, b.y, g.hue, { who: [a.id, m.id], gs: [g.id], causes: b.ev ? [b.ev] : [] }); for (const p of [a, m]) bio(S, p, 'deal', t, ev.id);
  }
}
function craftLifeGives(S, sc, e, add) {
  const c = sc.c, m = e[1];
  if (m === 'order') add(`за ${Math.round(CRAFT_ORDER_DAYS / 30)} месяца приготовить ${craftLot(c.n, c.cloth)}`, 'word');
  else if (m === 'later') add('придут ещё раз через два с половиной месяца', 'word');
  else if (m === 'deliver') { add(`с полки уйдёт ${craftLot(sceneVal(sc, e[2]), c.cloth)}`, 'pay'); add('деревне заплатят зерном, вам пятую часть', 'gain'); }
  else if (m === 'terms' || m === 'hire') add('пятая часть выручки — помощнику', 'pay');
  else if (m === 'leave') add('дело останется без помощника', 'bad');
  else if (m === 'sell_shop') add('дело станет чужим', 'pay');
  else if (m === 'teach') { const p = scenePerson(S, sc, e[2]); if (p) add(`${p.name} научится ремеслу`, 'good'); }
}
// which village has already ordered, and was it turned away: { n, no, t } by its id
function craftAsked(C, q, t, no) { const D = C.ord || (C.ord = {}), o = D[q] || (D[q] = { n: 0, no: 0, t }); if (no) o.no++; else o.n++; o.t = t; }
const craftOrderRest = (S, q) => { const o = ((S.hero.craft || {}).ord || {})[q]; return !!o && S.tick - o.t < (o.no > 1 ? 3600 : o.no ? 1800 : 1080); };
// what the days themselves bring: an order from a village that is no more, the third winter of the sack at the door
function craftLifeDay(S, a, g) {
  const C = S.hero.craft; if (!C) return; const O = C.order;
  if (O) { const q = S._g.get(O.q), w = S._g.get(O.g); if (!q || q.dead || !q.home || !w || w.dead || !(w.builds || []).some(b => b.id === O.bid && b.owner && b.owner.id === a.id && !b.closed && b.state !== 'ruin') || S.tick - O.due > 120) delete C.order; }
  if (C.rule && S.tick - C.rule.t > 3600) delete C.rule;
  // «мешок у двери»: once a winter month the poorest house takes a measure, and nobody asks who it was
  if (C.rule && C.rule.k === 'sack' && S.tick % 30 === 17 && seasonOf(S.tick, S.climate) === 0 && a.wealth > 5) {
    const m = craftFolk(S, g, a).filter(q => q.wealth < 1 && !unfree(q)).sort((p, q) => p.wealth - q.wealth || p.id - q.id)[0]; if (m) { a.wealth -= 1; m.wealth += 1; bump(m, a, 0.05); C.rule.n = (C.rule.n || 0) + 1; }
  }
}

/* --- the tavern sings --- */
sceneAdd({
  key: 'craft.noise', ambient: true, who: 'N', near: ['N'], cool: 1080, days: 5,
  when(S, a) {
    if (!craftHour(S, 'craft.noise')) return null; const g = craftHome(S, a); if (!g) return null;
    for (const b of craftOwn(a, g)) {
      if (b.kind !== 'tavern' || S.tick - craftBatch(b) > CRAFT_IDLE) continue; const cups = Math.round(b.lastBatch.processed / 0.07); if (cups < 4) continue;
      const N = craftNear(S, a, g, b, 26).find(m => !echoMem(S, `noise:${b.id}:${m.id}`)); if (!N) continue;
      return { N: N.id, bid: b.id, g: g.id, cups, steps: Math.max(3, Math.round(Math.min(...g.houses.filter(h => h.owner === N.id && !h.ruined).map(h => dist(h, b))))), p: craftVoice(S, g, a, N), drinks: N.sex === 'm' && N.wealth > 4 ? 1 : 0, all: yardIds(S, a, [N.id]) };
    }
    return null;
  },
  roles: { hero: 'hero', N: (S, c) => c.N },
  need(S, c, sc, a) { const g = S._g.get(sc.g); return craftOwn(a, g).some(b => b.id === c.bid) ? '' : 'дело больше не ваше'; },
  prep(S, c) { S.scenes.mem[`noise:${c.bid}:${c.N}`] = 1; },
  title: '{N} третью ночь слушает песни из вашей корчмы',
  why: (S, c) => [`от корчмы до кровати {N.gen} шагов ${c.steps}`, `в этом месяце у вас сидело ${c.cups} ${pl(c.cups, 'гость', 'гостя', 'гостей')}, и слова знают не все`, c.drinks ? '{N} и {N?сам|сама} там {N?бывал|бывала}, но тогда песни были лучше' : '{N} теперь тоже знает все песни. Против воли'],
  opts: [
    { id: 'a', label: 'Закрывать, когда темнеет', then: 'Поворчат гости. {N} выспится.', do: [['trust', 'N', 'hero', 0.15], ['trustAll', '=all', 'hero', -0.01], ['rest', 'hero', 0.04]], say: 'Гости допивают на улице и поют там. Но уже тише и вразнобой' },
    { id: 'b', label: 'Позвать {N.acc} за стол: одна мера за ваш счёт', then: 'Кто поёт сам, тому не мешает.', need: (S, c, sc, a) => a.wealth >= 1.5, roll: { or: ['{N} запоёт', '{N} обидится'], p: (S, c) => c.p, win: [['spend', 'hero', 1], ['trust', 'N', 'hero', 0.2], ['rep', 'hero', 0.02]], winSay: 'К полуночи {N} поёт громче всех. Теперь не спит дом напротив', lose: [['spend', 'hero', 1], ['trust', 'N', 'hero', -0.06]], loseSay: '{N} съедает всё, что поставили, и говорит, что всё равно громко' } },
    { id: 'c', label: '«Весело живём»', then: '{N} так не считает.', do: [['trust', 'N', 'hero', -0.15], ['trustAll', '=all', 'hero', 0.01]], say: '{N} уходит спать. Ставень хлопает не в такт' }
  ],
  def: 'a'
});

/* --- the order, and the day it falls due --- */
sceneAdd({
  key: 'craft.order', ambient: true, who: 'B', near: [], cool: CRAFT_ORDER_REST, days: 5,
  when(S, a) {
    if (!craftHour(S, 'craft.order')) return null; const g = craftHome(S, a), C = S.hero.craft; if (!g || !C || C.order || g.thin || S.tick - (C.orderT ?? -1e9) < 700) return null;
    for (const b of craftOwn(a, g)) {
      const T = b.lastTrade, q = T && CRAFT_PRICE[b.kind] && S.tick - T.t < 200 && S._g.get(T.to); if (!q || q === g || craftOrderRest(S, q.id) || q.dead || !q.home || q.thin || (S.hostility[key(g.id, q.id)] || 0) > 0.5 || S.tick - craftBatch(b) > 90) continue;
      const n = clamp(Math.round(T.amount * 1.3), 2, 5), dep = yardNum(n * CRAFT_PRICE[b.kind] * 0.2), B = q.members.map(id => S._a.get(id)).filter(m => craftFit(S, m) && m.wealth >= dep + 1.5 && m !== a).sort((x, y) => (y.id === C.buyer) - (x.id === C.buyer) || (y.id === q.leader) - (x.id === q.leader) || y.wealth - x.wealth || x.id - y.id)[0]; if (!B || q.treasury < q.members.length * 3) continue;
      const O = (C.ord || {})[q.id] || { n: 0, no: 0 }; return { again: O.no ? 2 : O.n > 1 ? 3 : O.n ? 1 : 0, B: B.id, bid: b.id, g: g.id, q: q.id, qn: q.name, cloth: b.kind === 'loom' ? 1 : 0, n, nt: craftLot(n, b.kind === 'loom'), dep, dt: fmtM(dep), was: fmtM(yardNum(T.amount)), have: craftGoods(g, b), ht: fmtM(craftGoods(g, b)) };
    }
    return null;
  },
  roles: { hero: 'hero', B: (S, c) => c.B },
  need(S, c, sc, a) { const q = S._g.get(c.q); return q && !q.dead && craftOwn(a, S._g.get(c.g)).some(b => b.id === c.bid) ? '' : 'заказывать больше нечего'; },
  prep(S, c) { const C = craftState(S); craftAsked(C, c.q, S.tick, 0); C.orderT = S.tick; },
  title: (S, c) => (c.again === 3 ? '«{=qn}» заказывает у вас в который раз. {B} уже не торгуется' : c.again === 2 ? '{B} из «{=qn}» снова про заказ: вдруг вы передумали' : c.again ? '«{=qn}» присылает {B.acc} со вторым заказом' : c.cloth ? '{B} из «{=qn}» просит соткать ещё, и побольше' : '{B} из «{=qn}» хочет заказать копчёное вперёд'),
  why: (S, c) => [c.cloth ? `прошлое полотно, ${c.was}, уже носят. Кому не хватило, те обиделись` : `прошлое копчёное, ${c.was}, съели за вечер, а растягивали на месяц`, `нужно ${c.nt} через четыре месяца`, c.have >= 1 ? `на полке у вас сейчас ${c.ht}` : 'полка у вас сейчас пустая'],
  opts: [
    { id: 'a', label: 'Взять заказ и задаток: {=dt} зерна', then: 'Придут в срок. Лучше, чтобы было что отдать.', do: [['grain', 'B', 'hero', '=dep'], ['craft', 'order'], ['trust', 'B', 'hero', 0.05]], say: '{B} завязывает на поясе узел: четыре месяца. Узел большой, чтобы не забыть' },
    { id: 'b', label: 'Взять заказ без задатка', then: 'Так верят своим. И спрашивают как со своих.', do: [['craft', 'order', 0], ['trust', 'B', 'hero', 0.12]], say: '{B} два раза переспрашивает, правда ли без задатка. Дома {B?ему|ей} тоже не поверят' },
    { id: 'c', label: '«Что будет, то и продам»', then: 'Ничего не обещали, ничего и не должны.', do: [['trust', 'B', 'hero', -0.03], ['craft', 'noorder']], say: '{B} кивает. Узел на поясе {B?он|она} всё-таки развязывает не сразу' }
  ],
  def: 'c'
});
sceneAdd({
  key: 'craft.due', follow: 1, who: 'B', near: [], days: 4,
  when(S, a) {
    const O = S.hero.craft && S.hero.craft.order; if (!O || S.tick < O.due) return null; const g = S._g.get(O.g), q = S._g.get(O.q), b = g && a.group === g.id && craftOwn(a, g).find(x => x.id === O.bid); if (!b || !q || q.dead || !q.home) return null;
    let B = S._a.get(O.B); if (!B || B.group !== q.id || !craftFit(S, B)) B = q.members.map(id => S._a.get(id)).filter(m => craftFit(S, m)).sort((x, y) => (y.id === q.leader) - (x.id === q.leader) || x.id - y.id)[0]; if (!B) return null;
    const have = craftGoods(g, b);
    return { B: B.id, bid: b.id, g: g.id, q: q.id, qn: q.name, cloth: O.cloth, n: O.n, nt: craftLot(O.n, O.cloth), more: O.n + 0.5, have, ht: craftLot(have, O.cloth), ok: have >= O.n ? 1 : 0, dep: O.dep, dt: fmtM(O.dep), late: O.late ? 1 : 0, chief: g.leader !== a.id ? [g.leader] : [] };
  },
  roles: { hero: 'hero', B: (S, c) => c.B },
  need(S, c, sc, a) { const g = S._g.get(c.g), b = craftOwn(a, g).find(x => x.id === c.bid); return !b ? 'дело больше не ваше' : !S.hero.craft.order ? 'заказа больше нет' : craftGoods(g, b) < (c.ok ? c.n : c.have) ? 'на полке стало меньше' : ''; },
  title: (S, c) => (c.ok ? '{B} из «{=qn}» приходит за заказом день в день' : c.late ? '{B} из «{=qn}» приходит второй раз, и опять рано' : '{B} из «{=qn}» {B?пришёл|пришла} за заказом, а полка пустая'),
  why: (S, c) => [`обещали ${c.nt}`, c.ok ? `на полке ${c.ht}` : c.have > 0 ? `есть только ${c.ht}` : 'на полке нет ничего', c.dep ? `задаток, ${c.dt} зерна, вы уже взяли` : 'задатка вы не брали: поверили на слово'],
  opts: [
    { id: 'a', label: (S, c) => (c.ok ? 'Отдать, как обещали' : c.dep ? 'Вернуть задаток и повиниться' : 'Повиниться'), then: (S, c) => (c.ok ? 'Всё как договорились. Это бывает реже, чем кажется.' : 'Обидно, зато честно.'), need: (S, c, sc, a) => !!c.ok || a.wealth >= c.dep,
      do: (S, c) => (c.ok ? [['craft', 'deliver', '=n'], ['trust', 'B', 'hero', 0.15], ['hostile', '=g', '=q', -0.12], ['rep', 'hero', 0.03]] : [...(c.dep ? [['grain', 'hero', 'B', '=dep']] : []), ['craft', 'drop'], ['trust', 'B', 'hero', -0.05], ['rep', 'hero', -0.01]]), say: (S, c) => (c.ok ? '{B} пересчитывает, развязывает узел на поясе и не знает, куда теперь деть верёвку' : '{B} вздыхает: дома уже накрыли на стол. Но вздыхает без злости') },
    { id: 'b', label: (S, c) => (c.ok ? 'Отдать и добавить полмеры сверху' : 'Отдать, что есть'), then: (S, c) => (c.ok ? 'Полмеры помнят дольше, чем меру.' : 'Лучше мало, чем ничего. {B} согласится не сразу.'), need: (S, c) => (c.ok ? c.have >= c.more : c.have >= 1),
      do: (S, c) => (c.ok ? [['craft', 'deliver', '=more'], ['trust', 'B', 'hero', 0.25], ['hostile', '=g', '=q', -0.2], ['rep', 'hero', 0.04]] : [['craft', 'deliver', '=have'], ['trust', 'B', 'hero', -0.02], ['rep', 'hero', -0.01]]), say: (S, c) => (c.ok ? '{B} ищет подвох и не находит. По дороге домой рассказывает об этом каждому встречному' : '{B} взвешивает мешок в руке. Мешок лёгкий, и дорога домой тоже') },
    { id: 'c', label: (S, c) => (c.ok ? 'Не отдавать: самим пригодится' : c.late ? 'Развести руками' : 'Попросить ещё два месяца'), then: (S, c) => (c.ok ? 'Свои поймут. В «{=qn}» запомнят.' : c.late ? 'Задаток останется у вас. Имя нет.' : 'Один раз подождут.'),
      do: (S, c) => (c.ok ? [['craft', 'drop'], ['trust', 'B', 'hero', -0.25], ['hostile', '=g', '=q', 0.12], ['rep', 'hero', -0.05], ['trustAll', '=chief', 'hero', 0.05]] : c.late ? [['craft', 'drop'], ['trust', 'B', 'hero', -0.25], ['hostile', '=g', '=q', 0.08], ['rep', 'hero', -0.05]] : [['craft', 'later'], ['trust', 'B', 'hero', -0.05]]), say: (S, c) => (c.ok ? '{B} смотрит на полную полку, потом на {hero.acc}. Узел на поясе остаётся завязанным' : c.late ? '«Понятно», — говорит {B}. Больше из «{=qn}» заказывать не придут' : '{B} завязывает на поясе второй узел, рядом с первым') }
  ],
  def: (S, c) => (c.ok || c.late && S._a.get(S.hero.id).wealth >= c.dep ? 'a' : 'c')
});

/* --- the one who runs the shop --- */
sceneAdd({
  key: 'craft.hand', ambient: true, who: 'M', near: ['M'], cool: 900, days: 6,
  when(S, a) {
    if (!craftHour(S, 'craft.hand')) return null; const g = craftHome(S, a), C = S.hero.craft; if (!g || !C) return null;
    for (const b of craftOwn(a, g)) {
      const x = craftHand(S, a, g, b); if (!x || S.tick - x.h.since < 340 || kin(a, x.m) || x.m.id === a.spouse) continue; const R = (C.hand || {})[x.m.id] || { n: 0, t: -1e9 }, nth = Object.keys(C.hand || {}).filter(id => +id !== x.m.id).length; if (!R.n && nth && S.tick - Math.max(...Object.values(C.hand).map(v => v.t)) < 1400) continue; // the next helper is not weighed the year he comes
      if (R.n > 1 || S.tick - R.t < 1080 || R.n && S.tick - x.h.since < 1000) continue;
      const k = R.n ? 'name' : x.h.pay === 'wage' ? 'wage' : 'due', y = Math.floor((S.tick - x.h.since) / 360), got = (b.familyBook && b.familyBook.total.paid) || 0;
      return { M: x.m.id, bid: b.id, g: g.id, k, nth: nth % 3, kind: b.kind, y, p: clamp(0.55 + 0.6 * (x.m.trust[a.id] || 0), 0.2, 0.9), E: fmtM(yardNum(b.earned || 0)), got: got >= 0.5 ? fmtM(yardNum(got)) : '', all: yardIds(S, a, [x.m.id]) };
    }
    return null;
  },
  roles: { hero: 'hero', M: (S, c) => c.M },
  need(S, c, sc, a) { const g = S._g.get(c.g), b = craftOwn(a, g).find(x => x.id === c.bid), x = b && craftHand(S, a, g, b); return x && x.m.id === sc.cast.M ? '' : 'помощника у дела больше нет'; },
  prep(S, c) { const C = craftState(S), H = C.hand || (C.hand = {}); H[c.M] = { n: ((H[c.M] || {}).n || 0) + 1, t: S.tick }; const ids = Object.keys(H); if (ids.length > 8) delete H[ids.sort((p, q) => H[p].t - H[q].t)[0]]; },
  title: (S, c) => ({ wage: '{M} просит платить {M?ему|ей} с выручки, а не за месяц', due: [`{M} знает в вашей ${CRAFT_IN[c.kind].slice(2)} каждую щепку и ждёт, что это заметят`, '{M} третий вечер считает при вас вслух, сколько {M?сделал|сделала} за год', '{M} переставил{M?|а} в вашем деле всё по-своему и зовёт смотреть'][c.nth], name: `Вашу ${SHOP_ACC[c.kind]} в деревне зовут именем {M.gen}` })[c.k],
  why: (S, c) => ({ wage: [`дело принесло уже ${c.E}, а плата всё та же: четверть меры`, '{M} считает на пальцах, и пальцев не хватает', '«Я не жалуюсь, — говорит {M}. — Я вслух»'], due: [c.y > 1 ? `{M} ведёт дело ${c.y} ${pl(c.y, 'год', 'года', 'лет')}` : '{M} ведёт дело больше года', c.got ? `на помощников с самого начала ушло ${c.got} зерна` : 'о плате вы ни разу не спорили', 'вчера {M} {M?пришёл|пришла} раньше петуха и сообщил{M?|а} об этом петуху'], name: ['«Сходи к {M.dat}», — говорят люди, когда посылают к вам', '{M} краснеет, но не поправляет', 'дети думают, что вы там подметаете'] })[c.k],
  opts: [
    { id: 'a', label: (S, c) => ({ wage: 'Дать пятую часть выручки', due: 'Подарить меру зерна при всех', name: 'Пусть зовут' })[c.k], then: (S, c) => ({ wage: 'Много выручки — много и {M.dat}. И стараться будет для себя.', due: 'Мера небольшая. Громкая зато.', name: 'Зерно-то всё равно приносят вам.' })[c.k], need: (S, c, sc, a) => c.k !== 'due' || a.wealth >= 2,
      do: (S, c) => (c.k === 'wage' ? [['craft', 'terms'], ['trust', 'M', 'hero', 0.18]] : c.k === 'due' ? [['grain', 'hero', 'M', 1], ['trust', 'M', 'hero', 0.18], ['rep', 'hero', 0.02]] : [['trust', 'M', 'hero', 0.15], ['glory', 'M', 0.2], ['rest', 'hero', 0.04]]), say: (S, c) => ({ wage: '{M} кивает и в тот же вечер находит, где у вас утекала лишняя вода', due: '{M} несёт мешок домой кругом, через всю деревню', name: '{M} начинает здороваться с вами чуть-чуть свысока. Потом спохватывается' })[c.k] },
    { id: 'b', label: (S, c) => ({ wage: 'Дать меру сейчас, плату не менять', due: 'Показать {M.dat} то, что знаете только вы', name: 'Повесить над дверью оба имени' })[c.k], then: (S, c) => ({ wage: 'На год хватит. Потом разговор начнётся снова.', due: 'День работы вдвоём. Дальше дело пойдёт ладнее.', name: 'Места над дверью мало, но поместятся.' })[c.k], need: (S, c, sc, a) => c.k !== 'wage' || a.wealth >= 2,
      do: (S, c) => (c.k === 'wage' ? [['grain', 'hero', 'M', 1], ['trust', 'M', 'hero', 0.08]] : c.k === 'due' ? [['craft', 'teach', 'M'], ['tire', 'hero', 0.06], ['trust', 'M', 'hero', 0.12]] : [['tire', 'hero', 0.03], ['trust', 'M', 'hero', 0.08], ['rep', 'hero', 0.03]]), say: (S, c) => ({ wage: '{M} берёт меру и благодарит. Пальцы продолжают считать', due: '{M} смотрит на ваши руки и молчит. Назавтра делает так же, только быстрее', name: 'Доска готова к вечеру. Ваше имя выше, зато второе длиннее. Или наоборот' })[c.k] },
    { id: 'c', label: (S, c) => ({ wage: '«Уговор был другой»', due: 'Сказать: «Дела идут, и хорошо»', name: 'Напомнить всем, чьё это дело' })[c.k], then: (S, c) => (c.k === 'name' ? 'Люди вспомнят. {M} тоже.' : 'Может обидеться. Может и уйти.'),
      roll: { or: ['{M} останется', '{M} уйдёт'], p: (S, c) => c.p, win: (S, c) => [['trust', 'M', 'hero', -0.06], ...(c.k === 'name' ? [['rep', 'hero', 0.02]] : [])], winSay: '{M} пожимает плечами и идёт работать. Дверь закрывает чуть громче обычного', lose: [['trust', 'M', 'hero', -0.15], ['craft', 'leave']], loseSay: '{M} снимает фартук, складывает вчетверо и кладёт вам в руки. Фартук ещё тёплый' } }
  ],
  def: (S, c) => (c.k !== 'wage' || S._a.get(S.hero.id).wealth >= 2 ? 'b' : 'c')
});
sceneAdd({
  key: 'craft.grown', follow: 1, who: 'D', near: ['D'], days: 6,
  when(S, a) {
    const P = S.hero.craft && S.hero.craft.grown; if (!P || S.tick - P.t > 150) return null; const g = craftHome(S, a), b = g && g.id === P.g && craftOwn(a, g).find(x => x.id === P.bid), D = S._a.get(P.id); if (!b || !craftFit(S, D) || D.group !== g.id) return null;
    return { D: D.id, bid: b.id, g: g.id, k: b.kind, free: !craftHand(S, a, g, b) && familyManagerHere(S, g, a, D) ? 1 : 0, w: D.wealth >= 3 ? 'год назад у {D.gen} было пусто. Теперь в закроме есть зерно' : 'богаче {D} не {D?стал|стала}, зато руки теперь знают дело' };
  },
  roles: { hero: 'hero', D: (S, c) => c.D },
  need(S, c, sc, a) { return craftOwn(a, S._g.get(c.g)).some(b => b.id === c.bid) ? '' : 'дело больше не ваше'; },
  prep(S) { delete S.hero.craft.grown; },
  title: '{D} отработал{D?|а} свой год и стоит у двери. Уже с этой стороны',
  why: (S, c) => [c.w, 'в первый месяц {D} портил{D?|а} больше, чем делал{D?|а}. Теперь наоборот', c.free ? 'вести дело вместо вас сейчас некому' : 'помощник у дела уже есть'],
  opts: [
    { id: 'a', label: 'Отдать {D.dat} дело в руки: пятая часть {D?его|её}', then: 'Вам свободнее. {D.dat} страшнее.', need: (S, c) => c.free === 1, do: [['craft', 'hire', 'D'], ['trust', 'D', 'hero', 0.2]], say: '{D} берёт ключ и три дня не выпускает его из рук. Даже ест с ключом' },
    { id: 'b', label: 'Отпустить и дать меру на дорогу', then: 'Дорога до соседнего двора. Но мера не помешает.', need: (S, c, sc, a) => a.wealth >= 1.5, do: [['grain', 'hero', 'D', 1], ['trust', 'D', 'hero', 0.15], ['rep', 'hero', 0.03]], say: '{D} уходит с мешком и возвращается: забыл{D?|а} попрощаться. Потом ещё раз, уже просто так' },
    { id: 'c', label: 'Пожать руку', then: 'Этого тоже бывает достаточно.', do: [['trust', 'D', 'hero', 0.05]], say: 'Рука у {D.gen} теперь такая же, как у вас: в тех же местах' }
  ],
  def: 'c'
});

/* --- what the whole village has counted --- */
sceneAdd({
  key: 'craft.learn', ambient: true, who: 'p', near: ['p'], cool: 1800, days: 5,
  when(S, a) {
    if (!craftHour(S, 'craft.learn')) return null; const g = craftHome(S, a), C = S.hero.craft, b = g && craftOwn(a, g)[0]; if (!b || !C || (C.mile || 0) >= 1 || craftSum(a, g) < CRAFT_MILE[0]) return null;
    const K = g.members.map(id => S._a.get(id)).filter(m => m && m.age >= 12 && m.age < 18 && !m.spouse && !unfree(m) && !kin(m, a) && m.mother !== a.id && m.father !== a.id).map(m => [m, [m.mother, m.father].map(id => S._a.get(id)).find(q => q && q !== a && q.group === g.id && craftFit(S, q) && (q.trust[a.id] || 0) >= -0.05)]).filter(x => x[1]).sort((x, y) => (y[1].trust[a.id] || 0) - (x[1].trust[a.id] || 0) || x[0].id - y[0].id)[0]; if (!K) return null;
    return { p: K[1].id, K: K[0].id, bid: b.id, g: g.id, k: b.kind, y: yrsOld(K[0]), E: fmtM(yardNum(craftSum(a, g))) };
  },
  roles: { hero: 'hero', p: (S, c) => c.p, K: (S, c) => c.K },
  need(S, c, sc, a) { return craftOwn(a, S._g.get(c.g)).some(b => b.id === c.bid) ? '' : 'дело больше не ваше'; },
  prep(S) { S.hero.craft.mile = 1; },
  title: '{p} приводит {K.acc}: «Пусть научится у вас»',
  why: (S, c) => [`{K.dat} ${c.y}`, `вся деревня знает, что ваша ${CRAFT_SHOPS[c.k]} принесла ${c.E}`, '{K} смотрит на дверь. На ту, через которую {K?вошёл|вошла}'],
  opts: [
    { id: 'a', label: 'Взять на лето без платы', then: 'Больше хлопот, чем помощи. Поначалу.', do: [['craft', 'teach', 'K'], ['tire', 'hero', 0.05], ['trust', 'K', 'hero', 0.18], ['trust', 'p', 'hero', 0.15]], say: '{K} к осени умеет почти всё, кроме как молчать' },
    { id: 'b', label: 'Взять за меру зерна', then: 'Учение денег стоит. {p} это понимает.', need: (S, c) => S._a.get(c.p).wealth >= 2, do: [['grain', 'p', 'hero', 1], ['craft', 'teach', 'K'], ['tire', 'hero', 0.05], ['trust', 'K', 'hero', 0.08]], say: '{p} через день приходит проверить, на что пошла мера. {K} {K?весь|вся} в саже и {K?доволен|довольна}' },
    { id: 'c', label: '«Это секрет семьи»', then: 'Секрет в том, что рыбу надо коптить. Но всё-таки.', do: [['trust', 'p', 'hero', -0.1], ['rest', 'hero', 0.02]], say: '{p} уводит {K.acc}. {K} оборачивается и подмигивает: через щель {K?он|она} уже всё видел{K?|а}' }
  ],
  def: 'a'
});
sceneAdd({
  key: 'craft.feast', ambient: true, who: 'X', near: ['X'], cool: 1800, days: 5,
  when(S, a) {
    if (!craftHour(S, 'craft.feast') || a.wealth < 7) return null; const g = craftHome(S, a), C = S.hero.craft, b = g && craftOwn(a, g)[0], E = b && craftSum(a, g); if (!b || !C || (C.mile || 0) >= 2 || E < CRAFT_MILE[1] || g.thin) return null;
    const X = craftFolk(S, g, a).filter(m => craftFit(S, m) && m.id !== g.leader).sort((p, q) => q.ambition - p.ambition || p.id - q.id)[0]; if (!X) return null;
    return { X: X.id, bid: b.id, g: g.id, k: b.kind, E: fmtM(yardNum(E)), all: yardIds(S, a, []), chief: g.leader !== a.id ? [g.leader] : [], env: craftFolk(S, g, a).filter(m => m.ambition > 0.6).map(m => m.id) };
  },
  roles: { hero: 'hero', X: (S, c) => c.X },
  need(S, c, sc, a) { return craftOwn(a, S._g.get(c.g)).some(b => b.id === c.bid) ? '' : 'дело больше не ваше'; },
  prep(S) { S.hero.craft.mile = 2; },
  title: '{X} посчитал{X?|а} вслух, сколько вы заработали. При всех',
  why: (S, c) => [`вышло ${c.E} зерна, и {X} почти не ошиб{X?ся|лась}`, 'все посмотрели на вас, потом на ваш амбар', c.k === 'tavern' ? 'считали, кстати, у вас же в корчме' : 'дети уже спрашивают, когда будет праздник'],
  opts: [
    { id: 'a', label: 'Выставить всем стол: 3 меры', then: 'Съедят за вечер. Помнить будут дольше.', need: (S, c, sc, a) => a.wealth >= 4, do: [['spend', 'hero', 3], ['trustAll', '=all', 'hero', 0.05], ['rep', 'hero', 0.05]], say: 'К ночи поют все, даже {X}. Счёт {X?он|она} больше не ведёт: сбил{X?ся|ась} на пирогах' },
    { id: 'b', label: 'Отнести 3 меры в общий амбар', then: 'Молча. Но так, чтобы видели.', need: (S, c, sc, a) => a.wealth >= 4, do: [['store', 'hero', 3], ['trustAll', '=chief', 'hero', 0.12], ['trustAll', '=all', 'hero', 0.02], ['rep', 'hero', 0.02]], say: 'Мешки несут мимо {X.gen} три раза. Можно было и за два' },
    { id: 'c', label: '«Чужое считать легко»', then: 'Зерно останется дома. Разговоры тоже останутся.', do: [['trustAll', '=env', 'hero', -0.06], ['trust', 'X', 'hero', -0.08]], say: '{X} разводит руками: {X?он|она} же просто посчитал{X?|а}. На следующий день считают уже все' }
  ],
  def: 'c'
});

/* --- his shop where he is not --- */
sceneAdd({
  key: 'craft.far', road: true, who: 'W', near: [], cool: 1440, days: 8,
  when(S, a) {
    if (a.age < 16 || awayOf(S, a) || S.tick % 5 && !CRAFT_NOW.has(S) || S.tick - (S.hero.since || 0) < 60) return null;
    for (const { g, b } of craftAway(S, a)) {
      if (craftHand(S, a, g, b) || S.tick - Math.max(craftBatch(b), b.t || 0) < 120 || g.thin || (S.hostility[key(g.id, a.group || 0)] || 0) > 0.5) continue;
      const W = g.members.map(id => S._a.get(id)).filter(m => craftFit(S, m) && m.id !== g.leader && m.role !== 'leader' && !m.bond && m !== a && (m.trust[a.id] || 0) >= -0.1).sort((x, y) => (y.trust[a.id] || 0) + ((y.xp && y.xp.craft) || 0) - (x.trust[a.id] || 0) - ((x.xp && x.xp.craft) || 0) || x.id - y.id)[0]; if (!W) continue;
      const idle = Math.round((S.tick - Math.max(craftBatch(b), b.t || 0)) / 30), v = Math.max(1, Math.min(6, Math.floor(W.wealth * 0.5)));
      return { W: W.id, bid: b.id, g: g.id, gn: g.name, k: b.kind, v, vt: fmtM(v), rich: W.wealth >= v + 1 ? 1 : 0, idle: craftBatch(b) < 0 ? 0 : idle };
    }
    return null;
  },
  roles: { hero: 'hero', W: (S, c) => c.W },
  need(S, c, sc, a) { const x = craftAway(S, a).find(q => q.b.id === c.bid && q.g.id === c.g), W = S._a.get(sc.cast.W); return x && W && W.group === c.g ? '' : 'дело решилось без вас'; },
  title: (S, c) => `{W} {W?пришёл|пришла} из «${c.gn}»: ваша ${CRAFT_SHOPS[c.k]} там стоит пустая`,
  why: (S, c) => [c.idle > 1 ? `там не работали уже ${c.idle < 24 ? `${c.idle} ${pl(c.idle, 'месяц', 'месяца', 'месяцев')}` : `${Math.floor(c.idle / 12)} ${pl(Math.floor(c.idle / 12), 'год', 'года', 'лет')}`}` : 'там давно никто не работал', c.k === 'tavern' ? 'в корчме поселилась коза, и гости теперь ходят к козе' : 'на двери вьюнок, и он уже цветёт', 'хозяин вы, а живёте не там'],
  opts: [
    { id: 'a', label: 'Доверить дело {W.dat}: пятая часть {W?его|её}', then: 'Остальное ваше. Проверять придётся по слухам.', do: [['craft', 'hire', 'W'], ['trust', 'W', 'hero', 0.15]], say: '{W} уходит быстро, пока вы не передумали. К вечеру над «{=gn}» снова дым' },
    { id: 'b', label: 'Продать {W.dat} за {=vt} зерна', then: 'Дёшево. Но и стоит пустая.', need: (S, c) => c.rich === 1 && S._a.get(c.W).wealth >= c.v, do: [['grain', 'W', 'hero', '=v'], ['craft', 'sell_shop', 'W'], ['trust', 'W', 'hero', 0.08]], say: '{W} отсчитывает зерно и уходит хозяйской походкой. Походка пока великовата' },
    { id: 'c', label: 'Пусть стоит', then: 'Стены есть не просят.', do: [['trust', 'W', 'hero', -0.04]], say: '{W} кивает и закрывает за собой калитку, которой у вас нет' }
  ],
  def: 'c'
});
