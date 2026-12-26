/* ---------- «Пять вечеров»: a courting in five visits and one table (docs/COURTING.md) ---------- */
// To marry is no longer one press. The hero comes five evenings; two people decide: the beloved (h) and the one who gives
// her or him away (kv). Each hopes for something of his own, and the two hopes pull apart. A rival works against the hero
// before his eyes, and under it all lies one hidden truth. On the last evening everything is said before everyone.
// - The people, their trust, grain, houses and grudges are the world's own. Hopes, demands and the truth are dealt by the
//   die of drama: the harvest and the weather do not feel it. S.hero.woo exists only after wooBegin.
// - A side is a whole number from -3 (the rival's, or «never») to 3 (yours). Above 1 it goes only when the hope is met.
// - wooView never tells what the player has not found out.
// - The end is real: a wedding (marry), a flight (elope), a year of waiting, a cold marriage, or a stranger's wedding.
//   What was promised on the way becomes a word with a term (S.oaths, kind «bride»).
const WOO_LAST = 5, WOO_STEP = 5, WOO_FULL = 16, WOO_BUZZ = 6, WOO_COOL = 300, WOO_FEASTV = 5, WOO_YEAR = 360;
const wooW = S => (S.hero && S.hero.woo) || null;
const wooOn = S => { const W = wooW(S); return !!(W && W.ph !== 'end' && W.a === S.hero.id && S._a.has(W.a)); };
const tableOn = S => wnOn(S) || wooOn(S) || nineOn(S); // one of the hero's tables is open: the campaign asks nothing else meanwhile
const wooFree = (S, m) => !!m && !m.spouse && !m.captive && !m.vow;

/* --- who sits at this table --- */
function wooCast(S, a, b) {
  const near = m => !!m && m !== a && m !== b && m.age >= 18 && !m.captive && m.group && (m.group === b.group || Math.hypot(m.x - b.x, m.y - b.y) < 320), g = S._g.get(b.group);
  const fa = S._a.get(b.father), mo = S._a.get(b.mother), sib = S.agents.filter(m => near(m) && ((b.father && m.father === b.father) || (b.mother && m.mother === b.mother))).sort((p, q) => q.age - p.age || p.id - q.id)[0];
  let k = null, role = '';
  if (near(fa)) { k = fa; role = 'father'; } else if (near(mo)) { k = mo; role = 'mother'; } else if (sib && sib.age > b.age) { k = sib; role = sib.sex === 'f' ? 'sister' : 'brother'; }
  const own = g ? g.members.map(id => S._a.get(id)).filter(m => near(m) && m.id !== a.spouse && !kin(m, a)) : [];
  if (!k) { // an orphan: the chief speaks for her, else the eldest of those she trusts
    const L = g && S._a.get(g.leader); if (near(L) && !kin(L, a)) { k = L; role = 'chief'; }
    else { k = own.filter(m => m.age >= 28).sort((p, q) => (b.trust[q.id] || 0) - (b.trust[p.id] || 0) || p.id - q.id)[0] || null; role = 'elder'; }
  }
  if (!k) return null;
  const by = m => !!m && m !== a && m.age >= 18 && !m.captive && m.group && (m.group === b.group || Math.hypot(m.x - b.x, m.y - b.y) < 520); // a suitor comes from farther than a neighbour
  const suits = S.agents.filter(m => by(m) && m !== k && m.sex === a.sex && wooFree(S, m) && m.age < 55 && Math.abs(m.age - b.age) <= 18 && !kin(m, b) && !kin(m, a))
    .sort((p, q) => ((b.trust[q.id] || 0) + (q.trust[b.id] || 0) + (q.group === b.group ? 0.5 : 0)) - ((b.trust[p.id] || 0) + (p.trust[b.id] || 0) + (p.group === b.group ? 0.5 : 0)) || p.id - q.id);
  const r = suits[0] || null, f = own.filter(m => m !== k && m !== r && m !== suits[1]).sort((p, q) => (b.trust[q.id] || 0) - (b.trust[p.id] || 0) || p.id - q.id)[0] || null;
  return { k, role, r, t: suits[1] || null, f };
}
function wooSides(S, a, b, k, asked) {
  const v = (m, x) => (m.trust[a.id] || 0) + bondW(m, a) * 0.6 + 0.2 * (a.rep || 0) + x, f = a.sex === 'f' ? a : b, m = a.sex === 'f' ? b : a;
  const fit = matchScore(S, f, m, Math.hypot(a.x - b.x, a.y - b.y), S._g.get(m.group), S._g.get(f.group)) >= COURT_MIN ? 0.15 : -0.3;
  return { h: asked ? 2 : clamp(Math.round(v(b, fit) * 2.4 - 0.4), -2, 1), kv: clamp(Math.round(v(k, 0) * 2.4 - 0.5), -2, 1) };
}
// may he go courting to this one? null: it cannot be at all
function wooCan(S, id) {
  const a = heroDeciding(S), b = S._a.get(id), g = a && a.group && S._g.get(a.group);
  if (!a || !b || !g || a.spouse || a.age < 18 || b.age < 18 || tableOn(S) || elderOn(S) || mutOn(S) || hgrOn(S)) return null; // one big thing at a time
  const x = { ok: false, id, name: b.name, sex: b.sex, age: Math.floor(b.age), why: '' }, C = b.group && courtChoices(S, a.id, 99).find(c => c.id === id);
  if (!C) return null;
  const T = wooCast(S, a, b), gb = S._g.get(b.group), hh = gb && gb !== g ? S.hostility[key(gb.id, g.id)] || 0 : 0; if (!T || !T.f) return null;
  const last = (S.hero.woos || []).filter(q => q.b === id).pop(), asked = askOpen(S, 'wed') && S.hero.asks.some(q => q.k === 'wed' && q.who === id);
  Object.assign(x, { k: T.k.id, kname: T.k.name, ksex: T.k.sex, role: wooRole(T.role, T.k), r: T.r ? T.r.id : 0, rname: T.r ? T.r.name : '', far: b.group !== a.group ? gb.name : '', days: WOO_LAST * WOO_STEP, asked: asked ? 1 : 0, ...wooSides(S, a, b, T.k, asked) });
  const mourn = Math.ceil(360 - (S.tick - (a.widowT || -1e9)));
  if (mourn > 0) x.why = `Год траура: свататься можно будет через ${mourn} ${pl(mourn, 'день', 'дня', 'дней')}.`;
  else if (hh > 0.55) x.why = `Между «${g.name}» и «${gb.name}» вражда. Вас туда не пустят.`;
  else if (last && last.how !== 'gone' && S.tick - last.t < WOO_COOL && !asked) x.why = `Вы уже сватались ${wooPre(a, b)} ${wD(b)} в этом году. Люди запомнили.`;
  else if (last && last.how === 'wait' && last.until > S.tick && !asked) x.why = `Вы договорились ждать до ${dateTo(last.until, S.climate)}.`;
  else if ((S.hero.asks || []).some(q => !q.side && !(q.k === 'wed' && q.who === id))) x.why = 'Сначала ответьте на то, что уже ждёт вашего слова.';
  else x.ok = true;
  return x;
}
const wooPre = () => 'к';
const wooRole = (role, k) => { const s = WOO_ROLE[role]; return s.includes('|') ? s.split('|')[k.sex === 'f' ? 1 : 0] : s; };

/* --- the deal --- */
function wooBegin(S, id, asked) {
  const c = wooCan(S, id); if (c && asked) { c.asked = 1; Object.assign(c, { h: 2 }); } if (!c || !c.ok) return { ok: false, why: (c && c.why) || 'сейчас свататься нельзя' };
  const H = S.hero, a = S._a.get(H.id), b = S._a.get(id), g = S._g.get(a.group), T = wooCast(S, a, b), { k, r, f } = T, gb = S._g.get(b.group), L = S._a.get(gb.leader), n = (H.woos || []).length;
  const past = (H.woos || []).filter(q => q.b === id).pop(), R = q => dramaRoll(S, `woo:${id}:${n}:${q}`), D = (q, l) => l[Math.floor(R(q) * l.length)];
  const far = b.group !== a.group, own = hasOwnRoof(S, g, heroFamily(S, g, a)[1]), lead = g.leader === a.id, sore = (k.trust[a.id] || 0) < -0.15 || bondW(k, a) < 0;
  const chiefOk = L && L !== a && L !== b && L !== k, pairs = [['house', 'hands']]; // nobody is asked for what he cannot have at all
  if (a.wealth >= 7) pairs.unshift(['free', 'price']); if (a.wealth >= 10) pairs.push(['bread', 'price']);
  if (!lead) { if (!far) pairs.push(['road', 'stay']); pairs.push(['rise', 'hands']); if (chiefOk) pairs.push(['quiet', 'name']); }
  const [dream, w0] = D('pair', pairs), want = sore ? 'peace' : w0;
  const away = S.groups.filter(o => o.home && !o.dead && o !== gb && o !== g && (S.hostility[key(o.id, gb.id)] || 0) < 0.5).sort((p, q) => Math.hypot(p.cx - gb.cx, p.cy - gb.cy) - Math.hypot(q.cx - gb.cx, q.cy - gb.cy) || p.id - q.id)[0];
  const tw = r ? ['owed', 'forced', 'test', 'cruel', ...(T.t ? ['other'] : [])] : [...(away ? ['away'] : []), 'test'], twist = D('twist', tw.filter(q => !past || q !== past.twist || tw.length === 1));
  const N = {}; for (const m of [a, b, k, r, f, T.t, L]) if (m) N[m.id] = { name: m.name, sex: m.sex };
  const W = H.woo = { v: 1, t0: S.tick, at: S.tick, a: a.id, b: b.id, k: k.id, role: T.role, r: r ? r.id : 0, f: f.id, t: twist === 'other' ? T.t.id : 0, L: chiefOk ? L.id : 0, G: twist === 'away' ? away.id : 0, Gn: away ? away.name : '', gb: gb.id, N,
    dream, want, twist, val: clamp(Math.round(a.wealth * 0.4), 5, 18), d: 4 + Math.floor(R('debt') * 4), far: far ? 1 : 0, own: own ? 1 : 0, lead: lead ? 1 : 0, lt: chiefOk ? (L.trust[a.id] || 0) + (L.spouse ? 0 : 0) : 0,
    even: 1, last: WOO_LAST, ph: 'eve', h: c.h, kv: c.kv, dd: 0, wd: 0, kD: 0, kW: 0, kT: 0, hint: 0, open: 0, out: 0, warm: 0, buzz: 0, used: {}, q: [], prom: [], log: [], plan: null, asked: c.asked };
  if (past && past.how === 'wait') { W.h = Math.max(W.h, 1); W.kv = Math.max(W.kv, 0); }
  if (c.asked) H.asks = H.asks.filter(q => !(q.k === 'wed' && q.who === id));
  const held = { t: S.tick, key: H.task ? H.task.key : null, asks: (H.asks || []).slice() }; if (held.asks.length) H.held = held; H.asks = [];
  (H.woos || (H.woos = [])).push({ t: S.tick, b: b.id, twist, how: '' });
  b.wooed = S.tick + WOO_LAST * WOO_STEP + 40; // nobody else is given her meanwhile: she has a suitor in the house
  wooPlan(S, W); return { ok: true };
}
// the people of the table as the words want them; one who has died keeps the name
function wooX(S, W, more) {
  const p = id => id ? S._a.get(id) || { id, gone: 1, trust: {}, wealth: 0, age: 0, ...W.N[id] } : null;
  const x = { a: p(W.a), b: p(W.b), k: p(W.k), r: p(W.r), f: p(W.f), t: p(W.t), L: p(W.L), G: W.Gn, pub: ['chief', 'elder'].includes(W.role) ? 1 : 0, v: W.val, d: W.d, own: W.own, far: W.far, open: W.open, full: WOO_FULL, lt: W.lt, n: W.used.give || 0, ...more };
  x.s = x.s || (x.r && !W.out ? x.r : x.f); x.dw = wooT(WOO_DREAM[W.dream].w, x, x.b).replace(/^чтобы/, 'чтобы'); return x;
}
function wooT(s, x, m) {
  const cut = (t, re, f) => t.replace(re, (_, p, q) => f ? q : p);
  return cut(cut(cut(s, /<([^|<>]*)\|([^<>]*)>/g, x.b.sex === 'f'), /\[([^|\[\]]*)\|([^\[\]]*)\]/g, x.a.sex === 'f'), /\{([^|{}]*)\|([^{}]*)\}/g, m && m.sex === 'f');
}
const wooSay = (S, W, f, m, more) => { const x = wooX(S, W, more); return wooT(typeof f === 'function' ? f(x) : f, x, m === undefined ? x.k : m); };
const wooClash = W => WOO_CLASH[`${W.dream}:${W.want}`] || null;

/* --- the two sides --- */
// …and not while the hidden thing stands in the way: a debt, a bargain of the elders, a false face, guests who are on the road
const wooHeld = (W, side) => side === 'b' ? W.twist === 'other' : W.twist === 'away' ? !W.sent : !!W.r && !W.out && !W.shut && (W.twist === 'owed' && !W.redeem || W.twist === 'forced' || W.twist === 'cruel');
const wooTop = (W, side) => (side === 'b' ? W.dd : W.wd) && !wooHeld(W, side) ? 3 : 1;
function wooMove(W, side, d, fx, tag) {
  const f = side === 'b' ? 'h' : 'kv', from = W[f], to = clamp(from + d, -3, d > 0 ? Math.max(from, wooTop(W, side)) : 3);
  if (to !== from) { W[f] = to; fx.push({ who: side, from, to, tag }); } else if (d > 0 && tag === 'word') W.warm++;
  return to - from;
}
const wooBuzz = (W, d, fx) => { const v = clamp(W.buzz + d, 0, 10); if (v !== W.buzz) { W.buzz = v; fx.push({ buzz: d }); } };
function wooPay(S, W, v, to, fx, barn) { const a = S._a.get(W.a), o = S._a.get(to), g = barn && S._g.get(W.gb); a.wealth = Math.max(0, a.wealth - v); if (o) o.wealth += v; else if (g) g.treasury += v; fx.push({ grain: -v }); }
const wooKnow = (S, W, what, fx) => { const f = { dream: 'kD', want: 'kW', twist: 'kT' }[what]; if (W[f]) return; W[f] = 1; fx.push({ know: what, text: wooWhat(S, W, what) }); };
const wooWhat = (S, W, what) => { const x = wooX(S, W); return what === 'dream' ? `${x.b.name} хочет${/^чтобы/.test(x.dw) ? ',' : ''} ${x.dw}` : what === 'want' ? `${x.k.name} хочет${/^чтобы/.test(wooSay(S, W, WOO_WANT[W.want].w)) ? ',' : ''} ${wooSay(S, W, WOO_WANT[W.want].w)}` : wooSay(S, W, WOO_TWIST[W.twist].sh); };

/* --- what the other side means to do --- */
function wooPlan(S, W) {
  const R = q => dramaRoll(S, `woo:${W.b}:${W.t0}:${q}`), done = W.used.plans || (W.used.plans = []);
  if (W.r && !W.out) {
    if ((W.even === 3 || W.even === 5 && W.twist === 'cruel') && W.twist !== 'forced' && W.twist !== 'test') { W.plan = { k: 'dirt' }; return; }
    const pool = ['song', 'gift', 'sack', 'roof'].filter(k => !done.includes(k) && !(W.twist === 'forced' && WOO_PLAN[k].to === 'b') && !(WOO_PLAN[k].to === 'k' && W.shut) && !(WOO_PLAN[k].to === 'b' && W.used.truth)), l = pool.length ? pool : W.shut ? ['song'] : ['sack', 'roof'];
    const to = W.h > W.kv ? 'b' : W.kv > W.h ? 'k' : R('side') < 0.5 ? 'b' : 'k', fit = l.filter(k => WOO_PLAN[k].to === to), use = fit.length && R('sly') < 0.75 ? fit : l;
    W.plan = { k: use[Math.floor(R('plan') * use.length)] };
  } else if (!W.r && !W.sent) {
    const l = ['work', 'asks', ...(W.twist === 'away' ? ['guest'] : [])].filter(k => k !== (done[done.length - 1] || ''));
    W.plan = { k: l[Math.floor(R('plan') * l.length)] };
  } else W.plan = null;
}
function wooPlanHit(W) { // [side, change] of tonight's plan
  const k = W.plan && W.plan.k; if (!k) return [];
  return (k === 'dirt' ? [['b', -1], ['k', -1]] : [[WOO_PLAN[k].to, k === 'sack' && W.twist === 'owed' ? -2 : -1]]).filter(([s]) => !(s === 'k' ? W.shut : W.used.truth)); // who knows the truth is not moved by him any more
}

const wooGone = (W, fx) => { if (W.used.truth && W.shut && !W.out) { W.out = 1; W.plan = null; fx.push({ out: 1 }); } }; // both know what he is: nobody lets him in

/* --- the hero's deeds --- */
function wooActs(S, W, who) {
  if (W.ph !== 'eve') return [];
  const x = wooX(S, W), out = [], T = s => wooT(typeof s === 'function' ? s(x) : s, x, x.k), cl = wooClash(W), cap = side => { const v = side === 'b' ? W.h : W.kv; return v >= wooTop(W, side); };
  const add = o => out.push({ to: who, ...o, label: T(o.label), note: o.note ? T(o.note) : '', off: o.off ? T(o.off) : '' });
  const hurt = !W.open && !W.used.give && cl && cl.hurt && W.kD && W.kW ? 'за спиной у <него|неё> это обидит: сначала скажите <ему|ей>' : '';
  if (who === W.b) {
    add({ op: 'walk', label: W.used.walk ? 'Побыть вдвоём' : 'Проводить до дома', gain: cap('b') ? 0 : 1, note: !W.used.walk ? 'узнаете, чего <он|она> хочет' : cap('b') ? (W.dd ? 'ближе уже некуда' : 'дальше одних прогулок мало') : '' });
    if (W.kD && !W.dd) { const V = WOO_VOW[W.dream], poor = W.dream === 'bread' && x.a.wealth < WOO_FULL; add({ op: 'vow', label: V.l(x), gain: 2, top: W.kT && wooHeld(W, 'b') ? 1 : 3, note: V.n(x), off: poor ? `в амбаре ${fmtM(x.a.wealth)}, этим не успокоить: нужно ${WOO_FULL}` : '' }); }
    if (cl && W.kD && W.kW && !W.open && !W.wd) add({ op: 'tell', label: `Рассказать, чего просит ${x.k.name}`, note: 'решите вдвоём, и родня вас не поссорит' });
    if (W.kT && W.twist === 'cruel' && !W.out && !W.used.truth) add({ op: 'truth', label: `Рассказать правду о ${wP(x.r)}`, gain: 1, note: `${x.r.name} больше не собьёт <его|её> с толку` });
    if (W.kT && W.twist === 'other') add({ op: 'match', label: `Отступиться и помочь им с ${wI(x.t)}`, note: 'вы останетесь без пары, зато двое будут вам обязаны всю жизнь' });
  } else if (who === W.k) {
    if (!W.kW) add({ op: 'ask', label: `Поговорить с ${wI(x.k)}`, gain: cap('k') ? 0 : 1, note: 'узнаете, чего здесь ждут от жениха|узнаете, чего здесь ждут от невестки'.split('|')[x.a.sex === 'f' ? 1 : 0] });
    else if (!W.wd || (W.want === 'hands' && W.kv < 3)) {
      const G = WOO_GIVE[W.want], price = W.want === 'price', bribe = W.want === 'name' && W.lt < 0, cost = price ? W.val : bribe ? 3 : 0;
      const wall = W.wd && wooHeld(W, 'k'); // he has already seen that it goes no further
      add({ op: 'give', label: G.l(x), gain: wall && W.kv >= 1 ? 0 : 2, top: wooHeld(W, 'k') && (W.kT || W.wd) ? 1 : 3, cost, off: cost > x.a.wealth ? 'не хватает зерна' : '', bad: !!hurt, note: hurt || (wall ? 'дальше что-то не пускает, и работой этого не сдвинуть' : W.want === 'stay' ? W.prom.some(p => p.w === 'road') && !W.open ? `а ${wD(x.b)} вы обещали увезти` : 'обещание со сроком' : bribe ? 'вождь за так о вас хорошо не скажет' : '') });
    }
    if (W.kW && !cap('k') && W.wd) add({ op: 'sit', label: 'Посидеть вечер за столом', gain: 1 });
    if (W.kT && W.twist === 'owed' && !W.shut) add({ op: 'redeem', label: `Отдать за ${wA(x.k)} долг`, gain: 3, cost: W.d, off: W.d > x.a.wealth ? 'не хватает зерна' : '', note: `${x.r.name} потеряет здесь силу` });
    if (W.kT && W.twist === 'cruel' && !W.shut && !W.out) add({ op: 'warn', label: `Рассказать правду о ${wP(x.r)}`, gain: 2, note: `${wA(x.r)} больше не пустят на порог` });
    if (W.twist === 'away' && !W.sent && W.kT) add({ op: 'send', label: 'Встретить чужих сватов на дороге', cost: 4, off: x.a.wealth < 4 ? 'не хватает зерна' : '', note: 'на пятый вечер они не приедут' });
    if (!W.r && !W.kT && W.twist) add({ op: 'watch', label: `Проследить за ${wI(x.k)}`, risk: W.hint ? 1 : 2, note: 'узнаете, что от вас скрывают' });
  } else if (who === W.r && !W.out) {
    if (!W.kT) add({ op: 'watch', label: `Проследить за ${wI(x.r)}`, risk: W.hint ? 1 : 2, note: 'узнаете, что от вас скрывают' });
    add({ op: 'face', label: 'Поговорить начистоту', risk: W.kT && W.twist === 'forced' ? 0 : 3, miss: 'подраться', note: 'сегодня ничего против вас не сделает' });
    if (!W.used.rumor) add({ op: 'rumor', label: 'Пустить дурной слух', gainK: 1, bad: true, note: 'о вас тоже начнут говорить; кто пустил, могут узнать' });
    if (W.kT && W.twist === 'cruel') add({ op: 'squeeze', label: 'Пригрозить, что расскажете', bad: true, note: 'перестанет приходить и станет вам врагом' });
  } else if (who === W.f && !W.used.friend) add({ op: 'friend', label: `Расспросить ${wA(x.f)}`, note: 'знает, чего <он|она> хочет, и видит больше вашего' });
  return out;
}
const wooEarly = W => W.ph === 'eve' && W.h > 0 && W.kv > 0 && W.even < W.last;
// nobody comes for a long while (the page was left, or a bot lives this life): the courting ends by itself
function wooLapse(S) { const W = wooW(S); if (wooOn(S) && S.tick - W.at > 25) wooEnd(S, W, 'quit'); }
function wooAct(S, o) {
  const W = wooW(S); if (!wooOn(S)) return { ok: false, why: 'никакого сватовства сейчас нет' }; W.at = S.tick;
  if (W.ph === 'ask') return wooAnswer(S, W, o);
  if (W.ph === 'talk') return wooTalkAct(S, W, o);
  if (W.ph === 'choice') return wooChoose(S, W, o);
  if (W.ph !== 'eve') return { ok: false, why: 'вечер кончился' };
  if (o.op === 'early') { if (!wooEarly(W)) return { ok: false, why: 'рано: ещё не все на вашей стороне' }; W.plan = null; wooTable(S, W); return { ok: true, table: 1 }; }
  const A = wooActs(S, W, o.to).find(q => q.op === o.op); if (!A) return { ok: false, why: 'сейчас так не сделать' }; if (A.off) return { ok: false, why: A.off };
  if (o.op === 'match') return wooEnd(S, W, 'match');
  const x = wooX(S, W), fx = [], R = q => dramaRoll(S, `woo:${W.b}:${W.t0}:${q}`), a = x.a, b = x.b, k = x.k, r = x.r, say = (f, m, more) => wooSay(S, W, f, m, more), cl = wooClash(W), res = { ok: true, op: o.op, title: A.label, text: '', fx };
  const live = q => !!q && !q.gone;
  if (o.op === 'walk') {
    const n = W.used.walk = (W.used.walk || 0) + 1; res.text = n === 1 && !W.kD ? say(WOO_DREAM[W.dream].say) : say(WOO_WALK[(n + W.t0) % WOO_WALK.length]);
    if (n === 1) wooKnow(S, W, 'dream', fx); wooMove(W, 'b', 1, fx, 'walk'); wooBuzz(W, 1, fx); if (live(b)) bump(b, a, 0.06);
  } else if (o.op === 'vow') {
    res.text = say(WOO_VOW[W.dream].t); W.dd = 1; wooMove(W, 'b', 2 + Math.min(1, W.warm), fx, 'vow'); if (live(b)) bump(b, a, 0.1);
    if (wooHeld(W, 'b') && !W.kT) { res.text += ' ' + say(WOO_STUCK[W.twist]); W.hint = 1; fx.push({ stuck: 'b' }); }
    if (['quiet', 'rise'].includes(W.dream) || (W.dream === 'house' && !W.own) || (W.dream === 'road' && !W.far)) { W.prom.push({ w: W.dream, to: 'b' }); if (W.dream === 'road' && W.prom.some(p => p.w === 'stay') && !W.open) W.lie = 1; }
  } else if (o.op === 'tell') { W.open = 1; res.text = say(cl.tell); fx.push({ open: 1 }); if (live(b)) bump(b, a, 0.05); }
  else if (o.op === 'truth') { W.used.truth = 1; res.text = `${b.name} слушает и кивает. «Я догадывал${fem(b, 'ся', 'ась')}, — говорит. — Спасибо, что сказал${fem(a, '', 'а')} мне, а не всем».`; wooMove(W, 'b', 1, fx, 'truth'); wooGone(W, fx); }
  else if (o.op === 'ask') { res.text = say(WOO_WANT[W.want].say); wooKnow(S, W, 'want', fx); wooMove(W, 'k', 1, fx, 'ask'); if (live(k)) bump(k, a, 0.05); }
  else if (o.op === 'give') {
    const paid = A.cost || 0, n = W.used.give || 0; res.text = say(WOO_GIVE[W.want].t, k, { paid, n }); W.used.give = n + 1; W.wd = 1;
    if (paid) wooPay(S, W, paid, W.want !== 'price' ? W.L : x.pub ? 0 : W.k, fx, W.want === 'price' && x.pub);
    wooMove(W, 'k', A.gain + (n ? 0 : Math.min(1, W.kwarm || 0)), fx, 'give'); if (live(k)) bump(k, a, 0.1);
    if (wooHeld(W, 'k') && !W.kT) { res.text += ' ' + say(WOO_STUCK[W.twist]); W.hint = 1; fx.push({ stuck: 'k' }); }
    if (W.want === 'stay') { W.prom.push({ w: 'stay', to: 'k', y: W.open ? 1 : 2 }); if (W.prom.some(p => p.w === 'road') && !W.open) W.lie = 1; }
    if (W.want === 'peace') { wooMend(S, k, a); a.status -= 0.2; }
    if (cl && cl.hurt && !W.open && !n) { res.text += ' ' + say(cl.hurt); wooMove(W, 'b', -2, fx, 'hurt'); }
  } else if (o.op === 'sit') { res.text = `${k.name} достаёт кости. Вы проигрываете три раза подряд, и вам за это рады.`; wooMove(W, 'k', 1, fx, 'sit'); }
  else if (o.op === 'redeem') { res.text = say(WOO_DO.redeem, r); wooPay(S, W, W.d, W.r, fx); W.shut = W.redeem = 1; W.wd = 1; wooMove(W, 'k', 3, fx, 'redeem'); if (live(k)) { bump(k, a, 0.3); bond(S, k, a, 'debt', `${fem(a, 'отдал', 'отдала')} за меня долг`, 0.5); } }
  else if (o.op === 'warn') { res.text = say(WOO_DO.warn); W.shut = 1; W.wd = 1; wooMove(W, 'k', 2, fx, 'warn'); wooGone(W, fx); }
  else if (o.op === 'send') { res.text = say(WOO_DO.send); wooPay(S, W, 4, 0, fx); W.sent = 1; W.plan = null; wooMove(W, 'k', 1, fx, 'send'); }
  else if (o.op === 'friend') {
    W.used.friend = 1; W.hint = 1; const kn = W.kD; res.text = (kn ? '' : say(WOO_DO.friend, x.f) + ' ') + say(WOO_TWIST[W.twist].talk, x.f); wooKnow(S, W, 'dream', fx);
    if (['other', 'test', 'away'].includes(W.twist)) wooKnow(S, W, 'twist', fx); else fx.push({ hint: 1 });
  } else if (o.op === 'watch') {
    if (R('watch') * 6 < A.risk) { W.caught = 1; res.text = say(WOO_DO.caught); wooBuzz(W, 2, fx); wooMove(W, 'b', W.twist === 'test' ? -2 : -1, fx, 'spy'); W.hint = 1; }
    else { res.text = `${say(WOO_DO.watch)} ${say(WOO_TWIST[W.twist].see)}`; wooKnow(S, W, 'twist', fx); }
  } else if (o.op === 'rumor') { W.used.rumor = 1; res.text = say(WOO_DO.rumor, r); wooMove(W, 'k', 1, fx, 'rumor'); wooBuzz(W, 2, fx); if (live(r)) r.rep = clamp((r.rep || 0) - 0.05, -1, 1); }
  else if (o.op === 'squeeze') { W.out = 1; W.foe = 1; W.plan = null; res.text = say(WOO_DO.squeeze, r); fx.push({ out: 1 }); if (live(r)) { bump(r, a, -0.4); bond(S, r, a, 'enemy', `${fem(a, 'пригрозил', 'пригрозила')} рассказать обо мне`, 0.6); } }
  else if (o.op === 'face') {
    if (W.twist === 'forced') { wooKnow(S, W, 'twist', fx); W.out = 1; W.pal = 1; W.plan = null; res.text = say(WOO_DO.dropped, r); fx.push({ out: 1 }); wooMove(W, 'k', 1, fx, 'face'); if (live(r)) { bump(r, a, 0.3); bump(a, r, 0.2); bond(S, r, a, 'friend', 'отпустили друг друга с миром', 0.5); } }
    else if (R('face') * 6 < A.risk) { W.fight = 1; res.text = say(WOO_DO.fight, r); wooMove(W, 'k', -1, fx, 'fight'); wooBuzz(W, 2, fx); if (W.dream === 'quiet' || W.twist === 'test') wooMove(W, 'b', -1, fx, 'fight'); if (live(r)) { bump(r, a, -0.2); bond(S, r, a, 'rival', 'подрались из-за сватовства', 0.4); } }
    else { res.text = say(WOO_DO.talked, r) + (W.kT ? '' : ' ' + say(WOO_TWIST[W.twist].talk.length ? WOO_TWIST[W.twist].see : '', k)); wooKnow(S, W, 'twist', fx); }
  }
  // the other side goes on with its evening, unless the hero has been in its way
  const P = W.plan, who = o.to === W.b ? 'b' : o.to === W.k ? 'k' : o.to === W.r ? 'r' : '';
  if (P) {
    const D = WOO_PLAN[P.k], beat = who === 'r' || (who && D.to === who) || (W.shut && D.to === 'k'), pfx = []; (W.used.plans || (W.used.plans = [])).push(P.k);
    if (!beat) for (const [s, d] of wooPlanHit(W)) wooMove(W, s, d, pfx, P.k);
    if (who !== 'r' || P.k === 'dirt') res.other = { k: P.k, beat: beat ? 1 : 0, text: say(beat ? D.b : D.d, W.r ? r : k), fx: pfx };
  }
  W.plan = null; W.acts = (W.acts || []); W.acts.push([W.even, o.op, o.to]);
  const q = wooPick(S, W, who || (o.to === W.f ? 'f' : '')); if (q) { W.ask = q; W.ph = 'ask'; } else W.ph = 'over';
  W.log.push([W.even, res.title, res.other ? W.r || W.k : 0, res.other ? res.other.beat : 0]); return res;
}
// an old grudge laid down
function wooMend(S, k, a) { for (const [p, q] of [[k, a], [a, k]]) { const z = bondOf(p, q); if (z && ['rival', 'enemy'].includes(z[0])) delete p.bonds[q.id]; } bump(k, a, 0.25); }

/* --- somebody turns to him: a line and three answers --- */
function wooPick(S, W, who) {
  const x = wooX(S, W), R = q => dramaRoll(S, `woo:${W.b}:${W.t0}:${q}`);
  const can = q => !W.q.includes(q.id) && (q.on === who || q.on === '*' && who !== 'b' && who !== 'k') && (!q.of || q.of === W.dream || q.of === W.want) && (!q.twist || q.twist === W.twist) && (q.need !== 'r' || W.r && !W.out) && (!q.live || W.r && !W.out) && (!q.if || q.if(W)) && (!q.own || q.own({ kid: ['father', 'mother'].includes(W.role) }));
  const l = WOO_ASK.filter(can); if (!l.length) return null;
  // what belongs to these very people comes first
  const own = l.filter(q => q.of || q.twist), use = own.length && R('own') < 0.75 ? own : l, q = use[Math.floor(R('ask') * use.length)];
  W.q.push(q.id); return q.id;
}
function wooAskView(S, W) {
  const q = WOO_ASK.find(z => z.id === W.ask), x = wooX(S, W), sp = q.on === 'b' ? x.b : q.on === 'k' ? x.k : q.on === 'r' ? x.r : x.f;
  return { id: q.id, who: sp.id, name: sp.name, text: wooT(q.q(x), x, sp), opts: q.o.map((o, i) => ({ op: `a${i}`, label: wooT(o[0], x, sp) })) };
}
function wooAnswer(S, W, o) {
  const q = WOO_ASK.find(z => z.id === W.ask), i = +String(o.op).slice(1), A = q && q.o[i]; if (!A) return { ok: false, why: 'сейчас так не ответить' };
  const x = Object.assign(wooX(S, W), { dream: W.dream, twist: W.twist, h: W.h, kv: W.kv }), sp = q.on === 'b' ? x.b : q.on === 'k' ? x.k : q.on === 'r' ? x.r : x.f, fx = [], V = z => typeof z === 'function' ? z(x) : z;
  const d = V(A[1]), text = wooT(V(A[2]), x, sp), ex = V(A[3]) || '';
  const side = q.on === 'k' ? 'k' : 'b';
  if (d > 0 && !wooMove(W, side, 1, fx, 'word')) { if (side === 'k') W.kwarm = 1; fx.push({ warm: side }); } else if (d < 0) wooMove(W, side, -1, fx, 'word');
  if (ex === 'want') wooKnow(S, W, 'want', fx); if (ex === 'twist') wooKnow(S, W, 'twist', fx); if (ex === 'dirt') W.dirty = 1; if (ex === 'bup') wooMove(W, 'b', 1, fx, 'word');
  if (ex === 'hush') wooBuzz(W, -1, fx); if (ex === 'bet') { wooBuzz(W, 1, fx); W.bet = 1; }
  W.ph = 'over'; W.ask = null;
  return { ok: true, title: wooT(A[0], x, sp), text, fx, was: 'ask', who: sp.id };
}
// the days between two evenings have passed in the world
function wooNext(S) {
  const W = wooW(S); if (!wooOn(S) || W.ph !== 'over') return { ok: false, why: 'вечер ещё не кончился' };
  const x = wooX(S, W); W.morning = []; W.at = S.tick;
  if (x.b.gone || x.k.gone || x.b.captive || x.b.spouse || x.a.spouse) return wooEnd(S, W, 'gone');
  if (W.r && !W.out && (x.r.gone || x.r.spouse || x.r.captive)) { W.out = 1; W.morning.push(x.r.gone ? `${x.r.name} больше не придёт: ${fem(x.r, 'его', 'её')} не стало.` : `${x.r.name} больше не придёт: ${x.r.spouse ? 'у него теперь своя семья'.replace('него', fem(x.r, 'него', 'неё')) : 'не до того'}.`); }
  if (x.f.gone) { const T = wooCast(S, x.a, x.b); if (T && T.f) { W.f = T.f.id; W.N[W.f] = { name: T.f.name, sex: T.f.sex }; } }
  W.even++;
  if (W.buzz >= WOO_BUZZ && W.even < W.last) { W.last = W.even; W.morning.push(`О вас говорит вся деревня, и ${x.k.name} больше не хочет ждать. Решать будут сегодня.`); }
  if (W.even > W.last || W.buzz >= WOO_BUZZ && W.even === W.last && W.last < WOO_LAST) { wooTable(S, W); return { ok: true, table: 1 }; }
  wooPlan(S, W); W.ph = 'eve'; return { ok: true };
}

/* --- the last evening: both houses at one table, everything said aloud --- */
function wooTable(S, W) {
  W.ph = 'talk'; const k = !!(W.r && !W.out);
  const x = wooX(S, W), l = [];
  if (W.lie) l.push('lie'); if (W.twist === 'owed' && !W.redeem && k) l.push('debt'); if (W.twist === 'cruel' && k) l.push('meek'); if (W.twist === 'away' && !W.sent) l.push('guests'); if (W.used.rumor && k) l.push('slur'); if (W.caught) l.push('spy');
  if (x.a.wealth < 8) l.push('poor'); if (!W.own && !W.lead) l.push('roof'); l.push('brag');
  const foe = WOO_DREAM[W.dream].foe, others = Object.keys(WOO_DREAM).filter(d => d !== W.dream), R = q => dramaRoll(S, `woo:${W.b}:${W.t0}:${q}`);
  const bad = others.filter(d => WOO_DREAM[d].foe.includes(W.dream)), t1 = (bad.length ? bad : others)[Math.floor(R('trap') * (bad.length || others.length))], rest = others.filter(d => d !== t1), t2 = rest[Math.floor(R('trap') * rest.length)];
  W.gat = { r: 0, hit: l[0], lines: [W.dream, t1, t2].map(d => [R('line'), d]).sort((p, q) => p[0] - q[0]).map(q => q[1]) };
}
const wooHitFx = (W, k) => ({ lie: [-2, -1], debt: [0, -2], guests: [0, -2], slur: [-1, -1], spy: [-1, -1], poor: [W.dream === 'bread' ? -2 : -1, -1], roof: [W.dream === 'house' && !W.dd ? -2 : -1, 0], meek: [W.used.truth ? 0 : -1, W.shut ? 0 : -2], brag: [-1, -1] })[k];
function wooTalkOpts(S, W) {
  const x = wooX(S, W), G = W.gat, a = x.a, T = (s, m) => wooT(typeof s === 'function' ? s(x) : s, x, m || x.k), out = [];
  if (G.r === 0) {
    if (!W.wd) {
      const N = WOO_ASKED[W.want], cost = W.want === 'price' ? Math.ceil(W.val * 1.4) : W.want === 'hands' ? 6 : 0;
      out.push({ op: 'now', label: T(N.l), k: W.want === 'name' && W.lt < 0 ? -1 : 2, cost, off: cost > a.wealth ? 'не хватает зерна' : '', note: W.want === 'stay' && W.prom.some(p => p.w === 'road') && !W.open ? T(`а ${wD(x.b)} вы обещали увезти`) : W.want === 'name' ? 'вождь скажет то, что о вас думает' : '', hide: W.want === 'name' ? 1 : 0 });
      out.push({ op: 'her', label: T('Пусть спросят <его|её>'), b: W.dream === 'free' ? 2 : 1, k: -1 }, { op: 'hush', label: 'Промолчать', k: -1 });
    } else out.push({ op: 'feast', label: WOO_FEAST.feast[0], k: 1, b: W.dream === 'bread' ? -1 : 0, cost: WOO_FEASTV, off: a.wealth < WOO_FEASTV ? 'не хватает зерна' : '', note: 'вся деревня это запомнит' }, { op: 'half', label: WOO_FEAST.half[0] }, { op: 'none', label: WOO_FEAST.none[0], k: -1, b: ['quiet', 'road'].includes(W.dream) ? 1 : 0 });
  } else if (G.r === 1) {
    if (W.pal) return [{ op: 'ok', label: 'Поклониться', b: 1, k: 1 }];
    const [hb, hk] = wooHitFx(W, G.hit), half = v => v < -1 ? v + 1 : v < 0 ? 0 : v, soft = hb < 0 && hk < 0 ? [half(hb), hk] : [half(hb), half(hk)];
    if (W.kT && W.twist === 'cruel' && W.r && !W.out) out.push({ op: 'trump', label: WOO_REP.trump.l(x), b: 1, k: 2, note: `${x.r.name} вам этого не простит` });
    if (G.hit === 'debt' && W.kT) out.push({ op: 'redeem', label: WOO_REP.redeem.l(), k: 2, cost: W.d, off: W.d > a.wealth ? 'не хватает зерна' : '' });
    if (G.hit === 'guests') out.push({ op: 'turn', label: T(WOO_REP.turn.l), k: W.h > 0 ? 1 : -2, hide: 1, note: T('поверят, если <он|она> кивнёт') });
    out.push({ op: 'own', label: T(WOO_HIT[G.hit].lab), b: soft[0] + (W.twist === 'test' ? 1 : 0), k: soft[1], hide: W.twist === 'test' && !W.kT ? 1 : 0 });
    out.push({ op: 'joke', label: WOO_REP.joke.l, risk: 3, miss: 'не засмеются', b: hb, k: hk, note: 'засмеются — и удар пропадёт' });
    if (W.r && !W.out) out.push({ op: 'hit', label: WOO_REP.hit.l, b: W.dream === 'quiet' || W.twist === 'test' ? -2 : 0, k: -1, bad: true, hide: 1, note: 'удар пропадёт, но это увидят все' });
  } else out.push(...G.lines.map(d => ({ op: `l_${d}`, label: WOO_DREAM[d].fit })));
  return out;
}
function wooTalkView(S, W) {
  const G = W.gat, x = wooX(S, W), hit = G.r === 1 && !W.pal ? wooHitFx(W, G.hit) : null, sp = G.r === 0 ? x.k : G.r === 2 ? x.b : W.pal ? x.r : x.s;
  const text = G.r === 0 ? wooSay(S, W, W.wd ? WOO_FEAST.q : WOO_ASKED[W.want].q) : G.r === 1 ? wooSay(S, W, W.pal ? WOO_PAL : WOO_HIT[G.hit].q) : wooSay(S, W, WOO_WHY);
  return { r: G.r, who: G.hit === 'guests' && G.r === 1 ? 0 : sp.id, name: G.hit === 'guests' && G.r === 1 ? `Сваты из «${W.Gn}»` : sp.name, text, hit, opts: wooTalkOpts(S, W).map(o => ({ ...o, b: o.hide ? 0 : o.b || 0, k: o.hide ? 0 : o.k || 0 })) };
}
function wooTalkAct(S, W, o) {
  const G = W.gat, A = wooTalkOpts(S, W).find(q => q.op === o.op); if (!A) return { ok: false, why: 'сейчас так не ответить' }; if (A.off) return { ok: false, why: A.off };
  const x = wooX(S, W), fx = [], say = (f, m) => wooSay(S, W, f, m), R = q => dramaRoll(S, `woo:${W.b}:${W.t0}:${q}`), res = { ok: true, op: o.op, title: A.label, text: '', fx, was: 'talk', r: G.r };
  let b = A.b || 0, k = A.k || 0;
  if (G.r === 0) {
    if (o.op === 'now') {
      res.text = say(WOO_ASKED[W.want].t); if (k > 0) W.wd = 1; if (A.cost) wooPay(S, W, A.cost, W.want === 'price' && !x.pub ? W.k : 0, fx, x.pub);
      if (W.want === 'stay') { W.prom.push({ w: 'stay', to: 'k', y: 2 }); if (W.prom.some(p => p.w === 'road') && !W.open) { W.lie = 1; G.hit = 'lie'; } }
      if (W.want === 'peace') wooMend(S, x.k, x.a);
    } else if (o.op === 'her') { res.text = say(WOO_HER); if (W.dream === 'free') W.dd = 1; } else if (o.op === 'hush') res.text = say(WOO_HUSH);
    else { res.text = say(WOO_FEAST[o.op][1]); W.feast = o.op; }
  } else if (G.r === 1) {
    if (o.op === 'ok') res.text = 'Вы кланяетесь. За столом становится теплее, хотя дверь открыта.';
    else if (o.op === 'own') res.text = say(WOO_HIT[G.hit].own, x.s);
    else if (o.op === 'trump') { res.text = say(WOO_REP.trump.t, x.r); W.truth = 1; W.out = 1; fx.push({ out: 1 }); if (!x.r.gone) { bump(x.r, x.a, -0.5); bond(S, x.r, x.a, 'enemy', `${fem(x.a, 'опозорил', 'опозорила')} меня при всех`, 0.8); x.r.rep = clamp((x.r.rep || 0) - 0.25, -1, 1); } }
    else if (o.op === 'redeem') { res.text = say(WOO_REP.redeem.t, x.r); wooPay(S, W, W.d, W.r, fx); W.redeem = 1; W.wd = 1; if (!x.k.gone) bond(S, x.k, x.a, 'debt', `${fem(x.a, 'отдал', 'отдала')} за меня долг`, 0.5); }
    else if (o.op === 'turn') { res.text = say(W.h > 0 ? WOO_REP.turn.win : WOO_REP.turn.lose); if (W.h > 0) W.wd = W.sent = 1; }
    else if (o.op === 'joke') { const ok = R('joke') * 6 >= A.risk; res.text = say(ok ? WOO_REP.joke.win : WOO_REP.joke.lose, x.s); if (ok) b = k = 0; }
    else { res.text = say(WOO_REP.hit.t, x.r); W.fight = 1; if (!x.r.gone) { bump(x.r, x.a, -0.4); bond(S, x.r, x.a, 'enemy', `${fem(x.a, 'ударил', 'ударила')} меня при всех`, 0.6); } }
  } else {
    const d = o.op.slice(2); if (d === W.dream) { b = 1; W.dd = 1; res.text = `${x.b.name} молчит. Потом встаёт и пересаживается на вашу сторону стола.`; }
    else { b = WOO_DREAM[d].foe.includes(W.dream) ? -1 : 0; res.text = b ? say(WOO_DREAM[d].no) : wooSay(S, W, '<Он|Она> слушает, наклонив голову. Хорошие слова. Только не про <него|неё>.'); }
  }
  if (b) wooMove(W, 'b', b, fx, 'talk'); if (k) wooMove(W, 'k', k, fx, 'talk');
  G.r++; if (G.r > 2) wooVerdict(S, W);
  return res;
}
const wooNeed = W => W.r && !W.out ? 1 : 0; // with a rival at the table «still thinking» means «him»
function wooVerdict(S, W) {
  if (W.buzz >= 4) W.kv = clamp(W.kv - 1, -3, 3), W.loud = 1;
  const yb = W.h >= 1, yk = W.kv >= wooNeed(W); W.yes = [yb ? 1 : 0, yk ? 1 : 0];
  if (yb && yk) { W.ph = 'sum'; W.how = 'wed'; } else if (yb) { W.ph = 'choice'; W.fork = 'run'; } else if (yk && W.kv >= 1) { W.ph = 'choice'; W.fork = 'cold'; } else { W.ph = 'sum'; W.how = 'lost'; }
}
function wooForkView(S, W) {
  const x = wooX(S, W), T = s => wooT(s, x, x.k);
  if (W.fork === 'run') return { title: T(`${x.b.name} согласен, ${x.k.name} — нет|${x.b.name} согласна, ${x.k.name} — нет`).split('|')[x.b.sex === 'f' ? 1 : 0], text: T(`${x.k.name} встаёт: «Разговор окончен». ${x.b.name} смотрит на вас и ничего не говорит, но всё понятно. Что вы сделаете?`), opts: [
    W.lead ? { op: 'rule', label: 'Приказать как вождь', bad: true, note: T(`${x.k.name} станет вам врагом, а деревня запомнит, как это было`) } : { op: 'run', label: 'Уйти вместе этой ночью', bad: true, note: 'поставите свой двор в стороне, без родни и почти без запаса; обе деревни вам этого не простят' },
    { op: 'wait', label: 'Ждать год', note: T('<он|она> будет ждать, а вы попробуете ещё раз') }, { op: 'let', label: 'Поклониться и уйти', note: 'сватовство окончено' }] };
  return { title: T(`${x.k.name} {согласен|согласна}, ${x.b.name} — нет`), text: T(`«По рукам», — говорит ${x.k.name} и протягивает вам руку через стол. ${x.b.name} смотрит в окно. За окном темно, смотреть там не на что.`), opts: [
    { op: 'cold', label: 'Ударить по рукам', bad: true, note: T('свадьба будет, но <он|она> вас не выбирал<|а> и помнить это будет долго') }, { op: 'let', label: T('«Не хочет — не надо»'), note: T(`${x.k.name} обидится, а <он|она> запомнит это с другой стороны`) }] };
}
function wooChoose(S, W, o) {
  const V = wooForkView(S, W), A = V.opts.find(q => q.op === o.op); if (!A) return { ok: false, why: 'сейчас так не сделать' };
  return wooEnd(S, W, o.op);
}
// after the sum of the evening is shown, the end is written into the world
function wooFinish(S) { const W = wooW(S); if (!wooOn(S) || W.ph !== 'sum') return { ok: false, why: 'ещё не всё сказано' }; return wooEnd(S, W, W.how); }
function wooQuit(S) { const W = wooW(S); if (!wooOn(S)) return { ok: false, why: 'отступать не от чего' }; return wooEnd(S, W, 'quit'); }

/* --- the end is real --- */
const WOO_TERM = { house: 1, quiet: 2, rise: 2, road: 2 };
function wooEnd(S, W, how) {
  const x = wooX(S, W), { a, b, k, r, t } = x, f = a.sex === 'f' ? a : b, m = a.sex === 'f' ? b : a, after = [], prom = [], H = S.hero, T = s => wooT(s, x, x.k), ok = q => !!q && !q.gone;
  const wed = ['wed', 'cold', 'rule'].includes(how), last = H.woos[H.woos.length - 1]; last.how = how; delete b.wooed;
  let key0 = how;
  if ((wed || how === 'run') && (!ok(b) || b.spouse || a.spouse || kin(f, m))) return wooEnd(S, W, 'gone');
  if (wed) {
    const home = b.group; marry(S, f, m); if (ok(k) && how === 'wed') { bump(k, a, 0.15); bump(a, k, 0.1); }
    if (how === 'wed') {
      bump(b, a, 0.08 * W.h); bond(S, b, a, 'love', W.open ? 'с самого начала были заодно' : 'пять вечеров', 0.4 + 0.1 * W.h); bond(S, a, b, 'love', 'пять вечеров', 0.6);
      key0 = W.truth ? 'truth' : W.redeem ? 'redeem' : W.lie ? 'liar' : W.fight ? 'fight' : W.pal ? 'pal' : W.open ? 'open' : W.want === 'price' && W.wd ? 'paid' : W.prom.length ? 'vow' : 'plain';
      after.push(T(`${b.name} ${b.group === home || a.group === home ? 'приходит к вам с одним узлом' : 'приезжает к вам с одним узлом'}. В узле подушка и что-то завёрнутое в тряпку. «Потом покажу», — говорит <он|она>.`));
    } else {
      bump(b, a, -0.35); bond(S, b, a, 'rival', how === 'rule' ? 'взяли приказом' : 'отдали за меня, не спросив', 0.45);
      if (how === 'cold') after.push(T(`${b.name} делает по дому всё, что надо, и ни слова сверх того. Однажды вы просите соли. <Он|Она> ставит соль. Это и был весь разговор за день.`));
      else { bump(b, a, 0.45); bump(k, a, -0.5); if (ok(k)) bond(S, k, a, 'enemy', T('{взял|взяла} моего ребёнка приказом'.replace('{взял|взяла}', fem(a, 'взял', 'взяла'))), 0.7); const g = S._g.get(a.group); if (g) g.legit = clamp((g.legit ?? 0.5) - 0.08, 0, 1); after.push(`${k.name} молча выносит узел за порог. С этого дня ${fem(k, 'он', 'она')} с вами не здоровается. Деревня это видит.`); }
    }
    for (const p of W.prom) { const o = oathGive(S, { k: 'bride', by: a.id, to: p.to === 'k' ? k.id : b.id, what: { w: p.w, g: p.w === 'stay' || p.w === 'road' ? W.gb : a.group, m: b.id }, due: S.tick + WOO_YEAR * (p.y || (W.open && p.w === 'road' ? 4 : WOO_TERM[p.w])) }); if (o) prom.push(`${p.to === 'k' ? k.name : b.name}: ${oathText(S, o)}`); }
    if (W.feast === 'feast') { const g = S._g.get(a.group); wooSpend(a, WOO_FEASTV); if (g) for (const id of g.members) { const q = S._a.get(id); if (q && q !== a) bump(q, a, 0.04); } after.push('Гуляли два дня. На второй день пришли даже те, кто с вами не здоровался.'); }
    if (W.twist === 'other' && ok(t)) { bond(S, b, t, 'love', 'до свадьбы', 0.6); if (W.kT) after.push(`${t.name} на свадьбу не ${fem(t, 'пришёл', 'пришла')}. Вы оба это заметили и оба промолчали.`); }
  } else if (how === 'run') {
    elope(S, f, m); if (ok(k)) { bump(k, a, -0.4); bond(S, k, a, 'enemy', `${fem(a, 'увёл', 'увела')} ${fem(b, 'моего сына', 'мою дочь')}`.replace(/мо(его|ю) (сына|дочь)/, ['father', 'mother'].includes(W.role) ? '$&' : wA(b)), 0.6); }
    after.push(T(`К утру вы далеко. ${b.name} идёт впереди и ни разу не оборачивается. Первую ночь вы спите под телегой, которой у вас нет.`));
  } else if (how === 'wait') {
    last.until = S.tick + WOO_YEAR - 40; b.wooed = S.tick + WOO_YEAR + 30; bump(b, a, 0.2); bond(S, b, a, 'love', 'обещали ждать', 0.5); after.push(T(`Вы видитесь у колодца и говорите о погоде. Никто не говорит о погоде так подолгу.`));
  } else if (how === 'let') {
    if (W.fork === 'cold') { bump(b, a, 0.35); bond(S, b, a, 'debt', 'не стал<|а> брать против воли'.replace(/<\|а>/, fem(a, '', 'а')), 0.55); a.rep = clamp((a.rep || 0) + 0.06, -1, 1); if (ok(k)) bump(k, a, -0.2); after.push(T(`Утром у вашей двери стоит горшок с кашей. Кто принёс, вы не видели. Каша ещё тёплая.`)); }
    else { bump(b, a, -0.1); after.push(T(`${b.name} проводит вас глазами до калитки. Дальше не провожает.`)); }
  } else if (how === 'match') {
    if (ok(t) && ok(b) && wooFree(S, t) && wooFree(S, b)) { marry(S, t.sex === 'f' ? t : b, t.sex === 'f' ? b : t); for (const q of [b, t]) { bump(q, a, 0.45); bond(S, q, a, 'debt', `${fem(a, 'отступился', 'отступилась')} и ${fem(a, 'помог', 'помогла')} нам пожениться`, 0.75); } }
    a.rep = clamp((a.rep || 0) + 0.08, -1, 1); if (ok(k)) bump(k, a, -0.1); after.push(`Вы говорите с ${wI(k)} вместо ${wG(t)}. Оказывается, за другого просить гораздо легче.`, `${b.name} и ${t.name} назовут сына вашим именем. Или хотя бы козу.`);
  } else if (how === 'lost') {
    key0 = 'none'; if (W.r && !W.out && ok(r) && ok(b) && wooFree(S, r) && wooFree(S, b) && W.twist !== 'forced' && W.h + W.kv < 0 && !kin(r, b)) { marry(S, r.sex === 'f' ? r : b, r.sex === 'f' ? b : r); key0 = 'lost'; after.push(T(`${b.name} теперь живёт с ${wI(r)}. При встрече вы здороваетесь первым. Кто-то же должен.`.replace('первым', fem(a, 'первым', 'первой')))); bond(S, a, r, 'rival', `${wA(b)} отдали не мне`, 0.4); }
    else after.push(T(`${k.name} закрывает за вами дверь аккуратно, чтобы не хлопнула. От этого только хуже.`));
  } else if (how === 'quit') { if (ok(b)) bump(b, a, -0.12); if (ok(k)) bump(k, a, -0.08); after.push(W.h > 0 ? T(`${b.name} ещё два вечера не закрывал<|а> ставень. Потом закрыл<|а>.`) : 'Этого почти никто не заметил.'); }
  else after.push(`Свадебный разговор откладывают. Вы уносите свои подарки обратно.`);
  if (r && ok(r) && !W.pal && !W.foe && !W.truth && (wed || how === 'run') && W.twist !== 'forced') { bond(S, r, a, 'rival', `${wA(b)} отдали не за меня`.replace('отдали не за меня', a.sex === 'f' ? 'увели у меня' : 'отдали не за меня'), 0.4); after.push(how === 'run' ? `${r.name} приходит утром с подарком. Отдавать его уже некому.` : `${r.name} на вашей свадьбе не ${fem(r, 'ел', 'ела')} и не ${fem(r, 'пил', 'пила')}. Это заметили все.`); }
  if (W.foe && wed) after.push(`${r.name} проходит мимо вашего двора каждый вечер и считает шаги.`);
  const E = WOO_END[key0], hid = []; if (!W.kT) hid.push(T(WOO_TWIST[W.twist].sh(x)) + '.'); if (!W.kD) hid.push(wooWhat(S, W, 'dream') + '.'); if (!W.kW) hid.push(wooWhat(S, W, 'want') + '.');
  W.ph = 'end'; W.end = { how, key: key0, name: wooT(E[0], x, x.r), line: wooT(E[1], x, x.r), after, prom, hid, ok: wed || how === 'run' ? 1 : 0 }; W.plan = null;
  bio(S, a, 'love', T({ wed: `Пять вечеров, и ${b.name} выбирает [его|её]`, cold: `Берёт ${wA(b)} без <его|её> согласия`, rule: `Берёт ${wA(b)} приказом`, run: `Уходит ночью вместе с ${wI(b)}`, wait: `Договаривается с ${wI(b)} ждать год`, let: `Отступается от ${wG(b)}`, match: `Отступается и женит ${wA(b)}`, lost: `Сватается к ${wD(b)}: отказ`, quit: `Перестаёт ходить к ${wD(b)}`, gone: `Сватовство к ${wD(b)} сорвалось` }[how]));
  wncBack(S, 'quit'); return { ok: true, end: 1, how };
}
const wooSpend = (a, v) => { a.wealth = Math.max(0, a.wealth - v); };

/* --- what was promised on the way: a word with a term --- */
OATH_KINDS.bride = { word: 'обещание до свадьбы', group: 'word', ready: true, cmd: false, inh: 'none',
  text: (S, o) => {
    const t = `до ${dateTo(o.due, S.climate).replace(/года (\d+)/, '$1-го года')}`, w = o.what.w;
    return w === 'quiet' ? `не бороться за место вождя ${t}` : w === 'stay' ? `не уезжать из деревни ${t}` : `${t} ${{ house: 'поставить свою избу', rise: 'добиться, чтобы вас слушали на сходе', road: 'перебраться в другую деревню' }[w]}`;
  },
  done(S, o) {
    const a = S._a.get(o.by), w = o.what.w, g = a && a.group && S._g.get(a.group), end = S.tick >= o.due; if (!a) return '';
    if (a.spouse !== o.what.m) { oathEnd(S, o, 'void', 'вместе больше не живут'); return ''; }
    if (w === 'house') return g && hasOwnRoof(S, g, heroFamily(S, g, a)[1]) ? 'своя изба стоит' : '';
    if (w === 'rise') return g && g.leader === a.id ? `${fem(a, 'стал', 'стала')} вождём` : S.hero && S.hero.id === a.id && (S.hero.winters || []).some(q => q.t >= o.t && ['win', 'loss'].includes(q.how)) ? 'весь сход слушал, что [он говорит|она говорит]'.replace(/\[([^|]*)\|([^\]]*)\]/, fem(a, '$1', '$2')) : '';
    if (w === 'road') return a.group && a.group !== o.what.g ? 'живут теперь в другой деревне' : '';
    if (w === 'quiet') { if (S.hero && S.hero.id === a.id && (S.hero.winters || []).some(q => q.t >= o.t) || g && g.leader === a.id) { oathEnd(S, o, 'broken', 'полез[|ла] в борьбу за место вождя'.replace('[|ла]', fem(a, '', 'ла'))); return ''; } return end ? 'срок прошёл мирно' : ''; }
    if (w === 'stay') { if (a.group !== o.what.g) { oathEnd(S, o, 'broken', 'семья уехала раньше срока'); return ''; } return end ? 'прожили рядом весь срок' : ''; }
    return '';
  } };

/* --- what the page shows --- */
const WOO_STAND = { b: ['и слышать о вас не хочет', 'не хочет', 'сторонится', 'ещё не решил<|а>', 'смотрит на вас', 'тянется к вам', 'только за вас'], k: ['и слышать о вас не хочет', 'против', 'скорее против', 'ещё думает', 'скорее за', 'согласен|согласна', 'отдаст с радостью'] };
const wooStand = (S, W, side, v) => { const x = wooX(S, W), s = WOO_STAND[side][v + 3]; return side === 'k' && s.includes('|') ? s.split('|')[x.k.sex === 'f' ? 1 : 0] : wooT(s, x, x.k); };
function wooView(S) {
  const W = wooW(S); if (!W) return null;
  const x = wooX(S, W), P = W.plan && WOO_PLAN[W.plan.k], T = (s, m) => wooT(s, x, m);
  const card = (m, k, extra) => m && { id: m.id, kind: k, name: m.name, sex: m.sex, age: Math.floor(m.age || 0), acts: W.ph === 'eve' ? wooActs(S, W, m.id) : [], ...extra };
  const people = [
    card(x.b, 'b', { side: W.h, stand: wooStand(S, W, 'b', W.h), role: T('<ваш избранник|ваша избранница>'), want: W.kD ? wooWhat(S, W, 'dream') : '', done: W.dd, top: wooTop(W, 'b'), stuck: W.dd && wooHeld(W, 'b') ? 1 : 0 }),
    card(x.k, 'k', { side: W.kv, stand: wooStand(S, W, 'k', W.kv), role: wooRole(W.role, x.k), want: W.kW ? wooWhat(S, W, 'want') : '', done: W.wd, top: wooTop(W, 'k'), stuck: W.wd && wooHeld(W, 'k') ? 1 : 0 }),
    W.r ? card(x.r, 'r', { role: W.pal ? 'отступился|отступилась'.split('|')[x.r.sex === 'f' ? 1 : 0] : W.out ? 'больше не придёт' : W.a && x.a.sex === 'f' ? 'соперница' : 'соперник', out: W.out }) : null,
    card(x.f, 'f', { role: T(x.f.sex === 'f' ? '<его|её> подруга' : '<его|её> друг'), used: W.used.friend ? 1 : 0 })
  ].filter(Boolean);
  const v = { ph: W.ph, even: W.even, last: W.last, a: W.a, hero: x.a.name, asex: x.a.sex, b: W.b, bname: x.b.name, bsex: x.b.sex, kname: x.k.name, wealth: x.a.wealth, buzz: W.buzz, loud: W.buzz >= 4, people, h: W.h, kv: W.kv, hs: wooStand(S, W, 'b', W.h), ks: wooStand(S, W, 'k', W.kv), stands: { b: [-3, -2, -1, 0, 1, 2, 3].map(q => wooStand(S, W, 'b', q)), k: [-3, -2, -1, 0, 1, 2, 3].map(q => wooStand(S, W, 'k', q)) },
    log: W.log.map(([n, me, by, beat]) => ({ n, me, by: by ? (wooX(S, W)[by === W.r ? 'r' : 'k'] || {}).name : '', beat })), truth: W.kT ? wooWhat(S, W, 'twist') : '', hint: W.hint, open: W.open, prom: W.prom.map(p => ({ to: p.to === 'k' ? x.k.name : x.b.name, w: p.w })), morning: W.morning || [], need: { b: 1, k: wooNeed(W) }, early: wooEarly(W) ? 1 : 0,
    plan: P ? { k: W.plan.k, icon: P.icon, who: W.r ? W.r : W.k, to: P.to === 'b' ? W.b : P.to === 'k' ? W.k : 0, text: `${W.r ? x.r.name : x.k.name} ${T(P.p(x), W.r ? x.r : x.k)}`, hit: wooPlanHit(W) } : null };
  if (W.ph === 'ask') v.ask = wooAskView(S, W);
  if (W.ph === 'talk') v.talk = wooTalkView(S, W);
  if (W.ph === 'choice') v.fork = wooForkView(S, W);
  if (W.ph === 'sum' || W.ph === 'choice') { v.yes = W.yes; v.says = { k: wooSay(S, W, WOO_SAYS.k[W.yes[1]][W.t0 % 2]), b: wooSay(S, W, WOO_SAYS.b[W.yes[0]][(W.t0 >> 1) % 2]) }; }
  if (W.ph === 'end') v.end = W.end;
  return v;
}
