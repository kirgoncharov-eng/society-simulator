/* ---------- Дело на сезон: чем герой занят весь сезон (модель m82) ---------- */
// The author played the campaign and found it boring: the hero had nothing of his own to do. The community sent him to
// work, the goals said «wait», and the player only answered a rare yes or no. Now, when a season turns, the hero
// chooses his work for the season, like any settler who is not only a pair of hands for the village:
// - «Работать на общину» — the village sends him where it needs him (the old rule). The leader counts on him, his
//   word in the village grows. This is what happens if the player does not choose: the world does not wait.
// - «Ставить свою избу» — he fells timber for his own house; once he has brought in a house's worth of logs, the
//   village raises the next house for him (whoever brought his own timber is not made to wait his turn), and he works on
//   his own frame. A lone man who builds his own house sets up a household, like a widow who stays in hers.
// - «Промысел» — hunting and gathering for himself: a quarter of what he brings in is his own, but the leader grumbles that
//   he does not work for the village.
// - «Ходить на посиделки» (unmarried) — evenings with the young of his village and the next: two or three of them come
//   to like him, gifts cost a little grain. The one who likes him enough and whose answer would be yes (courtAnswer, the
//   rule a woman chooses by) asks for him herself — the wedding question (askWed) comes to the player.
// - «Помогать соседу» — he works beside a family that needs hands (a house being raised for them, or the poorest
//   yard): they come to trust him, and at the end of the season they are in his debt and his name is good.
// - «Своё поле» (he owns a field, not in winter) — he ploughs his own field: the owner's half of the crop is his.
// What the season gave is told in the next season's question and written into his life.
// Only the hero who decides (S.hero.decide) is asked; the world without a playing hero does not change.

const COURT_MEET = 0.35;          // the chance a given favourite is met on an evening
const COURT_GIFT = 0.012;         // grain spent on an evening of gifts and beer
const COURT_ASK = 10;             // every ten days the one who likes him most may ask for him
const SEASON_NOM = ['Зима', 'Весна', 'Лето', 'Осень'];
const SEASON_ACC = ['зиму', 'весну', 'лето', 'осень'];
const SEASON_FLAVOR = ['зимой рубят лес и ходят на зверя, поле спит', 'весной пашут и сеют, ставят избы', 'летом сенокос и стройка, посиделки до зари', 'осенью жатва, а после жатвы — свадьбы'];
const HUNT_SEASON = ['Зимой зверь тощий, зато след виден по снегу.', 'Весной зверь худой после зимы, птица летит.', 'Летом ягоды, грибы, рыба в заводях.', 'Осенью зверь жирный — лучшая пора.'];
const SKILL_WORD = x => (x >= 1 ? 'мастер' : x > 0.66 ? 'почти мастер' : x > 0.33 ? 'кое-что умеете' : 'новичок');
const CRAFT_WORD = { farm: 'пахать', wood: 'рубить лес', build: 'строить', stone: 'ломать камень', craft: 'мастерить', gather: 'охотиться', hay: 'косить' };
// a master of the village who could teach the hero his trade
function teacherFor(S, g, a) {
  return g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.master && CRAFT_WORD[m.master] && ((a.xp && a.xp[m.master]) || 0) < 0.95)
    .sort((p, q) => ((a.trust[q.id] || 0) - (a.trust[p.id] || 0)) || p.id - q.id)[0] || null;
}

const seasonKey = S => { const d = S.tick % 360, s = seasonOf(S.tick, S.climate); return Math.floor(S.tick / 360) * 4 + s + (s === 0 && d >= 300 ? 4 : 0); };
const roofCost = g => HOUSE_KIND.house.wood - (g.workshop ? 1 : 0);
// the hero's household: its head (a husband) and its people, as the households rule groups them
function heroFamily(S, g, a) {
  for (const [k, ms] of familiesOf(S, g)) if (ms.includes(a)) return [k, ms];
  return [a.id, [a]];
}
function hasOwnRoof(S, g, ms) { return livingHouses(g).some(h => h.owner && ms.some(m => m.id === h.owner)); }
// the families that need a hand: the one whose house is being raised, the poorest yard
function helpTargets(S, g, a, ms) {
  const fam = familiesOf(S, g), out = [], mine = new Set(ms.map(m => m.id));
  const site = g.site && g.site.kind === 'house' && g.site.forH && !mine.has(g.site.forH) ? S._a.get(g.site.forH) : null;
  if (site) out.push({ head: site.id, why: 'site' });
  let poor = null, pw = 1e9;
  for (const [k, f] of fam) {
    if (mine.has(k) || (site && k === site.id) || !S._a.has(k)) continue;
    const kids = f.filter(m => m.age < 14).length, w = f.reduce((s, m) => s + Math.max(0, m.wealth), 0) / f.length - kids * 0.6;
    if (f.length < 2 && !kids) continue;
    if (w < pw) { pw = w; poor = k; }
  }
  if (poor != null) out.push({ head: poor, why: 'poor' });
  return out;
}
// whom he courts: the unmarried of the other sex near him who would weigh him well
function courtPicks(S, a) {
  const g = a.group && S._g.get(a.group), out = [];
  for (const o of S.agents) {
    if (o.sex === a.sex || o.spouse || o.age < 18 || o.age > 45 || Math.abs(o.age - a.age) > 14 || kin(a, o) || !o.group || o.captive || o.thrall) continue;
    const og = S._g.get(o.group); if (!og || !og.home) continue;
    const d = Math.hypot(a.x - o.x, a.y - o.y); if (o.group !== a.group && d > 320) continue;
    if (g && og !== g && (S.hostility[key(g.id, og.id)] || 0) > 0.55) continue;
    const f = a.sex === 'f' ? a : o, m = a.sex === 'f' ? o : a;
    out.push([o, matchScore(S, f, m, d, S._g.get(m.group), S._g.get(f.group)) + (o.trust[a.id] || 0)]);
  }
  return out.sort((p, q) => q[1] - p[1] || p[0].id - q[0].id).slice(0, 3).map(p => p[0].id);
}

/* --- the question when a season turns --- */
const roofReady = (S, g) => (S.hero.logs || 0) >= roofCost(g);
function seasonOptions(S, a, g, personalOnly = false) {
  const [, ms] = heroFamily(S, g, a), s = seasonOf(S.tick, S.climate), L = S._a.get(g.leader), opts = [];
  // Personal offers need no chief sites. Probing those sites counts lots in townStats.
  const R = personalOnly ? { chief: L === a, opts: [], data: {} } : roleOptions(S, a, g);
  if (!R.chief) opts.push(['serve', 'Работать на общину', `${L ? `${homeHead(a, L, 'староста')} пошлёт, куда нужно.` : 'Община пошлёт, куда нужно.'} Соседи станут больше вас уважать, но своё зерно не прибавится.`]);
  opts.push(...R.opts);
  // where there is nothing to fell, a season of felling is no offer (the card «Своя изба» says so and shows the way out)
  // …nor where the timber lies ready and waits for its turn: that season would go for nothing
  const mine = g.site && g.site.kind === 'house' && g.site.forH === heroFamily(S, g, a)[0];
  if (!hasOwnRoof(S, g, ms) && (mine || g.woodCell != null && !roofReady(S, g))) {
    const H = S.hero, logs = (H.logs || 0), need = roofCost(g);
    opts.push(['roof', 'Ставить свою избу', mine ? 'Сруб уже стоит. Работаете на нём сами, и крыша будет раньше.'
      : `Рубить лес на свою избу: нужно ${need} ${pl(need, 'воз', 'воза', 'возов')} брёвен, у вас ${String(Math.round(logs * 10) / 10).replace('.', ',')}. Навозите лес — и деревня поставит вам избу. В шалаше зимой болеют.`]);
  }
  if (s !== 0 && g.fields.some(f => f.owner === a.id && (g.land === 'private' || f.assart) && !f.pledge && !f.share))
    opts.push(['field', 'Пахать своё поле', 'Половина урожая — ваша, половина — в общий амбар. Зерно будет осенью, после жатвы.']);
  opts.push(['hunt', 'Промысел: охота и сбор', `${HUNT_SEASON[s]} Четверть добычи — ваша, остальное идёт в общий запас${R.chief && g.treasury < g.members.length * 1.5 ? `: там сейчас ${measN(g.treasury)} на ${g.members.length} ${eatersW(g.members.length)}` : ''}. Сколько будет — как повезёт.${R.chief ? '' : ' Староста ворчит: на общину вы не работали.'}`]);
  const M = teacherFor(S, g, a);
  if (M) { const x = (a.xp && a.xp[M.master]) || 0; opts.push(['learn', `Учиться у ${nameCase(M, 'genitive')}`, `${M.name} — ${TITLE[M.master]}. Рядом с мастером учатся втрое быстрее, чем сами. Ваше умение ${CRAFT_WORD[M.master]}: ${SKILL_WORD(x)}.`]); }
  if (L && L !== a && g.members.length >= 5 && a.age >= 20) {
    const P = heroPower(S);
    if (P && P.L) opts.push(['canvass', 'Ходить по дворам, собирать своих', `Просить людей поддержать вас вместо старосты ${nameCase(L, 'genitive')}${a.spouse === L.id ? `, ${fem(L, 'вашего мужа', 'вашей жены')}` : ''}. Сейчас за вас ${P.n} из ${P.of}. Старосте это не понравится.`]);
  }
  if (!a.spouse && a.age >= 18 && S.tick - (a.widowT || -1e9) >= 360) {
    const picks = courtPicks(S, a);
    if (picks.length) opts.push(['court', 'Ходить на посиделки', `Вечерами — к молодым: ${picks.map(id => S._a.get(id).name).join(', ')}. Подарки стоят немного зерна. Кому приглянетесь — ${a.sex === 'f' ? 'посватается' : 'сама захочет пойти за вас'}.`]);
  }
  const help = helpTargets(S, g, a, ms);
  help.forEach((t, i) => {
    const o = S._a.get(t.head);
    opts.push([i ? 'help2' : 'help', t.why === 'site' ? `Помогать ставить избу ${nameCase(o, 'dative')}` : `Помогать семье ${nameCase(o, 'genitive')}`,
      `${t.why === 'site' ? 'Работаете на их срубе.' : 'Беднейший двор: им не хватает рук.'} Зерна это не даст, зато эта семья будет у вас в долгу, а люди станут о вас лучше думать.`]);
  });
  return { opts, help, data: R.data, chief: R.chief };
}
function askSeason(S, a, g, O = seasonOptions(S, a, g)) {
  const H = S.hero, s = seasonOf(S.tick, S.climate), { opts, help, data, chief } = O;
  const last = H.seasons && H.seasons[H.seasons.length - 1];
  const why = last && last.key === H.seasonAsked - 1 ? [`${SEASON_NOM[last.s]} позади: ${last.lines[0].replace(/^([^:]{2,30}): /, '$1 — ')}`, ...last.lines.slice(1)] : [];
  if (H.daylife && H.habitWhy) data.reconsider = true; // Ш6: a broken habit explicitly calls the player back
  if (H.habitWhy) { if (!why.length || !why[0].includes(H.habitWhy)) why.unshift(`что нового: ${H.habitWhy.replace('ваш запас меньше', 'ваш запас опускался ниже')}`); delete H.habitWhy; } // КМ8: what changed since the habit was set
  if (why.length > 1 && why[0].includes('брёвен на избу хватает')) why.splice(1, why.length, ...why.slice(1).map(w => w.replace(/: брёвен на избу хватает.*$/, ': леса на избу вы навозили'))); // not the same twice
  why.push(`ваш запас — ${fmtM(a.wealth)}; ${SEASON_FLAVOR[s]}`);
  if (roofReady(S, g) && !hasOwnRoof(S, g, heroFamily(S, g, a)[1]) && !opts.some(p => p[0] === 'roof') && !why.some(w => w.includes('брёвен на избу хватает'))) why.unshift(`брёвен на избу хватает: деревня поставит её ${s === 0 ? 'после морозов' : 'в свой черёд'}`);
  roofChoices(S, a, g, opts, why, data);
  if (chief) H.council = { t: S.tick, ids: (data.priced || []).slice() }; // what the council weighed: not asked again within the year
  // ИВ0: the default is the work he is already doing (if it is still open to him), not the village's call
  const same = !chief && last && last.key === H.seasonAsked - 1 && last.k !== 'help' && opts.some(p => p[0] === last.k) ? last.k : null;
  ask(S, 'season', { ...data, title: `${SEASON_NOM[s]} ${Math.floor(S.tick / 360)}-го года: чем займётесь?`, why, def: chief ? 'rule' : same || 'serve', opts, help: help.map(t => t.head), s });
}
// совет при цене (разбор 6): a chief's council whose choices all cost nothing is no choice: he rules on, and the council
// is called only when some deed has a price (58-chief chiefPrice) he has not weighed within the year, or his own roof is
// in question. The deeds stay on his card, prices and all.
const COUNCIL_AGAIN = 360;
// Returns true when he went on; else the options read, for the council itself (they are read once: a site's place found
// while reading counts in the town's stats)
function quietSeason(S, a, g) {
  const H = S.hero, O = seasonOptions(S, a, g), { opts, help, data, chief } = O;
  if (g.leader !== a.id || data.stayDeal != null) return O; // a lodger whose host has work for him has something to choose; a bed alone is nothing to weigh
  if (!chief || !opts.some(p => p[0] === 'rule')) return O;
  if (!hgrHard(S)) { // in the hungry winter there is one thing to weigh, and it is weighed every day (58-hungry)
    if (opts.some(p => p[0] === 'roof')) return O;
    const C = H.council && S.tick - H.council.t < COUNCIL_AGAIN ? H.council.ids : [];
    if ((data.priced || []).some(id => !C.includes(id))) return O;
  }
  const x = { ...data, k: 'season', opts, help: help.map(t => t.head), s: seasonOf(S.tick, S.climate) };
  const r = seasonPick(S, a, x, 'rule', (txt, ok) => ({ ok: ok !== false, said: txt }));
  if (!r.ok || !H.task) return O;
  H.task.quiet = 1;
  const St = S.stats.asks || (S.stats.asks = {}); St.councilQuiet = (St.councilQuiet || 0) + 1;
  return true;
}

/* --- the answer --- */
function seasonPick(S, a, x, opt, said) {
  const H = S.hero, g = a.group && S._g.get(a.group);
  if (!g || !g.home) return said('Поздно: вы не в деревне', false);
  if (opt === 'build' || opt === 'build2') opt = 'rule'; // «Строить» at the council: he rules on, and the place is shown on the map (49-raise)
  const T = { k: opt === 'help2' ? 'help' : opt, s: x.s, key: H.seasonAsked, t: S.tick, w0: a.wealth, got: 0, days: 0, logs0: H.logs || 0, st0: a.status };
  if (opt === 'hostWork') {
    const lodging = currentLodging(S, a, g);
    if (!lodging || lodging.d.id !== x.stayDeal || lodging.host.id !== x.stayHost) {
      delete H.seasonAsked;
      return said('Вы уже не живёте в этом дворе.', false);
    }
    T.k = 'help';
    T.who = x.stayHost;
    T.stayDeal = x.stayDeal;
    T.helpDays = 0;
  }
  if (opt === 'pairRoof') {
    if (a.house || !a.shelter || !canPairCutter(a, S._a.get(x.cutter))) {
      delete H.seasonAsked;
      return said('Вместе рубить уже не получится.', false);
    }
    T.k = 'roof';
    T.cutter = x.cutter;
    T.bought = 0;
    T.hid = a.id;
    T.g = g.id;
  }
  if (opt === 'help' || opt === 'help2') T.who = (x.help || [])[opt === 'help2' ? 1 : 0];
  if (opt === 'court') T.who = courtPicks(S, a);
  if (opt === 'hunt') T.luck = x.huntLuck ?? Math.round((0.55 + dramaRoll(S, 'season') * 0.9) * 100) / 100; // a fat season or a lean one: nobody knows beforehand
  if (opt === 'learn') { const M = teacherFor(S, g, a); if (!M) return said('Поздно: учиться не у кого', false); T.who = M.id; T.job = M.master; T.xp0 = (a.xp && a.xp[M.master]) || 0; }
  if (opt === 'canvass') { const P = heroPower(S); T.sup0 = P && P.n || 0; }
  if (ROLE_SEASON[opt]) { const err = rolePick(S, a, g, x, opt, T); if (err) return said(err, false); } // m84
  const L = S._a.get(g.leader); if (L && L !== a) T.L = L.id, T.lt0 = L.trust[a.id] || 0;
  if (T.k === 'help' && (T.who == null || !S._a.has(T.who))) return said('Поздно: помогать некому', false);
  H.task = T; a.htask = T.k;
  if (ROLE_SEASON[T.k]) orderPick(S, a, g, T); // КМ9.1: a raid, peace or a retinue goes into the journal
  heroTaskJob(S, g);
  return said('');
}

// The water and the watch are nobody's to skip, but they are not the hero's for life either: the month's duty goes by skill,
// so one who carried water once carried it every month, and the work he had chosen for the season never began (51 days of
// «ставить свою избу» without a log). While he has a work of his own, the best of those free for it stands in for him.
// In a small village by the sea everybody left may be in the boats or with the herd: then one of them comes ashore.
const OWN_WORK = new Set(['roof', 'hunt', 'field', 'learn', 'help']);
const DUTY_FREE = ['gather', 'wood', 'farm', 'build', 'hay', 'stone', 'craft', 'fish', 'herd'], DUTY_RANK = m => (m.job === 'gather' ? 0 : m.job === 'fish' || m.job === 'herd' ? 2 : 1);
function dutySub(S, g, a) {
  const job = a.job; if (job !== 'guard' && job !== 'water') return null;
  return g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.age >= 14 && m.age <= 62 && !m.car && !m.war && !m.sick && DUTY_FREE.includes(m.job))
    .sort((p, q) => DUTY_RANK(p) - DUTY_RANK(q) || (q.xp?.[job] || 0) - (p.xp?.[job] || 0) || p.id - q.id)[0] || null;
}
/* --- where the hero works (called at the end of jobs and when he chooses) --- */
function heroTaskJob(S, g) {
  const H = S.hero, T = H && H.task; if (!T || !H.decide || H.dead) return;
  const a = S._a.get(H.id); if (!a || a.group !== g.id || !g.home || a.car || a.war) return;
  const job0 = a.job;
  if (a.job === 'guard' || a.job === 'water') {
    const m = OWN_WORK.has(T.k) && dutySub(S, g, a); if (!m) return; // nobody to stand in: the duty comes first
    const { job, slot, firewood, haySlot, herdSlot } = m;
    m.job = a.job; Object.assign(a, DUTY_RANK({ job }) === 2 ? { job: 'gather' } : { job, slot, firewood, haySlot, herdSlot });
    if (m.load > 0 && m.lk) { addStock(g, m.lk, m.load); m.load = 0; m.haul = false; m.lk = null; }
  }
  if (T.k === 'roof') {
    const [k] = heroFamily(S, g, a), mine = g.site && g.site.kind === 'house' && g.site.forH === k;
    if (mine) a.job = 'build';
    else if (g.woodCell != null) { a.job = 'wood'; a.firewood = false; }
  } else if (T.k === 'hunt') a.job = 'gather';
  else if (ROLE_SEASON[T.k]) roleJob(S, a, g, T); // m84
  else if (T.k === 'learn') {
    const M = S._a.get(T.who);
    if (M && M.group === g.id) { a.job = T.job; if (T.job === 'farm') a.slot = M.slot; if (T.job === 'wood') a.firewood = false; if (T.job === 'hay') a.haySlot = M.haySlot; }
  }
  else if (T.k === 'field') {
    const i = g.fields.findIndex(f => f.owner === a.id && !f.pledge && !f.share);
    if (i >= 0 && seasonOf(S.tick, S.climate) !== 0) { a.job = 'farm'; a.slot = i; }
  } else if (T.k === 'help') {
    const o = S._a.get(T.who), site = g.site && g.site.kind === 'house' && g.site.forH === T.who;
    if (site) a.job = 'build';
    else if (o && o.group === g.id && ['farm', 'wood', 'build', 'gather', 'hay', 'herd'].includes(o.job)) { a.job = o.job; if (o.job === 'farm') a.slot = o.slot; if (o.job === 'wood') a.firewood = o.firewood; if (o.job === 'hay') a.haySlot = o.haySlot; if (o.job === 'herd') a.herdSlot = o.herdSlot; }
  }
  // serve and court: the village sends him where it needs him (courting is in the evenings)
  // a new work: what he was carrying for the old one is put in the store first (a gatherer cannot reach the store
  // with a load: see QUESTIONS 2026-12-11)
  if (a.job !== job0 && a.load > 0 && a.lk) { addStock(g, a.lk, a.load); a.load = 0; a.haul = false; a.lk = null; }
}
// the timber he fells while building his own house is his own
function heroLogs(S, a, v) { if (a.htask === 'roof' && S.hero && S.hero.id === a.id && S.hero.task) { S.hero.logs = (S.hero.logs || 0) + v; S.hero.task.got += v; } }
// a quarter of a hunt is his (more in a fat season), the rest goes to the village's store the same evening (he does not carry it about)
function heroCatch(S, a, v) {
  if (a.htask !== 'hunt' || !S.hero || S.hero.id !== a.id || !S.hero.task) return v;
  const g = S._g.get(a.group), keep = v * 0.25 * (S.hero.task.luck || 1);
  a.wealth += keep; S.hero.task.got += keep;
  if (g) addStock(g, 'food', v - keep);
  return 0;
}
// the households rule: a lone man who has brought in his own timber sets up house (whatever he does this season)
function heroSetsUp(S, ms) {
  const H = S.hero; if (!H || !H.decide || !(H.logs || H.home)) return false;
  const g = S._g.get(ms[0].group);
  return !!g && ms.some(m => m.id === H.id) && ((H.logs || 0) >= roofCost(g) || heroHomeOrdered(S, g)); // …or the chief ordered it (58-chief)
}
// …and his house is the next to be raised
function heroRoofNext(S, g, fam) {
  const H = S.hero; if (!H || !H.decide || !((H.logs || 0) >= roofCost(g) || heroHomeOrdered(S, g))) return;
  const a = S._a.get(H.id); if (!a || a.group !== g.id) return;
  for (const [k, ms] of fam) if (ms.includes(a)) {
    if (hasOwnRoof(S, g, ms)) return;
    if (g.site && g.site.kind === 'house' && g.site.forH === k) return;
    if (!g.yardNext || g.yardNext.head !== k) g.yardNext = { head: k, hk: 'house', parent: null, q: quarterFor(S, g, ms, S._a.get(k)) };
    return;
  }
}

// he married while his house was being raised: the family has another head now, and the house is still theirs
function heroHouseKeep(S, g, a) {
  const st = g.site && g.site.kind === 'house' ? g.site : null, mine = [a.id, a.spouse], hs = g.houses.filter(h => h.forH && !h.owner && mine.includes(h.forH));
  if (!(st && mine.includes(st.forH)) && !hs.length) return;
  const [k, ms] = heroFamily(S, g, a), fix = x => { if (x.forH !== k && ms.some(m => m.id === x.forH)) x.forH = k; };
  if (st) fix(st); hs.forEach(fix);
}

/* --- every day --- */
function seasonDay(S) {
  wordDay(S); // «Слово героя»: the word goes on after him too (58-word)
  const H = S.hero, a = heroDeciding(S);
  if (!a) return;
  // a save from before Фаза А: a season of building was a season of ruling with an order in hand, and the place is no question any more
  if (H.task && H.task.k === 'build') H.task.k = a.htask = 'rule';
  if (H.asks && H.asks.some(x => x.k === 'place')) H.asks = H.asks.filter(x => x.k !== 'place');
  if (H.task && H.task.hid !== undefined && H.task.hid !== a.id) { H.task = null; } // a new hero (the heir) chooses afresh
  const g = a.group && S._g.get(a.group), k = seasonKey(S), T = H.task;
  if (a.spouse && g && g.home) heroHouseKeep(S, g, a);
  if (H.logs && g && g.home && S.tick % 30 === 0 && hasOwnRoof(S, g, heroFamily(S, g, a)[1]) && !(T && T.k === 'roof')) H.logs = 0; // the timber went into his house
  // КМ10.5: a chief's work ends with the chief's place; after the fall the season's question comes at once
  const fell = T && !askOpen(S, 'fall') && ((CHIEF_K.includes(T.k) && g && g.leader !== a.id) || (H.fall && S.tick - H.fall.t < 60 && g && T.g != null && g.id !== T.g));
  if (T && ((T.key !== k && !(T.favor && S.tick - T.t < FAVOR_DAYS)) || !g || !g.home || g.id !== (T.g ?? g.id) || fell)) { // КМ10.1: a promised work runs its days
    seasonEnd(S, a, g, T);
    if (fell && g && g.home) { delete H.seasonAsked; if (g.leader !== a.id) H.habitWhy = 'вы больше не глава деревни'; }
  }
  else if (T) { seasonWork(S, a, g, T); if (H.task === T) seasonCase(S, a, g, T); }
  if (g && g.home) promisesDay(S, a, g); // КМ10.3
  if (H.home) chiefHomeDay(S, a, g); // изба вождю (58-chief)
  if (g && g.home && g.leader === a.id) chiefFadeDay(S, a, g); // гибнущая деревня (58-chief)
  if (!H.task && g && g.home && H.seasonAsked !== k && !askOpen(S, 'season') && !tableOn(S)) { H.seasonAsked = k; if (!habitSeason(S, a, g)) { const O = quietSeason(S, a, g); if (O !== true) askSeason(S, a, g, O); } } // КМ8: a kept habit goes on without the question; while a table is open the council waits for its end (asked then, it was wiped unheard)
}
function seasonWork(S, a, g, T) {
  T.hid = a.id; T.g = g.id; T.days++;
  const L = T.L != null && S._a.get(T.L);
  roleWarDay(S, T); // m84: a war he sent or led
  if (ROLE_SEASON[T.k]) roleWork(S, a, g, T);
  else if (T.k === 'serve') {
    a.status += 0.012;
    if (L && L !== a) bump(L, a, 0.003);
  } else if (T.k === 'hunt') {
    if (L && L !== a) bump(L, a, -0.002);
  } else if (T.k === 'learn') {
    const M = S._a.get(T.who);
    if (M && M.group === g.id && a.job === T.job) { const x = (a.xp[T.job] || 0); if (x < 0.999) a.xp[T.job] = Math.min(0.999, x + 0.0018); if (dramaRoll(S, 'season') < 0.1) bump(M, a, 0.01); }
  } else if (T.k === 'canvass') {
    const ms = g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.id !== g.leader && m.age >= 16);
    const m = ms.length && dramaRoll(S, 'season') < 0.6 ? ms[Math.floor(dramaRoll(S, 'season') * ms.length)] : null;
    if (m) bump(m, a, 0.015 + 0.02 * Math.max(0, a.rep || 0));
    if (L && L !== a) bump(L, a, -0.003);
  } else if (T.k === 'help') {
    const o = S._a.get(T.who);
    if (!o || o.group !== g.id) return;
    for (const id of g.members) { const m = S._a.get(id); if (m && m.age >= 14 && (m.id === o.id || m.spouse === o.id || m.father === o.id || m.mother === o.id)) bump(m, a, 0.006); }
    bump(a, o, 0.002);
    if (T.stayDeal) { T.helpDays++; offerWinter(S, a, g, T); }
  } else if (T.k === 'court') {
    const night = (S.tick - T.t) % 2 === 0; // every other evening at the gatherings
    if (!night) return;
    const who = (T.who || []).map(id => S._a.get(id)).filter(o => o && !o.spouse && !a.spouse);
    if (!who.length) return;
    a.wealth -= COURT_GIFT;
    for (const o of who) if (dramaRoll(S, 'season') < COURT_MEET) { bump(o, a, 0.035 + 0.02 * Math.max(0, a.rep || 0)); bump(a, o, 0.025); T.met = (T.met || 0) + 1; }
    if (S.tick - T.t >= 40 && (S.tick - T.t) % COURT_ASK === 0 && !askOpen(S, 'wed')) {
      const o = who.slice().sort((p, q) => (q.trust[a.id] || 0) - (p.trust[a.id] || 0))[0];
      if (o && (o.trust[a.id] || 0) > 0.38 && !askRefused(S, 'wed', o.id)) {
        const f = a.sex === 'f' ? a : o, m = a.sex === 'f' ? o : a;
        if (courtAnswer(S, f, m).ok) { askWed(S, f, m); T.asked = o.id; }
      }
    }
  }
}
function seasonEnd(S, a, g, T) {
  const H = S.hero, lines = [], L = T.L != null && S._a.get(T.L);
  const gain = a.wealth - T.w0, lt = L ? (L.trust[a.id] || 0) - (T.lt0 || 0) : 0;
  if (ROLE_SEASON[T.k]) { roleEnd(S, a, g, T, lines); orderSeasonEnd(S, T, lines); } // m84, КМ9.1
  else if (T.k === 'serve') {
    lines.push(`вы работали на общину${T.days ? ` ${T.days} ${pl(T.days, 'день', 'дня', 'дней')}` : ''}`);
    if (L && lt > 0.1) lines.push(`староста ${L.name} вами ${fem(L, 'доволен', 'довольна')}`);
    if (Math.floor(T.st0 / (T.st0 + 10) * 4) < Math.floor(a.status / (a.status + 10) * 4)) lines.push('к вашему слову стали прислушиваться');
  } else if (T.k === 'roof') {
    const need = g ? roofCost(g) : 6, [k, ms] = g ? heroFamily(S, g, a) : [a.id, [a]];
    if (g && hasOwnRoof(S, g, ms)) { lines.push('изба готова — вы живёте в своём доме'); H.logs = 0; }
    else if (g && g.site && g.site.kind === 'house' && g.site.forH === k && g.site.prog >= g.site.need * 0.05) lines.push(`сруб вашей избы поднят на ${Math.round(100 * g.site.prog / g.site.need)} из ста`);
    else if ((H.logs || 0) >= need) lines.push(`брёвен на избу хватает: ваша изба — следующая${seasonOf(S.tick, S.climate) === 0 ? ', как сойдёт мороз' : ''}`);
    else lines.push(`вы навозили брёвен: ${String(Math.round((H.logs || 0) * 10) / 10).replace('.', ',')} из ${need} ${pl(need, 'воза', 'возов', 'возов')}`);
  } else if (T.k === 'hunt') {
    lines.push(`промысел дал вам ${fmtM(T.got)}${(T.luck || 1) > 1.15 ? ': зверя было много' : (T.luck || 1) < 0.8 ? ': сезон выдался худой' : ''}`);
    if (L && lt < -0.08) lines.push(`староста ${L.name} ворчит: на общину вы не работали`);
  } else if (T.k === 'field') {
    lines.push(gain > 0.3 ? `своё поле прибавило к запасу` : 'хлеб со своего поля придёт с жатвой');
  } else if (T.k === 'court') {
    const who = (T.who || []).map(id => S._a.get(id)).filter(Boolean), liked = who.filter(o => (o.trust[a.id] || 0) > 0.2);
    if (a.spouse) lines.push(fem(a, `вы женились на ${nameCase(S._a.get(a.spouse) || { name: '?' }, 'prepositional')}`, `вы вышли замуж за ${nameCase(S._a.get(a.spouse) || { name: '?' }, 'accusative')}`));
    else if (liked.length) lines.push(`вы ${fem(a, 'приглянулись', 'приглянулись')}: ${liked.map(o => o.name).join(', ')}`);
    else { const o = who.filter(m => !m.spouse && (m.trust[a.id] || 0) > 0.05).sort((p, q) => (q.trust[a.id] || 0) - (p.trust[a.id] || 0) || p.id - q.id)[0]; lines.push(o ? `на посиделках ближе всех к вам ${o.name}, но до сватов ещё далеко` : 'на посиделках вас пока не замечают'); }
    const o = !a.spouse && T.asked && S._a.get(T.asked);
    if (o) lines.push(a.sex === 'f' ? `${o.name} сватался к вам` : `${o.name} ${fem(o, 'хотел', 'хотела')} пойти за вас`);
  } else if (T.k === 'learn') {
    const M = S._a.get(T.who), x = (a.xp && a.xp[T.job]) || 0;
    if (M) { bond(S, a, M, 'mentor', `${M.name} учит ремеслу`, 0.5); bond(S, M, a, 'pupil', `${a.name} учится у меня`, 0.5); a.teacherName = M.name; }
    lines.push(`вы учились у ${M ? nameCase(M, 'genitive') : 'мастера'} ${CRAFT_WORD[T.job] || ''}: теперь вы ${SKILL_WORD(x)}`);
  } else if (T.k === 'canvass') {
    const P = heroPower(S);
    lines.push(P && P.L ? `за вас встанут ${P.n} из ${P.of}${P.n > (T.sup0 || 0) ? `, было ${T.sup0 || 0}` : ''}; чтобы взять власть, нужно ${(Math.floor(P.need * P.of) + 1)}` : 'собирать своих больше не нужно');
    if (L && lt < -0.08) lines.push(`староста ${L.name} косится на вас`);
  } else if (T.k === 'help') {
    const o = S._a.get(T.who);
    if (T.favor && o && T.days >= 30) favorSeasonEnd(S, a, g, T, o, lines); // КМ10.1: a season's work for one who needed hands
    else if (o && (!T.changed || T.days >= 30) && (o.trust[a.id] || 0) > 0.3) {
      bond(S, o, a, 'debt', `${a.name} помогал${fem(a, '', 'а')} ${T.changed ? 'двору' : 'весь сезон'}`, 0.6);
      a.rep = Math.min(1, (a.rep || 0) + 0.05);
      lines.push(`семья ${nameCase(o, 'genitive')} вам обязана, о вас добрая молва`);
    } else if (o) lines.push(`семья ${nameCase(o, 'genitive')} стала вам ближе`);
    else lines.push('помогать стало некому');
  }
  if (T.cutter) lines.push(timberAccount(S, T));
  for (const n of T.notes || []) if (!(T.k === 'court' && a.spouse && n.startsWith('вы выбрали'))) lines.push(n); // the wedding has said it
  if (Math.abs(gain) >= 0.5) lines.push(`запас ${gain > 0 ? 'вырос' : 'убыл'} на ${fmtM(Math.abs(gain))}`);
  const rec = { key: T.key, s: T.s, k: T.k, lines, ...(T.habit && { habit: 1 }), ...(T.quiet && { quiet: 1 }) };
  (H.seasons || (H.seasons = [])).push(rec); if (H.seasons.length > 8) H.seasons.shift();
  H.task = null; a.htask = null;
}
// ИВ0 «Правда экрана»: one truth about the hero's roof for every screen. Where he lives (live): his own house (his or his
// spouse's), his parents' house, kin's, a host's by a deal, a lean-to, nothing. And, while there is no own house, how his
// own one goes (build): timber gathered → enough timber, waiting for its turn → the frame rising → raised, moving in. Read-only.
function heroRoof(S) {
  const H = S.hero, a = H && S._a.get(H.id); if (!a) return null;
  const g = a.group && S._g.get(a.group);
  if (!g || !g.home) return { live: 'road', build: null };
  const [k, ms] = heroFamily(S, g, a), need = roofCost(g), logs = Math.round((H.logs || 0) * 10) / 10;
  const h = houseOf(g, a.house), o = h && h.owner && S._a.get(h.owner);
  let live = 'none', host = null;
  if (h && o && (o.id === a.id || o.id === a.spouse)) live = 'own';
  else if (h && o) {
    const sp = a.spouse && S._a.get(a.spouse), par = p => p && (o.id === p.father || o.id === p.mother);
    live = par(a) || par(sp) ? 'parents' : kin(o, a) || (sp && kin(o, sp)) ? 'kin' : 'lodge';
    host = { id: o.id, name: o.name };
  } else if (h) live = 'kin';
  else if (a.shel || a.shelter) live = 'shelter';
  if (live === 'own' || hasOwnRoof(S, g, ms.filter(m => m.id === a.id || m.id === a.spouse))) return { live: 'own', build: null };
  const his = id => id === k || ms.some(m => m.id === id), site = g.site && g.site.kind === 'house' && his(g.site.forH) ? g.site : null;
  const T = H.task, roofWork = !!(T && T.k === 'roof');
  let build = null;
  const ready = livingHouses(g).find(x => his(x.forH) && !x.owner); // raised, the family moves in at the month's turn
  if (ready) build = { stage: 'ready', x: ready.x, y: ready.y, logs, need };
  else if (site) build = { stage: 'frame', pct: Math.max(1, Math.min(99, Math.round(100 * (site.prog || 0) / Math.max(1, site.need || 1)))), x: site.x, y: site.y, logs, need };
  else if (heroHomeOrdered(S, g)) build = { stage: 'ordered', wood: Math.floor(g.wood || 0), need, logs, next: !!(g.yardNext && g.yardNext.head === k) }; // the chief's order (58-chief)
  else if (logs >= need) build = { stage: 'enough', logs, need, next: !!(g.yardNext && g.yardNext.head === k) };
  else if (logs > 0 || roofWork) build = { stage: 'logs', logs, need };
  return { live, host, build };
}
// for the page: the season's work now, its progress, and the past seasons
function heroSeason(S) {
  const H = S.hero; if (!H) return null;
  const a = S._a.get(H.id), T = H.task, g = a && a.group && S._g.get(a.group);
  let now = null;
  if (T && a) {
    const L = T.L != null && S._a.get(T.L);
    now = { k: T.k, s: T.s, days: T.days, got: Math.round(T.got * 10) / 10, who: T.k === 'help' ? [T.who] : T.k === 'court' ? T.who || [] : [] };
    now.notes = (T.notes || []).slice();
    if (T.cutter) now.notes.push(timberAccount(S, T));
    if (T.stayDeal && !T.offered) now.notes.push(`помогаете двору, дней — ${T.helpDays} из ${HOST_DAYS}`);
    if (T.habit) now.habit = 1;
    if (T.quiet) now.quiet = 1;
    if (T.k === 'hunt' && T.days >= 20) now.luck = T.luck > 1.15 ? 'зверя много' : T.luck < 0.8 ? 'зверя мало' : '';
    if (T.k === 'learn') { const M = S._a.get(T.who); now.teacher = M ? M.name : ''; now.craft = CRAFT_WORD[T.job] || ''; now.skill = SKILL_WORD((a.xp && a.xp[T.job]) || 0); }
    if (T.k === 'canvass') { const P = heroPower(S); if (P && P.L) { now.sup = P.n; now.of = P.of; now.need = (Math.floor(P.need * P.of) + 1); } }
    if (T.k === 'roof' && g) {
      const [k] = heroFamily(S, g, a);
      now.logs = Math.round((H.logs || 0) * 10) / 10; now.need = roofCost(g);
      if (g.site && g.site.kind === 'house' && g.site.forH === k && g.site.prog > 0) now.frame = Math.round(100 * g.site.prog / g.site.need);
    }
    if (T.k === 'court') now.liked = (T.who || []).map(id => S._a.get(id)).filter(Boolean).map(o => ({ id: o.id, name: o.name, t: Math.round((o.trust[a.id] || 0) * 100) / 100 }));
    if (L) now.leader = L.name;
    if (ROLE_SEASON[T.k]) now.tail = roleTail(S, a, g, T); // m84
  }
  return { now, past: (H.seasons || []).slice(), name: SEASON_ACC, habit: habitView(S) };
}
