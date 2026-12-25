/* ---------- Имена детей героя (docs/HERO.md, «Имя ребёнка») ----------
   A child of the world has no name until he is fifteen (52-people growUp): nobody but his parents would ask. But the
   player raised a nameless «сын, 3 года», sat by a nameless bed and buried a nameless child. So the small children of the
   deciding hero have names from the first day: one in the sound of the village, and on the day of the birth the player may
   choose another — a dead grandparent's, or let a friend give it (an honour the friend remembers). The name stays: in the
   illness, in the family, on the heir's card, and at fifteen the child enters the world under it.
   Nothing here touches the world's own generator: names come from a hash, a world without a hero has no named children. */
const KID_NAME_DAYS = 60, KID_NAMER = 0.12; // how long the name may still be changed; what the honour is worth to a friend
const kidMine = (S, k) => { const H = S.hero; return !!(H && H.decide && !H.dead && (k.mo === H.id || k.fa === H.id)); };
const kidSyl = (S, k) => { const g = S._g.get(k.g), s = g && g.cult && g.cult.syl; return s && s.length >= 6 ? s : SYL.map((x, i) => i); };
// the n-th name of this child that nobody of the village and none of the family bears
function kidSound(S, k, n) {
  const syl = kidSyl(S, k), g = S._g.get(k.g), busy = new Set([...(g ? g.members : []).map(id => (S._a.get(id) || {}).name), ...S.agents.filter(a => a.mother === k.mo || a.father === k.fa).map(a => a.name), ...(S.kids || []).filter(c => c !== k && c.name).map(c => c.name)]);
  let left = n; const h = Math.abs(k.t) * 131 + (k.mo || 0) * 7919 + (k.sex === 'f' ? 5 : 0);
  for (let i = 0; i < 60; i++) {
    const p = Math.floor(kidHash(h + i * 17 + 3) * syl.length); let q = Math.floor(kidHash(h + i * 29 + 11) * syl.length); if (q === p) q = (p + 3) % syl.length;
    const x = SYL[syl[p]] + SYL[syl[q]], nm = x[0].toUpperCase() + x.slice(1);
    if (x.length < 4 || x.length > 7 || busy.has(nm)) continue;
    if (!left--) return nm; busy.add(nm);
  }
  return null;
}
// the names the parents may still choose: [{ nm, for: a dead one | by: a living friend }], the first is the child's now
function kidNames(S, k) {
  const a = S.hero && S._a.get(S.hero.id); if (!a || !kidMine(S, k) || !k.name || k.tale) return [];
  const out = [{ nm: k.name }], sp = a.spouse && S._a.get(a.spouse);
  if (k.named || S.tick - k.t > KID_NAME_DAYS) return out;
  const taken = new Set([k.name, ...S.agents.filter(o => o.mother === a.id || o.father === a.id).map(o => o.name), ...(S.kids || []).filter(c => c !== k && kidMine(S, c)).map(c => c.name)]);
  const old = [a, sp].filter(Boolean).flatMap(p => [p.father, p.mother]).filter(id => id && !S._a.has(id)).map(id => personOf(S, id)).find(p => p && p.name && p.sex === k.sex && !taken.has(p.name));
  if (old) out.push({ nm: old.name, for: old.id, text: `в честь ${k.sex === 'f' ? 'бабушки' : 'деда'} ${nameCase(old, 'genitive')}` });
  const near = Object.entries(a.bonds || {}).filter(([id, b]) => b[0] === 'friend' || b[0] === 'sworn').map(([id, b]) => [S._a.get(+id), b[2] + (b[0] === 'sworn' ? 1 : 0)]).filter(([o]) => o && bondW(o, a) >= 0 && o.group === a.group)
    .sort((x, y) => y[1] - x[1] || x[0].id - y[0].id).map(x => x[0]);
  const g = a.group && S._g.get(a.group), by = near[0] || (g ? g.members.map(id => S._a.get(id)).filter(o => o && o.id !== a.id && o.id !== a.spouse && o.age >= 18 && !kin(o, a) && (o.trust[a.id] || 0) >= 0.25).sort((x, y) => y.trust[a.id] - x.trust[a.id] || x.id - y.id)[0] : null);
  const nm = by && kidSound(S, k, 1); if (nm) out.push({ nm, by: by.id, text: `имя выберет ${by.name}` });
  const own = out.length < 3 && kidSound(S, k, 2); if (own) out.push({ nm: own, text: 'просто нравится, как звучит' });
  return out;
}
// the player's choice (the intent «name»), within two months of the birth
function kidNameCmd(S, o) {
  const k = (S.kids || []).find(c => c.t === o.t && c.mo === o.mo); if (!k || !kidMine(S, k)) return { ok: false, why: 'такого ребёнка в доме нет' };
  const x = kidNames(S, k).find(n => n.nm === o.nm); if (!x) return { ok: false, why: 'имя уже дано' };
  k.name = x.nm; k.named = 1; const pg = Object.values(S.hero.mem || {}).find(m => m.born && m.born[0] === k.t && m.born[1] === k.mo); if (pg) pg.text = pg.text.replace(/ [^ ]+$/, ` ${k.name}`);
  if (x.for) { k.nameWhy = x.text; k.nameFor = x.for; }
  if (x.by) {
    const b = S._a.get(x.by), a = S._a.get(S.hero.id); k.nameWhy = x.text; k.nameBy = b.id;
    b.trust[a.id] = clamp((b.trust[a.id] || 0) + KID_NAMER, -1, 1); bio(S, b, 'named', `Даёт имя ${k.sex === 'f' ? 'дочери' : 'сыну'} ${nameCase(a, 'genitive')}: ${k.name}`);
  }
  return { ok: true, name: k.name };
}
// a child the hero raises without a name (born before him, or taken in) gets one
function kidNamesDay(S) { if (S.kids && S.hero && S.hero.decide && !S.hero.dead) for (const k of S.kids) if (!k.name && !k.tale && kidMine(S, k)) k.name = kidSound(S, k, 0) || undefined; }
// at fifteen he enters the world under his name
function kidGrownName(S, k, a) {
  if (!k.name || k.tale) return;
  a.name = k.name; delete a.namedFor; if (k.nameFor) a.namedFor = k.nameFor;
}
function kidGrownWhy(S, k, a) {
  if (!k.name || k.tale) return;
  if (k.nameWhy) bio(S, a, 'named', k.nameBy ? `Имя ${fem(a, 'ему', 'ей')} ${fem(S._a.get(k.nameBy) || personOf(S, k.nameBy) || a, 'дал', 'дала')} ${(S._a.get(k.nameBy) || personOf(S, k.nameBy) || {}).name || 'друг семьи'}` : `${fem(a, 'Назван', 'Названа')} ${k.nameWhy}`);
}
// he is grown: a page of the hero's memory and a line, never a stop (49-life)
function heroLifeGrown(S, a) {
  const H = S.hero, me = H && H.decide && !H.dead && S._a.get(H.id); if (!me || (a.mother !== H.id && a.father !== H.id && a.raisedBy !== H.id)) return;
  const g = a.group && S._g.get(a.group), w = fem(a, 'сын', 'дочь');
  heroLife(S, 'grown', `${fem(a, 'Сын', 'Дочь')} ${nameCase(me, 'genitive')} ${a.name} уже ${fem(a, 'взрослый', 'взрослая')}`, { who: [a.id], gs: g ? [g.id] : undefined, x: a.x, y: a.y, why: `${fem(a, 'Ему', 'Ей')} пятнадцать.`, you: `${fem(a, 'Ваш', 'Ваша')} ${w} ${a.name} ${fem(a, 'вырос', 'выросла')}: теперь ${fem(a, 'он', 'она')} работает и решает ${fem(a, 'сам', 'сама')}` });
}
const kidNm = k => (k && k.name ? ` ${k.name}` : '');
