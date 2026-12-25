/* ---------- Случаи сезона: что бывает, пока герой занят своим делом (модель m83) ---------- */
// The author played «Дело на сезон»: «the direction is right, but it is all too crude, too little variety». A season was
// one choice and one line of result. Now, while the hero does his season's work, things happen to him — not invented
// at random, but drawn from his village as it is: a neighbour whose children sleep in a lean-to asks for his logs, the
// leader wants them for the stockade, the near wood is cut out and the next one belongs to another village, a bear's
// track crosses the hunting ground, hunters from a neighbour village are on his, a rival courts the same girl, her
// father wants to look at him, two neighbours quarrel and the leader bids him judge. Each is a question with a price
// (an ask of kind «case», the same «Решать вам» card), and its outcome goes into the season's account.
// One or two cases a season, not in its first eighteen days, never two open at once.

// so many cartloads, in words: «15 возов», «4,3 воза»
const logsW = v => { const n = Math.round(v * 10) / 10; return `${String(n).replace('.', ',')} ${n % 1 ? 'воза' : pl(n, 'воз', 'воза', 'возов')}`; };
const CASE_GAP = 18;        // days between cases (and from the season's start)
const CASE_P = 0.07;        // the daily chance once the gap has passed
const CASE_MAX = 2;         // cases in one season
const CASE_COOL = 360;      // the same case does not come again within a year (a big beast: half a year)
const CASE_SAME = 360 * 3;  // КМ8: the same request from the same person (or village) — not again for three years
const BEAST = [['медведь-шатун', 'медведя', 5, 0.25], ['кабан', 'кабана', 3, 0.4], ['кабан', 'кабана', 3, 0.4], ['лось', 'лося', 4, 0.35]];
// a quarrel is heard from both sides: without that the choice was a coin («о меже» and two names). crop — only with fields
const QUARREL = [
  { crop: 1, t: 'о меже: где кончается чужое поле', say: (p, q) => [`${p.name}: «Межа была у берёзы»`, `${q.name}: «Берёзу ${fem(p, 'он сам', 'она сама')} и пересадил${fem(p, '', 'а')}»`] },
  { crop: 1, t: 'о вытоптанном посеве: чужая скотина зашла на поле', say: (p, q) => [`${p.name}: «Твои козы съели мой ужин»`, `${q.name}: «А кто поле не огородил?»`] },
  { t: 'о долге зерном', say: (p, q) => [`${p.name}: «Брал${fem(q, '', 'а')} три меры, вернул${fem(q, '', 'а')} две»`, `${q.name}: «Третью отработал${fem(q, '', 'а')} на твоей крыше»`] },
  { t: 'о том, чья очередь сторожить деревню', say: (p, q) => [`${p.name}: «Я за ${fem(q, 'него', 'неё')} уже две ночи отстоял${fem(p, '', 'а')}»`, `${q.name}: «Отстоял${fem(p, '', 'а')}? Ты спал${fem(p, '', 'а')}!»`] },
  { t: 'о собаке: чья она', say: (p, q) => [`${p.name}: «Щенком её ${fem(p, 'выкормил', 'выкормила')} я»`, `${q.name}: «А живёт у меня»`, 'собака виляет хвостом обоим'] },
  { t: 'о топоре, который взяли на день', say: (p, q) => [`${p.name}: «Дал${fem(p, '', 'а')} целый, вернули щербатый»`, `${q.name}: «Он таким и был, просто при тебе никто не рубил»`] },
  { t: 'о поваленном дереве', say: (p, q) => [`${p.name}: «${fem(p, 'Нашёл его я', 'Нашла его я')}»`, `${q.name}: «Я его домой притащил${fem(q, '', 'а')}»`] },
  { t: 'о дыме: чей очаг кому дымит в дверь', say: (p, q) => [`${p.name}: «Дети от него кашляют»`, `${q.name}: «Ветер я не поворачиваю»`] },
  { t: 'о рыбе из общей сети', say: (p, q) => [`${p.name}: «Сеть плёл${fem(p, '', 'а')} я»`, `${q.name}: «А в воде по пояс кто стоял?»`] }
];
// snow on the fields or no fields yet — nobody argues about crops; the last quarrel does not come twice running
const quarrelsNow = (S, g) => QUARREL.filter(x => (!x.crop || (seasonOf(S.tick, S.climate) && g.fields.length)) && x.t !== S.hero.quarrel);

const caseNote = (T, s) => { const n = T.notes || (T.notes = []); n.push(s); if (n.length > 4) n.shift(); };
const caseAdults = (S, g, a) => g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.age >= 16 && !m.captive && !m.thrall);
const pickOne = (S, arr) => (arr.length ? arr[Math.floor(rnd(S) * arr.length)] : null);
const gnC = o => nameCase(o, 'genitive'), dat = o => nameCase(o, 'dative'), acc = o => nameCase(o, 'accusative'), ins = o => nameCase(o, 'instrumental');
const siteWordOf = g => g.site && BUILD_KINDS[g.site.kind] && g.site.kind !== 'house' ? BUILD_KINDS[g.site.kind].word : null;
function neighbourVillage(S, g, far) {
  let best = null, bd = far;
  for (const o of S.groups) if (o !== g && o.home && !o.dead) { const d = Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y); if (d < bd) { bd = d; best = o; } }
  return best;
}
// СХ.5: the nearest mature wood from the village's home — its own (what it may cut) or one neighbour's (owner)
const WOOD_NEAR = 170; // as the bans count «wood within reach of the village» (57-woodland)
function woodFrom(S, g, owner) {
  let best = Infinity;
  for (let c = 0; c < S.forest.length; c++) {
    if (forestAvailable(S, c, false) <= 0.25 || S.occ[c]) continue;
    if (owner ? !S.own || S.own[c] !== owner.id : !usable(S, c, g) || forestClosed(S, c, g)) continue;
    const d = Math.hypot((c % N) * CS + 10 - g.home.x, Math.floor(c / N) * CS + 10 - g.home.y);
    if (d < best) best = d;
  }
  return best;
}
const hostOf = (S, g, o) => S.hostility[key(g.id, o.id)] || 0;
const hostAdd = (S, g, o, d) => { const k = key(g.id, o.id); S.hostility[k] = Math.max(0, (S.hostility[k] || 0) + d); };
const energyWord = a => (a.energy > 0.8 ? 'вы полны сил' : a.energy > 0.55 ? 'силы есть' : a.energy > 0.35 ? 'вы устали' : 'вы еле держитесь на ногах');

// every case: when it can happen (on), how to put the question (make), what each answer does (run, returns a line)
const CASES = {
  /* ---- one's own house ---- */
  giveLogs: { on: ['roof'], make(S, a, g, T) {
    if ((S.hero.logs || 0) < 2) return null;
    const mine = new Set(heroFamily(S, g, a)[1].map(m => m.id));
    const fam = [...familiesOf(S, g)].filter(([k, ms]) => !mine.has(k) && S._a.has(k) && ms.some(m => m.age < 14) && !hasOwnRoof(S, g, ms));
    const f = pickOne(S, fam); if (!f) return null;
    const o = S._a.get(f[0]);
    return { who: o.id, title: `${o.name} просит у вас брёвен`, def: 'b',
      why: [`у ${gnC(o)} ${f[1].filter(m => m.age < 14).length > 1 ? 'дети' : 'ребёнок'} в шалаше, а зима близко`, `у вас ${logsW(S.hero.logs)}`, trustLine(a, o)],
      opts: [['a', 'Отдать два воза', `Ваша изба отодвинется, зато ${o.name} будет вам ${fem(o, 'обязан', 'обязана')}, и о вас пойдёт добрая молва.`],
        ['b', 'Отказать', `Брёвна ваши. ${o.name} затаит обиду.`]] };
  }, run(S, a, g, T, x, opt) {
    const o = S._a.get(x.who); if (!o) return 'просить уже некому';
    if (opt === 'a') { S.hero.logs = Math.max(0, S.hero.logs - 2); bond(S, o, a, 'debt', `${a.name} отдал${fem(a, '', 'а')} брёвна на избу`, 0.7); bump(o, a, 0.25); a.rep = Math.min(1, (a.rep || 0) + 0.04); return `вы отдали два воза брёвен ${dat(o)}`; }
    bump(o, a, -0.12); return `вы отказали ${dat(o)} в брёвнах`;
  } },
  leaderLogs: { on: ['roof'], make(S, a, g, T) {
    const L = S._a.get(g.leader); if (!L || L === a || (S.hero.logs || 0) < 3) return null;
    const what = siteWordOf(g) || (g.threat > 0.4 ? 'частокол' : 'общинные нужды');
    const home = a.spouse === L.id, need = roofCost(g), roof = hasOwnRoof(S, g, heroFamily(S, g, a)[1]) || S.hero.logs - 3 >= need;
    return { who: L.id, title: `${homeHead(a, L, 'староста')} просит ваши брёвна`, def: 'b',
      why: [`нужны на ${what}`, `у вас ${logsW(S.hero.logs)}${S.hero.logs - 3 >= need ? `, на избу хватит ${need}` : roof ? '' : `, а на избу нужно ${need}`}`, home ? 'в этой избе жить вам обоим' : trustLine(a, L), 'так заведено: общее дело вперёд своего'],
      opts: [['a', 'Уступить три воза', home ? `Деревня увидит, что ${fem(L, 'он', 'она')} и со своих спрашивает. К вашему слову станут прислушиваться.${roof ? '' : ' А спать вам пока в шалаше.'}` : `Староста запомнит. К вашему слову станут прислушиваться${roof ? '' : ', а изба подождёт'}.`],
        ['b', 'Не отдавать', home ? 'Брёвна при вас. Разговор об этом тоже.' : `Брёвна при вас, но ${L.name} это запомнит.`],
        ...((S.hero.daylife?.rules.sell || S.hero.daylife?.stewards.build) && dayCanSell(S, a, g, L)
          ? [['c', 'Продать три воза за меру', 'Староста заплатит из своего запаса. На свою избу леса хватит.']] : [])] };
  }, run(S, a, g, T, x, opt) {
    const L = S._a.get(x.who); if (!L) return 'старосты уже нет';
    if (opt === 'c') {
      if (!dayCanSell(S, a, g, L)) return 'продажа сорвалась';
      S.hero.logs -= 3; addStock(g, 'wood', 3); L.wealth -= 1; a.wealth += 1;
      return 'три лишних воза ушли общине за меру хлеба';
    }
    if (opt === 'a') { S.hero.logs = Math.max(0, S.hero.logs - 3); bump(L, a, 0.2); a.status += 1.5; return `три воза ваших брёвен ушли на общее дело`; }
    bump(L, a, -0.15); return `вы не отдали брёвна старосте ${dat(L)}`;
  } },
  borderWood: { on: ['roof'], make(S, a, g, T) {
    // СХ.5: only when the map says so — no wood of its own near the village, and the neighbour's truly twice as close
    const own = woodFrom(S, g, null); if (own < WOOD_NEAR) return null;
    let o = null, theirs = Infinity;
    for (const v of S.groups) if (v !== g && v.home && !v.dead && Math.hypot(v.home.x - g.home.x, v.home.y - g.home.y) < 320) {
      const d = woodFrom(S, g, v); if (d < theirs) { theirs = d; o = v; }
    }
    if (!o || theirs * 2 > own) return null;
    return { g2: o.id, title: 'Ближний лес вырублен', def: 'b',
      why: [own === Infinity ? 'своего зрелого леса в округе не осталось' : 'свой зрелый лес — далеко за деревней', `до леса «${o.name}» ${theirs * 3 <= own ? 'втрое' : 'вдвое'} ближе`, `между деревнями ${hostOf(S, g, o) > 0.2 ? hostWord(hostOf(S, g, o)) : 'мир'}`],
      opts: [['a', `Рубить в лесу «${o.name}»`, 'Брёвен прибавится быстро. Поймают — будет ссора между деревнями.'],
        ['b', 'Ходить в дальний лес', 'Дольше и тяжелее, зато честно.']] };
  }, run(S, a, g, T, x, opt) {
    const o = S._g.get(x.g2);
    if (opt === 'b' || !o) { a.energy = Math.max(0.1, a.energy - 0.05); return 'вы возили лес издалека, устали, но совесть чиста'; }
    if (rnd(S) < 0.35) {
      hostAdd(S, g, o, 0.08); a.rep = Math.max(-1, (a.rep || 0) - 0.03);
      const L2 = S._a.get(o.leader); if (L2) bump(L2, a, -0.2);
      note(S, 'border', `Люди «${o.name}» ловят ${acc(a)} из «${g.name}» за рубкой в своём лесу`, a.x, a.y, o.hue, { who: [a.id], gs: [g.id, o.id] });
      return `вас поймали в лесу «${o.name}», между деревнями ссора`;
    }
    S.hero.logs = (S.hero.logs || 0) + 1.5; return `вы тайком навозили полтора воза из леса «${o.name}»`;
  } },
  /* ---- the hunt ---- */
  bigGame: { on: ['hunt'], cool: 180, make(S, a, g, T) {
    const b = BEAST[seasonOf(S.tick, S.climate)];
    return { urgent: 1, days: 2, beast: seasonOf(S.tick, S.climate), title: `Свежий след: ${b[0]}`, def: 'b',
      why: [`${b[0]} — мяса на всю зиму`, 'одному брать опасно', energyWord(a)],
      opts: [['a', `Идти по следу`, `${plainOdds(clamp(b[3] + 0.4 * a.skill * a.energy, 0, 1)).replace(/^./, c => c.toUpperCase())}. Повезёт — вам ${fmtM(b[2] * 0.6)} мяса, ещё ${fmtM(b[2] * 0.4)} в общий амбар, и слава хорошего охотника. Не повезёт — вас ранят.`], ['b', 'Не связываться', 'Останетесь целы и без добычи.']] };
  }, run(S, a, g, T, x, opt) {
    const b = BEAST[x.beast] || BEAST[1];
    if (opt === 'b') return `вы не пошли по следу: ${b[0]} ушёл`;
    if (rnd(S) < b[3] + 0.4 * a.skill * a.energy) {
      a.wealth += b[2] * 0.6; addStock(g, 'food', b[2] * 0.4); T.got += b[2] * 0.6; a.rep = Math.min(1, (a.rep || 0) + 0.04); a.status += 1;
      bio(S, a, 'hunt', `Берёт ${b[1]} — мяса хватит на всю зиму`);
      return `вы взяли ${b[1]}`;
    }
    a.energy = Math.max(0.1, a.energy - 0.3); bio(S, a, 'hurt', `Ранен${fem(a, '', 'а')} на охоте: ${b[0]} ушёл`);
    return `${b[0]} ушёл, а вы ранены`;
  } },
  poachers: { on: ['hunt'], make(S, a, g, T) {
    const o = neighbourVillage(S, g, 420); if (!o) return null;
    const z = pickOne(S, o.members.map(id => S._a.get(id)).filter(m => m && m.age >= 16 && m.sex === 'm')); if (!z) return null;
    return { who: z.id, g2: o.id, title: `На ваших угодьях охотники из «${o.name}»`, def: 'c',
      why: [`${z.name} с товарищами ставит силки там, где ходите вы`, `между деревнями ${hostOf(S, g, o) > 0.2 ? hostWord(hostOf(S, g, o)) : 'мир'}`],
      opts: [['a', 'Поделиться угодьями', `Добычи будет меньше, зато ${z.name} — друг, а с «${o.name}» мир.`],
        ['b', 'Прогнать', `Своя земля — своя. ${z.name} станет недругом, в «${g.name}» вас похвалят.`],
        ['c', 'Сделать вид, что не заметили', 'Без ссоры, но зверя станет меньше.']] };
  }, run(S, a, g, T, x, opt) {
    const z = S._a.get(x.who), o = S._g.get(x.g2);
    if (opt === 'a') { T.luck = (T.luck || 1) * 0.85; if (z) bond(S, z, a, 'friend', `${a.name} поделил${fem(a, 'ся', 'ась')} угодьями`, 0.5); if (o) hostAdd(S, g, o, -0.05); return `вы поделились угодьями с ${z ? ins(z) : 'чужими'}`; }
    if (opt === 'b') { if (z) bond(S, z, a, 'rival', `${a.name} прогнал${fem(a, '', 'а')} с угодий`, 0.5); if (o) hostAdd(S, g, o, 0.06); for (const m of caseAdults(S, g, a)) if (rnd(S) < 0.4) bump(m, a, 0.04); return `вы прогнали охотников «${o ? o.name : ''}»`; }
    T.luck = (T.luck || 1) * 0.75; return 'чужие охотники выбили вашего зверя';
  } },
  blizzard: { on: ['hunt', 'roof'], make(S, a, g, T) {
    if (seasonOf(S.tick, S.climate) !== 0 && S.weather?.kind !== 'storm') return null;
    const risk = Math.min(1, (T.got || 0) * 0.3);
    const loadLine = risk >= 0.05
      ? (T.k === 'hunt'
        ? `риск потерять ношу: до ${fmtM(risk)} добычи`
        : `риск бросить в лесу до ${String(Math.round(risk * 10) / 10).replace('.', ',')} воза брёвен`)
      : 'ноша пока невелика';
    return { urgent: 1, days: 1, title: seasonOf(S.tick, S.climate) === 0 ? 'Метель застала вас в лесу' : 'Буря застала вас в лесу', def: 'b',
      why: [energyWord(a), 'до деревни полдня пути', loadLine],
      opts: [['a', 'Переждать у костра', 'Добыча и брёвна при вас, но ночь в лесу отнимет силы.'], ['b', 'Бросить всё и идти домой', 'Будете целы, но день пропадёт, а ношу придётся бросить в лесу.']] };
  }, run(S, a, g, T, x, opt) {
    if (opt === 'a') { a.energy = Math.max(0.1, a.energy - 0.12); return 'вы пересидели непогоду в лесу'; }
    const lost = Math.min(1, T.got * 0.3); T.got -= lost; if (T.k === 'hunt') a.wealth -= lost; else S.hero.logs = Math.max(0, (S.hero.logs || 0) - lost);
    return 'вы вернулись домой, а ношу бросили в лесу';
  } },
  /* ---- the gatherings ---- */
  rivalSuitor: { on: ['court'], make(S, a, g, T) {
    const fav = (T.who || []).map(id => S._a.get(id)).filter(o => o && !o.spouse).sort((p, q) => (q.trust[a.id] || 0) - (p.trust[a.id] || 0))[0];
    if (!fav) return null;
    const fg = S._g.get(fav.group); if (!fg) return null;
    const z = fg.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.sex === a.sex && !m.spouse && m.age >= 16 && Math.abs(m.age - fav.age) < 14 && !kin(m, fav)).sort((p, q) => (fav.trust[q.id] || 0) - (fav.trust[p.id] || 0))[0];
    if (!z) return null;
    return { who: z.id, fav: fav.id, title: `${z.name} тоже ходит к ${dat(fav)}`, def: 'a',
      why: [`${fav.name} ${(fav.trust[z.id] || 0) > (fav.trust[a.id] || 0) ? `пока больше смотрит на ${acc(z)}` : 'пока больше смотрит на вас'}`, `${z.name}, ${yrsOld(z)}`, energyWord(a)],
      opts: [['a', 'Уступить', `${z.name} будет вам благодарен, а ${fav.name} уйдёт из вашего круга.`],
        ['b', 'Сойтись на кулаках', 'Кто сильнее, тот и прав. Проиграете — синяки и насмешки.'],
        ['c', 'Перебить подарками', `Полторы меры зерна — и ${fav.name} заметит, кто щедрее.`]] };
  }, run(S, a, g, T, x, opt) {
    const z = S._a.get(x.who), fav = S._a.get(x.fav); if (!z || !fav) return 'соперник ушёл сам';
    if (opt === 'a') { T.who = (T.who || []).filter(id => id !== fav.id); bond(S, z, a, 'friend', `${a.name} уступил${fem(a, '', 'а')} ${dat(fav)}`, 0.5); return `вы уступили ${acc(fav)} ${dat(z)}`; }
    if (opt === 'c') { a.wealth -= 1.5; bump(fav, a, 0.12); bump(z, a, -0.08); return `ваши подарки ${dat(fav)} перебили ${acc(z)}`; }
    const me = a.skill * a.energy * (a.age < 40 ? 1 : 0.8) + rnd(S) * 0.5, him = z.skill * z.energy * (z.age < 40 ? 1 : 0.8) + rnd(S) * 0.5;
    bond(S, z, a, 'rival', `подрались из-за ${gnC(fav)}`, 0.6);
    if (me >= him) { bump(fav, a, 0.15); a.rep = Math.min(1, (a.rep || 0) + 0.02); z.energy = Math.max(0.1, z.energy - 0.1); return `вы побили ${acc(z)} на посиделках`; }
    a.energy = Math.max(0.1, a.energy - 0.15); bump(fav, a, 0.03); return `${z.name} побил${fem(z, '', 'а')} вас на посиделках`;
  } },
  parentLook: { on: ['court'], make(S, a, g, T) {
    for (const id of T.who || []) {
      const fav = S._a.get(id); if (!fav || fav.spouse || (fav.trust[a.id] || 0) < 0.12) continue;
      const p = S._a.get(fav.father) || S._a.get(fav.mother); if (!p || !p.group) continue;
      return { who: p.id, fav: fav.id, title: `${p.name}, ${fem(p, 'отец', 'мать')} ${gnC(fav)}, хочет на вас посмотреть`, def: 'c',
        why: [`${p.name} спрашивает, чем вы богаты: ваш запас — ${fmtM(a.wealth)}`, a.house ? 'крыша над головой у вас есть' : 'своей крыши у вас нет', trustLine(a, p)],
        opts: [['a', 'Отработать у него неделю', `Ваши руки — лучшее слово. ${fem(p, 'Он', 'Она')} увидит, каков вы в деле.`],
          ['b', 'Прийти с подарком', 'Мера зерна — и разговор пойдёт легче.'],
          ['c', 'Не идти', `${p.name} решит, что вы не всерьёз.`]] };
    }
    return null;
  }, run(S, a, g, T, x, opt) {
    const p = S._a.get(x.who), fav = S._a.get(x.fav); if (!p || !fav) return 'смотреть на вас уже некому';
    if (opt === 'a') { a.energy = Math.max(0.1, a.energy - 0.06); bump(p, a, 0.3); bump(fav, a, 0.12); return `вы неделю работали у ${gnC(p)}: ${fem(p, 'он', 'она')} вами ${fem(p, 'доволен', 'довольна')}`; }
    if (opt === 'b') { a.wealth -= 1; bump(p, a, 0.2); bump(fav, a, 0.08); return `вы пришли к ${dat(p)} с подарком`; }
    bump(p, a, -0.1); bump(fav, a, -0.06); return `вы не пошли к ${dat(p)}`;
  } },
  twoLike: { on: ['court'], make(S, a, g, T) {
    const liked = (T.who || []).map(id => S._a.get(id)).filter(o => o && !o.spouse && (o.trust[a.id] || 0) > 0.15);
    if (liked.length < 2) return null;
    const [p, q] = liked;
    return { who: p.id, w2: q.id, title: `И ${p.name}, и ${q.name} ждут вас в гости`, def: 'a',
      why: [`${p.name}, ${yrsOld(p)}; ${q.name}, ${yrsOld(q)}`, 'обеим сразу не угодить'],
      opts: [['a', `Пойти к ${dat(p)}`, `${q.name} обидится.`], ['b', `Пойти к ${dat(q)}`, `${p.name} обидится.`]] };
  }, run(S, a, g, T, x, opt) {
    const [y, n] = opt === 'a' ? [S._a.get(x.who), S._a.get(x.w2)] : [S._a.get(x.w2), S._a.get(x.who)];
    if (y) bump(y, a, 0.15); if (n) { bump(n, a, -0.12); T.who = (T.who || []).filter(id => id !== n.id); }
    return y ? `вы выбрали ${acc(y)}` : 'выбирать уже не из кого';
  } },
  /* ---- helping a neighbour ---- */
  thanks: { on: ['help'], make(S, a, g, T) {
    const o = S._a.get(T.who); if (!o || T.days < 25 || (o.trust[a.id] || 0) < 0.2) return null;
    const child = g.members.map(id => S._a.get(id)).find(c => c && (c.father === o.id || c.mother === o.id) && !c.spouse && c.sex !== a.sex && c.age >= 16 && Math.abs(c.age - a.age) <= 14 && !kin(c, a));
    const opts = [['a', 'Взять зерном', 'Полторы меры в запас.'], ['b', 'Ничего не нужно', 'Добрая слава дороже зерна.']];
    if (child && !a.spouse) opts.push(['c', `Просить руки ${gnC(child)}`, `${child.name}, ${yrsOld(child)}. Решит ${sexW0(child, 'он сам', 'она сама')}.`]);
    return { who: o.id, kid: child && !a.spouse ? child.id : undefined, title: `${o.name} хочет отблагодарить вас`, def: 'b', why: [`вы помогали ${dat(o)} ${T.days} ${pl(T.days, 'день', 'дня', 'дней')}`], opts };
  }, run(S, a, g, T, x, opt) {
    const o = S._a.get(x.who); if (!o) return 'благодарить уже некому';
    if (opt === 'a') { const v = Math.min(1.5, Math.max(0.5, o.wealth * 0.3)); o.wealth -= v; a.wealth += v; return `${o.name} отблагодарил${fem(o, '', 'а')} вас зерном`; }
    if (opt === 'c') {
      const c = S._a.get(x.kid); if (!c || c.spouse || a.spouse) return 'просить уже поздно';
      const f = a.sex === 'f' ? a : c, m = a.sex === 'f' ? c : a; bump(c, a, 0.15);
      if (courtAnswer(S, f, m).ok) { marry(S, f, m); return `${c.name} ${fem(c, 'согласился', 'согласилась')}: свадьба`; }
      bump(c, a, -0.05); return `${c.name} вам ${fem(c, 'отказал', 'отказала')}`;
    }
    a.rep = Math.min(1, (a.rep || 0) + 0.05); bump(o, a, 0.1); return `вы ничего не взяли с ${gnC(o)}, о вас добрая молва`;
  } },
  leaderGrumble: { on: ['help', 'hunt'], make(S, a, g, T) {
    const L = S._a.get(g.leader); if (!L || L === a || T.days < 30 || (L.trust[a.id] || 0) > 0.05) return null;
    return { who: L.id, title: `${homeHead(a, L, 'староста')} ${fem(L, 'недоволен', 'недовольна')} вами`, def: 'b',
      why: [T.k === 'hunt' ? 'вы промышляете для себя, а не на общину' : 'вы работаете на чужой двор, а не на общину', trustLine(a, L)],
      opts: [['a', 'Вернуться на общину', 'Староста смягчится. Ваше дело на этот сезон кончено.'], ['b', 'Стоять на своём', 'Сезон ваш, но староста запомнит.']] };
  }, run(S, a, g, T, x, opt) {
    const L = S._a.get(x.who); if (!L) return '';
    if (opt === 'a') { bump(L, a, 0.08); T.k = 'serve'; a.htask = 'serve'; heroTaskJob(S, g); return `по слову ${gnC(L)} вы вернулись на общую работу`; }
    bump(L, a, -0.1); return `вы не послушали старосту ${acc(L)}`;
  } },
  /* ---- working for the village ---- */
  dispute: { on: ['serve', 'canvass', 'rule', 'elder'], cool: 720, make(S, a, g, T) {
    const ms = caseAdults(S, g, a).filter(m => m.id !== g.leader); if (ms.length < 3) return null;
    let best = null, bv = 9;
    for (let i = 0; i < 6; i++) { const p = pickOne(S, ms), q = pickOne(S, ms); if (!p || !q || p === q || kin(p, q)) continue; const v = (p.trust[q.id] || 0) + (q.trust[p.id] || 0); if (v < bv) { bv = v; best = [p, q]; } }
    if (!best) return null;
    const [p, q] = best, Q = quarrelsNow(S, g), what = Q[Math.floor(rnd(S) * Q.length)], judgeW = g.leader === a.id || T.k === 'elder';
    const home = [p, q].find(m => homeWord(a, m)), then = (w, l) => (home === w ? `Дома будет мир. А ${l.name} скажет всем, что своих вы не судите.` : home === l ? `Деревня такое помнит долго. ${l.name} тоже.` : `${w.name} станет вам другом, ${l.name} обидится.`);
    return { who: p.id, w2: q.id, quarrel: what.t, title: `${p.name} и ${q.name} спорят ${what.t}`, def: 'c',
      why: [g.leader === a.id ? 'спорщики пришли к вам на суд' : T.k === 'elder' ? 'спорщики пришли к старейшинам' : (w => w[0].toLowerCase() + w.slice(1))(headWord(a, S._a.get(g.leader))) + ' велит вам рассудить', ...what.say(p, q), trustLine(a, p), trustLine(a, q)],
      opts: [['a', judgeW ? `Рассудить в пользу ${gnC(p)}` : `Встать за ${acc(p)}`, then(p, q)], ['b', judgeW ? `Рассудить в пользу ${gnC(q)}` : `Встать за ${acc(q)}`, then(q, p)],
        ['c', 'Помирить', `${ucFirst(plainOdds(Math.min(0.85, 0.35 + 0.3 * (a.rep || 0) + 0.03 * a.status)))}. Если помирите, вас зауважает вся деревня. Если нет, оба будут недовольны.`]] };
  }, run(S, a, g, T, x, opt) {
    const p = S._a.get(x.who), q = S._a.get(x.w2); S.hero.quarrel = x.quarrel; if (!p || !q) return 'спор кончился сам';
    if (opt === 'a' || opt === 'b') { const [w, l] = opt === 'a' ? [p, q] : [q, p]; bump(w, a, 0.2); bump(l, a, -0.2);
      if (homeWord(a, l)) { a.rep = Math.min(1, (a.rep || 0) + 0.05); return `вы рассудили против своих: прав${fem(w, '', 'а')} ${w.name}. Деревня это запомнит`; }
      if (homeWord(a, w)) a.rep = Math.max(-1, (a.rep || 0) - 0.04);
      bond(S, l, a, 'rival', `${a.name} рассудил${fem(a, '', 'а')} не в мою пользу`, 0.4); return `вы рассудили в пользу ${gnC(w)}, ${l.name} обижен${fem(l, '', 'а')}`; }
    if (rnd(S) < Math.min(0.85, 0.35 + 0.3 * (a.rep || 0) + 0.03 * a.status)) { bump(p, q, 0.12); bump(q, p, 0.12); bump(p, a, 0.08); bump(q, a, 0.08); a.rep = Math.min(1, (a.rep || 0) + 0.03); a.status += 0.5; return `вы помирили ${acc(p)} и ${acc(q)}`; }
    bump(p, a, -0.05); bump(q, a, -0.05); return `${p.name} и ${q.name} так и не помирились, и оба недовольны вами`;
  } },
  foreman: { on: ['serve'], make(S, a, g, T) {
    const L = S._a.get(g.leader), w = siteWordOf(g); if (!L || L === a || !w || g.site.kind === 'field' || g.site.kind === 'clear') return null;
    return { who: L.id, title: `${headWord(a, L)} поручает вам стройку: ${w}`, def: 'a', why: [homeWord(a, L) ? 'в деревне скажут: своих проталкивает. Докажите, что не зря' : `${L.name} доверяет вам дело`, energyWord(a)],
      opts: [['a', 'Взяться', 'Вес в деревне вырастет, но спрос с вас — за всех.'], ['b', 'Отказаться', homeWord(a, L) ? 'Меньше хлопот. А дома придётся объяснять почему.' : 'Меньше хлопот, староста будет недоволен.']] };
  }, run(S, a, g, T, x, opt) {
    const L = S._a.get(x.who);
    if (opt === 'a') { a.status += 2; if (L) bump(L, a, 0.1); a.energy = Math.max(0.1, a.energy - 0.05); a.job = 'build'; return 'вы были старшим на стройке'; }
    if (L) bump(L, a, -0.05); return 'вы отказались быть старшим';
  } },
  errand: { on: ['serve'], make(S, a, g, T) {
    const o = neighbourVillage(S, g, 500), L = S._a.get(g.leader); if (!o || !L || L === a) return null;
    const own = ownAmong(S, a, o.members, 1)[0]; // his own people live there: it is not a strange village
    return { g2: o.id, who: L.id, title: `${headWord(a, L)} посылает вас в соседнюю деревню «${o.name}»`, def: 'a', why: ['нужно передать весть и узнать, хватает ли у них хлеба и воды', ...(own ? [`там живёт ${own.p.name}, ${own.w}`] : []), `между деревнями ${hostOf(S, g, o) > 0.2 ? hostWord(hostOf(S, g, o)) : 'мир'}`],
      opts: [['a', 'Сходить', `${own ? `Повидаетесь с ${nameCase(own.p, 'instrumental')}` : 'Новые знакомые в чужой деревне'}${homeWord(a, L) ? '. И дома вами довольны' : ', староста доволен'}.`], ['b', 'Послать другого', homeWord(a, L) ? `${L.name} поморщится. Вечером, дома.` : 'Староста поморщится.']] };
  }, run(S, a, g, T, x, opt) {
    const o = S._g.get(x.g2), L = S._a.get(x.who);
    if (opt === 'b' || !o) { if (L) bump(L, a, -0.05); return 'вы не пошли в соседнюю деревню'; }
    if (L) bump(L, a, 0.08); a.status += 0.5;
    const ms = o.members.map(id => S._a.get(id)).filter(m => m && m.age >= 16);
    for (const m of ms) if (rnd(S) < 0.4) { bump(m, a, 0.06); bump(a, m, 0.04); }
    const L2 = S._a.get(o.leader); if (L2) bump(L2, a, 0.1);
    const own = ownAmong(S, a, o.members, 1)[0]; if (own) { bump(own.p, a, 0.08); bump(a, own.p, 0.05); return `вы побывали в деревне «${o.name}» и повидались с ${nameCase(own.p, 'instrumental')}`; }
    return `вы побывали в деревне «${o.name}» и завели там знакомых`;
  } },
  /* ---- the hero's place (m84): a chief, a retainer, a master ---- */
  hungryVillage: { on: ['rule', 'build', 'peace', 'retinue', 'raid'], make(S, a, g, T) {
    if (g.leader !== a.id || g.treasury < g.members.length * 2) return null;
    const o = S.groups.filter(o => o !== g && o.home && !o.dead && o.treasury < o.members.length * 0.8 && S._a.get(o.leader) && hostOf(S, g, o) < 0.9 && Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y) < 460)[0];
    if (!o) return null;
    const give = Math.round(Math.min(5, g.treasury * 0.15) * 10) / 10, LO = S._a.get(o.leader);
    return { g2: o.id, who: LO.id, give, title: `«${o.name}» голодает и просит хлеба`, def: 'b', why: [`у них в амбаре ${fmtM(Math.round(Math.max(0, o.treasury)))} на ${o.members.length} едоков`, `у вас — ${fmtM(g.treasury)}`, `между деревнями ${hostOf(S, g, o) > 0.2 ? hostWord(hostOf(S, g, o)) : 'мир'}`],
      opts: [['a', `Дать ${fmtM(give)} из общего амбара`, 'Вражда остынет, их вождь запомнит добро. Своим достанется меньше.'], ['b', 'Отказать', 'Свой хлеб — своим. Они запомнят и это.']] };
  }, run(S, a, g, T, x, opt) {
    const o = S._g.get(x.g2), LO = S._a.get(x.who); if (!o || o.dead) return '';
    if (opt === 'a') { const v = Math.min(x.give, g.treasury * 0.3); g.treasury -= v; o.treasury += v; const k = key(g.id, o.id); if (S.hostility[k]) S.hostility[k] *= 0.6; if (LO) { bump(LO, a, 0.25); bond(S, LO, a, 'debt', `${a.name} ${fem(a, 'прислал', 'прислала')} хлеба в голод`, 0.6); } a.rep = Math.min(1, (a.rep || 0) + 0.04); return `вы послали хлеба голодной «${o.name}»`; }
    hostAdd(S, g, o, 0.05); if (LO) bump(LO, a, -0.1); return `вы отказали «${o.name}» в хлебе`;
  } },
  shareGrumble: { on: ['rule', 'build', 'peace', 'retinue', 'raid'], make(S, a, g, T) {
    if (g.leader !== a.id || g.take < 0.14) return null;
    const o = caseAdults(S, g, a).filter(m => m.age >= 40 && m.patron !== a.id).sort((p, q) => q.status - p.status)[0]; if (!o) return null;
    return { who: o.id, title: `${o.name} говорит за всех: вождь берёт слишком много`, def: 'b', why: [`вы берёте себе ${shareWord(g.take)} общего хлеба`, `недовольных в деревне ${unhappy(S, g)}`, trustLine(a, o)],
      opts: [['a', 'Убавить свою долю', 'Деревня успокоится, ваш запас будет расти медленнее.'], ['b', 'Стоять на своём', `${o.name} станет вам недругом, недовольные запомнят.`]] };
  }, run(S, a, g, T, x, opt) {
    const o = S._a.get(x.who); if (!o) return '';
    if (opt === 'a') { S.hero.share = 'low'; for (const id of g.members) { const m = S._a.get(id); if (m && m !== a) { bump(m, a, 0.03); m.res = Math.max(0, m.res - 0.05); } } return 'вы убавили свою долю в общем хлебе'; }
    bump(o, a, -0.15); bond(S, o, a, 'rival', `${fem(a, 'не захотел', 'не захотела')} делиться общим хлебом`, 0.4); return `вы не уступили ${dat(o)}`;
  } },
  thief: { on: ['rule', 'build', 'peace', 'retinue', 'raid', 'elder'], make(S, a, g, T) {
    if (g.leader !== a.id && T.k !== 'elder') return null;
    const o = pickOne(S, caseAdults(S, g, a).filter(m => m.wealth < 1 && !kin(m, a) && m.patron !== a.id)); if (!o) return null;
    return { who: o.id, title: `${o.name} ${fem(o, 'пойман', 'поймана')} на краже из общего амбара`, def: 'a', why: [`${fem(o, 'унёс', 'унесла')} меру зерна`, `у ${gnC(o)} пустой сусек`, trustLine(a, o)],
      opts: [['a', 'Вернуть вдвое', `Так велит обычай. ${o.name} затаит обиду.`], ['b', g.leader === a.id ? 'Изгнать' : 'Просить вождя изгнать', 'Другим неповадно будет. Родня не простит.'], ['c', 'Простить', 'Голод не тётка. Но иные решат, что воровать можно.']] };
  }, run(S, a, g, T, x, opt) {
    const o = S._a.get(x.who); if (!o || o.group !== g.id) return '';
    if (opt === 'a') { o.wealth -= 2; g.treasury += 2; bump(o, a, -0.1); a.rep = Math.min(1, (a.rep || 0) + 0.01); return `${o.name} ${fem(o, 'вернул', 'вернула')} украденное вдвое`; }
    if (opt === 'b') { const L = S._a.get(g.leader); if (L) exileBad(S, g, L, o); return `${o.name} ${fem(o, 'изгнан', 'изгнана')} за кражу`; }
    bond(S, o, a, 'debt', `${a.name} ${fem(a, 'простил', 'простила')} мне кражу`, 0.5); a.rep = Math.max(-1, (a.rep || 0) - 0.01); return `вы простили ${acc(o)}`;
  } },
  offering: { on: ['rule', 'build', 'peace', 'retinue', 'raid'], make(S, a, g, T) {
    if (g.leader !== a.id || !g.faith || g.treasury < 4) return null;
    const pr = caseAdults(S, g, a).find(m => m.job === 'pray'); if (!pr) return null;
    return { who: pr.id, title: `${pr.name} требует жертвы богам`, def: 'a', why: ['чтобы год был урожайным', `в амбаре ${fmtM(Math.round(g.treasury))}`, trustLine(a, pr)],
      opts: [['a', 'Принести жертву: 2 меры', 'Боги довольны, жрец за вас, деревня крепче держится вместе.'], ['b', 'Отказать', `${pr.name} станет говорить против вас.`]] };
  }, run(S, a, g, T, x, opt) {
    const pr = S._a.get(x.who); if (!pr) return '';
    if (opt === 'a') { g.treasury -= 2; g.legit = Math.min(1, (g.legit || 0) + 0.06); bump(pr, a, 0.15); return 'вы принесли жертву богам'; }
    bump(pr, a, -0.2); bond(S, pr, a, 'rival', 'не дал жертвы богам', 0.4); g.legit = Math.max(0.1, (g.legit || 0) - 0.03); return `вы отказали ${dat(pr)} в жертве`;
  } },
  collect: { on: ['guard'], make(S, a, g, T) {
    const L = S._a.get(g.leader); if (!L || L === a) return null;
    const o = caseAdults(S, g, a).filter(m => m !== L && m.wealth > 3 && (m.trust[L.id] || 0) < 0 && !kin(m, a)).sort((p, q) => q.wealth - p.wealth)[0]; if (!o) return null;
    return { who: o.id, w2: L.id, title: `${homeWord(a, L) ? homeHead(a, L, 'вождь') : L.name} велит взыскать долг с ${gnC(o)}`, def: 'a', why: [`${o.name} не отдаёт общине полторы меры`, trustLine(a, o)],
      opts: [['a', 'Взыскать силой', `Вождь будет доволен. ${o.name} станет вам врагом.`], ['b', 'Уговорить миром', 'Может, отдаст половину. Может, ничего.'], ['c', 'Отказаться', 'Вождь запомнит.']] };
  }, run(S, a, g, T, x, opt) {
    const o = S._a.get(x.who), L = S._a.get(x.w2); if (!o || !L) return '';
    if (opt === 'a') { const v = Math.min(1.5, Math.max(0, o.wealth)); o.wealth -= v; g.treasury += v; bump(L, a, 0.1); bond(S, o, a, 'enemy', `${fem(a, 'отнял', 'отняла')} у меня зерно силой`, 0.5); return `вы взыскали с ${gnC(o)} долг силой`; }
    if (opt === 'b') { if (rnd(S) < 0.5 + 0.3 * (o.trust[a.id] || 0)) { o.wealth -= 0.75; g.treasury += 0.75; bump(L, a, 0.04); return `${o.name} ${fem(o, 'отдал', 'отдала')} половину миром`; } bump(L, a, -0.03); return `${o.name} не ${fem(o, 'отдал', 'отдала')} ничего`; }
    bump(L, a, -0.12); return `вы отказались взыскивать долг для ${gnC(L)}`;
  } },
  order: { on: ['trade', 'teach'], make(S, a, g, T) {
    const o = neighbourVillage(S, g, 500); if (!o) return null;
    const pay = Math.round((1.5 + 2 * a.skill) * 10) / 10;
    return { g2: o.id, pay, title: `Заказ из «${o.name}»`, def: 'a', why: [`там нужен ${TITLE[a.master] || 'мастер'}`, `платят ${fmtM(pay)}`, energyWord(a)],
      opts: [['a', 'Взять заказ', 'Зерно ваше, и о вас узнают в чужой деревне. Неделя уйдёт на дорогу.'], ['b', 'Отказаться', 'Своих заказов хватает.']] };
  }, run(S, a, g, T, x, opt) {
    const o = S._g.get(x.g2); if (!o || opt === 'b') return 'вы отказались от чужого заказа';
    a.wealth += x.pay; T.got = (T.got || 0) + x.pay; a.energy = Math.max(0.1, a.energy - 0.05);
    for (const m of o.members.map(id => S._a.get(id))) if (m && rnd(S) < 0.3) bump(m, a, 0.05);
    return `вы выполнили заказ «${o.name}» за ${fmtM(x.pay)}`;
  } },
  /* ---- any season ---- */
  sickKin: { on: 'any', make(S, a, g, T) {
    const o = g.members.map(id => S._a.get(id)).find(m => m && m !== a && kin(m, a) && m.energy < 0.45) || (a.spouse && S._a.get(a.spouse) && S._a.get(a.spouse).energy < 0.45 ? S._a.get(a.spouse) : null);
    if (!o) return null;
    return { who: o.id, title: `${o.name} ${fem(o, 'занемог', 'занемогла')}`, def: 'b', why: [`${o.name} еле встаёт`, 'дело стоит'],
      opts: [['a', `Сидеть с ${ins(o)}`, `${fem(o, 'Ему', 'Ей')} полегчает, а ваше дело на две недели встанет.`], ['b', 'Работать дальше', 'Дело не ждёт. Выкарабкается — или нет.']] };
  }, run(S, a, g, T, x, opt) {
    const o = S._a.get(x.who); if (!o) return 'поздно';
    if (opt === 'a') { o.energy = Math.min(1, o.energy + 0.18); bump(o, a, 0.12); T.days = Math.max(0, T.days - 14); if (T.k === 'roof') S.hero.logs = Math.max(0, (S.hero.logs || 0) - 0.8); return `вы выхаживали ${acc(o)}`; }
    return `вы работали, пока ${o.name} ${fem(o, 'болел', 'болела')}`;
  } },
  hungry: { on: 'any', make(S, a, g, T) {
    if (a.wealth < 2.5) return null;
    const o = pickOne(S, caseAdults(S, g, a).filter(m => m.wealth < 0.2 && !kin(m, a))); if (!o) return null;
    return { who: o.id, title: `${o.name} просит хлеба`, def: 'b', why: [`у ${gnC(o)} кончилось зерно`, `ваш запас — ${fmtM(a.wealth)}`, trustLine(a, o)],
      opts: [['a', 'Дать меру', `${o.name} не забудет.`], ['b', 'Отказать', 'Себе дороже: своих кормить.']] };
  }, run(S, a, g, T, x, opt) {
    const o = S._a.get(x.who); if (!o) return '';
    if (opt === 'a') { a.wealth -= 1; o.wealth += 1; bond(S, o, a, 'debt', `${a.name} дал${fem(a, '', 'а')} хлеба в нужде`, 0.6); a.rep = Math.min(1, (a.rep || 0) + 0.03); return `вы дали хлеба ${dat(o)}`; }
    bump(o, a, -0.08); return `вы отказали ${dat(o)} в хлебе`;
  } }
};
const sexW0 = (a, m, f) => (a.sex === 'f' ? f : m);

// a case during the season: drawn from what can happen to this hero now
function seasonCase(S, a, g, T) {
  if (askOpen(S, 'case') || askOpen(S, 'season') || (T.cases || 0) >= CASE_MAX || S.tick - (T.caseT ?? T.t) < CASE_GAP || rnd(S) > CASE_P) return;
  const can = [];
  const seen = S.hero.caseT || (S.hero.caseT = {});
  for (const [c, C] of Object.entries(CASES)) if ((C.on === 'any' || C.on.includes(T.k)) && !(seen[c] !== undefined && S.tick - seen[c] < (C.cool || CASE_COOL))) can.push(c);
  // try them in a random order; the first that fits the village as it is now
  for (let i = can.length - 1; i > 0; i--) { const j = Math.floor(rnd(S) * (i + 1)); [can[i], can[j]] = [can[j], can[i]]; }
  for (const c of can) {
    const q = CASES[c].make(S, a, g, T); if (!q) continue;
    if (q.urgent && S.tick - (S.hero.stopT ?? -1e9) < STOP_GAP) continue; // time has just stopped for him: chance does not stop it again so soon
    // КМ8: the same neighbour with the same request is no news: let someone else, or something else, come
    const whoK = q.who != null ? c + ':' + q.who : q.g2 != null ? c + ':g' + q.g2 : null, same = S.hero.caseWho || (S.hero.caseWho = {});
    if (whoK && same[whoK] !== undefined && S.tick - same[whoK] < CASE_SAME) continue;
    if (whoK) { same[whoK] = S.tick; for (const k in same) if (S.tick - same[k] >= CASE_SAME) delete same[k]; }
    T.cases = (T.cases || 0) + 1; T.caseT = S.tick; seen[c] = S.tick;
    ask(S, 'case', Object.assign(q, { c }));
    return;
  }
  T.caseT = S.tick; // nothing fits: wait another gap
}
function caseResolve(S, a, x, opt, said) {
  if (x.c === 'winterStay') return answerWinter(S, a, x, opt, said);
  const T = S.hero.task, g = a.group && S._g.get(a.group), C = CASES[x.c];
  if (!T || !g || !C) return said('Поздно: сезон уже другой', false);
  const line = C.run(S, a, g, T, x, opt);
  if (line) caseNote(T, line);
  return said(line ? line[0].toUpperCase() + line.slice(1) : '');
}
