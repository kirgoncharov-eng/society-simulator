/* ---------- Свои не уходят молча ----------
   Found by playing by hand: the hero stood by the old chief, the village threw the chief down, and within a year his sworn
   brother, his friend with her husband and the old chief himself had gone — «не ладит с вождём». The best drama of that
   life, and the page never said a word of it: he looked up, and the village was half empty.
   Now one who is dear to the hero comes to him before he goes. The world still says who has had enough and why (61-monthly:
   the exits and the exiles; 10-island: the families that sail; 57-woodland: those who go where there is forest); the hero is
   only asked what he does about it: ask him to stay, stand up for him, go together, give bread for the road, let him go.
   What is dear: kin, a sworn brother, a friend, one whose roof he shares, one who trusts him much and is trusted back.
   S.hero.bye remembers the ones who left. «Пока здесь вождём она, меня не жди» is a promise: when that chief is gone, he
   comes back by himself (byeDay), and in between he sends word (58-scenes-farewell). One who goes while a question can not
   come is at least named by a line of the hero's story. Every hook stands behind S.hero; chance is dramaRoll, said on the
   button. The world without a hero is byte for byte the same. */
const BYE_BREAD = 2, BYE_KEEP = 3, BYE_CREW = 3, BYE_LEFT = 3, BYE_FEE = 4, BYE_GAP = 40, BYE_STAY = 270, BYE_BACK = 0.06, BYE_NEAR = 12;
ASK_OPT.push('less');
// what he is to the hero, or ''
function byeTie(S, a, m) {
  if (!a || !m || m === a || m.age < 14 || a.spouse === m.id) return '';
  const b = [bondOf(a, m), bondOf(m, a)].filter(Boolean).map(x => x[0]); if (b.includes('enemy') || b.includes('rival')) return '';
  const w = homeWord(a, m); if (w) return w; if (kin(a, m)) return fem(m, 'ваш брат', 'ваша сестра');
  if (b.includes('sworn')) return fem(m, 'ваш побратим', 'ваша названая сестра'); if (b.includes('friend')) return fem(m, 'ваш друг', 'ваша подруга');
  if (byeHost(S, a, m)) return fem(m, 'хозяин дома, где вы живёте', 'хозяйка дома, где вы живёте');
  return (m.trust[a.id] || 0) >= 0.5 && (a.trust[m.id] || 0) >= 0.3 ? 'вы давно верите друг другу' : '';
}
const byeHost = (S, a, m) => { const g = a.lodger && a.group === m.group && S._g.get(a.group), h = g && houseOf(g, a.house); return !!h && h.owner === m.id; };
const byeMe = (S, g) => { const a = S.hero && S._a.get(S.hero.id); return willHero(S, a) && a.group === g.id && !unfree(a) ? a : null; };
const byeK = S => S.hero.byeK || (S.hero.byeK = {}); // who has given his word to stay, and till when
// who would go with him: his own house, and those who do not believe the chief either
function byeCrew(S, g, a, m, L) {
  const own = new Set([a.id, a.spouse, L && L.id, L && L.spouse]), sp = m.spouse && S._a.get(m.spouse), l = [m]; if (sp && sp.group === g.id && !own.has(sp.id)) l.push(sp);
  for (const id of g.members) { const o = S._a.get(id); if (!o || own.has(id) || l.includes(o) || o.age < 16 || unfree(o) || (L && (o.patron === L.id || kin(o, L)))) continue;
    if (byeTie(S, a, o) ? (L ? (o.trust[L.id] || 0) < 0.2 : false) : L && (o.trust[L.id] || 0) < 0 && (o.trust[a.id] || 0) + (o.trust[m.id] || 0) > 0.3) l.push(o); }
  return l;
}
// a village that would take both
function byeShelter(S, a, m) { const f = friendVillage(S, a), ok = q => willTakes(S, a, q) && !exiledBy(S, m, q.id); return f && ok(f.g) ? f.g : S.groups.filter(q => q.home && !q.dead && q.id !== a.group && ok(q)).sort((p, q) => q.treasury / q.members.length - p.treasury / p.members.length || p.id - q.id)[0] || null; }
const byeOdds = (S, a, m, base) => clamp(base + 0.5 * (m.trust[a.id] || 0) + (kin(a, m) ? 0.12 : 0) + Math.max(0, bondW(m, a)) * 0.2 - (byeK(S)[m.id] ? 0.3 : 0), 0.08, 0.85);
// the question; true: he does not go today (he waits for the answer, or for the evening when it can be asked)
function byeAsk(S, g, L, m, how, x = {}) {
  const a = byeMe(S, g); if (!a) return false; const H = S.hero; if (H.byeK && H.byeK[m.id] > S.tick && how !== 'cast' && how !== 'sea') return true; // stopped on the road in the night (58-scenes-secret), dear to the hero or not
  const tie = byeTie(S, a, m); if (!tie) return false;
  if (byeK(S)[m.id] > S.tick) return true; // he has stayed for the hero's sake: he keeps to it for the better part of a year
  if (askOpen(S, 'will', q => q.what === 'bye' && q.who === m.id)) return true; if (tableOn(S)) return how !== 'cast';
  if (S.tick - (H.byeT ?? -1e9) < BYE_GAP || askOpen(S, 'will', q => q.what === 'bye')) { byeNote(S, a, g, m, how, L); return false; }
  const lead = L === a, he = fem(m, 'он', 'она'), him = fem(m, 'него', 'неё'), sp = m.spouse && S._a.get(m.spouse), two = sp && sp.group === g.id && sp.id !== g.leader ? sp : null, opts = [], d = { how, who: m.id, g1: g.id, L: L ? L.id : undefined, urgent: true };
  const went = H.bye ? H.bye.filter(q => q.g === g.id && S.tick - q.t < 540).length : 0, p = byeOdds(S, a, m, how === 'sea' ? 0.08 : how === 'wood' ? 0.15 : 0.2);
  // ask him to stay, or speak for him
  if (how === 'cast') {
    const q = clamp(0.25 + 0.4 * (a.rep || 0) + 0.02 * Math.min(10, a.status || 0) + 0.3 * (L.trust[a.id] || 0), 0.1, 0.8); d.p2 = q;
    if (a.wealth >= BYE_FEE + 1) opts.push(['pay', `Внести за ${him} виру: ${fmtM(BYE_FEE)}`, `${m.name} останется и будет у вас в долгу. Так принято: старое прощают за зерно.`]);
    opts.push(['stand', `Встать и сказать за ${him} при всех`, `Послушают ${willTimes(q)}. Нет — ${fem(m, 'его', 'её')} выведут за ворота, а вождь запомнит, за кого вы просили.`]);
  } else {
    d.p = p; if (how === 'quit' && lead && g.take > 0.12) opts.push(['less', `Брать себе меньше: ${P0(g.take * 0.65)} урожая вместо ${P0(g.take)}`, `${m.name} останется. Другие тоже заметят.`]);
    opts.push(['talk', 'Просить остаться', `${byeK(S)[m.id] ? 'Однажды вы уже просили. ' : ''}Послушает ${willTimes(p)}. Останется ради вас — и какое-то время будет терпеть.`]);
    if (how === 'quit' && !lead && L && a.spouse !== L.id && !['enemy', 'rival'].includes((bondOf(L, a) || [])[0])) { const q = clamp(willHears(L, a), 0.15, 0.8); d.p2 = q; opts.push(['stand', `Пойти к ${nameCase(L, 'dative')} и просить за ${him}`, `${L.name} уступит ${willTimes(q)}: ${m.name} останется и будет у вас в долгу. Нет — вы и сами поссоритесь с вождём.`]); }
  }
  // go together
  if (!lead && how !== 'sea') {
    const crew = how === 'wood' ? [] : byeCrew(S, g, a, m, L), mine = willSpouseHere(S, a), rest = g.members.length - crew.length - 1 - (mine ? 1 : 0), T = how === 'wood' ? (willTakes(S, a, x.to) ? x.to : null) : byeShelter(S, a, m), wife = mine && (mine.trust[a.id] || 0) > 0 && mine.id !== g.leader ? ` ${mine.name} пойдёт с вами.` : '';
    if (how !== 'wood' && crew.length >= BYE_CREW && rest >= BYE_LEFT) { d.crew = crew.map(o => o.id); const n = crew.slice(0, 4).map(o => o.name); opts.push(['go', 'Уйти вместе и поставить свою деревню', `Пойдут ${n.join(', ')}${crew.length > 4 ? ' и другие' : ''}.${wife} Вождём станете вы. Дом останется здесь, а ${L.name} вам этого не простит.`]); }
    else if (T) { d.g2 = T.id; opts.push(['go', `Уйти вместе в «${T.name}»`, `Там примут вас обоих.${wife} Дом и начатые дела останутся здесь.`]); }
    else if (how !== 'wood') opts.push(['go', 'Уйти вместе и жить своим умом', `Ни амбара, ни соседей, ни вождя. Зато рядом свой человек.${wife}`]);
  }
  if (how !== 'cast' && a.wealth >= BYE_BREAD + BYE_KEEP) opts.push(['feed', `Дать в дорогу ${fmtM(BYE_BREAD)} зерна`, how === 'sea' ? 'Вы их больше не увидите. Но уплывут они не голодными.' : `${m.name} этого не забудет: там, куда ${he} придёт, у вас будет свой человек.`]);
  const key = how === 'sea' && byeKey(S, g, a, m) ? 1 : 0; if (key) d.key = 1;
  opts.push(['walk', how === 'cast' ? 'Промолчать' : 'Обнять и отпустить', how === 'cast' ? `${willCap(fem(m, 'его', 'её'))} выведут за ворота. ${willCap(he)} увидит, что вы молчали.` : key ? 'Их изба останется вам.' : how === 'sea' ? 'Больше вы их не увидите.' : `${m.name} уйдёт${two && how === 'quit' ? `, а ${two.name}, скорее всего, следом` : ''}. Обиды не будет.`]);
  const T1 = { quit: lead ? `${m.name} уходит из-за вас и пришёл это сказать` : `${m.name} уходит из деревни и пришёл проститься`, cast: `${L ? L.name : 'Вождь'} выгоняет из деревни ${nameCase(m, 'accusative')}`, sea: `${m.name} уплывает с семьёй и пришёл проститься`, wood: `${m.name} уходит в «${x.to ? x.to.name : ''}» и пришёл проститься` }[how].replace('пришёл', fem(m, 'пришёл', 'пришла'));
  const why = [/^вы /.test(tie) ? tie : `${m.name} — ${tie}`, how === 'quit' ? (lead ? `вы берёте себе ${P0(g.take)} общего урожая, и ${he} вам больше не верит` : `${he} не ладит с вождём ${nameCase(L, 'instrumental')}`) : how === 'cast' ? (x.creed ? `${he} держится своей веры, а здесь чужую не терпят` : `о ${fem(m, 'нём', 'ней')} давно идёт дурная слава`) : how === 'sea' ? x.why : 'топить нечем уже который месяц',
    how === 'quit' && !lead && (a.trust[L.id] || 0) < 0 ? 'вы и сами этому вождю не верите' : '', went ? `за полтора года из ваших ${went === 1 ? 'уже один ушёл' : `ушли уже ${went}`}` : ''].filter(Boolean);
  H.byeT = S.tick; if (how === 'wood') d.g2 = x.to.id; if (x.fam) d.fam = x.fam; if (x.creed) d.creed = 1; if (x.sail) d.sail = x.sail;
  ask(S, 'will', Object.assign({ what: 'bye', days: ASK_DAYS.will, def: 'walk', title: T1, why, opts }, d));
  return true;
}
// a house left by those who sail goes to the one who shared it, or to a friend without a roof
function byeKey(S, g, a, m) { const h = houseOf(g, m.house); return h && !h.ruined && [m.id, m.spouse].includes(h.owner) && !hasOwnRoof(S, g, heroFamily(S, g, a)[1]) ? h : null; }
const byeNote = (S, a, g, m, how, L) => { byeKeep(S, a, g, m, how, L); heroLife(S, 'farewell', `${m.name} уходит из «${g.name}»`, { who: [a.id, m.id], gs: [g.id], x: m.x, y: m.y, you: `${m.name} ${fem(m, 'ушёл', 'ушла')} из деревни. Простились на ходу`, why: how === 'quit' && L ? `Не ${fem(m, 'поладил', 'поладила')} с вождём ${nameCase(L, 'instrumental')}.` : how === 'cast' ? 'Вождь велел уходить.' : how === 'sea' ? 'Семья ищет новую землю за морем.' : how === 'wood' ? 'Дома нечем было топить.' : `${fem(m, 'Сказал', 'Сказала')} только, что здесь больше не может.` }); };
function byeKeep(S, a, g, m, how, L, fed) { const l = S.hero.bye || (S.hero.bye = []), old = l.findIndex(q => q.id === m.id); if (old >= 0) l.splice(old, 1); l.push({ id: m.id, name: m.name, sex: m.sex, g: g.id, L: L ? L.id : 0, how, t: S.tick, ...(fed ? { fed: 1 } : {}) }); if (l.length > 12) l.shift(); if (S.hero.byeN) S.hero.byeN = S.hero.byeN.filter(id => id !== m.id); }

/* --- the world's hooks --- */
const byeQuit = (S, g, L, m) => byeAsk(S, g, L, m, 'quit');
const byeCast = (S, g, L, m, creed) => byeAsk(S, g, L, m, 'cast', { creed });
function byeWood(S, g, dest, ms, H) {
  const a = byeMe(S, g), K = S.hero.byeK; if (a && K && !ms.includes(a) && ms.some(q => K[q.id] > S.tick)) return true; // one of them has given his word to stay: the cold does not take the family away either
  const m = a && !ms.includes(a) && ms.find(q => byeTie(S, a, q)); return m ? byeAsk(S, g, S._a.get(g.leader), m, 'wood', { to: dest, fam: ms.map(q => q.id).concat(H.id) }) : false;
}
function byeSea(S, g, fam, why, sail) { const a = byeMe(S, g), m = a && fam.find(q => byeTie(S, a, q)); return m ? byeAsk(S, g, S._a.get(g.leader), m, 'sea', { why, sail, fam: fam.map(q => q.id) }) : false; }

/* --- the answer --- */
function byeOut(S, g, a, m, L, x) { // he goes, as the world would have it
  if (x.how === 'cast') { exileBad(S, g, L, m, x.creed ? 'чужая вера' : undefined); return ''; }
  if (x.how === 'wood') { const T = willIn(S, x.g2) || byeShelter(S, a, m), ms = x.fam.slice(0, -1).map(id => S._a.get(id)).filter(q => q && q.group === g.id); if (T) woodMove(S, g, T, ms, S._a.get(x.fam[x.fam.length - 1]) || m); else willExit(S, g, m, L || a); return ''; }
  if (x.how === 'sea') { const ms = x.fam.map(id => S._a.get(id)).filter(q => q && q.group === g.id); if (ms.length) sailOff(S, g, m, ms, x.sail); return ''; }
  const sp = m.spouse && S._a.get(m.spouse), two = sp && sp.group === g.id && sp.id !== g.leader && willRoll(S, 'two', 0.75) ? sp : null;
  willExit(S, g, m, L); bond(S, m, L, 'rival', `не поладили в «${g.name}»`, 0.4, L === a); if (g.dead) return '';
  if (two && two.group === g.id) { bio(S, two, 'quit', `Уходит из «${g.name}» вслед за ${fem(m, 'мужем', 'женой')} ${nameCase(m, 'instrumental')}`); (two.quit = two.quit || {})[g.id] = S.tick; leave(S, two, 'move'); return ` С ${fem(m, 'ним', 'ней')} — ${two.name}.`; }
  return '';
}
function byeResolve(S, a, x, opt, said) {
  const g = willIn(S, x.g1), m = S._a.get(x.who); if (!g || !m || m.group !== g.id || a.group !== g.id) return said('Поздно: всё уже решилось без вас', false);
  const L = S._a.get(g.leader), lead = L === a, F = (p, q) => fem(m, p, q), wait = !lead && L ? `«Пока здесь вождём ${L.name}, меня не жди»` : '', stay = () => { m.res = Math.min(m.res, 0.3); byeK(S)[m.id] = S.tick + BYE_STAY; };
  const owe = (why, s) => { if (!byeTie(S, a, m) || !(m.bonds && m.bonds[a.id])) bond(S, m, a, 'debt', why, s); bump(m, a, 0.2); };
  if (opt === 'less' && lead) { g.take *= 0.65; stay(); bump(m, a, 0.25); for (const id of g.members) { const o = S._a.get(id); if (o && o !== a) { o.res = Math.max(0, o.res - 0.12); bump(o, a, 0.04); } } return said(`${m.name} долго ${F('смотрел', 'смотрела')} на вас, а потом ${F('пошёл', 'пошла')} развязывать мешки. К вечеру о новой доле знала вся деревня`); }
  if (opt === 'talk' && willRoll(S, 'stay', x.p)) { stay(); bump(m, a, 0.15); return said(`${m.name} ${F('помолчал', 'помолчала')} и ${F('занёс', 'занесла')} узел обратно в дом. «Ради тебя, — ${F('сказал', 'сказала')}. — ${lead ? 'Но я всё вижу' : x.how === 'quit' ? `Не ради ${fem(L, 'него', 'неё')}` : 'Одну зиму ещё потерпим'}»`); }
  if (opt === 'pay' && a.wealth >= BYE_FEE) { a.wealth -= BYE_FEE; g.treasury += BYE_FEE; m.rep = Math.max(-0.1, (m.rep || 0) + 0.35); owe(`${fem(a, 'внёс', 'внесла')} за меня виру`, 0.7); return said(`Вы высыпали ${fmtM(BYE_FEE)} на весы. ${L.name} ${fem(L, 'махнул', 'махнула')} рукой: пусть живёт. ${m.name} до вечера не ${F('поднимал', 'поднимала')} глаз, а утром ${F('пришёл', 'пришла')} чинить вам забор`); }
  if (opt === 'stand' && L && !lead) {
    if (willRoll(S, 'stand', x.p2)) { stay(); if (x.how === 'cast') m.rep = Math.max(-0.25, (m.rep || 0) + 0.2); else bump(m, L, 0.3); owe(`${fem(a, 'просил', 'просила')} за меня вождя`, 0.6); a.status += 0.6;
      return said(x.how === 'cast' ? `Вы говорили недолго. Потом кто-то сказал: «Пусть живёт». ${m.name} ${F('остался', 'осталась')}, и теперь за ${F('него', 'неё')} отвечаете и вы` : `${L.name} ${fem(L, 'слушал', 'слушала')} и ${fem(L, 'смотрел', 'смотрела')} в сторону. «Скажи, пусть остаётся. И пусть ${F('сам', 'сама')} ко мне зайдёт». К вечеру ${m.name} ${F('распряг', 'распрягла')} воз`); }
    bump(L, a, -0.15); if (x.how === 'quit') bond(S, L, a, 'rival', `${fem(a, 'приходил', 'приходила')} спорить из-за ${nameCase(m, 'genitive')}`, 0.35);
    byeKeep(S, a, g, m, x.how, L, 1); const w = byeOut(S, g, a, m, L, x); bump(m, a, 0.25);
    return said(x.how === 'cast' ? `Вас выслушали, и никто не поддержал. ${m.name} у ворот ${F('пожал', 'пожала')} вам руку. ${wait}` : `«За себя просить ${fem(a, 'пришёл', 'пришла')} или за ${F('него', 'неё')}?» — ${fem(L, 'спросил', 'спросила')} ${L.name}. Теперь и вы не в ладах с вождём. ${m.name} ${F('ушёл', 'ушла')} засветло.${w} ${wait}`);
  }
  if (opt === 'go' && !lead) {
    const sp = willSpouseHere(S, a), mine = sp && sp.id !== g.leader && (sp.trust[a.id] || 0) > 0 ? sp : null, T = willIn(S, x.g2);
    if (x.crew) { const go = x.crew.map(id => S._a.get(id)).filter(q => q && q.group === g.id && q !== L); if (mine && !go.includes(mine)) go.push(mine); if (go.length < BYE_CREW) return said('Пока вы собирались, они передумали', false); const r = splitOff(S, a, g, L, go, [`${m.name} ${F('собирался', 'собиралась')} уйти, и ${a.name} ${fem(a, 'позвал', 'позвала')} за собой всех, кому здесь тесно`, `вождю ${nameCase(L, 'dative')} они больше не верят`]), ng = S._g.get(r.g); for (const q of go) bump(q, a, 0.15);
      return said(`Вышли до света: ${go.slice(0, 4).map(q => q.name).join(', ')}${go.length > 4 ? ' и другие' : ''}. К полудню дым старой деревни пропал из виду. ${ng ? `Место назвали «${ng.name}». ` : ''}Решать здесь теперь вам`); }
    if (T) { const fam = x.how === 'wood' ? x.fam.slice(0, -1).map(id => S._a.get(id)) : [m, m.spouse && S._a.get(m.spouse)], r = moveCmd(S, { by: a.id, to: T.id }); if (!r.moved) return said(`Не вышло: ${r.why || 'вас не приняли'}`, false);
      if (x.how === 'wood') woodMove(S, g, T, fam.filter(q => q && q.group === g.id), S._a.get(x.fam[x.fam.length - 1]) || m); else for (const q of fam) if (q && q.group === g.id && q.id !== g.leader) { (q.quit = q.quit || {})[g.id] = S.tick; join(S, q, T, a.id); }
      bump(m, a, 0.3); return said(`Вещей набралось на одни сани. В «${T.name}» вам отвели угол, и первый вечер вы с ${nameCase(m, 'instrumental')} молча слушали чужие голоса за стеной`); }
    willExit(S, g, a, L); if (mine && mine.group) { bio(S, mine, 'quit', `Уходит из «${g.name}» вслед за ${fem(a, 'мужем', 'женой')} ${nameCase(a, 'instrumental')}`); (mine.quit = mine.quit || {})[g.id] = S.tick; leave(S, mine, 'move'); }
    const w = byeOut(S, g, a, m, L, x); bump(m, a, 0.3); return said(`Ушли вместе, не дожидаясь, пока выйдет вождь.${w} Первую ночь спали у костра, и никто не жаловался`);
  }
  // bread for the road, a parting, or he would not be talked round
  const fed = opt === 'feed' && a.wealth >= BYE_BREAD ? 1 : 0, key = x.how === 'sea' ? byeKey(S, g, a, m) : null;
  if (fed) { a.wealth -= BYE_BREAD; m.wealth += BYE_BREAD; owe(`${fem(a, 'дал', 'дала')} хлеба в дорогу`, 0.6); } else if (x.how === 'cast') bump(m, a, -0.3);
  byeKeep(S, a, g, m, x.how, L, fed); const T = x.how === 'wood' && willIn(S, x.g2), w = byeOut(S, g, a, m, L, x);
  if (key && !key.ruined) { const [, ms] = heroFamily(S, g, a), sp = a.spouse && S._a.get(a.spouse); key.owner = a.id; key.oname = a.name; key.spouseOf = sp ? sp.id : null; key.emptyT = null; for (const q of ms) { q.house = key.id; q.lodger = false; } bio(S, a, 'house', `Получает избу ${nameCase(m, 'genitive')}: хозяева уплыли за море`); }
  if (x.how === 'cast') return said(`${m.name} ${F('оглянулся', 'оглянулась')} на вас один раз. Вы смотрели в землю`);
  if (x.how === 'sea') return said(`${opt === 'talk' ? `«Здесь мы своё уже прожили», — ${F('сказал', 'сказала')} ${m.name}. ` : fed ? `Мешок взяли, не споря. ` : ''}Лодка долго стояла на краю воды, а потом её не стало.${key ? ` Дверь избы ${F('оставил открытой', 'оставила открытой')}: живите, она теперь ваша` : ''}`);
  if (x.how === 'wood') return said(`${opt === 'talk' ? `«А топить чем?» — ${F('спросил', 'спросила')} ${m.name}, и вы не нашлись что ответить. ` : fed ? `Мешок ${F('взял', 'взяла')} и ${F('обещал', 'обещала')} вернуть дровами. ` : ''}${T ? `«${T.name}» недалеко: зимой туда видно дым` : 'Ушли по первому снегу'}`);
  return said(`${opt === 'talk' ? `«Ты бы на моём месте ${fem(a, 'остался', 'осталась')}?» — ${F('спросил', 'спросила')} ${m.name}. Вы не нашлись что ответить.` : fed ? `${m.name} ${F('взвесил', 'взвесила')} мешок на руке: «Верну».` : `Простились у ворот, коротко.`}${w}${wait ? ` ${wait}` : ''}`);
}

const byeMonths = d => { const n = Math.max(1, Math.round(d / 30)); return n >= 24 ? yrs(Math.round(n / 12)) : `${n} ${pl(n, 'месяц', 'месяца', 'месяцев')}`; };
/* --- every day: who has come back, who has gone past the questions --- */
function byeDay(S) {
  const H = S.hero, a = heroDeciding(S); if (!a) return; const g = a.group && S._g.get(a.group);
  // «пока здесь вождём она» — and she is the chief no longer
  if (g && g.home) for (const q of (H.bye || []).slice()) {
    const m = S._a.get(q.id); if (!m) { H.bye.splice(H.bye.indexOf(q), 1); continue; }
    if (m.group === g.id) { // the world itself has brought him back
      H.bye.splice(H.bye.indexOf(q), 1); heroLife(S, 'farewell', `${m.name} снова живёт в «${g.name}»`, { who: [a.id, m.id], gs: [g.id], x: m.x, y: m.y, you: `${m.name} снова живёт в «${g.name}»`, why: `Не было ${byeMonths(S.tick - q.t)}.` }); continue; }
    if (q.how === 'wood' || g.id !== q.g && g.leader !== a.id || !q.L || g.leader === q.L || S.tick - q.t < 45 || unfree(m) || !byeTie(S, a, m) && !q.fed || g.wantOut) continue;
    const og = m.group && S._g.get(m.group); if (og && (og.leader === m.id || (S.hostility[key(og.id, g.id)] || 0) > 0.75) || dramaRoll(S, `bye:back:${q.id}:${S.tick}`) > BYE_BACK) continue;
    const sp = m.spouse && S._a.get(m.spouse), two = sp && sp.group === m.group && !(og && og.leader === sp.id) ? sp : null, was = S._a.get(q.L);
    H.bye.splice(H.bye.indexOf(q), 1); join(S, m, g, g.leader); if (two) join(S, two, g, m.id); for (const o of [m, two]) if (o) { if (o.quit) delete o.quit[g.id]; if (o.exiled) delete o.exiled[g.id]; if (o.exiledFrom === g.id) o.exiledFrom = null; bio(S, o, 'returned', `Возвращается в «${g.name}»: прежнего вождя больше нет`); }
    bump(m, a, 0.3); m.res = 0; H.byeB = (H.byeB || 0) + 1; const lead = g.leader === a.id, name = was ? was.name : 'прежнего вождя';
    const ev = log(S, 'return', `${m.name} возвращается в «${g.name}»${two ? ` вместе с ${fem(two, 'мужем', 'женой')}` : ''}`, g.home.x, g.home.y, g.hue, { who: [m.id, a.id, ...(two ? [two.id] : [])], gs: [g.id], why: `${was ? `${was.name} больше не вождь` : 'Прежнего вождя больше нет'}, а ${fem(m, 'он обещал', 'она обещала')} не приходить, пока ${was ? fem(was, 'тот', 'та') : 'он'} правит.` });
    heroLife(S, 'farewell', `${m.name} возвращается к ${nameCase(a, 'dative')}`, { who: [a.id, m.id], gs: [g.id], x: g.home.x, y: g.home.y, ev: ev && ev.id, back: 1, you: `${m.name} ${fem(m, 'вернулся', 'вернулась')}${two ? `, и ${two.name} с ${fem(m, 'ним', 'ней')}` : ''}. ${lead ? `«${fem(m, 'Сказал', 'Сказала')} же: не приду, пока ${was ? `${was.name} вождь` : 'вождь прежний'}. К тебе — приду»` : `Стоит у ворот и спрашивает, цела ли ${fem(m, 'его', 'её')} лавка`}`, why: `${was ? `${was.name} больше не вождь` : 'Прежнего вождя больше нет'}. Не было ${byeMonths(S.tick - q.t)}.` });
  }
  // the dear ones of this month who are no longer here, though nobody has said goodbye
  if (H.byeG === a.group && g) for (const id of (H.byeN || []).slice()) { const m = S._a.get(id); if (m && m.group === g.id) continue; H.byeN.splice(H.byeN.indexOf(id), 1); if (!m) continue; const og = m.group && S._g.get(m.group), L = S._a.get(g.leader), last = (m.bio || [])[m.bio.length - 1];
    if (og) heroLife(S, 'farewell', `${m.name} перебирается в «${og.name}»`, { who: [a.id, m.id], gs: [g.id, og.id], x: m.x, y: m.y, you: `${m.name} теперь живёт в «${og.name}»`, why: last && last[0] >= S.tick - 2 ? `${last[2]}.` : 'Почему — толком никто не знает.' }); else byeNote(S, a, g, m, /изгнан/i.test(last && last[2] || '') ? 'cast' : 'quit', L); }
  // a husband or a wife who is gone from the house without a word (the questions of 58-will cover the known ways)
  const w = a.spouse && S._a.get(a.spouse); if (H.byeW && H.byeG === a.group && w && w.id === H.byeW && w.group !== a.group && !(H.last1 && S.tick - H.last1.t < 3)) { const og = w.group && S._g.get(w.group); heroLife(S, 'farewell', `${w.name} уходит от ${nameCase(a, 'genitive')}`, { who: [a.id, w.id], gs: g ? [g.id] : undefined, x: w.x, y: w.y, you: `${w.name} больше не живёт с вами${og ? `: теперь ${fem(w, 'он', 'она')} в «${og.name}»` : ''}`, why: 'Почему — вслух не говорят.' }); }
  H.byeW = w && a.group && w.group === a.group ? w.id : 0;
  if (S.tick % 15 === 0 || H.byeG !== a.group) { H.byeG = a.group; H.byeN = g && g.home ? g.members.map(id => S._a.get(id)).filter(m => m && byeTie(S, a, m)).sort((p, q) => (q.trust[a.id] || 0) - (p.trust[a.id] || 0) || p.id - q.id).slice(0, BYE_NEAR).map(m => m.id) : []; }
}
// one who was dear to him dies: a line of his story (his own house has its card: heroLifeDeath)
function byeDeath(S, me, m, why) {
  const tie = byeTie(S, me, m), was = (S.hero.bye || []).find(q => q.id === m.id); if (S.hero.byeN) S.hero.byeN = S.hero.byeN.filter(id => id !== m.id); if (!tie && !was) return;
  const g = m.group && S._g.get(m.group), dear = /^ваш/.test(tie) ? tie.replace(/^ваш[аи]? /, '') : '', cause = (LIFE_DIED[why] || 'болезнь').split(':')[0], far = g && g.id !== me.group ? ` в «${g.name}»` : '';
  heroLife(S, 'farewell', `Умирает ${m.name}${far}`, { who: [m.id], gs: g ? [g.id] : undefined, x: m.x, y: m.y, end: 1, you: `${fem(m, 'Умер', 'Умерла')} ${m.name}${dear ? `, ${/^ваш /.test(tie) ? 'ваш' : 'ваша'} ${dear}` : ''}${far}`, why: sent([`причина — ${cause}`, `${fem(m, 'ему', 'ей')} было ${yrs(Math.floor(m.age || 0))}`]) });
}
// «пока здесь вождём он, меня не жди» — and the world does not lead him back either (60-step, interact)
const byeAway = (S, m, g) => (S.hero.bye || []).some(q => q.id === m.id && q.g === g.id && q.L === g.leader && q.L !== S.hero.id && ['quit', 'cast'].includes(q.how));
// for the winter against the chief: has somebody dear left because of him
const byeCause = (S, a, L) => (S.hero.bye || []).some(q => q.L === L.id && q.g === a.group && ['quit', 'cast'].includes(q.how) && S._a.has(q.id));
// for checks only: the situation is set up as the world would find it
function byeStage(S, how) {
  const a = S.hero && S._a.get(S.hero.id), g = a && a.group && S._g.get(a.group), L = g && S._a.get(g.leader); if (!g) return null;
  const l = g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m !== L && m.id !== a.spouse && m.age >= 18 && !unfree(m) && !kin(m, L)), m = l.find(q => q.spouse && S._a.get(q.spouse)?.group === g.id && q.spouse !== L.id) || l[0]; if (!m) return null;
  delete S.hero.byeT; bond(S, m, a, 'friend', 'росли через забор', 0.8); m.trust[a.id] = 0.6; a.trust[m.id] = 0.6; m.trust[L.id] = -0.4; m.res = 0.9; const sp = S._a.get(m.spouse), fam = [m].concat(sp ? [sp] : []);
  const T = S.groups.find(q => q.home && !q.dead && q !== g && q.members.length > 3); let ok = false;
  if (how === 'quit') ok = byeQuit(S, g, L, m); if (how === 'cast') { m.rep = -0.6; ok = L !== a && byeCast(S, g, L, m); } if (how === 'sea') ok = byeSea(S, g, fam, 'вокруг деревни не осталось свободной земли', { tx: `Уплывает с семьёй за море: в «${g.name}» тесно, свободной земли нет`, why: 'Остров тесен.', x: g.home.x, y: g.home.y }); if (how === 'wood') ok = !!T && byeWood(S, g, T, fam, m);
  return ok ? (S.hero.asks || []).find(x => x.k === 'will' && x.what === 'bye') || null : null;
}
