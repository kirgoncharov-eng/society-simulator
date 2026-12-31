/* ---------- Без вас — не вы: герой не делает ничего важного без слова игрока ----------
   Measured before it was written: in 478 years of life the hero who decides left his village thirteen times, started or got
   into a drunken fight eleven times, took up a secret love twice, wrote laws, shared out the common fields, threw out his
   helpers as a chief — all by the world's dice, and the player read of it afterwards in the third person. His own wife was
   thrown down from the chief's place while he chopped wood. A life in which the great things are done by dice is not the
   player's life. So here the world's roll means «the moment has come», and the hero is asked what he does in it.
   Each hook in the world calls a will…() of this file. It answers false for everybody but a hero who decides, and the world
   goes on as it always did (a world without a hero is byte for byte the same); true means «he is asked, or has lately been
   asked: do nothing for him». What the answer does is the world's own rule, taken out into a function of its own name.
   What is chance is dramaRoll, and its odds are said on the button. Without an answer the careful thing happens. */
const WILL_COOL = { leave: 360, spouse: 360, wood: 360, call: 240, affair: 540, elope: 720, law: 540, faith: 720, cast: 180, betrayed: 360, peace: 180, priest: 120, shop: 720, last: 20 };
const WILL_FEED = 1.5, WILL_PAY = 2, WILL_FINE = 4, WILL_GIFT = 3; // grain for one who is won back; grain sent in place of a warrior; the fine that wipes out ill fame
ASK_OPT.push('go', 'talk', 'hit', 'joke', 'walk', 'tell', 'stand', 'feed', 'cede', 'hush', 'join', 'egal', 'rank', 'pay', 'keep');
ASK_DAYS.will = 2;
const willHero = (S, a) => !!(S.hero && a && deciding(S, a));
const willTimes = p => { if (p < 0.05) return 'почти никогда'; if (p > 0.95) return 'почти всегда'; const n = clamp(Math.round(p * 10), 1, 9); return `${n} ${pl(n, 'раз', 'раза', 'раз')} из десяти`; };
const willRoll = (S, key, p) => dramaRoll(S, `will:${S.hero.chN = (S.hero.chN || 0) + 1}:${key}`) < p;
const willIn = (S, id) => { const g = id != null && S._g.get(id); return g && !g.dead ? g : null; };
const willCap = s => s[0].toUpperCase() + s.slice(1);
// the question: what is asked, how long the same is not asked again
function willAsk(S, what, o, sub) {
  const W = S.hero.chW || (S.hero.chW = {}), k = sub ? `${what}.${sub}` : what;
  if (askOpen(S, 'will', x => x.what === what) || (W[k] || 0) > S.tick) return;
  W[k] = S.tick + (WILL_COOL[what] || 0) * (what === 'spouse' ? Math.min(4, Math.max(1, (S.hero.packs || {})[o.who] || 1)) : 1);
  ask(S, 'will', Object.assign({ what, sub, urgent: true, days: ASK_DAYS.will }, o));
}
// would that village take his family in today (the same terms as moveCmd)
function willTakes(S, a, g) {
  const og = a.group && S._g.get(a.group), sp = a.spouse && S._a.get(a.spouse), fam = [a].concat(sp && sp.group === a.group ? [sp] : []);
  return !!g && !g.dead && !!g.home && !(og && og.leader === a.id) && !fam.some(m => exiledBy(S, m, g.id)) && g.treasury >= (g.members.length + fam.length + kidsOf(S, a)) * 2 && !(og && (S.hostility[key(og.id, g.id)] || 0) > 0.55);
}
const willSpouseHere = (S, a) => { const sp = a.spouse && S._a.get(a.spouse); return sp && a.group && sp.group === a.group ? sp : null; };

/* --- he and the chief do not get on (61-monthly: individual exits) --- */
function willLeave(S, g, L, m) {
  if (!willHero(S, m)) return false;
  const sp = willSpouseHere(S, m), fr = friendVillage(S, m), to = fr && willTakes(S, m, fr.g) ? fr : null, p = willHears(L, m);
  const opts = [['talk', `Пойти к ${nameCase(L, 'dative')} и сказать всё в глаза`, `Услышит — станет легче обоим. Рассердится — будете в ссоре. Такой разговор выходит ${willTimes(p)}.`]];
  if (to) opts.push(['go', `Перебраться в «${to.g.name}», к ${nameCase(to.m, 'dative')}`, `Вас примут${sp ? ' всей семьёй' : ''}. Всё, что вы начали здесь, останется здесь.`]);
  opts.push(['walk', 'Уйти и жить самим по себе', `Ни общего амбара, ни соседей, ни вождя. Можно собрать таких же и поставить свою деревню или проситься к чужим.${sp ? ((sp.trust[m.id] || 0) > 0 ? ` ${sp.name} пойдёт с вами.` : ` ${sp.name} с вами не пойдёт: ${fem(sp, 'он', 'она')} вам не верит.`) : ''}`]);
  opts.push(['keep', 'Стерпеть и остаться', `Ничего не изменится, кроме вас: к плохому тоже привыкают.`]);
  willAsk(S, 'leave', { who: L.id, g1: g.id, g2: to ? to.g.id : undefined, p, def: 'keep', title: `Вам тесно под рукой ${nameCase(L, 'genitive')}`,
    why: ['вы давно недовольны порядками', `${nameCase(L, 'dative')} вы не верите`, g.take > 0.18 ? `${fem(L, 'он', 'она')} забирает себе ${P0(g.take)} общего урожая` : ''].filter(Boolean), opts });
  return true;
}
const willHears = (L, a) => clamp(0.4 + 0.4 * (L.trust[a.id] || 0) + 0.3 * ((L.coop || 0.5) - 0.3) + 0.2 * (a.rep || 0), 0.2, 0.85);
// his wife (or her husband) is the one who will not stay
function willSpouse(S, g, L, m) {
  const a = m.spouse && S._a.get(m.spouse); if (!willHero(S, a) || a.group !== g.id) return false;
  const p = clamp(0.4 + 0.5 * (m.trust[a.id] || 0), 0.15, 0.9), he = fem(m, 'он', 'она');
  const Q = S.hero.packs || (S.hero.packs = {}), n = Q[m.id] || 0; if (!askOpen(S, 'will', x => x.what === 'spouse') && ((S.hero.chW || {}).spouse || 0) <= S.tick) Q[m.id] = n + 1;
  willAsk(S, 'spouse', { who: m.id, g1: g.id, p, def: 'talk', title: [`${m.name} собирает вещи: ${he} уходит из «${g.name}»`, `${m.name} снова вяжет узел. Прошлый так и не развязали до конца`, `Узел ${nameCase(m, 'genitive')} стоит у двери третью неделю, и сегодня ${he} его поднимает`][Math.min(2, n)],
    why: [L === a ? `${fem(m, 'вашему мужу', 'вашей жене')} не по душе, как вы правите` : `${fem(m, 'ваш муж', 'ваша жена')} не ладит с вождём ${nameCase(L, 'instrumental')}`, (m.trust[a.id] || 0) > 0.3 ? 'вам верит' : (m.trust[a.id] || 0) < 0 ? 'и вам верит мало' : ''].filter(Boolean),
    opts: [['talk', `Просить ${fem(m, 'его', 'её')} остаться`, `Послушает ${willTimes(p)}. Нет — уйдёт ${fem(m, 'один', 'одна')}.`],
      ...(g.leader === a.id ? [] : [['go', 'Уйти вместе', 'Ни общего амбара, ни соседей. Зато вдвоём.']]),
      ['walk', `Отпустить ${fem(m, 'его', 'её')}`, `${willCap(he)} уйдёт ${fem(m, 'один', 'одна')} и запомнит, что вы не остановили.`]] });
  return true;
}
// one goes out of the village because of its chief: the world's own exit, for the hero and his wife
function willExit(S, g, m, L) {
  const ev = note(S, 'quit', `${m.name} уходит из «${g.name}»: не ладит с вождём ${nameCase(L, 'instrumental')}`, m.x, m.y, g.hue, { who: [m.id, L.id], gs: [g.id] }).id;
  bio(S, m, 'quit', `Уходит из «${g.name}»: не ладит с вождём ${nameCase(L, 'instrumental')}`, ev); (m.quit = m.quit || {})[g.id] = S.tick;
  if (kinLeftIn(S, m, g)) returnGoal(S, m, g, L, ev, 'quit');
  leave(S, m, 'move'); if (S.hero) aloneDay(S);
}

/* --- there is nothing to burn, the family is going to where the forest is (57-woodland) --- */
function willWood(S, g, dest, ms, H) {
  const a = ms.find(m => willHero(S, m)); if (!a) return false; const sp = ms.find(m => m.id === a.spouse);
  willAsk(S, 'wood', { who: ms.find(m => m !== a && m.age >= 15)?.id ?? g.leader, g1: g.id, g2: dest.id, fam: ms.map(m => m.id), head: H.id, def: 'keep', title: `Топить нечем. Перебраться в «${dest.name}»?`,
    why: [`${g.coldRun} ${pl(g.coldRun, 'месяц', 'месяца', 'месяцев')} подряд в «${g.name}» не хватает дров`, `возле «${dest.name}» ещё стоит лес`, ...(sp ? [`${fem(sp, 'ваш муж', 'ваша жена')} ${sp.name} уйдёт с вами`] : [])],
    opts: [['go', `Перебраться в «${dest.name}»`, 'Там будет чем топить. Дом и соседи останутся здесь.'], ['keep', 'Остаться и мёрзнуть', 'Дом, соседи и начатые дела при вас. Холод тоже.']] });
  return true;
}

// Who has called and what was true then. «Родня зовёт вас в «Совет Дарриэл»» came twenty-one times to one hero who had said
// no: the same house does not call again until something has changed there or with him, and after the third no it is silent
const CALL_GAP = 720, CALL_LAST = 1440, CALL_MAX = 3;
const callFacts = (S, a, g, m) => ({ L: g.leader, per: Math.round(g.treasury / Math.max(1, g.members.length)), kids: kidsOf(S, m), low: a.wealth < 1 ? 1 : 0, one: a.spouse ? 0 : 1 });
const callKey = (g, how) => (how === 'kin' || how === 'lone' || how === 'pay' ? String(g.id) : `${how}${g.id}`);
function callNews(S, a, g, m, how) { // '' — there is nothing new to say, and they do not call
  const R = (S.hero.calls || {})[callKey(g, how)]; if (!R) return 'first'; if (how === 'split' || how === 'mate') return 'again';
  if (how === 'hire') return S.tick - R.t >= 360 ? 'again' : ''; // bread for work is offered to a hungry man as often as he is hungry
  if (R.n >= CALL_MAX || S.tick - R.t < (R.n > 1 ? CALL_LAST : CALL_GAP)) return '';
  const F = callFacts(S, a, g, m); return F.low && !R.f.low ? 'low' : F.one && !R.f.one ? 'one' : F.L !== R.f.L ? (F.L === m.id ? 'mine' : 'chief') : R.who === m.id && F.kids > R.f.kids ? 'kid' : F.per >= R.f.per + 3 ? 'rich' : '';
}

/* --- somebody calls him to another village: a friend there, kin, work for bread, or those who go away --- */
function willCall(S, a, g, m, how) {
  if (!willHero(S, a)) return false;
  const og = a.group && S._g.get(a.group); if (og && og.leader === a.id) return true;
  if (!og && S.hero.alone && S.hero.alone.from === g.id && how !== 'hire') return true; // home is asked for by its own scenes: «вас не пустят» yesterday is no invitation today
  if (askOpen(S, 'will', x => x.what === 'call') || (how === 'pay' && !willTakes(S, a, g))) return true;
  const per = x => Math.max(0, Math.round(x.treasury / Math.max(1, x.members.length))), sp = willSpouseHere(S, a), him = nameCase(m, 'genitive');
  const news = callNews(S, a, g, m, how); if (!news) return true; const C = S.hero.calls || (S.hero.calls = {}), ck = callKey(g, how), nth = (C[ck] || { n: 0 }).n, last = nth === CALL_MAX - 1 && news !== 'again', kinW = kin(a, m) ? kinWord(a, m) : '', who = kinW ? `${fem(m, 'Ваш', 'Ваша')} ${kinW} ${m.name}` : m.name, he = fem(m, 'он', 'она');
  const T = { pay: `${m.name} зовёт вас в «${g.name}»: там сытнее`, lone: `${m.name} зовёт вас жить в «${g.name}»`, kin: `${who} зовёт вас жить в «${g.name}»`, hire: nth ? `Вы снова без хлеба, а в «${g.name}» снова нужны руки` : `В «${g.name}» дают работу за еду`, split: `${m.name} уводит людей и зовёт вас с собой`, guide: `${m.name} берётся отвести вас в «${g.name}»`, mate: `${m.name} ${fem(m, 'нашёл', 'нашла')} хлеб в «${g.name}» и зовёт вас` };
  const N = { low: [`${who} знает, что у вас пусто, и зовёт в «${g.name}»`, 'прошлый отказ помнят, но хлеб важнее'], one: [`${who} не хочет, чтобы вы жили ${fem(a, 'один', 'одна')}, и зовёт в «${g.name}»`, 'в прошлый раз вы отказались, но тогда вы были не одни'.replace('не одни', fem(a, 'не один', 'не одна'))], mine: [`${who} теперь вождь «${g.name}» и зовёт вас к себе`, 'в прошлый раз решали другие. Теперь решает родня'.replace('родня', kinW ? 'родня' : he)], chief: [`В «${g.name}» новый вождь, и ${m.name} снова зовёт вас`, `прежнего вождя больше нет, теперь там ${(S._a.get(g.leader) || m).name}`], kid: [`У ${him} прибавление, и ${he} зовёт вас поближе, в «${g.name}»`, 'ребёнку нужна родня, говорят там. И лишние руки'.replace('родня', kinW ? 'родня' : 'добрые соседи')], rich: [`${who} хвалится полным амбаром «${g.name}» и опять зовёт вас`, 'с прошлого раза зерна там прибавилось'] }[news];
  const why = how === 'guide' ? [`${fem(m, 'он', 'она')} водит путников к деревням и берёт за дорогу долю зерна`, `в амбаре «${g.name}» ${per(g)} ${pl(per(g), 'мера', 'меры', 'мер')} на человека`] : how === 'mate' ? [`${m.name} — ${homeWord(a, m) || fem(m, 'ваш', 'ваша')}, и дома было нечего есть`, `в «${g.name}» дают работу за еду`] : how === 'split' ? [og ? `в «${og.name}» раскол` : '', `за ${fem(m, 'ним', 'ней')} уходят в «${g.name}»`, (a.trust[m.id] || 0) > 0.15 ? `вы верите ${nameCase(m, 'dative')}` : ''] : [og && per(og) >= per(g) ? 'там каждому достаётся больше, чем у вас' : `в амбаре «${g.name}» ${per(g)} ${pl(per(g), 'мера', 'меры', 'мер')} на человека${og ? `, у вас ${per(og)}` : ''}`, og ? '' : 'сейчас вы живёте без деревни', how === 'hire' ? 'у вас самих есть нечего' : ''];
  willAsk(S, 'call', { who: m.id, g1: og ? og.id : undefined, g2: g.id, how, def: how === 'hire' ? 'go' : 'keep', title: N ? N[0] : T[how], last: last ? 1 : undefined, why: [N ? N[1] : '', ...why.filter(x => !N || !/больше, чем у вас|живёте без деревни/.test(x)), last ? 'зовут третий раз. Четвёртого не будет' : ''].filter(Boolean),
    opts: [['go', how === 'split' ? `Уйти с ${fem(m, 'ним', 'ней')}` : `Перебраться в «${g.name}»`, og ? `${sp ? `${sp.name} пойдёт с вами. ` : ''}Дом и начатые дела останутся здесь.` : 'Соседи, общий амбар и чужой вождь.'],
      ['keep', og ? 'Остаться' : 'Жить одному, как жили'.replace('одному', fem(a, 'одному', 'одной')), how === 'split' ? `Вы останетесь, а ${m.name} запомнит, что вы не пошли.` : og ? `${him ? `Скажете ${nameCase(m, 'dative')} «спасибо, нет».` : ''}` : 'Ни амбара, ни вождя.']] }, how === 'split' ? `split${g.id}` : '');
  if (askOpen(S, 'will', x => x.what === 'call' && x.g2 === g.id && x.t === S.tick)) C[ck] = { n: nth + 1, t: S.tick, who: m.id, f: callFacts(S, a, g, m) };
  return true;
}

// those who leave the village call the hero if he leans to the one who leads them away
function willSplit(S, g, L, ch, to) {
  const a = S.hero && S._a.get(S.hero.id); if (!willHero(S, a) || !to || to.dead || a.group !== g.id || g.leader === a.id || !(leanOf(S, L, ch, a) > 0 || willNear(S, a, ch))) return;
  willCall(S, a, to, ch, 'split');
}

/* --- the cups at a feast (57-beer, brawl) --- */
const willLaid = (S, a) => { a.rite = { x: a.x, y: a.y, until: S.tick + 7 }; }; // beaten: a week at home, no work
const willWin = (a, o) => clamp(0.5 + 0.3 * ((a.energy || 0.5) - (o.energy || 0.5)) + (a.job === 'guard' ? 0.1 : 0) - (o.job === 'guard' ? 0.1 : 0) - Math.max(0, a.age - 40) * 0.01, 0.25, 0.75);
function willBrawl(S, g, p, q, x, kind, ev) {
  const a = willHero(S, p) ? p : willHero(S, q) ? q : null; if (!a) return false;
  const o = a === p ? q : p; if (askOpen(S, 'will', y => y.what === 'brawl' || y.what === 'peace')) return true; // one such minute at a feast
  const win = willWin(a, o), jest = clamp(0.45 + 0.4 * (a.rep || 0) + 0.02 * Math.min(10, a.status || 0) + 0.3 * (o.trust[a.id] || 0), 0.2, 0.85);
  const old = x && x[3] ? (a === p ? `старая ссора: ${o.name} ${x[3]}` : `${o.name} помнит старую ссору`) : 'повода нет: слово за слово';
  willAsk(S, 'brawl', { who: o.id, g1: g.id, win, jest, old: old, kd: kind, ev, def: 'walk', title: a === p ? `${o.name} при всех смеётся над вами` : `${o.name} под хмелем лезет на вас с кулаками`,
    why: [kind === 'tavern' ? 'вы сидите в корчме' : `идёт ${BEER_KIND[kind] || 'пир'}, пиво уже развязало языки`, old, 'все замолчали и смотрят на вас'],
    opts: [['hit', a === p ? 'Ударить' : 'Дать сдачи', `Вы возьмёте верх ${willTimes(win)}: станут уважать. Не возьмёте — сляжете на неделю. И один раз из двадцати такой удар убивает.`],
      ['joke', 'Отшутиться', `Засмеются все, и ссоре конец: так выходит ${willTimes(jest)}. Не выйдет — получите первым.`.replace('первым', fem(a, 'первым', 'первой'))],
      ['walk', 'Встать и уйти', 'Никто не пострадает. Назавтра скажут, что вы испугались.']] });
  return true;
}

/* --- a love beside the marriage (56-secrets) --- */
function willAffair(S, p, q, betrayed) {
  const a = willHero(S, p) ? p : willHero(S, q) ? q : null; if (!a) return false;
  const o = a === p ? q : p, sp = a.spouse && S._a.get(a.spouse), os = o.spouse && S._a.get(o.spouse), hi = fem(o, 'ему', 'ей');
  willAsk(S, 'affair', { who: o.id, betrayed, def: 'keep', title: `${o.name} ждёт вас ночью у реки`,
    why: [`вы давно дороги друг другу`, sp ? `дома ${homeWord(a, sp).replace(/^ваш[аи]? /, '')} ${sp.name}${(a.trust[sp.id] || 0) < 0 ? ', и дома холодно' : ''}` : '', os ? `у ${nameCase(o, 'genitive')} тоже есть ${fem(os, 'муж', 'жена')} — ${os.name}` : ''].filter(Boolean),
    opts: [['go', 'Прийти', `Это будет тайна, а тайны в деревне живут недолго.${sp ? ` Узнает ${sp.name} — дома будет беда.` : ''}${os ? ` Узнает ${os.name} — может дойти до крови.` : ''}`],
      ['keep', 'Не прийти', `${o.name} поймёт. Со временем отболит у обоих.`],
      ...(sp ? [['tell', `Не прийти и всё рассказать дома`, `${sp.name} станет верить вам больше. ${o.name} не простит.`]] : [])] });
  return true;
}

/* --- the village takes a new faith (57-faith); the chief drives him out for his ill fame (61-monthly) --- */
function willFaith(S, g, a, fid, ev) {
  if (!willHero(S, a) || !a.faith || a.faith === fid) return false;
  const f = faithOf(S, fid), old = faithOf(S, a.faith), sp = willSpouseHere(S, a);
  willAsk(S, 'faith', { who: sp ? sp.id : g.leader === a.id ? undefined : g.leader, g1: g.id, fid, ev, def: 'go', title: `Деревня приняла ${f ? faithCase(f, 'acc') : 'новую веру'}. А вы?`,
    why: [old ? `вы верите по-старому: ${old.name}` : 'вы верите по-старому', sp ? `${homeWord(a, sp)} ${sp.name} смотрит на вас и ждёт` : '', f && f.stance === 'hostile' ? 'чужих эта вера не любит' : ''].filter(Boolean),
    opts: [['go', 'Принять вместе со всеми', 'Будете молиться как соседи. Старые обряды придётся оставить.'], ['keep', 'Остаться при своей вере', `Молиться будете ${fem(a, 'один', 'одна')}. Иноверцу в деревне живётся труднее${f && f.stance === 'hostile' ? ', могут и прогнать' : ''}.`]] });
  return true;
}
function willCast(S, g, L, m, creed) { // creed: driven out for another faith (57-faith)
  if (!willHero(S, m)) return false;
  const all = g.members.map(id => S._a.get(id)).filter(o => o && o !== m && o.age >= 16), ok = all.filter(o => o !== L && ((o.trust[m.id] || 0) > 0.15 || kin(o, m))), p = clamp(0.1 + 0.9 * ok.length / Math.max(1, all.length), 0.1, 0.85), rich = m.wealth >= WILL_FINE;
  willAsk(S, 'cast', { who: L.id, g1: g.id, p, creed: creed ? 1 : undefined, def: 'talk', title: `${L.name} при всех велит вам уходить из «${g.name}»`,
    why: [creed ? 'здесь не терпят чужой веры, а вы от своей не отрекаетесь' : 'о вас давно идёт дурная слава', ok.length ? `заступиться могут ${ok.slice(0, 3).map(o => o.name).join(', ')}${ok.length > 3 ? ' и другие' : ''}` : 'заступиться за вас некому', rich ? '' : `на виру нужно ${fmtM(WILL_FINE)}, у вас ${fmtM(Math.max(0, m.wealth))}`].filter(Boolean),
    opts: [...(rich ? [['pay', `Заплатить деревне виру: ${fmtM(WILL_FINE)}`, 'Старое простят. Помнить будут, но вслух не скажут.']] : []),
      ['talk', 'Просить людей заступиться', `${ok.length ? 'Встанут за вас — останетесь' : 'Может, кто-то и пожалеет'}: так выходит ${willTimes(p)}. Нет — изгонят, и назад не пустят.`],
      ['walk', `Уйти ${fem(m, 'самому', 'самой')}`, 'Без позора: ворота за вами закроют, но не навсегда.']] });
  return true;
}

/* --- he learns of his wife's lover (56-secrets, react) --- */
function willBetrayed(S, ev, a, teller, partner, lover) {
  if (!willHero(S, a) || lover === a) return false;
  const w = fem(partner, 'муж', 'жена'), win = willWin(a, lover), yrsN = Math.max(1, Math.round((S.tick - ev.t) / 360));
  willAsk(S, 'betrayed', { who: teller.id, wed: partner.id, lover: lover.id, ev: ev.id, win, def: 'keep', title: `${teller.name} шепчет вам: ${partner.name} встречается с ${nameCase(lover, 'instrumental')}`,
    why: [`${partner.name} — ${fem(partner, 'ваш муж', 'ваша жена')}`, `это тянется уже ${yrs(yrsN)}`, (lover.trust[a.id] || 0) > 0.3 ? `${nameCase(lover, 'dative')} вы верили` : '', bondW(teller, partner) < 0 || bondW(teller, lover) < 0 ? `${teller.name} ${fem(teller, 'сам', 'сама')} их не любит` : ''].filter(Boolean),
    opts: [['hit', `Найти ${nameCase(lover, 'accusative')} и бить`, `Возьмёте верх ${willTimes(win)}. Нет — сляжете на неделю. Вражда останется в любом случае.`],
      ['talk', `Поговорить с ${nameCase(partner, 'instrumental')} и простить`, `Останетесь вместе. Верить как раньше вы не сможете. ${lover.name} станет вам врагом.`],
      ['walk', `Расстаться`, `${partner.name} вам больше не ${w}. Дом останется ${fem(partner, 'ему', 'ей')}, узнают все.`],
      ['keep', 'Сделать вид, что не знаете', 'Снаружи всё останется как было. Но вы знаете, и слух пойдёт дальше.']] });
  return true;
}
/* --- the thief of the village's granary is found, and the hero is its chief --- */
function willThief(S, ev, a, teller, th, vg) {
  if (!willHero(S, a) || th === a) return false;
  const fine = Math.min(Math.max(0, th.wealth), ev.amount * 2);
  willAsk(S, 'thief', { who: th.id, g1: vg.id, ev: ev.id, tell: teller.id, def: 'pay', title: `${teller === a ? 'Вы узнали' : `${teller.name} говорит вам`}: ваш амбар ${fem(th, 'обокрал', 'обокрала')} ${th.name}`,
    why: [`пропало ${fmtM(ev.amount)} зерна`, `${fem(th, 'крал', 'крала')} от голода`, homeWord(a, th) ? `это ${homeWord(a, th)}` : '', 'как решите сейчас, так и станут судить потом'].filter(Boolean),
    opts: [['pay', 'Пусть вернёт вдвое', `В амбар вернётся ${fmtM(fine)}. Ворота перед ${fem(th, 'ним', 'ней')} не закроют.`], ['stand', 'Закрыть перед вором ворота', `${th.name} больше не войдёт в «${vg.name}». Другим неповадно, а ${fem(th, 'его', 'её')} деревня обидится.`], ['hush', 'Промолчать и простить', `${th.name} будет помнить это добро. Узнают люди — скажут, что красть у вас можно.`]] });
  return true;
}
/* --- an old quarrel at the feast: the cup is held out --- */
function willPeace(S, g, p, q, kind, ev) {
  const a = willHero(S, p) ? p : willHero(S, q) ? q : null; if (!a) return false; const o = a === p ? q : p, foe = b => (b && (b[0] === 'rival' || b[0] === 'enemy') ? b : null), mine = foe((a.bonds || {})[o.id]), theirs = foe((o.bonds || {})[a.id]); if (askOpen(S, 'will')) return true;
  willAsk(S, 'peace', { who: o.id, g1: g.id, kd: kind, ev, def: 'go', title: `${o.name} придвигает вам чарку: «Хватит нам»`,
    why: ['вы с давних пор в ссоре', mine && mine[3] ? `вы помните: «${mine[3]}»` : theirs && theirs[3] ? `${o.name} помнит: «${theirs[3]}»` : '', 'идёт пир, и все смотрят на вас двоих'].filter(Boolean),
    opts: [['go', 'Выпить мировую', 'Ссоре конец. Дружбы это не обещает.'], ['keep', 'Отодвинуть чарку', `${o.name} второй раз не предложит, и ссора станет враждой.`]] });
  return true;
}
/* --- the priest puts his word above the chief's (57-faith) --- */
function willPriest(S, g, L, P, f, cruel, godless) {
  if (!willHero(S, L)) return false; if (askOpen(S, 'will', x => x.what === 'priest')) return true;
  const all = adultsOf(S, g).filter(m => m !== L && m !== P), you = all.filter(m => (m.trust[L.id] || 0) > (m.trust[P.id] || 0) + 0.2 * (m.piety || 0.4)), p = clamp(0.1 + 0.8 * you.length / Math.max(1, all.length), 0.1, 0.85), gift = Math.min(WILL_GIFT, Math.max(0, Math.round(L.wealth)));
  willAsk(S, 'priest', { who: P.id, g1: g.id, p, gift, cruel: cruel ? 1 : 0, godless: godless ? 1 : 0, def: 'stand', title: `Жрец ${P.name} велит вам уйти: «Боги выбрали другого»`,
    why: [cruel ? 'вы брали хлеб у голодных' : L.faith !== g.faith ? 'вы держитесь чужой веры' : godless ? 'в святилище вас давно не видели' : 'вы решали, не спросив жреца', `вера здесь строгая: ${f.name}`, you.length ? `вам верят больше, чем ${fem(P, 'ему', 'ей')}: ${you.length} из ${all.length}` : `вам больше, чем ${fem(P, 'ему', 'ей')}, не верит никто`],
    opts: [['stand', 'Спорить с ним при всех'.replace('ним', fem(P, 'ним', 'ней')), `Люди встанут за вас ${willTimes(p)}. Нет — место потеряете.`],
      ...(gift >= 1 ? [['pay', `Повиниться и отдать святилищу ${fmtM(gift)}`, `Место останется за вами. Но теперь все знают, чьё слово здесь выше.`]] : []),
      ['cede', `Отдать место ${nameCase(P, 'dative')}`, `Править станет ${fem(P, 'он', 'она')}. Без драки и без позора.`]] });
  return true;
}
/* --- a trade of his own: the world would make him the keeper (57-mill, 57-meeting) --- */
const WILL_SHOP = { tavern: ['корчму', 'Через деревню ходят люди, а посидеть негде', 'вы варите лучшее пиво в деревне', 'Гости будут платить вам за пиво. Будут и долги, и драки, и хмельные до утра.'], inn: ['постоялый двор', 'Купцы и лодки идут, а ночевать негде', 'у вас есть на что начать', 'Гости будут платить за ночлег и привозить новости издалека.'], mill: ['мельницу', 'Зерна больше, чем успевают смолоть руками', 'у вас есть на что её поставить', 'Уйдёт 8 мер. Потом каждый помол будет давать вам долю, и станут шептать, что вы берёте лишнее.'] };
function willShop(S, g, a, kind) {
  if (!willHero(S, a)) return false; const W = S.hero.chS || (S.hero.chS = {}); if ((W[kind] || 0) > S.tick) return false; // he has said yes: the village builds it
  const T = WILL_SHOP[kind]; willAsk(S, 'shop', { who: g.leader === a.id ? undefined : g.leader, g1: g.id, kd: kind, def: 'keep', title: `Вас просят ${kind === 'mill' ? 'поставить' : 'открыть'} ${T[0]}`, why: [T[1].replace(/^./, c => c.toLowerCase()), T[2]],
    opts: [['go', `${kind === 'mill' ? 'Поставить' : 'Открыть'} ${T[0]}`, T[3]], ['keep', 'Отказаться', 'Забот не прибавится. Возьмётся кто-то другой или никто.']] }, kind);
  return true;
}
/* --- the village cannot feed itself any more, and all leave it (61-monthly) --- */
function willLast(S, g, best, dry) {
  const a = S.hero && S._a.get(S.hero.id); if (!willHero(S, a) || a.group !== g.id) return false; if (askOpen(S, 'will', x => x.what === 'last')) return true;
  const fr = friendVillage(S, a), to = fr && fr.g !== best && !exiledBy(S, a, fr.g.id) ? fr : null, B = S._a.get(best.leader), sp = willSpouseHere(S, a);
  willAsk(S, 'last', { who: B && B.id, g1: g.id, g2: best.id, g3: to ? to.g.id : undefined, dry: dry ? 1 : 0, def: 'go', title: `«${g.name}» больше не прокормить: люди уходят`,
    why: [dry ? 'который месяц нет воды' : 'который месяц нечего есть', `вас осталось ${g.members.length}`, `принять готовы в «${best.name}»${B ? `, там правит ${B.name}` : ''}`],
    opts: [['go', `Уйти со всеми в «${best.name}»`, 'Соседи будут прежние, а дом чужой.'], ...(to ? [['talk', `Уйти в «${to.g.name}», к ${nameCase(to.m, 'dative')}`, `Там вас знают.${sp ? ` ${sp.name} пойдёт с вами.` : ''} С остальными вы простились.`.replace('вы простились', 'придётся проститься')]] : []),
      ['walk', 'Никуда не идти и жить одним двором', `Дом останется вашим.${sp ? '' : ' Рядом не будет никого.'} Амбара и соседей больше нет.`]] });
  return true;
}

/* --- his own word becomes the village's law (44-institutions, 55-customs, 61-monthly) --- */
function willLaw(S, g, A, sub, d = {}) {
  if (!willHero(S, A)) return false;
  if (hgrHard(S) || mutOn(S)) return true; // rules, reforms and customs wait: it will be raised again when bread and his place are safe
  const L = S._a.get(g.leader), you = L === A, names = l => l.slice(0, 3).map(m => m.name).join(', ');
  const no = ['no', 'Оставить как есть', 'Ничего не изменится. Через год-другой об этом заговорят снова.'];
  let o = null;
  if (sub === 'reform') { const out = g.members.map(id => S._a.get(id)).filter(m => m && m !== A && (m.trust[A.id] || 0) < 0); if (!out.length) return false; // nobody to lose: the chief's everyday work, no question
    o = { title: 'Помощников стало больше, чем дела', why: [`в деревне ${word('entropy', Math.min(1, g.entropy / 1.6), null, true)}`, 'пока ваше слово дойдёт до последнего дома, его переврут трижды'],
    opts: [['yes', 'Снять лишних и взяться самому'.replace('самому', fem(A, 'самому', 'самой')), `Порядка станет больше. Обиженные могут уйти: вам и так не ${out.length > 1 ? 'верят' : 'верит'} ${names(out)}${out.length > 3 ? ' и другие' : ''}.`], ['no', 'Пусть остаётся как есть', 'Никто не обидится. Путаница тоже никуда не денется.']] }; }
  if (sub === 'code') { const rich = topBy(adultsOf(S, g).filter(m => m !== A), m => m.wealth, 2), just = topBy(adultsOf(S, g).filter(m => m !== A && m.norm > 0.6), m => m.status, 2); o = { title: 'О каждом дележе спорят до ночи: записать правило?', why: [`в деревне ${g.members.length} человек`, 'записанное правило кончит споры', 'переписать его потом будет трудно'],
    opts: [['egal', 'Записать: всем равные доли', `Спокойнее станет бедным. Против будут ${names(rich)}.`], ...(you ? [['rank', 'Записать: по заслугам', `Больше тем, кто больше значит, и вам тоже.${just.length ? ` Против будут ${names(just)}.` : ' Бедные этого не забудут.'}`]] : []), no] }; }
  if (sub === 'land') o = { title: 'Поделить общие поля между хозяевами?', why: [`в деревне ${g.members.length} человек и ${g.fields.length} ${pl(g.fields.length, 'поле', 'поля', 'полей')}`, 'сильные семьи хотят своё, а не общее', 'вы в числе тех, кому достанется'],
    opts: [['yes', 'Поделить', `Своё поле кормит лучше, и достанется вам. Без земли останутся ${d.out || 0}, и они вам этого не забудут.`], ['no', 'Пусть будут общими', 'Сильные поворчат. Земля останется всем.']] };
  if (sub === 'assembly') o = you ? { title: 'Созвать вече и решать вместе?', why: ['деревня устала от того, что всё решает один человек', 'люди вам верят, и просить можно сейчас'], opts: [['yes', 'Созвать вече', 'О войне и доле вы будете решать не один. Зато и свергнуть вас станет труднее.'.replace('один.', fem(A, 'один.', 'одна.'))], ['no', 'Решать самому'.replace('самому', fem(A, 'самому', 'самой')), 'Быстрее и проще. До первой большой ошибки.']] }
    : { title: 'Люди просят вас сказать за них: «Нужно вече»', why: [`сейчас всё решает ${L.name}`, 'вас в деревне слушают'], opts: [['yes', 'Сказать это при всех', `О войне и доле станут решать вместе. ${L.name} вам этого не простит.`], ['no', 'Промолчать', 'Всё останется как было. Скажет кто-то другой или никто.']] };
  if (sub === 'dissolve') o = { title: 'Разогнать вече и править одному?'.replace('одному', fem(A, 'одному', 'одной')), why: ['у вас своя дружина, и спорить с ней некому', 'вече мешает вам решать быстро'], opts: [['yes', 'Разогнать', `Решать будете вы.${d.keep ? ` ${d.keep} и другие станут вам врагами.` : ''}`], ['no', 'Пусть собираются', 'Спорить с ними долго. Зато за решение отвечают все.']] };
  if (sub === 'custom') o = { title: `Завести у себя обычай, как в «${d.from}»?`, why: [`там принято так: ${CASE_LABEL[d.kind] ? CASE_LABEL[d.kind][d.outcome] : d.outcome}`, 'соседи видят, что это работает'], opts: [['yes', 'Завести', `Так станут решать и у вас, и против вас тоже.${d.old ? ` ${d.old} и старики поворчат.` : ''}`], ['no', 'Жить по-своему', 'Каждый случай будете решать заново.']] };
  if (sub === 'debts') o = { title: 'Должники просят: прости всем долги', why: [`в кабале ${d.n} ${pl(d.n, 'человек', 'человека', 'человек')}`, 'ещё немного — и они поднимутся'], opts: [['yes', 'Простить всем', `Должники станут вам верны.${d.creds ? ` ${d.creds} ${/ и /.test(d.creds) ? 'потеряют своё и обидятся' : 'потеряет своё и обидится'}.` : ''}`], ['no', 'Долг есть долг', 'Заимодавцы довольны. Должникам терять нечего, и ждать они не станут.']] };
  if (!o) return false;
  willAsk(S, 'law', Object.assign({ who: you ? topBy(adultsOf(S, g).filter(m => m !== A), m => m.status, 1)[0]?.id : g.leader, g1: g.id, def: 'no', kd: d.kind, g2: d.g }, o), sub);
  return true;
}

/* --- the village has chosen him (20-world, succession) --- */
function willCrown(S, g, W, R, share, old, ev) {
  if (!willHero(S, W) || !R || R === W || R.group !== g.id || goalOf(W, 'power') || S.hero.aim === 'chief' || unfree(R)) return;
  willAsk(S, 'crown', { who: R.id, g1: g.id, ev, def: 'yes', title: `Деревня «${g.name}» выбрала вас главой`,
    why: [`${old.name} больше не ведёт деревню`, `за вас ${P0(share)} голосов`, `вторым был${fem(R, '', 'а')} ${R.name}`.replace('вторым', fem(R, 'вторым', 'второй'))],
    opts: [['yes', 'Принять', 'Амбар, споры, соседи и чужие обиды теперь на вас. И последнее слово тоже.'], ['cede', `Уступить место ${nameCase(R, 'dative')}`, `Будете жить как жили. ${R.name} станет вам ${fem(R, 'обязан', 'обязана')}.`]] });
}

/* --- the chief leads the village's men on a neighbour (42-war, startWar) --- */
function willMarch(S, w, A, B, LA) {
  const a = S.hero && S._a.get(S.hero.id); if (!willHero(S, a) || a === LA || !w.fighters.includes(a.id) || a.patron === LA.id) return; // a retainer has given his word already
  const n = w.fighters.length, rich = a.wealth >= WILL_PAY + 1;
  willAsk(S, 'march', { who: LA.id, w1: w.id, g1: A.id, g2: B.id, def: 'go', title: `${LA.name} ведёт людей на «${B.name}» и зовёт вас`,
    why: [`идут ${n}, вы среди них`, w.oddsE > 0.62 ? 'в деревне говорят: сил хватит' : w.oddsE < 0.45 ? 'в деревне говорят: сил мало' : 'в деревне говорят: как повезёт', `${B.members.length} ${pl(B.members.length, 'человек', 'человека', 'человек')} живёт в «${B.name}»`],
    opts: [['go', 'Идти', 'Победите — вернётесь с долей добычи и славой. Проиграете — кто-то не вернётся.'],
      ...(rich ? [['pay', `Отдать ${fmtM(WILL_PAY)} в дорогу и остаться`, 'Так тоже делают. Вождь кивнёт, но славы не будет.']] : []),
      ['keep', 'Остаться дома', `${LA.name} это запомнит, и кто-нибудь скажет, что вы струсили.`]] });
}

/* --- they will not be given to each other: two villages at odds (52-people, elope) --- */
function willElope(S, f, m) {
  const a = willHero(S, f) ? f : willHero(S, m) ? m : null; if (!a) return false;
  if (!grownPair(f, m)) return true; // nobody runs away: too young
  const o = a === f ? m : f, ga = S._g.get(a.group), go = S._g.get(o.group);
  willAsk(S, 'elope', { who: o.id, f: f.id, m: m.id, def: 'keep', title: `${o.name} шепчет: «Уйдём вдвоём»`,
    why: [`${ga ? `«${ga.name}»` : 'ваши'} и ${go ? `«${go.name}»` : 'чужие'} враждуют, свадьбы вам не дадут`, `${o.name} верит вам больше, чем своим`],
    opts: [['go', 'Бежать вместе', 'Свой дом вдали от всех. Обе деревни этого не простят.'], ['keep', 'Остаться', `Вражда однажды кончится. ${o.name} может и не дождаться.`]] });
  return true;
}

/* --- the village rises against its chief: him, his own, or another (61-monthly, coup) --- */
const willNear = (S, a, L) => !!homeWord(a, L) || bondW(a, L) > 0.3 || a.patron === L.id;
function willRise(S, g, L, ch, sup, cur, need, gripe) {
  const a = S.hero && S._a.get(S.hero.id); if (!willHero(S, a) || a.group !== g.id || a === ch || unfree(a) || tableOn(S)) return false;
  if (askOpen(S, 'will', x => x.what === 'rise') || mutOn(S) && a === L) return true;
  if (a === L && mutReady(S)) { const k = mutCan(S, ch); if (k) { mutBegin(S, k, 'rise'); return true; } } // «Против вас»: nobody rises against him out of a clear sky (58-mut)
  const you = a === L, of = Math.max(1, cur.length - 1), needN = Math.floor(Math.min(1, need) * of) + 1, turn = Math.max(1, sup.length - needN + 1), R = willSway(S, a, L, ch, sup);
  const p = willAtLeast(R.map(r => r.p), turn), dear = willNear(S, a, L), own = homeWord(a, L), cost = Math.round(R.slice(0, turn).reduce((s, r) => s + WILL_FEED + 2 * r.lean, 0) * 10) / 10, by = R.slice(0, turn).map(r => r.m.name), him = you ? 'вас' : nameCase(L, 'accusative');
  const soft = R.slice(0, 2).map(r => r.m.name).join(' и '), us = you ? 'вас' : own ? own.replace('ваш муж', 'вашего мужа').replace('ваша жена', 'вашей жены').replace('ваш отец', 'вашего отца').replace('ваша мать', 'вашей матери').replace('ваш сын', 'вашего сына').replace('ваша дочь', 'вашей дочери') : nameCase(L, 'genitive');
  const opts = [['stand', you ? 'Выйти и говорить самому'.replace('самому', fem(a, 'самому', 'самой')) : `Встать рядом с ${nameCase(L, 'instrumental')} и говорить`, `Нужно, чтобы ${pl(turn, 'передумал', 'передумали', 'передумали')} ${turn} из ${sup.length}; скорее других — ${soft}. Так выходит ${willTimes(p)}. ${you ? 'Не выйдет — место потеряете.' : `Не выйдет — ${ch.name} запомнит, где вы стояли.`}`]];
  if ((you || dear) && a.wealth >= cost + 0.5) opts.push(['feed', `Открыть свой амбар: ${fmtM(cost)}`, `Зерно ${by.length > 1 ? 'получат' : 'получит'} ${by.join(', ')}, и сход разойдётся. ${you ? `Место за вами` : `Место останется за ${nameCase(L, 'instrumental')}`}, пока не проголодаются снова.`]);
  if (you || own) opts.push(['cede', you ? `Уступить место ${nameCase(ch, 'dative')}` : `Уговорить ${nameCase(L, 'accusative')} уступить`, `Ни драки, ни мести. ${ch.name} будет у ${you ? 'вас' : 'вашей семьи'} в долгу.`]);
  if (!you && !dear) opts.push(['join', `Встать за ${nameCase(ch, 'accusative')}`, `${fem(ch, 'Он', 'Она')} победит и будет вам ${fem(ch, 'обязан', 'обязана')}. ${L.name} станет вам врагом.`]);
  if (!you) opts.push(['hush', 'Молчать', dear ? `${L.name} потеряет место и запомнит, что вы молчали.` : `${ch.name} победит. С вас никто не спросит.`]);
  willAsk(S, 'rise', { who: ch.id, w2: you ? undefined : L.id, A: R[0] && R[0].m.id, B: R[1] && R[1].m.id, g1: g.id, L: L.id, p, turn, cost, need, dear: dear || you ? 1 : 0, gripe, def: you ? 'stand' : 'hush', title: `${ch.name} поднимает деревню против ${us}`,
    why: [`за ${fem(ch, 'него', 'неё')} уже ${sup.length} из ${of}: ${sup.slice(0, 4).map(m => m.name).join(', ')}${sup.length > 4 ? ' и другие' : ''}`, willGripe(gripe, [L, ch]), you ? '' : own ? `глава деревни — ${own}` : `глава деревни — ${L.name}`].filter(Boolean), opts });
  return true;
}
// the first of what they resent, short, for the card
const willGripe = (t, who) => { const q = String(t || '').split(/[;.] ?/)[0]; return who.some(m => q.startsWith(m.name)) ? q : q.replace(/^./, c => c.toLowerCase()); };
// who of the discontented would listen to the hero: he trusts him, is of his kin, and leans only a little
function willSway(S, a, L, ch, sup) {
  return sup.map(m => { const lean = Math.max(0, leanOf(S, L, ch, m)); return { m, lean, p: clamp(0.3 + 0.55 * (m.trust[a.id] || 0) + (kin(m, a) ? 0.25 : 0) + 0.4 * bondW(m, a) + 0.2 * (a.rep || 0) - 0.6 * lean, 0.03, 0.95) }; }).sort((p, q) => q.p - p.p || p.m.id - q.m.id);
}
// the odds that at least k of them do
function willAtLeast(ps, k) { let d = [1]; for (const p of ps) { const n = new Array(d.length + 1).fill(0); d.forEach((v, i) => { n[i] += v * (1 - p); n[i + 1] += v * p; }); d = n; } return d.slice(k).reduce((s, v) => s + v, 0); }

/* --- the answers --- */
function willResolve(S, a, x, opt, late, said) {
  const o = x.who != null ? S._a.get(x.who) : null, g = willIn(S, x.g1), T = willIn(S, x.g2), St = S.stats.will || (S.stats.will = {}), k = `${x.what}.${opt}`; St[k] = (St[k] || 0) + 1;
  const gone = said('Поздно: всё уже решилось без вас', false);
  if ((x.what === 'law' || x.what === 'shop') && (opt === 'no' || opt === 'keep')) S.hero.chW[`${x.what}.${x.sub}`] = S.tick + (x.sub === 'reform' ? 1080 : 1800); // he has said no: not again next year
  if (x.what === 'bye') return byeResolve(S, a, x, opt, said); // 58-farewell
  if (x.what === 'leave') {
    if (!g || a.group !== g.id || g.leader === a.id) return gone; const L = o && o.id === g.leader ? o : S._a.get(g.leader), sp = willSpouseHere(S, a);
    if (opt === 'talk' && L) {
      if (willRoll(S, 'talk', x.p)) { a.res = Math.min(a.res, 0.3); bump(a, L, 0.35); bump(L, a, 0.12); return said(`${L.name} ${fem(L, 'выслушал', 'выслушала')} до конца, а потом ${fem(L, 'спросил', 'спросила')}, что ${fem(L, 'он', 'она')} должен изменить`.replace('она должен', 'она должна')); }
      a.res = 0.6; bump(L, a, -0.2); bond(S, L, a, 'rival', `${fem(a, 'наговорил', 'наговорила')} мне в лицо`, 0.4); return said(`${L.name} ${fem(L, 'сказал', 'сказала')}, что дверь открыта. Вы не в ладах, и теперь об этом знают оба`);
    }
    if (opt === 'go') { const r = T ? moveCmd(S, { by: a.id, to: T.id }) : { moved: false, why: 'той деревни больше нет' }; if (r.moved) return said(`Вы перебрались в «${T.name}». Старый дом видно с холма, если знать, куда смотреть`); a.res = 0.5; return said(`Не вышло: ${r.why || 'вас не приняли'}. Вы остаётесь`, false); }
    if (opt === 'walk' && L) { const with_ = sp && sp.id !== g.leader && (sp.trust[a.id] || 0) > 0 ? sp : null; willExit(S, g, a, L); if (with_ && with_.group) { bio(S, with_, 'quit', `Уходит из «${g.name}» вслед за ${fem(a, 'мужем', 'женой')} ${nameCase(a, 'instrumental')}`); (with_.quit = with_.quit || {})[g.id] = S.tick; leave(S, with_, 'move'); } return said(`Вы ушли до рассвета${with_ ? `, ${with_.name} — рядом` : ''}. Впереди остров, за спиной «${g.name}»`); }
    a.res = Math.min(a.res, 0.45); return said('Вы остались. Утром взяли топор и пошли, как всегда');
  }
  if (x.what === 'spouse') {
    if (!g || !o || o.group !== g.id || o.spouse !== a.id) return gone; const L = S._a.get(g.leader); if (!L) return gone;
    if (opt === 'talk' && willRoll(S, 'keep', x.p)) { o.res = Math.min(o.res, 0.35); bump(o, a, 0.1); return said(`${o.name} ${fem(o, 'развязал', 'развязала')} узел и ${fem(o, 'поставил', 'поставила')} воду на огонь. Больше об этом не говорили`); }
    if (opt === 'go' && g.leader !== a.id) { willExit(S, g, o, L); const h = S._g.get(a.group); if (h) { bio(S, a, 'quit', `Уходит из «${g.name}» вслед за ${fem(o, 'мужем', 'женой')} ${nameCase(o, 'instrumental')}`); (a.quit = a.quit || {})[g.id] = S.tick; leave(S, a, 'move'); } bump(o, a, 0.4); return said(`Вы ушли вдвоём. ${o.name} ни разу не ${fem(o, 'обернулся', 'обернулась')}`); }
    willExit(S, g, o, L); if (opt === 'walk') bump(o, a, -0.25); return said(`${o.name} ${fem(o, 'ушёл', 'ушла')} ${opt === 'walk' ? 'и у околицы обернулся'.replace('обернулся', fem(o, 'обернулся', 'обернулась')) : 'всё равно'}. В доме стало слышно, как скрипит дверь`);
  }
  if (x.what === 'wood') {
    if (opt !== 'go') return said('Вы остались. Зимой спали в тулупах');
    if (!g || !T || a.group !== g.id) return gone; const ms = x.fam.map(id => S._a.get(id)).filter(m => m && m.group === g.id); woodMove(S, g, T, ms, S._a.get(x.head) || a); return said(`Вы перебрались в «${T.name}». Первым делом натопили так, что открыли дверь`);
  }
  if (x.what === 'call') {
    if (opt !== 'go') { if (x.how === 'split' && o) bump(o, a, -0.2); return said(x.how === 'split' && o ? `${o.name} ${fem(o, 'ушёл', 'ушла')} без вас` : x.last && o ? `«Как знаете», — передаёт ${o.name}. Больше оттуда не зовут` : 'Вы остались там, где были'); }
    if (!T) return gone; if (x.how === 'guide' && o && o.guide) { const fee = Math.min(Math.max(0, a.wealth) * 0.3, 2); a.wealth -= fee; o.wealth += fee; o.guide.fees += fee; o.guide.led++; a.led = o.id; }
    if (!a.group) { join(S, a, T, o && o.group === T.id ? o.id : T.leader); bio(S, a, 'move', `Приходит жить в «${T.name}»`); return said(`Теперь вы живёте в «${T.name}»`); }
    const sp = willSpouseHere(S, a), hard = x.how === 'split' || x.how === 'hire', r = hard ? { moved: true } : moveCmd(S, { by: a.id, to: T.id }); if (!r.moved) return said(`Не вышло: ${r.why || 'вас не приняли'}`, false);
    if (hard) { if (!g || g.leader === a.id) return gone; (a.quit = a.quit || {})[g.id] = S.tick; join(S, a, T, o && o.group === T.id ? o.id : T.leader); if (sp && sp.role !== 'leader') join(S, sp, T, a.id); if (o) bump(o, a, 0.2); }
    return said(`Теперь вы живёте в «${T.name}»${sp && sp.group === T.id ? `, и ${sp.name} с вами` : ''}`);
  }
  if (x.what === 'brawl') {
    if (!o || !g) return gone; const src = x.ev && eventById(S, x.ev) ? [x.ev] : undefined, lose = () => { brawlDone(S, g, o, a, x.old, src, x.kd, false); willLaid(S, a); a.status = Math.max(0, a.status - 0.3); };
    if (opt === 'hit') {
      if (!willRoll(S, 'hit', x.win)) { lose(); return said(`Вы очнулись под лавкой. ${o.name} уже ${fem(o, 'пел', 'пела')} с остальными`); }
      if (willRoll(S, 'kill', 0.05)) { brawlDone(S, g, a, o, x.old, src, x.kd, true); resolveBeerDeaths(S); return said(`${o.name} ${fem(o, 'упал', 'упала')} и не ${fem(o, 'встал', 'встала')}. Музыка смолкла. Его родня уже смотрит на вас`.replace('Его', fem(o, 'Его', 'Её'))); }
      brawlDone(S, g, a, o, x.old, src, x.kd, false); a.status += 1; return said(`Один удар, и ${o.name} сел мимо лавки. Вам налили. ${o.name} вам этого не простит`.replace('сел', fem(o, 'сел', 'села')));
    }
    if (opt === 'joke') {
      if (!willRoll(S, 'joke', x.jest)) { lose(); return said(`Никто не засмеялся. А потом ${o.name} ${fem(o, 'ударил', 'ударила')}`); }
      for (const [p, q] of [[a, o], [o, a]]) { const b = p.bonds && p.bonds[q.id]; if (b && (b[0] === 'rival' || b[0] === 'enemy')) { b[2] *= 0.4; if (b[2] < 0.25) delete p.bonds[q.id]; } bump(p, q, 0.15); }
      a.rep = clamp((a.rep || 0) + 0.05, -1, 1); bio(S, a, 'reconcile', `На пиру отшучивается и мирится с ${nameCase(o, 'instrumental')}`); return said(`Первым засмеялся ${o.name}. К утру вы пели в обнимку, оба мимо`.replace('засмеялся', fem(o, 'засмеялся', 'засмеялась')).replace('Первым', fem(o, 'Первым', 'Первой')));
    }
    a.status = Math.max(0, a.status - 0.5); return said(`Вы ушли. За спиной кто-то хмыкнул. Утром все целы, и вы тоже`);
  }
  if (x.what === 'affair') {
    if (!o) return gone; const sp = a.spouse && S._a.get(a.spouse), cool = f => { for (const [p, q] of [[a, o], [o, a]]) { const b = p.bonds && p.bonds[q.id]; if (b && (b[0] === 'love' || b[0] === 'friend')) { b[2] *= f; if (b[2] < 0.25) delete p.bonds[q.id]; } } };
    if (opt === 'go') { const gg = S._g.get(a.group); if (!gg || o.group !== gg.id) return gone; affairStart(S, gg, a, o, (x.betrayed || []).filter(id => S._a.has(id))); return said(`У реки было тихо. Теперь у вас двоих есть тайна`); }
    if (opt === 'tell' && sp) { cool(0.2); bump(sp, a, 0.3); bump(o, a, -0.35); S.hero.river = { by: a.id, id: o.id, t: S.tick }; return said(`${sp.name} долго ${fem(sp, 'молчал', 'молчала')}, потом ${fem(sp, 'взял', 'взяла')} вас за руку. ${o.name} больше с вами не здоровается`); }
    cool(0.5); bump(o, a, -0.1); S.hero.river = { by: a.id, id: o.id, t: S.tick }; return said(`Вы не пришли. Утром ${o.name} ${fem(o, 'прошёл', 'прошла')} мимо и ${fem(o, 'кивнул', 'кивнула')}, как чужому`.replace('чужому', fem(a, 'чужому', 'чужой')));
  }
  if (x.what === 'faith') {
    if (!g || g.faith !== x.fid) return gone; if (opt === 'go') { joinFaith(S, a, x.fid, 'village', x.ev && eventById(S, x.ev) ? x.ev : undefined); return said('Вы стояли со всеми и повторяли новые слова. К третьему разу запомнили'); }
    sceneState(S).mem.faithAlone = { by: a.id, g: g.id, f: a.faith, t: S.tick }; // the village may come back to it (58-scenes-woods, faith.back)
    a.piety = Math.min(1, (a.piety || 0.4) + 0.2); return said('Вы остались при своём. Никто ничего не сказал, и это было слышно');
  }
  if (x.what === 'cast') {
    const L = g && S._a.get(g.leader); if (!g || a.group !== g.id || !L || L === a) return gone;
    if (opt === 'pay' && a.wealth >= WILL_FINE) { a.wealth -= WILL_FINE; g.treasury += WILL_FINE; a.rep = Math.max(-0.1, (a.rep || 0) + 0.35); return said(`Вы высыпали ${fmtM(WILL_FINE)} в общий амбар. ${L.name} ${fem(L, 'кивнул', 'кивнула')}: оставайтесь`); }
    if (opt === 'talk' && willRoll(S, 'cast', x.p)) { a.rep = Math.max(-0.25, (a.rep || 0) + 0.2); return said(`Кто-то сказал: «Пусть живёт». Потом ещё кто-то. ${L.name} ${fem(L, 'махнул', 'махнула')} рукой`); }
    if (opt === 'walk') { const sp = willSpouseHere(S, a); willExit(S, g, a, L); const w = sp && sp.id !== g.leader && (sp.trust[a.id] || 0) > 0 ? sp : null; if (w && w.group) leave(S, w, 'move'); a.rep = Math.max(-0.4, a.rep || 0); return said(`Вы ушли до того, как вас повели к воротам${w ? `. ${w.name} — с вами` : ''}`); }
    exileBad(S, g, L, a, x.creed ? 'чужая вера' : undefined); return said('Никто не поднял глаз. Ворота закрыли за вами засветло');
  }
  if (x.what === 'betrayed') {
    const ev = eventById(S, x.ev), P = S._a.get(x.wed), O = S._a.get(x.lover), who = o || O; if (!ev || ev.closed || !O || !P || P.spouse !== a.id) return gone;
    if (opt === 'hit') {
      if (willRoll(S, 'hit', x.win)) { affairOut(S, ev, a, who, P, O, 'fight'); return said(`${O.name} даже не ${fem(O, 'спросил', 'спросила')}, за что. ${P.name} дома молчит, и вы молчите`); }
      const g0 = willIn(S, a.group); a.energy = Math.max(0.1, a.energy - 0.35); willLaid(S, a); bond(S, a, O, 'enemy', `${fem(O, 'увёл', 'увела')} ${fem(P, 'мужа', 'жену')}`, 0.8, false, ev.id); bio(S, a, 'jealousy', `Узнаёт об измене ${nameCase(P, 'genitive')} с ${nameCase(O, 'instrumental')} и лезет в драку, но падает ${fem(a, 'первым', 'первой')}`, ev.id); ev.closed = true; if (g0) note(S, 'rumor', `${a.name} и ${O.name} дерутся: теперь вся «${g0.name}» знает почему`, a.x, a.y, g0.hue, { who: [a.id, O.id, P.id], gs: [g0.id], causes: [ev.id] });
      return said(`${O.name} ${fem(O, 'ударил', 'ударила')} ${fem(O, 'первым', 'первой')}. Домой вас довели чужие люди, а дверь открыла ${P.name}`.replace('открыла', fem(P, 'открыл', 'открыла')));
    }
    if (opt === 'talk') { affairOut(S, ev, a, who, P, O, 'forgive'); bump(P, a, 0.25); return said(`${P.name} ${fem(P, 'плакал', 'плакала')}, вы нет. К утру решили жить дальше`); }
    if (opt === 'walk') { affairOut(S, ev, a, who, P, O, 'leave'); return said(`Вы забрали топор и тулуп. ${P.name} не ${fem(P, 'остановил', 'остановила')}`); }
    return said(`Вы сказали: «Врут». ${who.name} ${fem(who, 'пожал', 'пожала')} плечами. За ужином вы впервые считали, сколько молчит ${P.name}`);
  }
  if (x.what === 'thief') {
    const ev = eventById(S, x.ev), who = S._a.get(x.tell) || a; if (!ev || ev.closed || !o || !g || g.leader !== a.id) return gone;
    if (opt === 'hush') { ev.closed = true; bump(o, a, 0.35); bond(S, o, a, 'debt', `${fem(a, 'простил', 'простила')} мне кражу и никому не ${fem(a, 'сказал', 'сказала')}`, 0.8, false, ev.id); g.legit = Math.max(0.1, (g.legit || 0.5) - 0.04); return said(`${o.name} ${fem(o, 'ждал', 'ждала')} суда, а вы ${fem(a, 'спросил', 'спросили')}, есть ли дома хлеб. Вопрос закрыт`.replace(/вы спросил(?=,)/, 'вы спросили')); }
    theftOut(S, ev, a, who, o, g, opt === 'stand', false); return said(opt === 'stand' ? `Ворота закрыли. ${o.name} ${fem(o, 'постоял', 'постояла')} и ${fem(o, 'ушёл', 'ушла')} по своим же следам` : `${o.name} ${fem(o, 'принёс', 'принесла')} зерно сам. Никто не помог донести`.replace('сам.', fem(o, 'сам.', 'сама.')));
  }
  if (x.what === 'peace') {
    if (!o || !g) return gone; const ends = [[a, o], [o, a]];
    if (opt === 'go') { for (const [p, q] of ends) { const b = p.bonds && p.bonds[q.id]; if (b && (b[0] === 'rival' || b[0] === 'enemy')) { b[2] *= 0.3; if (b[2] < 0.25) delete p.bonds[q.id]; } bump(p, q, 0.15); } bio(S, a, 'reconcile', `На пиру (${BEER_KIND[x.kd] || 'пир'}) мирится с ${nameCase(o, 'instrumental')} за чаркой`, x.ev && eventById(S, x.ev) ? x.ev : undefined); return said(`Выпили. ${o.name} ${fem(o, 'сказал', 'сказала')}: «Пиво дрянь». Вы согласились, и это было первое, в чём вы сошлись`); }
    for (const [p, q] of ends) bond(S, p, q, 'enemy', p === a ? 'старая ссора, и мира не вышло' : `${fem(a, 'отодвинул', 'отодвинула')} мою чарку при всех`, 0.6); bump(o, a, -0.2); return said(`${o.name} ${fem(o, 'допил', 'допила')} ${fem(o, 'сам', 'сама')}. Больше в вашу сторону не ${fem(o, 'смотрел', 'смотрела')}`);
  }
  if (x.what === 'priest') {
    const f = g && faithOf(S, g.faith); if (!g || !o || !f || g.leader !== a.id || o.group !== g.id) return gone;
    if (opt === 'pay') { const v = Math.min(x.gift, Math.max(0, a.wealth)); a.wealth -= v; g.treasury += v; if (a.faith !== g.faith) joinFaith(S, a, g.faith, 'pressure'); a.piety = Math.max(0.5, a.piety || 0); g.priestCool = S.tick + 360 * 5; g.legit = Math.max(0.1, g.legit - 0.1); return said(`Вы стояли на коленях, пока не затекли ноги. Место за вами. ${o.name} ${fem(o, 'улыбнулся', 'улыбнулась')} и ${fem(o, 'помог', 'помогла')} подняться`); }
    if (opt === 'stand' && willRoll(S, 'priest', x.p)) { g.priestCool = S.tick + 360 * 5; a.status += 1; const ev = log(S, 'arc', `${a.name} удерживает место главы «${g.name}»: деревня не послушала жреца ${nameCase(o, 'accusative')}`, a.x, a.y, g.hue, { who: [a.id, o.id], gs: [g.id], why: 'Люди верят главе больше, чем знамениям.' }).id; bond(S, o, a, 'rival', `${fem(a, 'переспорил', 'переспорила')} меня перед людьми`, 0.5, false, ev); bio(S, a, 'arc', `Удерживает место главы «${g.name}» против жреца ${nameCase(o, 'genitive')}`, ev); return said(`Вы спросили: «Кто вас кормил зимой, он или я?» ${o.name} ${fem(o, 'остался', 'осталась')} стоять ${fem(o, 'один', 'одна')}`.replace('он или я', fem(o, 'он или я', 'она или я'))); }
    if (opt === 'cede') { willCede(S, g, a, o, a, true); o.wasPriest = true; g.priestRule = true; g.priestCool = S.tick + 360 * 5; return said(`Вы отдали пояс главы. ${o.name} ${fem(o, 'надел', 'надела')} его поверх жреческого, и пояс не сошёлся`); }
    priestTakes(S, g, a, o, f, !!x.cruel, !!x.godless); return said(`Вы говорили о хлебе, ${o.name} — о небе. Слушали небо. Место больше не ваше`);
  }
  if (x.what === 'shop') { if (opt !== 'go') return said('Вы отказались. К вечеру об этом забыли все, кроме вас'); (S.hero.chS || (S.hero.chS = {}))[x.kd] = S.tick + 720; return said(`Решено. Место выбрали, брёвна возят всей деревней. Как поставят, хозяин — вы`); }
  if (x.what === 'last') {
    const B = T; if (!g || !B || a.group !== g.id) return gone; const sp = willSpouseHere(S, a), with_ = [a].concat(sp || []), name = g.name, F = opt === 'talk' && willIn(S, x.g3);
    if (opt === 'go' || opt === 'talk' && !F) { abandonDo(S, g, B, !!x.dry); return said(`Последний погасил очаг. Дорогой до «${B.name}» никто не говорил`); }
    if (F) { for (const m of with_) if (S._a.has(m.id) && m.group === g.id) join(S, m, F, F.leader); if (!g.dead) abandonDo(S, g, B, !!x.dry); return said(`У развилки разошлись. Остальные в «${B.name}», вы в «${F.name}»`); }
    for (const m of with_) if (S._a.has(m.id) && m.group === g.id) leave(S, m, 'move'); if (!g.dead) abandonDo(S, g, B, !!x.dry); return said(`Все ушли. Дым теперь только из вашей трубы, и раньше на этом месте была «${name}»`);
  }
  if (x.what === 'law') return willLawDone(S, a, x, opt, g, T, said, gone);
  if (x.what === 'crown') {
    if (opt !== 'cede') return said('Вы теперь глава. Первым к вам пришёл сосед — жаловаться на соседа');
    if (!g || !o || g.leader !== a.id || o.group !== g.id) return gone; willCede(S, g, a, o, a); return said(`Вы сказали: «Не я». ${o.name} ${fem(o, 'поклонился', 'поклонилась')} вам первым`.replace('первым', fem(o, 'первым', 'первой')));
  }
  if (x.what === 'march') {
    const w = S.wars.find(q => q.id === x.w1); if (!w || !w.fighters.includes(a.id)) return gone; if (opt === 'go') return said('Вы проверили топор и встали в строй');
    w.fighters = w.fighters.filter(id => id !== a.id); a.war = null; if (a.job === 'war') a.job = null;
    if (opt === 'pay') { const v = Math.min(WILL_PAY, Math.max(0, a.wealth)); a.wealth -= v; if (g) g.treasury += v; return said(`Вы отдали ${fmtM(v)} в дорогу и остались. На пороге долго слушали, как стихают шаги`); }
    if (o) bump(o, a, -0.25); a.rep = clamp((a.rep || 0) - 0.06, -1, 1); a.status = Math.max(0, a.status - 0.5); return said(`Вы остались. ${o ? `${o.name} не ${fem(o, 'обернулся', 'обернулась')}` : 'Никто не обернулся'}`);
  }
  if (x.what === 'elope') {
    const f = S._a.get(x.f), m = S._a.get(x.m); if (opt !== 'go') { if (o) bump(o, a, -0.1); return said(`Вы не пришли. ${o ? `${o.name} ${fem(o, 'ждал', 'ждала')} до петухов` : ''}`); }
    if (!f || !m || f.spouse || m.spouse) return gone; elope(S, f, m); return said(`Вы ушли ночью, вдвоём, с одним узлом. Обе деревни проснулись врагами`);
  }
  if (x.what === 'rise') return willRiseDone(S, a, x, opt, g, o, said, gone);
  return gone;
}
// the place goes over in peace: neither coup nor revenge, and a debt remembered
function willCede(S, g, L, ch, a, ruled) {
  if (L === a && ruled) { delete S.hero.seasonAsked; S.hero.habitWhy = 'вы больше не глава деревни'; } // the chief's work of the season is over (58-season)
  if (g.dynasty) { g.dynasty = false; g.dynName = null; g.dynLin = null; if (g.gov === 'monarch') g.gov = 'chief'; }
  g.priestRule = false; setLeader(S, g, ch); ch.bioL = g.id; g.gen++; g.legit = 0.7; g.coupCool = S.tick + 1800;
  const ev = log(S, 'succession', `${L.name} ${fem(L, 'уступает', 'уступает')} место главы «${g.name}» ${nameCase(ch, 'dative')}`, ch.x, ch.y, g.hue, { who: [ch.id, L.id], gs: [g.id], why: L === a ? 'Так решил сам: без драки и без мести.'.replace('решил сам', fem(L, 'решил сам', 'решила сама')) : `${a.name} ${fem(a, 'уговорил', 'уговорила')} ${nameCase(L, 'accusative')} уйти без драки.` }).id;
  powerEvent(S, g, ev); bio(S, ch, 'leader', `Становится вождём «${g.name}»: ${L.name} уступает место`, ev); bio(S, L, 'deposed', `Уступает место главы «${g.name}» ${nameCase(ch, 'dative')}`, ev);
  bond(S, ch, L, 'debt', `${fem(L, 'уступил', 'уступила')} мне место без драки`, 0.8, false, ev); if (a !== L) bond(S, ch, a, 'debt', `${fem(a, 'уговорил', 'уговорила')} уступить мне место без драки`, 0.6, false, ev); bump(ch, L, 0.3);
  return ev;
}
const namesAnd = l => l.map(m => m.name).join(', ').replace(/, ([^,]*)$/, ' и $1');
const turnClose = (R, n) => R.length > n; // others stayed where they were: it was a near thing
function willRiseDone(S, a, x, opt, g, ch, said, gone) {
  const L = S._a.get(x.L); if (!g || !L || !ch || g.leader !== L.id || ch.group !== g.id || a.group !== g.id) return gone;
  const you = a === L, cur = g.members.map(id => S._a.get(id)).filter(m => m && m !== L), sup = supportOf(S, L, ch, cur); if (!sup.length) return said(`Люди постояли и разошлись: за ${nameCase(ch, 'accusative')} никто не вышел`);
  const R = willSway(S, a, L, ch, sup), him = fem(L, 'его', 'её');
  const hold = (cool, how) => { g.coupCool = S.tick + cool; const ev = log(S, 'arc', you ? `${a.name} удерживает место главы «${g.name}»: деревня не идёт за ${nameCase(ch, 'instrumental')}` : `${a.name} заступается за ${nameCase(L, 'accusative')}, и деревня не идёт за ${nameCase(ch, 'instrumental')}`, a.x, a.y, g.hue, { who: [a.id, ch.id, L.id], gs: [g.id], why: how }).id; bio(S, a, 'arc', you ? `Удерживает место главы «${g.name}» против ${nameCase(ch, 'genitive')}` : `Заступается за ${nameCase(L, 'accusative')} перед всей деревней`, ev); return ev; };
  if (opt === 'stand') {
    let n = 0; const won = []; for (const r of R) if (willRoll(S, `sway:${r.m.id}`, r.p)) { n++; won.push(r.m); }
    if (n >= x.turn) {
      for (const m of won) { m.res *= 0.5; bump(m, L, 0.2); } a.status += 1.5; const ev = hold(720, `Передумали ${won.slice(0, 3).map(m => m.name).join(', ')}.`); bond(S, ch, a, 'rival', you ? `${fem(a, 'удержал', 'удержала')} место против меня` : `${fem(a, 'встал', 'встала')} за ${nameCase(L, 'accusative')} против меня`, 0.6, false, ev);
      if (!you) { bump(L, a, 0.4); if (!homeWord(a, L)) bond(S, L, a, 'debt', `не ${fem(a, 'дал', 'дала')} меня свергнуть`, 0.8, false, ev); }
      const w = won[0], left = R.length - n;
      return said(`${w.name} ${fem(w, 'опустил', 'опустила')} глаза и ${fem(w, 'отошёл', 'отошла')} к вам${n > 1 ? `, за ${fem(w, 'ним', 'ней')} — ${namesAnd(won.slice(1, 4))}` : ''}. ${n === x.turn && turnClose(R, n) ? 'Ровно столько, сколько было нужно' : 'Этого хватило'}. ${ch.name} ${fem(ch, 'посмотрел', 'посмотрела')} вокруг: рядом ${left ? `${left} из ${Math.max(1, cur.length - 1)}. Мало` : 'никого'}`);
    }
    if (!you) { bump(L, a, 0.35); bump(ch, a, -0.3); bond(S, ch, a, 'rival', `${fem(a, 'встал', 'встала')} против меня на сходе`, 0.5); }
    const lost = R.map(r => r.m).filter(m => !won.includes(m)), last = lost[0], miss = x.turn - n; // the nearest of those who did not come over
    for (const m of won) { bump(m, a, 0.15); m.res *= 0.7; }
    const how = !n ? `Вы говорили, и никто не двинулся с места. ${last.name} ${fem(last, 'смотрел', 'смотрела')} в огонь` : `К вам ${n > 1 ? 'отошли' : fem(won[0], 'отошёл', 'отошла')} ${namesAnd(won.slice(0, 3))}. ${miss === 1 ? `Нужен был ещё один. Все смотрели на ${nameCase(last, 'accusative')}, и ${last.name} ${fem(last, 'остался', 'осталась')} с ${nameCase(ch, 'instrumental')}` : 'Этого мало'}`;
    coup(S, g, L, ch, sup.filter(m => !won.includes(m)), cur, x.gripe || ''); return said(`${how}. ${you ? 'Место больше не ваше' : `${L.name} больше не глава, но ${fem(L, 'он видел', 'она видела')}, кто стоял рядом`}`);
  }
  if (opt === 'feed') {
    const L0 = R.slice(0, x.turn).map(r => r.m), v = Math.min(x.cost, Math.max(0, a.wealth)); if (v < x.cost - 0.01) return said('Зерна не хватило, а обещанное дороже отданного', false);
    a.wealth -= v; for (const m of L0) { m.wealth += v / L0.length; m.res *= 0.6; bump(m, L, 0.2); if (!you) bump(m, a, 0.1); } if (!you) bump(L, a, 0.3); hold(360, `${a.name} ${fem(a, 'раздал', 'раздала')} ${fmtM(v)} зерна тем, кто роптал громче всех.`);
    return said(`${L0.map(m => m.name).join(' и ')} ${L0.length > 1 ? 'взвалили мешки и ушли' : fem(L0[0], 'взвалил мешок и ушёл', 'взвалила мешок и ушла')} домой. Минус ${fmtM(v)}. ${ch.name} ${fem(ch, 'пересчитал', 'пересчитала')} оставшихся и тоже ${fem(ch, 'ушёл', 'ушла')}`);
  }
  if (opt === 'cede') { willCede(S, g, L, ch, a, true); for (const m of sup) m.res *= 0.5; return said(you ? `Вы сняли пояс главы и отдали ${nameCase(ch, 'dative')}. Стало тихо, и дышать легче` : `${L.name} три дня с вами не ${fem(L, 'говорил', 'говорила')}, а на четвёртый ${fem(L, 'выспался', 'выспалась')}. Место занял${fem(ch, '', 'а')} ${ch.name}, и мстить никому не надо`); }
  if (opt === 'join') { coup(S, g, L, ch, sup.concat(a), cur, x.gripe || ''); bump(ch, a, 0.35); bond(S, ch, a, 'debt', `${fem(a, 'встал', 'встала')} за меня на сходе`, 0.7); bond(S, L, a, 'enemy', `${fem(a, 'поддержал', 'поддержала')} переворот против меня`, 0.6); return said(`Вы вышли к ${nameCase(ch, 'dative')}, и этого хватило остальным. ${L.name} ${fem(L, 'смотрел', 'смотрела')} только на вас`); }
  if (x.dear) bump(L, a, -0.35);
  coup(S, g, L, ch, sup, cur, x.gripe || ''); return said(x.dear ? `Вы стояли в толпе и молчали. ${L.name} ${fem(L, 'нашёл', 'нашла')} вас глазами. Потом ${fem(L, 'отвернулся', 'отвернулась')}` : `Вы молчали вместе с другими молчавшими. Теперь глава — ${ch.name}`);
}
function willLawDone(S, a, x, opt, g, T, said, gone) {
  if (!g || a.group !== g.id) return gone; const L = S._a.get(g.leader), you = L === a; if (!L) return gone;
  if (x.sub === 'reform') { if (!you) return gone; if (opt !== 'yes') { g.cool = S.tick + 360; return said('Помощники остались. К вечеру каждый понял ваше слово по-своему'); } const old = g.members.slice(); reformDo(S, g, L); const left = old.filter(id => !g.members.includes(id)), big = left.map(id => S._a.get(id) || personOf(S, id)).filter(m => m && !(m.age < 16)).map(m => m.name), out = left.length; return said(out ? `Лишние сняты. Из «${g.name}» совсем ${pl(out, 'ушёл', 'ушли', 'ушли')} ${out}${big.length ? `: ${big.slice(0, 4).join(', ')}${big.length > 4 ? ' и другие' : ''}` : ''}` : 'Лишние сняты. Никто не ушёл, и ваше слово снова доходит до последнего дома'); }
  if (x.sub === 'code') { if (opt === 'no' || g.code) return said('Спорить будут дальше, до ночи'); codeDo(S, g, L, opt === 'rank' ? 'rank' : 'egal', a); return said(opt === 'rank' ? 'Правило записано: доля по заслугам. Кто-то прочёл и молча вышел' : 'Правило записано: всем поровну. Богатые прочли его дважды'); }
  if (x.sub === 'land') { if (opt !== 'yes' || g.land === 'private') return said('Поля остались общими'); landDo(S, g, L, null); return said('Межи забили за один день. За один же день у колодца стало две очереди'); }
  if (x.sub === 'assembly') { if (opt !== 'yes' || g.gov === 'assembly') return said(you ? 'Решать по-прежнему вам' : 'Вы промолчали. Кто-то вздохнул'); assemblyDo(S, g, L, a, null); return said(you ? 'Вече собралось. Первые два часа спорили, кому говорить первым' : `Вы сказали это при всех. ${L.name} ${fem(L, 'кивнул', 'кивнула')}, но не вам`); }
  if (x.sub === 'dissolve') { if (opt !== 'yes' || !you || g.gov !== 'assembly') return said('Вече собирается, как собиралось'); dissolveDo(S, g, L); return said('Ваши люди встали у камней схода, и никто не вышел говорить. Теперь решаете вы'); }
  if (x.sub === 'custom') { if (opt !== 'yes') return said('Будете жить своим умом'); if (!T || (g.customs || {})[x.kd] || !(T.customs || {})[x.kd]) return gone; customTake(S, g, T, x.kd, a); return said('Обычай приняли. Старики сказали, что раньше было лучше, но спать легли вовремя'); }
  if (x.sub === 'debts') { const mem = g.members.map(id => S._a.get(id)).filter(Boolean), bonds = mem.filter(m => m.bond && m !== L); if (!bonds.length || !you) return said('Должников больше нет: дело решилось само'); if (opt === 'yes') { debtsForgive(S, g, L, mem, bonds); return said('Долги прощены. Кто-то плакал, кто-то считал убытки'); } debtsRevolt(S, g, L, mem, bonds); return said('Вы отказали. Той же ночью должники собрались и ушли ставить свою деревню'); }
  return gone;
}
// for the tools: bring one of these moments now, by the same doors the world uses
function willStage(S, what, sub) {
  const a = heroDeciding(S), g = a && a.group && S._g.get(a.group); if (!g) return null;
  const L = S._a.get(g.leader), adults = adultsOf(S, g).filter(m => m !== a && !unfree(m)), other = adults.filter(m => m !== L && m.id !== a.spouse), far = S.groups.find(o => o !== g && !o.dead && o.home), fl = far && S._a.get(far.leader), sp = willSpouseHere(S, a);
  delete S.hero.chW; const mate = S.agents.filter(m => m !== a && m.sex !== a.sex && m.age >= 18 && m.age < 50 && m.id !== a.spouse && !kin(m, a)), cur = g.members.map(id => S._a.get(id)).filter(m => m !== L);
  if (what === 'leave' && L !== a) willLeave(S, g, L, a);
  else if (what === 'spouse' && sp && sp !== L) willSpouse(S, g, L, sp);
  else if (what === 'wood') willWood(S, Object.assign(g, { coldRun: Math.max(4, g.coldRun || 0) }), far, [a].concat(sp || []), a);
  else if (what === 'call') willCall(S, a, far, sub === 'split' ? other[0] : fl, sub || 'pay');
  else if (what === 'brawl') { const o = other.find(m => m.sex === a.sex) || other[0]; if (sub) willBrawl(S, g, a, o, null, 'feast', null); else willBrawl(S, g, o, a, null, 'wedding', null); }
  else if (what === 'affair') { const o = mate.find(m => m.group === g.id) || mate[0]; willAffair(S, o, a, [a.spouse, o.spouse].filter(Boolean)); }
  else if (what === 'law') willLaw(S, g, a, sub, { kind: 'mezha', outcome: Object.keys(CASE_LABEL.mezha || {})[0], g: far.id, from: far.name, old: other[0] && other[0].name, out: 3, n: 2, creds: other[0] && other[0].name, keep: other[0] && other[0].name });
  else if (what === 'crown') willCrown(S, g, a, other[0], 0.6, { name: 'Старый глава' }, null);
  else if (what === 'march') startWar(S, g, { B: far, fighters: [a, ...other.slice(0, 3)], pa: 1, pd: 1, odds: 0.5, oddsR: 0.5 }, L, false); // the world's own door: the question must come from it
  else if (what === 'betrayed' && sp) { const o = other.find(m => m.sex === a.sex && !kin(m, a)) || mate[0]; if (o && o.sex === a.sex) { const ev = openSecret(S, 'affair', `${sp.name} встречается с ${nameCase(o, 'instrumental')}`, a.x, a.y, g.hue, [sp, o], [sp, o], { gs: [g.id], betrayed: [a.id] }), tl = other.find(m => m !== o) || L; willBetrayed(S, ev, a, tl, sp, o); } }
  else if (what === 'thief' && L === a) { const th = S.agents.find(m => m.group !== g.id && m.age >= 16 && m.group), ev = openSecret(S, 'theft', `${th.name} крадёт зерно`, a.x, a.y, g.hue, [th], [th], { gs: [g.id], victimG: g.id, amount: 3 }); willThief(S, ev, a, other[0], th, g); }
  else if (what === 'peace') { const o = other[0]; bond(S, a, o, 'rival', 'старая межа', 0.4); bond(S, o, a, 'rival', 'старая межа', 0.4); willPeace(S, g, a, o, 'feast', null); }
  else if (what === 'priest' && L === a) { const f = Object.values(S.faiths || {})[0]; if (f) { if (!g.faith) g.faith = f.id; willPriest(S, g, a, other[0], faithOf(S, g.faith), false, true); } }
  else if (what === 'shop') willShop(S, g, a, sub || 'tavern');
  else if (what === 'last') willLast(S, g, far, false);
  else if (what === 'cast' && L !== a) willCast(S, g, L, a);
  else if (what === 'faith') { const F = Object.values(S.faiths || {}), f = F.find(q => q.id !== a.faith); if (f) { if (!a.faith) a.faith = (F.find(q => q !== f) || f).id; g.faith = f.id; if (a.faith !== f.id) willFaith(S, g, a, f.id, null); } }
  else if (what === 'elope') willElope(S, a.sex === 'f' ? a : mate[0], a.sex === 'f' ? mate[0] : a);
  else if (what === 'rise') { const c = cur.filter(m => !willHero(S, m)), ch = other.slice().sort((p, q) => q.ambition - p.ambition)[0], sup = c.filter(m => m !== ch && m !== L).slice(0, Math.max(2, Math.ceil(c.length * 0.7))); if (ch) { for (const m of sup) { m.trust[L.id] = -0.3; m.trust[ch.id] = 0.3; } willRise(S, g, L, ch, supportOf(S, L, ch, cur), cur, 0.5, grievances(S, g, L, ch, sup, g.members.length)); } }
  return askOpen(S, 'will');
}
