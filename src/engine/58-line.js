/* ---------- ИВ7 «Смена поколения связывает жизни»: who decided the child's lot, the parent's deed that goes on, what the heir starts with ---------- */
// The screen of death and of the heir used to take the last three lines of the parent's life. Now it shows, for each
// child, three things if the world holds them, each a real record with its chronicle event:
// - who of those close decided the child's lot: the guardian who took the orphan in, the one who gave him a roof, the
//   one he married, the master who taught him;
// - which deed of the parent goes on in the family: the house, a ряд, a right, a feud, an enemy;
// - with what duty or chance the heir begins: an oath of revenge, an inheritance, a right, a man obliged to the family.
// While the parent lives, the family card shows who would take the small children in and what would go to whom, by the
// same rules the world will use (guardianSee, the share of removeAgent, the widow or the eldest child in the house).
// At the hero's death heroWill keeps, in the hero layer only, what the world forgets with him (his enemies, those
// obliged to him, his house, his grain). Nothing here touches the world or draws a random number (tools/line-check.mjs).
const LINE_ENEMY = 0.3;
const LINE_WED = /^(Выходит замуж|Женится)/; // the wedding itself, not the dowry written under the same kind // the strength of an enmity a child grows into (inheritBonds)
// at the hero's death, before he is forgotten (called from removeAgent): the hero layer only
function heroWill(S, a, why, fev) {
  const H = S.hero; if (!H || H.id !== a.id || (H.will && H.will.id === a.id)) return;
  const g = a.group && S._g.get(a.group), h = g && g.home ? houseOf(g, a.house) : null;
  const kids = S.agents.filter(o => o !== a && (o.mother === a.id || o.father === a.id)), sp = a.spouse && S._a.get(a.spouse);
  const w = Math.max(0, a.wealth), bonds = Object.entries(a.bonds || {});
  const enemies = bonds.filter(([id, b]) => (b[0] === 'enemy' || b[0] === 'rival') && S._a.has(+id)).sort((p, q) => q[1][2] - p[1][2]).slice(0, 3)
    .map(([id, b]) => ({ id: +id, k: b[0], s: Math.round(b[2] * 100) / 100, why: b[3] || '', ev: b[5] || null }));
  const owed = S.agents.filter(o => o !== a && o.bonds && o.bonds[a.id] && o.bonds[a.id][0] === 'debt').slice(0, 3)
    .map(o => ({ id: o.id, why: o.bonds[a.id][3] || '', ev: o.bonds[a.id][5] || null }));
  H.will = { id: a.id, t: S.tick, why, ev: fev || null, g: g ? g.id : null, leader: !!(g && g.leader === a.id),
    house: h && h.owner === a.id ? { g: g.id, h: h.id, ev: h.deathEv || null } : null, w: Math.round(w * 10) / 10,
    share: kids.length ? Math.round(w * (sp ? 0.7 : 1) / kids.length * 10) / 10 : 0, to: kids.length ? 'kids' : sp ? 'spouse' : g ? 'village' : null,
    spouse: sp ? sp.id : null, kids: kids.map(o => o.id), enemies, owed };
}
// an event the hero's family can open: in the feed, the archive or the hero's own memory
const lineEv = (S, id) => !!id && !!(eventById(S, id) || (S.hero && S.hero.mem && S.hero.mem[id]));
const lineFact = (S, text, ev, who, k) => ({ k, text, ev: lineEv(S, ev) ? ev : null, who: who == null ? null : who });
// the child, grown (an agent) or small (a record of S.kids)
const lineSmall = (S, id) => k => k.mo === id || k.fa === id || k.mo0 === id || k.fa0 === id;
function lineParent(S, W) { return personOf(S, W.id) || { id: W.id, name: '?', sex: 'm' }; }
// 1. who decided the child's lot
function lineFate(S, W, p, c, k) {
  if (k) { // a small one: the guardian who took him in, the parent who raises him, or the one who will take him
    const carer = S._a.get(k.mo) || S._a.get(k.fa);
    if (k.mo0 !== undefined && carer) {
      const how = k.wardHow === 'named' ? `опекун, которого ${fem(p, 'назвал', 'назвала')} ${p.name}` : k.wardHow === 'village' ? 'родни не осталось, взяла деревня' : 'родня';
      return lineFact(S, `${carer.name} ${fem(carer, 'берёт', 'берёт')} ${k.sex === 'f' ? 'дочь' : 'сына'} ${nameCase(p, 'genitive')} к себе: ${how}`, k.wardEv, carer.id, 'ward');
    }
    if (carer && carer.id !== W.id) {
      const wed = (p.bio || []).find(b => b[1] === 'marry' && b[3] && LINE_WED.test(b[2]));
      return lineFact(S, `Растёт у ${carer.sex === 'f' ? 'матери' : 'отца'}, ${nameCase(carer, 'genitive')}`, wed && wed[3], carer.id, 'parent');
    }
    const x = guardianSee(S, k, W.id);
    if (x) return lineFact(S, `Возьмёт ${x.o.name}: ${x.how === 'named' ? `опекун по уговору ${nameCase(p, 'genitive')}` : x.how === 'village' ? 'родни нет, возьмёт деревня' : 'родня'}`, x.r && x.r.basis, x.o.id, 'ward');
    return null;
  }
  const G = c.raisedBy && S._a.get(c.raisedBy);
  if (G) {
    const b = (G.bio || []).find(e => e[1] === 'child' && e[3] && (eventById(S, e[3]) || {}).who?.includes(W.id));
    return lineFact(S, `${G.name} ${fem(G, 'вырастил', 'вырастила')} ${nameCase(c, 'accusative')} сиротой`, b && b[3], G.id, 'ward');
  }
  if (c.lodger) {
    const d = (S.deals || []).find(x => x.kind === 'lodge' && (x.state === 'open' || x.state === 'paying') && dealParty(S, x, c.id)), host = d && ryadHolder(S, d);
    if (host && host.id !== c.id) return lineFact(S, `${host.name} ${fem(host, 'пустил', 'пустила')} ${nameCase(c, 'accusative')} к себе на постой`, d.ev, host.id, 'roof');
  }
  const m = c.spouse && S._a.get(c.spouse), wed = m && (c.bio || []).find(e => e[1] === 'marry' && e[3] && LINE_WED.test(e[2]));
  if (m && wed) return lineFact(S, `${c.name}: ${wed[2].charAt(0).toLowerCase()}${wed[2].slice(1)}`, wed[3], m.id, 'wed');
  for (const id in c.bonds || {}) { const b = c.bonds[id], M = S._a.get(+id); if (b[0] === 'mentor' && M && b[5]) return lineFact(S, `${M.name} ${fem(M, 'учит', 'учит')} ${nameCase(c, 'accusative')} ремеслу`, b[5], M.id, 'mentor'); }
  return null;
}
// the parent's house now, or the one the world will give it to (the widow, else the eldest child living in it)
function lineHouse(S, W) {
  const g = W.house && S._g.get(W.house.g), h = g && houseOf(g, W.house.h); if (!h || h.ruined) return null;
  let to = h.owner !== W.id ? S._a.get(h.owner) : null, ev = W.house.ev;
  if (to) { const b = (to.bio || []).find(e => e[1] === 'inheritHouse' && e[0] >= W.t); if (b && b[3]) ev = b[3]; }
  else if (h.owner === W.id) {
    const inside = g.members.map(id => S._a.get(id)).filter(m => m && m.house === h.id && !m.lodger);
    to = inside.find(m => m.id === W.spouse) || inside.filter(m => m.mother === W.id || m.father === W.id).sort((x, y) => y.age - x.age)[0] || null;
  }
  return { h, g, to, ev, now: h.owner !== W.id };
}
// 2. the parent's deed that goes on in the family; for this child first
function lineDeed(S, W, p, c) {
  const out = [], P = nameCase(p, 'genitive');
  const Hs = lineHouse(S, W);
  if (Hs) out.push({ w: Hs.to && c && Hs.to.id === c.id ? 9 : 4, f: lineFact(S, Hs.to ? `Изба ${P} ${Hs.now ? 'досталась' : 'достанется'} ${Hs.to.id === W.spouse ? `${Hs.to.sex === 'f' ? 'вдове' : 'вдовцу'}, ` : ''}${nameCase(Hs.to, 'dative')}` : `Изба ${P} стоит пустая: жить в ней некому`, Hs.ev, Hs.to && Hs.to.id, 'house') });
  for (const d of S.deals || []) {
    if (!(d.state === 'open' || d.state === 'paying') || !isRyad(d) || !(dealParty(S, d, W.id))) continue;
    const g = S._g.get(d.g), heir = heirIn(S, W.id, g), mine = c && heir && heir.id === c.id;
    out.push({ w: mine ? 8 : 5, f: lineFact(S, `Ряд ${P}: ${ryadWhat(S, d)}${heir ? ` — продолжит ${heir.name}` : ''}`, d.ev, heir && heir.id, 'deal') });
  }
  for (const r of S.rights || []) {
    if (r.end !== undefined || r.what === 'ward' || !(r.who === W.id || (r.was || []).some(x => x[0] === W.id))) continue;
    const to = r.who !== W.id ? S._a.get(r.who) : null, g = S._g.get(r.of);
    out.push({ w: to && c && to.id === c.id ? 7 : 3, f: lineFact(S, `Право ${P}: ${RIGHT_WORD[r.what] || r.what}${g ? ` в «${g.name}»` : ''}${to ? ` — теперь у ${nameCase(to, 'genitive')}` : ''}`, r.basis, to && to.id, 'right') });
  }
  for (const x of W.enemies) { const o = S._a.get(x.id); if (o && x.s > LINE_ENEMY) out.push({ w: 2, f: lineFact(S, `Вражда ${P} с ${nameCase(o, 'instrumental')}: ${x.why}`, x.ev, o.id, 'enemy') }); }
  // a deed another child carries on is told on that child's line, not on every one
  const other = id => id != null && c && id !== c.id && (o => !!o && (o.mother === W.id || o.father === W.id))(S._a.get(id));
  const best = out.filter(x => x.f.ev && !other(x.f.who)).sort((p, q) => q.w - p.w)[0];
  return best ? best.f : null;
}
// 3. with what the heir begins: a duty or a chance
function lineStart(S, W, p, c, k) {
  const P = nameCase(p, 'genitive');
  if (!k) {
    const f = c.feud; if (f && f.t >= W.t - 1 && f.v === p.name && !f.done) return { ...lineFact(S, `${c.name} ${fem(c, 'клянётся', 'клянётся')} отомстить «${f.gname}» за ${f.rel}`, f.ev, S._a.has(f.L) ? f.L : null, 'revenge'), tone: 'duty' }; // разбор 5: the one sworn against may be dead: the vow stands, no link to him
    for (const r of S.rights || []) if (r.end === undefined && r.who === c.id && (r.was || []).some(x => x[0] === W.id)) return { ...lineFact(S, `${c.name} ${fem(c, 'получает', 'получает')} право ${P}: ${RIGHT_WORD[r.what] || r.what}`, r.basis, null, 'right'), tone: 'chance' };
    if (W.to === 'kids' && W.kids.includes(c.id) && W.share >= 0.5) return { ...lineFact(S, `От ${p.sex === 'f' ? 'матери' : 'отца'} ${c.name} ${fem(c, 'получает', 'получает')} ${fmtM(W.share)} зерна`, W.ev, null, 'grain'), tone: 'chance' };
  }
  for (const x of W.owed) { const o = S._a.get(x.id); if (o && lineEv(S, x.ev)) return { ...lineFact(S, `${o.name} ${fem(o, 'обязан', 'обязана')} ${nameCase(p, 'dative')}: ${x.why}`, x.ev, o.id, 'owed'), tone: 'chance' }; }
  for (const x of W.enemies) { const o = S._a.get(x.id); if (o && x.s > LINE_ENEMY && lineEv(S, x.ev) && (k || (c.bonds && c.bonds[o.id]))) return { ...lineFact(S, `Враг рода — ${o.name}: ${k ? 'вырастет с этой враждой' : x.why}`, x.ev, o.id, 'enemy'), tone: 'duty' }; }
  if (k && W.to === 'village' && W.w >= 1) return { ...lineFact(S, `Запас ${P} — ${fmtM(W.w)} зерна — ушёл в амбар деревни: своего у ${k.sex === 'f' ? 'дочери' : 'сына'} нет`, W.ev, null, 'grain'), tone: 'duty' };
  return null;
}
// the screen of death and of the heir: for each child, the three links (only those the world holds)
function lineView(S) {
  const H = S.hero; if (!H || !H.dead) return null;
  const W = H.will && H.will.id === H.id ? H.will : null; if (!W) return null;
  const p = lineParent(S, W), out = [];
  for (const c of S.agents.filter(o => o.mother === W.id || o.father === W.id || (o.parents && o.parents.includes(W.id))).sort((x, y) => y.age - x.age))
    out.push({ id: c.id, name: c.name, sex: c.sex, small: false, fate: lineFate(S, W, p, c, null), deed: lineDeed(S, W, p, c), start: lineStart(S, W, p, c, null) });
  for (const k of (S.kids || []).filter(lineSmall(S, W.id)))
    out.push({ t: k.t, sex: k.sex, small: true, fate: lineFate(S, W, p, null, k), deed: lineDeed(S, W, p, null), start: lineStart(S, W, p, null, k) });
  for (const x of out) for (const key of ['fate', 'deed', 'start']) if (x[key] && !x[key].ev && x[key].k !== 'parent') x[key] = null; // only records with an event; the parent who raises him is a fact of today
  return { id: W.id, name: p.name, sex: p.sex, t: W.t, heirs: out };
}
// the family card while the parent lives: who would take the small ones in, what would go to whom
function lineAhead(S) {
  const H = S.hero, a = H && !H.dead && S._a.get(H.id); if (!a) return null;
  const g = a.group && S._g.get(a.group), sp = a.spouse && S._a.get(a.spouse);
  const kids = S.agents.filter(o => o !== a && (o.mother === a.id || o.father === a.id)), small = (S.kids || []).filter(lineSmall(S, a.id));
  const raise = small.map(k => {
    const other = [S._a.get(k.mo), S._a.get(k.fa)].find(o => o && o !== a);
    if (other) return { sex: k.sex, t: k.t, name: k.name, who: other.id, text: `останется с ${other.sex === 'f' ? 'матерью' : 'отцом'}, ${nameCase(other, 'instrumental')}`, how: 'parent' };
    const x = guardianSee(S, k, a.id);
    return x ? { sex: k.sex, t: k.t, name: k.name, who: x.o.id, how: x.how, ev: x.r ? x.r.basis : null, text: `возьмёт ${x.o.name}: ${x.how === 'named' ? 'опекун по вашему уговору' : x.how === 'village' ? 'родни нет — возьмёт деревня' : x.how === 'sib' ? 'старший брат или сестра' : 'родня'}` }
      : { sex: k.sex, t: k.t, name: k.name, who: null, how: 'none', text: 'взять некому: ни опекуна, ни родни, ни деревни' };
  });
  const gets = [], w = Math.max(0, a.wealth);
  if (kids.length) gets.push({ k: 'grain', text: `Зерно (${fmtM(w)}): ${kids.length === 1 ? kids[0].name : `${kids.length} взрослым детям`} — по ${fmtM(w * (sp ? 0.7 : 1) / kids.length)}${small.length ? '; малым — ничего, их кормит тот, кто растит' : ''}` });
  else if (sp) gets.push({ k: 'grain', text: `Зерно (${fmtM(w)}): ${nameCase(sp, 'dative')}${small.length ? ', на малых детей' : ''}` });
  else if (g) gets.push({ k: 'grain', text: `Зерно (${fmtM(w)}): половина — в амбар деревни${small.length ? ', детям своего не останется' : ''}` });
  const h = g && g.home ? houseOf(g, a.house) : null;
  if (h && h.owner === a.id) {
    const inside = g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.house === h.id && !m.lodger);
    const to = inside.find(m => m.id === a.spouse) || inside.filter(m => m.mother === a.id || m.father === a.id).sort((x, y) => y.age - x.age)[0];
    gets.push({ k: 'house', who: to ? to.id : null, text: to ? `Изба — ${nameCase(to, 'dative')}${to.id === a.spouse ? '' : ': старший из детей, кто живёт в ней'}` : 'Изба опустеет: жить в ней из семьи некому' });
  }
  const heir = heirIn(S, a.id, g);
  const ds = (S.deals || []).filter(d => (d.state === 'open' || d.state === 'paying') && isRyad(d) && dealParty(S, d, a.id));
  if (ds.length) gets.push({ k: 'deal', who: heir ? heir.id : null, ev: ds[0].ev, text: `${ds.length === 1 ? `Ряд (${ryadWhat(S, ds[0])})` : `${ds.length} ${pl(ds.length, 'ряд', 'ряда', 'рядов')}`}: ${heir ? `продолжит ${heir.name}` : 'продолжить некому — кончится'}` });
  const en = Object.entries(a.bonds || {}).filter(([id, b]) => b[0] === 'enemy' && b[2] > LINE_ENEMY && S._a.has(+id)).sort((p, q) => q[1][2] - p[1][2])[0];
  if (en && small.length) gets.push({ k: 'enemy', who: +en[0], ev: en[1][5] || null, text: `Вражда с ${nameCase(S._a.get(+en[0]), 'instrumental')} перейдёт к детям, когда вырастут` });
  return { raise, gets: gets.slice(0, 4), spouse: sp ? sp.id : null };
}
// ИВ8: «Закончить сагу» on the death screen. The page used to write S.hero.ended into its own copy of the world, and the
// next day from the runner wrote over it; now it is an order like the rest. The hero's layer only.
function endCmd(S, o) {
  if (!S.hero || !S.hero.dead) return { ok: false, why: 'сага кончается только после смерти героя' };
  S.hero.ended = o.how === 'stop' ? 'сага окончена по вашей воле' : 'род прервался';
  return { ok: true };
}
