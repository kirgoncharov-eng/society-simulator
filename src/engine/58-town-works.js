/* ---------- «Строю сам», the chief: bread, cloth, smoke and a common table (docs/HERO.md, «Строю сам») ---------- */
// Four works the world lacked, each a missing link between what the village already has and what it lacks.
// - The drying barn (овин): sheaves are dried over a fire before they are threshed. More grain out of the same field, a
//   dry store in the wet year of «Голодная зима» — and the barn that burned more often than any other house in the
//   village. Folk belief gave it a master of its own, the ovinnik, who was fed so that he would mind the fire.
// - The weaving house: wool lay in sacks, for cloth is made only between other works. Here the women weave in the dark
//   months; cloth warms the winter, is worn in the village's own colour, and buys peace better than words.
// - The smokehouse: fish and meat go bad in a month without salt. Smoke needs none.
// - The long house: one roof for all. Who has an empty chest eats here in winter; whom the chief seats beside himself,
//   the whole village sees — and a village proud of its honour sees who was not seated.
// All of it is real stock moved from one heap to another; nothing goes on without a hero who has built it.
const BARN_MORE = 0.08, BARN_FIRE = 0.045, BARN_CALM = 0.01, BARN_KEEP = 0.07;
const LOOM_GIFT = 3, HALL_EACH = 0.5, SMOKE_FROM = 0.75;
const COLOR_IN = { ochre: 'охряное', blue: 'синее', green: 'зелёное', white: 'белое', red: 'красное', black: 'чёрное' };
const PATTERN_IN = { stripes: 'полосами', circles: 'кругами', zigzag: 'зигзагом', cross: 'крестом', dots: 'точками' };
const worksAt = (g, k) => g && g.builds ? g.builds.find(b => b.kind === k && b.state !== 'ruin' && b.state !== 'burned' && b.state !== 'building' && !b.closed) : null;
const townWeavers = (S, g) => g.members.map(id => S._a.get(id)).filter(m => m && m.sex === 'f' && m.age >= 14 && m.age < 65);
const townFolk = (S, a, g) => g.members.map(id => S._a.get(id)).filter(m => raiseFree(S, a, m));
const townSay = (S, k, L) => L[Math.floor(dramaRoll(S, k) * L.length)];
const townPriest = (S, g) => g.members.map(id => S._a.get(id)).find(m => m && m.job === 'pray') || null;
const townTell = (S, a, g, b, t, you, youWhy) => heroLife(S, 'built', t, { who: [a.id], gs: [g.id], x: b.x, y: b.y, you, youWhy });

/* --- the drying barn --- */
commonAdd('drybarn', {
  K: { fp: [9, 7], wood: 6, need: 24, life: 18, word: 'овин', place: ['edge'] }, sect: 'bread', rest: 90, deeds: ['bowl'],
  nom: 'овин', acc: 'овин', gen: 'овина', done: 'овин готов', good: 'Хлеб больше не гниёт под дождём',
  give: 'Снопы сушат над огнём: зерна выходит больше, и дождливая осень уже не так страшна. Но огонь есть огонь.',
  no: (S, a, g) => (g.fields || []).length < 2 ? 'полей мало: сушить нечего' : '',
  ask: (S, a, g) => (S.weather && (S.weather.kind === 'rain' || S.weather.kind === 'storm') && seasonOf(S.tick, S.climate) === 3 ? [0.65, 'снопы мокнут под дождём'] : (g.fields || []).length >= 4 ? [0.3, 'снопы каждую осень мокнут'] : null),
  look(S, a, g, p, C) {
    const f = Math.min(1e9, ...(g.fields || []).map(q => dist(q, p))), h = Math.min(1e9, ...C.homes.map(q => dist(q, p)));
    C.say(f < 60, 'снопы возить близко', 'снопы возить издалека'); C.say(h > 24, 'от изб далеко: огонь не страшен', 'избы рядом: загорится овин — достанется и им'); if (h <= 24) C.near(24);
  },
  line: (S, g, b) => `${b.saved > 0.5 ? `С тех пор сберёг ${fmtM(Math.round(b.saved))} зерна. ` : 'Первого урожая ещё не видел. '}${(b.fed || 0) > S.tick ? 'У печи стоит миска: за огнём есть кому смотреть.' : 'Ночью у печи никого нет.'}`,
  acts(S, a, g, b, no, wait) {
    const P = townPriest(S, g), f = faithOf(S, g.faith), cross = P && P !== a && f && faithZealous(f);
    return [{ act: 'bowl', label: 'Оставить миску овиннику', sub: cross ? `Мера каши. ${P.name} скажет, что это не ваш бог` : 'Мера каши. Кто носит миску, тот и на огонь взглянет', no: no || ((b.fed || 0) > S.tick + 60 ? 'он ещё сыт' : wait || (g.treasury < 2 ? 'каши не из чего варить' : '')) }];
  },
  use(S, a, g, b) {
    const P = townPriest(S, g), f = faithOf(S, g.faith), cross = P && P !== a && f && faithZealous(f); g.treasury -= 1; b.fed = S.tick + 240; if (cross) { bump(P, a, -0.08); P.res = Math.min(1, (P.res || 0) + 0.04); }
    return { said: `${townSay(S, 'ovin:bowl', ['Утром миска пустая. Кот тоже довольный.', 'Старики одобрили. Теперь к печи ходят каждый вечер: проверить миску. И огонь заодно.', 'Миску поставили в тёмный угол. Из угла сказали «спасибо». Или показалось.'])}${cross ? ` ${P.name} плюёт через порог.` : ''}` };
  },
  visit: { k: 'barn', n: 2, who: (S, g, m) => m.sex === 'm' && m.age >= 18, when: s => s === 3, at: 40, long: 90 },
  // each day what the fields gave goes through the barn
  day(S, a, g, b) {
    const now = g.grainM || 0, was = b.seen || 0, d = now >= was ? now - was : now; b.seen = now;
    if (d <= 0 || g.thin || seasonOf(S.tick, S.climate) !== 3) return; const x = d * BARN_MORE; g.treasury += x; g.grain = (g.grain || 0) + x; b.saved = (b.saved || 0) + x;
  },
  month(S, a, g, b) {
    if (seasonOf(S.tick, S.climate) !== 3 || dramaRoll(S, `ovin:${b.id}`) >= ((b.fed || 0) > S.tick ? BARN_CALM : BARN_FIRE)) return;
    const lost = g.thin ? 0 : Math.min(g.treasury * 0.06, 12); g.treasury -= lost; g.grain = Math.min(g.grain || 0, g.treasury);
    const near = livingHouses(g).filter(h => dist(h, b) < 20 && h.owner && S._a.has(h.owner)).map(h => S._a.get(h.owner)); for (const m of near) { m.wealth = Math.max(0, m.wealth - 1); if (m !== a) bump(m, a, -0.12); }
    b.state = 'ruin'; b.burned = S.tick; refreshBuildViews(g);
    const ev = log(S, 'tech', `В «${g.name}» ночью сгорел овин`, b.x, b.y, g.hue, { gs: [g.id], why: sent([lost >= 1 ? `в огне пропало ${measN(Math.round(lost))} зерна` : 'зерно успели вынести', near.length ? `искры попали на двор ${near.map(m => nameCase(m, 'genitive')).join(', ')}` : 'избы не задело']) });
    townTell(S, a, g, b, ev.text || 'Овин сгорел', 'Ночью сгорел овин', near.length ? `${near.map(m => m.name).join(', ')} помнит, кто выбирал место.` : 'Стоял на отшибе, избы целы. Уголь ещё тёплый.');
  },
  log: (S, L, g) => [`«${g.name}» ставит овин`, 'Снопы сушат над огнём и только потом молотят: так зерна выходит больше.'],
  vote(S, g, m, add) { add(m.job === 'farm' ? 0.35 : 0.12, 'хлеб не сгниёт'); }
});
// 58-hungry: what lay dried is not what lay in the wet pits
const barnKeep = g => (worksAt(g, 'drybarn') ? BARN_KEEP : 0);

/* --- the weaving house --- */
function loomAim(S, g) { // whom a gift of cloth would soften: the angriest neighbour one is not fighting
  return S.groups.filter(o => o !== g && o.home && !o.dead && S._a.has(o.leader) && dist(o.home, g.home) < 460 && (S.hostility[key(g.id, o.id)] || 0) > 0.12 && !S.wars.some(w => (w.att === o.id && w.def === g.id) || (w.att === g.id && w.def === o.id))).sort((p, q) => (S.hostility[key(g.id, q.id)] || 0) - (S.hostility[key(g.id, p.id)] || 0) || p.id - q.id)[0] || null;
}
const loomDress = g => Math.max(2, Math.round(g.members.length * 0.35));
commonAdd('loom', {
  K: { fp: [10, 7], wood: 7, need: 26, word: 'ткацкая изба', phases: BUILD_KINDS.workshop.phases, repair: BUILD_KINDS.workshop.repair }, sect: 'bread', rest: 150, deeds: ['dress', 'cloth'],
  nom: 'ткацкая изба', acc: 'ткацкую избу', gen: 'ткацкой избы', done: 'ткацкая изба готова', good: 'Зимой здесь стучат станы и поют',
  give: 'Зимой женщины ткут здесь вместе. Из шерсти выходит ткань: в ней теплее, её меняют на торгу, ею мирятся.',
  no: (S, a, g) => !(g.goats >= 1) && !(animalCount(g, 'sheep') >= 1) && (g.wool || 0) < 1 ? 'шерсти нет: ни овец, ни коз' : '',
  ask: (S, a, g) => (g.wool || 0) >= 2 ? [0.4 + Math.min(0.2, g.wool * 0.02), 'шерсть лежит, а ткать негде'] : null,
  look(S, a, g, p, C) { C.say(C.d < 46, 'идти близко даже в метель', 'по темноте сюда далеко'); },
  line(S, g, b) { const w = Math.floor(g.wool || 0), c = Math.floor(g.cloth || 0); return `Полотна в сундуке ${measN(c)}. ${w >= 1 ? `Шерсти ещё на ${measN(w * 2)}.` : 'Шерсть кончилась: ждут стрижки.'}`; },
  acts(S, a, g, b, no, wait) {
    const n = loomDress(g), c = cultOf(S, g), T = loomAim(S, g), few = v => (g.cloth || 0) < v ? `полотна мало: ${measN(Math.floor(g.cloth || 0))} из ${v}` : '';
    const out = [{ act: 'dress', label: `Одеть деревню в ${COLOR_IN[c.color]}`, sub: `${measN(n)} полотна. Узор ${PATTERN_IN[c.pattern]}, как носили деды`, no: no || ((b.dress || -1e9) + 720 > S.tick ? 'плащи ещё новые' : wait || few(n)) }];
    if (T) out.push({ act: 'cloth', to: T.id, label: `Послать полотно в «${T.name}»`, sub: `${measN(LOOM_GIFT)} лучшей ткани. ${S._a.get(T.leader).name} на вас зол${fem(S._a.get(T.leader), '', 'а')}`, no: no || wait || few(LOOM_GIFT) });
    return out;
  },
  use(S, a, g, b, o) {
    if (o.act === 'dress') {
      const c = cultOf(S, g), F = townFolk(S, a, g), alien = F.filter(m => m.home0 && m.home0.g !== g.id); g.cloth -= loomDress(g); b.dress = S.tick; b.show = S.tick + 1;
      for (const m of F) { bump(m, a, alien.includes(m) ? 0.12 : m.wealth < 2 ? 0.1 : 0.05); m.res = Math.max(0, (m.res || 0) - 0.05); }
      const ev = log(S, 'case', `«${g.name}» вся в новых плащах: ${COLOR_IN[c.color]}, узор ${PATTERN_IN[c.pattern]}`, b.x, b.y, g.hue, { who: [a.id], gs: [g.id], why: sent([`полотно соткали свои`, alien.length ? `пришлые получили такие же: ${alien.slice(0, 3).map(m => m.name).join(', ')}` : '']) }); bio(S, a, 'gift', 'Одевает всю деревню в её цвет', ev.id);
      return { said: alien.length ? `${alien[0].name} ${fem(alien[0], 'надел', 'надела')} плащ молча и до вечера не ${fem(alien[0], 'снял', 'сняла')}. Теперь не отличишь, кто здесь родился.` : 'Издали деревня теперь одного цвета. Вблизи все хвастаются, у кого узор ровнее.' };
    }
    const T = S._g.get(o.to), L = S._a.get(T.leader), K = key(g.id, T.id), h = S.hostility[K] || 0, kin = g.cult && T.cult && g.cult.color === T.cult.color && g.cult.pattern === T.cult.pattern; g.cloth -= LOOM_GIFT;
    if (!kin && h > 0.45 && L.ambition > 0.5 && dramaRoll(S, `cloth:${T.id}`) < 0.4) { S.hostility[K] = Math.min(1.5, h + 0.03); return { tone: 0, x: b.x, y: b.y, said: `Полотно вернули. Разрезанным. ${L.name} ${fem(L, 'велел', 'велела')} передать, что тряпья у них и своего хватает.` }; }
    T.cloth = (T.cloth || 0) + LOOM_GIFT; S.hostility[K] = Math.max(0, h - (kin ? 0.28 : 0.18)); bump(L, a, 0.15);
    const ev = log(S, 'case', `«${g.name}» посылает в «${T.name}» тканое полотно`, T.home.x, T.home.y, g.hue, { who: [a.id, L.id], gs: [g.id, T.id], why: kin ? 'Узор у двух деревень один: когда-то это была одна родня.' : 'Подарок к миру.' }); bio(S, a, 'deal', `Посылает полотно в «${T.name}»`, ev.id);
    return { said: kin ? `${L.name} ${fem(L, 'провёл', 'провела')} пальцем по узору: такой же ткала ${fem(L, 'его', 'её')} бабка. С такими не воюют.` : `${L.name} ${fem(L, 'пощупал', 'пощупала')} край и ${fem(L, 'спросил', 'спросила')}, чья работа. Злости стало меньше.` };
  },
  month(S, a, g, b) {
    if (g.thin) return; const s = seasonOf(S.tick, S.climate), W = townWeavers(S, g).length; if (!W || (g.wool || 0) < 0.5) return;
    const x = Math.min(g.wool, (0.6 + W * 0.3) * (s === 0 ? 1 : 0.35)); g.wool -= x; g.cloth = (g.cloth || 0) + x * 2; b.made = (b.made || 0) + x * 2;
  },
  log: (S, L, g) => [`«${g.name}» ставит ткацкую избу`, 'Зимой женщины ткут вместе: и ткани больше, и вечера короче.'],
  vote(S, g, m, add) { add(m.sex === 'f' ? 0.4 : 0.1, m.sex === 'f' ? 'ткать вместе веселее' : 'плащ нужен каждому'); }
});

/* --- the smokehouse --- */
commonAdd('smokehouse', {
  K: { fp: [6, 6], wood: 4, need: 15, life: 16, word: 'коптильня', place: ['edge', 'river'] }, sect: 'bread',
  nom: 'коптильня', acc: 'коптильню', gen: 'коптильни', done: 'коптильня дымит', good: 'Рыба и мясо доживут до весны без соли',
  give: 'Рыба и мясо больше не тухнут за месяц: дым держит их до весны, и соли не надо. Соседям, правда, дымно.',
  no: (S, a, g) => (g.freshFood || 0) + (g.curedFood || 0) < 0.3 && !(g.fboats > 0) && !(g.goats > 0) ? 'коптить нечего: ни рыбы, ни мяса' : '',
  ask: (S, a, g) => (g.freshFood || 0) > g.members.length * 0.6 && (g.salt || 0) < 1 ? [0.5, 'рыба тухнет, а соли нет'] : (g.freshFood || 0) > g.members.length ? [0.35, 'рыба тухнет быстрее, чем её съедают'] : null,
  look(S, a, g, p, C) { const w = Math.min(riverDist(S, p.x, p.y), g.landing ? dist(g.landing, p) : 1e9); C.say(w < 70, 'рыбу нести близко', 'рыбу нести через всю деревню'); C.near(22); if (!C.against.length) C.good.push('дым никому не в окна'); },
  line: (S, g, b) => `Под крышей висит ${measN(Math.round(g.curedFood || 0))} рыбы и мяса. ${b.kept > 1 ? `Всего прокоптили ${fmtM(Math.round(b.kept))}.` : 'Первую связку ещё не сняли.'}`,
  visit: { k: 'smoke', n: 2, who: (S, g, m) => m.age >= 16 && ['fish', 'hunt'].includes(m.job) || m.age >= 50, when: () => true, at: -150, long: 60 },
  month(S, a, g, b) {
    if (g.thin || (g.wood || 0) < 2) return; const x = Math.min((g.freshFood || 0) * SMOKE_FROM, 3 + g.members.length * 0.6); if (x < 0.1) return;
    g.freshFood -= x; g.curedFood = (g.curedFood || 0) + x; g.wood -= 0.4; b.kept = (b.kept || 0) + x;
  },
  log: (S, L, g) => [`«${g.name}» ставит коптильню`, 'Дым держит рыбу и мясо до весны не хуже соли.'],
  vote(S, g, m, add) { add(0.25, 'мясо не пропадёт'); }
});

/* --- the long house --- */
function hallSeats(S, a, g) {
  const seen = (S.hero.raise && S.hero.raise.heard) || {}, F = townFolk(S, a, g).filter(m => m.age >= 16 && S.tick - (seen[`seat:${m.id}`] ?? -1e9) > 540), out = [], put = (m, why, w) => { if (m && !out.some(x => x.m === m)) out.push({ m, why, w }); };
  const cross = F.filter(m => raiseTrust(m, a) < 0.02).sort((p, q) => raiseTrust(p, a) - raiseTrust(q, a) || p.id - q.id)[0];
  put(cross, `Вы не ладите. Пусть видят, что вы ${fem(a, 'первый', 'первая')} на мир`, 'cross');
  const f = faithOf(S, g.faith), alien = F.filter(m => m.faith && g.faith && m.faith !== g.faith || m.home0 && m.home0.g !== g.id).sort((p, q) => (q.faith !== g.faith) - (p.faith !== g.faith) || p.status - q.status || p.id - q.id)[0];
  put(alien, alien && alien.faith !== g.faith && f ? `${fem(alien, 'Он', 'Она')} молится не так, как все` : 'Из пришлых. За стол их пока не звали', 'alien');
  put(F.filter(m => m.age >= 45).sort((p, q) => q.age - p.age)[0], 'Самая старая голова в деревне', 'old');
  put(F.filter(m => m.wealth < 2).sort((p, q) => p.wealth - q.wealth || p.id - q.id)[0], 'У кого дома пусто', 'poor');
  return out.slice(0, 3);
}
const hallFood = g => Math.round(g.members.length * HALL_EACH * 2) / 2;
commonAdd('longhall', {
  K: { fp: [22, 9], wood: 13, need: 44, life: 34, word: 'длинный дом', phases: BUILD_KINDS.house.phases, repair: BUILD_KINDS.house.repair, place: ['road'] }, sect: 'folk', rest: 60, big: 1, deeds: ['table'],
  nom: 'длинный дом', acc: 'длинный дом', gen: 'длинного дома', done: 'длинный дом стоит', good: 'Теперь вся деревня помещается под одной крышей',
  give: 'Одна крыша на всех. Зимой здесь едят те, у кого дома пусто. И все видят, кого вождь сажает рядом с собой.',
  no: (S, a, g) => g.members.length < 8 ? 'деревня мала: за столом будет пусто' : '',
  ask: (S, a, g) => g.members.length >= 12 ? [0.34, 'зимой всей деревне собраться негде'] : null,
  look(S, a, g, p, C) { C.say(C.d < 40, 'посреди деревни: дойдут и старики', 'с краю: старики не дойдут'); },
  line(S, g, b) { const n = commonPoor(S, S._a.get(g.leader) || {}, g).filter(m => m.wealth < 1.5).length; return seasonOf(S.tick, S.climate) === 0 ? n ? `Зимой здесь кормят тех, у кого пусто: ${n}.` : 'Зима, а голодных в деревне нет.' : b.sat ? `Последним рядом с вождём сидел${fem(S._a.get(b.sat) || {}, '', 'а')} ${(S._a.get(b.sat) || { name: 'тот, кого уже нет' }).name}.` : 'Столы ещё пахнут стружкой.'; },
  acts(S, a, g, b, no, wait) {
    const v = hallFood(g), mead = (g.honey || 0) >= 2;
    return hallSeats(S, a, g).map(({ m, why }) => ({ act: 'table', to: m.id, label: `Общий стол. Рядом с вами — ${m.name}`, sub: `${why}. ${fmtM(v)} из общего хлеба${mead ? ' и мёд' : ''}`, no: no || wait || (g.treasury < v + g.members.length ? 'общего хлеба на пир нет' : '') }));
  },
  use(S, a, g, b, o) {
    const m = S._a.get(o.to), w = (hallSeats(S, a, g).find(x => x.m === m) || {}).w, mead = (g.honey || 0) >= 2, honor = cultOf(S, g).pride === 'honor', F = townFolk(S, a, g); g.treasury -= hallFood(g); if (mead) g.honey -= 1.5;
    b.show = S.tick + 2; b.sat = m.id; raiseState(S).heard[`seat:${m.id}`] = S.tick;
    for (const p of F) { bump(p, a, mead ? 0.05 : 0.035); p.res = Math.max(0, (p.res || 0) - 0.04); }
    bump(m, a, w === 'cross' ? 0.26 : 0.2); m.status += 0.6; const B = m.bonds && m.bonds[a.id]; if (B && BOND_W[B[0]] < 0) B[2] *= 0.5;
    const tail = []; const P = townPriest(S, g), f = faithOf(S, g.faith);
    if (honor) { const top = F.filter(p => p !== m && p.age >= 20).sort((p, q) => q.status - p.status || p.id - q.id)[0]; if (top) { bump(top, a, -0.12); tail.push(`${top.name} ${fem(top, 'сел', 'села')} дальше, чем ${fem(top, 'привык', 'привыкла')}, и это запомнили все`); } }
    else { let Q = null; for (const p of F) for (const id in p.bonds || {}) { const x = p.bonds[id], q = S._a.get(+id); if (BOND_W[x[0]] < 0 && x[2] > 0.2 && q && q.group === g.id && q !== a && (!Q || x[2] > Q.x[2])) Q = { p, q, x }; } if (Q) { Q.x[2] *= 0.55; bump(Q.p, Q.q, 0.12); tail.push(`${Q.p.name} и ${Q.q.name} ели из одной миски. Весь год так не бывало`); } }
    if (w === 'alien' && m.faith !== g.faith && P && P !== a && f && faithZealous(f)) { bump(P, a, -0.08); tail.push(`${P.name} ${fem(P, 'ушёл', 'ушла')} до первой чарки`); }
    if (cultOf(S, g).taboo === 'goat' && !tail.length) tail.push('Козлятины на столе не было: у вас её не едят');
    const M = m.name, say = townSay(S, `table:${m.id}`, {
      cross: [`${M} ждал${fem(m, '', 'а')} подвоха до самого пирога. Подвоха не было.`, `Весь вечер ${M} отвеча${fem(m, 'л', 'ла')} «угу». К полуночи — двумя словами. Это много.`, `«Соль передай», — говорит ${M}. С весны это первые слова между вами.`],
      alien: [`${M} не ${fem(m, 'знал', 'знала')}, куда деть руки. К ночи ${fem(m, 'пел', 'пела')} вместе со всеми, слова придумывал${fem(m, '', 'а')} на ходу.`, `${M} ${fem(m, 'спел', 'спела')} песню своей деревни. Никто не понял слов, просили ещё.`, `${fem(m, 'Его', 'Её')} впервые назвали не «пришл${fem(m, 'ый', 'ая')}», а по имени. ${M} ${fem(m, 'сделал', 'сделала')} вид, что так и надо.`],
      old: [`${M} ${fem(m, 'рассказал', 'рассказала')} про зиму, когда ели кору. Дети перестали возиться.`, `${M} ${fem(m, 'уснул', 'уснула')} на вашем плече посреди речи. Речь закончили шёпотом.`],
      poor: [`${M} ${fem(m, 'ел', 'ела')} медленно и всё смотрел${fem(m, '', 'а')} на дверь: не позовут ли обратно. Не позвали.`, `${M} ${fem(m, 'завернул', 'завернула')} два пирога в платок. Все увидели, никто не сказал.`]
    }[w] || [`${M} сидит рядом с вами и очень прямо.`]);
    const ev = log(S, 'rite', `Общий стол в длинном доме «${g.name}»: рядом с ${nameCase(a, 'instrumental')} сидит ${m.name}`, b.x, b.y, g.hue, { who: [a.id, m.id], gs: [g.id], why: sent(tail.length ? tail : [`съели ${measN(hallFood(g))}`]) }); bio(S, m, 'feast', `Сидит рядом с вождём за общим столом`, ev.id);
    return { who: m.id, said: `${say}${tail.length ? ` ${tail.join('. ')}.` : ''}` };
  },
  visit: { k: 'hall', n: 9, who: (S, g, m) => m.age >= 14, when: s => s === 0, at: 20, long: 120, inside: 1 },
  month(S, a, g, b) {
    if (g.thin || seasonOf(S.tick, S.climate) !== 0) return; let n = 0;
    for (const m of commonPoor(S, a, g)) if (m.wealth < 1.5 && g.treasury > g.members.length * 1.5) { g.treasury -= HALL_EACH; m.wealth += HALL_EACH; m.res = Math.max(0, (m.res || 0) - 0.04); if (g.leader === a.id) bump(m, a, 0.05); n++; }
    b.ate = (b.ate || 0) + n;
  },
  log: (S, L, g) => [`«${g.name}» ставит длинный дом`, 'Одна крыша на всю деревню: зимой есть куда прийти и с кем сидеть.'],
  vote(S, g, m, add) { const p = g.cult && g.cult.pride; add(m.wealth < 3 ? 0.4 : 0.2, m.wealth < 3 ? 'зимой будет где поесть' : 'есть где собраться'); if (m.ambition > 0.65 && p === 'honor') add(-0.25, 'кто сидит дальше, тот хуже?'); }
});

// every day of a hero's village (from raiseDay): what cannot wait for the month
function commonDay(S, a, g) { for (const b of g.builds) { const X = COMMON_X[b.kind]; if (X && X.day && b.state !== 'ruin' && b.state !== 'burned' && b.state !== 'building' && !b.closed) X.day(S, a, g, b); } }
