/* ---------- Ш1 «Слова»: one register for every word a person gives (кампания v2, docs/ARCHITECTURE_V2.md) ---------- */
// In campaign v2 a person's word is one of the five capitals: what he promised, to whom, before whom and by when.
// The world already kept some words, each in its own place: a ряд (S.deals, 58-ryad), the hero's promise to the
// village (H.promises, 58-promise), the treaty of villages (H.union, 58-union). The register gives them one shape and
// adds the words that had no place of their own.
// - Native words live in S.oaths and are made by oathGive for anybody who may give them. In this step only the hero
//   gives them (SIM command «oath»): S.oaths does not exist in a world without commands, so that world is the same
//   byte for byte.
// - The other sources are read through adapters into the same shape (oathsOf, heroOaths) and never changed from here.
// A word has a kind (OATH_KINDS). The kind says how the word is kept and broken, and what happens to it when the
// giver or the one it is given to dies: it ends (none), passes to the heir on that side (heir), or binds both
// families (line). Kinds not built yet (a vow at a feast, a testament, a ban, a vote at the gathering) are
// declared with ready: false, so the contract is visible to every module; their commands are refused until the step
// that builds them.
// A word broken costs what a broken ряд costs: the one it was given to trusts the giver less and holds a grudge, the
// witnesses (свидетели) trust him less, his name falls; a word kept is remembered the other way. Nothing here throws the
// dice. Record: { id, k, by, to, what, text, wit, t, due, st, end, why, ev, endEv, inh, was }
const OATH_MAX = 6;                    // open words a hero may hold at once: more, and nobody believes them
const OATH_DAYS = [7, 720];            // a term: from a week to two years
const OATH_GRAIN = [0.5, 60];          // how much grain a word may promise
const OATH_ST = { open: 'в силе', kept: 'сдержано', broken: 'нарушено', void: 'потеряло силу', freed: 'снято' };
const OATH_INH = { none: 'кончается со смертью', heir: 'переходит к наследнику', line: 'связывает семьи' };
// a house of his own over his head: a husband's house is his wife's too
function ownRoof(S, a) { const g = S._g.get(a.group), h = g && houseOf(g, a.house); return !!h && !h.ruined && (h.owner === a.id || (!!a.spouse && h.owner === a.spouse)); }
const OATH_KINDS = {
  // native, built in Ш1
  grain: { word: 'слово отдать зерно', group: 'word', ready: true, inh: 'heir',
    text: (S, o) => `отдать ${fmtM(o.what.v)} зерна до ${dateTo(o.due, S.climate)}`,
    // Ш5: a villager who owes grain by a word (a loan taken in a scene) gives it back in the last month of the term if
    // his store allows, as he pays his vow; the hero gives his own by a command (oathKeepCmd)
    done(S, o) {
      const a = S._a.get(o.by), b = S._a.get(o.to);
      if (!a || !b || (S.hero && S.hero.id === a.id) || S.tick < o.due - 30 || a.wealth < o.what.v + 2) return '';
      a.wealth -= o.what.v; b.wealth += o.what.v;
      return `${fmtM(o.what.v)} зерна ${fem(a, 'отдал', 'отдала')} ${nameCase(b, 'dative')}`;
    } },
  // read from their own places (adapters)
  deal: { word: 'ряд', group: 'deal', ready: true, src: 'S.deals' },
  power: { word: 'обещание сходу', group: 'power', ready: true, src: 'S.hero.promises' },
  union: { word: 'союз деревень', group: 'power', ready: true, src: 'S.hero.union' },
  // declared, built by later steps (docs/ARCHITECTURE_V2.md, «Реестр слов»)
  // Ш4: a vow said at a feast before everyone at the table (58-scenes-feast); given only there, never by a command
  vow: { word: 'обет при людях', group: 'vow', ready: true, cmd: false, inh: 'none',
    text: (S, o) => { const g = S._g.get(o.what.g), at = dateTo(o.due, S.climate), name = g ? g.name : o.what.gn;
      return o.what.do === 'house' ? `поставить свою избу до ${at}` : o.what.do === 'beast' ? `взять ${o.what.acc} по кличке ${o.what.nick} до ${at}` : `внести ${fmtM(o.what.v)} зерна в общий амбар${name ? ` «${name}»` : ''} до ${at}`; },
    // a vow is kept by the deed itself: an own house raised; a villager pays his grain vow on its day if he can
    done(S, o) {
      const a = S._a.get(o.by); if (!a) return '';
      if (o.what.do === 'house') { return ownRoof(S, a) ? `${fem(a, 'поставил', 'поставила')} свою избу` : ''; }
      if (o.what.do === 'beast') return woodsVow(S, o); // 58-woods
      // the village it was promised to is no more: there is no barn to carry the grain to, and nobody broke anything
      if (o.what.do === 'grain') { const g = S._g.get(o.what.g); if (!g || g.dead) { oathEnd(S, o, 'void', `деревни${o.what.gn ? ` «${o.what.gn}»` : ''}, которой обещано зерно, больше нет`); return ''; } }
      if (o.what.do === 'grain' && !(S.hero && S.hero.id === a.id) && S.tick >= o.due && a.wealth >= o.what.v + 2) {
        const g = S._g.get(o.what.g); if (!g || g.dead) return '';
        a.wealth -= o.what.v; g.treasury += o.what.v;
        return `${fmtM(o.what.v)} зерна ${fem(a, 'внёс', 'внесла')} в общий амбар`;
      }
      return '';
    } },
  // Ш5, третья партия «мир»: given only in scenes (58-scenes-mir), never by a command
  // a vote at the gathering that will choose the next head: what = { g }, the candidate is o.to. The succession of the
  // village (20-world) counts it: the giver and his yard vote for the candidate, and the word is kept by the vote itself;
  // no gathering within the term and it lapses
  vote: { word: 'слово голоса на сходе', group: 'power', ready: true, cmd: false, inh: 'none', lapse: ['void', 'старый глава жив: выбирать было некого'],
    text: (S, o) => { const g = S._g.get(o.what.g); return `стоять на сходе${g ? ` «${g.name}»` : ''} за ${nameCase(personOf(S, o.to) || { name: '?' }, 'accusative')}, когда будут выбирать главу`; } },
  // a surety: the giver answers before the village for a newcomer (o.to) for a year; the scenes of «мир» end it when the
  // newcomer shows what he is; with nothing against him by the term it is kept
  surety: { word: 'поручительство', group: 'deal', ready: true, cmd: false, inh: 'none', lapse: ['kept', 'за год за пришлым ничего худого не числится'],
    text: (S, o) => { const g = S._g.get(o.what.g); return `отвечать за ${nameCase(personOf(S, o.to) || { name: '?' }, 'accusative')} перед${g ? ` «${g.name}»` : ' деревней'} до ${dateTo(o.due, S.climate)}`; } },
  // a testament said before the family: what = { share } of what the children inherit goes first to o.to; kept at the
  // giver's death by the split of his store (60-step, testamentShares); taken back openly, it is broken
  testament: { word: 'завещание', group: 'testament', ready: true, cmd: false, inh: 'none',
    text: (S, o) => `оставить ${nameCase(personOf(S, o.to) || { name: '?' }, 'dative')} большую часть своего добра` },
  // «Старший на острове» (58-elder): what a chief promised another village out of his own; given and ended only by the scenes
  barn: { word: 'слово вождя', group: 'power', ready: true, cmd: false, inh: 'none',
    text: (S, o) => `прислать в «${(S._g.get(o.what.g) || {}).name || o.what.gn}» ${fmtM(o.what.v)} зерна до ${dateTo(o.due, S.climate)}` },
  ban: { word: 'запрет', group: 'ban', ready: false, step: 'обычаи' },
  // Ш3. A confidence belongs to the speaker, not to their heir.
  silence: { word: 'слово молчать', group: 'secret', ready: true, inh: 'none',
    text: (S, o) => 'хранить тайну до ' + dateTo(o.due, S.climate) }
};
const oathById = (S, id) => (S.oaths || []).find(o => o.id === id) || null;
const oathText = (S, o) => { const K = OATH_KINDS[o.k]; return K && K.text ? K.text(S, o) : (o.text || ''); };

/* --- giving a word: the one entry for every producer --- */
// spec: { k, by, to, what, due, wit, inh } — the checks of who may give what are the producer's
function oathGive(S, spec) {
  const K = OATH_KINDS[spec.k], a = S._a.get(spec.by), b = S._a.get(spec.to);
  if (!K || !K.ready || K.src || !a || !b) return null;
  if (spec.k === 'silence' && (b.age < 14 || !Number.isSafeInteger(spec.due) || spec.due <= S.tick ||
      canSeal(S, a.id, b.id, spec.what?.secret))) return null;
  const O = S.oaths || (S.oaths = []);
  S.oathId = (S.oathId || 0) + 1;
  const o = { id: S.oathId, k: spec.k, by: a.id, to: b.id, what: spec.what || {}, wit: (spec.wit || []).slice(), t: S.tick,
    due: spec.due == null ? null : spec.due, st: 'open', inh: spec.inh || K.inh || 'none' };
  if (o.k === 'silence') { o.inh = 'none'; o.wit = []; }
  if (o.k === 'vow' && S._g.has(o.what.g)) o.what.gn = S._g.get(o.what.g).name;
  O.push(o);
  bump(b, a, 0.05); // a word given is a hope given
  const g = a.group && S._g.get(a.group), W = o.wit.map(id => S._a.get(id)).filter(Boolean);
  o.ev = note(S, 'arc', `${a.name} ${fem(a, 'даёт', 'даёт')} слово ${nameCase(b, 'dative')}: ${oathText(S, o)}`, a.x, a.y, g ? g.hue : 0, {
    who: [a.id, b.id, ...o.wit], gs: g ? [g.id] : [],
    why: sent([W.length ? `при свидетелях: ${W.map(w => w.name).join(' и ')}` : 'с глазу на глаз: знают двое', `не сдержит — ${W.length ? 'обиду запомнят и свидетели' : 'обиду запомнят'}`]) }).id;
  if (o.k === 'grain' && !o.wit.length && !spec.public) {
    const e = eventById(S, o.ev);
    e.secret = 'confidence'; e.know = [a.id, b.id];
    grainConfidence(S, o, a, b);
  }
  bio(S, a, 'promise', `Даёт слово ${nameCase(b, 'dative')}: ${oathText(S, o)}`, o.ev);
  return o;
}
// the end of a word: kept, broken, void or freed
function oathEnd(S, o, st, why) {
  if (!o || o.st !== 'open') return;
  o.st = st; o.end = S.tick; o.why = why;
  const a = S._a.get(o.by), b = S._a.get(o.to), W = o.wit.map(id => S._a.get(id)).filter(Boolean);
  const g = a && a.group && S._g.get(a.group), at = a || b, hue = g ? g.hue : 0, what = oathText(S, o);
  if (st === 'kept') {
    o.endEv = log(S, 'aid', `${a.name} ${fem(a, 'держит', 'держит')} слово, данное ${b ? nameCase(b, 'dative') : '?'}: ${what}`, a.x, a.y, hue,
      { who: [a.id, ...(b ? [b.id] : []), ...o.wit], gs: g ? [g.id] : [], why: why, causes: [o.ev].filter(Boolean) }).id;
    if (b) bump(b, a, 0.15);
    for (const w of W) bump(w, a, 0.05);
    a.oathsKept = (a.oathsKept || 0) + 1;
    // a word kept before people is talked of as much as one broken; between two it is known to few, a silence kept to nobody
    if (o.k !== 'silence') a.rep = clamp((a.rep || 0) + (W.length || o.k === 'vow' ? 0.06 : 0.02), -1, 1);
    bio(S, a, 'promise', `Держит слово: ${what}`, o.endEv);
  } else if (st === 'broken' && a) {
    o.endEv = log(S, 'gov', `${a.name} ${fem(a, 'нарушает', 'нарушает')} слово, данное ${b ? nameCase(b, 'dative') : '?'}: ${what}`, a.x, a.y, hue,
      { who: [a.id, ...(b ? [b.id] : []), ...o.wit], gs: g ? [g.id] : [], why: sent([why, W.length ? `свидетели ${W.map(w => w.name).join(' и ')} помнят, что было обещано` : 'свидетелей не было: слово против слова']), causes: [o.ev, o.disclosure].filter(Boolean) }).id;
    if (b && S.hero && homeWord(a, b)) bump(b, a, -0.15); // one of his own house is hurt, not a rival
    else if (b) { bump(b, a, -0.25); bond(S, b, a, 'rival', `${fem(a, 'не сдержал', 'не сдержала')} слова: ${what}`, 0.45, false, o.endEv); }
    for (const w of W) bump(w, a, -0.12);
    a.rep = clamp((a.rep || 0) - 0.06, -1, 1);
    a.oathsBroken = (a.oathsBroken || 0) + 1;
    bio(S, a, 'promise', `Нарушает слово: ${what}`, o.endEv);
    if (b) bio(S, b, 'wronged', `${a.name} не ${fem(a, 'сдержал', 'сдержала')} данного слова`, o.endEv);
  } else if (at) {
    o.endEv = note(S, 'arc', `${a ? `Слово ${nameCase(a, 'genitive')}` : 'Слово'} теряет силу: ${what}`, at.x, at.y, hue,
      { who: [o.by, o.to].filter(id => S._a.has(id)), why, causes: [o.ev].filter(Boolean) }).id;
  }
  if (o.k === 'silence' || o.secretId) confidenceMotive(S, o, a, b);
  const St = S.stats.oaths || (S.stats.oaths = {}); St[st] = (St[st] || 0) + 1;
}

// a later term, agreed by the one the word is given to (a scene); the record keeps how many times it was put off
function oathDelay(S, o, days) {
  if (!o || o.st !== 'open' || o.due == null) return;
  o.due += days; o.late = (o.late || 0) + 1;
}
// part of the promised grain given now: the rest stays promised; all of it, and the word is kept
function oathPay(S, o, v) {
  const a = S._a.get(o.by), b = S._a.get(o.to);
  if (!a || !b || o.st !== 'open' || o.k !== 'grain') return 0;
  const give = Math.round(Math.max(0, Math.min(v, a.wealth, o.what.v)) * 10) / 10;
  if (give <= 0) return 0;
  a.wealth -= give; b.wealth += give; o.what.paid = Math.round(((o.what.paid || 0) + give) * 10) / 10; o.what.v = Math.round((o.what.v - give) * 10) / 10;
  if (o.what.v <= 0.05) { o.what.v = o.what.paid; oathEnd(S, o, 'kept', `${fmtM(o.what.paid)} зерна ${fem(a, 'отдал', 'отдала')} по частям`); }
  return give;
}

// a grain vow paid into the common store it was vowed to: kept
function oathVowPay(S, o) {
  const a = S._a.get(o.by), g = S._g.get(o.what.g), v = o.what.v;
  if (!a || !g || g.dead || o.st !== 'open' || o.k !== 'vow' || o.what.do !== 'grain' || a.wealth < v) return 0;
  a.wealth -= v; g.treasury += v;
  oathEnd(S, o, 'kept', `${fmtM(v)} зерна ${fem(a, 'внёс', 'внесла')} в общий амбар «${g.name}», как ${fem(a, 'обещал', 'обещала')} ${o.what.at === 'gather' ? 'на сходе' : 'на пиру'}`);
  return v;
}

/* --- the hero's commands (59-day-intents): give, keep, take back --- */
function oathCmd(S, o) {
  const a = S._a.get(o.by), b = S._a.get(o.to), K = OATH_KINDS[o.k];
  if (!a || !deciding(S, a)) return { ok: false, why: 'слово даёт сам герой' };
  if (!K) return { ok: false, why: 'такого слова нет' };
  if (K.src) return { ok: false, why: `${K.word} даётся своим путём` };
  if (!K.ready) return { ok: false, why: `${K.word} пока не даётся` };
  if (K.cmd === false) return { ok: false, why: `${K.word} дают при всех, за пиршественным столом` };
  if (!b || b === a) return { ok: false, why: 'слово даётся другому человеку' };
  if (b.age < 14) return { ok: false, why: 'слово дают взрослому' };
  const open = (S.oaths || []).filter(x => x.by === a.id && x.st === 'open').length;
  if (open >= OATH_MAX) return { ok: false, why: `у вас и так ${open} ${pl(open, 'слово', 'слова', 'слов')} в силе: больше не поверят` };
  const v = Math.round((o.v || 0) * 10) / 10, days = Math.round(o.days || 0);
  if (!(days >= OATH_DAYS[0] && days <= OATH_DAYS[1])) return { ok: false, why: 'срок — от недели до двух лет' };
  const g = a.group && S._g.get(a.group);
  if (o.k === 'silence') {
    if (o.open) return { ok: false, why: 'слово молчать дают наедине' };
    const why = canSeal(S, a.id, b.id, o.secret);
    if (why) return { ok: false, why };
    const x = oathGive(S, { k: o.k, by: a.id, to: b.id, what: { secret: o.secret }, due: S.tick + days });
    return x ? { ok: true, id: x.id, wit: 0 } : { ok: false, why: 'слово не дано' };
  }
  if (!(v >= OATH_GRAIN[0] && v <= OATH_GRAIN[1])) return { ok: false, why: `зерна — от ${fmtM(OATH_GRAIN[0])} до ${fmtM(OATH_GRAIN[1])}` };
  const wit = o.open && g && g.home ? witnessesFor(S, g, [a, b]) : [];
  const x = oathGive(S, { k: o.k, by: a.id, to: b.id, what: { v }, due: S.tick + days, wit, public: o.open });
  if (!x) return { ok: false, why: 'слово не дано' };
  return { ok: true, id: x.id, wit: wit.length };
}
function oathKeepCmd(S, o) {
  const a = S._a.get(o.by), x = oathById(S, o.id);
  if (!a || !deciding(S, a)) return { ok: false, why: 'слово держит сам герой' };
  if (!x || x.by !== a.id) return { ok: false, why: 'это не ваше слово' };
  if (x.st !== 'open') return { ok: false, why: `слово уже ${OATH_ST[x.st]}` };
  const b = S._a.get(x.to);
  if (!b) return { ok: false, why: 'отдавать некому' };
  if (o.to !== x.to) return { ok: false, why: `слово дано ${nameCase(b, 'dative')}` };
  if (x.k === 'grain') {
    const v = x.what.v;
    if (a.wealth < v) return { ok: false, why: `у вас ${fmtM(Math.max(0, a.wealth))}, а обещано ${fmtM(v)}` };
    a.wealth -= v; b.wealth += v;
    oathEnd(S, x, 'kept', `${fmtM(v)} зерна ${fem(a, 'отдал', 'отдала')} из рук в руки`);
    return { ok: true, v };
  }
  if (x.k === 'vow' && x.what.do === 'grain') {
    const v = x.what.v, g = S._g.get(x.what.g);
    if (!g || g.dead) return { ok: false, why: 'той деревни больше нет' };
    if (a.wealth < v) return { ok: false, why: `у вас ${fmtM(Math.max(0, a.wealth))}, а обещано ${fmtM(v)}` };
    return { ok: !!oathVowPay(S, x), v };
  }
  if (x.k === 'spring') return springKeep(S, x, a, b); // what was promised in winter (58-winter-camp)
  if (x.k === 'vow') return { ok: false, why: 'этот обет держат делом, а не зерном' };
  return { ok: false, why: 'такое слово держат иначе' };
}
// the hero takes his word back openly: it is broken, the same as letting the term run out
function oathOffCmd(S, o) {
  const a = S._a.get(o.by), x = oathById(S, o.id);
  if (!a || !deciding(S, a)) return { ok: false, why: 'от слова отказывается сам герой' };
  if (!x || x.by !== a.id) return { ok: false, why: 'это не ваше слово' };
  if (x.st !== 'open') return { ok: false, why: `слово уже ${OATH_ST[x.st]}` };
  oathEnd(S, x, 'broken', `${fem(a, 'отказался', 'отказалась')} от своего слова`);
  return { ok: true };
}

/* --- every day: the terms --- */
function oathsDay(S) {
  for (const o of S.oaths) {
    if (o.st !== 'open') continue;
    if (!S._a.has(o.by)) { if (!(S.hero && S.hero.id === o.by)) oathEnd(S, o, 'void', 'дал слово тот, кого уже нет'); continue; } // the dead hero's words wait for his heir (heroInherit)
    const K = OATH_KINDS[o.k], done = K.done && K.done(S, o);
    if (done) { oathEnd(S, o, 'kept', done); oathToHero(S, o); continue; }
    if (o.st !== 'open') continue; // it has ended by itself
    if (o.k === 'silence') {
      if (!S._a.has(o.to)) oathEnd(S, o, 'void', 'собеседника больше нет');
      else if (S.tick > o.due) oathEnd(S, o, 'kept', 'срок прошёл, тайну так и не выдали');
      continue;
    }
    if (S.hero && o.by === S.hero.id) {
      // his table is open (the winter, the evenings, the nine days): no question can reach him, so the term waits with him
      if (S.hero.decide && tableOn(S) && o.due != null && o.due - S.tick <= OATH_ASK) o.due = S.tick + OATH_ASK + 1;
      else oathAsk(S, o); // «Срок слова» (58-oaths-due): it is never broken in silence
    }
    if (o.due != null && S.tick > o.due) oathEnd(S, o, K.lapse ? K.lapse[0] : 'broken', K.lapse ? K.lapse[1] : `срок был до ${dateTo(o.due, S.climate)}, а слово не сдержано`);
    if (o.st !== 'open') oathToHero(S, o);
  }
}
// a neighbour's grain owed to the hero has come back on its day, or has not: he hears of it — a line, never a stop (49-life)
function oathToHero(S, o) {
  const H = S.hero, d = S._a.get(o.by); if (!H || !H.decide || o.to !== H.id || !d || o.k !== 'grain') return;
  const v = fmtM(o.what.v), ok = o.st === 'kept', w = ok ? `${d.name} ${fem(d, 'вернул', 'вернула')} вам ${v} зерна, как ${fem(d, 'обещал', 'обещала')}` : `Срок вышел, а ${d.name} не ${fem(d, 'вернул', 'вернула')} вам ${v} зерна`;
  heroLife(S, 'word', `${d.name} ${ok ? '' : 'не '}${fem(d, 'возвращает', 'возвращает')} зерно, которое ${fem(d, 'обещал', 'обещала')}`, { who: [d.id, H.id], gs: d.group ? [d.group] : [], x: d.x, y: d.y, why: o.wit.length ? 'слово было дано при людях' : 'слово было дано с глазу на глаз', you: w });
}
// a death (60-step): the giver's words pass to his heir or end; the words given to the dead pass to his heir or end
function oathHeir(S, a) {
  const g = a.group && S._g.get(a.group);
  return heirIn(S, a.id, g) || S.agents.filter(o => o !== a && o.age >= 16 && (o.mother === a.id || o.father === a.id)).sort((x, y) => y.age - x.age || x.id - y.id)[0] || null;
}
function oathPass(S, o, side, h) {
  const was = o[side];
  (o.was || (o.was = [])).push([side, was, S.tick]);
  o[side] = h.id;
}
function oathsOnDeath(S, a) {
  for (const o of S.oaths) {
    if (o.st !== 'open' || (o.by !== a.id && o.to !== a.id)) continue;
    if (o.k !== 'silence' && o.by === a.id && S.hero && S.hero.id === a.id) continue; // the player chooses the heir: heroInherit passes it
    const h = o.inh !== 'none' ? oathHeir(S, a) : null;
    const other = o.by === a.id ? o.to : o.by;
    if (h && h.id !== other) oathPass(S, o, o.by === a.id ? 'by' : 'to', h);
    else oathEnd(S, o, 'void', `${a.name} ${fem(a, 'умер', 'умерла')}, ${o.by === a.id ? 'и держать слово некому' : 'и принять обещанное некому'}`);
  }
}
// the heir the player goes on with takes up the dead hero's words that pass to an heir
function oathsHeroHeir(S, H0, H) {
  if (!S.oaths) return;
  for (const o of S.oaths) if (o.st === 'open' && o.by === H0.id && o.k !== 'testament') { // a testament is carried out by the split of the store
    if (o.inh !== 'none' && o.to !== H.id) oathPass(S, o, 'by', S._a.get(H.id));
    else oathEnd(S, o, 'void', o.to === H.id ? 'обещанное и так переходит к наследнику' : 'слово кончилось со смертью');
  }
}

/* --- views: one shape for every source --- */
const nameOf = (S, id) => { const p = S._a.get(id) || personOf(S, id); return p ? p.name : null; };
function oathView(S, o) {
  const K = OATH_KINDS[o.k];
  return { src: 'oath', id: o.id, k: o.k, kindWord: K.word, group: K.group, by: o.by, byName: nameOf(S, o.by), to: o.to, toName: nameOf(S, o.to),
    text: oathText(S, o), t: o.t, due: o.due, dueIn: o.due == null ? null : o.due - S.tick, st: o.st, stWord: OATH_ST[o.st],
    wit: o.wit.map(id => ({ id, name: nameOf(S, id) })), inh: o.inh, inhWord: OATH_INH[o.inh], was: (o.was || []).map(([side, id, t]) => ({ side, id, name: nameOf(S, id), t })),
    ...(o.k === 'spring' && { act: SPRING[o.what.w].act || '', tip: springTip(S, o) }),
    ...(o.k === 'silence' && { secret: o.what.secret }), why: o.why || '', ev: o.ev || null, endEv: o.endEv || null };
}
const DEAL_ST = { offer: 'open', open: 'open', paying: 'open', kept: 'kept', refused: 'void', void: 'void', lost: 'kept' };
function dealOathView(S, d, id) {
  const J = ryadHolder(S, d), A = ryadAsker(S, d), st = d.breach ? 'broken' : DEAL_ST[d.state] || 'open';
  const by = A && A.id === id ? A : J, to = by === A ? J : A;
  return { src: 'deal', id: d.id, k: 'deal', kindWord: `ряд: ${RYAD_WORD[d.kind] || d.kind}`, group: 'deal', by: by ? by.id : null, byName: by ? by.name : null, to: to ? to.id : null, toName: to ? to.name : null,
    text: ryadWhat(S, d), t: d.t, due: d.until || null, dueIn: d.until ? d.until - S.tick : null, st, stWord: OATH_ST[st],
    wit: (d.mir || []).map(w => ({ id: w, name: nameOf(S, w) })), inh: 'heir', inhWord: OATH_INH.heir, was: [], why: '', ev: d.ev || null, endEv: d.breach ? d.breach.ev || null : null };
}
// every word a person is bound by or holds: native words and his ряды; with all, the finished ones too
function oathsOf(S, id, all) {
  const out = [];
  for (const o of S.oaths || []) if ((o.by === id || o.to === id) && (all || o.st === 'open')) out.push(oathView(S, o));
  for (const d of S.deals || []) {
    if (!isRyad(d) || d.state === 'offer' || d.state === 'refused' || !dealParty(S, d, id)) continue;
    const v = dealOathView(S, d, id); if (all || v.st === 'open') out.push(v);
  }
  return out.sort((x, y) => (x.st === 'open' ? 0 : 1) - (y.st === 'open' ? 0 : 1) || (x.dueIn == null) - (y.dueIn == null) || (x.dueIn || 0) - (y.dueIn || 0) || y.t - x.t);
}
// the hero's words as the page shows them: given, owed to him, ended; with his promises and treaty
function heroOaths(S) {
  const H = S.hero; if (!H) return null;
  const a = S._a.get(H.id), list = oathsOf(S, H.id, true);
  for (const p of H.promises || []) {
    const g = S._g.get(p.g), K = PROMISES[p.k];
    list.push({ src: 'promise', id: `${p.g}:${p.k}`, k: 'power', kindWord: OATH_KINDS.power.word, group: 'power', by: H.id, byName: a ? a.name : null, to: null, toName: g ? `«${g.name}»` : null,
      text: K ? K.word : p.k, t: p.t, due: null, dueIn: null, st: p.st === 'given' ? 'open' : p.st, stWord: OATH_ST[p.st === 'given' ? 'open' : p.st] || '',
      wit: (p.backers || []).slice(0, 6).map(id => ({ id, name: nameOf(S, id) })), inh: 'none', inhWord: OATH_INH.none, was: [], why: p.why || '', ev: p.ev || null, endEv: null });
  }
  const U = H.union;
  if (U) {
    const gs = (U.gs || []).map(id => S._g.get(id)).filter(Boolean).map(g => `«${g.name}»`);
    list.push({ src: 'union', id: `u${U.home}`, k: 'union', kindWord: OATH_KINDS.union.word, group: 'power', by: H.id, byName: a ? a.name : null, to: null, toName: gs.join(', '),
      text: `стоять друг за друга: ${gs.join(', ')}`, t: U.since, due: null, dueIn: null, st: U.ended !== undefined ? 'void' : 'open', stWord: OATH_ST[U.ended !== undefined ? 'void' : 'open'],
      wit: [], inh: 'line', inhWord: OATH_INH.line, was: [], why: U.endWhy || '', ev: null, endEv: null });
  }
  const open = list.filter(x => x.st === 'open');
  const given = open.filter(x => x.by === H.id), owed = open.filter(x => x.to === H.id && x.by !== H.id);
  const done = list.filter(x => x.st !== 'open').sort((x, y) => y.t - x.t).slice(0, 12);
  const mine = (S.oaths || []).filter(o => o.by === H.id && o.st === 'open').length;
  return { given, owed, done, can: !!a && !H.dead && mine < OATH_MAX, max: OATH_MAX, open: mine,
    kinds: Object.entries(OATH_KINDS).filter(([, K]) => K.ready && !K.src && K.cmd !== false).map(([k, K]) => ({ k, word: K.word, ...(k === 'grain' && { grain: OATH_GRAIN.slice() }), days: OATH_DAYS.slice() })) };
}

/* --- Ш5 «мир»: the words that the world itself carries out --- */
// the split of a dead man's store among his children: by his testament, if he left one and its heir is among them
// (null: no testament, the split stays the custom's); the testament is kept by the split itself
function testamentShares(S, a, kids) {
  const o = S.oaths && S.oaths.find(x => x.k === 'testament' && x.st === 'open' && x.by === a.id);
  if (!o || !kids.some(k => k.id === o.to)) return null;
  const sh = clamp(o.what.share || 0.6, 0, 1), rest = (1 - sh) / kids.length, to = S._a.get(o.to);
  oathEnd(S, o, 'kept', `по завещанию ${to ? nameCase(to, 'dative') : 'наследнику'} отошла большая часть добра`);
  return k => k.id === o.to ? sh + rest : rest;
}
// the vote words for the gathering of village g: their candidates stand, and each giver and his yard vote for them
function voteWords(S, g) { return S.oaths ? S.oaths.filter(o => o.k === 'vote' && o.st === 'open' && o.what.g === g.id) : null; }
function voteBound(S, V, m, cands) {
  for (const o of V) {
    const by = S._a.get(o.by); if (!by) continue;
    if (m.id === by.id || m.spouse === by.id || ((m.mother === by.id || m.father === by.id) && m.age >= 16)) { const c = cands.find(x => x.id === o.to); if (c) return c; }
  }
  return null;
}
// after the gathering: the words were kept by the vote; the winner remembers who stood for him and who against
function votesDone(S, g, V, W, mem) {
  for (const o of V) {
    const by = S._a.get(o.by), c = S._a.get(o.to);
    if (!by || !mem.includes(by) || !c) { oathEnd(S, o, 'void', 'на сходе не было ни того, кто дал слово, ни того, кому'); continue; }
    if (W === c) { oathEnd(S, o, 'kept', `${fem(by, 'стоял', 'стояла')} за ${nameCase(c, 'accusative')} на сходе, и ${fem(c, 'его', 'её')} выбрали главой`); bond(S, c, by, 'debt', 'стоял за меня на сходе', 0.5); }
    else { oathEnd(S, o, 'kept', `${fem(by, 'стоял', 'стояла')} за ${nameCase(c, 'accusative')} на сходе, но выбрали ${nameCase(W, 'accusative')}`); bump(W, by, -0.06); bump(c, by, 0.06); }
  }
}
