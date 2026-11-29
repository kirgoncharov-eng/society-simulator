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
  if (had && fid) { const f = faithOf(S, fid); bio(S, a, 'faith', `Принимает ${f ? f.name : 'новую веру'}${how === 'pressure' ? ': в деревне иноверцу живётся тяжело' : how === 'village' ? ' вместе со своей деревней' : ''}`, ev); a.piety = Math.max(0.2, a.piety * 0.7); }
}
// a whole village turns to a faith: most follow, the devout of the old faith may stay as they are
function villageConvert(S, g, fid, ev) {
  for (const id of g.members) { const a = S._a.get(id); if (!a) continue; if (!a.faith || hash01(a.id * 13 + S.tick) > 0.3 + 0.6 * (a.piety || 0)) joinFaith(S, a, fid, 'village', ev); }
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
      if (old && nf) log(S, 'faith', `В «${g.name}» теперь больше тех, кто держится ${nf.name}, чем веры ${old.name}`, g.home.x, g.home.y, nf.hue, { why: 'иноверцев в деревне стало больше половины', gs: [g.id] });
    }
    const f = faithOf(S, g.faith); if (!f) continue;
    giveCharacter(S, f, g);
    const press = { warm: 0.03, zealous: 0.08, fanatic: 0.15 }[f.zeal];
    for (const a of mem) {
      if (!a.faith) { joinFaith(S, a, g.faith, 'village'); continue; }
      if (a.faith === g.faith || a.age < 16) continue;
      S.stats.faithMinorityYears = (S.stats.faithMinorityYears || 0) + 1;
      if (f.zeal === 'fanatic' && f.stance === 'hostile' && (a.piety || 0) > 0.6 && a.id !== g.leader && hash01(a.id * 31 + S.tick) < 0.1) {
        const ev = note(S, 'faith', `${a.name} ${fem(a, 'изгнан', 'изгнана')} из «${g.name}»: ${fem(a, 'он', 'она')} не отрекается от своей веры`, a.x, a.y, g.hue, { who: [a.id], gs: [g.id], why: `${f.name} — вера ${FAITH_CHAR.zeal.words[f.zeal]} и ${FAITH_CHAR.stance.words[f.stance]}` });
        bio(S, a, 'exiled', `Изгнан${fem(a, '', 'а')} из «${g.name}» за чужую веру`, ev.id); leave(S, a, 'move'); S.stats.faithExiled = (S.stats.faithExiled || 0) + 1; continue;
      }
      if (hash01(a.id * 17 + S.tick) < press * (1 - 0.6 * (a.piety || 0))) { joinFaith(S, a, g.faith, 'pressure'); S.stats.faithConverted = (S.stats.faithConverted || 0) + 1; }
    }
    // devotion drifts toward the faith's zeal
    const target = 0.3 + 0.3 * ZEAL_N[f.zeal];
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
    g.priestCool = S.tick + 360 * 5;
    const ev = log(S, 'coup', `Жрец ${P.name} низлагает вождя ${nameCase(L, 'accusative')} и сам правит «${g.name}»`, g.home.x, g.home.y, f.hue, { why: sent([`${f.name} — вера фанатичная: слово жреца выше слова вождя`, cruel ? 'вождь брал хлеб у голодных' : L.faith !== g.faith ? 'вождь держится чужой веры' : godless ? 'вождь забыл богов' : 'вождь правил без совета с жрецом']), who: [P.id, L.id], gs: [g.id], causes: cruel ? [g.tyr.ev] : undefined });
    setLeader(S, g, P); P.wasPriest = true; g.priestRule = true; g.legit = clamp(0.5 + 0.4 * (P.piety || 0.5), 0.3, 0.95);
    powerEvent(S, g, ev.id); bio(S, P, 'coup', `Низлагает вождя ${nameCase(L, 'accusative')} именем веры`, ev.id); bio(S, L, 'deposed', `Низложен${fem(L, '', 'а')} жрецом ${nameCase(P, 'instrumental')}`, ev.id);
    S.stats.priestTakes = (S.stats.priestTakes || 0) + 1;
  }
}
// a strict faith keeps its people; an unbeliever leaves more readily
function faithExit(S, m, g) { const f = faithOf(S, g.faith); if (!f || !f.zeal) return 1; if (m.faith !== g.faith) return 1.3; return f.zeal === 'fanatic' ? 0.6 : f.zeal === 'zealous' ? 0.8 : 1; }
// offerings at the harvest feast: grain, and goats where the faith keeps rare strong rites
function offerings(S, g) {
  const f = faithOf(S, g.faith); if (!f || !f.zeal || !g.home) return;
  const n = g.members.length, grain = n * { warm: 0.1, zealous: 0.25, fanatic: 0.4 }[f.zeal];
  g.treasury = Math.max(0, g.treasury - grain);
  const goat = f.mode === 'rites' && (g.goats || 0) > 3 ? 1 : 0; g.goats = (g.goats || 0) - goat;
  S.stats.offerings = (S.stats.offerings || 0) + grain;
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
    const ev = log(S, 'faith', `В «${g.name}» начинают почитать ${y.heroName}: ${p.name} — теперь святое место ${f.name}`, p.x, p.y, f.hue, { why: sent([y.step >= 2 ? `о ${y.heroName} рассказывают уже второе поколение` : `${y.heroName} ${y.heroSex === 'f' ? 'основала' : 'основал'} деревню, и о ${y.heroSex === 'f' ? 'ней' : 'нём'} уже рассказывают предания`, y.text, 'кто почитает героя, тот приходит к его могиле']), gs: [g.id], causes: [y.born || y.ev].filter(Boolean), first: !S.firstCult });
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
      const go = g.members.map(id => S._a.get(id)).filter(a => a && a.age >= 16 && a.age < 65 && a.faith === p.sacred && (a.piety || 0) > 0.55 && a.id !== g.leader && !a.war && !a.car && !a.scout && !a.pilgrim).sort((a, b) => (b.piety || 0) - (a.piety || 0)).slice(0, 3);
      for (const a of go) { a.pilgrim = { x: p.x + (a.id % 7) - 3, y: p.y + (a.id % 5) - 2, t0: S.tick, back: false, place: p.id }; (S.pilgrims || (S.pilgrims = [])).push(a.id); n++; }
    }
    if (n) { S.stats.pilgrims = (S.stats.pilgrims || 0) + n; note(S, 'faith', `${n} ${pl(n, 'паломник идёт', 'паломника идут', 'паломников идут')} к святому месту ${p.name} — почтить ${p.hero}`, p.x, p.y, f.hue, { gs: [], causes: p.cultEv ? [p.cultEv] : undefined }); }
  }
}
// every day: pilgrims arrive, meet, leave a gift and walk home
function pilgrimDay(S) {
  if (!S.pilgrims || !S.pilgrims.length) return;
  const at = {};
  for (const id of S.pilgrims.slice()) {
    const a = S._a.get(id); if (!a || !a.pilgrim) { S.pilgrims = S.pilgrims.filter(x => x !== id); continue; }
    const P = a.pilgrim, g = S._g.get(a.group);
    if (!P.back) {
      if (Math.hypot(a.x - P.x, a.y - P.y) < 30 || S.tick - P.t0 > 10) { P.back = true; a.wealth -= Math.min(1, Math.max(0, a.wealth)); a.piety = Math.min(1, (a.piety || 0.5) + 0.05); (at[P.place] || (at[P.place] = [])).push(a); }
    } else if (!g || !g.home || Math.hypot(a.x - g.home.x, a.y - g.home.y) < 40 || S.tick - P.t0 > 24) { delete a.pilgrim; S.pilgrims = S.pilgrims.filter(x => x !== id); }
  }
  // those who met at the holy place: trust between them, and their villages cool their quarrels
  for (const k in at) { const ps = at[k]; for (const a of ps) for (const b of ps) if (a !== b) { bump(a, b, 0.05); if (a.group !== b.group) { const hk = key(a.group, b.group); if (S.hostility[hk]) S.hostility[hk] *= 0.97; } } }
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
