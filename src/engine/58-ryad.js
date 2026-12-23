/* ---------- «Ряд»: deals as a system (КМ2) ---------- */
// A ряд is the old word for a deal. One frame for every deal of the world: an offer, an answer with its reasons, the
// keeping of it, its end; while it stands somebody holds a right, and the right rests on an event of the chronicle.
// The mill (КМ1.1, КМ1.6) is one kind of it; here come the deals people of the world make themselves, where the world
// already had a need and settled it silently:
//   pledge — заклад: a hungry owner, or a killer's kin short of blood money, pledges a field or a yard for grain and may
//            buy it back after any harvest within the term; a field serves the lender meanwhile, a yard is bought back
//            with a quarter more (рез); not bought back in time, it is lost;
//   share  — исполу: a landless head works another's field that the owner's own hands cannot, and gives him half of
//            his share of the crop after the harvest;
//   shore  — берег: a village without a beach of its own puts its boats out from a neighbour's beach for a fifth of
//            the catch, paid after the harvest;
//   lodge  — постой: a family with no house and no kin to take it in lodges with a stranger for grain a year.
// A deal is made at the assembly before witnesses (свидетели), sealed with a drink (литки), when the sides do not trust
// each other or the village holds to its deals; such a deal is dearer to break. Any side may break a deal: the rule
// weighs what breaking gains against the name it costs, the same rule for anybody. The one wronged goes to the
// judge (the assembly or the head), takes it on himself (honour) or bears it; a repeated ruling becomes the village's
// custom, and the custom changes how often deals are broken there. The hero breaks a deal or answers a wrong only by
// his own command (SIM.breach, SIM.grieve); until he commands, he follows the same rules as anybody.
const RYAD_KEEP = 360 * 30;        // a finished deal is forgotten by the world after so many years
const FIELD_YEAR = 90;             // what a field gives a year, all told (measured on m75: about 92)
const PLEDGE_FIELD = 18;           // what a lender gives for a field
const PLEDGE_YEARS = 3, PLEDGE_WERGILD_YEARS = 5;
const PLEDGE_REZ = 1.25;           // a yard is bought back with a quarter more: it brought the lender nothing meanwhile
const SHARE_YEARS = 4, SHORE_YEARS = 6, LODGE_YEARS = 2;
const SHORE_SHARE = 0.2, SHORE_REACH = 320;
const LODGE_RENT = 1.5;            // grain a year for each grown lodger
const LITKI = 0.5;                 // what the drink costs the one who offers, for each witness
const RYAD_WORD = { mill: 'вклад в мельницу', pledge: 'заклад', share: 'исполу', shore: 'берег', lodge: 'постой' };
const RYAD_WHY = {
  // refusals
  cantLend: () => 'лишнего зерна на заклад нет',
  notHis: () => 'это не его добро, чтобы закладывать',
  pledged: () => 'это уже в закладе',
  noHouse: () => 'двор не стоит такого зерна',
  ownHands: () => 'своих рук хватает на все поля',
  taken: () => 'поле уже отдано',
  noShore: g => `у «${g.name}» нет своего берега`,
  far: g => `от «${g.name}» далеко ходить к лодкам`,
  feud: g => `с «${g.name}» вражда`,
  crowded: g => `у «${g.name}» и своим лодкам тесно`,
  full: () => 'в доме и так тесно',
  enemy: (g, x) => `для него это ${x}`,
  distrust: () => 'не верит ему',
  unreliable: () => 'прошлый ряд он нарушил',
  little: () => 'не стоит того',
  heroNo: () => 'не захотел',
  // acceptances
  trusts: () => 'доверяет ему',
  friend: (g, x) => `для него это ${x}`,
  kin: () => 'свой человек, родня',
  wantLand: () => 'поле послужит ему, пока не выкупят',
  hands: g => `в «${g.name}» полей больше, чем пахарей`,
  shoreKin: () => 'рыбаки рыбакам не отказывают',
  allied: g => `«${g.name}» в союзе`,
  rent: () => 'за постой платят зерном',
  fair: () => 'ряд честный'
};
const ORIGIN_RYAD = o => o === 'exiles' ? 'word' : o === 'refugees' ? 'honor' : o === 'traders' ? 'trade' : o === 'fishers' ? 'sea' : o === 'colonists' ? 'plough' : null;
const originOf = (S, g) => g ? g.origin || ((S.homelands || []).find(h => h.id === g.homeland) || {}).origin || null : null;
const ryadWhy = (g, keys) => keys.map(([k, x]) => RYAD_WHY[k](g, x));
const isRyad = d => d.kind !== 'mill';
const fieldOf = (S, d) => { const g = S._g.get(d.g); return g && !g.dead ? g.fields.find(f => f.c === d.field) || null : null; };
const houseOfDeal = (S, d) => { const g = S._g.get(d.g); const h = g && houseOf(g, d.house); return h && !h.ruined ? h : null; };
const seen = (a, o) => (a && o && a.trust ? a.trust[o.id] || 0 : 0);
const recordOf = a => (a.dealsKept || 0) * 0.1 - (a.dealsBroken || 0) * 0.35;
// the one who now holds the other side of a deal: the lender of a field is whoever owns it, of a yard the lender or his
// heir; for the shore the head of the village
function ryadHolder(S, d) {
  if (d.kind === 'pledge') { if (d.field != null) { const f = fieldOf(S, d); return f && f.owner ? S._a.get(f.owner) : null; } return S._a.get(d.lender) || null; }
  if (d.kind === 'share') { const f = fieldOf(S, d); return f && f.owner ? S._a.get(f.owner) : null; }
  if (d.kind === 'shore') { const g = S._g.get(d.g); return g && !g.dead ? S._a.get(g.leader) : null; }
  if (d.kind === 'lodge') { const h = houseOfDeal(S, d); return h && h.owner ? S._a.get(h.owner) : null; }
  return null;
}
// the side who asked: a borrower, a tenant, a lodger; for the shore the head of the village that asked
function ryadAsker(S, d) {
  if (d.kind === 'shore') { const b = S._g.get(d.from); return b && !b.dead ? S._a.get(b.leader) : null; }
  return S._a.get(d.holder || d.from) || null;
}
// is this person a side of the deal (for the hero's knowledge)
function dealParty(S, d, id) {
  if (d.from === id || d.holder === id || d.to === id || d.lender === id) return true;
  if (!isRyad(d)) return false;
  const a = ryadHolder(S, d), b = ryadAsker(S, d);
  return (a && a.id === id) || (b && b.id === id);
}
function heirIn(S, id, g) {
  if (!g) return null;
  return g.members.map(i => S._a.get(i)).filter(m => m && m.age >= 16 && (m.spouse === id || m.father === id || m.mother === id)).sort((x, y) => (y.spouse === id) - (x.spouse === id) || y.age - x.age)[0] || null;
}
const dealXY = (S, d) => {
  const f = d.field != null && fieldOf(S, d); if (f) return f;
  const h = d.house != null && houseOfDeal(S, d); if (h) return h;
  const g = S._g.get(d.g); return g && g.home ? g.home : { x: undefined, y: undefined };
};
const hueOf = (S, d) => { const g = S._g.get(d.g); return g ? g.hue : 0; };
const fieldWord = (S, d) => d.field != null ? 'поле' : 'двор';
// the deal in words
function ryadWhat(S, d) {
  if (d.kind === 'pledge') return `${fieldWord(S, d)} в заклад за ${fmtM(d.grain)} зерна, выкуп — ${fmtM(d.price)} до ${termW(S, d.until)}`;
  if (d.kind === 'share') return `поле исполу на ${d.years} ${pl(d.years, 'год', 'года', 'лет')}: половина его доли урожая — хозяину`;
  if (d.kind === 'shore') { const b = S._g.get(d.from); return `лодки «${b ? b.name : '?'}» выходят с чужого берега на ${d.years} ${pl(d.years, 'год', 'года', 'лет')} за пятую часть улова`; }
  if (d.kind === 'lodge') return `постой на ${d.years} ${pl(d.years, 'год', 'года', 'лет')} за ${fmtM(d.rent)} зерна в год`;
  return '';
}

/* ---------- making an offer ---------- */
function ryadOffer(S, o) {
  const D = S.deals || (S.deals = []);
  S.dealId = (S.dealId || 0) + 1;
  const d = Object.assign({ id: S.dealId, t: S.tick, state: 'offer' }, o);
  D.push(d); dealIndex(S);
  (S.dealQ || (S.dealQ = [])).push(['offer', d.id]);
  return d;
}
// a command: the hero (or a tool) offers a ряд. The same checks as for anybody; the answer comes at the day boundary.
function ryadPropose(S, o) {
  const a = S._a.get(o.from);
  if (!a) return { ok: false, why: 'нет такого человека' };
  const g = a.group && S._g.get(a.group);
  const years = Math.round(+o.years || 0), mir = !!o.mir;
  const open = d => d.state === 'offer' || d.state === 'open';
  if (o.kind === 'pledge') {
    const L = S._a.get(o.to); if (!L || L === a) return { ok: false, why: 'заклад дают кому-то другому' };
    if (!g || L.group !== g.id) return { ok: false, why: 'закладывают своим, в своей общине' };
    const grain = Math.max(0, +o.grain || 0); if (!(grain > 0)) return { ok: false, why: 'за заклад берут зерно, больше нуля' };
    if (!(years >= 1 && years <= 10)) return { ok: false, why: 'выкупить можно за срок от 1 до 10 лет' };
    let field = null, house = null;
    if (o.field != null) { const f = g.fields.find(x => x.c === o.field); if (!f || f.owner !== a.id) return { ok: false, why: 'это поле не его' }; if (f.pledge || f.share) return { ok: false, why: 'поле уже в ряду' }; field = f.c; }
    else if (o.house != null) { const h = houseOf(g, o.house); if (!h || h.ruined || h.owner !== a.id) return { ok: false, why: 'это не его двор' }; if (h.pledge) return { ok: false, why: 'двор уже в закладе' }; house = h.id; }
    else return { ok: false, why: 'нужно поле или двор' };
    const d = ryadOffer(S, { kind: 'pledge', from: a.id, to: L.id, lender: L.id, g: g.id, field, house, grain, years, until: harvestAfter(S, years), price: house != null ? Math.round(grain * PLEDGE_REZ * 10) / 10 : grain, mir, cmd: 1 });
    return { ok: true, id: d.id };
  }
  if (o.kind === 'share') {
    const O = S._a.get(o.to); if (!O || O === a || !g || O.group !== g.id) return { ok: false, why: 'исполу берут поле у хозяина своей общины' };
    const f = g.fields.find(x => x.c === o.field); if (!f || f.owner !== O.id) return { ok: false, why: 'это поле не его' };
    if (f.pledge || f.share) return { ok: false, why: 'поле уже в ряду' };
    if (S.deals.some(d => d.kind === 'share' && d.from === a.id && open(d))) return { ok: false, why: 'поле исполу у него уже есть' };
    const y = years || SHARE_YEARS; if (!(y >= 1 && y <= 10)) return { ok: false, why: 'исполу берут на 1–10 лет' };
    const d = ryadOffer(S, { kind: 'share', from: a.id, to: O.id, g: g.id, field: f.c, years: y, until: harvestAfter(S, y), mir, cmd: 1 });
    return { ok: true, id: d.id };
  }
  if (o.kind === 'shore') {
    const A = S._g.get(o.to); if (!g || g.leader !== a.id) return { ok: false, why: 'о береге для общины договаривается её глава' };
    if (!A || A.dead || !A.home || A === g) return { ok: false, why: 'нет такой соседней общины' };
    if (S.deals.some(d => d.kind === 'shore' && d.from === g.id && open(d))) return { ok: false, why: 'ряд о береге уже есть' };
    const y = years || SHORE_YEARS; if (!(y >= 1 && y <= 12)) return { ok: false, why: 'о береге рядятся на 1–12 лет' };
    const d = ryadOffer(S, { kind: 'shore', from: g.id, to: A.id, g: A.id, asker: a.id, years: y, until: harvestAfter(S, y), mir, cmd: 1 });
    return { ok: true, id: d.id };
  }
  if (o.kind === 'lodge') {
    const O = S._a.get(o.to); if (!O || O === a || !g || O.group !== g.id || !O.house) return { ok: false, why: 'на постой просятся к хозяину дома своей общины' };
    const h = houseOf(g, O.house); if (!h || h.owner !== O.id) return { ok: false, why: 'у него нет своего дома' };
    if (S.deals.some(d => d.kind === 'lodge' && d.from === a.id && open(d))) return { ok: false, why: 'постой у него уже есть' };
    const y = years || LODGE_YEARS, n = lodgersOf(S, g, a).filter(m => m.age >= 16).length;
    const d = ryadOffer(S, { kind: 'lodge', from: a.id, to: O.id, g: g.id, house: h.id, years: y, until: harvestAfter(S, y), rent: Math.round((+o.rent || LODGE_RENT * n) * 10) / 10, mir, cmd: 1 });
    return { ok: true, id: d.id };
  }
  return { ok: false, why: 'такого ряда нет' };
}
// the harvest end that many years on: every ряд is settled after a harvest
function harvestAfter(S, years) { const y = Math.floor(S.tick / 360) + (S.tick % 360 >= HARVEST_END ? 1 : 0); return (y + years - 1) * 360 + HARVEST_END; }
// the family that goes with a lodger: his spouse and unmarried children in the village
function lodgersOf(S, g, H) {
  const fam = familiesOf(S, g);
  for (const ms of fam.values()) if (ms.includes(H)) return ms;
  return [H];
}

/* ---------- the rule each side answers by ---------- */
function judgeRyad(S, d) {
  const hard = [], soft = [], plus = [];
  if (d.g == null) { const a0 = S._a.get(d.from); d = { ...d, g: d.kind === 'shore' ? d.to : a0 && a0.group, from: d.kind === 'shore' && a0 ? a0.group : d.from, price: d.price || d.grain }; } // a draft, for a hint
  const g = S._g.get(d.g);
  if (!g || g.dead) return { ok: false, gone: true, hard, soft, plus };
  let J, a, lean = 1, need = 0.75;
  if (d.kind === 'shore') {
    const B = S._g.get(d.from); J = S._a.get(g.leader); a = B && S._a.get(B.leader);
    if (!B || B.dead || !J || !a) return { ok: false, gone: true, hard, soft, plus };
    const host = hostilityOf(S, g, B);
    if (!g.landing) hard.push(['noShore', g.name]);
    if (homeDist(g, B) > SHORE_REACH || (g.landing && !reach(S, B.home.x, B.home.y, g.landing.x, g.landing.y))) hard.push(['far', B.name]);
    if (host > 0.5) hard.push(['feud', B.name]);
    if ((g.fboats || 0) >= 4) hard.push(['crowded', g.name]);
    lean += -1.5 * host + (originOf(S, g) === 'fishers' ? 0.3 : 0) + (allied(S, g.id, B.id) ? 0.3 : 0);
    if (originOf(S, g) === 'fishers') plus.push(['shoreKin']);
    if (allied(S, g.id, B.id)) plus.push(['allied', B.name]);
    need = 0.8;
  } else {
    a = S._a.get(d.from); J = S._a.get(d.kind === 'pledge' ? d.lender || d.to : d.to);
    if (!a || !J || a.group !== g.id || J.group !== g.id) return { ok: false, gone: true, hard, soft, plus };
    if (d.kind === 'pledge') {
      if (!d.debt && J.wealth < d.grain + 10) hard.push(['cantLend']);
      if (d.field != null) { const f = fieldOf(S, d); if (!f || f.owner !== a.id) hard.push(['notHis']); else if (f.pledge || f.share) hard.push(['pledged']); }
      else { const h = houseOfDeal(S, d); if (!h || h.owner !== a.id) hard.push(['notHis']); else if (h.pledge) hard.push(['pledged']); lean -= 0.2; if (d.grain > houseWorth(h) * 1.2) hard.push(['noHouse']); }
      // a lender who wants land is glad of a field to work meanwhile, and of the chance to keep it
      if (d.field != null) { lean += 0.5 * (J.ambition - 0.5) + 0.15; plus.push(['wantLand']); }
    } else if (d.kind === 'share') {
      const f = fieldOf(S, d);
      if (!f || f.owner !== J.id) hard.push(['notHis']); else if ((f.pledge && f.pledge !== d.id) || (f.share && f.share !== d.id)) hard.push(['taken']);
      if (ownHands(S, g, J) >= ownFields(g, J)) hard.push(['ownHands']);
      const hands = g.fields.length > g.members.filter(id => { const m = S._a.get(id); return m && m.job === 'farm'; }).length;
      lean += hands ? 0.3 : -0.2; if (hands) plus.push(['hands', g.name]);
      if (ORIGIN_RYAD(originOf(S, g)) === 'plough') lean += 0.2;
      need = 0.9;
    } else if (d.kind === 'lodge') {
      const h = houseOfDeal(S, d);
      if (!h || h.owner !== J.id) hard.push(['notHis']);
      else if (houseFolk(S, g, h).length + lodgersOf(S, g, a).length > houseRoom(h)) hard.push(['full']);
      if (d.rent > 0) { lean += 0.3; plus.push(['rent']); }
      need = 0.6;
    }
  }
  const trust = seen(J, a), bw = bondW(J, a), bk = bondOf(J, a), family = kin(J, a);
  lean += 1.2 * trust + bw + 0.4 * (J.coop - 0.5) + recordOf(a) + (family ? 0.3 : 0) + (ORIGIN_RYAD(originOf(S, g)) === 'trade' ? 0.15 : 0);
  if (trust > 0.15) plus.push(['trusts']);
  if (family) plus.push(['kin']);
  else if (bk && BOND_W[bk[0]] > 0) plus.push(['friend', BOND_RU[bk[0]] || bk[0]]);
  const ok = !hard.length && lean >= need;
  if (!ok && !hard.length) {
    if (bk && BOND_W[bk[0]] < 0) soft.push(['enemy', BOND_RU[bk[0]] || bk[0]]);
    if (trust < -0.1) soft.push(['distrust']);
    if (a.dealsBroken) soft.push(['unreliable']);
    soft.push(['little']);
  } else if (ok) plus.push(['fair']);
  return { ok, hard, soft, plus, lean, by: J.id, asker: a.id };
}
const houseWorth = h => Math.max(2, ((BUILD_KINDS[h.kind] || BUILD_KINDS.house).wood || 6) * 1.5 * (h.earth ? 0.5 : 1));
const houseRoom = h => (BUILD_KINDS[h.kind] || BUILD_KINDS.house).room + 2 * (h.ext || 0);
const houseFolk = (S, g, h) => g.members.map(id => S._a.get(id)).filter(m => m && m.house === h.id);
const ownFields = (g, O) => g.fields.filter(f => f.owner === O.id && !f.pledge).length;
// the grown hands of the owner's household that would plough
function ownHands(S, g, O) {
  let n = 0;
  for (const id of g.members) { const m = S._a.get(id); if (m && m.age >= 16 && m.age < 60 && (m === O || (O.house && m.house === O.house && !m.lodger))) n++; }
  return n;
}

/* ---------- the answer ---------- */
function answerRyad(S, d) {
  const j = judgeRyad(S, d), g = S._g.get(d.g);
  if (!j.gone && askRyadIn(S, d, j)) return; // a neighbour comes to the hero: the player answers (58-choice.js)
  if (d.heroSay && !j.gone) { if (d.heroSay === 'no') { j.ok = false; j.soft = [['heroNo']]; } else if (!j.hard.length) { j.ok = true; if (!j.plus.length) j.plus.push(['fair']); } }
  d.answered = S.tick;
  if (j.gone) { d.state = 'void'; return; }
  const J = S._a.get(j.by), a = S._a.get(j.asker), loud = d.cmd; // a hero's knowledge does not depend on loudness: he knows his deals (heroSees)
  d.by = J.id;
  const P = dealXY(S, d), what = ryadWhat(S, d);
  if (!j.ok) {
    S.stats['ryadNo_' + d.kind] = (S.stats['ryadNo_' + d.kind] || 0) + 1;
    d.state = 'refused'; d.why = [...j.hard, ...j.soft].map(x => x[0]);
    d.reasons = ryadWhy(g, [...j.hard, ...j.soft]);
    const ev = (loud ? log : note)(S, 'deal', `${J.name} отказывает ${nameCase(a, 'dative')}: ${what}`, P.x, P.y, g.hue, { why: sent([...d.reasons, saidBy(J, g, 'refuse')]), who: [J.id, a.id], gs: d.kind === 'shore' ? [g.id, d.from] : [g.id], deal: d.id });
    d.ev = ev.id;
    if (loud) bio(S, a, 'deal', `${J.name} отказывает в ряду (${RYAD_WORD[d.kind]}): ${d.reasons[0]}`, ev.id);
    return;
  }
  d.state = 'open'; d.why = j.plus.map(x => x[0]); d.reasons = ryadWhy(g, j.plus);
  // the drink before witnesses: when the sides do not trust each other, or the village holds to its deals
  if (d.mir === undefined || d.mir === false) d.mir = !d.cmd && (seen(a, J) < 0.15 || (g.customs || {}).ryad === 'restore' || g.gov === 'assembly');
  if (d.mir) { d.mir = witnessesFor(S, g, [a, J]); const cost = LITKI * d.mir.length; a.wealth -= cost; for (const id of d.mir) { const w = S._a.get(id); w.wealth += LITKI; bump(w, a, 0.02); bump(w, J, 0.02); } if (!d.mir.length) delete d.mir; }
  else delete d.mir;
  ryadOpen(S, d, g, J, a);
  const wit = d.mir ? d.mir.map(id => S._a.get(id).name) : [];
  const text = d.kind === 'pledge' ? `${a.name} закладывает ${nameCase(J, 'dative')} ${fieldWord(S, d)} за ${fmtM(d.grain)} зерна`
    : d.kind === 'share' ? `${J.name} отдаёт ${nameCase(a, 'dative')} поле исполу на ${d.years} ${pl(d.years, 'год', 'года', 'лет')}`
    : d.kind === 'shore' ? `«${g.name}» пускает лодки «${S._g.get(d.from).name}» к своему берегу за пятую часть улова`
    : `${J.name} пускает ${nameCase(a, 'accusative')} на постой за ${fmtM(d.rent)} зерна в год`;
  const ev = (loud ? log : note)(S, 'deal', text, P.x, P.y, g.hue, {
    why: sent([d.debt ? `долг ${fmtM(d.grain)} засчитан в заклад: ${a.name} не идёт в кабалу` : d.blood ? 'зерно нужно на виру' : '', ...d.reasons, d.kind === 'pledge' ? `выкупить можно за ${fmtM(d.price)} после любой жатвы до ${termW(S, d.until)}` : `до ${termW(S, d.until)}`, wit.length ? `ряд положен на сходе, ${witW(S)} — ${wit.join(' и ')}, литки выпиты` : `ряд положен с глазу на глаз, без ${witW(S, 1)}`]),
    who: [a.id, J.id, ...(d.mir || [])], gs: d.kind === 'shore' ? [g.id, d.from] : [g.id], deal: d.id, causes: d.cause ? [d.cause] : undefined });
  d.ev = ev.id;
  const kindBio = d.kind === 'pledge' ? 'pledge' : 'ryad';
  bio(S, a, kindBio, d.kind === 'pledge' ? `Закладывает ${fieldWord(S, d)} ${nameCase(J, 'dative')} за ${fmtM(d.grain)} зерна` : d.kind === 'share' ? `Берёт у ${nameCase(J, 'genitive')} поле исполу` : d.kind === 'shore' ? `Рядится с «${g.name}» о береге для лодок` : `Встаёт на постой к ${nameCase(J, 'dative')}`, ev.id);
  bio(S, J, 'ryad', d.kind === 'pledge' ? `Берёт ${fieldWord(S, d)} ${nameCase(a, 'genitive')} в заклад` : d.kind === 'share' ? `Отдаёт поле исполу ${nameCase(a, 'dative')}` : d.kind === 'shore' ? `Пускает лодки «${S._g.get(d.from).name}» к своему берегу` : `Пускает ${nameCase(a, 'accusative')} на постой`, ev.id);
  ryadRights(S, d, g, J, a, ev.id);
  S.stats['ryad_' + d.kind] = (S.stats['ryad_' + d.kind] || 0) + 1;
  if (d.mir) S.stats.ryadMir = (S.stats.ryadMir || 0) + 1;
}
// witnesses: two of the most respected grown people of the village who are not sides of the deal
function witnessesFor(S, g, sides) {
  const out = [];
  for (const id of g.members) { const m = S._a.get(id); if (m && m.age >= 25 && !sides.includes(m) && !m.captive) out.push(m); }
  return out.sort((x, y) => y.status + y.age * 0.1 - x.status - x.age * 0.1 || x.id - y.id).slice(0, 2).map(m => m.id);
}
// what changes hands when a deal is taken
function ryadOpen(S, d, g, J, a) {
  if (d.kind === 'pledge') {
    if (d.debt) { a.debt = Math.max(0, (a.debt || 0) - d.grain); if (a.debt < 0.5) { a.debt = 0; a.cred = null; } }
    else { J.wealth -= d.grain; a.wealth += d.grain; }
    if (d.field != null) { const f = fieldOf(S, d); f.owner = J.id; f.pledge = d.id; } else houseOfDeal(S, d).pledge = d.id;
    d.holder = a.id;
  } else if (d.kind === 'share') { fieldOf(S, d).share = d.id; d.due = 0; d.paid = 0; }
  else if (d.kind === 'shore') { const B = S._g.get(d.from); B.shoreAt = g.id; B.shoreDeal = d.id; d.due = 0; d.paid = 0; }
  else if (d.kind === 'lodge') { d.paid = 0; for (const m of lodgersOf(S, g, a)) { m.house = d.house; m.lodger = true; } }
}
function ryadRights(S, d, g, J, a, basis) {
  const R = [];
  if (d.kind === 'pledge') { R.push(grantRight(S, a.id, 'redeem', g.id, basis, { deal: d.id, field: d.field, house: d.house, amount: d.price })); R.push(grantRight(S, J.id, 'hold', g.id, basis, { deal: d.id, field: d.field, house: d.house })); }
  else if (d.kind === 'share') R.push(grantRight(S, a.id, 'share', g.id, basis, { deal: d.id, field: d.field, years: d.years }));
  else if (d.kind === 'shore') R.push(grantRight(S, null, 'shore', g.id, basis, { group: d.from, deal: d.id, years: d.years }));
  else if (d.kind === 'lodge') R.push(grantRight(S, a.id, 'lodge', g.id, basis, { deal: d.id, house: d.house, years: d.years }));
  d.rights = R.map(r => r.id);
}

/* ---------- people of the world make offers (once a month, from groupMonth) ---------- */
function ryadMonth(S, g) {
  if (!g.home || g.dead || g.members.length < 3) return;
  const mem = g.members.map(id => S._a.get(id)).filter(Boolean);
  const busy = new Set();
  for (const d of S.deals || []) if (d.g === g.id && (d.state === 'offer' || d.state === 'open')) { busy.add(d.from); if (d.holder) busy.add(d.holder); }
  // a hungry owner pledges a field, or, if he has none, his yard
  const lenders = mem.filter(m => m.age >= 18 && m.wealth >= 25).sort((x, y) => y.wealth - x.wealth || x.id - y.id);
  if (lenders.length) for (const m of mem) {
    if (m.wealth >= 0 || m.age < 18 || busy.has(m.id) || (m.askT && S.tick - m.askT < 180) || rnd(S) > 0.3) continue;
    const f = g.fields.find(x => x.owner === m.id && !x.pledge && !x.share);
    const h = !f && m.house ? houseOf(g, m.house) : null;
    if (!f && !(h && !h.ruined && h.owner === m.id && !h.pledge)) continue;
    const L = bestOf(lenders.filter(x => x !== m && !kin(x, m)), x => x.wealth * 0.01 + seen(m, x) * 2 + bondW(m, x));
    if (!L) continue;
    const grain = f ? PLEDGE_FIELD : Math.round(houseWorth(h) * 10) / 10;
    const po = { kind: 'pledge', from: m.id, to: L.id, lender: L.id, g: g.id, field: f ? f.c : null, house: f ? null : h.id, grain, years: PLEDGE_YEARS, until: harvestAfter(S, PLEDGE_YEARS), price: f ? grain : Math.round(grain * PLEDGE_REZ * 10) / 10 };
    if (!askPledge(S, m, L, g, po)) ryadOffer(S, po);
    busy.add(m.id); m.askT = S.tick;
  }
  // a landless head asks for a field the owner's household cannot plough
  if (g.land === 'private' && S.tick % 360 >= 30 && S.tick % 360 < 120) {
    const owners = mem.filter(O => ownFields(g, O) > ownHands(S, g, O));
    if (owners.length) for (const m of mem) {
      if (m.age < 18 || m.age > 55 || busy.has(m.id) || m.captive || m.patron === g.leader || (m.askT && S.tick - m.askT < 360) || rnd(S) > 0.15) continue;
      if (g.fields.some(f => f.owner === m.id || (m.house && f.owner && (S._a.get(f.owner) || {}).house === m.house))) continue;
      const O = bestOf(owners.filter(x => x !== m), x => seen(x, m) * 2 + bondW(x, m) + (kin(x, m) ? 1 : 0));
      const f = O && g.fields.find(x => x.owner === O.id && !x.pledge && !x.share);
      if (!f) continue;
      ryadOffer(S, { kind: 'share', from: m.id, to: O.id, g: g.id, field: f.c, years: SHARE_YEARS, until: harvestAfter(S, SHARE_YEARS) });
      busy.add(m.id); m.askT = S.tick;
    }
  }
  // a village with no beach asks a neighbour to let its boats out; fishermen born ask sooner
  if (!g.landing && !g.shoreAt && g.members.length >= 8 && (g.wood || 0) >= BUILD_KINDS.fboat.wood && !busy.has(g.leader)) {
    const sea = originOf(S, g) === 'fishers';
    if (rnd(S) < (sea ? 0.08 : 0.025) && !(S.deals || []).some(d => d.kind === 'shore' && d.from === g.id && (d.state === 'offer' || d.state === 'open'))) {
      const A = bestOf(S.groups.filter(o => o !== g && o.home && !o.dead && o.landing && homeDist(g, o) <= SHORE_REACH && hostilityOf(S, g, o) < 0.5), o => -homeDist(g, o) / 100 - 2 * hostilityOf(S, g, o) + seen(S._a.get(o.leader), S._a.get(g.leader)));
      if (A) ryadOffer(S, { kind: 'shore', from: g.id, to: A.id, g: A.id, asker: g.leader, years: SHORE_YEARS, until: harvestAfter(S, SHORE_YEARS) });
    }
  }
  ryadBreakMonth(S, g);
}
const bestOf = (xs, f) => { let b = null, s = -Infinity; for (const x of xs) { const v = f(x); if (v > s) { s = v; b = x; } } return b; };

/* ---------- bread: in a hard season a hungry owner pledges a field or his yard rather than become a rich man's client
   (from the patrons' round in groupMonth); the lender is the richest who will take it ---------- */
function pledgeForBread(S, g, m, rich) {
  if (m.age < 18 || (m.askT && S.tick - m.askT < 180)) return false;
  if ((S.deals || []).some(d => d.kind === 'pledge' && d.state === 'open' && d.holder === m.id)) return false;
  const f = g.fields.find(x => x.owner === m.id && !x.pledge && !x.share);
  const h = !f && m.house ? houseOf(g, m.house) : null;
  if (!f && !(h && !h.ruined && h.owner === m.id && !h.pledge)) return false;
  m.askT = S.tick;
  const grain = f ? PLEDGE_FIELD : Math.round(houseWorth(h) * 10) / 10;
  for (const L of rich.filter(r => r !== m && !kin(r, m) && r.wealth >= grain + 10).slice(0, 2)) {
    const po = { kind: 'pledge', from: m.id, to: L.id, lender: L.id, g: g.id, field: f ? f.c : null, house: f ? null : h.id, grain, years: PLEDGE_YEARS, until: harvestAfter(S, PLEDGE_YEARS), price: f ? grain : Math.round(grain * PLEDGE_REZ * 10) / 10 };
    if (askPledge(S, m, L, g, po)) return true; // the hero decides whether to give up his land
    const d = ryadOffer(S, po);
    S.dealQ.pop(); answerRyad(S, d);
    if (d.state === 'open') return true;
  }
  return false;
}

/* ---------- a debt about to make a man a bondsman: he pledges a field or his yard to his creditor for what he owes
   (from the money round in institutions); the debt is set against the pledge, no grain changes hands ---------- */
function pledgeForDebt(S, g, m, cr) {
  if (!cr || cr === m || (m.askT && S.tick - m.askT < 360)) return false;
  const f = g.fields.find(x => x.owner === m.id && !x.pledge && !x.share);
  const h = !f && m.house ? houseOf(g, m.house) : null;
  if (!f && !(h && !h.ruined && h.owner === m.id && !h.pledge)) return false;
  m.askT = S.tick;
  const grain = Math.round(Math.min(m.debt, f ? PLEDGE_FIELD * 1.5 : houseWorth(h) * 1.5) * 10) / 10;
  if (grain < 3) return false;
  const d = ryadOffer(S, { kind: 'pledge', from: m.id, to: cr.id, lender: cr.id, g: g.id, field: f ? f.c : null, house: f ? null : h.id, grain, years: PLEDGE_YEARS, until: harvestAfter(S, PLEDGE_YEARS), price: f ? grain : Math.round(grain * PLEDGE_REZ * 10) / 10, debt: 1 });
  S.dealQ.pop(); answerRyad(S, d);
  return d.state === 'open';
}

/* ---------- the blood money: the killer's kin pledge a field or a yard to the richest neighbour (from bloodOrWergild) ---------- */
function pledgeForBlood(S, g, killer, kinK, short, cause) {
  if (short < 2 || !S._a.has(killer.id)) return 0;
  const kinSet = new Set([killer, ...kinK]);
  for (const o of [killer, ...kinK]) {
    if (o.age < 18) continue;
    const f = g.fields.find(x => x.owner === o.id && !x.pledge && !x.share);
    const h = !f && o.house ? houseOf(g, o.house) : null;
    if (!f && !(h && !h.ruined && h.owner === o.id && !h.pledge)) continue;
    const L = bestOf(g.members.map(id => S._a.get(id)).filter(x => x && !kinSet.has(x) && x.age >= 18 && x.wealth >= 25), x => x.wealth * 0.01 + seen(o, x) * 2);
    if (!L) return 0;
    const grain = Math.min(short, f ? PLEDGE_FIELD : houseWorth(h));
    const d = ryadOffer(S, { kind: 'pledge', from: o.id, to: L.id, lender: L.id, g: g.id, field: f ? f.c : null, house: f ? null : h.id, grain: Math.round(grain * 10) / 10, years: PLEDGE_WERGILD_YEARS, until: harvestAfter(S, PLEDGE_WERGILD_YEARS), price: Math.round(grain * (f ? 1 : PLEDGE_REZ) * 10) / 10, cause, blood: 1 });
    S.dealQ.pop(); // answered now, not at the next day boundary: the price is counted at once
    answerRyad(S, d);
    if (d.state === 'open') return d.grain; // the grain is in his hands now and goes into the blood money
    o.askT = S.tick;
  }
  return 0;
}

/* ---------- after every harvest: what is owed is paid, pledges are bought back or lost, terms run out ---------- */
function ryadHarvest(S) {
  for (const d of S.deals) {
    if (d.state !== 'open' || !isRyad(d)) continue;
    const g = S._g.get(d.g);
    if (!g || g.dead) { ryadEnd(S, d, 'void', null, 'общины больше нет'); continue; }
    if (d.kind === 'pledge') pledgeHarvest(S, d, g);
    else if (d.kind === 'share') shareHarvest(S, d, g);
    else if (d.kind === 'shore') shoreHarvest(S, d, g);
    else if (d.kind === 'lodge') lodgeHarvest(S, d, g);
  }
}
function pledgeHarvest(S, d, g) {
  const obj = d.field != null ? fieldOf(S, d) : houseOfDeal(S, d);
  if (!obj || obj.pledge !== d.id) { ryadEnd(S, d, 'void', null, d.field != null ? 'поля больше нет' : 'двора больше нет'); return; }
  let H = S._a.get(d.holder);
  if (!H || H.group !== g.id) { const heir = heirIn(S, d.holder, g); if (heir) { passRight(S, rightById(S, (d.rights || [])[0]), heir.id); d.holder = heir.id; H = heir; bio(S, heir, 'inherit', `Наследует право выкупить заложенное ${fieldWord(S, d)}`); } else H = null; }
  if (d.field == null) { let Lx = S._a.get(d.lender); if (!Lx || Lx.group !== g.id) { const heir = heirIn(S, d.lender, g); if (heir) { passRight(S, rightById(S, (d.rights || [])[1]), heir.id); d.lender = heir.id; } } }
  const L = ryadHolder(S, d);
  if (!L) { ryadEnd(S, d, 'void', null, 'держать заклад больше некому'); return; }
  // buying back: he brings the grain when he has it and still bread for the year
  if (H && H.id !== L.id && H.wealth >= d.price + 4 && (H.id !== (S.hero && S.hero.id) || d.heroRedeem !== false)) {
    if (d.heroKeep || breakChoice(S, L, H, d, pledgeGain(S, d))) { ryadBreak(S, d, L, H, 'keep'); return; }
    redeem(S, d, g, H, L); return;
  }
  if (S.tick >= d.until) forfeit(S, d, g, H, L);
}
// what keeping a pledge gains its holder: a field serves him for years, a yard is a yard; less the grain he would get back
function pledgeGain(S, d) {
  if (d.field != null) return FIELD_YEAR * 0.35 * 4 - d.price;
  const h = houseOfDeal(S, d); return (h ? houseWorth(h) * 2 : 0) - d.price;
}
function redeem(S, d, g, H, L) {
  H.wealth -= d.price; L.wealth += d.price; d.lender = L.id; // whoever holds it now (a field passes with its owner's death)
  const obj = d.field != null ? fieldOf(S, d) : houseOfDeal(S, d);
  if (d.field != null) obj.owner = H.id;
  delete obj.pledge;
  ryadEnd(S, d, 'kept', null, `${H.name} ${fem(H, 'выкупил', 'выкупила')} ${fieldWord(S, d)} за ${fmtM(d.price)} зерна`);
}
function forfeit(S, d, g, H, L) {
  const obj = d.field != null ? fieldOf(S, d) : houseOfDeal(S, d);
  delete obj.pledge;
  if (d.field == null) { obj.owner = L.id; obj.oname = L.name; obj.spouseOf = null; }
  g.landSales = (g.landSales || 0) + (d.field != null ? 1 : 0);
  d.state = 'lost';
  const P = dealXY(S, d), who = H || S._a.get(d.holder);
  const ev = log(S, 'deal', `${who ? who.name : 'Хозяин'} не ${who ? fem(who, 'выкупил', 'выкупила') : 'выкупил'} ${fieldWord(S, d)}: ${fieldWord(S, d) === 'поле' ? 'оно' : 'он'} переходит к ${nameCase(L, 'dative')}`, P.x, P.y, g.hue, {
    why: sent([`срок выкупа ${plainW(S) ? 'был до' : 'вышел'} ${termW(S, d.until)}`, `нужно было ${fmtM(d.price)} зерна`, d.blood ? 'заложено было на виру' : d.debt ? 'заложено было за долг, чтобы не идти в кабалу' : 'заложено было в голод', 'уступишь межу — уступишь двор']), who: [who && who.id, L.id].filter(Boolean), gs: [g.id], deal: d.id, causes: [d.ev].filter(Boolean) });
  d.end = S.tick; d.endEv = ev.id;
  for (const id of d.rights || []) endRight(S, rightById(S, id), ev.id);
  if (who) { bio(S, who, 'lostPledge', `Теряет заложенное ${fieldWord(S, d)}: не ${fem(who, 'смог', 'смогла')} выкупить`, ev.id); who.res = clamp((who.res || 0) + 0.15, 0, 1); bond(S, who, L, 'rival', `забрал${fem(L, '', 'а')} моё ${fieldWord(S, d)} за долги`, 0.3, false, ev.id); }
  S.stats.ryadLost = (S.stats.ryadLost || 0) + 1;
}
function shareHarvest(S, d, g) {
  const f = fieldOf(S, d), T = S._a.get(d.from), O = ryadHolder(S, d);
  if (!f || f.share !== d.id || !O) { ryadEnd(S, d, 'void', null, f ? 'у поля нет хозяина' : 'поля больше нет'); return; }
  if (!T || T.group !== g.id) { ryadEnd(S, d, 'void', null, 'взявшего поле больше нет в общине'); return; }
  const due = d.due || 0;
  if (due > 0.1) {
    const poor = T.wealth - due < 3;
    if (d.heroWithhold || breakChoice(S, T, O, d, due, poor)) { ryadBreak(S, d, T, O, 'withhold', poor); return; }
    const pay = Math.min(due, Math.max(0, T.wealth)); T.wealth -= pay; O.wealth += pay; d.paid = Math.round(((d.paid || 0) + pay) * 10) / 10; d.due = 0;
  }
  if (S.tick >= d.until) ryadEnd(S, d, 'kept', null, `${d.years} ${pl(d.years, 'год', 'года', 'лет')} прошли, хозяину отдано ${fmtM(d.paid || 0)} зерна`);
}
function shoreHarvest(S, d, g) {
  const B = S._g.get(d.from), LA = S._a.get(g.leader), LB = B && S._a.get(B.leader);
  if (!B || B.dead || B.shoreAt !== g.id || !LA || !LB) { ryadEnd(S, d, 'void', null, 'общины больше нет'); return; }
  const due = d.due || 0;
  if (due > 0.1) {
    const lean = B.treasury - due < B.members.length * 1.2;
    if (d.heroWithhold || breakChoice(S, LB, LA, d, due, lean)) { ryadBreak(S, d, LB, LA, 'withhold', lean); return; }
    const pay = Math.min(due, Math.max(0, B.treasury)); B.treasury -= pay; g.treasury += pay; d.paid = Math.round(((d.paid || 0) + pay) * 10) / 10; d.due = 0;
  }
  if (S.tick >= d.until) ryadEnd(S, d, 'kept', null, `${d.years} ${pl(d.years, 'год', 'года', 'лет')} прошли, «${g.name}» получила ${fmtM(d.paid || 0)} улова`);
}
function lodgeHarvest(S, d, g) {
  const T = S._a.get(d.from), O = ryadHolder(S, d);
  if (!T || T.group !== g.id || !O || T.house !== d.house) { ryadEnd(S, d, 'void', null, 'постой кончился сам собой'); return; }
  if (d.rent > 0) {
    if (d.heroWithhold || T.wealth < d.rent + 1 && breakChoice(S, T, O, d, d.rent, true)) { ryadBreak(S, d, T, O, 'withhold', T.wealth < d.rent + 1); return; }
    const pay = Math.min(d.rent, Math.max(0, T.wealth)); T.wealth -= pay; O.wealth += pay; d.paid = Math.round(((d.paid || 0) + pay) * 10) / 10;
  }
  if (S.tick >= d.until) ryadEnd(S, d, 'kept', null, 'срок постоя вышел');
}

/* ---------- breaking a deal ---------- */
// The rule anybody breaks by: what it gains (in grain, counted as a share of a good year) against the name it costs.
// Witnesses, the village's custom, trust and friendship, kinship and the wronged one's standing make it dearer; the
// head breaks more easily (who will judge him?), and so does one in need.
function breakChoice(S, by, victim, d, gain, need) {
  if (!by || !victim || deciding(S, by)) return false; // the world never breaks the hero's word for him: that is his own order
  const g = S._g.get(d.kind === 'shore' && by.group !== d.g ? by.group : d.g), cu = ((S._g.get(d.g) || {}).customs || {}).ryad;
  const wit = (d.mir || []).filter(id => S._a.has(id)).length, o = ORIGIN_RYAD(originOf(S, g));
  const tempt = Math.min(Math.max(0, gain), 40) / 12 * (0.5 + by.ambition) * (1.3 - 0.6 * by.coop) * (1.2 - 0.4 * (by.norm || 0.5));
  const cost = 1.5 + 1.1 * wit + (cu === 'restore' ? 2 : cu === 'strong' ? -0.8 : 0) + 2 * Math.max(0, seen(by, victim)) + 2 * Math.max(0, bondW(by, victim))
    + clamp(((victim.status || 0) - (by.status || 0)) / 20, -1, 1) + (kin(by, victim) ? 1.5 : 0) + (o === 'word' ? 1 : o === 'trade' ? -0.3 : 0)
    - (S._g.get(d.g) && S._g.get(d.g).leader === by.id ? 0.7 : 0) - (need ? 1.5 : 0) + recordOf(by) * -2;
  return tempt > cost && rnd(S) < 0.7;
}
// monthly: an owner whose own household now has the hands takes his field back before its term; a head in a feud closes
// the beach; a host whose house is full turns the lodgers out (from householdsMonth)
function ryadBreakMonth(S, g) {
  for (const d of S.deals || []) {
    if (d.state !== 'open' || d.g !== g.id || d.breach) continue;
    if (d.kind === 'share') {
      const O = ryadHolder(S, d), T = S._a.get(d.from);
      if (!O || !T || rnd(S) > 0.1) continue;
      if (ownHands(S, g, O) > ownFields(g, O) - 1 && breakChoice(S, O, T, d, FIELD_YEAR * 0.25 * Math.min(3, Math.max(1, (d.until - S.tick) / 360)))) ryadBreak(S, d, O, T, 'evict');
    } else if (d.kind === 'shore') {
      const B = S._g.get(d.from), LA = S._a.get(g.leader), LB = B && S._a.get(B.leader);
      if (!B || !LA || !LB || rnd(S) > 0.1) continue;
      const host = hostilityOf(S, g, B);
      if ((host > 0.45 || (g.fboats || 0) >= 4) && breakChoice(S, LA, LB, d, 10 + 40 * host)) ryadBreak(S, d, LA, LB, 'close');
    }
  }
}
// the deal is broken: what the breaker does, who saw it, and how the wronged one answers
function ryadBreak(S, d, by, victim, how, need) {
  const g = S._g.get(d.g), P = dealXY(S, d);
  d.breach = { t: S.tick, by: by.id, victim: victim.id, how };
  if (how === 'evict' && d.kind === 'share') { const f = fieldOf(S, d); if (f) delete f.share; }
  if (how === 'evict' && d.kind === 'lodge') { for (const m of lodgersOf(S, g, S._a.get(d.from))) { m.house = null; m.lodger = false; } }
  if (how === 'close') { const B = S._g.get(d.from); if (B) { delete B.shoreAt; delete B.shoreDeal; } }
  const deed = how === 'keep' ? `не отдаёт ${nameCase(victim, 'dative')} ${fieldWord(S, d)}: выкуп принесён, а ${fieldWord(S, d) === 'поле' ? 'поле' : 'двор'} не возвращает`
    : how === 'evict' && d.kind === 'share' ? `отбирает у ${nameCase(victim, 'genitive')} поле, отданное исполу, до срока`
    : how === 'evict' ? `выставляет ${nameCase(victim, 'accusative')} с постоя до срока`
    : how === 'close' ? `закрывает свой берег для лодок «${S._g.get(d.from) ? S._g.get(d.from).name : '?'}» до срока`
    : d.kind === 'shore' ? `не отдаёт «${g.name}» пятую часть улова` : d.kind === 'lodge' ? `не платит ${nameCase(victim, 'dative')} за постой` : `не отдаёт ${nameCase(victim, 'dative')} хозяйскую половину`;
  const wit = (d.mir || []).map(id => S._a.get(id)).filter(Boolean);
  const ev = log(S, 'deal', `${by.name} нарушает ряд: ${deed}`, P.x, P.y, g.hue, {
    why: sent([`ряд: ${ryadWhat(S, d)}`, wit.length ? `${witW(S)} ${wit.map(w => w.name).join(' и ')} помнят, о чём рядились` : `${witW(S, 1)} не было: слово против слова`, need ? 'зерна в этот год мало' : '']),
    who: [by.id, victim.id, ...wit.map(w => w.id)], gs: d.kind === 'shore' ? [g.id, d.from] : [g.id], deal: d.id, causes: [d.ev].filter(Boolean), breach: true });
  d.breach.ev = ev.id;
  for (const id of d.rights || []) { const r = rightById(S, id); if (r && r.end === undefined && (r.who === victim.id || (r.group && r.group !== by.group))) { r.broken = S.tick; r.breachEv = cite(S, ev.id); } }
  for (const w of wit) bump(w, by, -0.12);
  if (d.kind === 'shore') { const k = key(d.g, d.from); S.hostility[k] = clamp((S.hostility[k] || 0) + 0.12, 0, 1); }
  bump(victim, by, -0.25);
  by.rep = clamp((by.rep || 0) - 0.06, -1, 1);
  bio(S, by, 'ryad', `Нарушает ряд с ${nameCase(victim, 'instrumental')}`, ev.id);
  bio(S, victim, 'wronged', `${by.name} нарушает с ${fem(victim, 'ним', 'ней')} ряд (${RYAD_WORD[d.kind]})`, ev.id);
  S.stats.ryadBroken = (S.stats.ryadBroken || 0) + 1; S.stats['ryadBroken_' + d.kind] = (S.stats['ryadBroken_' + d.kind] || 0) + 1;
  // the hero answers a wrong as he has said beforehand (SIM.grieve), otherwise by the rule as anybody
  const said = S.hero && victim.id === S.hero.id && (d.griefHow || S.hero.onWrong);
  grieve(S, d, said || grievanceRule(S, d, by, victim));
}
// how the wronged one answers: to the judge, on his own, or bears it
function grievanceRule(S, d, by, victim) {
  const g = S._g.get(d.g), cu = (g.customs || {}).ryad, L = S._a.get(g.leader);
  const wit = (d.mir || []).filter(id => S._a.has(id)).length, o = ORIGIN_RYAD(originOf(S, S._g.get(victim.group)));
  const judgeIsHis = L && (L === by || kin(L, by));
  const sue = 0.3 + 0.2 * wit + (cu === 'restore' ? 0.3 : cu === 'strong' ? -0.2 : 0) + (g.gov === 'assembly' ? 0.15 : 0) - (judgeIsHis && g.gov !== 'assembly' ? 0.3 : 0) + 0.2 * (victim.ambition - 0.5);
  const honor = o === 'honor' || (g.cult && g.cult.pride === 'honor');
  if (rnd(S) < clamp(sue, 0.05, 0.9)) return 'sue';
  if (honor && victim.ambition > 0.45 || victim.ambition > 0.75) return 'feud';
  return 'bear';
}
function grieve(S, d, how) {
  const g = S._g.get(d.g), by = S._a.get(d.breach.by), victim = S._a.get(d.breach.victim);
  d.breach.resp = how;
  if (!by || !victim) { ryadEnd(S, d, 'broken', 'by', 'нарушивший или обиженный ушёл'); return; }
  if (how === 'sue') { ryadSuit(S, d, g, by, victim); return; }
  const P = dealXY(S, d);
  if (how === 'feud') {
    const ev = note(S, 'deal', `${victim.name} не прощает ${nameCase(by, 'dative')} нарушенного ряда`, P.x, P.y, g.hue, { who: [victim.id, by.id], gs: [g.id], deal: d.id, causes: [d.breach.ev] });
    bond(S, victim, by, 'enemy', `нарушил${fem(by, '', 'а')} со мной ряд`, 0.6, false, ev.id);
    victim.res = clamp((victim.res || 0) + 0.25, 0, 1);
    for (const k of g.members.map(id => S._a.get(id))) if (k && k !== victim && kin(k, victim)) bump(k, by, -0.1);
    d.breach.respEv = ev.id;
  } else {
    const ev = note(S, 'deal', `${victim.name} терпит обиду от ${nameCase(by, 'genitive')}`, P.x, P.y, g.hue, { who: [victim.id, by.id], gs: [g.id], deal: d.id, causes: [d.breach.ev] });
    bond(S, victim, by, 'rival', `нарушил${fem(by, '', 'а')} со мной ряд`, 0.35, false, ev.id);
    victim.res = clamp((victim.res || 0) + 0.12, 0, 1);
    d.breach.respEv = ev.id;
  }
  ryadEnd(S, d, 'broken', 'by', how === 'feud' ? `${victim.name} не прощает` : `${victim.name} терпит`);
}
// the judge: the assembly, or the head; a head who judges his own or his kin's case leans his way
function ryadSuit(S, d, g, by, victim) {
  const L = S._a.get(g.leader), assembly = g.gov === 'assembly', cu = (g.customs || {}).ryad;
  const wit = (d.mir || []).filter(id => S._a.has(id)).length, own = L && L !== victim && (L === by || kin(L, by)) && !assembly;
  const o = ORIGIN_RYAD(originOf(S, g));
  const p = 0.45 + 0.15 * wit + (cu === 'restore' ? 0.35 : cu === 'strong' ? -0.35 : 0) + (assembly ? 0.15 : 0) + (L ? 0.3 * ((L.norm || 0.5) - 0.5) : 0)
    - (own ? 0.4 : 0) + (L && !assembly && kin(L, victim) ? 0.2 : 0) + clamp(((victim.status || 0) - (by.status || 0)) / 60, -0.2, 0.2) + (o === 'plough' && (d.kind === 'share' || d.field != null) ? 0.1 : 0);
  const custom = cu && rnd(S) < 0.85 ? cu : null;
  const outcome = custom || (rnd(S) < clamp(p, 0.05, 0.95) ? 'restore' : 'strong');
  const judge = assembly ? `вече «${g.name}»` : L && L !== by && L !== victim ? `вождь ${L.name}` : L === by ? `${L.name}, сам себе судья,` : 'старейшины';
  const many = judge === 'старейшины', bids = many ? 'велят' : 'велит', leaves = many ? 'оставляют' : 'оставляет';
  const P = dealXY(S, d), wits = (d.mir || []).map(id => S._a.get(id)).filter(Boolean);
  let text, why;
  if (outcome === 'restore') {
    const fine = Math.min(3, Math.max(0, by.wealth));
    by.wealth -= fine; victim.wealth += fine; by.rep = clamp((by.rep || 0) - 0.1, -1, 1); by.dealsBroken = (by.dealsBroken || 0) + 1;
    text = `Суд о ряде в «${g.name}»: ${judge} ${custom ? 'по обычаю ' : ''}${bids} ${nameCase(by, 'dative')} исполнить ряд с ${nameCase(victim, 'instrumental')}`;
    why = sent([wits.length ? `${witW(S)} ${wits.map(w => w.name).join(' и ')} подтверждают, о чём рядились` : `${victim.name} ${fem(victim, 'доказал', 'доказала')} своё и без ${witW(S, 1)}`, fine >= 0.5 ? `${by.name} платит ${fmtM(fine)} продажи` : '', custom ? 'так здесь решают давно' : 'слово старше серебра, да уговор крепче на миру']);
  } else {
    text = `Суд о ряде в «${g.name}»: ${judge} ${custom ? 'по обычаю ' : ''}${leaves} правду за ${nameCase(by, 'instrumental')}`;
    why = sent([wits.length ? `${witW(S)} говорят надвое` : `${witW(S, 1)} не было: слово против слова`, own ? `судит ${L.sex === 'f' ? 'своя' : 'свой'} же` : '', by.status > victim.status ? `${by.name} сильнее и богаче` : '', `${victim.name} уходит ни с чем и затаивает обиду`]);
  }
  const ev = log(S, 'case', text, P.x, P.y, g.hue, { why, who: [victim.id, by.id, L && L.id, ...wits.map(w => w.id)].filter((x, i, A) => x && A.indexOf(x) === i), gs: [g.id], deal: d.id, causes: [d.breach.ev] });
  d.breach.suit = outcome; d.breach.suitEv = ev.id;
  ruling(S, g, 'ryad', outcome, ev.id);
  bio(S, victim, 'dispute', outcome === 'restore' ? `Судится с ${nameCase(by, 'instrumental')} о ряде и выигрывает` : `Судится с ${nameCase(by, 'instrumental')} о ряде и проигрывает`, ev.id);
  bio(S, by, 'dispute', outcome === 'restore' ? `Проигрывает суд о ряде ${nameCase(victim, 'dative')}` : `Выигрывает суд о ряде у ${nameCase(victim, 'genitive')}`, ev.id);
  S.stats['ryadSuit_' + outcome] = (S.stats['ryadSuit_' + outcome] || 0) + 1;
  if (outcome === 'restore') { if (L && !own) bump(victim, L, 0.1); restoreDeal(S, d, g, by, victim, ev.id); return; }
  victim.res = clamp((victim.res || 0) + 0.2, 0, 1);
  bond(S, victim, by, 'rival', `${fem(by, 'отсудил', 'отсудила')} неправдой`, 0.5, false, ev.id);
  if (L && L !== by) bump(victim, L, -0.15);
  ryadEnd(S, d, 'broken', 'by', 'суд оставил как есть');
}
// by the judge: the deal is kept as it was made
function restoreDeal(S, d, g, by, victim, ev) {
  const how = d.breach.how;
  for (const id of d.rights || []) { const r = rightById(S, id); if (r && r.broken) r.restored = S.tick; }
  if (d.kind === 'pledge') { const H = victim, L = by; if (H.wealth >= d.price) { redeem(S, d, g, H, L); return; } d.breach.done = S.tick; return; }
  if (how === 'evict' && d.kind === 'share') { const f = fieldOf(S, d); if (f && !f.pledge && !f.share) f.share = d.id; }
  else if (how === 'evict' && d.kind === 'lodge') { for (const m of lodgersOf(S, g, S._a.get(d.from))) { m.house = d.house; m.lodger = true; } }
  else if (how === 'close') { const B = S._g.get(d.from); if (B) { B.shoreAt = g.id; B.shoreDeal = d.id; } }
  else if (how === 'withhold') {
    const due = d.kind === 'lodge' ? d.rent : d.due || 0;
    if (d.kind === 'shore') { const B = S._g.get(d.from); const pay = Math.min(due, Math.max(0, B.treasury)); B.treasury -= pay; g.treasury += pay; d.paid = Math.round(((d.paid || 0) + pay) * 10) / 10; }
    else { const pay = Math.min(due, Math.max(0, by.wealth)); by.wealth -= pay; victim.wealth += pay; d.paid = Math.round(((d.paid || 0) + pay) * 10) / 10; }
    d.due = 0;
  }
  d.breach.done = S.tick;
  if (S.tick >= d.until) ryadEnd(S, d, 'kept', null, 'по суду ряд исполнен');
}
// the end of a ряд: rights end, the chronicle has the end with its causes
function ryadEnd(S, d, state, fault, why) {
  const g = S._g.get(d.g);
  d.state = state; d.end = S.tick; if (fault) d.fault = fault;
  if (d.kind === 'share') { const f = fieldOf(S, d); if (f && f.share === d.id) delete f.share; }
  if (d.kind === 'shore') { const B = S._g.get(d.from); if (B && B.shoreDeal === d.id) { delete B.shoreAt; delete B.shoreDeal; } }
  if (d.kind === 'pledge' && state !== 'kept' && state !== 'lost') {
    const obj = d.field != null ? fieldOf(S, d) : houseOfDeal(S, d);
    if (obj && obj.pledge === d.id) {
      delete obj.pledge;
      // a lender who would not give a yard back keeps it: the deal is broken his way
      const L = S._a.get(d.lender);
      if (d.field == null && state === 'broken' && d.breach && d.breach.how === 'keep' && L && L.group === d.g) { obj.owner = L.id; obj.oname = L.name; obj.spouseOf = null; }
    }
  }
  const a = ryadAsker(S, d), J = d.kind === 'pledge' ? S._a.get(d.lender) : ryadHolder(S, d), b = d.breach && S._a.get(d.breach.by);
  if (state === 'kept') { for (const x of [a, J]) if (x) x.dealsKept = (x.dealsKept || 0) + 1; }
  if (state === 'broken' && b) b.dealsBroken = (b.dealsBroken || 0) + (d.breach.suit === 'restore' ? 0 : 1);
  const P = dealXY(S, d), loud = d.cmd || state === 'broken';
  const B = d.kind === 'shore' && S._g.get(d.from);
  const text = state === 'kept' ? (d.kind === 'pledge' ? `${a ? a.name : 'Хозяин'} выкупает ${fieldWord(S, d)}${J ? ` у ${nameCase(J, 'genitive')}` : ''}`
      : d.kind === 'share' ? `Ряд исполу исполнен: ${a ? a.name : 'взявший'} отработал${a ? fem(a, '', 'а') : ''} поле${J ? ` ${nameCase(J, 'genitive')}` : ''}`
      : d.kind === 'shore' ? `Ряд о береге исполнен: «${g ? g.name : '?'}» и «${B ? B.name : '?'}»`
      : `Постой ${a ? nameCase(a, 'genitive') : ''}${J ? ` у ${nameCase(J, 'genitive')}` : ''} кончается миром`)
    : state === 'void' ? `Ряд (${RYAD_WORD[d.kind]}) кончается сам собой` : `Ряд (${RYAD_WORD[d.kind]}) расторгнут${b ? `: нарушил${fem(b, '', 'а')} ${b.name}` : ''}`;
  const ev = (loud ? log : note)(S, 'deal', text, P.x, P.y, g ? g.hue : 0, { why: sent([why]), who: [a && a.id, J && J.id].filter(Boolean), gs: g ? [g.id] : undefined, deal: d.id, causes: [d.ev, d.breach && (d.breach.suitEv || d.breach.respEv || d.breach.ev)].filter(Boolean) });
  d.endEv = ev.id;
  for (const id of d.rights || []) endRight(S, rightById(S, id), ev.id);
  if (d.cmd) for (const x of [a, J]) if (x) bio(S, x, 'ryad', state === 'kept' ? `Ряд исполнен (${RYAD_WORD[d.kind]})` : state === 'void' ? `Ряд кончается (${RYAD_WORD[d.kind]})` : `Ряд расторгнут (${RYAD_WORD[d.kind]})`, ev.id);
}

/* ---------- the field, the beach and the house use their deals ---------- */
// from the harvest: a field worked by its tenant; he keeps the owner's share and owes half of it after the harvest
function shareCrop(S, g, f, m, v) {
  const d = dealById(S, f.share);
  if (!d || d.state !== 'open' || d.from !== m.id) return false;
  m.wealth += v * 0.5; m.grainW = (m.grainW || 0) + v * 0.5; load(m, 'food', v * 0.5); grainIn(g, v * 0.5);
  d.due = (d.due || 0) + v * 0.25;
  return true;
}
// the tenant takes his field before anybody else (from assignFields)
const shareTenant = (S, f) => { if (!f.share) return null; const d = dealById(S, f.share); return d && d.state === 'open' ? d.from : null; };
// the beach a village puts out from: its own, or a neighbour's by a deal
function shoreLanding(S, g) {
  if (g.landing) return g.landing;
  const A = g.shoreAt && S._g.get(g.shoreAt);
  return A && !A.dead && A.landing ? A.landing : null;
}
// from the sea: a fifth of the catch is owed to the village whose beach it is
function shoreCatch(S, g, amount) {
  if (g.landing || !g.shoreDeal) return;
  const d = dealById(S, g.shoreDeal); if (d && d.state === 'open') d.due = (d.due || 0) + amount * SHORE_SHARE;
}
// from householdsMonth: a family with no house of its own and no kin to take it in: its deal's house, or it asks a
// stranger who has room; a host whose house has grown full turns his lodgers out before the term
function lodgeHouse(S, g, H, ms, live) {
  const open = (S.deals || []).find(d => d.kind === 'lodge' && d.from === H.id && d.state === 'open' && d.g === g.id);
  if (open) {
    const h = houseOfDeal(S, open), O = ryadHolder(S, open);
    if (open.breach && !open.breach.done) {} // turned out, the judge has not spoken yet
    else if (h && O && O.group === g.id) {
      const full = houseFolk(S, g, h).filter(m => !ms.includes(m)).length + ms.length > houseRoom(h);
      if (!open.breach && full && rnd(S) < 0.3 && breakChoice(S, O, H, open, 8)) ryadBreak(S, open, O, H, 'evict');
      if (open.state === 'open' && (!open.breach || open.breach.done)) return h.id;
    } else ryadEnd(S, open, 'void', null, 'дома больше нет');
  }
  if (H.askT && S.tick - H.askT < 180) return null; // refused not long ago: a lean-to till spring
  // strangers with room, the least crowded first
  const cands = live.filter(h => h.owner && S._a.has(h.owner) && S._a.get(h.owner).group === g.id && !ms.some(m => m.id === h.owner))
    .map(h => [h, houseFolk(S, g, h).length]).filter(([h, n]) => n + ms.length <= houseRoom(h)).sort((p, q) => p[1] - q[1] || p[0].id - q[0].id).slice(0, 3);
  const grown = ms.filter(m => m.age >= 16).length;
  for (const [h] of cands) {
    const O = S._a.get(h.owner);
    // the hero asks for a roof himself, at a house the host's own measure finds room in
    if (deciding(S, H)) { if (H.house !== h.id && houseFolk(S, g, h).length + lodgersOf(S, g, H).length > houseRoom(h)) continue; if (askLodge(S, H, O, h, Math.round(LODGE_RENT * Math.max(1, grown) * 10) / 10)) return null; }
    const d = ryadOffer(S, { kind: 'lodge', from: H.id, to: O.id, g: g.id, house: h.id, years: LODGE_YEARS, until: harvestAfter(S, LODGE_YEARS), rent: Math.round(LODGE_RENT * Math.max(1, grown) * 10) / 10 });
    S.dealQ.pop(); answerRyad(S, d);
    if (d.state === 'open') return h.id;
  }
  if (cands.length) H.askT = S.tick;
  return null;
}

/* ---------- the hero's commands: break a deal, say how he answers a wrong ---------- */
// SIM.breach(S, { deal, by }): a side of a deal breaks it at the next day boundary (or, for what is due after a harvest,
// at that harvest: a pledge kept from its buyer, a share or a fifth of the catch not given)
function breachCmd(S, o) {
  const d = dealById(S, o.deal), by = S._a.get(o.by);
  if (!d || !isRyad(d) || d.state !== 'open') return { ok: false, why: 'такого ряда нет или он не в силе' };
  if (!by || !dealParty(S, d, by.id) && !(d.kind === 'shore' && (by.id === (S._g.get(d.g) || {}).leader || by.id === (S._g.get(d.from) || {}).leader))) return { ok: false, why: 'он не сторона этого ряда' };
  if (d.breach) return { ok: false, why: 'ряд уже нарушен' };
  (S.dealQ || (S.dealQ = [])).push(['breach', d.id, by.id]);
  return { ok: true };
}
// SIM.grieve(S, { deal, how: 'sue' | 'feud' | 'bear' }): how the hero will answer if this deal is broken against him;
// without deal, for every deal (S.hero.onWrong); how: null goes back to the rule. A hero who has said nothing answers
// by the same rule as anybody, so a hero who only looks does not change the world.
function grieveCmd(S, o) {
  if (o.how != null && !['sue', 'feud', 'bear'].includes(o.how)) return { ok: false, why: 'ответить можно судом, самому или стерпеть' };
  if (!S.hero) return { ok: false, why: 'героя нет' };
  if (o.deal == null) { if (o.how) S.hero.onWrong = o.how; else delete S.hero.onWrong; return { ok: true }; }
  const d = dealById(S, o.deal);
  if (!d || !isRyad(d) || (d.state !== 'open' && d.state !== 'offer') || !dealParty(S, d, S.hero.id)) return { ok: false, why: 'такого ряда у героя нет' };
  if (o.how) d.griefHow = o.how; else delete d.griefHow;
  return { ok: true };
}
function heroBreach(S, d, by) {
  const g = S._g.get(d.g), A = ryadAsker(S, d), J = ryadHolder(S, d);
  const holderSide = J && J.id === by.id;
  if (d.kind === 'pledge') { if (holderSide) d.heroKeep = true; else return; }
  else if (d.kind === 'share') { if (holderSide) ryadBreak(S, d, by, A, 'evict'); else d.heroWithhold = true; }
  else if (d.kind === 'shore') { if (holderSide) ryadBreak(S, d, by, A, 'close'); else d.heroWithhold = true; }
  else if (d.kind === 'lodge') { if (holderSide) ryadBreak(S, d, by, A, 'evict'); else d.heroWithhold = true; }
}
// the day boundary: offers answered, the hero's breaches done, his griefs answered or left to the rule
function ryadMorning(S, q) {
  const d = dealById(S, q[1]); if (!d) return true;
  if (q[0] === 'offer') { if (d.state === 'offer') { if (isRyad(d)) answerRyad(S, d); else answerDeal(S, d); } return true; }
  if (q[0] === 'breach') { const by = S._a.get(q[2]); if (by && d.state === 'open' && !d.breach) heroBreach(S, d, by); return true; }
  return true;
}

/* ---------- the world forgets what it no longer needs ---------- */
// once a year: a finished deal long past is dropped (the hero keeps what concerns him in his own memory, KM1.3)
function ryadYear(S) {
  if (!S.deals) return;
  // a refusal or a deal that came to nothing is forgotten in two years, a kept or broken one in thirty
  const keep = d => d.state === 'offer' || d.state === 'open' || d.state === 'paying' || !isRyad(d) || d.cmd ||
    S.tick - (d.end || d.answered || d.t) < (d.state === 'refused' || d.state === 'void' ? 720 : RYAD_KEEP);
  const before = S.deals.length;
  S.deals = S.deals.filter(keep);
  if (S.deals.length !== before) { S._dIx = null; const ids = new Set(S.deals.flatMap(d => d.rights || [])); if (S.rights) S.rights = S.rights.filter(r => !r.deal || r.end === undefined || ids.has(r.id) || !isRyadRight(r)); }
}
const isRyadRight = r => r.what === 'redeem' || r.what === 'hold' || r.what === 'share' || r.what === 'shore' || r.what === 'lodge';
// a deal by its id, through an index built on demand (S.deals can hold hundreds)
function dealIndex(S) {
  if (!S._dIx || S._dIxN !== (S.deals || []).length) { S._dIx = new Map((S.deals || []).map(d => [d.id, d])); S._dIxN = (S.deals || []).length; }
  return S._dIx;
}

/* ---------- for the page and the tools ---------- */
function ryadView(S, d) {
  const g = S._g.get(d.g), A = ryadAsker(S, d), J = ryadHolder(S, d), B = d.kind === 'shore' ? S._g.get(d.from) : null;
  const v = { ...d, word: RYAD_WORD[d.kind], what: ryadWhat(S, d), reasons: d.reasons || [], gName: g ? g.name : null,
    askerName: A ? A.name : null, holderName: J ? J.name : null, witnesses: (d.mir || []).map(id => { const w = S._a.get(id); return w ? w.name : null; }).filter(Boolean) };
  if (B) v.fromName = B.name;
  if (d.breach) { const by = S._a.get(d.breach.by), vi = S._a.get(d.breach.victim); v.breach = { ...d.breach, byName: by ? by.name : null, victimName: vi ? vi.name : null }; }
  return v;
}
// all deals of a person or a village, newest first: { id } or { group }
function dealsOf(S, who, all) {
  const gid = who && typeof who === 'object' ? who.group : null;
  return (S.deals || []).filter(d => (all || d.state === 'offer' || d.state === 'open' || d.state === 'paying') &&
    (gid != null ? d.g === gid || d.from === gid || d.to === gid : dealParty(S, d, who))).sort((x, y) => y.t - x.t).map(d => dealView(S, d.id));
}
