/* ---------- Б2: herds by yard — the herd belongs to families, and cattle is how wealth is counted ---------- */
// The village's herd (g.goats) is what the economy breeds, milks and slaughters; Б2 says whose it is. Each person may own
// head of cattle (a.herd); what no one owns is the common herd (g.herdC). Births and losses fall on owners by their share,
// so a big herd grows faster. Cattle goes with its owner from village to village and to the heirs at death. In early
// societies cattle was wealth, gift and payment: a bride price or a dowry (by the people's custom), blood money,
// a ransom. Young men without cattle cannot pay for a bride and go to steal it (Ó Corráin 1972; Evans-Pritchard 1940);
// a rich owner gives cattle to a poor family to keep and gains a man of his own (célsine in early Irish law, Kelly 1997).
const GOAT_VALUE = 4; // a goat is worth four measures of food (the slaughter gives as much)
function herdStats(S) { return S.stats.herd || (S.stats.herd = { brideprice: 0, dowry: 0, noPrice: 0, raids: 0, raidWon: 0, raidKilled: 0, loans: 0, loanKept: 0, wergildGoats: 0, inherit: 0 }); }
const herdOf = a => (a && a.herd) || 0;
// the herd's owners keep their shares as the village's herd grows and shrinks
function herdSync(S, g, mem) {
  const total = Math.max(0, g.goats || 0);
  let own = 0; for (const m of mem) if (m) own += herdOf(m);
  if (!g.herdInit) {
    g.herdInit = true;
    // the first herd: where no one owns any of it yet, the families that brought it own it, by their wealth; where people
    // came with their own cattle (a daughter village), the rest is the common herd
    const free = Math.max(0, total - own);
    const heads = own > 0 ? [] : mem.filter(m => m && m.age >= 18 && (!m.spouse || m.sex === 'm' || !mem.some(o => o && o.id === m.spouse)));
    const w = heads.reduce((s, m) => s + Math.max(0, m.wealth) + 1, 0);
    if (free > 0 && heads.length) for (const m of heads) m.herd = herdOf(m) + free * (Math.max(0, m.wealth) + 1) / w;
    g.herdC = heads.length ? 0 : free;
    if (own > 0 || !heads.length) return;
    own = total;
  }
  const common = Math.max(0, g.herdC || 0), held = own + common;
  if (Math.abs(total - held) < 1e-6) return;
  if (held <= 0) { g.herdC = total; return; }
  const f = total / held;
  for (const m of mem) if (m && m.herd) m.herd *= f;
  g.herdC = common * f;
}
// head of cattle passing from one person to another; the villages' herds follow
function herdMove(S, from, to, n) {
  n = Math.min(n, herdOf(from)); if (!(n > 0) || !to) return 0;
  from.herd -= n; to.herd = herdOf(to) + n;
  if (from.group !== to.group) {
    const gf = from.group && S._g.get(from.group), gt = to.group && S._g.get(to.group);
    if (gf) gf.goats = Math.max(0, (gf.goats || 0) - n);
    if (gt) gt.goats = (gt.goats || 0) + n;
  }
  return n;
}
// a person leaves a village with the cattle and brings it to the next one (from leave and join)
function herdLeave(g, a) {
  if (g && a.herd > 0) g.goats = Math.max(0, (g.goats || 0) - a.herd);
  takeAnimalsWith(g, a, -1);
}
function herdJoin(g, a) {
  if (g && a.herd > 0) g.goats = (g.goats || 0) + a.herd;
  takeAnimalsWith(g, a, 1);
}
// at death the cattle stays in the village: to the children (shared where the custom is to share), else the spouse,
// else the common herd
function herdInherit(S, a, kids, sp) {
  const n = herdOf(a);
  if (!n && !a.livestock) return;
  const g = a.group && S._g.get(a.group), here = kids.filter(k => k.group === a.group).sort((x, y) => y.age - x.age);
  const share = g && (g.customs || {}).inherit === 'share', grown = here.filter(k => k.age >= 16);
  const heirs = share && grown.length >= 2 ? grown : here.length ? [here[0]] : sp && sp.group === a.group ? [sp] : [];
  passLivestock(a, heirs);
  if (!n) return;
  a.herd = 0;
  if (!heirs.length) { if (g) g.herdC = (g.herdC || 0) + n; return; }
  for (const h of heirs) h.herd = herdOf(h) + n / heirs.length;
  herdStats(S).inherit++;
  if (n / heirs.length >= 3) for (const h of heirs) bio(S, h, 'inherit', `Наследует ${Math.round(n / heirs.length)} ${pl(Math.round(n / heirs.length), 'козу', 'козы', 'коз')} из стада ${a.sex === 'f' ? 'матери' : h.id === (sp && sp.id) ? (a.sex === 'f' ? 'жены' : 'мужа') : 'отца'}`);
}
// the household's cattle (the family as households group it)
function hhHerd(ms) { let n = 0; for (const m of ms) n += herdOf(m); return n; }
// the head of a person's household for payments: the father if he lives in the village, else the person
function payHead(S, a) { const f = a.father && S._a.get(a.father); return f && f.group === a.group && herdOf(f) > herdOf(a) ? f : a; }
// the bride price or the dowry at a wedding, by the custom of the groom's people
function marriagePayment(S, f, m, wev) {
  const gm = S._g.get(m.group) || S._g.get(f.group); if (!gm) return;
  const custom = (cultOf(S, gm).marry) || 'brideprice', B = herdStats(S);
  // for the audit: a man's age at his first wedding, by the custom
  // (only where cattle is what people have, as in marriageWorth; elsewhere the custom does not bite)
  if (!m.wed0) { m.wed0 = S.tick; const k = (gm.goats || 0) < gm.members.length / 4 ? 'ageNone' : custom === 'brideprice' ? 'ageBP' : 'ageDW', x = B[k] || (B[k] = [0, 0]); x[0] += m.age; x[1]++; }
  if (custom === 'brideprice') {
    const payer = payHead(S, m), to = payHead(S, f) === f ? (S._a.get(f.father) || S._a.get(f.mother) || f) : payHead(S, f);
    const n = Math.min(herdOf(payer), Math.max(2, Math.round(herdOf(payer) * 0.15)));
    if (n >= 1 && to && to !== payer) { herdMove(S, payer, to, n); B.brideprice++; const k = Math.round(n); bio(S, m, 'marry', `За невесту ${payer === m ? 'отдаёт' : 'родня отдаёт'} ${k} ${pl(k, 'козу', 'козы', 'коз')}`, wev); }
    else B.noPrice++;
  } else {
    const giver = payHead(S, f), n = Math.min(herdOf(giver), Math.max(1, Math.round(herdOf(giver) * 0.12)));
    if (n >= 1 && giver !== m) { herdMove(S, giver, m, n); B.dowry++; const k = Math.round(n); bio(S, f, 'marry', `Приносит в приданое ${k} ${pl(k, 'козу', 'козы', 'коз')}`, wev); }
    else B.noPrice++;
  }
}
// how the custom bends a match: where a bride is paid for, a young man with no cattle is a poor match; where a bride
// brings a dowry, a girl from a family with no cattle is
function marriageWorth(S, f, m) {
  const g = S._g.get(m.group) || S._g.get(f.group); if (!g || !g.cult) return 0;
  // the custom bites only where cattle is what people have: in a village with hardly any goats nobody pays in goats
  if ((g.goats || 0) < g.members.length / 4) return 0;
  if ((g.cult.marry || 'brideprice') === 'brideprice') return herdOf(payHead(S, m)) >= 2 ? 0.1 : m.age < 30 ? -0.6 : -0.2;
  return herdOf(payHead(S, f)) >= 1 ? 0.15 : -0.25;
}
// blood money paid in cattle when the purse is not enough; returns what is still due
function herdWergild(S, payers, avenger, due) {
  for (const o of payers) {
    if (due <= 0) break;
    const n = Math.min(herdOf(o), Math.ceil(due / GOAT_VALUE)); if (n < 1) continue;
    herdMove(S, o, avenger, n); due -= n * GOAT_VALUE; herdStats(S).wergildGoats += n;
  }
  return Math.max(0, due);
}
// the monthly look over the herds: shares follow the village's herd; cattle given to keep; young men going to steal
function herdsMonth(S, g) {
  if (!g.home || g.dead) return;
  const mem = g.members.map(id => S._a.get(id));
  herdSync(S, g, mem);
  const B = herdStats(S);
  // cattle given to keep (in the lean half of the year): a rich owner gives a poor family two goats; the family owes him
  if (g.goats >= 10 && seasonOf(S.tick, S.climate) <= 1 && rnd(S) < 0.25) {
    const rich = mem.filter(m => m && herdOf(m) >= 10 && m.coop > 0.3).sort((a, b) => herdOf(b) - herdOf(a))[0];
    const poor = rich && mem.filter(m => m && m !== rich && m.age >= 18 && herdOf(m) < 1 && m.wealth < 6 && !m.patron && !m.herdLoan && !kin(m, rich))[0];
    if (rich && poor) {
      herdMove(S, rich, poor, 2); poor.herdLoan = { from: rich.id, n: 2, t: S.tick }; poor.patron = rich.id; B.loans++;
      const ev = note(S, 'herd', `${rich.name} даёт ${nameCase(poor, 'dative')} двух коз на выпас в «${g.name}»`, poor.x, poor.y, g.hue, { why: sent([`у ${nameCase(rich, 'genitive')} ${Math.round(herdOf(rich))} коз, у ${nameCase(poor, 'genitive')} своих нет`, 'приплод остаётся тому, кто пасёт, но теперь он человек дающего']), who: [rich.id, poor.id], gs: [g.id] }).id;
      bond(S, poor, rich, 'debt', 'дал коз на выпас', 0.5, false, ev); bump(poor, rich, 0.15);
      bio(S, poor, 'aid', `Берёт у ${nameCase(rich, 'genitive')} двух коз на выпас и становится ${fem(rich, 'его', 'её')} человеком`, ev);
    }
  }
  // after seven years the kept cattle is the keeper's own, and the tie between the two is loosened
  for (const m of mem) if (m && m.herdLoan && S.tick - m.herdLoan.t > 360 * 7) { m.herdLoan = null; B.loanKept++; }
  // a cattle raid: young men short of cattle (where a bride must be paid for, all the more) steal from a neighbour
  // young men with no cattle of their own; the unmarried among them, who have a bride to pay for, lead
  const young = mem.filter(m => m && m.sex === 'm' && m.age >= 17 && m.age < 30 && herdOf(m) < 2 && m.ambition > 0.5 && !m.war && !m.car).sort((a, b) => (!b.spouse) - (!a.spouse) || b.ambition - a.ambition);
  if (young.length < 2) return;
  const bp = (g.cult && g.cult.marry || 'brideprice') === 'brideprice';
  if (rnd(S) > 0.01 * Math.min(4, young.length) * (bp ? 1.5 : 0.8) * (tavernOf(g) ? 1.4 : 1)) return; // Б3б: young men gather in the tavern
  let target = null, tv = 0;
  for (const o of S.groups) {
    if (o === g || o.dead || !o.home || (o.goats || 0) < 6) continue;
    const d = Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y); if (d > 380) continue;
    const h = S.hostility[key(g.id, o.id)] || 0, ally = (S.alliances || []).some(x => (x.a === g.id && x.b === o.id) || (x.a === o.id && x.b === g.id));
    if (ally || o.lord === g.id || g.lord === o.id) continue;
    const v = o.goats * (0.3 + h) * (o.people && o.people === g.people ? 0.4 : 1) / (1 + d / 200);
    if (v > tv) { tv = v; target = o; }
  }
  if (!target || tv < 1.5) return;
  raid(S, g, target, young.slice(0, 3));
}
function raid(S, g, o, band) {
  const B = herdStats(S); B.raids++;
  const lead = band[0], guards = o.members.map(id => S._a.get(id)).filter(m => m && (m.job === 'guard' || m.job === 'herd')).length;
  const won = rnd(S) < clamp(0.65 - 0.08 * guards + 0.05 * band.length - (fortOf(o, 'tower') ? 0.1 : 0), 0.15, 0.85); // Б6: a watchtower sees them coming
  const at = o.pasture || o.home, hk = key(g.id, o.id);
  if (won) {
    B.raidWon++;
    const k = Math.min(6, Math.max(2, Math.round(o.goats * 0.15)));
    // the herd on the pasture: the owners lose by their shares
    const owners = o.members.map(id => S._a.get(id)).filter(m => m && m.herd > 0);
    herdSync(S, o, o.members.map(id => S._a.get(id)));
    const tot = owners.reduce((s, m) => s + m.herd, 0) + Math.max(0, o.herdC || 0), f = tot > 0 ? k / tot : 0;
    let worst = null; for (const m of owners) { const x = m.herd * f; m.herd -= x; if (!worst || x > worst[1]) worst = [m, x]; }
    o.herdC = Math.max(0, (o.herdC || 0) * (1 - f)); o.goats = Math.max(0, o.goats - k);
    g.goats = (g.goats || 0) + k; for (const m of band) m.herd = herdOf(m) + k / band.length;
    S.hostility[hk] = clamp((S.hostility[hk] || 0) + 0.15, 0, 1);
    const known = rnd(S) < 0.6;
    const ev = log(S, 'rustle', `Молодые из «${g.name}» угоняют ${k} ${pl(k, 'козу', 'козы', 'коз')} с пастбища «${o.name}»${known ? `; ведёт их ${lead.name}` : ''}`, at.x, at.y, g.hue, {
      why: sent([`${band.map(m => m.name).join(', ')} — молоды и без своего скота`, (g.cult && g.cult.marry || 'brideprice') === 'brideprice' ? 'без скота за невесту не заплатить' : 'скот — это богатство и слава', guards ? `стадо «${o.name}» стерегут ${guards} ${pl(guards, 'человек', 'человека', 'человек')}` : `«${o.name}» стадо не стерегла`]),
      who: band.map(m => m.id).concat(worst ? [worst[0].id] : []), gs: [g.id, o.id] }).id;
    for (const m of band) { m.status += 0.3; bio(S, m, 'raid', `Угоняет коз у «${o.name}»`, ev); }
    if (worst && known) { bond(S, worst[0], lead, 'enemy', `угнал моих коз`, 0.6, false, ev); bio(S, worst[0], 'theft', `${lead.name} из «${g.name}» угоняет ${fem(worst[0], 'его', 'её')} коз`, ev); }
  } else {
    // caught on the pasture: beaten, and sometimes one of them is killed
    const caught = band[Math.floor(rnd(S) * band.length)], killed = rnd(S) < 0.15;
    S.hostility[hk] = clamp((S.hostility[hk] || 0) + 0.1, 0, 1);
    const ev = log(S, 'rustle', `Пастухи «${o.name}» ловят угонщиков из «${g.name}»: ${caught.name} ${killed ? fem(caught, 'убит', 'убита') : fem(caught, 'избит', 'избита')}`, at.x, at.y, o.hue, {
      why: sent([`${band.map(m => m.name).join(', ')} хотели угнать коз`, guards ? `стадо «${o.name}» стерегут ${guards} ${pl(guards, 'человек', 'человека', 'человек')}` : 'их заметили']), who: band.map(m => m.id), gs: [g.id, o.id] }).id;
    for (const m of band) bio(S, m, 'raid', `Пытается угнать коз у «${o.name}», но их ловят`, ev);
    if (killed) {
      B.raidKilled++; S.stats.murders = (S.stats.murders || 0) + 1;
      for (const k of kinOf(S, caught)) if (!k.feud || k.feud.done) { k.feud = { g: o.id, gname: o.name, L: o.leader, Lname: (S._a.get(o.leader) || {}).name || '', t: S.tick, v: caught.name, rel: k.mother === caught.id || k.father === caught.id ? (caught.sex === 'f' ? 'мать' : 'отца') : 'родича', ev: cite(S, ev) }; bio(S, k, 'feud', `${caught.name} убит пастухами «${o.name}». ${k.name} клянётся отомстить`, ev); }
      removeAgent(S, caught, 'killed');
    } else caught.energy = Math.max(0.1, caught.energy - 0.3);
  }
}
// for the observer: the village's owners of cattle
function herdView(S, g) {
  if (!g) return null;
  const owners = g.members.map(id => S._a.get(id)).filter(m => m && m.herd >= 0.5).sort((a, b) => b.herd - a.herd);
  return { total: Math.round(g.goats || 0), common: Math.round(g.herdC || 0), owners: owners.slice(0, 12).map(m => ({ id: m.id, name: m.name, herd: Math.round(m.herd), loan: !!m.herdLoan })), custom: g.cult && g.cult.marry || 'brideprice' };
}
