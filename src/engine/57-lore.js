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
