/* ---------- КМ10.2 Сход с лицами: who stands with the hero against the chief, who against, who wavers, and what sways him ---------- */
// A challenge at the gathering is decided by the rule of the world's coups: supportOf, i.e. leanOf > 0 for each one.
// The hero no longer sees a bare count but faces. For each grown-up of his village the page shows:
// - for, against or wavering;
// - the reasons from the same terms leanOf sums: trust in the hero and in the chief, discontent, kin, line, bonds;
// - for one who wavers, what would sway him: a need from КМ10.1, or someone of weight he trusts.
// People follow those of weight (Boehm 1999; Bailey 1969: the leader with a following). The hero may ask one who
// firmly stands with him and has weight to vouch for him before the gathering. Then the waverers who trust that one, or
// are his kin, stand with the hero too. The voucher pays for it: the chief cools to him.
// Only the hero's challenge counts the followers; the world's coups keep their rule. The world without the hero is unchanged.
// VOUCH_HELD: the card is read today and the order is heard tomorrow; who cooled a little overnight still keeps his word
const GATH_WAVER = 0.35, VOUCH_FIRM = 0.15, VOUCH_HELD = 0.05, VOUCH_WEIGHT = 0.3, VOUCH_DAYS = 180, VOUCH_MAX = 2;

// the terms of leanOf, named; their sum is leanOf (tools/gathering-check.mjs checks it)
function leanParts(S, L, ch, m) {
  const r = [], add = (v, why) => { if (v) r.push([v, why]); };
  const tc = m.trust[ch.id] || 0, tl = m.trust[L.id] || 0;
  add(tc, tc > 0 ? 'верит вам' : 'не верит вам');
  add(-tl, tl > 0 ? `верит ${nameCase(L, 'dative')}` : `не верит ${nameCase(L, 'dative')}`);
  const rs = 0.6 * m.res - 0.3; add(rs, rs > 0 ? 'недоволен порядками' : 'порядками доволен');
  if (kin(m, ch) || m.patron === ch.id) add(0.5, kin(m, ch) ? 'ваша родня' : 'ваш человек');
  if (kin(m, L)) add(-0.5, `родня ${nameCase(L, 'dative')}`);
  add(linPull(S, m, ch), 'ваш род');
  add(-linPull(S, m, L), `из рода ${nameCase(L, 'genitive')}`);
  const bc = bondW(m, ch), xc = bondOf(m, ch); if (bc) add(bc, `${bc > 0 ? 'к вам' : 'на вас'}: ${xc[3] || BOND_RU[xc[0]]}`);
  const bl = bondW(m, L), xl = bondOf(m, L); if (bl) add(-bl, `${bl > 0 ? `к ${nameCase(L, 'dative')}` : `на ${nameCase(L, 'accusative')}`}: ${xl[3] || BOND_RU[xl[0]]}`);
  return r;
}
const gathReasons = (parts, side) => parts.filter(([v]) => side > 0 ? v > 0 : v < 0).sort((p, q) => Math.abs(q[0]) - Math.abs(p[0])).slice(0, 2).map(([, w]) => w);

// the vouchers the hero has now: alive, in the village, still firmly with him
function vouchers(S, g, L, a) {
  const H = S.hero, V = (H && H.vouch) || [];
  return V.filter(x => S.tick - x.t < VOUCH_DAYS).map(x => S._a.get(x.id)).filter(v => v && v.group === g.id && v !== L && leanOf(S, L, a, v) > 0);
}
// the waverers who go where a voucher goes: [person, voucher] pairs
function vouchPairs(S, g, L, a, cur, sup) {
  const vs = vouchers(S, g, L, a); if (!vs.length) return [];
  const has = new Set(sup.map(m => m.id)), out = [];
  for (const m of cur) {
    if (m === a || has.has(m.id) || m.patron === L.id || vs.includes(m)) continue;
    // a voucher's word weighs as much as one trusts him: respect for his standing, trust, kinship, a bond
    const lean = leanOf(S, L, a, m);
    let best = null, bw = 0;
    for (const v of vs) { const w = vouchWord(m, v); if (w > bw) { bw = w; best = v; } }
    if (best && lean + bw > 0) out.push([m, best]);
  }
  return out;
}
const vouchWord = (m, v) => 0.08 + 0.6 * Math.max(0, m.trust[v.id] || 0) + (kin(m, v) ? 0.35 : 0) + Math.max(0, bondW(m, v));
const vouchFollowers = (S, g, L, a, cur, sup) => vouchPairs(S, g, L, a, cur, sup).map(([m]) => m);
// weight: among the top third of the village by standing, and of some standing at all, or of a good name
// slack (разбор 5): the card weighs a voucher on the day it is read, the order is heard after the next day, when the
// standings have moved a little — one on the edge of the top third had dropped a place, and the order the card offered
// was refused; the order takes one place below the bar
function weightBar(S, g, slack = 0) { const st = g.members.map(id => S._a.get(id)).filter(Boolean).map(m => m.status).sort((p, q) => q - p); return st[Math.min(st.length - 1, Math.max(0, Math.ceil(st.length / 3) - 1 + slack))] ?? 0; }
const vouchWeight = (m, bar) => (statusLvl(m) >= VOUCH_WEIGHT && m.status >= bar) || (m.rep || 0) > 0.4;

// the gathering as the hero sees it
function heroGathering(S) {
  const a = heroDeciding(S); if (!a) return null;
  const g = a.group && S._g.get(a.group);
  if (!g || !g.home || g.dead) return null;
  const L = S._a.get(g.leader); if (!L || L === a) return null;
  const cur = g.members.map(id => S._a.get(id)).filter(m => m && m !== L);
  const sup = supportOf(S, L, a, cur), pairs = vouchPairs(S, g, L, a, cur, sup), fol = pairs.map(([m]) => m), folBy = new Map(pairs.map(([m, v]) => [m.id, v])), vs = vouchers(S, g, L, a);
  const F = typeof heroFavors === 'function' ? heroFavors(S) : null, needs = new Map(((F && F.list) || []).filter(x => x.need).map(x => [x.id, x.need]));
  const forFirm = sup.filter(m => leanOf(S, L, a, m) > VOUCH_FIRM), out = [], bar = weightBar(S, g);
  for (const m of cur) {
    if (m === a) continue;
    const lean = leanOf(S, L, a, m), parts = leanParts(S, L, a, m);
    let side = m.patron === L.id ? 'guard' : lean > 0 ? 'for' : folBy.has(m.id) ? 'follow' : lean > -GATH_WAVER ? 'waver' : 'against';
    const x = { id: m.id, name: m.name, side, lean: Math.round(lean * 100) / 100, why: side === 'guard' ? [`в дружине ${nameCase(L, 'genitive')}`] : gathReasons(parts, lean > 0 ? 1 : -1), weight: vouchWeight(m, bar) };
    if (side === 'follow') { const v = folBy.get(m.id); x.why = [`идёт за ${v ? nameCase(v, 'instrumental') : 'поручителем'}`, ...gathReasons(parts, -1).slice(0, 1)]; }
    if (side === 'waver') {
      const need = needs.get(m.id), v = forFirm.find(v => vouchWeight(v, bar) && lean + vouchWord(m, v) > 0);
      x.swayBy = need ? 'need' : v ? 'vouch' : 'time';
      x.sway = need ? `${need.act.charAt(0).toLowerCase()}${need.act.slice(1)} — ${FAVOR_WORD[need.k]}` : v ? `пойдёт за ${nameCase(v, 'instrumental')}, если ${fem(v, 'тот', 'та')} поручится за вас` : lean > -0.12 ? 'совсем немного: доброе слово, пир' : 'время и дела: пир, помощь, честный ряд';
    }
    if (side === 'for' && lean > VOUCH_FIRM && vouchWeight(m, bar)) x.canVouch = !vs.includes(m);
    if (vs.includes(m)) x.vouched = true;
    out.push(x);
  }
  const order = { for: 0, follow: 1, waver: 2, against: 3, guard: 4 };
  out.sort((p, q) => order[p.side] - order[q.side] || q.lean - p.lean || p.id - q.id);
  const of = Math.max(1, cur.length - 1), { need } = coupNeed(S, g, L, a, cur), n = sup.length + fol.length;
  const cnt = k => out.filter(x => x.side === k).length;
  return { L: L.id, Lname: L.name, Lgen: nameCase(L, 'genitive'), list: out, n, of, needN: Math.floor(Math.min(1, need) * of) + 1, win: n / of > Math.min(1, need),
    for: cnt('for'), follow: cnt('follow'), waver: cnt('waver'), against: cnt('against'), guard: cnt('guard'), vouchers: vs.map(v => v.id), vouchLeft: Math.max(0, VOUCH_MAX - vs.length) };
}

// the hero asks one of weight to vouch for him before the gathering
function vouchCmd(S, o) {
  const a = S._a.get(o.by), g = a && a.group && S._g.get(a.group), L = g && S._a.get(g.leader);
  if (!a || !deciding(S, a)) return { ok: false, why: 'просить поручиться может только сам герой' };
  if (!g || !g.home || !L || L === a) return { ok: false, why: 'поручители нужны тому, кто идёт против вождя' };
  const v = S._a.get(o.to);
  if (!v || v.group !== g.id || v === L || v === a) return { ok: false, why: 'этого человека нет в вашей деревне' };
  const vs = vouchers(S, g, L, a);
  if (vs.includes(v)) return { ok: false, why: `${v.name} уже ${fem(v, 'ручается', 'ручается')} за вас` };
  if (vs.length >= VOUCH_MAX) return { ok: false, why: 'за вас уже ручаются двое: больше не нужно' };
  if (v.patron === L.id) return { ok: false, why: `${v.name} — в дружине ${nameCase(L, 'genitive')}` };
  const lean = leanOf(S, L, a, v);
  if (lean <= VOUCH_HELD) return { ok: false, why: `${v.name} не так твёрдо за вас, чтобы ручаться: ${lean > 0 ? 'пойдёт со всеми, но слова не скажет' : 'сам ещё не решил'}` };
  if (!vouchWeight(v, weightBar(S, g, 1))) return { ok: false, why: `за ${nameCase(v, 'instrumental')} не пойдут: у ${fem(v, 'него', 'неё')} нет веса в деревне` };
  const H = S.hero;
  H.vouch = (H.vouch || []).filter(x => S.tick - x.t < VOUCH_DAYS && x.id !== v.id); H.vouch.push({ id: v.id, t: S.tick });
  bump(L, v, -0.1); bump(v, a, 0.03);
  const cur = g.members.map(id => S._a.get(id)).filter(m => m && m !== L), sup = supportOf(S, L, a, cur), fol = vouchPairs(S, g, L, a, cur, sup).filter(([, w]) => w === v).map(([m]) => m);
  const ev = note(S, 'arc', `${v.name} ${fem(v, 'ручается', 'ручается')} за ${nameCase(a, 'accusative')} перед сходом «${g.name}»`, v.x, v.y, g.hue,
    { who: [v.id, a.id, L.id], gs: [g.id], why: sent([`у ${nameCase(v, 'genitive')} вес в деревне`, fol.length ? `за ${fem(v, 'ним', 'ней')} пойдут ${fol.map(m => m.name).join(', ')}` : 'за ним пока никто не колеблется', `${L.name} это ${fem(L, 'запомнит', 'запомнит')}`]) }).id;
  bio(S, a, 'vouch', `${v.name} ${fem(v, 'ручается', 'ручается')} за вас перед сходом`, ev);
  const St = S.stats.asks || (S.stats.asks = {}); St.vouch = (St.vouch || 0) + 1; St.vouchFol = (St.vouchFol || 0) + fol.length;
  return { ok: true, follow: fol.map(m => m.id) };
}
