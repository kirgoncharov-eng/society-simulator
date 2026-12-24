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
   - The illness: call the wise woman (a price), lie at home (days without work), or carry on (free, the worst odds).
     Each answer says its odds; past forty-five they are one step worse.
   Only an answer with a named risk can kill, and what is not answered falls to the careful one.
   Everything chance here is dramaRoll: the world's own generator draws as before, and a world without a hero, or with one
   who only looks, never comes here. */
const BRINK_X = 3, BRINK_OLD = 45, BRINK_LIE_DAYS = 12, BRINK_HEAL = 2, BRINK_COOL = 180, BRINK_BANK = 260;
const BRINK_Q = { hold: 1 / 3, heal: 0.1, lie: 0.2, work: 0.5 }; // what each answer risks before forty-five
ASK_OPT.push('drop', 'hold', 'cry', 'lie', 'work');
ASK_DAYS.brink = 1;
const brinkHero = S => (S.hero && S.hero.decide && !S.hero.dead ? S.hero.id : -1);
const brinkQ = (a, k) => Math.min(0.6, BRINK_Q[k] + (a.age >= BRINK_OLD && k !== 'hold' ? 0.1 : 0));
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
  if (why !== 'sick' || a.id !== brinkHero(S)) return false;
  if (askOpen(S, 'brink') || brinkFresh(S)) return true;
  const g = a.group && S._g.get(a.group), winter = seasonOf(S.tick, S.climate) === 0;
  let heal = null; if (g && g.home) for (const id of g.members) { const m = S._a.get(id); if (m && m !== a && m.sex === 'f' && m.age >= 40 && (!heal || m.age > heal.age || (m.age === heal.age && m.id < heal.id))) heal = m; }
  const sp = a.spouse && S._a.get(a.spouse), near = sp && sp.group === a.group ? sp : null, odds = k => brinkOdds(brinkQ(a, k));
  const opts = [];
  if (heal && a.wealth >= BRINK_HEAL) opts.push(['heal', `Позвать знахарку: ${homeWord(a, heal) ? `это ${homeWord(a, heal)} ${heal.name}` : heal.name}`, `${fmtM(BRINK_HEAL)} из вашего запаса. С ней ${odds('heal')}.`]);
  opts.push(['lie', 'Лежать дома, пока не отпустит', `${BRINK_LIE_DAYS} дней без работы. ${near ? `${near.name} будет рядом. ` : ''}Так ${odds('lie')}.`]);
  opts.push(['work', 'Перемочься и выйти на работу', `Ни дня не потеряете. Так ${odds('work')}.`]);
  const why2 = ['третий день жар, ноги не держат', winter ? (a.shel ? 'зима, в избе сыро' : 'зима, а вы без крыши') : '', g && (g.dirty || 0) > 0.3 ? 'вода в деревне грязная' : '', a.wealth < 0 ? 'вы давно недоедаете' : '',
    a.age >= BRINK_OLD ? `вам ${yrsOld(a)}: в эти годы хворь опаснее` : '', !heal ? 'знахарки в деревне нет' : a.wealth < BRINK_HEAL ? `на знахарку нужно ${fmtM(BRINK_HEAL)}, у вас ${fmtM(Math.max(0, a.wealth))}` : ''].filter(Boolean);
  if (why2.length < 2) why2.push('такая хворь берёт и молодых, и крепких');
  ask(S, 'brink', { what: 'sick', urgent: true, days: 1, who: near ? near.id : heal ? heal.id : undefined, healer: heal ? heal.id : undefined, def: 'lie', title: 'Вы слегли: тяжёлая хворь', why: why2, opts });
  return true;
}

function brinkResolve(S, a, x, opt, late, said) {
  const g = a.group && S._g.get(a.group), hue = g ? g.hue : 200, gs = g ? [g.id] : [], n = S.hero.brinkN = (S.hero.brinkN || 0) + 1;
  const dies = k => dramaRoll(S, `brink:${n}:${k}`) < brinkQ(a, k), St = S.stats.brink || (S.stats.brink = { river: 0, sick: 0, died: 0 });
  const page = (text, why, who) => { const ev = note(S, 'arc', text, a.x, a.y, hue, { who: [a.id, ...(who || [])], gs, why }).id; bio(S, a, 'brink', text, ev); return ev; };
  St[x.what]++;
  if (x.what === 'sick') {
    if (opt === 'heal') {
      const h = S._a.get(x.healer); if (!h || a.wealth < BRINK_HEAL) opt = 'lie';
      else { a.wealth -= BRINK_HEAL; h.wealth += BRINK_HEAL; bump(h, a, 0.1); }
    }
    if (dies(opt)) { St.died++; brinkLast(S, 'sick', 0); removeAgent(S, a, 'sick'); return said('Хворь оказалась сильнее'); }
    a.energy = Math.min(a.energy, opt === 'work' ? 0.45 : 0.6); brinkLast(S, 'sick', 1);
    const h = opt === 'heal' && S._a.get(x.healer), sp = a.spouse && S._a.get(a.spouse);
    if (opt !== 'work') a.rite = { x: a.x, y: a.y, until: S.tick + (opt === 'heal' ? 5 : BRINK_LIE_DAYS) };
    page(`${a.name} встаёт после тяжёлой хвори`, sent([h ? `${fem(a, 'его', 'её')} выходила ${h.name}` : opt === 'lie' ? `${fem(a, 'лежал', 'лежала')} дома, пока не отпустило` : `${fem(a, 'перенёс', 'перенесла')} хворь на ногах`]), h ? [h.id] : []);
    if (h) return said(`${homeWord(a, h) ? '' : `${h.name} поила вас горьким и ругалась. `}На пятую ночь жар спал. Вы живы`);
    if (opt === 'lie') return said(`${late ? 'Вы слегли и не вставали. ' : ''}На девятую ночь жар спал. ${sp && sp.group === a.group ? `${sp.name} говорит, что вы бредили и звали мать.` : 'Дров за это время никто не принёс, но вы живы.'}`);
    return said('Вы работали в жару и к вечеру не помнили, где были утром. Через неделю отпустило. Все говорят: повезло');
  }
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
// for the tools: put the hero on the brink now
function brinkStage(S, what, d) {
  const a = heroDeciding(S); if (!a) return null; delete S.hero.brink;
  if (what === 'sick') brinkSick(S, a, 'sick'); else brinkRiver(S, Object.assign({ a, crossing: 'ford', loaded: true, atNight: false, activity: 'gather', minute: 600 }, d));
  return askOpen(S, 'brink');
}
