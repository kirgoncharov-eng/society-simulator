/* ---------- «Соседи»: the life of the village is an occasion to come ----------
   The village lived its life beside the hero: a husband died next door, a house was going up across the lane, two men went
   to law over a furrow — and all the player could do was read a notice over the roof. Now it is an occasion: some days the
   door is open, and the hero may go. He can not go everywhere: whoever has gone to raise a house is on it for ten days (he
   really works there, 40-jobs), whoever sits with a widow is not in his field.
   Three occasions for now: 'grief' (a death in a house), 'build' (a house going up), 'court' (two have been to law).
   What he did is remembered for years and by name: the one he sat with comes and sits with him when his own hour comes; the
   one whose house he raised brings a sack in a hungry year; two whom he reconciled bring others to be reconciled. And the
   friend to whom he did not come does not greet him. The heir is told what his father did.
   The scenes are in 58-scenes-neighbours. Every hook stands behind S.hero.decide and no die of the world is thrown.
   S.hero.near = { n, open: [{ id, k, t, until, w, … }], mem: { id: { k, did, what, t, by?, paid? } }, miss: [{ w, k, what, t, tie, said? }],
     busy: { k, w, t, until, site? } | null, hand: the one who works on the hero's own house, loss: whom the hero has lost, ev, site, peace } */
const NEAR_DAYS = { grief: 16, build: 45, court: 16 }, NEAR_MAX = 4, NEAR_STAY = 3, NEAR_WORK = 10, NEAR_TABLE = 2, NEAR_BREAD = 2.5;
const NEAR_FRESH = 4;             // so many days after a death it is still the burial, later — a house in grief
const NEAR_MISS = 0.05;           // what one who waited for him and waited in vain holds against him
const NEAR_BACK = 60;             // the good is returned not sooner than in so many days
// a deed: how much it weighs in memory; what is said of it (вы / he / she), {ins} {gen} {dat} — the one it was done for
const NEAR_DID = {
  sit: [3, ['сидели', 'сидел', 'сидела'], x => `с {ins}, когда у {gen} ${x.what}`],
  dig: [3, ['копали', 'копал', 'копала'], x => `с {ins} мёрзлую землю, когда у {gen} ${x.what}`],
  loaf: [2, ['принесли', 'принёс', 'принесла'], x => `{dat} хлеб, когда у {gen} ${x.what}`],
  built: [3, ['ставили', 'ставил', 'ставила'], () => 'избу вместе с {ins}'],
  logs: [3, ['отдали', 'отдал', 'отдала'], () => '{dat} свои брёвна на избу'],
  feed: [1, ['кормили', 'кормил', 'кормила'], () => 'тех, кто ставил {dat} избу'],
  peace: [2, ['помирили', 'помирил', 'помирила'], x => `{acc} с ${x.what}`],
  paid: [2, ['вернули', 'вернул', 'вернула'], () => '{dat} проигранное в суде'],
  stood: [2, ['вступились', 'вступился', 'вступилась'], () => 'за {acc} после суда']
};
const nearState = H => H.near || (H.near = { n: 0, open: [], mem: {}, miss: [], busy: null, ev: null, site: null });
const nearFill = (m, t) => t.replace(/\{(gen|dat|acc|ins)\}/g, (_, c) => nameCase(m, SCENE_CASE[c]));
// «вы сидели с Ланой, когда у Ланы умер муж» — and for the heir «ваш отец сидел с Ланой…»
function nearSaid(S, m, x) {
  const D = NEAR_DID[x.did]; if (!D) return '';
  const by = x.by && personOf(S, x.by.id), n = by ? (by.sex === 'f' ? 2 : 1) : 0, text = nearFill(m, D[2](x)).replace(new RegExp(`у ${nameCase(m, 'genitive')} `), `у ${fem(m, 'него', 'неё')} `);
  return `${by ? x.by.w : 'вы'} ${D[1][n]} ${text}`;
}
const nearAgo = d => (d < 25 ? 'на днях' : woodsAgo(d));
const nearDays = n => `${n} ${pl(n, 'день', 'дня', 'дней')}`;
// what the dead was to the one who mourns
const nearRel = (m, d) => (m.spouse === d.id || d.spouse === m.id ? fem(d, 'муж', 'жена') : d.father === m.id || d.mother === m.id ? fem(d, 'сын', 'дочь') : m.father === d.id || m.mother === d.id ? fem(d, 'отец', 'мать') : fem(d, 'брат', 'сестра'));
// why he would be waited for: '' when nobody waits
function nearTie(a, m) {
  if (kin(m, a)) return fem(m, 'он вам родня', 'она вам родня');
  const b = (bondOf(m, a) || [])[0], c = (bondOf(a, m) || [])[0];
  if (b === 'sworn' || c === 'sworn') return 'вы названая родня'; if (b === 'enemy' || b === 'rival') return '';
  if (b === 'friend' || b === 'love') return fem(m, 'он считает вас другом', 'она считает вас другом'); if (b === 'debt') return fem(m, 'он помнит ваше добро', 'она помнит ваше добро');
  return (m.trust[a.id] || 0) >= 0.45 ? fem(m, 'он вам верит', 'она вам верит') : '';
}
const nearFoe = (a, m) => bondW(m, a) < -0.05 || (m.trust[a.id] || 0) < -0.2;
const nearHome = (S, a) => { const g = a && a.group && S._g.get(a.group); return g && g.home && !g.dead ? g : null; };
const nearOwn = (a, m) => !!m && (m.id === a.id || a.spouse === m.id);
function nearAdd(S, H, x) {
  const N = nearState(H); if (N.open.some(o => o.w === x.w && o.k === x.k) || (N.busy && N.busy.w === x.w)) return;
  N.open.push({ id: ++N.n, t: S.tick, until: S.tick + NEAR_DAYS[x.k], ...x });
  // too many at once: whoever waits for him least gives way
  if (N.open.length > NEAR_MAX) { const a = S._a.get(H.id), v = o => (nearTie(a, S._a.get(o.w) || a) ? 2 : 0) + (o.k === 'grief' ? 1 : 0), q = N.open.slice(0, -1).sort((p, r) => v(p) - v(r) || p.t - r.t)[0]; N.open.splice(N.open.indexOf(q), 1); }
}

/* --- what happens beside him --- */
// a death (60-step removeAgent): who mourns, and whether it is the hero himself
function nearDeath(S, d, why) {
  const H = S.hero, a = heroDeciding(S); if (!a || d.id === a.id || why === 'move' || why === 'emigr') return;
  const own = nearOwnLoss(a, d); if (own) { nearLoss(S, H, a, d, own); return; }
  const g = nearHome(S, a); if (!g || d.age < 14) return;
  const here = g.members.map(id => S._a.get(id)).filter(m => m && m.id !== d.id && m.age >= 16 && !nearOwn(a, m) && !unfree(m) && kin(m, d) || m && m.id === d.spouse && !nearOwn(a, m));
  const w = m => (m.id === d.spouse ? 4 : m.father === d.id || m.mother === d.id ? 3 : d.father === m.id || d.mother === m.id ? 2 : 1), m = here.sort((p, q) => w(q) - w(p) || q.age - p.age || p.id - q.id)[0];
  if (!m) return;
  const f = d.sex === 'f', lost = why === 'lostAtSea', verb = lost ? fem(d, 'не вернулся с моря', 'не вернулась с моря') : why === 'war' ? fem(d, 'погиб в бою', 'погибла в бою') : why === 'drown' ? fem(d, 'утонул', 'утонула') : why === 'killed' ? fem(d, 'убит', 'убита') : fem(d, 'умер', 'умерла'), rel = nearRel(m, d);
  nearAdd(S, H, { k: 'grief', w: m.id, d: d.id, what: `${verb} ${rel}`, name: d.name, dat: nameCase(d, 'dative'), age: Math.floor(d.age), f: f ? 1 : 0, lost: lost || why === 'war' ? 1 : 0 });
}
// a child of the village (58-sickkid kidDeath)
function nearKid(S, k, mo, fa, age) {
  const H = S.hero, a = heroDeciding(S); if (!a) return;
  if (k.mo === a.id || k.fa === a.id) { nearLoss(S, H, a, { name: k.name || '', sex: k.sex }, fem(k, 'ваш сын', 'ваша дочь')); return; }
  const g = nearHome(S, a), m = g && [mo, fa].find(p => p && p.group === g.id && !nearOwn(a, p) && !unfree(p)); if (!m) return;
  nearAdd(S, H, { k: 'grief', w: m.id, what: fem(k, 'умер сын', 'умерла дочь'), name: k.name || '', dat: '', age: Math.floor(age), f: k.sex === 'f' ? 1 : 0, kid: 1 });
}
// one of the hero's own: a word for it, or ''
const nearOwnLoss = (a, d) => homeWord(a, d) || ((a.father && a.father === d.father) || (a.mother && a.mother === d.mother) ? fem(d, 'ваш брат', 'ваша сестра') : '') || ((bondOf(a, d) || [])[0] === 'sworn' ? fem(d, 'ваш побратим', 'ваша названая сестра') : '');
function nearLoss(S, H, a, d, own) { const N = nearState(H); N.loss = { t: S.tick, own, name: d.name || '', what: `${fem(d, 'умер', 'умерла')} ${own}${d.name ? ` ${d.name}` : ''}` }; }

/* --- every day of the hero (60-step, before the scenes) --- */
function nearDay(S) {
  const H = S.hero, a = heroDeciding(S); if (!a) return;
  const N = nearState(H), g = nearHome(S, a);
  if (N.busy) nearBusy(S, N, a, g); if (N.hand) nearHand(S, N, a, g);
  // a house is begun, somebody has been to law
  if (g) {
    const st = g.site && g.site.kind === 'house' && g.site.forH ? g.site : null;
    if (st && N.site !== st.id) { N.site = st.id; const m = S._a.get(st.forH), T = H.task; if (m && m.group === g.id && !heroFamily(S, g, a)[1].includes(m) && !unfree(m) && !(T && T.k === 'help' && T.who === m.id)) nearAdd(S, H, { k: 'build', w: m.id, site: st.id, what: `ставит ${nearHouse(st)[1]}` }); }
    if (N.ev == null) N.ev = S.evId || 0;
    else if (N.ev !== S.evId) {
      for (const e of S.events) {
        if (e.id <= N.ev) break; if (!e.court || !e.lose || (e.gs || [])[0] !== g.id || (e.who || []).includes(a.id)) continue;
        const l = S._a.get(e.lose), w = S._a.get(e.who.find(id => id !== e.lose)); if (!l || !w || l.group !== g.id || w.group !== g.id || nearOwn(a, l) || nearOwn(a, w)) continue;
        const J = e.who[2] && S._a.get(e.who[2]), K = COURT_KINDS[e.court]; nearAdd(S, H, { k: 'court', w: l.id, v: w.id, ev: e.id, kind: e.court, J: J ? J.id : null, what: `${fem(l, 'проиграл', 'проиграла')} спор ${K.word}`, about: K.word, how: K.win[e.out] || '' });
      }
      N.ev = S.evId || 0;
    }
  }
  for (const o of N.open.slice()) {
    const m = S._a.get(o.w), shut = !g || !m || m.group !== g.id || (o.k === 'court' && (!S._a.has(o.v) || echoMem(S, `court:${o.ev}`)));
    if (shut) { N.open.splice(N.open.indexOf(o), 1); continue; }
    const over = S.tick > o.until || (o.k === 'build' && !(g.site && g.site.id === o.site)); if (!over) continue;
    N.open.splice(N.open.indexOf(o), 1); nearMiss(S, N, a, m, o);
  }
  if (N.loss && S.tick - N.loss.t > 20) { if (!N.loss.met) nearNobody(S, H, N, a, g); N.loss = null; }
}
const nearHouse = st => (({ hut: ['землянка', 'землянку'], long: ['длинный дом', 'длинный дом'], hall: ['хоромы', 'хоромы'] })[st.hk] || ['изба', 'избу']);
// he did not come: only one who waited holds it against him, and only if he could have come
function nearMiss(S, N, a, m, o) {
  const tie = nearTie(a, m), St = S.stats.near || (S.stats.near = { go: 0, miss: 0, back: 0 });
  if (!tie || o.k === 'court' || awayOf(S, a) || unfree(a) || N.busy || hgrThen(S, o.t)) return; // in the hungry winter everybody buries his own: nobody counts who came
  St.miss++; bump(m, a, -NEAR_MISS); N.miss = N.miss.filter(q => q.w !== m.id).concat({ w: m.id, k: o.k, what: o.what, t: S.tick, tie }).slice(-10);
}
// he is with a neighbour: his own work stands, and on a building he really works
function nearBusy(S, N, a, g) {
  const B = N.busy, T = S.hero.task, st = g && g.site;
  if (T && T.days > 0) T.days--;
  const over = S.tick >= B.until || !g || a.war || a.car || (B.site && !(st && st.id === B.site));
  if (!over) { if (B.site) nearJob(S, g, a); return; }
  N.busy = null; if (B.site && g && a.job === 'build') { if (T) heroTaskJob(S, g); if (a.job === 'build' && !(T && ['roof', 'help'].includes(T.k))) a.job = 'gather'; }
}
// a watch or the water is not left without anybody: another takes it (58-season, dutySub)
const nearDuty = a => a.job === 'guard' || a.job === 'water';
function nearJob(S, g, a) {
  if (a.job === 'build') return;
  if (nearDuty(a)) { const m = dutySub(S, g, a); if (!m) return; m.job = a.job; if (m.load > 0 && m.lk) { addStock(g, m.lk, m.load); m.load = 0; m.haul = false; m.lk = null; } }
  if (a.load > 0 && a.lk) { addStock(g, a.lk, a.load); a.load = 0; a.haul = false; a.lk = null; }
  a.job = 'build';
}
// …and one who pays him back works on his
function nearHand(S, N, a, g) {
  const m = S._a.get(N.hand.w), st = g && g.site;
  if (!m || !g || m.group !== g.id || m.war || m.car || S.tick >= N.hand.until || !(st && st.id === N.hand.site)) { if (m && g && m.group === g.id && m.job === 'build') m.job = 'gather'; N.hand = null; return; }
  if (!nearDuty(m)) nearJob(S, g, m);
}
// the hero's own grief, and the one he once did not come to passes by
function nearNobody(S, H, N, a, g) {
  const q = g && N.miss.filter(x => x.k === 'grief').reverse().find(x => { const m = S._a.get(x.w); return m && m.group === g.id && (m.trust[a.id] || 0) < 0.4; }); if (!q) return;
  const m = S._a.get(q.w); N.miss.splice(N.miss.indexOf(q), 1);
  heroLife(S, 'near', `${m.name} не заходит к ${nameCase(a, 'dative')} в дни горя`, { who: [m.id], gs: [g.id], x: a.x, y: a.y, you: `${m.name} проходит мимо вашего двора и не заходит. Вы в ${fem(m, 'его', 'её')} дом тогда тоже не зашли`, why: sent([`у ${nameCase(m, 'genitive')} ${nearAgo(S.tick - q.t)} ${q.what}, и вы не пришли`]) });
}

/* --- he goes --- */
function nearWhy(S, a, o) {
  if (unfree(a)) return 'вы не вольны ходить, куда хотите';
  const N = S.hero.near, me = awayOf(S, a), m = S._a.get(o.w); if (me) return `вы сами ${me}`; if (!m) return 'этого человека уже нет';
  if (tableOn(S)) return 'сейчас вам не до соседей';
  if (N.busy) { const b = S._a.get(N.busy.w), n = Math.max(1, N.busy.until - S.tick); return `вы ещё ${nearDays(n)} ${N.busy.site ? 'на срубе' : 'в доме'} у ${b ? nameCase(b, 'genitive') : 'соседей'}`; }
  if ((S.hero.asks || []).some(x => !x.side)) return 'сначала ответьте тому, кто уже ждёт';
  const away = awayOf(S, m); if (away) return `${m.name} сейчас ${away}`;
  return '';
}
function nearCmd(S, o) {
  const a = heroDeciding(S), N = a && S.hero.near, x = N && N.open.find(q => q.id === o.id); if (!a || a.id !== o.by) return { ok: false, why: 'это решает сам герой' };
  if (!x) return { ok: false, why: 'поздно: там управились без вас' };
  const no = nearWhy(S, a, x); if (no) return { ok: false, why: no };
  const def = SCENES[`near.${x.k}`], sc = sceneOpen(S, def, nearCtx(S, a, x), a, 1); if (!sc) return { ok: false, why: 'поздно: там управились без вас' };
  sc.work = 1; N.open.splice(N.open.indexOf(x), 1); if (x.k === 'court') S.scenes.mem[`court:${x.ev}`] = 1; // the loser has been heard: he does not come by himself (58-scenes-mir)
  const St = S.stats.near || (S.stats.near = { go: 0, miss: 0, back: 0 }); St.go++; St[x.k] = (St[x.k] || 0) + 1;
  return { ok: true, scene: sc.id };
}

/* --- the memory --- */
function nearKeep(S, id, did, x) {
  const N = nearState(S.hero), old = N.mem[id]; if (!NEAR_DID[did] || (old && !old.paid && NEAR_DID[old.did][0] > NEAR_DID[did][0])) return;
  N.mem[id] = { did, what: x || '', t: S.tick }; N.miss = N.miss.filter(q => q.w !== id);
}
// who would return it now: the weightiest deed first, then the oldest
function nearOwed(S, a, dids, f) {
  const N = S.hero.near, g = nearHome(S, a); if (!N || !g) return null;
  return Object.keys(N.mem).map(id => ({ m: S._a.get(+id), x: N.mem[id] })).filter(({ m, x }) => m && m.group === g.id && !x.paid && (!dids || dids.includes(x.did)) && S.tick - x.t >= NEAR_BACK && !nearFoe(a, m) && !unfree(m) && !awayOf(S, m) && !nearOwn(a, m) && (!f || f(m, x)))
    .sort((p, q) => NEAR_DID[q.x.did][0] - NEAR_DID[p.x.did][0] || p.x.t - q.x.t || p.m.id - q.m.id)[0] || null;
}
// the heir is told what his father did, and it is returned to him (58-kin heroInherit)
function nearInherit(S, H0, H) {
  const N = H0.near, d = personOf(S, H0.id), a = S._a.get(H.id); if (!N || !d || !a) return;
  const w = a.father === d.id ? 'ваш отец' : a.mother === d.id ? 'ваша мать' : d.name, M = nearState(H); M.n = N.n;
  for (const id in N.mem) if (+id !== a.id && !N.mem[id].paid && NEAR_DID[N.mem[id].did][0] > 1) M.mem[id] = { ...N.mem[id], by: N.mem[id].by || { id: d.id, w } };
}

/* --- the door: ['near', mode, x, y] --- */
function nearDo(S, sc, mode, x, y) {
  const H = S.hero, a = S._a.get(H.id), N = nearState(H), g = S._g.get(sc.g), c = sc.c, m = S._a.get(sc.cast[x] ?? sc.cast.w); if (!a || !g) return;
  if (mode === 'stay') { // three days in the house of grief: at the grave while it is fresh, then by the hearth
    const h = houseOf(g, m.house) || g.home, r = m.rite && S.tick < m.rite.until ? m.rite : { x: h.x, y: h.y };
    N.busy = { k: 'grief', w: m.id, t: S.tick, until: S.tick + NEAR_STAY }; a.rite = { x: r.x, y: r.y, until: S.tick + NEAR_STAY };
  } else if (mode === 'work') { N.busy = { k: 'build', w: m.id, t: S.tick, until: S.tick + NEAR_WORK, site: c.site }; nearJob(S, g, a); }
  else if (mode === 'logs') { const v = Math.min(3, H.logs || 0); H.logs -= v; g.wood += v; }
  else if (mode === 'keep') nearKeep(S, m.id, y, y === 'peace' ? nameCase(S._a.get(sc.cast[x === 'w' ? 'l' : 'w']) || m, 'instrumental') : c.what);
  else if (mode === 'peace') N.peace = { t: S.tick, n: ((N.peace || {}).n || 0) + 1, w: m.name };
  else if (mode === 'paid') { const q = N.mem[m.id]; if (q) q.paid = S.tick; if (N.loss) N.loss.met = 1; const St = S.stats.near || (S.stats.near = { go: 0, miss: 0, back: 0 }); St.back++; }
  else if (mode === 'hand') N.hand = { w: m.id, site: g.site && g.site.id, until: S.tick + NEAR_WORK };
  else if (mode === 'said') { const q = N.miss.find(q => q.w === m.id); if (q) N.miss.splice(N.miss.indexOf(q), 1); }
}
function nearGives(S, sc, e, add) { // the same in plain words (58-scenes-plain)
  const k = e[1], T = S.hero.task;
  if (k === 'stay' || k === 'work') add(`${T ? 'своё дело встанет на' : 'займёт'} ${nearDays(k === 'stay' ? NEAR_STAY : NEAR_WORK)}`, 'pay');
  else if (k === 'logs') add('−3 воза ваших брёвен', 'pay'); else if (k === 'hand') add(`${nearDays(NEAR_WORK)} работы на вашей избе`, 'gain');
  if (k === 'work') add('изба встанет быстрее', 'good');
}

/* --- the view: for the notices over the houses, the list of doings and the checks --- */
function heroNear(S) {
  const a = heroDeciding(S), N = a && S.hero.near, g = nearHome(S, a); if (!N || !g) return null;
  const at = (m, o) => { const p = (o.k === 'build' && g.site && g.site.id === o.site && g.site) || houseOf(g, m.house) || g.home; return { x: p.x, y: p.y }; };
  const say = (m, o) => (o.k === 'grief' ? `У ${nameCase(m, 'genitive')} ${o.what}` : o.k === 'build' ? `${m.name} ${o.what}` : `${m.name} ${o.what}`);
  return { open: N.open.filter(o => S._a.has(o.w) && (o.k !== 'court' || S._a.has(o.v))).map(o => { const m = S._a.get(o.w); return { id: o.id, k: o.k, who: o.w, w2: o.v || null, t: o.t, until: o.until, left: Math.max(0, o.until - S.tick), tie: nearTie(a, m), foe: nearFoe(a, m), name: o.name || '', kid: o.kid || 0, text: say(m, o), no: nearWhy(S, a, o), ...at(m, o) }; }),
    busy: N.busy ? { ...N.busy, left: Math.max(0, N.busy.until - S.tick) } : null, mem: Object.keys(N.mem).filter(id => S._a.has(+id)).map(id => ({ id: +id, ...N.mem[id], said: nearSaid(S, S._a.get(+id), N.mem[id]) })), miss: N.miss.slice() };
}
// for the checks: an occasion that has just happened in the hero's village, and a return that is due
function nearStage(S, k, x = {}) {
  const a = heroDeciding(S), g = nearHome(S, a); if (!g) return null; const N = nearState(S.hero); N.open = []; N.busy = null;
  const L = g.members.map(id => S._a.get(id)).filter(m => m && m.age >= 18 && !nearOwn(a, m) && !kin(m, a) && !unfree(m) && !awayOf(S, m)); if (L.length < 3) return null;
  const m = S._a.get(x.w) || L[0], o = L.find(q => q !== m);
  if (k === 'grief') nearAdd(S, S.hero, { k, w: m.id, what: 'умер муж', name: 'Борис', dat: 'Борису', age: 41, f: 0 });
  else if (k === 'build') { if (!g.site || g.site.kind !== 'house') return null; g.site.forH = m.id; nearAdd(S, S.hero, { k, w: m.id, site: g.site.id, what: 'ставит избу' }); }
  else if (k === 'court') nearAdd(S, S.hero, { k, w: m.id, v: o.id, ev: -1, kind: 'mezha', J: g.leader === a.id ? null : g.leader, what: `${fem(m, 'проиграл', 'проиграла')} спор о меже`, about: 'о меже', how: COURT_KINDS.mezha.win.old });
  else if (k === 'loss') nearLoss(S, S.hero, a, { name: 'Мирра', sex: 'f' }, 'ваша мать');
  return { w: m.id, v: o.id, id: N.n };
}
