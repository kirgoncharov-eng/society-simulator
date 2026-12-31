/* ---------- КМ4 «Род и наследник»: сватовство, опека, забота о детях, передача знания (модель m80) ---------- */
// The author's rule stands: the heir is only one's own living child. What the measure КМ0.2 showed missing (LINEAGE.md):
// two thirds of broken lines are a hero dead without children, most of them men never married, because in the world
// only a woman chose a husband. So:
// - a man seeks a wife too (courtMonth): he goes to the woman he likes best, she and her kin answer by the same reckoning a
//   woman uses (matchScore); a refusal says why. The hero courts by the same rule (SIM order «court»).
// - an orphan is taken in by a guardian named in advance (a ряд of care, right «ward»), a grown brother or sister, a
//   grandparent, an aunt or an uncle (guardianFor);
// - a hero may feed his children from his own store first, and take his family to a village that will have them (move);
// - at the hero's death his child carries on what concerns the family: his own deeds, his deals, the secrets told him
//   (knowledge «kin»), and a minor heir may be named: play resumes when the child is grown.
const COURT_P = 0.07;            // a single man's chance in a month to go courting (a woman's to choose is 0.14)
const COURT_MIN = -0.4;          // the same threshold a woman's own choice uses
function matchScore(S, f, m, d, gm, gf) {
  return peopleBond(S, f, m) + (m.group && m.group === f.group ? 0.8 : 0) + (f.trust[m.id] || 0) + bondW(f, m) + Math.min(0, bondW(S._a.get(f.father), m), bondW(S._a.get(f.mother), m)) + 0.3 * (m.rep || 0) + 0.02 * m.status + matchPull(S, f, m) + marriageWorth(S, f, m) + meetPull(S, f, m) - d / 600 - (gm && gf && gm !== gf ? cdist(gm, gf) * 0.6 : 0);
}
const kinStats = S => S.stats.kin || (S.stats.kin = { courted: 0, wed: 0, refused: 0, ward: 0, wardKin: 0, wardNamed: 0, wardVillage: 0, moved: 0, fed: 0, heirs: 0 });
// why she says no, in words (for the chronicle and the hero)
function courtWhy(S, f, m) {
  const why = [], d = Math.hypot(m.x - f.x, m.y - f.y), gf = S._g.get(f.group), gm = S._g.get(m.group);
  if (f.spouse) why.push(`${f.name} уже замужем`);
  if (kin(m, f)) why.push('они родня');
  if (Math.abs(m.age - f.age) > 14) why.push('слишком велика разница в годах');
  if (m.group !== f.group && d > 320) why.push('живут слишком далеко');
  if (bondW(f, m) < 0) why.push(`${f.name} держит на него обиду`);
  if (Math.min(0, bondW(S._a.get(f.father), m), bondW(S._a.get(f.mother), m)) < 0) why.push('её родня против');
  if (gf && gm && gf !== gm && (S.hostility[key(gf.id, gm.id)] || 0) > 0.55) why.push('между их деревнями вражда');
  if ((f.trust[m.id] || 0) < -0.1) why.push(`${f.name} ему не верит`);
  if ((m.rep || 0) < -0.3) why.push('о нём дурная слава');
  return why;
}
// a man goes to the woman he likes best of a few he knows; she and her kin answer
function courtMonth(S, singles, men) {
  const women = singles.filter(a => a.sex === 'f' && !a.spouse);
  if (!women.length) return;
  for (const m of men) {
    if (m.spouse || m.vow || rnd(S) > COURT_P || deciding(S, m)) continue; // a hero who decides goes courting by his own order
    let best = null, bv = -9;
    for (let t = 0; t < 8; t++) {
      const f = women[Math.floor(rnd(S) * women.length)];
      if (f.spouse || Math.abs(m.age - f.age) > 14 || kin(m, f)) continue;
      const d = Math.hypot(m.x - f.x, m.y - f.y); if (m.group !== f.group && d > 320) continue;
      // what he looks for: whom he trusts and likes, near, of good name
      const v = (m.trust[f.id] || 0) + bondW(m, f) + (f.group === m.group ? 0.6 : 0) + 0.2 * (f.rep || 0) - d / 600;
      if (v > bv) { bv = v; best = f; }
    }
    if (!best) continue;
    const r = courtAnswer(S, best, m);
    if (r.ok && !askWed(S, best, m)) marry(S, best, m);
  }
}
// her answer, by the reckoning a woman uses to choose (matchScore), and the hostility of the villages
function courtAnswer(S, f, m, loud) {
  const St = kinStats(S); St.courted++;
  const gf = S._g.get(f.group), gm = S._g.get(m.group), d = Math.hypot(m.x - f.x, m.y - f.y);
  const v = f.spouse || kin(m, f) || Math.abs(m.age - f.age) > 14 || (m.group !== f.group && d > 320) ? -9 : matchScore(S, f, m, d, gm, gf);
  const hh = gf && gm && gf !== gm ? (S.hostility[key(gf.id, gm.id)] || 0) : 0;
  const ok = v >= COURT_MIN && hh <= 0.55;
  if (ok) { St.wed++; return { ok: true }; }
  St.refused++;
  const why = courtWhy(S, f, m);
  if (!why.length) why.push(`${f.name} не по сердцу этот жених`);
  if (loud) {
    const ev = note(S, 'marriage', `${m.name} сватается к ${nameCase(f, 'dative')} — отказ`, f.x, f.y, gf ? gf.hue : 0, { who: [m.id, f.id], gs: [f.group, m.group].filter(Boolean), why: sent(why) });
    bio(S, m, 'love', `Сватается к ${nameCase(f, 'dative')}: отказ`, ev.id);
    return { ok: false, why, ev: ev.id };
  }
  return { ok: false, why };
}

/* ----- guardianship: who takes in an orphan ----- */
// who would take the orphan in, and why — read-only (ИВ7: the family card shows it while the parent lives);
// skip: one who cannot be the guardian (the parent himself, in a forecast)
function guardianSee(S, k, skip) {
  const ok = o => o && o.age >= 18 && o.age < 65 && !o.captive && o.id !== skip;
  // a guardian his parents named (a ряд of care)
  for (const r of S.rights || []) if (r.what === 'ward' && r.end === undefined && (r.of === k.mo || r.of === k.fa || r.of === k.mo0 || r.of === k.fa0)) { const o = S._a.get(r.who); if (ok(o)) return { o, how: 'named', r }; }
  const par = [k.mo0 ?? k.mo, k.fa0 ?? k.fa].filter(id => id != null);
  // a grown brother or sister
  for (const o of S.agents) if (ok(o) && ((k.mo && o.mother === k.mo) || (k.fa && o.father === k.fa) || par.some(p => o.mother === p || o.father === p))) return { o, how: 'sib' };
  // grandparents and the parents' brothers and sisters
  const gp = new Set();
  for (const p of par) { const sh = S._a.get(p) || (S.shades && S.shades[p]); if (sh) { if (sh.mother) gp.add(sh.mother); if (sh.father) gp.add(sh.father); } }
  for (const id of gp) { const o = S._a.get(id); if (ok(o)) return { o, how: 'kin' }; }
  if (gp.size) for (const o of S.agents) if (ok(o) && !par.includes(o.id) && (gp.has(o.mother) || gp.has(o.father))) return { o, how: 'kin' };
  // no kin left: the village takes the orphan in — the head's house, or a married woman of the village
  const g = S._g.get(k.g);
  if (!g || g.dead || !g.home) return null;
  const L = S._a.get(g.leader);
  if (ok(L)) return { o: L, how: 'village' };
  for (const id of g.members) { const o = S._a.get(id); if (ok(o) && o.sex === 'f' && o.spouse) return { o, how: 'village' }; }
  return null;
}
function guardianFor(S, k) {
  delete k.wardHow;
  const x = guardianSee(S, k); if (!x) return null;
  if (x.how === 'named') { kinStats(S).wardNamed++; k.wardHow = 'named'; }
  else if (x.how === 'kin') kinStats(S).wardKin++;
  else if (x.how === 'village') { kinStats(S).wardVillage++; k.wardHow = 'village'; }
  return x.o;
}
function wardNote(S, k, gd) {
  kinStats(S).ward++;
  if (k.wardEv) return;
  const par = [k.mo0, k.fa0].map(id => id != null && (S._a.get(id) || (S.shades && S.shades[id]))).filter(Boolean);
  const ev = note(S, 'rite', `${gd.name} ${fem(gd, 'берёт', 'берёт')} к себе ${k.sex === 'f' ? 'осиротевшую дочь' : 'осиротевшего сына'}${par.length ? ` ${par.map(p => nameCase(p, 'genitive')).join(' и ')}` : ''}`, gd.x, gd.y, (S._g.get(gd.group) || {}).hue || 0, { who: [gd.id].concat(par.map(p => p.id)), gs: gd.group ? [gd.group] : undefined, why: k.wardHow === 'named' ? 'так было обещано родителям' : k.wardHow === 'village' ? 'родни не осталось: сироту не оставляют одного, берёт деревня' : 'сироту не оставляют одного: берёт родня' });
  k.wardEv = cite(S, ev.id);
  bio(S, gd, 'child', `Берёт к себе сироту`, ev.id);
}

/* ----- the hero's family orders ----- */
// court: ask a woman (or, for a heroine, accept a man's suit) — answered at the day boundary by her reckoning
function courtCmd(S, o) {
  const a = S._a.get(o.by), b = S._a.get(o.to);
  if (!a || !b || a === b) return { ok: false, why: 'нет такого человека' };
  if (a.spouse) return { ok: false, why: 'он уже в браке' };
  if (a.sex === b.sex) return { ok: false, why: 'сватаются к мужчине или к женщине другого пола' };
  if (!grownPair(a, b)) return { ok: false, why: 'рано ещё: сватаются с восемнадцати' };
  if (S.tick - (a.widowT || -1e9) < 360) return { ok: false, why: 'год траура ещё не прошёл' };
  const f = a.sex === 'f' ? a : b, m = a.sex === 'f' ? b : a;
  if (m.spouse || f.spouse) return { ok: false, why: `${b.name} уже в браке` };
  // a heroine asks a man to court her: he weighs her as a man does, she answers as a woman does
  const r = courtAnswer(S, f, m, true);
  if (r.ok) { marry(S, f, m); return { ok: true, wed: true }; }
  return { ok: true, wed: false, why: r.why.join('; ') };
}
// name a guardian for one's children: the person agrees if he is kin or trusts the asker; a right «ward» in the register
function guardianCmd(S, o) {
  const a = S._a.get(o.by), b = S._a.get(o.to);
  if (!a || !b || a === b) return { ok: false, why: 'нет такого человека' };
  if (b.age < 18) return { ok: false, why: 'опекун должен быть взрослым' };
  const yes = kin(a, b) || (b.trust[a.id] || 0) > 0.15 || bondW(b, a) > 0;
  const g = S._g.get(a.group);
  if (!yes) { const ev = note(S, 'rite', `${b.name} не берётся быть опекуном детей ${nameCase(a, 'genitive')}`, b.x, b.y, g ? g.hue : 0, { who: [a.id, b.id], why: `${b.name} не так ${fem(b, 'близок', 'близка')} ${nameCase(a, 'dative')}` }); return { ok: true, agreed: false, ev: ev.id }; }
  for (const r of S.rights || []) if (r.what === 'ward' && r.of === a.id && r.end === undefined) endRight(S, r);
  const ev = log(S, 'rite', `${b.name} ${fem(b, 'обещает', 'обещает')} ${nameCase(a, 'dative')} взять ${fem(a, 'его', 'её')} детей, если ${fem(a, 'он', 'она')} умрёт`, a.x, a.y, g ? g.hue : 0, { who: [a.id, b.id], gs: g ? [g.id] : undefined, why: kin(a, b) ? 'родная кровь' : `${b.name} ${fem(b, 'доверяет', 'доверяет')} ${nameCase(a, 'dative')}` });
  grantRight(S, b.id, 'ward', a.id, ev.id);
  return { ok: true, agreed: true };
}
// feed one's children from one's own store before the common one
function feedCmd(S, o) { const a = S._a.get(o.by); if (!a) return { ok: false, why: 'нет такого человека' }; if (o.stop) delete a.feedKids; else { a.feedKids = 1; kinStats(S).fed++; } return { ok: true }; }
// take one's family to another village: it takes them if it has bread to spare and has not cast them out
function moveCmd(S, o) {
  const a = S._a.get(o.by), g = S._g.get(o.to);
  if (!a || !g || g.dead || !g.home) return { ok: false, why: 'нет такой деревни' };
  if (a.group === g.id) return { ok: false, why: 'он и так там' };
  const og = a.group && S._g.get(a.group);
  if (og && og.leader === a.id) return { ok: false, why: 'глава не уходит от своих' };
  const sp = a.spouse && S._a.get(a.spouse), fam = [a].concat(sp && sp.group === a.group ? [sp] : []);
  const L = S._a.get(g.leader), why = [];
  if (fam.some(m => exiledBy(S, m, g.id))) why.push(`«${g.name}» их уже прогоняла`);
  if (g.treasury < (g.members.length + fam.length + kidsOf(S, a)) * 2) why.push(`в «${g.name}» самим хлеба мало`);
  if (og && (S.hostility[key(og.id, g.id)] || 0) > 0.55) why.push(`«${g.name}» во вражде с их деревней`);
  if (why.length) { const ev = note(S, 'quit', `«${g.name}» не принимает семью ${nameCase(a, 'genitive')}`, g.home.x, g.home.y, g.hue, { who: [a.id].concat(L ? [L.id] : []), gs: [g.id], why: sent(why) }); return { ok: true, moved: false, why: why.join('; '), ev: ev.id }; }
  kinStats(S).moved++;
  const ev = log(S, 'quit', `Семья ${nameCase(a, 'genitive')} перебирается ${og ? `из «${og.name}» ` : ''}в «${g.name}»`, g.home.x, g.home.y, g.hue, { who: fam.map(m => m.id).concat(L ? [L.id] : []), gs: [g.id].concat(og ? [og.id] : []), why: sent([og && og.thirst ? `в «${og.name}» жажда` : og && og.sick ? `в «${og.name}» мор` : 'ищут лучшей доли', L ? `${L.name} ${fem(L, 'принимает', 'принимает')} их` : '']) });
  for (const m of fam) { if (og) (m.quit = m.quit || {})[og.id] = S.tick; join(S, m, g, L ? L.id : null); bio(S, m, 'move', `Перебирается с семьёй в «${g.name}»`, ev.id); }
  return { ok: true, moved: true };
}
// a minor heir: the hero's line resumes in this child when he or she is grown (kids have no id until then)
function heirCmd(S, o) {
  const H = S.hero; if (!H) return { ok: false, why: 'героя нет' };
  const k = (S.kids || []).find(x => (x.mo === H.id || x.fa === H.id || x.mo0 === H.id || x.fa0 === H.id) && x.t === o.t && x.sex === o.sex);
  if (!k) return { ok: false, why: 'такого ребёнка нет' };
  for (const x of S.kids) if (x.heir === H.id) delete x.heir;
  k.heir = H.id; H.waitHeir = 1;
  return { ok: true };
}
function heirGrown(S, k, a) {
  const H = S.hero; if (!H || H.id !== k.heir) return;
  kinStats(S).heirs++;
  setHero(S, a.id, 'heir');
}
// at the hero's death: his child carries on what concerns the family. The register already passes rights to heirs.
function heroInherit(S, H0, H) {
  familyShopInherit(S, H0, H); // The title and building-owned books follow the chosen heir.
  raiseInherit(S, H0, H); // «Строю сам»: what he raised and what he had begun
  for (const id in H0.ev) { const k = H0.ev[id]; if (k[1] === 'self' || k[1] === 'deal' || k[1] === 'told' || k[1] === 'kin') H.ev[id] = [S.tick, 'kin']; }
  H.mem = Object.assign({}, H0.mem || {});
  // Ш3: an heir can inherit the debt but cannot inherit a conversation.
  if (S.secretsP) for (const key in H.mem) if (H.mem[key].private) { delete H.ev[key]; delete H.mem[key]; }
  if (H0.lifeId) H.lifeId = H0.lifeId; // ИВ1: the family's pages keep their own numbers
  if (H0.found) { H.found = Object.assign({}, H0.found); H.finds = (H0.finds || []).slice(); } // КМ11.3: the family knows the places the father walked
  oathsHeroHeir(S, H0, H); // Ш1: the heir takes up the father's words that pass to an heir
  if (H0.union) H.union = H0.union; // КМ12.1: the treaty is the village's, not the father's alone
  H.line = (H0.line || []).concat([{ id: H0.id, since: H0.since, dead: H0.dead || S.tick }]);
  if (H0.onWrong) H.onWrong = H0.onWrong;
  if (H0.decide) H.decide = 1;
  if (H0.leave) H.leave = { ...H0.leave }; // «Успеть»: with whom it was settled, or not (58-dusk)
  themesInherit(S, H0, H); // what the village has already asked this family, and the stories without an end (58-season-turns)
  craftInherit(S, H0, H); // his own trade: the buyers, the neighbours, whose thought the bath was (58-scenes-craft)
  nearInherit(S, H0, H); // «Соседи»: what the father did for others is returned to the heir
}
// the scripted «player» of tools/lineage-play.mjs and the hint on the page: the best match a person could court now
function courtChoices(S, id, n = 5) {
  const a = S._a.get(id); if (!a || a.spouse) return [];
  const out = [];
  for (const b of S.agents) {
    if (b.sex === a.sex || b.spouse || !grownPair(a, b) || b.age >= 52 || b.vow || b.captive || kin(a, b) || Math.abs(a.age - b.age) > 14) continue;
    const d = Math.hypot(a.x - b.x, a.y - b.y); if (a.group !== b.group && d > 320) continue;
    const f = a.sex === 'f' ? a : b, m = a.sex === 'f' ? b : a, gf = S._g.get(f.group), gm = S._g.get(m.group);
    const v = matchScore(S, f, m, d, gm, gf);
    out.push({ id: b.id, name: b.name, age: Math.floor(b.age), group: b.group, v, likely: v >= COURT_MIN, f, m });
  }
  return out.sort((x, y) => y.v - x.v).slice(0, n).map(c => { const why = c.likely ? [] : courtWhy(S, c.f, c.m); delete c.f; delete c.m; c.why = why; return c; });
}
