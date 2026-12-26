/* ---------- «Строю сам», the chief: the gods, the dead and the honour of the village (docs/HERO.md, «Строю сам») ---------- */
// What is built here is not for bread. Each building is this village's own: another faith and other customs give another
// building, or none at all.
// - The holy place of its faith (57-faith, base): a font for the River, an altar stone for the Mountain, an oak that may
//   not be felled for the Forest, a fire that must not go out, a little house on legs for the Ancestors. The chief brings
//   a gift; a zealous priest sees it — and sees when he does not (priestMonth: «he has forgotten the gods»).
// - A prayer house for those of another faith who live here. They stay and trust; the zealous do not forgive it, and
//   where the faith is hostile somebody may come with a torch at night.
// - The stone of names: whose name to cut is the chief's choice. The kin of the dead remember it; so do their enemies.
// - The ring for games and the stone of peace: where they are proud of honour they ask for the first, where of peace, for
//   the second. Either may be raised anywhere — and be met with a shrug.
const HOLY_WAY = {
  'культ Реки': { k: 'holyriver', word: 'купель', acc: 'купель', gen: 'купели', done: 'купель готова', god: 'Реке', give: 'Ступени к воде и помост. Реке отдают первый хлеб и просят, чтобы никого не забрала.', K: { fp: [8, 8], wood: 4, need: 16 },
    look(S, g, p, C) { const w = Math.min(riverDist(S, p.x, p.y), g.landing ? dist(g.landing, p) : 1e9); if (w > 75) return 'Реке молятся у воды: ставьте ближе к берегу'; C.say(w < 45, 'вода у самых ступеней', 'до воды ещё идти'); } },
  'культ Горы': { k: 'holyhill', word: 'жертвенный камень', acc: 'жертвенный камень', gen: 'жертвенного камня', done: 'жертвенный камень стоит', god: 'Горе', give: 'Большой плоский камень и чаша в нём. Горе отдают лучшее и не торгуются.', K: { fp: [8, 8], wood: 1, stone: 4, need: 18 },
    look(S, g, p, C) { const c0 = cellAt(p.x, p.y), i0 = c0 % N, j0 = Math.floor(c0 / N); let near = 0; for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const x = i0 + i, y = j0 + j; if (x >= 0 && y >= 0 && x < N && y < N && S.ter[y * N + x] === 'h') near = 1; } C.say(near, 'гора смотрит прямо сюда', 'гору отсюда не видно'); } },
  'культ Леса': { k: 'holywood', word: 'заповедный дуб', acc: 'заповедный дуб', gen: 'заповедного дуба', done: 'заповедный дуб огородили', god: 'Лесу', give: 'Старый дуб в ограде и ленты на ветках. Топор сюда не носят.', K: { fp: [9, 9], wood: 2, need: 14 },
    look(S, g, p, C) { const c0 = cellAt(p.x, p.y), i0 = c0 % N, j0 = Math.floor(c0 / N); let wood = 0; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const x = i0 + i, y = j0 + j; if (x >= 0 && y >= 0 && x < N && y < N && S.forest[y * N + x] >= FOREST.young) wood++; } C.say(wood > 3, 'лес рядом: ему отсюда слышно', 'лес далеко'); } },
  'культ Огня': { k: 'holyfire', word: 'неугасимый огонь', acc: 'неугасимый огонь', gen: 'неугасимого огня', done: 'неугасимый огонь зажгли', god: 'Огню', give: 'Очаг под навесом, у которого всегда кто-то сидит. Ест по бревну в месяц. Погаснет — плохой знак.', K: { fp: [8, 8], wood: 4, stone: 2, need: 16 },
    look(S, g, p, C) { C.say(C.d < 45, 'огонь видно из каждой двери', 'огонь далеко: сторожить некому'); } },
  'культ Предков': { k: 'holykin', word: 'дом предков', acc: 'дом предков', gen: 'дома предков', done: 'дом предков стоит', god: 'предкам', give: 'Домик на высоких столбах, без лестницы: живым туда не надо. Предков кормят и спрашивают совета.', K: { fp: [7, 7], wood: 5, need: 18 },
    look(S, g, p, C) { const q = g.cemetery ? dist(g.cemetery, p) : 1e9; C.say(q < 60 || C.d > 34, q < 60 ? 'умершим отсюда недалеко' : 'на краю, где тихо', 'посреди двора: предки не любят шума'); } }
};
const HOLY_KINDS = new Set(Object.values(HOLY_WAY).map(x => x.k));
const holyMine = g => g.builds.find(b => HOLY_KINDS.has(b.kind) && (!b.faith || b.faith === g.faith) && b.state !== 'ruin' && b.state !== 'burned') || null; // an old faith's place does not count
// those of the greatest foreign faith among the grown-ups of the village
function townAlien(S, g) {
  const by = {}; for (const id of g.members) { const m = S._a.get(id); if (m && m.age >= 16 && m.faith && m.faith !== g.faith && faithOf(S, m.faith)) (by[m.faith] = by[m.faith] || []).push(m); }
  const id = Object.keys(by).sort((p, q) => by[q].length - by[p].length || (p < q ? -1 : 1))[0]; return id ? { id, f: faithOf(S, id), L: by[id] } : null;
}
const HOLY_GIFT = 3, HOLY_REST = 45;

/* --- the holy place --- */
const HOLY_SAY = {
  holyriver: ['Хлеб покрутило у ступеней и унесло. Старухи кивнули: взяла.', 'Вы вошли в воду по пояс. Холодно было так, что молитва вышла короткой и честной.', 'Дети пустили за хлебом кораблик из коры. Никто их не ругал.', 'Вода встала на миг, будто слушала. Потом пошла дальше.'],
  holyhill: ['Чаша в камне полна. К утру пустая, и никто не спрашивает, кто это был.', 'Ветер стих, пока вы говорили. Все решили, что это ответ.', 'Эхо повторило ваше последнее слово. Хорошо, что оно было «спасибо».', 'С горы скатился один маленький камень. Старики сказали: услышала.'],
  holywood: ['Лист упал вам на плечо. Говорят, это к добру.', 'На ветке теперь и ваша лента. Дуб скрипнул.', 'Пока вы кланялись, белка унесла корку. Решили, что так и надо.', 'Вы приложили ладонь к коре. Она тёплая даже в холод.'],
  holyfire: ['Огонь взял дар и поднялся выше крыши. Дети завизжали от счастья.', 'Искры ушли в темноту. Кто-то насчитал двенадцать и до утра думал, к чему это.', 'Вы сели у огня рядом с остальными. Никто не говорил, и это было лучше разговора.', 'Каждый двор унёс отсюда по угольку. Теперь у всех один огонь.'],
  holykin: ['Миску поставили под столбы. Вы рассказали им, как дела. Врать не стали.', 'Из домика никто не ответил. Но сон той ночью был хороший, и не вам одному.', 'Вы назвали деда по имени. За спиной кто-то тихо назвал своего.', 'Ворона села на конёк и посмотрела на вас одним глазом. Старики переглянулись: он и есть.']
};
for (const base in HOLY_WAY) {
  const H = HOLY_WAY[base];
  commonAdd(H.k, {
    K: { life: 40, word: H.word, ...H.K }, sect: 'faith', big: 1, rest: HOLY_REST, deeds: ['gift', 'beast', 'turn'].filter(x => !RAISE_ACTS.includes(x)),
    nom: H.word, acc: H.acc, gen: H.gen, done: H.done, good: 'Теперь у вашей веры есть своё место', give: H.give,
    hide: (S, a, g) => { const f = faithOf(S, g.faith); return !f || f.base !== base; },
    no: (S, a, g) => holyMine(g) ? 'у вашей веры уже есть своё место' : '',
    ask(S, a, g) { const f = faithOf(S, g.faith), P = townPriest(S, g); return f && faithZealous(f) && P && P !== a && ((a.piety || 0) < 0.4 || a.faith !== g.faith) ? [0.55, `${P.name} говорит, что вождь забыл богов`] : g.shrine ? [0.28, `${H.god} молятся где придётся`] : null; },
    look: (S, a, g, p, C) => H.look(S, g, p, C),
    line(S, g, b) {
      if (b.faith && b.faith !== g.faith) return 'Здесь молились при старой вере. Кто-то всё ещё приходит по ночам.';
      if (b.out) return 'Огонь погас. Все ходят мимо и смотрят в землю.';
      const n = g.members.filter(id => { const m = S._a.get(id); return m && m.faith === g.faith && (m.piety || 0) > 0.5; }).length; return n ? `Сюда ${pl(n, 'ходит', 'ходят', 'ходят')} ${n}: те, кто верит всерьёз.` : 'Приходят по праздникам и когда страшно.';
    },
    acts(S, a, g, b, no, wait) {
      if (b.faith && b.faith !== g.faith) return []; const P = townPriest(S, g), f = faithOf(S, g.faith), T = cultOf(S, g).taboo === 'goat';
      if (a.faith !== g.faith) return [{ act: 'turn', label: `Принять ${faithCase(f, 'acc')}`, sub: 'При всех. Свои поверят больше, а те, с кем вы молились раньше, отвернутся', no }];
      const bread = b.out ? `Разжечь снова: бревно и ${fmtM(HOLY_GIFT)} хлеба` : `${fmtM(HOLY_GIFT)} из общего хлеба. ${P && P !== a ? `${P.name} это увидит` : 'Увидят все'}`;
      return [{ act: 'gift', label: b.out ? 'Разжечь огонь заново' : `Отнести ${H.god} хлеба`, sub: bread, no: no || wait || (g.treasury < g.members.length + HOLY_GIFT ? 'хлеба самим мало' : b.out && g.wood < 1 ? 'дров нет' : '') },
        T ? { act: 'beast', label: `Отнести ${H.god} мёда`, sub: 'Козу у вас не едят и богам не дают. Мёда уйдёт две меры', no: no || wait || ((g.honey || 0) < 2 ? 'мёда мало' : '') }
          : { act: 'beast', label: `Отдать ${H.god} козу`, sub: 'Большой дар: его запомнят и люди, и жрец', no: no || wait || ((g.goats || 0) < 2 ? 'коз почти не осталось' : '') }];
    },
    use(S, a, g, b, o) {
      const f = faithOf(S, g.faith), P = townPriest(S, g), F = townFolk(S, a, g), own = F.filter(m => m.faith === g.faith), rest = F.filter(m => m.faith && m.faith !== g.faith);
      if (o.act === 'turn') {
        const was = faithOf(S, a.faith), left = F.filter(m => m.faith === a.faith); const ev = log(S, 'faith', `${a.name}, вождь «${g.name}», принимает ${faithCase(f, 'acc')}`, b.x, b.y, f.hue, { who: [a.id], gs: [g.id], why: was ? `Раньше ${fem(a, 'он держался', 'она держалась')} ${faithCase(was, 'gen')}.` : 'До сих пор вождь молился сам по себе.' });
        joinFaith(S, a, g.faith, 'village', ev.id); a.piety = Math.max(a.piety || 0, 0.45); for (const m of own) bump(m, a, 0.1); for (const m of left) { bump(m, a, -0.16); m.res = Math.min(1, (m.res || 0) + 0.05); }
        if (P && P !== a) { bump(P, a, 0.2); g.priestCool = Math.max(g.priestCool || 0, S.tick + 360); }
        return { said: `${P && P !== a ? `${P.name} ${fem(P, 'обнял', 'обняла')} вас при всех.` : 'Вас обняли при всех.'}${left.length ? ` ${left.slice(0, 2).map(m => m.name).join(' и ')} ${left.length > 1 ? 'стояли' : fem(left[0], 'стоял', 'стояла')} поодаль и ${left.length > 1 ? 'ушли первыми' : fem(left[0], 'ушёл первым', 'ушла первой')}.` : ''}` };
      }
      const big = o.act === 'beast' ? 1.7 : 1, lit = b.out, cold = (a.piety || 0) < 0.45; if (o.act === 'gift') { g.treasury -= HOLY_GIFT; if (lit) { g.wood -= 1; delete b.out; } } else if (cultOf(S, g).taboo === 'goat') g.honey -= 2; else g.goats -= 1;
      a.piety = clamp((a.piety || 0.3) + 0.09 * big, 0, 1); g.legit = Math.min(1, (g.legit || 0.5) + 0.02 * big); b.show = S.tick + 1;
      for (const m of own) { bump(m, a, (0.03 + 0.05 * (m.piety || 0.4)) * big); m.res = Math.max(0, (m.res || 0) - 0.04 * big); m.piety = clamp((m.piety || 0.4) + 0.02 * big, 0, 1); } for (const m of rest) m.res = Math.min(1, (m.res || 0) + 0.025);
      if (P && P !== a) { bump(P, a, 0.1 * big); g.priestCool = Math.max(g.priestCool || 0, S.tick + Math.round(300 * big)); }
      const ev = note(S, 'faith', `${a.name} приносит дар ${H.god} в «${g.name}»`, b.x, b.y, f.hue, { who: [a.id], gs: [g.id], why: o.act === 'beast' ? 'Дар большой: деревня говорит о нём неделю.' : 'Хлеб взяли из общего запаса, и никто не возразил.' }); bio(S, a, 'faith', `Приносит дар ${H.god}`, ev.id);
      return { said: `${lit ? 'Огонь занялся с третьего раза. Все выдохнули. ' : ''}${townSay(S, `holy:${o.act}`, HOLY_SAY[H.k])}${P && P !== a && cold && faithZealous(f) ? ` ${P.name} сегодня о вас ни слова дурного.` : ''}${rest.length && big > 1 ? ` ${rest[0].name} ${fem(rest[0], 'смотрел', 'смотрела')} издали.` : ''}` };
    },
    visit: { k: 'holy', n: 4, who: (S, g, m, b) => m.faith === (b.faith || g.faith) && ((m.piety || 0) > 0.5 || m.job === 'pray'), when: () => true, at: -35, long: 45 },
    born(S, L, g, b) { b.faith = g.faith; for (const id of g.members) { const m = S._a.get(id); if (m && m.faith === g.faith) m.piety = clamp((m.piety || 0.4) + 0.04, 0, 1); } },
    month(S, a, g, b) {
      if (b.faith !== g.faith) return;
      if (H.k === 'holyfire' && !b.out) {
        if ((g.wood || 0) >= 1) g.wood -= 1;
        else { b.out = S.tick; for (const m of townFolk(S, a, g)) if (m.faith === g.faith) { m.res = Math.min(1, (m.res || 0) + 0.06 * (m.piety || 0.5)); bump(m, a, -0.05); } note(S, 'faith', `В «${g.name}» погас неугасимый огонь`, b.x, b.y, g.hue, { gs: [g.id], why: 'Дров в общем запасе не осталось.' }); townTell(S, a, g, b, 'Неугасимый огонь погас', 'Неугасимый огонь погас', 'Дрова кончились ночью. Жрец говорит, что виноваты не дрова.'); return; }
      }
      for (const m of townFolk(S, a, g)) if (m.faith === g.faith) m.res = Math.max(0, (m.res || 0) - 0.01);
    },
    log: (S, L, g) => [`«${g.name}» ставит ${H.acc}`, `Деревня держится ${faithCase(faithOf(S, g.faith), 'gen')}, и теперь у веры есть своё место.`],
    vote(S, g, m, add) { if (m.faith === g.faith) add(0.12 + 0.5 * ((m.piety || 0.4) - 0.2), 'боги ждут'); else add(-0.3, 'не наши боги'); }
  });
}

/* --- the prayer house of the others --- */
const alienSafe = b => b.safe || 0;
commonAdd('otherhouse', {
  K: { fp: [6, 6], wood: 4, need: 16, life: 26, word: 'молельня пришлых', place: ['edge'] }, sect: 'faith', big: 1, rest: 120, deeds: ['guard', 'stand'],
  nom: 'молельня пришлых', acc: 'молельню пришлых', gen: 'молельни пришлых', done: 'молельня пришлых стоит', good: 'Те, кто молится иначе, больше не прячутся',
  give: (S, g) => { const A = townAlien(S, g); return A ? `${A.L.length} ${pl(A.L.length, 'человек держится', 'человека держатся', 'человек держатся')} ${faithCase(A.f, 'gen')} и ${pl(A.L.length, 'молится', 'молятся', 'молятся')} дома, шёпотом. Свой угол — и они останутся. Не всем в деревне это понравится.` : 'Свой угол для тех, кто молится иначе.'; },
  hide: (S, a, g) => { const A = townAlien(S, g); return !faithOf(S, g.faith) || !A || A.L.length < 2; },
  ask(S, a, g) { const A = townAlien(S, g), n = A ? A.L.filter(m => m !== a).length : 0; return n >= 2 ? [0.3 + Math.min(0.3, n * 0.05), `${A.L.filter(m => m !== a).slice(0, 2).map(m => m.name).join(' и ')} молятся тайком`] : null; },
  look(S, a, g, p, C) { const sh = holyMine(g) || g.builds.find(b => b.kind === 'shrine' && b.state !== 'ruin'), q = sh ? dist(sh, p) : 1e9; if (sh) C.say(q > 45, 'от святилища далеко: глаза никому не мозолит', 'рядом со святилищем: жрец этого не простит'); else C.say(C.d > 30, 'в стороне, где тихо', 'на виду у всех'); },
  line(S, g, b) { const n = g.members.filter(id => (S._a.get(id) || {}).faith === b.faith).length; return n ? `Сюда ${pl(n, 'ходит', 'ходят', 'ходят')} ${n}. ${alienSafe(b) > S.tick ? 'Вы сказали при всех: их не трогать.' : 'По вечерам оглядываются.'}` : 'Дверь заперта: молиться больше некому.'; },
  acts(S, a, g, b, no, wait) {
    const L = townFolk(S, a, g).filter(m => m.faith === b.faith), f = faithOf(S, g.faith), P = townPriest(S, g), cross = f && faithZealous(f) && P && P !== a; if (!L.length) return [];
    return [{ act: 'guard', label: 'Сказать при всех: их не трогать', sub: cross ? `Год никто не посмеет. ${P.name} будет зол${fem(P, '', 'а')}` : 'Год никто не посмеет', no: no || (alienSafe(b) > S.tick + 60 ? 'слово ещё в силе' : wait) },
      { act: 'stand', label: 'Прийти и постоять у двери', sub: a.faith === b.faith ? 'Это и ваша вера' : 'Вы не их веры, но пришли', no: no || wait }];
  },
  use(S, a, g, b, o) {
    const F = townFolk(S, a, g), L = F.filter(m => m.faith === b.faith), f = faithOf(S, g.faith), Z = faithZealous(f) ? F.filter(m => m.faith === g.faith && (m.piety || 0) > 0.55) : [], P = townPriest(S, g), k = o.act === 'guard' ? 1 : 0.8;
    if (o.act === 'guard') b.safe = S.tick + 360;
    for (const m of L) { bump(m, a, 0.15 * k); m.res = Math.max(0, (m.res || 0) - 0.08); } for (const m of Z) bump(m, a, -0.07 * k); if (P && P !== a && faithZealous(f)) bump(P, a, -0.08);
    return { who: L[0].id, said: o.act === 'guard' ? `${L[0].name} ${fem(L[0], 'поклонился', 'поклонилась')} так низко, что стало неловко.${Z.length ? ` ${Z[0].name} ${fem(Z[0], 'сплюнул', 'сплюнула')} под ноги и ${fem(Z[0], 'ушёл', 'ушла')}.` : ' Остальные пожали плечами: и так никого не трогали.'}` : `Пели тихо и на незнакомый лад. ${L[0].name} ${fem(L[0], 'подвинулся', 'подвинулась')}, чтобы вам было где стоять.${Z.length && a.faith !== b.faith ? ' К вечеру об этом знала вся деревня.' : ''}` };
  },
  visit: { k: 'holy', n: 4, who: (S, g, m, b) => m.faith === b.faith, when: () => true, at: -20, long: 45 },
  born(S, L, g, b) { const A = townAlien(S, g); if (A) b.faith = A.id; },
  month(S, a, g, b) {
    const F = townFolk(S, a, g), L = F.filter(m => m.faith === b.faith), f = faithOf(S, g.faith), boss = g.leader === a.id; if (!f || b.faith === g.faith) return;
    for (const m of L) { m.res = Math.max(0, (m.res || 0) - 0.05); if (boss) bump(m, a, 0.03); }
    for (const o of S.groups) if (o !== g && !o.dead && o.faith === b.faith) { const K = key(g.id, o.id); if (S.hostility[K]) S.hostility[K] = Math.max(0, S.hostility[K] - 0.012); }
    const Z = F.filter(m => m.faith === g.faith && (m.piety || 0) > 0.55); if (faithZealous(f)) for (const m of Z) m.res = Math.min(1, (m.res || 0) + 0.008 * ZEAL_N[f.zeal]);
    const p = alienSafe(b) > S.tick || !faithZealous(f) || !Z.length ? 0 : f.stance === 'hostile' ? 0.05 : f.zeal === 'fanatic' ? 0.025 : 0.006; if (!p || !L.length || dramaRoll(S, `alien:${b.id}`) >= p) return;
    // a torch at night: he who did it is known by morning
    const W = Z.slice().sort((x, y) => (y.piety || 0) - (x.piety || 0) || x.id - y.id)[0]; b.state = 'ruin'; b.burned = S.tick; refreshBuildViews(g);
    const ev = log(S, 'faith', `В «${g.name}» ночью сожгли молельню пришлых`, b.x, b.y, g.hue, { who: [W.id, ...L.slice(0, 3).map(m => m.id)], gs: [g.id], why: `${f.name} — вера ${FAITH_CHAR.zeal.words[f.zeal]} и ${FAITH_CHAR.stance.words[f.stance]}. Сажа на руках у одного человека: это ${W.name}.` });
    for (const m of L.slice(0, 4)) { bond(S, m, W, 'enemy', `${fem(W, 'сжёг', 'сожгла')} нашу молельню`, 0.5, false, ev.id); m.res = Math.min(1, (m.res || 0) + 0.1); if (boss) bump(m, a, -0.06); }
    townTell(S, a, g, b, 'Молельню пришлых сожгли', 'Ночью сожгли молельню пришлых', `Сажа на рукавах у одного человека: ${W.name}. Пришлые смотрят на вас и ждут.`);
  },
  log: (S, L, g) => { const A = townAlien(S, g); return [`«${g.name}» даёт место чужой молитве`, A ? `В деревне ${A.L.length} ${pl(A.L.length, 'человек держится', 'человека держатся', 'человек держатся')} ${faithCase(A.f, 'gen')}. Теперь у них есть своя дверь.` : 'Пусть молятся, как умеют.']; },
  vote(S, g, m, add) {
    const A = townAlien(S, g), f = faithOf(S, g.faith), q = m.piety || 0.4; if (A && m.faith === A.id) return add(0.6, 'будет где помолиться');
    if (f) { add(f.zeal === 'fanatic' ? -0.7 * q : f.zeal === 'zealous' ? -0.4 * q : 0.06, f.zeal === 'warm' ? 'пусть молятся' : 'чужих богов к себе не пускают'); add(f.stance === 'hostile' ? -0.3 : f.stance === 'open' ? 0.2 : 0, f.stance === 'open' ? 'пусть молятся' : 'чужих богов к себе не пускают'); }
    if (A && A.L.some(x => kin(x, m))) add(0.35, 'там и наша родня');
  }
});

/* --- the stone of names --- */
const STONE_WHO = { founding: 'Здесь помнят тех, кто пришёл первым', fallen: 'Здесь помнят тех, кто не вернулся', harvest: 'Здесь помнят тех, кто кормил' };
const STONE_FELL = new Set(['war', 'battle', 'raid', 'feud', 'duel', 'brawl', 'killed', 'drown', 'lostAtSea']);
// whose name may be cut: the dead of this village and the parents and spouses of those who live here
function stoneNames(S, a, g, b) {
  const cut = new Set((b && b.names || []).map(x => x.id)), day = cultOf(S, g).day, mem = g.members.map(id => S._a.get(id)).filter(Boolean), out = [], seen = new Set();
  for (const d of [...Object.values(S.shades || {}), ...(S.legends || [])]) {
    if (cut.has(d.id) || seen.has(d.id) || d.why === 'emigr' || S.tick - d.died > 360 * 60) continue; seen.add(d.id);
    const near = mem.filter(m => m.mother === d.id || m.father === d.id || d.spouse === m.id || d.mother === m.id || d.father === m.id), here = d.group === g.name; if (!here && !near.length) continue;
    const foes = mem.filter(m => m.bonds && m.bonds[d.id] && BOND_W[m.bonds[d.id][0]] < 0), led = (d.bio || []).some(x => x[1] === 'leader' || x[1] === 'found'), fell = STONE_FELL.has(d.why);
    out.push({ d, near, foes, led, fell, v: near.length + (near.includes(a) ? 1.5 : 0) + (led ? 2 : 0) + (day === 'fallen' && fell ? 3 : day === 'founding' && led ? 2 : 0) + (here ? 0.5 : 0) });
  }
  return out.sort((x, y) => y.v - x.v || y.d.died - x.d.died || x.d.id - y.d.id).slice(0, 3);
}
commonAdd('namestone', {
  K: { fp: [6, 6], wood: 0, stone: 3, need: 12, life: null, word: 'памятный камень', place: ['road'] }, sect: 'faith', big: 1, rest: 150, deeds: ['name'],
  nom: 'памятный камень', acc: 'памятный камень', gen: 'памятного камня', done: 'памятный камень стоит', good: 'Мёртвых теперь помнят по именам',
  give: (S, g) => `${STONE_WHO[cultOf(S, g).day]}. Чьё имя вырезать, решаете вы. ${cultOf(S, g).names === 'ancestors' ? 'Детей у вас называют в честь предков: имена читают вслух.' : 'Детей у вас называют по-новому, а старые имена останутся на камне.'}`,
  ask(S, a, g) { const n = stoneNames(S, a, g, null).length; return n >= 2 ? [0.32 + (cultOf(S, g).day === 'fallen' ? 0.15 : 0), 'мёртвых помнят, а имён нигде нет'] : null; },
  look(S, a, g, p, C) { C.say(C.d < 45, 'мимо не пройдёшь', 'далеко: читать будет некому'); },
  line(S, g, b) { const L = b.names || []; return L.length ? `На камне ${L.length} ${pl(L.length, 'имя', 'имени', 'имён')}: ${L.slice(-3).map(x => x.n).join(', ')}.` : `${STONE_WHO[cultOf(S, g).day]}. Камень пока пустой.`; },
  acts(S, a, g, b, no, wait) {
    const L = stoneNames(S, a, g, b); if (!L.length) return [{ act: 'name', label: 'Вырезать имя', sub: '', no: 'некого: все, кого помнят, живы' }];
    return L.map(({ d, near, foes, led, fell }) => ({ act: 'name', to: d.id, label: `Вырезать имя: ${d.name}`, sub: `${fell ? fem(d, 'Погиб', 'Погибла') : fem(d, 'Умер', 'Умерла')} ${S.tick - d.died < 360 ? 'в этом году' : `${yrs(Math.floor((S.tick - d.died) / 360))} назад`}${led ? `, ${fem(d, 'был', 'была')} вождём` : ''}. ${near.length ? `Родня: ${near.slice(0, 3).map(m => m === a ? 'вы' : m.name).join(', ')}` : 'Родни здесь не осталось'}${foes.length ? `. ${foes[0].name} не простит` : ''}`, no: no || wait || ((b.names || []).length >= 12 ? 'на камне нет места' : '') }));
  },
  use(S, a, g, b, o) {
    const x = stoneNames(S, a, g, b).find(q => q.d.id === o.to) || stoneNames(S, a, g, b)[0], { d, near, foes, fell } = x, c = cultOf(S, g), old = c.names === 'ancestors' ? 1.4 : 1, f = faithOf(S, g.faith); (b.names = b.names || []).push({ id: d.id, n: d.name, t: S.tick }); b.show = S.tick + 1;
    for (const m of near) if (m !== a) { bump(m, a, 0.18 * old); m.res = Math.max(0, (m.res || 0) - 0.1); } for (const m of foes) if (m !== a) { bump(m, a, -0.12); m.res = Math.min(1, (m.res || 0) + 0.04); }
    for (const m of townFolk(S, a, g)) bump(m, a, (c.day === 'fallen' && fell ? 0.05 : 0.02) * old); if (f && f.base === 'культ Предков') a.piety = clamp((a.piety || 0.3) + 0.05, 0, 1);
    const ev = log(S, 'rite', `На памятном камне «${g.name}» вырезают имя: ${d.name}`, b.x, b.y, g.hue, { who: [a.id, ...near.slice(0, 3).map(m => m.id)], gs: [g.id], why: sent([`так решил${fem(a, '', 'а')} ${a.name}`, near.length ? `родня: ${near.slice(0, 3).map(m => m.name).join(', ')}` : '', foes.length ? `${foes[0].name} на камень не смотрит` : '']) }); for (const m of near.slice(0, 2)) bio(S, m, 'rite', `Имя ${nameCase(d, 'genitive')} вырезают на памятном камне`, ev.id);
    const kinOne = near.find(m => m !== a);
    return { who: kinOne && kinOne.id, said: `${kinOne ? townSay(S, `stone:${d.id}`, [`${kinOne.name} ${fem(kinOne, 'провёл', 'провела')} пальцем по каждой букве. Читать ${fem(kinOne, 'он', 'она')} не умеет.`, `${kinOne.name} ничего не ${fem(kinOne, 'сказал', 'сказала')}. Вечером у вашей двери стояла крынка молока.`]) : near.length ? `Вы долго стояли у камня. Никто не подходил.` : `Родни не осталось, а имя осталось. Старики одобрили.`}${foes.length ? ` ${foes[0].name} обходит камень стороной.` : ''}` };
  },
  log: (S, L, g) => [`«${g.name}» ставит памятный камень`, `${STONE_WHO[cultOf(S, g).day]}.`],
  vote(S, g, m, add) { add(g.cult && g.cult.names === 'ancestors' ? 0.35 : 0.1, 'своих надо помнить'); if (m.age > 45) add(0.2, 'своих надо помнить'); }
});

/* --- the ring for games --- */
const gameForce = (S, m, k) => m.skill * m.energy + 0.3 * m.ambition + 0.75 * dramaRoll(S, `games:${k}:${m.id}`) - Math.max(0, m.age - 38) * 0.015;
const gameYoung = (S, a, g) => townFolk(S, a, g).filter(m => m.sex === 'm' && m.age >= 16 && m.age < 38);
function gameGuests(S, g) { return marketGuests(S, g).slice(0, 2).map(o => ({ o, m: o.members.map(id => S._a.get(id)).filter(m => m && m.sex === 'm' && m.age >= 17 && m.age < 38 && !unfree(m)).sort((p, q) => q.skill - p.skill || p.id - q.id)[0] })).filter(x => x.m); }
commonAdd('games', {
  K: { fp: [14, 12], wood: 3, need: 16, life: 20, word: 'ристалище', place: ['edge'] }, sect: 'folk', big: 1, rest: 120, deeds: ['judge', 'fight'],
  nom: 'ристалище', acc: 'ристалище', gen: 'ристалища', done: 'ристалище готово', good: 'Молодым есть где мериться силой, кроме улицы',
  give: (S, g) => cultOf(S, g).pride === 'honor' ? 'Круг, где бросают друг друга наземь по правилам. У вас гордятся честью, об этом давно мечтают.' : 'Круг, где меряются силой по правилам. У вас гордятся миром, и старики спросят зачем.',
  no: (S, a, g) => gameYoung(S, a, g).length < 2 ? 'бороться некому: молодых мужчин нет' : '',
  ask(S, a, g) { const n = gameYoung(S, a, g).length; return n >= 4 && cultOf(S, g).pride === 'honor' ? [0.42, 'молодым негде показать силу'] : null; },
  look(S, a, g, p, C) { C.near(20); C.say(!C.against.length, 'кричать можно сколько влезет', 'крик под самыми окнами'); if (C.against.length) C.bad.pop(); },
  line(S, g, b) { const W = g.champion && S.tick - g.champion.t < 360 && S._a.get(g.champion.id); return W ? `Первый силач деревни — ${W.name}.${W.spouse ? '' : ' Девушки уже знают.'}` : 'По вечерам здесь возятся молодые. К набегу такие готовы лучше.'; },
  acts(S, a, g, b, no, wait) {
    const Y = gameYoung(S, a, g), Q = gameGuests(S, g), win = seasonOf(S.tick, S.climate) === 0, stop = no || wait || (win ? 'зимой земля как камень: ждите весны' : Y.length < 2 ? 'бороться некому' : g.treasury < g.members.length + 2 ? 'на угощение нет хлеба' : ''), who = Q.length ? `Придут и чужие: ${Q.map(x => `${x.m.name} из «${x.o.name}»`).join(', ')}` : 'Только свои';
    const out = [{ act: 'judge', label: 'Устроить состязания и судить', sub: `${who}. Угощение — 2 меры из общего хлеба`, no: stop }]; if (a.age < 55) out.push({ act: 'fight', label: 'Устроить состязания и выйти самому', sub: `Победить почётно. Проиграть при всех — уж как получится${a.age > 38 ? '. Годы у вас уже не те' : ''}`, no: stop || (a.energy < 0.35 ? 'вам сперва надо отдохнуть' : '') });
    return out;
  },
  use(S, a, g, b, o) {
    const Y = gameYoung(S, a, g), Q = gameGuests(S, g), honor = cultOf(S, g).pride === 'honor', me = o.act === 'fight', all = [...Y.map(m => ({ m })), ...Q, ...(me ? [{ m: a, me: 1 }] : [])].map(x => ({ ...x, v: gameForce(S, x.m, 1) + (x.me ? 0.05 : x.o ? -0.08 : 0) })).sort((p, q) => q.v - p.v || p.m.id - q.m.id), W = all[0], R = all.find(x => x !== W && !x.me && !x.o) || all[1]; g.treasury -= 2; b.show = S.tick + 1;
    for (const x of Q) { const K = key(g.id, x.o.id); S.hostility[K] = Math.max(0, (S.hostility[K] || 0) - 0.05); }
    for (const m of Y) { bump(m, a, 0.05); m.xp.guard = Math.min(2, (m.xp.guard || 0) + 0.05); } const w = W.m; w.status += 1; w.rep = clamp((w.rep || 0) + 0.05, -1, 1); if (!W.o) g.champion = { id: w.id, t: S.tick };
    const ev = log(S, 'rite', `Состязания в «${g.name}»: побеждает ${w.name}${W.o ? ` из «${W.o.name}»` : ''}`, b.x, b.y, g.hue, { who: [w.id, a.id], gs: [g.id, ...Q.map(x => x.o.id)], why: sent([me ? W.me ? 'вождь вышел в круг сам' : 'вождь вышел в круг и проиграл' : 'судил вождь', Q.length ? 'боролись и гости' : '']) }); bio(S, w, 'games', `Побеждает на ристалище «${g.name}»`, ev.id);
    if (W.me) { a.rep = clamp((a.rep || 0) + 0.04, -1, 1); for (const m of townFolk(S, a, g)) bump(m, a, honor ? 0.06 : 0.03); return { who: R.m.id, said: `${R.m.name} ${fem(R.m, 'лежит', 'лежит')} на спине и смотрит в небо. Вы подаёте руку. ${honor ? 'Такого вождя в этой деревне ждали.' : 'Старики качают головой, но улыбаются.'}` }; }
    if (W.o) { if (honor) for (const m of Y) m.res = Math.min(1, (m.res || 0) + 0.02); return { who: w.id, said: `Всех положил ${w.name} из «${W.o.name}». ${honor ? 'Ваши молчат до утра, а потом идут тренироваться.' : 'Его проводили с пирогом. Дети теперь играют «в него».'}` }; }
    bump(w, a, 0.12); let tail = '';
    if (me) { a.status = Math.max(0, a.status - 0.3); for (const m of townFolk(S, a, g)) bump(m, a, 0.02); tail = ` Вас он бросил через бедро и сам испугался. Вы засмеялись ${fem(a, 'первым', 'первой')}, и это запомнят лучше победы.`; }
    else if (honor && R && R.m !== w && !R.o && dramaRoll(S, 'games:grudge') < 0.35) { bond(S, R.m, w, 'rival', 'положил меня на ристалище при всех', 0.35, false, ev.id); tail = ` ${R.m.name} ${fem(R.m, 'ушёл', 'ушла')}, не пожав руки.`; } else tail = R && R.m !== w ? ` ${R.m.name} ${fem(R.m, 'обнял', 'обняла')} победителя и ${fem(R.m, 'обещал', 'обещала')} отыграться.` : '';
    return { who: w.id, said: `Победил ${w.name}. Рубаха порвана, нос разбит, счастлив.${tail}` };
  },
  visit: { k: 'games', n: 5, who: (S, g, m) => m.sex === 'm' && m.age >= 15 && m.age < 32, when: s => s !== 0, at: -50, long: 80 },
  month(S, a, g, b) { if (seasonOf(S.tick, S.climate) === 0) return; for (const m of gameYoung(S, a, g)) if (m.xp && (m.xp.guard || 0) < 0.6) m.xp.guard = (m.xp.guard || 0) + 0.02; },
  log: (S, L, g) => [`«${g.name}» отводит место под ристалище`, cultOf(S, g).pride === 'honor' ? 'Здесь гордятся честью: сила должна быть видна всем.' : 'Пусть лучше борются здесь, чем дерутся за углом.'],
  vote(S, g, m, add) { const h = g.cult && g.cult.pride === 'honor'; if (m.age < 30) add(0.3, 'молодым есть где размяться'); add(h ? 0.3 : -0.2, h ? 'пусть увидят нашу силу' : 'мы не драчуны'); }
});

/* --- the stone of peace --- */
function peacePairs(S, a, g) { // the worst quarrels of the village, each once, with the reason either remembers
  const out = [], F = townFolk(S, a, g);
  for (const p of F) for (const id in p.bonds || {}) { const x = p.bonds[id], q = S._a.get(+id); if (!(BOND_W[x[0]] < 0) || x[2] < 0.2 || !q || q === a || !F.includes(q) || out.some(o => o.p === q && o.q === p)) continue; const y = q.bonds && q.bonds[p.id]; out.push({ p, q, why: x[3], v: x[2] + (y && BOND_W[y[0]] < 0 ? y[2] : 0) }); }
  return out.sort((x, y) => y.v - x.v || x.p.id - y.p.id || x.q.id - y.q.id);
}
const peaceOdds = (S, a, g, { p, q, v }) => clamp(0.42 + 0.25 * (raiseTrust(p, a) + raiseTrust(q, a)) + 0.3 * ((p.coop + q.coop) / 2 - 0.5) + (cultOf(S, g).pride === 'peace' ? 0.12 : -0.1) - 0.15 * Math.max(0, v - 0.6), 0.08, 0.92);
const peaceWord = v => v > 0.62 ? 'Скорее всего, подадут руки' : v > 0.38 ? 'Могут и помириться' : 'Вряд ли послушают';
commonAdd('peacestone', {
  K: { fp: [6, 5], wood: 0, stone: 2, need: 8, life: null, word: 'мировой камень', place: ['road'] }, sect: 'folk', big: 1, rest: 45, deeds: ['settle', 'sorry'],
  nom: 'мировой камень', acc: 'мировой камень', gen: 'мирового камня', done: 'мировой камень лёг на место', good: 'Ссорам теперь есть где кончаться',
  give: (S, g) => cultOf(S, g).pride === 'peace' ? 'Двое в ссоре кладут на него руки и говорят, что хотят. У вас гордятся миром, такой камень нужен.' : 'Двое в ссоре кладут на него руки и говорят, что хотят. У вас гордятся честью: мириться при всех придут не все.',
  ask(S, a, g) { const n = peacePairs(S, a, g).length; return n >= 3 ? [0.34 + (cultOf(S, g).pride === 'peace' ? 0.12 : 0), `ссор в деревне ${n}, а мирить негде`] : null; },
  look(S, a, g, p, C) { C.say(C.d < 40, 'на виду: слово, сказанное здесь, слышат все', 'в стороне: мириться без свидетелей не считается'); },
  line(S, g, b) { const n = b.made || 0; return n ? `Здесь помирились ${n} ${pl(n, 'раз', 'раза', 'раз')}. ${n > 3 ? 'Верх у камня уже гладкий.' : 'Камень запомнил эти руки.'}` : 'Камень холодный: рук на нём ещё не держали.'; },
  acts(S, a, g, b, no, wait) {
    const L = peacePairs(S, a, g).slice(0, 2), out = L.map(x => ({ act: 'settle', to: x.p.id, label: `Свести к камню: ${x.p.name} и ${x.q.name}`, sub: `«${ucFirst(x.why)}», — говорит ${x.p.name}. ${peaceWord(peaceOdds(S, a, g, x))}`, no: no || wait }));
    const M = townFolk(S, a, g).filter(m => m.bonds && m.bonds[a.id] && BOND_W[m.bonds[a.id][0]] < 0 && m.bonds[a.id][2] > 0.2).sort((p, q) => q.bonds[a.id][2] - p.bonds[a.id][2] || p.id - q.id)[0];
    if (M) out.push({ act: 'sorry', to: M.id, label: `Самому повиниться: ${M.name}`, sub: `«${ucFirst(M.bonds[a.id][3])}», — говорит ${M.name} о вас. При всех, вслух. Гордость пострадает`, no: no || wait });
    return out.length ? out : [{ act: 'settle', label: 'Свести двоих к камню', sub: '', no: 'мирить некого: ссор в деревне нет' }];
  },
  use(S, a, g, b, o) {
    if (o.act === 'sorry') {
      const m = S._a.get(o.to), B = m.bonds && m.bonds[a.id]; if (B && BOND_W[B[0]] < 0) { B[2] *= 0.25; if (B[2] < 0.12) delete m.bonds[a.id]; } bump(m, a, 0.3); const honor = cultOf(S, g).pride === 'honor'; a.status = Math.max(0, a.status - (honor ? 0.8 : 0.3)); if (!honor) for (const x of townFolk(S, a, g)) bump(x, a, 0.03); b.made = (b.made || 0) + 1;
      const ev = log(S, 'case', `${a.name}, вождь «${g.name}», винится перед ${nameCase(m, 'instrumental')} на мировом камне`, b.x, b.y, g.hue, { who: [a.id, m.id], gs: [g.id], why: honor ? 'Здесь гордятся честью, и вождю это стоило дорого.' : 'Здесь гордятся миром: слово вождя весит больше, когда он умеет просить прощения.' }); bio(S, m, 'reconcile', `Мирится с вождём на камне`, ev.id);
      return { who: m.id, said: `${m.name} долго ${fem(m, 'держал', 'держала')} руку на камне. Потом поверх вашей. ${honor ? 'Кое-кто усмехнулся: вождь, а винится.' : 'Кто-то в толпе шмыгнул носом.'}` };
    }
    const L = peacePairs(S, a, g), x = L.find(y => y.p.id === o.to) || L[0]; if (!x) return { tone: 0, said: 'Камень есть, а ссориться сегодня никому не хочется.' };
    const { p, q } = x, ok = dramaRoll(S, `peace:${p.id}:${q.id}`) < peaceOdds(S, a, g, x); b.show = S.tick + 1;
    if (!ok) { for (const [m, n] of [[p, q], [q, p]]) { const B = m.bonds && m.bonds[n.id]; if (B && BOND_W[B[0]] < 0) B[2] = Math.min(1, B[2] + 0.08); } bump(p, a, -0.04); return { tone: 0, who: p.id, said: `${p.name} ${fem(p, 'положил', 'положила')} руку на камень. ${q.name} ${fem(q, 'спрятал', 'спрятала')} свою за спину. Разошлись по разным улицам.` }; }
    for (const [m, n] of [[p, q], [q, p]]) { if (m.bonds && m.bonds[n.id] && BOND_W[m.bonds[n.id][0]] < 0) delete m.bonds[n.id]; bump(m, n, 0.3); bump(m, a, 0.12); m.res = Math.max(0, (m.res || 0) - 0.06); } b.made = (b.made || 0) + 1;
    const ev = log(S, 'case', `${p.name} и ${q.name} мирятся на камне в «${g.name}»`, b.x, b.y, g.hue, { who: [p.id, q.id, a.id], gs: [g.id], why: sent([`старая обида: ${x.why}`, `${fem(a, 'свёл', 'свела')} их ${a.name}`]) }); bio(S, p, 'reconcile', `Мирится с ${nameCase(q, 'instrumental')} на мировом камне`, ev.id); bio(S, q, 'reconcile', `Мирится с ${nameCase(p, 'instrumental')} на мировом камне`, ev.id);
    return { who: p.id, said: townSay(S, `peace:say`, [`Стояли молча, пока не замёрзли руки. ${q.name} ${fem(q, 'сказал', 'сказала')}: «Ну и дураки мы». Помирились.`, `${p.name} ${fem(p, 'начал', 'начала')} вспоминать, с чего всё пошло, и ${fem(p, 'сбился', 'сбилась')}. Засмеялись оба. Помирились.`, `Руки на камне, глаза в землю. Потом ${p.name} и ${q.name} пошли чинить один забор. Без слов.`]) };
  },
  log: (S, L, g) => [`«${g.name}» кладёт мировой камень`, 'Кто в ссоре, кладёт на него руку и говорит при всех.'],
  vote(S, g, m, add) { const c = g.cult && g.cult.pride === 'peace'; add(c ? 0.4 : -0.1, c ? 'худой мир лучше ссоры' : 'мириться при всех — стыд'); if (m.age > 45) add(0.15, 'старикам надоели ссоры'); }
});
