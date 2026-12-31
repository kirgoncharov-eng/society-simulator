/* ---------- Память тем: случай не повторяется, а продолжается (Q5, docs/playtest/midgame-diag.md) ---------- */
// Measured on five islands for twenty years: four cases of a season out of five were about what had been asked before —
// the same barrel of honey, the same loan of bread, the same turn of the night watch. A case knew only when it had come
// last, and a long silence cut that pause down to a tenth.
// Now a theme is remembered by the whole family (S.hero.themes, passed to the heir), and its rest is counted in years and
// is never shortened. What an answer has started goes on by itself (S.hero.arcs): the one who was judged wrong comes
// again, the barrel is answered, the bread is brought back — and each such story has an end. While it lasts, the same
// theme is not begun anew with other people.
// All this lives behind S.hero; what is chance is dramaRoll: a world without a hero is byte for byte the same.
const THEME_ANY = 360 * 3;      // years of rest for a theme that has no number of its own
const THEME_LONG = 360 * 10;    // …for one that every village has: a quarrel over the same dog, a barrel of honey, bread
const THEME_REST = { dispute: THEME_LONG, errand: THEME_LONG, hungry: THEME_LONG, foreman: THEME_LONG, sickKin: 360 * 7, turn: 360 * 12, 'turn:row': 360 * 5 }; // turn: how such a story goes on is not told twice either
const ARC_MAX = 6;              // stories remembered at once
const themeBook = S => S.hero.themes || (S.hero.themes = {});
const themeKey = (c, q) => (c === 'dispute' ? `dispute:${(QUARREL.find(x => x.t === q.quarrel) || QUARREL[0]).id}` : c === 'errand' ? `errand:${q.msg}` : c);
const themeRests = (S, k) => { const th = themeBook(S)[k], w = k.split(':'); return !!th && S.tick - th.t < (THEME_REST[w.slice(0, 2).join(':')] || THEME_REST[w[0]] || THEME_ANY); };
const themeTimes = (S, k) => (themeBook(S)[k] || { n: 0 }).n; // how many times it has been already
function themeMark(S, k) { const B = themeBook(S), th = B[k] || (B[k] = { t: 0, n: 0 }); th.t = S.tick; th.n++; }
/* --- the stories an answer has begun --- */
const arcsOf = S => S.hero.arcs || (S.hero.arcs = []);
const arcOpen = (S, k) => arcsOf(S).some(r => r.k === k);
const arcTurn = (k, d) => `turn:${k}:${k === 'row' ? (d.out === 'peace' ? 'duo' : d.out === 'none' ? 'none' : 'judged') : k === 'errand' ? `${d.msg}:${d.out}` : k === 'hungry' ? d.out : ''}`;
function arcBegin(S, k, wait, d) { // wait: [the soonest, the latest] in days
  if (themeRests(S, arcTurn(k, d))) return; // this very turn has been told not long ago: this time the thing simply ends
  const L = arcsOf(S), due = S.tick + Math.round(wait[0] + dramaRoll(S, `arc:${k}:${S.tick}`) * (wait[1] - wait[0]));
  L.push({ k, t: S.tick, due, until: due + 720, of: S.hero.id, ...d }); while (L.length > ARC_MAX) L.shift();
}
const arcDrop = (S, r) => { S.hero.arcs = arcsOf(S).filter(x => x !== r); };
// the heir hears the end of the stories that were the village's as much as the father's
function themesInherit(S, H0, H) {
  const a = S._a.get(H.id); if (H0.themes) H.themes = JSON.parse(JSON.stringify(H0.themes));
  const L = (H0.arcs || []).filter(r => ARC_PASS.has(r.k) && a && a.group === r.g); if (L.length) H.arcs = L.map(r => ({ ...r }));
  if (H0.calls) H.calls = JSON.parse(JSON.stringify(H0.calls));
}
const ARC_PASS = new Set(['row', 'rowEnd', 'errand', 'hungry']);

/* --- small words and small deeds --- */
const turnG = (now, odds, win, lose, yes, no) => ({ now: now || [], odds: odds || '', win: win || [], lose: lose || [], ...(yes && { yes, no }) });
const turnFree = (S, m, g) => !!m && m.age >= 16 && (!g || m.group === g.id) && !awayOf(S, m) && !unfree(m);
const turnMend = (p, q) => { for (const [x, y] of [[p, q], [q, p]]) { const b = bondOf(x, y); if (b && BOND_W[b[0]] < 0) delete x.bonds[y.id]; } };
const turnPair = (S, p, q, k, why, v) => { bond(S, p, q, k, why, v); bond(S, q, p, k, why, v); };
const turnGive = (from, to, v) => { v = Math.min(v, Math.max(0, from.wealth)); from.wealth -= v; to.wealth += v; return v; }; // from store to store: nothing out of nowhere
const turnMore = m => [`${m.name} станет доверять вам больше`, 'good'], turnMuch = m => [`${m.name} станет доверять вам намного больше`, 'good'], turnLess = m => [`${m.name} станет доверять вам меньше`, 'bad'];
const TURN_MILD = ['деревни станут дружнее', 'good'], TURN_COLD = ['деревни станут враждебнее', 'bad'], TURN_FAME = ['люди одобрят', 'good'], TURN_SHAME = ['люди осудят', 'bad'];
const turnRoll = (S, k, p) => dramaRoll(S, `turn:${k}:${S.tick}`) < p;
const turnAll = (S, g, a, d) => { for (const m of caseAdults(S, g, a)) bump(m, a, d); };
// who of that village comes on its business: the one who holds to the hero most
const turnEnvoy = (S, o, a) => o.members.map(id => S._a.get(id)).filter(m => turnFree(S, m) && m.age >= 18 && m.id !== o.leader && m.age < 65).sort((p, q) => (q.trust[a.id] || 0) - (p.trust[a.id] || 0) || p.id - q.id)[0] || null;

/* --- what has begun: read after the answer (caseResolve) --- */
function arcAfter(S, a, g, x, opt) {
  if (x.c === 'dispute' && x.out) arcBegin(S, 'row', [150, 390], { g: g.id, p: x.who, q: x.w2, id: (QUARREL.find(q => q.t === x.quarrel) || QUARREL[0]).id, out: x.out });
  else if (x.c === 'errand' && x.out) arcBegin(S, 'errand', x.msg === 'beg' ? [200, 420] : [110, 330], { g: g.id, g2: x.g2, msg: x.msg, out: x.out, v: x.got || 0 });
  else if (x.c === 'hungry' && x.out) arcBegin(S, 'hungry', [170, 420], { g: g.id, p: x.who, out: x.out });
  else if (x.c === 'sickKin' && x.out) arcBegin(S, 'sick', [150, 330], { g: g.id, p: x.who, out: x.out });
  else if (x.c === 'foreman' && x.out) arcBegin(S, 'foreman', [160, 400], { g: g.id, out: x.out });
}
// what has waited long enough; the oldest first. Null — nobody has anything to go on with today
const ARC_CASE = { row: 'rowBack', rowEnd: 'rowEnd', errand: 'errandBack', hungry: 'hungryBack', sick: 'sickBack', foreman: 'foremanBack' };
function arcReady(S, a, g, T) {
  for (const r of arcsOf(S).slice()) if (S.tick > r.until || r.g !== g.id || r.p != null && !S._a.has(r.p) || r.q != null && !S._a.has(r.q)) arcDrop(S, r); // those people are gone: the story has ended without him
  for (const r of arcsOf(S)) { if (S.tick < r.due) continue; const c = ARC_CASE[r.k], q = CASES[c].make(S, a, g, T, r); if (q) { arcDrop(S, r); themeMark(S, arcTurn(r.k, r)); return Object.assign(q, { c, arc: r }); } }
  return null;
}

const TURN_CASES = {
  /* ---- the same two again ---- */
  rowBack: { turn: 1, on: 'any', make(S, a, g, T, r) {
    const p = S._a.get(r.p), q = S._a.get(r.q), Q = QUARREL.find(x => x.id === r.id); if (!Q || !turnFree(S, p, g) || !turnFree(S, q, g) || p.spouse === q.id) return null;
    if (r.out === 'peace') return { who: p.id, w2: q.id, title: `${p.name} и ${q.name} помирились: ${Q.our}`, def: 'b',
      why: [Q.joint, 'пришли вместе. Раньше приходили спорить', trustLine(a, p), trustLine(a, q)],
      opts: [...(a.wealth >= 1.5 ? [['a', 'Войти в долю третьим: полмеры на общий стол', 'Дружба втроём крепче. Споры, впрочем, тоже.', turnG([[`−${fmtM(0.5)} зерна`, 'pay'], turnMore(p), turnMore(q)])]] : []),
        ['b', 'Порадоваться и отпустить', 'Дальше они справятся сами.', turnG([[`${p.name} и ${q.name} станут друзьями`, 'good'], TURN_FAME])],
        ['c', 'Спросить, кто всё-таки был прав', 'Просто интересно.', turnG([], plainOdds(0.6, ['посмеются', 'начнут сначала']), [turnMore(p), turnMore(q)], [turnLess(p), turnLess(q)], 'посмеются', 'начнут сначала')]] };
    const [w, l] = r.out === 'b' ? [q, p] : [p, q], judged = r.out !== 'none', o = clamp(0.4 + 0.3 * (a.rep || 0) + 0.02 * a.status, 0.25, 0.8);
    return { who: judged ? l.id : p.id, w2: judged ? w.id : q.id, p: o, judged: judged ? 1 : 0, title: judged ? `${l.name} не признаёт прошлого суда: опять ${Q.n}` : `${p.name} и ${q.name} не помирились: опять ${Q.n}`, def: 'c',
      why: [Q.more, judged ? `в прошлый раз решили в пользу ${gnC(w)}` : 'в прошлый раз их уже мирили, хватило ненадолго', trustLine(a, l), trustLine(a, w)],
      opts: [...(judged ? [['a', `Пересудить: теперь в пользу ${gnC(l)}`, 'Второе решение дороже первого. Для всех.', turnG([turnMuch(l), turnLess(w), TURN_SHAME])]] : [['a', 'Разделить поровну всё, что можно разделить', 'По половине каждому. Половина всегда кажется меньше.', turnG([turnLess(p), turnLess(q), ['спор закончится', 'good']])]]),
        ['b', judged ? 'Слово сказано один раз' : 'Сказать, что больше судить не станете', judged ? 'Деревня любит твёрдое слово. Но эти двое станут врагами.' : 'Дальше они сами. Как сумеют.', turnG([...(judged ? [TURN_FAME, turnLess(l)] : []), [`${p.name} и ${q.name} поссорятся всерьёз`, 'bad']])],
        ['c', 'Дать обоим одно дело на двоих', 'Спорить с полными руками неудобно.', turnG([], plainOdds(o, ['помирятся', 'не помирятся']), [[`${p.name} и ${q.name} станут друзьями`, 'good'], TURN_FAME], [[`${p.name} и ${q.name} поссорятся всерьёз`, 'bad']], 'помирятся', 'не помирятся')]] };
  }, run(S, a, g, T, x, opt) {
    const p = S._a.get(x.who), q = S._a.get(x.w2), r = x.arc, Q = QUARREL.find(y => y.id === r.id); if (!p || !q) return 'спор кончился сам';
    const foes = () => { turnPair(S, p, q, 'rival', `поссорились ${Q.t}`, 0.5); bump(p, q, -0.15); bump(q, p, -0.15); arcBegin(S, 'rowEnd', [240, 480], { g: g.id, p: p.id, q: q.id, id: r.id }); };
    const pals = () => { turnMend(p, q); turnPair(S, p, q, 'friend', `помирились после спора ${Q.t}`, 0.5); bump(p, q, 0.2); bump(q, p, 0.2); };
    if (r.out === 'peace') {
      if (opt === 'a') { a.wealth -= 0.5; p.wealth += 0.25; q.wealth += 0.25; pals(); bump(p, a, 0.12); bump(q, a, 0.12); return [`Садитесь втроём. ${p.name} наливает, ${q.name} режет, вы считаете, поровну ли. Привычка`, `вы вошли в долю к ${dat(p)} и ${dat(q)}`]; }
      if (opt === 'b') { pals(); a.rep = clamp((a.rep || 0) + 0.02, -1, 1); return [`Они уходят, и по дороге ${p.name} что-то показывает руками. ${q.name} смеётся. Кажется, это про вас`, `${p.name} и ${q.name} подружились`]; }
      if (turnRoll(S, 'right', 0.6)) { pals(); bump(p, a, 0.06); bump(q, a, 0.06); return [`«Я», — говорят оба сразу. Потом долго смеются. Вы на всякий случай тоже`, `${p.name} и ${q.name} подружились`]; }
      bump(p, a, -0.05); bump(q, a, -0.05); bump(p, q, -0.08); bump(q, p, -0.08); return ['«Я», — говорят оба сразу. И больше не смеётся никто', `${p.name} и ${q.name} снова вспомнили старый спор`];
    }
    if (opt === 'a') {
      if (!x.judged) { bump(p, a, -0.04); bump(q, a, -0.04); turnMend(p, q); return [`Вы делите пополам. ${p.name} меряет свою половину пальцами, ${q.name} меряет чужую. Но спорить больше не о чем`, `спор ${Q.t} кончился делёжкой`]; }
      turnMend(p, a); bump(p, a, 0.22); bump(q, a, -0.15); a.rep = clamp((a.rep || 0) - 0.03, -1, 1);
      return [`«Вот и надо было сразу», — говорит ${p.name}. ${q.name} молчит и, видно, прикидывает, когда прийти за третьим решением`, `вы пересудили спор в пользу ${gnC(p)}`];
    }
    if (opt === 'b') { foes(); if (x.judged) { bump(p, a, -0.1); a.status += 1; a.rep = clamp((a.rep || 0) + 0.02, -1, 1); } return [x.judged ? `Слово осталось прежним. ${p.name} теперь обходит двор ${gnC(q)} через огороды. Так дальше, зато принципиально` : `Вы разводите руками. ${p.name} и ${q.name} тоже, и расходятся, не попрощавшись`, `${p.name} и ${q.name} поссорились всерьёз`]; }
    if (turnRoll(S, 'work', x.p)) { pals(); a.rep = clamp((a.rep || 0) + 0.03, -1, 1); a.status += 0.5; return [`Два дня они молча чинят одну крышу. На третий ${p.name} просит подать верёвку. На четвёртый оба ругают вас. Помирились`, `${p.name} и ${q.name} помирились за общей работой`]; }
    foes(); return [`К вечеру крыша починена, а они уже делят лестницу`, `${p.name} и ${q.name} поссорились всерьёз`];
  } },
  rowEnd: { turn: 1, on: 'any', make(S, a, g, T, r) {
    const p = S._a.get(r.p), q = S._a.get(r.q), Q = QUARREL.find(x => x.id === r.id); if (!Q || !turnFree(S, p, g) || !turnFree(S, q, g)) return null;
    const b = bondOf(p, q); if (!b || BOND_W[b[0]] >= 0) return null; // they have made it up without him
    const o = clamp(0.5 + 0.3 * (a.rep || 0) + 0.2 * ((p.trust[a.id] || 0) + (q.trust[a.id] || 0)), 0.3, 0.85);
    return { who: p.id, w2: q.id, p: o, title: `${p.name} и ${q.name} не разговаривают ${S.tick - r.t < 300 ? 'больше полугода' : S.tick - r.t < 420 ? 'почти год' : 'второй год'}`, def: 'c', why: [`началось всё со спора ${Q.t}`, 'соседи носят их слова от двора к двору и по дороге украшают', trustLine(a, p), trustLine(a, q)],
      opts: [...(a.wealth >= 2 ? [['a', 'Позвать обоих за один стол', 'Мера зерна уйдёт на угощение. Обоих звать, не говоря про второго.', turnG([[`−${fmtM(1)} зерна`, 'pay']], plainOdds(o, ['помирятся', 'разойдутся']), [[`${p.name} и ${q.name} станут друзьями`, 'good'], TURN_FAME, turnMore(p), turnMore(q)], [['поедят и разойдутся', '']], 'помирятся', 'разойдутся')]] : []),
        ['b', 'Развести: каждому своя сторона улицы', 'Дружить не будут. Но и драться тоже.', turnG([['вражда между ними утихнет', 'good']])],
        ['c', 'Не вмешиваться', 'Взрослые люди.', turnG([['останутся врагами', 'bad']])]] };
  }, run(S, a, g, T, x, opt) {
    const p = S._a.get(x.who), q = S._a.get(x.w2); if (!p || !q) return 'мирить уже некого';
    if (opt === 'a') {
      const v = Math.min(1, Math.max(0, a.wealth)); a.wealth -= v; p.wealth += v / 2; q.wealth += v / 2;
      if (turnRoll(S, 'table', x.p)) { turnMend(p, q); turnPair(S, p, q, 'friend', `${a.name} помирил${fem(a, '', 'а')} за своим столом`, 0.6); bump(p, q, 0.25); bump(q, p, 0.25); bump(p, a, 0.1); bump(q, a, 0.1); a.rep = clamp((a.rep || 0) + 0.04, -1, 1); return [`Первый час оба смотрят в миски. На втором ${p.name} передаёт ${dat(q)} соль. К ночи их не выгнать`, `вы помирили ${acc(p)} и ${acc(q)} за своим столом`]; }
      return ['Оба пришли, всё съели и ушли по одному. Зато сытые', `${p.name} и ${q.name} так и не заговорили`];
    }
    if (opt === 'b') { turnMend(p, q); for (const [y, z] of [[p, q], [q, p]]) y.trust[z.id] = Math.max(-0.05, y.trust[z.id] || 0); return [`${dat(p)[0].toUpperCase()}${dat(p).slice(1)} досталась солнечная сторона, ${dat(q)} та, где меньше грязи. Каждый уверен, что выиграл`, `${p.name} и ${q.name} живут каждый на своей стороне`]; }
    return ['Они состарятся, не разговаривая. Соседи уже спорят на репу, кто заговорит первым', `${p.name} и ${q.name} так и остались врагами`];
  } },
  /* ---- the neighbour village answers ---- */
  errandBack: { turn: 1, on: 'any', make(S, a, g, T, r) {
    const o = S._g.get(r.g2), L = S._a.get(g.leader); if (!o || o.dead || !o.home || !L || L === a) return null;
    const L2 = S._a.get(o.leader), z = turnEnvoy(S, o, a); if (!L2 || !z || L2 === a) return null;
    const h = hostOf(S, g, o), W = `${r.msg}:${r.out}`, has = a.wealth >= 2, peace = `между деревнями ${h > 0.2 ? hostWord(h) : 'мир'}`, pay = v => [`−${fmtM(v)} зерна`, 'pay'], per = q => q.treasury / Math.max(1, q.members.length), B = { g2: o.id, def: 'b', z: z.id, W };
    if (W === 'gift:ok') return { ...B, who: z.id, w2: L.id, title: `Из «${o.name}» приехал ответный бочонок`, why: ['наш мёд в тот раз дошёл полным, и это запомнили', `${z.name} клянётся, что по дороге не ${fem(z, 'пробовал', 'пробовала')}. ${fem(z, 'Его', 'Её')} никто не спрашивал`, peace],
      opts: [['a', `Отнести ${dat(L)} нетронутым`, 'Подарок деревне, значит, старосте.', turnG([turnMore(L), TURN_MILD])],
        ['c', 'Открыть сейчас и позвать всю деревню', `${L.name} узнает последн${fem(L, 'им', 'ей')}. Но узнает.`, turnG([['прибавится сил', 'good'], TURN_FAME, turnLess(L)])],
        ...(has ? [['b', `Накормить ${acc(z)} и отправить домой с гостинцем`, 'Мера зерна. Теперь должны они.', turnG([pay(1), turnMuch(z), TURN_MILD])]] : [['b', `Поблагодарить ${acc(z)} и отпустить`, 'Вежливо и бесплатно.', turnG([turnMore(z)])]])] };
    if (W === 'gift:bad') return { ...B, who: z.id, w2: L2.id, p: clamp(0.45 + 0.4 * (a.rep || 0), 0.2, 0.8), title: `В «${o.name}» до сих пор вспоминают ваш мёд`, why: ['тот бочонок пришёл наполовину с водой', `${z.name} при всех спрашивает, глубокая ли у вас река`, peace],
      opts: [...(has ? [['a', 'Привезти новый бочонок за свой счёт', 'Мера зерна за мёд. Пить по дороге нельзя.', turnG([pay(1), turnMuch(L2), TURN_FAME])]] : []),
        ['c', 'Рассмеяться первым', 'Если вовремя, то смеяться будут вместе с вами.', turnG([], plainOdds(clamp(0.45 + 0.4 * (a.rep || 0), 0.2, 0.8), ['смеются с вами', 'смеются над вами']), [turnMore(L2), turnMore(z)], [TURN_SHAME], 'смеются с вами', 'смеются над вами')],
        ['b', 'Сказать, что так и было', 'Мёд бывает разный.', turnG([turnLess(L2)])]] };
    if (W === 'look:ok') return { ...B, who: z.id, w2: L.id, def: 'a', title: `Из «${o.name}» пришли посмотреть, сколько зерна у вас`, why: ['в прошлый раз спрашивали мы. Теперь их очередь', `${z.name} говорит, что просто гуляет. С палкой для зарубок`, peace],
      opts: [['a', 'Открыть амбар: пусть считает', 'Кто показывает, тот не боится.', turnG([turnMore(z), TURN_MILD, turnLess(L)])],
        ['c', 'Показать и приврать вдвое', 'Пусть уважают.', turnG([], plainOdds(0.55, ['поверят', 'пересчитают']), [turnMuch(L)], [turnLess(z), TURN_SHAME], 'поверят', 'пересчитают')],
        ...(has ? [['b', 'Кормить, пока не забудет, зачем приходил'.replace('приходил', fem(z, 'приходил', 'приходила')), 'Полмеры и целый вечер разговоров.', turnG([pay(0.5), turnMuch(z), turnMore(L)])]] : [])] };
    if (W === 'look:bad') return { ...B, who: L2.id, w2: z.id, p: clamp(0.4 + 0.4 * (a.rep || 0), 0.2, 0.75), title: `В «${o.name}» повесили на амбар замок и назвали вашим именем`, why: ['в чужом амбаре вас и застали', `«Запри на ${acc(a)}», — говорят там теперь по вечерам`, peace],
      opts: [...(has ? [['a', 'Прийти днём, с мешком, и повиниться', 'Мера зерна. На этот раз туда, а не оттуда.', turnG([pay(1), turnMuch(L2), TURN_MILD])]] : []),
        ['c', 'Попросить себе такой же замок', 'Раз уж он ваш.', turnG([], plainOdds(clamp(0.4 + 0.4 * (a.rep || 0), 0.2, 0.75), ['рассмеются', 'обидятся']), [turnMore(L2), TURN_MILD], [turnLess(L2)], 'рассмеются', 'обидятся')],
        ['b', 'Больше туда не ходить', 'Имя у замка останется.', turnG([turnLess(L2)])]] };
    if (W === 'threat:word') return { ...B, who: z.id, w2: L.id, def: 'a', title: `Из «${o.name}» принесли ответ на угрозу`, why: ['велено передать: «Сапоги у нас крепкие. Приходите пересчитать»', `${z.name} говорит это, глядя себе под ноги. На сапоги`, peace],
      opts: [['a', `Отвести к ${dat(L)}: пусть слышит сам`.replace('сам', fem(L, 'сам', 'сама')), 'Слово в слово, с сапогами.', turnG([turnMore(L), TURN_COLD])],
        ['c', 'Передать самому, без сапог'.replace('самому', fem(a, 'самому', 'самой')), 'Смысл тот же, обид меньше.', turnG([], plainOdds(0.6, ['обойдётся', 'раскроется']), [TURN_MILD, turnMore(L)], [turnLess(L)], 'обойдётся', 'раскроется')],
        ...(has ? [['b', 'Накормить гонца и поговорить без старост', 'Полмеры. Гонцы тоже хотят, чтобы всё кончилось.', turnG([pay(0.5), turnMuch(z), TURN_MILD, turnLess(L)])]] : [])] };
    if (W === 'threat:soft') return { ...B, who: L2.id, w2: L.id, title: `${L2.name} из «${o.name}» зовёт вас на уху`, why: ['угроза в тот раз вышла смешной, и её до сих пор пересказывают', `${L.name} об ухе уже знает и ждёт, что вы скажете`, peace],
      opts: [['a', 'Пойти', 'Одну ложку за мир.', turnG([turnMuch(L2), TURN_MILD, turnLess(L)])],
        ['c', `Прийти вдвоём с ${ins(L)}`, 'Два старосты у одного котла.', turnG([], plainOdds(0.55, ['поладят', 'вспомнят про реку']), [TURN_MILD, turnMore(L), turnMore(L2)], [TURN_COLD], 'поладят', 'вспомнят про реку')],
        ['b', 'Отказаться', 'Уха остынет, а дома будет спокойнее.', turnG([turnMore(L), turnLess(L2)])]] };
    if (W === 'beg:ok') { const v = Math.round(r.v * 10) / 10, can = v >= 1 && g.treasury - v > g.members.length * 2; if (v < 1) return null; return { ...B, who: z.id, w2: L.id, v, title: `«${o.name}» напоминает о зерне: ${fmtM(v)}`, why: ['давали в голодную пору, без срока. Срок, видно, пришёл', `в вашем общем амбаре ${fmtM(Math.max(0, g.treasury))}`, peace],
      opts: [...(can ? [['a', `Уговорить ${acc(L)} вернуть всё`, 'Из общего амбара, мера в меру.', turnG([[`из общего амбара уйдёт ${fmtM(v)}`, 'pay'], turnMuch(L2), TURN_MILD, turnLess(L)])]] : []),
        ...(has ? [['c', 'Вернуть от себя первую меру', 'Долг деревенский, мешок ваш.', turnG([pay(1), turnMore(L2), TURN_FAME])]] : []),
        ['b', 'Сказать, что год плохой', 'Они тоже это скажут. В другой раз.', turnG([TURN_COLD, turnLess(L2)])]] }; }
    if (W === 'beg:no') { const v = Math.round(Math.min(5, g.treasury * 0.12) * 10) / 10; if (per(o) >= per(g) || per(o) > 3 || v < 1) return null; const pb = clamp(0.45 + 0.5 * (L.trust[a.id] || 0) + 0.2 * (a.rep || 0), 0.15, 0.85); return { ...B, who: z.id, w2: L.id, v, p: pb, title: `Теперь зерна просит «${o.name}»`, why: ['когда просили мы, нас накормили обедом и посочувствовали', `у них в амбаре ${fmtM(Math.max(0, o.treasury))}, у нас ${fmtM(Math.max(0, g.treasury))}`, peace],
      opts: [['a', `Уговорить ${acc(L)} дать ${fmtM(v)}`, 'Из общего амбара. Пусть им будет неловко.', turnG([], plainOdds(pb, ['даст', 'не даст']), [[`из общего амбара уйдёт ${fmtM(v)}`, 'pay'], turnMuch(L2), TURN_MILD], [turnLess(L)], 'даст', 'не даст')],
        ...(has ? [['c', 'Дать меру своего', 'Деревня отказала, вы нет.', turnG([pay(1), turnMuch(z), TURN_FAME])]] : []),
        ['b', 'Накормить обедом и посочувствовать', 'Теми же словами.', turnG([TURN_COLD, turnLess(z)])]] }; }
    return null;
  }, run(S, a, g, T, x, opt) {
    const o = S._g.get(x.g2), z = S._a.get(x.z), L = S._a.get(g.leader), L2 = o && S._a.get(o.leader); if (!o || o.dead || !z || !L || !L2) return 'пока вы думали, гость уехал';
    const spend = (v, to) => turnGive(a, to || z, v), host = d => hostAdd(S, g, o, d), rep = d => { a.rep = clamp((a.rep || 0) + d, -1, 1); }, he = fem(z, 'он', 'она'), W = x.W;
    if (W === 'gift:ok') {
      if (opt === 'a') { bump(L, a, 0.1); host(-0.06); return [`${L.name} ставит бочонок на видное место и велит не трогать. К утру он заметно легче`, `вы отнесли старосте ответный бочонок из «${o.name}»`]; }
      if (opt === 'c') { a.energy = Math.min(1, a.energy + 0.08); turnAll(S, g, a, 0.03); bump(L, a, -0.08); return [`Бочонка хватает на вечер и на три песни. ${L.name} приходит на третью`, `ответный бочонок из «${o.name}» выпили всей деревней`]; }
      if (a.wealth >= 2) { spend(1); bump(z, a, 0.18); bump(L2, a, 0.08); host(-0.1); return [`${z.name} уезжает с мешком и вздыхает: теперь опять придётся что-то везти`, `вы отдарились ${dat(z)} из «${o.name}»`]; }
      bump(z, a, 0.06); return [`${z.name} ещё немного стоит у ворот. Видно, ${he} ${fem(z, 'надеялся', 'надеялась')} на ужин`, `из «${o.name}» привезли ответный бочонок`];
    }
    if (W === 'gift:bad') {
      if (opt === 'a') { spend(1, L2); bump(L2, a, 0.2); rep(0.03); return [`${L2.name} пробует, долго молчит и говорит: «А тот был легче». Все смеются, и вы прощены`, `вы привезли в «${o.name}» честный мёд`]; }
      if (opt === 'c' && turnRoll(S, 'laugh', x.p)) { bump(L2, a, 0.08); bump(z, a, 0.1); return [`«Глубокая, — говорите вы. — Весь мёд туда ушёл». ${z.name} вытирает слёзы и наливает вам. Воды`, `в «${o.name}» над старым мёдом посмеялись вместе с вами`]; }
      if (opt === 'c') { rep(-0.03); return ['Вы смеётесь. Один. Потом перестаёте'.replace('Один', fem(a, 'Один', 'Одна')), `в «${o.name}» над вами всё ещё смеются`]; }
      bump(L2, a, -0.08); return [`«Бывает», — соглашается ${z.name} и до вечера рассказывает всем, что бывает`, `в «${o.name}» мёда вам не забыли`];
    }
    if (W === 'look:ok') {
      if (opt === 'a') { bump(z, a, 0.1); bump(L2, a, 0.06); host(-0.08); bump(L, a, -0.05); return [`${z.name} считает вслух, сбивается и начинает снова. К вечеру ${he} знает о вашем амбаре больше, чем ${L.name}`, `вы показали свой амбар людям из «${o.name}»`]; }
      if (opt === 'c' && turnRoll(S, 'twice', 0.55)) { bump(L, a, 0.14); return [`${z.name} уходит молча и уважительно. Вечером ${L.name} спрашивает вас, где вторая половина`, `в «${o.name}» думают, что зерна у вас вдвое больше`]; }
      if (opt === 'c') { bump(z, a, -0.1); rep(-0.03); return [`${z.name} идёт вдоль мешков второй раз, медленно, и загибает пальцы. Пальцев хватает`, `в «${o.name}» знают, что вы приврали про зерно`]; }
      spend(0.5); bump(z, a, 0.16); bump(L, a, 0.05); return [`К ночи ${z.name} знает всё о вашей тётке и ничего о вашем амбаре`, `вы закормили гостя из «${o.name}», и считать он не стал`.replace('он', he)];
    }
    if (W === 'look:bad') {
      if (opt === 'a') { spend(1, L2); bump(L2, a, 0.22); host(-0.1); return [`${L2.name} отпирает замок, ставит ваш мешок внутрь и запирает. «Хороший замок, — говорит ${fem(L2, 'он', 'она')}. — Имя оставим»`, `вы повинились в «${o.name}» за чужой амбар`]; }
      if (opt === 'c' && turnRoll(S, 'lock', x.p)) { bump(L2, a, 0.1); host(-0.05); return [`${L2.name} смеётся и дарит вам старый ключ. Он ни к чему не подходит, но висит теперь у вас над дверью`, `в «${o.name}» над замком посмеялись вместе с вами`]; }
      bump(L2, a, opt === 'c' ? -0.1 : -0.05); return opt === 'c' ? [`«Себе? — переспрашивает ${L2.name}. — От кого? Вы же дома»`, `в «${o.name}» вам не верят`] : ['Замок скрипит, и каждый раз кто-нибудь здоровается с ним по имени', `в «${o.name}» замок зовут вашим именем`];
    }
    if (W === 'threat:word') {
      if (opt === 'a') { bump(L, a, 0.07); host(0.08); return [`${L.name} слушает и багровеет. ${z.name} добавляет от себя, что дорога была хорошая. Не помогло`, `на угрозу из «${o.name}» ответили угрозой`]; }
      if (opt === 'c' && turnRoll(S, 'boots', 0.6)) { host(-0.16); bump(L, a, 0.05); return [`«Они думают», — говорите вы. ${L.name} доволен: ${fem(L, 'он', 'она')} тоже любит, когда думают`.replace('доволен', fem(L, 'доволен', 'довольна')), `вы смягчили ответ из «${o.name}»`]; }
      if (opt === 'c') { bump(L, a, -0.13); return [`«А про сапоги? — спрашивает ${L.name}. — Про сапоги мне уже рассказали»`, `староста знает, что вы смягчили ответ из «${o.name}»`]; }
      spend(0.5); bump(z, a, 0.18); host(-0.12); bump(L, a, -0.05); return [`К полуночи вы с ${ins(z)} договорились о реке, о лодках и о том, что старостам об этом знать рано`, `вы поладили с гонцом из «${o.name}»`];
    }
    if (W === 'threat:soft') {
      if (opt === 'a') { bump(L2, a, 0.16); host(-0.14); bump(L, a, -0.05); a.energy = Math.min(1, a.energy + 0.03); return [`Уха с дымом. ${L2.name} просит повторить угрозу ещё раз, для детей`, `вы ели уху в «${o.name}»`]; }
      if (opt === 'c' && turnRoll(S, 'soup', 0.55)) { host(-0.3); bump(L, a, 0.1); bump(L2, a, 0.1); return [`Два старосты едят молча. Потом ${L.name} просит добавки, и это решает дело`, `старосты двух деревень помирились за ухой`]; }
      if (opt === 'c') { host(0.06); return [`До рыбы всё шло хорошо. Потом ${L2.name} ${fem(L2, 'сказал', 'сказала')}, из какой она реки`, `старосты поссорились прямо у котла`]; }
      bump(L, a, 0.06); bump(L2, a, -0.08); return [`${L.name} кивает: правильно. А запах из-за реки идёт весь вечер`, `вы не пошли на уху в «${o.name}»`];
    }
    if (W === 'beg:ok') {
      if (opt === 'a' && g.treasury > x.v) { g.treasury -= x.v; g.grain = Math.max(0, (g.grain || 0) - x.v); o.treasury += x.v; o.grain = (o.grain || 0) + x.v; bump(L2, a, 0.2); bump(L, a, -0.05); host(-0.16); rep(0.02); return [`Зерно уезжает обратно. ${z.name} пересчитывает мешки дважды и во второй раз извиняется`, `«${o.name}» получила своё зерно назад`]; }
      if (opt === 'c') { const v = Math.min(1, Math.max(0, a.wealth)); a.wealth -= v; o.treasury += v; o.grain = (o.grain || 0) + v; bump(L2, a, 0.12); rep(0.03); return [`${z.name} взвешивает мешок на руке. «Это от деревни или от вас?» — «От меня». — «Так и скажу», — и говорит всем`, `вы вернули «${o.name}» меру от себя`]; }
      host(0.08); bump(L2, a, -0.12); return [`«Плохой», — соглашается ${z.name} и смотрит на ваш полный двор. Долго`, `зерно «${o.name}» так и не вернули`];
    }
    if (opt === 'a' && turnRoll(S, 'plea', x.p)) { const v = Math.min(x.v, Math.max(0, g.treasury)); g.treasury -= v; g.grain = Math.max(0, (g.grain || 0) - v); o.treasury += v; o.grain = (o.grain || 0) + v; bump(L2, a, 0.22); host(-0.2); return [`${z.name} берёт мешки и никак не найдёт, что сказать. В прошлый раз слова у них были`, `вы уговорили старосту дать зерна «${o.name}»`]; }
    if (opt === 'a') { bump(L, a, -0.04); return [`«А обед они помнят? — спрашивает ${L.name}. — Вот и я помню»`, `староста не дал${fem(L, '', 'а')} зерна «${o.name}»`]; }
    if (opt === 'c') { spend(1); bump(z, a, 0.2); rep(0.03); return [`${z.name} несёт мешок до ворот и там оборачивается: не передумали ли вы. Нет`, `вы дали зерна ${dat(z)} из «${o.name}»`]; }
    host(0.05); bump(z, a, -0.08); return [`${z.name} узнаёт и обед, и слова. «Очень похоже», — говорит ${he} и доедает`, `вы отплатили «${o.name}» обедом`];
  } },
  /* ---- the bread comes back, or it does not ---- */
  hungryBack: { turn: 1, on: 'any', make(S, a, g, T, r) {
    const o = S._a.get(r.p), L = S._a.get(g.leader); if (!turnFree(S, o, g) || o.id === a.spouse) return null;
    const poor = pickOne(S, caseAdults(S, g, a).filter(m => m !== o && m.wealth < 0.5 && !kin(m, a) && m.id !== o.spouse && turnFree(S, m)));
    if (r.out === 'gave' && o.wealth >= 2.2) return { who: o.id, w2: poor ? poor.id : undefined, W: 'back', title: `${o.name} приносит обратно хлеб: меру и ещё горсть`, def: 'b', why: ['горсть за то, что тогда не расспрашивали', `у ${gnC(o)} теперь ${fmtM(o.wealth)}`, trustLine(a, o)],
      opts: [['a', 'Взять', 'Мера была ваша. Горсть тоже теперь ваша.', turnG([[`+${fmtM(1.1)} зерна`, 'gain']])], ['b', 'Оставить на посев', `${o.name} будет спорить. Недолго.`, turnG([turnMuch(o), TURN_FAME])],
        ...(poor ? [['c', `Попросить отнести ${dat(poor)}`, 'Там сейчас пусто, как тогда было здесь.', turnG([[`${poor.name} будет вам ${fem(poor, 'обязан', 'обязана')}`, 'good'], turnMore(o), TURN_FAME])]] : [])] };
    if (r.out === 'gave' && o.wealth < 0.8 && poor && a.wealth >= 1.6) return { who: o.id, w2: poor.id, W: 'two', title: `За хлебом пришли уже двое: ${o.name} и ${poor.name}`, def: 'c', why: ['слух о вашей мере обошёл деревню быстрее самой меры', 'у обоих дома пусто', `ваш запас — ${fmtM(a.wealth)}`],
      opts: [...(a.wealth >= 3.5 ? [['a', 'Дать по мере обоим', 'Завтра могут прийти трое.', turnG([[`−${fmtM(2)} зерна`, 'pay'], [`${o.name} и ${poor.name} будут вам обязаны`, 'good'], TURN_FAME])]] : []),
        ['c', 'Дать работу: по полмеры за день', 'Им хлеб, вам отдых. Никто никому не должен.', turnG([[`−${fmtM(1)} зерна`, 'pay'], ['прибавится сил', 'good'], turnMore(o), turnMore(poor)])], ['b', 'Сказать, что амбар у деревни общий', L && L !== a ? `Пусть идут к ${dat(L)}.` : 'И открывают его не так.', turnG([turnLess(o), turnLess(poor)])]] };
    if (r.out === 'no' && o.wealth >= 1.5) return { who: o.id, W: 'proud', title: `${o.name} идёт мимо с полным мешком и не здоровается`, def: 'b', why: ['когда мешок был пуст, у вашей двери отказали', `теперь у ${gnC(o)} ${fmtM(o.wealth)}`, trustLine(a, o)],
      opts: [['a', 'Догнать и признать: тогда надо было дать', 'Говорить это придётся на улице, при людях.', turnG([turnMuch(o), TURN_FAME])], ['b', 'Поздороваться первым'.replace('первым', fem(a, 'первым', 'первой')), 'Это бесплатно.', turnG([turnMore(o)])], ['c', 'Тоже не заметить', 'Улица широкая.', turnG([turnLess(o)])]] };
    if (r.out === 'no' && o.wealth < 0.8 && a.wealth >= 1.6) return { who: o.id, W: 'work', title: `${o.name} больше не просит хлеба. Просит работу`, def: 'a', why: ['в прошлый раз здесь отказали', `у ${gnC(o)} дома по-прежнему пусто`, trustLine(a, o)],
      opts: [['a', 'Дать работу и меру за неё', 'Дрова сами себя не наколют.', turnG([[`−${fmtM(1)} зерна`, 'pay'], ['прибавится сил', 'good'], turnMuch(o)])], ['b', 'Отказать и в этом', 'Больше просьб не будет.', turnG([[`${o.name} затаит обиду`, 'bad']])]] };
    return null;
  }, run(S, a, g, T, x, opt) {
    const o = S._a.get(x.who), q = x.w2 != null && S._a.get(x.w2), L = S._a.get(g.leader); if (!o || x.W === 'two' && !q) return 'приходить уже некому';
    const rep = d => { a.rep = clamp((a.rep || 0) + d, -1, 1); }, owe = (m, why) => bond(S, m, a, 'debt', why, 0.6), he = fem(o, 'он', 'она');
    if (x.W === 'back') {
      if (opt === 'a') { turnGive(o, a, 1.1); bump(o, a, 0.05); return [`Вы высыпаете меру, потом горсть. ${o.name} отряхивает мешок и уносит: мешок ${he} не ${fem(o, 'обещал', 'обещала')}`, `${o.name} ${fem(o, 'вернул', 'вернула')} вам хлеб`]; }
      if (opt === 'c' && q) { turnGive(o, q, 1.1); owe(q, `${a.name} прислал${fem(a, '', 'а')} хлеба, когда было пусто`); bump(o, a, 0.08); rep(0.04); return [`${q.name} берёт мешок и спрашивает, кому теперь ${fem(q, 'должен', 'должна')}. ${o.name} показывает на вас, вы на ${acc(o)}. Мера пошла дальше`, `мера хлеба от ${gnC(o)} досталась ${dat(q)}`]; }
      bond(S, o, a, 'friend', `не ${fem(a, 'взял', 'взяла')} назад хлеб`, 0.6); bump(o, a, 0.15); rep(0.02); return [`${o.name} уносит мешок домой и дважды оборачивается: вдруг это шутка`, `вы не взяли хлеб назад у ${gnC(o)}`];
    }
    if (x.W === 'two') {
      if (opt === 'a') { turnGive(a, o, 1); turnGive(a, q, 1); owe(q, `${a.name} дал${fem(a, '', 'а')} хлеба в нужде`); bump(o, a, 0.1); bump(q, a, 0.1); rep(0.04); return [`Оба уходят с мешками и благодарят так громко, что в соседней избе открывается дверь`, `вы дали хлеба ${dat(o)} и ${dat(q)}`]; }
      if (opt === 'c') { turnGive(a, o, 0.5); turnGive(a, q, 0.5); a.energy = Math.min(1, a.energy + 0.06); bump(o, a, 0.1); bump(q, a, 0.08); return [`К вечеру двор подметён, дрова сложены, а ${q.name} чинит то, что не было сломано`, `${o.name} и ${q.name} отработали хлеб у вас во дворе`]; }
      bump(o, a, -0.08); bump(q, a, -0.08); if (L && L !== a) bump(L, a, -0.03); return [L && L !== a ? `Двое уходят к ${dat(L)}. Вечером ${L.name} спрашивает, кто это у вас такой щедрый на чужое` : 'Двое уходят. Общий амбар заперт, и ключ, как все знают, у вас', `вы отправили просителей к общему амбару`];
    }
    if (x.W === 'proud') {
      if (opt === 'a') { turnMend(o, a); bump(o, a, 0.22); rep(0.02); return [`${o.name} ставит мешок на землю и слушает до конца. Потом отсыпает вам горсть. Вы не просили, в том и дело`, `вы признали перед ${ins(o)}, что были неправы`]; }
      if (opt === 'b') { bump(o, a, 0.07); return [`${o.name} проходит ещё три шага, останавливается и отвечает. Уже кое-что`, `вы снова здороваетесь с ${ins(o)}`]; }
      bump(o, a, -0.06); return [`Вы оба очень внимательно смотрите на забор. Забор крепкий`, `с ${ins(o)} вы больше не здороваетесь`];
    }
    if (opt === 'a') { turnGive(a, o, 1); a.energy = Math.min(1, a.energy + 0.06); turnMend(o, a); bump(o, a, 0.2); return [`${o.name} колет дрова до темноты и складывает так ровно, что жалко жечь`, `${o.name} ${fem(o, 'отработал', 'отработала')} у вас меру хлеба`]; }
    bond(S, o, a, 'rival', `${fem(a, 'отказал', 'отказала')} и в хлебе, и в работе`, 0.45); bump(o, a, -0.12); return [`${o.name} кивает так, будто ставит зарубку`, `вы отказали ${dat(o)} и в работе`];
  } },
  /* ---- the same illness ---- */
  sickBack: { turn: 1, on: 'any', make(S, a, g, T, r) {
    const o = S._a.get(r.p); if (!o || o.group !== g.id || o.energy >= 0.5) return null;
    const h = caseAdults(S, g, a).filter(m => m !== o && m.sex === 'f' && m.age >= 40 && turnFree(S, m)).sort((p, q) => q.age - p.age || p.id - q.id)[0]; // the same healer as for a sick child (58-sickkid)
    return { who: o.id, w2: h ? h.id : undefined, title: `${o.name} снова не встаёт. Отлежаться не вышло`, def: 'b', why: [r.out === 'sat' ? 'в прошлый раз помогло, что рядом сидели. Ненадолго' : 'в прошлый раз решили, что пройдёт само', homeWord(a, o) ? `${o.name} — ${homeWord(a, o)}` : trustLine(a, o), h ? `знахарка ${h.name} живёт рядом${a.wealth < KID_HEAL_PRICE + 0.5 ? `, но берёт ${fmtM(KID_HEAL_PRICE)}` : ''}` : 'знахарки в деревне нет'].filter(Boolean),
      opts: [...(h && a.wealth >= KID_HEAL_PRICE + 0.5 ? [['a', `Позвать знахарку ${acc(h)}`, 'Травы горькие, советы ещё горше. Но помогает.', turnG([[`−${fmtM(KID_HEAL_PRICE)} зерна`, 'pay'], [`${o.name} скоро встанет`, 'good'], turnMore(h)])]] : []),
        ['c', `Взять ${fem(o, 'его', 'её')} работу на себя`, 'До весны вас двое в одном лице.', turnG([['отнимет силы', 'pay'], [`${dat(o)[0].toUpperCase()}${dat(o).slice(1)} полегчает`, 'good'], turnMuch(o)])],
        ['b', 'Велеть лежать и не вставать', 'Сказать легко. Послушается ли — другое дело.', turnG([[`${dat(o)[0].toUpperCase()}${dat(o).slice(1)} немного полегчает`, 'good']])]] };
  }, run(S, a, g, T, x, opt) {
    const o = S._a.get(x.who), h = x.w2 != null && S._a.get(x.w2); if (!o) return 'поздно';
    if (opt === 'a' && h) { turnGive(a, h, KID_HEAL_PRICE); o.energy = Math.min(1, o.energy + 0.26); bump(h, a, 0.06); bump(o, a, 0.08); return [`${h.name} нюхает чашку, качает головой и велит открыть окно. Через три дня ${o.name} требует его закрыть. Значит, легче`, `${h.name} ${fem(h, 'выходил', 'выходила')} ${acc(o)}`]; }
    if (opt === 'c') { a.energy = Math.max(0.1, a.energy - 0.09); o.energy = Math.min(1, o.energy + 0.2); bump(o, a, 0.16); T.days = Math.max(0, T.days - 7); return [`Вы делаете всё за двоих. ${o.name} лежит и говорит, что делаете не так. Голос крепнет с каждым днём`, `вы работали за ${acc(o)}, пока ${fem(o, 'он не встал', 'она не встала')}`]; }
    o.energy = Math.min(1, o.energy + 0.08); return [`${o.name} честно лежит до вечера. Потом встаёт проверить, заперт ли двор. И так каждый день`, `${o.name} болеет, но встаёт`];
  } },
  /* ---- the next building ---- */
  foremanBack: { turn: 1, on: 'any', make(S, a, g, T, r) {
    const L = S._a.get(g.leader), w = siteWordOf(g); if (!L || L === a || !w || g.site.kind === 'field' || g.site.kind === 'clear') return null;
    const ms = caseAdults(S, g, a).filter(m => m !== L && turnFree(S, m) && m.age < 60), by = f => ms.slice().sort((p, q) => f(q) - f(p) || p.id - q.id)[0], good = by(m => m.trust[a.id] || 0), sour = by(m => -(m.trust[a.id] || 0)), next = by(m => m.skill + (m.job === 'build' ? 0.4 : 0)); if (!good || !next) return null;
    if (r.out === 'hard') return { who: sour.id, w2: next.id, W: 'hard', title: `К вам на стройку никто не хочет: ${w}`, def: 'c', why: [`${sour.name}: «Опять он со своим „живее“»`.replace('он со своим', fem(a, 'он со своим', 'она со своим')), 'в прошлый раз построили быстро, но людей загоняли', `${L.name} ждёт, кто назовётся старшим`],
      opts: [['a', 'Прийти первым и молча взять самое тяжёлое бревно'.replace('первым', fem(a, 'первым', 'первой')), 'Обещаниям тут уже не верят. Бревну поверят.', turnG([['отнимет силы', 'pay'], TURN_FAME, turnMore(sour)])],
        ['c', `Уступить место: пусть старшим будет ${next.name}`, 'Стройка пойдёт, а вы отдохнёте от их взглядов.', turnG([turnMuch(next), turnMore(sour)])],
        ['b', 'Собрать их и сказать: «Живее»', 'Один раз ведь сработало.', turnG([['стройка ускорится', 'gain'], turnMore(L), TURN_SHAME, [`${sour.name} станет вам врагом`, 'bad']])]] };
    if (r.out === 'no') return { who: L.id, w2: next.id, W: 'no', title: `Староста выбирает старшего на стройку и смотрит мимо вас: ${w}`, def: 'c', why: ['в прошлый раз вы отказались', `${L.name} называет ${acc(next)} и ждёт, что кто-нибудь возразит`, trustLine(a, L)],
      opts: [['a', 'Возразить: «Я возьмусь»', 'Второй раз вам этого уже не предложат.', turnG([['отнимет силы', 'pay'], turnMuch(L), turnLess(next)])], ['c', `Поддержать ${acc(next)}`, 'Чужая удача тоже считается.', turnG([turnMuch(next), turnMore(L)])], ['b', 'Смотреть мимо старосты', 'Так вы оба смотрите мимо.', turnG([turnLess(L)])]] };
    return { who: good.id, w2: next.id, W: 'good', title: `Люди сами просят вас старшим на стройку: ${w}`, def: 'a', why: [`${good.name}: «С тобой хоть спина болит за дело»`, 'в прошлый раз брёвна вы таскали вместе со всеми', energyWord(a)],
      opts: [['a', 'Взяться снова', 'Спина тоже помнит прошлый раз.', turnG([['отнимет силы', 'pay'], TURN_FAME, turnMore(L)])], ['c', `Научить ${acc(next)} и отойти в сторону`, 'Через год старшим позовут уже не вас. Так и задумано.', turnG([turnMuch(next), ['стройка ускорится', 'gain']])], ['b', 'Отказаться', 'Дома своя работа.', turnG([turnLess(good), turnLess(L)])]] };
  }, run(S, a, g, T, x, opt) {
    const m = S._a.get(x.who), q = S._a.get(x.w2), L = S._a.get(g.leader); if (!m || !q || !L) return 'стройка обошлась без старшего';
    const rush = v => { if (g.site && siteWordOf(g)) g.site.prog = Math.min(g.site.need * 0.98, (g.site.prog || 0) + g.site.need * v); }, rep = d => { a.rep = clamp((a.rep || 0) + d, -1, 1); };
    if (x.W === 'hard') {
      if (opt === 'a') { a.energy = Math.max(0.1, a.energy - 0.1); bump(m, a, 0.12); turnAll(S, g, a, 0.04); rep(0.03); return [`К полудню у бревна вас уже двое. К вечеру ${m.name} говорит «живее» вам`, 'вы таскали брёвна молча, и на стройку вернулись люди']; }
      if (opt === 'c') { bump(q, a, 0.16); bump(m, a, 0.05); q.status += 1; return [`${q.name} командует шёпотом, и все почему-то слышат. Вы запоминаете, как это делается`, `вы уступили стройку ${dat(q)}`]; }
      rush(0.15); bump(L, a, 0.06); turnAll(S, g, a, -0.03); bond(S, m, a, 'rival', `${fem(a, 'гонял', 'гоняла')} нас на стройке`, 0.45); return ['Работают быстро и молча. Так быстро, как хотят поскорее уйти', 'вы снова подгоняли людей на стройке'];
    }
    if (x.W === 'no') {
      if (opt === 'a') { a.energy = Math.max(0.1, a.energy - 0.08); a.status += 2; a.job = 'build'; bump(L, a, 0.14); bump(q, a, -0.06); return [`Тишина. ${L.name} медленно кивает: видно, на это и ${fem(L, 'рассчитывал', 'рассчитывала')}`, 'вы сами вызвались старшим на стройку']; }
      if (opt === 'c') { bump(q, a, 0.16); bump(L, a, 0.05); q.status += 1; return [`${q.name} краснеет и роняет топор. Но стройку поведёт`, `вы поддержали ${acc(q)}, и ${fem(q, 'его', 'её')} поставили старшим`]; }
      bump(L, a, -0.06); return [`${L.name} смотрит мимо вас, вы мимо ${fem(L, 'него', 'неё')}. ${q.name} стоит посередине и не знает, на кого смотреть`, 'стройку поручили не вам'];
    }
    if (opt === 'a') { a.energy = Math.max(0.1, a.energy - 0.08); a.status += 2; a.job = 'build'; bump(L, a, 0.06); turnAll(S, g, a, 0.04); return [`${m.name} приносит вам лучший топор и вчерашнюю похлёбку. Топор хороший`, 'вы снова были старшим на стройке, и люди шли к вам сами']; }
    if (opt === 'c') { bump(q, a, 0.2); bond(S, q, a, 'friend', `${fem(a, 'научил', 'научила')} вести стройку`, 0.5); q.status += 1; rush(0.1); return [`Неделю вы стоите рядом с ${ins(q)} и молчите, когда хочется крикнуть. Это было труднее брёвен`, `вы научили ${acc(q)} вести стройку`]; }
    bump(m, a, -0.05); bump(L, a, -0.05); return [`${m.name} кивает и уходит. На стройке теперь три старших, и каждый показывает в свою сторону`, 'вы отказались быть старшим, хотя звали люди'];
  } }
};
Object.assign(CASES, TURN_CASES);
// for the checks: this very turn of the story now; null when there is nobody for it. d — what the first answer left behind
function turnStage(S, k, d) {
  const a = heroDeciding(S), g = a && S._g.get(a.group), c = ARC_CASE[k]; if (!g || !c) return null;
  const T = S.hero.task || (S.hero.task = { k: 'serve', t: S.tick - 20, key: seasonKey(S), s: seasonOf(S.tick, S.climate), w0: a.wealth, days: 20, got: 0, hid: a.id, g: g.id }), r = { k, t: S.tick - 300, due: S.tick, until: S.tick + 720, of: a.id, g: g.id, ...d }, q = CASES[c].make(S, a, g, T, r); if (!q) return null;
  ask(S, 'case', Object.assign(q, { c, arc: r })); return askOpen(S, 'case');
}
