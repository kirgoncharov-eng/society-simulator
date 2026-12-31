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
const CASE_DRY = 36;        // so long without a case, and the next comes soon
const CASE_LAST = 8;        // and none in the last days: there would be no time to answer
const CASE_MAX = 2;         // cases in one season
const CASE_COOL = 360;      // the same case does not come again within a year (a big beast: half a year)
const CASE_FLOOR = 150;     // …and no silence makes one kind of case come sooner than this
const CASE_SAME = 360 * 3;  // КМ8: the same request from the same person (or village) — not again for three years
// a quarrel is heard from both sides: without that the choice was a coin («о меже» and two names). crop — only with fields
const QUARREL = [
  { id: 'mezha', n: 'межа', more: 'ночью кто-то переставил камень на меже. Оба говорят, что ветер', our: 'межа теперь общая', joint: 'на меже растёт яблоня, и чьи будут яблоки, пока неясно', crop: 1, t: 'о меже: где кончается чужое поле', say: (p, q) => [`${p.name}: «Межа была у берёзы»`, `${q.name}: «Берёзу ${fem(p, 'он сам', 'она сама')} и пересадил${fem(p, '', 'а')}»`] },
  { id: 'crop', n: 'потрава', more: 'козы пришли снова и привели козлят', our: 'коз пасут по очереди', joint: 'сегодня, правда, очередь ничья, и козы уже это поняли', crop: 1, t: 'о вытоптанном посеве: чужая скотина зашла на поле', say: (p, q) => [`${p.name}: «Твои козы съели мой ужин»`, `${q.name}: «А кто поле не огородил?»`] },
  { id: 'grain', n: 'долг', more: 'к мерам зерна теперь прибавляют обиды, и сумма не сходится', our: 'зерно теперь в одном сусеке', joint: 'мышей они теперь тоже кормят вместе', t: 'о долге зерном', say: (p, q) => [`${p.name}: «Брал${fem(q, '', 'а')} три меры, вернул${fem(q, '', 'а')} две»`, `${q.name}: «Третью отработал${fem(q, '', 'а')} на твоей крыше»`] },
  { id: 'watch', n: 'ночная очередь', more: 'этой ночью деревню не сторожил никто: каждый ждал другого', our: 'ночами сторожат вдвоём', joint: 'сторожат громко: всю ночь разговаривают', t: 'о том, чья очередь сторожить деревню', say: (p, q) => [`${p.name}: «Я за ${fem(q, 'него', 'неё')} уже две ночи отстоял${fem(p, '', 'а')}»`, `${q.name}: «Отстоял${fem(p, '', 'а')}? Ты спал${fem(p, '', 'а')}!»`] },
  { id: 'dog', n: 'собака', more: 'собака ощенилась, и теперь делят ещё и щенков', our: 'собака живёт на два двора', joint: 'собака заметно растолстела', t: 'о собаке: чья она', say: (p, q) => [`${p.name}: «Щенком её ${fem(p, 'выкормил', 'выкормила')} я»`, `${q.name}: «А живёт у меня»`, 'собака виляет хвостом обоим'] },
  { id: 'axe', n: 'топор', more: 'топор тем временем утонул, и каждый знает, кто виноват', our: 'топор точат вместе', joint: 'один держит, другой советует', t: 'о топоре, который взяли на день', say: (p, q) => [`${p.name}: «Дал${fem(p, '', 'а')} целый, вернули щербатый»`, `${q.name}: «Он таким и был, просто при тебе никто не рубил»`] },
  { id: 'tree', n: 'поваленное дерево', more: 'дерево давно сгорело в печи, а спор остался', our: 'из дерева вышла скамья на двоих', joint: 'сидят на ней молча, но рядом', t: 'о поваленном дереве', say: (p, q) => [`${p.name}: «${fem(p, 'Нашёл его я', 'Нашла его я')}»`, `${q.name}: «Я его домой притащил${fem(q, '', 'а')}»`] },
  { id: 'smoke', n: 'дым', more: 'теперь у обоих закрыты ставни, даже днём', our: 'очаг переложили вместе', joint: 'дымит теперь в сторону старосты', t: 'о дыме: чей очаг кому дымит в дверь', say: (p, q) => [`${p.name}: «Дети от него кашляют»`, `${q.name}: «Ветер я не поворачиваю»`] },
  { id: 'net', n: 'сеть', more: 'сеть разрезали пополам, и ни одна половина не ловит', our: 'сеть теперь одна на двоих', joint: 'рыбы в ней прибавилось, или так кажется', t: 'о рыбе из общей сети', say: (p, q) => [`${p.name}: «Сеть плёл${fem(p, '', 'а')} я»`, `${q.name}: «А в воде по пояс кто стоял?»`] },
  { id: 'cock', n: 'петух', more: 'петух теперь кричит и вечером. Говорят, назло', our: 'петуха съели', joint: 'обоим его теперь немного не хватает', t: 'о петухе, который будит обе избы', say: (p, q) => [`${p.name}: «Он кричит у меня под окном»`, `${q.name}: «Он кричит где хочет. Он петух»`] },
  { id: 'path', n: 'тропинка', more: 'поперёк тропинки лежит бревно, а рядом протоптана вторая', our: 'тропинку замостили', joint: 'ходят по ней все, кроме них самих', t: 'о тропинке через чужой двор', say: (p, q) => [`${p.name}: «Ходят через двор, как через реку: вброд и с песнями»`, `${q.name}: «Тут ещё мой дед ходил. Двора тогда не было»`] },
  { id: 'apple', n: 'яблоня', more: 'яблоки сняли ночью зелёными, чтобы не достались другому', our: 'яблоки сушат на одной крыше', joint: 'считать их они пока не решаются', t: 'о яблоне: корни в одном дворе, ветки в другом', say: (p, q) => [`${p.name}: «Яблоки падают ко мне»`, `${q.name}: «А растут они у меня»`] },
  { id: 'feast', n: 'приглашение', more: 'каждый устроил свой пир, и оба в один вечер', our: 'на пиры ходят вдвоём', joint: 'чтобы уж точно позвали', t: 'о том, кто кого не позвал на пир', say: (p, q) => [`${p.name}: «Меня не позвали»`, `${q.name}: «Тебя звать не надо, ты приходишь»`] }
];
// snow on the fields or no fields yet — nobody argues about crops; the last quarrel does not come twice running, and one that has been heard rests for years (58-season-turns)
const quarrelsNow = (S, g) => QUARREL.filter(x => (!x.crop || (seasonOf(S.tick, S.climate) && g.fields.length)) && x.t !== S.hero.quarrel && !themeRests(S, `dispute:${x.id}`));

const caseNote = (T, s) => { const n = T.notes || (T.notes = []); n.push(s); if (n.length > 4) n.shift(); };
const caseAdults = (S, g, a) => g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.age >= 16 && !m.captive && !m.thrall);
const pickOne = (S, arr) => (arr.length ? arr[Math.floor(dramaRoll(S, 'case') * arr.length)] : null);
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
    if (dramaRoll(S, 'case') < 0.35) {
      hostAdd(S, g, o, 0.08); a.rep = Math.max(-1, (a.rep || 0) - 0.03);
      const L2 = S._a.get(o.leader); if (L2) bump(L2, a, -0.2);
      note(S, 'border', `Люди «${o.name}» ловят ${acc(a)} из «${g.name}» за рубкой в своём лесу`, a.x, a.y, o.hue, { who: [a.id], gs: [g.id, o.id] });
      return `вас поймали в лесу «${o.name}», между деревнями ссора`;
    }
    S.hero.logs = (S.hero.logs || 0) + 1.5; return `вы тайком навозили полтора воза из леса «${o.name}»`;
  } },
  /* ---- the hunt ---- */
  // «Лес помнит» (58-woods): a big beast, hunters from another village, a voice in the blizzard are scenes: they remember
  bigGame: { on: ['hunt'], cool: 200, open: (S, a, g) => woodsWork(S, a, g, (woodsBeast(S, g) || {}).seen ? 'woods.again' : 'woods.track') },
  poachers: { on: ['hunt'], open: (S, a, g) => woodsWork(S, a, g, 'woods.guests') },
  blizzard: { on: ['hunt', 'roof'], open: (S, a, g) => woodsWork(S, a, g, 'woods.storm') },
  /* ---- the gatherings ---- */
  rivalSuitor: { on: ['court'], make(S, a, g, T) {
    const fav = (T.who || []).map(id => S._a.get(id)).filter(o => o && !o.spouse).sort((p, q) => (q.trust[a.id] || 0) - (p.trust[a.id] || 0))[0];
    if (!fav) return null;
    const fg = S._g.get(fav.group); if (!fg) return null;
    const z = fg.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.sex === a.sex && !m.spouse && m.age >= 18 && Math.abs(m.age - fav.age) < 14 && !kin(m, fav)).sort((p, q) => (fav.trust[q.id] || 0) - (fav.trust[p.id] || 0))[0];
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
    const me = a.skill * a.energy * (a.age < 40 ? 1 : 0.8) + dramaRoll(S, 'case') * 0.5, him = z.skill * z.energy * (z.age < 40 ? 1 : 0.8) + dramaRoll(S, 'case') * 0.5;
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
    const child = g.members.map(id => S._a.get(id)).find(c => c && (c.father === o.id || c.mother === o.id) && !c.spouse && c.sex !== a.sex && c.age >= 18 && a.age >= 18 && Math.abs(c.age - a.age) <= 14 && !kin(c, a));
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
    const L = S._a.get(g.leader), H = S.hero; if (!L || L === a || T.days < 30 || (L.trust[a.id] || 0) > 0.05) return null;
    const n = H.grumble && H.grumble.L === L.id ? H.grumble.n : 0; if (n && H.grumble.deal && S.tick - H.grumble.t < CASE_SAME) return null; // he pays his part: nothing to grumble at
    if (T.k === 'hunt' && woodsProud(S, a)) return null; // the village still eats the beast he has taken
    const v = T.k === 'hunt' ? Math.round(clamp(T.got / 3, 0.5, 3) * 10) / 10 : 0;
    return { who: L.id, v, title: n ? `${homeHead(a, L, 'староста')} снова ${fem(L, 'недоволен', 'недовольна')} вами, и теперь при людях` : `${homeHead(a, L, 'староста')} ${fem(L, 'недоволен', 'недовольна')} вами`, def: 'b',
      why: [T.k === 'hunt' ? 'вы промышляете для себя, а не на общину' : 'вы работаете на чужой двор, а не на общину', n ? 'в прошлый раз вы остались при своём' : '', trustLine(a, L)].filter(Boolean),
      opts: [['a', 'Вернуться на общину', 'Ваше дело на этот сезон кончено.', { now: [[`${L.name} станет доверять вам больше`, 'good']], odds: '', win: [], lose: [] }],
        ...(v && a.wealth >= v ? [['c', `Договориться: треть добычи — в общий амбар, ${fmtM(v)}`, `Охотитесь дальше. ${L.name} три года об этом не заговорит.`, { now: [[`−${fmtM(v)} мяса`, 'pay'], [`${L.name} станет доверять вам больше`, 'good']], odds: '', win: [], lose: [] }]] : []),
        ['b', 'Стоять на своём', n ? 'Сезон ваш. Но слушали этот разговор многие.' : 'Сезон ваш, но староста запомнит.', { now: [[`${L.name} станет доверять вам меньше`, 'bad'], ...(n ? [['люди осудят', 'bad']] : [])], odds: '', win: [], lose: [] }]] };
  }, run(S, a, g, T, x, opt) {
    const L = S._a.get(x.who), H = S.hero; if (!L) return '';
    const n = H.grumble && H.grumble.L === L.id ? H.grumble.n : 0; H.grumble = { L: L.id, n: opt === 'b' ? n + 1 : n, t: S.tick, ...(opt === 'c' && { deal: 1 }) };
    if (opt === 'a') { bump(L, a, 0.08); T.k = 'serve'; a.htask = 'serve'; heroTaskJob(S, g); return `по слову ${gnC(L)} вы вернулись на общую работу`; }
    if (opt === 'c' && a.wealth >= x.v) { a.wealth -= x.v; T.got = Math.max(0, T.got - x.v); addStock(g, 'food', x.v); bump(L, a, 0.12); return `вы отнесли треть добычи в общий амбар, и ${L.name} ${fem(L, 'успокоился', 'успокоилась')}`; }
    bump(L, a, -0.1); if (n) a.rep = Math.max(-1, (a.rep || 0) - 0.03); return `вы не послушали старосту ${acc(L)}`;
  } },
  /* ---- working for the village ---- */
  dispute: { on: ['serve', 'canvass', 'rule', 'elder', 'field'], cool: 720, floor: 540, make(S, a, g, T) {
    const ms = caseAdults(S, g, a).filter(m => m.id !== g.leader); if (ms.length < 3) return null;
    let best = null, bv = 9;
    for (let i = 0; i < 6; i++) { const p = pickOne(S, ms), q = pickOne(S, ms); if (!p || !q || p === q || kin(p, q)) continue; const v = (p.trust[q.id] || 0) + (q.trust[p.id] || 0); if (v < bv) { bv = v; best = [p, q]; } }
    if (!best) return null;
    const [p, q] = best, Q = quarrelsNow(S, g).filter(x => T.k !== 'field' || x.crop); if (!Q.length) return null; const what = Q[Math.floor(dramaRoll(S, 'case') * Q.length)], judgeW = g.leader === a.id || T.k === 'elder';
    const home = [p, q].find(m => homeWord(a, m)), then = (w, l) => (home === w ? `Дома будет мир. А ${l.name} скажет всем, что своих вы не судите.` : home === l ? `Деревня такое помнит долго. ${l.name} тоже.` : `${w.name} станет вам другом, ${l.name} обидится.`);
    return { who: p.id, w2: q.id, quarrel: what.t, title: `${p.name} и ${q.name} спорят ${what.t}`, def: 'c',
      why: [g.leader === a.id ? 'спорщики пришли к вам на суд' : T.k === 'elder' ? 'спорщики пришли к старейшинам' : T.k === 'field' ? 'вы пашете рядом, и оба зовут вас в свидетели' : (w => w[0].toLowerCase() + w.slice(1))(headWord(a, S._a.get(g.leader))) + ' велит вам рассудить', ...what.say(p, q), trustLine(a, p), trustLine(a, q)],
      opts: [['a', judgeW ? `Рассудить в пользу ${gnC(p)}` : `Встать за ${acc(p)}`, then(p, q)], ['b', judgeW ? `Рассудить в пользу ${gnC(q)}` : `Встать за ${acc(q)}`, then(q, p)],
        ['c', 'Помирить', `${ucFirst(plainOdds(Math.min(0.85, 0.35 + 0.3 * (a.rep || 0) + 0.03 * a.status)))}. Если помирите, вас зауважает вся деревня. Если нет, оба будут недовольны.`]] };
  }, run(S, a, g, T, x, opt) {
    const p = S._a.get(x.who), q = S._a.get(x.w2); S.hero.quarrel = x.quarrel; if (!p || !q) return 'спор кончился сам'; x.out = opt === 'c' ? 'none' : opt;
    if (opt === 'a' || opt === 'b') { const [w, l] = opt === 'a' ? [p, q] : [q, p]; bump(w, a, 0.2); bump(l, a, -0.2);
      if (homeWord(a, l)) { a.rep = Math.min(1, (a.rep || 0) + 0.05); return `вы рассудили против своих: прав${fem(w, '', 'а')} ${w.name}. Деревня это запомнит`; }
      if (homeWord(a, w)) a.rep = Math.max(-1, (a.rep || 0) - 0.04);
      bond(S, l, a, 'rival', `${a.name} рассудил${fem(a, '', 'а')} не в мою пользу`, 0.4); return `вы рассудили в пользу ${gnC(w)}, ${l.name} обижен${fem(l, '', 'а')}`; }
    if (dramaRoll(S, 'case') < Math.min(0.85, 0.35 + 0.3 * (a.rep || 0) + 0.03 * a.status)) { x.out = 'peace'; bump(p, q, 0.12); bump(q, p, 0.12); bump(p, a, 0.08); bump(q, a, 0.08); a.rep = Math.min(1, (a.rep || 0) + 0.03); a.status += 0.5; return `вы помирили ${acc(p)} и ${acc(q)}`; }
    bump(p, a, -0.05); bump(q, a, -0.05); return `${p.name} и ${q.name} так и не помирились, и оба недовольны вами`;
  } },
  foreman: { on: ['serve'], make(S, a, g, T) {
    const L = S._a.get(g.leader), w = siteWordOf(g); if (!L || L === a || !w || g.site.kind === 'field' || g.site.kind === 'clear') return null;
    const lt = `${L.name} станет доверять вам`, G = (...now) => ({ now, odds: '', win: [], lose: [] });
    return { who: L.id, title: themeTimes(S, 'foreman') ? `На стройке нет старшего, и староста смотрит на вас: ${w}` : `${headWord(a, L)} поручает вам стройку: ${w}`, def: 'a', why: [homeWord(a, L) ? 'в деревне скажут: своих проталкивает. Докажите, что не зря' : `${L.name} доверяет вам дело`, `готово ${Math.round(100 * clamp((g.site.prog || 0) / Math.max(1, g.site.need || 1), 0, 1))} из ста, а строят без охоты`, energyWord(a)],
      opts: [['a', 'Взяться и таскать брёвна вместе со всеми', 'Медленно, зато никто не скажет, что вы только командуете.', G(['отнимет силы', 'pay'], ['люди одобрят', 'good'], [`${lt} больше`, 'good'])],
        ['c', 'Взяться и подгонять', 'Работа пойдёт быстро. Любить вас за это не будут.', G(['стройка ускорится', 'gain'], [`${lt} намного больше`, 'good'], ['люди осудят', 'bad'])],
        ['b', 'Отказаться', homeWord(a, L) ? 'Меньше хлопот. А дома придётся объяснять почему.' : 'Меньше хлопот, но староста будет недоволен.', G([`${lt} меньше`, 'bad'])]] };
  }, run(S, a, g, T, x, opt) {
    const L = S._a.get(x.who); x.out = opt === 'a' ? 'good' : opt === 'c' ? 'hard' : 'no';
    if (opt === 'a' || opt === 'c') {
      a.status += 2; if (L) bump(L, a, opt === 'c' ? 0.16 : 0.1); a.job = 'build';
      if (opt === 'a') { a.energy = Math.max(0.1, a.energy - 0.08); for (const m of caseAdults(S, g, a)) bump(m, a, 0.03); return 'вы были старшим на стройке и таскали брёвна вместе со всеми'; }
      if (g.site && siteWordOf(g)) g.site.prog = Math.min(g.site.need * 0.98, (g.site.prog || 0) + g.site.need * 0.15);
      for (const m of caseAdults(S, g, a)) if (m !== L) bump(m, a, -0.035); return 'вы были старшим на стройке, и стройка пошла быстрее. Спасибо вам не сказали';
    }
    if (L) bump(L, a, -0.05); return 'вы отказались быть старшим';
  } },
  // the word he is sent with depends on how the two villages live now: a threat, a plea for grain, or a look round
  errand: { on: ['serve'], make(S, a, g, T) {
    const o = neighbourVillage(S, g, 500), L = S._a.get(g.leader); if (!o || !L || L === a) return null;
    if (S.tick - (S.hero.since || 0) < 360 && hostOf(S, g, o) <= 0.2 && ((L.trust[a.id] || 0) < 0.2 || hash01(hash32(`${S.seed}|поручение`)) < 0.55)) return null; // in his first year a chief sends to strangers only one he trusts already — and not every chief
    const own = ownAmong(S, a, o.members, 1)[0], h = hostOf(S, g, o), L2 = S._a.get(o.leader), per = q => q.treasury / Math.max(1, q.members.length); // his own people live there: it is not a strange village
    const kinds = h > 0.2 ? ['threat'] : per(g) < 3 && per(o) > 6 ? ['beg'] : S.hero.errand === 'look' || S.hero.errand !== 'gift' && dramaRoll(S, `errand:${o.id}`) < 0.5 ? ['gift', 'look'] : ['look', 'gift'], msg = kinds.find(k => !themeRests(S, `errand:${k}`)), G = (now, odds, win, lose, yes, no) => ({ now, odds: odds || '', win: win || [], lose: lose || [], ...(yes && { yes, no }) });
    if (!msg) return null; // the same barrel is not carried twice: a village lives by more than one errand
    const v = Math.min(20, Math.round(o.treasury * 0.12)), pb = clamp(0.4 + 0.6 * (L2 ? L2.trust[a.id] || 0 : 0) + (own ? 0.12 : 0) + 0.2 * (a.rep || 0), 0.15, 0.85), more = [`${L.name} станет доверять вам больше`, 'good'], less = [`${L.name} станет доверять вам меньше`, 'bad'];
    const opts = msg === 'threat' ? [['a', 'Передать слово в слово', 'Вы только вестник. Встретят вас всё равно как хозяина этих слов.', G([more, ['деревни станут враждебнее', 'bad']])],
      ['c', 'Передать то же самое, но по-людски', `Может выйти мир. А может выйти разговор с ${ins(L)}.`, G([], plainOdds(0.6, ['обойдётся', 'раскроется']), [['вражда между деревнями утихнет', 'good'], more], [less, ['вражда немного утихнет', 'good']], 'обойдётся', 'раскроется')]]
      : msg === 'beg' ? [['a', 'Попросить честно', 'Сказать как есть: зерна мало, а зима длинная.', G([more], plainOdds(pb, ['дадут', 'не дадут']), [[`в общий амбар +${fmtM(v)}`, 'gain'], ['люди одобрят', 'good']], [['вернётесь с пустыми руками', '']], 'дадут', 'не дадут')],
        ['c', 'Сказать, что голодают дети, и попросить вдвое', 'Дети не голодают. Пока.', G([], plainOdds(clamp(pb - 0.12, 0.1, 0.8), ['поверят', 'не поверят']), [[`в общий амбар +${fmtM(v * 2)}`, 'gain'], more, ['люди одобрят', 'good']], [['деревни станут враждебнее', 'bad'], less], 'поверят', 'не поверят')]]
        : msg === 'gift' ? [['a', 'Донести как есть', 'Тяжело, зато встретят вас хорошо.', G([more, ['соседи станут доверять вам больше', 'good'], ...(h > 0.05 ? [['деревни станут дружнее', 'good']] : [])])],
          ['c', 'Отпить по дороге и долить водой', 'Дорога длинная, а бочонок полный.', G([], plainOdds(0.5, ['не заметят', 'заметят']), [['прибавится сил', 'good'], more], [less, ['соседи станут доверять вам меньше', 'bad'], ['люди осудят', 'bad']], 'не заметят', 'заметят')]]
        : [['a', 'Сходить и спросить прямо', own ? `Заодно повидаетесь с ${ins(own.p)}.` : 'Расскажут, что захотят. Зато заведёте знакомых.', G([more, ['соседи станут доверять вам больше', 'good']])],
          ['c', 'Посчитать самому, пока угощают', 'Амбар у них за углом, а угощают долго.', G([], plainOdds(0.6, ['не заметят', 'заметят']), [['узнаете точно', 'good'], [`${L.name} станет доверять вам намного больше`, 'good']], [['деревни станут враждебнее', 'bad'], ['соседи станут доверять вам меньше', 'bad']], 'не заметят', 'заметят')]];
    return { g2: o.id, who: L.id, msg, v, pb, def: 'a', title: msg === 'threat' ? `${headWord(a, L)} посылает вас с угрозой в «${o.name}»` : msg === 'beg' ? `${headWord(a, L)} посылает вас просить зерна у «${o.name}»` : msg === 'gift' ? `${headWord(a, L)} посылает с вами бочонок мёда в «${o.name}»` : `${headWord(a, L)} хочет знать, сколько зерна и людей в «${o.name}»`,
      why: [msg === 'threat' ? 'велено передать: «Ещё раз увидим ваших у нашей реки — обратно пойдут пешком и без сапог»' : msg === 'beg' ? 'в вашем амбаре видно дно, а у них хватает' : msg === 'gift' ? 'повода нет, поэтому подарок запомнят' : `${fem(L, 'сам', 'сама')} спросить не может: обидятся. Вы можете`, ...(own ? [`там живёт ${own.p.name}, ${own.w}`] : []), `между деревнями ${h > 0.2 ? hostWord(h) : 'мир'}`],
      opts: [...opts, ['b', 'Пусть идёт кто-нибудь другой', homeWord(a, L) ? `${L.name} поморщится. Вечером, дома.` : 'Ноги целы, староста недоволен.', G([less])]] };
  }, run(S, a, g, T, x, opt) {
    const o = S._g.get(x.g2), L = S._a.get(x.who);
    if (opt === 'b' || !o || o.dead) { if (L) bump(L, a, -0.05); return 'вы не пошли в соседнюю деревню'; }
    const L2 = S._a.get(o.leader), own = ownAmong(S, a, o.members, 1)[0], met = own ? ` и повидались с ${ins(own.p)}` : '', win = p => dramaRoll(S, `errand:${x.msg}:${S.tick}`) < p;
    a.status += 0.5; S.hero.errand = x.msg;
    if (own) { bump(own.p, a, 0.08); bump(a, own.p, 0.05); }
    const know = d => { for (const id of o.members) { const m = S._a.get(id); if (m && m.age >= 16 && dramaRoll(S, `errand:met:${m.id}`) < 0.4) { bump(m, a, d); if (d > 0) bump(a, m, 0.04); } } if (L2) bump(L2, a, d * 1.6); };
    if (x.msg === 'threat') {
      if (opt === 'a') { x.out = 'word'; if (L) bump(L, a, 0.1); hostAdd(S, g, o, 0.12); if (L2) bump(L2, a, -0.08); return `вы передали угрозу в «${o.name}» слово в слово. Обратно вас провожали молча`; }
      if (win(0.6)) { x.out = 'soft'; hostAdd(S, g, o, -0.2); know(0.06); if (L) bump(L, a, 0.05); return `вы передали слова ${gnC(L || a)} так, что в «${o.name}» посмеялись и налили вам на дорогу`; }
      hostAdd(S, g, o, -0.06); if (L) bump(L, a, -0.16); return `в «${o.name}» вас выслушали хорошо, а дома ${L ? L.name : 'староста'} уже знает, что вы сказали на самом деле`;
    }
    if (x.msg === 'beg') {
      const big = opt === 'c', v = Math.min(x.v * (big ? 2 : 1), Math.max(0, o.treasury - o.members.length * 3));
      if (win(big ? clamp(x.pb - 0.12, 0.1, 0.8) : x.pb) && v >= 1) { x.out = 'ok'; x.got = v; o.treasury -= v; o.grain = Math.max(0, (o.grain || 0) - v); g.treasury += v; g.grain = (g.grain || 0) + v; if (L) bump(L, a, 0.12); for (const m of caseAdults(S, g, a)) bump(m, a, 0.04); know(0.02); return `«${o.name}» даёт ${fmtM(v)} зерна${big ? ' и две куклы для детей, которые не голодают' : ', и вы везёте его домой'}`; }
      if (big) { hostAdd(S, g, o, 0.08); if (L) bump(L, a, -0.08); return `в «${o.name}» спросили, как зовут голодных детей. Вы назвали двух, и оба оказались взрослыми`; }
      x.out = 'no'; if (L) bump(L, a, 0.03); return `в «${o.name}» посочувствовали, накормили вас обедом и зерна не дали`;
    }
    if (x.msg === 'gift') {
      if (opt === 'a') { x.out = 'ok'; if (L) bump(L, a, 0.07); hostAdd(S, g, o, -0.08); know(0.05); return `${L2 ? L2.name : 'староста'} открывает бочонок при вас, и обратно вы идёте вдвое дольше, чем туда`; }
      if (win(0.5)) { a.energy = Math.min(1, a.energy + 0.12); if (L) bump(L, a, 0.05); know(0.03); return `в «${o.name}» хвалят мёд: лёгкий, говорят, не то что наш. Вы киваете`; }
      x.out = 'bad'; if (L) bump(L, a, -0.1); know(-0.04); a.rep = Math.max(-1, (a.rep || 0) - 0.02); return `в «${o.name}» смотрят в бочонок, потом на вас. Дома об этом узнают раньше, чем вы возвращаетесь`;
    }
    if (opt === 'a') { x.out = 'ok'; if (L) bump(L, a, 0.08); know(0.06); return `вы побывали в «${o.name}»${met}. Сказали вам, что живут не хуже других`; }
    const men = o.members.map(id => S._a.get(id)).filter(m => m && m.age >= 16 && m.age < 60).length;
    if (win(0.6)) { a.status += 1; if (L) bump(L, a, 0.16); return `вы сосчитали сами: в «${o.name}» ${fmtM(Math.round(Math.max(0, o.treasury)))} зерна и ${men} ${pl(men, 'взрослый', 'взрослых', 'взрослых')}${met}`; }
    x.out = 'bad'; hostAdd(S, g, o, 0.08); know(-0.06); return `в «${o.name}» вас застали в чужом амбаре. Вы сказали, что искали выход`;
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
    if (opt === 'b') { if (dramaRoll(S, 'case') < 0.5 + 0.3 * (o.trust[a.id] || 0)) { o.wealth -= 0.75; g.treasury += 0.75; bump(L, a, 0.04); return `${o.name} ${fem(o, 'отдал', 'отдала')} половину миром`; } bump(L, a, -0.03); return `${o.name} не ${fem(o, 'отдал', 'отдала')} ничего`; }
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
    for (const m of o.members.map(id => S._a.get(id))) if (m && dramaRoll(S, 'case') < 0.3) bump(m, a, 0.05);
    return `вы выполнили заказ «${o.name}» за ${fmtM(x.pay)}`;
  } },
  /* ---- any season ---- */
  sickKin: { on: 'any', make(S, a, g, T) {
    const o = g.members.map(id => S._a.get(id)).find(m => m && m !== a && kin(m, a) && m.energy < 0.45) || (a.spouse && S._a.get(a.spouse) && S._a.get(a.spouse).energy < 0.45 ? S._a.get(a.spouse) : null);
    if (!o) return null;
    return { who: o.id, title: themeTimes(S, 'sickKin') ? `${o.name} лежит и говорит, что просто ${fem(o, 'устал', 'устала')}` : `${o.name} ${fem(o, 'занемог', 'занемогла')}`, def: 'b', why: [`${o.name} еле встаёт`, 'дело стоит'],
      opts: [['a', `Сидеть с ${ins(o)}`, `${fem(o, 'Ему', 'Ей')} полегчает, а ваше дело на две недели встанет.`], ['b', 'Работать дальше', 'Дело не ждёт. Выкарабкается — или нет.']] };
  }, run(S, a, g, T, x, opt) {
    const o = S._a.get(x.who); if (!o) return 'поздно'; x.out = opt === 'a' ? 'sat' : 'left';
    if (opt === 'a') { o.energy = Math.min(1, o.energy + 0.18); bump(o, a, 0.12); T.days = Math.max(0, T.days - 14); if (T.k === 'roof') S.hero.logs = Math.max(0, (S.hero.logs || 0) - 0.8); return `вы выхаживали ${acc(o)}`; }
    return `вы работали, пока ${o.name} ${fem(o, 'болел', 'болела')}`;
  } },
  hungry: { on: 'any', make(S, a, g, T) {
    if (a.wealth < 2.5) return null;
    const o = pickOne(S, caseAdults(S, g, a).filter(m => m.wealth < 0.2 && !kin(m, a))); if (!o) return null;
    return { who: o.id, title: themeTimes(S, 'hungry') ? `${o.name} стоит у вашей двери с пустым мешком` : `${o.name} просит хлеба`, def: 'b', why: [`у ${gnC(o)} кончилось зерно`, `ваш запас — ${fmtM(a.wealth)}`, trustLine(a, o)],
      opts: [['a', 'Дать меру', `${o.name} не забудет.`], ['b', 'Отказать', 'Себе дороже: своих кормить.']] };
  }, run(S, a, g, T, x, opt) {
    const o = S._a.get(x.who); if (!o) return ''; x.out = opt === 'a' ? 'gave' : 'no';
    if (opt === 'a') { a.wealth -= 1; o.wealth += 1; bond(S, o, a, 'debt', `${a.name} дал${fem(a, '', 'а')} хлеба в нужде`, 0.6); a.rep = Math.min(1, (a.rep || 0) + 0.03); return `вы дали хлеба ${dat(o)}`; }
    bump(o, a, -0.08); return `вы отказали ${dat(o)} в хлебе`;
  } }
};
const sexW0 = (a, m, f) => (a.sex === 'f' ? f : m);

const ARC_OF = { dispute: 'row', errand: 'errand', hungry: 'hungry', foreman: 'foreman', sickKin: 'sick' }; // while such a story goes on, its theme is not begun anew
const caseOwn = (c, T) => (CASES[c].on === 'any' || !CASES[c].on.includes(T.k) ? 2 : c === 'errand' ? 1 : 0); // an errand is anybody's too: every second life began with one
// a case during the season: drawn from what can happen to this hero now
function seasonCase(S, a, g, T) {
  if (hgrHard(S)) return; // the hungry winter has its own thieves and its own beggars (58-scenes-hungry)
  if (tableOn(S)) return; // while the winter against the chief (or the evenings, or the nine days) goes on no question is put to him: it would be lost unheard (59-day-intents)
  const still = paceStill(S), ease = paceEase(S), young = paceYoung(S); // a long silence, or the first months of a life: his own work is what speaks first (58-chronicler)
  if (askOpen(S, 'case') || askOpen(S, 'season') || !still && ((T.cases || 0) >= CASE_MAX || !paceSide(S)) || S.tick - (T.caseT ?? T.t) < (still ? CASE_GAP / 3 : young ? CASE_GAP / 2 : CASE_GAP)) return;
  const dry = !T.cases && S.tick - T.t >= CASE_DRY; // half a season and nothing told: it does not wait for luck any more
  if (!still && dramaRoll(S, 'case') > (dry || young ? 0.35 : CASE_P) || seasonTurn(S, S.tick) - S.tick < (still ? 2 : CASE_LAST)) return;
  // what an earlier answer has begun goes on first (58-season-turns): a story is not left without its end
  const back = arcReady(S, a, g, T); if (back) { T.cases = (T.cases || 0) + 1; T.caseT = S.tick; ask(S, 'case', back); return; }
  const can = [];
  const seen = S.hero.caseT || (S.hero.caseT = {});
  for (const [c, C] of Object.entries(CASES)) if (!C.turn && (C.on === 'any' || C.on.includes(T.k)) && !(ARC_OF[c] && arcOpen(S, ARC_OF[c])) && !(seen[c] !== undefined && S.tick - seen[c] < Math.max((C.cool || CASE_COOL) * ease, C.floor || CASE_FLOOR))) can.push(c);
  // try them in a random order; the first that fits the village as it is now
  for (let i = can.length - 1; i > 0; i--) { const j = Math.floor(dramaRoll(S, 'case') * (i + 1)); [can[i], can[j]] = [can[j], can[i]]; }
  can.sort((p, q) => (seen[p] === undefined ? 0 : 1) - (seen[q] === undefined ? 0 : 1)); // what this life has not seen yet comes first
  if (young) can.sort((p, q) => caseOwn(p, T) - caseOwn(q, T)); // …and in the first months what comes of his own work, not what may come to anybody
  for (const c of can) {
    if (CASES[c].open) { if (!CASES[c].open(S, a, g, T)) continue; if (young) S.hero.workN = (S.hero.workN || 0) + 1; T.cases = (T.cases || 0) + 1; T.caseT = S.tick; seen[c] = S.tick; return; } // told as a scene
    const q = CASES[c].make(S, a, g, T); if (!q) continue;
    if (q.urgent && (!paceMay(S, 'plain') || S.tick - (S.hero.stopW ?? -1e9) < STOP_GAP || wncEve(S))) continue; // time has just stopped for him: chance does not stop it again so soon
    const th = themeKey(c, q); if (themeRests(S, th)) continue; // the whole family has heard this one
    // КМ8: the same neighbour with the same request is no news: let someone else, or something else, come
    const whoK = q.who != null ? c + ':' + q.who : q.g2 != null ? c + ':g' + q.g2 : null, same = S.hero.caseWho || (S.hero.caseWho = {});
    if (whoK && same[whoK] !== undefined && S.tick - same[whoK] < CASE_SAME) continue;
    if (whoK) { same[whoK] = S.tick; for (const k in same) if (S.tick - same[k] >= CASE_SAME) delete same[k]; }
    T.cases = (T.cases || 0) + 1; T.caseT = S.tick; seen[c] = S.tick; themeMark(S, th);
    const own = young && caseOwn(c, T) < 2; if (own) S.hero.workN = (S.hero.workN || 0) + 1;
    ask(S, 'case', Object.assign(q, { c, ...(own && { fresh: 1 }) })); // fresh: the first word of his own work is said aloud, not left on the list (58-choice pacedAsk)
    return;
  }
  T.caseT = S.tick - (still ? CASE_GAP / 3 - 3 : dry ? CASE_GAP - 6 : 0); // nothing fits: wait another gap
}
function caseResolve(S, a, x, opt, said) {
  if (x.c === 'winterStay') return answerWinter(S, a, x, opt, said);
  // the season may turn while he thinks: his answer still stands (it used to be lost with «Поздно: сезон уже другой»)
  const T = S.hero.task || { k: '', days: 0, got: 0 }, g = a.group && S._g.get(a.group), C = CASES[x.c];
  if (!g || !C) return said('Поздно: вы больше не живёте в этой деревне', false);
  const r = C.run(S, a, g, T, x, opt), [line, short] = Array.isArray(r) ? r : [r, r]; // [what is told now, what stays in the season's account]
  if (short) caseNote(T, short);
  arcAfter(S, a, g, x, opt); // what this answer has begun (58-season-turns)
  return said(line ? line[0].toUpperCase() + line.slice(1) : '');
}
