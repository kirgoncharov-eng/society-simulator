/* ---------- Траты запаса (к «можно играть», шаг 4) ----------
   Разборы 5 и 6: the hero's store grows to 35–55 measures and lies there; what it could buy was a feast for the chief and
   a gift to a man the hero courts for his voice. A household's grain in a village goes to its own people first (Mauss
   1925: the gift binds; Goody 1973: bridewealth and dowry move the wealth of a family with its children). Three ways
   to spend it, each with its price on the button and its outcome in the chronicle, all only by the hero's own orders:
   - bread for kin in hunger: a parent, a grown child, a brother or a sister whose store is gone in a village whose
     granary is short; they remember it (a bond of debt), and the hero is spoken of well;
   - a wedding for a child married in the last half year: for a son a bride price to the bride's family, for a daughter
     a dowry to the young couple, and the other half a feast for the village;
   - a gift to the common granary for one who is not the chief (the chief has his own, 58-chief giveCmd).
   The hero always keeps SPEND_KEEP for his own table. */
// a gift grows with the store: a tenth of what is free for the granary, a sixth for a wedding (разбор 6: stores of 150–185)
const SPEND_KEEP = 3, KIN_BREAD = 3, KIN_COOL = 120, WED_DAYS = 180, WED_MAX = 15, WED_MIN = 3, WED_PART = 1 / 6, DOLE_MAX = 10, DOLE_PART = 0.1, DOLE_COOL = 30;
const kinWord = (a, o) => o.id === a.mother ? 'мать' : o.id === a.father ? 'отец' : (o.mother === a.id || o.father === a.id) ? (o.sex === 'f' ? 'дочь' : 'сын') : (o.sex === 'f' ? 'сестра' : 'брат');
function spendKin(S, a) {
  return S.agents.filter(o => o !== a && o.id !== a.spouse && (o.id === a.mother || o.id === a.father || o.mother === a.id || o.father === a.id
    || (!!a.mother && o.mother === a.mother) || (!!a.father && o.father === a.father)) && o.age >= 15);
}
const spendFree = a => Math.floor(Math.max(0, a.wealth - SPEND_KEEP) * 10) / 10;
function kinHungry(S, o) { const og = o.group && S._g.get(o.group); return o.wealth < 1 && (!og || !og.home || og.treasury < og.members.length * 1.5); }
function wedOf(S, o) { const b = (o.bio || []).filter(x => x[1] === 'marry'); const w = b[b.length - 1]; return o.spouse && w && S.tick - w[0] <= WED_DAYS ? w[0] : null; }
// what the hero could spend his store on now: [{ cmd, to, v, label, sub }]
function spendView(S) {
  const a = heroDeciding(S); if (!a) return null;
  const H = S.hero, free = spendFree(a), g = a.group && S._g.get(a.group), out = [], why = [];
  for (const o of spendKin(S, a)) {
    const w = kinWord(a, o), og = o.group && S._g.get(o.group), where = og && og.id !== a.group ? ` в «${og.name}»` : '';
    if (kinHungry(S, o)) {
      const cool = Math.max(0, ((H.kinT || {})[o.id] ?? -1e9) + KIN_COOL - S.tick);
      if (cool) continue;
      if (free < KIN_BREAD) { why.push(`${w} ${o.name}${where} голодает, но на хлеб родне нужно ${fmtM(KIN_BREAD + SPEND_KEEP)} в запасе`); continue; }
      out.push({ cmd: 'kinbread', to: o.id, v: KIN_BREAD, label: `Отправить хлеба: ${w} ${o.name}${where} голодает — ${fmtM(KIN_BREAD)} из вашего запаса`,
        sub: `у ${nameCase(o, 'genitive')} ${fmtM(Math.max(0, o.wealth))}${og ? `, в амбаре «${og.name}» ${fmtM(Math.max(0, og.treasury))} на ${og.members.length}` : ', без деревни'}; ${fem(o, 'он', 'она')} это запомнит` });
    }
    const wt = (o.mother === a.id || o.father === a.id) && wedOf(S, o);
    if (wt != null && wt !== false && !(H.wed || {})[o.id]) {
      const sp = S._a.get(o.spouse); if (!sp) continue;
      const v = Math.min(WED_MAX, Math.floor(free), Math.max(WED_MIN, Math.round(free * WED_PART)));
      if (v < WED_MIN) { why.push(`на свадьбу ${nameCase(o, 'dative')} нужно ${fmtM(WED_MIN + SPEND_KEEP)} в запасе`); continue; }
      const half = v / 2, inlaw = S._a.get(sp.father) || S._a.get(sp.mother);
      out.push(o.sex === 'm'
        ? { cmd: 'wed', to: o.id, v, label: `Справить свадьбу сыну ${o.name}: ${fmtM(v)} — вено ${inlaw ? nameCase(inlaw, 'dative') : `родне ${nameCase(sp, 'genitive')}`} и пир`, sub: `${fmtM(half)} семье невесты, ${fmtM(half)} на пир: родня невесты будет к вам добрее, деревня запомнит щедрость` }
        : { cmd: 'wed', to: o.id, v, label: `Справить свадьбу дочери ${o.name}: ${fmtM(v)} — приданое и пир`, sub: `${fmtM(half)} молодым на обзаведение, ${fmtM(half)} на пир: деревня запомнит щедрость` });
    }
  }
  if (g && g.home && g.leader !== a.id) {
    const cool = Math.max(0, (H.doleT ?? -1e9) + DOLE_COOL - S.tick), v = Math.min(DOLE_MAX, Math.floor(free), Math.max(1, Math.round(free * DOLE_PART)));
    const n = g.members.length, short = g.treasury < n * 3;
    if (!cool && v >= 1 && short) out.push({ cmd: 'dole', v, label: `Отдать в общий амбар ${fmtM(v)} из своего запаса`, sub: `в амбаре «${g.name}» ${fmtM(Math.max(0, g.treasury))} на ${n} ${pl(n, 'едока', 'едоков', 'едоков')}, станет ${fmtM(Math.max(0, g.treasury) + v)}; вождь и соседи это заметят` });
  }
  return { free, keep: SPEND_KEEP, wealth: a.wealth, acts: out, why };
}
function spendCmd(S, o, kind) {
  const H = S.hero, a = S._a.get(o.by);
  if (!a || !deciding(S, a)) return { ok: false, why: 'тратит свой запас сам герой' };
  const g = a.group && S._g.get(a.group);
  // the gift to the granary keeps the amount the card said while the hero can pay it: an order given is not taken back
  // because the granary filled up by a measure overnight
  if (kind === 'dole') {
    if (!g || !g.home || g.leader === a.id) return { ok: false, why: 'в общий амбар отдаёт житель деревни; у вождя своё дело' };
    if (S.tick - (H.doleT ?? -1e9) < DOLE_COOL) return { ok: false, why: 'вы уже отдавали в этом месяце' };
    const v = Math.min(o.v > 0 ? o.v : DOLE_MAX, Math.floor(spendFree(a)));
    if (!(v >= 1)) return { ok: false, why: `в запасе нужно больше ${fmtM(SPEND_KEEP + 1)}` };
    return doleDo(S, a, g, v);
  }
  const V = spendView(S), x = V && V.acts.find(y => y.cmd === kind && y.to === o.to);
  if (!x) return { ok: false, why: (V && V.why[0]) || 'сейчас тратить не на что' };
  if (kind === 'kinbread') {
    const b = S._a.get(x.to), bg = b.group && S._g.get(b.group);
    a.wealth -= x.v; b.wealth += x.v; (H.kinT || (H.kinT = {}))[b.id] = S.tick;
    bump(b, a, 0.25); a.rep = clamp((a.rep || 0) + 0.02, -1, 1);
    const ev = log(S, 'case', `${a.name} присылает ${fmtM(x.v)} хлеба: ${kinWord(a, b)} ${b.name} голодает${bg && bg.id !== a.group ? ` в «${bg.name}»` : ''}`, b.x, b.y, bg ? bg.hue : 0,
      { who: [a.id, b.id], gs: [a.group, b.group].filter(Boolean), why: sent([`у ${nameCase(b, 'genitive')} кончился свой хлеб`, bg ? `в амбаре «${bg.name}» мало зерна` : 'своей деревни нет', 'родня кормит родню первой']) });
    bond(S, b, a, 'debt', `${fem(a, 'прислал', 'прислала')} хлеба в голод`, 0.4, false, ev.id);
    bio(S, a, 'gift', `Присылает хлеба ${nameCase(b, 'dative')} в голод`, ev.id);
    return { ok: true };
  }
  if (kind === 'wed') {
    const c = S._a.get(x.to), sp = S._a.get(c.spouse), half = x.v / 2, cg = c.group && S._g.get(c.group);
    a.wealth -= x.v; (H.wed || (H.wed = {}))[c.id] = S.tick;
    let to = null;
    if (c.sex === 'm') { to = S._a.get(sp.father) || S._a.get(sp.mother) || sp; to.wealth += half; for (const p of [S._a.get(sp.father), S._a.get(sp.mother), sp]) if (p) bump(p, a, 0.2); }
    else { c.wealth += half; bump(c, a, 0.15); bump(sp, a, 0.2); }
    // the feast: the village eats, the hero's name is spoken
    if (cg) { cg.treasury += half; cg.grain = (cg.grain || 0) + half; for (const id of cg.members) { const m = S._a.get(id); if (m && m !== a) bump(m, a, 0.03); } }
    a.rep = clamp((a.rep || 0) + 0.05, -1, 1); a.status += 0.5;
    const ev = log(S, 'marriage', `${a.name} справляет свадьбу ${c.sex === 'm' ? 'сына' : 'дочери'} ${nameCase(c, 'genitive')}: ${c.sex === 'm' ? `вено ${fmtM(half)}` : `приданое ${fmtM(half)}`} и пир`, c.x, c.y, cg ? cg.hue : 0,
      { who: [a.id, c.id, sp.id, to && to.id].filter(Boolean), gs: [c.group, sp.group].filter(Boolean),
        why: sent([`${a.name} ${fem(a, 'отдал', 'отдала')} ${fmtM(x.v)} из своего запаса`, c.sex === 'm' ? `${to ? to.name : 'родня невесты'} ${to ? fem(to, 'получил', 'получила') : 'получила'} вено` : 'молодым есть с чем начать', 'пир — на всю деревню']) });
    bio(S, a, 'gift', `Справляет свадьбу ${c.sex === 'm' ? 'сына' : 'дочери'} ${nameCase(c, 'genitive')}`, ev.id);
    return { ok: true };
  }
  return { ok: false, why: 'нет такого дела' };
}
function doleDo(S, a, g, v) {
  const H = S.hero;
  a.wealth -= v; g.treasury += v; g.grain = (g.grain || 0) + v; H.doleT = S.tick;
  a.rep = clamp((a.rep || 0) + 0.03, -1, 1);
  const L = S._a.get(g.leader); if (L) bump(L, a, 0.1);
  const ev = log(S, 'case', `${a.name} отдаёт в общий амбар «${g.name}» ${fmtM(v)} своего хлеба`, a.x, a.y, g.hue, { who: [a.id], gs: [g.id], why: sent(['в амбаре мало зерна', `${a.name} не вождь, но кормит деревню из своего`]) });
  bio(S, a, 'gift', `Отдаёт ${fmtM(v)} в общий амбар`, ev.id);
  return { ok: true };
}
