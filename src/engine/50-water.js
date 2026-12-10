/* ---------- water: springs, river, wells, drought, dirty water ---------- */
function springsInit(S) {
  S.springs = [];
  const cand = [];
  for (let c = 0; c < N * N; c++) {
    const t = S.ter[c]; if (t === 'w' || t === 'h' || t === 's' || t === 'b') continue;
    const cx = c % N, cy = (c / N) | 0; let hill = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = cx + dx, y = cy + dy; if (x >= 0 && y >= 0 && x < N && y < N && S.ter[y * N + x] === 'h') hill++; }
    if (hill >= 2) cand.push(c);
  }
  for (let t = 0; t < 400 && S.springs.length < 9 && cand.length; t++) {
    const c = cand[Math.floor(rnd(S) * cand.length)], x = (c % N) * CS + 10, y = ((c / N) | 0) * CS + 10;
    if (S.springs.some(p => Math.hypot(p.x - x, p.y - y) < 140) || riverDist(S, x, y) < 120) continue;
    const big = rnd(S) < 0.35;
    const perennial = !S.river && S.springs.length < 3;
    S.springs.push({ id: S.nextId++, c, x, y, big: big || perennial, perennial, dry: false });
  }
  // Lowland aquifers can feed springs where the coarse grid has few hillside cells.
  const min = S.river ? 2 : 3;
  while (S.springs.length < min) {
    let c = -1, x, y, best = -Infinity;
    for (let i = 0; i < N * N; i++) {
      if (!'rfgm'.includes(S.ter[i])) continue;
      const px = (i % N) * CS + 10, py = ((i / N) | 0) * CS + 10;
      const spacing = Math.min(riverDist(S, px, py), ...S.springs.map(p => Math.hypot(p.x - px, p.y - py)));
      const score = Math.min(spacing, 350) - Math.hypot(px - S.isle.x, py - S.isle.y) * 0.3 + (S.ter[i] === 'r' ? 30 : 0);
      if (score <= best || spacing < 140) continue;
      best = score; c = i; x = px; y = py;
    }
    if (c < 0) break;
    S.springs.push({ id: S.nextId++, c, x, y, big: true, perennial: !S.river, dry: false });
  }
}
function wellOk(S, x, y) { const t = S.ter[cellAt(x, y)], rd = riverDist(S, x, y); return t === 'r' || t === 'm' || rd < 160 ? 0.95 : t === 'g' ? 0.6 : t === 'f' ? 0.55 : 0.25; }
function waterSrc(S, g) {
  const o = g.home; let best = null, bd = 1e9;
  for (const well of g._buildingViews.well) {
    if (well.dry) continue;
    const d = dist(o, well);
    if (d < bd) { bd = d; best = { x: well.x, y: well.y, kind: 'well', id: well.id }; }
  }
  for (const sp of S.springs || []) { if (sp.dry || !springOpen(sp, g)) continue; const d = Math.hypot(sp.x - o.x, sp.y - o.y); if (d < bd && reach(S, o.x, o.y, sp.x, sp.y)) { bd = d; best = { x: sp.x, y: sp.y, kind: 'spring', id: sp.id }; } }
  const r = S.river; if (r) { const k = clamp(Math.round((o.y + 20) / 20), 0, r.length - 1), rx = r[k][0], bx = rx + (o.x < rx ? -22 : 22), d = Math.abs(o.x - bx); if (d < bd && reach(S, o.x, o.y, bx, o.y)) { bd = d; best = { x: bx, y: o.y, kind: 'river' }; } }
  if (best) best.d = bd;
  return best;
}
function wellForCarrier(S, g, a) {
  const first = g.wsrc;
  if (first.kind !== 'well' || g._buildingViews.well.length < 2) return first;
  const home = houseOf(g, a.house) || g.home;
  let best = first, distance = dist(home, first);
  for (const well of g._buildingViews.well) {
    if (well.dry) continue;
    const d = dist(home, well);
    if (d < distance && reach(S, home.x, home.y, well.x, well.y)) { distance = d; best = well; }
  }
  return best;
}
function waterMonth(S) {
  const yr = Math.floor(S.tick / 360), dr = S.tick < (S.drought || 0) && seasonOf(S.tick, S.climate) >= 1;
  for (const sp of S.springs || []) { const was = sp.dry; sp.dry = dr && !sp.perennial && (!sp.big || sp.dry || rnd(S) < 0.08); if (!dr) sp.dry = false; sp.justDried = !was && sp.dry; }
  for (const g of S.groups) {
    if (!g.home || g.dead) continue;
    const wells = g._buildingViews.well;
    for (const well of wells) {
      well.dry = dr && well.depth < 1 && (well.dryRoll ??= rnd(S)) < 0.45;
      if (!dr) well.dryRoll = undefined;
    }
    const src = waterSrc(S, g), n = g.members.length;
    g.wsrc = src; g.wd = src ? src.d : 9999;
    g.wNeed = src ? Math.round(n * clamp((src.d - 30) / 480, 0, 0.35) * ((g.pots || 0) >= n * 0.5 ? 0.8 : 1)) : Math.ceil(n * 0.4);
    if (src && src.kind === 'river') { let up = 0; for (const o of S.groups) if (o !== g && o.home && o.wsrc && o.wsrc.kind === 'river' && o.home.y < g.home.y && g.home.y - o.home.y < 260 && Math.abs(o.home.x - g.home.x) < 200) up += o.members.length; g.dirty = Math.min(1.5, up / 90); }
    else if (src && src.kind === 'well') {
      const well = wells.find(b => b.id === src.id), available = wells.filter(b => !b.dry).length;
      g.dirty = Math.min(1.2, Math.max(0, (n / available - 22) / 40) + (S.tick - well.built) / (360 * 120));
    }
    else g.dirty = 0;
    if (!src || g.wd > 600) { g.thirst = (g.thirst || 0) + 1; if (g.thirst === 2 && (g.thirstLog || 0) < yr) { g.thirstLog = yr + 2; log(S, 'thirst', `В «${g.name}» нет воды`, g.home.x, g.home.y, g.hue, { why: sent([dr ? 'засуха: ближние родники пересохли' : 'поблизости нет ни реки, ни родника', g.well ? 'колодец пересох' : 'колодца нет', 'люди слабеют от жажды и думают, куда уйти']), gs: [g.id] }); } }
    else g.thirst = 0;
    if (g.wNeed > 0 && (g.wGot || 0) < g.wNeed) g.wShort = (g.wShort || 0) + 1; else g.wShort = 0;
    // wells
    if (!g.site && g.wood >= BUILD_KINDS.well.wood && (g.wTry || 0) < S.tick && constructionSeason(S, g) === 'open') {
      if (!wells.length && n >= 5 && g.wd > 110 && S._a.has(g.leader)) {
        if (beginSite(S, g, placeBy(S, g, 'well'))) {
          g.wTry = S.tick + 360 * 4;
          jobs(S, g, false);
        }
      } else if (wells.length === 1 && n >= 12) {
        const first = wells[0], houses = livingHouses(g);
        const far = houses.reduce((best, house) => dist(house, first) > dist(best, first) ? house : best, g.home);
        const crowded = n >= 28 && houses.length >= 4;
        if (dist(far, first) > 65 || crowded) {
          if (beginSite(S, g, placeBy(S, g, 'well', far))) {
            g.wTry = S.tick + 360 * 4;
            jobs(S, g, false);
          }
        }
      }
    }
  }
  // drought conflicts over shared springs
  if (dr) for (const sp of S.springs || []) { const users = S.groups.filter(g => g.wsrc && g.wsrc.id === sp.id); for (let i = 0; i < users.length; i++) for (let j = i + 1; j < users.length; j++) { const k = key(users[i].id, users[j].id); S.hostility[k] = Math.min(2, (S.hostility[k] || 0) + 0.06); } }
}
function droughtYear(S) {
  if (S.tick < (S.drought || 0)) return;
  if (rnd(S) < (S.climate === 'south' ? 0.17 : 0.07)) {
    S.drought = S.tick + 360; S.stats.droughts = (S.stats.droughts || 0) + 1;
    log(S, 'drought', 'Засушливый год: дождей нет, родники пересыхают', undefined, undefined, 30, { why: sent([
      'Малые родники уйдут до осени, мелкие колодцы тоже',
      S.river ? 'река обмелеет, броды станут безопаснее' : 'воду придётся носить от постоянных родников',
      'урожай упадёт, а деревни у одного родника могут ссориться из-за воды'
    ]) });
  }
}

