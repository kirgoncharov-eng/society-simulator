/* ---------- ЛМ: the world's lore in the game (docs/WORLD_LORE.md, docs/LORE.md) ---------- */
// The lore is a frame, not rails: it names why people came, what lies over the sea and how the island's story is told.
// Everything here reads the world and never decides anything in it.

// ЛМ1: the First Landing sheet — year 0, the shores the first boats left, their stories, and the line of tension
// when two or three homelands land on one island.
const YEAR0 = {
  title: 'Год Нулевой',
  text: 'Столетиями путь к Мглистым Островам держали ледяные течения, шквалы и глухой туман. Два десятилетия назад Старый Круг треснул: холодные дождливые осени опустошили амбары, старый союз распался, запылали междоусобицы. В этот год льды в Сером проливе впервые за век отступили рано — и тёплое течение открыло проход сквозь туман.',
  saying: 'Земля там добрая, да море к ней заперто.'
};
const LANDING_TENSION = 'Они ещё не знают, что по ту сторону хребта на гальку уже вытащили другие лодки — и принесли с собой чужую память.';
function homelandView(S, h) {
  const o = ORIGINS[h.origin], sh = homeShore(h);
  let alive = 0; for (const a of S.agents) if (a.homeland === h.id) alive++;
  return { id: h.id, name: h.name, origin: h.origin, kind: o.name, story: o.story, title: o.lore.title, text: o.lore.text,
    shore: sh ? sh.name : null, shoreKey: o.shore, shoreLoc: sh ? sh.loc : '', faith: h.faith && S.faiths && S.faiths[h.faith] ? S.faiths[h.faith].name : null, alive };
}
// the landing sheet: the first boats' homelands (the first nh homelands), and the later ones that came after them
function landingView(S) {
  const hs = S.homelands || [], nh = (S.setupUsed && S.setupUsed.homelands) || Math.min(hs.length, 1);
  const first = hs.slice(0, nh).map(h => homelandView(S, h)), later = hs.slice(nh).map(h => homelandView(S, h));
  const used = new Set(first.map(h => h.shoreKey));
  return { year0: YEAR0, boats: first, later, tension: first.length > 1 ? LANDING_TENSION : null,
    shores: Object.keys(SHORES).map(k => Object.assign({ key: k, landed: used.has(k) }, SHORES[k])) };
}

// ЛМ2: the Four Ages of the island (WORLD_LORE §5). An age is not a timer but a reading of the island's history: it
// begins when enough of its signs are there, and never sooner than some years after the previous one. Islands differ:
// one reaches the Age of Yards at year 12, another stays in the Age of Huts for thirty years. S.ages only records when
// each age began and by which signs; nothing in the world reads it.
const AGES = [
  { k: 'huts', name: 'Век Шалашей и Соли', question: 'Выживет ли вообще твой берег?' },
  { k: 'yards', name: 'Век Дворов и Сговоров', question: 'Кому достанется мельница, брод и голос на сходе?', after: 12, need: 3 },
  { k: 'banner', name: 'Век Знамени и Веры', question: 'Чей закон и чья правда останутся на острове?', after: 25, need: 3 },
  { k: 'oversea', name: 'Век Заморья', question: 'Станет ли остров державой, с которой считается старый материк?', after: 20, need: 3 }
];
const AGE_SIGN = {
  mill: 'у брода встала первая мельница', bridge: 'через реку перекинут мост', land: 'поля поделены по дворам',
  debts: 'в долгах ходят уже не один двор', rich: 'поднялись первые богатые дворы с залами и длинными домами', feud: 'соседи впервые сошлись с оружием',
  saint: 'деды из первых лодок стали святыми преданий', schism: 'вера раскололась', fort: 'поднялся каменный или земляной острог',
  temple: 'выстроен храм', dynasty: 'власть переходит по наследству', founders: 'ушёл из жизни последний из первых лодок',
  ships: 'заморские суда ходят к острову не в диковину', many: 'на острове живут сотни людей', town: 'выросло большое село'
};
const builtKinds = S => { const k = new Set(); for (const g of S.groups) for (const b of g.builds || []) if (b.state !== 'ruin') k.add(b.kind); return k; };
function ageSigns(S, k) {
  const out = [], st = S.stats || {}, bk = builtKinds(S), live = S.groups.filter(g => g.home && !g.dead);
  if (k === 'yards') {
    if (bk.has('mill')) out.push('mill');
    if (bk.has('bridge')) out.push('bridge');
    if (live.some(g => g.land === 'private')) out.push('land');
    if (S.agents.filter(a => a.debt > 0.5).length >= 2) out.push('debts');
    if (live.some(g => g.houses.some(h => !h.ruined && (h.kind === 'hall' || h.kind === 'long')))) out.push('rich');
    if ((st.wars || 0) >= 1) out.push('feud');
  } else if (k === 'banner') {
    if ((st.heroCults || 0) >= 1) out.push('saint');
    if ((st.schismsFaith || 0) >= 1) out.push('schism');
    const f = st.forts || {}; if ((f.rampart || 0) + (f.hillfort || 0) + (f.castle || 0) > 0) out.push('fort');
    if (bk.has('temple')) out.push('temple');
    if (live.some(g => g.dynasty)) out.push('dynasty');
    if (!S.agents.some(a => a.bio && a.bio[0] && a.bio[0][0] === 0 && a.age >= 1)) out.push('founders');
  } else if (k === 'oversea') {
    if (((st.iron && st.iron.overseas) || 0) + ((st.lore && st.lore.ships) || 0) >= 5) out.push('ships');
    if (S.agents.length >= 250) out.push('many');
    if (live.some(g => g.members.length >= 80)) out.push('town');
  }
  return out;
}
// once a year: has the next age begun?
function ageYear(S) {
  if (!S.ages) S.ages = [{ k: 'huts', t: 0, signs: [] }];
  const cur = S.ages[S.ages.length - 1], i = AGES.findIndex(x => x.k === cur.k), next = AGES[i + 1];
  if (!next || S.tick - cur.t < next.after * 360) return;
  const signs = ageSigns(S, next.k);
  if (signs.length >= next.need) S.ages.push({ k: next.k, t: S.tick, signs });
}
function ageView(S) {
  const list = (S.ages || [{ k: 'huts', t: 0, signs: [] }]).map(x => {
    const A = AGES.find(y => y.k === x.k);
    return { k: x.k, name: A.name, question: A.question, year: Math.floor(x.t / 360), signs: x.signs.map(s => AGE_SIGN[s]) };
  });
  const cur = list[list.length - 1], nx = AGES[AGES.findIndex(y => y.k === cur.k) + 1];
  return { now: cur, ages: list, next: nx ? { name: nx.name, signs: ageSigns(S, nx.k).map(s => AGE_SIGN[s]), need: nx.need } : null };
}

// ЛМ3: the epitaph of a line (WORLD_LORE §6) — one or two sentences in the tone of a saga, made strictly of what the
// person's life chronicle (a.bio), ties and household hold. Every phrase points to the line it came from.
// Works for the living, for a legend in S.legends, or for a person object the caller kept (the campaign's hero).
const EPI_DEED = {
  found: ['поднял новую деревню', 'подняла новую деревню'], leader: ['водил общину', 'водила общину'],
  coup: ['взял власть силой', 'взяла власть силой'], law: ['дал общине закон', 'дала общине закон'],
  master: ['стал мастером своего дела', 'стала мастерицей своего дела'], aid: ['кормил соседей в голодный год', 'кормила соседей в голодный год'],
  battle: ['бился в сече', 'билась в сече'], battleW: ['вернулся с победой из сечи', 'вернулась с победой из сечи'],
  revenge: ['отомстил за кровь', 'отомстила за кровь'], wergild: ['взял выкуп вместо крови', 'взяла выкуп вместо крови'],
  reconcile: ['помирился с врагом', 'помирилась с врагом'], exiled: ['знал изгнание', 'знала изгнание'],
  returned: ['вернулся из изгнания', 'вернулась из изгнания'], freed: ['вырвался из кабалы', 'вырвалась из кабалы'],
  plague: ['пережил мор', 'пережила мор'], schism: ['увёл единоверцев в новый толк', 'увела единоверцев в новый толк'],
  deposed: ['был свергнут', 'была свергнута'], deal: ['держал слово в уговорах', 'держала слово в уговорах'], trade: ['вёл торговлю', 'вела торговлю']
};
const EPI_RANK = ['found', 'leader', 'coup', 'law', 'aid', 'build', 'revenge', 'returned', 'freed', 'schism', 'reconcile', 'wergild', 'plague', 'master', 'exiled', 'deposed', 'battleW', 'battle', 'deal', 'trade'];
function epiBuild(line, f) {
  const s = line[2] || '';
  if (/мельниц/.test(s)) return f ? 'поставила мельницу у реки' : 'поставил мельницу у реки';
  if (/замок|острог|вал/.test(s)) return f ? 'подняла крепость' : 'поднял крепость';
  if (/сад/.test(s)) return f ? 'посадила сад у двора' : 'посадил сад у двора';
  if (/корчм|постоял/.test(s)) return f ? 'держала двор для гостей' : 'держал двор для гостей';
  return f ? 'строила для общины' : 'строил для общины';
}
function epitaph(S, who) {
  const a = typeof who === 'object' && who ? who : S._a.get(who) || (S.legends || []).find(l => l.id === who);
  if (!a || !a.bio || !a.bio.length) return null;
  const f = a.sex === 'f', refs = [], parts = [];
  const born0 = a.bio[0], first = born0 && born0[0] < 360 && /Приплывает/.test(born0[2] || '');
  const g = S._g.get(a.group), head = first ? `${a.name}, ${f ? 'дочь' : 'сын'} первых лодок` : `${a.name}${g ? ' из «' + g.name + '»' : ''}`;
  if (first) refs.push({ what: 'первые лодки', line: born0 });
  // the two weightiest deeds, each once, with the year when the line is a hardship
  const seen = new Set();
  for (const k of EPI_RANK) {
    if (parts.length >= 2) break;
    const line = a.bio.find(l => l[1] === k); if (!line || seen.has(k)) continue; seen.add(k);
    let p = k === 'build' ? epiBuild(line, f) : EPI_DEED[k][f ? 1 : 0];
    if (k === 'plague' || k === 'aid') p += ` ${Math.floor(line[0] / 360)}-го года`;
    parts.push(p); refs.push({ what: p, line });
  }
  // what was left to the children: a house, debts or none
  const kids = (S.agents || []).filter(x => x.father === a.id || x.mother === a.id).length;
  let legacy = '';
  if (kids) {
    const house = a.bio.some(l => l[1] === 'house' || l[1] === 'inheritHouse');
    legacy = (a.debt || 0) > 0.5 ? (f ? 'оставила детям долги' : 'оставил детям долги') : house ? (f ? 'оставила детям крепкий двор без долгов' : 'оставил детям крепкий двор без долгов') : (f ? 'оставила детей на ногах' : 'оставил детей на ногах');
    refs.push({ what: legacy, kids, debt: Math.round(a.debt || 0) });
  }
  const deeds = parts.concat(legacy ? [legacy] : []);
  let text = deeds.length ? `${head}: ${deeds.length > 1 ? deeds.slice(0, -1).join(', ') + ' и ' + deeds[deeds.length - 1] : deeds[0]}.` : (a.age ?? (a.born != null && a.died != null ? (a.died - a.born) / 360 : 99)) < 40 ? `${head}: ${f ? 'прожила' : 'прожил'} недолгую жизнь на своём дворе.` : `${head}: ${f ? 'прожила' : 'прожил'} свой век тихо, на своём дворе.`;
  // ties left to the line: true friends, and an implacable enemy
  const bonds = Object.values(a.bonds || {}), friends = bonds.filter(b => b[0] === 'friend' || b[0] === 'sworn').length, enemies = bonds.filter(b => b[0] === 'enemy').length;
  if (friends || enemies) {
    const fr = friends ? `${friends > 1 ? friends + ' ' + pl(friends, 'верного друга', 'верных друга', 'верных друзей') : 'верного друга'}` : '';
    const en = enemies ? (enemies > 1 ? `${enemies} ${pl(enemies, 'непримиримого врага', 'непримиримых врага', 'непримиримых врагов')}` : 'одного непримиримого врага') : '';
    text += ` ${f ? 'Ушла' : 'Ушёл'}, оставив роду ${fr && en ? fr + ' — и ' + en : fr || en}.`;
    refs.push({ what: 'связи', friends, enemies });
  }
  return { text, refs };
}

// ЛМ4: the Shadow of the Former (WORLD_LORE §3). In year 0 the island is empty but not blank: a weathered ring of stones
// above a bay, an old ford, a mossy mound or two — left by ordinary people who lived here centuries before. Nobody knows
// where they went. Each village that settles within sight of a trace tells its own answer, from what it carries: those who
// fled a war say the Former killed each other in a blood feud; a zealous faith says they broke their oath to the land and
// the water; fishers and traders say they sailed away when the forest ran out; the others that a plague mowed them down in
// three long winters. A village that tells of a broken oath holds the stones and the mound in awe: where its faith keeps the
// ancestors, the mountain or rare strong rites, the place becomes holy to it and pilgrims walk there (В2). A mound that is
// ploughed over is defiled: the devout of the village blame their leader, and those who hold it holy remember the outrage.
// Placement uses hashes of the seed, not the world's random stream, so the landing is the same as without the Former.
const OLD_TALE = {
  plague: 'их выкосил мор в три долгие зимы',
  feud: 'они перебили друг друга в кровной вражде родов',
  sea: 'они ушли назад за море, когда иссяк лес',
  oath: 'они нарушили клятву земле и воде'
};
const OLD_NAME = { ring: 'Камни Прежних', ford: 'Старый брод', mound: 'Курган Прежних', mound2: 'Мшистый курган' };
const OLD_REACH = 300;
function loreStats(S) { return S.stats.lore || (S.stats.lore = { traces: 0, tales: 0, plague: 0, feud: 0, sea: 0, oath: 0, holy: 0, defiled: 0, ships: 0 }); }
const oldPlaces = S => (S.places || []).filter(p => p.old);
function nearTer(S, c, set, r) {
  const i = c % N, j = (c / N) | 0;
  for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { const ii = i + di, jj = j + dj; if (ii >= 0 && jj >= 0 && ii < N && jj < N && set.includes(S.ter[jj * N + ii])) return true; }
  return false;
}
function oldTraces(S) {
  const h = k => hash01((S.seed | 0) * 31 + k * 977), cells = [];
  for (let c = 0; c < N * N; c++) cells.push(c);
  const pick = (list, k) => list.length ? list[Math.floor(h(k) * list.length) % list.length] : null;
  const ring = pick(cells.filter(c => S.ter[c] === 'h' && nearTer(S, c, ['s'], 4)), 1) ?? pick(cells.filter(c => S.ter[c] === 'h'), 2) ?? pick(cells.filter(c => 'gr'.includes(S.ter[c]) && nearTer(S, c, ['s'], 2)), 3);
  const fords = Object.keys(S.ford || {}).map(Number).sort((a, b) => a - b), ford = fords.length ? fords[Math.floor(fords.length / 2)] : null;
  const inland = cells.filter(c => 'gr'.includes(S.ter[c]) && !nearTer(S, c, ['s', 'w'], 3));
  const mound = pick(inland, 4), mound2 = h(5) < 0.5 ? pick(inland.filter(c => mound === null || Math.hypot((c % N) - (mound % N), ((c / N) | 0) - ((mound / N) | 0)) > 12), 6) : null;
  const set = [['ring', ring], ['ford', ford], ['mound', mound], ['mound2', mound2]].filter(([, c]) => c !== null && c !== undefined);
  if (!set.length) return;
  const what = set.map(([k]) => ({ ring: 'выветренный каменный круг над бухтой', ford: 'старый брод', mound: 'безымянный мшистый курган', mound2: 'ещё один курган' })[k]);
  const ev = cite(S, log(S, 'genesis', `На пустом острове молча стоят следы Прежних: ${what.join(', ')}. Кто здесь жил и куда ушёл, не знает никто.`, ((set[0][1] % N) + 0.5) * CS, (((set[0][1] / N) | 0) + 0.5) * CS, 40).id);
  for (const [k, c] of set) {
    namePlace(S, { name: OLD_NAME[k], kind: k === 'ford' ? 'ford' : k === 'ring' ? 'hill' : 'field', old: k === 'mound2' ? 'mound' : k, c, x: ((c % N) + 0.5) * CS, y: (((c / N) | 0) + 0.5) * CS, ev });
    loreStats(S).traces++;
  }
}
// which answer a village tells, from what it carries
function oldTaleOf(S, g) {
  const f = faithOf(S, g.faith), h = k => hash01(g.id * 17 + (S.seed | 0) * 3 + k * 101) * 1.6;
  const score = {
    oath: (f && (f.zeal === 'zealous' || f.zeal === 'fanatic') ? 1.2 : 0) + h(1),
    feud: (g.origin === 'refugees' ? 0.8 : 0) + ((g.mem || []).some(m => m.kind === 'blood' && m.w > 0.8) ? 0.8 : 0) + h(2),
    sea: (g.origin === 'fishers' || g.origin === 'traders' ? 1.2 : 0) + h(3),
    plague: ((g.mem || []).some(m => m.sub === 'plague' || m.kind === 'plague') ? 1.2 : 0) + h(4) + 0.2
  };
  return Object.keys(score).sort((x, y) => score[y] - score[x])[0];
}
const awes = f => f && (f.base === 'культ Предков' || f.base === 'культ Горы' || f.mode === 'rites');
function oldYear(S) {
  const ps = oldPlaces(S); if (!ps.length) return;
  const L = loreStats(S);
  for (const g of S.groups) {
    if (g.dead || !g.home) continue;
    for (const p of ps) {
      if (Math.hypot(p.x - g.home.x, p.y - g.home.y) > OLD_REACH) continue;
      const tales = g.oldTales || (g.oldTales = {});
      if (tales[p.id]) continue;
      const v = oldTaleOf(S, g), first = !Object.keys(tales).length;
      tales[p.id] = { v, t: S.tick };
      L.tales++; L[v]++;
      let ev = null;
      if (first) ev = log(S, 'myth', `В «${g.name}» рассказывают о Прежних: ${OLD_TALE[v]}. Вон ${p.name} — память о них`, p.x, p.y, g.hue, { gs: [g.id], why: sent([`деревня стоит в виду места ${p.name}`, { feud: 'сами бежали от войны и помнят кровь', oath: 'их вера строга к клятвам', sea: 'сами пришли с моря', plague: 'так говорят старики у костра' }[v]]) });
      if (ev) tales[p.id].ev = cite(S, ev.id);
    }
  }
  // a generation of telling of a broken oath: the stones or a mound become holy, one place of the Former for each faith
  for (const g of S.groups) {
    if (g.dead || !g.home || !g.oldTales) continue;
    const f = faithOf(S, g.faith); if (!awes(f) || ps.some(q => q.sacred === g.faith && q.old)) continue;
    for (const p of ps) {
      const tl = g.oldTales[p.id];
      if (!tl || tl.v !== 'oath' || S.tick - tl.t < 360 * 15 || p.old === 'ford' || p.sacred || p.defiled) continue;
      p.sacred = g.faith; p.hero = 'Прежних'; p.cultSince = S.tick; L.holy++;
      const hev = log(S, 'faith', `«${g.name}» почитает ${p.name}: здесь лежат Прежние, что нарушили клятву, и их надо задабривать`, p.x, p.y, f.hue, { gs: [g.id], causes: tl.ev ? [tl.ev] : undefined, why: sent(['о Прежних здесь рассказывают уже поколение', `${f.name} чтит ${f.base === 'культ Горы' ? 'гору' : f.base === 'культ Предков' ? 'предков' : 'редкие сильные обряды'}`]) });
      p.cultEv = hev.id;
      break;
    }
  }
  // a mound under the plough
  for (const p of ps) {
    if (p.old !== 'mound' || p.defiled) continue;
    const g = S.groups.find(o => !o.dead && o.home && o.fields.some(f => f.c === p.c)); if (!g) continue;
    p.defiled = S.tick; L.defiled++;
    const Ld = S._a.get(g.leader), tale = g.oldTales && g.oldTales[p.id];
    const dev = log(S, 'faith', `«${g.name}» распахивает ${p.name}${tale && tale.v === 'oath' ? ' — старики говорят, быть беде' : ''}`, p.x, p.y, g.hue, { gs: [g.id], why: sent([`земли у деревни мало хорошей`, Ld ? `${Ld.name} ${fem(Ld, 'велел', 'велела')} пахать` : null].filter(Boolean)) });
    if (Ld) for (const id of g.members) { const a = S._a.get(id); if (a && a !== Ld && (a.piety || 0) > 0.6 && awes(faithOf(S, a.faith))) bump(a, Ld, -0.15); }
    if (p.sacred) for (const o of S.groups) if (!o.dead && o.home && o.faith === p.sacred) remember(S, o, { ev: dev.id, kind: 'blood', tone: 'loss', w: o === g ? 0.6 : 0.9, what: `осквернение кургана Прежних`, other: o === g ? undefined : g.id, place: p.id });
  }
}
function oldView(S) {
  return oldPlaces(S).map(p => ({ id: p.id, name: p.name, old: p.old, x: p.x, y: p.y, sacred: p.sacred ? ((S.faiths || {})[p.sacred] || {}).name || null : null, defiled: p.defiled ? Math.floor(p.defiled / 360) : null,
    tales: S.groups.filter(g => g.oldTales && g.oldTales[p.id]).map(g => ({ g: g.id, village: g.name, tale: OLD_TALE[g.oldTales[p.id].v], since: Math.floor(g.oldTales[p.id].t / 360) })) }));
}

// ЛМ5: the Big World over the sea (WORLD_LORE §2, §6). The three shores of the Old Circle live slowly and out of sight:
// strife, peace, hungry years, a long summer. In year 0 all three are in the Troubles (the Smuta): war on the Iron Creeks,
// the priests' schism on the Royal Shore, hungry years in the Salt Marches. Each year a shore may change its state, a
// troubled one more readily settling down. What happens there decides who comes in a later boat and how many: a war
// sends refugees, a schism exiles, hungry years colonists, a long summer traders. The Iron Creeks decide what overseas
// iron costs. Ships bring the news; a ship that lands at a village is how the island (and the hero) learns of the world.
const CIRCLE = {
  stolny: { calm: 'на Стольном Берегу новый князь мирит жрецов, подати стали легче', schism: 'на Стольном Берегу снова спор жрецов, корабли уходят полные беглецов', hunger: 'на Стольном Берегу тиуны выгребают амбары, люди продают семенное зерно' },
  zavodi: { calm: 'на Железных Заводях дружины разошлись по домам, железо подешевело', war: 'на Железных Заводях западные князья опять жгут посады', hunger: 'с Железных Заводей дошёл слух о большом пожаре на верфях: железо и смола там нынче в цене' },
  solyanye: { calm: 'в Соляных Пределах торг идёт ровно, соль в обычной цене', boom: 'в проливе нынче чистая вода — лето обещало быть долгим', hunger: 'в Соляных Пределах падёж скота, артели сидят без рыбы' }
};
const CIRCLE_WORD = { calm: 'мир', schism: 'раскол жрецов', war: 'междоусобица', hunger: 'голодные годы', boom: 'долгое лето' };
const CIRCLE0 = { stolny: 'schism', zavodi: 'war', solyanye: 'hunger' };
// the Old Circle draws its chances from hashes of the seed and the day, not from the world's random stream: the island's
// own history is moved only by what the shores actually do to it
const crnd = (S, k) => hash01((S.seed | 0) * 7919 + S.tick * 131 + k * 977);
function circleOf(S) { if (!S.circle) { S.circle = {}; for (const k in CIRCLE0) S.circle[k] = { s: CIRCLE0[k], t: 0 }; } return S.circle; }
const turmoil = (S, k) => circleOf(S)[k].s !== 'calm';
function circleYear(S) {
  const C = circleOf(S);
  for (const k in CIRCLE) {
    const c = C[k], p = c.s === 'calm' ? 0.08 : 0.14, i = Object.keys(CIRCLE).indexOf(k) * 3;
    if (crnd(S, i + 1) >= p) continue;
    const opts = Object.keys(CIRCLE[k]).filter(s => s !== c.s);
    const s = c.s !== 'calm' && crnd(S, i + 2) < 0.7 ? 'calm' : opts[Math.floor(crnd(S, i + 3) * opts.length)];
    C[k] = { s, t: S.tick };
  }
}
// who comes in a later boat: the shores in trouble send their people
function circleOrigin(S) {
  if (rnd(S) >= 0.5 && rnd(S) >= 0.5) rnd(S); // the draws the old choice made, so the world's random stream stays in step
  const C = circleOf(S), w = {
    refugees: C.zavodi.s === 'war' ? 3 : 0.4, exiles: C.stolny.s === 'schism' ? 1.6 : 0.15,
    colonists: C.stolny.s === 'hunger' ? 2 : C.solyanye.s === 'hunger' ? 1 : 0.4, traders: C.solyanye.s === 'boom' ? 2 : 0.6, fishers: 0.4
  };
  let r = crnd(S, 20 + (S.homelands || []).length) * Object.values(w).reduce((a, b) => a + b, 0);
  for (const k in w) { r -= w[k]; if (r <= 0) return k; }
  return 'traders';
}
// how many boats: an island far into its history still gets them when the Old Circle is in trouble
function circleBoats(S) { let n = 0; for (const k in CIRCLE) if (turmoil(S, k)) n++; return [0.5, 1, 1.6, 2.2][n]; }
// overseas iron is dearer when the Iron Creeks burn or starve
function circleIronPrice(S) { const s = circleOf(S).zavodi.s; return s === 'war' ? 1.4 : s === 'hunger' ? 1.2 : 1; }
// why the boat came: the news of its shore
const CIRCLE_WHY = { stolny: { schism: 'дома снова гонят несогласных с жрецами', hunger: 'дома тиуны выгребли амбары до дна' }, zavodi: { war: 'дома князья опять жгут посады', hunger: 'дома голод и пожары на верфях' }, solyanye: { boom: 'в проливе чистая вода, плыть легко', hunger: 'дома падёж скота и пустые сети' } };
function circleWhy(S, home) { const o = ORIGINS[home.origin], c = circleOf(S)[o.shore]; return (c && CIRCLE_WHY[o.shore][c.s]) || null; }
// a ship with news: now and then a ship from the Salt Marches (more often in a long summer) puts in at a village on the
// shore; it trades a little salt and cloth for food and leaves the news of one shore in the chronicle
function newsShipYear(S) {
  const C = circleOf(S), L = loreStats(S);
  const p = C.solyanye.s === 'boom' ? 0.25 : C.solyanye.s === 'hunger' ? 0.06 : 0.12;
  // the island is unknown at first: ships put in once it has yards worth trading with (the Age of Yards, ЛМ2)
  if (!S.ages || S.ages.length < 2 || crnd(S, 30) >= p) return;
  const shore = S.groups.filter(g => g.home && !g.dead && g.landing && g.members.length >= 6);
  if (!shore.length) return;
  const g = shore[Math.floor(crnd(S, 31) * shore.length)], ks = Object.keys(CIRCLE), k = ks[Math.floor(crnd(S, 32) * ks.length)];
  let news = `Кормчий передал: ${CIRCLE[k][C[k].s]}.`;
  if (crnd(S, 33) < 0.25) news = 'Кормчий удивился нашим срубам у реки: на Старом Берегу всё ещё верят, что здесь лишь туман да камни Прежних.';
  // a little trade: salt and cloth for food, if the village can spare it
  let trade = '';
  if (g.treasury > g.members.length * 8 + 20) { g.treasury -= 6; g.cloth = (g.cloth || 0) + 1; g.salt = (g.salt || 0) + 2; trade = ' Взяли две меры соли и кусок сукна за шесть мер еды.'; }
  L.ships++;
  log(S, 'trade', `К берегу «${g.name}» пристаёт заморский корабль. ${news}${trade}`, g.landing.x, g.landing.y, g.hue, { gs: [g.id], why: sent([`корабль из Соляных Пределов`, C.solyanye.s === 'boom' ? 'в проливе чистая вода, суда ходят часто' : 'суда к Мглистым Островам ходят редко']) });
}
function circleView(S) {
  const C = circleOf(S);
  return Object.keys(CIRCLE).map(k => ({ key: k, name: SHORES[k].name, state: C[k].s, word: CIRCLE_WORD[C[k].s], since: Math.floor(C[k].t / 360), news: CIRCLE[k][C[k].s] }));
}

// ЛМ6: omens (WORLD_LORE §3, docs/FAITH.md). The world has no wonders, but people see signs: a dry year, a plague, a tailed
// star over the sea. Each faith reads the sign by its character. A zealous or fanatic faith calls it a punishment: its
// people grow more devout, and where unbelievers live among them the believers turn from them. A warm faith gives no
// answer: in a village the sign struck, people of little devotion turn to the most zealous faith nearby, the one that
// "foretold" it. And where a mound of the Former was ploughed up within twenty years, the villages that hold the oath tale
// or the mound holy lay the disaster at the ploughmen's door. A comet harms nobody; it only stirs the faithful.
// Signs are read once a year from the chronicle (droughts and plagues are logged where they begin), so the files of water
// and plague are not touched. S.omens: [{ k, t, ev }].
const OMEN_WORD = { drought: 'засухи', plague: 'мора', comet: 'хвостатой звезды' };
function omenStats(S) { return S.stats.omens || (S.stats.omens = { drought: 0, plague: 0, comet: 0, devout: 0, blamed: 0, converted: 0, mound: 0 }); }
const gByName = (S, text) => { const m = /«([^»]+)»/.exec(text || ''); return m ? S.groups.find(g => g.name === m[1] && !g.dead) : null; };
function omenYear(S) {
  const seen = S.omenSeen || 0, fresh = [];
  for (const e of S.events) if (e.id > seen && ((e.type === 'drought') || (e.type === 'plague' && /^Мор в «/.test(e.text)))) fresh.push([e.type, e, e.type === 'plague' ? gByName(S, e.text) : null]);
  S.omenSeen = S.evId || 0;
  if (S.tick > 360 * 3 && crnd(S, 40) < 0.02) {
    const ev = log(S, 'omen', 'В небе встаёт хвостатая звезда: сорок ночей она висит над морем', undefined, undefined, 50, { why: sent(['так бывает раз в жизни', 'жрецы и старики толкуют её каждый по-своему']) });
    S.omenSeen = ev.id; fresh.push(['comet', ev, null]);
  }
  for (const [k, ev, g0] of fresh.sort((a, b) => a[1].id - b[1].id)) omen(S, k, ev, g0);
}
function omen(S, k, ev, g0) {
  const O = omenStats(S); O[k]++;
  (S.omens || (S.omens = [])).push({ k, t: S.tick, ev: cite(S, ev.id) }); if (S.omens.length > 30) S.omens.shift();
  const live = S.groups.filter(g => g.home && !g.dead), blame = [];
  for (const g of live) {
    const f = faithOf(S, g.faith), hit = k === 'drought' || (k === 'plague' && g0 && (g === g0 || Math.hypot(g.home.x - g0.home.x, g.home.y - g0.home.y) < 250));
    if (!f || (k !== 'comet' && !hit)) continue;
    const mem = g.members.map(id => S._a.get(id)).filter(a => a && a.age >= 16);
    if (f.zeal === 'zealous' || f.zeal === 'fanatic') {
      // a punishment: the faithful grow more devout, and turn from the unbelievers among them
      const up = f.zeal === 'fanatic' ? 0.07 : 0.04;
      for (const a of mem) if (a.faith === g.faith) a.piety = Math.min(1, (a.piety || 0.5) + up);
      O.devout++;
      const un = mem.filter(a => a.faith && a.faith !== g.faith);
      if (un.length && k !== 'comet') {
        for (const a of mem) if (a.faith === g.faith && (a.piety || 0) > 0.5) for (const b of un) bump(a, b, -0.08);
        O.blamed++; blame.push([g, f, un.length]);
      }
    } else if (hit) {
      // a warm faith has no answer: the lukewarm turn to the most zealous faith nearby, the one that foretold it
      const near = live.filter(o => o !== g && o.faith && o.faith !== g.faith && Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y) < 300)
        .map(o => faithOf(S, o.faith)).filter(x => x && (x.zeal === 'zealous' || x.zeal === 'fanatic'))
        .sort((x, y) => (y.zeal === 'fanatic') - (x.zeal === 'fanatic'))[0];
      if (!near) continue;
      const fid = Object.keys(S.faiths).find(id => S.faiths[id] === near);
      const go = mem.filter(a => a.faith === g.faith && (a.piety || 0) < 0.45 && a.id !== g.leader && hash01(a.id * 37 + S.tick) < 0.2);
      if (!go.length) continue;
      const cev = log(S, 'faith', `После ${OMEN_WORD[k]} ${go.length} ${pl(go.length, 'человек', 'человека', 'человек')} из «${g.name}» ${go.length > 1 ? 'обращаются' : 'обращается'} к ${faithCase(near, 'dat')}: там беду предрекали`, g.home.x, g.home.y, near.hue, { gs: [g.id], causes: [ev.id], who: go.map(a => a.id).slice(0, 6), why: sent([`${f.name} ${FAITH_CHAR.zeal.words[f.zeal || 'warm']}, ответа у неё нет`, `рядом ${FAITH_CHAR.zeal.words[near.zeal]} вера`]) });
      for (const a of go) joinFaith(S, a, fid, 'omen', cev.id);
      O.converted += go.length;
    }
  }
  // the chronicle tells of the village that turned from the most unbelievers (the others felt it too, quietly)
  const top = blame.sort((a, b) => b[2] - a[2])[0];
  if (top) { const [g, f, n] = top; log(S, 'faith', `«${g.name}» видит в беде кару: ${f.name} ${f.zeal === 'fanatic' ? 'требует' : 'велит'} сторониться иноверцев — их в деревне ${n}${blame.length > 1 ? `; так толкуют и ещё в ${blame.length - 1} ${pl(blame.length - 1, 'деревне', 'деревнях', 'деревнях')}` : ''}`, g.home.x, g.home.y, f.hue, { gs: blame.map(b => b[0].id), causes: [ev.id], why: sent([`вера ${FAITH_CHAR.zeal.words[f.zeal]}`, `знак ${OMEN_WORD[k]} толкуют как гнев за чужих богов`]) }); }
  // a mound of the Former ploughed up within twenty years: the disaster is laid at the ploughmen's door
  if (k === 'comet') return;
  for (const p of oldPlaces(S)) {
    if (!p.defiled || S.tick - p.defiled > 360 * 20) continue;
    const plower = S.groups.find(o => !o.dead && o.home && o.fields.some(fl => fl.c === p.c)); if (!plower) continue;
    for (const g of live) {
      if (g === plower) continue;
      const tl = g.oldTales && g.oldTales[p.id];
      if (!(tl && tl.v === 'oath') && p.sacred !== g.faith) continue;
      const hk = key(g.id, plower.id); S.hostility[hk] = Math.min(1, (S.hostility[hk] || 0) + 0.15);
      O.mound++;
      log(S, 'faith', `«${g.name}» винит «${plower.name}»: распахали ${p.name} — вот и пришла беда`, p.x, p.y, g.hue, { gs: [g.id, plower.id], causes: [ev.id], why: sent([`курган распахали в ${Math.floor(p.defiled / 360)}-м году`, tl && tl.v === 'oath' ? 'здесь верят, что Прежние нарушили клятву земле и были наказаны' : 'курган свят для их веры']) });
    }
  }
}
function omenView(S) { return (S.omens || []).map(o => ({ k: o.k, word: OMEN_WORD[o.k], year: Math.floor(o.t / 360), ev: o.ev })); }

// ЛМ7: sayings from experience (WORLD_LORE §6). A village coins a saying when its experience teaches it something: the
// hungry winter, the grain a neighbour sent, the boats that did not come back, the battles lost, a deal broken on its
// ground, a neighbouring village gone to ruin, a plague pit. The saying stays with the village and its daughters carry
// it away. Each saying points to the memory or event that taught it. For now sayings are words only: the head of a
// village speaks them when he answers a deal (after the deals task), and nothing in the world yet reads them.
const SAYINGS = {
  granary: { text: 'За проливом обещали много, а зиму держит амбар.', why: 'голодная зима' },
  aid: { text: 'Чужой берег — чужая правда; сначала глянь, чем человек платил в голодный год.', why: 'зерно от соседей в голод' },
  bound: { text: 'Сегодня уступишь межу — завтра уступишь двор.', why: 'проигранные сечи' },
  word: { text: 'Слово старше серебра, да уговор крепче на миру.', why: 'сорванный уговор' },
  stones: { text: 'Прежние тоже думали, что их камни простоят вечно.', why: 'соседняя деревня ушла в запустение' },
  sea: { text: 'Море кормит рыбака, да море его и хоронит.', why: 'лодки, что не вернулись' },
  pit: { text: 'Мор в ворота не стучит.', why: 'моровая яма' }
};
function sayingYear(S) {
  for (const g of S.groups) {
    if (g.dead || !g.home) continue;
    const has = new Set((g.sayings || []).map(x => x.k)), mem = g.mem || [];
    const cand = [];
    const fam = mem.find(m => m.sub === 'famine'); if (fam) cand.push(['granary', fam.ev]);
    const aid = mem.find(m => m.kind === 'good'); if (aid) cand.push(['aid', aid.ev]);
    const lost = mem.filter(m => m.kind === 'blood' && m.tone === 'loss'); if (lost.length >= 2) cand.push(['bound', lost[1].ev]);
    const sea = mem.filter(m => m.sub === 'sea'); if (sea.length >= 2) cand.push(['sea', sea[1].ev]);
    const pit = mem.find(m => m.mon === 'massgrave' && m.kind === 'woe'); if (pit) cand.push(['pit', pit.ev]);
    const br = (S.deals || []).find(d => d.to === g.id && d.state === 'broken' && d.endEv); if (br) cand.push(['word', br.endEv]);
    const ru = (S.ruins || []).find(r => r.t > (g.founded || 0) && Math.hypot(r.x - g.home.x, r.y - g.home.y) < 300); if (ru) cand.push(['stones', null, ru.name]);
    for (const [k, ev, ruin] of cand) {
      if (has.has(k)) continue;
      (g.sayings || (g.sayings = [])).push({ k, t: S.tick, ev: ev || null, g: g.id });
      loreStats(S).sayings = (loreStats(S).sayings || 0) + 1;
      const sev = log(S, 'myth', `В «${g.name}» теперь говорят: «${SAYINGS[k].text}»`, g.home.x, g.home.y, g.hue, { gs: [g.id], causes: ev ? [ev] : undefined, why: sent([ruin ? `деревня «${ruin}» опустела по соседству` : `деревня помнит: ${SAYINGS[k].why}`]) });
      g.sayings[g.sayings.length - 1].sev = cite(S, sev.id); if (ev) cite(S, ev);
      break; // one new saying a year: a village does not grow wise all at once
    }
  }
}
// a daughter village carries its mother's sayings away
function inheritSayings(S, mother, child) {
  if (!mother || !child || !mother.sayings) return;
  const own = new Set((child.sayings || []).map(x => x.k));
  for (const x of mother.sayings) if (!own.has(x.k)) (child.sayings || (child.sayings = [])).push({ k: x.k, t: S.tick, ev: x.ev, g: mother.id, from: mother.name });
}
// the saying a head speaks about a deal: the one that fits the answer, if the village has it
function sayingFor(g, kind) {
  const ks = new Set((g && g.sayings || []).map(x => x.k));
  const order = { refuse: ['word', 'granary', 'bound', 'aid'], accept: ['word', 'aid', 'granary'] }[kind] || [];
  const k = order.find(x => ks.has(x)); return k ? SAYINGS[k].text : null;
}
// the head's answer carries his village's saying: «Ролан приговаривает: «Слово старше серебра, да уговор крепче на миру.»»
function saidBy(L, g, kind) { const t = sayingFor(g, kind); return t && L ? `${L.name} приговаривает: «${t.replace(/\.$/, "")}»` : null; }
function sayingsView(S, gid) {
  const g = S._g.get(gid); if (!g) return [];
  return (g.sayings || []).map(x => ({ k: x.k, text: SAYINGS[x.k].text, why: SAYINGS[x.k].why, year: Math.floor(x.t / 360), from: x.from || null, ev: x.ev, sev: x.sev || null }));
}
