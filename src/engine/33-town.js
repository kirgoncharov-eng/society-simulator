/* ---------- Ж4 (Claude): the village by its elder's plan ---------- */
// A village that kept growing by "the best free place for the next house" looked scattered: every house had its own
// distance from the street and its own turn, the trodden ways ran between and under the houses. A real village of the
// period was laid out by its community: a street with yards of one width along it (the toft-and-croft rows of English
// and the Straßendorf and Angerdorf plans of German villages, Roberts 1996; Hamerow 2002), a green or a square by the
// well, and when one street was full a second one behind and parallel to it, yards back to back. Who keeps the plan is
// a person: the chief or an elder he names, the assembly where the assembly rules, a reeve under a prince. He decides
// where the next street goes and which plot a family gets; his character shows in the plan.
//
// Geometry: the streets run along one axis (u) through the square in the middle of the village (o = g.home). Street k
// lies k * gap across the axis; a lane across the axis through the square joins them. A street holds lots of one width
// on both sides; a house stands on its lot facing the street, its front on one line with its neighbours', its yard
// behind it. Lots are laid when a street is opened or lengthened and kept: they are data, the same on every page.
const TOWN = {
  lot: 16,        // the width of a lot along the street: the widest house (12) and a step on either side
  half: 3,        // half the width of a street
  setback: 3,     // from the edge of the street to the front of a house
  gap: 84,        // between two parallel streets: two rows of yards back to back, 39 deep each
  lane: 4,        // the width of the lane across the streets
  open: 3,        // how many lots each half of a new street holds on either side
  max: 112,       // and how far a street may be lengthened
  more: 32        // a street is lengthened by two lots on each end
};
const ELDER_WORD = { chief: 'староста', monarch: 'тиун', assembly: 'сход' };
function townStats(S) { return S.stats.town || (S.stats.town = { towns: 0, streets: 0, longer: 0, lots: 0, off: 0, commons: 0, commonsOff: 0, elders: 0 }); }
function townable(g) { return !!g.home && (!!g.town || g.planType !== 'hamlets'); }

// the axis of the streets: along the shore where the village lives by the sea, else the way the first street runs
function townAxis(S, g) {
  const plan = planOf(S, g);
  let a = Math.atan2(plan.uy, plan.ux);
  if (g.planType === 'shore' && g.landing && dist(g.landing, g.home) < 140) a = Math.atan2(g.landing.y - g.home.y, g.landing.x - g.home.x) + Math.PI / 2;
  return a;
}
const townAt = (T, k, t, across = 0) => ({ x: T.o.x + T.ux * t - T.uy * (k * TOWN.gap + across), y: T.o.y + T.uy * t + T.ux * (k * TOWN.gap + across) });

function townOf(S, g) {
  if (g.town && g.town.o.x === g.home?.x && g.town.o.y === g.home?.y) return g.town;
  if (!townable(g)) return null;
  const a = townAxis(S, g), sq = g.planType === 'ring' ? 20 : g.planType === 'cluster' ? 14 : 11;
  const T = g.town = { v: 0, o: { x: g.home.x, y: g.home.y }, ux: Math.cos(a), uy: Math.sin(a), sq, streets: [], lots: [], next: 1, elder: null, since: S.tick, word: ELDER_WORD.chief, full: -1e9 };
  townElder(S, g, true);
  townMain(S, g, T, a);
  townStats(S).towns++;
  return T;
}

// the main street: the way the village faces, or, where the land does not allow it, the turn that gives it most lots
function townMain(S, g, T, a) {
  let best = null;
  for (const turn of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4, Math.PI / 8, -Math.PI / 8, 3 * Math.PI / 8, -3 * Math.PI / 8]) {
    T.ux = Math.cos(a + turn); T.uy = Math.sin(a + turn);
    const p = townStreet(S, g, T, 0);
    if (p && (!best || p.lots.length > best.p.lots.length + 3)) best = { p, ux: T.ux, uy: T.uy };
    if (best && best.p.lots.length >= 10) break;
  }
  if (!best) { T.ux = Math.cos(a); T.uy = Math.sin(a); return false; }
  T.ux = best.ux; T.uy = best.uy;
  townCommit(S, g, T, best.p);
  return true;
}
// the halves of street k that can be laid on the land now: each half from the lane outward, a lot at a time
function townReach(S, g, T, k, from, to, dir) {
  const start = k ? TOWN.lane / 2 + 1 : T.sq + 1;
  let end = Math.max(start, from);
  while (end + TOWN.lot <= to) {
    const a = townAt(T, k, dir * end), b = townAt(T, k, dir * (end + TOWN.lot));
    if (!lineOnLand(S, a, b) || !usable(S, cellAt(b.x, b.y), g) || riverDist(S, b.x, b.y) < 14) break;
    end += TOWN.lot;
  }
  return end;
}
// a street to open (k new) or to lengthen (k open): its new ends and the lots it would bring
function townStreetForestCells(T, plan) {
  const { k, lo, hi } = plan;
  const rects = [fpSegment(townAt(T, k, -lo), townAt(T, k, hi), TOWN.half * 2)];
  if (k && !plan.longer) rects.push(fpSegment(townAt(T, k - Math.sign(k), 0), townAt(T, k, 0), TOWN.lane));
  return settlementForestCells(rects);
}
function townStreet(S, g, T, k, longer = false) {
  const st = T.streets.find(s => s.k === k);
  let plan;
  if (!st) {
    if (k) { // the lane must reach it across dry ground
      const a = townAt(T, k - Math.sign(k), 0), b = townAt(T, k, 0);
      if (!lineOnLand(S, a, b) || !usable(S, cellAt(b.x, b.y), g)) return null;
    }
    const open = (k ? TOWN.lane / 2 + 1 : T.sq + 1) + TOWN.open * TOWN.lot;
    const lo = townReach(S, g, T, k, 0, open, -1), hi = townReach(S, g, T, k, 0, open, 1);
    const lots = townLots(S, g, T, k, 0, lo, 0, hi);
    plan = { k, lo, hi, lots };
  } else {
    if (!longer) return null;
    const lo = townReach(S, g, T, k, st.lo, Math.min(TOWN.max, st.lo + TOWN.more), -1), hi = townReach(S, g, T, k, st.hi, Math.min(TOWN.max, st.hi + TOWN.more), 1);
    plan = { k, lo, hi, lots: townLots(S, g, T, k, st.lo, lo, st.hi, hi), longer: true };
  }
  if (!plan.lots.length) return null;
  plan.forestCells = townStreetForestCells(T, plan);
  for (const c of plan.forestCells) if (settlementForestBlocked(S, g, c)) return null;
  return plan;
}
// the lots between the old and the new ends of both halves of street k, both sides; a lot is kept only where a house
// and its yard would stand on dry ground away from the river
function townLots(S, g, T, k, lo0, lo, hi0, hi) {
  const out = [], start = k ? TOWN.lane / 2 + 1 : T.sq + 1;
  for (const [dir, from, to] of [[-1, lo0, lo], [1, hi0, hi]]) {
    for (let t = start; t + TOWN.lot <= to; t += TOWN.lot) {
      if (t + TOWN.lot <= from) continue;
      for (const s of [1, -1]) {
        const lot = { k, s, t: dir * (t + TOWN.lot / 2) };
        if (townLotLand(S, g, T, lot)) out.push(lot);
      }
    }
  }
  return out;
}
function townLotLand(S, g, T, lot) {
  const front = TOWN.half + TOWN.setback, back = TOWN.gap / 2 - 2, w = TOWN.lot / 2 - 1;
  for (const [u, v] of [[-w, front], [w, front], [-w, back], [w, back], [0, (front + back) / 2]]) {
    const p = townAt(T, lot.k, lot.t + u, lot.s * v);
    // the beach stays free for the boats, the landing and the pier
    if (!siteLand(S, p.x, p.y) || S.ter[cellAt(p.x, p.y)] === 'b' || riverDist(S, p.x, p.y) < 16 || !usable(S, cellAt(p.x, p.y), g)) return false;
  }
  return true;
}
function townCommit(S, g, T, plan) {
  let st = T.streets.find(s => s.k === plan.k);
  if (!st) { st = { k: plan.k, lo: plan.lo, hi: plan.hi, t: S.tick, by: T.elder }; T.streets.push(st); }
  else { st.lo = plan.lo; st.hi = plan.hi; }
  for (const l of plan.lots) T.lots.push({ id: T.next++, k: l.k, s: l.s, t: l.t, at: S.tick, by: T.elder, held: null });
  T.v++;
  S.townV = (S.townV || 0) + 1;
  S.navV++; // the walks by the new street
  // the old single street of the village is the main street now: gates in a palisade and the street score follow it
  const m = T.streets.find(s => s.k === 0);
  if (m && g.plan) g.plan.street = { a: townAt(T, 0, -m.lo), b: townAt(T, 0, m.hi), width: TOWN.half * 2 };
  clearSettlementForest(S, g, plan.forestCells, 'улицу', townAt(T, plan.k, 0));
  const Z = townStats(S); Z.lots += plan.lots.length; if (plan.longer) Z.longer++; else Z.streets++;
  T.side = townSide(S, g, T);
}
// where the next street will go: the side with more lots to give (not the water's side by the shore); the land for it
// is kept from the fields, the rest round the village is ploughed up to the yards
function townSide(S, g, T) {
  const ks = T.streets.map(s => s.k);
  const sea = g.planType === 'shore' && g.landing ? (g.landing.x - T.o.x) * -T.uy + (g.landing.y - T.o.y) * T.ux : 0;
  let best = null, most = 0;
  for (const k of [Math.max(...ks) + 1, Math.min(...ks) - 1]) {
    if (Math.abs(k) > 3 || (sea && Math.sign(k) === Math.sign(sea))) continue;
    const p = townStreet(S, g, T, k), n = p ? p.lots.length : 0;
    if (n > most) { most = n; best = k; }
  }
  return best;
}

// who keeps the plan: the assembly where it rules; else the chief, or the elder he names — the oldest of the first
// people of the village who is not the chief himself, when there is one of fifty and more
function townElder(S, g, quiet = false) {
  const T = g.town; if (!T) return;
  const word = ELDER_WORD[g.gov] || ELDER_WORD.chief;
  if (g.gov === 'assembly') {
    if (T.elder !== null || T.word !== word) { T.elder = null; T.word = word; T.since = S.tick; }
    return;
  }
  const cur = T.elder && S._a.get(T.elder);
  if (cur && cur.group === g.id && T.word === word) return;
  const L = S._a.get(g.leader);
  let best = null;
  for (const id of g.members) {
    const a = S._a.get(id);
    if (!a || a === L || a.age < 50 || (a.status || 0) < 2) continue;
    if (!best || a.status + a.age / 40 > best.status + best.age / 40 || (a.status + a.age / 40 === best.status + best.age / 40 && a.id < best.id)) best = a;
  }
  const E = best || L;
  if (!E) return;
  const was = cur;
  T.elder = E.id; T.word = word; T.since = S.tick; townStats(S).elders++;
  if (quiet || !g.houses.some(h => !h.ruined)) return;
  note(S, 'plan', `${E === L ? (g.gov === 'monarch' ? 'Князь' : 'Вождь') : word[0].toUpperCase() + word.slice(1)} ${E.name} теперь ведёт план «${g.name}»`, g.home.x, g.home.y, g.hue, {
    why: sent([was ? `прежде план вёл ${was.name}` : '', E === L ? 'деревня невелика: где кому строиться, решает сам вождь' : `${E.name} — из первых людей деревни, ${Math.floor(E.age)} ${pl(Math.floor(E.age), 'год', 'года', 'лет')}`, 'новые дворы встают там, где он отведёт участок; поставленные дома остаются на своих местах']),
    who: [E.id], gs: [g.id]
  });
}
// the elder's choice when the open streets are full: a new street behind the last one, or the old ones made longer.
// Most keep the village close and open a new street; one who seeks power (ambition) makes the main street long and
// grand first. Nothing is tried again for a year once nothing could be laid.
function townGrow(S, g) {
  const T = townOf(S, g); if (!T || S.tick - T.full < 360) return false;
  const E = T.elder && S._a.get(T.elder), grand = !!E && E.ambition > 0.7;
  if (!T.streets.length) { if (!townMain(S, g, T, townAxis(S, g))) { T.full = S.tick; return false; } return true; }
  const ks = T.streets.map(s => s.k), opts = [];
  const sea = g.planType === 'shore' && g.landing ? (g.landing.x - T.o.x) * -T.uy + (g.landing.y - T.o.y) * T.ux : 0; // which side the water is on
  for (const k of [Math.max(...ks) + 1, Math.min(...ks) - 1]) {
    if (Math.abs(k) > 3 || (sea && Math.sign(k) === Math.sign(sea))) continue;
    const p = townStreet(S, g, T, k); if (p) opts.push({ p, v: townFree(S, g, T, p.lots) * (grand ? 0.6 : 1) * (k === T.side ? 1.25 : 1) });
  }
  for (const s of T.streets) {
    const p = townStreet(S, g, T, s.k, true); if (p) opts.push({ p, v: townFree(S, g, T, p.lots) * (grand && !s.k ? 1.4 : 0.55) });
  }
  opts.sort((a, b) => b.v - a.v || a.p.k - b.p.k);
  if (!opts.length || opts[0].v < 2) { T.full = S.tick; return false; }
  const { p } = opts[0];
  townCommit(S, g, T, p);
  const n = T.streets.length, who = E ? `${T.word[0].toUpperCase() + T.word.slice(1)} ${E.name}` : 'Сход';
  log(S, 'plan', p.longer ? `${who} удлиняет ${p.k ? 'улицу' : 'главную улицу'} «${g.name}»` : `${who} прокладывает в «${g.name}» ${['', 'вторую', 'третью', 'четвёртую', 'пятую', 'шестую', 'седьмую'][n - 1] || 'новую'} улицу`, townAt(T, p.k, 0).x, townAt(T, p.k, 0).y, g.hue, {
    why: sent([`свободных участков на старых улицах не осталось, а семей без двора прибавляется`, p.longer ? (grand && !p.k ? 'главная улица должна быть длинной и людной, как у сильных' : 'за деревней нет места под новую улицу') : 'новая улица идёт за дворами прежней, огороды спина к спине: деревня остаётся тесной и до колодца близко', `отведено ${p.lots.length} ${pl(p.lots.length, 'участок', 'участка', 'участков')}`]),
    who: E ? [E.id] : undefined, gs: [g.id]
  });
  return true;
}
// how many of these lots a house could take now
function townFree(S, g, T, lots) { const taken = fpTakenCached(S); return lots.filter(l => townLotSite(S, g, T, l, 10, 10, taken)).length; }

// a house (width w, depth d) on lot l: its front on the street's line, its door toward the street; null if the lot
// is taken or its ground is not free now
function townLotSite(S, g, T, l, w = 10, d = 10, taken = fpTakenCached(S)) {
  const front = TOWN.half + TOWN.setback, at = townAt(T, l.k, l.t, l.s * (front + d / 2));
  const frontage = townAt(T, l.k, l.t), entrance = townAt(T, l.k, l.t, l.s * (front - 1));
  const p = { x: at.x, y: at.y, angle: Math.atan2(T.uy, T.ux), entrance, frontage, lot: l.id };
  if (!fpClear(S, [fpRect(p.x, p.y, w, d, p.angle, FP_GAP)], { taken })) return null;
  if (!plotOk(S, g, p)) return null;
  return p;
}
function lotOf(T, id) { return T && id ? T.lots.find(l => l.id === id) : null; }
function townLotFree(g, l) { if (!l.held) return true; const h = houseOf(g, l.held); return !h; }
// the plots a new house may take: the elder gives the free lots in order from the square, so the streets fill up
// from the middle and the village stays close; kin, newcomers and the chief's people (Б8) choose among the next few.
// When none is left, the elder lays more.
const TOWN_CHOICE = 6;
const townRank = l => Math.abs(l.t) + Math.abs(l.k) * TOWN.gap * 0.8;
function townCandidates(S, g) {
  const T = townOf(S, g); if (!T) return [];
  const taken = fpTakenCached(S), out = [];
  for (let round = 0; round < 2 && !out.length; round++) {
    const order = T.lots.filter(l => townLotFree(g, l)).sort((a, b) => townRank(a) - townRank(b) || a.id - b.id);
    for (const l of order) {
      const p = townLotSite(S, g, T, l, 10, 10, taken);
      if (p && !houseForestBlocked(S, g, p) && out.push(p) >= TOWN_CHOICE) break;
    }
    if (!out.length && !townGrow(S, g)) break;
  }
  if (!out.length) townStats(S).off++;
  return out;
}
// a house built on a lot holds it: the lot remembers whom the elder gave it to
function townHold(S, g, h) {
  const T = g.town, l = lotOf(T, h.lot); if (!l) return;
  const E = T.elder && S._a.get(T.elder);
  l.held = h.id; l.at = S.tick; l.by = T.elder; l.word = T.word; l.byName = E ? E.name : T.word === 'сход' ? 'сход' : null;
}

// the common buildings of the village: those of its middle face the square; a smithy or a tavern takes the last lots of a
// street; the rest the next free lots. A building wider than a lot takes two or three lots side by side.
const TOWN_COMMON = { granary: 'center', shrine: 'center', priesthouse: 'center', hall: 'center', hostel: 'road', workshop: 'road', smithy: 'edge', tavern: 'edge' };
function townSite(S, g, kind) {
  const T = townOf(S, g), where = TOWN_COMMON[kind]; if (!T || !where) return null;
  const K = BUILD_KINDS[kind], [w, d] = K.fp, span = Math.ceil((w + 2) / TOWN.lot), taken = fpTakenCached(S);
  const front = TOWN.half + TOWN.setback, angle = Math.atan2(T.uy, T.ux), dry = dryApproaches(S);
  const order = T.lots.slice().sort((a, b) => {
    const da = Math.abs(a.t) + Math.abs(a.k) * TOWN.gap, db = Math.abs(b.t) + Math.abs(b.k) * TOWN.gap;
    return (where === 'edge' ? db - da : da - db) || a.id - b.id;
  });
  for (const l of order) {
    // the lots side by side outward from this one on the same street and side
    const dir = Math.sign(l.t), row = [l];
    for (let i = 1; i < span; i++) { const n = T.lots.find(o => o.k === l.k && o.s === l.s && Math.abs(o.t - (l.t + dir * i * TOWN.lot)) < 0.5); if (n) row.push(n); }
    if (row.length < span || row.some(o => !townLotFree(g, o))) continue;
    const t = (row[0].t + row.at(-1).t) / 2, at = townAt(T, l.k, t, l.s * (front + d / 2));
    const st = { kind, x: at.x, y: at.y, angle, entrance: townAt(T, l.k, t, l.s * (front - 1)), frontage: townAt(T, l.k, t), prog: 0, need: K.need, lots: row.map(o => o.id) };
    if (!fpClear(S, [fpRect(st.x, st.y, w, d, angle, FP_GAP)], { taken }) || !plotOk(S, g, st, Math.ceil(Math.min(8, Math.min(w, d) / 2 + 1)))) continue;
    if (!dry(g.home, st.entrance)) continue;
    townStats(S).commons++;
    return st;
  }
  townStats(S).commonsOff++;
  return null;
}
// a well on the square, where the ground holds water; the square of a ring village is the cattle pen and has none
function townWell(S, g) {
  const T = townOf(S, g); if (!T || g.planType === 'ring') return null;
  const K = BUILD_KINDS.well, taken = fpTakenCached(S), angle = Math.atan2(T.uy, T.ux);
  let best = null;
  for (const [u, v] of [[0, 0], [T.sq * 0.5, 0], [-T.sq * 0.5, 0], [0, T.sq * 0.5], [0, -T.sq * 0.5]]) {
    const p = townAt(T, 0, u, v), ok = wellOk(S, p.x, p.y);
    if (ok < 0.5 || (best && ok <= best.ok)) continue;
    if ((g._buildingViews?.well || []).some(b => dist(p, b) < 45)) continue;
    if (!fpClear(S, [fpRect(p.x, p.y, K.fp[0], K.fp[1], angle, FP_GAP)], { taken })) continue;
    best = { ok, st: { kind: 'well', x: p.x, y: p.y, angle, prog: 0, need: K.need } };
  }
  return best ? best.st : null;
}
// is this point within the yards and streets of the village (no trail is drawn there); with `ahead`, also within the
// ground the elder keeps for the next street on either side and for the ends of the streets to grow (no field is laid
// there: fields that hug the first street would leave the village nowhere to grow but the far edge)
function townReserved(g, p, margin = 0, ahead = false) {
  const T = g.town; if (!T) return false;
  const x = p.x - T.o.x, y = p.y - T.o.y, along = x * T.ux + y * T.uy, across = -x * T.uy + y * T.ux;
  if (Math.hypot(x, y) < T.sq + margin) return true;
  for (const s of T.streets) {
    if (along < -s.lo - margin || along > s.hi + margin) continue;
    if (Math.abs(across - s.k * TOWN.gap) <= TOWN.gap / 2 + margin) return true;
  }
  // the land of the next street on its one side, as long as the streets are now (Ж4: more kept back pushed the
  // fields out past the fords)
  if (ahead && T.streets.length && T.side != null) {
    const reach = Math.max(TOWN.lane / 2 + 1 + TOWN.open * TOWN.lot, ...T.streets.map(s => Math.max(s.lo, s.hi)));
    if (Math.abs(along) <= reach + margin && Math.abs(across - T.side * TOWN.gap) <= TOWN.gap / 2 + margin) return true;
  }
  const ks = T.streets.map(s => s.k);
  return Math.abs(along) <= TOWN.lane / 2 + margin && across >= Math.min(...ks) * TOWN.gap - margin && across <= Math.max(...ks) * TOWN.gap + margin;
}
// Ж4: walking in a village laid out by plan. A walk that starts or ends in the yards and streets of a village goes
// from the door out to its street, along the street and the lane across the streets, and leaves the village where a
// street ends nearest to where it is going; outside it goes on as any walk does.
function townAtPoint(S, p) {
  let M = S._townCells;
  if (!M || M.v !== S.townV) {
    M = S._townCells = { v: S.townV, cells: new Map() };
    for (const g of S.groups) {
      const T = g.town;
      if (!T || !T.streets.length || g.dead || !g.home || T.o.x !== g.home.x || T.o.y !== g.home.y) continue;
      const r = Math.max(...T.streets.map(s => Math.max(s.lo, s.hi))) + Math.max(...T.streets.map(s => Math.abs(s.k))) * TOWN.gap + TOWN.gap;
      for (let j = Math.max(0, Math.floor((T.o.y - r) / CS)); j <= Math.min(N - 1, Math.floor((T.o.y + r) / CS)); j++)
        for (let i = Math.max(0, Math.floor((T.o.x - r) / CS)); i <= Math.min(N - 1, Math.floor((T.o.x + r) / CS)); i++)
          if (townReserved(g, { x: (i + 0.5) * CS, y: (j + 0.5) * CS }, CS)) (M.cells.get(j * N + i) || M.cells.set(j * N + i, []).get(j * N + i)).push(g);
    }
  }
  // a village that died or left its place since the cells were laid keeps no streets (it may not have bumped townV)
  for (const g of M.cells.get(cellAt(p.x, p.y)) || []) if (!g.dead && g.home && g.town && g.town.o.x === g.home.x && g.town.o.y === g.home.y && townReserved(g, p, 2)) return g;
  return null;
}
// where on its streets a point is: the nearest open street and the spot on it
function townPlace(T, p) {
  const x = p.x - T.o.x, y = p.y - T.o.y, along = x * T.ux + y * T.uy, across = -x * T.uy + y * T.ux;
  let best = null;
  for (const s of T.streets) {
    const t = clamp(along, -s.lo, s.hi), d = Math.abs(across - s.k * TOWN.gap) + Math.abs(along - t);
    if (!best || d < best.d) best = { k: s.k, t, d };
  }
  return best;
}
// the turns of a walk along the streets from one spot to another: along the first street to the lane, across, along
function townTurns(T, a, b) {
  if (a.k === b.k) return [townAt(T, a.k, a.t), townAt(T, b.k, b.t)];
  return [townAt(T, a.k, a.t), townAt(T, a.k, 0), townAt(T, b.k, 0), townAt(T, b.k, b.t)];
}
const townLength = (a, b) => a.k === b.k ? Math.abs(a.t - b.t) : Math.abs(a.t) + Math.abs(a.k - b.k) * TOWN.gap + Math.abs(b.t);
// the street end by which to leave a village for point q (or come into it from q)
function townGate(T, at, q) {
  let best = null;
  for (const s of T.streets) for (const t of [-s.lo, s.hi]) {
    const end = { k: s.k, t }, p = townAt(T, s.k, t), v = townLength(at, end) + dist(p, q);
    if (!best || v < best.v) best = { end, v };
  }
  return best.end;
}
function townWalk(S, start, end, from, to) {
  const inner = (g, a, b) => { const T = g.town, pa = townPlace(T, a), pb = townPlace(T, b); return pa && pb ? [a, ...townTurns(T, pa, pb), b] : null; };
  let points;
  if (from && from === to) points = inner(from, start, end);
  else {
    const T0 = from && from.town, T1 = to && to.town;
    const exit = T0 && townGate(T0, townPlace(T0, start), end), entry = T1 && townGate(T1, townPlace(T1, end), start);
    const head = T0 ? inner(from, start, townAt(T0, exit.k, exit.t)) : [start];
    const tail = T1 ? inner(to, townAt(T1, entry.k, entry.t), end) : [end];
    if (!head || !tail) return null;
    // many walks leave by the same street end for the same field: the way between is kept until the ground changes
    let cache = S._townRoutes;
    if (!cache || cache.nav !== S.navV || cache.wall !== S.wallV) cache = S._townRoutes = { nav: S.navV, wall: S.wallV, routes: new Map() };
    const a = head.at(-1), b = tail[0], key = a.x + ',' + a.y + ',' + b.x + ',' + b.y;
    let middle = cache.routes.get(key);
    if (middle === undefined) {
      middle = walkGrid(S, a, b);
      if (cache.routes.size >= 8192) cache.routes.clear();
      cache.routes.set(key, middle);
    }
    if (!middle) return null;
    points = head.concat(middle.slice(1, -1), tail);
  }
  if (!points) return null;
  const out = [points[0]];
  for (const p of points.slice(1)) if (dist(p, out.at(-1)) > 0.01) out.push(p);
  // the streets were laid on dry land and a door opens on its own street: only a palisade (its own or a neighbour's)
  // can stand across the way
  // the last step from a street to a door, a pier or a field gate goes straight: it must be on ground one can walk now
  const costs = navigationCosts(S);
  for (let i = 1; i < out.length; i++) if (visitLine(out[i - 1], out[i], CS, N, c => costs[c] > 0) === false) return null;
  const walled = t => t?.town && S.groups.some(o => o.fortifications?.length && o.home && dist(o.home, t.town.o) < 260);
  if (walled(from) || walled(to)) {
    const walls = wallCells(S);
    for (let i = 1; i < out.length; i++) if (!Number.isFinite(walkingChord(S, out[i - 1], out[i], costs, walls))) return null;
  }
  return out.length > 1 ? out : null;
}
// does a building of radius r at p reach into a lot, a street or the square (what is not built by the plan keeps off)
function townLotHit(g, p, r = 0) {
  const T = g.town; if (!T || !T.streets.length) return false;
  const x = p.x - T.o.x, y = p.y - T.o.y, along = x * T.ux + y * T.uy, across = -x * T.uy + y * T.ux;
  if (Math.hypot(x, y) < T.sq + r) return true;
  for (const s of T.streets) if (along >= -s.lo - r && along <= s.hi + r && Math.abs(across - s.k * TOWN.gap) < TOWN.half + r) return true;
  const ks = T.streets.map(s => s.k);
  if (Math.abs(along) < TOWN.lane / 2 + r && across >= Math.min(...ks) * TOWN.gap - r && across <= Math.max(...ks) * TOWN.gap + r) return true;
  for (const l of T.lots) {
    const off = (across - l.k * TOWN.gap) * l.s;
    if (Math.abs(along - l.t) < TOWN.lot / 2 + r && off > TOWN.half - r && off < TOWN.gap / 2 - 2 + r) return true;
  }
  return false;
}
// may a field, a clearing, a coppice or an orchard take the cell around p: not within any village's yards and streets,
// nor on the ground kept for its next street
function townKeepsOut(S, p) {
  for (const o of S.groups) if (o.town && o.home && !o.dead && Math.abs(o.home.x - p.x) < 420 && Math.abs(o.home.y - p.y) < 420 && townReserved(o, p, 10, true)) return true;
  return false;
}
// the plan for the maps and the walkers: the streets, the lane across them and the square
function townLayout(S, g) {
  const T = townOf(S, g), prev = g.geometry;
  if (prev?.town === T.v && prev.type === (g.planType || 'street')) return prev;
  return g.geometry = townGeometry(g);
}
// the same, read without writing anything (for the page)
function townGeometry(g) {
  const T = g.town;
  if (!T.streets.length) return { type: g.planType || 'street', since: g.planSince || 0, phase: 0, town: T.v, center: { ...T.o }, angle: Math.atan2(T.uy, T.ux), landing: g.landing || null, paths: [], row: [], common: null };
  const paths = T.streets.map(s => ({ kind: s.k ? 'lane' : 'street', points: [townAt(T, s.k, -s.lo), townAt(T, s.k, s.hi)], width: TOWN.half * 2, k: s.k }));
  const ks = T.streets.map(s => s.k), k0 = Math.min(...ks), k1 = Math.max(...ks);
  if (k1 > k0) paths.push({ kind: 'lane', points: [townAt(T, k0, 0), townAt(T, k1, 0)], width: TOWN.lane, cross: true });
  return {
    type: g.planType || 'street', since: g.planSince || 0, phase: T.v, town: T.v, center: { ...T.o }, angle: Math.atan2(T.uy, T.ux),
    landing: g.landing || null, paths, row: [], common: { ...T.o, radius: T.sq, kind: g.planType === 'ring' ? 'pen' : 'green' }
  };
}
// for the observer: who keeps the plan, since when, how many streets and lots
function townView(S, g) {
  const T = g?.town; if (!T) return null;
  const E = T.elder && S._a.get(T.elder);
  const held = T.lots.filter(l => !townLotFree(g, l)).length;
  return { keeper: E ? E.name : null, keeperId: E ? E.id : null, word: T.word, since: T.since, streets: T.streets.length, lots: T.lots.length, held, free: T.lots.length - held };
}
// Ж4: everything the page shows when a house is clicked — who lives there, whose it is, who gave the plot and who built it
function houseView(S, gid, hid) {
  const g = S._g.get(gid), h = g && houseOf(g, hid); if (!h) return null;
  const owner = h.owner && S._a.get(h.owner);
  const live = g.members.map(id => S._a.get(id)).filter(a => a && a.house === h.id);
  const rel = a => {
    if (!owner || a === owner) return a === owner ? (a.sex === 'f' ? 'хозяйка' : 'хозяин') : '';
    if (a.id === owner.spouse) return a.sex === 'f' ? 'жена' : 'муж';
    if (a.mother === owner.id || a.father === owner.id) return a.sex === 'f' ? 'дочь' : 'сын';
    if (owner.mother === a.id || owner.father === a.id) return a.sex === 'f' ? 'мать' : 'отец';
    if (a.spouse && S._a.get(a.spouse) && (S._a.get(a.spouse).mother === owner.id || S._a.get(a.spouse).father === owner.id)) return a.sex === 'f' ? 'невестка' : 'зять';
    if ((a.mother && a.mother === owner.mother) || (a.father && a.father === owner.father)) return a.sex === 'f' ? 'сестра' : 'брат';
    return a.lodger ? 'постоялец' : 'родня';
  };
  const people = live.map(a => ({ id: a.id, name: a.name, age: Math.floor(a.age), sex: a.sex, role: rel(a), job: a.job || null })).sort((a, b) => (b.role.startsWith('хозя') - a.role.startsWith('хозя')) || b.age - a.age);
  const kids = S.kids.filter(k => k.g === g.id && live.some(a => a.id === k.mo || a.id === k.fa)).length;
  const l = lotOf(g.town, h.lot);
  const ev = S.events.filter(e => e.gs && e.gs.includes(g.id) && e.who && e.who.some(id => live.some(a => a.id === id) || id === h.owner)).slice(0, 6).map(e => ({ id: e.id, t: e.t, text: e.text }));
  return {
    id: h.id, village: g.name, ...yardView(S, g, h), owner: owner ? owner.name : null, ownerId: owner ? owner.id : null,
    people, kids, lot: l ? { id: l.id, street: l.k, given: l.at, by: l.byName || null, word: l.word || null } : null,
    events: ev
  };
}
