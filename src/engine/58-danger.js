/* ---------- На краю: смерть героя не приходит без спроса ----------
   The author's measure is «интересно ли играть», and a life cut off by a roll the player never saw is the opposite of it.
   Measured on 60 islands × 3 heroes × 10 years: 29 heroes of 180 died before their time, 8 of them in the first two years,
   nearly all of an illness or at a river crossing — the page simply said «утонул при переправе», and an hour of play was
   over. A child's illness has asked the hero since «Хворь ребёнка» (58-sickkid); now his own death asks him too.
   For a hero who decides, the same two rolls of the world (the crossing in 55-daily-rhythm, the illness in 60-step) mean
   «he is on the brink», not «he is dead», and come BRINK_X times as often: the danger is met more, but it is met.
   - The river: drop the load and swim (a price in grain, no risk), hold on to it (free, a third drown), or cry for help
     to the one who happens to be on the bank. Who that is decides the story: a neighbour pulls him out and he is in debt;
     one he has quarrelled with may walk by — and then the hero gets out by himself, without the load, and remembers it.
   - The sea (55-sea-fishing): hold on to the boat (weeks without strength, no risk), swim for the shore (a third drown), or
     take along the one who fished with him: the same risk, and only so does the other live.
   - The battle (42-war): ask for mercy (a ransom and some shame), fight on (half die, and the living are sung of), or call
     the one who stands beside him — who covers him and may fall in his place.
   - The illness, and the plague with worse odds: call the wise woman (a price), lie at home (days without work), or carry on (free, the worst odds).
     Each answer says its odds; past forty-five they are one step worse.
   Only an answer with a named risk can kill, and what is not answered falls to the careful one.
   Everything chance here is dramaRoll: the world's own generator draws as before, and a world without a hero, or with one
   who only looks, never comes here. */
const BRINK_X = 3, BRINK_OLD = 45, BRINK_LIE_DAYS = 12, BRINK_HEAL = 2, BRINK_COOL = 180, BRINK_BANK = 260;
const BRINK_Q = { hold: 1 / 3, heal: 0.1, lie: 0.2, work: 0.5, fight: 0.5, shield: 0.25 }; // what each answer risks before forty-five
ASK_OPT.push('drop', 'hold', 'cry', 'lie', 'work', 'fight', 'yield');
ASK_DAYS.brink = 1;
const brinkHero = S => (S.hero && S.hero.decide && !S.hero.dead ? S.hero.id : -1);
const brinkQ = (a, k, plague) => Math.min(0.6, BRINK_Q[k] + (a.age >= BRINK_OLD && ['heal', 'lie', 'work'].includes(k) ? 0.1 : 0) + (plague ? 0.1 : 0));
const brinkOdds = q => { const n = Math.round((1 - q) * 10); return `выживают ${['', '', 'двое', 'трое', 'четверо', 'пятеро', 'шестеро', 'семеро', 'восемь', 'девять'][n]} из десяти`; };
// he has just been there: the same season does not throw him twice
const brinkFresh = S => !!(S.hero.brink && S.tick - S.hero.brink.t < BRINK_COOL);
const brinkLast = (S, how, said) => { S.hero.brink = { t: S.tick, how, said }; };

// the river: true if the hero is asked instead of drowning (31-navigation, drown)
function brinkRiver(S, d) {
  const a = d.a; if (a.id !== brinkHero(S)) return false;
  toLand(S, a);
  if (askOpen(S, 'brink') || brinkFresh(S)) return true; // the river has had its say this season
  const ice = d.crossing === 'ice' || d.crossing === 'thinIce', flood = d.crossing === 'flood';
  const load = Math.round(clamp(a.wealth * 0.4, 0.5, d.loaded ? 3 : 1.5) * 10) / 10;
  let by = null, bd = BRINK_BANK;
  for (const m of S.agents) if (m !== a && m.age >= 15 && m.group === a.group && m.group) { const r = Math.hypot(m.x - a.x, m.y - a.y); if (r < bd || (r === bd && by && m.id < by.id)) { bd = r; by = m; } }
  const cold = by && brinkCold(a, by), who = by ? (homeWord(a, by) ? `${homeWord(a, by)} ${by.name}` : by.name) : '';
  const opts = [['drop', d.loaded ? 'Бросить ношу и плыть' : 'Скинуть тулуп и плыть', `Выберетесь. ${d.loaded ? 'Ноша' : 'Тулуп и всё, что было при себе,'} ${d.loaded ? 'уйдёт' : 'уйдут'} под воду: ${fmtM(load)} из вашего запаса.`],
    ['hold', d.loaded ? 'Не выпускать ношу' : 'Плыть как есть', `Ничего не потеряете, если выплывете. Так тонет один из трёх.`]];
  if (by) opts.push(['cry', `Кричать: на берегу ${who}`, cold ? `Вы не в ладах. Поможет — ссоре конец. Пройдёт мимо — выплывете сами, без ${d.loaded ? 'ноши' : 'тулупа'}, и будете знать, ${fem(by, 'кто он такой', 'кто она такая')}.`
    : `Вытащит ${fem(by, 'он', 'она')} и вас, и добро. ${homeWord(a, by) ? 'Дома это ещё долго будут вспоминать.' : `Вы будете у ${fem(by, 'него', 'неё')} в долгу.`}`]);
  ask(S, 'brink', { what: 'river', urgent: true, days: 1, who: by ? by.id : undefined, load, loaded: d.loaded ? 1 : 0, cr: d.crossing, night: d.atNight ? 1 : 0, act: d.activity, min: d.minute, def: 'drop',
    title: ice ? 'Лёд проломился под вами' : flood ? 'Разлившаяся река сбила вас с ног' : 'Вас снесло с брода',
    why: [ice ? 'вода обжигает, края льда крошатся под руками' : flood ? 'весной здесь по пояс, сегодня — по горло' : 'дно ушло из-под ног, несёт на глубину',
      d.loaded ? 'ноша тянет вниз' : 'мокрый тулуп тянет вниз', d.atNight ? 'темно, берега почти не видно' : '', by ? '' : 'на берегу никого'].filter(Boolean), opts });
  return true;
}
const brinkCold = (a, m) => { const b = bondOf(a, m) || bondOf(m, a); return (b && BOND_W[b[0]] < 0) || (m.trust[a.id] || 0) < -0.15; };

// the illness: true if the hero is asked instead of dying (60-step, lifecycle)
function brinkSick(S, a, why) {
  if ((why !== 'sick' && why !== 'plague') || a.id !== brinkHero(S)) return false;
  if (askOpen(S, 'brink') || brinkFresh(S) || S.hero.dusk && S.hero.dusk.bed) return true; // in his last weeks the end comes at its own time (58-dusk)
  const g = a.group && S._g.get(a.group), winter = seasonOf(S.tick, S.climate) === 0;
  let heal = null; if (g && g.home) for (const id of g.members) { const m = S._a.get(id); if (m && m !== a && m.sex === 'f' && m.age >= 40 && (!heal || m.age > heal.age || (m.age === heal.age && m.id < heal.id))) heal = m; }
  const sp = a.spouse && S._a.get(a.spouse), near = sp && sp.group === a.group ? sp : null, plague = why === 'plague', odds = k => brinkOdds(brinkQ(a, k, plague));
  const opts = [];
  if (heal && a.wealth >= BRINK_HEAL) opts.push(['heal', `Позвать знахарку: ${homeWord(a, heal) ? `это ${homeWord(a, heal)} ${heal.name}` : heal.name}`, `${fmtM(BRINK_HEAL)} из вашего запаса. С ней ${odds('heal')}.`]);
  opts.push(['lie', 'Лежать дома, пока не отпустит', `${BRINK_LIE_DAYS} дней без работы. ${near ? `${homeWord(a, near).replace(/^в/, 'В')} ${near.name} будет рядом. ` : ''}Так ${odds('lie')}.`]);
  opts.push(['work', 'Перемочься и выйти на работу', `Ни дня не потеряете. Так ${odds('work')}.`]);
  const why2 = [plague ? 'в деревне мор, и ночью жар начался у вас' : 'третий день жар, ноги не держат', winter ? (a.shel ? 'зима, в избе сыро' : 'зима, а вы без крыши') : '', g && (g.dirty || 0) > 0.3 ? 'вода в деревне грязная' : '', a.wealth < 0 ? 'вы давно недоедаете' : '',
    a.age >= BRINK_OLD ? `вам ${yrsOld(a)}: в эти годы хворь опаснее` : '', !heal ? 'знахарки в деревне нет' : a.wealth < BRINK_HEAL ? `на знахарку нужно ${fmtM(BRINK_HEAL)}, у вас ${fmtM(Math.max(0, a.wealth))}` : ''].filter(Boolean);
  if (why2.length < 2) why2.push('такая хворь берёт и молодых, и крепких');
  ask(S, 'brink', { what: 'sick', urgent: true, days: 1, who: near ? near.id : heal ? heal.id : undefined, healer: heal ? heal.id : undefined, plague: plague ? 1 : undefined, def: 'lie', title: plague ? 'Мор добрался до вас' : 'Вы слегли: тяжёлая хворь', why: why2, opts });
  return true;
}

function brinkResolve(S, a, x, opt, late, said) {
  const g = a.group && S._g.get(a.group), hue = g ? g.hue : 200, gs = g ? [g.id] : [], n = S.hero.brinkN = (S.hero.brinkN || 0) + 1;
  const dies = k => dramaRoll(S, `brink:${n}:${k}`) < brinkQ(a, k, x.plague), St = S.stats.brink || (S.stats.brink = { river: 0, sick: 0, sea: 0, war: 0, died: 0 });
  const page = (text, why, who) => { const ev = note(S, 'arc', text, a.x, a.y, hue, { who: [a.id, ...(who || [])], gs, why }).id; bio(S, a, 'brink', text, ev); return ev; };
  St[x.what]++;
  if (x.what === 'sick') {
    if (opt === 'heal') {
      const h = S._a.get(x.healer); if (!h || a.wealth < BRINK_HEAL) opt = 'lie';
      else { a.wealth -= BRINK_HEAL; h.wealth += BRINK_HEAL; bump(h, a, 0.1); }
    }
    if (dies(opt)) { St.died++; brinkLast(S, 'sick', 0); removeAgent(S, a, x.plague ? 'plague' : 'sick'); return said('Хворь оказалась сильнее'); }
    a.energy = Math.min(a.energy, opt === 'work' ? 0.45 : 0.6); brinkLast(S, 'sick', 1);
    const h = opt === 'heal' && S._a.get(x.healer), sp = a.spouse && S._a.get(a.spouse);
    if (opt !== 'work') a.rite = { x: a.x, y: a.y, until: S.tick + (opt === 'heal' ? 5 : BRINK_LIE_DAYS) };
    page(`${a.name} встаёт после тяжёлой хвори`, sent([h ? `${fem(a, 'его', 'её')} выходила ${h.name}` : opt === 'lie' ? `${fem(a, 'лежал', 'лежала')} дома, пока не отпустило` : `${fem(a, 'перенёс', 'перенесла')} хворь на ногах`]), h ? [h.id] : []);
    if (h) return said(`${homeWord(a, h) ? '' : `${h.name} поила вас горьким и ругалась. `}На пятую ночь жар спал. Вы живы`);
    if (opt === 'lie') return said(`${late ? 'Вы слегли и не вставали. ' : ''}На девятую ночь жар спал. ${sp && sp.group === a.group ? `${sp.name} говорит, что вы бредили и звали мать.` : 'Дров за это время никто не принёс, но вы живы.'}`);
    return said('Вы работали в жару и к вечеру не помнили, где были утром. Через неделю отпустило. Все говорят: повезло');
  }
  if (x.what === 'sea') return brinkSeaEnd(S, a, x, opt, dies, page, said);
  if (x.what === 'war') return brinkWarEnd(S, a, x, opt, n, dies, page, said);
  const lose = () => { const v = Math.min(x.load, Math.max(0, a.wealth)); a.wealth -= v; a.energy = Math.max(0.2, a.energy - 0.15); return v; }, thing = x.loaded ? 'ноша' : 'тулуп';
  const drowns = x.cr === 'ice' || x.cr === 'thinIce' ? 'проваливается под лёд' : 'тонет на переправе';
  if (opt === 'hold') {
    if (dies('hold')) { St.died++; brinkLast(S, 'river', 0); drown(S, { a, crossing: x.cr, loaded: !!x.loaded, atNight: !!x.night, activity: x.act, minute: x.min, sure: 1 }); return said('Река не отпустила'); }
    brinkLast(S, 'river', 1); a.energy = Math.max(0.2, a.energy - 0.25);
    page(`${a.name} ${drowns} и выплывает ${fem(a, 'сам', 'сама')}`, sent([x.loaded ? 'ношу так и не выпускает из рук' : 'помочь было некому']));
    return said(x.loaded ? 'Вы выбрались на четвереньках, и ноша при вас. Пальцы пришлось разгибать по одному' : 'Вы выбрались на четвереньках. Всё ваше при вас, и вы тоже');
  }
  const m = opt === 'cry' && S._a.get(x.who);
  if (m) {
    const cold = brinkCold(a, m), foe = (b => b && BOND_W[b[0]] < 0)(bondOf(a, m) || bondOf(m, a));
    if (cold && dramaRoll(S, `brink:${n}:cry`) < 0.5) {
      const v = lose(); brinkLast(S, 'river', 1);
      const ev = page(`${m.name} видит, как ${a.name} ${drowns}, и проходит мимо`, sent([`${a.name} выбирается ${fem(a, 'сам', 'сама')}`, x.loaded ? 'ноша осталась в реке' : '']), [m.id]);
      bond(S, a, m, 'enemy', `${fem(m, 'видел', 'видела')}, как я тону, и ${fem(m, 'прошёл', 'прошла')} мимо`, 0.7, false, ev); bump(a, m, -0.5); m.rep = clamp((m.rep || 0) - 0.12, -1, 1);
      return said(`${m.name} ${fem(m, 'постоял', 'постояла')}, ${fem(m, 'посмотрел', 'посмотрела')} и ${fem(m, 'пошёл', 'пошла')} своей дорогой. Вы выплыли сами. ${x.loaded ? 'Ноша' : 'Тулуп'} в реке: минус ${fmtM(v)}. К вечеру об этом знает вся деревня`);
    }
    brinkLast(S, 'river', 1); a.energy = Math.max(0.2, a.energy - 0.1); m.rep = clamp((m.rep || 0) + 0.12, -1, 1); m.status += 0.6; bump(m, a, 0.2); bump(a, m, 0.5);
    const ev = page(`${m.name} вытаскивает ${nameCase(a, 'accusative')} из реки`, sent([foe ? 'до этого дня они были в ссоре' : 'кричать пришлось недолго']), [m.id]);
    if (foe && m.bonds && m.bonds[a.id]) delete m.bonds[a.id];
    if (!homeWord(a, m)) bond(S, a, m, 'debt', `${fem(m, 'вытащил', 'вытащила')} меня из реки`, 0.7, false, ev);
    bio(S, m, 'aid', `Вытаскивает ${nameCase(a, 'accusative')} из реки`, ev);
    return said(foe ? `${m.name} ${fem(m, 'ругнулся', 'ругнулась')} и ${fem(m, 'полез', 'полезла')} в воду. На берегу долго молчали оба. Ссоре конец, и вы в долгу` : homeWord(a, m) ? `${m.name} ${fem(m, 'вытащил', 'вытащила')} вас за ворот и до самого дома не ${fem(m, 'сказал', 'сказала')} ни слова` : `${m.name} ${fem(m, 'вытащил', 'вытащила')} вас за ворот вместе с добром. Вы в долгу`);
  }
  const v = lose(); brinkLast(S, 'river', 1);
  page(`${a.name} ${drowns}, но выплывает`, sent([x.loaded ? 'ношу пришлось бросить' : 'тулуп остался в реке']));
  return said(`${thing[0].toUpperCase()}${thing.slice(1)} ${x.loaded ? 'ушла' : 'ушёл'} под воду, вы — на берег. Минус ${fmtM(v)}. Зато живы`);
}
const both = (a, m) => (a.sex === 'f' && m.sex === 'f' ? 'обе' : 'оба');
// the sea: true if the hero was aboard and is asked (55-sea-fishing); the boat is lost either way
function brinkSea(S, crew, g, at) {
  const a = crew.find(m => m.id === brinkHero(S)); if (!a) return false;
  const mate = crew.find(m => m !== a) || null, ask0 = !askOpen(S, 'brink') && !brinkFresh(S);
  if (!ask0) { if (mate) seaGone(S, mate, g, at); return true; }
  const w = mate && homeWord(a, mate), who = mate ? (w ? `${w} ${mate.name}` : mate.name) : '';
  const opts = [['drop', 'Держаться за днище и ждать', `К берегу прибьёт через двое суток. Выживете, но месяц будете без сил.${mate ? ` ${who[0].toUpperCase()}${who.slice(1)} столько не продержится.` : ''}`],
    ['hold', 'Плыть к берегу', `Берег виден. Так тонет один из трёх.${mate ? ` ${mate.name} за вами не поспеет.` : ''}`]];
  if (mate) opts.push(['cry', `Плыть и тащить с собой ${nameCase(mate, 'accusative')}`, `Доплывёте — живы ${both(a, mate)}. Не доплывёте — никто. Так тонет один из трёх.`]);
  ask(S, 'brink', { what: 'sea', urgent: true, days: 1, who: mate ? mate.id : undefined, g: g.id, sx: at.x, sy: at.y, def: 'drop', title: 'Волна перевернула лодку',
    why: ['лодка вверх дном, сети и улов ушли на дно', mate ? `${who} рядом и плохо держится на воде` : 'кроме вас, в лодке никого не было', 'вода холодная'], opts });
  return true;
}
function seaGone(S, m, g, at) {
  const ev = log(S, 'drown', `${m.name} из «${g.name}» не ${fem(m, 'вернулся', 'вернулась')} с моря`, at.x, at.y, g.hue, { why: 'Волна опрокинула лодку вдали от берега.', who: [m.id], gs: [g.id] });
  memSea(S, g, m, ev); removeAgent(S, m, 'lostAtSea');
}
function brinkSeaEnd(S, a, x, opt, dies, page, said) {
  const g = S._g.get(x.g) || (a.group && S._g.get(a.group)), at = { x: x.sx, y: x.sy }, mate = x.who != null && S._a.get(x.who);
  if (opt !== 'drop' && dies('hold')) { S.stats.brink.died++; brinkLast(S, 'sea', 0); if (mate) seaGone(S, mate, g, at); seaGone(S, a, g, at); return said('До берега вы не доплыли'); }
  brinkLast(S, 'sea', 1); a.energy = opt === 'drop' ? 0.25 : 0.4;
  if (opt === 'cry' && mate) {
    const own = homeWord(a, mate), ev = page(`${a.name} вытаскивает ${nameCase(mate, 'accusative')} из моря`, 'Волна опрокинула лодку вдали от берега; до суши плыли вдвоём.', [mate.id]);
    bump(mate, a, 0.6); if (!own) { if (mate.bonds) delete mate.bonds[a.id]; bond(S, mate, a, 'debt', `${fem(a, 'вытащил', 'вытащила')} меня из моря`, 0.9, false, ev); }
    a.rep = clamp((a.rep || 0) + 0.15, -1, 1); a.status += 1;
    return said(`Вы доплыли ${both(a, mate)}. ${mate.name} ${fem(mate, 'лежал', 'лежала')} на песке и ${fem(mate, 'держал', 'держала')} вас за рукав, пока не пришли люди${own ? '' : `. ${fem(mate, 'Он', 'Она')} у вас в долгу на всю жизнь`}`);
  }
  if (opt === 'drop') a.rite = { x: a.x, y: a.y, until: S.tick + 12 };
  if (mate) seaGone(S, mate, g, at);
  page(`${a.name} возвращается с моря ${mate ? fem(a, 'один', 'одна') : 'без лодки'}`, opt === 'drop' ? 'Двое суток держали перевёрнутую лодку, пока её не прибило к берегу.' : 'Волна опрокинула лодку вдали от берега; до суши пришлось плыть.', mate ? [mate.id] : []);
  return said(`${opt === 'drop' ? 'На вторые сутки лодку прибило к камням' : 'Вы доплыли и упали лицом в песок'}. ${mate ? `${mate.name} ${fem(mate, 'остался', 'осталась')} в море. В деревне вас спросят, как это было` : 'Лодки у деревни больше нет, а вы есть'}`);
}

// the battle: the hero is taken off the list of the fallen (42-war) and asked, with the one who stood beside him
function brinkWar(S, lists, alive) {
  const id = brinkHero(S); if (id < 0) return null;
  for (let k = 0; k < 2; k++) { const i = lists[k].findIndex(m => m.id === id); if (i < 0) continue;
    const a = lists[k][i]; lists[k].splice(i, 1);
    const mate = alive[k].filter(m => m !== a && !lists[k].includes(m) && !brinkCold(a, m)).sort((p, q) => ((q.trust || {})[a.id] || 0) - ((p.trust || {})[a.id] || 0) || p.id - q.id)[0] || null;
    return { a, mate, side: k };
  }
  return null;
}
function brinkWarAsk(S, d, foe, home, ev) {
  const a = d.a, m = d.mate; a.energy = Math.max(0.15, a.energy - 0.25);
  if (askOpen(S, 'brink') || brinkFresh(S)) { bio(S, a, 'wounded', `${fem(a, 'Ранен', 'Ранена')} в битве у «${home.name}»`, ev); return; }
  const pay = Math.round(clamp(a.wealth * 0.5, 0, 4) * 10) / 10, w = m && homeWord(a, m);
  const opts = [['yield', 'Бросить оружие и просить пощады', `Останетесь живы. ${pay >= 0.5 ? `Выкуп — ${fmtM(pay)} из вашего запаса. ` : ''}О том, как вы просили, расскажут в обеих деревнях.`],
    ['fight', 'Вывернуться и бить', 'Выживете — об этом сложат песню. Так гибнет каждый второй.']];
  if (m) opts.push(['cry', `Звать на помощь: рядом ${w ? `${w} ${m.name}` : m.name}`, `Прикроет вас собой. Вы останетесь живы, а ${fem(m, 'он', 'она')} может погибнуть: один раз из четырёх.`]);
  ask(S, 'brink', { what: 'war', urgent: true, days: 1, who: m ? m.id : undefined, foe: foe.id, foeN: foe.name, home: home.name, pay, def: 'yield', title: 'Вас сбили с ног, над вами чужое копьё', ev,
    why: [`битва у «${home.name}»: против вас люди «${foe.name}»`, 'вы ранены, оружие выбито из рук', m ? '' : 'своих рядом не видно'].filter(Boolean), opts });
}
function brinkWarEnd(S, a, x, opt, n, dies, page, said) {
  const m = x.who != null && S._a.get(x.who), F = S._g.get(x.foe);
  if (opt === 'fight') {
    if (dies('fight')) { S.stats.brink.died++; brinkLast(S, 'war', 0); page(`${a.name} дерётся до конца и гибнет в битве у «${x.home}»`, `${fem(a, 'Мог', 'Могла')} просить пощады, но не ${fem(a, 'стал', 'стала')}.`); removeAgent(S, a, 'war'); return said('Второе копьё вы не увидели'); }
    brinkLast(S, 'war', 1); a.status += 2.5; a.rep = clamp((a.rep || 0) + 0.15, -1, 1); a.xp.guard = (a.xp.guard || 0) + 0.5;
    page(`${a.name} с земли одолевает врага в битве у «${x.home}»`, 'Оружие было выбито из рук; бил тем, что подвернулось.');
    return said('Вы схватили древко, дёрнули на себя и встали. Дальше помните плохо. Зато остальные помнят хорошо и рассказывают каждый вечер, прибавляя по врагу');
  }
  if (opt === 'cry' && m) {
    brinkLast(S, 'war', 1); const own = homeWord(a, m);
    if (dramaRoll(S, `brink:${n}:shield`) < BRINK_Q.shield) {
      const ev = page(`${m.name} закрывает собой ${nameCase(a, 'accusative')} и гибнет в битве у «${x.home}»`, `${a.name} ${fem(a, 'звал', 'звала')} на помощь.`, [m.id]);
      const kin0 = S.agents.filter(o => o !== m && o !== a && o.age >= 14 && (o.id === m.spouse || o.mother === m.id || o.father === m.id || m.mother === o.id || m.father === o.id));
      for (const o of kin0) if (!homeWord(a, o)) bump(o, a, -0.35);
      const sp = m.spouse && S._a.get(m.spouse), wid = sp && !homeWord(a, sp) ? sp : null; if (wid) bond(S, a, wid, 'debt', `${m.name} ${fem(m, 'погиб', 'погибла')} вместо меня`, 0.8, false, ev);
      removeAgent(S, m, 'war');
      return said(`${m.name} ${fem(m, 'успел', 'успела')}. ${fem(m, 'Его', 'Её')} копьё нашло, вас — нет. ${own ? 'Дома теперь тихо' : wid ? `${wid.name} ни о чём вас не спрашивает, и это хуже вопросов` : 'Родных у ' + fem(m, 'него', 'неё') + ' не осталось: помнить теперь вам'}`);
    }
    m.energy = Math.max(0.15, m.energy - 0.3); bump(m, a, 0.1); bump(a, m, 0.6); m.status += 1; m.rep = clamp((m.rep || 0) + 0.1, -1, 1);
    const ev = page(`${m.name} отбивает ${nameCase(a, 'accusative')} у врагов в битве у «${x.home}»`, `${a.name} ${fem(a, 'звал', 'звала')} на помощь.`, [m.id]);
    bio(S, m, 'wounded', `${fem(m, 'Ранен', 'Ранена')}, закрывая ${nameCase(a, 'accusative')}`, ev); if (!own) bond(S, a, m, 'debt', `${fem(m, 'закрыл', 'закрыла')} меня в бою`, 0.9, false, ev);
    return said(`${m.name} ${fem(m, 'встал', 'встала')} между вами и копьём. ${fem(m, 'Ранен', 'Ранена')}, но ${fem(m, 'жив', 'жива')}. ${own ? 'Дома об этом не говорят, только смотрят' : 'Такой долг мешками не отдают'}`);
  }
  const v = Math.min(x.pay, Math.max(0, a.wealth)); a.wealth -= v; if (F && !F.dead) F.treasury += v; brinkLast(S, 'war', 1);
  a.rep = clamp((a.rep || 0) - 0.08, -1, 1); a.status = Math.max(0, a.status - 0.6);
  page(`${a.name} просит пощады в битве у «${x.home}»`, sent([`«${x.foeN}» ${v >= 0.1 ? `берёт выкуп ${fmtM(v)}` : 'отпускает без выкупа: взять нечего'}`]));
  return said(`Вас отпустили${v >= 0.1 ? ` за ${fmtM(v)}` : ', потому что взять с вас нечего'}. Живой — это уже много. Но дети у колодца играют теперь в новую игру: один падает и просит`);
}
// for the tools: put the hero on the brink now
function brinkStage(S, what, d) {
  const a = heroDeciding(S); if (!a) return null; delete S.hero.brink;
  const g = a.group && S._g.get(a.group), other = S.agents.find(m => m !== a && m.group === a.group && m.age >= 15);
  if (what === 'sick' || what === 'plague') brinkSick(S, a, what);
  else if (what === 'sea') brinkSea(S, d && d.alone ? [a] : [a, other], g, { x: a.x, y: a.y });
  else if (what === 'war') brinkWarAsk(S, { a, mate: d && d.alone ? null : other, side: 1 }, S.groups.find(o => o !== g) || g, g);
  else brinkRiver(S, Object.assign({ a, crossing: 'ford', loaded: true, atNight: false, activity: 'gather', minute: 600 }, d));
  return askOpen(S, 'brink');
}
