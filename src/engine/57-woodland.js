/* ---------- Л2–Л3: clearing the forest for fields, and who may cut where ---------- */
// Л2. When no open land is left for a field, a family clears the forest (Rackham 1986; Slavic «подсека» and «росчисть»).
// Slash-and-burn is quick: the ash feeds the crop for two or three years, then the soil is spent; the fire may get away
// into the forest and onto the houses. Grubbing out the stumps is slow, and the stumps hinder the plough for years. In
// medieval Europe a field cleared from the waste (an assart) belonged to the one who cleared it even where the rest of
// the land was held in common.
// Л3. The forest is the village's. A community that sees its wood running out may close the young forest until it grows
// (a common ban, as in medieval by-laws, Ostrom 1990); a ruler may make the forest his own (a lord's forest, as in
// Norman forest law), and the poor cut there by night. A grove of a faith is not cut by its believers; another faith may
// fell it, and that is a desecration. A village with no wood left cuts across the border, and its neighbours take it
// badly; families with no wood to burn go where there is forest.
const CLEAR_WORD = { burn: 'подсекой: лес валят и жгут, сеют в золу', grub: 'росчистью: валят лес и корчуют пни' };
function woodStats(S) { return S.stats.wood || (S.stats.wood = { clear: 0, burn: 0, grub: 0, assart: 0, fires: 0, fireCells: 0, fireHouses: 0, groves: 0, groveCut: 0, banCommon: 0, banLord: 0, banLifted: 0, poach: 0, caught: 0, trespass: 0, trespassSeen: 0, leftForWood: 0, rights: 0, rightsPaid: 0, rightsLord: 0 }); }
const cellXY = c => ({ x: (c % N) * CS + 10, y: Math.floor(c / N) * CS + 10 });
/* ---------- Л3: who may cut a cell ---------- */
// closed for this village: its own ban, or a grove its faith (or any faith not hostile to the grove's) respects
function forestClosed(S, c, g) {
  if (!g) return false;
  if (g.forestBan && g.forestBan.cells.includes(c)) return true;
  const gr = S.groves && S.groves[c]; if (!gr) return false;
  const f = gr.faith && S.faiths && S.faiths[gr.faith];
  return !(g.faith && g.faith !== gr.faith && f && (S.faiths[g.faith] || {}).stance === 'hostile');
}
// a grove felled by another faith: a desecration, remembered as such (from cutWood)
function groveCut(S, g, c, ev) {
  const gr = S.groves && S.groves[c]; if (!gr) return;
  delete S.groves[c]; const W = woodStats(S); W.groveCut++;
  const owner = S._g.get(gr.g), f = S.faiths && S.faiths[gr.faith], p = (S.places || []).find(x => x.id === gr.place);
  if (p) { p.sacred = null; p.cursed = true; }
  const { x, y } = cellXY(c);
  const dev = log(S, 'faith', `«${g.name}» вырубает священную рощу${p ? ` ${p.name}` : ''}${f ? `: роща была святыней ${faithCase(f, 'gen')}` : ''}`, x, y, (f && f.hue) || g.hue, {
    why: sent([g.faith && f ? `в «${g.name}» другая вера, ${faithCase(S.faiths[g.faith], 'nom')} не чтит чужих рощ` : 'рубили, не зная святыни', owner ? `«${owner.name}» видит в этом осквернение` : '']), gs: [g.id].concat(owner ? [owner.id] : []), causes: ev ? [ev] : undefined });
  if (owner && owner !== g) { const k = key(g.id, owner.id); S.hostility[k] = clamp((S.hostility[k] || 0) + 0.3, 0, 1); }
  S.stats.desecrations = (S.stats.desecrations || 0) + 1;
  return dev;
}
// a faith with a shrine takes the nearest mature wood as its grove: the forest cult always, others when the grove is
// close and the faith keeps rites
function grovesYear(S, g) {
  if (!g.home || !g.shrine || !g.faith || g.grove) return;
  const f = S.faiths && S.faiths[g.faith]; if (!f) return;
  const forestFaith = /Леса/.test(f.base || f.name || '');
  if (!forestFaith && hash01(g.id * 13 + 5) > (f.mode === 'rites' ? 0.6 : 0.3)) return;
  let best = null, bd = forestFaith ? 160 : 90;
  for (let c = 0; c < S.forest.length; c++) {
    if (S.forest[c] !== FOREST.mature || (S.groves && S.groves[c]) || !usable(S, c, g)) continue;
    const { x, y } = cellXY(c), d = Math.hypot(x - g.shrine.x, y - g.shrine.y); if (d < bd) { bd = d; best = c; }
  }
  if (best === null) return;
  const { x, y } = cellXY(best), W = woodStats(S); W.groves++;
  const place = namePlace(S, { kind: 'grove', name: forestFaith ? 'Священная роща' : 'Заповедная роща', x, y, g: g.id, sacred: g.faith, hero: 'духов леса' });
  (S.groves || (S.groves = {}))[best] = { faith: g.faith, g: g.id, t: S.tick, place: place.id };
  g.grove = best;
  note(S, 'faith', `У «${g.name}» роща у святилища становится священной: ${place.name}`, x, y, f.hue, { why: sent([forestFaith ? `${faithCase(f, 'nom')} чтит лес` : 'у святилища справляют обряды', 'рубить её нельзя никому, кто чтит эту веру']), gs: [g.id] });
}
// mature wood within reach of the village's home
function matureNear(S, g, r) { let n = 0; for (let c = 0; c < S.forest.length; c++) { if (S.forest[c] !== FOREST.mature) continue; const { x, y } = cellXY(c); if (Math.hypot(x - g.home.x, y - g.home.y) < r && usable(S, c, g)) n++; } return n; }
function cellsNear(S, g, r, test) { const out = []; for (let c = 0; c < S.forest.length; c++) { if (!test(S.forest[c])) continue; const { x, y } = cellXY(c); if (Math.hypot(x - g.home.x, y - g.home.y) < r && usable(S, c, g) && !(S.groves && S.groves[c])) out.push(c); } return out; }
// the bans: a community closes its young forest when the mature wood is nearly gone; a ruler takes the forest for himself
function bansYear(S, g) {
  if (!g.home || g.members.length < 6) return;
  const W = woodStats(S), L = S._a.get(g.leader), mature = matureNear(S, g, 170);
  const ban = g.forestBan;
  if (ban) {
    // the forest has grown back, or the ruler who closed it is gone: it is open again
    const over = ban.kind === 'common' ? mature >= 14 : !L || L.id !== ban.by;
    if (over) {
      g.forestBan = null; W.banLifted++;
      note(S, 'forest', `В «${g.name}» снова можно рубить ${ban.kind === 'common' ? 'лес, который берегли' : 'господский лес'}`, g.home.x, g.home.y, g.hue, { why: ban.kind === 'common' ? `лес вырос: зрелых участков рядом ${mature}` : 'тот, кто закрыл лес, больше не правит', gs: [g.id] });
    } else if (ban.kind === 'common') ban.cells = cellsNear(S, g, 170, s => s >= FOREST.young);
    return;
  }
  if (mature > 8 || !L) return;
  // the last mature trees are the seed of the forest to come; the common ban keeps them with the young wood
  const young = cellsNear(S, g, 170, s => s >= FOREST.young);
  const greedy = (g.take || 0) > 0.2 || g.dynasty;
  const strong = g.gov === 'assembly' || (L.norm || 0.5) > 0.5 || elders(S, g) > 0.4;
  // a strong community decides first; where it is weak, a greedy ruler takes the forest
  if (young.length >= 2 && strong && !(greedy && L.ambition > 0.7)) {
    // the common ban: the young forest is closed until it grows; firewood is taken from the scrub
    g.forestBan = { kind: 'common', by: L.id, t: S.tick, cells: young };
    W.banCommon++;
    g.forestBan.ev = log(S, 'forest', `«${g.name}» запрещает рубить последний лес, пока он не вырастет`, g.home.x, g.home.y, g.hue, { why: sent([`зрелого леса рядом осталось ${mature} ${pl(mature, 'участок', 'участка', 'участков')}`, `под запрет идут ${young.length} ${pl(young.length, 'участок', 'участка', 'участков')} зрелого и молодого леса`, g.gov === 'assembly' ? 'так решил сход' : 'так решили старейшины', 'дрова пока берут с кустарника, а строят из того, что есть']), gs: [g.id] }).id;
  } else if (greedy && L.ambition > 0.55) {
    // the ruler's forest: all that grows near the village is his; he alone sells timber and firewood
    const cells = cellsNear(S, g, 170, s => s >= FOREST.young);
    if (cells.length < 2) return;
    g.forestBan = { kind: 'lord', by: L.id, t: S.tick, cells };
    W.banLord++;
    g.forestBan.ev = log(S, 'forest', `${L.name} объявляет лес у «${g.name}» своим: рубить там можно только с ${fem(L, 'его', 'её')} позволения`, g.home.x, g.home.y, g.hue, { why: sent([`зрелого леса рядом осталось ${mature} ${pl(mature, 'участок', 'участка', 'участков')}`, `${L.name} берёт с деревни ${Math.round((g.take || 0) * 100)} % урожая`, 'дерево теперь продаёт вождь']), who: [L.id], gs: [g.id] }).id;
    for (const id of g.members) { const m = S._a.get(id); if (m && m !== L) m.res = clamp((m.res || 0) + 0.06, 0, 1); }
  }

}
/* ---------- the monthly round: poaching, cutting across the border, leaving for the forest ---------- */
function woodlandMonth(S, g) {
  if (!g.home || g.dead) return;
  const W = woodStats(S), winter = seasonOf(S.tick, S.climate) === 0, mem = g.members.map(id => S._a.get(id)).filter(Boolean), n = mem.length;
  if (S.tick % 360 < 30) { grovesYear(S, g); bansYear(S, g); }
  const cold = (g.coldRun || 0) >= 1, short = cold || (winter && (g.wood || 0) < n * 0.3);
  // poaching in a closed forest: a poor family that has nothing to burn
  if (g.forestBan && short && rnd(S) < 0.3) {
    const p = mem.filter(m => m.age >= 16 && m.wealth < 5 && m.id !== g.forestBan.by).sort((a, b) => a.wealth - b.wealth)[0];
    const c = p && g.forestBan.cells.find(x => forestAvailable(S, x, true) > 1);
    if (p && c !== undefined) {
      W.poach++; const take = cutWood(S, g, c, 1.5, true); g.fuel = (g.fuel || 0) + take;
      if (rnd(S) < (g.forestBan.kind === 'lord' ? 0.45 : 0.3)) {
        W.caught++;
        const by = S._a.get(g.forestBan.by), fine = Math.min(Math.max(0, p.wealth), 3);
        p.wealth -= fine; if (g.forestBan.kind === 'lord' && by) by.wealth += fine; else g.treasury += fine;
        const ev = note(S, 'law', `${p.name} ${fem(p, 'пойман', 'поймана')} на рубке в ${g.forestBan.kind === 'lord' ? 'господском' : 'заказном'} лесу «${g.name}»`, p.x, p.y, g.hue, { why: sent([winter ? 'зимой нечем топить' : 'дров не хватает', `штраф — ${qty(fine, 'food')}`]), who: [p.id].concat(by ? [by.id] : []), gs: [g.id], causes: g.forestBan.ev ? [g.forestBan.ev] : undefined }).id;
        bio(S, p, 'law', `Ловят на рубке в ${g.forestBan.kind === 'lord' ? 'господском' : 'заказном'} лесу и штрафуют`, ev);
        p.res = clamp((p.res || 0) + (g.forestBan.kind === 'lord' ? 0.15 : 0.05), 0, 1);
        if (g.forestBan.kind === 'lord' && by) bond(S, p, by, 'enemy', 'оштрафовал за хворост из своего леса', 0.4, false, ev);
      }
    }
  }
  // no wood of its own within reach: first it tries to buy the right to cut from a neighbour with forest (a year, paid in
  // grain; a lord's forest is paid to the lord); only when none sells, or it cannot pay, does it cut across the border
  if (short && g.woodCell == null && g.fuelCell == null && !(g.cutRight && g.cutRight.until > S.tick) && buyCutRight(S, g)) {}
  else if (short && g.woodCell == null && g.fuelCell == null && rnd(S) < 0.35) {
    let best = null, bd = 300;
    for (let c = 0; c < S.forest.length; c++) {
      if (forestAvailable(S, c, true) < 2 || (S.groves && S.groves[c])) continue;
      const o = S.own && S.own[c]; if (!o || o === g.id || usable(S, c, g)) continue;
      const { x, y } = cellXY(c), d = Math.hypot(x - g.home.x, y - g.home.y); if (d < bd) { bd = d; best = c; }
    }
    if (best !== null) {
      const o = S._g.get(S.own[best]); W.trespass++;
      const take = cutWood(S, g, best, 3, true); g.fuel = (g.fuel || 0) + take;
      if (o && rnd(S) < 0.5) {
        W.trespassSeen++;
        const k = key(g.id, o.id); S.hostility[k] = clamp((S.hostility[k] || 0) + 0.05, 0, 1);
        const { x, y } = cellXY(best);
        note(S, 'border', `Люди из «${g.name}» рубят лес на земле «${o.name}»`, x, y, o.hue, { why: sent([`у «${g.name}» своего леса рядом не осталось`, 'в «' + o.name + '» считают это кражей']), gs: [g.id, o.id] });
      }
    }
  }
  // families with nothing to burn for a long time go where there is forest
  if ((g.coldRun || 0) >= 4 && rnd(S) < 0.08) {
    const fam = familiesOf(S, g), heads = [...fam.keys()].map(id => S._a.get(id)).filter(a => a && a.id !== g.leader && a.age < 50 && a.wealth < 15);
    const H = heads[Math.floor(rnd(S) * heads.length)];
    let dest = null, dv = -1;
    if (H) for (const o of S.groups) {
      if (o === g || o.dead || !o.home || o.members.length < 4 || (S.hostility[key(g.id, o.id)] || 0) > 0.4) continue;
      const d = Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y); if (d > 500) continue;
      const v = matureNear(S, o, 170) - d / 100; if (v > dv) { dv = v; dest = o; }
    }
    if (H && dest && dv > 2) {
      const ms = fam.get(H.id) || [H];
      if (!(S.hero && (willWood(S, g, dest, ms, H) || byeWood(S, g, dest, ms, H)))) woodMove(S, g, dest, ms, H); // 58-will: the hero's family is asked; 58-farewell: his friends say goodbye
    }
  }
}
// the family goes to where there is something to burn
function woodMove(S, g, dest, ms, H) {
  woodStats(S).leftForWood++;
  const ev = log(S, 'quit', `Семья ${nameCase(H, 'genitive')} уходит из «${g.name}» в «${dest.name}»: там ещё есть лес`, g.home.x, g.home.y, g.hue, { why: sent([`${g.coldRun} ${pl(g.coldRun, 'месяц', 'месяца', 'месяцев')} подряд в «${g.name}» не хватает дров`, 'топят соломой и кизяком, в домах дым и холод']), who: ms.map(m => m.id).slice(0, 6), gs: [g.id, dest.id] }).id;
  for (const m of ms) { if (!S._a.has(m.id)) continue; join(S, m, dest, H.id); bio(S, m, 'move', `Уходит в «${dest.name}», где есть лес: дома нечем топить`, ev); }
}
/* ---------- Л2: clearing a field out of the forest ---------- */
// a forest cell to clear for a field, when the village needs fields and no open land is left
function clearSpot(S, g) {
  const hc = cellAt(g.home.x, g.home.y), ci = hc % N, cj = Math.floor(hc / N);
  const layout = villageLayout(S, g);
  let best = null, bv = -1e9;
  for (let dj = -8; dj <= 8; dj++) for (let di = -8; di <= 8; di++) {
    const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= N || j >= N) continue;
    const c = j * N + i, stage = S.forest[c];
    if (stage < FOREST.stumps || (S.own && S.own[c] && S.own[c] !== g.id) || forestClosed(S, c, g) || (S.groves && S.groves[c])) continue;
    const cl = clearanceOf(S, c); if (!cl) continue;
    const { x, y } = cellXY(c), d = Math.hypot(x - g.home.x, y - g.home.y);
    if (d < 48 || d > 190 || riverDist(S, x, y) < 28 || onMonument(S, x, y) || dreadAt(S, x, y, 40) || !streetClear(g, { x, y }, 10) || townKeepsOut(S, { x, y })) continue; // Ж4
    let adj = 0; for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = c + ox + oy * N; if (S.occ[q] === g.id) adj++; }
    let v = -cl.work / 40 - d / 110 + adj * 0.45;
    if (v <= bv) continue;
    const p = { x, y };
    if (fordOnWay(S, g.home, p) && (v -= 1.5) <= bv) continue; // Ж4: not across a ford from the village
    const plan = fieldPlan(g, layout, p);
    if (!plan) continue;
    const strip = fieldStrip(S, c, p, plan.angle, plan.yard, layout.type);
    if (fieldFits(S, g, p, strip)) { bv = v; best = { c, x, y, cl, stage, strip }; }
  }
  if (!best) return null;
  // who clears: the family with the most hands and the fewest fields of its own; the field will be theirs
  const fam = familiesOf(S, g), owns = new Map(); for (const f of g.fields) if (f.owner) owns.set(f.owner, (owns.get(f.owner) || 0) + 1);
  let clearer = null, cv = -1e9;
  for (const [k, ms] of fam) { const H = S._a.get(k), hands = ms.filter(m => m.age >= 15 && m.age < 60).length; if (!H || !hands) continue; const v = hands - 2 * ms.reduce((s, m) => s + (owns.get(m.id) || 0), 0) + H.ambition; if (v > cv) { cv = v; clearer = H; } }
  // slash-and-burn where there is wood or scrub to burn and it is summer (in the north, where the forest is the land, at
  // any time of tilling); grubbing out the stumps of a cut-over otherwise
  const summer = seasonOf(S.tick, S.climate) === 2, method = best.stage >= FOREST.scrub && (summer || S.climate === 'north') ? 'burn' : 'grub';
  S.occ[best.c] = g.id; if (S.own) S.own[best.c] = g.id;
  return { kind: 'clear', x: best.x, y: best.y, c: best.c, strip: best.strip, method, by: clearer ? clearer.id : null, stage0: best.stage, prog: 0, need: Math.round(best.cl.work * (method === 'burn' ? 0.6 : 1)) };
}
function clearFinish(S, g, st) {
  const W = woodStats(S), c = st.c, stage = S.forest[c], wood = S.wood[c] || 0;
  W.clear++; W[st.method]++;
  // the felled trees: grubbing keeps the timber, burning leaves little
  g.wood = (g.wood || 0) + wood * (st.method === 'burn' ? 0.1 : 0.6);
  forestLand(S, c, FOREST.open);
  if (S.ter[c] === 'f') { S.ter = S.ter.slice(0, c) + 'g' + S.ter.slice(c + 1); S.navV++; }
  const H = st.by && S._a.get(st.by), mine = H && H.group === g.id;
  const f = { x: st.x, y: st.y, c, fert: st.method === 'burn' ? 1.3 : 0.75, cleared: S.tick, method: st.method, owner: mine ? H.id : g.land === 'private' ? g.leader : null, assart: !!mine };
  if (st.strip) { f.angle = st.strip.angle; f.strip = st.strip; }
  if (st.method === 'burn') f.ashUntil = S.tick + 360 * 3; else f.stumpsUntil = S.tick + 360 * 5;
  g.fields.push(f); if (mine) W.assart++;
  const first = !g.cleared; g.cleared = (g.cleared || 0) + 1;
  const text = `${mine ? H.name : `«${g.name}»`} расчищает ${mine ? `в «${g.name}» ` : ''}лес под поле ${CLEAR_WORD[st.method].split(':')[0]}`;
  const why = sent([`свободной земли под поле поблизости не осталось`, CLEAR_WORD[st.method], mine ? `поле ${fem(H, 'его', 'её')} семьи: кто расчистил, тому и владеть` : '', st.method === 'burn' ? 'два-три года зола кормит хлеб, потом земля истощается' : 'пни ещё несколько лет мешают пахать']);
  const ev = (first ? log : note)(S, 'land', text, st.x, st.y, g.hue, { why, who: mine ? [H.id] : [], gs: [g.id] }).id;
  if (mine) bio(S, H, 'land', `Расчищает лес под своё поле (${st.method === 'burn' ? 'подсека' : 'росчисть'})`, ev);
  if (st.method === 'burn') clearFire(S, g, st, H, ev);
}
// the fire of a slash-and-burn may get away: into the forest around and onto the houses
function clearFire(S, g, st, H, ev) {
  const dry = S.tick < (S.drought || 0), p = (dry ? 0.12 : 0.05) * (S.climate === 'south' ? 1.5 : 1);
  if (rnd(S) > p) return;
  const W = woodStats(S); W.fires++;
  const ci = st.c % N, cj = Math.floor(st.c / N), burnt = [];
  for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
    const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= N || j >= N || (!di && !dj)) continue;
    const c = j * N + i; if (S.forest[c] < FOREST.scrub || (Math.abs(di) + Math.abs(dj) > 2) || rnd(S) > 0.55) continue;
    if (S.groves && S.groves[c]) groveCut(S, g, c, ev);
    forestLand(S, c, FOREST.stumps); delete S.forestStools[c];
    if (S.ter[c] === 'f') S.ter = S.ter.slice(0, c) + 'g' + S.ter.slice(c + 1);
    burnt.push(c);
  }
  S.navV++; W.fireCells += burnt.length;
  // houses next to the burning wood
  const lost = [];
  for (const o of S.groups) { if (!o.home || o.dead) continue; for (const h of o.houses) if (!h.ruined && burnt.some(c => { const q = cellXY(c); return Math.hypot(q.x - h.x, q.y - h.y) < 22; })) { h.ruined = true; h.ruinT = S.tick; h.ruin = 'burnt'; lost.push([o, h]); } }
  if (lost.length) S._walkingBuildings = null;
  W.fireHouses += lost.length;
  const hit = [...new Set(lost.map(([o]) => o))];
  const fev = log(S, 'fire', `Подсека ${H ? nameCase(H, 'genitive') : `«${g.name}»`} уходит огнём в лес${burnt.length ? `: выгорает ${burnt.length} ${pl(burnt.length, 'участок', 'участка', 'участков')}` : ''}${lost.length ? `, сгорает ${lost.length} ${pl(lost.length, 'дом', 'дома', 'домов')}` : ''}`, st.x, st.y, g.hue, {
    why: sent([dry ? 'стоит засуха' : 'ветер поднялся', lost.length ? `горят дворы ${hit.map(o => `«${o.name}»`).join(', ')}` : '']), who: H ? [H.id] : [], gs: [g.id].concat(hit.filter(o => o !== g).map(o => o.id)), causes: [ev] }).id;
  for (const [o, h] of lost) {
    const ow = h.owner && S._a.get(h.owner);
    if (ow) { bio(S, ow, 'fire', `Дом сгорает в пожаре от подсеки ${H ? nameCase(H, 'genitive') : ''}`.trim(), fev); if (H && ow !== H) bond(S, ow, H, 'enemy', 'спалил мой дом своей подсекой', 0.6, false, fev); }
    if (o !== g) { const k = key(g.id, o.id); S.hostility[k] = clamp((S.hostility[k] || 0) + 0.2, 0, 1); }
  }
}
// once a year: ash runs out, stumps rot
function fieldsYear(S, g) {
  for (const f of g.fields) {
    if (f.ashUntil && S.tick > f.ashUntil) { f.fert = 0.8; f.ashUntil = 0; }
    if (f.stumpsUntil && S.tick > f.stumpsUntil) { f.fert = 1; f.stumpsUntil = 0; }
  }
}
// for the observer
// the right to cut in a neighbour's forest: a neighbour at peace, with forest of its own to spare, sells it for a year
function buyCutRight(S, g) {
  const n = g.members.length, price = 2 + n * 0.3; if (g.treasury < price * 1.5) return false;
  let best = null, bv = -1e9;
  for (const o of S.groups) {
    if (o === g || !o.home || o.dead || (S.hostility[key(g.id, o.id)] || 0) > 0.5 || (o.coldRun || 0) >= 1) continue;
    const d = Math.hypot(o.home.x - g.home.x, o.home.y - g.home.y); if (d > 320) continue;
    let wood = 0; for (let c = 0; c < S.own.length; c++) if (S.own[c] === o.id && S.forest[c] >= FOREST.young && S.wood[c] > 2 && !(S.groves && S.groves[c])) wood++;
    // a village keeps what it needs; it sells only where it has wood to spare
    if (wood < 6 + (o.hearths || 0)) continue;
    const v = wood - d / 40; if (v > bv) { bv = v; best = o; }
  }
  if (!best) return false;
  const W = woodStats(S), ban = best.forestBan, lordB = ban && ban.kind === 'lord' && S._a.get(ban.by), BL = S._a.get(best.leader);
  g.treasury -= price; if (lordB) lordB.wealth += price; else best.treasury += price;
  g.cutRight = { o: best.id, until: S.tick + 360, t: S.tick };
  W.rights++; W.rightsPaid += price; if (lordB) W.rightsLord++;
  const GL = S._a.get(g.leader); if (GL && BL) { bump(GL, BL, 0.04); bump(BL, GL, 0.04); }
  note(S, 'forest', `«${g.name}» покупает у «${best.name}» право рубить лес на год`, g.home.x, g.home.y, best.hue, { why: sent([`у «${g.name}» своего леса в округе не осталось`, `за ${Math.round(price)} ${pl(Math.round(price), 'меру', 'меры', 'мер')} зерна ${lordB ? `${lordB.name} ${fem(lordB, 'пускает', 'пускает')} в свой господский лес` : `«${best.name}» делится лесом, которого у неё вдоволь`}`, 'так лучше, чем рубить тайком']), gs: [g.id, best.id] });
  return true;
}
function woodlandView(S, g) {
  if (!g) return null;
  const ban = g.forestBan, gr = g.grove != null && S.groves && S.groves[g.grove];
  const cr = g.cutRight && g.cutRight.until > S.tick ? { from: (S._g.get(g.cutRight.o) || {}).name || null, until: g.cutRight.until } : null;
  return { cutRight: cr, ban: ban ? { kind: ban.kind, since: ban.t, cells: ban.cells.length, by: (S._a.get(ban.by) || {}).name || null } : null, grove: gr ? { place: ((S.places || []).find(p => p.id === gr.place) || {}).name, since: gr.t } : null, assarts: g.fields.filter(f => f.assart).length, cleared: g.cleared || 0, cold: g.coldRun || 0 };
}
