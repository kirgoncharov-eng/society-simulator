/* ---------- «Девять дней»: who did it (docs/NINE_DAYS.md) ---------- */
// Somebody has harmed the hero in the night. Four people had a reason; on the ninth day, before everyone, he names one.
// - The loss is real, so are the people, their grudges, trust and houses. The marks, the alibis and the hidden truth are
//   dealt by the die of drama. S.hero.nine exists only after nineBegin.
// - The marks. Each of the four has three plain features that all can see (feet, hand, dog…). Any two of them differ in two
//   features out of three, so three true marks point at one person, and one false mark points at nobody: then the player
//   sees that somebody lies, and must find where.
// - The marks tell who was there. Only his own words tell why: one of the truths is that he came to help.
// - Seven days, one deed a day. What is meant for the night is seen in the morning, but not by whom.
// - nineView never tells what the player has not found out.
const NINE_LAST = 8, NINE_NEED = 6, NINE_TOP = 8, NINE_ASKS = [3, 5, 6], NINE_COOL = 360 * 6, NINE_CODES = [[0, 0, 0], [0, 1, 1], [1, 0, 1], [1, 1, 0]];
const nineW = S => (S.hero && S.hero.nine) || null;
const nineOn = S => { const W = nineW(S); return !!(W && W.ph !== 'end' && W.a === S.hero.id && S._a.has(W.a)); };
const nineT = (s, x, m) => wooT(typeof s === 'function' ? s(x) : s, { a: x.a, b: x.v || x.a }, m || x.q || x.w);

/* --- whom it can be about --- */
function nineCast(S, a, v, ask) { // ask — only «is it possible»: no die is thrown
  const g = S._g.get(a.group), R = q => ask ? 0 : dramaRoll(S, `nine:${a.id}:${S.tick}:${q}`), near = id => id === a.spouse || id === a.mother || id === a.father;
  const own = g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m !== v && m.age >= 16 && m.age < 70 && !m.captive && !near(m.id) && m.mother !== a.id && m.father !== a.id && m.id !== g.leader);
  if (own.length < 6) return null;
  const sore = m => { const b = bondOf(m, a) || bondOf(a, m); return (b && b[0] === 'enemy' ? 3 : b && b[0] === 'rival' ? 2 : 0) + Math.max(0, -(m.trust[a.id] || 0)) * 2 + ((S.hero.woos || []).some(q => q.r === m.id) ? 1.5 : 0) + R('sus') * 0.9; };
  const warm = m => (a.trust[m.id] || 0) + (m.trust[a.id] || 0) + bondW(a, m);
  const l = own.slice().sort((p, q) => p.id - q.id).map(m => [m, sore(m), warm(m)]), pal = l.slice().sort((p, q) => q[2] - p[2] || p[0].id - q[0].id)[0][0];
  const foes = l.filter(q => q[0] !== pal).sort((p, q) => q[1] - p[1]).slice(0, 3).map(q => q[0]), sus = [pal, ...foes], rest = own.filter(m => !sus.includes(m) && m.age >= 18);
  const w = rest.sort((p, q) => q.age - p.age || p.id - q.id)[0]; return w ? { sus, pal, w, rest: rest.filter(m => m !== w) } : null;
}
// a barn is burnt only to one who has a barn: a store-room by the house (54-yards) or his own larder (58-raise)
const nineBarn = a => !!a.store && a.wealth >= 6;
// may it begin now? kind: barn (needs a barn and grain in it), beat (needs somebody dear), kin (a real death, called by nineGrief)
function nineCan(S) {
  const a = heroDeciding(S), g = a && a.group && S._g.get(a.group), H = S.hero; if (!a || !g || !g.home || g.leader === a.id || a.age < 17 || tableOn(S)) return null;
  const last = (H.nines || [])[(H.nines || []).length - 1]; if (last && S.tick - last.t < NINE_COOL) return null;
  const dear = nineDear(S, a); return nineBarn(a) && nineCast(S, a, null, 1) || dear && nineCast(S, a, dear, 1) ? { ok: true } : null; // the beaten one is no suspect: in a small village that may leave too few
}
const nineDear = (S, a) => { const g = S._g.get(a.group), l = g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.age >= 14 && m.id !== g.leader); return l.filter(m => m.id === a.spouse || kin(m, a) || (a.trust[m.id] || 0) > 0.35).sort((p, q) => (q.id === a.spouse) - (p.id === a.spouse) || (a.trust[q.id] || 0) - (a.trust[p.id] || 0) || p.id - q.id)[0] || null; };

// what the world really has between them, the strongest first; a suspect takes the first one nobody else has taken
const NINE_TIMES = ['', '', 'два раза', 'три раза', 'четыре раза', 'пять раз'];
function nineFacts(S, a, m) {
  const l = [], g = S._g.get(a.group), L = S._a.get(g.leader), H = S.hero, b = bondOf(m, a), push = (k, o) => l.push({ k, ...o }), kids = id => (S.kids || []).some(k => k.mo === id || k.fa === id), year = 360, T = m.trust[a.id] || 0;
  if (b && ['enemy', 'rival'].includes(b[0]) && typeof b[3] === 'string' && b[3]) push('old', { w: b[3] });
  if ((S.oaths || []).some(o => o.by === a.id && o.to === m.id && o.st === 'broken')) push('word');
  if ((S.oaths || []).some(o => o.by === m.id && o.to === a.id && o.k === 'grain' && o.st === 'open')) push('owe');
  if (H.task && H.task.k === 'canvass' && L) { if (goalOf(m, 'power')) push('seat'); else if (m.patron === L.id || kin(m, L) || (m.trust[L.id] || 0) > 0.5 && (m.trust[L.id] || 0) > T) push('side', { w: nameCase(L, 'genitive'), p: fem(L, 'него', 'неё') }); }
  if ((m.bio || []).some(q => q[1] === 'childDied' && S.tick - q[0] < 3 * year) && kids(a.id)) push('child');
  const w = a.spouse && S._a.get(a.spouse); if (w && w.sex !== m.sex && !m.spouse && m.age >= 18 && !kin(m, w) && (m.trust[w.id] || 0) > 0.35) push('love', { w: nameCase(w, 'accusative') });
  if (b && b[0] === 'debt') push('debt');
  if (T < -0.08) push('cold');
  const n = Math.min(5, Math.floor(a.wealth / Math.max(1, m.wealth))); if (a.wealth >= 8 && n >= 2) push('rich', { n: NINE_TIMES[n] });
  else if (a.wealth >= 4 && m.wealth < 1) push('empty');
  if (m.lodger && hasOwnRoof(S, g, heroFamily(S, g, a)[1])) push('roof');
  if (a.faith && m.faith && a.faith !== m.faith) push('god');
  if ((a.status || 0) > 4 && (a.status || 0) > 1.6 * (m.status || 0) && (m.ambition || 0) > 0.45) push('heard');
  if (m.age - a.age >= 12 && (a.status || 0) > (m.status || 0)) push('young');
  return l;
}

/* --- the deal --- */
function nineBegin(S, o = {}) {
  if (!nineCan(S)) return { ok: false, why: 'сейчас это не может начаться' };
  const H = S.hero, a = S._a.get(H.id), g = S._g.get(a.group), n = (H.nines || []).length, R = q => dramaRoll(S, `nine:${a.id}:${n}:${S.tick}:${q}`), D = (q, l) => l[Math.floor(R(q) * l.length)];
  const dear = nineDear(S, a), kinds = [...(nineBarn(a) ? ['barn'] : []), ...(dear && nineCast(S, a, dear, 1) ? ['beat'] : [])], kind = o.dead ? 'kin' : kinds.includes(o.kind) ? o.kind : D('kind', kinds); if (!kind) return { ok: false, why: 'нечего терять' };
  const v = kind === 'beat' ? dear : null, T = nineCast(S, a, v); if (!T) return { ok: false, why: 'слишком мало людей' };
  const past = (H.nines || []).map(q => q.twist), all = ['plain', 'plant', 'shield', 'friend', 'tried'].filter(q => q !== past[past.length - 1]), twist = all.includes(o.twist) ? o.twist : D('twist', all);
  const mix = (l, q) => l.map(m => [R(q), m]).sort((p, r) => p[0] - r[0]).map(r => r[1]), sus = mix(T.sus, 'mix');
  // whose hand it was: the friend, or one of the other three; a witness covers the one dearest to him
  const foes = sus.filter(m => m !== T.pal), w = T.w, c = twist === 'friend' ? T.pal : twist === 'shield' ? foes.slice().sort((p, q) => (w.trust[q.id] || 0) + (kin(p, w) ? -1 : 0) - (w.trust[p.id] || 0) - (kin(q, w) ? -1 : 0) || p.id - q.id)[0] : D('who', twist === 'tried' ? sus : foes);
  const signs = [D('s0', ['foot', 'hand']), D('s1', ['dog', 'limp']), D('s2', ['tall', 'coat'])], mask = signs.map((_, i) => R(`m${i}`) < 0.5 ? 1 : 0), code = {}, codes = mix(NINE_CODES, 'code');
  sus.forEach((m, i) => { code[m.id] = codes[i].map((b, k) => b ^ mask[k]); });
  const fake = twist === 'plant' ? (R('fake') < 0.5 ? 0 : 1) : twist === 'shield' ? 2 : -1, temper = wnTempers(S, sus, 1), red = D('red', sus.filter(m => m !== c)), why = {}, pool = mix(Object.keys(NINE_WHY).filter(k => !['forgot', 'shade'].includes(k)), 'why');
  { const said = new Set(); for (const m of [...foes, T.pal]) { const l = nineFacts(S, a, m), y = l.find(q => !said.has(q.k)) || (m === T.pal ? null : l.find(q => q.k === 'old')); if (y) said.add(y.k); why[m.id] = { ...(y || { k: m === T.pal ? D('pal', ['forgot', 'shade']) : pool.pop() }), ...(m === T.pal ? { hid: 1 } : {}) }; } }
  { const l = mix(sus.filter(m => m !== T.pal && why[m.id].k !== 'old'), 'hid'); if (l.length) why[l[0].id].hid = 1; }
  const lost = kind === 'barn' ? Math.round(a.wealth * 0.45 * 10) / 10 : 0; if (lost) a.wealth -= lost;
  const con = {}, homes = T.rest.concat(w); for (const m of sus) con[m.id] = homes.slice().sort((p, q) => Math.hypot(p.x - m.x, p.y - m.y) - Math.hypot(q.x - m.x, q.y - m.y) || p.id - q.id)[sus.indexOf(m) % Math.min(3, homes.length)].id;
  const N = {}; for (const m of [a, v, w, ...sus, ...Object.values(con).map(id => S._a.get(id))]) if (m) N[m.id] = { name: m.name, sex: m.sex }; if (o.dead) N[o.dead.id] = { name: o.dead.name, sex: o.dead.sex };
  const W = H.nine = { v: 1, t0: S.tick, at: S.tick, a: a.id, g: g.id, kind, how: o.how || '', hurt: v ? v.id : o.dead ? o.dead.id : 0, lost, N, sus: sus.map(m => m.id), w: w.id, con, code, signs, fake, twist, c: c.id, red: red.id, rk: D('rk', Object.keys(NINE_RED)), why, temper,
    got: [1, 0, 0], chk: [0, 0, 0], was: {}, eyes: {}, tip: {}, pal: T.pal.id, q: [], day: 2, bel: 2 + ((a.rep || 0) > 0.2 ? 1 : 0) - ((a.rep || 0) < -0.2 ? 1 : 0), old: 0, mute: 0, gone: 0, sack: 0, kT: 0, ph: 'day', plan: null, plans: [], log: [], res: null, cold: g && S.tick % 360 < 95 ? 1 : 0 };
  // the nights: the marks go first, then what the guilty one does; one night is always calm
  const foul = mix(['hush', 'rumor', 'sack'], 'pl'), run = R('run') < 0.45 ? c.id : red.id, sq = R('sack') < 0.4 && twist !== 'tried' ? c.id : D('sq', sus.filter(m => m !== c)).id;
  W.plans = ['calm', 'snow', ...foul, R('fl') < 0.6 ? 'flee' : 'calm', 'calm']; W.run = run; W.sq = sq; if (R('early') < 0.4) [W.plans[0], W.plans[1]] = ['snow', 'calm'];
  const held = { t: S.tick, key: H.task ? H.task.key : null, asks: (H.asks || []).slice() }; if (held.asks.length) H.held = held; H.asks = [];
  (H.nines || (H.nines = [])).push({ t: S.tick, kind, twist, how: '' }); W.plan = W.plans[0]; if (o.wait) paceNote(S); else H.stopT = S.tick; // wait: it has come to him unasked, and the page has stopped the clock
  // the world knows of it at once: the chronicle, his life, and the one who lies there
  const x = nineX(S, W, 0), text = kind === 'barn' ? `Ночью у ${wG(a)} сгорел амбар: дверь подпёрли снаружи` : kind === 'beat' ? `${wA(v)} находят утром без памяти: ${fem(v, 'его', 'её')} ударили` : `${a.name} не верит, что ${o.dead.name} ${fem(o.dead, 'умер сам', 'умерла сама')}`;
  const ev = note(S, 'case', text, a.x, a.y, g.hue, { who: [a.id, ...(v ? [v.id] : [])], gs: [g.id] }); bio(S, a, 'case', kind === 'barn' ? `Ночью сожгли амбар: пропало ${fmtM(lost)} зерна` : kind === 'beat' ? `Ночью ударили ${wA(v)}` : `Узнаёт: ${x.whom.replace('кто убил', 'кто-то убил')}`, ev.id);
  if (v) { v.energy = clamp((v.energy || 0.5) - 0.35, 0.12, 1); bio(S, v, 'case', `Находят без памяти: ${fem(v, 'ударили', 'ударили')} ночью`, ev.id); }
  if (o.wait) W.ph = 'new';
  return { ok: true };
}
/* --- how it comes to him in the campaign --- */
// Blood revenge never came to a hero by itself (measured: no case in 343 years of life), so the harm is dealt by the die of
// drama: about once in a year and a half after his first year and a half, then not for six years. A real death of somebody
// dear, by water or by illness, may turn out to be no accident.
const NINE_AGE = 540, NINE_ODDS = 0.07;
function nineGrief(S, m, why) { const a = heroDeciding(S); if (a && m !== a && (why === 'drown' || why === 'sick') && kin(m, a)) S.hero.grief = { id: m.id, name: m.name, sex: m.sex, how: why, t: S.tick }; }
function nineComes(S) {
  const H = S.hero, a = heroDeciding(S), age = S.tick - H.since; if (!a || !a.group || age < NINE_AGE / 2) return;
  const G = H.grief, sad = G && S.tick - G.t >= 4 && S.tick - G.t <= 14 && dramaRoll(S, `nine:grief:${G.id}`) < 0.5, due = !sad && age >= NINE_AGE && (S.tick + a.id * 7) % 30 === 0 && dramaRoll(S, `nine:come:${a.id}:${S.tick}`) < NINE_ODDS;
  if (!sad && !due || a.captive || (H.asks || []).some(q => !q.side) || (H.woo && S.tick - H.woo.at < 60) || (H.winter && S.tick - (H.winter.at || H.winter.t0 || 0) < 60)) return;
  const g = S._g.get(a.group); if (!g || g.sick || !paceMay(S, 'plain') || !nineCan(S)) return;
  nineBegin(S, { wait: 1, ...(sad ? { dead: G, how: G.how } : {}) });
}
function nineX(S, W, qid, more) {
  const p = id => id ? S._a.get(id) || { id, gone: 1, trust: {}, wealth: 0, ...W.N[id] } : null, C = NINE_CASE[W.kind], a = p(W.a), v = p(W.hurt), q = p(qid), w = p(W.w);
  const x = { a, v, q, w, c: q && W.con[q.id] ? p(W.con[q.id]) : null, lost: W.lost, how: W.how, cold: W.cold, ...more }, T = s => nineT(s, x, q || w);
  x.at = T(C.at); x.whom = T(C.whom); x.thing = T(C.thing); x.found = T(C.found); x.lie = T(C.lie); x.lieT = T(C.lieT); x.self = T(C.self); x.did = q ? fem(q, ...C.did) : ''; if (q && W.why[q.id]) x.why = nineWhy(W, x); return x;
}
const nineWhy = (W, x) => { const y = W.why[x.q.id]; return y.t || nineT(NINE_TRUE[y.k] ? NINE_TRUE[y.k](y) : NINE_WHY[y.k], x, x.q); };
const nineSay = (S, W, f, qid, m, more) => { const x = nineX(S, W, qid, more); return nineT(f, x, m || x.q || x.w); };
const nineTrue = (W, i) => W.code[W.c][i], nineSeen = (W, i) => W.chk[i] ? nineTrue(W, i) : nineTrue(W, i) ^ (W.fake === i ? 1 : 0); // the face the player sees now
const nineFace = (W, i, bit, m) => { const v = NINE_SIGN[W.signs[i]].v[bit]; return Array.isArray(v) ? fem(m, ...v) : v; };
const nineFit = (W, id) => W.signs.map((_, i) => W.got[i] ? (W.code[id][i] === nineSeen(W, i) ? 1 : -1) : 0);
const nineOpen = (W, id) => !W.why[id].hid || W.old;

/* --- the deeds of a day --- */
function nineActs(S, W, who) {
  if (W.ph !== 'day') return [];
  const out = [], x = nineX(S, W, W.sus.includes(who) ? who : 0), add = o => out.push({ to: who, ...o, label: nineT(o.label, x, x.q || x.w), note: o.note ? nineT(o.note, x, x.q || x.w) : '' });
  if (who === 'place') {
    if (!W.got[1] && !W.lost1) add({ op: 'look', label: 'Осмотреть всё ещё раз', note: 'найдёте вторую примету' });
    for (const i of [0, 1]) if (W.got[i] && !W.chk[i]) add({ op: `chk${i}`, label: `Проверить примету: ${NINE_SIGN[W.signs[i]].n.toLowerCase()}`, note: 'узнаете, не подстроено ли это' });
    if (W.sack && !W.sackK) add({ op: 'chks', label: 'Проверить находку', note: 'узнаете, не подбросили ли её' });
  } else if (who === 'home') {
    if (W.plan === 'rumor') add({ op: 'well', label: 'Ответить на слух у колодца', note: 'слух умрёт сегодня же' });
    add({ op: 'guard', label: 'Не спать и караулить', note: W.plan === 'sack' ? 'увидите, кто ходит ночью' : 'если ночью никто не придёт, день пропадёт' });
  } else if (who === W.w) {
    if (x.w.gone) return out;
    if (!W.got[2] && !W.mute) add({ op: 'ask', label: `Расспросить ${wA(x.w)}`, note: '{видел|видела} кого-то той ночью: это третья примета' });
    if (W.got[2] && !W.chk[2]) add({ op: 'chk2', label: `Проверить, могл${fem(x.w, '', 'а')} ли ${x.w.name} это видеть`.replace('могл ', 'мог '), note: 'узнаете, правду ли вам сказали' });
    if (!W.old && W.sus.some(id => W.why[id].hid)) add({ op: 'old', label: 'Спросить, кто на вас в обиде', note: 'узнаете, у кого была причина' });
    if (W.plan === 'hush' && !out.length) add({ op: 'sit', label: 'Посидеть рядом до темноты', note: '{его|её} не тронут' });
  } else if (W.sus.includes(who) && who !== W.gone) {
    if (W.plan === 'run' && who === W.c) add({ op: 'hold', label: 'Сторожить у {его|её} двери', note: '{он|она} не уйдёт, и люди увидят, что вы не шутите' });
    if (!W.was[who]) add({ op: 'was', label: `Узнать, где {был|была} той ночью`, note: `спросите не {его|её}, а соседей` });
    if (!W.eyes[who]) for (const k of Object.keys(NINE_WAY)) add({ op: k, label: NINE_WAY[k].l, group: 'eyes' });
  }
  return out;
}
const nineBel = (W, d, fx) => { const v = clamp(W.bel + d, 0, NINE_TOP); if (v !== W.bel) { fx.push({ bel: v - W.bel }); W.bel = v; } };
// does this way open this person? a stubborn one yields only to a proof
const nineKey = (W, id, op) => NINE_TEMPER[W.temper[id]].way === op && (W.temper[id] !== 'loyal' || W.was[id] === 'no');
function nineAct(S, o) {
  const W = nineW(S); if (!nineOn(S)) return { ok: false, why: 'сейчас искать некого' }; W.at = S.tick;
  if (W.ph === 'name') return nineName(S, W, o); if (W.ph === 'talk') return nineReply(S, W, o); if (W.ph === 'judge') return nineJudge(S, W, o);
  if (W.ph === 'ask') return nineAnswer(S, W, o);
  if (W.ph === 'new') { if (o.op === 'leave') return nineEnd(S, W, 'leave'); if (o.op !== 'seek') return { ok: false, why: 'сначала решите, искать ли' }; W.ph = 'day'; return { ok: true, table: 1 }; }
  if (W.ph !== 'day') return { ok: false, why: 'день кончился' };
  if (o.op === 'early') { if (!nineEarly(W)) return { ok: false, why: 'рано: людей созывают не раньше пятого дня' }; W.ph = 'name'; W.plan = null; return { ok: true, name: 1 }; }
  const A = nineActs(S, W, o.to).find(q => q.op === o.op); if (!A) return { ok: false, why: 'сейчас так не сделать' };
  const x = nineX(S, W, W.sus.includes(o.to) ? o.to : 0), fx = [], a = x.a, q = x.q, say = (f, m, more) => nineSay(S, W, f, q ? q.id : 0, m, more), res = { ok: true, op: o.op, title: A.label, text: '', fx, who: q ? q.id : o.to === W.w ? W.w : 0 };
  const find = i => { W.got[i] = 1; fx.push({ sign: i, text: nineFace(W, i, nineSeen(W, i), { sex: 'm' }) }); };
  const chk = i => { const was = nineSeen(W, i), no = W.fake === i; W.chk[i] = 1; fx.push(no ? { fake: i, text: nineFace(W, i, nineSeen(W, i), { sex: 'm' }) } : { sure: i, text: nineFace(W, i, was, { sex: 'm' }) }); return [no, was]; };
  if (o.op === 'look') { find(1); res.text = say(NINE_SIGN[W.signs[1]].f[nineSeen(W, 1)]); }
  else if (o.op === 'chk0' || o.op === 'chk1') { const i = +o.op[3], [no, was] = chk(i), G = NINE_SIGN[W.signs[i]]; res.text = say(no ? G.no[was] : G.ok); }
  else if (o.op === 'ask') { find(2); res.text = say(NINE_SIGN[W.signs[2]].f[nineSeen(W, 2)], x.w); }
  else if (o.op === 'chk2') { const [no] = chk(2); res.text = say(no ? NINE_WIT.no : NINE_WIT.ok, x.w); if (no) W.kW = 1; }
  else if (o.op === 'old') { W.old = 1; res.text = say(NINE_DO.old, x.w); for (const id of W.sus) if (W.why[id].hid) fx.push({ why: id, text: nineSay(S, W, y => `${y.q.name}: ${y.why}`, id) }); }
  else if (o.op === 'hold') { W.held = 1; nineBel(W, 1, fx); res.text = say(NINE_DO.hold); }
  else if (o.op === 'chks') { W.sackK = 1; const no = nineSham(W); res.text = say(no ? NINE_DO.sham : NINE_DO.real); fx.push({ found: W.sack, no: no ? 1 : 0, text: W.N[W.sack].name }); if (no) nineBel(W, 1, fx); }
  else if (o.op === 'sit') res.text = nineSay(S, W, NINE_PLAN.hush.b, 0, x.w);
  else if (o.op === 'well') res.text = say(NINE_DO.well);
  else if (o.op === 'guard') {
    if (W.plan === 'sack' || W.plan === 'hush') { // the shadow gives away one feature more, and it cannot be a false one
      const i = [2, 1, 0].find(k => !W.got[k]) ?? [2, 1, 0].find(k => !W.chk[k]); res.text = say(NINE_DO.caught);
      if (W.twist === 'tried') { res.text += ' Это чужой: он пришёл за зерном, а не к вам.'; }
      else if (i !== undefined) { W.got[i] = W.chk[i] = 1; fx.push({ sure: i, text: nineFace(W, i, nineTrue(W, i), { sex: 'm' }) }); }
    } else res.text = say(NINE_DO.guard);
  } else if (o.op === 'was') {
    const no = q.id === W.c || q.id === W.red, l = NINE_WAS[no ? 'no' : 'ok']; W.was[q.id] = no ? 'no' : 'ok'; res.text = say(l[(W.t0 + W.sus.indexOf(q.id)) % l.length], x.c); fx.push({ was: q.id, no: no ? 1 : 0, text: q.name });
  } else { // eye to eye: one talk with each, and the way must be right
    const hit = nineKey(W, q.id, o.op), base = NINE_WAY[o.op] ? o.op : 'soft';
    if (!hit) { W.eyes[q.id] = 'shut'; res.text = say(NINE_EYES.shut[base]); fx.push({ shut: q.id, text: q.name }); if (q.id !== W.c) nineBel(W, -1, fx); if (!q.gone) bump(q, a, -0.12); }
    else if (q.id === W.c) { if (W.twist === 'tried') { W.eyes[q.id] = 'tried'; W.kT = 1; res.text = say(NINE_EYES.tried[base]); fx.push({ tried: q.id, text: q.name }); } else { W.eyes[q.id] = 'slip'; res.text = say(NINE_EYES.slip[base]); fx.push({ slip: q.id, text: q.name }); } }
    else if (q.id === W.red) { W.eyes[q.id] = 'red'; res.text = say(NINE_EYES.red[W.rk]); fx.push({ clear: q.id, text: q.name }); if (!q.gone) bump(q, a, 0.05); }
    else { W.eyes[q.id] = 'clean'; res.text = say(NINE_EYES.clean[base]); fx.push({ clear: q.id, text: q.name }); }
  }
  // the night
  const P = W.plan, beat = P === 'snow' ? (o.op === 'look' || W.got[1]) : P === 'hush' ? o.to === W.w || o.op === 'guard' : P === 'rumor' ? o.op === 'well' : P === 'sack' ? o.op === 'guard' : P === 'flee' ? o.to === W.run : P === 'run' ? o.op === 'hold' : true, pid = P === 'sack' ? W.sq : P === 'flee' ? W.run : P === 'run' ? W.c : 0;
  if (P !== 'calm') {
    const D = NINE_PLAN[P], pfx = []; let d = D.d;
    if (!beat) { if (P === 'snow') { W.lost1 = 1; pfx.push({ lost: 1 }); } else if (P === 'hush') { W.mute = 1; pfx.push({ mute: 1 }); } else if (P === 'rumor') { W.rum = 1; nineBel(W, -1, pfx); } else if (P === 'sack') { W.sack = W.sq; pfx.push({ sack: W.sq, text: x.found }); } else { W.gone = pid; pfx.push({ gone: pid, text: W.N[pid].name }); } }
    if (!(beat && (o.op === 'sit' || o.op === 'hold'))) res.other = { k: P, beat: beat ? 1 : 0, text: nineSay(S, W, beat ? D.b : d, pid, pid ? null : x.w), fx: pfx };
  }
  W.log.push([W.day, res.title, res.who]); W.plan = null; const ask = NINE_ASKS.includes(W.day) && ninePick(S, W, o.to); if (ask) { W.ask = ask; W.ph = 'ask'; } else W.ph = 'over'; return res;
}
const nineEarly = W => W.ph === 'day' && (W.day >= 5 || Object.values(W.eyes).some(e => e === 'slip' || e === 'tried'));
const nineSham = W => !(W.sack === W.c && W.twist !== 'tried');
// a day has passed in the world
function nineNext(S) {
  const W = nineW(S); if (!W) return { ok: false }; if (!nineOn(S)) return nineEnd(S, W, 'gone'); W.at = S.tick; if (W.ph !== 'over') return { ok: true };
  if (W.sus.some(id => id !== W.gone && !S._a.has(id)) && !S._a.has(W.c)) return nineEnd(S, W, 'gone');
  W.day++; if (W.day > NINE_LAST) { W.ph = 'name'; return { ok: true, name: 1 }; }
  W.plan = W.plans[W.day - 2] || 'calm'; if (W.plan === 'flee' && (W.eyes[W.run] || W.lock || W.gone || !S._a.has(W.run))) W.plan = 'calm';
  if (W.eyes[W.c] === 'slip' && W.gone !== W.c && !W.lock && !W.held && S._a.has(W.c)) W.plan = 'run'; // he knows that you know
  if (W.plan === 'hush' && (W.mute || W.got[2] && W.chk[2])) W.plan = 'calm';
  W.ph = 'day'; return { ok: true };
}

/* --- the ninth day --- */
function nineName(S, W, o) {
  if (o.op !== 'name') return { ok: false, why: 'сейчас надо назвать' };
  if (!o.to) { W.named = 0; W.how = W.how || ''; const fx = []; if (W.kT) nineBel(W, 1, fx); return nineEnd(S, W, W.kT ? 'peace' : 'blind'); }
  if (!W.sus.includes(o.to)) return { ok: false, why: 'такого среди четверых нет' }; W.named = o.to; W.used = [];
  if (W.gone === o.to) { W.fled = 1; W.bel = NINE_TOP; W.yes = 1; return nineEnd(S, W, 'fled'); }
  // eight neighbours stand before him, those who trust him most are the first to believe
  // (a small village is not enough: people of the next one come to such a day too)
  const a = S._a.get(W.a), at = S._g.get(W.g).home, far = m => { const h = S._g.get(m.group)?.home; return h && at ? Math.hypot(h.x - at.x, h.y - at.y) : 1e9; }, come = m => m !== a && m.age >= 14 && !m.captive && m.id !== o.to && m.id !== W.hurt;
  const own = S._g.get(W.g).members.map(id => S._a.get(id)).filter(m => m && come(m)), guests = own.length < NINE_TOP ? S.agents.filter(m => m.group && m.group !== W.g && come(m)).map(m => [far(m), m]).sort((p, q) => p[0] - q[0] || p[1].id - q[1].id).slice(0, NINE_TOP - own.length).map(q => q[1]) : [];
  const seat = l => l.sort((p, q) => (q.trust[a.id] || 0) - (p.trust[a.id] || 0) || p.id - q.id); W.jury = [...seat(own), ...guests].slice(0, NINE_TOP).map(m => m.id);
  W.r = 0; W.ph = 'talk'; return { ok: true, talk: 1 };
}
const NINE_ROUND = ['where', 'marks', 'hit', 'why'];
// what he can put before the people: k fits the question, s how much it moves them (never shown beforehand)
function nineProofs(S, W) {
  const id = W.named, x = nineX(S, W, id), out = [], T = s => nineT(s, x, x.q), guilty = id === W.c;
  if (W.was[id] === 'no') out.push({ op: 'was', k: 'where', s: 2, label: T(`Соседи знают, что {он|она} не {был|была} дома`), icon: 'moon' });
  if (W.eyes[id] === 'slip') out.push({ op: 'own', k: 'where', s: 1, label: T('{Он проговорился|Она проговорилась} мне {сам|сама}'), icon: 'cup' });
  if (W.eyes[id] === 'tried') out.push({ op: 'help', k: 'where', s: 2, label: T('{Он сам сказал|Она сама сказала}, что {был|была} там'), icon: 'cup' });
  W.signs.forEach((s, i) => { if (!W.got[i] || (i === 2 && W.mute)) return; const face = nineSeen(W, i), fit = W.code[id][i] === face, sham = W.fake === i && !W.chk[i];
    out.push({ op: `s${i}`, k: 'marks', s: fit ? sham ? -2 : W.chk[i] ? 2 : 1 : -1, sure: W.chk[i], label: `${NINE_SIGN[s].n}: ${nineFace(W, i, face, x.q)}`, icon: 'eye', rep: fit ? sham ? 'fake' : W.chk[i] ? 'sure' : 'mark' : 'off' }); });
  if (W.sack && !(W.sackK && nineSham(W))) out.push({ op: 'sack', k: 'marks', s: W.sack !== id ? -1 : guilty && W.twist !== 'tried' ? 2 : -2, label: T(y => `Под крыльцом у ${wG({ ...W.N[W.sack] })} нашли ${y.found}`), icon: 'key', rep: W.sack !== id ? 'off' : guilty && W.twist !== 'tried' ? 'thing' : 'fake' });
  if (nineOpen(W, id)) out.push({ op: 'why', k: 'why', s: 1, label: T(y => `Причина: ${y.why}`), icon: 'heart' });
  return out.filter(p => !W.used.includes(p.op));
}
function nineReply(S, W, o) {
  if (NINE_ROUND[W.r] === 'hit') return nineStruck(S, W, o);
  const k = NINE_ROUND[W.r], x = nineX(S, W, W.named), P = o.op === 'hush' ? null : nineProofs(S, W).find(p => p.op === o.op), fx = []; if (o.op !== 'hush' && !P) return { ok: false, why: 'этого у вас нет' };
  // «I slept at home»: a mark by the place answers that too, only weaker than a neighbour's word
  const near = P && k === 'where' && P.k === 'marks' && P.s > 0, fit = P && P.k === k, d = !P ? -1 : fit ? P.s : near ? 1 : P.k === 'marks' && P.s < 0 ? P.s : 0, rep = !P ? 'hush' : near ? 'mark' : fit || d < 0 ? P.rep || P.op : 'aside';
  if (P) W.used.push(P.op); nineBel(W, d, fx); W.said = (W.said || []).concat([[k, P ? P.label : '', d]]);
  const res = { ok: true, was: 'talk', op: o.op, title: P ? P.label : 'Промолчать', text: nineT(NINE_REP[rep], x, x.q), fx, d }; W.r++;
  if (W.r > 3) { W.yes = W.bel >= NINE_NEED ? 1 : 0; W.ph = 'judge'; } return res;
}
// his blow falls on the weakest place the hero has left open
function nineWeak(W) { const id = W.named, rude = W.sus.find(q => q !== id && q !== W.c && W.eyes[q] === 'shut'); return W.took ? 'took' : W.said0 === id ? 'said' : W.mob === id ? 'mob' : W.sack && W.sack !== id ? 'sack' : W.rum ? 'self' : rude ? 'rude' : 'none'; }
function nineHitX(S, W) { const x = nineX(S, W, W.named), k = nineWeak(W), o = k === 'sack' ? W.sack : k === 'rude' ? W.sus.find(q => q !== W.named && q !== W.c && W.eyes[q] === 'shut') : 0; return [k, { ...x, sack: x.found.replace(/^ваш /, 'твой '), o: o ? S._a.get(o) || { id: o, ...W.N[o] } : null }]; }
function nineHitOpts(S, W) {
  const [k, x] = nineHitX(S, W), H = NINE_HIT[k], T = s => nineT(s, x, x.q), out = []; if (k === 'sack') out.push(W.sackK && nineSham(W) ? { op: 'sure', label: T(H.sure[0]), d: 1, t: T(H.sure[1]), sure: 1 } : { op: 'sure', label: '«Это подбросили»', off: 'вы этого не проверяли' });
  out.push({ op: 'own', label: T(H.own[0]), d: Math.min(0, H.d + 1), t: T(H.own[1]) }, { op: 'shout', label: NINE_BACK.shout[0], risk: 3, miss: 'сделать хуже', d: 1, bad: H.d - 1, t: NINE_BACK.shout[1], tb: NINE_BACK.shout[2] }); return out;
}
function nineStruck(S, W, o) {
  const A = nineHitOpts(S, W).find(q => q.op === o.op && !q.off), fx = []; if (!A) return { ok: false, why: 'сейчас так не ответить' };
  const no = A.risk && dramaRoll(S, `nine:${W.a}:${W.t0}:shout`) * 6 < A.risk, d = no ? A.bad : A.d; nineBel(W, d, fx); W.r++; W.said = (W.said || []).concat([['hit', A.label, d]]);
  return { ok: true, was: 'talk', op: o.op, title: A.label, text: no ? A.tb : A.t, fx, d };
}

/* --- somebody turns to him in the evening --- */
function ninePick(S, W, to) {
  const R = q => dramaRoll(S, `nine:${W.a}:${W.t0}:${W.day}:${q}`), here = id => S._a.has(id) && W.gone !== id, fresh = W.sus.filter(id => here(id) && !W.eyes[id] && id !== to), best = l => l.slice().sort((p, q) => nineFit(W, q).reduce((s, f) => s + f, 0) - nineFit(W, p).reduce((s, f) => s + f, 0) || p - q)[0];
  const can = { self: () => best(fresh.filter(id => !W.was[id])), chief: () => 1, boy: () => S._a.get(W.a).wealth >= 2 && [W.c, W.red].some(id => !W.was[id]) && 1, mob: () => W.sack && here(W.sack) && !W.eyes[W.sack] ? W.sack : W.day > 4 && best(fresh), gift: () => 1,
    pal: () => here(W.pal) && W.eyes[W.pal] !== 'shut' && [0, 1, 2].some(i => W.got[i] && !W.chk[i]) ? W.pal : 0 };
  const l = Object.keys(can).filter(k => !W.q.includes(k)).map(k => [k, can[k]()]).filter(q => q[1]); if (!l.length) return null; const [k, id] = l[Math.floor(R('ask') * l.length)]; W.q.push(k); return { k, id: id === 1 ? 0 : id };
}
function nineAskX(S, W) {
  const A = W.ask, x = nineX(S, W, A.id), okay = W.sus.find(id => id !== W.c && id !== W.red && !W.was[id]) || W.sus.find(id => id !== W.c && id !== W.red); x.o = S._a.get(okay) || { id: okay, ...W.N[okay] }; return x;
}
function nineAskView(S, W) { const A = W.ask, x = nineAskX(S, W), Q = NINE_ASK[A.k]; return { id: A.k, who: A.id || (A.k === 'chief' ? (S._g.get(W.g) || {}).leader || 0 : 0), name: { chief: 'Вождь', boy: 'Мальчишка', gift: 'Мешок у двери', mob: 'Трое с палками' }[A.k] || x.q.name, text: nineT(Q.q, x, x.q || x.w), opts: Q.o.map((o, i) => ({ op: `a${i}`, label: nineT(o[0], x, x.q || x.w) })) }; }
function nineAnswer(S, W, o) {
  const A = W.ask, i = +String(o.op).slice(1), x = nineAskX(S, W), P = NINE_ASK[A.k].o[i], R = q => dramaRoll(S, `nine:${W.a}:${W.t0}:${W.day}:${q}`); if (!P) return { ok: false, why: 'сейчас так не ответить' };
  const fx = [], id = A.id, ex = P[2], a = x.a, q = x.q, res = { ok: true, was: 'ask', op: o.op, title: nineT(P[0], x, q || x.w), text: nineT(P[1], x, q || x.w), fx }, was = z => { const no = z === W.c || z === W.red; W.was[z] = no ? 'no' : 'ok'; fx.push({ was: z, no: no ? 1 : 0, text: W.N[z].name }); };
  if (ex === 'yes') { nineBel(W, 1, fx); W.eyes[id] = 'shut'; fx.push({ shut: id, text: q.name }); if (!q.gone) bump(q, a, -0.1); }
  else if (ex === 'no') { W.said0 = id; }
  else if (ex === 'lock') { W.lock = 1; nineBel(W, -1, fx); fx.push({ lock: 1 }); } else if (ex === 'word') nineBel(W, 1, fx); else if (ex === 'vouch') was(x.o.id);
  else if (ex === 'pay') { a.wealth = Math.max(0, a.wealth - 1); fx.push({ grain: -1 }); const l = [W.c, W.red].filter(z => !W.was[z]); was(l[Math.floor(R('boy') * l.length)]); }
  else if (ex === 'stop') { nineBel(W, -1, fx); if (!q.gone) { bump(q, a, 0.3); bond(S, q, a, 'debt', `${fem(a, 'заступился', 'заступилась')} за меня ночью`, 0.5); }
    if (id === W.red) { W.eyes[id] = 'red'; res.text += ' ' + nineT(NINE_EYES.red[W.rk], x, q); fx.push({ clear: id, text: q.name }); } else if (id === W.c && W.twist === 'tried') { W.eyes[id] = 'tried'; W.kT = 1; res.text += ' ' + nineT(NINE_EYES.tried.soft, x, q); fx.push({ tried: id, text: q.name }); } else if (id === W.c) res.text += nineT(' «Дома я {был|была}. Веришь?»', x, q); else was(id); }
  else if (ex === 'go') { nineBel(W, 1, fx); W.mob = id; W.eyes[id] = W.eyes[id] || 'shut'; fx.push({ shut: id, text: q.name }); if (!q.gone) { bump(q, a, -0.4); bond(S, q, a, 'enemy', `${fem(a, 'пришёл', 'пришла')} ко мне с палками`, 0.6); } }
  else if (ex === 'leave') { if (W.lock) res.text = 'Они делают. А утром извиняются, глядя в землю.'; else { W.gone = id; fx.push({ gone: id, text: q.name }); } }
  else if (ex === 'take') { W.took = 1; a.wealth += 4; fx.push({ grain: 4 }); } else if (ex === 'show') nineBel(W, 1, fx);
  else if (ex === 'wait') { const z = [2, 1, 0].find(j => !W.chk[j] && !(j === 2 && W.mute)); if (R('gift') < 0.5 && z !== undefined && W.twist !== 'tried') { W.got[z] = W.chk[z] = 1; res.text = 'Под утро к мешку кто-то подходит. Лица не видно, но кое-что вы разглядели.'; fx.push({ sure: z, text: nineFace(W, z, nineTrue(W, z), { sex: 'm' }) }); } else res.text = 'Под утро вы закрываете глаза. Только на миг. Мешка уже нет.'; }
  else if (ex === 'trust') { const z = [0, 1, 2].find(j => W.got[j] && !W.chk[j]), no = W.fake === z, lie = id === W.c && W.twist !== 'tried'; W.tip[z] = (lie ? !no : no) ? 'no' : 'ok'; res.text += ` «${NINE_SIGN[W.signs[z]].n}? ${W.tip[z] === 'no' ? 'Подстроено, голову даю' : 'Всё верно, я смотрел' + fem(q, '', 'а')}».`; fx.push({ tip: z, no: W.tip[z] === 'no' ? 1 : 0, text: q.name }); }
  W.ask = null; W.ph = 'over'; return res;
}
function nineOpts(S, W) {
  const x = nineX(S, W, W.named), kinn = kinOf(S, x.q).filter(m => m.age >= 14 && m.group === x.q.group).length, need = W.kind === 'barn' ? W.lost * 1.5 : 10, kinW = kinOf(S, x.q).filter(m => m.group === x.q.group).reduce((s, m) => s + Math.max(0, m.wealth - 4), 0), pay = Math.round(Math.min(need, Math.max(0, x.q.wealth - 1) + kinW * 0.5) * 10) / 10;
  const y = { ...x, pay, kinn }, l = W.yes ? ['vira', 'exile', ...(W.kind === 'barn' ? [] : ['blood']), 'spare'] : ['bow', 'night'];
  return l.filter(k => k !== 'vira' || pay >= 1).map(k => ({ op: k, label: nineT(NINE_JUDGE[k].l, y, x.q), note: nineT(NINE_JUDGE[k].n, y, x.q), bad: k === 'blood' || k === 'night', pay }));
}
function nineJudge(S, W, o) { const A = nineOpts(S, W).find(q => q.op === o.op); if (!A) return { ok: false, why: 'сейчас так не решить' }; W.pay = A.pay; if (o.op === 'night') return nineEnd(S, W, dramaRoll(S, `nine:${W.a}:${W.t0}:night`) < 0.5 ? 'kill' : 'miss'); return nineEnd(S, W, o.op); }
const nineQuit = S => nineOn(S) ? nineEnd(S, nineW(S), 'quit') : { ok: false };
const nineLapse = S => { const W = nineW(S); if (nineOn(S)) { if (S.tick - W.at > 25) nineEnd(S, W, W.ph === 'new' ? 'leave' : 'quit'); } else nineComes(S); };

/* --- the end, and it is real --- */
function nineEnd(S, W, how) {
  const H = S.hero, x = nineX(S, W, W.named || W.c), { a, q } = x, g = S._g.get(W.g), after = [], hid = [], last = H.nines[H.nines.length - 1], guilty = W.named === W.c, right = W.twist === 'tried' ? (W.named === W.c ? 'tried' : 'wrong') : guilty ? 'right' : 'wrong', T = (s, m) => nineT(s, x, m || q), ok = q && !q.gone;
  last.how = how; last.who = W.named || 0; last.c = W.twist === 'tried' ? 0 : W.c; last.right = right;
  let ev; const say = (kind, text, big) => { ev = (big ? log : note)(S, kind, text, a.x, a.y, g ? g.hue : 0, { who: [a.id, W.named].filter(Boolean), gs: g ? [g.id] : [] }); return ev.id; };
  const kill = () => { const L = kinOf(S, q), id = say('revenge', `${a.name} ${fem(a, 'убивает', 'убивает')} ${wA(q)}: ${how === 'kill' ? 'ночью, без суда' : 'кровь за кровь, при всей деревне'}`, true); bio(S, a, 'murder', `Своими руками убивает ${wA(q)}`, id); bio(S, q, 'death', `${fem(q, 'Убит', 'Убита')}: ${a.name} считает ${fem(q, 'его виновным', 'её виновной')}`, id); S.stats.murders = (S.stats.murders || 0) + 1;
    for (const m of L) { bond(S, m, a, 'enemy', `${fem(a, 'убил', 'убила')} ${wA(q)}`, 0.9, false, id); bump(m, a, -0.5); if (!m.feud || m.feud.done) m.feud = { g: g ? g.id : 0, gname: g ? g.name : '', L: a.id, Lname: a.name, t: S.tick, v: q.name, rel: m.mother === q.id || m.father === q.id ? (q.sex === 'f' ? 'мать' : 'отца') : 'родича', personal: a.id, ev: cite(S, id) }; }
    removeAgent(S, q, 'killed'); return L.filter(m => m.age >= 14); };
  const out = (m, why) => { const id = say('exile', `${m.name} ${fem(m, 'изгнан', 'изгнана')} из «${g.name}»: ${why}`, true); bio(S, m, 'exiled', `${fem(m, 'Изгнан', 'Изгнана')} из «${g.name}»: ${why}`, id); m.exiledFrom = g.id; (m.exiled = m.exiled || {})[g.id] = S.tick; const L = S._a.get(g.leader); if (L && L !== m) returnGoal(S, m, g, L, id, 'exile'); leave(S, m, 'move'); m.x += 40; };
  const C = NINE_CASE[W.kind];
  if (how === 'vira' && ok) { let due = W.pay; const take = m => { const v = Math.min(due, Math.max(0, m.wealth - (m === q ? 1 : 4))); m.wealth -= v; due -= v; }; take(q); for (const m of kinOf(S, q)) if (due > 0 && m.group === q.group) take(m); const got = Math.round((W.pay - due) * 10) / 10; a.wealth += got; bond(S, q, a, 'rival', `${fem(a, 'взял', 'взяла')} с меня виру при всех`, 0.45); bump(q, a, -0.2); say('case', `${q.name} платит ${wD(a)} виру: ${T(x.whom)}, решили при всех`); after.push(T(`Мешки приносят к вечеру. {Он сам несёт|Она сама несёт} последний и ставит его чуть громче, чем надо.`)); }
  else if (how === 'exile' && ok) { bond(S, q, a, 'enemy', `из-за ${fem(a, 'него', 'неё')} меня выгнали`, 0.7); out(q, `${T(x.whom)}, решили при всех`); after.push(T(`${q.name} уходит до темноты. Собака бежит за {ним|ней} до брода и возвращается.`)); }
  else if (how === 'blood' && ok) { const L = kill(); after.push(L.length ? `${L.slice(0, 2).map(m => m.name).join(' и ')} ${L.length > 1 ? 'не плачут. Смотрят' : fem(L[0], 'не плачет. Смотрит', 'не плачет. Смотрит')} на вас и запомина${L.length > 1 ? 'ют' : 'ет'}.` : 'Плакать по нему некому. Копать пришлось вам.'.replace('нему', fem(q, 'нему', 'ней'))); }
  else if (how === 'spare' && ok) { bump(q, a, 0.6); bond(S, q, a, 'debt', `${fem(a, 'простил', 'простила')} меня при всех`, 0.8); a.rep = clamp((a.rep || 0) + 0.12, -1, 1); if (g) for (const id of g.members) { const m = S._a.get(id); if (m && m !== a && m !== q) bump(m, a, 0.05); } after.push(T(`${q.name} хочет что-то сказать и не может. Утром у вашей двери наколоты дрова.`)); say('reconcile', `${a.name} прощает ${wA(q)} при всей деревне`); }
  else if (how === 'fled') { if (S._a.has(W.named) && S._a.get(W.named).group === W.g && W.named !== (g && g.leader)) out(S._a.get(W.named), 'ушёл сам, не дождавшись суда'.replace('ушёл сам', fem(q, 'ушёл сам', 'ушла сама'))); after.push(T(`В пустом доме находят остывшую кашу. {Он уходил|Она уходила} быстро.`)); }
  else if (how === 'bow') { if (ok) { bond(S, q, a, 'enemy', `${fem(a, 'назвал', 'назвала')} меня виновн${fem(q, 'ым', 'ой')} при всех`, 0.6); bump(q, a, -0.35); } a.rep = clamp((a.rep || 0) - 0.1, -1, 1); after.push('Вас ещё долго будут узнавать по этому дню.'); say('case', `${a.name} винит ${wA(q)} при всех, но доказать не может`); }
  else if (how === 'kill' && ok) { kill(); if (g && S._a.has(a.id) && a.group === g.id && g.leader !== a.id) { out(a, `${fem(a, 'убил', 'убила')} без суда`); after.push('Вас не бьют и не держат. Просто ждут, пока вы соберёте вещи.'); } }
  else if (how === 'miss') { if (ok) { bond(S, q, a, 'enemy', `${fem(a, 'пришёл', 'пришла')} ко мне ночью с топором`, 0.9); bump(q, a, -0.6); } a.rep = clamp((a.rep || 0) - 0.2, -1, 1); a.wealth = Math.max(0, a.wealth - Math.min(4, a.wealth * 0.3)); after.push('Вас держат до утра и отпускают. За разбитую дверь вы платите зерном.'); }
  else if (how === 'peace') { a.rep = clamp((a.rep || 0) + 0.1, -1, 1); if (S._a.has(W.c)) { const t = S._a.get(W.c); bump(t, a, 0.5); bond(S, t, a, 'debt', `${fem(a, 'не дал', 'не дала')} меня оговорить`, 0.7); after.push(nineT('{Он|Она} стоит в толпе и плачет. Соседи думают, от холода.', x, t)); } }
  else if (how === 'blind') after.push('Люди расходятся молча. По дороге каждый думает на своего.'); else if (how === 'quit') after.push('Соседи больше не спрашивают. Вы тоже.'); else if (how === 'leave') after.push(W.kind === 'barn' ? 'Амбар вы поставите новый. Дверь у него будет открываться в обе стороны.' : 'Люди решают, что вы всё знаете и ждёте. Одному из них от этого хуже, чем от любого суда.');
  if (W.kind === 'beat' && S._a.has(W.hurt) && !['gone', 'quit', 'leave'].includes(how) && (guilty || how === 'peace')) after.push(nineT(`На десятый день ${x.v.name} открывает глаза и просит пить.`, x)); // else the end tells it with the truth
  const y = { ...nineX(S, W, W.c), why0: '' }; { const s = nineWhy(W, y); y.why0 = s[0].toUpperCase() + s.slice(1); }
  const told = !['gone', 'quit', 'leave'].includes(how);
  if (told) { hid.push(`${W.twist === 'tried' ? '' : `${T(x.whom)[0].toUpperCase()}${T(x.whom).slice(1)}? `}${nineT(NINE_TWIST[W.twist], y, y.q)}`); if (W.fake >= 0 && !W.chk[W.fake]) hid.push(`Примета «${NINE_SIGN[W.signs[W.fake]].n.toLowerCase()}» была ложной.`); if (W.was[W.red] === 'no' && W.eyes[W.red] !== 'red') hid.push(nineSay(S, W, z => `${z.q.name} ${NINE_RED[W.rk]}.`, W.red)); if (W.sack && !(W.sack === W.c && W.twist !== 'tried')) hid.push(`Находку под крыльцо ${wD(W.N[W.sack])} подбросили.`); }
  const E = NINE_END[`${right}:${how}`] || NINE_END[`wrong:${how}`] || NINE_END[how]; W.ph = 'end'; W.plan = null;
  W.end = { how, c: told && W.twist !== 'tried' ? W.c : 0, right: told ? right : '', key: `${right}:${how}`, name: T(E[0]), line: T(E[1]), after, hid, back: told && how !== 'peace' && !guilty ? nineT(C.back, x) : '', ok: right === 'right' && W.yes && how !== 'fled' || how === 'peace' ? 1 : 0, half: right === 'right' && how === 'fled' ? 1 : 0 };
  bio(S, a, 'case', { peace: `Девять дней ${fem(a, 'искал', 'искала')} виновного и ${fem(a, 'сказал', 'сказала')}: никто`, blind: `Девять дней ${fem(a, 'искал', 'искала')} виновного и не ${fem(a, 'нашёл', 'нашла')}`, quit: `${fem(a, 'Бросил', 'Бросила')} искать виновного`, leave: `${fem(a, 'Решил', 'Решила')} не искать виновного`, gone: 'Поиски виновного прервались' }[how] || `Девять дней ${fem(a, 'искал', 'искала')} виновного и ${fem(a, 'назвал', 'назвала')} ${wA(q)}`, ev && ev.id);
  wncBack(S, 'quit'); return { ok: true, end: 1, how };
}

/* --- what the page may know --- */
// how many more would believe the hero if he named this one and answered all three questions with what he knows now; a mark
// not yet checked counts as true and weak, so the page never gives away a false one; the blow at him is left out
function nineHope(W, id, why) {
  const fit = nineFit(W, id), m = fit.map((f, i) => (f > 0 && !(i === 2 && W.mute) ? W.chk[i] ? 2 : 1 : 0)).filter(Boolean); if (W.sack === id) m.push(W.sackK && nineSham(W) ? 0 : 2); // a find speaks loud even unchecked: «до N» must not promise less than it wins
  m.sort((p, q) => q - p); const own = W.was[id] === 'no' || W.eyes[id] === 'tried' ? 2 : W.eyes[id] === 'slip' ? 1 : 0; // the same mark is not shown twice
  return Math.max(own + (m[0] || 0), m.length > 1 && m[1] ? 1 + m[0] : 0) + (why ? 1 : 0);
}
function nineView(S) {
  const W = nineW(S); if (!W) return null; const x = nineX(S, W, 0), T = s => nineT(s, x, x.w), C = NINE_CASE[W.kind], pid = W.plan === 'sack' ? 0 : W.plan === 'flee' ? W.run : W.plan === 'run' ? W.c : 0;
  const who = id => { const y = nineX(S, W, id), m = y.q, fit = nineFit(W, id), tm = NINE_TEMPER[W.temper[id]]; return { id, name: m.name, sex: m.sex, age: m.age ? Math.floor(m.age) : 0, gone: W.gone === id || !!m.gone, temper: fem(m, ...tm.w), tip: nineT(tm.tip, y, m), marks: W.signs.map((s, i) => ({ text: nineFace(W, i, W.code[id][i], m), fit: fit[i] })),
    why: nineOpen(W, id) ? y.why : NINE_NONE, known: nineOpen(W, id) ? 1 : 0, was: W.was[id] || '', eyes: W.eyes[id] || '', red: W.eyes[id] === 'red' ? nineT(NINE_RED[W.rk], y, m) : '', sack: W.sack === id ? y.found : '', all: fit.every(f => f >= 0) && fit.some(f => f > 0) ? 1 : 0, acts: nineActs(S, W, id), hope: Math.min(NINE_TOP, W.bel + nineHope(W, id, nineOpen(W, id))), has: { where: W.was[id] === 'no' ? 2 : W.eyes[id] === 'slip' || W.eyes[id] === 'tried' || fit.some((f, i) => f > 0 && W.chk[i]) ? 1 : 0, marks: fit.some((f, i) => f > 0 && W.chk[i]) ? 2 : fit.some(f => f > 0) ? 1 : 0, why: nineOpen(W, id) ? 2 : 0 } }; };
  const v = { day: W.day, last: NINE_LAST, ph: W.ph, kind: W.kind, a: W.a, hero: x.a.name, hurt: W.hurt, title: T(C.title), open: T(C.open), whom: T(C.whom), at: x.at, need: NINE_NEED, top: NINE_TOP, bel: W.bel, crowd: NINE_CROWD[W.bel],
    signs: W.signs.map((s, i) => ({ i, k: s, n: NINE_SIGN[s].n, got: W.got[i], sure: W.chk[i], tip: W.tip[i] && !W.chk[i] ? { ok: W.tip[i] === 'ok' ? 1 : 0, by: W.N[W.pal].name } : null, text: W.got[i] ? nineFace(W, i, nineSeen(W, i), { sex: 'm' }) : '', lost: i === 1 && W.lost1 ? 1 : i === 2 && W.mute ? 1 : 0, from: i === 2 ? x.w.name : '' })),
    people: W.sus.map(who), wit: { id: W.w, name: x.w.name, sex: x.w.sex, mute: W.mute, gone: !!x.w.gone, acts: nineActs(S, W, W.w) }, place: nineActs(S, W, 'place'), home: nineActs(S, W, 'home'), early: nineEarly(W) ? 1 : 0, lock: W.lock ? 1 : 0, sackK: W.sack && W.sackK ? (nineSham(W) ? 'no' : 'ok') : '',
    plan: W.plan ? { k: W.plan, icon: NINE_PLAN[W.plan].i, text: nineSay(S, W, NINE_PLAN[W.plan].t, pid, pid ? null : x.w), tip: nineSay(S, W, NINE_PLAN[W.plan].tip, pid, pid ? null : x.w), who: pid } : null, log: W.log.map(([n, me, id]) => ({ n, me, who: id })), end: W.end || null };
  v.clash = W.got.every(Boolean) && !v.people.some(p => p.all) ? 1 : 0;
  if (W.ph === 'ask') v.ask = nineAskView(S, W);
  if (W.ph === 'talk' && NINE_ROUND[W.r] === 'hit') { const [k, y] = nineHitX(S, W); v.talk = { r: W.r, who: W.named, name: y.q.name, hit: 1, text: nineT(NINE_HIT[k].q, y, y.q), ask: 'Это удар по вам. Что ответите?', opts: nineHitOpts(S, W).map(o => ({ op: o.op, label: o.label, risk: o.risk || 0, miss: o.miss || '', sure: o.sure || 0, off: o.off || '' })) }; }
  else if (W.ph === 'talk') { const k = NINE_ROUND[W.r], L = NINE_LINE[k], y = nineX(S, W, W.named); v.talk = { r: W.r, who: W.named, name: y.q.name, text: nineT(L.q[(W.t0 + W.r) % L.q.length], y, y.q), ask: nineT(L.ask, y, y.q), opts: nineProofs(S, W).map(p => ({ op: p.op, label: p.label, icon: p.icon, sure: p.sure || 0 })) }; }
  if (W.jury && W.jury.length === NINE_TOP) v.jury = W.jury.map(id => ({ id, name: (S._a.get(id) || { name: '' }).name }));
  if (W.ph === 'judge') v.judge = { who: W.named, yes: W.yes, text: nineT(W.yes ? NINE_VERD.yes : NINE_VERD.no, nineX(S, W, W.named)), opts: nineOpts(S, W) };
  return v;
}
