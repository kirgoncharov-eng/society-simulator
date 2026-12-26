/* ---------- faith of each person, and the character of a faith (В1, see docs/FAITH.md) ---------- */
// Every person holds a faith (a.faith) and a devotion (a.piety, 0..1). A village's faith is its adults' majority. A faith
// has a character: zeal (warm, zealous, fanatic — Iannaccone 1994, Sosis 2000: the stricter, the more committed), its
// stance to unbelievers (open, reserved, hostile) and its mode (Whitehouse 2004: rare intense rites or doctrine and routine).
// Zeal decides the priest's weight: a warm faith's priest blesses, a zealous one's may condemn a ruler, a fanatic one's
// all but rules. A strict faith keeps its people (they leave less) and presses on unbelievers; a hostile and fanatic one
// may drive them out. Offerings are food and goats.
const FAITH_CHAR = {
  zeal: { name: 'Рвение', opts: ['warm', 'zealous', 'fanatic'], words: { warm: 'тёплая', zealous: 'ревностная', fanatic: 'фанатичная' } },
  stance: { name: 'К иноверцам', opts: ['open', 'reserved', 'hostile'], words: { open: 'открыта к иноверцам', reserved: 'сдержанна с иноверцами', hostile: 'враждебна к иноверцам' } },
  mode: { name: 'Уклад', opts: ['rites', 'doctrine'], words: { rites: 'держится на редких сильных обрядах', doctrine: 'держится на учении и частых обрядах' } }
};
const ZEAL_N = { warm: 0, zealous: 1, fanatic: 2 };
const faithOf = (S, id) => id && S.faiths && S.faiths[id];
// a faith's name in the case a sentence needs: the first word («вера», «культ») is declined, the rest stays as it is
const FAITH_HEAD = { 'вера': { gen: 'веры', dat: 'вере', acc: 'веру', ins: 'верой', pre: 'вере' }, 'культ': { gen: 'культа', dat: 'культу', acc: 'культ', ins: 'культом', pre: 'культе' } };
function faithCase(f, c) { const n = (f && f.name) || ''; const i = n.indexOf(' '), head = i < 0 ? n : n.slice(0, i), forms = FAITH_HEAD[head.toLowerCase()]; return forms && forms[c] ? forms[c] + (i < 0 ? '' : n.slice(i)) : n; }
// the character of a newborn faith: hardship and a hard leader make it fervent; a people proud of honour and a lost war make
// it hostile to strangers; a small village keeps rare strong rites, a big one teaches
function faithCharacter(S, g, L) {
  const h = (g.id || 1) * 53 + S.tick;
  const hard = (g.trauma || 0) + (g.warsLost || 0) + (g.famY !== undefined ? 1 : 0);
  const z = hash01(h + 1) + 0.15 * Math.min(2, hard) + (L ? 0.15 * (L.ambition - L.coop) : 0);
  const s = hash01(h + 2) + ((g.cult && g.cult.pride === 'honor') ? 0.15 : (g.cult && g.cult.pride === 'peace') ? -0.15 : 0) + 0.1 * Math.min(2, g.warsLost || 0) - (L ? 0.15 * (L.coop - 0.5) : 0);
  return { zeal: z > 0.75 ? 'fanatic' : z > 0.4 ? 'zealous' : 'warm', stance: s > 0.72 ? 'hostile' : s > 0.35 ? 'reserved' : 'open', mode: g.members.length < 15 ? 'rites' : 'doctrine' };
}
function giveCharacter(S, f, g) { if (f && !f.zeal) Object.assign(f, faithCharacter(S, g, g && S._a.get(g.leader))); return f; }
// a person takes a faith; how: 'born', 'village', 'marriage', 'pressure', 'homeland'
function joinFaith(S, a, fid, how, ev) {
  if (!a || a.faith === fid) return;
  const had = a.faith; a.faith = fid;
  if (a.piety === undefined) a.piety = 0.3 + hash01(a.id * 7) * 0.5;
  if (had && fid) { const f = faithOf(S, fid); bio(S, a, 'faith', `Принимает ${f ? faithCase(f, 'acc') : 'новую веру'}${how === 'pressure' ? ': в деревне иноверцу живётся тяжело' : how === 'village' ? ' вместе со своей деревней' : ''}`, ev); a.piety = Math.max(0.2, a.piety * 0.7); }
}
// a whole village turns to a faith: most follow, the devout of the old faith may stay as they are
function villageConvert(S, g, fid, ev) {
  for (const id of g.members) { const a = S._a.get(id); if (!a) continue; if (S.hero && willFaith(S, g, a, fid, ev)) continue; if (!a.faith || hash01(a.id * 13 + S.tick) > 0.3 + 0.6 * (a.piety || 0)) joinFaith(S, a, fid, 'village', ev); }
  g.faith = fid;
}
// the yearly round of faith in a village: newcomers without faith take the village's; unbelievers are pressed, by the zeal
// of the faith, to convert; a fanatic and hostile faith drives the devout ones out; the majority decides the village's faith
function faithYear(S) {
  for (const g of S.groups) {
    if (g.dead || !g.home) continue;
    const mem = g.members.map(id => S._a.get(id)).filter(Boolean), adults = mem.filter(a => a.age >= 16);
    const count = {}; for (const a of adults) if (a.faith) count[a.faith] = (count[a.faith] || 0) + 1;
    const top = Object.entries(count).sort((x, y) => y[1] - x[1])[0];
    if (top && top[0] !== g.faith && top[1] > adults.length / 2) {
      const old = faithOf(S, g.faith), nf = faithOf(S, top[0]);
      g.faith = top[0];
      if (old && nf) log(S, 'faith', `В «${g.name}» теперь больше тех, кто держится ${faithCase(nf, 'gen')}, чем ${faithCase(old, 'gen')}`, g.home.x, g.home.y, nf.hue, { why: 'иноверцев в деревне стало больше половины', gs: [g.id] });
    }
    const f = faithOf(S, g.faith); if (!f) continue;
    giveCharacter(S, f, g);
    const press = { warm: 0.03, zealous: 0.08, fanatic: 0.15 }[f.zeal];
    for (const a of mem) {
      if (!a.faith) { joinFaith(S, a, g.faith, 'village'); continue; }
      if (a.faith === g.faith || a.age < 16) continue;
      S.stats.faithMinorityYears = (S.stats.faithMinorityYears || 0) + 1;
      if (f.zeal === 'fanatic' && f.stance === 'hostile' && (a.piety || 0) > 0.6 && a.id !== g.leader && hash01(a.id * 31 + S.tick) < 0.1) {
        const FL = S.hero && S._a.get(g.leader); if (FL && (willCast(S, g, FL, a, true) || byeCast(S, g, FL, a, true))) continue; // 58-will, 58-farewell
        const ev = note(S, 'faith', `${a.name} ${fem(a, 'изгнан', 'изгнана')} из «${g.name}»: ${fem(a, 'он', 'она')} не отрекается от своей веры`, a.x, a.y, g.hue, { who: [a.id], gs: [g.id], why: `${f.name} — вера ${FAITH_CHAR.zeal.words[f.zeal]} и ${FAITH_CHAR.stance.words[f.stance]}` });
        bio(S, a, 'exiled', `Изгнан${fem(a, '', 'а')} из «${g.name}» за чужую веру`, ev.id); leave(S, a, 'move'); S.stats.faithExiled = (S.stats.faithExiled || 0) + 1; continue;
      }
      if (hash01(a.id * 17 + S.tick) < press * (1 - 0.6 * (a.piety || 0)) && !askFaith(S, a, g, g.faith)) { joinFaith(S, a, g.faith, 'pressure'); S.stats.faithConverted = (S.stats.faithConverted || 0) + 1; }
    }
    // devotion drifts toward the faith's zeal
    // a temple (Б7) keeps the faithful a little more devout
    const target = 0.3 + 0.3 * ZEAL_N[f.zeal] + (g.shrine && g.shrine.form === 'temple' ? 0.05 : 0);
    for (const a of mem) if (a.faith === g.faith) a.piety = clamp((a.piety === undefined ? target : a.piety) + (target - (a.piety || target)) * 0.1, 0, 1);
  }
}
// the priest's weight in an election, by the zeal of the faith
function priestWeight(S, g) { const f = faithOf(S, g.faith); return !f || !f.zeal ? 1.6 : f.zeal === 'warm' ? 1 : f.zeal === 'zealous' ? 1.6 : 2.6; }
// the priest's month: a warm one blesses; a zealous one condemns a godless or a cruel ruler; a fanatic one takes the rule
function priestMonth(S, g, L) {
  const f = faithOf(S, g.faith); if (!f || !f.zeal || !L) return;
  const P = g.members.map(id => S._a.get(id)).find(m => m && m.job === 'pray' && m !== L); if (!P) return;
  if (f.zeal === 'warm') { g.legit = Math.min(1, g.legit + 0.003); return; }
  const cruel = g.tyr && g.tyr.L === L.id && S.tick - g.tyr.t < 360 * 5, godless = (L.piety || 0) < 0.35 || L.faith !== g.faith;
  // a fanatic faith puts the priest's word above the leader's by itself; the others need a cause
  if (S.tick < (g.priestCool || 0) || (!(cruel || godless) && f.zeal !== 'fanatic')) return;
  if (f.zeal === 'zealous' && hash01(S.tick + g.id * 5) < 0.06) {
    g.priestCool = S.tick + 360 * 5; g.legit = Math.max(0.1, g.legit - 0.15);
    for (const id of g.members) { const m = S._a.get(id); if (m && m.faith === g.faith && m !== L) m.res = clamp(m.res + 0.1 * (m.piety || 0.5), 0, 1); }
    const ev = log(S, 'faith', `Жрец ${P.name} осуждает вождя ${nameCase(L, 'accusative')}: ${cruel ? 'он брал хлеб у голодных' : L.faith !== g.faith ? 'он держится чужой веры' : 'он забыл богов'}`, g.home.x, g.home.y, f.hue, { why: sent([`${f.name} — вера ${FAITH_CHAR.zeal.words[f.zeal]}`, 'слово жреца весит много: вождю верят меньше']), who: [P.id, L.id], gs: [g.id], causes: cruel ? [g.tyr.ev] : undefined });
    bond(S, L, P, 'rival', 'осудил меня перед людьми', 0.4, false, ev.id); S.stats.priestCondemn = (S.stats.priestCondemn || 0) + 1;
  } else if (f.zeal === 'fanatic' && P.status > L.status * 0.4 && hash01(S.tick + g.id * 7) < (cruel || godless ? 0.08 : 0.025)) {
    if (S.hero && willPriest(S, g, L, P, f, cruel, godless)) return; // 58-will
    priestTakes(S, g, L, P, f, cruel, godless);
  }
}
// the priest puts his word above the leader's
function priestTakes(S, g, L, P, f, cruel, godless) {
  g.priestCool = S.tick + 360 * 5;
  const ev = log(S, 'coup', `Жрец ${P.name} низлагает вождя ${nameCase(L, 'accusative')} и сам правит «${g.name}»`, g.home.x, g.home.y, f.hue, { why: sent([`${f.name} — вера фанатичная: слово жреца выше слова вождя`, cruel ? 'вождь брал хлеб у голодных' : L.faith !== g.faith ? 'вождь держится чужой веры' : godless ? 'вождь забыл богов' : 'вождь правил без совета с жрецом']), who: [P.id, L.id], gs: [g.id], causes: cruel ? [g.tyr.ev] : undefined });
  setLeader(S, g, P); P.wasPriest = true; g.priestRule = true; g.legit = clamp(0.5 + 0.4 * (P.piety || 0.5), 0.3, 0.95);
  powerEvent(S, g, ev.id); bio(S, P, 'coup', `Низлагает вождя ${nameCase(L, 'accusative')} именем веры`, ev.id); bio(S, L, 'deposed', `Низложен${fem(L, '', 'а')} жрецом ${nameCase(P, 'instrumental')}`, ev.id);
  S.stats.priestTakes = (S.stats.priestTakes || 0) + 1;
  askFall(S, L, g, P, 'priest', ev.id); // КМ10.5
}
// a strict faith keeps its people; an unbeliever leaves more readily
function faithExit(S, m, g) { const f = faithOf(S, g.faith); if (!f || !f.zeal) return 1; if (m.faith !== g.faith) return S.hero && g.builds.some(b => b.kind === 'otherhouse' && b.faith === m.faith && b.state !== 'ruin') ? 1 : 1.3; /* 58-town-spirit: a door of their own keeps them */ return f.zeal === 'fanatic' ? 0.6 : f.zeal === 'zealous' ? 0.8 : 1; }
// offerings at the harvest feast: grain, and goats where the faith keeps rare strong rites
function offerings(S, g) {
  const f = faithOf(S, g.faith); if (!f || !f.zeal || !g.home) return;
  const n = g.members.length, grain = n * { warm: 0.1, zealous: 0.25, fanatic: 0.4 }[f.zeal];
  g.treasury = Math.max(0, g.treasury - grain);
  const goat = f.mode === 'rites' && (g.goats || 0) > 3 ? 1 : 0; g.goats = (g.goats || 0) - goat;
  S.stats.offerings = (S.stats.offerings || 0) + grain;
  holyTithe(S, g, grain); priestHouseShare(S, g, grain); // Б7: the monastery's tithe, the priest's share
}
// enmity between two villages of different faiths, by the harder stance of the two: an open faith adds none, a hostile one much
function faithFriction(S, A, B) {
  const st = [faithOf(S, A.faith), faithOf(S, B.faith)].map(f => (f && f.stance) || 'reserved');
  return st.includes('hostile') ? 0.03 : st.includes('reserved') ? 0.01 : 0;
}
// a believer of a strict faith takes the share as it is given (Sosis 2000): the grievance grows slower, the more devout he is
function faithBind(S, m, g) { const f = faithOf(S, g.faith); if (!f || !f.zeal) return 1; if (m.faith !== g.faith) return 1.05; return 1 - { warm: 0, zealous: 0.15, fanatic: 0.3 }[f.zeal] * (m.piety || 0.5); }
// in a fanatic faith the devout vote for the priest
function priestVote(S, g, m, c) { if (c.job !== 'pray') return 0; const f = faithOf(S, g.faith); return f && f.zeal === 'fanatic' && m.faith === g.faith ? 0.5 * (m.piety || 0.5) : 0; }

/* ---------- the cult of a hero and holy places (В2) ---------- */
// A proud legend retold a second time, whose hero lies in a mound or under a stone, may become a cult: the place becomes
// holy to the village's faith (Weber: charisma turns into a rite). Once a year, on the place's day, the devout of every village
// of that faith within a few days' walk go there; pilgrims meet and their villages grow closer (Durkheim). The line the hero
// is told to belong to holds its right to rule more firmly. A battle at a holy place of another faith is a desecration; how
// long it is resented depends on the faith's stance to unbelievers.
const PILGRIM_REACH = 600;
function heroCults(S, g) {
  const f = faithOf(S, g.faith); if (!f || !g.myths) return;
  for (const y of g.myths) {
    // a founder is venerated from the first telling; another hero from the second
    if (y.cult || y.villain || y.version === 'old' || y.step < (y.kind === 'origin' ? 1 : 2) || !y.heroName || !(y.tone === 'win' || y.tone === 'pride')) continue;
    const p = placeById(S, y.place); if (!p || p.sacred) continue;
    if (hash01(S.tick + y.id * 13) > (f.mode === 'rites' ? 0.12 : 0.08)) continue;
    y.cult = true; p.sacred = g.faith; p.hero = y.heroName; p.heroLin = y.claimLin || y.heroLin || null; p.cultSince = S.tick;
    (f.saints || (f.saints = [])).push({ hero: y.heroName, place: p.id, g: g.id, t: S.tick, ev: y.ev });
    S.stats.heroCults = (S.stats.heroCults || 0) + 1;
    const ev = log(S, 'faith', `В «${g.name}» начинают почитать ${y.heroName}: ${p.name} — теперь святое место ${faithCase(f, 'gen')}`, p.x, p.y, f.hue, { why: sent([y.step >= 2 ? `о ${y.heroName} рассказывают уже второе поколение` : `${y.heroName} ${y.heroSex === 'f' ? 'основала' : 'основал'} деревню, и о ${y.heroSex === 'f' ? 'ней' : 'нём'} уже рассказывают предания`, y.text, 'кто почитает героя, тот приходит к его могиле']), gs: [g.id], causes: [y.born || y.ev].filter(Boolean), first: !S.firstCult });
    S.firstCult = true; p.cultEv = ev.id;
  }
}
// the line of a hero who is venerated rules more firmly
function cultLine(S, g, lin) { return lin && (S.places || []).some(p => p.sacred && p.sacred === g.faith && p.heroLin === lin); }
// pilgrimage: on a holy place's day the devout of its faith set out; the walk is a trip in the day plan
function pilgrimages(S) {
  const y = S.tick % 360;
  for (const p of S.places || []) {
    if (!p.sacred || 200 + (p.id * 7) % 60 !== y) continue;
    const f = faithOf(S, p.sacred); if (!f) continue;
    let n = 0;
    for (const g of S.groups) {
      if (g.dead || !g.home || g.faith !== p.sacred || Math.hypot(g.home.x - p.x, g.home.y - p.y) > PILGRIM_REACH) continue;
      const go = g.members.map(id => S._a.get(id)).filter(a => a && a.age >= 16 && a.age < 65 && a.faith === p.sacred && (a.piety || 0) > 0.55 && a.id !== g.leader && !a.war && !a.car && !a.scout && !a.pilgrim && !a.sea).sort((a, b) => (b.piety || 0) - (a.piety || 0)).slice(0, 3);
      for (const a of go) { a.pilgrim = { x: p.x + (a.id % 7) - 3, y: p.y + (a.id % 5) - 2, t0: S.tick, back: false, place: p.id }; (S.pilgrims || (S.pilgrims = [])).push(a.id); n++; }
      if (go.length) { const fk = g.id + ':' + p.id; (S.pilgrimFlow ||= {})[fk] = (S.pilgrimFlow[fk] || 0) + 1; } // Л6: the way pilgrims walk
    }
    if (n) { S.stats.pilgrims = (S.stats.pilgrims || 0) + n; note(S, 'faith', `${n} ${pl(n, 'паломник идёт', 'паломника идут', 'паломников идут')} к святому месту ${p.name} — почтить ${p.hero}`, p.x, p.y, f.hue, { gs: [], causes: p.cultEv ? [p.cultEv] : undefined }); }
  }
}
// every day: pilgrims arrive, meet, leave a gift and walk home; lodged in a hostel (Б7) they come back more devout
function pilgrimDay(S) {
  if (!S.pilgrims || !S.pilgrims.length) return;
  const at = {};
  for (const id of S.pilgrims.slice()) {
    const a = S._a.get(id); if (!a || !a.pilgrim) { S.pilgrims = S.pilgrims.filter(x => x !== id); continue; }
    const P = a.pilgrim, g = S._g.get(a.group);
    if (!P.back) {
      if (Math.hypot(a.x - P.x, a.y - P.y) < 30 || S.tick - P.t0 > 10) { P.back = true; a.wealth -= Math.min(1, Math.max(0, a.wealth)); a.piety = Math.min(1, (a.piety || 0.5) + (hostelGuest(S, placeById(S, P.place), a) ? 0.08 : 0.05)); (at[P.place] || (at[P.place] = [])).push(a); }
    } else if (!g || !g.home || Math.hypot(a.x - g.home.x, a.y - g.home.y) < 40 || S.tick - P.t0 > 24) { delete a.pilgrim; S.pilgrims = S.pilgrims.filter(x => x !== id); }
  }
  // those who met at the holy place: trust between them, and their villages cool their quarrels
  for (const k in at) { const ps = at[k]; for (const a of ps) for (const b of ps) if (a !== b) { bump(a, b, 0.05); if (a.group !== b.group) { const hk = key(a.group, b.group); if (S.hostility[hk]) S.hostility[hk] *= (placeById(S, +k) || {}).hostel ? 0.95 : 0.97; } } }
}
// a battle at a holy place of another faith: its believers remember the desecration as long as their stance makes them
function desecration(S, x, y, attacker, ev) {
  for (const p of S.places || []) {
    if (!p.sacred || p.sacred === attacker.faith || Math.hypot(p.x - x, p.y - y) > 120) continue;
    const f = faithOf(S, p.sacred); if (!f) continue;
    const w = { open: 0.4, reserved: 0.8, hostile: 1.4 }[f.stance || 'reserved'];
    S.stats.desecrations = (S.stats.desecrations || 0) + 1;
    const dev = log(S, 'faith', `Святое место ${p.name} осквернено: у могилы ${p.hero} бьётся войско «${attacker.name}»`, p.x, p.y, f.hue, { why: sent([`${f.name} ${FAITH_CHAR.stance.words[f.stance || 'reserved']}`, f.stance === 'hostile' ? 'такое не прощают никогда' : f.stance === 'open' ? 'обиду помнят, но не держат зла на всех иноверцев' : 'обиду будут помнить долго']), gs: [attacker.id], causes: [ev.id] });
    for (const g of S.groups) if (!g.dead && g.faith === p.sacred && g !== attacker) remember(S, g, { ev: dev.id, kind: 'blood', tone: 'loss', w, what: `осквернение святого места ${p.name}`, other: attacker.id, place: p.id });
  }
}

/* ---------- conversions, schisms, holy war (В3) ---------- */
// Faiths move: a spouse takes the partner's faith; a taught and fervent faith sends wandering priests to its neighbours;
// a leader of little devotion takes a strong neighbour's faith for an alliance (and his own priest may condemn him); a
// village more devout than its faith, or whose priest lost to the leader, breaks off a hotter branch; hot branches cool
// with time (Stark & Finke 2000: sects are born hot and cool into churches). A hostile faith goes to war against
// unbelievers more readily, an open one less; a desecrated holy place is named among the causes.
const SECT_NAMES = ['истинная', 'ревнителей', 'чистая', 'обновлённая', 'старая'];
// a branch of a faith: one step hotter (a sect) or the old ways kept
function branchFaith(S, f, g, hotter) {
  const id = 'f' + (Object.keys(S.faiths).length + 1), zi = Math.max(0, Math.min(2, ZEAL_N[f.zeal || 'warm'] + (hotter ? 1 : -1)));
  const tag = SECT_NAMES[Math.floor(hash01(S.tick + g.id) * SECT_NAMES.length) % SECT_NAMES.length];
  S.faiths[id] = Object.assign({}, f, { name: `${f.name} (${tag})`, zeal: FAITH_CHAR.zeal.opts[zi], founded: S.tick, by: g.id, parent: f.id || null, hue: ((f.hue || 0) + 40) % 360, saints: (f.saints || []).slice() });
  if (hotter && f.stance === 'open' && hash01(S.tick * 3 + g.id) < 0.5) S.faiths[id].stance = 'reserved';
  return id;
}
function faithMoves(S) {
  const vs = S.groups.filter(g => g.home && !g.dead && g.faith);
  for (const g of vs) {
    const f = faithOf(S, g.faith); if (!f || !f.zeal) continue;
    const mem = g.members.map(id => S._a.get(id)).filter(Boolean), L = S._a.get(g.leader);
    // spouses of different faiths: the less devout comes over, now and then
    for (const a of mem) { const sp = a.spouse && S._a.get(a.spouse); if (sp && sp.faith && a.faith && sp.faith !== a.faith && (a.piety || 0) < (sp.piety || 0) && hash01(a.id * 5 + S.tick) < 0.05) { joinFaith(S, a, sp.faith, 'marriage'); S.stats.faithByMarriage = (S.stats.faithByMarriage || 0) + 1; } }
    // a wandering priest: a taught and fervent faith goes to its neighbours of other faiths
    if (f.mode === 'doctrine' && f.zeal !== 'warm' && hash01(S.tick + g.id * 41) < (f.zeal === 'fanatic' ? 0.12 : 0.06)) {
      const T = vs.filter(o => o !== g && o.faith !== g.faith && Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y) < 420 && (S.hostility[key(g.id, o.id)] || 0) < 0.6).sort((p, q) => Math.hypot(p.home.x - g.home.x, p.home.y - g.home.y) - Math.hypot(q.home.x - g.home.x, q.home.y - g.home.y))[0];
      const P = mem.find(m => m.job === 'pray') || mem.filter(m => m.faith === g.faith && m.age >= 25 && m.id !== g.leader).sort((p, q) => (q.piety || 0) - (p.piety || 0))[0];
      if (T && P) {
        const tm = T.members.map(id => S._a.get(id)).filter(a => a && a.age >= 16 && (a.piety || 0) < 0.5);
        const won = tm.filter(a => hash01(a.id * 7 + S.tick) < 0.3); for (const a of won) joinFaith(S, a, g.faith, 'mission');
        S.stats.missions = (S.stats.missions || 0) + 1; S.stats.missionConverts = (S.stats.missionConverts || 0) + won.length;
        const TL = S._a.get(T.leader);
        if (TL && (TL.piety || 0) < 0.35 && TL.coop > 0.55 && hash01(TL.id + S.tick) < 0.3) { joinFaith(S, TL, g.faith, 'mission'); }
        note(S, 'faith', `${P.name} приходит в «${T.name}» проповедовать ${faithCase(f, 'acc')}${won.length ? `: ${won.length} ${pl(won.length, 'человек принимает', 'человека принимают', 'человек принимают')} новую веру` : ', но его не слушают'}`, T.home.x, T.home.y, f.hue, { who: [P.id], gs: [T.id, g.id], why: `${f.name} — вера ${FAITH_CHAR.zeal.words[f.zeal]}, держится на учении: её несут к соседям` });
      }
    }
    // a schism: a village more devout than its faith, or whose priest lost to the leader, breaks off a hotter branch;
    // a village gone cold keeps «the old ways» of a fanatic faith
    const piety = mem.reduce((s, a) => s + (a.faith === g.faith ? (a.piety || 0.5) : 0), 0) / Math.max(1, mem.filter(a => a.faith === g.faith).length);
    const expect = 0.3 + 0.3 * ZEAL_N[f.zeal], lost = g.priestCool && g.priestCool > S.tick && L && L.job !== 'pray';
    const hot = piety > expect + 0.2 || lost, cold = f.zeal === 'fanatic' && piety < expect - 0.3;
    const share = vs.filter(o => o.faith === g.faith).length;
    if ((hot || cold) && share >= 2 && mem.length >= 8 && hash01(S.tick * 11 + g.id) < 0.03) {
      const nid = branchFaith(S, f, g, hot), nf = S.faiths[nid];
      villageConvert(S, g, nid);
      S.stats.schismsFaith = (S.stats.schismsFaith || 0) + 1;
      const ev = log(S, 'faith', `Раскол веры: «${g.name}» откалывается от ${faithCase(f, 'gen')} — теперь у неё своя ${nf.name}`, g.home.x, g.home.y, nf.hue, { why: sent([hot ? (lost ? 'жрец проиграл спор с вождём, и самые набожные пошли за жрецом' : 'деревня горячее в вере, чем её единоверцы') : 'деревня остыла и держится старины, не желая прежнего рвения', `новая ветвь ${FAITH_CHAR.zeal.words[nf.zeal]}`]), gs: [g.id] });
      for (const o of vs) if (o !== g && o.faith === f.id) for (const id of o.members) { const a = S._a.get(id); if (a && hot && (a.piety || 0) > 0.8 && hash01(a.id + S.tick) < 0.2) joinFaith(S, a, nid, 'schism', ev.id); }
      for (const o of vs) if (o !== g && (o.faith === f.id)) S.hostility[key(g.id, o.id)] = Math.max(S.hostility[key(g.id, o.id)] || 0, f.stance === 'hostile' ? 0.6 : 0.3);
    }
  }
  // hot faiths cool with time: a fanatic or a zealous faith may grow one step warmer after a generation
  for (const id in S.faiths || {}) { const f = S.faiths[id]; if (!f.zeal || f.zeal === 'warm' || S.tick - (f.cooled || f.founded || 0) < 360 * 30) continue; if (hash01(S.tick + id.length * 97) < 0.05) { f.zeal = FAITH_CHAR.zeal.opts[ZEAL_N[f.zeal] - 1]; f.cooled = S.tick; S.stats.faithCooled = (S.stats.faithCooled || 0) + 1; } }
}
// a leader of little devotion takes the faith of a strong neighbour for an alliance or protection
function convertForAlliance(S, g, ally, ev) {
  const L = S._a.get(g.leader); if (!L || deciding(S, L) || !ally.faith || ally.faith === L.faith || (L.piety || 0) > 0.5 || ally.members.length < g.members.length || hash01(L.id * 3 + S.tick) > 0.4) return;
  const f = faithOf(S, ally.faith);
  joinFaith(S, L, ally.faith, 'alliance', ev);
  S.stats.rulerConverts = (S.stats.rulerConverts || 0) + 1;
  log(S, 'faith', `Вождь ${L.name} принимает ${faithCase(f, 'acc')} ради союза с «${ally.name}»`, g.home ? g.home.x : g.cx, g.home ? g.home.y : g.cy, f.hue, { why: sent(['в вере вождь не горяч, а сильный сосед нужен', 'деревня может пойти за ним — или осудить его']), who: [L.id], gs: [g.id, ally.id], causes: ev ? [ev] : undefined });
}
// how much a faith makes a war on unbelievers worthwhile, and the words for it
function holyWar(S, A, B) {
  const f = faithOf(S, A.faith); if (!f || !f.zeal || !B.faith || B.faith === A.faith) return { k: 1 };
  const des = (A.mem || []).find(m => m.other === B.id && /осквернение/.test(m.what || ''));
  const k = ({ open: 0.8, reserved: 1.1, hostile: 1.5 }[f.stance || 'reserved']) * (f.zeal === 'fanatic' ? 1.2 : 1) * (des ? 1.3 : 1);
  return { k, why: f.stance === 'hostile' || des ? (des ? `«${B.name}» осквернили святое место` : `«${B.name}» — иноверцы, а ${f.name} ${FAITH_CHAR.stance.words.hostile}`) : null, ev: des && des.ev, holy: f.stance === 'hostile' || !!des };
}
