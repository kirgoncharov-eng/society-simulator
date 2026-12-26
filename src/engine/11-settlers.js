/* ---------- who came and why (С2): settlers with a homeland, a story, goods, a culture and a memory ---------- */
// Each boat has a homeland and a reason to sail. The reason shapes who is aboard (warriors, families, fishers), what they
// bring (grain, goats, tools, boats), their traits, their culture (К3) and the first memory of the community — the
// crossing (К1), the seed of the first legend (К2). The first boats come from one homeland, or from two or three: then
// the island starts with two or three peoples. Each homeland has its own sound of names.
// setup (newWorld's third argument): { settlers: 'auto' | an ORIGINS key, homelands: 'auto' | 1 | 2 | 3, island: … }
const ORIGINS = {
  refugees: { name: 'беглецы от войны', shore: 'zavodi', lore: { title: 'Уцелевшие с пепелища', text: 'Когда на Старом Берегу сожгли их посад, они ушли ночью на двух тяжёлых ладьях — без скота, почти без зерна, но с топорами, щитами и именами мёртвых на губах. Они ищут не лучшей жизни. Они ищут холм, с которого видно чужие паруса за версту.' }, story: 'бегут от войны за морем', size: [8, 12], fem: 0.4, kids: 0.3, food: 4, goats: 0, tools: 1,
    traits: { ambition: 0.1, coop: -0.1, norm: -0.05, skill: 0 }, xp: { guard: 0.6 }, cult: { pride: 'honor', day: 'fallen' },
    prefs: { shore: 0, fert: 0.8, hill: 1.2, far: 1, near: -0.5 }, memory: { tone: 'loss', w: 1.2, what: 'войну за морем, от которой бежали' } },
  colonists: { name: 'колонисты', shore: 'stolny', lore: { title: 'Ушедшие за волей', text: 'Третью осень подряд княжеские тиуны выгребали их амбары до дна. Тогда несколько семей продали всё лишнее, погрузили в лодки мешки семенного зерна, скот и топоры — и вышли в туман, пока не встал лёд. Их надежда проста: земля, где урожай принадлежит тому, кто её пахал.' }, story: 'ищут новую землю для своих семей', size: [10, 14], fem: 0.5, kids: 0.8, food: 12, goats: 4, tools: 3, animals: { cow: 2, sheep: 3 },
    traits: { ambition: 0, coop: 0.1, norm: 0.05, skill: 0.08 }, xp: { farm: 0.6, build: 0.4 }, cult: { day: 'founding', names: 'ancestors' },
    prefs: { shore: 0.3, fert: 1.6, hill: 0, far: 0, near: 0 }, memory: { tone: 'pride', w: 1, what: 'переход через море на новую землю' } },
  fishers: { name: 'рыбаки, унесённые штормом', shore: 'solyanye', lore: { title: 'Дети бури', text: 'Они выходили на рассвете за рыбой и собирались вернуться к ужину. Три дня чёрный шквал гнал их в открытое море, пока кили не скрежетнули по чужой гальке. Дороги назад сквозь пролив нет — остаётся сушить сети на незнакомом берегу и учиться жить на этой земле.' }, story: 'шторм унёс их лодки от родного берега', size: [6, 9], fem: 0.3, kids: 0.2, food: 5, goats: 0, tools: 1, fboats: 1,
    traits: { ambition: -0.05, coop: 0.05, norm: 0.05, skill: 0 }, xp: { fish: 0.8 }, cult: { burial: 'sea' },
    prefs: { shore: 2, fert: 0.6, hill: 0, far: 0, near: 0.3 }, memory: { tone: 'grief', w: 1, what: 'шторм, что унёс их от родного берега' } },
  exiles: { name: 'изгнанники за веру', shore: 'stolny', lore: { title: 'Хранители старого слова', text: 'На родине их обряд объявили скверной, а святилище предали огню. Им дали один отлив, чтобы собрать детей и священные знаки. Они выходят на пустой берег не как беглецы, а как избранные: здесь, вдали от чужих судей, их слово останется чистым — чего бы это ни стоило.' }, story: 'изгнаны с родины за свою веру', size: [9, 13], fem: 0.5, kids: 0.6, food: 7, goats: 2, tools: 1, animals: { sheep: 3 },
    traits: { ambition: -0.1, coop: 0.2, norm: 0.15, skill: 0 }, xp: { pray: 0.5, farm: 0.3 }, cult: { pride: 'peace', names: 'ancestors' }, faith: true,
    prefs: { shore: 0, fert: 1, hill: 0.4, far: 1.2, near: -0.6 }, memory: { tone: 'pride', w: 1.3, what: 'изгнание за веру и переход через море' } },
  traders: { name: 'торговцы', shore: 'solyanye', lore: { title: 'Потерпевшие у рифов', text: 'Купеческое судно шло с железом, сукном и солью вдоль туманной гряды, но ночной вал разбил борт о прибрежные камни. На берег вынесло обломки, сундуки с инструментом, пару свиней и горстку упрямых людей, привыкших считать выгоду быстрее, чем махать сохой. Даже из крушения они попробуют сделать дело.' }, story: 'торговое судно разбилось у берега', size: [6, 9], fem: 0.35, kids: 0.3, food: 8, goats: 0, tools: 4, cloth: 6, animals: { pig: 2 },
    traits: { ambition: 0.15, coop: 0, norm: -0.1, skill: 0.1 }, xp: { craft: 0.6 }, cult: { names: 'new' },
    prefs: { shore: 1.2, fert: 0.8, hill: 0, far: -0.5, near: 0.8 }, memory: { tone: 'grief', w: 0.9, what: 'гибель торгового судна у берега' } }
};
const ORIGIN_KEYS = Object.keys(ORIGINS);
// ЛМ1: the Old Circle — three shores round the Grey Sea that the boats come from (docs/WORLD_LORE.md §2). Each landing
// story belongs to one shore: refugees flee the burnt towns of the Iron Creeks, colonists and exiles leave the tax and the
// Great Schism of the Royal Shore, fishers and traders are blown or wrecked from the Salt Marches. The shore is read from
// the origin, so it is not stored and the world does not change.
const SHORES = {
  stolny: { name: 'Стольный Берег', side: 'юг', loc: 'на Стольном Берегу', from: 'со Стольного Берега',
    about: 'Старая земля каменных пристаней, книжных жрецов, княжеских тиунов и тяжёлых податей. В годы Смуты здесь вспыхнул Большой Раскол: одних объявили еретиками и выгнали к причалам, других обложили непосильной данью.' },
  zavodi: { name: 'Железные Заводи', side: 'запад', loc: 'на Железных Заводях', from: 'с Железных Заводей',
    about: 'Скалистые заливы, рудники, воинские дружины и суровые роды, для которых честь и кровная месть важнее хлеба. Когда Старый Круг ослаб, западные князья пошли жечь соседние посады.' },
  solyanye: { name: 'Соляные Пределы', side: 'восток', loc: 'в Соляных Пределах', from: 'из Соляных Пределов',
    about: 'Вольные торговые посады, верфи, богатые пастбища и рыбацкие артели. Здесь привыкли договариваться на сходе, считать серебро и ходить в море.' }
};
const homeShore = home => SHORES[(ORIGINS[home && home.origin] || {}).shore] || null;
// a homeland: a name, the sound of its names (a share of the syllables), a culture template
function makeHomeland(S, origin) {
  const k = (S.homelands || (S.homelands = [])).length, h = (S.seed | 0) * 7 + k * 131 + 17;
  const syl = SYL.map((s, i) => i).filter(i => hash01(h + i * 3) < 0.55);
  const nm = SYL[syl[Math.floor(hash01(h + 1) * syl.length) % syl.length]] + SYL[syl[Math.floor(hash01(h + 2) * syl.length) % syl.length]];
  const home = { id: k + 1, name: nm.charAt(0).toUpperCase() + nm.slice(1), origin, syl, cult: null };
  S.homelands.push(home);
  return home;
}
// a name in the sound of a homeland (falls back to all syllables)
function mkNameIn(S, syl) {
  if (!syl || syl.length < 6) return mkName(S);
  const s1 = SYL[syl[Math.floor(rnd(S) * syl.length)]]; let s2 = SYL[syl[Math.floor(rnd(S) * syl.length)]]; if (s2 === s1) s2 = SYL[syl[(syl.indexOf(SYL.indexOf(s1)) + 3) % syl.length]];
  let n = s1 + s2; if (rnd(S) < 0.2) n += SYL[syl[Math.floor(rnd(S) * syl.length)]];
  return n[0].toUpperCase() + n.slice(1);
}
// choose the first boats: their origin stories and homelands
function firstBoats(S, setup) {
  const pick = () => setup && setup.settlers && ORIGINS[setup.settlers] ? setup.settlers : ORIGIN_KEYS[Math.floor(rnd(S) * ORIGIN_KEYS.length)];
  const nh = setup && [1, 2, 3].includes(+setup.homelands) ? +setup.homelands : rnd(S) < 0.4 ? 1 : rnd(S) < 0.7 ? 2 : 3;
  // different homelands come for different reasons (unless the setup fixes the story)
  const homes = [], used = new Set();
  if (setup && setup.kinland) { S.homelands = [{ id: 1, cult: null, ...setup.kinland }]; homes.push(S.homelands[0]); used.add(setup.kinland.origin); } // 58-sea: boats of a homeland that is already known
  else for (let i = 0; i < nh; i++) { let o = pick(); for (let t = 0; t < 6 && used.has(o) && !(setup && ORIGINS[setup.settlers]); t++) o = pick(); used.add(o); homes.push(makeHomeland(S, o)); }
  S.setupUsed = { settlers: setup && setup.settlers || 'auto', homelands: nh };
  const boats = []; for (let k = 0; k < 5; k++) boats.push(homes[k % nh]);
  return boats;
}
// a boat lands: who is aboard, what they bring, their culture and their first memory
function settleBoat(S, g, band, home, ev) {
  const o = ORIGINS[home.origin];
  for (const a of band) {
    a.name = mkNameIn(S, home.syl);
    for (const t in o.traits) a[t] = clamp(a[t] + o.traits[t], t === 'skill' ? 0.15 : 0, 1);
    for (const j in o.xp) if (rnd(S) < 0.6) a.xp[j] = (a.xp[j] || 0) + o.xp[j];
    a.bio[0][2] = `Приплывает на остров: ${o.story}. Родина — ${home.name}, ${homeShore(home).name}`;
    a.homeland = home.id;
  }
  if (!g) return;
  const n = band.length;
  g.treasury = n * o.food; g.goats = o.goats; g.tools = (g.tools || 0) + o.tools * n / 4; if (o.cloth) g.cloth = (g.cloth || 0) + o.cloth; if (o.fboats) g.fboats = (g.fboats || 0) + o.fboats;
  landedLivestock(S, g, band, o.animals, ev);
  g.origin = home.origin; g.homeland = home.id;
  // the homeland's culture: the first boat from it sets the template, the rest share it
  if (!home.cult) { const c = newCulture(S, g); Object.assign(c, o.cult); c.syl = home.syl; for (const k in o.cult) c.from[k] = { how: 'homeland', from: home.name, t: S.tick }; home.cult = c; }
  g.cult = Object.assign({}, home.cult, { from: Object.assign({}, home.cult.from) });
  for (const k of CULT_KEYS) if (!g.cult.from[k] || g.cult.from[k].how === 'own') g.cult.from[k] = { how: 'homeland', from: home.name, t: S.tick };
  // exiles bring their faith; it has no shrine yet
  // every homeland brings its faith (В1); the exiles' is zealous and taught, the others' takes its character from the band
  if (!home.faith) {
    S.faiths = S.faiths || {}; const id = 'f' + (Object.keys(S.faiths).length + 1);
    S.faiths[id] = Object.assign({ name: `${o.faith ? 'вера изгнанников' : 'вера предков'} с родины ${home.name}`, base: 'культ Предков', hue: (g.hue + 180) % 360, founded: S.tick, by: g.id, usury: o.faith ? 'ban' : hash01(home.id * 11) < 0.4 ? 'ban' : 'ok', homeland: home.id },
      o.faith ? { zeal: 'zealous', stance: 'reserved', mode: 'doctrine' } : home.origin === 'refugees' ? Object.assign(faithCharacter(S, g, S._a.get(g.leader)), { stance: hash01(home.id * 3) < 0.6 ? 'hostile' : 'reserved', mode: 'rites' }) : faithCharacter(S, g, S._a.get(g.leader)));
    home.faith = id;
  }
  if (home.faith) villageConvert(S, g, home.faith);
  remember(S, g, { ev: ev.id, kind: 'origin', tone: o.memory.tone, w: o.memory.w, what: o.memory.what, hero: g.leader, how: 'landing', from: home.name, sub: 'crossing' });
  S.stats['origin_' + home.origin] = (S.stats['origin_' + home.origin] || 0) + 1;
}
// a later boat: refugees and traders keep coming, and sometimes kin of the first settlers follow them
function laterHomeland(S) {
  const hs = S.homelands || [];
  if (hs.length && rnd(S) < 0.4) return hs[Math.floor(rnd(S) * hs.length)];
  return makeHomeland(S, circleOrigin(S)); // ЛМ5: the shore in trouble sends its people
}

/* ---------- the camp, the scouts and the choice of a place (С3) ---------- */
// After landing the band camps on the shore. Its most able young people go inland for a few days, look around and come
// back with what they found; then the band chooses. Fishers want the sea, farmers fertile land by water, refugees a hill
// they can hold, a cautious leader neighbours, an ambitious one room. Unskilled scouts misjudge: the error is kept, and if
// the village fails later, the chronicle remembers who praised the place.
const NEUTRAL_PREFS = { shore: 0, fert: 1, hill: 0, far: 0, near: 0 };
function sitePrefs(S, g) { return (g && g.origin && ORIGINS[g.origin] && ORIGINS[g.origin].prefs) || NEUTRAL_PREFS; }
// the worth of a site for this band: the old reckoning (fertile land, forest, water, neighbours, distance) and what these
// people want; returns the parts too, for the chronicle
function siteWorth(S, g, x, y, o) {
  const c = cellAt(x, y), tt = S.ter[c];
  if (tt === 'w' || tt === 'h' || tt === 's' || tt === 'b' || riverDist(S, x, y) < 45 || settlementForestBlocked(S, g, c)) return null;
  let fert = 0, forest = 0, water = 0, coast = 0, hill = 0;
  const ci = c % N, cj = Math.floor(c / N);
  for (let dj = -6; dj <= 6; dj++) for (let di = -6; di <= 6; di++) {
    const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= N || j >= N) continue;
    const q = S.ter[j * N + i], dd = di * di + dj * dj;
    if (dd <= 25 && q === 'r' && !S.occ[j * N + i]) fert++; if (dd <= 36 && q === 'f') forest++; if (dd <= 9 && q === 'w') water++;
    if (dd <= 16 && (q === 'b' || q === 's')) coast = 1; if (dd <= 9 && q === 'h') hill = 1;
  }
  let near = 1e9; for (const h of S.groups) if (h !== g && h.home) near = Math.min(near, Math.hypot(h.home.x - x, h.home.y - y));
  let wd = riverDist(S, x, y) - 22; for (const sp of S.springs || []) wd = Math.min(wd, Math.hypot(sp.x - x, sp.y - y));
  const P = sitePrefs(S, g), L = g && S._a.get(g.leader);
  const base = (dreadAt(S, x, y, 110) ? -60 : 0) + fert * 1.6 + Math.min(forest, 20) * 0.8 + (water ? 8 : 0) - (near < 170 ? 40 : near < 260 ? 10 : 0) - Math.hypot(x - o.x, y - o.y) / 40 - Math.max(0, wd - 60) / 12;
  const want = (P.fert - 1) * fert * 1.6 + P.shore * 10 * coast + P.hill * 8 * hill + P.far * clamp((near - 260) / 100, 0, 2) * 4 + P.near * (near < 320 ? 6 : 0)
    + (L && L.ambition > 0.6 ? clamp((near - 260) / 100, 0, 2) * 2 : 0) + (L && L.coop > 0.6 && near < 320 ? 2 : 0);
  return { v: base + want, fert, forest, water, near, coast, hill, wd };
}
// the camp on the shore, set when a band lands
function makeCamp(S, g, x, y) { if (g && !g.home) g.camp = { x, y, t: S.tick }; }
// every day: send the scouts, take their reports, choose
function campDay(S) {
  for (const g of S.groups) {
    if (!g.camp || g.home || g.dead) continue;
    const C = g.camp;
    if (!g.scouts && S.tick - C.t >= 1) {
      const mem = g.members.map(id => S._a.get(id)).filter(a => a && a.age >= 16 && a.age < 45 && a.id !== g.leader);
      const scouts = topBy(mem, a => a.skill + 0.5 * a.energy, Math.min(3, Math.max(1, Math.floor(mem.length / 3))));
      // where to look: a few promising directions inland, told apart
      const cand = [];
      for (let t = 0; t < 40 && cand.length < 12; t++) { const x = clamp(C.x + gauss(S) * 280, 40, 960), y = clamp(C.y + gauss(S) * 280, 40, 960), w = siteWorth(S, g, x, y, C); if (w && reach(S, C.x, C.y, x, y)) cand.push({ x, y, v: w.v + gauss(S) * 15 }); }
      cand.sort((a, b) => b.v - a.v);
      const picks = []; for (const p of cand) if (picks.every(q => Math.hypot(q.x - p.x, q.y - p.y) > 120)) picks.push(p);
      g.scouts = []; g.finds = [];
      scouts.forEach((a, i) => { const p = picks[i]; if (!p) return; a.scout = { x: p.x, y: p.y, t0: S.tick, look: 0, back: false }; g.scouts.push(a.id); });
      if (g.scouts.length) { const first = !S.firstScout; S.firstScout = true; (first ? log : note)(S, 'scout', `${first ? 'Первые разведчики на острове: ' : ''}${scouts.filter(a => a.scout).map(a => a.name).join(', ')} уходят от стоянки «${g.name}» искать место для деревни`, C.x, C.y, g.hue, { first, who: scouts.filter(a => a.scout).map(a => a.id), gs: [g.id] }); }
      continue;
    }
    if (!g.scouts) continue;
    for (const id of g.scouts.slice()) {
      const a = S._a.get(id); if (!a || !a.scout) { g.scouts = g.scouts.filter(x => x !== id); continue; }
      const s = a.scout;
      if (!s.back) {
        if (Math.hypot(a.x - s.x, a.y - s.y) < 30 && !s.look) s.look = S.tick + 2;
        if ((s.look && S.tick >= s.look) || S.tick - s.t0 > 12) {
          const w = siteWorth(S, g, s.x, s.y, C) || { v: -99 };
          s.trueV = w.v; s.est = w.v + gauss(S) * (4 + 30 * (1 - a.skill)); s.parts = w; s.back = true; // the less able, the wider the error
        }
      } else if (Math.hypot(a.x - C.x, a.y - C.y) < 30 || S.tick - s.t0 > 25) {
        g.finds.push({ x: s.x, y: s.y, est: s.est, trueV: s.trueV, parts: s.parts, by: a.id, name: a.name, sex: a.sex });
        delete a.scout; g.scouts = g.scouts.filter(x => x !== id);
      }
    }
    if (!g.chosen && g.finds.length && (!g.scouts.length || S.tick - C.t > 30)) chooseSite(S, g);
  }
}
// the band weighs the scouts' reports; the leader's word and the band's wishes decide
function chooseSite(S, g) {
  const best = g.finds.slice().sort((a, b) => b.est - a.est)[0]; if (!best || best.est < -40) return;
  const o = g.origin && ORIGINS[g.origin], P = sitePrefs(S, g), w = best.parts || {};
  const why = [
    `${best.name}${g.finds.length > 1 ? `, ${best.sex === 'f' ? 'одна' : 'один'} из ${['', '', 'двух', 'трёх'][g.finds.length] || g.finds.length} разведчиков,` : ''} хвалит это место`,
    P.shore > 1 && w.coast ? (g.origin === 'fishers' ? 'рядом море: это рыбаки, без моря им не прожить' : 'рядом море и берег для лодок: торговцам нужна дорога по воде') : '',
    P.hill > 1 && w.hill ? 'рядом холм, с которого видно врага: это беглецы от войны' : '',
    P.fert > 1.2 && w.fert > 6 ? `много плодородной земли: колонисты привезли зерно` : '',
    P.far > 0.8 && w.near > 300 ? 'подальше от соседей: им нужен покой' : '',
    P.near > 0.5 && w.near < 320 ? 'поближе к соседям, с кем можно торговать' : ''
  ];
  g.chosen = { x: best.x, y: best.y }; g.chosenWhy = sent(why); g.scoutErr = best.est - best.trueV; g.scoutBy = best.name;
  S.stats.sitesChosen = (S.stats.sitesChosen || 0) + 1; if (g.scoutErr > 8) S.stats.scoutErrors = (S.stats.scoutErrors || 0) + 1;
  if (o) S.stats['site_' + g.origin] = (S.stats['site_' + g.origin] || 0) + 1;
}
// A later boat on an island that already has villages: a small band asks to stay in a village rather than raise its own
// (the way newcomers joined kin and countrymen, Anthony 1990 on migration streams). It goes where its own people,
// homeland or faith already live and where a generous leader takes it in; a big band, or one nobody takes, settles apart.
// Returns true if the band has joined a village.
function boatJoin(S, g) {
  const n = g.members.length;
  if (g.home || !g.origin || S.tick < 360 * 2 || n > 10 || (g.joinTried || 0) > S.tick) return false;
  g.joinTried = S.tick + 90;
  const L = S._a.get(g.leader), faith = L && L.faith;
  let best = null, bv = -1e9;
  for (const o of S.groups) {
    if (o === g || o.dead || !o.home || o.members.length < 6) continue;
    const d = Math.hypot(o.home.x - g.cx, o.home.y - g.cy); if (d > 520 || (o.thirst || 0) > 2) continue;
    if (o.room !== undefined && o.room < 0.25) continue;
    if (o.treasury < o.members.length * 2) continue;
    // exiles for their faith go only to those of their faith
    if (g.origin === 'exiles' && faith && o.faith !== faith) continue;
    const same = o.homeland === g.homeland ? 2 : 0, folk = o.people && L && peopleOfA(S, L) === o.people ? 1 : 0, kinFaith = faith && o.faith === faith ? 0.7 : 0;
    const v = same + folk + kinFaith + Math.min(4, o.treasury / o.members.length) * 0.3 - d / 180 - Math.max(0, o.members.length - 35) * 0.05;
    if (v > bv) { bv = v; best = o; }
  }
  if (!best || !reach(S, g.cx, g.cy, best.home.x, best.home.y)) return false;
  const HL = S._a.get(best.leader); if (!HL) return false;
  // a band of countrymen is taken in gladly; strangers less so; a big band would rather have its own
  const own = best.homeland === g.homeland;
  const p = (own ? 0.75 : 0.35 + 0.35 * HL.coop) * (n <= 7 ? 1 : 0.6) * (g.origin === 'colonists' ? 0.6 : 1);
  if (rnd(S) > p) return false;
  const why = sent([`на острове уже есть деревни, а их всего ${n}`, own ? `в «${best.name}» живут люди с той же родины` : faith && best.faith === faith ? 'там та же вера' : `${HL.name} ${fem(HL, 'готов', 'готова')} принять работников`, 'свою деревню поднимать долго и опасно']);
  const ev = log(S, 'merge', `Пришельцы с лодки (${n} ${pl(n, 'человек', 'человека', 'человек')}) остаются в «${best.name}»`, g.cx, g.cy, best.hue, { why, who: [L && L.id, HL.id].filter(Boolean), gs: [g.id, best.id] }).id;
  for (const m of g.members.map(id => S._a.get(id))) if (m) bio(S, m, 'move', `Просится в «${best.name}» и остаётся там`, ev);
  S.stats.boatJoined = (S.stats.boatJoined || 0) + 1;
  absorb(S, best, g, false);
  return true;
}
