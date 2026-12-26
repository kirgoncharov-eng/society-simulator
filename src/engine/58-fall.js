/* ---------- КМ10.5 После потери власти: что дальше и что новый глава сделал с вашим ---------- */
// A chief the world deposes either stays or, when he is ambitious and has people, leads the loyal off to a new village
// on a throw of the dice (coup, 61-monthly). The hero is not thrown for: the world asks him what next
// (the «fall» question, stops time):
// - stay with the family: the new chief stops seeing a threat in him, the road back is the gathering again;
// - go to a friend: the family moves to a village where someone close lives, if it takes them (moveCmd's rules);
// - lead his own people off: those still loyal to him found a new village with him, the old one is an enemy (as the
//   world's deposed chief does);
// - prepare a return: he stays, his loyal people keep faith, the new chief watches him; the road back is the gathering.
// For three years after, the hero's card shows what came of his rule: his orders (what was built, what was left), the
// share the new chief takes against his, who is still loyal. A world without a playing hero is unchanged: the only
// change in the coup is that the dice are not thrown for a hero (tools/fall-check.mjs).
const FALL_SHOW = 360 * 3, FALL_LEAD = 3;
const FALL_RISE = new Set(['leader', 'found', 'coup', 'heir']);
const FALL_STATE = { standing: 'стоит', worn: 'обветшал', ruin: 'в развалинах' };
const buildWordOf = b => (BUILD_KINDS[b.kind] || {}).word || b.kind;

// those of the village who trust the deposed more than the new chief
function loyalOf(S, g, L, ch) {
  const V = mutFor(S, g); // the village has just stood up on two sides (58-mut): then it is they
  if (V) return g.members.map(id => S._a.get(id)).filter(m => m && m !== L && m !== ch && !unfree(m) && V.has(m.id));
  return g.members.map(id => S._a.get(id)).filter(m => m && m !== L && m !== ch && !unfree(m) && (m.trust[L.id] || 0) > (m.trust[ch.id] || 0));
}
// the village of the one closest to the hero outside his own: a friend, a sworn brother, kin
function friendVillage(S, a) {
  const og = a.group && S._g.get(a.group);
  let best = null, bv = 0.25;
  for (const m of S.agents) {
    if (m === a || m.age < 18 || !m.group || m.group === a.group) continue;
    const g = S._g.get(m.group); if (!g || g.dead || !g.home) continue;
    if (og && (S.hostility[key(og.id, g.id)] || 0) > 0.55) continue;
    const v = (a.trust[m.id] || 0) + Math.max(0, bondW(a, m)) + (kin(a, m) ? 0.4 : 0);
    if (v > bv) { bv = v; best = { m, g }; }
  }
  return best;
}

// the question after the fall (from the coup of 61-monthly and the priest's coup of 57-faith)
function askFall(S, L, g, ch, how, ev) {
  if (!deciding(S, L) || L.group !== g.id || !ch) return;
  const H = S.hero, loyal = loyalOf(S, g, L, ch), fr = friendVillage(S, L);
  // the village's common works raised while he ruled (from his rise, or from the start of this life)
  const from = (L.bio || []).filter(b => FALL_RISE.has(b[1])).reduce((t, b) => Math.max(t, b[0]), H.since || 0);
  H.fall = { g: g.id, gname: g.name, t: S.tick, from, by: ch.id, byName: ch.name, how, ev, take: g.take, orders: (H.orders || []).filter(O => O.g === g.id).map(O => O.n),
    builds: g.builds.filter(b => b.built >= from && b.built <= S.tick && !(b.owner && b.owner.type === 'family')).map(b => b.id) };
  const opts = [['stay', 'Остаться при семье', `Жить в «${g.name}» под рукой ${nameCase(ch, 'genitive')}. Обида утихнет; вернуть власть можно будет только новым сходом.`]];
  if (fr) opts.push(['friend', `Уйти к ${nameCase(fr.m, 'dative')} в «${fr.g.name}»`, `${fr.m.name} ${kin(L, fr.m) ? '— ваша родня' : bondW(L, fr.m) > 0 ? '— близкий вам человек' : 'вам верит'}. Семья переберётся, если в «${fr.g.name}» примут: хлеба хватит и нет вражды.`]);
  if (loyal.length >= FALL_LEAD) opts.push(['lead', `Увести своих (${loyal.length})`, `Поставить свою деревню с теми, кто вам верен. «${g.name}» станет врагом.`]);
  opts.push(['back', 'Готовить возвращение', `Остаться и собирать своих: ${loyal.length ? `${loyal.length} ${pl(loyal.length, 'верный', 'верных', 'верных')} будут ждать вашего слова` : 'верных пока нет'}, а ${ch.name} будет следить за вами.`]);
  ask(S, 'fall', { g2: g.id, who: ch.id, g3: fr ? fr.g.id : null, ev, def: 'stay', title: `Вы больше не глава «${g.name}»: что дальше?`,
    why: [mutFor(S, g) ? `сход выбрал вождём ${nameCase(ch, 'accusative')}: ${S.hero.mut.res[1]} против ${S.hero.mut.res[0]}` : how === 'priest' ? `жрец ${ch.name} низложил вас именем веры` : `${ch.name} ${fem(ch, 'поднял', 'подняла')} переворот`, loyal.length ? `верны вам ${loyal.length} из ${Math.max(1, g.members.length - 2)}` : 'верных вам в деревне не осталось', fr ? `в «${fr.g.name}» живёт ${fr.m.name}` : 'идти не к кому'],
    opts });
}
function fallResolve(S, a, x, opt, said) {
  const g = S._g.get(x.g2), ch = S._a.get(x.who), F = S.hero.fall;
  if (F) F.opt = opt;
  if (!g || g.dead) return said(`«${x.title}»: деревни уже нет`, false);
  if (opt === 'friend') {
    const dest = x.g3 != null && S._g.get(x.g3);
    const r = dest ? moveCmd(S, { by: a.id, to: dest.id }) : { moved: false, why: 'идти не к кому' };
    if (r.moved) return said(`ваша семья перебирается в «${dest.name}»`);
    if (F) F.opt = 'stay';
    return said(`«${dest ? dest.name : 'деревня'}» не принимает: ${r.why || 'отказ'}. Вы остаётесь при семье`, false);
  }
  if (opt === 'lead') {
    const loyal = ch ? loyalOf(S, g, a, ch) : [];
    if (loyal.length < FALL_LEAD || a.group !== g.id) { if (F) F.opt = 'stay'; return said('с вами уже некому идти: вы остаётесь при семье', false); }
    const ng = createGroup(S, a, loyal, g.id);
    S.hostility[key(g.id, ng.id)] = 0.9; S.stats.schisms++;
    if (ch) { bump(ch, a, -0.3); bond(S, ch, a, 'enemy', `${fem(a, 'увёл', 'увела')} людей из «${g.name}»`, 0.6); }
    const ev = log(S, 'schism', `${a.name} ${fem(a, 'уводит', 'уводит')} ${loyal.length} ${one(loyal.length) ? 'верного' : 'верных'} из «${g.name}» и основывает «${ng.name}»`, a.x, a.y, ng.hue, { sides: 1, who: [a.id, ...(ch ? [ch.id] : []), ...loyal.map(m => m.id)], gs: [g.id, ng.id], causes: x.ev ? [x.ev] : undefined,
      why: sent([`${a.name} ${fem(a, 'потерял', 'потеряла')} власть в «${g.name}»`, `с ${fem(a, 'ним', 'ней')} уходят те, кто ${fem(a, 'ему', 'ей')} по-прежнему верит`]) });
    if (!ng.powerEv) powerEvent(S, ng, ev.id);
    memFounding(S, ng, a, ev, 'schism');
    bio(S, a, 'found', `Уводит верных из «${g.name}» и основывает «${ng.name}»`, ev.id);
    if (F) F.ng = ng.id;
    return said(`вы уводите ${loyal.length} ${one(loyal.length) ? 'верного' : 'верных'} и ставите «${ng.name}»`);
  }
  if (opt === 'back') {
    const loyal = ch ? loyalOf(S, g, a, ch) : [];
    if (!goalOf(a, 'power')) goalOpen(S, a, 'power', `Хочет вернуть себе власть в «${g.name}»`, x.ev, { g: g.id, back: 1 });
    for (const m of loyal) bump(m, a, 0.08);
    if (ch) { bump(ch, a, -0.15); if (!bondOf(ch, a)) bond(S, ch, a, 'rival', 'готовит возвращение', 0.4); }
    return said(`вы остаётесь и собираете своих${loyal.length ? `: ${loyal.length} ${pl(loyal.length, 'верный ждёт', 'верных ждут', 'верных ждут')} вашего слова` : ''}; ${ch ? `${ch.name} следит за вами` : ''}`);
  }
  // stay: the new chief stops seeing a threat; the road back is closed for now
  if (ch) { bump(ch, a, 0.25); bump(a, ch, 0.1); }
  const P = goalOf(a, 'power'); if (P) goalEnd(S, a, P, 'abandoned', `оставляет мысль вернуть власть в «${g.name}»`, null, true);
  return said(`вы остаётесь в «${g.name}» при семье; ${ch ? `${ch.name} больше не видит в вас угрозы` : 'обида утихает'}`);
}

// what came of the hero's rule: shown for three years after the fall
function heroFall(S) {
  const a = heroDeciding(S), F = S.hero && S.hero.fall;
  if (!a || !F || S.tick - F.t > FALL_SHOW) return null;
  const g = S._g.get(F.g), L = g && !g.dead ? S._a.get(g.leader) : null, here = !!g && a.group === g.id;
  const ords = (S.hero.orders || []).filter(O => F.orders.includes(O.n)).map(O => ({ what: O.what, st: O.st, word: ORD_ST[O.st], why: O.why, k: O.k }));
  const loyal = here && L && L !== a ? loyalOf(S, g, a, L).length : null;
  const gb = g && !g.dead ? g.builds : [], byId = new Map(gb.map(b => [b.id, b]));
  const yours = (F.builds || []).map(id => { const b = byId.get(id); return b ? { word: buildWordOf(b), state: FALL_STATE[b.state] || b.state, year: Math.floor(b.built / 360) } : { word: id.split(':')[2] ? buildWordOf({ kind: id.split(':')[2] }) : 'постройка', state: 'разобрали' }; });
  const since = gb.filter(b => b.built > F.t && !(b.owner && b.owner.type === 'family')).map(b => buildWordOf(b));
  return { yours, since, from: F.from, t: F.t, how: F.how, gname: F.gname, gone: !g || g.dead, by: F.byName, opt: F.opt || null, here, now: L ? L.name : null, nowYou: L === a,
    take: F.take, takeNow: g && !g.dead ? g.take : null, orders: ords, loyal, ng: F.ng != null && S._g.has(F.ng) ? S._g.get(F.ng).name : null };
}
