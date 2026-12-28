/* ---------- «Лес помнит»: the forest keeps account of what the hero did in it ---------- */
// Played by hand (2026-12-25): of 144 years of heroes a big beast was met 89 times and 79 of them were the same card with
// the same two answers — a coin; hunters from the next village came every year as if nobody had met them before; the
// blizzard asked «wait or drop the load». The work was right, the forest had no memory. Now it has:
// - a beast that got away has been seen: it has a mark and a name the village gives it, it remembers a spear in its side,
//   it comes back to the hero's path, to the yards of the village when he passed by, to the cup at a feast (a vow to take
//   it, 58-scenes-feast) — and to his heir, for the forest does not ask who is the hero now;
// - hunters from another village come again by what they were told the first time: one who was let in calls him to his own
//   woods, one who was driven off cuts his snares, one whom nobody stopped builds a hut;
// - in a blizzard somebody calls.
// It is written as scenes (58-scenes-woods), opened by the season's work (58-season-cases, woodsWork) at the pace of its
// cases, so there are no more questions than before. Dice of drama only (58-scene): the world's S.rng is not touched.
// S.scenes.mem.woods = { n, b: the beast abroad | null, done: the last beast's end, marks: the last mark of each kind, men: { o, z, did, t } | null, menT, past: whom he last had to do with }
// b = { id, k: kind, m: mark, n: meetings, t: last touched, lt: when last, t0, g, by: whose beast it is, last: 'maul'|'mate'|'out'|'pass'|'yard', scar: {id, name}, hurt, yard }
const WOODS_BEAST = [ // by the season: what is met, the meat in it, the chance of one man
  { nom: 'медведь-шатун', plain: 'медведь', acc: 'медведя', meat: 5, p: 0.25, mark: 0 },
  { nom: 'кабан', plain: 'кабан', acc: 'кабана', meat: 3, p: 0.4, mark: 1 },
  { nom: 'кабан', plain: 'кабан', acc: 'кабана', meat: 3, p: 0.4, mark: 1 },
  { nom: 'лось', plain: 'лось', acc: 'лося', meat: 4, p: 0.35, mark: 2 }
];
// the mark by which it is known again, and what the village calls it: nominative, accusative = genitive, dative, instrumental
const WOODS_MARK = [
  [['одного уха у него нет', 'Одноухий', 'Одноухого', 'Одноухому', 'Одноухим'], ['загривок у него седой', 'Седой', 'Седого', 'Седому', 'Седым'], ['он припадает на переднюю лапу', 'Хромой', 'Хромого', 'Хромому', 'Хромым']],
  [['он рыжий, как лиса', 'Рыжий', 'Рыжего', 'Рыжему', 'Рыжим'], ['ухо у него рваное', 'Рваный', 'Рваного', 'Рваному', 'Рваным'], ['один клык у него обломан', 'Щербатый', 'Щербатого', 'Щербатому', 'Щербатым']],
  [['шкура у него почти белая', 'Белый', 'Белого', 'Белому', 'Белым'], ['один рог у него растёт вниз', 'Криворогий', 'Криворогого', 'Криворогому', 'Криворогим'], ['борода у него до колен', 'Бородатый', 'Бородатого', 'Бородатому', 'Бородатым']]
];
const WOODS_BACK = 60;         // days before the same beast is met again
const WOODS_YARD = [30, 420];  // days after the hero passed by: when it may come to the yards
const WOODS_LAST = 4;          // meetings after which a beast that got away again leaves for good
const WOODS_MEN = 150;         // days before the hunters of another village come again
const WOODS_MENS = 540;        // and before others come anew
const woodsMem = S => { const M = sceneState(S).mem; return M.woods || (M.woods = { n: 0, b: null, done: null, men: null }); };
const woodsPeek = S => (S.scenes && S.scenes.mem.woods) || null;
// a mark for a new beast: not the one the last of its kind had
function woodsNew(S, W, k) {
  const L = W.marks || (W.marks = {}), kind = WOODS_BEAST[k].mark, m = L[kind] === undefined ? Math.floor(dramaRoll(S, 'woods:mark') * 3) : (L[kind] + 1 + Math.floor(dramaRoll(S, 'woods:mark') * 2)) % 3;
  L[kind] = m; return m;
}
const woodsMark = b => WOODS_MARK[WOODS_BEAST[b.k].mark][b.m];
// the beast abroad near this village, if there is one
const woodsBeast = (S, g) => { const W = woodsPeek(S), b = W && W.b; return b && g && b.g === g.id ? b : null; };
const woodsAgo = d => (d < 45 ? 'недавно' : d < 330 ? `${Math.round(d / 30)} ${pl(Math.round(d / 30), 'месяц', 'месяца', 'месяцев')} назад` : d < 540 ? 'год назад' : `${Math.round(d / 360)} ${pl(Math.round(d / 360), 'год', 'года', 'лет')} назад`);
// whose beast it was, for one who inherited it
const woodsWhose = (S, a, b) => (b.by === a.id ? null : a.father === b.by ? { nom: 'ваш отец', acc: 'вашего отца', gen: 'вашего отца', f: 0 } : a.mother === b.by ? { nom: 'ваша мать', acc: 'вашу мать', gen: 'вашей матери', f: 1 } : (p => p && { nom: p.name, acc: nameCase(p, 'accusative'), gen: nameCase(p, 'genitive'), f: p.sex === 'f' ? 1 : 0 })(personOf(S, b.by)));
function woodsLast(S, a, b) {
  const w = woodsAgo(S.tick - (b.lt ?? b.t)), o = woodsWhose(S, a, b);
  if (b.last === 'maul') return o ? `это он ${w} ранил ${o.acc}` : `${w} он вас ранил`;
  if (b.last === 'mate') return b.scar && b.scar.id !== a.id ? `${w} он ранил ${b.scar.acc}: ${o ? `на него тогда ${o.f ? 'ходила' : 'ходил'} ${o.nom}` : 'вы ходили на него вдвоём'}` : `${w} он вас ранил`;
  if (b.last === 'out') return o ? `${w} он ушёл от ${o.gen}` : `${w} он от вас ушёл`;
  if (b.last === 'yard') return `${w} он приходил к самой деревне`;
  return `${w} вы видели его след и прошли мимо`;
}
// who would go into the forest with him: his own first, then a good hunter; the one the beast has wounded before anyone
function woodsMate(S, g, a, scar) {
  const F = g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.age >= 17 && m.age < 62 && m.id !== a.spouse && m.energy > 0.3 && !unfree(m) && !awayOf(S, m) && (bondW(m, a) >= 0) && (m.trust[a.id] || 0) > -0.15);
  const old = scar && F.find(m => m.id === scar.id); if (old) return old;
  const w = m => (m.trust[a.id] || 0) + m.skill * 0.6 + (bondW(m, a) > 0 ? 0.4 : 0) + (kin(m, a) ? 0.15 : 0);
  return F.sort((x, y) => w(y) - w(x) || x.id - y.id)[0] || null;
}
const woodsP = (a, k, more) => clamp(WOODS_BEAST[k].p + 0.4 * a.skill * a.energy + (more || 0), 0.1, 0.9);
const woodsWit = (S, g, a, skip) => mirWit(S, g, a, skip || []);
const woodsNear = (S, g, far) => neighbourVillage(S, g, far || 420);

/* --- the season's work opens these scenes (58-season-cases): the same pace as its other cases --- */
function woodsWork(S, a, g, key) {
  const Z = S.scenes, def = SCENES[key]; if (!def || (Z && Z.open.length) || a.visit) return false;
  if (chronOn(S) && taleYear(S) >= CHRON_TOP) return false; // a full year is not a queue
  if ((def.days || 9) <= 2 && (!paceMay(S, 'plain') || S.tick - (S.hero.stopW ?? -1e9) < STOP_GAP || wncEve(S))) return false; // time has just stopped for him
  if (def.cool && Z && Z.cool && S.tick - (Z.cool[key] ?? -1e9) < def.cool) return false;
  const c = def.from(S, a, g), sc = c && sceneOpen(S, def, c, a);
  if (sc) sc.work = 1; // his own work brought it: it does not take the place of the village's requests (58-chronicler)
  return !!sc;
}

// he has taken a big beast these days (here or in the tale of the beast at the fence): nobody says he hunts for himself alone
const WOODS_PROUD = 120;
function woodsProud(S, a) {
  const W = woodsPeek(S);
  return !!(W && W.done && W.done.how === 'kill' && W.done.by === a.id && S.tick - W.done.t < WOODS_PROUD) || !!(S.tales && S.tales.done.some(T => T.k === 'beast' && T.hid === a.id && ['slain', 'buried', 'cubs'].includes(T.end) && S.tick - T.endT < WOODS_PROUD));
}

/* --- the door: ['woods', mode, x] --- */
function woodsDo(S, sc, mode, x, y) {
  const a = S._a.get(S.hero.id), g = S._g.get(sc.g), c = sc.c, T = S.hero.task, W = woodsMem(S), hunt = T && T.k === 'hunt'; if (!a) return;
  const P = r => S._a.get(sceneId(S, sc, r)), say = t => { if (T) caseNote(T, t); };
  const seen = () => { const m = woodsMark(W.b); Object.assign(c, { mark: m[0], nick: m[1], nickA: m[2], nickD: m[3], nickI: m[4] }); };
  if (mode === 'kill') { // x: the hero's part of the hunters' meat
    if (y) c.pit = y; // a pit: part of the meat is lost
    const v = woodsMeat(c, x), m = x < 1 && P('mate'); a.wealth += v; if (hunt) T.got += v; if (m) m.wealth += v;
    if (g) addStock(g, 'food', woodsMeat(c, 0));
    a.rep = Math.min(1, (a.rep || 0) + (c.beast ? 0.07 : 0.04)); a.status += c.beast ? 2 : 1;
    const by = W.b && W.b.by !== a.id && personOf(S, W.b.by);
    bio(S, a, 'hunt', c.beast ? `Берёт ${c.nickA}: ${c.plain}, ${by ? `за которым ${by.sex === 'f' ? 'ходила' : 'ходил'} ещё ${by.name}` : `который уходил ${c.meet} ${pl(c.meet, 'раз', 'раза', 'раз')}`}` : `Берёт ${c.acc} — мяса хватит на всю зиму`);
    W.done = { id: c.bid || 0, how: 'kill', by: a.id, t: S.tick, ...(c.beast && { nick: c.nick }) };
    if (W.b && W.b.id === c.bid) W.b = null;
    say(`вы взяли ${c.beast ? c.nickA : c.acc}`);
  } else if (mode === 'miss' || mode === 'pass') { // x: who is hurt, 'hero' | 'mate' | ''
    if (!W.b || W.b.id !== c.bid) W.b = { id: ++W.n, k: c.k, m: woodsNew(S, W, c.k), n: 0, t0: S.tick, g: sc.g, by: a.id };
    const b = W.b, m = x === 'mate' && P('mate'); b.t = S.tick; b.n++;
    if (mode === 'pass') { if (!b.last || b.last === 'pass') { b.last = 'pass'; b.lt = S.tick; } say(`вы обошли стороной ${c.beast ? c.nickA : c.acc}`); return; }
    b.last = x === 'hero' ? 'maul' : m ? 'mate' : 'out'; b.lt = S.tick; b.seen = 1; seen();
    if (x === 'hero') { a.energy = Math.max(0.08, a.energy - 0.3); b.scar = { id: a.id, name: a.name, acc: nameCase(a, 'accusative') }; bio(S, a, 'hurt', `Ранен${fem(a, '', 'а')} на охоте: ${c.plain} ${c.beast ? `по кличке ${c.nick} ` : ''}ушёл`); }
    if (m) { m.energy = Math.max(0.08, m.energy - 0.3); b.scar = { id: m.id, name: m.name, acc: nameCase(m, 'accusative') }; bio(S, m, 'hurt', `Ранен${fem(m, '', 'а')} на охоте: ${fem(m, 'ходил', 'ходила')} на ${c.acc} вместе с ${nameCase(a, 'instrumental')}`); }
    if (!b.hurt && dramaRoll(S, `woods:hurt:${b.id}:${b.n}`) < 0.45) b.hurt = 1;
    c.wound = b.hurt && b.n > 0 ? 1 : 0; c.left = b.n >= WOODS_LAST ? 1 : 0;
    if (c.left) { W.done = { id: b.id, how: 'gone', t: S.tick, nick: c.nick }; W.b = null; }
    say(`${c.beast ? c.nick : c.nom} ушёл${x === 'hero' ? ', а вы ранены' : m ? `, ${m.name} ${fem(m, 'ранен', 'ранена')}` : ''}`);
  } else if (mode === 'yard') { if (W.b) { W.b.last = 'yard'; W.b.lt = W.b.t = S.tick; } }
  else if (mode === 'end') { const b = W.b; W.done = { id: b ? b.id : 0, how: x, by: a.id, t: S.tick, nick: c.nick }; W.b = null; } // 'peace' — let alone, 'gone' — driven off
  else if (mode === 'luck') { if (hunt) T.luck = (T.luck || 1) * x; }
  else if (mode === 'men') { const m = W.men; W.men = x ? { o: c.o, z: sc.cast.z, did: x, t: S.tick, by: a.id } : null; if (!x) W.past = { o: c.o, z: sc.cast.z, did: m ? m.did : '', t: S.tick }; W.menT = S.tick; }
  else if (mode === 'logs') S.hero.logs = (S.hero.logs || 0) + x;
  else if (mode === 'toll') { a.wealth += x; if (hunt) T.got += x; }
  else if (mode === 'lost') { const m = P('lost'); if (m) bump(m, a, x); } // the one who calls is not named on the card
  else if (mode === 'word') { const L = S._a.get(c.lo); if (L) bump(L, a, 0.25); }
  else if (mode === 'fame') a.status += x;
  else if (mode === 'saved') { // a life: an old quarrel does not outlive it
    const m = P(x); if (!m) return; const b = bondOf(m, a);
    if (b && BOND_W[b[0]] < 0) { delete m.bonds[a.id]; const q = bondOf(a, m); if (q && BOND_W[q[0]] < 0) delete a.bonds[m.id]; if ((m.trust[a.id] || 0) < 0) m.trust[a.id] = 0; bio(S, m, 'reconcile', `Мирится с ${nameCase(a, 'instrumental')}: ${fem(a, 'нашёл', 'нашла')} в метель`); c.mended = 1; }
    bump(m, a, 0.25); bond(S, m, a, 'debt', `${a.name} ${fem(a, 'нашёл', 'нашла')} меня в метель`, 0.6); bio(S, a, 'aid', `Находит в метель ${nameCase(m, 'accusative')}`);
  } else if (mode === 'heard') bio(S, a, 'wronged', 'Слышит крик в метель и идёт домой');
}
// the meat: part x of the hunters' six tenths, or with 0 what goes to the common store
const woodsMeat = (c, x) => Math.round(WOODS_BEAST[c.k].meat * (c.pit || 1) * (x ? 0.6 * x : 0.4) * 10) / 10;
// what a mode gives, in words, for the card (58-scenes-plain)
function woodsGives(S, sc, e, add) {
  const c = sc.c, m = e[1], x = e[2];
  if (m === 'kill') { const pit = c.pit; if (e[3]) c.pit = e[3]; add(`+${fmtM(woodsMeat(c, x))} мяса`, 'gain'); add(`в общий амбар +${fmtM(woodsMeat(c, 0))}`, 'gain'); c.pit = pit; if (c.beast) add('об этом будут рассказывать', 'good'); }
  else if (m === 'miss') { const p = x === 'mate' && S._a.get(sc.cast.mate); add(x === 'hero' ? 'вас ранят' : p ? `${p.name} будет ${fem(p, 'ранен', 'ранена')}` : 'зверь уйдёт', x ? 'bad' : ''); }
  else if (m === 'pass') add('зверь останется в лесу', '');
  else if (m === 'end') add(x === 'peace' ? 'зверь вас больше не тронет' : 'зверь уйдёт из этих мест', 'good');
  else if (m === 'word') { const L = S._a.get(c.lo); if (L) add(`${L.name} станет доверять вам больше`, 'good'); }
  else if (m === 'fame') add('к вашему слову будут прислушиваться', 'good');
  else if (m === 'lost') add(x > 0 ? 'вам будут благодарны' : 'этого вам не забудут', x > 0 ? 'good' : 'bad');
  else if (m === 'saved') add('спасёте человека', 'good');
  else if (m === 'heard') add('погибнет человек', 'bad');
  else if (m === 'luck') S.hero.task && S.hero.task.k === 'hunt' && add(x < 1 ? 'добычи станет меньше' : 'добычи станет больше', x < 1 ? 'bad' : 'good');
  else if (m === 'logs') add(`+${logsW(x)} брёвен`, 'gain');
  else if (m === 'toll') add(`+${fmtM(x)} мяса`, 'gain');
}
// the vow of a feast: «взять Рыжего» (58-oaths, vow do: 'beast'): kept by the beast's end at his hand, void when it is gone by itself
function woodsVow(S, o) {
  const W = woodsPeek(S), a = S._a.get(o.by); if (!W || !a) return '';
  if (W.b && W.b.id === o.what.b) return '';
  if (W.done && W.done.id === o.what.b && W.done.how === 'kill' && W.done.by === a.id) return `${fem(a, 'взял', 'взяла')} ${o.what.nick}`;
  oathEnd(S, o, 'void', 'зверь ушёл из этих мест, и взять его уже нельзя'); return '';
}
const woodsVowed = (S, a, b) => (b ? (S.oaths || []).find(o => o.k === 'vow' && o.by === a.id && o.st === 'open' && o.what.do === 'beast' && o.what.b === b.id) : null) || null;
