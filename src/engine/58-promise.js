/* ---------- КМ10.3 Обещания — условия власти: what the hero promised his backers becomes the terms of his rule ---------- */
// One who reaches for power promises his backers something. In a village everyone remembers what was promised. A ruler
// who keeps his word holds his people; one who breaks it loses them (Boehm 1999 on leaders held to the group's terms;
// Ostrom 1990 on rules kept by those they bind; Scott 1976 on the moral economy of the peasant).
// Before the gathering the hero, who is not yet the chief, makes a promise to the village. It is a real one: he can
// break it as chief, and the world shows when he does.
// - Those it speaks to trust him more at once. They are written down as backers of the promise.
// - Once he is chief, each promise is checked every day against what he actually does: his share of the common grain,
//   the raids he orders, the customs he keeps as judge, the big buildings he begins while families have no roof.
// - A promise broken is told in the chronicle. Its backers turn from him: trust falls, discontent grows, the bond sours.
//   Those whose trust has fallen below 0.1 (it was the promise that held them), and who are not his kin, leave the village with their spouse for a
//   neighbouring one.
// Only the hero's orders and promises do this, so the world without the hero is unchanged.
const PROMISE_MAX = 3, PROMISE_LEAVE = 0.1;
const PROMISES = {
  share: { word: 'не брать себе большую долю общего хлеба', short: 'малая доля',
    appeal: (S, g, m) => 0.06 + (m.res > 0.4 ? 0.06 : 0) + (m.wealth < 6 ? 0.06 : 0),
    broken: (S, g, a, p) => S.hero.share === 'high' ? `${a.name} ${fem(a, 'взял', 'взяла')} себе большую долю общего хлеба` : '' },
  raid: { word: 'не водить деревню в набег', short: 'без набегов',
    appeal: (S, g, m) => (m.sex === 'f' ? 0.08 : 0) + (m.age > 45 ? 0.08 : 0) + (m.ambition < 0.45 ? 0.05 : 0) - (m.sex === 'm' && m.age < 30 ? 0.06 : 0),
    broken: (S, g, a, p) => { const O = (S.hero.orders || []).find(O => O.k === 'raid' && O.t > p.t && O.g === g.id); return O ? `${a.name} ${fem(a, 'собрал', 'собрала')} ${O.what}` : ''; } },
  custom: { word: 'судить по обычаю', short: 'суд по обычаю',
    appeal: (S, g, m) => (m.age > 45 ? 0.1 : 0.03) + (Object.keys(g.customs || {}).length ? 0.04 : 0) + 0.06 * Math.max(0, m.norm || 0),
    broken: (S, g, a, p) => { const b = S.hero.brokeCustom; return b && b.t > p.t && b.g === g.id ? `${a.name} ${fem(a, 'рассудил', 'рассудила')} против обычая: «${b.what}»` : ''; } },
  houses: { word: 'сперва избы — потом большие стройки', short: 'сперва избы',
    appeal: (S, g, m, fam) => (promiseHomeless(S, g, m, fam) ? 0.16 : 0.03),
    broken: (S, g, a, p) => { const O = (S.hero.orders || []).find(O => O.k === 'build' && O.t > p.t && O.g === g.id && O.homeless); return O ? `${a.name} ${fem(a, 'начал', 'начала')} ${(O.what || '').toLowerCase()}, когда не у всех есть изба` : ''; } }
};
function promiseHomeless(S, g, m, fam) { for (const [, ms] of fam) if (ms.includes(m)) return !hasOwnRoof(S, g, ms); return false; }

// the hero's promises as the page shows them
function heroPromises(S) {
  const H = S.hero; if (!H) return null;
  const a = S._a.get(H.id), g = a && a.group && S._g.get(a.group); if (!a || !g || !g.home) return null;
  const L = S._a.get(g.leader), chief = g.leader === a.id, P = (H.promises || []).filter(p => p.g === g.id);
  const list = P.map(p => {
    const K = PROMISES[p.k], backers = p.backers.filter(id => { const m = S._a.get(id); return m && m.group === g.id; });
    return { k: p.k, word: K.word, short: K.short, t: p.t, st: p.st, why: p.why || '', end: p.end, backers: backers.slice(0, 8), n: backers.length, left: p.left || [] };
  });
  const made = new Set(P.map(p => p.k));
  const can = chief || !L || P.length >= PROMISE_MAX ? [] : Object.keys(PROMISES).filter(k => !made.has(k)).map(k => ({ k, word: PROMISES[k].word, n: promiseReach(S, g, a, L, k) }));
  return { chief, list, can, max: PROMISE_MAX };
}
// how many would hear a promise as spoken to them
function promiseReach(S, g, a, L, k) {
  const fam = familiesOf(S, g); let n = 0;
  for (const id of g.members) { const m = S._a.get(id); if (m && m !== a && m !== L && m.age >= 16 && m.patron !== L.id && PROMISES[k].appeal(S, g, m, fam) >= 0.1) n++; }
  return n;
}

// the promise, made to the village before the gathering
function promiseCmd(S, o) {
  const a = S._a.get(o.by), g = a && a.group && S._g.get(a.group), L = g && S._a.get(g.leader), K = PROMISES[o.k], H = S.hero;
  if (!a || !deciding(S, a)) return { ok: false, why: 'обещать может только сам герой' };
  if (!K) return { ok: false, why: 'такого обещания нет' };
  if (!g || !g.home || !L) return { ok: false, why: 'обещать некому: нет своей деревни' };
  if (L === a) return { ok: false, why: 'вы уже глава: обещают до схода' };
  const P = (H.promises || []).filter(p => p.g === g.id);
  if (P.some(p => p.k === o.k)) return { ok: false, why: 'это вы уже обещали' };
  if (P.length >= PROMISE_MAX) return { ok: false, why: `больше ${PROMISE_MAX} обещаний сходу не дают: не поверят` };
  const fam = familiesOf(S, g), backers = [];
  for (const id of g.members) {
    const m = S._a.get(id); if (!m || m === a || m === L || m.age < 16 || m.patron === L.id) continue;
    const w = clamp(K.appeal(S, g, m, fam), -0.1, 0.2);
    if (w) bump(m, a, w);
    if (w >= 0.1) backers.push(m.id);
  }
  const p = { k: o.k, g: g.id, t: S.tick, st: 'given', backers };
  (H.promises || (H.promises = [])).push(p);
  const ev = note(S, 'arc', `${a.name} ${fem(a, 'обещает', 'обещает')} «${g.name}»: ${K.word}`, a.x, a.y, g.hue,
    { who: [a.id, ...backers.slice(0, 6)], gs: [g.id], why: sent([backers.length ? `это слово по душе ${backers.length} ${pl(backers.length, 'человеку', 'людям', 'людям')}` : 'слово никого особо не тронуло', `станет ${fem(a, 'он', 'она')} главой — с ${fem(a, 'него', 'неё')} спросят`]) }).id;
  p.ev = ev;
  bio(S, a, 'promise', `Обещает «${g.name}»: ${K.word}`, ev);
  const St = S.stats.asks || (S.stats.asks = {}); St.promise = (St.promise || 0) + 1;
  return { ok: true, backers: backers.length };
}

// every day (from seasonDay): a chief's promises against his deeds
function promisesDay(S, a, g) {
  const H = S.hero; if (!H.promises || !H.promises.length || !g || g.leader !== a.id) return;
  for (const p of H.promises) {
    if (p.g !== g.id || p.st === 'broken') continue;
    if (p.st === 'given') { p.st = 'kept'; p.chief = S.tick; } // he is chief now: from today the word is the terms of his rule
    const why = PROMISES[p.k].broken(S, g, a, p);
    if (why) promiseBroken(S, a, g, p, why);
  }
}
function promiseBroken(S, a, g, p, why) {
  const K = PROMISES[p.k]; p.st = 'broken'; p.end = S.tick; p.why = why; p.left = [];
  const backers = p.backers.map(id => S._a.get(id)).filter(m => m && m.group === g.id && m !== a);
  const ev = log(S, 'gov', `${a.name} ${fem(a, 'нарушает', 'нарушает')} слово, данное «${g.name}»: ${K.word}`, a.x, a.y, g.hue,
    { who: [a.id, ...backers.slice(0, 6).map(m => m.id)], gs: [g.id], why: sent([why, backers.length ? `за это слово ${fem(a, 'его', 'её')} поддержали ${backers.length} ${pl(backers.length, 'человек', 'человека', 'человек')}` : '']) }).id;
  for (const m of backers) {
    bump(m, a, -0.3); m.res = Math.min(1, (m.res || 0) + 0.15);
    bond(S, m, a, 'rival', `${fem(a, 'нарушил', 'нарушила')} слово: ${K.word}`, 0.5, false, ev);
  }
  // those who no longer trust him at all, and are not his kin, go to a neighbour
  for (const m of backers) {
    if (kin(m, a) || (m.trust[a.id] || 0) >= PROMISE_LEAVE || m.group !== g.id) continue;
    const to = promiseRefuge(S, g, m); if (!to) continue;
    const sp = m.spouse && S._a.get(m.spouse), with_ = sp && sp.group === g.id && sp !== a && !kin(sp, a) ? sp : null;
    const lev = note(S, 'quit', `${m.name}${with_ ? ` с ${nameCase(with_, 'instrumental')}` : ''} ${with_ ? 'уходят' : fem(m, 'уходит', 'уходит')} из «${g.name}» в «${to.name}»: ${a.name} не ${fem(a, 'сдержал', 'сдержала')} слова`, m.x, m.y, g.hue, { who: [m.id, a.id], gs: [g.id, to.id], causes: [ev] }).id;
    bio(S, m, 'quit', `Уходит из «${g.name}»: глава не сдержал слова`, lev);
    join(S, m, to); if (with_) join(S, with_, to);
    p.left.push(m.id); if (with_) p.left.push(with_.id);
  }
  bio(S, a, 'promise', `Нарушает слово «${g.name}»: ${K.word}${p.left.length ? `; ${p.left.length} ${pl(p.left.length, 'человек уходит', 'человека уходят', 'человек уходят')}` : ''}`, ev);
  const St = S.stats.asks || (S.stats.asks = {}); St.promiseBroken = (St.promiseBroken || 0) + 1; St.promiseLeft = (St.promiseLeft || 0) + p.left.length;
}
// the nearest village at peace that would take him in
function promiseRefuge(S, g, m) {
  let best = null, bd = 1e9;
  for (const o of S.groups) {
    if (o === g || o.dead || !o.home || (S.hostility[key(g.id, o.id)] || 0) > 0.55) continue;
    const d = Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y);
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}
