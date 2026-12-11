/* ---------- Б1: the yard and the house — a house fits its family, ages, is mended, rebuilt and divided ---------- */
// A house is built for a family: a dugout for the poor and the lone, a cottage for a couple with children, a longhouse with
// the byre under one roof for a big household, a hall for the ruler's family in a big village. A post-built house rots at the
// ground in one or two generations (Hamerow 2002; Wharram Percy): it is mended, and when it is old it is built anew on the
// same yard, a few steps aside, to fit the family as it is then. A family that has grown builds on an extra room. Wealthy
// yards add a store-room, a byre where there is a herd, a wattle fence where land is private. Where the village's custom is
// to share an inheritance, a married child builds in the parents' yard, and the yards of a line stand together.
// Sizes are a width along the street and a depth away from it, in the plan's steps (a cottage is 10 × 10).
const { max: MEND_MAX, gain: MEND_GAIN, before: MEND_BEFORE, grace: ROT_GRACE } = HOUSE_MEND;
const EARTH_LIFE = 20, EXT_MAX = 2, EXT_DEPTH = 4;
const strHash = s => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
const houseKind = h => HOUSE_KIND[h.kind] || HOUSE_KIND.house;
const houseWord = h => !h ? '' : h.earth && (h.kind || 'house') === 'house' ? 'мазанка' : houseKind(h).word;
function houseLife(h) { const base = h.earth && (h.kind || 'house') === 'house' ? EARTH_LIFE : houseKind(h).life; return base * (0.75 + 0.5 * hash01(strHash(h.id) ^ (h.gen || 0))); }
function yardStats(S) { return S.stats.yard || (S.stats.yard = { rebuild: 0, collapse: 0, mend: 0, extend: 0, store: 0, barn: 0, fence: 0, hall: 0, inYard: 0, upgrade: 0, downgrade: 0, split: 0 }); }
// the household: its members, the children under 15 who live with them, their wealth
function hhSize(ms, kidsBy) { let n = ms.length; for (const m of ms) n += kidsBy.get(m.id) || 0; return n; }
const hhWealth = ms => ms.reduce((s, m) => s + Math.max(0, m.wealth || 0) + 0.5 * GOAT_VALUE * (m.herd || 0), 0); // Б2: cattle is wealth, though a house is built from what is at hand, not from the herd
// which house this family would build now
// wealth is measured against the village: rich is half again the middle household, poor is under half of it
function kindFor(S, g, ms, kidsBy, mid) {
  const size = hhSize(ms, kidsBy), wr = hhWealth(ms) / Math.max(1, mid);
  if (ms.some(m => m.id === g.leader) && g.members.length >= 20 && wr >= 1.5) return 'hall';
  if (size >= 6 || (size >= 4 && wr >= 1.5) || (size >= 3 && hhHerd(ms) >= 8)) return 'long'; // Б2: a big herd winters under the same roof
  if (size <= 2 && wr < 0.5) return 'hut';
  return 'house';
}
// the middle household's wealth in the village
function midWealth(fam) { const ws = [...fam.values()].map(hhWealth).sort((a, b) => a - b); return ws.length ? ws[Math.floor(ws.length / 2)] : 0; }
// children under 15 by parent (both parents count, a child is counted once in a household through either)
function kidsByParent(S, g) {
  const by = new Map();
  for (const k of S.kids || []) if (k.g === g.id) { const p = k.mo || k.fa; if (p) by.set(p, (by.get(p) || 0) + 1); }
  return by;
}
function setFootprint(h, kind, ext) { const [w, d] = HOUSE_KIND[kind].fp; h.footprint = { width: w, depth: d + (ext || 0) * EXT_DEPTH }; }
// the direction from the street into the yard
function backDir(h) {
  const f = h.frontage || h.entrance; if (!f) return { x: 0, y: 1 };
  const dx = h.x - f.x, dy = h.y - f.y, l = Math.hypot(dx, dy) || 1; return { x: dx / l, y: dy / l };
}
function shiftPlace(p, d, k) { const o = { ...p, x: p.x + d.x * k, y: p.y + d.y * k }; if (p.entrance) o.entrance = { x: p.entrance.x + d.x * k, y: p.entrance.y + d.y * k }; return o; }
function landOk(S, g, p, r, skip) {
  for (const [dx, dy] of [[0, 0], [-1, -1], [-1, 1], [1, -1], [1, 1]]) { const x = p.x + dx * r, y = p.y + dy * r; if (!siteLand(S, x, y) || S.occ[cellAt(x, y)]) return false; }
  for (const h of g.houses) if (h !== skip && dist(h, p) < r + 5) return false;
  return true;
}
/* ---------- the monthly look over the yards (from householdsMonth) ---------- */
function yardsMonth(S, g, fam) {
  const kidsBy = kidsByParent(S, g), live = livingHouses(g), Y = yardStats(S), mid = midWealth(fam);
  if (g.home && (!g.planType || S.tick % 360 < 30)) {
    planYear(S, g); // Б8а: decide which plan the village keeps
    villageLayout(S, g);
    if (g.town) townElder(S, g); // Ж4: who keeps the plan this year
  }
  for (const h of g.houses) {
    if (!h.kind) h.kind = 'house';
    if (h.built === undefined) h.built = S.tick;
    if (h.yard0 === undefined) h.yard0 = h.built;
    if (!h.footprint) setFootprint(h, h.kind, h.ext);
    if (h.due === undefined) h.due = h.built + Math.round(houseLife(h) * 360);
  }
  // who lives in each house, and the house's family
  const famOf = new Map();
  for (const [, ms] of fam) { const h = ms.map(m => houseOf(g, m.house)).find(x => x && !x.ruined && x.owner && ms.some(m => m.id === x.owner)); if (h) famOf.set(h.id, ms); }
  // Ж2: a house that has stood since before roofs were recorded gets the roof its family would lay
  for (const h of live) if (!h.roof) layRoof(S, g, h, famOf.get(h.id) || [], mid, 'start');
  // ruins in a living village do not stand for ever: an empty or fallen house that no family needs is taken apart for
  // its timber after two years (more willingly when timber is short), a burnt one is cleared after a year
  if (!(g.site && g.site.kind === 'repair')) {
    const need = Math.max(0, (g.wantH || 0) - live.length);
    let spare = g.houses.filter(h => h.ruined).length - need;
    for (let i = g.houses.length - 1; i >= 0 && spare > 0; i--) {
      const h = g.houses[i]; if (!h.ruined) continue;
      const age = S.tick - (h.ruinT ?? h.built ?? 0), burnt = h.ruin === 'burnt' || (!h.rotted && h.ruin !== 'empty');
      if (age < (burnt ? 360 : 720)) continue;
      if (!burnt) g.wood = (g.wood || 0) + ({ hut: 0.5, long: 4, hall: 6 }[h.kind] ?? 2.5) * (h.earth ? 0.3 : 1);
      g.houses.splice(i, 1); spare--; Y.salvage = (Y.salvage || 0) + 1;
    }
  }
  g.barns = 0;
  const todo = [];
  let brews = live.filter(h => h.out && h.out.brew).length;
  let hives = live.filter(h => h.out && h.out.hives).length;
  // effects for the people inside: a dugout is cramped and damp; a store-room keeps the family's grain safe
  for (const id of g.members) { const m = S._a.get(id), h = m && houseOf(g, m.house); if (!m) continue; m.hut = !!(h && h.kind === 'hut'); m.store = !!(h && h.out && h.out.store); }
  for (const h of live) {
    const ms = famOf.get(h.id) || [], rot = S.tick > h.due;
    // effects for the people inside: a dugout is cramped and damp; a store-room keeps the family's grain safe
    if (h.kind === 'long' || h.kind === 'hall' || (h.out && h.out.barn)) g.barns++;
    if (rot && !h.rot) h.rot = S.tick;
    if (!rot) h.rot = 0;
    // an old house left unrebuilt falls in
    if (h.rot && S.tick - h.rot > ROT_GRACE * 360) {
      h.ruined = true; h.rotted = true; h.ruinT = S.tick; h.ruin = 'rot'; Y.collapse++;
      const ow = h.owner && S._a.get(h.owner);
      const ev = note(S, 'house', `${ow ? `Обрушается от старости дом ${nameCase(ow, 'genitive')}` : 'Обрушается от старости пустой дом'} в «${g.name}»`, h.x, h.y, g.hue, { why: sent([`дом стоял с ${Math.floor(h.built / 360)} года`, 'новый поставить не успели']), who: ow ? [ow.id] : [], gs: [g.id] });
      for (const m of ms) bio(S, m, 'house', 'Дом обрушился от старости, семья ищет приюта у родни', ev.id);
      continue;
    }
    if (!ms.length || !h.owner || (g.site && g.site.hid === h.id)) continue;
    let want = kindFor(S, g, ms, kidsBy, mid); if (want === 'hall' && live.some(o => o !== h && o.kind === 'hall')) want = 'long';
    const size = hhSize(ms, kidsBy), wr = hhWealth(ms) / Math.max(1, mid);
    if (h.rot) todo.push({ urgent: true, kind: 'rebuild', hid: h.id, hk: want, hall: want === 'hall' && h.kind !== 'hall', wood: HOUSE_KIND[want].wood, need: HOUSE_KIND[want].need });
    else if (want === 'hall' && h.kind !== 'hall' && !live.some(o => o.kind === 'hall')) todo.push({ kind: 'rebuild', hid: h.id, hk: 'hall', hall: true, wood: HOUSE_KIND.hall.wood, need: HOUSE_KIND.hall.need });
    else if (S.tick > h.due - MEND_BEFORE * 360 && (h.mends || 0) < MEND_MAX) todo.push({ kind: 'mend', hid: h.id, wood: 1, need: 18 });
    else if (size > houseKind(h).room && (h.ext || 0) < EXT_MAX && h.kind !== 'hut') todo.push({ kind: 'extend', hid: h.id, wood: 3, need: 30 });
    else if (wr >= 1.5 && !(h.out && h.out.store)) todo.push({ kind: 'yardOut', part: 'store', hid: h.id, ...YARD_OUT.store });
    // Б3а: a wealthy yard in a village of fields with grain to spare sets up a brewhouse, one for every forty people
    else if (wr >= 1.5 && !(h.out && h.out.brew) && g.members.length >= 12 && g.fields.length >= 4 && (g.grain || 0) >= g.members.length && brews < 1 + Math.floor(g.members.length / 40) && ms.some(m => m.sex === 'f' && m.age >= 16)) { todo.push({ kind: 'yardOut', part: 'brew', hid: h.id, ...YARD_OUT.brew }); brews++; }
    // Б3б: log hives by a wealthy yard in a quiet village of fields, one for every twenty-five people
    else if (wr >= 1.2 && !(h.out && h.out.hives) && (g.threat || 0) < 0.3 && g.fields.length >= 3 && hives < 1 + Math.floor(g.members.length / 25)) { todo.push({ kind: 'yardOut', part: 'hives', hid: h.id, ...YARD_OUT.hives }); hives++; }
    else if (hhHerd(ms) >= 4 && h.kind !== 'long' && h.kind !== 'hall' && !(h.out && h.out.barn) && g.barns < (g.goats || 0) / 6) todo.push({ kind: 'yardOut', part: 'barn', hid: h.id, ...YARD_OUT.barn });
    else if (g.land === 'private' && !(h.out && h.out.fence)) todo.push({ kind: 'yardOut', part: 'fence', hid: h.id, ...YARD_OUT.fence });
  }
  g.yardTodo = todo.slice(0, 6);
  // the next new house is for the largest family still without one; under a sharing custom (or by chance where there is
  // none yet) a married child builds in the parents' yard
  let next = null;
  for (const [k, ms] of fam) {
    if (ms.some(m => { const h = houseOf(g, m.house); return h && !h.ruined && !m.lodger && h.owner && ms.some(x => x.id === h.owner); })) continue;
    if (ms.length < 2 && !kidsBy.get(ms[0].id)) continue;
    const s = hhSize(ms, kidsBy); if (!next || s > next.size) next = { head: k, size: s, ms };
  }
  if (next) {
    const H = S._a.get(next.head), custom = (g.customs || {}).inherit;
    let parent = null;
    const sp = H.spouse && S._a.get(H.spouse);
    if (custom !== 'eldest' && (custom === 'share' || hash01(next.head) < 0.5)) for (const pid of [H.father, H.mother, sp && sp.father, sp && sp.mother]) { const p = pid && S._a.get(pid); const ph = p && p.group === g.id && houseOf(g, p.house); if (ph && !ph.ruined && ph.owner === p.id) { parent = ph; break; } }
    g.yardNext = { head: next.head, hk: kindFor(S, g, next.ms, kidsBy, mid), parent: parent ? parent.id : null, q: quarterFor(S, g, next.ms, H) };
  } else g.yardNext = null;
  if (S.hero) heroRoofNext(S, g, fam); // m82: whoever brought his own timber is not made to wait his turn
}
/* ---------- choosing the works (from jobs) ---------- */
// a new house for the family next in line: its kind, cost and place
function newHouseSite(S, g) {
  const nx = g.yardNext, cost = k => HOUSE_KIND[k].wood - (k !== 'hut' && g.workshop ? 1 : 0);
  // a family with no roof does not wait for timber for a big house: it gets a cottage now and builds bigger later
  let hk = nx ? nx.hk : 'house';
  if ((hk === 'long' || hk === 'hall') && g.wood < cost(hk)) hk = 'house';
  const K = HOUSE_KIND[hk], wood = cost(hk);
  if (g.wood < wood) return null;
  const parent = nx && nx.parent && houseOf(g, nx.parent);
  let site = parent ? yardSpot(S, g, parent, hk) : null, inYard = !!site;
  if (!site) {
    const p = plotChoice(S, g, nx && nx.q) || houseSpot(S, g); if (!p) return null; // Б8: the family's quarter
    site = p;
    // a longer house reaches back into the yard; if it does not fit, a cottage is built
    const extra = (K.fp[1] - 10) / 2;
    if (extra > 0 && p.frontage) {
      const q = shiftPlace(p, backDir(p), extra); q.entrance = p.entrance;
      if (landOk(S, g, q, K.fp[1] / 2) && plotOk(S, g, q, 6) && !houseForestBlocked(S, g, q, hk)
          && fpClear(S, [fpRect(q.x, q.y, K.fp[0], K.fp[1], q.angle ?? 0, FP_GAP)])) site = q;
      else return { ...p, hk: 'house', wood: HOUSE_KIND.house.wood - (g.workshop ? 1 : 0), need: HOUSE_KIND.house.need, forH: nx && nx.head, zone: nx && nx.q ? nx.q.zone : 'any' };
    }
  }
  return { ...site, kind: 'house', hk, wood, need: K.need, forH: nx && nx.head, inYard, parentH: inYard ? parent.id : undefined, zone: inYard ? 'kin' : nx && nx.q ? nx.q.zone : 'any' };
}
// a place behind the parents' house, sharing its gate to the street
function yardSpot(S, g, ph, hk) {
  const d = backDir(ph), K = HOUSE_KIND[hk], pd = (ph.footprint && ph.footprint.depth) || 10;
  const p = shiftPlace({ x: ph.x, y: ph.y, angle: ph.angle, frontage: ph.frontage }, d, pd / 2 + K.fp[1] / 2 + 4);
  p.entrance = { x: p.x - d.x * (K.fp[1] / 2 + 1), y: p.y - d.y * (K.fp[1] / 2 + 1) };
  if (!plotOk(S, g, p, Math.max(6, K.fp[1] / 2)) || !landOk(S, g, p, K.fp[1] / 2) || houseForestBlocked(S, g, p, hk)) return null;
  if (!fpClear(S, [fpRect(p.x, p.y, K.fp[0], K.fp[1], p.angle ?? 0, FP_GAP)], { skipYard: ph })) return null; // Ф4: in the parents' own yard, clear of their outbuildings
  p.prog = 0; return p;
}
function yardSite(S, g, urgent, season) {
  // an old house is not left to rot while timber for a bigger one is gathered: it is rebuilt as a cottage
  if (urgent) for (const x of g.yardTodo || []) if (x.urgent && x.kind === 'rebuild' && !x.hall && (x.hk === 'long' || x.hk === 'hall') && g.wood < x.wood) Object.assign(x, { hk: 'house', wood: HOUSE_KIND.house.wood, need: HOUSE_KIND.house.need });
  const t = (g.yardTodo || []).find(x => !!x.urgent === urgent && g.wood >= x.wood);
  if (!t || !buildAllowed(S, g, t, season, buildingPhases(t.kind)?.[0][0])) return null;
  const h = houseOf(g, t.hid); if (!h || h.ruined) { g.yardTodo = g.yardTodo.filter(x => x !== t); return null; }
  g.yardTodo = g.yardTodo.filter(x => x !== t);
  const st = { ...t, x: h.x, y: h.y, angle: h.angle, footprint: t.kind === 'rebuild' ? { width: HOUSE_KIND[t.hk].fp[0], depth: HOUSE_KIND[t.hk].fp[1] } : h.footprint, prog: 0 };
  // Ф4: a new house goes a few steps aside on its yard, or where the old one stood; a room or an outbuilding that would
  // run into a neighbour or the water is not built; a house that cannot grow is rebuilt as large as the yard allows
  const taken = fpTaken(S);
  if (st.kind === 'rebuild') {
    // only an old house that must come down is rebuilt smaller; a hall that does not fit is simply not built
    const kinds = [st.hk, ...(st.urgent ? ['house', 'hut'].filter(k => HOUSE_KIND[k].fp[1] * HOUSE_KIND[k].fp[0] < HOUSE_KIND[st.hk].fp[1] * HOUSE_KIND[st.hk].fp[0]) : [])];
    for (const hk of kinds) {
      const p = rebuildPlace(h, hk);
      for (const at of [p, h]) {
        const c = { ...st, hk, nx: at.x, ny: at.y, ne: at.entrance, footprint: { width: HOUSE_KIND[hk].fp[0], depth: HOUSE_KIND[hk].fp[1] } };
        if (hk !== st.hk) Object.assign(c, { hall: false, wood: Math.min(st.wood, HOUSE_KIND[hk].wood), need: HOUSE_KIND[hk].need });
        if (siteClear(S, g, c, taken) && yardKeepsReach(S, g, h, c)) return c;
      }
    }
    return null;
  }
  return siteClear(S, g, st, taken) && yardKeepsReach(S, g, h, st) ? st : null;
}
// m73: a rebuilt or longer house moves its outbuildings deeper into the yard; the work is not begun if the house or one
// of them would then be cut off on foot (a palisade raised since behind the yard, the water)
function yardKeepsReach(S, g, h, st) {
  if (st.kind === 'mend') return true;
  const hyp = { ...h, out: { ...(h.out || {}) } };
  if (st.kind === 'rebuild') {
    if (st.nx !== undefined) Object.assign(hyp, { x: st.nx, y: st.ny, entrance: st.ne || h.entrance });
    Object.assign(hyp, { kind: st.hk, ext: 0 }); setFootprint(hyp, st.hk, 0);
  } else if (st.kind === 'extend') {
    hyp.ext = (h.ext || 0) + 1; setFootprint(hyp, h.kind, hyp.ext);
    const p = shiftPlace(h, backDir(h), EXT_DEPTH / 2); hyp.x = p.x; hyp.y = p.y;
  } else if (st.kind === 'yardOut') hyp.out[st.part] = S.tick;
  const dry = siteApproach(S);
  return dry(g.home, hyp.entrance || hyp) && yardLayout(hyp).out.every(o => dry(g.home, o));
}
// where a rebuilt house stands: a few steps aside from the old one along the street, reaching back as far as it needs
function rebuildPlace(h, hk) {
  const d = backDir(h), gen = (h.gen || 0) + 1, side = { x: -d.y, y: d.x }, k = gen % 2 ? 3 : -3;
  const back = (HOUSE_KIND[hk].fp[1] - ((h.footprint && h.footprint.depth) || 10)) / 2;
  let p = shiftPlace(h, side, k); const door = p.entrance; p = shiftPlace(p, d, back); p.entrance = door;
  return p;
}
// wood the yards wait for: an old house to rebuild, or the ruler's hall
function yardWood(g) { const t = (g.yardTodo || []).find(x => x.urgent || x.hall); return t ? t.wood : 0; }
const YARD_WORKS = new Set(['rebuild', 'mend', 'extend', 'yardOut']);
/* ---------- a work is done (from finishSite) ---------- */
function yardFinish(S, g, st) {
  const Y = yardStats(S);
  if (st.kind === 'house') {
    const h = g.houses[g.houses.length - 1], hk = st.hk || 'house';
    h.kind = hk; h.built = S.tick; h.yard0 = S.tick; h.gen = 0; setFootprint(h, hk, 0);
    h.due = h.built + Math.round(houseLife(h) * 360);
    if (st.forH) h.forH = st.forH;
    // Б8: where in the village the family settled, and for the audit how far that is from the middle
    if (st.zone) { h.zone = st.zone; const Q = quarterStats(S), z = Q.zone[st.zone] || (Q.zone[st.zone] = [0, 0]); z[0]++; z[1] += Math.hypot(h.x - g.home.x, h.y - g.home.y); }
    // for the audit: the family's size and wealth (against the village's middle) at the time the house is built for it
    const H = st.forH && S._a.get(st.forH);
    if (H) { const fam = familiesOf(S, g), ms = fam.get(H.id) || [H], kb = kidsByParent(S, g), b = (Y.byKind ||= {})[hk] || (Y.byKind[hk] = [0, 0, 0]); b[0]++; b[1] += hhSize(ms, kb); b[2] += hhWealth(ms) / Math.max(1, midWealth(fam)); }
    if (st.inYard) { h.parentH = st.parentH; Y.inYard++; }
    { const fam = familiesOf(S, g); layRoof(S, g, h, (st.forH && fam.get(st.forH)) || [], midWealth(fam), 'build'); } // Ж2
    if (H) raising(S, g, H, h);
    return;
  }
  // the same work may still wait in the list made while it was being built
  g.yardTodo = (g.yardTodo || []).filter(t => t.hid !== st.hid);
  const h = houseOf(g, st.hid); if (!h || h.ruined) return;
  const ow = h.owner && S._a.get(h.owner), inside = g.members.map(id => S._a.get(id)).filter(m => m && m.house === h.id);
  if (st.kind === 'rebuild') {
    const old = h.kind, oldBuilt = h.built, gen = (h.gen || 0) + 1, d = backDir(h);
    // the new house stands a few steps aside from the old one, along the street, and reaches back as far as it needs
    let p = st.nx !== undefined ? { x: st.nx, y: st.ny, entrance: st.ne } : rebuildPlace(h, st.hk); // Ф4: chosen when the work began
    if (st.nx === undefined && !landOk(S, g, p, HOUSE_KIND[st.hk].fp[1] / 2, h)) p = h;
    Object.assign(h, { x: p.x, y: p.y, entrance: p.entrance || h.entrance, kind: st.hk, built: S.tick, gen, mends: 0, ext: 0, rot: 0, rotted: false, prevBuilt: oldBuilt, by: ow ? ow.id : h.by, byName: ow ? ow.name : h.byName });
    if (st.hk !== 'house') delete h.earth;
    setFootprint(h, st.hk, 0); h.due = h.built + Math.round(houseLife(h) * 360);
    { const { ms, mid } = roofFamily(S, g, h); layRoof(S, g, h, ms, mid, 'rebuild'); } // Ж2
    Y.rebuild++; const rank = { hut: 0, house: 1, long: 2, hall: 3 };
    if (rank[st.hk] > rank[old]) Y.upgrade++; else if (rank[st.hk] < rank[old]) Y.downgrade++;
    if (st.hall) {
      Y.hall++;
      const ev = log(S, 'milestone', `${ow ? `${ow.name} ставит` : 'Ставят'} зал в «${g.name}»`, h.x, h.y, g.hue, { why: sent([`в деревне ${g.members.length} человек`, ow ? `${fem(ow, 'хозяин', 'хозяйка')} — ${ow.id === g.leader ? fem(ow, 'вождь', 'вождь') : 'из рода вождя'}, богат${fem(ow, '', 'а')}` : '', 'в зале пируют с дружиной, судят и собирают сход в непогоду']), who: ow ? [ow.id] : [], gs: [g.id] });
      for (const m of inside) bio(S, m, 'house', m === ow ? `Ставит зал на месте старого дома` : 'Семья переезжает в новый зал', ev.id);
      return;
    }
    const word = HOUSE_KIND[st.hk].word, was = old !== st.hk ? ` (был${old === 'hut' ? 'а' : ''} ${HOUSE_KIND[old].word})` : '';
    const ev = note(S, 'house', `${ow ? ow.name : 'Семья'} ставит новый дом — ${word}${was} — на старом дворе в «${g.name}»`, h.x, h.y, g.hue, { why: sent([`старый дом стоял с ${Math.floor(oldBuilt / 360)} года и прогнил`, gen > 1 ? `это ${gen}-й дом на этом дворе` : '']), who: ow ? [ow.id] : [], gs: [g.id] });
    for (const m of inside) bio(S, m, 'house', m === ow ? `Ставит новый дом на месте старого: ${word}` : `Семья перебирается в новый дом: ${word}`, ev.id);
    if (ow) raising(S, g, ow, h, ev.id);
  } else if (st.kind === 'mend') {
    h.mends = (h.mends || 0) + 1; h.due += Math.round(houseLife(h) * MEND_GAIN * 360); Y.mend++;
    { const { ms, mid } = roofFamily(S, g, h); layRoof(S, g, h, ms, mid, 'mend'); } // Ж2: the roof is laid anew
  } else if (st.kind === 'extend') {
    h.ext = (h.ext || 0) + 1; setFootprint(h, h.kind, h.ext);
    const p = shiftPlace(h, backDir(h), EXT_DEPTH / 2); h.x = p.x; h.y = p.y; Y.extend++;
    if (ow) bio(S, ow, 'house', 'Пристраивает к дому прируб: семья выросла');
  } else if (st.kind === 'yardOut') {
    (h.out ||= {})[st.part] = S.tick;
    Y[st.part] = (Y[st.part] || 0) + 1;
    if (ow && st.part !== 'fence') bio(S, ow, 'house', st.part === 'store' ? 'Ставит во дворе клеть для запасов' : st.part === 'brew' ? 'Ставит во дворе пивоварню' : st.part === 'hives' ? 'Ставит у двора колоды-ульи' : 'Ставит во дворе хлев для скота');
  }
}
// Б3а: the house-raising — the family treats those who built the house to beer
function raising(S, g, H, h, ev) {
  const guests = g.members.map(id => S._a.get(id)).filter(m => m && (m.job === 'build' || m.house === h.id || (m.age >= 16 && kin(m, H))));
  if (guests.length >= 3) beerAt(S, g, guests.slice(0, 14), 'raising', H, ev);
}
// a ruin put back up by the village (the repair work): it starts its life again
function yardRepaired(S, h, g) {
  if (g) { const { ms, mid } = roofFamily(S, g, h); layRoof(S, g, h, ms, mid, 'repair', h.ruin === 'burnt' || (!h.rotted && h.ruin !== 'empty')); } // Ж2: after a fire, a quick roof
  h.built = S.tick; h.rot = 0; h.mends = 0;
  if (h.rotted) { h.rotted = false; h.gen = (h.gen || 0) + 1; }
  h.due = h.built + Math.round(houseLife(h) * 360);
}
// the fields of the dead under a sharing custom are split among the children in the village; otherwise the eldest takes them
function fieldHeirs(S, g, a) {
  const kids = g.members.map(id => S._a.get(id)).filter(m => m && m !== a && (m.mother === a.id || m.father === a.id)).sort((x, y) => y.age - x.age);
  if ((g.customs || {}).inherit !== 'share' || kids.length < 2) return kids.length ? [kids[0]] : [];
  return kids.filter(m => m.age >= 16).length >= 2 ? kids.filter(m => m.age >= 16) : [kids[0]];
}
// for the drawing: where the outbuildings stand and where the fence runs. The house's width runs along the street, its
// depth into the yard; the store-room and the byre stand in a row behind the house, the brewhouse behind them; the fence
// closes the yard from the street line to behind the last building. All points are on the island's plan.
function yardLayout(h) {
  if (!h) return null;
  const d = backDir(h), s = { x: -d.y, y: d.x }, W = (h.footprint && h.footprint.width) || 10, D = (h.footprint && h.footprint.depth) || 10;
  const at = (side, back) => ({ x: h.x + s.x * side + d.x * back, y: h.y + s.y * side + d.y * back });
  const angle = h.angle !== undefined ? h.angle : Math.atan2(s.y, s.x), out = [], has = (h.out || {});
  let back = D / 2 + 5;
  if (has.store) out.push({ kind: 'store', word: YARD_OUT.store.word, ...at(has.barn ? -4 : 0, back), width: BUILD_KINDS.store.fp[0], depth: BUILD_KINDS.store.fp[1], angle });
  if (has.barn) out.push({ kind: 'barn', word: YARD_OUT.barn.word, ...at(has.store ? 4 : 0, back), width: BUILD_KINDS.barn.fp[0], depth: BUILD_KINDS.barn.fp[1], angle });
  if (has.store || has.barn) back += 8;
  if (has.brew) { out.push({ kind: 'brew', word: YARD_OUT.brew.word, ...at(0, back), width: BUILD_KINDS.brew.fp[0], depth: BUILD_KINDS.brew.fp[1], angle }); back += 8; }
  const half = Math.min(9, W / 2 + 3.5), front = -D / 2 - 3, rear = Math.max(back - 2, D / 2 + 8);
  const fence = has.fence ? [at(-half, front), at(half, front), at(half, rear), at(-half, rear)] : null;
  // the gate: the middle of the street side of the fence
  return { out, fence, gate: fence ? at(0, front) : null };
}
// for the observer: what the yard is and how long the family has lived on it
function yardView(S, g, h) {
  if (!h) return null;
  const by = h.by && (S._a.get(h.by) || (S.legends || []).find(p => p.id === h.by));
  return {
    kind: h.kind || 'house', word: houseWord(h), built: h.built, yard0: h.yard0 !== undefined ? h.yard0 : h.built, gen: h.gen || 0,
    rot: !!h.rot, worn: S.tick > (h.due || 0) - 5 * 360, ext: h.ext || 0, out: Object.keys(h.out || {}).map(k => YARD_OUT[k].word),
    builder: by ? by.name : h.byName || null, parentYard: !!h.parentH, footprint: h.footprint, roof: roofView(h)
  };
}
