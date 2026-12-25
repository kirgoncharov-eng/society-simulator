/* ---------- Б7: faith and buildings — the shrine's form, the temple, the priest's house, the chapel, the hostel, the skete and the monastery ---------- */
// What a faith builds follows its character (В1). A cult of rare strong rites keeps its holy things outdoors: a forest
// cult a fenced grove, a cult of the mountain or of the ancestors a ring of stones; a faith of teaching and frequent rites
// a timber hall, and in a big village a temple. A zealous faith houses its priest by the shrine. Where pilgrims walk, the
// faithful raise a chapel by the way, and robbers keep off it; the village next to a holy place lodges the pilgrims and
// is paid for it. And the devout of a zealous or fanatic faith leave the world: a few go off together into the wild and
// set up a skete (the eremitic beginnings of monasticism — Pachomius in Egypt, the Irish and the Russian forest
// hermitages); it takes vows, so it does not marry and has no children, and grows only by those who come to it. A skete
// that grows raises a monastery: its own fields and grain, its brewery and its mill, the tithe of the faithful round about,
// and alms for the hungry (Lawrence 2001, «Medieval Monasticism»).
Object.assign(BUILD_KINDS, {
  temple: { fp: [10, 10], wood: 16, stone: 6, need: 160, life: 80, word: 'храм', phases: TIMBER_SHED, repair: PUBLIC_MEND, owners: ['faith'], place: ['center'] },
  priesthouse: { fp: [8, 7], wood: 4, stone: 0, need: 30, life: 30, word: 'дом жреца', phases: BUILD_KINDS.house.phases, repair: BUILD_KINDS.house.repair, owners: ['faith'], place: ['center', 'road'] },
  chapel: { fp: [5, 6], wood: 3, stone: 0, need: 0, life: 30, word: 'часовня у дороги', owners: ['faith'], place: ['road'] },
  hostel: { fp: [12, 8], wood: 6, stone: 0, need: 45, life: 30, word: 'приют для паломников', phases: BUILD_KINDS.house.phases, repair: BUILD_KINDS.house.repair, owners: ['faith'], place: ['road'] },
  cloister: { fp: [30, 30], wood: 16, stone: 4, need: 240, life: 80, word: 'монастырь', phases: [['ground', 0.2], ['cells', 0.6], ['church', 1]], repair: PUBLIC_MEND, owners: ['faith'], place: ['center'] }
});
const HOLY_WORKS = new Set(['temple', 'priesthouse', 'hostel', 'cloister']);
const SHRINE_FORM = { grove: 'священная роща', ring: 'каменный круг', hall: 'святилище-дом', temple: 'храм' };
const MONK_MAX = 30;
function holyStats(S) { return S.stats.holy || (S.stats.holy = { doctrine: 0, shrines: 0, temple: 0, priestHouses: 0, chapels: 0, hostels: 0, hostelGuests: 0, sketes: 0, sketeZeal: {}, monasteries: 0, recruits: 0, renounced: 0, alms: 0, tithe: 0 }); }
const holyOf = (g, kind) => g && (g.builds || []).find(b => b.kind === kind && b.state !== 'ruin');
const faithZealous = f => f && (f.zeal === 'zealous' || f.zeal === 'fanatic');
// the form of the shrine by the character of the village's faith: a faith of rare strong rites keeps its holy place
// outdoors — a grove where the wood stands near, a ring of stones where it does not; a faith of teaching meets under a
// roof. The form is chosen once for a faith and its way, and kept while they last; a temple stays a temple.
function shrineForm(S, g) {
  const sh = g.shrine; if (!sh) return null;
  if (sh.form === 'temple') return 'temple';
  const f = faithOf(S, g.faith); if (!f || !f.mode) return sh.form || 'hall';
  const of = `${g.faith}:${f.mode}`; if (sh.form && sh.formOf === of) return sh.form;
  sh.formOf = of;
  if (f.mode === 'doctrine') return 'hall';
  if (f.base === 'культ Леса' || g.grove) return 'grove';
  const c0 = cellAt(sh.x, sh.y), i0 = c0 % N, j0 = Math.floor(c0 / N); let wood = 0;
  for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) { const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= N || j >= N) continue; if (S.forest[j * N + i] >= FOREST.young) wood++; }
  return f.base === 'культ Горы' || wood < 4 ? 'ring' : 'grove';
}
// a faith that has spread over several villages turns from rare strong rites to teaching and frequent service: the
// priests teach, the rites are kept by the calendar (Whitehouse 2004: the doctrinal mode comes with numbers and routine)
function faithModeYear(S) {
  for (const id in S.faiths || {}) {
    const f = S.faiths[id]; if (f.mode !== 'rites') continue;
    const vs = S.groups.filter(g => g.home && !g.dead && g.faith === id), n = vs.reduce((s, g) => s + g.members.length, 0);
    if (!((vs.length >= 3 && n >= 80) || vs.some(g => g.members.length >= 50)) || rnd(S) > 0.04) continue;
    f.mode = 'doctrine'; f.doctrineT = S.tick; holyStats(S).doctrine++;
    const big = vs.slice().sort((a, b) => b.members.length - a.members.length)[0];
    log(S, 'faith', `${f.name}: жрецы начинают учить, обряды становятся частыми`, big.home.x, big.home.y, f.hue, { why: sent([`этой веры держатся ${vs.length} ${pl(vs.length, 'деревня', 'деревни', 'деревень')}, ${n} человек`, 'редкий большой обряд всех не соберёт', 'теперь веру передают словом, а служат по календарю']), gs: vs.map(g => g.id) });
  }
}
// the monastery the faithful of a village give their tithe to: the nearest of its faith within a few days' walk
function monasteryFor(S, g) {
  if (!g.home || !g.faith || g.monastery) return null;
  let best = null, bd = 400;
  for (const o of S.groups) { if (!o.monastery || o.dead || !o.home || o.monastery.faith !== g.faith) continue; const d = Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y); if (d < bd) { bd = d; best = o; } }
  return best;
}
// a devout person free to take vows: unmarried or widowed, with no small children at home, not the village's ruler
function vowFree(S, g, a, mem) {
  if (S.hero && willHero(S, a)) return false; // 58-will: he does not leave the world by a roll of the dice
  return a.age >= 18 && a.age < 58 && !a.spouse && a.id !== g.leader && !a.war && !a.pilgrim && a.faith === g.faith && (a.piety || 0) >= 0.75 && !mem.some(c => c.age < 14 && (c.father === a.id || c.mother === a.id));
}
/* ---------- starting the works (from jobs) ---------- */
function holySite(S, g) {
  const n = g.members.length, f = faithOf(S, g.faith), sh = g.shrine;
  if (!g.home || !f || livingHouses(g).length < (g.wantH || 0)) return null;
  // a village of a faith raises its own shrine once it is big enough; a skete at once
  if (!sh) {
    if ((n >= 12 || g.monastery) && g.wood >= BUILD_KINDS.shrine.wood + 4) return placeBy(S, g, 'shrine');
    return null;
  }
  // a monastery: a skete that has grown raises its cloister, church and cells
  if (g.monastery && !holyOf(g, 'cloister') && n >= 8 && g.wood >= BUILD_KINDS.cloister.wood + 4 && (g.stone || 0) >= BUILD_KINDS.cloister.stone) {
    const site = placeBy(S, g, 'cloister') || placeBy(S, g, 'priesthouse'); if (site) return { ...site, kind: 'cloister', need: BUILD_KINDS.cloister.need, owner: { type: 'faith', id: g.faith } };
  }
  // a temple: a faith of teaching in a big village rebuilds its shrine
  if (f.mode === 'doctrine' && sh.form !== 'temple' && n >= 40 && g.wood >= BUILD_KINDS.temple.wood + 8 && (g.stone || 0) >= BUILD_KINDS.temple.stone)
    return { kind: 'temple', x: sh.x, y: sh.y, angle: sh.angle || 0, prog: 0, need: BUILD_KINDS.temple.need };
  // the priest's house by the shrine: a zealous faith or one of teaching keeps its priest
  if (!holyOf(g, 'priesthouse') && n >= 20 && (faithZealous(f) || f.mode === 'doctrine') && g.wood >= BUILD_KINDS.priesthouse.wood + 4 && g.members.some(id => { const m = S._a.get(id); return m && m.job === 'pray'; })) {
    const site = placeBy(S, g, 'priesthouse'); if (site) return { ...site, owner: { type: 'faith', id: g.faith } };
  }
  // a hostel for pilgrims: the village by a holy place that many come to
  if (!holyOf(g, 'hostel') && g.wood >= BUILD_KINDS.hostel.wood + 4) {
    const p = (S.places || []).find(p => p.sacred === g.faith && !p.hostel && Math.hypot(p.x - g.home.x, p.y - g.home.y) < 150 && pilgrimsTo(S, p) >= 6);
    if (p) { const site = placeBy(S, g, 'hostel'); if (site) return { ...site, place: p.id, owner: { type: 'faith', id: g.faith } }; }
  }
  return null;
}
function pilgrimsTo(S, p) { let n = 0; for (const k in S.pilgrimFlow || {}) if (+k.split(':')[1] === p.id) n += S.pilgrimFlow[k]; return n; }
/* ---------- a work is done (from finishSite) ---------- */
function holyFinish(S, g, st) {
  const H = holyStats(S), f = faithOf(S, g.faith), hue = f ? f.hue : g.hue;
  if (st.kind === 'temple') {
    const sh = g.shrine; if (!sh) return;
    sh.form = 'temple'; sh.built = S.tick; sh.due = S.tick + BUILD_KINDS.temple.life * 360; sh.wear = 0; sh.state = 'standing'; H.temple++;
    log(S, 'faith', `«${g.name}» перестраивает святилище в храм`, st.x, st.y, hue, { why: sent([f ? `${f.name} держится на учении и частых обрядах` : '', `деревня выросла до ${g.members.length} человек`, 'камень в основании, высокий сруб — его видно издалека']), gs: [g.id] });
    return;
  }
  const b = addBuilding(S, g, st, st.owner ? { owner: st.owner } : {});
  if (st.kind === 'priesthouse') { H.priestHouses++; note(S, 'faith', `В «${g.name}» ставят дом жреца у святилища`, st.x, st.y, hue, { why: 'жрец служит богам, а не пашет: община его кормит и даёт ему кров', gs: [g.id] }); return; }
  if (st.kind === 'hostel') {
    H.hostels++; const p = placeById(S, st.place); if (p) p.hostel = { g: g.id, b: b.id };
    note(S, 'faith', `«${g.name}» ставит приют для паломников${p ? ` у святого места ${p.name}` : ''}`, st.x, st.y, hue, { why: 'к святому месту идут издалека; странникам нужен ночлег, а деревне — их дары', gs: [g.id] });
    return;
  }
  // the cloister: the skete becomes a monastery
  H.monasteries++; g.monastery.kind = 'monastery';
  const old = g.name; g.name = g.name.replace(/^Скит/, 'Монастырь'); if (S.arch && S.arch[g.id]) S.arch[g.id].name = g.name;
  b.ev = log(S, 'faith', `${old} становится монастырём: «${g.name}»`, st.x, st.y, hue, { why: sent([`${g.members.length} ${pl(g.members.length, g.monastery.sex === 'f' ? 'монахиня' : 'монах', g.monastery.sex === 'f' ? 'монахини' : 'монаха', g.monastery.sex === 'f' ? 'монахинь' : 'монахов')} под одним уставом`, 'церковь, кельи, трапезная, двор за оградой', 'свои поля, своё зерно; верующие округи несут десятину']), gs: [g.id] }).id;
}
/* ---------- the yearly round ---------- */
function holyYear(S) {
  const H = holyStats(S);
  for (const g of S.groups) {
    if (g.dead || !g.home) continue;
    // the shrine takes the form its faith gives it
    const sh = g.shrine;
    if (sh) { const form = shrineForm(S, g); if (sh.form !== form) sh.form = form; }
    if (g.monastery) monasteryYear(S, g);
    else sketeFound(S, g);
  }
  faithModeYear(S);
  // a monk who has left the monastery's walls for good is released from the vow
  for (const a of S.agents) if (a.vow) { const g = S._g.get(a.group); if (!g || !g.monastery) { delete a.vow; H.renounced++; } }
  chapelsYear(S);
}
// the devout of a zealous or fanatic faith leave together and set up a skete in the wild, near a holy place if there is one
function sketeFound(S, g) {
  const f = faithOf(S, g.faith), n = g.members.length;
  if (!faithZealous(f) || !g.shrine || n < 24 || S.tick - (g.sketeT || -1e9) < 360 * 20) return;
  const ours = S.groups.filter(o => o.monastery && !o.dead && o.monastery.faith === g.faith).length, flock = S.groups.filter(o => !o.dead && o.home && o.faith === g.faith && !o.monastery).length;
  if (ours >= 1 + Math.floor(flock / 4) || rnd(S) > (f.zeal === 'fanatic' ? 0.1 : 0.05)) return;
  const mem = g.members.map(id => S._a.get(id)).filter(Boolean), free = mem.filter(a => vowFree(S, g, a, mem));
  const men = free.filter(a => a.sex === 'm'), women = free.filter(a => a.sex === 'f'), band = (men.length >= women.length ? men : women).sort((a, b) => (b.piety || 0) - (a.piety || 0)).slice(0, 6);
  if (band.length < 3) return;
  // where: by a holy place of the faith within reach, else a quiet spot in the wild a day's walk away
  const p = (S.places || []).filter(p => p.sacred === g.faith && Math.hypot(p.x - g.home.x, p.y - g.home.y) < 400).sort((a, b) => Math.hypot(a.x - g.home.x, a.y - g.home.y) - Math.hypot(b.x - g.home.x, b.y - g.home.y))[0];
  let spot = null, sv = -1e9;
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8, r = p ? 45 + (i % 3) * 20 : 160 + (i % 3) * 40, o = p || g.home, x = clamp(o.x + r * Math.cos(a), 40, 960), y = clamp(o.y + r * Math.sin(a), 40, 960);
    const w = siteWorth(S, g, x, y, g.home); if (!w || !reach(S, g.home.x, g.home.y, x, y)) continue;
    if (S.groups.some(o => o.home && !o.dead && Math.hypot(o.home.x - x, o.home.y - y) < 110)) continue;
    if (w.v > sv) { sv = w.v; spot = { x, y }; }
  }
  if (!spot) return;
  const L = band[0], sex = L.sex, word = sex === 'f' ? ['монахиня', 'монахини', 'монахинь'] : ['монах', 'монаха', 'монахов'];
  const m = createGroup(S, L, band.slice(1), g.id);
  m.monastery = { faith: g.faith, from: g.id, sex, t: S.tick, kind: 'skete' }; m.faith = g.faith; m.chosen = spot; m.motherG = g.id;
  m.name = `Скит ${nameCase(L, 'genitive')}`; if (S.arch && S.arch[m.id]) S.arch[m.id].name = m.name;
  g.sketeT = S.tick; const H = holyStats(S); H.sketes++; H.sketeZeal[f.zeal] = (H.sketeZeal[f.zeal] || 0) + 1;
  const ev = log(S, 'faith', `${L.name} и ещё ${band.length - 1} ${pl(band.length - 1, word[0], word[1], word[2])} уходят из «${g.name}» ставить скит${p ? ` у святого места ${p.name}` : ' в глуши'}`, g.home.x, g.home.y, f.hue, { why: sent([`${f.name} — вера ${FAITH_CHAR.zeal.words[f.zeal]}`, 'самые набожные оставляют мир: без семьи и имущества, в молитве и труде', 'они дают обет: не женятся и детей не рожают']), who: band.map(a => a.id), gs: [g.id, m.id] }).id;
  m.monastery.ev = ev;
  for (const a of band) { a.vow = true; bio(S, a, 'faith', `Даёт обет и уходит из «${g.name}» в скит`, ev); }
}
// the monastery's year: the devout come to it, it gives alms to the hungry of its faith
function monasteryYear(S, g) {
  const H = holyStats(S), M = g.monastery, f = faithOf(S, M.faith); if (!f) return;
  const mem = g.members.map(id => S._a.get(id)).filter(Boolean);
  for (const a of mem) if (!a.vow && a.sex === M.sex && a.faith === M.faith && a.age >= 16 && !a.spouse) a.vow = true;
  // the devout of the faith round about come to take vows
  if (g.members.length < MONK_MAX) {
    for (const o of S.groups) {
      if (o === g || o.dead || !o.home || o.monastery || o.faith !== M.faith || Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y) > 400 || o.members.length < 8) continue;
      const om = o.members.map(id => S._a.get(id)).filter(Boolean);
      const go = om.filter(a => a.sex === M.sex && vowFree(S, o, a, om) && (a.piety || 0) >= 0.8).sort((a, b) => (b.piety || 0) - (a.piety || 0)).slice(0, 2);
      for (const a of go) {
        if (g.members.length >= MONK_MAX || rnd(S) > 0.15) continue;
        join(S, a, g, g.leader); a.vow = true; H.recruits++;
        bio(S, a, 'faith', `Уходит из «${o.name}» в «${g.name}» и даёт обет`);
      }
    }
  }
  // alms: a monastery with grain to spare feeds the hungry villages of its faith
  const spare = g.treasury - g.members.length * 4;
  if (spare > 4) {
    let left = spare * 0.5;
    for (const o of S.groups) {
      if (left < 1 || o === g || o.dead || !o.home || o.faith !== M.faith || o.treasury >= o.members.length * 1.5 || Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y) > 300) continue;
      const give = Math.min(left, o.members.length); left -= give; g.treasury -= give; o.treasury += give; H.alms += give;
      for (const id of o.members) { const a = S._a.get(id); if (a && a.faith === M.faith) a.piety = Math.min(1, (a.piety || 0.5) + 0.03); }
      const OL = S._a.get(o.leader), GL = S._a.get(g.leader); if (OL && GL) bump(OL, GL, 0.1);
      note(S, 'faith', `${M.sex === 'f' ? 'Монахини' : 'Монахи'} «${g.name}» везут хлеб голодным в «${o.name}»`, o.home.x, o.home.y, f.hue, { why: sent([`в «${o.name}» кончается зерно`, 'милостыня — долг обители', 'верующие этого не забудут']), gs: [g.id, o.id] });
    }
  }
}
// the tithe: a share of a village's offerings goes to the monastery of its faith nearby (from offerings)
function holyTithe(S, g, grain) {
  const m = monasteryFor(S, g); if (!m) return;
  const t = grain * 0.3; m.treasury += t; holyStats(S).tithe += t;
}
// the priest's house: the priest keeps a share of the offerings and his word weighs more (from offerings, priestWeight)
function priestHouseShare(S, g, grain) {
  if (!holyOf(g, 'priesthouse')) return;
  const P = g.members.map(id => S._a.get(id)).find(m => m && m.job === 'pray'); if (P) P.wealth += grain * 0.3;
}
// chapels by the pilgrim ways: the faithful of the village that walks it raise one halfway; robbers keep off it
function chapelsYear(S) {
  const H = holyStats(S), chapels = S.groups.flatMap(g => (g.builds || []).filter(b => b.kind === 'chapel' && b.state !== 'ruin'));
  for (const w of S.ways || []) {
    if (w.kind !== 'pilgrim' || w.chapel || w.uses < 3 || w.cells.length < 8) continue;
    // a chapel already stands by this way (raised for another): it serves this one too
    const near = chapels.find(b => wayNear(w, b.x, b.y, 40)); if (near) { w.chapel = near.id; continue; }
    const A = S._g.get(w.a); if (!A || A.dead || !A.home || !A.faith || (A.wood || 0) < BUILD_KINDS.chapel.wood + 4 || rnd(S) > 0.3) continue;
    const pts = wayPts(w); let at = null, taken = null, dry = null;
    // Ф4: on free ground by the way, and reached from the village without a ford; Ж4: beside the trail, not on it
    const free = q => {
      for (const [dx, dy] of [[6, 0], [-6, 0], [0, 6], [0, -6], [9, 0], [-9, 0], [0, 9], [0, -9]]) {
        const c = { kind: 'chapel', x: q.x + dx, y: q.y + dy, angle: 0 };
        if (siteClear(S, A, c, taken ||= fpTaken(S)) && !buildContours(c, 1).some(R => trailUnder(S, R)) && (dry ||= dryApproaches(S))(A.home, c)) return c;
      }
      return null;
    };
    for (let i = Math.floor(pts.length / 2), k = 0; k < pts.length / 2 && !at; k++) for (const j of [i + k, i - k]) { const q = pts[j]; if (q && 'grf'.includes(S.ter[cellAt(q.x, q.y)] || '') && !S.occ[cellAt(q.x, q.y)] && (at = free(q))) break; }
    if (!at || chapels.some(b => Math.hypot(b.x - at.x, b.y - at.y) < 150)) continue;
    A.wood -= BUILD_KINDS.chapel.wood;
    const b = addBuilding(S, A, at, { owner: { type: 'faith', id: A.faith }, way: w.id });
    w.chapel = b.id; H.chapels++; chapels.push(b);
    const f = faithOf(S, A.faith);
    note(S, 'faith', `Паломники из «${A.name}» ставят часовню у тропы: ${w.name}`, at.x, at.y, f ? f.hue : A.hue, { why: sent(['на полпути к святому месту — помолиться и передохнуть', w.robbers ? 'на этой тропе грабили: у часовни разбойники не трогают путников' : '']), gs: [A.id] });
  }
}
// the hostel: the host village is paid for lodging pilgrims, and those who met under its roof grow closer (from pilgrimDay)
function hostelGuest(S, p, a) {
  if (!p || !p.hostel) return false;
  const g = S._g.get(p.hostel.g); if (!g || g.dead || !holyOf(g, 'hostel')) { p.hostel = null; return false; }
  const pay = Math.min(0.5, Math.max(0, a.wealth)); a.wealth -= pay; g.treasury += pay + 0.3; holyStats(S).hostelGuests++;
  return true;
}
// for the observer and the map
function holyView(S, g) {
  if (!g) return null;
  const M = g.monastery, f = M && faithOf(S, M.faith);
  return {
    shrine: g.shrine ? { form: g.shrine.form || shrineForm(S, g), word: SHRINE_FORM[g.shrine.form || shrineForm(S, g)] } : null,
    priestHouse: !!holyOf(g, 'priesthouse'), hostel: !!holyOf(g, 'hostel'),
    chapels: (g.builds || []).filter(b => b.kind === 'chapel' && b.state !== 'ruin').map(b => ({ x: b.x, y: b.y, way: b.way })),
    monastery: M ? { kind: M.kind, word: M.kind === 'monastery' ? 'монастырь' : 'скит', faith: f ? f.name : null, sex: M.sex, monks: g.members.length, from: (S.arch && S.arch[M.from] || {}).name || null } : null,
    tithe: (() => { const m = monasteryFor(S, g); return m ? m.name : null; })(),
    building: g.site && HOLY_WORKS.has(g.site.kind) ? g.site.kind : null
  };
}
