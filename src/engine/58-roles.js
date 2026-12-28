/* ---------- Положение героя: что даёт роль (модель m84) ---------- */
// The author played «Дело на сезон» with its cases: better, «but still very monotonous — my status and role do not change
// what I can do; as the head of the community there must be new decisions». A chief, a retainer, a master and an old man
// all chose from the same six works. Here the hero's place in his village opens its own works and takes over the
// decisions the world's rules made for whoever holds that place. Nothing is invented: each is a lever the world already
// has, and the rule's own choice is what happens if the player does not answer.
// - Глава деревни (g.leader): the season's works of a chief — keep order, start a building (the chief's order comes
//   before the village's own list in jobs), make ready a raid, make peace and alliance, gather a retinue; his share of
//   the common grain is his order (g.take, the rule drifts it by the leader's greed); the world asks him where its rule
//   chose for him: to raid (warMonth), to pay off or fight a raid on his village (parley), to drive out one of ill fame,
//   to take in a band of wanderers, to make the office hereditary.
// - Дружинник (a.patron is the leader): serve in the retinue — the leader's errands, the watch, his gifts.
// - Мастер (a.master): work to order for the neighbours, take a pupil.
// - Старейшина (50 and older): sit with the elders — judge and reconcile.
// A world without a playing hero is not touched: every hook asks deciding(S, …) first.

const ROLE_SEASON = { rule: 1, build: 1, build2: 1, raid: 1, peace: 1, retinue: 1, guard: 1, trade: 1, teach: 1, elder: 1 };
const CHIEF_K = ['rule', 'build', 'raid', 'peace', 'retinue'];
const SHARE_LVL = { low: 0.05, high: 0.4 };
const RET_GIFT = 1.5;            // grain a chief gives a new retainer to set him up
const RAID_PREP = 15;            // days to gather and arm the band before the question «go?»
const BUILD_WHY = {
  field: 'Новое поле: больше хлеба с будущей жатвы. Если чистой земли нет — расчищают лес.',
  granary: 'Амбар: хлеб лежит дольше, запас на зиму больше.',
  palisade: 'Частокол: набегу труднее взять деревню.',
  tower: 'Дозорная вышка: врасплох не застанут.',
  workshop: 'Мастерская: орудия, а с ними и урожай.',
  bath: 'Баня: хворых меньше.',
  shrine: 'Святилище: деревня крепче держится вместе.',
  fboat: 'Лодка: рыбаки кормят деревню.'
};
const BUILD_ACC = { field: 'новое поле', granary: 'амбар', palisade: 'частокол', tower: 'дозорную вышку', workshop: 'мастерскую', bath: 'баню', shrine: 'святилище', fboat: 'лодку' };
const BUILD_NOM = { field: 'новое поле', granary: 'амбар', palisade: 'частокол', tower: 'дозорная вышка', workshop: 'мастерская', bath: 'баня', shrine: 'святилище', fboat: 'лодка' };
const roleSkillJob = j => ['farm', 'wood', 'build', 'stone', 'craft', 'gather', 'hay'].includes(j);
const oddsWord = o => (o > 0.75 ? 'перевес за вами' : o > 0.55 ? 'силы скорее за вами' : o > 0.4 ? 'силы почти равны' : 'они сильнее');
const unhappy = (S, g) => g.members.reduce((n, id) => { const m = S._a.get(id); return n + (m && m.id !== g.leader && m.age >= 16 && m.res > 0.45 ? 1 : 0); }, 0);

// the hero's places in his village
function rolesOf(S, a, g) {
  const out = [];
  if (!a || !g || !g.home || g.dead) return out;
  const L = S._a.get(g.leader);
  if (L === a) out.push('chief');
  else if (L && a.patron === L.id && a.age >= 16) out.push('retainer');
  if (a.master && a.master !== 'guard' && TITLE[a.master]) out.push('master');
  if (a.age >= 50 && L !== a) out.push('elder');
  return out;
}

/* --- what a chief may start building --- */
function chiefSite(S, g, k) {
  if (k === 'field') return seasonOf(S.tick, S.climate) !== 0 ? (fieldSpot(S, g) || clearSpot(S, g)) : null;
  if (k === 'bath') { const t = placeBy(S, g, 'tower'); return placeBy(S, g, 'bath') || (t && { ...t, kind: 'bath', need: BUILD_KINDS.bath.need }); }
  return placeBy(S, g, k);
}
function chiefBuilds(S, g) {
  const n = g.members.length, out = [];
  if (g.fields.length < Math.ceil(n / 2.2) + 1 && seasonOf(S.tick, S.climate) !== 0) out.push('field');
  if (!g.granary && n >= 4) out.push('granary');
  if (!g.walls && g.houses.length >= 3 && (g.threat || 0) > 0.2) out.push('palisade');
  if (!fortOf(g, 'tower') && (g.threat || 0) > 0.3) out.push('tower');
  if (!g.workshop && g.stoneCell != null && n >= 5) out.push('workshop');
  if (!buildOf(g, 'bath') && n >= 8) out.push('bath');
  if (!g.shrine && n >= 6) out.push('shrine');
  if ((g.landing || g.shoreAt) && (g.fboats || 0) < Math.ceil(n / 6)) out.push('fboat');
  // Дело вождя: the order is shuffled by the day and the village, not by the world's dice — the hero's sheet and
  // «Моё дело» read these offers, and a read must not move the world (a chief on the hunt could shift it before)
  let h = (S.tick * 2654435761 + g.id * 40503) >>> 0;
  for (let i = out.length - 1; i > 0; i--) { h = (Math.imul(h ^ (h >>> 15), 2246822519) + i) >>> 0; const j = h % (i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out.filter(k => k === 'field' || chiefSite(S, g, k)).slice(0, 2);
}
const chiefHeld = (S, g) => { const B = S.hero && S.hero.build; return B && B.hand && !B.begun && B.g === g.id ? B.k : null; };
const buildNeed = (g, k) => { const K = BUILD_KINDS[k]; return k === 'field' || !K ? 0 : (K.wood || 0); };
// jobs: what the chief ordered is begun first, once the timber is in (it waits for the thaw like any building)
function heroBuildSite(S, g) {
  const B = S.hero.build, a = heroDeciding(S);
  if (!a || B.begun || B.g !== g.id || g.leader !== a.id) return false;
  const mine = B.at ? placeTake(S, g, B) : null; // КМ9.2: the place the chief chose, if it is still free
  const site = mine || chiefSite(S, g, B.k);
  if (!site) { orderBuildTry(S, g, B, null, false); return false; } // КМ9.1: why it was not begun goes into the journal
  if (B.k === 'field') g.site = site;
  else if (!beginSite(S, g, site)) { if (mine && placeGround(S, g, site)) placeLost(S, B, 'место заняли'); orderBuildTry(S, g, B, site, false); return false; }
  B.begun = S.tick; B.site = g.site && g.site.id;
  orderBuildTry(S, g, B, site, true);
  B.handsAsk = 1; // КМ9.3: how many hands, and who leads — asked once jobs() has set the village to work
  return true;
}
// a workshop is of stone too: what is short is said on the card, and it is carried in for the ordered one as the timber is
const stoneShort = (g, k) => { const K = BUILD_KINDS[k], need = K && k !== 'field' ? K.stone || 0 : 0; return (g.stone || 0) < need ? `${Math.floor(g.stone || 0)} из ${need}` : ''; };
function heroBuildStone(S, g) { const B = S.hero.build; return !B.begun && B.g === g.id && !!stoneShort(g, B.k); }
function heroBuildWood(S, g) { const B = S.hero.build; return !B.begun && B.g === g.id && g.wood < buildNeed(g, B.k) + 1; }

/* --- whom a chief could raid, or make peace with --- */
// slack: an order given in the morning is carried out at the day's end, and a neighbour a hair poorer by then is still the one
function raidTarget(S, g, slack = 1) {
  let best = null, bv = 0; const mine = g.treasury / Math.max(1, g.members.length);
  for (const B of S.groups) {
    if (B === g || !B.home || B.dead || B.monastery || allied(S, g.id, B.id) || B.lord === g.id || B.members.length < 3) continue;
    const k = key(g.id, B.id), h = S.hostility[k] || 0, rich = B.treasury / Math.max(1, B.members.length);
    if ((S.truce[k] || 0) > S.tick || (h < 0.12 * slack && rich < (mine * 1.5 + 2) * slack)) continue; // a peaceful neighbour is raided only for his bread
    if (Math.hypot(B.home.x - g.home.x, B.home.y - g.home.y) > 460 || !reach(S, g.home.x, g.home.y, B.home.x, B.home.y)) continue;
    const v = h * 2 + rich / 10; if (v > bv) { bv = v; best = B; }
  }
  return best;
}
function raidOdds(S, g, B) {
  let pa = 0; for (const m of warband(S, g)) pa += fightPow(m, g);
  const pd = defence(S, B, g.home); return pa * pa / (pa * pa + pd * pd + 1e-6);
}
function peaceTarget(S, g) {
  let best = null, bv = -1;
  for (const B of S.groups) {
    if (B === g || !B.home || B.dead || allied(S, g.id, B.id) || !S._a.get(B.leader)) continue;
    const d = Math.hypot(B.home.x - g.home.x, B.home.y - g.home.y); if (d > 450) continue;
    const h = S.hostility[key(g.id, B.id)] || 0, v = h > 0.1 ? 1 + h : 0.5 - d / 1000;
    if (v > bv) { bv = v; best = B; }
  }
  return best;
}
// разбор 4: a retinue is a few: the card and the council offered more men month after month until all the young were in it
const retinueMax = g => Math.max(2, Math.round(g.members.length / 4));
const retinueN = (S, g, a) => g.members.filter(id => { const m = S._a.get(id); return m && m.patron === a.id; }).length;
function retinuePicks(S, g, a) {
  const room = retinueMax(g) - retinueN(S, g, a); if (room <= 0) return [];
  return g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.patron !== a.id && !kin(m, a) && !unfree(m) && m.age >= 17 && m.age <= 40 && m.energy > 0.3)
    .sort((p, q) => q.skill - p.skill || p.id - q.id).slice(0, Math.min(2, room));
}
function pupilFor(S, g, a) {
  return g.members.map(id => S._a.get(id)).filter(m => m && m !== a && !m.master && m.age >= 12 && m.age <= 22 && !unfree(m) && ((m.xp && m.xp[a.master]) || 0) < 0.9)
    .sort((p, q) => ((q.trust[a.id] || 0) + (kin(q, a) ? 0.3 : 0)) - ((p.trust[a.id] || 0) + (kin(p, a) ? 0.3 : 0)) || p.id - q.id)[0] || null;
}

/* --- the works a place opens, in the season's question --- */
function roleOptions(S, a, g) {
  const opts = [], data = {}, R = rolesOf(S, a, g), n = g.members.length;
  if (R.includes('chief')) {
    const un = unhappy(S, g);
    opts.push(['rule', 'Править: держать порядок', `Разбирать ссоры, следить за работой, говорить с недовольными. Сейчас недовольных ${un} из ${n - 1}.`]);
    // what he has laid out on the map himself (58-town-raise) the council does not put another building in place of: it may only be
    // gone on with. He takes his word back where he gave it: «Строить»
    const HB = S.hero.build, held = chiefHeld(S, g), bs = chiefBuilds(S, g).filter(k => !held || k === held); data.build = bs;
    const pend = HB && !HB.begun && HB.g === g.id ? orderOpen(S, O => O.n === HB.o) : null; // КМ9.1
    const priced = data.priced = []; // совет при цене: the options whose price is said
    const say = (o, P) => { if (P.length) priced.push(o); return priceSay(P); }; // o: what is chosen (b:<kind>, raid:<id>, peace:<id>)
    bs.forEach((k, i) => {
      const need = buildNeed(g, k);
      if (pend && pend.bk !== k) priced.push('b:' + k); // the word he gave before is dropped: that is a price too
      opts.push([i ? 'build2' : 'build', `Затеять ${BUILD_ACC[k]}`, `${BUILD_WHY[k]} ${k === 'field' ? 'Работают все свободные руки.' : g.wood >= need ? `Брёвен хватает: нужно ${need}, в общине ${Math.floor(g.wood)}.` : `Нужно ${need} ${pl(need, 'воз', 'воза', 'возов')} брёвен, в общине ${Math.floor(g.wood)}: сперва навозят.`}${stoneShort(g, k) ? ` Камня ${stoneShort(g, k)}: сначала наносят.` : ''}${seasonOf(S.tick, S.climate) === 0 && k !== 'field' ? ' Зимой не строят: начнут, как сойдёт мороз.' : ''}${pend ? pend.bk === k ? ` Это ваше прежнее слово: ${pend.why}.` : ` Прежнее ваше слово — ${pend.what} (${pend.why}) — будет снято.` : ''}${say('b:' + k, chiefPrice(S, a, g, k))}`]);
    });
    const B = raidTarget(S, g);
    if (B && n >= 5) {
      const h = S.hostility[key(g.id, B.id)] || 0, nb = warband(S, g).length; data.raid = B.id;
      opts.push(['raid', `Готовить набег на «${B.name}»`, `${h >= 0.12 ? `Между деревнями ${hostWord(h)}.` : 'Между деревнями мир.'} У них в амбаре ${fmtM(Math.round(B.treasury))}. Воинов у вас ${nb}, ${oddsWord(raidOdds(S, g, B))}.${say('raid:' + B.id, chiefPrice(S, a, g, 'raid'))}`]);
    }
    const P = peaceTarget(S, g);
    if (P) {
      const h = S.hostility[key(g.id, P.id)] || 0, gift = chiefGift(g), LP = S._a.get(P.leader);
      data.peace = P.id; data.gift = gift;
      opts.push(['peace', h > 0.1 ? `Мириться с «${P.name}»` : `Звать «${P.name}» в союз`, `Послать к ${nameCase(LP, 'dative')} дары: ${fmtM(gift)} из общего амбара. ${h > 0.1 ? `Сейчас между вами ${hostWord(h)}: вражда остынет.` : 'Вражды нет.'} Если вожди сладятся — союз: союзники не воюют и помогают в беде.` + say('peace:' + P.id, chiefPrice(S, a, g, 'peace'))]);
    }
    const rp = retinuePicks(S, g, a), cur = g.members.filter(id => { const m = S._a.get(id); return m && m.patron === a.id; }).length;
    if (n >= 5 && rp.length && a.wealth >= RET_GIFT * rp.length) {
      data.ret = rp.map(m => m.id);
      opts.push(['retinue', 'Собрать дружину', `Взять в дружину ${rp.map(m => nameCase(m, 'accusative')).join(' и ')}: по ${fmtM(RET_GIFT)} из вашего запаса на обзаведение. Дружина держит вашу сторону, когда зреет смута, и первой идёт в бой. Сейчас в дружине ${cur}.`]);
    }
  }
  if (R.includes('retainer')) {
    const L = S._a.get(g.leader);
    opts.push(['guard', `Служить в дружине ${nameCase(L, 'genitive')}`, `Стража, поручения вождя, а будет поход — поход. ${L.name} кормит и одаривает своих, к вам прислушиваются.`]);
  }
  if (R.includes('master')) {
    opts.push(['trade', 'Работать на заказ', `Вы — ${TITLE[a.master]}. Соседи несут заказы и платят зерном; вас знают по всей деревне.`]);
    const p = pupilFor(S, g, a);
    if (p) { data.pupil = p.id; opts.push(['teach', `Взять в ученики ${nameCase(p, 'accusative')}`, `${p.name}, ${yrsOld(p)}, будет учиться вашему делу. Родня будет благодарна, а у деревни прибавится мастеров.`]); }
  }
  if (R.includes('elder')) opts.push(['elder', 'Сидеть со старейшинами', 'Судить споры, мирить соседей. О вас добрая молва, недовольных в деревне меньше.']);
  return { opts, data, chief: R.includes('chief') };
}

/* --- the answer: a role's work begins --- */
function rolePick(S, a, g, x, opt, T) {
  const H = S.hero;
  if (opt === 'rule') { T.un0 = unhappy(S, g); return null; }
  if (opt === 'build' || opt === 'build2') {
    const k = (x.build || [])[opt === 'build2' ? 1 : 0]; if (!k || g.leader !== a.id) return 'Поздно: вы больше не глава';
    const held = chiefHeld(S, g); if (held && held !== k) return `Место под ${BUILD_ACC[held]} вы уже выбрали на карте. Передумали — откажитесь от стройки там же, в «Строить»`; // a council called before he laid it out
    const prev = H.build; H.build = { k, t: S.tick, g: g.id }; T.k = 'build'; T.bk = k;
    if (prev && !prev.begun && prev.k === k && prev.g === g.id && prev.at) { H.build.at = prev.at; if (prev.hand) H.build.hand = 1; } // the same order again keeps its place
    orderBuild(S, a, g, H.build); // КМ9.1
    askPlace(S, a, g, H.build); // КМ9.2: where it goes
    return null;
  }
  if (opt === 'raid') { const B = S._g.get(x.raid); if (!B || !B.home || B.dead) return 'Поздно: идти некуда'; T.g2 = B.id; return null; }
  if (opt === 'peace') {
    const B = S._g.get(x.peace); if (!B || !B.home || B.dead) return 'Поздно: мириться не с кем';
    const gift = Math.min(x.gift || 1, Math.max(0, g.treasury * 0.3)), LB = S._a.get(B.leader);
    g.treasury -= gift; B.treasury += gift; if (LB) bump(LB, a, 0.1);
    T.g2 = B.id; T.h0 = S.hostility[key(g.id, B.id)] || 0; T.gift = gift; return null;
  }
  if (opt === 'retinue') {
    let k = 0;
    for (const id of x.ret || []) {
      const m = S._a.get(id); if (!m || m.group !== g.id || m.patron === a.id || a.wealth < RET_GIFT) continue;
      a.wealth -= RET_GIFT; m.wealth += RET_GIFT; m.patron = a.id; bump(m, a, 0.2); k++; (T.names || (T.names = [])).push(m.name);
      bio(S, m, 'retainer', `Поступает в дружину ${nameCase(a, 'genitive')} в «${g.name}»`); m.lastPatron = a.id; m.retG = g.id;
    }
    if (!k) return 'Поздно: брать в дружину некого';
    T.got = k; return null;
  }
  if (opt === 'teach') { const p = S._a.get(x.pupil); if (!p || p.group !== g.id) return 'Поздно: учить некого'; T.who = p.id; T.job = a.master; T.xp0 = (p.xp && p.xp[a.master]) || 0; return null; }
  return null; // guard, trade, elder
}
// where the hero works for a role's season (the chief keeps «lead»)
function roleJob(S, a, g, T) {
  if (T.k === 'guard') a.job = 'guard';
  else if ((T.k === 'trade' || T.k === 'teach') && roleSkillJob(a.master)) a.job = a.master;
}

/* --- every day of a role's season --- */
function roleWork(S, a, g, T) {
  const ms = () => g.members.map(id => S._a.get(id)).filter(m => m && m !== a && m.age >= 14);
  if (T.k === 'rule') {
    if (rnd(S) < 0.6) { const l = ms(), m = l[Math.floor(rnd(S) * l.length)]; if (m) { m.res = Math.max(0, m.res - 0.03); bump(m, a, 0.004); } }
    g.legit = Math.min(1, (g.legit || 0) + 0.0006);
  } else if (T.k === 'raid') {
    if (!T.asked && T.days >= RAID_PREP && !askOpen(S, 'war') && g.leader === a.id) {
      const B = S._g.get(T.g2); T.asked = 1;
      if (B && B.home && !B.dead) askWar(S, g, { B, fighters: warband(S, g), h: S.hostility[key(g.id, B.id)] || 0, odds: raidOdds(S, g, B) }, true);
    }
    if (!T.war && rnd(S) < 0.5) { const l = warband(S, g), m = l[Math.floor(rnd(S) * l.length)]; if (m && m.xp) m.xp.guard = Math.min(1.5, (m.xp.guard || 0) + 0.004); } // the band drills
  } else if (T.k === 'peace') {
    const B = S._g.get(T.g2), LB = B && S._a.get(B.leader); if (!B || B.dead) return;
    const k = key(g.id, B.id); if (S.hostility[k]) S.hostility[k] = Math.max(0, S.hostility[k] - 0.005);
    if (LB) { bump(LB, a, 0.002); bump(a, LB, 0.002); }
  } else if (T.k === 'retinue') {
    if (rnd(S) < 0.2) for (const id of g.members) { const m = S._a.get(id); if (m && m.patron === a.id) bump(m, a, 0.004); }
  } else if (T.k === 'guard') {
    const L = S._a.get(g.leader); a.status += 0.01; if (L && L !== a) bump(L, a, 0.004);
  } else if (T.k === 'trade') {
    const inc = 0.012 + 0.025 * a.skill; a.wealth += inc; T.got += inc;
    if (rnd(S) < 0.3) { const l = ms(), m = l[Math.floor(rnd(S) * l.length)]; if (m) bump(m, a, 0.005); }
  } else if (T.k === 'teach') {
    const p = S._a.get(T.who); if (!p || p.group !== g.id) return;
    const x = (p.xp[T.job] || 0); if (x < 0.999) p.xp[T.job] = Math.min(0.999, x + 0.002);
    bump(p, a, 0.004);
    for (const id of [p.father, p.mother]) { const q = id && S._a.get(id); if (q && q !== a && q.group === g.id) bump(q, a, 0.002); }
  } else if (T.k === 'elder') {
    if (rnd(S) < 0.5) { const l = ms(), m = l[Math.floor(rnd(S) * l.length)]; if (m) { m.res = Math.max(0, m.res - 0.02); bump(m, a, 0.002); } }
    a.rep = Math.min(1, (a.rep || 0) + 0.0005); a.status += 0.006;
  }
}
// a war the hero sent or led: its outcome goes into the season's account
function roleWarDay(S, T) {
  if (!T.war || T.warSaid) return;
  const w = S.wars.find(x => x.id === T.war); if (w && w.phase === 'march') return;
  T.warSaid = 1;
  const e = S.events.find(ev => ev.t >= T.warT && (ev.type === 'battle' || ev.type === 'ransom') && ev.gs && ev.gs.includes(T.wg) && ev.gs.includes(T.war2));
  caseNote(T, e ? e.text.replace(/^Битва у /, 'битва у ') : 'войско вернулось ни с чем');
}

/* --- the end of a role's season --- */
function roleEnd(S, a, g, T, lines) {
  const H = S.hero;
  if (T.k === 'rule') {
    const un = g ? unhappy(S, g) : 0;
    lines.push(un < (T.un0 || 0) ? `в деревне спокойнее: недовольных ${un}, было ${T.un0}` : un > (T.un0 || 0) ? `недовольных прибавилось: ${un}, было ${T.un0 || 0}` : `порядок держится: недовольных ${un}`);
  } else if (T.k === 'build') {
    const B = H.build, k = T.bk;
    if (B && B.k === k && B.begun) {
      const st = g && g.site && g.site.id === B.site ? g.site : null;
      lines.push(st && st.need ? `${BUILD_NOM[k]}: стройка идёт, готово ${Math.round(100 * Math.min(1, st.prog / st.need))} из ста` : `вы затеяли ${BUILD_ACC[k]} — ${k === 'field' ? 'поле готово к пахоте' : 'поставили'}`);
      H.build = null;
    } else if (B && B.k === k) {
      const need = g ? buildNeed(g, k) : 0;
      const ot = orderTail(S, B.o); // КМ9.1: the journal's reason
      if (ot) lines.push(ot); else lines.push(g && g.wood < need ? `${BUILD_NOM[k]}: брёвен ${Math.floor(g.wood)} из ${need}, ждут леса` : T.s === 0 ? `${BUILD_NOM[k]}: начнут, как сойдёт мороз` : `${BUILD_NOM[k]}: пока не начали — ждут очереди`);
    } else {
      const O = lastBuild(S, k); // it ended within the season: the order has already left his hands (58-orders, orderBuilt)
      lines.push(O && O.st === 'done' ? `${BUILD_DONE[k]} — по вашему слову` : O && O.rk === 'left' ? O.why : 'ваше распоряжение о стройке отменено');
    }
  } else if (T.k === 'raid') {
    if (!T.war && !(T.notes || []).length) lines.push(T.off ? 'вы отложили поход' : 'поход не собрался');
  } else if (T.k === 'peace') {
    const B = S._g.get(T.g2), LB = B && S._a.get(B.leader);
    if (B && LB && g && !B.dead) {
      const k = key(g.id, B.id), h = S.hostility[k] || 0, mutual = ((a.trust[LB.id] || 0) + (LB.trust[a.id] || 0)) / 2;
      const can = !allied(S, g.id, B.id) && h < 0.3 && mutual > 0.05;
      if (can && !(assent(S, g, 'ally', { B }) && (deciding(S, LB) || assent(S, B, 'ally', { B: g })))) { // КМ9.4
        const v = (g.veto || {})[`ally:${B.id}`], v2 = (B.veto || {})[`ally:${g.id}`];
        lines.push(v ? `союза с «${B.name}» не будет: вече против (${v.why})` : `союза с «${B.name}» не будет: их вече против${v2 ? ` (${v2.why})` : ''}`);
      } else if (can) {
        S.alliances.push({ a: g.id, b: B.id, since: S.tick });
        const ev = log(S, 'alliance', `«${g.name}» и «${B.name}» заключают союз`, (g.cx + B.cx) / 2, (g.cy + B.cy) / 2, g.hue, { why: sent([`${a.name} весь сезон ${fem(a, 'слал', 'слала')} к ${nameCase(LB, 'dative')} дары и послов`, `${LB.name} ${fem(LB, 'согласился', 'согласилась')}: союзники не воюют и помогают друг другу`]), who: [a.id, LB.id], gs: [g.id, B.id] });
        bio(S, a, 'alliance', `Заключает союз с «${B.name}»`, ev.id);
        lines.push(`союз с «${B.name}» заключён`);
      } else if (allied(S, g.id, B.id)) lines.push(`с «${B.name}» вы в союзе`);
      else lines.push(h < (T.h0 || 0) - 0.05 ? `вражда с «${B.name}» остыла: теперь ${hostWord(h)}` : `«${B.name}» дары ${fem(LB, 'принял', 'приняла')}, но до союза далеко`);
    } else lines.push('мириться стало не с кем');
  } else if (T.k === 'retinue') {
    const n = g ? g.members.filter(id => { const m = S._a.get(id); return m && m.patron === a.id; }).length : 0;
    lines.push(`в вашей дружине ${n} ${pl(n, 'человек', 'человека', 'человек')}`);
  } else if (T.k === 'guard') {
    const L = g && S._a.get(g.leader);
    if (L && L !== a && L.wealth > 4) { L.wealth -= 1; a.wealth += 1; bump(a, L, 0.05); lines.push(`${L.name} ${fem(L, 'одарил', 'одарила')} вас за службу`); }
    else lines.push('вы служили в дружине');
  } else if (T.k === 'trade') lines.push(`заказы дали вам ${fmtM(T.got)}`);
  else if (T.k === 'teach') {
    const p = S._a.get(T.who);
    if (p) { bond(S, p, a, 'mentor', `${a.name} учит ремеслу`, 0.5); bond(S, a, p, 'pupil', `${p.name} учится у меня`, 0.5); lines.push(`${p.name} учится у вас: ${SKILL_WORD((p.xp && p.xp[T.job]) || 0)}`); }
    else lines.push('учить стало некого');
  } else if (T.k === 'elder') lines.push('старейшины слушают вас; недовольных в деревне меньше');
}

/* --- the chief's share of the common grain: his own order --- */
function heroShare(S, g, L) { const H = S.hero; return H && H.share && deciding(S, L) ? (g.gov === 'assembly' ? Math.min(SHARE_LVL[H.share], 0.1) : SHARE_LVL[H.share]) : null; }
function shareCmd(S, o) {
  const a = S._a.get(o.by), g = a && a.group && S._g.get(a.group);
  if (!a || !deciding(S, a)) return { ok: false, why: 'долю назначает сам герой' };
  if (!g || g.leader !== a.id) return { ok: false, why: 'долю в общем хлебе назначает глава деревни' };
  if (o.lvl === 'mid') delete S.hero.share; else S.hero.share = o.lvl;
  orderShare(S, a, g, o.lvl); // КМ9.1
  return { ok: true };
}
const shareWord = t => (t < 0.07 ? 'малую долю' : t < 0.15 ? 'обычную долю' : t < 0.25 ? 'большую долю' : 'львиную долю');

/* --- the world asks the chief where its rule chose for him --- */
// young men want to raid (warMonth), or the band he made ready is gathered
function askWar(S, A, best, own) {
  const B = best.B; if (askOpen(S, 'war') || (!own && askRefused(S, 'war', B.id))) return;
  ask(S, 'war', {
    g2: B.id, own: own ? 1 : 0, def: 'b',
    title: own ? `Войско собрано: идти на «${B.name}»?` : `Молодые рвутся в набег на «${B.name}»`,
    why: [best.h >= 0.12 ? `между деревнями ${hostWord(best.h)}` : 'между деревнями мир — набег сделает их врагами', `воинов ${best.fighters.length}; ${oddsWord(best.odds)}`, `у «${B.name}» в амбаре ${fmtM(Math.round(B.treasury))}`, B.walls ? 'у них частокол' : ''].filter(Boolean),
    opts: [['a', 'Вести войско самому', 'Победа — добыча и слава вам. Но в бою вас могут ранить или убить.'],
      ['b', 'Послать воинов', 'Поведёт старший из воинов, вы останетесь дома. Добыча — в общий амбар.'],
      ['c', own ? 'Отложить поход' : 'Удержать молодых', own ? 'Воины разойдутся по домам.' : 'Молодые будут недовольны: вождь, мол, боится.']]
  });
}
// a village is coming against his (parley)
function heroThreat(S, A, B, LA, best) {
  const LB = S._a.get(B.leader); if (!LB || !deciding(S, LB)) return false;
  if (askOpen(S, 'threat', x => x.g2 === A.id)) return true; // the war waits for his answer
  if (B.treasury < B.members.length * 3 && (B.goats || 0) < 6 && (B.tools || 0) < 4) return false; // nothing to pay with
  const rate = clamp(0.15 + 0.25 * best.oddsR, 0.15, 0.4), food = Math.max(0, B.treasury - B.members.length * 1.5) * rate * 1.5;
  ask(S, 'threat', {
    g2: A.id, def: best.oddsR > 0.6 ? 'a' : 'b', title: `«${A.name}» собирает войско на вас`,
    why: [`${LA.name} ведёт ${best.fighters.length} ${pl(best.fighters.length, 'воина', 'воинов', 'воинов')}`, `между деревнями ${hostWord(best.h)}`, best.oddsR > 0.7 ? 'отбиться почти невозможно' : best.oddsR > 0.5 ? 'отбиться будет трудно' : 'отбиться можно', B.walls ? 'частокол прикроет' : ''].filter(Boolean),
    opts: [['a', `Откупиться: около ${fmtM(food)}${(B.tools || 0) >= 2 ? ' и часть орудий' : ''}`, 'Три года мира. Но в деревне скажут, что вы платите врагу.'],
      ['b', 'Биться', 'Их войско придёт к вашим домам. Отобьётесь — слава вам; нет — потеряете людей и хлеб.']]
  });
  return true;
}
function askExile(S, g, L, m) {
  if (askOpen(S, 'exile') || askRefused(S, 'exile', m.id)) return;
  const why = [`о ${nameCase(m, 'prepositional')} в деревне дурная слава`, trustLine(L, m)];
  ask(S, 'exile', { who: m.id, def: 'a', title: `${m.name}: люди требуют изгнать`, why,
    opts: [['a', `Изгнать ${nameCase(m, 'accusative')}`, `Деревня вздохнёт. ${m.name} станет вам врагом.`], ['b', 'Оставить', 'Люди будут роптать: вождь, мол, покрывает.']] });
}
function askHered(S, g, L) {
  if (askOpen(S, 'hered') || askRefused(S, 'hered', g.id)) return;
  ask(S, 'hered', { g2: g.id, def: 'a', title: 'Закрепить власть за своим родом?',
    why: [`вы во главе «${g.name}» ${yrs(Math.max(1, Math.round((S.tick - (g.since || 0)) / 360)))}`, 'деревня привыкла к вам', 'после вас править будет ваш род, а не тот, кого выберут'],
    opts: [['a', 'Объявить наследование', 'После вас власть перейдёт к вашему роду. Другие роды затаят обиду.'], ['b', 'Оставить как есть', 'После вас деревня выберет сама.']] });
}
// a band of wanderers asks to be taken in (hamlets)
function askBand(S, host, band) {
  if (askOpen(S, 'band') || askRefused(S, 'band', band.id)) return;
  const ms = band.members.map(id => S._a.get(id)).filter(Boolean), men = ms.filter(m => m.age >= 16).length;
  ask(S, 'band', { g2: band.id, def: 'a', title: `Ватага «${band.name}» просится к вам`,
    why: [`${ms.length} ${pl(ms.length, 'человек', 'человека', 'человек')}, из них взрослых ${men}`, `кочуют ${yrs(Math.max(1, Math.round((S.tick - band.founded) / 360)))}`, `в общем амбаре ${fmtM(host.treasury)}`],
    opts: [['a', 'Принять', 'Рабочих рук прибавится, но и едоков. Пришлых не сразу примут за своих.'], ['b', 'Отказать', 'Пусть идут дальше.']] });
}

function roleResolve(S, a, x, opt, said) {
  const g = a.group && S._g.get(a.group), chief = g && g.leader === a.id;
  if (x.k === 'war') {
    const T = S.hero.task, B = S._g.get(x.g2);
    if (opt === 'c') {
      if (!x.own) { askNo(S, 'war', x.g2); if (g) for (const id of g.members) { const m = S._a.get(id); if (m && m !== a && m.age >= 16 && m.age < 28) bump(m, a, -0.04); } }
      if (T && T.k === 'raid') T.off = 1;
      return said(x.own ? 'Поход отложен' : 'Молодые ворчат, но слушаются');
    }
    if (!chief || !B || !B.home || B.dead) return said('Поздно: похода не будет', false);
    if (S.wars.some(w => w.att === g.id || w.def === g.id)) return said('Деревня уже воюет', false);
    const k = key(g.id, B.id); if ((S.truce[k] || 0) > S.tick) return said('Между деревнями перемирие', false);
    const d = Math.hypot(B.home.x - g.home.x, B.home.y - g.home.y);
    const best = warCalc(S, g, B, a, S.hostility[k] || 0, d, 0);
    best.fighters = best.fighters.filter(m => m !== a);
    if (opt === 'a' && !a.car && !a.war) best.fighters.unshift(a);
    best.pa = best.fighters.reduce((s, m) => s + fightPow(m, g), 0);
    if (best.fighters.length < 3) return said('Воинов слишком мало', false);
    // КМ9.4: where there is a veche, the gathering decides; a strong chief goes, and the ones against remember
    const vo = { B, odds: best.odds, hungry: g.famY === Math.floor(S.tick / 360) };
    if (!assent(S, g, 'raid', vo)) { if (T && T.k === 'raid') T.off = 1; const v = (g.veto || {})[`raid:${B.id}`]; return said(`Вече не пускает в поход${v ? `: ${v.why}` : ''}`, false); }
    best.vote = vo.vote;
    const track = w => { if (T) { T.war = w; T.warT = S.tick; T.wg = g.id; T.war2 = B.id; } };
    if (parley(S, g, B, a, best, 0)) { track(-1); if (T) { T.warSaid = 1; caseNote(T, S.events[0].text.replace(/^«/, '«')); } return said(`«${B.name}» откупается, не дожидаясь войска`); }
    const w = startWar(S, g, best, a, g.famY === Math.floor(S.tick / 360));
    track(w.id);
    return said(opt === 'a' ? `Вы ведёте ${best.fighters.length} ${pl(best.fighters.length, 'воина', 'воинов', 'воинов')} на «${B.name}»` : `${best.fighters.length} ${pl(best.fighters.length, 'воин идёт', 'воина идут', 'воинов идут')} на «${B.name}»`);
  }
  if (x.k === 'threat') {
    const A = S._g.get(x.g2), LA = A && S._a.get(A.leader);
    if (!chief || !A || !A.home || A.dead || !LA) return said('Войско так и не пришло');
    if (S.wars.some(w => w.att === A.id || w.def === A.id)) return said('Их войско ушло на другую войну');
    const d = Math.hypot(A.home.x - g.home.x, A.home.y - g.home.y), best = warCalc(S, A, g, LA, S.hostility[key(A.id, g.id)] || 0, d, 0);
    if (best.fighters.length < 3) return said('Их войско разошлось по домам');
    const payOk = opt !== 'a' || assent(S, g, 'pay', { A, oddsR: best.oddsR }); // КМ9.4: a veche may refuse to pay
    if (!payOk) { startWar(S, A, best, LA, A.famY === Math.floor(S.tick / 360)); return said(`Вече не хочет платить «${A.name}»: идут войной`); }
    if (opt === 'a' && parleyPay(S, A, g, LA, a, best)) { bio(S, a, 'ransom', `Откупается от войны с «${A.name}»`, S.events[0].id); return said(`Вы откупились от «${A.name}»: три года мира`); }
    startWar(S, A, best, LA, A.famY === Math.floor(S.tick / 360));
    return said(`«${A.name}» идёт на вас войной: ${best.fighters.length} ${pl(best.fighters.length, 'воин', 'воина', 'воинов')}`);
  }
  if (x.k === 'exile') {
    const m = S._a.get(x.who);
    if (!chief || !m || m.group !== g.id) return said('Поздно: решать уже нечего', false);
    if (opt === 'a') { exileBad(S, g, a, m); a.rep = Math.min(1, (a.rep || 0) + 0.02); return said(`${m.name} ${fem(m, 'изгнан', 'изгнана')} из «${g.name}»`); }
    askNo(S, 'exile', m.id);
    for (const id of g.members) { const o = S._a.get(id); if (o && o !== a && o !== m && (o.trust[m.id] || 0) < 0) bump(o, a, -0.02); }
    return said(`${m.name} остаётся; люди ропщут`);
  }
  if (x.k === 'hered') {
    if (!chief || g.dynasty) return said('Поздно: решать уже нечего', false);
    if (opt === 'a') { makeHered(S, g, a); return said(`Власть в «${g.name}» закреплена за вашим родом`); }
    askNo(S, 'hered', g.id); return said('Всё остаётся как было');
  }
  if (x.k === 'band') {
    const band = S._g.get(x.g2);
    if (!chief || !band || band.dead || band.home) return said('Поздно: ватага ушла', false);
    if (opt === 'b') { askNo(S, 'band', band.id); return said(`Ватага «${band.name}» уходит дальше`); }
    const n = band.members.length;
    for (const m of band.members.map(id => S._a.get(id))) if (m) bio(S, m, 'move', `Ватага «${band.name}» прибивается к «${g.name}»`);
    log(S, 'merge', `Ватага «${band.name}» (${n} ${pl(n, 'человек', 'человека', 'человек')}) прибивается к «${g.name}»`, band.cx, band.cy, g.hue, { why: `${a.name} ${fem(a, 'принимает', 'принимает')} их в деревню.`, who: [a.id], gs: [band.id, g.id] });
    absorb(S, g, band, false);
    return said(`Ватага «${band.name}» остаётся у вас: ${n} ${pl(n, 'человек', 'человека', 'человек')}`);
  }
  return said('', false);
}

/* --- for the page: the hero's places and what each opens --- */
function heroRoles(S) {
  const a = heroDeciding(S); if (!a) return null;
  const g = a.group && S._g.get(a.group), R = rolesOf(S, a, g), L = g && S._a.get(g.leader), out = [];
  for (const k of R) {
    if (k === 'chief') out.push({ k, title: `глава «${g.name}»${g.dynasty ? ', власть в вашем роду' : ''}`, what: 'стройки, походы и мир с соседями, дружина, ваша доля в общем хлебе, суд и изгнание' });
    else if (k === 'retainer') out.push({ k, title: `в дружине ${nameCase(L, 'genitive')}`, what: 'служба вождю: стража, поручения, походы' });
    else if (k === 'master') out.push({ k, title: TITLE[a.master], what: 'работа на заказ, ученики' });
    else if (k === 'elder') out.push({ k, title: fem(a, 'старейшина', 'старейшина'), what: 'суд и мир в деревне' });
  }
  const v = { roles: out, chief: R.includes('chief') };
  if (v.chief) {
    v.take = shareWord(g.take); v.share = S.hero.share || 'mid';
    v.ret = g.members.filter(id => { const m = S._a.get(id); return m && m.patron === a.id; }).length;
    v.unhappy = unhappy(S, g); v.n = g.members.length;
    const B = S.hero.build; if (B && B.g === g.id) v.build = { k: B.k, word: BUILD_NOM[B.k], begun: !!B.begun, need: buildNeed(g, B.k), wood: Math.floor(g.wood) };
    v.allies = S.alliances.filter(x => x.a === g.id || x.b === g.id).map(x => S._g.get(x.a === g.id ? x.b : x.a)).filter(Boolean).map(o => o.name);
    const foe = raidTarget(S, g); if (foe) v.foe = { name: foe.name, h: hostWord(S.hostility[key(g.id, foe.id)] || 0) };
  } else if (g && g.home) {
    const P = heroPower(S); if (P && P.L) v.toChief = { n: P.n, of: P.of, need: Math.floor(P.need * P.of) + 1 };
  }
  if (!R.includes('master')) {
    let bk = null, bx = 0; for (const k in a.xp || {}) if (CRAFT_WORD[k] && a.xp[k] > bx) { bx = a.xp[k]; bk = k; }
    if (bk) v.toMaster = { craft: CRAFT_WORD[bk], skill: SKILL_WORD(bx) };
  }
  return v;
}
// what a role's season has come to so far, for the goal bar
const lastBuild = (S, k) => ((S.hero && S.hero.orders) || []).filter(O => O.k === 'build' && O.bk === k).pop() || null;
function roleTail(S, a, g, T) {
  if (!g) return '';
  if (T.k === 'rule') return `недовольных ${unhappy(S, g)} из ${g.members.length - 1}`;
  if (T.k === 'build') {
    const B = S.hero.build; if (!B || B.k !== T.bk) { const O = lastBuild(S, T.bk); return O && O.st === 'done' ? BUILD_DONE[T.bk] : ''; }
    const ot = orderTail(S, B.o); if (ot) return ot; // КМ9.1: the journal's reason
    if (B.begun) { const st = g.site && g.site.id === B.site ? g.site : null; return st && st.need ? `${BUILD_NOM[B.k]}: готово ${Math.round(100 * Math.min(1, st.prog / st.need))} из ста` : `${BUILD_NOM[B.k]}: начали`; }
    const need = buildNeed(g, B.k); return g.wood < need ? `${BUILD_NOM[B.k]}: брёвен ${Math.floor(g.wood)} из ${need}` : `${BUILD_NOM[B.k]}: скоро начнут`;
  }
  if (T.k === 'raid') {
    const B = S._g.get(T.g2);
    if (T.war) { const w = S.wars.find(x => x.id === T.war); return w && w.phase === 'march' ? `войско идёт на «${B ? B.name : ''}»` : (T.notes || []).slice(-1)[0] || 'войско вернулось'; }
    return T.off ? 'поход отложен' : `сборы на «${B ? B.name : ''}»: выступать через ${Math.max(1, RAID_PREP - T.days)} ${pl(Math.max(1, RAID_PREP - T.days), 'день', 'дня', 'дней')}`;
  }
  if (T.k === 'peace') { const B = S._g.get(T.g2); return B ? (allied(S, g.id, B.id) ? `с «${B.name}» союз` : `с «${B.name}» сейчас ${(S.hostility[key(g.id, B.id)] || 0) > 0.1 ? hostWord(S.hostility[key(g.id, B.id)]) : 'мир'}`) : ''; }
  if (T.k === 'retinue') return `в дружине ${g.members.filter(id => { const m = S._a.get(id); return m && m.patron === a.id; }).length}`;
  if (T.k === 'guard') { const L = S._a.get(g.leader); return L ? `служите ${nameCase(L, 'dative')}` : ''; }
  if (T.k === 'trade') return `заказы дали ${fmtM(T.got)}`;
  if (T.k === 'teach') { const p = S._a.get(T.who); return p ? `${p.name}: ${SKILL_WORD((p.xp && p.xp[T.job]) || 0)}` : ''; }
  if (T.k === 'elder') return 'судите и мирите';
  return '';
}
