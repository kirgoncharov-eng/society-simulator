/* ---------- КМ12.1 Договор союза: вклад, выгода, общий сбор, право выйти ---------- */
// A chief who is already in alliance with neighbours may bind them by a treaty: each season every village of the treaty
// puts a share of its granary into the common store (вклад → общий сбор); a village whose granary runs short is fed from
// it (выгода, besides the allies' strength in a fight); any village may leave and take back what it put in and did not
// get back (право выйти). The neighbour agrees or refuses for reasons the player sees before asking.
// The treaty lives in S.hero.union: a world without a hero, or a hero who never makes one, is as before.
const UNION_RATE = { low: 0.03, high: 0.08 };        // the share of the granary each village puts in at a season's start
const UNION_WORD = { low: 'малый вклад', high: 'большой вклад' };
const UNION_HUNGRY = 1.2;                           // the store feeds a village with less than this many measures per mouth
const UNION_GIVE = 2;                               // and brings it up to this many
const UNION_KEEP = 8;                               // notes kept for the page
const UNION_FULL = 1.5;                             // the store is full at this many measures per mouth of the treaty: then no levy
const r1 = v => Math.round(v * 10) / 10;

const unionG = (S, id) => { const g = S._g.get(id); return g && !g.dead && g.home ? g : null; };
const unionHome = S => S.hero && S.hero.union ? unionG(S, S.hero.union.home) : null;
function unionNote(S, U, text, kind) { U.notes.push({ t: S.tick, text, k: kind || '' }); if (U.notes.length > UNION_KEEP * 2) U.notes.splice(0, U.notes.length - UNION_KEEP * 2); }
// what a village would get back if it left now: its part of the store, by what it put in and did not get back
function unionRest(U, gid) {
  const owed = id => Math.max(0, (U.paid[id] || 0) - (U.got[id] || 0));
  const all = U.gs.reduce((s, id) => s + owed(id), 0);
  return all > 0 ? r1(U.pot * owed(gid) / all) : 0;
}

// would the neighbour's chief sign? Every reason is a word the page shows; no dice.
function unionWill(S, home, B, share) {
  const L = S._a.get(home.leader), LB = S._a.get(B.leader);
  if (!L || !LB) return { ok: false, why: ['у них сейчас нет главы'] };
  const yes = [], no = [];
  let v = 0;
  const t = (LB.trust[L.id] || 0); v += t;
  if (t > 0.3) yes.push(`${LB.name} ${fem(LB, 'верит', 'верит')} ${nameCase(L, 'dative')}`); else if (t < 0.05) no.push(`${LB.name} мало ${fem(LB, 'знает', 'знает')} ${nameCase(L, 'accusative')}`);
  const pa = home.treasury / Math.max(1, home.members.length), pb = B.treasury / Math.max(1, B.members.length);
  if (pb < pa * 0.8) { v += 0.15; yes.push('они беднее вас: сбор скорее выручит их'); } else if (pb > pa * 1.25) { v -= 0.1; no.push('они богаче вас: платить будут больше, чем получат'); }
  if (B.famY !== undefined && B.famY >= Math.floor(S.tick / 360) - 2) { v += 0.15; yes.push('у них недавно была голодная зима'); }
  if (share === 'low') { v += 0.1; yes.push('вклад малый'); } else { v -= 0.05; no.push('вклад большой'); }
  const al = S.alliances.find(x => (x.a === home.id && x.b === B.id) || (x.a === B.id && x.b === home.id));
  if (al && al.kin) { v += 0.1; yes.push('союз скреплён браком'); }
  if (home.faith && home.faith === B.faith) { v += 0.05; yes.push('одна вера'); }
  if ((S.hostility[key(home.id, B.id)] || 0) > 0.2) { v -= 0.15; no.push('между вами ещё не остыло'); }
  return { ok: v > 0.1, yes, no, why: v > 0.1 ? yes : no.length ? no : ['им это не с руки'] };
}

// the chief's word: make the treaty, ask one more ally in, send one out, or take your village out of it
function pactCmd(S, o) {
  const a = S._a.get(o.by), g = a && a.group && unionG(S, a.group);
  if (!a || !deciding(S, a)) return { ok: false, why: 'договор заключает сам герой' };
  if (!g || g.leader !== a.id) return { ok: false, why: 'договор о союзе заключает глава деревни' };
  const H = S.hero; let U = H.union;
  if (U && U.home !== g.id) { if (unionHome(S)) return { ok: false, why: 'договор держит ваша прежняя деревня' }; U = H.union = null; }
  const B = unionG(S, o.g);
  if (o.op === 'leave') {
    if (!U) return { ok: false, why: 'договора нет' };
    if (o.g === g.id) { unionEnd(S, U, `${a.name} ${fem(a, 'вывел', 'вывела')} «${g.name}» из договора`, a); return { ok: true }; }
    if (!U.gs.includes(o.g)) return { ok: false, why: 'этой деревни в договоре нет' };
    unionOut(S, U, o.g, `${a.name} ${fem(a, 'отказал', 'отказала')} «${B ? B.name : '…'}» в договоре`);
    const LB = B && S._a.get(B.leader); if (LB) bump(LB, a, -0.1); // a neighbour sent out remembers it
    if (U.gs.length < 2) unionEnd(S, U, 'в договоре не осталось союзников', null);
    return { ok: true };
  }
  if (!B || B === g) return { ok: false, why: 'нет такой деревни' };
  if (!allied(S, g.id, B.id)) return { ok: false, why: `сначала союз: с «${B.name}» вы не в союзе` };
  if (U && U.gs.includes(B.id)) return { ok: false, why: `«${B.name}» уже в договоре` };
  const share = U ? U.share : o.share === 'high' ? 'high' : 'low';
  const w = unionWill(S, g, B, share), LB = S._a.get(B.leader);
  if (!w.ok) { (H.unionNo || (H.unionNo = {}))[B.id] = { t: S.tick, why: w.why.join('; ') }; return { ok: false, why: `${LB ? LB.name : 'Их глава'} не ${fem(LB || a, 'согласен', 'согласна')}: ${w.why.join('; ')}` }; }
  if (!U) U = H.union = { home: g.id, share, since: S.tick, gs: [g.id], pot: 0, paid: {}, got: {}, back: {}, join: {}, lead: {}, notes: [], by: a.id };
  U.gs.push(B.id); U.join[B.id] = S.tick; U.join[g.id] = U.join[g.id] ?? S.tick; U.lead[B.id] = B.leader;
  const names = U.gs.map(id => `«${(unionG(S, id) || {}).name}»`);
  const ev = log(S, 'alliance', U.gs.length > 2 ? `«${B.name}» входит в договор союза ${names.slice(0, -1).join(', ')}` : `${names.join(' и ')} заключают договор союза`,
    (g.home.x + B.home.x) / 2, (g.home.y + B.home.y) / 2, g.hue, { why: sent([`${UNION_WORD[share]}: каждую весну, лето, осень и зиму деревни кладут в общий сбор ${Math.round(UNION_RATE[share] * 100)} ${pl(Math.round(UNION_RATE[share] * 100), 'долю', 'доли', 'долей')} из ста своего амбара`, 'кому не хватит хлеба, того кормит сбор', 'кто выйдет, заберёт то, что положил и не получил назад', ...w.yes]), who: [a.id, B.leader].filter(Boolean), gs: [g.id, B.id] });
  bio(S, a, 'alliance', `Заключает договор союза с «${B.name}»`, ev.id);
  unionNote(S, U, `«${B.name}» входит в договор: ${w.yes.join('; ') || 'согласны'}`, 'join');
  if (H.unionNo) delete H.unionNo[B.id];
  return { ok: true, said: `«${B.name}» в договоре` };
}
// one village leaves: it takes back its part of the store
function unionOut(S, U, gid, why) {
  const g = unionG(S, gid), back = unionRest(U, gid);
  if (g && back > 0) { g.treasury += back; U.pot = r1(U.pot - back); U.back[gid] = r1((U.back[gid] || 0) + back); }
  U.gs = U.gs.filter(id => id !== gid);
  unionNote(S, U, `${why}${back > 0 ? `; «${g ? g.name : '…'}» забирает своё: ${fmtM(back)}` : ''}`, 'out');
  if (g) { const H = unionHome(S); if (H) log(S, 'break', `«${g.name}» выходит из договора союза с «${H.name}»`, g.home.x, g.home.y, g.hue, { why: sent([why, back > 0 ? `забирает из общего сбора ${fmtM(back)}` : 'из общего сбора забирать нечего']), gs: [g.id, H.id] }); }
}
function unionEnd(S, U, why) {
  for (const id of U.gs.slice()) if (id !== U.home) unionOut(S, U, id, why);
  const g = unionG(S, U.home); if (g && U.pot > 0) { g.treasury += U.pot; U.back[U.home] = r1((U.back[U.home] || 0) + U.pot); }
  else if (U.pot > 0) U.lost = U.pot; // the hero's own village is no more: its part of the store is gone with it
  U.pot = 0; U.gs = []; U.ended = S.tick; U.endWhy = why;
  unionNote(S, U, `Договор кончился: ${why}`, 'end');
}

// every day: a member that broke the alliance or is gone leaves; at a season's start the shares go in; a hungry granary is fed
function unionDay(S) {
  const H = S.hero, U = H && H.union; if (!U || U.ended !== undefined) return;
  const home = unionG(S, U.home);
  if (!home) { unionEnd(S, U, 'вашей деревни больше нет'); return; }
  for (const id of U.gs.slice()) {
    if (id === U.home) continue;
    const g = unionG(S, id);
    if (!g) { const ar = S.arch && S.arch[id], nm = ar ? `«${ar.name}»` : 'деревня'; unionOut(S, U, id, ar && ar.into === U.home ? `${nm} вошла в вашу деревню, её доля в сборе остаётся общей` : `${nm} больше нет, её доля в сборе остаётся общей`); continue; }
    if (!allied(S, U.home, id)) { unionOut(S, U, id, `союз с «${g.name}» распался`); continue; }
  }
  if (U.gs.length < 2) { unionEnd(S, U, 'в договоре не осталось союзников'); return; }
  if (S.tick % 90 === 0 && U.levy !== S.tick) {
    U.levy = S.tick;
    const rate = UNION_RATE[U.share], put = [], full = r1(U.gs.reduce((s, id) => s + unionG(S, id).members.length, 0) * UNION_FULL);
    if (U.pot >= full) unionNote(S, U, `Сбор полон (${fmtM(U.pot)}, нужно ${fmtM(full)}): в этот сезон не берут`, 'levy');
    else for (const id of U.gs) {
      const g = unionG(S, id), v = r1(Math.max(0, g.treasury) * rate); if (v <= 0) continue;
      g.treasury -= v; U.pot = r1(U.pot + v); U.paid[id] = r1((U.paid[id] || 0) + v); put.push(`«${g.name}» ${fmtM(v)}`);
    }
    if (put.length) unionNote(S, U, `Сбор за сезон: ${put.join(', ')}. В общем сборе ${fmtM(U.pot)}`, 'levy');
    unionLeave(S, U);
  }
  if (S.tick % 7 === 0 && U.pot >= 0.5) for (const id of U.gs) {
    const g = unionG(S, id), n = g.members.length; if (!n || g.treasury >= n * UNION_HUNGRY) continue;
    const v = r1(Math.min(U.pot, n * UNION_GIVE - g.treasury)); if (v < 0.5) continue;
    g.treasury += v; U.pot = r1(U.pot - v); U.got[id] = r1((U.got[id] || 0) + v);
    const ev = log(S, 'aid', `Общий сбор кормит «${g.name}»: ${fmtM(v)}`, g.home.x, g.home.y, home.hue, { why: sent([`в амбаре «${g.name}» оставалось ${fmtM(g.treasury - v)} на ${n} едоков`, 'по договору союза голодную деревню кормит общий сбор', `в сборе осталось ${fmtM(U.pot)}`]), gs: [g.id] });
    unionNote(S, U, `Сбор выручил «${g.name}»: ${fmtM(v)}`, 'help');
    S.hero.unionHelp = (S.hero.unionHelp || 0) + 1; if (ev) U.lastHelp = ev.id;
    if (U.pot < 0.5) break;
  }
}
// the neighbours' right to leave: one who pays far more than it gets, under a chief who does not trust yours, goes
function unionLeave(S, U) {
  const home = unionG(S, U.home), L = home && S._a.get(home.leader); if (!L) return;
  for (const id of U.gs.slice()) {
    if (id === U.home) continue;
    const g = unionG(S, id), LB = g && S._a.get(g.leader); if (!LB) continue;
    const paid = U.paid[id] || 0, got = U.got[id] || 0, t = LB.trust[L.id] || 0, fresh = U.lead[id] !== g.leader;
    if (paid - got > 3 && paid > 2 * got + 1 && t < 0.1) unionOut(S, U, id, `«${g.name}» положила ${fmtM(paid)}, а получила ${fmtM(got)}${fresh ? `; новый глава ${LB.name} договора не заключал` : ''}, и ${LB.name} не ${fem(LB, 'верит', 'верит')} ${nameCase(L, 'dative')}`);
  }
  if (U.gs.length < 2) unionEnd(S, U, 'в договоре не осталось союзников');
}

// what the page shows: the treaty, each village's gain and cost, and the allies one could still ask in
function unionView(S) {
  const H = S.hero, a = H && S._a.get(H.id); if (!a) return null;
  const g = a.group && unionG(S, a.group), U = H.union && H.union.ended === undefined ? H.union : null;
  const chief = !!(g && g.leader === a.id), can = chief && (!U || U.home === g.id);
  const yr = Math.floor(S.tick / 360), home = U ? unionG(S, U.home) : g;
  const gain = B => {
    const out = [], k = home && key(home.id, B.id);
    if (home && B !== home) {
      out.push(`в стычке их ${B.members.length} ${pl(B.members.length, 'человек', 'человека', 'человек')} встанут за вас`);
      if (k && S.routes && S.routes[k]) out.push('между вами торговая тропа');
      if (B.faith && B.faith === home.faith) out.push('одна вера');
    }
    return out;
  };
  const view = { chief, can, why: !g ? 'у вас нет деревни' : !chief ? 'договор о союзе заключает глава деревни' : U && U.home !== g.id ? 'договор держит ваша прежняя деревня' : '', home: home && home.id, homeName: home && home.name };
  if (U) {
    view.share = U.share; view.shareWord = UNION_WORD[U.share]; view.rate = Math.round(UNION_RATE[U.share] * 100);
    view.pot = U.pot; view.since = U.since;
    view.members = U.gs.map(id => { const B = unionG(S, id), LB = B && S._a.get(B.leader); return B && { g: id, name: B.name, lead: LB ? LB.name : '', paid: U.paid[id] || 0, got: U.got[id] || 0, rest: unionRest(U, id), next: r1(Math.max(0, B.treasury) * UNION_RATE[U.share]), perHead: r1(B.treasury / Math.max(1, B.members.length)), hungry: B.treasury < B.members.length * UNION_HUNGRY, gain: gain(B), self: id === U.home }; }).filter(Boolean);
    view.nextLevy = 90 - S.tick % 90; view.full = r1(view.members.reduce((s, m) => s + (unionG(S, m.g) || { members: [] }).members.length, 0) * UNION_FULL);
  }
  const last = H.union && H.union.ended !== undefined ? H.union : U;
  view.notes = last ? last.notes.slice(-UNION_KEEP).reverse() : [];
  if (H.union && H.union.ended !== undefined) view.ended = { t: H.union.ended, why: H.union.endWhy };
  if (g && chief && (!U || U.home === g.id)) {
    const share = U ? U.share : 'low';
    view.offers = S.alliances.filter(x => x.a === g.id || x.b === g.id).map(x => unionG(S, x.a === g.id ? x.b : x.a)).filter(B => B && !(U && U.gs.includes(B.id))).map(B => {
      const w = { low: unionWill(S, g, B, 'low'), high: unionWill(S, g, B, 'high') }, no = H.unionNo && H.unionNo[B.id];
      return { g: B.id, name: B.name, lead: (S._a.get(B.leader) || {}).name || '', n: B.members.length, pay: { low: r1(B.treasury * UNION_RATE.low), high: r1(B.treasury * UNION_RATE.high) }, mine: { low: r1(g.treasury * UNION_RATE.low), high: r1(g.treasury * UNION_RATE.high) }, will: U ? { [share]: w[share] } : w, gain: gain(B), no: no && S.tick - no.t < 90 ? no.why : '', hungry: B.famY !== undefined && B.famY >= yr - 2 };
    });
  }
  return view;
}
