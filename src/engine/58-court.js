/* ---------- КМ9.5 «Приговор становится обычаем»: disputes over a field edge, trampled crops, a debt and the house queue ----------
   Every chief judges them (the hero too, by a question). A ruling goes into g.cases like the old ones (55-customs.js);
   repeated, it becomes the village's custom, and the custom then decides later disputes. Under a custom fewer people sue
   (they know how it ends), and the loser blames the custom, not the judge. When the chief himself is a party, the custom
   he once declared may go against him: he keeps it and loses, or breaks it — the village sees it, and a custom broken
   twice is forgotten. S.noCourtCustom (an experiment flag): rulings never turn into customs of these kinds.
   Each dispute has two sides: side A wins by the first outcome, side B by the second. */
const COURT_KINDS = {
  mezha: { a: 'old', b: 'plough', word: 'о меже', cost: 2, labels: { old: 'межа по старому следу: полоса тому, чей род пахал её раньше', plough: 'полоса тому, кто её поднял и пашет' },
    win: { old: 'по старому следу', plough: 'кто пашет, тому и полоса' } },
  potrava: { a: 'herder', b: 'fence', word: 'о потраве', cost: 2.5, labels: { herder: 'за потраву платит хозяин скота', fence: 'не огородил поле — сам виноват' },
    win: { herder: 'платит хозяин скота', fence: 'не огородил — сам виноват' } },
  dolg: { a: 'repay', b: 'wait', word: 'о долге', cost: 0, labels: { repay: 'долг отдают в срок, хоть последним', wait: 'в нужду долг ждёт до урожая' },
    win: { repay: 'долг отдают в срок', wait: 'в нужду долг ждёт' } },
  ochered: { a: 'first', b: 'need', word: 'об очереди на избу', cost: 0, labels: { first: 'избу ставят по очереди: кто раньше ждёт, тот и первый', need: 'избу первым ставят тому, кому нужнее: больше ртов или нет крыши' },
    win: { first: 'кто раньше ждёт', need: 'кому нужнее' } }
};
for (const k in COURT_KINDS) CASE_LABEL[k] = COURT_KINDS[k].labels; // the old customs code words these customs too
const DISPUTE_P = { mezha: 0.08, potrava: 0.1, dolg: 0.06, ochered: 0.06 }; // a month, when the dispute can arise at all
const COURT_SKIP = 0.5; // under a custom the would-be loser does not sue this often
const COURT_RES = { lose: 0.12, custom: 0.04, self: 0.2 }; // what a loser holds against the judge, under a custom, against a judge who judged himself

const courtCustom = (S, g, kind) => (S.noCourtCustom ? null : (g.customs || {})[kind] || null);
const courtAdults = (S, g) => g.members.map(id => S._a.get(id)).filter(m => m && m.age >= 18 && !m.unfree);
const courtMouths = (S, g, m) => g.members.reduce((n, id) => { const o = S._a.get(id); return n + (o && (o.id === m.id || o.spouse === m.id || ((o.father === m.id || o.mother === m.id) && o.age < 16)) ? 1 : 0); }, 0);

// who might quarrel, and over what: [A, B] (A wins by the first outcome) or null
function courtSides(S, g, kind) {
  const ad = courtAdults(S, g); if (ad.length < 4) return null;
  const pick = arr => arr.length ? arr[Math.floor(rnd(S) * arr.length)] : null;
  if (kind === 'mezha') { // two holders of fields: the older line against the one who works the strip
    // private fields have owners; on common land the strips are shared out by yards each spring, and the yards quarrel
    let own = [...new Set(g.fields.map(f => f.owner).filter(Boolean))].map(id => S._a.get(id)).filter(m => m && m.group === g.id && m.age >= 18);
    if (own.length < 2 && g.fields.length >= 2) own = [...familiesOf(S, g).keys()].map(id => S._a.get(id)).filter(m => m && m.age >= 18);
    if (own.length < 2) return null;
    const p = pick(own), q = pick(own.filter(o => o !== p && o.spouse !== p.id)); if (!q) return null;
    return p.age >= q.age ? [p, q] : [q, p];
  }
  if (kind === 'potrava') { // cattle in someone's crop: the farmer against the herder; only while the crop stands
    const se = seasonOf(S.tick, S.climate); if ((se !== 1 && se !== 2) || !g.fields.length) return null;
    const herd = ad.filter(m => herdOf(m) >= 0.5), farm = ad.filter(m => herdOf(m) < 0.2 && (m.job === 'farm' || m.job === 'hay' || g.fields.some(f => f.owner === m.id)));
    const h = pick(herd), f = pick(farm.filter(o => o.spouse !== (h && h.id))); return h && f ? [f, h] : null;
  }
  if (kind === 'dolg') { // a creditor wants his grain from a debtor who has little: a debt in coin, or grain lent in a lean winter
    const d = pick(ad.filter(m => m.debt > 2 && m.cred && m.wealth < m.debt)); const cr = d && S._a.get(d.cred);
    if (d && cr && cr.group === g.id) return [cr, d];
    const poor = ad.filter(m => m.wealth < 2 && !m.debt), rich = ad.filter(m => m.wealth > 7);
    const p = pick(poor), r = pick(rich.filter(o => p && o !== p && o.spouse !== p.id && o.father !== p.id && o.mother !== p.id && p.father !== o.id && p.mother !== o.id));
    if (!p || !r) return null;
    p.lent = { by: r.id, grain: Math.round(Math.min(4, 2 + r.wealth * 0.05) * 10) / 10 }; // what the dispute is about: taken in the winter, due at the harvest
    return [r, p];
  }
  if (kind === 'ochered') { // two families wait for a house: the one that waits longer against the one that needs it more
    if (g.wantH === undefined || livingHouses(g).length >= g.wantH) return null;
    // need: mouths to feed (a child on the way counts half), and more if the family has no roof at all (a lean-to) rather than a corner with kin
    const fam = [...familiesOf(S, g).entries()].filter(([k, ms]) => ms.length > 1 && !ms.some(m => m.house && !m.lodger));
    const need = new Map(fam.map(([k, ms]) => [k, courtMouths(S, g, S._a.get(k)) + (ms.every(m => !m.house) ? 1.5 : 0) + (ms.some(m => m.preg) ? 0.5 : 0)]));
    const heads = fam.map(([k]) => S._a.get(k)).filter(m => m && m.age >= 18);
    if (heads.length < 2) return null;
    const p = pick(heads), q = pick(heads.filter(o => o !== p)); if (!q) return null;
    const mp = need.get(p.id), mq = need.get(q.id); if (mp === mq) return null;
    const [big, small] = mp > mq ? [p, q] : [q, p];
    return small.age > big.age ? [small, big] : null; // the one who waits longer is the older head; else nothing to argue
  }
  return null;
}
// how a judge leans without a custom: the chance of the first outcome
function courtLean(S, g, kind, J, A, B) {
  const norm = g.norm !== undefined ? g.norm : 0.5, coop = J ? J.coop : 0.5, veche = g.gov === 'assembly';
  if (J && !veche) { if (kin(J, A) && !kin(J, B)) return 0.8; if (kin(J, B) && !kin(J, A)) return 0.2; } // свой своему
  if (kind === 'mezha') return veche ? 0.45 : 0.25 + 0.5 * norm;
  if (kind === 'potrava') return veche ? 0.6 : herdOf(J) >= 2 ? 0.3 : 0.6;
  if (kind === 'dolg') return veche ? 0.35 : clamp(0.3 + 0.4 * norm - 0.3 * (coop - 0.5) + (J && J.wealth > 16 ? 0.15 : 0), 0.1, 0.9);
  return veche ? 0.4 : clamp(0.5 + 0.3 * (norm - 0.5) - 0.3 * (coop - 0.5), 0.15, 0.85);
}

function disputesMonth(S) {
  for (const g of S.groups) {
    if (!g.home || g.dead || g.members.length < 5) continue;
    for (const kind in COURT_KINDS) {
      if (rnd(S) > DISPUTE_P[kind] * (kind === 'dolg' && S.season === 0 ? 1.5 : 1)) continue;
      const sides = g.thin ? null : courtSides(S, g, kind); if (!sides) continue; // 58-hungry: nobody goes to law over a boundary in the hungry winter
      courtCase(S, g, kind, sides[0], sides[1]);
    }
  }
}
function courtCase(S, g, kind, A, B) {
  const K = COURT_KINDS[kind], St = S.stats.court || (S.stats.court = {}), cu = courtCustom(S, g, kind);
  const L = S._a.get(g.leader), party = L && (L === A || L === B) ? L : null, veche = g.gov === 'assembly';
  if (cu) { const loser = cu === K.a ? B : A; if (loser !== party && rnd(S) < COURT_SKIP) { St.skipped = (St.skipped || 0) + 1; delete B.lent; return; } }
  // a man does not lightly take the chief to law; a custom on his side gives him the heart to
  if (party && !veche && rnd(S) > (cu && cu !== (party === A ? K.a : K.b) ? 0.8 : 0.3)) { St.feared = (St.feared || 0) + 1; delete B.lent; return; }
  // the hero as chief judges by a question
  if (S.hero && L && L.id === S.hero.id && !veche && deciding(S, L)) { if (!askOpen(S, 'court')) return courtHero(S, L, g, kind, A, B, cu); }
  let out;
  if (party && !veche) out = cu ? (cu === (party === A ? K.a : K.b) || rnd(S) < keepOwn(S, g, L, kind) ? cu : (party === A ? K.a : K.b)) : rnd(S) < 0.8 ? (party === A ? K.a : K.b) : (party === A ? K.b : K.a);
  else if (cu && rnd(S) < (veche ? 0.9 : 0.85)) out = cu;
  else out = rnd(S) < courtLean(S, g, kind, veche ? null : L, A, B) ? K.a : K.b;
  return courtRule(S, g, kind, A, B, out, veche ? null : L);
}
// how likely a chief who is a party keeps a custom that goes against him: rule-bound villages, his own word, the old
function keepOwn(S, g, L, kind) {
  const own = ((g.customBy || {})[kind] === L.id), norm = g.norm !== undefined ? g.norm : 0.5;
  return clamp(0.15 + 0.5 * norm + (own ? 0.2 : 0) + 0.4 * elders(S, g) - 0.2 * (L.ambition - 0.5), 0.05, 0.9);
}
// apply a ruling: who wins, what passes between them, who holds a grudge; the ruling may become a custom
function courtRule(S, g, kind, A, B, out, J, hero) {
  const K = COURT_KINDS[kind], St = S.stats.court || (S.stats.court = {}), cu = courtCustom(S, g, kind), L = S._a.get(g.leader);
  const [w, l] = out === K.a ? [A, B] : [B, A], party = L && (L === A || L === B) ? L : null, byCustom = !!cu && cu === out;
  const selfJ = !!J && party === J, broke = !!cu && cu !== out && selfJ && party === w; // only the judge who is a party breaks a custom
  St.n = (St.n || 0) + 1; if (party) St.party = (St.party || 0) + 1; St[kind] = (St[kind] || 0) + 1; if (byCustom) St.byCustom = (St.byCustom || 0) + 1;
  // what changes hands
  let what = '';
  if (kind === 'mezha' || (kind === 'potrava' && out === 'herder')) { const x = Math.min(K.cost, Math.max(0, l.wealth)); l.wealth -= x; w.wealth += x; what = x >= 0.5 ? `${l.name} отдаёт ${qty(x, 'food')}` : ''; }
  else if (kind === 'dolg' && out === 'repay') {
    const coin = B.debt > 0 && B.cred === A.id, due = coin ? B.debt : (B.lent && B.lent.grain) || 2;
    const x = Math.min(due, Math.max(0, B.wealth - 0.5), 4); B.wealth -= x; A.wealth += x;
    if (coin) { B.debt -= x; if (B.debt < 0.5) { B.debt = 0; B.cred = null; B.bond = false; } }
    what = x >= 0.5 ? `${B.name} отдаёт ${qty(x, 'food')} сейчас` : `${B.name} отдаёт последнее`;
  } else if (kind === 'dolg') what = `${A.name} ждёт до урожая`;
  if (kind === 'dolg') delete B.lent;
  else if (kind === 'ochered') { g.queueFirst = w.id; g.queueT = S.tick; what = `следующая свободная изба — ${nameCase(w, 'dative')}`; }
  // the grudge: against the judge unless the custom decided it
  l.res = clamp(l.res + (selfJ && !byCustom ? COURT_RES.self : byCustom ? COURT_RES.custom : COURT_RES.lose), 0, 1);
  if (J && J !== l && !byCustom) St.blame = (St.blame || 0) + 1;
  if (J && J !== l && !byCustom) { bump(l, J, selfJ ? -0.15 : -0.08); if (J !== w) bump(w, J, 0.05); }
  const judgeW = J ? (hero ? 'вы' : `вождь ${J.name}`) : courtVeche(g) ? `вече «${g.name}»` : 'старейшины';
  const how = byCustom ? `по обычаю «${K.labels[out]}»` : K.win[out];
  const forW = J && J === w ? (hero ? 'в свою пользу' : 'в свою пользу') : `в пользу ${nameCase(w, 'genitive')}`;
  const text = `Спор ${K.word} в «${g.name}»: ${A.name} и ${B.name}. ${ucFirst(judgeW)} ${hero ? 'решаете' : 'решает'} ${forW} — ${how}`;
  const why = [what, byCustom ? `${l.name} спорить не стал${fem(l, '', 'а')}: так здесь заведено` : `${l.name} ${fem(l, 'недоволен', 'недовольна')} ${J && J !== l ? (hero ? 'вами' : nameCase(J, 'instrumental')) : 'решением'}`];
  // the chief under his own custom: he keeps it and loses, or breaks it
  let under = false, own = false;
  if (party && cu) {
    own = (g.customBy || {})[kind] === party.id;
    if (party === l && byCustom) { under = true; St.judgeUnder = (St.judgeUnder || 0) + 1; if (own) St.judgeUnderOwn = (St.judgeUnderOwn || 0) + 1; why.push(`${party.name} сам${fem(party, '', 'а')} — сторона в споре, и обычай против ${fem(party, 'него', 'неё')}${own ? `: ${fem(party, 'он', 'она')} же его и ${fem(party, 'объявил', 'объявила')}` : ''}; ${fem(party, 'держит', 'держит')} слово и проигрывает`); for (const m of courtAdults(S, g)) if (m !== party && rnd(S) < 0.5) bump(m, party, 0.03); }
    if (broke && party === w) { St.judgeBroke = (St.judgeBroke || 0) + 1; why.push(`по обычаю «${K.labels[cu]}» выигрывал${fem(l, '', 'а')} бы ${l.name}, но ${party.name} — сам${fem(party, '', 'а')} сторона и ломает обычай${own ? `, который сам${fem(party, '', 'а')} ${fem(party, 'объявил', 'объявила')}` : ''}`); for (const m of courtAdults(S, g)) if (m !== party) { bump(m, party, -0.04); m.res = clamp(m.res + 0.02, 0, 1); } }
  } else if (selfJ) { St.judgeSelf = (St.judgeSelf || 0) + 1; why.push(`${J.name} сам${fem(J, '', 'а')} — сторона в споре и ${party === w ? 'судит в свою пользу' : 'уступает'}`); }
  const ev = log(S, 'case', text, (g.home || w).x, (g.home || w).y, g.hue, { why: sent(why.filter(Boolean)), who: [w.id, l.id].concat(J && J !== w && J !== l ? [J.id] : []), gs: [g.id], court: kind, out, lose: l.id, under: under || undefined, own: own || undefined, broke: broke || undefined });
  if (!byCustom && (l !== J)) bond(S, l, w, 'rival', `${fem(w, 'выиграл', 'выиграла')} у меня спор ${K.word}`, 0.3, false, ev.id);
  // the lives: a ruling by custom is routine; one ruling in eight years is enough for a line, else the Fates read as a docket
  if (under) courtBio(S, l, 'courtUnder', `Проигрывает спор ${K.word} по обычаю${own ? ', который ' + fem(l, 'сам объявил', 'сама объявила') : ' своей деревни'}: судья держит слово и против себя`, ev.id);
  else if (broke) courtBio(S, w, 'courtBroke', `Ломает обычай «${K.labels[cu]}» себе в пользу в споре с ${nameCase(l, 'instrumental')}`, ev.id);
  else if (!byCustom) { courtBio(S, w, 'dispute', `Выигрывает спор ${K.word} с ${nameCase(l, 'instrumental')}`, ev.id); courtBio(S, l, 'dispute', `Проигрывает спор ${K.word} с ${nameCase(w, 'instrumental')}`, ev.id); }
  if (broke) customBroken(S, g, kind, party, ev.id);
  if (!S.noCourtCustom && !broke) ruling(S, g, kind, out, ev.id);
  return ev;
}
const courtVeche = g => g.gov === 'assembly';
function courtBio(S, m, k, text, ev) { if ((m.bio || []).some(b => b[1] === k && S.tick - b[0] < 360 * 8)) return; bio(S, m, k, text, ev); }
// a custom broken by the chief himself; twice — and it is forgotten
function customBroken(S, g, kind, L, evId) {
  g.customBreak = g.customBreak || {}; g.customBreak[kind] = (g.customBreak[kind] || 0) + 1;
  if (g.customBreak[kind] < 2) return;
  const old = g.customs[kind]; delete g.customs[kind]; delete g.customBreak[kind]; if (g.customBy) delete g.customBy[kind];
  g.cases = (g.cases || []).filter(c => c[0] !== kind);
  S.stats.court.forgotten = (S.stats.court.forgotten || 0) + 1;
  log(S, 'custom', `В «${g.name}» забыт обычай «${COURT_KINDS[kind].labels[old]}»: вождь ${L.name} дважды ${fem(L, 'нарушил', 'нарушила')} его себе в пользу`, g.home.x, g.home.y, g.hue, { why: sent(['что нарушает сам судья, того другие не держат', 'теперь снова решают, как скажет судья']), who: [L.id], gs: [g.id], causes: [evId] });
}

/* ----- the hero as chief: «как рассудить?» ----- */
// Played by hand (2026-12-25): three times in one year the same two came with the same strip, and the third time the custom
// he had made himself had long said who was right. So now: what the hero's own custom settles, and nobody dear or hostile to
// him stands in it, is settled by it, in his name; two who come again are met as such — it is said who won then, and
// there is a third way out, to end it for good (S.hero.courts: [A, B, kind, tick, winner, peace]).
const COURT_AGAIN = 720, COURT_PEACE = 1800, COURT_TIES = new Set(['friend', 'sworn', 'love', 'debt', 'rival', 'enemy', 'mentor', 'pupil']);
const COURT_MEND = {
  mezha: ['Вкопать при всех межевой камень посередине', 'Полосу поделят поровну. Каждый решит, что ему досталось меньше, но спорить с камнем трудно.', 'Камень вкапывают втроём. {A} и {B} меряют шагами каждый свою половину, и у обоих выходит меньше. Но больше с этим к вам не придут'],
  potrava: ['Пусть вдвоём поставят изгородь', 'Платить никто не будет, работать будут оба. Больше с этим не придут.', '{A} держит колья, {B} забивает. К вечеру изгородь стоит, кривая, но общая. Козы смотрят на неё с уважением'],
  dolg: ['Отдать долг за {Bg}: {v}', 'Зерно ваше, зато счёт между ними закрыт.', '{A} пересчитывает зерно и кивает. {B} стоит рядом и не знает, кому теперь говорить спасибо']
};
const courtMended = S => { const St = S.stats.court || (S.stats.court = {}); St.mended = (St.mended || 0) + 1; };
// for the checks: these two come to the hero with this dispute today
const courtStage = (S, kind, idA, idB) => { const a = S._a.get(S.hero.id), g = S._g.get(a.group), A = S._a.get(idA), B = S._a.get(idB); if (kind === 'dolg') B.lent = { by: A.id, grain: 2.5 }; return courtHero(S, a, g, kind, A, B, courtCustom(S, g, kind)); };
const courtPair = (S, kind, A, B) => (S.hero.courts || []).filter(c => c[2] === kind && (c[0] === A.id && c[1] === B.id || c[0] === B.id && c[1] === A.id)).pop();
function courtHero(S, a, g, kind, A, B, cu) {
  const St = S.stats.court || (S.stats.court = {}), old = courtPair(S, kind, A, B);
  if (old && old[5] && S.tick - old[3] < COURT_PEACE) { St.skipped = (St.skipped || 0) + 1; delete B.lent; return; } // he has ended it for good
  const again = old && S.tick - old[3] < COURT_AGAIN ? old : null, close = m => m === a || m.id === a.spouse || kin(m, a) || m.patron === a.id || [bondOf(m, a), bondOf(a, m)].some(b => b && COURT_TIES.has(b[0]));
  if (cu && (g.customBy || {})[kind] === a.id && !again && !close(A) && !close(B)) { St.byWord = (St.byWord || 0) + 1; return courtRule(S, g, kind, A, B, cu, a, true); }
  return askCourt(S, a, g, kind, A, B, cu, again);
}
function courtMark(S, kind, A, B, w, peace) { const l = S.hero.courts || (S.hero.courts = []); l.push([A.id, B.id, kind, S.tick, w ? w.id : 0, peace ? 1 : 0]); if (l.length > 24) l.shift(); }
function askCourt(S, a, g, kind, A, B, cu, again) {
  const K = COURT_KINDS[kind], party = a === A || a === B, lean = courtLean(S, g, kind, a, A, B);
  const def = cu || (lean >= 0.5 ? K.a : K.b);
  const side = (m, o) => m === a ? 'в свою пользу' : `в пользу ${nameCase(m, 'genitive')}`;
  const tie = m => m === a ? '' : homeWord(a, m) ? ` ${m.name} — ${homeWord(a, m)}.` : kin(a, m) ? ` ${m.name} вам родня.` : (m.trust[a.id] || 0) > 0.3 ? ` ${m.name} вам верит.` : (m.trust[a.id] || 0) < -0.2 ? ` ${m.name} вас недолюбливает.` : '';
  const gives = m => m === a ? 'Вы отдадите' : `${m.name} отдаст`, to = m => m === a ? 'вам' : nameCase(m, 'dative'); // he may be a side himself: then it is said to him
  const cost = o => { const w = o === K.a ? A : B, l = o === K.a ? B : A; return kind === 'mezha' || (kind === 'potrava' && o === 'herder') ? `${gives(l)} ${to(w)} ${qty(K.cost, 'food')}, если у ${l === a ? 'вас' : fem(l, 'него', 'неё')} есть.` : kind === 'dolg' ? (o === 'repay' ? `${gives(B)} ${to(A)} что есть, до 4 мер.` : A === a ? 'Вы подождёте до урожая.' : `${A.name} подождёт до урожая.`) : kind === 'potrava' ? `${l === a ? 'Вы не получите' : `${l.name} не получит`} ничего и ${l === a ? 'сами будете' : fem(l, 'сам будет', 'сама будет')} ставить изгородь.` : `Следующая свободная изба — ${w === a ? 'ваша' : nameCase(w, 'dative')}.`; };
  const cw = o => cu ? (cu === o ? ' Так велит обычай.' : ` Против обычая: ${party ? 'деревня увидит, что вы ломаете его себе в пользу; нарушенный дважды обычай забудут' : 'проигравший обидится на вас, а не на обычай'}.`) : '';
  const opt = o => { const w = o === K.a ? A : B; return [o === K.a ? 'a' : 'b', `${ucFirst(side(w))}: ${K.win[o]}`, `${cost(o)}${tie(w)}${cw(o)}`]; };
  const M = again && a !== A && a !== B && COURT_MEND[kind], due = Math.min(3, B.lent && B.lent.grain || 3), won = again && again[4] && personOf(S, again[4]), ago = again ? S.tick - again[3] : 0, mend = M && (kind !== 'dolg' || a.wealth >= due + 1);
  ask(S, 'court', {
    g2: g.id, kind, A: A.id, B: B.id, cu, def: def === K.a ? 'a' : 'b',
    title: party ? `Спор ${K.word}: вы и ${(a === A ? B : A).name}` : again ? `Опять ${A.name} и ${B.name}, и опять спор ${K.word}` : `Спор ${K.word}: ${A.name} и ${B.name}`,
    why: [party ? 'вы сами — сторона в споре, а судить больше некому' : won ? `${ago < 60 ? 'недавно' : ago < 330 ? `${Math.round(ago / 30)} ${pl(Math.round(ago / 30), 'месяц', 'месяца', 'месяцев')} назад` : 'в прошлый раз'} вы решили ${won.id === a.id ? 'в свою пользу' : `в пользу ${nameCase(won, 'genitive')}`}, и это не помогло` : 'спорщики пришли к вам на суд',
      cu ? `в «${g.name}» обычай: ${K.labels[cu]}${(g.customBy || {})[kind] === a.id ? ' — его объявили вы' : ''}` : `обычая нет: как решите, так и запомнят; решат так ещё раз — станет обычаем`],
    ...(mend && kind === 'dolg' ? { due } : {}), opts: [opt(K.a), opt(K.b), ...(mend ? [['c', courtSay(M[0], A, B, due), M[1]]] : [])]
  });
}
const courtSay = (t, A, B, v) => t.replace('{A}', A.name).replace('{B}', B.name).replace('{Bg}', nameCase(B, 'accusative')).replace('{v}', fmtM(v));
function courtResolve(S, a, x, opt, late, said) {
  const g = S._g.get(x.g2), A = S._a.get(x.A), B = S._a.get(x.B), K = COURT_KINDS[x.kind];
  if (!g || !A || !B || A.group !== g.id || B.group !== g.id) return said('Спор кончился сам: одного из спорщиков уже нет в деревне', false);
  if (g.leader !== a.id) return said('Судить уже не вам', false);
  if (opt === 'c' && COURT_MEND[x.kind]) { // neither has won, and it is over
    if (x.due) { const v = Math.min(x.due, a.wealth); a.wealth -= v; A.wealth += v; bond(S, B, a, 'debt', `${fem(a, 'отдал', 'отдала')} за меня долг`, 0.6); }
    const t = courtSay(COURT_MEND[x.kind][2], A, B, x.due || 0); delete B.lent; courtMark(S, x.kind, A, B, null, true); courtMended(S);
    log(S, 'case', `Спор ${K.word} в «${g.name}»: ${A.name} и ${B.name}. ${a.name} ${fem(a, 'мирит', 'мирит')} их, и никто не выиграл`, g.home.x, g.home.y, g.hue, { why: 'приговор в прошлый раз не помог', who: [A.id, B.id, a.id], gs: [g.id], court: x.kind });
    for (const [p, q] of [[A, B], [B, A]]) { const b = bondOf(p, q); if (b && b[0] === 'rival') delete p.bonds[q.id]; bump(p, q, 0.05); }
    return said(t);
  }
  const out = opt === 'b' ? K.b : K.a, cu = courtCustom(S, g, x.kind);
  if (cu && cu !== out) S.hero.brokeCustom = { t: S.tick, g: g.id, what: K.labels ? K.labels[cu] || x.kind : x.kind }; // КМ10.3: a promise to judge by custom
  courtRule(S, g, x.kind, A, B, out, a, true); courtMark(S, x.kind, A, B, out === K.a ? A : B);
  return said(`${late ? 'Решили без вас, как велят старшие: ' : 'Вы рассудили: '}${(out === K.a ? A : B) === a ? 'правда ваша' : (out === K.a ? A : B).name} — ${K.win[out]}`);
}

// КМ9.5: what the chief's tab shows — the village's customs, who declared them, and how often they were broken
function courtCustoms(S, g) {
  const out = [];
  for (const k in g.customs || {}) {
    const lab = (CASE_LABEL[k] || {})[g.customs[k]]; if (!lab) continue;
    const by = (g.customBy || {})[k] && S._a.get(g.customBy[k]);
    out.push({ kind: k, label: lab, by: by ? by.name : null, byYou: !!(S.hero && by && by.id === S.hero.id), broke: (g.customBreak || {})[k] || 0, court: !!COURT_KINDS[k] });
  }
  return out;
}
