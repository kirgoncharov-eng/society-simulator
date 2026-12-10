/* ---------- Л6: the meaning of roads — whose way it is, what it is called, what happens on it ---------- */
// Codex's trails (Л5) are worn lines; a road is a way people take for a reason. A way between two villages that trade
// often is a trade road; the walk of pilgrims to a holy place is a pilgrim path; the way tribute goes to an overlord is a
// tribute road, and a lord with vassals has it mended by their labour (the corvée of road-work, a common burden of the
// early medieval peasantry). Roads are named after what they pass: a battlefield, a mound, a plague pit, a holy grove —
// the island's memory (К1) on the land. Outlaws — those driven out and living alone — rob travellers on lonely stretches;
// a road gets a bad name, traders shun it, and the villages hunt the robbers down.
const WAY_KIND = { trade: 'торговая дорога', pilgrim: 'паломничья тропа', tribute: 'даннический путь' };
function wayStats(S) { return S.stats.ways || (S.stats.ways = { trade: 0, pilgrim: 0, tribute: 0, named: 0, robbed: 0, robbers: 0, caught: 0, shunned: 0, corvee: 0, paved: 0 }); }
const wayPts = w => w.cells.map(c => ({ x: (c % N) * CS + 10, y: Math.floor(c / N) * CS + 10 }));
function wayNear(w, x, y, r) { for (const c of w.cells) { const cx = (c % N) * CS + 10, cy = Math.floor(c / N) * CS + 10; if (Math.hypot(cx - x, cy - y) < r) return true; } return false; }
// a place name after «через»: feminine names change («Моровая яма» → «Моровую яму»), others stay
function placeAcc(name) {
  const w = name.split(' ');
  if (/(ая|яя)$/.test(w[0])) { w[0] = w[0].replace(/ая$/, 'ую').replace(/яя$/, 'юю'); if (w[1]) w[1] = w[1].replace(/а$/, 'у').replace(/я$/, 'ю'); }
  else if (w.length === 1 && /[ая]$/.test(w[0])) w[0] = w[0].replace(/а$/, 'у').replace(/я$/, 'ю');
  return w.join(' ');
}
function wayName(S, w) {
  const A = S._g.get(w.a), B = w.kind === 'pilgrim' ? null : S._g.get(w.b), P = w.kind === 'pilgrim' ? (S.places || []).find(p => p.id === w.b) : null;
  const ends = w.kind === 'pilgrim' ? `из «${w.aName}» к ${P ? `месту «${P.name}»` : 'святому месту'}` : `«${w.aName}» — «${w.bName}»`;
  if (w.robbers >= 3) return `Разбойничья тропа (${ends})`;
  if (w.paved) return `Господская дорога ${ends}`;
  if (w.ware) return `${w.ware === 'salt' ? 'Соляной' : 'Железный'} путь ${ends}`; // Б4б
  if (w.place) return `${w.kind === 'pilgrim' ? 'Тропа' : 'Дорога'} через ${placeAcc(w.place)}`;
  return `${WAY_KIND[w.kind][0].toUpperCase()}${WAY_KIND[w.kind].slice(1)} ${ends}`;
}
function ensureWay(S, kind, A, b, bName, x1, y1, x2, y2) {
  const id = `${kind}:${A.id}:${b}`; S.ways ||= [];
  let w = S.ways.find(v => v.id === id);
  if (w) { w.last = S.tick; return w; }
  const path = getPath(S, cellAt(x1, y1), cellAt(x2, y2)); if (!path || path.length < 3) return null;
  w = { id, kind, a: A.id, aName: A.name, b, bName, born: S.tick, last: S.tick, cells: path, uses: 0, robbers: 0, paved: false, place: null, trails: [] };
  w.name = wayName(S, w); S.ways.push(w); wayStats(S)[kind]++;
  return w;
}
// once a year: the ways that are walked, their names and the trail segments that make them up
function waysYear(S) {
  S.ways ||= [];
  // trade roads: villages that have traded at least three times
  for (const k in S.routes || {}) {
    const r = S.routes[k]; if (r.n < 3) continue;
    const A = S._g.get(r.a), B = S._g.get(r.b); if (!A || !B || A.dead || B.dead || !A.home || !B.home) continue;
    const w = ensureWay(S, 'trade', A, B.id, B.name, A.home.x, A.home.y, B.home.x, B.home.y); if (w) { w.uses = r.n; ironWay(S, w, r); } // Б4б: salt and iron roads
  }
  // pilgrim paths: a village that has sent pilgrims to a holy place at least twice
  for (const k in S.pilgrimFlow || {}) {
    const [gid, pid] = k.split(':').map(Number), n = S.pilgrimFlow[k]; if (n < 2) continue;
    const A = S._g.get(gid), P = (S.places || []).find(p => p.id === pid); if (!A || A.dead || !A.home || !P || !P.sacred) continue;
    const w = ensureWay(S, 'pilgrim', A, P.id, P.name, A.home.x, A.home.y, P.x, P.y); if (w) w.uses = n;
  }
  // tribute roads: a vassal to its overlord
  for (const g of S.groups) {
    if (!g.home || g.dead || !g.lord) continue; const L = S._g.get(g.lord); if (!L || !L.home || L.dead) continue;
    ensureWay(S, 'tribute', g, L.id, L.name, g.home.x, g.home.y, L.home.x, L.home.y);
  }
  const W = wayStats(S);
  for (const w of S.ways) {
    // a way not walked for ten years, or whose village is gone, is forgotten
    const A = S._g.get(w.a); if (!A || A.dead || S.tick - w.last > 360 * 10) { w.gone = true; continue; }
    // named after a place of memory it passes
    // named after a place of memory on the way itself — not by either end — and one place names one road
    if (!w.place) {
      const pts = wayPts(w), a = pts[0], b = pts[pts.length - 1], taken = new Set(S.ways.filter(v => v.place).map(v => v.place));
      const p = (S.places || []).find(p => p.kind !== 'origin' && !p.forgot && !taken.has(p.name) && Math.hypot(p.x - a.x, p.y - a.y) > 60 && Math.hypot(p.x - b.x, p.y - b.y) > 60 && wayNear(w, p.x, p.y, 35));
      if (p) { w.place = p.name; w.placeEv = p.ev; W.named++; }
    }
    // the trail segments along it, for the map to label
    const near = new Set(); for (const c of w.cells) { const x = c % N, y = Math.floor(c / N); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) near.add((y + dy) * N + x + dx); }
    w.trails = (S.trails || []).filter(t => t.pts && t.pts.length && t.pts.filter(p => near.has(cellAt(p.x, p.y))).length * 2 >= t.pts.length).map(t => t.id);
    w.name = wayName(S, w);
  }
  S.ways = S.ways.filter(w => !w.gone);
  // the lord's road: a lord with two vassals or more has the tribute roads mended by their labour
  const lords = new Map(); for (const g of S.groups) if (g.home && !g.dead && g.lord) lords.set(g.lord, (lords.get(g.lord) || 0) + 1);
  for (const [lid, k] of lords) {
    if (k < 2) continue; const L = S._g.get(lid); if (!L || L.dead) continue;
    for (const w of S.ways.filter(w => w.kind === 'tribute' && w.b === lid)) {
      const V = S._g.get(w.a); if (!V) continue;
      W.corvee++;
      for (const id of V.members) { const m = S._a.get(id); if (m && m.age >= 16 && m.age < 55) { m.energy = Math.max(0.1, m.energy - 0.04); m.res = clamp((m.res || 0) + 0.03, 0, 1); } }
      if (!w.paved && rnd(S) < 0.3) { w.paved = true; W.paved++; w.name = wayName(S, w); log(S, 'tax', `Данники «${V.name}» мостят дорогу господина в «${L.name}»: ${w.name}`, V.home.x, V.home.y, L.hue, { why: sent([`у «${L.name}» ${k} ${pl(k, 'данник', 'данника', 'данников')}`, 'каждый год взрослые идут на дорожную повинность', 'гать, мостки и канавы — их руками']), gs: [V.id, L.id] }); }
    }
  }
}
// every month: outlaws on lonely stretches rob those who walk the trade and pilgrim ways
function waysMonth(S) {
  if (!S.ways || !S.ways.length) return;
  const W = wayStats(S);
  // КМ3: a guide does not rob; one who has chosen the road himself (the hero's order) robs whatever his temper
  const outlaws = S.agents.filter(a => !a.group && !a.guide && a.age >= 18 && a.age < 55 && (a.robWill !== undefined || (a.sex === 'm' && (a.exiledFrom || (a.exiled && Object.keys(a.exiled).length)) && (a.coop === undefined || a.coop < 0.45) && !(S.hero && S.hero.id === a.id && S.hero.honest))));
  if (!outlaws.length) return;
  for (const w of S.ways) {
    // a chapel by the way (Б7): robbers keep off it
    if (w.kind === 'tribute' || rnd(S) > (w.chapel ? 0.04 : 0.08)) continue;
    if (w.guided && S.tick - w.guided < 60 && rnd(S) < 0.6) continue; // КМ3: a guide walks this way and knows the bad places
    const r = outlaws.find(a => wayNear(w, a.x, a.y, 120)); if (!r) continue;
    const A = S._g.get(w.a); if (!A || !A.home) continue;
    const v = A.members.map(id => S._a.get(id)).filter(m => m && m.age >= 16 && m.wealth > 3).sort((p, q) => q.wealth - p.wealth)[0]; if (!v) continue;
    const take = Math.min(v.wealth * 0.3, 4); v.wealth -= take; r.wealth = (r.wealth || 0) + take; w.robbers++; W.robbed++;
    if (!r.robber) { r.robber = S.tick; W.robbers++; }
    r.robs = (r.robs || 0) + 1; (r.robbedFrom || (r.robbedFrom = {}))[A.id] = ((r.robbedFrom[A.id] || 0) + take);
    const pts = wayPts(w), at = pts[Math.floor(pts.length / 2)];
    const ev = note(S, 'theft', `На дороге «${w.name}» ${r.name} грабит ${nameCase(v, 'accusative')} из «${A.name}»`, at.x, at.y, A.hue, { why: sent([w.kind === 'pilgrim' ? 'паломники шли без охраны' : 'торговый путь идёт через безлюдные места', `${r.name} живёт один, ${fem(r, 'изгнан', 'изгнана')} из своей деревни`, `отнято ${qty(take, 'food')}`]), who: [r.id, v.id], gs: [A.id] }).id;
    bio(S, v, 'theft', `На дороге «${w.name}» ${fem(v, 'его', 'её')} грабит ${r.name}`, ev); bio(S, r, 'theft', `Грабит на дороге ${nameCase(v, 'accusative')}`, ev);
    bond(S, v, r, 'enemy', 'ограбил на дороге', 0.6, false, ev);
    // a road with a bad name: traders shun it, and the trade between the two villages wanes
    if (w.robbers === 3) { W.shunned++; w.name = wayName(S, w); const k = w.kind === 'trade' ? key(w.a, w.b) : null; if (k && S.routes[k]) S.routes[k].n = Math.max(0, S.routes[k].n - 2); log(S, 'theft', `Дорогу между «${w.aName}» и «${w.bName}» прозвали разбойничьей`, at.x, at.y, A.hue, { why: 'на ней уже трижды грабили; торговцы ищут другой путь', gs: [w.a].concat(w.kind === 'trade' ? [w.b] : []), causes: [ev] }); }
    // the village sends men after the robber
    if (rnd(S) < 0.25 + 0.1 * w.robbers) {
      W.caught++; const L = S._a.get(A.leader);
      const kev = log(S, 'law', `Люди «${A.name}» ловят разбойника ${nameCase(r, 'accusative')} на дороге «${w.name}»`, at.x, at.y, A.hue, { why: sent([`${r.name} ${fem(r, 'грабил', 'грабила')} путников`, L ? `${L.name} ${fem(L, 'велел', 'велела')} ловить` : '']), who: [r.id].concat(L ? [L.id] : []), gs: [A.id], causes: [ev] }).id;
      w.robbers = 0; w.name = wayName(S, w);
      // КМ3: the chase does not always end on the gallows
      if (robberFate(S, r, A, L, at, kev) === 'hanged') { outlaws.splice(outlaws.indexOf(r), 1); if (!outlaws.length) return; }
    }
  }
}
// КМ3: what becomes of a caught robber. He may slip away into the forest; the village may take the вира from what he has
// robbed, beat him and drive him off; a robber taken again, or caught by a hard head, is hanged as before.
function robberFate(S, r, A, L, at, kev) {
  const St = ownStats(S), hard = L && (L.ambition > 0.65 || (L.norm || 0.5) < 0.3);
  const forest = nearTer(S, cellAt(r.x, r.y), ['f'], 3);
  if (rnd(S) < (forest ? 0.35 : 0.15)) {
    St.escaped++; r.hunted = A.id; r.x += forest ? 0 : 20;
    const ev = log(S, 'law', `${r.name} уходит от погони ${forest ? 'в лес' : 'в холмы'}`, at.x, at.y, A.hue, { who: [r.id], gs: [A.id], causes: [kev], why: forest ? 'в чаще его не найти' : 'бежал быстрее' });
    bio(S, r, 'law', `Уходит от погони людей «${A.name}»`, ev.id);
    return 'escaped';
  }
  if (hard || (r.robs || 0) >= 3 || r.caught) {
    St.hanged++;
    bio(S, r, 'law', 'Пойман за разбой на дороге и казнён', kev);
    removeAgent(S, r, 'killed');
    return 'hanged';
  }
  r.caught = S.tick;
  const owe = (r.robbedFrom && r.robbedFrom[A.id]) || 2;
  if (r.wealth >= owe) {
    St.vira++; r.wealth -= owe; A.treasury += owe; if (r.robbedFrom) delete r.robbedFrom[A.id];
    const ev = log(S, 'case', `С разбойника ${nameCase(r, 'genitive')} берут виру — всё отнятое — и отпускают с позором`, at.x, at.y, A.hue, { who: [r.id].concat(L ? [L.id] : []), gs: [A.id], causes: [kev], why: sent([L ? `${L.name} не хочет крови` : 'сход не хочет крови', `отдано ${qty(owe, 'food')}`, 'попадётся ещё раз — висеть']) });
    bio(S, r, 'law', `Пойман: платит виру и ${fem(r, 'отпущен', 'отпущена')}`, ev.id);
  } else {
    St.beaten++; r.energy = Math.max(0.1, r.energy - 0.3);
    const ev = log(S, 'case', `Разбойника ${nameCase(r, 'accusative')} бьют батогами и гонят прочь от «${A.name}»`, at.x, at.y, A.hue, { who: [r.id].concat(L ? [L.id] : []), gs: [A.id], causes: [kev], why: sent(['платить виру ему нечем', L ? `${L.name} не хочет крови` : 'сход не хочет крови', 'попадётся ещё раз — висеть']) });
    bio(S, r, 'law', `Пойман, бит батогами и ${fem(r, 'прогнан', 'прогнана')}`, ev.id);
  }
  (r.exiled = r.exiled || {})[A.id] = S.tick;
  return 'freed';
}
// for the observer and the map
function wayView(S) {
  return (S.ways || []).map(w => ({ id: w.id, kind: w.kind, word: WAY_KIND[w.kind], name: w.name, a: w.a, b: w.b, born: w.born, uses: w.uses, place: w.place, ware: w.ware || null, paved: w.paved, robbers: w.robbers, trails: w.trails, pts: wayPts(w) }));
}
