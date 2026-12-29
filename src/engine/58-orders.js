/* ---------- КМ9.1 Судьба приказа: что стало с каждым распоряжением главы ---------- */
// Astra played Нуми as chief: 12 orders to build, 3 visible beginnings, and no way to learn what became of the rest —
// replaced by the next order, still waiting for timber, waiting for the thaw, or begun and left. «If I do not know this,
// it is hard to learn to rule even where my orders carry weight.» Here every order of a hero chief gets a record in his
// journal (S.hero.orders): what he ordered, when, its state (waits, goes on, done, off) and why, in words, and the turns it
// took. The orders: a building, his share of the common grain, a raid made ready, peace or alliance, a retinue, and his
// answers to the world's questions to a chief (war, a threat, exile, heredity, a band of wanderers).
// The journal only reads the world: no S.rng, no change to the village, its people or its works. A world without a
// playing hero has no S.hero at all; a world with one goes exactly as in m85.

const ORD_KEEP = 24;             // closed orders the journal keeps
const ORD_HIST = 8;              // turns an order's history keeps
const ORD_ST = { wait: 'не начато', work: 'в работе', done: 'исполнено', off: 'не исполнено' };
const BUILD_DONE = { field: 'поле готово', granary: 'амбар готов', palisade: 'частокол готов', tower: 'вышка готова', workshop: 'мастерская готова', bath: 'баня готова', shrine: 'святилище готово', fboat: 'лодка спущена на воду' };
const BUILD_GOOD = { field: 'С новой жатвы хлеба будет больше', granary: 'Хлеб теперь лежит дольше', palisade: 'Набегу труднее взять деревню', tower: 'Врасплох вас теперь не застанут', workshop: 'Орудия будут лучше, а с ними и урожай', bath: 'Хворых станет меньше', shrine: 'Деревня крепче держится вместе', fboat: 'Рыбаки привезут больше' };
const HANDS_WORD = { water: 'носят воду', fish: 'рыбачат', herd: 'пасут скот', farm: 'в поле', wood: 'в лесу', guard: 'в дозоре', gather: 'на промысле', hay: 'косят', craft: 'мастерят', stone: 'ломают камень', pray: 'при святилище' };
const ordYear = t => `${Math.floor(t / 360)}-м году`;
const ucFirst = s => (s ? s[0].toUpperCase() + s.slice(1) : s);
const lcFirst = s => (s ? s[0].toLowerCase() + s.slice(1) : s);
const ordNum = n => (n === 1 ? 'один' : n === 2 ? 'двое' : n === 3 ? 'трое' : n === 4 ? 'четверо' : `${n}`);

/* --- the journal --- */
function orderNew(S, k, what, o) {
  const H = S.hero; if (!H) return null;
  const O = Object.assign({ n: (H.ordN = (H.ordN || 0) + 1), k, t: S.tick, what, st: 'wait', why: '', rk: '', h: [] }, o);
  const g = O.g != null && S._g.get(O.g); if (g) O.gn = g.name;
  (H.orders || (H.orders = [])).push(O);
  // the open ones stay; of the closed ones the last ORD_KEEP
  let closed = H.orders.filter(x => x.end != null).length;
  if (closed > ORD_KEEP) H.orders = H.orders.filter(x => x.end == null || --closed < ORD_KEEP);
  return O;
}
// a new state or reason: the old one goes into the order's history (a count that changes — «3 of 8» — is not a turn)
function orderSet(S, O, st, why, rk) {
  if (!O || O.end != null) return O;
  rk = rk || st;
  if (O.rk !== rk || O.st !== st) { O.h.push([S.tick, st, why]); if (O.h.length > ORD_HIST) O.h.shift(); O.ch = S.tick; }
  O.st = st; O.why = why; O.rk = rk;
  if (st === 'done' || st === 'off') O.end = S.tick;
  return O;
}
const orderOpen = (S, pred) => ((S.hero && S.hero.orders) || []).find(O => O.end == null && pred(O)) || null;

/* --- the building a chief ordered --- */
// when it is given (rolePick): the order it replaces, if that one had not been begun, is off — and says so
function orderBuild(S, a, g, B) {
  const old = orderOpen(S, O => O.k === 'build' && !O.begun);
  // the same building ordered again: the old order goes on, and its history says it was repeated
  if (old && old.bk === B.k && old.g === g.id) { B.o = old.n; old.h.push([S.tick, old.st, 'вы повторили распоряжение']); if (old.h.length > ORD_HIST) old.h.shift(); old.rep = (old.rep || 0) + 1; old.ch = S.tick; return old; }
  if (old) orderSet(S, old, 'off', `заменено: вы велели ставить ${BUILD_ACC[B.k]}`, 'replaced');
  const O = orderNew(S, 'build', BUILD_NOM[B.k], { g: g.id, bk: B.k, ...(B.folk && { folk: 1 }), ...(ASSENT_BIG.has(B.k) && g.wantH !== undefined && livingHouses(g).length < g.wantH && { homeless: 1 }) }); // КМ10.3: begun while families have no roof
  B.o = O.n;
  orderBuildDay(S, a, g, O);
  return O;
}
// heroBuildSite: the month's try to begin it, and why it was not begun
function orderBuildTry(S, g, B, site, ok) {
  const O = orderOpen(S, x => x.n === B.o); if (!O) return;
  if (!ok) { O.miss = site ? 'ground' : 'site'; return; }
  delete O.miss;
  O.begun = S.tick; O.site = g.site && g.site.id; O.c = g.site && g.site.c; O.fb0 = g.fboats || 0;
  orderSet(S, O, 'work', `начали в ${ordYear(S.tick)}${O.at && B.at ? `, ${O.at.word}` : ''}`, 'begun');
}
// «солеварня» → «солеварню», «дозорная вышка» → «дозорную вышку»: the adjectives and the first noun, no farther
const accWord = w => { let done = 0; return w.split(' ').map(p => { if (done) return p; if (/(ая|яя)$/.test(p)) return p.replace(/ая$/, 'ую').replace(/яя$/, 'юю'); done = 1; return p.replace(/а$/, 'у').replace(/я$/, 'ю'); }).join(' '); };
const siteWord = (S, st) => {
  if (!st) return '';
  if (st.kind === 'house') { const h = st.forH && S._a.get(st.forH); return h ? `избу ${nameCase(h, 'dative')}` : 'избу'; }
  if (st.kind === 'field') return 'новое поле';
  if (st.kind === 'clear') return 'росчисть под поле';
  if (BUILD_ACC[st.kind]) return BUILD_ACC[st.kind];
  const K = BUILD_KINDS[st.kind]; return K && K.word ? accWord(K.word) : 'другое';
};
// the village an order was given in is gone: emptied, merged into another, or on the move
function goneWhy(S, a, O) {
  const g = S._g.get(O.g), nm = `«${O.gn || (g && g.name) || ''}»`, now = a && a.group && a.group !== O.g && S._g.get(a.group);
  if (g && !g.dead && !g.home) return `${nm} снялась с места`;
  return `${nm} больше нет${now ? `: вы теперь в «${now.name}»` : ''}`;
}
const hands = (g, S, f) => g.members.reduce((n, id) => { const m = S._a.get(id); return n + (m && f(m) ? 1 : 0); }, 0);
// the work under way is of the same kind as the one ordered: it is another one (разбор 4: «лодка: ждёт очереди: сейчас ставят лодку»)
const queueWord = (S, g, k) => g.site.kind === k || (k === 'field' && g.site.kind === 'clear') ? `ждёт очереди: сперва кончат прежнюю стройку — ${siteWord(S, g.site)}` : `ждёт очереди: сейчас ставят ${siteWord(S, g.site)}`;
// why it has not been begun: the same conditions beginSite and heroBuildSite check, in the order they check them
function buildWait(S, g, O) {
  const k = O.bk, s = seasonOf(S.tick, S.climate);
  if (k === 'field') {
    if (s === 0) return ['ждёт весны: зимой поле не поднять', 'thaw'];
    if (g.site) return [queueWord(S, g, k), 'queue'];
    if (O.miss) return ['негде: рядом нет ни чистой земли, ни леса под росчисть', 'site'];
    return ['место наметят, как старшие соберутся (раз в месяц)', 'soon'];
  }
  const need = buildNeed(g, k), K = BUILD_KINDS[k] || {};
  if (g.wood < need) {
    const n = hands(g, S, m => m.job === 'wood' && !m.firewood);
    return [`ждёт брёвен: ${Math.floor(g.wood)} из ${need}, ${n ? `возят ${ordNum(n)}` : woodIdle(S, g)}`, 'wood'];
  }
  if (K.stone && (g.stone || 0) < K.stone) return [`ждёт камня: ${Math.floor(g.stone || 0)} из ${K.stone}`, 'stone'];
  const cs = constructionSeason(S, g);
  const vt = (g.veto || {})['build:' + k]; // КМ9.4
  if (vt && vt.until > S.tick) return [`вече против: ${vt.why}; спросят снова ${ordYear(vt.until) === ordYear(S.tick) ? 'в этом году' : `в ${ordYear(vt.until)}`}`, 'veto'];
  if (cs === 'frozen') return ['ждёт оттепели: в мороз не строят', 'thaw'];
  if (g.site) return [queueWord(S, g, k), 'queue'];
  if (cs === 'fieldRush') return [inHarvest(S.tick) ? 'ждёт конца жатвы: все руки в поле' : 'ждёт конца сева: все руки в поле', 'rush'];
  if (K.window && buildWindow(S, g) < K.window) return ['до жатвы не успеть: начнут после неё', 'window'];
  if (O.miss === 'site') return ['негде ставить: подходящего места у деревни нет', 'site'];
  if (O.miss === 'ground') return ['намеченное место занято или в лесу: ищут другое', 'ground'];
  return ['брёвна есть: начнут, как старшие назначат день (раз в месяц)', 'soon'];
}
// a begun building nobody works on: the conditions jobs() gives builders by, in its order
function idleWhy(S, g, st) {
  const season = seasonOf(S.tick, S.climate), cs = constructionSeason(S, g, season), n = g.members.length;
  if (!buildAllowed(S, g, st, cs)) return cs === 'frozen' ? ['стоит: в мороз не строят', 'idle-frost'] : ['стоит: все руки в поле', 'idle-field'];
  if (g.fields.length && inHarvest(S.tick) && !urgentBuild(S, g, st)) return ['стоит до конца жатвы', 'idle-harvest'];
  const lean = leanStore(g, season);
  if (lean && st.kind !== 'field' && st.kind !== 'clear') return [`стоит: в деревне скудно (в общем ${g.granary ? 'амбаре' : 'запасе'} ${measN(g.treasury)} на ${n} ${eatersW(n)}), все руки на еде`, 'idle-lean'];
  // the builders' turn comes after water, the watch, the herd and the boats: say where the hands are
  const by = {}; for (const id of g.members) { const m = S._a.get(id); if (m && m.age >= 14 && HANDS_WORD[m.job]) by[m.job] = (by[m.job] || 0) + 1; }
  const busy = Object.entries(by).sort((p, q) => q[1] - p[1] || (p[0] < q[0] ? -1 : 1)).slice(0, 3).map(([j, k]) => `${HANDS_WORD[j]} ${ordNum(k)}`);
  return [busy.length ? `стоит: руки заняты — ${busy.join(', ')}` : 'стоит: работать некому', 'idle'];
}
function builtNow(S, g, O) {
  if (O.bk === 'field') return g.fields.some(f => f.c === O.c);
  if (O.bk === 'fboat') return (g.fboats || 0) > (O.fb0 || 0);
  return (g.builds || []).some(b => b.kind === O.bk && b.built >= O.begun);
}
// what he ordered stands, or was left half-built: the order leaves his hands (else the card says «начали» for years, and
// a second boat is never asked for), and he hears of it — a line, never a stop (49-life)
function orderBuilt(S, a, g, O, ok) {
  const H = S.hero; if (H.build && H.build.o === O.n) H.build = null;
  if (!a || !H.decide || a.group !== g.id) return;
  if (ok && O.folk) proposeDone(S, a, g, O);
  const by = O.folk ? 'по вашему почину' : 'по вашему слову', w = ok ? `${ucFirst(BUILD_DONE[O.bk] || 'всё готово')} — ${by}` : O.bk === 'well' ? 'Копали колодец, а до воды не докопались' : `${ucFirst(BUILD_ACC[O.bk] || 'стройку')} бросили недостроенн${{ palisade: 'ым', granary: 'ым', field: 'ым', shrine: 'ым' }[O.bk] || 'ой'}`;
  heroLife(S, 'built', `${w.replace(` — ${by}`, '')} в «${g.name}»`, { who: [a.id], gs: [g.id], x: g.home && g.home.x, y: g.home && g.home.y, why: ok ? `${O.folk ? 'решено на сходе' : 'велено'} в ${ordYear(O.t)}` : '', you: ok ? `${w}. ${BUILD_GOOD[O.bk] || ''}` : w });
}
function orderBuildDay(S, a, g, O) {
  if (O.folk && !O.begun && S.hero.build && S.hero.build.o === O.n) { const h = S._g.get(O.g); if (h && h.home && !h.dead && commonOne(O.bk) && commonStands(h, O.bk)) { proposeBack(S, a, h, O); return orderSet(S, O, 'off', 'деревня поставила раньше и без вас', 'stands'); } }
  const og = S._g.get(O.g);
  if (!og || !og.home || og.dead) return orderSet(S, O, 'off', goneWhy(S, a, O), 'gone');
  if (O.begun) {
    const st = og.site, mine = st && (O.site != null ? st.id === O.site : st.kind === 'field' || st.kind === 'clear' ? st.c === O.c : false);
    if (mine) {
      const n = hands(og, S, m => m.job === 'build'), p = Math.round(100 * Math.min(1, st.prog / Math.max(1e-6, st.need)));
      const head = `${st.kind === 'clear' ? 'расчищают лес' : st.kind === 'field' ? 'поднимают поле' : 'строят'}: готово ${p} из ста`;
      if (n) return orderSet(S, O, 'work', `${head}, работают ${ordNum(n)}`, 'work');
      const [why, rk] = idleWhy(S, og, st);
      return orderSet(S, O, 'work', `${head}; ${why}`, rk);
    }
    const ok = builtNow(S, og, O);
    orderBuilt(S, a, og, O, ok);
    return ok ? orderSet(S, O, 'done', `${BUILD_DONE[O.bk] || 'готово'} в ${ordYear(S.tick)}`, 'done') : orderSet(S, O, 'off', O.bk === 'well' ? 'копали, а до воды не докопались: место сухое' : 'стройку бросили недостроенной', 'left'); // a dug well that found no water is not a work left half-done
  }
  const B = S.hero.build;
  if (!a) return orderSet(S, O, 'off', 'вас не стало: распоряжение никто не исполнил', 'dead');
  if (og.leader !== a.id && !O.folk) { const L = S._a.get(og.leader); return orderSet(S, O, 'off', `вы больше не глава${L ? `: теперь решает ${L.name}` : ''}`, 'notchief'); }
  if (!B || B.o !== O.n) return orderSet(S, O, 'off', 'распоряжение снято', 'lost');
  const [why, rk] = buildWait(S, og, O);
  return orderSet(S, O, 'wait', why, rk);
}

/* --- his share of the common grain --- */
function orderShare(S, a, g, lvl) {
  const old = orderOpen(S, O => O.k === 'share');
  if (old) orderSet(S, old, 'off', 'заменено новым словом о доле', 'replaced');
  const O = orderNew(S, 'share', `доля в общем хлебе: ${lvl === 'low' ? 'малая' : lvl === 'high' ? 'львиная' : 'как заведено'}`, { g: g.id, lvl });
  orderDay1(S, a, O);
}
function orderShareDay(S, a, g, O) {
  const capped = O.lvl === 'high' && g.gov === 'assembly', to = SHARE_LVL[O.lvl] != null ? (capped ? 0.1 : SHARE_LVL[O.lvl]) : null;
  const moving = to != null && Math.abs(g.take - to) > 0.03;
  orderSet(S, O, 'work', `сейчас вы берёте ${shareWord(g.take)}${moving ? ', доля меняется от месяца к месяцу' : ''}${capped ? '; вече не даёт брать больше обычной доли' : ''}`, capped ? 'capped' : moving ? 'moving' : 'on');
}

/* --- a raid made ready, peace sent for, a retinue gathered (the season's works of a chief) --- */
function orderPick(S, a, g, T) {
  if (T.k === 'raid') {
    const B = S._g.get(T.g2);
    T.o = orderNew(S, 'raid', `набег на «${B ? B.name : ''}»`, { g: g.id, g2: T.g2 }).n;
  } else if (T.k === 'peace') {
    const B = S._g.get(T.g2);
    T.o = orderNew(S, 'peace', `${(T.h0 || 0) > 0.1 ? 'мир' : 'союз'} с «${B ? B.name : ''}»`, { g: g.id, g2: T.g2, gift: T.gift }).n;
  } else if (T.k === 'retinue') {
    const names = T.names || [], n = g.members.filter(id => { const m = S._a.get(id); return m && m.patron === a.id; }).length;
    orderSet(S, orderNew(S, 'retinue', 'собрать дружину', { g: g.id }), 'done', `${names.length === 1 ? 'поступил' : 'поступили'} ${names.join(' и ')}; в дружине теперь ${n}`, 'done');
  }
  const O = T.o && orderOpen(S, x => x.n === T.o); if (O) orderDay1(S, a, O);
}
function orderRaidDay(S, a, g, O) {
  const T = S.hero.task, B = S._g.get(O.g2);
  if (!B || !B.home || B.dead) return orderSet(S, O, 'off', 'идти больше некуда', 'gone');
  if (askOpen(S, 'war', x => x.own && x.g2 === O.g2)) return orderSet(S, O, 'wait', 'войско собрано и ждёт вашего слова', 'asked');
  if (T && T.o === O.n) {
    const left = Math.max(0, RAID_PREP - T.days), nb = warband(S, g).length;
    if (left) return orderSet(S, O, 'wait', `сборы: выступать через ${left} ${pl(left, 'день', 'дня', 'дней')}, воинов ${nb}`, 'prep');
    return orderSet(S, O, 'wait', askOpen(S, 'war') ? 'войско собрано, но вы ещё не ответили на другой вопрос о войне' : 'войско собрано', 'ready');
  }
  return orderSet(S, O, 'off', 'сезон кончился, а в поход так и не пошли', 'season');
}
function orderPeaceDay(S, a, g, O) {
  const B = S._g.get(O.g2), LB = B && S._a.get(B.leader);
  if (!B || !B.home || B.dead || !LB) return orderSet(S, O, 'off', 'мириться больше не с кем', 'gone');
  const h = S.hostility[key(g.id, B.id)] || 0;
  orderSet(S, O, 'work', `дары у ${nameCase(LB, 'genitive')} (${fmtM(O.gift || 0)}); ${h > 0.1 ? `между вами ${hostWord(h)}` : 'вражды нет'}`, 'gifts');
}
// the end of the season: what the season's account says becomes the order's end
function orderSeasonEnd(S, T, lines) {
  const O = T.o && orderOpen(S, x => x.n === T.o); if (!O) return;
  if (O.k === 'peace') {
    const line = lines.find(s => /союз|вражд|дары|мириться/.test(s)) || lines[0] || '';
    orderSet(S, O, /заключён|в союзе|остыла/.test(line) ? 'done' : 'off', line, 'end');
  } else if (O.k === 'raid' && !O.war) {
    const g = S._g.get(O.g), a = S._a.get(S.hero.id);
    const why = T.off ? 'вы отложили поход' : !a || !g || g.leader !== a.id ? 'вы больше не глава: поход не собрался'
      : T.days < RAID_PREP ? 'сезон кончился раньше, чем собрали войско' : 'вопрос о походе так и не встал: деревне было не до войны';
    orderSet(S, O, 'off', why, 'end');
  }
}

/* --- the chief's answers to the world's questions --- */
function orderAsk(S, a, x, opt, r, late) {
  const g = a.group && S._g.get(a.group), G2 = x.g2 != null && S._g.get(x.g2), nm = G2 ? `«${G2.name}»` : '', said = lcFirst(r.said || '');
  const m = x.who != null && S._a.get(x.who), lab = ((x.opts.find(p => p[0] === opt) || [])[1] || '').toLowerCase();
  let O = null;
  if (x.k === 'war') {
    O = x.own ? orderOpen(S, o => o.k === 'raid' && o.g2 === x.g2) : null;
    if (!O) O = orderNew(S, 'war', opt === 'c' ? `${x.own ? 'отложить поход' : 'удержать молодых от набега'} на ${nm}` : `${opt === 'a' ? 'вести' : 'послать'} войско на ${nm}`, { g: g && g.id, g2: x.g2 });
  } else if (x.k === 'threat') O = orderNew(S, 'war', opt === 'a' ? `откупиться от ${nm}` : `биться с ${nm}`, { g: g && g.id, g2: x.g2, def: 1 });
  else if (x.k === 'exile') O = orderNew(S, 'exile', opt === 'a' ? `изгнать ${m ? nameCase(m, 'accusative') : ''}` : `оставить ${m ? nameCase(m, 'accusative') : ''} в деревне`, { g: g && g.id });
  else if (x.k === 'hered') O = orderNew(S, 'hered', opt === 'a' ? 'закрепить власть за своим родом' : 'не закреплять власть за родом', { g: g && g.id });
  else if (x.k === 'band') O = orderNew(S, 'band', opt === 'a' ? `принять ватагу ${nm}` : `отказать ватаге ${nm}`, { g: g && g.id });
  else return;
  if (late) O.late = 1, O.lab = lab;
  if (!r.ok) return orderSet(S, O, 'off', said || 'решать стало нечего', 'no');
  if (x.k === 'war' || x.k === 'threat') {
    const w = g && S.wars.find(w => w.t === S.tick && (x.k === 'war' ? w.att === g.id && w.def === x.g2 : w.att === x.g2 && w.def === g.id));
    if (w) { O.war = w.id; O.wt = S.tick; return orderWarDay(S, O); }
    if (x.k === 'war' && opt === 'c') return x.own ? orderSet(S, O, 'off', 'вы отложили поход; воины разошлись по домам', 'held') : orderSet(S, O, 'done', 'молодые ворчат, но слушаются', 'held');
  }
  orderSet(S, O, 'done', said || lab, 'done');
}
function orderWarDay(S, O) {
  const w = S.wars.find(v => v.id === O.war), G2 = S._g.get(O.g2), nm = G2 ? `«${G2.name}»` : 'врага';
  if (w) return orderSet(S, O, 'work', O.def ? `${nm} идёт на вас войной` : `войско идёт на ${nm}`, 'march');
  const e = S.events.find(ev => ev.t >= O.wt && (ev.type === 'battle' || ev.type === 'ransom') && ev.gs && ev.gs.includes(O.g) && ev.gs.includes(O.g2));
  return orderSet(S, O, 'done', e ? lcFirst(e.text) : 'войско вернулось ни с чем', 'end');
}

/* --- every day: each open order looks at the world --- */
function orderDay1(S, a, O) {
  const g = S._g.get(O.g);
  if (O.k === 'build') return orderBuildDay(S, a, g, O);
  if (O.war != null) return orderWarDay(S, O);
  if (!a) return orderSet(S, O, 'off', 'вас не стало', 'dead');
  if (!g || !g.home || g.dead) return orderSet(S, O, 'off', goneWhy(S, a, O), 'gone');
  if (g.leader !== a.id) { const L = S._a.get(g.leader); return orderSet(S, O, 'off', `вы больше не глава${L ? `: теперь решает ${L.name}` : ''}`, 'notchief'); }
  if (O.k === 'share') return orderShareDay(S, a, g, O);
  if (O.k === 'raid') return orderRaidDay(S, a, g, O);
  if (O.k === 'peace') return orderPeaceDay(S, a, g, O);
}
function ordersDay(S) {
  const H = S.hero; if (!H || !H.orders) return;
  const a = H.dead ? null : S._a.get(H.id) || null;
  for (const O of H.orders) if (O.end == null) orderDay1(S, a, O);
  if (H.build && H.build.o && !orderOpen(S, O => O.n === H.build.o)) H.build = null; // an order that is over holds nothing (a game saved before orderBuilt)
}

/* --- for the page --- */
function heroOrders(S) {
  const H = S.hero; if (!H) return null;
  const v = O => ({ n: O.n, k: O.k, t: O.t, folk: O.folk || 0, what: O.what, rep: O.rep || 0, st: O.st, stWord: O.k === 'share' && O.st === 'work' ? 'в силе' : ORD_ST[O.st], why: O.why, end: O.end, late: O.late ? 1 : 0, at: O.at || null, lost: O.lost ? 1 : 0, hands: O.hands || null, boss: O.boss ? O.boss.name : null, ch: O.ch || O.t, h: O.h.map(([t, st, why]) => ({ t, st, why })) });
  const all = (H.orders || []).map(v), open = all.filter(O => O.end == null).reverse(), closed = all.filter(O => O.end != null).sort((p, q) => q.end - p.end || q.n - p.n);
  // the line for the goal bar: the open order whose state changed last, or one that has just ended
  const fresh = closed.find(O => S.tick - O.end <= 20), top = fresh || open.slice().sort((p, q) => q.ch - p.ch || q.n - p.n)[0] || null;
  // the order the season's work is about already speaks in the season's line
  const T = H.task, cur = T && (T.o || (T.k === 'build' && H.build && H.build.k === T.bk ? H.build.o : null)) || null;
  return { open, closed, line: top ? `${ucFirst(top.what)} — ${top.why}` : '', top: top ? top.n : null, cur };
}
// the season's line for a chief's order: its reason, as in the journal
function orderTail(S, n) { const O = n && orderOpen(S, x => x.n === n); return O ? `${O.what}: ${O.why}` : ''; }
