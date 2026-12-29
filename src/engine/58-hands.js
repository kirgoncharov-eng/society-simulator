// КМ9.3: hands and the foreman on the chief's building. When the building the chief ordered is begun, he decides how
// many to take off the fields onto it and whom to set over it; each answer says its price (days, grain).
// The defaults change nothing: a world where nobody answers is the world without these questions.

const HANDS_FR = { b: 0.35, c: 0.55 };            // the share of the village on the site when the chief asks for more hands
const HANDS_FROM = ['farm', 'gather', 'hay', 'craft', 'stone', 'wood']; // whom the chief takes, fields first
// the foreman sets the pace for all the builders: a master builder a quarter faster, a novice as they would go anyway
const bossPace = m => 1 + 0.25 * Math.min(1, (m.xp && m.xp.build) || 0);
// rough rates for the prices in words, set by tools/hands-check.mjs --calib: the share of a builder's day that goes into the
// site (a field is dug at once, a granary waits for its logs), the grain a ploughman's day is worth (more than the day's
// own: a field not sown in spring gives less in autumn), a gatherer's day
const HANDS_B_DAY = { field: 1.2, clear: 1.2 }, HANDS_B_LOGS = 0.7, HANDS_B_ELSE = 0.95, HANDS_F_DAY = 0.85, HANDS_G_DAY = 1.0;
const HANDS_POW = 0.85; // hands get in each other's way: twice the hands, not quite twice the pace

const siteIs = (st, x) => !!st && (x.site != null ? st.id === x.site : st.c === x.c && st.kind === x.bk);
const daysW = d => d >= 360 ? 'больше года' : d >= 60 ? `около ${Math.round(d / 30)} ${pl(Math.round(d / 30), 'месяца', 'месяцев', 'месяцев')}` : `около ${Math.max(5, Math.round(d / 5) * 5)} дней`;
const measW = v => { const r = v < 10 ? Math.round(v * 2) / 2 : Math.round(v); return `${String(r).replace('.', ',')} ${pl(Math.ceil(r), 'меры', 'мер', 'мер')}`; };

// who would go to the site: the builders now, and the ones the chief takes, fields first, the handiest builder first
function handsPlan(S, g, fr) {
  const mem = g.members.map(id => S._a.get(id)).filter(m => m && !m.car && !m.war);
  const now = mem.filter(m => m.job === 'build'), n = mem.length;
  const want = Math.max(now.length, Math.round(n * fr)), take = [];
  for (const j of HANDS_FROM) {
    if (now.length + take.length >= want) break;
    const c = mem.filter(m => m.job === j && m.id !== g.leader && !(j === 'wood' && m.firewood))
      .sort((p, q) => ((q.xp && q.xp.build) || 0) - ((p.xp && p.xp.build) || 0) || p.id - q.id);
    for (const m of c) { if (now.length + take.length >= want) break; take.push(m); }
  }
  return { now, take, farm: take.filter(m => m.job === 'farm').length, ploughmen: mem.filter(m => m.job === 'farm').length };
}
// the base crew when the village builds as it will (as jobs() would; 0 when the season or the want stops it)
function handsBase(S, g) {
  const n = g.members.length, k = g.site && g.site.kind, crew = k === 'workshop' ? (n >= 8 ? 3 : 2) : k === 'palisade' ? 2 : 1;
  return Math.max(crew, Math.round(n * (k === 'palisade' ? 0.45 : 0.2)));
}
// a day's work of one hand at a job, as step() reckons it (skill, strength, tools, how the village pulls together)
function handsRate(S, g, job) {
  const mem = g.members.map(id => S._a.get(id)).filter(Boolean), k = mem.length; if (!k) return 0;
  const syn = (1 + S.params.synergy * 4 * (1 - Math.exp(-(k - 1) / 6))) / (1 + g.entropy), tm = 1 + 0.5 * Math.min(1, g.tools / Math.max(1, k * 0.6));
  return syn * tm * mem.reduce((s, m) => s + jobSkill(m, job) * m.energy, 0) / k;
}
// the grain one ploughman gives in a day this season
function handsGrain(S, g) {
  const s = seasonOf(S.tick, S.climate); if (!s || !g.fields.length) return 0;
  const fert = g.fields.reduce((t, f) => t + f.fert, 0) / g.fields.length;
  return HANDS_F_DAY / (1 + Math.max(0, g.treasury - storeCap(g)) / g.members.length) * 0.29 * HAUL * (1.2 - 0.5 * S.params.scarcity) * handsRate(S, g, 'farm') * fert * (s === 1 ? 0.86 : s === 2 ? 1.45 : 1.2);
}
// why the village would not build now by itself (as jobs() decides), or ''
function handsStop(S, g, st) {
  const n = g.members.length, season = seasonOf(S.tick, S.climate);
  const lean = leanStore(g, season);
  if (lean && st.kind !== 'field' && st.kind !== 'clear' && st.kind !== 'well' && st.kind !== 'house') return 'в скудный год деревня сама не строит: стройка ждёт, пока в амбаре прибавится';
  return '';
}
// the calendar of a site: in the frost nobody builds, in the field rush (early spring, harvest) only a field is dug
// and what is urgent; work = the days it is worked, cal = the days until it stands, pause = it waits on the way
// (in the harvest the village digs no field by itself either; the chief's word for more hands does)
function buildDays(S, g, st, perDay, word) {
  const urgent = urgentBuild(S, g, st), dig = st.kind === 'field' || st.kind === 'clear', north = S.climate === 'north';
  let left = Math.max(0, st.need - st.prog), d = 0, work = 0, pause = false;
  if (perDay <= 0) return { cal: 720, work: 0, pause: true };
  while (left > 0 && d < 720) {
    const t = S.tick + d, day = t % 360, se = seasonOf(t, S.climate);
    const spring = g.fields.length && se === 1 && day < (north ? 144 : 120), harvest = g.fields.length && day >= HARVEST_START && day < HARVEST_END;
    const open = se !== 0 && (urgent || (!spring && !harvest) || (spring && dig) || (harvest && dig && word));
    if (open) { left -= perDay; work++; } else if (work) pause = true;
    d++;
  }
  return { cal: d, work, pause: pause || work < d };
}

/* --- the question, when the chief's building is begun --- */
function askHands(S, a, g, B) {
  const st = g.site; if (!deciding(S, a) || !st || askOpen(S, 'hands')) return;
  const logs = st.materials ? Object.values(st.materials).reduce((t, v) => t + v, 0) : 0;
  const kb = HANDS_B_DAY[st.kind] || (logs > 0.3 * st.need ? HANDS_B_LOGS : HANDS_B_ELSE);
  const rb = kb * handsRate(S, g, 'build'), gr = handsGrain(S, g);
  const gg = seasonOf(S.tick, S.climate) ? HANDS_G_DAY * 0.105 * HAUL * handsRate(S, g, 'gather') : 0;
  const base = handsStop(S, g, st) ? 0 : handsBase(S, g), pb = handsPlan(S, g, HANDS_FR.b), pc = handsPlan(S, g, HANDS_FR.c);
  const nb = Math.max(base, pb.now.length) + pb.take.length, nc = Math.max(base, pc.now.length) + pc.take.length;
  if (nc <= base) return; // nobody to take: nothing to decide
  const cal = (k, word) => buildDays(S, g, st, Math.pow(k, HANDS_POW) * rb, word);
  const when = (k, word) => { const c = cal(k, word); return c.cal >= 720 ? 'больше двух лет' : `${daysW(c.cal)}${c.pause && c.cal > c.work + 5 ? ` (работы ${daysW(c.work).replace('около ', '')}, остальное — ${seasonOf(S.tick + c.cal, S.climate) === 0 || c.cal > 120 ? 'зима и страда' : 'страда'})` : ''}`; };
  // the price: who leaves what, and the bread it costs until the building stands (at least till the next month's jobs)
  const cost = p => {
    const d = Math.max(15, cal(Math.max(base, p.now.length) + p.take.length, 1).work); // the work days, when the hands are off the fields
    const gath = p.take.filter(m => m.job === 'gather').length, other = p.take.length - p.farm - gath, v = d * (p.farm * gr + gath * gg), out = [];
    if (p.farm) out.push(`с полей уйдут ${p.farm} из ${p.ploughmen}`);
    if (gath) out.push(`с промысла ${gath}`);
    if (other) out.push(`${p.farm || gath ? 'ещё ' : ''}${other} — из леса и ремесла`);
    out.push(v >= 0.5 ? `хлеба к жатве меньше примерно на ${measW(v)}` : 'хлеба не убудет');
    return out.join('; ');
  };
  const stop = handsStop(S, g, st);
  const opts = [
    ['a', stop ? 'Как ведётся: пока не строить' : `Как ведётся: на стройке ${base}`, `${stop ? ucFirst(stop) : `${ucFirst(BUILD_NOM[st.kind] || 'стройка')} — ${when(base)}`}; людей не трогаем. Так решили бы старшие.`],
    ['b', stop ? `Поставить ${nb}` : `Снять ещё ${nb - base}: на стройке ${nb}`, `${ucFirst(when(nb, 1))}; ${cost(pb)}.`],
    ['c', `Все свободные руки: ${nc}`, `${ucFirst(when(nc, 1))}; ${cost(pc)}.`]
  ];
  if (nb >= nc || nb <= base) opts.splice(1, 1);
  ask(S, 'hands', {
    g2: g.id, o: B.o, bk: B.k, site: st.id ?? null, c: st.c ?? null, def: 'a', est: { rb: Math.round(rb * 1000) / 1000, gr: Math.round(gr * 1000) / 1000, gg: Math.round(gg * 1000) / 1000 },
    title: `Сколько рук на ${BUILD_ACC[B.k]}?`,
    why: [`в деревне ${g.members.length}, в поле сейчас ${pb.ploughmen}`, `в общем ${g.granary ? 'амбаре' : 'запасе'} ${measN(g.treasury)}`, 'что вы скажете, держится до конца стройки, пока вы глава'],
    opts
  });
}
function handsResolve(S, a, x, opt, late, said) {
  const g = S._g.get(x.g2), st = g && g.site;
  if (!siteIs(st, x)) return said('Поздно: стройку уже кончили или бросили', false);
  const O = orderOpen(S, o => o.n === x.o) || (S.hero.orders || []).find(o => o.n === x.o);
  if (late || opt === 'a') { if (!late) askBoss(S, a, g, x); return said('Стройку ведут, как ведётся'); }
  st.hands = opt; st.ord = x.o;
  heroHands(S, g, constructionSeason(S, g)); // at once, not at the next month's jobs
  const n = (x.opts.find(p => p[0] === opt) || [])[1] || '';
  if (O) { O.hands = opt; O.h.push([S.tick, O.st, `рук: ${lcFirst(n)}`]); if (O.h.length > ORD_HIST) O.h.shift(); O.ch = S.tick; }
  askBoss(S, a, g, x);
  return said(`${ucFirst(lcFirst(n))}`);
}

/* --- jobs(): the chief's word on the hands and the foreman --- */
function heroHands(S, g, buildingSeason) {
  const B = S.hero.build;
  if (B && B.handsAsk && B.g === g.id) { delete B.handsAsk; const a = heroDeciding(S); if (a && g.site) askHands(S, a, g, B); }
  const st = g.site; if (!st || !(st.hands || st.boss)) return;
  if (!buildAllowed(S, g, st, buildingSeason)) return;
  const H = S.hero, boss = st.boss && S._a.get(st.boss);
  if (st.hands && H && !H.dead && g.leader === H.id) for (const m of handsPlan(S, g, HANDS_FR[st.hands]).take) m.job = 'build'; // the next chief decides the hands himself
  // the foreman is one of the builders: when he is elsewhere he takes the place of the least handy builder, who takes his
  if (boss && boss.group === g.id && !boss.car && !boss.war && boss.job !== 'build' && boss.job !== 'guard' && boss.job !== 'water' && boss.job !== 'lead') {
    const w = g.members.map(id => S._a.get(id)).filter(m => m && m.job === 'build' && m !== boss)
      .sort((p, q) => ((p.xp && p.xp.build) || 0) - ((q.xp && q.xp.build) || 0) || p.id - q.id)[0];
    if (w) { w.job = boss.job; w.slot = boss.slot; w.firewood = boss.firewood; w.haySlot = boss.haySlot; w.herdSlot = boss.herdSlot; boss.job = 'build'; }
  }
}

/* --- the foreman: asked right after the hands --- */
function bossCands(S, g, a) {
  const mem = g.members.map(id => S._a.get(id)).filter(m => m && m.age >= 18 && m.age < 66 && !m.car && !m.war && m.id !== a.id);
  if (mem.length < 2) return null;
  const xb = m => (m.xp && m.xp.build) || 0, best = mem.slice().sort((p, q) => xb(q) - xb(p) || p.id - q.id)[0];
  const tie = m => { const b = a.bonds && a.bonds[m.id]; return (kin(a, m) ? 1 : 0) + (b && (b[0] === 'friend' || b[0] === 'sworn') ? 1 : 0) + ((a.trust && a.trust[m.id]) || 0); };
  const mine = mem.filter(m => m !== best && tie(m) > 0.3).sort((p, q) => tie(q) - tie(p) || p.id - q.id)[0]
    || mem.filter(m => m !== best && m.age < 30).sort((p, q) => xb(q) - xb(p) || p.id - q.id)[0];
  return mine ? { best, mine } : null;
}
function bossWord(S, a, m) {
  const xb = (m.xp && m.xp.build) || 0, f = bossPace(m);
  const skill = m.master === 'build' ? 'мастер-строитель' : xb >= 0.5 ? 'строил много' : xb >= 0.1 ? 'строил немного' : 'почти не строил';
  const pace = Math.abs(f - 1) < 0.03 ? 'стройка пойдёт как шла' : f > 1 ? `стройка пойдёт быстрее на ${Math.round(100 * (f - 1))}%` : `стройка пойдёт медленнее на ${Math.round(100 * (1 - f))}%`;
  const tie = a.spouse === m.id ? fem(m, 'ваш муж', 'ваша жена') : kin(a, m) ? 'родня' : bondW(m, a) < 0 ? 'держит на вас обиду' : a.bonds && a.bonds[m.id] && a.bonds[m.id][0] === 'friend' ? `${fem(m, 'ваш друг', 'ваша подруга')}` : (a.trust && a.trust[m.id] || 0) > 0.3 ? 'на вашей стороне' : '';
  return { skill, pace, tie };
}
function askBoss(S, a, g, x) {
  if (!deciding(S, a) || x.bk === 'field' || askOpen(S, 'boss')) return;
  const C = bossCands(S, g, a); if (!C) return;
  const wb = bossWord(S, a, C.best), wm = bossWord(S, a, C.mine);
  ask(S, 'boss', {
    g2: g.id, o: x.o, bk: x.bk, site: x.site, c: x.c, def: 'a', ids: [C.best.id, C.mine.id],
    title: `Кого поставить старшим на ${BUILD_ACC[x.bk]}?`,
    why: ['старший задаёт работу всем строителям', 'кого поставите, тому почёт; кого обойдёте — обида'],
    opts: [
      ['a', 'Не ставить: пусть строят, как умеют', 'Стройка пойдёт как шла. Так решили бы старшие.'],
      ['b', `${C.best.name} — ${wb.skill}`, `${ucFirst(wb.pace)}; ${C.best.name} получит вес в деревне.${wb.tie ? ` ${ucFirst(wb.tie)}.` : ''}`],
      ['c', `${C.mine.name} — ${wm.tie || 'молод' + fem(C.mine, '', 'а') + ', выучится'}`, `${ucFirst(wm.pace)} (${wm.skill}); ${C.mine.name} получит вес и будет вам благодар${fem(C.mine, 'ен', 'на')}; ${C.best.name} обидится, что обошли.`]
    ]
  });
}
function bossResolve(S, a, x, opt, late, said) {
  const g = S._g.get(x.g2), st = g && g.site;
  if (!siteIs(st, x)) return said('Поздно: стройку уже кончили или бросили', false);
  if (late || opt === 'a') return said('Старшего не ставили');
  const m = S._a.get(x.ids[opt === 'b' ? 0 : 1]), best = S._a.get(x.ids[0]);
  if (!m || m.group !== g.id) return said('Его уже нет в деревне', false);
  st.boss = m.id; st.bossF = bossPace(m); st.ord = x.o;
  heroHands(S, g, constructionSeason(S, g));
  m.status += 1; bump(m, a, 0.12);
  if (opt === 'c' && best && best !== m) bump(best, a, -0.1);
  const O = orderOpen(S, o => o.n === x.o) || (S.hero.orders || []).find(o => o.n === x.o);
  if (O) { O.boss = { id: m.id, name: m.name }; O.h.push([S.tick, O.st, `старший — ${m.name}`]); if (O.h.length > ORD_HIST) O.h.shift(); O.ch = S.tick; }
  return said(`Старший на стройке — ${m.name}`);
}
// each day: a foreman who is gone takes his pace with him
function bossDay(S) {
  for (const g of S.groups) {
    const st = g.site; if (!st || !st.boss) continue;
    const m = S._a.get(st.boss);
    if (m && m.group === g.id && !m.dead) continue;
    const O = st.ord && (S.hero.orders || []).find(o => o.n === st.ord);
    if (O && O.st !== 'done' && O.st !== 'off') { O.h.push([S.tick, O.st, `старшего ${m ? m.name : ''} больше нет на стройке${m && m.dead ? ': умер' : ''}`.replace('  ', ' ')]); if (O.h.length > ORD_HIST) O.h.shift(); O.ch = S.tick; }
    delete st.boss; delete st.bossF;
  }
}
