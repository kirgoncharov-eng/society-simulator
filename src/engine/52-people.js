/* ---------- people: kin, families, children, plague, culture ---------- */
function kin(a, b) {
  if (!a || !b || a === b) return false;
  return a.spouse === b.id || a.mother === b.id || a.father === b.id || b.mother === a.id || b.father === a.id || (!!a.mother && a.mother === b.mother) || (!!a.father && a.father === b.father);
}
function popOf(S) { return S.agents.length + (S.kids ? S.kids.length : 0); }
function kidsOf(S, a) { let n = 0; for (const k of S.kids || []) if (k.mo === a.id || k.fa === a.id) n++; return n; }
function cdist(A, B) {
  return (A.faith && B.faith && A.faith !== B.faith ? 0.3 : 0) + ((A.gov || 'chief') !== (B.gov || 'chief') ? 0.2 : 0) + ((A.land || 'common') !== (B.land || 'common') ? 0.15 : 0) + (!!A.coin !== !!B.coin ? 0.1 : 0) + Math.abs(A.norm - B.norm) * 0.5;
}
function families(S) {
  S.kids = S.kids || [];
  const pop = popOf(S), crowd = pop > 650 ? 0.25 : pop > 520 ? 0.6 : 1;
  // marriages
  // a widow or widower keeps a year of mourning before marrying again (Ч4)
  const singles = S.agents.filter(a => !a.spouse && !a.vow && !(a.wooed > S.tick) && !a.captive && a.age >= WED_FROM && a.age < 52 && S.tick - (a.widowT || -1e9) >= 360);
  const men = singles.filter(a => a.sex === 'm');
  for (const f of singles) {
    if (f.sex !== 'f' || f.spouse || rnd(S) > 0.14 || !men.length) continue;
    let best = null, bv = -9;
    for (let t = 0; t < 10; t++) {
      const m = men[Math.floor(rnd(S) * men.length)];
      if (m.spouse || Math.abs(m.age - f.age) > 14 || kin(m, f)) continue;
      const d = Math.hypot(m.x - f.x, m.y - f.y), gm = S._g.get(m.group), gf = S._g.get(f.group);
      if (m.group !== f.group && d > 320) continue;
      const v = matchScore(S, f, m, d, gm, gf);
      if (v > bv) { bv = v; best = m; }
    }
    if (!best || bv < -0.4) continue;
    const gf0 = S._g.get(f.group), gm0 = S._g.get(best.group), hh = gf0 && gm0 && gf0 !== gm0 ? (S.hostility[key(gf0.id, gm0.id)] || 0) : 0;
    if (hh > 0.55) { if (f.trust[best.id] !== undefined && (f.trust[best.id] || 0) > -0.1 && f.age < 32 && best.age < 36 && f.role !== 'leader' && best.role !== 'leader' && rnd(S) < 0.35 && !(S.hero && willElope(S, f, best))) elope(S, f, best); continue; }
    if (askWed(S, f, best)) continue; // the hero chooses for himself (58-choice.js)
    marry(S, f, best);
  }
  courtMonth(S, singles, men); // КМ4: a man seeks a wife too; the woman and her kin answer by the same reckoning
  // births
  for (const a of S.agents) {
    if (a.sex !== 'f' || !a.spouse || a.age < WED_AGE || a.age > 42) continue;
    if (a.preg || S.tick - (a.lastBirth || -1e9) < 450 - PREGNANCY) continue;
    const h = S._a.get(a.spouse); if (!h) { a.spouse = null; continue; }
    const g = S._g.get(a.group), store = g ? g.treasury / Math.max(1, g.members.length) : 1;
    const fert = clamp((a.wealth + h.wealth * 0.5 + store) / 8, 0.04, 1.6) * (a.wealth < 0.5 && store < 1 ? 0.25 : 1) * (g && g.home ? 1 : 0.55) * crowd * (g && g.sick ? 0.4 : 1);
    // conception: the child is born nine months later, on its own day (births() in 56-event-time.js)
    if (rnd(S) < 0.034 * fert) a.preg = { t: S.tick, due: S.tick + PREGNANCY + Math.floor(rnd(S) * 21) - 10, fa: h.id, lin: linOf(S, h), sex: rnd(S) < 0.5 ? 'f' : 'm' };
  }
  // children: cost, mortality, growing up
  const keep = [];
  for (const k of S.kids) {
    const mo = S._a.get(k.mo), fa = S._a.get(k.fa);
    let carer = mo || fa;
    // КМ4: an orphan is taken in — by the guardian his parents named, a grown brother or sister, a grandparent, an aunt or
    // an uncle (the old check ran on a day families() never sees, so orphans were never taken in)
    if (!carer) { const gd = guardianFor(S, k); if (gd) { if (k.mo0 === undefined) { k.mo0 = k.mo; k.fa0 = k.fa; } k.mo = gd.id; k.fa = gd.spouse || null; carer = gd; wardNote(S, k, gd); } }
    if (carer) { k.g = carer.group; k.x = carer.x; k.y = carer.y; }
    const g = S._g.get(k.g);
    let hungry = false;
    const feeder = carer && carer.feedKids ? carer : fa && fa.feedKids && fa.group === k.g ? fa : null; // the father's word counts while the mother lives, too (разбор 9: his order did nothing)
    if (g && g.thin) hungry = false; // 58-hungry: here the children eat by the village's bowl, and it is counted there
    else if (feeder && feeder.wealth > 0.5) feeder.wealth -= 0.33; // КМ4: fed from the parent's own store first
    else if (g && g.home && g.treasury > g.members.length * 1.5) g.treasury -= 0.33;
    else if (carer && carer.wealth > 0.5) carer.wealth -= 0.33;
    else if (g && g.treasury > 1) g.treasury -= 0.33;
    else hungry = true;
    const age = (S.tick - k.t) / 360;
    let pd = (age < 1 ? 0.013 : age < 5 ? 0.0035 : 0.0006) * (1 + 1.2 * ((g && g.dirty) || 0)) + (g && g.thirst ? 0.03 : 0) + (hungry ? (age < 5 ? 0.012 : 0.005) : 0) + (!carer ? 0.006 : 0) + (g && g.sick ? 0.04 : 0) + (g && g.home ? 0 : 0.0015);
    // шаг 3 к «можно играть»: a child of the deciding hero falls ill first, and the hero answers (58-sickkid)
    const r = rnd(S);
    if (S.hero && (k.ill || kidOfHero(S, k)) ? kidRoll(S, k, g, carer, hungry, r, pd) : r < pd) { kidDeath(S, k, mo, fa, age, g, hungry); continue; }
    if (age >= 15) { growUp(S, k, mo, fa, g); continue; }
    keep.push(k);
  }
  S.kids = keep;
}
// who of a couple from two villages goes to the other's: the wife, unless she leads; or the husband, if she has a house of
// her own in her village and he none in his (m97, разбор 5: a woman who had raised her own house went to lodge for two
// years in her husband's village, where he had none — the house she left stood empty)
const ownHouseIn = (g, a) => !!g && g.houses.some(h => h.owner === a.id && !h.ruined);
function wedMover(S, f, m) {
  const gf = S._g.get(f.group), gm = S._g.get(m.group);
  if (!gf || !gm || gf === gm) return null;
  const toHer = m.role !== 'leader' && ownHouseIn(gf, f) && !ownHouseIn(gm, m);
  return f.role !== 'leader' && !toHer ? f : m.role !== 'leader' ? m : null;
}
// m98: a wedding, children and every scene of love are between grown people only: eighteen and up. The village marries
// its young a year later than that, so there are grown ones not yet wed: the hero has whom to court, and the tales of
// two who may not marry have whom to be about
const WED_AGE = 18, WED_FROM = 19;
const grownPair = (a, b) => !!a && !!b && a.age >= WED_AGE && b.age >= WED_AGE;
function marry(S, f, m) {
  f.spouse = m.id; m.spouse = f.id; bump(f, m, 0.5); bump(m, f, 0.5);
  // the wedding is an event: the couple's house, the spurned suitor's grudge and an alliance of villages point to it
  const wev = note(S, 'marriage', `Свадьба: ${f.name} и ${m.name}`, f.x, f.y, (S._g.get(m.group) || {}).hue || 0, { who: [f.id, m.id], gs: [f.group, m.group].filter(Boolean) }).id; f.marryEv = m.marryEv = cite(S, wev);
  weddingFeast(S, f, m, wev);
  matchWedding(S, f, m, wev);
  marriagePayment(S, f, m, wev); // Б2: a bride price or a dowry, by the custom
  meetWedding(S, f, m); // Б5
  bio(S, f, 'marry', `Выходит замуж за ${nameCase(m, 'accusative')}${m.group && m.group !== f.group ? ` из «${groupName(S, m.group)}»` : ''}`, wev); bio(S, m, 'marry', `Женится на ${nameCase(f, 'accusative')}${f.group && f.group !== m.group ? ` из «${groupName(S, f.group)}»` : ''}`, wev);
  S.stats.marriages = (S.stats.marriages || 0) + 1;
  // the one who hoped for her: a spurned suitor turns rival to the groom
  let sp = null, sv = 0.35;
  for (const o of S.agents) if (o !== m && o.sex === 'm' && !o.spouse && o.age >= WED_AGE && o.group === f.group && (o.trust[f.id] || 0) > sv && !kin(o, f)) { sv = o.trust[f.id]; sp = o; }
  if (sp) { bond(S, sp, f, 'love', `любит без ответа: ${f.name} выходит за другого`, 0.5, false, wev); bond(S, sp, m, 'rival', `${fem(m, 'женился', 'вышла')} на ${nameCase(f, 'accusative')}`, 0.6, false, wev); }
  const gf = S._g.get(f.group), gm = S._g.get(m.group);
  if (gf === gm) return;
  // wife moves to husband's side, unless she leads — or (m97, разбор 5) unless she has a house of her own and he none
  if (wedMover(S, f, m) === f) join(S, f, gm, m.id);
  else if (gf && m.role !== 'leader') join(S, m, gf, f.id);
  if (!gf || !gm || gf.dead || gm.dead) return;
  const LF = S._a.get(gf.leader), LM = S._a.get(gm.leader);
  const royal = x => x && (x.role === 'leader' || (LF && (x.mother === LF.id || x.father === LF.id)) || (LM && (x.mother === LM.id || x.father === LM.id)));
  const k = key(gf.id, gm.id);
  S.hostility[k] = (S.hostility[k] || 0) * (royal(f) || royal(m) ? 0.4 : 0.85);
  if (LF && LM) { bump(LF, LM, royal(f) || royal(m) ? 0.3 : 0.05); bump(LM, LF, royal(f) || royal(m) ? 0.3 : 0.05); }
  S.kinTies = S.kinTies || {}; S.kinTies[k] = (S.kinTies[k] || 0) + 1;
  { const pa = gf, pb = gm; if (pa && pb && pa.people && pb.people) S.stats[pa.people === pb.people ? 'marPeopleSame' : 'marPeopleDiff'] = (S.stats[pa.people === pb.people ? 'marPeopleSame' : 'marPeopleDiff'] || 0) + 1; }
  if ((royal(f) || royal(m)) && gf.home && gm.home && (S.marLog || {})[k] === undefined || ((royal(f) || royal(m)) && S.tick - ((S.marLog || {})[k] || 0) > 360 * 6)) {
    S.marLog = S.marLog || {}; S.marLog[k] = S.tick;
    const al = allied(S, gf.id, gm.id);
    if (!al && (S.hostility[k] || 0) < 0.5) S.alliances.push({ a: gf.id, b: gm.id, since: S.tick, kin: true });
    const firstM = !S.firstMarriage; S.firstMarriage = true;
    log(S, 'marriage', `${firstM ? 'Первый в мире брачный союз' : 'Брачный союз'}: ${f.name} из «${gf.name}» выходит за ${nameCase(m, 'accusative')} из «${gm.name}»`, (gf.cx + gm.cx) / 2, (gf.cy + gm.cy) / 2, gm.hue, { why: sent([`${royal(f) && f.role !== 'leader' && (f.mother === (LF && LF.id) || f.father === (LF && LF.id)) ? `${f.name} — дочь вождя ${nameCase(LF, 'genitive')}` : royal(m) && m.role !== 'leader' ? `${m.name} — сын вождя ${LM ? nameCase(LM, 'genitive') : ''}` : 'жених или невеста из правящей семьи'}`, 'родство между правящими домами гасит вражду: вожди теперь доверяют друг другу больше', al ? 'союз деревень скреплён кровью' : 'деревни заключают союз', `всего браков между ними: ${S.kinTies[k]}`]), who: [f.id, m.id], gs: [gf.id, gm.id], first: firstM, causes: [wev] });
  }
}
function growUp(S, k, mo, fa, g) {
  const p = mo || fa;
  const a = spawn(S, 'child', { parent: p, mother: mo, father: fa, lin: k.lin, g, x: k.x, y: k.y });
  a.sex = k.sex; a.bornT = k.t; setHome0(S, a, g);
  if (k.riverFishSkill) {
    a.riverFishSkill = k.riverFishSkill;
    a.riverFishSeen = [{ id: k.riverFishHome, yield: 0.36 }];
  }
  // В1: the faith of the parents (the mother's, if they differ) and a devotion near theirs
  { const pf = (mo && mo.faith) || (fa && fa.faith); if (pf) { a.faith = pf; a.piety = clamp(((mo && mo.piety) || 0.5) * 0.5 + ((fa && fa.piety) || 0.5) * 0.5 + gauss(S) * 0.15, 0, 1); } }
  // К1: named after someone the village remembers
  const nm = memoryName(S, a, g); if (nm) { a.name = nm.name; a.namedFor = nm.hero; S.stats.namedFor = (S.stats.namedFor || 0) + 1; }
  if (S.hero) kidGrownName(S, k, a); // 58-kidname: the hero's child keeps the name he was given
  if (k.mo0 !== undefined) { a.mother = k.mo0 || null; a.father = k.fa0 || null; a.raisedBy = p && p.id; } // КМ4: the true parents, not the guardian
  { const tm = k.mo0 !== undefined ? k.mo0 : k.mo, tf = k.fa0 !== undefined ? k.fa0 : k.fa; if ((tm && a.mother !== tm) || (tf && a.father !== tf)) a.parents = [tm || null, tf || null]; } // КМ4: a parent who died before he grew up
  if (k.heir) heirGrown(S, k, a); // КМ4: the hero's minor heir has grown up
  const par = (k.mo0 !== undefined ? [S._a.get(k.mo0), S._a.get(k.fa0)] : [S._a.get(k.mo), S._a.get(k.fa)]).filter(Boolean);
  a.bio = [[k.t, 'born', `Рождается${g ? ` в «${g.name}»` : ' в пути'}${mo || fa ? `, ${a.sex === 'f' ? 'дочь' : 'сын'} ${[mo, fa].filter(Boolean).map(x => nameCase(x, 'genitive')).join(' и ')}` : ''}`]]; a.drama = 1;
  if (S.hero) { kidGrownWhy(S, k, a); heroLifeGrown(S, a); }
  if (k.tale) cradleGrown(S, k, a); // Ш8: a foundling grows up under the name he was given (58-tales-cradle)
  if (nm && a.name === nm.name && !k.name) bio(S, a, 'named', `${fem(a, 'Назван', 'Названа')} ${nm.why}`, nm.ev);
  if (!mo && !fa) bio(S, a, 'orphan', 'Растёт сиротой: родителей уже нет в живых');
  if (k.plagueOrphan) bio(S, a, 'orphan', 'Родители умерли в мор');
  for (const o of S.agents) if (o !== a && ((a.mother && o.mother === a.mother) || (a.father && o.father === a.father))) { a.trust[o.id] = 0.4; o.trust[a.id] = 0.4; }
  inheritBonds(S, a, par);
  childhoodFriend(S, a);
}
function plagueMonth(S) {
  const sick = S.groups.filter(g => g.sick > 0);
  if (!sick.length) return;
  for (const g of sick) {
    let dead = 0;
    for (const id of g.members.slice()) { const m = S._a.get(id); if (!m) continue; if (rnd(S) < 0.04 * (m.age > 50 ? 1.8 : 1) * (m.energy < 0.4 ? 1.4 : 1)) { if (S.hero && brinkSick(S, m, 'plague')) continue; removeAgent(S, m, 'plague'); dead++; } } // 58-danger
    for (const n of S.agents) if (!n.group && Math.hypot(n.x - g.cx, n.y - g.cy) < 160 && rnd(S) < 0.03) { if (S.hero && brinkSick(S, n, 'plague')) continue; removeAgent(S, n, 'plague'); dead++; }
    g.plDead = (g.plDead || 0) + dead; S.plague.dead += dead;
    g.sick--;
    if (g.dead) continue;
    for (const o of S.groups) {
      if (o === g || o.sick > 0 || !o.home || !g.home || (o.immune || 0) > S.tick) continue;
      const d = Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y), link = S.routes[key(o.id, g.id)] || (g.state && g.state === o.state) || allied(S, g.id, o.id);
      if ((d < 260 || link) && rnd(S) < (link ? 0.3 : 0.18) * (d < 260 ? 1 : 0.7)) { o.sick = 3 + Math.floor(rnd(S) * 4); o.plStart = S.tick; o.plPop = o.members.length; o.plDead = 0; S.plague.hit.push(o.id); }
    }
    if (g.sick <= 0) {
      g.immune = S.tick + 360 * 18; g.scarce = S.tick + 360 * 8;
      const share = g.plDead / Math.max(1, g.plPop);
      if (share >= 0.12 && g.members.length) {
        for (const id of g.members) bio(S, S._a.get(id), 'plague', `Переживает мор: в «${g.name}» умерли ${g.plDead} из ${g.plPop}`);
        for (const id of g.members) { const m = S._a.get(id); if (m && m.debt) { m.debt *= 0.4; if (m.bond && m.debt < 8) m.bond = false; } }
        const pev = log(S, 'plagueEnd', `Мор отступает от «${g.name}»: умерли ${g.plDead} из ${g.plPop}`, g.home.x, g.home.y, g.hue, { why: sent([`выжившим не хватает рук: поля стоят, а каждый работник теперь на счету`, 'простые люди требуют больших долей, и вождю приходится уступать', g.members.some(id => (S._a.get(id) || {}).debt) ? 'долги полегчали: многих кредиторов не стало' : '']), gs: [g.id] });
        memPlague(S, g, g.plDead, pev);
      }
    }
  }
  if (!S.groups.some(g => g.sick > 0)) {
    const p = S.plague;
    if (p.dead >= 6) log(S, 'plague', `Мор закончился: за ${yrs(Math.max(1, Math.round((S.tick - p.t) / 360)))} он прошёл через ${p.hit.length} ${pl(p.hit.length, 'деревню', 'деревни', 'деревень')} и унёс ${p.dead} ${pl(p.dead, 'жизнь', 'жизни', 'жизней')}`, undefined, undefined, 0, { why: 'Зараза шла по торговым дорогам и от деревни к соседке. Где умерли многие, выжившие стали дороже: доля вождя падает, долги прощаются.' });
    S.plague = null;
  }
}
function plagueYear(S) {
  if (S.plague) return;
  const pop = popOf(S), nr = Object.keys(S.routes).length;
  const p = 0.008 + 0.035 * clamp((pop - 160) / 320, 0, 1) + 0.01 * Math.min(1, nr / 10);
  if (rnd(S) > p) return;
  const vs = S.groups.filter(g => g.home && g.members.length >= 6 && (g.immune || 0) < S.tick);
  if (!vs.length) return;
  let tot = 0; const w = vs.map(g => { const v = (g.members.length + (g.trades || 0) * 0.2) * (1 + 2 * (g.dirty || 0)); tot += v; return v; });
  let r = rnd(S) * tot, g = vs[0]; for (let i = 0; i < vs.length; i++) { r -= w[i]; if (r <= 0) { g = vs[i]; break; } }
  g.sick = 4 + Math.floor(rnd(S) * 4); g.plStart = S.tick; g.plPop = g.members.length; g.plDead = 0;
  S.plague = { t: S.tick, dead: 0, hit: [g.id], from: g.id };
  S.stats.plagues = (S.stats.plagues || 0) + 1;
  log(S, 'plague', `Мор в «${g.name}»`, g.home.x, g.home.y, 0, { why: sent([`в мире ${pop} ${pl(pop, 'человек', 'человека', 'человек')}: чем теснее живут, тем легче заразе`, nr ? `${nr} ${pl(nr, 'торговая дорога', 'торговые дороги', 'торговых дорог')} разнесут её дальше` : '', `«${g.name}» — ${g.members.length} ${pl(g.members.length, 'человек', 'человека', 'человек')}${g.trades ? ` и ${g.trades} ${pl(g.trades, 'сделка', 'сделки', 'сделок')}` : ''}`]), gs: [g.id] });
}
function roomYear(S) {
  if (!S.own) return;
  for (const g of S.groups) {
    if (!g.home) continue;
    const hx = Math.floor(g.home.x / CS), hy = Math.floor(g.home.y / CS); let free = 0;
    for (let dy = -15; dy <= 15; dy++) for (let dx = -15; dx <= 15; dx++) {
      const x = hx + dx, y = hy + dy; if (x < 0 || y < 0 || x >= N || y >= N || dx * dx + dy * dy > 225) continue;
      const c = y * N + x; if (S.ter[c] === 'w' || S.ter[c] === 'h' || S.ter[c] === 's' || S.own[c] || S.occ[c]) continue; free++;
    }
    g.room = clamp((free - 40) / 160, 0, 1);
    let ps = 0, pn = 0; for (const o of S.groups) if (o !== g && o.home && Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y) < 400) { ps += o.pay * o.members.length; pn += o.members.length; }
    g.nbPay = pn ? ps / pn : g.pay;
  }
}
function imNote(S, g) {
  if (!g.imFrom) return;
  const e = S.events[0];
  if (e) { e.text += ` по примеру «${g.imFrom}»`; e.why = (e.why || '') + ` Это подражание, а не изобретение: «${g.imFrom}» рядом, многолюднее или богаче, и в «${g.name}» хотят жить так же.`; }
  g.imFrom = null;
}
function imitP(S, g, has, linkOnly) {
  if (!g.home) return { p: 0, from: null };
  let p = 0, from = null, fv = 0, cn = 0, cy = 0;
  for (const o of S.groups) {
    if (o === g || !o.home || o.dead) continue;
    const d = Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y), link = S.routes[key(o.id, g.id)] || allied(S, o.id, g.id) || g.lord === o.id || (S.kinTies || {})[key(o.id, g.id)];
    if ((d > 380 || linkOnly) && !link) continue;
    cn++;
    if (!has(o)) continue;
    cy++;
    const pr = Math.sqrt(Math.max(0.2, o.members.length / Math.max(1, g.members.length))) * Math.sqrt(Math.max(0.2, (o.pay + 0.5) / (g.pay + 0.5)));
    const v = Math.min(1.6, pr) * (link ? 1.5 : 0.7);
    p += v; if (v > fv) { fv = v; from = o; }
  }
  const conform = cn ? cy / cn : 0;
  return { p: 0.012 * p * (0.6 + conform), from };
}

