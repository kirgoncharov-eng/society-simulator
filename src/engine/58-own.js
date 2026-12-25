/* ---------- КМ3 «Своё дело»: Запертый родник, проводник у родника, жизнь разбойника (модель m79) ---------- */
// Life without an office (stage 2 of the campaign). Three things a person can make his own, on the rules of the world,
// the same for the hero and for anybody:
// 1. «Запертый родник» — a spring the Former sealed under stones, from the first day (a trace of ЛМ4). Two checks, apart:
//    the stones lifted and the water fresh (physical), and the right to draw it granted and kept (legal). A spring can run
//    sweet and still be lost at the meeting of two heads; a village whose tale says the Former broke their oath to the water
//    will not touch the stones.
// 2. The guide by the spring: a person who has left his community lives at a spring or a ford on the ways, knows the water,
//    leads newcomers to a village that takes them, walks caravans past the robbers' places and pilgrims to the holy ones,
//    and lives on what they pay. His own result is the road walked: how many he led, and the place that takes his name.
// 3. The robber's life (in 57-ways.js): a caught robber is not always put to death; he can run, pay the вира, be beaten and
//    driven out. After that he asks shelter; refused, he can ask elsewhere, keep to the forest, or come back and confess.
// Placement uses hashes of the seed (as ЛМ4), so the landing is the same as without the spring.
const SEAL_NEED = 240;           // man-days of work to lift the Former's stones (a village alone needs two winters)
const SEAL_DAY = 0.25;           // how much of a man-day a digger gives in a month of spare days
const SEAL_BITTER = 120;         // days the water runs bitter before it clears (or not)
const GUIDE_REACH = 420;         // how far a guide walks for a client
const GUIDE_WAY = 160;           // a guide's stan this near a way walks its travellers
const ownStats = S => S.stats.own || (S.stats.own = { sealed: 0, dug: 0, fresh: 0, salt: 0, granted: 0, refused: 0, blocked: 0, guides: 0, led: 0, caravans: 0, pilgrims: 0, fees: 0,
  escaped: 0, vira: 0, beaten: 0, hanged: 0, asked: 0, taken: 0, turned: 0, confessed: 0, pardoned: 0 });
const SEAL_TALE = { plague: 'под камнями лежат умершие от мора', feud: 'родник завалили, чтобы враги не пили', sea: 'уходя за море, Прежние закрыли воду', oath: 'Прежние нарушили клятву воде, и вода ушла под камень' };

/* ----- the sealed spring, from the first day ----- */
function sealedInit(S) {
  const h = k => hash01((S.seed | 0) * 53 + k * 1231), cand = [];
  // under a hill, away from the river and the open springs: the water there went under the stones
  for (const [hill, far] of [[1, 140], [2, 90], [3, 60]]) {
    for (let c = 0; c < N * N; c++) {
      const t = S.ter[c]; if (!'grf'.includes(t) || !nearTer(S, c, ['h'], hill)) continue;
      const x = (c % N) * CS + 10, y = ((c / N) | 0) * CS + 10;
      if ((S.springs || []).some(p => Math.hypot(p.x - x, p.y - y) < far + 20) || riverDist(S, x, y) < far) continue;
      cand.push(c);
    }
    if (cand.length) break;
  }
  if (!cand.length) return;
  const c = cand[Math.floor(h(1) * cand.length) % cand.length], x = (c % N) * CS + 10, y = ((c / N) | 0) * CS + 10;
  const p = namePlace(S, { name: 'Запертый родник', kind: 'spring', old: 'spring', c, x, y, seal: { st: 'sealed', dug: 0, salt: nearTer(S, c, ['s'], 4) } });
  ownStats(S).sealed++;
  return p;
}
const sealedPlace = S => (S.places || []).find(p => p.old === 'spring' && p.seal);
// a village that tells the Former broke their oath to the water and whose faith holds the old in awe does not dig; nor do
// the people of a faith that has made the place holy
function sealAwe(S, g, p) {
  const tl = g.oldTales && g.oldTales[p.id], f = faithOf(S, g.faith);
  return (tl && tl.v === 'oath' && awes(f)) || (p.sacred && p.sacred === g.faith);
}
// whose land the spring lies on: the nearest village close enough to call it its own
function sealHost(S, p) {
  let best = null, bd = 230;
  for (const g of S.groups) { if (g.dead || !g.home) continue; const d = Math.hypot(g.home.x - p.x, g.home.y - p.y); if (d < bd && reach(S, g.home.x, g.home.y, p.x, p.y)) { bd = d; best = g; } }
  return best;
}
function sealMonth(S) {
  const p = sealedPlace(S); if (!p) return;
  const s = p.seal, St = ownStats(S), season = seasonOf(S.tick, S.climate);
  if (s.st === 'sealed' || s.st === 'digging') {
    // villages that need water and are near: their men lift the stones in the spare months (not in the harvest)
    let work = 0;
    if (season !== 3) for (const g of S.groups) {
      if (g.dead || !g.home || Math.hypot(g.home.x - p.x, g.home.y - p.y) > OLD_REACH || !reach(S, g.home.x, g.home.y, p.x, p.y)) continue;
      // only a village that knows the place (it tells of the Former) and has lived here a while; only real want of water
      if (!(g.oldTales && g.oldTales[p.id]) || S.tick - (g.founded || 0) < 360 * 3) continue;
      const need = g.thirst || g.wShort > 1 || S.tick < (S.drought || 0) || ((g.dirty || 0) > 0.45 && (g.wd || 0) > 80);
      if (!need || sealAwe(S, g, p)) continue;
      const men = g.members.map(id => S._a.get(id)).filter(m => m && m.sex === 'm' && m.age >= 16 && m.age < 50 && !m.war).slice(0, 3);
      if (men.length < 2) continue;
      for (const m of men) m.energy = Math.max(0.1, m.energy - 0.01);
      const w = men.length * 30 * SEAL_DAY * 0.5; work += w;
      (s.by || (s.by = {}))[g.id] = (s.by[g.id] || 0) + w;
      if (s.st === 'sealed') {
        s.st = 'digging'; s.since = S.tick;
        const tl = g.oldTales && g.oldTales[p.id];
        s.ev = cite(S, log(S, 'well', `«${g.name}» разбирает камни Прежних над сухим ключом: ${p.name}`, p.x, p.y, g.hue, { gs: [g.id], who: men.map(m => m.id),
          why: sent([g.thirst ? 'в деревне мучаются жаждой' : (g.wd || 0) > 110 ? 'воду носят издалека' : 'своя вода плохая', tl ? `старики говорят: ${SEAL_TALE[tl.v]}` : 'кто и зачем завалил ключ, не помнит никто']) }).id);
      }
      // stones of a holy place lifted by strangers: those who hold it holy remember the outrage
      if (p.sacred && p.sacred !== g.faith && !s.defiled) {
        s.defiled = S.tick;
        for (const o of S.groups) if (!o.dead && o.home && o.faith === p.sacred) remember(S, o, { ev: s.ev, kind: 'blood', tone: 'loss', w: 0.8, what: 'осквернение святого ключа Прежних', other: g.id, place: p.id });
      }
    }
    // the hero digs by himself (his order, КМ3): a month of his spare days
    const H = S.hero, ha = H && !H.dead && H.dig === p.id && S._a.get(H.id);
    if (ha && ha.dig && season !== 3) {
      // he works his spare days, and those who stand by him come too: the spouse, grown children, close friends of his village
      const help = S.agents.filter(m => m !== ha && m.age >= 16 && m.age < 55 && !m.war && (m.id === ha.spouse || m.father === ha.id || m.mother === ha.id || ((m.trust[ha.id] || 0) > 0.4 && m.group && m.group === ha.group))).slice(0, 3);
      const w = 30 * SEAL_DAY * (1.2 + ha.energy * 0.8 + help.length * 0.6); work += w; s.hero = (s.hero || 0) + w; (s.heroIds || (s.heroIds = {}))[ha.id] = 1;
      for (const m of help) m.energy = Math.max(0.1, m.energy - 0.005);
      ha.energy = Math.max(0.1, ha.energy - 0.01);
      if (s.st === 'sealed') { s.st = 'digging'; s.since = S.tick; s.ev = cite(S, log(S, 'well', `${ha.name} в одиночку разбирает камни Прежних: ${p.name}`, p.x, p.y, 40, { who: [ha.id], why: sent(['говорят, под камнями был ключ', 'никто из деревень за это не взялся']) }).id); }
    }
    s.dug += work;
    if (s.dug >= SEAL_NEED) {
      s.st = 'bitter'; s.until = S.tick + SEAL_BITTER; St.dug++;
      if (S.hero && S.hero.dig) { delete S.hero.dig; const h = S._a.get(S.hero.id); if (h) delete h.dig; }
      // the opener: the village that did the most of the work and still stands, or the hero who did more than any
      const top = Object.entries(s.by || {}).filter(([id]) => { const o = S._g.get(+id); return o && !o.dead && o.home; }).sort((a, b) => b[1] - a[1])[0], g = top && S._g.get(+top[0]);
      const heroBy = (s.hero || 0) > (top ? top[1] : 0) && Object.keys(s.heroIds || {}).some(id => S._a.has(+id));
      s.opener = heroBy ? { who: +Object.keys(s.heroIds)[0] } : g ? { g: g.id } : null;
      s.dugEv = cite(S, log(S, 'well', `Из-под камней Прежних пошла вода: ${p.name} открыт, но вода пока горькая`, p.x, p.y, g ? g.hue : 40, { gs: g ? [g.id] : undefined, who: heroBy ? Object.keys(s.heroIds).map(Number) : undefined, causes: s.ev ? [s.ev] : undefined,
        why: 'камни сняли, ключ бьёт; в первый сезон вода несёт соль и муть, станет ли она пресной — покажет время' }).id);
    }
    return;
  }
  if (s.st === 'bitter' && S.tick >= s.until) {
    // the physical check: far from the sea the water clears; by the sea it may stay salt
    const fresh = !s.salt || hash01((S.seed | 0) * 71 + p.id * 13) < 0.4;
    if (!fresh) { s.st = 'salt'; St.salt++; s.endEv = cite(S, log(S, 'well', `${p.name} так и остался солёным: море подходит под камни`, p.x, p.y, 40, { causes: s.dugEv ? [s.dugEv] : undefined, why: 'ключ слишком близко к берегу; пить эту воду нельзя' }).id); return; }
    s.st = 'fresh'; St.fresh++;
    const sp = { id: S.nextId++, c: p.c, x: p.x, y: p.y, big: true, perennial: true, dry: false, sealed: p.id };
    (S.springs || (S.springs = [])).push(sp);
    s.spring = sp.id;
    s.freshEv = cite(S, log(S, 'well', `${p.name} дал пресную воду: ключ Прежних бьёт и не сохнет в засуху`, p.x, p.y, 40, { causes: s.dugEv ? [s.dugEv] : undefined, why: 'соль вышла за сезон; ключ глубокий, его кормит гора' }).id);
    sealRight(S, p);
  }
}
// the legal check: whose the water is. The opener asks the head of the village on whose land the spring lies.
function sealRight(S, p) {
  const s = p.seal, sp = (S.springs || []).find(x => x.id === s.spring), St = ownStats(S);
  const host = sealHost(S, p), op = s.opener || {}, og = op.g && S._g.get(op.g), oa = op.who && S._a.get(op.who);
  const ogid = og ? og.id : oa && oa.group;
  if (!og && !oa) { if (sp) delete sp.allow; return; } // nobody left to claim it: the water is everybody's
  if (!host || (og && host.id === og.id) || (oa && host.id === oa.group)) {
    // on its own land, or on no one's: the opener holds it
    const r = og ? grantRight(S, null, 'water', og.id, s.freshEv, { group: og.id }) : oa ? grantRight(S, oa.id, 'water', host ? host.id : null, s.freshEv) : null;
    s.right = r && r.id; St.granted++;
    if (sp && og) sp.allow = [og.id].concat(host && host !== og ? [host.id] : []);
    return;
  }
  const L = S._a.get(host.leader), asker = og ? S._a.get(og.leader) : oa;
  if (!L || !asker) return;
  const hostil = og ? S.hostility[key(host.id, og.id)] || 0 : 0;
  const trust = (L.trust[asker.id] || 0) + bondW(L, asker);
  const why = [], plus = [];
  if (hostil > 0.4) why.push(`с «${og.name}» вражда`);
  if (host.thirst || host.wShort > 1) why.push(`«${host.name}» и самим воды мало`);
  if (sealAwe(S, host, p)) why.push(`для «${host.name}» это место Прежних, его нельзя было трогать`);
  if (trust < -0.1) why.push(`${L.name} не верит ${nameCase(asker, 'dative')}`);
  if (trust > 0.15) plus.push(`${L.name} доверяет ${nameCase(asker, 'dative')}`);
  if (og && allied(S, host.id, og.id)) plus.push('деревни в союзе');
  plus.push('без чужих рук ключ так бы и лежал под камнем');
  const ok = !why.length && L.ambition < 0.75 + trust;
  if (!ok && !why.length) why.push(`${L.name} хочет держать воду своей деревни в своих руках`);
  const who = [L.id, asker.id], gs = [host.id].concat(og ? [og.id] : []);
  if (ok) {
    St.granted++;
    const ev = log(S, 'law', `${L.name} признаёт право ${og ? `«${og.name}»` : nameCase(asker, 'genitive')} брать воду из ключа Прежних на земле «${host.name}»`, p.x, p.y, host.hue, { who, gs, causes: [s.freshEv], why: sent(plus) });
    const r = og ? grantRight(S, null, 'water', host.id, ev.id, { group: og.id }) : grantRight(S, asker.id, 'water', host.id, ev.id);
    s.right = r.id; s.host = host.id;
    if (sp) sp.allow = [host.id].concat(ogid ? [ogid] : []);
    if (og) { bump(L, S._a.get(og.leader), 0.1); }
  } else {
    St.refused++;
    const ev = log(S, 'law', `«${host.name}» не признаёт права ${og ? `«${og.name}»` : nameCase(asker, 'genitive')} на ключ Прежних: вода на нашей земле`, p.x, p.y, host.hue, { who, gs, causes: [s.freshEv], why: sent(why) });
    s.host = host.id; s.refusedEv = cite(S, ev.id);
    if (sp) sp.allow = [host.id];
    if (og) { S.hostility[key(host.id, og.id)] = (S.hostility[key(host.id, og.id)] || 0) + 0.25; remember(S, og, { ev: ev.id, kind: 'blood', tone: 'loss', w: 0.6, what: 'отнятый ключ Прежних', other: host.id, place: p.id }); }
    if (oa) { bump(oa, L, -0.3); bond(S, oa, L, 'enemy', 'отнял ключ, который я открыл', 0.4, false, ev.id); bio(S, oa, 'lawLost', `«${host.name}» не признаёт ${fem(oa, 'его', 'её')} права на открытый ${fem(oa, 'им', 'ею')} ключ`, ev.id); }
  }
}
// in a drought a thirsty host may shut the spring to those it once allowed: the right is broken, the old grievance remembered
function sealYear(S) {
  const p = sealedPlace(S); if (!p || p.seal.st !== 'fresh') return;
  const s = p.seal, host = s.host && S._g.get(s.host), r = s.right && rightById(S, s.right), sp = (S.springs || []).find(x => x.id === s.spring);
  if (!host || host.dead || !r || r.end !== undefined || r.broken || !sp) return;
  const L = S._a.get(host.leader);
  if (!L || !(host.thirst || S.tick < (S.drought || 0))) return;
  if (hash01((S.seed | 0) * 7 + S.tick) > 0.3 + 0.5 * L.ambition) return;
  r.broken = S.tick; ownStats(S).blocked++;
  sp.allow = [host.id];
  const og = r.group && S._g.get(r.group), oa = r.who && S._a.get(r.who);
  const ev = log(S, 'law', `В засуху ${L.name} закрывает ключ Прежних для ${og ? `«${og.name}»` : oa ? nameCase(oa, 'genitive') : 'чужих'}: самим не хватает`, p.x, p.y, host.hue, { who: [L.id].concat(oa ? [oa.id] : []), gs: [host.id].concat(og ? [og.id] : []), causes: [r.basis], why: 'право признано, но в засуху своя жажда ближе' });
  r.breachEv = cite(S, ev.id);
  if (og) { S.hostility[key(host.id, og.id)] = (S.hostility[key(host.id, og.id)] || 0) + 0.3; remember(S, og, { ev: ev.id, kind: 'blood', tone: 'loss', w: 0.7, what: 'закрытый в засуху ключ', other: host.id, place: p.id }); }
  if (oa) bond(S, oa, L, 'enemy', 'закрыл мне воду в засуху', 0.5, false, ev.id);
}
// a spring that is not open to a village (its right refused or broken) is not its water (50-water.js)
const springOpen = (sp, g) => !sp.allow || sp.allow.includes(g.id);

/* ----- the guide by the spring ----- */
// the stan: a spring, a ford or the opened ключ on or near the ways between villages, as far as possible from villages
function guideSpot(S, a) {
  const spots = [];
  for (const sp of S.springs || []) if (!sp.dry) spots.push({ x: sp.x, y: sp.y, kind: 'spring', id: sp.id });
  for (const p of S.places || []) if (p.kind === 'ford' || p.old === 'ford') spots.push({ x: p.x, y: p.y, kind: 'ford', id: p.id, name: p.name });
  let best = null, bv = -1e9;
  for (const o of spots) {
    if (!reach(S, a.x, a.y, o.x, o.y)) continue;
    const near = S.groups.reduce((m, g) => g.home && !g.dead ? Math.min(m, Math.hypot(g.home.x - o.x, g.home.y - o.y)) : m, 1e9);
    if (near < 90) continue; // in a village's yard there is nobody to guide
    const ways = (S.ways || []).filter(w => wayNear(w, o.x, o.y, GUIDE_WAY)).length;
    const taken = S.agents.some(m => m.guide && Math.hypot(m.guide.x - o.x, m.guide.y - o.y) < 60);
    const v = ways * 3 - Math.hypot(a.x - o.x, a.y - o.y) / 120 + (o.kind === 'ford' ? 1 : 0) - (taken ? 10 : 0) - (near > 500 ? 3 : 0);
    if (v > bv) { bv = v; best = o; }
  }
  return best;
}
function becomeGuide(S, a, why, causes) {
  const o = guideSpot(S, a); if (!o) return null;
  const g = a.group && S._g.get(a.group);
  if (g) { (a.quit = a.quit || {})[g.id] = S.tick; leave(S, a, 'move'); }
  const sp = o.kind === 'spring' ? (S.places || []).find(p => p.seal && p.seal.spring === o.id) : null;
  const where = o.name || (sp ? sp.name : 'родника');
  a.guide = { x: o.x, y: o.y, kind: o.kind, id: o.id, since: S.tick, led: 0, fees: 0, where };
  ownStats(S).guides++;
  const at = o.kind === 'ford' ? `брода${o.name ? ` «${o.name}»` : ''}` : sp ? `ключа «${where}»` : 'родника';
  const ev = log(S, 'quit', `${a.name} ${g ? `уходит из «${g.name}» и ` : ''}ставит стан у ${at}: будет водить путников`, o.x, o.y, g ? g.hue : 40, { who: [a.id], gs: g ? [g.id] : undefined, causes, why: sent([why, 'знает, где вода и где броды', 'кто ведёт других, тот сыт и без своего поля']) });
  a.guide.ev = cite(S, ev.id);
  bio(S, a, 'quit', `${g ? `Уходит из «${g.name}». ` : ''}Ставит стан проводника у ${at}`, ev.id);
  return ev;
}
// who of the world becomes a guide: one who has left or lost his village, knows the land and is not a robber; rare
function guideCall(S) {
  if (S.agents.filter(m => m.guide).length >= 2) return;
  for (const a of S.agents) {
    if (a.group || a.guide || a.robber || a.age < 20 || a.age > 55 || a.skill < 0.5 || (a.coop || 0) < 0.4) continue;
    if (!(a.quit || a.exiledFrom || a.exiled)) continue;
    if (hash01(a.id * 131 + S.tick) > 0.015) continue;
    if (becomeGuide(S, a, `${a.name} ${fem(a, 'остался', 'осталась')} без своей деревни`)) return;
  }
}
function guideMonth(S) {
  const St = ownStats(S);
  for (const a of S.agents) {
    const G = a.guide; if (!G) continue;
    if (a.group) { delete a.guide; continue; }
    a.wealth += 0.8 + 0.8 * a.skill; // berries, game and fish by the stan
    // newcomers without a village: he leads them to one that takes them in
    for (const m of S.agents) {
      if (m === a || m.group || m.guide || m.robber || m.age < 15 || m.led || Math.hypot(m.x - G.x, m.y - G.y) > GUIDE_REACH) continue;
      let best = null, bv = -1e9;
      for (const g of S.groups) {
        if (!g.home || g.dead || g.members.length < 4 || exiledBy(S, m, g.id) || !reach(S, m.x, m.y, g.home.x, g.home.y)) continue;
        const v = g.treasury / Math.max(1, g.members.length) + (g.room || 0.5) * 4 - Math.hypot(g.home.x - G.x, g.home.y - G.y) / 100;
        if (v > bv) { bv = v; best = g; }
      }
      if (!best || best.treasury < (best.members.length + 1) * 2) continue;
      if (S.hero && (S.hero.id !== m.id && aloneHeld(S, m) || willCall(S, m, best, a, 'guide'))) continue; // 58-will: the hero is asked; those who are with him stay with him
      const fee = Math.min(Math.max(0, m.wealth) * 0.3, 2);
      m.wealth -= fee; a.wealth += fee; G.fees += fee; G.led++; St.led++; St.fees += fee; m.led = a.id;
      join(S, m, best, best.leader); bump(m, a, 0.3);
      const ev = note(S, 'scout', `Проводник ${a.name} выводит ${nameCase(m, 'accusative')} к воде и в «${best.name}»`, G.x, G.y, best.hue, { who: [a.id, m.id], gs: [best.id], why: sent([`${m.name} ${fem(m, 'пришёл', 'пришла')} без своих и не ${fem(m, 'знал', 'знала')} дороги`, fee > 0.05 ? `за дорогу ${fem(m, 'отдал', 'отдала')} ${qty(fee, 'food')}` : 'платить было нечем: отплатит добром']) });
      bio(S, a, 'scout', `Выводит ${nameCase(m, 'accusative')} в «${best.name}»`, ev.id); bio(S, m, 'move', `Проводник ${a.name} ${fem(a, 'вывел', 'вывела')} ${fem(m, 'его', 'её')} в «${best.name}»`, ev.id);
      if (fee < 0.05) bond(S, m, a, 'debt', 'вывел к своим, когда я не знал дороги', 0.4, false, ev.id);
      break;
    }
    // caravans and pilgrims on the ways by his stan: a few a month pay to be walked past the bad places
    let walked = 0;
    for (const [i, w] of (S.ways || []).entries()) {
      if (w.kind === 'tribute' || walked >= 2 || !wayNear(w, G.x, G.y, GUIDE_WAY) || hash01(i * 29 + S.tick * 7 + a.id) > 0.5) continue;
      const fee = w.kind === 'trade' ? 0.4 : 0.2;
      a.wealth += fee; G.fees += fee; St.fees += fee; walked++;
      if (w.kind === 'trade') St.caravans++; else St.pilgrims++;
      w.guided = S.tick; // robbers keep off a way a guide walks (57-ways.js)
    }
    // the road walked: after many led the stan takes his name
    if (G.led >= 4 && !G.place) {
      const p = namePlace(S, { name: `Стан ${nameCase(a, 'genitive')}`, kind: 'camp', c: cellAt(G.x, G.y), x: G.x, y: G.y, guide: a.id });
      G.place = p.id;
      const ev = log(S, 'scout', `Место у ${G.kind === 'ford' ? 'брода' : 'родника'}, где живёт проводник ${a.name}, зовут теперь «${p.name}»`, G.x, G.y, 40, { who: [a.id], causes: G.ev ? [G.ev] : undefined, why: sent([`${fem(a, 'он', 'она')} ${fem(a, 'вывел', 'вывела')} к своим уже ${G.led} ${pl(G.led, 'человека', 'человек', 'человек')}`, 'дорогу к стану знают все путники']) });
      p.ev = cite(S, ev.id); bio(S, a, 'master', `Место ${fem(a, 'его', 'её')} стана зовут «${p.name}»`, ev.id);
    }
  }
}
function ownMonth(S) { sealMonth(S); guideCall(S); guideMonth(S); outlawMonth(S); }
function ownYear(S) { sealYear(S); }

/* ----- the robber after the chase: shelter, the forest, a confession ----- */
// asked each month by an outlaw who has robbed: a village takes him in if he has kin there, if it is at feud with the one he
// robbed, or if it is small and its head is open-handed; it turns him away otherwise
const ASYLUM_BRING = 5;
// you: the hero is spoken to (58-aim); without it the reasons go to the chronicle
function asylumJudge(S, a, g, you) {
  const L = S._a.get(g.leader); if (!L) return { ok: false, why: ['там нет главы'] };
  const why = [], plus = [];
  const kinThere = g.members.some(id => { const k = S._a.get(id); return k && kin(a, k); });
  const robbed = a.robbedFrom ? Object.keys(a.robbedFrom).map(Number) : [];
  const feud = robbed.some(r => (S.hostility[key(g.id, r)] || 0) > 0.35);
  if (kinThere) plus.push(you ? 'там ваша родня' : 'там его родня');
  if (feud) plus.push('там рады всякому, кто бил их врагов');
  if (g.members.length < 12 && L.coop > 0.55) plus.push('деревня мала, глава добр к пришлым');
  // one who left of his own will is not taken back for five years (exiledBy): the hero is told that, not «прогнала»
  const selfQuit = !a.robber && !robbed.length && a.quit && a.quit[g.id] && a.exiledFrom !== g.id && !(a.exiled && a.exiled[g.id] && S.tick - a.exiled[g.id] < 360 * 15);
  if (exiledBy(S, a, g.id)) why.push(selfQuit ? `${you ? 'вы сами ушли от них' : `${fem(a, 'ушёл', 'ушла')} от них сам${fem(a, '', 'а')}`}: назад не берут ещё ${Math.ceil((a.quit[g.id] + 360 * 5 - S.tick) / 360)} ${pl(Math.ceil((a.quit[g.id] + 360 * 5 - S.tick) / 360), 'год', 'года', 'лет')}` : you ? 'эта деревня вас уже прогнала' : 'эта деревня его уже прогнала');
  if (robbed.includes(g.id)) why.push(you ? 'вы грабили её же людей' : 'он грабил её же людей');
  if ((a.rep || 0) < -0.5 && !kinThere) why.push(you ? 'о вас дурная слава' : 'о нём дурная слава');
  // the world asks shelter only for robbers (outlawMonth); one who never robbed is the hero asking: what he brings counts
  if (!a.robber && !robbed.length) {
    if (a.quit && a.quit[g.id] && !exiledBy(S, a, g.id)) plus.push(you ? 'там вас помнят: вы ушли сами, вас не гнали' : `там ${fem(a, 'его', 'её')} помнят: ${fem(a, 'ушёл', 'ушла')} сам${fem(a, '', 'а')}, не ${fem(a, 'изгнан', 'изгнана')}`);
    if (a.wealth >= ASYLUM_BRING) plus.push(`${you ? 'приходите' : 'приходит'} со своим зерном (${fmtM(a.wealth)})`);
  }
  if (!plus.length && !why.length) why.push(`${L.name} не берёт к себе ${a.robber || robbed.length ? 'разбойника' : 'чужого без родни и без зерна'}`);
  return { ok: !why.length && plus.length > 0, why, plus, L };
}
function askAsylum(S, a, g, causes) {
  const J = asylumJudge(S, a, g), St = ownStats(S); St.asked++;
  (a.asked || (a.asked = {}))[g.id] = S.tick;
  if (J.ok) {
    St.taken++;
    const ev = log(S, 'exile', `«${g.name}» принимает ${a.robber ? 'разбойника ' : ''}${nameCase(a, 'accusative')}: ${J.plus[0]}`, g.home.x, g.home.y, g.hue, { who: [a.id, J.L.id], gs: [g.id], causes, why: sent(J.plus) });
    bio(S, a, 'returned', `Находит приют в «${g.name}»`, ev.id);
    if (a.robber) a.rep = (a.rep || 0) - 0.2; delete a.robber; join(S, a, g, J.L.id);
    if (S.hero && S.hero.id === a.id) for (const m of aloneBand(S)) { join(S, m, g, J.L.id); bio(S, m, 'returned', `Приходит жить в «${g.name}» вместе с ${nameCase(a, 'instrumental')}`); } // 58-alone: nobody is left by the fire
    return { ok: true, ev };
  }
  St.turned++;
  const ev = note(S, 'exile', `${a.name} просит приюта в «${g.name}» — отказ`, g.home.x, g.home.y, g.hue, { who: [a.id, J.L ? J.L.id : a.id], gs: [g.id], causes, why: sent(J.why) });
  bio(S, a, 'exiled', `В приюте в «${g.name}» ${fem(a, 'ему', 'ей')} отказали`, ev.id);
  return { ok: false, ev, why: J.why };
}
// a confession: the robber comes back to the village he robbed and offers the вира. Paid, he is forgiven and may live on.
function confess(S, a, g, causes) {
  const L = S._a.get(g.leader), St = ownStats(S); if (!L) return { ok: false };
  const owe = (a.robbedFrom && a.robbedFrom[g.id]) || 2, vira = owe * 2;
  St.confessed++;
  const can = a.wealth >= vira, soft = L.coop > 0.5 || (L.norm || 0.5) > 0.55;
  if (can || soft) {
    St.pardoned++;
    const pay = Math.min(a.wealth, vira); a.wealth -= pay; g.treasury += pay;
    delete a.robber; if (a.robbedFrom) delete a.robbedFrom[g.id]; if (a.exiled) delete a.exiled[g.id]; if (a.exiledFrom === g.id) delete a.exiledFrom;
    const ev = log(S, 'case', `${a.name} приходит с повинной в «${g.name}» и ${can ? `платит виру ${qty(pay, 'food')}` : 'отдаёт всё, что есть'}: ${L.name} ${fem(L, 'прощает', 'прощает')}`, g.home.x, g.home.y, g.hue, { who: [a.id, L.id], gs: [g.id], causes, why: sent([can ? 'вира вдвое против отнятого' : `${L.name} не хочет крови`, 'обида закрыта']) });
    bio(S, a, 'freed', `Приходит с повинной в «${g.name}»: ${fem(a, 'прощён', 'прощена')}`, ev.id);
    return { ok: true, ev };
  }
  const ev = log(S, 'case', `${a.name} приходит с повинной в «${g.name}», но платить виру нечем: ${L.name} гонит ${fem(a, 'его', 'её')} прочь`, g.home.x, g.home.y, g.hue, { who: [a.id, L.id], gs: [g.id], causes, why: `вира — ${qty(vira, 'food')}, а у ${nameCase(a, 'genitive')} столько нет` });
  bio(S, a, 'exiled', `Приходит с повинной в «${g.name}», но платить нечем`, ev.id);
  return { ok: false, ev };
}
// each month an outlaw who has robbed and is not hiding asks shelter of the nearest village that has not turned him away
function outlawMonth(S) {
  for (const a of S.agents) {
    if (a.group || !a.robber || a.guide || (S.hero && S.hero.id === a.id)) continue;
    if (hash01(a.id * 17 + S.tick) > 0.25) continue;
    let best = null, bd = 1e9;
    for (const g of S.groups) {
      if (!g.home || g.dead || (a.asked && a.asked[g.id] && S.tick - a.asked[g.id] < 360 * 3)) continue;
      const d = Math.hypot(g.home.x - a.x, g.home.y - a.y); if (d < bd && d < 600 && reach(S, a.x, a.y, g.home.x, g.home.y)) { bd = d; best = g; }
    }
    if (best) askAsylum(S, a, best);
  }
}

/* ----- the hero's orders for his own trade ----- */
function leaveCmd(S, o) {
  const a = S._a.get(o.by), g = a && a.group && S._g.get(a.group);
  if (!a || !g) return { ok: false, why: 'он и так без общины' };
  if (g.leader === a.id) return { ok: false, why: 'глава не уходит от своих' };
  (a.quit = a.quit || {})[g.id] = S.tick;
  const ev = note(S, 'quit', `${a.name} уходит из «${g.name}»: ${fem(a, 'решил', 'решила')} жить своим умом`, a.x, a.y, g.hue, { who: [a.id], gs: [g.id] });
  bio(S, a, 'quit', `Уходит из «${g.name}»`, ev.id); leave(S, a, 'move'); if (S.hero) aloneDay(S);
  return { ok: true };
}
function guideCmd(S, o) {
  const a = S._a.get(o.by); if (!a) return { ok: false, why: 'нет такого человека' };
  if (a.guide) return { ok: false, why: 'он уже проводник' };
  if (a.group && S._g.get(a.group).leader === a.id) return { ok: false, why: 'глава не уходит от своих' };
  const ev = becomeGuide(S, a, `${a.name} ${fem(a, 'решил', 'решила')} водить путников`);
  return ev ? { ok: true } : { ok: false, why: 'нет свободного родника или брода у дорог' };
}
function digCmd(S, o) {
  const p = sealedPlace(S), a = S._a.get(o.by);
  if (!p || !a) return { ok: false, why: 'запертого ключа нет' };
  if (!(p.seal.st === 'sealed' || p.seal.st === 'digging')) return { ok: false, why: 'камни уже сняты' };
  if (!S.hero || S.hero.id !== a.id) return { ok: false, why: 'копать велят только себе' };
  if (o.stop) { delete S.hero.dig; delete a.dig; } else { S.hero.dig = p.id; a.dig = { x: p.x, y: p.y }; }
  return { ok: true };
}
function robCmd(S, o) {
  const a = S._a.get(o.by); if (!a) return { ok: false, why: 'нет такого человека' };
  if (a.group) return { ok: false, why: 'сначала надо уйти из общины' };
  if (a.guide) return { ok: false, why: 'проводник путников не грабит' };
  if (o.stop) { delete a.robWill; delete a.robAt; return { ok: true }; }
  // he goes to sit by the nearest way that people walk
  let best = null, bd = 1e9;
  for (const w of S.ways || []) { if (w.kind === 'tribute') continue; const pts = wayPts(w), m = pts[Math.floor(pts.length / 2)]; const d = Math.hypot(m.x - a.x, m.y - a.y); if (d < bd && reach(S, a.x, a.y, m.x, m.y)) { bd = d; best = m; } }
  if (!best) return { ok: false, why: 'рядом нет дорог, где ходят люди' };
  a.robWill = S.tick; a.robAt = { x: best.x, y: best.y };
  return { ok: true };
}
function asylumCmd(S, o) {
  const a = S._a.get(o.by), g = S._g.get(o.to);
  if (!a || !g || !g.home || g.dead) return { ok: false, why: 'нет такой деревни' };
  if (a.group) return { ok: false, why: 'он и так в общине' };
  const r = askAsylum(S, a, g); return { ok: true, taken: r.ok };
}
function confessCmd(S, o) {
  const a = S._a.get(o.by), g = S._g.get(o.to);
  if (!a || !g || !g.home || g.dead) return { ok: false, why: 'нет такой деревни' };
  const r = confess(S, a, g); return { ok: true, pardoned: r.ok };
}
// for the page: the sealed spring, the guides, the outlaws
function ownView(S) {
  const p = sealedPlace(S), s = p && p.seal;
  return {
    sealed: p ? { id: p.id, name: p.name, x: p.x, y: p.y, st: s.st, dug: Math.round(s.dug), need: SEAL_NEED, host: s.host ? (S._g.get(s.host) || {}).name || null : null,
      opener: s.opener ? (s.opener.g ? (S._g.get(s.opener.g) || {}).name : (S._a.get(s.opener.who) || {}).name) || null : null, right: s.right || null, ev: s.freshEv || s.dugEv || s.ev || null } : null,
    guides: S.agents.filter(a => a.guide).map(a => ({ id: a.id, name: a.name, x: a.guide.x, y: a.guide.y, where: a.guide.where, led: a.guide.led, since: a.guide.since, place: a.guide.place || null })),
    outlaws: S.agents.filter(a => a.robber && !a.group).map(a => ({ id: a.id, name: a.name, robs: a.robs || 0, asked: Object.keys(a.asked || {}).length }))
  };
}
