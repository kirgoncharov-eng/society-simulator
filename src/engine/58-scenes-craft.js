/* ---------- «Общество отвечает на ваше дело»: the smokehouse, the loom, the tavern among people (docs/HERO.md, Фаза Б) ---------- */
// A family business (58-business) earned in silence: nobody minded its smoke, nobody came to buy, the chief never asked what
// falls to the common barn. Here the village answers. Not a new game beside the old one: ordinary scenes under the one budget
// of 58-chronicler, and every one stands on a fact that can be checked in the world:
// - smoke:  the hero's smokehouse works, and somebody else's living house is closer than CRAFT_SMOKE steps;
// - buyer:  a living village within a trader's walk is short of what the shop has really made, and has goods to spare for it;
// - share:  he is not the chief, and the shop has earned a noticeable sum since this was last spoken of;
// - debt:   a villager with an empty larder, and the hero has something to lend;
// - raw:    the shop has stood idle while what it needs is in the village: in the forest, in the herd, in a fisher's larder;
// - heir:   the one who dealt with the father comes to the child (heir.craft).
// Nothing comes from nowhere: goods go from store to store, logs are felled in the forest, wool given early is missing at the
// summer shearing. What goes on for months (the levy, the pupil, the wool owed) lives in S.hero.craft and runs in craftDay.
const CRAFT_SMOKE = 22;                 // steps: closer than this the smoke is in the windows
const CRAFT_IDLE = 45;                  // days without a batch before anybody speaks of it
const CRAFT_ASK = 3;                    // measures earned before the chief thinks of the common barn
const CRAFT_LEVY = 0.2, CRAFT_WAGE = 0.3; // a fifth of the income; what a pupil gets a month
const CRAFT_SHOPS = { smokehouse: 'коптильня', loom: 'ткацкая', tavern: 'корчма' };
const CRAFT_GEN = { smokehouse: 'коптильни', loom: 'ткацкой', tavern: 'корчмы' }, CRAFT_IN = { smokehouse: 'в коптильне', loom: 'в ткацкой', tavern: 'в корчме' };
const craftState = S => S.hero.craft || (S.hero.craft = { w: {}, folk: [], sales: 0 });
const craftOwn = (a, g) => ((g && g.builds) || []).filter(b => b.familyWork && b.owner && b.owner.type === 'family' && b.owner.id === a.id && !b.closed && (b.state === 'standing' || b.state === 'worn') && CRAFT_SHOPS[b.kind]);
const craftSum = (a, g) => craftOwn(a, g).reduce((s, b) => s + (b.earned || 0), 0);
const craftIdle = (S, b) => { const w = S.hero.craft && S.hero.craft.w[b.id]; return w ? S.tick - w.t : 0; };
const craftHome = (S, a) => { const g = yardGroup(S, a); return g && g.home && a.age >= 16 && !awayOf(S, a) && !g.thin ? g : null; };
const craftFolk = (S, g, a) => mirAdults(S, g, a).filter(m => m.id !== a.spouse && m.mother !== a.id && m.father !== a.id && !awayOf(S, m));
const craftMean = (L, x) => (L.length ? L.reduce((s, m) => s + (m.trust[x.id] || 0), 0) / L.length : 0);
const craftLevy = S => { const C = S.hero.craft; return C && C.levy ? C.levy : null; };
// how the gathering would take his side: what people think of him, whether he pays into the common barn
const craftVoice = (S, g, a, o) => { const L = assentVoters(S, g).filter(m => m !== a && m !== o); return clamp(0.48 + 0.8 * (craftMean(L, a) - (o ? craftMean(L, o) : 0)) + (craftLevy(S) ? 0.15 : 0), 0.15, 0.9); };
const craftLean = (S, g, kind) => { const v = economyView(S, g)[kind === 'loom' ? 'cloth' : 'food']; return v && (v.status === 'short' || v.status === 'tight') ? v.status : ''; };

// each comes in its own weeks (yardDay), not all in one month. For the checks (tools/craft-path-check.mjs): the scene is tried
// today, by the same conditions; null — there is no honest reason for it
const CRAFT_NOW = new WeakSet(), craftHour = (S, key) => CRAFT_NOW.has(S) || yardDay(S, key);
function craftTry(S, k) {
  const a = S._a.get(S.hero.id), def = SCENES[k]; CRAFT_NOW.add(S);
  try { const c = a && def && def.when(S, a); return c ? sceneOpen(S, def, c, a, 1) : null; } finally { CRAFT_NOW.delete(S); }
}
/* --- what the scenes read --- */
// whose windows the smoke goes into: a living house of another family, the nearest first
function craftSmoked(S, a, g, b) {
  return g.houses.filter(h => !h.ruined && h.owner && dist(h, b) < CRAFT_SMOKE).map(h => [S._a.get(h.owner), dist(h, b)])
    .filter(([m]) => m && m.group === g.id && m.age >= 18 && m !== a && m.id !== a.spouse && m.mother !== a.id && m.father !== a.id && !awayOf(S, m) && !unfree(m)).sort((p, q) => p[1] - q[1] || p[0].id - q[0].id).map(x => x[0]);
}
// a village that lacks what the shop makes, can be walked to, bears no war against us and has goods to spare
const CRAFT_PAY = ['wood', 'salt', 'stone', 'tools', 'pots', 'food'], CRAFT_WORTH = { smokehouse: 1.3, loom: 3 };
function craftBuyers(S, a, g) {
  const out = [];
  for (const b of craftOwn(a, g)) {
    if (!CRAFT_WORTH[b.kind]) continue;
    const cloth = b.kind === 'loom', made = cloth ? b.made || 0 : b.kept || 0, have = Math.min(cloth ? g.cloth || 0 : g.curedFood || 0, made); if (have < 3) continue;
    for (const q of S.groups) {
      if (q === g || q.dead || !q.home || q.thin && cloth || q.members.length < 4) continue;
      const d = dist(q.home, g.home); if (d > 460 || (S.hostility[key(g.id, q.id)] || 0) > 0.5) continue;
      const lack = craftLean(S, q, b.kind); if (!lack || !reach(S, g.home.x, g.home.y, q.home.x, q.home.y)) continue;
      const B = q.members.map(id => S._a.get(id)).filter(m => m && m.age >= 18 && m.wealth >= 2 && !unfree(m) && !awayOf(S, m) && !m.car && !m.war && !m.sea).sort((x, y) => (y.id === q.leader) - (x.id === q.leader) || y.wealth - x.wealth || x.id - y.id)[0]; if (!B) continue;
      const x = Math.floor(Math.min(have * 0.6, 8, cloth ? Math.max(2, q.members.length * 0.4) : 8)); if (x < 2) continue;
      let best = null;
      for (const Y of CRAFT_PAY) {
        if (Y === 'food' && !cloth) continue;
        const spare = Math.floor(surplus(q, Y)), y = Math.min(spare, Math.max(1, Math.floor(x * CRAFT_WORTH[b.kind] / BASE[Y]))); if (y < 1 || y * BASE[Y] < x * CRAFT_WORTH[b.kind] * 0.5) continue;
        const v = y * valueOf(g, Y); if (!best || v > best.v) best = { Y, y, v, more: Math.min(spare, y + Math.max(1, Math.round(y * 0.25))) };
      }
      if (best) out.push({ b, q, B, d, lack, x, ...best });
    }
  }
  return out.sort((p, q) => (q.lack === 'short') - (p.lack === 'short') || p.d - q.d || p.q.id - q.q.id);
}
// the shop stands idle, and what it lacks is within reach. k: wood | fish | goat | wool; R: with whom to settle it
function craftRaw(S, a, g) {
  const L = craftFolk(S, g, a).filter(m => (m.trust[a.id] || 0) >= -0.1), by = f => L.filter(m => f(m) > 0).sort((p, q) => f(q) + (q.trust[a.id] || 0) - f(p) - (p.trust[a.id] || 0) || p.id - q.id)[0];
  for (const b of craftOwn(a, g)) {
    if (craftIdle(S, b) < CRAFT_IDLE) continue;
    if (b.kind === 'smokehouse') {
      const fresh = g.freshFood || 0;
      if ((g.wood || 0) < 2 && fresh >= 0.5) {
        if (g.woodCell == null || forestAvailable(S, g.woodCell, false) < 4) continue;
        const R = by(m => (m.age < 60 ? (m.job === 'wood' ? 1 : 0) + ((m.xp && m.xp.wood) || 0) + 0.1 : 0)); if (R) return { b, k: 'wood', R, v: 3, all: 4, pay: 2 };
      } else if (fresh < 0.1 && (g.wood || 0) >= 2 && (g.grain || 0) >= g.members.length + 4) {
        const F = by(m => (m.job === 'fish' && m.wealth >= 5 ? 1 : 0)); if (F) return { b, k: 'fish', R: F, v: 3, all: 0, pay: 0.5 };
        const H = by(m => (herdOf(m) >= 1.5 && (g.goats || 0) >= 2 ? herdOf(m) : 0)); if (H) return { b, k: 'goat', R: H, v: GOAT_VALUE, all: (g.herdC || 0) >= 1 && (g.goats || 0) >= 2 ? GOAT_VALUE : 0, pay: 0.5 };
      }
    } else if (b.kind === 'loom') {
      const sheep = animalCount(g, 'sheep'); if ((g.wool || 0) >= 0.1 || sheep < 2 || seasonOf(S.tick, S.climate) === 2 || g.treasury < g.members.length + 1 || (g.grain || 0) < 1 || S.hero.craft.fleece) continue;
      const R = by(m => ((m.livestock && m.livestock.sheep) || 0) + (m.job === 'herd' ? 0.5 : 0)); if (R) return { b, k: 'wool', R, v: Math.min(1.2, yardNum(sheep * 0.2)), all: Math.min(1.5, yardNum(sheep * 0.3)), pay: 0.5 };
    }
  }
  return null;
}

/* --- the door: ['craft', mode, …] --- */
function craftDo(S, sc, mode, x, y) {
  const C = craftState(S), a = S._a.get(S.hero.id), g = S._g.get(a.group), c = sc.c; if (!g) return;
  for (const id of Object.values(sc.cast)) if (id !== a.id) C.folk = [...C.folk.filter(i => i !== id), id].slice(-12); // those who had to do with his shop
  if (mode === 'sell') {
    const q = S._g.get(c.q); if (!q) return; const n = sceneVal(sc, x), p = sceneVal(sc, y);
    if (c.cloth) { g.cloth -= n; q.cloth = (q.cloth || 0) + n; } else { g.curedFood -= n; g.treasury -= n; q.treasury += n; q.curedFood = (q.curedFood || 0) + n; }
    addStock(q, c.Y, -p); addStock(g, c.Y, p); C.sales++; C.buyer = sc.cast.B;
    log(S, 'trade', `«${q.name}» берёт ${c.cloth ? 'полотно' : 'копчёное'} у ${nameCase(a, 'genitive')}`, g.home.x, g.home.y, g.hue, { who: [a.id, sc.cast.B], gs: [g.id, q.id], why: sent([`в «${q.name}» ${c.cloth ? 'мало одежды' : 'туго с едой'}`, `в «${g.name}» привезли ${qty(p, c.Y)}`]) });
  } else if (mode === 'levy') C.levy = { g: g.id, L: sc.cast.L, until: S.tick + 360, e: craftSum(a, g), paid: 0 };
  else if (mode === 'pupil') C.pupil = { id: sc.cast.D, g: g.id, bid: c.bid, until: S.tick + 360 };
  else if (mode === 'raw') {
    const v = x === 'all' ? c.all : c.v, R = S._a.get(sc.cast.R);
    if (c.k === 'wood') { const got = cutWood(S, g, g.woodCell, v, false); addStock(g, 'wood', got); S.stats.timberCut = (S.stats.timberCut || 0) + got; }
    else if (c.k === 'wool') { g.wool = (g.wool || 0) + v; C.fleece = { g: g.id, v, y: g.shearYear ?? -1 }; }
    else {
      if (c.k === 'goat') { if (x === 'all') g.herdC -= 1; else R.herd -= 1; g.goats -= 1; }
      animalFoodIn(g, v);
      // measure for measure: the barn gives grain back. A fisher's catch leaves his own larder, so his store stays what it was
      if (x !== 'all') { g.treasury -= v; g.grain -= v; if (c.k === 'goat') R.wealth += v; }
    }
  }
}
// …and the same told on the card
function craftGives(S, sc, e, add) {
  const c = sc.c, m = e[1];
  if (m === 'sell') { add(`из общего запаса уйдёт ${c.cloth ? `полотна ${sceneVal(sc, e[2])}` : `${fmtM(sceneVal(sc, e[2]))} копчёного`}`, 'pay'); add(`в общий запас придёт ${qty(sceneVal(sc, e[3]), c.Y)}`, 'gain'); }
  else if (m === 'levy') add('пятая часть дохода — в общий амбар, целый год', 'pay');
  else if (m === 'pupil') add(`каждый месяц ${fmtM(CRAFT_WAGE)} за работу, целый год`, 'pay');
  else if (m === 'raw') add(c.k === 'wood' ? `в общий запас лягут брёвна: ${e[2] === 'all' ? c.all : c.v}` : c.k === 'wool' ? `шерсть будет сейчас, но летом её настригут меньше` : 'коптильне будет что коптить', 'gain');
}

/* --- what goes on for months --- */
function craftDay(S) {
  const H = S.hero, a = H && H.decide && !H.dead && S._a.get(H.id), g = a && a.group && S._g.get(a.group); if (!g || g.dead) return;
  const L = craftOwn(a, g); if (!L.length && !H.craft) return;
  const C = craftState(S);
  for (const b of L) { const w = C.w[b.id] || (C.w[b.id] = { p: b.processed || 0, t: S.tick }); if ((b.processed || 0) > w.p) { w.p = b.processed; w.t = S.tick; } }
  // the wool given before its time is missing at the shearing
  const F = C.fleece, fg = F && S._g.get(F.g); if (F && (!fg || fg.dead)) delete C.fleece; else if (F && (fg.shearYear ?? -1) > F.y) { const v = Math.min(F.v, fg.wool || 0); fg.wool = (fg.wool || 0) - v; F.v -= v; if (F.v < 0.01 || S.tick % 360 > 300) delete C.fleece; }
  if (S.tick % 30 !== 7) return;
  const Y = C.levy;
  if (Y) {
    const E = craftSum(a, g), T = S._a.get(Y.L);
    if (Y.g !== g.id || !L.length) delete C.levy; // he has left, or there is nothing to pay from
    else {
      const v = Math.min(Math.max(0, E - Y.e) * CRAFT_LEVY, Math.max(0, a.wealth - 0.5)); Y.e = E;
      if (v > 0) { a.wealth -= v; g.treasury += v; Y.paid += v; }
      if (S.tick >= Y.until) {
        delete C.levy; if (T && T !== a) bump(T, a, 0.1); a.rep = clamp((a.rep || 0) + 0.03, -1, 1);
        const t = `Год ${fem(a, 'отдавал', 'отдавала')} в общий амбар долю со своего дела: ${fmtM(Y.paid)}`; bio(S, a, 'deal', t); note(S, 'deal', `${a.name}: год в общий амбар шла доля со своего дела`, g.home.x, g.home.y, g.hue, { who: [a.id, ...(T ? [T.id] : [])], gs: [g.id], why: `Всего ${fmtM(Y.paid)}.` });
      }
    }
  }
  const P = C.pupil, m = P && S._a.get(P.id);
  if (P && (!m || m.group !== g.id || P.g !== g.id || !L.some(b => b.id === P.bid))) delete C.pupil;
  else if (P && a.wealth < CRAFT_WAGE + 0.5) { delete C.pupil; bump(m, a, -0.1); note(S, 'deal', `${m.name} уходит из подмастерьев: платить нечем`, a.x, a.y, g.hue, { who: [a.id, m.id], gs: [g.id] }); }
  else if (P) {
    a.wealth -= CRAFT_WAGE; m.wealth += CRAFT_WAGE; a.energy = clamp((a.energy || 0) + 0.01, 0, 1); (m.xp || (m.xp = {})).craft = Math.min(1, (m.xp.craft || 0) + 0.03); m.skill = clamp(m.skill + 0.003, 0, 1);
    if (S.tick >= P.until) { delete C.pupil; bump(m, a, 0.15); bond(S, m, a, 'friend', `${fem(a, 'взял', 'взяла')} в подмастерья в голодный год`, 0.5); note(S, 'deal', `${m.name} отработал${m.sex === 'f' ? 'а' : ''} год подмастерьем и ${fem(m, 'встал', 'встала')} на ноги`, a.x, a.y, g.hue, { who: [a.id, m.id], gs: [g.id] }); }
  }
}

/* --- 1. the smoke --- */
sceneAdd({
  key: 'craft.smoke', ambient: true, who: 'N', near: ['N'], cool: 540, days: 5,
  when(S, a) {
    if (!craftHour(S, 'craft.smoke')) return null; const g = craftHome(S, a); if (!g) return null;
    for (const b of craftOwn(a, g)) {
      if (b.kind !== 'smokehouse' || !(b.processed > 0) || craftIdle(S, b) > CRAFT_IDLE) continue;
      const N = craftSmoked(S, a, g, b).find(m => !echoMem(S, `smoke:${b.id}:${m.id}`)); if (!N) continue;
      return { N: N.id, bid: b.id, g: g.id, v: 1.5, more: 2.5, vt: fmtM(1.5), mt: fmtM(2.5), p: craftVoice(S, g, a, N), levy: craftLevy(S) ? 1 : 0, steps: Math.max(3, Math.round(Math.min(...g.houses.filter(h => h.owner === N.id && !h.ruined).map(h => dist(h, b))))) };
    }
    return null;
  },
  roles: { hero: 'hero', N: (S, c) => c.N },
  need(S, c, sc, a) { const g = S._g.get(sc.g), b = g && g.builds.find(x => x.id === c.bid); return b && craftOwn(a, g).includes(b) && craftSmoked(S, a, g, b).some(m => m.id === sc.cast.N) ? '' : 'дым больше никому не мешает'; },
  prep(S, c) { S.scenes.mem[`smoke:${c.bid}:${c.N}`] = 1; },
  title: '{N} {N?пришёл|пришла} из-за дыма вашей коптильни',
  why: (S, c) => [`от коптильни до избы {N.gen} шагов ${c.steps}`, '«Рубахи пахнут рыбой, — говорит {N}. — И хлеб. И я»', c.levy ? 'вы платите долю в общий амбар, и на сходе это помнят' : 'рыба в общем запасе тоже ваша работа'],
  opts: [
    { id: 'a', label: 'Отдать из своей доли: {=vt} копчёного', then: 'Дым останется, а разговоров станет меньше.', need: (S, c, sc, a) => a.wealth >= c.v + 0.5,
      do: [['grain', 'hero', 'N', '=v'], ['trust', 'N', 'hero', 0.12], ['craft', 'know']], say: '{N} нюхает рыбу, потом рубаху. «Ладно, — говорит {N?он|она}. — Раз уж всё равно пахнет»' },
    { id: 'b', label: 'Пусть решит сход', then: 'Одни скажут про дым, другие про рыбу зимой.', need: (S, c, sc, a) => a.wealth >= c.more + 0.5,
      roll: { or: ['сход за вас', 'сход за соседа'], p: (S, c) => c.p, win: [['rep', 'hero', 0.02], ['trust', 'N', 'hero', -0.06], ['craft', 'know']], lose: [['grain', 'hero', 'N', '=more'], ['rep', 'hero', -0.02], ['trust', 'N', 'hero', 0.03], ['craft', 'know']],
        winSay: 'Сход вспоминает прошлую зиму и копчёную рыбу. {N.dat} советуют закрывать ставни', loseSay: 'Сход нюхает воздух и решает: {N.dat} причитается. {hero} {you?отдаёт|отдаёте} {=mt}' } },
    { id: 'c', label: 'Сказать: «Дым как дым»', then: '{N} запомнит. И окна у {N?него|неё} те же.',
      do: [['trust', 'N', 'hero', -0.18], ['bond', 'N', 'hero', 'rival', '{hero?дымил|дымила} мне в окна и слушать не {hero?стал|стала}', 0.4], ['rep', 'hero', -0.02], ['craft', 'know']], say: '{N} уходит и громко закрывает ставни. Одну, потом вторую. Потом открывает и закрывает ещё раз' }
  ],
  def: 'c'
});

/* --- 2. the buyer from another village --- */
sceneAdd({
  key: 'craft.buyer', ambient: true, who: 'B', near: [], cool: 420, days: 5,
  when(S, a) {
    if (!craftHour(S, 'craft.buyer') || S.tick % 3 && !CRAFT_NOW.has(S)) return null; const g = craftHome(S, a); if (!g || !craftOwn(a, g).length) return null;
    const x = craftBuyers(S, a, g)[0]; if (!x) return null;
    const cloth = x.b.kind === 'loom', fee = Math.max(0.5, yardNum(x.x * CRAFT_WORTH[x.b.kind] * 0.12)), lean = craftLean(S, g, x.b.kind), L = g.leader !== a.id && S._a.get(g.leader);
    return { B: x.B.id, bid: x.b.id, g: g.id, q: x.q.id, qn: x.q.name, cloth: cloth ? 1 : 0, x: x.x, xt: cloth ? `${x.x} ${pl(x.x, 'отрез', 'отреза', 'отрезов')} полотна` : `${fmtM(x.x)} копчёного`, Y: x.Y, y: x.y, more: x.more, yt: qty(x.y, x.Y), mt: qty(x.more, x.Y), fee, ft: fmtM(fee), half: yardNum(fee / 2), ht: fmtM(yardNum(fee / 2)), lean: lean ? 1 : 0, chief: L ? [L.id] : [], Ln: L ? L.name : '', all: yardIds(S, a, []) };
  },
  roles: { hero: 'hero', B: (S, c) => c.B },
  need(S, c, sc, a) { const g = S._g.get(c.g), q = S._g.get(c.q), B = S._a.get(sc.cast.B); return !q || q.dead || !B || B.group !== q.id ? 'покупатель ушёл' : a.group !== c.g || !craftOwn(a, g).some(b => b.id === c.bid) ? 'дело больше не ваше' : (c.cloth ? g.cloth || 0 : g.curedFood || 0) < c.x || stockOf(q, c.Y) < c.more || (S.hostility[key(g.id, q.id)] || 0) > 0.5 ? 'менять больше нечего' : ''; },
  title: (S, c) => `{B} из «${c.qn}» {B?приехал|приехала} за ${c.cloth ? 'вашим полотном' : 'вашим копчёным'}`,
  why: (S, c) => [c.cloth ? `в «${c.qn}» не хватает одежды` : `в «${c.qn}» туго с едой`, `за ${c.xt} дают: ${c.yt}. Вам за хлопоты ${c.ft} зерна`, c.lean ? (c.cloth ? 'в вашей деревне самим не хватает одежды' : 'в вашей деревне самим туго с едой') : c.cloth ? 'своим одежды хватает' : 'своим еды хватает'],
  opts: [
    { id: 'a', label: 'Ударить по рукам', then: (S, c) => (c.lean ? `Сделка хорошая. ${c.Ln ? `${c.Ln} и соседи` : 'Соседи'} посчитают, что ушло от них.` : 'Обе деревни при своём, и вы тоже.'),
      do: (S, c) => [['craft', 'sell', '=x', '=y'], ['grain', 'B', 'hero', '=fee'], ['trust', 'B', 'hero', 0.12], ['hostile', '=g', '=q', -0.1], ...(c.lean ? [['trustAll', '=all', 'hero', -0.04], ['trustAll', '=chief', 'hero', -0.1]] : [['rep', 'hero', 0.02]])],
      say: (S, c) => (c.lean ? '{B} грузит и торопится, пока никто не передумал. Соседи стоят у ворот и считают мешки' : '{B} пробует, щупает, нюхает и ни к чему не может придраться. Видно, что старал{B?ся|ась}') },
    { id: 'b', label: (S, c) => `Позвать ${c.Ln ? nameCase(S._a.get(c.chief[0]) || { name: c.Ln, sex: 'm' }, 'accusative') : 'вождя'} торговаться`, then: (S, c) => `Деревня получит больше: ${c.mt}. Вам достанется меньше.`, need: (S, c) => c.chief.length > 0 && S._a.has(c.chief[0]),
      do: (S, c) => [['craft', 'sell', '=x', '=more'], ['grain', 'B', 'hero', '=half'], ['trust', 'B', 'hero', 0.04], ['hostile', '=g', '=q', -0.1], ['trustAll', '=chief', 'hero', 0.1], ...(c.lean ? [['trustAll', '=all', 'hero', -0.01]] : [['rep', 'hero', 0.02]])], say: 'Торгуются до темноты. К ночи обе стороны уверены, что обманули друг друга, и расходятся довольные' },
    { id: 'c', label: 'Отказать: самим пригодится', then: (S, c) => (c.lean ? 'Свои это услышат. В «{=qn}» тоже.' : 'Своим и так хватает. В «{=qn}» это поймут по-своему.'),
      do: (S, c) => [['trust', 'B', 'hero', -0.08], ['hostile', '=g', '=q', 0.05], ...(c.lean ? [['trustAll', '=all', 'hero', 0.03], ['trustAll', '=chief', 'hero', 0.05]] : []), ['craft', 'know']], say: '{B} разворачивает пустую телегу. Пустая она скрипит громче' }
  ],
  def: 'c'
});

/* --- 3. what falls to the common barn --- */
sceneAdd({
  key: 'craft.share', ambient: true, who: 'L', near: ['L'], cool: 540, days: 5,
  when(S, a) {
    if (!craftHour(S, 'craft.share')) return null; const g = craftHome(S, a), L = g && g.leader !== a.id && S._a.get(g.leader); if (!L || L.id === a.spouse || L.age < 16 || awayOf(S, L) || craftLevy(S) || (S.oaths || []).some(o => o.st === 'open' && o.k === 'vow' && o.by === a.id && o.what.do === 'grain')) return null;
    const own = craftOwn(a, g), E = craftSum(a, g), got = E - ((S.hero.craft && S.hero.craft.told) || 0); if (!own.length || got < CRAFT_ASK) return null;
    const lean = craftLean(S, g, 'smokehouse'), v = L.trust[a.id] || 0, b = own.sort((p, q) => q.earned - p.earned)[0], pk = `share:${seasonKey(S)}`, M = sceneState(S).mem; // a friend asks seldom, one whose barn is empty asks soon: one throw a season
    if (!(pk in M)) M[pk] = dramaRoll(S, pk) < 0.3 + (v < 0.2 ? 0.3 : 0) + (lean ? 0.35 : 0) ? 1 : 0; if (!M[pk]) return null;
    const n = clamp(Math.round(got * 0.4), 2, 8);
    return { L: L.id, bid: b.id, k: b.kind, g: g.id, E, got: fmtM(yardNum(got)), v: n, vt: fmtM(n), lean: lean ? 1 : 0, cold: v < 0 ? 1 : 0, cross: g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m !== L && m.age >= 18 && ((m.res || 0) > 0.4 || (m.trust[L.id] || 0) < -0.1)).map(m => m.id) };
  },
  roles: { hero: 'hero', L: (S, c) => c.L },
  need(S, c, sc, a) { const g = S._g.get(sc.g); return g.leader !== sc.cast.L ? 'вождь уже другой' : craftOwn(a, g).some(b => b.id === c.bid) ? '' : 'дело больше не ваше'; },
  prep(S, c) { craftState(S).told = c.E; },
  title: '{L} {L?пришёл|пришла} поговорить о доле с вашего дела',
  why: (S, c) => [`${CRAFT_SHOPS[c.k]} принесла вам ${c.got}`, c.lean ? 'в общем амбаре хлеба мало' : 'амбар не пуст, но вождю всегда мало', c.cold ? '{L} вам не доверяет и считает вслух' : `«${c.k === 'loom' ? 'Шерсть общая' : c.k === 'tavern' ? 'Зерно общее' : 'Рыба общая, дрова общие'}, — говорит {L}. — А доход чей?»`],
  opts: [
    { id: 'a', label: 'Платить долю: каждую пятую меру', then: 'Вождь будет сильнее. И на вашей стороне, пока вы платите.',
      do: [['craft', 'levy'], ['trust', 'L', 'hero', 0.15], ['glory', 'L', 0.3], ['rep', 'hero', 0.02]], say: '{L} кивает и говорит, что так и думал{L?|а}. По дороге домой {L?он|она} рассказывает об этом каждому забору' },
    { id: 'b', label: 'Пообещать в амбар {=vt} один раз', then: 'Слово дано при вожде: сдержать придётся.',
      do: [['vow', 'hero', 'L', { do: 'grain', v: '=v', at: 'gather' }, 180], ['trust', 'L', 'hero', 0.05]], say: '«Один раз», — {you?говорит|говорите} {hero}. «Один», — повторяет {L}. Каждый слышит своё' },
    { id: 'c', label: 'Отказать: дело ваше', then: (S, c) => (c.cross.length > 1 ? '{L} запомнит. Те, кому {L?он|она} не по душе, тоже.' : '{L} запомнит.'),
      do: [['trust', 'L', 'hero', -0.18], ['bond', 'L', 'hero', 'rival', 'не {hero?дал|дала} доли в общий амбар', 0.35], ['trustAll', '=cross', 'hero', 0.06], ['craft', 'know']], say: '«Твоё так твоё», — говорит {L} и ещё раз оглядывает стены, будто прикидывает, чьи они' }
  ],
  def: 'b'
});

/* --- 4. a debt at the door --- */
sceneAdd({
  key: 'craft.debt', ambient: true, who: 'D', near: ['D'], cool: 480, days: 4,
  when(S, a) {
    if (!craftHour(S, 'craft.debt') || a.wealth < 5) return null; const g = craftHome(S, a), b = g && craftOwn(a, g)[0]; if (!b) return null;
    const D = craftFolk(S, g, a).filter(m => m.wealth < 2 && m.age < 65 && !m.bond && (m.trust[a.id] || 0) >= -0.15 && !grainTo(S, a.id).some(o => o.by === m.id) && !(S.oaths || []).some(o => o.by === m.id && o.st === 'open' && o.k === 'grain') && !echoMem(S, `cdebt:${m.id}`)).sort((x, y) => x.wealth / tiesMouths(S, x) - y.wealth / tiesMouths(S, y) || x.id - y.id)[0]; if (!D) return null;
    const v = Math.min(3, Math.floor(a.wealth * 0.3)), W = craftFolk(S, g, a).filter(m => m !== D).sort((x, y) => (y.trust[D.id] || 0) - (x.trust[D.id] || 0) || x.id - y.id)[0]; // a loan is given before somebody
    return { D: D.id, bid: b.id, k: b.kind, v, vt: fmtM(v), dh: fmtM(yardNum(Math.max(0, D.wealth))), bare: D.wealth < 0.1 ? 1 : 0, n: tiesMouths(S, D), wit: W ? [W.id] : [], wn: W ? nameCase(W, 'prepositional') : '', free: S.hero.craft && S.hero.craft.pupil ? 0 : 1, broke: D.oathsBroken || 0 };
  },
  roles: { hero: 'hero', D: (S, c) => c.D },
  need(S, c, sc, a) { return craftOwn(a, S._g.get(sc.g)).some(b => b.id === c.bid) ? '' : 'дело больше не ваше'; },
  prep(S, c) { S.scenes.mem[`cdebt:${c.D}`] = 1; },
  title: (S, c) => `{D} стоит ${c.k === 'tavern' ? 'в вашей корчме и ничего не заказывает' : `у вашей ${CRAFT_GEN[c.k]} и не уходит`}`,
  why: (S, c) => [`${c.bare ? 'у {D.gen} дома пусто' : `у {D.gen} дома ${c.dh}`}${c.n > 1 ? `, а кормить ${c.n} ${pl(c.n, 'рот', 'рта', 'ртов')}` : ''}`, '«Мне бы до жатвы, — говорит {D}. — Или работу»', c.broke ? 'однажды {D?он|она} уже обещал{D?|а} и не отдал{D?|а}' : '{D?он|она} ещё никого не {D?подвёл|подвела}'],
  opts: [
    { id: 'a', label: (S, c) => `Дать в долг ${c.vt} до будущего урожая`, then: (S, c) => (c.broke ? 'Вернёт, если сможет. И если захочет.' : 'Вернёт, если год не подведёт.'), need: (S, c, sc, a) => a.wealth >= c.v + 1,
      do: [['grain', 'hero', 'D', '=v'], ['oathGrain', 'D', 'hero', '=v', 330, '=wit'], ['trust', 'D', 'hero', 0.1], ['craft', 'know']], say: (S, c) => `${c.wn ? `При ${c.wn} ` : ''}{D} обещает вернуть. Мешок {D?он|она} прижимает к себе, как ребёнка` },
    { id: 'b', label: (S, c) => `Взять в подмастерья ${CRAFT_IN[c.k]}`, then: 'Вам легче, {D.dat} сытнее. Платить каждый месяц.', need: (S, c, sc, a) => c.free === 1 && a.wealth >= 3,
      do: [['craft', 'pupil'], ['trust', 'D', 'hero', 0.14], ['rep', 'hero', 0.02]], say: '{D} приходит до рассвета и ждёт у двери. Дверь открыта, но об этом {D?он|она} узнаёт только на третий день' },
    { id: 'c', label: 'Отказать', then: '{D} больше не попросит. Ни о чём.', do: [['trust', 'D', 'hero', -0.1], ['craft', 'know']], say: '«Ну да», — говорит {D} и зачем-то поправляет вашу скамью, прежде чем уйти' }
  ],
  def: 'c'
});

/* --- 5. nothing to work with --- */
const CRAFT_RAW = {
  wood: { why: ['рыба в запасе есть, а дров для коптильни нет', '{R} знает лес лучше многих'], a: ['Нанять {R.acc} нарубить леса', 'Брёвна будут к вечеру, а {R} будет сыт{R?|а}.'], b: ['Попросить сход послать людей в лес', 'Лес общий, коптильня ваша. Кто-нибудь это заметит.'], say: '{R} приволакивает брёвна и бросает у коптильни так, чтобы все слышали', win: 'Сход вздыхает и берёт топоры. Рыба всё-таки общая' },
  fish: { why: ['в общем запасе нет ни рыбы, ни мяса', 'у {R.gen} свой улов, и {R?он|она} не знает, куда его девать'], a: ['Взять у {R.gen} улов для коптильни', 'Амбар вернёт {R.dat} зерном, мера в меру. С вас немного за хлопоты.'], say: '{R} высыпает рыбу и предупреждает, что вот эту, большую, {R?он сам поймал|она сама поймала}. Остальные, видимо, пришли сами' },
  goat: { why: ['в общем запасе нет ни рыбы, ни мяса', 'у {R.gen} коз больше, чем сена'], a: ['Уговорить {R.acc} забить козу', 'Амбар вернёт {R.dat} зерном. С вас немного за хлопоты.'], b: ['Попросить у схода козу из общего стада', 'Мяса хватит на всех. Козу жалко тоже всем.'], say: '{R} выбирает ту козу, которая ела его рубаху. Говорит, что это совпадение', win: 'Сход долго выбирает козу и ещё дольше объясняет ей почему' },
  wool: { why: ['ткать не из чего, шерсть кончилась', 'овцы обросли, но стригут их летом'], a: ['Уговорить {R.acc} подстричь овец раньше', 'Шерсть будет сейчас. Летом её настригут меньше.'], b: ['Попросить сход остричь общее стадо', 'Дадут больше. Но и летом недосчитаются больше.'], say: '{R} стрижёт и извиняется перед каждой овцой отдельно', win: 'Овец стригут всей деревней. Овцы смотрят на {hero.acc}, как будто знают, чья это мысль' }
};
sceneAdd({
  key: 'craft.raw', ambient: true, who: 'R', near: ['R'], cool: 360, days: 5,
  when(S, a) {
    if (!craftHour(S, 'craft.raw') || a.wealth < 3) return null; const g = craftHome(S, a), x = g && S.hero.craft && craftRaw(S, a, g); if (!x) return null;
    return { R: x.R.id, bid: x.b.id, kind: x.b.kind, k: x.k, v: x.v, all: x.all, pay: x.pay, pt: fmtM(x.pay), p: craftVoice(S, g, a, null), days: Math.round(craftIdle(S, x.b) / 30) };
  },
  roles: { hero: 'hero', R: (S, c) => c.R },
  need(S, c, sc, a) { const x = S.hero.craft && craftRaw(S, a, S._g.get(sc.g)); return x && x.k === c.k && x.b.id === c.bid && (c.k === 'wood' || x.v >= c.v && x.all >= c.all) && (c.k !== 'goat' || herdOf(S._a.get(sc.cast.R)) >= 1) && (c.k !== 'fish' || S._a.get(sc.cast.R).wealth >= c.v) ? '' : 'дело сдвинулось и без этого'; },
  title: (S, c) => `Ваша ${CRAFT_SHOPS[c.kind]} стоит без работы`,
  why: (S, c) => [c.days > 1 ? `пустует уже ${c.days} ${pl(c.days, 'месяц', 'месяца', 'месяцев')}` : 'пустует больше месяца', ...CRAFT_RAW[c.k].why],
  opts: [
    { id: 'a', label: (S, c) => CRAFT_RAW[c.k].a[0], then: (S, c) => CRAFT_RAW[c.k].a[1], need: (S, c, sc, a) => a.wealth >= c.pay + 0.5,
      do: [['craft', 'raw'], ['grain', 'hero', 'R', '=pay'], ['trust', 'R', 'hero', 0.07]], say: (S, c) => CRAFT_RAW[c.k].say },
    { id: 'b', label: (S, c) => (CRAFT_RAW[c.k].b || [''])[0], then: (S, c) => (CRAFT_RAW[c.k].b || ['', ''])[1], need: (S, c) => c.all > 0,
      roll: { or: ['сход даст', 'сход откажет'], p: (S, c) => c.p, win: [['craft', 'raw', 'all'], ['trust', 'R', 'hero', -0.02]], lose: [['rep', 'hero', -0.02], ['craft', 'know']], winSay: (S, c) => CRAFT_RAW[c.k].win, loseSay: '«Своё дело — свои заботы», — говорит сход. Расходятся быстро, пока не попросили ещё' } },
    { id: 'c', label: 'Подождать', then: 'Само наладится. Или нет.', do: [['craft', 'know']], say: (S, c) => `{hero} {you?подметает|подметаете} ${c.kind === 'loom' ? 'ткацкую' : 'коптильню'}. Там давно чисто` }
  ],
  def: 'c'
});

/* --- 6. the heir: not only the walls, but those who came to them --- */
// at the hero's death (58-kin heroInherit): what people thought of the father's trade passes, by a third, to the child, the good
// and the bad; the buyer remembers the road. What was owed (wool) is still owed; the pupil goes on learning
const CRAFT_PASS = 0.35;
// at the fire (58-dusk): one who ate, wore or sat at what his shop gave says so. Read from the shop's own books; what those who
// dealt with him felt is written down here, before the dead man is taken out of the world
const CRAFT_FIRE = {
  smokehouse: [b => (b.kept || 0) >= 12, (fa, fm) => `Зимой мы ели твою копчёную рыбу. Я ${fm('ворчал', 'ворчала')} на дым, а рыбу ${fm('брал', 'брала')}`],
  loom: [b => (b.made || 0) >= 2, (fa, fm) => `На мне рубаха из твоего полотна. Я её ни разу не ${fm('чинил', 'чинила')}, хоть и ${fm('обещал', 'обещала')} тебе`],
  tavern: [b => (b.earned || 0) >= 1.5, (fa, fm) => `В твоей корчме я ${fm('просидел', 'просидела')} лучшие вечера. И долг за мной там остался`]
};
function craftFire(S, a, g, all, add) {
  const C = S.hero.craft; if (C) { C.felt = {}; for (const id of new Set([...C.folk, ...(C.buyer ? [C.buyer] : [])])) { const m = S._a.get(id); if (m) C.felt[id] = m.trust[a.id] || 0; } }
  const b = craftOwn(a, g).filter(x => CRAFT_FIRE[x.kind][0](x)).sort((p, q) => q.earned - p.earned)[0]; if (!b) return;
  const f = m => (m.trust[a.id] || 0) + (C && C.folk.includes(m.id) ? 0.2 : 0), m = all.filter(q => q.age >= 16 && q.id !== a.spouse && q.mother !== a.id && q.father !== a.id && f(q) >= 0).sort((p, q) => f(q) - f(p) || p.id - q.id)[0];
  if (m) add(6.5, m, `craft.${b.kind}`, 'good', CRAFT_FIRE[b.kind][1]((p, q) => fem(a, p, q), (p, q) => fem(m, p, q)));
}
function craftInherit(S, H0, H) {
  const C = H0.craft, a = S._a.get(H.id), dead = personOf(S, H0.id), P = H0.prop && (H0.prop.stands || []).concat(H0.prop.dad || []);
  if (P && P.length) { // «Поднять деревню»: whose thought the bath was is remembered of the family
    H.prop = Object.assign(H.prop || { n: 0, rest: {}, list: [] }, { dad: P.slice(-12).map(x => ({ ...x })) });
    const g = a && S._g.get(a.group), n = P.filter(x => g && x.g === g.id).length; if (n) for (const id of g.members) { const m = S._a.get(id); if (m && m !== a) bump(m, a, Math.min(0.12, 0.04 * n)); }
  }
  if (!C || !a) return;
  const N = H.craft = { w: { ...C.w }, folk: [], sales: 0 }; if (C.fleece) N.fleece = { ...C.fleece }; if (C.pupil) N.pupil = { ...C.pupil };
  for (const id of new Set([...C.folk, ...(C.buyer ? [C.buyer] : [])])) { const m = S._a.get(id), t = m && m !== a && ((C.felt && C.felt[id]) ?? m.trust[H0.id]); if (t) bump(m, a, t * CRAFT_PASS); }
  const B = C.buyer && S._a.get(C.buyer); if (!dead) return;
  const g = S._g.get(a.group), b = g && g.builds.find(x => x.familyWork && CRAFT_SHOPS[x.kind] && x.state !== 'ruin' && !x.closed && x.owner && [H0.id, a.id, a.spouse, a.father, a.mother].includes(x.owner.id));
  if (b) N.legacy = { of: H0.id, name: dead.name, sex: dead.sex, bid: b.id, k: b.kind, buyer: B ? B.id : 0, folk: C.folk.slice() };
}
sceneAdd({
  key: 'heir.craft', who: 'W', near: [], over: 1, days: 5,
  when(S, a) {
    const H = S.hero, X = H.craft && H.craft.legacy, t = S.tick - (H.since || 0); if (!X || X.st || t < 18 || t > 420 || a.age < 16) return null;
    const g = craftHome(S, a), b = g && g.builds.find(x => x.id === X.bid && x.state !== 'ruin' && !x.closed); if (!b || ![a.id, a.spouse, a.father, a.mother].includes(b.owner.id)) return null;
    const ok = m => m && m !== a && m.age >= 16 && !unfree(m) && !awayOf(S, m) && !kin(m, a) && m.id !== a.spouse, B = S._a.get(X.buyer), W = ok(B) && B.group ? B : X.folk.map(id => S._a.get(id)).find(m => ok(m) && m.group === g.id); if (!W) return null;
    const dad = X.of === a.father ? 'ваш отец' : X.of === a.mother ? 'ваша мать' : X.name, v = Math.min(2, yardNum(W.wealth * 0.2));
    return { W: W.id, k: X.k, bid: b.id, dad, f: X.sex === 'f' ? 1 : 0, far: W === B && W.group !== g.id ? 1 : 0, wg: (S._g.get(W.group) || {}).name || '', v, vt: fmtM(v), t: W.trust[a.id] || 0, folk: yardIds(S, a, [W.id]) };
  },
  roles: { hero: 'hero', W: (S, c) => c.W },
  need: (S, c) => (S._g.get(S._a.get(S.hero.id).group)?.builds.some(b => b.id === c.bid && b.state !== 'ruin') ? '' : 'дела больше нет'),
  prep(S) { S.hero.craft.legacy.st = 'asked'; },
  title: (S, c) => (c.far ? '{W} из «{=wg}» по старой памяти сворачивает к вашему двору' : `{W} заглядывает ${c.k === 'tavern' ? 'в вашу корчму' : c.k === 'loom' ? 'в вашу ткацкую' : 'в вашу коптильню'} и ищет глазами прежнего хозяина`),
  why: (S, c) => [c.far ? `раньше {W?он|она} брал{W?|а} товар у того, кого больше нет: ${c.dad} торговал${c.f ? 'а' : ''} честно` : `${CRAFT_SHOPS[c.k]} досталась вам: раньше её держал${c.f ? 'а' : ''} ${c.dad}`, c.t < -0.05 ? '{W} и с прежним двором ладил{W?|а} плохо' : '{W} к этому двору {W?привык|привыкла}', '«Всё будет как раньше?» — спрашивает {W}'],
  opts: [
    { id: 'a', label: 'Сказать: «Как раньше»', then: 'Людям спокойнее. Вам тоже придётся.', do: [['trust', 'W', 'hero', 0.18], ['trustAll', '=folk', 'hero', 0.03], ['craft', 'know']], say: '{W} кивает, садится на своё обычное место и только теперь замечает, что оно обычное' },
    { id: 'b', label: 'Взять вперёд: {=vt} зерна', then: 'Дело начинается с запаса. А доверие подождёт.', need: (S, c) => c.v >= 0.5 && S._a.get(c.W).wealth >= c.v, do: [['grain', 'W', 'hero', '=v'], ['trust', 'W', 'hero', -0.1], ['craft', 'know']], say: '{W} отсчитывает медленно. «Раньше такого не было», — говорит {W?он|она}. Раньше, впрочем, много чего не было' },
    { id: 'c', label: 'Признаться, что вы ещё учитесь', then: 'Зато честно.', do: [['trust', 'W', 'hero', 0.1], ['rep', 'hero', 0.01], ['craft', 'know']], say: '«Все сперва учатся, — говорит {W}. — И у прежнего хозяина не сразу вышло»' }
  ],
  def: 'a'
});
