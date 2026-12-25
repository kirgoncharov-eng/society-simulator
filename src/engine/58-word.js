/* ---------- «Слово героя», шаг К1 (решение автора 2026-12-19, docs/FAITH.md) ---------- */
// «Скажи деревне любую чушь и посмотри, какую религию она из неё сделает». The hero says the village anything at all. The
// words of it that mean something in the world (fish, the river, fire, bread, the dead, sickness, blood) catch on the
// world's own misfortunes; a saying with nothing to catch on lives as a strange saying and is soon forgotten.
// The word goes as a rumour goes (56-secrets: spouse, kin, friends), each who holds it holds it at a step of its reading:
//   0 — the words as he said them; 1 — a rule the village made of them (Bartlett 1932: a retelling makes sense of it).
// A death that fits the word in a village that holds it is taken as its proof: «Инзор утонул, потому что не держался
// слова» — the chronicle says so, with the death it points to, and the holders there take the rule.
// К2: those who hold it as a rule keep its day once a month: a day without work and a share of their own food
// (wordRite). К3: schism and enmity; К4: the word outlives the hero. It lives in the hero's layer and draws on no dice of the world (hash01): the world without a
// hero, and the world of a hero who says nothing, are the old build's byte for byte.
const WORD_GAP = 360;          // a new word no sooner than a year after the last
const WORD_LEN = [2, 120];     // the length of what may be said
// what a word catches on: the stems in what he said, the deaths that prove it (removeAgent's why), and the rule a
// village makes of it, as a thing held sacred or a thing forbidden
const WORD_HOOKS = {
  fish: { stems: ['рыб', 'улов', 'сет', 'невод', 'лодк'], dies: ['drown', 'lostAtSea'], noun: 'рыба',
    rule: { sacred: 'рыбу чтут: первую рыбу улова отпускают обратно', taboo: 'рыбу ловить грех: кто ловит, навлекает беду' } },
  water: { stems: ['рек', 'вод', 'брод', 'озер', 'мор', 'волн'], dies: ['drown', 'lostAtSea'], noun: 'вода',
    rule: { sacred: 'реку чтут: у воды не бранятся и не плюют в неё', taboo: 'к воде без нужды не ходят' } },
  fire: { stems: ['огн', 'огон', 'пожар', 'очаг', 'пламя', 'искр'], dies: ['killed'], noun: 'огонь',
    rule: { sacred: 'огонь чтут: очаг не гасят до весны', taboo: 'огонь зря не жгут: в нём беда' } },
  bread: { stems: ['хлеб', 'зерн', 'жатв', 'колос', 'каш', 'поле', 'полю', 'поля'], dies: ['burnout'], noun: 'хлеб',
    rule: { sacred: 'хлеб свят: крошки не бросают, первый сноп отдают', taboo: 'хлеб с чужим не делят' } },
  dead: { stems: ['мёртв', 'мертв', 'предк', 'могил', 'покойн', 'дед'], dies: ['death', 'sick', 'plague', 'burnout', 'war', 'killed', 'drown', 'lostAtSea', 'beast'], noun: 'мёртвые',
    rule: { sacred: 'мёртвых чтут: им оставляют долю за столом', taboo: 'о мёртвых вслух не говорят' } },
  sick: { stems: ['хвор', 'болез', 'болен', 'мор', 'лихорад', 'кашл'], dies: ['sick', 'plague'], noun: 'хворь',
    rule: { sacred: 'хворь — знак свыше: хворого не гонят', taboo: 'хворых сторонятся' } },
  blood: { stems: ['кров', 'меч', 'копь', 'топор', 'враг', 'войн'], dies: ['war', 'killed'], noun: 'кровь',
    rule: { sacred: 'кровь свята: обиду не прощают', taboo: 'оружия в доме не держат' } }
};
// К2: the word's day: what the rule-holders do, and the share of their own food each gives (мер); the day's work is lost
// to all of them (60-step: a man at a rite does not work)
const WORD_RITE = {
  fish: { sacred: ['первую рыбу отпускают в реку', 0.2], taboo: ['на воду не выходят', 0] },
  water: { sacred: ['носят воде хлеб', 0.15], taboo: ['к воде не подходят', 0] },
  fire: { sacred: ['сидят у огня и кормят его хлебом', 0.15], taboo: ['огня не разводят', 0] },
  bread: { sacred: ['первый хлеб отдают земле', 0.3], taboo: ['пекут хлеб только себе', 0] },
  dead: { sacred: ['оставляют мёртвым долю за столом', 0.3], taboo: ['молчат весь день', 0] },
  sick: { sacred: ['носят хворым хлеб', 0.2], taboo: ['не выходят из дома', 0] },
  blood: { sacred: ['точат оружие и поминают обиды', 0], taboo: ['закапывают оружие на день', 0] }
};
const WORD_RITE_MIN = 3;       // a rite needs at least so many rule-holders in a village
const WORD_RITE_KEEP = 2;      // the share is given only from what is above this: the children are fed first (52-people)
const WORD_TABOO = ['нельзя', 'запрет', 'нечист', 'проклят', 'грех', 'не смей', 'не трогай', 'беда', 'зло'];
// what the words catch on, in the order they come in what he said; the first decides the rule
function wordParse(text) {
  const t = ' ' + String(text).toLowerCase().replace(/ё/g, 'е') + ' ', at = [];
  for (const [k, h] of Object.entries(WORD_HOOKS)) {
    let i = -1;
    for (const s of h.stems) { const j = t.search(new RegExp('[^а-я]' + s.replace(/ё/g, 'е'))); if (j >= 0 && (i < 0 || j < i)) i = j; }
    if (i >= 0) at.push([i, k]);
  }
  const hooks = at.sort((p, q) => p[0] - q[0]).map(x => x[1]);
  return { hooks, kind: WORD_TABOO.some(w => t.includes(w)) ? 'taboo' : 'sacred' };
}
// the reading at a step
function wordReading(W, step) {
  if (!step) return `«${W.text}»`;
  const h = WORD_HOOKS[W.hooks[0]];
  return h ? h.rule[W.kind] : `так говорил ${W.byName}: «${W.text}»`;
}
const wordPiety = a => a.piety === undefined ? 0.5 : a.piety;
const wordTrust = (a, b) => Math.max(0, Math.min(1, (a.trust && a.trust[b.id]) || 0));

// the hero says it
function wordCmd(S, o) {
  const H = S.hero, a = S._a.get(o.by), g = a && a.group && S._g.get(a.group);
  if (!a || a.id !== H.id || H.dead) return { ok: false, why: 'говорить может только ваш герой' };
  if (!g || !g.home) return { ok: false, why: 'слово говорят в деревне' };
  const text = String(o.text || '').replace(/\s+/g, ' ').trim();
  if (text.length < WORD_LEN[0] || text.length > WORD_LEN[1]) return { ok: false, why: `слово — от ${WORD_LEN[0]} до ${WORD_LEN[1]} знаков` };
  if (H.word && S.tick - H.word.t < WORD_GAP) return { ok: false, why: 'прошлое слово сказано меньше года назад' };
  const { hooks, kind } = wordParse(text);
  const W = H.word = { n: ((H.word && H.word.n) || 0) + 1, text, t: S.tick, by: a.id, byName: a.name, byGen: nameCase(a, 'genitive'), bySex: a.sex, g: g.id, gName: g.name, hooks, kind, hold: {}, proofs: [], heard: 0 };
  W.hold[a.id] = [0, S.tick];
  // who was there believes it as much as they believe him and the gods
  for (const id of g.members) {
    const m = S._a.get(id); if (!m || m === a || m.age < 14) continue;
    W.heard++;
    const p = 0.15 + 0.4 * wordTrust(m, a) + 0.25 * wordPiety(m) + (kin(m, a) || m.spouse === a.id ? 0.2 : 0);
    if (hash01(m.id * 131 + S.tick * 7 + W.n) < p) W.hold[m.id] = [0, S.tick];
  }
  const St = S.stats.word || (S.stats.word = { said: 0, told: 0, drift: 0, forgot: 0, proofs: 0 }); St.said++;
  return { ok: true, said: `Вы сказали деревне: «${text}». Поверили ${Object.keys(W.hold).length - 1} из ${W.heard}.` };
}

// once a month the word goes on: those who hold it tell those close to them; a retelling may make a rule of it; a word
// with nothing to catch on is forgotten
function wordDay(S) {
  const W = S.hero.word; if (!W) return;
  if (S.tick > W.t && (S.tick - W.t) % 30 === 0) wordRite(S, W);
  if ((S.tick - W.t) % 30 !== 15) return;
  const St = S.stats.word, ids = Object.keys(W.hold).map(Number).sort((p, q) => p - q), add = [];
  for (const id of ids) {
    const k = S._a.get(id); if (!k) { delete W.hold[id]; continue; }
    const [step] = W.hold[id];
    const forget = W.hooks.length ? (W.proofs.length ? 0.004 : 0.012) : 0.05;
    if (id !== W.by && hash01(id * 977 + S.tick * 13 + W.n) < forget) { delete W.hold[id]; St.forgot++; continue; }
    for (const L of listeners(S, k)) {
      if (!L || L.age < 14 || W.hold[L.id] || add.some(x => x[0] === L.id)) continue;
      const p = 0.1 + 0.3 * wordPiety(L) + (bondW(L, k) > 0 ? 0.15 : 0);
      if (hash01(L.id * 31 + k.id * 7 + S.tick + W.n * 101) >= p) continue;
      const drift = step === 0 && W.hooks.length && hash01(L.id * 53 + S.tick * 3 + W.n) < 0.3;
      add.push([L.id, drift ? 1 : step]); St.told++; if (drift) St.drift++;
    }
  }
  for (const [id, step] of add) W.hold[id] = [step, S.tick];
}

// a death that fits the word, in a village where it is held, of one who did not hold it: its proof
function wordDeath(S, a, why) {
  const W = S.hero && S.hero.word; if (!W || W.hold[a.id] || a.id === S.hero.id) return;
  const f = a.sex === 'f', how = { beast: f ? 'погибла на охоте' : 'погиб на охоте', frost: f ? 'замёрзла в метель' : 'замёрз в метель', drown: f ? 'утонула' : 'утонул', lostAtSea: f ? 'не вернулась с моря' : 'не вернулся с моря', sick: f ? 'умерла от хвори' : 'умер от хвори', plague: f ? 'умерла от мора' : 'умер от мора',
    burnout: f ? 'умерла от голода' : 'умер от голода', war: f ? 'погибла в бою' : 'погиб в бою', killed: f ? 'убита' : 'убит', death: f ? 'умерла' : 'умер' }[why] || (f ? 'умерла' : 'умер');
  wordProof(S, a.group && S._g.get(a.group), why, [a], `${a.name} ${how}, потому что не ${f ? 'держалась' : 'держался'}`, a, { dead: a.id });
}
// a child dies (52-people): in a village that holds the word, the parents who did not hold it are blamed
function wordKid(S, k, mo, fa, g, hungry) {
  const W = S.hero && S.hero.word; if (!W) return;
  const P = [mo, fa].filter(p => p && !W.hold[p.id]); if (!P.length) return;
  const why = g && g.sick ? 'plague' : hungry ? 'burnout' : 'sick', p = P[0], f = p.sex === 'f';
  wordProof(S, g, why, P, `у ${nameCase(p, 'genitive')} ${k.sex === 'f' ? 'умерла дочь' : 'умер сын'}, потому что ${f ? 'мать' : 'отец'} не ${f ? 'держалась' : 'держался'}`, p, { kid: k.id || null, parents: P.map(x => x.id) });
}
function wordProof(S, g, why, blamed, said, at, extra) {
  const W = S.hero.word; if (!W.hooks.length || !g || !g.home) return;
  const hk = W.hooks.find(k => WORD_HOOKS[k].dies.includes(why)); if (!hk) return;
  const here = g.members.filter(id => W.hold[id]); if (!here.length) return;
  if (W.proofs.some(p => p.g === g.id && S.tick - p.t < 60)) return; // one misfortune at a time is talked of
  const rule = wordReading(W, 1), byF = (S._a.get(W.by) || {}).sex === 'f' || W.bySex === 'f';
  const ev = note(S, 'faith', `В «${g.name}» говорят: ${said} слова ${W.byGen}: ${rule}`, at.x, at.y, g.hue,
    { who: blamed.map(b => b.id), gs: [g.id], why: `${W.byName} ${S.tick - W.t < 360 ? 'недавно' : 'когда-то'} ${byF ? 'сказала' : 'сказал'} деревне: «${W.text}». ${WORD_HOOKS[hk].noun[0].toUpperCase() + WORD_HOOKS[hk].noun.slice(1)} в этих словах — и беду связали с ними. Держатся слова здесь ${here.length}.`, word: W.n });
  W.proofs.push({ t: S.tick, g: g.id, why, hook: hk, ev: ev.id, blamed: blamed.map(b => b.id), text: ev.text, ...extra });
  if (W.proofs.length > 12) W.proofs.shift();
  for (const id of here) W.hold[id] = [1, S.tick]; // the proof makes a rule of it
  // and of the ones who saw it, some come to hold it — never the blamed
  for (const id of g.members) { const m = S._a.get(id); if (m && m.age >= 14 && !W.hold[id] && !blamed.includes(m) && hash01(id * 17 + S.tick * 5 + W.n) < 0.2 + 0.3 * wordPiety(m)) W.hold[id] = [1, S.tick]; }
  S.stats.word.proofs++;
}

// К2: the word's day. In every village with WORD_RITE_MIN rule-holders, they leave the day's work and give a share of
// their own food at the shrine (or the middle of the village); he who said it is not bound by it. The cost is counted.
function wordRite(S, W) {
  if (!W.hooks.length) return;
  const [what, share] = WORD_RITE[W.hooks[0]][W.kind], by = {};
  for (const id in W.hold) {
    if (!W.hold[id][0] || +id === S.hero.id) continue;
    const m = S._a.get(+id), g = m && m.group && S._g.get(m.group); if (!g || !g.home || m.age < 14) continue;
    (by[g.id] || (by[g.id] = [])).push(m);
  }
  const C = W.cost || (W.cost = { rites: 0, days: 0, food: 0, at: {} }), St = S.stats.word;
  for (const gid of Object.keys(by).map(Number).sort((p, q) => p - q)) {
    const g = S._g.get(gid), M = by[gid]; if (M.length < WORD_RITE_MIN) continue;
    const sh = (g.builds || []).find(b => b.kind === 'shrine' && b.state !== 'ruin'), at = sh || g.home;
    let food = 0, days = 0;
    for (const m of M) {
      if (m.rite && S.tick < m.rite.until) continue; // already at a funeral or a feast
      m.rite = { x: at.x, y: at.y, until: S.tick + 2 }; days++; // set in the evening (seasonDay): the rite is tomorrow's whole day
      const f = Math.min(share, Math.max(0, m.wealth - WORD_RITE_KEEP)); m.wealth -= f; food += f; // only from what is spare
    }
    if (!days) continue;
    gathering(S, 'word', at.x, at.y, 2, g.id);
    C.rites++; C.days += days; C.food += food; St.rites = (St.rites || 0) + 1;
    const A = C.at[g.id] || (C.at[g.id] = { n: 0, name: g.name, days: 0, food: 0, last: 0, ev: 0 });
    A.n++; A.days += days; A.food += food; A.last = S.tick; A.name = g.name;
    if (A.n === 1) A.ev = note(S, 'rite', `В «${g.name}» впервые справляют день слова ${W.byGen}: ${what}`, at.x, at.y, g.hue,
      { rite: 'word', who: M.slice(0, 6).map(m => m.id), gs: [g.id], word: W.n, why: sent([`${days} ${pl(days, 'человек', 'человека', 'человек')} держатся слова «${W.text}» как правила: ${wordReading(W, 1)}`, 'раз в месяц они оставляют работу на день' + (food > 0 ? ` и отдают ${qty(food, 'food')} своей еды` : '')]) }).id;
  }
}

// for the page: what became of the word
function wordView(S) {
  const H = S.hero, W = H && H.word; if (!W) return null;
  const vil = {}, steps = [0, 0];
  for (const id in W.hold) { const m = S._a.get(+id); if (!m) continue; const g = m.group && S._g.get(m.group), n = g ? g.name : 'в пути'; vil[n] = (vil[n] || 0) + 1; steps[W.hold[id][0] ? 1 : 0]++; }
  return {
    n: W.n, text: W.text, t: W.t, byName: W.byName, gName: W.gName, kind: W.kind, heard: W.heard,
    hooks: W.hooks.map(k => WORD_HOOKS[k].noun), holders: steps[0] + steps[1],
    villages: Object.entries(vil).sort((p, q) => q[1] - p[1]).map(([name, k]) => ({ name, n: k })),
    readings: [[wordReading(W, 0), steps[0]], ...(W.hooks.length ? [[wordReading(W, 1), steps[1]]] : [])].filter(x => x[1]).map(([text, k]) => ({ text, n: k })),
    proofs: W.proofs.slice(-3).reverse().map(p => ({ ev: p.ev, text: p.text, t: p.t })),
    next: Math.max(0, W.t + WORD_GAP - S.tick),
    rite: W.hooks.length ? { what: WORD_RITE[W.hooks[0]][W.kind][0], share: WORD_RITE[W.hooks[0]][W.kind][1], keep: WORD_RITE_KEEP, min: WORD_RITE_MIN,
      next: 30 - ((S.tick - W.t) % 30 || 30), rites: W.cost ? W.cost.rites : 0, days: W.cost ? W.cost.days : 0, food: W.cost ? Math.round(W.cost.food * 10) / 10 : 0,
      at: W.cost ? Object.values(W.cost.at).sort((p, q) => q.last - p.last).map(x => ({ name: x.name, n: x.n, days: x.days, food: Math.round(x.food * 10) / 10, ev: x.ev })) : [] } : null
  };
}
// can he say a word now: '' or why not
function wordWhyNot(S) {
  const H = S.hero, a = H && !H.dead && S._a.get(H.id), g = a && a.group && S._g.get(a.group);
  if (!a) return 'героя нет';
  if (!g || !g.home) return 'слово говорят в деревне';
  if (H.word && S.tick - H.word.t < WORD_GAP) return `новое слово — через ${Math.ceil((H.word.t + WORD_GAP - S.tick) / 30)} мес.`;
  return '';
}
