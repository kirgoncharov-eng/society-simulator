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
  let text = deeds.length ? `${head}: ${deeds.length > 1 ? deeds.slice(0, -1).join(', ') + ' и ' + deeds[deeds.length - 1] : deeds[0]}.` : `${head}: ${f ? 'прожила' : 'прожил'} свой век тихо, на своём дворе.`;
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
  const ev = log(S, 'genesis', `На пустом острове молча стоят следы Прежних: ${what.join(', ')}. Кто здесь жил и куда ушёл, не знает никто.`, ((set[0][1] % N) + 0.5) * CS, (((set[0][1] / N) | 0) + 0.5) * CS, 40);
  for (const [k, c] of set) {
    namePlace(S, { name: OLD_NAME[k], kind: k === 'ford' ? 'ford' : k === 'ring' ? 'hill' : 'field', old: k === 'mound2' ? 'mound' : k, c, x: ((c % N) + 0.5) * CS, y: (((c / N) | 0) + 0.5) * CS, ev: ev.id });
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
      if (ev) tales[p.id].ev = ev.id;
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
